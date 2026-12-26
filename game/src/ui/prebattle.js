// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 싸우기 전. 두 군대를 마주 세워 놓고 나설 차례, 장수마다 이끌 병사, 진, 군사기를 정한다. 진은 가운데 그림이나 카드에서 고르고, 진 짜기(planpage.js)에서 부대마다 고친다.
//   params { ev, setup, dark }. done({ mode:'fight'|'auto'|'leave', order:[장수 id], men:{ 장수: 병사 }|undefined(손대지 않음), plan 진(battle/plan.js), tactic, post:{ 장수: 'front'|'rear' } })  post에는 손댄 장수만 들어 있다
//   권하는 말(추천 표시, 이길 가망, 유리하고 불리한 까닭)은 '쉬움'에서만 한다(easy). 다른 난이도에서는 눈에 보이는 사실만 적는다.
import { h, button, josa, comma, sfx, seal, face, flag, han, tip, hideTip, phrase, hush, feel, ask as kitAsk } from './kit.js';
import { ico, glyph } from './worldink.js';
import { scope, isTop, typing, arrows, enter, calm, scene, man, nameOf, names, men as men_, about, cnt, label, land, menuBar, rects, fly, dragger, OFFICER, TROOP, HABIT, FACTIONS, CASTLE, TERRAIN, TACTICS } from './worldparts.js';
import { zoneOf, kindsOf, STYLES } from '../battle/plan.js';
import { menAt } from '../data/growth.js';
import { growthOf, openArts, artsBadge, menText } from './arts.js';
import * as R from './worldread.js';
import * as P from './hud-parts.js';
import { stage, hero, stat, life, act, warns, colorOf, banner } from './fightparts.js';
import { postTag, postIs, tacticPic } from './ranks.js';
import { Row, facing, kindsSay, planName, sameAs } from './plancards.js';
import { landName } from './planart.js';
import { endsOf } from './hud-zones.js';

P.css('fightparts.css'); P.css('prebattle.css'); P.css('planpage.css');

// 진짜 전투 계산. 아직 없거나 느리면 빠른 계산으로 어림한다
const pool = import('../battle/pool.js').catch(() => null);
const RUNS = 24, PATIENCE = 15000, STEP = 5;      // STEP: 휠과 단추 한 번에 움직이는 병사
const sum = L => L.reduce((a, b) => a + b, 0), ten = x => Math.round(x / 10) * 10, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export function open(host, ctx, params = {}) {
  const sc = scope(), w = ctx.world, ev = params.ev, ask = ctx.ask || kitAsk, me = w.s.player, foe = ev.fs[1], born = performance.now();
  const siege = ev.kind === 'siege', defend = siege && ev.attacker === 1, first = params.setup || w.battleSetup(ev), S0 = first.sides[0], seats = first.n || S0.officers.length, easy = w.advice ? !!w.advice() : !!S0.advice;
  const Z0 = first.zones?.[2] || { terrain: 'plain' }, zone = zoneOf(Z0.terrain, defend), far = zoneOf(Z0.terrain, siege && !defend), rec = easy ? S0.advice?.plan : null;      // 첫 판의 땅. rec: 추천하는 진 { style, why }(쉬움)
  const adv = { ...(easy && S0.advice || { officers: S0.officers.map(o => o.id), tactic: S0.tactic }), plan: S0.plan?.lanes || !rec?.style ? S0.plan || { style: 'base' } : { style: rec.style } };      // 손수 짠 진은 언제나 그대로 골라 둔다. 미리 짜 둔 모양이면 쉬움에서는 추천하는 것으로
  const some = n => (n < 1 ? '병사 없음' : about(n));      // 지고 물러나던 군대에는 병사가 한 명도 없을 수 있다
  const door = siege && !!CASTLE[ev.castle]?.gate, spot = door ? '관문' : '성';      // 관문에는 사는 사람도 관청도 없고, 문 너머로 길이 이어진다
  const caught = ev.hunt === 1;      // 물러나다 따라잡힌 우리 군대는 그 자리에서 싸워야 한다. 전투 안에서는 여느 때처럼 전장 끝으로 벗어날 수 있다
  const ALONE = ['hwagong', 'yeonno', 'gyeokmun'];      // 적장이 없어도 통하는 군사기. 나머지 넷은 적장이나 적의 군사기가 있어야 쓸모가 있다
  const crowd = first.sides[1].officers.length ? 0 : sum((first.sides[1].mobs || []).map(m => m.n));      // 주인 없는 성을 장수 없이 지키는 성 사람의 수. 적장이 있는 싸움에서는 0
  if (crowd && !ALONE.includes(adv.tactic)) adv.tactic = null; R.keepZones(ev, first.zones); let line = [...adv.officers], plan = adv.plan, tac = adv.tactic || null, set = null, held = null, over = false, busy = false, last = null, peekP = null, peekT;
  let men = null; const hand = new Set();      // men: 병사를 한 번이라도 만졌으면 { 장수: 이끌 병사 }. hand: 손으로 정한 장수. 손대지 않으면 천하의 셈(성은 앞 장수부터 가득, 부대는 이끌고 온 그대로)을 따른다
  const post = {}, was0 = new Map();      // 손댄 장수의 자리(앞, 뒤). was0은 손대기 전의 값(되돌릴 때 쓴다)
  const pick = () => ({ officers: line, men: men || undefined, plan, tactic: tac, post }), changed = () => !!men || !sameAs(plan, adv.plan) || tac !== (adv.tactic || null) || line.join() !== adv.officers.join() || [...was0].some(([id, v]) => v !== post[id]);

  // ── 뼈대 ──
  const mineEl = h('section.pb-army.mine', { 'aria-label': '우리 군' }), foeEl = h('section.pb-army.foe', { 'aria-label': '적군' }), slip = h('div.parch.pb-say', { 'aria-live': 'polite' });
  const word = h('strong'), loss = h('p'), mark_ = h('i'), nUs = h('b'), nFoe = h('b'), kUs = h('small'), kFoe = h('small'), part = h('i');
  const odds = easy ? h('div.pb-odds.wait', { 'aria-live': 'polite' }, word, loss, h('div.gauge', { 'aria-hidden': 'true' }, mark_)) : h('div.pb-odds.plain', h('p', h('span', '우리'), nUs, kUs), h('p.r', kFoe, nFoe, h('span', '적')), h('div.duel', { 'aria-hidden': 'true' }, part));
  const go = act('戰', '직접 싸우기', '장수를 직접 움직임', () => finish('fight'), { kind: 'main', big: true, key: 'Enter', feel: 'grand' });
  const autoB = act('任', '맡기기', '장수들에게 맡기고 결과만 봄', auto, { feel: 'confirm' });
  const leaveB = act('退', defend ? `${spot}을 내주고 물러나기` : '물러나기', defend ? `싸우지 않고 ${spot}을 내줌` : caught ? '따라잡혀서 물러날 수 없음' : '싸우지 않고 성으로 돌아감', leave, { kind: 'ghost', key: 'Escape', feel: 'open' }); leaveB.classList.toggle('long', defend); if (caught) { leaveB.setAttribute('aria-disabled', 'true'); leaveB.dataset.why = '따라잡혀서 싸우지 않고는 물러날 수 없음'; }
  const { tacs, tacSay, planSay } = plans(), row_ = new Row({ settings: ctx.settings || {}, w: 6.2, slim: innerWidth < innerHeight * 1.7 ? 4.7 : 5.2, pick: usePlan, open: () => draft(), peek: c => { peekP = c; say(); } });
  const duel = facing({ land: landName(Z0.terrain, defend), farLand: landName(Z0.terrain, siege && !defend), zone, far, color: colorOf(me), foeColor: colorOf(foe), w: 25, h: 8.4, onclick: () => draft() }), draftB = button('진 짜기', () => draft(), { key: 'KeyF', feel: 'open', tip: '부대마다 자리와 대열과 병종을 정함' }), mid = h('div.pb-mid', duel, draftB, slip); draftB.classList.add('pb-draft');
  hush();
  const el = stage(host, 'pb', ['prebattle.css', 'planpage.css'], scene('council', { gone: () => sc.dead }), h('div.pb-veil'), h('div.pb-menu', menuBar(ctx, openTop, ['book', 'save', 'settings', 'help', 'exit'])),
    h('header.pb-head', h('span.rib', defend ? `${spot}을 지키는 싸움` : siege ? `${spot}을 치는 싸움` : ev.hunt === 0 ? '뒤쫓는 싸움' : ev.hunt === 1 ? '쫓기는 싸움' : '길에서 만난 싸움'), h('h1', first.name || ev.name), h('p', phrase(R.battleText(w, ev, first)))),
    h('div.pb-front', mineEl, mid, foeEl), field(),
    h('div.pb-plan', h('section', label('진', h('span.r', '고른 카드를 또 누르면 진 짜기')), row_.el, planSay), h('section', label('군사기', h('span.r', crowd ? '적장이 없어도 통하는 세 가지' : '전투에서 하나만 쓸 수 있음')), h('div.pb-tacs', { role: 'radiogroup', 'aria-label': '군사기' }, tacs), tacSay)),
    h('footer.pb-act', odds, go, autoB, leaveB));
  el.style.setProperty('--mine', colorOf(me)); el.style.setProperty('--foe', colorOf(foe));
  // 다른 화면을 열었다 돌아오면 달라진 것(찍은 포인트, 바뀐 능력치)을 다시 읽는다
  async function top(fn) { if (busy) return; busy = true; hideTip(); try { await fn(); } finally { busy = false; if (!sc.dead) { armies(); foretell(); } } }
  function openTop(name, p) { return top(() => ctx.open?.(name, p)); }

  // ── 전장: 다섯 구역과 땅의 유불리 ──
  function field() {
    const Z = first.zones, [home, far] = endsOf({ kind: ev.kind, attacker: ev.attacker, zones: Z, hunt: ev.hunt }, crowd), end = (f, text) => h('div.hq', banner(f, { w: '2.8rem' }), h('small', text));
    const about_ = (z, i) => z.terrain === 'gate' ? (defend ? '우리 성벽에서 화살을 쏨. 해자에 든 적은 느려지고 더 많이 쓰러짐' : '성벽에서 화살이 날아옴. 해자에 들면 느려지고 더 많이 쓰러짐') : z.terrain === 'camp' ? (defend ? '적의 진영. 여기서 이기면 적이 물러감' : '우리 진영. 여기서 지면 물러남') : z.terrain === 'hall' ? (defend ? '성의 마지막 구역. 여기서 지면 성을 잃음' : '성의 마지막 구역. 여기서 이기면 성을 얻음') : door && i === (defend ? 0 : 4) ? (defend ? '여기서 지면 관문을 잃음' : '여기서 이기면 관문을 얻음') : !siege && (i === 0 || i === 4) && z.terrain === 'plain' ? (i ? '여기서 이기면 전투에서 이김' : '여기서 지면 전투에서 짐') : TERRAIN[z.terrain].desc;
    return h('div.pb-field', end(me, home), h('div.zs', Z.map((z, i) => { const t = TERRAIN[z.terrain], up = z.up == null ? '' : z.up === 0 ? '우리가 높은 쪽' : '적이 높은 쪽', good = up || (easy && t.good ? `${josa(TROOP[t.good].short, '이/가')} 유리` : '');
      return h('div.z' + (i < 2 ? '.near' : i > 2 ? '.far' : '.start'), land(z.terrain), h('div.tx', h('b', t.name), h('p', phrase(about_(z, i))), good ? h('small' + (z.up === 1 ? '.bad' : ''), good) : null), i === 2 ? h('em', '여기서 시작') : null); })), end(foe, far));
  }

  // ── 두 군대 ──
  const total_ = h('b'), pool_ = h('span.pool'), dials = new Map();
  function armies() {
    set = w.battleSetup(ev, pick()); const [a, b] = set.sides, bench = a.bench || [], tight = bench.length > 0 && a.officers.length > 4, order = R.foeLine(w, ev, set).map(id => b.officers.findIndex(o => o.id === id)), two = set.per > 1;
    // 은혜를 입어 비켜선 적장(gone)은 '나머지'에 세지 않는다. 성이든 부대든 같다
    const gone = (ev.refuse || []).filter(x => OFFICER[x]), more = (siege && !defend ? w.s.castles[ev.castle].officers : w.s.armies.find(x => x.id === ev.armies[1])?.officers || []).filter(x => !gone.includes(x)).length - order.length, cap = b.officers[order[0]]?.id; dials.clear();
    // 병사가 모두의 한도보다 적을 때만 나누는 단추가 쓸모 있다
    const scarce = a.total < sum(a.officers.map(o => a.limit?.[o.id] ?? 0)), deal = scarce ? h('span.deal', share_('가득', 'full', '1번 장수부터 저마다의 한도까지 채움'), share_('고르게', 'even', '모두에게 같은 수로 나눔')) : null;
    mineEl.replaceChildren(hero(line[0], { f: me, w: 'var(--hw)', tag: '우리 군', sub: P.nick(line[0]), tip: () => R.personTip(w, line[0]) }),
      h('div.pb-list' + (tight ? '.tight' : ''), h('header', total_, pool_, deal), h('div.rows', { style: { '--n': a.officers.length } }, two ? h('span.duo', { tip: '첫 판에 두 장수가 함께 나섬. 판이 끝날 때마다 나설 둘을 다시 고름' }, h('i', '첫 판')) : null, a.officers.map((o, i) => row(o, i, a, two, tight ? '2.6rem' : '3rem'))),
        bench.length ? h('div.bench', label('기다리는 장수', h('span.r', crowd ? `장수 없는 성이라 ${cnt(seats)}까지만 나섬` : more + order.length <= 3 ? `적이 ${cnt(more + order.length)}이라 ${cnt(seats)}까지만 나섬` : `한 싸움에 ${cnt(seats)}까지`)), h('div.in' + (bench.length > 6 ? '.many' : ''), bench.map(x => spare(x, bench.length > 6 ? '2.5rem' : '3.2rem')))) : a.officers.length > 1 ? h('p.rule', `${two ? '1번과 2번이 첫 판에 함께 나섬' : '1번이 첫 판에 나섬'}. 줄을 눌러 자리 바꾸기`) : null));
    foeEl.replaceChildren(h('div.pb-list', h('header', town(b), h('b', some(sum(b.troops) + crowd))), h('div.rows', { style: { '--n': crowd ? b.mobs.length : order.length } }, crowd ? b.mobs.map(folkRow) : order.map(i => foeRow(b.officers[i], b.troops[i]))), crowd ? h('div.rule', h('p', '장수 없이 성문을 지킴. 한 판만 이기면 성문이 열림')) : more > 0 || gone.length ? h('div.rule', gone.map(id => h('p.fv', { tip: ev.favor?.text || null }, `${josa(nameOf(id), '은/는')} 은혜를 갚으려 나서지 않음`)), more > 0 ? h('p', `나머지 ${josa(cnt(more), '은/는')} ${siege && !defend ? '성안을 지킴' : '이 싸움에 나서지 않음'}`) : null) : null),
      cap ? hero(cap, { f: foe, w: 'var(--hw)', foe: true, tag: '적군', sub: P.nick(cap), tip: () => R.personTip(w, cap) }) : gateHero());
    counts(); cards(); talk();
  }
  // 병사의 수가 적힌 곳을 모두 맞춘다. 막대를 끄는 동안에도 불리므로 줄은 다시 만들지 않는다
  function counts() {
    const [a, b] = set.sides, rest = Math.max(0, a.rest || 0), folk = a.folk || 0; for (const d of dials.values()) d.sync(a);
    total_.textContent = men_(sum(a.troops)); pool_.replaceChildren(h('span', rest ? (defend ? ['예비병 ', h('b', men_(rest)), ' 남음'] : [h('b', men_(rest)), ' 뒤에 남음']) : defend ? '예비병 모두 나섬' : '군대 병사 모두 나섬'), ...(folk ? [h('span.fk', `성 사람 ${men_(folk)} 함께`)] : []));
    pool_._tip = [rest ? '장수마다 이끌 수 있는 병사의 수가 정해져 있음. 남은 병사는 이 싸움에 나서지 않음' : '', folk ? '성 사람: 성을 지키러 모인 사람들. 장수의 빈자리만 채우고, 쓰러져도 우리 병사는 줄지 않음' : ''].filter(Boolean).join('<br>');
    if (!easy) { const x = sum(a.troops), y = sum(b.troops) + crowd; nUs.textContent = men_(x); nFoe.textContent = some(y); kUs.textContent = `장수 ${a.officers.length}명`; kFoe.textContent = crowd ? '장수 없음' : `장수 ${b.officers.length}명`; part.style.transform = `scaleX(${(x / Math.max(1, x + y)).toFixed(3)})`; }
    picture();
  }
  // 첫 판에 나서는 우리 장수들과, 나설 듯한 적장들(없으면 성 사람들). 병사의 수와 자리는 지금 정한 그대로
  const who = () => { const a = set.sides[0]; return a.officers.slice(0, set.per || 1).map((o, k) => ({ id: o.id, troop: o.troop, men: a.troops[k], post: postIs(o), form: o.form })); };
  const foes = () => { const b = set.sides[1]; return crowd ? b.mobs.map(m => ({ id: null, name: '성 사람', troop: m.troop, men: m.n })) : R.foeLine(w, ev, set).slice(0, set.per || 1).map(id => { const i = b.officers.findIndex(o => o.id === id), o = b.officers[i]; return { id, troop: o.troop, men: b.troops[i], post: postIs(o) }; }); };
  function picture() { const W = who(), q = set.sides[1].plan || null; duel.draw({ plan, who: W, name: planName(plan, ctx.settings) }, { plan: q, who: foes(), name: planName(q) }); row_.set({ who: W, zone, color: colorOf(me), plan, rec: rec?.style }); }
  // 적의 병사 가운데 성 사람. 지도에서 보던 수와 다른 까닭을 알려 준다
  function town(x) { const k = x.folk || 0; return k >= 10 ? h('span.folk', { tip: '성 사람들이 성을 지키러 나옴. 적의 병사 사이에서 함께 싸움' }, `그중 성 사람 ${about(k)}`) : null; }
  const worn = v => v.k >= R.WORN ? null : h('em.worn', { tip: '지쳐서 평소보다 약함. 성에서 쉬면 회복' }, '지침');
  // 우리 장수 한 줄. 누르면 손에 들고, 다른 사람을 누르면 자리를 맞바꾼다. 끌어다 놓아도 된다. 오른쪽에서 이끌 병사를 정한다
  function row(o, k, a, two, fw) {
    const id = o.id, v = R.vigorOf(w, id), f = face(id, { w: fw, f: me, name: false }), pt = artsBadge(ctx, id);
    return h('div.pb-row.pick' + (k < (two ? 2 : 1) ? '.fst' : ''), { 'data-o': id, tabIndex: 0, role: 'button', 'aria-pressed': 'false', 'aria-label': `${nameOf(id)}, ${k + 1}번째, 병사 ${a.troops[k]}명`, tip: () => R.personTip(w, id), onclick: () => hold(id) }, h('span.no', String(k + 1)), h('span.fc_', f, pt),
      h('div.who', h('p', h('b', nameOf(id)), R.seals(w, id, true).map(k => seal(k))), h('small', tags(o))), h('div.sts', dial(o), life(v, v.k < R.WORN ? { word: '지침' } : {})));
  }
  // 병종과 자리. 첫 판에 나서는 장수는 진에서 정한 병종대로 적고, 누르면 진 짜기가 그의 부대를 고른 채로 열린다. '앞'이나 '뒤'는 누르면 바로 바뀐다
  function tags(o) {
    const id = o.id, W = who(), k = W.findIndex(x => x.id === id), K = k < 0 ? [o.troop] : kindsOf(plan, W)[k].map(x => x[0]), kids = K.length > 1 ? K.map(x => P.arm(x)) : [P.arm(K[0]), TROOP[K[0]].short], say = () => `<b>${k < 0 ? menText({ troop: o.troop, men: sum(ofMen(id)), horse: 0 }) : kindsSay(plan, W.map((x, i) => (i === k ? x : { ...x, men: 0 })))}</b>`;
    return [k < 0 ? h('span.pb-kind.flat', { tip: say }, kids) : h('button.pb-kind', { type: 'button', tabIndex: 0, 'data-feel': 'open', 'aria-label': `${nameOf(id)}의 병사들. 진 짜기`, tip: () => `${say()}<br>누르면 진 짜기`, onclick: e => { e.stopPropagation(); draft(k); } }, kids), postTag(o, v => touch(id, v))];
  }
  const offOf = id => set.sides[0].officers.find(o => o.id === id);
  const chips = () => { for (const o of set.sides[0].officers) { const e = el.querySelector(`.pb-row[data-o="${o.id}"] .who small`), at = [...(e?.children || [])].indexOf(document.activeElement); if (e) { e.replaceChildren(...tags(o)); e.children[at]?.focus({ preventScroll: true }); } } };
  const setPost = (id, v) => { const was = postIs(offOf(id)); if (was === v) return; if (!was0.has(id)) was0.set(id, was); post[id] = v; };
  // 앞이나 뒤로. 진에서 손으로 옮겨 둔 자리가 있으면 그 자리는 거둔다
  function touch(id, v) {
    if (!offOf(id)) return; setPost(id, v); if (plan.lanes?.some(L => L?.off?.id === id)) plan = { lanes: plan.lanes.map(L => (L?.off?.id === id ? { ...L, off: null } : L)) }; after();
  }
  function after() { set = w.battleSetup(ev, pick()); chips(); picture(); cards(); if (easy || changed() !== had) talk(); foretell(); }
  function usePlan(p) { plan = p; after(); }
  // 진 짜기를 연다. k를 주면 그 장수의 부대를 고른 채로
  function draft(k) {
    if (over || busy) return; if (held) drop(); return top(async () => {
      const r = await ctx.open('planpage', { who: who(), faction: me, land: Z0.terrain, keep: defend, note: '첫 판', plan, at: k, foe: { faction: foe, who: foes(), plan: set.sides[1].plan || null, rough: true }, advice: rec }); if (sc.dead) return;
      if (r) { for (const [id, v] of Object.entries(r.post)) if (offOf(id)) setPost(id, v); plan = r.plan; had = changed(); }
    });
  }
  // 병사를 정하는 칸: 막대를 끌거나, 양쪽 단추와 휠로 다섯 명씩. 막대가 가득이면 그의 한도다. 100명을 넘는 만큼은 말을 타므로 금빛이다
  function dial(o) {
    const id = o.id, L = Math.max(1, set.sides[0].limit?.[id] ?? menAt(o.lv || 1)), cav = o.troop === 'cav', num = h('i'), more = h('small'), rg = h('input', { type: 'range', min: 0, max: L, step: 1, tabIndex: -1, 'aria-label': `${nameOf(id)}에게 줄 병사`, oninput: () => { const v = +rg.value; give(id, v >= L - 2 ? L : Math.round(v / STEP) * STEP); rg.value = now(id); } });
    const bt = (d, g, name) => h('button.st', { type: 'button', tabIndex: -1, 'data-feel': 'step', 'aria-label': `${nameOf(id)} 병사 ${name}`, onclick: () => nudge(id, d) }, glyph(g)), minus = bt(-STEP, 'minus', '줄이기'), plus = bt(STEP, 'plus', '늘리기');
    const stop = e => e.stopPropagation(), e = h('div.pb-men' + (cav ? '.cav' : ''), { onclick: stop, tip: () => { const [n, f] = ofMen(id); return `<b>${nameOf(id)}의 병사 ${n + f}명</b>, 한도 ${L}명<br>${menText({ troop: o.troop, men: n + f, horse: Math.max(0, n + f - 100) })}${f ? `<br>그중 성 사람 ${f}명` : ''}<br>막대를 끌거나 휠로 5명씩`; }, onwheel: x => { x.preventDefault(); x.stopPropagation(); feel.say('ui-step'); nudge(id, x.deltaY < 0 ? STEP : -STEP); } }, minus, rg, plus, h('b', num, more));
    e.addEventListener('dragstart', x => x.preventDefault()); dials.set(id, { e, sync() { const [n, f] = ofMen(id); num.textContent = String(n); more.textContent = f ? `+${f}` : `/${L}`; more.classList.toggle('fk', f > 0); rg.value = n; e.style.setProperty('--v', n / L); e.style.setProperty('--f', (n + f) / L); e.style.setProperty('--h', cav ? 0 : Math.min(1, 100 / L)); minus.classList.toggle('off', n <= 0); plus.classList.toggle('off', n >= L); e.classList.toggle('low', n + f < 10); } }); return e;
  }
  const ofMen = id => { const a = set.sides[0], k = a.officers.findIndex(o => o.id === id); return k < 0 ? [0, 0] : [a.own?.[k] ?? a.troops[k], a.folks?.[k] || 0]; }, now = id => ofMen(id)[0];
  const share_ = (t, how, tip) => button(t, () => share(how), { slim: true, kind: 'ghost', feel: 'step', tip });
  const nudge = (id, d) => { const n = now(id), v = d > 0 ? Math.floor(n / STEP) * STEP + d : Math.ceil(n / STEP) * STEP + d, L = set.sides[0].limit[id]; if (d < 0 && n <= 0) return feel.deny(dials.get(id)?.e, '더 줄일 병사 없음'); if (d > 0 && n >= L) return feel.deny(dials.get(id)?.e, `한도 ${L}명까지 가득`); give(id, clamp(v, 0, L)); };
  // 한 장수의 병사를 정한다. 손으로 정한 다른 장수의 몫은 건드리지 않고, 모자라면 손대지 않은 장수에게서 뒷줄부터 덜어 온다
  function give(id, n) {
    const a = set.sides[0], L = a.limit[id]; if (!men) men = Object.fromEntries(a.officers.map((o, k) => [o.id, a.own[k]])); if (!base) base = { ...men };
    const rest = line.filter(x => x !== id), kept = sum(rest.filter(x => hand.has(x)).map(x => men[x])), most = Math.min(L, a.total - kept), was = men[id]; if (n > most && most < L && men[id] >= most) lack();
    hand.add(id); men[id] = clamp(Math.round(n), 0, most); let left = a.total - kept - men[id]; for (const x of rest) if (!hand.has(x)) { men[x] = Math.min(defend ? a.limit[x] : base[x] ?? 0, left); left -= men[x]; } if (was !== men[id]) refresh();
  }
  let base = null, lackT = 0; const lack = () => { const t = performance.now(); if (t - lackT < 700) return; lackT = t; feel.deny(pool_, `${defend ? '예비병' : '병사'}이 더 없음. 다른 장수의 병사를 먼저 줄여야 함`); };
  function share(how) {
    const a = set.sides[0]; hand.clear(); men = Object.fromEntries(line.map(id => [id, 0])); base ||= { ...men }; let left = a.total, open_ = [...line]; for (const id of line) hand.add(id);
    if (how === 'full') for (const id of line) { men[id] = Math.min(a.limit[id], left); left -= men[id]; }
    else while (open_.length && left > 0) { const each = Math.max(1, Math.floor(left / open_.length)); for (const id of open_) { const k = Math.min(each, a.limit[id] - men[id], left); men[id] += k; left -= k; } open_ = open_.filter(id => men[id] < a.limit[id]); }
    refresh(); for (const d of dials.values()) d.e.querySelector('b').animate?.([{ scale: 1.18 }, { scale: 1 }], { duration: 220, easing: 'ease-out' });
  }
  let had = false; function refresh() { set = w.battleSetup(ev, pick()); counts(); if (easy || changed() !== had) talk(); foretell(); }
  const spare = (x, fw) => { const id = x.off.id, m = man(id, { w: fw, f: me, name: false, vigor: R.vigorOf(w, id) }); return h('div.sp.pick', { 'data-o': id, tabIndex: 0, role: 'button', 'aria-pressed': 'false', 'aria-label': `${nameOf(id)}, 기다리는 장수, 병사 ${x.troops}명까지`, tip: () => R.personTip(w, id), onclick: () => hold(id) }, h('span.fc_', m, artsBadge(ctx, id)), h('small', nameOf(id))); };
  // 주인 없는 성의 성 사람들: 한 무리가 한 줄. 이끄는 장수가 없어 눌러 볼 것도 없다. 큰 초상의 자리에는 성문의 그림과 성의 이름
  const folkRow = m => h('div.pb-row.folk', h('div.sts', stat('사람', m.n / crowd, about(m.n).replace('명', ''), 'var(--foe)', { rev: true })), h('div.who', h('p', h('b', m.troop === 'bow' ? '활 든 성 사람' : '창 든 성 사람')), h('small', TROOP[m.troop].short, P.arm(m.troop))), h('span.fc_', P.pic('troop-' + m.troop, '3rem')));
  const gateHero = () => h('div.ft-hero.foe', { style: { '--fc': colorOf(foe), '--w': 'var(--hw)' } }, h('div.face', { style: { '--w': 'var(--hw)' } }, land('gate')), h('span.tg', '성 사람'), h('div.pl', banner(foe, { w: '2.5rem' }), h('div', h('b', CASTLE[ev.castle].name), h('small', '주인 없는 성'))));
  function foeRow(o, n) {
    const id = o.id, v = R.vigorOf(w, id), hb = HABIT[o.habit];
    return h('div.pb-row.pick', { 'data-foe': id, 'data-feel': 'open', tabIndex: 0, role: 'button', 'aria-label': `적장 ${nameOf(id)}`, tip: () => R.personTip(w, id) + '<br>누르면 장수첩에서 자세히 봄', onclick: () => openTop('book', { id }) }, h('div.sts', stat('병사', Math.min(1, n / menAt(o.lv || 1)), n < 1 ? '없음' : about(n).replace('명', ''), 'var(--foe)', { rev: true }), life(v, { rev: true })),
      h('div.who', h('p', R.seals(w, id, true).map(k => seal(k)), h('b', nameOf(id))), h('small', worn(v), hb ? h('em.hb', hb.name) : null, TROOP[o.troop].short, P.arm(o.troop))), face(id, { w: '3rem', f: foe, flip: true, name: false }));
  }

  // 두 장수의 자리를 맞바꾼다: 줄 안에서는 차례를, 기다리던 장수와는 사람을. 새로 온 장수는 물러난 장수의 병사를 이어받는다
  function swap(a, b, dropped) {
    if (a === b) return; const i = line.indexOf(a), j = line.indexOf(b), old = rects(el, 'data-o'); if (i < 0 && j < 0) { held = b; mark(); return; }
    if (i >= 0 && j >= 0) [line[i], line[j]] = [line[j], line[i]]; else { const out = i >= 0 ? a : b, in_ = i >= 0 ? b : a, S = set.sides[0]; if (men) { const n = men[out] || 0, left = S.total - sum(Object.values(men)); delete men[out]; hand.delete(out); men[in_] = Math.min(S.limit[in_] ?? n, n + left); if (base) { base[in_] = men[in_]; delete base[out]; } } line[i >= 0 ? i : j] = in_; }
    held = null; armies(); foretell(); fly(el, 'data-o', old, 0);
    const got = el.querySelector(`[data-o="${a}"]`); got?.focus({ preventScroll: true }); feel.hit(got, 'confirm', { sound: dropped ? undefined : false });      // 눌러서 바꿀 때의 소리는 누른 줄(data-feel)이 이미 냈다
  }
  function hold(id) { if (grab.moved) return; if (held && held !== id) return swap(held, id); held = held === id ? null : id; mark(); }
  function mark() { for (const e of el.querySelectorAll('[data-o]')) { const on = e.dataset.o === held; e.classList.toggle('on', on); e.setAttribute('aria-pressed', on); e.dataset.feel = !held ? 'pick' : on ? 'unpick' : 'confirm'; } mineEl.classList.toggle('picking', !!held); talk(); }
  const grab = dragger(sc, el, { from: e => e.target.closest('.pb-men') ? null : e.target.closest('[data-o]')?.dataset.o, start: id => { held = null; mark(); el.querySelector(`[data-o="${id}"]`)?.classList.add('gone'); return man(id, { w: '6.2rem', f: me }); }, over: (x, y) => { const t = document.elementFromPoint(x, y)?.closest?.('[data-o]'); return t && el.contains(t) ? { e: t, id: t.dataset.o } : null; }, drop: (id, u) => { el.querySelector('.gone')?.classList.remove('gone'); if (u && u.id !== id) swap(id, u.id, true); } });

  // ── 군사기, 그리고 카드 아래의 글 ──
  function plans() {
    const planSay = h('p.pb-desc'), tacSay = h('p.pb-desc'), card = (cls, key, choose, peek, ...kids) => h('button.' + cls, { type: 'button', role: 'radio', 'data-k': key, onclick: choose, onpointerenter: () => peek(true), onpointerleave: () => peek(false), onfocus: () => peek(true), onblur: () => peek(false) }, kids);
    const tacs = [[null, { name: '쓰지 않기' }], ...Object.entries(TACTICS).filter(([k]) => !crowd || ALONE.includes(k))].map(([k, t]) => card('pb-tac', 't' + k, () => { if (k === tac) return; tac = k; set = w.battleSetup(ev, pick()); cards(); talk(); foretell(); }, on => { peekT = on ? k : undefined; say(); }, k ? tacticPic(k, '3.6rem') : h('span.none', glyph('minus')), h('b', t.name), easy && k && k === adv.tactic ? h('i.rec', '추천') : null));
    return { tacs, tacSay, planSay };
  }
  function cards() { for (const e of tacs) { const on = e.dataset.k === 't' + tac; e.classList.toggle('on', on); e.setAttribute('aria-checked', on); } say(); }
  function say() {
    const p = peekP?.plan || plan, k = peekT === undefined ? tac : peekT, t = k && TACTICS[k]; planSay.replaceChildren(h('b', peekP?.name_ || planName(plan, ctx.settings)), ` ${[p.style ? STYLES[p.style]?.say : '', kindsSay(p, who())].filter(Boolean).join('. ')}.`, rec?.why && p.style === rec.style ? h('em.good', ` 추천: ${rec.why}.`) : '');
    tacSay.replaceChildren(...(t ? [h('b', t.name), ' ' + P.tacticSay(t)] : [h('b', '쓰지 않기'), ' 군사기 없이 싸움.']));
  }

  // ── 가운데 쪽지 ── 쉬움에서는 군사의 귀띔, 다른 난이도에서는 정찰로 알아낸 사실
  const level = () => (last ? R.oddsOf(w, last.win).level : 2), short = () => [...line, ...(set.sides[0].bench || []).map(x => x.off.id)].filter(id => growthOf(w, id).can);
  // 신하가 군주에게 하는 말(다나까). 곁에 신하가 없으면 말하는 이 없이 개조식으로 적는다
  function advice(who) {
    const b = set.sides[1]; if (held) return who ? `${josa(nameOf(held), '과/와')} 자리를 바꿀 장수를 골라 주십시오.` : `${josa(nameOf(held), '과/와')} 자리를 바꿀 장수 선택`;
    if (!easy && crowd) return who ? `장수는 없고, 성 사람 ${josa(about(crowd), '이/가')} 성문을 지킵니다.` : `장수 없이 성 사람 ${josa(about(crowd), '이/가')} 지킴`;
    if (!easy && sum(b.troops) < 1) return who ? `적장은 ${cnt(b.officers.length)}이고, 이끄는 병사는 없습니다.` : `적장 ${cnt(b.officers.length)}, 병사 없음`;
    if (!easy) return who ? `적장은 ${cnt(b.officers.length)}, 병사는 ${about(sum(b.troops))}입니다.` : `적장 ${cnt(b.officers.length)}, 병사 ${about(sum(b.troops))}`;
    const lv = level(); return changed() ? (who ? '바꾸신 대로 다시 헤아려 보았습니다.' : '바꾼 대로 다시 헤아림') : lv > 1 ? (who ? '추천대로 준비해 두었습니다. 그대로 싸우셔도 좋습니다.' : '추천대로 준비됨') : defend ? (who ? '추천대로 준비했으나 적이 더 강합니다. 직접 싸우시면 뒤집을 수도 있습니다.' : '적이 더 강함. 직접 싸우면 뒤집을 수도 있음') : who ? '추천대로 준비했으나 적이 더 강합니다. 물러나는 것도 방법입니다.' : '적이 더 강함. 물러나는 것도 방법';
  }
  // 포인트를 남긴 장수, 지친 장수, (쉬움) 까닭 셋, 원한을 품은 적장, 버릇이 있는 적장. 버릇이 같은 적장은 한 줄에 함께 적는다
  function points() {
    const L = !easy ? [] : (last?.reasons?.length ? last.reasons : R.reasonsOf(set)).filter(x => x && !/노려요|노림/.test(x.text || x)).slice(0, 3).map(x => { const good = R.helps(x); return { k: good ? 'up' : 'dn', t: good ? '유리' : '불리', s: typeof x === 'string' ? x : x.text }; }), foes = set.sides[1].officers, used = new Set(), kinds = {}, tired = line.filter(id => R.vigorOf(w, id).k < R.WORN), pt = short();
    if (tired.length) L.unshift({ k: 'dn', t: '지침', s: `${josa(names(tired, 2), '이/가')} 지쳐서 오래 버티기 어려움` });
    if (pt.length) L.unshift({ k: 'pt', t: '무장기', s: `${names(pt, 2)}에게 찍을 포인트가 남음` });
    for (const x of w.battleWarnings(ev)) if (x.kind === 'grudge' && foes.some(f => f.id === x.id)) { used.add(x.id); L.push({ k: 'gr', t: '원한', s: x.to && line.includes(x.to) ? `${josa(nameOf(x.id), '이/가')} 싸움이 시작되면 곧장 ${josa(nameOf(x.to), '을/를')} 노림` : `${josa(nameOf(x.id), '이/가')} 우리에게 원한을 품어 더 사납게 싸움` }); }
    for (const f of foes) if (HABIT[f.habit] && !used.has(f.id)) (kinds[f.habit] ||= []).push(f.id);
    for (const [key, ids] of Object.entries(kinds)) L.push({ k: 'hb', t: HABIT[key].name, s: `${names(ids, 2)}: ${easy ? HABIT[key].gap : HABIT[key].desc}`, tip: `<b>${HABIT[key].name}</b> ${HABIT[key].desc}` }); return L;
  }
  function talk() {
    had = changed(); const a = set.sides[0], lord = FACTIONS[me].lord, who = [...a.officers, ...(a.bench || []).map(x => x.off)].map(o => o.id).filter(id => id !== lord).sort((x, y) => OFFICER[y].int - OFFICER[x].int)[0] || null, pt = short();
    const list = h('div.ls', points().map(x => h('p', { tip: x.tip }, h('i.' + x.k, x.t), h('span', x.s)))), back = changed() && !held, foot = [pt.length && !held ? button('무장기 찍기', () => top(() => openArts(ctx, pt[0])), { slim: true, feel: 'open' }) : null, back ? button(easy ? '추천대로 되돌리기' : '처음대로 되돌리기', reset, { slim: true, key: 'KeyR', feel: 'confirm' }) : null].filter(Boolean); foot.at(-1)?.classList.toggle('back', back);
    slip.replaceChildren(...[h('div.hd' + (who ? '' : '.solo'), who ? face(who, { w: '3.9rem', f: me, name: false, tip: () => R.personTip(w, who) }) : null, h('div', h('small', !who ? '싸우기 전에' : easy ? `${nameOf(who)}의 귀띔` : `${nameOf(who)}의 보고`), h('p', phrase(advice(who))))), list, foot.length ? h('div.rs', foot) : null].filter(Boolean));
    while (list.lastChild && (list.scrollHeight > list.clientHeight + 1 || slip.scrollHeight > slip.clientHeight + 1)) list.lastChild.remove();       // 다 적을 자리가 없으면 덜 급한 것부터 뺀다
  }
  function reset() { const old = rects(el, 'data-o'); line = [...adv.officers]; plan = adv.plan; tac = adv.tactic || null; men = base = null; hand.clear(); held = null; for (const [id, v] of was0) post[id] = v; armies(); foretell(); fly(el, 'data-o', old, 0); go.focus({ preventScroll: true }); }

  // ── 이길 가망(쉬움에서만) ──
  let turn = 0, timer = 0, rough = false;
  function foretell() {
    if (!easy) return; const my = ++turn, now_ = set, p = pick(); clearTimeout(timer); odds.classList.add('wait'); if (!last) show(null);
    timer = sc.later(async () => {
      let r = null; try { r = w.quickPredict(ev, p, 80); } catch (e) { console.warn(e); } if (sc.dead || my !== turn) return; const lib = await pool; if (sc.dead || my !== turn) return; if (!lib) { if (r) show(r); return; } sc.later(() => early(r), 900);        // 오래 걸리면 빠른 계산의 어림을 흐리게 먼저 보여 준다
      try { const exact = await Promise.race([lib.predictAsync(now_, RUNS), sc.wait(PATIENCE).then(() => null)]); if (sc.dead || my !== turn) return; if (exact && isFinite(exact.win)) r = exact; } catch (e) { console.warn(e); } if (r) show(r);
    }, 110);
    function early(r) { if (r && !sc.dead && my === turn && odds.classList.contains('wait')) { show(r); rough = true; odds.classList.add('wait'); loss.replaceChildren(h('span.sn', '대강 어림한 값.'), ' ', h('span.sn', '더 자세히 계산하는 중')); } }
  }
  function show(r) {
    odds.classList.toggle('wait', !r); rough = false; if (!r) { word.textContent = '헤아리는 중'; loss.textContent = '책사들이 셈하는 중'; mark_.style.transform = 'translateX(50%)'; return; } last = r;
    const v = R.oddsOf(w, r.win), lo = ten(r.loss[0]), hi = ten(r.loss[1]); odds.dataset.level = v.level; word.textContent = v.text.replace('.', ''); mark_.style.transform = `translateX(${(clamp(r.win, .02, .98) * 100).toFixed(1)}%)`;
    loss.replaceChildren(...(hi < 10 ? ['맡겨도 병사를', '거의 잃지 않을 듯'] : ['맡기면 잃을 병사', lo === hi ? `${comma(hi)}명쯤` : `${comma(lo)}~${comma(hi)}명`]).flatMap((x, i) => (i ? [' ', h('span.sn', x)] : [h('span.sn', x)]))); talk();
  }

  // ── 정하기 ──
  function finish(mode) {
    if (over || busy) return; over = true; hideTip(); sfx(mode === 'fight' ? 'horn' : mode === 'auto' ? 'drum-mid' : 'slow-out'); const v = { mode, order: [...line], men: men ? { ...men } : undefined, plan, tactic: tac, post: { ...post } };
    el.inert = true; if (params.dark?.(v)) { params.done?.(v); return; } el.classList.add('go'); sc.later(() => params.done?.(v), calm() ? 0 : 240);
  }
  // 맡기기 전에 걸리는 일이 있으면 얼굴과 함께 알려 준다. 쉬움에서는 정확한 예상이 나온 다음에 묻는다
  async function auto() {
    if (over || busy) return; busy = true; for (let t = 0; easy && t < 20 && odds.classList.contains('wait') && !sc.dead; t++) await sc.wait(80); busy = false; if (over || sc.dead) return;
    const on = new Set([...line, ...set.sides[1].officers.map(o => o.id)]), poor = easy && last && last.win < .4, tired = line.filter(id => !R.vigorOf(w, id).ready), pt = short().filter(id => line.includes(id)), F = id => w.s.officers[id].f;
    const list = w.battleWarnings(ev).filter(x => ['grudge', 'fav', 'wish'].includes(x.kind) && on.has(x.id)).map(x => ({ who: [x.id], f: F(x.id), mark: seal(x.kind), text: x.kind === 'grudge' ? `${josa(nameOf(x.id), '이/가')} ${x.to && line.includes(x.to) ? `${nameOf(x.to)}에게` : '우리에게'} 원한을 품어 더 사납게 싸움` : x.kind === 'fav' ? (line.includes(x.id) ? `아끼는 ${josa(nameOf(x.id), '이/가')} 싸움에 나섬. 쓰러지면 사로잡힐 수 있음` : `아끼는 ${josa(nameOf(x.id), '이/가')} 적진에 있음`) : `점찍은 ${josa(nameOf(x.id), '이/가')} 적진에 있음. 쓰러뜨리고 이기면 데려올 수 있음` }));
    if (tired.length) list.unshift({ who: tired, f: me, text: `${josa(names(tired), '은/는')} 아직 지침. 오래 버티지 못하고, 쓰러지면 사로잡힐 수 있음` }); if (pt.length) list.unshift({ who: pt, f: me, tone: 'soft', text: `${names(pt)}에게 찍을 무장기 포인트가 남음` }); if (!list.length && !poor) return finish('auto');
    busy = true; const ok = await ask({ title: '맡기기 전에', body: warns([...(poor ? [{ text: `${rough ? '얼핏 보기에는' : '맡기면'} 질 가망이 더 큼. 직접 싸우면 뒤집을 수도 있음` }] : []), ...list.slice(0, 4)]), yes: '그래도 맡기기', no: '돌아가기' }); busy = false; if (ok && !sc.dead) finish('auto');
  }
  async function leave() {
    if (over || busy || caught) return; busy = true; const c = ev.castle && CASTLE[ev.castle].name, only = defend && !door && Object.entries(w.s.castles).filter(([id, x]) => x.f === me && !CASTLE[id].gate).length === 1, coming = !siege && w.s.armies.find(a => a.id === ev.armies[1] && a.kind === 'attack' && !a.meet && w.s.castles[a.to]?.f === me);
    const ok = await ask(defend ? { title: `${c} 내주기`, text: only ? '마지막 성. 내주면 이야기가 여기서 끝남.' : `장수들은 가까운 우리 성으로 달아나지만, ${door ? '관문을' : '성과 금을'} 잃고 병사도 많이 줄어듦.`, yes: `${spot}을 내주기`, no: '남아서 지키기', danger: true } : { title: '군대 돌리기', text: siege ? `${josa(c, '을/를')} 치지 않고 떠나온 성으로 돌아감.` : coming ? `군대가 떠나온 성으로 돌아감. 적은 그대로 ${josa(CASTLE[coming.to].name, '으로/로')} 나아감.` : ev.hunt === 0 ? '그만 쫓고 성으로 돌아감. 적은 그대로 물러남.' : '싸우지 않고 떠나온 성으로 돌아감.', yes: '물러나기', no: '남아서 싸우기' }); busy = false; if (ok && !sc.dead) finish('leave');
  }

  // ── 키보드 ── 화살표로 줄과 카드를 오가고, 장수의 줄에서는 - 와 + 로 병사를 다섯 명씩 바꾼다
  const drop = () => { held = null; mark(); };
  sc.on(window, 'keydown', e => {
    if (over || busy || !isTop(el) || typing() || e.ctrlKey || e.altKey || e.metaKey) return; const f = document.activeElement, his = f?.closest?.('.pb-row[data-o]')?.dataset.o; if (/Enter$/.test(e.code) && performance.now() - born < 400) { e.preventDefault(); return; }
    const d = /^(Minus|NumpadSubtract)$/.test(e.code) ? -STEP : /^(Equal|NumpadAdd)$/.test(e.code) ? STEP : f?.type === 'range' && e.code === 'ArrowLeft' ? -STEP : f?.type === 'range' && e.code === 'ArrowRight' ? STEP : 0;
    if (d && his) { e.preventDefault(); feel.say('ui-step'); nudge(his, d); }
    else if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); if (held) { drop(); feel.say('ui-unpick'); } else if (caught) feel.deny(leaveB); else { feel.hit(leaveB, 'open'); leave(); } }
    else if (e.code === 'KeyF') { e.preventDefault(); feel.hit(draftB, 'open'); draft(); }
    else if (e.code === 'KeyR' && changed()) { e.preventDefault(); slip.querySelector('.rs .back')?.click(); }
    else if (e.code === 'Space' && f?.dataset?.o) { e.preventDefault(); if (e.repeat) return; feel.hit(f, held === f.dataset.o ? 'unpick' : 'pick'); hold(f.dataset.o); }
    else if (/^Arrow/.test(e.code)) arrows(e, [...el.querySelectorAll('[data-o], button.pb-kind, button.rk-post, .pl-duel, .pb-draft, [data-foe], .pl-card, .pb-tac, .pb-act .btn, .pb-say .btn')]); else enter(e, el, held ? drop : () => { feel.hit(go, 'grand'); finish('fight'); });
  });

  armies(); foretell(); sfx('drum-mid'); document.fonts?.ready.then(() => { if (!sc.dead) talk(); }); let room = ''; const eye = new ResizeObserver(() => { const r = `${mid.clientWidth} ${mid.clientHeight} ${duel.offsetHeight}`; if (r !== room && !sc.dead) { room = r; talk(); } }); eye.observe(mid); eye.observe(duel);      // 글꼴이나 모양이 늦게 오거나 창의 크기가 바뀌면 쪽지에 적을 수 있는 줄의 수가 달라진다
  if (!P.nick(line[0])) P.linesReady.then(() => { if (!sc.dead && !held) armies(); }); sc.later(() => { if (!el.contains(document.activeElement)) go.focus({ preventScroll: true }); }, 350);
  return { el, close() { eye.disconnect(); sc.end(); el.remove(); } };
}
