// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 한국어 글 도우미: 조사, 세는 말, 날짜.
import { START_YEAR } from '../data/world.js';

const DIGIT = [1, 8, 0, 1, 0, 0, 1, 8, 8, 0]; // 영일이삼사오육칠팔구의 받침(0 없음, 1 있음, 8 ㄹ)
// 낱말 끝소리의 받침. 0 없음, 1 있음, 8 ㄹ받침. 닫는 따옴표와 괄호는 건너뛴다.
export function batchim(word) {
  const t = String(word).replace(/[\s'"’”)\]}>」』›.,!?…]+$/u, '');
  if (!t) return 0;
  const c = t.charCodeAt(t.length - 1);
  if (c >= 0xac00 && c <= 0xd7a3) { const k = (c - 0xac00) % 28; return k === 0 ? 0 : k === 8 ? 8 : 1; }
  if (c >= 48 && c <= 57) return DIGIT[c - 48];
  return 0;
}
// josa('관우', '은/는') → '관우는'. 앞이 받침 있을 때, 뒤가 없을 때다. '으로/로'는 ㄹ받침 뒤에 '로'를 쓴다.
export function josa(word, pair) {
  const [has, none] = pair.split('/'), b = batchim(word);
  return word + (b === 0 || (b === 8 && has === '으로') ? none : has);
}
export const eun = w => josa(w, '은/는');
export const i = w => josa(w, '이/가');
export const eul = w => josa(w, '을/를');
export const gwa = w => josa(w, '과/와');
export const ro = w => josa(w, '으로/로');
export const ieyo = w => josa(w, '이에요/예요');

// 천 단위 쉼표
export const num = n => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ',');
export const men = n => `${num(n)}명`;
export const gold = n => `${num(n)}냥`;
const NATIVE = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한', '열두'];
// 적은 수는 우리말로 센다: cnt(3, '명') → '세 명'
export const cnt = (n, unit) => (NATIVE[n] ? `${NATIVE[n]} ${unit}` : `${num(n)}${unit}`);

// 이름을 잇는다. 넷부터는 '관우, 장비 등 다섯 명'으로 줄인다.
export function names(list, max = 3) {
  if (!list.length) return '';
  if (list.length === 1) return list[0];
  if (list.length === 2) return `${gwa(list[0])} ${list[1]}`;
  if (list.length <= max) return list.join(', ');
  return `${list.slice(0, 2).join(', ')} 등 ${cnt(list.length, '명')}`;
}

// 날짜. day는 천하가 열린 해(넓은 천하 207년, 작은 천하 208년) 1월 1일을 0으로 센 날수다.
export const yearOf = day => START_YEAR + Math.floor(day / 360);
export const monthOf = day => 1 + Math.floor((((day % 360) + 360) % 360) / 30);
export const dateOf = day => 1 + ((day % 30) + 30) % 30;
// '4월 초', '4월 중순', '4월 말'
export function monthPart(day) {
  const d = dateOf(day);
  return `${monthOf(day)}월 ${d <= 10 ? '초' : d <= 20 ? '중순' : '말'}`;
}
// 지금을 기준으로 해가 다르면 해까지 적는다.
export const when = (day, now) => (yearOf(day) === yearOf(now) ? monthPart(day) : `${yearOf(day)}년 ${monthPart(day)}`);
