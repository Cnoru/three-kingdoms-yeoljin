// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 일꾼 여럿에게 전투를 나눠 맡긴다. 화면이 멈추지 않는다.
//   runBattleAsync(setup) → battle.result와 같은 값      predictAsync(setup, runs) → { win, draw, loss:[적게, 많이], runs, reasons }
import { sum } from './auto.js';

const node = typeof window === 'undefined' && typeof process !== 'undefined', cores = node ? 8 : navigator.hardwareConcurrency || 4;
const SIZE = Math.max(2, Math.min(10, cores - 3)), men = []; let seq = 0; const wait = new Map(), line = [];

async function hire() {
  const url = new URL('./worker.js', import.meta.url), w = { busy: null }, got = v => { const j = wait.get(v.id); wait.delete(v.id); w.busy = null; if (j) (v.err ? j.no(new Error(v.err)) : j.ok(v.ok)); next(); }, lost = e => { const j = wait.get(w.busy); wait.delete(w.busy); men.splice(men.indexOf(w), 1); j?.no(new Error('계산 일꾼이 멈췄어요: ' + (e?.message || e))); next(); };
  if (node) { const { Worker } = await import('node:worker_threads'); w.w = new Worker(url); w.w.on('message', got); w.w.on('error', lost); }
  else { w.w = new Worker(url, { type: 'module' }); w.w.onmessage = e => got(e.data); w.w.onerror = lost; }
  return w;
}
let hiring = 0;
function next() {
  while (line.length) {
    const w = men.find(x => !x.busy); if (w) { const j = line.shift(); w.busy = j.m.id; wait.set(j.m.id, j); w.w.postMessage(j.m); continue; }
    if (men.length + hiring < SIZE && hiring < line.length) { hiring++; hire().then(x => { hiring--; men.push(x); next(); }, e => { hiring--; if (!men.length && !hiring) for (const j of line.splice(0)) j.no(e); }); continue; } return;
  }
}
const ask = (m, first) => new Promise((ok, no) => { const j = { m: { ...m, id: ++seq }, ok, no }; if (first) line.unshift(j); else line.push(j); next(); });

export const runBattleAsync = (setup, opt) => ask({ do: 'run', setup, opt }, true);
// 새 예상을 물으면 아직 시작하지 않은 옛 예상은 버린다
let round = 0; const DROP = Symbol('drop');
export async function predictAsync(setup, runs = 30, { until = 2200 } = {}) {
  const me = ++round; for (let i = line.length - 1; i >= 0; i--) if (line[i].m.do === 'gist') line.splice(i, 1)[0].ok(DROP);
  const n = Math.min(SIZE, runs), part = Array.from({ length: n }, (_, k) => Array.from({ length: runs }, (_, i) => i).filter(i => i % n === k)), got = await Promise.all(part.map(list => ask({ do: 'gist', setup, list, until }))); if (me !== round && got.some(x => x === DROP)) return null;
  return sum(setup, got.filter(Array.isArray).flat());
}
// 전투 실험장: runs판을 나눠 돌린다. 한 묶음이 끝날 때마다 tell(지금까지의 결과들)을 부른다. stop()을 부르면 남은 것을 그만둔다
export function labAsync(setup, runs, tell, each = 1) {
  const got = []; let off = false; const jobs = []; for (let i = 0; i < runs; i += each) jobs.push(Array.from({ length: Math.min(each, runs - i) }, (_, k) => i + k));
  const done = Promise.all(jobs.map(list => ask({ do: 'lab', setup, list, lab: 1 }).then(L => { if (off || !Array.isArray(L)) return; got.push(...L); tell?.(got); }))).then(() => got);
  return { done, stop() { off = true; for (let i = line.length - 1; i >= 0; i--) if (line[i].m.do === 'lab') line.splice(i, 1)[0].ok(DROP); } };
}
// 게임이 켜질 때 미리 불러 두면 첫 예상이 빨리 나온다
export const warm = () => { while (men.length + hiring < Math.min(4, SIZE)) { hiring++; hire().then(x => { hiring--; men.push(x); next(); }, () => { hiring--; }); } };
// 시험(Node)이 끝날 때 일꾼을 모두 내보낸다
export const close = () => { for (const x of men.splice(0)) x.w.terminate(); };
