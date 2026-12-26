// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 시작하는 해(190년, 207년)를 고르는 고르개와, 군주가 많은 해에 함께 쓰는 부품. 새 천하, 장수첩, 연습 전투, 전투 실험장이 쓴다.
// 고를 수 있는 해의 목록은 data/world.js의 STARTS 한 곳에만 있다. 거기에 하나만 남기면 고르개는 어느 화면에도 나오지 않는다.
//   startOf(판)                        그 판의 시작 { map, year, say, lords, sides, castles }. 모르는 판이면 맨 앞의 것
//   years(판, 고르면 부르는 것, 모양)    고르개. 고를 해가 하나뿐이면 null. { card: true }면 어떤 때인지까지 적힌 큰 카드
//   sidesSay(수)                       '열아홉 세력'
//   folded(탭 줄, 탭의 수)              탭이 열하나를 넘으면 두 줄로 접는다
//   tabFlag(세력)                      탭에 붙이는 깃발. 떠돌이는 野
import { h, flag } from './kit.js';
import { choice } from './menuparts.js';
import { STARTS } from '../data/world.js';

await new Promise(ok => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./starts.css', import.meta.url).href; l.onload = l.onerror = ok; document.head.append(l); });

const ONES = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'], TENS = ['', '열', '스물', '서른'], ROW = 11;      // ROW: 한 줄에 놓는 탭의 수
export const sidesSay = n => `${n === 20 ? '스무' : TENS[Math.floor(n / 10)] + ONES[n % 10]} 세력`;
export const startOf = map => STARTS.find(x => x.map === map) || STARTS[0];
export const years = (map, onpick, { card = false } = {}) => (STARTS.length < 2 ? null : choice(STARTS.map(x => ({ v: x.map, t: card ? [h('b', `${x.year}년`), h('i', `${sidesSay(x.sides)} · 성 ${x.castles}곳`)] : `${x.year}년`, d: card ? x.say : null, tip: card ? null : x.say })), map, onpick, { label: '시작하는 해', cls: 'years', card }));
export const folded = (bar, n) => { bar.classList.toggle('two', n > ROW); bar.style.setProperty('--n', Math.ceil(n / 2)); return bar; };
export const tabFlag = f => { const e = flag(f, { w: '1.6rem' }); if (f === 'free') e.textContent = '野'; return e; };
