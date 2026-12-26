// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 말을 탄 장수. 스스로 싸울 때는 설 자리를 고르고(plan, aloof), 사람이 맡으면 command.js가 정한 곳으로 달린다.
// 칼 든 장수는 앞쪽을 크게 베고(swing), 활 든 장수는 멀리서 굵은 화살을 쏘다가(draw, release, land) 적이 붙으면 짧은 칼을 뽑는다.
import { TICK, TYPE, U, K, HARD } from './const.js';
import { rand } from './rand.js';
import { GW, colOf, rowOf } from './grid.js';
import { ITEMS } from '../data/world.js';
import { OFFICER } from '../data/officers.js';
import { SLOT, artOf, powerOf, costOf, energyOf, spreadOf, waitOf } from '../data/skills.js';
import { kitOf, postFor } from '../data/kits.js';
import { autoArts, giftOf } from '../data/growth.js';
import { follow, steer, free } from './command.js';
import { FL, startFlight, escaped, runGoal, pursue, lurch, capped, pace, orphan, weave } from './flight.js';
import { mobile, FLIES } from './moves.js';
import { FEAT } from './feats.js';
import { wayOut } from './area.js';

const ITEM = Object.fromEntries(ITEMS.map(t => [t.id, t]));
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const NOSLOT = Object.freeze({ id: null, stage: 0, fill: 0, left: 0, cost: 0, ready: false, lack: 'none' });
const NOBUFF = { atk: 1, def: 1, press: 1, speed: 1, charge: 1 }, NOOWN = Object.freeze({ atk: 1, quick: 1, speed: 1, def: 1 });
export const RO = 1.4;                          // 말 탄 장수의 몸 반지름
const PAD = 1.2, CAV = TYPE.CAV;                // 땅에 부딪히는 반지름

// 장수 조절 숫자
export const OFF = {
  cover: .3,                      // 제 병사 넷이 곁에 있으면 적병의 칼은 이만큼만 아프다(하나마다 고르게 준다): 등을 맡길 사람이 있다. 혼자 뛰어든 장수에게는 온전히 아프다
  hand: .65,                      // 사람이 직접 움직이는 장수는 맞을 때 덜 아프다: 서툰 손으로 앞장서도 스스로 싸울 때보다 크게 불리하지 않게(비슷한 상대에게 31% → 54%)
  run: 13, acc: 35, dash: 30, dashN: 18, dashCd: 360,     // 달리기(m/s), 스스로 싸울 때 빨라지는 정도, 돌진 빠르기와 길이(tick)와 다시 쓰기까지(tick)
  shield: [2, .1, 4], jam: [.8, .12, .2], stuck: [4, .35], elbow: .05,        // 제 장수를 등진 병사는 적장의 앞을 막아선다: 하나를 이만큼으로 세고, 이보다 느려지지는 않는다(m/s의 몫). 장수가 병사보다 이만큼(m) 더 멀리 있어야 등진 것이다 · 적병은 사람이 모는 말도 길을 막는다: 앞에 선 적이 하나면 .8에서 하나마다 .12씩 느려지고 .2보다 느려지지는 않는다 · 돌진하다 적 네 사람에게 부딪치면 그 자리에서 .35의 빠르기로 멎는다 · 적병이 말에 밀려 비켜서는 정도
  cut: 6, draw: 8,                              // 동작이 시작되고 칼이 닿기까지, 시위를 놓기까지(tick)
  reach: 7, arc: Math.cos(75 * Math.PI / 180), few: 3.4, more: .07, grow: [.05, .75], brush: [.05, 3.4, 8], dmg: 130, base: .4, str: .045, fling: 1 / 3, graze: .73,      // 한 칼: 닿는 거리, 앞쪽 150도, 무력 60이 제대로 맞히는 수와 무력 1마다 늘어나는 수(둘에서 여덟까지), 그 수에서 하나를 뺀 나머지 가운데 1레벨과 30레벨에 정말 맞히는 몫(레벨이 낮으면 한 칼에 하나둘), 그 밖에 칼끝에 스치는 사람이 받는 피해의 몫과 밀리는 빠르기(m/s)와 맞는 사람의 끝, 무력 75의 칼에 한 사람이 받는 피해(병사의 체력은 100쯤), 그 가운데 무력과 상관없는 몫, 나머지가 무력 1마다 곱으로 느는 몫, 날아가는 몫, 달리며 스치는 칼의 세기
  bow: 54, bowCd: 1.1, bowV: 84, bowT: .66, bowDmg: 105, bowW: 1, bowL: 8, pierce: [1, .6, .4], bowDuel: 1.8, close: 84, hone: [.1, 25], young: [.5, 26], full: 36, fade: .024, mix: .6, guard: 3, near: 3.5, blade: .7,   // 활: 닿는 거리, 쏘는 사이(초), 화살 빠르기(m/s)와 나는 시간의 끝(초), 병사 피해, 꿰뚫는 폭의 절반과 길이, 차례로 맞는 세 사람의 몫, 적장 피해, 스스로 싸우는 활 든 장수도 판이 이만큼(초) 끌면 거리를 두지 않고 다가가 끝을 본다, 사람이 몰 때 1레벨의 솜씨(0이면 스스로 쏠 때와 같다)와 제 솜씨를 다 내는 레벨, 1레벨에 병사에게 주는 피해의 몫과 온전해지는 레벨, 이만큼(m) 안에서 쏘면 제 힘이 다 실리고 그보다 1m 멀 때마다 fade만큼 약해진다, 우리 병사와 뒤엉킨 적에게는 다칠까 봐 살살 쏜다, 앞에 선 병사 이만큼이면 적장을 겨눈 화살의 절반을 대신 맞는다, 짧은 칼을 뽑는 거리와 그 세기
  prey: [[.95, .8, 1.9, 1], [.95, .8, 1.2, 1], [.95, .8, 1.3, 1], [.95, .8, 1.6, 1]],   // 장수의 칼이 병종마다 얼마나 깊이 드나. [이끄는 병종][맞는 병종], 칼 창 활 기병. 방패와 긴 창은 조금 막아 내고, 막을 것이 없는 궁병은 쉽게 쓰러진다. 장수도 제 병종의 상성을 타서 궁병은 칼방패를 이끄는 장수가 가장 잘 잡는다
  bore: [2, .22],                               // 노익장의 화살이 온전한 힘으로 꿰뚫는 사람: 적힌 수에 더하는 수, 하나마다 길어지는 꿰뚫는 길이의 몫
  far0: 28, far1: 36, keen0: 20, keen1: 25, shy: 10, step: 30, sally: 5, pause: 18, calmS: 1.15,     // 스스로 쏠 때 적과 두는 거리(돌격형과 사냥형은 keen), 이보다 가까우면 물러난다. 두 줄이 멀리 떨어져 활만 쏠 때는 줄 앞으로 step m까지 나가 sally초 동안 쏘고 pause초 동안 돌아와 있는다. 칼 든 장수도 스스로 병사를 벨 때는 calmS배 천천히 벤다
  back: .8, backF: -.4, deep: [2.5, 4.5, 8],    // 맞붙은 대의 틀에서 이만큼(m) 뒤에 선다(backF는 앞장선 장수), 벨 병사를 찾아 우리 앞줄보다 이만큼(m)까지 나간다(버티기형과 꾀보형, 보통, 앞장선 장수)
  tough: .84,                                   // 장수의 칼과 화살이 장수에게 주는 피해에 곱하는 값(무장기의 피해는 arts.js의 duel에 적은 그대로다). 작을수록 판이 길어진다
  grit: .65,                                     // 다친 채 나선 장수는 조심해서 싸워 덜 다친다: 판을 시작할 때 체력의 몫의 grit제곱을 받는 피해에 곱한다(0이면 그대로, 1이면 다 찬 것과 같다)
  mp: 0,                                        // 판 안에서 1초에 차는 기력. 차지 않는다: 처음 가진 것(energyOf)으로 전쟁이 끝날 때까지 싸운다
  stride: [7, 10.5, 14],                        // 무장기로 더 많은 적병을 덮으러 나서는 거리의 끝(m). 솜씨마다
  tuck: [15, 8, 12, .35, 12],                   // 뒤에 서는 장수(post 'rear')가 스스로 싸울 때: 지키는 대의 앞줄보다 이만큼(m) 뒤, 제 병사들의 맨 앞보다는 적어도 이만큼(m) 뒤에 머문다. 적장이 이만큼(m) 안에 들거나 제 병사가 처음의 이 몫보다 적게 남으면 앞에 나서서 싸우고, 쓸 만한 무장기가 있으면 이만큼(m)을 더 나가서 쓰고 돌아온다
  join: [60, .35, 90],                          // 컴퓨터가 뒤에 세운 장수도 무력이 이만큼이고 체력이 이 몫보다 많으면, 병사들이 맞붙었을 때 나선다. 싸움이 끊겨도 이만큼(tick)은 앞에 남는다
  veil: [24, 5, 5, 8, 11],                       // 혼자 파고든 적장이 이만큼(m) 안에 들면 가까운 제 병사들의 뒤로(끝에서 이만큼 m) 비켜서서 사이를 막게 한다. 솜씨마다 이만큼(초) 그러고 나서는 맞선다
  loose: [[2.2, 1.2, .7], 15, 3, .14],               // 에워싸인 장수가 스스로 돌진으로 뚫고 나오기까지(초, 솜씨마다), 내다보는 길이(m), 제 병사 하나를 적병 이만큼 적은 것으로 친다, 제 병사들의 줄에서 1m 멀 때마다 적병 이만큼 많은 것으로 친다
  heed: [[.9, .25], [.7, .6], [.35, .9]], clear: 1.6, lookout: 27,      // 적이 알린 R을 알아차리기까지(초)와 알아차릴 몫(쉬움, 보통, 어려움), 그 땅의 끝에서 이만큼(m) 더 비켜선다, 비킬 길을 살피는 거리(m)
  slip: { p: [.2, .45, .7], sec: [.35, .5], dash: [.3, .75, .7], pad: 1.1, near: 2 },      // 곧게 날아오는 무장기를 비켜설 몫(솜씨마다)과 알아차리기까지(초. 던지는 동작부터 센다), 걸어서는 늦을 때 돌진을 쓸 몫, 맞는 폭의 끝에서 더 벌리는 거리(m), 둘레의 적병이 이보다 많거나 적장과 맞붙어 있으면 알아채지 못한다
  face: 3.7, pair: 6,                           // 적장과 겨룰 때 옆으로 이만큼(m) 떨어져 마주 선다(그림이 겹치지 않게). 같은 편 두 장수는 위아래로 pair m 떨어진다
  easy: [1.8, 1.8, 1.65], soft: [.45, .42, .5], finish: 8,                         // 스스로 싸우는 활 든 장수가 쏘는 사이(bowCd에 곱한다. 모두 2초 안쪽)와 그때 한 발의 세기(사람이 몰면 둘 다 1): 보통, 돌격형과 사냥형, 궁병을 거느린 장수. 뒤에 서서 덜 다치는 만큼 약하게 쏴야 칼 든 장수와 비긴다. 칼이나 병사의 세기가 바뀌면 soft를 다시 맞춘다(활이 이기면 줄인다) · finish: 이 화살에 쓰러질 병사를 먼저 고르는 정도
};

// 장수가 들고 나서는 무장기 넷(skills)과 익힌 단계(arts), 그 값(sk). 단계가 적혀 있지 않으면 레벨대로 알아서 찍고, 시험 장수처럼 모르는 사람은 적어 준 무장기를 모두 익힌 것으로 본다
// 무장기가 덮는 넓이는 타고난 솜씨(giftOf), 보물(skill)과 실험장의 배수(areaK)를 모두 곱한 만큼 커진다. 병사를 쓰러뜨리는 Q와 R은 랭크와 지력에 맞춘 만큼 넓다(spreadOf). thin: 예상을 셀 때 병사를 줄인 비율
export function readyOf(o, treasure = 1, thin = 1) {
  const known = OFFICER[o.id], skills = o.skills?.length ? o.skills : known ? kitOf(o.id).skills : [], A = o.arts ?? (known ? autoArts(o.id, o.lv ?? 10) : [1, 1, 1, 1]), arts = SLOT.key.map((_, i) => (skills[i] ? A[i] ?? 0 : 0));
  const gift = o.gift ?? giftOf(o.id, o.lv ?? 10), size = i => spreadOf(o, skills[i], i, gift.area, treasure * (o.areaK?.[i] ?? 1)) * Math.pow(thin, .34);
  return { skills, arts, gift, sk: arts.map((a, i) => (skills[i] ? artOf(skills[i], a, size(i)) : null)) };
}

export class Officer {
  constructor(r, team, k, o) {
    this.fill = [0, 0, 0, 0]; this.arts = [0, 0, 0, 0]; Object.assign(this, o); Object.defineProperty(this, 'round', { value: r, enumerable: false });
    this.team = team; this.k = k; this.idx = team * 2 + k; this.dir = team ? -1 : 1;
    this.hpMax = o.hpMax || 200; this.hp = o.hp ?? this.hpMax; this.hp0 = clamp(this.hp / this.hpMax, .05, 1); this.mpMax = energyOf(o.lv ?? 10, o.int ?? 65); this.mp = Math.min(o.mp ?? this.mpMax, this.mpMax);
    const up = k => (r.me >= 0 && team !== r.me ? HARD.foe[k][r.difficulty] ?? 1 : 1); this.brawn = up('atk'); this.grit = Math.pow(this.hp0, OFF.grit) * (1 - HARD.body * r.hard[team]) / up('hp');      // brawn: 어려움의 적장이 더 세게 치는 배수. 늘어난 체력은 그만큼 덜 다치는 것으로 셈한다(체력의 숫자와 막대는 그대로다)
    this.x = this.px = 0; this.z = this.pz = 0; this.face = 0; this.fx = this.dir; this.fz = 0; this.vx = 0; this.vz = 0;
    this.st = 'idle'; this.stT = 0; this.atkN = 0; this.atkK = 'cut'; this.buffs = {}; this.bf = NOBUFF; this.kills = 0;
    let sp = 1, sk = 1; this.horse = null; for (const id of o.items || []) { const it = ITEM[typeof id === 'string' ? id : id?.id]; if (it) { sp *= it.speed || 1; sk *= it.skill || 1; if (it.kind === 'horse') this.horse = it.id; } }      // horse: 이름난 말(보물 id). 막힌 길도 뚫고 나간다
    this.post = postFor(o, !!r.sides[team].mine, OFFICER[o.id]); this.hid = this.hidT = this.joinT = 0; this.bait = 1; this.warn = this.tell = this.duck = null;      // post: 'front' 앞에 서서 싸운다, 'rear' 줄 뒤에 머문다 · warn: 알리고 있는 R { slot, x, z, ax, az, t0, t1 }(cast.js) · duck: 적이 알린 땅에서 비켜설 곳
    this.speedK = sp; this.skillK = sk;
    // 무장기 자리 넷(Q W E R): Q W E는 판이 시작될 때 비어 있고 함께 비고 함께 찬다. arts는 자리마다 익힌 단계(0 아직, 1 익힘, 2 강화), sk는 그 단계와 이 장수의 넓이까지 셈한 값(artOf). 실험장은 자리마다 배수를 준다: areaK 넓이, coolK 다시 차는 초(Q W E는 첫 값 하나로), costK 기력. used는 이 판에 자리마다 쓴 횟수, spent는 이 판에 벌써 써서 더 쓰지 못하는 자리(Q W E는 한 판에 한 번). ult는 이 전쟁에서 R을 벌써 썼나(판이 바뀌어도 이어진다). more는 이 판을 이기면 더 싸워야 할 판(battle.js가 적는다): 기력을 나눠 쓸 때 본다
    Object.assign(this, readyOf(o, sk, r.thin)); this.ult = !!o.ult; this.more = o.more || 0;
    this.fill = SLOT.first.map(v => (v > 0 ? 0 : 1)); this.span = SLOT.first.map((v, i) => (SLOT.joint[i] ? waitOf(o)[0] : v || SLOT.cool[i]) * (o.coolK?.[SLOT.joint[i] ? 0 : i] ?? 1)); this.powers = this.sk.map((_, i) => powerOf(i, o.lv ?? 10)); this.costs = this.sk.map((s, i) => (s ? Math.round(costOf(s.id, i) * (o.costK?.[i] ?? 1)) : 0)); this.casts = 0; this.used = [0, 0, 0, 0]; this.spent = [0, 0, 0, 0]; this.turn = -1;
    this.slots = this.sk.map((s, i) => ({ id: s?.id ?? null, stage: this.arts[i], fill: 0, left: 0, cost: this.costs[i], ready: false, lack: 'none' }));
    this.bow = (o.weapon ?? OFFICER[o.id]?.weapon) === 'bow'; this.lot = Math.max(0, ['sword', 'spear', 'bow', 'cav'].indexOf(o.troop));
    // 무장기가 장수의 몸에 하는 일(moves.js): h 뜬 높이(m), 이 tick까지 air 떠 있다(아무도 못 때린다) · safe 병사와 화살에 다치지 않는다 · spin 돌며 벤다 · pose 베는 동작 · slowT 느리다(slowV배). own 힘 돋우기(장수 혼자), wide 병사를 여럿 쓰러뜨리는 자리, chases 적장이 있어야 쓰는 자리(곧게 날아가는 것은 적장이 없어도 쓴다)
    this.h = 0; this.air = 0; this.safe = 0; this.spin = 0; this.pose = 0; this.slowT = 0; this.slowV = 1; this.pullT = -999; this.heldT = -999; this.heldN = 0; this.own = NOOWN; this.wide = this.sk.map((s, i) => !!s && this.arts[i] > 0 && s.kills > 0 && s.shape.k !== 'foe'); this.chases = this.sk.map(s => s?.shape.k === 'foe' && !FLIES[s.shape.by]);
    // 무장기가 남기는 형편. T가 붙은 것은 끝나는 tick(지났으면 없는 것): taunt 도발 · hide 숨음 · seal 무장기 봉인 · mark 표식 · vuln 더 다침 · weak 힘이 빠짐 · undy 쓰러지지 않음. V가 붙은 것은 그 배율. shield 막아 낼 피해, spots 분신이 선 자리, sneak 숨었다가 치는 첫 칼의 배율
    this.tauntT = this.hideT = this.sealT = this.markT = this.vulnT = this.weakT = this.undyT = this.shieldT = this.shield = 0; this.vulnV = this.weakV = this.sneak = 1; this.markV = this.markD = 0; this.markBy = null; this.spots = null;
    // root 발이 묶임 · walk 홀려 걸어감 · thorn 때린 적에게 thornV만큼 되돌려 줌 · venom 독(venomD 아직 다칠 몫)
    this.rootT = this.walkT = this.thornT = this.thornV = this.venomT = this.venomD = 0; this.thornS = null; this.moves = this.sk.map(s => !!s && mobile(s.shape));
    // 사람이 맡았나, 받은 명령, 지금 치는 상대(command.js)
    this.cmd = null; this.driven = this.led = this.hand = false; this.ledT = this.quietT = 0; this.aimAt = null; this.aimOf = { o: 0 }; this.aimMan = { i: 0 }; this.jump = null; this.late = false; this.still = 0; this.best = 1e9; this.gait = 0; this.lastI = -1; this.wx = 0; this.wz = 0; this.left = 0; this.dodgeK = null; this.dodgeT = -99; this.dodgeS = 1;
    // 맞은 순간: tick, 세기 0~1, 힘의 방향(라디안, face와 같은 셈)
    this.hitT = -999; this.hitP = 0; this.hitA = 0;
    this.out = false; this.outT = 0; this.why = null; this.cd = 0; this.cutT = -1; this.looseT = -1; this.shotO = null; this.shotI = -1; this.nd = 99; this.ndx = 0; this.ndz = 0; this.backing = false;
    this.dashT = -999; this.dashCd = 0; this.dvx = 0; this.dvz = 0; this.shoved = null; this.hot = -99; this.castT = -1; this.stun = 0; this.stunN = 0; this.partN = false; this.cheerN = 0; this.bleed = 0; this.rest = 0; this.wall = 0; this.riding = 0; this.cast_ = null; this.dmgIn = 0; this.near = 0;
    this.gx = 0; this.gz = 0; this.x2 = this.z2 = this._sx = this._sz = .5; this.mvg = false; this.spurs = 0; this.stance = null; this.care = 0; this.spot = null; this.shun = null; this.zc = 0; this.zh = 36; this.said = 0; this.from = [0, 0, 0, 0]; this.nerve = .12 + .17 * rand(r.seed, 0, this.idx, 86); this.raid = null; this.raidT = 0; this.aimT = -999; this.aimBy = null; this.duelN = 0; this.partT = -1; this.runK = 1; this.lone = .001; this.pals = 9; this.boxed = 0; this.cling = 0;
    this.ahead = 0; this.farT = -1;               // 사람이 몰 때 제 병사들의 앞줄보다 얼마나 앞서 있나(m), 멀리 앞서기 시작한 때
    this.flight = -1; this.fleeWhy = null; this.lurch = 0; this.away = 0; this.away0 = 0; this.calm = 0; this.side = 0;      // 달아나기 시작한 tick(-1이면 달아나지 않는다)과 까닭, 휘청거리는 끝, 진영 끝까지 남은 길(flight.js)
    this.backK = 1 + (K.back - 1) * (o.habit === 'charge' ? K.chgB : 1);       // 달아날 때 등을 베이면 이만큼 더 다친다
  }
  set(st, T) { if (this.st !== st) { this.st = st; this.stT = T; } }

  // 자리 i의 무장기를 이 판에 더 쓸 수 있나(익혔고, 한 번뿐인 것을 아직 쓰지 않았다: Q W E는 이 판에, R은 이 전쟁에)
  owns(i) { return this.arts[i] > 0 && !(SLOT.once[i] ? this.ult : this.spent[i]); }
  // 가장 많이 찬 무장기(0~100). 넣으면 네 자리를 모두 그만큼 채운다
  get gauge() { let m = 0; for (let i = 0; i < 4; i++) if (this.owns(i)) m = Math.max(m, this.fill[i]); return m * 100; }
  set gauge(v) { this.fill?.fill(clamp(v / 100, 0, 1)); }
  // 칼이나 활이 닿는 거리(노익장은 활을 reach배 멀리 쏜다)
  get range() { return this.bow ? OFF.bow * (this.own.reach || 1) : OFF.reach; }
  // 지금 무장기를 쓸 몸이 아닌가. tied: 붙잡힌 것만 풀리면 쓸 수 있는 무장기(결단의 칼)가 보는 것
  get tied() { const T = this.round.tick; return this.out || (this.flight >= 0 && !!this.round.sides[this.team].ai) || this.castT >= 0 || T < this.riding || T < this.spin || T < this.air || !!this.round.over; }
  get busy() { const T = this.round.tick; return this.out || (this.flight >= 0 && !!this.round.sides[this.team].ai) || this.castT >= 0 || T < this.stun || T < this.riding || T < this.spin || T - this.dashT < OFF.dashN || !!this.round.over; }
  // 무장기 자리 i의 형편(같은 객체를 다시 쓴다). lack: null 쓸 수 있다 · 'none' 아직 익히지 않았다 · 'used' 이 판에 벌써 썼다(Q W E) · 'spent' 이 전쟁에서 벌써 썼다(R) · 'seal' 봉인됐다 · 'cool' 아직 차는 중 · 'mp' 기력이 모자라다 · 'busy' 몸을 가누지 못한다 · 'foe' 노릴 적장이 없다(맞붙어야 쓰는 것만)
  slot(i) {
    const s = this.slots[i], T = this.round.tick; if (!s) return NOSLOT; if (!s.stage || !this.owns(i)) { s.fill = s.left = 0; s.ready = false; s.lack = !s.stage ? 'none' : SLOT.once[i] ? 'spent' : 'used'; return s; }
    const f = Math.min(1, this.fill[i]), free = !!this.sk[i].cleanse, shut = T < this.sealT && !free; s.fill = f; s.left = (1 - f) * this.span[i]; if (shut) s.left = Math.max(s.left, (this.sealT - T) * TICK);
    s.lack = shut ? 'seal' : f < 1 ? 'cool' : this.mp < s.cost ? 'mp' : (free ? this.tied : this.busy) || (T < this.rootT && this.moves[i]) ? 'busy' : this.chases[i] && this.round.off[1 - this.team].every(q => q.out || T < q.hideT) ? 'foe' : null; s.ready = s.lack === null; return s;
  }
  // 곧 쓸 수 있는, 병사를 여럿 쓰러뜨리는 무장기 가운데 가장 센 것의 세기(near만큼 차 있으면 곧이다. 열셋을 쓰러뜨리면 1). 없으면 0
  threat(near = 1) { let m = 0; for (let i = 0; i < 4; i++) if (this.wide[i] && this.owns(i) && this.fill[i] >= near && this.mp >= this.costs[i] - 2) m = Math.max(m, this.sk[i].kills / 13); return m; }
  // 지금 남을 치는 힘(제 무장기로 돋운 힘, 병사와 함께 받은 힘, 힘이 빠진 만큼)
  get might() { return this.brawn * this.bf.atk * this.own.atk * (this.round.tick < this.weakT ? this.weakV : 1); }
  // 숨어 있던 장수가 손을 썼다: 모습이 드러나고, 그 첫 칼은 sneak배로 아프다. 숨지 않았으면 1
  unveil() { const r = this.round, T = r.tick; if (T >= this.hideT) return 1; this.hideT = 0; const k = this.sneak; this.sneak = 1; r.ev.push({ t: 'seen', team: this.team, o: this.k }); return k; }

  // 다친다. why: 0 병사, 1 적장, 2 무장기, 3 화살 (from에 까닭마다 모아 둔다). p 세기 0~1, (dx, dz) 힘의 방향. 실제로 다친 만큼을 돌려준다
  // by: 때린 적장. 가시(thorn)가 돋은 동안에는 그에게 몫만큼 되돌려 준다
  harm(d, why, p = .2, dx = 0, dz = 0, by = null) {
    const T = this.round.tick; if (T < this.air || (why === 3 && T < this.safe)) return 0;
    d *= this.bear(why); if (T < this.markT) this.markD += d;
    if (by && T < this.thornT && !by.out) { const b = d * this.thornV; by.dmgIn += b; by.from[1] += b; if (by.hitT !== T || by.hitP < .4) { by.hitT = T; by.hitP = .4; by.hitA = Math.atan2(this.z - by.z, by.x - this.x); } this.round.ev.push({ t: 'thorn', ...this.thornS, team: this.team, o: this.k, foe: by.k, x: by.x, z: by.z, x0: this.x, z0: this.z, dmg: b }); }
    if (T < this.shieldT && this.shield > 0) { const s = Math.min(this.shield, d); this.shield -= s; d -= s; } this.dmgIn += d; this.from[why] += d;
    if (this.hitT !== T || p > this.hitP) { this.hitT = T; this.hitP = Math.min(1, p); if (dx || dz) this.hitA = Math.atan2(-dz, dx); } return d;
  }
  // 이 까닭(why)의 피해에 곱하는 수
  bear(why) { const T = this.round.tick; return this.own.def * this.grit * ((this.driven || this.hand) && this.flight < 0 && this.pals > 3 ? OFF.hand : 1) * (why === 1 ? OFF.tough : why === 0 ? 1 - (1 - OFF.cover) * Math.min(1, this.pals / 4) : 1) * (T < this.vulnT ? this.vulnV : 1) * (this.flight >= 0 ? this.runK : 1); }
  // 병사가 장수를 때렸다. 여럿에게 둘러싸일수록 아프다
  struck(r, i, S) {
    if (r.tick < this.safe || r.tick < this.air) return; if (r.ride[i]) lurch(r, this);
    if (r.tick < this.thornT && rand(r.seed, r.tick, i, 156) < this.thornV * FEAT.thorn) { const dx = r.x[i] - this.x, dz = r.z[i] - this.z, d = Math.hypot(dx, dz) + 1e-6; r.hurt(i, 999, 3, this.idx); r.toss(i, dx / d * 5, dz / d * 5, 2.2); r.ev.push({ t: 'thorn', ...this.thornS, team: this.team, o: this.k, man: i, x: r.x[i], z: r.z[i], x0: this.x, z0: this.z }); }
    const c = r.crowd[r.n + this.idx], many = c > K.swarm[0] ? (K.swarm[0] + (c - K.swarm[0]) * K.swarm[1]) / c : 1, brave = clamp(1 - (this.str - 75) * K.brave[this.str < 75 ? 1 : 0], .85, 1.4);   // 무력이 높으면 병사의 칼을 조금 더 잘 쳐 내고(무력의 덕은 거의 다 베는 힘에 있다), 싸움을 모르는 문관은 크게 다친다
    if (this.flight < 0) this.cling = Math.min(K.cling[1], this.cling + K.cling[0]);
    const mob = S.mod === 'gather' && this.near > 3 && this.pals < 4 ? K.mob : 1;                                   // 모인 병사들이 홀로 뛰어든 장수를 에워싸면 훨씬 아프다(사냥형의 약점)
    this.harm(K.offHurt * U.offc[r.type[i]] * (r.tick < r.weakT[i] ? r.weakV[i] : 1) * S.atk * this.bf.def * many * brave * mob * (this.flight >= 0 ? FL.menK : 1) * (.6 + .8 * rand(r.seed, r.tick, i, 35)), 0, .18, this.x - r.x[i], this.z - r.z[i]);
  }

  // 이 판을 접고 말머리를 돌려 달아난다. 병사도 줄을 지어 함께 나간다. 뒤쫓는 적에게 베이면 쓰러지고, 떨치면 벗어난다
  bolt(r, why) { return startFlight(r, this, why); }
  // 진영 끝에 닿아 벗어났나
  slipped(r) { return escaped(r, this); }

  lose(r, why) {
    if (this.out) return;
    this.out = true; this.why = why; this.outT = r.tick; free(this); this.bf = NOBUFF; this.own = NOOWN; this.buffs = {}; this.air = this.spin = this.tauntT = this.hideT = this.markT = this.shieldT = this.undyT = this.rootT = this.walkT = this.thornT = this.venomD = 0; this.spots = null;
    if (why === 'fall') { this.set('fall', r.tick); this.hp = 0; r.ev.push({ t: 'fall', team: this.team, o: this.k, x: this.x, z: this.z, run: this.flight >= 0 ? 1 : 0 }); orphan(r, this); }
    else { this.set('flee', r.tick); if (this.flight >= 0) r.ev.push({ t: 'escape', team: this.team, o: this.k, x: this.x, z: this.z }); }
  }
}

// 둘레의 적 병사 수와 가운데
function around(r, o, R) {
  const { x, z, n } = r, { start, item } = r.grid[1 - o.team], c0 = colOf(o.x - R), c1 = colOf(o.x + R), R2 = R * R; let m = 0, sx = 0, sz = 0;
  for (let gz = rowOf(o.z - R), g1 = rowOf(o.z + R); gz <= g1; gz++) for (let p = start[gz * GW + c0], q = start[gz * GW + c1 + 1]; p < q; p++) { const j = item[p]; if (j >= n) continue; const dx = x[j] - o.x, dz = z[j] - o.z; if (dx * dx + dz * dz < R2) { m++; sx += dx; sz += dz; } }
  o._sx = sx; o._sz = sz; return m;
}
// 가장 가까운 적(병사와 장수)까지의 거리 o.nd와 그쪽 방향
function nearest(r, o, R) {
  const { start, item } = r.grid[1 - o.team], c0 = colOf(o.x - R), c1 = colOf(o.x + R); let b = R * R, bx = 0, bz = 0, hit = false;
  for (let gz = rowOf(o.z - R), g1 = rowOf(o.z + R); gz <= g1; gz++) for (let p = start[gz * GW + c0], q = start[gz * GW + c1 + 1]; p < q; p++) { const j = item[p], dx = r.x[j] - o.x, dz = r.z[j] - o.z, d = dx * dx + dz * dz; if (d < b) { b = d; bx = dx; bz = dz; hit = true; } }
  o.nd = hit ? Math.sqrt(b) : 99; o.ndx = bx; o.ndz = bz;
}

// 벨 병사 찾기: (X, Z) 둘레 R m 안에서 장수에게 가장 가까운 적병. 우리 줄 앞으로 lim보다 깊이 있는 사람과 피하는 적장(foe) 곁에 있는 사람은 뺀다. 없으면 -1
function reap(r, o, X, Z, R, lim, foe) {
  const { x, z, n } = r, { start, item } = r.grid[1 - o.team], c0 = colOf(X - R), c1 = colOf(X + R), R2 = R * R; let best = -1, bs = 1e9;
  for (let gz = rowOf(Z - R), g1 = rowOf(Z + R); gz <= g1; gz++) for (let p = start[gz * GW + c0], q = start[gz * GW + c1 + 1]; p < q; p++) {
    const j = item[p]; if (j >= n || x[j] * o.dir > lim) continue; const ax = x[j] - X, az = z[j] - Z; if (ax * ax + az * az > R2 || (foe && (x[j] - foe.x) ** 2 + (z[j] - foe.z) ** 2 < 121)) continue;
    const s = Math.hypot(x[j] - o.x, z[j] - o.z); if (s < bs || (s === bs && j < best)) { bs = s; best = j; }
  }
  return best;
}
// 스스로 설 자리 고르기: 우리 줄에서 가장 뜨거운 곳에 서고, 이길 만하면 적장과 맞서고, 많이 다치면 줄 뒤로 물러난다.
// stance: null 알아서 / 'front' 앞에서 싸운다 / 'rear' 뒤에서 지킨다 / 'hunt' 적장을 쫓는다 / {x, z} 그 자리로 간다
// 뒤에 서는 장수가 아직 줄 뒤에 머무나: 제 병사가 넉넉하고 적장이 가까이 오지 않았다. 혼자 파고든 적장은 veil초 동안 병사들에게 맡긴다.
// 컴퓨터의 장수는 칼을 쓸 만하면(join) 병사들이 맞붙는 대로 앞에 나서서 함께 싸운다: 병사들이 죽어 가는데 팔짱을 끼고 있지 않는다
function tucked(r, o, foe, fd) {
  if (o.post !== 'rear' || r.men(o.team, o.k) <= (r.sides[o.team].troops[o.k] || 0) * OFF.tuck[3]) return false;
  if (r.sides[o.team].ai && !o.bow && o.str >= OFF.join[0]) { if (r.squads[o.team].some(S => S.k === o.k && S.n > 0 && !S.exit && S.engF > .12)) o.joinT = r.tick + OFF.join[2]; if (r.tick < o.joinT && o.hp > o.hpMax * OFF.join[1]) return false; }
  const most = OFF.veil[2 + witOf(r, o.team)] * 30, lone = !!foe && fd < OFF.veil[0] && foe.flight < 0 && foe.pals < 5; o.hid = clamp(o.hid + (lone ? 1 : -.5) * Math.min(8, r.tick - o.hidT), 0, most * 1.5); o.hidT = r.tick; return lone ? o.hid < most : fd > OFF.tuck[2] && o.hid < most;
}
// 혼자 파고든 적장 foe에게서 볼 때 제 병사들의 뒤가 되는 곳. 가깝고 사람이 많은 대를 고르고, 그 적장 곁을 지나가야 하면 피한다
function veil(r, o, foe) {
  const g = r.ground; let b = null, bs = 1e9; for (const S of r.squads[o.team]) {
    if (S.n < 4 || S.exit) continue; const ux = S.cx - foe.x, uz = S.cz - foe.z, d = Math.hypot(ux, uz) + 1e-6, R = Math.max(S.half, S.n / Math.max(1, S.F) * S.rs * .5) + OFF.veil[1], x = clamp(S.cx + ux / d * R, g.xmin + 3, g.xmax - 3), z = clamp(S.cz + uz / d * R, 2 - g.zmax, g.zmax - 2);
    const px = x - o.x, pz = z - o.z, L = Math.hypot(px, pz) + 1e-6, a = clamp(((foe.x - o.x) * px + (foe.z - o.z) * pz) / L, 0, L), by = Math.hypot(o.x + px / L * a - foe.x, o.z + pz / L * a - foe.z), s = L - .4 * Math.min(25, S.n) + (by < 8 ? 25 : 0) + (S === o.spot ? -4 : 0); if (s < bs) { bs = s; b = { x, z }; }
  } return b;
}
export const witOf = (r, t) => r.brain[t]?.cap?.level ?? r.brain[t]?.level ?? 1;      // 그 편을 이끄는 이의 솜씨(0 쉬움, 1 보통, 2 어려움)
const SHUN = 13;                                                                // 버거운 적장과 두는 거리(m). 가는 길에 서 있으면 이만큼 비껴 돌아간다
// 에워싸였으면(ring.js의 boxed) 가장 엷은 쪽을 돌진으로 뚫고 나온다. 제 병사들이 있는 쪽을 낫게 친다. 뚫었으면 참
function breakOut(r, o, able) {
  if (!able || o.boxed < OFF.loose[0][witOf(r, o.team)] || r.over) return false; const L = OFF.loose[1], e = 1 - o.team, g = r.ground, G = r.grid[e], N = 16, C = new Float32Array(N); let b = -1, bs = 1e9;
  for (let p = 0; p < G.m; p++) { const j = G.ids[p], dx = r.x[j] - o.x, dz = r.z[j] - o.z; if (dx * dx + dz * dz > (L + 3) ** 2) continue; for (let a = 0; a < N; a++) { const c = Math.cos(a / N * Math.PI * 2), s = Math.sin(a / N * Math.PI * 2), u = dx * c + dz * s; if (u > -1 && u < L + 2 && Math.abs(dz * c - dx * s) < 2.8) C[a] += j < r.n ? 1 : 4; } }
  for (let a = 0; a < N; a++) { const x = o.x + Math.cos(a / N * Math.PI * 2) * L, z = o.z + Math.sin(a / N * Math.PI * 2) * L; if (Math.abs(z) > g.zmax - 2 || x < g.xmin + 3 || x > g.xmax - 3) continue; const v = C[a] - OFF.loose[2] * Math.min(6, r.sense.count(o.team, x, z, 7)) + (Math.cos(a / N * Math.PI * 2) * o.dir > .5 ? .6 : 0) + (o.spot?.n > 0 ? Math.hypot(x - o.spot.ax, z - o.spot.az) * OFF.loose[3] : 0); if (v < bs) { bs = v; b = a; } }
  return b >= 0 && dashTo(r, o, Math.cos(b / N * Math.PI * 2), Math.sin(b / N * Math.PI * 2));
}
function plan(r, o) {
  const { team: t, dir } = o, T = r.tick, foes = r.offs.filter(q => q.team !== t && !q.out && T >= q.hideT), hp = o.hp / o.hpMax, able = T >= o.dashCd && T >= o.stun && o.castT < 0 && T >= o.riding; o.shun = null;
  if (breakOut(r, o, able)) { o.boxed = 0; return; }
  let foe = null, fd = 999; for (const q of foes) { const d = Math.hypot(q.x - o.x, q.z - o.z) - (o.target && o.target === q.id ? 13.6 : 0); if (d < fd) { fd = d; foe = q; } }
  if (foe) fd = Math.hypot(foe.x - o.x, foe.z - o.z);
  // 원한이 있는 장수는 원수를 노리되, 사냥형과 달리 병사들과 함께 싸운다
  const grudge = !!foe && !!o.target && o.target === foe.id && o.habit !== 'hunt', st = grudge && o.stance === 'hunt' ? null : o.stance;
  // 달아나는 적장은 진영 끝까지 뒤쫓아가 벤다. 크게 다친 장수는 따라가지 않는다(flight.js)
  if (foe && foe.flight >= 0 && pursue(r, o, foe, fd, hp)) return;
  // 다친 정도에 따라 세 단계로 나눈다(경계에서 왔다 갔다 하지 않게 폭을 둔다)
  // 물러날 때는 장수마다, 판마다 다르다(체력 15~32%). 버티다가 쓰러지는 장수도 나온다. 옆으로 비킬 곳이 적은 거리에서는 더 일찍, 더 멀리 물러난다
  const narrow = r.ground.kind === 'street', lv = o.care, low = o.nerve + (narrow ? .15 : 0); if (hp < low * .45) o.care = 2; else if (hp < low) o.care = lv === 2 && hp < low * .6 ? 2 : 1; else if (hp > low + .05) o.care = 0;
  // 적장을 쫓는 장수도 홀로 오래 싸이면 우리 줄로 돌아와 숨을 고르고 다시 나선다. 모여서 에워싼 병사들에게서는 쉽게 빠져나오지 못한다
  const tuck = !(st && typeof st === 'object') && !r.over && tucked(r, o, foe, foe ? fd : 999), chase = !tuck && !!foe && (st === 'hunt' || grudge); if (chase && o.lone > K.huntT && hp < .92 && T >= o.rest) o.rest = T + 100 + Math.round(60 * rand(r.seed, T, o.idx, 82));
  const rest = chase && T < o.rest && !!o.spot, care = st === 'rear' ? Math.max(1, o.care) : st === 'front' ? 0 : chase && (hp < low + K.huntL || rest) ? 1 : st === 'hunt' ? 0 : o.care, edge = foe ? (o.str - foe.str) * .018 + hp - foe.hp / foe.hpMax : 0;
  const part = T < o.partT && !!foe && st !== 'hunt' && o.target !== foe.id && !r.bare[1 - t];   // 몇 합 겨룬 뒤 잠깐 떨어져 있는 동안
  let best = -1e9, B = null;
  for (const S of r.squads[t]) {
    if (S.n <= 0 || S.exit || (S.k !== o.k && !r.off[t][S.k]?.out)) continue;
    let s = (S.engF > .1 ? 9 : 0) + (S.front ? 5 : 0) + (65 - S.morale) * .07 - Math.abs(S.az - o.z) * .19 - Math.abs(S.ax - o.x) * .06 + (S === o.spot ? 2.5 : 0);
    if (foe && fd < 27 && (edge < -.22 || care || part)) s -= Math.max(0, 15.3 - Math.hypot(S.ax - foe.x, S.az - foe.z)) * .82;   // 버거운 적장이 있는 곳은 피한다
    if (s > best) { best = s; B = S; }
  }
  if (r.bareT && T > r.bareT + 150) B = null;                                   // 병사가 거의 없는 채 5초가 지나면 숨지 않고 맞선다
  o.spot = B; if (tuck && foe && fd < OFF.veil[0] && foe.pals < 5) { const p = veil(r, o, foe); if (p) { o.gx = p.x; o.gz = p.z; o.hot = T; return; } }
  if (o.bow && !(st && typeof st === 'object') && T < OFF.close * 30) { aloof(r, o, foe, fd, B, st, care, tuck); return; }
  if (!tuck && raid(r, o, foes, hp, B, care, st, able)) return;
  let gx = o.x, gz = o.z;
  if (B) {
    let back = st === 'rear' ? 18.7 : tuck ? Math.max(OFF.tuck[0], care === 2 ? 15.3 : 0) : care === 2 ? 15.3 : care ? (narrow ? 13.6 : 7.6) : o.troop === 'bow' && st !== 'front' ? 9.4 : B.engF > .1 ? (st === 'front' ? OFF.backF : OFF.back) : 3.4;
    if (B.type === 2 && B.engF < .1 && !care && st !== 'front') back = Math.max(back, 10);
    if (part && back < 6.8 && Math.hypot(B.ax - foe.x, B.az - foe.z) < 10) back = 6.8;
    gx = B.ax - dir * back + B.frontOff * dir * .5; gz = B.az;
    if (tuck && !care) { let n = 0, x = 0, z = 0; for (const S of r.squads[t]) if (S.k === o.k && S.n > 0 && !S.exit) { n += S.n; x += S.ax * S.n; z += S.az * S.n; } if (n) { gx = x / n - dir * (back - 4); gz = z / n; } }       // 뒤에서는 한 대가 아니라 제 병사들 모두의 한가운데를 따른다: 뜨거운 대가 바뀔 때마다 옆으로 뛰어다니지 않는다
  }
  const away = B && B.mode === 'back' && !st && !tuck;                                  // 병사가 물러나면 함께 물러난다
  if (away) { gx = B.ax - dir * 5; gz = B.az; }
  else if (!B) {                                                               // 우리 병사가 하나도 없으면 피하지 않는다. 이길 만한 적장이나 가까운 적병과 끝까지 싸운다
    const j = foe && (edge > -K.meetE || r.bare[1 - t]) ? -1 : reap(r, o, o.x, o.z, 60, 1e9, null); if (j >= 0) { gx = r.x[j]; gz = r.z[j]; } else if (foe) { gx = foe.x; gz = foe.z; }
  } else if (foe) {
    if (!care && chase) {                                                      // 적장에게 곧장 달려간다. 크게 다치고 나서야 깊이 들어가지 않는다
      // 원한이 있는 장수는 두 편이 맞붙을 때까지 줄에서 기다리고, 맞붙은 뒤에도 맨 앞줄에서 멀리 나가지 않는다
      const met = !grudge || !B || r.squads[t].some(S => S.k === o.k && S.engF > .08), weak = foe.hp < foe.hpMax * .35;
      const lim = (B ? B.ax + B.frontOff * dir : foe.x) + dir * (hp <= .38 ? 4.2 : !B ? 199 : !met ? .85 : grudge ? K.grudgeR * (weak ? 1.5 : 1) : weak ? 199 : K.huntR);
      if (met && fd > 8.5 && fd < 20 && hp > .5 && (foe.x - lim) * dir < (grudge ? 1.7 : K.huntX) && able && dashTo(r, o, foe.x - o.x, foe.z - o.z)) o.dashCd = T + Math.round(30 * K.huntD);   // 닿을 만하면 병사들을 밀치고 달려든다
      gx = dir > 0 ? Math.min(foe.x, lim) : Math.max(foe.x, lim); gz = foe.z;
    }
    else if (!tuck && !care && (!part || foe.hp < foe.hpMax * .35) && fd < K.meetR && edge > -K.meetE && (B || !r.over)) { const lim = (B ? B.ax + B.frontOff * dir : o.x) + dir * (foe.hp < foe.hpMax * .35 && hp > .45 ? 10 : 2.7); gx = dir > 0 ? Math.min(foe.x, lim) : Math.max(foe.x, lim); gz = foe.z; }   // 적진 깊이까지 따라 들어가지는 않는다. 다만 크게 다친 적장은 파고들어 끝을 본다
    else if (edge < -.22 || care) {                                            // 버거운 적장은 피한다: 그 둘레 SHUN m 안에는 서지 않고, 가는 길에 있으면 비껴 돌아간다
      const mx = gx - foe.x, mz = gz - foe.z, m = Math.hypot(mx, mz); if (m < SHUN) { const ax = mx - dir * 8, az = mz, d = Math.hypot(ax, az) + 1e-6; gx = foe.x + ax / d * (SHUN + .5); gz = foe.z + az / d * (SHUN + .5); }
      if (fd < SHUN * 1.8) o.shun = foe; if (fd < 9) o.hot = T;                                                          // 가까이 있으면 얼른 떨어진다
    }
  }
  // 무장기나 돌진으로 적진 뒤까지 뚫고 나간 장수는 적 사이에 머물지 않고, 단번에 뚫고 우리 줄로 돌아온다
  if (B && o.pals < 3 && (!chase || grudge) && (o.x - B.ax - B.frontOff * dir) * dir > (grudge ? K.grudgeR * 1.5 + 1.7 : 8.5)) {
    gx = B.ax + (B.frontOff - 2.5) * dir; gz = clamp(B.az, o.z - 8.5, o.z + 8.5); if (foe && fd < 24) o.shun = foe;       // 적장 곁을 피해서 뚫는다
    const hx = gx - o.x, hz = gz - o.z, d = Math.hypot(hx, hz) + 1e-6;
    if ((d < 24 || o.near > 4) && able && r.sense.count(1 - t, o.x + hx / d * 6.8, o.z + hz / d * 6.8, 5.1) > 3) dashTo(r, o, hx, hz);
  }
  // 선 자리에서 칼이 닿을 상대가 없으면 줄 앞의 적병에게 다가가 벤다. 버릇에 따라 나서는 깊이가 다르다
  if (B && !tuck && !care && !away && st !== 'rear' && !(foe && fd < 5.5 && edge > -.22 && !part)) {
    const raid = o.troop === 'bow' && r.squads[1 - t].every(S => S.n <= 0 || S.type === 2), F = (B.ax + B.frontOff * dir) * dir, deep = raid ? 1e9 : F + (st === 'front' ? OFF.deep[2] : o.habit === 'hold' || o.habit === 'trick' ? OFF.deep[0] : OFF.deep[1]), no = foe && (part || edge < -.22) ? foe : null; let j = reap(r, o, o.x, o.z, 9, deep, no); if (j < 0) j = raid ? reap(r, o, o.x, o.z, 90, deep, no) : reap(r, o, gx, gz, 15, deep, no);          // raid: 궁병끼리 멀리서 쏘기만 할 때는 장수가 말을 달려 적의 궁병을 덮친다
    if (j >= 0) { const dx = r.x[j] - o.x, dz = r.z[j] - o.z, d = Math.hypot(dx, dz) + 1e-6, s = Math.max(0, d - 2.6); gx = o.x + dx / d * s; gz = o.z + dz / d * s; if (d > 7) o.hot = T; }
  }
  // 비장의 질주로 내달리는 동안에는 병사들을 제치고 적장에게 곧장 간다. 둘레를 치는 무장기가 찼으면 몇 걸음 나서서 쓴다
  if (tuck && B) { let F = -1e9; for (const S of r.squads[t]) if (S.k === o.k && S.n > 0 && !S.exit) F = Math.max(F, S.ax * dir); if (F > -1e8) gx = dir * Math.min(gx * dir, F - OFF.tuck[1]); }
  const wit = witOf(r, t); if (foe && o.own.ram && hp > .3 && !away && fd < 60) { gx = foe.x; gz = foe.z; o.hot = T; o.shun = null; }
  else if (B && care < 1 && !away && !part && st !== 'rear' && !(st && typeof st === 'object')) { const p = r.sense.step(o, OFF.stride[wit] + (tuck ? OFF.tuck[4] : 0)); if (p) { gx = p.x; gz = p.z; o.hot = T; } }
  if (foe && !o.shun && Math.hypot(gx - foe.x, gz - foe.z) < OFF.face) { gx = foe.x + ((o.x - foe.x || -dir) > 0 ? 1 : -1) * OFF.face; gz = foe.z; }        // 적장과 겹쳐 서지 않고 옆에서 마주 본다
  if (st && typeof st === 'object') { gx = st.x; gz = st.z; o.shun = null; }
  if (r.over) { gx = o.x; gz = o.z; o.shun = null; }
  o.gx = clamp(gx, r.ground.xmin + 2.5, r.ground.xmax - 2.5); o.gz = clamp(gz, -r.ground.zmax + 1.7, r.ground.zmax - 1.7);
}

// 뒤에 서서 활만 쏘는 적장은 한 사람이 줄 옆으로 돌아가 덮친다: 두 줄이 맞붙었고 몸이 성할 때. 버릇에 따라 나서는 사람이 다르고, 다치거나 오래 에워싸이면 돌아와 숨을 고른다. 나섰으면 참
export const RAID = { dare: { charge: 1, hunt: 1, none: .5, trick: .4, hold: .2 }, from: 21, go: .6, back: .42, rest: 9, dash: [7, 22] };
function raid(r, o, foes, hp, B, care, st, able) {
  const T = r.tick; if (o.bow || r.over || st === 'rear' || (st && typeof st === 'object') || !r.sides[o.team].ai) return false; const was = o.raid;
  if (was && (was.out || was.flight >= 0 || T < was.hideT || hp < RAID.back || o.lone > 3 || care === 2)) { o.raid = null; o.raidT = T + RAID.rest * 30; return false; }
  if (!was) {
    if (T < Math.max(o.raidT, RAID.from * 30) || hp < RAID.go || care || !B || B.engF < .12 || rand(r.seed, 5, o.idx, 155) > (RAID.dare[o.habit] ?? RAID.dare.none)) return false; let b = null, bd = 1e9;
    for (const q of foes) if (q.bow && q.flight < 0 && !r.off[o.team].some(p => p !== o && !p.out && p.raid === q)) { const d = Math.hypot(q.x - o.x, q.z - o.z); if (d < bd) { bd = d; b = q; } } if (!b || (bd > 70 && !r.bare[1 - o.team])) return false; o.raid = b;
  }
  const q = o.raid, d = Math.hypot(q.x - o.x, q.z - o.z), p = weave(r, o, q.x, q.z); o.hot = T; o.gx = clamp(p.x, r.ground.xmin + 2.5, r.ground.xmax - 2.5); o.gz = clamp(p.z, 1.7 - r.ground.zmax, r.ground.zmax - 1.7);
  if (able && d > RAID.dash[0] && d < RAID.dash[1] && o.near < 3) dashTo(r, o, q.x + q.vx * .4 - o.x, q.z + q.vz * .4 - o.z); return true;
}

// 활 든 장수가 스스로 설 자리: 우리 줄 뒤에서 적과 28~36m를 두고 쏘고, 적이 10m 안으로 오면 물러난다. 돌격형과 사냥형은 적장을 따라다니며 20~25m에서 쏜다
function aloof(r, o, foe, fd, B, st, care, tuck) {
  const { dir } = o, g = r.ground, T = r.tick, keen = (o.habit === 'charge' || o.habit === 'hunt') && !care && !tuck && st !== 'rear', lo = keen ? OFF.keen0 : OFF.far0, hi = keen ? OFF.keen1 : OFF.far1; let gx = o.x, gz = o.z;
  if (r.over) { o.gx = gx; o.gz = gz; return; }
  if (o.nd < OFF.shy || (o.backing && o.nd < lo * .8)) {                                                             // 바짝 온 적에게서 물러난다. 구석이면 옆으로 빠진다
    o.backing = true; o.hot = T; const d = o.nd + 1e-6, room = dir > 0 ? o.x - g.xmin : g.xmax - o.x; let ax = -o.ndx / d - dir * .6, az = -o.ndz / d * .8 + clamp(((B ? B.az : 0) - o.z) / 10, -.5, .5);
    if (room < 8) { ax = dir * .2; az = o.ndz > 0 ? -1 : 1; if (Math.abs(o.z + az * 8) > g.zmax) { ax = dir; az = -az * .6; } }
    const m = Math.hypot(ax, az) + 1e-6; gx = o.x + ax / m * 14; gz = o.z + az / m * 14;
  } else {
    o.backing = false; const q = keen && foe && fd < 60 ? foe : null, F = q ? null : front(r, o, B), tx = q ? q.x : F ? F.x : foe ? foe.x : o.x + dir * 40, tz = q ? q.z : F ? F.z : foe ? foe.z : o.z, dx = o.x - tx, dz = o.z - tz, d = Math.hypot(dx, dz) + 1e-6, mid = (lo + hi) / 2;
    if (d > hi || d < lo) { gx = tx - dir * mid * .94; gz = tz + clamp(dz, -mid * .34, mid * .34); } else if (Math.abs(dz) > mid * .6) gz = tz + clamp(dz, -mid * .4, mid * .4);
    if (B) {                                                                                                         // 우리 줄보다 앞에 나서지 않는다. 다만 두 줄이 멀리서 활만 쏘고 있으면 닿는 데까지 나가서 쏜다
      const gap = F ? (F.x - B.ax) * dir : 0, turn = (T * TICK + o.idx * 7 + 12 * rand(r.seed, 0, o.idx, 96)) % (OFF.sally + OFF.pause) < OFF.sally, out = tuck ? -OFF.tuck[1] : gap > OFF.bow + 2 && B.engF < .1 && turn && !(foe && !foe.bow && fd < 26) ? Math.min(OFF.step, gap - lo) : keen ? B.frontOff + 4 : -6, lim = B.ax + dir * out; gx = dir > 0 ? Math.min(gx, lim) : Math.max(gx, lim);
    }
    if (care) gx -= dir * 8;
  }
  o.gx = clamp(gx, g.xmin + 2.5, g.xmax - 2.5); o.gz = clamp(gz, -g.zmax + 1.7, g.zmax - 1.7);
}
// 적이 알린 R(magic.signs)을 알아차렸나: 솜씨만큼 빨리, 솜씨만큼 자주. 장수마다 한 번만 본다
export function heeds(r, o, q) { const [sec, p] = OFF.heed[witOf(r, o.team)]; return r.tick >= q.w.t0 + sec * 30 && rand(r.seed, q.w.t0, o.idx, 165) < p; }
// 그 땅에 서 있으면 가까운 쪽으로 빠져나가고(늦겠으면 돌진한다), 밖에 있으면 그 안으로 들어가지 않는다. 할 일을 정했으면 참
function dodge(r, o) {
  if (r.magic.bolts.length && slip(r, o)) return true; const T = r.tick, zm = r.ground.zmax - 1.7; for (const q of r.magic.signs) {
    if (q.team === o.team || !heeds(r, o, q)) continue;
    if (!q.A.has(o.x, o.z, OFF.clear - .4)) { if (o.duck?.q !== q && !q.A.has(o.gx, o.gz, OFF.clear)) continue; o.gx = o.x; o.gz = o.z; o.shun = null; return true; }
    if (o.duck?.q !== q) { const w = wayOut(q.A, o.x, o.z, OFF.lookout, 1.5, OFF.clear, (u, v, d) => (Math.abs(o.z + v * d) > zm ? 99 : 0) + u * o.dir * 3 + .35 * r.sense.count(1 - o.team, o.x + u * Math.min(6, d), o.z + v * Math.min(6, d), 4.5)); o.duck = { q, x: o.x + w.dx * w.d, z: clamp(o.z + w.dz * w.d, -zm, zm) }; }
    const dx = o.duck.x - o.x, dz = o.duck.z - o.z; o.gx = o.duck.x; o.gz = o.duck.z; o.shun = null; o.hot = T; if (Math.hypot(dx, dz) > OFF.run * .7 * (q.t1 - T) / 30 - 1.5) dashTo(r, o, dx, dz); return true;
  } return false;
}
// 곧게 날아오는 것(magic.bolts)을 비켜선다: 던지는 동작을 보고 사람만큼 늦게, 솜씨만큼 자주. 칼을 맞대고 있거나 적병에게 붙들린 장수, 달아나는 장수는 알아채지 못한다. 가까운 쪽 옆으로 나가고, 걸어서는 늦겠으면 이따금 돌진한다. 비켜서는 중이면 참
function slip(r, o) {
  const T = r.tick, D = OFF.slip, zm = r.ground.zmax - 1.7; if (o.near > D.near || o.flight >= 0 || T < o.stun || T < o.rootT) return false; const wit = witOf(r, o.team);
  for (const b of r.magic.bolts) {
    if (b.team === o.team || rand(r.seed, b.t0, o.idx, 168) >= D.p[wit] || T < b.t0 + 30 * (D.sec[0] + (D.sec[1] - D.sec[0]) * rand(r.seed, b.t0, o.idx, 169))) continue;
    const px = o.x - b.x, pz = o.z - b.z, s = px * b.dx + pz * b.dz, l = pz * b.dx - px * b.dz, at = b.go + s / b.v * 30; if (s < 0 || s > b.L + 2 || T > at + 1) continue;             // s 그 줄을 따라 떨어진 거리, l 줄에서 옆으로 벗어난 거리, at 여기에 닿는 때
    if (r.offs.some(q => q.team !== o.team && !q.out && !q.absent && T >= q.hideT && Math.hypot(q.x - o.x, q.z - o.z) < K.duelR + 1)) return false; const W = b.w / 2 + D.pad, sec = Math.max(0, at - T) / 30, l1 = l + (o.vz * b.dx - o.vx * b.dz) * sec;
    if (o.duck?.q !== b) { if (Math.abs(l1) > W) continue; const side = q => (Math.abs(o.z + b.dx * q * (W + 1)) > zm ? 99 : 0) + Math.abs(q * W - l1) + .35 * r.sense.count(1 - o.team, o.x - b.dz * q * 5, o.z + b.dx * q * 5, 4.5), g = side(1) <= side(-1) ? 1 : -1, d = W + .6 - l * g; o.duck = { q: b, x: o.x - b.dz * g * d, z: clamp(o.z + b.dx * g * d, -zm, zm), g }; }
    o.gx = o.duck.x; o.gz = o.duck.z; o.shun = null; o.hot = T; const need = W - l * o.duck.g, v = OFF.run * o.speedK, t0 = v / OFF.acc, can = sec < t0 ? OFF.acc * sec * sec / 2 : v * (sec - t0 / 2); if (need > can && sec > .05 && rand(r.seed, b.t0, o.idx, 170) < D.dash[wit]) dashTo(r, o, -b.dz * o.duck.g, b.dx * o.duck.g); return true;
  } return false;
}
// 적의 무장기가 한자리에 머물며 때리는 땅에서는 가까운 쪽으로 나오고, 가는 길에 있으면 그 앞에서 멎는다. 곧 끝날 땅과, 달아나는 적장을 쫓을 때는 그냥 둔다
function smolder(r, o) {
  const T = r.tick, zm = r.ground.zmax - 1.7, pad = OFF.clear * .6, wise = OFF.heed[witOf(r, o.team)][1]; if (r.over || r.off[1 - o.team].some(q => q.flight >= 0 && !q.out)) return false;
  for (const q of r.magic.dangers(o.team)) {
    if (q.t1 > T || q.t2 - T < 15 || rand(r.seed, q.t2, o.idx, 166) > wise) continue;
    if (q.A.has(o.x, o.z, pad)) { const w = wayOut(q.A, o.x, o.z, OFF.lookout, 1, OFF.clear, (u, v, d) => (Math.abs(o.z + v * d) > zm ? 99 : 0) + u * o.dir * 2 + .35 * r.sense.count(1 - o.team, o.x + u * Math.min(6, d), o.z + v * Math.min(6, d), 4.5)); o.gx = o.x + w.dx * w.d; o.gz = clamp(o.z + w.dz * w.d, -zm, zm); o.shun = null; o.hot = T; return true; }
    const dx = o.gx - o.x, dz = o.gz - o.z, D = Math.hypot(dx, dz); for (let d = 1; d <= D + .5; d++) if (q.A.has(o.x + dx / D * d, o.z + dz / D * d, pad)) { o.gx = o.x + dx / D * Math.max(0, d - 1.5); o.gz = o.z + dz / D * Math.max(0, d - 1.5); break; }
  } return false;
}
// 앞을 내다보는 머리가 몰던 장수(led)가 그 일을 그만두고 비켜서야 하나: 적이 알린 땅에 섰거나 그리로 가는 길이거나, 계속 타는 땅에 서 있다. 다 죽어 가는 적장을 치러 갈 때는 타는 땅쯤은 참는다. 사람이 모는 장수(driven)는 건드리지 않는다
function balk(r, o) {
  const c = o.cmd, q = c.o !== undefined ? r.off[1 - o.team][c.o] : null, to = q || c; if (to.x !== undefined) { o.gx = to.x; o.gz = to.z; }
  return ((r.magic.signs.length > 0 || r.magic.bolts.length > 0) && dodge(r, o)) || ((r.tick + o.idx) % 5 === 0 && !(c.t === 'attack' && q && q.hp < q.hpMax * .25) && smolder(r, o));
}
// 우리 줄과 맞선 적의 맨 앞: 지켜 주는 대에서 가장 가까운 적 대의 앞줄 가운데
const FR = { x: 0, z: 0 };
function front(r, o, B) {
  let best = null, bs = 1e9; const x = B ? B.ax : o.x, z = B ? B.az : o.z;
  for (const S of r.squads[1 - o.team]) { if (S.n <= 0) continue; const s = Math.hypot(S.ax - x, (S.az - z) * 1.3); if (s < bs) { bs = s; best = S; } }
  if (!best) return null; FR.x = best.ax; FR.z = best.az; return FR;
}

export function stepOfficers(r) {
  const T = r.tick, dt = TICK, g = r.ground;
  if (r.shafts?.length) fly(r);
  for (const o of r.offs) {
    if (o.absent) continue;
    const e = 1 - o.team;
    if (o.out) {
      if (o.why === 'fall') { o.vx = o.vz = 0; continue; }
      o.shun = null; steer(r, o, o.dir > 0 ? g.xmin - 4 : g.xmax + 4, o.z * .98); const dx = o.wx - o.x, dz = o.wz - o.z, d = Math.hypot(dx, dz) + 1e-6, sp = 12.4 * o.speedK * g.pace(o.x, o.z, CAV, dx / d, true);
      o.vx += clamp(dx / d * sp - o.vx, -.5, .5); o.vz += clamp(dz / d * sp - o.vz, -.5, .5); g.fix(o.x + o.vx * dt, o.z + o.vz * dt, o.x, o.z, PAD); o.x = g.tx; o.z = g.tz; turn(o, o.vx, o.vz, 9); continue;
    }
    o.near = around(r, o, 4.6); if (o.bow && (T + o.idx) % 4 === 0) nearest(r, o, 26);
    if ((T + o.idx) % 5 === 0) o.pals = r.sense.count(o.team, o.x, o.z, 7.6); o.lone = clamp(o.lone + (o.near > 3 && o.pals < 4 ? dt : -2 * dt), 0, 6);
    o.ahead = o.driven ? aheadOf(r, o) : 0; o.cling = Math.max(0, o.cling - K.cling[2] * dt);
    // 무장기는 화면에 적힌 초 그대로 차고, 숨은 덤은 없다
    if (!r.over) { for (let i = 0; i < 4; i++) if (o.fill[i] < 1 && (SLOT.joint[i] || o.owns(i))) o.fill[i] = Math.min(1, o.fill[i] + dt / o.span[i]); o.mp = Math.min(o.mpMax, o.mp + OFF.mp * dt); }
    const fled = o.flight >= 0, stunned = T < o.stun, riding = T < o.riding, casting = o.castT >= 0 || riding, dashing = T - o.dashT < OFF.dashN;   // riding: 무장기로 적진을 꿰뚫고 달리는 중
    if (fled && o.cmd && o.cmd.t !== 'move' && !o.jump) free(o);
    if (o.led && o.cmd && !o.warn && balk(r, o)) free(o);
    if (o.cmd) follow(r, o); else if (fled) runGoal(r, o); else if ((r.magic.signs.length || r.magic.bolts.length) && !o.warn && dodge(r, o)) { /* 비켜서는 중 */ } else if ((T + o.idx * 3) % 8 === 0 || (!r.over && r.off[e].some(q => q.flight >= 0 && !q.out && T >= q.hideT))) { plan(r, o); smolder(r, o); }
    if (T % 10 === 0 && !r.over && !fled) talk(r, o);
    move(r, o, T - o.dashT < OFF.dashN, stunned || casting || T < o.rootT, fled);
    fight(r, o, stunned || casting || dashing || T < o.spin, fled);
    // 동작 이름
    const v = Math.hypot(o.vx, o.vz), run = T - o.dashT < OFF.dashN;
    if (o.st === 'attack' && T - o.stT < 15 && ((!run && !casting) || T < o.pose)) { /* 휘두르거나 쏘는 중 */ } else if (riding) o.set('dash', T); else if (casting) o.set('cast', T); else if (run) o.set('dash', T); else if (T < o.walkT) o.set('walk', T); else if (stunned) o.set('hit', T); else if (fled) o.set('flee', T);
    else if (r.over) o.set(r.over.winner === o.team ? 'cheer' : 'idle', T); else o.set(v > 6 ? 'run' : v > .7 ? 'walk' : 'idle', T);
  }
  // 두 편이 다 움직인 뒤에 자리와 체력, 휘청임을 한꺼번에 바꾼다(같은 순간에 서로 베면 둘 다 맞는다)
  for (const o of r.offs) {
    if (o.absent || o.out) continue;
    if (T >= o.riding && T >= o.air && r.magic.bars.stop(o.team, o.x, o.z, o.x2, o.z2, RO + .3)) { const b = r.magic.bars; g.fix(b.x, b.z, o.x, o.z, PAD); o.x2 = g.tx; o.z2 = g.tz; o.vx *= .6; o.vz *= .6; if (T - o.dashT < OFF.dashN) o.dashT = T - OFF.dashN; }          // 적이 세운 벽과 닫힌 땅
    o.x = o.x2; o.z = o.z2; o.bleed += (o.dmgIn * 30 - o.bleed) * TICK / 2.2;                      // 요즘 1초에 잃는 체력
    if (o.dmgIn > 0) { if (!r.over) o.hp = Math.max(T < o.undyT ? Math.min(1, o.hp) : 0, o.hp - o.dmgIn); o.dmgIn = 0; }          // 판이 끝난 뒤의 상처는 다음 판으로 이어지지 않는다
    if (o.stunN > o.stun) o.stun = o.stunN;
    if (o.partN) { o.partN = false; o.duelN = 0; if (!o.driven) o.partT = T + Math.round(30 * (5 + 6 * rand(r.seed, T, o.idx, 89))); }
    if (o.cheerN) { cheer(r, o); o.cheerN = 0; }
  }
}

// ── 움직임 ──
// 앞 2.2m 둘레에 선 적의 수(장수는 셋으로 친다). free: 이 장수를 에워싸러 나온 사람은 세지 않는다(돌진은 그 사람들을 뚫고 나간다)
function thick(r, G, o, ux, uz, free = false) {
  const { x, z, n } = r, { start, item } = G, X = o.x + ux * 2.2, Z = o.z + uz * 2.2, R = 2.5, c0 = colOf(X - R), c1 = colOf(X + R); let m = 0;
  for (let gz = rowOf(Z - R), g1 = rowOf(Z + R); gz <= g1; gz++) for (let p = start[gz * GW + c0], q = start[gz * GW + c1 + 1]; p < q; p++) { const j = item[p], dx = x[j] - X, dz = z[j] - Z; if (dx * dx + dz * dz < 6.4 && !(free && j < n && r.seatO[j] === o.idx)) m += j < n ? shields(r, o, j) : r.offs[j - n].flight >= 0 ? 0 : 3; } return m;
}
// 병사 j의 장수가 j의 뒤에 있으면(적장 o에게서 볼 때) 그 병사는 몸으로 막아선다
function shields(r, o, j) {
  const q = r.off[1 - o.team][r.sqs[r.sq[j]].k]; if (!q || q.out || q.flight >= 0 || r.tick < q.hideT) return 1;
  const dx = r.x[j] - o.x, dz = r.z[j] - o.z, qx = q.x - o.x, qz = q.z - o.z, d = Math.hypot(qx, qz) + 1e-6; return (qx * dx + qz * dz) / d < d - OFF.shield[2] && qx * dx + qz * dz > 0 ? OFF.shield[0] : 1;
}
function move(r, o, dashing, still, fled) {
  const T = r.tick, dt = TICK, g = r.ground, { x, z, n } = r, man = !!o.cmd, lift = o.bf.speed * o.own.speed, top = OFF.run * o.speedK * (fled ? Math.min(1, lift) : lift) * (T < o.spin ? .8 : 1) * (T < o.slowT ? o.slowV : 1) * (1 - o.cling); let wx = 0, wz = 0, go = 0;      // 무장기로 빨라진 만큼은 달아날 때 헤아리지 않는다: 달아나는 장수는 언제나 쫓는 장수보다 느리다
  if (o.warn) { o.vx = o.vz = 0; o.x2 = o.x; o.z2 = o.z; return; }                                                                  // R을 알리는 동안에는 꼼짝하지 않고 서 있다
  if (dashing) { const f = 1 - .145 * Math.max(0, T - o.dashT - 13); o.vx = o.dvx * f; o.vz = o.dvz * f; }              // 돌진이 끝날 때 보통 달리기로 부드럽게 돌아온다
  else if (still) { o.vx *= .82; o.vz *= .82; }
  else {
    let sp = top; if (!man) steer(r, o, o.gx, o.gz); const dx = o.wx - o.x, dz = o.wz - o.z, d = Math.hypot(dx, dz) + 1e-6, ux = dx / d, uz = dz / d;
    if (fled) sp *= pace(r, o); else if (!man && T - o.hot >= 9) sp *= .72; if (T < o.lurch) sp *= FL.lurchV;
    if (man) go = o.left > .02 ? 1 : 0; else { go = o.left > (o.mvg ? .6 : 1.9) ? Math.min(1, o.left / 6) : 0; o.mvg = go > 0; }
    if (o.looseT >= T) go = 0;                                                                                       // 활을 당기는 동안에는 말을 세운다
    if (go > 0) {                                                                                                    // 빽빽한 적 사이에서는 느려진다. 우리 병사는 비켜 준다
      const c = o.own.ram ? 0 : thick(r, r.grid[1 - o.team], o, ux, uz); sp *= g.pace(o.x, o.z, CAV, ux, true) * (c ? man && !fled ? Math.max(c > OFF.stuck[0] + 1 ? OFF.shield[1] : OFF.jam[2], OFF.jam[0] - c * OFF.jam[1]) : Math.max(fled ? FL.push : .12, .62 - c * .13) : 1);
      const v = man ? Math.min(sp, Math.max(1, o.left * 10.5)) : sp * go; wx = ux * v; wz = uz * v; elbow(r, o, ux, uz, man || fled);
    }
    const a = man ? top * .4 : (go > 0 ? fled && r.sides[o.team].ai && wx * wx + wz * wz > o.vx * o.vx + o.vz * o.vz ? FL.acc : OFF.acc : 46) * dt, ax = wx - o.vx, az = wz - o.vz, m = Math.hypot(ax, az), k = m > a ? a / m : 1; o.vx += ax * k; o.vz += az * k;
  }
  if (fled && !dashing && o.vx * o.dir > 0) o.vx *= FL.back;                                                          // 달아나다 맞아도 적진 쪽으로 도로 날아가지는 않는다(그 자리에 붙잡힐 뿐이다)
  // 병사와 겹치지 않는다(돌진 중에는 밀어내고 지나간다)
  let px = 0, pz = 0;
  if (!dashing) for (let t = 0; t < 2; t++) {
    if ((go && t === o.team) || (go && o.own.ram)) continue;
    const { start, item } = r.grid[t], R = 2.9, c0 = colOf(o.x - R), c1 = colOf(o.x + R), w0 = t === o.team ? man ? 0 : .06 : man ? .1 : .3;
    for (let gz = rowOf(o.z - R), g1 = rowOf(o.z + R); gz <= g1; gz++) for (let p = start[gz * GW + c0], q = start[gz * GW + c1 + 1]; p < q; p++) { const j = item[p]; if (j === n + o.idx) continue; const dx = o.x - x[j], dz = o.z - z[j], d = Math.hypot(dx, dz) + 1e-6, m = j >= n ? 3.2 : 2.2; if (d < m) { const w = (m - d) * w0; px += dx / d * w; pz += dz / d * w; } }
  }
  if (!dashing) for (const q of r.offs) if (q.team !== o.team && !q.out && !q.absent) { const dx = o.x - q.x || -o.dir, a = Math.abs(dx); if (a < OFF.face && Math.abs(o.z - q.z) < 2.6) px += (dx > 0 ? 1 : -1) * (OFF.face - a) * (man ? .05 : .25); }   // 두 장수의 그림이 겹치면 스스로 싸우는 쪽이 옆으로 비켜선다
  if (!dashing && !man && !fled) for (const q of r.off[o.team]) if (q !== o && !q.out && !q.absent) { const dz = o.z - q.z || (o.k ? .1 : -.1), a = Math.abs(dz); if (a < OFF.pair && Math.abs(o.x - q.x) < OFF.pair) pz += (dz > 0 ? 1 : -1) * (OFF.pair - a) * .06; }      // 같은 편 장수끼리는 위아래로 벌어진다
  const pm = Math.hypot(px, pz), pl = fled ? FL.jam : man && !go ? .006 : .12; if (pm > pl) { px *= pl / pm; pz *= pl / pm; }
  const ox = o.x, oz = o.z; g.fix(ox + o.vx * dt + px, oz + o.vz * dt + pz, ox, oz, PAD); o.x2 = g.tx; o.z2 = g.tz;
  if (dashing) { shove(r, o, ox, oz); if (T - o.dashT < OFF.dashN && thick(r, r.grid[1 - o.team], o, o.fx, o.fz, true) >= OFF.stuck[0]) { o.dashT = T - OFF.dashN; o.vx *= OFF.stuck[1]; o.vz *= OFF.stuck[1]; } }      // 빽빽한 적에게 부딪치면 돌진도 거기서 멎는다
}
// 달리는 장수 앞의 병사들이 옆으로 비켜선다. 우리 병사는 얼른, 적은 버티고 서서 거의 비켜 주지 않는다
function elbow(r, o, ux, uz, man) {
  const { x, z, n } = r, g = r.ground;
  for (let t = 0; t < 2; t++) {
    const own = t === o.team; if (!own && !man) continue; const L = own ? 5.8 : 3.2, w = 2.6, { start, item } = r.grid[t], c0 = colOf(o.x - L), c1 = colOf(o.x + L), k = own ? .26 : OFF.elbow;
    for (let gz = rowOf(o.z - L), g1 = rowOf(o.z + L); gz <= g1; gz++) for (let p = start[gz * GW + c0], q = start[gz * GW + c1 + 1]; p < q; p++) {
      const j = item[p]; if (j >= n) continue; const dx = x[j] - o.x, dz = z[j] - o.z, a = dx * ux + dz * uz; if (a < -.5 || a > L) continue; const l = dx * -uz + dz * ux; if (l > w || l < -w) continue;
      const s = l > .1 || (l > -.1 && (j & 1)) ? 1 : -1, q1 = k * (1.15 - Math.abs(l) / w); g.fix(r.nx[j] - uz * s * q1, r.nz[j] + ux * s * q1, x[j], z[j], .6); r.nx[j] = g.tx; r.nz[j] = g.tz;
    }
  }
}

// ── 싸움 ──
const alive = (r, o, a) => { if (!a) return false; if (a.o === undefined) return r.hp[a.i] > 0 && r.team[a.i] !== o.team; const q = r.off[1 - o.team][a.o]; return !!q && !q.out && r.tick >= q.hideT; };
function fight(r, o, still, fled) {
  const T = r.tick, { n } = r, e = 1 - o.team, man = !!o.cmd, v = Math.hypot(o.vx, o.vz), a = man ? o.aimAt : null; let foe = null, fd = K.duelR;
  for (const q of r.offs) if (q.team === e && !q.out && !q.absent && T >= q.hideT) { const d = Math.hypot(q.x - o.x, q.z - o.z) - (a && a.o === q.k ? 1 : 0); if (d < fd) { fd = d; foe = q; } }
  if (o.looseT >= T && (still || fled || r.over || (man && o.cmd.t === 'move'))) { o.looseT = -1; o.cd = Math.min(o.cd, T); if (o.st === 'attack') o.st = 'idle'; }             // 시위를 놓기 전에 움직이면 쏘지 않는다
  const bow = o.bow && o.looseT >= T, close = o.near && (!o.bow || clash(r, o)), cut = (close || (foe && (!o.bow || fd < OFF.near + 1))) && !(o.bow && o.atkK === 'cut' && (!man || alive(r, o, a)));   // 활 든 장수는 붙어서도 칼만 휘두르지 않고 한 번씩 번갈아 쏜다
  // 바라보는 쪽
  let hx = o.vx, hz = o.vz; if (o.warn) { turn(o, o.cast_.dx, o.cast_.dz, 8); o.cutT = -1; if (!man) o.aimAt = null; return; } const fast = v > 4.3 && (man || fled || foe?.flight >= 0);
  if (bow || (a && o.bow && !fast && !cut)) { const q = bow ? o.shotO : a.o !== undefined ? r.off[e][a.o] : null, j = bow ? o.shotI : a.o !== undefined ? -1 : a.i; if (q) { hx = q.x - o.x; hz = q.z - o.z; } else if (j >= 0) { hx = r.x[j] - o.x; hz = r.z[j] - o.z; } }
  else if (foe && !fast) { hx = foe.x - o.x; hz = foe.z - o.z; } else if (a && a.i !== undefined && !fast) { hx = r.x[a.i] - o.x; hz = r.z[a.i] - o.z; }
  else if (v < 2.3) { if (o.near) { hx = o._sx; hz = o._sz; } else { hx = o.fx + o.dir * .05; hz = o.fz * .95; } }
  turn(o, hx, hz, man ? 16 : 8);
  if (still || r.over || fled) { if (still) o.cutT = -1; if (!man) o.aimAt = null; return; }
  if (T >= o.cd && o.cutT < T && o.looseT < T) {
    if (cut) { o.cutT = T + OFF.cut; o.cd = T + Math.round((foe ? K.duelCd : K.offCd) * 30 / o.own.quick * (man || foe || o.pals < 4 ? 1 : OFF.calmS) * (.85 + .3 * rand(r.seed, T, n + o.idx, 41))); o.atkK = 'cut'; o.atkN++; o.st = 'attack'; o.stT = T; }
    else if (o.bow && !(man && o.cmd.t === 'move') && v < (man && !(a?.o !== undefined && r.off[e][a.o].flight >= 0) ? 9 : 16)) {
      const b = man ? a : quarry(r, o); if (b && alive(r, o, b)) { const q = b.o !== undefined ? r.off[e][b.o] : null, d = q ? Math.hypot(q.x - o.x, q.z - o.z) : Math.hypot(r.x[b.i] - o.x, r.z[b.i] - o.z); if (d <= o.range * (q?.flight >= 0 ? FL.bow : 1) + 1) draw(r, o, q, q ? -1 : b.i); }
    }
  }
  if (!man) { if (foe && !(o.looseT >= T)) { o.aimOf.o = foe.k; o.aimAt = o.aimOf; } else if (!(o.looseT >= T)) o.aimAt = null; }
  if (o.cutT === T) swing(r, o, foe, v > 4.3 && (man || foe?.flight >= 0)); else if (o.looseT === T) release(r, o);
}
// 스스로 쏘는 활의 빠르기와 세기에 곱하는 수. 활을 빨리 쏘는 무장기를 쓰는 동안에는 제 솜씨를 다 내고, 사람이 몰면 레벨만큼(hone) 제 솜씨에 가까워진다
const grown = (o, L) => L[0] + (1 - L[0]) * clamp(((o.lv ?? 10) - 1) / (L[1] - 1), 0, 1);                   // 1레벨에 L[0], L[1]레벨부터 1
const handOf = (o, L) => { const b = L[kindOf(o)]; return o.own.quick > 1.2 ? 1 : o.driven || o.hand ? b + (1 - b) * grown(o, OFF.hone) : b; };
const kindOf = o => (o.troop === 'bow' ? 2 : o.habit === 'charge' || o.habit === 'hunt' ? 1 : 0);
// 활 든 장수의 코앞에 적병이 있나
function clash(r, o) {
  const R = OFF.near, { start, item } = r.grid[1 - o.team], c0 = colOf(o.x - R), c1 = colOf(o.x + R);
  for (let gz = rowOf(o.z - R), g1 = rowOf(o.z + R); gz <= g1; gz++) for (let p = start[gz * GW + c0], q = start[gz * GW + c1 + 1]; p < q; p++) { const j = item[p]; if (j < r.n && (r.x[j] - o.x) ** 2 + (r.z[j] - o.z) ** 2 < R * R) return true; } return false;
}

// 제 병사들의 맨 앞줄보다 얼마나 앞서 있나(m)
function aheadOf(r, o) { let f = -1e9; for (const S of r.squads[o.team]) if (S.k === o.k && S.n > 0) f = Math.max(f, S.ax * o.dir); return f < -1e8 ? 0 : Math.max(0, o.x * o.dir - f); }

// 한 판에 한 번씩 하는 말: 크게 다쳤을 때(체력이 빠르게 줄면 쓰러지기 몇 초 전에 미리), 원한이 있는 적장과 마주쳤을 때, 사람이 모는 장수가 병사들을 두고 너무 앞서 나갔을 때
function talk(r, o) {
  if (o.ahead <= K.far || r.tick - o.dashT < OFF.dashN || r.tick < o.riding || r.off[1 - o.team].some(q => !q.out && q.flight >= 0)) o.farT = -1; else if (o.farT < 0) o.farT = r.tick;      // 달아나는 적장이 있으면 앞서 나가는 것이 옳다
  if (!(o.said & 4) && o.farT >= 0 && r.tick - o.farT >= K.farT * 30) { o.said |= 4; r.ev.push({ t: 'say', team: o.team, o: o.k, key: 'ahead', text: '혼자 너무 앞서 나왔구나. 병사들과 함께 가야겠다!' }); }
  if (!(o.said & 1) && (o.hp < o.hpMax * .3 || (o.hp < o.hpMax * .8 && o.hp < o.bleed * K.warn))) { o.said |= 1; r.ev.push({ t: 'say', team: o.team, o: o.k, key: 'hurt' }); }
  if (!(o.said & 2) && o.target) { const q = r.offs.find(q => q.team !== o.team && !q.out && q.id === o.target); if (q && Math.hypot(q.x - o.x, q.z - o.z) < 27) { o.said |= 2; r.ev.push({ t: 'say', team: o.team, o: o.k, key: 'grudge' }); } }
}

function turn(o, hx, hz, rate) {
  const m = Math.hypot(hx, hz); if (m < .05) return; hx /= m; hz /= m;
  const tr = rate * TICK, cr = o.fx * hz - o.fz * hx, dc = o.fx * hx + o.fz * hz, c = Math.cos(tr), s = Math.sin(tr);
  if (dc >= c) { o.fx = hx; o.fz = hz; } else { const sg = cr >= 0 ? s : -s, a = o.fx * c - o.fz * sg; o.fz = o.fx * sg + o.fz * c; o.fx = a; }
  o.face = Math.atan2(-o.fz, o.fx);
}

// 병사 한 사람이 장수의 칼이나 화살에 맞았다. 이 한 대로 쓰러졌으면 true
function smite(r, o, j, d, why = 2) { const was = r.hp[j] - r.dmgA[j] > 0; r.hurt(j, d, why, o.idx); return was && r.hp[j] - r.dmgA[j] <= 0; }
// 한 칼에 제대로 맞는 사람의 수: 1레벨에는 하나둘이고, 레벨이 오를수록 무력만큼 여럿이 된다
export const mowOf = o => 1 + (clamp(OFF.few + (o.str - 60) * OFF.more, 2, 8) - 1) * (OFF.grow[0] + (OFF.grow[1] - OFF.grow[0]) * (clamp(o.lv ?? 10, 1, 30) - 1) / 29);
// 한 칼: 앞쪽 150도의 적을 가까운 사람부터 mowOf만큼 제대로 때리고, 여덟까지는 칼끝으로 스쳐 한 걸음 민다(적장과 겨루는 동안에도 둘레의 적병이 함께 맞는다). 제대로 맞으면 무력이 높을 때는 한 칼에, 낮을 때는 두세 칼에 쓰러지고 셋에 하나는 날아간다. run: 달리며 스치는 칼
function swing(r, o, foe, run) {
  const T = r.tick, { x, z, n } = r, { start, item } = r.grid[1 - o.team], R = OFF.reach, c0 = colOf(o.x - R), c1 = colOf(o.x + R), L = [];
  for (let gz = rowOf(o.z - R), g1 = rowOf(o.z + R); gz <= g1; gz++) for (let p = start[gz * GW + c0], q = start[gz * GW + c1 + 1]; p < q; p++) {
    const j = item[p]; if (j >= n) continue; const dx = x[j] - o.x, dz = z[j] - o.z, d = Math.hypot(dx, dz) + 1e-6; if (d > R || (dx * o.fx + dz * o.fz) / d < OFF.arc) continue; L.push([d, j, dx / d, dz / d]);
  }
  L.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const sneak = foe || L.length ? o.unveil() : 1, cap = Math.floor(mowOf(o) * (foe ? K.duelN : 1) + rand(r.seed, T, n + o.idx, 99)), k = (o.bow ? OFF.blade : 1) * (run ? OFF.graze : 1), pow = OFF.dmg * (OFF.base + (1 - OFF.base) * Math.exp((o.str - 75) * OFF.str)) * o.might * (o.own.mow || 1) * sneak * k, sd = o.atkN & 1 ? 1 : -1;
  let m = 0, kill = 0, top = 0;
  for (const [d, j, dx, dz] of L.slice(0, Math.max(cap, OFF.brush[2]))) {
    if (m >= cap) { m++; const u = rand(r.seed, T, j, 42), q = OFF.brush[1] * (1.2 - .5 * d / R); if (smite(r, o, j, pow * OFF.brush[0] * (.5 + u) * r.sqs[r.sq[j]].def)) kill++; r.kx[j] += dx * q; r.kz[j] += dz * q; continue; }                  // 칼끝에 스친 사람은 한 걸음 밀릴 뿐 하던 칼질을 멈추지 않는다
    m++; r.clashAt(x[j], z[j]); const u = rand(r.seed, T, j, 42), fly = !run && rand(r.seed, T, j, 45) < OFF.fling, ax = dx - o.fz * sd * .35, az = dz + o.fx * sd * .35, c = 1 - .3 * d / R;
    const dead = smite(r, o, j, pow * (.5 + u) * r.sqs[r.sq[j]].def * OFF.prey[o.lot][r.type[j]]), p = (dead ? .9 : .45 + .25 * u + (fly ? .15 : 0)) * (run ? .7 : 1); if (dead) kill++; top = Math.max(top, p);
    if (fly) r.toss(j, ax * (5.8 + 2.6 * u) * c, az * (5.8 + 2.6 * u) * c, 3 + 1.9 * u); else if (dead) r.toss(j, ax * 4.4, az * 4.4, 2 + 1.3 * u); else { r.stag[j] = run ? 5 : 11; r.kx[j] += ax * (run ? 2.4 : 5) * c; r.kz[j] += az * (run ? 2.4 : 5) * c; }
  }
  if (foe) { const d = duel(r, o, foe, (o.bow ? OFF.blade : 1) * (run ? .8 : 1) * sneak); if (d) { m++; top = Math.max(top, d > K.duel * 1.6 ? 1 : .7); } }
  r.ev.push({ t: 'swing', team: o.team, o: o.k, x: o.x, z: o.z, face: o.face, n: m, kill, p: top });
}
// 두 편 모두 병사가 거의 없으면(셋까지) 시간이 갈수록 장수끼리 더 아프게 벤다
const last = r => (r.bareT ? 1 + (r.tick - r.bareT) * TICK * K.last : 1);
// 적장과 겨룬다. 준 피해를 돌려준다(막혔으면 0)
function duel(r, o, foe, k) {
  const T = r.tick, { n } = r;
  // 예닐곱 합을 겨루면 말을 돌려 떨어졌다가 다시 만난다
  if (foe.flight < 0 && ++o.duelN > 5 + 5 * rand(r.seed, o.atkN, o.idx, 88)) o.partN = foe.partN = true;
  // 열 합을 겨루면 무력이 10 높은 쪽이 열에 일곱은 이긴다. 이따금 크게 베여서 뒤집히기도 한다
  const df = o.str - foe.str, big = rand(r.seed, T, n + o.idx, 85) < .13 ? 2.7 : 1; if (rand(r.seed, T, n + o.idx, 43) >= (foe.flight >= 0 ? FL.hit : .55) + df * .002) return 0;
  const d = foe.harm(capped(foe, K.duel * k * big * last(r) * (1 + df * K.duelStr) * (.6 + .8 * rand(r.seed, T, n + o.idx, 44)) * o.might * foe.bf.def * (foe.flight >= 0 ? foe.backK : 1)), 1, big > 1 ? 1 : .55, foe.x - o.x, foe.z - o.z, o); if (!d) return 0; lurch(r, foe);
  r.ev.push({ t: 'duel', x: (o.x + foe.x) / 2, z: (o.z + foe.z) / 2, team: o.team, o: o.k, foe: foe.k, dmg: d }); if (big > 1) { foe.stunN = Math.max(foe.stunN, T + 9); o.cheerN++; foe.cheerN--; } return d;
}

// 장수가 크게 한 칼 먹이면 가까운 병사들이 기운을 얻고, 맞은 쪽 병사들은 움츠러든다
function cheer(r, o) {
  for (const S of r.squads[o.team]) if (S.n > 0 && Math.hypot(S.cx - o.x, S.cz - o.z) <= 22) S.morale = clamp(S.morale + (o.cheerN > 0 ? 3 : -4), K.morLow, 100);
}

// ── 활 ──
// 스스로 고르는 상대: 이따금 적장, 보통은 뒤에 사람이 겹쳐 선 병사
const QO = { o: 0 }, QI = { i: 0 };
function quarry(r, o) {
  const T = r.tick, e = 1 - o.team, R = o.range; let foe = null, fd = R;
  for (const q of r.offs) if (q.team === e && !q.out && !q.absent && T >= q.hideT) { const d = Math.hypot(q.x - o.x, q.z - o.z) / (q.flight >= 0 ? FL.bow : 1); if (d < fd) { fd = d; foe = q; } }
  if (foe) { const keen = o.habit === 'charge' || o.habit === 'hunt', want = foe.flight >= 0 || foe.hp < foe.hpMax * .3 ? 1 : o.target === foe.id ? .8 : fd < 14 ? .75 : keen ? .5 : .3; if (rand(r.seed, T, o.idx, 90) < want) { QO.o = foe.k; return QO; } }
  const G = r.grid[e], pow = OFF.bowDmg * grown(o, OFF.young) * (1 + (o.str - 90) * .014) * o.might * (o.own.mow || 1) * handOf(o, OFF.soft) * .9; let best = -1, bs = -1e9;                    // pow: 뒤엉키지 않은 병사가 한 대에 다치는 만큼
  for (let q = 0; q < 22 && G.m; q++) {
    const j = G.ids[Math.floor(rand(r.seed, T, q + o.idx * 40, 91) * G.m)]; if (j >= r.n || r.hp[j] <= 0) continue; const dx = r.x[j] - o.x, dz = r.z[j] - o.z, d = Math.hypot(dx, dz) + 1e-6; if (d > R) continue;
    const mix = mixed(r, o, j), s = behind(r, o, r.x[j], r.z[j], dx / d, dz / d) * 6 - d * .35 - (r.sqs[r.sq[j]].exit ? 9 : 0) - (mix ? 5 : 0) + (r.hp[j] <= pow * (mix ? OFF.mix : 1) * r.sqs[r.sq[j]].def ? OFF.finish : 0); if (s > bs) { bs = s; best = j; }
  }
  if (best < 0) return foe ? (QO.o = foe.k, QO) : null; QI.i = best; return QI;
}
// 화살이 (x, z)에 꽂혀 (dx, dz) 쪽으로 꿰뚫을 때 맞을 적의 수(셋까지)
function behind(r, o, x, z, dx, dz) {
  const { start, item } = r.grid[1 - o.team], L = OFF.bowL, X = x + dx * L / 2, Z = z + dz * L / 2, R = L / 2 + 1, c0 = colOf(X - R), c1 = colOf(X + R); let m = 0;
  for (let gz = rowOf(Z - R), g1 = rowOf(Z + R); gz <= g1; gz++) for (let p = start[gz * GW + c0], q = start[gz * GW + c1 + 1]; p < q; p++) { const j = item[p]; if (j >= r.n) continue; const ax = r.x[j] - x, az = r.z[j] - z, a = ax * dx + az * dz; if (a > -1 && a < L && Math.abs(ax * -dz + az * dx) < OFF.bowW) m++; } return Math.min(3, m);
}
const LONG = { long: 1 };                         // 노익장으로 쏜 화살이라는 표시(그림이 금빛 꼬리를 단다)
function draw(r, o, q, i) {
  const T = r.tick; o.shotO = q; o.shotI = i; o.looseT = T + OFF.draw; o.cd = T + Math.round(30 * OFF.bowCd / o.own.quick * handOf(o, OFF.easy) * (.94 + .12 * rand(r.seed, T, r.n + o.idx, 41))); o.atkK = 'shot'; o.atkN++; o.st = 'attack'; o.stT = T; o.mvg = false;
  if (!o.cmd) { if (q) { o.aimOf.o = q.k; o.aimAt = o.aimOf; } else { o.aimMan.i = i; o.aimAt = o.aimMan; } }
}
// 시위를 놓는다. 달리는 상대는 조금 앞을 겨누지만 딱 맞지는 않아서, 옆으로 달리거나 돌진하면 빗나갈 수 있다
function release(r, o) {
  const T = r.tick, q = o.shotO, i = o.shotI; if (q ? q.out || T < q.hideT : !(r.hp[i] > 0) || r.team[i] === o.team) { o.cd = T + 6; return; }
  const x = q ? q.x : r.x[i], z = q ? q.z : r.z[i], t = Math.min(OFF.bowT, Math.max(.1, Math.hypot(x - o.x, z - o.z) / OFF.bowV)), k = t * (.6 + .6 * rand(r.seed, T, r.n + o.idx, 92)), vm = OFF.run; let vx = q ? q.vx : r.vx[i], vz = q ? q.vz : r.vz[i]; const vv = Math.hypot(vx, vz); if (vv > vm) { vx *= vm / vv; vz *= vm / vv; }
  const tx = x + vx * k, tz = z + vz * k, dx = tx - o.x, dz = tz - o.z, d = Math.hypot(dx, dz) + 1e-6, t1 = T + Math.max(3, Math.round(t * 30));
  (r.shafts ||= []).push({ o, x: o.x, z: o.z, tx, tz, dx: dx / d, dz: dz / d, t1, k: o.unveil() }); r.ev.push({ t: 'shot', team: o.team, o: o.k, x: o.x, z: o.z, tx, tz, t0: T, t1, ...(o.own.bore ? LONG : null) });
}
// 우리 병사와 뒤엉켜 싸우는 적인가
function mixed(r, o, j) {
  const X = r.x[j], Z = r.z[j], { start, item } = r.grid[o.team]; let m = 0;
  for (let gz = rowOf(Z - 3), g1 = rowOf(Z + 3), c0 = colOf(X - 3), c1 = colOf(X + 3); gz <= g1; gz++) for (let p = start[gz * GW + c0], q = start[gz * GW + c1 + 1]; p < q; p++) { const i = item[p]; if (i < r.n && (r.x[i] - X) ** 2 + (r.z[i] - Z) ** 2 < 9 && ++m > 1) return true; } return false;
}
function fly(r) { const T = r.tick; let k = 0; for (const a of r.shafts) if (a.t1 <= T) land(r, a); else r.shafts[k++] = a; r.shafts.length = k; }
// 화살이 꽂힌다: 겨눈 자리에서 쏜 쪽으로 늘어선 적을 가까운 차례로 셋까지 꿰뚫는다
function land(r, a) {
  const T = r.tick, { o, tx, tz, dx, dz } = a, e = 1 - o.team, { start, item } = r.grid[e], bore = o.own.bore || 0, L = OFF.bowL * (1 + bore * OFF.bore[1]), X = tx + dx * L * .4, Z = tz + dz * L * .4, R = L * .62 + 1.7, c0 = colOf(X - R), c1 = colOf(X + R), H = [];
  for (let gz = rowOf(Z - R), g1 = rowOf(Z + R); gz <= g1; gz++) for (let p = start[gz * GW + c0], q = start[gz * GW + c1 + 1]; p < q; p++) {
    const j = item[p], big = j >= r.n, ax = r.x[j] - tx, az = r.z[j] - tz, s = ax * dx + az * dz, l = Math.abs(ax * -dz + az * dx); if (s < -2 || s > L || l > (big ? RO + .6 : OFF.bowW)) continue; if (big && r.offs[j - r.n].out) continue; H.push([s, j]);
  }
  H.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  // 제 병사들 뒤에 선 적장은 병사가 몸으로 막아 준다. 홀로 나선 적장은 그대로 맞는다
  for (let q = 0; q < H.length; q++) {
    const f = H[q][1] >= r.n ? r.offs[H[q][1] - r.n] : null; if (!f) continue; let g = 0, by = -1, bd = 1e9;
    for (let gz = rowOf(f.z - 4.6), g1 = rowOf(f.z + 4.6); gz <= g1; gz++) for (let p = start[gz * GW + colOf(f.x - 4.6)], p1 = start[gz * GW + colOf(f.x + 4.6) + 1]; p < p1; p++) { const j = item[p]; if (j >= r.n) continue; const ax = r.x[j] - f.x, az = r.z[j] - f.z, s = -(ax * dx + az * dz), l = Math.abs(ax * -dz + az * dx); if (s < .3 || s > 4.6 || l > 2.6) continue; g++; if (s + l < bd) { bd = s + l; by = j; } }
    if (g && rand(r.seed, T, H[q][1], 95) < g / (g + OFF.guard)) { if (H.some(h => h[1] === by)) H.splice(q--, 1); else H[q][1] = by; }
  }
  let m = 0, kill = 0, top = 0; const thin = clamp(1 - (Math.hypot(tx - a.x, tz - a.z) - OFF.full * (o.own.reach || 1)) * OFF.fade, .4, 1), pow = OFF.bowDmg * grown(o, OFF.young) * (1 + (o.str - 90) * .014) * o.might * (o.own.mow || 1) * a.k * thin * handOf(o, OFF.soft) * (r.ground.kind === 'forest' ? .8 : 1);
  for (const [, j] of H.slice(0, bore ? bore + OFF.bore[0] : 3)) {
    const w = bore ? 1 : OFF.pierce[m]; m++; const u = rand(r.seed, T, j, 93);
    if (j >= r.n) { const q = r.offs[j - r.n], df = o.str - q.str, big = u < .13 ? 2 : 1, d = OFF.bowDuel * last(r) * w * thin * big * handOf(o, OFF.soft) * (1 + df * K.duelStr) * (.6 + .8 * rand(r.seed, T, j, 94)) * o.might * a.k * q.bf.def * (q.flight >= 0 ? q.backK * FL.bowK / thin : 1); lurch(r, q); q.harm(capped(q, d), 1, big > 1 ? .9 : .5, dx, dz, o); if (big > 1) q.stunN = Math.max(q.stunN, T + 7); top = Math.max(top, big > 1 ? 1 : .7); continue; }
    const E = r.sqs[r.sq[j]], look = -(dx * r.fx[j] + dz * r.fz[j]), bl = (look > .2 && r.type[j] === TYPE.SWORD ? .7 : 1) * (mixed(r, o, j) ? OFF.mix : 1), dead = smite(r, o, j, pow * w * bl * E.def * (.75 + .5 * u), 6); E.fear += .15; top = Math.max(top, dead ? .9 : .5 + .3 * w);
    if (dead) { kill++; r.toss(j, dx * 7 * w, dz * 7 * w, 1.8 + 1.3 * u); } else { r.stag[j] = 13; r.kx[j] += dx * 4.4; r.kz[j] += dz * 4.4; }
  }
  r.ev.push({ t: 'shothit', team: o.team, o: o.k, x: tx, z: tz, n: m, kill, p: top, ...(bore ? LONG : null) });
}

// ── 돌진 ──
export function dashTo(r, o, dx, dz) {
  const T = r.tick; if (o.out || T < o.dashCd || o.castT >= 0 || T < o.stun || T < o.riding || T < o.rootT) return false;
  const m = Math.hypot(dx, dz); if (m < .05) { dx = o.fx; dz = o.fz; } else { dx /= m; dz /= m; } const sp = OFF.dash * Math.min(1.15, o.speedK) * (r.ground.wet(o.x, o.z) ? .6 : 1);
  o.dashT = T; o.dashCd = T + OFF.dashCd; o.dvx = dx * sp; o.dvz = dz * sp; o.vx = o.dvx; o.vz = o.dvz; o.fx = dx; o.fz = dz; o.face = Math.atan2(-o.fz, o.fx); o.st = 'dash'; o.stT = T; o.shoved = new Set(); o.wall = 0; o.cutT = o.looseT = -1;
  r.ev.push({ t: 'dash', team: o.team, o: o.k }); return true;
}
// 돌진: 둘레의 병사를 옆으로 밀쳐 길을 낸다. 많이 죽이지는 않는다
function shove(r, o, ox, oz) {
  const { x, z, n } = r, T = r.tick, m = Math.hypot(o.dvx, o.dvz), ex = o.dvx / m, ez = o.dvz / m;
  for (let t = 0; t < 2; t++) {
    const { start, item } = r.grid[t], R = 3.6, c0 = colOf(ox - R), c1 = colOf(ox + R);
    for (let gz = rowOf(oz - R), g1 = rowOf(oz + R); gz <= g1; gz++) for (let p = start[gz * GW + c0], q = start[gz * GW + c1 + 1]; p < q; p++) {
      const j = item[p]; if (j >= n || o.shoved.has(j)) continue; const dx = x[j] - ox, dz = z[j] - oz, a = dx * ex + dz * ez; if (a < -.7 || a > 3.6) continue; const l = dx * -ez + dz * ex; if (Math.abs(l) > 3) continue;
      o.shoved.add(j); const s = l >= 0 ? 1 : -1, k = 7.8 - Math.abs(l) * .9, foe = t !== o.team, u = rand(r.seed, T, j, 45);
      if (foe && r.sqs[r.sq[j]].mod === 'gather') o.wall++;
      if (foe) { r.hurt(j, 16 + 26 * u, 5, o.idx); r.toss(j, -ez * s * k + ex * 2.7, ex * s * k + ez * 2.7, u < .42 ? 3.4 + 2.1 * u : 0); r.stag[j] = 26; r.sqs[r.sq[j]].fear += .4; }
      else { r.toss(j, -ez * s * 5, ex * s * 5, 0); r.stag[j] = 6; }
    }
  }
  if (o.wall >= Math.min(K.wallMen, 2 + r.n * .01)) { o.dashT = T - 99; o.vx *= .25; o.vz *= .25; return; }                                  // 모여 선 병사들은 돌진을 몸으로 막아 세운다
  const foe = r.offs.find(q => q.team !== o.team && !q.out && Math.hypot(q.x - o.x, q.z - o.z) < 3.9);
  if (foe) { const run = foe.flight >= 0, d = capped(foe, K.duel * 1.6 * o.might * o.unveil() * (run ? foe.backK : 1)); foe.harm(d, 1, .9, ex, ez, o); foe.stunN = Math.max(foe.stunN, T + (run ? 6 : 10)); lurch(r, foe); o.dashT = T - 99; const q = run ? OFF.run / OFF.dash : .2; o.vx *= q; o.vz *= q; r.ev.push({ t: 'duel', x: foe.x, z: foe.z, team: o.team, o: o.k, foe: foe.k, dmg: d }); }
}
