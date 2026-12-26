// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 손에 느껴지는 반응을 한 곳에서 만든다: 가리킴, 누름, 고름, 정함, 큰 결정, 물림, 안 됨. 단추마다 고치지 않아도 모든 화면이 같은 느낌을 갖는다.
//   initFeel(ui, sound, settings)       문서에 한 번만 건다. 다시 부르면 소리와 설정만 바꾼다. settings.flash, settings.shake가 false면 번쩍임과 흔들림을 줄인다
//   data-feel="pick|confirm|grand|cancel|tab|toggle|step|open|none"   요소에 적으면 그 느낌. 없으면 태그, class, 글자로 정한다
//   data-fx="none"  소리만 내고 그리지 않는다(요소가 스스로 그릴 때)
//   data-maybe  안 될 수도 있는 것(등용, 다섯 명이 찬 앞줄): 소리를 먼저 내지 않고 일이 정리된 뒤에 낸다
//   data-sound="order-charge"  그 느낌에서 소리만 바꾼다      data-why="까닭"  막힌 단추를 눌렀을 때 하는 말(없으면 lock()의 까닭이나 tip)
//   feel.hit(요소, 느낌, { sound, rate, gain, x, y })   손으로 부를 때. 느낌: pick unpick confirm grand cancel tab toggle step open close got go
//   feel.deny(요소, 까닭)  누르는 도중에 불러도 된다: 고른 느낌 대신 안 되는 느낌 하나만 난다     feel.ring(x, y, 'city'|'army'|'place'|'go'|'pick'|'no', { sound:false, size, flat })     feel.hover(요소)
//   await feel.stamp(요소, '可')  붉은 도장을 쾅 찍고 잠깐 머문다     await feel.leave(요소)  작아지며 사라진다     feel.turn(요소, 1|-1)  쪽이 미끄러져 들어온다
//   await feel.fly(떠나는 요소, 닿는 요소)  금빛 구슬이 꼬리를 끌며 날아가 닿는다     feel.learn(카드, { icon, seal, line, strong, great, el, beast })  무장기를 배우거나(strong이면 강화) 한 순간. great는 R, late는 도장이 늦게 찍히는 만큼(천분의 일 초)
//   await steady(60, 700)  새로 연 화면이 고르게 그려질 때까지 기다린다(어둠을 걷기 전에)
//   feel.say(이름, { gain, rate })  소리만. 없는 이름이면 옛 이름으로, 같은 일로 방금 소리가 났으면 내지 않는다(kit.js의 sfx가 이것을 쓴다)
import { SOUNDS } from '../audio/manifest.js';

const HIT = 'button, [role="button"], [role="tab"], [role="radio"], [role="checkbox"], [role="switch"], [role="option"], [role="menuitem"], .btn, .pick, .tab, .chip, a[href], [data-feel]', WIN = '[role="dialog"], .veil, .win';
const NEW = { hover: 'ui-hover', click: 'ui-press', 'ui-click': 'ui-press', confirm: 'ui-confirm', cancel: 'ui-cancel', 'ui-back': 'ui-cancel', page: 'ui-tab', 'ui-page': 'ui-tab' };
const OLD = { 'ui-hover': 'hover', 'ui-press': 'click', 'ui-pick': 'click', 'ui-unpick': 'cancel', 'ui-toggle': 'click', 'ui-tab': 'page', 'ui-open': 'page', 'ui-close': 'cancel', 'ui-confirm': 'confirm', 'ui-grand': 'seal', 'ui-cancel': 'cancel', 'ui-deny': 'cancel', 'ui-step': 'click', 'map-city': 'click', 'map-army': 'click', 'map-place': 'click', 'map-go': 'horn', 'order-hold': 'drum-mid', 'order-advance': 'drum-mid', 'order-charge': 'drum-big', 'order-retreat': 'gong', 'aim-on': 'click', 'aim-no': 'cancel', 'got-item': 'coin', 'got-castle': 'seal', 'level-up': 'ready', 'news-good': 'news', 'news-bad': 'warn' };
// 화면 코드가 저마다 부르는 흔한 소리: 누름과 한 번에 일어나면 소리를 내지 않고 '무슨 일이었는지'만 듣는다
const HINT = { 'ui-hover': '', 'ui-press': '', 'ui-pick': 'pick', 'ui-unpick': 'unpick', 'ui-toggle': 'toggle', 'ui-tab': 'tab', 'ui-open': 'open', 'ui-close': 'close', 'ui-confirm': 'confirm', 'ui-cancel': 'cancel', 'ui-deny': 'deny', 'ui-step': '', brush: 'pick' };
const VOICE = { pick: ['ui-pick'], unpick: ['ui-unpick'], again: null, confirm: ['ui-confirm'], grand: ['ui-grand'], cancel: ['ui-cancel'], tab: ['ui-tab'], toggle: ['ui-toggle'], step: ['ui-step'], open: ['ui-open'], close: ['ui-close'], deny: ['ui-deny'], got: ['got-item'], go: ['ui-pick', .55] };
// 무장기를 익힐 때 곁들이는 소리: 그 무장기가 싸움터에서 내는 소리
const VOX = { wind: 'wind-slash', arrow: 'arrow-great', cavalry: 'cav-rush', fire: 'fire-wave', water: 'water-wave', blade: 'blade-sweep', rock: 'earth-crack', roar: 'roar-wave', lightning: 'lightning', meteor: 'meteor', spirit: 'spirit', drum: 'drum-buff', shield: 'shield-up', heal: 'heal' };
const STRONG = new Set(['ui-confirm', 'ui-grand', 'ui-deny', 'ui-cancel']), DOOR = new Set(['ui-open', 'ui-close', 'ui-tab']);
const BACK = /^(취소|닫기|덮기|그만|돌아가|처음 화면|지도로 돌아|아니|나중에|비우기|거두기|물러나기$|모두 넘기기|건너뛰기)/, BIG = /(출진하기|마중 나가기|싸움 시작|직접 싸우기|공격하기|이대로 나서기|시작하기$)/;

let snd = null, set = {}, layer = null, over = null, held = null, act = null, bubble = null, dustC = null, wired = false, nav = -1e9, px = -1, py = -1, strongAt = -1e9, doorAt = -1e9, told = '', toldAt = -1e9, run_ = { at: 0, n: 0 };
const last = {}, now = () => performance.now(), still = matchMedia('(prefers-reduced-motion: reduce)'), rem = () => Math.min(innerHeight / 67.5, innerWidth / 112), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mid = (a, b) => (a + b) / 2, wait = ms => new Promise(r => setTimeout(r, ms));
const dim = () => set?.flash === false || still.matches, quiet = () => set?.shake === false || still.matches;

// ── 소리
let mute = false;
function play(name, o, gap = 45) {
  if (mute) return null; let n = NEW[name] || name; if (!SOUNDS[n]) n = SOUNDS[OLD[n]] ? OLD[n] : name; if (!SOUNDS[n]) return null;
  const t = now(); if (t - (last[n] ?? -1e9) < gap) return null; last[n] = t; const k = NEW[name] || name; if (STRONG.has(k)) strongAt = t; if (DOOR.has(k)) doorAt = t;
  try { return snd?.play(n, o) || null; } catch { return null; }
}
const voice = (kind, o = {}) => { const v = VOICE[kind], n = o.sound || v?.[0]; if (!n) return null; if ((kind === 'open' || kind === 'close') && !o.sound && (now() - doorAt < 260 || now() - strongAt < 200)) return null; return play(n, { gain: (o.gain ?? 1) * (o.sound ? 1 : v?.[1] ?? 1), ...(o.rate ? { rate: o.rate } : {}) }); };
function say(name, o) {
  const n = NEW[name] || name, h = HINT[n];
  if (act) { if (h !== undefined) { if (h) act.hints.push(h); return null; } if (n === 'seal' && (act.k === 'confirm' || act.k === 'grand')) return null; act.loud = true; return play(n, o); }
  if (h !== undefined && now() - strongAt < 240) return null; if (DOOR.has(n) && now() - doorAt < 260) return null; return play(n, o, n === 'ui-hover' ? 60 : 45);
}

// ── 그리는 층. 다시 그려지거나 닫힌 화면에서도 끊기지 않게, 모두 화면 맨 위의 한 층에 잠깐 만들었다 지운다
const floor = () => (layer?.isConnected ? layer : (layer = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'feel', ariaHidden: 'true' }))));
// 요소의 자리. 스크롤되는 칸 밖으로 나간 부분은 잘라 낸다
function box(el) { const q = el?.getBoundingClientRect?.(); if (!q || !q.width || !q.height) return null; let l = q.left, t = q.top, r = q.right, b = q.bottom; for (let p = el.parentElement, i = 0; p && p !== document.body && i < 14; p = p.parentElement, i++) if (/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowY)) { const c = p.getBoundingClientRect(); l = Math.max(l, c.left); t = Math.max(t, c.top); r = Math.min(r, c.right); b = Math.min(b, c.bottom); } return r - l > 4 && b - t > 4 ? { x: l, y: t, w: r - l, h: b - t } : null; }
function make(cls, r) { const e = document.createElement('i'); e.className = cls; if (r) e.style.cssText = `translate:${r.x.toFixed(1)}px ${r.y.toFixed(1)}px;width:${r.w.toFixed(1)}px;height:${r.h.toFixed(1)}px`; floor().append(e); return e; }
const gone = (e, frames, ms, ease = 'ease-out', delay = 0) => { const a = e.animate(frames, { duration: ms, easing: ease, delay, fill: 'both' }); a.onfinish = a.oncancel = () => e.remove(); return a; };
const move = (el, frames, ms, ease = 'cubic-bezier(.2, .9, .3, 1)') => { if (el?.isConnected && !quiet()) el.animate(frames, { duration: ms, easing: ease }); };
const flash = (r, a = 1, ms = 300) => r && gone(make('fx-flash', r), { opacity: [a * (dim() ? .4 : 1), 0], scale: ['1', dim() ? '1' : '1.02'] }, ms, 'cubic-bezier(.3, 0, .6, 1)');
const lit = (r, a = 1, ms = 240) => r && !dim() && gone(make('fx-lit', r), { opacity: [a, 0] }, ms);
function sheen(r) { if (!r || dim() || r.w > innerWidth * .7) return; const e = make('fx-sheen', r), i = e.appendChild(document.createElement('i')), w = 5.5 * rem(); const a = i.animate({ transform: [`translateX(${-w * 1.2}px) skewX(-14deg)`, `translateX(${r.w + w * .3}px) skewX(-14deg)`] }, { duration: clamp(240 + r.w * .5, 280, 520), easing: 'ease-out', fill: 'both' }); a.onfinish = a.oncancel = () => e.remove(); }
function circle(cls, x, y, size, ms, a = 1, { flat = 1, delay = 0, from = .18 } = {}) { const e = make(cls), k = size / 15; e.style.translate = `${x}px ${y}px`; gone(e, { scale: [`${k * from} ${k * from * flat}`, `${k * .84} ${k * .84 * flat}`, `${k} ${k * flat}`], opacity: [a, a * .8, 0] }, ms, 'cubic-bezier(.12, .7, .3, 1)', delay); }
// 금가루: 캔버스 하나를 단추 둘레에 잠깐 띄운다. 한 번에 하나만
let mote = null; function dust(r, n = 70) {
  if (!r || dim()) return; dustC?.remove(); if (!mote) { mote = document.createElement('canvas'); mote.width = mote.height = 24; const g = mote.getContext('2d'), q = g.createRadialGradient(12, 12, 0, 12, 12, 12); q.addColorStop(0, '#fffbe6'); q.addColorStop(.22, '#ffdf94'); q.addColorStop(.5, 'rgba(240, 170, 70, .5)'); q.addColorStop(1, 'rgba(220, 130, 40, 0)'); g.fillStyle = q; g.fillRect(0, 0, 24, 24); }
  const u = rem(), W = Math.ceil(Math.min(innerWidth, r.w + 36 * u)), H = Math.ceil(Math.min(innerHeight, r.h + 26 * u)), X = clamp(r.x + r.w / 2 - W / 2, 0, innerWidth - W), Y = clamp(r.y + r.h / 2 - H * .6, 0, innerHeight - H), c = dustC = document.createElement('canvas'); c.width = W; c.height = H; c.style.translate = `${X}px ${Y}px`; floor().append(c); const g = c.getContext('2d'), P = [], cx = r.x + r.w / 2 - X, cy = r.y + r.h / 2 - Y;
  for (let i = 0; i < n; i++) { const s = Math.random() * 2 * (r.w + r.h), e = s < r.w ? [s, 0] : s < r.w + r.h ? [r.w, s - r.w] : s < 2 * r.w + r.h ? [s - r.w - r.h, r.h] : [0, s - 2 * r.w - r.h], x = r.x - X + e[0], y = r.y - Y + e[1], a = Math.atan2((y - cy) * 2.2, x - cx) + (Math.random() - .5) * .8, v = u * (6 + Math.random() * 20); P.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - u * (3 + Math.random() * 7), s: u * (.16 + Math.random() ** 2 * .5), l: .45 + Math.random() * .55, f: 9 + Math.random() * 16, p: Math.random() * 6 }); }
  const t0 = now(); g.globalCompositeOperation = 'lighter'; const tick = () => { const t = (now() - t0) / 1000; if (t > 1.02 || !c.isConnected) { c.remove(); if (dustC === c) dustC = null; return; } g.clearRect(0, 0, W, H); for (const p of P) { if (t >= p.l) continue; const k = (1 - Math.exp(-3.4 * t)) / 3.4, x = p.x + p.vx * k, y = p.y + p.vy * k + u * 9 * t * t, q = 1 - t / p.l, s = p.s * (.55 + .45 * q) * 4.4; g.globalAlpha = q * (.62 + .38 * Math.sin(p.f * t + p.p)); g.drawImage(mote, x - s / 2, y - s / 2, s, s); } requestAnimationFrame(tick); }; requestAnimationFrame(tick);
}

// ── 느낌마다의 모습. el은 없어도 된다(누른 뒤에 닫힌 창)
function show(el, kind, r, p) {
  if (el?.dataset.fx === 'none') return;
  r ||= box(el); if (!r) return; const x = p?.x ?? r.x + r.w / 2, y = p?.y ?? r.y + r.h / 2, u = rem(), mid = [r.x + r.w / 2, r.y + r.h / 2];
  if (kind === 'pick') { move(el, { scale: ['1.05', '.985', '1'], offset: [0, .62, 1] }, 180); flash(r, .95, 340); circle('fx-ring', x, y, clamp(Math.max(r.w, r.h) / u * 1.05, 7, 17), 430, .95); }
  else if (kind === 'unpick') move(el, { scale: ['.965', '1'] }, 150);
  else if (kind === 'tab') { move(el, { scale: ['1.035', '1'] }, 160); flash(r, .6, 260); }
  else if (kind === 'toggle') flash(r, .7, 260);
  else if (kind === 'step') move(el, { scale: ['1.08', '1'] }, 110);
  else if (kind === 'confirm') { move(el, { scale: ['1', '.945', '1.012', '1'], offset: [0, .28, .7, 1] }, 250); lit(r); flash(r, 1, 400); }
  else if (kind === 'grand') { move(el, { scale: ['1', '.93', '1.02', '1'], offset: [0, .25, .66, 1] }, 320); lit(r, 1, 340); flash(r, 1, 560); circle('fx-wave', ...mid, 40, 620, .95, { from: .1 }); circle('fx-ring', ...mid, 27, 520, .9, { delay: 60, from: .1 }); if (!dim()) gone(make('fx-rim'), { opacity: [0, .95, 0], offset: [0, .22, 1] }, 620); dust(r); }
  else if (kind === 'cancel' || kind === 'close') move(el, { scale: ['.95', '1'], opacity: ['.62', '1'] }, 140);
  else if (kind === 'got') { if (!quiet()) el?.animate({ transform: ['perspective(70rem) rotateY(88deg)', 'perspective(70rem) rotateY(-9deg)', 'perspective(70rem) rotateY(0deg)'], offset: [0, .66, 1] }, { duration: 420, easing: 'cubic-bezier(.2, .8, .3, 1)' }); setTimeout(() => { flash(box(el) || r, 1, 520); dust(box(el) || r, 44); }, quiet() ? 0 : 190); }
  else if (kind !== 'again') { move(el, { scale: ['.97', '1'] }, 140); flash(r, .7, 260); }
}
function why(t) { let w = t.dataset.why || t._why || t._tip; if (typeof w === 'function') w = w(); return !w ? '' : w.nodeType ? w.textContent : String(w).replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, ''); }
function deny(el, text, sound) {
  if (act) { act.hints.push('deny'); act.no = { el, text, sound }; return; }       // 누르는 일이 정리되기 전이면 적어 두기만 한다(settle이 한 번만 답한다). 고른 느낌과 섞이지 않는다
  const r = box(el), t = now(); if (el && el._no && t - el._no < 260) return; if (el) el._no = t; play(sound || 'ui-deny'); if (!r) return;
  gone(make('fx-no', r), { opacity: [0, 1, 1, 0], offset: [0, .1, .55, 1] }, 460, 'linear'); move(el, { translate: ['0 0', '-.5rem 0', '.42rem 0', '-.32rem 0', '.2rem 0', '-.08rem 0', '0 0'] }, 330, 'ease-out');
  if (text === undefined) text = why(el); if (!text) return; told = text; toldAt = t; document.querySelector('.tip.on')?.classList.remove('on'); bubble?.remove();
  const b = bubble = make('fx-why'); b.setAttribute('role', 'status'); b.textContent = text; const q = b.getBoundingClientRect(), g = .7 * rem(), y = r.y - q.height - g; b.style.translate = `${clamp(r.x + r.w / 2 - q.width / 2, 8, innerWidth - q.width - 8)}px ${y > 6 ? y : Math.min(innerHeight - q.height - 6, r.y + r.h + g)}px`;
  const ms = 1500 + text.length * 48; gone(b, { opacity: [0, 1, 1, 0], transform: ['translateY(.5rem)', 'none', 'none', 'none'], offset: [0, 120 / ms, 1 - 260 / ms, 1] }, ms, 'linear');
}

// ── 무엇을 눌렀는지 정하기
const find = e => { const t = e.target?.closest?.(HIT); return t && t.dataset.feel !== 'none' ? t : null; }, off = t => t.disabled || t.getAttribute('aria-disabled') === 'true' || t.classList.contains('off'), isOn = t => t.classList.contains('on') || t.getAttribute('aria-pressed') === 'true' || t.getAttribute('aria-selected') === 'true' || t.getAttribute('aria-checked') === 'true', wins = () => document.querySelectorAll(WIN).length;
const word = t => { let s = ''; for (const n of t.childNodes) if (!n.classList?.contains('key')) s += n.textContent; return (s.trim() || t.getAttribute('aria-label') || '').replace(/\s+/g, ' '); };
function kindOf(t) {
  const d = t.dataset.feel; if (d) return d; const role = t.getAttribute('role'), c = t.classList, on = isOn(t);
  if (role === 'switch' || c.contains('switch')) return 'toggle'; if (role === 'tab' || c.contains('tab')) return on ? 'again' : 'tab'; if (role === 'radio' || role === 'option') return on ? 'again' : 'pick';
  if (role === 'checkbox' || t.hasAttribute('aria-pressed') || t.hasAttribute('aria-checked')) return on ? 'unpick' : 'pick'; if (c.contains('pick')) return on ? 'maybe' : 'pick'; if (c.contains('win-x')) return 'cancel';
  const w = word(t); if (BACK.test(w)) return 'cancel'; return c.contains('main') ? (c.contains('big') && BIG.test(w) ? 'grand' : 'confirm') : 'go';
}
function hover(t, key) { const n = now(); play('ui-hover', undefined, 60); clearTimeout(hover.t); hover.t = setTimeout(() => { if ((key || over === t) && t.isConnected && t.dataset.fx !== 'none') sheen(box(t)); }, key ? 0 : 26); return n; }
function press(t, key) { release(); const r = t.dataset.fx !== 'none' && box(t); t.classList.add('fx-dn'); held = { t, e: r && make('fx-shade', r) }; if (!key) play('ui-press'); }
function release() { if (!held) return; const h = held; held = null; h.t.classList.remove('fx-dn'); if (h.e) gone(h.e, { opacity: [1, 0] }, 110); }
// 숫자를 한 칸씩: 이어서 누르면 소리가 조금씩 높아지거나 낮아진다
const stepRate = t => { const down = t.dataset.step === 'down' || /^[-−–◀‹<]/.test(word(t)), n = now(); run_ = n - run_.at < 700 && run_.down === down ? { at: n, n: Math.min(12, run_.n + 1), down } : { at: n, n: 0, down }; return down ? 1 - run_.n * .02 : 1 + run_.n * .028; };
function settle(a) {
  if (act === a) act = null; const el = a.t.isConnected ? a.t : document.elementFromPoint(a.cx, a.cy)?.closest?.(HIT), on = !!el && isOn(el), d = wins() - a.wins, H = a.hints; let k = a.k;
  if (H.includes('deny') || (H.includes('cancel') && (k === 'pick' || k === 'confirm' || k === 'grand') && !(on && !a.was))) k = 'deny';
  else if (k === 'go' || k === 'maybe') { if (!a.was && on) k = 'pick'; else if (a.was && el && !on) k = 'unpick'; else if (k === 'maybe') k = 'again'; else if (d > 0) k = 'open'; else if (d < 0 || H.includes('close')) k = 'close'; else k = ['cancel', 'confirm', 'tab', 'toggle', 'pick', 'open'].find(x => H.includes(x)) || 'go'; }
  else if (k === 'cancel' && d < 0) k = 'close';
  if (k === 'deny') { a.snd?.stop?.(.012); const q = a.no; return deny(q?.el?.isConnected ? q.el : el || null, q ? q.text : '', q?.sound); }
  if (a.loud && k !== 'grand') a.snd?.stop?.(.05); else if (k !== a.k || !a.snd) voice(k, { sound: a.sound, rate: k === 'step' ? stepRate(a.t) : undefined });
  show(el, k, el ? null : a.r, a.p);
}

function wire() {
  wired = true; const on = (n, f, o = true) => addEventListener(n, f, o);
  on('pointerover', e => { const t = find(e), same = e.clientX === px && e.clientY === py; px = e.clientX; py = e.clientY; if (t === over) return; over = t; if (t && !same && !off(t) && e.pointerType !== 'touch') hover(t); });      // 화면이 다시 그려져서 제자리에 나타난 단추에는 소리를 내지 않는다
  on('pointerdown', e => { if (e.button) return; const t = find(e); if (t && !off(t)) return press(t); const u = t || document.elementFromPoint(e.clientX, e.clientY)?.closest?.(HIT); if (u?.disabled) deny(u); });     // 막힌 단추(disabled)는 click을 보내지 않아서 여기서 답한다
  for (const n of ['pointerup', 'pointercancel', 'dragstart', 'keyup', 'scroll']) on(n, release); on('blur', e => { if (e.target === window) release(); });
  on('keydown', e => { if (/^(Arrow|Tab|Key[WASD]$)/.test(e.code)) nav = now(); if (!e.repeat && ['Enter', 'NumpadEnter', 'Space'].includes(e.code)) { const t = document.activeElement?.closest?.(HIT); if (t && !off(t) && t.dataset.feel !== 'none') { press(t, true); setTimeout(() => { if (held?.t === t) release(); }, 160); } } });
  on('focusin', e => { if (now() - nav < 160) { const t = find(e); if (t && !off(t)) hover(t, true); } });
  on('input', e => { const t = e.target; if (t.type !== 'range' || t.dataset.feel === 'none') return; const v = (t.value - t.min) / (t.max - t.min || 1); play('ui-step', { rate: .86 + v * .42 }, 42); });
  on('click', e => {
    const t = find(e); if (!t) return; if (off(t)) return deny(t); const q = t.getBoundingClientRect(), key = !e.detail, cx = q.left + q.width / 2, cy = q.top + q.height / 2, k = kindOf(t);
    const a = act = { t, k, was: isOn(t), r: box(t), cx, cy, p: key ? { x: cx, y: cy } : { x: e.clientX, y: e.clientY }, hints: [], wins: wins(), sound: t.dataset.sound, loud: false, snd: null };
    if (!t.hasAttribute('data-maybe') && (k === 'pick' || k === 'confirm' || k === 'grand' || k === 'tab' || k === 'toggle' || k === 'unpick')) a.snd = voice(k, { sound: a.sound }); setTimeout(() => settle(a), 0);
  });
  // 창이 열리고 닫히는 소리는 누가 열었든 여기서 한 번만
  const isWin = n => n.nodeType === 1 && n.id !== 'feel' && (n.matches(WIN) || !!n.querySelector(':scope > [role="dialog"], :scope > .win')), eye = new MutationObserver(L => { let a = 0, b = 0; for (const m of L) { for (const n of m.addedNodes) a += isWin(n); for (const n of m.removedNodes) b += isWin(n); } if (a !== b) voice(a > b ? 'open' : 'close'); });
  eye.observe(document.body, { childList: true }); const ui = document.getElementById('ui'); if (ui) eye.observe(ui, { childList: true });
}

// 화면이 고르게 그려질 때까지 기다린다: 이어진 다섯 장이 모두 제때 나오면 끝난다. 아무리 늦어도 max까지만(천분의 일 초)
export const steady = (min = 60, max = 700) => new Promise(ok => { const t0 = now(), T = setTimeout(ok, max); let a = 0, n = 0; requestAnimationFrame(function f(t) { n = a && t - a < 26 ? n + 1 : 0; a = t; const d = now() - t0; if (n >= 5 && d >= min) { clearTimeout(T); ok(); } else if (d < max) requestAnimationFrame(f); }); });
// 숨은 첫 그리기: 효과를 보이지 않게(0.004) 한 번씩 그려 둔다. 그래픽카드가 처음 그리는 것을 준비하느라 첫 단추에서 멈칫하지 않게 한다. 치우는 함수를 돌려준다(kit.js의 warmParts가 부른다)
export function rehearse() {
  const r = { x: 60, y: 60, w: 300, h: 90 }, f = floor(), L = ['flash', 'lit', 'shade', 'no', 'sheen', 'stamp', 'ring', 'wave', 'orb', 'rim', 'why'].map(k => { const big = /ring|wave|orb/.test(k), e = make('fx-' + k, big || k === 'rim' || k === 'why' ? null : r); if (k === 'sheen') e.append(document.createElement('i')); if (k === 'stamp' || k === 'why') e.textContent = '可'; if (k === 'stamp') e.style.fontSize = '60px'; if (big) e.style.translate = '300px 300px'; e.animate({ opacity: [.004, .005], ...(big ? { scale: ['2', '2.6'] } : {}) }, 4000); return e; });
  f.style.zIndex = 100; dust({ ...r, y: 200 }, 16); const c = dustC; if (c) c.style.opacity = .004; return () => { for (const e of L) e.remove(); c?.remove(); f.style.zIndex = ''; };
}

export function initFeel(ui, sound, settings) { if (sound) snd = sound; if (settings) set = settings; if (!wired) wire(); }
export const feel = {
  say, hover: t => hover(t, true), deny, told: t => t === told && now() - toldAt < 400,
  hit(el, kind = 'pick', o = {}) { if (kind === 'none') return; if (kind === 'deny') return deny(el, o.why, o.sound); if (o.sound !== false) voice(kind, { rate: kind === 'step' && el && !o.rate ? stepRate(el) : o.rate, ...o }); show(el, kind, o.rect, o.x != null ? o : null); },
  ring(x, y, kind = 'pick', o = {}) {
    const S = { city: 'map-city', army: 'map-army', place: 'map-place', go: 'map-go', pick: 'ui-pick', no: 'aim-no' }; if (o.sound !== false) play(o.sound || S[kind] || kind, { gain: o.gain ?? 1 });
    const no = kind === 'no', flat = o.flat ?? (kind === 'pick' ? 1 : .62), size = o.size || { city: 15, place: 14, go: 18, army: 11 }[kind] || 9, cls = no ? 'fx-wave' : 'fx-ring'; circle(cls, x, y, size, no ? 340 : 560, 1, { flat }); if (!no && kind !== 'pick') circle(cls, x, y, size * .7, 520, .8, { flat, delay: 110 });
  },
  async stamp(el, ch = '可', { hold = 420, sound = 'seal', size, tilt = -9 } = {}) {
    const r = box(el); if (!r) return; const u = rem(), s = size ? size * u : clamp(Math.min(r.w, r.h) * .62, 4 * u, 11 * u), e = make('fx-stamp', { x: r.x + (r.w - s) / 2, y: r.y + (r.h - s) / 2, w: s, h: s }); e.textContent = ch; e.style.fontSize = s * (ch.length > 1 ? .4 : .74) + 'px'; e.style.rotate = tilt + 'deg';
    e.animate(quiet() ? { opacity: [0, 1] } : { scale: ['2.7', '.93', '1.04', '1'], opacity: [0, 1, 1, 1], offset: [0, .42, .66, 1] }, { duration: 300, easing: 'cubic-bezier(.3, .1, .3, 1)', fill: 'both' }); await wait(quiet() ? 0 : 120); play(sound); flash(r, .7, 320); move(el, { translate: ['0 0', '.22rem .3rem', '-.16rem -.1rem', '.08rem .04rem', '0 0'] }, 280);
    await wait(Math.max(0, hold - 120)); gone(e, { opacity: [1, 0] }, 260, 'ease-in', 160);
  },
  async fly(from, to, { ms = 270 } = {}) {
    const a = box(from), b = box(to); if (!a || !b || still.matches) return; const u = rem(), x0 = a.x + a.w / 2, y0 = a.y + a.h / 2, x1 = b.x + b.w / 2, y1 = b.y + b.h / 2, cx = mid(x0, x1) + (x1 > x0 ? 2 : -2) * u, cy = Math.min(y0, y1) - 6 * u, at = k => `${((1 - k) ** 2 * x0 + 2 * (1 - k) * k * cx + k * k * x1).toFixed(1)}px ${((1 - k) ** 2 * y0 + 2 * (1 - k) * k * cy + k * k * y1).toFixed(1)}px`, path = Array.from({ length: 11 }, (_, j) => at(j / 10));
    play('ui-confirm', { gain: .7 }); for (let i = 7; i >= 0; i--) gone(make('fx-orb'), { translate: path, scale: [`${1 - i * .08}`, `${i ? .5 - i * .04 : 1.3}`], opacity: [1 - i * .11, 1 - i * .11, i ? 0 : 1] }, ms, 'cubic-bezier(.5, .05, .8, .75)', i * 12); await wait(ms);
  },
  learn(card, { icon, seal, line, strong = false, great = false, el = 'blade', beast, late = 0 } = {}) {
    const r = box(card), c = box(icon) || r, big = strong || great; if (!r) return; const x = c.x + c.w / 2, y = c.y + c.h / 2;
    play(big ? 'drum-big' : 'drum-mid'); play(VOX[el] || VOX.blade, { gain: big ? .6 : .42 }); if (strong) { play('level-up', { gain: .8 }); play(beast, { gain: .55 }); } if (great) setTimeout(() => play('gong', { gain: .5 }), 70);
    lit(r, big ? .85 : .5, big ? 420 : 280); flash(r, big ? 1 : .85, big ? 800 : 520); circle('fx-ring', x, y, big ? 31 : 21, big ? 660 : 500, 1, { from: .1 }); circle('fx-wave', x, y, big ? 48 : 28, big ? 780 : 580, .95, { from: .08, delay: 40 }); if (big) { circle('fx-ring', x, y, 46, 860, .8, { from: .1, delay: 130 }); if (!dim()) gone(make('fx-rim'), { opacity: [0, .95, 0], offset: [0, .2, 1] }, 760); } dust(big ? r : c, big ? 120 : 66);
    move(icon, { scale: big ? ['.7', '1.36', '.96', '1'] : ['.8', '1.22', '.98', '1'], offset: [0, .3, .7, 1] }, big ? 540 : 420); move(card, { translate: big ? ['0 0', '0 -1rem', '0 .18rem', '0 0'] : ['0 0', '0 -.4rem', '0 .06rem', '0 0'] }, big ? 480 : 320);
    setTimeout(() => { if (!seal?.isConnected) return; play('seal', { gain: .9 }); move(seal, { scale: ['2.8', '.88', '1.06', '1'], opacity: [0, 1, 1, 1], offset: [0, .5, .76, 1] }, 270); flash(box(line || seal), .8, 460); }, quiet() ? 0 : late || 200);
  },
  // 숨은 첫 그리기를 하는 동안(true) 모든 효과를 거의 투명하게 그리고 소리는 내지 않는다
  veil(on) { mute = on; Object.assign(floor().style, on ? { opacity: .004, zIndex: 100 } : { opacity: '', zIndex: '' }); },
  async leave(el, ms = 120) { if (!el?.isConnected) return; el.style.pointerEvents = 'none'; el.animate({ opacity: [1, 0], ...(quiet() ? {} : { scale: ['1', '.965'] }) }, { duration: ms, easing: 'ease-in', fill: 'forwards' }); await wait(ms); },
  turn(el, dir = 1) { if (el?.isConnected) el.animate({ opacity: [0, 1], ...(quiet() ? {} : { translate: [`${dir * 1.5}rem 0`, '0 0'] }) }, { duration: 210, easing: 'cubic-bezier(.2, .8, .3, 1)' }); },
};
