// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 사는 사람(인구): 성의 크기, 벌이에 곱하는 값, 머물 자리. 값은 const.js의 '사는 사람'에 있다.
// s.castles[id]에 적는 것: pop 사는 사람, top 지금 주인 아래에서 가장 컸던 크기(새 크기가 될 때 한 번만 알린다), hurt 마지막으로 싸움을 겪은 날, guests 자리가 없어 손님으로 머무는 장수
import { T, ruleOf } from './const.js';
import { TOWNS, CASTLE, isFront, goalOf, against, ownWays, isGate } from './map.js';
import { send } from './march.js';
import { clamp } from './rand.js';
import * as L from './lines.js';

// ── 크기 ── 0 작은 성, 1 중간 성, 2 큰 성. 사는 사람만 보고 정한다
export const sizeFor = pop => (pop >= T.SIZE_AT[2] ? 2 : pop >= T.SIZE_AT[1] ? 1 : 0);
export const sizeOf = (s, id) => sizeFor(s.castles[id].pop);
// 성에 둘 수 있는 예비병. 관문에는 머무는 장수들이 데려온 병사만 있다
export const capMen = (s, id) => (isGate(id) ? T.PARTY * T.ESCORT : [T.CAP_SMALL, T.CAP, T.CAP_BIG][sizeOf(s, id)]);
// 양쪽에서 많아야 몇 명까지 나서는 싸움인가. a와 b는 두 쪽의 장수 수, size는 성의 크기(길에서는 0), great는 이름난 적장이 끼었는지.
// 어느 한쪽이 셋까지만 왔으면 셋이다. 둘 다 넘으면 성의 크기만큼 나서고, 이름난 적장이 끼면 어디서나 다섯이다
export const manyIn = (a, b, size, great) => (a > T.SMALL && b > T.SMALL ? (great ? T.BIG : T.HOLD[size]) : T.SMALL);
// 그 성의 싸움에서 위의 size로 넣을 값. 관문에 머무는 다섯은 모두 나와 지킨다
export const holdSize = (s, id) => (isGate(id) ? 2 : sizeOf(s, id));

// ── 벌이 ── 들어오는 금과 저절로 느는 예비병은 농사 × 이 값을 따른다. 농사는 얼마나 잘 사는지, 이 값은 얼마나 많이 사는지다.
// 예전 판(207년, 208년)에서는 그 성에 처음 살던 사람을 1로 친다. 그래서 이어서 하는 사람의 금과 병사가 하루아침에 달라지지 않는다
export const folkMul = (s, id) => (s.castles[id].pop / (ruleOf(s, 'POP_REF') || CASTLE[id].pop)) ** T.POP_POW;
// 다스리는 땅의 크기: 성마다 처음에 얼마나 벌던 곳인지를 더한다(보통 성 하나가 1). 처음 값으로 세는 까닭은, 성을 키우면 키운 만큼 모두 우리 몫이 되게 하려는 것이다. 예전 판에서는 성의 수다
const WORTH = new Map();
const worthOf = c => { let v = WORTH.get(c); if (v === undefined) WORTH.set(c, v = c.pop ? c.farm * (c.pop / T.POP_REF) ** T.POP_POW / T.LAND : 0); return v; };
export const landOf = (s, f) => { const flat = !ruleOf(s, 'LAND'); let n = 0; for (const c of TOWNS) if (s.castles[c.id].f === f) n += flat ? 1 : worthOf(c); return n; };

// ── 늘고 줄기 ──
// 한 해에 느는 몫과 그 까닭. 농사가 좋고 조용할수록 많이 모이고, 적과 맞닿았거나 싸움이 지나간 곳은 더디다
function rate(s, id) {
  const c = s.castles[id], l = [[(c.farm - T.POP_FARM_AT) * T.POP_FARM, c.farm >= T.POP_FARM_AT ? 'farm' : 'poor']], calm = s.day - (c.hurt ?? -T.POP_CALM);
  if (c.f && isFront(s, id)) l.push([-T.POP_FRONT, 'front']);
  if (calm < 360) l.push([-T.POP_HURT, 'hurt']); else if (calm >= T.POP_CALM) l.push([T.POP_QUIET, 'quiet']);
  return { k: T.POP_YEAR + l.reduce((n, x) => n + x[0], 0), why: l.filter(x => Math.abs(x[0]) >= .003).sort((a, b) => Math.abs(b[0]) - Math.abs(a[0])).slice(0, 2).map(x => x[1]) };
}
const put = (c, n) => { c.pop = Math.max(Math.min(c.pop, T.POP_MIN), Math.round(n)); };
// 달마다. 우리 성이 처음으로 새 크기가 되면 알린다
export function popMonth(w) {
  const s = w.s;
  for (const { id } of TOWNS) {
    const c = s.castles[id]; if (!c.pop) continue; put(c, c.pop * (1 + rate(s, id).k / 12));
    const k = sizeOf(s, id); if (k <= (c.top ??= k)) continue; c.top = k; if (c.f !== s.player) continue;
    const text = L.grown(id, k); w.tell('grown', text, { castle: id, big: true }); w.emit({ t: 'grown', castle: id, size: k, name: L.SIZES[k], gain: L.sizeGain(k), text });
  }
}
// 싸움을 겪으면 사람이 떠난다. 주인이 바뀌면(fell) 새 주인의 눈으로 크기를 다시 본다
export function flight(s, id, k, fell = false) { const c = s.castles[id]; if (!c.pop) return; put(c, c.pop * (1 - k)); c.hurt = s.day; if (fell) c.top = sizeOf(s, id); }
// 1월의 징병: 병사 한 명에 사람 열 명이 줄어든다(식구도 함께 고을을 떠난다). draftMax는 모을 수 있는 병사의 끝
export const draftMax = (s, id) => Math.max(0, Math.floor((s.castles[id].pop - T.POP_MIN) / T.POP_MAN));
export const draft = (s, id, n) => put(s.castles[id], s.castles[id].pop - n * T.POP_MAN);
// 1월의 농사: 정치가 높을수록 많은 사람이 찾아와 산다. k번째로 돕는 사람은 앞사람의 절반만큼 모은다
export const comers = (s, id, pol, k = 0) => Math.round(s.castles[id].pop * (T.POP_JOB[0] + (T.POP_JOB[1] - T.POP_JOB[0]) * clamp((pol - 40) / 55, 0, 1)) / 2 ** k / 100) * 100;
// 조금만 더 모으면 새 크기가 되는 성
export const budding = (s, id) => { const hi = T.SIZE_AT[sizeOf(s, id) + 1]; return !!hi && s.castles[id].pop >= hi * .8; };

// 화면에 보여 줄 한 성의 사람들. 사람이 살지 않는 곳(관문)이면 null
export function popOf(w, id) {
  const s = w.s, c = s.castles[id]; if (!c.pop) return null; const size = sizeOf(s, id), lo = T.SIZE_AT[size], hi = T.SIZE_AT[size + 1] || lo * 2, r = rate(s, id);
  return {
    pop: c.pop, text: L.folk(c.pop), size, name: L.SIZES[size], at: [lo, hi], next: size < 2 ? { at: hi, name: L.SIZES[size + 1], gain: L.sizeGain(size + 1) } : null,
    year: Math.round(c.pop * ((1 + r.k / 12) ** (13 - s.month) - 1) / 100) * 100, why: r.why.map(L.folkWhy), room: roomOf(s, id),
  };
}

// ── 자리 ── 성마다 머물 수 있는 장수가 크기로 정해져 있다.
// 길 위에 있어도 그 성에 자리가 있는 장수를 함께 센다: 옮겨 오거나 돌아오는 장수, 그 성에서 싸우러 나간 장수(base), 그 성에서 사신으로 떠난 장수(home)
const seatOf = a => (a.kind === 'move' || a.kind === 'retreat' ? goalOf(a) : a.base || a.from);
export function roomOf(s, id) {
  const c = s.castles[id]; let n = c.officers.length; for (const a of s.armies) if (a.f === c.f && seatOf(a) === id) n += a.officers.length; if (c.f === s.player) for (const e of s.envoys) if (e.home === id) n++;
  return { n, max: isGate(id) ? T.PARTY : T.ROOM[sizeOf(s, id)] };
}
export const roomLeft = (s, id) => { const r = roomOf(s, id); return Math.max(0, r.max - r.n); };
// 우리 땅을 지나 가장 가까운, 자리가 있는 성 { id, days } | null
export const seatNear = (s, id) => ownWays(s, id).find(x => roomLeft(s, x.id) > 0) || null;
// 적이 오고 있는 성에는 도우러 온 장수가 자리와 상관없이 들어간다. 좁은 관문에는 언제나 다섯까지다
const alarm = (s, id) => !isGate(id) && s.armies.some(a => against(s, a, s.castles[id].f) && goalOf(a) === id);

// 장수들이 성에 머물 자리를 찾는다. 앞사람부터 들어가고, 넘치는 사람은 가장 가까운 자리 있는 성으로 마저 간다. 어디에도 없으면 손님으로 머문다: 일을 맡지도 싸움에 나서지도 않고, 자리가 나면 들어간다.
// over: 자리를 보지 않는다(이야기로 찾아온 사람, 방금 빼앗은 성). quiet: 소식에 적지 않는다(부르는 쪽이 글에 붙인다). → 옮겨 가거나 손님이 된 일을 알리는 글, 모두 들어갔으면 ''
export function lodge(w, ids, id, { over = false, quiet = false } = {}) {
  const s = w.s, c = s.castles[id], k = over || alarm(s, id) ? ids.length : roomLeft(s, id), out = []; let rest = ids.slice(k);
  const stay = (l, x) => { const o = s.officers[x]; o.state = 'ok'; o.at = id; o.army = null; l.push(x); };
  for (const x of ids.slice(0, k)) stay(c.officers, x);
  while (rest.length) {
    const to = seatNear(s, id) || (isGate(id) && ownWays(s, id)[0]); if (!to) { for (const x of rest) stay(c.guests ||= [], x); out.push(L.asGuest(id, rest)); break; }
    const go = rest.slice(0, Math.max(1, roomLeft(s, to.id))); rest = rest.slice(go.length); out.push(L.goesOn(s, id, send(w, { f: c.f, from: id, to: to.id, officers: go, kind: 'move' })));
  }
  if (!quiet && c.f === s.player) for (const text of out) w.tell('move', text, { castle: id, who: ids.slice(k) });
  return out.join('. ');
}
// 날마다: 자리가 나면 손님이 들어가고, 다른 성에 자리가 나면 그리로 간다
export function admit(w, id) {
  const s = w.s, c = s.castles[id], l = c.guests; if (!l || !(roomLeft(s, id) || alarm(s, id) || seatNear(s, id))) return;
  delete c.guests; const k = c.officers.length; lodge(w, l, id); const inn = c.officers.slice(k);
  if (inn.length && c.f === s.player) w.tell('move', L.seated(id, inn), { castle: id, who: inn });
}
export const isGuest = (s, x) => { const c = s.castles[s.officers[x].at]; return !!(c && c.guests && c.guests.includes(x)); };
// 성을 떠난다(자리가 있던 장수든 손님이든)
export function unseat(s, x) { const c = s.castles[s.officers[x].at]; if (!c) return; c.officers = c.officers.filter(y => y !== x); if (!c.guests) return; c.guests = c.guests.filter(y => y !== x); if (!c.guests.length) delete c.guests; }
