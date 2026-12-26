// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 막힌 길을 뚫고 나간다(십면매복에서 이름난 말을 탄 장수. 사건 through). 그림판의 알갱이로만 그린다: 새 셰이더가 없다.
//   spur(fx, x, z, s)            달아나기를 시작한 자리: 말이 땅을 박차는 먼지. s는 달려 나가는 쪽(-1|1)
//   breach(fx, x, z, s, colour)  거마를 들이받은 자리: 먼지와 나뭇조각, 숨어 있던 편의 색(colour [r,g,b])으로 찢겨 날리는 깃발 조각. 거마와 깃대가 쓰러지는 것은 env/ambush.js
import { R, rnd, rr, rs, wetAt } from './core.js';
import { like } from './bits.js';
import { G } from './matter.js';

// 깃발의 색에 가장 가까운 색띠의 줄
const rowOf = ([r, g, b]) => { const a = Math.max(r, g, b), c = a - Math.min(r, g, b); if (c < a * .25) return R.steel; const h = ((a === r ? (g - b) / c : a === g ? (b - r) / c + 2 : (r - g) / c + 4) + 6) % 6; return h < .5 || h > 5.3 ? R.blood : h < 1.2 ? R.gold : h < 2.9 ? R.jade : h < 4.3 ? R.blue : R.spirit; };
const RAGS = {}, rag = row => RAGS[row] ||= like(G.rag, { row, v0: row === R.blood ? .74 : .60, s0: 2.3, s1: 2.0, life: 2.4, lifeV: .25 });

export function spur(fx, x, z, s) {
  const y = fx.h(x, z); if (wetAt(x, z)) return fx.splash(x, z, 1.2);
  for (let i = 0; i < 9; i++) fx.soft.put(G.puff, rnd() * .12, x - s * rr(0, 1.6), y + .5, z + rs(1.4), -s * rr(1, 6), rr(.6, 2.2), rs(2.4), rr(.7, 1.05)); for (let i = 0; i < 10; i++) fx.soft.put(G.chunk, rnd() * .05, x, y + .2, z + rs(1), -s * rr(2, 8), rr(3, 7), rs(3), rr(.6, 1));
}
export function breach(fx, x, z, s, colour) {
  const y = fx.h(x, z), F = rag(rowOf(colour));
  for (let i = 0; i < 16; i++) fx.soft.put(G.puff, rnd() * .10, x + rs(1.2), y + rr(.3, 1.4), z + rs(3), s * rr(1, 9), rr(.6, 3), rs(4), rr(.65, 1.05)); for (let i = 0; i < 12; i++) fx.soft.put(G.chunk, 0, x, y + .3, z + rs(2.6), s * rr(2, 10), rr(3.4, 8), rs(4), rr(.6, 1.1));
  for (let i = 0; i < 15; i++) fx.soft.put(F, rnd() * .22, x + s * rr(.4, 3.4), y + rr(1.6, 7), z + rs(3.4), s * rr(1.5, 8), rr(1.2, 6), rs(4), rr(.75, 1.5));
  for (let i = 0; i < 20; i++) fx.soft.put(G.splinter, rnd() * .06, x, y + rr(.5, 1.9), z + rs(2.2), s * rr(3, 12), rr(4, 10), rs(5), rr(.9, 1.7));
}
