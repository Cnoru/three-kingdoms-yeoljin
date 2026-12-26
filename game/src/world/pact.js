// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 이웃과의 사이: 친밀도, 동맹, 조공, 신의, 사신. 값은 const.js의 '이웃과의 사이', 알리는 글은 pactlines.js, 군주와 사신이 하는 말은 data/envoys.js(말은 lines-realm.js)에 있다.
// world.s에 적는 것
//   bonds { 'cao|liu': { v 친밀도 0~100, war? 마지막으로 싸운 날, gift? { year, n 그해에 받은 선물 }, back? { year, n 그해에 돌려보낸 장수 }, siege? road? { year, n 그해의 싸움 }, tale? [{ year, month, text }] 우리와 있었던 일 여섯까지 } }   살아 있는 군주의 모든 짝(글자 차례로 앞의 세력이 앞)
//   pacts [{ a, b, from, until 이날까지 서로 치지 않는다, years, pay { by 바치는 세력, share 1월에 들어오는 금의 몫 } | null, end? 그만두겠다고 알린 날, why? 옛 사연, told? asked? over? 이미 알린 일 }]
//   faith { 세력: 신의 0~100 }
//   envoys [{ id, officer, home 떠난 성, seat 찾아가는 성, to 세력, day0, mid 닿는 날, day1 돌아오는 날, gift, offer, called? 불러들였거나(us) 만날 사람이 사라짐(gone) }]   우리 사신만. 다른 군주의 사신은 하루에 오간 것으로 친다. 대답은 돌아오는 날에 정해진다
//   plea { f, who, offer { kind, years, share, gold }, day, foe? } | null   우리 대답을 기다리는 남의 사신.   lastPlea 마지막으로 사신이 온 날
//   mail [사건]   다음 날에 내놓을 일. march()나 1월에 생긴 일은 advance 밖이라 여기에 모아 둔다
// 주인 없는 성(f가 null)과는 아무 사이도 없다. 서로 치지 않는 사이인지는 map.js의 tieOf가 pacts를 보고 답한다.
import { T, VIRTUE } from './const.js';
import { FACTIONS, WORLD, TIES } from '../data/world.js';
import { bond190 } from '../data/world190.js';
import { OFFICER } from '../data/officers.js';
import { RETURN, PLEA, PLEA_YES, PLEA_NO, ANGRY, lordSays, spoken } from '../data/envoys.js';
import { CASTLES, TOWNS, NEXT, castlesOf, countOf, foesNear, daysTo, nearest, pathOf, raids, goalOf, tieOf, isGate } from './map.js';
import { LORD, ITEM, isLord, isSworn, menCap, statsOf, rosterOf, nameOf, addLoyal, holdVigor, serves } from './people.js';
import { clamp, frac, hash, sway } from './rand.js';
import { turnBack } from './march.js';
import { incomeOf } from './january.js';
import { wishes, zeal } from './ai.js';
import { lodge, unseat } from './folk.js';
import * as P from './pactlines.js';
import * as L from './lines.js';

// ── 처음 사이 ──
// 207년 판과 예전 저장의 처음 친밀도. 여기 없는 짝은 50이다. 190년 판의 것은 data/world190.js의 bond190
const BOND207 = { 'cao|liu': 10, 'biao|liu': 75, 'biao|sun': 20, 'cao|sun': 35, 'cao|teng': 30, 'lu|zhang': 15 };
const FAITH190 = { dong: 15, yuan: 30, bai: 30, rong: 75, tao: 80 };
const key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
// 성이 있는 군주들(자료의 차례대로)
export const lords = s => { const seen = new Set(Object.values(s.castles).map(c => c.f)); return Object.keys(FACTIONS).filter(f => seen.has(f)); };
// 판이 열릴 때(그리고 예전 저장을 읽을 때)의 친밀도, 동맹, 신의. castles는 그 판의 성, day는 지금 날, ties는 서로 치지 않기로 한 사이 [{ a, b, why }]. 옛 사이는 두 해짜리 동맹이 된다
export function startPacts(castles, day = 0, ties = TIES) {
  const l = lords({ castles }), bonds = {}, old = WORLD !== 'y190', first = (a, b) => (old ? BOND207[key(a, b)] ?? T.BOND : bond190(a, b));
  l.forEach((a, k) => { for (const b of l.slice(k + 1)) bonds[key(a, b)] = { v: first(a, b) }; });
  return {
    bonds, faith: Object.fromEntries(l.map(f => [f, (!old && FAITH190[f]) || T.FAITH])), envoys: [], plea: null, lastPlea: -9999, mail: [],
    pacts: ties.filter(t => l.includes(t.a) && l.includes(t.b)).map(t => ({ a: t.a, b: t.b, from: day, until: day + 720, years: 2, pay: null, why: t.why })),
  };
}

// ── 친밀도 ──
const pair = (s, a, b) => (s.bonds[key(a, b)] ||= { v: T.BOND });
export const bondOf = (s, a, b) => (a === b ? 100 : (s.bonds[key(a, b)] || { v: T.BOND }).v);
export function bondBy(s, a, b, n) { if (!a || !b || a === b) return; const x = pair(s, a, b); x.v = clamp(Math.round(x.v + n), 0, 100); }
// 한 해에 거듭된 일(선물, 놓아 보낸 장수, 싸움)은 절반씩 덜 친다. at은 'gift' 'back' 'siege' 'road'
const fade = (s, a, b, at) => { const g = (s.bonds[key(a, b)] || {})[at]; return .5 ** (g && g.year === s.year ? g.n : 0); };
const again = (s, a, b, at) => { const x = pair(s, a, b), g = x[at]; x[at] = { year: s.year, n: (g && g.year === s.year ? g.n : 0) + 1 }; };
// 우리와 그 군주 사이에 있었던 일을 적는다
function note(s, f, text) { if (!f || f === s.player || !text) return; const x = pair(s, s.player, f); x.tale = [...(x.tale || []), { year: s.year, month: s.month, text }].slice(-6); }
const other = (s, a, b) => (a === s.player ? b : b === s.player ? a : null);
// 두 세력이 싸웠다: 멀어지고, 오늘부터 한 해 동안 '전쟁 중'이다. siege 성을 두고 싸웠는지, tale은 우리가 끼었을 때 적을 글을 돌려주는 함수
export function fought(s, a, b, siege, tale) { if (!a || !b || a === b) return; const at = siege ? 'siege' : 'road'; bondBy(s, a, b, (siege ? T.BOND_SIEGE : T.BOND_ROAD) * fade(s, a, b, at)); again(s, a, b, at); pair(s, a, b).war = s.day; const f = other(s, a, b); if (f && tale) note(s, f, tale(f)); }
// by가 to의 장수를 베었다(killed), 또는 놓아 보냈다
export function fateOf(s, id, by, to, killed) {
  if (!by || by === to || !countOf(s, to)) return; const f = other(s, by, to), us = by === s.player;
  if (killed) bondBy(s, by, to, T.BOND_KILL); else { bondBy(s, by, to, T.BOND_BACK * fade(s, by, to, 'back')); again(s, by, to, 'back'); }
  if (f) note(s, f, killed ? (us ? P.tale.weKill(id) : P.tale.kill(f, id)) : us ? P.tale.weFree(id) : P.tale.free(f, id));
}

// ── 힘과 형편 ──
// 세력마다의 힘: 장수들이 이끌 수 있는 병사, 지금 있는 병사, 성
export function powers(s) {
  const p = {}, add = (f, n) => { if (f) p[f] = (p[f] || 0) + n; };
  for (const id of rosterOf(s)) { const o = s.officers[id]; if (serves(o)) add(o.f, menCap(o)); }
  for (const c of CASTLES) { const x = s.castles[c.id]; add(x.f, x.troops + (c.gate ? 0 : T.POWER_CASTLE)); } for (const a of s.armies) add(a.f, a.troops);
  return p;
}
// a의 군대가 b의 성을 치러 가고 있는지
const heading = (s, a, b) => s.armies.some(x => x.f === a && raids(x) && s.castles[goalOf(x)].f === b);
const recent = (s, a, b) => { const x = s.bonds[key(a, b)]; return !!x && x.war !== undefined && s.day - x.war < T.WAR_DAYS; };
export const atWar = (s, a, b) => !tieOf(s, a, b) && (recent(s, a, b) || heading(s, a, b) || heading(s, b, a));
const foesOf = (s, f, all = lords(s)) => all.filter(g => g !== f && atWar(s, f, g));
export const pactsOf = (s, f) => s.pacts.filter(p => p.a === f || p.b === f);
const mate = (p, f) => (p.a === f ? p.b : p.a);
// f와 맞닿은 군주들
export const borders = (s, f) => { const out = new Set(); for (const c of castlesOf(s, f)) for (const n of NEXT[c]) { const g = s.castles[n.id].f; if (g && g !== f) out.add(g); } return out; };
// 두 군주 가운데 우리 이웃이 몇인지(0~2). 다른 군주끼리의 소식을 얼마나 크게 알릴지 정한다
const near = (s, a, b) => { const n = borders(s, s.player); return (n.has(a) ? 1 : 0) + (n.has(b) ? 1 : 0); };
// 군주가 있는 성. 군대와 함께 나가 있으면 떠나온 성, 그마저 남의 땅이면 사람이 가장 많은 성
export function seatOf(s, f) {
  const o = s.officers[LORD[f]] || {}, a = o.state === 'march' ? s.armies.find(x => x.id === o.army) : null, at = o.state === 'ok' ? o.at : a ? a.base || a.from : null;
  return at && s.castles[at].f === f && !isGate(at) ? at : castlesOf(s, f).sort((x, y) => (s.castles[y].pop || 0) - (s.castles[x].pop || 0) || (x < y ? -1 : 1))[0] || null;
}

// ── 대답을 저울질하기 ──
// by가 f에게 청할 때 f의 마음. v가 0이 넘으면 받아들인다. parts [[더한 값, 까닭]], never 무엇을 주어도 안 되는 까닭. gift는 함께 보내는 선물이 올려 줄 친밀도, deep은 겉으로 보이지 않는 속셈까지 셈할지
export function leanOf(s, by, f, { kind = 'pact', years = 1, share = 0, gift = 0 } = {}, deep = false, p = powers(s)) {
  const r = Math.max(1, p[f] || 1) / Math.max(1, p[by] || 1), parts = [], add = (n, k) => { if (n) parts.push([n, k]); }, old = tieOf(s, by, f), paid = k => T.YES_PAY[Math.round(k * 10) - 1] || 0;
  add(bondOf(s, by, f) - T.YES, 'bond'); add(gift, 'gift');
  add(r >= 1 ? -T.YES_STRONG * Math.log2(r) : T.YES_WEAK * Math.log2(1 / r), r < 1 ? 'weak' : r >= T.STRONG[1] ? 'far' : 'strong');
  if (share) add(paid(share), 'pay'); else if (old && old.pay && old.pay.by === f) add(-paid(old.pay.share), 'owe');       // 바치던 군주는 이참에 그만두고 싶어 한다
  if (years > 1) add(-T.YES_LONG, 'years'); add(Math.min(T.YES_FAITH_MAX, (s.faith[by] - T.FAITH) * T.YES_FAITH), 'faith'); if (!old && recent(s, by, f)) add(-T.YES_WAR, 'war');
  const his = foesOf(s, f); if (his.length && foesOf(s, by).some(g => his.includes(g))) add(T.YES_FOE, 'foe');
  add(Math.min(2, his.filter(g => g !== by).length) * T.YES_BUSY, 'busy'); if (kind === 'renew' && old) add(T.YES_KEPT, 'kept'); add((T.YES_CALM - zeal(s, f)) * T.YES_ZEAL, 'zeal');
  const A = s.ai[f], plot = t => !!t && !!s.castles[t.to] && s.castles[t.to].f === by; if (deep && A && (plot(A.plan) || plot(A.aim))) add(-T.YES_PLAN, 'plan');
  const crowd = x => pactsOf(s, x).filter(q => q !== old).length >= T.PACTS, top = Object.keys(p).every(g => p[g] <= p[f]);
  const never = heading(s, f, by) ? 'coming' : heading(s, by, f) ? 'going' : crowd(f) ? 'full' : crowd(by) ? 'ours' : share ? null : r > T.YES_NEVER ? 'strong' : top ? 'king' : null;
  return { v: parts.reduce((n, x) => n + x[0], 0), parts, never, r };
}
const moodOf = x => (x.never ? 0 : x.v >= T.MOOD[1] ? 4 : x.v >= T.MOOD[0] ? 3 : x.v > -T.MOOD[0] ? 2 : x.v > -T.MOOD[1] ? 1 : 0);
// 진짜 대답. 그달의 기분이 조금 섞인다 → { ok, why 거절한 까닭(data/envoys.js의 no에 있는 이름), v }
function answerTo(s, by, f, o, p) {
  const x = leanOf(s, by, f, o, true, p); if (x.never) return { ok: false, why: x.never, v: x.v };
  if (x.v + sway(s.seed, 'lean', by, f, s.year, s.month) * T.YES_LUCK >= 0) return { ok: true, why: null, v: x.v };
  const worst = [...x.parts].sort((a, b) => a[0] - b[0])[0][1];      // 가장 크게 꺼리는 까닭. 사이는 가까운데 조금 모자랐을 뿐이면 '아직'이라고 한다
  return { ok: false, why: { strong: 'strong', far: 'strong', faith: 'faith', war: 'war', plan: 'plan' }[worst] || (bondOf(s, by, f) >= T.YES ? 'later' : 'bond'), v: x.v };
}
// 선물이 올려 주는 친밀도. 정치가 높은 사신이 가면 더 오른다
const sizeGift = g => (g.item ? T.GIFTS[T.GIFTS.length - 1][1] : (T.GIFTS.find(x => x[0] === g.gold) || [0, 0])[1]);
const giftUp = (s, by, f, g, pol = 50) => (g && sizeGift(g) ? Math.max(1, Math.round(sizeGift(g) * (.75 + pol / 200) * fade(s, by, f, 'gift'))) : 0);
const worthOf = (s, f, g) => { const n = sizeGift(g) * fade(s, s.player, f, 'gift'); return P.WORTH[n >= 12 ? 2 : n >= 7 ? 1 : 0]; };
// f가 1월에 버는 금 가운데 share만큼
export const dueOf = (s, f, share) => Math.round(share * castlesOf(s, f).reduce((n, c) => n + incomeOf(s, c), 0));

// ── 맺기, 그만두기, 깨기 ──
// 새 동맹이나 연장. pay는 { by, share } | null. 서로의 땅으로 가던 군대는 돌아서고, 노리던 일도 그만둔다 → { pact, back 우리와 얽힌 군대가 돌아섰는지 }
export function join(w, a, b, { years = 1, pay = null } = {}) {
  const s = w.s; let p = tieOf(s, a, b), back = false;
  if (p) { p.until = Math.max(s.day, p.until) + years * 360; p.years = years; p.pay = pay; for (const k of ['end', 'told', 'asked', 'over', 'why']) delete p[k]; return { pact: p, back }; }
  p = { a, b, from: s.day, until: s.day + years * 360, years, pay }; s.pacts.push(p); delete pair(s, a, b).war;
  for (const x of [...s.armies]) if (raids(x) && [[a, b], [b, a]].some(([f, g]) => x.f === f && s.castles[goalOf(x)].f === g)) { turnBack(w, x); if (a === s.player || b === s.player) back = true; }
  for (const [f, g] of [[a, b], [b, a]]) {
    const A = s.ai[f], hit = t => !!t && s.castles[t.to].f === g; if (!A) continue; delete A.turn; if (hit(A.aim)) A.aim = null; if (!hit(A.plan)) continue;
    if (g === s.player) s.mail.push({ t: 'calm', f, from: A.plan.from, to: A.plan.to, text: P.standsDown(f, A.plan.to) }); A.plan = null;
  }
  return { pact: p, back };
}
// by가 그만두겠다고 알린다. 석 달 더 이어진다. 약속을 어긴 것은 아니다
function giveNotice(s, p, by) { p.end = s.day; p.until = Math.min(p.until, s.day + T.PACT_SOON); bondBy(s, p.a, p.b, T.BOND_END); const f = other(s, p.a, p.b); if (f) note(s, f, by === s.player ? P.tale.weQuit() : P.tale.quit(f)); }
const drop = (s, p) => { s.pacts = s.pacts.filter(x => x !== p); };
// 약속을 깬 값: 모든 군주가 멀어지고 신의가 떨어진다. 우리가 깼으면 우리 장수들도 실망한다(절개가 높을수록 크게)
function shame(s, by) {
  for (const f of lords(s)) bondBy(s, by, f, T.BOND_BREAK); s.faith[by] = clamp(s.faith[by] + T.FAITH_BREAK, 0, 100);
  if (by === s.player) for (const id of rosterOf(s)) { const o = s.officers[id]; if (o.f === by && serves(o) && !isLord(id)) addLoyal(s, id, T.HEART_BREAK[VIRTUE[id] >= 5 ? 1 : 0]); }
}
// 동맹인데 치러 나섰다. castle은 노리는 성 → 알린 글(동맹이 아니면 빈 글)
export function breakPact(w, by, to, castle) {
  const s = w.s, me = s.player, p = tieOf(s, by, to); if (!p) return ''; drop(s, p); shame(s, by); const f = other(s, by, to), n = f ? 2 : near(s, by, to);
  if (by === me) for (const x of s.armies) if (x.f === to && raids(x) && s.castles[goalOf(x)].f === by) x.late = true;     // 이미 우리 성으로 오던 군대는 다음 날 편지로 알린다
  const text = L.tieBroken(by, to, by === me); w.tell(by === me ? 'march' : 'war', text, { who: [LORD[by], LORD[to]], big: n > 0, far: !n && s.map !== 'small' }); if (!f) return text;
  const x = voice(s, f); note(s, f, by === me ? P.tale.weBroke() : P.tale.broke(f));
  if (by === me) s.mail.push({ t: 'broke', stop: true, f, by, castle, title: P.brokeTitle(null), text: P.weBroke(f, castle), lines: [{ who: LORD[f], text: lordSays(f, 'hurt', x) }] });
  else { const hero = angry(s); w.emit({ t: 'broke', stop: true, f, by, castle, title: P.brokeTitle(f), text: P.brokeText(f, castle), lines: [{ who: LORD[f], text: lordSays(f, 'broke', x) }, ...(hero ? [{ who: hero, text: spoken(ANGRY, { ...x, who: hero }) }] : [])] }); }
  return text;
}
// 그 소식을 듣고 화를 내는 우리 장수: 군주의 의형제가 먼저, 다음은 무력이 가장 센 사람
function angry(s) { const v = id => (isSworn(id, LORD[s.player]) ? 200 : 0) + OFFICER[id].str; return rosterOf(s).filter(id => { const o = s.officers[id]; return o.f === s.player && o.state === 'ok' && !isLord(id); }).sort((a, b) => v(b) - v(a) || (a < b ? -1 : 1))[0]; }
// 말에 끼워 넣는 이름. 달마다 다른 줄을 고르되 같은 달에는 언제나 같다
function voice(s, f, more = {}) { const me = LORD[s.player]; return { us: OFFICER[me].zi || nameOf(me), me: nameOf(me), him: nameOf(LORD[f]), pick: hash(s.seed, 'say', f, s.year, s.month) % 12, ...more }; }
// 세력이 사라지면 그와 얽힌 것도 모두 사라진다(war.js의 forceFalls)
export function forget(s, f) { s.pacts = s.pacts.filter(p => p.a !== f && p.b !== f); for (const k of Object.keys(s.bonds)) if (k.split('|').includes(f)) delete s.bonds[k]; delete s.faith[f]; if (s.plea && s.plea.f === f) s.plea = null; }

// ── 금과 보물 옮기기 ── 금은 앞에 적은 성부터, 그다음은 금이 많은 성부터 나간다
export const goldOf = (s, f) => castlesOf(s, f).reduce((n, c) => n + s.castles[c].gold, 0);
function take(s, f, n, first = null) { for (const c of castlesOf(s, f).sort((a, b) => (b === first) - (a === first) || s.castles[b].gold - s.castles[a].gold || (a < b ? -1 : 1))) { const k = Math.min(n, s.castles[c].gold); s.castles[c].gold -= k; n -= k; if (!n) return; } }
const give = (s, f, n) => { const c = seatOf(s, f); if (c) s.castles[c].gold += n; };
// 받은 보물은 같은 것을 지니지 않은 사람이 갖는다. 군주가 먼저다
function wear(s, f, item) {
  const free = id => !s.officers[id].items.some(k => ITEM[k].kind === ITEM[item].kind), men = rosterOf(s).filter(id => s.officers[id].f === f && serves(s.officers[id]) && !isLord(id)).sort((a, b) => menCap(s.officers[b]) - menCap(s.officers[a]) || (a < b ? -1 : 1));
  s.officers[[LORD[f], ...men].find(free) || LORD[f]].items.push(item);
}

// ── 사신 보내기 ──
// 우리 성에 있는 장수(손님도). 군주는 몸소 가지 않는다
const idle = s => castlesOf(s, s.player).flatMap(c => [...s.castles[c].officers, ...(s.castles[c].guests || [])].filter(id => s.officers[id].state === 'ok' && !isLord(id)).map(id => ({ id, at: c })));
export function offersOf(w, f) {
  const s = w.s, me = s.player, live = f !== me && countOf(s, f) > 0, p = live ? tieOf(s, me, f) : null, out = s.envoys.find(e => e.to === f);
  const no = s.phase === 'january' ? P.NO.january : s.phase !== 'flow' ? P.NO.phase : !live ? P.NO.gone : out ? P.outAlready(out.officer) : !idle(s).length ? P.NO.none : null;
  const why = { gift: null, pact: p ? P.NO.pact : pactsOf(s, me).length >= T.PACTS ? P.NO.full : null, renew: !p ? P.NO.not : p.end !== undefined ? P.NO.end : p.until - s.day > T.PACT_SOON ? P.NO.soon : null, end: !p ? P.NO.not : p.end !== undefined ? P.NO.end : null };
  return Object.keys(why).map(k => { const y = why[k] || no; return { key: k, ok: !y, why: y }; });
}
export function giftsOf(w, f) {
  const s = w.s, have = goldOf(s, s.player);
  return [...T.GIFTS.map(([gold]) => ({ gold, ok: have >= gold, why: have >= gold ? null : P.NO.gold, worth: worthOf(s, f, { gold }) })), ...s.store.map(item => ({ item, name: ITEM[item].name, ok: true, why: null, worth: worthOf(s, f, { item }) }))];
}
// 예상되는 대답. 까닭은 가장 큰 둘. 어려움에서는 까닭만 말한다
export function weighOf(w, f, { kind = 'pact', years = 1, share = 0, gift = null } = {}) {
  const s = w.s, x = leanOf(s, s.player, f, { kind, years, share, gift: giftUp(s, s.player, f, gift) }), mood = moodOf(x), sign = mood < 3 ? 1 : -1, say = q => (q ? P.why(q[1], q[0] > 0) : '');
  const [first, ...rest] = x.parts.filter(q => Math.abs(q[0]) >= 2 && say(q)).sort((a, b) => (a[0] - b[0]) * sign), next = rest.sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]))[0];
  const reasons = [...new Set([x.never ? P.never(x.never) : '', say(first), say(next)].filter(Boolean))].slice(0, 2), hard = w.difficulty === 2;
  return { mood: hard ? null : mood, word: hard ? '' : P.MOOD[mood], reasons };
}
// 사신으로 갈 수 있는 사람. 말을 잘하고(정치) 가까운 사람이 앞에 온다
export function envoysTo(w, f) {
  const s = w.s, seat = f !== s.player && seatOf(s, f); if (!seat) return [];
  return idle(s).map(({ id, at }) => {
    const far = daysTo(at, seat), all = Math.round(clamp(T.ENVOY[0] + (far - T.ENVOY_NEAR) * T.ENVOY_FAR, ...T.ENVOY)), days = Math.ceil(all / 2), l = s.castles[at].officers;
    return { id, at, days, back: all - days, pol: statsOf(s, id).pol, note: [Math.floor((s.day + all) / 360) > Math.floor(s.day / 360) ? P.JANUARY : '', l.length === 1 && l[0] === id ? P.ALONE : ''].filter(Boolean).join(', ') || null };
  }).sort((a, b) => b.pol - (b.days + b.back) * .4 - a.pol + (a.days + a.back) * .4 || (a.id < b.id ? -1 : 1));
}
const plain = o => (o ? (o.kind === 'end' ? { kind: 'end' } : { kind: o.kind, years: o.years === 2 ? 2 : 1, share: [.1, .2, .3].find(k => Math.abs(k - (o.share || 0)) < .01) || 0 }) : null);
export function sendEnvoyTo(w, { officer, to, gift = null, offer = null } = {}) {
  const s = w.s, no = why => ({ ok: false, why, id: null, days: 0, back: 0 }), o = plain(offer), x = offersOf(w, to).find(q => q.key === (o ? o.kind : 'gift')); if (!x) return no(P.NO.empty); if (!x.ok) return no(x.why);
  if (officer === LORD[s.player]) return no(P.NO.lord); const m = envoysTo(w, to).find(q => q.id === officer); if (!m) return no(P.NO.who);
  const g = (o && o.kind === 'end') || !gift ? null : gift.item ? { item: gift.item } : { gold: gift.gold }; if (!g && !o) return no(P.NO.empty);
  if (g && g.item && !s.store.includes(g.item)) return no(P.NO.item); if (g && !g.item && !T.GIFTS.some(q => q[0] === g.gold)) return no(P.NO.empty); if (g && g.gold && goldOf(s, s.player) < g.gold) return no(P.NO.gold);
  if (g && g.item) s.store = s.store.filter(k => k !== g.item); else if (g) take(s, s.player, g.gold, m.at);
  const u = s.officers[officer], c = s.castles[m.at]; holdVigor(s, officer); unseat(s, officer); if (c.guard) delete c.guard[officer]; u.state = 'envoy'; u.at = null; u.army = null; u.job = null;
  const e = { id: `e${++s.count}`, officer, home: m.at, seat: seatOf(s, to), to, day0: s.day, mid: s.day + m.days, day1: s.day + m.days + m.back, gift: g, offer: o }; s.envoys.push(e);
  w.tell('pact', P.leaves(officer, to, g, m.days + m.back), { who: [officer, LORD[to]], castle: m.at }); return { ok: true, why: null, id: e.id, days: m.days, back: m.back };
}
const going = (s, e) => !e.called && s.day < e.mid;
// 길 위의 사신. path는 지금 걷는 방향의 성들, day0과 day1은 그 길에 든 날과 끝나는 날
export const envoyList = s => s.envoys.map(e => {
  const go = going(s, e), path = pathOf(e.home, e.seat), day0 = go ? e.day0 : e.mid, day1 = go ? e.mid : e.day1;
  return { id: e.id, officer: e.officer, to: e.to, stage: go ? 'go' : 'back', days: Math.max(0, day1 - s.day), gift: e.gift, offer: e.offer, text: P.envoyText(e.officer, e.to, go), path: go ? path : path.reverse(), day0, day1 };
});
// 가던 사신이 돌아선다. 온 만큼 되돌아온다
function turnEnvoy(s, e, how) { const went = Math.max(1, s.day - e.day0); e.mid = s.day - (e.mid - s.day); e.day1 = s.day + went; e.called = how; }
export function recallEnvoyOf(w, id) {
  const s = w.s, e = s.envoys.find(x => x.id === id); if (!e) return { ok: false, why: P.NO.road }; if (!going(s, e)) return { ok: false, why: P.NO.back };
  turnEnvoy(s, e, 'us'); return { ok: true, why: null };
}
// 돌아온 사신이 성에 들어간다. 떠난 성이 넘어갔으면 가장 가까운 우리 성으로 → 들어간 성
function comeHome(w, e) {
  const s = w.s, own = c => s.castles[c].f === s.player && !isGate(c), at = own(e.home) ? e.home : (nearest(e.home, own) || {}).id; s.envoys = s.envoys.filter(x => x !== e);
  if (!at) return null; holdVigor(s, e.officer); lodge(w, [e.officer], at); return at;
}
function travel(w, e) {
  const s = w.s, f = e.to, live = countOf(s, f) > 0; if (!live && going(s, e)) turnEnvoy(s, e, 'gone');
  if (s.day < e.day1) return; const at = comeHome(w, e); if (!at) return; if (live && !e.called) return meets(w, e);
  // 가다가 돌아섰으면 가져간 것이 그대로 돌아온다. 만나고 오는 사이에 그 군주가 사라졌으면 준 것은 준 것이다
  const g = e.called ? e.gift : null; if (g && g.item) s.store.push(g.item); else if (g) s.castles[at].gold += g.gold;
  const text = e.called === 'us' ? P.calledBack(e.officer, g) : P.noLord(e.officer, f, g); w.tell('pact', text, { who: [e.officer], castle: at }); w.emit({ t: 'back', castle: at, officers: [e.officer], text });
}
// 만나고 온 사신이 대답을 전한다. 선물이 먼저 마음을 움직인 뒤에 답을 정한다
function meets(w, e) {
  const s = w.s, me = s.player, f = e.to, o = e.offer, x = voice(s, f), was = bondOf(s, me, f), news = []; let ok = null, title = P.titles.gift(f), at = 'gift', mine = RETURN.gift, tell = '';
  if (e.gift) {
    const up = giftUp(s, me, f, e.gift, statsOf(s, e.officer).pol), much = up >= 12; if (!o) at = ['gift', atWar(s, me, f) ? 'foe' : fade(s, me, f, 'gift') < 1 ? 'more' : much ? 'great' : up >= 7 ? 'good' : 'small']; if (much) mine = RETURN.great;
    bondBy(s, me, f, up); again(s, me, f, 'gift'); if (e.gift.item) wear(s, f, e.gift.item); else give(s, f, e.gift.gold);
    note(s, f, P.tale.gift(e.gift)); tell = P.giftNews(f, e.gift);
  }
  const old = o ? tieOf(s, me, f) : null;
  if (o && o.kind === 'end') {
    title = P.titles.end(f); at = 'end'; mine = RETURN.end; if (old && old.end === undefined) giveNotice(s, old, me);
    tell = old ? P.weQuit(f, old.until) : P.titles.end(f); news.push(old ? P.endsAt(old.until) : P.NO.over);
  } else if (o) {
    const r = answerTo(s, me, f, { ...o, kind: old ? 'renew' : 'pact' }); ok = r.ok;
    if (ok) {
      const { pact, back } = join(w, me, f, { years: o.years, pay: o.share ? { by: me, share: o.share } : old && old.pay && old.pay.by === f ? old.pay : null });
      title = P.titles[old ? 'renewed' : 'yes'](f); at = old ? 'renew' : o.share ? 'paid' : 'yes'; mine = RETURN[at]; tell = old ? P.weRenew(f, pact.until) : P.weJoin(f, pact.until);
      news.push(old ? P.longer(pact.until) : P.signed(pact.until)); if (o.share) news.push(P.payYearly(dueOf(s, me, o.share))); if (back) news.push(P.armyBack); note(s, f, old ? P.tale.renew(o.years) : P.tale.pact(o.years, o.share, true));
    } else {
      const shut = r.why === 'ours'; title = P.titles[shut ? 'shut' : old ? 'tired' : 'no'](f); at = shut ? null : old ? 'stop' : ['no', r.why]; mine = RETURN.no[r.why] || RETURN.no.bond;
      news.push(shut ? P.NO.full : P.refused(!!old)); if (!shut) note(s, f, P.tale.no(f, !!old)); tell = shut ? title : P.saysNo(f, !!old);
    }
  }
  news.push(P.bondNews(was, bondOf(s, me, f)));
  w.tell('pact', tell, { who: [LORD[f], e.officer], big: !!o }); w.emit({ t: 'envoy', stop: true, f, officer: e.officer, ok, gift: e.gift, offer: o, title, lines: [...(at ? [{ who: LORD[f], text: lordSays(f, at, x) }] : []), { who: e.officer, text: spoken(mine, { ...x, who: e.officer }) }], news });
}

// ── 우리에게 온 사신 ──
const askVoice = (s, q) => voice(s, q.f, { foe: q.foe ? nameOf(LORD[q.foe]) : '', pick: (hash(s.seed, 'plea', q.f) + Math.floor(q.day / 360)) % 12 });      // 해마다 다음 줄로 넘어간다. 해마다 찾아오는 이웃이 두 해 잇달아 같은 말을 하지 않는다
export function pleaOf(w) {
  const s = w.s, q = s.plea; if (!q) return null; const { f, offer: o } = q, u = s.officers[q.who], who = u && u.f === f && serves(u) ? q.who : LORD[f], x = { ...askVoice(s, q), who };
  const lines = [{ who, text: spoken(o.kind === 'pact' && q.foe ? PLEA.foe : PLEA[o.kind], x) }, ...(o.gold ? [{ who, text: spoken(PLEA.gold, x) }] : [])];
  return { t: 'plea', stop: true, f, who, offer: { ...o }, title: P.pleaTitle(f, o.kind), lines, yes: P.pleaYes(o, dueOf(s, f, o.share || 0)), no: P.pleaNo(f, o) };
}
export function answerPleaOf(w, yes) {
  const s = w.s, q = s.plea, me = s.player; if (!q) return { ok: false, lines: [], news: [P.NO.plea] };
  const { f, offer: o } = q, ev = pleaOf(w), was = bondOf(s, me, f), old = tieOf(s, me, f), full = yes && !old && pactsOf(s, me).length >= T.PACTS, news = []; s.plea = null;
  if (full) news.push(P.NO.full);
  else if (!yes) { bondBy(s, me, f, T.BOND_NO); note(s, f, P.tale.sent(f)); }
  else {
    const { pact, back } = join(w, me, f, { years: o.years, pay: o.share ? { by: f, share: o.share } : null }), n = Math.min(o.gold || 0, goldOf(s, f)); news.push(old ? P.longer(pact.until) : P.signed(pact.until));
    if (n) { take(s, f, n, seatOf(s, f)); give(s, me, n); news.push(P.gotGold(n)); } if (back) news.push(P.armyBack);
    note(s, f, old ? P.tale.renew(o.years) : P.tale.pact(o.years, o.share, false)); w.tell('pact', old ? P.weRenew(f, pact.until) : P.weJoin(f, pact.until), { who: [LORD[f], ev.who], big: true });
  }
  if (bondOf(s, me, f) !== was) news.push(P.bondNews(was, bondOf(s, me, f))); return { ok: !full, lines: [{ who: ev.who, text: spoken(yes && !full ? PLEA_YES : PLEA_NO, { ...askVoice(s, q), who: ev.who }) }], news };
}
// 우리에게 사신을 보낸다. 그 군주의 사람 가운데 정치가 가장 높은 이가 온다
function ask(w, f, offer, foe = null) {
  const s = w.s, who = rosterOf(s).filter(id => s.officers[id].f === f && s.officers[id].state === 'ok' && !isLord(id)).sort((a, b) => OFFICER[b].pol - OFFICER[a].pol || (a < b ? -1 : 1))[0] || LORD[f];
  s.plea = { f, who, offer, day: s.day, ...(foe ? { foe } : {}) }; s.lastPlea = s.day; const ev = pleaOf(w); w.tell('pact', ev.title, { who: [who, LORD[f]], big: true }); w.emit(ev);
}

// ── 날마다 ──
export function pactDay(w) {
  const s = w.s, me = s.player; for (const ev of s.mail.splice(0)) w.emit(ev);
  for (const p of [...s.pacts]) if (s.day > p.until) { if (!p.over) runsOut(w, p); drop(s, p); }        // 1월 1일에 끝난 약속은 그다음 날 알린다
  for (const e of [...s.envoys]) travel(w, e);
  for (const p of [...s.pacts]) {
    const left = p.until - s.day, f = other(s, p.a, p.b), on = p.end === undefined;
    if (on && !p.asked && left <= (f ? T.PACT_SOON : T.PACT_ASK)) { p.asked = true; if (longerOf(w, p)) { p.told = true; continue; } }      // 늘리자는 사신이 오면 석 달 남았다는 편지는 따로 오지 않는다
    if (f && on && !p.told && left <= T.PACT_SOON && left > 0) { p.told = true; const q = offersOf(w, f).find(x => x.key === 'renew'); w.emit({ t: 'term', stop: true, f, left: 'three', until: p.until, title: P.threeTitle(f), text: P.threeText(p.until, s.day, q.ok), lines: [{ who: LORD[f], text: lordSays(f, 'three', voice(s, f)) }], renew: { ok: q.ok, why: q.why } }); }
    if (left <= 0 && !p.over) runsOut(w, p);
  }
  if (s.plea) {
    const { f, offer, day } = s.plea, late = s.day - day >= T.PLEA_WAIT;
    if (late) { s.plea = null; bondBy(s, me, f, T.BOND_NO); note(s, f, P.tale.sent(f)); w.tell('pact', P.pleaLeft(f), { who: [LORD[f]] }); } else if ((offer.kind === 'renew') !== !!tieOf(s, me, f)) s.plea = null;
  }
  if (s.date === 11) for (const f of Object.keys(s.ai)) if (s.month === 2 + hash(s.seed, 'seek', f, s.year) % 10 && countOf(s, f)) seek(w, f);
}
// 약속한 마지막 날. 끝까지 지켰으면 서로 가까워진다
function runsOut(w, p) {
  const s = w.s, f = other(s, p.a, p.b), full = p.end === undefined; p.over = true; if (full) bondBy(s, p.a, p.b, T.BOND_KEPT);
  if (!f) { w.tell('pact', P.parted(p.a, p.b), { who: [LORD[p.a], LORD[p.b]], far: !near(s, p.a, p.b) }); return; }
  note(s, f, P.tale.over()); w.tell('pact', P.dayTitle(f), { who: [LORD[f]], big: true }); w.emit({ t: 'term', stop: true, f, left: 'day', until: p.until, title: P.dayTitle(f), text: P.dayText(full), lines: [{ who: LORD[f], text: lordSays(f, 'over', voice(s, f)) }], renew: { ok: false, why: P.NO.over } });
}
// 끝나 가는 동맹을 늘릴지. 컴퓨터 군주끼리는 그 자리에서 정하고, 우리와의 동맹이면 사신을 보내온다. 우리가 바치던 동맹은 우리가 청해야 한다 → 늘렸거나 사신을 보냈는지
function longerOf(w, p) {
  const s = w.s, me = s.player, f = other(s, p.a, p.b), years = 1 + hash(s.seed, 'years', p.a, p.b, s.year) % 2, share = p.pay ? p.pay.share : 0;
  if (f) { if (!s.plea && !s.envoys.some(e => e.to === f && e.offer) && !(p.pay && p.pay.by === me) && leanOf(s, me, f, { kind: 'renew', years }, true).v >= T.SEEK_LONGER) { ask(w, f, { kind: 'renew', years, share, gold: 0 }); return true; } return false; }
  const by = p.pay ? p.pay.by : p.a, to = mate(p, by), wish = leanOf(s, to, by, { kind: 'renew', years }, true); if (wish.v < T.SEEK || (wish.never && !share) || !answerTo(s, by, to, { kind: 'renew', years, share }).ok) return false;
  join(w, p.a, p.b, { years, pay: p.pay }); w.tell('pact', P.renewedOf(p.a, p.b, years), { who: [LORD[p.a], LORD[p.b]], far: !near(s, p.a, p.b) }); return true;
}
// 해마다 한 번 제 달에, 맞닿은 군주 가운데 손잡고 싶은 이를 찾는다: 칠 만한 이웃이 아니라 막기 버거운 이웃이다(ai.js의 wishes). 아직 그의 마음이 모자라면 선물로 사이를 다진다
function seek(w, f) {
  const s = w.s, me = s.player; if (pactsOf(s, f).length >= T.PACTS) return; const p = powers(s), years = 1 + hash(s.seed, 'years', f, s.year) % 2, want = wishes(w, f); let best = null;
  const l = [...borders(s, f)].filter(g => !tieOf(s, f, g) && pactsOf(s, g).length < T.PACTS && !heading(s, f, g) && !heading(s, g, f));
  if (l.includes(me) && !s.plea && s.day - s.lastPlea >= T.PLEA_GAP && !s.envoys.some(e => e.to === f && e.offer)) {
    const r = (p[me] || 1) / (p[f] || 1), wish = leanOf(s, me, f, { years }, true, p), foes = foesOf(s, me), foe = foesOf(s, f).filter(g => foes.includes(g)).sort((a, b) => p[b] - p[a])[0];
    if (r >= T.STRONG[1] && bondOf(s, me, f) >= T.SEEK_PAY && frac(s.seed, 'tribute', f, s.year) < T.SEEK_PAY_P) return ask(w, f, { kind: 'tribute', years: 2, share: r >= 2 * T.STRONG[1] ? .2 : .1, gold: 0 });
    if (!wish.never && want[me] >= T.PEACE_MIN) return ask(w, f, { kind: 'pact', years, share: 0, gold: r > T.STRONG[0] && goldOf(s, f) >= 600 ? 200 : 0 }, foe);
  }
  if (s.map === 'small') return;          // 군주가 셋뿐인 예전 판에서는 저희끼리 손잡지 않는다. 그러면 싸울 사람이 우리뿐이다
  for (const g of l) {
    if (g === me) continue; const wish = leanOf(s, g, f, { years }, true, p); if ((wish.never && wish.never !== 'strong') || !(want[g] >= T.PEACE_MIN)) continue;
    for (const share of p[g] > p[f] ? [0, .1, .2] : [0]) { const r = answerTo(s, f, g, { years, share }, p); if (!r.ok) continue; const v = want[g] - share * T.PEACE_PAY; if (!best || v > best.v) best = { g, share, v }; break; }
  }
  if (!best) return present(w, f, l, p, want); join(w, f, best.g, { years, pay: best.share ? { by: f, share: best.share } : null }); const k = near(s, f, best.g);
  w.tell('pact', P.joined(f, best.g, best.share, k), { who: [LORD[f], LORD[best.g]], big: k === 2, far: !k });
}

// 컴퓨터 군주의 선물: 서로 조금만 더 가까우면 손잡을 이웃 가운데 가장 가망 있는 이에게. 치려고 마음먹은 이웃에게는 보내지 않는다. 우리에게는 사신처럼 드물게 온다
function present(w, f, l, p, want) {
  const s = w.s, me = s.player, A = s.ai[f], hit = (t, g) => !!t && s.castles[t.to].f === g, gold = goldOf(s, f) >= T.GIVE[1] ? 300 : goldOf(s, f) >= T.GIVE[0] ? 100 : 0; if (!gold) return;
  const v = g => { const a = leanOf(s, g, f, {}, true, p), b = leanOf(s, f, g, {}, true, p); return a.never || b.never === 'full' ? -99 : Math.min(a.v, b.v); };
  const g = l.filter(x => !hit(A.aim, x) && !hit(A.plan, x) && (x !== me || (!s.plea && s.day - s.lastPlea >= T.PLEA_GAP))).map(x => [x, v(x)]).filter(x => x[1] >= -T.SEEK_GIFT && want[x[0]] >= T.PEACE_MIN).map(x => [x[0], want[x[0]]]).sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1))[0]; if (!g) return;
  const to = g[0], pol = Math.max(...rosterOf(s).filter(id => s.officers[id].f === f && s.officers[id].state === 'ok').map(id => OFFICER[id].pol), 50); bondBy(s, f, to, giftUp(s, f, to, { gold }, pol)); again(s, f, to, 'gift'); take(s, f, gold); give(s, to, gold); if (to !== me) return;
  s.lastPlea = s.day; const text = P.theyGive(f, gold); note(s, f, P.tale.given(f, gold)); w.tell('pact', text, { who: [LORD[f]], big: true }); w.emit({ t: 'gift', f, gold, text });
}

// ── 해마다 ──
// 1월 1일, 금이 들어온 바로 뒤: 조공이 오가고, 친밀도가 제자리로 조금씩 돌아가고, 약속을 지키는 군주의 신의가 오른다 → 1월 화면에 쓸 우리 소식 [글]
export function pactYear(w) {
  const s = w.s, me = s.player, out = [], all = lords(s);
  for (const p of [...s.pacts]) if (p.pay) {
    const by = p.pay.by, to = mate(p, by), gold = dueOf(s, by, p.pay.share), f = other(s, by, to), us = by === me;
    if (goldOf(s, by) >= gold) { take(s, by, gold); give(s, to, gold); if (f) { const text = us ? P.wePay(f, gold) : P.theyPay(f, gold); out.push(text); note(s, f, us ? P.tale.wePay(gold) : P.tale.theyPay(f, gold)); w.tell('pact', text, { who: [LORD[f]] }); } continue; }
    drop(s, p); s.faith[by] = clamp(s.faith[by] + T.FAITH_OWE, 0, 100); bondBy(s, by, to, T.BOND_OWE); if (!f) { w.tell('pact', P.parted(by, to), { who: [LORD[by], LORD[to]], far: !near(s, by, to) }); continue; }
    const text = P.owedText(f, gold, us); out.push(text); note(s, f, us ? P.tale.weOwe() : P.tale.owe(f)); w.tell('pact', text, { who: [LORD[f]], big: true });
    s.mail.push({ t: 'broke', stop: true, f, by, castle: null, title: P.owedTitle(us ? null : f), text, lines: [{ who: LORD[f], text: lordSays(f, us ? 'owe' : 'poor', voice(s, f)) }] });
  }
  for (const f of all) if (pactsOf(s, f).length) s.faith[f] = Math.min(100, s.faith[f] + T.FAITH_KEEP);
  // 같은 적과 싸우면 가까워지고, 천하의 셋에 하나를 넘게 가진 군주가 있으면 나머지가 서로 다가선다
  const foes = Object.fromEntries(all.map(f => [f, foesOf(s, f, all)])), big = all.find(f => countOf(s, f) > TOWNS.length * T.BIG_SHARE);
  all.forEach((a, k) => { for (const b of all.slice(k + 1)) {
    const x = pair(s, a, b), off = x.v - T.BOND, step = Math.round(T.BOND_DRIFT[0] + Math.abs(off) * T.BOND_DRIFT[1]); x.v = off > 0 ? Math.max(T.BOND, x.v - step) : Math.min(T.BOND, x.v + step);
    bondBy(s, a, b, (foes[a].some(g => foes[b].includes(g)) ? T.BOND_FOE : 0) + (big && a !== big && b !== big ? T.BOND_BIG : 0));
  } });
  return out;
}
// 1월에 컴퓨터 군주가 약속을 거둘지 정한다(ai.js의 aiJanuary). 좁은 땅에서 벗들에게 둘러싸여 두 해 넘게 새 성을 얻지 못하면, 믿을 만한 군주는 미리 알리고 그만두고, 약속을 가볍게 여기는 군주는 그해에 벗을 칠 수 있다(저보다 훨씬 약한 벗이 있어도 그렇다)
export function tireOf(w, f) {
  const s = w.s, l = pactsOf(s, f).filter(p => p.end === undefined); if (!l.length) return; const mine = castlesOf(s, f), sly = s.faith[f] < T.SLY, p = sly ? powers(s) : {};
  const shut = mine.length <= T.CORNER && mine.every(c => s.day - (s.castles[c].since || 0) >= T.TIE_DAYS && !foesNear(s, c).length), prey = sly && l.some(x => (p[mate(x, f)] || 0) * T.STRONG[0] < p[f]);
  if (!(shut || prey) || frac(s.seed, 'turn', f, s.year) >= T.TIE_TURN) return; if (sly) { s.ai[f].turn = s.year; return; }
  const q = l.sort((x, y) => countOf(s, mate(x, f)) - countOf(s, mate(y, f)))[0], g = mate(q, f), us = g === s.player, k = us ? 2 : near(s, f, g); giveNotice(s, q, f);
  w.tell('pact', us ? P.quitTitle(f) : P.quits(f, g), { who: [LORD[f], LORD[g]], big: k === 2, far: !k });
  if (us) s.mail.push({ t: 'term', stop: true, f, left: 'three', until: q.until, title: P.quitTitle(f), text: P.quitText(q.until, s.day), lines: [{ who: LORD[f], text: lordSays(f, 'quit', voice(s, f)) }], renew: { ok: false, why: P.NO.end } });
}

// ── 화면이 읽는 값 ──
const strongOf = r => P.STRONG[r >= T.STRONG[1] ? 4 : r >= T.STRONG[0] ? 3 : r > 1 / T.STRONG[0] ? 2 : r > 1 / T.STRONG[1] ? 1 : 0];
export const faithOf = (s, f = s.player) => { const v = Math.round(s.faith[f] ?? T.FAITH); return { v, word: P.faithWord(v) }; };
function rowOf(s, f, p, next) {
  const me = s.player, us = f === me, F = FACTIONS[f], q = us ? null : tieOf(s, me, f), k = us ? 'calm' : q ? 'pact' : atWar(s, me, f) ? 'war' : 'calm', v = bondOf(s, me, f), e = us ? null : s.envoys.find(x => x.to === f), pay = q && q.pay, by = pay && pay.by === me, gold = pay ? dueOf(s, pay.by, pay.share) : 0;
  return {
    f, lord: F.lord, name: nameOf(F.lord), force: F.name, seat: seatOf(s, f), castles: countOf(s, f), near: next.has(f), us, strong: us ? P.STRONG[2] : strongOf((p[f] || 0) / Math.max(1, p[me] || 1)),
    state: { k, text: us ? '' : P.stateText(k, q && q.until), until: q ? q.until : null, soon: !!q && q.until - s.day <= T.PACT_SOON, ending: q && q.end !== undefined ? q.until : null },
    bond: { v, word: P.bondWord(v) }, pay: pay ? { by: by ? 'us' : 'them', share: pay.share, gold, text: P.payText(by, f, gold) } : null, envoy: e ? { officer: e.officer, stage: going(s, e) ? 'go' : 'back', days: Math.max(0, (going(s, e) ? e.mid : e.day1) - s.day) } : null,
  };
}
// 우리, 이웃(센 군주부터), 나머지(성이 많은 군주부터)
export function lordsOf(w) {
  const s = w.s, p = powers(s), next = borders(s, s.player), v = x => p[x.f] || 0;
  return lords(s).map(f => rowOf(s, f, p, next)).sort((a, b) => b.us - a.us || b.near - a.near || (a.near ? v(b) - v(a) : b.castles - a.castles || v(b) - v(a)) || (a.f < b.f ? -1 : 1));
}
export function lordOf(w, f) {
  const s = w.s, me = s.player; if (!FACTIONS[f] || !countOf(s, f)) return null; const x = rowOf(s, f, powers(s), borders(s, me)), v = x.bond.v, word = v < 15 ? 'foe' : v < 35 ? 'cold' : v < 60 ? 'plain' : v < 80 ? 'warm' : 'close';
  const at = x.pay ? (x.pay.by === 'us' ? 'payee' : 'payer') : x.state.k === 'pact' ? (word === 'close' ? word : 'pact') : x.state.k === 'war' ? 'war' : word;
  return { ...x, faith: faithOf(s, f), friends: pactsOf(s, f).map(p => mate(p, f)), foes: foesOf(s, f), tale: ((s.bonds[key(me, f)] || {}).tale || []).map(t => ({ ...t })), says: x.us ? '' : lordSays(f, ['says', at], voice(s, f)) };
}
