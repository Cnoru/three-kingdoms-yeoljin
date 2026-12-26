// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 전투 효과 전체. 늘 보이는 싸움, 화살, 무기의 궤적, 용과 호랑이, 무장기 24개, 군사기, 명령 표시.
//   const fx = await FX.create(gfx, { heightAt });      처음 한 번. 셰이더까지 미리 데워 둔다
//   fx.setGround(heightAt, waterAt); fx.clear();        전투(구역 묶음)가 바뀔 때. waterAt이 있으면 물 위에서 먼지 대신 물보라가 인다. { snow: 1 }이면 흙먼지가 눈가루로 바뀐다
//   fx.arrows(round, 보여 줄 tick, 구역 x); fx.update(dt, real);  매 프레임. dt는 느려지거나 0이 된 싸움 시간, real은 진짜 시간
// 태어날 때 숫자만 적어 넣고 움직임은 그래픽카드가 계산하므로, 부르는 쪽은 언제든 마음껏 불러도 된다.
// 층: 땅 자국(10~15) → 눕는 알갱이 low(14) → 먼지 soft(30) → 화살(31) → 불 fire(34) → 큰 모양(38~46) → 불꽃 glow(50)
import * as THREE from 'three';
import { GU } from '../paint.js';
import { loadTexture } from '../gfx.js';
import { F, R, S, WIND, TAU, bakeGround, groundAt, wetAt, loadSheets, frameAxes, rgb, rnd, rr, rs, reseed, clamp01, smooth, SEASON, pen } from './core.js';
import { Bits, like } from './bits.js';
import { Pieces } from './piece.js';
import { defineMarks } from './marks.js';
import { defineForms } from './forms.js';
import { Bolts } from './bolts.js';
import { Solids, ArrowSet } from './solids.js';
import { Riders } from './riders.js';
import { Trails } from './trails.js';
import { G } from './matter.js';
import * as M from './melee.js';
import { Hits, defineHits, defineBolt } from './hits.js';
import { CAST, HIT, timing, windUp, rowOf, lob, areaOf, areaAt, edge } from './skills.js';
import { tactic, order } from './tricks.js';
import { breach, spur } from './breach.js';
import { BASE, basic, define as defineMoves, kit } from './moves.js';
import { CAST as KIT, HITS, MOVE, READY, defineKits } from './kits.js';
import { load as loadArms, pics as armPics } from './kits-f.js';
import { EVENT, States, define as defineStates, smokePop } from './states.js';
import { define as defineFlight } from './flight.js';
import { Tells, define as defineTells } from './tells.js';
import { rich, MORE, define as defineUlts } from './ults.js';
import { load as loadAzure, pics as azurePics } from './azure.js';
import * as FOES from './foes.js';
import { ASSETS } from '../../root.js';

const TEAM = [[1, .86, .58], [1, .70, .56]];                // 무기 궤적의 물들임: 우리 편은 금빛, 적은 붉은빛
const NONE = Object.freeze({ freeze: 0, flash: .05, shake: .1, slow: 0, slowT: 0, windup: WIND / 30 });
const aidAs = k => { const q = k.role === 'aid' && k.shape.k === 'aid' ? k.shape : k.aid; return !q ? '' : q.revive ? 'indeok' : q.def < 1 ? 'cheolbyeok' : q.speed > 1 ? 'jilpung' : q.atk > 1 ? 'gomu' : ''; };   // 군사를 돕는 무장기가 병사들 위에 보일 표시
const PASSING = new Set(['hochi']);      // 호랑이가 몸을 따라 달려드는 무장기
const STRIP = new Set(['star', 'converge', 'lanes', 'cross', 'zig', 'back']);      // 길이 여러 갈래인 것은 테를 앞머리에만 잠깐 긋는다(다 그으면 널빤지로 보인다)
const EDGED = new Set(['arc', 'ring', 'line', 'dash', 'fan', 'rain', 'field']), STRUCK = new Set(['land', 'turn', 'zig', 'strike', 'bolt', 'storm', 'barrage', 'wall', 'back', 'push', 'shot', 'gust', 'swing', 'smash', 'lob', 'star1', 'flood', 'flit', 'burst', 'quake', 'cross', 'lanes', 'snake', 'curve', 'converge', 'star', 'slit', 'belt', 'orbit']), LATE = new Set(['geumswae', 'wolhamu']);      // 때리는 순간의 테: 쓰는 순간에 치는 것, 사건이 알려 줄 때 치는 것, 먼저 묶고 나중에 치는 것
const flameBig = like(G.flame, { s0: 3.0, s1: 5.4 });

// 이어지는 그림 하나: 조각 몇 개를 빌려 쓰고 끝나면 돌려준다. clock 0 싸움 시계, 1 진짜 시계
class Show {
  constructor(P, L, t0, life, fn, clock) { this.P = P; this.L = L; this.t0 = t0; this.life = life; this.fn = fn; this.clock = clock; this.dead = false; this.fen = pen.now; for (const p of L) p.show = this; }
  drop(p) { this.dead = true; for (const q of this.L) if (q !== p) this.P.give(q); }     // 자리가 모자라 다른 그림이 가져갔다
}

export class FX {
  static async create(gfx, { heightAt = () => 0, waterAt = null, path = ASSETS + 'fx/', warm = true } = {}) {
    const f = new FX(), s = gfx.scene; f.gfx = gfx; await loadSheets(path); f.setGround(heightAt, waterAt);
    f.low = new Bits(s, 900, 14, { seg: 6 }); f.soft = new Bits(s, 4600, 30, { pull: .5 }); f.fire = new Bits(s, 2800, 34, { pull: .8 }); f.glow = new Bits(s, 5600, 50, { pull: 1.6 });
    f.P = new Pieces(s); defineMarks(f.P); defineForms(f.P); defineMoves(f.P); defineKits(f.P); defineUlts(f.P); defineStates(f.P); defineFlight(f.P); defineTells(f.P); defineHits(f.P); defineBolt(f.P); f.bolts = new Bolts(s, 128); f.so = new Solids(s); f.ri = new Riders(s, 96); f.ar = new ArrowSet(s, 1500); f.sa = new ArrowSet(s, 760); f.tr = new Trails(s);
    f.pools = [f.low.pool, f.soft.pool, f.fire.pool, f.glow.pool, f.so.small, f.so.wood, f.so.big, f.ri.pool, f.bolts.pool]; f.hits = new Hits(f, s); f.states = new States(f); f.tells = new Tells(f); await Promise.all([f.pictures(path), f.letter(), f.ri.load(), loadAzure(path), loadArms(path), FOES.load?.(path)?.catch(() => null)]); if (warm) await f.warm(); f.clear(); return f;
  }
  constructor() {
    this.auto = true; this.watch = new M.Watch(); this.shows = []; this.soon = []; this.base = 0; this.ox = 0;
    this.que = Array.from({ length: 12 }, () => ({ on: false, id: '', stage: 1, size: 1, echo: 0, slot: 0, x: 0, z: 0, ax: 0, az: 0, team: 0, off: 0, tick: 0, round: null, at: 0 })); this.qi = 0;
    this.fields = Array.from({ length: 40 }, () => ({ on: false, el: '', x: 0, z: 0, r: 0, t0: 0, t1: 0, a: 0, b: 0, c: 0 })); this.fi = 0;
    this.E = { x: 0, y: 0, z: 0, r: 1, n: 0, ux: 0, uz: 0, id: '' }; this.src = [{ x: 0, z: 0 }, { x: 0, z: 0 }]; this.W = { x: 0, z: 0, st: '' }; this.mid = { x: 0, z: 0 };
    this.round = null; this.tk = 0; this.seenF = new Array(64).fill(null); this.sf = 0; this.ploy = [null, null]; this.last = 0; this.pic = { dragon: [], tiger: [] }; this.fens = new Map(); this.turnB = 0; this.lastId = '';
    this.aids = [0, 1].map(() => ({ gomu: { t: -1, a: 0 }, cheolbyeok: { t: -1, a: 0 }, jilpung: { t: -1, a: 0 }, indeok: { t: -1, a: 0 } }));
  }
  get now() { return F.uT.value; }
  h(x, z) { return groundAt(x, z); }
  wet(x, z) { return wetAt(x, z); }
  setGround(heightAt, waterAt = null, { snow = 0, land = null } = {}) { SEASON.snow = +snow || 0; F.uSnow.value = SEASON.snow; bakeGround(heightAt, waterAt, { snow, land }); }
  // 용과 호랑이 그림(없어도 된다)과 깃발에 쓸 글자
  async pictures(path) { for (const k of ['dragon', 'tiger']) for (const n of [1, 2]) { const t = await loadTexture(`${path}${k}-${n}.webp`, { repeat: false, aniso: 4 }); if (t) this.pic[k].push({ t, a: t.image.height / t.image.width }); } }
  async letter(ch = '仁') { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); try { await Promise.race([document.fonts.load('200px "Yuji Boku"', ch), new Promise(ok => setTimeout(ok, 2500))]); } catch { /* 글꼴이 없으면 바탕 글꼴로 */ } g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#fff'; g.font = '206px "Yuji Boku", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 128, 136); this.glyph = new THREE.CanvasTexture(c); this.glyph.colorSpace = THREE.NoColorSpace; }

  // dt: 싸움 시간(느려지면 작아지고 멈추면 0). real: 진짜 흐른 시간. 안 주면 스스로 잰다. 싸움을 멈춘 동안 real이 0이어도 화면의 시계가 가면 명령 표시는 움직인다
  update(dt, real) {
    if (real === undefined) { const n = performance.now(); real = Math.min(.05, Math.max(0, (n - this.last) / 1000)); this.last = n; }
    const g = GU.uTime.value, ran = Math.max(0, Math.min(.05, g - (this.gt ?? g))); this.gt = g; F.uT.value += dt; F.uR.value += Math.max(real, ran); const T = F.uT.value; frameAxes(this.gfx.camera);
    for (const q of this.que) if (q.on && (q.round && q.round === this.round ? this.tk >= q.tick - .4 : T >= q.at)) { q.on = false; this.strike(q); }
    if (this.soon.length) for (let i = 0; i < this.soon.length; i++) { const e = this.soon[i]; if (T >= e.at) { this.soon[i--] = this.soon[this.soon.length - 1]; this.soon.pop(); pen.now = e.fen; try { e.fn(); } catch (err) { console.error('효과가 잘못됐어요', err); } pen.now = null; } }
    for (let i = 0; i < this.shows.length; i++) { const s = this.shows[i], d = s.clock ? real : dt; if (!s.dead) { const t = (s.clock ? F.uR.value : T) - s.t0; if (t < s.life) try { pen.now = s.fen; if (d > 0) s.fn(Math.max(0, t), d); continue; } catch (err) { console.error('효과가 잘못됐어요', err); } finally { pen.now = null; } for (const p of s.L) this.P.give(p); } this.shows[i--] = this.shows[this.shows.length - 1]; this.shows.pop(); }
    if (dt > 0) for (const e of this.fields) if (e.on) this.burn(e, dt);
    this.sa.tk.value = T * 30; this.sa.trim(T * 30); for (const p of this.pools) p.flush(); this.ar.flush(); this.sa.flush(); this.tr.flush();
  }
  clear() {
    F.uT.value = 0; F.uR.value = 0; this.last = performance.now(); for (const p of this.pools) p.clear(); this.P.clear(); for (const L of Object.values(this.so.props)) for (const p of L) this.P.give(p); this.shows.length = this.soon.length = 0; this.fens.clear(); pen.now = null; this.ar.clear(); this.sa.clear(); this.tr.clear(); this.watch.clear(); this.hits?.clear(); this.states?.clear(); this.tells?.clear(); for (const q of this.que) q.on = false; for (const e of this.fields) e.on = false; for (const a of this.aids) for (const k in a) a[k].t = -1; this.round = null; this.ploy[0] = this.ploy[1] = null; this.tk = 0; this.seenF.fill(null); reseed(20481);
  }

  // ───────── 큰 그림을 빌려 쓰는 법(skills.js, melee.js, tricks.js가 부른다)
  piece(name) { return this.P.take(name); }
  // fn(지난 시간, 흐른 시간)을 매 프레임 부르고 life초 뒤에 조각을 돌려준다
  run(L, life, fn, wait = 0, clock = 0) { const s = new Show(this.P, L, (clock ? F.uR.value : F.uT.value - this.base) + wait, life, fn, clock); this.shows.push(s); fn(Math.max(0, clock ? 0 : this.base), 0); return s; }
  // 한 번 찍고 스스로 사라지는 그림. hold초까지 그대로 있다가 life초에 걸쳐 사라진다
  stamp(name, x, z, dx, dz, { box = null, P = null, Q = null, life = 1, hold = life * .45, wait = 0, seed, alpha = 1, clock = 0 } = {}) {
    const go = () => { const p = this.P.take(name), u = p.u; if (box) p.at(x, z, dx, dz, ...box); else p.at(x, z, dx, dz); if (P) u.uP.value.set(P[0] ?? 0, P[1] ?? 0, P[2] ?? 0, P[3] ?? 0); if (Q) u.uQ.value.set(Q[0] ?? 0, Q[1] ?? 0, Q[2] ?? 0, Q[3] ?? 0); u.uLife.value = life; u.uAlpha.value = alpha; if (seed !== undefined) u.uSeed.value = seed; this.run([p], life, t => p.t(t, smooth(hold, life, t)), 0, clock); };
    if (wait > 0) this.later(wait, go); else go();
  }
  later(wait, fn) { this.soon.push({ at: F.uT.value - this.base + wait, fn, fen: pen.now }); }
  // 무장기를 쓴 장수가 지금 서 있는 자리(화면에 보이는 때에 맞춰)
  whereIs(c) { const r = this.round, o = r?.off?.[c.team]?.[c.off]; if (!o) return null; const k = clamp01(this.tk - r.tick + 1), w = this.W, px = o.px ?? o.x, pz = o.pz ?? o.z; w.x = px + (o.x - px) * k + this.ox; w.z = pz + (o.z - pz) * k; w.st = o.st; const a = this.seat?.(c.team, c.off); if (a) w.x += a.push || 0; const h0 = a ? a.ph || 0 : o.h || 0, h1 = a ? a.hh || 0 : o.h || 0; w.h = h0 + (h1 - h0) * k; return w; }
  // 한 편 군사의 한가운데
  middle(t) { const r = this.round, m = this.mid; let n = 0; m.x = m.z = 0; if (r?.st) for (let i = 0; i < r.n; i++) if (r.team[i] === t && r.st[i] < 6) { m.x += r.x[i]; m.z += r.z[i]; n++; } if (n) { m.x = m.x / n + this.ox; m.z /= n; } else m.x = this.ox + (t ? 20 : -20); return m; }

  // ───────── 싸움의 잔 효과(그림은 melee.js)
  dust(x, z, s = 1) { M.dust(this, x, z, s); }
  foot(x, z, vx, vz) { M.foot(this, x, z, vx, vz); }
  step(x, z, vx, vz, cav) { M.step(this, x, z, vx, vz, cav); }
  clash(x, y, z, n = 3) { M.clash(this, x, y, z, n); }
  splash(x, z, s = 1) { M.splash(this, x, z, s); }
  inkHit(x, y, z, dx = 1, dz = 0, s = 1) { this.safe(M.inkHit, x, y, z, dx, dz, s); }
  bleed(x, y, z, dx, dz, n, k) { M.bleed(this, x, y, z, dx, dz, n, k); }
  fall(x, z, s = 1) { M.fall(this, x, z, s); }
  debris(x, y, z, dx = 0, dz = 0, s = 1, t = 0) { M.debris(this, x, y, z, dx, dz, s, t); }
  toss(k, t, x, y, z, vx, vy, vz, size, lift, life) { M.toss(this, k, t, x, y, z, vx, vy, vz, size, lift, life); }
  rise(x, z) { M.rise(this, x, z); }
  // 십면매복으로 막힌 길을 뚫는다. s 나가는 쪽(-1|1), colour 숨어 있던 편의 깃발 색 [r,g,b]
  spur(x, z, s) { this.safe(spur, x, z, s); }
  breach(x, z, s, colour) { this.safe(breach, x, z, s, colour); }
  charge(x, z, dx = 1, dz = 0, p = 1) { M.charge(this, x, z, dx, dz, p); }
  down(x, z, team = 0) { M.down(this, x, z, team); }
  // 땅에 퍼지는 명령 표시. kind: hold advance charge retreat, (x, z) 앞줄 가운데, w 폭(m), dir 적 쪽(1이나 -1)
  order(kind, x, z, w = 24, dir = 1, over = 1) { this.safe(order, kind, x, z, w, dir, over); }
  // 군사기 { id, team, x, z, at: 화공의 불이 붙을 자리 [[x, z, 몇 초 뒤], …] }(x는 세계 좌표)
  tactic(e) { this.safe(tactic, e); }
  revive(t, team) { this.aids[team ? 1 : 0].indeok.t = F.uT.value + 1.6; }

  // ───────── 화살과 병사들. 매 프레임 한 번. ox는 구역이 놓인 x
  arrows(round, tick, ox = 0, bow = null) {
    if (round !== this.round) { this.round = round; this.ploy[0] = this.ploy[1] = null; } this.tk = tick; this.ox = ox; const ar = this.ar; ar.sync(round, tick + 1, ox, groundAt, bow);      // 맞는 틱의 일이 보이는 바로 그 프레임에 화살이 닿게 한 틱 앞선다
   
    while (ar.landN > 0) { const j = --ar.landN * 3, x = ar.landQ[j], z = ar.landQ[j + 1], t = ar.landQ[j + 2]; this.soft.put(G.crown, t, x, this.h(x, z) - .05, z, 0, 0, 0, rr(.28, .5)); }
    if (this.auto && round.st) {
      this.watch.look(this, round, ox, tick); const dt = F.uT.value - (this.lastA ?? 0); this.lastA = F.uT.value; this.states?.look(round, ox, tick, dt > 0 && dt < .2 ? dt : 0); this.tells?.look(round, ox); if (dt > 0 && dt < .2) for (let t = 0; t < 2; t++) M.cheer(this, round, ox, t, this.aids[t], dt);
      for (let t = 0; t < 2; t++) { const q = round.brain?.[t]?.trick; if (q && !this.ploy[t] && tick >= q.at) { this.ploy[t] = q; if (tick < q.at + 12) tactic(this, { id: q.id, team: t, x: this.spot(q, 0) + ox, z: this.spot(q, 1), at: q.fires?.map(f => [f.S.cx + ox, f.S.cz, (f.t0 - tick) / 30]) }); } }
    }
    const L = round.fields; if (L) for (let i = 0; i < L.length; i++) { const q = L[i]; if (this.seenF.includes(q)) continue; this.seenF[this.sf = (this.sf + 1) % 64] = q; let on = false; for (const e of this.fields) if (e.on && e.el === q.el && Math.hypot(e.x - q.x - ox, e.z - q.z) < 1.5) on = true;
      for (const c of this.que) if (c.on && kit(c.id, c.stage)?.shape.k === 'field' && Math.hypot(c.ax - q.x - ox, c.az - q.z) < 1.5) on = true; if (!on) this.field(q.el, q.x + ox, q.z, q.r, Math.max(.2, (q.t1 - tick) / 30), 0, q.small); }
  }
  spot(q, k) { const S = q.fires; if (!S?.length) return 0; let v = 0; for (const f of S) v += k ? f.S.cz : f.S.cx; return v / S.length; }

  // ───────── 무기의 궤적. 휘두르는 동안 매 프레임. 손잡이 쪽(g)과 날 끝(t)의 세계 좌표
  // colour: 편 번호(0, 1)나 색, width: 날 끝에서 손잡이 쪽으로 칠할 폭(m). trail(id, gripVec3, tipVec3, colour, width)로도 부를 수 있다
  trail(id, gx, gy, gz, tx, ty, tz, colour = 0, width = 1.5, life = .30, back = 0) {
    if (typeof gx === 'object') { const g = gx, t = gy; colour = gz ?? 0; width = tx ?? 2.2; gx = g.x; gy = g.y; gz = g.z; tx = t.x; ty = t.y; tz = t.z; }
    this.tr.add(id, gx, gy, gz, tx, ty, tz, colour === 0 || colour === 1 ? TEAM[colour] : rgb(colour), width, life, back);
  }

  // ───────── 무장기
  // 준비 동작. 돌려주는 값: { freeze 늘 0, flash 0~.12, shake 0~.43, slow 늘 0, slowT 늘 0, windup 터질 때까지의 싸움 시간(초) }
  castStart(id, x, z, ax, az, team = 0, stage = 1, size = 1) { const k = kit(id, stage, size); if (!k) return NONE; let dx = ax - x, dz = az - z; const l = Math.hypot(dx, dz) || 1; this.lastId = id; const s = k.shape.range, q = s && l > s ? s / l : 1; windUp(this, id, k, x, z, dx / l, dz / l, team ? 1 : 0, x + dx * q, z + dz * q); if (READY[id]) { let off = 0, d = 1e9; this.round?.off?.[team ? 1 : 0]?.forEach((o, i) => { const e = Math.hypot(o.x + this.ox - x, o.z - z); if (!o.out && e < d) { d = e; off = i; } }); this.safe(READY[id], { x, z, dx: dx / l, dz: dz / l, ax: x + dx * q, az: z + dz * q, k: k.shape, team: team ? 1 : 0, off, art: k, id, stage, size }); } return timing[k.role] || timing.aid; }
  // 호랑이나 용이 스쳐 지나가는 그림: 무장기마다 제 모습이 생긴 뒤로는 제 이름에 짐승이 든 것(PASSING)에서만 나온다. 장수의 뒤를 따라오다 터진 뒤 .3초 안에 흩어진다
  beast(kind, x, z, ax, az, team = 0, { id = this.lastId, off = 0, stage = 1 } = {}) {
    const L = this.pic[kind]; if (!L?.length || !PASSING.has(id)) return; const cam = this.gfx.camera, c = L[this.turnB++ % L.length], T0 = WIND / 30, T = T0 + .3, who = { team: team ? 1 : 0, off }; let dx = ax - x, dz = az - z; const l = Math.hypot(dx, dz); if (l < .5) { dx = team ? -1 : 1; dz = 0; } else { dx /= l; dz /= l; }
    const p = this.P.take('beast').at(x, z, dx, dz, 0, 0, 1, 1), row = rowOf(id, kit(id, stage)), y = this.h(x, z); p.u.uMap.value = c.t;
    this.run([p], T, t => { const d = Math.hypot(cam.position.x - x, cam.position.y - y - 6, cam.position.z - z), q = t / T, H = Math.min(4.2, Math.tan(cam.fov * Math.PI / 360) * d * cam.aspect * .24) * (stage > 1 ? 1.24 : 1), h = H * c.a, w = this.whereIs(who); if (w) p.at(w.x, w.z, dx, dz, 0, 0, 1, 1); p.t(t, smooth(T0 * .7, T, t)).P(1.4 * (1 - (1 - q) ** 1.7) - 3 - H, H, h, 2.4 + h).Q(.16 - .30 * q, row, .12, 1); p.u.uAlpha.value = .86 * smooth(0, .07, t); });
  }
  // 터지는 그림. 부르는 즉시가 아니라 준비 동작이 끝나는 tick에 맞춰 시작한다
  // stage 강화 단계, echo 같은 무장기가 또 한 번 칠 때 몇 번째인지(처음은 0), slot 자리
  release(id, x, z, ax, az, team = 0, wait = WIND, stage = 1, echo = 0, slot = 0, size = 1) {
    if (!kit(id, stage)) return NONE; const q = this.que[this.qi = (this.qi + 1) % this.que.length], r = this.round; q.on = true; q.id = id; q.stage = stage; q.size = size || 1; q.echo = echo; q.slot = slot; q.x = x; q.z = z; q.ax = ax; q.az = az; q.team = team ? 1 : 0; q.round = r; q.tick = r ? (r.tick ?? this.tk) + wait : 0; q.at = F.uT.value + wait / 30; q.off = 0;
    const O = r?.off?.[q.team]; if (O) { let d = 1e9; O.forEach((o, i) => { const e = Math.hypot(o.x + this.ox - x, o.z - z); if (!o.out && e < d) { d = e; q.off = i; } }); } return NONE;
  }
  cancel(team, id) { this.tells?.halt(team, id); for (const q of this.que) if (q.team === (team ? 1 : 0) && (id === undefined || q.id === id)) q.on = false; }   // 준비하던 장수가 쓰러졌거나(그 편의 모두) 맞아서 끊겼을 때(그 무장기만)
  strike(q) {
    // 준비하는 동안에도 장수는 달린다. 계산이 치기 시작한 자리와 쪽을 그대로 읽어서, 그린 자리와 쓰러지는 자리가 어긋나지 않게 한다
    const k = kit(q.id, q.stage, q.size), H = q.round === this.round ? q.round?.magic?.list?.findLast(e => e.id === q.id && e.team === q.team && e.o.k === q.off && (e.wave | 0) === (q.echo | 0)) : null; if (H) { q.x = H.x + this.ox; q.z = H.z; q.ax = H.ax + this.ox; q.az = H.az; }
    let dx = H ? H.dx : q.ax - q.x, dz = H ? H.dz : q.az - q.z; const l = Math.hypot(dx, dz); if (l < .3) { dx = q.team ? -1 : 1; dz = 0; } else { dx /= l; dz /= l; } this.base = q.round && q.round === this.round ? Math.max(0, this.tk - q.tick) / 30 : Math.max(0, F.uT.value - q.at);
    const c = { x: q.x, z: q.z, dx, dz, ax: q.ax, az: q.az, k: k.shape, team: q.team, off: q.off, art: k, id: q.id, stage: q.stage, size: q.size, echo: q.echo, slot: q.slot }, sr = this.src[q.team]; sr.x = q.x; sr.z = q.z; const f0 = areaOf(k.shape, q.x, q.z, dx, dz, q.ax, q.az); this.fens.set(q.team + q.id, f0); pen.now = f0; if (f0 && k.kills > 0 && EDGED.has(k.shape.k)) this.safe(edge, f0, rowOf(q.id, k), { v: k.shape.L && !k.late ? k.shape.v : 0, wait: LATE.has(q.id) ? k.stun || 0 : k.rake ? k.rake : k.late ? k.shape.L / k.shape.v + k.late : 0, stay: k.shape.k === 'rain' ? .6 : .42 }); if (k.shape.k === 'field' && k.el === 'fire') this.field('fire', q.ax, q.az, k.shape.r, k.shape.dur, 0, 0);
    const f = KIT[q.id] || CAST[q.id] || basic; if (q.stage > 1 && q.slot === 3) this.safe(rich, c, f, q.id); else this.safe(f, c, q.id); this.base = 0; pen.now = null; if (q.echo) return; const A = this.aids[q.team][aidAs(k)] || (k.shape.k === 'aid' ? this.aids[q.team][q.id] : null); if (A) A.t = F.uT.value + ((k.role === 'aid' ? k.shape.dur : k.aid?.dur) || k.shape.dur || 1.6);
  }
  // 무장기의 사건 하나(battle의 것을 그대로, x가 들어가는 값만 세계 좌표). 그림은 kits-*.js, 없으면 moves.js와 states.js의 바탕
  move(e) { const f = MOVE[e.t]?.[e.skill] || BASE[e.t] || EVENT[e.t]; const k = f && kit(e.skill, e.stage, e.size); if (!k) return; const key = (e.team ? 1 : 0) + e.skill, a = areaAt(e, k, this.fens.get(key)); if (a) this.fens.set(key, a);
    this.states?.note(e); pen.now = a; if (a && k.kills > 0 && STRUCK.has(e.t)) this.safe(edge, a, rowOf(e.skill, k), { v: e.t === 'zig' || e.t === 'back' ? k.shape.v : e.t === 'slit' ? e.W * 4 : e.v || 0, stay: e.t === 'bolt' || e.t === 'flit' ? .30 : STRIP.has(e.t) ? .17 : .42, alpha: e.t === 'bolt' ? .8 : e.t === 'star' || e.t === 'converge' ? .6 : 1, wait: e.t === 'lob' ? (e.t1 - e.t0) / 30 : 0 }); this.safe(f, e); const m = e.stage > 1 && MORE[e.t]?.[e.skill]; if (m) this.safe(m, e); pen.now = null; }
  // 싸우는 장수 i(0~3)의 몸 가운데(세계 좌표). 자리를 안 주면 없는 것으로 친다
  men(i, x, y, z) { const v = F.uMen.value[i]; if (v) x === undefined ? v.w = 0 : v.set(x, y, z, 1); }
  // (x, z) 위로 화면 위쪽 판에 가리지 않고 보이는 높이(땅에서 m). k는 화면 가운데에서 위쪽 판까지(절반 높이가 1)
  roof(x, z, k = .72) { const c = this.gfx.camera, p = c.position, U = F.uCamU.value, W = F.uCamF.value, t = Math.tan(c.fov * Math.PI / 360) * k, dx = x - p.x, dy = this.h(x, z) - p.y, dz = z - p.z; return (t * (dx * W.x + dy * W.y + dz * W.z) - (dx * U.x + dy * U.y + dz * U.z)) / Math.max(.2, U.y - t * W.y); }
  puffAway(x, z, k = 1) { this.safe(smokePop, x, z, k, 8); }      // 분신이 사라지는 연기
  // 그림 하나가 잘못되어도 싸움은 멈추지 않는다
  safe(f, ...a) { try { f(this, ...a); } catch (err) { console.error('효과가 잘못됐어요', a[0]?.skill || a[1], err); } }
  // 맞은 자리 하나하나(battle의 'hit' 사건을 그대로. x는 세계 좌표)
  hit(e) { const k = kit(e.skill, e.stage, e.size); if (!k || k.role === 'aid') return; const E = this.E; E.x = e.x; E.z = e.z; E.y = this.h(e.x, e.z); E.r = e.r || 2; E.n = e.n | 0; E.id = e.skill; E.stage = e.stage || 1; E.k = k.shape; const o = this.src[e.team ? 1 : 0]; let ux = e.x - o.x, uz = e.z - o.z; const ul = Math.hypot(ux, uz); if (ul < .5) ux = uz = 0; else { ux /= ul; uz /= ul; } E.ux = ux; E.uz = uz; E.team = e.team; const f = HITS[e.skill] || HIT[k.el]; if (f) { pen.now = this.fens.get((e.team ? 1 : 0) + e.skill) || null; this.safe(f, E); pen.now = null; } }

  // 타는 땅. wait초 뒤부터 dur초 동안(홀리는 안개는 CAST.hyeonhok이 그린다)
  field(el, x, z, r, dur, wait = 0, small = 0) {
    if (el !== 'fire') return; const e = this.fields[this.fi = (this.fi + 1) % this.fields.length]; e.on = true; e.el = el; e.x = x; e.z = z; e.r = r; e.t0 = F.uT.value + wait; e.t1 = e.t0 + dur; e.a = e.b = e.c = 0; e.small = small; e.fen = pen.now; if (small) return;
    this.later(wait, () => { const p = this.P.take('burnt').at(x, z, 1, 0, 0, 0, r * 1.3, r * 1.3); this.run([p], dur + 2.8, t => p.t(t, smooth(dur + .4, dur + 2.8, t)).P(r, 1 - (1 - clamp01(t / .5)) ** 2.4, R.fire, 1 - smooth(dur - .7, dur + .9, t))); });
  }
  burn(e, dt) {
    const now = F.uT.value; if (now < e.t0) return; const left = e.t1 - now; if (left <= 0) { e.on = false; return; } pen.now = e.fen; const { x, z, r } = e, q = Math.min(1, left / .9 + .12), rim = r * (e.small ? 2.2 : 5.0 * Math.max(1, r / 15)) * q, small = e.small, K = r > 20 ? 1.3 : 1;
    for (e.a += dt * rim; e.a >= 1; e.a--) { let a = rnd() * TAU; const in_ = rnd() < .42, d = r * (in_ ? Math.sqrt(rnd()) * .8 : rr(.84, 1.02)), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; this.fire.put(in_ && !small && rnd() < .5 ? flameBig : G.flame, 0, X, this.h(X, Z) - .12, Z, 0, 0, 0, (small ? rr(.64, 1.02) : (a = rnd()) < .16 ? rr(1.2, 1.75) : a < .55 ? rr(.32, .62) : rr(.6, 1.05)) * K); }
    for (e.b += dt * r * 3.6 * q; e.b >= 1; e.b--) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * r * .9, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; this.fire.put(G.ember, 0, X, this.h(X, Z) + rr(.4, 2.2), Z, rs(1.4), rr(1.4, 4), rs(1.2), rr(.6, 1.2)); }
    if (!small) for (e.c += dt * (1.8 + r * .5) * q; e.c >= 1; e.c--) { const X = x + rs(r * .75), Z = z + rs(r * .75); this.soft.put(G.smoke, 0, X, this.h(X, Z) + rr(2.4, 3.6), Z, rr(.2, 1.3), rr(1.3, 2.4), 0, rr(.9, 1.6)); }
    pen.now = null;
  }
  // 효과가 스스로 쏘는 화살. 시각은 t초 뒤, 나는 시간 T, 꽂혀 남는 시간 stay(tick)
  shot(t, x0, y0, z0, x1, y1, z1, T, size) { this.volley(t, x0, y0, z0, x1, y1, z1, T, size, 0); }
  volley(t, x0, y0, z0, x1, y1, z1, T, size, stay = 0) { const n = F.uT.value + t; this.sa.shoot(x0, y0, z0, n * 30, x1, y1, z1, (n + T) * 30, 0, wetAt(x1, z1) ? 0 : stay, size); }
  // 포물선으로 날아드는 불덩이(화공)
  lob(t, x0, y0, z0, x1, z1, T) { lob(this, t, x0, y0, z0, x1, z1, T); }

  // 처음 쓸 때 멈칫하지 않도록 모든 재질을 한 번씩 진짜로 그려 본다(화면에는 나오지 않는다)
  async warm() {
    const { gfx } = this, r = gfx.renderer, p = gfx.focus, x = p.x, z = p.z, y = this.h(x, z) + 1; frameAxes(gfx.camera); F.uT.value += 5;
    this.low.put(G.pit, -.1, x, y, z); this.soft.put(G.puff, -.1, x, y, z); this.fire.put(G.flame, -.1, x, y, z); this.glow.put(G.spark, -.1, x, y, z, 1, 1, 0); this.bolts.strike(x, y + 3, z, x, y, z, { wait: -.02 }); this.so.toss(0, -.1, x, y, z, 0, 1, 0, .5, 0); this.so.rise(2, -.1, x, y, z, 1, 1, 1, 0, .2); this.so.plant(0, -.1, x, y, z, 1, 1, 1, 0, 1, 0, 0, .2); for (const L of Object.values(this.so.props)) for (const q of L) { q.mesh.visible = true; q.at(x, y, z, 0).go(1); } this.hits?.mark(0, x, y, z, 1, 0, 0, 1, { life: 2 }); this.ri.put(-.2, x, z, 1, 0, 20, 20, 1); this.volley(-.1, x - 2, y, z, x + 2, y, z, .5, 2, 9); this.ar.shoot(x - 2, y, z, this.ar.tk.value - 3, x + 2, y, z, this.ar.tk.value + 9, 1, 0, 1);
    for (let i = 0; i < 4; i++) { this.tr.add('warm', x, y, z, x + Math.cos(i * .4), y + 1, z + Math.sin(i * .4), TEAM[0], 1, .4); F.uT.value += .02; }
    for (const q of this.P.list) { q.mesh.visible = true; q.at(x, z, 1, 0, 0, 0, 1, 1).P(1, 1, 1, 1).Q(1, 1, 1, 1).t(.1); if (q.u.uMap) q.u.uMap.value = q.name === 'banner' ? this.glyph : this.pic.dragon[0]?.t || this.glyph; }
    this.sa.tk.value = F.uT.value * 30; for (const q of this.pools) q.flush(); this.ar.flush(); this.sa.flush(); this.tr.flush();
    const back = r.getRenderTarget(); r.setRenderTarget(gfx.rt); try { await r.compileAsync(gfx.scene, gfx.camera); } catch (e) { console.warn(e); }
    gfx.camera.updateMatrixWorld(); r.setRenderTarget(gfx.rt); r.clear(true, true, false); r.render(gfx.scene, gfx.camera); for (const t of [F.uBits, F.uBrush, F.uMarks, F.uFlame, F.uBoom, F.uRamp, F.uGround, this.ri.u.uRider]) if (t.value) r.initTexture(t.value); for (const k in this.pic) for (const q of this.pic[k]) r.initTexture(q.t); for (const L of [armPics, azurePics, FOES.pics || {}]) for (const t of Object.values(L)) if (t?.isTexture) r.initTexture(t); if (this.glyph) r.initTexture(this.glyph); r.setRenderTarget(back);
  }
}
export { timing, S };
