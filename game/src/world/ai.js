// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 컴퓨터 군주. 플레이어와 같은 규칙으로 움직이고, 플레이어도 지도에서 볼 수 있는 것(성마다의 장수와 체력과 병사, 길 위의 군대)만 보고 헤아린다. 다른 군주의 속셈은 모른다.
// 열흘마다 (1) 쳐들어오는 적을 살펴 힘을 모아 막거나 가망 없는 성을 비우고 (2) 달마다 장수를 위태로운 국경과 노리는 성 앞으로 옮기고 (3) 이길 만한 곳을 골라 둘레의 힘을 모아 친다.
// 어느 군주나 같은 머리를 쓴다. 저마다 다른 것은 성격(ZEAL)이고, 난이도마다 다른 것은 머리의 숫자(const.js의 MIND)와 플레이어를 대하는 태도다.
import { T, ruleOf } from './const.js';
import { CASTLE, castlesOf, countOf, foesNear, preyNear, ownNear, ownWays, ahead, nextTo, wayTo, cutWay, isFront, raids, against, tieOf, afar, goalOf, headOf, headDay, dayEnd, isGate } from './map.js';
import { OFFICER, isLord, isGreat, statsOf, grudgeOf, favorOf, makeOff, rosterOf, fit, serves, vigorNow, menCap, unitOf, levelOf, addLoyal, ITEM } from './people.js';
import { frac, clamp } from './rand.js';
import { Q, quality, knack, vim } from './quick.js';
import { readyIn, fitIn, send, capOf, turnBack } from './march.js';
import { siegeOdds, blockedOdds, block, party, outlook, garrison, tilt } from './judge.js';
import { suggestFor, workAll, restless } from './january.js';
import { sizeOf, holdSize, manyIn, roomLeft, unseat, isGuest } from './folk.js';
import { bondOf, breakPact, tireOf, atWar, borders } from './pact.js';
import { manGates } from './gates.js';
import * as L from './lines.js';

const roll = (s, ...k) => frac(s.seed, s.day, ...k), mind = (s, key) => T.MIND[key][levelOf(s)], news = s => mind(s, 'NEWS'), sig = v => 1 / (1 + Math.exp(-v)), sum = l => l.reduce((a, b) => a + b, 0);
// 군주의 성격. 작은 천하에서는 모두 같다
export const zeal = (s, f) => (s.map !== 'small' && ruleOf(s, 'ZEAL')[f]) || 1;
const shy = (s, f) => (1 - zeal(s, f)) * T.ZEAL_DARE;
// 노릴 수 있는 이웃 성. 약속을 깨기로 마음먹은 해(pact.js의 tireOf)에는 동맹의 성도 넣는다
const targets = (s, f, a) => (s.ai[f].turn === s.year ? ahead(s, f, a).filter(n => s.castles[n.id].f !== f) : preyNear(s, a)).filter(n => !mercy(s, n.id));
// 가까운 이웃일수록 덜 노리고, 미운 이웃일수록 더 노린다: 바라는 마음에 곱하는 값(친밀도 50이면 1)과 나서는 문턱에 더하는 값
const keen = (s, f, foe) => (foe === null ? 1 : 1.5 - bondOf(s, f, foe) / 100), fond = (s, f, foe) => (foe === null ? 0 : (bondOf(s, f, foe) - T.BOND) / 100 * T.BOND_DARE);
// 천하가 열린 지 얼마 안 됐을 때는 하나 남은 성을 치지 않는다. 약한 군주도 이야기에 나올 틈을 준다
const mercy = (s, to) => { const f = s.castles[to].f; return s.map !== 'small' && f !== null && s.day < ruleOf(s, 'MERCY')[f === s.player ? 1 : 0] && countOf(s, f) === 1; };

// ── 보고 헤아리기 ──
// 모든 판단을 하나의 자로 잰다. 장수의 힘, 병사, 땅이 제 세력에 견주어 얼마나 늘고 주는지가 값(worthOf)이고, 성마다 '빼앗길 걱정(riskOf) x 그때 잃을 것(fallOf)'이 근심(worry)이다.
// 장수를 옮길 때도(post) 칠 곳을 고를 때도(valueOf) 이 근심을 함께 보므로, 집을 비운 채 멀리 가거나 지킬 수 없는 땅으로 뻗지 않는다.
const lead = men => (Math.max(1, men) + Q.OWN) / (200 + Q.OWN), powerOf = (s, id) => { const o = makeOff(s, id); return quality(o) * knack(o) * vim(o); };
// 장수의 힘: 실력과 저절로 싸울 때의 솜씨, 지금 체력, 이끌 수 있는 병사를 곱한다
const might = (s, id) => powerOf(s, id) * lead(menCap(s.officers[id]));
const strong = (W, ids) => [...ids].sort((a, b) => W(b) - W(a) || (a < b ? -1 : 1));
// 오늘 이 군주가 보는 형편: own 제 성, at 성마다 센 차례로 늘어선 장수, P 병사를 뺀 힘, cap 이끌 수 있는 병사, W 모두 이끌 때의 힘, K 지친 것을 빼지 않은 값어치, unitBy 세력마다의 한 사람 몫, ways 제 땅만 지나 닿는 성, press 적이 오고 있는지, one 성 하나의 값(문턱과 수고를 재는 단위)
function look(w, f) {
  const s = w.s, own = castlesOf(s, f), P = {}, C = {}, K = {}, V = {}, U = {}, Y = {}, Z = {}, all = rosterOf(s).filter(x => s.officers[x].f === f && serves(s.officers[x]));
  const e = { w, s, f, own, A: s.ai[f], unit: unitOf(s, f), at: {}, foes: {}, heat: {}, stir: {}, unitBy: g => (U[g] ??= unitOf(s, g)), ways: c => (Y[c] ??= ownWays(s, c)), press: c => (Z[c] ??= s.armies.some(a => against(s, a, f) && headOf(s, a) === c)), P: id => (P[id] ??= powerOf(s, id)), cap: id => (C[id] ??= menCap(s.officers[id])), W: id => (V[id] ??= e.P(id) * lead(e.cap(id))), K: id => (K[id] ??= e.W(id) / vim(makeOff(s, id))) };
  for (const c of own) e.at[c] = strong(e.W, readyIn(s, c));
  e.many = all.length; e.skill = sum(all.map(e.K)); e.men = sum(own.map(c => s.castles[c].troops)) + sum(s.armies.filter(a => a.f === f).map(a => a.troops)); e.land = sum(own.map(c => landOf(s, c))); e.one = T.WEIGH[2] / Math.max(2, own.length); e.caught = T.CAUGHT[1] * (mind(s, 'QUIT') ? T.SAVED : 1); return e;
}
const capsOf = (e, ids) => sum(ids.map(e.cap));
// 센 차례로 늘어선 장수 가운데 n명이 병사 men명을 나누어 이끌고 내는 힘
const force = (e, ids, men, n) => { let t = 0; for (let k = 0; k < Math.min(n, ids.length); k++) { const m = Math.min(e.cap(ids[k]), Math.max(0, men)); men -= m; t += e.P(ids[k]) * lead(m); } return t; };
// 장수 a가 병사 men명으로, 장수 b가 병사 hold명으로 지키는 성을 칠 때 이길 어림. siegeOdds와 같은 식을 병종과 전장은 빼고 셈한다. 여러 모습을 빠르게 견줄 때 쓴다
const great = (s, ids) => ids.some(x => isGreat(x) && s.officers[x].f !== s.player), folk = (s, c) => (isGate(c) ? 0 : s.castles[c].wall * ruleOf(s, 'MILITIA'));
function rough(e, castle, a, men, b, hold, worn = 1) {
  if (!a.length) return .01; if (!b.length) return .99; const { s } = e, n = manyIn(a.length, b.length, holdSize(s, castle), great(s, a) || great(s, b)), hard = Q.HARD[levelOf(s)], x = force(e, a, men, n) * (s.officers[b[0]].f === s.player ? hard : 1), y = force(e, b, hold + folk(s, castle), n) * worn * (s.officers[a[0]].f === s.player ? hard : 1);      // 플레이어와 맞서는 편은 난이도만큼 세다(quick.js의 HARD)
  return y > 0 ? tilt(n, x, y, Math.min(a.length, n) - Math.min(b.length, n), s.castles[castle].wall) : .99;
}
const landOf = (s, c) => (isGate(c) ? T.GATE_WANT : 1 + T.WANT_SIZE * sizeOf(s, c));
// 그 성(제 성이나 곧 얻을 성)으로 쳐들어올 수 있는 이웃들 [{ id, g 세력, ids 나설 장수, men, far? 둘레에서 불러 모아야 하는지 }]. 저마다 한 명은 남긴다고 본다. 관문에 머무는 적은 지키기만 한다
function foesAt(e, c) {
  if (e.foes[c]) return e.foes[c]; const { s, f } = e, x = s.castles[c], was = x.f, out = []; x.f = f;
  for (const n of foesNear(s, c)) {
    const g = s.castles[n.id].f; if (!g || isGate(n.id) || !nextTo(s, g, n.id, c)) continue; const here = strong(e.W, readyIn(s, n.id)), ids = here.filter(y => fit(s, y)).slice(0, Math.max(0, Math.min(T.PARTY, here.length - 1)));
    const unit = e.unitBy(g), men = Math.round(clamp(s.castles[n.id].troops - T.STAY_SURE * unit, 0, capsOf(e, ids))); if (ids.length && men >= ids.length * T.LEFT * unit) out.push({ id: n.id, g, ids, men });
    // 그도 둘레의 센 장수를 불러 모을 수 있다
    if (!T.REACH || ids.length >= T.PARTY) continue; let purse = Math.max(0, s.castles[n.id].troops - T.STAY_SURE * unit); const more = [], room = roomLeft(s, n.id);
    for (const b of was === f || (was !== g && !isGate(c)) ? e.ways(n.id) : ownWays(s, n.id)) { if (b.days > T.REACH) break; const l = strong(e.W, readyIn(s, b.id)), k = l.filter(y => fit(s, y)).slice(0, Math.max(0, Math.min(3, l.length - 1))); if (k.length) { more.push(...k); purse += clamp(s.castles[b.id].troops - T.STAY_HELP * unit, 0, capsOf(e, k)); } }
    if (!more.length) continue; const all = strong(e.W, [...ids, ...strong(e.W, more).slice(0, room)]).slice(0, T.PARTY), m = Math.round(Math.min(purse, capsOf(e, all))); if (m >= all.length * T.LEFT * unit) out.push({ id: n.id, g, ids: all, men: m, far: true });
  }
  x.f = was; return (e.foes[c] = out);
}
// 이웃 x가 쳐들어오면 그 성을 빼앗을 가망. 모아야 하는 힘은 덜 친다
const menace = (e, c, x, ids, men, worn = 1) => rough(e, c, x.ids, x.men, ids, men, worn) * (x.far ? T.REACH_P : 1);
// 이웃 g가 틈을 보았을 때 정말로 쳐들어올 만한 정도: 싸우는 중이면 크고, 사이가 가깝거나 느긋한 군주면 작다
const heatBy = (e, g, war) => clamp((war ? T.HOT : T.COOL) * (1.5 - bondOf(e.s, e.f, g) / 100) * clamp(zeal(e.s, g), .5, 1.25), 0, 1), heatOf = (e, g) => (e.heat[g] ??= heatBy(e, g, atWar(e.s, e.f, g)));
// 장수 ids(센 차례)와 병사 men명이 지킬 때 그 성을 빼앗길 걱정(0~1). skip 곧 사라질 이웃 성, worn 지키는 사람들이 지친 정도
function riskOf(e, c, ids, men, skip = null, worn = 1) {
  const by = {}; let safe = 1; for (const x of foesAt(e, c)) if (x.id !== skip) by[x.g] = Math.max(by[x.g] || 0, menace(e, c, x, ids, men, worn) * heatOf(e, x.g)); for (const g in by) safe *= 1 - by[g]; return 1 - safe;
}
// 얻고 잃는 것을 제 세력의 크기에 견주어 잰다. 작은 세력에게는 장수 셋을 잃는 일이 훨씬 무겁다
const part = (now, d) => Math.log(Math.max(.05, 1 + d / Math.max(.01, now))), worthOf = (e, skill, men, land) => T.WEIGH[0] * part(e.skill, skill) + T.WEIGH[1] * part(e.men, men) + T.WEIGH[2] * part(e.land, land);
// 져서 붙잡힐 수 있는 사람들의 힘. 군주는 마지막 성이 떨어질 때(last)가 아니면 몸을 피한다
const risked = (e, ids, last = false) => sum(ids.map(x => (isLord(x) && !last ? 0 : e.K(x))));
// 그 성을 빼앗기면 잃는 것(양수). 지키던 장수의 반 넘게 사로잡히지만, 가망 없는 성에서 물러날 줄 아는 군주(QUIT)는 덜 잃는다
const fallOf = (e, c, ids, men) => -worthOf(e, -e.caught * risked(e, ids, e.own.length < 2), -men, -landOf(e.s, c)), worry = (e, c, ids, men, skip = null, worn = 1) => riskOf(e, c, ids, men, skip, worn) * fallOf(e, c, ids, men);
// 싸우고 있지 않던 이웃을 치면 그와 맞닿은 모든 성이 더 위험해진다
function newWar(e, g) {
  if (g === null || atWar(e.s, e.f, g)) return 0; const more = heatBy(e, g, true) - heatOf(e, g);
  return (e.stir[g] ??= more * sum(e.own.map(c => Math.max(0, ...foesAt(e, c).filter(x => x.g === g).map(x => menace(e, c, x, e.at[c], e.s.castles[c].troops))) * fallOf(e, c, e.at[c], e.s.castles[c].troops))));
}
// from에서 ids가 병사 men명으로 to를 치면 세력이 얼마나 나아지는지. p 이길 가망.
// 이기면 땅과 남은 예비병과 장수를 얻고, 지친 채로 새 성을 지켜야 한다. 지면 나선 장수의 반 가까이와 병사를 잃는다. 어느 쪽이든 떠난 성에는 남은 사람만 있다
function valueOf(e, from, to, ids, men, p) {
  const { s, f } = e, c = s.castles[to], a = s.castles[from], foe = c.f, free = foe === null, held = free ? [] : strong(e.W, garrison(s, to).ids), rest = e.at[from].filter(x => !ids.includes(x)), stay = Math.max(0, a.troops - men);
  const left = men * (free ? .56 : clamp(.1 + .125 * clamp(Math.log(Math.max(.01, p) / Math.max(.01, 1 - p)), -2, 5), .15, .62)), spoil = free ? 0 : Math.max(0, c.troops - capsOf(e, held.slice(0, T.PARTY))), gold = c.gold * (free ? 1 : ruleOf(s, 'LOOT')) / T.PRICE * T.GOLD_MEN;
  let win = worthOf(e, T.CAUGHT[2] * risked(e, held), left + spoil + gold - men, landOf(s, to)); if (c.was === f) win += T.LOST_LAND; if (!free && foe !== s.player && countOf(s, foe) <= 1) win += T.LAST_LAND;
  // 떠난 성이 더 위태로워지는 만큼. 칠 성이 바로 그 위험이었으면 오히려 덜해진다
  const home = worry(e, from, e.at[from], a.troops), open = skip => { const d = worry(e, from, rest, stay, skip) - home; return d > 0 ? d * T.DOOR : d; };
  win -= worry(e, to, strong(e.W, ids), left + spoil, null, T.WORN) + open(to);
  const lose = worthOf(e, free ? 0 : -T.CAUGHT[0] * risked(e, ids), left - men, 0) - open(null);
  return p * win + (1 - p) * lose - newWar(e, foe);
}
// 적이 오고 있는 성
const pressed = (e, c) => e.press(c);
// 그 성에서 빼내도 되는 장수(센 차례). 이웃한 적이 있는 성에는 둘, 후방에는 하나를 남기고, 센 사람부터 간다
const edgy = (e, c) => foesAt(e, c).some(x => !x.far), spareOf = (e, c) => { const l = e.at[c].filter(x => fit(e.s, x) && e.s.officers[x].pin !== e.s.year); return pressed(e, c) || (e.A.plan && (e.A.plan.from === c || e.A.plan.wave === c)) ? [] : l.slice(0, Math.max(0, e.at[c].length - (edgy(e, c) ? 2 : 1))); };
// 장수를 보낼 때 그 성에 남기는 예비병: 남는 장수들이 이끌 만큼
const stayAt = (e, c, left) => (edgy(e, c) ? Math.max(capsOf(e, left.slice(0, T.PARTY)), T.STAY * e.unit) : Math.max(capsOf(e, left.slice(0, 2)), e.unit));
// 이만큼은 나아져야 나선다. 느긋한 군주는 더 바라고, 거친 군주는 잃을 것을 덜 따진다. 플레이어의 허술한 성은 오래 지키지 못할 곳이라도 빼앗으러 온다
const barOf = (e, to) => (T.WORTH + (1 - zeal(e.s, e.f)) * T.WORTH_ZEAL - (e.s.castles[to].f === e.s.player ? T.GREED_ME[levelOf(e.s)] : 0)) * e.one;
// from에서 to를 치러 갈 가장 나은 부대. 나서는 수를 바꾸어 가며 얻을 것과 남는 성의 걱정을 견준다 → { officers, troops, p, v } | null. need 이길 가망의 문턱
function bestParty(e, from, to, need, bar = barOf(e, to)) {
  const { s } = e, here = e.at[from], able = here.filter(x => fit(s, x)), foe = s.castles[to].f, held = foe === null ? [] : strong(e.W, garrison(s, to, s.day + 30).ids), men0 = Math.max(0, s.castles[from].troops - T.STAY * e.unit), list = [];
  for (let k = Math.min(foe === null ? 2 : T.PARTY, able.length, here.length - 1, Math.floor(men0 / (T.LEFT * e.unit))); k > 0; k--) {      // 저마다 적어도 LEFT만큼은 이끌어야 한다
    const ids = able.slice(0, k), men = Math.round(Math.min(men0, capsOf(e, ids))), p = foe === null ? .97 : rough(e, to, ids, men, held, s.castles[to].troops); if (p < need - .12) continue;
    const v = valueOf(e, from, to, ids, men, p); if (v > Math.min(bar, bar * .5)) list.push({ k, v });
  }
  for (const { k } of list.sort((a, b) => b.v - a.v).slice(0, 2)) { const x = party(s, from, to, { keep: here.length - k, max: k, unit: e.unit }); if (!x || x.p < need) continue; const v = valueOf(e, from, to, x.officers, x.troops, x.p); if (v >= bar) return { ...x, v }; }
  return null;
}

// ── 1월 ──
export function aiJanuary(w, f) {
  const s = w.s; if (!countOf(s, f)) return;
  for (const c of castlesOf(s, f)) for (const x of suggestFor(w, c)) s.officers[x.officer].job = { job: x.job, target: x.target };
  workAll(w, f);
  const A = s.ai[f], P = A.plan && A.plan.sure ? A.plan : null; A.plan = P;
  tireOf(w, f); const e = look(w, f);
  A.aim = P ? { from: P.from, to: P.to, year: s.year } : chooseAim(e);               // 이미 알린 출병은 해가 바뀌어도 그대로 한다
  if (A.aim) {
    A.next = Math.max(A.next, s.day + Math.round(frac(s.seed, 'when', f, s.year) * mind(s, 'GAP')));
    const mine = s.castles[A.aim.to].f === s.player, tell = frac(s.seed, 'rumor', f, s.year);
    if (tell < (mine ? .85 : .45)) w.tell('rumor', L.aimRumor(s, f, A.aim), { castle: A.aim.to, big: mine, far: afar(s, A.aim.to) && afar(s, A.aim.from) });
  }
  post(e);
}
// 허술한 국경은 소문이 난다. 어디를 칠지 알려 주는 말이라 쉬움에서만 한다. 1월에 적의 장수들이 모두 자리를 옮긴 뒤에 불러야 소문과 도움말의 수가 같다. 장수가 가고 있는 성은 곧 채워지므로 뺀다
export function weakRumors(w) {
  const s = w.s; if (w.difficulty > 0) return;
  for (const f of Object.keys(s.ai)) {
    const weak = castlesOf(s, f).filter(c => foesNear(s, c).some(n => s.castles[n.id].f === s.player) && readyIn(s, c).length <= 2 && !s.armies.some(a => a.f === f && goalOf(a) === c && a.kind !== 'attack'))[0];
    if (weak) w.tell('rumor', L.weakRumor(s, weak), { castle: weak, big: true });
  }
}
// 섣달마다 보물을 가장 크게 세지는 장수에게 준다. 거둬들이면 서운해하므로 꽤 나을 때만 옮기고, 마음이 식어 1월에 떠날지도 모르는 쓸 만한 장수를 먼저 달랜다(플레이어와 같은 규칙)
function dress(w, f) {
  const s = w.s, ids = rosterOf(s).filter(x => s.officers[x].f === f && serves(s.officers[x])), items = ids.flatMap(id => s.officers[id].items.map(k => [k, id])); let moves = 0; if (!items.length || ids.length < 2) return;
  const power = id => quality(makeOff(s, id)), gain = (id, k) => { const o = s.officers[id], was = o.items; if (was.some(x => ITEM[x].kind === ITEM[k].kind)) return 0; const a = power(id); o.items = [...was, k]; const b = power(id); o.items = was; return b - a; };
  for (const [k, id] of items) {
    const o = s.officers[id]; if (isLord(id)) continue; o.items = o.items.filter(x => x !== k); const mine = gain(id, k);
    const best = ids.filter(x => x !== id).map(x => { const y = s.officers[x], cold = !isLord(x) && y.loyal < T.COLD && !(y.got || []).includes(k); return [x, gain(x, k) * (cold ? 1.6 : 1)]; }).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
    if (!best || best[1] < mine * T.DRESS + .03 || o.loyal + T.LOYAL_TAKE < T.DRESS_LOYAL || moves >= T.DRESS_MOVES) { o.items.push(k); continue; } moves++;
    addLoyal(s, id, T.LOYAL_TAKE); const y = s.officers[best[0]]; y.items.push(k); if (!(y.got ||= []).includes(k)) { y.got.push(k); addLoyal(s, best[0], T.LOYAL_ITEM); }
  }
}
const prey = (w, p) => (p > ruleOf(w.s, 'PREY') ? ruleOf(w.s, 'EASY_PREY')[w.difficulty] : 1);
const spared = (w, f, to, p) => w.s.castles[to].f === w.s.player && p > T.SPARE && frac(w.s.seed, 'spare', f, to, w.s.year, w.s.month) < ruleOf(w.s, 'SPARE_ROLL')[w.difficulty];
// 바라는 마음에 곱하는 값: 미운 이웃을 더 바라고, 천하가 막 열렸을 때는 무너져 가는 이웃을 덜 몰며, 플레이어는 난이도만큼 더 바란다
function likes(e, to, p, ids) {
  const { w, s, f } = e, foe = s.castles[to].f; if (foe === null) return 1; let v = keen(s, f, foe);
  if (foe !== s.player) { if (countOf(s, foe) <= 2) v *= s.day < ruleOf(s, 'FINISH_DAY') ? .6 : ruleOf(s, 'FINISH'); return v; }
  return v * prey(w, p) * ruleOf(s, 'WANT_ME')[w.difficulty] * (1 + T.NUDGE * alone(s)) * (ids.some(x => grudgeOf(s, x)) ? 1.3 : 1);
}
// 올해 노릴 성: 둘레의 센 장수를 그 앞에 모아 쳤을 때 세력이 가장 나아지는 곳. 마음을 자주 바꾸면 장수들이 길에서 헤매므로 노리던 곳을 조금 더 친다 → { from, to, year, v } | null
function chooseAim(e) {
  const { w, s, f, own, W } = e, far = Math.max(T.AIM_DAYS, mind(s, 'GATHER')), spare = Object.fromEntries(own.map(c => [c, spareOf(e, c)])); let best = null;
  for (const a of own) {
    const near = e.ways(a).filter(x => x.days <= far && spare[x.id].length), pool = [...e.at[a].filter(x => fit(s, x)).slice(0, Math.max(0, e.at[a].length - 1)).map(x => [x, a]), ...near.flatMap(n => spare[n.id].map(x => [x, n.id]))].sort((p, q) => W(q[0]) - W(p[0]) || (p[0] < q[0] ? -1 : 1)).slice(0, T.PARTY), ids = pool.map(x => x[0]); if (!ids.length) continue;
    const men = Math.round(Math.min(capsOf(e, ids), Math.max(0, s.castles[a].troops - T.STAY * e.unit) + sum(near.filter(n => pool.some(x => x[1] === n.id)).map(n => Math.max(0, s.castles[n.id].troops - T.STAY_HELP * e.unit)))));
    for (const n of targets(s, f, a)) {
      const foe = s.castles[n.id].f, p = foe === null ? .97 : rough(e, n.id, ids, men, strong(W, garrison(s, n.id, s.day + 40).ids), s.castles[n.id].troops); if (p < dareOf(w, n.id, f) - .08) continue;
      const v = valueOf(e, a, n.id, ids, men, p) * likes(e, n.id, p, ids) * (.85 + .3 * frac(s.seed, 'aim', f, s.year, a, n.id)) * (e.A.aim && e.A.aim.to === n.id ? T.AIM_KEEP : 1); if (v > barOf(e, n.id) && (!best || v > best.v)) best = { from: a, to: n.id, v };
    }
  }
  return best && { from: best.from, to: best.to, year: s.year, v: best.v };
}

// ── 장수를 두는 곳 ──
// 성마다의 근심(worry)과 1월에 할 일, 노리는 성을 얻을 가망을 셈해 두고, 옮기면 세력이 가장 나아지는 장수(한 사람이나 센 차례로 몇 사람)부터 옮긴다.
// 센 장수들은 저절로 가장 위험한 이웃이나 노리는 성 앞에 함께 모이고, 후방에는 한 사람만 남는다
function post(e) {
  const { s, f, own, A } = e; if (own.length < 2) return; const lots = {}, men = {}, days = {}, seats = {}, coming = {};
  for (const a of s.armies) if (a.f === f && !raids(a) && a.kind !== 'block') { const g = goalOf(a); (coming[g] ||= []).push(a); }
  for (const c of own) { const l = coming[c] || []; lots[c] = strong(e.W, [...e.at[c], ...l.flatMap(a => a.officers)]); men[c] = s.castles[c].troops + sum(l.map(a => a.troops)); days[c] = Object.fromEntries(e.ways(c).map(x => [x.id, x.days])); seats[c] = roomLeft(s, c); }
  const aim = A.aim && s.castles[A.aim.from].f === f && s.castles[A.aim.to].f !== f ? A.aim : null, foe = aim && s.castles[aim.to].f, wall = foe ? strong(e.W, garrison(s, aim.to, s.day + 40).ids) : [], prize = aim ? Math.min(T.AIM_MOST, aim.v || 0) * T.POST_AIM : 0;
  const sad = s.month > 10 ? new Set(restless(s, f)) : null;      // 1월에 떠날지도 모르는 사람만 있는 성은 빈 성으로 친다. 새해 첫날 비지 않게 미리 한 사람을 더 보낸다
  const U = (c, all, m) => {
    const l = sad ? all.filter(x => !sad.has(x)) : all; let v = T.POST_WORK[Math.min(T.POST_WORK.length - 1, l.length)] * e.one - T.POST_FEAR * worry(e, c, l, m);
    if (aim && aim.from === c && l.length > 1) { const go = l.slice(0, Math.min(foe === null ? 2 : T.PARTY, l.length - 1)); v += prize * (foe === null ? 1 : clamp((rough(e, aim.to, go, Math.min(capsOf(e, go), Math.max(0, m - T.STAY * e.unit)), wall, s.castles[aim.to].troops) - T.AIM_ODDS[0]) / (T.AIM_ODDS[1] - T.AIM_ODDS[0]), 0, 1)); }
    return v;
  };
  const moved = Object.fromEntries(Object.entries(A.moved || {}).filter(x => s.day - x[1][0] < T.POST_BACK[0])), free = {}, now = {}; A.moved = moved;      // 옮긴 날과 떠난 성. 얼마 전에 떠난 성으로는 좀처럼 돌려보내지 않는다
  for (const c of own) { free[c] = pressed(e, c) || (A.plan && (A.plan.from === c || A.plan.wave === c)) ? [] : e.at[c].filter(x => fit(s, x) && s.officers[x].pin !== s.year && !(moved[x] && s.day - moved[x][0] < T.POST_REST)); now[c] = U(c, lots[c], men[c]); }
  // 한 성에서 떠날 사람들의 모든 묶음: 한 사람씩, 그리고 센 차례로 둘에서 다섯
  const packs = a => { const l = free[a], out = l.map(x => [x]); for (let k = 2; k <= Math.min(T.PARTY, l.length); k++) out.push(l.slice(0, k)); return out.map(ids => { const left = lots[a].filter(x => !ids.includes(x)); if (!left.some(x => e.at[a].includes(x))) return null;      // 오고 있는 사람만 믿고 성을 비우지는 않는다
    const take = Math.round(clamp(men[a] - stayAt(e, a, left), 0, capsOf(e, ids))); return { a, ids, take, loss: now[a] - U(a, left, men[a] - take) }; }).filter(Boolean); };
  const table = Object.fromEntries(own.map(a => [a, packs(a)])), gain = new Map(), gainOf = (x, c) => { const k = `${x.a}|${x.ids.length}|${x.ids[0]}|${c}`; if (!gain.has(k)) gain.set(k, U(c, strong(e.W, [...lots[c], ...x.ids]), men[c] + x.take) - now[c]); return gain.get(k); }, go = [];
  const toil = mind(s, 'TOIL'), costOf = (ids, c, d) => (ids.length * (T.POST_COST[0] + d * T.POST_COST[1]) * toil + ids.filter(x => moved[x] && moved[x][1] === c).length * T.POST_BACK[1]) * e.one;
  // 여러 성의 센 장수를 c로 함께 부른다. 하나씩은 보람이 없어도 넷이 모이면 막거나 칠 수 있다. 떠나면 제 성이 크게 위태로워지는 사람은 두고 온다
  const callIn = c => {
    if (!(aim && aim.from === c) && worry(e, c, lots[c], men[c]) < T.CALL_FROM * e.one) return null; const L = {}, M = {}, N = {}, picks = []; let l = lots[c], m = men[c], lost = 0, top = null;
    const pool = own.filter(a => a !== c && days[a][c] !== undefined && days[a][c] <= T.CALL_FAR).flatMap(a => free[a].map(x => [x, a])).sort((p, q) => e.W(q[0]) - e.W(p[0]) || (p[0] < q[0] ? -1 : 1));
    for (const [x, a] of pool) {
      if (l.length >= T.PARTY + 1 || picks.length >= seats[c]) break; const left = (L[a] || lots[a]).filter(y => y !== x); if (!left.some(y => e.at[a].includes(y))) continue; const m0 = M[a] ?? men[a], take = Math.round(clamp(m0 - stayAt(e, a, left), 0, e.cap(x))), u = U(a, left, m0 - take), d = (N[a] ?? now[a]) - u; if (d > T.CALL_LOSS * e.one) continue;
      L[a] = left; M[a] = m0 - take; N[a] = u; lost += d + costOf([x], c, days[a][c]); l = strong(e.W, [...l, x]); m += take; picks.push({ a, ids: [x], take }); const v = U(c, l, m) - now[c] - lost; if (picks.length > 1 && v > 0 && (!top || v > top.v)) top = { c, v, picks: [...picks] };
    }
    return top;
  };
  for (let guard = 0; guard < T.POST_MOVES; guard++) {
    let best = null;
    for (const a of own) for (const x of table[a]) for (const c of own) { const d = days[a][c]; if (c === a || d === undefined || d > T.SHIFT_FAR || seats[c] < x.ids.length) continue; const v = gainOf(x, c) - x.loss - costOf(x.ids, c, d); if (v > 0 && (!best || v > best.v)) best = { c, v, picks: [x] }; }
    for (const c of own) { const x = callIn(c); if (x && (!best || x.v > best.v)) best = x; }
    if (!best) break; const { c } = best, hit = new Set([c]);
    for (const x of best.picks) {
      const { a } = x; hit.add(a); go.push({ from: a, to: c, ids: x.ids }); for (const id of x.ids) moved[id] = [s.day, a];
      free[a] = free[a].filter(y => !x.ids.includes(y)); lots[a] = lots[a].filter(y => !x.ids.includes(y)); lots[c] = strong(e.W, [...lots[c], ...x.ids]); men[a] -= x.take; men[c] += x.take; seats[a] += x.ids.length; seats[c] -= x.ids.length;
    }
    for (const y of hit) { now[y] = U(y, lots[y], men[y]); table[y] = packs(y); } for (const k of [...gain.keys()]) { const q = k.split('|'); if (hit.has(q[0]) || hit.has(q[3])) gain.delete(k); }
  }
  const ways = {}; for (const g of go) (ways[`${g.from}|${g.to}`] ||= []).push(...g.ids);
  for (const [k, ids] of Object.entries(ways)) { const [from, to] = k.split('|'); escort(e, from, to, ids); }
}
// 장수들이 남는 병사를 데리고 제 성으로 옮겨 간다
function escort(e, from, to, ids, most = Infinity) {
  const { w, s, f } = e, left = readyIn(s, from).filter(x => !ids.includes(x)); send(w, { f, from, to, officers: ids, troops: Math.round(clamp(Math.min(most, s.castles[from].troops - stayAt(e, from, strong(e.W, left))), 0, capOf(s, ids))), kind: 'move' }); e.at[from] = strong(e.W, left);
}

// ── 열흘마다 ──
export function aiThink(w, f) {
  const s = w.s; if (!countOf(s, f)) return; const A = s.ai[f], sent = s.count, e = look(w, f); defend(e); let same = !turnHome(e) && s.count === sent;      // 아무도 움직이지 않았으면 다시 살피지 않아도 된다
  if (s.date <= T.THINK || s.day - (A.lost ?? -999) <= T.THINK) {       // 달마다, 그리고 성을 잃으면 곧바로
    if (!A.plan) A.aim = chooseAim(e); if (s.month === 12 && s.date <= T.THINK) dress(w, f);
    post(e); manGates(w, f); same = false;
  }
  if (A.plan) return aiGo(w, f);
  if (s.month < 12) strike(same ? e : look(w, f));                                          // 한 해의 끝에는 새로 나서지 않는다
}
// 떠나기로 한 날이 되면 열흘째를 기다리지 않고 떠난다
export function aiGo(w, f) { const P = w.s.ai[f].plan; if (P && w.s.day >= P.go) launch(w, f); }
// 군대가 떠났다는 소식이 닿은 날(NEWS), 성의 주인은 열흘째를 기다리지 않고 곧바로 막을 길을 찾는다
export function alarm(w, a) { const s = w.s, f = s.castles[headOf(s, a)].f; if (f && s.ai[f] && s.day - a.day0 === news(s) && against(s, a, f)) defend(look(w, f)); }
// 이웃마다 손잡고 싶은 마음(성 하나의 값에 견준 수): 그가 우리 성들에 끼치는 위험에서, 그를 쳐서 얻을 것을 뺀다. 0보다 크면 칠 곳이라기보다 막아야 할 곳이다 → { 세력: 값 }
export function wishes(w, f) {
  const s = w.s, e = look(w, f), { own, W } = e, out = {}, spare = Object.fromEntries(own.map(c => [c, spareOf(e, c)]));
  for (const g of borders(s, f)) {
    const war = atWar(s, f, g); let risk = 0, prize = 0;
    for (const c of own) { const p = Math.max(0, ...foesAt(e, c).filter(x => x.g === g).map(x => menace(e, c, x, e.at[c], s.castles[c].troops))); if (p) risk += p * heatBy(e, g, war) * fallOf(e, c, e.at[c], s.castles[c].troops); }
    for (const a of own) for (const n of ahead(s, f, a)) {
      if (s.castles[n.id].f !== g) continue; const pool = [...e.at[a].slice(0, Math.max(0, e.at[a].length - 1)), ...e.ways(a).filter(x => x.days <= T.AIM_DAYS).flatMap(x => spare[x.id])], ids = strong(W, pool.filter(x => fit(s, x))).slice(0, T.PARTY); if (!ids.length) continue;
      const men = Math.round(Math.min(capsOf(e, ids), Math.max(0, e.men / own.length * 2))), p = rough(e, n.id, ids, men, strong(W, garrison(s, n.id, s.day + 40).ids), s.castles[n.id].troops); prize = Math.max(prize, valueOf(e, a, n.id, ids, men, p));
    }
    out[g] = (risk - prize) / e.one;
  }
  return out;
}
// 성을 지키는 컴퓨터 군주가 길로 나와 막아설 마음. foe = { f, ids, men, from }, hold 성에서 기다릴 때 지킬 가망. lean이 0보다 크면 대개 나온다.
// 돌격을 좋아하는 대장은 잘 나오고, 버티기를 좋아하는 대장은 성에 머문다. 넉넉히 막을 수 있거나 두 길로 쳐들어오면 나오지 않고, 다른 적과도 맞닿은 성이면 한 명은 남긴다.
export function comesOut(s, castle, foe, hold) {
  const f = s.castles[castle].f; if (isGate(castle) || hold > ruleOf(s, 'SORTIE_SAFE') || s.armies.some(x => against(s, x, f) && headOf(s, x) === castle && x.from !== foe.from)) return null;      // 관문을 맡은 장수는 문을 비우고 나오지 않는다
  const go = block(s, castle, foe, foesNear(s, castle).some(n => n.id !== foe.from) ? 1 : 0); if (!go) return null;
  const chief = leadFirst(s, go.officers, foe.f)[0]; return { ...go, chief, lean: go.hold - hold - ruleOf(s, 'SORTIE_EDGE') + (T.SORTIE_HABIT[OFFICER[chief].habit] || 0) };
}
// 지금 치러 떠나면 늦지 않게 도우러 올 수도 있는 적 [{ from, officers, men }]. 이웃 성마다 셋까지로 친다
export const mayHelp = (s, castle, days) => { const f = s.castles[castle].f, unit = unitOf(s, f); return ownNear(s, castle).filter(n => n.days <= days - news(s) && !s.armies.some(x => against(s, x, f) && headOf(s, x) === n.id)).sort((a, b) => a.days - b.days).map(n => {
  const ids = readyIn(s, n.id), W = id => might(s, id), officers = strong(W, ids).slice(0, clamp(ids.length - (isFront(s, n.id) ? 2 : 1), 0, isGate(castle) ? Math.min(3, roomLeft(s, castle)) : 3)); return { from: n.id, officers, men: Math.round(clamp(s.castles[n.id].troops - T.STAY_HELP * unit, 0, capOf(s, officers))) };
}).filter(x => x.men >= unit * .5); };
// 쳐들어오는 적마다: 제때 닿을 수 있는 센 장수를 막을 만해질 때까지 부르고, 그래도 가망이 없으면 성을 비워 장수를 살린다. 돕지 않아도 되면 길로 나가 막기도 한다
function defend(e) {
  const { w, s, f, own, A } = e, by = {};
  for (const x of s.armies) { const at = headOf(s, x); if (against(s, x, f) && s.castles[at].f === f && s.day - x.day0 >= news(s)) (by[at] ||= []).push(x); }
  for (const at of Object.keys(by)) {
    e.at[at] ??= strong(e.W, readyIn(s, at));      // 관문
    const foes = by[at].sort((a, b) => headDay(s, a) - headDay(s, b) || (a.id < b.id ? -1 : 1)), x = foes[0], day = headDay(s, x), left = day - s.day, seen = x.to === at ? x.id : `${x.id}-`, first = !A.seen.includes(seen); if (first) { A.seen.push(seen); if (A.seen.length > 30) A.seen.shift(); }
    const risk = more => siegeOdds(s, x.officers, x.men, at, more, day), p0 = risk([]), go = []; let p = p0, seats = roomLeft(s, at);
    if (p > mind(s, 'HELP')) {
      // 떠나는 사람의 성이 그만큼 위태로워지면 보내지 않는다. 한 명은 늘 남는다
      const stake = fallOf(e, at, e.at[at], s.castles[at].troops), rest = {}, purse = {}, pool = e.ways(at).filter(n => n.days <= left && !pressed(e, n.id) && !(A.plan && (A.plan.from === n.id || A.plan.wave === n.id))).flatMap(n => { const l = e.at[n.id]; rest[n.id] = l; purse[n.id] = Math.max(0, s.castles[n.id].troops - T.STAY_HELP * e.unit); return l.filter(x => fit(s, x) && s.officers[x].pin !== s.year).slice(0, T.PARTY).map(id => ({ id, from: n.id })); }).sort((a, b) => e.W(b.id) - e.W(a.id) || (a.id < b.id ? -1 : 1));
      for (const y of pool) {
        if (p <= T.HELP_TO || go.length >= T.HELP_MAX || !seats) break; if (rest[y.from].length < 2) continue; const men = Math.round(Math.min(menCap(s.officers[y.id]), purse[y.from])); if (men < T.LEFT * e.unit) continue;
        const q = risk([...go, { ...y, ids: [y.id], men }].map(z => ({ ids: [z.id], men: z.men }))), m = s.castles[y.from].troops, stay = rest[y.from].filter(z => z !== y.id), cost = T.POST_FEAR * (worry(e, y.from, stay, m - men) - worry(e, y.from, rest[y.from], m)); if (q > p - .02 || (p - q) * stake <= cost) continue; go.push({ ...y, men }); rest[y.from] = stay; purse[y.from] -= men; p = q; seats--;
      }
      // 모아도 가망이 없으면 보내지 않는다. 하나씩 내어 주는 꼴이 된다
      if (p < T.HELP_VAIN) for (const from of new Set(go.map(y => y.from))) {
        const l = go.filter(y => y.from === from), ids = l.map(y => y.id); send(w, { f, from, to: at, officers: ids, troops: sum(l.map(y => y.men)), kind: 'move' }); e.at[from] = e.at[from].filter(z => !ids.includes(z));
        if (x.f === s.player) { const text = L.foeHelps(s, f, from, at, ids); w.tell('move', text, { castle: at }); w.emit({ t: 'help', f, from, to: at, officers: ids, text }); }
      } else go.length = 0;
    }
    if (go.length) continue; const hold = 1 - p0;
    if (hold < mind(s, 'QUIT') && left <= T.THINK + 1 && own.length > 1 && !isGate(at) && e.at[at].length && leaves(e, at, x) && quit(e, at, foes)) continue;
    // 성에서 나와 길에서 막아서기도 한다
    if (!first || left < 8 || x.to !== at) continue; const out = comesOut(s, x.to, { f: x.f, ids: x.officers, men: x.men, from: x.from }, hold);
    if (out && out.lean + (roll(s, 'sortie', x.id) - .5) * 2 * T.SORTIE_MOOD > 0) {
      const b = send(w, { f, from: x.to, to: x.from, officers: leadFirst(s, out.officers, x.f), troops: out.troops, kind: 'block', meet: true }); e.at[at] = strong(e.W, readyIn(s, at));
      if (x.f === s.player) { const text = L.foeSorties(s, f, x.to, x.road); w.tell('march', text, { castle: x.to, big: true }); w.emit({ t: 'warn', stage: 'meet', stop: true, f, from: x.to, to: x.from, army: b.id, officers: b.officers, troops: b.troops, mine: x.id, text: w.difficulty === 0 ? `${text}. ${outlook(s, blockedOdds(s, x, b)).text}` : text }); }      // 이길 가망은 쉬움에서만 말한다
    }
  }
}
// 가망 없는 성에서 물러날 마음: 아까운 사람들(힘을 모두 더해 제 세력의 보통 장수 하나보다 훨씬 클 때)은 살려야 하므로 물러난다. 평범한 사람이면 성을 굳게 지키는 버릇의 장수는 남고, 다른 사람은 그때그때 다르다.
// 붙잡히지 않는 군주는 혼자라면 끝까지 싸운다. 플레이어 앞에서는 되도록 맞서고, 처음부터 제 성이던 곳과 큰 성은 내주지 않는다. 싸움이 이 놀이의 알맹이다
function leaves(e, at, x) {
  const { s, f } = e, me = x.f === s.player ? 1 : 0, ids = e.at[at].filter(y => !isLord(y)); if (!ids.length || (me && (sizeOf(s, at) === 2 || CASTLE[at].f === f))) return false;
  return sum(ids.map(e.K)) >= T.DEAR[me] * e.skill / Math.max(1, e.many) || (OFFICER[ids[0]].habit !== 'hold' && frac(s.seed, 'stand', at, x.id) >= T.STAND[me]);
}
// 지킬 가망이 없는 성을 비운다. 적이 오는 길을 피해 가장 가까운 제 성으로, 이끌 수 있는 만큼 병사를 데리고 간다 → 떠났는지
function quit(e, at, foes) {
  const { w, s, f } = e, ids = e.at[at], to = e.ways(at).find(n => { if (roomLeft(s, n.id) < Math.min(ids.length, 2) || pressed(e, n.id)) return false; const way = wayTo(s, f, at, n.id); return !way.foes && !foes.some(x => x.road === way.roads[0]); }); if (!to) return false;
  send(w, { f, from: at, to: to.id, officers: ids, troops: Math.min(s.castles[at].troops, capOf(s, ids)), kind: 'move' }); e.at[at] = []; s.castles[at].quit = s.day;      // 빼앗기면 비우고 물러난 성이라고 전한다(war.js의 takeEmpty)
  if (foes.some(x => x.f === s.player)) { const text = L.foeQuits(s, f, at, to.id); w.tell('move', text, { castle: at, big: true }); w.emit({ t: 'calm', f, from: at, to: to.id, text }); } return true;
}
// 치러 가는 사이에 지키는 쪽이 훨씬 든든해졌으면 돌아온다. 함께 치러 가는 군대가 있으면 그대로 간다 → 돌아선 군대의 수
function turnHome(e) {
  const { w, s, f } = e, back = mind(s, 'BACK'); let n = 0; if (!back) return n;
  for (const a of [...s.armies]) {
    if (a.f !== f || !raids(a) || a.sure || dayEnd(a) - s.day < 3) continue; const to = goalOf(a); if (s.castles[to].f === null || s.castles[to].f === f || s.armies.some(b => b !== a && b.f === f && raids(b) && goalOf(b) === to)) continue;
    if (siegeOdds(s, a.officers, a.men, to, [], dayEnd(a)) >= back) continue; const mine = s.castles[to].f === s.player, from = a.from; turnBack(w, a); n++;
    if (mine) { const text = L.callsOff(s, f, from, to); w.tell('warn', text, { castle: to }); w.emit({ t: 'calm', f, from, to, text }); }
  }
  return n;
}
// 올해 플레이어를 이미 충분히 쳤는지. 두 군주가 한꺼번에 몰아치지 않게 한다.
function calm(w) {
  const s = w.s, gap = ruleOf(s, 'HEAT_GAP')[w.difficulty] * clamp(ruleOf(s, 'HEAT_SIZE') / Math.max(1, countOf(s, s.player)), ...T.HEAT_MUL); return s.heat.some(d => s.day - d < gap);
}
// 궁지에 몰린 군주는 성에 틀어박히지 않고 마지막 힘을 모아 나온다
const cornered = (s, f) => countOf(s, f) <= T.CORNER && castlesOf(s, f).reduce((n, c) => n + readyIn(s, c).length, 0) >= T.CORNER_MEN;
const dareOf = (w, to, f) => Math.max(T.DARE_MIN, mind(w.s, w.s.castles[to].f === w.s.player ? 'DARE_ME' : 'DARE') + shy(w.s, f) - (cornered(w.s, f) ? .09 : 0) - bored(w.s, f) + fond(w.s, f, w.s.castles[to].f) - (w.s.castles[to].f === w.s.player ? T.NUDGE_DARE * alone(w.s) : 0));
// 플레이어가 마지막으로 공격받은 뒤 지난 햇수
const alone = s => Math.min(T.NUDGE_MAX, (s.day - (s.heat.length ? s.heat[s.heat.length - 1] : 0)) / 360);
// 오래 가만히 있던 군주는 불리해도 나선다
const bored = (s, f) => clamp(((s.day - (s.ai[f].hit || 0)) / 360 - T.BORED) * T.BORED_STEP, 0, T.BORED_MAX) * Math.min(1, zeal(s, f));
const allowed = (w, to) => w.s.castles[to].f !== w.s.player || !calm(w);

// 칠 만한 곳을 모두 견주어 세력이 가장 나아지는 하나를 고른다.
// 한 번 나선 뒤에는 한동안 쉬지만, 뚜렷한 틈(거의 빈 성, 싸우고 지친 성, 군대가 나가 있는 성)은 그동안에도 놓치지 않는다
function strike(e) {
  const { w, s, f, own, A } = e, rest = s.day < A.next, far = mind(s, 'GATHER'), pair = mind(s, 'PAIR') && !rest, near = {}, solo = {}, lonely = to => s.castles[to].f === s.player && countOf(s, s.player) < 2; let best = null;      // 하나뿐인 플레이어의 성을 치려고 둘레에서 불러 모으지는 않는다(muster도 부르지 않는다)
  const needOf = to => { const d = s.castles[to].f === null ? .5 : dareOf(w, to, f); return rest && s.castles[to].f !== null ? Math.max(mind(s, 'SNAP') + T.SNAP_SHY * shy(s, f), d) : d; }, eye = (from, to) => (roll(s, 'eye', f, from, to) - .5) * mind(s, 'BLUR');      // 어림은 조금씩 틀린다
  const put = (from, to, x, more = {}) => { if (spared(w, f, to, x.p)) return; const v = x.v * likes(e, to, x.p, x.officers) * (A.aim && A.aim.to === to ? 1.25 : 1) * (.9 + .2 * roll(s, 'want', f, from, to)); if (!best || v > best.v) best = { from, to, p: x.p, v, ...more }; };
  for (const a of own) {
    if (!e.at[a].length || pressed(e, a)) continue;
    for (const n of targets(s, f, a)) {
      const to = n.id, foe = s.castles[to].f; if (!allowed(w, to) || (foe === null && s.day < (A.free || 0)) || s.armies.some(x => x.f === f && raids(x) && headOf(s, x) === to)) continue;
      const need = needOf(to) - eye(a, to), x = bestParty(e, a, to, need); if (x) put(a, to, x); if (foe === null) continue; (near[to] ||= []).push(a); if (x) solo[to] = Math.max(solo[to] || 0, x.p);
      // 둘레의 센 장수를 불러 모으면
      if (far && !rest && !lonely(to) && (!x || x.p < .85)) {
        const g = callOf(e, a, to, far); if (!g.ids.length) continue; const p = siegeOdds({ ...s, day: s.day + g.days }, g.five, g.men, to, [], s.day + g.days + n.days); solo[to] = Math.max(solo[to] || 0, p); if (p < need || (x && p < x.p + .05)) continue;
        const v = valueOf(e, a, to, g.five, Math.min(g.men, s.castles[a].troops), p) * (1 - g.days / 200); if (v > barOf(e, to)) put(a, to, { p, v, officers: g.five }, { days: g.days });
      }
    }
  }
  // 한 군대로 모자라면 두 군대가 함께 친다(같은 성에서 나서도 된다). 앞의 군대를 막아 낸 성도 병사와 체력을 많이 잃어서, 곧이어 닿는 군대는 대개 이긴다
  if (pair) for (const [to, l] of Object.entries(near)) if ((solo[to] || 0) < T.PAIR_AT) for (const a of l) {
    const x = party(s, a, to, { keep: 1 }); if (!x || x.officers.length < 2 || x.p < T.PAIR_MIN) continue; const g = ghost(s, a, to, x);
    for (const b of l) { const y = party(g, b, to, { keep: 1 }); if (!y || y.officers.length < 2) continue; const p = 1 - (1 - x.p) * (1 - y.p); if (p < Math.max(T.PAIR_P, needOf(to))) continue; const v = valueOf(e, a, to, x.officers, x.troops, p) + (1 - p) * worthOf(e, -T.CAUGHT[0] * sum(y.officers.map(e.K)), -.7 * y.troops, 0) - (b === a ? 0 : Math.max(0, worry(e, b, e.at[b].filter(q => !y.officers.includes(q)), s.castles[b].troops - y.troops, to) - worry(e, b, e.at[b], s.castles[b].troops))); if (v > barOf(e, to)) put(a, to, { p, v, officers: x.officers }, { wave: b }); }
  }
  // 둘레의 센 장수를 열 사람까지 모아 다섯이 먼저 치고 나머지가 뒤를 잇는다. 이름난 장수들이 지키는 성을 빼앗는 길이다
  if (pair && far) for (const [to, l] of Object.entries(near)) if ((solo[to] || 0) < T.PAIR_AT && !lonely(to)) for (const a of l) {
    const g = callOf(e, a, to, far, 2 * T.PARTY); if (g.five.length < T.PARTY + 2) continue; const first = g.five.slice(0, T.PARTY), second = g.five.slice(T.PARTY), m1 = Math.min(g.men, capsOf(e, first)), m2 = Math.min(g.men - m1, capsOf(e, second)); if (m2 < second.length * T.LEFT * e.unit) continue;
    const day = s.day + g.days, p1 = siegeOdds({ ...s, day }, first, m1, to, [], day + 15); if (p1 < T.PAIR_MIN) continue; const p = 1 - (1 - p1) * (1 - siegeOdds({ ...ghost(s, a, to, { officers: first, troops: m1 }), day }, second, m2, to, [], day + 15)); if (p < Math.max(T.PAIR_P, needOf(to))) continue;
    const v = valueOf(e, a, to, g.five, m1 + m2, p) * (1 - g.days / 200); if (v > barOf(e, to)) put(a, to, { p, v, officers: first }, { wave: a, days: g.days });
  }
  if (best) muster(w, f, best);
}
// 앞서 간 군대 x를 막아 낸 뒤의 모습(어림에만 쓴다): 그 성의 병사와 장수의 체력이 크게 줄고, 떠난 성에는 남은 사람만 있다
function ghost(s, from, to, x) {
  const c = s.castles[to], a = s.castles[from], officers = { ...s.officers }; for (const id of garrison(s, to, s.day + 30).ids) officers[id] = { ...officers[id], vigor: { k: vigorNow(s, id) * T.WAVE_HP, day: s.day + 30 } };
  return { ...s, officers, castles: { ...s.castles, [to]: { ...c, troops: c.troops * T.WAVE_MEN }, [from]: { ...a, officers: a.officers.filter(y => !x.officers.includes(y)), troops: a.troops - x.troops } } };
}
// to를 치러 at에 모을 때 부를 장수: days일 안에 닿는 제 성의 장수 가운데 지금 다섯보다 센 사람 → { ids 부를 장수 [[장수, 있는 성]], five 그때 나설 다섯, men 그들이 이끌 병사, days 모이는 데 걸리는 날 }
function callOf(e, at, to, most, n = T.PARTY) {
  const { s, W, unit } = e, home = e.at[at].filter(x => fit(s, x)), here = home.slice(0, Math.max(0, Math.min(n, e.at[at].length - 1))), pool = here.map(x => [x, null, 0]), seats = roomLeft(s, at);
  for (const b of e.ways(at)) if (b.days <= most) for (const x of spareOf(e, b.id).slice(0, n > T.PARTY ? T.PARTY : 3)) pool.push([x, b.id, b.days]);
  pool.sort((a, b) => W(b[0]) - W(a[0]) || (a[0] < b[0] ? -1 : 1));
  for (let k = Math.min(n, pool.length); k > 0; k--) {       // 이끌 병사가 모자라면 센 사람만 부른다
    const five = pool.slice(0, k), ids = five.filter(x => x[1]).slice(0, seats), all = five.filter(x => !x[1] || ids.includes(x)).map(x => x[0]);
    const extra = sum([...new Set(ids.map(x => x[1]))].map(c => clamp(s.castles[c].troops - T.STAY_HELP * unit, 0, capOf(s, ids.filter(x => x[1] === c).map(x => x[0])))));
    const men = Math.round(clamp(s.castles[at].troops + extra - T.STAY * unit, 0, capOf(s, all))); if (men >= all.length * T.LEFT * unit) return { ids, five: all, men, days: Math.max(0, ...ids.map(x => x[2])) };
  }
  return { ids: [], five: [], men: 0, days: 0 };
}
// 플레이어가 오래 싸우지 않았으면 이웃 군주 하나가 쳐들어온다. 막아 볼 만한 싸움이 되는 곳을 고르고, 편지로 알린 뒤에는 그만두지 않는다.
// 성이 하나뿐인 플레이어는 처음 얼마 동안(STIR_ONE) 숨을 돌리게 둔다. 그 뒤로는 가만히 있으면 역시 쳐들어온다.
export function stir(w) {
  const s = w.s, ours = c => s.castles[c].f === s.player, quiet = T.QUIET[w.difficulty] * (s.map === 'small' ? 1 : T.QUIET_WIDE), ready = (s.fought || 0) + quiet; let best = null;
  if (s.phase !== 'flow' || s.day < ready || (countOf(s, s.player) < 2 && s.day < ruleOf(s, 'STIR_ONE')[w.difficulty]) || s.heat.some(d => s.day - d < quiet)) return;
  if (s.armies.some(a => (a.f === s.player ? raids(a) : against(s, a, s.player) && ours(headOf(s, a)))) || Object.entries(s.ai).some(([f, A]) => A.plan && s.castles[A.plan.from].f === f && ours(A.plan.to))) return;
  for (const f of Object.keys(s.ai)) for (const a of castlesOf(s, f)) for (const n of preyNear(s, a)) {
    const x = ours(n.id) && !s.armies.some(y => against(s, y, f) && headOf(s, y) === a) && party(s, a, n.id, { keep: 1, stay: T.STAY_SURE }); if (!x || (x.p < T.STIR_MIN && (x.officers.length < T.SMALL || x.troops < 1.5 * unitOf(s, f)))) continue;   // 가망이 아주 작으면 싸움다운 군사가 될 때만
    const v = -Math.abs(x.p - T.STIR[w.difficulty]) - Math.max(0, 1 - zeal(s, f)) * .5; if (!best || v > best.v) best = { f, from: a, to: n.id, v };
  }
  if (best) muster(w, best.f, best, true);
}
function muster(w, f, t, sure = false) {
  const s = w.s, A = s.ai[f], own = s.castles[t.to].f, days = sure ? Math.round(T.MUSTER[0] + (T.MUSTER[1] - T.MUSTER[0]) * roll(s, 'muster', f)) : Math.max(own === null ? T.MUSTER_FREE : own === s.player ? T.MUSTER[0] : mind(s, 'READY'), t.days || 0);      // 모두 모여 있으면 곧 떠난다. 플레이어를 칠 때는 편지로 알리고 채비한다
  A.plan = { from: t.from, to: t.to, go: s.day + days + (t.days ? 1 : 0), ...(t.wave ? { wave: t.wave } : {}), ...(sure ? { sure } : {}), ...(tieOf(s, f, own) ? { turn: own } : {}) };      // turn 약속을 깨고 칠 동맹, wave 함께 나설 둘째 군대가 있는 성
  if (own !== null && (mind(s, 'GATHER') || (own === s.player && T.CALL_UP[w.difficulty])) && (own !== s.player || countOf(s, s.player) > 1)) callUp(look(w, f), t.from, t.to, days, t.wave === t.from ? 2 * T.PARTY : T.PARTY);
  if (own === s.player) {
    const road = nextTo(s, f, t.from, t.to), text = L.warnMuster(s, f, t.from, t.to);
    w.tell('warn', text, { castle: t.to, big: true });
    w.emit({ t: 'warn', stage: 'muster', stop: true, f, from: t.from, to: t.to, days: days + road.days, day1: s.day + days + road.days, text });
  }
}
// 군사를 모으는 동안, 떠나는 날까지 닿을 수 있는 제 성에서 센 장수와 남는 병사를 불러온다
function callUp(e, at, to, days, n) {
  const { s } = e, g = callOf(e, at, to, days, n), lots = {}; for (const [id, from] of g.ids) (lots[from] ||= []).push(id);
  for (const [from, ids] of Object.entries(lots)) escort(e, from, at, ids);
}
function launch(w, f) {
  const s = w.s, A = s.ai[f], { from, sure, turn, wave } = A.plan; let { to } = A.plan; const mine = s.castles[to].f === s.player; A.plan = null;
  if (s.castles[from].f !== f || s.castles[to].f === f || (tieOf(s, f, s.castles[to].f) && turn !== s.castles[to].f) || (!mine && mercy(s, to))) return;
  // 군사를 모으는 사이에 그 성의 주인이 길목의 관문을 막았으면 관문부터 친다. 다른 군주가 막았으면 그만둔다
  const foe = s.castles[to].f, shut = nextTo(s, f, from, to) ? null : cutWay(s, f, wayTo(s, f, from, to)).stop, bar = !!shut && isGate(shut) && s.castles[shut].f === foe; if (bar) to = shut;
  const e = look(w, f), haters = foe === s.player ? fitIn(s, from).filter(id => grudgeOf(s, id)) : [], must = haters.slice(0, 2);
  const x = shut && !bar ? null : sure || wave ? party(s, from, to, { keep: 1, ...(sure ? { stay: T.STAY_SURE } : {}), must }) : bestParty(e, from, to, dareOf(w, to, f) - .08, -T.GO_ON * e.one);
  const y = x && wave && !bar && s.castles[wave].f === f && nextTo(s, f, wave, to) ? party(ghost(s, from, to, x), wave, to, { keep: 1 }) : null, p = !x ? 0 : y ? 1 - (1 - x.p) * (1 - y.p) : x.p;
  if (!x || (!sure && p < (y ? T.PAIR_P : dareOf(w, to, f)) - .08)) {
    A.next = Math.max(A.next, s.day + mind(s, 'AGAIN')); if (mine) { const text = L.callsOff(s, f, from, to, sure); w.tell('warn', text, { castle: to }); w.emit({ t: 'calm', f, from, to, text }); }
    return;
  }
  if (foe === null) A.free = s.day + Math.round(mind(s, 'FREE') / zeal(s, f)); else { A.next = s.day + Math.round(mind(s, 'GAP') * (cornered(s, f) ? .6 : 1) * clamp(T.GAP_SIZE / countOf(s, f), ...T.GAP_MUL) * (.8 + .4 * roll(s, 'rest', f)) / zeal(s, f)); A.hit = s.day; }
  if (tieOf(s, f, foe)) breakPact(w, f, foe, to); if (mine) { s.heat.push(s.day); s.heat = s.heat.filter(d => s.day - d < 720); }
  for (const [at, z] of [[from, x], ...(y ? [[wave, y]] : [])]) {
    const a = send(w, { f, from: at, to, officers: leadFirst(s, z.officers, foe), troops: z.troops, kind: 'attack' });
    if (mine) {
      const text = L.warnMarch(s, a); w.tell('warn', text, { castle: to, army: a.id, big: true });
      w.emit({ t: 'warn', stage: 'march', stop: true, f, from: at, to, army: a.id, officers: a.officers, troops: a.troops, days: dayEnd(a) - s.day, day1: dayEnd(a), text });
    } else w.tell('war', L.aiMarch(s, a), { castle: to, far: afar(s, to) });
  }
}
// 부대를 이끌 장수를 맨 앞에 둔다: 플레이어를 칠 때는 사연 있는 장수가 앞장선다
function leadFirst(s, ids, foe) {
  const v = id => statsOf(s, id).lead + (isLord(id) ? 12 : 0) + (foe === s.player ? (grudgeOf(s, id) ? 60 : favorOf(s, id) ? 25 : 0) : 0);
  return [...ids].sort((a, b) => v(b) - v(a) || (a < b ? -1 : 1));
}

// 사연 있는 적장이 해마다 한두 명 플레이어 가까운 성으로 온다
export function drawNear(w) {
  const s = w.s, me = s.player, near = c => foesNear(s, c).some(n => s.castles[n.id].f === me);
  const list = rosterOf(s).filter(id => { const o = s.officers[id]; return o.f !== me && o.state === 'ok' && s.ai[o.f] && o.marks.some(m => m.me) && !isGuest(s, id) && !isGate(o.at); })
    .sort((a, b) => (s.officers[b].marks.some(m => m.me && m.met === undefined) ? 1 : 0) - (s.officers[a].marks.some(m => m.me && m.met === undefined) ? 1 : 0) || frac(s.seed, 'near', s.year, a) - frac(s.seed, 'near', s.year, b));
  let told = 0;
  for (const id of list) {
    if (told >= 2) break;
    const o = s.officers[id], m = o.marks.find(x => x.me); o.pin = s.year;
    if (near(o.at)) { if (!told) w.tell('rumor', L.lurks(s, id, m), { who: [id, m.to], castle: o.at, big: true }); told++; continue; }
    const want = s.officers[m.to] && s.officers[m.to].at, spots = castlesOf(s, o.f).filter(c => near(c) && roomLeft(s, c) > 0); if (!spots.length) continue;
    const to = spots.sort((a, b) => (foesNear(s, b).some(n => n.id === want) ? 1 : 0) - (foesNear(s, a).some(n => n.id === want) ? 1 : 0) || (a < b ? -1 : 1))[0];
    unseat(s, id); o.at = to; s.castles[to].officers.push(id); told++;
    w.tell('rumor', L.drawsNear(s, id, m, to), { who: [id, m.to], castle: to, big: true });
  }
}
