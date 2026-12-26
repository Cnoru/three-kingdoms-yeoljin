// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 천하 화면(지도, 1월, 출진, 회의, 결과, 포로, 소식)이 함께 쓰는 부품과 읽기 도우미. 생김새는 world.css.
// 화면은 shell()로 만들고, 창에 붙인 손잡이와 시계는 scope()에 맡겨 닫을 때 한꺼번에 떼어 낸다.
import { h, face, bar, comma, josa, feel, hj, portraitUrl, hideTip, phrase } from './kit.js';
import { OFFICER, OFFICERS, TROOP, HABIT, HAN, SWORN, FRIENDS } from '../data/officers.js';
import { FACTIONS, CASTLE, CASTLES, ROADS, TERRAIN, ITEMS, START_YEAR, lookOf } from '../data/world.js';
import * as SK from '../data/skills.js';
import { ico, glyph, svg, have, flagSvg } from './worldink.js';
import { paintScene } from './worldpaint.js';
import { ASSETS } from '../root.js';

export const ITEM = Object.fromEntries(ITEMS.map(x => [x.id, x]));
export { OFFICER, OFFICERS, TROOP, HABIT, HAN, SWORN, FRIENDS, FACTIONS, CASTLE, CASTLES, ROADS, TERRAIN, ITEMS };
export const { SKILLS, TACTICS, ROLE_NAME } = SK;

// ── 화면 뼈대 ─────────────────────────────────────────────
let cssP; export const css = () => cssP ||= new Promise(ok => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.onload = l.onerror = () => ok(); l.href = new URL('world.css', import.meta.url).href; document.head.append(l); });
export function shell(host, cls, ...kids) {
  const el = h('div.screen.wd.' + cls, { style: { visibility: 'hidden' } }, ...kids); let on = false; const go = () => { if (!on) { on = true; el.style.visibility = ''; el.classList.add('in'); } };
  css().then(go); setTimeout(go, 1200); el.addEventListener('click', hideTip, true); host.append(el); return el;
}
export function scope() {
  // 끝난 타이머는 바로 잊는다. 지도는 몇 시간씩 열려 있다
  const off = new Set(), timer = (fn, ms) => { const stop = () => clearTimeout(i), i = setTimeout(() => { off.delete(stop); fn(); }, ms); off.add(stop); return i; }; const sc = {
    dead: false, under: null, add(f) { off.add(f); return f; },
    on(t, ev, fn, o) { t.addEventListener(ev, fn, o); off.add(() => t.removeEventListener(ev, fn, o)); },
    later: (fn, ms) => timer(() => { if (!sc.dead) fn(); }, ms),
    every(fn, ms) { const i = setInterval(() => { if (!sc.dead) fn(); }, ms); off.add(() => clearInterval(i)); return i; },
    wait: ms => new Promise(ok => timer(ok, ms)),
    end() { sc.dead = true; hideTip(); const l = [...off, sc.under].filter(Boolean); off.clear(); l.forEach(f => { try { f(); } catch (e) { console.warn(e); } }); },
  }; return sc;
}
// 이 화면이 맨 위에 있을 때만 키를 받는다
export const isTop = el => el.isConnected && !document.querySelector('body > .veil') && el.parentNode.lastElementChild === el;
const still = matchMedia('(prefers-reduced-motion: reduce)'); export const calm = () => still.matches;
// 커서가 글자를 넣는 칸에 있으면 단축키를 쓰지 않는다
export const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') && document.activeElement.type !== 'range';
// 화살표로 둘레의 단추를 옮겨 다닌다
export function arrows(e, list) {
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code]; if (!d) return false; list = list.filter(x => x.offsetParent !== null && !x.disabled); if (!list.length) return false; e.preventDefault();
  const a = document.activeElement, i = list.indexOf(a); if (i < 0) { list[0].focus(); return true; } const R = a.getBoundingClientRect(), cx = R.left + R.width / 2, cy = R.top + R.height / 2; let best = null, bv = 1e9;
  for (const x of list) { if (x === a) continue; const r = x.getBoundingClientRect(), dx = r.left + r.width / 2 - cx, dy = r.top + r.height / 2 - cy, f = dx * d[0] + dy * d[1], s = Math.abs(dx * d[1]) + Math.abs(dy * d[0]); if (f < 4 || s > f * 2.4 + 8) continue; const v = f + s * 2.2; if (v < bv) { bv = v; best = x; } }
  best?.focus(); return true;
}

// Enter: 초점이 놓인 단추가 있으면 그것을, 없으면 go를 누른다. 눌러 둔 채로 여러 번 불리지 않는다
// 바로 앞에 마우스를 썼다면 누른 자리에 남은 초점은 따르지 않고 으뜸 단추로 간다. 이미 고른 보기 위에서도 앞으로 나아간다.
let pointed = false; addEventListener('pointerdown', () => { pointed = true; }, true); addEventListener('keydown', e => { if (!/^(NumpadEnter|Enter|Shift|Control|Alt|Meta)/.test(e.code)) pointed = false; }, true);
export function enter(e, el, go) {
  if (e.code !== 'Enter' && e.code !== 'NumpadEnter') return false; e.preventDefault(); e.stopPropagation(); if (e.repeat) return true;
  const f = document.activeElement, on = f && f !== document.body && el.contains(f) && f.matches('button:not(:disabled), [role=button]');
  if (on && (!go || !pointed && !f.matches('[role=radio][aria-checked=true]'))) f.click(); else go?.(); return true;
}

// ── 배경 그림: 그림 파일(assets/events)이 있으면 천천히 떠오르고, 없으면 그 자리에서 그린다 ──────────
export function scene(kind, o = {}) {
  const e = h('div.w-scene' + (o.cls ? '.' + o.cls : ''), { 'aria-hidden': 'true' }), put = c => { const n = c.cloneNode(); if (c.getContext) { n.getContext('2d').drawImage(c, 0, 0); } n.className = 'w-pic'; e.append(n); return n; };
  have(`${ASSETS}events/${kind}.webp`).then(async im => { if (im) await im.decode?.().catch(() => 0); if (o.gone?.()) return; const n = put(im || paintScene(o.alt || kind)); if (im) n.alt = ''; n.classList.add('in'); }); return e;
}

// ── 장수 ───────────────────────────────────────────────
// 얼굴. o는 kit의 face와 같고 num(차례), troop(병종 그림. true면 처음의 병종, 이름을 주면 그 병종), vigor(체력: world.vigorOf(id)가 주는 값)가 더 있다. 초상이 없으면 성씨 한자가 크게 보인다
export function man(id, o = {}) {
  const e = face(id, o), v = o.vigor; e.classList.add('w-man'); if (v) { e.classList.add('vig'); if (!v.ready) e.classList.add('tired'); e.append(vigor(v)); }
  if (o.num) e.append(h('div.w-num', String(o.num))); if (o.troop) { const k = o.troop === true ? OFFICER[id].troop : o.troop; e.append(h('div.w-troop', { tip: troopTip(id, k) }, ico('troop-' + k, '100%'))); } return e;
}
// 체력 막대. 60%가 안 되면 붉다(성을 치러 나설 수 없다). text:true면 글도 함께 돌려준다
export const vigor = (v, o = {}) => { const e = h('div.w-vigor' + (v.ready ? '' : '.tired'), { role: 'img', 'aria-label': vigorText(v), tip: o.tip === false ? null : () => vigorTip(v) }, bar(v.k, v.ready ? '#74b057' : '#e0503a')); return o.text ? h('div.w-vg', e, h('span' + (v.ready ? '' : '.tired'), o.text === true ? vigorText(v) : o.text)) : e; };
export const vigorText = v => v.ready ? `체력 ${Math.max(1, Math.round(v.k * 100))}%` : `지침 · ${v.days}일 뒤 출진`;
export const vigorTip = v => `<b>체력</b> ${Math.max(1, Math.round(v.k * 100))}%<br>${v.ready ? (v.full ? `성에서 ${v.full}일 더 쉬면 가득 참` : '체력이 가득함') : `지친 상태. 성에서 ${v.days}일 더 쉬면 출진 가능. 성을 지키는 싸움은 지금도 가능`}`;
export const nameOf = id => OFFICER[id]?.name || id;
export const troopTip = (id, k = OFFICER[id].troop) => { const t = TROOP[k]; return `<b>${t.short}</b> ${t.beats.map(x => TROOP[x].short).join(', ')}에게 강함, ${t.weak.map(x => TROOP[x].short).join(', ')}에게 약함${k === 'bow' ? '<br>멀리서 무섭고 붙으면 약함' : ''}`; };
// 빈틈은 어떻게 할지 알려 주는 말이라 쉬움에서만 붙는다(천하를 넘기지 않으면 붙지 않는다)
export const habitTip = (id, w) => { const k = HABIT[OFFICER[id].habit]; return k ? `<b>${k.name}</b> ${k.desc}${w?.advice?.() ? `<br>맞서는 법: ${k.gap}` : ''}` : ''; };
export const fansOf = id => [...new Set([...SWORN.filter(g => g.includes(id)).flat().filter(x => x !== id), ...Object.keys(FRIENDS).filter(k => FRIENDS[k].includes(id))])];
// 큰 그림: 세력 색과 금테를 두른 얼굴 그림. 그림이 없으면 성씨 한자
export function figure(id, o = {}) {
  const e = h('div.w-figure' + (o.flip ? '.flip' : ''), { 'data-id': id, style: { '--fc': FACTIONS[o.f || OFFICER[id]?.f]?.color || '#7a6547' } }, h('div.w-han' + ((HAN[id] || '').length > 1 ? '.two' : ''), hj(HAN[id] || ''))); have(portraitUrl(id)).then(im => { if (!im) { e.classList.add('is-han'); return; } const n = im.cloneNode(); n.alt = ''; n.draggable = false; n.className = 'por'; e.replaceChildren(n); e.classList.add('is-por'); }); return e;
}

// ── 작은 글 조각 ─────────────────────────────────────────────
export const num = comma, men = n => comma(n) + '명', gold = n => comma(n) + '냥';
// 적의 병사는 어림으로 말한다. world/lines.js의 about과 같은 셈
export const about = n => { const r = n >= 1000 ? 100 : n >= 200 ? 50 : 10; return '약 ' + comma(Math.max(r, Math.round(n / r) * r)) + '명'; };
const CNT = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한', '열두'];
export const cnt = (n, u = '명') => CNT[n] ? `${CNT[n]} ${u}` : `${comma(n)}${u}`;
export const nb = t => String(t ?? '').replace(/(한|두|세|네|다섯|여섯|일곱|여덟|아홉|열|열한|열두) (?=명|곳|가지|번|달)/g, '$1\u00a0');      // ‘네 명’이 두 줄로 갈라지지 않게
export const names = (ids, max = 3) => { const l = ids.map(nameOf); return !l.length ? '' : l.length === 1 ? l[0] : l.length === 2 ? `${josa(l[0], '과/와')} ${l[1]}` : l.length <= max ? l.join(', ') : `${l.slice(0, 2).join(', ')} 외 ${l.length - 2}명`; };
// 날수를 해와 달로. 시작한 해는 넓은 천하가 207년, 옛 저장이 208년이다
export const dateOf = day => ({ y: START_YEAR + Math.floor(day / 360), m: 1 + Math.floor((day % 360) / 30), d: 1 + Math.floor(day % 30) });
export const dateText = (day, now) => { const a = dateOf(day), b = now == null ? null : dateOf(now); return `${!b || a.y !== b.y ? a.y + '년 ' : ''}${a.m}월 ${a.d}일`; };
export const seasonOf = m => m <= 2 || m === 12 ? '겨울' : m <= 5 ? '봄' : m <= 8 ? '여름' : '가을';
export const daysLeft = d => d <= 0 ? '오늘' : d === 1 ? '내일' : `${d}일 뒤`;

// 작은 제목: 금 마름모와 글, 끝으로 갈수록 사라지는 금선. 뒤에 더 넣은 것은 오른쪽 끝에 놓인다(class r)
export const label = (text, ...more) => h('div.w-label', h('i'), h('span', text), h('u', { 'aria-hidden': 'true' }), ...more);
// 이름과 값 한 줄
export const line = (g, name, value, o = {}) => h('div.w-line' + (o.cls ? '.' + o.cls : ''), { tip: o.tip }, g ? glyph(g) : null, h('span.k', name), h('span.v', value));
// 세력 깃발(정사각형 그림이라 너비만 정하면 된다)
export const flagOf = (f, han) => { const c = lookOf(f), e = flagSvg(c.color, c.dark, han ?? c.flag, { ink: c.ink }); e.classList.add('w-flag'); return e; };

// 땅 그림. 칸을 가득 채운다. 그림이 없으면 그 땅의 표시
export function land(t) { const e = h('div.w-scape.t-' + t, { 'aria-hidden': 'true' }, glyph('terrain-' + t)); have(`${ASSETS}icons/terrain-${t}.webp`).then(im => { if (!im) return; const n = im.cloneNode(); n.alt = ''; n.draggable = false; e.replaceChildren(n); }); return e; }
// ── 땅: 다섯 구역 띠 ────────────────────────────────────────
// zones [{terrain, up}] 왼쪽부터. o: { sides 언덕에 서는 쪽의 이름 둘, start: 2, big }
export function strip(zones, o = {}) {
  return h('div.w-strip' + (o.big ? '.big' : ''), { role: 'img', 'aria-label': '전장: ' + zones.map(z => TERRAIN[z.terrain].name).join(', ') }, zones.map((z, i) => {
    const t = TERRAIN[z.terrain], up = z.up != null && o.sides ? josa(o.sides[z.up], '이/가') : null;
    return h('div.w-zone.t-' + z.terrain + (i === (o.start ?? 2) ? '.start' : '') + (up ? '.up' : ''), { tip: `<b>${t.name}</b> ${t.desc}${up ? `<br>${up} 언덕 위에 섬` : ''}${t.good ? `<br>유리한 병사: ${TROOP[t.good].name}` : ''}` }, land(z.terrain), h('span', t.name, up ? h('small' + (o.sides[z.up] === '우리' ? '.good' : ''), `${up} 위`) : null), i === (o.start ?? 2) ? h('em', o.big ? '여기서 시작' : '시작') : null);
  }));
}


// ── 대사와 이야기 ────────────────────────────────────────────
export const LINES = await import('../data/lines.js').catch(() => null); export const linesReady = Promise.resolve(LINES);

// 장수의 말 한마디. 그 장수의 말이 없으면 null
export const sayOf = (id, key) => { const m = LINES && (LINES.LINES || LINES.default || LINES), v = m?.[id]?.[key] ?? m?.[key]?.[id]; return Array.isArray(v) ? v[0] || null : typeof v === 'string' ? v : null; };

// 아래로 더 있는 목록에는 작은 화살표를 띄운다. 내용을 새로 그렸으면 다시 부른다. 화면마다 목록 하나.
// 칸이 여럿인 목록은 표시가 칸 하나를 차지하지 않도록 host(목록을 담은 상자, 아래 끝이 같아야 한다)에 얹는다
export function below(sc, box, host) {
  if (!box) return box; if (!box._b) { sc.under?.(); const a = h('i.w-down' + (host ? '.out' : ''), { 'aria-hidden': 'true' }, glyph('right')), see = () => a.classList.toggle('on', box.scrollHeight - box.clientHeight - box.scrollTop > .85 * parseFloat(getComputedStyle(document.documentElement).fontSize)), ro = new ResizeObserver(see); box._b = { a, see }; box.addEventListener('scroll', see, { passive: true }); ro.observe(box); sc.under = () => { ro.disconnect(); box.removeEventListener('scroll', see); }; }
  (host || box).append(box._b.a); sc.later(box._b.see, 60); sc.later(box._b.see, 900); return box;
}

// 처음 겪는 일이면 짧은 설명을 한 번만 붙인다(설정의 seen에 적어 둔다). 이미 보았으면 null
const FIRST = { gate: '관문을 얻었어요. 사는 사람이 없어 금도 예비병도 생기지 않지만, 이 길을 지나려는 적은 관문부터 빼앗아야 해요. 함께 온 장수와 병사가 그대로 남아 지켜요. 장수가 모두 떠나면 문이 비어 누구나 지나가요.' };      // lines.js에 같은 이름의 글이 생기면 그것을 쓴다
export function firstNote(ctx, key) { const t = LINES?.STORY?.first?.[key] || FIRST[key], s = ctx.settings; if (!t || !s || s.seen?.[key]) return null; (s.seen ||= {})[key] = true; ctx.saveSettings?.(); return h('div.w-first', h('b', '처음이에요'), h('p', phrase(t.replace(/(풀어|누가) (주거나|원한을)/g, '$1\u00a0$2')))); }

// ── 화면마다 함께 쓰는 단추 줄(1월, 회의처럼 지도가 가려진 화면에서도 장수첩과 저장을 열 수 있게) ──
export function menuBar(ctx, openTop, only) {
  const L = [['news', '소식', '그동안 천하에서 있었던 일', () => openTop('news', {})], ['book', '장수첩', '우리 장수와 적장의 능력과 무장기', () => openTop('book', {})], ['save', '저장', '지금 천하를 저장하거나 불러오기', () => openTop('saves', { mode: 'save' })], ['settings', '설정', '난이도, 조작, 소리와 화면', () => openTop('settings', {})], ['help', '도움말', '게임 방법', () => openTop('help', {})], ['exit', '나가기', '저장하고 처음 화면으로 나가기', () => openTop('home', {})]];
  return h('div.w-menu', { role: 'group', 'aria-label': '메뉴' }, L.filter(x => !only || only.includes(x[0])).map(([g, name, tx, fn]) => h('button', { type: 'button', 'data-feel': 'open', tip: tx, onclick: fn }, glyph(g), h('span', name))));
}
// 자리를 옮긴 것이 날아가 보이게 한다. 먼저 rects로 자리를 적어 두고, 다시 그린 뒤 fly를 부른다.
export const rects = (root, key) => new Map([...root.querySelectorAll(`[${key}]`)].map(e => [e.getAttribute(key), e.getBoundingClientRect()]));
export function fly(root, key, old, step = 26) {
  if (calm()) return; let i = 0; for (const e of root.querySelectorAll(`[${key}]`)) { const a = old.get(e.getAttribute(key)), b = e.getBoundingClientRect(); if (!a || !b.width) continue; const dx = a.left - b.left, dy = a.top - b.top; if (Math.abs(dx) + Math.abs(dy) < 3) continue; e.animate([{ transform: `translate(${dx}px,${dy}px) rotate(${dx > 0 ? 2 : -2}deg)`, zIndex: 9 }, { transform: 'none', zIndex: 9 }], { duration: 340, delay: Math.min(260, i++ * step), easing: 'cubic-bezier(.2,.8,.25,1)', fill: 'backwards' }); }
}
// 끌어다 놓기. o: from(e) 끌 것의 이름 또는 null, start(id) 손에 들 그림, over(x, y) 놓을 자리 { e, ... } 또는 null, drop(id, 자리)
export function dragger(sc, el, o) {
  const g = { moved: false }; let d = null; sc.on(el, 'pointerdown', e => { g.moved = false; const id = e.button ? null : o.from(e); if (id) d = { id, x: e.clientX, y: e.clientY, g: null, on: null }; });
  sc.on(window, 'pointermove', e => { if (!d) return; if (!d.g) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return; g.moved = true; hideTip(); d.g = h('div.j-ghost', o.start(d.id)); el.append(d.g); el.classList.add('dragging'); feel.say('ui-pick'); } d.g.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; const u = o.over(e.clientX, e.clientY); if (u?.e !== d.on) { d.on?.classList.remove('over'); d.on = u?.e || null; d.on?.classList.add('over'); } });
  const drop = e => { if (!d) return; const x = d; d = null; if (!x.g) return; const u = e.type === 'pointerup' ? o.over(e.clientX, e.clientY) : null; x.g.remove(); x.on?.classList.remove('over'); el.classList.remove('dragging'); o.drop(x.id, u); setTimeout(() => { g.moved = false; }, 0); }; sc.on(window, 'pointerup', drop); sc.on(window, 'pointercancel', drop); return g;
}
// 기쁜 일 뒤에 천천히 도는 금빛 햇살
export const rays = (n = 18, color = '#ffd98a') => { const o = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, d = (i % 2 ? .055 : .095) + (i % 3) * .012, x = r => (500 + Math.cos(r) * 520).toFixed(1), y = r => (500 + Math.sin(r) * 520).toFixed(1); o.push(`M500 500L${x(a - d)} ${y(a - d)}L${x(a + d)} ${y(a + d)}Z`); } return svg(`<defs><radialGradient id="w-ray" gradientUnits="userSpaceOnUse" cx="500" cy="500" r="500"><stop offset="0" stop-color="${color}" stop-opacity=".85"/><stop offset=".35" stop-color="${color}" stop-opacity=".42"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient></defs><path d="${o.join('')}" fill="url(#w-ray)"/>`, '0 0 1000 1000', 'w-rays'); };
