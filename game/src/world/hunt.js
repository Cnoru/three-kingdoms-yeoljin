// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 추격: 물러나는 군대를 뒤쫓는 일. 플레이어와 컴퓨터 군주가 같은 규칙으로 쫓고 쫓긴다.
// 싸움에 진 군대(a.beat)는 이틀쯤 앞서 달아나고 걸음도 조금 빠르다. 쫓는 군대(a.prey)는 짐을 버리고 그보다 빠르게 걷는다. 그래서 이긴 날 곧바로 나서면 대개 따라잡고, 하루이틀 머뭇거리면 놓친다.
// 물러나는 길의 앞쪽으로 들어갈 수 있으면(빈 관문이나 동맹의 성을 지나서) 마주 걸어가 더 빨리 만난다. 빠르기는 map.js의 paceOf, 길에서 만나는 날은 march.js의 meeting이 정한다.
// 여기서는 어디서 따라잡는지 미리 셈하고, 놓친 군대를 돌리고, 컴퓨터 군주가 쫓을지 정한다. 싸움은 길에서 만난 싸움과 같고 성 사람은 끼지 않는다
import { T } from './const.js';
import { NEAR, roadOf, paceOf, passes, tieOf, armyPos, goalOf, against, isFront } from './map.js';
import { fit, vigorNow, unitOf } from './people.js';
import { readyIn, capOf, send, turnBack, stride } from './march.js';
import { bestLineup } from './war.js';
import { odds } from './judge.js';
import { clamp, frac } from './rand.js';
import * as L from './lines.js';

const EPS = 1e-9;
// f가 쫓을 수 있는 군대인지: 길 위에서 물러나는 남의 군대. 동맹의 군대는 쫓지 않는다
export const huntable = (s, f, p) => !!p && p.kind === 'retreat' && p.f !== f && p.road >= 0 && !tieOf(s, f, p.f);
// 물러나는 군대가 앞으로 걸을 길 [{ a, b, road, t0 a를 떠난 날, t1 b에 닿는 날 }]
function trailOf(p) {
  const out = [{ a: p.from, b: p.to, road: p.road, t0: p.day0, t1: p.day1 }], l = p.path || []; let t = p.day1;
  for (let k = (p.leg || 0) + 1; k < l.length - 1; k++) { const r = roadOf(l[k], l[k + 1]); if (!r) break; out.push({ a: l[k], b: l[k + 1], road: r.road, t0: t, t1: t += paceOf(p, r.days) }); }
  return out;
}
const along = (x, t) => (t - x.t0) / Math.max(1, x.t1 - x.t0);
// 같은 길을 걷는 쫓는 쪽 h와 물러나는 쪽 p가 처음 만나는 날 | null. 뒤에서 쫓으면 온 만큼이 같아지는 날, 마주 걸으면 온 만큼을 더해 길 하나가 되는 날이다. 이미 앞서 있거나 지나쳤으면 만나지 못한다.
// 지금 그 길을 그렇게 걷고 있는 군대(h.on)는 어제까지 뒤에 있었으면 오늘 만난다. 날은 하루씩 가므로 만나는 날에는 대개 조금 앞서 있다
function crossing(h, p, now) {
  const same = h.a === p.a, first = Math.max(now, Math.ceil(Math.max(h.t0, p.t0) - EPS)), last = Math.min(h.t1, p.t1);
  for (let t = first; t <= last; t++) { const x = along(h, t), y = along(p, t); if (same ? x < y - EPS : x + y < 1 - EPS) continue; if (t > first) return t; const k = h.on ? 1 : 0, u = along(h, t - k), v = along(p, t - k); return (same ? u > v + EPS : u + v > 1 + EPS) ? null : t; }
  return null;
}
// f의 군대가 성(castle)이나 길 위(army)에서 나서서 물러나는 군대 p를 가장 빨리 따라잡는 길 | null
// → { day 따라잡는 날, path:[성 …], roads, legs:[길마다 날수. 마지막은 만날 때까지], meet:{ x, b, t }, back 길 위에서 돌아서는지 }. path의 마지막 둘(x, b)이 만나는 길이고 t는 x에서 b까지의 어디쯤(0~1)인지다
export function chase(s, f, { castle = null, army = null }, p) {
  if (!T.HUNT_PACE || !huntable(s, f, p)) return null;
  const now = s.day, trail = trailOf(p), end = trail[trail.length - 1].t1, pace = days => paceOf({ prey: p.id }, days), day = {}, todo = []; let best = null;
  const walk = (h, path, roads, legs, back) => {
    const start = Math.max(h.t0, now);
    for (const q of trail) if (q.road === h.road) { const t = crossing(h, q, now); if (t !== null && (!best || t < best.day)) best = { day: t, path: [...path, h.b], roads: [...roads, h.road], legs: [...legs, t - start], meet: { x: h.a, b: h.b, t: clamp(along(h, t), 0, 1) }, back }; }
    if (h.t1 < end && passes(s, f, h.b) && !(day[h.b] <= h.t1)) { day[h.b] = h.t1; todo.push({ c: h.b, t: h.t1, path: [...path, h.b], roads: [...roads, h.road], legs: [...legs, h.t1 - start], back }); }
  };
  if (castle) { day[castle] = now; todo.push({ c: castle, t: now, path: [castle], roads: [], legs: [], back: false }); }
  else {
    // 이미 그를 쫓는 군대는 걷던 그대로, 다른 군대는 걸음을 바꾸어 센다. 돌아서는 길도 함께 본다
    const a = army, at = armyPos(a, now), full = a.road >= 0 ? pace(roadOf(a.from, a.to).days) : 0, way = (from, to, k, back) => { const left = Math.max(1, Math.round((1 - k) * full)); walk({ a: from, b: to, road: a.road, t0: now + left - full, t1: now + left }, [from], [], [], back); };
    if (a.prey === p.id || !full) walk({ a: a.from, b: a.to, road: a.road, t0: a.day0, t1: a.day1, on: a.prey === p.id }, [a.from], [], [], false); else way(a.from, a.to, at, false);
    if (full) way(a.to, a.from, 1 - at, true);
  }
  while (todo.length) {
    todo.sort((x, y) => x.t - y.t || (x.c < y.c ? -1 : 1)); const n = todo.shift(); if (n.t > day[n.c] || (best && n.t >= best.day)) continue;
    for (const m of NEAR[n.c]) walk({ a: n.c, b: m.id, road: m.road, t0: n.t, t1: n.t + pace(m.days) }, n.path, n.roads, n.legs, n.back);
  }
  return best;
}
// 그 군대를 쫓아 나설 수 있는 장수인지. 방금 그 군대를 이긴 장수는 지쳤어도 곧바로 나선다. 쫓기는 쪽도 지쳐 있다
export const eager = (s, id, p) => fit(s, id) || (!!p.beat && p.beat.by.includes(id) && vigorNow(s, id) >= T.HUNT_VIGOR);
export const hunters = (s, castle, p) => readyIn(s, castle).filter(id => eager(s, id, p));
// 그 성에서 쫓아 나설 만한 군대와 이길 가망 | null. 쫓기는 쪽보다 한 명 많게까지, 전선에는 둘(후방에는 하나)을 남긴다. stay 남기는 예비병(장수 몇 명 몫)
export function packOf(s, f, at, p, { stay = T.STAY } = {}) {
  const who = hunters(s, at, p), n = Math.min(T.PARTY, who.length, readyIn(s, at).length - (isFront(s, at) ? 2 : 1), p.officers.length + 1), unit = unitOf(s, f); if (n < 1) return null;
  const officers = bestLineup(s, who, n, p.officers, null, 0), troops = Math.round(clamp(s.castles[at].troops - stay * unit, 0, capOf(s, officers))); if (troops < officers.length * T.LEFT * unit) return null;
  return { officers, troops, p: odds(s, { ids: officers, men: troops }, { ids: p.officers, men: p.men }) };
}
// 쫓는 길을 군대에 적는다
export function follow(s, a, r) {
  const at = armyPos(a, s.day), was = a.prey; a.path = [...r.path]; a.leg = 0; a.from = r.path[0]; a.to = r.path[1]; return { at: r.back ? 1 - at : at, was };
}
// 날마다: 쫓던 군대가 아직 따라잡을 수 있는지 본다. 놓쳤으면 돌아온다
export function keepUp(w, a) {
  const s = w.s, p = s.armies.find(x => x.id === a.prey), r = p ? chase(s, a.f, { army: a }, p) : null;
  if (r) { if (r.back || r.path.join() !== a.path.slice(a.leg || 0).join()) { const { at } = follow(s, a, r); if (r.back) stride(s, a, at); } return; }
  const who = a.quarry; turnBack(w, a); if (a.f === s.player && s.armies.includes(a)) { const text = L.lostPrey(s, a, who); w.tell('march', text, { castle: goalOf(a), army: a.id, who: a.officers }); w.emit({ t: 'missed', army: a.id, castle: goalOf(a), officers: [...a.officers], text }); }
}

// ── 컴퓨터 군주 ── 성에서 싸워 이긴 바로 그날, 물러나는 적을 쫓을지 정한다
export function pursuits(w) {
  const s = w.s;
  for (const p of [...s.armies]) { if (!p.beat || !p.beat.hot) continue; delete p.beat.hot; const at = p.beat.at, f = at && s.castles[at].f; if (f && f !== p.f && s.ai[f]) pursue(w, f, at, p); }
}
// 이길 만하고 성에 지킬 사람이 남으면 나선다. 이웃한 적이 이미 그 성으로 오고 있으면 나서지 않는다
function pursue(w, f, at, p) {
  const s = w.s, us = p.f === s.player, k = us ? w.difficulty : 1; if (s.armies.some(a => against(s, a, f) && goalOf(a) === at)) return;
  const r = chase(s, f, { castle: at }, p), x = r && packOf(s, f, at, p, { stay: T.STAY_SURE }); if (!x || x.p < T.HUNT_DARE[k] || frac(s.seed, 'hunt', f, p.id, s.day) >= T.HUNT_ROLL[k]) return;
  const a = send(w, { f, from: at, to: r.path[r.path.length - 1], officers: x.officers, troops: x.troops, kind: 'attack', meet: true, path: r.path, prey: p });
  if (us) { const text = L.warnHunt(s, a, p, r.day); w.tell('warn', text, { castle: goalOf(p), army: a.id, who: [a.officers[0]], big: true }); w.emit({ t: 'warn', stage: 'hunt', stop: true, f, from: at, to: goalOf(p), army: a.id, prey: p.id, officers: [...a.officers], troops: a.troops, days: r.day - s.day, day1: r.day, text }); }
}
