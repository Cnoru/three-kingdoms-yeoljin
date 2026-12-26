// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 전투 화면들이 함께 쓰는 부품: 스타일 싣기, 그림 불러오기, 작은 기호, 장수의 얼굴판, 무장기 자리 읽기, 대사 찾기, 말풍선 자리.
// 모습은 hud.css에 있다. 매 프레임 하는 일은 여기에 없다.
import { h, initKit, face, portraitUrl, iconUrl, SEAL, isSworn, hj, keyName } from './kit.js';
import { OFFICER, SWORN, START_MARKS } from '../data/officers.js';
import * as DATA from '../data/skills.js';
import { FACTIONS } from '../data/world.js';

const { SKILLS, SLOT, artOf, costOf } = DATA;

// ── 스타일시트를 한 번만 싣는다 ──
const sheets = new Map();
export function css(name) {
  const href = new URL(name, import.meta.url).href; if (sheets.has(href)) return sheets.get(href);
  const l = document.createElement('link'); l.rel = 'stylesheet'; const p = new Promise(ok => { l.onload = l.onerror = () => ok(); }); l.href = href; document.head.append(l); sheets.set(href, p); return p;
}
// 스타일이 실릴 때까지 화면을 감춰 두었다가 보여 준다.
export function whenStyled(el, ...names) { let on = false; el.style.visibility = 'hidden'; const go = () => { if (on) return; on = true; el.style.visibility = ''; }; Promise.all([...names.map(css), initKit()]).then(go); setTimeout(go, 1500); return el; }

// ── 그림 불러오기 ── 없으면 null. 한 번 물어본 결과를 기억한다.
const imgs = new Map();
export function loadImg(url) { if (imgs.has(url)) return imgs.get(url); const p = new Promise(ok => { const i = new Image(); i.decoding = 'async'; i.onload = () => (i.decode ? i.decode().then(() => ok(i), () => ok(i)) : ok(i)); i.onerror = () => ok(null); i.src = url; }); p.then(i => { p.img = i; p.done = true; }); imgs.set(url, p); return p; }
export const imgNow = url => imgs.get(url)?.img || null;
// 싸움이 벌어지기 전에 얼굴 그림을 크기마다 풀어 둔다
export const preload = (ids, sizes = [2.2, 5.6, 26]) => { for (const id of ids) for (const w of sizes) loadImg(portraitUrl(id, w)); };

// 장수의 얼굴판. 이름 없는 kit.js의 얼굴을 비스듬히 자른 칸에 넣는다(위 가운데 안내판). 크기는 hud.css의 .h-mug
export const mug = (id, { flip = false, w = '5.6rem', color, cls = '', el = 'div', style, ...more } = {}, ...kids) => h(el + '.h-mug' + (flip ? '.r' : '') + (cls ? '.' + cls : ''), { ...more, style: { '--fc': color || factionColor(OFFICER[id]?.f), ...style } }, h('span.in', face(id, { w, flip, color, name: false })), kids);
export const factionColor = f => FACTIONS[f]?.color || '#8c8272';
// 병종을 한자 한 글자로 새긴 작은 도장. 전장의 이름표와 같은 글자를 쓴다
export const ARM = { sword: '刀', spear: '槍', bow: '弓', cav: '騎' };
export const arm = (troop, props) => h('i.h-arm', props || { 'aria-hidden': 'true' }, hj(ARM[troop] || '兵'));

// ── 작은 기호 ── 48칸짜리 그림판, 색은 글자색.
const L = (d, w = 3.4, x = '') => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`, B = (d, x = '') => `<path d="${d}" fill="currentColor" ${x}/>`, O = (x, y, r = 3.2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor"/>`;
export const GLYPH = {
  hold: B('M5 12h11v16l-5.500 8L5 28zM18.500 12h11v16l-5.500 8-5.500-8zM32 12h11v16l-5.500 8-5.500-8z', 'opacity=".28"') + L('M5 12h11v16l-5.500 8L5 28zM18.500 12h11v16l-5.500 8-5.500-8zM32 12h11v16l-5.500 8-5.500-8z', 2.8),
  advance: O(8, 12) + O(8, 24) + O(8, 36) + O(18, 18) + O(18, 30) + L('M25 24h17M34 14.500 43.500 24 34 33.500', 4),
  charge: L('M7 9l15 15L7 39M20 9l15 15-15 15', 5) + B('M33 15l12 9-12 9 4-9z'),
  retreat: L('M41 38V27c0-7-5-12-12-12H9', 4.4) + L('M19 5 8 15l11 10', 4.4),
  scatter: O(24, 24, 4.4) + L('M16 16 7 7M7 14V7h7M32 16l9-9M34 7h7v7M16 32l-9 9M7 34v7h7M32 32l9 9M41 34v7h-7', 3.8), lock: B('M10 21h28v21H10z') + L('M16 21v-6a8 8 0 0 1 16 0v6', 4.4),
  auto: B('M24 4 41 10v13c0 10-7 17-17 21C14 40 7 33 7 23V10z', 'opacity=".26"') + L('M24 4 41 10v13c0 10-7 17-17 21C14 40 7 33 7 23V10z', 3) + L('M15.500 23.500l6.500 6.500 11.500-13', 4),
  hand: B('M9 5l31 16.500-13.200 3.700L20 38.500z') + L('M27 26l9 13', 5),
  attack: L('M8 7l27 27M40 7 13 34', 3.6) + L('M28.500 38l9.500-9.500M19.500 38 10 28.500M34 34l7 7M14 34l-7 7', 3.2),
  stop: B('M12 12h24v24H12z'),
  dash: B('M30 6l14 18-14 18V31H18V17h12z') + L('M12 17v14M5 20v8', 3.8),
  eye: L('M4 24c6-9 13-13 20-13s14 4 20 13c-6 9-13 13-20 13S10 33 4 24z', 3.2) + O(24, 24, 6.4),
  pause: B('M12 8h8v32h-8zM28 8h8v32h-8z'), play: B('M13 7l26 17-26 17z'),
  fall: L('M12 12l24 24M36 12 12 36', 5),
  // 장수에게 걸린 것들
  shield: B('M24 4 41 10v13c0 10-7 17-17 21C14 40 7 33 7 23V10z'), seal: B('M15 4h18v36l-9-6-9 6z', 'opacity=".34"') + L('M15 4h18v36l-9-6-9 6z', 3) + L('M20 13h8M24 9v18M19 20h10', 2.8), hide: L('M4 24c6-9 13-13 20-13s14 4 20 13c-6 9-13 13-20 13S10 33 4 24z', 3) + L('M9 41 39 7', 4.6),
  mark: '<circle cx="24" cy="24" r="14" fill="none" stroke="currentColor" stroke-width="3.4"/>' + O(24, 24, 4.6) + L('M24 3v11M24 34v11M3 24h11M34 24h11', 3.4), vuln: B('M24 4 41 10v13c0 10-7 17-17 21C14 40 7 33 7 23V10z', 'opacity=".3"') + L('M24 4 41 10v13c0 10-7 17-17 21C14 40 7 33 7 23V10z', 3) + L('M27 7l-7 13 8 4-6 15', 3.6),
  root: L('M24 5v13M13 11h22', 3.6) + L('M8 43c0-15 6-24 16-24s16 9 16 24M17 43c0-8 2-13 7-13s7 5 7 13', 3.4), venom: B('M24 4c9 13 14 20 14 27a14 14 0 0 1-28 0C10 24 15 17 24 4z', 'opacity=".34"') + L('M24 4c9 13 14 20 14 27a14 14 0 0 1-28 0C10 24 15 17 24 4z', 3) + O(19, 29, 3) + O(29, 29, 3) + L('M20 38h8', 3), charm: B('M24 42C10 31 5 24 5 16.500 5 10 10 6 15 6c4 0 7 2 9 6 2-4 5-6 9-6 5 0 10 4 10 10.500C43 24 38 31 24 42z'),
  chain: L('M20 28l8-8', 4) + L('M23 15l5-5a9 9 0 0 1 13 13l-5 5M25 33l-5 5A9 9 0 0 1 7 25l5-5', 4), firm: B('M24 4 41 10v13c0 10-7 17-17 21C14 40 7 33 7 23V10z', 'opacity=".34"') + L('M24 4 41 10v13c0 10-7 17-17 21C14 40 7 33 7 23V10z', 3) + L('M24 14v18M15 23h18', 4),
  weak: L('M24 5v32M10 25l14 15 14-15', 5.4), slow: L('M12 5h24M12 43h24M14 5c0 12 20 26 20 38M34 5c0 12-20 26-20 38', 3.4), undying: B('M25 3c2 9 13 14 13 27 0 9-6 15-14 15s-14-6-14-14c0-7 4-10 6-16 3 3 4 5 5 8 3-6 5-12 4-20z'), taunt: O(24, 24, 5) + L('M5 24h10M10 18l6 6-6 6M43 24H33M38 18l-6 6 6 6M24 4v9M18 8l6 6 6-6M24 44v-9M18 40l6-6 6 6', 3.2),
  swap: L('M8 17h29M29 8l9 9-9 9', 4.2) + L('M40 33H11M19 24l-9 9 9 9', 4.2),
  pennon: L('M7 3v42', 4) + B('M10 5h33L33 16l10 11H10z'),
  horse: B('M12 45c0-9-4-14-4-23C8 12 16 6 25 5l3-4 4 6c5 2 8 7 10 13l4 8c0 4-2 6-5 6l-7-3c-3 0-5 1-5 3 1 4 4 6 5 11z'),
  pierce: L('M4 24h31', 4.500) + B('M46 24 31 13l4 11-4 11z'), sweep: L('M7 36C8 16 25 7 42 12', 5) + B('M47 13 36 6l1 14z'), drop: L('M14 5l5 20M28 3l1 21M40 8l-5 17M6 40c10-5 26-5 36 0', 3.2), aid: L('M13 45V4', 3) + B('M13 6c9-4 15 4 27 0-3 6-3 11 0 17-12 4-18-4-27 0z'),
};
export const glyph = (name, w = '2rem', cls = '') => h('span.gl' + (cls ? '.' + cls : ''), { 'aria-hidden': 'true', style: { width: w, height: w }, html: `<svg viewBox="0 0 48 48">${GLYPH[name] || ''}</svg>` });
// 그림 파일이 있으면 그림, 없으면 위의 기호(또는 fallback()이 만든 것)
export function pic(name, w = '2.4rem', fallback) { const url = iconUrl(name), e = h('span.pic', { 'aria-hidden': 'true', style: { width: w, height: w } }), put = i => { if (i) e.replaceChildren(h('img', { src: i.src, alt: '', draggable: false })); else if (!e.firstChild) e.append(typeof fallback === 'function' ? fallback() : glyph(GLYPH[name] ? name : fallback, '100%')); }; const now = imgNow(url); if (now || imgs.get(url)?.done) put(now); else { put(null); loadImg(url).then(i => i && put(i)); } return e; }

// 고리: 반쪽 둘을 돌려서 0~1을 보여 준다. 움직이는 것은 transform뿐이다. e.set(값)
export function ring(cls = '') { const a = h('b'), b = h('b'), e = h('span.h-ring' + (cls ? '.' + cls : ''), { 'aria-hidden': 'true' }, h('i', a), h('i', b)); let was = -1; e.set = v => { v = Math.round(Math.max(0, Math.min(1, v || 0)) * 90); if (v === was) return; was = v; a.style.transform = `rotate(${Math.min(v, 45) * 4}deg)`; b.style.transform = `rotate(${Math.max(v - 45, 0) * 4}deg)`; }; e.set(0); return e; }

// 명령이 하는 일을 보여 주는 아주 작은 그림(도움말도 쓴다). 점 하나가 병사 한 무리다.
const dot = (x, y, c = '') => `<circle cx="${x}" cy="${y}" r="2.600" class="${c}"/>`, arr = (d, c = '') => `<path d="${d}" class="ar ${c}"/>`;
export const ORDER_ART = {
  scatter: [[24, 18, -1, -1], [36, 13, 0, -1], [48, 18, 1, -1], [24, 32, -1, 1], [36, 37, 0, 1], [48, 32, 1, 1], [36, 25, 0, 0]].map(([x, y, a, b]) => `<g class="mv" style="--dx:${a * 11}px;--dy:${b * 7}px">${dot(x, y)}</g>`).join('') + arr('M17 13 9 8M13.500 7.500 8.500 7.700l1.800 4.600') + arr('M55 13l8-5M58.500 7.500l5 .2-1.800 4.600') + arr('M17 37l-8 5M13.500 42.500l-5-.2 1.800-4.600') + arr('M55 37l8 5M58.500 42.500l5-.2-1.800-4.600'),
  gather: [[14, 10, 1, 1], [36, 6, 0, 1], [58, 10, -1, 1], [14, 40, 1, -1], [36, 44, 0, -1], [58, 40, -1, -1], [36, 25, 0, 0]].map(([x, y, a, b]) => `<g class="mv" style="--dx:${a * 12}px;--dy:${b * 9}px">${dot(x, y)}</g>`).join('') + '<circle cx="36" cy="25" r="15" class="rg"/>',
  open: [[14, 17, -1], [25, 17, -1], [36, 17, -1], [14, 33, 1], [25, 33, 1], [36, 33, 1]].map(([x, y, b]) => `<g class="mv" style="--dx:0px;--dy:${b * 8}px">${dot(x, y)}</g>`).join('') + arr('M6 25h53M53 19.500l7 5.500-7 5.500', 'hot'),
  front: [[14, 12], [14, 25], [14, 38], [24, 12], [24, 25], [24, 38]].map(([x, y]) => dot(x, y, 'dim')).join('') + [[36, 12], [36, 25], [36, 38]].map(([x, y]) => `<g class="mv" style="--dx:14px;--dy:0px">${dot(x, y)}</g>`).join('') + arr('M45 25h17M57 20l6 5-6 5', 'hot'),
  withdraw: [[34, 12], [34, 25], [34, 38], [46, 12], [46, 25], [46, 38]].map(([x, y]) => `<g class="mv" style="--dx:-13px;--dy:0px">${dot(x, y)}</g>`).join('') + arr('M27 25H8M14 19l-7 6 7 6', 'hot') + '<path d="M62 8v34" class="wl"/>',
};
export const orderArt = k => h('span.oart', { 'aria-hidden': 'true', html: `<svg viewBox="0 0 72 50">${ORDER_ART[k] || ''}</svg>` });


// ── 무장기 자리 ──
// 장수의 i번째 무장기가 얼마나 찼는지. 엔진의 o.slot(i)을 읽고, 없으면 게이지 하나를 나눠 쓰던 때처럼 만들어 준다. 같은 객체를 돌려 쓰니 바로 읽는다
//   { id, stage 0 안 배움 1 배움 2 강화, fill 0~1, left 남은 초(모르면 0), cost, ready, lack: null|'cool'|'mp'|'busy'|'none'|'foe'|'seal'|'used'(이번 판에서 이미 씀)|'spent'(이번 전투에서 이미 씀) }
const SL = {};
// 배운 단계: 0 안 배움, 1 배움, 2 강화. arts가 없는 옛 저장의 장수는 가진 것을 모두 배운 것으로 본다
export const stageOf = (o, i) => o?.arts ? o.arts[i] || 0 : o?.skills?.[i] ? 1 : 0;
// 그 단계의 무장기 한 줄(강화하면 바뀌는 값까지). 엔진이 판을 열며 재어 둔 것(o.sk)이 있으면 그것이다: 실제로 맞는 넓이와 같다. 아직 안 배웠으면 1단계의 것
export const skillOf = (o, i) => (stageOf(o, i) && o.sk?.[i]) || artOf(o?.skills?.[i], Math.max(1, stageOf(o, i)));
// 무장기의 풀이. 몇 명을 쓰러뜨리는지, 얼마나 아픈지 숫자로 말하지 않고, R은 그 장수가 배우기 전까지 감춘다(이름과 그림과 키는 보인다). 두 규칙은 data/skills.js의 sayOf와 moreOf에 있다
export const sayOf = (id, stage, i) => DATA.sayOf ? DATA.sayOf(id, stage, i) : i === 3 && !stage ? '배우면 알게 됨' : artOf(id, Math.max(1, stage))?.desc || '';
export const moreOf = (id, stage, i) => DATA.moreOf ? DATA.moreOf(id, stage, i) || '' : i === 3 && !stage ? '' : SKILLS[id]?.more || '';
// 이름 뒤에 붙는 갈래(쓸어버리기, 발 묶기 …). 안 배운 R은 갈래도 감춘다
export const roleOf = (o, i) => { const s = SKILLS[o.skills?.[i]]; return !s || (i === 3 && !stageOf(o, i)) ? '' : ' · ' + DATA.ROLE_NAME[s.role]; };
// 군사기의 풀이. 퍼센트가 든 문장은 뺀다(얼마나 줄고 쓰러지는지는 숫자로 말하지 않는다)
export const tacticSay = t => [t.desc, ...String(t.detail || '').split(/(?<=\.)\s+/)].filter(x => x && !x.includes('%')).map(x => (/[.!?]$/.test(x) ? x : x + '.')).join(' ');
// 도움말 풍선에 넣는 풀이: 강화했으면 달라진 것까지
export const tellOf = (o, i) => { const id = o.skills?.[i], g = stageOf(o, i), up = g > 1 ? moreOf(id, g, i) : ''; return sayOf(id, g, i) + (up ? `<br><b>강화</b> ${up}` : ''); };
export function slotOf(r, o, i) {
  const q = o.slot?.(i); if (q) return q; const id = o.skills?.[i], s = SKILLS[id]; SL.id = id || null; SL.stage = stageOf(o, i); SL.left = 0; SL.cost = s ? costOf(id, i) : 0; if (!s || !SL.stage) { SL.fill = 0; SL.ready = false; SL.lack = 'none'; return SL; }
  SL.fill = Math.max(0, Math.min(1, (o.gauge || 0) / 100)); SL.ready = !!r?.canCast?.(o.team, i, o.k); SL.lack = SL.ready ? null : SL.fill < 1 ? 'cool' : o.mp < s.cost ? 'mp' : 'busy'; return SL;
}

// 말을 글줄로 나눈다. 저절로 접히게 두면 상자가 가장 넓은 채로 남아 싸움을 더 가리므로, 한 줄(room, 글자 크기의 배수)을 넘는 말만 손으로 나눈다: 문장 끝이 먼저, 그다음 쉼표, 없으면 가운데에서 가장 가까운 빈칸
const NARROW = /[\s.,!?·'"‘’“”|]/, wide = s => { let w = 0; for (const c of s) w += NARROW.test(c) ? .3 : .93; return w; };
export function fold(s, room = 15.4) {
  const all = wide(s); if (all <= room) return s; let at = -1, bw = 1e9; for (const x of s.matchAll(/([.!?…]['"’”]?|,)? /g)) { const i = x.index + (x[1]?.length || 0), a = wide(s.slice(0, i)), w = Math.max(a, all - a) + (x[1] ? (x[1] === ',' ? 2 : 0) : 3.5); if (w < bw) { bw = w; at = i; } }
  return at < 0 ? s : fold(s.slice(0, at), room) + '\n' + fold(s.slice(at + 1), room);
}

// ── 기력 ── 전투 하나를 통틀어 쓰는 힘이다. 싸우는 동안에도 판과 판 사이에도 차지 않고, 온 양은 장수마다 다르다(레벨과 지력. data/skills.js의 energyOf)
// 그래서 막대는 저마다의 온 양에 견준 몫으로 그리고, 무장기를 한 번 쓸 만큼마다 눈금을 긋는다: 온 양이 서로 달라도 몇 번 더 쓸 수 있는지가 한눈에 보인다
//   fullOf(o) 온 기력 · mpOf(o) 남은 몫 0~1 · unitOf(o) 눈금 한 칸의 기력 · timesOf(o) 앞으로 몇 번쯤 · notch(막대 안의 칸, o) 눈금 긋기 · mpTip(o, 실험장에서 제한을 껐나) 풍선에 적는 말
export const TRIO = [0, 1, 2];
export const fullOf = o => o?.mpMax || DATA.energyOf?.(o?.lv, o?.int) || 100;
export const mpOf = o => Math.max(0, Math.min(1, (o?.mp || 0) / fullOf(o)));
const costs = o => { const has = i => o?.skills?.[i] && stageOf(o, i), L = TRIO.filter(has); return (L.length ? L : [3].filter(has)).map(i => o.costs?.[i] ?? costOf(o.skills[i], i)); };      // Q W E 가운데 배운 것이 드는 기력. R은 한 번뿐이라 하나도 없을 때만 본다
export const unitOf = o => { const L = costs(o); return L.length ? L.reduce((a, c) => a + c, 0) / L.length : 0; };
export const timesOf = o => { const L = costs(o); return !L.length || o.mp < Math.min(...L) ? 0 : Math.max(1, Math.floor(o.mp / unitOf(o) + .12)); };
export function notch(e, o) { const u = unitOf(o) / fullOf(o), k = Math.round(u * 1000), L = []; if (e._k === k) return; e._k = k; if (u > .02) for (let x = u; x < .965; x += u) L.push(h('i', { style: { '--at': (x * 100).toFixed(2) + '%' } })); e.replaceChildren(...L); }
export const mpTip = (o, free) => { if (!o) return ''; const n = timesOf(o), top = `<b>기력 ${Math.round(Math.max(0, o.mp || 0))} / ${Math.round(fullOf(o))}</b><br>`; return free ? `${top}실험장의 기다림 없음. 무장기를 써도 줄지 않음` : `${top}무장기를 쓸 때마다 줄어듦. 전투가 끝날 때까지 다시 차지 않음. 레벨과 지력이 높을수록 많음${unitOf(o) ? `<br>눈금 한 칸이 무장기 한 번쯤. ${n ? `앞으로 ${n}번쯤 더 쓸 수 있음` : '남은 기력으로는 더 쓸 수 없음'}` : ''}`; };

// ── 무장기의 형편 ── 화면 어디서나 이 이름 하나로 말한다: none 안 배움 · spent 이번 전투에서 이미 씀(R) · dry 기력이 모자람 · used 이번 판에서 이미 씀(Q W E) · seal 봉인 · cool 차는 중 · busy 잠깐 못 씀 · foe 노릴 적장 없음 · ready
// 기력은 다시 차지 않으므로 모자라면 그 무장기는 이 전투에서 끝이다. 그래서 dry가 차는 중보다 먼저다
export const fateOf = (o, q) => (q.lack === 'none' || q.lack === 'spent' ? q.lack : o.mp < (q.cost || 0) ? 'dry' : q.lack === 'mp' ? 'dry' : q.lack || 'ready');

// 이번 판에 아직 쓸 일이 남은 무장기인가(지금은 차는 중이거나 봉인되었더라도)
export const openOf = (r, o, i) => !['none', 'spent', 'dry', 'used'].includes(fateOf(o, slotOf(r, o, i)));

// ── Q W E는 저마다 한 판에 한 번이고 함께 쉰다 ── 판이 시작되면 빈 채로 차기 시작하고, 하나를 쓰면 남은 것이 처음부터 다시 찬다. 화면은 셋을 한 묶음으로 보여 준다. R은 따로다(한 전투에 한 번)
//   trioOf(r, o) → { st, fill 0~1, left 남은 초 }. 같은 객체를 돌려 쓴다. st: none 셋 다 안 배움 · dry 셋 다 기력이 모자람 · used 이번 판에서는 다 씀 · seal 봉인 · rest 함께 쉬는 중 · ready
const TR = {};
export function trioOf(r, o) {
  let n = 0, seal = 0, dry = 0, live = 0; TR.fill = 1; TR.left = 0;
  for (const i of TRIO) { const q = slotOf(r, o, i), f = fateOf(o, q); if (f === 'none') continue; n++; if (f === 'dry') { dry++; continue; } if (f === 'used') continue; if (f === 'seal') seal++; if (!live++ || q.fill > TR.fill) { TR.fill = q.fill; TR.left = q.left; } }
  TR.st = !n || o.out ? 'none' : dry === n ? 'dry' : !live ? 'used' : seal ? 'seal' : TR.fill < 1 ? 'rest' : 'ready'; if (seal) TR.left = Math.max(0, ((o.sealT || 0) - r.tick) / 30); return TR;
}
// 그 세 키의 이름(바꾼 키면 바꾼 이름)과, 얼마나 자주 쓰는지를 이르는 말. 초와 횟수는 자료(SLOT)에서만 온다
export const trioKeys = K => TRIO.map(i => keyName(K?.['skill' + (i + 1)]) || SLOT.key[i]).join(' ');
export const trioSay = K => `${SLOT.bout?.[0] ? '한 판에 한 번 · ' : ''}쓰면 ${trioKeys(K)} 함께 ${SLOT.cool[0]}초 쉼`;

// ── 장수에게 걸린 것들 ── 이름은 무장기 설명이 쓰는 말과 같게 한다. 엔진은 끝나는 때(tick)만 적어 둔다. [엔진의 이름, 짧은 이름, 풀이, 그 장수에게 좋은 것인가, 기호]
const STATE = [
  ['undyT', '안 쓰러짐', '아무리 맞아도 쓰러지지 않음', 1, 'undying'], ['tauntT', '도발', '둘레의 적병이 이 장수만 쫓음', 1, 'taunt'], ['hideT', '숨음', '적이 알아채지 못함', 1, 'hide'],
  ['sealT', '봉인', '무장기를 쓸 수 없음', 0, 'seal'], ['rootT', '발 묶임', '걷지도 달리지도 못함. 싸울 수는 있음', 0, 'root'], ['stun', '비틀거림', '잠시 움직일 수 없음', 0, 'fall'], ['markT', '표식', '그동안 입은 피해의 일부가 한꺼번에 터짐', 0, 'mark'], ['vulnT', '약점', '받는 피해가 늘어남', 0, 'vuln'], ['weakT', '약해짐', '치는 힘이 줄어듦', 0, 'weak'], ['slowT', '느려짐', '걷고 달리는 빠르기가 줄어듦', 0, 'slow'],
];
const endOf = q => typeof q === 'number' ? q : q?.t1 ?? q?.end ?? q?.until ?? q?.t ?? null;
// 제 무장기로 얻은 것(buffs)과 위의 것을 한 줄로. { k, id 무장기, name, tip, left 초(모르면 null), good, icon, n 보호막의 양 }. 부를 때마다 새로 만들므로 0.1초에 한 번만 부른다
// 붙어야 쓰는 무장기를 쓰러 가는 중: { q 그 적장, wall 적병이 가로막아 아직 못 쓴다 }. 아니면 null
// 멀리서는 늘 병사 몇이 사이에 있으니, 닿을 만큼 가까운데 못 쓰거나 적병에게 붙들려 더 다가가지 못할 때만 가로막혔다고 말한다. 병사는 쉬지 않고 움직이므로 한번 막혔으면 잠깐(hold tick)은 그대로 말한다
const WALL = { reach: 14, near: 2, hold: 18 }, walls = new WeakMap();
export function wayOf(r, o) {
  const c = o.cmd, q = c?.t === 'skill' ? r.off[1 - (o.team || 0)][c.o] : null, h = q && o.sk?.[c.slot]?.shape; if (!h || q.out) return null; const range = o.near >= WALL.near ? WALL.reach : h.range;
  if (Math.hypot(q.x - o.x, q.z - o.z) <= range && r.magic?.near && !r.magic.near(o, { by: h.by, range }, q)) walls.set(c, r.tick + WALL.hold); return { q, wall: r.tick < (walls.get(c) || 0) };
}
export function statesOf(o, r) {
  const T = r.tick, out = []; if (!o || o.out) return out;
  for (const k in o.buffs || {}) { const q = o.buffs[k]; if (q == null || q === false) continue; const end = endOf(q), left = end == null ? null : (end - T) / 30; if (left != null && left <= .05) continue; const id = (typeof q === 'object' && (q.skill || q.id)) || k, s = SKILLS[id]; if (s) out.push({ k, id, name: s.name, tip: sayOf(id, 1, 0), left, good: q.bad ? 0 : 1 }); }
  const go = !o.team && wayOf(r, o); if (go) { const n = go.q.name || OFFICER[go.q.id]?.name, c = o.cmd; out.unshift(go.wall ? { k: 'wall' + c.slot + go.q.k, id: o.skills[c.slot], name: `병사가 ${n} 앞을 가로막음`, tip: '사이의 병사를 베어 내고 붙으면 저절로 씀. 다른 명령을 내리면 그만둠', left: null, good: 0 } : { k: 'go' + c.slot + go.q.k, id: o.skills[c.slot], name: `${n}에게 다가가는 중`, tip: '바짝 붙으면 저절로 씀. 다른 명령을 내리면 그만둠', left: null, good: 1 }); }
  if (o.shield > 0 && !(o.shieldT <= T)) out.push({ k: 'shield', name: '보호막', tip: '체력보다 먼저 깎임', left: o.shieldT ? (o.shieldT - T) / 30 : null, good: 1, icon: 'shield', n: Math.ceil(o.shield) });
  for (const [k, name, tip, good, icon] of STATE) { const left = ((o[k] || 0) - T) / 30; if (left > (k === 'stun' ? .45 : .05)) out.push({ k, name, tip, left, good, icon }); }
  const add = (k, name, tip, t1, good = 0) => { const left = (t1 - T) / 30; if (left > .05) out.push({ k, name, tip, left, good, icon: k }); }; if (o.venomD > 0) add('venom', '독', '조금씩 계속 다침', o.venomT || 0);
  for (const e of r.magic?.list || []) if (e.foe === o) { if (e.tie && e.end > T) add('chain', '쇠사슬', '묶은 장수에게서 멀리 벗어나지 못함', Math.min(e.tie.t1, e.end)); if (e.led > T && o.walkT > T) add('charm', '홀림', '싸우지 못하고 상대 쪽으로 걸어감', e.led); }      // 이 둘은 건 쪽이 끝나는 때를 들고 있다
  if (!out.some(s => s.k !== 'shield' && s.good && SKILLS[s.id]?.cleanse)) add('firm', '안 걸림', '멈춤, 느려짐, 봉인에 걸리지 않음', r.magic?.steelT?.[o.team] || 0, 1);
  return out;
}
// 무장기 i의 효과가 아직 이어지는 초(힘 돋우기, 우리 병사 돕기, 도발, 분신). 깃발, 목책, 불, 쇠뇌처럼 싸움터에 남는 것도 세되 잠깐(STAY tick까지)인 것은 뺀다. 끝났으면 0
const STAY = 90, HANGS = new Set(['leash', 'hunt']), GOES = new Set(['dash', 'zig', 'line', 'foe', 'leap']);      // GOES: 달리거나 날아가는 것. 끝나는 때를 넉넉히 잡아 두었다가 앞당기므로 남은 초를 말할 수 없다
export function lastsFor(o, i, r) {
  const id = o?.skills?.[i], s = skillOf(o, i); if (!s || o.out) return 0; const T = r.tick, k = s.shape.k, end = endOf(o.buffs?.[id]), M = r.magic; let t = end ?? 0; for (const e of M?.list || []) if (e.o === o && e.id === id && e.end - e.t0 > STAY && (!GOES.has(e.h?.k) || HANGS.has(e.h.by))) t = Math.max(t, e.end); if (k === 'zone') for (const z of M?.zones || []) if (z.team === o.team && z.r === s.shape.r) t = Math.max(t, z.t1); if (k === 'taunt') t = Math.max(t, o.tauntT || 0); if (k === 'decoy' || s.hide) t = Math.max(t, o.hideT || 0); return Math.max(0, (t - T) / 30);
}

// 아직 남은 보호막의 양
export const shieldOf = (o, r) => o.shield > 0 && !(o.shieldT <= r.tick) ? o.shield : 0;
// 체력 막대 위의 흰 보호막 칸: 남은 체력 바로 뒤에 이어 붙고, 막대를 넘치면 끝에서 겹친다. right는 오른쪽에서 자라는 막대
export function shieldBar(el, hp, sh, right) { const a = Math.min(hp, 1 - sh); el.parentNode?.parentNode?.classList.toggle('shd', sh > 0); el.style.transform = sh > 0 ? `translateX(${((right ? -a : a) * 100).toFixed(1)}%) scaleX(${sh.toFixed(4)})` : 'scaleX(0)'; }
export const lifeTip = (o, r) => { if (!o) return ''; const sh = r ? Math.ceil(shieldOf(o, r)) : 0; return `<b>체력 ${Math.ceil(Math.max(0, o.hp))} / ${Math.round(o.hpMax || 0)}</b>${sh ? ` · 보호막 ${sh}` : ''}<br>다 떨어지면 쓰러져서 이 판에서 빠짐. 남은 체력은 다음 판에도 이어짐`; };
// 걸린 것들을 쪽지로 늘어놓는다. set(statesOf의 목록)을 부르면 새로 생긴 것만 만들고, 남은 초만 고쳐 쓴다
export class Chips {
  constructor(el) { this.el = el; this.m = new Map(); this.n = 0; }
  set(L) {
    const now = ++this.n; for (const s of L) {
      let e = this.m.get(s.k); if (!e) { e = { t: h('span.num'), v: null }; e.el = h('div.h-buff.nohit' + (s.good ? '' : '.bad'), { tip: `<b>${s.name}</b><br>${s.tip}` }, s.id ? pic('skill-' + s.id, '1.4rem', SKILLS[s.id]?.role || 'aid') : glyph(s.icon, '1.2rem'), h('span', s.name), e.t); this.m.set(s.k, e); this.el.append(e.el); anim(e.el, [{ opacity: 0, translate: '0 -.3rem' }, { opacity: 1, translate: '0 0' }], { duration: 160 }); }
      e.now = now; const v = s.left == null ? '' : Math.ceil(s.left) + '초'; if (v !== e.v) e.t.textContent = e.v = v;
    }
    for (const [k, e] of this.m) if (e.now !== now) { e.el.remove(); this.m.delete(k); }
  }
}

// ── 대사 ── data/lines.js가 아직 없어도 화면은 돌아간다.
let LN = null; export const linesReady = import('../data/lines.js').then(m => { LN = m; return m; }, () => null);
const COMMON = { chase: ['거기 서라!', '어딜 도망가느냐!'], again: ['또 그 수로구나.', '두 번은 안 통한다!'], feint: ['물러나는 척해라.', '따라오너라…'], hurt: ['아직 버틸 만하다!', '이 정도로는 어림없다!'], grudge: ['네놈을 찾고 있었다!', '그날의 빚을 갚으마!'], win: ['오늘은 우리가 이겼다!'], lose: ['원통하다…'], start: ['자, 겨뤄 보자!', '앞을 막는 자는 베겠다!'], skill: ['받아라!'], shoot: ['화살을 퍼부어라!'], hunt: ['네가 대장이냐! 거기 서라!'] };
// 장수의 말 한마디. 여러 줄이면 바로 앞에 한 말은 피해서 고른다.
const told = new Map();
export function officerLine(id, key) {
  const v = [LN?.LINES?.[id]?.[key], LN?.COMMON?.[key], COMMON[key]].find(x => x?.length); if (!v || typeof v === 'string') return v || null;
  const q = id + key; let i = Math.floor(Math.random() * v.length); if (v.length > 1 && i === told.get(q)) i = (i + 1) % v.length; told.set(q, i); return v[i];
}
// 무장기를 쓰며 외치는 말, 장수의 별명
export const shout = (id, skill) => LN?.shoutOf?.(id, skill, Math.floor(Math.random() * 9)) || officerLine(id, 'skill');
export const nick = id => LN?.NICK?.[id] || LN?.LINES?.[id]?.epithet || '';
// 두 장수가 마주쳤을 때 주고받는 말 [a의 말, b의 말]
export const pairLines = (a, b) => LN?.pairOf?.(a, b) || null;

// ── 장수 한 명에게 붙는 표시 ── 은혜와 원한은 내 편과 얽힌 것만, 두 개까지.
export function sealsOf(off, ctx, others = []) {
  const id = off.id, out = [], S = ctx?.world?.s?.officers?.[id], marks = S ? S.marks || [] : START_MARKS.filter(m => m.who === id), ids = new Set(others), lords = new Set(others.map(o => FACTIONS[OFFICER[o]?.f]?.lord));
  for (const m of [...marks].reverse()) { if (m.kind !== 'favor' && m.kind !== 'grudge') continue; const to = m.to; if (others.length && !(ids.has(to) || lords.has(to) || to === ctx?.world?.s?.player)) continue; if (!out.some(x => x.k === m.kind)) out.push({ k: m.kind, tip: m.why || SEAL[m.kind][1] }); }
  if (off.target && !out.some(x => x.k === 'grudge')) out.unshift({ k: 'grudge', tip: `${OFFICER[off.target]?.name || '우리 장수'}에게 원한을 품고 찾아다님` });
  if (isSworn(id) && out.length < 2) { const mates = SWORN.find(g => g.includes(id)).filter(x => x !== id).map(x => OFFICER[x].name).join(', '); out.push({ k: 'sworn', tip: `${mates}의 의형제. 한 사람을 베면 다른 사람이 원한을 품음` }); }
  return out.slice(0, 2);
}
export const ORDINAL = ['', '첫 번째', '두 번째', '세 번째', '네 번째', '다섯 번째', '여섯 번째', '일곱 번째', '여덟 번째', '아홉 번째'];
export const ORDER_NAME = { hold: '버티기', advance: '전진', charge: '돌격', retreat: '물러나기', scatter: '흩어지기', gather: '모이기', open: '길 비우기', front: '앞줄만 전진', withdraw: '전군 철수' };
// ── 말풍선 자리 ──
// 이름표 바로 위가 기본이고, 막혀 있으면 비켜선 자리를 쓴다. [옆으로: 1 위에서 비켜서, 2 이름표 옆 / 위아래: 1 한 층 위, -1 한 층 아래 / 벌점]
const SPOTS = [[0, 0, 0], [-1, 0, .05], [1, 0, .05], [-2, 0, .14], [2, 0, .14], [0, 1, .22], [-1, 1, .24], [1, 1, .24], [-2, -1, .32], [2, -1, .32], [-2, -1.9, .4], [2, -1.9, .4]];
// q.ox와 q.top은 이름표의 가운데와 위쪽 끝, q.half와 q.high는 말풍선 너비의 절반과 꼬리까지의 높이.
// bar는 오른쪽에 뜬 전투 실험장의 판이다. 그 높이에서는 판의 왼쪽 끝을 화면 끝으로 친다: 판 뒤에 선 장수의 말이 스위치를 덮지 않는다. 비켜선 말풍선(q.shy)은 조금 더 벗어나야 돌아온다
export function bubbleSpot(q, j, W, H, R, bar) {
  const [s, l] = SPOTS[j] || SPOTS[0], side = Math.abs(s) === 2, x = q.ox + (side ? s / 2 * (q.half + 4.6 * R) : s * (q.half - 1.9 * R)), y = q.top + (side ? 2.9 * R : 0) - (l > 0 ? q.high + .2 * R : l * .75 * q.high);
  const Y = Math.min(H * .82, Math.max(q.high + 9 * R, y)), g = q.shy ? R : 0, end = bar && Y > bar[1] - g && Y - q.high < bar[3] + g ? bar[0] : W; return [Math.min(end - q.half - 8, Math.max(q.half + 8, x)), Y];      // 위로는 다섯 구역의 띠 아래까지, 아래로는 조작 안내 줄 위까지
}
const covers = (x, y, q, w) => Math.max(0, Math.min(x + q.half + 6, w[2]) - Math.max(x - q.half - 6, w[0])) * Math.max(0, Math.min(y - 2, w[3]) - Math.max(y - q.high, w[1])) / (2 * q.half * q.high);
// 떠 있는 말풍선들의 자리를 한꺼번에 고른다. 이름표·알림·안내판(wall)과 서로를 가장 덜 가리는 짝을 찾는다. 지금 자리를 유리하게 치고 옮길 때마다 더 무겁게 쳐서, 자꾸 옮겨 다니지 않게 한다
export function seatBubbles(L, wall, W, H, R, bar) {
  const opt = L.map(q => SPOTS.map((s, j) => { const [x, y] = bubbleSpot(q, j, W, H, R, bar); let c = s[2] + (j === q.at ? 0 : .45 + .12 * q.hops); for (const w of wall) c += w[4] * covers(x, y, q, w); return { c, j, x, y, box: [x - q.half, y - q.high, x + q.half, y] }; }).sort((a, b) => a.c - b.c)), cur = []; let best = Infinity, pick = null;
  const go = (i, c) => { if (i === L.length) { best = c; pick = cur.slice(); return; } for (const o of opt[i]) { let k = c + o.c; if (k >= best) break; for (let n = 0; n < i; n++) k += 5 * covers(o.x, o.y, L[i], cur[n].box); if (k >= best) continue; cur[i] = o; go(i + 1, k); } };
  go(0, 0); pick.forEach((o, i) => { const q = L[i]; if (q.at !== o.j) { if (q.at >= 0) q.hops++; q.at = o.j; } });
}

// 이 전투의 기억. last는 방금 끝난 판 { mine, foe, ids, winner }, met은 이미 말을 나눈 두 장수, mad는 원한의 말을 한 장수, hand는 진을 손으로 골랐는지. hud가 열릴 때 비운다.
export const memo = { last: null, met: new Set(), mad: new Set(), hand: false };
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// 요소를 움직이고 끝나면 알려 준다. 움직임을 줄인 설정이면 곧바로 끝 모습이 된다.
export function anim(el, frames, o = {}) { if (reduced()) o = { ...o, duration: Math.min(1, o.duration || 1), delay: 0 }; const a = el.animate(frames, { easing: 'cubic-bezier(.2,.8,.25,1)', fill: 'both', ...o }); return a; }
