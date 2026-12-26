// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 동작의 표와 자세. 그림판의 칸을 고르고 들썩임, 기울기, 눌림, 내딛기, 날아감을 더해 종이 인형처럼 움직이게 한다.
//   CLIP.sword.attack1 → { i 번호, name, set, dur, loop, hit 맞는 순간(초), stride 한 걸음의 땅 속도(m/s) }
//   pose(o, clip, t, f, H, sheet, r0, r1, r2, clock)   f는 보는 쪽(+1 오른쪽), H는 키(m), r0~r2는 사람마다 다른 수(0~1), clock은 흐르는 시간
//   → o { cell 칸, lean 기울기(+면 머리가 화면 왼쪽으로), dx 화면 오른쪽으로 밀림(m), up 높이(m), sy 눌림, mir -1이면 뒤집음, glow 금빛, grow 커짐, dim 어두움, old 쓰러진 뒤 바랜 정도, leg 다리를 모은 정도(0~1) }
import { WIND } from '../../battle/cast.js';

export const CAST = WIND / 30;                               // 무장기 준비 동작의 길이(초). 규칙 쪽 값을 그대로 따른다
// [길이, 되풀이, 맞는 순간, 땅 속도]
const FOOT = { idle: [4, 1], ready: [3, 1], brace: [3, 1], walk: [.94, 1, 0, 2.13], run: [.6, 1, 0, 4.33], flee: [.54, 1, 0, 4.76], attack1: [.95, 0, .233], attack2: [1.05, 0, .233], hit: [.5, 0], thrown: [.8, 1], down: [.9, 0], rise: [.56, 0], die1: [1.3, 0], die2: [1.1, 0], die3: [1.2, 0], cheer: [1.3, 1] };
const DEF = {
  sword: FOOT, spear: FOOT, bow: { ...FOOT, shoot: [1, 0, .333], attack1: [.95, 0, .2], attack2: [.95, 0, .2] },
  cav: { idle: [4, 1], ready: [3, 1], brace: [3, 1], walk: [.9, 1, 0, 3.3], gallop: [.76, 1, 0, 5.94], attack1: [.933, 0, .267], attack2: [.933, 0, .267], hit: [.533, 0], fall: [1.35, 0], rise: [.6, 0], cheer: [1.3, 1], shoot: [1, 0, .333] },      // shoot: 말 탄 궁병
  horse: { idle: [4, 1], walk: [.9, 1, 0, 3.3], gallop: [.76, 1, 0, 5.94], rear: [1.6, 0], fall: [1.35, 0] },
  off: { idle: [4, 1], walk: [.9, 1, 0, 4.4], gallop: [.74, 1, 0, 8], flee: [.6, 1, 0, 11], attack1: [1, 0, .2], attack2: [1, 0, .2], attack3: [1, 0, .2], cast: [CAST + .95, 0, CAST], dash: [.667, 0], hit: [.5, 0], fall: [1.35, 0], cheer: [1.6, 0],
    rush: [.75, 0], leap: [1.1, 0], land: [.62, 0], blow1: [.36, 0], blow2: [.36, 0], blow3: [.36, 0], blowx: [.72, 0], lift: [.6, 0], held: [.9, 0], slam: [.8, 0], shoot: [.85, 0, .267] },      // 무장기의 몸짓: 준비 동작 없이 곧바로 친다(gfx/moveview.js)
};
export const LIST = [], CLIP = {};
for (const [set, T] of Object.entries(DEF)) { CLIP[set] = {}; for (const [name, [dur, loop, hit = 0, speed = 0]] of Object.entries(T)) LIST.push(CLIP[set][name] = { i: LIST.length, name, set, dur, loop: !!loop, hit, stride: speed, speed }); }
CLIP.flag = CLIP.sword; CLIP.drummer = CLIP.sword; CLIP.rider = CLIP.cav;
export const FALLBACK = { attack3: 'attack1', attack2: 'attack1', cast: 'attack2', dash: 'run', gallop: 'run', run: 'gallop', ready: 'brace', brace: 'idle', block: 'hit', shoot: 'attack1', flee: 'run', rear: 'cheer', thrown: 'fall', down: 'fall', rise: 'idle', die1: 'fall', die2: 'die1', die3: 'die1', cheer: 'idle', hit: 'idle', walk: 'idle' };
const RIDER = new Set(['attack1', 'attack2', 'attack3', 'cast', 'dash', 'hit', 'fall', 'rise', 'cheer', 'brace', 'ready', 'rush', 'leap', 'land', 'blow1', 'blow2', 'blow3', 'blowx', 'lift', 'held', 'slam', 'shoot']);
export const leads = c => RIDER.has(c?.name);                // 말 탄 사람: 이 동작이면 말의 걸음보다 사람의 동작을 보인다

const TAU = Math.PI * 2, WALK = [1, 2, 3, 2], { sin, cos, min, max, floor } = Math;
const sm = (a, b, v) => { v = min(1, max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
export const newPose = () => ({ cell: 0, lean: 0, dx: 0, up: 0, sy: 1, mir: 1, glow: 0, free: 0, grow: 1, dim: 1, old: 0, leg: 0 });
let o, f, k, S, R0, R1, R2, T;                               // 이번에 셈하는 사람(부를 때마다 새로 채운다)

function still(a = 1) { o.cell = 0; o.sy = 1 + sin(T * (1.7 + R1) + R0 * TAU) * .013 * a; o.lean += sin(T * (.7 + R2 * .5) + R1 * TAU) * .015 * a; }
// 맞서 서 있기: 무기를 겨눈 채 앞뒤로 무게를 옮긴다. 가끔 무기를 내렸다가 다시 겨눈다
function guard(cell, a = 1) { const u = (T * .21 + R0) % 1; still(1.3); if (cell && u < .74) { o.cell = cell; const w = sin(T * (2.3 + R1 * 1.4) + R0 * TAU); o.dx = f * .075 * k * w * a; o.lean = -f * (.02 + .03 * w) * a; o.up = .018 * k * (1 - cos(2 * T * (2.3 + R1 * 1.4))) * a; } }
// 치는 박자. 맞는 순간(clip.hit)보다 SWING초 먼저 휘두르기 시작해 맞는 순간에 다 뻗고, 그 자세를 HOLD초 붙들었다가 back초 동안 푼다. 그 사람만 멈칫할 뿐 게임 시간은 그대로다
//   battleview.js가 이 동작의 시간을 계산의 틱에서 바로 셈하므로(맞는 틱 = clip.hit) 그림, 효과, 소리가 같은 프레임에 온다
export const SWING = .04, HOLD = .065;
const beat = (u, back) => u < -SWING ? 0 : u < 0 ? (1 + u / SWING) ** .7 : u < HOLD ? 1 : max(0, 1 - (u - HOLD) / back) ** 1.5;
const coil = t => { const q = 1 - min(1, t / .085); return 1 - q * q * q; };                                     // 짧고 깊게 당긴다
// 맞은 몸: h 맞은 뒤 지난 시간(초), p 세기(0~1), s 힘이 화면에서 뻗은 쪽(+면 오른쪽). 힘의 쪽으로 꺾였다가 휘청이며 돌아오고, 세게 맞으면 눌렸다 펴진다
export const JOLT = .46;
export const shove = (h, p) => (.2 + .3 * p) * (h < .05 ? 1 : 1 - sm(.05, .26 + .1 * p, h));                     // 화면에서만 밀려난 거리(m)
export function jolt(q, h, p, s, foot, off) {
  const w = h < .05 ? 1 : Math.exp((.05 - h) * (10 - 3 * p)) * cos((h - .05) * 16); q.lean -= s * (.11 + .27 * p) * (foot ? 1 : .5) * w;
  if (p > .3) q.sy *= h < .05 ? 1 - .24 * p : 1 + .15 * p * sin(min(1, (h - .05) / .16) * Math.PI);
  if (h < .06 + .12 * p && q.cell < (foot ? 8 : off ? 6 : 5) && !(p < .35 && q.cell === (foot ? 7 : 4))) q.cell = foot ? 8 : off ? 6 : 5;       // 제가 치는 중에 가볍게 맞은 사람은 치던 자세를 지킨다
}
// 부딪쳐 멈췄다가 천천히 돌아오는 정도: 0에서 순식간에 1이 되고 back초 동안 0으로
const jab = (u, back) => u < 0 ? 0 : u < .055 ? u / .055 : max(0, 1 - (u - .055) / back) ** 1.4;
function step(dur, t) { const u = (t / dur + R0) % 1; o.cell = WALK[u * 4 | 0]; o.up = (1 - cos(u * TAU * 2)) * .034 * k; o.lean = -.02 * f + .026 * sin(u * TAU); o.sy = 1 - .014 * cos(u * TAU * 2); }
// 달리기 두 칸은 다리를 벌린 모습이라, 칸이 바뀌는 때에 맞추어 다리를 몸 아래로 모았다가 다시 벌린다
function run(dur, t, lean) { const u = (t / dur + R0) % 1, h = Math.abs(sin(u * TAU)); o.leg = .5 + .5 * cos(u * TAU * 2); o.cell = u < .5 ? 4 : 5; o.up = h * .12 * k; o.lean = (lean + .035 * cos(u * TAU * 2)) * f; o.sy = .965 + .06 * h; }
function ride(dur, t, a) { const u = (t / dur + R0) % 1; o.cell = u < .5 ? 1 : 2; if (u >= .5) o.leg = (.5 + .5 * cos(u * TAU * 2)) * .55; o.up = max(0, sin((u + .02) * TAU)) * .27 * k * a; o.lean = -cos(u * TAU) * .05 * f * a - .015 * f * a; o.sy = 1 + .012 * sin(u * TAU * 2) * a; }
// 말 탄 사람의 공격. wind까지 당겼다가 순식간에 내지르고 버틴다
function blow(t, hit, wind, cell, reach, lean) { const u = t - hit; if (u < -SWING) { const q = coil(t); o.cell = wind; o.lean = f * .12 * q; o.dx = -f * .28 * k * q; o.sy = 1 - .05 * q; return u; } const q = beat(u, .28), b = u < 0 ? 1 - q : 0; o.cell = cell; o.dx = f * (reach * q - .28 * b) * k; o.lean = f * (.12 * b - lean * q); o.sy = 1 + .04 * q; return u; }
// 쓰러짐. p는 발을 축으로 넘어간 정도, 다 넘어가면 누운 칸이 되어 한 번 튄다
function drop(t, face) {
  const A = .12, B = .33, b = face ? -1 : 1; o.old = sm(1.5, 9, t);
  if (t < A) { const q = (t / A) ** 2; o.cell = face ? 2 : 8; o.lean = f * b * .62 * q; o.dx = -f * b * .22 * k * q; }
  else if (t < B && !face) { const q = (t - A) / (B - A); o.cell = 9; o.up = (.3 * (1 - q * q) + .34 * sin(q * Math.PI) - S.low[9] * 2.5) * k; o.lean = f * (-.35 + .75 * q); o.dx = -f * (.22 + .46 * q) * k; }
  else if (t < B) { const q = (t - A) / (B - A); o.cell = 2; o.lean = f * b * (.62 + .85 * q); o.dx = -f * b * (.22 + .4 * q) * k; }
  else { const u = t - B; o.cell = 10; o.mir = b; o.dx = -f * b * .68 * k; o.sy = u < .05 ? .68 : 1 - .2 * (1 - sm(.05, .24, u)); o.up = u < .24 ? sin(u / .24 * Math.PI) * .17 * k : 0; o.lean = f * b * (R1 - .5) * .1; }
}

export function pose(out, clip, t, face, H, sheet, r0, r1, r2, clock) {
  o = out; f = face; S = sheet; R0 = r0; R1 = r1; R2 = r2; T = clock; const set = clip.set, name = clip.name, foot = set === 'sword' || set === 'spear' || set === 'bow', off = set === 'off'; k = foot ? H / 2.5 : off ? H / 4.6 : H / 3.5;
  o.cell = 0; o.lean = o.dx = o.up = o.glow = o.old = o.free = o.leg = 0; o.sy = o.mir = o.grow = o.dim = 1; const bow = set === 'bow', wind = foot ? 6 : 3;
  switch (name) {
    case 'idle': still(); if (foot) { const u = T * .075 + R0 * 7 + R2 * 3, v = (sin(floor(u) * 12.9 + R1 * 78.2) * 43758.5 % 1 + 1) % 1; o.cell = u % 1 < .035 ? 2 : v < .52 ? 0 : v < .7 ? 2 : v < .86 ? 1 : 3; } break;       // 저마다 다른 자세로 서 있다가 가끔 발을 옮겨 디딘다
    case 'ready': guard(bow ? 0 : wind); break;
    case 'brace': if (set === 'spear') guard(R2 < .5 ? 7 : 6, .35); else if (set === 'sword') { still(1.2); o.lean -= .05 * f; } else guard(wind, .3); break;
    case 'walk': if (foot) step(.94, t); else ride(.9, t, .38); break;
    case 'run': run(.6, t, -.06); break;
    case 'flee': if (off) { const u = (t / .6 + R0) % 1; o.cell = 2; o.leg = (.5 + .5 * cos(u * TAU * 2)) * .6; o.up = max(0, sin(u * TAU)) * .26 * k; o.lean = -(.13 + .05 * cos(u * TAU)) * f; o.sy = .97 + .02 * sin(u * TAU * 2); break; } run(.54, t, -.12); o.dim = .84; break;      // 달아나는 장수: 몸을 숙이고 전속력
    case 'gallop': ride(off ? .74 : .76, t, 1); break;
    case 'attack1': case 'attack2': case 'attack3':
      if (foot) {
        const two = name === 'attack2' && !bow, u = t - clip.hit, reach = bow ? .34 : .82;
        if (u < -SWING) { const q = coil(t); o.cell = bow ? 0 : 6; o.lean = f * (two ? .20 : .13) * q; o.dx = -f * .2 * k * q; o.sy = 1 - (two ? .02 : .06) * q; o.up = two ? .14 * k * q : 0; }

        else if (u < .4) { const q = beat(u, .25), b = u < 0 ? 1 - q : 0; o.cell = 7; o.dx = f * (reach * q - .2 * b) * k; o.lean = f * ((two ? .20 : .13) * b - (two ? .18 : .12) * q); o.sy = 1 + (two ? -.03 : .035) * q; o.up = two ? .14 * k * b : 0; }      // 두 번째는 발을 구르며 위에서 내려친다
        else guard(bow ? 0 : 6);
      } else if (off) {
        const u = blow(t, clip.hit, 3, name === 'attack2' ? 5 : 4, name === 'attack3' ? 1.35 : 1.1, name === 'attack3' ? .16 : .12); if (name !== 'attack1') o.up = max(0, sin(min(1, max(0, u + .13) / .22) * Math.PI)) * (name === 'attack2' ? .42 : .26) * k;

        if (u > .44) still();
      } else { const u = blow(t, clip.hit, 3, 4, .95, .10); if (u > .4) guard(3, .4); } break;
    case 'shoot': { const u = t - clip.hit; if (off) { if (u < 0) { const q = sm(0, .15, t); o.cell = 3; o.lean = f * .05 * q; o.dx = -f * .1 * k * q; } else if (u < .42) { const q = jab(u, .3); o.cell = 4; o.dx = -f * .17 * k * q; o.lean = f * .06 * q; } else still(); break; }      // 활 든 장수: 당겼다가 놓고 뒤로 조금 밀린다
      if (t < .06) still(); else if (u < 0) { o.cell = 6; o.lean = f * .035 * sm(.06, .3, t); } else if (u < .34) { o.cell = 7; const q = jab(u, .26); o.dx = -f * .12 * k * q; o.lean = f * .05 * q; } else still(); break; }
    case 'hit': { const q = max(0, 1 - t / .44) ** 1.6; if (foot) { if (t < .32) o.cell = 8; else guard(bow ? 0 : 6); } else if (t < .38) o.cell = off ? 6 : 5; o.lean = f * (foot ? .10 : .07) * q + sin(t * 27) * .05 * q; o.sy = 1 - .03 * q; break; }      // 처음 젖혀지는 것은 jolt가 맡고, 여기서는 비틀거린다
    case 'thrown': {                                          // 공중에서 몸 가운데를 축으로 돈다. 셋에 하나는 한 바퀴를 돈다
      const c = foot ? 9 : 6, spin = R1 < .6 ? min(TAU, t * (10 + 5 * R2)) : 1.15 * sm(0, .3, t) + .16 * sin(T * 8 + R0 * 6), a = f * spin, mx = f * S.mid[c][0] * H, my = S.mid[c][1] * H; o.cell = c; o.lean = a; o.dx = mx * (1 - cos(a)) + my * sin(a); o.up = my - mx * sin(a) - my * cos(a) - S.low[c] * H; break;
    }
    case 'down': { const a = .25, b = .41, w = t < a ? sin(t / a * Math.PI) * (.30 + .2 * R2) : t < b ? sin((t - a) / (b - a) * Math.PI) * .10 : 0; o.cell = foot ? 10 : 7; o.sy = t < .06 ? .66 : t < a ? 1.05 : .84 + .16 * sm(a, b, t); o.up = w * k; o.dx = -f * .5 * k * (1 - (1 - min(1, t / b)) ** 2); o.lean = f * ((R1 - .5) * .1 + w * .5); break; }      // 떨어져 크게 한 번, 작게 한 번 튀며 미끄러진다
    case 'rise': o.dx = -f * .5 * k * (1 - sm(.05, .4, t)); if (t < .16) o.cell = foot ? 10 : 7; else if (t < .38) { const q = (t - .16) / .22; o.cell = foot ? 8 : 5; o.lean = f * .42 * (1 - q); o.sy = .84 + .16 * q; } else { still(); o.sy = .93 + .07 * sm(.38, .52, t); } break;
    case 'cheer': { const u = (t * 1.45 + R0) % 1, h = max(0, sin(u * TAU)); if (off) { if (t < 1.25) { o.cell = 8; o.lean = f * .03 * sin(t * 5); o.up = max(0, sin(min(1, t / .32) * Math.PI)) * .2 * k; } else still(); break; } o.cell = foot ? 11 : 8; o.up = h * (foot ? .3 : .16) * k; o.sy = .955 + .06 * h; o.lean = .05 * sin(t * 3.1 + R1 * TAU); break; }
    case 'rear': o.cell = 8; break;
    // 무장기의 몸짓. 치는 순간(t=0)에 이미 휘두른 자세이고, 곧 다음을 위해 다시 당긴다
    case 'rush': o.cell = t < .05 ? 2 : 3; o.lean = -f * .13 * sm(0, .06, t); o.dx = -f * .2 * k * sm(0, .08, t); o.up = Math.abs(sin(t * 17)) * .16 * k; break;
    case 'leap': if (t < .07) { o.cell = 2; o.sy = .93; } else { o.cell = 8; o.sy = 1.02; } break;
    case 'land': { const q = jab(t, .3); o.cell = t < .46 ? 5 : 0; o.sy = 1 - .2 * q; o.dx = f * .7 * k * q; o.lean = -f * .13 * q; break; }
    case 'blow1': case 'blow2': case 'blow3': case 'blowx': {
      const big = name === 'blowx', two = big || name === 'blow2', q = jab(t + .03, big ? .5 : .24), hold = big ? .46 : .2; if (t < hold) { o.cell = two ? 5 : 4; o.dx = f * (big ? 1.5 : name === 'blow3' ? 1.35 : 1) * k * q; o.lean = -f * (big ? .17 : .1) * q; o.sy = 1 + (name === 'blow3' ? -.04 : .035) * q; if (two) o.up = max(0, sin(min(1, (t + .05) / .16) * Math.PI)) * .3 * k; }
      else if (big) still(); else { const w = sm(hold, hold + .12, t); o.cell = 3; o.dx = -f * .16 * k * w; o.lean = f * .06 * w; } break;
    }
    case 'lift': { const q = sm(0, .16, t); o.cell = 8; o.sy = .94 + .08 * q; o.lean = f * .06 * q; break; }
    case 'held': o.cell = 6; o.lean = f * (1.15 * sm(0, .26, t) + .07 * sin(T * 31)); o.dx = f * .5 * k * sm(0, .26, t); break;
    case 'slam': if (t < .4) { o.cell = 7; o.sy = .7 + .3 * sm(0, .16, t); o.up = t < .26 ? sin(t / .26 * Math.PI) * .5 * k : 0; } else if (t < .6) { o.cell = 6; o.lean = f * .1 * (1 - sm(.4, .6, t)); } else still(); break;
    case 'dash': o.cell = 2; o.lean = -.09 * f; o.up = .1 * k; o.free = 1; o.glow = .55 * (1 - sm(.4, .667, t)); break;
    case 'cast': { const u = t - CAST; if (u < 0) { const q = sm(0, CAST, t); o.cell = 3; o.lean = f * .05 * q + sin(T * 40) * .012 * q; o.dx = -f * .22 * k * q; o.glow = .35 + .65 * q; o.grow = 1 + .07 * q; } else if (u < .7) { const q = jab(u, .5); o.cell = 4; o.dx = f * 1.05 * k * q; o.lean = -f * .08 * q; o.free = 1; o.glow = min(1, (.7 - u) * 2.4); o.grow = 1 + .07 * (1 - sm(.2, .7, u)); } else still(); break; }
    default: {                                               // die1~3, fall
      if (foot) { const stay = name === 'die2' ? .2 : 0; if (t < stay) { o.cell = 8; o.lean = f * (.1 + .05 * sin(t * 40)); o.dx = -f * .1 * k; } else drop(t - stay, name === 'die3'); }
      else if (off) { if (t < .24) { const q = t / .24; o.cell = 6; o.lean = f * .16 * q; o.dx = -f * .4 * k * q; } else { const q = sm(.24, .5, t); o.cell = 7; o.dx = -f * .4 * k; o.sy = .9 + .1 * q; o.lean = f * .02 * sin(T * 1.4); o.dim = 1 - .28 * sm(.4, 2.5, t); } }
      else { o.old = sm(1.5, 9, t); if (t < .4) { const q = t / .4; o.cell = 6; o.lean = f * .2 * q * q; o.dx = -f * .35 * k * q; o.up = sin(q * Math.PI) * .22 * k; } else { const u = t - .4; o.cell = 7; o.dx = -f * .35 * k; o.sy = .78 + .22 * sm(0, .18, u); o.up = u < .22 ? sin(u / .22 * Math.PI) * .1 * k : 0; } }
    }
  }
  return o;
}
