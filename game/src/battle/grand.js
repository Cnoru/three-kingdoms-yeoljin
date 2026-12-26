// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 큰 무장기(R)의 모양. 둘레: quake 고리마다 뒤집힘 · dance 홀려 끌어당긴 뒤 쓸어 냄 · 겨눈 곳: belt 솟아올라 길을 막는 띠 · stars 몰린 곳을 찾아 떨어지는 별 · flood 터져 나오는 물 · beasts 쫓아다니는 맹수 · flit 몰린 곳마다 나타나 벰 · link 쇠사슬로 묶음
// 사방으로 뻗는 star와 여러 쪽에서 달려오는 converge는 곧은 줄 여럿이라 forms.js의 strips가 맡는다. cast.js의 Magic이 부른다(fire 한 번, run 매 tick)
import { TICK, ST } from './const.js';
import { rand } from './rand.js';
import { HERD, areaOf } from './area.js';
import { away } from './cast.js';
import { SHAPES_RUN } from './shapes.js';
import { cut, gone, letGo } from './moves.js';
import { spot } from './command.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const GRAND = {
  belt: 18, row: 2.1,          // 띠가 가까운 쪽부터 다 솟기까지(tick), 한 줄의 폭(m)
  ring: 8,                     // 고리와 고리 사이(tick)
  fall: 12, star: .5,          // 별이 겨눈 표를 보이고 떨어지기까지(tick), 별 하나가 적장에게 주는 몫
  flood: 15,                   // 물이 끝까지 터져 나가는 시간(tick)
  sway: .6,                    // 춤에 홀린 적장의 빠르기 배수
  bite: .34, maul: 9, turn: .22, reach: 26, // 맹수가 적장을 한 번 물 때의 몫, 사람을 덮친 뒤 멈추는 시간(tick), 한 tick에 도는 몫, 새 먹이를 찾는 거리(m)
  cut: .3, veil: 6,            // 나타나 벨 때마다 적장이 받는 몫, 한 곳에 머무는 동안 아무도 건드리지 못하는 시간(tick)
  link: 18,                    // 쇠사슬로 이어진 가장 먼 사이(m)
};
// 아직 이 무장기에 맞지 않은 적병이 가장 많은 자리: (x, z) 둘레 R 안에서 반지름 r의 원에 드는 사람을 세어 고른다. far 멀수록 깎는 몫(m마다), not(j) 빼는 사람. 없으면 null
function thickest(M, e, x, z, R, r, far = 0, not = null) {
  const { r: q } = M, G = q.grid[1 - e.team], L = []; for (let p = 0; p < G.m; p++) { const j = G.ids[p]; if (j < q.n && !e.hits[j] && q.hp[j] > 0 && q.dmgA[j] <= 900 && !(not && not(j))) L.push(j); }
  let b = null, bs = -1e9; const r2 = r * r; for (const j of L) { const X = q.x[j], Z = q.z[j], d = Math.hypot(X - x, Z - z); if (d > R) continue; let c = 0; for (const k of L) if ((q.x[k] - X) ** 2 + (q.z[k] - Z) ** 2 <= r2) c++; const v = c - d * far; if (v > bs) { bs = v; b = { x: X, z: Z, n: c }; } }
  return b;
}
const inside = (o, x, z, R) => Math.hypot(o.x - x, o.z - z) < R;

// ── 겨눈 곳을 가로질러 솟는 창 숲: 가까운 줄부터 차례로 솟고, bar초 동안 적의 길을 막는다 ──
const belt = {
  fire(M, e) { const h = e.h, T = M.r.tick; e.end = T + GRAND.belt + 1; e.rows = Math.max(2, Math.round(h.w / GRAND.row)); e.row = 0; M.tell(e, 'belt', { x: e.ax, z: e.az, dx: -e.dz, dz: e.dx, W: h.W, w: h.w, rows: e.rows, t0: T, t1: T + GRAND.belt }); cut(e.o, T, 10); },
  run(M, e, T) {
    const a = T - e.t0, h = e.h, N = GRAND.belt, H = h.w / 2, W = h.W / 2; if (a < 1 || e.row >= e.rows) return;
    while (e.row < e.rows && a >= Math.round(1 + e.row * (N - 1) / e.rows)) {
      const s0 = -H + e.row * h.w / e.rows - (e.row ? 0 : .3), s1 = -H + (e.row + 1) * h.w / e.rows, at = (dx, dz) => { const s = dx * e.dx + dz * e.dz; return s >= s0 && s <= s1 && Math.abs(dx * -e.dz + dz * e.dx) <= W; }; e.row++;
      M.reap(e, e.ax, e.az, Math.hypot(H + .3, W), at, away); for (const f of M.foes(e)) { const dx = f.x - e.ax, dz = f.z - e.az, s = dx * e.dx + dz * e.dz; if (s >= s0 - 1 && s <= s1 + 1 && Math.abs(dx * -e.dz + dz * e.dx) <= W + 1) M.duel(e, f, 1, e.ax, e.az); }
      const s = (s0 + s1) / 2; e.lx = e.ax + e.dx * s; e.lz = e.az + e.dz * s; M.say(e, e.lx, e.lz, W * .7);
    }
    if (e.row >= e.rows && e.s.bar) { const b = { x: e.ax + e.dz * W, z: e.az - e.dx * W, dx: -e.dz, dz: e.dx, L: h.W, w: h.w, t0: T, t1: T + Math.round(e.s.bar * 30) }; M.bars.add({ k: 'bar', team: e.team, ...b }); M.tell(e, 'bar', b); }
  },
};
// ── 땅이 고리처럼 뒤집혀 나감: i번째 고리는 바로 앞 고리의 바깥 ──
const quake = {
  fire(M, e) { const T = M.r.tick; e.k = 0; e.end = T + 2 + (e.h.n - 1) * GRAND.ring + 2; cut(e.o, T, 12); },
  run(M, e, T) {
    const h = e.h; while (e.k < h.n && T >= e.t0 + 2 + e.k * GRAND.ring) {
      const i = e.k++, r0 = h.r * i / h.n, r1 = h.r * (i + 1) / h.n; M.reap(e, e.x, e.z, r1, (dx, dz, d) => d >= r0 - .5, away); for (const f of M.foes(e)) { const d = Math.hypot(f.x - e.x, f.z - e.z); if (d < r1 + 1 && d >= r0 - .5) M.duel(e, f, 1); }
      M.tell(e, 'quake', { i, n: h.n, x: e.x, z: e.z, r0, r1 }); e.lx = e.x; e.lz = e.z; M.say(e, e.x, e.z, r1);
    }
  },
};
// ── 별: 하나마다 아직 쓰러지지 않은 적이 가장 몰린 곳을 겨누어 표를 보이고 떨어진다. 어느 별도 알린 둘레(R) 밖을 태우지 않는다 ──
const stars = {
  fire(M, e) { const T = M.r.tick, h = e.h; e.k = 0; e.next = T + 1; e.falls = []; e.end = T + 1 + Math.round((h.n - 1) * h.gap * 30) + GRAND.fall + 1; },
  run(M, e, T) {
    const { r } = M, h = e.h; while (e.k < h.n && T >= e.next) {
      const i = e.k++, L = e.falls.filter(q => !q.done), not = j => L.some(q => (r.x[j] - q.x) ** 2 + (r.z[j] - q.z) ** 2 <= h.r * h.r); let p = thickest(M, e, e.ax, e.az, h.R - h.r, h.r, .05, not); if (!p) { const f = M.foes(e).find(o => inside(o, e.ax, e.az, h.R - h.r)); p = f ? { x: f.x, z: f.z } : { x: e.ax + (rand(r.seed, T, i, 213) - .5) * h.R, z: clamp(e.az + (rand(r.seed, T, i, 214) - .5) * h.R, 2 - r.ground.zmax, r.ground.zmax - 2) }; }
      const q = { i, x: p.x, z: p.z, t1: T + GRAND.fall, done: false }; e.falls.push(q); M.tell(e, 'star1', { i, n: h.n, x: q.x, z: q.z, r: h.r, t0: T, t1: q.t1 }); e.next = e.t0 + 1 + (i + 1) * h.gap * 30;
    }
    for (const q of e.falls) if (!q.done && T >= q.t1) { q.done = true; M.round(e, q.x, q.z, h.r); for (const f of M.foes(e)) if (inside(f, q.x, q.z, h.r + 1)) M.duel(e, f, GRAND.star, q.x, q.z); e.lx = q.x; e.lz = q.z; M.say(e, q.x, q.z, h.r); }
  },
};
// ── 물이 가운데에서 터져 나와 쓸어 내고, 진창이 남는다 ──
const flood = {
  fire(M, e) { const T = M.r.tick, h = e.h; e.end = T + GRAND.flood + 1; const mud = e.s.slow ? T + GRAND.flood + Math.round(e.s.slow[1] * 30) : 0; M.tell(e, 'flood', { x: e.ax, z: e.az, r: h.r, t0: T, t1: T + GRAND.flood, mud }); if (mud) M.again(e, 1, T + GRAND.flood - 5, { k: 'mud', r: h.r, dur: e.s.slow[1] }, 0); },
  run(M, e, T) {
    const a = T - e.t0, h = e.h; if (a < 1) return; const a0 = h.r * (a - 1) / GRAND.flood, a1 = h.r * Math.min(1, a / GRAND.flood); M.reap(e, e.ax, e.az, a1, (dx, dz, d) => d >= a0 - .7, away);
    for (const f of M.foes(e)) { const d = Math.hypot(f.x - e.ax, f.z - e.az); if (d < a1 + 1 && d >= a0 - 1.7) M.duel(e, f, 1, e.ax, e.az); } e.lx = e.ax; e.lz = e.az; if (e.evN && (a % 3 === 0 || a >= GRAND.flood)) M.say(e, e.ax, e.az, a1);
  },
};
// 진창: 그 안에 있는 동안만 느려진다
const mud = {
  fire() {}, run(M, e, T) {
    const { r } = M, R2 = e.h.r ** 2, [v] = e.s.slow, G = r.grid[1 - e.team]; for (let p = 0; p < G.m; p++) { const j = G.ids[p]; if (j < r.n && (r.x[j] - e.ax) ** 2 + (r.z[j] - e.az) ** 2 <= R2) { r.slowT[j] = T + 3; r.slowV[j] = v; } }
    for (const f of M.foes(e)) if (inside(f, e.ax, e.az, e.h.r)) { f.slowT = Math.max(f.slowT, T + 3); f.slowV = 1 - (1 - v) * .8; }
  },
};
// ── 춤: 둘레(그와 함께 움직인다)의 적이 홀려 다가오다가, 끝에 꽃보라에 한꺼번에 쓸려 나간다 ──
const dance = {
  fire(M, e) { const T = M.r.tick, h = e.h; e.end = T + Math.round(h.dur * 30) + 1; M.tell(e, 'dance', { r: h.r, t0: T, t1: e.end - 1 }); },
  run(M, e, T) {
    const { r } = M, o = e.o, h = e.h, g = r.ground, R2 = h.r * h.r, G = r.grid[1 - e.team], v = h.pull / (h.dur * 30); if (o.out || r.over) { e.end = T; return; } if (T <= e.t0) return; e.x = o.x; e.z = o.z;
    if (T < e.end - 1) {
      for (let p = 0; p < G.m; p++) { const j = G.ids[p]; if (j >= r.n || r.st[j] >= ST.AIR) continue; const dx = r.x[j] - o.x, dz = r.z[j] - o.z, d2 = dx * dx + dz * dz; if (d2 > R2) continue; const d = Math.sqrt(d2) + 1e-6; r.haltT[j] = Math.max(r.haltT[j], T + 3); if (d < 2.4) continue; const q = Math.min(v, d - 2.4); g.fix(r.nx[j] - dx / d * q, r.nz[j] - dz / d * q, r.x[j], r.z[j], .6); r.nx[j] = g.tx; r.nz[j] = g.tz; }
      for (const f of M.foes(e)) if (inside(f, o.x, o.z, h.r)) { f.slowT = T + 3; f.slowV = Math.min(f.slowV, GRAND.sway); } return;
    }
    if (e.done) return; e.done = true; if (e.s.charm) SHAPES_RUN.charm.take(M, e, o.x, o.z, h.r, e.s.charm); M.round(e, o.x, o.z, h.r); for (const f of M.foes(e)) if (inside(f, o.x, o.z, h.r + 1)) M.duel(e, f, 1); M.tell(e, 'burst', { x: o.x, z: o.z, r: h.r }); e.lx = o.x; e.lz = o.z; M.say(e, o.x, o.z, h.r); cut(o, T, 8);
  },
};
// ── 맹수: 저마다 가까운 무리를 골라 달려가 덮친다. 덮친 자리(r) 안에 선 적병이 모두 쓰러지고, 잠시 물어뜯은 뒤 다음 먹이로 간다. 알린 부채꼴 안에서만 사냥하고, 그 끝에 닿으면 돌아선다 ──
const beasts = {
  fire(M, e) {
    const T = M.r.tick, h = e.h, a0 = Math.atan2(e.dz, e.dx), W = HERD.a * HERD.out * Math.PI / 180; e.A = areaOf(h, e.x, e.z, e.ax, e.az, e.o.dir); e.end = T + Math.round(h.dur * 30); e.beasts = Array.from({ length: h.n }, (_, i) => { const a = a0 + (h.n > 1 ? i / (h.n - 1) - .5 : 0) * W; return { i, x: e.x + Math.cos(a) * 2, z: e.z + Math.sin(a) * 2, dx: Math.cos(a), dz: Math.sin(a), tx: 0, tz: 0, on: false, rest: 0, seek: T + 2 + i % 3, bit: null }; });
    beasts.tell(M, e, T);
  },
  tell(M, e, T) { M.tell(e, 'beasts', { list: e.beasts.map(b => ({ i: b.i, x: b.x, z: b.z, dx: b.dx, dz: b.dz, rest: b.rest > T ? 1 : 0 })), t0: e.t0, t1: e.end }); },
  run(M, e, T) {
    const { r } = M, h = e.h, g = r.ground; if (T <= e.t0) return; if (r.over) { e.end = T; return; }
    for (const b of e.beasts) {
      if (T >= b.seek) { const p = thickest(M, e, b.x + b.dx * 5, b.z + b.dz * 5, GRAND.reach, h.r + 1.4, .22, j => !e.A.has(r.x[j], r.z[j], -h.r) || e.beasts.some(q => q !== b && q.on && (r.x[j] - q.tx) ** 2 + (r.z[j] - q.tz) ** 2 < (h.r + 1.5) ** 2)); b.on = !!p; if (p) { b.tx = p.x; b.tz = p.z; } b.seek = T + 10; }
      if (T < b.rest) continue; if (b.on) { const dx = b.tx - b.x, dz = b.tz - b.z, d = Math.hypot(dx, dz) + 1e-6, k = d < 4 ? .6 : GRAND.turn; let ux = b.dx * (1 - k) + dx / d * k, uz = b.dz * (1 - k) + dz / d * k; const m = Math.hypot(ux, uz) + 1e-6; b.dx = ux / m; b.dz = uz / m; }
      const step = h.v * TICK; if (!e.A.has(b.x + b.dx * step, b.z + b.dz * step, Math.hypot(b.x - e.x, b.z - e.z) > 5 ? -h.r * .7 : 0)) { const X = (b.on ? b.tx : e.x + e.dx * e.A.R * .6) - b.x, Z = (b.on ? b.tz : e.z + e.dz * e.A.R * .6) - b.z, d = Math.hypot(X, Z) + 1e-6; b.dx = X / d; b.dz = Z / d; }      // 끝에 닿았다: 먹이 쪽으로, 없으면 가운데로 홱 돌아선다
      g.fix(b.x + b.dx * step, b.z + b.dz * step, b.x, b.z, -1); b.x = g.tx; b.z = g.tz; const f = M.foes(e).find(q => q !== b.bit && inside(q, b.x, b.z, h.r + 1.2)); if (f) { b.bit = f; M.duel(e, f, GRAND.bite, b.x, b.z); b.rest = T + GRAND.maul; }
      const n0 = e.m; M.reap(e, b.x, b.z, h.r, (dx, dz) => e.A.has(b.x + dx, b.z + dz, .5), away); if (e.m > n0) { b.rest = T + GRAND.maul; b.seek = T + GRAND.maul - 2; b.on = false; e.lx = b.x; e.lz = b.z; M.say(e, b.x, b.z, h.r); } else if (b.on && Math.hypot(b.tx - b.x, b.tz - b.z) < h.r) b.seek = T;
    }
    if ((T - e.t0) % 3 === 0) beasts.tell(M, e, T);
  },
};
// ── 몰린 곳마다 나타남: 아무도 건드리지 못하고, 마지막에 벤 자리에 선다. 칼이 닿는 데까지 알린 둘레 안이다 ──
const flit = {
  fire(M, e) { const T = M.r.tick, h = e.h, o = e.o; e.k = 0; e.next = T + 1; e.px = e.ax; e.pz = e.az; e.end = T + 1 + Math.round((h.n - 1) * h.gap * 30) + 3; o.riding = e.end; o.air = e.end; o.safe = e.end + 10; o.dashT = -999; },
  run(M, e, T) {
    const { r } = M, h = e.h, o = e.o; if (e.cut || T <= e.t0) return; if (gone(r, o, e.t0)) { letGo(M, e); return; } o.vx = o.vz = 0; if (e.k >= h.n) { return; } if (T < e.next) return;
    const i = e.k, R = i ? h.jump : h.jump * 1.4, F = h.jump * 1.4 - h.r, not = j => (r.x[j] - e.ax) ** 2 + (r.z[j] - e.az) ** 2 > F * F, p = thickest(M, e, e.px, e.pz, R, h.r, i ? .1 : .3, not) || thickest(M, e, e.px, e.pz, R * 2, h.r, .1, not); if (!p) { const f = i ? null : M.foes(e).find(q => inside(q, e.ax, e.az, h.jump * 1.4)); if (!f) { e.k = h.n; o.riding = o.air = T; e.end = T + 1; if (!i) { const s = spot(r.ground, e.ax, e.az); o.x = o.px = s.x; o.z = o.pz = s.z; } return; } e.k++; strikeAt(M, e, T, i, f.x, f.z); return; }
    e.k++; strikeAt(M, e, T, i, p.x, p.z);
  },
};
function strikeAt(M, e, T, i, x, z) {
  const { r } = M, h = e.h, o = e.o, x0 = o.x, z0 = o.z, p = spot(r.ground, x, z), dx = p.x - x0, dz = p.z - z0, d = Math.hypot(dx, dz); o.x = o.px = p.x; o.z = o.pz = p.z; e.px = p.x; e.pz = p.z; if (d > .3) { o.fx = dx / d; o.fz = dz / d; o.face = Math.atan2(-dz, dx); } e.next = e.t0 + 1 + (i + 1) * h.gap * 30; e.x = p.x; e.z = p.z;
  cut(o, T, 6); M.tell(e, 'flit', { i, n: h.n, x0, z0, x: p.x, z: p.z, r: h.r }); M.round(e, p.x, p.z, h.r); for (const f of M.foes(e)) if (inside(f, p.x, p.z, h.r + 1)) M.duel(e, f, GRAND.cut, p.x, p.z); e.lx = p.x; e.lz = p.z; M.say(e, p.x, p.z, h.r);
}
// ── 쇠사슬: 처음 안에 선 적병을 한데 묶는다. s.link [초, 명]: 그동안 묶인 한 명이 쓰러질 때마다 가장 가까운 묶인 사람도 함께 쓰러진다(그렇게 쓰러진 사람은 다시 끌고 가지 않는다). burn: 쓰러진 자리마다 쇠사슬을 타고 불이 번진다 ──
export function bindAll(M, e) {
  const { r } = M, T = r.tick, h = e.h, men = []; e.tied = new Uint8Array(r.n); for (let j = 0; j < r.n; j++) if (r.team[j] !== e.team && r.hp[j] > 0 && r.st[j] !== ST.GONE && !r.guest[j] && (r.x[j] - e.ax) ** 2 + (r.z[j] - e.az) ** 2 <= h.r * h.r) { e.tied[j] = 1; men.push(j); }
  e.men = men; e.linkT = T + Math.round(e.s.link[0] * 30); e.end = Math.max(e.end, e.linkT); M.tell(e, 'link', { men, x: e.ax, z: e.az, r: h.r, t0: T, t1: e.linkT });
}
export function jerk(M, e, T) {
  if (!e.men || T > e.linkT) return; const { r } = M, [, n] = e.s.link; for (const j of e.men) {
    if (e.tied[j] !== 1 || (r.hp[j] > 0 && r.dmgA[j] <= 900)) continue; e.tied[j] = 2; const L = [];
    for (const k of e.men) if (e.tied[k] === 1 && r.hp[k] > 0 && r.dmgA[k] <= 900) { const d = Math.hypot(r.x[k] - r.x[j], r.z[k] - r.z[j]); if (d < GRAND.link) L.push([d, k]); } L.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const got = L.slice(0, n).map(q => q[1]);
    for (const k of got) { e.tied[k] = 3; const dx = r.x[j] - r.x[k], dz = r.z[j] - r.z[k], d = Math.hypot(dx, dz) + 1e-6; M.fell(e, k, dx / d, dz / d); }
    if (got.length) { M.tell(e, 'jerk', { from: j, men: got, x: r.x[j], z: r.z[j] }); if (e.s.burn && e.fires !== undefined && e.fires < 24) { e.fires++; M.fields.push({ x: r.x[j], z: r.z[j], r: 1.6, el: 'fire', t0: T, t1: T + Math.round(e.s.burn * 30), team: e.team, small: 1 }); M.again(e, 1, T + 2, { k: 'scorch', of: { k: 'spot', x: r.x[j], z: r.z[j], r: 1.6 }, dur: e.s.burn }, 0); } }
  }
}

export const GRAND_RUN = { belt, quake, stars, flood, mud, dance, beasts, flit };
