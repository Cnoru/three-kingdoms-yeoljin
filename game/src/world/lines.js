// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 대륙에서 나오는 모든 글. 개조식으로 짧게 쓰고(~함, ~음, ~임, 이름씨), 문장 사이에만 마침표를 찍는다(맨 끝에는 찍지 않는다). 조사는 text.js가 맞춘다. 장수가 하는 말은 voices.js에 있다.
import { T } from './const.js';
import { CASTLE, ROADS, goalOf, dayEnd } from './map.js';
import { WORLD } from '../data/world.js';
import { nameOf as n, forceOf, homeOf, LORD, ITEM, isLord, isSworn } from './people.js';
import { KIN } from '../data/lines.js';
import { refusal, consent, farewell } from './voices.js';
import { eun, i, eul, gwa, ro, num, men, gold, cnt, names, when } from './text.js';

const c = id => CASTLE[id].name, place = id => (CASTLE[id].gate ? '관문' : '성'), list = (ids, max) => names(ids.map(n), max), day1 = (s, d) => when(d, s.day);
// 적의 병사는 어림으로 말한다(약 450명). 지도와 출진 창이 쓰는 ui/worldparts.js의 about과 같은 셈
export const about = k => { const r = k >= 1000 ? 100 : k >= 200 ? 50 : 10; return `약 ${men(Math.max(r, Math.round(k / r) * r))}`; };

// ── 사이를 부르는 말 ── 식구 사이는 data/lines.js의 KIN에 있다
export const relation = (who, to) => (isSworn(who, to) ? '의형제' : (KIN[who] || {})[to] || (LORD[homeOf(who)] === to ? '주군' : '가까운 동료'));

// ── 군사를 움직일 때 ──
export const noOfficer = id => `${c(id)}에 떠날 장수 없음`;
export const notHere = (id, at) => `${eun(n(id))} 지금 ${c(at)}에 없음`;
export const notOurs = id => `${eun(c(id))} 우리 ${i(place(id))} 아님`;
// 부대를 부르는 말: '관우', '관우와 장비', '관우 외 네 명'. 지도와 편지, 전투가 그렇듯 군주가 있어도 이끄는 장수(맨 앞)를 앞세운다
const band = ids => (ids.length < 3 ? list(ids) : `${n(ids[0])} 외 ${cnt(ids.length - 1, '명')}`);
export const weMarch = (s, a) => (a.meet
  ? `${i(band(a.officers))} 병사 ${eul(men(a.troops))} 이끌고 ${c(a.to)}에서 오는 적을 막으러 나감`
  : `${i(band(a.officers))} 병사 ${eul(men(a.troops))} 이끌고 ${ro(c(goalOf(a)))} 출진함. ${day1(s, dayEnd(a))} 도착`);
export const weMove = (s, a) => `${i(band(a.officers))} ${a.troops ? `병사 ${eul(men(a.troops))} 데리고 ` : ''}${ro(c(goalOf(a)))} 떠남. ${day1(s, dayEnd(a))} 도착`;
export const weTurn = (s, a) => `${i(band(a.officers))} ${ro(c(goalOf(a)))} 방향을 바꿈. ${day1(s, dayEnd(a))} 도착`;
// 여러 성을 지나던 군대가 도중에 멈춤: 가려던 성(goal)이나 그 앞의 성이 남의 땅이 됐다
export const halted = (s, a, goal) => `${s.castles[goal].f === a.f ? `${ro(c(goal))} 가는 길이 막혀` : `${i(c(goal))} ${forceOf(s.castles[goal].f)}의 ${i(place(goal))} 되어`} ${i(band(a.officers))} ${c(a.to)}에 머무름`;
// 빈 관문을 지나던 군대가 갈 곳을 잃고 돌아섬
export const noWay = (s, a, goal) => (s.castles[goal].f === a.f ? `${ro(c(goal))} 가는 길이 막혀 군대를 돌림` : `${i(c(goal))} ${forceOf(s.castles[goal].f)}의 ${i(place(goal))} 되어 군대를 돌림`);
// 추격(hunt.js). lead는 쫓기는 쪽의 대장이다
export const weHunt = (s, a, p, day) => `${i(band(a.officers))} 병사 ${eul(men(a.troops))} 이끌고 물러나는 ${n(p.officers[0])}의 군대를 쫓음. ${day1(s, day)} 따라잡을 듯함`;
export const warnHunt = (s, a, p, day) => `${i(n(a.officers[0]))} 이끄는 ${forceOf(a.f)} ${i(about(a.troops))} 물러나는 ${n(p.officers[0])}의 군대를 쫓아옴. ${day1(s, day)} 따라잡힐 듯함`;
export const lostPrey = (s, a, lead) => `${lead ? `${n(lead)}의 군대를` : '적을'} 놓침. ${i(band(a.officers))} ${ro(c(goalOf(a)))} 돌아옴`;
export const arrived = (s, a) => `${i(band(a.officers))} ${c(a.to)}에 도착함`;
export const cameBack = (s, a) => `${i(band(a.officers))} ${ro(c(a.to))} 돌아옴`;

// ── 관문(gates.js) ──
export const gateLeft = id => `${c(id)}에 지키는 장수가 없음. 누구나 지날 수 있음`;
export const gateHeld = (s, id, a) => (a.f === s.player ? `${i(band(a.officers))} ${ro(c(id))} 들어섬. 이제 적은 이 관문을 얻어야 지나갈 수 있음` : `${i(forceOf(a.f))} ${c(id)}에 군사를 두고 길목을 막음`);

// ── 사는 사람과 머물 자리(folk.js) ──
export const SIZES = ['작은 성', '중간 성', '큰 성'], sizeGain = k => `장수 ${T.ROOM[k]}명까지 머묾`;
export const grown = (id, k) => `${i(c(id))} ${i(SIZES[k])} 됨. ${sizeGain(k)}`;
// 사람의 수: 214,300 → '21만 4천', 3,240 → '3천 2백'
export function folk(n) { const big = n >= 9950, k = Math.round(n / (big ? 1e3 : 100)), hi = Math.floor(k / 10), lo = k % 10; return hi ? `${num(hi)}${big ? '만' : '천'}${lo ? ` ${lo}${big ? '천' : '백'}` : ''}` : num(Math.round(n / 10) * 10); }
const folks = n => (n < 950 ? men(Math.round(n / 10) * 10) : `${folk(n)} 명`);
export const folkWhy = k => ({ farm: '농사가 좋아 사람이 모임', poor: '농사가 서툴러 더디게 모임', front: '적과 맞닿아 떠나는 사람이 있음', hurt: '싸움을 겪어 떠나는 사람이 있음', quiet: '싸움이 없어 살기 좋음' })[k];
export const goesOn = (s, id, a) => `${c(id)}에 빈자리가 없어 ${i(band(a.officers))} ${ro(c(goalOf(a)))} 감. ${day1(s, dayEnd(a))} 도착`;
export const asGuest = (id, ids) => `${c(id)}에 빈자리가 없어 ${i(list(ids))} 손님으로 머묾. 자리가 나면 일을 맡길 수 있음`;
export const seated = (id, ids) => `${c(id)}에 자리가 나서 ${i(list(ids))} 들어감`;
export const fewSeats = (id, k, to) => `${c(id)}에 ${k ? `남은 자리는 ${cnt(k, '명')}뿐. 나머지는` : '빈자리 없음. 도착하면'} ${to ? `${ro(c(to.id))} 감` : '손님으로 머묾'}`;

// ── 지친 장수 ── 체력이 60%가 안 되면 치러 나설 수 없다
export const tired = (id, days) => `${eun(n(id))} 지쳐 있음. ${num(days)}일 더 쉬면 출진 가능`;
export const wearyOnRoad = id => `${i(n(id))} 지쳐 있어 성을 치러 갈 수 없음`;
export const allTired = (at, ids, x) => (ids.length > 1 ? `${c(at)}의 장수가 모두 지쳐 있음. ${num(x.days)}일 뒤 ${n(x.id)}부터 출진 가능` : tired(x.id, x.days));
// 성을 지키는 장수들이 지쳐 있을 때. ids 지친 장수, all 그 성의 장수 수, days 그 가운데 첫 장수가 다시 나설 수 있을 때까지
// 남은 날은 어림으로 말한다. 날마다 숫자만 줄어드는 말이 되지 않게
const rest = d => (d < 8 ? '며칠' : d < 13 ? '열흘쯤' : d < 22 ? '보름쯤' : d < 40 ? '한 달쯤' : '한 달 넘게');
export const wearyCastle = (at, ids, all, days) => `지금 ${c(at)}의 ${ids.length === 1 ? eun(n(ids[0])) : all > ids.length ? `장수 ${i(cnt(ids.length, '명'))}` : `장수들이 모두`} 지쳐 있음. 적이 오면 막기 어려움. ${rest(days)} 쉬면 다시 출진 가능`;

// ── 전투 ──
export const placeOf = ev => (ev.kind === 'field' ? ROADS[ev.road].name : ev.kind === 'jail' ? `${c(ev.castle)} 옥` : c(ev.castle));
export const battleName = ev => (ev.kind === 'field' ? `${ROADS[ev.road].name} ${ev.hunt === undefined ? '싸움' : '추격'}` : ev.attacker === 0 ? `${c(ev.castle)} 공격` : `${c(ev.castle)} 방어`);
// 주인 없는 성: 장수 없이 성 사람 n명이 지킨다
export const townHolds = n => `장수 없이 성 사람 ${i(about(n))} 지킴`;
export function battleOpens(s, ev) {
  const arm = k => s.armies.find(x => x.id === ev.armies[k]), foe = forceOf(ev.fs[1]);
  if (ev.hunt === 0) return `${ROADS[ev.road].name}에서 물러나던 ${n(arm(1).officers[0])}의 군대를 따라잡음`;
  if (ev.hunt === 1) return `${i(n(arm(1).officers[0]))} 이끄는 ${i(foe)} ${ROADS[ev.road].name}에서 물러나던 ${n(arm(0).officers[0])}의 군대를 따라잡음`;
  if (ev.kind === 'field') return `${ROADS[ev.road].name}에서 ${i(n(arm(1).officers[0]))} 이끄는 ${gwa(foe)} 마주침`;
  if (ev.attacker === 0) return `${n(arm(0).officers[0])}의 군대가 ${c(ev.castle)}에 닿음. ${ev.fs[1] ? `${foe} 장수 ${i(cnt(s.castles[ev.castle].officers.length - ev.refuse.length, '명'))} ${eul(place(ev.castle))} 지킴` : townHolds(s.castles[ev.castle].troops)}`;
  return `${i(n(arm(1).officers[0]))} 이끄는 ${i(foe)} ${c(ev.castle)}에 들이닥침`;
}
export const favorTurns = (s, id, m) => `${i(n(id))} ${n(m.to)}에게 입은 은혜를 떠올리고 군대를 돌림. 이제 빚은 갚았다고 함`;
export const favorOpens = (s, id, m, castle) => `${i(n(id))} ${n(m.to)}에게 입은 은혜를 갚겠다며 ${c(castle)}의 문을 열어 줌`;
export const favorRefuses = (s, id, m) => `${i(n(id))} ${n(m.to)}에게 입은 은혜를 떠올려 이번 싸움에 나서지 않음`;
// 이긴 싸움은 실제로 나서서 앞장선 우리 장수(hero)의 이름을 부른다
// spent 길에서 이긴 군대의 장수가 모두 지쳤을 때(적이면 더 나아가지 못하고 돌아간다)
// back 진 우리 부대에서 돌아오는 것: { men 병사, heads 장수, whole 아무도 잃지 않음 }. 병사를 모두 잃었는데 '남은 병사들'이라고 하지 않는다
const homeward = b => (b?.whole ? '군대는 그대로 돌아오는 중' : !b || b.men > 0 ? '남은 병사들은 돌아오는 중' : b.heads > 1 ? '장수들만 돌아오는 중' : b.heads ? '장수만 돌아오는 중' : '아무도 돌아오지 못함');
export function outcome(s, ev, win, hero = null, spent = false, back = null) {
  const foe = forceOf(ev.fs[1]), at = placeOf(ev), led = hero ? `${i(n(hero))} 앞장서 ` : '', none = !!back && !back.heads;
  if (ev.hunt === 0) return win === 0 ? `${at}에서 ${led}달아나던 ${eul(foe)} 꺾음` : win === 1 ? `${at}에서 달아나던 ${foe}에게 도리어 패배. ${homeward(back)}` : `${at}에서 승부를 내지 못함. ${eun(foe)} 그대로 물러남`;
  if (ev.hunt === 1) return win === 0 ? `${at}에서 ${led}쫓아온 ${eul(foe)} 꺾음. 군대는 그대로 돌아오는 중` : win === 1 ? `${at}에서 쫓아온 ${foe}에게 패배. ${homeward(back)}` : `${at}에서 쫓아온 ${eul(foe)} 떼어 냄. ${homeward(back)}`;
  if (ev.kind === 'field') {
    const a = s.armies.find(x => x.id === ev.armies[0]), meet = a && a.meet;
    return win === 0 ? `${at}에서 ${led}${eul(foe)} 꺾음${!a ? '' : meet ? `. ${eun(c(a.from))} 무사함` : spent ? `. ${ro(c(goalOf(a)))} 나아가지만 장수들이 모두 지침` : `. ${ro(c(goalOf(a)))} 계속 나아감`}` : win === 1 ? `${at}에서 ${foe}에게 패배. ${spent ? `적도 모두 지쳐서 군대를 돌림${meet ? `. ${eun(c(a.from))} 무사함` : ''}` : none ? homeward(back) : meet ? `${ro(place(a.from))} 물러나 다시 막아야 함` : homeward(back)}` : `${at}에서 승부를 내지 못함. 양쪽 모두 물러남`;
  }
  if (ev.attacker === 0) return win === 0 ? `${led}${eul(at)} 지키던 ${eul(foe)} 꺾음` : win === 1 ? `${eul(at)} 빼앗지 못함. ${homeward(back)}` : `${eul(at)} 두고 승부를 내지 못함. 아직 ${ev.fs[1] ? `${foe}의` : '주인 없는'} ${place(ev.castle)}`;
  return win === 0 ? `${led}${eul(at)} 지켜 냄. ${i(foe)} 물러감` : win === 1 ? `${eul(at)} ${foe}에게 빼앗김` : `${at}에서 승부를 내지 못하고 적이 물러감. ${eun(place(ev.castle))} 무사함`;
}
export const routed = (k, mine) => (mine ? `물러나는 길에 병사 ${eul(men(k))} 더 잃음` : `물러나던 적병 ${eul(men(k))} 더 쓰러뜨림`);
export function castleFell(s, ev, got) {      // 우리가 얻은 성. 잃은 성은 outcome이 말한다
  // 싸우지 않은 예비병은 우리 쪽에 들어온다
  const m = got.men > 0 ? `예비병 ${men(got.men)}` : '', g = got.gold >= 10 ? gold(got.gold) : '';
  return `${eul(c(ev.castle))} 차지함${m || g ? `. ${eul(m && g ? `${gwa(m)} 금 ${g}` : m || `금 ${g}`)} 얻음` : ''}`;
}
export const waited = id => `${eun(n(id))} 달아나지 않고 성에 남아 우리를 기다림`;
export const waitedTitle = () => '우리를 기다린 장수';
// tip: 권하는 말도 붙일지(쉬움에서만). 사실은 어느 난이도에서나 말한다
export const waitedStory = (id, tip = false) => `${eun(n(id))} 은혜를 갚으려고 싸우지 않고, 홀로 남아 우리를 기다렸음.${tip ? ' 등용을 권하면 따를 것임' : ''}`;
// 이간계에 마음이 흔들린 장수들. foe 적장들, ours 적의 이간계에 흔들린 우리 장수들, back 우리 이간계가 되돌아와 흔들린 우리 장수들. 얼마나 떨어졌는지는 말하지 않는다
export const swayed = (ids, how, f) => `${how === 'foe' ? '이간계가 통해' : how === 'back' ? '되돌아온 이간계에' : `${forceOf(f)}의 이간계에`} ${list(ids, 3)}의 마음이 흔들림`;
export const caught = ids => `${eul(list(ids, 4))} 사로잡음`;
export const lordEscapes = id => `${eun(n(id))} 말을 갈아타고 달아남`;
export const ourLordEscapes = id => `${eun(n(id))} 가까스로 적진을 빠져나옴`;
// 레벨이 올라 좋아진 것. u는 people.js의 gainOf
const STAT = { str: '무력', lead: '통솔', int: '지력', pol: '정치' };
export const better = u => [...Object.keys(STAT).filter(k => u.up[k] > 0).map(k => `${STAT[k]} +${u.up[k]}`), `병사 +${u.men}`, ...(u.points ? [`무장기 포인트 +${u.points}`] : [])].join(', ');
export const levelUp = u => `${n(u.id)} 레벨 ${u.to} 달성. ${better(u)}`;
export function newMark(s, m) {
  if (m.kind === 'favor') return `${i(n(m.id))} ${n(m.to)}의 은혜를 마음에 새김`;
  const mk = s.officers[m.id].marks.find(x => x.me && x.kind === 'grudge');
  return mk && !mk.heavy && /설욕|벼르/.test(mk.why) ? `${i(n(m.id))} ${n(m.to)}에게 갚아 줄 날을 벼름` : `${i(n(m.id))} ${n(m.to)}에게 원한을 품음`;
}
export const freed = (id, castle) => `${c(castle)} 옥에 갇혀 있던 ${eul(n(id))} 구해 냄`;
// quit: 다가오는 군대를 보고 스스로 비우고 떠난 성(ai.js의 quit)
export function tookEmpty(s, id, f, old, quit = false) {
  if (f === s.player) return quit ? `${i(forceOf(old))} 비우고 물러난 ${eul(c(id))} 싸우지 않고 얻음` : `지키는 장수가 없어서 ${eul(c(id))} 싸우지 않고 얻음`;
  if (old === s.player) return `지키는 장수가 없던 ${eul(c(id))} ${forceOf(f)}에게 빼앗김`;
  return quit ? `${i(forceOf(old))} 비우고 물러난 ${eul(c(id))} ${i(forceOf(f))} 차지함` : `${i(forceOf(f))} 비어 있던 ${eul(c(id))} 차지함`;
}
// 은혜를 갚으려는 장수(who)가 문을 열어 얻었을 때
export const tookOpened = (id, who) => `${i(n(who))} 문을 열어 준 덕분에 ${eul(c(id))} 싸우지 않고 얻음`;
export function tookLeft(s, id, f, old) {
  return f === s.player ? `${i(forceOf(old))} ${eul(c(id))} 버리고 달아남. 이제 우리 성` : `${i(forceOf(old))} ${eul(c(id))} 버리고 달아남. ${i(forceOf(f))} 차지함`;
}
export const forceFalls = (s, f) => `${i(forceOf(f))} 무너짐. 남은 장수들은 뿔뿔이 흩어짐`;
export const CAUGHT = '따라잡혀서 싸우지 않고는 물러날 수 없음';
export const weLeave = (s, ev) => (ev.kind === 'field' ? '싸우지 않고 군대를 돌림' : `${eul(c(ev.castle))} 치지 않고 군대를 돌림`);
export const gaveUp = (s, ev) => `${eul(c(ev.castle))} 내주고 물러남`;
// 동맹(pact.js). 치려 할 때 물을 말은 세 줄이고 첫 줄이 제목이 된다
export const tieWarn = f => ({ f, text: `${gwa(n(LORD[f]))} 동맹 중. 치면 그 자리에서 약속이 깨짐`, confirm: [`${gwa(n(LORD[f]))}의 동맹이 그 자리에서 깨짐`, '모든 군주와 친밀도가 낮아지고 신의가 크게 떨어짐', '우리 장수들의 마음도 멀어짐. 의로운 장수일수록 더함'] });
export const tieBroken = (by, to, ours) => (ours ? `우리가 ${gwa(n(LORD[to]))} 맺은 동맹을 깸. 이제 ${forceOf(to)}도 우리를 적으로 여김` : `${i(n(LORD[by]))} ${gwa(n(LORD[to]))} 맺은 동맹을 깨고 군대를 일으킴. 이제 두 군주는 적이 됨`);
export const tieFirst = (f, at) => `${i(forceOf(f))} ${eul(c(at))} 먼저 차지함. 동맹이라 군대를 돌림`;
export const shutWay = (at, goal) => `이제 ${eul(c(at))} 지나갈 수 없음. ${ro(c(goal))} 가던 군대를 돌림`;
export const lost = s => `마지막 성까지 잃음. ${n(LORD[s.player])}의 꿈은 여기서 멈춤`;
export const won = s => `천하의 모든 성에 우리 깃발이 오름. ${i(n(LORD[s.player]))} 천하를 통일함!`;

// 컴퓨터 군주끼리의 소식
export function aiSiege(s, ev, win) {
  const a = forceOf(ev.fs[ev.attacker]), d = forceOf(ev.fs[1 - ev.attacker]), at = c(ev.castle);
  return win === ev.attacker ? (ev.fs[1 - ev.attacker] ? `${i(a)} ${d}의 ${eul(at)} 빼앗음` : `${i(a)} 주인 없던 ${eul(at)} 차지함`) : `${i(d)} ${at}에서 ${eul(a)} 막아 냄`;
}
export function aiField(s, ev, win) {
  const [a, b] = ev.fs.map(forceOf), at = ROADS[ev.road].name;
  return win < 0 ? `${at}에서 ${gwa(a)} ${i(b)} 승부를 내지 못함` : `${at}에서 ${i(win ? b : a)} ${eul(win ? a : b)} 꺾음`;
}

// ── 포로 ──
export const feelLord = id => `${eun(n(id))} 남을 섬길 사람이 아님`;
const FEEL = ['눈길도 주지 않음', '아직 마음을 열지 않음', '망설이는 눈치임', '마음이 흔들리고 있음', '마음이 이미 우리 쪽으로 기울었음'];
function reason(s, id, h, good) {
  const o = s.officers[id], lord = LORD[o.f];
  if (good) switch (h.up) {
    case 'loyal': return `${n(lord)}에게서 마음이 멀어졌다고 함`;
    case 'favor': return '지난날의 은혜를 잊지 않음';
    case 'stay': return '우리와 싸우지 않고 남아서 기다림';
    case 'friend': return '아끼는 사람이 우리 편에 있어서 마음을 놓은 듯함';
    case 'war': return '우리 기세를 눈여겨보고 있음';
    case 'home': return '돌아갈 곳이 없어짐';
    case 'time': return '옥에서 보낸 세월에 지침';
    case 'soft': return '거듭 찾아간 정성에 마음이 움직임';
  } else switch (h.down) {
    case 'loyal': return `${n(lord)}에게 바치는 충성이 굳건함`;
    case 'grudge': return '우리에게 품은 원한이 깊음';
    case 'sworn': return `의형제 ${eul(n(lord))} 저버릴 리 없음`;
    case 'lord': return `${gwa(n(lord))} 맺은 의리를 무겁게 여김`;
    case 'war': return '우리를 아직 미덥지 않게 봄';
  }
  return '';
}
export const feel = (s, id, level, h) => [FEEL[level], reason(s, id, h, level >= 3)].filter(Boolean).join('. ');
export const lordNever = () => '군주는 남을 섬기지 않음';
export const refusedYear = () => '올해는 이미 거절함. 다음 1월에 다시 설득 가능';
export const jailOnlyJanuary = () => '옥에 가둔 장수는 1월마다 설득 가능';
const things = (s, id) => s.officers[id].items.map(k => ITEM[k].name);
export const gainRecruit = (s, id) => `바로 우리 장수가 됨${things(s, id).length ? `. ${names(things(s, id))}도 함께 얻음` : ''}`;
export const costRecruit = () => '처음에는 충성이 낮음';
export function gainRelease(s, id, home) {
  const g = s.officers[id].marks.find(m => m.me && m.kind === 'grudge');
  if (isLord(id) && !home) return '원한을 품을 사람 없음';
  if (g) return g.heavy ? '은혜는 남지만 동료를 잃은 원한은 사라지지 않음' : '은혜를 느끼고, 품고 있던 원한도 풀림';
  return home ? '은혜를 잊지 않음. 언젠가 한 번은 길을 비켜 줌' : '은혜를 잊지 않음';
}
export const costRelease = (s, id, home) => (home ? `${ro(forceOf(s.officers[id].f))} 돌아가서 곧 다시 적으로 만남` : isLord(id) ? '세상을 등지고 멀리 떠남' : '어디로 갈지는 아무도 모름');
export const gainJail = (s, id) => (isLord(id) ? `${c(s.officers[id].at)} 옥에 가둠. 다시는 군대를 일으키지 못함` : `${c(s.officers[id].at)} 옥에 가둠. 적이 쓰지 못하고, 1월마다 설득 가능`);
export const costJail = (s, id, r) => (r ? `두 해가 지나면 ${i(n(r.id))} 원한을 품음` : '원한을 품을 사람 없음');
export const alreadyJailed = at => `이미 ${c(at)} 옥에 있음`;
export const gainExecute = (s, id) => `다시는 적으로 나오지 않음${things(s, id).length ? `. ${eul(names(things(s, id)))} 얻음` : ''}`;
const hate = r => `${i(list(r.map(x => x.id)))} 원한을 품음`, hurt = (sad, too) => `우리 편 ${list(sad)}의 마음${too ? '도' : '이'} 크게 상함`;
export const costExecute = (s, id, r, sad) => (r.length ? hate(r) + (sad.length ? `. ${hurt(sad, true)}` : '') : sad.length ? `원한을 품을 사람은 없지만 ${hurt(sad, false)}` : '원한을 품을 사람 없음');
export function confirmExecute(s, id, r, sad) {
  const l = [`${n(id)}의 목숨을 거둠. 한번 베면 되돌릴 수 없음`];
  if (s.fav[0].includes(id) || s.fav[1].includes(id)) l.push('내가 아끼는 장수임');
  if (s.wish.includes(id)) l.push('점찍어 둔 장수임');
  if (r.length) l.push(hate(r)); if (sad.length) l.push(hurt(sad));
  return l;
}
export function refuses(s, id, h, first = false) {
  const g = s.officers[id].marks.find(m => m.me && m.kind === 'grudge');
  return `${i(n(id))} 고개를 저음. ${refusal(s, id, h.down === 'grudge' && g && g.heavy ? 'heavy' : h.down || 'none', first)}`;
}
export const joins = (s, id, h) => `${i(n(id))} 우리 장수가 됨. ${consent(s, id, h.up || 'none')}`;
export function released(s, id, home) {
  const g = s.officers[id].marks.find(m => m.me && m.kind === 'grudge'), last = farewell(s, id, home, !!(g && g.heavy));
  return isLord(id) && !home ? `${eul(n(id))} 놓아줌. 세상을 등지고 멀리 떠남. ${last}` : `${eul(n(id))} 풀어 줌. ${last}`;
}
export const jailed = (id, at) => `${eul(n(id))} ${c(at)} 옥에 가둠`;
export const executed = (s, id) => `${eul(n(id))} 벰. 이제 다시 볼 수 없음`;

// 표시에 적는 까닭. 해는 표시에 따로 적힌다.
export const whyFreed = (by, place) => (/옥$/.test(place || '') ? `${place}에 갇혀 있을 때 ${i(n(by))} 풀어 줌` : `${place ? `${place}에서 ` : ''}잡혔을 때 ${i(n(by))} 놓아줌`);
export const whySwornFreed = (who, id, by) => `${relation(who, id)} ${eul(n(id))} ${i(n(by))} 살려 보내 줌`;
export const whyKilled = (who, id, by) => `${relation(who, id)} ${eul(n(id))} ${i(n(by))} 벰`;
export const whyJailed = (who, id) => `${relation(who, id)} ${eul(n(id))} 두 해 넘게 옥에 가둬 둠`;
export const whyBeaten = by => `${n(by)}에게 두 번이나 져서 갚아 줄 날을 벼르는 중`;

export const aiKills = (s, id, f, hater) => `${i(forceOf(f))} ${eul(n(id))} 벰. ${n(hater)}의 원한 때문이라고 함`;
export const aiRecruits = (id, f) => `${i(n(id))} ${forceOf(f)}의 장수가 됨`;
export const aiFrees = (id, f, dear) => (dear ? `${i(n(LORD[f]))} ${eul(n(id))} 귀하게 대접하고 돌려보냄` : `${i(forceOf(f))} ${eul(n(id))} 풀어 줌`);
export const aiJails = (id, f, castle) => `${i(n(id))} 사로잡혀 ${c(castle)} 옥에 갇힘. ${eul(c(castle))} 빼앗으면 구할 수 있음`;
export const aiTurns = (id, f) => `옥에 갇혀 있던 ${i(n(id))} 끝내 ${ro(forceOf(f))} 넘어감`;
export const lordGone = id => `${eun(n(id))} 어디론가 자취를 감춤`;
export const jailGrudge = (s, who, id) => `${eul(n(id))} 옥에 오래 가둬 둔 탓에 ${i(n(who))} 원한을 품음`;
export const escapes = (id, from, to) => `${i(n(id))} ${c(from)} 옥을 빠져나와 ${to ? ro(c(to)) : '우리에게'} 돌아옴`;
export const persuaded = (s, by, id) => `${n(by)}의 설득에 ${i(n(id))} 마음을 돌림. 이제 우리 장수`;
export const notPersuaded = (s, by, id, f) => `${i(n(by))} 옥에 있는 ${eul(n(id))} 찾아감. ${f.text.startsWith(n(id)) ? '' : `${eun(n(id))} `}${f.text}`;

// ── 1월 ──
// 식구를 찾아온 사람(190년 판). word는 '아버지'처럼 그 사람을 부르는 말
export const kinJoins = (id, to, word) => `${i(n(id))} ${word} ${eul(n(to))} 찾아와 우리 장수가 됨`;
export const kinHeard = (id, to, word, f) => `${i(n(id))} ${word} ${eul(n(to))} 찾아가 ${forceOf(f)}의 장수가 되었다는 소문`;
export const newYear = (s, income, moved) => `${s.year}년 새해. 수입으로 ${i(gold(income))} 들어옴${moved ? '. 남는 금은 전선으로 보냄' : ''}`;
export const estFarm = (g, year, come) => `올해 ${eul(gold(g))} 얻음${year ? `. 내년부터 해마다 ${i(gold(year))} 더 들어옴` : ''}${come ? `. 사람 ${folks(come)}쯤 모임` : ''}`;
// loose: 금이 모자라 덜 모으는 때. 설득과 수색을 먼저 하느라 금이 조금 달라지므로 어림으로 말한다
// away 병사로 데려가서 고을에서 줄어드는 사람
export const estRecruit = (k, cost, away, loose = false) => { const r = x => Math.max(10, Math.round(x / 10) * 10); return `${loose ? `병사 약 ${eul(men(r(k)))} 모음. 약 ${i(gold(r(cost)))} 듦` : `병사 ${eul(men(k))} 모음. ${i(gold(cost))} 듦`}. 사는 사람 ${loose ? '약 ' : ''}${i(folks(away))} 줄어듦`; };
export const noGold = () => '금이 모자람';
export const fullMen = () => '성에 병사가 가득함';
export const noFolk = () => '병사로 데려올 사람이 없음';
export const estTrain = xp => `경험을 ${num(xp)}점 쌓음`;
export const estSearch = r => (r === 'man' ? '숨은 인재를 찾을 수도 있음' : r === 'item' ? '보물을 찾을 수도 있음' : r === 'near' ? '이웃 고을에서 숨은 인재를 찾을 수도 있음' : '금을 조금 구해 옴');
export const estWall = k => (k ? `성벽이 ${num(k)}점 더 단단해짐` : '성벽이 더할 나위 없이 튼튼함');
export const estPersuade = (id, gift) => `${n(id)}의 마음을 돌려 봄${gift ? '. 선물로 100냥을 씀' : ''}`;
export const noCaptive = () => '옥에 설득할 장수 없음';
export const sameCaptive = id => `${eun(n(id))} 다른 장수가 설득하기로 함`;
// known: 그 성에서 보았다는, 우리가 이미 아는 떠돌이들
export const rumorText = (r, known = []) => (known.length ? `이 성에서 ${eul(list(known))} 봤다는 사람이 있음` : r === 'man' ? '재주를 숨기고 사는 사람이 있다는 소문' : r === 'item' ? '귀한 보물이 숨어 있다는 소문' : r === 'near' ? '이웃 고을에 재주를 숨기고 사는 사람이 있다는 소문' : '');
export const seenAt = (id, castle, advise = false) => `${c(castle)}에서 ${eul(n(id))} 봤다는 사람이 있음${advise ? '. 1월에 수색을 맡기면 만날 수 있음' : ''}`;
// 전투 준비에서 권하는 밑그림의 까닭(battle/plan.js의 STYLES마다)
export const PLAN_WHY = { deep: '길목이 좁아 깊게 서야 뒤가 계속 받쳐 줌', bows: '막아 주는 줄이 앞에 있어야 궁병이 마음 놓고 쏨', wings: '병사가 많아 양쪽을 앞세워 에워쌀 수 있음', base: '어느 땅에서나 무난함' };
export const crowded = () => '성은 적은데 장수가 많아 봉급이 모자람. 성을 더 얻지 못하면 모두의 마음이 조금씩 식음';
// 여럿이면 한 줄로 묶어 말한다(ids는 이름난 순서)
export const mayLeave = (ids, winter = false, tip = false) => `${list(ids)}의 마음이 떠나고 있음. ${winter ? '이대로면 1월에' : '이대로 1월을 보내면'} 떠날 수 있음${tip ? '. 보물을 내리면 붙잡을 수 있음' : ''}`;
export const left = id => `${i(n(id))} 끝내 우리 곁을 떠남`;
export const leftFoe = (ids, f) => `${i(list(ids))} ${eul(forceOf(f))} 떠나 떠도는 중이라고 함`;
export const didRecruit = (at, ids, k, away) => `${c(at)}에서 ${i(list(ids))} 병사 ${eul(men(k))} 모음. 사는 사람 ${i(folks(away))} 줄어듦`;
export const noRecruit = (at, ids, poor) => (poor ? `${c(at)}에는 금이 모자라서 병사를 모으지 못함` : `${c(at)}에는 병사가 가득해서 더 모으지 않음`);
export const didFarm = (at, ids, g, year, come) => `${c(at)}에서 ${i(list(ids))} 농사를 돌봐 ${eul(gold(g))} 얻음${year > 0 ? `. 내년부터 해마다 ${i(gold(year))} 더 들어옴` : ''}${come ? `. 사람 ${i(folks(come))} 새로 모임` : ''}`;
export const didWall = (at, ids, was, now) => (now > was ? `${c(at)}에서 ${i(list(ids))} 성벽을 ${num(now - was)}점 더 단단하게 고침` : `${c(at)}의 성벽은 더 손볼 데가 없음`);
export function didTrain(at, ids, ups) {
  const pt = ups.filter(u => u.points), rise = (l, who = '') => l.length && `${who}${l.slice(0, 4).map(u => `${n(u.id)} 레벨 ${u.to}`).join(', ')} 달성${l.length > 4 ? `, 그 밖에 ${cnt(l.length - 4, '명')}도 레벨 상승` : ''}`;
  return [`${c(at)}에서 ${i(list(ids))} 무예를 닦음`, rise(ups.filter(u => ids.includes(u.id))), rise(ups.filter(u => !ids.includes(u.id)), '곁에서 보고 배운 '), pt.length && `${i(list(pt.map(u => u.id)))} 무장기 포인트를 얻음`].filter(Boolean).join('. ');
}
// 207년이면 이미 세상을 떠난 줄로 다들 아는 장수
const GHOST = new Set(['lvbu', 'dianwei', 'gaoshun', 'chengong', 'diaochan']), ghost = id => WORLD === 'wide' && GHOST.has(id);
export const foundMan = (at, by, id, known) => `${i(n(by))} ${c(at)}에서 ${known ? '떠돌던' : ghost(id) ? '죽은 줄 알았던' : '숨어 살던'} ${eul(n(id))} 찾아냄. 이제 우리 장수`;
export const metMan = (at, by, id, known = true) => (!known && ghost(id) ? `${i(n(by))} ${c(at)}에서 죽은 줄 알았던 ${eul(n(id))} 만남. 살아 있었지만 아직 함께하려 하지 않음` : `${i(n(by))} ${c(at)}에서 ${eul(n(id))} 만났지만 아직 함께하려 하지 않음`);
export const foundItem = (at, by, it, tip) => `${i(n(by))} ${c(at)}에서 보물 ${eul(it.name)} 찾음${tip ? '. 어울리는 장수에게 내릴 수 있음' : ''}`;
export const foundGold = (at, by, g, more, known = []) => `${i(n(by))} ${eul(c(at))} 둘러보고 ${eul(gold(g))} 구해 옴${more === 'man' ? `. ${known.length ? eun(list(known)) : '소문의 인재는'} 아직 못 찾음` : more === 'near' ? '. 이웃 고을의 인재는 아직 못 만남' : more ? '. 소문의 보물은 아직 못 찾음' : ''}`;

// ── 적의 움직임과 소문 ──
export const aimRumor = (s, f, aim) => (s.castles[aim.to].f === s.player ? `${i(forceOf(f))} 올해 ${eul(c(aim.to))} 노린다는 소문` : s.castles[aim.to].f === null ? `${i(forceOf(f))} 올해 주인 없는 ${eul(c(aim.to))} 얻으려 한다는 소문` : `${i(forceOf(f))} 올해는 ${gwa(forceOf(s.castles[aim.to].f))} 싸우는 데 힘을 쏟는다는 소문`);
export const weakRumor = (s, id) => { const k = s.castles[id].officers.length; return k ? `${eul(c(id))} 지키는 장수가 ${cnt(k, '명')}뿐이라는 소문` : `${eul(c(id))} 지키는 장수가 한 명도 없다는 소문`; };
export const foeHelps = (s, f, from, to, ids) => `${c(from)}에서 ${i(list(ids))} ${eul(c(to))} 도우러 떠남`;
export const foeQuits = (s, f, at, to) => `${i(forceOf(f))} ${eul(c(at))} 비우고 ${ro(c(to))} 물러남`;
export const foeSorties = (s, f, at, road) => `${i(forceOf(f))} ${c(at)}에서 나와 ${eul(ROADS[road].name)} 막아섬. 길에서 먼저 싸우게 됨`;
export const warnMuster = (s, f, from, to) => `${i(forceOf(f))} ${c(from)}에 군대를 모으는 중. ${eul(c(to))} 노리는 듯함`;
export const warnMarch = (s, a) => `${i(n(a.officers[0]))} 이끄는 ${forceOf(a.f)} ${i(about(a.troops))} ${ro(c(goalOf(a)))} 떠남. ${day1(s, dayEnd(a))} 도착`;
// 이미 오고 있던 적: 우리가 방금 얻은 성으로 오던 군대, 싸우지 않기로 한 사이를 깬 때에 우리 성으로 오던 군대
export const warnComing = (s, a) => `${i(n(a.officers[0]))} 이끄는 ${forceOf(a.f)} ${i(about(a.troops))} ${ro(c(goalOf(a)))} 오는 중. ${day1(s, dayEnd(a))} 도착`;
// 길에서 이겼지만 장수들이 모두 지친 우리 군대. p는 이대로 성을 칠 때 이길 가망(권하는 말은 쉬움에서만. 아니면 null)
export const allWeary = (a, p = null) => `${i(list(a.officers))} 길에서 싸우느라 ${a.officers.length > 1 ? '모두 ' : ''}지침${p === null ? '' : p < .5 ? `. 이대로 ${eul(c(goalOf(a)))} 치면 이기기 어려움. 군대를 되돌리는 편이 나음` : `. 그대로 ${eul(c(goalOf(a)))} 칠 수도 있지만, 오래 싸우면 쉽게 쓰러짐`}`;
export const callsOff = (s, f, from, to, busy) => (busy ? `${i(forceOf(f))} 다른 적을 막느라 ${ro(c(to))} 오지 못함` : `${i(forceOf(f))} ${c(to)}의 수비를 보고 군대를 거둠`);
export const aiMarch = (s, a) => `${i(forceOf(a.f))} ${s.castles[goalOf(a)].f === null ? `주인 없는 ${eul(c(goalOf(a)))} 얻으러` : `${eul(c(goalOf(a)))} 치러`} 떠남`;
// 해마다 말이 조금씩 바뀐다
const turn = (s, id, list) => list[(s.year + id.length) % list.length];
export function lurks(s, id, m) {
  const at = c(s.officers[id].at), who = n(id), to = n(m.to);
  return m.kind === 'grudge'
    ? turn(s, id, [`${i(who)} ${at}에서 ${eul(to)} 벼르고 있다는 소문`, `${at}의 ${eun(who)} ${to} 이야기만 나오면 이를 간다는 소문`, `${i(who)} ${at}에서 ${gwa(to)} 다시 겨룰 날만 기다린다는 소문`])
    : turn(s, id, [`${i(who)} ${at}에서 ${to}에게 입은 은혜를 자주 이야기한다는 소문`, `${at}의 ${eun(who)} ${to}에게 진 빚을 아직 못 갚았다고 말한다는 소문`]);
}
export function drawsNear(s, id, m, to) {
  const head = `${i(n(id))} ${ro(c(to))} 자리를 옮겼다는 소문`, who = n(m.to);
  return `${head}. ${m.kind === 'grudge' ? turn(s, id, [`${who}에게 품은 원한을 갚으려는 듯함`, `${eul(who)} 만나려고 스스로 청했다고 함`]) : turn(s, id, [`${who}에게 입은 은혜를 잊지 않았다고 함`, `${eul(who)} 다시 보고 싶어 한다고 함`])}`;
}
