// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 비법서와 병부, 진법서의 자료. 그리고 책을 읽은 장수의 무장기를 셈하는 함수. 어디에 숨고 누가 찾는지 같은 규칙은 world/books.js에 있다.
//
// 비법서 한 권에 무장기 하나. 갈래마다 나눠 쓰는 Q W E에만 책이 있고(kits.js에서 읽어 온다. 손으로 적지 않는다), 이름난 장수만의 무장기와 R에는 책이 없다.
//   숨은 무장기를 더하려면  RARE에 한 줄 적는다(무장기는 arts.js에 먼저 있어야 한다). 보통 책과는 따로 센다
//   진법서를 더하려면      FORMS에 한 줄 적는다. 진법서가 저절로 하나씩 생긴다. 싸움에서 얼마나 힘을 내는지는 battle이 정한다
//
// 장수 기록 o:  o.book { id 읽은 책, n 책의 무장기에 쓴 포인트 0~2, on 칸에 세우기로 했는지 } · o.troop 병부로 바꾼 병사 · o.form 진법서로 익힌 진법
// 책의 무장기는 제 무장기를 지우지 않고 같은 칸의 두 번째 무장기가 된다. 배운 것 가운데 하나를 골라 칸에 세우고, 싸움에는 칸에 선 것만 나간다.
import { OFFICER, TROOP } from './officers.js';
import { KITS } from './kits.js';
import { SKILLS } from './skills.js';
import { autoArts, canLearn, canSpend, pointsLeft } from './growth.js';

const NEED = { archer: 'bow' };        // 활 무장기는 활을 든 장수만 읽는다. 말은 누구나 타므로 말 무장기는 누구나 읽는다
// 무엇을 적은 책인지. 소문이 이렇게 전한다
const ABOUT = {
  blade: '칼 쓰는 법', spear: '창 쓰는 법', guard: '막고 버티는 법', brute: '온몸으로 싸우는 법', rider: '말 위에서 싸우는 법', archer: '활 쏘는 법',
  sage: '하늘과 땅을 부리는 법', schemer: '적을 속이는 꾀', civil: '군사를 돌보는 법', beauty: '사람의 마음을 끄는 법', mystic: '도술', nanman: '남쪽 밀림의 싸움법',
};
// 책으로만 전하는 숨은 무장기: { skill, slot 0~2, need null|'bow', about 소문이 전하는 말 }. 무엇을 넣을지는 플레이어가 고른다
export const RARE = [];
export const BOOKS = [
  ...Object.entries(KITS).filter(([, k]) => !k.own).flatMap(([kit, k]) => k.skills.slice(0, 3).map((skill, slot) => ({ skill, slot, rare: false, need: NEED[kit] || null, kit, about: ABOUT[kit] }))),
  ...RARE.map(b => ({ need: null, kit: null, about: '아무도 읽지 못한 옛 비법', ...b, rare: true })),
].map(b => ({ id: 'book-' + b.skill, kind: 'book', ...b }));
export const BOOK = Object.fromEntries(BOOKS.map(b => [b.id, b]));
// 진법서가 가르치는 것. 익힌 장수의 부대(스물다섯 명씩)에만 통하고, 부대가 어디에 서든 통한다.
//   desc 책에 적힌 법   gain 익히면 무엇이 나아지는지. 앞에 '부대가'나 '그의 부대는'을 붙여 읽는다   how 싸움에서 어떻게 쓰는지
export const FORMS = {
  wonjin:  { name: '원진',   desc: '둥글게 모여 서서 어느 쪽에서 쳐도 버티는 법', gain: '둥글게 서면 훨씬 굳게 버팀', how: '진\u00a0짜기에서 부대를 둥글게 세우면 힘을 냄' },
  bongsi:  { name: '봉시진', desc: '화살촉처럼 뾰족하게 서서 단번에 뚫는 법', gain: '쐐기로 서면 처음 부딪칠 때 훨씬 세게 밀어붙임', how: '진\u00a0짜기에서 부대를 쐐기로 세우면 힘을 냄' },
  guhaeng: { name: '구행진', desc: '갈고리처럼 돌아 들어가 옆과 뒤를 치는 법', gain: '적의 옆이나 뒤에서 치면 훨씬 세게 때림', how: '부대가 적의 옆이나 뒤로 돌면 힘을 냄' },
};
// 한 번 쓰면 없어지는 것: 병부(장수 한 명의 병사를 바꾼다)와 진법서(장수 한 명이 진법을 익힌다)
export const SCROLLS = [
  ...Object.keys(TROOP).map(troop => ({ id: 'tally-' + troop, kind: 'tally', troop })),
  ...Object.keys(FORMS).map(form => ({ id: 'form-' + form, kind: 'form', form })),
];
export const SCROLL = Object.fromEntries(SCROLLS.map(x => [x.id, x]));

// 화면에 적는 이름
export const bookTitle = id => `‹${SKILLS[BOOK[id].skill].name}›`;
export const bookName = id => (BOOK[id] ? `비법서 ${bookTitle(id)}` : SCROLL[id].kind === 'tally' ? `${TROOP[SCROLL[id].troop].short} 병부` : `진법서 ‹${FORMS[SCROLL[id].form].name}›`);

// 소문에 나오는 고장. 성이 하나뿐인 고장은 소문만으로 어디인지 알 수 있다
const LANDS = {
  '하북': 'bukpyeong jinyang eop nampi pyeongwon sangdang', '청주와 서주': 'bukhae habi sopae', '중원': 'nakyang heochang wan jinryu bokyang yeonam', '관중과 한중': 'jangan hanjung sangyong', '서량': 'cheonsu anjeong muwi geumseong',
  '형주 북쪽': 'sinya yangyang gangneung gangha', '형주 남쪽': 'jangsa muryeong gyeyang yeongneung', '강동': 'geoneop ogun hoegye sisang geonan yejang', '회남': 'hapbi suchun yeogang', '익주': 'seongdo jadong gangju yeongan geonnyeong unnam',
};
const LAND = Object.fromEntries(Object.entries(LANDS).flatMap(([k, v]) => v.split(' ').map(id => [id, k])));
export const regionOf = castle => LAND[castle] || '천하';

// ── 책을 읽은 장수 ──
// 그 장수가 이끄는 병사의 갈래. 병부를 썼으면 바뀐 것
export const troopOf = (id, o = null) => o?.troop || OFFICER[id].troop;
const bowman = (id, o) => OFFICER[id].weapon === 'bow' || !!o?.items?.includes('manseok');      // 만석궁을 든 장수는 누구든 활을 쏜다
export const fits = (id, o, b) => !b.need || bowman(id, o);
// 그 책을 읽지 못하는 까닭: 'read' 이미 다른 책을 읽음 · 'own' 처음부터 쓰는 무장기 · 'bow' 활이 없음 · null 읽을 수 있음
export const whyRead = (id, o, b) => (o?.book ? 'read' : OFFICER[id].skills.includes(b.skill) ? 'own' : fits(id, o, b) ? null : b.need);
export const tomeOf = o => BOOK[o?.book?.id] || null;
// 보물을 이렇게 바꾸면 책의 무장기를 쓸 수 없게 되는지(활을 내려놓을 때): 그러면 그 무장기의 이름, 아니면 null. 바꾸기 전에 화면이 알려 준다
export const lostBy = (id, o, change) => { const b = tomeOf(o); return b && fits(id, o, b) && !fits(id, { ...o, ...change }, b) ? SKILLS[b.skill].name : null; };
// 책의 무장기가 지금 칸에 서 있는지. 배웠고 쓸 수 있을 때만 서고, 제 무장기를 아직 배우지 않았으면 고르지 않아도 선다
export const standing = (id, o) => { const b = tomeOf(o); return !!b && o.book.n > 0 && fits(id, o, b) && (!!o.book.on || !((o.arts || [])[b.slot] > 0)); };
// 칸에 선 무장기 넷과 그 단계. 장수의 무장기를 묻는 곳은 모두 이 둘을 거친다
export const skillsOf = (id, o = null) => { const L = OFFICER[id].skills; if (!o || !standing(id, o)) return L; const b = tomeOf(o); return L.map((k, i) => (i === b.slot ? b.skill : k)); };
export const stagesOf = (id, o) => { const a = [...(o.arts || autoArts(id, o.lv))]; if (standing(id, o)) a[tomeOf(o).slot] = o.book.n; return a; };
// 포인트를 셀 때 쓰는 다섯 자리: 제 무장기 넷과, 책을 읽었으면 책의 무장기(4)
export const allArts = o => { const a = o.arts || [0, 0, 0, 0]; return tomeOf(o) ? [...a, o.book.n] : a; };
export const leftOf = o => pointsLeft(allArts(o), o.lv);
export const spendable = (id, o) => canSpend(allArts(o), o.lv) || (!!tomeOf(o) && fits(id, o, tomeOf(o)) && canLearn(allArts(o), 4, o.lv));
// 남은 포인트를 알아서 쓴다. 칸에 선 넷이 먼저고, 남는 포인트는 쉬는 쪽에 넣는다. fresh면 처음부터 다시 찍는다
export function autoAll(id, o, fresh = false) {
  if (fresh || !o.arts) { o.arts = [0, 0, 0, 0]; if (o.book) Object.assign(o.book, { n: 0, on: false }); }
  const b = tomeOf(o); if (!b) { o.arts = autoArts(id, o.lv, o.arts); return; }
  const lit = standing(id, o), a = allArts(o), k = b.slot; if (lit) [a[k], a[4]] = [a[4], a[k]];
  const r = autoArts(id, o.lv, a); if (fits(id, o, b)) while (canLearn(r, 4, o.lv)) r[4]++;
  if (lit) { [r[k], r[4]] = [r[4], r[k]]; o.book.on = true; } o.arts = r.slice(0, 4); o.book.n = r[4];
}
