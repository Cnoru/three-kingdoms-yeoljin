// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 꾀와 길과 불러내기. taunt 도발 · decoy 분신 · charm 매혹 · part 길 열기 · wall 벽 세우기 · call 병사 불러내기 · blink 옮겨 가기 · bounce 옮겨 다니는 벼락 · storm 회오리 · device 쇠뇌 · barrage 쏟아 붓기 · zone 깃발의 둘레
// cast.js의 Magic이 부른다(fire 한 번, run 매 tick). 아래의 Bars는 적이 지나지 못하는 자리를 맡는다: 벽, 열린 길, 닫힌 땅, 우리(가두기)
import { ST, SK, TYPE } from './const.js';
import { rand } from './rand.js';
import { spot } from './command.js';
import { letGo, vanish, gone, cut } from './moves.js';
import { away } from './cast.js';
import { cover, HOT, EYE } from './area.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const TYPES = { sword: 0, spear: 1, bow: 2, cav: 3 };
const CALM = { atk: 1, quick: 1, speed: 1, def: 1 };
const foeMan = (r, e, j) => r.team[j] !== e.team && r.hp[j] > 0 && r.st[j] !== ST.GONE;

// ── 적이 지나지 못하는 자리 ──
// k: wall 가운데 (x, z)에서 (dx, dz)와 직각으로 W만큼 선 벽 · lane (x, z)에서 (dx, dz) 쪽으로 L, 폭 w의 열린 길(적병만 들어오지 못한다) · bar 같은 모양의 닫힌 땅(적장도 들어오지 못한다) · cage 반지름 r의 우리(안에 든 적이 나가지 못한다)
// 세운 편은 자유로이 지난다. 날아가는 사람과 뛰어든 장수, 달려든 장수는 넘어간다
export class Bars {
  constructor(r) { this.r = r; this.list = []; this.x = 0; this.z = 0; }
  add(b) { this.list.push(b); return b; }
  // team의 몸이 (x0, z0)에서 (x1, z1)로 간다. 막히면 멈추는 자리를 this.x, this.z에 적고 true를 돌려준다. man: 병사인가
  // ward 반지름 r의 둘레: 적병이 들어오지 못하고, 안에 있던 적병은 물러난다. frame: 대의 틀인가
  stop(team, x0, z0, x1, z1, pad = SK.wall, man = false, frame = false) {
    const T = this.r.tick; let hit = false; this.x = x1; this.z = z1;
    for (const b of this.list) {
      if (b.team === team || T < b.t0 || T >= b.t1 || (b.k === 'lane' && !man)) continue; const P = b.pad > pad ? b.pad : pad, p0x = x0 - b.x, p0z = z0 - b.z, p1x = this.x - b.x, p1z = this.z - b.z;
      if (b.k === 'ward') {
        if (!man && !frame) continue; const d0 = Math.hypot(p0x, p0z), d1 = Math.hypot(p1x, p1z), R = b.r + (frame ? 1.5 : .6); if (d1 >= R) continue; const lim = d0 >= R ? R : Math.min(R, Math.max(d0, d1) + SK.step), k = lim / (d1 + 1e-6); if (d1 < .2) { this.x = b.x - (team ? -1 : 1) * lim; hit = true; continue; }
        this.x = b.x + p1x * k; this.z = b.z + p1z * k; if (man && d0 < b.r - .4) this.shy = true; hit = true; continue;
      }
      if (b.k === 'cage') {
        const d0 = Math.hypot(p0x, p0z), d1 = Math.hypot(p1x, p1z), lim = Math.max(d0, b.r - pad); if (d0 >= b.r || d1 <= lim) continue; const k = lim / d1; this.x = b.x + p1x * k; this.z = b.z + p1z * k; hit = true; continue;
      }
      const s0 = p0x * b.dx + p0z * b.dz, s1 = p1x * b.dx + p1z * b.dz, l0 = p0x * -b.dz + p0z * b.dx, l1 = p1x * -b.dz + p1z * b.dx; let s = s1, l = l1;
      if (b.k === 'wall') {
        const over = s0 > 0 !== s1 > 0, at = over ? l0 + (l1 - l0) * (s0 / (s0 - s1 || 1e-6)) : l1; if ((!over && Math.abs(s1) >= P) || Math.abs(at) > b.W / 2 + .3) continue; s = (s0 > 0 ? 1 : -1) * (Math.abs(s0) >= P ? P : Math.min(P, Math.abs(s0) + SK.slip)); if (over) l = at;
      } else {
        const H = b.w / 2 + (man ? .5 : pad), inside = s1 > -.5 && s1 < b.L && Math.abs(l1) < H; if (!inside) continue; const sg = (Math.abs(l0) > .05 ? l0 : l1) >= 0 ? 1 : -1;
        if (Math.abs(l0) >= H) l = sg * H; else if (s0 <= -.5) s = Math.min(s1, -.5); else if (s0 >= b.L) s = Math.max(s1, b.L); else l = sg * Math.min(H, Math.max(Math.abs(l1), Math.abs(l0) + SK.slip));      // 밖에서 오면 막고, 안에 있으면 옆으로 밀어낸다
      }
      this.x = b.x + b.dx * s - b.dz * l; this.z = b.z + b.dz * s + b.dx * l; hit = true;
    }
    return hit;
  }
  // 이번 tick에 움직일 병사들을 막는다(자리를 굳히기 바로 앞에 부른다)
  fence() {
    const { r } = this, T = r.tick, g = r.ground; this.list = this.list.filter(b => T < b.t1); if (!this.list.length) return;
    for (let i = 0; i < r.n; i++) if ((this.shy = false, r.hp[i] > 0) && r.st[i] !== ST.AIR && r.st[i] !== ST.GONE && this.stop(r.team[i], r.x[i], r.z[i], r.nx[i], r.nz[i], SK.wall, true)) { if (this.shy) r.haltT[i] = Math.max(r.haltT[i], T + 3); g.fix(this.x, this.z, r.x[i], r.z[i], .6); r.nx[i] = g.tx; r.nz[i] = g.tz; }
  }
  // 대의 틀도 벽 앞에서 멈춘다. 열린 길은 틀을 막지 않는다
  frame(S, x0, z0) { if (this.list.length && this.stop(S.team, x0, z0, S.ax, S.az, SK.wall + 1, false, true)) { S.ax = this.x; S.az = this.z; } }
  // 장수가 (gx, gz)로 가는 길을 적의 벽이 막고 있으면 돌아갈 벽 끝을 알려 준다. 없으면 null
  round(team, x, z, gx, gz) {
    const T = this.r.tick, g = this.r.ground; for (const b of this.list) {
      if (b.k !== 'wall' || b.team === team || T < b.t0 || T >= b.t1) continue; const s0 = (x - b.x) * b.dx + (z - b.z) * b.dz, s1 = (gx - b.x) * b.dx + (gz - b.z) * b.dz; if (s0 > 0 === s1 > 0) continue;
      const l0 = (x - b.x) * -b.dz + (z - b.z) * b.dx, l1 = (gx - b.x) * -b.dz + (gz - b.z) * b.dx, at = l0 + (l1 - l0) * (s0 / (s0 - s1 || 1e-6)), E = b.W / 2 + SK.edge; if (Math.abs(at) > b.W / 2 + 1) continue; let best = null, bs = 1e9;
      for (const q of [1, -1]) { const ex = b.x - b.dz * q * E + b.dx * (s0 > 0 ? 1.4 : -1.4), ez = b.z + b.dx * q * E + b.dz * (s0 > 0 ? 1.4 : -1.4); if (Math.abs(ez) > g.zmax - 1.5) continue; const d = Math.hypot(ex - x, ez - z) + Math.hypot(gx - ex, gz - ez); if (d < bs) { bs = d; best = { x: ex, z: ez }; } } return best;
    }
    return null;
  }
}

// 길 안에 선 적병을 옆으로 밀어내 던진다. 다치지 않는다. [a0, a1]은 길을 따라 이번에 비울 구간
export function split(M, e, b, a0 = 0, a1 = b.L) {
  const { r } = M, H = b.w / 2 + .8; let m = 0;
  for (let j = 0; j < r.n; j++) {
    if (!foeMan(r, e, j)) continue; const dx = r.x[j] - b.x, dz = r.z[j] - b.z, a = dx * b.dx + dz * b.dz, l = dx * -b.dz + dz * b.dx; if (a < a0 || a >= a1 || Math.abs(l) > H) continue; m++; const s = l >= 0 ? 1 : -1, far = H + .7 - Math.abs(l), v = far / .36;
    if (far > 1.1) r.toss(j, -b.dz * s * v, b.dx * s * v, 2.9); else { r.toss(j, -b.dz * s * 4, b.dx * s * 4, 0); r.stag[j] = 9; } r.downT[j] = 0;
  }
  return m;
}
// 적병을 꾀어낸다: o가 있으면 그 장수만 쫓고, 없으면 가장 가까운 분신을 쫓는다. t1까지
function lure(M, e, x, z, R, t1, o, spots) {
  const { r } = M; let m = 0; for (let j = 0; j < r.n; j++) {
    if (!foeMan(r, e, j) || (r.x[j] - x) ** 2 + (r.z[j] - z) ** 2 > R * R) continue; m++; r.lureT[j] = t1; r.lureO[j] = o ? o.idx : -1; if (o) continue;
    let bd = 1e9; for (const p of spots) { const d = (p.x - r.x[j]) ** 2 + (p.z - r.z[j]) ** 2; if (d < bd) { bd = d; r.lureX[j] = p.x; r.lureZ[j] = p.z; } }
  }
  e.m = Math.max(e.m, m); return m;
}
// (x, z)에서 가장 가까운, 아직 이 무장기에 맞지 않은 적병. 없으면 -1
function nearMan(M, e, x, z, R) { const { r } = M; let b = -1, bd = R * R; for (let j = 0; j < r.n; j++) { if (e.hits[j] || !foeMan(r, e, j)) continue; const d = (r.x[j] - x) ** 2 + (r.z[j] - z) ** 2; if (d < bd) { bd = d; b = j; } } return b; }

const taunt = {
  fire(M, e) { const o = e.o, h = e.h; o.tauntT = M.own(e, h); o.bait = h.lay || 1; e.end = o.tauntT; lure(M, e, o.x, o.z, h.r, e.end, o); M.tell(e, 'taunt', { x: o.x, z: o.z, r: h.r, t0: M.r.tick, t1: e.end }); },
  run(M, e, T) { const o = e.o; if (o.out || M.r.over) { e.end = T; free(M, o.idx); return; } if ((T - e.t0) % SK.lure === 0) lure(M, e, o.x, o.z, e.h.r, e.end, o); },
};
const free = (M, k) => { const { r } = M; for (let j = 0; j < r.n; j++) if (r.lureO[j] === k && r.lureT[j] > r.tick) r.lureT[j] = 0; };
const decoy = {
  fire(M, e) {
    const { r } = M, o = e.o, h = e.h, T = r.tick, a0 = rand(r.seed, T, o.idx, 161) * 6.2832; e.end = T + Math.round(h.dur * 30); e.x = o.x; e.z = o.z;
    o.spots = Array.from({ length: h.n }, (_, i) => { const a = a0 + i * 6.2832 / h.n, d = 4.5 + 3 * rand(r.seed, T, i, 162); return spot(r.ground, o.x + Math.cos(a) * d, o.z + Math.sin(a) * d); }).map(p => ({ x: p.x, z: p.z }));
    e.spots = o.spots; lure(M, e, o.x, o.z, h.r, e.end, null, o.spots); M.tell(e, 'decoy', { spots: o.spots, t0: T, t1: e.end }); vanish(M, e);
  },
  run(M, e, T) { const o = e.o; if (T >= e.end - 1 || M.r.over) { if (o.spots === e.spots) o.spots = null; e.end = Math.min(e.end, T + 1); return; } if ((T - e.t0) % SK.lure === 0) lure(M, e, e.x, e.z, e.h.r, e.end, null, e.spots); },
};
const charm = {
  fire(M, e) { e.end = M.r.tick + 6; charm.take(M, e, e.ax, e.az, e.h.r, e.h.n); },
  // (x, z) 둘레 R 안에서 가까운 적병 n명이 우리 편이 된다. 불려 나온 병사는 홀리지 않는다
  take(M, e, x, z, R, n) {
    const { r } = M, L = []; for (let j = 0; j < r.n; j++) if (foeMan(r, e, j) && !r.guest[j] && r.st[j] < ST.AIR && r.hp[j] - r.dmgA[j] > 0) { const d = Math.hypot(r.x[j] - x, r.z[j] - z); if (d < R) L.push([d, j]); }
    L.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const men = L.slice(0, Math.max(1, Math.round(n * r.thin))).map(q => q[1]).filter(j => r.turncoat(j, e.o)); e.m = Math.max(e.m, men.length); if (men.length) M.tell(e, 'charm', { men, x, z }); return men.length;
  },
  run() {},
};
const part = {
  fire(M, e) {
    const o = e.o, h = e.h, T = M.r.tick, p = spot(M.r.ground, o.x + e.dx * h.L, o.z + e.dz * h.L), L = Math.max(8, (p.x - o.x) * e.dx + (p.z - o.z) * e.dz); e.b = M.bars.add({ k: 'lane', team: o.team, x: o.x, z: o.z, dx: e.dx, dz: e.dz, L: Math.min(h.L, L), w: h.w, t0: T, t1: T + Math.round(h.dur * 30) });
    e.end = T + 10; part.tell(M, e, e.b); if (h.speed) M.own(e, { ...CALM, speed: h.speed, def: h.def || 1 }, h.dur);
  },
  run(M, e, T) { const N = 8, k = T - e.t0; if (k >= 1 && k <= N) e.m += split(M, e, e.b, e.b.L * (k - 1) / N, e.b.L * k / N); },
  // 두 자리를 잇는 길을 한 번에 연다
  open(M, e, x0, z0, x1, z1, w, sec) { const T = M.r.tick, L = Math.hypot(x1 - x0, z1 - z0); if (L < 4) return; const b = M.bars.add({ k: 'lane', team: e.team, x: x0, z: z0, dx: (x1 - x0) / L, dz: (z1 - z0) / L, L, w, t0: T, t1: T + Math.round(sec * 30) }); split(M, e, b); part.tell(M, e, b); },
  tell(M, e, b) { M.tell(e, 'part', { x: b.x, z: b.z, dx: b.dx, dz: b.dz, L: b.L, w: b.w, t0: b.t0, t1: b.t1 }); },
};
const wall = {
  fire(M, e) {
    const { r } = M, T = r.tick, h = e.h; e.end = T + Math.round(h.dur * 30); e.b = M.bars.add({ k: 'wall', team: e.team, x: e.ax, z: e.az, dx: e.dx, dz: e.dz, W: h.W, pad: e.s.burn ? HOT + .4 : 0, t0: T, t1: e.end }); M.tell(e, 'wall', { x: e.ax, z: e.az, dx: e.dx, dz: e.dz, W: h.W, t0: T, t1: e.end, burn: e.s.burn ? 1 : 0 });
    if (e.s.burn) return; for (let j = 0; j < r.n; j++) if (foeMan(r, e, j)) { const s = (r.x[j] - e.ax) * e.dx + (r.z[j] - e.az) * e.dz, l = (r.x[j] - e.ax) * -e.dz + (r.z[j] - e.az) * e.dx; if (Math.abs(l) < h.W / 2 && Math.abs(s) < 2) { const q = s > 0 ? 1 : -1; r.toss(j, e.dx * q * 5, e.dz * q * 5, 1.6); e.m++; } }                  // 솟아오르는 벽에 부딪혀 물러선다
  },
  run(M, e, T) {
    if (!e.s.burn) { e.m = Math.max(e.m, near(M, e)); return; } const h = e.h, at = (dx, dz) => Math.abs(dx * e.dx + dz * e.dz) <= HOT && Math.abs(dx * -e.dz + dz * e.dx) <= h.W / 2;
    M.reap(e, e.ax, e.az, Math.hypot(HOT, h.W / 2), at, away); for (const f of M.foes(e)) if (at(f.x - e.ax, f.z - e.az)) M.duel(e, f, .034, e.ax, e.az); if (e.evN && T - e.evT >= 6) M.say(e, e.lx, e.lz, 2.7);
  },
};
// 벽에 막혀 선 적의 수
function near(M, e) { const { r } = M; if ((r.tick - e.t0) % 15) return 0; let m = 0; for (let j = 0; j < r.n; j++) if (foeMan(r, e, j) && Math.abs((r.x[j] - e.ax) * e.dx + (r.z[j] - e.az) * e.dz) < 4 && Math.abs((r.x[j] - e.ax) * -e.dz + (r.z[j] - e.az) * e.dx) < e.h.W / 2) m++; return m; }
const call = {
  fire(M, e) { e.end = M.r.tick + 10; call.summon(M, e, e.h, e.o.x, e.o.z); },
  // 숨어 있던 병사가 나타난다. at: behind 가까운 적 대의 뒤, side 장수의 양옆, spot (x, z) 둘레
  summon(M, e, c, x, z) {
    const { r } = M, o = e.o, T = r.tick, g = r.ground, t1 = c.dur ? T + Math.round(c.dur * 30) : 0, S = [], cav = c.type === 'cav', gap = cav ? 3.6 : 2.4; let bx = x, bz = z;
    if (c.at === 'behind') { let B = null, bd = 1e9; for (const Q of r.squads[1 - o.team]) if (Q.n > 2) { const d = Math.hypot(Q.cx - o.x, Q.cz - o.z); if (d < bd) { bd = d; B = Q; } } if (B) { bx = B.cx + o.dir * (B.ex + 6); bz = B.cz; } else { bx = o.x + o.dir * 14; bz = o.z; } }
    const N = Math.max(1, Math.round(c.n * r.thin)); for (let i = 0; i < N; i++) {
      if (c.at === 'side') { const s = i & 1 ? 1 : -1, k = i >> 1; S.push([x - o.dir * (2 + (k % 2) * 4.6), z + s * (4.5 + (k >> 1) * gap)]); }
      else if (c.at === 'spot') { const a = i / N * 6.2832, d = 4.4 + (i & 1) * 2.4; S.push([x + Math.cos(a) * d, z + Math.sin(a) * d]); }
      else S.push([bx + o.dir * Math.floor(i / 5) * 2.6, bz + (i % 5 - 2) * gap]);
    }
    const men = r.summon(e, S.map(([X, Z]) => { const p = spot(g, X, Z); return [p.x, p.z]; }), TYPES[c.type] ?? TYPES[o.troop] ?? TYPE.SWORD, t1, c.at === 'behind' ? -o.dir : o.dir); e.m = Math.max(e.m, men.length); if (men.length) M.tell(e, 'call', { men, x: bx, z: bz, at: c.at, t0: T, t1 });
  },
  run() {},
};
const blink = {
  fire(M, e) {
    const { r } = M, o = e.o, T = r.tick, p = spot(r.ground, e.ax, e.az); M.tell(e, 'blink', { x: o.x, z: o.z, tx: p.x, tz: p.z }); o.x = o.px = p.x; o.z = o.pz = p.z; o.vx = o.vz = 0; o.dashT = -999; o.safe = T + 14; e.x = p.x; e.z = p.z; e.end = T + 6;
    M.hold(e, p.x, p.z, e.h.r, Math.round((e.s.stun || 0) * 30)); for (const f of M.foes(e)) if (Math.hypot(f.x - p.x, f.z - p.z) < e.h.r + 1) M.duel(e, f, 1); M.say(e, p.x, p.z, e.h.r);
  },
  run() {},
};
const bounce = {
  fire(M, e) { const T = M.r.tick; e.bx = e.o.x; e.bz = e.o.z; e.cx = e.ax; e.cz = e.az; e.jump = 0; e.next = T + 1; e.end = T + e.h.n * 4 + 10; },
  run(M, e, T) {
    const { r } = M, h = e.h; while (e.jump < h.n && T >= e.next) {
      const R = e.jump ? h.jump : h.jump + 6, f = M.foes(e).find(q => T >= q.hideT && !(e.root.met & 1 << q.idx) && Math.hypot(q.x - e.cx, q.z - e.cz) < R && (e.jump > 0 || Math.hypot(q.x - e.ax, q.z - e.az) < 5)); let j = -1, x, z;      // 적장이 가까이 있으면 그에게 먼저 옮겨 붙는다
      if (f) { x = f.x; z = f.z; } else { j = nearMan(M, e, e.cx, e.cz, R); if (j < 0) j = nearMan(M, e, e.cx, e.cz, R * 1.7); if (j < 0) { e.jump = h.n; e.end = T; return; } x = r.x[j]; z = r.z[j]; }
      M.tell(e, 'bolt', { i: e.jump++, n: h.n, x0: e.bx, z0: e.bz, x, z }); e.next += 4; M.reap(e, x, z, h.r, null, away); if (f) M.duel(e, f, 1, e.bx, e.bz); M.say(e, x, z, h.r); e.bx = e.cx = x; e.bz = e.cz = z;
    }
  },
};
const storm = {
  fire(M, e) {
    const T = M.r.tick, h = e.h; e.end = T + Math.ceil(h.L / h.v * 30); e.eye = Array.from({ length: h.n }, (_, i) => { const q = (i - (h.n - 1) / 2) * h.r * EYE; return { x: e.x - e.dz * q, z: e.z + e.dx * q }; });
    e.eye.forEach((q, i) => M.tell(e, 'storm', { i, n: h.n, x: q.x, z: q.z, dx: e.dx, dz: e.dz, L: h.L, r: h.r, v: h.v, t0: T, t1: e.end }));
  },
  run(M, e, T) {
    const h = e.h, p = h.v * (T - e.t0) / 30, ex = e.eye; if (T <= e.t0) return; const mid = ex[ex.length >> 1], R2 = h.r * h.r;
    M.reap(e, e.x + e.dx * p, e.z + e.dz * p, h.r * (1 + (h.n - 1) / 2 * EYE), (dx, dz) => ex.some(q => (dx + e.x - q.x) ** 2 + (dz + e.z - q.z) ** 2 <= R2), away);
    for (const f of M.foes(e)) for (const q of ex) if (Math.hypot(f.x - q.x - e.dx * p, f.z - q.z - e.dz * p) < h.r * .8) { M.duel(e, f, .05, q.x + e.dx * p, q.z + e.dz * p); f.slowT = T + 6; f.slowV = .7; break; }      // 휘말린 적장은 벗어나기 어렵다
    e.lx = mid.x + e.dx * p; e.lz = mid.z + e.dz * p; if (e.evN && T - e.evT >= 4) M.say(e, e.lx, e.lz, h.r);
  },
};
const device = {
  fire(M, e) {
    const T = M.r.tick, h = e.h, g = M.r.ground; e.end = T + Math.round(h.dur * 30); e.bow = Array.from({ length: h.n }, (_, i) => { const q = (i - (h.n - 1) / 2) * 7, p = spot(g, e.ax - e.dz * q, e.az + e.dx * q); return { x: p.x, z: p.z }; });
    e.shot = 0; e.all = Math.floor(h.dur / h.every) * h.n; e.next = T + 8; e.bow.forEach((q, i) => M.tell(e, 'device', { i, n: h.n, x: q.x, z: q.z, t0: T, t1: e.end }));
  },
  run(M, e, T) {
    const { r } = M, h = e.h; if (T < e.next || r.over) return; e.next += h.every * 30;
    e.bow.forEach((q, i) => {
      if (e.shot >= e.all) return; const k = e.shot++, f = M.foes(e).find(o => T >= o.hideT && Math.hypot(o.x - q.x, o.z - q.z) < h.R); let j = -1, x, z;
      if (f && k % 4 === 1) { x = f.x; z = f.z; M.duel(e, f, 4 / e.all, q.x, q.z); }
      else { const L = []; for (let m = 0; m < r.n; m++) if (foeMan(r, e, m) && r.st[m] < ST.AIR && !e.hits[m] && r.dmgA[m] <= 900) { const d = Math.hypot(r.x[m] - q.x, r.z[m] - q.z); if (d < h.R) L.push([d, m]); } if (!L.length) return; L.sort((a, b) => a[0] - b[0] || a[1] - b[1]); j = L[Math.floor(rand(r.seed, T, k, 163) * Math.min(L.length, 9))][1]; x = r.x[j]; z = r.z[j]; }
      M.tell(e, 'shoot', { i, x: q.x, z: q.z, tx: x, tz: z }); if (j < 0) return; const d = Math.max(1, Math.hypot(x - q.x, z - q.z)), ux = (x - q.x) / d, uz = (z - q.z) / d; M.reap(e, x, z, SK.shot, null, () => away(ux, uz, 1)); if (e.evN) M.say(e, x, z, SK.shot);
    });
  },
};
const barrage = {
  fire(M, e) { const T = M.r.tick, h = e.h, o = e.o; const N = h.n * SK.pour, a = h.a * Math.PI / 180, C = cover(N, a); e.k = 0; e.gap = h.dur * 30 / h.n; e.next = T + 3; e.blast = C.b * h.L; e.spot = C.P.map(([u, v], i) => [rand(M.r.seed, T, i, 75), (u * e.dx - v * e.dz) * h.L, (u * e.dz + v * e.dx) * h.L]).sort((a, b) => a[0] - b[0]); e.end = o.riding = T + Math.round(h.dur * 30); o.dashT = -999; M.tell(e, 'barrage', { x: o.x, z: o.z, dx: e.dx, dz: e.dz, a: h.a, L: h.L, n: h.n, t0: T, t1: e.end }); },
  run(M, e, T) {
    const o = e.o, h = e.h; if (gone(M.r, o, e.t0) || T < o.stun) { letGo(M, e); return; } o.fx = e.dx; o.fz = e.dz; o.face = Math.atan2(-e.dz, e.dx); if (e.k >= h.n || T < e.next) return;
    e.next += e.gap; const half = h.a * Math.PI / 360, x = o.x, z = o.z, inside = (dx, dz) => Math.hypot(dx, dz) < 1.2 || Math.abs(Math.atan2(e.dx * dz - e.dz * dx, e.dx * dx + e.dz * dz)) <= half; M.tell(e, 'wave', { i: e.k++, n: h.n }); cut(o, T, 4); o.atkK = 'shot';
    for (const [, X, Z] of e.spot.slice((e.k - 1) * SK.pour, e.k * SK.pour)) M.reap(e, x + X, z + Z, e.blast, (dx, dz) => inside(X + dx, Z + dz) && Math.hypot(X + dx, Z + dz) <= h.L, away); for (const f of M.foes(e)) { const dx = f.x - x, dz = f.z - z; if (Math.hypot(dx, dz) < h.L && inside(dx, dz)) M.duel(e, f, 1.35 / h.n, x, z); }
    M.say(e, e.lx ?? x + e.dx * h.L * .5, e.lz ?? z + e.dz * h.L * .5, 6);
  },
};
const zone = {
  fire(M, e) {
    const { r } = M, T = r.tick, h = e.h, o = e.o, t1 = T + Math.round(h.dur * 30); M.zones.push({ team: e.team, x: o.x, z: o.z, r: h.r, def: h.def ?? 1, t0: T, t1 }); e.end = T + 12; for (let j = 0; j < r.n; j++) if (r.team[j] === e.team && r.hp[j] > 0 && Math.hypot(r.x[j] - o.x, r.z[j] - o.z) < h.r) e.m++;
    for (const S of r.squads[e.team]) if (S.n > 0 && !S.exit && Math.hypot(S.cx - o.x, S.cz - o.z) < h.r + 8) S.morale = Math.min(100, S.morale + (h.morale || 0) * e.pow); M.tell(e, 'zone', { x: o.x, z: o.z, r: h.r, t0: T, t1 });
  },
  run() {},
};
export const SHAPES_RUN = { taunt, decoy, charm, part, wall, call, blink, bounce, storm, device, barrage, zone };
