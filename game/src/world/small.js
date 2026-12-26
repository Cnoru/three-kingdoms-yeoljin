// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 천하가 열릴 때의 자리: 장수와 보물이 있는 곳, 처음부터 품은 마음.
// 넓은 천하의 자리는 data/officers.js와 data/world.js에, 190년 판의 자리는 data/officers190.js에 있다(보물과 찾아오는 식구는 start190.js). 예전 저장이 쓰는 작은 천하(208년, 성 열 곳, 장수 쉰다섯 명)에서 다른 것만 여기에 적는다.
import { ITEMS, WORLD } from '../data/world.js';
import { OFFICERS, OFFICER, START_MARKS } from '../data/officers.js';
import { placed, home190, loyal190 } from './start190.js';

// [세력, 성, 장수들]. 차례도 예전 저장과 같다
const SEATS = [
  ['liu', 'gangneung', 'liubei guanyu zhangfei zhaoyun zhugeliang guanping zhoucang mizhu'],
  ['liu', 'hanjung', 'machao huangzhong weiyan madai pangtong'],
  ['liu', 'seongdo', 'fazheng yanyan jianyong'],
  ['cao', 'heochang', 'caocao xiahoudun xuchu dianwei xunyu guojia'],
  ['cao', 'nakyang', 'simayi caoren xuhuang yujin caohong'],
  ['cao', 'jangan', 'xiahouyuan zhanghe pangde jiaxu'],
  ['cao', 'habi', 'lvbu zhangliao gaoshun chengong yuejin'],
  ['sun', 'geoneop', 'sunquan zhouyu lusu zhoutai ganning sunshangxiang zhugejin'],
  ['sun', 'sisang', 'lvmeng luxun huanggai taishici lingtong'],
  ['sun', 'hoegye', 'chengpu handang xusheng dingfeng'],
  ['free', 'nakyang', 'xushu'],
  ['free', 'gangneung', 'huangyueying'],
  ['free', 'habi', 'diaochan'],
].flatMap(([f, at, ids]) => ids.split(' ').map(id => ({ id, f, at })));
const SEAT = Object.fromEntries(SEATS.map(x => [x.id, x]));
// 보물: 지닌 장수, 또는 숨어 있는 성. 여기 없는 것은 작은 천하에 아예 없는 보물이다
const HELD = { bangcheon: 'lvbu', jeokto: 'lvbu', cheongryongdo: 'guanyu', samo: 'zhangfei', cheonggang: 'zhaoyun', ssanggo: 'liubei', uicheon: 'caocao', jeolyeong: 'caocao', baekuseon: 'zhugeliang', godong: 'sunquan' };
const LAID = { jeokro: 'gangneung', sonja: 'geoneop', maengdeok: 'heochang', cheongnangseo: 'nakyang', taepyeong: 'jangan', oksae: 'hoegye' };
const MARKS = [
  { who: 'lvbu', kind: 'grudge', to: 'liubei', why: '하비에서 붙잡혔을 때 유비가 살려 두지 말라고 함' },
  { who: 'guanyu', kind: 'favor', to: 'caocao', why: '떠돌던 시절에 조조가 귀하게 대접하고 보내 줌' },
  { who: 'machao', kind: 'grudge', to: 'caocao', why: '아버지를 잃은 원한' },
  { who: 'zhangliao', kind: 'favor', to: 'guanyu', why: '하비에서 관우가 목숨을 살려 달라고 청해 줌' },
];
const small = () => WORLD === 'small', early = () => WORLD === 'y190';

// 지금 천하의 처음 자리. seats [{ id, f, at }], items [{ id, at 지닌 장수|null, find 숨어 있는 성|null }], marks [{ who, kind, to, why, year }]
export const seats = () => (small() ? SEATS : OFFICERS);
export const places = () => (small() ? ITEMS.filter(x => HELD[x.id] || LAID[x.id]).map(x => ({ id: x.id, at: HELD[x.id] || null, find: LAID[x.id] || null })) : early() ? placed() : ITEMS);
// 표시에 적을 해
const YEAR = { lvbu: 198, zhangliao: 198, guanyu: 200, machao: 207, sunquan: 191, lingtong: 203 };
export const marks = () => (small() ? MARKS : START_MARKS).map(m => ({ ...m, year: m.year || YEAR[m.who] || 207 }));
// 그 장수가 처음에 있던 세력. 주군이 누구였는지, 돌아온 장수인지 볼 때 쓴다
export const homeOf = id => (small() ? (SEAT[id] || {}).f || 'free' : early() ? home190(id) : OFFICER[id].f);
// 시작할 때의 충성을 따로 정한 사람의 값. 없으면 undefined(절개로 셈한다)
export const loyalAt = id => (early() ? loyal190(id) : undefined);
