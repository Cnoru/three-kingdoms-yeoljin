// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 처음 화면. 노을 진 들판의 그림 위, 왼쪽에 금빛 큰 글씨와 붉은 도장, 그 아래 글자로 된 차림표에서 할 일을 고른다. 그림은 아주 천천히 흐르고 불티가 조금 날린다.
//   열린 채로 다른 화면을 위에 띄울 수 있게, done은 고를 때마다 불린다: {do:'continue', slot} 또는 {do:'new'|'load'|'practice'|'lab'|'book'|'settings'|'help'|'quit'}
//   params.saves(저장 목록)가 없으면 ctx.saves.list()로 읽는다. refresh(저장 목록)는 다녀온 뒤 차림표를 새로 고친다.
//   그림은 assets/title/key.webp(2560x1440). 같은 이름으로 바꿔 넣으면 그대로 쓴다. 왼쪽 45%가 어두울수록 글씨가 산다.
import { h, button, han, keycap } from './kit.js';
import { warmMap } from './worldink.js';
import { FACTIONS, STARTS, useWorld } from '../data/world.js';
import { HOME, FORK } from '../data/home.js';
import { screen, saveLine, warmAll, resumable, calm, count } from './menuparts.js';
import { sidesSay } from './starts.js';
import { ASSETS } from '../root.js';

// 제목 아래 한 줄: 새 천하가 시작하는 해와 겨루는 세력의 수. 열 때마다 STARTS의 맨 앞에서 읽는다
const whenSay = () => `${STARTS[0].year}년, ${sidesSay(STARTS[0].sides)}이 겨루는 천하`;
const WHAT = {                                                    // 이름, 꾸미는 한자, 고르면 나오는 설명 한 줄
  continue: ['이어하기', '繼續'], new: ['새 천하', '新天下', '군주를 골라 천하를 다투기'], practice: ['연습 전투', '演武', '장수와 땅을 골라 한 판 겨루기'], lab: ['전투 실험장', '試合', '레벨과 무장기를 마음대로 바꿔 겨루기'], book: ['장수첩', '名將錄', '장수들의 얼굴과 능력, 무장기'],
  load: ['불러오기', '記錄', '저장해 둔 때로 돌아가기'], settings: ['설정', '設定', '난이도, 조작, 소리와 화면'], quit: ['끝내기', '終', '게임 닫기'],
};
await new Promise(ok => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./title.css', import.meta.url).href; l.onload = l.onerror = ok; document.head.append(l); });

let seen = false, last = null;                                    // 한 번 본 뒤에는 짧게 나타나고, 떠났던 자리에 다시 선다
export function open(host, ctx, params = {}) {
  if (!ctx.world) useWorld(STARTS[0].map);      // 하던 천하를 접고 나왔으면 그 판이 그대로 남아 있다
  const items = [], first = !seen && !calm(); let begun = false; seen = true;
  const step = e => {                                             // 위아래로 끝에 닿으면 반대쪽으로 넘어간다
    if (!/^Arrow(Up|Down)$/.test(e.code) || !items.length) return false;
    const i = items.indexOf(document.activeElement), n = items.length; stand(items[i < 0 ? 0 : (i + (e.code === 'ArrowDown' ? 1 : -1) + n) % n]); return true;
  };
  const s = screen(host, 'title', { label: '처음 화면', key: step }), nav = h('nav.ti-nav'), word = h('h1', { 'aria-label': '삼국열진' }, [...'삼국열진'].map((c, i) => h('span', { style: { '--n': i }, 'aria-hidden': 'true' }, h('i', c), h('b', c)))), seal = h('div.ti-seal', { 'aria-hidden': 'true' }, [...'三國列陣'].map(c => h('span', c)));
  const pic = h('img.ti-art', { alt: '', draggable: false, src: ASSETS + 'title/key.webp' }), fire = embers(s, ctx.settings?.flash === false || calm());
  s.el.append(pic, h('div.ti-shade'), fire.el, h('div.ti-side', h('div.ti-word', word, seal), h('p.ti-when', whenSay()), nav), h('div.ti-keys', h('span', keycap('ArrowUp'), keycap('ArrowDown'), '고르기'), h('span', keycap('Enter'), '정하기')));
  // 불러오기 화면 뒤에서 보이지 않게(.dim) 한 번 해 보고, 그 화면이 걷히고 고르게 그려지면 처음부터 다시 한다. 그래픽카드가 미리 준비해서 글자가 내려앉을 때 멈칫하지 않는다
  if (first) { s.el.classList.add('ti-first', 'dim', 'ready'); let n = 0, was = 0; const t0 = performance.now(), boot = document.getElementById('boot'); requestAnimationFrame(function look(t) { if (s.dead || begun) return; n = was && t - was < 26 ? n + 1 : 0; was = t; (n > 4 && pic.complete && (!boot || boot.classList.contains('off'))) || t - t0 > 2600 ? begin() : requestAnimationFrame(look); }); } pic.decode().then(() => pic.classList.add('in')).catch(() => {});

  // 처음 한 번: 글자가 한 자씩 내려앉으며 북이 울리고 불티가 튄다. 무엇이든 누르면 바로 끝난다
  function begin() {
    if (begun) return; begun = true; const C = s.el.classList; C.remove('dim', 'ready'); void s.el.offsetWidth; C.add('ready'); const T = [], hit = (ms, el, name, gain) => T.push(s.after(ms, () => { ctx.sound?.play?.(name, { gain }); const r = el.getBoundingClientRect(); fire.burst(r, 14); }));
    [...word.children].forEach((c, i) => hit(470 + i * 250, c, i < 3 ? 'drum-mid' : 'drum-big', i < 3 ? .5 : .6)); hit(1620, seal, 'seal', .8);
    const done = () => { for (const t of T) s.stop(t); s.el.classList.add('done'); }; for (const n of ['keydown', 'pointerdown']) s.on(window, n, done, { capture: true, once: true }); s.after(2650, done);
  }

  // 오른쪽 아래: 원본 주소와 수정본 주소(data/home.js), 도움말과 전체 화면
  const full = ctx.fullscreen ? button(h('span', '전체 화면으로'), () => ctx.fullscreen(!document.fullscreenElement), { kind: 'ghost', slim: true }) : null, how = () => { full.querySelector('span').textContent = document.fullscreenElement ? '창으로 보기' : '전체 화면으로'; };
  const to = (name, url) => url ? h('a', { href: url, target: '_blank', rel: 'noopener noreferrer', draggable: false }, name ? h('span', name) : null, h('b', url.replace(/^https?:\/\//, ''))) : null;
  const home = HOME ? h('div.ti-home', h('p', FORK ? '무료로만 나누는 게임' : '무료로만 나누는 게임. 원본과 소스'), to(FORK && '원본', HOME), to('수정본', FORK)) : null;
  s.el.append(h('div.ti-corner', home, button('도움말', () => { last = null; params.done?.({ do: 'help' }); }, { kind: 'ghost', slim: true }), full)); if (full) { how(); s.on(document, 'fullscreenchange', how); }

  const light = b => { for (const x of items) x.classList.toggle('on', x === b); }, stand = b => { b.focus({ preventScroll: true }); light(b); };
  function item(id, line) {
    const [name, hanja, about] = WHAT[id], hot = h('s'), b = h('button.ti-item', { type: 'button', 'data-id': id, 'data-mark': 'none', 'data-fx': 'none', 'data-feel': 'confirm', style: { '--i': items.length }, onmouseenter: () => { if (document.activeElement !== b) stand(b); }, onfocus: () => light(b), onclick: () => { last = id; light(b); if (!calm()) hot.animate({ opacity: [1, 0] }, { duration: 460, easing: 'ease-out' }); params.done?.(id === 'continue' ? { do: id, slot } : { do: id }); } }, h('i.ti-band', h('u'), hot), h('b', name), han(hanja), line || about ? h('em' + (line ? '.keep' : ''), line || about) : null);
    items.push(b); return b;
  }
  let slot = null, turn = 0;
  async function refresh(list) {
    const no = ++turn, save = await resumable(ctx, list).catch(() => null); if (s.dead || no !== turn) return; slot = save?.slot; items.length = 0;
    nav.replaceChildren(...[save && item('continue', saveLine(save)), item('new'), item('practice'), item('lab'), item('book'), list?.length ? item('load') : null, item('settings'), item('quit')].filter(Boolean));
    if (s.top()) stand(items.find(b => b.dataset.id === last) || items[0]);
    // 깨져서 읽지 못한 저장이 있으면 아무 말 없이 지나가지 않는다
    const n = await Promise.resolve(ctx.saves?.lost?.(list || [])).catch(() => 0); if (!n || s.dead || no !== turn) return; nav.append(h('p.ti-lost', `저장 ${count(n, '개')}를 읽지 못함`, h('br'), save ? '이어하기를 누르면 읽을 수 있는 가장 새 저장에서 시작함' : '파일이 깨진 듯함. 새 천하로 시작해야 함'));
  }
  warmAll(); s.after(1500, () => warmMap([...Object.values(FACTIONS).map(f => f.color), '#8c8272']));
  if (params.saves) refresh(params.saves);
  else { let ok = 0; s.after(900, () => { if (!ok) refresh([]); }); Promise.resolve().then(() => ctx.saves?.list?.()).catch(() => []).then(l => { ok = 1; refresh(l || []); }); }
  return { el: s.el, close: s.close, refresh };
}

// 불티: 바람을 타고 왼쪽 아래에서 오른쪽 위로 오르며 깜빡인다. 멀리 흐려진 것 몇 개가 섞인다. burst(사각형, 수)는 그 자리에서 튀어 오른다
function embers(s, few) {
  const c = h('canvas.ti-emb', { 'aria-hidden': 'true' }), g = c.getContext('2d'), R = (a, b) => a + Math.random() * (b - a), P = []; let W = 1, H = 1, k = 1, u = 16, was = 0;
  const dot = (stops, n = 64) => { const d = h('canvas', { width: n, height: n }), q = d.getContext('2d'), a = q.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); for (const [t, v] of stops) a.addColorStop(t, v); q.fillStyle = a; q.fillRect(0, 0, n, n); return d; };
  const spark = dot([[0, '#fff6d8'], [.14, '#ffd488'], [.3, 'rgba(255, 150, 58, .62)'], [.6, 'rgba(230, 92, 28, .16)'], [1, 'rgba(200, 60, 20, 0)']]), far = dot([[0, 'rgba(255, 178, 92, .5)'], [.62, 'rgba(255, 150, 66, .4)'], [.82, 'rgba(240, 120, 44, .16)'], [1, 'rgba(220, 90, 30, 0)']]);
  const born = (p, fresh) => { const d = p.far = Math.random() < .16; Object.assign(p, { x: R(-.08, .78), y: fresh ? R(0, 1.05) : R(.86, 1.12), z: d ? R(1.5, 2.6) : R(.5, 1.25), vx: R(.5, 2.1), vy: R(-3.1, -.9), a: R(.3, 1.2), f: R(.4, 1.3), p: R(0, 6.3), b: R(5, 14), life: R(7, 17), t: fresh ? R(0, 9) : 0, size: d ? R(.7, 1.6) : R(.42, 1.18) ** 1.4 }); return p; };
  for (let i = few ? 24 : 70; i--;) P.push(born({}, true));
  const fit = () => { const r = s.el.getBoundingClientRect(); u = Math.min(innerHeight / 67.5, innerWidth / 112); k = Math.min(devicePixelRatio || 1, 1920 / Math.max(1, r.width)); W = c.width = Math.round(r.width * k); H = c.height = Math.round(r.height * k); };
  s.on(window, 'resize', fit); requestAnimationFrame(function draw(now) {
    if (s.dead) return; requestAnimationFrame(draw); if (W < 2) fit(); const dt = Math.min(.05, (now - was) / 1000 || 0), U = u * k; was = now; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
    for (let i = P.length; i--;) {
      const p = P[i]; p.t += dt; const sway = Math.sin(p.t * p.f + p.p) * p.a; if (p.once) { p.vx *= 1 - 1.9 * dt; p.vy += (p.once.g - p.vy * 1.6) * dt; } p.x += (p.vx + sway) * p.z * dt * U / W; p.y += (p.vy + sway * .35) * p.z * dt * U / H;
      if (p.t > p.life || p.y < -.06 || p.x > 1.08) { if (p.once) P.splice(i, 1); else born(p); continue; }
      const q = Math.min(1, p.t / .8, (p.life - p.t) / 1.6), blink = p.far ? .8 : .56 + .44 * Math.sin(p.t * p.b + p.p), d = p.size * U * (p.far ? 1 : 1.7); g.globalAlpha = Math.max(0, (p.once ? Math.min(1, (p.life - p.t) * 2.4) : q) * blink * (p.far ? .42 : .95)); g.drawImage(p.far ? far : spark, p.x * W - d / 2, p.y * H - d / 2, d, d);
    }
  });
  return { el: c, burst(r, n) { if (few || W < 2) return; const o = s.el.getBoundingClientRect(); for (let i = 0; i < n; i++) { const a = R(0, 6.3), v = R(6, 24); P.push({ x: (r.left - o.left + r.width * (.5 + Math.cos(a) * .4)) * k / W, y: (r.top - o.top + r.height * (.5 + Math.sin(a) * .36)) * k / H, z: 1, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 4, a: .4, f: 2, p: a, b: 16, life: R(.5, 1.3), t: 0, size: R(.35, 1), once: { g: 6 } }); } } };
}
