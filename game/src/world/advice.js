// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 도움말과 읽기 전용 보기: 맡기기 전 경고, 자리 바꿀 때 세 줄, 지금 하면 좋은 일 하나, 출병 어림, 장수첩, 성 정보.
import { T } from './const.js';
import { CASTLE, NEAR, ROADS, castlesOf, foesNear, preyNear, ownNear, isFront, toFront, roadOf, nextTo, raids, against, tieOf, goalOf as aimOf, ownWays, dayEnd, headOf, headDay, isGate, wayTo } from './map.js';
import { OFFICER, ITEM, isLord, isGreat, statsOf, menCap, splitMen, unitOf, makeOff, xpNeed, artsOf, artsView, freeArts, badgesOf, friendsOf, swornOf, fansOf, grudgeOf, forceOf, byRank, rosterOf, vigorNow, vigorOf, fit, serves, nameOf as n } from './people.js';
import { SKILLS, TACTICS } from '../data/skills.js';
import { LV_MAX, statsAt, canSpend } from '../data/growth.js';
import { heart, feelingOf, waitedFor } from './captives.js';
import { sideOf, setupOf, grateful, shareMen, trimMen, guardOf, strongFirst } from './war.js';
import { readyIn, fitIn, soonest, capOf, meetDay, canMarch, sumMen } from './march.js';
import { siegeOdds, blockedOdds, block, party, danger, garrison, wears, outlook, facing } from './judge.js';
import { comesOut, mayHelp } from './ai.js';
import { loreText } from './books.js';
import { spendable } from '../data/books.js';
import { incomeOf, growOf, rumorAt, roamersAt, restless, canRecruit } from './january.js';
import { sizeOf, holdSize, capMen, manyIn, popOf, roomOf, roomLeft, seatNear, isGuest } from './folk.js';
import * as P from './pactlines.js';
import * as L from './lines.js';
import { josa, eun, i, eul, gwa, ro, men, cnt, names, monthPart, yearOf, when } from './text.js';
import { clamp } from './rand.js';

const c = id => CASTLE[id].name, list = ids => names(ids.map(n));
const nobodys = (s, id) => s.castles[id].f === null && s.castles[id].troops > 0;      // 주인은 없지만 성 사람들이 지키는 성. 싸워야 얻는다
const wearyIn = (s, id) => readyIn(s, id).filter(x => !fit(s, x));      // 그 성에서 지쳐 쉬고 있는 장수

// ── 싸움을 맡기기 전에 알려 줄 것 ──
export function warningsOf(w, ev) {
  const s = w.s, a = sideOf(s, ev, 0), b = sideOf(s, ev, 1), r = [];
  for (const id of b.ids) {
    const g = grudgeOf(s, id); if (!g) continue;
    const here = a.ids.includes(g.to);
    r.push({ kind: 'grudge', id, to: g.to, text: here ? `${i(n(id))} ${n(g.to)}에게 원한을 품음. 싸움이 시작되면 곧장 ${eul(n(g.to))} 노림` : `${i(n(id))} 우리에게 원한을 품고 있어 더 사납게 싸움` });
  }
  for (const seat of [0, 1]) for (const id of s.fav[seat]) {
    if (a.ids.includes(id)) r.push({ kind: 'fav', id, seat, text: `아끼는 장수 ${i(n(id))} 이 싸움에 있음. 쓰러지면 사로잡힐 수 있음` });
    else if (b.ids.includes(id)) r.push({ kind: 'fav', id, seat, text: `아끼는 장수 ${i(n(id))} 적진에 있음` });
  }
  // 지친 장수: 맡기면 추천한 장수들이 나서므로 그 가운데서 찾는다
  const worn = setupOf(w, ev).sides.map((x, t) => (t ? b.ids : x.officers.map(o => o.id)).filter(id => !fit(s, id)));
  if (worn[0].length) r.push({ kind: 'tired', id: worn[0][0], ids: worn[0], text: `${eun(list(worn[0]))} 아직 지쳐 있음. 오래 버티기 어렵고, 쓰러지면 사로잡힐 수 있음` });
  if (worn[1].length) r.push({ kind: 'foetired', id: worn[1][0], ids: worn[1], text: `적장 ${eun(list(worn[1]))} 지쳐 있음. 평소보다 약함` });
  for (const id of s.wish) if (b.ids.includes(id)) r.push({ kind: 'wish', id, text: `점찍은 장수 ${i(n(id))} 적진에 있음. 쓰러뜨리고 이기면 데려올 수 있음` });
  return r;
}

// ── 출병 어림 ──
export { outlook };
// 우리를 치러 오는 군대인지. 동맹의 군대는 우리 성을 지나갈 뿐이다
const onUs = (s, a) => against(s, a, s.player);
// 권하는 말(진, 나설 장수, 어디를 칠지, 어떻게 막을지, 이길 가망)은 쉬움에서만 한다. 다른 난이도에서는 사실만 알린다
export const advises = w => w.difficulty === 0;
// 이 성으로 오고 있는 적(가장 먼저 닿는 군대). 열린 관문 너머에서 오는 군대도 센다
const comer = (s, id) => s.armies.filter(a => onUs(s, a) && headOf(s, a) === id).sort((a, b) => headDay(s, a) - headDay(s, b))[0] || null;
// 유비가 융중을 찾아가야 하는 동안에는 유비를 되도록 성에 남긴다. 유비가 빠지면 많이 불리해질 때만 함께 보낸다
const homebody = s => (s.player === 'liu' && s.quest && s.quest.step === 'open' ? 'liubei' : null);
function troop(s, from, to, o) { const x = party(s, from, to, o), me = homebody(s); if (!x || !me || !x.officers.includes(me)) return x; const y = party(s, from, to, { ...o, skip: me }); return y && (y.p >= T.HINT || y.p > x.p - .15) ? y : x; }
// 이 군사를 보내면 어떻게 될지: 가는 길, 저마다 이끄는 병사, 남는 군사, 걱정거리. 이길 가망(level, text, p)은 쉬움에서만 말한다
export function marchViewOf(w, { from, to: aim, officers = [], men: want = null, troops }) {
  const s = w.s, r = canMarch(w, from, aim), to = r.path.length ? r.path[r.path.length - 1] : aim, st = s.castles[from], own = r.kind === 'move', cap = capOf(s, officers), rest = readyIn(s, from).filter(x => !officers.includes(x)), tells = advises(w), unit = unitOf(s, s.player);
  const give = want ? trimMen(s, officers, want, st.troops) : shareMen(s, officers, clamp(troops ?? (own ? 0 : cap), 0, st.troops)), send = sumMen(give);
  const tie = own ? null : tieOf(s, s.player, s.castles[to].f);
  const v = { from, to: aim, goal: to, stop: r.stop, path: r.path, roads: r.roads, full: r.full, kind: r.kind, days: r.days, arrive: r.days ? when(s.day + r.days, s.day) : '', max: Math.min(cap, st.troops), limit: Object.fromEntries(officers.map(id => [id, menCap(s.officers[id])])), men: give, split: Object.fromEntries(officers.map(id => [id, splitMen(id, give[id])])), troops: send, left: { officers: rest, troops: st.troops - send }, notes: tie ? [L.tieWarn(s.castles[to].f).text] : [], ...(tie ? { tie: L.tieWarn(s.castles[to].f) } : {}), via: r.via, vigor: Object.fromEntries(readyIn(s, from).map(id => [id, vigorOf(s, id)])), level: null, text: '' }, after = [];
  if (r.stop) v.notes.push(`${eul(c(to))} 먼저 얻어야 ${ro(c(aim))} 갈 수 있음`);
  // 동맹의 땅을 지나는 길. 약속이 먼저 끝나면 지나던 군대는 싸우지 않고 돌아선다(march.js의 arrive)
  if (r.via.length) { v.notes.push(P.passBy(r.via)); const f = [...new Set(r.via.map(x => s.castles[x].f))].find(g => tieOf(s, s.player, g).until < s.day + r.days); if (f) v.notes.push(P.endsOnWay(f)); }
  // 옮겨 갈 성에 자리가 모자라면 떠나기 전에 알려 준다. 넘치는 장수는 가까운 다른 성으로 마저 간다(folk.js의 lodge)
  const seats = own && officers.length ? roomLeft(s, to) : 99; if (seats < officers.length && (isGate(to) || !comer(s, to))) v.notes.push(L.fewSeats(to, seats, seatNear(s, to)));
  if (!own && officers.length && r.path.length) {
    const by = s.day + r.days, p = siegeOdds(s, officers, give, to, [], by), foes = garrison(s, to, by).ids, last = r.path[r.path.length - 2], lastDays = r.legs.reduce((n, d, k) => (k && isGate(r.path[k]) ? n + d : d), 0), lastRoad = r.roads[r.roads.length - 1];
    const face = foes.length ? facing(s, officers, to, by) : null; if (tells) { v.p = p; Object.assign(v, outlook(s, p)); }
    // 떠나려는 성으로 적이 오고 있으면 그것부터 알려 준다
    const near = comer(s, from); if (near) v.notes.push(`${ro(c(from))} ${forceOf(near.f)} ${i(L.about(near.troops))} 오는 중. ${when(headDay(s, near), s.day)} 도착`);
    // 병사가 훨씬 적은데도 유리하다고 할 때는 까닭을 함께 알려 준다(병사가 적의 절반도 안 되는 출병을 진짜 전투로 재니 어림 .94, 90판에 87번 이겼다)
    if (face && face.all > send * 1.2 && face.men < face.all * .7) v.notes.push(`${face.officers < T.SMALL || foes.length <= face.officers ? `지키는 장수가 ${cnt(face.officers, '명')}뿐이라` : `적도 장수 ${cnt(face.officers, '명')}까지만 나서므로`} 적의 병사는 ${L.about(face.men).slice(2)}쯤만 싸움에 나섬`);
    if (foes.length > readyIn(s, to).length) v.notes.push(`${ro(c(to))} 가는 적군이 우리보다 먼저 도착`);
    if (!foes.length) v.notes.push(nobodys(s, to) ? `주인 없는 성. ${L.townHolds(s.castles[to].troops)}` : `${eul(c(to))} 지키는 장수 없음. 싸우지 않고 얻음`);
    // 지친 장수: 우리는 60%가 안 되면 못 떠나고, 넘었어도 덜 찼으면 알려 준다. 적은 우리가 닿을 때까지 쉰다
    const block = officers.filter(x => !fit(s, x)), worn = officers.filter(x => fit(s, x) && vigorNow(s, x) < .8), slack = readyIn(s, to).filter(x => vigorNow(s, x) + r.days * T.VIGOR_DAY < T.VIGOR_GO), thin = officers.filter(x => give[x] < T.MEN_MIN);
    if (thin.length) v.notes.push(`${thin.map(n).join(', ')}의 병사 부족. 장수마다 ${T.MEN_MIN}명 이상 필요`);
    if (block.length) v.notes.push(L.tired(block[0], vigorOf(s, block[0]).days));
    if (worn.length) v.notes.push(`${eun(list(worn))} 아직 다 쉬지 못함. 오래 싸우면 쉽게 쓰러짐`);
    if (slack.length) v.notes.push(`${eul(c(to))} 지키는 ${eun(list(slack))} 지쳐 있음`);
    // 작은 성이 아니거나 이름난 적장이 있으면 넷부터는 양쪽에서 더 많이 나선다(war.js의 countFor와 같은 규칙)
    const many = manyIn(T.PARTY, foes.length, holdSize(s, to), foes.some(isGreat)); if (many > T.SMALL) v.notes.push(`장수 ${T.SMALL}명까지 보내면 적도 ${T.SMALL}명, 그보다 많으면 적도 ${many}명까지 나섬`);
    // 은혜를 입은 적이 여럿이어도 이번에 비켜 주는 사람은 한 명이다
    const kind = grateful(s, foes); if (kind.length) v.notes.push(kind.length > 1 ? `은혜를 입은 적장 ${cnt(kind.length, '명')}. 이번에는 ${i(n(kind[0]))} 비켜 줌` : `${eun(n(kind[0]))} 입은 은혜가 있어 이번 한 번은 비켜 줌`);
    for (const id of foes) { const g = grudgeOf(s, id); if (g && officers.includes(g.to)) v.notes.push(`${i(n(id))} ${eul(n(g.to))} 벼르고 있음`); }
    // 새해를 넘겨 닿는 길: 1월에는 적도 장수를 옮긴다
    if (foes.length && yearOf(by) > s.year) after.push('새해를 넘겨 도착. 1월에 적이 장수를 옮길 수 있음');
    // 적이 어떻게 나올지: 길로 나와 막아서거나, 이웃 성에서 도우러 온다
    if (foes.length && tells) {
      const out = comesOut(s, to, { f: s.player, ids: officers, men: give, from: last }, 1 - p), help = p >= .4 ? mayHelp(s, to, lastDays).map(x => x.from) : [];
      if (help.length) after.push(`적이 ${help.length > 1 ? `${josa(c(help[0]), '이나/나')} ${c(help[1])}` : c(help[0])}에서 도우러 올 수 있음`); else if (out && out.lean > 0 && !kind.includes(out.chief)) after.push(`${i(n(out.chief))} 성을 나와 ${ROADS[lastRoad].name}에서 막아설 수 있음`);
    }
  }
  if (isGate(from) && officers.length) { if (!rest.length) v.notes.push(L.gateLeft(from)); }
  else if (isFront(s, from) && officers.length) {
    if (!rest.length) v.notes.push(`${eul(c(from))} 지킬 장수가 남지 않음. 적이 오면 싸우지 않고 빼앗김`);
    else if (tells) {
      const worst = Math.max(0, ...foesNear(s, from).filter(x => !isGate(x.id) && nextTo(s, s.castles[x.id].f, x.id, from)).map(x => { const y = party(s, x.id, from, { keep: 1, stay: T.STAY_SURE }); return y ? siegeWith(s, y, from, rest, st.troops - send) : 0; }));
      if (worst > .6) v.notes.push(`${eul(c(from))} 지키는 힘이 약해짐. ${st.troops - send < T.LEFT * unit ? '예비병이 거의 남지 않음' : `${rest.length > 1 ? `장수 ${cnt(rest.length, '명')}` : n(rest[0])}, 예비병 ${men(st.troops - send)}만 남음`}`);
    }
  }
  v.notes.push(...after); return v;
}
// 성에 남은 장수와 병사만으로 막을 때 적이 이길 가망
function siegeWith(s, foe, castle, ids, menLeft) { return siegeOdds({ ...s, castles: { ...s.castles, [castle]: { ...s.castles[castle], officers: ids, troops: menLeft, guard: undefined } } }, foe.officers, foe.troops, castle); }
// 이 길로 보내기 좋은 부대. 누구를 보내도 많이 불리하면 아무도 고르지 않고 까닭(reason)을 알려 준다
export function suggestMarchOf(w, from, to) {
  const s = w.s, ids = readyIn(s, from), unit = unitOf(s, s.player); if (!ids.length) return null;
  // 우리 성끼리: 전선으로는 기운 있는 장수를, 후방으로는 지친 장수를 먼저 보낸다
  if (s.castles[to].f === s.player) { const go = ids.length > 1 ? ids.slice(1).map((x, k) => [x, (fit(s, x) ? 1 : 0) * (isFront(s, to) ? -1 : 1), k]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).slice(0, 2).map(x => x[0]) : ids; return { officers: go, troops: Math.round(Math.min(capOf(s, go), Math.max(0, s.castles[from].troops - 2.5 * unit))) }; }
  const foe = comer(s, from); if (foe) return { officers: [], troops: 0, ...outlook(s, 0), p: 0, reason: `${ro(c(from))} ${i(forceOf(foe.f))} 오는 중. 먼저 막아야 함` };
  if (!fitIn(s, from).length) { const x = soonest(s, ids); return { officers: [], troops: 0, ...outlook(s, 0), p: 0, reason: L.allTired(from, ids, x), wait: x.days }; }
  const keep = Math.min(2, Math.max(0, ids.length - 3));
  const go = (s, t) => {
    const at = (keep, stay) => troop(s, from, t, { keep, stay, max: clamp(Math.floor((s.castles[from].troops - stay * unit) / (T.LEFT * unit)), 0, T.PARTY) });
    let x = null; for (const stay of [1.5, .75, .5]) { const y = at(keep, stay); if (y && (!x || y.p > x.p + .02)) x = y; if (x && x.p >= .6) return x; }
    if (x && x.p >= .4) return x; const all = at(0, 0); return all && all.p >= .4 && (!x || all.p > x.p) ? all : x;
  }, best = t => go(s, t), x = best(to), v = outlook(s, x ? x.p : 0);
  if (x && v.level > 0) return { officers: x.officers, troops: x.troops, ...v, p: x.p };
  // 지친 장수들이 쉬고 나면 칠 만해지는지
  const worn = ids.filter(id => !fit(s, id)), full = worn.length ? { ...s, officers: { ...s.officers, ...Object.fromEntries(worn.map(id => [id, { ...s.officers[id], vigor: undefined }])) } } : s, later = worn.length ? go(full, to) : null;
  if (later && outlook(s, later.p).level > 1) { const wait = Math.max(...later.officers.filter(id => worn.includes(id)).map(id => vigorOf(s, id).days)); return { officers: [], troops: 0, ...v, p: x ? x.p : 0, reason: `${i(list(worn))} 지쳐 있어 지금은 ${eul(c(to))} 치기에 벅참. ${wait}일쯤 쉰 뒤가 나음`, wait }; }
  // 같은 성에서 길이 이어진 다른 적 가운데 칠 만한 곳, 없으면 병사를 모으자는 말
  const other = preyNear(s, from).filter(y => y.id !== to).map(y => ({ id: y.id, p: (best(y.id) || { p: 0 }).p })).sort((a, b) => b.p - a.p)[0], heaped = s.castles[from].troops >= capMen(s, from) * .9;
  const reason = `지금은 ${eul(c(to))} 치기에 벅참. ${other && other.p >= .4 ? `${eul(c(other.id))} 먼저 치는 편이 나음` : heaped ? `이웃 성의 이름난 장수들을 ${ro(c(from))} 모으는 편이 나음` : '1월에 병사를 모으거나 다른 성에서 데려와야 함'}`;
  return { officers: [], troops: 0, ...v, p: x ? x.p : 0, reason };
}

// ── 적이 올 때 할 수 있는 일 ──
// threat: { to: 우리 성, from, day1, army? }. 돌려주는 값: [{kind:'wait'|'help'|'meet', p, level, text, from?, to?, officers?, troops?, days?}]
// 우리 길을 막아선 적(warn의 stage 'meet')이면 [{kind:'go'|'recall', p, level, text, army}]
// 화면에는 answersFor를 준다: 쉬움이 아니면 어떻게 막을지는 권하지 않고(빈 목록), 길에서 막히거나 지친 군대를 그대로 보낼지 되돌릴지만 어림 없이 고르게 한다
export function answersFor(w, threat) {
  const l = threat.stage === 'meet' || threat.t === 'weary' || advises(w) ? answersOf(w, threat) : []; if (advises(w)) return l;
  return l.map(x => ({ ...x, p: null, level: null, text: x.kind === 'go' ? '그대로 나아감' : x.text }));
}
export function answersOf(w, threat) {
  if (threat.stage === 'hunt') return [];      // 쫓기는 군대에게는 고를 답이 없다. 가까운 성으로 돌리는 것은 지도에서 한다
  const back = (own, p, v, text) => [{ kind: 'go', p, ...v, army: own.id, text: `${text}. ${v.text}` }, { kind: 'recall', p, level: v.level, army: own.id, text: `${n(own.officers[0])}의 군대를 되돌림` }];
  if (threat.stage === 'meet') { const s = w.s, own = s.armies.find(x => x.id === threat.mine), foe = s.armies.find(x => x.id === threat.army); if (!own || !foe) return []; const p = blockedOdds(s, own, foe); return back(own, p, outlook(s, p), '그대로 나아가 싸움'); }
  if (threat.t === 'weary') { const s = w.s, own = s.armies.find(x => x.id === threat.army && raids(x)); if (!own) return []; const p = siegeOdds(s, own.officers, own.men, aimOf(own), [], dayEnd(own)); return back(own, p, outlook(s, p), `그대로 나아가 ${eul(c(aimOf(own)))} 침`); }
  const s = w.s, unit = unitOf(s, s.player), a = threat.army ? s.armies.find(x => x.id === threat.army) : null, home = threat.to, r = [];
  if (!s.castles[home] || s.castles[home].f !== s.player) return r;
  const foe = a ? { ids: a.officers, men: a.men } : (() => { const x = party(s, threat.from, home, { keep: 1 }); return x ? { ids: x.officers, men: x.troops } : null; })(); if (!foe) return r;
  const by = a ? headDay(s, a) : threat.day1, left = by - s.day, hold = 1 - siegeOdds(s, foe.ids, foe.men, home, [], by), word = p => outlook(s, p);
  r.push({ kind: 'wait', p: hold, ...word(hold), text: `${c(home)}에서 기다려 막음. ${word(hold).text}` });
  for (const x of ownNear(s, home)) {
    if (x.days > left) continue; const ids = readyIn(s, x.id), keep = isFront(s, x.id) ? 2 : 1, k = Math.min(isGate(home) ? roomLeft(s, home) : 4, 4, ids.length - keep); if (k <= 0) continue;
    const go = strongFirst(s, ids).sort((p, q) => fit(s, q) - fit(s, p)).slice(0, k), m = Math.round(Math.min(capOf(s, go), Math.max(0, s.castles[x.id].troops - (keep > 1 ? 2.5 : .5) * unit))), p = 1 - siegeOdds(s, foe.ids, foe.men, home, [{ ids: go, men: m }], by);
    r.push({ kind: 'help', p, ...word(p), from: x.id, to: home, officers: go, troops: m, days: x.days, text: `${c(x.id)}에서 ${eul(list(go))} 보내 도움. ${x.days}일이면 도착` });
  }
  if (a && left > 4 && a.to === home) { const x = block(s, home, { ...foe, from: a.from }); if (x) r.push({ kind: 'meet', p: x.hold, road: x.p, ...word(x.hold), from: home, to: a.from, officers: x.officers, troops: x.troops, text: `${ROADS[a.road].name}에서 막고, 지면 성에서 다시 막음. ${word(x.hold).text}` }); }
  return r;
}
// 우리 성으로 오는 적들(가까운 날 순서)
export function threatsOf(w) {
  const s = w.s, r = [];
  for (const a of s.armies) if (onUs(s, a) && s.castles[headOf(s, a)].f === s.player) r.push({ f: a.f, from: a.from, to: headOf(s, a), army: a.id, day1: headDay(s, a), officers: a.officers, troops: a.troops });
  for (const f of Object.keys(s.ai)) { const p = s.ai[f].plan; if (p && s.castles[p.from].f === f && s.castles[p.to].f === s.player) r.push({ f, from: p.from, to: p.to, army: null, day1: p.go + (nextTo(s, f, p.from, p.to) || wayTo(s, f, p.from, p.to)).days }); }
  return r.sort((a, b) => a.day1 - b.day1);
}
// 우리 성을 노리는 적의 소식(어느 난이도에서나 알린다). stage 'muster' 모이는 중 | 'march' 오는 중. days 도착까지 남은 날, text 한 줄 소식
export const invasionsOf = w => threatsOf(w).map(x => ({ ...x, stage: x.army ? 'march' : 'muster', days: Math.max(0, x.day1 - w.s.day), force: forceOf(x.f), text: x.army ? `${isLord(x.officers[0]) ? '' : `${n(x.officers[0])}의 `}${forceOf(x.f)} ${L.about(x.troops)}, ${when(x.day1, w.s.day)} ${c(x.to)} 도착` : `${forceOf(x.f)}, ${c(x.from)}에 모이는 중. ${eul(c(x.to))} 노림` }));

// 이웃에서 도우러 올 걱정까지 넣은 이길 가망. x는 party()의 값
const sureOf = (s, x, to, days) => { const more = mayHelp(s, to, days).slice(0, 2); return more.length ? x.p + Math.min(0, siegeOdds(s, x.officers, x.troops, to, more.map(y => ({ ids: y.officers, men: y.men }))) - x.p) * T.FEAR : x.p; };

// ── 지금 하면 가장 좋은 일 하나 ──
// 열흘마다 차례를 바꾼다: 가장 좋은 일, 그다음, 그다음다음. 서두르지 않아도 되는 말(yield)이 따르지 않는 사람 앞에서 다른 말을 몇 달씩 가리지 않는다. 뒤에 할 일이 없으면 늘 맨 앞의 것을 말한다
export function hintOf(w) {
  const l = ideas(w), first = l.next(); let x = first, h = first.value;
  for (let k = Math.floor(w.s.day / T.HINT_TURN) % 3; k > 0 && !x.done; k--) { x = l.next(); h = x.value.act && x.value.act.kind !== 'wait' ? x.value : first.value; }
  return h;
}
// 할 만한 일을 급한 것부터 차례로 낸다. return은 그 뒤를 볼 것 없는 말(싸움, 처분, 1월, 오는 적, 되돌릴 군대), yield는 서두르지 않아도 되는 말
export function* ideas(w) {
  const s = w.s, me = s.player, say = (text, act = null) => ({ text, act }), mine = castlesOf(s, me), sad = restless(s);
  const gift = () => { const id = sad[0] || rosterOf(s).filter(x => s.officers[x].f === me && serves(s.officers[x]) && s.officers[x].loyal < 45).sort((a, b) => s.officers[a].loyal - s.officers[b].loyal)[0]; return id && s.store.length ? say(`${n(id)}의 마음이 흔들림. ${eul(ITEM[s.store[0]].name)} 내려 붙잡는 편이 좋음`, { kind: 'gift', officer: id, item: s.store[0] }) : null; };
  if (s.phase === 'won') return say('천하를 통일함. 다른 군주로 새로 시작할 수 있음');
  if (s.phase === 'lost') return say('저장한 곳으로 돌아가 다시 시작할 수 있음');
  if (s.phase === 'battle') {
    const set = setupOf(w, s.pending), a = set.sides[0].advice;
    return say(`${eul(n(a.officers[0]))} 앞세우고, 군사기는 ${i(TACTICS[a.tactic].name)} 좋음`, { kind: 'battle', ...a });
  }
  if (s.phase === 'captives') {
    const id = s.captives[0], f = feelingOf(s, id);
    return say(isLord(id) ? `${eul(n(id))} 어떻게 할지 정할 차례` : waitedFor(s, id) ? `${eun(n(id))} 우리를 기다린 장수. 등용을 권할 만함` : s.officers[id].no === s.year ? `${eul(n(id))} 가두면 다음 1월에 다시 설득 가능` : f.level >= 3 ? `${i(n(id))} 흔들리고 있음. 등용을 권할 만함` : f.level === 2 ? `${i(n(id))} 망설이고 있음. 등용을 권해 볼 만함` : f.level === 1 ? `${n(id)}에게 먼저 등용을 권해 볼 만함. 거절하면 가두고 1월마다 설득 가능` : `${eul(n(id))} 풀어 주면 언젠가 은혜를 갚음`, { kind: 'captive', officer: id });
  }
  if (s.phase === 'january') {
    const g = gift(); if (g) return g;
    for (const id of mine) { const x = s.castles[id].jailed.filter(y => !isLord(y) && heart(s, y).v > 40)[0]; if (x) return say(`${c(id)} 옥의 ${i(n(x))} 흔들리고 있음. 설득을 맡길 만함`, { kind: 'job', job: 'persuade', castle: id, target: x }); }
    for (const id of mine) { const seen = roamersAt(s, id)[0]; if (seen && readyIn(s, id).length) return say(`${c(id)}에서 ${eul(n(seen))} 봤다는 사람이 있음. 지력이 높은 장수에게 수색을 맡길 만함`, { kind: 'job', job: 'search', castle: id }); }
    for (const near of [false, true]) for (const id of mine) { const r = rumorAt(s, id); if (r && (r === 'near') === near && readyIn(s, id).length) return say(near ? `${c(id)} 이웃 고을에 숨은 인재가 있다는 소문. 지력이 높은 장수에게 수색을 맡길 만함` : `${c(id)}에 ${i(r === 'man' ? '숨은 인재' : '숨은 보물')} 있다는 소문. 지력이 높은 장수에게 수색을 맡길 만함`, { kind: 'job', job: 'search', castle: id }); }
    return say('추천대로 맡기고 1월을 마쳐도 좋음', { kind: 'finish' });
  }
  // 이미 길로 막으러 나간 적과 스스로 비운 성은 건너뛴다
  const t = threatsOf(w).find(x => !(x.army && s.armies.some(a => a.f === me && a.meet && a.from === x.to && a.to === x.from)) && !(!readyIn(s, x.to).length && s.armies.some(a => a.f === me && a.kind === 'move' && a.from === x.to)));
  if (t) {
    const come = t.army ? `${n(t.officers[0])}의 군대 ${when(t.day1, s.day)} 도착. ` : `${i(forceOf(t.f))} ${c(t.from)}에 모이는 중. `;   // 누가 언제 오는지 함께 말한다
    const ans = answersOf(w, t), hold = ans.find(x => x.kind === 'wait'), best = [...ans].sort((a, b) => b.p - a.p)[0], aid = s.armies.some(a => a.f === me && aimOf(a) === t.to && a.kind !== 'attack' && dayEnd(a) <= t.day1);
    if (aid && hold && hold.p >= .5) return say(`응원군이 적보다 먼저 도착. ${c(t.to)}에서 함께 기다리면 막을 만함`, { kind: 'wait' });
    if (best && hold && best !== hold && best.p > hold.p + .05) return say(best.kind === 'help' ? `${eul(c(t.to))} 지키려면 ${c(best.from)}에서 ${eul(list(best.officers))} 보내는 편이 좋음` : `성을 나가 ${ROADS[roadOf(best.from, best.to).road].name}에서 적을 막아 볼 만함. 지더라도 성에서 한 번 더 막을 수 있음`, best);
    if (hold && hold.p >= .5) return say(`${come}${c(t.to)}에서 기다리면 막을 만함`, { kind: 'wait' });
    if (best) {
      const out = ownNear(s, t.to)[0], stay = { kind: 'wait' };
      if (!readyIn(s, t.to).length) return say(aid ? `빈 ${ro(c(t.to))} 응원군이 가는 중. 적보다 먼저 도착해 성을 지킴` : `${c(t.to)}에 지키는 장수 없음. 적이 닿으면 그냥 빼앗김`, stay);
      // 물러나라는 말은 가망이 거의 없고 물러날 성이 있을 때만 한다
      // 어림은 가망이 거의 없는 성을 조금 후하게 본다: 어림이 .12면 정말로는 열에 하나쯤이다(80번)
      return best.p < .12 && out ? say(`${eun(c(t.to))} 지키기 어려움. 장수들을 아끼려면 ${ro(c(out.id))} 물러나는 것도 방법임`, retreat(s, t.to, out.id)) : say(`${come}${eun(c(t.to))} 지키기 쉽지 않음. ${wearyIn(s, t.to).length * 2 >= readyIn(s, t.to).length ? '장수들이 아직 지쳐 있음. ' : ''}성에서 기다리며 버티는 편이 좋음`, stay);
    }
  }
  // 길에 오른 부대의 형편이 떠날 때보다 크게 나빠졌으면 되돌리기를 권한다
  for (const a of s.armies) if (a.f === me && raids(a)) {
    const foe = s.armies.find(x => x.f !== me && x.meet && x.from === a.to && x.to === a.from), aim = aimOf(a), by = dayEnd(a), p = foe ? blockedOdds(s, a, foe) : siegeOdds(s, a.officers, a.men, aim, [], by);
    // 넉넉히 이길 줄 알고 떠났는데 반반보다 못해졌거나, 장수들이 모두 지쳐도 권한다
    const hope = a.hope ?? 1, tired = a.officers.filter(x => !fit(s, x)).length, all = tired === a.officers.length;
    if ((p < T.BACK && p < hope - .15) || (p < T.BACK_FAR && p < hope - .25) || (!foe && all && p < .5)) {
      const worn = !foe && tired * 2 > a.officers.length, spent = !foe && !all && a.men0 > a.troops && siegeOdds(s, a.officers, a.men0, aim, [], by) >= Math.max(T.BACK, p + .12);   // 적이 는 것이 아니라 우리가 줄었거나 지쳤다
      return say(`${foe ? `${eul(ROADS[a.road].name)} 막아선 적이 강함.` : spent ? `길에서 병사를 잃어 ${eul(c(aim))} 치기에는 모자람.` : worn ? `길에서 싸우느라 장수들이 지쳐서 ${eul(c(aim))} 치기에는 벅참.` : `${eul(c(aim))} 지키는 적이 늘어남.`} ${n(a.officers[0])}의 군대를 되돌리는 것도 방법임`, { kind: 'recall', army: a.id, castle: aim });
    }
  }
  // 융중에 갈 수 있게 된 지 스무 날이 지나면 달리 권할 일과 번갈아 말한다. '나중에'를 고른 사람도 출병과 장수 옮기기를 배울 수 있게
  const q = w.quest(), call = q && q.can && !t ? say(q.text, { kind: 'visit' }) : null; if (call) { if (s.day - q.nextDay < 20) return call; yield call; }
  if (sad.length) { const g = gift(); if (g) yield g; }
  // 오래 싸우지 않았으면 조금 더 과감하게 권한다
  let best = null; const bold = T.HINT - clamp((s.day - (s.fought || 0)) / 360 - 1, 0, 4) * T.HINT_STEP;
  for (const id of mine) if (!hit(s, id)) for (const x of preyNear(s, id)) {
    let p = troop(s, id, x.id, { keep: 2 }) || (readyIn(s, x.id).length ? null : party(s, id, x.id, { keep: 1, stay: T.STAY_SURE })); if (!p || p.p < bold) p = lean(s, id, x.id) || p; const wear = !!p && p.p < bold && wears(s, id, x.id, p); if (!p || (p.p < bold && !wear)) continue;
    if (s.armies.some(a => a.f === me && raids(a) && aimOf(a) === x.id)) continue;
    const sure = wear ? p.p : sureOf(s, p, x.id, x.days); if (sure < bold && !wear) continue;
    const v = sure + .025 * sizeOf(s, x.id) + (nobodys(s, x.id) ? .1 : 0) + (s.castles[x.id].jailed.some(y => s.officers[y].f === me) ? .12 : 0); if (!best || v > best.v) best = { v, wear, from: id, to: x.id, ...p };
  }
  const caged = best && s.castles[best.to].jailed.filter(y => s.officers[y].f === me);
  if (best) { const k = readyIn(s, best.to).length; yield say(best.wear ? `${c(best.from)}에 병사가 넉넉함. 단번에 이기기는 어려워도 ${eul(c(best.to))} 거듭 치면 지키는 병사가 줄어듦` : k && best.p < .5 ? `조금 불리해도 기다리기만 하면 적도 힘을 모음. ${c(best.from)}에서 ${eul(c(best.to))} 쳐 보는 것도 방법임` : k && wearyIn(s, best.to).length * 2 > k ? `${eul(c(best.to))} 지키는 적장들이 지쳐 있음. 지금이 ${c(best.from)}에서 칠 때임` : k ? `${c(best.from)}에서 ${eul(c(best.to))} 쳐 볼 만함. ${caged.length ? `이기면 옥에 갇힌 ${list(caged)}도 구함` : `지키는 장수는 ${cnt(k, '명')}`}` : nobodys(s, best.to) ? `${eun(c(best.to))} 주인 없는 성. ${c(best.from)}에서 군대를 보내면 어렵지 않게 얻음` : `${i(c(best.to))} 비어 있음. ${c(best.from)}에서 군대를 보내면 싸우지 않고 얻음`, { kind: 'march', from: best.from, to: best.to, officers: best.officers, troops: best.troops }); }
  const weak = thin(s, mine); if (weak) yield say(weak.few ? `${c(weak.to)}에 장수가 모자람. ${c(weak.from)}에서 장수를 옮겨 오는 편이 좋음` : `${i(c(weak.to))} 허술함. ${c(weak.from)}에서 장수를 보내 채우는 편이 좋음`, weak.act);
  for (const id of mine) if (!isFront(s, id) && !hit(s, id) && readyIn(s, id).length > 2) { const to = toFront(s, id); if (to && !hit(s, to.next) && roomLeft(s, to.next)) { yield say(`${c(id)}에 장수가 ${cnt(readyIn(s, id).length, '명')} 남아 있음. ${c(to.next)} 쪽으로 옮기는 편이 좋음`, movers(s, id, to.next)); break; } }
  // 조금 모자란 곳: 이웃의 장수를 모으면 칠 만해진다
  const near = soon(s, mine);
  if (near) yield say(`${eul(c(near.aim))} 치기에는 조금 모자람. ${c(near.act.from)}의 장수${near.more ? '도' : '를'} ${ro(c(near.act.to))} 모으는 편이 좋음`, near.act);
  // 전선의 장수가 절반 넘게 지쳐 있고 적이 넘볼 만하면 쉬게 하라고 말한다. 할 일이 있을 때는 말하지 않고, 달마다 처음 열흘 동안 가장 위태로운 성 하나만 말한다
  const worn = s.date > 10 ? null : mine.filter(id => isFront(s, id)).map(id => ({ id, l: wearyIn(s, id), all: readyIn(s, id).length })).filter(x => x.l.length && x.l.length * 2 >= x.all).map(x => ({ ...x, p: danger(s, x.id).p })).filter(x => x.p > .4).sort((a, b) => b.p - a.p)[0];
  if (worn) return say(L.wearyCastle(worn.id, worn.l, worn.all, soonest(s, worn.l).days), { kind: 'wait' });
  const gone = s.armies.filter(a => a.f === me && a.kind === 'attack').sort((a, b) => a.day1 - b.day1)[0], met = gone && s.armies.find(x => x.f !== me && x.road === gone.road && x.from === gone.to && x.kind !== 'retreat');
  if (gone && gone.prey && !met) { const p = s.armies.find(x => x.id === gone.prey), r = p && w.routeTo({ army: gone.id, prey: p.id }); if (r && r.meet) return say(`${i(n(gone.officers[0]))} 이끄는 군대가 물러나는 ${n(p.officers[0])}의 군대를 쫓는 중. ${when(r.day, s.day)} 따라잡을 듯함`, { kind: 'wait' }); }
  if (gone && (met || !gone.meet)) return say(met ? `${i(n(gone.officers[0]))} 이끄는 군대가 ${ROADS[gone.road].name}에서 적을 만나러 가는 중. ${when(meetDay(gone, met), s.day)}에 맞붙음` : `${i(n(gone.officers[0]))} 이끄는 군대가 ${ro(c(aimOf(gone)))} 가는 중. ${when(dayEnd(gone), s.day)} 도착`, { kind: 'wait' });
  if (call) return call; const wait = dream(s); if (wait && (s.day < 30 || s.month % 4 === 0)) return say(wait, { kind: 'wait' });
  const l = plans(s, mine); if (q && q.why) l.unshift(q.why); const x = l[(s.year * 12 + s.month) % l.length]; return typeof x === 'string' ? say(x, { kind: 'wait' }) : lull(w, mine, x.more, say);
}
// 와룡 선생을 기다리는 유비에게: 몇 해가 걸리는 일이라, 달리 권할 일이 없을 때만 넉 달에 한 번쯤 다시 일러 준다. 들은 만큼만 말한다(quest.js의 told)
const dream = s => (s.quest?.step === 'letter' ? [null, '와룡 선생은 이름 없는 군주를 만나 주지 않는다고 함. 벗이라는 서서부터 장수로 맞이하는 편이 좋음', '서서의 말대로 양양을 얻고 성이 다섯 곳이 되면 와룡 선생에게 편지가 통함', '서서가 남긴 편지는 몇 해 뒤에야 전해짐. 그동안 성을 늘리며 기다리는 편이 좋음'][s.quest.told || 0] : null);
// 칠 곳도 옮길 장수도 없을 때: 미리 알아 두면 좋은 일을 하나씩, 달마다 번갈아 알려 준다. 거의 1월에 하는 일이라 누를 단추는 없다
function plans(s, mine) {
  const l = [], goal = goalOf(s, mine), rich = id => ownNear(s, id).some(x => s.castles[x.id].troops > 2.5 * unitOf(s, s.player) && readyIn(s, x.id).length > 1);
  if (goal) { const t = `${c(goal.from)}에 병사가 ${men(goal.lack)}쯤 더 있으면 ${eul(c(goal.to))} 칠 만함. ${rich(goal.from) ? '1월에 병사를 모으거나 다른 성에서 데려올 수 있음' : '1월에 장수들에게 징병을 맡길 만함'}`; l.push(t, t); }
  const seen = mine.flatMap(id => roamersAt(s, id).map(x => [id, x]))[0];
  if (seen) l.push(`${c(seen[0])}에서 ${eul(n(seen[1]))} 봤다는 사람이 있음. 1월에 지력이 높은 장수에게 수색을 맡길 만함`);
  const caged = mine.flatMap(id => s.castles[id].jailed.filter(y => !isLord(y)).map(y => [id, y, heart(s, y).v])).sort((a, b) => b[2] - a[2])[0];
  if (caged) l.push(`${c(caged[0])} 옥에 ${i(n(caged[1]))} 있음. 1월에 정치가 높은 장수에게 설득을 맡길 만함`);
  if (!mine.some(id => preyNear(s, id).length)) l.push(P.onlyPals);
  const front = mine.filter(id => isFront(s, id)).map(id => ({ id, p: danger(s, id).p })).sort((a, b) => b.p - a.p)[0], st = front && s.castles[front.id];
  if (st) l.push(st.wall < 60 ? `${c(front.id)}의 성벽이 낮음. 1월에 성벽을 고쳐 두면 적이 와도 버티기 쉬움` : st.troops < capMen(s, front.id) * .5 ? `적이 온다면 ${i(c(front.id))} 가장 걱정됨. 1월에 이 성의 병사부터 모으는 편이 좋음` : `적이 온다면 ${i(c(front.id))} 가장 걱정됨. 1월에 이 성의 장수들을 훈련시키는 편이 좋음`);
  const more = Math.round(mine.reduce((k, id) => k + Math.min((s.castles[id].gold + incomeOf(s, id)) / T.PRICE, Math.max(0, capMen(s, id) - s.castles[id].troops)), 0) / 10) * 10;
  l.push('당장 서두를 일이 없음. 숫자 3을 누르면 시간이 빨리 흐르고, 일이 생기면 저절로 멈춤');
  if (more >= 30 || !l.length) l.push({ more });                                     // 이 차례가 되면 lull이 말한다
  return l;
}
// 칠 곳을 권할 수 없는 때의 말. 모두 단단하다고 하기 전에 이웃을 한 번 더 본다: 빈 성이 있거나, 출진 창에서 해 볼 만하다고 할 곳이 있으면 그 사정을 말한다
function lull(w, mine, more, say) {
  const s = w.s, unit = unitOf(s, s.player), next = more >= 30 ? `다음 1월이면 병사를 ${men(more)}쯤 더 모을 수 있음` : '1월에 장수들을 훈련시키며 틈을 기다릴 때임'; let near = null;
  for (const id of mine) if (!hit(s, id)) for (const x of preyNear(s, id)) {
    if (s.armies.some(a => a.f === s.player && raids(a) && aimOf(a) === x.id)) continue;
    const go = fitIn(s, id).filter(y => !isLord(y)), spare = Math.round(Math.min(.75 * unit, s.castles[id].troops - .75 * unit));
    if (!nobodys(s, x.id) && !garrison(s, x.id, s.day + x.days).ids.length) { if (go.length && readyIn(s, id).length > 1 && spare >= T.MEN_MIN) return say(`${i(c(x.id))} 비어 있음. ${c(id)}에서 한 명만 보내도 싸우지 않고 얻음`, { kind: 'march', from: id, to: x.id, officers: [byRank(s, go).at(-1)], troops: spare }); continue; }
    const y = suggestMarchOf(w, id, x.id); if (y && y.officers.length && y.level > 1 && (!near || y.p > near.p)) near = { p: y.p, level: y.level, from: id, to: x.id, need: y.officers.length + 2 - readyIn(s, id).length, all: y.officers.length > readyIn(s, id).length - 2 || s.castles[id].troops - y.troops < T.STAY * unit };
  }
  if (!near) return say(`${mine.some(id => preyNear(s, id).length) ? '이웃한 적의 성은 모두 수비가 단단함' : P.onlyPals}. ${next}`, { kind: 'wait' });
  return say(near.level < 3 ? `${c(near.from)}에서 ${eul(c(near.to))} 쳐 볼 수는 있지만 이길 가망은 반반쯤임. ${next}` : near.need > 0 ? `${c(near.from)}에 장수가 ${cnt(near.need, '명')} 더 있으면 ${eul(c(near.to))} 칠 만함. 이웃 성에서 데려오거나 1월에 수색으로 찾아볼 때임` : near.all ? `${c(near.from)}에서 ${eul(c(near.to))} 치려면 성을 거의 비워야 함. ${next}` : nobodys(s, near.to) ? `${eun(c(near.to))} 주인 없는 성. ${c(near.from)}에서 군대를 보내면 어렵지 않게 얻음` : `${c(near.from)}에서 ${eul(c(near.to))} 칠 수는 있지만, 이웃 성에서 도우러 오면 어려워짐. ${next}`, { kind: 'wait' });
}

// 지금 칠 곳이 없을 때의 목표: 병사가 가장 조금 모자란 공격. lack 모자란 병사, soon 다음 1월에 그만큼 모을 수 있는지. 성을 가득 채워도 안 되면 null
function goalOf(s, mine) {
  let best = null;
  for (const id of mine) {
    const st = s.castles[id], max = capMen(s, id), look = (x, troops) => { const t = { ...s, castles: { ...s.castles, [id]: { ...st, troops } } }, p = troop(t, id, x.id, { keep: 2 }); return !!p && sureOf(t, p, x.id, x.days) >= T.HINT; };
    for (const x of preyNear(s, id)) {
      if (!look(x, max)) continue; let lo = st.troops, hi = max; while (hi - lo > 8) { const m = (lo + hi) >> 1; if (look(x, m)) hi = m; else lo = m; }
      let lack = Math.ceil(Math.max(1, hi - st.troops) / 10) * 10; while (lack < max - st.troops && !look(x, st.troops + lack)) lack += 10; if (!best || lack < best.lack) best = { lack, from: id, to: x.id };
    }
  }
  return best && { ...best, soon: best.lack <= Math.min(canRecruit(s, best.from), (s.castles[best.from].gold + incomeOf(s, best.from)) / T.PRICE) };
}

// ── 장수 옮기기: act는 { kind:'move', from, to, officers, troops } ──
// 전선에는 셋, 후방에는 하나를 남기고 힘 있는 장수부터 네 명까지 고른다. 군주는 되도록 남는다. 화면이 스스로 고를 때와 같은 방법이다.
const force = (s, id) => { const o = OFFICER[id]; return Math.max(o.str, o.int) + o.lead * .6 + (o.famous ? 30 : 0) + s.officers[id].lv; };
const carry = (s, from, to, ids, stay) => Math.round(clamp(s.castles[from].troops - stay * unitOf(s, s.player), 0, Math.min(capOf(s, ids), Math.max(0, capMen(s, to) - s.castles[to].troops))));
function movers(s, from, to, left) {
  const l = readyIn(s, from).sort((a, b) => force(s, b) - force(s, a)), front = isFront(s, from), officers = [...l.filter(x => !isLord(x)), ...l.filter(isLord)].slice(0, Math.min(clamp(l.length - (left ?? (front ? 3 : 1)), 1, 4), roomLeft(s, to)));
  return { kind: 'move', from, to, officers, troops: carry(s, from, to, officers, left ? 1 : front ? 2.5 : .5) };
}
// 지키기 어려운 성에서 모두 물러난다
const retreat = (s, from, to) => { const officers = readyIn(s, from); return { kind: 'move', from, to, officers, troops: carry(s, from, to, officers, 0) }; };
// 그렇게 옮긴 뒤의 모습(어림에만 쓴다)
const after = (s, m) => ({ ...s, castles: { ...s.castles, [m.from]: { ...s.castles[m.from], officers: s.castles[m.from].officers.filter(x => !m.officers.includes(x)), troops: s.castles[m.from].troops - m.troops }, [m.to]: { ...s.castles[m.to], officers: [...s.castles[m.to].officers, ...m.officers], troops: s.castles[m.to].troops + m.troops } } });
// 옮긴 뒤에도 떠나온 전선이 허술해 보이지 않는지. 허술해지면 다음 도움말이 장수들을 도로 부르게 된다
const holds = (t, id, most = T.THIN - .06) => !isFront(t, id) || (readyIn(t, id).length > 1 && danger(t, id).p <= most);
// 넘볼 만한 이웃이 없는 성은 한 명만 남아도 된다. 성마다 두 명을 남기라고 하면, 성이 장수보다 빨리 느는 첫해에는 권할 일이 하나도 없어진다
const CALM = .3, SURE = .8, quiet = (t, id) => readyIn(t, id).length > 0 && danger(t, id).p <= CALM;
const lean = (s, id, to) => { const p = party(s, id, to, { keep: 1, stay: T.STAY_SURE }); if (!p || p.p < SURE) return null; const c = s.castles[id]; return quiet({ ...s, castles: { ...s.castles, [id]: { ...c, officers: c.officers.filter(y => !p.officers.includes(y)), troops: c.troops - p.troops } } }, id) ? p : null; };
// 이웃에서 채울 수 있는 허술한 전선. few는 장수가 한 명도 없거나 한 명뿐일 때.
// 옮긴 뒤 두 성을 함께 보아 나아질 때만 권한다. 그러지 않으면 같은 장수들이 두 성 사이를 오가기만 한다.
// 적이 이미 오고 있는 성은 빼고 본다. 그런 성은 적이 올 때의 도움말이 맡는다.
const hit = (s, id) => s.armies.some(a => onUs(s, a) && headOf(s, a) === id);
function thin(s, mine) {
  let best = null;
  for (const id of mine) {
    const here = readyIn(s, id).length; if (!isFront(s, id) || here > 3 || hit(s, id) || s.armies.some(a => a.f === s.player && (a.to === id || (a.meet && a.from === id)))) continue;
    const p = danger(s, id).p, few = here < 2; if (here && p < (few ? CALM : T.THIN)) continue;      // 넘볼 이웃이 없는 성의 한 명은 그대로 둔다
    for (const x of ownNear(s, id)) {
      const front = isFront(s, x.id); if (readyIn(s, x.id).length < (front ? 3 : 2) || hit(s, x.id)) continue;
      const act = movers(s, x.id, id), t = after(s, act), gain = Math.max(p, front ? danger(s, x.id).p : 0) - Math.max(danger(t, id).p, front ? danger(t, x.id).p : 0); if (gain < T.MOVE_GAIN || !holds(t, x.id, here ? undefined : .7)) continue;
      const v = gain + (here ? 0 : 1); if (!best || v > best.v) best = { v, few, from: x.id, to: id, act };
    }
  }
  return best;
}
// 지금은 모자라지만 우리 장수와 병사를 모으면 칠 만해지는 공격. 성 하나에서 불러 되면 그것을, 안 되면 가까운 성부터 셋까지 차례로 부른다.
// 이미 그 성으로 가고 있는 장수는 닿은 것으로 보고(more), 그다음에 부를 성을 말한다. 오는 장수로 넉넉하면 말하지 않는다
const arrived = (s, id) => {
  const l = s.armies.filter(a => a.f === s.player && a.kind === 'move' && aimOf(a) === id), ids = l.flatMap(a => a.officers), c = s.castles[id]; if (!l.length) return s;
  return { ...s, armies: s.armies.filter(a => !l.includes(a)), officers: { ...s.officers, ...Object.fromEntries(ids.map(x => [x, { ...s.officers[x], state: 'ok', at: id }])) }, castles: { ...s.castles, [id]: { ...c, officers: [...c.officers, ...ids], troops: c.troops + l.reduce((n, a) => n + a.troops, 0) } } };
};
function soon(s, mine) {
  let best = null;
  for (const id of mine) {
    const foes = preyNear(s, id); if (!foes.length || hit(s, id)) continue; const now = arrived(s, id);
    const odds = t => foes.reduce((m, y) => { const two = party(t, id, y.id, { keep: 2 }), p = two && two.p >= T.HINT ? two : lean(t, id, y.id) || two, v = p ? sureOf(t, p, y.id, y.days) : 0; return v > m.v ? { v, aim: y.id } : m; }, { v: 0, aim: null });
    if (now !== s && odds(now).v >= T.HINT) continue;
    // 전선끼리는 병사가 더 많은 쪽으로만 모은다. 그러지 않으면 모으는 곳이 이랬다저랬다 한다
    const from = ownWays(s, id).filter(x => x.days <= T.CALL_DAYS && !hit(s, x.id) && !(isFront(s, x.id) && s.castles[x.id].troops > s.castles[id].troops));
    const call = (t, x) => {
      const front = isFront(s, x.id), many = readyIn(t, x.id).length, few = front && many < 4; if (many < 2 || !roomLeft(t, id)) return null;
      const act = movers(t, x.id, id, few ? 1 : undefined), u = after(t, act); return act.officers.some(y => fit(s, y)) && (few ? quiet(u, x.id) : holds(u, x.id)) ? { act, u } : null;
    };
    const take = (o, act, days) => { const v = o.v - days / 400; if (o.v >= T.HINT && (!best || v > best.v)) best = { v, aim: o.aim, act, more: now !== s }; return o.v >= T.HINT; };
    if (from.filter(x => { const y = call(now, x); return y && take(odds(y.u), y.act, x.days); }).length) continue;
    let t = now, first = null, k = 0; for (const x of from) { const y = call(t, x); if (!y) continue; t = y.u; first ||= y.act; if (++k > 1 && take(odds(t), first, x.days)) break; if (k === 3) break; }
  }
  return best;
}

// ── 천하의 소문: 얼굴과 함께 보여 줄 만한 장수 소식 셋까지 ──
// [{ kind, id, to, castle, here, text }]. kind: 'hides' 우리 성에 숨은 떠돌이 | 'left' 올해 군주를 떠난 장수 | 'grudge' 원한, 'favor' 은혜를 품고 가까이 온 적장
// castle 그가 있는 성(모르면 null), here 우리 성이면 그 성. 성 하나를 넣으면 그 성에 있는 장수의 소문만 돌려준다.
export function rumorsOf(w, castle = null) {
  const s = w.s, out = [], put = (kind, id, text, to = null) => { const o = s.officers[id], at = o.state === 'ok' || o.state === 'free' ? o.at : null; if (!out.some(x => x.id === id)) out.push({ kind, id, to, castle: at, here: at && s.castles[at].f === s.player ? at : null, text }); };
  const year = s.news.filter(x => x.kind === 'rumor' && !x.far && x.year === s.year && x.who.length), gone = year.filter(x => x.gone || x.who.length === 1).flatMap(x => x.who.filter(id => s.officers[id].state === 'free').map(id => ({ id, text: x.gone ? L.leftFoe([id], x.gone) : x.text }))), told = id => (gone.find(x => x.id === id) || {}).text;     // 떠난 장수는 세력마다 한 줄에 묶여 있다(gone)
  for (const id of castlesOf(s, s.player).flatMap(k => roamersAt(s, k))) put('hides', id, `${told(id) ? `${told(id)}. ` : ''}${L.seenAt(id, s.officers[id].at, advises(w))}`);
  out.splice(0, out.length, ...byRank(s, out.map(x => x.id)).map(id => out.find(x => x.id === id)));
  for (const id of byRank(s, gone.map(x => x.id))) put('left', id, told(id));
  for (const x of year) if (x.who.length === 2 && !x.gone && s.officers[x.who[0]].f !== s.player && s.officers[x.who[0]].state === 'ok') { const m = s.officers[x.who[0]].marks.find(y => y.me); if (m) put(m.kind, x.who[0], x.text, x.who[1]); }
  return (castle ? out.filter(x => x.castle === castle) : out).slice(0, 3);
}

// ── 자리를 바꿀 때 보여 줄 세 줄: 방금 있었던 일, 위험한 것, 할 수 있는 일(쉬움이 아니면 우리 형편) ──
const WEIGHT = { fall: 9, castle: 8, killed: 8, won: 9, lost: 9, turned: 7, captive: 6, battle: 6, jailed: 6, freed: 6, recruit: 6, execute: 6, favor: 6, release: 5, persuade: 5, search: 5, leave: 5, pact: 6, grown: 4, mark: 4, jail: 4, level: 3, march: 3, year: 2, war: 2, rumor: 1, move: 1 };
export function statusOf(w, seat = w.s.seat) {
  const s = w.s, fav = s.fav[seat] || [], sense = x => (x.far ? -9 : 0) + (WEIGHT[x.kind] || 1) + (x.big ? 1 : 0) + (x.who || []).some(y => fav.includes(y)) * 2;
  // 넉 달 안의 일은 무게와 날짜로 고르고, 그 안에 큰일이 없으면 가장 가까운 지난 큰일을 언제였는지와 함께 말한다
  const past = s.news.filter(x => x.kind !== 'warn' && x.kind !== 'year' && !/^\S+: “/.test(x.text) && sense(x) >= 5), near = past.filter(x => s.day - x.day <= 120).map((x, k) => ({ x, v: sense(x) - (s.day - x.day) / 25 + k * .0001 })).sort((a, b) => b.v - a.v)[0], ev = near ? near.x : past[past.length - 1];
  return [s.pending ? s.pending.text : ev ? toldAgain(s, ev) : `${s.year}년 ${s.month}월. 아직 큰일은 없었음`, dangerLine(w), advises(w) ? hintOf(w).text : force_(s)];
}
const force_ = s => { const l = castlesOf(s, s.player), ids = rosterOf(s).filter(x => s.officers[x].f === s.player && serves(s.officers[x])); return `성 ${l.length}곳, 장수 ${ids.length}명, 예비병 ${men(l.reduce((k, id) => k + s.castles[id].troops, 0))}`; };
// 스무 날이 안 된 일은 그대로, 더 지난 일은 때를 붙여 첫 문장만 다시 말한다
function toldAgain(s, x) {
  if (s.day - x.day < 20) return x.text;
  const t = x.text.replace(/^누운 용이 일어남\. /, ''), one = (t.match(/^.*?[.!?](?=\s|$)/) || [t])[0].replace(/\.$/, ''); return `${x.year === s.year ? '' : x.year === s.year - 1 ? '지난해 ' : `${x.year}년 `}${x.month}월에 ${one}`;
}
function dangerLine(w) {
  const s = w.s, me = s.player;
  if (s.phase === 'won' || s.phase === 'lost') return '이제 위험한 것은 없음';
  if (s.phase === 'captives') return `${i(list(s.captives))} 처분을 기다리고 있음`;
  if (s.pending) { const b = sideOf(s, s.pending, 1), g = b.ids.find(id => grudgeOf(s, id)); return g ? `${i(n(g))} 우리에게 원한을 품고 달려듦` : b.town ? L.townHolds(b.town) : `적은 장수 ${cnt(b.ids.length, '명')}, 병사 ${men(b.total)}`; }
  const t = invasionsOf(w)[0]; if (t) return t.text;
  const sad = restless(s)[0]; if (sad) return `${n(sad)}의 마음이 떠나고 있음. 1월에 떠날 수도 있음`;
  let worst = null; for (const id of castlesOf(s, me)) { if (!isFront(s, id)) continue; const d = danger(s, id); if (!worst || d.p > worst.p) worst = { ...d, id }; }
  if (worst && !garrison(s, worst.id, Infinity).ids.length) return `${c(worst.id)}에 지키는 장수 없음`;
  if (worst && worst.p > .53 && advises(w)) return `${i(c(worst.id))} 허술함. ${c(worst.from)}의 적이 노릴 만함`;
  const jail = rosterOf(s).find(id => s.officers[id].f === me && s.officers[id].state === 'captive'); if (jail) return `${i(n(jail))} ${c(s.officers[jail].at)} 옥에 갇혀 있음`;
  return '당장 위험한 곳은 없음';
}

// ── 장수첩 ──
export function officerViewOf(w, id) {
  const s = w.s, b = OFFICER[id], o = s.officers[id], v = statsOf(s, id), off = makeOff(s, id), mine = o.f === s.player, base = statsAt(id, o.lv), cap = menCap(o);
  const a = o.army ? s.armies.find(x => x.id === o.army) : null, e = o.state === 'envoy' ? w.envoys().find(x => x.officer === id) : null;
  const where = e ? P.envoyAt(e.to, e.stage === 'go') : o.state === 'dead' ? '세상을 떠남' : o.state === 'captive' ? `${c(o.at)} 옥에 갇혀 있음` : a ? `${ro(c(aimOf(a)))} 가는 길` : o.state === 'hidden' ? '어디에 있는지 아무도 모름' : o.state === 'free' ? (o.at ? `${c(o.at)} 근처를 떠돌고 있다는 소문` : '멀리 떠났다는 소문') : `${c(o.at)}에 ${isGuest(s, id) ? '손님으로 머묾. 자리가 나면 일을 맡길 수 있음' : '있음'}`;
  return {
    id, name: b.name, zi: b.zi, f: o.f, force: o.state === 'dead' ? '' : forceOf(o.f), at: o.at, state: o.state, where, mine, lord: isLord(id),
    // stats 보물까지 더한 능력치, base 보물을 뺀 능력치. men 이끌 수 있는 병사와 그 나눔(foot 걷는 병사, horse 말 탄 병사), led 지금 이끄는 병사(길 위에서만)
    lv: o.lv, lvMax: LV_MAX, xp: o.xp, need: o.lv >= LV_MAX ? 0 : xpNeed(o.lv), stats: { str: v.str, lead: v.lead, int: v.int, pol: v.pol }, base, hp: off.hpMax, men: cap, ...splitMen(id, cap), led: a ? a.men[id] || 0 : null, troop: off.troop, habit: b.habit, book: o.book ? { ...o.book } : null, form: o.form || null,      // book 읽은 비법서, form 진법서로 익힌 진법
    // 무장기: arts 네 단계, points 남은 포인트, canSpend 쓸 곳이 있는지, skills 넷(people.js의 artsView)
    arts: [...off.arts], points: mine ? freeArts(o) : 0, canSpend: mine && spendable(id, o), skills: artsView(s, id).map(x => ({ ...x, name: SKILLS[x.id].name, open: x.stage > 0 })), next: null,
    items: o.items.map(k => ITEM[k]), loyal: mine ? o.loyal : null, badges: badgesOf(s, id), marks: o.marks.map(m => ({ ...m, line: `${m.year}년, ${m.why}` })),
    sworn: swornOf(id).filter(x => s.officers[x]), friends: friendsOf(id, s).filter(x => !swornOf(id).includes(x)), fans: fansOf(id, s), feel: mine || o.state === 'dead' ? null : feelingOf(s, id),
    vigor: o.state === 'dead' || o.state === 'hidden' ? null : vigorOf(s, id), fav: [s.fav[0].includes(id), s.fav[1].includes(id)], wish: s.wish.includes(id), wins: o.wins, losses: o.losses, met: o.met,
  };
}
// size 0 작은 성, 1 중간 성, 2 큰 성. pop 사는 사람(folk.js의 popOf), guests 자리가 없어 손님으로 머무는 장수, cap 둘 수 있는 예비병
export function castleViewOf(w, id) {
  const s = w.s, st = s.castles[id], size = sizeOf(s, id), mine = st.f === s.player, front = isFront(s, id), d = mine && front && advises(w) ? danger(s, id) : null, gate = isGate(id), r = gate ? null : rumorAt(s, id), earns = st.f !== null && !gate;
  return {
    id, name: c(id), f: st.f, force: gate && st.f === null ? '지키는 이 없음' : forceOf(st.f), mine, size, big: size === 2, pop: popOf(w, id), ...(gate && { gate: true }), room: roomOf(s, id), guests: [...(st.guests || [])], desc: CASTLE[id].desc, gold: st.gold, troops: st.troops, cap: gate ? null : capMen(s, id), farm: st.farm, wall: st.wall, income: earns ? incomeOf(s, id) : 0, grow: earns ? growOf(s, id) : 0,
    officers: readyIn(s, id), vigor: Object.fromEntries(readyIn(s, id).map(x => [x, vigorOf(s, x)])), able: fitIn(s, id).length, tired: wearyIn(s, id).length, jailed: [...st.jailed], front, near: NEAR[id].map(x => ({ ...x, f: s.castles[x.id].f, own: st.f !== null && s.castles[x.id].f === st.f, name: c(x.id) })), rumor: r, lore: loreText(s, id), rumorText: mine && !gate ? L.rumorText(r, roamersAt(s, id)) : '',
    guard: mine ? guardOf(s, id) : st.f === null ? st.troops : null, empty: !nobodys(s, id) && !garrison(s, id, Infinity).ids.length,      // guard 지금 적이 오면 누가 얼마로 지키나(주인 없는 성은 지키는 성 사람의 수), empty 지키는 장수도 오는 장수도 없음
    danger: d ? { level: d.p > .67 ? 3 : d.p > .53 ? 2 : d.p > .4 ? 1 : 0, from: d.from, text: !garrison(s, id, Infinity).ids.length ? '지키는 장수 없음' : !readyIn(s, id).length ? '지킬 장수들이 오는 중' : `${wearyIn(s, id).length * 2 >= readyIn(s, id).length ? '장수들이 지쳐 있음. ' : ''}${d.p > .67 ? '아주 위험함' : d.p > .53 ? '허술함' : d.p > .4 ? '마음을 놓을 수 없음' : '든든함'}` } : null,
  };
}
