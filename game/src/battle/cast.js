// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 무장기: 짧은 준비 동작(WIND) 뒤에 물결, 부채꼴, 낙하, 불길, 응원이 시간을 두고 펼쳐진다. 장수의 몸을 움직이는 모양은 moves.js에, 꾀와 길과 불러내기는 shapes.js에 있다.
// 병사를 쓰러뜨리는 무장기(arts.js에 men이 적힌 것)는 그 땅 안에 선 적병을 모두 쓰러뜨린다. 몫도 운도 없다: 넓이가 곧 세기고, 타고난 솜씨가 그 넓이를 키운다(officers.js의 readyOf). 덮는 땅의 모양은 area.js에 있다.
// 안에 서고도 살아남는 길은 설명에 적힌 것뿐이다(frail): 깃발과 철벽, 물에 든 사람에게 불, 숲과 치켜든 방패에 화살.
// 덧붙는 값(stun slow weak vuln seal mark echo burn …)의 뜻은 arts.js 머리에 적혀 있다.
import { SLOT, mindOf, waitOf } from '../data/skills.js';
import { TICK, TYPE, ST, K, SK, SKILL, W, D } from './const.js';
import { cover, areaOf, boundOf } from './area.js';
import { rand } from './rand.js';
import { MOVES_RUN, BODILY, MOVE, FLIES, letGo, ease, mobile, farOf, ripe, waver } from './moves.js';
import { SHAPES_RUN, Bars } from './shapes.js';
import { FORMS_RUN } from './forms.js';
import { GRAND, GRAND_RUN, bindAll, jerk } from './grand.js';
import { FEATS_RUN, lend, ooze } from './feats.js';
import { chase } from './command.js';
import { FL, lurch, grazed } from './flight.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// 모양마다 맡은 것 { fire, run }. 서로 불러 쓰는 파일들이라 읽어 들이는 동안에는 펼치지 않고, 쓸 때 찾는다
const runOf = k => MOVES_RUN[k] || SHAPES_RUN[k] || FORMS_RUN[k] || GRAND_RUN[k] || FEATS_RUN[k];
export const WIND = 8;                                   // 준비 동작(tick). 겨누면 바로 나가게 0.27초다. 그림과 소리도 이 값을 읽는다
export const FANSTEP = Math.PI / 180;
// 알리고 쓰는 R: 곳을 때리는 R은 떨어질 땅이 먼저 보인다(o.warn). 그동안 장수는 서 있고, 붙잡히면 끊긴다. 적의 것은 오래, 우리 것은 잠깐 벼른다(tick, [배움, 강화]). again: 끊긴 R을 다시 쓰기까지(초)
export const TELL = { foe: [63, 69], mine: [18, 18], again: 10 };
export const told = (s, i) => !!SLOT.once[i] && s.shape.k !== 'foe' && (s.kills > 0 || s.stun > 0 || s.duel > 0);
// 지력이 무력보다 45 넘게 높은 장수(책사)는 무장기로 적장을 hurt만큼 더 다치게 한다. 지력이 70을 넘으면 1마다 ward만큼, most까지 무장기에 덜 다친다
export const DUEL = { hurt: .45, ward: .009, most: .24 };
const ECHO = new Set(['line', 'arc', 'ring', 'star']);                                      // echo로 똑같이 이어지는 모양(뛰어들기는 moves.js가 스스로 잇는다)
const NOOWN = Object.freeze({ atk: 1, quick: 1, speed: 1, def: 1 });
const ROUND = new Set(['aid', 'self', 'ring', 'spin', 'zone', 'taunt', 'decoy', 'orbit', 'quake', 'star', 'dance', 'ward']);                // 어디를 겨누든 제 둘레에 쓰는 것: 몸을 돌리지 않는다
// 한자리에 머물며 때리는 무장기(알린 땅이 그대로 위험하다)와 그 시간(tick). lasts: 알린 R이 떨어진 뒤 그 땅이 얼마나 더 위험한가. 물결이 다 지나가고, 이어지는 차례(echo)가 끝나고, 뒤에 남은 불이 꺼질 때까지다
const STAYS = new Set(['field', 'rain', 'barrage', 'flood', 'strip', 'scorch', 'stars', 'spin', 'dance', 'orbit', 'beasts', 'flit']), LATE = { quake: h => 2 + (h.n - 1) * GRAND.ring, stars: () => GRAND.fall, zig: h => Math.round(30 * h.L / h.v * h.n) + 3 * h.n, leap: () => 27, belt: () => GRAND.belt, flood: () => GRAND.flood };      // LATE: 모양마다 따로 걸리는 시간(고리가 퍼지고, 별이 떨어지고, 뛰어올랐다가 내려앉는 사이)
const stays = h => (STAYS.has(h.k) ? Math.round(30 * (h.dur || (h.n || 0) * (h.gap || 0))) : 0) + (LATE[h.k]?.(h) || 0);
export const lasts = s => { const h = s.shape, n = (SK.echo[s.echo] || [1]).length - 1; return 8 + stays(h) + Math.round(30 * ((h.L && h.v && h.k !== 'zig' ? h.L / h.v : 0) + (s.burn || 0))) + n * (SK.gap[h.k] || SK.gap.ring); };
export const WAY = { x: 0, z: 0 };                       // 맞은 사람이 날아갈 쪽
export const away = (dx, dz, d) => { WAY.x = dx / d; WAY.z = dz / d; };

export class Magic {
  constructor(r) { this.r = r; this.list = []; this.fields = []; this.marks = []; this.zones = []; this.bars = new Bars(r); this.steelT = [0, 0]; this.signs = []; this.bolts = []; }      // signs: 지금 알리고 있는 R { o, team, w: o.warn, A 그 땅, t1 떨어지는 때 } · bolts: 곧게 날아가는 것 { c 그 쓰기(o.cast_), team, i, x, z 떠난 자리, dx, dz, L 끝까지, v, w 맞는 폭, t0 보이기 시작한 때, go 떠나는 때, s 날아간 거리 }. 던지는 동작을 할 때부터 들어 있다

  can(o, slot) {
    const s = o?.sk?.[slot], T = this.r.tick; return !!s && o.owns(slot) && (T >= o.sealT || !!s.cleanse) && o.fill[slot] >= 1 && o.mp >= o.costs[slot] && !(s.cleanse ? o.tied : o.busy) && !(T < o.rootT && mobile(s.shape)) && (s.shape.k !== 'foe' || !!FLIES[s.shape.by] || !!this.prey(o, o.x, o.z));
  }
  // 그 편이 비켜야 할 땅 [{ A, t1 떨어지는 때, t2 끝나는 때 }]: 적이 알리고 있는 R과, 한자리에 머물며 때리고 있는 적의 무장기
  dangers(team) {
    const T = this.r.tick, L = this.signs.filter(q => q.team !== team && q.o.warn === q.w).map(q => ({ A: q.A, t1: q.t1, t2: q.t1 + lasts(q.o.sk[q.w.slot]) }));
    for (const e of this.list) if (e.team !== team && !e.cut && e.s.kills > 0 && stays(e.h) && T >= e.t0 && T < e.end) L.push({ A: boundOf(e.h, e.x, e.z, e.ax, e.az, e.o.dir, e.s.echo), t1: T, t2: e.end }); return L;
  }
  // (x, z)에서 가장 가까운, 눈에 보이는 적장. 없으면 null
  prey(o, x, z) { let b = null, bd = 1e9; const T = this.r.tick; for (const q of this.r.offs) if (q.team !== o.team && !q.out && !q.absent && T >= q.hideT) { const d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; b = q; } } return b; }
  start(o, slot, ax, az, self = false) {
    if (!this.can(o, slot)) return false;
    const r = this.r, s = o.sk[slot], id = s.id, T = r.tick, bolt = s.shape.k === 'foe' && !!FLIES[s.shape.by]; let foe = null;
    if (!(Number.isFinite(ax) && Number.isFinite(az))) { ax = o.x + o.dir * 17; az = o.z; }
    if (bolt) foe = this.meant(o, s.shape, ax, az);                                     // 곧게 날아가는 것: 적장이 있든 없든 겨눈 쪽으로 쏜다
    else if (s.shape.k === 'foe') {                                                    // 맞붙어 쓰는 것: 겨눈 곳에서 가장 가까운 적장 하나. 멀면 사람이 맡은 장수는 닿는 데까지 달려가서 쓴다
      foe = this.prey(o, ax, az); if (!this.near(o, s.shape, foe)) return chase(r, o, slot, foe, self); ax = foe.x; az = foe.z;
    }
    this.empty(o, slot, 0); if (SLOT.once[slot]) o.ult = true; if (SLOT.bout[slot]) o.spent[slot] = 1; o.mp -= o.costs[slot]; o.casts++; o.used[slot]++;
    const R = s.shape.range; // 손이 닿는 거리 밖을 겨누면 그 방향의 끝으로 당긴다
    const x0 = bolt ? o.x + o.vx * MOVE.halt : o.x, z0 = bolt ? o.z + o.vz * MOVE.halt : o.z; if (bolt && self) { waver(r, o, x0, z0, ax, az, foe, s.shape.v, WIND * TICK); ax = WAY.x; az = WAY.z; }                      // 달리던 말은 던지는 동작을 하는 동안 조금 더 나아가서 멎는다. 그 자리에서 겨눈 곳으로 곧게 날아간다. 스스로 쏘는 장수는 솜씨만큼 빗나간다
    let dx = ax - x0, dz = az - z0, d = Math.hypot(dx, dz); if (d < .5) { dx = o.dir; dz = 0; d = 1; ax = o.x + dx; az = o.z; }
    if (R && d > R) { ax = o.x + dx / d * R; az = o.z + dz / d * R; }
    if (foe) { foe.aimT = T; foe.aimBy = o; }
    const tell = told(s, slot) ? (r.me < 0 || o.team !== r.me ? TELL.foe : TELL.mine)[s.stage > 1 ? 1 : 0] - WIND : 0, ev = { t: 'cast', team: o.team, o: o.k, skill: id, stage: s.stage, size: s.size, slot, x: o.x, z: o.z, ax, az };
    o.castT = T + tell; o.cutT = o.looseT = -1; o.cast_ = { id, slot, t0: T, pow: o.powers[slot], ax, az, dx: dx / d, dz: dz / d, foe, self }; o.st = 'cast'; o.stT = T;
    if (bolt) { const h = s.shape, c = o.cast_; c.bolt = { c, team: o.team, i: 0, x: x0, z: z0, dx: c.dx, dz: c.dz, L: h.range, v: h.v, w: h.w, t0: T, go: T + WIND, s: 0, off: false }; this.bolts.push(c.bolt); }
    if (!tell) { r.ev.push(ev); return true; }
    const t1 = T + tell + WIND, w = o.warn = { slot, x: o.x, z: o.z, ax, az, t0: T, t1 }; o.tell = ev; o.vx = o.vz = 0; this.signs.push({ o, team: o.team, w, A: boundOf(s.shape, o.x, o.z, ax, az, o.dir, s.echo), t1 }); r.ev.push({ ...ev, t: 'warn', t0: T, t1 }); return true;
  }

  // 맞붙어 쓰는 무장기가 지금 그 적장에게 닿나: 거의 붙어 섰고, 사이를 막아선 적병이 없다. 병사들 속에 숨은 적장은 병사부터 헤쳐야 한다
  near(o, h, q, pad = 0) { return Math.hypot(q.x - o.x, q.z - o.z) <= h.range - pad && (h.by === 'hunt' || this.r.sense.clear(o, q)); }
  // 곧게 날아가는 것으로 누구를 겨눴나: 겨눈 곳에 가까운 적장이거나, 그 줄에 가까이 선 적장. 달리는 적장은 앞을 겨누므로 닿을 때 가 있을 자리로도 본다. 없으면 null
  meant(o, h, ax, az) {
    const T = this.r.tick, m = Math.hypot(ax - o.x, az - o.z) + 1e-6, dx = (ax - o.x) / m, dz = (az - o.z) / m, [near, side] = MOVE.meant; let b = null, bd = 1;
    for (const q of this.r.offs) { if (q.team === o.team || q.out || q.absent || T < q.hideT) continue; const k = (x, z) => { const px = x - o.x, pz = z - o.z, s = px * dx + pz * dz; return Math.min(Math.hypot(x - ax, z - az) / near, s > 0 && s < h.range + near ? Math.abs(pz * dx - px * dz) / side : 9); }, t = WIND * TICK + Math.hypot(q.x - o.x, q.z - o.z) / h.v, v = Math.min(k(q.x, q.z), k(q.x + q.vx * t, q.z + q.vz * t)); if (v < bd) { bd = v; b = q; } } return b;
  }
  // 적장 노리기를 자리 i로 그 적장에게 쓰면 얼마나 다칠까
  bite(o, i, q) { const s = o.sk[i]; return grazed(q, this.pain(s, o, o.powers[i]) * this.ward(q) * q.bf.def * this.keen(s, q, null, farOf(s, Math.hypot(q.x - o.x, q.z - o.z)))) * q.own.def; }
  // 시작했으나 쓰지 못한 무장기를 돌려준다. 겨눈 적장을 때리기 전에 잃은 때에도 쓰지 않은 것으로 친다(한 전쟁에 한 번뿐인 R도)
  // 그 자리와 함께 차는 자리(Q W E)를 모두 비우거나(v 0) 다시 채운다(v 1)
  empty(o, slot, v) { for (let i = 0; i < 4; i++) if (i === slot || (SLOT.joint[i] && SLOT.joint[slot])) { o.fill[i] = v; if (!v) o.span[i] = (SLOT.joint[i] ? waitOf(o)[1] : SLOT.cool[i]) * (o.coolK?.[SLOT.joint[i] ? 0 : i] ?? 1); } }
  refund(o, c = o.cast_) { if (!c || c.off) return; c.off = true; this.empty(o, c.slot, 1); if (SLOT.once[c.slot]) o.ult = false; if (SLOT.bout[c.slot]) o.spent[c.slot] = 0; o.mp = Math.min(o.mpMax, o.mp + o.costs[c.slot]); o.casts--; o.used[c.slot]--; if (o.cast_ === c) o.cast_ = null; }
  // 붙잡힌 장수가 하던 것을 멈춘다. 준비하던 무장기는 돌려받고, 이미 뿌려 둔 것은 그대로 남는다
  halt(q) { if (this.firm(q)) return; for (const e of this.list) if (e.o === q && !e.cut && BODILY(e)) letGo(this, e); this.undo(q, TELL.again); q.dashT = -999; }
  // 준비하던 무장기를 그만둔다: 쓰지 않은 것으로 치고 돌려준다. 알리고 있던 R이면 wait초 뒤에야 다시 쓸 수 있다
  undo(q, wait = 0) { if (q.castT < 0) return; const w = q.warn; q.castT = -1; this.refund(q); if (!w) return; this.r.ev.push({ t: 'warnoff', team: q.team, o: q.k, skill: q.sk[w.slot].id }); q.warn = q.tell = null; if (wait) { q.fill[w.slot] = 0; q.span[w.slot] = wait; } }

  // 우리 편에게 걸린 것을 푼다(결단의 칼). 그 편은 steelT까지 새로 걸리지도 않는다(firm)
  firm(q) { return this.r.tick < this.steelT[q.team]; }
  purge(t) {
    const { r } = this, T = r.tick; for (let j = 0; j < r.n; j++) if (r.team[j] === t) { r.haltT[j] = r.vulnT[j] = 0; if (r.slowV[j] < 1) r.slowT[j] = 0; if (r.weakV[j] < 1) r.weakT[j] = 0; if (r.lureT[j] > T) { const L = r.lureO[j]; if (L < 0 || r.offs[L].team !== t) r.lureT[j] = 0; } }
    for (const o of r.off[t]) if (!o.out && !o.absent) { if (T >= o.riding) o.stun = Math.min(o.stun, T); o.slowT = o.sealT = o.vulnT = o.weakT = o.rootT = o.walkT = 0; o.venomD = 0; }
  }
  // 지력이 높은 장수는 무장기에 덜 다친다
  ward(q) { return 1 - clamp(((q.int || 60) - 70) * DUEL.ward, 0, DUEL.most); }
  // 적장이 온전히 맞았을 때의 피해(그 적장의 방어를 곱하기 전). gift 타고난 솜씨, skillK 보물의 덕
  pain(s, o, pow) { return s.duel * pow * o.brawn * o.gift.duel * (.8 + .2 * o.skillK) * (1 + DUEL.hurt * mindOf(o)) * (this.r.tick < o.weakT ? o.weakV : 1); }
  // 적장의 형편에 따라 더 아픈 몫: 달아나는 적장(chase), 붙잡힌 활 든 장수, 다친 적장(exec), 걸려든 적장(prey. e는 닿은 순간에 본 것), 멀리서 맞힌 몫(far). 한 사람을 노리는 무장기는 모두 곱해도 MOVE.most배까지다
  keen(s, q, e, far = 1) { const foe = s.shape.k === 'foe', k = far * (s.prey && (e?.ripe ?? ripe(q, this.r.tick)) ? s.prey : 1) * (q.flight >= 0 ? MOVE.chase * (s.chase || 1) : 1) * (q.bow && foe && !FLIES[s.shape.by] ? MOVE.close : 1) * (1 + (s.exec || 0) * (1 - q.hp / q.hpMax)); return foe ? Math.min(MOVE.most, k) : k; }
  tell(e, t, more) { this.r.ev.push({ t, team: e.team, o: e.o.k, skill: e.id, stage: e.stage, size: e.size, ...more }); }

  fire(o) {
    const { r } = this, T = r.tick, c = o.cast_, { id, slot, pow, ax, az } = c, s = o.sk[slot], h = s.shape, tune = SKILL[id]; o.castT = -1;
    let { dx, dz } = c;
    if (c.bolt) { o.fx = dx; o.fz = dz; o.face = Math.atan2(-dz, dx); } else if (!ROUND.has(h.k)) { const ex = ax - o.x, ez = az - o.z, m = Math.hypot(ex, ez); if (m > .85) { dx = ex / m; dz = ez / m; } o.fx = dx; o.fz = dz; o.face = Math.atan2(-dz, dx); }
    const share = SK.echo[s.echo] || [1];
    const e = { id, s, h, o, c, team: o.team, stage: s.stage, size: s.size, t0: T, x: o.x, z: o.z, dx, dz, ax, az, n: 0, m: 0, share: share[0], hits: new Uint8Array(r.n), sq: new Map(), duelt: new Float32Array(4), met: 0, cut: false, slot, pow, i: 0, end: T, evN: 0, evT: T, wave: 0, waves: 0, open: 1, tune, hush: 0, sneak: 1 };
    e.root = e; this.list.push(e); if (s.kills > 0 || s.duel > 0 || h.k === 'foe') e.sneak = o.unveil();                       // 숨어 있던 장수는 치는 순간 드러난다
    if (h.k === 'line' || h.k === 'fan') {
      const m = h.n || 1, a0 = Math.atan2(dz, dx); e.lines = Array.from({ length: m }, (_, i) => { const a = a0 + (i - (m - 1) / 2) * (h.a || 0) * FANSTEP; return { dx: Math.cos(a), dz: Math.sin(a) }; });
      e.end = T + this.span(h); if (s.bar) { const b = { x: o.x, z: o.z, dx, dz, L: h.L, w: h.w, t0: e.end, t1: e.end + Math.round(s.bar * 30) }; this.bars.add({ k: 'bar', team: o.team, ...b }); this.tell(e, 'bar', b); }
      if (s.burn) this.again(e, 1, T + Math.round(h.L / h.v * 15), { k: 'strip', L: h.L, w: h.w, dur: s.burn + h.L / h.v / 2 }, 0);                // 지나간 땅이 탄다
      if (h.ret) e.end += 999;
    } else if (h.k === 'arc' || h.k === 'ring') {
      if (tune.late) { e.hush = Math.round(s.stun * 30); this.hold(e, o.x, o.z, h.r, e.hush); e.t0 = T + e.hush; } e.end = e.t0 + this.span(h);                                           // 먼저 홀려 묶고, 풀릴 때 쓸어 낸다
    } else if (h.k === 'rain') {                                                          // 떨어질 자리는 범위를 빈틈없이 덮게 놓고, 차례만 섞는다. 강화한 별은 마지막 하나가 한가운데에 크게 떨어진다
      const big = tune.star && s.stage > 1, C = cover(h.n - (big ? 1 : 0)), a = rand(r.seed, T, o.idx, 74) * 6.2832, c = Math.cos(a), q = Math.sin(a); e.end = T + Math.round(h.dur * 30) + 10; e.next = T + 8; e.gap = h.dur * 30 / h.n; e.blast = C.b * h.r;
      e.spot = C.P.map(([u, v], i) => [rand(r.seed, T, i, 75), ax + (u * c - v * q) * h.r, az + (u * q + v * c) * h.r]).sort((a, b) => a[0] - b[0]); if (big) e.spot.push([1, ax, az]);
    }
    else if (h.k === 'field') {
      e.end = T + Math.round(h.dur * 30); e.due = new Int16Array(r.n); e.f = { x: ax, z: az, r: h.r, el: s.el, t0: T, t1: e.end, team: o.team }; this.fields.push(e.f); if (tune.late) { e.hush = Math.round(s.stun * 30); this.hold(e, ax, az, h.r, e.hush); }
      if (s.link) { e.fires = 0; bindAll(this, e); }
      if (s.cage) this.bars.add({ k: 'cage', team: o.team, x: ax, z: az, r: h.r, t0: T, t1: e.end });
    } else if (h.k === 'aid') { this.aid(e, h); e.end = T + 12; r.ev.push({ t: 'hit', skill: id, stage: s.stage, size: s.size, x: o.x, z: o.z, r: 10, n: e.n, i: 0, team: o.team }); }
    else runOf(h.k).fire(this, e);
    if (e.void) return;
    if (s.rake) { const n = Math.round(s.rake * 30); e.end = T + n + 2; this.tell(e, 'rake', { x: o.x, z: o.z, dx, dz, r: h.r, a: h.a, t0: T, t1: T + n }); }
    if (h.k === 'rain' && s.burn) this.again(e, 1, e.end - 6, { k: 'scorch', of: { k: 'lob', r: h.r }, dur: s.burn }, 0);
    if (ECHO.has(h.k)) for (let i = 1; i < share.length; i++) this.again(e, i, e.t0 + i * (h.k === 'line' ? h.v > 90 ? SK.gap.shot : SK.gap.line : SK.gap[h.k] || SK.gap.ring), h, share[i], share.length);
    if (s.aid) this.aid(e, s.aid); if (s.undying && !s.few) { o.undyT = T + Math.round(s.undying * 30); this.tell(e, 'undying', { t1: o.undyT }); } if (s.shield) this.guard(e);
    if (s.sleep) this.tell(e, 'sleep', { x: o.x, z: o.z, r: h.r, t0: T, t1: T + Math.round(s.stun * 30) }); lend(this, e);
  }
  // 모양이 펼쳐지는 시간(tick)
  span(h) { return h.k === 'line' || h.k === 'fan' ? Math.ceil(h.L / h.v * 30) : h.k === 'arc' ? 7 : h.k === 'ring' ? 8 : h.k === 'strip' || h.k === 'scorch' ? Math.round(h.dur * 30) : 1; }
  // 같은 무장기의 다음 차례(echo, n은 모두 몇 차례인지)나 뒤에 남는 것(타는 땅)을 T0에 시작하도록 걸어 둔다. share는 이 차례가 적장에게 주는 피해의 몫
  again(e, i, T0, h, share, n = 0) {
    const root = e.root, q = { ...e, h, wave: i, waves: n, t0: T0, end: T0 + this.span(h), share, hits: new Uint8Array(this.r.n), duelt: new Float32Array(4), n: 0, m: 0, evN: 0, i: 0, hush: 0, on: false, back: null, lit: false, lanes: null, lane: null };
    root.open++; this.list.push(q); return q;
  }

  // 범위 안에 선 이 사람이 쓰러질 확률. 1이면 꼭 쓰러진다. 설명에 적힌 것만 사람을 살린다: 덜 다치게 하는 도움(그 배수만큼), 물(불), 숲과 치켜든 방패(화살)
  frail(e, j) {
    const { r } = this, S = r.sqs[r.sq[j]], el = e.s.el, g = r.ground; let f = Math.min(1, r.buff(1 - e.team, S.k).def) * (r.tick < r.guardT[j] ? r.guardV[j] : 1);
    if (el === 'fire' && g.wet(r.x[j], r.z[j])) f *= SK.wet; if (el === 'arrow') { if (g.kind === 'forest') f *= SK.wood; if (r.type[j] === TYPE.SWORD && S.order === 'hold') f *= SK.cover; } return f;
  }
  // 범위 안의 적병이 모두 맞는다. (x, z) 둘레 R 안의 적병마다 at(dx, dz, d)가 참이면(없으면 모두) 지금 그 땅에 선 것이다. way(dx, dz, d)는 날아갈 쪽을 WAY에 적는다. 한 차례에 한 사람은 한 번만 맞는다. 새로 맞은 수를 돌려준다
  reap(e, x, z, R, at, way) {
    const { r } = this, R2 = R * R, foe = 1 - e.team; let m = 0;
    for (let j = 0; j < r.n; j++) {
      if (e.hits[j] || r.team[j] !== foe || !(r.hp[j] > 0) || r.st[j] === ST.GONE || r.dmgA[j] > 900) continue; const dx = r.x[j] - x, dz = r.z[j] - z, d2 = dx * dx + dz * dz; if (d2 > R2) continue; const d = Math.sqrt(d2);
      if (at && !at(dx, dz, d)) continue; way(dx, dz, Math.max(1, d)); this.hit(e, j, WAY.x, WAY.z); m++;
    }
    return m;
  }
  // 한 병사가 맞았다: 쓰러진다. 살아남거나 쓰러뜨리지 않는 무장기면 날아가거나 밀려나고, 그 무장기가 남기는 것을 받는다. (kx, kz)는 날아갈 방향. 살아남는 운은 무장기 하나에 한 번만 본다
  hit(e, j, kx, kz, lift = 1) {
    const { r } = this, T = r.tick, s = e.s, S = r.sqs[r.sq[j]], f = s.kills > 0 ? this.frail(e, j) : 0, dead = f >= 1 || (f > 0 && rand(r.seed, e.root.t0, j, 151 + e.o.idx) < f); e.hits[j] = 1; e.m++;
    const k = s.knock, w = .7 + .6 * rand(r.seed, T, j, 72), up = k > 0 ? (1.8 + k * .55) * w * lift * (s.lift || 1) : 0, held = e.hush || e.wave ? 0 : Math.round((s.stun || 0) * 30);
    if (dead) { e.n++; e.evN++; e.lx = r.x[j]; e.lz = r.z[j]; r.hurt(j, 999, 3, e.o.idx); r.toss(j, kx * k * 1.27 * w, kz * k * 1.27 * w, up); }
    else if (T < r.guardT[j] && r.guardV[j] <= 0) { if (k > 0) r.stag[j] = 5; return; }                                                                                              // 결사대는 넘어지지도 묶이지도 않는다
    else {
      this.leave(e, j, T);
      if (held && k <= 3) { r.haltT[j] = Math.max(r.haltT[j], T + held); r.stag[j] = 1; r.kx[j] += kx * 1.5; r.kz[j] += kz * 1.5; }                                                    // 겁주는 기술: 날아가지 않고 그 자리에 굳는다
      else if (k > 0 && rand(r.seed, T, j, 73) < SK.fly[k >= 3 ? 0 : 1]) { r.toss(j, kx * Math.max(2.4, k) * .93 * w, kz * Math.max(2.4, k) * .93 * w, up * .7); r.downT[j] = held; }
      else if (k > 0) { r.stag[j] = 14; r.kx[j] += kx * Math.min(5, k * 1.7); r.kz[j] += kz * Math.min(5, k * 1.7); if (held) r.haltT[j] = Math.max(r.haltT[j], T + held); }
    }
    this.daunt(e, S, 1 / Math.max(3, S.n0 * .34));                                                                                                                                     // 맞은 대의 사기: 셋에 하나쯤 맞으면 mor를 모두 잃는다
  }
  // 다른 까닭으로 쓰러진다(쇠사슬에 끌려 넘어짐): 살아남는 몫을 보지 않는다
  fell(e, j, kx, kz) { const { r } = this, T = r.tick, w = .7 + .6 * rand(r.seed, T, j, 215); e.n++; e.m++; e.evN++; e.lx = r.x[j]; e.lz = r.z[j]; r.hurt(j, 999, 3, e.o.idx); r.toss(j, kx * 4 * w, kz * 4 * w, 2.2 * w); this.daunt(e, r.sqs[r.sq[j]], 1 / Math.max(3, r.sqs[r.sq[j]].n0 * .34)); }
  daunt(e, S, k) { const was = e.sq.get(S) || 0, now = Math.min(1, was + k); if (now <= was) return; e.sq.set(S, now); if (!S.exit) S.morale = Math.max(K.morLow, S.morale - e.s.mor * e.pow * (now - was) * (S.q?.mor ?? 1)); }
  // 맞은 병사에게 남는 것: 느려짐, 힘이 빠짐, 더 다침
  leave(e, j, T) {
    const { r } = this, s = e.s; if (s.slow) { r.slowT[j] = T + Math.round(s.slow[1] * 30); r.slowV[j] = s.slow[0]; }
    if (s.weak) { r.weakT[j] = T + Math.round(s.weak[1] * 30); r.weakV[j] = s.weak[0]; } if (s.vuln) { r.vulnT[j] = T + Math.round(s.vuln[1] * 30); r.vulnV[j] = s.sleep ? SK.doze : s.vuln[0]; }        // 잠든 사람은 첫 칼에 쓰러진다
  }
  // 둘레의 적병을 n tick 동안 그 자리에 묶는다
  hold(e, x, z, R, n) { const { r } = this, T = r.tick; let m = 0; for (let j = 0; j < r.n; j++) if (r.team[j] !== e.team && r.hp[j] > 0 && r.st[j] !== ST.GONE && (r.x[j] - x) ** 2 + (r.z[j] - z) ** 2 < R * R) { r.haltT[j] = Math.max(r.haltT[j], T + n); m++; } e.m = Math.max(e.m, m); return m; }
  // 적장을 붙잡는다(초). 잇달아 붙잡히면 짧아지고, 준비하던 무장기는 끊긴다
  stop(e, q, sec) { if (!(sec > 0) || q.out || this.firm(q)) return; const T = this.r.tick, n = Math.round(sec * 30 * ease(e.root, q, T) * (q.flight >= 0 ? FL.held : 1)); if (n >= 12) this.halt(q); q.stun = Math.max(q.stun, T + n); q.heldT = Math.max(q.heldT, T + n); q.vx *= .3; q.vz *= .3; }
  // 적장에게 남는 것. area: 넓은 무장기에 스친 것(느려지는 폭이 작다)
  mar(e, q, area) {
    if (this.firm(q)) return; const T = this.r.tick, s = e.s, to = sec => T + Math.round(sec * 30);
    if (s.slow) { q.slowT = to(s.slow[1]); q.slowV = area || q.flight >= 0 ? 1 - (1 - s.slow[0]) * SK.soft : s.slow[0]; } if (s.weak) { q.weakT = to(s.weak[1]); q.weakV = s.weak[0]; }
    if (s.vuln && !s.sleep) { q.vulnT = to(s.vuln[1]); q.vulnV = s.vuln[0]; this.tell(e, 'vuln', { foe: q.k, t1: q.vulnT }); }
    if (s.seal) { q.sealT = Math.max(q.sealT, to(s.seal)); this.tell(e, 'seal', { foe: q.k, t1: q.sealT }); }
    if (s.mark) { q.markT = to(s.mark[0]); q.markV = s.mark[1]; q.markD = 0; q.markBy = e; this.tell(e, 'mark', { foe: q.k, t1: q.markT }); }
  }
  // 표식이 터진다: 그동안 다친 만큼의 몫이 한꺼번에
  burst(q) { const e = q.markBy, d = q.markD * q.markV; q.markT = 0; q.markD = 0; q.markBy = null; if (!e || q.out) return; if (d > 0) { q.dmgIn += d; q.from[2] += d; q.hitT = this.r.tick; q.hitP = 1; lurch(this.r, q); } this.tell(e, 'burst', { foe: q.k, x: q.x, z: q.z, dmg: d }); }
  // 보호막: 체력의 몫만큼 피해를 대신 받는다
  guard(e) { const o = e.o, [k, sec] = e.s.shield; o.shield = o.hpMax * k; o.shieldT = this.r.tick + Math.round(sec * 30); this.tell(e, 'shield', { max: o.shield, t1: o.shieldT }); }

  // 적장이 범위 안에 있으면 다친다. part는 이번에 맞은 몫(한 차례에 한 사람이 1을 넘지 않는다)
  duel(e, q, part, x = e.x, z = e.z) {
    const { r } = this, T = r.tick, m = Math.min(part, 1 - e.duelt[q.idx]); if (m <= 1e-4 || q.out || T < q.air) return 0; e.duelt[q.idx] += m; const s = e.s, w = m * e.share, bit = 1 << q.idx; let d = 0;
    if (!(e.root.met & bit)) { e.root.met |= bit; this.mar(e, q, true); this.stop(e, q, s.foeStun); }
    if (s.duel > 0) { d = q.harm(grazed(q, this.pain(s, e.o, e.pow) * w * e.sneak * this.ward(q) * q.bf.def * this.keen(s, q), w), 2, .3 + w * .5, q.x - x, q.z - z, e.o); if (w > .3) lurch(r, q); if (d) r.ev.push({ t: 'duel', x: q.x, z: q.z, team: e.team, o: e.o.k, foe: q.k, dmg: d }); }
    e.root.d = (e.root.d || 0) + d; return d;
  }
  foes(e) { return this.r.offs.filter(o => o.team !== e.team && !o.out && !o.absent && this.r.tick >= o.air); }
  // 이 자리에서 n명이 쓰러졌다고 알린다(여러 줄이 함께 나아가는 무장기는 줄마다 따로 센다)
  said(e, x, z, R, n) { this.r.ev.push({ t: 'hit', skill: e.id, stage: e.stage, size: e.size, x, z, r: R, n, i: e.i++, team: e.team }); this.marks.push({ x, z, r: R, t0: this.r.tick }); if (this.marks.length > 40) this.marks.shift(); }
  say(e, x, z, R) { this.r.ev.push({ t: 'hit', skill: e.id, stage: e.stage, size: e.size, x, z, r: R, n: e.evN, i: e.i++, team: e.team }); this.marks.push({ x, z, r: R, t0: this.r.tick }); if (this.marks.length > 40) this.marks.shift(); e.evN = 0; e.evT = this.r.tick; }

  // 물결이 지나간 구간 [a0, a1]에 선 적. lines는 갈래들, w는 폭
  // part: 적장이 맞는 몫
  sweep(e, x, z, lines, a0, a1, w, part = 1) {
    const h = w / 2, water = e.s.el === 'water', from = Math.max(0, a0 - .7);
    this.reap(e, x, z, Math.hypot(a1, h) + .1, (ox, oz) => { for (const l of lines) { const a = ox * l.dx + oz * l.dz; if (a >= from && a <= a1 && Math.abs(ox * -l.dz + oz * l.dx) <= h) return true; } return false; }, (ox, oz) => {
      let bd = 1e9, sd = 1, bx = 0, bz = 0; for (const l of lines) { const s = ox * -l.dz + oz * l.dx; if (Math.abs(s) < bd && ox * l.dx + oz * l.dz > -1) { bd = Math.abs(s); sd = s >= 0 ? 1 : -1; bx = l.dx; bz = l.dz; } } const f = e.s.side ? .35 : water ? 1.3 : .7, q = e.s.side ? .85 : water ? .25 : .75; WAY.x = bx * f - bz * sd * q; WAY.z = bz * f + bx * sd * q;
    });
    for (const f of this.foes(e)) for (const l of lines) { const ox = f.x - x, oz = f.z - z, a = ox * l.dx + oz * l.dz; if (a >= a0 - 1.7 && a <= a1 + .85 && Math.abs(ox * -l.dz + oz * l.dx) < h + 1.5) { this.duel(e, f, part); break; } }
  }
  // 둘레 전체를 한 번에 친다(내려앉기, 돌아 베기, 메치기의 울림)
  round(e, x, z, R) { this.reap(e, x, z, R, null, away); }

  step() {
    const { r } = this, T = r.tick;
    for (const o of r.offs) {
      if (o.absent) continue;
      if (o.castT >= 0) { if (o.out) this.undo(o); else { if (o.tell && T >= o.castT) { r.ev.push(o.tell); o.tell = null; } if (T >= o.castT + WIND) { this.fire(o); o.warn = null; } } }      // 알리던 R도 던지는 동작(cast)은 떨어지기 WIND 앞에 온다
      if (o.markT && T >= o.markT) this.burst(o); if (o.venomD > 0 && !o.out) ooze(o, T);
      this.tickBuffs(o); if (o.h > 0 && T >= o.riding) o.h = Math.max(0, o.h - .5);                                                       // 도중에 끊긴 도약과 메치기: 떠 있던 몸이 내려온다
    }
    if (this.signs.length) this.signs = this.signs.filter(q => q.o.warn === q.w); if (this.zones.length) this.shelter(T); for (let t = 0; t < 2; t++) if (T < this.steelT[t]) this.purge(t);
    for (let i = 0; i < this.list.length; i++) this.run(this.list[i], T);
    if (this.list.some(e => T >= e.end)) { const L = this.list; this.list = L.filter(e => T < e.end); for (const e of L) if (T >= e.end) this.close(e, T); }
    if (this.fields.length) this.fields = r.fields = this.fields.filter(f => T < f.t1); if (this.bolts.length) this.bolts = this.bolts.filter(b => !b.off && !b.c.off);
  }
  close(e, T) {
    const { r } = this, q = e.root; if (e.evN) this.say(e, e.lx ?? e.ax, e.lz ?? e.az, 3.4); if (e !== q) { const live = Math.max(q.m - q.n, e.m - e.n); q.n += e.n; q.m = q.n + live; } if (--q.open > 0) return;
    r.ev.push({ t: 'skillend', skill: q.id, stage: q.stage, size: q.size, n: q.n, team: q.team, o: q.o.k }); if (!q.void) r.skillLog.push({ id: q.id, slot: q.slot, stage: q.stage, n: q.n, m: q.m, d: Math.round(q.d || 0), team: q.team, o: q.o.k, t: T, t0: q.c.t0 });       // n 쓰러뜨린 수, m 범위에 든 수, d 적장이 다친 만큼, t0 쓴 때
  }

  run(e, T) {
    if (e.cut || T < e.t0) return; const { r } = this, h = e.h, s = e.s, a = T - e.t0;
    if (e.wave && !e.on) { e.on = true; e.evT = T; if (e.waves) { if (h.k !== 'line' && !e.fixed && !e.o.out) { e.x = e.o.x; e.z = e.o.z; } this.tell(e, 'echo', { i: e.wave, n: e.waves, x: e.x, z: e.z, ax: e.ax, az: e.az }); } }
    const own = runOf(h.k); if (own) { own.run(this, e, T); return; }
    if (h.k === 'line' || h.k === 'fan') {
      if (a < 1) return; if (e.back) { this.homing(e, T); return; } const a0 = h.v * (a - 1) * TICK, a1 = Math.min(h.L, h.v * a * TICK);
      this.sweep(e, e.x, e.z, e.lines, a0, a1, h.w);
      const m = e.lines[(e.lines.length - 1) >> 1]; e.lx = e.x + m.dx * a1; e.lz = e.z + m.dz * a1;
      if (e.evN && T - e.evT >= 3) this.say(e, e.lx, e.lz, h.w / 2);
      if (s.el === 'fire' && a % 5 === 0 && a1 < h.L) this.fields.push({ x: e.lx, z: e.lz, r: h.w * .45, el: 'fire', t0: T, t1: T + (s.burn ? Math.round(s.burn * 30) : 50), team: e.team, small: 1 });
      if (h.ret && a1 >= h.L) {                                                        // 던진 도끼가 끝에 닿으면 지금 장수가 선 자리로 되돌아온다
        const o = e.o, dx = o.x - e.lx, dz = o.z - e.lz, L = Math.hypot(dx, dz) + 1e-6; e.back = { x: e.lx, z: e.lz, l: [{ dx: dx / L, dz: dz / L }], L, t0: T }; e.end = T + Math.ceil(L / h.v * 30); e.hits.fill(0); this.tell(e, 'back', { x: e.lx, z: e.lz, tx: o.x, tz: o.z, t0: T, t1: e.end });
      }
    } else if (h.k === 'arc') {
      if (a < 1) return; if (s.rake && !e.wave) { this.rake(e, T, a, h); return; } const N = this.span(h), half = h.a * Math.PI / 360, p0 = -half + 2 * half * (a - 1) / N, p1 = a >= N ? half + .02 : -half + 2 * half * a / N, inside = (dx, dz) => Math.atan2(e.dx * dz - e.dz * dx, e.dx * dx + e.dz * dz);
      this.reap(e, e.x, e.z, h.r, (dx, dz, d) => { const an = d < 1.2 ? 0 : inside(dx, dz); return an >= -half && an <= Math.min(half, p1); }, away);
      for (const f of this.foes(e)) { const dx = f.x - e.x, dz = f.z - e.z; if (Math.hypot(dx, dz) < h.r + 1 && Math.abs(inside(dx, dz)) < half + .1) this.duel(e, f, 1); }
      const am = (p0 + p1) / 2, c = Math.cos(am), q = Math.sin(am); e.lx = e.x + (e.dx * c - e.dz * q) * h.r * .6; e.lz = e.z + (e.dx * q + e.dz * c) * h.r * .6; if (e.evN && (a % 2 === 0 || a >= N)) this.say(e, e.lx, e.lz, h.r * .4);
    } else if (h.k === 'ring') {
      if (a < 1) return; const N = this.span(h), R1 = h.r * Math.min(1, a / N); if (a === 1 && s.charm && !e.wave) SHAPES_RUN.charm.take(this, e, e.x, e.z, h.r, s.charm);                    // 홀린 사람은 쓸려 나가기 전에 우리 편이 된다
      this.reap(e, e.x, e.z, R1, null, away);
      for (const f of this.foes(e)) if (Math.hypot(f.x - e.x, f.z - e.z) < R1 + 1) this.duel(e, f, 1);
      e.lx = e.x; e.lz = e.z; if (e.evN && (a % 3 === 0 || a >= N)) this.say(e, e.x, e.z, R1);
    } else if (h.k === 'rain') { while (e.next <= T && e.i < h.n) { this.drop(e, e.i, T); e.next += e.gap; } }
    else if (h.k === 'field') this.burn(e, T); else if (h.k === 'strip') this.smolder(e, T);
  }
  // 화극의 갈고리: 먼저 앞의 적을 제 쪽으로 끌어모으고(s.rake초), 다 모이면 한꺼번에 날려 버린다
  rake(e, T, a, h) {
    const { r } = this, N = Math.round(e.s.rake * 30), half = h.a * Math.PI / 360, x = e.x, z = e.z, inn = (dx, dz, d) => d < 1.2 || Math.abs(Math.atan2(e.dx * dz - e.dz * dx, e.dx * dx + e.dz * dz)) <= half;
    if (a <= N) { const g = r.ground, G = r.grid[1 - e.team]; for (let p = 0; p < G.m; p++) { const j = G.ids[p]; if (j >= r.n || r.st[j] >= ST.AIR) continue; const dx = r.x[j] - x, dz = r.z[j] - z, d = Math.hypot(dx, dz) + 1e-6; if (d > h.r || !inn(dx, dz, d)) continue; const v = Math.max(0, d - 2.6) * (.55 / N) * 1.6; r.haltT[j] = Math.max(r.haltT[j], T + 3); g.fix(r.nx[j] - dx / d * v, r.nz[j] - dz / d * v, r.x[j], r.z[j], .6); r.nx[j] = g.tx; r.nz[j] = g.tz; } return; }
    if (e.raked) return; e.raked = true; this.reap(e, x, z, h.r, inn, away); for (const f of this.foes(e)) { const dx = f.x - x, dz = f.z - z, d = Math.hypot(dx, dz); if (d < h.r + 1 && inn(dx, dz, d)) this.duel(e, f, 1); }
    e.lx = x + e.dx * h.r * .5; e.lz = z + e.dz * h.r * .5; this.say(e, e.lx, e.lz, h.r * .6);
  }
  homing(e, T) {
    const b = e.back, h = e.h, a = T - b.t0; if (a < 1) return; const a0 = h.v * (a - 1) * TICK, a1 = Math.min(b.L, h.v * a * TICK); this.sweep(e, b.x, b.z, b.l, a0, a1, h.w); e.lx = b.x + b.l[0].dx * a1; e.lz = b.z + b.l[0].dz * a1; if (e.evN && T - e.evT >= 3) this.say(e, e.lx, e.lz, h.w / 2);
  }

  // 비처럼 떨어지는 기술의 i번째 한 발: 제 작은 둘레 안에 선 사람이 모두 쓰러진다(그 무장기의 범위를 넘지는 않는다)
  drop(e, i, T) {
    const h = e.h, [, X, Z] = e.spot[i], big = e.tune.star && e.stage > 1 && i === h.n - 1, B = big ? Math.min(h.r, e.blast * SK.star) : e.blast, x = clamp(X, 1 - W / 2, W / 2 - 1), z = clamp(Z, 1 - D / 2, D / 2 - 1), R2 = h.r * h.r;
    this.reap(e, x, z, B, (dx, dz) => (x + dx - e.ax) ** 2 + (z + dz - e.az) ** 2 <= R2, away); for (const f of this.foes(e)) if (Math.hypot(f.x - x, f.z - z) < B + 1.9) this.duel(e, f, big ? 1 : .45, x, z); this.say(e, x, z, B);
  }
  // 불타는 땅, 무너지는 쇠문, 조여 드는 쇠사슬, 소용돌이, 홀리는 안개. 안에 든 사람은 저마다 쓰러질 때(due)를 받는다: 불은 가운데에서 번져 나가고 나중에 들어온 사람도 태운다. 소용돌이는 가운데부터 삼키고, 쇠사슬은 하나씩 조이고, 가둔 것(hush)은 한꺼번에 무너진다
  burn(e, T) {
    if (e.men) jerk(this, e, T);
    const { r } = this, h = e.h, s = e.s, g = r.ground, N = Math.round(h.dur * 30), T0 = T - e.t0, x = e.ax, z = e.az, R = h.r, fire = s.el === 'fire' || !!s.burn, hold = Math.min(e.end, e.t0 + Math.round((s.stun || 0) * 30)), brief = !!s.vuln && s.vuln[1] <= 1; if (T0 < 5) return;
    if (s.cage && s.kills > 0 && T0 === 5) this.reap(e, x, z, R, (dx, dz, d) => d > R - SK.post, away);                                                               // 가두는 돌기둥이 솟는 자리(테두리)에 선 사람만 쓰러진다
    const fell = s.kills > 0 && !s.cage, shut = e.hush && T0 > e.hush + 9;
    for (let j = 0; j < r.n; j++) {
      if (r.team[j] === e.team || !(r.hp[j] > 0) || r.st[j] === ST.GONE) continue; const dx = r.x[j] - x, dz = r.z[j] - z, d2 = dx * dx + dz * dz, inn = d2 <= R * R; if (!inn && !(e.due[j] > 0)) continue; const d = Math.sqrt(d2);
      if (inn) {
        if (s.stun && T < hold) r.haltT[j] = Math.max(r.haltT[j], hold); if (s.slow) { r.slowT[j] = T + 3; r.slowV[j] = s.slow[0]; } else if (fire) { r.slowT[j] = T + 3; r.slowV[j] = .85; }
        if (s.vuln && (brief || !e.due[j])) { r.vulnT[j] = Math.max(r.vulnT[j], T + Math.round(s.vuln[1] * 30)); r.vulnV[j] = s.vuln[0]; }
        if (s.pull && d > 2.5 && r.st[j] < ST.AIR) { e.o.pullT = T; const v = s.pull / N * 2.4, tw = .7; g.fix(r.nx[j] - (dx / d - dz / d * tw) * v, r.nz[j] - (dz / d + dx / d * tw) * v, r.x[j], r.z[j], .6); r.nx[j] = g.tx; r.nz[j] = g.tz; }       // 소용돌이: 돌면서 가운데로 빨려 든다
        if (!e.due[j]) { const u = d / R, q = rand(r.seed, e.t0, j, 80); e.due[j] = !fell || shut ? 9999 : e.hush ? e.hush + 1 + Math.round(u * 7) : s.pull ? T0 + 8 + Math.round(u * (N - T0) * .6) : s.stun ? T0 + 14 + Math.round(q * Math.max(0, N - T0 - 20) * .9) : Math.max(T0, Math.round(u * SK.spread)) + Math.round(q * 5); if (!fell) { e.m++; this.daunt(e, r.sqs[r.sq[j]], 1 / Math.max(3, r.sqs[r.sq[j]].n0 * .34)); } }
      }
      if (e.due[j] > 0 && T0 >= e.due[j]) { if ((!e.hush || inn) && !e.hits[j] && r.dmgA[j] <= 900) { away(dx, dz, Math.max(1, d)); this.hit(e, j, WAY.x, WAY.z); } e.due[j] = -1; }
    }
    for (const f of this.foes(e)) if (Math.hypot(f.x - x, f.z - z) < R) {
      if (T0 > e.hush) this.duel(e, f, 1.6 / Math.max(1, N - e.hush), x, z); else if (!(e.root.met & 1 << f.idx)) { e.root.met |= 1 << f.idx; this.mar(e, f, true); this.stop(e, f, s.foeStun); }
      if (s.slow) { f.slowT = Math.max(f.slowT, T + 4); f.slowV = 1 - (1 - s.slow[0]) * SK.soft; } if (brief) { f.vulnT = Math.max(f.vulnT, T + Math.round(s.vuln[1] * 30)); f.vulnV = s.vuln[0]; }
    }
    if (e.evN && T - e.evT >= 6) this.say(e, e.lx ?? x, e.lz ?? z, 2.7);
  }
  // 물결이 지나간 뒤 타는 땅: 그 위에 남거나 들어선 사람이 탄다
  smolder(e, T) {
    const h = e.h, H = h.w / 2; this.reap(e, e.x, e.z, Math.hypot(h.L, H), (dx, dz) => { const a = dx * e.dx + dz * e.dz; return a > 0 && a < h.L && Math.abs(dx * -e.dz + dz * e.dx) <= H; }, away); if (e.evN && T - e.evT >= 6) this.say(e, e.lx, e.lz, 2.7);
  }

  // 우리 병사 돕기: 함께 싸우는 장수와 그 병사들도 같이 받는다(글과 그림이 말하는 '우리 병사'는 우리 편 모두다). 적힌 배수와 초를 그대로 쓴다. 다시 일어나는 것은 제 병사뿐이고, all이면 함께 나선 장수의 병사도 일어난다
  aid(e, h) {
    const { r } = this, o = e.o, T = r.tick, all = r.squads[o.team].filter(S => !S.exit && S.n > 0), mine = all.filter(S => S.k === o.k);
    for (const S of all) S.morale = Math.min(100, S.morale + (h.morale || 0) * e.pow);
    if (h.dur) for (const q of r.off[o.team]) if (q === o || (!q.out && !q.absent)) q.buffs[e.id] = { t1: T + Math.round(h.dur * 30), atk: h.atk || 1, def: h.def || 1, speed: h.speed || 1, charge: h.charge || 1, steady: h.steady || 0 };
    if (h.speed) for (const S of all) S.stamina = Math.min(100, S.stamina + 25);
    if (h.revive) {
      const dead = []; for (let i = 0; i < r.n; i++) if (r.team[i] === o.team && r.st[i] === ST.DEAD && !r.guest[i] && (h.all || r.sqs[r.sq[i]].k === o.k)) dead.push(i);
      const far = i => Math.hypot(r.x[i] - o.x, r.z[i] - o.z) + rand(r.seed, T, i, 81) * 24; dead.sort((a, b) => far(a) - far(b) || a - b);
      for (const i of dead.slice(0, Math.round(dead.length * h.revive))) { const k = r.sqs[r.sq[i]].k; r.revive(i, k === o.k ? mine : all.filter(S => S.k === k)); e.n++; }
    }
  }
  // 장수 혼자 받는 힘. rage: 그동안 벨 때마다 더 세진다. 끝나는 tick을 돌려준다
  own(e, h, dur = h.dur) { const o = e.o; return (o.buffs[e.id] = { t1: this.r.tick + Math.round(dur * 30), own: { atk: h.atk || 1, quick: h.quick || 1, speed: h.speed || 1, def: h.def || 1, mow: h.mow || 1 }, rage: e.s.rage || null, n0: o.kills, frenzy: e.s.frenzy || 0, reach: e.s.reach || 1, bore: e.s.bore || 0, ram: e.s.ram || 0 }).t1; }
  tickBuffs(o) {
    const T = this.r.tick; let any = false, den = 1; for (const k in o.buffs) { if (o.buffs[k].t1 <= T) delete o.buffs[k]; else any = true; } for (const q of this.zones) if (q.team === o.team && Math.hypot(o.x - q.x, o.z - q.z) < q.r) den = Math.min(den, q.def);
    if (!any) { if (o.bf.on) o.bf = { atk: 1, def: 1, press: 1, speed: 1, charge: 1 }; o.own = den < 1 ? { atk: 1, quick: 1, speed: 1, def: den } : NOOWN; return; }
    const b = { atk: 1, def: 1, press: 1, speed: 1, charge: 1, steady: 0, on: true }, w = { atk: 1, quick: 1, speed: 1, def: den }; o.own = w;                 // bf는 장수와 병사가 함께, own은 장수 혼자(힘 돋우기)
    for (const k in o.buffs) { const v = o.buffs[k]; if (v.own) { if (v.reach > 1) w.reach = v.reach; if (v.bore) w.bore = v.bore; if (v.ram) w.ram = v.ram; w.atk *= v.own.atk * (1 + v.frenzy * (1 - o.hp / o.hpMax)) * (v.rage ? 1 + Math.min(v.rage[1], (o.kills - v.n0) * v.rage[0]) : 1); w.quick *= v.own.quick; w.mow = (w.mow || 1) * (v.own.mow || 1); w.speed *= v.own.speed; w.def *= v.own.def; continue; } b.atk *= v.atk; b.def *= v.def; b.speed *= v.speed; b.charge *= v.charge; if (v.steady) { b.steady = 1; b.press *= 1.8; } if (v.atk > 1) b.press *= 1.25; } o.bf = b;
  }
  // 깃발의 둘레(zone): 그 안에 선 우리 병사는 덜 다친다
  shelter(T) { const { r } = this; this.zones = this.zones.filter(q => T < q.t1); for (const q of this.zones) for (let i = 0; i < r.n; i++) if (r.team[i] === q.team && r.hp[i] > 0 && (r.x[i] - q.x) ** 2 + (r.z[i] - q.z) ** 2 < q.r * q.r && !(T < r.guardT[i] && r.guardV[i] < q.def)) { r.guardT[i] = T + 2; r.guardV[i] = q.def; } }
}
