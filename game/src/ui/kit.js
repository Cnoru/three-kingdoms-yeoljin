// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 화면 부품 모음. 모든 화면은 여기 있는 것으로 만든다. 모습은 theme.css, 손에 느껴지는 반응과 소리는 feel.js가 맡는다. 한눈에 보기: /dev/kit.html
//   h('div.row#id', {title, onclick, style:{}, html}, 자식...)  → 요소
//   button(글자, 누를 때, {kind:'main'|'ghost', big, slim, key:'KeyZ', han:'戰' 크림색 한자 조각, tip, off, feel:'grand', sound:'horn'})
//   win('출진 준비', {han:'出陣', onclose, cls, tools, veil}, 자식...) 큰 창    plaque(글, 한자) 문패    head(글, 오른쪽 말) 작은 제목
//   face(장수 id, {w:'8rem', flip, name, seals:['favor','grudge','sworn']}), bar(값 0~1, 색), seal(종류), flag(세력), keycap('KeyZ'), han('黃忠') 한자
//   tip(요소, 글 또는 함수), restTip() 화면을 열 때 말풍선 재우기, toast(글, 'good'|'bad'), ask({title, text, yes, no, danger, feel:'grand'}) → Promise<boolean>
import { OFFICER, SWORN, HAN } from '../data/officers.js';
import { FACTIONS, lookOf, factionOf } from '../data/world.js';
import { feel, initFeel, rehearse, steady } from './feel.js';
import { ASSETS } from '../root.js';
export { feel };

export function h(sel, props, ...kids) {
  if (props != null && (typeof props !== 'object' || props.nodeType || Array.isArray(props))) { kids.unshift(props); props = null; }
  const m = /^([a-z0-9]*)(#[\w-]+)?((?:\.[\w-]+)*)$/i.exec(sel) || [0, 'div'], e = document.createElement(m[1] || 'div'); if (m[2]) e.id = m[2].slice(1); if (m[3]) e.className = m[3].slice(1).replaceAll('.', ' ');
  for (const [k, v] of Object.entries(props || {})) { if (v == null || v === false) continue; if (k === 'style') { for (const [a, b] of Object.entries(v)) a.startsWith('--') ? e.style.setProperty(a, b) : (e.style[a] = b); } else if (k === 'html') e.innerHTML = v; else if (k === 'class') e.className += ' ' + v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'tip') tip(e, v); else if (k in e && k !== 'list') { try { e[k] = v; } catch { e.setAttribute(k, v); } } else e.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat(9)) if (c != null && c !== false) e.append(c.nodeType ? c : String(c)); return e;
}
// 소리. 단추를 누른 소리는 feel.js가 알아서 내므로 화면에서 따로 부르지 않아도 되고, 불러도 두 번 나지 않는다
export const useSound = s => initFeel(null, s), sfx = (n, o) => feel.say(n, o);

const KEYNAME = { Space: '스페이스', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', AltLeft: 'Alt', Enter: 'Enter', Escape: 'Esc', Tab: 'Tab', Backspace: '←', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', MouseLeft: '왼쪽 단추', MouseRight: '오른쪽 단추', Backquote: '`', Minus: '-', Equal: '=', Comma: ',', Period: '.', Slash: '/' };
export const keyName = c => !c ? '' : KEYNAME[c] || c.replace(/^Key|^Digit|^Numpad/, '');
export const keycap = c => h('span.key', keyName(c));
// feel: 'confirm' 'grand' 'cancel' … (없으면 종류와 글자로 정한다). sound: 그 소리로 바꾼다('none'이면 소리 없이)
const FEEL = { 'ui-confirm': 'confirm', confirm: 'confirm', 'ui-back': 'cancel', cancel: 'cancel', 'ui-page': 'tab', page: 'tab', none: 'again' }, PLAIN = new Set(['click', 'ui-click', 'seal']);
export function button(label, fn, o = {}) {
  const b = h('button.btn' + (o.kind ? '.' + o.kind : '') + (o.big ? '.big' : '') + (o.slim ? '.slim' : ''), { type: 'button', disabled: !!o.off, tip: o.tip, onclick: e => { if (!b.disabled) fn?.(e); } }, o.han ? h('i.ht', { 'aria-hidden': 'true' }, hj(o.han)) : null, label, o.key ? keycap(o.key) : null);
  const f = o.feel || FEEL[o.sound]; if (f) b.dataset.feel = f; else if (o.sound && !PLAIN.has(o.sound)) b.dataset.sound = o.sound; return b;
}
export const bar = (v = 0, color, o = {}) => { const e = h('div.bar' + (o.rev ? '.rev' : ''), { style: { '--c': color || 'var(--red)', ...(o.h ? { height: o.h } : {}) } }, o.ghost ? h('b') : null, h('i')); e.set = x => { x = Math.max(0, Math.min(1, x || 0)); if (Math.abs((e._v ?? -1) - x) > .002) { e._v = x; e.style.setProperty('--v', x.toFixed(3)); } return e; }; return e.set(v); };
export const SEAL = { favor: ['은혜', '입은 은혜를 잊지 않음. 우리에게 입은 은혜라면 한 번 길을 비켜 주고, 쉽게 우리 편이 됨'], grudge: ['원한', '품은 원한을 잊지 않음. 그 일을 한 장수가 싸움에 나오면 곧장 달려듦'], sworn: ['의형제', '한 사람을 베면 다른 사람이 원한을 품음'], wish: ['점찍음', '얻고 싶은 장수로 표시함'], fav: ['아낌', '아끼는 장수로 표시함'] };
export const seal = (k, o = {}) => h('span.seal.' + k, { tip: o.tip === false ? null : (o.tip || SEAL[k][1]) }, SEAL[k][0]);
export const isSworn = id => SWORN.some(g => g.includes(id));
// 얼굴 그림. w(rem 수나 '5rem' 같은 글)를 주면 화면에 실제로 놓일 크기를 따져 알맞게 줄여 둔 그림(s, m)을 고른다
export const portraitUrl = (id, w) => { const px = (typeof w === 'number' ? w : w ? parseFloat(w) || { 'var(--pw)': 10.7, 'var(--cw)': 5.75 }[w] || 8 : 99) * Math.min(innerHeight / 67.5, innerWidth / 112) * (globalThis.devicePixelRatio || 1); return `${ASSETS}portraits/${px <= 84 ? 's/' : px <= 196 ? 'm/' : ''}${id}.webp`; };
export const iconUrl = n => `${ASSETS}icons/${n}.webp`;
// 붓글씨 한자 글꼴(Yuji Boku)에 없는 글자는 같은 글자의 다른 꼴로 바꾼다
const SAME = { 黃: '黄', 吳: '呉', 德: '徳', 蔣: '蒋', 淸: '清', 靑: '青', 黑: '黒', 擊: '撃', 橫: '横', 眞: '真', 敎: '教', 産: '産', 强: '強', 增: '増', 戶: '戸', 錄: '録', 綠: '緑', 步: '歩', 虛: '虚' };
export const hj = t => String(t ?? '').replace(/[㐀-鿿]/g, c => SAME[c] || c), han = (t, cls = '') => h('span.han' + (cls ? '.' + cls : ''), { 'aria-hidden': 'true' }, hj(t));
// 초상 파일이 있는지 한 번만 알아본다: 없는 장수는 세력 색 바탕에 성씨 한자를 보인다. 파일이 나중에 들어오면 저절로 초상이 된다
const seen = new Map(), wish = new Map(), look = id => { if (!seen.has(id)) { seen.set(id, null); const im = new Image(), on = v => { seen.set(id, v); for (const f of wish.get(id) || []) f(v); wish.delete(id); }; im.onload = () => on(true); im.onerror = () => on(false); im.src = `${ASSETS}portraits/s/${id}.webp`; } return seen.get(id); };
export const hasPortrait = id => look(id);          // true, false, 아직 모르면 null
export function face(id, o = {}) {
  const d = OFFICER[id], F = FACTIONS[o.f || d?.f], sur = hj(HAN[id] || '將'), has = look(id), none = has === false, img = h('div.img'), show = () => { img.style.backgroundImage = `url("${portraitUrl(id, o.w || 6)}")`; }, e = h('div.face' + (o.flip ? '.flip' : '') + (o.out ? '.out' : '') + (none ? '.nopic' : '') + (o.name === false ? '.bare' : ''), { style: { '--w': o.w || '6rem', '--fc': o.color || F?.color || '#7a6547' }, 'data-id': id, tip: o.tip }, h('span.sur' + (sur.length > 1 ? '.two' : ''), { 'aria-hidden': 'true' }, sur.length > 1 ? [...sur].flatMap((c, i) => (i ? [h('br'), c] : [c])) : sur), img, o.name === false ? null : h('div.nameplate', o.label || d?.name || id), o.seals?.length ? h('div.seals', o.seals.slice(0, 2).map(k => seal(k))) : null);
  if (has) show(); else if (has === null) (wish.get(id) || wish.set(id, []).get(id)).push(v => (v ? show() : e.classList.add('nopic')));
  if (o.onclick) { e.classList.add('pick'); e.tabIndex = 0; e.setAttribute('role', 'button'); if (!o.label && d) e.setAttribute('aria-label', d.name); e.addEventListener('click', () => o.onclick(id)); e.addEventListener('keydown', k => { if (k.target === e && (k.code === 'Enter' || k.code === 'Space')) { k.preventDefault(); e.click(); } }); } return e;
}
// 세력 깃발. map을 주면 그 판의 세력(저장 목록에는 지금 판에 없는 군주도 있다)
export const flag = (f, o = {}) => { const F = (o.map && factionOf(f, o.map)) || lookOf(f); return h('span.flag', { style: { '--w': o.w || '1.7rem', '--fc': F.color, ...(F.ink ? { '--fi': F.ink, ...(/^#[0-7]/.test(F.ink) ? { '--ft': '0 1px 1px rgba(255, 255, 255, .5)' } : {}) } : {}) }, 'aria-hidden': 'true' }, hj(F.flag)); };      // 밝은 그림자는 짙은 글자에만. 동탁의 금빛 董은 어두운 그림자 위에 선다
export const icon = (name, w = '2.4rem') => h('span', { style: { display: 'inline-block', width: w, height: w, background: `url("${iconUrl(name)}") center / contain no-repeat`, flex: 'none' } });

// 문패, 작은 제목, 큰 창. win()은 창을 담은 가림막을 돌려준다(.box가 창). 화면 안에 붙이면 그 화면을 덮는다
export const plaque = (text, hanja, o = {}) => h('header.plaque' + (o.small ? '.small' : '') + (o.flat ? '.flat' : ''), h('h2', text), hanja ? han(hanja) : null);
export const head = (text, note) => h('div.head', h('span', text), note ? h('span.muted', note) : null);
export function win(title, o = {}, ...kids) {
  restTip(); let shut = false; const close = async () => { if (shut || !o.onclose) return; shut = true; await feel.leave(box); shut = false; o.onclose(); };
  const box = h('section.win' + (o.cls ? '.' + o.cls : ''), { role: 'dialog', 'aria-modal': 'true', 'aria-label': o.label || title, style: o.style }, title ? plaque(title, o.han) : null, kids, o.tools ? h('div.win-tools', o.tools) : null, o.onclose ? h('button.win-x', { type: 'button', 'aria-label': '닫기', tip: '닫기 (Esc)', onclick: close }) : null);
  if (o.veil === false) { box.box = box; box.shut = close; return box; } const v = h('div.win-veil', { onmousedown: e => { if (e.target === v && o.onclose) { feel.say('ui-close'); close(); } } }, box); v.box = box; v.shut = close; return v;
}

// 도움말 말풍선. 마우스로 가리켜 잠깐 머물면 뜬다. 방금 고른 것을 덮지 않게, 단추나 키를 누른 뒤와 새 창이 열린 뒤에는 마우스를 정말로(6px 넘게) 움직일 때까지 뜨지 않는다.
// 키보드로는 Tab이나 화살표로 옮겨 간 것에 머물 때만 뜬다. 카드처럼 큰 것은 위가 아니라 옆에 띄우고, data-clear를 적은 칸(앞줄, 싸움 예상 같은 것)은 되도록 가리지 않는다
let tipBox, tipTimer, tipEye, tipFor = null, tipAt = null, awake = false, mx = NaN, my = 0, ox = 0, oy = 0, navAt = -1e9, restAt = -1e9;
const tipOf = t => { for (; t && t !== document.documentElement; t = t.parentElement) if (t._tip) return t; return null; }, later = (el, ms) => { clearTimeout(tipTimer); tipTimer = setTimeout(() => showTip(el), ms); };
export function tip(el, text) { if (text) el._tip = text; return el; }
export const hideTip = () => { clearTimeout(tipTimer); clearInterval(tipEye); tipFor = null; tipBox?.classList.remove('on'); };
// 말풍선을 재운다: 마우스가 정말로 움직일 때까지 뜨지 않는다. 누름과 키, win()과 ask()는 스스로 부르고, 저절로 열리는 화면은 열 때 부른다
export const restTip = () => { hideTip(); awake = false; tipAt = null; ox = mx; oy = my; restAt = performance.now(); };
function showTip(el) {
  if (!el.isConnected || el.closest('[inert]')) return; const t = typeof el._tip === 'function' ? el._tip() : el._tip; if (!t) return; tipBox ||= document.body.appendChild(h('div.tip', { role: 'tooltip' })); tipBox.replaceChildren(...(t.nodeType ? [t] : [h('span', { html: String(t) })]));
  const r = el.getBoundingClientRect(), b = tipBox.getBoundingClientRect(), W = innerWidth, H = innerHeight, u = Math.min(H / 67.5, W / 112), g = .65 * u, cl = (v, m) => Math.max(8, Math.min(m, v)), X = cl(r.left + r.width / 2 - b.width / 2, W - b.width - 8), Y = cl(r.top, H - b.height - 8);
  const up = [X, r.top - b.height - g], down = [X, r.bottom + g], right = [r.right + g, Y], left = [r.left - b.width - g, Y], keep = [...document.querySelectorAll('[data-clear]')].filter(k => !k.contains(el)).map(k => k.getBoundingClientRect()), over = (x, y, q) => Math.max(0, Math.min(x + b.width, q.right) - Math.max(x, q.left)) * Math.max(0, Math.min(y + b.height, q.bottom) - Math.max(y, q.top));
  let at = up, low = Infinity; (r.height > 5.5 * u ? [right, left, up, down] : [up, down, right, left]).forEach(([x, y], i) => { const out = Math.max(0, 6 - x) + Math.max(0, x + b.width + 6 - W) + Math.max(0, 6 - y) + Math.max(0, y + b.height + 6 - H), s = i + (out ? 1e7 + out * 1e4 : 0) + keep.reduce((a, q) => a + over(x, y, q), 0) / 40; if (s < low) { low = s; at = [x, y]; } });
  tipBox.style.left = cl(at[0], W - b.width - 8) + 'px'; tipBox.style.top = cl(at[1], H - b.height - 8) + 'px'; tipBox.classList.add('on'); tipFor = el; clearInterval(tipEye); tipEye = setInterval(() => { if (!el.isConnected || el.closest('[inert]')) hideTip(); }, 200);
}
if (globalThis.document) {
  const on = (n, f) => addEventListener(n, f, true);
  on('pointermove', e => { const x = e.clientX, y = e.clientY; if (x === mx && y === my) return; if (mx !== mx) { mx = ox = x; my = oy = y; return; } mx = x; my = y; if (!awake) { if (Math.hypot(x - ox, y - oy) < 6) return; awake = true; } const t = tipOf(e.target); if (t === tipAt) return; tipAt = t; hideTip(); if (t) later(t, performance.now() - restAt < 1500 ? 560 : 260); });
  on('pointerdown', e => { mx = e.clientX; my = e.clientY; restTip(); }); on('wheel', () => { if (tipFor) restTip(); }); on('blur', e => { if (e.target === window) restTip(); });
  on('keydown', e => { if (/^(Tab|Arrow)/.test(e.code)) navAt = performance.now(); restTip(); });
  on('focusin', e => { if (e.target._tip && performance.now() - navAt < 250) later(e.target, 640); }); on('focusout', e => { if (tipFor === e.target) hideTip(); }); document.documentElement.addEventListener('mouseleave', restTip);
}
// 문장마다 한 덩어리로 묶는다: 줄이 문장 사이에서 먼저 바뀐다. h('p', phrase('첫 문장이에요. 둘째 문장이에요.'))
export const phrase = t => String(t ?? '').split(/(?<=[.!?…]["'”’)]?)\s+/).flatMap((s, i) => (i ? [' ', h('span.sn', s)] : [h('span.sn', s)]));
// 편지나 큰 창이 열릴 때 떠 있던 알림을 치운다
export const hush = () => toasts?.replaceChildren();
let toasts; export function toast(text, kind = '') { if (feel.told(String(text))) return; toasts ||= document.body.appendChild(h('div.toasts', { role: 'status' })); [...toasts.children].find(x => x.textContent === String(text))?.remove(); const t = h('div.toast' + (kind ? '.' + kind : ''), text); toasts.append(t); while (toasts.children.length > 4) toasts.firstChild.remove(); setTimeout(() => { t.style.transition = 'opacity .5s'; t.style.opacity = 0; setTimeout(() => t.remove(), 520); }, 2600 + String(text).length * 45); }
// 물음창. 되돌릴 수 없는 일은 danger:true
export function ask({ title, text, body, yes = '네', no = '아니요', danger = false, feel: how = 'confirm' } = {}) {
  restTip(); return new Promise(done => { const old = document.activeElement; let over = false; const end = async v => { if (over) return; over = true; removeEventListener('keydown', on, true); feel.leave(box, 110); await feel.leave(v2, 110); v2.remove(); old?.focus?.({ preventScroll: true }); done(v); }; const on = e => {
      if (e.code === 'Escape') { e.stopPropagation(); e.preventDefault(); end(false); }
      else if (e.repeat && ['Space', 'Enter', 'NumpadEnter'].includes(e.code)) { e.stopPropagation(); e.preventDefault(); }       // 전부터 누르고 있던 키가 새 단추를 누르지 않게
      else if (e.code === 'Tab') { const B = [...v2.querySelectorAll('button:not(:disabled), input, [tabindex="0"]')], i = B.indexOf(document.activeElement); e.stopPropagation(); e.preventDefault(); B[(i + (e.shiftKey ? B.length - 1 : 1)) % B.length]?.focus(); }
      else if (/^Arrow(Left|Right)$/.test(e.code) && !body) { const B = [...v2.querySelectorAll('button:not(:disabled)')], i = B.indexOf(document.activeElement); e.stopPropagation(); e.preventDefault(); B[clampI(i + (e.code === 'ArrowLeft' ? -1 : 1), B.length)]?.focus(); }
    };
    const box = h('div.win.ask', title ? h('h2', title) : null, title && (text || body) ? h('hr') : null, text ? h('p', phrase(text)) : null, body || null, h('div.row', no ? button(no, () => end(false), { kind: 'ghost', feel: 'cancel' }) : null, button(yes, () => end(true), { kind: 'main', feel: how }))), v2 = h('div.veil', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title || text || '' }, box);
    document.body.append(v2); addEventListener('keydown', on, true); v2.querySelector(danger && no ? '.btn.ghost' : '.btn.main')?.focus({ preventScroll: true }); });
}
const clampI = (i, n) => Math.max(0, Math.min(n - 1, i));
// 조사 붙이기: josa('조운','은/는') → '조운은'
export function josa(word, pair) { const [a, b] = pair.split('/'), c = String(word).charCodeAt(String(word).length - 1); let has = false, r = false; if (c >= 0xac00 && c <= 0xd7a3) { const k = (c - 0xac00) % 28; has = k > 0; r = k === 8; } else if (c >= 48 && c <= 57) { has = '013678'.includes(String.fromCharCode(c)); r = '178'.includes(String.fromCharCode(c)); } else if (/(^|[^A-Za-z])[LMNR]$/.test(word)) { has = true; r = /[LR]$/.test(word); } else if (/(Tab|Caps ?Lock|Backspace)$/i.test(word)) has = !/space$/i.test(word); if (pair === '으로/로') return word + (has && !r ? '으로' : '로'); return word + (has ? a : b); }
export const comma = n => Math.round(n).toLocaleString('ko-KR');

// 부품을 쓰기 전에 한 번 부른다(여러 번 불러도 된다): 느낌을 걸고, 글꼴과 자주 쓰는 그림을 미리 풀어 둔다. 다 되면 끝나는 약속을 돌려준다
let ready; export function initKit() {
  initFeel(); return ready ||= Promise.allSettled(['lacquer', 'edge', 'frame', 'plaque', 'btn', 'main', 'grand', 'hover', 'picked', 'glow', 'ring', 'wave', 'rim', 'parch', 'torn'].map(n => { const im = new Image(); im.src = `${ASSETS}ui/${n}.webp`; keep.push(im); return im.decode(); }).concat([['400', 'Song Myung'], ['400', 'Gowun Batang'], ['700', 'Gowun Batang'], ['400', 'East Sea Dokdo'], ['400', 'Yuji Boku', '三國']].map(([w, f, t = '가A1']) => document.fonts.load(`${w} 20px '${f}'`, t))));
}
const keep = [];
// 숨은 첫 그리기: 불러오기 화면이 덮고 있는 동안 부품을 보이지 않게(0.004) 한 번씩 그려 둔다. 처음 여는 화면과 처음 누르는 단추에서 멈칫하지 않게 한다
export async function warmParts() {
  await initKit(); const off = rehearse(), some = (...a) => h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '1rem', padding: '1rem' } }, ...a), box = h('div', { 'aria-hidden': 'true', style: { position: 'fixed', left: 0, top: 0, width: '100rem', height: '62rem', zIndex: 100, opacity: .004, pointerEvents: 'none', overflow: 'hidden', contain: 'strict' } }, h('div', { inert: true }, win('천하', { han: '天下', veil: false, style: { width: '96rem' } }, some(button('가', null, { kind: 'main', big: true, key: 'Enter', han: '戰' }), button('가', null, { kind: 'main' }), button('가', null, { key: 'KeyC' }), button('가', null, { kind: 'ghost' }), button('가', null, { off: true }), h('button.tab.on', '가'), h('button.tab', '가'), h('button.chip.on', '가'), h('button.pick.on', { style: { width: '9rem', height: '6rem' } }, '가'), h('button.switch', { role: 'switch', 'aria-checked': 'true' }), h('input.range', { type: 'range' }), bar(.6), seal('favor', { tip: false }), flag('liu'), h('span.tag', '가')), some(face('guanyu', { w: '8rem' }), h('div.face.nopic', { style: { '--w': '8rem', '--fc': '#2f57c9' } }, h('span.sur', '張'), h('div.nameplate', '가')), h('div.panel', { style: { width: '16rem', height: '10rem' } }, h('p', '가나다')), h('div.panel.dark', { style: { width: '12rem', height: '8rem' } }, '가'), h('div.panel.paper', { style: { width: '18rem', height: '12rem' } }, h('p', '가나다라')), h('div.toast.good', '가'), h('b.gilt', { style: { font: '400 9rem/1 var(--brush)' } }, '삼'), h('b', { style: { font: '400 9rem/1 var(--brush)', textShadow: '0 0 1.7rem #000' } }, '삼')))));
  document.body.append(box); await steady(140, 1200); box.remove(); off();
  if (!/[?&](fight|world)\b/.test(location.search)) import('./arts.js').then(m => m.rehearse()).catch(e => console.warn(e));      // 무장기를 배우는 순간도. 기다리지 않는다(끝은 january.js가 기다린다)
}
