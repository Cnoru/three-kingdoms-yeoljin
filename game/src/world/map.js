// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 길과 이웃 성, 전장 구역.
import { CASTLES, CASTLE, ROADS, SIEGE_ZONES, onWorld } from '../data/world.js';
import { T } from './const.js';

export { CASTLES, CASTLE, ROADS };
// 성마다 [{id: 이웃 성, days, road: ROADS 번호}]. 천하(넓은, 작은)가 바뀌면 다시 만든다
export let NEAR = {};
// 관문은 길목에 선 좁은 문이다(gates.js). 성처럼 생긴 길 위의 점이지만 사는 사람도 일도 없다. 그래서 성을 세고 다스리고 도는 일은 모두 TOWNS로 한다.
// NEXT는 관문이 모두 열려 있다고 볼 때의 이웃 성, GATES는 관문의 id. 관문이 없는 천하에서는 TOWNS가 CASTLES와, NEXT가 NEAR와 같다
export let TOWNS = [], GATES = [], NEXT = {};
let GATED = {};
export const isGate = id => !!CASTLE[id]?.gate;
onWorld(() => {
  NEAR = Object.fromEntries(CASTLES.map(c => [c.id, []])); ROADS.forEach((r, k) => { NEAR[r.a].push({ id: r.b, days: r.days, road: k }); NEAR[r.b].push({ id: r.a, days: r.days, road: k }); });
  TOWNS = CASTLES.filter(c => !c.gate); GATES = CASTLES.filter(c => c.gate).map(c => c.id); GATED = Object.fromEntries(CASTLES.map(c => [c.id, !c.gate && NEAR[c.id].some(n => isGate(n.id))])); NEXT = Object.fromEntries(CASTLES.map(c => [c.id, through(c.id, () => true)]));
});
export const roadOf = (a, b) => (NEAR[a] || []).find(n => n.id === b) || null;
// id에서 곧장 닿는 곳. 열린 관문(open) 너머의 성은 이웃으로 치고, 닫힌 관문은 그 관문이 이웃이다. past(관문, 성)이면 닫힌 관문 너머의 성도 넣는다. [{ id, days, road 첫 길, gate 사이에 있는 관문 }]
function through(id, open, past = () => false) {
  if (!GATED[id]) return NEAR[id]; const out = new Map(), put = n => { const o = out.get(n.id); if (!o || n.days < o.days) out.set(n.id, n); };
  for (const n of NEAR[id]) {
    if (!isGate(n.id)) { put(n); continue; } const go = open(n.id); if (!go) put(n);
    for (const m of NEAR[n.id]) if (m.id !== id && (go || past(n.id, m.id))) put({ id: m.id, days: n.days + m.days, road: n.road, gate: n.id });
  }
  return [...out.values()];
}

// 벌판 싸움의 다섯 구역. left: 왼쪽(팀 0)이 떠나온 성. 길의 b쪽에서 왔으면 좌우를 뒤집는다.
export function roadZones(road, left) {
  const r = ROADS[road], flip = r.b === left;
  const z = r.zones.map(t => { const [terrain, up] = t.split(':'); return { terrain, up: up ? ((up === 'a') !== flip ? 0 : 1) : null }; });
  return flip ? z.reverse() : z;
}
// 공성의 다섯 구역. 지키는 쪽이 왼쪽(팀 0)이면 관청이 0번이 된다.
export function siegeZones(attacker) {
  const z = SIEGE_ZONES.map(terrain => ({ terrain, up: null }));
  return attacker === 0 ? z : z.reverse();
}
// 관문 싸움의 다섯 구역: 진영, 문 앞의 길, 성문, 그리고 거리와 관청 대신 문 너머의 길. 성처럼 성문에서 시작하고, 문이 뚫리면 치는 쪽이 비탈 위에 선다
export function gateZones(road, gate, attacker) {
  const r = ROADS[road], from = r.a === gate ? r.b : r.a, past = NEAR[gate].find(n => n.id !== from), z = roadZones(road, from), y = roadZones(past.road, gate), l = [{ terrain: 'camp', up: null }, z[4], { terrain: 'gate', up: null }, y[0], y[1]];
  return attacker === 0 ? l : l.reverse().map(x => ({ ...x, up: x.up === null ? null : 1 - x.up }));
}

export const castlesOf = (s, f) => TOWNS.filter(c => s.castles[c.id].f === f).map(c => c.id);
export const countOf = (s, f) => { let n = 0; for (const c of TOWNS) if (s.castles[c.id].f === f) n++; return n; };
export const gatesOf = (s, f) => GATES.filter(id => s.castles[id].f === f);
// 지키는 장수가 없어 누구나 지나가는 관문
export const isOpen = (s, id) => isGate(id) && s.castles[id].f === null;
// 두 세력이 동맹이면 그 약속(pact.js), 아니면 null. 주인 없는 성(null)과는 언제나 null이다
export function tieOf(s, f, g) { for (const p of s.pacts || []) if ((p.a === f && p.b === g) || (p.a === g && p.b === f)) return p; return null; }
// 맞닿은 남의 성 가운데 조심할 곳. 동맹의 성은 세지 않지만, 약속이 곧 끝나면(PACT_MAN) 다시 센다. 그래서 끝나는 날 국경이 비어 있지 않다
// 빈 관문과 제 관문 너머의 성도 조심하고, 적의 관문은 그 관문과 너머에 있는 그 주인의 성을 함께 조심한다
export function foesNear(s, id) { const f = s.castles[id].f, l = through(id, g => passes(s, f, g), (g, c) => s.castles[c].f === s.castles[g].f).filter(n => s.castles[n.id].f !== f); return s.pacts && s.pacts.length ? l.filter(n => { const p = tieOf(s, f, s.castles[n.id].f); return !p || p.until - s.day <= T.PACT_MAN; }) : l; }
// f의 군대가 성 id에서 곧장 갈 수 있는 곳. 막아선 관문이 있으면 그 너머 대신 그 관문이 들어간다
export const ahead = (s, f, id) => through(id, g => passes(s, f, g));
// 맞닿은 남의 성 가운데 칠 수 있는 곳. 동맹의 성은 약속이 끝날 때까지 들지 않는다
export function preyNear(s, id) { const f = s.castles[id].f, l = ahead(s, f, id).filter(n => s.castles[n.id].f !== f); return s.pacts && s.pacts.length ? l.filter(n => !tieOf(s, f, s.castles[n.id].f)) : l; }
// f의 군대가 그냥 지나갈 수 있는 성: 제 성과 동맹의 성, 그리고 빈 관문
export const passes = (s, f, id) => { const g = s.castles[id].f; return g === f || (g === null ? isGate(id) : !!tieOf(s, f, g)); };
export const ownNear = (s, id) => ahead(s, s.castles[id].f, id).filter(n => s.castles[n.id].f === s.castles[id].f);
// f의 군대가 a에서 b로 다른 성을 거치지 않고 가는 길 { id: b, days, road 첫 길, gate? } | null
export const nextTo = (s, f, a, b) => roadOf(a, b) || (GATED[a] && ahead(s, f, a).find(n => n.id === b)) || null;
// 적이 쳐들어올 수 있는 성인가. 주인 없는 성은 먼저 치지 않으므로 세지 않는다
export const isFront = (s, id) => foesNear(s, id).some(n => s.castles[n.id].f);

// 넓은 천하에서 우리와 멀리 떨어진 성인지. 우리와 동맹의 성도 아니고 우리 성과 길로 이어지지도 않았다. 이런 곳의 작은 일은 소식의 기록에만 남긴다(far)
export const afar = (s, id) => s.map !== 'small' && (isOpen(s, id) || !passes(s, s.player, id)) && !NEXT[id].some(n => s.castles[n.id].f === s.player);
// 성에서 성까지 길로 걸리는 날수를 가까운 차례로 [{ id, days }]. 누구 땅인지는 보지 않는다. 첫째는 자기 자신이다(관문에서 재면 관문은 빠진다)
let REACH = {}; onWorld(() => { REACH = {}; });
export const reach = from => (GATES.length ? span(from).filter(x => !isGate(x.id)) : span(from));
// 두 곳 사이의 날수. 관문이어도 된다
export const daysTo = (from, to) => (span(from).find(x => x.id === to) || { days: 0 }).days;
function span(from) {
  if (REACH[from]) return REACH[from];
  const d = { [from]: 0 }, todo = [from], out = [];
  while (todo.length) { todo.sort((a, b) => d[a] - d[b] || (a < b ? -1 : 1)); const c = todo.shift(); out.push({ id: c, days: d[c] }); for (const n of NEAR[c]) { const k = d[c] + n.days; if (d[n.id] === undefined) todo.push(n.id); if (d[n.id] === undefined || k < d[n.id]) d[n.id] = k; } }
  return (REACH[from] = out);
}

// ── 여러 성을 지나는 길 ──
// 세력 f가 from에서 to로 가는 길. 지나는 남의 성이 적은 길을 먼저 고르고, 같으면 날수가 짧은 길을 고른다. 동맹의 성은 제 성처럼 지나간다.
// → { path:[from … to], roads:[길 번호], legs:[길마다 날수], days, foes 그사이에 지나야 하는 남의 성의 수 }
export function wayTo(s, f, from, to) {
  const toll = c => (c === to || passes(s, f, c) ? 0 : 1e4), cost = { [from]: 0 }, back = {}, todo = [from];
  while (todo.length) {
    todo.sort((a, b) => cost[a] - cost[b] || (a < b ? -1 : 1)); const c = todo.shift(); if (c === to) break;
    for (const n of NEAR[c]) { const d = cost[c] + n.days + toll(n.id); if (cost[n.id] === undefined) todo.push(n.id); else if (d >= cost[n.id]) continue; cost[n.id] = d; back[n.id] = { c, n }; }
  }
  const path = [to], roads = [], legs = []; for (let x = to; x !== from; x = back[x].c) { path.unshift(back[x].c); roads.unshift(back[x].n.road); legs.unshift(back[x].n.days); }
  return { path, roads, legs, days: legs.reduce((a, b) => a + b, 0), foes: path.slice(1, -1).filter(c => !passes(s, f, c)).length };
}
// 사신이 걷는 길: 누구의 땅이든 가리지 않는 가장 짧은 길 [성 …]
export function pathOf(from, to) {
  const far = Object.fromEntries([[from, 0], ...span(from).map(x => [x.id, x.days])]), path = [to];
  for (let c = to; c !== from; path.unshift(c)) c = NEAR[c].filter(n => far[n.id] + n.days === far[c]).sort((a, b) => (a.id < b.id ? -1 : 1))[0].id;
  return path;
}
// 그 길에서 처음 막히는 남의 성에서 끊는다. 그 성을 먼저 얻어야 하므로 거기가 목적지가 된다. first는 볼 필요 없는 앞쪽 성의 수
export function cutWay(s, f, way, first = 1) {
  const k = way.path.findIndex((c, i) => i >= first && !passes(s, f, c)); if (k < 0 || k === way.path.length - 1) return { ...way, stop: null };
  const legs = way.legs.slice(0, k); return { path: way.path.slice(0, k + 1), roads: way.roads.slice(0, k), legs, days: legs.reduce((a, b) => a + b, 0), foes: 0, stop: way.path[k] };
}
// 군대가 가는 마지막 성. a.to는 지금 걷는 길의 끝이라 지나가는 성일 수 있다
export const goalOf = a => (a.path && a.path.length ? a.path[a.path.length - 1] : a.to);
// 마지막 성을 눈앞에 둔 군대인지(이다음 성이 목적지다)
export const lastLeg = a => a.to === goalOf(a);
// 군대가 다음에 닿을 성(headOf)과 그날(headDay). 관문은 길 위의 한 점이라, 지나갈 수 있는 관문이면 그 너머의 성을 본다. 관문이 없는 천하에서는 a.to와 a.day1이다
const heads = (s, a) => { const p = a.path || []; let k = (a.leg || 0) + 1, c = a.to, day = a.day1; while (isGate(c) && k < p.length - 1 && passes(s, a.f, c)) { day += paceOf(a, daysOf(c, p[k + 1])); c = p[++k]; } return { c, day }; };
export const headOf = (s, a) => (isGate(a.to) ? heads(s, a).c : a.to), headDay = (s, a) => (isGate(a.to) ? heads(s, a).day : a.day1);
const daysOf = (a, b) => (roadOf(a, b) || { days: 0 }).days;
// 그 군대가 길 하나(days일)를 걷는 날수. 싸움에 지고 달아나는 군대(beat)는 조금 빠르고, 물러나는 적을 쫓는 군대(prey)는 더 빠르다(hunt.js)
export const paceOf = (a, days) => (a.beat ? Math.max(1, Math.round(days / T.FLEE_PACE)) : a.prey ? Math.max(1, Math.round(days / T.HUNT_PACE)) : days);
// 목적지에 닿는 날. a.day1은 다음 성에 닿는 날이다
export const dayEnd = a => { let d = a.day1; const p = a.path || []; for (let k = (a.leg || 0) + 1; k < p.length - 1; k++) d += paceOf(a, daysOf(p[k], p[k + 1])); return d; };

// from에서 가장 가까운 성을 찾는다(걸리는 날수). ok(id)가 맞는 성만, pass(id)가 맞는 성만 지나간다. next는 그 길에서 처음 닿는 성(관문은 건너뛴다)
export function nearest(from, ok, pass = () => true) {
  const dist = { [from]: 0 }, todo = [from], first = {};
  while (todo.length) {
    todo.sort((a, b) => dist[a] - dist[b] || (a < b ? -1 : 1));
    const c = todo.shift();
    if (c !== from && ok(c)) return { id: c, days: dist[c], next: first[c] };
    if (c !== from && !pass(c)) continue;
    for (const n of NEAR[c]) {
      const d = dist[c] + n.days;
      if (dist[n.id] === undefined || d < dist[n.id]) {
        if (dist[n.id] === undefined) todo.push(n.id);
        dist[n.id] = d; first[n.id] = c === from || isGate(first[c]) ? n.id : first[c];
      }
    }
  }
  return null;
}
// 우리 땅만 지나 가장 가까운 전선 성
export const toFront = (s, id, ok = () => true) => { const f = s.castles[id].f, own = c => s.castles[c].f === f; return nearest(id, c => own(c) && !isGate(c) && isFront(s, c) && ok(c), c => own(c) || isOpen(s, c)); };
// 우리 땅만 지나(빈 관문도 지나간다) 닿을 수 있는 성을 가까운 차례로 [{ id, days }]
export function ownWays(s, id) {
  const f = s.castles[id].f, d = { [id]: 0 }, todo = [id], out = [];
  while (todo.length) { todo.sort((a, b) => d[a] - d[b] || (a < b ? -1 : 1)); const c = todo.shift(); if (c !== id && !isGate(c)) out.push({ id: c, days: d[c] }); for (const n of NEAR[c]) { if (s.castles[n.id].f !== f && !isOpen(s, n.id)) continue; const k = d[c] + n.days; if (d[n.id] === undefined) todo.push(n.id); if (d[n.id] === undefined || k < d[n.id]) d[n.id] = k; } }
  return out;
}
// 우리 땅만 지나 이어진 성들
export const linked = (s, id) => { const seen = [id]; for (const c of seen) for (const n of ownNear(s, c)) if (!seen.includes(n.id)) seen.push(n.id); return seen.slice(1); };
// 성을 치러 가는 부대인지. 길만 막으러 나온 부대(meet)는 아니다. 컴퓨터가 막으러 보낸 부대의 kind는 'block'이다
export const raids = a => a.kind === 'attack' && !a.meet;
// f에게 맞서 치러 다니는 부대인지. 동맹의 군대는 지나갈 뿐이라 막지 않는다
export const against = (s, a, f) => a.f !== f && raids(a) && !tieOf(s, a.f, f);
export const armyPos = (a, day) => { const d = a.day1 - a.day0; return d <= 0 ? 1 : Math.min(1, Math.max(0, (day - a.day0) / d)); };
