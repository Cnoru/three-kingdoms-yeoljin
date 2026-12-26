// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 말 탄 장수의 몸 돌리기. 규칙(src/battle)은 자리와 보는 쪽만 정하고, 여기서는 말이 어떻게 그쪽으로 도는지를 셈한다. 기수의 윗몸과 말의 목이 먼저 돌고 말 몸이 따라 돈다.
//   const T = new RideTurn(장수 수, { size: 몸이 커진 배수 = 세계의 키 / 모형의 키 })
//   T.reset(i, yaw)                               새로 나타난 장수. 부르지 않아도 첫 step에서 aim을 그대로 받는다
//   const o = T.step(i, aim, vx, vz, clip, dt, tA, wait)    한 프레임에 한 번. wait 큰 무장기를 벼르는 중이면 참: tA가 멎어 있는 동안 왼손잡이 판과 말의 시각도 거기 멎는다. aim 규칙이 보라는 쪽(yaw), vx vz 땅에서의 빠르기(m/s), clip 지금 하는 동작('off:' 없이), dt 초(0이면 그대로 돌려준다), tA 그 동작의 시각(없어도 된다. 있으면 같은 동작이 다시 시작된 것을 안다)
//   T.clips = rigs.man.clips                      사람의 동작 표(갈래마다 어떤 동작이 있는지 본다). 만든 뒤 한 번
//   T.kind(i, 'one')                              그 장수의 무기 갈래: off 긴 자루, one 칼과 검과 철편, two 쌍, obow 활, fan 부채. step 앞에서 프레임마다 불러도 되고 reset 뒤에도 남는다
//   T.name(i, 'attack1')                          그 갈래의 온 이름('one:attack1'). 갈래에 없으면 'off:attack1'.     T.fresh() 동작 파일을 더 읽어 왔을 때 부른다(없다고 적어 둔 것을 지운다)
//   o = { yaw, twist, bend, lean, pitch, clip, man, t, k, hk, hand }     늘 같은 물건을 다시 채워 돌려준다(값을 바로 옮겨 적을 것)
//     yaw   말 몸이 보는 쪽      twist 기수의 윗몸이 거기서 더 돌아간 각(+ 왼쪽)      bend 말 목이 돌아간 각(+ 왼쪽)      lean 옆 기울기(+ 오른쪽)      pitch 앞 기울기(+ 앞)
//     clip  함께 섞을 동작의 이름 또는 null. 말은 'off:'를 붙여 찾고, 사람은 man(갈래까지 붙은 온 이름)을 쓴다. 사람과 말 가운데 한쪽에만 있는 이름도 있으니 없으면 건너뛴다
//             돌기  turnL turnR(제자리에서 90도) veerL veerR(45도) wheelL wheelR(달리다 뒤로 180도) back(뒷걸음)
//             걸음  sideL sideR(카메라 쪽이나 반대쪽으로 달릴 때 몸통을 비껴 놓고 달리기) paceL paceR(비껴 걷기) lope lopeL lopeR(구보: 병사들과 함께 나아가는 3~7m/s)
//             치는 동작의 이름(말에게만: 가면서 칠 때도 말이 함께 몸을 던진다)
//             왼손잡이  이름 끝에 M. 말의 왼쪽이 화면을 볼 때 기수는 무기를 왼손에 쥔다(아래 "왼손잡이 기수")
//     t     그 동작의 시각(초). 돈 각에 맞춰 나아가므로 발굽이 땅에 붙어 있다      k 섞는 정도(0~1). 사람과 말의 온몸을 이만큼 섞는다(회전 nlerp, 자리 lerp)
//     hk    말에게만 섞을 정도. 치는 동안에는 기수가 치던 동작을 지켜야 해서 k는 0이고 hk만 오른다
//     hand  기수가 무기를 쥔 손(0 오른손, 1 왼손)
// 셈은 모두 배열로 하고 부를 때마다 새 물건을 만들지 않는다. node로 시험할 수 있다(tools/ride-turntest.mjs, ride-replay.mjs).
const PI = Math.PI, TAU = PI * 2, DEG = PI / 180, HALF = PI / 2, { sin, cos, atan2, sqrt, abs, min, max, floor, ceil, exp, sign, tanh } = Math;
const wrap = a => { a %= TAU; return a > PI ? a - TAU : a < -PI ? a + TAU : a; }, cl = (v, a, b) => v < a ? a : v > b ? b : v, sm = (a, b, v) => { v = cl((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export const TURN_DUR = .62, WHEEL_DUR = .5, BACK = [.9, 4.4];             // moves-ride.mjs와 같아야 한다: 돌기와 뒤돌기의 길이(초), 뒷걸음 [한 바퀴(초), 그때의 땅 속도(m/s)]
export const CRAB = 42 * DEG, RUN = [.74, 8], WALK = [.9, 4.4], LOPE = [2 / 3, 4.6];            // 비껴 달리고(sideL sideR) 비껴 걷고(paceL paceR) 가면서 칠 때 몸통이 길에서 벗어난 각. ride-horse.mjs의 CRAB과 같아야 한다(셋이 같으므로 치기 시작하고 끝날 때 몸이 흔들리지 않는다), 달리기와 걷기와 구보의 [한 바퀴(초), 그때의 땅 속도(m/s)]
const SWING = { attack1: 10, attack2: 11, attack3: 12, cast: 13, blow1: 14, blow2: 15, blow3: 16, blowx: 17 }, HOT = { attack1: .46, attack2: .46, attack3: .46, cast: .58, blow1: .36, blow2: .36, blow3: .36, blowx: .44 };      // 말도 함께 하는 치는 동작과, 말이 몸을 던지는 동안(초). 지나면 말은 가던 걸음으로 돌아간다
export const SWINGS = Object.keys(SWING);
const NAME = [null, 'turnL', 'turnR', 'wheelL', 'wheelR', 'back', 'veerL', 'veerR', 'sideL', 'sideR', ...SWINGS, 'paceL', 'paceR', 'lope', 'lopeL', 'lopeR'], DUR = [0, TURN_DUR, TURN_DUR, WHEEL_DUR, WHEEL_DUR, BACK[0], TURN_DUR, TURN_DUR, RUN[0], RUN[0], ...SWINGS.map(() => 1), WALK[0], WALK[0], LOPE[0], LOPE[0], LOPE[0]], ARC = [0, HALF, HALF, PI, PI, 0, HALF / 2, HALF / 2], whl = x => x === 3 || x === 4, swing = x => x > 9 && x < 18, crab = x => x === 8 || x === 9 || x > 17, PACE = 18, LP = 20;      // whl 뒤로 도는 동작인가, swing 치는 동작인가, crab 덮어씌우는 걸음인가(비껴 달리기, PACE 비껴 걷기, LP부터는 구보)
const BAND = 64, BAND_SIZE = 1.2;                                          // 이 자리부터는 깃발을 든 기수다: 말이 작아 발이 잦고, 사람에게는 비껴 달리기를 섞지 않는다(깃대를 쥔 손이 흔들린다)
const GAIT = new Set(['idle', 'walk', 'gallop', 'flee', 'cheer']);         // 스스로 가는 중: 규칙이 보는 쪽이 곧 가려는 쪽이다
const LUNGE = new Set(['dash', 'rush', 'leap', 'land']);                   // 규칙이 몸을 크게 옮기는 동안: 말이 곧바로 그쪽을 본다
const STILL = new Set(['fall', 'held', 'slam']);                           // 몸을 가누지 못하는 동안: 돌지 않는다
// 서 있거나 칠 때는 비스듬히 선다. 규칙이 보라는 쪽이 카메라 쪽이거나 그 반대쪽이면 앞모습과 뒷모습만 보여 치는 몸짓이 읽히지 않기 때문이다. 되도록 무기 든 오른쪽 옆구리가 카메라를 보게 한다
//   SIDE 옆모습에서 이만큼까지는 그대로 둔다      RIGHT 상대를 말의 오른쪽 앞에 두고 비켜서는 가장 큰 각(기수가 오른쪽으로 돌아 친다)      LEFT 왼쪽 앞에 둘 때(자루가 말 목을 지나가므로 기수는 돌지 않고 말의 앞을 벤다)      카메라는 늘 +z 쪽에 있다
const SIDE = 28 * DEG, RIGHT = 48 * DEG, LEFT = 34 * DEG;
const side = (aim, was, yaw, turn) => { const s = sin(aim), c = cos(aim), a = atan2(abs(s), abs(c)); if (a <= SIDE) return 0; const r = min(RIGHT, s * c < 0 ? a - SIDE : PI - a - SIDE), l = s * c > 0 ? cl((a - 50 * DEG) * .85, 0, LEFT) : LEFT, f = (o, k) => { const v = cos(aim + o); return abs(v) * (v > 0 ? 1.5 : 1) + (k ? .12 : 0) - turn * abs(wrap(aim + o - yaw)); }; return f(r, was > 0) >= f(-l, was < 0) ? r : -l; };
// 카메라 쪽이나 그 반대쪽으로 갈 때 몸통을 길에서 비껴 놓을 각(0이면 그대로). 길이 옆모습에서 48도를 넘게 벗어나면 비끼고, 38도 안으로 돌아오면 푼다. 엇비슷하면 무기 든 오른쪽이 카메라를 보게 한다
const skew = (m, was, yaw, stay) => { if (atan2(abs(sin(m)), abs(cos(m))) < (was ? 38 : 48) * DEG) return 0; const f = s => { const c = cos(m + s * CRAB); return abs(c) + (c > 0 ? .18 : 0) + (c * cos(yaw) > 0 ? .10 : 0) + (was * s > 0 ? stay : 0) - .06 * abs(wrap(m + s * CRAB - yaw)); }; return f(1) >= f(-1) ? CRAB : -CRAB; };
// ── 맞붙어 싸울 때 ── 말은 카메라에 보일 옆구리 F(+1 오른쪽, -1 왼쪽)를 하나만 기억하고 옆모습에서 TURN 안에만 머문다. 적이 그 안쪽 어디로 옮겨 가든 기수의 허리와 무기가 따라가고, 반대쪽에 머물 때만 말을 돌린다
//   각은 F에서 본 u로 센다: 0 옆모습, - 카메라 쪽(무기 든 쪽이라 허리가 크게 돈다), + 그 반대쪽(말 목이 가로막아 허리가 조금만 돈다)
const uOf = (a, F) => F > 0 ? wrap(a) : -wrap(a - PI), aOf = (u, F) => F > 0 ? wrap(u) : wrap(PI - u), TURN = 38 * DEG, HIT = [24 * DEG, 18 * DEG], BACKED = 22 * DEG, REACH = 48 * DEG, REACHES = { attack1: 34 * DEG, cast: 40 * DEG, blow1: 34 * DEG }, OVER = u => u < 0 ? max(0, -u - 105 * DEG) : max(0, u - 100 * DEG);      // HIT: 칠 때 말이 옆모습에서 벗어나도 되는 각 [카메라 쪽, 반대쪽], REACH: 칠 때 무기가 카메라 쪽으로 향해도 되는 가장 큰 각(더 돌면 무기가 화면에서 점으로 줄어든다. 그림판처럼 옆으로 길게 벤다. 길게 뻗는 것은 더 작게: 말 얼굴을 가리지 않는다), OVER: 옆모습에서 다 틀고 허리를 다 돌려도 모자라는 각
const FREE = 13 * DEG, WAIT = .45;                                         // 이만큼 안쪽이면 목과 허리만 돌리고, 그대로 WAIT초가 지나면 몸도 맞춘다
// ── 왼손잡이 기수 ── 오른쪽 옆구리로 든 무기는 말의 왼쪽이 화면을 볼 때 말에 가린다. 그때 기수는 무기를 왼손으로 바꿔 쥐고 좌우를 뒤집은 동작(이름M)을 한다. 그림판이 왼쪽을 볼 때 그림을 뒤집는 것과 같다
//   게임이 덮어씌울 수 있는 동작은 하나뿐이고 바탕은 오른손잡이라, 왼손인 동안에는 늘 k 1로 덮는다. 그래서 한 동작에서 다른 동작으로 넘어가는 사이는 미리 구워 둔 잇는 동작(아래 표)으로 메운다. tools/ride-left.mjs가 이 표를 읽어 굽는다
//   자세는 두 가지다: S 서거나 걷는 자세, F 달리는 자세(걸음의 0이 가운데 자세)
export const ACTS = { attack1: 1, attack2: 1, attack3: 1, cast: 8 / 30 + .95, blow1: .36, blow2: .36, blow3: .36, blowx: .72, dash: 2 / 3, rush: .75, hit: .5, leap: 1.1, land: .62, lift: .6, held: .9, slam: .8, shoot: .85, cheer: 1.6 };      // 뒤집은 판이 있는 몸짓과 길이(초)
export const POSE = { S: ['S', 0], F: ['F', 0], A: ['attack1', .28], B: ['attack2', .28], D: ['attack3', .30], E: ['attack3', .57], C: ['cast', .32], 1: ['blow1', .28], 2: ['blow2', .28], 3: ['blow3', .28], d: ['dash', .40], h: ['hit', .22], l: ['leap', 1.1], s: ['shoot', .5] };      // 꼬리표: 이 자세에서 다음 몸짓으로 이어진다 [동작, 그 시각]
export const JOIN = { cast: 'SFABDECdhs', attack1: 'SFCdhABDE', attack2: 'SFCdhADEBs', attack3: 'SFCdhABDE', blow1: 'SFd32', blow2: 'SFd13', blow3: 'SFd1', blowx: 'SFd123', hit: 'SFABCDEhd123s', dash: 'SFABCDEhs', rush: 'SFABCDEh', leap: 'SFAC', land: 'Sl', lift: 'SF', held: 'SF', slam: 'SF', shoot: 'SFsB', cheer: 'S' };      // 몸짓마다 이어질 수 있는 앞 자세들(전투를 적어 두고 센 것). s(쏜 뒤)와 shoot<F, shoot<B는 활을 든 갈래(obow)에만 구워 둔다. 갈래에 그 동작이 없으면 S에서 잇는다
export const EXIT = ['blow1', 'blow2', 'blow3', 'dash', 'rush', 'lift', 'held'], JD = .1, XD = 7 / 30, SWAP = .3;      // 끝이 선 자세가 아니라서 돌아가는 동작(이름M>S, 이름M>F)이 따로 있는 것, 잇는 동작과 돌아가는 동작과 바꿔 쥐는 동작의 길이(초)
const TAG = { attack1: [[.12, .65, 'A']], attack2: [[.12, .65, 'B']], attack3: [[.08, .24, 'C'], [.24, .46, 'D'], [.46, .74, 'E']], cast: [[.16, .85, 'C']], blow1: [[.06, 9, '1']], blow2: [[.06, 9, '2']], blow3: [[.06, 9, '3']], blowx: [[.05, .55, 'B']], shoot: [[.2, .7, 's']], dash: [[.06, 9, 'd']], rush: [[.06, 9, 'd']], hit: [[.05, .40, 'h']], leap: [[.3, 9, 'l']] }, tagOf = (n, t) => { for (const [a, b, g] of TAG[n] || []) if (t >= a && t < b) return g; return ''; };
const LEFTY = NAME.map(n => n && n + 'M'), SWX = NAME.map(n => n && n + 'X'), SWY = NAME.map(n => n && n + 'Y'), MS = NAME.map(n => n && n + 'MS'), YS = NAME.map(n => n && n + 'YS'), SINK = [0, 1, 2, 3].map(q => 'sinkM' + q);

// ── 무기의 갈래 ── 이름은 어느 갈래나 같고 앞의 말만 다르다('one:attack1'). 말과 셈은 모두 같다. 갈래에 왼손 묶음(idleM)이 없으면 무기를 바꿔 쥐지 않는다
export const KINDS = ['off', 'one', 'two', 'obow', 'fan'];
// 갈래마다 허리가 도는 한계(도): [무기 든 쪽, 그 반대쪽, 치는 동안 말이 상대를 두어도 되는 각 [반대쪽, 무기 쪽], 치지 않는 동안의 그 각].  긴 자루는 반대쪽으로 돌면 말 목을 지나가므로 거의 돌지 않고, 짧은 칼과 부채는 목 너머로도 벤다. 활은 왼손(M이면 오른손)에 들므로 무기 든 쪽과 반대쪽이 뒤바뀐다
const WAIST = [[82, 5, 15, 50, 25, 60], [82, 24, 26, 54, 34, 60], [60, 60, 44, 46, 50, 50], [35, 70, 58, 28, 60, 30], [82, 24, 26, 54, 34, 60]].map(a => a.map(v => v * DEG));

export class RideTurn {
  constructor(n, { size = 1.72 } = {}) {
    const F = () => new Float32Array(n), I = () => new Int8Array(n), S = () => new Array(n).fill(''); this.n = n; this.size = size;
    this.yaw = F(); this.w = F(); this.tw = F(); this.bd = F(); this.lean = F(); this.pit = F(); this.aim = F(); this.sp = F(); this.top = F(); this.held = F(); this.vx = F(); this.vz = F(); this.sd = F(); this.ct = F(); this.rb = F(); this.gp = F(); this.wp = F(); this.lp = F(); this.lt = F(); this.F = I(); this.fl = F(); this.mel = F(); this.yl = F(); this.gl = F(); this.gc = I(); this.hard = F();      // sd 비스듬히 선 각, rb 비껴 달리는 각, gp wp lp 달리기와 걷기와 구보의 위상, lt 구보할 빠르기가 이어진 초, ct 지금 동작이 시작된 뒤 흐른 초, F 싸우는 동안 카메라에 보일 옆구리, fl 적이 반대쪽에 머문 초, mel 싸움이 아직 이어지는 초, yl 치는 동안 잠근 몸 방향, gl gc 앞 프레임에 보려던 쪽과 그쪽으로 도는 중에 맞았는가, hard 이번 돌기의 가장 빠른 값(라디안/초)
    this.ph = F(); this.k = F(); this.hk = F(); this.ext = I(); this.dir = I(); this.on = I(); this.e0 = F(); this.wt = F(); this.hold = I(); this.last = S();      // ext 섞는 동작, dir 도는 쪽, ph 위상, e0 뒤로 도는 온 각, wt 뒤로 돌기 시작한 뒤 흐른 초, hold 치면서 돌고 난 뒤 말이 선 자세를 지키는 중, last 앞 프레임의 동작
    this.H = I(); this.sw = I(); this.ms = I(); this.cls = I(); this.rk = F(); this.am = S(); this.an = S(); this.jn = S(); this.at = F(); this.xn = S(); this.xt = F(); this.xd = F(); this.fd = I(); this.cw = F(); this.sc = F(); this.it = F(); this.ta = F(); this.ln = S(); this.lu = F();      // 기수의 손. H 무기를 쥔 손(1 왼손), sw 지금 도는 동작에서 바꿔 쥐는 중(1 왼손으로, 2 오른손으로), ms 선 자세에서 시작한 뒤돌기, cls 자세(0 S, 1 F), rk 왼손잡이 판을 덮은 정도, am an jn at 하고 있는 몸짓과 그 이름M과 잇는 동작과 시각, xn xt xd 잇는 동작(바꿔 쥐기, 일어서기, 앉기, 돌아가기)과 시각과 길이, fd 1이면 그 자세 그대로 바탕으로 풀리는 중, cw 다른 자세로 넘어가야 할 때가 이어진 초, sc 바꿔 쥔 뒤 흐른 초, it 가만히의 시각, ta 받은 tA, ln lu 앞 프레임에 덮은 동작과 그 시각
    this.K = I(); this.clips = null; this.fresh();      // K 무기의 갈래(KINDS의 자리)
    this.out = { yaw: 0, twist: 0, bend: 0, lean: 0, pitch: 0, clip: null, man: null, t: 0, k: 0, hk: 0, side: 0, hand: 0 }; this.raw = [0, 0]; this.dt = -1; this.e5 = this.e10 = this.e16 = this.e26 = this.e50 = 0;
  }
  fresh() { this.book = KINDS.map(() => new Map()); this.lefts = KINDS.map(() => -1); }
  kind(i, n) { const g = max(0, KINDS.indexOf(n)); if (g === this.K[i]) return; this.K[i] = g; if (!this.lefty(i)) { this.H[i] = this.sw[i] = this.rk[i] = this.fd[i] = 0; this.am[i] = this.xn[i] = ''; } }
  name(i, n) { const g = this.K[i], B = this.book[g]; let f = B.get(n); if (f === undefined) { f = KINDS[g] + ':' + n; if (g && !this.clips?.[f]) f = 'off:' + n; B.set(n, f); } return f; }
  owns(i, n) { const c = this.clips, k = KINDS[this.K[i]] + ':'; return c ? !!c[(c[k + 'idle'] ? k : 'off:') + n] : !/<s$|^shootM<[^S]/.test(n); }
  lefty(i) { const g = this.K[i], L = this.lefts; if (L[g] < 0) { const c = this.clips, k = KINDS[g] + ':'; L[g] = g && c?.[k + 'idle'] && !c[k + 'idleM'] ? 0 : 1; } return i < BAND && L[g] > 0; }
  reset(i, yaw) {
    this.yaw[i] = this.aim[i] = this.yl[i] = this.gl[i] = yaw; for (const a of [this.w, this.tw, this.bd, this.lean, this.pit, this.sp, this.top, this.held, this.ph, this.k, this.hk, this.wt, this.sd, this.ct, this.rb, this.gp, this.wp, this.lp, this.lt, this.fl, this.mel, this.ext, this.dir, this.hold, this.sw, this.ms, this.cls, this.at, this.xt, this.xd, this.fd, this.cw, this.it, this.ta]) a[i] = 0; this.vx[i] = this.vz[i] = NaN; this.F[i] = cos(yaw) >= 0 ? 1 : -1; this.last[i] = this.am[i] = this.an[i] = this.jn[i] = this.xn[i] = this.ln[i] = ''; this.sc[i] = 9; this.H[i] = this.rk[i] = this.lefty(i) && cos(yaw) < 0 ? 1 : 0; this.on[i] = 1;
  }
  put(i) { const o = this.fill(i); o.man = o.clip && this.name(i, o.clip); return o; }
  fill(i) {
    const o = this.out, e = this.ext[i], h = this.hk[i], k = this.k[i], p = this.ph[i], H = this.H[i], r = this.rk[i], sw = this.sw[i]; o.yaw = this.yaw[i]; o.twist = this.tw[i]; o.bend = this.bd[i]; o.lean = this.lean[i]; o.pitch = this.pit[i]; o.hand = H; o.clip = null; o.t = 0; o.k = o.hk = 0;
    const T = e ? swing(e) ? this.ct[i] : (e === 5 || crab(e) ? p - floor(p) : min(1, p)) * DUR[e] : 0;
    if (this.xn[i]) { o.clip = this.xn[i]; o.t = this.xt[i]; o.k = r; o.hk = swing(e) && !this.fd[i] && this.xn[i].startsWith(LEFTY[e] + '>') ? h : 0; return o; }      // 잇는 동작
    if (this.am[i]) { const t = this.at[i]; o.clip = t < JD && this.jn[i] ? this.jn[i] : this.an[i]; o.t = t; o.k = r; o.hk = e && e === SWING[this.am[i]] ? h : 0; return o; }       // 몸짓
    if (e && !(swing(e) && H) && max(h, k, sw ? r : 0) > .004) { o.clip = (sw ? sw < 2 ? SWX : this.ms[i] && whl(e) ? YS : SWY : H ? this.ms[i] && whl(e) ? MS : LEFTY : NAME)[e]; o.t = T; o.k = sw || H ? r : k; o.hk = h; return o; }      // 말에게 섞는 동작
    if (H) { o.k = r; if (this.cls[i]) { o.clip = 'gallopM'; o.t = (this.lt[i] > .1 ? this.lp : this.gp)[i] * RUN[0]; } else if (this.it[i] < 0) { o.clip = 'walkM'; o.t = this.wp[i] * WALK[0]; } else { o.clip = 'idleM'; o.t = this.it[i] % 4; } }
    return o;
  }
  // 바꿔 쥐며 돌던 것이 끝났다(또는 그만두었다): 손을 바꾼다
  swapped(i, h, run) { const y = this.sw[i] === 2 && !h; this.sw[i] = 0; this.H[i] = h; this.sc[i] = 0; this.rk[i] = h; if (y) this.k[i] = 1; if (run) { this.cls[i] = 1; this.gp[i] = this.lp[i] = 0; } else { this.cls[i] = 0; this.it[i] = 0; } }
  // 지금 보이는 자세 그대로 오른손잡이 바탕으로 풀린다
  loose(i) { const n = this.ln[i]; this.xn[i] = n; this.xt[i] = this.lu[i]; this.fd[i] = n ? 1 : 0; this.H[i] = this.sw[i] = 0; this.am[i] = ''; this.sc[i] = 0; }
  // 싸우는 동안 말이 보아야 할 쪽
  fight(i, aim, m, sp, go, calm, hot, lunge, hit, yaw, dt) {
    const ct = this.ct[i], fresh = ct < .08; let F = this.F[i], a = uOf(aim, F), p = uOf(m, F), flip = false; const along = go && abs(wrap(m - aim)) < 40 * DEG;
    const back = OVER(a), late = (hot || hit) && back > 0; if (late) this.fl[i] = min(.5, this.fl[i] + dt);      // 치고 맞는 동안에도 적이 반대쪽에 머문 시간은 센다. 끝나면 바로 돌아선다
    if (hit) { if (ct <= dt * 1.5) this.gc[i] = abs(this.w[i]) > 1.5 && abs(wrap(this.gl[i] - yaw)) > 15 * DEG ? 1 : 0; if (this.gc[i]) { this.hard[i] = 4.4; return this.gl[i]; } this.hard[i] = 0; return yaw; }      // 맞는 동안에는 돌지 않는다. 이미 돌고 있었으면 그 돌기만 마친다(카메라를 똑바로 본 채 멈추지 않게)
    if (lunge) { const r = this.raw, d = ct > dt * 1.5 && r[0] * r[0] + r[1] * r[1] > 9 ? uOf(atan2(-r[1], r[0]), F) : a;      /* 첫 장의 빠르기는 앞 몸짓의 것이라 엉뚱한 쪽을 가리킬 때가 있다(스무 번에 두 번). 겨눈 쪽은 늘 맞았다 */ if (ct < .12) { this.yl[i] = aOf(d, F); flip = abs(d) > 112 * DEG; } p = uOf(this.yl[i], F); } else if (hot) flip = fresh && OVER(a) > 25 * DEG; else { const bad = OVER(a) > 0 || along && sp > 2.5 && abs(p) > 112 * DEG; this.fl[i] = bad ? this.fl[i] + dt * (along ? cl(sp / 4, 1, 2.5) : 1) : max(0, this.fl[i] - dt * 2); flip = this.fl[i] > .4; }
    if (flip) { F = this.F[i] = -F; this.fl[i] = 0; a = uOf(aim, F); p = uOf(lunge ? this.yl[i] : m, F); }
    const y = uOf(yaw, F), keep = (neck, open, A = TURN, B = TURN) => { let lo = max(-A, a - neck), hi = min(B, a + open); if (lo > hi) lo = hi = a > 0 ? B : -A; return cl(y, lo, hi); }, way = (u, B = 46) => { const far = u > 0 ? B : 46; return abs(u) < (abs(y - u) < 12 * DEG ? far + 6 : far) * DEG ? u : sign(u) * cl(abs(u) - CRAB, 5 * DEG, min(far + 8, 46) * DEG); };      // 길 쪽으로 몸을 둔다. 많이 비낀 길은 옆모습을 지키고 비껴 달린다(B: 반대쪽으로 갈 때는 등과 망토만 보이므로 더 일찍)
    if (lunge) { this.hard[i] = 9; return aOf(way(p), F); }
    const Q = WAIST[this.K[i]]; if (hot) { this.gl[i] = this.yl[i]; if (fresh) { this.yl[i] = aOf(keep(Q[2], Q[3], HIT[0], HIT[1]), F); this.hard[i] = flip || this.hard[i] > 8 && ct > dt * 1.5 ? 8.7 : 5.4; } return this.yl[i]; }
    this.hard[i] = 4.4; return this.gl[i] = aOf(along || go && sp > 6 ? way(p, 26) : keep(Q[4], Q[5], TURN, BACKED), F);
  }
  step(i, aim, vx, vz, clip, dt, tA, wait) {
    if (!this.on[i]) this.reset(i, aim); if (!(dt > 0)) { if (this.H[i] && !this.last[i] && ACTS[clip]) { this.am[i] = clip; this.an[i] = clip + 'M'; this.jn[i] = ''; this.at[i] = tA || 0; } return this.put(i); } if (dt > .1) dt = .1;      // 시간이 아직 한 번도 흐르지 않은 왼손 기수(멈춘 그림을 보는 쪽 dev/body.html)도 그 몸짓을 보인다
    if (dt !== this.dt) { this.dt = dt; const f = r => 1 - exp(-dt * r); this.e5 = f(5); this.e10 = f(10); this.e16 = f(16); this.e26 = f(26); this.e50 = f(50); }
    const own = i < BAND, two = this.lefty(i), calm = GAIT.has(clip), lunge = LUNGE.has(clip), still = STILL.has(clip), act = !calm && !still && !lunge, fresh = clip !== this.last[i] || own && !calm && tA < this.ta[i] - .05, rest = this.rest = wait && own && !fresh && tA <= this.ta[i] + 1e-4 ? tA : -1; this.ta[i] = tA || 0;
    if (fresh) { this.last[i] = clip; this.hold[i] = 0; this.ct[i] = 0; } this.ct[i] = rest < 0 ? this.ct[i] + dt : rest; const hot = this.ct[i] < (HOT[clip] || 0), was = this.sp[i], sp = sqrt(vx * vx + vz * vz), av = wrap(aim - this.aim[i]) / dt; this.aim[i] = aim; this.sp[i] = sp; this.top[i] = max(sp, this.top[i] - dt * 26);      // top: 조금 전까지의 빠르기
    { const q = 1 - exp(-dt * 9), a = this.vx[i], b = this.vz[i]; this.raw[0] = a === a ? a + (vx - a) / q : vx; this.raw[1] = b === b ? b + (vz - b) / q : vz; this.vx[i] = vx; this.vz[i] = vz; }      // index.js가 눅여 준 빠르기에서 지금 이 순간의 빠르기를 되찾는다(돌진은 첫 장부터 어디로 가는지 알아야 한다)
    let yaw = this.yaw[i], w = this.w[i], x = this.ext[i], p = this.ph[i], k = this.hk[i], dir = this.dir[i], kt = 0; const fast = this.top[i], m = atan2(-vz, vx), off = wrap(m - yaw), go = sp > 1.3 && !(abs(off) > 112 * DEG && sp < 3.4);      // go: 앞으로 가는 중(가볍게 밀려나는 것은 빼고)
    // 말이 보아야 할 쪽
    //   runs 달리는 걸음      pace 걷는 빠르기로 옮겨 가는 중(치고 난 뒤에 상대 쪽으로 다가갈 때도)      st 서 있는 정도
    //   lope 구보: 병사들과 함께 나아가는 빠르기. 막 달려 나가거나(1초에 12m/s 넘게 빨라질 때) 멈추며 스쳐 지나가는 때에는 쓰지 않는다(.1초)
    const lt = this.lt[i] > .1, lope = (this.lt[i] = own && go && !still && !hot && !lunge && clip !== 'idle' && clip !== 'cheer' && sp > (lt ? 2.7 : 3.3) && sp < (lt ? 7 : 6.2) && (lt || sp - was < 12 * dt) ? this.lt[i] + dt : 0) > .1; if (lope && !lt) this.lp[i] = this.gp[i]; else if (own && lt && !lope) this.gp[i] = this.lp[i];
    const runs = !lope && (calm ? clip === 'gallop' || clip === 'flee' : sp > 5), body = hot || lunge, pace = lope || !runs && !body && !still && own && go && sp > (this.rb[i] ? 1.3 : 1.7), st = still ? 0 : 1 - (body ? sm(3, 9, sp) : sm(.8, 3.2, sp));
    let to = aim; if (sp > 1.6 && !still) { const d = wrap(m - aim); if (calm) { if (abs(d) < 95 * DEG) to = aim + cl(d, -42 * DEG, 42 * DEG) * sm(1.6, 5, sp); } else if (!lunge && go && !(hot && d < -8 * DEG)) to = aim + d * sm(1.6, 4, sp); }      // 달리면서 칠 때는 말은 가던 길을 가고 기수만 돌아본다. 상대가 왼쪽이면 말이 몸을 틀어 준다(기수가 왼쪽으로 돌면 무기가 말 목을 지나간다)
    const dash = runs && !body && sp > 7 && abs(wrap(m - aim)) < 30 * DEG; if (own) { this.mel[i] = dash ? 0 : act || lunge ? 1.8 : max(0, this.mel[i] - (go ? dt : 0)); if (!(this.mel[i] > 0) && abs(cos(yaw)) > .2) { this.F[i] = cos(yaw) > 0 ? 1 : -1; this.fl[i] = 0; } } const war = own && this.mel[i] > 0;      // 싸움은 마지막으로 치거나 맞은 뒤 걸어서 떠난 지 1.8초가 되거나 내달리기 시작하면(사람이 시킨 달리기도) 끝난다
    let rb; if (war) { this.sd[i] = 0; if (!still) to = this.fight(i, aim, m, sp, go, calm, hot, lunge, clip === 'hit', yaw, dt); const d = wrap(to - m); rb = this.rb[i] = !still && go && abs(d) > 21 * DEG && abs(d) < 92 * DEG ? CRAB * sign(d) : 0; this.out.side = rb; } else {
    rb = this.rb[i] = !still && (runs || pace || body && sp > 1.6) ? skew(calm && runs ? aim : m, this.rb[i] || this.sd[i], yaw, own ? .30 : .08) : 0; if (calm && rb) { if (!pace) to += wrap(aim - to) * sm(3.5, 6, sp); else if (abs(wrap(m - aim)) < 75 * DEG) to = m; }      // 달리다 길이 꺾이면 빠르기가 따라 돌기를 기다리지 않고 새 길에 맞춰 바로 돈다(지나쳤다가 되돌아오지 않게)
    this.sd[i] = st > .01 ? side(to, rb && st < .95 ? rb : this.sd[i], yaw, calm ? .05 : .2) : 0; { const sd = this.sd[i] * st + rb * (1 - st) * (calm && runs ? sm(3.5, 6, sp) : 1); to += sd; this.out.side = sd; } }
    // 걸음의 위상: 길을 따라 나아간 거리로 센다(비껴 갈 때 길은 몸통에서 rb만큼 벗어나 있다)
    if (runs || pace) { const h = yaw - (crab(x) ? rb : 0), f = max(0, vx * cos(h) - vz * sin(h)) * (own ? 1 : this.size / BAND_SIZE), [T, V] = lope ? LOPE : runs ? RUN : WALK, A = lope ? this.lp : runs ? this.gp : this.wp; A[i] += dt * cl(f / V, .35, 1.8) / T; A[i] -= floor(A[i]); }
    // 기수의 손. 몸짓은 그동안 보일 옆구리의 손으로 처음부터 하고, 가는 동안에는 옆구리가 바뀔 때 바꿔 쥔다
    let H = this.H[i], ract = false, busy = false, flip = false, carry = 0; const wantF = runs || lope;
    if (own) {
      const T = ACTS[clip], young = T && this.ct[i] < .12, h = young && war && clip !== 'hit' ? two && this.F[i] < 0 ? 1 : 0 : H;
      if (clip === 'fall' && (H || this.rk[i] > .05) && !this.fd[i]) { this.loose(i); H = 0; }
      if (young && h !== H) { if (h) { this.rk[i] = max(this.xn[i] || this.sw[i] ? this.rk[i] : 0, x > 7 ? this.k[i] : 0) * .5; this.H[i] = H = 1; this.xn[i] = ''; this.fd[i] = this.sw[i] = 0; this.sc[i] = 0; this.begin(i, clip, false); } else { this.loose(i); H = 0; if (lunge || clip[0] === 'b') this.rk[i] = min(this.rk[i], .5); } dir = 0; }      // 내닫기와 blow는 첫 장부터 칼빛이 뜬다. 반 넘게 남기면 칼빛이 왼손 쪽 날에서 시작해 말 목에 걸린 띠처럼 보인다
      else if (fresh && T && H) { this.begin(i, clip, true); dir = 0; } else if (fresh && T && (this.xn[i] && !this.fd[i] || this.sw[i])) { this.loose(i); H = 0; dir = 0; }
      if (this.sw[i] && !dir) { carry = x; x = 0; }      // 바꿔 쥐며 돌던 것을 그만두었다: 말은 풀리고 기수만 마저 바꿔 쥔다
      ract = this.am[i] !== '' && !(this.at[i] > .72 * ACTS[this.am[i]] && !hot); busy = this.xn[i] !== '';
      if (two && !this.am[i] && !busy && !this.sw[i] && (calm || H) && clip !== 'cheer' && this.sc[i] > .4) { const q = cos(yaw + cl(w, -7, 7) * .15), c = abs(w) > 1 ? .02 : .17; flip = (q < -c ? 1 : q > c ? 0 : H) !== H; }
    }
    const left = own && H === 1, near = war ? 50 : 20, quiet = busy || flip || carry || left && (ract || this.am[i] !== ''), want0 = still || lunge ? 0 : hot ? SWING[clip] : lope ? abs(wrap(m + rb - yaw)) < (rb ? near : 35) * DEG ? LP + (rb ? rb > 0 ? 2 : 1 : 0) : 0 : rb && (runs || pace) && abs(wrap(m + rb - yaw)) < near * DEG ? (pace ? PACE : 8) + (rb > 0 ? 1 : 0) : 0;
    const want = hot ? this.fd[i] ? 0 : want0 : quiet ? left && this.am[i] === clip && swing(x) && sp < .45 ? x : 0 : left && crab(want0) && (want0 >= PACE && want0 < LP ? this.cls[i] : !this.cls[i]) ? 0 : want0;      // 왼손인 동안에는 기수의 몸짓과 말의 걸음을 따로 섞을 수 없으므로, 몸짓이 끝나고 자세가 맞은 뒤에 걸음을 섞는다. 서서 칠 때는 바탕의 말이 오른손잡이 쪽이라 끝까지 덮는다
    const spun = own && clip === 'cast' && (wait || this.ct[i] < .42), snap = spun && !wait; let e = wrap(to - yaw); if (war && abs(e) > (snap ? 155 : 125) * DEG && (yaw + HALF) * e * cos(yaw) !== 0) { const v = wrap(-HALF - yaw); if (v * e < 0 && abs(v) < 150 * DEG) e -= sign(e) * TAU; } let ae = abs(e);
    let free = !(crab(x) && k > .15 && !want) && !busy && !carry && !(left && (ract || this.cls[i])); const hand = a => { const c = cos(a); return !two || abs(c) < .05 ? H : c < 0 ? 1 : 0; };      // 서 있다가 돌려면 걸음부터 풀고, 왼손잡이는 몸짓을 마치고 선 자세로 돌아온 뒤에 돈다
    if (still) { w -= w * this.e16; dir = 0; }
    else if (lunge) { dir = 0; const l = own ? this.hard[i] : 18, g = cl(e * 26, -l, l); w += (g - w) * this.e50; const d = own ? cl(w * dt, -ae, ae) : 0; yaw += d; }
    else {
      const clock = n => n >= LP ? this.lp[i] : n < 10 ? this.gp[i] : this.wp[i], wear = () => {
        if (want && x !== want && (!crab(want) || k < .03 && (!crab(x) || left || x >= LP && want >= LP || this.k[i] < .06))) { if (x < 10 || crab(x)) k = 0; x = want; } if (x === want && want) { kt = 1; if (crab(want)) p = clock(want); } else if (x > 7) { kt = 0; if (k < .03) x = 0; } };
      // 달리다 뒤로 돌기: 규칙의 자리는 곧바로 거꾸로 가므로, 뒷다리로 버티고 앞몸을 들어 .4~.5초에 돈다
      if (!whl(x) && (calm || own && act && !hot && dash && clip !== 'hit') && !war && fast > 3.2 && ae > 104 * DEG && !ract && !carry && (!busy || this.xn[i] === 'riseM')) { let s = sign(e) || 1; if (ae > 160 * DEG) s = wrap(-HALF - yaw) >= 0 ? 1 : -1; x = s > 0 ? 3 : 4; dir = s; p = 0; k *= .3; this.wt[i] = 0; this.e0[i] = yaw; if (own) { this.sw[i] = hand(to) === H ? 0 : H ? 2 : 1; this.ms[i] = H && !this.cls[i] && !(this.xn[i] && this.xt[i] > XD * .5) ? 1 : 0; this.am[i] = this.xn[i] = ''; } }      // 거의 똑바로 뒤라면 카메라 쪽으로 돈다: 말의 가슴과 얼굴이 보인다
      if (whl(x)) {
        let left = e * dir; if (left < -.35) left += TAU; const done = (yaw - this.e0[i]) * dir, all = max(.4, done + left);
        if ((own ? hot || clip === 'hit' : !calm) || left > TAU - 1.2 || all < 60 * DEG) { if (this.sw[i]) { carry = x; free = false; } x = 0; dir = 0; }                                                             // 도로 앞으로 가기로 했다
        else { const T = .24 + .22 * min(1, all / PI), a = this.wt[i] / T; this.wt[i] += dt; const b = min(1, this.wt[i] / T), E = v => v < 1 ? 1 - (1 - v) ** 2.1 * (1 + 1.1 * v) : 1, step = min(left, max(0, (all) * (E(b) - E(a)))); yaw += step * dir; w = step / dt * dir; p = cl((done + step) / all, 0, 1); kt = 1; if (left - step < .02 || b >= 1) { yaw += min((left - step) * min(1, dt * 14), own ? 9 * dt : 9) * dir; if (left - step < (own && b >= 1 ? .6 : .05)) { dir = 0; kt = 0; p = 1; this.wt[i] = 9; if (own) this.swapped(i, this.sw[i] ? this.sw[i] & 1 : H, true); } } if (this.wt[i] >= 9) { x = x; kt = 0; } }
      }
      if (whl(x)) { if (this.wt[i] >= 9) { const g = cl(e * 14, -7, 7); w += (g - w) * this.e16; yaw += w * dt; if (k < .03) { x = 0; k = 0; } } }
      else if (go || fast > 6 && sp > .8) {
        // 걷고 달릴 때: 둥글게 휘어 돈다. 많이 꺾을수록 빨리
        dir = 0; this.held[i] = this.hold[i] = 0; const lim = war ? this.hard[i] : (sp > 5 ? 4.6 : 4.2) + 2.3 * min(ae, 1.7), g = cl(e * 11, -lim, lim), A = 74 * dt; w += cl(g - w, -A, A); let d = w * dt; if (d * e > 0 && abs(d) > ae) { d = e; w = e / dt; } yaw += d; if (x > 7 || want) wear(); else if (x && x !== 5) { kt = 0; if (k < .03) x = 0; }
      } else {
        // 제자리: 발굽을 옮겨 디디며 돈다. 위상은 돈 각을 따라간다
        const quick = abs(av) > 2 && av * e > 0, rear = act && !dir && x !== 5 && (this.ct[i] < .24 && ae < 135 * DEG || spun);
        if (rear) { const l = war ? snap && this.hard[i] > 8 ? 11.5 : this.hard[i] : 11, g = cl(e * 17, -l, l); w += (g - w) * this.e50; let d = w * dt; if (abs(d) > ae) { d = e; w = 0; } yaw += d; e -= d; this.held[i] = 0; }      // 치려고 앞발을 드는 사이에 몸을 돌린다. 발을 옮겨 딛는 동작을 섞지 않으므로 말의 치는 몸짓이 그대로 보인다. 무장기(cast)는 등 뒤를 겨눴어도 뒷다리로 서서 휙 돌아선다: 기술은 앞으로 나가는데 사람은 뒤를 보고 베는 일이 없게. 바로 나가는 것은 떨어지는 때(.27초)에 맞춰 더 빨리, 벼르는 것(wait)은 조금 느긋하게
        else if (!dir) { this.held[i] = ae > 5 * DEG && !act ? this.held[i] + dt : 0; if (free && (ae > (war ? clip === 'hit' ? 9 : 7 * DEG : act ? 50 * DEG : FREE) || this.held[i] > WAIT)) { dir = ae > 165 * DEG ? wrap(-HALF - yaw) >= 0 ? 1 : -1 : e > 0 ? 1 : -1; this.held[i] = 0; const h = this.sw[i] ? H : hand(to), id = (ae > 64 * DEG || h !== H ? 1 : 6) + (dir > 0 ? 0 : 1); if (x !== id || p > .96) { if (x !== id && !this.hold[i]) k = 0; p = 0; x = id; } this.hold[i] = 0; if (own) { if (h !== H) this.sw[i] = H ? 2 : 1; if (this.am[i]) this.am[i] = ''; } } }
        if (dir) {
          let left = e * dir; if (left < -.5) left += TAU; left = max(0, left); const lim = war ? this.hard[i] || .01 : calm ? 4.9 : 7.4, v = min(lim, sqrt(2 * (calm ? 27 : 44) * left) + .25), A = (calm ? 40 : 90) * dt; w += cl(v * dir - w, -A, A); if (w * dir < 0) w = 0; let d = min(left, abs(w) * dt); yaw += d * dir; left -= d;
          const L = left + (quick ? abs(av) * .05 : 0), S = ARC[x], end = max(floor(p + 1e-4) + 1, ceil(p + L / S - .36)), r = min((end - p) / max(L + d, .02), 1 / (12 * DEG)); p += r * d; kt = cl(1 / (S * r), .2, 1); if (this.sw[i]) kt = 1;
          if (left < .01) { p = min(end, p + dt / .10); if (p >= end - .001) { p = 1; dir = 0; kt = 0; w = 0; if (!calm) this.hold[i] = 1; if (this.sw[i]) this.swapped(i, this.sw[i] & 1, false); } } else while (p >= 1) { p -= 1; if (this.sw[i]) this.swapped(i, this.sw[i] & 1, false); }
        } else if (!rear) { w -= w * this.e16; if (this.hold[i]) kt = 1; }
        if (!dir && !this.hold[i] && !whl(x) && (want || x > 7)) wear();      // 치면서 돌았으면 그 동작이 끝날 때까지 말은 선 자세로 버틴다(치는 동작의 발굽 자리로 미끄러지지 않게)
        // 밀려 뒷걸음할 때
        if (!dir && !hot && sp > .45 && abs(off) > 112 * DEG) { if (x !== 5 && k < .1 && free) { x = 5; p = 0; k = 0; } if (x === 5) { p += sp * dt / (BACK[0] * BACK[1]); p -= floor(p); kt = cl((sp - .4) / .8, 0, 1); } } else if (x === 5 && k < .03) x = 0;
      }
    }
    if (lunge || still) { if (k < .03) x = 0; } if (x === 5 && kt > 0) this.ph[i] = p; if (quiet && x < 8 && !whl(x) && !dir) kt = 0; if (own && this.sw[i] && !dir) { x = carry || this.ext[i]; kt = 0; p = min(1, this.ph[i] + dt / .38); if (p >= .98) { if (this.sw[i] === 1) this.swapped(i, 1, whl(x)); else { this.loose(i); x = 0; } } }
    k += (kt - k) * (kt > k ? x === 5 || whl(x) ? this.e26 : x >= LP ? this.e16 : this.e50 : quiet && !hot ? this.e26 : this.e16); if (kt === 0 && k < .01) { k = 0; if (!dir && !this.sw[i]) x = 0; }
    if (!own && crab(x) && !crab(this.ext[i])) this.k[i] = 0; yaw = wrap(yaw); this.yaw[i] = yaw; this.w[i] = w; this.ext[i] = x; this.ph[i] = p; this.dir[i] = dir; this.hk[i] = k;
    this.k[i] = x > 7 && calm && own ? this.k[i] + (x >= LP && kt > 0 && want === x ? 1 - this.k[i] : -this.k[i] * 1.5) * this.e10 : (calm || clip === 'hit') && (own || x < 8) ? k : this.k[i] - this.k[i] * this.e26;      // 오른손잡이 기수에게 섞는 정도. 비껴 달리고 걸을 때는 바탕의 자세 그대로 두고, 구보만 섞는다(바탕이 걷기와 달리기를 오가므로)
    if (own) { this.rider(i, clip, k, x, wantF, flip && !dir && !whl(x), !hot && (go || ae > 20 * DEG), dt); H = this.H[i]; }
    // 기수의 윗몸: 칠 때는 상대 쪽으로 얼른, 갈 때는 도는 쪽을 먼저 본다. 상대가 카메라 쪽(또는 그 반대쪽)에 있으면 다 돌지 않고 비스듬히 벤다: 무기가 카메라를 똑바로 가리키면 점으로 줄어들어 휘두름이 보이지 않는다. 비껴 갈 때도 같은 까닭으로 길 쪽으로 조금만 돈다. 무기 든 손의 반대쪽으로는 말 목이 함께 휜 만큼만 돈다(tr). 왼손잡이는 좌우가 반대다
    const s = H ? -1 : 1, over = wrap(aim - yaw) * s, Q = WAIST[this.K[i]], tl = act ? Q[0] : 46 * DEG, tr = min(act ? max(Q[0], Q[1]) : tl, (act ? Q[1] : 14 * DEG) + .8 * max(0, this.bd[i] * s)), tq = cl(over, -tl, tr), tt = still ? 0 : (act ? own ? max(tq, min(0, -(REACHES[clip] || REACH) - uOf(yaw, H ? -1 : 1))) : tq - cl(tq * .7, -34 * DEG, 34 * DEG) * sm(.70, .97, abs(sin(aim))) : tq * (lunge ? .6 : rb ? (pace ? .3 : .1) : .8)) * s + (calm ? cl(w * .05, -.2, .2) + (H && clip !== 'cheer' ? .39 * max(0, -cos(yaw)) : 0) : 0); this.tw[i] += (tt - this.tw[i]) * (act ? this.e26 : this.e16);      // .39: 왼쪽 옆구리가 보일 때 가슴을 카메라 쪽으로 연다(오른손일 때는 index.js의 OPEN이 연다)
    const bt = still ? 0 : cl(cl(e, -1.2, 1.2) * .42 + w * .055, -38 * DEG, 38 * DEG); this.bd[i] += (bt - this.bd[i]) * this.e16;
    // 기울기: 휘는 쪽(안쪽)으로 빠를수록 더. 급히 빨라지거나 멈출 때는 앞이 들린다
    const v = go ? max(0, vx * cos(yaw) - vz * sin(yaw)) : 0, ln = whl(x) ? -dir * 6 * DEG * k : -17 * DEG * tanh(w * v * .022) - (go ? 0 : cl(w * .012, -.05, .05)), acc = (sp - was) / dt, pt = still || lunge ? 0 : -cl(abs(acc) * .0016, 0, .05) * sm(.5, 3, fast); this.lean[i] += (ln - this.lean[i]) * this.e10; this.pit[i] += (pt - this.pit[i]) * this.e5;
    const o = this.put(i); this.ln[i] = o.k > .004 && o.clip || ''; this.lu[i] = o.t; return o;
  }
  // 왼손잡이 기수가 몸짓을 시작한다. known: 이미 왼손이었다(앞에 보이던 자세에 맞는 잇는 동작을 고른다)
  begin(i, clip, known) {
    let g = ''; if (known) { const J = JOIN[clip], n = this.am[i] || (this.xn[i].includes('>') && this.xt[i] < .1 ? this.xn[i].split('M>')[0] : ''); if (n) g = tagOf(n, this.am[i] ? this.at[i] : 9); if (!g || !J.includes(g)) g = this.xn[i] === 'riseM' ? this.xt[i] > .1 ? 'F' : 'S' : this.xn[i].startsWith('sink') ? this.xt[i] > .1 ? 'S' : 'F' : this.cls[i] && !this.am[i] ? 'F' : 'S'; if (!J.includes(g) || !this.owns(i, `${clip}M<${g}`)) g = 'S'; }
    this.am[i] = clip; this.an[i] = clip + 'M'; this.jn[i] = g && `${clip}M<${g}`; this.at[i] = max(0, this.ct[i] - this.dt); this.xn[i] = ''; this.fd[i] = this.sw[i] = 0;
  }
  // 왼손잡이 기수가 보일 동작을 고른다. k x 말에게 섞는 정도와 동작, wantF 달리는 자세여야 하는가, flip 바꿔 쥐어야 하는가, need 말이 걸음을 섞고 싶어 한다(몸짓의 꼬리를 얼른 마친다)
  rider(i, clip, k, x, wantF, flip, need, dt) {
    this.sc[i] += dt; const run = () => this.gp[i] = this.lp[i] = 0, go = (n, d) => { this.xn[i] = n; this.xt[i] = 0; this.xd[i] = d; };
    if (this.am[i]) {
      const a = this.am[i], D = ACTS[a], same = clip === a, t = this.at[i] = same && this.rest >= 0 ? this.rest : this.at[i] + dt * (!same || need && this.at[i] > (HOT[a] || D) ? 2.2 : 1);
      if (t >= D) { if (!EXIT.includes(a)) { this.am[i] = ''; this.cls[i] = 0; this.it[i] = 0; } else if (same) this.at[i] = D; else { this.am[i] = ''; go(`${a}M>${wantF ? 'F' : 'S'}`, XD); this.cls[i] = wantF ? 1 : 0; run(); this.it[i] = 0; } }
    } else if (this.xn[i]) {
      const n = this.xn[i]; if (this.fd[i]) { if (this.rk[i] < .04) { this.xn[i] = ''; this.fd[i] = 0; this.rk[i] = 0; } }
      else { this.xt[i] += dt; if (n.startsWith('swap') && this.xt[i] > SWAP / 2) this.H[i] = n.endsWith('X') ? 1 : 0;
        if (this.xt[i] >= this.xd[i]) { this.xt[i] = this.xd[i]; if (n.endsWith('Y')) this.fd[i] = 1; else { this.xn[i] = ''; if (n.endsWith('X')) this.sc[i] = 0; if (n === 'riseM') this.cls[i] = 1; else if (n.startsWith('sink')) this.cls[i] = 0; run(); if (n.endsWith('>F')) this.gp[i] = this.lp[i] = XD / RUN[0]; this.it[i] = 0; } } }
    } else if (!this.sw[i]) {
      const H = this.H[i]; if (!H) this.cls[i] = wantF ? 1 : 0;
      if (flip) { if (k < .15) { go(`swap${this.cls[i] ? 'F' : 'S'}${H ? 'Y' : 'X'}`, SWAP); if (!H) this.rk[i] = max(this.rk[i], this.k[i]); this.sc[i] = 0; this.ext[i] = 0; this.hk[i] = this.k[i] = 0; } }
      else if (H) { const c = this.cls[i], f = (this.lt[i] > .1 ? this.lp : this.gp)[i] * 4; this.cw[i] = c !== (wantF ? 1 : 0) ? this.cw[i] + dt : 0; if (this.cw[i] > (wantF ? .12 : .15) && (k < .2 || !this.ext[i]) && (!c || abs(f - Math.round(f)) < .3 || this.cw[i] > .3)) { go(c ? SINK[Math.round(f) & 3] : 'riseM', XD); this.cw[i] = 0; this.ext[i] = 0; this.hk[i] = 0; } }
    }
    if (!this.cls[i] && !this.am[i] && !this.xn[i]) this.it[i] = clip !== 'idle' && this.sp[i] > 1.7 ? -1 : max(0, this.it[i]) + dt;      // it: 가만히의 시각(-1이면 걷는 중)
    const on = this.fd[i] ? 0 : this.H[i] || this.sw[i] || this.xn[i] ? 1 : 0; this.rk[i] += (on - this.rk[i]) * (on ? this.e26 : this.e16); if (on && this.rk[i] > .985) this.rk[i] = 1;
  }
}
