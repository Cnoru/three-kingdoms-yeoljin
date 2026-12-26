// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 재료: 여러 효과가 함께 쓰는 알갱이의 성격. 크기와 중력은 본보기 크기(병사 키 3.6)로 적고 core.js의 S가 줄인다.
// 색은 색띠의 줄(row)과 밝기(v0 처음 → v1 끝)로만 정한다. lit이면 오늘의 햇빛을 받는다
import { R } from './core.js';
import { bit, like, CELL, STREAK, FLAT, STAND, TUMBLE, ORBIT, SEEK, BOUNCE } from './bits.js';

const up = { rot: 0, rotV: .32 };                          // 그늘이 아래에 칠해진 그림은 조금만 돌린다
export const G = {
  // 흙먼지와 연기
  dust: bit({ cell: CELL.dust, vary: 4, row: R.earth, lit: 1, v0: .98, v1: .88, alpha: .62, s0: 1.5, s1: 4.2, life: .95, drag: 2.5, wind: .5, erode: .74, fin: .04, soft: .7, spin: .2, ...up }),
  puff: bit({ cell: CELL.puff, vary: 8, row: R.earth, lit: 1, v0: .97, v1: .84, alpha: .74, s0: 1.8, s1: 5.4, life: 1.2, drag: 2.3, wind: .6, grav: -.5, erode: .82, fin: .03, soft: .8, spin: .3, ...up }),
  smoke: bit({ cell: CELL.puff, vary: 8, row: R.smoke, lit: 1, v0: .55, v1: .86, alpha: .46, s0: 2.2, s1: 6.4, life: 1.9, drag: 1.1, wind: 1.1, grav: -2.6, erode: .80, fin: .10, soft: .6, spin: .25, ...up }),
  wisp: bit({ cell: CELL.wisp, vary: 4, row: R.pale, lit: 1, v0: .95, alpha: .42, s0: 3, s1: 6.5, life: 1.2, drag: 1.5, wind: .8, erode: .7, fin: .15, soft: .4, spin: .5 }),
  chunk: bit({ cell: CELL.chunk, vary: 4, row: R.earth, lit: 1, v0: 1.05, s0: .62, s1: .54, life: 1.1, grav: 17, spin: 9, mode: BOUNCE, fin: 0, out: .18 }),
  splinter: bit({ cell: CELL.splinter, vary: 2, row: R.earth, lit: 1, v0: 1, s0: 1.6, s1: 1.45, life: 1.2, grav: 16, spin: 10, mode: BOUNCE, fin: 0, out: .22 }),
  rag: bit({ cell: CELL.rag, vary: 2, row: R.blood, lit: 1, v0: .74, s0: 1.7, s1: 1.55, life: 1.9, grav: 5, drag: 1.1, wind: .5, spin: 5, mode: TUMBLE, fin: 0, out: .22 }),
  // 불
  flame: bit({ cell: CELL.flame, row: R.fire, v0: 1.02, v1: .92, add: .12, s0: 2.5, s1: 4.6, asp: .60, life: .85, fps: 22, wind: .9, mode: STAND, fin: .16, out: .38, rot: 0 }),
  boom: bit({ cell: CELL.boom, row: R.fire, add: .08, s0: 5.4, s1: 7.6, life: 1.05, lifeV: .12, fin: 0, out: .10, rot: 0, rotV: .4 }),
  ember: bit({ cell: CELL.ember, row: R.fire, v0: 1, v1: .52, add: .55, s0: .80, s1: .16, life: 1.3, grav: -3, turb: .8, wind: .8, fin: .05, out: .45 }),
  cinder: bit({ cell: CELL.ember, row: R.fire, v0: 1, v1: .48, add: .55, s0: .85, s1: .16, life: 1.05, grav: 9, drag: .9, fin: 0, out: .45 }),
  // 쇠와 빛
  spark: bit({ cell: CELL.streak, row: R.sun, v0: 1, v1: .60, add: .55, s0: .30, s1: .08, life: .34, grav: 16, drag: 1, mode: STREAK, stretch: .048, fin: 0, out: .4 }),
  dash: bit({ cell: CELL.streak, row: R.pale, v0: 1, v1: .8, add: .30, s0: .46, s1: .10, life: .26, mode: STREAK, stretch: .085, fin: 0, out: .5 }),
  star: bit({ cell: CELL.star, row: R.pale, v0: 1, add: .55, s0: 3, s1: 1, life: .26, fin: .04, out: .6, rot: 0 }),
  glint: bit({ cell: CELL.glint, row: R.sun, v0: 1, add: .50, s0: 2.3, s1: .8, life: .2, fin: 0, out: .6, rot: .2, rotV: .8 }),
  burst: bit({ cell: CELL.burst, row: R.sun, v0: 1, v1: .72, add: .32, s0: 3, s1: 6, life: .24, lifeV: .1, fin: 0, out: .7 }),
  arc: bit({ cell: CELL.arc, row: R.steel, v0: 1.05, v1: .9, add: .18, s0: 2.8, s1: 4.0, life: .22, fin: 0, out: .6, rot: 0, rotV: 1.2 }),
  slash: bit({ cell: CELL.slash, row: R.steel, v0: 1.05, v1: .85, add: .2, s0: 5, s1: 7, life: .28, fin: 0, out: .6 }),
  glow: bit({ cell: CELL.glow, row: R.fire, v0: .8, v1: .5, alpha: .55, add: .85, s0: 5, s1: 8, life: .5, fin: .08, out: .8 }),
  mote: bit({ cell: CELL.ember, row: R.gold, v0: 1, v1: .7, add: .5, s0: .8, s1: .22, life: 1.2, grav: -2.2, turb: .7, fin: .1, out: .45 }),
  hoop: bit({ cell: CELL.dryRing, row: R.pale, v0: 1, v1: .8, add: .10, s0: 2, s1: 8, life: .45, lifeV: .1, mode: FLAT, fin: 0, out: .8 }),
  // 피와 먹
  drop: bit({ cell: CELL.dab, vary: 2, row: R.blood, v0: .56, v1: .30, alpha: .92, s0: .75, s1: .42, life: .5, grav: 15, drag: .8, mode: STREAK, stretch: .01, fin: 0, out: .3 }),
  splat: bit({ cell: CELL.splat, vary: 4, row: R.earth, lit: 1, v0: .74, v1: .60, alpha: .62, s0: 1.2, s1: 2.7, life: .42, erode: .75, fin: 0 }),
  stain: bit({ cell: CELL.splat, vary: 4, row: R.blood, v0: .22, alpha: .50, s0: 1.7, s1: 2.5, life: 8, mode: FLAT, erode: .45, fin: .02 }),
  soot: bit({ cell: CELL.splat, vary: 4, row: R.earth, v0: .17, alpha: .60, s0: 4, s1: 5, life: 7, mode: FLAT, erode: .45, fin: .01 }),
  pit: bit({ cell: CELL.crater, row: R.earth, lit: 1, v0: .80, alpha: .95, s0: 4.4, s1: 5, life: 8, lifeV: .15, mode: FLAT, erode: .35, fin: .01 }),
  shade: bit({ cell: CELL.glow, row: R.smoke, v0: 0, alpha: .62, s0: 3, s1: 4.4, life: .4, lifeV: 0, mode: FLAT, fin: .3, out: .05, rot: 0 }),
  // 물
  crown: bit({ cell: CELL.crown, row: R.water, lit: 1, v0: 1.25, v1: 1.1, alpha: .95, s0: 1.7, s1: 3.6, life: .6, mode: STAND, fin: .04, out: .5, rot: 0 }),
  spray: bit({ cell: CELL.drop, row: R.water, lit: 1, v0: 1.25, alpha: .95, s0: .58, s1: .28, life: .75, grav: 16, mode: STREAK, stretch: .03, fin: 0, out: .3 }),
  foam: bit({ cell: CELL.dust, vary: 4, row: R.water, lit: 1, v0: 1.25, v1: 1.1, alpha: .66, s0: 1.8, s1: 5, life: .9, grav: 3, drag: 1.8, erode: .7, fin: .04, ...up }),
  // 잎과 꽃잎
  leaf: bit({ cell: CELL.leaf, vary: 2, row: R.jade, lit: 1, v0: .84, s0: 1.0, s1: .85, life: 1.4, grav: 1.4, drag: 1, turb: 1, wind: 1, spin: 6, mode: TUMBLE, fin: .06, out: .3 }),
  petal: bit({ cell: CELL.petal, vary: 2, row: R.pale, lit: 1, v0: 1, s0: 1.0, s1: .72, life: 1.9, grav: -.6, turb: 1.1, wind: .2, spin: 3, mode: TUMBLE, fin: .12, out: .35 }),
  // 머리 위의 표시
  shine: bit({ cell: CELL.shine, row: R.gold, v0: .95, v1: .7, alpha: .62, add: .35, s0: 2, s1: 4.4, asp: .5, life: .9, mode: STAND, fin: .22, out: .65, rot: 0 }),
  crest: bit({ cell: CELL.shield, row: R.steel, v0: 1, s0: 1.5, s1: 1.9, life: .8, lifeV: .1, add: .05, fin: .12, out: .4, rot: 0 }),
  dizzy: bit({ cell: CELL.swirl, row: R.gold, v0: 1, alpha: .95, add: .08, s0: 1.7, s1: 2.0, life: 1.1, spin: 7, fin: .12, out: .35 }),
};
// 둘레를 도는 것
G.orbitDust = like(G.puff, { mode: ORBIT, grav: -1.2, life: .95, spin: 6, s0: 1.7, s1: 4 });
G.orbitLeaf = like(G.leaf, { mode: ORBIT, grav: 0, life: 1.1, spin: 6 });
G.orbitDash = like(G.dash, { mode: ORBIT, stretch: .07, life: .5, spin: 8 });
G.orbitWisp = like(G.wisp, { mode: ORBIT, life: 1.8, spin: .8, alpha: .5 });
// 준비 동작 때 모여드는 것
G.gather = bit({ cell: CELL.streak, row: R.gold, v0: .8, v1: 1, add: .45, s0: .50, s1: .22, life: .42, lifeV: .15, mode: SEEK, stretch: .06, drag: 1.8, grav: 1.2, fin: .2, out: .15 });
