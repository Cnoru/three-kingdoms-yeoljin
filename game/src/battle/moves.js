// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 장수의 몸을 움직이는 무장기. foe 적장 한 명만 노린다(맞붙어 쓰는 rush 몰아치기, grab 붙잡아 메치기와 곧게 날아가는 shot 쏘아 맞히기, hook 끌어오기) · dash 꿰뚫고 달리기 · leap 뛰어들기 · zig 여러 번 오가며 꿰뚫기 · spin 움직이며 돌아 베기 · self 힘 돋우기
// cast.js의 Magic이 부른다. fire는 준비 동작이 끝난 때 한 번, run은 그 뒤로 매 tick, e.end에 끝난다. 언제 끊겨도(둘 중 하나가 쓰러지거나 달아나기 시작함, 판이 끝남) stop 하나로 풀린다.
// 장수에게 적는 값: riding 이 tick까지 무장기가 몸을 움직인다 · safe 이 tick까지 병사와 화살에 다치지 않는다 · air 이 tick까지 떠 있어서 아무도 때리지 못한다 · h 뜬 높이(m) · pose 이 tick까지 베는 동작 · spin 이 tick까지 돌며 벤다
import { TICK, K, SK } from './const.js';
import { rand } from './rand.js';
import { GW, colOf, rowOf } from './grid.js';
import { spot } from './command.js';
import { RUN, ZIG } from './area.js';
import { FL, grazed, lurch } from './flight.js';
import { witOf } from './officers.js';
import { SHAPES_RUN } from './shapes.js';
import { FORM_BODY } from './forms.js';
import { WAY, WIND } from './cast.js';
import { toss, weave, tie, tug, hunt, lead, leave, poison, charge } from './feats.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const MOVE = {
  gap: 3.1, room: 5.2,           // 몰아칠 때 두 장수 사이(m), 둘이 잘 보이게 둘레의 병사가 비켜나는 반지름(m)
  last: .4,                      // 여러 번 치는 기술에서 마지막 한 방의 몫
  fling: [5, .4, 9], slip: 9,    // 마지막 한 방에 날아가는 거리(m): 바탕, knock마다, 끝. 그렇게 미끄러지는 시간(tick). 그보다 오래 붙잡는 것은 foeStun이 있는 무장기뿐이다
  lift: 12, up: 3.4,             // 메치기: 들어 올리는 시간(tick)과 높이(m)
  high: 3.4, far: .09,           // 도약의 높이(m): 바탕, 뛰는 거리 1m마다
  chase: 1.5, hold: 24,          // 달아나는 적장이 더 다치는 배수와 붙잡히는 시간(tick)
  close: 1.25,                   // 활을 든 장수가 맞붙은 적장의 무장기에 더 다치는 배수(멀리서 쏘는 대신이다)
  most: 1.3,                     // 한 사람을 노리는 무장기가 적장의 형편에 따라 더 아픈 몫은 모두 곱해서 여기까지다(달아남, 다침, 걸려듦, 멀리서 맞힘)
  slack: 6,                      // 맞붙어 쓰는 무장기: 준비하는 사이에 이만큼(m)까지 더 벌어진 적장은 따라붙어 친다. 더 멀어졌으면 쓰지 않은 것으로 친다
  way: 13,                       // 만군 속의 한 칼이 여는 길은 장수의 등 뒤로 이만큼(m) 더 이어진다
  halt: .12,                     // 던지는 동작을 하는 동안 달리던 말이 더 나아가는 거리(m/s마다 m)
  meant: [9, 5],                 // 곧게 날아가는 것으로 겨눈 적장: 겨눈 곳에서 이만큼(m), 또는 그 줄에서 옆으로 이만큼(m) 안에 선 사람
  sway: [2.8, 1.5, .7], lead: [.6, .9, 1],      // 스스로 쏘는 장수의 겨눔이 20m 앞에서 옆으로 빗나가는 폭의 끝(m, 솜씨마다), 달리는 적장의 앞을 내다보고 쏘는 몫
  hook: [4, 62, 16],             // 끌어온 적장이 서는 자리(내 앞 m), 끌려오는 빠르기(m/s), 가장 오래 걸리는 시간(tick)
  carry: 3.4, wait: 6,           // 밀고 가는 적장과의 사이(m), 되돌아갈 틈이 없을 때 더 기다리는 시간(tick)
  again: 180, ease: [1, .5, .25],                  // 풀려난 지 이만큼(tick) 안에 다른 무장기에 또 붙잡히면 멈추는 시간에 곱하는 수(처음, 두 번째, 그다음)
};
export const SLIDE = .152;                                                                    // 굳은 장수의 처음 빠르기(m/s)에 이것을 곱하면 미끄러지는 거리(m)
const dir = (dx, dz) => Math.atan2(-dz, dx);                                           // face와 같은 셈
const put = (o, x, z, fx, fz) => { o.x = x; o.z = z; o.fx = fx; o.fz = fz; o.face = dir(fx, fz); o.vx = fx * 8.6; o.vz = fz * 8.6; };
const cut = (o, T, n = 5) => { o.atkN++; o.atkK = 'cut'; o.st = 'attack'; o.stT = T; o.pose = T + n; };
const gone = (r, o, t0) => o.out || o.flight >= t0 || !!r.over;                        // 이 무장기를 쓰는 도중에 쓰러졌거나, 달아나기 시작했거나, 판이 끝났다(달아나면서 새로 쓰는 것은 된다)

// 이 무장기가 장수를 붙잡는 시간에 곱하는 수. 6초 안에 잇달아 붙잡히면 절반, 4분의 1로 줄어서 손쓸 틈이 생긴다(두 편 똑같이). 무장기 하나는 몇 번을 치든 한 번으로 센다
export function ease(e, q, T) {
  const m = e.held ||= new Map(); let k = m.get(q); if (k !== undefined) return k;
  if (T - q.heldT > MOVE.again) q.heldN = 0; k = MOVE.ease[Math.min(q.heldN, MOVE.ease.length - 1)]; q.heldN++; m.set(q, k); return k;
}
// 하던 것을 그만둔다. 붙잡힌 적장은 저절로 풀린다(굳는 때를 매 tick 조금씩만 늘려 두었다)
export function letGo(M, e) { const o = e.o, T = M.r.tick; e.end = T; e.cut = true; o.riding = 0; o.air = 0; o.spin = 0; if (o.safe > T) o.safe = T + 4; }
// 때리기 전에 겨눈 적장을 잃었다: 쓰지 않은 것으로 친다
function miss(M, e) { M.refund(e.o, e.c); e.void = true; letGo(M, e); }

// ── 적장 노리기 ──
// 둘레 R 안의 병사를 두 편 모두 밀어낸다. 다치지 않는다. hard: 맞붙는 순간에는 비틀거리며 밀려난다
function room(M, x, z, R, hard) {
  const { r } = M, g = r.ground;
  for (let t = 0; t < 2; t++) {
    const { start, item } = r.grid[t], c0 = colOf(x - R), c1 = colOf(x + R);
    for (let gz = rowOf(z - R), g1 = rowOf(z + R); gz <= g1; gz++) for (let p = start[gz * GW + c0], q = start[gz * GW + c1 + 1]; p < q; p++) {
      const j = item[p]; if (j >= r.n) continue; const dx = r.x[j] - x, dz = r.z[j] - z, d = Math.hypot(dx, dz) + 1e-6; if (d >= R) continue;
      const k = Math.min(.46, (R - d) * .34); g.fix(r.nx[j] + dx / d * k, r.nz[j] + dz / d * k, r.x[j], r.z[j], .6); r.nx[j] = g.tx; r.nz[j] = g.tz;
      if (hard) { r.toss(j, dx / d * (R - d + 1) * 2.2, dz / d * (R - d + 1) * 2.2, 0); r.stag[j] = Math.max(r.stag[j], 9); }
    }
  }
}
// 달려드는 길에 선 병사는 옆으로 밀려난다. 다치지 않는다
function plow(M, e, ux, uz, w = 2.6, foes = false) {
  const { r } = M, { x, z } = e.o, R = Math.max(3.6, w + 1);
  for (let t = 0; t < 2; t++) {
    if (foes && t === e.team) continue;
    const { start, item } = r.grid[t], c0 = colOf(x - R), c1 = colOf(x + R);
    for (let gz = rowOf(z - R), g1 = rowOf(z + R); gz <= g1; gz++) for (let p = start[gz * GW + c0], q = start[gz * GW + c1 + 1]; p < q; p++) {
      const j = item[p]; if (j >= r.n || e.hits[j]) continue; const dx = r.x[j] - x, dz = r.z[j] - z, a = dx * ux + dz * uz, l = dx * -uz + dz * ux; if (a < -1.2 || a > 3.6 || Math.abs(l) > w) continue;
      e.hits[j] = 1; const s = l >= 0 ? 1 : -1, k = 7.4 + (w - 2.6) * 1.6 - Math.abs(l) * 1.3; r.toss(j, -uz * s * k + ux * 1.6, ux * s * k + uz * 1.6, 0); r.stag[j] = Math.max(r.stag[j], 8);
    }
  }
}
// 적장이 맞은 한 방. part 전체 피해 가운데 이 한 방의 몫, last 마지막인가, far 멀리서 맞힌 몫. 이 한 방에 쓰러지면 그것이 마지막이다(true를 돌려준다)
function strike(M, e, i, part, last, dx, dz, far = 1, v = 0) {
  const { r } = M, T = r.tick, { o, foe: q, s } = e, n = e.h.n, run = q.flight >= 0, d = grazed(q, M.pain(s, o, e.pow) * part * (e.struck ? 1 : e.sneak) * M.ward(q) * q.bf.def * M.keen(s, q, e, far), part), slow = s.venom ? s.venom[0] : 0; e.struck = true;
  if (slow) poison(M, e, d * slow * q.bear(2), s.venom[1]); const got = q.harm(d * (1 - slow), 2, last ? 1 : .55 + .3 * i / n, dx, dz, o), dead = q.hp - q.dmgIn <= 0 && T >= q.undyT; e.d = (e.d || 0) + got; if (dead) last = true;
  const m = v || (last ? clamp(MOVE.fling[0] + s.knock * MOVE.fling[1], 0, MOVE.fling[2]) : .7) / SLIDE, held = ease(e, q, T);
  if (last || !(T >= e.free)) { q.vx = dx * m; q.vz = dz * m; q.stun = Math.max(q.stun, T + (last ? Math.max(run ? Math.round(MOVE.hold * FL.held * held) : Math.round(MOVE.slip * Math.max(.5, held)), Math.round((s.foeStun || 0) * 30 * held * (run ? FL.held : 1))) : 4)); q.heldT = q.stun; q.cutT = q.looseT = -1; }                 // 잇달아 붙잡혀 먼저 풀려난 적장은 맞으면서도 움직인다
  r.ev.push({ t: 'strike', team: e.team, o: o.k, foe: q.k, skill: e.id, stage: e.stage, size: e.size, i: last ? n - 1 : i, n, x: q.x, z: q.z, a: dir(dx, dz), dmg: got }); if (last) lurch(r, q);
  if (last) {
    if (!dead) { M.mar(e, q, false); leave(M, e, T, true); } if (n < 2 && (s.foeStun || 0) >= .4 && !dead && q.castT >= 0) M.halt(q);
    for (const S of r.squads[q.team]) if (S.k === q.k && !S.exit && S.n > 0 && Math.hypot(S.cx - q.x, S.cz - q.z) < 30) S.morale = Math.max(K.morLow, S.morale - s.mor * e.pow * .5 * (S.q?.mor ?? 1));
    if (e.h.r > 0 && s.kills > 0) { e.hits.fill(0); M.round(e, q.x, q.z, e.h.r); M.say(e, q.x, q.z, e.h.r); }                                                    // 마지막 한 방의 울림에 그 둘레의 병사도 모두 쓰러진다
  }
  else leave(M, e, T, false);
  return last;
}
// 서로 달려들었을 때: 먼저 닿은 쪽이 이긴다. 같은 순간이면 동전을 던진다
const RUSH = { rush: 1, grab: 1, toss: 1, weave: 1 };
function first(M, e) {
  const T = M.r.tick, w = M.list.find(f => f !== e && !f.cut && f.o === e.foe && f.foe === e.o && RUSH[f.h.by] && !f.hit && f.t1 <= T); if (!w) return true;
  return (rand(M.r.seed, T, 7, 83) < .5 ? 0 : 1) === e.team;
}
export const FLIES = { shot: 1, hook: 1, leash: 1 };                                    // 겨눈 쪽으로 곧게 날아가는 것
const FAR = { ...FLIES, hunt: 1 };                                                      // 장수의 몸은 제자리에 있다
// 멀리서 맞힐수록 더 아픈 몫: 20m까지는 그대로, 닿는 거리의 끝에서 s.far배
export const farOf = (s, d) => (s.far ? 1 + (s.far - 1) * clamp((d - 20) / Math.max(1, s.shape.range - 20), 0, 1) : 1);
const foe = {
  fire(M, e) {
    const { r } = M, o = e.o, h = e.h, T = r.tick; if (FLIES[h.by]) { e.fly = []; e.on = [0, 0, 0, 0]; e.struck = false; e.gap = h.n > 1 ? h.dur * 30 / (h.n - 1) : 0; e.next = T + e.gap; e.end = T + 999; loose(M, e, T); return; }
    let q = e.c.foe; if (!q || q.out || T < q.hideT) q = M.prey(o, e.ax, e.az);
    if (!q || Math.hypot(q.x - o.x, q.z - o.z) > h.range + (h.by === 'hunt' ? 9 : MOVE.slack)) { M.refund(o, e.c); e.end = T; e.cut = e.void = true; return; }          // 준비하는 사이에 적장이 사라졌으면 쓰지 않은 것으로 친다
    e.foe = q; e.i = 0; e.struck = false; const dx = q.x - o.x, dz = q.z - o.z, d = Math.hypot(dx, dz) + 1e-6; o.fx = dx / d; o.fz = dz / d; o.face = dir(dx, dz);
    if (h.by === 'hunt') { hunt(M, e, T); return; }
    e.hit = false; e.sx = o.x; e.sz = o.z; e.t1 = T + clamp(Math.ceil((d - MOVE.gap) / h.v * 30), 3, 24); e.end = o.riding = e.t1 + Math.round(h.dur * 30) + 8; o.safe = e.end + 6; o.dashT = -999;
    r.ev.push({ t: 'rush', team: e.team, o: o.k, foe: q.k, skill: e.id, stage: e.stage, size: e.size, x: o.x, z: o.z, t0: T, t1: e.t1, behind: e.s.behind ? 1 : 0 });
  },
  run(M, e, T) {
    if (e.cut || T <= e.t0) return; if (e.h.by === 'hunt') { hunt(M, e, T); return; } if (FLIES[e.h.by]) { shots(M, e, T); return; }
    const { r } = M, { o, foe: q, h } = e, g = r.ground; if (gone(r, o, e.t0)) { letGo(M, e); return; } if (q.out) { if (e.struck) letGo(M, e); else miss(M, e); return; }
    if (!e.hit) {                                                                      // 달려드는 중. 적장이 움직여도 t1에 꼭 닿는다
      const rear = e.s.behind ? 1 : 0, lead = q.flight >= 0 || rear ? -q.dir * MOVE.gap * 2 : 0, dx = q.x + lead - e.sx, dz = q.z - e.sz, d = Math.hypot(dx, dz) + 1e-6, ux = dx / d, uz = dz / d, u = Math.min(1, (T - e.t0) / (e.t1 - e.t0)), by = rear ? Math.sin(Math.PI * u) * 4 * (e.sz > q.z ? 1 : -1) : 0;                 // 달아나는 적장은 앞질러 막아선다
      g.fix(e.sx + (q.x + lead - ux * MOVE.gap - e.sx) * u, e.sz + (q.z - uz * MOVE.gap - e.sz) * u + by, o.x, o.z, -1); put(o, g.tx, g.tz, ux, uz); o.st = 'dash'; if (T === e.t0 + 1) o.stT = T; plow(M, e, ux, uz); if (u > .5) room(M, q.x, q.z, MOVE.room, false);
      if (T < e.t1) return; if (T < q.air) { e.t1 = q.air + 1; e.t0 = T - 1; e.sx = o.x; e.sz = o.z; e.end = o.riding = e.t1 + Math.round(h.dur * 30) + 8; o.safe = e.end + 6; return; }   // 뛰어오른 적장은 내려앉을 때까지 기다린다
      if (!first(M, e)) { letGo(M, e); return; }
      e.hit = true; e.c1 = T; e.ripe = ripe(q, T); e.free = T + Math.round((h.dur * 30 + 3) * ease(e, q, T) * (q.flight >= 0 ? FL.held : 1)); M.halt(q); q.vx = q.vz = 0; q.stun = Math.max(q.stun, T + 3); room(M, q.x, q.z, MOVE.room, true); e.a = Math.atan2(o.z - q.z, o.x - q.x); e.sd = rand(r.seed, T, o.idx, 84) < .5 ? 1 : -1; e.b = e.a0 = e.a;
      if (e.s.open) { const w = MOVE.gap + MOVE.way, p = spot(g, q.x - ux * w, q.z - uz * w); SHAPES_RUN.part.open(M, e, p.x, p.z, q.x, q.z, 7, e.s.open); }                                              // 온 쪽으로 길이 열린다: 치고 돌아설 길
    }
    const c = T - e.c1, D = Math.round(h.dur * 30), n = h.n; if (h.by === 'grab') { grab(M, e, c); return; } if (h.by === 'toss') { toss(M, e, c); return; } if (h.by === 'weave') { weave(M, e); return; }
    if (e.i >= n) return;                                                              // 마지막 한 방 뒤의 숨 고르기
    if (T < e.free) { q.stun = Math.max(q.stun, T + 3); q.heldT = q.stun; } else if (T < q.air || T < q.riding) { letGo(M, e); return; }              // 먼저 풀려난 적장이 무장기로 빠져나갔다
    room(M, q.x, q.z, MOVE.room, false);
    const at = i => n === 1 ? 3 : i === n - 1 ? D : 1 + Math.round(i * D / (n - .4)), t = at(e.i), from = e.i ? at(e.i - 1) : 0, mv = Math.min(3, Math.max(1, t - from - 1)), w = clamp((c - (t - mv)) / mv, 0, 1);
    // 한 번 칠 때마다 적장의 둘레를 돌아 다른 쪽에서 친다. 마지막은 처음 온 쪽으로 돌아와서 적진 쪽으로 날려 보낸다
    const to = e.i === 0 ? e.a0 : e.i === n - 1 ? e.a0 + .3 * e.sd : e.b + 2.27 * e.sd; let da = (to - e.b) % (2 * Math.PI); if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
    const a = e.b + da * w, R = MOVE.gap; g.fix(q.x + Math.cos(a) * R, q.z + Math.sin(a) * R, o.x, o.z, -1); const fx = q.x - g.tx, fz = q.z - g.tz, m = Math.hypot(fx, fz) + 1e-6; put(o, g.tx, g.tz, fx / m, fz / m); o.st = 'attack';
    if (c < t) return; e.b = to; cut(o, T, 6); const i = e.i++, last = strike(M, e, i, n === 1 ? 1 : i === n - 1 ? MOVE.last : (1 - MOVE.last) / (n - 1), i === n - 1, fx / m, fz / m);
    if (last) { e.i = n; e.end = o.riding = T + 8; o.safe = T + 14; }
  },
};
// 걸려든 적장인가: 멈췄거나, 느려졌거나, 무장기를 준비하고 있다(prey가 더 아프게 하는 때)
export const ripe = (q, T) => T < q.stun || T < q.slowT || T < q.rootT || q.castT >= 0;
// 붙잡아 머리 위로 들었다가(MOVE.lift) 앞으로 메친다
function grab(M, e, c) {
  const { r } = M, T = r.tick, { o, foe: q } = e, g = r.ground, L = MOVE.lift, S = L + 4; if (e.i) return; q.vx = q.vz = 0; q.stun = Math.max(q.stun, T + 3); room(M, o.x, o.z, MOVE.room, false);
  if (c === 0) { e.fx = o.fx; e.fz = o.fz; e.qx = q.x; e.qz = q.z; cut(o, T, L); } put(o, o.x, o.z, e.fx, e.fz); o.vx = o.vz = 0; o.st = 'attack'; o.pose = T + 2;
  if (c <= L) { const u = c / L, v = Math.min(1, u * 2.2); q.h = MOVE.up * u * (2 - u); g.fix(e.qx + (o.x + e.fx * .5 - e.qx) * v, e.qz + (o.z + e.fz * .5 - e.qz) * v, q.x, q.z, -1); q.x = g.tx; q.z = g.tz; return; }
  const u = (c - L) / (S - L); q.h = MOVE.up * (1 - u * u); g.fix(o.x + e.fx * (.5 + 3.4 * u), o.z + e.fz * (.5 + 3.4 * u), q.x, q.z, -1); q.x = g.tx; q.z = g.tz; if (c < S) return;
  q.h = 0; e.i = 1; cut(o, T, 8); strike(M, e, 0, 1, true, e.fx, e.fz, 1, 3 / SLIDE); e.end = o.riding = Math.max(T + 8, Math.min(e.end, e.c1 + Math.round(e.h.dur * 30))); o.safe = e.end + 6;
}
// ── 곧게 날아가는 화살과 창, 갈고리, 쇠사슬 ── 겨눈 쪽으로 h.range까지 날아가고, 처음 닿은 적장이 맞는다. 병사는 막지 못하고 다치지도 않는다. 비켜선 적장은 맞지 않는다
// (x, z)에서 지금 놓으면(wait초 뒤) 그 적장이 있을 자리를 WAY에 적는다. k 달리는 앞을 내다보는 몫, off 20m 앞에서 옆으로 벗어나는 거리(m)
function toward(q, x, z, v, wait, k = 1, off = 0) {
  let ax = q.x, az = q.z; for (let i = 0; i < 2; i++) { const t = wait + Math.hypot(ax - x, az - z) / v; ax = q.x + q.vx * t * k; az = q.z + q.vz * t * k; } const m = off / 20; WAY.x = ax - (az - z) * m; WAY.z = az + (ax - x) * m;
}
// 스스로 쏘는 장수의 겨눔: 솜씨만큼 앞을 내다보고, 솜씨만큼 옆으로 빗나간다
export function waver(r, o, x, z, ax, az, q, v, wait) {
  const w = witOf(r, o.team), T = r.tick, off = MOVE.sway[w] * (rand(r.seed, T, o.idx, 171) + rand(r.seed, T, o.idx, 172) - 1);
  if (q) toward(q, x, z, v, wait, MOVE.lead[w], off); else { WAY.x = ax - (az - z) * off / 20; WAY.z = az + (ax - x) * off / 20; }
}
// 한 발 놓는다. 첫 발은 던지는 동작을 할 때 정한 쪽으로, 잇달아 쏘는 것은 놓을 때마다 겨눈 적장을 새로 겨눈다
function loose(M, e, T) {
  const { r } = M, { o, h, c } = e, i = e.i++; let b = c.bolt, q = c.foe; if (q && (q.out || T < q.hideT)) q = null;
  if (i) {
    let { dx, dz } = b; if (q) { if (c.self) waver(r, o, o.x, o.z, 0, 0, q, h.v, 0); else toward(q, o.x, o.z, h.v, 0); const ux = WAY.x - o.x, uz = WAY.z - o.z, m = Math.hypot(ux, uz); if (m > .5) { dx = ux / m; dz = uz / m; } }
    b = { ...b, i, dx, dz, t0: T, s: 0, off: false }; M.bolts.push(b);
  }
  b.x = o.x; b.z = o.z; b.go = T; e.fly.push(b); r.ev.push({ t: 'hunt', team: e.team, o: o.k, ...(q ? { foe: q.k } : null), skill: e.id, stage: e.stage, size: e.size, i, n: h.n, x: b.x, z: b.z, dx: b.dx, dz: b.dz, L: b.L, v: b.v, w: b.w, t0: T, t1: T + Math.ceil(b.L / b.v * 30) });
  o.atkK = 'shot'; o.atkN++; if (!gone(r, o, e.t0) && T >= o.riding && T >= o.stun) { o.st = 'attack'; o.stT = T; o.fx = b.dx; o.fz = b.dz; o.face = dir(b.dx, b.dz); }
}
// 한 발이 이 tick에 난 길 [s0, s1]에서 처음 닿은 적장. 떠 있는 사람 밑으로는 지나간다
function touched(M, e, b, T) {
  const s0 = b.s, s1 = b.s = Math.min(b.L, b.v * (T - b.go) * TICK); let q = null, at = 1e9;
  for (const f of M.r.offs) { if (f.team === e.team || f.out || f.absent || T < f.hideT || T < f.air) continue; const px = f.x - b.x, pz = f.z - b.z, s = px * b.dx + pz * b.dz; if (s > s0 - 1 && s < s1 + .5 && s < at && Math.abs(pz * b.dx - px * b.dz) <= b.w / 2) { at = s; q = f; } } return q;
}
function shots(M, e, T) {
  const { r } = M, { o, h } = e, n = h.n; if (e.pull) { haul(M, e, T); return; } if (e.tie) { tug(M, e, T); return; } if (e.led) { lead(M, e, T); return; }
  while (e.i < n && T >= e.next) { if (o.out) { e.i = n; break; } loose(M, e, T); e.next += e.gap; }
  let k = 0; for (const b of e.fly) {
    if (b.go >= T) { e.fly[k++] = b; continue; } const q = touched(M, e, b, T); if (!q && b.s < b.L) { e.fly[k++] = b; continue; }
    b.off = true; r.ev.push({ t: 'huntend', team: e.team, o: o.k, skill: e.id, i: b.i, x: q ? q.x : b.x + b.dx * b.s, z: q ? q.z : b.z + b.dz * b.s, foe: q ? q.k : null }); if (!q) continue;
    e.foe = q; e.on[q.idx]++; const last = b.i === n - 1;
    if (h.by === 'shot') { strike(M, e, b.i, n === 1 ? 1 : last ? MOVE.last : (1 - MOVE.last) / (n - 1), last, b.dx, b.dz, farOf(e.s, Math.hypot(q.x - b.x, q.z - b.z)), (last ? 1.5 + e.s.knock * .35 : .5) / SLIDE); continue; }
    if (h.by === 'hook') M.halt(q); strike(M, e, 0, 1, true, -b.dx, -b.dz, 1, .01); if (q.hp - q.dmgIn > 0 && !o.out) (h.by === 'hook' ? reel : tie)(M, e, T);
  }
  e.fly.length = k; if (e.i >= n && !k && !e.led && !e.pull && !e.tie) e.end = T;
}
// 쇠사슬에 걸린 적장이 제 병사들 사이로 끌려와 내 앞에 선다
function reel(M, e, T) {
  const { o, foe: q } = e, g = M.r.ground, dx = q.x - o.x, dz = q.z - o.z, d = Math.hypot(dx, dz) + 1e-6, [near, v, most] = MOVE.hook, w = Math.min(d, near), p = spot(g, o.x + dx / d * w, o.z + dz / d * w), n = clamp(Math.round((d - w) / v * 30), 4, most);
  e.pull = { x0: q.x, z0: q.z, x: p.x, z: p.z, t0: T, t1: T + n }; e.end = T + n + 1; M.tell(e, 'hook', { foe: q.k, x0: q.x, z0: q.z, x: p.x, z: p.z, t0: T, t1: T + n });
}
function haul(M, e, T) {
  const { foe: q, pull: p } = e, g = M.r.ground; if (q.out || T < q.air) { e.end = T; return; } const u = clamp((T - p.t0) / (p.t1 - p.t0), 0, 1), v = u * (2 - u);
  g.fix(p.x0 + (p.x - p.x0) * v, p.z0 + (p.z - p.z0) * v, q.x, q.z, -1); q.x = g.tx; q.z = g.tz; q.vx = q.vz = 0; q.stun = Math.max(q.stun, T + 2); q.heldT = q.stun; q.dashT = -999; if (T >= p.t1) { M.stop(e, q, e.s.foeStun); e.end = T; }
}

// ── 꿰뚫고 달리기. open: 지나간 길이 열려 있다 · carry: 부딪힌 적장을 밀고 간다 · back: 잠시 뒤 떠난 자리로 되돌아온다 ──
const dash = {
  fire(M, e) {
    const o = e.o, h = e.h, T = M.r.tick; e.run = e.end = T + Math.ceil(h.L / h.v * 30); e.gone = 0; o.dashT = -999; o.riding = e.end; o.safe = e.end + 14; e.line = [{ dx: e.dx, dz: e.dz }]; if (e.s.back) { e.backT = e.run + Math.round(e.s.back * 30); e.end = e.backT + 999; }
    if (e.s.open) e.lane = M.bars.add({ k: 'lane', team: o.team, x: o.x, z: o.z, dx: e.dx, dz: e.dz, L: 1, w: h.w, t0: T, t1: e.run + Math.round(e.s.open * 30) });
  },
  run(M, e, T) {
    if (e.lateT) { if (T >= e.lateT && !e.fallen) fallLate(M, e, T); return; }
    if (e.cut || T <= e.t0) return; const { r } = M, o = e.o, h = e.h, s = e.s, g = r.ground; if (gone(r, o, e.t0)) { if (e.backT && T > e.run) { e.cut = true; e.end = T; } else letGo(M, e); return; }
    if (e.home) { home(M, e, T); return; } if (T > e.run) { if (T < e.backT) return; if (o.castT >= 0 || T < o.riding || T < o.air || T < o.spin || T < o.stun) { e.backT = T + MOVE.wait; if (T > e.run + 180) e.end = T; return; } turnHome(M, e, T); return; }
    const ox = o.x, oz = o.z, at = (ox - e.x) * e.dx + (oz - e.z) * e.dz, to = Math.min(h.L, Math.max(at, e.gone) + h.v * TICK); g.fix(e.x + e.dx * to, e.z + e.dz * to, ox, oz, 1); M.bars.stop(o.team, ox, oz, g.tx, g.tz, 1.6); const nx = M.bars.x, nz = M.bars.z, moved = Math.hypot(nx - ox, nz - oz), a0 = e.gone; e.gone = Math.max(a0, Math.min(to, at + moved));                       // 그려진 땅의 끝에서 꼭 멈춘다
   
    put(o, nx, nz, e.dx, e.dz); o.st = 'dash'; if (T === e.t0 + 1) o.stT = T; if (s.open) { plow(M, e, e.dx, e.dz, h.w / 2 + .6); e.lane.L = e.gone; }
    if (s.late) passBy(M, e, a0, e.gone + RUN, h.w / 2); else M.sweep(e, e.x, e.z, e.line, a0, e.gone + (h.k === 'lunge' ? Math.min(RUN, h.L - e.gone) : RUN), h.w, h.k === 'lunge' ? .5 : 1); e.lx = nx; e.lz = nz;
    if (s.carry) { e.mate ||= M.foes(e).find(q => (e.root.met & 1 << q.idx) && Math.hypot(q.x - nx, q.z - nz) < 7) || null; const q = e.mate; if (q && !q.out && T >= q.air) { M.halt(q); g.fix(nx + e.dx * MOVE.carry, nz + e.dz * MOVE.carry, q.x, q.z, -1); q.x = g.tx; q.z = g.tz; q.vx = e.dx * 12; q.vz = e.dz * 12; q.stun = Math.max(q.stun, T + 6); q.heldT = q.stun; } }
    if (e.evN && T - e.evT >= 3) M.say(e, nx, nz, h.w / 2);
    if (moved < h.v * TICK * .35) e.run = Math.min(e.run, T + 1); if (T >= e.run - (s.late || h.k === 'lunge' ? 0 : 1)) { o.riding = 0; if (s.late) { e.lateT = T + Math.round(s.late * 30); e.end = e.lateT + 1; o.safe = Math.max(o.safe, e.lateT); return; } if (h.k === 'lunge') { M.round(e, nx, nz, h.r); for (const f of M.foes(e)) if (Math.hypot(f.x - nx, f.z - nz) < h.r + 1) M.duel(e, f, .5, nx, nz); M.tell(e, 'burst', { x: nx, z: nz, r: h.r }); M.say(e, nx, nz, h.r); } if (!s.back) e.end = Math.min(e.end, T + 1); else { e.run = T; e.backT = T + Math.round(s.back * 30); } if (s.open) SHAPES_RUN.part.tell(M, e, e.lane); }
  },
};
// 번개처럼 지나간 자리: 스친 적병은 그 자리에 굳었다가 s.late초 뒤에 한꺼번에 쓰러진다
function passBy(M, e, a0, a1, H) {
  const { r } = M, G = r.grid[1 - e.team], from = Math.max(0, a0 - .7), T = r.tick, hold = T + Math.round(e.s.late * 30) + 30; e.cutBy ||= [];
  for (let p = 0; p < G.m; p++) { const j = G.ids[p]; if (j >= r.n || e.hits[j] || !(r.hp[j] > 0) || r.dmgA[j] > 900) continue; const ox = r.x[j] - e.x, oz = r.z[j] - e.z, a = ox * e.dx + oz * e.dz; if (a < from || a > a1 || Math.abs(ox * -e.dz + oz * e.dx) > H) continue; e.hits[j] = 2; e.cutBy.push(j); r.haltT[j] = Math.max(r.haltT[j], hold); }
  for (const f of M.foes(e)) { const ox = f.x - e.x, oz = f.z - e.z, a = ox * e.dx + oz * e.dz; if (a >= from - 1 && a <= a1 + .85 && Math.abs(ox * -e.dz + oz * e.dx) < H + 1.5) { e.cutOff ||= new Set(); e.cutOff.add(f); } }
}
function fallLate(M, e, T) {
  const { r } = M, o = e.o; e.fallen = true; e.end = T + 1; M.tell(e, 'bolt', { i: 0, n: 1, x0: o.x, z0: o.z, x: e.x, z: e.z, late: 1, w: e.h.w });
  for (const j of e.cutBy || []) if (r.hp[j] > 0 && r.dmgA[j] <= 900) { const s = rand(r.seed, T, j, 212) < .5 ? -1 : 1; e.hits[j] = 0; r.haltT[j] = 0; M.hit(e, j, e.dx * .5 - e.dz * s * .7, e.dz * .5 + e.dx * s * .7); }
  for (const f of e.cutOff || []) M.duel(e, f, 1, e.x, e.z); const L = e.gone / 2; e.lx = e.x + e.dx * L; e.lz = e.z + e.dz * L; M.say(e, e.lx, e.lz, L);
}
function turnHome(M, e, T) {
  const o = e.o, L = Math.hypot(e.x - o.x, e.z - o.z); if (L < 3) { e.end = T; return; } const n = clamp(Math.ceil(L / e.h.v * 30), 5, 40); e.home = { x: o.x, z: o.z, t0: T, t1: T + n, L, l: [{ dx: (e.x - o.x) / L, dz: (e.z - o.z) / L }] }; e.hits.fill(0); o.dashT = -999; o.riding = e.end = T + n; o.safe = e.end + 8;
  M.tell(e, 'back', { x: o.x, z: o.z, tx: e.x, tz: e.z, t0: T, t1: T + n });
}
function home(M, e, T) {
  const o = e.o, b = e.home, g = M.r.ground, u = (T - b.t0) / (b.t1 - b.t0), v = (T - 1 - b.t0) / (b.t1 - b.t0); g.fix(b.x + (e.x - b.x) * u, b.z + (e.z - b.z) * u, o.x, o.z, -1); put(o, g.tx, g.tz, b.l[0].dx, b.l[0].dz); o.st = 'dash'; if (T === b.t0 + 1) o.stT = T;
  M.sweep(e, b.x, b.z, b.l, b.L * v, b.L * u + RUN, e.h.w); e.lx = o.x; e.lz = o.z; if (e.evN && T - e.evT >= 3) M.say(e, o.x, o.z, e.h.w / 2);
}

// ── 뛰어들기: 포물선으로 날아가 내려앉으며 둘레를 친다. 뜬 동안은 아무도 때리지 못하고 아무것도 막지 않는다. 성벽과 닫힌 성문은 넘지 못한다(전장의 끝) ──
const leap = {
  fire(M, e) {
    const { r } = M, o = e.o, h = e.h, T = r.tick; let dx = e.ax - o.x, dz = e.az - o.z; const d = Math.hypot(dx, dz); if (d > h.range) { dx *= h.range / d; dz *= h.range / d; } const p = spot(r.ground, o.x + dx, o.z + dz), L = Math.hypot(p.x - o.x, p.z - o.z);
    e.sx = o.x; e.sz = o.z; e.tx = p.x; e.tz = p.z; e.t1 = T + Math.round(clamp(L / h.v, .35, .9) * 30); e.H = MOVE.high + L * MOVE.far; o.air = e.t1; e.end = o.riding = e.t1 + 5; o.dashT = -999; if (L > .5) { e.dx = (p.x - o.x) / L; e.dz = (p.z - o.z) / L; }
    r.ev.push({ t: 'leap', team: e.team, o: o.k, skill: e.id, stage: e.stage, size: e.size, x: o.x, z: o.z, tx: p.x, tz: p.z, t0: T, t1: e.t1 });
  },
  run(M, e, T) {
    if (e.cut || T <= e.t0) return; const { r } = M, o = e.o, h = e.h, s = e.s; if (o.out || o.flight >= e.t0) { letGo(M, e); return; }
    if (T <= e.t1) { const u = (T - e.t0) / (e.t1 - e.t0); put(o, e.sx + (e.tx - e.sx) * u, e.sz + (e.tz - e.sz) * u, e.dx, e.dz); o.h = 4 * e.H * u * (1 - u); o.st = 'dash'; if (T === e.t0 + 1) o.stT = T; }
    if (T !== e.t1) return; o.h = 0; o.vx = o.vz = 0; cut(o, T, 6); e.x = o.x; e.z = o.z; o.safe = T + 24;
    r.ev.push({ t: 'land', team: e.team, o: o.k, skill: e.id, stage: e.stage, size: e.size, x: o.x, z: o.z, r: h.r }); const share = SK.echo[s.echo]; e.fixed = true;
    M.round(e, e.x, e.z, h.r); for (const f of M.foes(e)) if (Math.hypot(f.x - e.x, f.z - e.z) < h.r + 1) M.duel(e, f, 1); M.say(e, e.x, e.z, h.r);
    if (share) for (let i = 1; i < share.length; i++) M.again(e, i, T + i * SK.gap.ring, { k: 'ring', r: h.r }, share[i], share.length);
    if (s.after) r.ev.push({ t: 'self', team: e.team, o: o.k, skill: e.id, stage: e.stage, size: e.size, t0: T, t1: M.own(e, s.after) }); if (s.call) SHAPES_RUN.call.summon(M, e, s.call, e.x, e.z);
  },
};

// ── 여러 번 오가기: 한 번 꿰뚫을 때마다 가장 빽빽한 무리를 지나는 쪽으로 돈다. 알린 둘레를 벗어나지 않고, 마지막은 우리 쪽에 가깝게 끝난다 ──
const zig = {
  fire(M, e) { const o = e.o, L = e.h.L; e.turn = 0; e.share = 1 / e.h.n; e.cx = e.x + e.dx * L * ZIG.at; e.cz = e.z + e.dz * L * ZIG.at; e.pen = L * ZIG.R - Math.hypot(RUN, e.h.w / 2); o.dashT = -999; pass(M, e, e.dx, e.dz, M.r.tick); },
  run(M, e, T) {
    if (e.cut || T <= e.t0) return; const { r } = M, o = e.o, h = e.h; if (gone(r, o, e.t0)) { letGo(M, e); return; }
    if (T > e.b) { if (T <= e.b + 2) return; if (e.turn >= h.n) return; const [x, z] = turnTo(M, e, e.turn === h.n - 1); pass(M, e, x, z, T); return; }
    const u = (T - e.a) / (e.b - e.a), a0 = e.far * (T - 1 - e.a) / (e.b - e.a); r.ground.fix(e.sx + (e.tx - e.sx) * u, e.sz + (e.tz - e.sz) * u, o.x, o.z, -1); const x = r.ground.tx, z = r.ground.tz; put(o, x, z, e.ux, e.uz); o.st = 'dash'; if (T === e.a + 1) o.stT = T;
    M.sweep(e, e.sx, e.sz, [{ dx: e.ux, dz: e.uz }], a0, e.far * u + RUN, h.w); e.lx = x; e.lz = z; if (e.evN && T - e.evT >= 3) M.say(e, x, z, h.w / 2);
    if (T === e.b && e.turn >= h.n) { e.end = o.riding = T + 2; o.safe = T + 8; o.vx *= .4; o.vz *= .4; }
  },
};
// (x, z)에서 (ux, uz) 쪽으로 알린 둘레 안에 머물며 갈 수 있는 길이. 칼이 닿는 폭까지 그 안에 든다(area.js의 boundOf)
const inner = (e, x, z, ux, uz) => { const qx = x - e.cx, qz = z - e.cz, b = qx * ux + qz * uz, D = b * b - qx * qx - qz * qz + e.pen * e.pen; return D > 0 ? Math.max(0, Math.sqrt(D) - b) : 0; };
function pass(M, e, dx, dz, T) {
  const { r } = M, o = e.o, h = e.h, far = Math.min(h.L, inner(e, o.x, o.z, dx, dz)), p = spot(r.ground, o.x + dx * far, o.z + dz * far), ex = p.x - o.x, ez = p.z - o.z, m = Math.hypot(ex, ez); e.ux = m > .5 ? ex / m : dx; e.uz = m > .5 ? ez / m : dz; e.far = m;
  e.sx = o.x; e.sz = o.z; e.tx = p.x; e.tz = p.z; e.a = T; e.b = T + Math.max(4, Math.ceil(m / h.v * 30)); e.hits.fill(0); e.duelt.fill(0); const left = h.n - 1 - e.turn; o.riding = e.end = e.b + 4 + left * 24; o.safe = e.end;
  r.ev.push({ t: 'zig', team: e.team, o: o.k, skill: e.id, stage: e.stage, size: e.size, i: e.turn++, n: h.n, x: o.x, z: o.z, tx: p.x, tz: p.z, t0: T, t1: e.b }); o.atkN++;
}
// 다음에 꿰뚫을 쪽: 스물네 방향의 길마다 선 적을 세어 고른다
function turnTo(M, e, last) {
  const { r } = M, o = e.o, h = e.h, g = r.ground, G = r.grid[1 - e.team], w = h.w / 2 + 1, L = h.L; let bx = -o.dir, bz = 0, bs = -1e9, home = e.x * o.dir; for (const S of r.squads[e.team]) if (S.k === o.k && S.n > 0) home = Math.max(home, S.ax * o.dir);
  for (let q = 0; q < 24; q++) {
    const a = q * Math.PI / 12, ux = Math.cos(a) * o.dir, uz = Math.sin(a), far = Math.min(L, inner(e, o.x, o.z, ux, uz)), X = clamp(o.x + ux * far, g.xmin + 2, g.xmax - 2), Z = clamp(o.z + uz * far, 1.5 - g.zmax, g.zmax - 1.5), m = Math.hypot(X - o.x, Z - o.z); if (m < L * .45) continue; let c = 0;
    for (let p = 0; p < G.m; p++) { const j = G.ids[p], dx = r.x[j] - o.x, dz = r.z[j] - o.z, s = dx * ux + dz * uz; if (s > 0 && s < m && Math.abs(dx * -uz + dz * ux) < w) c += j >= r.n ? 6 : 1; }
    const deep = X * o.dir - home, s = last ? Math.min(c, 24) * .35 - Math.max(0, deep + 3) * .9 : c - Math.max(0, deep - 26) * .5 - (m < L * .7 ? 4 : 0); if (s > bs) { bs = s; bx = ux; bz = uz; }
  }
  return [bx, bz];
}

// ── 돌면서 베기: 명령대로 움직이면서(제 빠르기의 80%) 같은 사이를 두고 둘레를 벤다 ──
const spin = {
  fire(M, e) { const o = e.o, h = e.h, T = M.r.tick; e.turn = 0; e.share = 1 / h.n; e.gap = h.dur * 30 / h.n; e.next = T + 2; e.end = o.spin = T + Math.round(h.dur * 30); },
  run(M, e, T) {
    if (e.cut) return; const { r } = M, o = e.o, h = e.h; if (gone(r, o, e.t0)) { letGo(M, e); return; } if (e.turn >= h.n || T < e.next) return;
    e.next += e.gap; e.hits.fill(0); e.duelt.fill(0); e.x = o.x; e.z = o.z; r.ev.push({ t: 'turn', team: e.team, o: o.k, skill: e.id, stage: e.stage, size: e.size, i: e.turn++, n: h.n, x: o.x, z: o.z, r: h.r }); cut(o, T, 10);
    M.round(e, o.x, o.z, h.r); for (const f of M.foes(e)) if (Math.hypot(f.x - o.x, f.z - o.z) < h.r + 1) M.duel(e, f, 1); e.lx = o.x; e.lz = o.z; M.say(e, o.x, o.z, h.r);
  },
};

// ── 힘 돋우기: 장수 자신만 세진다. 체력은 차지 않는다. hide: 몸을 감춘다 ──
const self = {
  fire(M, e) { const o = e.o, T = M.r.tick; e.end = T + 4; M.r.ev.push({ t: 'self', team: e.team, o: o.k, skill: e.id, stage: e.stage, size: e.size, t0: T, t1: M.own(e, e.h) }); if (e.s.hide) vanish(M, e); if (e.s.ram) e.end = o.buffs[e.id].t1; },
  run(M, e, T) { if (e.s.ram) charge(M, e, T); },
};
// 몸을 감춘다: 병사와 적장이 알아채지 못한다. 손을 쓰는 순간 드러난다(officers.js의 unveil)
export function vanish(M, e) { const o = e.o, T = M.r.tick; o.hideT = T + Math.round(e.s.hide * 30); o.sneak = e.s.sneak || 1; M.tell(e, 'hide', { t0: T, t1: o.hideT }); }

export const MOVES_RUN = { foe, dash, lunge: dash, leap, zig, spin, self };
// 몸을 움직이는 무장기(붙잡히면 끊긴다)
export const BODILY = e => ((e.h.k === 'dash' || e.h.k === 'lunge') && (e.home || M_T(e) <= e.run) && !e.lateT) || FORM_BODY.has(e.h.k) || e.h.k === 'zig' || e.h.k === 'spin' || e.h.k === 'leap' || e.h.k === 'barrage' || (e.h.k === 'foe' && !FAR[e.h.by]);
const M_T = e => e.o.round.tick;
// 그 자리에서 몸이 떠나는 무장기인가(발이 묶이면 쓰지 못한다)
const MOBILE = new Set(['dash', 'lunge', 'zig', 'leap', 'flit', 'blink', 'push']);
export const mobile = h => MOBILE.has(h.k) || (h.k === 'foe' && !FAR[h.by]);
export { cut, gone, put, plow, strike };
