// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 출진과 이동. 지도 위에 크게 펼치는 창: 왼쪽 떠나는 곳과 갈 곳, 가운데 장수와 저마다 이끌 병사, 오른쪽 맞설 적과 알아 둘 일, 아래 결정 단추.
//   openMarch(지도 el, api, { from, to, mode: 'attack'|'move' (to를 뺐을 때 먼저 볼 쪽), meet: 마주 나갈 적 군대 id, prey: 쫓아갈 물러나는 적 군대 id, pick: 미리 고른 장수, troops 그들이 이끌 병사 수, men: { 장수: 병사 }, hand: [손으로 정한 장수], fill, gold, past: 지도에서 가리킨 곳. to는 그리로 가는 길의 첫 남의 성 })
//     → { el, done: Promise<{ army } | { again } | null>, close() }     again: 지도에서 갈 곳을 다시 고르려고 접은 것. 그대로 다시 넘기면 고른 장수와 병사가 살아 있다
//   갈 곳은 길이 닿는 모든 성이다. 남의 성이면 치러 가고(다섯 자리), 우리 성이면 옮겨 간다(몇 명이든 줄로).
//   병사는 장수마다 막대나 숫자로 정한다. 손대지 않은 장수끼리는 남은 예비병을 저절로 나누고, 손댄 장수의 수는 그대로 둔다.
import { h, button, win, josa, comma, seal, phrase, hush, han, hj, feel } from './kit.js';
import { glyph, ico, cityPic } from './worldink.js';
import { mic } from './mapicons.js';
import { scope, isTop, arrows, enter, below, man, vigor, vigorTip, troopTip, nameOf, men, gold, about, nb, names, dateText, label, strip, flagOf, FACTIONS, CASTLE, ROADS, OFFICER, TROOP, SKILLS } from './worldparts.js';
import { lookOf } from '../data/world.js';
import { gateLeft } from '../world/lines.js';
import * as R from './worldread.js';

const STEP = 5;                                  // 막대 한 칸의 병사. 장수의 한도도 늘 다섯의 곱이다
export function openMarch(host, api, o) {
  const w = api.world, sc = scope(), from = o.from, me = w.s.player, c = w.s.castles[from], foeArmy = o.meet || o.prey ? w.s.armies.find(a => a.id === (o.meet || o.prey)) : null, hunt = o.prey ? R.chaseTo(w, { from, prey: o.prey }) : null;      // hunt: 물러나는 적을 따라잡는 길
  let ok; const done = new Promise(r => { ok = r; }), goals = foeArmy ? [] : R.goalsFrom(w, from), GO = Object.fromEntries(goals.map(g => [g.id, g]));
  const ask = o.to && !GO[o.to] && !foeArmy ? R.routeTo(w, { from, to: o.to }).path.at(-1) : o.to; let to = foeArmy ? hunt?.meet?.b || foeArmy.from : GO[ask] ? ask : (goals.find(g => g.kind === (o.mode || 'attack')) || goals[0])?.id; const first = to;
  const moving = () => GO[to]?.kind === 'move', VG = Object.fromEntries(R.here(w, from).map(id => [id, R.vigorOf(w, id)]));
  // 지친 장수는 치러 나설 수 없다(옮기는 것은 된다). 나설 수 있는 사람을 앞에 둔다
  const can = id => moving() || VG[id].ready || !!hunt?.who?.includes(id), all = R.here(w, from).sort((a, b) => VG[b].ready - VG[a].ready), rested = id => `${nameOf(id)}, 지침. ${VG[id].days}일 뒤 출진 가능`;
  const born = performance.now(); let poor = false;      // poor: 이대로 싸우면 많이 불리하다(쉬움에서만 안다)
  const end = v => { if (sc.dead) return; sc.end(); el.classList.add('out'); setTimeout(() => el.remove(), 220); ok(v || null); };

  // ── 병사 나누기 ── give 저마다의 병사, hand 손으로 정한 장수, fill 나머지를 채우는 방법: even 고르게, full 앞에서부터 가득, none 비워 둔다
  let pick = [], give = {}, hand = new Set(), fill = o.fill || 'even', purse = Math.min(o.gold || 0, c.gold);
  const lim = id => R.menCap(w, id), tot = L => L.reduce((n, id) => n + (give[id] || 0), 0), load = () => tot(pick), party = () => Object.fromEntries(pick.map(id => [id, give[id] || 0]));
  // 앞에서부터 한도까지 채운다. 치러 나설 때는 뒤에 올 장수마다 열 명씩 남겨 둔다(모두에게 돌아갈 만큼 있을 때). 가득 채웠는데 마지막 장수가 모자라 떠나지 못하는 일이 없게
  const brim = (ids, left) => { const keep = !moving() && left >= R.MEN_MIN * ids.length ? R.MEN_MIN : 0, out = {}; ids.forEach((id, i) => { out[id] = Math.min(lim(id), Math.max(0, left - keep * (ids.length - 1 - i))); left -= out[id]; }); return out; };
  function share() {
    let left = c.troops - tot(pick.filter(id => hand.has(id))), open = pick.filter(id => !hand.has(id)); for (const id of open) give[id] = 0; if (fill === 'none') return;
    if (fill === 'full') { Object.assign(give, brim(open, left)); return; }
    while (open.length && left >= STEP) { const each = Math.max(STEP, Math.floor(left / open.length / STEP) * STEP); for (const id of open) { const k = Math.min(each, lim(id) - give[id], Math.floor(left / STEP) * STEP); give[id] += k; left -= k; } open = open.filter(id => give[id] < lim(id)); }
  }
  // 부르는 쪽이 골라 준 군대로 맞춘다. 저마다의 수가 없으면 천하의 셈(센 장수부터)을 따른다
  function take(ids, n, each) { pick = ids.filter(id => all.includes(id) && can(id)).slice(0, moving() ? 99 : R.PARTY); hand = new Set(); give = {}; if (each) { give = Object.fromEntries(pick.map(id => [id, Math.min(each[id] || 0, lim(id))])); hand = new Set((o.hand || pick).filter(id => pick.includes(id))); } else if (n != null && pick.length) { give = foeArmy ? brim(pick, n) : { ...w.marchView({ from, to, officers: pick, troops: n }).men }; hand = new Set(pick); } share(); }
  // 한 장수를 가득 채우는 단추: 손대지 않은 다른 장수에게도 열 명씩은 남긴다. 이미 가진 것을 줄이지는 않는다
  const roof = id => { const rest = pick.filter(x => x !== id), n = c.troops - tot(rest.filter(x => hand.has(x))) - R.MEN_MIN * rest.filter(x => !hand.has(x)).length; return moving() || n < R.MEN_MIN ? lim(id) : Math.max(give[id] || 0, Math.min(lim(id), n)); };
  // 한 장수의 병사를 정한다. 손으로 정한 다른 장수의 몫은 건드리지 않고, 모자라면 손대지 않은 장수에게서 덜어 온다
  function put(id, n) { const had = pick.includes(id); if (!had && !join(id)) return draw(); const most = Math.min(lim(id), c.troops - tot(pick.filter(x => x !== id && hand.has(x)))); if (n > most && most < lim(id)) lack(); hand.add(id); give[id] = Math.max(0, Math.min(Math.round(n) || 0, most)); share(); draw(had); }
  let lackT = 0; const lack = () => { const t = performance.now(); if (t - lackT < 700) return; lackT = t; feel.deny(tank, '예비병이 더 없음. 다른 장수의 병사를 먼저 줄여야 함'); };
  function join(id) { if (!can(id)) return false; if (!moving() && pick.length >= R.PARTY) { feel.deny(cells[id]?.cell || seats, `한 군대는 장수 ${R.PARTY}명까지. 먼저 한 명을 빼야 함`); return false; } pick.push(id); hand.delete(id); return true; }

  // ── 뼈대 ──
  const many = all.length > 8, seats = h('div.mr-seats', { 'data-clear': true }), CW = many ? '5.5rem' : all.length > 6 ? '5.9rem' : '7rem', pool = h('div.mr-pool.scroll' + (all.length > 10 ? '.lot' : ''), { style: { '--cw': CW } }), lines = h('div.mr-lines.scroll'), rows = h('div.mr-ways.scroll', { role: 'radiogroup', 'aria-label': '갈 곳' }), goal = h('div.mr-goal'), look = h('div.mr-look', { 'data-clear': true }), more = h('div.mr-look.more'), sum = h('p.mr-sum');
  const goBtn = button('출진하기', go, { kind: 'main', big: true, key: 'Enter', han: '戰', feel: 'grand' }), goBox = h('span', goBtn), stopBtn = button('그만두기', () => end(), { key: 'Escape', feel: 'cancel' }); goBtn._why = () => why();
  // 추천은 쉬움에서만. 아무도 고르지 않았을 때는 이것이 으뜸 단추다
  const advBtn = R.advice(w) ? button('추천대로', () => advise(), { key: 'KeyR', slim: true, feel: 'confirm', off: !all.length || !to, tip: '형편에 맞는 장수와 병사를 골라 줌. 성을 지킬 사람은 남김' }) : null; if (advBtn) { advBtn._why = () => (!all.length ? '성에 남은 장수 없음' : why()); advBtn.dataset.maybe = ''; }
  const deal = (t, how, tip, f) => button(t, () => { if (!pick.length) return feel.deny(tank, '장수부터 선택'); hand = new Set(); fill = how; share(); draw(true); pulse(); }, { slim: true, kind: 'ghost', feel: f, tip }), pulse = () => { for (const d of dials) if (pick.includes(d.id)) d.beat(); };
  const segs = h('div.segs'), left_ = h('b'), tank = h('div.mr-tank', h('p', mic('men'), h('span', '예비병', h('b', men(c.troops)))), segs, h('p.rest', h('span', `${R.isGate(from) ? '관문' : '성'}에 남음`, left_)), deal('가득', 'full', () => '맨 앞 장수부터 저마다의 한도까지 채움' + (moving() ? '' : `. 뒤의 장수에게도 ${R.MEN_MIN}명씩은 남김`), 'step'), deal('고르게', 'even', '모두에게 같은 수로 나눔', 'step'), deal('비우기', 'none', '모든 장수의 병사를 0명으로', 'unpick'));
  const coin = h('input.range', { type: 'range', min: 0, max: Math.max(1, c.gold), step: 10, value: purse, 'aria-label': '함께 보낼 금', oninput: () => { purse = Math.min(c.gold, +coin.value); draw(true); } }), nCoin = h('b'), stay = h('small'), trip = h('p.mr-trip');
  const mapBtn = foeArmy ? null : button('지도에서 고르기', () => end({ again: { from, pick: [...pick], men: party(), hand: [...hand], fill, gold: purse } }), { slim: true, key: 'KeyM', feel: 'open', tip: '고른 장수와 병사는 그대로 두고 지도에서 갈 성을 고름' });
  const left = h('section.l', h('div.mr-from', cityPic(from), h('div', h('small', '떠나는 곳'), h('b', CASTLE[from].name), stay)), trip, goal, foeArmy ? null : h('div.mr-bar', label('갈 곳'), mapBtn), rows), who = h('div.mr-bar'), mid = h('section.c'), right = h('section.r', look, more);
  const box = win(hunt ? '물러나는 적 쫓기' : foeArmy ? '마중 나가기' : '출진 준비', { han: hunt ? '追擊' : foeArmy ? '迎擊' : '出陣', cls: 'mr-win', veil: false, label: `${CASTLE[from].name}에서 출진`, onclose: () => end() }, left, mid, right, h('footer', sum, stopBtn, goBox)), el = h('div.w-march', { onmousedown: e => { if (e.target === el) { feel.say('ui-close'); end(); } } }, box);
  hush(); host.append(el);
  // 창이 떠 있는 동안 아래의 지도는 잠재운다(Tab이 새지 않게). 창도 처음 0.4초는 받지 않는다: 지도의 단추를 빠르게 두 번 눌러도 보기도 전에 군대가 떠나거나 창이 닫히지 않게
  const low = [...host.children].filter(x => x !== el && !x.inert); for (const x of low) x.inert = true; el.inert = true; sc.add(() => { for (const x of low) x.inert = false; });

  const bare = () => R.isGate(from) || R.isGate(to), coins = () => (bare() ? 0 : purse);      // 관문에는 금을 두지 않는다
  const open_ = h('div', { style: { display: 'contents' } });      // 옮기기: 모두 떠나 문이 비면 알려 주는 자리
  const thin = () => (moving() ? [] : pick.filter(id => (give[id] || 0) < R.MEN_MIN));
  const why = () => (!to ? '길이 닿는 성 없음' : !all.length ? '성에 남은 장수 없음' : !moving() && !all.some(can) ? w.canMarch(from, to).why || '지금 나설 수 있는 장수 없음' : !pick.length ? (moving() ? '보낼 장수 선택' : '떠날 장수 선택') : thin().length ? `${names(thin())}의 병사 부족. 장수마다 ${R.MEN_MIN}명 이상 필요` : hunt && !hunt.ok ? hunt.why || '따라잡지 못함' : !foeArmy && !GO[to].ok ? GO[to].why : '');
  function toggle(id) { if (!can(id)) return; const i = pick.indexOf(id); if (i >= 0) { pick.splice(i, 1); delete give[id]; hand.delete(id); } else if (!join(id)) return; share(); draw(); if (i < 0 && !moving()) feel.hit(seats.children[pick.length - 1], 'pick', { sound: false }); }
  function advise() {
    let r = null; if (moving()) { const a = R.adviseMove(w, from, to); r = { officers: a, troops: a.troops, reason: a.reason }; } else if (hunt) r = R.adviseChase(w, all.filter(can), from, foeArmy); else if (foeArmy) r = w.answers({ to: from, from: foeArmy.from, day1: foeArmy.day1, army: foeArmy.id }).find(x => x.kind === 'meet') || null; else r = w.suggestMarch(from, to);
    if (!r?.officers?.length) { feel.deny(advBtn, r?.reason || '지금은 보낼 만한 군대 없음. 성을 지키는 편이 나음'); return; } take(r.officers, r.troops); draw(); [...(moving() ? pick.map(id => rowsOf[id].e) : seats.children)].slice(0, pick.length).forEach((e, i) => e.animate?.([{ opacity: 0, translate: '0 .8rem' }, { opacity: 1, translate: '0 0' }], { duration: 220, delay: i * 45, easing: 'cubic-bezier(.2,.8,.25,1)', fill: 'backwards' })); goBtn.focus({ preventScroll: true });
  }

  // ── 병사를 정하는 칸 ── 숫자는 눌러서 적고, 막대는 끌고, 휠은 다섯 명씩. 100명을 넘으면 그 위는 말을 타므로 막대의 빛깔이 바뀐다
  const dials = []; function dial(id) {
    const L = lim(id), num = h('input.mr-num', { type: 'text', inputmode: 'numeric', maxlength: 3, autocomplete: 'off', 'aria-label': `${nameOf(id)}의 병사 수`, onfocus: () => num.select(), oninput: () => { const t = num.value.replace(/\D/g, ''); if (t !== num.value) num.value = t; if (t !== '') put(id, +t); }, onblur: () => { num.value = String(give[id] || 0); } });
    const range = h('input.range', { type: 'range', min: 0, max: L, step: STEP, 'aria-label': `${nameOf(id)}에게 줄 병사`, oninput: () => put(id, +range.value) }), kinds = h('small.kinds'), full = h('button.mr-max', { type: 'button', 'data-feel': 'step', tip: `한도 ${L}명까지 가득`, onclick: () => { put(id, roof(id)); d.beat(); } }, `/ ${L}`);
    const e = h('div.mr-dial', { style: { '--m': L > R.FOOT ? R.FOOT / L : 2 }, onwheel: x => { x.preventDefault(); x.stopPropagation(); const n = (give[id] || 0) + (x.deltaY < 0 ? STEP : -STEP); if (n < 0 || n > L || !can(id)) return; feel.say('ui-step'); put(id, n); } }, h('p', num, full), h('div.tr_', range), kinds), d = { id, e, num, range, beat() { num.animate?.([{ color: '#fffbe6', scale: 1.16 }, { scale: 1 }], { duration: 220, easing: 'ease-out' }); }, sync() { const on = pick.includes(id), n = on ? give[id] || 0 : 0; if (document.activeElement !== num || +num.value !== n) num.value = String(n); range.value = n; range.style.setProperty('--v', n / L); range.style.setProperty('--s', n > R.FOOT ? R.FOOT / n : 1); num.disabled = range.disabled = full.disabled = !can(id); e.classList.toggle('low', on && !moving() && n < R.MEN_MIN); kinds.textContent = !on ? '' : !n ? '병사 없이' : R.riders(n) ? `말 탄 병사 ${R.riders(n)}명` : '모두 걸어서 싸움'; } }; dials.push(d); return d;
  }

  // 치러 갈 때의 머무는 장수, 옮겨 갈 때의 줄
  const cells = {}, rowsOf = {}, cards = {}; for (const id of all) {
    const v = w.s.officers[id], num = h('span.w-num'), fit = VG[id].ready, cell = h('button.mr-cell' + (fit ? '' : '.off'), { type: 'button', 'aria-pressed': 'false', 'aria-disabled': fit ? null : 'true', 'data-mark': 'none', 'data-id': id, 'data-maybe': true, 'data-why': fit ? null : rested(id), tip: () => R.personTip(w, id), onclick: () => toggle(id) }, man(id, { w: CW, f: v.f, seals: R.seals(w, id, true), troop: R.troopOf(w, id), vigor: VG[id] }), num, h('span.sub', fit ? [h('b', `레벨 ${v.lv}`), h('b.cap', `${lim(id)}명까지`)] : h('b.rest', `${VG[id].days}일 뒤`)));
    cells[id] = { cell, num }; pool.append(cell);
    const d = dial(id), b = h('button.who', { type: 'button', 'aria-pressed': 'false', 'data-mark': 'none', 'data-maybe': true, tip: () => R.personTip(w, id), onclick: () => toggle(id) }, h('i.box', glyph('check')), man(id, { w: '4.3rem', name: false, f: v.f, vigor: VG[id] }), h('span', h('b', nameOf(id)), h('small', `레벨 ${v.lv} · ${TROOP[R.troopOf(w, id)].short}`), VG[id].ready ? null : h('small.rest', `지침, ${VG[id].days}일 뒤 회복`)));
    rowsOf[id] = { e: h('div.mr-line', { 'data-id': id }, b, d.e), b }; lines.append(rowsOf[id].e);
  }
  if (!all.length) { pool.append(h('p.w-empty', '성에 남은 장수 없음')); lines.append(h('p.w-empty', '성에 남은 장수 없음')); }
  // 앞줄 한 자리. 한 번 만든 카드는 다시 쓴다(막대를 끄는 동안 바뀌지 않게)
  const card = id => cards[id] ||= (() => {
    const O = OFFICER[id], v = R.stats(w, id), sk = SKILLS[w.officer(id).skills.filter(x => x.open).at(-1)?.id || O.skills[0]], vg = VG[id], kind = R.troopOf(w, id), T = TROOP[kind], d = dial(id), tab = h('span.tab_');
    return { tab, e: h('div.mr-seat', { 'data-id': id }, h('button.who', { type: 'button', 'data-feel': 'unpick', 'aria-label': `${nameOf(id)} 빼기`, tip: () => R.personTip(w, id) + '<br>누르면 군대에서 뺌', onclick: () => toggle(id) }, man(id, { w: '10rem', name: false, f: me, seals: R.seals(w, id) }), tab, h('span.x', { 'aria-hidden': 'true' }), h('div.nm', h('b', O.name), h('span', `통솔 ${v.lead}`))),
      sk ? h('span.sk', { tip: `<b>${sk.name}</b><br>${sk.desc}` }, ico('skill-' + (w.officer(id).skills.filter(x => x.open).at(-1)?.id || O.skills[0]), '2.3rem', 'star')) : null,
      h('div.tr', { tip: troopTip(id, kind), style: { gridTemplateColumns: '2rem 1fr', gap: '.25rem', paddingLeft: '.1rem' } }, ico('troop-' + kind, '2rem'), h('p', h('b', T.short), vg.k < R.WORN ? h('small.worn', '지쳐서 약함') : h('small', kind === 'bow' ? '멀리서 강함' : `${TROOP[T.beats.at(-1)].short}에 강함`))),
      h('div.vg', { tip: () => vigorTip(vg) }, h('small', '체력'), vigor(vg, { tip: false }), h('small', `${Math.max(1, Math.round(vg.k * 100))}%`)), d.e) };
  })();
  const blank = i => h('div.mr-seat.empty', h('div', h('i', { 'aria-hidden': 'true' }), h('span', i ? `${i + 1}번째` : '이끌 장수')));
  const some = (id, n) => (n > 0 || !R.isGate(id) ? about(n) : '없음');      // 어림한 병사. 관문은 정말로 비어 있을 때가 많다
  const wayRow = g => { const f = w.s.castles[g.id].f, n = w.s.castles[g.id].troops, by = g.path.slice(1, -1); return h('button.mr-way', { type: 'button', role: 'radio', 'data-id': g.id, style: { '--fc': lookOf(f).color }, tip: by.length ? `${names_(by)}${josa(CASTLE[by.at(-1)].name, '을/를').slice(-1)} 지나는 길` : null, onclick: () => { if (to === g.id) return; to = g.id; if (!moving()) { const keep = pick.filter(can).slice(0, R.PARTY); for (const id of pick) if (!keep.includes(id)) { delete give[id]; hand.delete(id); } pick = keep; } share(); draw(); feel.hit(goal, 'tab', { sound: false }); } }, h('b', CASTLE[g.id].name), h('span', R.whose(w, g.id)), h('span.n', g.kind === 'move' ? men(n) : some(g.id, n)), h('em', `${g.days}일`)); }, names_ = L => L.map(x => CASTLE[x].name).join(', ');
  const kinds = [['공격', 'attack'], ['이동', 'move']]; if (to && moving()) kinds.reverse();          // 처음 고른 것과 같은 갈래를 위에 둔다
  for (const [t, k] of kinds) { const L = goals.filter(g => g.kind === k); if (L.length) rows.append(h('p.mr-head.' + k, { role: 'presentation' }, mic(k === 'attack' ? 'swords' : 'swap'), t, h('small', `${L.length}곳`)), ...L.map(wayRow)); }

  let shape = null; function frame() {
    const k = moving() ? 'move' : 'attack'; if (shape === k) return; shape = k; box.classList.toggle('moving', k === 'move'); if (!foeArmy) { box.querySelector('.plaque h2').textContent = k === 'move' ? '장수 옮기기' : '출진 준비'; box.querySelector('.plaque .han').textContent = hj(k === 'move' ? '移動' : '出陣'); }
    who.replaceChildren(label(k === 'move' ? '보낼 장수' : '머무는 장수', h('span.r.dim', k === 'move' ? '몇 명이든 함께 이동 가능' : `누르면 앞줄에 섬. 맨 앞 장수가 이끎`)), ...(advBtn ? [advBtn] : [])); mid.replaceChildren(...(k === 'move' ? [tank, who, lines] : [tank, seats, who, pool])); if (k === 'attack' && many) below(sc, pool, mid); else if (k === 'move' && all.length > 12) below(sc, lines, mid);
    [...goBtn.childNodes].find(n => n.nodeType === 3).textContent = k === 'move' ? '보내기' : hunt ? '쫓아가기' : foeArmy ? '마중 나가기' : '출진하기'; goBtn.querySelector('.ht').textContent = hj(k === 'move' ? '行' : '戰');
  }
  function draw(quick) {
    const g = GO[to], n = pick.length;
    if (!quick) {
      frame(); if (!moving()) { const had = document.activeElement; seats.replaceChildren(...Array.from({ length: R.PARTY }, (_, i) => (pick[i] ? card(pick[i]).e : blank(i)))); pick.forEach((id, i) => { const t = card(id).tab; t.classList.toggle('lead', !i); t.textContent = i ? String(i + 1) : '이끄는 장수'; }); if (had?.isConnected && had !== document.activeElement && el.contains(had)) had.focus({ preventScroll: true }); }
      for (const id of all) { const k = pick.indexOf(id), x = cells[id], y = rowsOf[id]; x.cell.classList.toggle('on', k >= 0); x.cell.setAttribute('aria-pressed', k >= 0); x.num.replaceChildren(k < 0 ? '' : String(k + 1)); y.e.classList.toggle('on', k >= 0); y.b.setAttribute('aria-pressed', k >= 0); }
      for (const b of rows.querySelectorAll('.mr-way')) { const on = b.dataset.id === to; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); if (on) b.scrollIntoView({ block: 'nearest' }); }
      goal.replaceChildren(...(to ? target(g) : [h('p.w-empty', why())])); trip.replaceChildren(...(to ? arrow(g) : [])); coin.disabled = !n;
    }
    for (const d of dials) d.sync(); const L = load(), rest = c.troops - L; left_.textContent = men(rest); segs.replaceChildren(...pick.filter(id => give[id]).map(id => h('i', { style: { flexGrow: give[id] }, tip: `<b>${nameOf(id)}</b> ${R.splitText(id, give[id], w)}` })), h('i.rest', { style: { flexGrow: Math.max(.001, rest) } }));
    stay.textContent = `남는 장수 ${all.length - n}명`; nCoin.textContent = gold(n ? coins() : 0); coin.style.setProperty('--v', n ? purse / Math.max(1, c.gold) : 0);
    advBtn?.classList.toggle('main', !n && !advBtn.disabled); outlook(g); const x = why(); goBtn.disabled = !!x; goBtn.dataset.feel = asks().length ? 'open' : 'grand'; sum.classList.toggle('why', !!x); sum.replaceChildren(...(x ? [x] : sentence(g)));
  }
  const when = g => (hunt ? w.s.day + hunt.days : foeArmy ? R.meetDay(w, foeArmy) : w.s.day + g.days), arrow = g => { const at = when(g); return [h('i', { 'aria-hidden': 'true' }), foeArmy ? `${at - w.s.day}일쯤 뒤 · ${dateText(at, w.s.day)}쯤 ${hunt ? '따라잡음' : '만남'}` : `${g.days}일 · ${dateText(at, w.s.day)} 도착`, g?.path.length > 2 ? h('small', g.path.slice(1).map((x, i) => `${CASTLE[x].name} ${g.legs[i]}일`).join(' → ')) : null, o.past && to === first ? h('small.past', `${CASTLE[o.past].name} 가는 길의 첫 성`) : null].filter(Boolean); };
  // 갈 곳을 보여 주는 큰 칸. 치러 갈 때는 마지막 길의 땅(적이 나와 막아서면 여기서 싸운다)도 함께
  function target(g) {
    const id = foeArmy ? foeArmy.from : to, f = foeArmy ? foeArmy.f : w.s.castles[id].f, F = FACTIONS[f], v = w.s.castles[id], road = hunt?.meet ? ROADS.findIndex(r => r.a === hunt.meet.x && r.b === hunt.meet.b || r.b === hunt.meet.x && r.a === hunt.meet.b) : foeArmy ? foeArmy.road : g.roads.at(-1), mv = moving(), tie = g?.tie, n = R.here(w, id).length;
    const face = foeArmy ? h('div.who', man(foeArmy.officers[0], { w: '7.4rem', name: false, f })) : cityPic(id), HOW = hunt ? '이 땅에서 따라잡아 싸움. 싸움이 끝나면 성으로 돌아옴' : foeArmy ? '가운데 땅에서 싸움이 시작됨. 싸움이 끝나면 성으로 돌아옴' : '적이 막아서면 이 땅에서, 성에 닿으면 성문부터 싸움';
    return [h('div.mr-pic' + (foeArmy ? '.host' : ''), { style: { '--fc': lookOf(f).color } }, face, h('span.own', flagOf(f), foeArmy ? F.name : R.whose(w, id)), h('h3', foeArmy ? `${nameOf(foeArmy.officers[0])}의 군대` : CASTLE[id].name, !foeArmy && CASTLE[id].han ? han(CASTLE[id].han) : null), h('p', mic('men'), h('b', foeArmy ? about(foeArmy.troops) : mv ? men(v.troops) : some(id, v.troops)), mic('flag'), h('b', !foeArmy && R.townOf(w, id) ? '장수 없음' : `장수 ${foeArmy ? foeArmy.officers.length : n}명`))),
      tie ? h('p.tie', mic('cup'), h('span', phrase(tie.text))) : null, mv ? h('p.rd', `${[...new Set(g.roads.map(r => ROADS[r].name))].join(', ')} 지남`) : h('div.rd', { tip: `<b>${ROADS[road].name}</b><br>${HOW}` }, h('p', h('span', hunt ? '따라잡는 길' : g?.path.length > 2 ? '마지막 길' : '지나는 길'), h('b', ROADS[road].name)), strip(R.roadZones(road, hunt?.meet ? hunt.meet.x : foeArmy ? from : g.path.at(-2)), { sides: ['우리', '적'] }))].filter(Boolean);
  }
  const book = async id => { await api.openTop('book', { id }); if (!sc.dead) (goBtn.disabled && advBtn ? advBtn : goBtn).focus({ preventScroll: true }); };
  // 저쪽 장수들의 얼굴: 이름과 은혜·원한 도장이 함께 보인다. 넷씩 두 줄까지, 더 많으면 나머지는 수로
  const faces = (L, f, more_) => { const n = L.length > 8 ? 7 : 8; return [...L.slice(0, n).map(id => { const e = man(id, { w: '5.7rem', f, seals: R.seals(w, id, true), troop: R.troopOf(w, id), vigor: R.vigorOf(w, id), tip: () => R.personTip(w, id) + more_, onclick: book }); e.dataset.feel = 'open'; return e; }), L.length > n ? h('span.dim', { tip: `<b>${names(L.slice(n), 20)}</b>` }, `외 ${L.length - n}명`) : null]; };
  let lookKey = null; function outlook(g) {
    poor = false; if (!to) { look.replaceChildren(); more.replaceChildren(); return; } const L = load();
    if (moving()) { const v = w.s.castles[to], l = R.here(w, to), key = 'move' + to; if (lookKey !== key) { lookKey = key; look.replaceChildren(label(`${CASTLE[to].name}에 있는 장수`, h('span.r.dim', l.length ? `${l.length}명` : '')), l.length ? h('div.mr-foes', faces(l, me, '')) : h('p.w-empty', '지키는 장수 없음')); more.replaceChildren(h('div.mr-two', h('p', h('span', '예비병'), after_), bare() ? null : h('p', h('span', '금'), afterGold)), ...(bare() ? [] : [h('div.mr-load', mic('gold'), h('div', h('p', h('span', '함께 보낼 금'), nCoin, h('small', `성에 있는 금 ${gold(c.gold)}`)), coin))]), open_); }
      const left = R.isGate(from) && pick.length === all.length; if (!left !== !open_.firstChild) open_.replaceChildren(...(left ? [label('알아 둘 일'), h('ul.mr-facts', h('li.fact', h('i', { 'aria-hidden': 'true' }), h('span', nb(gateLeft(from)))))] : []));
      after_.replaceChildren(comma(v.troops), L ? h('em', ` → ${comma(v.troops + L)}`) : ''); const p = pick.length ? coins() : 0; afterGold.replaceChildren(comma(v.gold), p ? h('em', ` → ${comma(v.gold + p)}`) : ''); return; }
    lookKey = null; const f = foeArmy ? foeArmy.f : w.s.castles[to].f, F = FACTIONS[f], foes = foeArmy ? foeArmy.officers : R.here(w, to), town = foeArmy ? 0 : R.townOf(w, to), none = !foes.length && !town, E = foeArmy ? foeArmy.troops : w.s.castles[to].troops, v = pick.length ? (foeArmy ? R.fieldView(w, pick, party(), foeArmy) : w.marchView({ from, to, officers: pick, men: party() })) : null, notes = [], tells = v?.level != null;
    if (v) { for (const t of v.notes || []) if (t !== v.tie?.text && !/지키는 장수 없음|병사 부족|주인 없는 성/.test(t)) notes.push({ kind: /은혜/.test(t) ? 'favor' : /벼[르름]|원한/.test(t) ? 'grudge' : /남지 않음|약해짐|오는 중/.test(t) ? 'care' : '', text: t }); if (foeArmy) notes.push(...R.warnings(w, pick, foes).filter(x => x.kind !== 'fav')); notes.push(...R.warnings(w, pick, []).filter(x => x.kind === 'fav').slice(0, 1)); }
    // 떠나면 우리 성이 어떻게 되는지가 가장 급하다: 비는 성, 약해지는 성, 그 밖의 일 차례로 적는다
    const heavy = x => (/지킬 장수가 남지/.test(x.text) ? 3 : /약해짐/.test(x.text) ? 2 : x.kind === 'care' ? 1 : 0); notes.sort((a, b) => heavy(b) - heavy(a));
    look.replaceChildren(h('div.mr-odds' + (R.advice(w) ? '' : '.plain'), { 'data-level': tells && !none ? v.level : '' }, ...(none ? [h('small', '지키는 장수가 보이지 않음'), h('b.word', !foeArmy && R.isGate(to) ? '빈 관문' : '빈 성')] : R.advice(w) ? [h('small', v ? '이대로 싸우면' : '장수를 고르면 알려 줌'), h('b.word', tells ? v.text.replace(/\.$/, '') : '?'), h('div.mr-gauge', h('i', { style: { '--at': tells ? Math.max(.04, Math.min(.96, v.p ?? .1 + v.level * .2)) : .5 } }))] : []),
      h('div.mr-vs', { style: { '--a': Math.max(4, L), '--b': Math.max(4, E), '--fc': lookOf(f).color, '--me': FACTIONS[me].color } }, h('p', h('span', '우리', h('b', men(L)), h('small', `장수 ${pick.length}명`)), h('span', town ? '성 사람' : '적', h('b', some(to, E)), h('small', town ? '장수 없음' : `장수 ${foes.length}명`))), h('div', h('i'), h('i')))));
    more.replaceChildren(...[label(hunt ? '물러나는 적' : foeArmy ? '오고 있는 적' : town ? '지키는 사람' : '기다리는 적', h('span.r.dim', foes.length ? `${foes.length}명` : '')), none ? h('p.w-empty', '싸우지 않고 얻을 수 있음') : town ? h('p.w-empty', '장수 없이 성 사람들이 지킴') : h('div.mr-foes', faces(foes, f, '<br>누르면 장수첩이 열림')), notes.length ? label('알아 둘 일') : null, notes.length ? h('ul.mr-facts', notes.slice(0, 4).map(x => h('li.' + (x.kind || 'fact'), ['favor', 'grudge', 'fav'].includes(x.kind) ? seal(x.kind) : h('i', { 'aria-hidden': 'true' }), h('span', nb(x.text))))) : null].filter(Boolean)); poor = !none && v?.level === 0;
    // 다 적을 자리가 없으면 덜 급한 것부터 뺀다. 글이 반쯤 잘려 보이지 않게
    const slip = more.querySelector('.mr-facts'); while (slip && slip.children.length > 1 && slip.getBoundingClientRect().bottom > more.getBoundingClientRect().bottom + 1) slip.lastElementChild.remove();
  }
  const after_ = h('b'), afterGold = h('b');
  const sentence = g => { const d = dateText(when(g), w.s.day), L = load(); return [h('b', names(pick, 3)), ` · 병사 ${men(L)}${moving() && coins() ? ` · 금 ${gold(coins())}` : ''} · ${hunt ? `${d}쯤 따라잡음` : foeArmy ? `${d}쯤 길에서 만남` : `${d} ${CASTLE[to].name} 도착`}`]; };

  // 떠나기 전에 한 번 더 물을 일들: 싸우지 않기로 한 군주의 성, 비는 성, 많이 불리한 싸움(쉬움에서만). 여럿이어도 창은 하나다
  const asks = () => {
    const L = [], tie = !foeArmy && !moving() ? GO[to]?.tie : null; if (tie) L.push({ ...R.tieAsk(tie), yes: '그래도 치러 가기', no: '다시 생각하기' });
    if (pick.length === all.length && R.threats(w).some(a => R.goalOf(a) === from && a !== foeArmy)) L.push({ title: `${CASTLE[from].name}에 지킬 장수가 남지 않음`, text: R.isGate(from) ? '적이 이 관문으로 오는 중. 지킬 장수가 없으면 싸우지 못하고 관문을 내줌.' : '적이 이 성으로 오는 중. 지킬 장수가 없으면 싸우지 못하고 성을 내줌.', yes: '그래도 떠나기', no: '다시 고르기' });
    if (poor && pick.length) L.push({ title: '이대로 싸우면 많이 불리함', text: `지면 ${foeArmy ? '' : '병사를 많이 잃고 '}우리 장수가 사로잡힐 수 있음.`, yes: '그래도 떠나기', no: '다시 고르기' }); return L;
  };
  let going = false; async function go() {
    if (why() || going) return; going = true; const Q = asks(), mv = moving(); if (Q.length && !await api.ask({ ...Q[0], text: [Q[0].text, ...Q.slice(1).map(x => `${x.title}. ${x.text}`)].join(' '), danger: true, feel: 'grand' })) { going = false; return; } if (sc.dead) return;
    const r = mv ? w.move(pick, from, to, { men: party(), gold: coins() }) : w.march(hunt ? { from, prey: o.prey, officers: pick, men: party() } : { from, to, officers: pick, men: party(), meet: !!foeArmy });
    if (!r?.ok) { going = false; feel.deny(goBtn, r?.why || '지금은 떠날 수 없음'); return; } if (!mv) await feel.stamp(box, '出'); else await sc.wait(120);
    const days = GO[to]?.days; api.toast(mv ? `${names(pick)}, ${josa(CASTLE[to].name, '으로/로')} 이동. ${days}일 걸림` : hunt ? `${nameOf(pick[0])}의 군대, 물러나는 ${nameOf(foeArmy.officers[0])}의 군대를 쫓아 출진` : foeArmy ? `${nameOf(pick[0])}의 군대, 적을 막으러 출진` : `${nameOf(pick[0])}의 군대, ${josa(CASTLE[to].name, '으로/로')} 출진. ${days}일 걸림`, 'good'); end({ army: r.army });
  }
  sc.on(window, 'keydown', e => {
    if (!isTop(host)) return; const f = document.activeElement, num = f?.classList?.contains('mr-num');      // 장수첩이 위에 펼쳐져 있으면 키는 그쪽이 받는다
    if (going) { if (/^(Escape|Enter|NumpadEnter|Space|KeyR|KeyM|Arrow)/.test(e.code)) { e.preventDefault(); e.stopPropagation(); } return; }
    if (performance.now() - born < 400) { if (/^(Escape|Enter|NumpadEnter|Space|KeyR|KeyM|Arrow|Digit|Numpad)/.test(e.code)) { e.preventDefault(); e.stopPropagation(); } return; }
    // 숫자를 적는 동안: Enter와 Esc는 그 칸을 마치고, 위아래 화살표는 다섯 명씩
    if (num) { if (/^(Enter|NumpadEnter|Escape)$/.test(e.code)) { e.preventDefault(); e.stopPropagation(); f.blur(); goBtn.focus({ preventScroll: true }); } else if (/^Arrow(Up|Down)$/.test(e.code)) { e.preventDefault(); e.stopPropagation(); const id = dials.find(d => d.num === f)?.id; if (id) { feel.say('ui-step'); put(id, (give[id] || 0) + (e.code === 'ArrowUp' ? STEP : -STEP)); } } else if (e.code !== 'Tab') e.stopPropagation(); return; }
    if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); if (e.repeat) return; feel.say('ui-cancel'); end(); } else if (e.code === 'KeyR' && !e.ctrlKey && advBtn) { e.preventDefault(); e.stopPropagation(); if (all.length && to) advBtn.click(); else if (!e.repeat) feel.deny(advBtn, advBtn._why()); } else if (e.code === 'KeyM' && !e.ctrlKey && mapBtn) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) mapBtn.click(); }
    else if (enter(e, el, () => (goBtn.disabled ? feel.deny(goBtn, why()) : goBtn.click()))) return; else if (/^Arrow/.test(e.code) && !(f?.type === 'range' && /Left|Right/.test(e.code))) { e.stopPropagation(); arrows(e, [...el.querySelectorAll('.mr-seat .who, .mr-line .who, .mr-cell, .mr-way, .btn, .range, .mr-num')]); } else if (/^(Space|Digit|Numpad)/.test(e.code)) e.stopPropagation();
  }, true);
  if (o.pick?.length) take(o.pick, o.troops, o.men); draw(); sc.later(() => { el.inert = false; (pick.length ? goBtn : all.length ? (moving() ? rowsOf[all[0]].b : cells[all[0]].cell) : stopBtn).focus({ preventScroll: true }); }, 400);
  return { el, done, close() { end(); } };
}
