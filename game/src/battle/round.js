// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 한 판: 병사, 장수, 화살, 무장기를 1/30초씩 계산한다. 화면이 없어도 돌아가고 같은 씨앗이면 결과가 같다.
import { SKILLS, TACTICS } from '../data/skills.js';
import { ITEMS } from '../data/world.js';
import { FOOT } from '../data/growth.js';
import { TICK, W, D, TYPE, ST, U, RIDER, HARD, adv, advAt, K, SK, GEO, COMMANDS, SHAPE, MASTER, fewOf } from './const.js';
import { rand, gauss, mixSeed } from './rand.js';
import { Grid } from './grid.js';
import { Ground } from './ground.js';
import { seatAll, zoneOf } from './plan.js';
import { Squad, decide, pair, moveFrame, charged, loosen, EVERY, LANES, laneOf } from './squads.js';
import { stepSoldiers, UP } from './soldiers.js';
import { Officer, stepOfficers, readyOf } from './officers.js';
import { FL, flightOrder, startFlight, escaped, wantsOut } from './flight.js';
import { command, free } from './command.js';
import { Arrows } from './arrows.js';
import { Magic } from './cast.js';
import { wayOut } from './area.js';
import { Sense } from './sense.js';
import { Rings } from './ring.js';
import { BasicBrain } from './brain.js';

const TYPES = { sword: 0, spear: 1, bow: 2, cav: 3 };
const ITEM = Object.fromEntries(ITEMS.map(t => [t.id, t]));
const { IDLE, WALK, HIT, AIR, DOWN, RISE, DEAD, GONE, CHEER } = ST;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// 장수가 불러낼 병사의 빈자리: 무장기마다 { type 병종, n 한 번에 나오는 수, times 한 판에 몇 번까지 }. 잠깐 나왔다 가는 병사는 자리를 다시 쓴다
const callsOf = (o, thin) => { const { sk, arts } = readyOf(o); return sk.flatMap((s, i) => { const c = s && arts[i] ? (s.shape.k === 'call' ? s.shape : s.call) : null; return c ? [{ type: TYPES[c.type] ?? TYPES[o.troop] ?? 0, n: Math.max(1, Math.round(c.n * thin)), times: c.dur || i === 3 ? 1 : 4 }] : []; }); };

export class Round {
  constructor({ seed = 1, zone = {}, sides, limit = 125, difficulty = 1, lab = false, auto = false }) {
    this.lab = lab; this.hook = null; this.stay = false;                       // 전투 실험장(lab.js): 병사 없는 장수와 장수 없는 병사들도 나선다. hook은 매 tick 할 일, stay면 아무도 달아나지 않는다
    this.seed = mixSeed(seed); this.zone = zone; this.sides = sides; this.limit = limit; this.difficulty = difficulty ?? 1;
    this.tick = 0; this.ev = []; this.over = null;
    const me = sides.findIndex(s => s.mine), p = me >= 0 ? me : !sides[0].ai !== !sides[1].ai ? (sides[0].ai ? 1 : 0) : -1, hard = p < 0 ? 0 : HARD[auto ? 'auto' : 'lean'][this.difficulty] ?? 0; this.hard = [0, 1].map(t => (t === p ? -hard : hard)); this.me = p;     // 난이도는 사람의 편(mine)에 견줘 정한다. 전투를 맡겨도 그대로다. me: 사람의 편(없으면 -1)
    const g = this.ground = new Ground(this.seed, zone); this.trees = g.trees;
    this.thin = zone.thin ?? 1;                                                                                // 예상을 셀 때 병사를 줄인 비율: 무장기의 몫과 걷는 병사의 수도 그만큼 줄인다
    const heads = sides.flatMap(s => s.troops.filter(m => m > 0)), each = heads.reduce((a, b) => a + b, 0) / Math.max(1, heads.length) / this.thin, two = clamp((heads.length - 2) / 2, 0, 1), table = advAt(each, two); this.dense = 1 - K.dense * two * clamp((each - 55) / 95, 0, 1.5); this.few = fewOf(each);               // 병사가 얼마나 적은 싸움인가(0 넉넉하다, 1 장수마다 55명)
    this.advT = Float32Array.from({ length: 64 }, (_, q) => { const a = q >> 4, am = q >> 3 & 1, b = q >> 1 & 3, bm = q & 1; return adv(table, a, am, b, bm); });
    this.calls = sides.map(s => [0, 1].map(k => (s.officers[k] && (s.troops[k] > 0 || lab) ? callsOf(s.officers[k], this.thin) : [])));
    const men = this.regular = sides[0].troops.reduce((a, b) => a + b, 0) + sides[1].troops.reduce((a, b) => a + b, 0), n = this.n = men + this.calls.flat(2).reduce((a, c) => a + c.n * c.times, 0), cap = n + 4;      // 불려 나올 병사의 빈자리는 맨 뒤에 있다
    const F = () => new Float32Array(cap), I = () => new Int32Array(cap), B = () => new Uint8Array(cap);
    // 화면이 바로 읽는 배열(병사 0~n-1, 그 뒤 네 칸은 장수의 몸)
    this.x = F(); this.z = F(); this.px = F(); this.pz = F(); this.y = F(); this.face = F(); this.hp = F();
    this.type = B(); this.team = B(); this.squad = B(); this.st = B(); this.va = B(); this.stT = I(); this.atT = I();
    // 계산에만 쓰는 배열
    this.nx = F(); this.nz = F(); this.vx = F(); this.vz = F(); this.vy = F(); this.fx = F(); this.fz = F(); this.jx = F(); this.jz = F(); this.back = F(); this.sx = F(); this.sz = F();
    // 병종과 말: mount 보병 종인데 말을 탔나, ride 말을 탔나(기병 포함), arm 든 무기(0 칼, 1 창, 2 활, 3 기병의 창), mt 움직임의 종류(걷는 병종이거나 3), guest 불려 나온 병사(끝나면 사라진다)
    this.mount = B(); this.ride = B(); this.arm = B(); this.mt = B(); this.guest = B();
    // 무장기가 남기는 형편(그 tick까지): halt 굳었다 · vuln 더 다친다 · weak 힘이 빠졌다 · guard 덜 다친다(깃발) · out 위험한 땅에서 (outX, outZ)로 뛰쳐나와 서 있다 · lure 꾀였다(lureO 그 장수의 번호, -1이면 분신이 선 (lureX, lureZ))
    this.haltT = I(); this.vulnT = I(); this.vulnV = F().fill(1); this.weakT = I(); this.weakV = F().fill(1); this.guardT = I(); this.guardV = F().fill(1); this.outT = I(); this.outX = F(); this.outZ = F(); this.lureT = I(); this.lureO = new Int8Array(cap).fill(-1); this.lureX = F(); this.lureZ = F();
    this.seatO = new Int8Array(cap).fill(-1); this.seatA = F(); this.seatR = F(); this.seatV = F().fill(1); this.seatK = B(); this.leapT = I();      // 장수를 에워싸거나 지키러 맡은 자리(ring.js)
    this.spX = F(); this.spZ = F(); this.spO = B();                                                           // 둥글게 선 부대: 원의 가운데에서 제자리까지(m), 바깥 원에 섰나
    this.dmgA = F(); this.kx = F(); this.kz = F(); this.ky = F(); this.stag = B(); this.cause = B();
    this.sq = I(); this.file = I(); this.rank = I(); this.tg = I().fill(-1); this.cdT = I(); this.hitAt = I().fill(-1); this.vic = I().fill(-1); this.busy = I(); this.yieldT = I(); this.tram = I().fill(-1); this.tramN = I().fill(-1); this.slowK = F().fill(1); this.slowN = F().fill(1); this.mv = B(); this.downT = I(); this.slamT = I().fill(-999); this.slowT = I().fill(-1); this.slowV = F().fill(1); this.by = new Int8Array(cap).fill(-1); this.crowd = I(); this.crowdN = I(); this.home = I();
    this.qx = F(); this.qz = F(); this.stk = B(); this.ghostT = I().fill(-1); this.dodS = new Int8Array(cap); this.dodT = I().fill(-1); this.asX = F(); this.asZ = F();   // 끼었는지 보는 값: 조금 전 자리, 제자리에 머문 횟수, 이때까지 걸리지 않고 지나간다, 비켜 가기로 한 쪽과 그 기한, 우리 장수에게 길을 내주는 빠르기
    // 맞은 순간(화면이 읽는다): 맞은 tick, 세기 0~1, 힘의 방향(라디안, face와 같은 셈)
    this.hitT = I().fill(-999); this.hitP = F(); this.hitA = F(); this.fA = F(); this.fB = F();
    this.grid = [new Grid(cap), new Grid(cap)]; this.lane = [new Float32Array(LANES), new Float32Array(LANES)]; this.lane2 = new Float32Array(LANES);
    this.squads = [[], []]; this.sqs = []; this.off = [[], []]; this.offs = []; this.quality = [[], []]; this.forces = [[], []]; this.apart = [false, false]; this.pack = [99, 99];      // apart: 두 편이 아직 멀어 진 전체가 한 몸으로 나아가나, pack: 그때 가장 느린 부대의 걸음
    // 십면매복: shut[편]이면 그 편의 장수는 달아나지 못한다(flight.js). 돌격: held는 장수마다 돌격에 묶인 병사들 { t0, t1, next 미뤄 둔 명령 }, rush[편]은 그 가운데 화면이 읽는 하나(없으면 null)
    this.shut = [0, 1].map(t => sides[1 - t]?.tactic === 'simmyeon'); this.held = [[null, null], [null, null]]; this.rush = [null, null];
    this.stats = [0, 1].map(() => ({ soldiers: 0, officer: 0, skill: 0, arrow: 0, dash: 0 })); this.dead = [0, 0]; this.men0 = [0, 0];
    this.brain = [null, null]; this.want = [[], []]; this.first = [null, null];   // first: 편마다 맨 처음 내린 명령
    // 가장 뜨거운 고리가 읽는 배열만 모은 것(모양이 바뀌지 않아야 빠르다). 빠르기, 방향, 상태는 지난 tick의 값을 베껴 둔다(먼저 계산하는 편이 유리하지 않게)
    this.A = { x: this.x, z: this.z, vx: F(), vz: F(), fx: F(), fz: F(), st: B(), type: this.type, mt: this.mt, ride: this.ride, sq: this.sq, qb: new Uint8Array(256), n }; this.stray = [null, null, null, null];
    this.prey = [[], []]; this.bare = [false, false]; this.busyAll = [false, false];                       // 편마다: 적이 겨눌 대(병사가 얼마 남지 않았으면 장수도), 병사가 모두 쓰러졌나, 남은 대가 모두 붙어 싸우고 있나(squads.js의 pair가 적는다)
    this._cl = new Float32Array(40 * 3); this.beat = -1; this.quit = [false, false]; this.backT = [-1, -1]; this.homed = false; this.bareT = 0; this.surT = [-999, -999]; this.overT = 0; this.skillLog = []; this.arrows = null; this.shafts = []; this.magic = null; this.fields = null; this.sense = null;
    this.paceK = this.pace0 = (K.pace + K.paceF * this.few) * (g.river ? K.narrow : 1);           // 다리에서는 몇 줄만 맞붙으므로 칼질을 더 매섭게 한다
    this.deploy();
    this.arrows = new Arrows(this); this.magic = new Magic(this); this.fields = this.magic.fields; this.sense = new Sense(this); this.rings = new Rings(this);
    for (let t = 0; t < 2; t++) if (sides[t].ai) this.brain[t] = new BasicBrain(sides[t].ai.level ?? 1);
    this.px.set(this.x); this.pz.set(this.z);
    this.look();
  }

  // --- 처음 자리 ---
  // 한 장수의 병사는 25명쯤의 부대로 나뉘어 그 편이 짠 진(side.plan)대로 선다. 어디에 어떤 대열로 서는지는 plan.js가 정한다: 진을 짜는 화면과 같은 셈이라 그림 그대로 전장에 선다
  // 한 장수의 병사는 100명까지 걷고, 그보다 많은 병사는 같은 무기를 들고 말을 탄다. 병종이 '말 탄 병사'(cav)인 무리는 실험장에만 있다: 모두 말을 탄 창병으로 선다
  deploy() {
    const { sides, ground: g } = this; this.made = 0; this.placed = [null, null];
    for (let t = 0; t < 2; t++) {
      const side = sides[t], dir = t ? -1 : 1, L = side.officers.slice(0, 2), who = [], half = L.length > 1 ? g.zmax / 2 : g.zmax;
      for (let k = 0; k < 2; k++) {
        const o0 = L[k], total = side.troops[k];
        if (!o0 || !(total > 0 || (this.lab && !o0.none))) { const o = new Officer(this, t, k, o0 || { name: '', str: 50, lead: 50, int: 50, hp: 0, hpMax: 1, mp: 0, skills: [] }); o.out = true; o.absent = true; this.offs.push(o); if (o0) { this.off[t].push(o); who.push(null); } this.quality[t].push(null); continue; }
        const o = new Officer(this, t, k, o0); this.offs.push(o); if (o0.none) o.out = o.absent = true; else this.off[t].push(o); o.mark = new Squad(this, t, 90 + k, k, 1, TYPES[o0.troop] ?? 0, { f: 0, l: 0, F: 1 }); o.mark.mk = true; o.mark.ex = o.mark.ez = 1.2;   // mark: 병사를 모두 잃은 장수를 병사들이 하나의 대처럼 겨눈다
        this.men0[t] += total; const q = this.rate(t, k, o0, o0.troop === 'cav' ? 'spear' : o0.troop); this.quality[t].push(q); this.forces[t].push(q); who.push({ id: o0.id, troop: o0.troop, men: total, post: o.post, ride: o0.troop === 'cav' });
      }
      const P = this.placed[t] = seatAll(side.plan, who, zoneOf(g.kind, g.def === t), { thin: this.thin, foot: this.zone.foot ?? FOOT }); for (const q of P.squads) this.stand(t, q, P, half);
      P.offs.forEach((q, k) => { if (!q) return; const o = this.offs[t * 2 + k]; o.zc = q.zc; o.zh = half; o.x = o.px = -dir * (P.front - q.f); o.z = o.pz = q.z; o.fx = dir; o.face = t ? Math.PI : 0; });
    }
    // 불려 나올 병사의 빈자리(무장기 call): 부를 때까지는 전장에 없다. 홀려서 넘어온 적병이 설 대(stray)도 만들어 둔다
    for (let t = 0; t < 2; t++) for (let k = 0; k < 2; k++) {
      for (const c of this.calls[t][k]) for (let q = 0; q < c.times; q++) {
        const S = this.enlist(t, k, c.n, c.type, c.type === TYPE.CAV); S.guest = true; S.n = 0;
        for (let i = 0; i < c.n; i++) { const id = this.made++; this.dress(id, t, S, c.type, false); this.guest[id] = 1; this.st[id] = GONE; this.x[id] = this.px[id] = -(t ? -1 : 1) * W / 2; S.ids.push(id); }
      }
      const o = this.offs[t * 2 + k]; if (!o.absent && o.sk.some((s, i) => s && o.arts[i] && (s.shape.k === 'charm' || s.charm))) { const S = this.enlist(t, k, 1, o.mark.type, false); S.n = 0; this.stray[t * 2 + k] = S; }
    }
    for (const S of this.sqs) S.morale = S.q?.mor0 ?? 60;
  }
  // 부대마다의 힘: 장수의 힘에, 제 병종이 아니면 조금 약하게, 대열의 덕과 진법서로 익힌 것을 더한다
  power(t, p) {
    const o = this.sides[t].officers[p.k], own = this.quality[t][p.k], q = { ...(p.kind === (o.troop === 'cav' ? 'spear' : o.troop) ? own : this.rate(t, p.k, o, p.kind)) }, gap = p.seat?.gap ?? 1; if (p.kind !== o.troop && o.troop !== 'cav') { q.atk *= K.second; q.bow *= K.second; }
    const [form, gift] = MASTER[o.form] || []; for (const m of [SHAPE[p.shape], SHAPE[['dense', '', 'wide'][gap]], form === p.shape || form === 'all' ? gift : null]) if (m) for (const x in m) q[x] *= m[x]; this.forces[t].push(q); return q;
  }
  // 한 부대를 세운다. p는 plan.js가 정한 자리와 한 사람 한 사람의 자리
  stand(t, p, P, half) {
    const g = this.ground, dir = t ? -1 : 1, S = new Squad(this, t, this.squads[t].length, p.k, p.n, p.type, p), { men, file, rank } = p; S.q = this.power(t, p); S.ax = -dir * (P.front - p.f); S.az = S.hz = S.goalZ = p.z; S.hf = p.f; S.zc = p.zc; S.zh = half; S.loose = 1; S.tightK = P.tight; S.dress(p);
    S.idx = this.sqs.length; this.squads[t].push(S); this.sqs.push(S);
    for (let q = 0; q < p.n; q++) {
      const id = this.made++, f = file[q], b = men[q * 2], l = men[q * 2 + 1]; S.files[f][rank[q]] = id; this.file[id] = f; this.rank[id] = rank[q]; this.dress(id, t, S, p.type, p.ride); if (S.shape === 2) { this.spX[id] = dir * (S.R - b); this.spZ[id] = dir * l; this.spO[id] = q < p.out ? 1 : 0; } else if (!rank[q]) { S.set[f] = b; S.foff[f] = S.lead[f] = -b; }
      const X = S.ax - dir * b + dir * this.jx[id], Z = S.az + dir * l + dir * this.jz[id]; g.fix(X, Z, X, Z, .7); this.x[id] = this.qx[id] = g.tx; this.z[id] = this.qz[id] = g.tz; this.hp[id] = this.hpOf(id); this.cdT[id] = rand(this.seed, 0, id, 4) * 25 | 0;
    }
    return S;
  }
  // 아직 아무도 없는 대
  enlist(t, k, n, type, ride) { const dir = t ? -1 : 1, S = new Squad(this, t, this.squads[t].length, k, n, type, { f: 0, l: 0, F: Math.min(5, n), ride }); S.ids = []; S.idx = this.sqs.length; S.q = this.quality[t][k]; S.ax = -dir * W / 2; S.az = 0; S.zh = this.ground.zmax; this.squads[t].push(S); this.sqs.push(S); return S; }
  // 병사 한 사람의 바뀌지 않는 값
  dress(id, t, S, type, mount) {
    this.sq[id] = this.home[id] = S.idx; this.squad[id] = S.i; this.team[id] = t; this.type[id] = this.arm[id] = type; this.mount[id] = mount ? 1 : 0; this.ride[id] = mount || type === TYPE.CAV ? 1 : 0; this.mt[id] = this.ride[id] ? TYPE.CAV : type;
    this.va[id] = rand(this.seed, 0, id, 1) * 256 | 0; this.jx[id] = gauss(this.seed, 0, id, 2) * .15; this.jz[id] = gauss(this.seed, 0, id, 3) * .136; this.fx[id] = t ? -1 : 1; this.face[id] = t ? Math.PI : 0;
  }
  hpOf(id) { return U.hp[this.type[id]] + (this.mount[id] ? RIDER.hp : 0); }

  // 한 편의 병사 힘을 모두(부대마다 하나씩, 그리고 불려 나올 병사의 것). 실험장이 고쳐 쓴다
  powers(t) { return this.forces[t]; }
  // 장수의 통솔과 레벨, 땅, 본진 가까이의 도움을 병사 힘으로 바꾼다. troop 어느 병종의 힘인가
  rate(t, k, o, troop) {
    const side = this.sides[t], g = this.ground;
    let atk = 1 + (o.lead - 75) * K.lead + ((o.lv || 10) - 10) * .005, def = 1 - (o.lead - 75) * K.lead * .6 - ((o.lv || 10) - 10) * .004;
    const help = (side.edge || 0) + (this.zone.home === t ? .015 : 0); atk *= 1 + help; def *= 1 - help * .5;
    let mor = K.calm * (side.tactic === 'gyeokmun' ? K.letterM : 1) * (side.spirit ? .86 : 1) * (1 - help);
    if (g.kind === 'hall' && g.def === t) mor *= .85;
    if (g.up !== null) { const q = troop === 'bow' ? K.hillB : K.hillA; atk *= g.up === t ? 1 + q : 1 - q * .45; def *= g.up === t ? 1 - q * .45 : 1 + q * .45; }
    const L = g.kind === 'hill' && g.up !== t ? 1 : K.land[g.kind]?.[troop] || 1; atk *= L; def /= L;               // 땅이 권하는 병종
    if (g.kind === 'gate' && g.def !== t) { const q = (this.zone.broken ? K.siegeB : 1) * (troop === 'bow' ? .4 : 1); atk *= 1 + (K.siegeA - 1) * q; def *= 1 + (K.siegeD - 1) * q; }   // 이미 부서진 성문에서는 공격군 도움이 준다
    atk *= 1 + HARD.atk * this.hard[t]; def *= 1 - HARD.def * this.hard[t];
    return { atk, def, mor, mor0: clamp(62 + o.lead * .38, 0, 100), flank: 1, side: 1, pace: 1, charge: 1, bow: Math.exp(.12 * gauss(this.seed, t, k, 5)) * (1 + K.few * Math.max(0, 1 - side.troops[k] / this.thin / 200)) };   // 활은 그날의 바람과 손맛도 탄다. 궁병이 적을수록 한 사람 한 사람을 겨눠 쏜다(적은 수로 싸우면 줄이 얇아 쏠 틈이 짧은 만큼 채워 준다)
  }

  // --- 1/30초 ---
  step() {
    const { x, z, px, pz, n } = this; this.tick++; const T = this.tick;
    px.set(x); pz.set(z); if (T % 30 === 0 && T > K.late * 30) this.paceK = this.pace0 * (1 + Math.min(K.lateX, (T / 30 - K.late) * K.lateV));   // 오래 끌수록 서로 지쳐 더 빨리 쓰러진다
    for (const o of this.offs) { o.px = o.x; o.pz = o.z; }
    if (T % 4 === 1) this.lanes();
    if (!this.over) for (let t = 0; t < 2; t++) this.brain[t]?.think?.(this, t);
    this.release(); this.applyOrders();
    if (T % EVERY === 1) { pair(this, 0); pair(this, 1); }
    for (const S of this.sqs) if ((T + S.i * 3) % EVERY === 0) decide(this, S);
    this.keepLine();
    for (const S of this.sqs) moveFrame(this, S);
    // 격자는 지난 tick의 자리로 만든다
    for (let t = 0; t < 2; t++) this.grid[t].clear();
    const { st, team } = this;
    for (let i = 0; i < n; i++) if (UP[st[i]]) this.grid[team[i]].add(i);
    for (const o of this.offs) { const j = n + o.idx; x[j] = o.x; z[j] = o.z; this.vx[j] = o.vx; this.vz[j] = o.vz; if (!o.out && T >= o.air && T >= o.hideT) this.grid[o.team].add(j); }      // 뛰어오른 장수와 숨은 장수는 아무도 보지 못한다
    for (let t = 0; t < 2; t++) this.grid[t].build(x, z);
    this.rings.step(); stepSoldiers(this);
    stepOfficers(this);
    this.magic.step(); this.arrows.step(); this.magic.bars.fence();
    for (const S of this.sqs) if (S.t1 && T >= S.t1) this.dismiss(S);
    for (let i = 0; i < n; i++) { x[i] = this.nx[i]; z[i] = this.nz[i]; }
    this.settle();
    const c = this.crowd; this.crowd = this.crowdN; this.crowdN = c;
    this.tram.set(this.tramN); const w = this.slowK; this.slowK = this.slowN; this.slowN = w; this.slowN.fill(1);
    this.look();
    if (!this.bareT && T > 300 && T % 15 === 0 && this.men(0) <= 3 && this.men(1) <= 3) this.bareT = T;                                                   // 두 편 모두 병사가 거의 없다: 이제 장수끼리 끝을 본다(officers.js)
    if (!this.homed && this._cl.some(v => v > 0)) { this.homed = true; for (let t = 0; t < 2; t++) if (this.sides[t].edge > 0) this.ev.push({ t: 'home', team: t }); }   // 본진 가까이에서 싸우는 편이 받는 도움: 처음 맞붙을 때 한 번 알린다
    this.flushClash();
    if (this.hook) this.hook(this); if (!this.over) this.judge(); else this.after();
  }

  // 대마다 가운데와 둘레를 다시 잰다. ex, ez는 병사들이 차지한 폭의 절반(고르게 선 줄이면 끝까지, 홀로 뒤처진 사람에게는 흔들리지 않는다)
  look() {
    const { n, x, z, st, sq, sqs } = this;
    for (const S of sqs) { S.x0 = S.z0 = 1e9; S.x1 = S.z1 = -1e9; S._x = S._z = S._xx = S._zz = S._m = 0; }
    for (let i = 0; i < n; i++) { const s = st[i]; if (s === DEAD || s === GONE || this.hp[i] <= 0) continue; const S = sqs[sq[i]], X = x[i], Z = z[i]; S._x += X; S._z += Z; S._xx += X * X; S._zz += Z * Z; S._m++; if (X < S.x0) S.x0 = X; if (X > S.x1) S.x1 = X; if (Z < S.z0) S.z0 = Z; if (Z > S.z1) S.z1 = Z; }
    for (const S of sqs) { S.n = S._m; if (S._m) { const x = S.cx = S._x / S._m, z = S.cz = S._z / S._m; S.ex = 1.73 * Math.sqrt(Math.max(0, S._xx / S._m - x * x)); S.ez = 1.73 * Math.sqrt(Math.max(0, S._zz / S._m - z * z)); } }
  }
  // 길(LANE)마다 맨 앞에 선 병사(혼자 튀어나온 사람은 뺀다)
  lanes() {
    const { n, x, z, st, team, lane } = this;
    for (let t = 0; t < 2; t++) {
      const A = lane[t].fill(-999), B = this.lane2.fill(-999), dir = t ? -1 : 1;
      for (let i = 0; i < n; i++) { if (team[i] !== t || !UP[st[i]]) continue; const k = laneOf(z[i]), f = x[i] * dir; if (f > A[k]) { B[k] = A[k]; A[k] = f; } else if (f > B[k]) B[k] = f; }
      for (let k = 0; k < LANES; k++) if (B[k] > -900 && A[k] - B[k] > 3.4) A[k] = B[k];
    }
  }
  // 앞선 부대가 뒤처진 부대를 기다린다. 두 편이 아직 멀 때는 진 전체가 한 몸으로 나아간다: 저마다 처음 선 앞뒤 사이(hf)를 지키고 가장 느린 부대의 걸음에 맞춘다. 가까워지면 장수마다 앞에 선 부대끼리만 맞춘다. 물러날 때는 먼저 물러난 부대가 걸음을 늦춘다
  keepLine() {
    const far = this.homed && this.tick % 4 ? null : this.reachOf(); if (far !== null) for (let t = 0; t < 2; t++) this.apart[t] = far > (this.apart[t] || this.tick < 9 ? K.body[0] : K.body[1]);
    const at = S => S.ax * S.dir - S.hf, wait = d => (d > 4.2 ? .25 : d > 1.4 ? .65 : d > .4 ? .92 : 1);
    for (let t = 0; t < 2; t++) {
      const L = this.squads[t]; let hi = -1e9, lo = 1e9, v = 99, back = -1e9; for (const S of L) if (S.n > 0) { if (S.body) hi = Math.max(hi, at(S)); else if (S.mode === 'back' && !S.exit && !S.near) back = Math.max(back, at(S)); }
      for (const S of L) if (S.n > 0 && S.body && hi - at(S) < K.body[2]) { if (S.cap - S.ax * S.dir > 2.6) lo = Math.min(lo, at(S)); v = Math.min(v, U.march[S.mv] * (S.q ? S.q.pace : 1)); } this.pack[t] = v;                      // 너무 뒤처진 부대와 앞 부대에 바짝 붙어 있는 부대는 기다리지 않는다
      for (let k = 0; k < 2; k++) { let l1 = 1e9; for (const S of L) if (S.k === k && S.n > 0 && S.front && S.mode === 'go' && !S.free && S.hole === null && !S.body) l1 = Math.min(l1, at(S)); for (const S of L) if (S.k === k && !S.body) S.lagK = S.mode === 'back' ? (back - at(S) > 9 ? .45 : back - at(S) > 3 ? .75 : 1) : at(S) - l1 > 4.2 ? .25 : at(S) - l1 > 1.4 ? .65 : 1; }
      for (const S of L) if (S.body) S.lagK = wait(at(S) - lo);
    }
  }
  // 두 편의 가장 가까운 부대 사이(m)
  reachOf() { let b = 999; for (const S of this.squads[0]) if (S.n > 0 && !S.exit) for (const Q of this.squads[1]) if (Q.n > 0 && !Q.exit) { const dx = Math.max(0, Math.abs(Q.cx - S.cx) - Q.ex - S.ex), dz = Math.max(0, Math.abs(Q.cz - S.cz) - Q.ez - S.ez); b = Math.min(b, Math.hypot(dx, dz)); } return b > 998 ? 0 : b; }

  // --- 명령 ---
  // 돌격한 병사는 K.rushT 동안 다른 명령을 듣지 않는다. 그동안 받은 명령은 마지막 하나를 들고 있다가 그때 전한다(late). 다시 돌격이면 들고 있던 것을 지운다. 전군 철수는 언제나 바로 듣는다
  // 사건 { t:'order', team, cmd, kept: 미뤄 두었다, late: 미뤄 두었던 것을 이제 한다 }
  order(team, cmd, k, late = false) {
    if (this.over || !COMMANDS.includes(cmd) || (this.beat === 1 - team && cmd === 'withdraw')) return false; const held = this.held[team], tied = [];
    if (cmd !== 'withdraw' && !late) { let loose = false; for (const S of this.squads[team]) if (S.n > 0 && !S.exit && (k === undefined || S.k === k)) { if (!held[S.k]) loose = true; else if (!tied.includes(S.k)) tied.push(S.k); }
      for (const q of tied) held[q].next = cmd === 'charge' ? null : cmd; if (tied.length && !loose) { if (cmd !== 'retreat') flightOrder(this, team, cmd, k); this.ev.push(cmd === 'charge' ? { t: 'order', team, cmd } : { t: 'order', team, cmd, kept: true }); return true; } }
    const done = flightOrder(this, team, cmd, k); if (done === null) return false;                  // 전군 철수, 물러나기를 한 번 더, 달아나다 돌아서기
    this.ev.push(late ? { t: 'order', team, cmd, late: true } : { t: 'order', team, cmd }); this.first[team] ||= cmd; if (done) return true; const T = this.tick, quick = cmd === 'scatter' && this.magic.dangers(team).length, H = cmd === 'charge' ? { t0: T, t1: T + K.rushT, next: null } : null;
    for (const S of this.squads[team]) {
      const own = this.off[team][S.k], led = !!own && !own.out; if (S.exit || tied.includes(S.k) || (k !== undefined && S.k !== k && led)) continue;      // 장수를 잃은 병사는 남은 장수의 명령을 따른다
      const o = led ? own : this.off[team][k ?? S.k], d = o ? Math.hypot(o.x - S.cx, o.z - S.cz) : 0; if (H && S.n > 0) held[S.k] = H;
      S.pend.push({ t: T + (quick ? 1 + Math.round(rand(this.seed, T, S.id, 21) * 2) : 6 + Math.round(d * .41 + rand(this.seed, T, S.id, 21) * 5)), cmd });      // 위험이 눈앞에 보이면 곧바로 흩어진다
    }
    this.show(team); return true;
  }
  // 돌격이 풀린 병사에게 미뤄 둔 명령을 전한다
  release() { for (let t = 0; t < 2; t++) for (let k = 0; k < 2; k++) { const h = this.held[t][k]; if (!h || this.tick < h.t1) continue; const both = this.held[t][1 - k] === h; this.held[t][k] = null; if (both) this.held[t][1 - k] = null; this.show(t); if (h.next) this.order(t, h.next, both ? undefined : k, true); } }
  show(t) { const [a, b] = this.held[t]; this.rush[t] = a && b ? (b.t1 > a.t1 ? b : a) : a || b; }
  applyOrders() {
    for (const S of this.sqs) while (S.pend.length && S.pend[0].t <= this.tick) {
      const { cmd } = S.pend.shift(); if (S.exit) continue;
      S.lend = false; if (cmd === 'scatter') this.spread(S); else if (cmd !== 'close') for (const L of S.files) for (const i of L) this.outT[i] = 0;
      if (cmd === 'scatter' || cmd === 'gather' || cmd === 'open') S.mod = cmd; else if (cmd === 'close') { if (S.mod === 'scatter') S.mod = null; }
      else if (cmd === 'front') { S.mod = 'front'; if (S.front) { if (S.order !== 'charge') S.order = 'advance'; } else S.order = 'hold'; }
      else { S.order = cmd; S.mod = null; if (cmd === 'charge') { S.imp = 0; if (S.shape === 2) loosen(this, S); } }                          // 달려들 때는 둥근 대열을 푼다
      S.loose = S.order === 'charge' ? 3 : S.mod === 'scatter' ? 4 : 1;
    }
  }

  // 흩어지라는 명령을 들었다: 적이 알린 땅에 선 사람은 저마다 가까운 쪽으로 뛰쳐나와, 그것이 끝날 때까지 밖에 서 있는다. 멀리 선 사람은 다 벗어나지 못한다(K.out: 살피는 거리와 걸음(m), 더 비켜서는 폭(m), 뛰는 빠르기의 배수)
  spread(S) {
    const D = this.magic.dangers(S.team); if (!D.length) return; const T = this.tick, zm = this.ground.zmax - 1, [far, step, pad] = K.out;
    const cost = (x, z) => (u, w, d) => (Math.abs(z + w * d) > zm ? 99 : 0) + (u * S.ux + w * S.uz > .4 ? 3 : 0);                                       // 적 쪽으로는 되도록 가지 않는다
    for (const L of S.files) for (const i of L) {
      if (!(this.hp[i] > 0) || !UP[this.st[i]]) continue; let x = this.x[i], z = this.z[i], t1 = 0, t2 = 0;
      for (const q of D) { const w = wayOut(q.A, x, z, far, step, pad, cost(x, z)); if (!w.d) continue; x += w.dx * w.d; z += w.dz * w.d; t1 = Math.max(t1, q.t1); t2 = Math.max(t2, q.t2); }
      if (t2) { this.outT[i] = t2; this.outX[i] = clamp(x, -W / 2 + 1, W / 2 - 1); this.outZ[i] = clamp(z, -zm, zm); this.ghostT[i] = Math.max(t2, T + 20); this.back[i] = 0; }
    }
  }

  // --- 때리기와 쓰러짐 ---
  adv(a, am, b, bm) { return this.advT[a << 4 | am << 3 | b << 1 | bm]; }
  buff(t, k) { const o = this.offs[t * 2 + k]; return o.out ? this.offs[t * 2 + 1 - k].bf : o.bf; }      // 장수를 잃은 병사들은 남은 장수를 따른다
  strike(i, j, S, ox, oz) {
    const T = this.tick, sd = this.seed, ty = this.type[i]; this.clashAt(this.x[i] + ox * .5, this.z[i] + oz * .5);
    if (j >= this.n) { this.offs[j - this.n].struck(this, i, S); return; }
    const E = this.sqs[this.sq[j]], tj = this.type[j], d = Math.sqrt(ox * ox + oz * oz) + 1e-6, look = -(ox * this.A.fx[j] + oz * this.A.fz[j]) / d;
    let m = K.wade[this.ground.wet(this.x[j], this.z[j])] * (T < this.weakT[i] ? this.weakV[i] : 1), bl = U.block[tj] * (this.mount[j] ? RIDER.block : 1);          // 물속에 선 사람은 발이 묶여 더 다친다
    if (look < .25) { const q = S.q.flank, w = E.q.side; E.flk++; if (look > -.45) { m *= 1 + (1.3 * q - 1) * w; bl *= .3; E.fear += .5 * w; } else { m *= 1 + (1.55 * q - 1) * w; bl = 0; E.fear += .8 * w; } if (this.ride[j] && E.mode === 'back') m = Math.min(m, 1.1); }   // 말을 돌려 빠져나가는 기병은 따라잡아 베기 어렵다
    if (rand(sd, T, i, 31) < bl || rand(sd, T, i, 32) > (S.order === 'charge' && T - S.chgT > 30 ? .82 * (1 - K.wild) : .82)) return;      // 첫 충돌이 지나고도 돌격만 이어 가면 헛손질이 는다
    const open = S.order === 'charge' && E.mod === 'scatter' ? (this.off[E.team][E.k]?.habit === 'trick' ? K.openTrick : 1) : 0; if (open) E.fear += K.openF * open;                      // 흩어져 선 병사에게 돌격하면 서로 받쳐 주지 못해 크게 다치고 겁을 먹는다
    const dm = U.dmg[ty] * (this.mount[i] ? RIDER.hit : 1) * S.atk * E.def * this.adv(ty, this.mount[i], tj, this.mount[j]) * m * (open ? K.open * open : 1) * (S.order === 'charge' ? 1 + K.rush * S.imp * (E.order === 'hold' ? .7 : 1) * S.q.charge : 1) * (.65 + .7 * rand(sd, T, i, 33)) * this.paceK; this.hurt(j, rand(sd, T, i, 41) < dm * this.soft(j) * K.vital ? 999 : dm, 1);   // 매서운 칼일수록 한칼에 쓰러뜨리기 쉽다. 맞붙자마자 여기저기서 쓰러진다
    this.fA[j] += ox / d; this.fB[j] += oz / d;
    const ch = S.order === 'charge' && S.imp > .15 && !this.ride[i] ? S.imp : 0;                   // 달려든 첫 몇 초는 더 세다
    if (ch && rand(sd, T, i, 40) < .16 * ch * (E.order === 'hold' ? .6 : 1)) { this.toss(j, ox / d * 4.4, oz / d * 4.4, 1.7); return; }
    if (rand(sd, T, i, 34) < .3 + .3 * ch) { this.stag[j] = 1; this.kx[j] += ox / d * 2.2; this.kz[j] += oz / d * 2.2; }
  }
  // 달려온 보병이 온몸으로 부딪힌다. 버티고 선 줄은 덜 밀리고, 창을 세운 줄은 달려든 사람도 다친다
  slam(i, j, S, v, nx, nz) {
    const T = this.tick, sd = this.seed, E = this.sqs[this.sq[j]], tj = this.type[j], hold = E.order === 'hold' && E.mode === 'stand', look = -(nx * this.A.fx[j] + nz * this.A.fz[j]);
    const p = Math.min(1.1, v / 5.5) * (.4 + .6 * S.imp) * S.q.charge * this.buff(S.team, S.k).charge * charged(this, S), w = (look < .2 ? 1.25 : hold ? (tj === TYPE.BOW ? .85 : .65) : 1) * (E.mod === 'scatter' ? 1.4 : E.mod === 'gather' ? .85 : 1), u = rand(sd, T, j, 46);   // 흩어진 적은 돌격에 약하다
    this.clashAt(this.x[j], this.z[j]); this.slowN[i] *= .4;
    if (tj === TYPE.SPEAR && hold && look > .3) { this.hurt(i, K.slamS * p * (.6 + .8 * rand(sd, T, i, 47)), 1); this.stag[i] = 7; }
    this.hurt(j, K.slam * p * w * S.atk * E.def * (.6 + .8 * rand(sd, T, j, 48)) * (rand(sd, T, j, 42) < K.crash ? 3 : 1), 1);
    if (u < K.slamT * p * w) { this.toss(j, nx * (4.1 + 2.7 * p), nz * (4.1 + 2.7 * p), 2 + 2.4 * p * rand(sd, T, j, 49)); this.domino(j, E, nx, nz, p); } else { this.stag[j] = 11; const q = 1.4 + 3.2 * p * w; this.kx[j] += nx * q; this.kz[j] += nz * q; }
    E.give += K.slamG * p * w; E.fear += .32 * p * w;
  }
  // 달리는 말이 사람을 들이받는다. 창을 세우고 선 사람은 말을 멈춰 세운다
  trample(i, j, S, v, nx, nz) {
    const T = this.tick, sd = this.seed, E = this.sqs[this.sq[j]], tj = this.type[j], q = S.q, p = (tj === TYPE.BOW && this.ground.kind === 'forest' ? K.wood : 1) * v / U.run[3] * q.charge * this.buff(S.team, S.k).charge * (.5 + .5 * S.imp) * charged(this, S), look = -(nx * this.A.fx[j] + nz * this.A.fz[j]);
    this.tramN[j] = T + 18; this.clashAt(this.x[j], this.z[j]);
    const still = E.mode === 'stand' || Math.abs(E.vf) < 1.15, u = rand(sd, T, j, 36);
    if (tj === TYPE.SPEAR && !this.ride[j] && look > .3 && E.mode !== 'back') {
      this.hurt(i, (still ? K.brace : K.brace * .6) * p * (.6 + .8 * rand(sd, T, i, 37)), 1); this.slowN[i] *= still ? .35 : .5;
      this.hurt(j, 16 * p, 1); if (u < .25) this.toss(j, nx * 5.1, nz * 5.1, 2.1 + u * 3.9); else this.stag[j] = 9; return;
    }
    const wall = (this.ride[j] ? .6 : tj === TYPE.SWORD && look > .3 && still ? .7 : 1) * (E.mod === 'scatter' ? 1.25 : 1);
    this.hurt(j, K.ram * p * wall * S.atk * E.def * (tj === TYPE.SWORD ? 1 : this.adv(3, 1, tj, 0)) * (.5 + rand(sd, T, j, 38)) * (rand(sd, T, j, 42) < K.crash ? 3 : 1), 1); this.slowN[i] *= this.ride[j] ? .55 : wall < 1 ? .68 : .78;
    const s = -nx * S.uz + nz * S.ux >= 0 ? 1 : -1, sx = -S.uz * s, sz = S.ux * s; E.fear += .5;
    if (u < .62 * p * wall) this.toss(j, nx * 4.4 * p + sx * 4.1, nz * 4.4 * p + sz * 4.1, 2.6 + 4.4 * Math.min(1.3, p) * rand(sd, T, j, 39)); else { this.stag[j] = 12; this.kx[j] += sx * 3.4 + nx * 2.6; this.kz[j] += sz * 3.4 + nz * 2.6; }
  }
  // 앞줄이 떠밀려 날아오면 바로 뒷사람도 밀려 비틀거린다
  domino(j, E, nx, nz, p) { const L = E.files[this.file[j]]; if (!L || L[0] !== j || L.length < 2) return; const b = L[1]; this.stag[b] = Math.max(this.stag[b], 8); this.kx[b] += nx * 2.6 * p; this.kz[b] += nz * 2.6 * p; }
  // cause: 1 병사, 2 장수, 3 무장기, 4 화살, 5 돌진, 6 장수의 화살
  // by: 장수가 한 일이면 그 장수의 번호(offs)
  hurt(j, dmg, cause, by = -1) { this.dmgA[j] += dmg < 900 ? dmg * this.soft(j) : dmg; this.cause[j] = cause; this.by[j] = by; }
  // 약해진 몸(vuln)과 깃발의 둘레(guard)가 받는 피해에 곱하는 수
  soft(j) { const T = this.tick; return (T < this.lureT[j] && this.lureO[j] >= 0 ? this.offs[this.lureO[j]].bait : 1) * (T < this.vulnT[j] ? this.vulnV[j] : 1) * (T < this.guardT[j] ? this.guardV[j] : 1); }
  toss(j, vx, vz, vy) { this.kx[j] += vx; this.kz[j] += vz; if (vy > this.ky[j]) this.ky[j] = vy; }
  settle() {
    const { n, dmgA, hp, st, stT, busy, kx, kz, ky, stag, vx, vz, vy, hitAt, hitT, hitP, hitA, fA, fB, fx, fz, cause, tick: T } = this;
    for (let j = 0; j < n; j++) {
      const dm = dmgA[j], ks = kx[j] !== 0 || kz[j] !== 0 || ky[j] > 0;
      if (dm === 0 && !ks && !stag[j]) continue;
      const s = st[j], alive = s !== DEAD && s !== GONE && hp[j] > 0;
      if (alive) {
        // 힘의 방향과 세기: 밀치는 힘이 있으면 그쪽, 없으면 칼이나 화살이 온 쪽에서 반대로. 세기는 칼 한 번 .2쯤, 비틀거리면 .4, 들이받히면 .8, 날아가면 1
        const kl = Math.sqrt(kx[j] * kx[j] + kz[j] * kz[j]), fl = Math.sqrt(fA[j] * fA[j] + fB[j] * fB[j]); let ax = -fx[j], az = -fz[j]; if (kl > .4) { ax = kx[j] / kl; az = kz[j] / kl; } else if (fl > .01) { ax = fA[j] / fl; az = fB[j] / fl; }
        let p = Math.min(.5, .1 + dm / 160) + kl / 13 + (ky[j] > 0 ? .2 : 0);
        if (dm > 0) {
          hp[j] -= dm;
          if (hp[j] <= 0) {                                   // 죽음에도 방향이 있다: 큰 힘에 쓰러지면 떠서 날아가고, 칼과 화살에 쓰러지면 맞은 쪽으로 반 걸음 밀리며 넘어진다
            hp[j] = 0; const c = cause[j], big = c === 2 || c === 3 || c >= 5 || kl > 3.4, u = rand(this.seed, T, j, 50); this.fell(j); p = Math.max(p, big ? .85 : .5);
            if (big) { const v = Math.max(kl, 4.6); kx[j] = ax * v; kz[j] = az * v; if (ky[j] < 2) ky[j] = 2 + 1.6 * u; } else if (ky[j] === 0) { const v = 2.6 + 1.8 * u; kx[j] = ax * v; kz[j] = az * v; }
          }
        }
        hitT[j] = T; hitP[j] = Math.min(1, p); hitA[j] = Math.atan2(-az, ax);
        if (ky[j] > 0) { vx[j] = kx[j]; vz[j] = kz[j]; vy[j] = ky[j]; st[j] = AIR; stT[j] = T; hitAt[j] = -1; this.tg[j] = -1; }
        else if (hp[j] <= 0) { st[j] = s === AIR ? AIR : DEAD; stT[j] = T; if (s !== AIR) { vx[j] = kx[j]; vz[j] = kz[j]; } }
        else if (stag[j] && UP[s]) { vx[j] += kx[j]; vz[j] += kz[j]; busy[j] = Math.max(busy[j], T + (stag[j] > 1 ? stag[j] : 7)); hitAt[j] = -1; st[j] = HIT; stT[j] = T; }
        else if (kl > 0 && UP[s]) { vx[j] += kx[j]; vz[j] += kz[j]; }                                                            // 떠밀리기만 한 사람은 하던 일을 이어 간다
      }
      dmgA[j] = 0; kx[j] = 0; kz[j] = 0; ky[j] = 0; stag[j] = 0; fA[j] = 0; fB[j] = 0;
    }
  }
  fell(j) {
    const t = this.team[j], S = this.sqs[this.sq[j]], by = this.stats[1 - t], c = this.cause[j];
    if (!this.guest[j]) {                                       // 불려 나온 병사는 세지 않는다
      this.dead[t]++; if (c === 2 || c === 6) by.officer++; else if (c === 3) by.skill++; else if (c === 4) by.arrow++; else if (c === 5) by.dash++; else by.soldiers++;
      if (this.by[j] >= 0) this.offs[this.by[j]].kills++;
    }
    const q = S.q, one = 100 / S.n0; if (c !== 3) S.lossE += one / 4;
    S.morale = Math.max(K.morLow, S.morale - (c === 3 ? one * K.skMor * q.mor : one * K.lossMor * (c === 4 ? K.arMor : c === 6 ? K.shotMor : 1) * q.mor * (S.storm ? K.siegeM : 1) * (1 + Math.min(1.2, S.lossE * .12)))); // 무장기는 mor 값이 따로 있어서 덜 깎는다
    const w = this.tg[j]; if (w >= 0 && w < this.n) this.sqs[this.sq[w]].winE += one / 4;
  }
  // 쓰러진 병사가 다시 일어난다(인덕의 깃발). 제 대에 남은 사람이 없으면 자리가 남은 가까운 대에 들어가고, 모두 찼으면 그 대가 커진다. 아무도 남지 않았으면 제 대가 다시 선다
  revive(i, mine) {
    const old = this.leave(i); mine = mine.filter(Q => this.fits(Q, i)); const far = S => Math.hypot(S.cx - this.x[i], S.cz - this.z[i]) + (S.n >= S.n0 ? 99 : 0), S = old.n > 0 || !mine.length ? old : mine.reduce((a, b) => far(b) < far(a) ? b : a); if (S.n <= 0) { S.ax = this.x[i]; S.az = this.z[i]; S.ux = S.dir; S.uz = 0; S.cx = S.ax; S.cz = S.az; S.exit = false; } S.n++; if (S.n > S.n0) S.n0 = S.n;
    this.enter(i, S); this.hp[i] = this.hpOf(i) * .7; this.st[i] = ST.RISE; this.stT[i] = this.tick; this.busy[i] = this.tick + 26; this.vx[i] = this.vz[i] = this.vy[i] = this.y[i] = 0; this.tg[i] = -1; this.hitAt[i] = -1; this.dead[this.team[i]]--;
  }
  // 병사 i가 제 대에서 빠지고, 대 S의 가장 짧은 줄에 들어간다. fits: 같은 무기를 들고 함께 걷거나 함께 타는 대인가
  leave(i) { const S = this.sqs[this.sq[i]]; for (const L of S.files) { const q = L.indexOf(i); if (q >= 0) L.splice(q, 1); } return S; }
  enter(i, S) { let f = 0; for (let k = 1; k < S.F; k++) if (S.files[k].length < S.files[f].length) f = k; this.sq[i] = S.idx; this.squad[i] = S.i; this.file[i] = f; this.rank[i] = S.files[f].length; S.files[f].push(i); this.spX[i] = this.spZ[i] = this.spO[i] = 0; }
  fits(S, i) { return !S.guest && S.type === this.type[i] && (S.mv === TYPE.CAV) === (this.ride[i] === 1); }
  // 대 S가 (x, z)에서 dir 쪽을 보고 새로 선다
  rally(S, x, z, dir) {
    S.ax = S.cx = x; S.az = S.cz = z; S.ux = S.hx = S.sx = dir * .999999; S.uz = S.hz2 = S.sz = 1e-9; S.vf = S.vl = S.vx = S.vz = 0; S.exit = S.ran = S.past = S.farOff = S.free = S.shooting = false; S.hole = null; S.tgt = null; S.hunt = 0; S.pend.length = 0; S.mod = null; S.engF = S.bal = S.give = S.frontOff = S.imp = S.fear = S.lossE = S.winE = S.runT = 0; S.foff.fill(0); S.lead.fill(0); S.near = true; S.stamina = 100; S.goalZ = S.hz = z;
  }
  // 숨어 있던 병사가 at의 자리들에 나타난다(무장기 call). 판이 끝날 때까지, t1이 있으면 그 tick까지 싸운다. 나타난 병사들의 번호를 돌려준다
  summon(e, at, type, t1, dir = e.o.dir) {
    const o = e.o, S = this.squads[o.team].find(Q => Q.guest && Q.k === o.k && Q.type === type && Q.n <= 0 && Q.ids.length >= Math.min(at.length, 1) && !Q.ids.some(i => this.hp[i] > 0)); if (!S || this.over) return [];
    const T = this.tick, men = S.ids.slice(0, at.length); let sx = 0, sz = 0, top = -1e9; for (const L of S.files) L.length = 0;
    men.forEach((i, q) => {
      const [X, Z] = at[q]; this.x[i] = this.px[i] = this.nx[i] = this.qx[i] = X; this.z[i] = this.pz[i] = this.nz[i] = this.qz[i] = Z; this.y[i] = this.vx[i] = this.vz[i] = this.vy[i] = this.dmgA[i] = this.sx[i] = this.sz[i] = this.back[i] = 0; this.hp[i] = this.hpOf(i); this.st[i] = RISE; this.stT[i] = T; this.busy[i] = T + 12 + (this.va[i] >> 5); this.cdT[i] = T + 12;
      this.tg[i] = this.hitAt[i] = this.vic[i] = -1; this.haltT[i] = this.lureT[i] = this.vulnT[i] = this.weakT[i] = this.slowT[i] = 0; this.guardT[i] = T + SK.sure[0]; this.guardV[i] = SK.sure[1]; this.fx[i] = dir; this.fz[i] = 0; this.face[i] = dir > 0 ? 0 : Math.PI; const f = q % S.F; this.file[i] = f; this.rank[i] = (q / S.F) | 0; S.files[f].push(i); sx += X; sz += Z; top = Math.max(top, X * dir);
    });
    this.rally(S, top * dir, sz / men.length, dir); S.cx = sx / men.length; S.n = S.n0 = men.length; S.order = 'charge'; S.mode = 'go'; S.morale = 90; S.t1 = t1; S.from = { skill: e.id, stage: e.stage }; return men;
  }
  // 불려 나온 병사가 물러난다
  dismiss(S) { const men = S.ids.filter(i => this.hp[i] > 0); S.t1 = 0; S.n = 0; for (const L of S.files) L.length = 0; for (const i of men) { this.hp[i] = 0; this.st[i] = GONE; this.stT[i] = this.tick; this.dmgA[i] = 0; } if (men.length) this.ev.push({ t: 'gone', team: S.team, o: S.k, ...S.from, men }); }
  // 홀린 적병 j가 장수 o의 편이 된다: 같은 병종의 가까운 대에 들어가고, 없으면 따로 선다. 그 뒤로는 우리 병사로 센다
  turncoat(j, o) {
    const t = o.team, S0 = this.leave(j), X = this.x[j], Z = this.z[j]; let S = null, bd = 60; for (const Q of this.squads[t]) if (Q.n > 0 && !Q.exit && this.fits(Q, j)) { const d = Math.hypot(Q.cx - X, Q.cz - Z); if (d < bd) { bd = d; S = Q; } }
    if (!S) { S = this.stray[o.idx]; if (!S) { this.enter(j, S0); return false; } if (S.n <= 0) { this.rally(S, X, Z, o.dir); S.type = this.type[j]; S.mv = this.mt[j]; S.fs = S.fsT = U.file[S.mv]; S.rs = S.rsT = U.rank[S.mv]; S.order = 'advance'; S.morale = 70; S.n0 = 1; S.rs0 = S.rs; S.F = S.row = S.row0 = 4; S.files = [[], [], [], []]; } }
    S0.n--; S.n++; if (S.n > S.n0) S.n0 = S.n; this.team[j] = t; this.enter(j, S); this.home[j] = S.idx; this.tg[j] = this.hitAt[j] = this.vic[j] = -1; this.haltT[j] = this.tick + 15; this.lureT[j] = this.vulnT[j] = this.weakT[j] = this.slowT[j] = 0; this.back[j] = 0; this.dead[1 - t]++; this.dead[t]--; return true;
  }

  // --- 승패 ---
  // 병사는 무너지지도 달아나지도 않는다. 판은 장수가 쓰러지거나, 장수가 달아나 벗어나거나, 시간이 다 되면 끝난다
  judge() {
    const T = this.tick; if (T % 15 === 0) { this.ringed(); this.join(); }
    for (let t = 0; t < 2; t++) for (const o of this.off[t]) {
      if (o.out) continue;
      if (o.hp <= 0) o.lose(this, 'fall');
      else if (o.flight >= 0) { if (escaped(this, o)) o.lose(this, o.fleeWhy === 'withdraw' ? 'withdraw' : 'rout'); }
      else if (!this.stay) { const why = wantsOut(this, o); if (why) startFlight(this, o, why); }
    }
    // 장수가 모두 쓰러지거나 벗어난 편이 진다. 달아나는 동안에는 아직 정해지지 않았다: 돌아서서 싸울 수도, 뒤쫓던 적장이 쓰러질 수도 있다
    const lost = (L, t, f) => (L.length ? L.every(f) : this.men(t) <= (this.lab ? 0 : this.men0[t] * K.yield)), [a, b] = this.off.map((L, t) => lost(L, t, o => o.out)), [p, q] = this.off.map((L, t) => lost(L, t, o => o.out || o.flight >= 0)); this.beat = p === q ? -1 : p ? 0 : 1;      // beat: 남은 장수가 모두 달아나는 편
    if (a && b) { this.finish(-1, 'fall'); return; } if (a || b) { const t = a ? 0 : 1; this.finish(1 - t, this.quit[t] ? 'withdraw' : [...this.off[t]].sort((p, q) => q.outT - p.outT)[0]?.why || 'men'); return; }
    if (T >= this.limit * 30 && (T >= (this.limit + FL.extra) * 30 || !this.offs.some(o => !o.out && o.flight >= 0))) {                 // 달아나는 장수가 있으면 끝까지 본다
      if (this.lab && this.off.some(L => !L.length)) { this.finish(-1, 'time'); return; }                                                 // 장수가 없는 편과의 싸움은 시간이 다 되면 가리지 않는다
      // 성문: 시간이 다 되도록 공격군이 다리 건너에 발을 붙이지 못했으면, 남은 병사가 적어도 성문을 지켜 낸 것이다
      const g = this.ground; if (g.kind === 'gate' && !this.zone.broken && this.foothold() < clamp(this.men0[1 - g.def] * .075, 5, 15)) { this.finish(g.def, 'time', true); return; }
      const s = [0, 1].map(t => this.share(t)), d = s[0] - s[1]; this.finish(Math.abs(d) <= .1 + 1e-9 ? -1 : d > 0 ? 0 : 1, 'time');
    }
  }
  // 다리를 건너 성문 앞에 발을 붙인 공격군의 수
  foothold() { const g = this.ground; let m = 0; for (let i = 0; i < this.n; i++) if (this.team[i] !== g.def && !this.guest[i] && this.hp[i] > 0 && this.st[i] !== GONE && this.x[i] * g.ds > g.river) m++; return m; }
  // 왼쪽, 오른쪽, 뒤 가운데 두 곳 넘게 적이 들어찬 대가 있으면 에워싸였다고 알린다
  ringed() {
    const q = this.sense;
    for (let t = 0; t < 2; t++) {
      if (this.tick - this.surT[t] < 420) continue; let c = 0, x = 0, z = 0;
      for (const S of this.squads[t]) {
        if (S.n <= 0 || S.exit || S.guest || S.engF < .15) continue;
        const d = Math.ceil(S.n / S.F) * S.rs, bx = S.ax - S.ux * d * .55, bz = S.az - S.uz * d * .55, h = S.half + 3.7, e = 1 - t;
        const m = (q.count(e, bx - S.uz * h, bz + S.ux * h, 4.4) > 3 ? 1 : 0) + (q.count(e, bx + S.uz * h, bz - S.ux * h, 4.4) > 3 ? 1 : 0) + (q.count(e, S.ax - S.ux * (d + 3.7), S.az - S.uz * (d + 3.7), 4.4) > 3 ? 1 : 0);
        if (m > 1) { c++; x += S.cx; z += S.cz; }
      }
      if (c) { this.surT[t] = this.tick; this.ev.push({ t: 'surround', team: t, x: x / c, z: z / c }); }
    }
  }
  // 남은 병사의 몫 + 장수 체력의 몫
  share(t) {
    let m = 0, h = 0; for (const S of this.squads[t]) if (!S.guest) m += S.n;
    for (const o of this.off[t]) h += Math.max(0, o.out ? 0 : o.hp) / o.hpMax;
    const full = this.sides[t].full?.reduce((a, b) => a + b, 0) || this.men0[t]; if (this.off.some(L => !L.length)) return m / Math.max(1, full);      // 한쪽에 장수가 없으면 병사만 견준다
    return m / Math.max(1, full) + h / Math.max(1, this.off[t].length);
  }
  men(t, k) { let m = 0; for (const S of this.squads[t]) if (!S.guest && (k === undefined || S.k === k)) m += S.n; return m; }
  // 몇 명 남지 않은 대는 가까운 우리 대에 들어가 함께 싸운다
  join() {
    for (const S of this.sqs) {
      if (S.n <= 0 || S.exit || S.guest || S.n > Math.max(4, S.n0 * K.joinN)) continue; let to = null, bd = K.joinR; const own = this.squads[S.team].some(Q => Q !== S && Q.k === S.k && Q.n > 0 && !Q.exit && !Q.guest && Q.type === S.type && Q.mv === S.mv);      // 제 장수의 부대가 남아 있으면 다른 장수의 부대에는 들어가지 않는다
      for (const Q of this.squads[S.team]) { if (Q === S || Q.n <= 0 || Q.exit || Q.guest || Q.type !== S.type || Q.mv !== S.mv || (own && Q.k !== S.k)) continue; const d = Math.hypot(Q.cx - S.cx, Q.cz - S.cz); if (d < bd) { bd = d; to = Q; } }
      if (!to) continue;
      const L = S.files.flat().filter(i => this.hp[i] > 0 && this.st[i] !== GONE); for (const f of S.files) f.length = 0; to.morale = (to.morale * to.n + S.morale * S.n) / (to.n + S.n); to.stamina = (to.stamina * to.n + S.stamina * S.n) / (to.n + S.n);
      for (const i of L) this.enter(i, to);
      to.n += L.length; if (to.n > to.n0) to.n0 = to.n; S.n = 0; S.engF = 0; S.shooting = false;
    }
  }
  // held: 시간이 다 될 때까지 성문을 지켜 냈다
  finish(winner, how, held = false) {
    if (this.over) return; for (const o of this.offs) this.magic.undo(o);                                     // 알리다 만 R은 쓰지 않은 것이다
    for (const o of this.offs) if (!o.out && o.flight >= 0) { if (o.team === winner) o.flight = -1; else o.lose(this, 'rout'); }
    const left = [0, 1].map(t => this.men0[t] - this.dead[t]);
    this.over = { winner, how, left, hp: [0, 1].map(t => this.off[t].length > 1 ? this.off[t].map(o => Math.max(0, o.hp)) : Math.max(0, this.off[t][0]?.hp ?? 0)), sec: this.tick * TICK, held };
    this.ev.push({ t: 'over', ...this.over }); this.overT = this.tick;
    for (const o of this.offs) { free(o); o.gx = o.x; o.gz = o.z; } this.held = [[null, null], [null, null]]; this.rush = [null, null];                  // 받아 둔 명령이 다음 판까지 이어지지 않게
    for (let t = 0; t < 2; t++) if (winner !== t) for (const S of this.squads[t]) { S.order = 'retreat'; S.mod = null; S.exit = true; }     // 진 편의 병사는 줄을 지어 걸어서 물러난다
    for (let t = 0; t < 2; t++) if (winner !== t) for (const o of this.off[t]) if (!o.out) o.lose(this, how === 'time' || how === 'withdraw' ? 'withdraw' : 'rout');
  }
  // 끝난 뒤: 진 쪽은 걸어서 물러나고 이긴 쪽은 멈춰서 함성을 지른다
  after() {
    const { n, st, stT, team, tg, vx, vz, tick: T } = this, w = this.over.winner; if (w < 0) return;
    for (const S of this.squads[w]) { S.order = 'hold'; S.mod = null; S.mode = 'stand'; }
    for (let i = 0; i < n; i++) if (team[i] === w && st[i] !== CHEER && UP[st[i]] && tg[i] < 0 && Math.abs(vx[i]) + Math.abs(vz[i]) < .7 && T - this.overT > 20 + (this.va[i] >> 2)) { st[i] = CHEER; stT[i] = T; }
  }

  // --- 부딪히는 소리: 전장을 열로 나눈 칸마다 모아 보낸다 ---
  clashAt(x, z) { const c = (clamp((x + W / 2) / W * 10 | 0, 0, 9)) * 4 + clamp((z + D / 2) / 19 | 0, 0, 3); const m = this._cl; m[c * 3]++; m[c * 3 + 1] += x; m[c * 3 + 2] += z; }
  flushClash() { const m = this._cl; for (let c = 0; c < 40; c++) { const k = m[c * 3]; if (k) { this.ev.push({ t: 'clash', x: m[c * 3 + 1] / k, z: m[c * 3 + 2] / k, n: k }); m[c * 3] = m[c * 3 + 1] = m[c * 3 + 2] = 0; } } }

  // --- 장수 ---
  who(team, k) { const L = this.off[team]; return (k !== undefined ? L[k] : L.find(o => !o.out) || L[0]) || this.offs[team * 2 + (k || 0)]; }      // 장수가 없는 편은 빈자리(absent)를 돌려준다
  // 사람이 장수를 몬다(command.js). 받아들였으면 true
  command(team, cmd, k, head) { return command(this, this.who(team, k), cmd, head); }
  canCast(team, slot, k) { return !this.over && this.magic.can(this.who(team, k), slot); }
  // self: 장수가 스스로 겨눈다(솜씨만큼 앞을 내다보고, 솜씨만큼 빗나간다). 사람이 겨눈 것은 그 자리로 곧게 나간다
  cast(team, slot, ax, az, k, self = false) { return !this.over && this.magic.start(this.who(team, k), slot, ax, az, self); }
}
export { SKILLS, TACTICS, ITEM };
