// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 무장기에 덧붙는 힘
// 적장을 노리는 새 방법: toss 무기에 걸어 등 뒤로 던짐 · weave 여러 쪽에서 엇갈려 지나며 찌름 · leash 쇠사슬로 묶어 멀리 못 가게 함 · hunt 우리 병사가 그 적장에게 몰려감
// 적장에게 남는 것: walk 홀려서 이쪽으로 걸어옴 · bind 발이 묶임(싸울 수는 있다) · venom 독. 우리 편에게 주는 것: ward 적병이 들어오지 못하는 둘레 · haste 함께 싸우는 장수의 무장기를 채움 · few 쓰러지지 않는 결사대 · cleanse, steel 걸린 것을 풀고 한동안 막음 · thorn 때린 적에게 되돌려 줌 · ram 막아서는 병사를 튕겨 냄
// moves.js와 cast.js가 부른다. 값의 뜻은 arts.js 머리에 적혀 있다
import { TICK, ST, SK } from './const.js';
import { spot } from './command.js';
import { FL } from './flight.js';
import { away } from './cast.js';
import { MOVE, SLIDE, strike, letGo, cut, put, ease, plow } from './moves.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const FEAT = {
  throw: 18, arc: 5.5,                       // 던져진 적장이 나는 시간(tick)과 가장 높이 뜬 높이(m)
  pass: 7, side: .8, legs: 7,                // 엇갈려 지날 때 적장을 지나쳐 나아가는 거리(m), 비껴 지나는 폭(m), 한 번 지나는 가장 짧은 시간(tick)
  tug: 38, drag: 9,                          // 쇠사슬에 끌려오는 빠르기(m/s), 이보다 빠르게 끌려오는 동안에는 몸을 가누지 못한다
  walk: 4.8, near: 4,                        // 홀린 적장이 걸어오는 빠르기(m/s), 멈추는 거리(m)
  ram: .72,                                  // 튕겨 내는 폭의 절반(ram에 곱한다)
  half: .5,                                  // 무장기를 채워 주는 장수 자신이 받는 몫
  thorn: .5,                                 // 가시에 맞은 적병이 쓰러질 확률(thorn에 곱한다)
};

// ── 적장을 들어 올려 등 뒤로 던진다. 떨어진 자리 둘레(h.r)의 적병도 쓰러진다 ──
export function toss(M, e, c) {
  const { r } = M, T = r.tick, { o, foe: q, h } = e, g = r.ground, L = MOVE.lift, S = L + FEAT.throw; if (e.i) return; q.vx = q.vz = 0; q.stun = Math.max(q.stun, T + 3); q.heldT = q.stun;
  if (c === 0) { e.fx = o.fx; e.fz = o.fz; e.qx = q.x; e.qz = q.z; e.to = spot(g, o.x - o.fx * h.back, o.z - o.fz * h.back); cut(o, T, L); e.end = o.riding = T + S + 8; o.safe = e.end + 6; M.tell(e, 'toss', { foe: q.k, x0: o.x, z0: o.z, x: e.to.x, z: e.to.z, r: h.r, h: FEAT.arc, t0: T + L, t1: T + S }); }
  put(o, o.x, o.z, e.fx, e.fz); o.vx = o.vz = 0; o.st = 'attack'; o.pose = T + 2;
  if (c <= L) { const u = c / L, v = Math.min(1, u * 2.2); q.h = MOVE.up * u * (2 - u); g.fix(e.qx + (o.x + e.fx * .5 - e.qx) * v, e.qz + (o.z + e.fz * .5 - e.qz) * v, q.x, q.z, -1); q.x = g.tx; q.z = g.tz; if (c === L) cut(o, T, 8); return; }
  const u = (c - L) / (S - L); q.h = MOVE.up * (1 - u) + 4 * FEAT.arc * u * (1 - u); q.x = o.x + (e.to.x - o.x) * u; q.z = o.z + (e.to.z - o.z) * u; if (c < S) return;
  q.h = 0; q.x = e.to.x; q.z = e.to.z; e.i = 1; const d = Math.hypot(q.x - o.x, q.z - o.z) + 1e-6; strike(M, e, 0, 1, true, (q.x - o.x) / d, (q.z - o.z) / d, 1, 2 / SLIDE); e.end = o.riding = T + 6; o.safe = T + 12;
}

// ── 적장을 가로질러 n번 지난다. 지날 때마다 π/n씩 꺾어서, 홀수 번이면 처음 온 쪽으로 돌아와 선다. 지나는 길(폭 w)의 적병도 쓰러진다 ──
export function weave(M, e) {
  const { r } = M, T = r.tick, { o, foe: q, h } = e, n = h.n, per = Math.max(FEAT.legs, Math.round(h.dur * 30 / n));
  if (e.i < n) { if (T < e.free) { q.stun = Math.max(q.stun, T + 3); q.heldT = q.stun; } else if (T < q.air || T < q.riding) { letGo(M, e); return; } }
  if (!e.leg || T > e.leg.b) {
    const k = e.leg ? e.leg.k + 1 : 0; if (k >= n) return; const d = Math.hypot(q.x - o.x, q.z - o.z) + 1e-6, a = Math.atan2(q.z - o.z, q.x - o.x);
    e.leg = { k, a: T - (k ? 1 : 0), b: T - (k ? 1 : 0) + per, x0: o.x, z0: o.z, way: a + Math.PI / n, uc: d / (d + FEAT.pass), side: k & 1 ? 1 : -1, x1: 0, z1: 0, cx: 0, cz: 0, hit: false }; e.end = o.riding = T + (n - k) * per + 6; o.safe = e.end + 6;
    r.ev.push({ t: 'zig', team: e.team, o: o.k, foe: q.k, skill: e.id, stage: e.stage, size: e.size, i: k, n, x: o.x, z: o.z, tx: q.x + Math.cos(e.leg.way) * FEAT.pass, tz: q.z + Math.sin(e.leg.way) * FEAT.pass, t0: T, t1: e.leg.b }); o.atkN++;
  }
  const l = e.leg, u = Math.min(1, (T - l.a) / (l.b - l.a)), x0 = o.x, z0 = o.z; let x, z;
  if (!l.hit) { const m = Math.hypot(q.x - l.x0, q.z - l.z0) + 1e-6, sx = -(q.z - l.z0) / m * l.side * FEAT.side, sz = (q.x - l.x0) / m * l.side * FEAT.side, w = Math.min(1, u / l.uc); x = l.x0 + (q.x + sx - l.x0) * w; z = l.z0 + (q.z + sz - l.z0) * w; l.cx = x; l.cz = z; }
  else { const w = clamp((u - l.uc) / (1 - l.uc), 0, 1); x = l.cx + (l.x1 - l.cx) * w; z = l.cz + (l.z1 - l.cz) * w; }
  const dx = x - x0, dz = z - z0, d = Math.hypot(dx, dz); if (d > .02) put(o, x, z, dx / d, dz / d); o.st = 'dash'; if (T === l.a + 1) o.stT = T;
  if (d > .02) { const H = h.w / 2, ux = dx / d, uz = dz / d; M.reap(e, x0, z0, d + H + .1, (ax, az) => { const s = ax * ux + az * uz; return s >= -.6 && s <= d + 1 && Math.abs(ax * -uz + az * ux) <= H; }, (ax, az) => { const s = ax * -uz + az * ux >= 0 ? 1 : -1; away(ux * .5 - uz * s * .8, uz * .5 + ux * s * .8, 1); }); if (e.evN && T - e.evT >= 3) M.say(e, x, z, H); }
  if (!l.hit && u >= l.uc) {
    l.hit = true; const p = spot(r.ground, l.cx + Math.cos(l.way) * FEAT.pass, l.cz + Math.sin(l.way) * FEAT.pass); l.x1 = p.x; l.z1 = p.z; const i = e.i++, end = i === n - 1; cut(o, T, 5);
    if (strike(M, e, i, n === 1 ? 1 : end ? MOVE.last : (1 - MOVE.last) / (n - 1), end, Math.cos(l.way), Math.sin(l.way))) { e.i = n; e.leg.k = n; e.end = o.riding = l.b + 2; o.safe = l.b + 10; }
  }
}

// ── 쇠사슬: 걸린 적장은 h.dur초 동안 이쪽에서 h.len보다 멀리 가지 못한다 ──
export function tie(M, e, T) { const { foe: q, h } = e, k = ease(e, q, T) * (q.flight >= 0 ? .75 : 1); e.tie = { t0: T, t1: T + Math.round(h.dur * 30 * k) }; e.end = e.tie.t1; M.tell(e, 'leash', { foe: q.k, len: h.len, t0: T, t1: e.end }); }
export function tug(M, e, T) {
  const { r } = M, { o, foe: q, h } = e, g = r.ground; if (o.out || q.out || r.over || M.firm(q)) { if (T < e.end) M.tell(e, 'leash', { foe: q.k, len: h.len, t0: e.tie.t0, t1: T, off: 1 }); e.end = T; return; } if (q.warn || T < q.air || (T < q.riding && T >= q.stun)) return;
  const dx = o.x - q.x, dz = o.z - q.z, d = Math.hypot(dx, dz) + 1e-6, far = d - h.len; if (far <= 0) return; const v = Math.min(far, FEAT.tug * TICK), ux = dx / d, uz = dz / d; g.fix(q.x + ux * v, q.z + uz * v, q.x, q.z, -1); q.x = g.tx; q.z = g.tz;
  const out = -(q.vx * ux + q.vz * uz); if (out > 0) { q.vx += ux * out; q.vz += uz * out; } if (T - q.dashT < 18) q.dashT = -999; if (v > FEAT.drag * TICK) { q.stun = Math.max(q.stun, T + 2); q.cutT = q.looseT = -1; }
}

// ── 몰이사냥: 둘레 R 안의 우리 병사가 speed배로 달려가 그 적장만 에워싼다 ──
export function hunt(M, e, T) {
  const { r } = M, { o, foe: q, h } = e; if (T === e.t0) { e.end = T + Math.round(h.dur * 30); e.men = []; for (let j = 0; j < r.n; j++) if (r.team[j] === e.team && r.hp[j] > 0 && r.st[j] !== ST.GONE && !r.sqs[r.sq[j]].exit && Math.hypot(r.x[j] - o.x, r.z[j] - o.z) <= h.R) e.men.push(j); e.m = e.men.length; M.tell(e, 'prey', { foe: q.k, men: e.men, t0: T, t1: e.end }); }
  if (q.out || o.out || r.over || T < q.hideT) { for (const j of e.men) if (r.lureO[j] === q.idx) r.lureT[j] = 0; e.end = T; return; } if ((T - e.t0) % SK.lure) return;
  for (const j of e.men) if (r.team[j] === e.team && r.hp[j] > 0) { r.lureT[j] = e.end; r.lureO[j] = q.idx; r.slowT[j] = Math.min(e.end, T + SK.lure + 2); r.slowV[j] = h.speed; }
}

// ── 적장에게 남는 것 ──
// 마지막 한 방(또는 한 방마다)에 남긴다. 붙잡는 시간은 잇달아 붙잡히면 준다(ease). 발을 묶는 것은 잇달아 날아간 것을 모두 맞은 적장에게만
export function leave(M, e, T, last) {
  const { s, foe: q } = e; if (q.out || M.firm(q)) return; const run = q.flight >= 0 ? FL.held : 1, sec = v => Math.round(v * 30 * ease(e, q, T) * run);
  if (s.bind && s.slow && !last) { q.slowT = T + Math.round(s.slow[1] * 30); q.slowV = q.flight >= 0 ? 1 - (1 - s.slow[0]) * SK.soft : s.slow[0]; }
  if (!last) return; if (s.bind && !(e.on && e.on[q.idx] < e.h.n)) { q.rootT = Math.max(q.rootT, T + sec(s.bind)); M.tell(e, 'root', { foe: q.k, x: q.x, z: q.z, t0: T, t1: q.rootT }); }
  if (s.pin) { const t1 = T + Math.round(s.pin * 30); q.dashCd = Math.max(q.dashCd, t1); if (T - q.dashT < 18) q.dashT = -999; M.tell(e, 'pin', { foe: q.k, t0: T, t1 }); }
  if (s.walk) { if (!q.warn) M.halt(q); e.led = T + sec(s.walk); e.end = Math.max(e.end, e.led); M.tell(e, 'walk', { foe: q.k, t0: T, t1: e.led }); }
}
// 홀린 적장이 이쪽으로 걸어온다. 그동안 아무것도 하지 못한다. R을 알리고 있었으면 다 쓰고 나서 걸어온다
export function lead(M, e, T) {
  const { r } = M, { o, foe: q } = e, g = r.ground; if (T >= e.led || o.out || q.out || r.over || M.firm(q)) { e.end = T; return; } if (q.warn) { e.led++; e.end = Math.max(e.end, e.led); return; } const dx = o.x - q.x, dz = o.z - q.z, d = Math.hypot(dx, dz) + 1e-6, v = d > FEAT.near ? Math.min(d - FEAT.near, FEAT.walk * TICK) : 0;
  q.stun = Math.max(q.stun, T + 2); q.heldT = q.stun; q.walkT = T + 2; if (!v) { q.vx = q.vz = 0; return; } M.bars.stop(q.team, q.x, q.z, q.x + dx / d * v, q.z + dz / d * v, 1.7); g.fix(M.bars.x, M.bars.z, q.x, q.z, 1.2); q.x = g.tx; q.z = g.tz; q.vx = q.vz = 0; q.fx = dx / d; q.fz = dz / d; q.face = Math.atan2(-dz, dx);
}
// 독: 이 한 방의 몫 가운데 천천히 다칠 만큼(d)을 sec초에 나누어 받는다. 다시 맞으면 남은 것과 합쳐 새로 센다
export function poison(M, e, d, sec) { const q = e.foe, T = M.r.tick; if (!(d > 0) || M.firm(q)) return; q.venomD += d; q.venomT = T + Math.round(sec * 30); M.tell(e, 'venom', { foe: q.k, t0: T, t1: q.venomT }); }
export function ooze(q, T) { const d = q.venomD / Math.max(1, q.venomT - T); q.venomD = T >= q.venomT ? 0 : q.venomD - d; q.dmgIn += d; q.from[2] += d; }

// ── 우리 편에게 주는 것. 무장기가 나가는 때 한 번 부른다 ──
export function lend(M, e) {
  const { r } = M, { s, o } = e, T = r.tick, sec = v => T + Math.round(v * 30);
  if (s.haste) for (const q of r.off[o.team]) if (!q.out && !q.absent) { const v = s.haste * (q === o ? FEAT.half : 1); for (let i = 0; i < 3; i++) q.fill[i] = Math.min(1, q.fill[i] + v); M.tell(e, 'haste', { mate: q.k, share: v }); }
  if (s.few) {
    const L = []; for (let j = 0; j < r.n; j++) if (r.team[j] === o.team && r.hp[j] > 0 && r.st[j] !== ST.GONE && !r.guest[j] && !r.sqs[r.sq[j]].exit) L.push([Math.hypot(r.x[j] - o.x, r.z[j] - o.z), j]); L.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const men = L.slice(0, Math.max(1, Math.round(s.few * r.thin))).map(q => q[1]), t1 = sec(s.undying); for (const j of men) { r.guardT[j] = t1; r.guardV[j] = 0; if (s.band) { r.weakT[j] = t1; r.weakV[j] = s.band; } } e.n = 0; e.m = men.length; M.tell(e, 'band', { men, t0: T, t1 });
  }
  if (s.cleanse) { M.purge(o.team); M.steelT[o.team] = Math.max(M.steelT[o.team], sec(s.steel || 0)); M.tell(e, 'cleanse', { x: o.x, z: o.z, t0: T, t1: M.steelT[o.team] }); }
  if (s.thorn) { o.thornT = sec(e.h.dur || 0); o.thornV = s.thorn; o.thornS = { skill: e.id, stage: e.stage, size: e.size }; }
}
// 말로 들이받아 막아서는 적병을 튕겨 낸다(다치지 않는다). 힘 돋우기(self)가 이어지는 동안 매 tick
export function charge(M, e, T) { const o = e.o, v = Math.hypot(o.vx, o.vz); if (o.out || M.r.over || !o.own.ram) { e.end = T; return; } if ((T - e.t0) % 12 === 0) e.hits.fill(0); if (v > 5 && T >= o.air) plow(M, e, o.vx / v, o.vz / v, e.s.ram * FEAT.ram, true); }

// ── 적병이 들어오지 못하는 둘레. 안에 있던 적병은 싸우지 못하고 밖으로 물러난다(적장은 드나든다) ──
const ward = {
  fire(M, e) { const o = e.o, T = M.r.tick; e.end = T + Math.round(e.h.dur * 30); M.bars.add({ k: 'ward', team: o.team, x: o.x, z: o.z, r: e.h.r, t0: T, t1: e.end }); M.tell(e, 'ward', { x: o.x, z: o.z, r: e.h.r, t0: T, t1: e.end }); },
  run(M, e, T) { const { r } = M; if ((T - e.t0) % 15) return; let m = 0; for (let j = 0; j < r.n; j++) if (r.team[j] !== e.team && r.hp[j] > 0 && r.st[j] !== ST.GONE && Math.hypot(r.x[j] - e.x, r.z[j] - e.z) < e.h.r + 2.5) m++; e.m = Math.max(e.m, m); },
};
export const FEATS_RUN = { ward };
