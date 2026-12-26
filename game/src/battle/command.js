// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 사람이 맡은 장수. r.command(team, cmd, k)로 받은 명령을 기억했다가, 매 tick 어디로 갈지와 누구를 칠지 정한다(롤의 조작).
// 여기서는 정하기만 한다. 달리고 베고 쏘는 일은 officers.js가 한다. 길 찾기(steer)는 스스로 싸우는 장수도 함께 쓴다.
//
// cmd   null 또는 {t:'auto'} 스스로 싸운다 · {t:'move', x, z} 그 자리로 달려간다 · {t:'attack', o: 적장의 k} · {t:'attack', s: 적 부대의 id} 쫓아가 친다
//       {t:'amove', x, z} 가다가 만나는 적을 친다 · {t:'stop'} 서서 닿는 적만 친다 · {t:'dash', x, z} 돌진(하던 명령은 이어진다)
//       {t:'skill', slot, o: 적장의 k} 적장 노리기 무장기가 닿는 데까지 달려가서 쓴다(r.cast가 스스로 적는다)
// 다 하면 o.cmd가 {t:'idle', x, z}로 바뀐다: 그 자리에서 IDLE m 안만 움직이며 닿는 적을 친다
// head가 참이면 앞을 내다보는 컴퓨터가 모는 것이다(o.led). 움직임은 똑같지만 사람이 몰 때의 덤(OFF.hand, OFF.hone)이 없다. o.ledT를 적어 두면 다 한 뒤에도 그때까지 그 자리를 지키고, 적지 않았으면 다 하자마자 스스로 싸운다
import { K } from './const.js';
import { GW, colOf, rowOf } from './grid.js';
import { UP } from './soldiers.js';
import { dashTo } from './officers.js';
import { FL, pursueBy } from './flight.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const IDLE = 4, SEE = 4;                  // 할 일을 마친 장수가 움직이는 폭(m), 공격하며 갈 때 닿는 거리보다 더 멀리 알아보는 폭(m)
const BODY = 1.2, DONE = .3, HOLD = 10;          // 땅에 부딪히는 몸 반지름(m), 이만큼(m) 남으면 다 온 것이다, 누른 순간 몸을 못 가누면 이만큼(tick) 기다렸다가 돌진한다
const POS = new Set(['move', 'amove', 'dash']);

// ── 명령 받기 ──
export function command(r, o, c, head = false) {
  if (!o || o.out || o.absent || r.over) return false;
  const t = c?.t ?? 'auto', at = POS.has(t); if (t === 'auto') { free(o); return true; }
  if (at && !(Number.isFinite(c.x) && Number.isFinite(c.z))) return false;
  if (o.flight >= 0) {                                                            // 달아나는 중에는 옆이나 제 진영 쪽으로만 몰 수 있다. 돌아서서 싸우려면 버티기, 전진, 돌격을 고른다(flight.js)
    if (t !== 'move' && t !== 'dash') return false; const dx = c.x - o.x, dz = c.z - o.z; if (dx * o.dir > .3 * Math.hypot(dx, dz)) return false;
  }
  if (t === 'dash') {
    const late = Math.max(o.dashCd, o.stun, o.riding) - r.tick; if (o.castT >= 0 || late > (head && !o.cmd ? 0 : HOLD)) return false; if (head && late <= 0) return leap(r, o, c.x, c.z); if (head) { o.jump = { x: c.x, z: c.z, T: r.tick + HOLD }; return true; }
    o.driven = true; if (!o.cmd || o.cmd.t === 'skill') o.cmd = { t: 'idle', x: o.x, z: o.z }; if (late > 0) o.jump = { x: c.x, z: c.z, T: r.tick + HOLD }; else leap(r, o, c.x, c.z); return true;
  }
  if (t === 'attack') {
    if (c.o !== undefined) { const q = r.off[1 - o.team][c.o]; if (!q || q.out || q.absent || r.tick < q.hideT) return false; if (o.cmd?.t === t && o.cmd.o === c.o) return true; o.cmd = { t, o: c.o }; }
    else { const S = r.squads[1 - o.team].find(q => q.id === c.s); if (!S || S.n <= 0) return false; if (o.cmd?.t === t && o.cmd.s === c.s) return true; o.cmd = { t, s: c.s }; }
  } else if (at) { const p = spot(r.ground, c.x, c.z); o.cmd = { t, x: p.x, z: p.z }; }
  else if (t === 'stop') o.cmd = { t };
  else return false;
  o.driven = !head; o.led = !!head; o.still = 0; o.best = 1e9; return true;
}
// 다시 스스로 싸운다
export function free(o) { o.cmd = null; o.driven = o.led = false; o.ledT = 0; o.aimAt = null; o.jump = null; o.mvg = false; }
const rest = (o, x = o.x, z = o.z) => { if (o.led && !o.ledT) free(o); else o.cmd = { t: 'idle', x, z }; };
const leap = (r, o, x, z) => dashTo(r, o, x - o.x, z - o.z);
// 멀리 있는 적장을 노렸다: 닿는 데까지 달려가서 쓴다. 스스로 싸우던 장수(driven이 아님)는 쓰고 나서 다시 스스로 싸우고, SEEK(tick) 안에 못 따라붙으면 그만둔다(self 스스로 노린 것은 더 일찍)
const SEEK = [480, 90];
export function chase(r, o, slot, q, self = false) { o.cmd = { t: 'skill', slot, o: q.k, T: r.tick, end: r.tick + SEEK[self ? 1 : 0] }; o.still = 0; o.best = 1e9; return true; }
const done = o => { if (o.driven) rest(o); else free(o); };
// 서 있을 수 있는 가장 가까운 자리
export function spot(g, x, z) {
  const p = BODY + .1; x = clamp(x, g.xmin + .3, g.xmax - .3); z = clamp(z, -g.zmax + .3, g.zmax - .3);
  if (g.river && Math.abs(x) < g.river + .2) { const s = z < 0 ? -1 : 1, q = z * s, B = g.bridge; if (q < B && q > B - p) z = s * (B - p); else if (q >= B && q < B + p) z = s * (B + p); }      // 난간에 걸친 자리는 다리 위나 물속으로 옮긴다
  for (let n = 0; n < 3; n++) for (const t of g.trees) { const dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz), m = t.r + p; if (d < m) { const k = d > .01 ? m / d : 0; x = k ? t.x + dx * k : t.x - m; z = k ? t.z + dz * k : t.z; } }
  return { x: clamp(x, g.xmin + .3, g.xmax - .3), z: clamp(z, -g.zmax + .3, g.zmax - .3) };
}

// ── 매 tick: 어디로(o.wx, o.wz, 남은 거리 o.left), 누구를(o.aimAt) ──
export function follow(r, o) {
  const T = r.tick, c = o.cmd; o.aimAt = null; o.left = 0; o.wx = o.x; o.wz = o.z; o.shun = null;
  if (o.jump) { if (T > o.jump.T || r.over) o.jump = null; else if (leap(r, o, o.jump.x, o.jump.z)) o.jump = null; }
  if (T - o.dashT < 18 || T < o.riding) { if (c.t === 'idle') { c.x = o.x; c.z = o.z; } return; }                                   // 돌진한 자리가 새 자리다
  switch (c.t) {
    case 'move': if (reach(r, o, c.x, c.z)) rest(o, c.x, c.z); return;
    case 'attack': {
      if (c.o !== undefined) { const q = r.off[1 - o.team][c.o]; if (q.out || T < q.hideT) { rest(o); return; } close(r, o, aimO(o, q)); return; }          // 숨은 적장은 놓친다
      const S = r.squads[1 - o.team].find(q => q.id === c.s); if (S.n <= 0) { rest(o); return; }
      const j = inSquad(r, o, S); if (j < 0) { rest(o); return; } close(r, o, aimI(o, j)); return;
    }
    case 'amove': { const q = pick(r, o, o.x, o.z, o.range + SEE); if (q) close(r, o, q); else if (reach(r, o, c.x, c.z)) rest(o, c.x, c.z); return; }
    case 'stop': o.aimAt = pick(r, o, o.x, o.z, o.range); return;
    case 'skill': {
      const q = r.off[1 - o.team][c.o], h = o.sk[c.slot]?.shape; if (!q || q.out || T < q.hideT || h?.k !== 'foe' || !o.owns(c.slot) || o.fill[c.slot] < 1 || o.mp < o.costs[c.slot] || (!o.driven && T > (c.end ?? c.T + SEEK[0]))) { done(o); return; }
      const d = Math.hypot(q.x - o.x, q.z - o.z); if (r.magic.near(o, h, q, .3) && r.magic.start(o, c.slot, q.x, q.z, !o.driven)) { done(o); return; }
      const v = Math.min(.5, d / 50); steer(r, o, q.x + q.vx * v, q.z + q.vz * v); o.left += 9; return;
    }
    default: {                                                                                                       // idle: 제자리에서 IDLE m 안. 가까운 적장이 달아나면 쫓는다
      const q0 = o.hp > o.hpMax * FL.keep && r.off[1 - o.team].find(q => !q.out && T >= q.hideT && q.flight >= 0 && Math.hypot(q.x - o.x, q.z - o.z) < FL.idle); if (q0) { o.cmd = { t: 'attack', o: q0.k }; close(r, o, aimO(o, q0)); return; }
      if (Math.hypot(o.x - c.x, o.z - c.z) > IDLE + .5) { reach(r, o, c.x, c.z); return; }
      const q = o.bow ? pick(r, o, o.x, o.z, o.range) : pick(r, o, c.x, c.z, IDLE + o.range - .6); if (q) close(r, o, q, c);
    }
  }
}

const aimO = (o, q) => { const a = o.aimOf; a.o = q.k; return a; }, aimI = (o, j) => { const a = o.aimMan; a.i = j; return a; };
// 겨눈 상대에게 다가가 닿으면 멈춰 선다. pen: 이 자리에서 IDLE m을 넘지 않는다
function close(r, o, a, pen = null) {
  o.aimAt = a; const q = a.o !== undefined ? r.off[1 - o.team][a.o] : null, x = q ? q.x : r.x[a.i], z = q ? q.z : r.z[a.i], R = q && !o.bow ? K.duelR : o.range, dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz) + 1e-6; if (q && q.flight >= 0) { pursueBy(r, o, q); return; }
  // 한번 다가서기 시작하면 넉넉히 닿는 데까지 간다. 칼은 병사들 앞에 바짝 붙어야 한 칼에 여럿이 닿는다
  const inn = o.bow ? R * .95 : q ? R * .78 : 2.7, out = o.bow ? R * .97 : q ? R * .96 : 3.9; if (d <= (o.gait ? inn : out)) { o.gait = 0; return; } o.gait = 1;
  const s = inn - .3, v = q && d < 50 ? Math.min(.35, d / 60) : 0; let gx = x - dx / d * s + (q ? q.vx * v : 0), gz = z - dz / d * s + (q ? q.vz * v : 0);   // 달아나는 적장은 조금 앞을 보고 쫓는다
  if (pen) { const m = Math.hypot(gx - pen.x, gz - pen.z); if (m > IDLE) { gx = pen.x + (gx - pen.x) / m * IDLE; gz = pen.z + (gz - pen.z) / m * IDLE; if (Math.hypot(gx - o.x, gz - o.z) < .4) return; } }
  steer(r, o, gx, gz); if (q) o.left += 9;
}
// 그 자리로 간다. 다 왔으면 true. 사람들에게 막혀 더 가까워지지 못해도 다 온 것으로 친다
function reach(r, o, x, z) {
  const d = Math.hypot(x - o.x, z - o.z); if (d < DONE) return true;
  if (r.tick < o.stun || o.castT >= 0 || r.tick < o.riding) return false;
  if (d < o.best - .2) { o.best = d; o.still = 0; } else if ((o.still += Math.hypot(o.vx, o.vz) < 2.5 || Math.hypot(o.x - o.px, o.z - o.pz) < .05 ? 1 : .15) > (d < 4 ? 14 : 45)) return true;
  steer(r, o, x, z); return false;
}

// ── 상대 고르기 ──
// (x, z) 둘레 R 안에서 장수에게 가장 가까운 적. 적장은 조금 먼저, 치던 상대는 그대로
export function pick(r, o, x, z, R) {
  const e = 1 - o.team, { start, item } = r.grid[e], c0 = colOf(x - R), c1 = colOf(x + R), R2 = R * R, was = o.lastI; let best = -1, bs = 1e9;
  for (let gz = rowOf(z - R), g1 = rowOf(z + R); gz <= g1; gz++) for (let p = start[gz * GW + c0], q = start[gz * GW + c1 + 1]; p < q; p++) {
    const j = item[p], ax = r.x[j] - x, az = r.z[j] - z; if (ax * ax + az * az > R2) continue; const dx = r.x[j] - o.x, dz = r.z[j] - o.z;
    let s = Math.sqrt(dx * dx + dz * dz); if (j >= r.n) s -= K.keen[o.bow ? 1 : 0]; else if (j === was) s -= 1.4; else if (r.sqs[r.sq[j]].exit) s += 3; if (s < bs || (s === bs && j < best)) { bs = s; best = j; }
  }
  o.lastI = best; return best < 0 ? null : best >= r.n ? aimO(o, r.offs[best - r.n]) : aimI(o, best);
}
// 그 대에서 가장 가까운 병사. 쓰러진 사람만 남았으면 -1
function inSquad(r, o, S) {
  let best = -1, bs = 1e9; const was = o.lastI;
  for (const L of S.files) for (const j of L) { if (!UP[r.st[j]] || r.hp[j] <= 0) continue; const s = Math.hypot(r.x[j] - o.x, r.z[j] - o.z) - (j === was ? 1.4 : 0); if (s < bs || (s === bs && j < best)) { bs = s; best = j; } }
  if (best < 0) for (const L of S.files) for (const j of L) if (r.hp[j] > 0) { const s = Math.hypot(r.x[j] - o.x, r.z[j] - o.z); if (s < bs) { bs = s; best = j; } }        // 모두 넘어져 있으면 일어나기를 기다린다
  if (best >= 0 && S.exit && bs > 40) best = -1;                                                                    // 전장을 나가는 대는 멀리까지 쫓지 않는다
  o.lastI = best; return best;
}

// ── 길 ──
// 지금 향할 곳을 o.wx, o.wz에, 남은 거리를 o.left에 적는다. 강은 다리로 가는 길과 걸어서 건너는 길 가운데 빠른 쪽을 고르고, 나무와 (스스로 싸울 때) 피하는 적장은 가까운 쪽으로 비켜 돌아간다
export const FOE = { x: 0, z: 0, r: 0 };     // 비켜 돌 적장의 자리. 장수가 이것을 가리켜 두므로(dodgeK) 판을 베낄 때 함께 쓴다(ahead.js)
export function steer(r, o, x, z) {
  const g = r.ground, end = r.magic?.bars.list.length ? r.magic.bars.round(o.team, o.x, o.z, x, z) : null, x9 = x, z9 = z; if (end) { x = end.x; z = end.z; }                 // 적이 세운 벽은 가까운 끝으로 돌아간다
  const p = river(g, o, x, z); let wx = p ? p.x : x, wz = p ? p.z : z; const dx = wx - o.x, dz = wz - o.z, d = Math.hypot(dx, dz) + 1e-6;
  o.left = (p ? d + Math.hypot(x - wx, z - wz) : d) + (end ? Math.hypot(x9 - x, z9 - z) : 0);
  if (d > .3 && (g.trees.length || o.shun)) {
    const ux = dx / d, uz = dz / d; let near = null, na = 1e9, nl = 0;
    const look = (t, m, far) => {                                                                                     // 그 자리까지의 길이 t의 둘레 m 안을 지나나
      const ax = t.x - o.x, az = t.z - o.z, a = ax * ux + az * uz; if (a <= .05 || a > far || a > na) return; const q = Math.min(a, d), l = ax * -uz + az * ux; if (Math.hypot(ax - ux * q, az - uz * q) < m) { near = t; na = a; nl = l; }
    };
    if (o.shun) { FOE.x = o.shun.x; FOE.z = o.shun.z; FOE.r = 9.6; look(FOE, 11, 40); }
    for (const t of g.trees) look(t, t.r + BODY + .05, 15);
    if (near) {                                                                                                     // 한번 고른 쪽으로 끝까지 비켜 간다
      const m = near.r + BODY + .5, zm = g.zmax - 1; let s = o.dodgeK === near && r.tick - o.dodgeT < 20 ? o.dodgeS : nl > 0 ? -1 : 1;
      if (near === FOE && Math.abs(near.z - uz * near.r * 0 + ux * s * m) > zm) s = -s;                                 // 전장 끝에 막히는 쪽으로는 돌지 않는다
      o.dodgeK = near; o.dodgeT = r.tick; o.dodgeS = s; const cx = near.x - o.x, cz = near.z - o.z, c = Math.hypot(cx, cz) + 1e-6;
      if (c <= m) { const out = (m - c) * .8; wx = o.x - cz / c * s * 4 - cx / c * out; wz = o.z + cx / c * s * 4 - cz / c * out; }   // 이미 붙어 있으면 둘레를 따라 돈다
      else { const b = Math.atan2(cz, cx) + Math.asin(m / c) * s, L = Math.sqrt(c * c - m * m); wx = o.x + Math.cos(b) * L; wz = o.z + Math.sin(b) * L; }
    }
  }
  o.wx = wx; o.wz = wz;
}
// 강이 있는 땅. 마른 땅 0, 다리 위 1, 물속 2. 다리와 물 사이는 난간이라 바로 넘지 못한다
const zone = (g, x, z) => (Math.abs(x) >= g.river ? 0 : Math.abs(z) <= g.bridge ? 1 : 2);
// 곧장 가는 데 드는 값(마른 땅의 m로 셈한다). 난간을 넘어야 하면 아주 크다
const SLOW = 1 / .45;
function straight(g, x0, z0, x1, z1) {
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.ceil(L)); let was = zone(g, x0, z0), v = 0;
  for (let i = 1; i <= n; i++) { const q = zone(g, x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n); if (was + q === 3) return 1e9; v += L / n * (q === 2 ? SLOW : 1); was = q; } return v;
}
const V = { x: 0, z: 0 }, via = (x, z) => { V.x = x; V.z = z; return V; };
// 강을 건널 때 먼저 들를 곳. 곧장 가면 되면 null. 물을 걸어서 건너는 길과 다리로 돌아가는 길 가운데 빠른 쪽이다
function river(g, o, x, z) {
  const R = g.river; if (!R || (o.x <= -R && x <= -R) || (o.x >= R && x >= R)) return null;
  const B = g.bridge - BODY - .4, M = R + 1.4, a = zone(g, o.x, o.z), direct = straight(g, o.x, o.z, x, z), cut = X => clamp(o.z + (z - o.z) * clamp((X - o.x) / (x - o.x || 1e-6), 0, 1), -B, B);
  if (a === 2) {                                                                                                     // 물속: 갈 수 있으면 곧장, 다리에 막히면 가까운 물가로 나간다
    if (direct < 1e8) return null; const s = Math.abs(x) >= R ? Math.sign(x) : Math.sign(o.x) || 1, h = Math.sign(o.z) || 1; return via(s * M, h * Math.max(g.bridge + 1, Math.min(Math.abs(o.z), g.bridge + 4)));
  }
  if (a === 1 || (Math.abs(o.z) <= B && Math.abs(o.x) < M + .6)) {                                                    // 다리 위나 어귀: 가려는 쪽 어귀까지 나간다
    if (zone(g, x, z) === 1) return null; let best = 1e9, s = 1; for (const q of [-1, 1]) { const zz = cut(q * M), v = Math.hypot(q * M - o.x, zz - o.z) + straight(g, q * M, zz, x, z); if (v < best) { best = v; s = q; } }
    if ((a === 0 && direct <= best) || Math.abs(s * M - o.x) < .3) return null; return via(s * M, cut(s * M));
  }
  const s = Math.sign(o.x), z1 = cut(s * M), z2 = cut(-s * M), over = Math.hypot(s * M - o.x, z1 - o.z) + (zone(g, x, z) === 1 ? Math.hypot(x - s * M, z - z1) : Math.hypot(2 * M, z2 - z1) + straight(g, -s * M, z2, x, z));
  return direct <= over ? null : via(s * M, z1);
}
