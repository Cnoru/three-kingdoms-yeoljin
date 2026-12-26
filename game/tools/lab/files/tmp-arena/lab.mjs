// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 재는 도구의 바탕: 엔진을 폴더에서 불러 일꾼 넷이 나눠 돌린다. dir은 SP 아래의 src 폴더(예: tmp-arena/base, dev/game/src)
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
export const SP = '@LAB@/';
export const T3 = ['sword', 'spear', 'bow'], NAME = { sword: '칼', spear: '창', bow: '활' };
export async function load(dir) {
  const G = 'file:///' + SP + dir + '/', get = f => import(G + f);
  const [of2, ro, co, ai, br, ba, au, sk, of, pr] = await Promise.all(['battle/officers.js', 'battle/round.js', 'battle/const.js', 'battle/ai.js', 'battle/brain.js', 'battle/battle.js', 'battle/auto.js', 'data/skills.js', 'data/officers.js', 'game/practice.js'].map(get));
  const g = { Round: ro.Round, C: co, ST: co.ST, Commander: ai.Commander, BasicBrain: br.BasicBrain, Battle: ba.Battle, RULE: ba.RULE, runBattle: au.runBattle, SKILLS: sk.SKILLS, OFFICERS: of.OFFICERS, OFFICER: of.OFFICER, practiceSetup: pr.practiceSetup };
  g.root = { K: co.K, U: co.U, GEO: co.GEO, SKILL: co.SKILL, ADV: co.ADV, SKILLS: sk.SKILLS, RULE: ba.RULE, OFF: of2.OFF }; g.first = structuredClone(g.root); g.tall = co.W > 150 ? 2.1 : 1.7; return g;
}
export function patch(root, over) { for (const [k, v] of Object.entries(over)) { const p = k.split('.'); let o = root; while (p.length > 1) { const q = p.shift(); o = o[q] ||= {}; } o[p[0]] = v; } }
export function reset(g, over) { for (const k in g.root) { const o = g.root[k]; if (!o) continue; if (Array.isArray(o)) { g.first[k].forEach((v, i) => { o[i] = structuredClone(v); }); continue; } for (const q of Object.keys(o)) delete o[q]; Object.assign(o, structuredClone(g.first[k])); } if (over) patch(g.root, over); }
const SELF = fileURLToPath(import.meta.url);
// jobs: [{ fn, dir, over, ... }] → [{ job, out }]
export function run(jobs, budget = 55, n = 4) {
  return new Promise((ok, no) => {
    const T0 = Date.now(), res = []; let k = 0, live = n;
    for (let w = 0; w < n; w++) {
      const W = new Worker(SELF); const next = () => { if (k < jobs.length && Date.now() - T0 < budget * 1000) W.postMessage(jobs[k++]); else W.postMessage(null); };
      W.on('message', m => { if (m.err) { no(new Error(m.err)); return; } if (m.out !== undefined) res.push({ job: m.job, out: m.out }); next(); }); W.on('error', no); W.on('exit', () => { if (--live === 0) ok(res); }); W.postMessage(0);
    }
  });
}
if (!isMainThread) {
  const J = await import('./jobs.mjs'), mods = new Map();
  parentPort.on('message', async m => {
    if (m === null) { parentPort.close(); return; } if (m === 0) { parentPort.postMessage({}); return; }
    try { let g = mods.get(m.dir); if (!g) mods.set(m.dir, g = await load(m.dir)); reset(g, m.over); parentPort.postMessage({ job: m, out: J[m.fn](g, m) }); } catch (e) { parentPort.postMessage({ err: String(e.stack || e) }); }
  });
}
export const pc = (a, n) => n ? (a / n * 100).toFixed(0).padStart(3) + '%' : '  - ';
export const er = (a, n) => n ? (196 * Math.sqrt(Math.max(.0001, a / n * (1 - a / n)) / n)).toFixed(0) : '-';     // 95% 오차
export const avg = L => L.reduce((a, b) => a + b, 0) / Math.max(1, L.length), med = L => { const a = [...L].sort((x, y) => x - y); return a.length ? a[a.length >> 1] : NaN; }, at = (L, q) => { const a = [...L].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(q * a.length))] : NaN; };
export const args = () => { const o = { _: [] }; for (const a of process.argv.slice(2)) { const m = a.match(/^(\w+)=(.*)$/s); if (m) o[m[1]] = m[2]; else o._.push(a); } return o; };
export const parse = s => (s && s !== '-' ? JSON.parse(s) : undefined);
export const save = (f, d) => fs.writeFileSync(SP + 'tmp-arena/out/' + f, JSON.stringify(d));
