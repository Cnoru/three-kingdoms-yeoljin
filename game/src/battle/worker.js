// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 화면과 따로 도는 일꾼. 전투 한 번(run) 또는 예상에 쓸 여러 번(gist)을 계산해서 돌려준다. 브라우저와 Node에서 모두 돈다.
import { runBattle, runLab, gist, seedOf, thinFor } from './auto.js';

function work(m) {
  if (m.do === 'run') return runBattle(m.setup, m.opt);
  if (m.do === 'gist') { const out = [], t0 = performance.now(); for (const i of m.list) { out.push(gist(m.setup, runBattle({ ...m.setup, seed: seedOf(m.setup, i) }, { scale: thinFor(m.setup) }))); if (m.until && performance.now() - t0 > m.until) break; } return out; }
  if (m.do === 'lab') return m.list.map(i => runLab({ ...m.setup, seed: seedOf(m.setup, i) }));      // 전투 실험장
  return null;
}
const reply = (m, post) => { let v; try { v = { id: m.id, ok: work(m) }; } catch (e) { v = { id: m.id, err: String(e?.stack || e) }; } post(v); };
if (typeof self !== 'undefined' && typeof self.postMessage === 'function' && typeof window === 'undefined') self.onmessage = e => reply(e.data, x => self.postMessage(x));
else { const { parentPort } = await import('node:worker_threads'); parentPort?.on('message', m => reply(m, x => parentPort.postMessage(x))); }
