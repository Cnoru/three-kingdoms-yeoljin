// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 비법서, 병부, 진법서에 대한 글. 규칙은 books.js, 자료는 data/books.js에 있다. 개조식이고, 가망이나 필요한 지력은 어디에도 적지 않는다(도움말에 한 줄만 있다).
import { CASTLE } from './map.js';
import { OFFICER, TROOP } from '../data/officers.js';
import { BOOK, SCROLL, FORMS, bookName, bookTitle, regionOf } from '../data/books.js';
import { SPOT, TELLER } from '../data/lines-book.js';
import { hash } from './rand.js';
import { eun, i, eul } from './text.js';

const n = id => OFFICER[id].name, c = id => CASTLE[id].name, one = (l, ...seed) => l[hash(...seed) % l.length];
// 책이 숨은 자리(성마다 둘, data/lines-book.js). 어느 쪽인지는 판의 씨앗이 고르고, 소문과 찾았다는 소식이 같은 자리를 말한다. 자리를 적지 않은 성에는 아무 데나 있을 법한 곳을 쓴다
const PLACE = ['옛 서고', '낡은 사당', '무너진 누각', '외딴 초막', '산속 석굴', '옛 장수의 무덤'];
export const placeOf = (s, castle) => one(SPOT[castle] || PLACE, s.seed, 'place', castle);

// ── 소문 ── 처음에는 고장만, 이듬해 1월에는(가까우면 바로) 성까지
export const heardLand = (s, castle, id) => `${i(one(TELLER[regionOf(castle)] || TELLER.any, s.seed, 'teller', id))} 전하기를, ${regionOf(castle)} 어딘가에 ${eul(BOOK[id].about)} 적은 책이 있다고 함`;
export const heardCastle = (s, castle, id, before) => (before ? `소문으로 듣던 책은 ${c(castle)}에 있다고 함. ${eul(BOOK[id].about)} 적은 책이 ${placeOf(s, castle)}에 잠들어 있다는 이야기` : `${c(castle)}의 ${placeOf(s, castle)}에 ${eul(BOOK[id].about)} 적은 책이 있다는 소문`);
// 성의 창과 1월 화면에 적는 짧은 말
export const atCastle = (s, castle, id) => `${placeOf(s, castle)}에 ${eul(BOOK[id].about)} 적은 책이 있다는 소문`;
export const seenHere = () => '읽지 못할 옛 글이 나온 곳';
export const nearly = k => ['책을 베껴 쓴 사람의 집을 찾아낸 곳', '책을 본 적이 있다는 노인이 사는 곳', '책을 넣어 두던 빈 상자가 나온 곳'][Math.min(k, 3) - 1];

// 1월의 카드에 적는 말. 누가 들어도 같다: 알아볼 수 있는지는 다녀와야 안다
export const estSeek = r => (r === 'man' ? '숨은 인재나 소문난 책을 찾을 수도 있음' : '소문난 책을 찾을 수도 있음');

// ── 수색 ── 못 읽는 장수는 옛 글을 보고 오고, 알아보는 장수는 헛걸음한 해에도 한 걸음씩 다가간다
export const unread = () => '읽지 못할 옛 글이 적힌 대나무 조각을 봄';
export const trace = k => ['책을 베껴 쓴 사람의 집을 찾아냄. 실마리를 잡은 듯함', '책을 본 적이 있다는 노인을 만남. 머지않은 듯함', '책을 넣어 두던 빈 상자를 찾아냄. 곧 손에 들어올 듯함'][Math.min(k, 3) - 1];
export const foundBook = (s, castle, by, id, tip) => `${i(n(by))} ${c(castle)}의 ${placeOf(s, castle)}에서 ${eul(bookName(id))} 찾음${tip ? '. 장수 한 명에게 읽힐 수 있음' : ''}`;
export const foundScroll = (castle, by, id, tip) => `${i(n(by))} ${c(castle)}에서 ${eul(bookName(id))} 찾음${tip ? `. ${SCROLL[id].kind === 'tally' ? '장수 한 명의 병사를 바꿀 수 있음' : '장수 한 명이 새 진법을 익힐 수 있음'}` : ''}`;

// ── 읽기와 쓰기 ──
export const didRead = (id, book) => `${i(n(id))} ${eul(bookName(book))} 읽음. 무장기 포인트로 배울 수 있음`;
export const didUse = (id, it) => (SCROLL[it].kind === 'tally' ? `${i(n(id))} ${eul(bookName(it))} 받음. 이제 ${eul(TROOP[SCROLL[it].troop].short)} 이끎` : `${i(n(id))} ${eul(bookName(it))} 익힘. 이제 그의 부대는 ${FORMS[SCROLL[it].form].gain}`);
export const NOT = {
  gone: '우리에게 없는 책', away: '지금은 이 장수에게 줄 수 없음', own: '처음부터 쓰는 무장기', bow: '활을 쓰는 장수만 읽을 수 있음',
  same: '이미 그 병사를 이끎', form: '이미 다른 진법을 익힘', none: '아직 배우지 않은 무장기', lost: { bow: '활이 없어 쓸 수 없음' }, battle: '싸우는 동안에는 바꿀 수 없음',
};
export const hasRead = book => `이미 ${eul(bookTitle(book))} 읽음`;
