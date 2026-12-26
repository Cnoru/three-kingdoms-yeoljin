// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 나라 살림과 이웃을 보이는 작은 부품. 외교(lords.js), 사신이 오가는 장면(envoyscene.js), 1월, 성 정보가 함께 쓴다. 모습은 realmparts.css, 이름은 모두 rp-로 시작한다.
// 셈은 하지 않는다: world가 주는 글과 값만 보인다.
//   popBar(world.popOf(성), { big, room: false, guests })   인구: 몇 명, 성의 크기, 다음 크기까지의 막대, 커지면 좋은 것 한 줄, 머무는 장수. big이면 작은 성에서 큰 성까지의 길을 다 보인다. guests는 자리가 없어 손님으로 머무는 장수 수
//   policyChooser(world, 성, 바뀐 뒤 부를 것, { all })   자치 지침: 없음, 고루, 개발, 징병, 수색. 고르면 곧바로 바뀐다. all이면 '모든 후방 성에 같은 지침' 단추도 붙는다. .set()은 다시 읽기
//   policyAll(world, () => 지침, 바뀐 뒤 부를 것)         그 단추만
//   stateChip(lord, { icon })                          전쟁 중, 동맹과 끝나는 달, 평온. 석 달 안에 끝나면 호박색으로 숨 쉰다. icon이면 그림만
//   bondBar(lord.bond, { name })                       친밀도: 말과 막대(name이면 앞에 '친밀도')      faithBar(world.faith())   신의
//   strength(lord), payLine(lord, { short }), envoyLine(lord)   우리와 견준 힘, 조공 한 줄(short이면 우리 쪽에서 본 짧은 말), 길 위의 사신 한 줄
//   envoyTag(world, openTop)                            지도 띠에 매다는 '외교' 패 { el, see() 다시 읽기, open(세력) }. 동맹이 곧 끝나거나 사신이 기다리면 빛난다. 규칙(world.lords)이 없으면 null
//   rmark('knot'|'split'|'staff'|'folk'|'even'|'bond', w)   놋쇠 표시: 맺은 고리, 깨진 고리, 사신의 부절, 사람들, 저울, 친밀도(식은 마음은 mapicons의 heart)
import { h, bar, button, comma, josa, feel, toast as kitToast } from './kit.js';
import { mic, gilt } from './mapicons.js';
import { glyph } from './worldink.js';
import * as W from '../data/world.js';
import { OFFICER } from '../data/officers.js';

// 모양 파일은 한 번만 붙이고, 다 읽힌 뒤에 쓴다
await new Promise(ok => { const href = new URL('./realmparts.css', import.meta.url).href; if (document.querySelector(`link[href="${href}"]`)) return ok(); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = l.onerror = ok; document.head.append(l); });

// ── 놋쇠 표시(mapicons.js의 것과 같은 결) ─────────────────────
const NS = 'http://www.w3.org/2000/svg', K = '#160c06', E = (d, c, w = 2) => `<path d="${d}" fill="${c}" stroke="${K}" stroke-width="${w}" stroke-linejoin="round" paint-order="stroke"/>`, L = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const ring = (x, c, hi) => `<circle cx="${x}" cy="16" r="7.600" fill="none" stroke="${K}" stroke-width="6.200"/><circle cx="${x}" cy="16" r="7.600" fill="none" stroke="${c}" stroke-width="3.500"/>${L(`M${x - 6.900} 12.800A7.600 7.600 0 0 1 ${x + 1.500} 8.550`, hi, 1.200)}`;
const tuft = (y, k) => E(`M${16 - 4 * k} ${y}C${16 - 3 * k} ${y - 2} ${16 + 3 * k} ${y - 2} ${16 + 4 * k} ${y}L${16 + 7.200 * k} ${y + 6.200}C${16 + 3.500 * k} ${y + 8} ${16 - 3.500 * k} ${y + 8} ${16 - 7.200 * k} ${y + 6.200}Z`, '#c8923f') + L(`M${16 - 3.200 * k} ${y + .8}L${16 - 5 * k} ${y + 5.400}M16 ${y + .4}V${y + 6}`, '#f6dc9a', 1.100);
const G = {
  knot: ring(11, '#dcaa4e', '#fff0bf') + ring(21, '#b98438', '#f6d995') + `<path d="M17.890 19.210A7.600 7.600 0 0 1 12.970 23.340" fill="none" stroke="${K}" stroke-width="6.200"/><path d="M18.250 18.300A7.600 7.600 0 0 1 12.200 23.500" fill="none" stroke="#dcaa4e" stroke-width="3.500"/>`,
  split: `<path d="M13.200 6.300A10.200 10.200 0 0 0 10.800 25.300" fill="none" stroke="${K}" stroke-width="6.600"/><path d="M13.200 6.300A10.200 10.200 0 0 0 10.800 25.300" fill="none" stroke="#dcaa4e" stroke-width="3.700"/><path d="M19.600 6.900A10.200 10.200 0 0 1 17.400 25.900" fill="none" stroke="${K}" stroke-width="6.600"/><path d="M19.600 6.900A10.200 10.200 0 0 1 17.400 25.900" fill="none" stroke="#b98438" stroke-width="3.700"/>${L('M17.500 1.500 13.800 9.500 18.400 14.500 12.800 21 15.400 30.500', '#f3d18a', 1.500)}`,
  bond: E('M16 28.500C7.500 22 3 17.400 3 11.800 3 7.600 6.200 4.800 9.900 4.800 12.500 4.800 14.700 6.200 16 8.500 17.300 6.200 19.500 4.800 22.100 4.800 25.800 4.800 29 7.600 29 11.800 29 17.400 24.500 22 16 28.500Z', '#d9a441') + L('M7 14C5.900 10.600 7.300 7.900 10.200 7.700', '#fff0bf', 1.500) + L('M16 25C21.800 20.500 25.700 16.700 26 12.500', '#8f6a2c', 1.300),
  staff: E('M14.900 1H17.100V31.500H14.900Z', '#a9743a', 1.800) + tuft(3.400, .72) + tuft(11.200, .9) + tuft(19.600, 1.060),
  folk: E('M1.500 28C1.500 21.500 3.800 18 7.400 18S13 21.500 13 28Z', '#8a6a3c', 1.800) + E('M7.400 10A3.700 3.700 0 1 1 7.300 10Z', '#a98045', 1.800) + E('M19 28C19 21.500 21 18 24.600 18S30.500 21.500 30.500 28Z', '#8a6a3c', 1.800) + E('M24.600 10A3.700 3.700 0 1 1 24.500 10Z', '#a98045', 1.800) + E('M7.200 30C7.200 20.500 10.600 15.500 16 15.500S24.800 20.500 24.800 30Z', '#c8923f') + E('M16 4A5 5 0 1 1 15.900 4Z', '#e9c274') + L('M12.800 6.900A4.200 4.200 0 0 1 16.500 5.300M10.200 25C10.600 21 12.300 18.600 14.600 17.900', '#fff0bf', 1.200),
  even: E('M14.900 3H17.100V27H14.900Z', '#a9743a', 1.800) + E('M9 27H23V30H9Z', '#a9743a', 1.800) + E('M3.500 6.500 16 4.600 28.500 6.500V8.600L16 6.900 3.500 8.600Z', '#dcaa4e', 1.800) + L('M6 8.500 2.500 17.500M6 8.500 9.500 17.500M26 8.500 22.500 17.500M26 8.500 29.500 17.500', '#c8923f', 1.200) + E('M1 17.500H11C11 21 9 23 6 23S1 21 1 17.500ZM21 17.500H31C31 21 29 23 26 23S21 21 21 17.500Z', '#e9c274', 1.600),
};
for (const k in G) G[k] = gilt(G[k], k === 'split');
export function rmark(name, w) { if (!G[name]) return mic(name, w); const e = document.createElementNS(NS, 'svg'); e.setAttribute('viewBox', '0 0 32 32'); e.setAttribute('class', 'mic'); e.setAttribute('aria-hidden', 'true'); e.innerHTML = G[name]; if (w) { e.style.width = w; e.style.height = w; } return e; }

// ── 인구 ────────────────────────────────────────────────
// 300000 → '30만', 214000 → '21만 4천'
export const manText = n => { n = Math.max(0, Math.round(n)); const m = Math.floor(n / 1e4), c = Math.floor(n % 1e4 / 1e3); return [m ? comma(m) + '만' : '', c ? c + '천' : ''].filter(Boolean).join(' ') || comma(n); };
const SIZES = ['작은 성', '중간 성', '큰 성'];
// 사람이 늘고 주는 까닭
const yearTip = p => `<b>${p.year > 0 ? '늘어나는 중' : p.year < 0 ? '줄어드는 중' : '그대로'}</b>${p.year ? ` 내년 1월까지 약 ${comma(Math.abs(p.year))}명` : ''}${(p.why || []).length ? '<br>' + p.why.join('<br>') : ''}`;
export function popBar(p, { big = false, room = true, guests = 0 } = {}) {
  if (!p) return h('div.rp-pop.none');
  const at = p.at || [0, 1], k = p.next ? Math.max(0, Math.min(1, (p.pop - at[0]) / Math.max(1, at[1] - at[0]))) : 1, up = Math.sign(p.year || 0), n = p.room?.n ?? 0, max = p.room?.max ?? 0, full = max > 0 && n >= max;
  const year = h('span.rp-year' + (up > 0 ? '.up' : up < 0 ? '.dn' : ''), { tip: yearTip(p) }, up ? h('i', { 'aria-hidden': 'true' }) : null, up ? [h('span.w', '해마다'), `${comma(Math.abs(p.year))}명`, h('span.w', up > 0 ? '늘어남' : '줄어듦')] : h('span.w', '사람 수 그대로'));
  const gain = h('p.rp-gain', p.next ? [`인구 ${manText(p.next.at)}이 되면 `, h('b', p.next.name), `. ${p.next.gain}`] : [h('b', '가장 큰 성'), '. 더 커질 곳 없음']);
  const pips = h('div.rp-room' + (full ? '.full' : ''), { tip: full ? '더 머물 자리 없음. 새 장수는 가까운 다른 성으로 감' : `장수 ${max - n}명이 더 머물 수 있음` }, h('span', '머무는 장수'), h('b', `${n} / ${max}`), h('span.pips', { 'aria-hidden': 'true' }, Array.from({ length: Math.min(20, max) }, (_, i) => h('i' + (i < n ? '.on' : '')))), full ? h('em', n > max ? '넘침' : '가득 참') : null);
  const top = h('div.rp-n', rmark('folk'), h('span.k', '인구'), h('b.num', p.text), h('small', '명'), h('span.rp-size.s' + p.size, { tip: `<b>${p.name}</b> 인구에 따라 성의 크기가 정해짐. 10만이면 중간 성, 30만이면 큰 성` }, mic('castle'), p.name));
  // 큰 모습: 작은 성, 중간 성, 큰 성으로 이어지는 길. 지나온 칸은 가득 차고 지금 칸만 자란다
  const way = big ? h('div.rp-way', { role: 'img', 'aria-label': p.next ? `${p.next.name}까지 ${manText(p.next.at - p.pop)}명 남음` : p.name }, SIZES.map((t, i) => { const v = i < p.size ? 1 : i > p.size ? 0 : k; return h('div' + (i === p.size ? '.now' : i < p.size ? '.past' : ''), h('i.cas', mic('castle')), h('span', t), bar(v, i === p.size ? '#d9a441' : '#8a6a3c', { h: '.8rem' })); }))
    : h('div.rp-one', { role: 'img', 'aria-label': p.next ? `${p.next.name}까지 ${manText(p.next.at - p.pop)}명 남음` : p.name }, bar(k, '#d9a441', { h: '.72rem' }), p.next ? h('span', manText(p.next.at), mic('castle')) : null);
  const extra = room && guests ? h('p.rp-guest', { tip: '자리가 없어 일도 싸움도 맡지 못함. 이 성이나 가까운 성에 자리가 나면 들어감' }, h('b', `손님 ${guests}명`), '. 자리가 나면 일을 맡음') : null;
  if (big) return h('div.rp-pop.big', top, year, way, gain, room && max ? pips : null, extra);
  return h('div.rp-pop', top, way, gain, h('div.rp-low', room && max ? pips : null, year), extra);
}

// ── 자치 지침 ────────────────────────────────────────────
export const POLICIES = W.POLICY || { even: '고루', farm: '개발', men: '징병', find: '수색' };
const NONE = '없음', HOW = { '': ['1월마다 일을 직접 정함', () => mic('scroll')], even: ['모든 일을 형편에 맞게 나누어 맡음', () => rmark('even')], farm: ['농사와 성벽을 먼저 돌봄', () => glyph('job-farm')], men: ['병사 모으기와 훈련을 먼저 함', () => glyph('job-recruit')], find: ['숨은 장수와 보물을 먼저 찾음', () => mic('lamp')] };
export const policyName = k => (k && POLICIES[k]) || NONE, policyHow = k => (HOW[k || ''] || HOW['']) [0], policyMark = k => (HOW[k || ''] || HOW[''])[1]();
export function policyChooser(world, castle, onchange, { all = false } = {}) {
  const now = () => world.policyOf?.(castle) || '', B = new Map(), how = h('p.rp-how', { 'aria-live': 'polite' }), box = h('div.rp-pols', { role: 'radiogroup', 'aria-label': '자치 지침', 'data-nav': '' });
  for (const k of ['', ...Object.keys(POLICIES)]) {
    const b = h('button.rp-pol', { type: 'button', role: 'radio', tip: `<b>${policyName(k)}</b> ${policyHow(k)}`, onclick: () => { if (k === now()) return; const r = world.setPolicy(castle, k || null); if (r && !r.ok) return feel.deny(b, r.why || '지금은 바꿀 수 없음'); set(); onchange?.(k || null); } }, policyMark(k), h('span', policyName(k)));
    B.set(k, b); box.append(b);
  }
  const every = all ? policyAll(world, () => now() || null, onchange) : null, el = h('div.rp-self', box, h('div.rp-under', how, every));
  function set() { const v = now(); for (const [k, b] of B) { b.setAttribute('aria-checked', String(k === v)); b.classList.toggle('on', k === v); } how.replaceChildren(policyHow(v), v ? h('span.w', '. 1월마다 스스로 정함') : ''); every?.see(); return el; }
  el.set = set; return set();
}
// 적과 맞닿지 않은 우리 성 모두에 같은 지침을 내린다. 없음이면 모두 거두어들인다
export function policyAll(world, key, onchange) {
  const rear = () => Object.keys(world.s.castles).filter(c => world.s.castles[c].f === world.s.player && !W.CASTLE[c]?.gate && !world.isFront(c)), b = button('모든 후방 성에 같은 지침', () => {
    const k = key(), n = rear().length; if (!n) return feel.deny(b, '적과 맞닿지 않은 성 없음'); const l = world.policyAll(k); kitToast(k ? `후방 성 ${n}곳의 지침: ${policyName(k)}` : `후방 성 ${n}곳의 지침을 거둠`, 'good'); onchange?.(k, l); b.see();
  }, { kind: 'ghost', slim: true, feel: 'confirm', tip: () => { const n = rear().length; return n ? `적과 맞닿지 않은 우리 성 ${n}곳에 지금 고른 지침을 내림` : '적과 맞닿지 않은 성 없음'; } });
  b.classList.add('rp-all'); b.dataset.maybe = ''; b.see = () => { const n = rear().length; b.setAttribute('aria-disabled', String(!n)); if (!n) b.dataset.why = '적과 맞닿지 않은 성 없음'; else delete b.dataset.why; return b; }; return b.see();
}

// ── 이웃 ────────────────────────────────────────────────
// 우리와의 사이. 글은 world가 준 것을 쉼표에서 나눈다: '동맹, 192년 3월까지'
export function stateChip(l, { icon = false } = {}) {
  const s = l.state || { k: 'calm', text: '평온' }, soon = s.k === 'pact' && (s.soon || s.ending != null), [word, ...rest] = String(s.text).split(/,\s*/), mark = s.k === 'war' ? 'swords' : s.k === 'pact' ? (s.ending != null ? 'split' : 'knot') : null;
  const tip = s.ending != null ? '<b>동맹</b> 그만두기로 알린 동맹. 정한 달까지만 서로 치지 않음' : s.k === 'pact' ? `<b>동맹</b> 서로 치지 않고, 서로의 성을 지나갈 수 있음${soon ? '<br>석 달 안에 끝남' : ''}` : s.k === 'war' ? '<b>전쟁 중</b> 한 해 안에 서로 싸운 사이' : '<b>평온</b> 한 해 동안 싸운 일 없음';
  return h('span.rp-st.' + s.k + (soon ? '.soon' : '') + (icon ? '.ic' : ''), { tip, 'aria-label': s.text }, mark ? rmark(mark) : null, icon ? null : h('b', word), icon || !rest.length ? null : h('span', rest.join(', ')));
}
const BOND = { 원수: '#c43d2b', 냉랭함: '#b06a45', 보통: '#a08c66', 가까움: '#6f9f63', 막역함: '#3fa27c' };
export const bondColor = b => BOND[b?.word] || '#a08c66';
export const bondBar = (b, { name = false } = {}) => h('span.rp-bond', { tip: '<b>친밀도</b> 선물과 지킨 약속으로 오르고, 싸움과 어긴 약속으로 내려감', style: { '--bc': bondColor(b) } }, name ? h('span.k', '친밀도') : null, h('b', b.word), bar(Math.max(.03, b.v / 100), bondColor(b), { h: '.58rem' }));
const FAITH = v => (v >= 60 ? '#6f9f63' : v >= 35 ? '#b08c4a' : '#c43d2b');
export const faithBar = (f, { name = true, mine = false } = {}) => h('span.rp-bond', { tip: mine ? '<b>우리의 신의</b> 다른 군주들이 우리의 약속을 얼마나 믿는지. 동맹을 지키면 오르고, 약속을 어기면 크게 내려감' : '<b>신의</b> 이 군주의 약속을 얼마나 믿을 수 있는지', style: { '--bc': FAITH(f.v) } }, name ? h('span.k', mine ? '우리의 신의' : '신의') : null, h('b', f.word), bar(Math.max(.03, f.v / 100), FAITH(f.v), { h: '.58rem' }));
const POWER = { '훨씬 강함': 'p4', 강함: 'p3', 비슷함: 'p2', 약함: 'p1', '훨씬 약함': 'p0' };
export const strength = l => h('span.rp-pow.' + (POWER[l.strong] || 'p2'), { tip: '성과 병사와 장수를 우리와 견준 힘' }, l.strong);
export function payLine(l, { short = false } = {}) { if (!l.pay) return null; const us = l.pay.by === 'us', n = short && (l.pay.gold ? comma(l.pay.gold) : /금\s*([\d,]+)/.exec(l.pay.text)?.[1]); return h('p.rp-pay' + (us ? '.out' : '.in'), { tip: `${short ? l.pay.text + '. ' : ''}1월마다 저절로 ${us ? '나감' : '들어옴'}` }, mic('gold'), n ? `해마다 금 ${n} ${us ? '바침' : '받음'}` : l.pay.text); }
export const envoyText = e => `${josa(OFFICER[e.officer]?.name || '사신', '이/가')} ${e.stage === 'go' ? `가는 중, ${e.days}일 뒤 닿음` : `돌아오는 중, ${e.days}일 남음`}`;
export const envoyLine = l => (l.envoy ? h('p.rp-env' + (l.envoy.stage === 'go' ? '.go' : ''), { tip: envoyText(l.envoy) }, rmark('staff'), `사신 ${l.envoy.days}일 뒤 ${l.envoy.stage === 'go' ? '닿음' : '돌아옴'}`) : null);
// 동맹이 석 달 안에 끝남(또는 누가 그만두겠다고 알림)
export const ending = l => l.state?.k === 'pact' && !!(l.state.soon || l.state.ending != null);

// ── 지도 띠의 '외교' 패(mapbar.js가 장수첩 옆에 건다) ────────────
// 곧 끝나는 동맹이나 기다리는 사신이 생기면 숨 쉬듯 빛나고, 한 번 열어 본 뒤에는 작은 표시만 남는다. 지도는 전투 뒤에 새로 만들어지므로 본 것은 판(world)마다 여기에 적어 둔다
const SEEN = new WeakMap();
export function envoyTag(w, openTop) {
  if (typeof w?.lords !== 'function') return null; if (!SEEN.has(w)) SEEN.set(w, new Set()); const seen = SEEN.get(w), keyOf = l => l.f + l.state.text + (l.state.ending ?? ''); let due = [], plea = null, day = null;
  const sign = h('em', { 'aria-hidden': 'true' }), names = () => due.slice(0, 3).map(l => l.name).join(', ') + (due.length > 3 ? ` 외 ${due.length - 3}` : '');
  const el = h('button.wm-tag.rp-tag', { type: 'button', 'aria-label': '외교', 'data-feel': 'open', tip: () => `<b>외교</b> 다른 군주들과의 사이를 보고 사신 보내기${plea ? '<br>대답을 기다리는 사신 있음' : ''}${due.length ? `<br>곧 끝나는 동맹: ${names()}` : ''}`, onclick: () => open() }, h('i', { 'aria-hidden': 'true' }), h('span', '외교'), h('kbd', 'G'), sign);
  // 날마다 불리므로 군주들은 닷새에 한 번만 읽는다. 같은 날에 또 불리면(창을 닫거나 무엇을 시킨 뒤) 바로 읽는다
  function see() {
    const d = w.s.day; plea = w.plea?.() || null; if (day === null || d === day || d % 5 === 0) due = w.lords().filter(ending); day = d; const mark = plea ? 'staff' : due.length ? 'split' : '';
    el.classList.toggle('call', !!plea || due.some(l => !seen.has(keyOf(l)))); if ((sign.dataset.m || '') !== mark) { sign.dataset.m = mark; sign.replaceChildren(...(mark ? [rmark(mark)] : [])); }
  }
  // 고른 성의 군주가 있으면 그 군주부터, 없으면 급한 군주부터
  function open(f) { see(); const first = f && f !== w.s.player && w.lords().some(l => l.f === f) ? f : plea?.f || due[0]?.f; for (const l of due) seen.add(keyOf(l)); return openTop('lords', first ? { f: first } : {}); }
  return { el, see, open };
}
