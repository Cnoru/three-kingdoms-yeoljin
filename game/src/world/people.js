// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 장수: 능력치, 레벨, 충성, 사이(의형제와 동료), 은혜와 원한, 보물, 전투로 넘길 값.
// s는 World의 상태(world.s)다.
import { OFFICERS, OFFICER, SWORN, FRIENDS } from '../data/officers.js';
import { FACTIONS, ITEMS, onWorld } from '../data/world.js';
import { statsAt, menAt, FOOT, STAGES, ULT, LV_MAX, pointsAt, pointsLeft, whyNot, canSpend, autoArts } from '../data/growth.js';
import { skillsOf, stagesOf, troopOf, allArts, leftOf, spendable, autoAll, tomeOf, standing, fits } from '../data/books.js';
import { T, GREAT, ruleOf } from './const.js';
import { clamp } from './rand.js';
import { gwa, yearOf } from './text.js';
import { homeOf } from './small.js';

export { OFFICERS, OFFICER, homeOf };
export const ITEM = Object.fromEntries(ITEMS.map(x => [x.id, x]));
// 세력의 군주. 천하를 바꾸면 함께 바뀐다(아래 onWorld)
export let LORD = {}; let LORDS = new Set(), FANS = {}; const GREATS = new Set(GREAT);
export const isLord = id => LORDS.has(id);
export const isGreat = id => GREATS.has(id);
// 먼 곳의 일이라도 소식으로 전할 만한 사람: 군주, 이름난 장수, 우리가 탐내거나 아끼는 장수
export const renowned = (s, id) => isLord(id) || !!OFFICER[id].famous || s.wish.includes(id) || s.fav[0].includes(id) || s.fav[1].includes(id);
export const nameOf = id => OFFICER[id].name;
// 주인 없는 성(f가 null)을 지키는 쪽은 '성 사람들'이라고 부른다
export const forceOf = f => (FACTIONS[f] ? FACTIONS[f].name : f === null ? '성 사람들' : '떠돌이');

// ── 이 천하에 있는 장수 ──
// 예전 저장에는 나중에 더한 장수가 없다. 장수를 모두 돌아볼 때는 OFFICERS 말고 rosterOf(s)를, 한 사람을 볼 때는 s.officers[id]가 있는지를 먼저 본다.
const BOOK = new WeakMap(), bookOf = s => { let b = BOOK.get(s.officers); if (!b) BOOK.set(s.officers, b = { ids: Object.freeze(Object.keys(s.officers)), fans: {} }); return b; };
export const rosterOf = s => bookOf(s).ids;

// ── 사이 ──
export const swornOf = id => (SWORN.find(g => g.includes(id)) || []).filter(x => x !== id);
// 그가 아끼는 사람(의형제 먼저). s를 넣으면 그 천하에 있는 사람만
export const friendsOf = (id, s = null) => [...new Set([...swornOf(id), ...(FRIENDS[id] || [])])].filter(x => !s || s.officers[x]);
const lookUp = (id, ids) => { const l = [...new Set([...swornOf(id).filter(x => ids.includes(x)), ...ids.filter(x => (FRIENDS[x] || []).includes(id))])]; return l.length ? l : (FRIENDS[id] || []).filter(x => ids.includes(x)); };
onWorld(() => { LORD = Object.fromEntries(Object.entries(FACTIONS).map(([k, v]) => [k, v.lord])); LORDS = new Set(Object.values(LORD)); FANS = Object.fromEntries(OFFICERS.map((o, _, all) => [o.id, lookUp(o.id, all.map(x => x.id))])); });
// 그를 아끼는 사람(의형제 먼저). 그를 베면 원한을 품는 쪽이다. 그를 벗으로 꼽은 사람이 없으면 그가 벗으로 꼽은 사람들이 슬퍼한다. s를 넣으면 그 천하에 있는 사람만
export const fansOf = (id, s = null) => { if (!s) return FANS[id]; const b = bookOf(s); return (b.fans[id] ||= lookUp(id, b.ids)); };
export const isSworn = (a, b) => swornOf(a).includes(b);

// ── 능력 ──
// 이끌 수 있는 병사(o는 장수 기록). 자라는 모든 값은 data/growth.js가 정한다
export const menCap = o => menAt(o.lv);
export const xpNeed = lv => Math.round(T.XP0 + T.XP_LV * lv);
// 병사 n명이 어떻게 나뉘나: 백 명까지는 걷고(foot) 그 위로는 말을 탄다(horse)
export const splitMen = (id, n) => ({ foot: Math.min(n, FOOT), horse: Math.max(0, n - FOOT) });
// 제 군주 밑에서 일하고 있는 장수: 성에 있거나, 부대에 있거나, 사신으로 나가 있다
export const serves = o => !!o && (o.state === 'ok' || o.state === 'march' || o.state === 'envoy');
// 그 세력의 장수가 한 명 앞에 이끄는 병사의 평균. 컴퓨터 군주와 도움말이 성에 남길 병사를 셀 때 자로 쓴다
export function unitOf(s, f) { let n = 0, k = 0; for (const id of rosterOf(s)) { const o = s.officers[id]; if (o.f === f && serves(o)) { n += menAt(o.lv); k++; } } return k ? n / k : menAt(1); }
// 그 장수의 무장기 네 가지. 레벨로 저절로 배우는 무장기는 없다(배운 정도는 o.arts)
export { skillsOf, stagesOf, troopOf };      // 책을 읽은 장수는 칸에 선 무장기가 다를 수 있고, 병부를 쓴 장수는 병사가 다르다(data/books.js)
export const nextSkill = () => null;
// 레벨과 보물까지 더한 능력치
export function statsOf(s, id) {
  const o = s.officers[id], r = { ...statsAt(id, o.lv), hp: 1, skill: 1, speed: 1 };
  for (const k of o.items) {
    const it = ITEM[k];
    r.str += it.str || 0; r.lead += it.lead || 0; r.int += it.int || 0;
    r.hp *= it.hp || 1; r.skill *= it.skill || 1; r.speed *= it.speed || 1;
  }
  if (o.items.length) { r.skill = +r.skill.toFixed(3); r.speed = +r.speed.toFixed(3); r.hp = +r.hp.toFixed(3); }
  return r;
}
// ── 무장기 포인트 ──
// o.arts = [Q, W, E, R] 저마다 0 못 배움, 1 배움, 2 강화. 우리 장수의 포인트는 플레이어가 찍고, 다른 군주의 장수는 레벨이 오를 때 스스로 찍는다
export const artsOf = o => o.arts || (o.arts = [0, 0, 0, 0]);
export const freeArts = o => leftOf(o);
// 다른 세력에서 우리에게 온 장수는 포인트를 모두 돌려받고, 다른 군주에게 간 장수는 스스로 다시 찍는다. 제 군주에게 돌아온 장수는 그대로다
export function dealArts(s, id, f) { const o = s.officers[id]; if (f !== s.player) autoAll(id, o, o.f !== f); else if (o.f !== f || !o.arts) clearArts(o); }
export function clearArts(o) { o.arts = [0, 0, 0, 0]; if (o.book) Object.assign(o.book, { n: 0, on: false }); }
// 찍기, 도로 물리기, 알아서 찍기. key: 'full' 다 찍음, 'level' 레벨이 모자람, 'point' 포인트 없음, 'owner' 우리 장수가 아님
const NO = { full: '이미 강화까지 마침', point: '무장기 포인트 부족', owner: '우리 장수만 배울 수 있음', none: '배운 무장기가 아님', bow: '활이 없어 배울 수 없음' };
export const whyText = (key, arts, i) => (key === 'level' ? `${ULT[arts[i]]}레벨부터 ${arts[i] ? '강화' : '배움'} 가능` : key ? NO[key] : '');
const ours = (s, id) => { const o = s.officers[id]; return !!o && o.f === s.player && o.state !== 'dead'; };
// i는 0~3이 제 무장기, 4가 책의 무장기다. 책의 무장기는 처음 찍는 순간 칸에 서고, 하나도 남지 않게 물리면 내려온다
const hold = (o, id, i) => (i === 4 ? tomeOf(o) && { slot: tomeOf(o).slot, skill: tomeOf(o).skill } : [0, 1, 2, 3].includes(i) && { slot: i, skill: OFFICER[id].skills[i] });
export function learnArt(s, id, i) {
  const no = (key, arts = [0, 0, 0, 0]) => ({ ok: false, why: whyText(key, arts, i), key }), o = s.officers[id], x = ours(s, id) && hold(o, id, i); if (!x) return no('owner');
  artsOf(o); const a = allArts(o), key = i === 4 && !fits(id, o, tomeOf(o)) ? tomeOf(o).need : whyNot(a, i, o.lv); if (key) return no(key, a);
  if (i < 4) o.arts[i]++; else if (++o.book.n === 1) o.book.on = true; return { ok: true, why: '', key: null, id, ...x, stage: allArts(o)[i], points: freeArts(o) };
}
export function forgetArt(s, id, i) {
  const o = s.officers[id], x = ours(s, id) && hold(o, id, i); if (!x) return { ok: false, why: NO.owner, key: 'owner' }; artsOf(o); const a = allArts(o); if (!(a[i] > 0)) return { ok: false, why: NO.none, key: 'none' };
  if (i < 4) o.arts[i]--; else if (!--o.book.n) o.book.on = false; return { ok: true, why: '', key: null, id, ...x, stage: allArts(o)[i], points: freeArts(o) };
}
export function autoLearnArts(s, id) { if (!ours(s, id)) return { ok: false, why: NO.owner, key: 'owner', arts: null }; const o = s.officers[id]; artsOf(o); autoAll(id, o); return { ok: true, why: '', key: null, id, arts: [...o.arts], points: freeArts(o) }; }
// 포인트를 쓸 수 있는 우리 장수. 많이 남은 사람부터
export const spendersOf = s => rosterOf(s).filter(id => ours(s, id) && spendable(id, s.officers[id])).sort((a, b) => freeArts(s.officers[b]) - freeArts(s.officers[a]) || s.officers[b].lv - s.officers[a].lv);
// 화면이 읽는 네 무장기: id, stage 0~2, why 지금 못 찍는 까닭(없으면 null), text 그 까닭의 글, at 다음 단계가 열리는 레벨(R만)
// i 찍을 때 learnArt에 넘기는 번호(책의 무장기는 4). 책의 무장기가 있는 칸은 two: [제 무장기, 책의 무장기]가 같은 꼴로 더 있고, 칸의 값은 그 가운데 선 것(on)의 것이다. lost 지금 책의 무장기를 쓸 수 없는 까닭
export const artsView = (s, id) => {
  const o = s.officers[id], b = tomeOf(o), lit = standing(id, o), a = [...(o.arts || autoArts(id, o.lv)), ...(b ? [o.book.n] : [])];
  const one = (k, i, slot, lost = null) => { const why = lost || whyNot(a, i, o.lv); return { id: k, slot, i, key: 'QWER'[slot], stage: a[i], max: STAGES, why, text: whyText(why, a, i), at: i === 3 && a[3] < STAGES ? ULT[a[3]] : 1 }; };
  return OFFICER[id].skills.map((k, i) => { const own = one(k, i, i); if (!b || b.slot !== i) return own; const lost = fits(id, o, b) ? null : b.need, two = [{ ...own, on: !lit }, { ...one(b.skill, 4, i, lost), on: lit, book: b.id, lost }]; return { ...two[lit ? 1 : 0], two }; });
};

// ── 체력 ──
// 전투를 마친 체력이 그대로 이어지고, 성에 있을 때만 날마다 조금씩 찬다. 장수마다 { k 그날의 체력 0~1, day 그날 }만 적어 두고 지금 값은 날수로 셈한다.
// o.vigor가 없으면 가득 찬 것이다(예전 저장의 장수도 모두 그렇다).
const resting = o => o.state === 'ok' || o.state === 'free';
export function vigorNow(s, id) { const o = s.officers[id], v = o.vigor; return !v ? 1 : resting(o) ? Math.min(1, v.k + Math.max(0, s.day - v.day) * T.VIGOR_DAY) : v.k; }
export function setVigor(s, id, k) { const o = s.officers[id]; if (k >= 1) delete o.vigor; else o.vigor = { k: Math.round(clamp(k, 0, 1) * 1e4) / 1e4, day: s.day }; }
// 지금 체력을 오늘 날짜로 적어 둔다. 성을 나서거나 들어오기 바로 앞(o.state를 바꾸기 전)에 부른다
export const holdVigor = (s, id) => { if (s.officers[id].vigor) setVigor(s, id, vigorNow(s, id)); };
export const fit = (s, id) => vigorNow(s, id) >= T.VIGOR_GO - 1e-9;
// 화면과 도움말이 쓰는 모양. k 0~1, hp와 hpMax 전투에 들고 나갈 체력, ready 치러 나설 수 있는지, days 나설 수 있을 때까지, full 다 찰 때까지 남은 날(길 위에 있으면 닿을 때까지의 날을 더한다)
export function vigorOf(s, id) {
  const o = s.officers[id], k = vigorNow(s, id), off = makeOff(s, id), a = o.state === 'march' ? s.armies.find(x => x.id === o.army) : o.state === 'envoy' ? s.envoys.find(x => x.officer === id) : null, way = a ? Math.max(0, a.day1 - s.day) : 0;
  const till = to => (k >= to - 1e-9 ? 0 : Math.ceil((to - k) / T.VIGOR_DAY - 1e-6) + way), days = till(T.VIGOR_GO);
  return { k, hp: off.hp, hpMax: off.hpMax, ready: !days, days, full: till(1) };
}

// 전투에 넘기는 장수(Off). foes: 상대편에 있는 장수들, foeF: 상대 세력.
// 원한이 있으면 target에 그 장수를 적고 힘을 조금 더한다. 지친 장수는 지금 체력(hp)으로 나선다.
export function makeOff(s, id, foes = [], foeF = null) {
  const b = OFFICER[id], o = s.officers[id], v = statsOf(s, id);
  const g = o.marks.find(m => m.kind === 'grudge' && foes.includes(m.to))
    || (foeF === s.player && o.f !== s.player ? o.marks.find(m => m.kind === 'grudge' && m.me) : null);
  const rage = !!g;
  const hpMax = Math.round((T.HP0 + v.str * T.HP_STR + o.lv * T.HP_LV) * v.hp * (rage ? T.RAGE_HP : 1));
  return {
    id, name: b.name, str: v.str + (rage ? T.RAGE_STR : 0), lead: v.lead, int: v.int, troop: troopOf(id, o), habit: b.habit, lv: o.lv,
    skills: [...skillsOf(id, o)], arts: stagesOf(id, o), ...(o.form && { form: o.form }), ult: false, hp: Math.max(1, Math.round(hpMax * vigorNow(s, id))), hpMax, items: [...o.items], skill: v.skill, speed: v.speed,
    target: g && foes.includes(g.to) ? g.to : null, rage, ...(o.items.includes('manseok') && { weapon: 'bow' }),   // 만석궁을 든 장수는 누구든 활을 쏜다(활이 손에 보이면 쏜다)
  };
}
// 레벨이 from에서 to로 올라 얻은 것: up 능력치마다 오른 수 { str, lead, int, pol }, points 새 무장기 포인트, men 더 이끄는 병사, hp 늘어난 체력, ult R을 배우거나 강화할 수 있게 됨(1, 2, 아니면 0)
export function gainOf(id, from, to) {
  const a = statsAt(id, from), b = statsAt(id, to), up = Object.fromEntries(Object.keys(a).map(k => [k, b[k] - a[k]]));
  return { id, from, to, up, points: pointsAt(to) - pointsAt(from), men: menAt(to) - menAt(from), hp: Math.round((to - from) * T.HP_LV + up.str * T.HP_STR), ult: to >= ULT[1] && from < ULT[1] ? 2 : to >= ULT[0] && from < ULT[0] ? 1 : 0 };
}
// 지금 두는 사람의 난이도
export const levelOf = s => { const d = s.seats[s.seat].difficulty; return d === undefined || d === null ? s.difficulty : d; };
// 경험을 더한다. 레벨이 오르면 gainOf의 값을 돌려준다. 다른 군주의 장수는 난이도에 따라 조금 더디거나 빨리 배우고, 새 포인트를 그 자리에서 쓴다
export function gainXp(s, id, n) {
  const o = s.officers[id], from = o.lv;
  if (o.lv >= LV_MAX) return null;
  o.xp += Math.round(o.f === s.player || o.f === 'free' ? n : n * ruleOf(s, 'FOE_XP')[levelOf(s)]);
  while (o.lv < LV_MAX && o.xp >= xpNeed(o.lv)) { o.xp -= xpNeed(o.lv); o.lv++; }
  if (o.lv >= LV_MAX) o.xp = 0;
  if (o.lv === from) return null;
  if (o.f !== s.player) autoAll(id, o);
  return gainOf(id, from, o.lv);
}

// 이름값 차례: 군주, 천하에 이름난 장수, 그다음은 통솔과 가장 뛰어난 재주. 무리를 부를 때 맨 앞에 세울 사람이다
export function byRank(s, ids) {
  const v = id => { const b = OFFICER[id]; return (isLord(id) ? 1000 : 0) + (isGreat(id) ? 200 : 0) + (b.famous ? 60 : 0) + b.lead * .6 + Math.max(b.str, b.int) * .6 + s.officers[id].lv; };
  return [...ids].sort((a, b) => v(b) - v(a) || (a < b ? -1 : 1));
}

// ── 충성 ──
export function addLoyal(s, id, d) {
  const o = s.officers[id];
  if (isLord(id)) { o.loyal = 100; return; }
  o.loyal = clamp(Math.round(o.loyal + d), 0, 100);
  if (LORD[o.f] && isSworn(id, LORD[o.f])) o.loyal = 100;
}

// 이간계(war.js): 싸우고 돌아간 적장들의 마음이 제 군주에게서 멀어진다. 군주와 그 의형제에게는 통하지 않고, 한 장수에게 한 해에 한 번만 통한다(sown). wit 꾀를 낸 책사의 지력, heat 얼마나 맞붙었나(0~1) → 흔들린 장수
export const swayable = (s, id) => { const o = s.officers[id]; return serves(o) && o.f !== 'free' && !isLord(id) && !isSworn(id, LORD[o.f]) && o.sown !== s.year; };
export function sow(s, ids, wit, heat = 1) {
  const down = Math.round(T.SOW[T.SOW_WIT.filter(w => wit >= w).length] * heat), L = !down ? [] : ids.filter(id => swayable(s, id)); for (const id of L) { s.officers[id].sown = s.year; addLoyal(s, id, -down); } return L;
}

// ── 은혜와 원한 ──
// mark = { kind:'favor'|'grudge', to: 장수, why, year, day, me: 플레이어 쪽을 향한 마음인지, heavy: 동료를 벤 원한 }
export const favorOf = (s, id) => s.officers[id].marks.find(m => m.me && m.kind === 'favor') || null;
export const grudgeOf = (s, id) => s.officers[id].marks.find(m => m.me && m.kind === 'grudge') || null;
export const dropMark = (s, id, mark) => { const o = s.officers[id]; o.marks = o.marks.filter(m => m !== mark); };
// 플레이어를 향한 표시를 하나 붙인다. 한 장수에게 두 개까지만 남는다.
//  - 풀어 준 은혜는 가벼운 원한을 지우고, 동료를 벤 원한은 은혜를 지운다. 동료를 벤 원한은 은혜와 함께 남을 수 있다.
export function addMark(s, id, kind, to, why, day, heavy = false) {
  const o = s.officers[id], year = yearOf(day);
  const old = o.marks.find(m => m.me && m.kind === kind);
  if (old && old.heavy && !heavy) return old;               // 더 무거운 원한을 덮어쓰지 않는다
  o.marks = o.marks.filter(m => m !== old && !(m.me && m.kind !== kind && (kind === 'grudge' ? heavy : !m.heavy)));
  const mark = { kind, to, why, year, day, me: true, heavy };
  o.marks.push(mark);
  while (o.marks.length > 2) { const k = o.marks.findIndex(m => m !== mark && !m.me); o.marks.splice(k < 0 ? 0 : k, 1); }
  return mark;
}
// 얼굴 옆에 붙일 표시. 원한, 은혜, 의형제 차례로 두 개까지.
export function badgesOf(s, id) {
  const o = s.officers[id], r = [];
  for (const kind of ['grudge', 'favor']) for (const m of o.marks) if (m.kind === kind) r.push({ kind, to: m.to, why: m.why, year: m.year });
  const br = swornOf(id).filter(x => s.officers[x] && s.officers[x].state !== 'dead');
  if (br.length) r.push({ kind: 'sworn', to: br[0], all: br, why: `${gwa(br.map(nameOf).join(', '))} 의형제` });
  return r.slice(0, 2);
}
