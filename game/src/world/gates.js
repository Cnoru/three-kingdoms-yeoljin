// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 관문: 길목에 선 좁은 문. 사는 사람도 금도 일도 없고, 천하를 셀 때 넣지 않는다. 머무는 장수(다섯까지)가 저를 따르는 병사로 지키고, 지키는 장수가 없으면 누구의 것도 아니어서(f: null) 누구나 지나간다.
// 자료는 data/world190.js의 GATES190, 길과 이웃을 세는 법은 map.js에 있다. 싸움은 war.js가 성과 같이 다루되 거리와 관청이 없고 함께 설 성 사람도 없다(구역은 map.js의 gateZones). 관문이 없는 천하에서는 여기 있는 일이 하나도 일어나지 않는다
import { T } from './const.js';
import { CASTLE, GATES, NEAR, foesNear, nearest, ownWays, isGate, goalOf, against, tieOf, afar } from './map.js';
import { isLord, fit, unitOf, makeOff } from './people.js';
import { readyIn, capOf, enter, send, slip, standDown } from './march.js';
import { quality, vim } from './quick.js';
import { party } from './judge.js';
import { powers } from './pact.js';
import { roomLeft, unseat } from './folk.js';
import { clamp } from './rand.js';
import * as L from './lines.js';

// 가장 가까운 f의 성(관문은 뺀다). 잡은 장수를 가두고, 남은 병사를 보내는 곳
export const seatOf = (s, id, f) => (nearest(id, c => s.castles[c].f === f && !isGate(c)) || {}).id || null;

// 마지막 장수가 떠난 관문은 빈다. 남은 병사는 가장 가까운 제 성으로 간다
export function openGate(w, id) {
  const s = w.s, c = s.castles[id], f = c.f; if (f === null) return; const to = seatOf(s, id, f);
  if (to) s.castles[to].troops += c.troops; c.f = null; c.troops = 0; c.officers = []; c.since = s.day; delete c.guard; delete c.guests;
  if (f === s.player) w.tell('move', L.gateLeft(id), { castle: id });
}
// 날마다: 떠나거나 붙잡혀서 지키는 장수가 없어진 관문을 비운다
export function tidyGates(w) { const s = w.s; for (const g of GATES) if (s.castles[g].f !== null && !readyIn(s, g).length && !s.castles[g].guests) openGate(w, g); }
// 군대가 빈 관문에 들어선다. 병사는 그대로 데리고 머문다
export function occupy(w, a) {
  const s = w.s, id = a.to, c = s.castles[id], kind = a.kind; c.f = a.f; c.troops = 0; c.since = s.day; delete c.guard; a.meet = false;
  const more = enter(w, a, id), text = L.gateHeld(s, id, a) + (more ? `. ${more}` : ''); standDown(w, id);
  if (a.f !== s.player) w.tell('war', text, { castle: id, far: afar(s, id) });
  else if (kind === 'retreat') w.emit({ t: 'back', castle: id, officers: a.officers, text: L.cameBack(s, a) });
  else { w.tell('castle', text, { castle: id, who: a.officers }); w.emit({ t: 'take', stop: true, castle: id, gate: true, captives: [], freed: [], text }); }
}
// 달마다: 성벽이 조금씩 고쳐지고, 머무는 장수들이 이끌 병사가 가장 가까운 제 성에서 온다(후방의 예비병이 전선으로 가는 것과 같다). keep(성)만큼은 그 성에 남긴다
export function gatesMonth(s, keep) {
  for (const g of GATES) {
    const c = s.castles[g]; c.wall = Math.max(c.wall, Math.min(CASTLE[g].wall, c.wall + T.GATE_MEND)); if (c.f === null) continue;
    const from = ownWays(s, g)[0], st = from && s.castles[from.id], n = st ? Math.round(clamp(Math.min(capOf(s, readyIn(s, g)) - c.troops, st.troops - keep(st, from.id)), 0, T.GATE_SUPPLY)) : 0; st && (st.troops -= n); c.troops += n;
  }
}

// ── 컴퓨터 군주 ── 센 적과 제 성 사이에 있는 관문에만 장수를 둔다
const worth = (s, id) => { const o = makeOff(s, id); return quality(o) * vim(o); };
const strong = (s, ids) => [...ids].sort((a, b) => worth(s, b) - worth(s, a) || (a < b ? -1 : 1));
// 너머의 적이 제 성을 칠 때 가장 위태로운 가망(p)과 그 성(to), 그리고 우리보다 센 나라가 너머에 있는지(big). 센 나라는 지금 그 성이 비어 있어도 곧 장수를 모을 수 있다
function fear(s, f, g, towns, P) {
  let worst = { p: 0, to: null, big: false };
  for (const e of NEAR[g]) {
    const o = s.castles[e.id].f, tie = o && tieOf(s, f, o); if (!o || o === f || (tie && tie.until - s.day > T.PACT_MAN)) continue; if (P[o] > P[f] * T.STRONG[0]) worst.big = true;
    for (const t of towns) { const x = party(s, e.id, t, { keep: 1, stay: T.STAY_SURE, by: Infinity }); if (x && x.p > worst.p) { worst.p = x.p; worst.to = t; } }
  }
  return worst;
}
// 달마다 관문을 돌아본다: 지킬 까닭이 있고 성에 남는 장수가 있으면 보내고, 까닭이 없어지면 불러들인다. 혼자서는 지키지 못하므로 둘부터 보낸다
export function manGates(w, f) {
  if (!GATES.length) return; const s = w.s, unit = unitOf(s, f), P = powers(s);
  for (const g of GATES) {
    const c = s.castles[g]; if (c.f !== null && c.f !== f) continue;
    const here = c.f === f ? readyIn(s, g) : [], towns = NEAR[g].map(n => n.id).filter(t => s.castles[t].f === f), tale = CASTLE[g].f === f && s.day < T.GATE_TALE;
    if (s.armies.some(a => (a.f === f ? goalOf(a) === g : against(s, a, f) && (goalOf(a) === g || towns.includes(goalOf(a)))))) continue;      // 적이 이미 오고 있거나 우리 장수가 가고 있으면 그대로 둔다
    const d = towns.length ? fear(s, f, g, towns, P) : { p: 0, to: null }, want = towns.length && (tale || d.big || d.p > T.GATE_FEAR[here.length ? 1 : 0]);
    // 까닭이 없어졌으면 모두, 아니면 넘치는 장수와 군주만 돌아간다
    const back = !want ? here : [...here.filter(isLord), ...strong(s, here.filter(x => !isLord(x))).slice(T.GATE_MEN)];
    if (back.length) { const l = ownWays(s, g), to = l.find(x => roomLeft(s, x.id) >= back.length) || l[0]; if (to) send(w, { f, from: g, to: to.id, officers: back, troops: want ? Math.min(capOf(s, back), Math.max(0, c.troops - capOf(s, here.filter(x => !back.includes(x))))) : c.troops, kind: 'move' }); else slip(w, g, back); continue; }
    if (!want || here.length >= T.GATE_MEN) continue;
    const from = d.to || towns.sort((a, b) => readyIn(s, b).length - readyIn(s, a).length || (a < b ? -1 : 1))[0], all = readyIn(s, from), only = foesNear(s, from).every(n => n.id === g || n.gate === g);
    const able = strong(s, all.filter(x => fit(s, x) && s.officers[x].pin !== s.year)).slice(1).filter(x => !isLord(x)), k = Math.min(T.GATE_MEN - here.length, all.length - (only ? 1 : 3), able.length); if (k < 1 || here.length + k < 2) continue;
    const go = able.slice(0, k), n = Math.round(clamp(s.castles[from].troops - T.STAY * unit, 0, capOf(s, go))); if (n < go.length * T.LEFT * unit) continue;
    send(w, { f, from, to: g, officers: go, troops: n, kind: 'move' });
  }
}
// 천하가 열릴 때: 이야기대로 지키는 관문(GATES190의 f)에 컴퓨터 군주의 장수를 앉힌다. 플레이어의 관문은 비어 있다. 누구를 둘지는 스스로 정한다
export function startGates(w) {
  const s = w.s;
  for (const g of GATES) {
    const f = CASTLE[g].f, c = s.castles[g]; if (!f || !s.ai[f]) continue; const from = NEAR[g].map(n => n.id).filter(t => s.castles[t].f === f).sort((a, b) => readyIn(s, b).length - readyIn(s, a).length || (a < b ? -1 : 1))[0]; if (!from) continue;
    const all = readyIn(s, from), go = strong(s, all.filter(x => !isLord(x))).slice(1, 1 + Math.min(T.GATE_MEN, all.length - 3)); if (go.length < 2) continue;
    for (const x of go) { unseat(s, x); s.officers[x].at = g; c.officers.push(x); }
    const st = s.castles[from], n = Math.round(clamp(st.troops - T.STAY * unitOf(s, f), 0, capOf(s, go))); st.troops -= n; c.troops = n; c.f = f;
  }
}
// 새 상태의 관문 하나. 처음에는 비어 있다
export const freshGate = id => ({ f: null, gold: 0, troops: 0, farm: 0, wall: CASTLE[id].wall, pop: 0, top: 0, officers: [], jailed: [], since: 0, was: null });
