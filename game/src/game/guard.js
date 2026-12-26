// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 게임 바깥에서 생기는 일을 지켜본다: 창을 두 개 연 것, 게임을 열어 준 서버가 꺼진 것, 그래픽 장치가 끊긴 것.
import { h, ask, toast } from '../ui/kit.js';
import { ROOT } from '../root.js';
import { onDisk } from './store.js';

const nap = ms => new Promise(ok => setTimeout(ok, ms));
// 창을 닫는다. 브라우저가 닫지 못하게 하면 닫아도 된다고 알려 준다
export async function shut(text) { window.close(); await nap(400); document.body.append(h('div.veil', { style: { zIndex: 97 } }, h('div.panel', { style: { padding: '2rem 2.4rem' } }, h('p', { style: { fontSize: '1.2rem' } }, text)))); }

// 같은 게임 창이 둘이면 음악이 겹치고 저장이 섞인다. 나중에 연 창이 어디서 할지 물어보고, 다른 한쪽은 저장하고 닫는다.
// leave()는 이 창이 자리를 넘겨줄 때 부른다: 저장하고 멈춘다. 이 창에서 해도 되면 true
export async function alone(leave) {
  const L = navigator.locks, C = L && globalThis.BroadcastChannel && new BroadcastChannel('samgukji'); if (!C) return true;
  let free = null; const take = o => new Promise(ok => { L.request('samgukji', o, k => { ok(!!k); return k && new Promise(r => { free = r; }); }).catch(() => ok(true)); });
  C.onmessage = e => { if (e.data !== 'move' || !free) return; leave(); free(); free = null; shut('다른 창에서 이어 하는 중. 이 창은 닫아도 됨'); };
  for (let i = 0; i < 4; i++) { if (await take({ ifAvailable: true })) return true; await nap(150); }                 // 새로 고친 직후에는 앞 화면이 자리를 비울 때까지 잠깐 걸린다
  if (!await ask({ title: '게임 창이 이미 열려 있음', text: '두 창에서 함께 하면 저장이 섞임. 여기서 하면 먼저 연 창은 저장하고 닫힘.', yes: '여기서 하기', no: '이 창 닫기' })) { shut('이 창은 닫아도 됨'); return false; }
  C.postMessage('move'); await Promise.race([take({}), nap(3000)]); return true;
}

// 게임을 열어 준 작은 창(서버)이 꺼지면 저장 파일과 그림을 읽고 쓸 수 없다. 잠깐 끊긴 것은 저절로 이어지므로 조금 기다렸다가 알린다. 웹에 올린 게임에는 그런 서버가 없다
export function watchServer(pause) {
  if (!onDisk()) return; let t = 0; try {
    const es = new EventSource(ROOT + 'live'); es.onopen = () => { clearTimeout(t); t = 0; };
    es.onerror = () => { if (es.readyState === 2) return es.close(); t ||= setTimeout(() => { pause(); ask({ title: '게임을 다시 켜야 함', text: '작업 표시줄에 있던 ‘삼국열진’ 창이 닫혀 저장 파일을 쓸 수 없음. 지금까지 한 것은 남아 있음. 이 창을 닫고 ‘게임 시작’을 다시 누르면 됨.', yes: '확인', no: null }); }, 7000); };
  } catch { /* 서버 없이 열었으면 그냥 논다 */ }
}

// 그래픽 장치가 끊기면(드라이버가 다시 켜졌을 때 등) 그리던 것이 모두 사라지므로, 저장하고 처음부터 다시 띄운다
const AGAIN = 'samgukji-again';
export function watchGfx(canvas, leave) {
  const n = +(sessionStorage.getItem(AGAIN) || 0); if (n) { setTimeout(() => toast('그래픽 장치가 잠깐 끊겨 게임을 다시 띄움. ‘이어하기’를 누르면 하던 곳부터 이어짐'), 900); setTimeout(() => sessionStorage.removeItem(AGAIN), 60000); }
  canvas.addEventListener('webglcontextlost', () => { if (n > 2) return; sessionStorage.setItem(AGAIN, n + 1); leave(); setTimeout(() => location.reload(), 700); });
}
