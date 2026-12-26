// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 어림: 싸워 보기 전에 이길 가망을 짐작한다. 컴퓨터 군주, 추천, 도움말이 함께 쓴다.
import { NEXT, foesNear, roadOf, roadZones, against, goalOf, dayEnd, headOf, isGate, nextTo } from './map.js';
import { T } from './const.js';
import { makeOff, isGreat, fit, vigorNow, unitOf, menCap, levelOf } from './people.js';
import { Q, quality, knack, vim, typeMul, townOdds } from './quick.js';
import { bestLineup, lineOf, ranks } from './war.js';
import { readyIn, capOf, sumMen } from './march.js';
import { capMen, holdSize, manyIn } from './folk.js';
import { OFFICER } from '../data/officers.js';
import { troopOf } from '../data/books.js';
import { clamp } from './rand.js';

// quickBattle을 수만 번 돌려 맞춘 값(quick.js의 Q가 바뀌면 다시 맞춘다). 나서는 수가 많을수록 힘의 차이가 뚜렷하게 드러난다.
// [힘의 비율, 나서는 수의 차이, 성을 치는 쪽의 불리함(음수면 유리함), 성벽이 50보다 50 높을 때 더해지는 불리함(성 사람의 수는 힘에 이미 들어 있다)]
const FIT = { 3: [4.25, -.48, .29, .3], 4: [5.01, 0, .12, .39], 5: [5.67, -.18, .19, .5] };

// n명씩 나서는 싸움에서 힘 x가 힘 y를 이길 가망. more 나서는 수의 차이, wall 치는 성의 성벽(길에서 싸우면 null)
export const tilt = (n, x, y, more, wall = null) => { const [k, c, d, e] = FIT[n]; return 1 / (1 + Math.exp(-(k * Math.log(x / y) - c * more - (wall === null ? 0 : d + e * (wall - 50) / 50)))); };

// 병사는 한 수로도, { 장수: 병사 }로도 받는다. 한 수면 힘센 장수부터 채운 것으로 친다
const count = m => (typeof m === 'number' ? m : sumMen(m));
// 한쪽의 힘. side = { ids, men, castle, guard }. 지친 장수는 지금 체력만큼만 힘을 낸다
function might(s, side, n, foes) {
  const line = lineOf(s, side, n, foes, null, 0), men = ranks(s, side, line, n).all;
  let sum = 0;
  for (const id of line) {
    const o = makeOff(s, id); let k = 1; if (foes.length) { k = 0; for (const x of foes) k += typeMul(o.troop, troopOf(x, s.officers[x])); k /= foes.length; }
    sum += (Math.max(1, men[id]) + Q.OWN) / (200 + Q.OWN) * quality(o) * knack(o) * vim(o) * k;
  }
  return sum;
}
// 양쪽에서 몇 명까지 나서는 싸움인가(war.js의 countFor와 같은 규칙)
const manyOf = (s, a, b, siege) => manyIn(a.length, b.length, siege ? holdSize(s, siege) : 0, [...a, ...b].some(id => isGreat(id) && s.officers[id].f !== s.player));
// 이 장수들이 치러 가면 성에서 실제로 맞서 싸우는 적: { all 성의 병사, officers 나서는 장수 수, men 그들이 이끄는 병사(성 사람도 든다) }. 이끌 장수가 모자라면 병사가 아무리 많아도 다 나서지 못한다
export function facing(s, ids, castle, by = null) { const g = garrison(s, castle, by), n = manyOf(s, ids, g.ids, castle), line = lineOf(s, g, n, ids, null, 1); if (g.town) return { all: g.men, officers: 0, men: g.men }; return { all: g.men, officers: line.length, men: sumMen(ranks(s, g, line, n).all) }; }
// 플레이어의 군대와 맞서는 군대는 전투에서 난이도만큼 힘이 다르다(quick.js의 HARD). 어림에서도 같은 만큼 보아야 화면의 말과 컴퓨터 군주의 셈이 실제 결과와 맞는다
const grade = (s, a, b) => { const mine = x => s.officers[x.ids[0]].f === s.player; return mine(b) && !mine(a) ? Q.HARD[levelOf(s)] : 1; };
// a가 b를 이길 가망(0~1). b.day를 주면 b의 장수들이 그날까지 성에서 쉰 것으로 친다
export function odds(s, a, b, siege = null) {
  if (!b.ids.length) return !a.ids.length ? 0 : b.town && b.men > 0 ? townOdds(lineOf(s, a, T.PER, [], null, 0).map(id => troopOf(id, s.officers[id])), b.men) : .99; if (!a.ids.length) return .01;      // 주인 없는 성은 성 사람들만 지킨다
  const n = manyOf(s, a.ids, b.ids, siege);
  const x = might(s, a, n, b.ids) * grade(s, a, b), y = might(b.day > s.day ? { ...s, day: b.day } : s, b, n, a.ids) * grade(s, b, a); if (!y) return .99; if (!x) return .01;
  return tilt(n, x, y, Math.min(a.ids.length, n) - Math.min(b.ids.length, n), siege ? s.castles[siege].wall : null);
}
// 그 성을 지키게 될 장수와 병사. by를 주면 그날까지 돌아오거나 도우러 닿을 부대도 센다. day는 싸움이 벌어질 날(그때까지 쉰다)
export function garrison(s, id, by = null, day = Number.isFinite(by) && by !== null ? by : s.day) {
  const c = s.castles[id], r = { ids: readyIn(s, id), men: c.troops, castle: id, guard: c.guard, day, town: c.f === null };
  if (by !== null) for (const a of s.armies) if (a.f === c.f && a.kind !== 'attack' && goalOf(a) === id && dayEnd(a) <= by) { r.ids = [...r.ids, ...a.officers]; r.men += a.troops; }
  return r;
}
export const siegeOdds = (s, ids, men, castle, more = [], by = null, day = undefined) => { const g = garrison(s, castle, by, day); return odds(s, { ids, men }, more.length ? { ...g, ids: [...g.ids, ...more.flatMap(x => x.ids)], men: g.men + more.reduce((n, x) => n + count(x.men), 0) } : g, castle); };
// a가 아직 성에 있으면 그 성으로 오는 길을 막아서는 것이다: 성 사람들이 함께 나간다
export const fieldOdds = (s, a, b) => { const o = a.ids.length ? s.officers[a.ids[0]] : null; return odds(s, a.home === undefined && o && o.state === 'ok' ? { ...a, home: o.at } : a, b); };
// 우리 부대 a가 제 성에서 나와 길을 막아선 부대 b를 뚫을 가망
export const blockedOdds = (s, a, b) => 1 - odds(s, { ids: b.officers, men: b.men || b.troops, home: b.from }, { ids: a.officers, men: a.men || a.troops });
// 길에서 한 번 싸우고 난 뒤의 모습(어림에만 쓴다): 싸운 장수들의 체력이 준다
const after = (s, ids, k) => ({ ...s, officers: { ...s.officers, ...Object.fromEntries(ids.map(id => [id, { ...s.officers[id], vigor: { k: vigorNow(s, id) * k, day: s.day } }])) } });
// 성을 나가 길에서 막아설 부대(지친 장수는 나서지 못한다). foe = { ids, men, from 떠나온 성 }, least 성에 적어도 이만큼은 남긴다.
// p 길에서 이길 가망, hold 성을 지킬 가망(길에서 져도 성으로 돌아와 한 번 더 막을 수 있다)
export function block(s, castle, foe, least = 0) {
  const c = s.castles[castle], ids = readyIn(s, castle), able = ids.filter(x => fit(s, x)), r = roadOf(castle, foe.from); if (!able.length || !r) return null;
  const zones = roadZones(r.road, castle), busy = s.armies.some(x => against(s, x, c.f) && headOf(s, x) === castle && x.from !== foe.from); let best = null;
  const unit = unitOf(s, c.f), many = count(foe.men); if (busy) least = Math.max(1, least);
  for (const keep of ids.length > 3 ? [least, least + 1] : [least]) {
    const n = Math.min(T.PARTY, able.length, ids.length - keep); if (n <= 0) continue;
    const officers = bestLineup(s, able, n, foe.ids, zones, 0), men = Math.round(clamp(c.troops - (ids.length > n ? T.LEFT * unit : 0), 0, capOf(s, officers))); if (men < n * T.LEFT * unit) continue;
    const p = fieldOdds(s, { ids: officers, men, home: castle }, foe), again = 1 - odds(after(after(s, officers, T.ROAD_LOSE_HP), foe.ids, T.ROAD_WIN_HP), { ids: foe.ids, men: many * (1 - T.ROAD_WIN) }, { ids, men: c.troops - men + men * (1 - T.ROAD_LOSE) * (1 - T.ROUT), castle }, castle), hold = p + (1 - p) * again;
    if (!best || hold > best.hold) best = { officers, troops: men, p, hold };
  }
  return best;
}

// from에서 to로 보낼 가장 좋은 부대. 지친 장수는 보내지 않는다. 장수 keep명(지친 장수도 센다)과, 장수 stay명이 이끌 만큼의 예비병은 남긴다. by: 이날까지 그 성에 닿을 응원군도 센다(빼면 우리가 닿는 날)
// 큰 성과 이름난 적장 앞에서는 넷부터 적도 다섯까지 나선다. 그럴 때 셋만 보내는 편이 나으면 셋만 보낸다. 어느 쪽도 가망이 없으면 많이 보내 지치게 한다
// skip: 되도록 성에 남길 장수(남는 사람으로 센다), unit: 한 사람이 이끄는 병사의 평균(unitOf)을 이미 알면 준다
export function party(s, from, to, o = {}) {
  if (s.castles[to].f === null) o = { ...o, max: Math.min(o.max ?? T.PARTY, T.SMALL) };      // 주인 없는 성에는 셋이면 넉넉하다
  const all = muster(s, from, to, o); if (!all || all.officers.length <= T.SMALL || (o.must || []).length > T.SMALL) return all;
  const few = muster(s, from, to, { ...o, max: T.SMALL }); return few && few.p >= T.FEW && few.p > all.p + .02 ? few : all;
}
function muster(s, from, to, { keep = 2, stay = T.STAY, max = T.PARTY, must = [], by, skip = null, unit = unitOf(s, s.castles[from].f) } = {}) {
  const day = s.day + ((nextTo(s, s.castles[from].f, from, to) || {}).days || 0); by ??= day;
  const here = readyIn(s, from), ids = here.filter(x => fit(s, x) && x !== skip), n = Math.min(max, ids.length, here.length - keep); if (n <= 0) return null;
  const foes = garrison(s, to, by).ids, first = must.filter(x => ids.includes(x)).slice(0, n);
  const officers = [...first, ...bestLineup(s, ids.filter(x => !first.includes(x)), n - first.length, foes, null, 0)];
  const men = Math.round(clamp(s.castles[from].troops - stay * unit, 0, capOf(s, officers)));
  if (men < officers.length * T.LEFT * unit) return null;
  return { officers, troops: men, p: siegeOdds(s, officers, men, to, [], by, day) };
}
// 이웃한 적이 이 성을 칠 때 가장 위험한 가망. 이미 이 성으로 오고 있는 우리 군사도 지키는 쪽에 넣는다
export function danger(s, id) {
  let worst = { p: 0, from: null };
  // 우리 관문이 막아 주는 길은 빼고, 관문에 머무는 적은 지키기만 하므로 뺀다
  for (const n of foesNear(s, id)) { if (isGate(n.id) || !nextTo(s, s.castles[n.id].f, n.id, id)) continue; const x = party(s, n.id, id, { keep: 1, stay: T.STAY_SURE, by: Infinity }); if (x && x.p > worst.p) worst = { p: x.p, from: n.id, days: n.days, officers: x.officers, troops: x.troops }; }
  return worst;
}
// 지치게 하는 공격: 더 기다려도 보낼 부대가 커지지 않을 때(성에 병사가 가득하거나, 나설 장수들이 거느릴 병사를 다 채웠다).
// 한 번에 이기기는 어려워도 둘러싼 병사가 지키는 병사보다 훨씬 많으면 거듭 쳐서 병사와 성벽을 줄일 수 있다. x는 party()의 값.
export function wears(s, from, to, x) {
  const big = x.officers.length > 3; if (s.castles[from].troops < capMen(s, from) * .85 && !(big && x.troops >= capOf(s, x.officers) * .97)) return false;
  const ratio = NEXT[to].filter(n => s.castles[n.id].f === s.castles[from].f).reduce((n, y) => n + s.castles[y.id].troops, 0) / Math.max(1, s.castles[to].troops);
  return x.p >= T.WEAR_MIN ? ratio >= T.WEAR : big && ratio >= T.WEAR_MANY;
}
// 이길 가망을 말로 옮긴다(숫자는 보여 주지 않는다)
const ODDS = ['많이 불리함', '조금 불리함', '해 볼 만함', '유리함', '크게 유리함'];
export function outlook(s, p) { const level = p >= .8 ? 4 : p >= .6 ? 3 : p >= .4 ? 2 : p >= .22 ? 1 : 0; return { level, text: ODDS[level] }; }
