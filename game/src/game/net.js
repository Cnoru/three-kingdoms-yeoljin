// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 그림과 소리 파일을 읽다가 잠깐 막히면(연결이 모자라거나 서버가 바쁠 때) 잠시 뒤 다시 읽는다. main.js가 맨 먼저 불러들인다.
// 답이 사라져 30초가 지나도 오지 않으면 그만두고 다시 묻는다(끝없이 기다리지 않게). 정말 없는 파일(404)은 다시 묻지 않고 그대로 알린다. 너무 많이 물어서 막힌 것(429)은 잠시 뒤에 풀리므로 다시 묻는다. 저장(PUT)은 차례가 뒤바뀌면 안 되므로 건드리지 않는다.
import { LOCAL } from '../root.js';
const raw = globalThis.fetch.bind(globalThis), Pic = globalThis.Image, REST = [200, 700, 1600], LONG = 30000, BODY = LOCAL ? 120000 : 900000, busy = r => r.status >= 500 || r.status === 429, nap = ms => new Promise(ok => setTimeout(ok, ms));

// 답이 온 뒤에는 2분까지 기다린다. 첫 화면을 만드느라 이 창이 바쁘면 이미 와 있는 파일도 늦게 읽혀서, 30초에 끊으면 멀쩡한 소리가 빠졌다
const ask = async (url, o) => { const c = new AbortController(), arm = ms => { const t = setTimeout(() => c.abort(new DOMException('답이 오지 않음', 'TimeoutError')), ms); t.unref?.(); return t; }, t = arm(LONG); try { const r = await raw(url, { ...o, signal: c.signal }); arm(BODY); return r; } finally { clearTimeout(t); } };

globalThis.fetch = async (url, o) => {
  if (o?.method && !/^(GET|HEAD)$/i.test(o.method)) return raw(url, o);
  for (let i = 0; ; i++) { try { const r = await (o?.signal ? raw(url, o) : ask(url, o)); if (!busy(r) || i >= REST.length) return r; if (r.status === 429) await nap(REST[i] * 5); } catch (e) { if (o?.signal?.aborted || i >= REST.length) throw e; } await nap(REST[i]); }
};

// 그림(new Image())도 같다. 못 불렀다는 알림은 정말 없는 그림이거나 네 번 다 못 불렀을 때만 간다
function steady(im) {
  let n = 0, pass = false;
  im.addEventListener('error', async e => {
    if (pass) { pass = false; return; } e.stopImmediatePropagation(); const src = im.src; let there = false;
    if (n < REST.length) { await nap(REST[n++]); try { const r = await raw(src, { method: 'HEAD' }); there = r.ok || busy(r); } catch { there = true; } } if (im.src !== src) return;
    if (there) { im.removeAttribute('src'); im.src = src; } else { pass = true; im.dispatchEvent(new Event('error')); }
  }); return im;
}
if (Pic) { globalThis.Image = function Image(w, h) { return steady(new Pic(w, h)); }; globalThis.Image.prototype = Pic.prototype; }
