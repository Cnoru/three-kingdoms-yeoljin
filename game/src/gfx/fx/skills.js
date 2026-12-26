// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 무장기 24개의 그림. 규칙(battle/cast.js)이 실제로 쓸고 지나가는 자리와 시각을 그대로 따라간다.
// 저마다 큰 모양 하나, 땅의 자국 하나, 많은 잔 조각, 짧은 빛 하나. 땅의 자국이 가장 늦게 사라진다.
//   CAST[id](fx, c)   c = { x, z 쓴 자리, dx, dz 겨눈 쪽, ax, az 겨눈 곳, k shape, team, off 장수 }. 자리와 거리는 m
//   HIT[el](fx, e)    맞은 자리 하나(rain은 떨어진 자리)
import { R, TAU, rnd, rr, rs, easeOut, clamp01, smooth, Fence, pen } from './core.js';
import { CELL, like } from './bits.js';
import { G } from './matter.js';
import { BIG } from './solids.js';
import { swath } from './kits-f.js';
import { HERD } from '../../battle/area.js';

const ARC = 7 / 30, RING = 8 / 30, RAD = Math.PI / 180;    // 부채꼴과 둘레 기술이 다 퍼지는 시간
// 색을 바꾼 재료
const tone = (g, row, o) => like(g, { row, lit: 0, ...o });
const Q = {
  blueDash: tone(G.dash, R.blue, { v1: .62 }), bluePuff: tone(G.puff, R.ice, { v0: .86, v1: .62, alpha: .62 }), blueStar: tone(G.star, R.ice), blueSlash: tone(G.slash, R.ice, { s0: 6, s1: 8 }), blueSpark: tone(G.spark, R.blue),
  sunDash: tone(G.dash, R.sun, { v1: .55 }), sunStar: tone(G.star, R.sun, { s0: 8, s1: 3, life: .3 }), redDash: tone(G.dash, R.blood, { v1: .55 }), redSpark: tone(G.spark, R.blood), redPuff: tone(G.puff, R.blood, { v0: .60, v1: .34, alpha: .5 }), redStar: tone(G.star, R.blood, { s0: 7, s1: 3 }),
  jadeDash: tone(G.dash, R.jade, { v1: .55, life: .36 }), jadePuff: tone(G.puff, R.jade, { v0: .82, v1: .50, alpha: .50 }), jadeMote: tone(G.mote, R.jade), jadeStar: tone(G.star, R.jade, { s0: 5, s1: 2 }), jadePetal: like(G.petal, { row: R.jade, v0: .95 }), jadeShine: tone(G.shine, R.jade), jadeSlash: tone(G.slash, R.jade, { s0: 5, s1: 7 }),
  paleDash: tone(G.dash, R.pale, { v1: .62, life: .32 }), paleSpark: tone(G.spark, R.pale), steelDash: tone(G.dash, R.steel, { v1: .7, life: .3 }), steelSpark: tone(G.spark, R.steel, { v1: .8 }),
  windDash: tone(G.dash, R.spirit, { v1: .7, life: .4 }), windOrbit: tone(G.orbitDash, R.spirit, { v1: .7 }), windPuff: tone(G.puff, R.spirit, { v0: .95, v1: .74, alpha: .42 }),
  boltSpark: tone(G.spark, R.bolt, { v1: .72, life: .4 }), boltBurst: tone(G.burst, R.bolt, { s0: 5, s1: 12, life: .22 }), boltStar: tone(G.star, R.bolt, { s0: 10, s1: 4, life: .22 }), stormPuff: tone(G.orbitDust, R.bolt, { v0: .22, v1: .12, alpha: .46, s0: 3.6, s1: 6.4, life: 1.3, spin: 1 }),
  mistPuff: tone(G.puff, R.poison, { v0: .88, v1: .46, alpha: .58, life: 1.6 }), mistOrbit: tone(G.orbitDust, R.poison, { v0: .80, v1: .36, alpha: .46, s0: 3, s1: 7.4, life: 2.6, spin: .4, grav: -.5 }), ghost: tone(G.shine, R.poison, { v0: 1, alpha: .72, s0: 2.6, s1: 4.6, life: 1.5, add: .4 }), ghostOrb: tone(G.orbitDust, R.poison, { cell: CELL.shine, vary: 1, v0: 1, v1: .8, alpha: .85, s0: 2.4, s1: 3, asp: .5, life: 2.1, spin: 1.1, erode: 0, out: .4, add: .4, rot: 0, rotV: 0, grav: -.3 }), bubble: tone(G.mote, R.poison, { cell: CELL.hoop, v0: 1, v1: .9, add: .15, s0: .7, s1: 1.9, life: 1.2, out: .08 }),
  goldMote: G.mote, goldStar: tone(G.star, R.gold, { s0: 6, s1: 2, life: .34 }), goldShine: G.shine, goldBurst: tone(G.burst, R.gold, { s0: 7, s1: 15, life: .3 }), redFlame: tone(G.shine, R.sun, { s0: 1.8, s1: 3.4, asp: .55, cell: CELL.tongue, vary: 2, alpha: .95, add: .15, life: .7 }),
  waterStreak: tone(G.dash, R.water, { v0: 1.1, v1: .9, add: .1 }), palePuff: tone(G.puff, R.pale, { v0: .92, v1: .70, alpha: .5 }), bigPuff: like(G.puff, { s0: 2.6, s1: 8, life: 1.5 }), fireStreak: tone(G.dash, R.fire, { s0: 3.4, s1: 2.6, life: .13, lifeV: 0, stretch: .055, add: .35, fin: .02, out: .02, v1: .9 }), bigFlame: like(G.flame, { s0: 4.2, s1: 8.2, life: 1.0, asp: .56 }), tinyFlame: like(G.flame, { s0: 1.6, s1: 3, life: .7 }),
  roarPuff: like(G.puff, { s0: 1.6, s1: 5, life: .8, alpha: .62 }), bannerPetal: G.petal, pinkPetal: like(G.petal, { row: R.pink, v0: .9 }), swirlBig: tone(G.dizzy, R.poison, { s0: 1.9, s1: 2.4, life: 1.5, v0: 1.1 }),
};
export { Q };

// ───────── 함께 쓰는 손놀림
const side = (c, d, s) => [c.x + c.dx * d - c.dz * s, c.z + c.dz * d + c.dx * s];
function ringDust(fx, x, z, r, n, v, g = G.puff, k = 1, up = 1.6, wait = 0) { for (let i = 0; i < n; i++) { const a = (i + rnd() * .8) / n * TAU, c = Math.cos(a), s = Math.sin(a), q = v * rr(.7, 1.1), X = x + c * r, Z = z + s * r; fx.soft.put(g, wait + rnd() * .04, X, fx.h(X, Z) + .5, Z, c * q, up * rr(.3, 1), s * q, k * rr(.8, 1.2)); } }
function clods(fx, x, z, r, n, v, u0, u1, k = 1, wait = 0) { const y = fx.h(x, z) + .3; for (let i = 0; i < n; i++) { const a = rnd() * TAU, q = v * rr(.4, 1); fx.soft.put(G.chunk, wait, x + rs(r), y, z + rs(r), Math.cos(a) * q, rr(u0, u1), Math.sin(a) * q, k * rr(.6, 1.3)); } }
function sparks(fx, g, x, y, z, n, v, u0, u1, k = 1, wait = 0) { for (let i = 0; i < n; i++) { const a = rnd() * TAU, q = v * rr(.35, 1); fx.glow.put(g, wait + rnd() * .03, x, y, z, Math.cos(a) * q, rr(u0, u1), Math.sin(a) * q, k * rr(.7, 1.3)); } }
function embers(fx, x, y, z, r, n, v, u0, u1, g = G.cinder, k = 1, wait = 0) { for (let i = 0; i < n; i++) { const a = rnd() * TAU, q = v * rr(.2, 1); fx.fire.put(g, wait + rnd() * .05, x + rs(r), y, z + rs(r), Math.cos(a) * q, rr(u0, u1), Math.sin(a) * q, k * rr(.6, 1.3)); } }
// 불덩이가 터진다. s는 반지름쯤(m)
function blast(fx, x, z, s, wait = 0, soot = true) {
  const y = fx.h(x, z), k = s / 3.6; fx.fire.put(G.boom, wait, x, y + s * .55, z, 0, .5, 0, k * 1.15); embers(fx, x, y + .6, z, s * .2, s * 4, s * 1.7, 4, 12, G.cinder, 1, wait); for (let i = 0; i < s; i++) fx.soft.put(G.smoke, wait + rr(.15, .32), x + rs(s * .4), y + rr(1.2, 2.2), z + rs(s * .4), rs(1.6), rr(1, 3), rs(1.2), k * rr(.7, 1.1));
  clods(fx, x, z, s * .3, s * 2, s * 1.5, 5, 11, .9, wait); if (soot) fx.low.put(G.soot, wait, x, 0, z, 0, 0, 0, k * 1.5); fx.soft.puff(s * 2, G.puff, wait, x, y + .5, z, s * .2, s * 3.6, .6, 3, k * .8);
}
// 물이 솟구친다
function geyser(fx, x, z, k, wait = 0) { const y = fx.h(x, z); fx.soft.put(G.crown, wait, x, y - .1, z, 0, 0, 0, k); for (let i = 0; i < 4 * k; i++) fx.glow.put(G.spray, wait, x + rs(.5), y + .5, z + rs(.4), rs(4), rr(3, 9), rs(3), k * rr(.7, 1.2)); }

// ───────── 준비 동작(0.5초): 기운이 모이고, 땅에 고리가 조여 든다
const ROWS = { wind: R.ice, arrow: R.sun, cavalry: R.steel, fire: R.fire, water: R.water, blade: R.pale, rock: R.earth, roar: R.pale, lightning: R.bolt, meteor: R.fire, spirit: R.poison, drum: R.gold, shield: R.steel, heal: R.jade };
export const rowOf = (id, k) => ({ cheongryong: R.jade, cheonha: R.blood, samo: R.steel, pacheon: R.blood, hoecheon: R.spirit, jilpung: R.spirit, indeok: R.pale }[id] ?? (k.tone === 'poison' ? R.venom : R[k.tone]) ?? ROWS[k.el] ?? R.gold);
const GATHER = {}, CLOSE = {}; const gatherOf = row => GATHER[row] ||= like(G.gather, { row });
const NOZONE = new Set(['foe', 'self', 'aid', 'zone', 'call']);      // 땅에 미리 그을 자리가 없는 것
// 무장기가 실제로 때리는 넓이(core.js의 Fence). 적의 예고, 때리는 순간의 테, 그림이 넘지 못하는 울타리가 모두 이것 하나를 쓴다. 계산은 battle의 cast.js, shapes.js, moves.js
const FOOT = 3.4, RUN = 1.4, HOT = 2.2;                                  // 쓴 장수의 발밑(여기까지는 넓이 밖이어도 그린다), 달려가 꿰뚫는 것이 끝에서 더 닿는 거리
const lane = (x, z, dx, dz, L, w, cx = x, cz = z, cr = 0) => new Fence(1, x, z, dx, dz, [L, w], cx, cz, cr), disc = (x, z, r, cx = x, cz = z, cr = 0) => new Fence(0, x, z, 1, 0, [r], cx, cz, cr);
// 겨눈 쪽을 가로지르는 띠, 사방으로 뻗는 갈래(a0는 첫 갈래의 각)
const across = (ax, az, dx, dz, W, w, x, z) => lane(ax + dz * W / 2, az - dx * W / 2, -dz, dx, W, w, x, z, FOOT), starOf = (x, z, a0, s) => { const st = TAU / s.n, a = a0 + (s.n - 1) / 2 * st; return new Fence(3, x, z, Math.cos(a), Math.sin(a), [s.L, s.w, s.n, st], x, z, FOOT); };
export function areaOf(s, x, z, dx, dz, ax, az) {
  switch (s.k) {
    case 'arc': case 'barrage': return new Fence(2, x, z, dx, dz, [s.k === 'arc' ? s.r : s.L, s.a * RAD / 2], x, z, FOOT);
    case 'line': case 'part': return lane(x, z, dx, dz, s.L, s.w, x, z, FOOT); case 'dash': case 'zig': return lane(x, z, dx, dz, s.L + RUN, s.w, x, z, FOOT); case 'fan': return new Fence(3, x, z, dx, dz, [s.L, s.w, s.n, s.a * RAD], x, z, FOOT);
    case 'storm': return lane(x - dx * s.r, z - dz * s.r, dx, dz, s.L + s.r * 2, s.r * 2 * (1 + ((s.n || 1) - 1) * .65), x, z, FOOT);
    case 'wall': return lane(ax + dz * s.W / 2, az - dx * s.W / 2, -dz, dx, s.W, HOT * 2, x, z, FOOT);
    case 'ring': case 'spin': case 'taunt': case 'decoy': case 'zone': return disc(x, z, s.r);
    case 'push': case 'salvo': case 'lunge': return lane(x, z, dx, dz, s.L, s.w, x, z, FOOT); case 'gust': return new Fence(2, x, z, dx, dz, [s.L, s.a * RAD / 2], x, z, FOOT); case 'orbit': case 'quake': case 'dance': case 'ward': return disc(x, z, s.r); case 'smash': return disc(x + dx * s.at, z + dz * s.at, s.r, x, z, FOOT);
    case 'cross': return new Fence(7, x + dx * s.L / 2, z + dz * s.L / 2, dx, dz, [Math.hypot(s.L, s.gap), s.w, 2, 2 * Math.atan2(s.gap, s.L)], x, z, FOOT); case 'converge': return new Fence(7, ax, az, dx, dz, [s.L, s.w, s.n, Math.PI / s.n], x, z, FOOT); case 'lanes': return new Fence(4, x, z, dx, dz, [s.L, s.w, s.n, s.gap], x, z, FOOT); case 'snake': return new Fence(5, x, z, dx, dz, [s.L, s.w, s.amp, s.turns], x, z, FOOT); case 'curve': return new Fence(6, x, z, dx, dz, [s.L, s.w, s.n, s.bow], x, z, FOOT);
    case 'star': return starOf(x, z, Math.atan2(dz, dx), s); case 'slit': case 'belt': return across(ax, az, dx, dz, s.W, s.w, x, z); case 'combo': return new Fence(2, x, z, dx, dz, [s.r[s.r.length - 1], s.a * RAD / 2], x, z, FOOT); case 'stars': return disc(ax, az, s.R, x, z, FOOT); case 'flit': return disc(ax, az, s.jump * 1.4, x, z, FOOT); case 'beasts': return new Fence(2, x, z, dx, dz, [(s.L || HERD.L), HERD.a * RAD / 2], x, z, FOOT);
    case 'rain': case 'field': case 'leap': case 'charm': case 'blink': case 'lob': case 'flood': return disc(ax, az, s.r, x, z, FOOT + 1); case 'bounce': return disc(ax, az, s.jump * 1.4, x, z, FOOT + 1); case 'device': return disc(ax, az, s.R, x, z, FOOT + 1);
  }
  return null;
}
// 사건마다의 넓이. was는 같은 무장기의 바로 앞 울타리
export function areaAt(e, k, was) {
  const s = k.shape, { x, z } = e, to = (w, more = 0) => { const L = Math.hypot(e.tx - x, e.tz - z) || 1; return lane(x, z, (e.tx - x) / L, (e.tz - z) / L, L + more, w, x, z, FOOT); };
  switch (e.t) {
    case 'land': case 'turn': case 'taunt': case 'zone': return disc(x, z, e.r || s.r); case 'charm': return disc(x, z, s.r); case 'blink': return disc(e.tx, e.tz, s.r, x, z, FOOT); case 'bolt': { if (!e.late) return disc(x, z, s.r); const L = Math.hypot(x - e.x0, z - e.z0) || 1; return lane(e.x0, e.z0, (x - e.x0) / L, (z - e.z0) / L, L, e.w); }
    case 'leap': return disc(x, z, FOOT); case 'zig': return to(s.w, RUN); case 'back': return to(s.w || 6, s.ret ? 0 : RUN); case 'part': case 'bar': return lane(x, z, e.dx, e.dz, e.L, e.w, x, z, FOOT);
    case 'storm': return lane(x - e.dx * e.r, z - e.dz * e.r, e.dx, e.dz, e.L + e.r * 2, e.r * 2, x, z, FOOT); case 'wall': return lane(x + e.dz * e.W / 2, z - e.dx * e.W / 2, -e.dz, e.dx, e.W, HOT * 2 + .6);
    case 'barrage': return new Fence(2, x, z, e.dx, e.dz, [e.L, e.a * RAD / 2], x, z, FOOT); case 'wave': case 'shoot': return was;
    case 'push': case 'shot': return lane(x, z, e.dx, e.dz, e.L, e.w, x, z, FOOT); case 'gust': return new Fence(2, x, z, e.dx, e.dz, [e.L, e.a * RAD / 2], x, z, FOOT); case 'swing': return new Fence(2, x, z, e.dx, e.dz, [e.r, e.a * RAD / 2], x, z, FOOT); case 'smash': case 'lob': case 'star1': case 'flood': case 'flit': return disc(x, z, e.r); case 'burst': return e.r > 0 ? disc(x, z, e.r) : null; case 'quake': return disc(x, z, e.r1); case 'orbit': case 'dance': case 'ward': return disc(x, z, e.r || s.r);
    case 'cross': case 'lanes': case 'snake': case 'curve': return areaOf({ ...s, L: e.L, w: e.w }, x, z, e.dx, e.dz, x, z); case 'converge': { const a = (e.a?.[0] ?? 0) + (e.n - 1) / 2 * Math.PI / e.n; return new Fence(7, x, z, Math.cos(a), Math.sin(a), [e.L, e.w, e.n, Math.PI / e.n]); } case 'star': return starOf(x, z, e.a0, e); case 'slit': case 'belt': return lane(x - e.dx * e.W / 2, z - e.dz * e.W / 2, e.dx, e.dz, e.W, e.w);   // 띠의 dx,dz는 이미 띠가 뻗은 쪽이다
   
    case 'strike': return s.r > 0 && e.i >= (e.n || 1) - 1 ? disc(x, z, s.r) : null;
  }
  return null;
}
// 울타리를 땅에 그린다. name은 'zone'(예고)이나 'edge'(때리는 순간)
// 울타리까지의 거리(m). 안쪽이 음수. glsl.js의 zone과 같은 셈이라, 겨눌 때 붉어지는 적병과 땅의 테와 그림이 어긋나지 않는다
export function away(f, X, Z) {
  const m = f.c.x, a = f.b.x, b = f.b.y, c = f.b.z, d = f.b.w, ox = X - f.a.x, oz = Z - f.a.y, x = ox * f.a.z + oz * f.a.w, y = oz * f.a.z - ox * f.a.w, box = (x, y) => { const p = Math.abs(x - a / 2) - a / 2, q = Math.abs(y) - b / 2; return Math.hypot(Math.max(p, 0), Math.max(q, 0)) + Math.min(Math.max(p, q), 0); };
  if (m === 0) return Math.hypot(x, y) - a; if (m === 1) return box(x, y); if (m === 2) { const r = Math.hypot(x, y), e = Math.abs(Math.atan2(y, x)) - b; return Math.max(r - a, e > 0 ? r * Math.sin(Math.min(e, 1.57)) : -r * Math.sin(Math.min(-e, 1.57))); }
  if (m === 5) return Math.max(Math.abs(y - c * Math.sin(TAU * d * x / a) * clamp01(x / 6)) - b / 2, -x, x - a); let e = 1e3;
  for (let i = 0; i < c; i++) { const h = i - (c - 1) / 2, g = h * d; if (m === 4) e = Math.min(e, box(x, y - g)); else if (m === 6) e = Math.min(e, box(x, y - h / Math.max((c - 1) / 2, .5) * d * Math.sin(Math.PI * clamp01(x / a)))); else { const C = Math.cos(g), S = Math.sin(g); e = Math.min(e, box(x * C + y * S + (m === 7 ? a / 2 : 0), y * C - x * S)); } } return e;
}
// 그 울타리를 다 담는 네모 [앞 치우침, 옆 치우침, 앞 반길이, 옆 반폭]
export function boxOf(f, M = 1.6) {
  const m = f.c.x, a = f.b.x, b = f.b.y, c = f.b.z, d = f.b.w, bk = Math.max(0, -Math.cos(b)); return m === 7 || m === 3 && c * d > Math.PI ? [0, 0, (m === 7 ? a / 2 : a) + b / 2 + M, m === 7 && c * d < 2 ? a / 2 * Math.sin(d * (c - 1) / 2) + b / 2 + M : (m === 7 ? a / 2 : a) + b / 2 + M] : m > 3 ? [a / 2, 0, a / 2 + M, (m === 4 ? (c - 1) / 2 * d : m === 5 ? c : d) + b / 2 + M] : m === 0 ? [0, 0, a + M, a + M] : m === 1 ? [a / 2, 0, a / 2 + M, b / 2 + M] : m === 2 ? [a / 2 - bk * a / 2, 0, a / 2 * (1 + bk) + M, a * Math.sin(Math.min(b, Math.PI / 2)) + M] : [a / 2, 0, a / 2 + M, a * Math.sin(Math.min((c - 1) / 2 * d, Math.PI / 2)) + b / 2 + M];
}
function draw(fx, name, f, o) { const b = f.b; fx.stamp(name, f.a.x, f.a.y, f.a.z, f.a.w, { box: boxOf(f), P: [b.x, b.y, b.z, b.w], ...o }); }
// 누가 안에 있었는지 보이게, 때리는 순간 넓이의 끝을 가늘게 긋는다. v는 앞으로 나아가는 빠르기
export const edge = (fx, f, row, { v = 0, stay = .42, wait = 0, alpha = 1 } = {}) => draw(fx, 'edge', f, { Q: [f.c.x, row, v, stay], life: stay + (v ? f.b.x / v : 0), hold: 99, wait, alpha });
// 적의 무장기가 떨어질 자리를 터지기 전에 땅에 긋는다
function foeZone(fx, k, x, z, dx, dz, ax, az, T) {
  const f = areaOf(k, x, z, dx, dz, ax, az); if (f) draw(fx, 'zone', f, { Q: [f.c.x, T], life: T + .16, hold: T });
}
// 장수를 노려 쏘고 던지는 것: 곧게 날아가므로 비켜설 수 있다. 그 길의 폭(m)
export const shoots = h => h?.k === 'foe' && h.w > 0 && (h.by === 'shot' || h.by === 'hook' || h.by === 'leash'), pathW = h => h.w;
export function windUp(fx, id, k, x, z, dx, dz, team, ax = x, az = z) {
  const row = rowOf(id, k), y = fx.h(x, z), aid = k.role === 'aid', T = .5; fx.stamp('ring', x, z, 1, 0, { box: [0, 0, 5.2, 5.2], P: [1.4, .42, row, 0], Q: [2.7, 2, .8], life: T, seed: rnd() });
  if (team && !aid && !NOZONE.has(k.shape.k) && !fx.tells?.has(1, id)) foeZone(fx, k.shape, x, z, dx, dz, ax, az, T); if (team && shoots(k.shape)) fx.tells?.wind(id, k, x, z);      // 적이 쏘려는 길은 벼르는 동안 땅에 붉게 비친다
  const g = gatherOf(row); for (let i = 0; i < 16; i++) { const a = rnd() * TAU, r = rr(3.2, 6), t = rnd() * .24; fx.glow.seek(g, t, x + Math.cos(a) * r, y + rr(.3, 3), z + Math.sin(a) * r, x + rs(.3), y + rr(2.4, 3.4), z + rs(.2), rr(.7, 1.3)); }
  for (let i = 0; i < 7; i++) { const a = rnd() * TAU; fx.soft.orbit(G.orbitDust, rnd() * .22, x, y + .3, z, rr(1, 1.8), rr(2, 2.8), rr(.6, 2), .62, a); } fx.glow.put(aid ? Q.goldStar : G.star, .30, x + dx * 1.2, y + 5.2, z + dz * 1.2, 0, 0, 0, .8, .3);
}

// ───────── 꿰뚫기
export const CAST = {
  // 용담일섬: 장수가 푸르고 흰 바람의 창끝이 되어 달린다
  yongdam(fx, c) {
    const { L, w, v } = c.k, T = L / v, p = fx.piece('comet').at(c.x, c.z, c.dx, c.dz), h = fx.piece('helix').at(c.x, c.z, c.dx, c.dz), g = fx.piece('gash').at(c.x, c.z, c.dx, c.dz, L / 2, 0, L / 2 + 1, 2.2); p.u.uBox.value.set(1, 0, 0, 0); let far = 0, d0 = 0;
    const [sx, sz] = [c.x, c.z]; fx.stamp('ring', sx, sz, 1, 0, { box: [0, 0, 6, 6], P: [5.2, .7, R.ice, 0], Q: [.2, 2.4, 1], life: .55 }); fx.soft.puff(12, G.puff, 0, sx, fx.h(sx, sz) + .5, sz, .8, 12, .6, 2.4, .9); fx.glow.put(Q.blueStar, 0, sx + c.dx, fx.h(sx, sz) + 2.4, sz + c.dz, 0, 0, 0, 2.6);
    fx.run([p, h, g], T + 1.7, (t, dt) => {
      const o = fx.whereIs(c), run = t < T + .06; if (run && o) far = Math.max(far, (o.x - c.x) * c.dx + (o.z - c.z) * c.dz); else if (run) far = Math.min(L, v * t); const k = clamp01((t - T) / .42), D = far + k * 2.6;
      p.t(t, k).P(D + 3.6, 13 * (.35 + .65 * clamp01(far / 9)), 1.75, R.ice).Q(0, 2.1, 0, .10); h.t(t, k).P(8.5 * (.3 + .7 * clamp01(far / 8)), 2.1, 1.7, R.blue).Q(2.1, D + 3.2, 13); g.t(t, smooth(T + .25, T + 1.7, t)).P(far + 1.5, .85, R.ice, 1.1); p.mesh.visible = h.mesh.visible = k < 1;
      for (; d0 < far; d0 += .85) { const s = (rnd() < .5 ? -1 : 1) * rr(.3, w * .42), [X, Z] = side(c, d0, s), Y = fx.h(X, Z), q = Math.sign(s); fx.soft.put(rnd() < .55 ? G.puff : Q.bluePuff, 0, X, Y + .5, Z, c.dx * 5 - c.dz * q * 6, rr(.8, 2.6), c.dz * 5 + c.dx * q * 6, rr(.55, .85)); for (let i = 0; i < 2; i++) fx.glow.put(Q.blueDash, 0, X, Y + rr(.7, 4), Z, c.dx * rr(26, 40), rs(1), c.dz * rr(26, 40), rr(.6, 1.1)); if (rnd() < .5) fx.soft.put(G.chunk, 0, X, Y + .2, Z, c.dx * 5 - c.dz * q * 4, rr(4, 7), c.dz * 5 + c.dx * q * 4, rr(.6, 1)); }
    });
    fx.later(T, () => { const [X, Z] = side(c, far + 2, 0), Y = fx.h(X, Z); fx.stamp('ring', X, Z, 1, 0, { box: [0, 0, 8, 8], P: [7, .9, R.ice, 0], Q: [.15, 2.6, 1], life: .6 }); fx.glow.put(Q.blueStar, 0, X, Y + 2.3, Z, 0, 0, 0, 3.6); fx.glow.put(Q.blueSlash, 0, X, Y + 2.2, Z, 0, 0, 0, 1.2, .5); fx.glow.put(Q.blueSlash, .06, X, Y + 2.2, Z, 0, 0, 0, 1.0, -.7); sparks(fx, Q.blueSpark, X, Y + 2, Z, 20, 15, 1, 10); });
  },
  // 백보천양: 금빛 화살 한 대가 고리를 꿰며 끝까지 간다
  baekbo(fx, c) {
    const { L, v } = c.k, T = L / v, p = fx.piece('comet').at(c.x, c.z, c.dx, c.dz), h = fx.piece('hoops').at(c.x, c.z, c.dx, c.dz), g = fx.piece('gash').at(c.x, c.z, c.dx, c.dz, L / 2, 0, L / 2 + 1, 2); p.u.uBox.value.set(1, 0, 0, 0); let d0 = 1; const [X, Z] = side(c, 1.6, 0), Y = fx.h(X, Z); swath(fx, pen.now, R.sun, { v, cool: .16, life: 1.3, soil: c.stage > 1 ? .4 : .6, lines: .7, light: .55 });
    fx.glow.put(Q.sunStar, 0, X, Y + 2.8, Z, 0, 0, 0, 1.3); fx.glow.put(G.burst, 0, X, Y + 2.8, Z, 0, 0, 0, 1.4); fx.soft.puff(8, G.puff, 0, X, Y + .5, Z, .6, 9, .5, 2, .8);
    fx.run([p, h, g], T + 1.6, t => {
      const D = Math.min(L, v * t), k = clamp01((t - T) / .32); p.t(t, k).P(D + 1.2 + k * 5, 19, 1.35, R.sun).Q(0, 2.5, 0, .02); h.t(t).P(6.2, 2.3, v, R.sun).Q(0, 2.5, L, .52); g.t(t, smooth(T + .2, T + 1.6, t)).P(D, .55, R.sun, 1.2); p.mesh.visible = k < 1; h.mesh.visible = t < T + .5;
      for (; d0 < D; d0 += 1.15) { const [a, b] = side(c, d0, rs(.7)), y = fx.h(a, b); fx.glow.put(Q.sunDash, 0, a, y + rr(1.4, 3.4), b, c.dx * rr(20, 46), rs(1.4), c.dz * rr(20, 46), rr(.5, 1)); fx.fire.put(G.mote, rnd() * .1, a, y + rr(1.6, 3.2), b, rs(2), rr(-.5, 2), rs(2), rr(.7, 1.1)); if (rnd() < .6) fx.soft.put(G.dust, 0, a, y + .4, b, c.dx * 4 + rs(3), rr(.5, 1.4), c.dz * 4 + rs(3), .55); }
    });
  },
  // 철기돌파: 푸른 그림자 기병 두 줄이 밀고 지나간다
  cheolgi(fx, c) {
    const { L, w, v } = c.k, T = L / v, g = fx.piece('hooves').at(c.x, c.z, c.dx, c.dz, L / 2, 0, L / 2 + 1, w * .62); let d0 = 0, n = 0;
    const herd = [], y0 = fx.h(c.x, c.z), K = [-.34, 0, .34].map(s => [fx.piece('wake'), s * w, Math.abs(s) * 9]); for (let r = 0; r < 4; r++) for (let i = 0; i < 5 - r % 2; i++) { const m = 5 - r % 2, s = ((i + .5) / m - .5) * w * 1.10 + rs(.3), b = .8 + r * 4.6 + Math.abs(s) * .62 + rnd() * .5, [X, Z] = side(c, -b, s); herd.push([X, Z, L + b * .5, (r ? 1.10 : 1.34 - Math.abs(s) * .03) * rr(.97, 1.05)]); } fx.ri.herd(0, herd, c.dx, c.dz, v, R.blood, 1, -2);
    for (const [p] of K) p.u.uBox.value.set(1, .8, 0, 0); fx.stamp('ring', c.x, c.z, 1, 0, { box: [0, 0, 11, 11], P: [10, 1.1, R.earth, 0], Q: [.12, 2.2, 1], life: .6 }); fx.glow.put(G.star, 0, c.x, y0 + 5, c.z, 0, 0, 0, 1.5);
    fx.soft.puff(16, Q.bigPuff, 0, c.x, fx.h(c.x, c.z) + .6, c.z, 3, 11, .6, 2.6, .8);
    fx.run([g, ...K.map(q => q[0])], T + 1.9, t => {
      const D = Math.min(L, v * t), kk = clamp01((t - T) / .35); g.t(t, smooth(T + .4, T + 1.9, t)).P(D, w * .54, L, R.earth); K.forEach(([p, s, b], i) => { const [ax, az] = side(c, 0, s), [hx, hz] = side(c, Math.max(.5, D + 2.6 - b + kk * 4), s); p.u.uPlace.value.set(ax, az, hx, hz); p.t(t, kk).P(1, i === 1 ? 26 : 19, i === 1 ? 1.9 : 1.3, i === 1 ? R.sun : R.pale).Q(y0 + 2.0, fx.h(hx, hz) + 2.0, 0, .08); p.mesh.visible = kk < 1; });
      for (; d0 < D; d0 += .62) for (let i = 0; i < 2; i++) { const s = rs(w * .56), q = d0 - Math.abs(s) * .4 - rr(.5, 7); if (q < 0) continue; const [X, Z] = side(c, q, s), Y = fx.h(X, Z); fx.soft.put(G.puff, 0, X, Y + .5, Z, c.dx * 9 + rs(2), rr(.7, 2.3), c.dz * 9 + rs(2), rr(.55, .95)); if (rnd() < .7) fx.glow.put(rnd() < .5 ? Q.paleDash : G.cinder, 0, X, Y + rr(.4, 2.6), Z, c.dx * 30, rr(-.6, 3), c.dz * 30, rr(.6, 1.1)); if (rnd() < .6) fx.soft.put(G.chunk, 0, X, Y + .2, Z, c.dx * 6 + rs(2), rr(4, 8), c.dz * 6 + rs(2), rr(.5, 1)); }
      if (D > n * 7 + 2 && D < L) { n++; const [X, Z] = side(c, D + 2, 0); fx.stamp('bow', X, Z, c.dx, c.dz, { box: [2.6, 0, 10, w * .86], P: [9.5, w * .80, 1, R.pale], life: .45, alpha: .45 }); }
    });
    fx.later(T, () => { const [X, Z] = side(c, L, 0); for (let i = 0; i < 12; i++) { const [a, b] = side(c, L + rs(2), rs(w * .5)); fx.soft.put(Q.bigPuff, rnd() * .1, a, fx.h(a, b) + .6, b, c.dx * 8, rr(.6, 2), c.dz * 8, rr(.6, 1)); } fx.stamp('ring', X, Z, 1, 0, { box: [0, 0, 15, 15], P: [13.5, 1.5, R.earth, 0], Q: [.16, 2.4, 1], life: .8 }); fx.stamp('ring', X, Z, 1, 0, { box: [0, 0, 9, 9], P: [8, .8, R.sun, 0], Q: [.2, 2.4, 1], life: .6, wait: .08 }); fx.glow.put(G.star, 0, X, fx.h(X, Z) + 3, Z, 0, 0, 0, 2.0); for (let i = 0; i < 16; i++) { const [a, b] = side(c, L + rs(3), rs(w * .5)); fx.soft.put(G.chunk, 0, a, fx.h(a, b) + .3, b, c.dx * 9 + rs(5), rr(5, 12), c.dz * 9 + rs(5), rr(.8, 1.5)); } });
  },
  // 화룡진: 불길이 용처럼 꿈틀거리며 내닫고, 지나간 땅이 탄다
  hwaryong(fx, c) {
    const { L, w, v } = c.k, T = L / v, H = w / 2, p = fx.piece('comet').at(c.x, c.z, c.dx, c.dz), g = fx.piece('scorch').at(c.x, c.z, c.dx, c.dz, L / 2, 0, L / 2 + 2, H * 1.3); p.u.uBox.value.set(.9, 0, 0, 0); let d0 = .5, n = 0; fx.soft.puff(8, G.smoke, .1, c.x + c.dx * 2, fx.h(c.x, c.z) + 1, c.z + c.dz * 2, 1.4, 5, 1, 3);
    fx.run([p, g], T + 2.6, t => {
      const D = Math.min(L, v * t), k = clamp01((t - T) / .4); p.t(t, k).P(D + 1.4 + k * 2, 12.5, 2.5, R.fire).Q(Math.sin(t * 7) * .5, 2.7, 1, .62); p.mesh.visible = k < 1; g.t(t, smooth(T + .9, T + 2.6, t)).P(D, H * 1.02, 13, R.fire).Q(clamp01((t - T) * .75));
      for (; d0 < D; d0 += .5) for (let i = 0; i < 2; i++) { const u = rr(-1, 1), [X, Z] = side(c, d0 - Math.abs(u) * 2.2 - rnd() * .5, u * H), Y = fx.h(X, Z), m = 1 - Math.abs(u) * .45; fx.fire.put(G.flame, rnd() * .03, X, Y - .15, Z, c.dx * 2.2, 0, c.dz * 2.2, m * rr(1.05, 1.6)); if (rnd() < .8) fx.fire.put(G.ember, 0, X, Y + rr(.6, 3), Z, c.dx * rr(3, 10) + rs(2), rr(1, 6), c.dz * rr(3, 10) + rs(2), rr(.6, 1.2)); if (rnd() < .26) fx.soft.put(G.smoke, .22, X, Y + 2.6, Z, c.dx * 2, rr(1.4, 2.6), c.dz * 2, rr(.6, .95)); }
      if (D > n * 7 + 3 && D < L) { n++; const [X, Z] = side(c, D, rs(H * .5)); blast(fx, X, Z, 2.2, 0, false); }
    });
    fx.later(T, () => { const [X, Z] = side(c, L - .5, 0); blast(fx, X, Z, 4.4); });
  },
  // 격류: 말려 넘어가는 물의 벽이 넓게 밀려간다
  gyeokryu(fx, c) {
    const { L, w, v } = c.k, T = L / v, H = w / 2, p = fx.piece('surge').at(c.x, c.z, c.dx, c.dz), g = fx.piece('flood').at(c.x, c.z, c.dx, c.dz, L / 2 + 2, 0, L / 2 + 4, H * 1.25); let d0 = 0; for (let i = 0; i < 5; i++) { const [X, Z] = side(c, 1.4, (i / 4 - .5) * w * .8); geyser(fx, X, Z, 1.2, i * .02); }
    fx.run([p, g], T + 3, t => {
      const D = Math.min(L, v * t), k = clamp01((t - T) / .75); p.t(t, k * k).P(D + .9 + k * 5, H * 1.02, 4.3, Math.min(1, .35 + D / 6)); p.mesh.visible = k < 1; g.t(t, clamp01((t - T) / 3)).P(D + k * 4, H * 1.04, 26);
      for (; d0 < D + k * 3; d0 += .55) for (let i = 0; i < 3; i++) { const u = rr(-1, 1), [X, Z] = side(c, d0 - u * u * H * .36 + rr(-.5, 1.6), u * H), Y = fx.h(X, Z), q = rnd(); if (q < .30) fx.soft.put(G.crown, 0, X, Y - .15, Z, c.dx * 9, 0, c.dz * 9, rr(.8, 1.35)); else if (q < .72) fx.soft.put(G.foam, 0, X, Y + rr(.4, 3.6), Z, c.dx * rr(8, 16), rr(1, 5), c.dz * rr(8, 16), rr(.6, 1)); fx.glow.put(G.spray, 0, X, Y + rr(1.6, 4.4), Z, c.dx * rr(9, 20) + rs(3), rr(2, 8), c.dz * rr(9, 20) + rs(3), rr(.7, 1.3)); }
    });
    fx.later(T, () => { for (let i = 0; i < 9; i++) { const [X, Z] = side(c, L + rr(0, 3), rs(H)); geyser(fx, X, Z, rr(.9, 1.6), rnd() * .16); } });
  },
  // 파천시: 주홍 화살 세 대가 세 갈래로 뻗는다
  pacheon(fx, c) {
    const { L, v, n, a } = c.k, T = L / v, a0 = Math.atan2(c.dz, c.dx), J = Array.from({ length: n }, (_, i) => { const b = a0 + (i - (n - 1) / 2) * a * RAD, dx = Math.cos(b), dz = Math.sin(b), l = { x: c.x, z: c.z, dx, dz, p: fx.piece('comet').at(c.x, c.z, dx, dz), g: fx.piece('gash').at(c.x, c.z, dx, dz, L / 2, 0, L / 2 + 1, 1.8) }; l.p.u.uBox.value.set(.85, 0, 0, 0); return l; }); let d0 = 1.5;
    const [X, Z] = side(c, 1.6, 0), Y = fx.h(X, Z); swath(fx, pen.now, R.blood, { v, cool: .22, life: 1.4, soil: .8, lines: .6, light: .5 }); fx.glow.put(Q.redStar, 0, X, Y + 2.6, Z, 0, 0, 0, 1.5); fx.soft.puff(8, G.puff, 0, X, Y + .5, Z, .6, 9, .5, 2, .8);
    fx.run(J.flatMap(l => [l.p, l.g]), T + 1.5, t => {
      const D = Math.min(L, v * t), k = clamp01((t - T) / .32); for (const l of J) { l.p.t(t, k).P(D + 1.2 + k * 4, 13, 1.12, R.blood).Q(0, 2.4, 0, .05); l.g.t(t, smooth(T + .2, T + 1.5, t)).P(D, .5, R.blood, 1); l.p.mesh.visible = k < 1; }
      for (; d0 < D; d0 += 1.4) for (const l of J) { const [x, z] = side(l, d0, rs(.6)), y = fx.h(x, z); fx.glow.put(Q.redDash, 0, x, y + rr(1.4, 3.2), z, l.dx * rr(20, 40), rs(1.2), l.dz * rr(20, 40), rr(.5, 1)); if (rnd() < .5) fx.soft.put(rnd() < .4 ? Q.redPuff : G.dust, 0, x, y + .6, z, l.dx * 4 + rs(3), rr(.5, 1.6), l.dz * 4 + rs(3), .55); }
    });
  },

  // ───────── 쓸어버리기
  // 청룡참: 옥빛 큰 날이 반원을 휩쓴다. 날의 두께는 비율과 m 가운데 작은 쪽이라 범위가 넓어도 높이 서지 않는다
  cheongryong(fx, c) {
    const { r, a } = c.k, H = a * RAD / 2, p = fx.piece('blade').at(c.x, c.z, c.dx, c.dz), q = fx.piece('blade').at(c.x, c.z, c.dx, c.dz), g = fx.piece('scar').at(c.x, c.z, c.dx, c.dz, 0, 0, r * 1.05, r * 1.05); let i0 = 0; const base = Math.atan2(c.dz, c.dx);
    fx.run([p, q, g], 2.1, t => {
      const u = clamp01(t / ARC), hd = -H + 2 * H * u + clamp01((t - ARC) / .5) * .30, k = clamp01((t - ARC * .9) / .52); p.u.uBox.value.set(0, 0, .13, 0); q.u.uBox.value.set(0, 0, .10, 0); p.t(t, k).P(r * (1.02 + k * .05), hd, .5 + 2.1 * u, 1).Q(Math.min(.58, 8.6 / r), 1.5, .30, R.jade); q.t(t, clamp01(k * 1.2)).P(r * .66, hd - .12, .4 + 1.7 * u, 1).Q(Math.min(.50, 5.4 / (r * .66)), 2.2, .28, R.ice); p.mesh.visible = q.mesh.visible = k < 1; g.t(t, smooth(.7, 2.1, t)).P(r, H, u, R.jade).Q(1.2, 1.15);
      for (const N = 30; i0 < u * N; i0++) { const b = -H + 2 * H * i0 / N, A = base + b, C = Math.cos(A), D = Math.sin(A), rad = r * rr(.72, 1), X = c.x + C * rad, Z = c.z + D * rad, Y = fx.h(X, Z); fx.glow.put(Q.jadeDash, 0, X, Y + rr(.8, 3.4), Z, -D * 26 + C * 6, rs(2), C * 26 + D * 6, rr(.8, 1.4)); fx.soft.put(i0 % 3 ? G.puff : Q.jadePuff, .02, X, Y + .5, Z, C * 8 - D * 5, rr(.6, 2.2), D * 8 + C * 5, rr(.6, .95)); fx.fire.put(Q.jadeMote, rnd() * .1, X, Y + rr(.6, 3), Z, C * 4 + rs(2), rr(1, 4), D * 4 + rs(2), rr(.7, 1.2)); if (i0 % 2) fx.soft.put(G.leaf, 0, X, Y + rr(.5, 2), Z, C * 7 - D * 8, rr(2, 6), D * 7 + C * 8, rr(.8, 1.2)); if (i0 % 3 === 0) clods(fx, X, Z, .4, 2, 6, 4, 9); }
    });
  },
  // 풍운참: 상아빛 반달이 나타나 앞으로 밀려 나간다
  banwol(fx, c) {
    const { r, a } = c.k, H = a * RAD / 2, p = fx.piece('blade').at(c.x, c.z, c.dx, c.dz), g = fx.piece('scar').at(c.x, c.z, c.dx, c.dz, 0, 0, r * 1.05, r * 1.05), base = Math.atan2(c.dz, c.dx); let i0 = 0; swath(fx, pen.now, R.pale, { v: r / .12, cool: .20, life: 1.5, soil: .95, lines: .6, light: .35 });
    fx.run([p, g], 1.7, t => {
      const u = clamp01(t / ARC), k = clamp01((t - ARC) / .5), hd = -H + 2 * H * u + .06; p.u.uBox.value.set(1, 0, .05, 0); p.t(t, smooth(.15, 1, k)).P(r * (.98 + easeOut(k) * .16), hd + .05, 2 * H * u + .12, 1).Q(Math.min(.50, 7.4 / r), 1.5, .32, R.pale); p.mesh.visible = k < 1; g.t(t, smooth(.5, 1.7, t)).P(r, H, u, R.pale).Q(.9, .95);
      for (const N = 22; i0 < u * N; i0++) { const A = base - H + 2 * H * i0 / N, C = Math.cos(A), D = Math.sin(A), rad = r * rr(.78, 1), X = c.x + C * rad, Z = c.z + D * rad, Y = fx.h(X, Z); fx.glow.put(Q.paleDash, 0, X, Y + rr(.8, 3), Z, C * 20 - D * 8, rs(2), D * 20 + C * 8, rr(.7, 1.2)); fx.soft.put(i0 % 3 ? G.puff : Q.palePuff, .02, X, Y + .5, Z, C * 9, rr(.6, 2), D * 9, rr(.55, .85)); if (i0 % 3 === 0) clods(fx, X, Z, .4, 2, 6, 4, 8); }
    });
  },
  // 광풍난무: 강철빛 날 셋이 거꾸로 도는 핏빛 날과 엇갈려 돈다
  samo(fx, c) {
    const r = c.k.r, p = fx.piece('blade').at(c.x, c.z, 1, 0), q = fx.piece('blade').at(c.x, c.z, 1, 0), g = fx.piece('vortex').at(c.x, c.z, 1, 0, 0, 0, r * 1.1, r * 1.1), a0 = rnd() * TAU, y = fx.h(c.x, c.z); ringDust(fx, c.x, c.z, 2, 18, 13); let n = 0;
    fx.run([p, q, g], 1.9, (t, dt) => {
      const u = clamp01(t / RING), R0 = r * (.25 + .75 * u), k = clamp01((t - .62) / .42), W = 15 * (1 - .45 * clamp01(t / 1)); p.u.uBox.value.set(0, .16, .16, 0); q.u.uBox.value.set(0, .26, .12, 0); p.t(t, k).P(R0 * 1.02, a0 + t * W, 1.75, 3).Q(.46, 1.1, .26, R.steel); q.t(t, k).P(R0 * .80, a0 + 1 + t * W * 1.25, 1.35, 2).Q(.44, 2.5, .28, R.blood); p.mesh.visible = q.mesh.visible = k < 1; g.t(t, smooth(.8, 1.9, t)).P(r, 5, R.steel, .85).Q(.24, .80);
      if (t < .85) for (n += dt * 90; n >= 1; n--) { const a = rnd() * TAU, rad = R0 * rr(.55, 1), X = c.x + Math.cos(a) * rad, Z = c.z + Math.sin(a) * rad, Y = fx.h(X, Z); fx.glow.orbit(rnd() < .7 ? like0(Q.steelDash) : like0(Q.redDash), 0, c.x, y + rr(.6, 3.6), c.z, rad, rad * 1.15, 0, rr(.8, 1.3), a); fx.soft.orbit(G.orbitDust, 0, c.x, y + .5, c.z, rad, rad * 1.1, rr(.5, 2), rr(.5, .9), a); if (rnd() < .3) fx.soft.put(G.chunk, 0, X, Y + .3, Z, -Math.sin(a) * 10, rr(4, 8), Math.cos(a) * 10, rr(.6, 1.1)); }
    });
  },
  // 천하무쌍: 온 둘레를 한 번에 베는 거대한 핏빛 고리
  cheonha(fx, c) {
    const r = c.k.r, p = fx.piece('blade').at(c.x, c.z, c.dx, c.dz), q = fx.piece('blade').at(c.x, c.z, c.dx, c.dz), g = fx.piece('crack').at(c.x, c.z, 1, 0, 0, 0, r * 1.08, r * 1.08), s = fx.piece('scar').at(c.x, c.z, 1, 0, 0, 0, r * 1.05, r * 1.05), y = fx.h(c.x, c.z); let i0 = 0; fx.glow.put(Q.redStar, 0, c.x, y + 2.6, c.z, 0, 0, 0, 2.6); fx.glow.put(G.burst, 0, c.x, y + 2.4, c.z, 0, 0, 0, 2.2);
    fx.run([p, q, g, s], 2.6, t => {
      const u = clamp01(t / RING), k = clamp01((t - RING * 1.1) / .55), hd = t * 21; p.u.uBox.value.set(0, 0, .22, 0); q.u.uBox.value.set(0, 0, .15, 0); p.t(t, k).P(r * (.16 + .86 * u) + k * 1.1, hd, 5.9, 1).Q(.44, 1.5, .30, R.blood); q.t(t, clamp01(k * 1.25)).P(r * (.12 + .60 * u), hd * .9 + 2, 5.0, 1).Q(.34, 2.9, .30, R.sun); p.mesh.visible = q.mesh.visible = k < 1; g.t(t, smooth(1, 2.6, t)).P(r * 1.02, 0, R.blood, 1.25).Q(.30, .55); s.t(t, smooth(.7, 2.2, t)).P(r, 3.2, u > .9 ? 1 : 0, R.blood).Q(1, 1.1);
      for (const N = 44; i0 < u * N; i0++) { const A = i0 * 2.39996, C = Math.cos(A), D = Math.sin(A), rad = r * (i0 / N) * rr(.8, 1) + 1.4, X = c.x + C * rad, Z = c.z + D * rad, Y = fx.h(X, Z); fx.glow.put(i0 % 3 ? Q.redDash : Q.sunDash, 0, X, Y + rr(.8, 3.6), Z, C * 22 - D * 16, rs(2), D * 22 + C * 16, rr(.9, 1.6)); fx.soft.put(i0 % 4 ? G.puff : Q.redPuff, .02, X, Y + .6, Z, C * 11, rr(.8, 2.8), D * 11, rr(.7, 1.1)); if (i0 % 2) clods(fx, X, Z, .5, 2, 8, 5, 11, 1.1); }
    });
    fx.stamp('ring', c.x, c.z, 1, 0, { box: [0, 0, r * 1.35, r * 1.35], P: [r * 1.12, 1.2, R.blood, 0], Q: [.1, 2.2, 1.2], life: .75 }); fx.stamp('ring', c.x, c.z, 1, 0, { box: [0, 0, r, r], P: [r * .9, .9, R.sun, 0], Q: [.1, 2, .6], life: .62, wait: .07 });
  },
  // 선풍격: 옅은 옥빛 바람 띠가 감아 돌며 벌어진다
  hoecheon(fx, c) {
    const r = c.k.r, p = fx.piece('gale').at(c.x, c.z, 1, 0), g = fx.piece('vortex').at(c.x, c.z, 1, 0, 0, 0, r * 1.1, r * 1.1), b = fx.piece('blade').at(c.x, c.z, 1, 0), y = fx.h(c.x, c.z); let n = 0; ringDust(fx, c.x, c.z, 1.4, 14, 11); swath(fx, pen.now, R.spirit, { v: r / .16, cool: .45, life: 1.8, soil: .9, lines: .6, light: .4 });
    fx.run([p, g, b], 2.0, (t, dt) => {
      const u = clamp01(t / RING), k = clamp01((t - .75) / .5); p.t(t, k).P(r * 1.04, 9 - 3 * clamp01(t), 5.2, R.spirit).Q(.22 + .78 * easeOut(u, 2) + k * .15, .72, 2.5); p.mesh.visible = k < 1; b.u.uBox.value.set(0, .2, .14, 0); b.t(t, clamp01((t - .32) / .35)).P(r * (.2 + .82 * u), t * 17, 2.6, 2).Q(.42, 1.2, .2, R.spirit); b.mesh.visible = t < .67; g.t(t, smooth(.8, 2, t)).P(r, 6, R.spirit, .66).Q(.24, .86);
      if (t < .9) for (n += dt * 80; n >= 1; n--) { const a = rnd() * TAU, rad = r * rr(.3, 1) * (.3 + .7 * u); fx.soft.orbit(rnd() < .5 ? G.orbitLeaf : G.orbitDust, 0, c.x, y + rr(.4, 1.4), c.z, rad, rad * 1.15, rr(1.5, 6), rr(.6, 1), a); fx.glow.orbit(Q.windOrbit, 0, c.x, y + rr(.5, 4), c.z, rad, rad * 1.1, .5, rr(.8, 1.3), a); }
    });
  },
  // 장판호통: 톱니처럼 갈라진 고함이 부채꼴로 다섯 겹 퍼진다
  hotong(fx, c) {
    const { r, a } = c.k, H = a * RAD / 2, p = fx.piece('roar').at(c.x, c.z, c.dx, c.dz), g = fx.piece('crack').at(c.x, c.z, c.dx, c.dz, r / 2, 0, r / 2 + .5, r * Math.tan(H) * 1.02), base = Math.atan2(c.dz, c.dx), y = fx.h(c.x, c.z); let d0 = 1.5; fx.glow.put(G.burst, 0, c.x + c.dx * 1.6, y + 3.4, c.z + c.dz * 1.6, 0, 0, 0, 1.5); fx.glow.put(G.star, 0, c.x + c.dx * 1.6, y + 3.4, c.z + c.dz * 1.6, 0, 0, 0, 1.9);
    fx.run([p, g], 2.2, t => {
      p.t(t).P(r * 1.03, H * .97, .60, R.pale).Q(2.3, .10); p.mesh.visible = t < 1.1; g.t(t, smooth(1, 2.2, t)).P(r, 1, R.gold, .55).Q(.30, .5, Math.tan(H) * 1.02);
      for (const D = r * easeOut(t / .5, 2); d0 < D; d0 += .55) { const n = 1 + d0 * .10; for (let i = 0; i < n; i++) { const b = base + rs(H), C = Math.cos(b), D2 = Math.sin(b), X = c.x + C * d0, Z = c.z + D2 * d0, Y = fx.h(X, Z); fx.soft.put(Q.roarPuff, 0, X, Y + .5, Z, C * 12, rr(.5, 2.2), D2 * 12, rr(.7, 1.1)); if (rnd() < .6) fx.glow.put(Q.paleDash, 0, X, Y + rr(.8, 3.4), Z, C * 34, rs(1), D2 * 34, rr(.6, 1.1)); if (rnd() < .35) fx.soft.put(G.chunk, 0, X, Y + .2, Z, C * 7, rr(3, 7), D2 * 7, rr(.5, 1)); } }
    });
  },

  // ───────── 떨어뜨리기
  // 낙뢰: 먹구름 그늘이 돌고 벼락이 잇달아 꽂힌다
  nakroe(fx, c) {
    const { r, dur } = c.k, T = dur + .35, x = c.ax, z = c.az, y = fx.h(x, z), g = fx.piece('stormfloor').at(x, z, 1, 0, 0, 0, r * 1.25, r * 1.25); let n = 0, m = 0;
    fx.run([g], T + 1.1, (t, dt) => { g.t(t, clamp01((t - T) / 1.1)).P(r); if (t > T) return; for (n += dt * 16; n >= 1; n--) { const a = rnd() * TAU, rad = r * rr(.4, 1.05); fx.soft.orbit(Q.stormPuff, 0, x, y + rr(.6, 1.6), z, rad, rad * .9, rr(.2, 1), rr(.7, 1.1), a); } if ((m -= dt) <= 0) { m = rr(.06, .13); const a = rnd() * TAU, q = Math.sqrt(rnd()) * r, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q, b = rnd() * TAU, l = rr(2.6, 5.4), X2 = X + Math.cos(b) * l, Z2 = Z + Math.sin(b) * l; fx.bolts.strike(X, fx.h(X, Z) + rr(.3, 1.6), Z, X2, fx.h(X2, Z2) + .2, Z2, { w: .06, life: .16, jag: .2, branch: 1 }); } });
  },
  // 업화: 불기둥이 둘레에서 가운데로 조여 들고, 땅이 오래 탄다
  eophwa(fx, c) {
    const { r } = c.k, x = c.ax, z = c.az, a0 = rnd() * TAU; blast(fx, x, z, 4.6, .05); fx.stamp('ring', x, z, 1, 0, { box: [0, 0, r * 1.25, r * 1.25], P: [r * 1.10, .8, R.fire, 0], Q: [.12, 2.2, 1], life: .5 });
    const N = Math.round(Math.min(96, 20 + r * 3)), C = Math.round(N * .72); for (let i = 0; i < N; i++) { const rim = i >= C, q = rim ? rr(.88, .99) : Math.sqrt((i + .5) / C) * .95, a = a0 + i * 2.39996 + rs(.4), t0 = q * .1 + rnd() * .16, k = rim ? rr(.42, .78) : i % 6 === 1 ? rr(1.35, 1.75) : rr(.5, 1.05), X = x + Math.cos(a) * r * q, Z = z + Math.sin(a) * r * q; fx.fire.put(Q.bigFlame, t0, X, fx.h(X, Z) - .2, Z, 0, 0, 0, k); if (i % 3 === 2) continue; fx.fire.put(G.ember, t0 + .05, X, fx.h(X, Z) + 1.5, Z, rs(2), rr(4, 9), rs(2), rr(.8, 1.4)); if (i % 3 === 0) fx.soft.put(G.smoke, t0 + .3, X, fx.h(X, Z) + 3, Z, rs(1), rr(2, 3), 0, rr(.8, 1.2)); }
    for (let i = 0; i < 5; i++) { const a = a0 + i * 1.26, q = r * .62; fx.later(.08 + i * .05, () => blast(fx, x + Math.cos(a) * q, z + Math.sin(a) * q, 2.6, 0, false)); }
  },
  // 화살비: 하늘에서 빽빽한 화살이 비스듬히 쏟아져 땅에 꽂힌다
  hwasalbi(fx, c) {
    const { r, dur } = c.k, x = c.ax, z = c.az, T = dur + .3, g = fx.piece('rainzone').at(x, z, 1, 0, 0, 0, r + 2, r + 2); fx.run([g], T + 1.5, t => g.t(t, smooth(T, T + 1.5, t)).P(r, R.steel, 1.15, T));
    const sx = c.dx, sz = c.dz; for (let i = 0, N = Math.round(40 + many(430, r, 15, dur, 1.4)); i < N; i++) { const w = i % 5, t1 = .22 + (w + rnd() * .62) / 5 * dur, a = rnd() * TAU, q = Math.sqrt(rnd()) * r, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q, fly = rr(.30, .40), back = rr(11, 15), Y = fx.h(X, Z), X0 = X - sx * back + rs(1), Y0 = Y + rr(19, 23), Z0 = Z - sz * back + rs(1); fx.volley(t1 - fly, X0, Y0, Z0, X, Y, Z, fly, rr(1.3, 1.65), rnd() < .7 ? rr(60, 110) : 0); fx.glow.put(FALL, t1 - fly, X0, Y0, Z0, X, Y + .4, Z, rr(.9, 1.4), 0, fly); if (rnd() < .5) fx.soft.put(G.dust, t1, X, fx.h(X, Z) + .25, Z, sx * 2, rr(.6, 1.6), sz * 2, rr(.3, .5)); if (rnd() < .28) fx.glow.put(Q.steelSpark, t1, X, fx.h(X, Z) + .3, Z, rs(5), rr(3, 7), rs(4), rr(.6, 1)); }
  },
  // 낙석: 그늘이 지고 집채만 한 바위가 떨어진다(떨어지는 그림은 HIT.rock)
  nakseok(fx, c) {
    const { r, dur } = c.k, x = c.ax, z = c.az, T = dur + .3, g = fx.piece('rainzone').at(x, z, 1, 0, 0, 0, r + 2, r + 2); fx.run([g], T + 1.4, t => g.t(t, smooth(T, T + 1.4, t)).P(r, R.earth, 3.2, T)); for (let i = 0, N = many(16, r, 16, dur, 1.4); i < N; i++) { const a = rnd() * TAU, q = Math.sqrt(rnd()) * r, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q, t = rr(.1, dur), y = fx.h(X, Z); fx.so.fall(BIG.BOULDER2, t, .30, X, y + .2, Z, c.dx * 6, -44, c.dz * 6, rr(.28, .5), rr(.5, 1.4), .8); fx.soft.put(G.dust, t + .30, X, y + .3, Z, 0, 1, 0, .6); }
  },
  // 유성화우: 불붙은 별이 비스듬히 쏟아진다(떨어지는 그림은 HIT.meteor)
  yuseong(fx, c) {
    const { r, dur } = c.k, x = c.ax, z = c.az, T = dur + .3, g = fx.piece('rainzone').at(x, z, 1, 0, 0, 0, r + 2, r + 2); fx.run([g], T + 1.4, t => g.t(t, smooth(T, T + 1.4, t)).P(r, R.fire, 2.6, T));
    { const t = Math.max(.2, dur - .1), y = fx.h(x, z); meteor(fx, x, y, z, t, .34, 2.1); blast(fx, x, z, 6.5, t + .34); fx.stamp('ring', x, z, 1, 0, { box: [0, 0, r, r], P: [r * .8, .9, R.fire, 0], Q: [.2, 2.4, .8], life: .6, wait: t + .34 }); fx.glow.put(Q.sunStar, t + .34, x, y + 1.6, z, 0, 0, 0, 1.2); ringDust(fx, x, z, 2, 18, 11, G.puff, 1.2, 1.8, t + .34); embers(fx, x, y + .6, z, 1.2, 22, 11, 6, 16, G.cinder, 1.2, t + .34); }
    for (let i = 0, N = many(28, r, 23, dur, 2); i < N; i++) { const a = rnd() * TAU, q = r * Math.sqrt(rnd()), X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q, t = .05 + (dur - .05) * rnd() ** .6, y = fx.h(X, Z); meteor(fx, X, y, Z, t, .30, rr(.65, 1.05)); fx.fire.put(Q.tinyFlame, t + .30, X, y - .1, Z, 0, 0, 0, rr(.8, 1.3)); embers(fx, X, y + .3, Z, .2, 3, 4, 2, 6, G.cinder, .8, t + .30); }
  },
  // 현혹: 보랏빛 안개가 낮게 돌고 도깨비불이 떠다닌다
  hyeonhok(fx, c) {
    const { r, dur } = c.k, x = c.ax, z = c.az, y = fx.h(x, z), p = fx.piece('mist').at(x, z, 1, 0), g = fx.piece('venom').at(x, z, 1, 0, 0, 0, r * 1.2, r * 1.2); let n = 0, m = 0, b = 0; fx.soft.puff(18, Q.mistPuff, 0, x, y + .7, z, 1.4, 22, .6, 3);
    fx.run([p, g], dur + 1.3, (t, dt) => {
      const e = easeOut(t / .7, 2), o = clamp01((t - dur) / 1.3); p.t(t, o).P(r * (.3 + .80 * e), 2.6 * e, .46, R.poison).Q(1, 1, .46); g.t(t, o).P(r, e); if (t > dur - .3) return;
      for (n += dt * 13; n >= 1; n--) { const a = rnd() * TAU, rad = r * (rnd() < .7 ? rr(.7, 1.08) : rr(.15, .7)); fx.soft.orbit(Q.mistOrbit, 0, x, y + rr(.5, 1.5), z, rad, rad * .96, rr(.3, 1), rr(.7, 1), a); } for (m += dt * 7; m >= 1; m--) { const a = rnd() * TAU, rad = r * rr(.25, .95); fx.glow.orbit(Q.ghostOrb, 0, x, y + rr(.9, 3.2), z, rad, rad * .9, rr(.4, 1.4), rr(.7, 1.2), a); } for (b += dt * 12; b >= 1; b--) { const a = rnd() * TAU, rad = r * Math.sqrt(rnd()); fx.fire.put(Q.bubble, 0, x + Math.cos(a) * rad, y + .3, z + Math.sin(a) * rad, 0, rr(.6, 1.8), 0, rr(.6, 1.1)); }
    });
  },

  // ───────── 아군 돕기
  // 인덕의 깃발: 큰 깃발이 솟고 꽃잎이 날린다
  indeok(fx, c) {
    const p = fx.piece('banner').at(c.x - 1.2, c.z - 3.2, 1, 0), g = fx.piece('emblem').at(c.x, c.z, 1, 0, 0, 0, 7.4, 7.4), s = fx.piece('shaft').at(c.x, c.z, 1, 0), y = fx.h(c.x, c.z); p.u.uMap.value = fx.glyph; let n = 0; ringDust(fx, c.x, c.z, 1, 12, 9, G.dust); fx.glow.put(Q.goldBurst, 0, c.x, y + 7, c.z, 0, 0, 0, .8);
    fx.run([p, g, s], 3.0, (t, dt) => {
      const e = Math.min(1, t / .5) - 1, up = 1 + 2.2 * e * e * e + 1.2 * e * e, o = clamp01((t - 2.2) / .7); p.t(t, smooth(.1, 1, o)).P(11.6, up, 7.0, 5.4); g.t(t, clamp01((t - 1.7) / 1.2)).P(6.6, 5, R.gold, .16).Q(.55, .86, 1); s.t(t, clamp01((t - 1) / .9)).P(3.6, 15, .7, R.gold).Q(.5, .20 * smooth(0, .15, t));
      if (t < 2.1) for (n += dt * 26; n >= 1; n--) { const a = rnd() * TAU, r = 9 * Math.sqrt(rnd()); fx.soft.put(rnd() < .4 ? Q.pinkPetal : Q.bannerPetal, 0, c.x + Math.cos(a) * r, y + rr(.3, 3), c.z + Math.sin(a) * r, 1.5 + rs(1), rr(.6, 2.4), rs(1), rr(.8, 1.2)); }
    });
    for (let i = 0; i < 3; i++) fx.stamp('ring', c.x, c.z, 1, 0, { box: [0, 0, 20, 20], P: [18, .9, R.gold, 0], Q: [.05, 1.6, .5], life: 1.1, wait: .1 + i * .34 });
  },
  // 고무의 북: 땅의 북이 네 번 울리고 붉은 물결이 퍼진다
  gomu(fx, c) {
    const g = fx.piece('drum').at(c.x, c.z, 1, 0, 0, 0, 6, 6), y = fx.h(c.x, c.z), B = [.04, .34, .60, 1.0]; let last = -9, i = 0;
    fx.run([g], 2.5, t => { while (i < B.length && t >= B[i]) { const big = i === 3; last = B[i++]; fx.stamp('ring', c.x, c.z, 1, 0, { box: [0, 0, big ? 25 : 18, big ? 25 : 18], P: [big ? 23 : 16.5, big ? 1.8 : 1.2, big ? R.blood : R.gold, big ? 26 : 0], Q: [.2, 1.8, .8], life: big ? 1.15 : .85 }); ringDust(fx, c.x, c.z, 4.4, big ? 18 : 9, 8, G.dust, .8); fx.glow.put(Q.goldStar, 0, c.x, y + (big ? 6.4 : .5), c.z, 0, 0, 0, big ? 1.9 : .8); for (let j = 0; j < 12; j++) { const a = rnd() * TAU; fx.fire.put(Q.redFlame, rnd() * .1, c.x + Math.cos(a) * rr(3, 5), y, c.z + Math.sin(a) * rr(3, 5), 0, 0, 0, rr(.8, 1.5)); } } g.t(t, smooth(1.6, 2.5, t)).P(4.6, Math.exp(-(t - last) * 7), easeOut(t / .22, 2)); });
  },
  // 철벽: 강철 방패가 둘레에 솟아 선다
  cheolbyeok(fx, c) {
    const p = fx.piece('shields').at(c.x, c.z, c.dx, c.dz), g = fx.piece('emblem').at(c.x, c.z, 1, 0, 0, 0, 7, 7), y = fx.h(c.x, c.z); fx.run([p, g], 2.9, t => { const o = clamp01((t - 1.9) / .5); p.t(t, o * o).P(5.4, 13, 3.3).Q(.42); p.u.uAlpha.value = 1; g.t(t, smooth(1.8, 2.9, t)).P(6.2, 7, R.gold, .10).Q(.4, .80, 1); }); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, X = c.x + Math.cos(a) * 5.4, Z = c.z + Math.sin(a) * 5.4, t = rr(.04, .4); fx.soft.put(G.dust, t, X, y + .3, Z, Math.cos(a) * 3, rr(.6, 2.2), Math.sin(a) * 3, rr(.6, .9)); if (i % 2) clods(fx, X, Z, .3, 1, 3, 3, 7, .9, t); }
    fx.stamp('ring', c.x, c.z, 1, 0, { box: [0, 0, 18, 18], P: [16, 1.1, R.steel, 0], Q: [.3, 1.8, .6], life: 1, wait: .38 }); fx.glow.put(Q.goldStar, .42, c.x, y + 6.6, c.z, 0, 0, 0, 1.6);
  },
  // 질풍: 뒤에서 앞으로 바람 띠가 내달린다
  jilpung(fx, c) {
    const dir = c.team ? -1 : 1, p = fx.piece('draft').at(c.x + dir * 9, c.z, dir, 0), q = fx.piece('draft').at(c.x + dir * 4, c.z, dir, 0), g = fx.piece('gust').at(c.x, c.z, dir, 0, 0, 0, 24, 24), y = fx.h(c.x, c.z); let n = 0; ringDust(fx, c.x, c.z, 1, 10, 9, G.dust);
    fx.run([p, q, g], 1.7, (t, dt) => { p.t(t).P(34, 11, 4, R.spirit).Q(clamp01(t / .9), .62); q.t(t).P(38, 13, 3, R.jade).Q(clamp01((t - .22) / 1.0), .50); g.t(t).P(22, R.spirit); g.u.uLife.value = 1.2; g.mesh.visible = t < 1.2; if (t < 1.1) for (n += dt * 60; n >= 1; n--) { const X = c.x + dir * rr(-22, 14), Z = c.z + rs(12), Y = fx.h(X, Z); if (rnd() < .5) fx.soft.put(G.leaf, 0, X, Y + rr(.5, 3), Z, dir * rr(12, 22), rr(-.5, 2), rs(2), rr(.8, 1.1)); fx.glow.put(Q.windDash, 0, X, Y + rr(.6, 4), Z, dir * rr(26, 40), rs(.6), rs(1), rr(.8, 1.4)); } });
  },
  // 청낭술: 옥빛 기둥과 꽃잎이 장수를 감싸 오른다
  cheongnang(fx, c) {
    const s = fx.piece('shaft').at(c.x, c.z, 1, 0), g = fx.piece('emblem').at(c.x, c.z, 1, 0, 0, 0, 5.6, 5.6), y = fx.h(c.x, c.z); let n = 0; fx.glow.put(Q.jadeStar, 0, c.x, y + 6.8, c.z, 0, 0, 0, 1.5); for (let i = 0; i < 2; i++) fx.stamp('ring', c.x, c.z, 1, 0, { box: [0, 0, 9, 9], P: [8, .7, R.jade, 0], Q: [.15, 1.8, .6], life: .95, wait: i * .35 });
    fx.run([s, g], 2.4, (t, dt) => { const w = fx.whereIs(c); if (w) { s.at(w.x, w.z); g.at(w.x, w.z, 1, 0, 0, 0, 5.6, 5.6); c.x = w.x; c.z = w.z; } s.t(t, clamp01((t - 1.3) / .8)).P(3.0, 12, .8, R.jade).Q(.8, .34 * smooth(0, .15, t)); g.t(t, clamp01((t - 1.4) / 1)).P(5, 5, R.jade, .3).Q(.4, .86, 1); if (t < 1.5) for (n += dt * 38; n >= 1; n--) { const a = rnd() * TAU, r = rr(.8, 2.6); fx.soft.orbit(orbitPetal, 0, c.x, y + rr(.2, 1), c.z, r, r * .7, rr(4, 8), rr(.8, 1.2), a); fx.fire.put(Q.jadeMote, 0, c.x + Math.cos(a) * r, y + rr(.3, 1.6), c.z + Math.sin(a) * r, 0, rr(2, 5), 0, rr(.8, 1.4)); } });
  },
};
const like0 = g => ORB.get(g) || (ORB.set(g, like(g, { mode: 5, life: .42, spin: 11, stretch: .06 })), ORB.get(g)), ORB = new Map();
const orbitPetal = like(G.petal, { mode: 5, row: R.jade, v0: .95, spin: 3.4, life: 1.2, grav: 0, turb: 0, wind: 0 });

// 비처럼 쏟아지는 수: 본보기의 넓이(r0)와 시간(T0)에서 n일 때, 넓고 길어져도 같은 빽빽함이 되게
export const many = (n, r, r0, T, T0) => Math.round(n * (r / r0) ** 2 * Math.max(1, T / T0));
// 비스듬히 떨어지는 불덩이. t초 뒤부터 T초 동안 날아 (x,y,z)에 닿는다
function meteor(fx, x, y, z, t, T, k) { const X = x - 7 - rnd() * 3, Y = y + 24, Z = z - 5; tailOf(fx, X, Y, Z, x, y, z, t, T, k); fx.glow.put(MET.tail, t, X, Y, Z, x, y + .3, z, k, 0, T); fx.fire.put(MET.core, t, X, Y, Z, x, y + .6, z, k, 0, T); }
// 별똥별의 몸: 앞은 희고 큰 불덩이, 뒤로 갈수록 작고 붉은 불덩이와 연기
function tailOf(fx, X, Y, Z, x, y, z, t, T, k) { for (let i = 9; i >= 0; i--) fx.fire.put(i ? MET.trail : MET.head, t + i * T * .034 * k, X + rs(.12 * i * k), Y, Z, x, y + .6, z, k * (1 - i * .085), rnd() * TAU, T); }
// 포물선으로 날아드는 불덩이(화공). 떨어진 자리에서 작게 터진다
export function lob(fx, t, x0, y0, z0, x1, z1, T) { const y = fx.h(x1, z1); for (let i = 7; i > 0; i--) fx.fire.put(LOB.trail, t + i * T * .045, x0 + rs(.2 * i), y0, z0, x1, y + .5, z1, 1 - i * .10, rnd() * TAU, T); fx.glow.put(LOB.tail, t, x0, y0, z0, x1, y + .3, z1, 1, 0, T); fx.fire.put(LOB.head, t, x0, y0, z0, x1, y + .5, z1, 1, 0, T); fx.fire.put(LOB.core, t, x0, y0, z0, x1, y + .5, z1, 1, 0, T); fx.later(t + T, () => blast(fx, x1, z1, 2.2)); }
const seek = { mode: 6, drag: 1, grav: 0, lifeV: 0, sizeV: .1, fin: .02, out: .02, life: 1 }, FALL = tone(G.dash, R.pale, { ...seek, s0: .9, s1: .8, stretch: .085, v0: .95, v1: .8, add: .10 });      // FALL은 떨어지는 화살의 흰 줄기
const MET = { tail: tone(G.dash, R.fire, { ...seek, s0: 2.6, s1: 2.2, stretch: .075, v0: .9, v1: .8, add: .25 }), head: like(G.ember, { ...seek, s0: 5, s1: 4.4, turb: 0, v1: .9, add: .4 }), core: like(G.glow, { ...seek, s0: 5, s1: 5, alpha: .5 }), trail: like(G.puff, { ...seek, cell: CELL.puff, vary: 8, row: R.fire, lit: 0, erode: 0, wind: 0, turb: 0, s0: 4.0, s1: 3.6, v0: .92, v1: .60, alpha: .92, add: .12, spin: 0 }) };
const STAR = {
  omen: like(G.glow, { mode: 2, row: R.fire, s0: 4, s1: 13, v0: .55, v1: .85, alpha: .80, add: .55, life: .6, lifeV: 0, sizeV: 0, fin: .35, out: .02 }), rim: tone(G.glow, R.fire, { cell: CELL.dryRing, mode: 2, s0: 17, s1: 6, v0: .72, v1: .95, alpha: .95, add: .25, life: .6, lifeV: 0, sizeV: 0, fin: .30, out: .02 }),
  hot: like(G.glow, { mode: 2, row: R.fire, s0: 10, s1: 8, v0: .80, v1: .34, alpha: .85, add: .50, life: 3.4, lifeV: .05, fin: 0, out: .55 }), wake: like(G.smoke, { s0: 1.6, s1: 4.2, life: .95, v0: .42, v1: .70, alpha: .42 }),
};
const LOB = { tail: like(MET.tail, { grav: 9, s0: 1.9, s1: 1.7, stretch: .13 }), head: like(MET.head, { grav: 9, s0: 4.2, s1: 4 }), core: like(MET.core, { grav: 9, s0: 5, s1: 5 }), trail: like(MET.trail, { grav: 9, s0: 3.4, s1: 3 }) };

// ───────── 맞은 자리 하나하나. e = { x, y, z, r, n 쓰러진 수, ux, uz 밀려난 쪽, id }
const few = n => Math.min(6, n || 0);
export const HIT = {
  wind(fx, e) { const n = few(e.n); fx.glow.put(Q.blueStar, 0, e.x, e.y + 2, e.z, 0, 0, 0, 1.4 + n * .2); for (let i = 0; i < 1 + n * .5; i++) fx.glow.put(Q.blueSlash, i * .04, e.x + rs(e.r), e.y + rr(1.4, 2.6), e.z + rs(e.r * .6), 0, 0, 0, rr(.5, .8)); sparks(fx, Q.blueSpark, e.x, e.y + 1.8, e.z, 6 + n * 2, 12, 1, 8); fx.debris(e.x, e.y + 1.6, e.z, e.ux, e.uz, .4 + n * .2); fx.soft.puff(3 + n, G.puff, 0, e.x, e.y + .5, e.z, e.r * .7, 9, .5, 2, .7); },
  arrow(fx, e) {
    if (e.id === 'hwasalbi') { const n = few(e.n); for (let i = 0; i < 2; i++) { const X = e.x + rs(.7), Z = e.z + rs(.6); fx.volley(0, X - 1.4, e.y + 6, Z - .4, X, e.y, Z, .07, 1.15, rr(50, 90)); } fx.soft.put(G.dust, .05, e.x, e.y + .3, e.z, 0, 1.4, 0, .6); if (n) fx.bleed(e.x, e.y + 1.6, e.z, 1, .3, 2); fx.glow.put(G.glint, .05, e.x, e.y + 1, e.z, 0, 0, 0, .8); return; }
    const red = e.id === 'pacheon', n = few(e.n); fx.glow.put(red ? Q.redStar : Q.sunStar, 0, e.x, e.y + 2.2, e.z, 0, 0, 0, .7 + n * .08); sparks(fx, red ? Q.redSpark : G.spark, e.x, e.y + 2, e.z, 7 + n * 2, 13, 1, 8); fx.soft.puff(3 + n, G.puff, 0, e.x, e.y + .6, e.z, .8, 9, .6, 2.4, .7); fx.bleed(e.x, e.y + 1.8, e.z, e.ux, e.uz, 3 + n); fx.debris(e.x, e.y + 1.6, e.z, e.ux, e.uz, .4 + n * .2);
  },
  cavalry(fx, e) { const n = few(e.n); fx.soft.puff(6 + n * 2, G.puff, 0, e.x, e.y + .6, e.z, e.r * .8, 10, .8, 3, .9); clods(fx, e.x, e.z, e.r * .6, 4 + n, 7, 4, 9); fx.glow.put(G.burst, 0, e.x + rs(e.r * .5), e.y + 2, e.z + rs(e.r * .5), 0, 0, 0, 1.2); sparks(fx, Q.blueSpark, e.x, e.y + 1.8, e.z, 5 + n * 2, 12, 1, 8); fx.debris(e.x, e.y + 1.6, e.z, e.ux, e.uz, .6 + n * .25); },
  fire(fx, e) { const n = few(e.n); if (e.r < 2 && e.id === 'eophwa') { fx.fire.put(G.flame, 0, e.x, e.y - .1, e.z, 0, 0, 0, 1.2); embers(fx, e.x, e.y + 1, e.z, .5, 6, 4, 2, 7, G.ember); return; } fx.fire.put(G.boom, 0, e.x + rs(1), e.y + 1.8, e.z + rs(1), 0, .4, 0, .62 + n * .06); embers(fx, e.x, e.y + 1, e.z, e.r * .4, 8 + n * 2, 8, 3, 9); fx.debris(e.x, e.y + 1.4, e.z, e.ux, e.uz, .3 + n * .15); },
  water(fx, e) { const n = few(e.n); for (let i = 0; i < 2 + n * .6; i++) geyser(fx, e.x + rs(e.r * .8), e.z + rs(e.r * .5), rr(.8, 1.4), i * .03); fx.debris(e.x, e.y + 1.4, e.z, e.ux, e.uz, .3 + n * .2); },
  blade(fx, e) {
    const n = few(e.n), g = { cheongryong: [Q.jadeStar, Q.jadeSlash, Q.jadeDash], banwol: [G.star, G.slash, Q.paleDash], samo: [Q.blueStar, G.slash, Q.steelDash], cheonha: [Q.redStar, G.slash, Q.redDash] }[e.id] || [G.star, G.slash, Q.paleDash];
    for (let i = 0; i < 1 + n * .6; i++) { const X = e.x + rs(e.r * .8), Z = e.z + rs(e.r * .6), Y = fx.h(X, Z); fx.glow.put(g[1], i * .02, X, Y + rr(1.3, 2.4), Z, 0, 0, 0, rr(.55, .9)); fx.bleed(X, Y + 1.8, Z, e.ux, e.uz, 3); } fx.glow.put(g[0], 0, e.x, e.y + 2, e.z, 0, 0, 0, .8 + n * .08); sparks(fx, G.spark, e.x, e.y + 1.9, e.z, 6 + n * 2, 13, 1, 9); fx.soft.puff(2 + n, G.puff, 0, e.x, e.y + .5, e.z, e.r * .8, 8, .5, 2, .7); fx.debris(e.x, e.y + 1.6, e.z, e.ux, e.uz, .5 + n * .3);
  },
  rock(fx, e) {
    const n = few(e.n); if (e.id !== 'nakseok') { fx.soft.puff(5 + n, G.puff, 0, e.x, e.y + .5, e.z, e.r * .6, 9, .8, 3, .9); clods(fx, e.x, e.z, e.r * .5, 6 + n, 8, 5, 11, 1.1); fx.debris(e.x, e.y + 1.4, e.z, e.ux, e.uz, .4 + n * .2); return; }
    const T = .075, k = rr(1.55, 2.0); fx.so.fall(rnd() < .5 ? BIG.BOULDER : BIG.BOULDER2, 0, T, e.x, e.y + k * .55, e.z, rs(3), -70, 6, k, rr(1.4, 3), rr(1.5, 2)); fx.glow.put(FALLS, 0, e.x, e.y + 15, e.z, e.x, e.y + 1, e.z, 1); fx.low.put(G.pit, T, e.x, 0, e.z, 0, 0, 0, 1.25); fx.stamp('ring', e.x, e.z, 1, 0, { box: [0, 0, 6.6, 6.6], P: [5.2, .6, R.earth, 0], Q: [.25, 2.4, 1.0], life: .5, wait: T }); ringDust(fx, e.x, e.z, 1.4, 15, 11, G.puff, 1.05, 2.4, T); clods(fx, e.x, e.z, 1, 13, 9, 6, 13, 1.3, T); fx.glow.put(G.burst, T, e.x, e.y + 1, e.z, 0, 0, 0, 1.4); fx.debris(e.x, e.y + 1.2, e.z, 0, 0, .3 + n * .2, T);
  },
  roar(fx, e) { const n = 4 + few(e.n); for (let i = 0; i < n; i++) { const X = e.x + rs(e.r), Z = e.z + rs(e.r * .7); fx.glow.put(G.dizzy, rnd() * .2, X, fx.h(X, Z) + 3.3, Z, 0, .3, 0, rr(.9, 1.2)); } fx.soft.puff(4, G.dust, 0, e.x, e.y + .4, e.z, e.r * .7, 7, .4, 1.6); },
  lightning(fx, e) {
    const n = few(e.n), y = e.y, X = e.x + rr(-5, 1), Z = e.z - rr(2, 6); fx.bolts.strike(X, y + 25, Z, e.x, y + .1, e.z, { w: .20, life: .34, jag: .13, branch: 4 }); fx.bolts.strike(X + 1, y + 25, Z, e.x + rs(.4), y + .1, e.z, { w: .10, life: .22, jag: .17, branch: 1, wait: .05 }); fx.stamp('emblem', e.x, e.z, 1, 0, { box: [0, 0, 4.2, 4.2], P: [3.8, 6, R.bolt, 0], Q: [.04, .92, 0], life: 1.3, hold: .35 }); fx.low.put(G.soot, 0, e.x, 0, e.z, 0, 0, 0, .9);
    fx.glow.put(Q.boltStar, 0, e.x, y + 1.2, e.z, 0, 0, 0, 1); fx.glow.put(Q.boltBurst, 0, e.x, y + .9, e.z, 0, 0, 0, .8); fx.glow.put(boltGlow, 0, e.x, y + 2, e.z, 0, 0, 0, 1.4); sparks(fx, Q.boltSpark, e.x, y + .7, e.z, 16, 14, 3, 13, 1.2); fx.soft.puff(5, G.puff, 0, e.x, y + .5, e.z, .8, 11, .8, 2.6, .9); clods(fx, e.x, e.z, .6, 6, 7, 5, 11); fx.soft.puff(3, G.smoke, .15, e.x, y + 1, e.z, .8, 2, 1, 2.4, .8); for (let i = 0; i < 3; i++) { const a = rnd() * TAU, l = rr(2, 4.4), A = e.x + Math.cos(a) * l, B = e.z + Math.sin(a) * l; fx.bolts.strike(e.x, y + .4, e.z, A, fx.h(A, B) + .2, B, { w: .055, life: .24, jag: .22, branch: 0, wait: .03 + i * .03 }); } fx.debris(e.x, y + 1.4, e.z, 0, 0, .3 + n * .2);
  },
  meteor(fx, e) { if (e.stage > 1) return star2(fx, e); const y = e.y, T = .12; meteor1(fx, e.x, y, e.z); blast(fx, e.x, e.z, 3.5, T); fx.stamp('ring', e.x, e.z, 1, 0, { box: [0, 0, 7, 7], P: [5.0, .5, R.fire, 0], Q: [.2, 2.4, .8], life: .42, wait: T }); fx.low.put(G.pit, T, e.x, 0, e.z, 0, 0, 0, .95); for (let i = 0; i < 6; i++) fx.fire.put(G.flame, T + rr(.1, .8), e.x + rs(1.6), y - .1, e.z + rs(1.3), 0, 0, 0, rr(.7, 1.2)); fx.debris(e.x, y + 1.4, e.z, 0, 0, .3 + few(e.n) * .2, T); },
  spirit(fx, e) { const n = 2 + few(e.n); for (let i = 0; i < n; i++) { const X = e.x + rs(e.r), Z = e.z + rs(e.r); fx.glow.put(Q.swirlBig, rnd() * .2, X, fx.h(X, Z) + 3.4, Z, 0, .3, 0, 1); } fx.soft.puff(3, Q.mistPuff, 0, e.x, e.y + 1, e.z, .8, 3, .4, 1.6, .6); },
};
// 강화한 유성화우의 큰 별: 떨어질 자리가 먼저 달아오르고, 긴 불꼬리와 연기를 끌며 내리꽂혀, 파인 자리가 몇 초 동안 탄다.
//   t초 뒤부터 T초 동안 난다. k 크기, omen 떨어지기 몇 초 전부터 땅이 달아오르나, burn 타는 시간(초)
export function bigStar(fx, x, z, t, k = 1, { T = .44, omen = .60, burn = 3.4, head = 1 } = {}) {      // head: 떨어지는 불덩이만 몇 배로
  const y = fx.h(x, z), X = x - 15 - rnd() * 4, Y = y + 34, Z = z - 8, E = t + T, wet = fx.wet(x, z), at = u => [X + (x - X) * u, Y + (y - Y) * u, Z + (z - Z) * u];
  if (omen) { const w = Math.max(0, E - omen); fx.low.put(STAR.omen, w, x, 0, z, 0, 0, 0, k, rnd() * TAU, (E - w) / .6); fx.low.put(STAR.rim, w, x, 0, z, 0, 0, 0, k, rnd() * TAU, (E - w) / .6); }
  for (let i = 17; i >= 0; i--) fx.fire.put(i ? MET.trail : MET.head, t + i * T * .030, X + rs(.13 * i * k * head), Y, Z, x, y + .6, z, k * head * (1 - i * .048), rnd() * TAU, T); fx.glow.put(MET.tail, t, X, Y, Z, x, y + .3, z, k * head * 1.5, 0, T); fx.fire.put(MET.core, t, X, Y, Z, x, y + .6, z, k * head * 1.4, 0, T);
  for (let i = 0; i < 8; i++) { const u = .34 + i * .085, [a, b, c] = at(u); fx.soft.put(STAR.wake, t + T * u + .03, a, b, c, rs(.8), rr(.1, .9), rs(.6), k * rr(.7, 1.1)); }
  blast(fx, x, z, 4.4 * k, E, false); if (wet) { fx.later(E, () => fx.splash(x, z, 1.6 * k)); return; } fx.low.put(G.pit, E, x, 0, z, 0, 0, 0, 1.2 * k); fx.low.put(STAR.hot, E, x, 0, z, 0, 0, 0, k, 0, burn / 3.4); clods(fx, x, z, 1.4 * k, 8 * k, 11, 8, 17, 1.2, E);
  for (let i = 0, n = Math.round(4.2 * burn * k); i < n; i++) { const a = rnd() * TAU, q = 2.1 * k * Math.sqrt(rnd()), u = i / n; fx.fire.put(i % 5 ? G.flame : Q.bigFlame, E + .06 + u * (burn - .8) + rnd() * .15, x + Math.cos(a) * q, y - .1, z + Math.sin(a) * q * .8, 0, 0, 0, (i % 5 ? rr(.75, 1.25) : rr(.5, .7)) * k * (1.1 - .35 * u)); }
  for (let i = 0; i < 9; i++) fx.fire.put(G.ember, E + rnd() * burn * .8, x + rs(1.6 * k), y + .5, z + rs(1.2 * k), rs(1.4), rr(2, 6), rs(1), rr(.8, 1.3)); fx.soft.put(G.smoke, E + burn * .5, x, y + 1.6, z, .5, rr(1.6, 2.6), 0, k * .8);
}
const star2 = (fx, e) => { bigStar(fx, e.x, e.z, 0, 1.2, { T: .13, omen: 0, burn: 3 }); fx.stamp('ring', e.x, e.z, 1, 0, { box: [0, 0, 9, 9], P: [6.4, .7, R.fire, 0], Q: [.2, 2.4, .8], life: .46, wait: .13 }); fx.debris(e.x, e.y + 1.4, e.z, 0, 0, .3 + few(e.n) * .2, .13); };
function meteor1(fx, x, y, z) { const X = x - 8, Y = y + 24, Z = z - 5, T = .13; tailOf(fx, X, Y, Z, x, y, z, 0, T, 1.35); fx.glow.put(MET.tail, 0, X, Y, Z, x, y + .3, z, 1.25, 0, T); fx.fire.put(MET.core, 0, X, Y, Z, x, y + .6, z, 1.5, 0, T); }
const boltGlow = tone(G.glow, R.bolt, { s0: 8, s1: 12, life: .24, alpha: .5 }), FALLS = tone(G.dash, R.earth, { ...seek, life: .075, lifeV: 0, s0: 2.6, s1: 2.6, stretch: .03, v0: .5, v1: .5, add: 0, alpha: .5 });

// 무장기를 쓴 뒤의 화면: 흔들림과 번쩍임은 battleview가 이 값으로 정한다(flash 0~.12, shake 0~.43)
const say = (flash, shake) => Object.freeze({ freeze: 0, flash, shake, slow: 0, slowT: 0, windup: .5 });
export const timing = Object.freeze({ hold: say(.05, .16), lure: say(.05, .20), call: say(.05, .16), way: say(.05, .24), pierce: say(.05, .30), sweep: say(.07, .36), drop: say(.05, .26), aid: say(.06, .12), foe: say(.05, .16), leap: say(.05, .18), self: say(.06, .12) });
