// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 늘 보이는 싸움: 칼과 창이 부딪히는 자리, 발먼지, 물보라, 넘어짐, 부서진 조각, 돌격, 쓰러지는 장수.
// 작고 또렷하게. 큰 그림은 돌격과 장수가 쓰러질 때만 쓴다. 첫 인자 fx는 FX, 자리와 빠르기는 m
import { R, MAN, S, F, TAU, rnd, rr, rs, wetAt } from './core.js';
import { CELL, like } from './bits.js';
import { G } from './matter.js';
import { PIECE } from './solids.js';

const HIT = MAN * .70, HEAD = MAN * 1.06;                  // 맞는 높이, 머리 위
const M = {
  cut: like(G.arc, { cell: CELL.slash, row: R.sun, v0: 1, v1: .95, s0: 2.6, s1: 3.9, life: .17, alpha: 1, add: .22, rotV: 0 }), cutE: like(G.arc, { cell: CELL.slash, row: R.steel, v0: 1, v1: .95, s0: 2.6, s1: 3.9, life: .17, alpha: 1, add: .22, rotV: 0 }),
  poke: like(G.dash, { s0: .46, s1: .12, life: .17, stretch: .085, add: .22 }), tick: like(G.glint, { s0: 2.0, s1: .7, life: .16 }), heavy: like(G.burst, { s0: 2.6, s1: 5.4, life: .22, add: .4 }), flash: like(G.star, { row: R.sun, s0: 5, s1: 2, life: .2 }),
  foot: like(G.dust, { s0: .85, s1: 2.3, life: .75, alpha: .44, wind: .5 }), hoof: like(G.puff, { s0: 1.2, s1: 3.6, life: .95, alpha: .60 }), clod: like(G.chunk, { s0: .42, s1: .36, life: .8 }), plume: like(G.puff, { s0: 2.0, s1: 7.2, life: 1.55, alpha: .60, erode: .9, drag: 1.7 }), haze: like(G.puff, { s0: 1.5, s1: 4.2, life: 1.0, alpha: .46, erode: .85, drag: 2 }),
  wave: like(G.puff, { s0: 1.9, s1: 6.0, life: 1.25, alpha: .70, erode: .85, drag: 2.3 }), gust: like(G.dash, { s0: .55, s1: .12, life: .42, stretch: .10, add: .12, v0: .95 }),
  dirt: like(G.drop, { row: R.earth, v0: .36, v1: .22, s0: 1.0, s1: .5, life: .7 }), flag: like(G.rag, { s0: 2.1, s1: 1.9, life: 2.1 }), flagB: like(G.rag, { s0: 2.1, s1: 1.9, life: 2.1, row: R.blue, v0: .56 }), mote: like(G.mote, { s0: .7, s1: .2 }),
  white: like(G.spray, { life: .55 }), rip: like(G.hoop, { row: R.water, lit: 1, v0: 1.1, v1: 1, add: 0, s0: 1.2, s1: 4.2, life: .6 }),
};
const blood = (fx, x, y, z, dx, dz, n, k = 1) => fx.bleed(x, y, z, dx, dz, n, k);

// 병사 하나의 공격이 들어맞는 순간. kind 0 칼 1 창 3 기병, (dx, dz) 겨눈 쪽, 자리는 두 사람 사이
export function strike(fx, wait, x, z, dx, dz, kind, team, high = kind === 3) {
  const y = fx.h(x, z) + HIT * (high ? 1.35 : 1), g = fx.glow, right = dx >= 0 ? -1.15 : 1.15, u = rnd();
  if (kind === 1) g.put(M.poke, Math.max(0, wait - .05), x - dx * 1.1, y + rs(.15), z - dz * 1.1, dx * 16, rs(.6), dz * 16, rr(.85, 1.2)); else g.put(team ? M.cutE : M.cut, Math.max(0, wait - .07), x - dx * .25, y + rs(.2), z - dz * .25, dx * 1.5, 0, dz * 1.5, kind === 3 ? 1.35 : rr(.85, 1.15), right + rs(.75));
  if (u < .55) g.put(M.tick, wait, x + rs(.2), y + rs(.3), z + rs(.2), 0, 0, 0, rr(.7, 1.2)); for (let i = 1 + rnd() * 4.4 | 0; i > 0; i--) g.put(G.spark, wait, x, y + .2, z + .3, dx * rr(1, 6) + rs(3.4), rr(.8, 5.4), dz * rr(1, 6) + rs(3), rr(.65, 1.15));
  if (u > .68) blood(fx, x + dx * .3, y, z + dz * .3, dx, dz, 1 + rnd() * 1.6, .85); if (rnd() < .20) fx.foot(x + rs(.6), z + rs(.4), dx, dz);
}
// 여러 사람이 한꺼번에 부딪힘(계산이 알려 주는 clash). n은 그 순간의 사람 수
export function clash(fx, x, y, z, n = 3) {
  const m = Math.min(n, 10), w = Math.min(2.4, .4 + m * .22), g = fx.glow; if (n >= 8) return parry(fx, x, y, z); if (rnd() < .16 + m * .05) fx.foot(x + rs(w), z + rs(w), rs(1), rs(1));
  for (let i = m * .6 + rnd() | 0; i > 0; i--) g.put(G.spark, rnd() * .05, x + rs(w), y + .5 + rs(.4), z + rs(w * .7), rs(5), rr(1, 6), rs(4), rr(.7, 1.2));
}
// 장수끼리 무기가 맞부딪힘: 별빛 하나와 둥글게 튀는 불꽃
export function parry(fx, x, y, z) {
  const g = fx.glow; y += .5; g.put(M.flash, 0, x, y, z, 0, 0, 0, 1, rs(.4)); g.put(M.heavy, 0, x, y, z, 0, 0, 0, .8); for (let i = 0; i < 15; i++) { const a = rnd() * TAU, v = rr(5, 13); g.put(G.spark, 0, x, y, z, Math.cos(a) * v, Math.sin(a) * v * .7 + 2.4, rs(4), rr(.9, 1.5)); } fx.low.put(G.hoop, 0, x, 0, z, 0, 0, 0, .55); for (let i = 0; i < 3; i++) fx.foot(x + rs(.9), z + rs(.7), rs(2), rs(2));
}

// ───────── 먼지와 물
export function dust(fx, x, z, s = 1) {
  if (wetAt(x, z)) return splash(fx, x, z, Math.min(1.3, .25 + s * .4)); const y = fx.h(x, z), n = 1 + s * 2.6; for (let i = 0; i < n; i++) fx.soft.put(s > .8 ? M.hoof : M.foot, rnd() * .06, x + rs(.3 + s * .5), y + .35, z + rs(.3 + s * .4), rs(1.6 + s), rr(.3, .8 + s * .3), rs(1.3 + s), rr(.75, 1.05) * (.75 + s * .16));
  if (s > .9) for (let i = 0; i < s * 3; i++) fx.soft.put(M.clod, 0, x + rs(.5), y + .2, z + rs(.5), rs(3.4), rr(2.6, 4.6 + s), rs(3), rr(.8, 1.4));
}
export function foot(fx, x, z, vx, vz) { const wet = wetAt(x, z); if (wet) return splash(fx, x, z, .15); fx.soft.put(M.foot, 0, x, fx.h(x, z) + .25, z, vx * .5 + rs(.5), rr(.2, .7), vz * .5 + rs(.5), rr(.8, 1.15)); }
// 달리는 사람과 말의 발밑
export function step(fx, x, z, vx, vz, cav) { const y = fx.h(x, z); if (cav) { fx.soft.put(M.hoof, 0, x - vx * .06, y + .4, z - vz * .06, vx * .30 + rs(.6), rr(.4, 1.1), vz * .30 + rs(.6), rr(.7, 1.05)); if (rnd() < .4) fx.soft.put(M.clod, 0, x, y + .15, z, -vx * .2 + rs(1.2), rr(2.4, 4.8), -vz * .2 + rs(1.2), 1); } else fx.soft.put(M.foot, 0, x, y + .22, z, vx * .25 + rs(.4), rr(.2, .55), vz * .25 + rs(.4), rr(.6, .9)); }
export function plume(fx, x, z, vx, vz, cav) { const y = fx.h(x, z); fx.soft.put(cav ? M.plume : M.haze, rnd() * .05, x - vx * .10 + rs(.5), y + .5, z - vz * .10 + rs(.4), vx * .22 + rs(.9), cav ? rr(1.0, 2.5) : rr(.5, 1.2), vz * .22 + rs(.8), rr(.75, 1.15)); if (cav && rnd() < .5) fx.soft.put(M.clod, 0, x, y + .15, z, -vx * .25 + rs(1.6), rr(3, 6), -vz * .25 + rs(1.6), rr(.8, 1.3)); }
export function splash(fx, x, z, s = 1) { const y = fx.h(x, z); if (s >= .4) { fx.low.put(M.rip, 0, x, 0, z, 0, 0, 0, .5 + s * .6); fx.soft.put(G.crown, 0, x, y - .05, z, 0, 0, 0, .35 + s * .45); } for (let i = 0; i < 2 + s * 5; i++) fx.glow.put(M.white, rnd() * .04, x + rs(.35 * s), y + .15, z + rs(.3 * s), rs(2.4), rr(1.6, 3 + s * 2.4), rs(2.2), rr(.5, .9)); }

// 장수의 무기가 병사들을 침. s 센 정도(.5~1.6)
export function inkHit(fx, x, y, z, dx = 1, dz = 0, s = 1) {
  const g = fx.glow, X = x + dx * 1.2, Z = z + dz * 1.2; y += MAN * .16; g.put(G.splat, 0, X, y, Z, dx * 2, .3, dz * 2, .7 + s * .55); g.put(M.flash, 0, X, y + .2, Z, 0, 0, 0, .7 + s * .35, rs(.5)); if (s > .8) g.put(M.heavy, 0, X, y, Z, 0, 0, 0, .55 + s * .35);
  for (let i = 0; i < 5 + s * 6; i++) g.put(G.spark, 0, X, y, Z, dx * rr(3, 14) + rs(5), rr(1, 8), dz * rr(3, 14) + rs(4), rr(.8, 1.5)); blood(fx, X, y, Z, dx, dz, 2 + s * 3, 1.15);
  for (let i = 0; i < 2 + s * 2; i++) fx.soft.put(M.hoof, 0, X + rs(.8), y - MAN * .5, Z + rs(.6), dx * rr(2, 6) + rs(2), rr(.4, 1.4), dz * rr(2, 6) + rs(2), rr(.6, .95)); for (let i = 0; i < s * 2.4; i++) fx.soft.put(M.clod, 0, X, y - MAN * .5, Z, dx * 4 + rs(3), rr(3, 6), dz * 4 + rs(3), 1); if (rnd() < s * .5) debris(fx, X, y, Z, dx, dz, .7);
}
// 핏방울과 먹물 몇 점. 작게
export function bleed(fx, x, y, z, dx, dz, n = 2, k = 1) { for (let i = n + rnd() | 0; i > 0; i--) fx.glow.put(G.drop, rnd() * .03, x + rs(.2), y + rs(.25), z + rs(.2), dx * rr(1.6, 6) + rs(2.2), rr(1.4, 5), dz * rr(1.6, 6) + rs(2), k * rr(.55, 1.05)); }
// 몸이 땅에 떨어지거나 쓰러짐
export function fall(fx, x, z, s = 1) { if (wetAt(x, z)) return splash(fx, x, z, .7 * s); const y = fx.h(x, z); for (let i = 0; i < 1.4 + s * 1.6; i++) fx.soft.put(M.hoof, 0, x + rs(.5), y + .3, z + rs(.4), rs(2.6), rr(.3, .9), rs(2.2), rr(.55, .8) * (.6 + s * .4)); if (rnd() < .6 * s) fx.soft.put(M.clod, 0, x, y + .15, z, rs(2.6), rr(2.4, 4.6), rs(2.4), 1); }
// 목숨을 잃은 자리의 짧은 자국
export function perish(fx, x, z, dx = 0, dz = 0) { if (wetAt(x, z)) return splash(fx, x, z, .6); fall(fx, x, z, .7); fx.low.put(G.stain, .1, x, 0, z, 0, 0, 0, rr(.55, .85)); blood(fx, x, fx.h(x, z) + HIT, z, dx, dz, 2); if (!fx.hits && rnd() < .30) debris(fx, x, fx.h(x, z) + 1.4, z, dx, dz, .8); if (rnd() < .10) fx.soft.put(rnd() < .5 ? M.flag : M.flagB, 0, x, fx.h(x, z) + HEAD, z, rs(2), rr(3, 5), rs(2), .6); }
// 부서진 방패, 투구, 창대가 날아가 튀고 눕는다
export function debris(fx, x, y, z, dx = 0, dz = 0, s = 1, t = 0) { for (let n = s * 1.4 + rnd() | 0; n > 0; n--) { const u = rnd(), k = u < .16 ? PIECE.SHIELD : u < .50 ? PIECE.HALF : u < .70 ? PIECE.HELM : PIECE.STICK, vx = dx * rr(1.5, 5.5) + rs(2.8), vz = dz * rr(1.5, 5.5) + rs(2.6); toss(fx, k, t, x, y, z, vx, rr(4.4, 9), vz, rr(.85, 1.1) * (u < .5 ? .84 : 1), .04, 3.6); } }
// 조각 하나를 던진다. 떨어질 자리를 미리 셈해 그 높이에 눕히고, 물이면 물방울을 튀긴다(18은 solids.js 셰이더의 중력)
export function toss(fx, k, t, x, y, z, vx, vy, vz, size, lift, life) {
  const h = fx.h(x + vx * .8, z + vz * .8), T = (vy + Math.sqrt(vy * vy + 36 * Math.max(0, y - h))) / 18, X = x + vx * T, Z = z + vz * T; fx.so.toss(k, t, x, y, z, vx, vy, vz, size, fx.h(X, Z) + lift, life);
  if (wetAt(X, Z)) fx.later(t + T, () => splash(fx, X, Z, .35));
}

// ───────── 큰 순간
// 돌격한 대가 부딪히는 순간. (dx, dz) 달려온 쪽, p 센 정도(보병 .6, 기병 1.2)
export function charge(fx, x, z, dx, dz, p = 1) {
  const y = fx.h(x, z), wet = wetAt(x, z), n = 15 * p; fx.stamp('bow', x - dx * 2, z - dz * 2, dx, dz, { box: [3, 0, 7 + 2 * p, 5.5 + 1.6 * p], P: [6 + 2.4 * p, 5 + 1.6 * p, .92, R.pale], life: .62 }); fx.glow.put(M.heavy, 0, x, y + HIT, z, 0, 0, 0, .9 + .5 * p);
  for (let i = 0; i < n; i++) { const s = rs(4 * p + 1.4), b = -Math.abs(s) * .3, X = x + dx * b - dz * s, Z = z + dz * b + dx * s, v = rr(3.4, 12); if (wet) { splash(fx, X, Z, rr(.5, 1.1)); continue; } fx.soft.put(M.wave, rnd() * .07, X, y + .5, Z, dx * v - dz * s * .5, rr(.7, 2.8), dz * v + dx * s * .5, rr(.65, 1) * (.75 + p * .2)); }
  if (!wet) for (let i = 0; i < 14 * p; i++) fx.soft.put(G.chunk, 0, x + rs(3), y + .3, z + rs(3), dx * rr(2, 11) + rs(3), rr(3.4, 9), dz * rr(2, 11) + rs(3), rr(.6, 1.1)); for (let i = 0; i < 6 * p; i++) fx.soft.put(G.splinter, 0, x + rs(2), y + HIT, z + rs(3), dx * rr(2, 10) + rs(4), rr(4, 9), dz * rr(2, 10) + rs(4), rr(.7, 1.1));
  for (let i = 0; i < 16 * p; i++) fx.glow.put(M.gust, rnd() * .06, x - dx * 2 + rs(1), y + rr(.4, MAN * 1.2), z + rs(3.6 * p + 1), dx * rr(14, 28), rs(1), dz * rr(14, 28), rr(.6, 1.1)); for (let i = 0; i < 10 * p; i++) fx.glow.put(G.spark, 0, x + rs(1), y + HIT, z + rs(3), dx * rr(2, 14) + rs(5), rr(1, 8), rs(6), rr(.9, 1.5)); debris(fx, x, y + HIT, z, dx, dz, 1.6 * p);
}
// 장수가 쓰러짐: 하늘을 가르는 붉은 칼빛 한 획과 크게 파헤쳐지는 땅
export function down(fx, x, z, team = 0) {
  const y = fx.h(x, z); fx.stamp('stroke', x, z, 1, 0, { P: [24 * S, 4.8 * S, (rnd() < .5 ? -1 : 1) * rr(.38, .60), R.blood], Q: [MAN * 1.5], life: 1.0 }); fx.stamp('burst', x, z, 1, 0, { box: [0, 0, 8.4, 8.4], P: [8, R.blood, .42, .85], life: 3 }); fx.stamp('ring', x, z, 1, 0, { box: [0, 0, 16, 16], P: [14.5, 1.3, R.blood, 0], Q: [.1, 2.4, 1], life: .9 }); fx.glow.put(M.heavy, 0, x, y + MAN, z, 0, 0, 0, 2.6); fx.glow.put(M.flash, 0, x, y + MAN, z, 0, 0, 0, 2.4);
  for (let i = 0; i < 8; i++) fx.soft.put(team ? M.flag : M.flagB, rnd() * .1, x + rs(1.4), y + HEAD, z + rs(1), rs(6), rr(4, 10), rs(5), rr(.8, 1.2)); for (let i = 0; i < 20; i++) { const a = rnd() * TAU, v = rr(3, 9); fx.glow.put(i % 3 ? M.dirt : G.drop, 0, x, y + MAN * .8, z, Math.cos(a) * v, rr(3, 10), Math.sin(a) * v, rr(.8, 1.5)); }
  fx.soft.puff(18, M.wave, 0, x, y + .5, z, 1.2, 13, .8, 3.4, 1); for (let i = 0; i < 20; i++) { const a = rnd() * TAU, v = rr(4, 13); fx.glow.put(G.spark, 0, x, y + MAN * .8, z, Math.cos(a) * v, rr(2, 10), Math.sin(a) * v, rr(1, 1.7)); } debris(fx, x, y + MAN * .7, z, 0, 0, 2.4);
}
// 되살아난 병사 곁의 빛
export function rise(fx, x, z) { const y = fx.h(x, z); fx.soft.put(SHINE, 0, x, y - .1, z, 0, 0, 0, 1); for (let i = 0; i < 4; i++) fx.fire.put(M.mote, rnd() * .3, x + rs(.6), y + rr(.2, 1.2), z + rs(.4), 0, rr(1.6, 3.2), 0, rr(.8, 1.3)); fx.low.put(GOLDRING, 0, x, 0, z, 0, 0, 0, 1); }
const SHINE = like(G.shine, { s0: 4, s1: 6.4, life: .9, alpha: .7 }), GOLDRING = like(G.hoop, { row: R.gold, s0: .8, s1: 3.6, life: .6 });

// ───────── 병사의 상태가 바뀌는 것을 보고 스스로 붙인다. 매 프레임 한 번
const RUN = 2, SHOOT = 4, AIR = 6, DOWN = 7, FLEE = 9, DEAD = 10, GONE = 11, BOW = 2, CAV = 3, horsed = (r, i) => r.type[i] === CAV || r.mount?.[i] === 1;
export class Watch {
  constructor() { this.st = new Uint8Array(1024); this.at = new Int32Array(1024); this.sd = new Float32Array(1024); this.round = null; this.t = 0; this.bud = 0; this.aid = 0; this.sq = new Map(); }
  clear() { this.round = null; }
  // ox 구역이 놓인 x, tick 화면이 보여 주는 때
  look(fx, r, ox, tick) {
    const n = Math.min(r.n, 1024), st = r.st, L = this.st, A = this.at, now = F.uT.value, sd = this.sd, ford = r.ground?.ford > 0 ? r.ground.ford : 0; if (this.round !== r) { this.round = r; this.t = now; this.sq.clear(); for (let i = 0; i < n; i++) { L[i] = st[i]; A[i] = r.atT?.[i] ?? 0; sd[i] = rnd() * 6; } this.squads(fx, r, ox, true); return; }
    const dt = Math.min(.1, now - this.t); this.t = now; if (dt <= 0) return; this.bud = Math.min(16, this.bud + dt * 340); let hits = 26;
    for (let i = 0; i < n; i++) {
      const a = L[i], b = st[i]; if (a !== b) { L[i] = b; const x = r.x[i] + ox, z = r.z[i], wet = ford && Math.abs(r.x[i]) < ford && !wetAt(x, z);
        if (a === AIR && (b === DOWN || b === DEAD)) { wet ? splash(fx, x, z, .7) : fall(fx, x, z, 1.1); if (!wet) fx.later(.25, () => fall(fx, x + r.vx[i] * .12, z, .5)); if (b === DEAD) fx.low.put(G.stain, 0, x, 0, z, 0, 0, 0, rr(.5, .8)); } else if (b === DEAD && a !== DOWN) perish(fx, x, z, r.vx[i] * .2, r.vz[i] * .2);
        else if (a === DEAD && b !== GONE) rise(fx, x, z); else if (b === AIR) { const y = fx.h(x, z); fx.soft.put(M.hoof, 0, x, y + .4, z, r.vx[i] * .3, .8, r.vz[i] * .3, .8); if (!fx.hits) { if (rnd() < .5) fx.glow.put(M.gust, 0, x, y + 1, z, r.vx[i] * 1.6, 9, r.vz[i] * 1.6, .7); if (rnd() < .22) debris(fx, x, y + 1.4, z, 0, 0, .75); } } }
      if (r.atT && r.atT[i] !== A[i]) { A[i] = r.atT[i]; const v = r.vic?.[i] ?? -1, ty = r.type[i]; if (!fx.hits && v >= 0 && ty !== BOW && b !== SHOOT && hits > 0) { hits--; const foe = v < r.n ? null : r.offs?.[v - r.n], X = foe ? foe.x : r.x[v], Z = foe ? foe.z : r.z[v], ux = X - r.x[i], uz = Z - r.z[i], l = Math.hypot(ux, uz) || 1; strike(fx, Math.max(0, (r.hitAt[i] - tick) / 30), r.x[i] + ox + ux * .62, r.z[i] + uz * .62 + .15, ux / l, uz / l, ty, r.team[i], horsed(r, i)); } }
      if (b === RUN || b === FLEE) { const vx = r.vx[i], vz = r.vz[i], cav = horsed(r, i); if ((sd[i] -= Math.sqrt(vx * vx + vz * vz) * dt) < 0) { sd[i] = cav ? rr(1.6, 3.2) : rr(3.2, 7.4); if (this.bud > 1) { this.bud--; const x = r.x[i] + ox, z = r.z[i]; if (wetAt(x, z) || ford && Math.abs(r.x[i]) < ford) splash(fx, x, z, cav ? .5 : .15); else { const S = r.sqs?.[r.sq?.[i]], sp = Math.hypot(vx, vz) || 1, dx = S ? r.x[i] - S.cx : 0, dz = S ? z - S.cz : 0, edge = (dx * vx + dz * vz) / sp < -2.6 || dz > (cav ? 5 : 4); if (edge && sp > (cav ? 4 : 2.6)) plume(fx, x, z, vx, vz, cav); else if (rnd() < .45) step(fx, x, z, vx, vz, cav); } } } }
    }
    this.squads(fx, r, ox, false);
  }
  // 돌격, 장수의 돌진과 쓰러짐
  squads(fx, r, ox, first) {
    for (let t = 0; t < 2; t++) {
      const Q = r.squads?.[t]; if (Q) for (const s of Q) { let w = this.sq.get(s); if (!w) this.sq.set(s, w = { chg: s.chgT }); if (s.chgT !== w.chg) { w.chg = s.chgT; if (!first && !fx.hits && r.tick - s.chgT < 9) charge(fx, s.ax + s.ux + ox, s.az, s.ux, s.uz, s.type === CAV || s.mv === CAV ? 1.2 : .62); } }
      const O = r.off?.[t]; if (O) for (const o of O) { let w = this.sq.get(o); if (!w) this.sq.set(o, w = { dead: o.hp <= 0, dash: o.dashT }); if (o.hp <= 0 !== w.dead) { w.dead = o.hp <= 0; if (!first && w.dead) down(fx, o.x + ox, o.z, t); } if (o.dashT !== w.dash) { w.dash = o.dashT; if (!first && r.tick - o.dashT < 6 && o.st !== 'cast') rush(fx, o.x + ox, o.z, o.fx ?? (t ? -1 : 1), o.fz ?? 0); } }
    }
  }
}
// 장수의 짧은 돌진: 뒤로 밀려나는 먼지와 앞으로 뻗는 바람 줄기
export function rush(fx, x, z, dx, dz) { const y = fx.h(x, z); fx.stamp('bow', x, z, dx, dz, { box: [2, 0, 6, 4.4], P: [5.4, 3.6, .85, R.pale], life: .45 }); for (let i = 0; i < 10; i++) fx.soft.put(M.hoof, rnd() * .08, x - dx * rr(0, 1.4) + rs(.6), y + .4, z - dz * rr(0, 1.4) + rs(.6), dx * rr(-3, 4) + rs(3), rr(.6, 1.8), dz * rr(-3, 4) + rs(3), rr(.7, 1.05)); for (let i = 0; i < 12; i++) fx.glow.put(M.gust, rnd() * .12, x - dx * rr(0, 3) - dz * rs(1.8), y + rr(.5, MAN * 1.6), z - dz * rr(0, 3) + dx * rs(1.8), dx * rr(18, 30), rs(.6), dz * rr(18, 30), rr(.6, 1.1)); }

// 응원이 이어지는 동안 우리 병사들 머리 위와 발밑에 작은 표시가 뜬다. until은 { gomu, cheolbyeok, jilpung, indeok }가 끝나는 시각
const A = {
  gomu: like(G.flame, { cell: CELL.tongue, vary: 2, row: R.sun, v0: 1, v1: .9, s0: 1.0, s1: 1.7, asp: .62, life: .75, fps: 0, wind: .4, add: .12, fin: .18, out: .4 }), cheolbyeok: like(G.crest, { s0: 1.0, s1: 1.35, row: R.steel, life: .8 }),
  gust: like(G.dash, { row: R.spirit, s0: .8, s1: .2, life: .4, stretch: .11, add: .12, v0: .95 }), indeok: like(G.star, { row: R.gold, s0: 1.5, s1: .5, life: .7, add: .3 }),
};
export function cheer(fx, r, ox, t, until, dt) {
  const now = F.uT.value, n = Math.min(r.n, 1024); for (const id in until) { const e = until[id]; if (now > e.t) continue; e.a += dt * (id === 'jilpung' ? 26 : id === 'indeok' ? 24 : id === 'cheolbyeok' ? 22 : 34);
    while (e.a >= 1) { e.a--; let i = -1; for (let k = 0; k < 8; k++) { const q = rnd() * n | 0; if (r.team[q] === t && (r.st[q] < 5 || r.st[q] > 11)) { i = q; break; } } if (i < 0) break; const x = r.x[i] + ox, z = r.z[i], cav = horsed(r, i), y = fx.h(x, z), top = y + (cav ? MAN * 1.46 : HEAD), vx = r.vx[i], vz = r.vz[i];
      if (id === 'gomu') fx.fire.put(A.gomu, 0, x, top, z, vx, .3, vz, rr(.85, 1.2)); else if (id === 'cheolbyeok') fx.glow.put(A.cheolbyeok, 0, x, top + .45, z, vx, .15, vz, 1); else if (id === 'indeok') fx.glow.put(A.indeok, 0, x + rs(.4), top + rr(-.4, .5), z, vx, .6, vz, rr(.8, 1.2));
      else { const d = Math.abs(vx) > .4 ? Math.sign(vx) : t ? -1 : 1; fx.glow.put(A.gust, 0, x - d * 2.2, y + rr(.4, MAN), z + rs(.3), d * rr(13, 20), 0, rs(.5), rr(.8, 1.2)); } } }
}
