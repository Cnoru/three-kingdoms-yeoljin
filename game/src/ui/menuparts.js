// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 메뉴 화면들(처음 화면, 새 천하, 연습 전투, 설정, 저장, 장수첩, 도움말, 마지막 이야기)이 함께 쓰는 부품. 모습은 menus.css에 있고 이름은 모두 m-로 시작한다.
//   screen(host, 이름, {back, key, over}) → 화면 틀. 글쇠와 초점을 챙기고, 닫을 때 걸어 둔 것을 모두 푼다
//   top(제목, 한자, {back, sub, right})  화면 맨 위 줄        painting('events/council')  화면을 채우는 그림        tale(…)  그림 위에 떠오르는 이야기 한 장
//   pic(장수), vigor(체력), stat('str', 값, 원래 값)  얼굴, 체력 막대, 능력 막대        ico('skill-yongdam')  그림 아이콘. 그림이 아직 없으면 한자 한 글자
//   choice(…) 여럿 가운데 하나, onoff(…) 걸쇠, slider(…) 밀대, lock(단추, 까닭) 지금은 못 누름
import { h, button, face, bar, tip, hideTip, initKit, keyName, keycap, han, toast as kitToast, ask as kitAsk, portraitUrl, iconUrl, hasPortrait, hush, sfx } from './kit.js';
import { OFFICERS, OFFICER, TROOP } from '../data/officers.js';
import { SKILLS, TACTICS } from '../data/skills.js';
import { FACTIONS, CASTLES, ITEMS, TERRAIN, factionOf } from '../data/world.js';
import { places as treasures } from '../world/small.js';
import { ASSETS } from '../root.js';

export { keyName };
// 장수의 말과 사연. 글이 아직 없어도 화면은 열려야 한다
export const LINES = await import('../data/lines.js').catch(() => ({}));
// 모양 파일은 한 번만 붙이고, 다 읽힌 뒤에 화면을 연다
await new Promise(ok => { const href = new URL('./menus.css', import.meta.url).href; if (document.querySelector(`link[href="${href}"]`)) return ok(); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = l.onerror = ok; document.head.append(l); });

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const toast = (ctx, t, k) => (ctx?.toast || kitToast)(t, k), ask = (ctx, o) => (ctx?.ask || kitAsk)(o);
export const once = fn => { let n = 0; return v => { if (!n++) fn?.(v); }; };

// ── 화면 틀 ─────────────────────────────────────────────
const stack = [];
// 다른 틀로 만든 화면(worldparts.js의 shell: 진 짜기 …)이 이 위에 덮였나. 그때는 그 화면이 글쇠를 받는다
const covered = el => { for (let e = el.nextElementSibling; e; e = e.nextElementSibling) if (e.matches('.screen')) return true; return false; };
export function screen(host, name, { back, key, over = false, label = '' } = {}) {
  initKit();
  const el = h('section.screen.m.m-' + name + (over ? '.m-over' : ''), { tabIndex: -1, 'aria-label': label });
  const off = [], timers = new Set(), before = document.activeElement, below = [...host.children].filter(c => !c.inert);
  const s = {
    el, back,
    on(t, type, fn, opt) { t.addEventListener(type, fn, opt); off.push(() => t.removeEventListener(type, fn, opt)); },
    after(ms, fn) { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; },
    stop(id) { clearTimeout(id); timers.delete(id); },
    drop(fn) { off.push(fn); },
    top: () => stack.at(-1) === s && !document.querySelector('body > .veil') && !covered(el),
    focus(e) { (e || el).focus?.({ preventScroll: true }); },
    close() {
      if (s.dead) return; s.dead = true; for (const c of below) c.inert = false;
      stack.splice(stack.indexOf(s), 1); for (const f of off.splice(0)) f(); for (const t of timers) clearTimeout(t); timers.clear(); hideTip();
      // 사라지는 동안에는 body로 옮겨 둔다. 아래 화면이 '내가 맨 위인지'를 host의 마지막 아이로 알아보기 때문이다. 지우기 전에 비워서 창 닫는 소리가 늦게 또 나지 않게 한다
      el.inert = true; el.remove(); if (!calm()) { document.body.append(el); void el.offsetWidth; el.classList.add('m-out'); setTimeout(() => { el.replaceChildren(); el.remove(); }, 200); }
      if (before?.isConnected && !before.closest('[inert]')) before.focus({ preventScroll: true });
    },
  };
  for (const c of below) c.inert = true;                       // 아래에 깔린 화면은 잠시 누를 수 없다
  if (over && !host.children.length) el.append(painting('title/key', 'far')); // 아래에 아무 화면도 없으면 처음 화면의 그림이 어둡게 비친다
  if (name !== 'title') hush(); host.append(el); stack.push(s); el.focus({ preventScroll: true });
  s.on(window, 'keydown', e => {
    if (!s.top() || e.isComposing || e.keyCode === 229) return;
    const t = document.activeElement, typing = t?.matches?.('input[type=text]'), stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (key?.(e, { typing }) === true) return stop();
    if (e.code === 'Escape') { stop(); if (e.repeat) return; if (typing) { t.blur(); s.focus(); } else if (s.back) { sfx(over ? 'ui-close' : 'ui-back'); s.back(); } return; }
    if (e.code === 'Enter' || e.code === 'NumpadEnter') {      // 초점이 있는 단추를, 없거나 이미 고른 것이면 이 화면의 으뜸 단추를 누른다
      const main = [...el.querySelectorAll('[data-main]')].find(x => x.getClientRects().length && !x.closest('[inert]')), b = el.contains(t) && t !== el && !typing && !(main && (pointed || t.matches('[role=radio][aria-checked=true]'))) ? t : main; stop(); if (e.repeat) return;
      if (typing) { t.blur(); s.focus(); } else if (b?.matches('button, [role=button], [role=radio], [tabindex="0"]')) b.click(); return;
    }
    if (e.code.startsWith('Arrow') && !typing && !(t?.type === 'range' && /Left|Right/.test(e.code)) && move(el, e.code)) return stop();
    if (!el.contains(t)) { s.focus(); if (!/Tab|^F\d/.test(e.code)) stop(); }
  }, true);
  s.on(el, 'keydown', e => e.stopPropagation());                // 아래 화면이 같은 글쇠를 받지 않게 한다
  s.on(el, 'contextmenu', e => e.preventDefault());
  return s;
}
// 바로 앞에 마우스를 썼는지. 마우스로 얼굴이나 탭을 누른 다음의 Enter는 그 자리를 또 누르지 않고 으뜸 단추로 간다(worldparts.js의 enter와 같다)
let pointed = false; globalThis.addEventListener?.('pointerdown', () => { pointed = true; }, true); globalThis.addEventListener?.('keydown', e => { if (!/^(NumpadEnter|Enter|Shift|Control|Alt|Meta)/.test(e.code)) pointed = false; }, true);
// 방향키로 가장 가까운 단추로 옮겨 간다
const FOC = 'button:not(:disabled), input, [tabindex="0"]';
export const focusables = root => [...root.querySelectorAll(FOC)].filter(e => e.getClientRects().length && !e.closest('[inert]') && e.tabIndex >= 0);
export function move(root, code) {
  const list = focusables(root), a = document.activeElement; if (!list.length) return false;
  if (!root.contains(a) || a === root) { list[0].focus(); return true; }
  const c = a.getBoundingClientRect(), hor = /Left|Right/.test(code), dir = /Right|Down/.test(code) ? 1 : -1, near = a.closest('[data-nav]'); let best = null, bs = Infinity;
  for (const e of list) {
    if (e === a || e.contains(a) || a.contains(e)) continue; const r = e.getBoundingClientRect();
    const d = hor ? (dir > 0 ? r.left - c.right : c.left - r.right) : (dir > 0 ? r.top - c.bottom : c.top - r.bottom), mid = hor ? (r.left + r.width / 2 - c.left - c.width / 2) * dir : (r.top + r.height / 2 - c.top - c.height / 2) * dir;
    if (mid <= 2 || d < -Math.min(hor ? r.width : r.height, hor ? c.width : c.height) * .5) continue;
    const gap = hor ? Math.max(0, r.top - c.bottom, c.top - r.bottom) : Math.max(0, r.left - c.right, c.left - r.right), skew = hor ? Math.abs(r.top + r.height / 2 - c.top - c.height / 2) : Math.abs(r.left + r.width / 2 - c.left - c.width / 2);
    let v = Math.max(0, d) + gap * 3 + skew * .25; if (near && !near.contains(e)) v += hor ? 260 : 40; if (v < bs) { bs = v; best = e; }
  }
  if (!best) return false; best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' }); return true;
}

// ── 글 도우미 ───────────────────────────────────────────
const NUM = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한', '열두'];
export const count = (n, unit) => (NUM[n] ? `${NUM[n]} ${unit}` : n === 0 ? `0${unit}` : `${Math.round(n).toLocaleString('ko-KR')}${unit}`);
export const places = n => (n ? `성 ${count(n, '곳')}` : '성 없음');
export function ago(t) {
  const d = new Date(t), n = new Date(), m = (n - d) / 6e4; if (!t || isNaN(d)) return '';
  const day = x => Math.floor((x - x.getTimezoneOffset() * 6e4) / 864e5), k = day(n) - day(d), hh = d.getHours(), at = `${hh < 6 ? '새벽' : hh < 12 ? '오전' : hh < 18 ? '오후' : hh < 21 ? '저녁' : '밤'} ${hh % 12 || 12}시${d.getMinutes() ? ` ${d.getMinutes()}분` : ''}`;
  if (m < 1) return `방금, ${at}`; if (m < 60) return `${Math.floor(m)}분 전, ${at}`;
  return k === 0 ? `오늘 ${at}` : k === 1 ? `어제 ${at}` : k === 2 ? `그저께 ${at}` : d.getFullYear() === n.getFullYear() ? `${d.getMonth() + 1}월 ${d.getDate()}일 ${at}` : `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
}
export const forceName = f => FACTIONS[f]?.name || '떠돌이', lordName = f => OFFICER[FACTIONS[f]?.lord]?.name || forceName(f);
// 붓글씨 제목. 붓글씨 글꼴은 한글만 굵으므로 숫자와 영문 글자는 다른 글꼴로 섞어 쓴다
export const brushy = t => String(t).split(/([0-9A-Za-z]+)/).filter(Boolean).map(x => (/[0-9A-Za-z]/.test(x) ? h('span.m-dg', x) : x));
// 저장에 적힌 세력. 저장마다 판이 다를 수 있어 지금 판의 표를 보지 않는다. 판을 적지 않은 예전 저장은 모두 207년의 세력표를 쓴다
export const savedBy = s => factionOf(s.lord, s.map) || { name: '떠돌이' };
export const saveLine = s => [savedBy(s).name, s.year ? `${s.year}년${s.month ? ` ${s.month}월` : ''}` : '', s.slot === 'battle' ? '전투 직전' : s.castles != null ? places(s.castles) : ''].filter(Boolean).join(' · ');
// 이어할 저장 고르기. 새것부터 본다. 마지막 성까지 잃은 저장은 건너뛰어 그 바로 앞을 잡고, 맨 위가 이미 통일한 천하면 이어할 것이 없다.
// 예전의 작은 천하는 성이 열 곳뿐이라, 성이 열 곳을 넘는 저장부터는 속을 열어 보고 통일했는지 가린다
export async function resumable(ctx, list) {
  for (const x of [...(list || [])].sort((a, b) => b.when - a.when)) {
    if (x.castles === 0) continue; if (x.castles < 10) return x;
    const d = await Promise.resolve(ctx.saves?.load?.(x.slot)).catch(() => null), w = typeof d?.world === 'string' ? JSON.parse(d.world) : d?.world; return w && (w.phase ?? w.s?.phase) !== 'won' ? x : null;
  }
  return null;
}
export const LEVEL = [['쉬움', '적이 약하고 느긋함. 칠 곳과 나설 장수를 추천해 줌'], ['보통', '적이 틈을 보면 쳐들어옴. 추천 없이 스스로 정함'], ['어려움', '적이 더 세고 영리함. 맡긴 전투도 그만큼 어려움']];
export const STAT = { str: '무력', lead: '통솔', int: '지력', pol: '정치' };
export const byForce = f => OFFICERS.filter(o => o.f === f), castlesOf = f => CASTLES.filter(c => c.f === f && !c.gate), itemsOf = id => treasures().filter(x => x.at === id).map(x => ITEMS.find(i => i.id === x.id));      // 보물을 지닌 사람은 판마다 다르다(190년의 적토마는 여포에게)

// ── 그림 ────────────────────────────────────────────────
// 그림 파일을 한 번만 읽고 손에 쥐고 있는다. 쥐고 있는 그림은 다시 읽지 않으므로 화면을 넘겨도 깜박이지 않는다. 없으면 null
const seen = new Map();
export const have = url => { let p = seen.get(url); if (!p) seen.set(url, p = new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = url; })); return p; };
export function warm(urls, n = 4) { const q = [...urls], next = () => { const u = q.shift(); if (u) (typeof u === 'function' ? u() : have(u)).then(next); }; while (n-- > 0) next(); }
// 초상이 있는 장수만 큰 그림까지 읽는다. 없는 그림을 자꾸 달라고 하지 않게 한다
const known = id => new Promise(ok => { const t0 = performance.now(), look = () => { const v = hasPortrait(id); if (v !== null || performance.now() - t0 > 6000) ok(!!v); else setTimeout(look, 90); }; look(); });
const names = (kind, ids) => ids.map(k => iconUrl(kind + '-' + k));
let warmed = 0; export const warmAll = () => { if (warmed++) return; warm([...OFFICERS.map(o => async () => { if (await known(o.id)) await Promise.all([6, 99].map(w => have(portraitUrl(o.id, w)))); }), ...names('troop', Object.keys(TROOP)), ...names('skill', Object.keys(SKILLS)), ...names('item', ITEMS.map(i => i.id)), ...names('tactic', Object.keys(TACTICS)), ...names('terrain', Object.keys(TERRAIN)), ...['council', 'march', 'defeat', 'unify'].map(n => `${ASSETS}events/${n}.webp`)]); };

// 그림 아이콘. 그림이 아직 없으면 옻칠 조각에 금빛 한자 한 글자가 대신한다
const EL = { wind: '風', arrow: '矢', cavalry: '騎', fire: '火', water: '水', blade: '刃', rock: '石', roar: '吼', lightning: '雷', meteor: '星', spirit: '靈', drum: '鼓', shield: '盾', heal: '醫' }, KIND = { weapon: '兵', horse: '馬', book: '書', charm: '寶' };
const MARK = { 'troop-sword': '刀', 'troop-spear': '槍', 'troop-bow': '弓', 'job-farm': '農', 'job-recruit': '募', 'job-train': '練', 'job-search': '探', 'job-wall': '築', 'job-persuade': '說', 'tactic-hwagong': '火', 'tactic-yeonno': '弩', 'tactic-gyeokmun': '檄', 'tactic-heobo': '虛', 'tactic-bangye': '反', 'terrain-plain': '野', 'terrain-hill': '丘', 'terrain-ford': '津', 'terrain-forest': '林', 'terrain-bridge': '橋', 'terrain-camp': '營', 'terrain-gate': '門', 'terrain-street': '街', 'terrain-hall': '殿' };
export function ico(name, w = '2.4rem', mark = MARK[name]) {
  const e = h('span.m-ic', { 'aria-hidden': 'true', style: { '--w': w } }, han(mark || '印'));
  have(iconUrl(name)).then(im => { if (im) { e.style.backgroundImage = `url("${im.src}")`; e.classList.add('pic'); e.replaceChildren(); } }); return e;
}
export const skillIcon = (id, w) => ico('skill-' + id, w, EL[SKILLS[id]?.el]), itemIcon = (it, w) => ico('item-' + it.id, w, KIND[it.kind]);
// 버릇 네 가지: 돌격 突, 버티기 守, 꾀 謀, 사냥 獵
export const habitIcon = (id, w = '3rem') => h('span.m-hb.' + id, { 'aria-hidden': 'true', style: { '--w': w } }, han({ charge: '突', hold: '守', trick: '謀', hunt: '獵' }[id] || '癖'));
// 땅의 풍경 한 폭
export function scenery(land, cls = '') { const name = 'terrain-' + land, e = h('span.m-land' + (cls ? '.' + cls : ''), { 'aria-hidden': 'true' }, han(MARK[name] || '地')); have(iconUrl(name)).then(im => { if (im) { e.style.backgroundImage = `url("${im.src}")`; e.replaceChildren(); } }); return e; }
// 얼굴이 모두 들어가는 가장 큰 크기를 찾아 --cw(너비)와 --cols(한 줄에 몇)에 적는다. 줄은 적을수록 좋다. foot은 얼굴 아래 이름이 차지하는 높이(rem)
export function pack(box, n, { max = 5, min = 1.9, gap = .5, foot = 0 } = {}) {
  const R = parseFloat(getComputedStyle(document.documentElement).fontSize), c = getComputedStyle(box), W = (box.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight)) / R - .05, H = (box.clientHeight - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom)) / R; let best = { w: 0, k: n };
  for (let r = 1; r <= n; r++) { const k = Math.ceil(n / r), w = Math.min(max, (W - gap * (k - 1)) / k, ((H - gap * (r - 1)) / r - foot) * .75); if (w > best.w * 1.15) best = { w, k }; }
  if (best.w < min) best = { w: min, k: Math.max(1, Math.floor((W + gap) / (min + gap))) }; box.style.setProperty('--cw', (Math.floor(best.w * 100) / 100).toFixed(2) + 'rem'); box.style.setProperty('--cols', best.k);
}
export const pic = (id, o = {}) => face(id, o);
// 무장기 네 개의 묶음 이름: 갈래면 '창 장수', 저만의 것이면 '고유 · 무성'
export { kitName, kitSay } from '../data/kits.js';
// 귀퉁이에 누르는 키가 붙은 무장기 그림
export const skillKey = (id, w, key) => h('span.m-ik', skillIcon(id, w), key ? keycap(key) : null);
// 땅마다 한 줄. 강과 다리, 성문은 규칙이 바뀌어서 여기 것을 쓴다
const NOW = { ford: '느리지만 걸어서 건널 수 있음. 말 탄 병사의 돌격이 약해지고, 물속에서는 화살에 더 많이 쓰러짐', bridge: '다리 위는 빠르고 안전함. 강도 걸어서 건널 수 있지만, 느리고 화살에 더 많이 쓰러짐', gate: '성벽에서 화살이 날아옴. 해자는 걸어서 건널 수 있지만, 느리고 화살에 더 많이 쓰러짐' };
export const landSay = k => NOW[k] || TERRAIN[k]?.desc || '';
// 화면을 채우는 그림. 파일이 없으면 옻칠 바탕이 그대로 보인다. cls: far(아주 어둡게)
export function painting(file, cls = '') {
  const e = h('div.m-paint' + (cls ? '.' + cls : ''), { 'aria-hidden': 'true' }), i = e.appendChild(h('i')); if (file) have(`${ASSETS}${file}.webp`).then(im => { if (im) { i.style.backgroundImage = `url("${im.src}")`; e.classList.add('in'); } }); return e;
}
export const top = (title, hanja, { back, label = '돌아가기', sub, right } = {}) => h('header.m-top', back ? button(label, back, { kind: 'ghost', key: 'Escape', feel: 'cancel' }) : null, h('h1', brushy(title)), hanja ? han(hanja) : null, sub ? h('p.sub', sub) : null, h('span.grow'), right || null);

// ── 막대 ────────────────────────────────────────────────
// 체력. v는 world.vigorOf(장수). 지쳐서 치러 나설 수 없으면 붉어지고 언제 나설 수 있는지 적는다
export const tired = v => (v && !v.ready ? `지침 · ${v.days}일 뒤 출진` : ''), vigorOf = (ctx, id) => { try { return ctx.world?.vigorOf?.(id) ?? null; } catch { return null; } };
export const vigor = (v, { words = true, h: hh = '.5rem' } = {}) => (v ? h('div.m-vig' + (v.ready ? '' : '.low'), words ? h('span.k', '체력') : null, bar(v.k, v.ready ? 'var(--good)' : 'var(--bad)', { h: hh }), words ? h('span.v', tired(v) || `${Math.round(v.k * 100)}%`) : null) : null);
// 능력. 보물로 더해진 힘은 크림색 끝과 초록 숫자로 보인다
const TINT = { str: '#c8553d', lead: '#c9a45c', int: '#5a80b4', pol: '#6fa58a' };
export function stat(k, v, base = v, cls = '') { const more = Math.round(v - base), b = bar(Math.min(base, v) / 110, TINT[k], { h: '.82rem', ghost: true }); b.style.setProperty('--w', Math.min(1, v / 110).toFixed(3)); return h('div.m-stat' + (cls ? '.' + cls : ''), { tip: LINES.helpOf?.('stat.' + k)?.text || null }, h('span', STAT[k]), b, h('b.num', v), more > 0 ? h('i', { tip: '보물로 더해진 힘' }, `+${more}`) : null); }

// ── 이야기 한 장 ────────────────────────────────────────
// 그림 위에 큰 제목과 글이 한 문장씩 떠오른다. 누르면 글이 모두 나오고, 한 번 더 누르면 next로 넘어간다.
//   {file, title, mark(도장 글자), when, text(글 또는 문장들), label(단추), next, grand(북소리와 함께 한 글자씩), dark}
export const sentences = t => (Array.isArray(t) ? t : String(t || '').split(/(?<=[.!?”’])\s+/)).filter(x => typeof x === 'string' && x.trim());
export function tale(s, { file, title, mark, when, text, label, next, grand = false, dark = false }) {
  const L = sentences(text), T = [...title], gap = grand ? 460 : 60, t0 = grand ? 700 : 450, t1 = t0 + T.length * gap + (grand ? 700 : 350), beat = 1300; let told = false;
  const say = h('div.say', when ? h('p.when', { style: { '--t': `${Math.max(200, t0 - 250)}ms` } }, when) : null, h('div.big', h('h1', { 'aria-label': title }, T.map((c, i) => h('span', { 'aria-hidden': 'true', style: { '--t': `${t0 + i * gap}ms` } }, c === ' ' ? '\u00a0' : c))), mark ? h('em.m-stamp', { 'aria-hidden': 'true', style: { '--t': `${t1 - 480}ms` } }, [...mark].map(c => han(c))) : null), h('p.txt', L.map((t, i) => h('span', { style: { '--t': `${t1 + 250 + i * beat}ms` } }, t + ' '))));
  const go = button(label, () => step(), { kind: 'main', big: true, key: 'Enter', feel: 'confirm' }); go.dataset.main = ''; const act = h('div.act', go), el = h('div.m-tale' + (grand ? '.grand' : '') + (dark ? '.night' : ''), painting(file), h('div.dusk'), say, act);
  const tell = () => { told = true; el.classList.add('told'); }, step = () => { if (el.classList.contains('dim')) return; if (!told) return tell(); next(); };
  el.addEventListener('click', e => { if (!e.target.closest('button')) step(); });
  if (calm()) tell(); else {
    const at = (ms, ...n) => s.after(ms, () => { if (!told && el.isConnected) n.forEach(x => sfx(x)); });
    if (grand) { T.forEach((c, i) => at(t0 + i * gap + 60, 'drum-big')); at(t1 - 420, 'seal', 'crowd-cheer'); } else at(t0, dark ? 'gong' : 'drum-mid'); s.after(t1 + 700 + L.length * beat, tell);
  }
  return { el, step, focus: () => s.focus(go), dim() { el.classList.add('dim'); say.inert = act.inert = true; s.after(400, () => { say.remove(); act.remove(); }); } };
}

// ── 고르기 ──────────────────────────────────────────────
// 여럿 가운데 하나. items: [{v, t, d(설명), icon, tip, off(까닭)}]. card면 그림과 설명이 든 카드, 아니면 작은 고르개
export function choice(items, value, onpick, { label, cls = '', card = false } = {}) {
  const box = h('div.m-choice' + (card ? '.cards' : '') + (cls ? '.' + cls : ''), { role: 'radiogroup', 'aria-label': label, 'data-nav': '' }), btn = new Map();
  for (const it of items) {
    const b = h('button.' + (card ? 'm-card.pick' : 'chip'), { type: 'button', role: 'radio', tip: it.tip || null, onclick: () => { if (b.getAttribute('aria-disabled') === 'true' || box.value === it.v) return; box.set(it.v); onpick?.(it.v); } }, it.icon || null, h('span.t', it.t), it.d ? h('span.d', it.d) : null);
    if (it.off) lock(b, it.off); btn.set(it.v, b); box.append(b);
  }
  box.set = v => { box.value = v; for (const [k, b] of btn) { const on = k === v; b.setAttribute('aria-checked', on); b.classList.toggle('on', on); } return box; }; box.opt = v => btn.get(v); return box.set(value);
}
export function onoff(value, fn, { label } = {}) { let on = !!value; const b = h('button.switch', { type: 'button', role: 'switch', 'aria-label': label, 'data-feel': 'toggle', onclick: () => { b.set(!on); fn(on); } }); b.set = v => { on = !!v; b.setAttribute('aria-checked', on); return b; }; return b.set(value); }
// 소리 크기 같은 것을 미는 막대
export function slider(label, value, oninput, onchange) {
  const out = h('output.num'), r = h('input.range', { type: 'range', min: 0, max: 100, step: 5, 'aria-label': label, oninput: () => { set(r.value / 100); oninput(r.value / 100); }, onchange: () => onchange?.(r.value / 100) }), set = v => { r.style.setProperty('--v', v); out.textContent = v < .005 ? '끔' : Math.round(v * 100) + '%'; };
  r.value = Math.round(value * 100); set(value); return h('label.m-slide', h('span.t', label), r, out);
}
// 지금은 누를 수 없는 단추. 흐려지고, 올려 두거나 누르면 까닭이 보인다
export function lock(b, why) {
  if (b._why === undefined) { const was = b._tip; b._why = null; tip(b, () => b._why || (typeof was === 'function' ? was() : was)); b.addEventListener('click', e => { if (b._why) { e.stopImmediatePropagation(); e.preventDefault(); } }, true); }
  b._why = why || null; b.setAttribute('aria-disabled', !!why); if (why) b.dataset.why = why; else delete b.dataset.why; return b;
}
export const line = () => h('hr.m-line', { 'aria-hidden': 'true' });
// 글자가 칸을 넘치면 줄인다
export function fit(e, max, min = 1) { let v = max; e.style.fontSize = v + 'rem'; for (let i = 0; i < 40 && v > min && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2); i++) e.style.fontSize = (v -= max * .04) + 'rem'; return e; }
