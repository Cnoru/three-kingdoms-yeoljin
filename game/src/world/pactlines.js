// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 이웃과의 사이를 알리는 글. 개조식으로 짧게 쓴다(lines.js의 규칙 그대로). 군주와 사신이 하는 말은 data/envoys.js에 있다. 가망은 숫자로 적지 않는다.
import { CASTLE } from './map.js';
import { nameOf, forceOf, LORD, ITEM } from './people.js';
import { eun, i, eul, gwa, ro, gold as nyang, names, when, yearOf, monthOf } from './text.js';

export const lordName = f => nameOf(LORD[f]);
const ym = d => `${yearOf(d)}년 ${monthOf(d)}월`, gifted = g => (g.item ? ITEM[g.item].name : `금 ${nyang(g.gold)}`), tenth = k => `조공 ${Math.round(k * 10)}할`;

// ── 낱말 ──
export const STRONG = ['훨씬 약함', '약함', '비슷함', '강함', '훨씬 강함'], MOOD = ['거절할 듯', '어려움', '반반', '받아들일 듯', '기꺼이'], WORTH = ['조금', '제법', '크게'];
export const bondWord = v => (v < 15 ? '원수' : v < 35 ? '냉랭함' : v < 60 ? '보통' : v < 80 ? '가까움' : '막역함');
export const faithWord = v => (v >= 60 ? '믿을 만함' : v >= 35 ? '그럭저럭' : '못 믿을 사람');
export const stateText = (k, until) => (k === 'war' ? '전쟁 중' : k === 'pact' ? `동맹, ${ym(until)}까지` : '평온');
export const payText = (us, f, gold) => `해마다 ${us ? '우리가' : i(lordName(f))} 금 ${eul(nyang(gold))} 바침`;
// 그 군주의 마음을 움직이는 까닭: [끌리는 쪽, 꺼리는 쪽]
const WHY = {
  bond: ['친밀도가 높음', '친밀도가 낮음'], strong: ['', '우리보다 강함'], far: ['', '우리보다 훨씬 강함'], weak: ['우리가 더 강함', ''], pay: ['조공을 반김', ''], owe: ['', '조공을 그만 바치고 싶어 함'], gift: ['선물을 반김', ''], years: ['', '2년은 길다고 여김'],
  faith: ['약속을 잘 지켜 옴', '약속을 어긴 적 있음'], war: ['', '지금 우리와 싸우는 중'], foe: ['같은 적과 싸우는 중', ''], busy: ['다른 적과 싸우느라 바쁨', ''], kept: ['지금까지 동맹을 잘 지킴', ''], zeal: ['다툼을 싫어함', '욕심이 많음'],
};
const NEVER = { king: '조공 없이는 약속하지 않음', strong: '조공 없이는 약속하지 않음', full: '이미 두 군주와 동맹을 맺음', ours: '우리 동맹이 이미 둘', coming: '이미 우리 쪽으로 군대를 보냄', going: '우리 군대가 그쪽으로 가는 중' };
export const why = (key, up) => (WHY[key] || [])[up ? 0 : 1] || '';
export const never = key => NEVER[key] || '';

// ── 보낼 수 없는 까닭 ──
export const NO = { january: '1월 일을 마친 뒤에 가능', phase: '지금은 사신을 보낼 수 없음', gone: '이미 사라진 세력', none: '보낼 장수가 성에 없음', pact: '이미 동맹', full: '우리 동맹이 이미 둘', not: '동맹이 아님', end: '이미 그만두기로 한 동맹', soon: '끝나기 석 달 전부터 가능', gold: '금 부족', item: '우리에게 없는 보물', who: '지금 보낼 수 없는 장수', lord: '군주는 몸소 갈 수 없음', empty: '전할 말도 선물도 없음', road: '길 위에 없음', back: '이미 돌아오는 중', over: '이미 끝난 동맹', plea: '기다리는 사신이 없음' };
export const outAlready = id => `${i(nameOf(id))} 이미 사신으로 나가 있음`;
export const JANUARY = '1월 일을 못 함', ALONE = '떠나면 성이 빔';
export const envoyText = (id, f, go) => `${nameOf(id)}, ${go ? `${lordName(f)}에게 가는 중` : '돌아오는 중'}`;

// 장수첩에 적는 자리. 동맹의 땅을 지나는 출병 창의 귀띔
export const envoyAt = (f, go) => (go ? `사신으로 ${lordName(f)}에게 가는 길` : '사신으로 나갔다 돌아오는 길');
export const passBy = l => `동맹의 ${eul(names(l.map(x => CASTLE[x].name)))} 지나감`;
export const endsOnWay = f => `가는 사이에 ${gwa(lordName(f))}의 동맹이 끝남. 길이 막히면 돌아와야 함`;
export const onlyPals = '이웃한 땅은 모두 동맹의 것. 동맹의 성을 지나 그 너머를 치거나, 동맹이 끝나기를 기다릴 때임';

// ── 사신이 떠나고 돌아올 때 ──
export const leaves = (id, f, gift, days) => `${i(nameOf(id))} ${gift ? `${eul(gifted(gift))} 가지고 ` : ''}${lordName(f)}에게 사신으로 떠남. ${days}일 뒤 돌아옴`;
export const calledBack = (id, gift) => `사신으로 가던 ${i(nameOf(id))} 돌아옴${gift ? `. ${eul(gifted(gift))} 도로 가져옴` : ''}`;
export const noLord = (id, f, gift) => `${eul(lordName(f))} 만나러 간 ${i(nameOf(id))} 돌아옴. ${eun(lordName(f))} 이미 땅을 모두 잃음${gift ? `. ${eul(gifted(gift))} 도로 가져옴` : ''}`;
export const titles = { yes: f => `${i(lordName(f))} 동맹을 받아들임`, renewed: f => `${i(lordName(f))} 동맹을 늘리기로 함`, no: f => `${i(lordName(f))} 동맹을 거절함`, tired: f => `${i(lordName(f))} 동맹을 늘리지 않겠다고 함`, shut: f => `${lordName(f)}에게 동맹을 청하지 않고 돌아옴`, gift: f => `${i(lordName(f))} 선물을 받음`, end: f => `${lordName(f)}에게 파기를 알림` };
export const signed = until => `동맹 맺음. ${ym(until)}까지`;
export const longer = until => `동맹을 늘림. ${ym(until)}까지`;
export const payYearly = gold => `해마다 1월에 금 ${nyang(gold)}쯤 바침`;
export const refused = renew => (renew ? '동맹 연장 거절당함' : '동맹 거절당함');
export const endsAt = until => `동맹은 ${ym(until)}에 끝남`;
export const armyBack = '서로의 땅으로 가던 군대를 돌림';
export const standsDown = (f, at) => `${i(forceOf(f))} ${eul(CASTLE[at].name)} 노리고 모으던 군대를 거둠`;
export function bondNews(a, b) { const x = bondWord(a), y = bondWord(b); return x !== y ? `친밀도 ${x}에서 ${ro(y)}` : b > a ? '친밀도 조금 높아짐' : b < a ? '친밀도 조금 낮아짐' : `친밀도 ${x} 그대로`; }

// ── 우리에게 온 사신 ──
export const pleaTitle = (f, kind) => (kind === 'tribute' ? `${i(lordName(f))} 조공을 바치겠다고 함` : kind === 'renew' ? `${i(lordName(f))} 동맹을 늘리자고 함` : `${i(lordName(f))} 사신을 보냄`);
export const pleaYes = (o, gold) => [o.kind === 'renew' ? `동맹을 ${o.years}년 늘림` : `동맹 ${o.years}년. 서로 치지 않음`, ...(o.gold ? [`금 ${eul(nyang(o.gold))} 받음`] : []), ...(o.share ? [`해마다 1월에 금 ${nyang(gold)}쯤 받음`] : [])];
export const pleaNo = (f, o) => [...(o.gold ? ['금을 돌려보냄'] : []), `${gwa(lordName(f))} 사이가 조금 나빠짐`];
export const gotGold = gold => `금 ${eul(nyang(gold))} 받음`;
export const pleaLeft = f => `${lordName(f)}의 사신이 대답을 듣지 못하고 돌아감`;

// ── 동맹의 끝 ──
export const threeTitle = f => `${gwa(lordName(f))}의 동맹, 석 달 남음`;
export const threeText = (until, day, ok) => `${when(until, day)}에 동맹이 끝남${ok ? '. 지금부터 늘릴 수 있음' : ''}`;
export const dayTitle = f => `${gwa(lordName(f))}의 동맹이 오늘 끝남`;
export const dayText = full => `내일부터 서로 칠 수 있음${full ? '. 약속을 끝까지 지켜 친밀도가 오름' : ''}`;
export const quitTitle = f => `${i(lordName(f))} 동맹을 그만두겠다고 함`;
export const quitText = (until, day) => `${when(until, day)}까지는 서로 치지 않음. 그 뒤로는 서로 칠 수 있음`;
export const brokeTitle = f => (f ? `${i(lordName(f))} 약속을 어김` : '우리가 약속을 어김');
export const brokeText = (f, castle) => `${lordName(f)}의 군대가 동맹을 깨고 ${ro(CASTLE[castle].name)} 향함`;
export const weBroke = (f, castle) => `${gwa(lordName(f))}의 동맹을 깨고 ${eul(CASTLE[castle].name)} 침. 모든 군주가 우리의 말을 덜 믿게 됨`;
export const owedTitle = f => (f ? `${i(lordName(f))} 조공을 보내지 않음` : '조공을 바치지 못함');
export const owedText = (f, gold, us) => (us ? `${lordName(f)}에게 바칠 금 ${i(nyang(gold))} 모자람. 동맹이 깨지고 다른 군주들이 우리의 말을 덜 믿게 됨` : `${i(lordName(f))} 금을 마련하지 못함. 동맹이 깨짐`);

// ── 소식(다른 군주끼리의 일도) ──
// k는 두 군주 가운데 우리 이웃의 수. 먼 곳의 일은 소문으로 들린다
export const joined = (a, b, share, k) => (share ? `${i(lordName(a))} ${lordName(b)}에게 해마다 조공을 바치기로 함${k ? '' : '는 소문'}` : k === 2 ? `${gwa(lordName(a))} ${i(lordName(b))} 손을 잡음. 둘 다 우리와 맞닿은 이웃` : `${gwa(lordName(a))} ${i(lordName(b))} 동맹을 맺${k ? '음' : '었다는 소문'}`);
export const renewedOf = (a, b, years) => `${gwa(lordName(a))} ${i(lordName(b))} 동맹을 ${years}년 늘림`;
export const parted = (a, b) => `${gwa(lordName(a))} ${lordName(b)}의 동맹이 끝남`;
export const quits = (a, b) => `${i(lordName(a))} ${lordName(b)}에게 동맹을 그만두겠다고 알림`;
export const weJoin = (f, until) => `우리가 ${gwa(lordName(f))} 동맹을 맺음. ${ym(until)}까지`;
export const weRenew = (f, until) => `${gwa(lordName(f))} 맺은 동맹을 늘림. ${ym(until)}까지`;
export const saysNo = (f, renew) => `${i(lordName(f))} 동맹${renew ? ' 연장을' : ' 제의를'} 거절함`;
export const giftNews = (f, gift) => `${lordName(f)}에게 ${eul(gifted(gift))} 선물함`;
export const weQuit = (f, until) => `${lordName(f)}에게 동맹을 그만두겠다고 알림. ${ym(until)}에 끝남`;
export const wePay = (f, gold) => `${lordName(f)}에게 조공으로 금 ${eul(nyang(gold))} 바침`;
export const theyGive = (f, gold) => `${i(lordName(f))} 선물로 금 ${eul(nyang(gold))} 보내옴`;
export const theyPay = (f, gold) => `${i(lordName(f))} 조공으로 금 ${eul(nyang(gold))} 보내옴`;

// ── 그 군주와 우리 사이에 있었던 일(짧게) ──
export const tale = {
  gift: g => `우리가 ${eul(gifted(g))} 보냄`, given: (f, gold) => `${i(lordName(f))} 금 ${eul(nyang(gold))} 보내옴`, pact: (years, share, us) => `동맹 맺음. ${years}년${share ? `, ${us ? '우리가' : '그쪽이'} ${tenth(share)}` : ''}`, renew: years => `동맹을 ${years}년 늘림`, no: (f, renew) => `${i(lordName(f))} 동맹${renew ? ' 연장을' : ' 제의를'} 거절함`,
  weQuit: () => '우리가 동맹을 그만두겠다고 알림', quit: f => `${i(lordName(f))} 동맹을 그만두겠다고 알려 옴`, over: () => '동맹의 기한이 다 됨', weBroke: () => '우리가 동맹을 깨고 쳐들어감', broke: f => `${i(lordName(f))} 동맹을 깨고 쳐들어옴`,
  wePay: gold => `우리가 금 ${eul(nyang(gold))} 바침`, theyPay: (f, gold) => `${i(lordName(f))} 금 ${eul(nyang(gold))} 바침`, weOwe: () => '우리가 조공을 바치지 못해 동맹이 깨짐', owe: f => `${i(lordName(f))} 조공을 보내지 않아 동맹이 깨짐`, sent: f => `${lordName(f)}의 사신을 돌려보냄`,
  weTook: at => `우리가 ${eul(CASTLE[at].name)} 빼앗음`, took: (f, at) => `${i(lordName(f))} ${eul(CASTLE[at].name)} 빼앗음`, weFailed: at => `우리가 ${eul(CASTLE[at].name)} 치다 물러남`, failed: (f, at) => `${i(lordName(f))} ${ro(CASTLE[at].name)} 쳐들어왔다 물러남`, road: name => `${name}에서 서로 싸움`,
  weKill: id => `우리가 ${eul(nameOf(id))} 벰`, kill: (f, id) => `${i(lordName(f))} ${eul(nameOf(id))} 벰`, weFree: id => `우리가 ${eul(nameOf(id))} 놓아 보냄`, free: (f, id) => `${i(lordName(f))} ${eul(nameOf(id))} 놓아 보냄`,
};
