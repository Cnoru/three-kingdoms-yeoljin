// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 190년 판이 열릴 때의 자리와 때. 표에서 뽑은 값만 있고 상태는 없다. small.js, quest.js, kin190.js가 읽는다(서로 가져오면 읽는 차례가 꼬이므로 여기서는 자료 파일만 가져온다).
//   placed()       보물 [{ id, at 지닌 장수|null, find 숨어 있는 성|null }]
//   home190(id)    그 장수가 처음에 섬기던 세력('free' 떠돌이). 나중에 찾아오는 식구는 그 집안의 세력이다(손책은 손견의 세력)
//   dayFor(id)     세상에 나오는 날(판이 열린 날부터 센 날수, 그해 1월 1일). 그전에는 찾을 수도, 소문을 들을 수도 없다
//   KIN            제 해가 되면 스스로 찾아가는 식구 { 장수: [[찾아갈 사람, 부르는 말], …] }. 앞에 적힌 사람부터 본다
//   loyal190(id)   시작할 때의 충성을 절개로 셈하지 않고 따로 정한 사람의 값(없으면 undefined)
// 자리와 해를 고치려면 data/officers190.js의 SEATS190, KIN190, ITEMS190, LOYAL190을 고친다.
import { ITEMS } from '../data/world.js';
import { YEAR190 } from '../data/world190.js';
import { SEATS190, KIN190, ITEMS190, LOYAL190 } from '../data/officers190.js';

const SEAT = Object.fromEntries(SEATS190.flatMap(([f, at, year, ids]) => ids.split(' ').map(id => [id, { f, at, year }])));
const LAID = ITEMS.map(x => { const p = ITEMS190[x.id]; return { id: x.id, at: (p ? p.at : x.at) || null, find: (p ? p.find : x.find) || null }; });
export const placed = () => LAID;
export const home190 = id => (KIN190[id] ? SEAT[KIN190[id][0]].f : SEAT[id] ? SEAT[id].f : 'free');
export const dayFor = id => (SEAT[id] ? (SEAT[id].year - YEAR190) * 360 : 0);
export const loyal190 = id => LOYAL190[id];

const WORD = {
  sunce: { sunjian: '아버지' }, sunquan: { sunjian: '아버지', sunce: '형' }, sunshangxiang: { sunjian: '아버지', sunce: '오빠', sunquan: '오빠' },
  machao: { mateng: '아버지' }, madai: { mateng: '큰아버지', machao: '사촌 형' }, maxiu: { mateng: '아버지', machao: '형' },
  caoxiu: { caocao: '집안 어른', caohong: '집안 어른', caoren: '집안 어른' }, caozhen: { caocao: '집안 어른', caoren: '집안 어른', caohong: '집안 어른' },
  caopi: { caocao: '아버지', caozhen: '집안 형', caoxiu: '집안 형' }, caozhang: { caocao: '아버지', caopi: '형' }, guanping: { guanyu: '아버지' }, liuqi: { liubiao: '아버지' },
};
export const KIN = Object.fromEntries(Object.entries(KIN190).map(([id, l]) => [id, l.map(x => [x, (WORD[id] || {})[x] || '집안사람'])]));
