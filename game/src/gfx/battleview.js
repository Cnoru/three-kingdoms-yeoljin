// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 전투 계산(Battle, Round)을 화면으로 옮긴다: 병사와 장수의 동작, 카메라, 효과, 소리, 시간 흐름.
// 계산은 1초에 30번, 화면은 되는 만큼 빠르게 그리고 사이를 이어 붙인다. 화면이 멈추거나 느려져도 계산 결과는 바뀌지 않는다.
import { TICK, ST, TYPE, TYPE_KEY, SK, W as ZW, GEO } from '../battle/const.js';
import { WIND } from '../battle/cast.js';
import { artOf } from '../data/skills.js';
import { OFFICER } from '../data/officers.js';
import { FACTIONS } from '../data/world.js';
import { Battlefield } from './env/index.js';
import { GroundMark, showSkill } from './aim.js';
import { away, shoots, pathW } from './fx/skills.js';
import { CommandView } from './command.js';
import { ChaseView } from './chaseview.js';
import { onMove, tickMoves, clipFor, castYaw, lift, dress, TRAIL, trailNo, ride } from './moveview.js';
import { STATE, ART, onState, hidden, veil, twins, sunk, stain, rides, lookOf } from './stateview.js';
import { NOBODY } from '../data/world190.js';
import { GU } from './paint.js';
import { mpOf, unitOf, fullOf } from '../ui/hud-parts.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), out3 = t => 1 - (1 - t) ** 3;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const ROUND = new Set(['ring', 'spin', 'aid', 'self', 'taunt', 'zone', 'decoy', 'call', 'orbit', 'quake', 'dance', 'star', 'ward']);      // 제 둘레에서 일어나는 모양
const wrap = a => { a = (a + Math.PI) % (Math.PI * 2); return a < 0 ? a + Math.PI : a - Math.PI; };
const MAXN = 1500, FALLEN = 320, HITS = [7 / 30, 7 / 30, .2, 8 / 30];   // 공격을 시작하고 맞을 때까지(초). battle/soldiers.js의 HITAT과 같다
const NAP = 100, KNEEL = .42;                               // 잠든 병사의 몸짓: 일어나는 동작을 이 자리(0~1)에서 멈춘 것

import { BattleSound, clashTypes } from './battlesound.js';
import { NameTags } from './nametag.js';
import { TALLNESS } from './chars/index.js';
import { JOLT, shove } from './chars/motion.js';
import { wear } from './chars/gear.js';
import { Glow, glows } from './glow.js';

// 성문 앞 싸움의 카메라: 해자 쪽에서 비스듬히 보아 다리가 성문으로 이어지고, 물 대신 성문과 성벽 궁수와 다리 위 병사가 화면을 채운다
// 카메라의 거리(m). 화면의 가로 = 거리 x .853: 시작 130m, 맞붙으면 72m, 휠로 30~170m. 휠로 정한 거리는 다음 판과 다음 전투에도 이어진다(opt.dist)
const SWIFT = 170;                            // 카메라가 옆으로 달리는 가장 빠른 값(초마다 m). 구역이 320m라 판이 바뀔 때 휙 지나가지 않게
const TOUR = 2, APART = 152, AHEAD = 18, BOW = { d: 166, ahead: 28 };      // 두 군대가 멀리 떨어져 있을 때의 거리, 우리 앞줄보다 이만큼(m) 앞을 본다(적은 화면 밖에 있다)
const FAR = 160, NEAR = 85, DMIN = 35, DMAX = 200, CLOSE = 98, WIDE = 120, BOTH = 112;      // CLOSE: 넓게 보다가 내가 무장기를 쓰면 다가가는 거리(가로 84m), BOTH: 맞서는 두 장수를 함께 담으려고 물러나는 끝, WIDE: 멀리 한곳에 넓게 떨어지는 무장기(farA)를 다 담으려고 물러나는 끝. 앞으로 내닫는 물결은 옆으로만 따라간다
const PITCH = 32, GATE = { yaw: 34, d: 4, x: 5, p: 25, y: 1.2 }, VIEW = { up: .66, low: .66, far: 130 };      // VIEW: 화면 가운데에서 위아래로 장수가 설 수 있는 자리(절반 높이가 1. 위쪽 판은 .74, 아래쪽 명령 줄은 .76부터 가린다), 두 장수를 함께 담으려고 물러나는 끝(m)
const BRIDGE = { yaw: 26, d: 1, x: 2.5, p: 28, y: .6 };   // 들판의 다리도 조금 비스듬히 본다. yaw가 0이면 옆에서 본다
const pace = sp => sp > 4.6 ? clamp(sp / 6, .6, 1.7) : sp > .5 ? clamp(sp / 3.3, .4, 1.6) : 1;   // 말의 걸음을 땅 위의 빠르기에 맞춘다
const SKY = { spring: ['noon', 'dawn', 'late'], summer: ['noon', 'dawn', 'overcast', 'dusk'], autumn: ['late', 'late', 'dusk'], winter: ['overcast', 'overcast', 'noon'], any: ['noon', 'late', 'noon', 'overcast', 'dusk'] };
// 무장기의 자리(data/skills.js의 shape) 안에 있는지. o 장수 자리, a 겨눈 자리. 응원처럼 적을 치지 않는 것은 늘 거짓
const GX = ZW / 2 + 4, GC = Math.ceil(ZW / 4) + 2;      // spread의 칸: 구역의 왼쪽 끝과 가로 칸 수(한 칸 4m)
// 쓰러진 병사의 자리(m)와 누운 쪽을 사람마다 다르게
const STREW = [0, 0], strew = (va, ty, t) => { const k = ease(clamp(t / .5, 0, 1)) * (ty > 2 ? 1.35 : 1); STREW[0] = ((va * 73 & 255) / 255 - .5) * 1.8 * k; STREW[1] = ((va * 151 & 255) / 255 - .5) * 1.5 * k; return STREW; }, sprawl = va => (va % 3 ? 1 : -1) * (.8 + (va * 29 & 63) / 315);
const sky = (m, seed) => { const L = SKY[m || 'any']; return L ? L[Math.abs(seed | 0) % L.length] : m; };

const MINE = [1, 0], FOE = [0, 1];

export class BattleView {
  // shared: { chars, fx, sound }. hooks: { event(e) }
  static async create(gfx, shared, battle, opt = {}) {
    const v = new BattleView(gfx, shared, battle, opt);
    v.env = await Battlefield.create(gfx, { zones: battle.zones, kind: battle.kind, attacker: battle.attacker, mood: sky(opt.mood, battle.seed), season: SKY[opt.mood] && opt.mood !== 'any' ? opt.mood : undefined, seed: battle.seed, colors: battle.sides.map(s => (FACTIONS[s.faction] || NOBODY).color), gateBroken: !!battle.gateBroken });
    v.fx.setGround?.((x, z) => v.env.heightAt(x, z), v.env.waterAt ? (x, z) => v.env.waterAt(x, z) : null, { snow: v.env.S?.snow ? 1 : 0, land: v.env.ground }); v.fx.clear?.();
    v.cs.trim(battle.sides.flatMap(s => s.officers.map(o => o.id))); v.cs.fall = v.env.season === 'autumn'; for (let t = 0; t < 2; t++) { const s = battle.sides[t]; await v.cs.muster(t, { ...(FACTIONS[s.faction] || NOBODY), faction: s.faction, officers: s.officers.map(o => o.id), gear: Object.fromEntries(s.officers.map(o => [o.id, wear(o.id, o.items)])) }); }
    v.mark = new GroundMark(gfx, (x, z) => v.markH(x, z)); v.mark2 = new GroundMark(gfx, (x, z) => v.markH(x, z), { seg: 12 }); v.fx.seat = (t, i) => { const o = v.r?.off?.[t]?.[i]; return o ? v.oa.get(o.id) : null; }; v.ring = new GroundMark(gfx, (x, z) => v.markH(x, z), { seg: 10 });   // 다리 위에서는 고리가 강바닥으로 흘러내리지 않는다
    v.cmd = new CommandView(v); v.chase = new ChaseView(v); v.tags = new NameTags(gfx); battle.sides.forEach((s, t) => v.tags.el.style.setProperty('--t' + t, (FACTIONS[s.faction] || NOBODY).color));
    v.readOuts(); v.camera(true); return v;
  }
  constructor(gfx, shared, battle, opt) {
    this.gfx = gfx; this.cs = shared.chars; this.fx = shared.fx; this.snd = shared.sound; this.bs = new BattleSound(shared.sound, { pan: x => this.pan(x), wood: x => battle.zones[Math.round(x / ZW) + 2]?.terrain === 'forest' }); this.b = battle; this.opt = opt; this.hooks = opt.hooks || {};
    this.mode = 'idle'; this.t = 0; this.acc = 0; this.speed = 1; this.paused = false; this.slow = false; this.shake = 0; this.kk = { x: 0, z: 0, m: 0, T: 1, t: 1 }; this.blows = []; this.zoom = 1; this.time = 0; this.r = null; this.dead = 0;
    const F = n => new Float32Array(n), B = n => new Uint8Array(n);
    this.cA = B(MAXN); this.cB = B(MAXN); this.tA = F(MAXN); this.tB = F(MAXN); this.mix = F(MAXN); this.bl = F(MAXN).fill(.13); this.wt = F(MAXN); this.hc = new Int16Array(MAXN).fill(-1); this.hp = new Int16Array(MAXN); this.hm = F(MAXN); this.hpt = F(MAXN); this.last = B(MAXN).fill(255); this.lastAt = new Int32Array(MAXN).fill(-1); this.fade = F(MAXN); this.yaw = F(MAXN); this.flash = F(MAXN); this.lastHp = F(MAXN); this.dieT = new Int32Array(MAXN); this.dx = F(MAXN); this.dz = F(MAXN); this.fk = B(MAXN); this.flip = F(MAXN); this.bornT = F(MAXN); this.turnT = F(MAXN); this.come = new Array(MAXN).fill(null); this.bear = []; this.pulse = [0, 0]; this.lineP = [0, 0]; this.hot = null; this.red = [1, .26, .1, .5]; this.hotGlow = [1, .24, .06, .5]; this.mx = [0, 0]; this.mn = [0, 0];
    // 쓰러진 병사: 판이 바뀌어도 그 자리에 남는다
    this.fal = { n: 0, head: 0, kind: B(FALLEN), clip: B(FALLEN), team: B(FALLEN), x: F(FALLEN), y: F(FALLEN), z: F(FALLEN), yaw: F(FALLEN), t: F(FALLEN), seed: F(FALLEN), flip: F(FALLEN) };
    this.lit = new Float32Array(256); this.litP = [0, 0]; this.litG = [1, .2, .07, 0]; this.lock = true; if (opt.dist > 0) this.own = clamp(opt.dist, DMIN, DMAX);      // 커서로 가리킨 적이 밝아진 정도(command.js가 채운다), 카메라가 고른 장수를 따라가나, 지난번에 휠로 정한 거리
    this.oa = new Map(); this.rem = []; this.outs = [new Set(), new Set()]; this.stay = [false, false]; this.lastOff = [null, null]; this.gateDown = !!battle.gateBroken; // 장수마다의 동작 상태, 남은 병사, 못 나오는 장수
    this.cam = { x: 0, y: 1.5, z: 0, d: 70, p: 22, yaw: 0 }; this.goal = { ...this.cam }; this.mouse = { x: 0, z: 0 }; this.aim = null; this.glow = this.fx.lamp = new Glow(); this.fx.say = (n, g, x) => this.bs.play(n, { gain: g, pan: this.pan(x) * .6 }); this.gv = { ...GATE }; this.bv = { ...BRIDGE };
  }
  get ox() { return (this.b.front - 2) * ZW; }
  // 화면이 따라갈 장수: 우리 편은 맡은 장수, 적은 아직 싸우는 첫 장수
  lead(t) { const L = this.r?.off?.[t]; if (!L) return null; const a = t ? null : L[this.k || 0]; return a && !a.out ? a : L.find(o => !o.out) || L[0]; }
  zoneX(i) { return (i - 2) * ZW; }

  // ── 판 시작: 양쪽 군대가 자기 쪽에서 달려 들어와 자리를 잡는다
  enter(round) {
    if (this.cs.body) this.cs.body.wide = 3;      // 카메라가 새 구역으로 건너뛰는 동안에는 화면 밖을 가려내지 않는다
    this.r = round; this.mode = 'enter'; this.t = 0; this.acc = 0; this.rel = null; this.tour = !this.toured && this.opt.shake !== false; this.toured = true; this.tourT = 0; this.enterT = 2.5; this.lateT = 0; this.farT = 0; this.tallD = 0; this.zone = this.b.front; this.x0 = this.zoneX(this.zone); this.last.fill(255); this.lastAt.fill(-1); this.mix.fill(0); this.wt.fill(0); this.hc.fill(-1); this.hm.fill(0); this.fade.fill(1); this.flash.fill(0); this.dx.fill(0); this.dz.fill(0); this.bornT.fill(0); this.turnT.fill(0); this.come.fill(null); this.dead = 0; this.rem.forEach(q => { q.gone = 1; }); for (const a of this.oa.values()) { a.tw = null; a.vl = 1; }
    this.stay = [0, 1].map(t => this.lastOff?.[t] && round.off[t].some(o => o.id === this.lastOff[t])); this.lastOff = [null, null]; for (let t = 0; t < 2; t++) for (const o of round.off[t]) { const a = this.off(o.id, t); const far = (a.x - this.x0 - o.x) * (t ? -1 : 1); a.ex = a.x != null && far < 12 && far > -110 ? a.x : null; a.ez = a.z; a.bn = a.off = null; a.lain = a.thud = 0; a.st = ''; a.mv = a.hop = a.next = a.jt = null; a.ph = a.hh = a.ox = a.oz = 0; a.atk = o.atkN || 0; a.fallen = false; a.hail = 0; a.fade = 1; a.lastHp = o.hp; }
    for (let i = 0; i < round.n; i++) { this.yaw[i] = round.face[i]; this.flip[i] = round.team[i] ? -1 : 1; this.lastHp[i] = round.hp[i]; this.dieT[i] = 0; } this.pickBearers(round);
    if (round.trees?.length) this.env.setTrees?.(this.zone, round.trees); this.env.camp?.front(this.zone, round.shut);
    this.arms(round); this.goal.d = FAR; this.bs.enter(); this.types = clashTypes(round); this.snd?.battle({ march: 1, crowd: .35, tension: .3 });
  }
  // 겨눔 표시의 높이. 다리에서는 표시가 물속으로 꺼지지 않게 다리 위 높이를 쓴다
  // 사람이 선 높이. 깊은 물에서는 바닥까지 가라앉지 않고 헤엄친다(deep: 물에 잠기는 깊이)
  // low: 깊은 물에서 바닥보다 더 잠기는 정도(말은 가슴까지). 잠긴 깊이는 cs.wet에 적어 그림이 물가에서 풀리게 한다
  stand(x, z, deep, low = 0) { const h = this.env.heightAt(x, z), w = this.env.waterAt ? this.env.waterAt(x, z) : -1e9; if (!(w > h + .02)) { this.cs.wet = 0; return h; } const y = Math.max(w - deep, h - Math.max(0, w - h - .5) * low); this.cs.wet = w - y; return y; }
  // 쓰러진 몸이 눕는 높이. 깊은 물에서는 반쯤 떠 있다
  lay(x, z) { const h = this.env.heightAt(x, z), w = this.env.waterAt ? this.env.waterAt(x, z) : -1e9; if (!(w > h + .02)) { this.cs.wet = 0; return h; } const y = Math.max(h, w - .34); this.cs.wet = w - y; return y; }
  markH(x, z) { const E = this.env, h = Math.max(E.heightAt(x, z), E.waterAt ? E.waterAt(x, z) : -1e9), b = GEO.bridge, a = Math.abs(z); return a > b && a < b + 2.5 ? Math.max(h, E.heightAt(x, z > 0 ? b : -b)) : h; }
  // ── 매 프레임. dt는 실제로 흐른 시간(초)
  update(dt) {
    dt = Math.min(dt, .1); this.time += dt; this.t += dt; if (this.gateT > 0) { const was = this.gateT; this.gateT -= dt; if (this.gateT > 2.6 && this.env.knock?.((3.3 - this.gateT) / .7)) this.bump(.42); if (was > 2.6 && this.gateT <= 2.6) { this.env.breakGate?.(); this.bs.gate(); this.bump(.95); this.hooks.gate?.(); } } const g = this.gfx; let r = this.r, rate = this.paused ? 0 : this.slow ? .13 : this.speed;
    const vis = this.paused ? 0 : dt * (this.slow ? .13 : Math.min(rate, 2.2) || 0); this.vdt = vis;
    if (r && this.mode === 'enter' && !this.paused) { const q = dt * Math.max(1, this.speed); this.enterT -= q; if (this.tour && this.enterT < 2.2 && !this.hooks.busy?.()) this.tourT += q; if (this.enterT <= 0 && (!this.tour || this.tourT >= TOUR) && (!this.hooks.busy?.() || (this.lateT += dt) > 2)) {      // 첫 판: 두 장수의 초상이 사라지면 적진에서 우리 진영까지 훑어 온 뒤에 시작한다
      this.mode = 'fight'; this.t = 0; this.hooks.begin?.(); } }
    if (r && this.mode === 'fight') { this.acc += dt * rate; let guard = 0; while (this.acc >= TICK && guard++ < 24) { this.acc -= TICK; r.step(); if (this.rel?.length) this.broken(r); while (this.rel?.length && r.tick >= this.rel[0].at) this.strike(this.rel.shift()); tickMoves(r, this); this.events(r); if (r.over) { this.endFight(); break; } } if (guard >= 24) this.acc = 0; }
    else if (r && this.mode === 'after') { this.acc += dt * Math.min(rate, 1.5); while (this.acc >= TICK) { this.acc -= TICK; r.step(); r.ev.length = 0; } if (this.t > 3.1 && !this.paused) { this.mode = 'idle'; this.t = 0; this.hooks.after?.(); } }
    r = this.r; const k = this.acc / TICK; this.cs.vdt = vis; if (this.cs.body) this.cs.body.ground = this.floor ||= (x, z) => { const w = this.cs.wet, y = this.stand(x, z, TALLNESS.foot * .3); this.cs.wet = w; return y; }; this.cs.begin(); this.doorway(); if (r) { this.soldiers(k, vis); this.officers(k, vis); if (this.mode === 'fight') { this.fx.hits?.look(this, r, k); for (const e of this.blows.splice(0)) this.fx.hits?.[e.t](this, r, e); } this.standards(vis); } this.waiting(vis); this.wallmen(vis || dt * .15); this.drawRest(vis); this.drawFallen(vis); this.cs.end();
    if (r) this.fx.arrows?.(r, r.tick + k - 1, this.x0, this.cs.body?.on ? this.bow3 ||= (q, i) => this.cs.body.loosed(q, i) : null); this.fx.update(vis, this.paused ? 0 : dt); this.lights(vis); this.env.heroes?.(r && this.mode !== 'idle' ? [0, 1].flatMap(t => r.off[t].filter(o => !o.out).map(o => this.off(o.id, t))) : []); this.env.update(vis || dt * .15, g.camera); this.marks(); this.cmd?.update(dt); this.camera(false, dt); this.names(); this.mood(dt); this.noise(dt);
  }
  // 싸우는 장수의 머리 위 이름표. 기력은 그 장수의 온 양에 견준 몫이고, 눈금 한 칸(cell)이 무장기 한 번쯤이다(ui/hud-parts.js)
  names() {
    let m = 0; const T = this.tags, r = this.r, on = !!r && this.mode === 'fight'; T.opt = this.opt; T.begin(on); if (on) { this.gfx.camera.updateMatrixWorld(); const me = this.lead(0), up = (TALLNESS.off + .55) * GU.uStretch.value; for (let t = 0; t < 2; t++) for (const o of r.off[t]) if (!o.out && o.hp > 0 && !hidden(this, o)) { const a = this.oa.get(o.id); if (a?.x != null) { T.put(o.id, OFFICER[o.id].name, t, t === 0 && o === me, t === 0 && o === me && o.driven, a.x, a.y + up, a.z, o.hp / o.hpMax, mpOf(o), a.arm, this.chase.way(o), t ? -1 : o.k, a.cell); this.fx.men?.(m++, a.x, a.y + TALLNESS.off * .48, a.z); } } } T.end(); while (m < 4) this.fx.men?.(m++);      // fx.men: 큰 그림이 장수 앞을 가리면 그 둘레가 옅어진다
  }
  // 장수의 제 병종(0 칼, 1 창, 2 활, 3 말): 이름표의 도장에 쓴다. 다른 병종을 든 부대가 섞여 있어도 그대로다
  arms(r) { for (let t = 0; t < 2; t++) for (const o of r.off[t]) { const a = this.off(o.id, t); a.arm = Math.max(0, TYPE_KEY.indexOf(o.troop)); a.cell = unitOf(o) / fullOf(o); } }
  // 화면에서 어느 쪽을 보는지(-1~1). 보는 사람 쪽이나 그 반대쪽으로 걸을 때는 보던 쪽을 지킨다
  turn(was, yaw, dt) { const R = this.cs.right, c = Math.cos(yaw) * R[0] - Math.sin(yaw) * R[1], to = Math.abs(c) > .18 ? Math.sign(c) : was < 0 ? -1 : 1; if (was * to < 0) was = to * .62; return was + (to - was) * (1 - Math.exp(-13 * (dt || .008))); }
  // ── 병사 동작: 계산의 상태(st)를 동작으로 바꾸고, 바뀔 때 0.13초 동안 섞는다
  setClip(i, c, blend = .13) { if (this.cA[i] === c && this.mix[i] === 0) return; this.cB[i] = this.cA[i]; this.tB[i] = this.tA[i]; this.mix[i] = this.last[i] === 255 ? 0 : 1; this.bl[i] = blend; this.cA[i] = c; this.tA[i] = 0; }
  // 그릴 때만 옆 사람과 조금 벌린다: 부딪힌 자리에서 말과 사람이 같은 자리에 겹쳐 한 덩어리가 되지 않게. 계산의 자리는 그대로이고 .9m를 넘지 않는다.
  // 말 한 필은 그림이 가로 4.5m라 앞뒤로 3.5m, 옆으로 1.8m까지, 사람은 1.5m와 1.2m까지 서로 밀어낸다
  spread(r, k) {
    const n = r.n, X = this.px0 ||= new Float32Array(MAXN), Z = this.pz0 ||= new Float32Array(MAXN), U = this.ux0 ||= new Float32Array(MAXN), V = this.uz0 ||= new Float32Array(MAXN), H = this.cell ||= new Int16Array(GC * 22), N = this.link ||= new Int16Array(MAXN); H.fill(-1);
    for (let i = 0; i < n; i++) { U[i] = V[i] = 0; const st = r.st[i]; if (st === ST.GONE || st === ST.DEAD || st === ST.DOWN || st === ST.AIR) { N[i] = -2; continue; } X[i] = r.px[i] + (r.x[i] - r.px[i]) * k; Z[i] = r.pz[i] + (r.z[i] - r.pz[i]) * k; const c = clamp((X[i] + GX) / 4 | 0, 0, GC - 1) + clamp((Z[i] + 44) / 4 | 0, 0, 21) * GC; N[i] = H[c]; H[c] = i; }
    for (let i = 0; i < n; i++) {
      if (N[i] === -2) continue; const cx = clamp((X[i] + GX) / 4 | 0, 0, GC - 1), cz = clamp((Z[i] + 44) / 4 | 0, 0, 21), a = rides(r, i); let u = 0, v = 0;
      for (let q = Math.max(0, cz - 1); q <= Math.min(21, cz + 1); q++) for (let p = Math.max(0, cx - 1); p <= Math.min(GC - 1, cx + 1); p++) for (let j = H[p + q * GC]; j >= 0; j = N[j]) {
        if (j === i) continue; const b = rides(r, j), A = a && b ? 3.5 : a || b ? 2.5 : 1.5, B = a && b ? 1.8 : a || b ? 1.5 : 1.2, ex = (X[i] - X[j]) / A, ez = (Z[i] - Z[j] + (i < j ? -.02 : .02)) / B, d = Math.sqrt(ex * ex + ez * ez); if (d >= 1) continue; const f = (1 - d) * .5 / Math.max(d, .05); u += ex * A * f; v += ez * B * f; }
      const l = Math.hypot(u, v), m = l > .9 ? .9 / l : 1; U[i] = u * m; V[i] = v * m;
    }
  }
  soldiers(k, dt) {
    const r = this.r, cs = this.cs, K = cs.kinds, enter = this.mode === 'enter'; this.showOff = [...this.oa.values()].filter(a => a.x != null && !a.fallen && !a.gone && (a.fade ?? 1) > .3); const E = this.x0, tk = r.tick; const kindOf = this.kindOf || (this.kindOf = [K.sword, K.spear, K.bow, K.cav, K.rsword, K.rspear, K.rbow]); const C = this.clips || (this.clips = this.clipTable());
    const land = this.b.zones[this.zone]?.terrain, rouse = this.mode === 'fight' && tk > 75 && (land === 'gate' || land === 'bridge'); let cx = 0, cn = 0, runs = 0, hoof = 0; this.eT = this.enterT; const fk = this.fk, mx = this.mx, mn = this.mn; mx[0] = mx[1] = mn[0] = mn[1] = 0; this.passFlags(r, dt); const room = this.room || (this.room = []); room.length = 0; if (!enter) for (let t = 0; t < 2; t++) for (const o of r.off[t]) { const a = this.oa.get(o.id); if (a?.x != null && !a.fallen && !a.gone) room.push(a.x - E, a.z + .55); }
    let many = 0; for (let i = 0; i < r.n; i++) if (tk - r.hitT[i] < 4 && (r.cause[i] === 3 || r.cause[i] === 5)) many++; const manyK = clamp(1.25 / (1 + many * .14), .3, 1); if (!enter) this.spread(r, k); for (let t = 0; t < 2; t++) this.pulse[t] = Math.max(0, this.pulse[t] - dt * 1.25); const hot = this.hot; if (hot) this.red[3] = .5 + .08 * Math.sin(this.time * 7); cs.body?.watch?.(r, dt);      // 입체 병사는 적이 가까운 사람만 창을 눕힌다
    for (let i = 0; i < r.n; i++) {
      const st = r.st[i]; if (st === ST.GONE) continue; const ty = lookOf(r, i), cav = ty > 2, fl = fk[i], T = C[ty], tm = r.team[i], va = r.va[i], dir = tm ? -1 : 1; let x = lerp(r.px[i], r.x[i], k), z = lerp(r.pz[i], r.z[i], k), y = r.y[i], vx = (r.x[i] - r.px[i]) / TICK, vz = (r.z[i] - r.pz[i]) / TICK, sp = Math.hypot(vx, vz);
      let want = st; if (enter) { const w = clamp(this.eT / 2.1 - (va / 255) * .12, 0, 1), q = w * w * (1.6 - .6 * w); x -= dir * q * (this.stay[tm] ? 9 : 34); sp = w > .02 ? 5.5 * Math.min(1, w * 3) : 0; want = sp > .6 ? ST.RUN : ST.IDLE; y = 0; }
      if (rouse && want === ST.IDLE && sp < .4 && !fl && ((this.time * .2 + x * dir * .013 + va / 1100) % 1 + 1) % 1 < .3) want = ST.CHEER; if (r.vulnV[i] === SK.doze && r.vulnT[i] > tk && !enter && st !== ST.DEAD && st !== ST.DOWN && st !== ST.AIR) want = NAP;   // 거문고 소리에 잠든 병사는 무릎을 꿇고 고개를 떨군다. 좁은 다리 앞에서 차례를 기다리는 병사들은 뒤에서부터 물결치듯 함성을 지른다
      const was = this.last[i]; if (want !== was && (want === ST.IDLE || want === ST.WALK) && (was === ST.IDLE || was === ST.WALK) && (this.wt[i] += dt) < .15) want = was; else this.wt[i] = 0;   // 잠깐 멈칫한 것으로는 걸음을 바꾸지 않는다
      if (this.last[i] !== want) { const c = this.pick(T, want, va, i); if (c !== 255) this.setClip(i, c, want === ST.HIT || want === ST.AIR ? .05 : .14); this.last[i] = want; }
      if (r.atT[i] !== this.lastAt[i] && (want === ST.FIGHT || want === ST.SHOOT)) { this.lastAt[i] = r.atT[i]; if (r.atT[i] > 0) { const c = want === ST.SHOOT ? T.shoot : (va + r.atT[i]) & 1 ? T.attack1 : T.attack2; this.setClip(i, c, .07); this.mix[i] = Math.max(this.mix[i], .01); this.tA[i] = 0; } }
      const c = this.cA[i], info = T.info[c]; if (info?.stride) this.tA[i] += dt * clamp(sp / info.stride, .35, 1.9); else this.tA[i] += dt * (info?.loop ? .9 + va / 1300 : 1); if (want === NAP && !cav) this.tA[i] = (info?.dur || 1) * (KNEEL + .02 * Math.sin(this.time * 1.7 + va));
      if (info?.hit && (c === T.attack1 || c === T.attack2 || c === T.shoot)) this.tA[i] = info.hit + (tk - Math.max(r.hitAt[i], r.atT[i])) * TICK + this.acc;      // 치는 동작은 계산의 틱을 그대로 따른다: 맞는 틱이 지난 바로 그 프레임이 맞은 자세다
      if (!info?.loop && this.tA[i] > (info?.dur || 1) && want === ST.FIGHT) { this.setClip(i, T.ready, .12); }
      if (this.mix[i] > 0) { this.mix[i] = Math.max(0, this.mix[i] - dt / this.bl[i]); this.tB[i] += dt; }
      if (st === ST.DEAD) { if (!this.dieT[i]) { this.dieT[i] = 1; this.dead++; } if (this.tA[i] > (info?.dur || 1) + 9 && this.dead > FALLEN * .8) this.fade[i] = Math.max(0, this.fade[i] - dt * .5); if (this.fade[i] <= 0) continue; }
      else { cx += x; cn++; mx[tm] += x; mn[tm]++; if (sp > 1.2) { cav ? hoof++ : runs++; } }
      const dy = wrap(r.face[i] - this.yaw[i]); this.yaw[i] += dy * Math.min(1, (dt || .016) * 11); const hh = enter ? 9 : (tk - r.hitT[i]) * TICK + this.acc, hq = r.hitP[i], hw = hh < JOLT ? Math.cos(r.hitA[i]) : 0; this.flash[i] = (hh < .05 ? .55 + .30 * hq : hh < .1 ? (.1 - hh) * 8 : 0) * (this.opt.flash === false ? .35 : 1) * (r.cause[i] === 3 || r.cause[i] === 5 ? manyK : 1);      // 맞은 사람만 한 장(0.05초) 하얗게 번쩍하고 힘의 쪽으로 튕겼다가 돌아온다(chars/motion.js의 jolt, shove)
      // 장수 둘레의 병사는 자리를 조금 비켜 준다(화면에서만)
      if (st !== ST.DEAD && st !== ST.DOWN && st !== ST.AIR) { const odd = r.file[i] & 1 ? 1 : -1; let gx = (enter ? 0 : this.ux0[i]) + odd * (cav ? .8 : .42) + ((va * 7 & 63) / 63 - .5) * .36, gz = (enter ? 0 : this.uz0[i]) + ((va * 13 & 63) / 63 - .5) * .3; const wide = cav ? 4.5 : 3.2;      // 줄마다 반걸음씩 엇갈려 선다: 앞뒤 사람이 화면에서 한 줄로 겹쳐 막대처럼 보이지 않게(화면에서만)
       for (let j = 0; j < room.length; j += 2) { const ex = (x - room[j]) / 1.4, ez = z - room[j + 1] - (wide > 4 ? .7 : 0) || (i & 1 ? .1 : -.1), d = Math.sqrt(ex * ex + ez * ez); if (d < wide) { const f = (wide * .66 + d * .34) / d - 1; gx += ex * f * 1.4; gz += ez * f; } } const q = Math.min(1, (dt || .008) * 9); this.dx[i] += (gx - this.dx[i]) * q; this.dz[i] += (gz - this.dz[i]) * q; }
      if (st === ST.DEAD) { const zz = z + this.dz[i], lim = GEO.bridge - (cav ? 1.6 : .8); if ((zz > lim || zz < -lim) && Math.abs(zz) < GEO.bridge + .4 && this.narrows().some(q => !q.wall && x + E > q.a && x + E < q.b)) this.dz[i] += (Math.sign(zz) * lim - zz) * Math.min(1, (dt || 0) * 6); }   // 다리 가장자리에서 쓰러지면 난간 밖에 걸리지 않게 안쪽에 눕힌다
      if (st === ST.DEAD) { const q = strew(va, ty, this.tA[i]); x += q[0]; z += q[1]; }
      x += this.dx[i]; z += this.dz[i]; if (hh < JOLT && st !== ST.AIR && st !== ST.DOWN) { const q = shove(hh, hq) * (cav ? .7 : 1); x += hw * q; z -= Math.sin(r.hitA[i]) * q; }
      const wx = x + E, gy = (st === ST.DEAD || st === ST.DOWN ? this.lay(wx, z) : cav ? this.stand(wx, z, TALLNESS.cav * .52, .85) : this.stand(wx, z, TALLNESS.foot * .3)) + y - (this.bornT[i] ? sunk(this, i) : 0), s = 1, m = ease(this.mix[i]), back = hq >= .35 && (hh < .24 || st === ST.DEAD || st === ST.AIR || st === ST.DOWN), bw = back ? Math.cos(r.hitA[i]) * cs.right[0] - Math.sin(r.hitA[i]) * cs.right[1] : 0, f0 = this.flip[i] = back ? Math.abs(bw) > .18 ? -Math.sign(bw) : this.flip[i] < 0 ? -1 : 1 : this.turn(this.flip[i], this.yaw[i], dt), f = r.hp[i] > 0 ? f0 : f0 * sprawl(va), live = st !== ST.DEAD;      // 세게 맞은 사람은 때린 쪽을 본 채 뒤로 젖혀지고 날아간다
      if (cs.wet > .2 && sp > .8 && dt > 0 && live && Math.random() < dt * Math.min(6, sp) * (cav ? .34 : .1)) this.fx.splash?.(wx + (Math.random() - .3) * (r.vx[i] < 0 ? -1.4 : 1.4), z + .25, cav ? .42 : .22);
      cs.air = y; cs.arm = -1; if (fl) { const B = this.bear[this.bi[i]]; cs.arm = B?.big ? r.type[i] : -1; cs.furl = this.furl(B || {}, wx, gy, z, dt); }
      if (live && this.pulse[tm] > 0) { this.lineP[0] = this.pulse[tm] > .27 ? Math.min(1, this.pulse[tm] * 2.2) : 0; cs.mark = this.lineP; } if (tm && live && this.lit[r.sq[i]] > 0) { this.litP[1] = this.lit[r.sq[i]]; cs.mark = this.litP; } if (live) stain(this, r, i, tk); if (hot && tm && live && away(hot, wx, z) < 0) { cs.tint = this.red; cs.glow = this.hotGlow; }
      if (fl) { if (cs.solid?.(kindOf[ty], tm)) { cs.bear = cs.yawOf(i) ?? r.face[i]; cs.mount = cav; } cs.flag(wx, gy, z, tm, f, va / 255, info, this.tA[i], this.fade[i]); cs.air = y; }
      cs.tone = (r.file[i] & 1 ? .55 : -.55) + (r.rank[i] === 0 ? .45 : r.rank[i] > 3 ? -.35 : 0);
      if (hh < JOLT && st !== ST.AIR && st !== ST.DOWN) cs.hurt(hh, st === ST.DEAD ? hq * .6 : hq, hw); cs.who = i; cs.aim = r.face[i]; if (hh < 4) cs.hurtA = r.hitA[i]; if (cav) cs.putMounted(kindOf[ty], K.horse, wx, gy, z, this.yaw[i], s, c, this.tA[i], this.cB[i], this.tB[i], m, this.horseC(i, T.horse(want, sp), dt), this.horseT(i, sp, dt), tm, this.flash[i], this.fade[i], va / 255, this.hm[i] > 0 ? this.hp[i] : this.hc[i], this.hpt[i], ease(this.hm[i]), f); else cs.put(kindOf[ty], wx, gy, z, this.yaw[i], s, c, this.tA[i], this.cB[i], this.tB[i], m, tm, this.flash[i], this.fade[i], va / 255, f);
    }
    this.mass = cn ? cx / cn : 0; this.runs = runs; this.hoofs = hoof;
  }
  // 말의 걸음(서기, 걷기, 달리기)이 바뀔 때 0.2초 동안 섞는다. 넘어지고 일어나는 것은 모형 쪽이 사람과 함께 맞춘다
  horseC(i, c, dt) { const H = this.H, was = this.hc[i], gait = q => q === H.idle || q === H.walk || q === H.gallop; if (was !== c) { this.hp[i] = was; this.hpt[i] = this.hT?.[i] || 0; this.hm[i] = was >= 0 && gait(was) && gait(c) ? 1 : 0; this.hc[i] = c; } else if (this.hm[i] > 0) { this.hm[i] = Math.max(0, this.hm[i] - dt / .2); this.hpt[i] += dt; } return c; }
  horseT(i, sp, dt) { const h = this.hT || (this.hT = new Float32Array(MAXN)); h[i] += dt * pace(sp); return h[i]; }
  // 병종마다 동작 이름을 번호로 바꿔 둔다
  clipTable() {
    const cs = this.cs, K = cs.kinds, one = (kind, names) => { const o = { info: [] }; for (const [k, list] of Object.entries(names)) { for (const n of [].concat(list)) { const c = cs.clip(kind, n); if (c) { o[k] = c.i; o.info[c.i] = c; break; } } } o.ready ??= o.brace ?? o.idle; o.attack1 ??= o.ready; o.attack2 ??= o.attack1; o.die2 ??= o.die1; o.die3 ??= o.die2; o.shoot ??= o.attack1; return o; };
    const foot = { idle: 'idle', walk: 'walk', run: 'run', brace: ['brace', 'idle'], ready: ['ready', 'brace', 'idle'], attack1: 'attack1', attack2: 'attack2', shoot: ['shoot', 'attack1'], hit: 'hit', thrown: ['thrown', 'hit'], down: ['down', 'die1'], rise: ['rise', 'idle'], flee: ['flee', 'run'], cheer: ['cheer', 'idle'], die1: 'die1', die2: 'die2', die3: 'die3' };
    const T = [one(K.sword, foot), one(K.spear, foot), one(K.bow, foot), one(K.rider, { ...foot, walk: ['walk', 'idle'], run: ['gallop', 'run'], flee: ['gallop', 'run'], ready: ['ready', 'idle'], brace: ['brace', 'idle'], thrown: ['fall', 'hit'], down: ['fall'], die1: ['fall', 'die1'], die2: ['fall', 'die2'], die3: ['fall', 'die3'] })];
    const H = {}; for (const n of ['idle', 'walk', 'gallop', 'rear', 'fall']) H[n] = cs.clip(K.horse, n)?.i ?? 0; T[4] = T[5] = T[6] = T[3]; T[3].horse = (st, sp) => st === ST.DEAD || st === ST.DOWN || st === ST.AIR ? H.fall : sp > 4.6 ? H.gallop : sp > .5 ? H.walk : H.idle; this.H = H; return T;
  }
  pick(T, st, va, i) {
    if (st === NAP) return T === this.clips?.[3] ? T.idle : T.rise;
    switch (st) { case ST.IDLE: return T.idle; case ST.BRACE: return T.brace; case ST.WALK: return T.walk; case ST.RUN: return T.run; case ST.FIGHT: return T.ready; case ST.SHOOT: return T.shoot; case ST.HIT: return T.hit; case ST.AIR: return T.thrown; case ST.DOWN: return T.down; case ST.RISE: return T.rise; case ST.CHEER: return T.cheer; case ST.DEAD: return this.last[i] === ST.AIR ? T.down : this.r.hitP[i] > .6 ? (this.cs.solid?.(this.kindOf[lookOf(this.r, i)], this.r.team[i]) ? T.die2 : T.die1) : [T.die1, T.die2, T.die1, T.die3][va % 4]; } return 255;
  }
  // ── 깃발. 부대마다 병사 열넷에 하나꼴로 작은 깃발을 든다. 기수가 쓰러지면 조금 뒤 옆 사람이 주워 들고, 모두 쓰러진 부대의 깃발은 쓰러진 채로 남는다
  pickBearers(r) {
    this.fk.fill(0); this.bear = []; this.bi = new Int16Array(MAXN); const L = r.sqs.map(() => []); for (let i = 0; i < r.n; i++) if (r.st[i] !== ST.GONE && L[r.sq[i]]) L[r.sq[i]].push(i);
    r.sqs.forEach((S, q) => { const men = L[q], n = men.length && Math.max(1, Math.round(men.length / (rides(r, men[0]) ? 18 : 14))); for (let j = 0; j < n; j++) { const f = (j + .5) / n * S.F - .5, k = 1 + (j * 2 + q) % 3; let best = -1, bv = 1e9; for (const i of men) { const v = Math.abs(r.rank[i] - k) * 1.5 + Math.abs(r.file[i] - f); if (!this.fk[i] && v < bv) { bv = v; best = i; } } if (best >= 0) { this.fk[best] = 1; this.bi[best] = this.bear.length; this.bear.push({ i: best, q, t: 0, big: j === n >> 1 }); } } });
  }
  // 장수를 가리는 깃발은 잠깐 흐려진다: 카메라에서 장수의 가슴으로 그은 선이 깃발 천(깃대에서 w만큼, 높이 lo~hi)을 지나는지 본다
  furl(b, x, y, z, dt, w = 1.6, lo = 2.4, hi = 5.2, wide = 1.4, top = 4.2) {
    const c = this.gfx.camera.position, R = this.cs.right; let hide = false; for (const o of this.showOff) { const t = (z - c.z) / (o.z - c.z); if (!(t > 0 && t < .995)) continue; const dx = (c.x + (o.x - c.x) * t - x) * R[0] * (this.cs.flags?.side ?? 1); if (dx < -wide || dx > w + wide) continue; const a = c.y + (o.y + 1.4 - c.y) * t - y, b = c.y + (o.y + top - c.y) * t - y; if (b > lo && a < hi) { hide = true; break; } }
    if (hide) b.ht = this.time; return b.fu = damp(b.fu ?? 1, this.time - (b.ht ?? -9) < .8 ? 0 : 1, 8, dt || .016);
  }
  passFlags(r, dt) {
    for (const b of this.bear) {
      if (b.i < 0) continue; const s = r.st[b.i]; if (s !== ST.DEAD && s !== ST.GONE) { b.t = 0; continue; } if ((b.t += dt) < .9 || r.over) continue; let k = -1, kv = 81;
      for (let i = 0; i < r.n; i++) { if (r.sq[i] !== b.q || i === b.i || this.fk[i]) continue; const st = r.st[i]; if (st === ST.DEAD || st === ST.GONE || st === ST.AIR || st === ST.DOWN || st === ST.HIT) continue; const v = (r.x[i] - r.x[b.i]) ** 2 + (r.z[i] - r.z[b.i]) ** 2; if (v < kv) { kv = v; k = i; } }
      if (k < 0) { if (b.t > 4) b.i = -1; continue; } this.fk[b.i] = 0; this.fk[k] = 1; this.bi[k] = this.bear.indexOf(b); b.i = k; b.t = 0;
    }
  }
  // 장수의 큰 깃발(세력 글자와 이름): 군사 한가운데 조금 뒤에 선다. 천은 오른쪽으로 날리므로 왼쪽 군사의 깃대는 더 뒤에 세워 장수와 이름표를 가리지 않게 한다. 장수가 쓰러지거나 물러나면 기수도 깃발을 들고 뒤로 물러난다
  // 장수가 앞질러 나가도 12m보다 처지지 않고, 달아날 때는 흙먼지에 묻히지 않게 앞에서 달린다
  standards(dt) {
    const r = this.r, two = r.off[0].length > 1; for (let tm = 0; tm < 2; tm++) for (const o of r.off[tm]) {
      const a = this.oa.get(o.id); if (!a || a.x == null) continue; const dir = tm ? -1 : 1, w = r.over?.winner ?? -1, away = o.out || a.fallen || a.gone || w >= 0 && w !== tm; let b = a.bn;
      if (away) { if (!b) continue; const run = a.off && !a.fallen; if (run) b.z += (clamp(a.off.z - 2.6, -26, 26) - b.z) * Math.min(1, dt * 1.2); b.x -= dir * (run ? a.off.v : w >= 0 ? 3 : 6.2) * dt; b.w = (b.w || 0) + dt; if (b.w > 2.2) b.f = Math.max(0, b.f - dt); if (b.f <= 0) continue; }
      else { const q = dir * (a.x - this.x0), back = this.mn[tm] ? dir * (this.mx[tm] / this.mn[tm]) + 1 : 1e9, run = o.flight >= 0, tx = run ? a.x - dir * 4.2 : this.x0 + dir * Math.max(Math.min(back, q - (tm ? 4.2 : 7.6)), q - 12), tz = clamp(run ? a.z - 2.6 : Math.min(a.z * .8, a.z) - (two ? 1.2 : 1.8), -36, 30); if (!b) b = a.bn = { x: tx, z: tz, f: 1 }; const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz), on = b.go ? d > .25 : d > 1.7; b.go = on; if (on) { const s = Math.min(d, dt * (this.mode === 'enter' ? 40 : clamp(1.4 + d * 1.5, 0, run ? 16 : 12.5))); b.x += dx / d * s; b.z += dz / d * s; } b.w = 0; b.f = Math.min(1, b.f + dt * 2); }
      if (this.home(tm) && (b.x - this.env.land.gateX) * this.env.land.dir > -3) { b.f = Math.max(0, b.f - dt * 7); if (b.f <= 0) continue; }      // 문루 밑으로 들어가면 긴 깃대가 지붕을 뚫지 않게 거둔다
      const y = this.stand(b.x, b.z, TALLNESS.cav * .52, .85); const S = GU.uStretch.value; this.cs.furl = this.furl(b, b.x, y, b.z, dt, 3.9, 4.4 * S + .7, 7.1 * S + 1.4, 2.2, 5.6); this.cs.putBanner(o.id, b.x, y, b.z, tm, undefined, b.f);
    }
  }
  // 이 구역의 성문이 tm의 것인가
  home(tm) { const L = this.env?.land; return !!L?.dir && tm === (L.dir > 0 ? 1 : 0) && Math.abs(L.gateX - this.x0) < ZW / 2; }
  // 성을 지키는 편이 성문으로 드나드는 동안에만 안에서 문을 연다: 나와서 줄을 설 때, 달아나거나 물러날 때. 닫힌 문을 뚫고 지나가지 않게
  doorway() {
    const r = this.r, E = this.env, tm = this.home(0) ? 0 : 1; let on = false; if (!E?.gateWay) return;
    if (r && !this.gateDown && this.home(tm)) {
      const L = E.land, deep = x => (x - L.gateX) * L.dir;      // 성벽 앞면에서 안쪽으로
      for (const o of r.off[tm]) { const a = this.oa.get(o.id), d = a?.x == null || a.fallen ? 99 : deep(a.x); if ((this.mode === 'enter' || o.flight >= 0 || o.out) && Math.abs(a?.z ?? 0) < 14 && d > (this.mode === 'enter' ? -4 : -15) && d < 12) on = true; }
      if (!on) for (const S of r.squads[tm]) if (S.exit && !S.wait && S.n > 0 && Math.abs(deep(S.cx + this.x0)) < 13) { on = true; break; }
    }
    if (on && !this.ajar && Math.abs(E.land.gateX - this.cam.x) < 60) this.bs.door?.(E.land.gateX); this.ajar = on; E.gateWay(on);
  }
  // ── 장수
  off(id, tm) { let a = this.oa.get(id); if (!a) { const cs = this.cs, c = {}; for (const n of ['idle', 'walk', 'gallop', 'attack1', 'attack2', 'attack3', 'cast', 'dash', 'hit', 'fall', 'cheer', 'rush', 'leap', 'land', 'blow1', 'blow2', 'blow3', 'blowx', 'lift', 'held', 'slam', 'shoot']) c[n] = cs.clip('o:' + id, n) || cs.clip('o:' + id, 'idle'); a = { c, cur: c.idle, t: Math.random() * 2, prev: c.idle, pt: 0, mix: 0, hc: 'idle', hp: 'idle', hm: 0, ht: 0, yaw: tm ? Math.PI : 0, flip: tm ? -1 : 1, st: '', atk: 0, flash: 0, fade: 1, arm: 0, push: 0, want: 0 }; this.oa.set(id, a); } return a; }
  play(a, clip, blend = .16, restart = true) { if (a.cur === clip && !restart) return; a.prev = a.cur; a.pt = a.t; a.mix = 1; a.bl = blend; a.cur = clip; a.t = 0; }
  // 장수의 그림에는 누운 칸이 없어서, 고개를 떨군 그림이 옅어지는 동안 같은 편의 쓰러진 말과 사람을 장수 크기로 겹쳐 눕힌다
  fell(a, tm, x, z, s) { const cs = this.cs; if (!a.thud) { a.thud = 1; this.fx.dust?.(x, z, 1.5); } const y = this.lay(x, z); cs.put(cs.kinds.cav, x, y, z, a.yaw, TALLNESS.off / TALLNESS.cav * .94, this.clips[TYPE.CAV].die1, a.lain - .15, 0, 0, 0, tm, 0, s * a.fade, .37, a.flip < 0 ? -1 : 1); }
  drawOfficer(o, tm, x, z, sp, yaw, dt) {
    const a = this.off(o.id, tm), up = lift(this, a, o, dt); x += a.ox || 0; z += a.oz || 0; const y = (a.fallen ? this.lay(x, z) : this.stand(x, z, TALLNESS.off * .44, 1.15)) + up, cs = this.cs; if (a.fallen) a.lain = (a.lain || 0) + dt; const solid = !!cs.solid?.(o.id), down = a.fallen && this.clips && !solid ? ease(clamp((a.lain - .55) / .3, 0, 1)) : 0; if (solid && a.fallen && !a.thud && a.lain > .7) { a.thud = 1; this.fx.dust?.(x, z, 1.5); } a.t += dt; a.pt += dt; a.mix = Math.max(0, a.mix - dt / (a.bl || .16)); a.flash = Math.max(0, a.flash - dt * 8); const aim = castYaw(a, o); a.yaw += wrap((aim ?? yaw) - a.yaw) * Math.min(1, (dt || .016) * (aim === null ? 9 : 26)); a.flip = this.turn(a.flip, a.yaw, aim === null ? dt : dt * 4);
    const want = a.fallen ? 'fall' : a.rear > 0 ? 'rear' : sp > 5 ? o.flight >= 0 && this.r ? 'flee' : 'gallop' : sp > .4 ? 'walk' : 'idle'; a.rear = Math.max(0, (a.rear || 0) - dt); if (want !== a.hc) { a.hp = a.hc; a.hpt = a.ht; a.hc = want; a.hm = 1; if (want === 'fall' || want === 'rear') a.ht = 0; } a.hm = Math.max(0, a.hm - dt / .2); a.hpt = (a.hpt || 0) + dt; a.ht += dt * (want === 'gallop' || want === 'flee' ? clamp(sp / 8, .6, 1.6) : want === 'walk' ? clamp(sp / 4.4, .4, 1.5) : 1);
    if (!a.cur.loop && a.t >= a.cur.dur && !a.fallen) this.play(a, sp > 1 ? a.c.gallop : a.c.idle, .2); else if (a.cur.loop) { const w = sp > 1 ? a.c.gallop : a.c.idle; if (a.cur !== w && a.cur !== a.c.cheer) this.play(a, w, .22); }
    if (a.line) cs.mark = a.line; a.line = null; cs.edge = a.edge || 0; a.edge = 0; if (a.lit > 0) { this.litG[3] = .3 + .65 * a.lit; cs.glow = this.litG; } dress(this, a, o, x, y, z, up, dt); cs.who = o.id; cs.aim = a.fallen ? a.yaw : aim ?? yaw; cs.wait = o.warn ? a.wait : 0; const vl = veil(this, a, o, dt); if (vl > .02) cs.putOfficer(o.id, x, y, z, a.yaw, 1, a.cur.i, a.t, a.prev.i, a.pt, ease(a.mix), a.hc, a.ht, a.hp, a.hm, tm, a.flash, a.fade * (1 - down) * vl, a.hpt, a.turnF ?? a.flip); else cs.unseen?.(); if (down > 0) this.fell(a, tm, x, z, down); a.x = x; a.y = y; a.z = z; return a;
  }
  // 말 두 마리가 겹쳐 서지 않게, 맞붙은 두 장수를 화면에서만 양옆으로 벌린다
  apart(k, dt) {
    const r = this.r, at = (o, p) => lerp(o['p' + p], o[p], k); for (const L of r.off) for (const o of L) this.off(o.id, o.team).want = 0;
    for (const o of r.off[0]) for (const e of r.off[1]) { if (o.out || e.out || o.hp <= 0 || e.hp <= 0 || o.h > .2 || e.h > .2) continue; const a = this.off(o.id, 0), b = this.off(e.id, 1), dx = at(e, 'x') - at(o, 'x'), dz = Math.abs(at(e, 'z') - at(o, 'z')), q = 1 - Math.max(0, dz - 1.4) / 1.6, need = 5.4 - Math.abs(dx); if (need <= 0 || q <= 0) continue; const s = Math.abs(dx) > .6 ? Math.sign(dx) : 1, w = need / 2 * Math.min(1, q); a.want -= s * w; b.want += s * w; }
    for (const L of r.off) for (const o of L) { const a = this.off(o.id, o.team); a.push = damp(a.push || 0, a.want, 7, dt); }
  }
  officers(k, dt) {
    const r = this.r, enter = this.mode === 'enter'; this.apart(k, dt);
    for (let tm = 0; tm < 2; tm++) for (const o of r.off[tm]) {
      const a = this.off(o.id, tm), dir = tm ? -1 : 1; if (a.gone) continue; let x = lerp(o.px, o.x, k) + this.x0 + a.push, z = lerp(o.pz, o.z, k), sp = Math.hypot(o.x - o.px, o.z - o.pz) / TICK;
      if (enter) { const w = clamp(this.eT / 2.2, 0, 1), q = w * w; if (a.ex != null) { sp = Math.abs(a.ex - x) * w * .9; x = lerp(x, a.ex, q); z = lerp(z, a.ez, q); } else { x -= dir * q * 40; sp = w * 26; } if (sp < 2 && !a.hail) { a.hail = 1; a.rear = 1.1; this.play(a, a.c.cheer.loop ? a.c.cast : a.c.cheer, .2); } sp = Math.min(sp, 11); }
      else {
        if (o.atkN !== a.atk) { a.atk = o.atkN; const n = 1 + o.atkN % 3; this.play(a, clipFor(this, a, 1) || a.c[o.bow ? (o.atkK === 'shot' ? 'shoot' : 'attack2') : 'attack' + n] || a.c['attack' + n], .08); a.sw = a.cur.dur; a.cc = a.cur; a.cut = o.atkK === 'shot' ? o.looseT : o.cutT; if (o.atkK === 'shot' && !(o.looseT > 0) && a.cur.name === 'shoot' && this.cs.solid?.(o.id)) { a.t = a.cur.hit; a.bl = .06; }      // 무장기의 화살은 이 틱에 이미 떠났다. 3D에서는 시위를 놓는 순간부터 보인다
 if (o.atkK !== 'shot') this.bs.swing(x, n, ((o.cutT - r.tick) * TICK - this.acc) / (this.speed || 1), tm); }
        if (a.cc === a.cur && a.cur.hit && a.cut > 0) { a.yaw = o.face; a.flip = this.turn(a.flip, o.face, dt * 3); } if (a.cc === a.cur && a.cur.hit && a.cut > 0) a.t = Math.max(0, a.cur.hit + (r.tick - a.cut) * TICK + this.acc) - dt;      // 장수의 칼도 계산의 틱을 그대로 따른다
        if (o.st !== a.st) { if (o.st === 'cast') { this.play(a, a.c.cast, .1); a.rear = 1; } else if (o.st === 'dash') this.play(a, clipFor(this, a) || a.c.dash, .08); else if (o.st === 'hit') { this.play(a, a.c.hit, .06); a.flash = Math.max(a.flash, .45); } else if (o.st === 'fall') { a.fallen = true; this.play(a, a.c.fall, .1); } else if (o.st === 'cheer') { this.play(a, a.c.cheer, .2); a.rear = 1.1; } a.st = o.st; }
        if (o.warn && !a.fallen && a.cur !== a.c.hit) { if (a.cur !== a.c.cast || a.wq !== o.warn && a.t > .06) this.play(a, a.c.cast, .1); a.wq = o.warn; const H = a.cur.hit || .27, left = (o.warn.t1 - r.tick) * TICK - this.acc; a.t = (left < H * .11 ? H - left : Math.min(a.t + dt, H * .89)) - dt; a.wait = left; }      // 알리는 동안에는 무기를 가장 높이 치켜든 채로 벼르다가, 떨어지는 순간에 맞춰 내리친다
        const oh = (r.tick - (o.hitT ?? -999)) * TICK + this.acc, op = o.hitP || 0; if (op >= .5 && oh < JOLT && !a.fallen) { const q = shove(oh, op), c = Math.cos(o.hitA); x += c * q; z -= Math.sin(o.hitA) * q; this.cs.hurt(oh, op, c); this.cs.hurtA = o.hitA; if (oh < .1) a.flash = oh < .05 ? .55 : (.1 - oh) * 5.5; } a.lastHp = o.hp;
      }
      let face = o.face; if (o.out && !a.fallen && !enter) { const q = this.ridesOff(a, o, dir, x, z, dt); x = q.x; z = q.z; sp = q.v; face = q.yaw; if (a.fade <= 0) continue; } if (a.fallen && !enter && a.lain > 5) { a.fade = Math.max(0, a.fade - dt * .6); if (a.fade <= 0) continue; }
      if (!tm && !enter && !a.fallen && !o.out && this.cmd) { sp = this.cmd.lead(a, sp, dt); x += a.lx; z += a.lz; }      // 명령한 순간의 몸짓
      if (this.mode === 'fight' && !a.fallen && !o.out && o.hp > 0) { const my = o === this.lead(0); if (!hidden(this, o)) { a.line = tm ? FOE : my ? MINE : null; a.edge = tm ? 2 : my ? 1 : 3; } } if (a.tw) twins(this, a, o, tm, dt); this.drawOfficer(o, tm, x, z, sp, face, dt); a.sp = sp; if (a.vl < .1) { a.trX = x; a.trZ = z; continue; }   // 내 장수는 금빛, 적장은 붉은 줄이 몸과 발밑을 두른다
      if (TRAIL.has(a.cur.name) && !(a.cc === a.cur && a.cur.hit) && dt > 0) { const hop = Math.hypot(x - (a.trX ?? x), z - (a.trZ ?? z)); if (hop > 9) a.tc = null; const solid = this.cs.solid?.(o.id), no = o.id + trailNo(a, solid), n = solid ? clamp(Math.round(dt / .010), 1, 5) : 1, near = hop < 3;      // 한 프레임에 9m 넘게 옮겨 갔으면 순간이동이다: 두 자리를 칼빛으로 잇지 않는다. 3D 모델은 칼이 길어, 프레임 사이를 0.01초마다 채워 찍어야 칼빛이 둥글게 이어진다
        for (let j = n - 1; j >= 0; j--) { const back = dt * j / n, tp = this.cs.tip?.(o.id, back); if (!tp) continue; const q = near ? j / n : 0, mx = ((a.trX ?? x) - x) * q, mz = ((a.trZ ?? z) - z) * q; const co = a.mv && r.tick <= a.mv.end ? a.mv.c : tm; this.fx.trail?.(no, tp.gx + mx, tp.gy, tp.gz + mz, tp.tx + mx, tp.ty, tp.tz + mz, co, undefined, undefined, back); const t2 = solid && this.cs.tip(o.id, back, this.tipL ||= {}, 1); if (t2) this.fx.trail?.(no + 'L', t2.gx + mx, t2.gy, t2.gz + mz, t2.tx + mx, t2.ty, t2.tz + mz, co, undefined, undefined, back); } } a.trX = x; a.trZ = z;
      if (o.flight >= 0 && !enter) this.chase.trail(a, x, z, sp, dt); if (sp > 3 && dt > 0 && (a.dst = (a.dst || 0) + dt * sp) > 1.6) { a.dst = 0; if (this.wet(x, z)) { this.fx.splash?.(x, z, .8); this.bs.splash(x); } else { this.fx.dust?.(x, z, .5); this.bs.hoof(x); } }
    }
  }
  // 달아나던 빠르기 그대로 이어 달린다. 다리와 성문은 어귀로 모여 지나고, 진영 끝에서 한참 벗어나면 옅어진다
  ridesOff(a, o, dir, x, z, dt) {
    const q = a.off ||= { x, z, v: Math.max(3, a.sp || 0), yaw: 0 }, [gx, gz, h] = this.route(q.x, q.z, q.x - dir * 60, clamp(q.z, -26, 26)), dx = gx - q.x, dz = gz - q.z, d = Math.hypot(dx, dz) || 1; q.v += ((o.flight >= 0 ? 12.5 : 8) - q.v) * Math.min(1, dt * 2);
    if (a.thru && -dir * (q.x - this.x0) > GEO.exit + .9) { a.thru = 0; const p = this.env.camp?.trap?.breach(o.team, q.z); if (p) { this.fx.breach?.(p.x, q.z, -dir, this.env.colors[1 - o.team]); this.bs.breach?.(p.x); if (Math.abs(p.x - this.cam.x) < 60) this.bump(.5); } }      // 이름난 말이 십면매복의 거마를 들이받는다
    q.x += dx / d * q.v * dt; q.z += dz / d * q.v * dt; if (h) q.z += (clamp(q.z, -h, h) - q.z) * Math.min(1, dt * 7); q.yaw = Math.atan2(-dz, dx); if (-dir * (q.x - this.x0) > GEO.exit + 16) a.fade = Math.max(0, a.fade - dt * 1.2); return q;
  }
  wet(x, z) { if (this.env?.waterAt) return this.env.waterAt(x, z) > this.env.heightAt(x, z) + .02; const t = this.b.zones[Math.round(x / ZW) + 2]?.terrain; return t === 'ford' && Math.abs(x - Math.round(x / ZW) * ZW) < GEO.ford; }
  // 차례를 기다리는 장수들은 전장 양쪽에 깃발을 들고 서 있다. 전선이 옮겨 가면 함께 달려간다. 화면 아래쪽은 장수 고르는 판이 덮으므로 옆과 뒤로 늘어선다. 싸우는 동안에는 싸움이 닿지 않는 곳(|x| 50 밖)에 있는다
  waiting(dt) {
    const b = this.b, X = this.ox, R = this.r, idle = this.mode === 'idle' && !R; b.sides.forEach((s, tm) => { let j = 0; const dir = tm ? -1 : 1; s.officers.forEach((o, i) => {
      if (R && !idle && R.off[tm].some(q => q.id === o.id)) return; const a = this.off(o.id, tm);
      if (this.outs[tm].has(i)) { if (a.x == null || a.fade <= 0) return; a.fade = Math.max(0, a.fade - dt * .8); if (!a.fallen) a.x -= dir * 11 * dt; this.drawOfficer(o, tm, a.x, a.z, a.fallen ? 0 : 11, a.fallen ? a.yaw : tm ? 0 : Math.PI, dt); return; }
      const W = [[0, 0], [6.4, -4.4], [12.4, .2], [18, -4.2], [23.6, .4]][j % 5], tx = X - dir * ((idle ? 22 : ZW / 2 + 7) + W[0]), tz = W[1] * (this.b.zones[this.b.front]?.terrain === 'street' ? .68 : 1); j++; if (a.x == null) { a.x = tx; a.z = tz; } const [gx, gz, h] = this.route(a.x, a.z, tx, tz), dx = gx - a.x, dz = gz - a.z, d = Math.hypot(dx, dz), far = Math.hypot(tx - a.x, tz - a.z), v = far > .25 ? Math.min(34, 2.5 + far * 1.5) : 0, st = Math.min(d, v * dt); if (h && Math.abs(a.z) > h) a.z += (clamp(a.z, -h, h) - a.z) * Math.min(1, dt * 7); if (d > 1e-3) { a.x += dx / d * st; a.z += dz / d * st; }
      this.drawOfficer(o, tm, a.x, a.z, v, d > 1.5 ? Math.atan2(-dz, dx) : tm ? Math.PI : 0, dt); const bx = a.x - dir * 3.4, bz = a.z - (j & 1 ? 5.2 : 1.2); this.cs.putBanner(o.id, bx, this.stand(bx, bz, TALLNESS.foot * .48), bz, tm);
    }); });
  }
  // 성벽 위의 궁수. 성문 앞에서 싸우는 동안 활을 쏘고, 성문이 부서지면 물러난다
  wallmen(dt) {
    const A = this.env.archers; if (!A?.length || this.gateDown) return; const gi = this.b.zones.findIndex(z => z.terrain === 'gate'); if (Math.abs(this.cam.x - this.zoneX(gi)) > ZW * .7) return;
    const cs = this.cs, T = (this.clips ||= this.clipTable())[2], tm = 1 - this.b.attacker, on = this.mode === 'fight' && this.zone === gi, W = this.wm ||= A.map((_, i) => ({ t: i * .37, c: T.idle, p: T.idle, pt: 0, m: 0, next: .4 + (i * .618 % 1) * 2.6 }));
    const go = (w, c) => { w.p = w.c; w.pt = w.t; w.c = c; w.t = 0; w.m = 1; };
    let D = null; if (cs.solid?.(cs.kinds.bow, tm)) { cs.body.wall = A.map(a => ({ x: a.x, y: a.y + .62, z: a.z, yaw: a.yaw })); if (on) { D = new Map(); const Q = this.r?.arrows, now = this.r ? this.r.tick + this.acc / TICK : 0; if (Q) for (let k = 0; k < Q.n; k++) if (Q.kind[k] === 1 && Q.t0[k] > now) { let b = -1, bd = 9; A.forEach((a, i) => { const d = Math.abs(a.z - Q.z0[k]); if (d < bd) { bd = d; b = i; } }); if (b >= 0) D.set(b, Math.min(D.get(b) ?? 9, (Q.t0[k] - now) * TICK)); } } }
    A.forEach((a, i) => { const w = W[i]; w.t += dt; w.pt += dt; w.m = Math.max(0, w.m - dt / .16); const due = D?.get(i); if (due !== undefined) { const h = T.info[T.shoot]?.hit ?? .333, u = h - due; if (u >= 0 && !(w.c === T.shoot && w.t < h + .1)) { go(w, T.shoot); w.t = u; } }      // 3D: 성벽의 화살이 떠나는 때에 맞추어 그 자리의 궁수가 시위를 놓는다
      if (w.c === T.shoot) { if (w.t > (T.info[w.c]?.dur || 1.6)) go(w, on ? T.brace : T.idle); } else if (on && !D && (w.next -= dt) <= 0) { w.next = 1.2 + (i * .371 + this.time) % 1 * 2.4; go(w, T.shoot); } w.f = this.turn(w.f ?? (tm ? -1 : 1), a.yaw, dt); cs.who = 3900 + i; cs.aim = a.yaw; cs.put(cs.kinds.bow, a.x, a.y + .62, a.z, a.yaw, 1.04, w.c, w.t, w.p, w.pt, ease(w.m), tm, 0, 1, (i * .137 + .05) % 1, w.f); });
  }
  // 무장기와 불이 둘레를 비추는 빛
  lights(dt) { const r = this.r, q = r && r.fields?.find(f => f.el === 'fire' && f.t0 <= r.tick && f.t1 > r.tick); if (q) this.glow.keep('fire', q.x + this.x0, this.env.heightAt(q.x + this.x0, q.z) + 3, q.z, (q.r || 8) * 1.2 + 3, .75); this.glow.update(dt, this.time); }
  readOuts() { this.outs = [0, 1].map(t => { const c = this.b.choices?.(t) || []; return new Set(c.filter(x => x.state === 'out').map(x => x.i)); }); }
  // 다리와 성문처럼 좁은 곳(세계 좌표). 판 사이에 옮겨 가는 병사가 물이나 성벽을 가로지르지 않게 한다
  narrows() { if (this.nar) return this.nar; const L = this.env.land, N = L.rivers.filter(r => r.k !== 'ford').map(r => ({ a: r.x - r.half - 2.4, b: r.x + r.half + 2.4, h: GEO.bridge - 1 })); if (L.dir) { const g = [L.gateX - L.dir, L.gateX + L.dir * 17].sort((a, b) => a - b); N.push({ a: g[0], b: g[1], h: 5.4, wall: 1 }); } return this.nar = N; }
  // (x,z)에서 (tx,tz)로 갈 때 바로 다음에 디딜 곳. 앞에 좁은 곳이 있으면 그 어귀로 먼저 모인다
  route(x, z, tx, tz, va) { const s = tx < x ? -1 : 1; let best = null, bd = 1e9; for (const q of this.narrows()) { const swim = va !== undefined && !q.wall && Math.abs(z) > q.h + .4; if (x > q.a && x < q.b) return va === undefined ? [tx, clamp(tz, -q.h, q.h), q.h] : swim ? [x + s * 8, z, 0, 1] : [x + s * 7, (va * 2 - 1) * q.h * .86, q.h]; if (swim && Math.abs(z) > 15) continue; const m = s > 0 ? q.a : q.b, d = (m - x) * s; if (d >= 0 && (tx - m) * s > 0 && d < bd) { bd = d; best = q; } } return best && bd < 70 ? va !== undefined ? [s > 0 ? best.a + 2 : best.b - 2, (va * 2 - 1) * best.h * .86, 0] : (Math.abs(z) > best.h ? [s > 0 ? best.a : best.b, clamp(z, -best.h * .9, best.h * .9), 0] : [tx, clamp(tz, -best.h, best.h), 0]) : [tx, tz, 0]; }
  // 판이 끝난 뒤에도 남은 병사가 보인다: 이긴 쪽은 다음 구역으로 옮겨 서고, 진 쪽은 걸어서 물러난다(run). 뿔뿔이 달아나지 않는다
  keepRest() {
    const r = this.r, w = r.over?.winner ?? -1, q = this.rem = [], rush = this.b.gateBroken && !this.gateDown ? .8 : 0;      // rush: 성문이 부서질 때는 진 쪽 병사가 사라진 뒤에 달려 들어간다
    if (!this.clips) return; for (let tm = 0; tm < 2; tm++) {
      const dir = tm ? -1 : 1, L = []; for (let i = 0; i < r.n; i++) if (r.team[i] === tm && r.st[i] !== ST.DEAD && r.st[i] !== ST.GONE && r.hp[i] > 0) L.push(i); L.sort((a, b) => dir * (r.x[b] - r.x[a])); const wide = L.length && rides(r, L[0]) ? 9 : 13;
      L.slice(0, 170).forEach((i, k) => { this.cs.adopt?.(1600 + q.length, i); q.push({ id: 1600 + q.length, ty: lookOf(r, i), fl: this.fk[i], arm: this.fk[i] && this.bear[this.bi[i]]?.big ? r.type[i] : -1, tm, dir, run: tm !== w, x: r.x[i] + this.dx[i] + this.x0, z: r.z[i] + this.dz[i], yaw: this.yaw[i], f: this.flip[i], c: this.cA[i], t: this.tA[i], c0: 0, t0: 0, m: 0, va: r.va[i] / 255, col: k % wide, row: k / wide | 0, wide, fade: this.fade[i], wait: rush + (k / wide | 0) * .05 + r.va[i] / 900, ht: i * .13 }); });
    }
  }
  drawRest(dt) {
    const cs = this.cs, C = this.clips, X = this.ox; if (!C || !this.rem.length) return; let live = 0; const span = this.b.zones[this.b.front]?.terrain === 'street' ? GEO.street * 2 - 12 : 56; for (const q of this.rem) {
      if (q.gone || q.run && Math.abs(q.x - this.cam.x) > this.cam.d * .75 + 8) q.fade -= dt * (q.gone ? 1.4 : 1); if (q.fade <= 0) continue; live++; const T = C[q.ty]; let sp = 0, yaw = q.yaw;
      if (q.run) { sp = q.ty > 2 ? 3.3 : 2.5; const [gx, gz, h] = this.route(q.x, q.z, q.x - q.dir * 40, q.z, q.va), dx = gx - q.x, dz = gz - q.z, d = Math.hypot(dx, dz) || 1; q.x += dx / d * sp * dt; q.z += dz / d * sp * dt; if (h) q.z = clamp(q.z, -h, h); yaw = Math.atan2(-dz, dx); if (this.gateT > 2.6) { const L = this.env.land, e = L.gateX - L.dir * (1.2 + q.va * 6); if ((q.x - e) * L.dir > 0 && q.dir !== L.dir) { q.x = e; sp = .8; } } if (this.gateT > 0 && this.gateT < 3.05 && q.dir !== this.env.land.dir) q.gone = 1; } else if ((q.wait -= dt) < 0) { const tx = X - q.dir * (GEO.front + q.row * (q.ty > 2 ? 4.4 : 2.9)), tz = (q.col - (q.wide - 1) / 2) * (span / q.wide) + (q.va - .5) * .5, [gx, gz, h, swim] = this.route(q.x, q.z, tx, tz, q.va), dx = gx - q.x, dz = gz - q.z, d = Math.hypot(dx, dz); if (h && Math.abs(q.z) > h) q.z += (clamp(q.z, -h, h) - q.z) * Math.min(1, dt * 7); if (d > .12) { sp = Math.min(swim ? 13 : 28, 1.2 + Math.max(d, Math.abs(tx - q.x)) * 1.1); const st = Math.min(d, sp * dt); q.x += dx / d * st; q.z += dz / d * st; yaw = d > 1.2 ? Math.atan2(-dz, dx) : q.tm ? Math.PI : 0; } else yaw = q.tm ? Math.PI : 0; }
      const c = sp > 3 && !q.run ? T.run : sp > .3 ? T.walk : q.wait > 0 ? q.c : T.idle; if (c !== q.c) { q.c0 = q.c; q.t0 = q.t; q.m = 1; q.c = c; q.t = q.va * 2; } q.m = Math.max(0, q.m - dt / .2); q.t += dt * (sp > .3 ? clamp(sp / (T.info[c]?.stride || 4), .5, 1.8) : 1); q.yaw += wrap(yaw - q.yaw) * Math.min(1, dt * 9); q.f = this.turn(q.f, q.yaw, dt); const y = this.stand(q.x, q.z, q.ty > 2 ? TALLNESS.cav * .52 : TALLNESS.foot * .3, q.ty > 2 ? .85 : 0), k = this.kindOf[q.ty]; cs.arm = q.arm; if (q.tint) cs.tint = q.tint; if (q.fl && cs.solid?.(k, q.tm)) { cs.bear = cs.yawOf(q.id) ?? q.yaw; cs.mount = q.ty > 2; } if (q.fl) cs.flag(q.x, y, q.z, q.tm, q.f, q.va, T.info[q.c], q.t, q.fade);
      if (q.ty > 2) { q.ht += dt * pace(sp); cs.who = q.id; cs.aim = yaw; cs.putMounted(k, cs.kinds.horse, q.x, y, q.z, q.yaw, 1, q.c, q.t, q.c0, q.t0, q.m, T.horse(ST.RUN, sp), q.ht, q.tm, 0, q.fade, q.va, 0, 0, 0, q.f); } else (cs.who = q.id, cs.aim = yaw), cs.put(k, q.x, y, q.z, q.yaw, 1, q.c, q.t, q.c0, q.t0, q.m, q.tm, 0, q.fade, q.va, q.f);
    } if (!live) this.rem = [];
  }
  // 판이 끝나면 쓰러진 병사를 그 자리에 남긴다
  keepFallen() {
    const r = this.r, f = this.fal, C = this.clips; if (!r || !C) return; for (let i = 0; i < r.n; i++) { if (r.st[i] !== ST.DEAD || this.fade[i] <= 0) continue; const j = f.head; f.head = (f.head + 1) % FALLEN; f.n = Math.min(FALLEN, f.n + 1); f.kind[j] = this.kindOf[lookOf(r, i)]; f.clip[j] = this.cA[i]; f.team[j] = r.team[i]; const s = strew(r.va[i], lookOf(r, i), 9); f.x[j] = r.x[i] + this.dx[i] + s[0] + this.x0; f.z[j] = r.z[i] + this.dz[i] + s[1]; f.y[j] = this.env.heightAt(f.x[j], f.z[j]); f.yaw[j] = this.cs.yawOf?.(i) ?? this.yaw[i]; f.t[j] = this.tA[i]; f.seed[j] = r.va[i] / 255; f.flip[j] = (this.flip[i] < 0 ? -1 : 1) * sprawl(r.va[i]); }
  }
  drawFallen(dt) { const f = this.fal, cs = this.cs, X = this.cam.x; for (let j = 0; j < f.n; j++) { f.t[j] += dt; if (Math.abs(f.x[j] - X) > this.cam.d * .75 + 14) continue; cs.put(f.kind[j], f.x[j], this.lay(f.x[j], f.z[j]), f.z[j], f.yaw[j], 1, f.clip[j], f.t[j], 0, 0, 0, f.team[j], 0, 1, f.seed[j], f.flip[j]); } }

  // ── 계산이 알려 준 일을 효과와 소리와 화면 안내로 바꾼다
  pan(x) { return clamp((x - this.cam.x) / 60, -1, 1); }
  events(r) {
    const X = this.x0, fx = this.fx, ev = r.ev, info = { types: this.types }; let clash = 0;
    for (const e of ev) {
      this.bs.event(e, e.x === undefined ? undefined : e.x + X, info); if (e.t === 'order' && e.team === 0 && !e.kept && this.mode === 'fight') { this.pulse[0] = 1; this.orderMark(e.cmd, r); }   // 명령을 내리면 우리 군사가 한 번 금빛으로 둘러지고 앞줄 땅에 표시가 퍼진다
      if (e.skill && ART.has(e.t)) { onState(this, e, r); this.hooks.event?.(e); continue; }      // 무장기의 휘두름과 화살(swing, shot)은 이름이 여느 칼질과 같아서 skill이 적혔는지로 가린다
      switch (e.t) {
        case 'clash': clash += e.n; break;
        case 'through': { const o = r.off[e.team]?.[e.o || 0], a = o && this.off(o.id, e.team); if (a) { a.thru = 1; a.rear = .7; fx.spur?.(o.x + X, o.z, e.team ? 1 : -1); } break; }      // 막힌 길을 뚫으러 달린다. 진영의 끝에 닿으면 거마가 넘어간다(ridesOff)
        case 'charge': { const S = r.sqs[e.squad]; this.blows.push({ ...e }); if (Math.abs(e.x + X - this.cam.x) < 48) this.kick(S?.ux ?? 1, S?.uz ?? 0, e.cav ? .35 : .25, .35); break; }   // 돌격, 돌진, 쓰러짐의 먼지와 먹은 fx가 병사의 상태를 보고 스스로 그린다
        case 'swing': this.blows.push({ ...e }); if (e.n) this.kick(Math.cos(e.face), -Math.sin(e.face), .05 + Math.min(.05, (e.kill || 0) * .012), .1 + Math.min(.06, (e.kill || 0) * .012)); break;
        case 'shot': { const x0 = e.x + X, x1 = e.tx + X, d = Math.hypot(x1 - x0, e.tz - e.z) || 1; fx.ar?.shoot(x0 + (x1 - x0) / d * 1.6, this.env.heightAt(x0, e.z) + 3.1, e.z + (e.tz - e.z) / d * 1.6, e.t0, x1, this.env.heightAt(x1, e.tz) + 1.7, e.tz, e.t1, 0, 0, 2.7, e.team); this.blows.push({ ...e }); break; }      // 활 든 장수의 굵은 화살
        case 'shothit': if (e.n) { const q = r.off[e.team]?.[e.o || 0], d = q ? Math.hypot(e.x - q.x, e.z - q.z) || 1 : 1; this.blows.push({ ...e }); if (q) this.kick((e.x - q.x) / d, (e.z - q.z) / d, .07, .12); } break;
        case 'duel': if (e.dmg !== undefined && e.dmg < 1) break; this.blows.push({ ...e }); this.kick(e.team ? -1 : 1, 0, .09, .14); break;
        case 'cast': this.onCast(e, r); break;
        case 'warn': { const o = r.off[e.team]?.[e.o || 0], s = artOf(e.skill, e.stage || 1, e.size || 1); if (s && !e.team && o === this.lead(0)) this.showEnd(s.shape, e.x + X, e.z, e.ax + X, e.az); break; }      // 내 큰 무장기: 떨어질 땅이 처음부터 화면에 담긴다
        case 'warnoff': { const o = r.off[e.team]?.[e.o || 0], a = o && this.off(o.id, e.team); if (a && !a.fallen && a.cur === a.c.cast) { this.play(a, a.c.hit, .06); this.kick(e.team ? 1 : -1, 0, .08, .16); } break; }      // 벼르다가 끊겼다: 내리치지 못하고 움찔한다(땅의 테는 fx/tells.js가 스스로 흩는다)
        case 'hit': { const s = artOf(e.skill, e.stage || 1), w = { ...e, x: e.x + X }; if (!s) break; fx.hit?.(w); if (glows(s.el)) this.glow.add(s.el, w.x, this.env.heightAt(w.x, w.z) + 2.5, w.z, s.el === 'lightning' ? { r: 22, k: 1.2, dur: .38 } : { r: 17, k: .95, dur: .85 }); this.bump(s.role === 'aid' ? .05 : (.2 + Math.min(.62, (e.n || 0) * .045)) * (e.i ? .55 : 1)); break; }
        case 'rush': case 'hunt': case 'huntend': case 'strike': case 'leap': case 'land': case 'zig': case 'turn': case 'self': onMove(this, e, r); break;   // 새 모양의 무장기: 효과와 장수의 몸짓
        case 'echo': this.onEcho(e, r); break;
        default: if (STATE.has(e.t)) onState(this, e, r); break;      // 상태와 땅에 남는 것
        case 'fall': if (r.off[e.team]?.length < 2) fx.cancel?.(e.team); if (r.over) this.look1 = { x: e.x + X, z: e.z, t: 1.8 }; this.bump(.4); break;
      }
      this.hooks.event?.(e);
    }
    ev.length = 0; this.clash = Math.max(this.clash || 0, Math.min(1, clash / 10));
  }
  onCast(e, r) {
    const o = r.off[e.team]?.[e.o || 0], stage = e.stage || o?.arts?.[e.slot] || 1, size = e.size || o?.sk?.[e.slot]?.size || 1, s = artOf(e.skill, stage, size), X = this.x0; if (!s) return; const w = o?.warn, x = (w ? w.x : o ? o.x + this.off(o.id, e.team).push : e.x) + X, z = w?.z ?? o?.z ?? e.z, ax = e.ax + X, az = e.az; if (!e.team && o === this.lead(0) && !w) this.showEnd(s.shape, x, z, ax, az); const tm = this.fx.castStart?.(e.skill, x, z, ax, az, e.team, stage, size) || {};
    // 싸움도 카메라도 멈추지 않는다. 쓴 자리에서 곧바로 시작하고, 용과 호랑이는 제 이름에 든 무장기에서만 나온다
    { const q = Math.min(1, 6 / (Math.hypot(ax - x, az - z) || 1)); this.glow.add(s.el, x + (ax - x) * q, this.env.heightAt(x, z) + 2.2, z + (az - z) * q, { r: 13, k: .5, dur: .6 }); } this.fx.beast?.(s.beast, x, z, ax, az, e.team, { slot: e.slot ?? 3, id: e.skill, off: e.o || 0, stage, size }); this.flashV = this.opt.flash === false ? 0 : (tm.flash ?? .2) * .5; this.bump((tm.shake ?? .2) * .6); this.bs.cast(e.skill, e.slot, this.pan(x), stage); (this.rel ||= []).push({ at: r.tick + WIND, id: e.skill, slot: e.slot, x, o, c: o?.cast_, team: e.team });
    this.fx.release?.(e.skill, x, z, ax, az, e.team, undefined, stage, 0, e.slot ?? 3, size);
  }
  // 강화한 무장기가 또 한 번 친다: 준비 동작 없이 그 자리에서 곧바로
  onEcho(e, r) {
    const o = r.off[e.team]?.[e.o || 0], a = o && this.off(o.id, e.team), size = e.size || o?.sk?.find(q => q?.id === e.skill)?.size || 1, s = artOf(e.skill, e.stage || 2, size), x = e.x + this.x0; if (!s) return; this.fx.release?.(e.skill, x, e.z, (e.ax ?? e.x) + this.x0, e.az ?? e.z, e.team, 0, e.stage || 2, e.i || 1, 3, size); this.bs.release(e.skill, 3, this.pan(x), e.i || 1); this.bump(.4);
    if (a && !a.fallen && s.shape.k !== 'foe') { this.play(a, a.c['attack' + (1 + (e.i || 1) % 3)], .06); a.t = (a.cur.hit || 0) * .8; } this.glow.add(s.el, x, this.env.heightAt(x, e.z) + 2.4, e.z, { r: 18, k: .9, dur: .7 });
  }
  // 내가 쓴 무장기가 닿는 끝까지 잠깐 화면에 담는다(쏟아지거나 나아가는 것은 끝날 때까지). 멀리 가지 않는 것은 화면이 다가간다
  showEnd(h, x, z, ax, az) {
    const q = Math.hypot(ax - x, az - z), round = ROUND.has(h.k), L = round || q < .5 ? 0 : h.k === 'converge' ? q + h.L * .5 : h.L || (h.k === 'arc' ? h.r : h.k === 'combo' ? h.r[h.r.length - 1] : h.k === 'smash' ? h.at + h.r : h.k === 'beasts' ? 34 : q + (h.k === 'foe' ? 0 : h.r || h.R || h.w / 2 || 0)); if (Math.abs(ax - x) <= 46 && L <= 50) this.near = 2.3;
    this.farA = h.k === 'rain' || h.k === 'field' || h.k === 'stars' || h.k === 'flood' || h.k === 'converge' || h.k === 'flit'; if (L > 0) { this.farX = x + (ax - x) / q * L; this.farZ = z + clamp((az - z) / q * L, -34, 34); this.farT = h.k === 'rain' ? clamp(h.dur + 1.3, 1.8, 4.4) : h.k === 'stars' || h.k === 'flit' ? clamp(h.n * h.gap + 1.4, 1.8, 4.6) : h.k === 'salvo' ? h.n * h.gap + .8 : clamp(.5 + L / (h.v || 60), 1.4, h.k === 'storm' ? 4.4 : 2.6); } else this.farT = 0;
  }
  // 명령 표시: 우리 앞줄 가운데에서 줄의 폭만큼
  orderMark(cmd, r) { let x = -99, lo = 99, hi = -99; for (const s of r.squads[0]) if (!s.exit && s.n > 0) { x = Math.max(x, s.cx); lo = Math.min(lo, s.cz); hi = Math.max(hi, s.cz); } if (hi >= lo) this.fx.order?.(cmd === 'withdraw' ? 'retreat' : cmd, x + this.x0 + 3, (lo + hi) / 2, hi - lo + 8, 1, (this.apartX ?? 80) > 16 ? 1 : 0); }
  // 준비 동작이 끝나고 무장기가 터지는 순간의 소리
  strike(q) { if (q) this.bs.release(q.id, q.slot, this.pan(q.x)); }
  // 준비하는 사이에 맞아서 못 쓰게 된 무장기(엔진이 cast_를 지운다)는 기다리던 그림과 소리를 거둔다
  broken(r) { const L = this.rel; for (let i = 0; i < L.length; i++) { const q = L[i]; if (q.c && r.tick < q.at && q.o.cast_ !== q.c) { L.splice(i--, 1); this.fx.cancel?.(q.team, q.id); } } }
  bump(v) { if (this.opt.shake !== false) this.shake = Math.min(1, Math.max(this.shake, v)); }
  // 힘의 방향으로 한 번 밀렸다 돌아오는 흔들림. m 거리(장수의 칼 .05, 첫 충돌 .35), sec 시간. 설정의 화면 흔들림이 꺼져 있으면 없다
  kick(dx, dz, m, sec) { const q = this.kk; if (this.opt.shake === false || q.m * Math.max(0, 1 - q.t / q.T) > m) return; q.x = dx; q.z = dz; q.m = m; q.T = sec; q.t = 0; }
  endFight() { this.mode = 'after'; this.t = 0; this.aim = null; for (let k = 0; k < this.r.off[0].length; k++) this.r.command(0, null, k); this.hooks.over?.(this.r.over); this.bs.over(this.r.over.winner); this.snd?.battle({ clash: 0, march: .3, crowd: .8 }); }
  // 판 사이: 전선이 옮겨 가고 카메라가 다음 구역으로 달려간다
  leave() { const r = this.r; this.keepFallen(); this.keepRest(); this.lastOff = [0, 1].map(t => r.over?.winner === t ? r.off[t].find(o => o.hp > 0)?.id : null); this.r = null; this.mode = 'idle'; this.t = 0; this.readOuts(); if (this.b.gateBroken && !this.gateDown) { this.gateDown = true; this.gateT = 3.3; if (this.b.sides[1 - this.b.attacker].faction === null) { this.gateT = 2.3; this.env.openGate?.(); this.bs.gate(true); this.hooks.gate?.(); } } }      // 주인 없는 성은 두드려 부수지 않는다. 성 사람들이 열어 준다

  // ── 카메라
  // 휠로 정한 거리(가로 30~170m). 한번 정하면 그대로 지킨다. 판 사이에는 따로 센다. fight.js가 부르고, 정한 거리를 설정에 적어 다음 전투에 넘겨준다
  wheel(dy) { const k = this.mode === 'idle' ? 'ownI' : 'own'; this[k] = clamp((this[k] ?? this.cam.d) * Math.exp(dy * .0011), DMIN, DMAX); }
  // 내가 무장기를 쓰는 동안 넓던 화면이 가로 84m까지 천천히 다가간다. 사람이 정한 거리가 있으면 그대로 둔다
  close(d, dt) { this.near = Math.max(0, (this.near || 0) - dt); this.nearW = damp(this.nearW || 0, this.near > 0 ? 1 : 0, this.near > 0 ? 2.7 : .7, dt); return this.own ?? lerp(d, Math.min(d, CLOSE), this.nearW); }
  // 덜컥 출발하거나 멈추지 않는 용수철(꼭 알맞게 눌린 것). w가 클수록 빨리 따라간다
  glide(key, to, w, dt, snap) { const c = this.cam, V = this.vel ||= {}; if (snap) { c[key] = to; V[key] = 0; return; } const v = V[key] || 0, q = c[key] - to, a = (v + w * q) * dt, e = Math.exp(-w * dt); V[key] = (v - w * a) * e; c[key] = to + (q + a) * e; }
  camera(snap, dt = .016) {
    const c = this.cam, g = this.goal, r = this.r, o = this.lead(0), e = this.lead(1); let x = this.ox, z = .5, d = this.b.no ? 104 : 120, p = this.mode === 'idle' ? 27 : PITCH, yaw = 0, k = 2.6, oy = this.mode === 'idle' ? -5 : this.b.per > 1 ? 1.2 : 0;
    if (r && this.mode !== 'idle') { const mx = o ? o.x : 0, front = this.frontX(r, dt); const gap = o && e ? Math.abs(o.x - e.x) : 30, mv = ride(this, o), w = mv ? mv[0] : o?.driven ? .72 : lerp(.36, .1, clamp((gap - 22) / 22, 0, 1)); x = this.x0 + lerp(front, mv?.[2] ?? mx, w); z = o ? lerp(0, o.z, mv ? .6 : o.driven ? .45 : .2) : 0; d = lerp(o?.driven ? NEAR - 4 : NEAR, FAR, ease(clamp(((this.apartX ?? 80) - 16) / 58, 0, 1))); if (!mv && this.fa != null) { const u = ease(clamp((this.apartX - 64) / 56, 0, 1)); x = lerp(x, this.x0 + (o?.driven ? lerp(this.fa, mx, .8) : this.fa) + this.ahead(), u); d = lerp(d, this.span(), u); } if (r.off[0].length > 1 && !o?.driven) { const L = r.off[0].filter(q => !q.out); if (L.length > 1) { const dz = Math.abs(L[0].z - L[1].z); d = Math.max(d, Math.min(130, NEAR - 6 + Math.abs(L[0].x - L[1].x) * .9), Math.min(122, (dz + 9) / .55)); z = lerp(z, (L[0].z + L[1].z) / 2, clamp(dz / 16, 0, .8)); } } if (this.mode === 'fight' && o?.hp > 0) { const A = .24 * this.gfx.camera.aspect, mine = o.driven ? .7 : .62, side = .84, far = e?.hp > 0 && !e.out ? Math.abs(o.x - e.x) : 0, ox = o.x + this.x0; d = this.close(Math.max(d, Math.min(far / (mine + side) / A, BOTH)), dt); if (this.own == null) d = Math.max(d, this.tall(far && far < 64 ? Math.abs(o.z - e.z) : 0, p, oy, dt));
      // [lo, hi]는 카메라가 설 수 있는 자리. 내 장수는 가운데 쪽에, 나머지는 가장자리까지 담고, 함께 담지 못하는 것은 뺀다
      if (this.farT > 0 && this.farA) d = Math.max(d, Math.min((Math.abs(this.farX - ox) + 3) / (mine + side) / A, WIDE)); const U = (this.own ?? d) * A; let lo = ox - U * mine, hi = ox + U * mine; const put = v => { const a = Math.max(lo, v - U * side), b = Math.min(hi, v + U * side); if (a <= b) { lo = a; hi = b; } };
      if (this.farT > 0) { this.farT -= dt; put(ox + clamp(this.farX - ox, -U * 1.4, U * 1.4)); }      /* 내 무장기가 닿는 끝을 적장보다 먼저 담는다 */
      for (const q of r.off[0]) if (q !== o && !q.out && q.hp > 0) put(q.x + this.x0); if (far) put(e.x + this.x0); x = clamp(x, lo, hi); }
      if (this.mode === 'enter') { const u = this.tour ? ease(clamp(this.tourT / (TOUR - .15), 0, 1)) : 1; d = this.span(); x = this.x0 + lerp((this.fb ?? GEO.front) + 8, (this.fa ?? -GEO.front) + this.ahead(), u); } k = mv ? mv[1] : 3; } // 맞서는 두 장수가 화면 안에 있게(멀면 내 장수만)
    const land = this.b.zones[this.zone]?.terrain; if (r && (land === 'gate' || (land === 'bridge' && this.bv.yaw))) {
      const w = land === 'gate' && this.b.attacker === 1 ? -1 : 1, G = land === 'gate' ? this.gv : this.bv; const wide = ease(clamp((d - 78) / 50, 0, 1)); yaw = -w * G.yaw * (1 - .6 * wide); d += G.d; x += w * G.x; p = lerp(G.p, 30, wide); oy += G.y || 0;   // 몰 때도 돌아가지 않는다. 방향키는 fight.js가 화면을 기준으로 바꿔 준다
      if (this.mode === 'fight' && this.own == null && o?.hp > 0 && e?.hp > 0 && !e.out) { const b = yaw * Math.PI / 180; d = Math.max(d, this.tall(Math.abs((e.x - o.x) * Math.sin(b) + (e.z - o.z) * Math.cos(b)), p, oy, 0)); }
    }
    const run = this.chase?.look(x, z, d, o, dt); if (run) { x = run.x; z = run.z; d = Math.max(run.d * 1.2, Math.min(d, 72)); k = Math.max(k, run.k); }      // 쫓고 쫓기는 동안(chaseview.js)
    if (r && this.mode === 'fight') { const q = this.keepIn(x, z, this.own ?? d, p, yaw, oy, o, e, r.off[0].length > 1 ? r.off[0].find(q => q !== o && !q.out && q.hp > 0 && Math.abs(q.x - (o?.x ?? 0)) < 100) : null); x = q.x; z = q.z; }
    if (this.mode === 'after' && r?.over) { const w = r.over.winner, q = this.look1; if (q) { x = q.x; z = q.z; d = 58; oy = 2; } else if (w === 1 && this.fled(r)) { const a = this.fled(r); x = a.x + 5; z = a.z; d = 66; oy = 1; } else if (w >= 0) { const v = r.off[w]?.find(q => !q.out) || r.off[w]?.[0]; if (v) { x = v.x + this.x0 + (w ? -6 : 6); z = v.z; d = 72; oy = 1; } } k = 1.7; p = 28; }
    if (this.gateT > 0) { const L = this.env.land; x = L.gateX - L.dir * 7; z = 0; d = lerp(62, 70, clamp(this.gateT / 3.3, 0, 1)); p = 22; yaw = -L.dir * 24; oy = 1.6; k = 4.6; } // 성문이 부서지는 동안에는 성문 앞에 머문다
    if (this.look1 && (this.look1.t -= dt) <= 0) this.look1 = null;
    const eye = this.cmd?.look?.(x, z, d, dt); if (eye) { x = eye.x; z = eye.z; d = eye.d; k = Math.max(k, eye.k); }      // 손으로 옮긴 카메라(command.js)
    if (this.slow) { d *= .93; }
    const own = this.mode === 'idle' ? this.ownI : this.own; d = own ?? d; const lim = 2.5 * ZW, w = 2 * k, near = own && Math.abs(own - c.d) > .3 ? 11 : 3.4; g.x = clamp(x, -lim, lim); g.z = z; g.d = clamp(d, DMIN, DMAX); g.p = p; g.yaw = yaw; const wx = this.mode === 'idle' ? w * ease(clamp(this.t / .8, 0, 1)) : this.mode === 'fight' && r && k < 3.5 ? w * lerp(.3, 1, ease(clamp(r.tick / 45, 0, 1))) : w;      // 판 사이에는 먼저 물러서고, 옆으로는 천천히 움직이기 시작한다
    const reach = 2 * SWIFT * (eye?.k ? 3 : 1) / Math.max(wx, .1); this.glide('x', snap ? g.x : c.x + clamp(g.x - c.x, -reach, reach), wx, dt, snap); this.glide('z', g.z, w, dt, snap); this.glide('d', g.d, near, dt, snap); this.glide('p', g.p, Math.min(w, 5), dt, snap); this.glide('yaw', g.yaw, Math.min(w, 5), dt, snap); this.glide('y', this.env ? this.env.heightAt(c.x, c.z) + 1.7 + oy : 1.7, Math.min(w, 6), dt, snap);
    if (r && this.mode === 'fight' && !snap) this.leash(o); this.shake = Math.max(0, this.shake - dt * 2.4); const s = Math.min(.35, this.shake * .42), t = this.time * 31, K = this.kk, ku = K.t / K.T, kg = ku < 1 ? K.m * (1 - ku) ** 1.6 * Math.cos(ku * Math.PI * (K.T > .2 ? 4 : 1.5)) : 0; K.t += dt; this.gfx.look(c.x + Math.sin(t * 1.1) * s + K.x * kg, c.y + Math.sin(t * 1.37 + 2) * s + (K.m > .12 ? kg * .4 : 0), c.z + Math.sin(t * .9 + 4) * s * .6 + K.z * kg * .7, c.d, c.p, c.yaw);
  }
  // 두 장수의 이름표가 위쪽 판에, 발이 아래쪽 명령 줄에 가리지 않게 카메라를 옮긴다. 다 담지 못하면 적장, 무장기가 닿는 끝, 우리 편 다른 장수, 내 장수의 차례로 뒤의 것이 앞선다
  keepIn(x, z, d, p, yaw, oy, o, e, mate) {
    const X = this.x0, A = this.gfx.camera.aspect * .24, b = yaw * Math.PI / 180, C = Math.cos(b), S = Math.sin(b), H = (q, w) => this.env ? this.env.heightAt(q, w) : 0, g = H(x, z);
    // n 보는 사람 쪽으로 떨어진 거리, u 화면 오른쪽으로 떨어진 거리. 비스듬히 볼 때만 옆으로도 옮긴다(곧게 볼 때의 옆 자리는 camera가 이미 정했다)
    const fit = (qx, qz, side, tall = 1) => { const [back, near] = this.band(d, p, oy, H(qx, qz) - g, tall), dx = qx - x, dz = qz - z, n = dx * S + dz * C, u = dx * C - dz * S, dn = n - clamp(n, back, near), wide = Math.max(12, d - n) * A * side, du = yaw && side ? clamp(u - clamp(u, -wide, wide), -24, 24) : 0; x += du * C + dn * S; z += dn * C - du * S; };
    if (e?.hp > 0 && !e.out && Math.abs(e.x + X - x) < d * A * 2) fit(e.x + X, e.z, .84); if (this.farT > 0 && this.farZ != null) fit(this.farX, this.farZ, 0, 0); if (mate) fit(mate.x + X, mate.z, 0); if (o?.hp > 0) fit(o.x + X, o.z, .72); return { x, z };
  }
  // 카메라가 늦더라도(휠로 바짝 당겨 놓고 빠른 무장기를 쓸 때) 내 장수는 화면을 벗어나지 않는다: 가장자리에 닿으면 그만큼 곧바로 끌고 간다. 손으로 둘러보는 동안에는 하지 않는다
  leash(o) {
    const a = o?.hp > 0 && !o.out && !this.cmd?.away() && this.oa.get(o.id), c = this.cam; if (!a || a.x == null) return; const b = c.yaw * Math.PI / 180, C = Math.cos(b), S = Math.sin(b), dx = a.x - c.x, dz = a.z - c.z, n = dx * S + dz * C, u = dx * C - dz * S;
    const [back, near] = this.band(c.d, c.p, 0, 0, 1, .8), n1 = clamp(n, back, near), W = Math.max(12, c.d - n1) * .24 * this.gfx.camera.aspect * .9, du = u - clamp(u, -W, W), dn = n - n1; c.x += du * C + dn * S; c.z += dn * C - du * S;
  }
  // 거리 d에서 p도로 내려다볼 때, 화면 가운데에서 보는 사람 쪽으로 [뒤, 앞]m 안에 서야 위쪽 판과 아래쪽 명령 줄에 가리지 않는다. dh는 화면 가운데보다 높이 선 만큼, tall이 0이면 이름표가 없는 땅의 자리
  band(d, p, oy, dh = 0, tall = 1, up = VIEW.up, low = VIEW.low) { const P = p * Math.PI / 180, C = Math.cos(P), S = Math.sin(P), T = Math.tan(13.5 * Math.PI / 180), h = (tall ? (TALLNESS.off + .55) * GU.uStretch.value - .9 : 0) - oy + dh, a = up * T, b = low * T, f = -1.7 - oy + dh; return [(h * C - a * (d - h * S)) / (S - a * C), (b * (d - f * S) + f * C) / (S + b * C)]; }
  // 앞뒤로 dz만큼 떨어진 두 장수가 함께 들어오는 거리. 벌어지면 곧바로 물러나고, 가까워지면 천천히 다가간다(넓어졌다 좁아졌다 하지 않게)
  tall(dz, p, oy, dt) { const q = this.band(50, p, oy), w = this.band(100, p, oy), k = (w[1] - w[0] - q[1] + q[0]) / 50, need = dz > 8 ? Math.min(VIEW.far, 50 + (dz + 1 - q[1] + q[0]) / k) : 0; if (!dt) return need; return this.tallD = Math.max(need, (this.tallD || 0) - dt * 6); }
  // 살아서 진영 끝으로 빠져나간 우리 장수의 자리. 없으면 null
  fled(r) { for (const o of r.off[0]) { const a = o.out && o.hp > 0 && this.oa.get(o.id); if (a?.x != null && !a.fallen && !a.gone && (a.off || o.flight >= 0)) return a; } return null; }
  // 성문 구역은 비스듬히 보므로 우리 군대가 왼쪽으로 치우쳐 보인다: 덜 앞서 본다
  ahead() { return this.b.zones[this.zone]?.terrain === 'gate' ? AHEAD - 9 : this.bows() ? BOW.ahead : AHEAD; }
  // 내가 이끄는 군대가 궁병인가: 화살이 100m까지 날아가므로 적이 다가오는 앞쪽을 더 넓게 보여 준다
  bows() { return this.lead(0)?.troop === 'bow'; }
  span() { return this.bows() ? BOW.d : APART; }
  // 전선의 자리: 양쪽 앞줄 가운데의 평균
  frontX(r, dt = .016) { let a = -ZW / 2, b = ZW / 2, na = 0, nb = 0; for (const s of r.squads[0]) if (!s.exit && s.n > 0) { a = Math.max(a, s.cx); na++; } for (const s of r.squads[1]) if (!s.exit && s.n > 0) { b = Math.min(b, s.cx); nb++; } const f = na && nb ? (a + b) / 2 : 0; this.apartX = na && nb ? Math.max(0, b - a) : 0; this.fa = na ? a : null; this.fb = nb ? b : null; this.fr = damp(this.fr ?? 0, clamp(f, -ZW * .4, ZW * .4), 1.5, dt); return this.fr; }
  // ── 발밑 표시
  marks() {
    // 돌진한 뒤에는 노란 고리가 차오르고, 다 차면 한 번 번쩍이고 사라진다. 아직인데 또 누르면 붉게 깜박인다
    const r = this.r, o = this.lead(0), show = r && this.mode === 'fight'; this.chase?.marks(show, this.vdt || 0); if (this.noDash) { this.noDash = 0; this.noT = this.time; }
    if (show && o && o.hp > 0) { const a = this.off(o.id, 0), wait = o.dashCd - r.tick, rest = wait > 0, full = !rest && wait > -9 && r.tick > 9, q = this.time - (this.noT ?? -9), no = rest && q < .6 && q % .24 < .14, hot = this.cmd?.hot || 0, beat = .5 + .5 * Math.sin(this.time * 17); if (hot > .05) this.ring.show(0, a.x, a.z, 1, 0, [3.3 + .4 * beat, rest ? Math.max(.002, 1 - wait / 150) : 0], { color: '#ff2c14', fill: (.30 + .26 * beat) * hot, alpha: hot }); else if (rest || full) this.ring.show(0, a.x, a.z, 1, 0, [full ? 3.3 : no ? 3.2 : 2.9, rest ? Math.max(.002, 1 - wait / 150) : 0], { color: no ? '#ff6b45' : '#f4cf62', fill: full ? .45 : 0, alpha: 1 }); else this.ring.hide(); } else this.ring.hide(); this.hot = null;
    // 겨누는 그림. 쏘고 던지는 것은 커서 쪽으로 뻗는 길이고, 그 길에서 정말 맞을 적장만 밝힌다(fight.js는 커서에서 가까운 적장을 넣어 둔다)
    if (show && this.aim != null && o) { const id = o.skills[this.aim], q = o.slot(this.aim), s = o.sk?.[this.aim] || artOf(id, q.stage || 1); if (s) { const ok = q.ready || q.lack === 'busy', far = shoots(s.shape), hit = far ? this.preyOn(s.shape, o) : null; this.aimAt = showSkill(this.mark, s, o.x + this.x0, o.z, this.mouse.x, this.mouse.z, { color: ok ? '#f0c95a' : '#8b8378', fill: ok ? .26 : .1, near: s.shape.k === 'foe' && !far ? this.takes(s.shape, o) : undefined }, this.mark2, s.shape.k !== 'foe' ? null : far ? hit && this.oa.get(hit.id) : this.preyAt()); if ((s.shape.k === 'foe' || s.shape.k === 'device') && this.cmd) this.cmd.reach = far ? 0 : s.shape.range; if (far && this.cmd) this.cmd.hover = hit ? { o: hit.k } : null; if (ok && s.kills > 0) this.hot = this.aimAt.f || null; } } else { this.mark.hide(); this.mark2?.hide(); }
  }
  // 내 장수에게서 커서 쪽으로 곧게 쏘면 그 길에서 처음 맞을 적장(battle/moves.js의 touched와 같은 셈)
  preyOn(h, o) {
    const mx = this.mouse.x - this.x0 - o.x, mz = this.mouse.z - o.z, l = Math.hypot(mx, mz), dx = l < .5 ? 1 : mx / l, dz = l < .5 ? 0 : mz / l; let b = null, bd = h.range + .5;
    for (const q of this.r.off[1]) { if (q.out || q.absent || q.hp <= 0 || this.oa.get(q.id)?.x == null || hidden(this, q)) continue; const px = q.x - o.x, pz = q.z - o.z, s = px * dx + pz * dz; if (s > 0 && s < bd && Math.abs(pz * dx - px * dz) <= pathW(h) / 2) { bd = s; b = q; } } return b;
  }
  // 적장 한 명을 노리는 무장기가 고를 적장이 화면에서 선 자리: 커서에서 가장 가까운 적장
  preyAt() { const k = this.cmd?.nearest(this.mouse.x - this.x0, this.mouse.z), o = k == null ? null : this.r.off[1][k], a = o && this.oa.get(o.id); return a?.x != null ? a : null; }
  // 맞붙어 쓰는 무장기가 지금 그 적장에게 닿나. 병사들 뒤에 숨은 적장은 붙어 서도 닿지 않으므로 엔진에게 묻는다(모르는 엔진이면 거리만 본다)
  takes(h, o) { const k = this.cmd?.nearest(this.mouse.x - this.x0, this.mouse.z), q = k == null ? null : this.r.off[1][k]; return q && this.r.magic?.near ? this.r.magic.near(o, h, q) : undefined; }
  // ── 화면 분위기
  mood(dt) {
    const P = this.gfx.post; P.slow = damp(P.slow, this.slow && !this.paused ? 1 : 0, 9, dt); P.dark = damp(P.dark, this.paused ? .55 : 0, 12, dt); this.flashV = Math.max(0, (this.flashV || 0) - dt * 2.6); P.flash = this.flashV > .001 ? this.flashV : 0; const o = this.lead(0); P.hurt = damp(P.hurt, o && this.mode === 'fight' && o.hp / o.hpMax < .28 ? .55 + Math.sin(this.time * 5) * .15 : 0, 4, dt);
  }
  // ── 이어지는 소리
  noise(dt) {
    if (!this.snd || (this._n = (this._n || 0) + dt) < .1) return; this._n = 0; this.clash = Math.max(0, (this.clash || 0) - .06); const r = this.r, f = this.mode === 'fight' && !this.paused, d = clamp(1.25 - this.cam.d / 200, .45, 1);
    this.snd.battle({ clash: f ? this.clash * d : 0, march: r && !this.paused ? clamp((this.runs || 0) / 160, 0, 1) * d : 0, cavalry: r && !this.paused ? clamp((this.hoofs || 0) / 30, 0, 1) * d : 0, crowd: f ? .25 + this.clash * .6 : this.mode === 'after' ? .8 : .08, tension: f && r ? clamp(r.tick * TICK / 80, .2, 1) : .15, fire: r?.fields?.some(q => q.el === 'fire' && q.t1 > r.tick && q.t0 <= r.tick) ? .75 * d : 0, river: this.wetZone() ? (f ? .3 : .55) : 0, insects: this.env.moodName === 'dusk' ? (f ? .3 : .6) : 0, snow: this.env.season === 'winter' ? (f ? .35 : .55) : 0 }); if (this._sl !== this.slow) { this._sl = this.slow; this.snd.slow(this.slow); }
  }
  wetZone() { const t = this.b.zones[this.b.front]?.terrain; return t === 'ford' || t === 'bridge'; }
  // 마우스가 가리키는 땅(세계 좌표)
  point(sx, sy) { const m = GEO.edgeZ, H = (x, z) => this.env ? this.markH(x, clamp(z, -m, m)) : 0; let p = this.gfx.toGround(sx, sy, H(this.cam.x, this.cam.z)); for (let i = 0; i < 3; i++) p = this.gfx.toGround(sx, sy, H(p.x, p.z)); this.mouse.x = p.x; this.mouse.z = p.z; return p; }
  dispose() { this.glow.clear(); this.tags?.dispose(); this.env?.dispose(); this.mark?.dispose(); this.mark2?.dispose(); this.fx.seat = this.fx.lamp = this.fx.say = null; this.ring?.dispose(); this.cmd?.dispose(); this.chase?.dispose(); this.fx.clear?.(); const P = this.gfx.post; P.slow = P.dark = P.flash = P.hurt = P.blur = 0; this.snd?.quiet(); }
}

