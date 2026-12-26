// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 빠른 계산과 진짜 전투를 견준다. node cmp.mjs <quick.js가 든 폴더> <pick:real,real> [번=80] [난이도: -이면 양쪽 모두 보통]
import { avg, f2, f3, calib, nll, sum, sets as fights } from './lib.mjs'; import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , dir, src, runs = '80', hard = '-'] = process.argv, N = +runs, Qm = await import(pathToFileURL(path.resolve(dir, 'src/world/quick.js')).href), vs = hard !== '-';
const R = src.split(';').flatMap(x => { const [p, names] = x.split(':'), sets = fights(p); return names.split(',').flatMap(n => fs.readFileSync(new URL(`./real-${n}.jsonl`, import.meta.url), 'utf8').split('\n').filter(Boolean).map(l => { const r = JSON.parse(l); return { ...r, key: p + r.i, set: sets[r.i], s: sets[r.i].s }; })); }), by = new Map(); for (const r of R) { if (!by.has(r.key)) by.set(r.key, []); by.get(r.key).push(r); }
const shareOf = (r, s, t, k = 1) => Math.min(1, sum(Object.values(r.troops[t])) / k / Math.max(1, sum(s.sides[t].troops))), hpOf = (r, t) => avg(Object.values(r.hp[t])), G = [];
for (const [key, L] of by) {
  const s = { ...L[0].s, difficulty: vs ? +hard : 1, sides: L[0].s.sides.map((x, t) => ({ ...x, human: false, mine: vs && t === 0 })) }, q = { w: 0, m: [0, 0], h: [0, 0], f: [0, 0], n: 0, home: 0 };
  for (let k = 0; k < N; k++) { const r = Qm.quickBattle({ ...s, seed: ((s.seed ?? 1) + Math.imul(k + 1, 2654435761)) >>> 0 }); q.w += r.winner === 0 ? 1 : r.winner < 0 ? .5 : 0; for (const t of [0, 1]) { q.m[t] += shareOf(r, s, t); q.h[t] += hpOf(r, t); q.f[t] += r.fallen[t].length; } q.n += r.rounds; q.home += r.how === 'home' ? 1 : 0; }
  for (const k of ['w', 'n', 'home']) q[k] /= N; for (const k of ['m', 'h', 'f']) q[k] = q[k].map(x => x / N);
  const r = { w: avg(L.map(r => (r.w === 0 ? 1 : r.w < 0 ? .5 : 0))), m: [0, 1].map(t => avg(L.map(r => shareOf(r, s, t, r.thin)))), h: [0, 1].map(t => avg(L.map(r => hpOf(r, t)))), f: [0, 1].map(t => avg(L.map(r => r.fallen[t]))), n: avg(L.map(r => r.n)), home: avg(L.map(r => (r.how === 'home' ? 1 : 0))) };
  G.push({ key, L, s, tags: L[0].set.tags || [], q, r, att: s.attacker, n: s.sides.map(x => x.officers.length) });
}
const each = (g, f) => avg(g.flatMap(x => x.L.map(r => f(x, r)))), row = (name, g) => {
  if (!g.length) return; const hit = each(g, (x, r) => (r.w < 0 ? .5 : (x.q.w > .5) === (r.w === 0) ? 1 : 0)), a = (x, k) => (x.att === 0 ? x[k].w : 1 - x[k].w), two = k => [0, 1].map(t => `${f2(avg(g.map(x => x.q[k][t])))}/${f2(avg(g.map(x => x.r[k][t])))}`).join(' '), lost = t => g.reduce((v, x) => v + x.n[t], 0), fs2 = [0, 1].map(t => `${f2(g.reduce((v, x) => v + x.q.f[t], 0) / lost(t))}/${f2(g.reduce((v, x) => v + x.r.f[t], 0) / lost(t))}`).join(' ');
  console.log(`${name.padEnd(8)} ${String(g.length).padStart(4)}차림 ${String(g.reduce((v, x) => v + x.L.length, 0)).padStart(4)}번 | 맞힘 ${f2(hit)}(기대 ${f2(each(g, x => Math.max(x.q.w, 1 - x.q.w)))}) | 왼쪽이 이김 ${f2(avg(g.map(x => x.q.w)))}/${f2(avg(g.map(x => x.r.w)))} 치는 쪽 ${f2(avg(g.map(x => a(x, 'q'))))}/${f2(avg(g.map(x => a(x, 'r'))))} | 남은 병사 ${two('m')} | 체력 ${two('h')} | 쓰러진 몫 ${fs2} | 판 ${f2(avg(g.map(x => x.q.n)))}/${f2(avg(g.map(x => x.r.n)))}`);
};
console.log('빠른 계산/진짜'); row('모두', G); for (const t of ['siege', 'field', 'big', 'solo', 'few', 'worn', 'even', 'lv1', 'lv5', 'lv10', 'lv15', 'lv22']) row(t, G.filter(x => x.tags.includes(t))); row('둘씩', G.filter(x => x.s.per > 1)); row('사람', G.filter(x => x.L[0].set.human));
const P = G.flatMap(x => x.L.map(() => x.q.w)), Y = G.flatMap(x => x.L.map(r => (r.w === 0 ? 1 : r.w < 0 ? .5 : 0))); console.log('이길 가망(어림/실제)', calib(P, Y), '놀람', f3(nll(P, Y)));
