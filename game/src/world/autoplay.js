// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 사람 대신 두는 간단한 플레이어. 균형을 시험할 때 쓴다. 권하는 말은 쉬움에서만 나오므로, 어림은 어느 난이도에서나 같은 안쪽 함수(answersOf, setupOf, judge.js)로 한다. 그래야 난이도끼리 견줄 수 있다.
//   const w = World.create({ lord:'liu', seed:1 }); const r = playGame(w, 'normal', { years: 25 });
import { T } from './const.js';
import { castlesOf, countOf, tieOf, gatesOf, preyNear, ownNear, ownWays, isFront, toFront, raids, goalOf, dayEnd, isGate } from './map.js';
import { OFFICER, ITEM, isLord, rosterOf, vigorNow, unitOf, makeOff } from './people.js';
import { readyIn, capOf } from './march.js';
import { answersOf } from './advice.js';
import { setupOf } from './war.js';
import { party, danger, wears, siegeOdds, blockedOdds } from './judge.js';
import { quality } from './quick.js';
import { sizeOf, roomLeft } from './folk.js';
import { hash } from './rand.js';
import { huntable, packOf } from './hunt.js';
import { BOOK } from '../data/books.js';
import { aiThink, aiGo, alarm } from './ai.js';

// dare 이만큼 이길 것 같으면 친다, keep 전선 성에 남기는 장수, stay 남기는 예비병(장수 몇 명 몫), risk 떠난 뒤 성이 위험해도 되는 정도
// edge 직접 싸울 때의 솜씨(1이면 컴퓨터끼리 싸운 것과 같다. 명령만 내리면 1.03쯤, 직접 잘 싸우면 1.2쯤, 서투르게 몰면 .96쯤), rest 한 번 싸운 뒤 쉬는 날수, hunt 물러나는 적을 이만큼 이길 것 같으면 쫓는다(없으면 쫓지 않는다)
// hand 직접 움직이는 솜씨(쉬움, 보통, 어려움). 이길지 질지 뻔하지 않은 싸움(어림이 UNSURE 사이)만 손수 싸우고, 그때 우리 힘에 곱한다. 똑같은 두 편이 둘씩 붙으면 97, 86, 58%를 이기는 값이다. 장수 하나를 몰며 진짜 전투를 치르는 솜씨를 재서 정했다.
// 전투나 quick.js의 HARD가 바뀌면 다시 맞춘다. head 지도에서도 컴퓨터 군주의 머리(ai.js)로 둔다. 한 판의 길이는 이 두 사람으로 잰다
const HAND = [1.349, 1.361, 1.244], UNSURE = [.1, .9];
export const STYLES = {
  passive: { dare: 9, keep: 9, stay: 99, risk: 0, edge: 1, rest: 0 },                 // 1월 일만 하고 지키기만 한다
  cautious: { dare: .56, keep: 3, stay: 2.25, risk: .85, edge: 1.05, rest: 120, hunt: .85 },
  normal: { dare: .47, keep: 2, stay: 1.75, risk: 2, edge: 1.05, rest: 60, five: true, hunt: .7 },
  aggressive: { dare: .38, keep: 1, stay: 1, risk: 2, edge: 1.05, rest: 0, five: true, hunt: .6 },
  skilled: { dare: .47, keep: 2, stay: 1.75, risk: 2, edge: 1, rest: 60, five: true, hunt: .7, hand: HAND },              // 싸움은 잘하지만 지도에서는 normal처럼 단순하게 두는 사람
  clever: { dare: .47, keep: 2, stay: 1.75, risk: 2, edge: 1, rest: 60, five: true, hunt: .7, hand: HAND, head: true },   // 지도에서도 잘 두는 사람
};

// 컴퓨터 군주의 머리로 플레이어의 하루를 정한다. 군주의 형편(s.ai)은 생각하는 동안에만 빌려 준다
function sit(w, mem) {
  const s = w.s, me = s.player; if (s.phase !== 'flow' || !countOf(s, me)) return; s.ai[me] = mem.mind ||= { next: T.THINK * 2, plan: null, aim: null, seen: [] };
  try { for (const a of [...s.armies]) if (raids(a) && a.f !== me && s.castles[goalOf(a)].f === me) alarm(w, a); (s.day % T.THINK ? aiGo : aiThink)(w, me); } finally { mem.mind = s.ai[me]; delete s.ai[me]; }
}
// 1월: 추천대로 맡기고, 가진 보물을 마음이 흔들리는 장수나 어울리는 장수에게 준다
export function playJanuary(w) {
  giveGifts(w); giveBooks(w); spend(w); w.applySuggest(); return w.finishJanuary();
}
// 찾은 책은 읽을 수 있는 장수 가운데 가장 센 사람에게, 병부는 받을 수 있는 가장 약한 사람에게 준다
export function giveBooks(w) {
  const s = w.s, who = it => w.takers(it).filter(x => !x.key).map(x => x.id).sort((a, b) => quality(makeOff(s, b)) - quality(makeOff(s, a)) || (a < b ? -1 : 1));
  for (const b of [...s.books]) { const id = who(b)[0]; if (id) w.readBook(b, id); } for (const x of [...s.scrolls]) { const id = who(x).at(-1); if (id && !BOOK[x]) w.useScroll(x, id); }
}
// 무장기 포인트: 생기는 대로 '알아서 찍기'로 쓴다
export function spend(w) { for (const id of w.spenders()) w.autoLearn(id); }
export function giveGifts(w) {
  const s = w.s, mine = () => rosterOf(s).filter(id => s.officers[id].f === s.player && s.officers[id].state === 'ok' && !isLord(id));
  for (const it of [...s.store]) {
    const d = ITEM[it], want = d.int ? 'int' : d.lead ? 'lead' : 'str', free = mine().filter(id => !s.officers[id].items.some(k => ITEM[k].kind === d.kind)); if (!free.length) continue;
    const sad = free.filter(id => s.officers[id].loyal < 50).sort((a, b) => s.officers[a].loyal - s.officers[b].loyal)[0];
    w.gift(it, sad || free.sort((a, b) => OFFICER[b][want] - OFFICER[a][want])[0]);
  }
}
// 적이 온다는 소식: 어림해 보고 가장 나은 답을 고른다
export function answerThreat(w, ev, style) {
  const list = answersOf(w, ev); if (!list.length) return null;
  const wait = list.find(x => x.kind === 'wait'), best = [...list].sort((a, b) => b.p - a.p)[0];
  if (style === 'passive' || !best || best === wait || wait.p > .7 || best.p < wait.p + .04) return null;
  return w.answer(best).ok ? best : null;
}
// 길에 오른 부대의 형편이 나빠졌으면(적이 도우러 오거나 길을 막아서면) 되돌린다. 소식 글을 읽은 사람이 할 만한 판단이다
export function thinkAgain(w, ev, style) {
  const s = w.s, a = s.armies.find(x => x.f === s.player && raids(x) && goalOf(x) === (ev.t === 'help' ? ev.to : ev.from)); if (!a) return null;
  const foe = ev.t === 'help' ? null : s.armies.find(x => x.f === ev.f && x.meet && x.from === a.to && x.to === a.from);
  const p = foe ? blockedOdds(s, a, foe) : siegeOdds(s, a.officers, a.men, goalOf(a), [], dayEnd(a));
  return p < STYLES[style].dare - .17 && w.recall(a.id).ok ? a : null;
}
// 옮길 장수는 기운 있는 사람부터 고른다. 지친 장수는 남아서 쉰다(나설 수 있는 사람끼리는 원래 차례대로)
const fresh = (s, ids) => ids.map((id, k) => [id, vigorNow(s, id) >= T.VIGOR_GO ? 1 : vigorNow(s, id), k]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(x => x[0]);
const spare = (s, ids) => fresh(s, ids).filter(id => vigorNow(s, id) >= T.VIGOR_GO);
// 사람은 아끼는 다섯을 늘 앞세운다. 그 다섯이 치면 가장 이길 만한 전선으로 불러 모은다. 오가는 날수가 길면 그만큼 덜 바란다
function heroes(w, out) {
  const s = w.s, me = s.player, unit = unitOf(s, me), able = rosterOf(s).filter(id => s.officers[id].f === me && ['ok', 'march'].includes(s.officers[id].state)), v = Object.fromEntries(able.map(id => [id, quality(makeOff(s, id))]));
  const five = able.sort((a, b) => v[b] - v[a] || (a < b ? -1 : 1)).slice(0, T.PARTY), idle = five.filter(id => { const o = s.officers[id]; return o.state === 'ok' && s.castles[o.at] && readyIn(s, o.at).includes(id) && vigorNow(s, id) >= T.VIGOR_GO; });
  if (idle.length < 2) return five; let aim = null;
  for (const c of castlesOf(s, me)) {
    const foes = preyNear(s, c); if (!foes.length) continue; const far = Object.fromEntries([[c, 0], ...ownWays(s, c).map(x => [x.id, x.days])]), days = idle.map(id => far[s.officers[id].at] ?? 999), came = idle.filter((_, k) => days[k] <= 90); if (came.length < 2) continue;
    const men = Math.round(Math.max(0, Math.min(capOf(s, came), s.castles[c].troops - 1.75 * unit + (days.some(d => d) ? unit : 0)))), away = days.reduce((n, d) => n + Math.min(d, 90), 0) / days.length;
    if (roomLeft(s, c) < days.filter(d => d && d <= 90).length) continue;
    for (const n of foes) { const p = siegeOdds(s, came, men, n.id) - away / 300; if (!aim || p > aim.p) aim = { c, p, far }; }
  }
  if (aim) for (const c of castlesOf(s, me)) {
    if (c === aim.c || (aim.far[c] ?? 999) > 90) continue; const here = readyIn(s, c), ids = idle.filter(id => s.officers[id].at === c).slice(0, Math.max(0, here.length - (isFront(s, c) ? 2 : 1))); if (!ids.length) continue;
    if (w.move(ids, c, aim.c, { troops: Math.round(Math.max(0, Math.min(capOf(s, ids), s.castles[c].troops - (isFront(s, c) ? 3 : 1.5) * unit))) }).ok) out.push({ kind: 'move', from: c, to: aim.c });
  }
  return five;
}
// 한 달에 한 번: 후방 장수를 전선으로 옮기고, 칠 만한 성이 있으면 친다
export function planMarch(w, style, mem) {
  const s = w.s, me = s.player, st = STYLES[style], out = [], unit = unitOf(s, me), lead = (ids, c, stay) => Math.round(Math.max(0, Math.min(capOf(s, ids), s.castles[c].troops - stay * unit))); if (s.phase !== 'flow') return out;
  const out_ = (r, what) => { if (r.ok) out.push(what); return r.ok; };
  const best5 = st.five && !w.threats().length ? heroes(w, out) : [], others = ids => ids.filter(id => !best5.includes(id));
  // 끝판에 주인 없는 성만 남으면 전선이 하나도 없다. 그때는 그 이웃 성으로 모은다
  const edge = castlesOf(s, me).some(c => isFront(s, c)) ? null : castlesOf(s, me).filter(c => preyNear(s, c).length);
  for (const c of castlesOf(s, me)) {
    const ids = readyIn(s, c); if (isFront(s, c) || ids.length < 2 || (edge && edge.includes(c))) continue; const to = edge ? ownWays(s, c).find(x => edge.includes(x.id) && roomLeft(s, x.id) > 0) : toFront(s, c, x => roomLeft(s, x) > 0); if (!to) continue;
    const go = spare(s, ids).slice(0, Math.min(5, ids.length - 1, roomLeft(s, to.id))); if (!go.length) continue; out_(w.move(go, c, to.id, { troops: lead(go, c, 1) }), { kind: 'move', from: c, to: to.id });
  }
  // 허술한 전선을 이웃에서 채운다. 전선에는 되도록 세 명과 그들이 이끌 병사를 둔다
  for (const c of castlesOf(s, me)) {
    const here = readyIn(s, c).length, lack = Math.max(0, st.keep + 1 - here), thin = s.castles[c].troops < 2.25 * unit; if (!isFront(s, c) || (!lack && !thin) || !roomLeft(s, c) || s.armies.some(a => a.f === me && goalOf(a) === c)) continue;
    const from = ownNear(s, c).filter(n => readyIn(s, n.id).length > (isFront(s, n.id) ? st.keep + 1 : 1)).sort((a, b) => readyIn(s, b.id).length - readyIn(s, a.id).length)[0]; if (!from) continue;
    const more = readyIn(s, from.id).length - (isFront(s, from.id) ? st.keep + 1 : 1), k = Math.min(Math.max(1, lack), more, 3, roomLeft(s, c));
    const go = fresh(s, others(readyIn(s, from.id)).slice(1)).slice(0, k); if (go.length) out_(w.move(go, from.id, c, { troops: lead(go, from.id, 3) }), { kind: 'move', from: from.id, to: c });
  }
  // 관문에 들어선 군대는 거기서 곧장 그 너머를 치거나, 다 쉬고도 칠 만하지 않으면 가까운 성으로 돌아온다. 지키려고 남겨 두지는 않는다
  for (const g of gatesOf(s, me)) {
    const ids = readyIn(s, g); if (st.dare > 1 || !ids.length || ids.some(x => vigorNow(s, x) < T.VIGOR_GO + .2) || w.threats().some(x => x.to === g)) continue;
    const go = preyNear(s, g).map(n => ({ n, x: party(s, g, n.id, { keep: 0, stay: 0 }) })).filter(y => y.x && y.x.p >= st.dare).sort((a, b) => b.x.p - a.x.p)[0];
    if (go) { if (out_(w.march({ from: g, to: go.n.id, officers: go.x.officers, troops: go.x.troops }), { kind: 'march', from: g, to: go.n.id, p: go.x.p })) mem.next = s.day + st.rest; continue; }
    const to = ownWays(s, g).find(x => roomLeft(s, x.id) >= ids.length); if (to) out_(w.move(ids, g, to.id, { troops: s.castles[g].troops }), { kind: 'move', from: g, to: to.id });
  }
  const threat = w.threats(), risky = c => threat.some(x => x.to === c);
  if (st.dare > 1 || s.day < (mem.next || 0) || s.armies.some(a => a.f === me && raids(a))) return out;
  let best = null; const own = castlesOf(s, me).length, quiet = (s.day - (mem.fought || 0)) / 360;
  const dare = st.dare - .022 * Math.max(0, own - 5) - Math.min(.16, Math.max(0, quiet - 1) * .08);   // 앞서 있거나 오래 조용했으면 조금 불리해도 친다
  // 유비는 서서에게 와룡의 이야기를 들었으면 양양을 탐낸다. 동맹의 성은 넘보지 않는다
  const dream = me === 'liu' && s.quest && s.quest.step === 'letter' && s.quest.told > 1 ? T.DRAGON_AT : null;
  for (const c of castlesOf(s, me)) {
    if (risky(c) && own < 7) continue;                                            // 적이 노리는 성은 비우지 않는다
    for (const n of preyNear(s, c)) {
      const x = party(s, c, n.id, { keep: st.keep, stay: st.stay }) || party(s, c, n.id, { keep: 1, stay: st.stay }); if (!x || (x.p < dare && !wears(s, c, n.id, x))) continue;
      const v = x.p * (1 + .05 * sizeOf(s, n.id)) + (s.castles[n.id].jailed.some(y => s.officers[y].f === me) ? .15 : 0) + (n.id === dream ? .25 : 0); if (best && v <= best.v) continue;
      // 떠난 뒤 남은 성이 버틸 만한지 본다
      const cs = s.castles[c], was = [cs.officers, cs.troops]; cs.officers = cs.officers.filter(y => !x.officers.includes(y)); cs.troops -= x.troops; const d = danger(s, c).p, open = !readyIn(s, c).length; [cs.officers, cs.troops] = was;
      if (open || d > st.risk + (x.p > .8 ? .1 : 0)) continue;
      best = { v, from: c, to: n.id, ...x };
    }
  }
  if (best && out_(w.march({ from: best.from, to: best.to, officers: best.officers, troops: best.troops }), { kind: 'march', from: best.from, to: best.to, p: best.p })) mem.next = s.day + st.rest;
  // 칠 곳이 없으면 전선 가운데 가장 가망 있는 성으로 장수를 모은다
  if (!best && s.month % 3 === 0) gather(w, st, out);
  return out;
}
// 물러나는 적이 가까우면 쫓는다. 이긴 날에 곧바로 나서야 대개 따라잡는다. 적이 오고 있는 성은 비우지 않는다
export function planHunt(w, style) {
  const s = w.s, me = s.player, st = STYLES[style], out = []; if (!st.hunt || !T.HUNT_PACE || s.phase !== 'flow') return out; const prey = s.armies.filter(a => a.beat && huntable(s, me, a) && !s.armies.some(x => x.f === me && x.prey === a.id)); if (!prey.length) return out;
  const busy = new Set(w.threats().map(x => x.to));
  for (const p of prey) {
    let best = null; for (const c of castlesOf(s, me)) { if (busy.has(c)) continue; const x = packOf(s, me, c, p, { stay: st.stay }); if (!x || x.p < st.hunt || (best && x.p <= best.p) || !w.routeTo({ from: c, prey: p.id }).ok) continue; best = { from: c, ...x }; }
    if (best && w.march({ from: best.from, prey: p.id, officers: best.officers, troops: best.troops }).ok) out.push({ kind: 'hunt', from: best.from, prey: p.id, p: best.p });
  }
  return out;
}
function gather(w, st, out) {
  const s = w.s, me = s.player; let aim = null;
  for (const c of castlesOf(s, me)) for (const n of preyNear(s, c)) { const x = party(s, c, n.id, { keep: 0, stay: 1 }); if (x && (!aim || x.p > aim.p)) aim = { c, p: x.p }; }
  if (!aim || readyIn(s, aim.c).length >= T.PARTY + st.keep) return;
  for (const n of ownNear(s, aim.c)) { const all = readyIn(s, n.id), ids = spare(s, all), more = Math.min(ids.length, roomLeft(s, aim.c), all.length - (isFront(s, n.id) ? st.keep + 1 : 1)), go = ids.slice(0, Math.min(3, Math.max(0, more))); if (go.length && w.move(go, n.id, aim.c, { troops: Math.round(Math.max(0, Math.min(capOf(s, go), s.castles[n.id].troops - 3.5 * unitOf(s, me)))) }).ok) { out.push({ kind: 'move', from: n.id, to: aim.c }); return; } }
}
// 찾아온 사신: 조공을 바치겠다는 이웃은 받아들이고, 동맹은 그 뒤에도 칠 곳이 남을 때만 맺는다. 마지막까지 남은 군주와는 맺지 않는다(그러면 천하통일이 오지 않는다). 지키기만 하는 사람은 누구와도 맺는다
export function answerEnvoy(w, ev, style) {
  const s = w.s, others = Object.keys(s.ai).some(f => f !== ev.f && countOf(s, f) && !tieOf(s, s.player, f));
  return w.answerPlea(style === 'passive' || (others && ev.offer.kind === 'tribute') || others && castlesOf(s, s.player).some(c => preyNear(s, c).some(n => s.castles[n.id].f !== ev.f)));
}
// 포로: 마음이 있으면 등용, 아니면 성향에 따라 석방하거나 가둔다. 공격적인 사람은 원한 있는 적을 베기도 한다.
export function settleCaptives(w, style, note) {
  const s = w.s;
  for (let guard = 0; guard < 60 && s.phase === 'captives'; guard++) {
    const id = s.captives[0], v = w.captiveView(id), by = Object.fromEntries(v.map(x => [x.choice, x])), roll = hash(s.seed, 'fate', id, s.year) % 100;
    let c = 'jail';
    if (!by.recruit.locked && by.recruit.feel.level >= 1) c = 'recruit';
    else if (style === 'aggressive' && !isLord(id) && roll < 25) c = 'execute';
    else if (roll < (style === 'cautious' ? 45 : 30) || by.jail.locked) c = 'release';
    const r = w.decideCaptive(id, c); if (note) note(id, c, r);
    if (!r.ok && c !== 'recruit') throw new Error('autoplay: 포로를 정하지 못했어요 ' + c);
  }
}
export function fightBattle(w, style, ev = w.s.pending) {
  const st = STYLES[style], a = setupOf(w, ev).sides[0].advice, p = st.hand ? w.quickPredict(ev, a, 24).win : 0, edge = p > UNSURE[0] && p < UNSURE[1] ? st.hand[w.difficulty] : st.edge, r = w.applyBattle(ev, w.quickBattle(ev, a, { edge: [edge, 1] })); spend(w); return r;
}

// 한 판을 끝까지 둔다. 돌려주는 값은 시험에서 표로 만든다.
export function playGame(w, style = 'normal', { years = 30, onEvent = null, onYear = null } = {}) {
  const s = w.s, head = STYLES[style].head, mem = {}, r = { style, lord: s.player, seed: s.seed, castles: [], marked: 0, met: 0, recruitTry: 0, warns: 0, hits: 0, recalls: 0, hunts: 0, end: null, years: null, longest: 0 };
  let last = 0;
  for (let guard = 0; guard < 200000; guard++) {
    if (s.phase === 'won' || s.phase === 'lost') { r.end = s.phase; break; }
    if (s.day >= years * 360) { r.end = 'time'; break; }
    if (s.phase === 'january') {
      r.castles.push(Object.fromEntries([s.player, ...Object.keys(s.ai)].map(f => [f, castlesOf(s, f).length]))); if (onYear) onYear(w, r);
      playJanuary(w, style); continue;
    }
    if (s.phase === 'battle') { const ev = s.pending; r.longest = Math.max(r.longest, s.day - last); last = mem.fought = s.day; const o = fightBattle(w, style); if (onEvent) onEvent(w, { t: 'fought', ev, out: o }); continue; }
    if (s.phase === 'captives') { settleCaptives(w, style, (id, c, x) => { if (c === 'recruit') r.recruitTry++; if (onEvent) onEvent(w, { t: 'decided', id, choice: c, ok: x.ok }); }); continue; }
    r.hunts += planHunt(w, style).length;
    if (head) sit(w, mem); else if (s.date % 15 === hash(s.seed, 'plan', s.year, s.month) % 15) planMarch(w, style, mem);                    // 보름에 한 번, 날은 달마다 다르다
    const q = w.quest();                                                           // 융중에 갈 수 있으면 다녀온다
    for (const ev of q && q.can && !w.threats().length ? w.visit().events : w.advance(1)) {
      if (onEvent) onEvent(w, ev);
      if (ev.t === 'plea') { answerEnvoy(w, ev, style); continue; }
      if ((ev.t === 'help' || (ev.t === 'warn' && ev.stage === 'meet')) && s.phase === 'flow' && !head && thinkAgain(w, ev, style)) r.recalls++;
      if (ev.t === 'weary' && s.phase === 'flow' && (answersOf(w, ev)[0] || { p: 1 }).p < .5 && w.recall(ev.army).ok) r.recalls++;
      if (ev.t === 'warn') { r.warns++; if (ev.stage === 'march') r.hits++; if (ev.stage !== 'meet' && s.phase === 'flow' && !head) answerThreat(w, ev, style); }
    }
  }
  r.years = +(s.day / 360).toFixed(2); r.tally = { ...s.tally }; r.own = castlesOf(s, s.player).length; r.men = castlesOf(s, s.player).reduce((n, c) => n + s.castles[c].troops, 0);
  r.officers = rosterOf(s).filter(x => s.officers[x].f === s.player && s.officers[x].state !== 'captive').length;
  r.met = Object.values(s.officers).reduce((n, o) => n + o.marks.filter(m => m.me && m.met !== undefined).length, 0);
  return r;
}
