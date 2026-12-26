// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 걸어 다니는 사람의 몸과 발. 규칙(src/battle)은 자리와 보는 쪽만 정하고, 여기서는 그 자리를 제 발로 디뎌 따라가는 사람을 그린다. 머리와 가슴이 먼저 돌고 발이 따라 딛는다.
//   규칙의 사람은 서로 떠밀려 이리저리 미끄러지지만 그린 사람은 디딘 발이 땅에 붙어 있다. 그래서 그린 자리는 규칙의 자리에서 조금(가운데 .1m, 백에 아흔아홉 .7m 안) 떨어져 있을 수 있고, 그 틈은 몇 걸음에 따라잡는다. 찌르는 동안에는 두 발을 땅에 묶어 둔다
//   const F = new FootTurn(사람 수, { size: 몸이 커진 배수 = 세계에서의 키 / 모형의 키(1.72) })
//   F.watch(r, dt)                          한 프레임에 한 번, 병사를 그리기 전에. 규칙의 판 r을 읽기만 하고, 병사마다 가장 가까운 적까지의 거리(F.foe[i], m. 앞에 우리 편이 서 있으면 그만큼 멀게 친다)와 그 적이 있는 쪽을 조금씩 나누어 센다. 승패가 났는지도 여기서 안다: 이긴 사람은 .3~.9초 뒤에 창을 세운다. 부르지 않으면(-1) 요즘 달리거나 싸운 사람이 창을 겨눈다(동작 보는 화면)
//   F.reset(i, yaw)                         새로 나타난 사람(판이 바뀔 때마다). 부르지 않아도 첫 step에서 aim을 그대로 받는다
//   const o = F.step(i, aim, vx, vz, clip, dt, mul)   한 프레임에 한 번. aim 보려는 쪽(yaw), vx vz 땅에서의 빠르기(m/s, 부드럽게 하지 않은 값이 좋다), clip 지금 하는 동작의 이름('spear:' 없이), dt 초(0이면 그대로 돌려준다), mul 이 사람만의 키 배수(기본 1)
//   o = { yaw, twist, lean, pitch, clip, t, k, up, a, ta, b, tb, m, ox, oz }    늘 같은 물건을 다시 채워 돌려준다(값을 바로 옮겨 적을 것)
//     ox oz  받은 자리에서 얼마나 비켜 그릴까(세계 m). 몸도 그림자도 깃발도 이만큼 옮겨 그려야 발이 미끄러지지 않는다
//     yaw    아랫몸(발)이 보는 쪽. 몸 전체를 이 각으로 놓는다. 적이 가까우면(15.5m) 걷는 동안에도 적을 보고 옆걸음과 뒷걸음으로 옮기며, 한쪽으로 반 초쯤 빨리 갈 때만 그쪽으로 돌아선다
//     twist  윗몸이 거기서 더 돌아간 각(라디안, +는 왼쪽). 뼈마다의 무게를 곱해 더한다(머리 1, 가슴 .75 …)
//     lean   옆으로 기운 각(+면 오른쪽), pitch 앞뒤로 기운 각(+면 앞). 발바닥(원점)을 축으로 몸 전체를 기울인다
//     clip   함께 섞을 발걸음의 이름 또는 null, t 그 동작의 시각(초), k 섞는 정도(0~1). 이름 앞에 'spear:'를 붙이면 동작 파일의 이름이다
//            turnL turnR(창을 겨눈 채 도는 두 걸음) turnLi turnRi(창을 세운 채)
//            step stepL stepR sideL sideR backL backR back(창을 겨눈 채 여덟 쪽으로 옮겨 딛는 걸음) stride(겨눈 채 빨리 걷기)
//            stepi stepLi stepRi sideLi sideRi backLi backRi backi(창을 세운 채 여덟 쪽) ready(싸우는 가운데 잠깐 멈춘 사람이 창을 겨누고 선 자세)
//            lower raise(제자리에서 창을 내려 겨누는 두 걸음, 세우는 두 걸음)
//            창은 병사마다 제 무기로 읽는다: 칼방패(sword:)는 '세움'이 방패를 옆에 들고 칼을 늘어뜨린 것, '겨눔'이 방패를 앞에 대고 칼을 치켜든 것이다. 활은 archer:와 cross:. 없는 이름은 spear:의 것을 쓴다(index.js)
//            원래 동작의 자세 A와 이 동작의 자세 B를 뼈마다 섞는다: 회전은 nlerp, 자리는 lerp(A, B, k)
//     up     윗몸(허리 위의 뼈)에 k를 얼마나 쓰는가(0~1). 보통 1(온몸)이고, 치면서 움직이거나 도는 동안과 창을 내리고 세우는 동안에는 0(엉덩이와 다리만 옮겨 딛고 윗몸은 치던 것을 잇는다)
//     a ta   원래 동작으로 그릴 것의 이름과 시각(초). ta가 -1이면 규칙이 센 시각(tA)을 그대로 쓴다. b tb는 섞여 사라지는 앞 동작, m은 그 앞 동작이 남은 몫(1에서 0으로)
//            달리는 사람의 발은 나아간 거리로 놀리고, 걷는 사람은 거꾸로 발이 몸을 옮긴다. 그래서 어떤 빠르기에서도 미끄러지지 않고, 걷다가 달리거나 달리다가 걸을 때 두 동작의 발이 맞는다
//            적이 가까운 사람은 창을 겨눈 동작(ready stride run)으로, 먼 사람은 세운 동작(idle walk runi)으로 그린다. 그래서 싸우는 앞줄만 창이 눕고 뒤의 줄은 창대가 나란히 선다
//   F.lv[i]              지금 창을 겨누는가(1) 세우는가(0).   F.adopt(새 번호, 옛 번호) 번호가 바뀐 사람이 하던 자세를 이어받는다
//   vary(이름, seed)   같은 동작의 다른 버전 하나를 고른다('attack1' → 'attack1c'). seed는 사람마다 다른 0~1. 던져짐, 떨어짐, 일어남은 늘 짝이 맞는다
// 셈은 모두 배열로 하고 부를 때마다 새 물건을 만들지 않는다. node로 시험할 수 있다(tools/foot-turntest.mjs).
import { colOf, rowOf, GW, GH, CELL } from '../../battle/grid.js';
import { ST, TYPE } from '../../battle/const.js';
const PI = Math.PI, TAU = PI * 2, Q = PI / 2, DEG = PI / 180, { sin, cos, atan2, sqrt, abs, min, max, floor, ceil, exp } = Math;
const wrap = a => { a %= TAU; return a > PI ? a - TAU : a < -PI ? a + TAU : a; }, cl = (v, a, b) => v < a ? a : v > b ? b : v;
export const BODY = 1.26;                                     // 세계에서 몸이 커지는 배수(body/index.js의 SIZE.foot). 동작의 보폭을 이 크기에 맞춰 굽는다. 바꾸면 moves-foot.mjs를 다시 돌린다
// 옮겨 딛는 걸음: [한 바퀴의 길이(초), 그때의 땅 속도(m/s, BODY배로 커진 몸), 가는 쪽(도, +는 왼쪽)]. moves-foot.mjs가 이 값으로 걸음을 만든다. 이름 끝의 i는 창을 세운 채
export const TURN_DUR = .5, STEP_DUR = 22 / 30, LOW = .4, HIGH = .8, GAIT = { step: [STEP_DUR, 2, 0], stepL: [STEP_DUR, 1.8, 45], sideL: [STEP_DUR, 1.4, 90], backL: [STEP_DUR, 1.4, 135], back: [STEP_DUR, 1.5, 180], backR: [STEP_DUR, 1.4, 225], sideR: [STEP_DUR, 1.4, 270], stepR: [STEP_DUR, 1.8, 315], stepLi: [STEP_DUR, 1.9, 45], sideLi: [STEP_DUR, 1.6, 90], backLi: [STEP_DUR, 1.5, 135], backi: [STEP_DUR, 1.6, 180], backRi: [STEP_DUR, 1.5, 225], sideRi: [STEP_DUR, 1.6, 270], stepRi: [STEP_DUR, 1.9, 315], stepi: [STEP_DUR, 2.1, 0] };
// 달리기: [한 바퀴의 길이(초), 그때의 땅 속도(m/s), 한 발이 땅에 있는 몫]. 걸음이 길어야(한 바퀴 3.7m) 몸을 던지듯 달린다. 전투의 달리기는 거의 7m/s라 1초에 네 걸음이 된다
export const LOPE = { run: [.6, 6.1, 5 / 18], flee: [.54, 6, 5 / 16] };
// 섞을 동작들의 표. 5~12는 겨눈 채 여덟 쪽(앞에서 왼쪽으로 45도씩), 13~20은 세운 채 여덟 쪽, 23~26은 원래 동작으로만 쓰는 걷기와 달리기. PER 모형 자리에서 한 바퀴에 나아가는 거리(m), OFF 오른발이 바로 아래를 디디고 왼발이 떠서 지나는 때(바퀴), FAM 1 겨눈 걸음 2 세운 걸음 3 서 있기
const M0 = .2045, NAME = [null, 'turnL', 'turnR', 'turnLi', 'turnRi', 'step', 'stepL', 'sideL', 'backL', 'back', 'backR', 'sideR', 'stepR', 'stepi', 'stepLi', 'sideLi', 'backLi', 'backi', 'backRi', 'sideRi', 'stepRi', 'ready', 'stride', 'walk', 'run', 'flee', 'runi', 'lower', 'raise'], TURN = 1, TURNI = 3, STEP = 5, UP = 13, HELD = 21, LONG = 22, PACE = 23, LOWER = 27, RAISE = 28;
const G = { ...GAIT, walk: [.94, 2.13, 0, .7857], stride: [.94, 2.13, 0, .7857], ...Object.fromEntries([['run', 'run'], ['flee', 'flee'], ['runi', 'run']].map(([n, q]) => [n, [LOPE[q][0], LOPE[q][1], 0, .5 + LOPE[q][2] / 2]])), ready: [3, 1, 0], lower: [LOW, 1, 0], raise: [HIGH, 1, 0] }, col = f => NAME.map(n => n ? f(G[n] || [TURN_DUR, 1, 0], n) : 0), PER = col((g, n) => GAIT[n] || g[3] ? g[0] * g[1] / BODY : 0), DUR = col(g => g[0]), FAST = col(g => g[1]), OFF = col((g, n) => g[3] ?? (GAIT[n] ? M0 : 0)), FAM = NAME.map((n, x) => x >= STEP && x < UP || x === LONG ? 1 : x >= UP && x < HELD ? 2 : x === HELD ? 3 : 0);
const E = 45 * DEG, HOLD = 40 * DEG, TOP = 8, ACC = 72, LAND = 7 / 15;      // HOLD까지는 허리만 돌린다. 도는 빠르기 rad/s와 그 붙는 정도. LAND: 첫 발이 땅에 닿는 위상(moves-foot.mjs의 turnClip과 같다)
// 동작의 갈래: 1 달린다, 2 걷거나 달린다(제 걸음이 있다), 4 창을 세우고 섰다, 8 발이 땅에 묶이지 않았다, 16 치는 중, 32 움찔, 64 싸우는 중이라는 표시. 그 위에 걸음의 번호(<<8)와 동작의 번호(<<16)
const KIND = new Map(Object.entries({ idle: 4, walk: 2 | PACE << 8, stride: 2 | LONG << 8, run: 3 | PACE + 1 << 8, flee: 3 | PACE + 2 << 8, cheer: 4, thrown: 72, down: 72, rise: 72, die1: 8, die2: 8, die3: 8, attack1: 80, attack2: 80, shoot: 80, hit: 96, ready: 64, brace: 64, runi: 3 | PACE + 3 << 8 }).map(([k, v], n) => [k, v | n + 1 << 16])), CLIPS = [null, ...KIND.keys()], ID = n => CLIPS.indexOf(n), READY = ID('ready'), IDLE = ID('idle'), WALK = ID('walk'), STRIDE = ID('stride'), RUN = ID('run'), RUNI = ID('runi'), FLEE = ID('flee'), CHEER = ID('cheer'), THROWN = ID('thrown'), BRACE = ID('brace'), SHOOT = ID('shoot'), GAIT_OF = CLIPS.map(n => n ? KIND.get(n) >> 8 & 255 : 0);
// 창: LV 0 세웠다, 1 겨누었다, 2 늘어뜨렸다(달아날 때). PAIR[걸음의 갈래][창]: 갈래 1 서기, 2 걷기, 3 달리기는 창을 세운 것과 겨눈 것이 짝이다. FM 그 동작의 갈래(0은 짝이 없다). KD 그 동작을 그리는 동안의 갈래
const LV = CLIPS.map((n, c) => c === IDLE || c === WALK || c === RUNI || c === CHEER ? 0 : c === FLEE ? 2 : 1), PAIR = [null, [IDLE, READY], [WALK, STRIDE], [RUNI, RUN]], FM = CLIPS.map((n, c) => max(0, PAIR.findIndex(q => q?.includes(c)))), KD = CLIPS.map((n, c) => c === STRIDE ? 64 : n ? KIND.get(n) & 127 : 0);
// 적이 IN(m)보다 가까우면 창을 겨누고, 거기서 OUT만큼 더 멀어진 채 SLOW초가 지나면 세운다. 달리는 사람은 RUSH만큼 먼저 겨눈다. 버티거나 쏘던 사람은 자리를 고쳐 서고 곧 다시 버티거나 쏘므로 STAY초 더 겨누고 있는다. 겨누는 데 .35초, 세우는 데 .9초
// 앞에 선 사람만 겨누어야 줄이 또렷하므로, 적과 나 사이에 우리 편이 서 있으면 BACK만큼 더 멀다고 치고 달릴 때 먼저 겨누는 거리도 CALM만큼 줄인다. EASE는 앞에 사람이 있고 없고가 한 번 셀 때마다 스미는 정도
//   30초 전투에서 한 사람이 창을 바꾼 횟수는 가운데 1, 열에 아홉 1, 가장 5. IN을 줄이거나 BACK을 늘리면 눕힌 창은 1%쯤 더 줄지만 세웠다 눕혔다 하는 사람이 두 배가 된다(재는 법: tools/foot-war.mjs 30 7 40 0 1)
export const NEAR = { IN: 5.5, RUSH: 6.5, OUT: 3.5, SLOW: 1, STAY: 3, BACK: 2.5, EASE: .3, CALM: .5 }; const FAR = 99;
const blend = (a, b) => b === THROWN || KD[b] & 32 ? .05 : KD[b] & 16 ? LV[a] ? .07 : .12 : KD[b] & 8 ? .14 : LV[a] === LV[b] ? FM[a] && FM[b] ? KD[a] & 1 ? .24 : .2 : .14 : LV[b] === 1 ? .35 : LV[b] ? LV[a] ? .14 : .3 : b === CHEER ? .35 : .9;
// 두 발의 가운데 자리가 걷기의 것보다 앞에 있는 만큼(모형 m): 오른발 HR, 왼발 HL. 겨눈 자세는 발을 앞뒤로 벌리고 선다. C로 시작하는 것은 원래 동작의 것. CS는 걸음이 가는 쪽의 앞뒤 몫
const HOME = [[0, 0], [-.31, .4], [-.275, .3], [-.055, .08]], hx = NAME.map((n, x) => !n || x >= LONG && x < LOWER ? 0 : x >= STEP && x < UP ? 2 : x === HELD || x === LOWER || x === 1 || x === 2 ? 1 : 3), hc = CLIPS.map((n, c) => !n || GAIT_OF[c] ? 0 : KIND.get(n) & 4 ? 3 : 1), SD = NAME.map((n, x) => hx[x] === 2 ? abs(sin(GAIT[n][2] * DEG)) : 0), HR = hx.map((h, x) => HOME[h][0] - .03 * SD[x]), HL = hx.map((h, x) => HOME[h][1] + .06 * SD[x]), CR = hc.map(h => HOME[h][0]), CL = hc.map(h => HOME[h][1]), CS = NAME.map(n => GAIT[n] ? cos(GAIT[n][2] * DEG) : 1), SN = NAME.map(n => GAIT[n] ? -sin(GAIT[n][2] * DEG) : 0);
// 그린 자리가 규칙의 자리에서 떨어져도 되는 거리 LEASH(m). 찌르기 시작해서 PLANT초, 맞고서 FLINCH초 동안은 발을 땅에 묶어 두고 그사이 벌어진 만큼은 그 뒤의 걸음으로 따라잡는다. 찌를 때 앞발은 lunge만큼 나가 있다(모형 m, moves-foot.mjs의 atk)
// 적이 EYE.IN보다 가까우면 걷는 동안에도 적을 보고, EYE.OUT보다 멀어지면 그만둔다. TURN은 그때 몸을 돌리는 빠르기의 끝(rad/s)
const LEASH = .55, PLANT = .34, FLINCH = .24, EYE = { IN: 15.5, OUT: 18, TURN: 5 }, own = i => { const h = i * .6180339; return h - floor(h); }, lunge = t => .44 * (t < .1 ? 0 : t < .233 ? (t - .1) / .133 : t < .52 ? 1 : t < .8 ? (.8 - t) / .28 : 0);

// 섞는 걸음(x)을 윗몸에 얼마나 쓰는가: 창을 움직이는 동안과 칠 때는 0, 창을 세운 채 돌 때도 0, 선 사람이 옮겨 딛을 때는 1(창을 들고 딛는다), 창을 겨눈 채 옮겨 딛을 때는 조금
const upper = (x, want, kind, flip, age, cur) => flip || x >= LOWER ? 0 : kind & 16 ? age < .75 ? 0 : 1 : x === 3 || x === 4 ? 0 : FAM[x || want] === 2 && !(kind & 1) ? cur === IDLE || cur === WALK ? 1 : 0 : age > .15 && cur === READY && FAM[x] === 1 && want !== LONG ? .35 : 1;

export class FootTurn {
  constructor(n, { size = BODY } = {}) {
    const F = () => new Float32Array(n), B = () => new Int8Array(n); this.n = n; this.size = size; this.dt = -1; this.e3 = this.e5 = this.e6 = this.e8 = this.e12 = this.e20 = this.e22 = this.e45 = 0; this.out = { yaw: 0, twist: 0, lean: 0, pitch: 0, clip: null, t: 0, k: 0, up: 1, a: null, ta: -1, b: null, tb: -1, m: 0, ox: 0, oz: 0 };
    this.yaw = F(); this.w = F(); this.tw = F(); this.lean = F(); this.pit = F(); this.aim = F(); this.sx = F(); this.sz = F(); this.on = B();      // 몸의 쪽과 도는 빠르기, 허리, 기울기, 앞 프레임의 aim과 속도
    this.dir = B(); this.half = B(); this.foot = F(); this.ph = F(); this.held = F();                                                              // 돌기: 도는 쪽, 몇째 걸음인가, 디딘 발이 보는 쪽, 위상, 어긋난 채 선 시간
    this.ext = B(); this.k = F(); this.go = B(); this.heat = F(); this.id = B(); this.age = F(); this.up = F();                                   // 섞는 동작과 정도, 옮겨 딛는 중인가, 요즘 싸웠는가(초), 지금 동작과 그 동작을 한 시간, 윗몸에 쓰는 몫
    this.g = F(); this.sx1 = F(); this.sz1 = F(); this.hr = F(); this.hl = F(); this.mix = F(); this.len = F(); this.base = B(); this.cur = B(); this.prv = B(); this.clk = F();   // 걸음의 위상과 앞 프레임의 발 자리, 지금 한 바퀴에 나아가는 벡터(몸 자리), 앞 동작이 남은 정도와 다 섞는 데 걸리는 시간, 원래 동작의 걸음 번호, 그릴 동작 a와 b의 번호, 서 있는 동작의 시각
    this.foe = F().fill(-1); this.rear = F(); this.lv = B(); this.wt = F(); this.lag = F(); this.seen = 0; this.round = null; this.over = 0;      // 가장 가까운 적까지의 거리(모르면 -1), 앞에 우리 편이 서 있는 정도, 창을 겨누는가, 바꾸려고 기다린 시간, 이 사람이 늦게 내리는 만큼, 어디까지 세었나, 승패가 났는가
    this.ex = F(); this.ez = F(); this.lx = F(); this.lz = F(); this.qx = F(); this.qz = F(); this.pass = B(); this.atk = F(); this.tail = B();    // 규칙의 자리 - 그린 자리, 다듬은 규칙의 빠르기(.12초), 한쪽으로 이어서 간 빠르기(.33초), 방금 두 발이 모였는가, 찌르기 시작한 지 흐른 초, 규칙은 쏘기를 마쳤지만 놓은 팔을 거두는 중인가
    this.fx = F(); this.fz = F(); this.eye = B(); this.hu = B();                                                                                  // 가장 가까운 적이 있는 쪽(천천히 바뀐다), 적을 보고 있는가, 가는 쪽으로 돌아섰는가
  }
  reset(i, yaw) { this.yaw[i] = this.aim[i] = this.foot[i] = yaw; for (const a of [this.w, this.tw, this.lean, this.pit, this.sx, this.sz, this.dir, this.half, this.ph, this.held, this.ext, this.k, this.go, this.heat, this.id, this.age, this.g, this.sx1, this.sz1, this.hr, this.hl, this.mix, this.len, this.base, this.cur, this.prv, this.lv, this.wt, this.ex, this.ez, this.lx, this.lz, this.qx, this.qz, this.pass, this.hu, this.tail]) a[i] = 0; this.clk[i] = i * .37 % 12; this.on[i] = this.up[i] = 1; this.atk[i] = 9; }
  adopt(to, from) { for (const k in this) { const a = this[k]; if (k !== 'foe' && k !== 'rear' && k !== 'eye' && ArrayBuffer.isView(a)) a[to] = a[from]; } }
  // 가장 가까운 적(병사와 장수)까지의 거리와 그쪽. 규칙이 제 셈에 쓰는 칸(r.grid)을 읽기만 한다. 한 사람에게 1초에 다섯 번쯤 차례가 온다
  watch(r, dt) {
    if (!r?.grid) return; if (r !== this.round) { this.round = r; this.foe.fill(FAR); this.rear.fill(0); this.eye.fill(0); this.seen = 0; } this.over = r.over ? 1 : 0; if (!(dt > 0)) return;
    const n = r.n; let i = this.seen; for (let c = min(n, ceil(n * dt * 5)); c > 0; c--) { if (++i >= n) i = 0; if (r.type[i] !== TYPE.CAV && (r.st[i] < ST.FLEE || r.st[i] > ST.GONE)) this.near(r, i); } this.seen = i;
  }
  near(r, i) {
    const X = r.x[i], Z = r.z[i], rx = r.x, rz = r.z, { start, item } = r.grid[1 - r.team[i]], z0 = rowOf(Z), R = EYE.OUT; let b = R * R, foe = -1, c0 = colOf(X - R), c1 = colOf(X + R);
    for (let d = 0; d < 2 || (d - 1) * (d - 1) * CELL * CELL < b; d++) for (let q = d ? -1 : 1; q < 2; q += 2) {      // 제 줄에서 시작해 한 줄씩 벌려 가며, 찾은 만큼 좁힌다
      const row = z0 + d * q; if (row < 0 || row >= GH) continue; const was = b; for (let p = start[row * GW + c0], e = start[row * GW + c1 + 1]; p < e; p++) { const j = item[p], dx = rx[j] - X, dz = rz[j] - Z, l = dx * dx + dz * dz; if (l < b) { b = l; foe = j; } }
      if (b < was) { const l = sqrt(b); c0 = colOf(X - l); c1 = colOf(X + l); }
    }
    let d = foe < 0 ? FAR : sqrt(b); if (foe < 0) this.eye[i] = 0;
    else { const l = max(d, .1), ux = (rx[foe] - X) / l, uz = (rz[foe] - Z) / l, k = this.eye[i] ? .3 : 1, fx = this.fx[i] + (ux - this.fx[i]) * k, fz = this.fz[i] + (uz - this.fz[i]) * k; const t = fx * fx + fz * fz > .1; this.fx[i] = t ? fx : ux * .35; this.fz[i] = t ? fz : uz * .35; if (d < EYE.IN) this.eye[i] = 1; this.rear[i] += ((this.behind(r, i, X, Z, ux, uz, min(5, d - .6)) ? 1 : 0) - this.rear[i]) * NEAR.EASE; d += this.rear[i] * NEAR.BACK; }
    if (r.sqs?.[r.sq[i]]?.hunt === 1) d = min(d, 5);                                       // 달아나는 적은 그 칸에 없다. 뒤쫓는 부대는 창을 겨눈 채 달린다
    this.foe[i] = d; this.lag[i] = .125 + .095 * sin(Z * .35 + X * .1) + .03 * sin(i * 2.4);      // 줄을 따라 물결치듯 0~.25초 어긋나게 내린다
  }
  // 적이 있는 쪽(ux, uz)으로 far m 안에 우리 편이 서 있는가
  behind(r, i, X, Z, ux, uz, far) {
    const { start, item } = r.grid[r.team[i]], ex = X + ux * far, ez = Z + uz * far, c0 = colOf(min(X, ex) - 1), c1 = colOf(max(X, ex) + 1); for (let q = rowOf(min(Z, ez) - 1), e = rowOf(max(Z, ez) + 1); q <= e; q++) for (let p = start[q * GW + c0], e = start[q * GW + c1 + 1]; p < e; p++) { const j = item[p], dx = r.x[j] - X, dz = r.z[j] - Z, l = dx * ux + dz * uz; if (l > .8 && l < far && abs(dx * uz - dz * ux) < 1) return true; } return false;
  }
  put(i) {
    const o = this.out, x = this.ext[i], k = this.k[i]; o.yaw = this.yaw[i]; o.twist = this.tw[i]; o.lean = this.lean[i]; o.pitch = this.pit[i]; o.up = this.up[i]; o.ox = -this.ex[i]; o.oz = -this.ez[i]; const a = this.cur[i], b = this.prv[i]; o.a = CLIPS[a]; o.b = CLIPS[b]; o.ta = this.at(i, a); o.tb = this.at(i, b); const m = this.mix[i]; o.m = m * m * (3 - 2 * m);
    if (x && k > .004) { const f = FAM[x], p = f === 1 || f === 2 ? this.g[i] + OFF[x] : this.ph[i]; o.clip = NAME[x]; o.t = (f ? p - floor(p) : min(1, p)) * DUR[x]; o.k = k; } else { o.clip = null; o.t = 0; o.k = 0; } return o;
  }
  at(i, id) { const b = GAIT_OF[id]; if (!b) return id === SHOOT ? this.tail[i] ? this.atk[i] : -1 : id === READY ? this.clk[i] % 3 : id === IDLE ? this.clk[i] % 4 : -1; const p = this.g[i] + OFF[b]; return (p - floor(p)) * DUR[b]; }

  step(i, aim, vx, vz, clip, dt, mul = 1) {
    if (!this.on[i]) this.reset(i, aim); if (!(dt > 0)) return this.put(i); if (dt > .1) dt = .1;
    if (dt !== this.dt) { const e = r => 1 - exp(-dt * r); this.dt = dt; this.e3 = e(3); this.e5 = e(5); this.e6 = e(6); this.e8 = e(8); this.e12 = e(13); this.e20 = e(20); this.e22 = e(24); this.e45 = e(45); }
    const e22 = this.e22, me = own(i), over = this.over, foe = over ? FAR : this.foe[i], W = this.size * mul, ms = dt / W; let kd = KIND.get(clip) | 0; if ((kd & 127) === 64 && (over || foe > EYE.OUT)) kd = KIND.get('idle');      // 이겼거나 적이 다 떠났으면 버틸 까닭이 없다
    { const was = this.tail[i], still = (kd & 127) === 4 || (kd & 127) === 64; this.tail[i] = 0; if (this.id[i] === SHOOT) { if (still && this.atk[i] < 1) { kd = KIND.get('shoot'); this.tail[i] = 1; } else if (was && kd >> 16 === SHOOT) this.id[i] = 0; } }      // 규칙의 쏘기는 화살이 떠나면 끝난다. 놓은 팔을 거두는 동작까지 1초를 채워 그리고, 그사이 또 쏘면 처음부터 다시 센다
    const rk = kd & 127, id = kd >> 16, x0 = this.ext[i], k0 = this.k[i], yaw0 = this.yaw[i], Sx0 = this.sx1[i], Sz0 = this.sz1[i], c0 = cos(yaw0), s0 = sin(yaw0); let yaw = yaw0, w = this.w[i], x = x0, k = k0, p = this.ph[i], g = this.g[i], dir = this.dir[i], want = 0, calm = 0;
    let cur = this.cur[i], prv = this.prv[i], mix = this.mix[i], lv = this.lv[i], quick = 1; const full = k * this.up[i] > .97; if (this.id[i] !== id) { this.id[i] = id; this.age[i] = 0; if (rk & 16) this.atk[i] = 0; } else this.age[i] += dt; this.atk[i] += dt; if ((this.clk[i] += dt) > 12) this.clk[i] -= 12; const age = this.age[i];
    // ── 어디로 얼마나 빨리 갈까. 규칙의 사람은 이리저리 떠밀리지만 그린 사람은 제 발로 디딘 만큼만 간다: 규칙의 자리에서 e만큼 떨어져 있어도 되고, 그 틈이 벌어지면 몇 걸음 걸어 따라잡는다. l 다듬은 규칙의 빠르기, D 가려는 빠르기, mv 걷는 중인가
    const calm0 = this.eye[i] && !lv && !(rk & 121), r1 = rk & 1 ? this.e20 : calm0 ? this.e5 : this.e8, lx = this.lx[i] += (vx - this.lx[i]) * r1, lz = this.lz[i] += (vz - this.lz[i]) * r1, qx = this.qx[i] += (vx - this.qx[i]) * this.e3, qz = this.qz[i] += (vz - this.qz[i]) * this.e3, sp = sqrt(lx * lx + lz * lz);
    let ex = this.ex[i], ez = this.ez[i], mv = this.go[i], Dx = 0, Dz = 0, lim = LEASH; const far0 = sqrt(ex * ex + ez * ez); ex += vx * dt; ez += vz * dt; const S0 = sqrt(Sx0 * Sx0 + Sz0 * Sz0), gx = S0 > .01 ? (Sx0 * c0 + Sz0 * s0) / S0 : c0, gz = S0 > .01 ? (Sz0 * c0 - Sx0 * s0) / S0 : -s0, off = sqrt(ex * ex + ez * ez);      // gx gz: 지금 걸음이 가는 쪽
    if (rk & 8) { ex -= ex * this.e6; ez -= ez * this.e6; mv = 0; }
    else if (rk & 1) { mv = sp > (mv ? .25 : .42) || off > .3 ? 1 : 0; Dx = lx + ex * 5; Dz = lz + ez * 5; }
    else if (rk & 48 && age < (rk & 16 ? PLANT : FLINCH) && !(mv && (rk & 32 || age > 0 || sp > 1.7) || off > .42 && sp > .8)) { mv = 0; Dx = lx; Dz = lz; lim = rk & 32 ? .42 : .62; }      // 찌르는 동안과 맞은 바로 뒤에는 발을 땅에 묶는다. 빨리 움직이며 찌르거나 끈이 팽팽해진 사람은 디디면서 찌른다
    else {
      const G = (rk & 48 ? 4 : 3.2) + 5 * max(0, off - .3), far = calm0 ? .32 + .16 * me : .24 + .12 * me, slow = calm0 ? 1.05 : .9; Dx = lx + ex * G; Dz = lz + ez * G; let u = sqrt(Dx * Dx + Dz * Dz); if (calm0) lim = .72;
      if (!mv) mv = sp > slow || off > far ? 1 : 0; else if (sp < slow && this.pass[i] && (off < far || u < .9)) { const half = S0 * .5 * W; if (ex * gx + ez * gz + (lx * gx + lz * gz) * half * .9 < half * .5) mv = 0; }      // 두 발이 모이는 순간에만 멈춘다. 다음 한 걸음이 지나치게 될 때다
      if (mv) { if (u < .35) { Dx = gx; Dz = gz; u = 1; } const n = cl(u, 1, max(2.4, sp + 1.2)) / u; Dx *= n; Dz *= n; }
    }
    // ── 볼 쪽. 적이 가까우면 걷는 동안에도 적을 본다. 같은 쪽으로 반 초쯤 빨리 간 사람(hu)만 가는 쪽으로 돌아선다
    const eye = this.eye[i] && !over && !(rk & 121) && id !== CHEER, hu = this.hu[i] = qx * qx + qz * qz > (this.hu[i] ? 2.6 : 5.3) ? 1 : 0; let fa = aim, fr = rk & 8 ? 1e3 : 14;
    if (eye) { if (hu) { fa = atan2(-qz, qx); fr = 7; } else { fa = atan2(-this.fz[i], this.fx[i]); fr = 4.5; } } else if (rk & 32 && !lv) fa = this.aim[i]; const av = cl(wrap(fa - this.aim[i]) / dt, -fr, fr); aim = this.aim[i] = wrap(this.aim[i] + av * dt); let to = aim;
    // ── 창을 겨누는가(lv). 싸우는 동작이면 늘 겨누고, 나머지는 적까지의 거리를 따른다. 멀리서 날아온 화살에 맞은 사람은 창을 세운 채 움찔한다. 이긴 뒤에는 사람마다 .3~.9초 뒤에 세운다
    if (rk & 64 && !(rk & 32 && !lv && foe > NEAR.IN + NEAR.OUT)) { lv = 1; this.wt[i] = id === BRACE || id === SHOOT ? -NEAR.STAY : 0; this.heat[i] = 5; } else if (id === FLEE || id === CHEER) lv = this.wt[i] = this.heat[i] = 0;
    else if (foe < 0) lv = (this.heat[i] = max(rk & 1 ? 1.2 : 0, this.heat[i] - dt)) > 0 ? 1 : 0;
    else { const q = cl(sp * .5 - 1.45, 0, 1) * (1 - NEAR.CALM * this.rear[i]), near = NEAR.IN + NEAR.RUSH * q; if (over && this.wt[i] < 0) this.wt[i] = 0; if (lv ? foe < near + NEAR.OUT + q : foe > near) this.wt[i] = min(this.wt[i], 0); else if ((this.wt[i] += dt) > (cur ? over ? .3 + .6 * me : lv * NEAR.SLOW + this.lag[i] : 0)) { lv ^= 1; this.wt[i] = 0; } }
    this.lv[i] = lv;
    // ── 그릴 동작. 걸음과 창을 한꺼번에 바꾸지 않는다: 달리거나 걷던 사람은 그 걸음 그대로 창부터 내리고, 세울 때와 멈춰 설 때는 걸음부터 바꾼다. 창을 움직이는 동안에는 급한 동작(치기, 움찔, 쓰러짐)만 끼어든다
    // 걷기(WALK)를 밑에 까는 것은 앞으로 이어서 걸을 때뿐이다(long). 짧게 옮길 때는 선 자세에 옮겨 딛는 걸음을 섞는다
    const mo = mv ? atan2(-Dz, Dx) : yaw, rel = wrap(mo - yaw), ad = abs(wrap(mo - aim)), w2 = FM[cur] === 2, long = mv && sp > (w2 ? 1.4 : 1.9) && abs(rel) < (w2 ? 70 : 50) * DEG && ad < 62 * DEG;
    const cf = FM[cur], cs = LV[cur], wf = id === RUN ? 3 : id === WALK || id === IDLE || id === READY ? long ? 2 : 1 : rk & 32 && !lv && cf && !cs ? sp > 2 ? cf : 1 : 0; let nc = id, flip = mix > 0 && cf && FM[prv] && cs !== LV[prv];
    if (!wf) {} else if (!cf) nc = lv && wf < 3 ? READY : PAIR[wf][lv]; else if (cs === lv) nc = lv && wf < 3 ? cf < 3 ? cur : sp > 1.9 ? STRIDE : READY : PAIR[wf][lv];
    else if (cf === 1 && wf === 2) nc = lv ? READY : WALK; else if (cf === wf || lv && cf > 1 && sp > 1.9) nc = PAIR[cf][lv]; else nc = cs && wf === 2 ? STRIDE : PAIR[wf][cs];
    if (nc === cur) {} else if (!cur || nc === WALK && cur === IDLE && k * this.up[i] > .9 && FAM[x] === 2) { cur = nc; mix = 0; } else if (mix > 0 && nc === prv && FM[nc]) { prv = cur; cur = nc; mix = 1 - mix; this.len[i] = blend(prv, cur); }      // 섞던 것을 되돌린다
    else if (mix > .06 && !(rk & 56)) quick = !flip ? 1.6 : cs && sp > 2 ? 1.3 : 2.5; else { if (!(flip && mix > .35)) { prv = cur; mix = 1; } cur = nc; this.len[i] = blend(prv, cur); }
    // 섞는 동작이 온몸을 덮은 순간에 밑의 동작을 바꾸면 보이지 않는다. 옮겨 딛던 사람이 이어서 걸을 때는 밑을 걷기로 바꾼 다음 섞던 걸음을 천천히 걷는다
    if (mix > 0) {} else if (cur === STRIDE && full && FAM[x]) { cur = READY; if (x === HELD) { this.clk[i] = p * 3; x = 0; k = 0; } } else if (cur === READY && x === LONG && full) { cur = STRIDE; x = 0; k = 0; }
    const kind = KD[cur], base = GAIT_OF[cur], per = PER[GAIT_OF[prv]]; flip = mix > 0 && FM[cur] && FM[prv] && LV[cur] !== LV[prv];
    const guard = LV[cur] === 1 || flip && cur === WALK && prv === READY, stand = flip && (FM[cur] === 1 || FM[prv] === 1);      // stand: 서 있는 자세가 낀 동안에는 섞는 걸음이 다리를 모두 맡는다
    const go = this.go[i] = mv && !(kind & 8) ? 1 : 0;
    // ── 발이 볼 쪽(to)과 섞을 걸음(want)
    if (go) {
      let j = x >= STEP && x < HELD ? x - STEP & 7 : -1;
      if (kind & 1) { if (ad < 65 * DEG && sp > 1.2 || cur === FLEE && abs(rel) > Q) to = mo; }                                                               // 달리는 사람은 가는 쪽을 본다. 거꾸로 돌아서는 중이면 보려는 쪽으로 돈다
      else if (guard && !(kind & 16) && sp > (x === LONG || cur === STRIDE ? vx * lx + vz * lz < sp * (sp - .38) ? .4 : 1.9 : 2.3) && ad < 50 * DEG && !(mix > 0 && FAM[x] === 1 && x !== LONG && base !== LONG)) { to = mo; want = LONG; if (cur === READY && FAM[x] === 1 && x !== LONG && !(mix > 0)) { prv = cur; cur = STRIDE; mix = 1; this.len[i] = .2; } }
      else if (long && (cur === WALK || !guard)) { to = mo; if (cur !== WALK) want = UP; }
      else { if (j < 0 || abs(wrap(rel - j * E)) > 33 * DEG) j = floor(rel / E + 8.5) & 7; want = (guard ? STEP : UP) + j; to = aim + cl(wrap(mo - aim - j * E), -28 * DEG, 28 * DEG); calm = 3; }      // 볼 쪽을 본 채 여덟 쪽 가운데 가까운 쪽으로 딛고, 남는 각만큼만 천천히(calm) 몸을 튼다
    } else if (cur === STRIDE) want = HELD; else if (flip && mix > .9 && !dir && (!x || k < .1) && FM[cur] === 1 && FM[prv] === 1) { x = cur === READY ? LOWER : RAISE; p = 0; }      // 서서 창을 내리고 세울 때는 발도 두 걸음 옮겨 딛는다
    const e = wrap(to - yaw), ae = abs(e);
    // ── 발을 옮겨 딛으며 돈다. 달리다가 크게 돌아설 때도 짧게 디디며 돈다
    if (!dir) { const h = this.held[i] = !go && ae > 18 * DEG ? this.held[i] + dt : 0; if ((!want || FAM[want] === 3) && !(kind & 8) && (x < STEP || x === HELD || k < .2) && (ae > (go ? 72 * DEG : kind & 16 ? 52 * DEG : kind & 32 ? 85 * DEG : HOLD) || h > 1.3 && !(kind & 48))) { dir = (ae > 2.4 && abs(av) > 1 ? av : e) > 0 ? 1 : -1; this.held[i] = this.half[i] = 0; this.foot[i] = yaw; p = 0; const n = (guard || cur === FLEE || !(kind & 6) ? TURN : TURNI) + (dir < 0 ? 1 : 0); if (x !== n && x !== HELD) k = 0; x = n; } }
    else if (want && FAM[want] !== 3 || kind & 8) dir = 0;
    { const u1 = upper(x, want, kind, flip, age, cur), du = u1 - this.up[i]; this.up[i] = k < .02 ? u1 : this.up[i] + cl(du, -dt / .07, dt / .14); }
    if (dir) {
      // 디딘 발은 땅에 붙어 있어야 하므로 위상 p를 몸이 돌아간 각에서 셈한다. 첫 반은 뒤에 남은 발(foot = 그 발이 보는 쪽)이, 둘째 반은 먼저 옮긴 발(foot = 그 발이 디딘 쪽)이 땅에 있다. k는 한 바퀴(두 걸음)에 도는 각 / 90도
      let rem = wrap(to - yaw) * dir; if (rem < -2.4) rem += TAU; const top = go ? 10.5 : eye ? EYE.TURN : TOP, acc = go ? 130 : eye ? 45 : ACC, half = this.half[i], th = wrap(yaw - this.foot[i]) * dir; let left;
      if (!half) { const all = th + rem + max(0, av * dir) * .05, n = max(1, ceil((th + rem) / Q - .13)), kg = cl(all / (Q * n), .16, go ? .9 : 1); if (n < 2 || kg > k) k += (kg - k) * (base ? e22 : this.e45); left = all < th * .8 ? -th : max(rem, Q * k - th); }      // 돌던 중에 보려는 쪽이 되돌아가면 왔던 길로 되디딘다
      else left = max(rem, -th);
      const v = left < 0 ? -min(top, sqrt(-2 * acc * left) + .15) : min(top, sqrt(2 * acc * left) + .15), A = acc * 1.25 * dt; w += cl(v * dir - w, -A, A); let dy = w * dt * dir;
      if (!half) {
        if (left < 0 && th + dy <= .004) { dy = -th; w = 0; dir = 0; p = 0; }
        else { const a = max(0, th + dy); let q = a / (Q * max(k, .02)); if (q < p && left >= 0) { q = p; k = a / (Q * max(p, .001)); } p = q; if (p >= LAND) { p = min(.6, LAND + (p - LAND) * .5); k = a / (Q * p); this.half[i] = 1; this.foot[i] = wrap(yaw + dir * (dy + Q * k * (1 - p))); } }
      } else {
        const l = -th - dy; if (l > .006) p = 1 - l / (Q * max(k, .02)); else { p = 1; rem -= dy; if (rem > 24 * DEG || av * dir > 1.5 && rem > 6 * DEG) { p = 0; k = min(k, (rem + av * dir * .05) / Q); this.half[i] = 0; this.foot[i] = wrap(yaw + dir * dy); } else { dy = -th; w = 0; dir = 0; } }
      }
      yaw = wrap(yaw + dy * dir);
    } else if (go) { const q = cl(sp * .5 - .75, 0, 1), top = calm ? min(eye ? EYE.TURN : 9, 2.4 + 14 * max(0, ae - .7)) : 8 + 6 * q, A = (95 + 165 * q) * dt; w += cl(cl(e * (calm ? calm : guard && want ? 10 + 20 * q : 17 + 19 * q), -top, top) - w, -A, A); let dy = w * dt; if (dy * e > 0 && abs(dy) > ae) { dy = e; w = e / dt; } yaw = wrap(yaw + dy); }
    else w = 0;
    // ── 걸음. 원래 동작(걷기, 달리기)과 섞는 걸음이 위상 g를 나누어 쓴다. g가 0이면 오른발이 바로 아래를 디디고 왼발이 떠서 지나며, .5면 그 반대다
    this.base[i] = base; mix = mix > 0 ? max(0, mix - dt * quick / this.len[i]) : 0; const m = mix * mix * (3 - 2 * mix), PB = PER[base] * (1 - m) + per * m, c = cos(yaw), s = sin(yaw), u = go ? sqrt(Dx * Dx + Dz * Dz) : 0;      // m: 앞 동작이 남은 몫. PB: 원래 동작이 한 바퀴에 나아가는 거리
    const out = cur === SHOOT || prv === SHOOT && !(KD[cur] & 16) ? 0 : lunge(this.atk[i]), bl = (CL[cur] + (KD[cur] & 16 ? out : 0)) * (1 - m) + (CL[prv] + (KD[prv] & 16 ? out : 0)) * m, br = CR[cur] * (1 - m) + CR[prv] * m, seen = ((base ? 1 - m : 0) + (per ? m : 0)) * (1 - k) + (FAM[x] === 1 || FAM[x] === 2 ? k : 0), rev = go && S0 > .1 && Dx * gx + Dz * gz < u * .4; let next = 0, kt = k;      // bl br: 원래 동작에서 두 발의 가운데 자리(찌를 때는 앞발이 out만큼 나가 있다). seen: 걸음이 눈에 보이는 몫. 보이는 동안에는 위상을 건너뛰지 않는다
    if (seen < .06 && base && (!FAM[x] || FAM[x] === 3)) g = kind & 1 || !guard ? (i & 1) * .5 : .5;
    if (want === LONG && cur === STRIDE) want = 0;
    if (!dir) {
      const f = FAM[x], fw = FAM[want], z = g - floor(g * 2 + .5) * .5; let same = f === fw && (x === LONG) === (want === LONG); if (want && x !== want) {
        if (!x || k < .16 || !f && fw === 3) { if (f || !x || fw !== 3) k *= .5; if (fw === 3) p = 0; else if (seen < .16) { const j = want - STEP & 7; g = want === LONG ? 0 : bl > .55 ? j < 2 || j > 6 ? .25 : .9 : want === UP ? (i & 1) * .5 : j < 4 ? 0 : .5; } x = want; this.up[i] = upper(x, want, kind, flip, age, cur); same = true; }      // 가는 쪽의 발이 먼저 나간다. 찌르고 난 사람은 내디딘 앞발을 딛고 뒷발을 끌어오거나, 앞발을 거두어들인다
        else if (same && f !== 3) { if (abs(z) < .006) x = want; else next = want; }                                            // 쪽을 바꾸는 것은 두 발이 제자리를 지나는 바로 그 장에만: 그때는 모든 걸음의 자세가 같다. 빨리 걷기(LONG)는 발 자리가 달라 서서히 섞는다
      }
      if (x >= LOWER && !want) { p = min(1, p + dt / DUR[x]); if (p < 1) k += (1 - k) * this.e45; else { k -= k * e22; if (k < .01) { k = 0; x = 0; } } }
      else if (want && same) {                                                                                  // 느리면 보폭을 줄이고(k) 발 놀리는 빠르기는 그대로 둔다
        // whole: 원래 동작의 다리가 비치면 안 되는 때는 끝까지 섞는다. 나머지는 빠르기를 따라 보폭을 바꾸는데, 처음에만 빨리 따라간다
        const whole = x === HELD || kind & 18 || stand || cur === STRIDE || want === LONG; kt = whole ? 1 : rev ? .3 : cl(u / FAST[x], .4, 1); const fade = per && !base && mix > 0, k1 = k; if (whole || !fade) k += (kt - k) * (whole ? kind & 16 ? this.e12 : e22 : k < .6 * kt ? e22 : rev ? this.e12 : this.e3); if (fade) k = max(k, kt * (1 - m)); k = min(k, k1 + 8 * dt);      // 걷거나 달리던 다리가 사라지는 만큼 바로 옮겨 딛는 다리가 나온다(그 사이로 선 다리가 비치지 않는다)
      } else if (!(!f && kind & 16 && age < .85)) {                                                                  // 치며 돈 사람은 다 칠 때까지 돌고 난 다리로 버틴다(내디딘 앞발의 자세로 돌아가면 디딘 발이 땅을 쓴다)
        k -= k * (f === 2 && cur === WALK ? this.e8 : f === 1 && cur === STRIDE && mix > 0 || f === 3 ? this.e12 : f && !guard || f === 1 && !go ? this.e12 * .8 : f === 2 && kind & 1 ? this.e12 * .5 : e22); if (k < .01) { k = 0; x = 0; } }
      if (FAM[x] === 3) { p += dt / DUR[x]; p -= floor(p); }
    }
    // 디딘 발은 제 가운데 자리에서 z·(Sx, Sz)만큼 밀려나 있다. (Sx, Sz)는 지금 한 바퀴에 나아가는 벡터(몸 자리: 앞, 오른쪽)
    //   달리는 사람은 몸이 가는 대로 발을 놀린다. 걷는 사람은 거꾸로 발이 몸을 옮긴다: 위상을 나아가게 한 다음, 디딘 발이 땅의 그 자리에 그대로 있도록 몸(U)을 옮긴다. 그래서 방향을 틀거나 보폭이 바뀌어도 발이 밀리지 않는다
    //   가는 쪽이 크게 틀어졌으면(rev) 보폭을 줄이며 마저 디뎌 두 발이 모인 뒤에 새 쪽으로 바꾼다
    const step = FAM[x] === 1 || FAM[x] === 2, Pk = step ? PER[x] * k : 0, Sx = PB * (1 - k) + Pk * CS[x], Sz = Pk * SN[x], S = sqrt(Sx * Sx + Sz * Sz), rf = br * (1 - k) + HR[x] * k, lf = bl * (1 - k) + HL[x] * k, S1 = max(S, .16, PB * .5, step ? PER[x] * kt * .8 : 0), n2 = floor(g * 2 + .5), z = g - n2 * .5, left = n2 & 1; let Ux = 0, Uz = 0, dz = 0, pass = 0;
    const fly = kind & 1 || KD[prv] & 1 && m > .3 && abs(z) > .15;
    if (fly) {
      Ux = Dx * dt; Uz = Dz * dt; if (!go) { Ux *= m; Uz *= m; } const h = left ? lf : rf, nn = 1 / max(1e-6, S * S1), adv = sqrt(Ux * Ux + Uz * Uz) / W / S1, fit = S > .001 ? (((h - (left ? this.hl[i] : this.hr[i])) * min(1, seen) - z * (Sx - Sx0)) * Sx - z * (Sz - Sz0) * Sz) * nn : 0; dz = cl(adv + fit, 0, adv + 2.2 * dt); if (k < .5 && abs(z) > .15) dz = max(dz, dt / DUR[base || GAIT_OF[prv]] * .7); g += dz;      // 달리다 느려져 두 발이 다 떠 있을 때는 거리와 상관없이 발을 마저 디딘다
    } else if (S > .001 || k0 > .02) {
      if (S > .001) { const v = go ? (Dx * (Sx * c + Sz * s) + Dz * (Sz * c - Sx * s)) / S : 0; dz = cl(v * ms / S1, 0, 2.6 * dt); if (go && (next || rev)) dz = max(dz, (off > .35 ? 1.7 : 1.2) * dt); if (z < -1e-4 && z + dz >= 0) { pass = 1; if (next) { dz = -z; x = next; } } }
      const z1 = z + dz, h = left ? bl : br, H = left ? HL : HR, sd = left ? -.15 : .15, a0 = h * (1 - k0) + H[x0] * k0 - z * Sx0, b0 = sd - z * Sz0, a1 = h * (1 - k) + H[x] * k - z1 * Sx, b1 = sd - z1 * Sz, C = dir ? c : c0, N = dir ? s : s0; g += dz;
      Ux = (a0 * C + b0 * N - a1 * c - b1 * s) * W; Uz = (b0 * C - a0 * N - b1 * c + a1 * s) * W; const q = sqrt(Ux * Ux + Uz * Uz), hi = max(3, u + 1.6) * dt; if (q > hi) { Ux *= hi / q; Uz *= hi / q; }
    }
    g -= floor(g); ex -= Ux; ez -= Uz; { const l = sqrt(ex * ex + ez * ez); if (rk & 8) {} else if (l > (lim = max(lim, min(.65, far0)))) { const q = 1 - lim / l; Ux += ex * q; Uz += ez * q; ex -= ex * q; ez -= ez * q; } }      // 끈이 팽팽해지면 끌려간다. 발이 밀리는 것은 이때뿐이다
    this.ex[i] = ex; this.ez[i] = ez; this.pass[i] = pass; this.sx1[i] = Sx; this.sz1[i] = Sz; this.hr[i] = rf; this.hl[i] = lf; this.cur[i] = cur; this.prv[i] = prv; this.mix[i] = mix;
    this.dir[i] = dir; this.w[i] = w; this.yaw[i] = yaw; this.ext[i] = x; this.k[i] = k; this.ph[i] = p; this.g[i] = g;
    // 허리: 발이 못 따라간 만큼 윗몸이 먼저 돈다
    this.tw[i] += (cl(wrap(aim - yaw), -50 * DEG, 50 * DEG) - this.tw[i]) * e22;
    // 기울기: 굽을 때는 안쪽으로, 빨라질 때는 앞으로, 멈출 때는 뒤로
    const nx = this.sx[i] + (Ux / dt - this.sx[i]) * e22, nz = this.sz[i] + (Uz / dt - this.sz[i]) * e22, ax = (nx - this.sx[i]) / dt, az = (nz - this.sz[i]) / dt, e12 = this.e12, ln = cl(-(nx * c - nz * s) * w * .012, -.24, .24), pt = rk & 56 ? 0 : cl((ax * c - az * s) * .012, -.2, .17) + (dir ? .05 * min(1, abs(w) / 6) : 0); this.sx[i] = nx; this.sz[i] = nz; this.lean[i] += (ln - this.lean[i]) * e12; this.pit[i] += (pt - this.pit[i]) * e12;
    return this.put(i);
  }
}

// 이름 뒤에 b c d가 붙은 같은 길이의 다른 버전들. 여러 번 적힌 것은 그만큼 자주 고른다
const V = { idle: ['', '', 'b', 'c', 'd'], ready: ['', '', 'b', 'c'], brace: ['', 'b'], walk: ['', '', '', 'b', 'c'], run: ['', '', 'b', 'c'], runi: ['', '', 'b', 'c', 'd'], flee: ['', 'b'], attack1: ['', '', 'b', 'c'], attack2: ['', 'b', 'c'], shoot: ['', '', 'b', 'c'], hit: ['', 'b', 'c'], thrown: ['', '', 'b', 'c'], down: ['', '', 'b', 'c'], rise: ['', '', 'b', 'c'], die1: ['', 'b'], die2: ['', 'b'], die3: ['', 'b'], cheer: ['', 'b', 'c'] };
const MIX = { attack1: 7.31, shoot: 7.31, attack2: 11.7, hit: 5.93, ready: 3.77, brace: 3.77, walk: 13.1, runi: 13.1, run: 17.9, flee: 19.3, cheer: 23.9, die1: 29.3, die2: 31.7, die3: 37.1, idle: 41.3 }, VARY = new Map(Object.entries(V).map(([k, l]) => [k, [MIX[k] || 2.39, l.map(x => k + x)]]));
export const vary = (name, seed) => { const v = VARY.get(name); if (!v) return name; const h = seed * v[0] + .137; return v[1][(h - floor(h)) * v[1].length | 0]; };
