// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 일꾼 넷(th)이 나눠 돌린다. run(jobs, 초, 스레드)
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
export const SP = '@LAB@/';
const SELF = fileURLToPath(import.meta.url);
export function run(jobs, budget = 50, n = 3) {
  return new Promise((ok, no) => {
    const T0 = Date.now(), res = []; let k = 0, live = n;
    for (let w = 0; w < n; w++) {
      const W = new Worker(SELF); const next = () => { if (k < jobs.length && Date.now() - T0 < budget * 1000) W.postMessage(jobs[k++]); else W.postMessage(null); };
      W.on('message', m => { if (m.err) console.log('오류', JSON.stringify(m.job).slice(0, 300), m.err.slice(0, 600)); else if (m.out !== undefined) res.push({ job: m.job, out: m.out }); next(); }); W.on('error', no); W.on('exit', () => { if (--live === 0) ok(res); }); W.postMessage(0);
    }
  });
}
if (!isMainThread) {
  const J = await import('./j.mjs'), mods = new Map();
  parentPort.on('message', async m => {
    if (m === null) { parentPort.close(); return; } if (m === 0) { parentPort.postMessage({}); return; }
    try { let g = mods.get(m.dir); if (!g) mods.set(m.dir, g = await J.load(SP + m.dir)); parentPort.postMessage({ job: m, out: J[m.fn](g, m) }); } catch (e) { parentPort.postMessage({ job: m, err: String(e.stack || e) }); }
  });
}
export const pc = (a, n) => n ? (a / n * 100).toFixed(0).padStart(3) + '%' : '  - ', er = (a, n) => n ? (196 * Math.sqrt(Math.max(.0001, a / n * (1 - a / n)) / n)).toFixed(0) : '-';
export const avg = L => L.reduce((a, b) => a + b, 0) / Math.max(1, L.length), at = (L, q) => { const a = [...L].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(q * a.length))] : NaN; }, med = L => at(L, .5);
export const args = () => { const o = { _: [] }; for (const a of process.argv.slice(2)) { const m = a.match(/^(\w+)=(.*)$/s); if (m) o[m[1]] = m[2]; else o._.push(a); } return o; };
