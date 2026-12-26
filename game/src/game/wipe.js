// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 화면이 바뀔 때의 어둠: 빠르게 어두워지며 금선 한 줄이 왼쪽에서 오른쪽으로 그어지고, 다음 화면이 준비되면 그 줄이 거두어지며 밝아진다.
//   await cover()    화면을 어둠으로 덮는다(이미 덮여 있으면 아무 일도 하지 않는다)
//   await uncover()  어둠을 걷는다(덮여 있지 않으면 아무 일도 하지 않는다)      warm()  첫 화면 전에 미리 만들어 둔다
// 움직이는 것은 opacity와 transform뿐이라 뒤에서 다음 화면을 만드는 동안에도 끊기지 않는다.
// 다 덮었을 때도 1이 아니라 FULL이다: 눈에는 보이지 않을 만큼만 비쳐서, 뒤에서 열리는 화면이 걷히기 전에 미리 그려진다.
const FULL = .996;
let el, line, glint, covered = false, busy = Promise.resolve();
function init() {
  if (el) return; el = document.createElement('div'); el.id = 'wipe'; el.setAttribute('aria-hidden', 'true');
  Object.assign(el.style, { position: 'fixed', inset: 0, zIndex: 95, pointerEvents: 'none', visibility: 'hidden', opacity: 0, willChange: 'opacity', background: 'radial-gradient(90% 90% at 50% 50%, #140d09, #070403 100%)' });
  line = document.createElement('i'); glint = document.createElement('b');
  Object.assign(line.style, { position: 'absolute', left: 0, right: 0, top: '50%', height: 'max(2px, .13rem)', marginTop: '-1px', willChange: 'transform', transform: 'scaleX(0)', background: 'linear-gradient(90deg, rgba(201, 164, 92, 0), #c9a45c 12%, #f4dda4 50%, #c9a45c 88%, rgba(201, 164, 92, 0))' });
  Object.assign(glint.style, { position: 'absolute', left: '-11rem', top: '50%', width: '22rem', height: '2.6rem', marginTop: '-1.3rem', willChange: 'transform, opacity', opacity: 0, background: 'radial-gradient(50% 50% at 50% 50%, rgba(255, 236, 184, .95), rgba(244, 190, 96, .35) 36%, rgba(244, 180, 80, 0))' });
  el.append(line, glint); document.body.append(el);
}
// 덮여 있는 동안에는 마우스도 키보드도 뒤에서 열리는 화면에 닿지 않는다. 결과나 1월 화면이 보이기도 전에 닫히는 일을 막는다. 움직이는 키와 손을 떼는 것은 그대로 지나간다
const mute = e => { if (/^(Enter|NumpadEnter|Space|Escape)$/.test(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); } };
let muted; const show = on => { el.style.visibility = on ? 'visible' : 'hidden'; el.style.pointerEvents = on ? 'auto' : 'none'; clearTimeout(muted); if (on) addEventListener('keydown', mute, true); else muted = setTimeout(() => removeEventListener('keydown', mute, true), 450); };      // 걷힌 뒤에도 잠깐은 새 화면을 볼 틈을 준다
// 창이 가려져 화면이 돌지 않을 때는 시계가 대신 끝낸다
function play(list, ms) { const A = list.map(([e, frames, easing = 'ease-out', at = 0, last = 1]) => e.animate(frames, { duration: ms * last, delay: ms * at, easing, fill: 'both' })); return Promise.race([Promise.allSettled(A.map(a => a.finished)), new Promise(ok => setTimeout(ok, ms * 2 + 600))]).then(() => A); }
const turn = f => (busy = busy.catch(() => {}).then(f)), far = () => `translateX(${innerWidth}px)`;
export const cover = (ms = 240) => turn(async () => {
  if (covered) return; init(); show(true); line.style.transformOrigin = '0 50%';
  const A = await play([[el, { opacity: [0, FULL] }, 'cubic-bezier(.3, .1, .4, 1)'], [line, { transform: ['scaleX(0)', 'scaleX(1)'] }, 'cubic-bezier(.4, .1, .3, 1)'], [glint, { transform: ['translateX(0)', far()], opacity: [0, 1, 0] }, 'cubic-bezier(.4, .1, .3, 1)']], ms);
  el.style.opacity = FULL; line.style.transform = 'scaleX(1)'; for (const a of A) a.cancel(); covered = true;
});
export const uncover = (ms = 280) => turn(async () => {
  if (!covered) return; line.style.transformOrigin = '100% 50%';
  const A = await play([[line, { transform: ['scaleX(1)', 'scaleX(0)'] }, 'cubic-bezier(.4, 0, .2, 1)', 0, .8], [glint, { transform: ['translateX(0)', far()], opacity: [0, .9, 0] }, 'cubic-bezier(.4, 0, .2, 1)', 0, .8], [el, { opacity: [FULL, 0] }, 'cubic-bezier(.4, 0, .6, 1)', .25, .75]], ms);
  el.style.opacity = 0; line.style.transform = 'scaleX(0)'; for (const a of A) a.cancel(); show(false); covered = false;
});
// 첫 화면 전에 미리 만들고, 보이지 않게 한 번 그려 둔다. 처음 덮일 때 멈칫하지 않는다
export const warm = () => turn(async () => {
  if (el) return; init(); const s = el.style; s.visibility = 'visible'; s.opacity = .004; s.zIndex = 100; line.style.transform = 'scaleX(1)'; glint.style.opacity = 1;
  await new Promise(ok => setTimeout(ok, 180)); s.visibility = 'hidden'; s.opacity = 0; s.zIndex = 95; line.style.transform = 'scaleX(0)'; glint.style.opacity = 0;
});
