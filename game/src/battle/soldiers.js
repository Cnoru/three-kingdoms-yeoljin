// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 병사 한 사람 한 사람의 움직임과 칼질. 모두 지난 tick의 상태만 읽고 새 자리는 nx, nz에 써서 양쪽이 공평하다.
import { TICK, TYPE, ST, U, RIDER, K } from './const.js';
import { rand } from './rand.js';
import { GW, colOf, rowOf } from './grid.js';
import { loose } from './arrows.js';
import { RING, WARD } from './ring.js';

const { IDLE, WALK, RUN, FIGHT, SHOOT, HIT, AIR, DOWN, RISE, DEAD, GONE, CHEER, BRACE } = ST;
export const UP = new Uint8Array(14);             // 서 있어서 맞설 수 있는 상태인가
for (const s of [IDLE, WALK, RUN, FIGHT, SHOOT, HIT, RISE, CHEER, BRACE]) UP[s] = 1;
const CAV = TYPE.CAV, SPEAR = TYPE.SPEAR, BOW = TYPE.BOW;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const HITAT = [7, 7, 6, 8];                       // 공격 동작이 시작되고 몇 tick 뒤에 맞나
const GANG = 3, GANGO = 8, TAU = Math.PI * 2;     // 병사 한 사람에게, 장수 한 사람에게 달라붙는 수의 끝

// 가장 알맞은 적을 찾는다: 가깝고, 앞에 있고, 이미 여럿이 달라붙지 않은 적
export function seek(r, i, R) {
  const { x, z, fx, fz, crowd, tg } = r, g = r.grid[1 - r.team[i]], { start, item } = g, X = x[i], Z = z[i], FX = fx[i], FZ = fz[i], R2 = R * R, cur = tg[i];
  const c0 = colOf(X - R), c1 = colOf(X + R);
  let best = -1, bs = 1e9;
  for (let gz = rowOf(Z - R), gz1 = rowOf(Z + R); gz <= gz1; gz++) {
    for (let p = start[gz * GW + c0], q = start[gz * GW + c1 + 1]; p < q; p++) {
      const j = item[p], dx = x[j] - X, dz = z[j] - Z, d2 = dx * dx + dz * dz;
      if (d2 > R2) continue;
      const d = Math.sqrt(d2) + 1e-6, big = j >= r.n; if (j !== cur ? crowd[j] >= (big ? GANGO : GANG) : crowd[j] > (big ? GANGO : GANG) && d > 2.6) continue;   // 이미 여럿이 붙은 적은 다른 사람에게 맡긴다
      let s = d + (1 - (dx * FX + dz * FZ) / d) * 1.4 + (big ? Math.min(crowd[j], 6) * .4 - .7 : crowd[j] * 1.1);
      if (j === cur) s -= 1.2;
      if (s < bs) { bs = s; best = j; }
    }
  }
  return best;
}

// 제 장수 o를 지키는 병사가 칠 적: 닿을 만한 데 있는 적 가운데 그 장수를 치는 이와 적장부터
function threat(r, i, o, R) {
  const { x, z, tg, n } = r, { start, item } = r.grid[1 - r.team[i]], X = x[i], Z = z[i]; let b = -1, bs = 1e9;
  for (let gz = rowOf(Z - R), g1 = rowOf(Z + R), c0 = colOf(X - R), c1 = colOf(X + R); gz <= g1; gz++) for (let p = start[gz * GW + c0], q = start[gz * GW + c1 + 1]; p < q; p++) { const j = item[p], dx = x[j] - X, dz = z[j] - Z, d2 = dx * dx + dz * dz; if (d2 > R * R) continue; const s = Math.sqrt(d2) - (j >= n ? 2.4 : tg[j] === n + o.idx ? 1.8 : 0) - (j === tg[i] ? .8 : 0); if (s < bs || (s === bs && j < b)) { bs = s; b = j; } }
  return b;
}

// 둘레 우리 편: O에 [밀리는 x, 밀리는 z, 앞이 막혀 낼 수 있는 빠르기, 비켜설 쪽]을 더한다
const O = new Float64Array(4);
function mates(A, G, i, X, Z, FX, FZ, ex, ez, wv, R, body, tight, soft, gp, cav, out, rear, ghost) {
  const { x, z, vx, vz, fx, fz, mt, sq, qb, n } = A, { start, item } = G, c0 = colOf(X - R), c1 = colOf(X + R), z1 = rowOf(Z + R), R2 = R * R, wd = out ? .68 : 1, look = !ghost && (wv > .07 || rear);
  let px = O[0], pz = O[1], lim = O[2], side = O[3];
  for (let cz = rowOf(Z - R); cz <= z1; cz++) for (let p = start[cz * GW + c0], q = start[cz * GW + c1 + 1]; p < q; p++) {
    const j = item[p]; if (j === i) continue;
    const ox = x[j] - X, oz = z[j] - Z, o2 = ox * ox + oz * oz; if (o2 > R2 || o2 < 1e-9) continue;
    const od = Math.sqrt(o2), run = j < n && qb[sq[j]] === 1, cj = j < n && mt[j] === CAV;
    let m = (body + (j < n ? U.body[mt[j]] : 1.4)) * tight; if (out || run) m *= .7;
    if (cav || cj) { const q1 = (cav ? Math.abs(ox * FX + oz * FZ) : Math.abs(ox * fx[j] + oz * fz[j])) / od; m *= .82 + .68 * q1 * q1; } // 말은 앞뒤로 길다
    if (od < m - .034) { const w = (m - od) / od * soft; px -= ox * w; pz -= oz * w; }
    if (!look || (run && !out)) continue;                    // 물러나는 우리 편에게 휩쓸리지 않는다
    const a = ox * ex + oz * ez; if (a <= .17) continue;
    const l = ox * -ez + oz * ex; if (l >= wd || l <= -wd) continue;
    const vj = vx[j] * ex + vz[j] * ez, al = rear ? vj + (a - gp) * 2.2 : Math.max(0, vj) + (a - gp) * 2.55;
    if (al < lim) { lim = al; side = l > 0 ? -1 : 1; }
  }
  O[0] = px; O[1] = pz; O[2] = lim; O[3] = side;
}
// 둘레 적
function foes(A, G, i, X, Z, FX, FZ, ex, ez, wv, R, body, cav, ride, rush) {
  const { x, z, vx, vz, fx, fz, mt, sq, qb, n } = A, { start, item } = G, c0 = colOf(X - R), c1 = colOf(X + R), z1 = rowOf(Z + R), R2 = R * R, gp = cav ? 2.5 : rush ? 1.39 : 1.7, sl = rush ? 5.1 : 2.55;   // 달려드는 보병은 부딪힐 때까지 늦추지 않는다
  let px = O[0], pz = O[1], lim = O[2], side = O[3];
  for (let cz = rowOf(Z - R); cz <= z1; cz++) for (let p = start[cz * GW + c0], q = start[cz * GW + c1 + 1]; p < q; p++) {
    const j = item[p], ox = x[j] - X, oz = z[j] - Z, o2 = ox * ox + oz * oz; if (o2 > R2 || o2 < 1e-9) continue;
    const od = Math.sqrt(o2);
    if (ride && j < n) { const a = ox * FX + oz * FZ, l = ox * -FZ + oz * FX; if (a > -.34 && a < 3 && l < 1.45 && l > -1.45) continue; } // 들이받는 사람은 따로 다룬다
    let m = body + (j < n ? U.body[mt[j]] : 1.4) + .1; if (j < n && qb[sq[j]] === 1) m *= .9;
    if (cav || (j < n && mt[j] === CAV)) { const q1 = (cav ? Math.abs(ox * FX + oz * FZ) : Math.abs(ox * fx[j] + oz * fz[j])) / od; m *= .82 + .68 * q1 * q1; }
    if (od < m - .034) { const w = (m - od) / od * .5; px -= ox * w; pz -= oz * w; }
    if (wv <= .07) continue;
    const a = ox * ex + oz * ez; if (a <= .17) continue;
    const l = ox * -ez + oz * ex; if (l >= 1.05 || l <= -1.05) continue;
    const al = Math.max(0, vx[j] * ex + vz[j] * ez) + (a - gp) * sl;
    if (al < lim) { lim = al; side = l > 0 ? -1 : 1; }
  }
  O[0] = px; O[1] = pz; O[2] = lim; O[3] = side;
}
// 달리는 말 앞의 적을 들이받는다
function rams(r, A, G, i, S, X, Z, FX, FZ, v0) {
  const { x, z, n } = A, { start, item } = G, R = 3.4, c0 = colOf(X - R), c1 = colOf(X + R), tram = r.tram;
  for (let cz = rowOf(Z - R), z1 = rowOf(Z + R); cz <= z1; cz++) for (let p = start[cz * GW + c0], q = start[cz * GW + c1 + 1]; p < q; p++) {
    const j = item[p]; if (j >= n || tram[j] >= r.tick) continue; const ox = x[j] - X, oz = z[j] - Z, a = ox * FX + oz * FZ, l = ox * -FZ + oz * FX;
    if (a > -.34 && a < 3 && l < 1.45 && l > -1.45) { const od = Math.sqrt(ox * ox + oz * oz) + 1e-6; r.trample(i, j, S, v0, ox / od, oz / od); }
  }
}

// 달려오는 우리 장수 앞에 선 병사는 옆으로 비켜 길을 낸다
function clearWay(r) {
  const { x, z, asX, asZ, n } = r;
  for (const o of r.offs) {
    if (o.out) continue; const v = Math.sqrt(o.vx * o.vx + o.vz * o.vz); if (v < 3) continue;
    const dx = o.vx / v, dz = o.vz / v, R = 4, mx = o.x + dx * 3, mz = o.z + dz * 3, { start, item } = r.grid[o.team], c0 = colOf(mx - R), c1 = colOf(mx + R);
    for (let cz = rowOf(mz - R), z1 = rowOf(mz + R); cz <= z1; cz++) for (let p = start[cz * GW + c0], q = start[cz * GW + c1 + 1]; p < q; p++) {
      const j = item[p]; if (j >= n) continue; const ox = x[j] - o.x, oz = z[j] - o.z, a = ox * dx + oz * dz, l = oz * dx - ox * dz; if (a < -.6 || a > 6.5 || l > 2.1 || l < -2.1) continue;
      const s = (l > .12 || (l > -.12 && (j & 1)) ? 1 : -1) * Math.min(3.4, 1.4 + (2.1 - Math.abs(l)) * 1.8); asX[j] = -dz * s; asZ[j] = dx * s;
    }
  }
}

export function stepSoldiers(r) {
  clearWay(r);
  const { asX, asZ, qx, qz, stk, ghostT, dodS, dodT, n, tick: T, seed, x, z, nx, nz, y, vx, vz, vy, face, fx, fz, type, team, sq, file, rank, st, stT, hp, tg, cdT, atT, hitAt, vic, mv, busy, back, crowd, va, sx, sz, yieldT, slowK, downT, slowT, slowV, slamT, mt: move, haltT, lureT, lureO, lureX, lureZ, outT, outX, outZ, seatO, seatA, seatR, seatV, leapT, spX, spZ, spO, ground: g } = r;
  const dt = TICK, water = g.water, crowdN = r.crowdN, sqs = r.sqs, A = r.A, done = !!r.over;      // 판이 끝나면 칼을 거둔다
  crowdN.fill(0); for (let k = 0; k < sqs.length; k++) A.qb[k] = sqs[k].exit ? 1 : 0;
  A.vx.set(vx); A.vz.set(vz); A.fx.set(fx); A.fz.set(fz); A.st.set(st);
  for (const S of sqs) { S.cF = 0; S.cE = 0; S.fo = 0; S.fX = 0; S.fZ = 0; S.fN = 0; S.pA = 0; S.pB = 0; S.pN = 0; }
  for (let i = 0; i < n; i++) {
    const s0 = st[i], X = x[i], Z = z[i];
    if (s0 === DEAD || s0 === GONE) {                       // 쓰러진 사람은 맞은 쪽으로 조금 미끄러지다 멎는다
      const a = vx[i], b = vz[i]; if (s0 === DEAD && a * a + b * b > .02) { g.fix(X + a * dt, Z + b * dt, X, Z, .5); nx[i] = g.tx; nz[i] = g.tz; vx[i] = a * .82; vz[i] = b * .82; } else { nx[i] = X; nz[i] = Z; }
      continue;
    }
    const S = sqs[sq[i]], ty = type[i], mt = move[i], tm = team[i], foe = 1 - tm, cav = mt === CAV;            // ty 무기, mt 걷는 병종이거나 말(U의 차례)

    // --- 공중에 떴거나 넘어졌거나 일어나는 중 ---
    if (s0 === AIR) {
      vy[i] -= 19.5 * dt; let Y = y[i] + vy[i] * dt;
      g.fix(X + vx[i] * dt, Z + vz[i] * dt, X, Z, .5); nx[i] = g.tx; nz[i] = g.tz;
      if (Y <= 0) { Y = 0; vy[i] = 0; vx[i] *= .3; vz[i] *= .3; st[i] = hp[i] <= 0 ? DEAD : DOWN; stT[i] = T; busy[i] = T + 20 + (va[i] >> 3) + downT[i]; downT[i] = 0; }
      y[i] = Y; continue;
    }
    if (s0 === DOWN || s0 === RISE) {
      vx[i] *= .8; vz[i] *= .8; g.fix(X + vx[i] * dt, Z + vz[i] * dt, X, Z, .5); nx[i] = g.tx; nz[i] = g.tz;
      if (s0 === DOWN && T >= busy[i]) { st[i] = RISE; stT[i] = T; busy[i] = T + 16; } else if (s0 === RISE && T >= busy[i]) { st[i] = IDLE; stT[i] = T; }
      continue;
    }

    const reel = T < busy[i], stun = reel || T < haltT[i];                     // 맞아서 비틀거리는 중이거나, 무장기에 겁을 먹고 굳었다
    // 꾀였다: 도발한 장수(lured)나 분신에게 달려가 그것만 친다. 제 대의 자리도 옆 사람도 돌아보지 않는다
    let bait = !done && !S.exit && T < lureT[i], LO = null; if (bait && lureO[i] >= 0) { LO = r.offs[lureO[i]]; if (LO.out || T < LO.hideT || LO.team === tm) { LO = null; bait = false; lureT[i] = 0; } }
    const out = T < outT[i] && !bait && !done && !S.exit, away = out && (outX[i] - X) ** 2 + (outZ[i] - Z) ** 2 > .5;      // 위험한 땅에서 뛰쳐나가는 중(away)이거나 밖에 서 있다
    // 자리를 맡았다(ring.js): LS는 에워쌀 적장(siege)이거나 지킬 제 장수
    const LS = seatO[i] >= 0 && !bait && !out && !done && !S.exit ? r.offs[seatO[i]] : null, siege = !!LS && LS.team !== tm;
    const near = (S.near || bait || LS) && !done, ring = S.shape === 2, f = file[i], rk = rank[i], front = ring ? spO[i] === 1 : rk === 0;      // ring: 둥글게 선 부대. 바깥 원에 선 사람이 모두 앞사람이다
    const ux = S.ux, uz = S.uz, lx = -uz, lz = ux;
    let FX = fx[i], FZ = fz[i], VX = vx[i], VZ = vz[i];

    // --- 누구와 싸울까 ---
    let t = tg[i], tx = 0, tz = 0, td = 99;
    if (bait) {
      const X1 = LO ? LO.x : lureX[i], Z1 = LO ? LO.z : lureZ[i]; tx = X1 - X; tz = Z1 - Z; td = Math.sqrt(tx * tx + tz * tz) + 1e-6; tx /= td; tz /= td; t = tg[i] = LO && T >= LO.air ? n + LO.idx : -1;
    } else if (LS) {                                          // 에워싼 적장이 닿을 만하면 그를, 아니면 코앞에 온 적병을 친다. 제 장수를 지킬 때는 그 장수를 치는 이부터 벤다
      if (t >= 0 && (t < n ? !UP[st[t]] || team[t] === tm : r.offs[t - n].out || T < r.offs[t - n].hideT)) t = -1; const ed = Math.hypot(LS.x - X, LS.z - Z);
      if (siege && ed < U.reach[ty] + 2.2 && T >= LS.air) t = n + LS.idx; else if ((T + i) % 4 === 0 || t === n + LS.idx) t = siege ? seek(r, i, 3.4) : threat(r, i, LS, 5.4);
      if (t >= 0) { tx = x[t] - X; tz = z[t] - Z; td = Math.sqrt(tx * tx + tz * tz) + 1e-6; tx /= td; tz /= td; if (td > 7.5) { t = -1; td = 99; } } tg[i] = t;
    } else if (near) {
      if (t >= 0 && (t < n ? !UP[st[t]] || team[t] === tm : r.offs[t - n].out || T < r.offs[t - n].hideT)) t = -1;
      const R = front ? (S.order === 'charge' ? 11.9 : S.order === 'hold' ? 6.1 : 9.4) + (cav ? 3.4 : 0) : ty === SPEAR && !cav && (rk === 1 || ring) ? 5.2 : 3.9;
      if ((T + i) % 6 === 0 || (t < 0 && (T + i) % 2 === 0)) t = tg[i] = seek(r, i, R);
      if (t >= 0) { tx = x[t] - X; tz = z[t] - Z; td = Math.sqrt(tx * tx + tz * tz) + 1e-6; tx /= td; tz /= td; if (td > R + 4.2) { t = -1; td = 99; } }
      tg[i] = t;
    } else if (t >= 0) tg[i] = t = -1;
    if (t >= 0 && (!LS || td < U.reach[ty] + 1.4)) crowdN[t]++;
    const big = t >= n || bait ? .8 : 0, reach = (cav ? Math.max(RIDER.reach, U.reach[ty]) : U.reach[ty]) + big, want = (cav ? Math.max(RIDER.want, U.want[ty]) : U.want[ty]) + big;
    const second = ty === SPEAR && !cav && (ring ? !front : rk === 1) && td > 2.5;     // 창병 둘째 줄은 제자리에서 찌른다
    const v0 = VX * FX + VZ * FZ, ride = cav && !stun && !bait && !out && (S.order === 'charge' || S.hunt === 1) && v0 > 5.8 && S.imp > .1; // 달려온 힘이 남은 말은 그대로 뚫고 들어간다
    const rush = !cav && !bait && front && S.order === 'charge' && S.imp > .4 && T - slamT[i] > 150 && !stun;   // 온몸으로 들이받으러 달려드는 앞줄
    const way = S.wayK > 0, zl = way ? S.wayZ : S.zc, zw = way ? S.half + S.wayW + 2 : S.zh, lane = way ? S.wayW * S.wayK : S.openK > 0 ? Math.min(K.lane, S.zh * .3) * S.openK : 0, clear = lane > 0 && Z - zl < lane - .5 && Z - zl > .5 - lane; // 길 열기: 가운데 길에서 비켜난다. way: 뒤에서 지나가는 우리 대에게 길을 터 준다
    const back2 = S.mode === 'back', step = back2 && S.shooting;      // 물러나는 중: 붙어 있던 적을 떨치고 틀을 따라간다. step: 활을 쏘며 뒷걸음친다
    const fight = t >= 0 && !stun && !second && !ride && !clear && !back2 && !away && !LS && ((front && !out) || td < reach + .1); // 뒷사람은 코앞에 온 적하고만 싸운다

    // --- 어디로 갈까 ---
    let gx, gz, vmax, wx = 0, wz = 0, march = false;
    const proj = (X - S.ax) * ux + (Z - S.az) * uz;
    if (ride) {
      const L = (f - (S.F - 1) / 2) * S.fs, off = (X - S.ax) * lx + (Z - S.az) * lz;
      gx = X + ux * 12 + lx * (L - off) * .5; gz = Z + uz * 12 + lz * (L - off) * .5; vmax = U.run[mt] * (.94 + va[i] * .0005) * r.buff(tm, S.k).speed * g.pace(X, Z, mt, ux, true); march = true;
    } else if (bait) {
      const go = Math.max(0, td - want); gx = X + tx * go; gz = Z + tz * go; vmax = U.run[mt] * (cav ? .7 : .95);                 // 서로 밀치며 몰려든다
    } else if (LS) {                                          // 제자리로 간다. 장수를 가로지르지 않고 둘레를 돌아서 가고, 다 와 가면 안으로 들어선다
      const v = Math.hypot(LS.vx, LS.vz), ld = v > 2 ? Math.min(RING.lead, Math.hypot(LS.x - X, LS.z - Z) / 16) : 0, cx = LS.x + LS.vx * ld, cz = LS.z + LS.vz * ld, rx = X - cx, rz = Z - cz, rr = Math.sqrt(rx * rx + rz * rz) + 1e-6, R = seatR[i], th = Math.atan2(rz, rx); let da = seatA[i] - th; da -= Math.round(da / TAU) * TAU;
      const ad = Math.abs(da), m = Math.max(.25, Math.min(1, 3 / rr)), a1 = th + clamp(da, -m, m), R1 = ad < .5 || !siege ? R : Math.max(R + 1.5, R + (rr - R) * .7); gx = cx + Math.cos(a1) * R1; gz = cz + Math.sin(a1) * R1;
      if (!siege && t >= 0 && td < WARD.chase + U.want[ty] && rr < WARD.home) { const q = Math.max(0, td - U.want[ty] - (t >= n ? .8 : 0)); gx = X + tx * q; gz = Z + tz * q; }                    // 다 와서는 가까이 온 적에게 다가가 벤다(가는 길에는 멈추지 않는다)
      vmax = ((gx - X) ** 2 + (gz - Z) ** 2 > 4 ? U.run[mt] * RING.run : 3.4) * seatV[i];
    } else if (out && !fight) {
      gx = outX[i]; gz = outZ[i]; vmax = U.run[mt] * (cav ? .8 : K.out[3]); march = true;
    } else if (fight) {
      const wd = rush ? 1.36 : want; gx = X + tx * (td - wd); gz = Z + tz * (td - wd);
      if (ring) { const X0 = S.ax - ux * S.R + spX[i], Z0 = S.az - uz * S.R + spZ[i], ox = gx - X0, oz = gz - Z0, m = Math.sqrt(ox * ox + oz * oz); if (m > 2.6) { gx = X0 + ox / m * 2.6; gz = Z0 + oz / m * 2.6; } }      // 원에서 멀리 나가지 않는다
      else {
        const lead = S.lead[f], hold = S.mode === 'stand', gf = (gx - S.ax) * ux + (gz - S.az) * uz;
        const lim = hold ? 1.5 : (front ? lead : proj) + (S.order === 'charge' ? 3.7 : 2.1);
        if (gf > lim) { const o = gf - lim; gx -= ux * o; gz -= uz * o; }
      }
      const chg = (S.order === 'charge' && S.imp > .15) || S.hunt === 1;
      vmax = (chg ? U.run[mt] : cav ? 3.2 : S.surge > 1 ? 3 : 2.45);
      // 힘이 앞서는 사람은 바짝 붙고, 밀리는 사람은 닿는 거리면 다시 다가서지 않는다
      if (!front || td < (yieldT[i] > T ? reach - .08 : want + .2)) { gx = X; gz = Z; }
    } else {
      const L = (f - (S.F - 1) / 2) * S.fs + r.jz[i] * S.loose, st1 = S.rs > S.rs0 * 1.3 ? (f & 1) * .5 * S.rs : 0;      // 흩어지면 줄마다 엇갈려 선다
      let al;
      if (ring) al = 0;
      else if (back2) al = -S.set[f] - rk * S.rs + r.jx[i] * S.loose;
      else if (!front) al = Math.max(S.foff[f], S.lead[f] - 5) - rk * S.rs + r.jx[i] * S.loose;     // 앞사람이 멀리 뒤처졌으면 옆 줄을 따라간다
      else if (!near) al = -S.set[f];
      else if (S.mode === 'go') al = Math.min(proj + 2.2, Math.min(S.foff[f > 0 ? f - 1 : f], S.foff[f < S.F - 1 ? f + 1 : f]) + 2.5, 12); // 맞설 적이 없는 앞사람은 옆 줄보다 조금 앞까지 나아간다
      else al = S.lead[f] * .9 - S.set[f] * .1;
      al -= st1;
      if (ring) { gx = S.ax - ux * S.R + spX[i] + r.jx[i]; gz = S.az - uz * S.R + spZ[i] + r.jz[i]; } else { gx = S.ax + ux * al + lx * L; gz = S.az + uz * al + lz * L; }
      if (lane > 0) { const q = gz - zl, a = Math.abs(q), sd = a > .43 ? (q > 0 ? 1 : -1) : (f * 2 < S.F ? -lz : lz) > 0 ? 1 : -1; gz = zl + sd * (lane + a * Math.max(.3, (zw - lane) / zw)); }
      march = !near || S.engF < .1 || back2;
      if (march) { wx = S.vx; wz = S.vz; }
      const e = Math.hypot(gx - X, gz - Z), sp = Math.hypot(wx, wz);
      vmax = Math.max(sp * 1.25 + .7, cav ? (e > 12 ? U.run[mt] * .6 : e > 5.4 ? U.walk[mt] : 1.6) : (e > 4.1 && march) || e > 11 ? U.run[mt] * .78 : e > 1.7 ? U.walk[mt] * 1.1 : 2.2);   // 맞붙은 대의 뒷줄은 뛰어다니지 않고 걸어서 제자리를 찾는다
    }

    // --- 원하는 속도 ---
    let dx = gx - X, dz = gz - Z, d = Math.sqrt(dx * dx + dz * dz), wv = 0;
    const wet = water > 0 && X < water && X > -water ? g.wet(X, Z) : 0;
    if (wet && !ride) { const k = wet === 1 ? (cav ? .5 : .75) : cav ? .45 : .5; vmax = fight ? vmax * (.4 + .6 * k) : Math.min(vmax, (d > 4 || S.order === 'charge' ? U.run[mt] : U.walk[mt] * 1.2) * k); }   // 물속에서는 발이 무겁다
    const slow = slowT[i] >= T ? slowV[i] : 1; if (slow !== 1) { vmax *= slow; wx *= slow; wz *= slow; }   // 불길이나 안개 속
    if (back2 || bait) { back[i] = 0; mv[i] = bait && d < .3 ? 0 : 1; }
    else if (S.giveT > T - 10 && front && T === S.giveT + (va[i] & 7) && t >= 0 && td < reach + 1.4) back[i] = Math.max(back[i], S.giveD * (.8 + (va[i] >> 5) * .06));
    if (back[i] > .5 && t >= 0) mv[i] = 2;                    // 밀린 만큼 모였다가 한 걸음에 물러선다
    if (stun) { wx = wz = 0; }
    else if (mv[i] === 2) {
      wx = -tx * 2; wz = -tz * 2; back[i] -= 2 * dt; if (back[i] <= 0 || t < 0) { back[i] = 0; mv[i] = 0; }
    } else {
      const moving = Math.abs(wx) + Math.abs(wz) > .22;
      if (mv[i]) { if (d < (cav && !moving ? .5 : .17)) mv[i] = 0; } else if (d > (moving ? .25 : cav ? 1.4 : .58)) mv[i] = 1;
      if (mv[i]) { const k = Math.min(vmax, d * (out ? 7 : march ? 1.9 : rush ? 6 : LS ? 4.5 : 2.7)); wx += dx / (d + 1e-6) * k; wz += dz / (d + 1e-6) * k; }
      wv = Math.sqrt(wx * wx + wz * wz); const vm = Math.max(vmax, 0);
      if (wv > vm) { wx *= vm / wv; wz *= vm / wv; wv = vm; }
    }
    const leap = T < leapT[i] && t >= n && !stun; if (leap) { const q = td > want - .3 ? K.leap[1] : 0; wx = tx * q; wz = tz * q; }                       // 장수에게 뛰어드는 중
    wv = Math.sqrt(wx * wx + wz * wz); const wish = wv, ghost = ghostT[i] > T;      // ghost: 끼어 있던 사람이 우리 편과 나무에 걸리지 않고 지나가는 동안

    // --- 둘레 사람: 겹치지 않고, 앞이 막히면 기다린다 ---
    const rear = !fight && !stun && !bait && !LS, ex = wv > .07 ? wx / wv : rear ? ux : FX, ez = wv > .07 ? wz / wv : rear ? uz : FZ, body = U.body[mt];
    const tight = ghost ? .84 : S.mod === 'gather' ? .84 : S.openK > .5 ? .88 : 1, reachN = cav ? 4.4 : 2.9, soft = front && t >= 0 ? .28 : .5;
    O[0] = 0; O[1] = 0; O[2] = 99; O[3] = 0;
    mates(A, r.grid[tm], i, X, Z, FX, FZ, ex, ez, wv, reachN, body, tight, soft, S.exit ? 1.2 : fight || LS ? 1.56 * tight * (cav ? 1.5 : 1) : S.openK > .1 ? S.fs * .7 : .93 * (S.fs + (S.rs - S.fs) * Math.abs(ex * ux + ez * uz)), cav, S.exit, rear, ghost);
    if (near) {
      if (ride) rams(r, A, r.grid[foe], i, S, X, Z, FX, FZ, v0);
      foes(A, r.grid[foe], i, X, Z, FX, FZ, ex, ez, wv, reachN, body, cav, ride, rush);
    }
    let px = O[0], pz = O[1]; const lim = O[2]; let side = O[3];
    if (side !== 0) { if (dodT[i] > T) side = dodS[i]; else dodS[i] = side; dodT[i] = T + 24; }      // 한번 비켜 가기로 한 쪽으로 계속 간다
    if (lim < wv) {                                           // 막히면 늦추고, 앞사람이 밀려오면 같이 물러선다
      const v1 = !rear ? Math.max(0, lim) : lim >= 0 ? lim : lim > -.36 ? 0 : Math.max(-1.66, lim);
      if (wv > .07) { const k = v1 / wv, sl = S.exit ? 1.3 : LS ? .8 : (fight || front) ? .35 : d > 4.2 ? .7 : 0, q = side * sl * (1 - Math.max(0, k)); wx = wx * k - ez * q; wz = wz * k + ex * q; } else { wx = ex * v1; wz = ez * v1; }
    }
    if (asX[i] !== 0 || asZ[i] !== 0) { if (!stun && !ride) { const k = fight ? .5 : 1; wx = wx * .5 + asX[i] * k; wz = wz * .5 + asZ[i] * k; } asX[i] = 0; asZ[i] = 0; }
    if (g.tcell && wv > .15 && !ghost) { const q = g.dodge(X, Z, ex, ez, body, dodT[i] > T ? dodS[i] : 0); if (q) { dodS[i] = q; dodT[i] = T + 24; const w1 = Math.max(1.3, wv * .8); wx = wx * .45 - ez * q * w1; wz = wz * .45 + ex * q * w1; } }

    // --- 속도와 자리 ---
    const acc = U.acc[mt] * dt * (stun ? 1.6 : away ? K.out[4] : leap ? 3 : 1), w1 = Math.sqrt(wx * wx + wz * wz), wdx = wx / (w1 + 1e-6), wdz = wz / (w1 + 1e-6); // 가려는 빠르기와 방향
    if (cav && !stun) {                                       // 말은 바라보는 쪽으로만 달린다
      const w0 = Math.sqrt(wx * wx + wz * wz);
      if (w0 > 2) {
        const cs = (wx * FX + wz * FZ) / w0, tv = w0 * Math.max(.08, cs), v1 = v0 + clamp(tv - v0, (lim < (ride ? 1.7 : v0 - 1.4) ? -29 : -14.4) * dt, acc);   // 앞이 갑자기 막히면 세게 멈춘다
        const sx = VX - FX * v0, sz = VZ - FZ * v0; VX = FX * v1 + sx * .8; VZ = FZ * v1 + sz * .8;
      } else {
        if (w0 > 1.15 && (wx * FX + wz * FZ) < .35 * w0) { wx *= 1.15 / w0; wz *= 1.15 / w0; }                  // 뒷걸음과 옆걸음은 천천히
        const ax = wx - VX, az = wz - VZ, a = Math.sqrt(ax * ax + az * az), k = a > acc * 1.5 ? acc * 1.5 / a : 1; VX += ax * k; VZ += az * k;
      }
    } else {
      // 등을 돌린 채 빨리 미끄러지지 않게 한다
      const w0 = Math.sqrt(wx * wx + wz * wz);
      if (w0 > 1.7) { const cs = (wx * FX + wz * FZ) / w0; if (cs < .5) { const k = Math.max(1.66, w0 * Math.max(0, cs)) / w0; wx *= k; wz *= k; } }
      const ax = wx - VX, az = wz - VZ, a = Math.sqrt(ax * ax + az * az), k = a > acc ? acc / a : 1; VX += ax * k; VZ += az * k;
    }
    // 밀려나는 움직임은 부드럽게 잇는다(가만히 선 사람이 떨지 않게)
    px = sx[i] * .62 + px * .38; pz = sz[i] * .62 + pz * .38;
    if (slowK[i] < 1) { VX *= slowK[i]; VZ *= slowK[i]; slowK[i] = 1; }    // 사람을 들이받을 때마다 느려진다
    const pm = Math.sqrt(px * px + pz * pz), pl = cav ? .058 : .076; if (pm > pl) { px *= pl / pm; pz *= pl / pm; } else if (pm < .006) px = pz = 0;
    sx[i] = px; sz[i] = pz;
    if (cav) { const ux1 = VX * dt + px, uz1 = VZ * dt + pz, m1 = Math.sqrt(ux1 * ux1 + uz1 * uz1); if (m1 > .071 && ux1 * FX + uz1 * FZ < .3 * m1 && VX * px + VZ * pz > 0) { const k = Math.max(0, .071 - Math.sqrt(VX * VX + VZ * VZ) * dt) / pm; if (k < 1) { px *= k; pz *= k; } } }   // 뒷걸음에 떠밀림까지 더해져 미끄러지지 않게
    g.fix(X + VX * dt + px, Z + VZ * dt + pz, X, Z, ghost ? -1 : body * .8);
    nx[i] = g.tx; nz[i] = g.tz; vx[i] = VX; vz[i] = VZ;
    // 가려는데 1초 동안 거의 나아가지 못하면 1.5초 동안 우리 편과 나무에 걸리지 않고 지나간다
    if ((T + i) % 10 === 0) { if (wish > .8 && !LS && d > (S.engF > .12 ? 4.5 : 3) && !stun && (X - qx[i]) * ex + (Z - qz[i]) * ez < .2) { stk[i] += 2; if (stk[i] > 5) { stk[i] = 0; ghostT[i] = T + 45; } } else if (stk[i] > 0) stk[i]--; qx[i] = X; qz[i] = Z; }
    if (S.exit && !S.wait && (tm === 0 ? g.tx <= g.xmin + .5 : g.tx >= g.xmax - .5)) { st[i] = GONE; stT[i] = T; continue; }      // 제 진영 끝으로 나갔다

    // --- 바라보는 쪽 ---
    const sp = Math.sqrt(VX * VX + VZ * VZ);
    let hx, hz;
    if ((t >= 0 || bait) && td < 7.6 && !away && !(w1 > (back2 ? 2.2 : 3.5))) { hx = tx; hz = tz; } else if (LS && w1 <= 3.5) { hx = siege ? LS.x - X : Math.cos(seatA[i]); hz = siege ? LS.z - Z : Math.sin(seatA[i]); const m = Math.sqrt(hx * hx + hz * hz) + 1e-6; hx /= m; hz /= m; } else if (w1 > (cav ? 2.3 : near ? 1.95 : 1) && !step) { hx = wdx; hz = wdz; } else if (ring && front && Math.abs(S.vf) < 1) { const m = Math.sqrt(spX[i] * spX[i] + spZ[i] * spZ[i]) + 1e-6; hx = spX[i] / m; hz = spZ[i] / m; } else { hx = ux; hz = uz; }      // 둥글게 선 사람은 저마다 바깥을 본다
    const tr = (cav ? (sp > 7.2 ? 1.9 : 3) : 8) * (away ? K.out[4] : 1) * dt, cr = FX * hz - FZ * hx, dc = FX * hx + FZ * hz;
    if (dc < .9999) {
      const c = Math.cos(tr), s1 = Math.sin(tr);
      if (dc >= c) { FX = hx; FZ = hz; } else { const sg = cr >= 0 ? s1 : -s1, a = FX * c - FZ * sg; FZ = FX * sg + FZ * c; FX = a; const m = Math.sqrt(FX * FX + FZ * FZ); FX /= m; FZ /= m; }
      fx[i] = FX; fz[i] = FZ; face[i] = Math.atan2(-FZ, FX);
    }

    // --- 공격 ---
    const inReach = t >= 0 && td <= reach && !stun, far = t >= n && !inReach && !cav && !stun && td <= reach + K.leap[0];
    if (ty === BOW && !inReach && !stun && !done && !bait) {
      if (S.shooting && T === S.volley + (va[i] % 11) && (t < 0 || td > 7.6)) { atT[i] = T; hitAt[i] = T + 10; vic[i] = -2; S.volN++; }
      else if (hitAt[i] === T && vic[i] === -2) { loose(r, i, S); vic[i] = -1; }
    }
    if (rush && t >= 0 && t < n && td < 2.45 && v0 > 2.3) { slamT[i] = T; cdT[i] = Math.max(cdT[i], T + 9); r.slam(i, t, S, v0, tx, tz); }
    if ((inReach || far) && !away && !(back2 && sp > 2.3) && T >= cdT[i] && hitAt[i] < T && FX * tx + FZ * tz > .55) {
      atT[i] = T; hitAt[i] = T + HITAT[ty]; vic[i] = t; if (far) leapT[i] = T + HITAT[ty];
      cdT[i] = T + Math.round(U.cd[ty] * 30 * (.82 + .36 * rand(seed, T, i, 1)) * S.cdk / slow);
    } else if (hitAt[i] === T && !stun && !done && vic[i] >= 0) {
      const j = vic[i], ok = j < n ? UP[A.st[j]] && team[j] !== tm : !r.offs[j - n].out && T >= r.offs[j - n].hideT;
      if (ok) { const ox = x[j] - X, oz = z[j] - Z; if (ox * ox + oz * oz < (reach + (j < n ? .77 : K.leap[2])) ** 2) r.strike(i, j, S, ox, oz); }
    }
    if (bait && !LO && td < reach && !stun && T >= cdT[i]) { atT[i] = T; cdT[i] = T + Math.round(U.cd[ty] * 30 * (.8 + .4 * rand(seed, T, i, 1))); }          // 분신을 헛되이 벤다
    // 밀고 밀리기: 맞선 두 사람의 힘을 재서 대에 모은다. 물러서는 걸음은 대가 함께 내딛는다(squads.js의 giveGround)
    if (front && inReach && t < n && !bait && !LS) {
      const E = sqs[sq[t]], A = S.press * (.8 + .05 * Math.min(7, S.files[f].length)) * S.surge, B = E.press * (.8 + .05 * Math.min(7, E.files[file[t]]?.length || 1)) * E.surge;
      S.pA += A; S.pB += B; S.pN++;
      if (B > A) yieldT[i] = T + 20;
      if (B > A * 1.15) back[i] += K.pushOne * (B - A) / (A + B) * dt * (ring ? .5 : clamp(1 - (S.lead[f] - proj) * .47, 0, 1.3)); // 옆 줄보다 뒤처지면 덜 밀린다
    } else if (t < 0) back[i] = 0;

    // --- 대에 알려 줄 것 ---
    if (front && !bait && !out && !LS) {
      const pr = (nx[i] - S.ax) * ux + (nz[i] - S.az) * uz; S.cF++;
      if (ring) S.fo += pr + S.R - spX[i] * ux - spZ[i] * uz; else { S.fo += pr + S.set[f]; S.foff[f] += (pr - S.foff[f]) * (near ? .3 : .12); }
      if (t >= 0 && td < reach + 1.2) { S.cE++; }
    }
    if (t >= 0 && td < 6.8 && !bait && !LS) { S.fN++; S.fX += tx; S.fZ += tz; }

    // --- 동작 이름 ---
    let s1;
    if (stun) s1 = reel ? HIT : IDLE;
    else if (ty === BOW && T - atT[i] < 16 && t < 0) s1 = SHOOT;
    else if (T - atT[i] < 18 && atT[i] > 0 && (sp < 3.6 || T < leapT[i] + 6)) s1 = FIGHT;
    else if (sp > (cav ? 6.6 : 3.9)) s1 = RUN;
    else if (sp > (s0 === WALK || s0 === RUN ? .23 : .49)) s1 = WALK;
    else if (t >= 0 && td < 5.8) s1 = FIGHT;
    else if (S.hunt === 2 && t < 0) s1 = CHEER;      // 쫓던 적을 놓아 보내고 함성을 지른다
    else if (S.order === 'hold' && S.alert && ty < 2 && !cav && rk < 2) s1 = BRACE;
    else s1 = IDLE;
    if (s1 !== s0 && (s1 === HIT || s1 === FIGHT || s1 === SHOOT || T - stT[i] >= 4)) { st[i] = s1; stT[i] = T; }
  }
  // 줄마다 옆 줄과 견준 앞줄의 자리
  for (const S of sqs) {
    const F = S.F, a = S.foff, b = S.lead;
    for (let f = 0; f < F; f++) b[f] = (a[f > 0 ? f - 1 : f] + a[f] + a[f < F - 1 ? f + 1 : f]) / 3;
    S.frontOff = S.cF ? S.fo / S.cF : 0;
    const e = S.cF ? S.cE / S.cF : 0; S.engF += (e - S.engF) * .2; S.eng = S.cE;
    S.fightN = S.fN; S.fightX = S.fX; S.fightZ = S.fZ;
    const bal = S.pN > 1 ? (S.pA - S.pB) / (S.pA + S.pB) : 0; S.bal += (bal - S.bal) * .12;
  }
}
