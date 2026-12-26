// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 전장 읽기: 지휘 판단(ai.js)이 싸게 쓸 수 있는 도구. 여기서는 아무것도 바꾸지 않는다.
import { SLOT, artOf } from '../data/skills.js';
import { TYPE, W, D } from './const.js';
import { areaOf, lastOf, RUN } from './area.js';
import { LANES, LANE, laneOf } from './squads.js';
import { UP } from './soldiers.js';
import { WIND } from './cast.js';
import { MOVE, FLIES } from './moves.js';
import { witOf } from './officers.js';

export const SCELL = 4, SW = W / SCELL, SH = D / SCELL;               // 밀도 지도 한 칸(m), 가로 칸, 세로 칸
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const cellOf = (x, z) => clamp(Math.floor((z + D / 2) / SCELL), 0, SH - 1) * SW + clamp(Math.floor((x + W / 2) / SCELL), 0, SW - 1);

const ROUND = new Set(['ring', 'spin', 'arc', 'barrage', 'taunt', 'decoy', 'orbit', 'quake', 'star', 'dance', 'ward', 'combo', 'gust']), AIMED = new Set(['arc', 'barrage', 'combo', 'gust']), SPOTS = new Set(['rain', 'field', 'leap', 'charm', 'blink', 'device', 'bounce', 'wall', 'lob', 'flood', 'slit', 'belt', 'stars', 'flit', 'converge']);      // 앞으로 뻗는 것, 제 둘레, 겨눈 곳
// 병사를 쓰러뜨리려고 쓰는 무장기인가. 돌기둥으로 가두거나 불의 벽을 세우는 것은 쓰러뜨리기도 하지만 쓸 때를 따로 본다(utility)
export const strikes = s => s.kills > 0 && !s.cage && s.shape.k !== 'wall';
// 한 번 펼쳐지는 동안 새로 들어서거나 다시 겨눠서 처음 선 사람보다 더 쓰러지는 몫(잰 값)
const MORE = { orbit: 2.6, combo: 1.35, spin: 1.7, field: 1.3, barrage: 1.3, flit: 1.15, stars: 1.15, bounce: 1.4, device: .85, beasts: 1.5, zig: h => 1 + (h.n - 1) * .35, salvo: h => 1 + (h.n - 1) * .6 };
// 아까운 때(scant): 병사를 쓰러뜨리는 무장기를 여느 때보다 훨씬 적은 사람에게 쓰려고 한다. 다가가거나 조금 기다리면 훨씬 많이 들어온다
// 적병이 many명 넘게 남았으면 적어도 least명은 안에 서 있어야 하고, 쓰러질 사람이 여느 때(kills × crowd)의 share는 되어야 한다(자리마다). 모자라면 몇 걸음 나서서 채운다(step). 기력을 아껴야 할 때는 그 몫이 save까지 더 커진다
export const SCANT = { many: 25, least: 3, share: [.8, .8, .8, .6], save: .6 };
const BODY = new Set(['dash', 'lunge', 'push', 'zig']);               // 몸으로 내달리는 것: 목책이나 돌기둥에 막히면 거기서 멎는다
// 쓰러뜨리지 않고 둘레의 적병에게 거는 것: 이만큼 들면 아깝지 않다(적이 적게 남았으면 그 share만큼)
export const RIPE = { least: .25, part: .3, gap: 12 };
// R은 한 전쟁에 한 번뿐이라 가장 많이 덮을 자리까지 나가서 쓴다: 다 차기 조금 앞서(soon)부터 far m까지 나선다. 제 둘레를 치는 Q도 적 한가운데여야 값을 하므로 같은 법을 쓴다
// least 눈높이의 이만큼은 들어야 나선다, more 지금 선 자리보다 이만큼은 많아야 옮긴다, walk 1m 갈 때마다 깎는 사람 수. 멀리 놓는 것(SPOTS)은 closer가 따로 다룬다
const ULT = { far: [30, 0, 0, 42], soon: .82, least: .7, more: 1.15, walk: .35 }, round = k => ROUND.has(k) && !AIMED.has(k), around = (i, k) => ULT.far[i] > 0 && (round(k) || (i === 3 && !SPOTS.has(k) && k !== 'link'));
const wideOf = h => Math.max(4, h.k === 'stars' ? h.R * .7 : h.r ?? h.jump ?? h.R ?? 8);                  // 멀리 놓는 것이 한 번에 덮는 반지름
// 쓰러지기 전에 R을 쓴다: 체력이 hp[0]보다 낮아지면서 hp[1]에서 가장 급하고, 그때 눈높이를 ease만큼 낮춘다. near 적장이 이만큼(m) 안에 있으면 쫓기는 것이다
export const LAST = { hp: [.8, .4], ease: .65, near: 18 };
const LURE = { taunt: 13, decoy: 11, ward: 11, ring: 12, field: 14, arc: 14, share: .3, tie: 1.6, least: 12 }, crowdOf = (r, e, k) => Math.min(LURE[k] ?? 14, Math.max(4, r.men(e) * LURE.share)) * (r.thin > .99 ? 1 : Math.max(.5, r.thin));
const c9 = (at, hot) => (at === 'behind' ? hot > .2 ? 1.05 : .6 : hot > 0 ? 1.05 : .8);                      // 불러낸 병사는 두 줄이 맞붙은 뒤가 좋다

// 스스로 싸우는 장수가 적장에게 쓰는 무장기. walk 맞붙어 쓰는 것은 이만큼(m) 더 다가가서라도 쓴다(솜씨마다), men 사이의 폭 wide*2m 안에 적병이 이보다 많으면 길이 막힌 것이다(사람도 같다)
export const NEAR = { walk: [4, 7, 10], men: 0, wide: 1.3 };
export class Sense {
  constructor(r) { this.r = r; this.map = [0, 1].map(() => new Float32Array(SW * SH)); this.sum = [0, 1].map(() => new Float32Array((SW + 1) * (SH + 1))); this.mapT = [-99, -99]; this.doomed = new Int32Array(r.n); this.doomK = 0; this.doomT = [-1, -1, -1, -1]; this.lost = [0, 0, 0, 0]; this.foe = this.hitN = 0; }

  // 4m 칸마다 그 편 병사 수(달아나는 대는 뺀다). 같은 tick에 만든 지도만 다시 쓴다(묵은 지도를 쓰면 누가 언제 엿보았느냐에 따라 싸움이 달라진다)
  density(team) {
    const { r } = this, m = this.map[team]; if (this.mapT[team] === r.tick) return m;
    this.mapT[team] = r.tick; m.fill(0);
    for (let i = 0; i < r.n; i++) if (r.team[i] === team && UP[r.st[i]]) m[cellOf(r.x[i], r.z[i])]++;
    const s = this.sum[team]; for (let z = 0; z < SH; z++) { let row = 0; for (let x = 0; x < SW; x++) { row += m[z * SW + x]; s[(z + 1) * (SW + 1) + x + 1] = s[z * (SW + 1) + x + 1] + row; } }
    return m;
  }
  // (x, z) 둘레 R 안의 그 편 병사 수(둘레 R과 넓이가 같은 네모로 어림한다)
  count(team, x, z, R) {
    this.density(team); const s = this.sum[team], h = R * .886, x0 = clamp(Math.round((x - h + W / 2) / SCELL), 0, SW), x1 = clamp(Math.round((x + h + W / 2) / SCELL), 0, SW), z0 = clamp(Math.round((z - h + D / 2) / SCELL), 0, SH), z1 = clamp(Math.round((z + h + D / 2) / SCELL), 0, SH), w = SW + 1;
    return s[z1 * w + x1] - s[z0 * w + x1] - s[z1 * w + x0] + s[z0 * w + x0];
  }
  // 그 자리를 가운데로 한 12m 네모 안의 병사 수
  around9(team, x, z) { const m = this.map[team], c = clamp(Math.floor((x + W / 2) / SCELL), 1, SW - 2), q = clamp(Math.floor((z + D / 2) / SCELL), 1, SH - 2); let n = 0; for (let a = -1; a <= 1; a++) { const k = (q + a) * SW + c; n += m[k - 1] + m[k] + m[k + 1]; } return n; }
  // 그 편이 가장 빽빽하게 모인 곳. from과 range를 주면 그 거리 안에서만 찾는다
  densest(team, R = 13.6, from = null, range = 999) {
    let n = -1, bx = 0, bz = 0; this.density(team);
    for (let z = 2 - D / 2; z < D / 2; z += SCELL) for (let x = 2 - W / 2; x < W / 2; x += SCELL) { if (from && (x - from.x) ** 2 + (z - from.z) ** 2 > range * range) continue; const c = this.count(team, x, z, R); if (c > n) { n = c; bx = x; bz = z; } }
    return { x: bx, z: bz, n };
  }

  // --- 무장기 ---
  // 장수 o가 (x, z)에서 무장기(자리 번호나 이름)를 (ax, az)로 쓰면 몇 명이 쓰러질까: 그 땅 안에 지금 선 적병을 하나하나 센다(짝이 이미 쓴 무장기에 쓰러질 사람은 뺀다). foe는 적장이 맞는 정도(0~1), hitN은 범위에 든 병사 수
  expect(o, id, ax, az, x = o.x, z = o.z) {
    const { r } = this, i = typeof id === 'number' ? id : o.skills.indexOf(id), s = o.sk[i] || artOf(id), h = s?.shape, k = h?.k, M = r.magic; this.foe = this.hitN = 0; if (!s || k === 'aid' || k === 'self' || k === 'call' || k === 'zone') return 0;
    if (k === 'foe') { const q = M.prey(o, ax, az); this.foe = q && Math.hypot(q.x - x, q.z - z) <= h.range && (h.by === 'hunt' || this.clear(o, q)) ? 1 : 0; return 0; }
    const e = 1 - o.team, G = r.grid[e], A = areaOf(h, x, z, ax, az, o.dir), R2 = A.R * A.R, gone = this.doom(o), D = this.doomed, by = { team: o.team, s }, W = BODY.has(k) && M.bars.list.length ? this.free(o, h, x, z, ax, az) : null; let m = 0, n = 0;
    for (let p = 0; p < G.m; p++) { const j = G.ids[p]; if (j >= r.n || (gone && D[j] === gone)) continue; const X = r.x[j], Z = r.z[j]; if ((X - A.x) ** 2 + (Z - A.z) ** 2 > R2 || !A.has(X, Z) || (W && (X - x) * W.dx + (Z - z) * W.dz > W.L)) continue; m++; if (s.kills) n += M.frail(by, j); }
    for (const F of r.offs) if (F.team === e && !F.out && !F.absent && r.tick >= F.hideT && A.has(F.x, F.z, .8)) this.foe = Math.max(this.foe, k === 'rain' ? .6 : k === 'bounce' && Math.hypot(F.x - ax, F.z - az) > 5 ? .5 : 1);
    if (k === 'bounce') n = Math.min(n, h.n * 1.3); else if (k === 'device') n = Math.min(n, h.dur / h.every * h.n); else if (k === 'stars' || k === 'flit' || k === 'beasts') n = Math.min(n, s.kills * this.crowd(e, i < 0 ? 0 : i, o.arts[i]));                       // 벼락과 쇠뇌는 떨어지는 횟수만큼만 쓰러뜨린다
    if (n) n = Math.min(r.men(e), n * (typeof MORE[k] === 'function' ? MORE[k](h) : MORE[k] || 1) * (s.burn ? 1.35 : 1) * (h.ret ? 1.2 : 1) * (s.echo ? 1 + .22 * s.echo : 1));
    this.hitN = m; return n;
  }
  // 몸으로 내달리는 무장기가 (x, z)에서 (ax, az) 쪽으로 막힘없이 닿는 거리 { dx, dz, L }. 막는 것이 없으면 null
  free(o, h, x, z, ax, az) {
    const B = this.r.magic.bars, d = Math.hypot(ax - x, az - z), dx = d < .5 ? o.dir : (ax - x) / d, dz = d < .5 ? 0 : (az - z) / d; return B.stop(o.team, x, z, x + dx * h.L, z + dz * h.L, 1.6) ? { dx, dz, L: Math.max(0, (B.x - x) * dx + (B.z - z) * dz) + RUN } : null;
  }
  // 이 겨눔 { ax, az, n, m, foe }이 아까운 때인가. need(0~1)는 기력을 얼마나 아껴야 하나: 아낄수록 많이 들어야 쓴다. 그 한 번에 쓰러질 적장이 안에 있거나, 병사가 얼마 남지 않아 적장이라도 맞힐 때는 따지지 않는다
  scant(o, i, a, need = 0) {
    const { r } = this, s = o.sk[i]; if (!strikes(s) || s.shape.k === 'foe') return false; const e = 1 - o.team, lots = r.men(e) >= SCANT.many * r.thin; if (!lots && a.foe) return false;
    if (a.m >= (lots ? SCANT.least : 1) && a.n >= s.kills * this.crowd(e, i, o.arts[i]) * SCANT.share[i] * (1 + SCANT.save * need) * (1 - LAST.ease * this.peril(o, i))) return false; if (!a.foe) return true;
    const A = areaOf(s.shape, o.x, o.z, a.ax, a.az, o.dir); return !r.offs.some(q => q.team === e && !q.out && !q.absent && r.tick >= q.hideT && A.has(q.x, q.z, .8) && r.magic.bite(o, i, q) >= q.hp - q.dmgIn);
  }
  // R을 쥔 채로 쓰러질 것 같은 정도(0~1): 크게 다쳤고 적장이 바짝 붙었거나 에워싸였을 때. 쓰러지면 R도 사라지므로 덜 모였어도 쓴다
  peril(o, i) {
    if (i !== 3) return 0; const { r } = this, hurt = clamp((LAST.hp[0] - o.hp / o.hpMax) / (LAST.hp[0] - LAST.hp[1]), 0, 1); if (!hurt) return 0;
    return hurt * (o.flight >= 0 || o.boxed > .5 || r.offs.some(q => q.team !== o.team && !q.out && !q.absent && r.tick >= q.hideT && Math.hypot(q.x - o.x, q.z - o.z) < LAST.near) ? 1 : .4);
  }
  // 우리 편의 다른 장수가 막 쓴 무장기에 쓰러질 사람을 표해 둔다. 표가 있으면 그 값을, 없으면 0을 돌려준다
  doom(o) {
    const { r } = this, T = r.tick, i = o.idx; if (this.doomT[i] === T) return this.lost[i]; this.doomT[i] = T; const L = [];
    for (const q of r.off[o.team]) if (q !== o && q.castT >= 0 && q.cast_ && strikes(q.sk[q.cast_.slot])) L.push(areaOf(q.sk[q.cast_.slot].shape, q.x, q.z, q.cast_.ax, q.cast_.az, q.dir));
    for (const e of r.magic.list) if (e.o !== o && e.team === o.team && !e.cut && T < e.end && strikes(e.s) && e.h.k !== 'foe') L.push(areaOf(e.h, e.x, e.z, e.ax, e.az, e.o.dir));
    if (!L.length) return this.lost[i] = 0; const k = ++this.doomK, G = r.grid[1 - o.team], D = this.doomed; for (let p = 0; p < G.m; p++) { const j = G.ids[p]; if (j < r.n && L.some(A => A.has(r.x[j], r.z[j]))) D[j] = k; } return this.lost[i] = k;
  }

  // 지금 쓰면 가장 좋은 겨눔. slot은 무장기 자리(0~3) 또는 기술 이름. duel은 적장 하나를 병사 몇 명 값으로 칠지
  // → { ax, az, n: 쓰러질 사람 수, m: 맞을 사람 수, foe: 적장이 맞는 정도 0~1, id, i: 자리 }. 쓰러뜨리지 않는 기술은 n 대신 aid(지금 쓸 만한 정도, 1이면 아깝지 않다)를, 적장 노리기는 q(노릴 적장, 닿지 않으면 foe가 0)를 준다
  bestAim(team, slot = 0, k, duel = 6) {
    const { r } = this, o = r.who(team, k), i = typeof slot === 'string' ? o.skills.indexOf(slot) : slot, s = o.sk[i]; if (!s) return null;
    const h = s.shape, out = { id: s.id, i, ax: o.x + o.dir * 13.6, az: o.z, n: 0, m: 0, foe: 0, aid: 0, q: null, p: 1, far: 0 };
    if (h.k === 'foe') { this.mark(o, h, out); if (out.q && h.by === 'hunt') out.m = this.count(team, o.x, o.z, h.R); return out; }
    if (!strikes(s)) { this.utility(o, i, s, out, duel); return out; }
    this.aimAt(o, i, s, out, (n, m, foe, ax, az) => (n + foe * duel * Math.min(1.5, s.duel / 30) + m * .05) * (h.k === 'leap' ? 1 - .7 * this.danger(o, ax, az) : 1));
    return out;
  }
  // 적장을 노리는 무장기로 지금 누구를 노릴까. out에 q 그 적장, foe 1이면 쓸 수 있다, p 맞을 만한 정도(날아가는 것), far 맞붙으려고 더 다가가야 할 거리(m)를 적는다
  mark(o, h, out) {
    const { r } = this, T = r.tick, fly = !!FLIES[h.by], walk = fly || h.by === 'hunt' ? 0 : NEAR.walk[witOf(r, o.team)]; let bv = -1e9;
    for (const q of r.offs) {
      if (q.team === o.team || q.out || q.absent || T < q.air || T < q.hideT) continue; const d = Math.hypot(q.x - o.x, q.z - o.z), inn = d <= h.range + walk && (fly || h.by === 'hunt' || this.clear(o, q)), p = !inn ? 0 : fly ? this.chance(o, h, q) : 1, v = p * (2 - q.hp / q.hpMax) - d * .002;
      if (v > bv) { bv = v; out.q = q; out.ax = q.x; out.az = q.z; out.foe = inn ? 1 : 0; out.p = p; out.far = Math.max(0, d - h.range); }
    }
  }
  // 그 적장에게 가는 길이 트였나
  clear(o, q) {
    const { r } = this, G = r.grid[q.team], dx = q.x - o.x, dz = q.z - o.z, d = Math.hypot(dx, dz) + 1e-6, ux = dx / d, uz = dz / d; let n = 0;
    for (let p = 0; p < G.m; p++) { const j = G.ids[p]; if (j >= r.n) continue; const ax = r.x[j] - o.x, az = r.z[j] - o.z, s = ax * ux + az * uz; if (s > .3 && s < d - .8 && Math.abs(az * ux - ax * uz) < NEAR.wide && ++n > NEAR.men) return false; } return true;
  }
  // 곧게 날아가는 것을 지금 그 적장에게 쏘면 맞을 만한 정도(0~1). 붙들렸거나 싸우는 중이거나 곧게 달아나는 적장은 거의 맞고, 자유로운 적장은 멀수록 비켜선다. 닿기 전에 끝을 벗어나면 0
  chance(o, h, q) {
    const { r } = this, T = r.tick, dx = q.x - o.x, dz = q.z - o.z, d = Math.hypot(dx, dz) + 1e-6, t = WIND / 30 + d / h.v, held = T + t * 24 < Math.max(q.stun, q.rootT) || q.castT >= 0; if (d > h.range || (!held && Math.hypot(dx + q.vx * t, dz + q.vz * t) > h.range + 1)) return 0;
    const a = MOVE.sway[witOf(r, o.team)] * d / 20, c = h.w / 2, sure = c >= a ? 1 : 1 - (1 - c / a) ** 2; if (held) return sure; if (T < q.riding) return sure * .5; if (q.flight >= 0) return sure * .92;
    if (q.near > 2 || r.offs.some(f => f.team === o.team && !f.out && f !== o && Math.hypot(f.x - q.x, f.z - q.z) < 6)) return sure * .92; return sure * clamp(1.12 - .5 * t - .02 * t * Math.abs(q.vx * dz - q.vz * dx) / d, .1, .95);
  }
  // 이 판을 이길 만한 정도(0~1): 남은 병사와 장수들의 체력만 본다
  hope(t) { const { r } = this, H = s => r.off[s].reduce((n, o) => n + (o.out || o.absent ? 0 : Math.max(0, o.hp / o.hpMax)), 0); return 1 / (1 + Math.exp(-4.5 * Math.log((r.men(t) + 5) / (r.men(1 - t) + 5)) - 1.5 * (H(t) - H(1 - t)))); }
  // 겨눌 만한 곳을 두루 견줘 값(val)이 가장 큰 곳을 out에 적는다
  aimAt(o, i, s, out, val) {
    const { r } = this, h = s.shape, e = 1 - o.team; let best = -1; const test = (ax, az) => { const n = this.expect(o, i, ax, az), v = val(n, this.hitN, this.foe, ax, az); if (v > best) { best = v; out.ax = ax; out.az = az; out.n = n; out.m = this.hitN; out.foe = this.foe; } };
    if (ROUND.has(h.k) && !AIMED.has(h.k)) { test(o.x + o.dir, o.z); return best; }
    if (SPOTS.has(h.k)) {
      const L = [], R = Math.max(4, h.k === 'device' ? h.R * .7 : h.k === 'stars' ? h.R * .5 : h.k === 'bounce' || h.k === 'flit' ? h.jump : h.r ?? 8); this.density(e);
      for (let z = 4 - D / 2; z <= D / 2 - 4; z += 3.4) for (let x = 1 - W / 2; x < W / 2; x += 3.4) { if ((x - o.x) ** 2 + (z - o.z) ** 2 > h.range * h.range) continue; const c = this.count(e, x, z, R); if (c > 2) L.push([c, x, z]); }
      L.sort((a, b) => b[0] - a[0] || Math.abs(a[2]) - Math.abs(b[2]) || a[1] * o.dir - b[1] * o.dir); for (const q of L.slice(0, 10)) test(q[1], q[2]);
      for (const F of r.offs) if (F.team === e && !F.out && r.tick >= F.hideT && Math.hypot(F.x - o.x, F.z - o.z) < h.range) test(F.x, F.z);
      return best;
    }
    const R = Math.min(20, h.at || h.L || lastOf(h.r)), st = AIMED.has(h.k) ? .26 : .1;
    for (let a = 0; a <= 1.35; a += st) for (let q = a ? -1 : 1; q <= 1; q += 2) test(o.x + o.dir * Math.cos(a) * R, o.z + Math.sin(a) * q * R);
    if (h.k !== 'dash' && h.k !== 'zig') for (let a = 1.6; a <= 3.15; a += .3) for (let q = -1; q <= 1; q += 2) test(o.x + o.dir * Math.cos(a) * R, o.z + Math.sin(a) * q * R);
    return best;
  }
  // 쓰러뜨리지 않는 무장기를 지금 어디에 쓰면 얼마나 쓸모 있나(out.aid): 1이면 아깝지 않다
  utility(o, i, s, out) {
    const { r } = this, h = s.shape, k = h.k, T = r.tick, t = o.team, e = 1 - t, hp = o.hp / o.hpMax, mine = r.squads[t].filter(S => S.k === o.k && S.n > 0 && !S.exit), hot = mine.filter(S => S.engF > .15).length / Math.max(1, mine.length), men = [r.men(0), r.men(1)], losing = men[t] < men[e] * .92, shut = o.boxed > .8;      // shut: 적병에게 에워싸였다(ring.js). 길을 여는 무장기를 아끼지 않는다
    const live = r.off[e].filter(q => !q.out && !q.absent && T >= q.hideT), far = q => Math.hypot(q.x - o.x, q.z - o.z), foe = live.sort((a, b) => far(a) - far(b))[0] || null, fd = foe ? far(foe) : 999, meet = hot > 0 || mine.some(S => S.gap < 24); out.ax = o.x + o.dir; out.az = o.z;
    switch (k) {
      case 'self': out.aid = this.selfWorth(o, h, s, foe, fd) * 1.25; if (s.hide && foe && fd < 34 && fd > 5 && hp > .3) out.aid = Math.max(out.aid, .95); if (s.hide && hp < .4 && o.near > 2) out.aid = 1.1; return;
      case 'aid': out.aid = this.aidWorth(o, h, s, losing) * 1.25; return;
      case 'ward': {                                                                                   // 적병을 몰아내는 둘레: 에워싸였거나, 궁병이 붙잡혔거나, 밀리고 있을 때
        const m = out.m = this.count(e, o.x, o.z, h.r), p = this.count(t, o.x, o.z, h.r); const want = crowdOf(r, e, k); out.aid = m < want * .5 ? 0 : Math.min(1.4, .75 * m / want + (shut ? .5 : o.near > 3 ? .2 : 0) + (1 - hp) * .4 + (losing ? .2 : 0) + (o.troop === 'bow' && p > 5 ? .3 : 0)); return;
      }
      case 'zone': { const n = this.count(t, o.x, o.z, h.r), q = this.count(e, o.x, o.z, h.r + 6); out.m = n; out.aid = q > 4 ? Math.min(1.15, .3 + .8 * n / Math.max(6, Math.min(24, men[t] * .5)) + (losing ? .15 : 0)) : 0; return; }
      case 'taunt': { this.expect(o, i, out.ax, out.az); const m = out.m = this.hitN; const want = crowdOf(r, e, k); out.aid = m < want * .55 ? 0 : Math.min(1.25, .25 + .75 * m / want + (losing ? .15 : 0)) * clamp((hp - .25) / .3, 0, 1) * (o.pals > 2 || this.count(t, o.x, o.z, 14) > 6 ? 1 : .5); return; }
      case 'decoy': { this.expect(o, i, out.ax, out.az); const m = out.m = this.hitN; const want = crowdOf(r, e, k); out.aid = m < want * .4 ? 0 : Math.min(1.4, .7 * m / want + (shut ? .5 : o.near > 3 ? .25 : 0) + (1 - hp) * .5 + (foe && fd < 26 && foe.hp < foe.hpMax * .4 ? .4 : 0)); return; }
      case 'charm': { this.aimAt(o, i, s, out, (n, m) => m); out.aid = out.m >= h.n * r.thin ? 1.1 : out.m / (h.n * 1.6); return; }
      case 'call': out.aid = !meet ? 0 : c9(h.at, hot); return;
      case 'part': case 'dash': {                                                                       // 적장에게 가는 길이 막혔을 때. 크게 다쳤거나 에워싸였으면 우리 쪽으로
        if ((hp < .35 && o.near > 3) || shut) { out.ax = o.x - o.dir * 20; out.az = o.z * .8; this.expect(o, i, out.ax, out.az); out.m = this.hitN; out.aid = out.m > 3 ? 1.1 : 0; return; }
        const run = foe && foe.flight >= 0; if (foe && fd > 7 && fd < h.L + 10) { this.expect(o, i, foe.x, foe.z); const m = this.hitN; if (m >= (run ? 2 : 5)) { out.ax = foe.x; out.az = foe.z; out.m = m; out.aid = run ? 2 : clamp((k === 'part' ? .4 : .7) + m / 24 + (hp - foe.hp / foe.hpMax) * (k === 'part' ? 1.2 : .6), 0, 1.2) * (hp < .3 ? .4 : 1); if (out.aid > .7) return; } }
        const was = { ...out }; this.aimAt(o, i, s, out, (n, m, f, ax) => ((ax - o.x) * o.dir > 0 ? m : m * .3)); const v = hot && out.m > 5 ? Math.min(1, out.m / 16) * (hp > .4 ? 1 : .3) : 0; if (v > was.aid) out.aid = v; else Object.assign(out, was); return;
      }
      case 'wall': {
        for (const q of live) if (q.flight >= 0) { const X = q.x - q.dir * (9 + Math.hypot(q.vx, q.vz) * .45), d = Math.hypot(X - o.x, q.z - o.z); if (d < h.range && Math.abs(X - o.x) > d * .6) { out.ax = X; out.az = q.z; out.aid = 2; return; } }                  // 달아나는 적장의 앞을 막는다
        let S = null, v = 0; for (const Q of r.squads[e]) { if (Q.n < 5 || Q.exit || Q.mode !== 'go' || Q.engF > .1 || !Q.tgt) continue; const X = Q.ax + Q.ux * 5, Z = Q.az + Q.uz * 5, d = Math.hypot(X - o.x, Z - o.z); if (d > h.range || Q.gap > 34 || Q.gap < 7) continue; const w = .5 + Math.min(.3, Q.n / 60) + (Q.order === 'charge' ? .25 : 0) + (Q.mv === TYPE.CAV ? .2 : 0) + (o.troop === 'bow' ? .2 : 0) + (losing ? .15 : 0) - Math.abs(Z - o.z) * .008; if (w > v) { v = w; S = Q; out.ax = X; out.az = Z; } }
        if (S) { out.aid = Math.min(1.3, v); out.m = S.n; return; } if (hp < .4 && o.near > 2 && foe) { out.ax = o.x + o.dir * 5; out.az = o.z; out.aid = .9; } else if (losing && hot > .5) { const Q = r.squads[e].filter(q => q.n > 4 && q.engF < .1).sort((a, b) => Math.hypot(a.cx - o.x, a.cz - o.z) - Math.hypot(b.cx - o.x, b.cz - o.z))[0]; if (Q && Math.hypot(Q.cx - o.x, Q.cz - o.z) < h.range) { out.ax = Q.cx - Q.dir * -(Q.ex + 2); out.az = Q.cz; out.aid = .7; out.m = Q.n; } } return;                  // 뒤에서 오는 적을 끊는다
      }
      case 'blink': {
        if ((hp < .35 && o.near > 2) || shut) { const B = mine.sort((a, b) => a.ax * a.dir - b.ax * b.dir)[0], X = (B ? B.cx : o.x) - o.dir * 16, Z = B ? B.cz : o.z, d = Math.hypot(X - o.x, Z - o.z) + 1e-6, w = Math.min(1, h.range / d); out.ax = o.x + (X - o.x) * w; out.az = o.z + (Z - o.z) * w; out.aid = 1.1; return; }
        if (foe && fd < h.range && fd > 9 && hp > .3 && (foe.flight >= 0 || foe.hp < foe.hpMax * .35)) { out.ax = foe.x - (foe.flight >= 0 ? foe.dir * 6 : 0); out.az = foe.z; out.aid = foe.flight >= 0 ? 1.8 : 1; return; }
        this.aimAt(o, i, s, out, (n, m, f, ax, az) => (m + f * 5) * (1 - .8 * this.danger(o, ax, az))); out.aid = Math.min(.7, (out.m + out.foe * 5) * (s.stun || 1) / 26) * (1 - .8 * this.danger(o, out.ax, out.az)) * (hp < .45 ? .3 : 1); return;                  // 옮겨 간 뒤로는 때릴 것이 한동안 비어 있다. 오래 기다려도 더 나은 것이 없을 때만
      }
      default: {                                                                                       // 묶거나 늦추거나 약하게 하는 기술: 걸리는 사람 수와 초
        const tied = (m, x, z) => (s.link ? Math.min(m, this.count(t, x, z, h.r) * LURE.tie) : m);                 // 쇠사슬은 우리 병사가 맞붙어 싸우는 데에 던져야 줄줄이 쓰러진다
        this.aimAt(o, i, s, out, (n, m, f, x, z) => tied(m, x, z) + f * (s.foeStun ? 9 : 3)); const w = (s.stun || 0) / 3 + (s.cage ? .8 : 0) + (s.slow ? (1 - s.slow[0]) * .8 : 0) + (s.weak ? (1 - s.weak[0]) * .7 : 0) + (s.vuln ? (s.vuln[0] - 1) * .9 : 0); out.aid = Math.min(1.4, (tied(out.m, out.ax, out.az) + out.foe * (s.foeStun ? 6 : 2)) * w / crowdOf(r, e, k)) * this.ripe(t);
      }
    }
  }
  // 적을 묶거나 늦춘 틈을 우리 병사가 쓸 수 있나(RIPE.least~1): 맞붙었거나, 곧 맞붙거나(gap), 활을 쏘고 있는 병사가 이만큼(part)은 되어야 제 값이다
  ripe(t) {
    let all = 0, on = 0; for (const S of this.r.squads[t]) if (S.n > 0 && !S.exit) { all += S.n; if (S.engF > .15 || S.gap < RIPE.gap || (S.type === TYPE.BOW && S.shooting)) on += S.n; }
    return RIPE.least + (1 - RIPE.least) * Math.min(1, on / Math.max(1, all * RIPE.part));
  }
  // 장수 혼자 (x, z)에 가면 얼마나 위험한가(0~1): 둘레의 적과 우리 병사, 우리 앞줄보다 깊이 들어간 정도, 남은 체력
  danger(o, x, z) {
    const e = 1 - o.team, foes = this.count(e, x, z, 11), pals = this.count(o.team, x, z, 11); let f = -1e9; for (const S of this.r.squads[o.team]) if (S.n > 0) f = Math.max(f, S.ax * o.dir);
    return clamp((foes - pals * 1.2) / 45 + Math.max(0, f < -1e8 ? 20 : x * o.dir - f - 3) / 45, 0, 1) * clamp(1.45 - o.hp / o.hpMax, .45, 1.2);
  }
  // 힘 돋우기가 지금 쓸모 있나: 병사들과 붙어 싸우거나, 적장과 맞섰거나, 활이 닿을 때만
  selfWorth(o, h, s = {}, q = null, d = 999) {
    const { r } = this, hp = o.hp / o.hpMax, hot = o.near >= 1 || this.count(1 - o.team, o.x, o.z, 9) >= 4, meet = d < (o.bow ? 34 : 16), shoot = o.bow && r.tick - o.stT < 60 && o.atkK === 'shot' && o.atkN > 0;
    if (s.ram) return !q || hp < .3 ? (hot && hp < .3 ? .9 : 0) : q.flight >= 0 ? 1.6 : d > 9 && d < h.dur * 15 ? clamp(.8 + (hp - q.hp / q.hpMax) * .6 + (1 - q.hp / q.hpMax) * .5, 0, 1.1) : hot ? .5 : 0;                 // 비장의 질주: 병사들에 막혀 닿지 못하는 적장에게 간다
    if (!hot && !meet && !shoot) return 0; if (s.reach) return shoot ? .9 : .5; if (s.thorn) return Math.min(1.05, .58 + o.near * .06 + (1 - hp) * .3 + (meet ? .12 : 0)); if (s.frenzy) return clamp(.6 + (1 - hp) * .9 + (meet ? .1 : 0), 0, 1.1) * (hp < .22 ? .3 : 1);
    const tough = (h.def || 1) < .75 ? .25 * (1 - hp) + (hot ? .1 : 0) : 0, fast = (h.quick || 1) > 1.2 ? .1 : 0; return Math.min(1, .72 + tough + fast + (meet && hot ? .12 : 0));
  }
  // 아군을 돕는 기술이 지금 얼마나 쓸모 있나
  aidWorth(o, h, s = {}, losing = false) {
    const { r } = this, us = r.squads[o.team].filter(S => S.n0 > 0 && !S.guest), mine = h.all ? us : us.filter(S => S.k === o.k), live = us.filter(S => S.n > 0), eng = live.filter(S => S.engF > .2).length / Math.max(1, live.length), all = mine.reduce((a, S) => a + S.n0, 0), lost = all - mine.reduce((a, S) => a + S.n, 0); if (!live.length && !h.revive) return 0;
    const low = live.reduce((a, S) => a + (100 - S.morale), 0) / Math.max(1, live.length) / 100; let v = (h.morale || 0) / 25 * low * .5;
    const big = h.revive > .2; if (h.revive) v += Math.min(1, lost * h.revive / Math.max(2.5, all * h.revive * (big ? .6 : .45)));                                    // 다시 일어날 사람이 넉넉할 때. 큰 것(R)은 반 가까이 쓰러질 때까지 아낀다
    const soon = live.filter(S => S.engF > .2 || S.gap < 13).length / Math.max(1, live.length); if (h.atk || h.def) v += (big ? .25 : .8) * soon;                          // 맞붙었거나 곧 맞붙을 때
    if (s.few) v += .7 * eng + (losing ? .2 : 0) + (eng && this.count(1 - o.team, o.x, o.z, 14) > this.count(o.team, o.x, o.z, 14) ? .2 : 0);
    if (s.haste) { let g = 0; for (const q of r.off[o.team]) if (!q.out && !q.absent && [0, 1, 2].some(k => q.owns(k) && q.mp >= q.costs[k] && !(q === o && q.sk[k] === s))) g += q === o ? s.haste * .45 : Math.min(s.haste, 1 - q.fill[0]); v += g ? .55 * soon + g * .7 : 0; }                 // 아직 쓰지 않은 것이 남아 쉬고 있을 때만
    if (s.cleanse) v += .6 * soon + this.bound(o.team);
    if (h.charge) { const g = Math.min(99, ...live.map(S => S.gap)); v += g < 41 && g > 8 ? .75 : .1; }
    return Math.min(1, v);
  }

  // 우리 편이 얼마나 걸려 있나(멈춤, 느려짐, 홀림, 봉인): 한 번에 풀어 줄 만한 정도
  bound(t) {
    const { r } = this, T = r.tick + 20; let m = 0; for (let j = 0; j < r.n; j++) if (r.team[j] === t && r.hp[j] > 0 && (r.haltT[j] > T || (r.slowT[j] > T && r.slowV[j] < 1) || (r.weakT[j] > T && r.weakV[j] < 1) || r.vulnT[j] > T || (r.lureT[j] > T && (r.lureO[j] < 0 || r.offs[r.lureO[j]].team !== t)))) m++;
    let v = Math.min(.8, m / 22); for (const q of r.off[t]) if (!q.out && !q.absent) v += (q.stun > T || q.sealT > T || q.rootT > T ? .5 : 0) + (q.slowT > T || q.weakT > T || q.vulnT > T || q.venomD > 5 ? .25 : 0); return v;
  }
  // 무장기가 찼는데(R이거나 이제 쓸 차례인 것) 그 땅에 선 적병이 모자라면, 몇 걸음 나서서 채울 수 있는 자리 {x, z}. 나설 까닭이 없거나 너무 위험하면 null. far는 나서는 거리의 끝(m)
  step(o, far) {
    const { r } = this, e = 1 - o.team, { dir } = o; if (r.tick < o.sealT || o.hp < o.hpMax * .3) return null;
    for (const i of [3, 0, 1, 2]) {
      const s = o.sk[i], h = s?.shape, hit = !!s && strikes(s); if (!s || (hit ? h.k === 'foe' : !s.link && (!(h.k in LURE) || h.range)) || !o.owns(i) || o.fill[i] < (i === 3 || around(i, h.k) ? ULT.soon : 1) || o.mp < o.costs[i] || (i < 3 && o.turn >= 0 && i !== o.turn)) continue; if (hit) { const b = this.closer(o, i, s, far); if (b) return b; continue; }
      if (s.link) { const b = this.reach(o, h, ULT.far[3], LURE.least); if (b) return b; continue; }
      const want = crowdOf(r, e, h.k), R = lastOf(h.r), at = (x, z) => this.count(e, x, z, R), now = at(o.x, o.z); if (now >= want * .9) return null; let b = null, v = 1e9;
      for (let a = 0; a <= far + .1; a += 3.5) for (let c = -8; c <= 8; c += 4) { const x = o.x + dir * a, z = o.z + c; if (Math.abs(z) > r.ground.zmax - 2) continue; const n = at(x, z); if (n < want * .8 || n < now * 1.25) continue; const g = this.danger(o, x, z); if (g > .8) continue; const w = a + Math.abs(c) * .6 + g * 9 + Math.max(0, want - n) * 1.2; if (w < v) { v = w; b = { x, z }; } }
      if (b) return b;
    }
    return null;
  }

  // R이나 제 둘레를 치는 Q를 쓸, 적병이 가장 많이 드는 자리 {x, z}. 지금 선 자리와 다를 것이 없거나 그럴 만한 데가 없으면 null
  midst(o, i, s, e) {
    const { r } = this, h = s.shape, disc = round(h.k), R = lastOf(h.r) || h.L * .62, T = disc ? null : AIMED.has(h.k) || h.w > 30 ? [0] : [0, -.4, .4], least = s.kills * this.crowd(e, i, o.arts[i]) * SCANT.share[i] * ULT.least;
    const n = (x, z) => { if (disc) return this.count(e, x, z, R); let m = 0; for (const t of T) m = Math.max(m, this.expect(o, i, x + o.dir * Math.cos(t) * 9, z + Math.sin(t) * 9, x, z)); return m; }, now = n(o.x, o.z); let b = null, v = 0;
    for (let p = 0; p <= ULT.far[i]; p += 6) for (let c = -12; c <= 12; c += 6) { const x = o.x + o.dir * p, z = o.z + c; if (Math.abs(z) > r.ground.zmax - 2) continue; const m = n(x, z); if (m < least || m < now * ULT.more) continue; const w = m * (1 - .5 * Math.min(1, this.danger(o, x, z))) - (p + Math.abs(c) * .6) * ULT.walk; if (w > v) { v = w; b = { x, z }; } } return b;
  }
  // 멀리 놓는 무장기: 가장 빽빽한 곳이 닿을 때까지 그쪽으로 옮길 자리. 벌써 닿거나, 거기 선 적병이 least보다 적거나, 너무 위험하면 null
  reach(o, h, far, least) {
    const p = this.densest(1 - o.team, wideOf(h), o, h.range + far), d = Math.hypot(p.x - o.x, p.z - o.z), w = (d - h.range * .95) / (d + 1e-6); if (p.n < least || w <= 0) return null; const x = o.x + (p.x - o.x) * w, z = o.z + (p.z - o.z) * w; return this.danger(o, x, z) > .8 ? null : { x, z };
  }
  // 때리는 무장기로 넉넉히 덮으러 몇 걸음 옮길 자리 {x, z}. 지금도 아깝지 않거나, far m 안에 그럴 자리가 없거나, 너무 위험하면 null
  closer(o, i, s, far) {
    const { r } = this, h = s.shape, e = 1 - o.team; if (around(i, h.k)) return this.midst(o, i, s, e); const a = this.bestAim(o.team, i, o.k);
    if (a && i === 3 && SPOTS.has(h.k)) { const R = wideOf(h); return this.reach(o, h, ULT.far[3], Math.max(this.count(e, a.ax, a.az, R) * ULT.more, s.kills * this.crowd(e, i, o.arts[i]) * SCANT.share[i] * ULT.least)); }
    if (!a || !this.scant(o, i, a)) return null; const most = s.kills * this.crowd(e, i, o.arts[i]) * SCANT.share[i], want = Math.min(most * 1.15, r.men(e) * .8);
    if (SPOTS.has(h.k)) return this.reach(o, h, far, want * .8);
    const turns = ROUND.has(h.k) && !AIMED.has(h.k) ? [0] : [0, -.5, .5]; let b = null, v = 1e9;
    for (let p = 0; p <= far + .1; p += 3.5) for (let c = -8; c <= 8; c += 4) {
      const x = o.x + o.dir * p, z = o.z + c, q = p + Math.abs(c) * .6; if (q >= v || Math.abs(z) > r.ground.zmax - 2) continue; const g = this.danger(o, x, z); if (g > .8) continue; let n = 0; for (const t of turns) n = Math.max(n, this.expect(o, i, x + o.dir * Math.cos(t) * 9, z + Math.sin(t) * 9, x, z));
      if (n < want) continue; const w = q + g * 9; if (w < v) { v = w; b = { x, z }; }
    } return b;
  }

  // 그 편에 남은 병사가 많을수록 빽빽하다: men을 잰 때(SLOT.crew)가 1일 때 같은 넓이 안에 드는 수의 배수. i 자리, stage 단계
  crowd(e, i, stage) { return Math.pow(Math.max(10, this.r.men(e)) / SLOT.crew[i][stage > 1 ? 1 : 0], .66); }

  // --- 전선 ---
  // z에서 두 앞줄의 가운데 x. 한쪽이라도 없으면 null
  frontAt(z) { const L = this.r.lane, k = laneOf(z), a = L[0][k], b = L[1][k]; return a < -900 || b < -900 ? null : (a - b) / 2; }
  // 길(LANE)마다 {z, a: 왼쪽 앞줄 x, b: 오른쪽 앞줄 x, gap}, 평균 x, 맞붙은 길의 비율
  front() {
    const L = this.r.lane, lanes = []; let x = 0, m = 0, c = 0;
    for (let k = 0; k < LANES; k++) { const a = L[0][k] < -900 ? null : L[0][k], b = L[1][k] < -900 ? null : -L[1][k], gap = a === null || b === null ? null : b - a; lanes.push({ z: (k + .5) * LANE - D / 2, a, b, gap }); if (gap !== null) { x += (a + b) / 2; m++; if (gap < 5) c++; } }
    return { x: m ? x / m : 0, lanes, contact: m ? c / m : 0 };
  }
  // 그 편의 줄에 뚫린 곳: 앞을 막는 사람이 없는 한 칸(LANE)짜리 길을 이어 묶은 것 [{z, w}]
  gaps(team, z0 = 3 - D / 2, z1 = D / 2 - 3) {
    const L = this.r.lane[team], M = Math.max(...L), out = []; let s = null;
    for (let k = 0; k < LANES; k++) { const z = (k + .5) * LANE - D / 2, open = z >= z0 && z <= z1 && (L[k] < -900 || L[k] < M - 15); if (open) { if (s) s.w += LANE; else s = { z0: z - LANE / 2, w: LANE }; } if ((!open || k === LANES - 1) && s) { out.push({ z: s.z0 + s.w / 2, w: s.w }); s = null; } }
    return out;
  }
  // 옆구리가 위험한 우리 대: [{squad, side(-1은 -z쪽, 1은 +z쪽), n(다가온 적), hit(이미 옆을 맞는 중)}], 위험한 차례
  flanks(team) {
    const { r } = this, out = [];
    for (const S of r.squads[team]) {
      if (S.n <= 0) continue;
      for (const sd of [-1, 1]) { const z = S.az + sd * (S.half + 5), x = S.ax - S.dir * 2.5; if (Math.abs(z) > D / 2) continue; const n = this.count(1 - team, x, z, 6.8), mine = this.count(team, x, z, 6.8); if (n > 3 && n > mine) out.push({ squad: S.i, side: sd, n, hit: S.fear > .3 }); }
    }
    return out.sort((a, b) => b.n - a.n);
  }
  // 한 편의 형편을 한눈에. k를 주면 그 장수의 병사만
  state(team, k) {
    const { r } = this, L = r.squads[team].filter(S => S.n0 > 0 && (k === undefined || S.k === k)), live = L.filter(S => S.n > 0 && !S.exit), o = r.who(team, k), m = Math.max(1, live.length);
    const men = live.reduce((a, S) => a + S.n, 0), men0 = L.reduce((a, S) => a + S.n0, 0), av = f => live.reduce((a, S) => a + f(S), 0) / m;
    return { men, men0, share: men / Math.max(1, men0), morale: live.length ? av(S => S.morale) : 0, low: Math.min(100, ...live.map(S => S.morale)), stamina: av(S => S.stamina), engaged: av(S => S.engF), gap: Math.min(99, ...live.map(S => S.gap)), press: av(S => S.bal), shooting: av(S => S.shooting ? 1 : 0), hp: Math.max(0, o.hp) / o.hpMax, gauge: o.gauge, type: L[0]?.type ?? 0, mod: live[0]?.mod ?? null, order: live[0]?.order ?? 'hold' };
  }
}
