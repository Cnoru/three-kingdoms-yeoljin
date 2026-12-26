// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 부대: 갈 길 찾기, 출병, 이동, 방향 바꾸기, 되돌리기, 길에서 마주치기, 성에 닿기.
// 부대 a = { id, f, kind 'attack'|'move'|'retreat', path:[성…], leg 지금 걷는 길의 번째, from, to, road, day0, day1 (지금 걷는 길), base 떠난 성(싸우러 나간 장수의 자리는 거기 남는다), via 길에 든 동맹의 성(있을 때만), officers, men:{ 장수: 병사 }, troops 그 합, gold, meet 길만 막으러 나왔는지, prey 쫓는 군대의 id와 quarry 그 대장(쫓는 군대는 meet도 참이다), beat 싸움에 지고 달아나는 중 { by:[이긴 장수], day, at 싸운 성 } }
// 마지막 목적지는 map.js의 goalOf(a), 거기 닿는 날은 dayEnd(a)다.
import { T } from './const.js';
import { ROADS, roadOf, paceOf, nearest, armyPos, countOf, raids, against, tieOf, passes, reach, wayTo, cutWay, goalOf, dayEnd, ownWays, isGate, isOpen } from './map.js';
import { menCap, isLord, fit, vigorOf, holdVigor } from './people.js';
import { clamp, frac } from './rand.js';
import * as L from './lines.js';
import { openField, openSiege, takeEmpty, shareMen, trimMen } from './war.js';
import { siegeOdds } from './judge.js';
import { sizeOf, lodge } from './folk.js';
import { openGate, occupy } from './gates.js';
import { breakPact } from './pact.js';
import { chase, huntable, eager, hunters, follow, pursuits, keepUp } from './hunt.js';

export const armyOf = (s, id) => s.armies.find(a => a.id === id) || null;
export const capOf = (s, ids) => ids.reduce((n, id) => n + menCap(s.officers[id]), 0);
// 성에 있는 장수. 지친 장수도 성은 지금 체력 그대로 지킨다
export const readyIn = (s, id) => s.castles[id].officers.filter(x => s.officers[x].state === 'ok');
// 그 가운데 성을 치러 가거나 길을 막으러 나설 수 있는 장수(체력이 60%는 되어야 한다)
export const fitIn = (s, id) => readyIn(s, id).filter(x => fit(s, x));
// 가장 먼저 나설 수 있게 되는 장수 { id, days }
export const soonest = (s, ids) => ids.map(id => ({ id, days: vigorOf(s, id).days })).sort((a, b) => a.days - b.days || (a.id < b.id ? -1 : 1))[0] || null;
export const sumMen = men => Object.values(men).reduce((a, b) => a + b, 0);
// 부대의 병사를 바꾼다. 장수마다의 수와 그 합이 언제나 맞게 한다
export function setMen(a, men) { a.men = men; a.troops = sumMen(men); }

// ── 갈 길 ──
// 플레이어가 from에서 to로 군사를 보낼 수 있는지. 지도의 어느 성이든 된다. 우리 성과 동맹의 성은 그냥 지나가고, 길에 다른 남의 성이 있으면 그 성(stop)을 먼저 얻어야 하므로 거기가 목적지가 된다.
// → { ok, why, kind 'move'|'attack', path:[성…], roads:[길…], legs:[길마다 날수], days, road 첫 길, stop, full:{ path, roads, days } to까지의 온 길, via 지나가는 동맹의 성, tie 동맹의 성을 치려 할 때 물을 말 { f, text, confirm:[세 줄] }, wait }
export function canMarch(w, from, to) {
  const s = w.s, c = s.castles[from], all = c && s.castles[to] && from !== to ? wayTo(s, s.player, from, to) : null, plan = planOf(s, all), no = (why, more) => ({ ...plan, ...more, ok: false, why });
  if (!c || c.f !== s.player) return no('우리 성에서만 군대를 보낼 수 있음');
  if (!all) return no(from === to ? '이미 그 성에 있음' : '갈 수 없는 곳');
  if (s.phase === 'january') return no('1월 일을 마친 뒤에 출진 가능');
  if (s.phase !== 'flow') return no('지금은 군대를 움직일 수 없음');
  if (!c.officers.length) return no(L.noOfficer(from));
  if (plan.kind === 'attack' && !fitIn(s, from).length) { const x = soonest(s, readyIn(s, from)); return no(L.allTired(from, readyIn(s, from), x), { wait: x ? x.days : 0 }); }
  return { ...plan, ok: true, why: '' };
}
function planOf(s, all, first = 1) {
  if (!all) return { kind: null, path: [], roads: [], legs: [], days: 0, road: -1, stop: null, full: null, via: [] };
  const way = cutWay(s, s.player, all, first), f = s.castles[way.path[way.path.length - 1]].f, tie = tieOf(s, s.player, f);
  return { kind: f === s.player ? 'move' : 'attack', path: way.path, roads: way.roads, legs: way.legs, days: way.days, road: way.roads[0] ?? -1, stop: way.stop, full: { path: all.path, roads: all.roads, days: all.days }, via: friendly(s, s.player, way.path), ...(tie ? { tie: L.tieWarn(f) } : {}) };
}
// 길의 두 끝을 뺀 동맹의 성
const friendly = (s, f, path) => path.slice(1, -1).filter(c => s.castles[c].f !== f && s.castles[c].f !== null && passes(s, f, c));
const setVia = (s, a) => { const l = friendly(s, a.f, a.path); if (l.length) a.via = l; else delete a.via; };
// 성에서든(from) 길 위에서든(army) to까지 가는 길. 길 위의 군대는 가던 쪽과 돌아서는 쪽 가운데 나은 쪽으로 간다(back). path의 첫 성은 지금 등지고 걷는 성이고 days는 앞으로 남은 날이다
export function routeTo(w, { from = null, army = null, to, prey = null }) {
  if (prey) return huntTo(w, { from, army, prey });
  if (!army) return canMarch(w, from, to);
  const s = w.s, a = armyOf(s, army), empty = planOf(s, null), no = (why, plan = empty) => ({ ...plan, ok: false, why }); if (!a || a.f !== s.player) return no('우리 군대가 아님'); if (!s.castles[to]) return no('갈 수 없는 곳');
  // 달아나거나 쫓던 군대는 걸음이 다르다. 방향을 바꾸면 쫓던 군대는 보통 걸음으로 돌아가고, 달아나던 군대는 제 성으로 갈 때만 그 걸음을 지킨다
  const len = a.day1 - a.day0, went = clamp(s.day - a.day0, 0, len), odd = a.road >= 0 && !!(a.prey || a.beat), by = a.beat && s.castles[to].f === a.f ? { beat: a.beat } : {}, left = k => (odd ? Math.max(1, Math.round(k / len * paceOf(by, ROADS[a.road].days))) : k);
  const ways = [[a.from, a.to, left(len - went), false], ...(a.road >= 0 ? [[a.to, a.from, left(went), true]] : [])].map(([tail, head, first, back]) => {
    const w_ = wayTo(s, a.f, head, to), foe = head !== to && !passes(s, a.f, head) ? 1 : 0, legs = w_.legs.map(d => paceOf(by, d));
    return { back, foes: w_.foes + foe, path: [tail, ...w_.path], roads: [a.road, ...w_.roads], legs: [first, ...legs], days: first + legs.reduce((n, d) => n + d, 0) };
  }).sort((x, y) => x.foes - y.foes || x.days - y.days);
  const plan = { ...planOf(s, ways[0]), back: ways[0].back, army: a.id };
  if (s.phase !== 'flow') return no('지금은 군대를 움직일 수 없음', plan);
  if (a.kind !== 'retreat' && !a.meet && goalOf(a) === plan.path[plan.path.length - 1]) return no('이미 그 성으로 가는 길', plan);
  if (plan.kind === 'attack') {
    if (a.officers.length > T.PARTY) return no(`성을 치는 군대는 장수 ${T.PARTY}명까지`, plan);
    const weary = a.officers.find(id => !fit(s, id)); if (weary) return no(L.wearyOnRoad(weary), plan);
    if (a.officers.some(id => (a.men[id] || 0) < T.MEN_MIN)) return no(FEW, plan);
  }
  return { ...plan, ok: true, why: '' };
}
const FEW = `치러 갈 때는 장수마다 병사 ${T.MEN_MIN}명 이상 필요`;
// 우리 성(from)이나 길 위의 우리 군대(army)로 물러나는 적(prey 부대 id)을 쫓는 길. routeTo와 같은 모양에 meet:{ x, b, t } 만나는 길(x에서 들어가 b 쪽으로, t 그 길의 어디쯤 0~1)과 who 나설 수 있는 장수가 더 있다. days는 따라잡을 때까지다.
// 우리 쪽 까닭으로 못 갈 때는 ok가 false여도 meet이 있고, 닿을 수 없으면 meet 없이 why가 '따라잡지 못함'이다
function huntTo(w, { from, army, prey }) {
  const s = w.s, me = s.player, p = armyOf(s, prey), a = army ? armyOf(s, army) : null, none = { kind: 'attack', path: [], roads: [], legs: [], days: 0, road: -1, stop: null, full: null, via: [], prey, who: [] }, no = (why, more) => ({ ...none, ...more, ok: false, why });
  if (army ? !a || a.f !== me : !s.castles[from] || s.castles[from].f !== me) return no(army ? '우리 군대가 아님' : '우리 성에서만 군대를 보낼 수 있음');
  if (!p || p.f === me || p.kind !== 'retreat') return no('물러나는 적이 아님'); if (tieOf(s, me, p.f)) return no('동맹의 군대');
  const r = chase(s, me, a ? { army: a } : { castle: from }, p); if (!r) return no('따라잡지 못함');
  const who = a ? a.officers.filter(id => eager(s, id, p)) : hunters(s, from, p), days = r.day - s.day, plan = { ...none, path: r.path, roads: r.roads, legs: r.legs, days, road: r.roads[0], full: { path: r.path, roads: r.roads, days }, via: friendly(s, me, r.path), meet: r.meet, back: r.back, who, day: r.day };
  if (s.phase === 'january') return no('1월 일을 마친 뒤에 출진 가능', plan); if (s.phase !== 'flow') return no('지금은 군대를 움직일 수 없음', plan);
  if (a) {
    if (a.prey === prey) return no('이미 쫓는 중', plan); if (a.officers.length > T.PARTY) return no(`한 군대는 장수 ${T.PARTY}명까지`, plan);
    const weary = a.officers.find(id => !who.includes(id)); if (weary) return no(L.tired(weary, vigorOf(s, weary).days), plan); if (a.officers.some(id => (a.men[id] || 0) < T.MEN_MIN)) return no(FEW, plan);
  } else {
    const here = readyIn(s, from); if (!here.length) return no(L.noOfficer(from), plan);
    if (!who.length) { const x = soonest(s, here); return no(L.allTired(from, here, x), { ...plan, wait: x ? x.days : 0 }); }
  }
  return { ...plan, ok: true, why: '' };
}
// 물러나는 적을 쫓아 나선다. 성에서(from)든 길 위의 군대(army)든 된다
function hunt(w, { from, army = null, prey, officers, men = null, troops }) {
  const s = w.s, can = huntTo(w, { from, army, prey }); if (!can.ok) return can; const p = armyOf(s, prey); let a;
  if (army) { a = armyOf(s, army); const { at } = follow(s, a, can); for (const k of ['ask', 'hope', 'men0', 'beat', 'late']) delete a[k]; a.kind = 'attack'; a.meet = true; a.prey = prey; a.quarry = p.officers[0]; setVia(s, a); stride(s, a, at); }
  else {
    const ids = [...new Set(officers || Object.keys(men || {}))], c = s.castles[from], no = (why, more) => ({ ...can, ...more, ok: false, why }); if (!ids.length) return no('떠날 장수 없음'); if (ids.length > T.PARTY) return no(`한 군대는 장수 ${T.PARTY}명까지`);
    const lost = ids.find(id => !c.officers.includes(id)); if (lost) return no(L.notHere(lost, from));
    const weary = ids.find(id => !can.who.includes(id)); if (weary) { const days = vigorOf(s, weary).days; return no(L.tired(weary, days), { who: weary, wait: days }); }
    const give = men ? trimMen(s, ids, men, c.troops) : evenMen(s, ids, shareMen(s, ids, clamp(Math.round(troops ?? c.troops), 0, c.troops))); if (ids.some(id => give[id] < T.MEN_MIN)) return no(FEW);
    a = send(w, { f: s.player, from, to: can.path[can.path.length - 1], officers: ids, men: give, kind: 'attack', meet: true, path: can.path, prey: p });
  }
  w.tell('march', L.weHunt(s, a, p, can.day), { castle: goalOf(p), army: a.id, who: a.officers }); return { ...can, army: a.id, day1: can.day, dayEnd: can.day };
}
// 길 위의 우리 군대를 다른 성으로 돌린다
export function retarget(w, id, to, { prey = null } = {}) {
  if (prey) return hunt(w, { army: id, prey });
  const s = w.s, r = routeTo(w, { army: id, to }); if (!r.ok) return r;
  const a = armyOf(s, id), len = a.day1 - a.day0, went = clamp(s.day - a.day0, 0, len), odd = !!(a.prey || a.beat);
  a.path = [...r.path]; a.leg = 0; a.from = r.path[0]; a.to = r.path[1]; a.meet = false; setVia(s, a); delete a.ask; delete a.hope; delete a.men0; delete a.broke; delete a.prey; delete a.quarry;
  if (r.kind === 'attack') delete a.beat; a.kind = a.beat ? 'retreat' : r.kind;                     // 싸움에 지고 달아나던 군대는 다른 성으로 돌려도 달아나는 중이다
  if (odd && a.road >= 0) { a.day1 = s.day + r.legs[0]; a.day0 = a.day1 - paceOf(a, ROADS[a.road].days); } else if (r.back) { a.day0 = s.day - (len - went); a.day1 = s.day + went; }
  const goal = goalOf(a); if (r.kind === 'attack') { a.hope = hopeOf(s, a); a.men0 = a.troops; }
  w.tell(r.kind === 'attack' ? 'march' : 'move', L.weTurn(s, a), { castle: goal, army: a.id, who: a.officers });
  if (r.tie) breakPact(w, s.player, s.castles[goal].f, goal);
  return { ...r, day1: a.day1, dayEnd: dayEnd(a) };
}
const hopeOf = (s, a) => Math.round(siegeOdds(s, a.officers, a.men, goalOf(a), [], dayEnd(a)) * 100) / 100;
// 지도가 그리는 모든 부대. at 지금 걷는 길에서 온 만큼(0~1), next 다음에 닿을 성, goal 마지막 목적지, days 거기까지 남은 날
export const armiesOf = s => s.armies.map(a => ({ ...a, path: [...(a.path || [a.from, a.to])], officers: [...a.officers], men: { ...a.men }, mine: a.f === s.player, at: armyPos(a, s.day), next: a.to, goal: goalOf(a), dayEnd: dayEnd(a), days: Math.max(0, dayEnd(a) - s.day) }));

// 군사를 실제로 길에 올린다(컴퓨터와 플레이어 공통). men을 주면 그대로, 아니면 troops명을 고르게 나눈다. path를 빼면 이웃한 성은 곧장, 먼 성은 가장 나은 길로 간다
export function send(w, { f, from, to, officers, men = null, troops = 0, gold = 0, kind, meet = false, path = null, prey = null }) {
  const s = w.s, c = s.castles[from]; path = path ? [...path] : roadOf(from, to) ? [from, to] : wayTo(s, f, from, to).path; const r = roadOf(path[0], path[1]);
  if (!men && kind === 'move' && f !== s.player && troops < T.MEN_MIN * officers.length) troops = 0;   // 컴퓨터 군주가 장수를 옮길 때 병사 한두 명만 딸려 보내지 않는다
  men = men ? trimMen(s, officers, men, c.troops) : shareMen(s, officers, clamp(Math.round(troops), 0, c.troops)); if (kind !== 'move' || (f !== s.player && troops)) evenMen(s, officers, men);
  for (const id of officers) holdVigor(s, id);                                     // 길 위에서는 체력이 차지 않는다
  c.officers = c.officers.filter(x => !officers.includes(x)); if (c.guard) for (const id of officers) delete c.guard[id];
  gold = clamp(Math.round(gold), 0, c.gold); c.gold -= gold;
  const a = { id: `a${++s.count}`, f, kind, path, leg: 0, from: path[0], to: path[1], road: r.road, base: from, officers: [...officers], men: {}, troops: 0, gold, day0: s.day, day1: s.day + r.days, meet }; if (prey) { a.prey = prey.id; a.quarry = prey.officers[0]; a.day1 = s.day + paceOf(a, r.days); } setMen(a, men); setVia(s, a); c.troops -= a.troops;
  for (const id of officers) { const o = s.officers[id]; o.state = 'march'; o.at = null; o.army = a.id; o.job = null; }
  s.armies.push(a); if (isGate(from) && !c.officers.length) openGate(w, from);
  return a;
}

// 그 길로 우리에게 오는 적이 있는지
const comingBy = (s, road, from) => s.armies.some(x => against(s, x, s.player) && x.road === road && x.from === from);

// 플레이어의 출진. men = { 장수: 병사 }로 한 명씩 나눠 준다(빼면 troops명을, 그것도 빼면 되는 만큼을 고르게 나눈다). 우리 성으로 가면 옮기기다.
export function march(w, { from, to, officers, men = null, troops, gold = 0, meet = false, prey = null }) {
  if (prey) return hunt(w, { from, prey, officers, men, troops });
  const s = w.s, can = canMarch(w, from, to);
  if (!can.ok) return can;
  const ids = [...new Set(officers || Object.keys(men || {}))];
  if (can.kind === 'move') return move(w, ids, from, to, { men, troops, gold });
  const c = s.castles[from], no = (why, more) => ({ ...can, ...more, ok: false, why });
  if (!ids.length) return no('떠날 장수 없음');
  if (meet && (!roadOf(from, to) || !comingBy(s, can.road, to))) return no('그 길로 오는 적 없음');
  if (ids.length > T.PARTY) return no(`한 군대는 장수 ${T.PARTY}명까지`);
  const lost = ids.find(id => !c.officers.includes(id)); if (lost) return no(L.notHere(lost, from));
  const weary = ids.find(id => !fit(s, id)); if (weary) { const days = vigorOf(s, weary).days; return no(L.tired(weary, days), { who: weary, wait: days }); }
  const give = men ? trimMen(s, ids, men, c.troops) : shareMen(s, ids, clamp(Math.round(troops ?? c.troops), 0, c.troops));
  if (!men) evenMen(s, ids, give);
  if (ids.some(id => give[id] < T.MEN_MIN)) return no(FEW);
  const a = send(w, { f: s.player, from, to: can.path[can.path.length - 1], officers: ids, men: give, kind: 'attack', meet, path: can.path });
  if (!meet) { a.hope = hopeOf(s, a); a.men0 = a.troops; }   // 떠날 때의 가망과 병사. 나중에 형편이 나빠졌는지, 왜 나빠졌는지 견준다
  w.tell('march', L.weMarch(s, a), { castle: goalOf(a), army: a.id, who: ids });
  if (can.tie && !meet) breakPact(w, s.player, s.castles[goalOf(a)].f, goalOf(a));
  return { ...can, army: a.id, day1: a.day1, dayEnd: dayEnd(a) };
}
// 병사가 모자라 뒤쪽 장수가 빈손이면 모두가 가장 적은 수는 이끌게 많은 쪽에서 덜어 준다
export function evenMen(s, ids, men) { if (sumMen(men) < ids.length * T.MEN_MIN) return men; for (const id of ids) while (men[id] < T.MEN_MIN) { const top = ids.reduce((a, b) => (men[b] > men[a] ? b : a)); if (men[top] <= T.MEN_MIN) return men; const k = Math.min(T.MEN_MIN - men[id], men[top] - T.MEN_MIN); men[top] -= k; men[id] += k; } return men; }

// 우리 성끼리 장수, 병사, 돈을 옮긴다. 우리 땅으로 이어졌으면 멀어도 된다. 지친 장수도 옮길 수 있다(뒤로 물려 쉬게 할 수 있게).
export function move(w, officers, from, to, { men = null, troops = 0, gold = 0 } = {}) {
  const s = w.s, can = canMarch(w, from, to), no = why => ({ ...can, ok: false, why });
  if (!can.ok) return can;
  if (can.kind !== 'move') return no(L.notOurs(can.stop || to));
  const ids = [...new Set(officers || [])], c = s.castles[from];
  if (!ids.length) return no('옮길 장수 없음');
  const lost = ids.find(id => !c.officers.includes(id)); if (lost) return no(L.notHere(lost, from));
  const a = send(w, { f: s.player, from, to, officers: ids, men, troops: troops || 0, gold, kind: 'move', path: can.path });
  w.tell('move', L.weMove(s, a), { castle: to, army: a.id, who: ids });
  return { ...can, army: a.id, day1: a.day1, dayEnd: dayEnd(a) };
}

// 길 위의 부대를 되돌린다. 떠나온(또는 마지막에 지나온) 성으로, 왔던 만큼 되돌아간다. 그 성이 동맹의 성이면 거기를 지나 가장 가까운 제 성까지 간다. 관문에는 거기서 나선 군대만 돌아가 머물고, 다른 군대는 지나서 성까지 간다.
export function turnBack(w, a, kind = 'retreat') {
  const s = w.s, all = a.day1 - a.day0, went = clamp(s.day - a.day0, 0, all), home = a.from, own = c => (isGate(c) ? c === a.base && (s.castles[c].f === a.f || isOpen(s, c)) : s.castles[c].f === a.f), on = own(home) || !passes(s, a.f, home) ? null : nearest(home, own, c => passes(s, a.f, c));
  const odd = !!(a.prey || a.beat), part = all ? went / all : 1; delete a.prey; delete a.quarry;
  if (!own(home) && !on) return flee(w, a, went < all / 2 ? a.from : a.to);
  a.from = a.to; a.to = home; a.path = [a.from, ...(on ? wayTo(s, a.f, home, on.id).path : [home])]; a.leg = 0; setVia(s, a);
  a.day0 = s.day - (all - went); a.day1 = s.day + went; a.kind = kind; a.meet = false; if (odd) stride(s, a, 1 - part);
}
// 치려던 곳을 벗이 먼저 차지했으면 컴퓨터 군주의 군대는 그날로 돌아선다. 우리 군대는 닿았을 때 알리고 돌아온다(arrive)
export function standDown(w, id) { const s = w.s, f = s.castles[id].f; for (const x of [...s.armies]) if (x.f !== s.player && raids(x) && goalOf(x) === id && tieOf(s, x.f, f)) turnBack(w, x); }
// 걷는 빠르기가 바뀐 군대의 지금 길을 다시 센다. at 그 길에서 온 만큼(0~1)
export function stride(s, a, at = armyPos(a, s.day)) {
  if (a.road < 0) return; const len = paceOf(a, ROADS[a.road].days); a.day1 = s.day + Math.max(1, Math.round((1 - at) * len)); a.day0 = a.day1 - len;
}
// 싸움에 진 군대가 달아난다. 이미 물러나던 군대는 가던 길을 그대로 가고, 나머지는 돌아선다. 이긴 쪽이 뒤쫓을 채비를 하는 동안 조금 앞서 간다(hunt.js). by 이긴 장수들, at 싸운 성(길에서 싸웠으면 null)
export function rout(w, a, by, at = null) {
  const s = w.s, on = a.kind === 'retreat', part = armyPos(a, s.day), was = !!a.beat; a.beat = { by: [...by], day: s.day, at, hot: true };
  if (!on) turnBack(w, a); else if (!was) stride(s, a, part); dash(s, a);
}
export const dash = (s, a) => { const k = Math.min(T.FLEE_HEAD, a.day1 - s.day - 1); if (k > 0) { a.day0 -= k; a.day1 -= k; } };
// 갈 곳을 잃은 부대는 가장 가까운 우리 성으로 달아난다. 성이 하나도 없으면 흩어진다.
export function flee(w, a, near) {
  const s = w.s, own = c => s.castles[c].f === a.f && !isGate(c), to = own(near) ? { id: near, days: T.FLEE_DAYS / 2 } : nearest(near, own);
  if (!to) { disband(w, a); return; }
  const r = roadOf(near, to.id);
  a.from = near; a.to = to.id; a.path = [near, to.id]; a.leg = 0; a.road = r ? r.road : -1; a.day0 = s.day; a.day1 = s.day + paceOf(a, r ? r.days : Math.min(to.days, 60)); a.kind = 'retreat'; a.meet = false; delete a.via;
}
// 제 땅과 길이 끊긴 관문을 버리고 가장 가까운 제 성으로 빠져나온다. 이끌 수 있는 만큼 병사를 데려간다
export function slip(w, at, officers) {
  const s = w.s, c = s.castles[at], a = { id: `a${++s.count}`, f: c.f, kind: 'retreat', path: [at, at], leg: 0, from: at, to: at, road: -1, officers: [...officers], men: {}, troops: 0, gold: 0, day0: s.day, day1: s.day, meet: false };
  for (const id of officers) { holdVigor(s, id); const o = s.officers[id]; o.state = 'march'; o.at = null; o.army = a.id; o.job = null; }
  c.officers = c.officers.filter(x => !officers.includes(x)); setMen(a, shareMen(s, officers, c.troops)); c.troops -= a.troops; s.armies.push(a); if (isGate(at) && !c.officers.length) openGate(w, at); flee(w, a, at);
}
export function recall(w, armyId) {
  const s = w.s, a = armyOf(s, armyId);
  if (!a || a.f !== s.player) return { ok: false, why: '우리 군대가 아님' };
  if (s.phase !== 'flow') return { ok: false, why: '지금은 군대를 움직일 수 없음' };
  if (a.kind === 'retreat') return { ok: false, why: '이미 돌아오는 길' };
  turnBack(w, a);
  return { ok: true, why: '', day1: dayEnd(a), to: goalOf(a) };
}

export function removeArmy(s, a) { s.armies = s.armies.filter(x => x !== a); }
// 부대가 성에 들어간다. 이끌던 병사는 모두 그 성의 예비병이 된다. 자리가 없는 장수는 다른 성으로 가거나 손님으로 머문다(그 일을 알리는 글을 돌려준다). over는 방금 빼앗은 성에 들어갈 때
export function enter(w, a, castle, over = false) {
  const s = w.s, c = s.castles[castle];
  removeArmy(s, a);
  for (const id of a.officers) holdVigor(s, id); delete c.quit;
  const purse = isGate(castle) ? s.castles[(ownWays(s, castle)[0] || {}).id] : c; if (purse) purse.gold += a.gold || 0;      // 관문에는 금을 두지 않는다. 가장 가까운 제 성으로 보낸다
  c.troops += a.troops;
  return lodge(w, a.officers, castle, { over });
}
// 돌아갈 곳이 없는 부대는 흩어지고 장수는 재야로 들어간다
export function disband(w, a) {
  const s = w.s; removeArmy(s, a);
  for (const id of a.officers) wander(s, id, a.from);
}
// 섬길 곳을 잃은 장수가 떠돌이가 된다. from은 떠나는 곳(빼면 지금 있는 성)
export function wander(s, id, from = s.officers[id].at) {
  const o = s.officers[id], all = s.map !== 'small' && from ? reach(from).slice(0, T.WANDER).map(x => x.id) : Object.keys(s.castles);
  holdVigor(s, id); o.f = 'free'; o.state = 'free'; o.army = null; o.job = null; o.held = null; o.soft = 0; o.arts = [0, 0, 0, 0]; if (o.book) Object.assign(o.book, { n: 0, on: false });
  o.at = isLord(id) ? null : all[Math.floor(frac(s.seed, 'wander', id, s.day) * all.length)];
}

// 오늘 벌어질 일을 하나씩 처리한다. 플레이어의 싸움이 생기면 멈추고, 다시 부르면 이어서 한다.
export function settle(w) {
  const s = w.s;
  for (let guard = 0; guard < 500; guard++) {
    if (s.phase !== 'flow' || s.pending) return;
    pursuits(w); const pair = meeting(s);
    if (pair) { openField(w, pair[0], pair[1]); continue; }
    const due = s.armies.filter(x => x.day1 <= s.day), a = due.find(x => s.castles[x.to].f === x.f) || due[0];   // 같은 날이면 제 성으로 돌아오는 군대가 먼저 들어간다
    if (!a) { const lost = s.armies.filter(x => x.prey && !armyOf(s, x.prey)); if (!lost.length) return; for (const x of lost) keepUp(w, x); continue; }      // 쫓던 적이 오늘 사라졌으면(그 세력이 무너졌거나 다른 군대에게 잡혔으면) 그날로 돌아선다
    arrive(w, a);
  }
  throw new Error('world: settle이 끝나지 않아요');
}
// 같은 길을 마주 오는 두 부대가 만나는 날
export const meetDay = (a, b) => { const A = Math.max(1, a.day1 - a.day0), B = Math.max(1, b.day1 - b.day0); return Math.ceil((1 + a.day0 / A + b.day0 / B) / (1 / A + 1 / B) - 1e-6); };
function meeting(s) {
  const L_ = s.armies;
  for (let i = 0; i < L_.length; i++) for (let k = i + 1; k < L_.length; k++) {
    const a = L_[i], b = L_[k]; if (a.f === b.f || a.road !== b.road || a.road < 0 || tieOf(s, a.f, b.f)) continue;
    const x = armyPos(a, s.day), y = armyPos(b, s.day), run = a.kind === 'retreat' ? a : b.kind === 'retreat' ? b : null, other = run === a ? b : a;
    // 쫓는 군대는 뒤에서도 따라잡는다
    if (a.from !== b.to) { if ((a.prey === b.id && x >= y - 1e-9) || (b.prey === a.id && y >= x - 1e-9)) return [a, b]; continue; }
    if (x + y < 1 - 1e-9) continue; if (!run) return [a, b];
    // 물러나는 군대는 싸우러 나온 군대와 마주치면 붙잡힌다. 옮기는 군대와는 서로 지나치고, 이미 지나친 뒤면 그만이다
    if ((other.kind === 'attack' || other.kind === 'block') && x + y - 1 / Math.max(1, a.day1 - a.day0) - 1 / Math.max(1, b.day1 - b.day0) < 1 - 1e-9) return [a, b];
  }
  return null;
}
// 길에서 진 컴퓨터 군주도 성을 그냥 내주는 일은 드물다. 작은 성에 지킬 사람이 거의 남지 않았을 때만 버리고 달아난다.
// 큰 성, 군주가 머무는 성, 마지막 성, 그리고 플레이어가 아직 성을 하나도 얻지 못했을 때는 끝까지 싸운다.
function yields(s, a) {
  const c = s.castles[a.to], f = c.f, left = readyIn(s, a.to);
  if (f === s.player || isGate(a.to) || sizeOf(s, a.to) === 2 || left.some(isLord) || countOf(s, f) < 2 || (a.f === s.player && !s.tally.taken)) return false;
  return (left.length < 2 || c.troops < T.YIELD_MEN * capOf(s, left) / left.length) && 1 - siegeOdds(s, a.officers, a.men, a.to) < T.YIELD;
}
// 지나가는 성에 닿았다. 남은 길이 아직 열려 있으면 그대로 지나간다. 막혔으면 우리와 동맹의 땅으로 돌아가는 길을 찾고, 그것도 없으면 false
function onward(w, a) {
  const s = w.s, goal = goalOf(a); let rest = a.path.slice(a.leg + 1);
  if (s.castles[goal].f !== a.f && !isOpen(s, goal) && (a.kind !== 'attack' || tieOf(s, a.f, s.castles[goal].f))) return false;
  if (!rest.slice(0, -1).every(c => passes(s, a.f, c))) { const way = wayTo(s, a.f, a.to, goal); if (way.foes) return false; rest = way.path; }
  a.path = [...a.path.slice(0, a.leg + 1), ...rest]; setVia(s, a); a.leg++; a.from = a.path[a.leg]; a.to = a.path[a.leg + 1]; const r = roadOf(a.from, a.to); a.road = r.road; a.day0 = s.day; a.day1 = s.day + paceOf(a, r.days); return true;
}
function arrive(w, a) {
  const s = w.s, c = s.castles[a.to], door = isGate(a.to); if (door && c.f !== null && !readyIn(s, a.to).length) openGate(w, a.to);
  if (door && c.f === null && a.to === goalOf(a) && !a.meet) { occupy(w, a); return; }      // 빈 관문이 목적지면 싸우지 않고 차지한다
  if (c.f === a.f) {
    const goal = goalOf(a), halt = a.kind !== 'retreat' && a.to !== goal; if ((halt || (door && a.to !== goal)) && onward(w, a)) return;      // 물러나는 군대도 제 관문은 지나서 성까지 간다
    const more = enter(w, a, a.to), full = more ? `. ${more}` : '';
    if (a.f === s.player && a.kind !== 'retreat') { const text = (halt ? L.halted(s, a, goal) : L.arrived(s, a)) + full; if (halt) w.tell('march', text, { castle: a.to, who: a.officers }); w.emit({ t: 'arrive', castle: a.to, officers: a.officers, text, ...(halt && { halt: true, goal, stop: true }) }); }
    else if (a.f === s.player) w.emit({ t: 'back', castle: a.to, officers: a.officers, text: L.cameBack(s, a) + full });
    return;
  }
  // 동맹의 성은 지나가기만 한다. 갈 길이 막혔거나, 치려던 성을 동맹이 먼저 차지했으면 돌아선다. 길에 든 성이 이제 동맹의 성이 아니어도 싸우지 않고 돌아선다
  // 빈 관문도 지나간다. 가는 길의 관문을 그사이 적이 막았으면, 치려던 성의 주인일 때만 거기서 싸운다
  const open = isOpen(s, a.to), pal = open || !!tieOf(s, a.f, c.f), goal = goalOf(a); if (pal && a.to !== goal && onward(w, a)) return;
  if (pal || (a.to !== goal && ((a.via || []).includes(a.to) || (door && !(raids(a) && s.castles[goal].f === c.f))))) {
    const at = a.to, told = a.f === s.player && a.kind !== 'retreat' && !a.meet, g = s.castles[goal].f, text = told ? (g !== a.f && tieOf(s, a.f, g) ? L.tieFirst(g, goal) : open ? L.noWay(s, a, goal) : L.shutWay(at, goal)) : ''; if (a.kind === 'retreat') flee(w, a, at); else turnBack(w, a);
    if (told) { w.tell('march', text, { castle: at, who: a.officers }); w.emit({ t: 'back', castle: goalOf(a), officers: a.officers, text }); } return;
  }
  // 옮기던 부대, 물러나던 부대, 길만 막으러 나온 부대는 성을 치지 않는다
  if (!raids(a)) { if (a.kind === 'retreat') flee(w, a, a.to); else turnBack(w, a); return; }
  if (!readyIn(s, a.to).length && !(c.f === null && c.troops > 0)) takeEmpty(w, a);      // 주인 없는 성은 성 사람들과 싸워야 얻는다
  else if (a.broke === a.to && yields(s, a)) takeEmpty(w, a, [], true);
  else openSiege(w, a);
}
