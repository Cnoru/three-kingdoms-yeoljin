// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 무장기의 모양. 앞으로: smash 내리찍기 · cross 엇갈린 두 줄 · snake 구불구불한 줄 · lanes 나란한 줄 · salvo 한 발씩 잇달아 · curve 양옆으로 휘었다 모이는 줄 · combo 점점 넓게 잇달아 베기 · gust 부채꼴로 번져 나감 · push 넓은 앞줄을 밀어붙임
// 겨눈 곳: slit 땅을 가르는 한 줄 · lob 던진 바위 · 둘레: orbit 둘레를 도는 부적
// cast.js의 Magic이 부른다(fire 한 번, run 매 tick). 덮는 땅은 area.js의 areaOf와 똑같다: 그 안에 선 적병은 모두 쓰러진다
import { TICK, ST } from './const.js';
import { rand } from './rand.js';
import { areaOf, lanesOf, bowsOf, bend, lastOf, RUN } from './area.js';
import { away, WAY } from './cast.js';
import { put, gone, letGo, cut } from './moves.js';

const DEG = Math.PI / 180, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const FORM = {
  chop: 6,             // 내리찍는 무기가 땅에 닿기까지(tick)
  slit: 8,             // 땅을 가르는 데 걸리는 시간(tick)
  turn: 1.1, pop: .12, // 부적이 1초에 도는 바퀴, 부적 하나가 스칠 때마다 적장이 받는 몫
  swing: 1.2,          // 잇달아 베기에서 모두 맞은 적장이 받는 몫의 합
  shots: 1.25, veer: 35, // 잇달아 쏘기에서 모두 맞은 적장이 받는 몫의 합, 두 번째부터 스스로 겨눌 때 처음 쏜 쪽에서 벗어나는 끝(도)
  cross: .65,          // 엇갈린 두 줄이 저마다 적장에게 주는 몫(가운데에서 둘 다 맞으면 1을 넘지 않는다)
  pile: .85,           // 방패에 밀려 쌓이는 사람 사이(m)
};
// 적병 j가 선 자리로 가는 둘레 찾기에서 쓰는, 부채꼴 안인가
const wedge = (e, half) => (dx, dz, d, p = 0) => d < 1.2 || Math.abs(Math.atan2(e.dx * dz - e.dz * dx, e.dx * dx + e.dz * dz)) <= half + p / Math.max(1, d);

// 길 q(시작 x z, 쪽 dx dz)를 a0에서 a1까지 나아가는 동안 그 위에 선 적. on(a, l, p) 나아간 거리 a, 옆으로 l인 자리가 모양 안인가(p만큼 너그럽게), H 옆으로 가장 멀리 벗어나는 폭, part 적장이 맞는 몫, mid(a, l) 그 자리의 가운데 줄
export function along(M, e, q, a0, a1, H, on, part = 1, mid = null) {
  const from = Math.max(0, a0 - .7), c = (from + a1) / 2, water = e.s.el === 'water', s = e.s, f = s.side ? .35 : water ? 1.3 : .7, g = s.side ? .85 : water ? .25 : .75;
  M.reap(e, q.x + q.dx * c, q.z + q.dz * c, Math.hypot((a1 - from) / 2, H) + .1, (ox, oz) => { const a = ox * q.dx + oz * q.dz + c; return a >= from && a <= a1 && on(a, ox * -q.dz + oz * q.dx, 0); }, (ox, oz) => {
    const l = ox * -q.dz + oz * q.dx, sd = l - (mid ? mid(ox * q.dx + oz * q.dz + c, l) : 0) >= 0 ? 1 : -1; WAY.x = q.dx * f - q.dz * sd * g; WAY.z = q.dz * f + q.dx * sd * g;
  });
  for (const o of M.foes(e)) { const ox = o.x - q.x, oz = o.z - q.z, a = ox * q.dx + oz * q.dz; if (a >= a0 - 1.7 && a <= a1 + .85 && on(clamp(a, 0, q.L), ox * -q.dz + oz * q.dx, 1.5)) M.duel(e, o, part, q.x, q.z); }
}
// 여러 줄이 함께 나아갈 때 줄마다 맞은 수를 따로 알린다(3 tick마다)
function tellLane(M, e, i, x, z, R, T) {
  const L = e.lane ||= [], q = L[i] ||= { n: 0, t: e.t0 }; q.n += e.evN; e.evN = 0; q.x = x; q.z = z; if (q.n && T - q.t >= 3) { M.said(e, x, z, R, q.n); q.n = 0; q.t = T; }
}
const flushLanes = (M, e, R) => { for (const q of e.lane || []) if (q.n) { M.said(e, q.x, q.z, R, q.n); q.n = 0; } };

// ── 곧은 줄 여럿(나란히, 엇갈려) ──
const strips = {
  fire(M, e) {
    const h = e.h, T = M.r.tick, L = e.lanes = lanesOf(h, e.x, e.z, e.dx, e.dz, e.ax, e.az, e.wave); e.end = T + Math.ceil(L[0].L / h.v * 30) + 1; const at = { L: h.L, w: h.w, v: h.v, n: h.n, t0: T, t1: e.end - 1 };
    M.tell(e, h.k, h.k === 'star' ? { x: e.x, z: e.z, a0: Math.atan2(L[0].dz, L[0].dx), i: e.wave, ...at } : h.k === 'converge' ? { x: e.ax, z: e.az, a: L.map(q => Math.atan2(q.dz, q.dx)), ...at } : { x: e.x, z: e.z, dx: e.dx, dz: e.dz, gap: h.gap, ...at });
  },
  run(M, e, T) {
    if (!e.lanes) strips.fire(M, e); const a = T - e.t0, h = e.h, w = h.w / 2; if (a < 1) return; const a0 = h.v * (a - 1) * TICK, on = (_, l, p) => Math.abs(l) <= w + p;
    e.lanes.forEach((q, i) => { const a1 = Math.min(q.L, h.v * a * TICK); if (a1 <= a0) return; along(M, e, q, a0, a1, w, on, h.k === 'cross' ? FORM.cross : 1); e.lx = q.x + q.dx * a1; e.lz = q.z + q.dz * a1; tellLane(M, e, i, e.lx, e.lz, w, T); });
    if (T >= e.end - 1) flushLanes(M, e, w);
  },
};
// ── 휘는 줄(뱀처럼, 제비처럼) ──
const bent = {
  fire(M, e) { const h = e.h, T = M.r.tick; e.bows = bowsOf(h); e.end = T + Math.ceil(h.L / h.v * 30) + 1; M.tell(e, h.k, { x: e.x, z: e.z, dx: e.dx, dz: e.dz, L: h.L, w: h.w, v: h.v, ...(h.k === 'snake' ? { amp: h.amp, turns: h.turns } : { b: e.bows }), t0: T, t1: e.end - 1 }); },
  run(M, e, T) {
    const a = T - e.t0, h = e.h, w = h.w / 2, B = e.bows; if (a < 1) return; const a1 = Math.min(h.L, h.v * a * TICK), near = (s, l) => { let c = 0, bd = 1e9; for (const b of B) { const m = bend(h, s, b), d = Math.abs(l - m); if (d < bd) { bd = d; c = m; } } return c; };
    along(M, e, { x: e.x, z: e.z, dx: e.dx, dz: e.dz, L: h.L }, h.v * (a - 1) * TICK, a1, (h.k === 'snake' ? h.amp : h.bow) + w, (s, l, p) => Math.abs(l - near(s, l)) <= w + p, 1, near);
    const m = bend(h, a1, B[B.length >> 1]); e.lx = e.x + e.dx * a1 - e.dz * m; e.lz = e.z + e.dz * a1 + e.dx * m; if (e.evN && T - e.evT >= 3) M.say(e, e.lx, e.lz, h.k === 'snake' ? w : h.bow);
  },
};
// ── 부채꼴로 번져 나감. burn: 지나간 땅이 이만큼(초) 탄다 ──
const gust = {
  fire(M, e) {
    const h = e.h, T = M.r.tick; e.half = h.a * DEG / 2; e.end = T + Math.ceil(h.L / h.v * 30) + 1; M.tell(e, 'gust', { x: e.x, z: e.z, dx: e.dx, dz: e.dz, L: h.L, a: h.a, v: h.v, t0: T, t1: e.end - 1 });
    if (e.s.burn) M.again(e, 1, T + Math.round((e.end - T) / 2), { k: 'scorch', of: h, dur: e.s.burn + (e.end - T) / 60 }, 0);
  },
  run(M, e, T) {
    const a = T - e.t0, h = e.h; if (a < 1) return; const a0 = h.v * (a - 1) * TICK, a1 = Math.min(h.L, h.v * a * TICK), inn = wedge(e, e.half);
    M.reap(e, e.x, e.z, a1, (dx, dz, d) => d >= a0 - .7 && inn(dx, dz, d), away); for (const f of M.foes(e)) { const dx = f.x - e.x, dz = f.z - e.z, d = Math.hypot(dx, dz); if (d >= a0 - 1.7 && d <= a1 + 1 && inn(dx, dz, d, 1.5)) M.duel(e, f, 1); }
    e.lx = e.x + e.dx * a1; e.lz = e.z + e.dz * a1; if (e.evN && (T - e.evT >= 3 || T >= e.end - 1)) M.say(e, e.lx, e.lz, a1 * Math.tan(e.half) * .8);
    if (e.s.el === 'fire' && a % 4 === 0) { const n = 1 + Math.round(a1 * e.half * 2 / 7), t1 = T + Math.round((e.s.burn || 1.6) * 30); for (let i = 0; i < n; i++) { const c = Math.atan2(e.dz, e.dx) + (n > 1 ? (i / (n - 1) - .5) * 1.7 * e.half : 0); M.fields.push({ x: e.x + Math.cos(c) * a1 * .92, z: e.z + Math.sin(c) * a1 * .92, r: 2.6, el: 'fire', t0: T, t1, team: e.team, small: 1 }); } }
  },
};
// 지나간 땅이 계속 탄다: 그 모양(h.of) 안에 남거나 들어선 적병이 쓰러진다
const scorch = {
  fire() {}, run(M, e, T) {
    const A = e.A ||= areaOf(e.h.of, e.x, e.z, e.ax, e.az, e.o.dir); M.reap(e, A.x, A.z, A.R, (dx, dz) => A.has(A.x + dx, A.z + dz), away); if (e.evN && T - e.evT >= 6) M.say(e, e.lx, e.lz, 2.7);
  },
};
// ── 높이 들어 앞을 내리찍음. crack: 둘레의 이 폭(m)에 선 적병은 넘어진다 ──
const smash = {
  fire(M, e) { const h = e.h; e.sx = e.x + e.dx * h.at; e.sz = e.z + e.dz * h.at; e.end = M.r.tick + FORM.chop + 2; cut(e.o, M.r.tick, FORM.chop + 6); },
  run(M, e, T) {
    if (e.cut || T !== e.t0 + FORM.chop) return; const { r } = M, h = e.h, x = e.sx, z = e.sz, C = e.s.crack || 0; M.tell(e, 'smash', { x, z, r: h.r, crack: C }); M.round(e, x, z, h.r);
    for (const f of M.foes(e)) if (Math.hypot(f.x - x, f.z - z) < h.r + 1) M.duel(e, f, 1, x, z); e.lx = x; e.lz = z; M.say(e, x, z, h.r);
    if (C) for (let j = 0; j < r.n; j++) if (r.team[j] !== e.team && r.hp[j] > 0 && !e.hits[j] && r.st[j] < ST.AIR) { const dx = r.x[j] - x, dz = r.z[j] - z, d = Math.hypot(dx, dz) + 1e-6; if (d > h.r + C) continue; const w = .8 + .5 * rand(r.seed, T, j, 211); r.toss(j, dx / d * 5 * w, dz / d * 5 * w, 2.4 * w); r.downT[j] = 20; }
  },
};
// ── 겨눈 곳을 가로질러 땅을 가름 ──
const slit = {
  fire(M, e) { const h = e.h, T = M.r.tick; e.end = T + FORM.slit + 1; M.tell(e, 'slit', { x: e.ax, z: e.az, dx: -e.dz, dz: e.dx, W: h.W, w: h.w, t0: T, t1: T + FORM.slit }); cut(e.o, T, 8); },
  run(M, e, T) {
    const a = T - e.t0, h = e.h, N = FORM.slit; if (a < 1 || a > N) return; const l0 = -h.W / 2 + h.W * (a - 1) / N - .5, l1 = -h.W / 2 + h.W * a / N, H = h.w / 2, at = (dx, dz, p) => { const l = dx * -e.dz + dz * e.dx; return l >= l0 - p && l <= l1 + p && Math.abs(dx * e.dx + dz * e.dz) <= H + p; };
    M.reap(e, e.ax, e.az, Math.hypot(h.W / 2, H), (dx, dz) => at(dx, dz, 0), (dx, dz) => { const s = dx * e.dx + dz * e.dz >= 0 ? 1 : -1; WAY.x = e.dx * s * .8 - e.dz * .4; WAY.z = e.dz * s * .8 + e.dx * .4; });
    for (const f of M.foes(e)) if (at(f.x - e.ax, f.z - e.az, 1.2)) M.duel(e, f, 1, e.ax, e.az); const m = (l0 + l1) / 2; e.lx = e.ax - e.dz * m; e.lz = e.az + e.dx * m; if (e.evN && (a % 2 === 0 || a === N)) M.say(e, e.lx, e.lz, h.W / 6);
  },
};
// ── 던진 바위 ──
const lob = {
  fire(M, e) { const h = e.h, T = M.r.tick; e.t1 = T + Math.round(h.fly * 30); e.end = e.t1 + 1; M.tell(e, 'lob', { x0: e.x, z0: e.z, x: e.ax, z: e.az, r: h.r, t0: T, t1: e.t1 }); cut(e.o, T, 10); },
  run(M, e, T) { if (T !== e.t1) return; const h = e.h, x = e.ax, z = e.az; M.round(e, x, z, h.r); for (const f of M.foes(e)) if (Math.hypot(f.x - x, f.z - z) < h.r + 1) M.duel(e, f, 1, x, z); M.say(e, x, z, h.r); },
};
// ── 둘레를 도는 부적: 안에 든 적은 부적이 스칠 때 쓰러진다. 장수는 걷고 싸운다 ──
const orbit = {
  fire(M, e) { const h = e.h, T = M.r.tick; e.end = T + Math.round(h.dur * 30); M.tell(e, 'orbit', { r: h.r, n: h.n, turn: FORM.turn, t0: T, t1: e.end }); },
  run(M, e, T) {
    const o = e.o, h = e.h, S = 2 * Math.PI / h.n, w = 2 * Math.PI * FORM.turn * TICK, p = w * (T - 1 - e.t0); if (o.out) { e.end = T; return; } if (T <= e.t0) return; e.x = o.x; e.z = o.z;
    const met = (dx, dz) => { let d = (Math.atan2(dz, dx) - p) % S; if (d < 0) d += S; return d < w; };
    M.reap(e, o.x, o.z, h.r, met, away); for (const f of M.foes(e)) { const dx = f.x - o.x, dz = f.z - o.z; if (Math.hypot(dx, dz) < h.r + 1 && met(dx, dz)) M.duel(e, f, FORM.pop); } e.lx = o.x; e.lz = o.z; if (e.evN && T - e.evT >= 3) M.say(e, o.x, o.z, h.r);
  },
};

// 사람이 모는 장수가 지금 겨누는 쪽(o.look은 fight.js가 적는다), 없으면 셈에서 고른 쪽. 부채꼴(half)이나 폭 w의 줄로 L까지 쏘거나 벨 때 처음 쪽(dx, dz)에서 veer 안에서 적이 가장 많은 쪽을 고른다
function turnTo(M, e, o, L, veer, on) {
  if (o.look) { const dx = o.look.x - o.x, dz = o.look.z - o.z, d = Math.hypot(dx, dz); if (d > 1) return [dx / d, dz / d]; }
  const { r } = M, G = r.grid[1 - o.team], a0 = Math.atan2(e.dz, e.dx), N = Math.max(1, Math.round(veer / (5 * DEG))); let best = null, bs = -1e9;
  for (let q = -N; q <= N; q++) {
    const a = a0 + q * veer / N, ux = Math.cos(a), uz = Math.sin(a); let c = 0; for (let p = 0; p < G.m; p++) { const j = G.ids[p], ox = r.x[j] - o.x, oz = r.z[j] - o.z, s = ox * ux + oz * uz; if (s > 0 && s <= L && on(s, ox * -uz + oz * ux)) c += j >= r.n ? 5 : 1; }
    const v = c - Math.abs(q) / N * 1.5; if (v > bs) { bs = v; best = [ux, uz]; }
  }
  return best;
}
// ── 한 발씩 잇달아 쏨: 한 발마다 다시 겨눈다 ──
const salvo = {
  fire(M, e) { const h = e.h, T = M.r.tick; e.end = T + 1; for (let i = 0; i < h.n; i++) M.again(e, i, T + Math.round(i * h.gap * 30), { k: 'ray', L: h.L, w: h.w, v: h.v, i, n: h.n }, FORM.shots / h.n); },
  run() {},
};
const ray = {
  fire() {}, run(M, e, T) {
    const o = e.o, h = e.h, w = h.w / 2, a = T - e.t0; if (e.cut) return;
    if (!e.lit) { e.lit = true; if (o.out || T < o.stun || (h.i && o.flight >= e.root.t0)) { e.cut = true; e.end = T; return; } if (h.i) { const [x, z] = turnTo(M, e.root, o, h.L, FORM.veer * DEG, (s, l) => Math.abs(l) <= w); e.dx = x; e.dz = z; } e.x = o.x; e.z = o.z; e.end = T + Math.ceil(h.L / h.v * 30) + 1; if (T >= o.riding) { cut(o, T, 4); o.atkK = 'shot'; o.fx = e.dx; o.fz = e.dz; o.face = Math.atan2(-e.dz, e.dx); }
      M.tell(e, 'shot', { i: h.i, n: h.n, x: e.x, z: e.z, tx: e.x + e.dx * h.L, tz: e.z + e.dz * h.L, dx: e.dx, dz: e.dz, L: h.L, w: h.w, v: h.v, t0: T, t1: e.end - 1 }); }
    if (a < 1) return; const a1 = Math.min(h.L, h.v * a * TICK); along(M, e, { x: e.x, z: e.z, dx: e.dx, dz: e.dz, L: h.L }, h.v * (a - 1) * TICK, a1, w, (_, l, p) => Math.abs(l) <= w + p); e.lx = e.x + e.dx * a1; e.lz = e.z + e.dz * a1; if (e.evN && T - e.evT >= 3) M.say(e, e.lx, e.lz, w);
  },
};
// ── 잇달아 벰: 벨 때마다 더 넓게, 그때 보는 쪽으로 ──
const combo = {
  fire(M, e) { const h = e.h, T = M.r.tick; e.k = 0; e.next = T + 1; e.end = T + 1 + Math.round((h.n - 1) * h.gap * 30) + 2; },
  run(M, e, T) {
    const { r } = M, o = e.o, h = e.h; if (e.cut) return; if (gone(r, o, e.t0) || T < o.stun) { letGo(M, e); return; } if (e.k >= h.n || T < e.next) return; const i = e.k++, R = Array.isArray(h.r) ? h.r[i] ?? lastOf(h.r) : h.r, half = h.a * DEG / 2; e.next += h.gap * 30;
    if (i) { const [x, z] = turnTo(M, { dx: o.fx, dz: o.fz }, o, R, Math.PI, (s, l) => Math.hypot(s, l) <= R && Math.abs(l) <= s * Math.tan(Math.min(1.45, half))); e.dx = x; e.dz = z; } e.x = o.x; e.z = o.z; o.fx = e.dx; o.fz = e.dz; o.face = Math.atan2(-e.dz, e.dx); cut(o, T, 9);
    const n0 = e.n, m0 = e.m, inn = wedge(e, half); M.reap(e, o.x, o.z, R, (dx, dz, d) => inn(dx, dz, d), away); for (const f of M.foes(e)) { const dx = f.x - o.x, dz = f.z - o.z, d = Math.hypot(dx, dz); if (d < R + 1 && inn(dx, dz, d, 1)) M.duel(e, f, FORM.swing / h.n); }
    M.tell(e, 'swing', { i, of: h.n, r: R, a: h.a, dx: e.dx, dz: e.dz, x: o.x, z: o.z, face: o.face, n: e.m - m0, kill: e.n - n0, p: .7 + .3 * i / h.n }); e.lx = o.x + e.dx * R * .6; e.lz = o.z + e.dz * R * .6; if (e.evN) M.say(e, e.lx, e.lz, R * .5);
  },
};
// ── 방패로 밀어붙임: 넓은 앞줄에 걸린 적병이 앞에 쌓여 밀려가다가 끝에서 한꺼번에 날아간다 ──
const push = {
  fire(M, e) {
    const o = e.o, h = e.h, T = M.r.tick; e.far = Math.max(1, h.L - RUN); e.run = T + Math.ceil(e.far / h.v * 30); e.end = e.run + 2; e.gone = 0; e.load = []; e.pushed = []; o.dashT = -999; o.riding = e.end; o.safe = e.end + 8; M.tell(e, 'push', { x: e.x, z: e.z, dx: e.dx, dz: e.dz, L: h.L, w: h.w, v: h.v, t0: T, t1: e.run });
  },
  run(M, e, T) {
    if (e.cut || e.thrown || T <= e.t0) return; const { r } = M, o = e.o, h = e.h, g = r.ground, H = h.w / 2, lost = gone(r, o, e.t0) || T < o.stun;
    if (!lost) { const step = Math.min(h.v * TICK, e.far - e.gone); g.fix(o.x + e.dx * step, o.z + e.dz * step, o.x, o.z, 1); M.bars.stop(o.team, o.x, o.z, g.tx, g.tz, 1.6); const moved = Math.hypot(M.bars.x - o.x, M.bars.z - o.z); put(o, M.bars.x, M.bars.z, e.dx, e.dz); o.st = 'dash'; if (T === e.t0 + 1) o.stT = T; e.gone += moved; if (moved < step * .35) e.run = Math.min(e.run, T); }
    const front = Math.min(h.L, e.gone + RUN), G = r.grid[1 - e.team];
    for (let p = 0; p < G.m; p++) { const j = G.ids[p]; if (j >= r.n || e.hits[j] || !(r.hp[j] > 0) || r.dmgA[j] > 900) continue; const ox = r.x[j] - e.x, oz = r.z[j] - e.z, a = ox * e.dx + oz * e.dz, l = ox * -e.dz + oz * e.dx; if (a < -.5 || a > front || Math.abs(l) > H) continue; e.hits[j] = 2; e.load.push([j, l, e.load.filter(q => Math.abs(q[1] - l) < FORM.pile).length]); }
    for (const f of M.foes(e)) if (!e.pushed.includes(f)) { const ox = f.x - e.x, oz = f.z - e.z, a = ox * e.dx + oz * e.dz; if (a > -1 && a < front + 1 && Math.abs(ox * -e.dz + oz * e.dx) < H + 1) e.pushed.push(f); }
    if (lost || T >= e.run) {                                                              // 끝에 닿아 한꺼번에 내던진다
      e.thrown = true; for (const [j, l] of e.load) if (r.hp[j] > 0 && r.dmgA[j] <= 900) { e.hits[j] = 0; const s = l / H * .35; M.hit(e, j, e.dx - e.dz * s, e.dz + e.dx * s, 1.25); } for (const f of e.pushed) if (!f.out && T >= f.air) M.duel(e, f, 1, o.x - e.dx, o.z - e.dz);
      e.lx = e.x + e.dx * front; e.lz = e.z + e.dz * front; M.say(e, e.lx, e.lz, H); o.riding = 0; if (lost) letGo(M, e); else e.end = T + 1; return;
    }
    for (const [j, l, k] of e.load) if (r.hp[j] > 0) { r.haltT[j] = Math.max(r.haltT[j], T + 3); g.fix(e.x + e.dx * (front + .3 + k * FORM.pile) - e.dz * l, e.z + e.dz * (front + .3 + k * FORM.pile) + e.dx * l, r.x[j], r.z[j], .6); r.nx[j] = g.tx; r.nz[j] = g.tz; }
    for (const f of e.pushed) if (!f.out && T >= f.air) { const l = (f.x - e.x) * -e.dz + (f.z - e.z) * e.dx; g.fix(e.x + e.dx * (front + 1.2) - e.dz * l, e.z + e.dz * (front + 1.2) + e.dx * l, f.x, f.z, -1); f.x = g.tx; f.z = g.tz; f.vx = e.dx * 6; f.vz = e.dz * 6; f.stunN = Math.max(f.stunN, T + 3); }
  },
};

export const FORMS_RUN = { cross: strips, lanes: strips, star: strips, converge: strips, snake: bent, curve: bent, gust, scorch, smash, slit, lob, orbit, salvo, ray, combo, push };
// 몸이 붙잡히면 끊기는 것(방패로 밀던 것은 스스로 멈추면서 쌓인 사람을 내던진다)
export const FORM_BODY = new Set(['combo', 'smash']);
