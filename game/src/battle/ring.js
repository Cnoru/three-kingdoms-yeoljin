// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 에워싸기와 지키기. 적장이 가까이 오거나 홀로 남으면 둘레의 병사들이 그를 둥글게 둘러싸 가두고(hunt), 제 장수가 크게 다치면 달려가 적과의 사이를 막아선다(guard). 두 편이 똑같이 한다.
// 병사마다 자리 하나를 준다. 자리는 장수를 따라 움직이지만 방향은 전장에 박혀 있어서, 장수가 서 있으면 둘러선 병사도 떨지 않고 제자리에 선다. 걷고 베는 일은 soldiers.js가 한다.
//   r.seatO[i] 맡은 장수의 번호(offs. 적장이면 에워싸는 자리, 제 장수면 지키는 자리, -1이면 없다) · seatA 장수에게서 본 자리의 방향(라디안) · seatR 거리(m) · seatK 몇째 줄(0이 맨 안) · seatV 걸음의 배수(홀로 앞서 달려들지 않게)
//   o.boxed    에워싸인 채 지난 시간(초). 컴퓨터 장수는 이것을 보고 뚫고 나온다(officers.js의 plan)
// 사건  { t:'ring', team, o, n, x, z } 그 장수가 정말 에워싸였다(둘레에 n명). 풀려났다가 다시 에워싸이면 또 알린다 · { t:'guard', team, o, x, z } 그 장수를 지키러 병사들이 나섰다(한 판에 장수마다 한 번)
import { TYPE, U } from './const.js';
import { GW, colOf, rowOf } from './grid.js';
import { UP } from './soldiers.js';
import { mark } from './flight.js';

const TAU = Math.PI * 2, CAV = TYPE.CAV, BOW = TYPE.BOW, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => a - Math.round(a / TAU) * TAU;

export const RING = {
  every: 6,                                       // 자리를 다시 살피는 사이(tick)
  near: 14, far: 22, all: 44, step: 6,            // 이만큼(m) 안의 병사가 나선다: 두 줄이 싸우는 동안, 적장이 제 병사들과 떨어져 홀로 있을 때, 적병이 거의 다 쓰러졌을 때. 버티거나 물러나라는 명령을 받은 병사는 step 안에 온 적장만
  most: [10, 14], alone: 22, share: .4,           // 나서는 사람의 끝: 두 줄이 싸우는 동안(장수마다 병사 55명일 때, 150명일 때), 홀로 있을 때(거의 다 쓰러졌으면 모두). share: 싸우는 동안 한 대에서 빠지는 몫
  pal: 11, few: .08,                              // 이만큼(m) 안에 제 병사가 셋도 없으면 홀로 있는 것이다, 처음의 이만큼만 남으면 거의 다 쓰러진 것이다
  row: [2.85, 5.6, 8.1, 10.6, 13.1, 15.6, 18.1, 20.6], seat: [9, 9, 14, 18, 22, 26, 30, 34],      // 줄마다 거리(m)와 자리의 수. 둘째 줄은 첫 줄의 틈을 막는다
  run: 1.4, lead: .4, turn: 1.15, pack: [5.4, 3.5, .35],    // run: 자리로 뛰어가는 빠르기(뛰는 속도에 곱함). 달리는 장수는 이만큼(초) 앞을 보고 막는다, 자리가 이만큼(라디안) 넘게 등 뒤로 돌아갔으면 새 자리를 찾는다, 이만큼(m) 밖에서 다섯째 사람보다 이만큼(m) 앞선 사람은 걸음을 늦춰 함께 간다
  shut: [6, 5.4, 2.3], open: [3, 3.6, 30],        // 여섯 넘게 이만큼(m) 안에 서고 가장 넓은 틈이 이만큼(라디안)보다 좁으면 에워싸인 것이다. 셋도 안 남거나 틈이 이만큼 벌어진 채 30 tick이 지나면 풀려난 것이다
};
export const WARD = {
  hp: .3, far: 25, threat: 22, most: 14,          // 장수의 체력이 이 몫 아래이고 적이 threat m 안에 있으면, far m 안의 제 병사가 이만큼까지 나선다
  row: [5.4, 3.3], seat: [[0, .4, -.4, .8, -.8, 1.2, -1.2, 1.65, -1.65], [.2, -.2, .75, -.75, 1.35, -1.35]],       // 적 쪽을 가운데로 벌려 서는 자리: 바깥 줄이 먼저다(적장의 칼이 닿지 않게)
  step: 8, room: 2.6, chase: 3, home: 9,                   // 버티거나 물러나라는 명령을 받은 병사는 step 안에서만. 적장이 가까우면 그 코앞(room m)까지 줄을 당긴다. 장수에게서 home m 안에 들어온 뒤에는 이만큼(m) 떨어진 적까지 다가가 벤다
};
const SEAT = [], ROW = []; RING.row.forEach((R, k) => { ROW.push(SEAT.length); for (let q = 0; q < RING.seat[k]; q++) SEAT.push({ k, R, a: wrap((q + (k & 1 ? .5 : 0)) / RING.seat[k] * TAU), c: 0, s: 0 }); }); ROW.push(SEAT.length); for (const q of SEAT) { q.c = Math.cos(q.a); q.s = Math.sin(q.a); }
const POST = WARD.seat.flatMap((L, k) => L.map(a => ({ k, R: WARD.row[k], a })));

export class Rings {
  constructor(r) {
    const M = r.offs.length; this.r = r; this.at = r.offs.map(() => new Int32Array(SEAT.length).fill(-1)); this.by = r.offs.map(() => new Int32Array(POST.length).fill(-1)); this.n = new Int32Array(M); this.m = new Int32Array(M);
    this.shut = r.offs.map(() => false); this.wide = new Int32Array(M); this.told = r.offs.map(() => false); this.side = new Float32Array(M); this.foe = r.offs.map(() => null); this.took = new Int32Array(r.sqs.length);
  }
  step() {
    const { r } = this, T = r.tick; for (const o of r.offs) { if (o.absent) continue; const q = (T + o.idx) % RING.every; if (q === 0) this.hunt(o); else if (q === 3) this.guard(o); }
    if (T % RING.every === 5) { const { took } = this; took.fill(0); for (let i = 0; i < r.n; i++) if (r.seatO[i] >= 0) took[r.sq[i]]++; for (let k = 0; k < took.length; k++) r.sqs[k].sat = took[k]; }
  }
  free(L, o) { const { seatO, seatV } = this.r; for (let s = 0; s < L.length; s++) { const j = L[s]; if (j >= 0) { if (seatO[j] === o.idx) { seatO[j] = -1; seatV[j] = 1; } L[s] = -1; } } }
  // 그 병사가 나설 수 있나. d 장수까지의 거리, D 나서는 거리, near 명령에 묶인 병사가 나서는 거리
  fit(j, t, d, D, near) {
    const { r } = this, T = r.tick; if (!(r.hp[j] > 0) || !UP[r.st[j]] || r.team[j] !== t || r.mt[j] === CAV || T < r.lureT[j] || T < r.outT[j] || T < r.haltT[j]) return false; const S = r.sqs[r.sq[j]];
    return !S.exit && d < (S.order === 'retreat' || (S.order === 'hold' && !S.lend) ? near : r.type[j] === BOW ? RING.step : D);
  }

  // ── 적장 o를 에워싼다 ──
  hunt(o) {
    const { r } = this, { x, z, seatO, seatA, seatR, seatK, seatV, sq, sqs, tg, n: N } = r, T = r.tick, e = 1 - o.team, at = this.at[o.idx], g = r.ground;
    if (o.out || r.over || o.flight >= 0 || T < o.hideT) { if (this.n[o.idx]) this.free(at, o); this.n[o.idx] = 0; this.shut[o.idx] = false; o.boxed = 0; return; }
    if (T < o.air) return;
    const each = r.men0[e] / Math.max(1, r.off[e].length || 1), few = r.men(o.team) <= Math.max(3, r.men0[o.team] * RING.few), solo = few || r.sense.count(o.team, o.x, o.z, RING.pal) < 3, D = few ? RING.all : solo ? RING.far : RING.near;
    const most = few ? 1e9 : solo ? RING.alone : Math.round(RING.most[0] + (RING.most[1] - RING.most[0]) * clamp((each - 55) / 95, 0, 1)), v = Math.hypot(o.vx, o.vz), ld = v > 2 ? RING.lead : 0, cx = o.x + o.vx * ld, cz = o.z + o.vz * ld, took = this.took.fill(0); let n = 0;
    // 자리를 지킬 수 없게 된 사람은 놓아준다: 쓰러졌거나, 너무 멀어졌거나, 장수가 달려가서 자리가 등 뒤로 돌아갔다
    for (let s = 0; s < SEAT.length; s++) {
      const j = at[s]; if (j < 0) continue; const q = SEAT[s]; let ok = seatO[j] === o.idx && this.fit(j, e, Math.hypot(x[j] - o.x, z[j] - o.z) - 5, D, RING.step) && !this.closed(o, q, few);
      if (ok && v > 4) { const rx = x[j] - cx, rz = z[j] - cz; if (Math.abs(wrap(Math.atan2(rz, rx) - q.a)) > RING.turn && Math.hypot(rx, rz) > q.R + 1.4) ok = false; }
      if (ok) { n++; took[sq[j]]++; } else { at[s] = -1; if (seatO[j] === o.idx) { seatO[j] = -1; seatV[j] = 1; } }
    }
    // 나설 사람: 가까이 있고 다른 적병과 칼을 맞대고 있지 않은 사람
    const { start, item } = r.grid[e], F = [], c0 = colOf(o.x - D), c1 = colOf(o.x + D);
    if (n < most) for (let gz = rowOf(o.z - D), g1 = rowOf(o.z + D); gz <= g1; gz++) for (let p = start[gz * GW + c0], p1 = start[gz * GW + c1 + 1]; p < p1; p++) {
      const j = item[p]; if (j >= N || seatO[j] >= 0) continue; const d = Math.hypot(x[j] - o.x, z[j] - o.z); if (!this.fit(j, e, d, D, RING.step)) continue;
      const t = tg[j]; if (!few && d > RING.step && t >= 0 && t < N && (x[t] - x[j]) ** 2 + (z[t] - z[j]) ** 2 < 14) continue;
      const rx = x[j] - cx, rz = z[j] - cz; F.push([j, Math.hypot(rx, rz), Math.atan2(rz, rx), (r.rank[j] === 0 && sqs[sq[j]].engF > .15 && !few ? 4 : 0) + (T < r.busy[j] ? 3 : 0)]);
    }
    if (F.length || n) for (let k = 0; k < RING.row.length; k++) {
      const row = []; for (let s = ROW[k]; s < ROW[k + 1]; s++) if (at[s] < 0 && !this.closed(o, SEAT[s], few)) row.push(s); if (!row.length) continue; let left = F.length; if (!left && n <= 0) break;
      if (v > 2) row.sort((a, b) => (SEAT[b].c - SEAT[a].c) * o.vx + (SEAT[b].s - SEAT[a].s) * o.vz || a - b);                                                     // 달려가는 쪽을 먼저 막는다
      for (const s of row) {
        const q = SEAT[s]; let b = null, bs = few ? 99 : solo ? 26 : 14, from = -1;
        for (const f of F) { if (seatO[f[0]] >= 0 || n >= most || (!solo && took[sq[f[0]]] >= Math.max(3, sqs[sq[f[0]]].n * RING.share))) continue; const c = Math.abs(f[1] - q.R) + Math.abs(wrap(f[2] - q.a)) * Math.max(q.R, 3) * .9 + f[3]; if (c < bs) { bs = c; b = f[0]; from = -1; } }
        for (let u = ROW[k + 1]; u < SEAT.length; u++) { const j = at[u]; if (j < 0) continue; const rx = x[j] - cx, rz = z[j] - cz, c = Math.abs(Math.hypot(rx, rz) - q.R) + Math.abs(wrap(Math.atan2(rz, rx) - q.a)) * Math.max(q.R, 3) * .9 + 1 + (T < r.busy[j] ? 3 : 0); if (c < bs) { bs = c; b = j; from = u; } }      // 바깥 줄에 선 사람이 안쪽의 빈자리로 들어온다
        if (b === null) continue; if (from >= 0) at[from] = -1; else { n++; took[sq[b]]++; }
        at[s] = b; seatO[b] = o.idx; seatA[b] = q.a; seatR[b] = k ? q.R : U.want[r.type[b]] + .8; seatK[b] = k;
      }
    }
    this.n[o.idx] = n;
    // 홀로 앞서 달려들어 하나씩 베이지 않게, 앞선 사람은 뒤에 오는 사람들을 기다린다
    if (solo && n > 1) { const L = []; for (const j of at) if (j >= 0) L.push(Math.hypot(x[j] - o.x, z[j] - o.z)); L.sort((a, b) => a - b); const d5 = L[Math.min(4, L.length - 1)] - RING.pack[1]; for (const j of at) if (j >= 0) { const d = Math.hypot(x[j] - o.x, z[j] - o.z); seatV[j] = d > RING.pack[0] && d < d5 ? RING.pack[2] : 1; } } else for (const j of at) if (j >= 0) seatV[j] = 1;
    this.look(o, e);
  }
  // 설 수 없는 자리인가: 전장 밖이거나, 그 장수의 병사나 다른 장수가 이미 서 있다
  closed(o, q, few) {
    const { r } = this, g = r.ground, X = o.x + q.c * q.R, Z = o.z + q.s * q.R; if (Z > g.zmax - .4 || Z < .4 - g.zmax || X < g.xmin + .4 || X > g.xmax - .4) return true; if (q.k > 1) return false;
    for (const f of r.offs) if (f !== o && !f.out && !f.absent && (f.x - X) ** 2 + (f.z - Z) ** 2 < 5.3) return true; if (few) return false;
    const { start, item } = r.grid[o.team], R = 1.5; for (let gz = rowOf(Z - R), g1 = rowOf(Z + R), c0 = colOf(X - R), c1 = colOf(X + R); gz <= g1; gz++) for (let p = start[gz * GW + c0], p1 = start[gz * GW + c1 + 1]; p < p1; p++) { const j = item[p]; if (j < r.n && (r.x[j] - X) ** 2 + (r.z[j] - Z) ** 2 < R * R) return true; } return false;
  }
  // 정말 에워싸였나: 둘레에 여섯 넘게 서고, 빠져나갈 틈이 없다
  look(o, e) {
    const { r } = this, i = o.idx, R = RING.shut[1], { start, item } = r.grid[e], A = []; for (let gz = rowOf(o.z - R), g1 = rowOf(o.z + R), c0 = colOf(o.x - R), c1 = colOf(o.x + R); gz <= g1; gz++) for (let p = start[gz * GW + c0], p1 = start[gz * GW + c1 + 1]; p < p1; p++) { const j = item[p]; if (j >= r.n) continue; const dx = r.x[j] - o.x, dz = r.z[j] - o.z; if (dx * dx + dz * dz < R * R) A.push(Math.atan2(dz, dx)); }
    A.sort((a, b) => a - b); let gap = A.length ? A[0] + TAU - A[A.length - 1] : TAU; for (let k = 1; k < A.length; k++) gap = Math.max(gap, A[k] - A[k - 1]);
    const hard = A.length >= RING.shut[0] && gap < RING.shut[2]; o.boxed = hard ? o.boxed + RING.every / 30 : Math.max(0, o.boxed - RING.every / 15);
    if (hard && !this.shut[i]) { this.shut[i] = true; r.ev.push({ t: 'ring', team: o.team, o: o.k, n: A.length, x: o.x, z: o.z }); }
    if (this.shut[i]) { this.wide[i] = A.length < RING.open[0] || gap > RING.open[1] ? this.wide[i] + RING.every : 0; if (this.wide[i] >= RING.open[2]) { this.shut[i] = false; this.wide[i] = 0; } }
  }

  // ── 크게 다친 제 장수 o를 지킨다 ──
  guard(o) {
    const { r } = this, { x, z, seatO, seatA, seatR, seatK, seatV, tg, n: N } = r, T = r.tick, by = this.by[o.idx], i = o.idx, t = o.team; let ax = 0, az = 0, fd = 99, foe = null;
    if (!o.out && !r.over && o.hp <= o.hpMax * WARD.hp) {
      for (const q of r.offs) { if (q.team === t || q.out || q.absent || q.flight >= 0 || T < q.hideT) continue; const dx = q.x - o.x, dz = q.z - o.z, d = Math.hypot(dx, dz) + 1e-6; if (d > WARD.threat) continue; const w = 5 / (1 + d / 8); ax += dx / d * w; az += dz / d * w; if (d < fd) { fd = d; foe = q; } }
      const R = 9, { start, item } = r.grid[1 - t]; for (let gz = rowOf(o.z - R), g1 = rowOf(o.z + R), c0 = colOf(o.x - R), c1 = colOf(o.x + R); gz <= g1; gz++) for (let p = start[gz * GW + c0], p1 = start[gz * GW + c1 + 1]; p < p1; p++) { const j = item[p]; if (j >= N) continue; const dx = x[j] - o.x, dz = z[j] - o.z, d = Math.hypot(dx, dz) + 1e-6; if (d > R) continue; const w = (tg[j] === N + i ? 1 : .35) / (1 + d / 6); ax += dx / d * w; az += dz / d * w; }
    }
    this.foe[i] = foe; const m = Math.hypot(ax, az); if (m < .05) { if (this.m[i]) this.free(by, o); this.m[i] = 0; return; }
    // 막아설 쪽: 천천히 돌려서 자리가 튀지 않게 한다
    const a = Math.atan2(az, ax), d0 = wrap(a - this.side[i]); this.side[i] = this.m[i] ? wrap(this.side[i] + (Math.abs(d0) > .25 ? clamp(d0, -.6, .6) : 0)) : a; const mid = this.side[i]; let c = 0;
    for (let s = 0; s < POST.length; s++) { const j = by[s]; if (j < 0) continue; if (seatO[j] === i && this.fit(j, t, Math.hypot(x[j] - o.x, z[j] - o.z) - 6, WARD.far, WARD.step)) { c++; seatA[j] = wrap(mid + POST[s].a); seatR[j] = this.reach(POST[s], fd); } else { by[s] = -1; if (seatO[j] === i) seatO[j] = -1; } }
    const F = [], { start, item } = r.grid[t], D = WARD.far; if (c < WARD.most) for (let gz = rowOf(o.z - D), g1 = rowOf(o.z + D), c0 = colOf(o.x - D), c1 = colOf(o.x + D); gz <= g1; gz++) for (let p = start[gz * GW + c0], p1 = start[gz * GW + c1 + 1]; p < p1; p++) {
      const j = item[p]; if (j >= N) continue; const d = Math.hypot(x[j] - o.x, z[j] - o.z), k = seatO[j]; if ((k >= 0 && (r.offs[k].team === t || seatK[j] === 0)) || !this.fit(j, t, d, D, WARD.step)) continue; const w = tg[j]; if (d > 9 && w >= 0 && w < N && (x[w] - x[j]) ** 2 + (z[w] - z[j]) ** 2 < 9) continue; F.push(j);       // 멀리서 칼을 맞대고 있는 사람은 부르지 않는다
    }
    for (let s = 0; s < POST.length && c < WARD.most; s++) {
      if (by[s] >= 0) continue; const q = POST[s], R = this.reach(q, fd), X = o.x + Math.cos(mid + q.a) * R, Z = o.z + Math.sin(mid + q.a) * R; let b = -1, bs = WARD.far; for (const j of F) { if (seatO[j] === i) continue; const d = Math.hypot(x[j] - X, z[j] - Z) + (T < r.busy[j] ? 3 : 0); if (d < bs) { bs = d; b = j; } } if (b < 0) break;
      if (seatO[b] >= 0) { const L = this.at[seatO[b]], u = L.indexOf(b); if (u >= 0) L[u] = -1; } by[s] = b; seatO[b] = i; seatA[b] = wrap(mid + q.a); seatR[b] = R; seatK[b] = q.k; seatV[b] = 1; c++;
    }
    this.m[i] = c; if (c > 2 && !this.told[i]) { this.told[i] = true; r.ev.push({ t: 'guard', team: t, o: o.k, x: o.x, z: o.z }); }
  }
  // 막아서는 줄의 거리: 적장이 바짝 붙었으면 그 코앞까지 당겨 선다
  reach(q, fd) { return q.k || Math.abs(q.a) > .7 ? q.R : clamp(fd - WARD.room, 2.7, q.R); }
  // 궁병이 먼저 쏠 적장: 크게 다친 제 장수를 쫓는 이
  chaser(S, range) { const { r } = this; for (const o of r.off[S.team]) { const q = this.foe[o.idx]; if (q && !q.out && r.tick >= q.hideT && this.m[o.idx] && Math.hypot(q.x - S.cx, q.z - S.cz) < range) return mark(q); } return null; }
}
