// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 화살: 대마다 한꺼번에 쏘고, 한 발 한 발 날아가 떨어진 자리에 있는 적이 맞는다
import { TICK, TYPE, ST, U, K, GEO, D } from './const.js';
import { rand, gauss } from './rand.js';
import { GW, colOf, rowOf } from './grid.js';
import { mark, shootRun } from './flight.js';

const CAP = 1400;
export const flyT = d => K.fly[0] + d * K.fly[1];                             // 화살이 d m를 나는 시간(초)
const aid = (v, [up, low]) => v > 0 ? 1 + up * v : 1 + low * v;             // 높낮이의 이로움 v(-1~1)를 배수로
const led = (r, S) => { const o = r.off[S.team][S.k]; return !!o && !o.out; };                       // 장수가 이끄는 대인가
const walled = (r, S) => r.ground.kind === 'gate' && r.ground.def === S.team && !r.zone.broken;   // 성벽을 등지고 지키는 대인가
export class Arrows {
  constructor(r) {
    this.r = r; this.n = 0; this.head = 0;
    for (const k of ['x0', 'z0', 'y0', 'x1', 'z1', 'pw']) this[k] = new Float32Array(CAP);
    for (const k of ['t0', 't1']) this[k] = new Int32Array(CAP);
    this.team = new Uint8Array(CAP); this.kind = new Uint8Array(CAP);          // kind 0 궁병, 1 성벽, 2 군사기
    this.wallT = 60;
  }
  add(x0, z0, y0, x1, z1, team, pw, kind = 0, wait = 0) {
    const k = this.head; this.head = (k + 1) % CAP; if (this.n < CAP) this.n++;
    const d = Math.hypot(x1 - x0, z1 - z0), T = this.r.tick + wait;
    this.x0[k] = x0; this.z0[k] = z0; this.y0[k] = y0; this.x1[k] = x1; this.z1[k] = z1; this.t0[k] = T; this.t1[k] = T + Math.max(6, Math.round(flyT(d) * 30)); this.team[k] = team; this.pw[k] = pw; this.kind[k] = kind;
  }
  step() {
    const { r, n, t1 } = this, T = r.tick, g = r.ground; let hits = null;
    if (g.kind === 'gate' && !r.over) this.wall();
    for (let k = 0; k < n; k++) {
      if (t1[k] !== T) continue;
      const X = this.x1[k], Z = this.z1[k], t = this.team[k], { start, item } = r.grid[1 - t]; let best = -1, bd = K.arrowR * K.arrowR;
      for (let gz = rowOf(Z - 1.7), g1 = rowOf(Z + 1.7); gz <= g1; gz++) for (let p = start[gz * GW + colOf(X - 1.7)], q = start[gz * GW + colOf(X + 1.7) + 1]; p < q; p++) { const j = item[p], dx = r.x[j] - X, dz = r.z[j] - Z, d = (dx * dx + dz * dz) * (j < r.n && r.ride[j] ? .5 : 1); if (d < bd) { bd = d; best = j; } }
      if (best < 0) continue;
      if (g.kind === 'forest' && rand(r.seed, T, k, 51) < K.tree) continue;        // 나뭇가지에 걸린다
      const wet = g.water ? g.wet(r.x[best], r.z[best]) : 0; if (g.river && this.kind[k] === 0 && !wet && Math.abs(r.x[best]) > g.river + K.bank && rand(r.seed, T, k, 51) < K.wind) continue; // 강바람에 흩어진다. 물에 들었거나 물가에 몰린 적은 피하지 못한다(성벽 위에서 쏘는 화살도 그대로 맞는다)
      const dx = X - this.x0[k], dz = Z - this.z0[k], d = Math.hypot(dx, dz) + 1e-6;
      if (best >= r.n) { const o = r.offs[best - r.n]; if (rand(r.seed, T, k, 52) < .4) o.harm(K.offArrow * this.pw[k] * o.bf.def * (wet ? K.wetShot : 1), 3); }
      else {
        const tj = r.type[best], E = r.sqs[r.sq[best]], look = -(dx * r.fx[best] + dz * r.fz[best]) / d;
        let bl = look > .2 ? U.ablock[tj] * (E.order === 'hold' ? 1.12 : E.order === 'charge' ? .8 : 1) : U.ablock[tj] * .25;
        if (E.engF > .1) bl *= 1 - K.busy * Math.min(1, E.engF * 2);                              // 앞의 적과 맞붙어 싸우는 사람은 하늘로 방패를 들 겨를이 없다
        if (!wet && rand(r.seed, T, k, 53) < bl) { E.fear += .05; continue; }                   // 물속에서는 방패를 들지 못한다
        const dm = K.arrow * r.dense * this.pw[k] * r.paceK / r.pace0 * r.adv(TYPE.BOW, 0, tj, r.mount[best]) * E.def * (wet ? K.wetShot : 1) * (led(r, E) ? K.led[0] + (K.led[1] - K.led[0]) * r.few * r.few : 1) * (.6 + .8 * rand(r.seed, T, k, 54)); r.hurt(best, rand(r.seed, T, k, 65) < dm * r.soft(best) * K.vitalA ? 999 : dm, 4);   // 셋에 하나쯤은 급소를 맞아 한 대에 쓰러진다
        r.fA[best] += dx / d; r.fB[best] += dz / d; E.fear += .1;
        if (rand(r.seed, T, k, 55) < (r.ride[best] ? .3 : .6)) { r.stag[best] = 9; r.kx[best] += dx / d * 1.8; r.kz[best] += dz / d * 1.8; }   // 맞은 사람은 눈에 띄게 비틀거린다
      }
      hits ||= new Map(); const c = Math.round(X / 14) * 100 + Math.round(Z / 14), h = hits.get(c); if (h) { h[0]++; h[1] += X; h[2] += Z; } else hits.set(c, [1, X, Z]);
    }
    if (hits) for (const [m, sx, sz] of hits.values()) r.ev.push({ t: 'arrowhit', x: sx / m, z: sz / m, n: m });
  }
  // 성벽 위의 궁수: 해자 앞으로 다가온 공격군부터 쏜다
  wall() {
    const r = this.r, T = r.tick, g = r.ground; if (T < this.wallT) return; this.wallT = T + Math.round(30 * K.wallEvery);
    const atk = 1 - g.def, L = []; for (let i = 0; i < r.n; i++) if (r.team[i] === atk && r.st[i] < ST.AIR && r.x[i] * g.ds > GEO.wall - K.range * K.wallFar) L.push(i); if (!L.length) return;
    // 성벽을 잘 고친 성일수록 화살이 많다(zone.wall 0~100, 60이 보통). 성문이 한 번 부서진 뒤에는 절반. thin은 예상을 셀 때 병사를 줄인 비율
    const w = K.wallN * (.4 + .01 * (r.zone.wall ?? 60)) * (r.zone.broken ? .5 : 1) * (r.zone.thin ?? 1), N = Math.floor(w + rand(r.seed, T, 99, 87)); if (!N) return;
    let m = 0; for (let q = 0; q < N; q++) {
      const i = L[Math.floor(rand(r.seed, T, q, 56) * L.length)], z0 = (rand(r.seed, T, q, 57) * 2 - 1) * (D / 2 - 8); m++;
      this.add(g.ds * (GEO.wall + 1.4), z0, 9, r.x[i] + r.vx[i] * flyT(Math.abs(r.x[i] - g.ds * GEO.wall)) * .9 + gauss(r.seed, T, q, 58) * 1.9, r.z[i] + gauss(r.seed, T, q, 59) * 1.9, g.def, K.wallP, 1, Math.floor(rand(r.seed, T, q, 60) * 12));
    }
    r.ev.push({ t: 'volley', team: g.def, squad: -1, n: m, x: g.ds * GEO.wall, z: 0 });
  }
}

// 막아 주는 몫(0~1): 앞에 선 우리 칼방패병과 창병이 이 대의 폭을 얼마나 가리나. 가려진 궁병은 침착하게 쏜다: 뒤엉킨 적에게도 자주, 적이 가까워도 서두르지 않고, 조금 더 세게
function cover(r, S) {
  let c = 0; for (const M of r.squads[S.team]) { if (M === S || M.n <= 0 || M.type === TYPE.BOW) continue; const a = (M.cx - S.cx) * S.dir; if (a > 2 && a < K.cover[2]) c += Math.max(0, Math.min(S.z1, M.z1 + 1) - Math.max(S.z0, M.z0 - 1)); } if (!c) return 0; let m = 0, w = 0; for (const M of r.squads[S.team]) if (M.n > 0) { if (M.type === TYPE.BOW) w += M.n; else m += M.n; } return Math.min(1, c / Math.max(4, S.z1 - S.z0)) * Math.min(1, m / Math.max(1, w * K.cover[3]));
}
// 궁병 대의 판단: 어디를 언제 쏠까
export function aimBows(r, S) {
  const T = r.tick; S.shooting = false; const back = S.order === 'retreat'; if (S.type !== TYPE.BOW || r.over || S.order === 'charge' || S.engF > .12 || T < 20 || (back && S.gap < 7)) return;   // 붙어 싸우는 대는 활을 쏘지 못한다. 물러날 때는 코앞까지 쫓기지 않는 동안 뒷걸음치며 쏜다
  const e = 1 - S.team, g = r.ground, base = K.range * (walled(r, S) ? K.wallR : 1), far = x => base * aid(g.lift(S.cx, x), K.liftR), all = r.squads[e]; S.reachN = base; let best = null, bs = 1e9; const run = shootRun(r, S, base), hunter = run ? null : r.rings.chaser(S, base);
  if (run) best = mark(run); else if (hunter) best = hunter;                       // 크게 다친 제 장수를 쫓는 적장부터 쏜다
  else if (r.bare[e]) { if (S.tgt && Math.hypot(S.tgt.cx - S.cx, S.tgt.cz - S.cz) < base) best = S.tgt; }          // 적병이 모두 쓰러졌으면 적장을 쏜다
  else for (const Q of all) { if (Q.n <= 0) continue; const dx = Q.cx - S.cx, dz = Q.cz - S.cz, d = Math.hypot(dx, dz), R = far(Q.cx); if (d > R) continue; let s = d * K.aimD + (Q === S.aimS ? -6.8 : 0) - Q.n * K.aimN; if (Q.engF > .3) s += 15; for (const M of r.squads[S.team]) if (M !== S && M.aimS === Q && M.shooting) s += K.spread; if (s < bs) { bs = s; best = Q; S.reachN = R; } }
  S.aimS = best; if (!best) return; S.shooting = true;
  if (T < S.volley + S.volGap) return;
  const d = Math.sqrt((best.cx - S.cx) ** 2 + (best.cz - S.cz) ** 2), fly = flyT(d);
  // 우리 편과 뒤엉킨 적에게는 드문드문, 그 뒷줄을 보고 쏜다
  const mix = best.engF > .3, deep = mix ? 4.2 : 0, cv = cover(r, S); S.calmP = 1 + K.cover[1] * cv;
  S.volley = T + 1; S.volGap = Math.round(30 * K.volley * (back ? 1.25 : 1) * (mix ? 1.9 - K.cover[0] * cv : 1) * (S.gap < 20 || S.near ? 1 + (K.fluster - 1) * (1 - cv) : 1) * (.92 + .16 * rand(r.seed, T, S.id, 61)));
  S.aimX = best.cx + (best.vf * fly * .93 - deep) * best.ux + gauss(r.seed, T, S.id, 62) * 1.9; S.aimZ = best.cz - deep * best.uz + gauss(r.seed, T, S.id, 63) * 1.9; S.aimQ = Math.min(1, Math.max(.35, (best.x1 - best.x0) / 15)); S.volN = 0;
}
export function loose(r, i, S) {
  const T = r.tick, x0 = r.x[i], z0 = r.z[i], d = Math.hypot(S.aimX - x0, S.aimZ - z0);
  let lz = (z0 - S.cz) * .8, lx = (x0 - S.cx) * .75, sg = 1.27 + d * K.scat, ax = S.aimX, az = S.aimZ; const Q = S.aimS;
  if (r.few && Q && !Q.mk && rand(r.seed, T, i, 158) < K.pick * Math.min(1, r.few * 1.5)) { const L = Q.files[Math.floor(rand(r.seed, T, i, 159) * Q.F)], j = L?.length ? L[Math.floor(rand(r.seed, T, i, 160) * L.length)] : -1, f = flyT(d); if (j >= 0 && r.hp[j] > 0) { ax = r.x[j] + r.vx[j] * f; az = r.z[j] + r.vz[j] * f; lx = lz = 0; sg = K.pickS; } }   // 적은 궁병은 한 사람 한 사람을 겨눈다
  // 80m보다 멀리 날아간 화살은 점점 힘이 빠진다. 높은 데서 쏘면 세고 낮은 데서 쏘면 약하다
  r.arrows.add(x0 + r.fx[i] * .7, z0 + r.fz[i] * .7, 1.8, ax + lx + gauss(r.seed, T, i, 64) * sg, az + lz + gauss(r.seed, T, i, 65) * sg, S.team, S.atk * S.calmP * Math.max(.55, Math.min(1, 1 - (d - K.full) * K.fade)) * S.q.bow * aid(r.ground.lift(x0, S.aimX), K.liftP) * (walled(r, S) ? K.wallK : 1));
}
