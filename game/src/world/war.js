// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 싸움: 전투 열기, Battle에 넘길 값 만들기, 결과를 대륙에 옮기기, 성의 주인 바꾸기.
import { ROADS, TOWNS, roadZones, siegeZones, gateZones, nearest, countOf, afar, raids, against, goalOf, isGate, gatesOf } from './map.js';
import { T, ruleOf } from './const.js';
import { makeOff, menCap, gainXp, addLoyal, addMark, favorOf, grudgeOf, dropMark, isGreat, isLord, isSworn, byRank, LORD, vigorNow, vigorOf, setVigor, holdVigor, fit, serves, sow, swayable, ITEM } from './people.js';
import { Q, quality, vim, typeMul, quickBattle } from './quick.js';
import { odds } from './judge.js';
import { hash, frac, clamp } from './rand.js';
import { stand, keepStand, planFor, planTip, keepPlan } from './stand.js';
import { OFFICER } from '../data/officers.js';
import { troopOf } from '../data/books.js';
import { styleFor } from '../battle/choose.js';
import { flee, turnBack, rout, dash, removeArmy, enter, wander, readyIn, setMen, sumMen, standDown } from './march.js';
import { aiFate, joinForce } from './captives.js';
import { sizeOf, holdSize, manyIn, flight } from './folk.js';
import { seatOf } from './gates.js';
import { fought, bondBy, forget } from './pact.js';
import { tale } from './pactlines.js';
import { inherit } from './policy.js';
import * as L from './lines.js';

// ── 싸움 열기 ──
export function openField(w, a, b) {
  const s = w.s, me = s.player, swap = b.f === me || (a.f !== me && b.day0 < a.day0), [l, r] = swap ? [b, a] : [a, b];
  const ev = {
    t: 'battle', stop: true, id: `b${++s.count}`, day: s.day, kind: 'field', road: a.road, castle: null,
    attacker: l.day0 <= r.day0 ? 0 : 1, fs: [l.f, r.f], armies: [l.id, r.id], refuse: [],
  };
  // 물러나던 군대를 따라잡은 싸움. hunt는 쫓은 쪽(0 왼쪽, 1 오른쪽)이다. 그저 길에서 마주쳐 붙잡혔어도 같다. 우리가 쫓을 때는 은혜를 입은 적장도 군대를 돌릴 것이 없고, 적이 쫓을 때는 우리를 놓아준다
  const run = l.kind === 'retreat' ? 0 : r.kind === 'retreat' ? 1 : -1; if (run >= 0) { ev.hunt = 1 - run; ev.attacker = 1 - run; }
  if (l.f === me && run !== 1 && favor(w, ev)) return;
  begin(w, ev);
}
export function openSiege(w, a) {
  const s = w.s, me = s.player, castle = a.to, owner = s.castles[castle].f, left = owner !== me; // 플레이어가 지키면 성이 왼쪽
  const ev = {
    t: 'battle', stop: true, id: `b${++s.count}`, day: s.day, kind: 'siege', road: a.road, castle,
    attacker: left ? 0 : 1, fs: left ? [a.f, owner] : [owner, a.f], armies: left ? [a.id, null] : [null, a.id], refuse: [],
  };
  if (ev.fs[0] === me && favor(w, ev)) return;
  begin(w, ev);
}
function begin(w, ev) {
  const s = w.s;
  if (ev.fs[0] === s.player) {
    ev.n = countFor(s, ev); ev.name = L.battleName(ev); ev.text = L.battleOpens(s, ev);
    s.pending = ev; s.phase = 'battle'; w.emit(ev);
  } else { const set = setupOf(w, ev); applyOf(w, ev, quickBattle(set), set); }
}

// 성을 지키는 적 가운데 은혜를 입은 장수들. 여럿이어도 가장 강한 맨 앞의 한 명만 비켜 준다
export const grateful = (s, ids) => ids.filter(id => favorOf(s, id)).sort((x, y) => quality(makeOff(s, y)) - quality(makeOff(s, x)) || (x < y ? -1 : 1));
// 플레이어에게 은혜를 입은 적장은 한 번 비켜 준다. 싸움이 아예 사라지면 true.
function favor(w, ev) {
  const s = w.s, foe = sideOf(s, ev, 1), a = foe.army;
  if (a && favorOf(s, a.officers[0])) {               // 이끄는 장수가 군사를 돌린다
    const id = a.officers[0], m = favorOf(s, id), text = L.favorTurns(s, id, m, a);
    dropMark(s, id, m); s.tally.favors++; met(s, id, m);
    if (s.day > a.day0) turnBack(w, a); else flee(w, a, a.from);
    const own = s.armies.find(x => x.id === ev.armies[0]); if (own && own.meet) turnBack(w, own);
    w.tell('favor', text, { who: [id, m.to], big: true });
    w.emit({ t: 'favor', stop: true, id, to: m.to, how: 'turn', text });
    return true;
  }
  const kind = grateful(s, foe.ids)[0];
  if (!kind) return false;
  const m = favorOf(s, kind), alone = foe.ids.length === 1, text = alone ? L.favorOpens(s, kind, m, ev.castle) : L.favorRefuses(s, kind, m);
  dropMark(s, kind, m); s.tally.favors++; met(s, kind, m); ev.refuse.push(kind);
  w.tell('favor', text, { who: [kind, m.to], big: true });
  if (!alone) { ev.favor = { id: kind, to: m.to, text }; return false; }
  w.emit({ t: 'favor', stop: true, id: kind, to: m.to, how: 'open', text });
  takeEmpty(w, s.armies.find(x => x.id === ev.armies[0]), [kind]);
  return true;
}
// 사연 있는 적장을 다시 만난 날을 적는다
function met(s, id, m) { if (m && m.met === undefined) { m.met = s.day; s.tally.met++; } }

// ── 싸움에 나오는 두 쪽 ──
// men은 부대면 { 장수: 병사 }, 성이면 예비병의 수다. guard는 성에 정해 둔 { 장수: 병사 }, town은 주인 없는 성을 장수 없이 지키는 성 사람의 수
export function sideOf(s, ev, t) {
  const a = ev.armies[t] ? s.armies.find(x => x.id === ev.armies[t]) : null, c = a ? null : s.castles[ev.castle];
  const ids = (a ? a.officers : readyIn(s, ev.castle)).filter(x => !ev.refuse.includes(x));
  return { f: ev.fs[t], army: a, castle: a ? null : ev.castle, home: a && a.meet && !a.prey && s.castles[a.from].f === a.f ? a.from : null, ids, men: a ? a.men : c.troops, total: a ? a.troops : c.troops, guard: c && c.guard, town: c && c.f === null ? c.troops : 0 };
}
// 한쪽에서 나서는 장수 수. 양쪽 모두 셋이 넘으면 성의 크기만큼(작은 성과 길에서는 셋, 중간 성 넷, 큰 성 다섯), 이름난 적장이 있으면 다섯, 아니면 셋.
export function countFor(s, ev) {
  const a = sideOf(s, ev, 0), b = sideOf(s, ev, 1), human = ev.fs[0] === s.player;
  const great = b.ids.some(isGreat) || (!human && a.ids.some(isGreat));
  return manyIn(a.ids.length, b.ids.length, ev.kind === 'siege' ? holdSize(s, ev.castle) : 0, great);
}
// 상대와 땅, 지금 체력을 보고 나설 장수를 고른다. 센 사람부터 늘어놓는다. men이 { 장수: 병사 }면 저마다 이끄는 수를, 아니면 이끌 수 있는 수를 센다
export function bestLineup(s, ids, n, foes, zones, team, men = null) {
  const land = zones ? [zones[2], zones[team === 0 ? 1 : 3], zones[team === 0 ? 3 : 1]] : [], led = men && typeof men === 'object' ? men : null;
  const score = id => {
    const o = makeOff(s, id, foes, null), troop = o.troop;
    let v = quality(o) * vim(o) * Math.pow(((led ? led[id] || 0 : menCap(s.officers[id])) + Q.OWN) / (200 + Q.OWN), Q.MASS);
    if (foes.length) { let k = 0; for (const x of foes) k += typeMul(troop, troopOf(x, s.officers[x])); v *= k / foes.length; }
    if (!fit(s, id)) v *= T.VIGOR_LAST;
    land.forEach((z, k) => { const g = k ? .3 : 1; if (z.terrain === 'forest' && troop === 'bow') v *= 1 - .08 * g; });
    return o.target ? v * 1.15 : v;
  };
  return ids.map(id => [id, score(id)]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n).map(x => x[0]);
}
// ── 병사 나누기 ── 한 장수가 이끄는 병사는 언제나 제 한도(menCap)를 넘지 않는다
const room = (s, id) => menCap(s.officers[id]);
export const strongFirst = (s, ids) => bestLineup(s, ids, ids.length, [], null, 0);
// 병사 n명을 앞 장수부터 저마다의 한도까지 채운다. 차례를 주지 않으면 힘센 장수부터다
export function fillMen(s, ids, n, order = strongFirst(s, ids)) { const out = {}; let left = Math.max(0, Math.round(n)); for (const id of order) { out[id] = Math.min(left, room(s, id)); left -= out[id]; } return out; }
// 병사 n명을 저마다의 한도에 견주어 고르게 나눈다(남는 한두 명은 힘센 장수에게). 치러 나서는 군대에 쓴다: 진짜 전투로 재니 힘센 장수에게 몰아줄 때만큼 이기고 병사는 덜 잃는다(187판씩)
export function shareMen(s, ids, n) {
  const all = ids.reduce((a, id) => a + room(s, id), 0), out = {}; let left = clamp(Math.round(n), 0, all); const k = all ? left / all : 0;
  for (const id of ids) { out[id] = Math.floor(room(s, id) * k); left -= out[id]; } for (const id of strongFirst(s, ids)) if (left > 0 && out[id] < room(s, id)) { out[id]++; left--; } return out;
}
// 정해 준 { 장수: 병사 }를 한도와 있는 병사(total)에 맞춘다
export function trimMen(s, ids, men, total = Infinity) { const out = {}; let left = total; for (const id of ids) { out[id] = clamp(Math.round(+men[id] || 0), 0, Math.min(room(s, id), left)); left -= out[id]; } return out; }
// 성을 지킬 때(castle)와 우리 성으로 오는 길을 막아설 때(home) 함께 서는 성 사람. 성벽이 높고, 나서지 않는 장수가 많을수록 많이 모인다. 관문에는 사는 사람이 없다
function crowdOf(s, side, n) { const at = side.castle || side.home; return at && !isGate(at) ? Math.round(s.castles[at].wall * (side.castle ? ruleOf(s, 'MILITIA') : T.MILITIA_ROAD)) + clamp(side.ids.length - n, 0, T.FOLK_MAX) * T.FOLK_MAN : 0; }
// 나서는 장수들(line)이 이끄는 병사: { own 저를 따르는 병사, folk 함께 선 성 사람, all 둘을 더한 수 } 저마다 { 장수: 수 }.
// 나서는 장수들이 이끌고 남은 예비병은 이 싸움에 나서지 않는다. 싸우는 동안 빈자리가 채워지는 일은 없다. 성 사람은 처음부터 함께 서되, 저마다의 한도에서 빈자리만 고르게 채운다.
export function ranks(s, side, line, n = line.length) {
  const own = typeof side.men === 'number' ? (side.guard && line.every(id => side.guard[id] > 0) ? trimMen(s, line, side.guard, side.men) : side.castle ? fillMen(s, line, side.men, line) : shareMen(s, line, side.men)) : trimMen(s, line, side.men), folk = {}, all = {};
  const gaps = line.map(id => [id, room(s, id) - own[id]]).sort((a, b) => a[1] - b[1]); let left = crowdOf(s, side, n);
  gaps.forEach(([id, gap], k) => { folk[id] = Math.min(gap, Math.floor(left / (gaps.length - k))); left -= folk[id]; }); for (const id of line) all[id] = own[id] + folk[id];
  return { own, folk, all };
}
// 그 편에서 나설 장수. 성을 지킬 사람을 정해 두었으면(guard) 그 가운데에서 고른다
export function lineOf(s, side, n, foes, zones, team) {
  const set = side.guard ? side.ids.filter(id => side.guard[id] > 0) : [];
  return bestLineup(s, set.length ? set : side.ids, n, foes, zones, team, set.length ? side.guard : side.men);
}
// 성을 지킬 사람과 병사를 정해 둔다(플레이어의 성). men이 비었으면 정한 것을 지운다. → { ok, why }
export function setGuard(s, castle, men) {
  const c = s.castles[castle], no = why => ({ ok: false, why }); if (!c || c.f !== s.player) return no('우리 성이 아님');
  const ids = Object.keys(men || {}).filter(id => c.officers.includes(id) && men[id] > 0); if (!ids.length) { delete c.guard; return { ok: true, why: '' }; }
  if (ids.length > T.PARTY) return no(`성을 지키는 장수는 ${T.PARTY}명까지`);
  c.guard = trimMen(s, ids, men, c.troops); return { ok: true, why: '' };
}
// 그 성을 지금 치면 누가 얼마로 지키나. set 직접 정했는지, men { 장수: 이끌 예비병 }, folk { 장수: 함께 설 성 사람 }, limit { 성에 있는 장수: 한도 }, troops 예비병, rest 나서지 않고 남는 예비병, crowd 모이는 성 사람
export function guardOf(s, castle) {
  const c = s.castles[castle], ids = readyIn(s, castle), side = { ids, men: c.troops, castle, guard: c.guard }, line = lineOf(s, side, T.PARTY, [], null, 1), r = ranks(s, side, line, T.PARTY);
  return { set: !!(c.guard && ids.some(id => c.guard[id] > 0)), officers: line, men: r.own, folk: r.folk, limit: Object.fromEntries(ids.map(id => [id, room(s, id)])), troops: c.troops, rest: c.troops - sumMen(r.own), crowd: crowdOf(s, side, Math.min(T.PARTY, ids.length)) };
}
const witOf = (s, ids) => ids.reduce((m, id) => Math.max(m, makeOff(s, id).int), 0);

// 싸우기 앞서 두 편의 형편을 본 것: trap 십면매복으로 길을 막을 만한가(뚜렷이 앞서고, 이긴 뒤 놓치기 아까운 적장이 있다. 군주는 마지막 성에서만 잡히고 이름난 말을 탄 장수는 뚫고 나간다), sour 이간계가 통할 이름난 적장이 있나
const noted = id => !!OFFICER[id].famous || isGreat(id);
function readFoe(s, ev, side, t, foes) {
  const L = foes.filter(noted), prize = L.filter(id => !isLord(id) && !s.officers[id].items.some(x => ITEM[x]?.kind === 'horse')); let trap = false;
  if (prize.length) { const siege = ev.kind === 'siege', a = siege ? ev.attacker : 0, p = odds(s, side[a], side[1 - a], siege ? ev.castle : null); trap = (t === a ? p : 1 - p) > T.AMBUSH; }
  return { trap, sour: L.some(id => swayable(s, id) && s.officers[id].loyal < T.SOW_LOYAL) };
}
export function tacticFor(ids, wit, foeWit, zones, castleSide, roll, { trap = false, sour = false } = {}) {
  const mid = zones[2].terrain, smart = clamp((wit - 70) / 25, 0, 1), sly = ids.some(id => OFFICER[id].habit === 'trick');
  // 진짜 엔진에서 재 보니 다섯 가지가 비슷하게 도움이 된다. 그래서 책사의 지력과 땅에 맞는 것이 조금 앞서게만 한다
  const v = {
    hwagong: (.55 + .5 * smart) * (mid === 'ford' ? .5 : 1), yeonno: (.6 + .6 * smart) * (mid === 'forest' ? .5 : 1),
    gyeokmun: castleSide ? 1.12 : .9, heobo: sly ? .9 : .4, bangye: wit > foeWit + 4 ? 1.1 : .4,
    ...(trap && { simmyeon: 1.8 + 1.9 * smart }), ...(sour && { igan: 1.4 + 2 * smart }),       // 이 둘은 쓸 까닭이 있을 때만 떠올린다. 싸움을 이기게 하지는 않고 이긴 뒤의 일을 바꾼다
  };
  const keys = Object.keys(v);
  if (roll === undefined) return keys.sort((a, b) => v[b] - v[a])[0];
  let r = roll * keys.reduce((a, k) => a + v[k], 0);
  for (const k of keys) if ((r -= v[k]) <= 0) return k;
  return 'gyeokmun';
}

// 주인 없는 성의 성 사람들을 전투에 세우는 모양(battle/lab.js의 mobs). 성문 앞에 서서 지키고 먼저 나오지 않는다. 몇 안 되면 모두 창을 든다
const townsmen = n => { const b = n >= 24 ? Math.round(n * T.TOWN.bows) : 0, one = (troop, n) => ({ troop, n, lead: T.TOWN.lead, lv: T.TOWN.lv, act: 'hold' }); return [one('spear', n - b), ...(b ? [one('bow', b)] : [])]; };
// 그 싸움이 벌어지는 다섯 구역. 관문에는 거리와 관청 대신 문 너머의 길이 있다
export function zonesOf(s, ev) { if (ev.kind === 'siege') return isGate(ev.castle) ? gateZones(ev.road, ev.castle, ev.attacker) : siegeZones(ev.attacker); const [a, b] = ev.armies.map(id => s.armies.find(x => x.id === id)); return roadZones(ev.road, !a ? ROADS[ev.road].a : b && b.from === a.from && b.prey === a.id ? a.to : a.from); }      // 뒤에서 따라잡혔으면 달아나던 쪽을 등진다
// 적이 첫 판에 설 진. 둘째 판부터 전투가 고르는 것과 같은 규칙이고(battle/choose.js의 styleFor), 미리 정해 두어야 전투 준비 화면에 보인다. 전투는 적힌 대로 첫 판에 세운다.
// 적의 맨 앞 두 장수와, 적이 짐작하는 우리 두 장수(best)를 본다: 우리가 화면에서 장수나 병사를 이리저리 바꿔 보아도 적의 진은 그대로다. 어려움의 적은 우리가 지난 전투에 선 진까지 안다. 싸움을 배운 적 없는 성 사람들은 두 겹으로만 선다
function foePlan(w, ev, side, best, n, zones, seed) {
  if (side[1].town) return { style: 'base' };
  const s = w.s, z = zones[2], who = t => { const men = ranks(s, side[t], best[t], n).all; return best[t].slice(0, T.PER).map(id => ({ id, troop: troopOf(id, s.officers[id]), men: men[id] })); };
  return styleFor({ me: who(1), foe: who(0), land: z.terrain, up: z.up == null ? 0 : z.up === 1 ? 1 : -1, keep: z.terrain === 'gate' && ev.attacker === 0, level: w.difficulty, last: s.plan || null, seed, no: 0, t: 1 });
}
// new Battle(...)에 그대로 넘기는 값. pick = { officers:[나설 순서], men:{ 장수: 병사 }, plan 진, tactic, post } 는 플레이어가 고른 것. men을 빼면 성은 힘센 장수부터 채우고, 부대는 이끌고 온 그대로다.
// sides[t].troops[k]는 그 장수가 이끄는 병사(own[k])와 함께 선 성 사람(folks[k])을 더한 수다. 우리 쪽에는 total 나눌 수 있는 병사, rest 나서지 않는 병사, limit { 장수: 한도 }, bench 나서지 않는 장수가 더 있다
export function setupOf(w, ev, pick) {
  pick = pick || {};
  const s = w.s, side = [sideOf(s, ev, 0), sideOf(s, ev, 1)], n = countFor(s, ev), human = ev.fs[0] === s.player;
  const zones = zonesOf(s, ev), seed = hash(s.seed, ev.id, ev.day);
  const best = [0, 1].map(t => lineOf(s, side[t], n, side[1 - t].ids, zones, t));
  const own = human && pick.officers ? [...new Set(pick.officers)].filter(id => side[0].ids.includes(id)).slice(0, n) : [];
  const line = [own.length ? own : best[0], best[1]], per = line[0].length > 1 && (line[1].length > 1 || side[1].town) ? T.PER : 1, wit = side.map(x => witOf(s, x.ids)), foe = [0, 1].map(t => readFoe(s, ev, side, t, best[1 - t]));
  const sides = [0, 1].map(t => {
    const mine = t === 0 && human, given = mine && pick.men ? { ...side[t], men: trimMen(s, line[t], pick.men, side[t].total), guard: null } : mine && own.length && side[t].castle && !side[t].guard ? { ...side[t], men: fillMen(s, line[t], side[t].men) } : side[t];
    const deal = ranks(s, given, line[t], n), castleSide = ev.kind === 'siege' && t !== ev.attacker, of = m => line[t].map(id => m[id]);
    const off = id => stand(s, makeOff(s, id, line[1 - t], ev.fs[1 - t]), mine, pick);
    const r = {
      faction: ev.fs[t], human: mine, officers: line[t].map(off), troops: of(deal.all), own: of(deal.own), folks: of(deal.folk), folk: sumMen(deal.folk),      // folk: troops 가운데 성 사람의 수
      plan: mine ? planFor(s, pick) : human ? foePlan(w, ev, side, best, n, zones, seed) : null,      // 컴퓨터끼리의 싸움에는 진이 없다: 빠른 계산이 두 편을 똑같이 본다
      // 군사기는 부릴 병사가 있어야 쓴다: 병사를 거의 잃고 달아나던 군대에는 없다
      tactic: mine ? pick.tactic || null : sumMen(deal.all) < T.MEN_MIN * line[t].length ? null : tacticFor(best[t], wit[t], wit[1 - t], zones, castleSide, frac(s.seed, ev.id, 'tactic', t), foe[t]),
      wit: wit[t],
    };
    if (side[t].town) { r.mobs = townsmen(side[t].town); r.tactic = null; }
    if (mine) {
      r.total = side[t].total; r.rest = side[t].total - sumMen(deal.own); r.limit = Object.fromEntries(side[t].ids.map(id => [id, room(s, id)])); r.crowd = crowdOf(s, side[t], Math.min(n, line[t].length));
      r.bench = side[t].ids.filter(id => !line[t].includes(id)).map(id => ({ off: off(id), troops: side[t].army ? side[t].men[id] || 0 : Math.min(room(s, id), side[t].total) }));
      r.advice = { officers: best[t], plan: planTip({ who: best[t].map(id => ({ troop: troopOf(id, s.officers[id]), men: deal.all[id] })), land: zones[2].terrain, keep: castleSide }), tactic: tacticFor(best[t], wit[t], side[1 - t].town ? Infinity : wit[1 - t], zones, castleSide, undefined, foe[t]) };      // 성 사람은 군사기를 쓰지 않으니 반계를 권하지 않는다
    }
    return r;
  });
  return {
    seed, kind: ev.kind, zones, attacker: ev.attacker, sides, per, difficulty: w.difficulty, cap: T.CAP_ROUNDS,
    wall: ev.kind === 'siege' ? s.castles[ev.castle].wall : 0, size: ev.kind === 'siege' ? sizeOf(s, ev.castle) : 0, ...(ev.kind === 'siege' && isGate(ev.castle) && { gate: true }), n, name: L.battleName(ev),
  };
}

// ── 결과 옮기기 ──
// 전투 결과를 다루기 쉬운 모양으로 고친다. troops는 [{id: 남은 병사}, {...}], full은 [{id: 처음 병사}, {...}](없으면 set의 수), hp는 [{id: 남은 체력 0~1}, {...}] 이다.
// → gave[t]와 kept[t]: 장수마다 이끌고 나선 제 병사와 남은 제 병사, lost와 folk: 쓰러진 우리 병사와 성 사람, bouts의 off와 fell은 언제나 목록이다(둘씩 싸운 판)
function tidy(s, r, set) {
  let went = 0; const gave = [{}, {}], kept = [{}, {}], lost = [0, 0], folk = [0, 0], list = v => (Array.isArray(v) ? v : v === null || v === undefined ? [] : [v]).map(x => (x && typeof x === 'object' ? x.id : x));
  for (const t of [0, 1]) set.sides[t].officers.forEach((o, k) => {
    const S = set.sides[t], first = ((r.full || [])[t] || {})[o.id], had = Number.isFinite(first) ? Math.max(0, Math.round(first)) : S.troops[k], bare = !S.troops[k], ghost = bare ? Math.max(1, had) : 0, all = bare ? 0 : had, own = bare ? 1 : (S.own ? S.own[k] : S.troops[k]) / S.troops[k];
    const src = (r.troops || [])[t] || {}, v = Array.isArray(src) ? src[k] : src[o.id], n = v && typeof v === 'object' ? v.left ?? v.n : v, left = Number.isFinite(n) ? Math.max(0, Math.round(n) - ghost) : all;
    // ghost: 병사 없이 나선 장수에게 엔진이 붙여 주는 한 명. 없던 사람이니 세지 않는다
    // 우리 병사와 성 사람은 섞여 서 있었으므로 선 수에 견주어 나눈다. 싸우다 우리 편이 된 적병(left가 처음보다 많은 만큼)은 한도까지 우리 병사가 된다
    const held = Math.min(left, all), mine = Math.round(all * own), stay = Math.round(held * own); gave[t][o.id] = mine; kept[t][o.id] = Math.min(room(s, o.id), stay + left - held); lost[t] += mine - kept[t][o.id]; folk[t] += (all - mine) - (held - stay); went += all;
  });
  // 장수 없이 지킨 성 사람: 남은 수. 전투가 적어 주지 않았으면 그대로 남은 것으로 본다
  const town = [0, 1].map(t => { const S = set.sides[t], had = S.officers.length ? 0 : (S.mobs || []).reduce((n, m) => n + m.n, 0), n = (r.mobs || [])[t], left = Number.isFinite(n) ? clamp(Math.round(n), 0, had) : had; folk[t] += had - left; went += had; return left; });
  const team = id => (gave[0][id] !== undefined ? 0 : gave[1][id] !== undefined ? 1 : -1), bouts = [];
  for (const l of r.log || []) {
    const off = l.off || l.ids || l.officers || l.who || [l.a, l.b]; if (!off || off.length < 2) continue;
    const [x, y] = [0, 1].map(t => list(off[t]).filter(id => team(id) === t)); if (!x.length || !y.length) continue;
    bouts.push({ off: [x, y], winner: l.winner === 0 || l.winner === 1 ? l.winner : -1, fell: list(l.fallen).filter(Boolean), how: l.how });
  }
  const fallen = [0, 1].map(t => [...new Set(((r.fallen || [])[t] || []).filter(id => team(id) === t))]);
  // 한 판이라도 싸운 장수, 이간계의 덕을 보는 편 { back 상대의 것을 반계로 되돌렸나, wit 꾀를 낸 책사의 지력 }
  const fought = [0, 1].map(t => [...new Set(((r.fought || [])[t] || bouts.flatMap(b => b.off[t])).filter(id => team(id) === t))]), igan = [0, 1].map(t => { const g = (r.igan || [])[t]; return g ? { back: !!g.back, wit: Number.isFinite(g.wit) ? g.wit : set.sides[t].wit } : null; });
  const hp = [0, 1].map(t => Object.fromEntries(Object.entries((r.hp || [])[t] || {}).filter(([id, k]) => team(id) === t && Number.isFinite(k)).map(([id, k]) => [id, clamp(k, 0, 1)])));
  return { winner: r.winner === 0 || r.winner === 1 ? r.winner : -1, gave, kept, lost: lost.map(n => Math.max(0, n)), folk: folk.map(n => Math.max(0, n)), went, hp, bouts, fallen, fought, igan, rounds: r.rounds || bouts.length, gate: !!(r.gate || r.gateBroken), town };
}

// 전투 결과를 대륙에 옮긴다. set은 그 전투에 쓴 값(없으면 결과를 보고 다시 만든다).
export function applyOf(w, ev, result, set) {
  const s = w.s, me = s.player, human = ev.fs[0] === me, siege = ev.kind === 'siege', def = 1 - ev.attacker, door = siege && isGate(ev.castle);      // door 관문에서 싸웠다
  if (!set) { const ids = Object.keys((result.troops || [])[0] || {}), p = human && ev.pick; set = setupOf(w, ev, { officers: ids, men: p && ids.every(id => id in p.men) ? p.men : undefined }); }   // ev.pick: 플레이어가 마지막으로 정한 병사(world.js의 battleSetup)
  const side = [sideOf(s, ev, 0), sideOf(s, ev, 1)], r = tidy(s, result, set), win = r.winner, day = s.day;
  const out = { winner: win, news: [], captives: [], taken: null, lost: null, levels: [], marks: [], freed: [], jailed: [], escaped: [], men: r.lost, folk: r.folk, vigor: [{}, {}], foe: ev.fs[1] };
  const say = (text, kind, more) => { if (!text) return; out.news.push(text); w.tell(kind || 'battle', text, more); };
  if (human) { s.pending = null; s.phase = 'flow'; s.fought = s.day; keepPlan(s, result.plan, ev.pick?.plan); keepStand(s, ev.pick, result.post); }      // 마지막으로 쓴 진과 자리. 다음 전투 준비에서 먼저 골라져 있다(판과 판 사이에 바꾼 것은 전투가 result.plan과 result.post로 알려 준다)

  // 병사. 쓰러진 병사는 끝이다. 부대에서는 나서지 않은 장수의 병사가 그대로 남는다. 성에서는 나선 장수들이 이끈 만큼을 먼저 빼 두고, 성을 지켰으면 살아남은 만큼을 뒤에서 돌려놓는다(resting). 성이 떨어지면 싸우지 않은 예비병만 이긴 쪽으로 간다
  for (const t of [0, 1]) if (side[t].army) {
    const a = side[t].army, men = { ...a.men, ...r.kept[t] }, line = Object.keys(r.kept[t]), rest = a.officers.filter(id => !line.includes(id)); let more = a.troops - sumMen(r.gave[t]) - rest.reduce((n, id) => n + (a.men[id] || 0), 0);
    if (more < 0) for (const id of [...rest].reverse()) { const k = Math.min(men[id] || 0, -more); men[id] = (men[id] || 0) - k; more += k; }                  // 싸우기 앞서 병사를 옮겨 이끌었으면 나서지 않은 장수에게서 그만큼 덜고, 남겨 두었으면 빈자리에 채운다
    else for (const id of [...rest, ...line]) { const k = Math.min(more, room(s, id) - (men[id] || 0)); if (k > 0) { men[id] = (men[id] || 0) + k; more -= k; } }
    setMen(a, Object.fromEntries(a.officers.map(id => [id, men[id] || 0])));
  } else { const c = s.castles[ev.castle]; c.troops = side[t].town ? r.town[t] : Math.max(0, c.troops - sumMen(r.gave[t])); }
  // 장수의 체력. 싸우고 남은 만큼이 그대로 이어진다. 나서지 않은 장수는 그대로다(전투가 적어 준 수의 끝자리가 조금 다른 것은 그대로로 본다)
  for (const t of [0, 1]) for (const id of side[t].ids) {
    const was = vigorNow(s, id), left = r.fallen[t].includes(id) ? T.VIGOR_FELL : r.hp[t][id]; if (left !== undefined && left < was - .004) setVigor(s, id, Math.max(T.VIGOR_FELL, left));
    if (set.sides[t].officers.some(o => o.id === id)) out.vigor[t][id] = { was };
  }

  // 얼마나 맞붙었나(0~1): 쓰러진 사람의 몫과 장수들이 잃은 체력을 더해 1/XP_REAL을 넘거나, 장수가 하나라도 쓰러졌으면 1. 나서자마자 물러난 싸움에서는 어느 쪽도 배우지 않고, 성벽과 고을과 이간계도 이만큼만 움직인다
  const worn = t => { const l = Object.entries(out.vigor[t]); return l.length ? l.reduce((n, [id, v]) => n + v.was - vigorNow(s, id), 0) / l.length : 0; };
  const heat = r.fallen.some(l => l.length) ? 1 : clamp(T.XP_REAL * ((r.lost[0] + r.lost[1] + r.folk[0] + r.folk[1]) / Math.max(1, r.went) + Math.max(worn(0), worn(1))), 0, 1);

  // 이긴 쪽에서 앞장선 장수. 부대를 이끌었어도 나서지 않은 사람은 부르지 않는다. 결과 화면의 일등 공신과 같은 셈이다: 이긴 판 10, 적장이 쓰러졌으면 5를 더하고, 늦은 판일수록 조금 더 친다
  const feat = id => r.bouts.reduce((v, b, k) => v + (b.winner === win && b.off[win].includes(id) ? 10 + 5 * b.fell.filter(x => b.off[1 - win].includes(x)).length + k * .1 : 0), 0), might = id => quality(makeOff(s, id));
  const hero = win < 0 ? null : set.sides[win].officers.map(o => o.id).sort((x, y) => feat(y) - feat(x) || might(y) - might(x) || (x < y ? -1 : 1))[0] || null; out.hero = hero;

  // 길에서 이겼지만 장수가 모두 지친 군대(체력이 떠날 수 있는 60%에 못 미친다). 이대로 성을 치면 거의 진다. 컴퓨터는 군대를 돌리고, 우리 군대는 다음 날 어떻게 할지 묻는다(world.js의 nextDay)
  const champ = siege || win < 0 ? null : side[win].army, spent = !!champ && raids(champ) && !champ.officers.some(id => fit(s, id));

  // 경험, 충성, 싸운 기록
  // 저보다 센 적과 싸우면 많이 배우고, 훨씬 약한 적에게서는 조금만 배운다. 늘 같은 다섯만 앞세워도 저 혼자 끝없이 앞서지 않는다
  const mean = [0, 1].map(t => set.sides[t].officers.reduce((n, o) => n + s.officers[o.id].lv, 0) / Math.max(1, set.sides[t].officers.length));
  for (const t of [0, 1]) for (const id of side[t].ids) {
    const line = set.sides[t].officers.some(o => o.id === id), o = s.officers[id];
    let xp = line ? T.XP_JOIN : T.XP_BENCH; if (win === t) xp += T.XP_VICTORY;
    for (const b of r.bouts) if (b.off[t].includes(id)) { if (b.winner === t) { xp += T.XP_BOUT + (b.fell.some(x => b.off[1 - t].includes(x)) ? T.XP_FELL : 0); o.wins++; } else { xp += T.XP_LOST; if (b.winner >= 0) o.losses++; } }
    const up = gainXp(s, id, xp * heat * clamp(1 + T.XP_GAP * (mean[1 - t] - o.lv), ...T.XP_GAP_MUL)); if (up && t === 0 && human) out.levels.push(up);
    if (win >= 0) addLoyal(s, id, win === t ? T.LOYAL_WIN : T.LOYAL_LOSE);
  }
  if (human) {
    s.tally.battles++; s.tally[win === 0 ? 'wins' : win === 1 ? 'losses' : 'draws']++; s.tally[!siege ? 'fields' : def === 0 ? 'defends' : 'attacks']++;
    for (const id of side[1].ids) { s.officers[id].met++; for (const m of s.officers[id].marks) if (m.me) met(s, id, m); }
    const a = side[0].army, heads = a ? a.officers.filter(id => isLord(id) || !ev.fs[1] || !r.fallen[0].includes(id)) : [];      // 져서 쓰러진 장수는 붙잡히고 그 병사는 흩어진다. 군주만 몸을 피한다
    say(L.outcome(s, ev, win, hero, spent, a && { men: heads.reduce((n, id) => n + (a.men[id] || 0), 0), heads: heads.length, whole: !r.lost[0] && heads.length === a.officers.length }), siege && ev.attacker === 1 && win === 1 ? 'castle' : 'battle', { who: win === 0 && hero ? [hero] : [], castle: ev.castle, big: true, win });
  }

  // 사로잡힌 장수: 전투에서 이긴 쪽만 데려간다. 군주는 마지막 성이 떨어질 때만 잡힌다.
  const lose = win < 0 ? -1 : 1 - win, taker = win < 0 ? null : ev.fs[win], fell = lose < 0 || !taker ? [] : r.fallen[lose];      // 성 사람들은 쓰러진 장수를 잡아 두지 않는다. 제 군대와 함께 돌아간다
  const falls = siege && win === ev.attacker, last = falls && !door && countOf(s, ev.fs[def]) === 1;
  // 싸운 두 군주는 멀어진다(pact.js). 우리가 끼었으면 무슨 일이 있었는지도 적어 둔다
  const us = ev.fs[ev.attacker] === me; fought(s, ev.fs[0], ev.fs[1], siege, f => (!siege ? tale.road(ROADS[ev.road].name) : falls ? (us ? tale.weTook(ev.castle) : tale.took(f, ev.castle)) : us ? tale.weFailed(ev.castle) : tale.failed(f, ev.castle)));
  const caught = fell.filter(id => !isLord(id) || (last && ev.fs[lose] !== me)), by = {};
  if (last && ev.fs[def] !== me) for (const id of side[def].ids) if (isLord(id) && !caught.includes(id)) caught.push(id);
  for (const b of r.bouts) if (b.winner === win) for (const id of b.fell) if (b.off[1 - win].includes(id)) by[id] = b.off[win][hash(s.seed, ev.id, 'by', id) % b.off[win].length];
  for (const id of caught) pull(s, side[lose], id);
  for (const id of fell) if (!caught.includes(id)) out.escaped.push(id);

  // 이간계: 싸우고도 붙잡히지 않은 상대 장수의 마음이 멀어진다. 반계에 되돌아온 것이면 꾀를 낸 쪽의 장수가 흔들린다. 결과 화면은 누구인지만 말한다(out.sway, 우리 것이 되돌아왔으면 out.swayBack)
  for (const t of [0, 1]) if (r.igan[t]) {
    const shaken = sow(s, r.fought[1 - t].filter(id => !caught.includes(id)), r.igan[t].wit, heat); if (!human || !shaken.length) continue; const back = t === 1 && r.igan[1].back;
    (out.sway ||= []).push(...shaken); if (back) out.swayBack = true; say(L.swayed(shaken, t === 0 ? 'foe' : back ? 'back' : 'ours', ev.fs[1]), 'battle', { who: shaken });
  }

  // 플레이어 장수에게 거듭 진 적장은 설욕을 벼른다
  if (human) for (const b of r.bouts) if (b.winner === 0) for (const id of b.off[1]) if (!caught.includes(id)) for (const x of b.off[0]) {
    const o = s.officers[id]; o.beat[x] = (o.beat[x] || 0) + 1;
    if (o.beat[x] === T.BEATEN && !grudgeOf(s, id) && !favorOf(s, id) && !isLord(id)) { addMark(s, id, 'grudge', x, L.whyBeaten(x), day); out.marks.push({ id, kind: 'grudge', to: x }); }
  }

  // 부대와 성
  let jailAt = !door ? ev.castle : win < 0 ? null : seatOf(s, ev.castle, ev.fs[win]);      // 관문에는 옥이 없다. 가장 가까운 성으로 보낸다
  let had = null; if (falls) {
    const a = side[ev.attacker].army, mine = a.f === me; had = new Set(s.news); const got = takeCastle(w, ev.castle, a, out, mine ? ev.refuse : [], r.kept[def]);
    if (ev.fs[def] === me) { out.lost = ev.castle; if (!door) s.tally.lost++; } else if (mine) { out.taken = ev.castle; if (!door) s.tally.taken++; }
    if (human && mine) tellFirst(s, had, () => say(L.castleFell(s, ev, got), 'castle', { castle: ev.castle, big: true }));      // 우리가 잃은 성은 싸움의 첫 소식이 이미 말했다(outcome)
    if (mine && ev.fs[def] && !countOf(s, ev.fs[def])) out.news.push(L.forceFalls(s, ev.fs[def]));       // 마지막 성을 얻어 한 세력이 사라졌다
  } else if (siege) {
    const c = s.castles[ev.castle], a = side[ev.attacker].army; c.troops += sumMen(r.kept[def]);
    const crack = ruleOf(s, 'SIEGE_WALL');      // 싸워 보지도 않고 물러났으면 성벽도 고을도 그대로다. 부서진 성문은 언제나 센다
    c.wall = Math.max(0, c.wall - Math.round(crack * heat) - (r.gate ? crack : 0)); if (heat) flight(s, ev.castle, T.POP_SIEGE * heat);
    if (!a.officers.length) scatter(w, a); else if (win === def) rout(w, a, side[def].ids, ev.castle); else turnBack(w, a);
  } else {
    if (win >= 0) { const a = side[win].army, own = c => s.castles[c].f === a.f && !isGate(c); jailAt = own(a.from) ? a.from : own(a.to) ? a.to : (nearest(a.from, own) || {}).id || null; }
    for (const t of [0, 1]) {
      const a = side[t].army, foe = side[1 - t].army; if (!a.officers.length) { scatter(w, a); if (side[t].home && win === 1 - t) foe.broke = side[t].home; continue; }
      if (win === t && !a.meet && !(spent && a.f !== me)) { if (spent) a.ask = true; continue; }     // 이긴 부대는 가던 길을 간다
      if (win === 1 - t && !side[t].home) { rout(w, a, side[win].ids); continue; }      // 길에서 졌다: 달아난다
      if (a.kind === 'retreat') continue;                                               // 승부가 나지 않았으면 물러나던 군대는 가던 길을 간다
      turnBack(w, a);
      // 길을 막다 진 부대는 쫓기듯 성으로 돌아와, 뒤따라온 적을 성에서 한 번 더 막는다
      if (side[t].home && win === 1 - t && a.to === side[t].home) {
        homeFirst(s, a, foe); foe.broke = a.to;
        const was = a.troops; setMen(a, Object.fromEntries(a.officers.map(id => [id, Math.round((a.men[id] || 0) * (1 - T.ROUT))]))); const gone = was - a.troops; if (human && gone >= 10) say(L.routed(gone, t === 0), 'battle', { castle: a.to });
      }
    }
  }
  // 남의 싸움은 우리와 맞닿은 곳의 일과 큰 성이 넘어간 일만 소식으로 전한다
  if (!human) tellFirst(s, had, () => w.tell('war', siege ? L.aiSiege(s, ev, win) : L.aiField(s, ev, win), { castle: ev.castle, big: falls && !door, far: siege ? afar(s, ev.castle) && !(falls && sizeOf(s, ev.castle) === 2) : afar(s, ROADS[ev.road].a) && afar(s, ROADS[ev.road].b) }));

  // 잡은 장수를 어떻게 할지
  if (human && win === 0) {
    for (const id of caught) { hold(s, id, me, jailAt, by[id] || hero, ev); out.captives.push(id); s.captives.push(id); }
    if (caught.length) say(L.caught(caught), 'captive', { who: caught, big: true });
  } else for (const id of caught) {
    hold(s, id, taker, jailAt, by[id] || hero, ev);
    const line = aiFate(w, id, taker, jailAt); if (human) { out.jailed.push(id); out.news.push(line); }
  }
  if (human) {
    for (const id of out.escaped) say(s.officers[id].f === me ? L.ourLordEscapes(id) : L.lordEscapes(id), 'battle', { who: [id] });
    for (const u of out.levels) say(L.levelUp(u), 'level', { who: [u.id], big: !!u.points });
    for (const m of out.marks) say(L.newMark(s, m), 'mark', { who: [m.id, m.to] });
  }
  for (const t of [0, 1]) for (const id of Object.keys(out.vigor[t])) { if (s.officers[id].state === 'dead') delete out.vigor[t][id]; else out.vigor[t][id] = { was: out.vigor[t][id].was, ...vigorOf(s, id) }; }
  after(w);
  return out;
}
// 장수를 부대나 성에서 빼낸다. 그를 따르던 병사는 흩어진다
function pull(s, side, id) {
  if (side.army) { const a = side.army, { [id]: _, ...men } = a.men; a.officers = a.officers.filter(x => x !== id); setMen(a, men); }
  else { const c = s.castles[side.castle]; c.officers = c.officers.filter(x => x !== id); }
}
export function hold(s, id, f, castle, by, ev) {
  const o = s.officers[id]; holdVigor(s, id);                                      // 옥에서는 체력이 차지 않는다
  o.state = 'captive'; o.held = f; o.at = castle; o.army = null; o.job = null; o.by = by; o.since = s.day; o.place = ev ? L.placeOf(ev) : null; o.soft = 0; o.stay = false;
}
// 길을 막던 부대는 뒤따라오는 적보다 늦지 않게 성에 들어간다
const homeFirst = (s, a, foe) => { a.day1 = Math.min(a.day1, Math.max(s.day, foe.day1)); };
// 장수를 모두 잃은 부대는 사라진다
const scatter = (w, a) => removeArmy(w.s, a);

// 부대 a가 성을 차지한다. 지키던 장수는 저를 따르던 병사(keep = { 장수: 병사 })를 데리고 가까운 자기 성으로 달아나고, 성에 남은 예비병은 이긴 쪽에 들어온다.
// 관문이면 옮길 금도 사람도 없어 장수와 병사만 오간다. 성 하나를 잃은 것과 달라서 두 세력의 장수들이 흔들리지도 않는다.
// friends: 은혜를 갚으려고 우리와 싸우지 않은 장수. 달아나지 않고 남아서 기다린다. 군주와, 살아 있는 군주의 의형제는 제 편으로 돌아간다. gone: 떠나는 사람의 몫
export function takeCastle(w, id, a, out = { freed: [], captives: [] }, friends = [], keep = {}, gone = T.POP_FALL) {
  const s = w.s, c = s.castles[id], old = c.f, town = !isGate(id), bound = x => isLord(x) || (isSworn(x, LORD[old]) && countOf(s, old) > 1);
  const wait = c.officers.filter(x => friends.includes(x) && !bound(x)), runners = byRank(s, [...c.officers.filter(x => !wait.includes(x)), ...(c.guests || [])]), jailed = c.jailed;
  const got = { men: c.troops, gold: Math.round(c.gold * ruleOf(s, 'LOOT')) }; bondBy(s, a.f, old, town ? T.BOND_TAKE : T.BOND_TAKE / 2);
  c.jailed = []; c.officers = []; delete c.guard; delete c.guests; if (town) c.was = old; c.f = a.f; c.troops = got.men; c.gold = got.gold; c.since = s.day;
  if (town) c.farm = Math.max(10, c.farm - T.SACK_FARM); c.wall = Math.max(10, c.wall - (town ? T.SACK_WALL : T.SACK_WALL / 2));
  flight(s, id, gone, true); a.meet = false; enter(w, a, id, town); standDown(w, id); if (town) inherit(s, id); const cell = town ? id : seatOf(s, id, a.f);
  if (a.f === s.player) for (const x of s.armies) if (against(s, x, a.f) && goalOf(x) === id) x.late = true;     // 옛 주인을 치러 오던 적이 이제 우리를 친다. 다음 날 편지로 알린다
  for (const x of wait) {
    hold(s, x, a.f, cell, x, { kind: 'siege', castle: id }); s.officers[x].stay = true; s.captives.push(x); out.captives.push(x);
    const line = L.waited(x); if (out.news) out.news.push(line); w.tell('captive', line, { who: [x], castle: id, big: true });
  }
  if (runners.length) {
    if (countOf(s, old)) {
      const b = { id: `a${++s.count}`, f: old, kind: 'retreat', path: [id, id], leg: 0, from: id, to: id, road: -1, officers: runners, men: {}, troops: 0, gold: 0, day0: s.day, day1: s.day, meet: false }; setMen(b, Object.fromEntries(runners.map(x => [x, keep[x] || 0])));
      for (const x of runners) { const o = s.officers[x]; holdVigor(s, x); o.state = 'march'; o.at = null; o.army = b.id; o.job = null; }
      b.beat = { by: [...a.officers], day: s.day, at: id, hot: true }; s.armies.push(b); flee(w, b, id); dash(s, b);
    } else for (const x of runners) wander(s, x);
  }
  if (!town) { const A = s.ai[a.f]; if (A) A.next = Math.min(A.next, s.day + T.GATE_REST); return got; }      // 관문을 얻은 군주는 오래 쉬지 않고 그 너머를 노린다
  // 옥에 있던 장수: 자기편이면 풀려나고, 플레이어가 차지했으면 어떻게 할지 고른다
  for (const x of jailed) {
    const o = s.officers[x];
    if (o.f === a.f) { joinForce(w, x, a.f, id, null, true); addLoyal(s, x, T.LOYAL_FREED); out.freed.push(x); if (a.f === s.player) w.tell('freed', L.freed(x, id), { who: [x], castle: id, big: true }); }
    else { hold(s, x, a.f, id, a.officers[0], { kind: 'jail', castle: id }); if (a.f === s.player) { s.captives.push(x); out.captives.push(x); } else aiFate(w, x, a.f, id); }
  }
  // 우리에게 성을 빼앗긴 군주는 쉬던 중이라도 곧 되찾으러 나설 수 있다
  if (s.ai[old]) { const A = s.ai[old]; A.lost = s.day; if (a.f === s.player) A.next = Math.min(A.next, s.day + ruleOf(s, 'WAKE')[w.difficulty]); }
  // 성이 많은 세력일수록 성 하나를 잃은 충격이 작다
  const [, deep, far] = old === s.player ? [0, ruleOf(s, 'LOYAL_FALL'), ruleOf(s, 'LOYAL_FLED')] : ruleOf(s, 'LOYAL_FOE'), fall = Math.round(deep * Math.min(1, ruleOf(s, 'SHOCK') / (countOf(s, old) + 1))), fled = far - deep + fall;
  for (const y of Object.keys(s.officers)) { const o = s.officers[y]; if (serves(o)) if (o.f === old) addLoyal(s, y, runners.includes(y) ? fled : fall); else if (o.f === a.f) addLoyal(s, y, T.LOYAL_WIN_ALL); }
  if (old && !countOf(s, old)) forceFalls(w, old, id, a.f);
  return got;
}
// 성이 넘어갔다는 소식을, 그 일이 낳은 소식(풀려난 장수, 사라진 세력)보다 앞에 적는다. had: 성이 넘어가기 전까지의 소식(없으면 그냥 적는다)
function tellFirst(s, had, tell) { const was = s.news.at(-1); tell(); const N = s.news, k = had ? N.findIndex(x => !had.has(x)) : -1; if (N.at(-1) !== was && k >= 0 && k < N.length - 1) N.splice(k, 0, N.pop()); }
// 지키는 장수가 없는 성은 싸우지 않고 얻는다
// left: 길에서 진 적이 성을 버리고 달아났을 때. 싸우지 않고 떠나는 장수들은 이끌 수 있는 만큼 병사를 데려간다
export function takeEmpty(w, a, friends, left = false) {
  const s = w.s, id = a.to, c = s.castles[id], old = c.f, me = s.player, mine = a.f === me || old === me, out = { freed: [], captives: [] }, go = readyIn(s, id).filter(x => !(friends || []).includes(x)), keep = countOf(s, old) > 1 || isGate(id) ? fillMen(s, go, c.troops) : {}; c.troops -= sumMen(keep);
  fought(s, a.f, old, true, f => (a.f === me ? tale.weTook(id) : tale.took(f, id)));
  const had = new Set(s.news), quit = s.day - (c.quit ?? -999) < 60; takeCastle(w, id, a, out, friends, keep, T.POP_EMPTY); const text = left ? L.tookLeft(s, id, a.f, old) : friends?.length ? L.tookOpened(id, friends[0]) : L.tookEmpty(s, id, a.f, old, quit);
  tellFirst(s, had, () => w.tell(mine ? 'castle' : 'war', text, { castle: id, big: true, far: !mine && afar(s, id) && sizeOf(s, id) < 2 }));
  if (isGate(id)); else if (a.f === me) s.tally.taken++; else if (old === me) s.tally.lost++;
  if (mine) w.emit({ t: a.f === me ? 'take' : 'lose', stop: true, castle: id, captives: out.captives, freed: out.freed, text });
  after(w);
}
// 마지막 성을 잃은 세력은 사라진다. 남은 장수는 재야로 흩어진다.
function forceFalls(w, f, castle, by) {
  const s = w.s;
  for (const a of s.armies.filter(x => x.f === f)) { removeArmy(s, a); for (const id of a.officers) wander(s, id, a.from); }
  for (const id of Object.keys(s.officers)) { const o = s.officers[id]; if (o.f === f && serves(o)) wander(s, id); }
  for (const g of gatesOf(s, f)) { const c = s.castles[g]; c.f = null; c.troops = 0; c.officers = []; delete c.guests; delete c.guard; }
  s.fallen[f] = { day: s.day, by }; if (s.ai[f]) s.ai[f].plan = null;                      // 노리던 성도 잊는다
  if (f === s.player) return; forget(s, f);
  w.tell('fall', L.forceFalls(s, f, by), { big: true });
  w.emit({ t: 'fall', f, by, castle, text: L.forceFalls(s, f, by), stop: true });
}
// 싸우지 않고 물러난다. 지키던 성이면 성을 내준다.
export function leaveOf(w, ev) {
  const s = w.s; if (!s.pending || s.pending.id !== ev.id) return { ok: false, text: '' };
  if (ev.hunt === 1) return { ok: false, text: '', why: L.CAUGHT };      // 물러나다 따라잡혔다: 직접 싸우거나 맡긴다. 전장 끝으로 달아나는 길은 싸움 안에 있다
  const side = [sideOf(s, ev, 0), sideOf(s, ev, 1)]; let text;
  s.pending = null; s.phase = 'flow';
  if (side[0].army) { text = L.weLeave(s, ev); turnBack(w, side[0].army); if (side[1].army) if (side[1].army.meet) turnBack(w, side[1].army); else if (side[0].home) homeFirst(s, side[0].army, side[1].army); w.tell('leave', text, { castle: ev.castle }); after(w); }
  else { takeEmpty(w, side[1].army); text = L.gaveUp(s, ev); }
  return { ok: true, text };
}
// 전투 뒤 다음 단계: 포로를 정하거나, 통일했거나, 모두 잃었거나
export function after(w) {
  const s = w.s, n = countOf(s, s.player);
  if (!n) { if (s.phase !== 'lost') { s.phase = 'lost'; s.pending = null; s.captives = []; w.tell('lost', L.lost(s), { big: true }); w.emit({ t: 'lost', stop: true, text: L.lost(s) }); } return; }
  if (s.captives.length) { s.phase = 'captives'; return; }
  if (n === TOWNS.length) {
    if (s.phase !== 'won') { s.phase = 'won'; w.tell('won', L.won(s), { big: true }); w.emit({ t: 'won', stop: true, text: L.won(s) }); }
    return;
  }
  if (s.phase === 'captives' || s.phase === 'battle') s.phase = 'flow';
}
