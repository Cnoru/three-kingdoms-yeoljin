// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 앞을 내다보는 셈을 맡은 일꾼(mind.js가 부른다). 싸서 보낸 전장을 다시 세우고, 제 몫의 수들을 저마다 싸워 본다. 브라우저와 Node에서 모두 돈다.
import { restore, options, plans, trials } from './ahead.js';

function work({ p, t, k, far, i, n, salt, big, mate }) { const r = restore(p); return trials(r, t, k, (big ? plans(r, t) : options(r, t, k, mate)).filter((_, q) => q % n === i), far, salt); }
const reply = (m, post) => { let v; try { v = { ok: work(m) }; } catch (e) { v = { err: String(e?.stack || e) }; } post(v); };
if (typeof self !== 'undefined' && typeof self.postMessage === 'function' && typeof window === 'undefined') self.onmessage = e => reply(e.data, x => self.postMessage(x));
else { const { parentPort } = await import('node:worker_threads'); parentPort?.on('message', m => reply(m, x => parentPort.postMessage(x))); }
