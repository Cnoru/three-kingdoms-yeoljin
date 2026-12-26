// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 기병 무리. 한 사람이 자세 두 줄(말, 기수)과 몸 두 벌(말, 기수와 창)을 쓴다. index.js가 look.json의 units.cav를 보고 부른다. 쓰는 법과 재는 법은 notes/cav.md
//   const horde = cavalry(B);  horde.put(기수 한 벌, 말 한 벌, …putMounted와 같은 값);  horde.adopt(새 번호, 옛 번호)
// 규칙의 기병은 부딪칠 때 12m/s로 달리고, 붙어 싸우는 동안에는 보는 쪽과 상관없이 1m/s쯤으로 떠밀린다. 그대로 그리면 말이 얼음 위처럼 미끄러진다. 그래서
//   빨리 갈 때   규칙의 자리에 그대로 서고, 몸은 가는 쪽을 따라 돈다. 발굽은 나아간 거리로 놀린다
//   느릴 때      그 자리에 서 있다가, 규칙의 자리가 한 발(NEAR)쯤 멀어지면 그쪽으로 걸어가 다시 선다. 앞이면 걷고, 뒤면 뒷걸음, 옆이면 옆걸음(sideL sideR)을 친다. 치거나 맞는 동안에는 발을 떼지 않는다
//   되돌아설 때  규칙은 0.3초 만에 거꾸로 달린다. 말은 서서 발을 옮겨 디디며 돌고(rb 1), 제 힘으로 빨라져 규칙의 자리를 따라잡는다(rb 2). 서 있다가 갑자기 달릴 때도 rb 2로 떠난다
//   제자리에서   turnL turnR(90도) veerL veerR(45도)로 발을 옮겨 디디며 돈다. 그 전에는 기수의 허리와 말의 목만 돈다
// 말의 왼쪽이 화면을 보면 기수는 창을 왼손에 쥔 동작(이름M)을 한다. 창이 말에 가리지 않는다
import { LIST, JOLT } from '../chars/motion.js';
import { UNIT } from '../chars/index.js';
import { SIZE, RIDER } from './index.js';
import { qmul, qaxis } from './data.js';

const { PI, sin, cos, abs, min, max, hypot, atan2, floor, exp, sign, round } = Math, TAU = PI * 2, DEG = PI / 180, N = 4200, NONE = [0, 0, 0, 0], ZERO = [0, 0], OLD = [.42, .36, .3];
const wrap = a => { a = (a + PI) % TAU; return a < 0 ? a + PI : a - PI; }, fr = v => v - floor(v), cl = (v, a, b) => v < a ? a : v > b ? b : v, sm = (a, b, v) => { v = cl((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
// 걸음마다 [한 바퀴(초), 그때의 땅 속도(세계 m/s)]. tools/moves-cav.mjs와 같아야 한다
export const GAIT = { walk: [.9, 3.3], gallop: [.76, 5.94], charge: [.44, 11.8], side: [16 / 30, 1.25] };
const AHEAD = 0, BACK = 1, LEFT = 2, RIGHT = 3, BEGIN = [0, .48, .3, .7], TOPV = [4.4, 1.9, 2.1, 2.1], AXIS = [0, PI, PI / 2, -PI / 2];      // 느린 걸음의 네 갈래. BEGIN 선 자세에 가장 가까운 위상(여기서 떼고 여기서 멈춘다. moves-cav.mjs가 알려 준다), TOPV 가장 빠를 때(m/s), AXIS 몸에서 본 쪽
const STAND = 0, WALK = 1, GALLOP = 2, CHARGE = 3, GN = ['idle', 'walk', 'gallop', 'charge'], UP = [0, 0, 4.6, 8.8], DOWN = [0, 0, 3.7, 7.6];      // 걸음을 올리고 내리는 빠르기(m/s). 사이를 두어 오르내리지 않는다
const NEAR = .55, FAST = 3.1, LOOSE = 1.5, QUARTER = PI / 2, SPIN = 2.9, BACKWARD = 72 * DEG, WHIRL = 5.2, FARTHER = 3.4, STRIDE = { walk: .9 * 3.3, gallop: .76 * 5.94, gallop2: .76 * 5.94, charge: .44 * 11.8, charge2: .44 * 11.8 };    // BACKWARD 가는 쪽이 몸에서 이보다 벌어지면 서서 돈다, WHIRL 그때 도는 빠르기, FARTHER 그동안 비켜 그려도 되는 거리, STRIDE 한 바퀴에 나아가는 길이(m), NEAR 이만큼 멀어지면 걷기 시작한다, FAST 이보다 빠르면 규칙의 자리를 그대로 따른다, LOOSE 비켜 그려도 되는 가장 먼 거리(m), SPIN 제자리에서 도는 빠르기(라디안/초. 규칙의 병사는 3까지 돈다)
const FIGHT = new Set(['ready', 'brace', 'attack1', 'attack2', 'shoot', 'hit']), LEAD = new Set(['ready', 'brace', 'attack1', 'attack2', 'shoot', 'hit', 'fall', 'rise', 'cheer']);
// 창이 아닌 것을 든 기수(K.set. index.js의 SADDLE): 창 기병의 동작 이름 → 그 갈래의 이름들(여럿이면 사람마다 다르게). 말에 앉은 장수의 동작을 빌린다. 여기 없는 것(쓰러지기, 일어나기, 함성)은 창 기병의 것을 쓴다
const OWN = { one: { idle: ['idle'], ready: ['idle'], brace: ['idle'], walk: ['walk'], gallop: ['gallop', 'lope'], charge: ['flee', 'gallop'], attack1: ['attack1', 'attack3'], attack2: ['attack2', 'attack3'], hit: ['hit'], turnL: ['turnL'], turnR: ['turnR'] }, obow: { idle: ['idle'], ready: ['idle'], brace: ['idle'], walk: ['walk'], gallop: ['gallop', 'lope'], charge: ['flee', 'gallop'], attack1: ['attack1'], attack2: ['attack2', 'attack3'], shoot: ['shoot'], hit: ['hit'], turnL: ['turnL'], turnR: ['turnR'] } };

export function cavalry(B) {
  const cs = B.cs, C = B.C, F = () => new Float32Array(N), I = () => new Int8Array(N), O = () => new Array(N).fill(null), man = B.rigs.man.clips, nag = B.rigs.horse.clips; if (!man['cav:idle'] || !nag['cav:idle']) return null;
  // yaw 말 몸이 보는 쪽, w 도는 빠르기, ox oz 규칙의 자리에서 비켜난 만큼, gp 걸음의 위상, g 걸음, tw 허리, bd 말 목, tn 제자리에서 도는 중(+1 왼쪽, -1 오른쪽), tp 그 위상, tk 섞는 정도, te 돌기를 마치는 중, ta 90도인가 45도인가, bk 느린 걸음의 갈래(앞 뒤 왼 오른), md 그 갈래로 지난 초, gj 이번에 위상이 뛴 만큼, hd 창을 쥔 손(1 왼손), st 서서 어긋난 채 지난 초
  const S = { yaw: F(), w: F(), ox: F(), oz: F(), gp: F(), g: I(), bk: I(), tw: F(), bd: F(), tn: I(), tp: F(), tk: F(), ta: F(), hd: I(), st: F(), md: F(), gj: F(), te: I(), on: I(), sp: F(), low: F(), lean: F(), foe: F().fill(99), slip: F(), rb: I(), u: F(), lim: F(), rt: F() };
  // 동작 두 겹(사람 m, 말 h): 지금 것과 앞 것, 앞 것의 시각, 남은 정도, 섞는 길이
  // co po는 그 동작의 위상이 gp에서 어긋난 만큼. 걸음을 새로 떼면 gp는 BEGIN으로 뛰지만, 사라져 가는 앞 걸음은 제 위상을 그대로 이어 간다
  const M = { c: O(), t: F(), p: O(), pt: F(), k: F(), b: F().fill(.15), co: F(), po: F() }, H = { c: O(), t: F(), p: O(), pt: F(), k: F(), b: F().fill(.15), co: F(), po: F() };
  const clips = new Map(), of = (R, n) => { let c = clips.get(R === man ? 'm' + n : 'h' + n); if (c === undefined) { const q = R['cav:' + n] || R === nag && n === 'shoot' && R['off:shoot'] || null; c = q && { q, n, gait: /^(walk|gallop|charge|side)/.test(n) ? 1 : 0, loop: q.loop }; clips.set(R === man ? 'm' + n : 'h' + n, c); } return c; };
  // 그 무기 갈래의 동작. n은 창 기병의 이름(idle2 attack1b attack1G …), hand는 'M'이면 왼손에 든 것. 없으면 null
  const kin = (set, n, hand) => { if (!OWN[set]) return null; const key = set + ' ' + n + hand; let c = clips.get(key); if (c === undefined) { const m = /^(attack\d|[a-zA-Z]+?)([23bG]?)$/.exec(n), L = m && OWN[set][m[1]], at = m && L ? L[(m[2] === '3' ? 2 : m[2] && m[2] !== 'G' ? 1 : 0) % L.length] : '', q = at && man[set + ':' + at + hand] || null; c = q && { q, n, gait: /^(walk|gallop|charge|side)/.test(n) ? 1 : 0, loop: q.loop }; clips.set(key, c); } return c; };
  const pick = (L, r) => L[floor(r * L.length)] || L[0], IDLE = ['idle', 'idle', 'idle2', 'idle3'], READY = ['ready', 'ready', 'ready2'], RIDE = ['gallop', 'gallop2', 'gallop3'], RUSH = ['charge', 'charge2', 'charge2', 'charge3'], LEVEL = ['charge', 'charge', 'charge', 'charge3'], STEP = ['walk', 'walk', 'walk2'], ONE = ['attack1', 'attack1b'], TWO = ['attack2', 'attack2', 'attack2b'];
  let clock = 0, frame = -1; const out = { nr: -1 }, Q2 = [0, 0, 0, 1];
  // 한 겹을 이어 간다. 동작이 바뀌면 앞 자세에서 b초 동안 섞는다. 두 겹뿐이므로, 섞는 중에 또 바뀌면 자세가 튄다. 그래서
  //   되돌아가는 것이면 섞던 것을 거꾸로 돌리고, 급하지 않으면 섞기가 끝날 때까지 기다리고, 급하면(must: 치기 맞기 쓰러지기) 둘 가운데 더 많이 보이던 쪽에서 섞는다
  const track = (T, i, c, t, b, dt, jump, must) => {
    const was = T.c[i]; let k = T.k[i];
    if (jump || !was) { T.p[i] = null; T.k[i] = 0; } else if (was !== c || !c.loop && t < T.t[i] - .12) {
      if (k > 0 && T.p[i] === c && c.loop) { const o = T.po[i]; T.po[i] = T.co[i]; T.co[i] = o; T.p[i] = was; T.pt[i] = T.t[i]; T.k[i] = 1 - k; T.b[i] = b; }
      else if (k > .06 && !must) { T.k[i] = max(0, k - dt / T.b[i]); T.pt[i] += dt; T.t[i] += dt; return; }
      else { if (k < .5 || !T.p[i]) { T.p[i] = was; T.pt[i] = T.t[i]; T.po[i] = T.co[i]; } else T.pt[i] += dt; T.co[i] = 0; T.k[i] = 1; T.b[i] = b; }
    } else if (k > 0) { T.k[i] = max(0, k - dt / T.b[i]); T.pt[i] += dt; } T.c[i] = c; T.t[i] = t;
  };
  // 걸음의 시각은 위상에서, 되풀이하는 동작은 시계에서, 몸짓은 제 시각에서 나온다
  const when = (c, t, gp, r0) => c.gait ? fr(gp + 2) * c.q.dur : c.loop ? clock + r0 * c.q.dur : t;

  // ── 말이 서는 자리와 도는 쪽을 한 프레임 나아가게 한다
  const drive = (i, x, z, aim, name, dt, r0, bow) => {
    const vx = B.vx[i], vz = B.vz[i], v = hypot(vx, vz), hot = FIGHT.has(name), down = name === 'fall' || name === 'rise'; let { yaw, w, ox, oz, gp, g, bk, tn, tp } = { yaw: S.yaw[i], w: S.w[i], ox: S.ox[i], oz: S.oz[i], gp: S.gp[i], g: S.g[i], bk: S.bk[i], tn: S.tn[i], tp: S.tp[i] }, go = 0, rb = S.rb[i], u = S.u[i];      // ox oz: 그린 자리 - 규칙의 자리
    ox -= B.raw2[0] * dt; oz -= B.raw2[1] * dt;                                 // 규칙의 자리가 움직인 만큼 뒤처졌다가 아래에서 제 걸음으로 따라간다
    const run = v > FAST || g >= GALLOP && v > DOWN[2], ev = wrap(atan2(-(vz - oz * 1.6), vx - ox * 1.6) - yaw); S.rt[i] += dt;      // ev: 몸에서 본 가야 할 쪽
    if (down || hot || rb && S.rt[i] > 2.5) rb = 0; else if (rb !== 1 && v > 2.2 && abs(ev) > BACKWARD) { rb = 1; S.rt[i] = 0; } else if (!rb && run && (bk ? 0 : u) < v - 1.4) { rb = 2; S.rt[i] = 0; } else if (rb === 1 && v < 1 && hypot(ox, oz) < NEAR) rb = 0;
    if (down) { const e = exp(-dt * 3); ox *= e; oz *= e; w = 0; g = STAND; if (tn) S.te[i] = 1; }
    else if (rb === 2) {                                                        // 제 힘으로 빨라져 따라잡는다
      const c = cos(yaw), sn = sin(yaw), f = -ox * c + oz * sn, r = -ox * sn - oz * c, goal = cl(vx * c - vz * sn + f * 2.6, 0, v + 5.5), top = u > 7 ? 3.4 : 4.4; u += cl(goal - u, -38 * dt, 30 * dt); w += (cl(ev * 6, -top, top) - w) * (1 - exp(-dt * 12)); yaw += w * dt;
      const st = u * dt, sl = cl(r * (1 - exp(-dt * 4)), -.2 * st, .2 * st), q = max(u, v); ox += c * st + sn * sl; oz += -sn * st + c * sl; go = u; bk = 0; S.st[i] = 0; if (tn) S.te[i] = 1; g = q > (g >= CHARGE ? DOWN[3] : UP[3]) ? CHARGE : q > (g === WALK ? UP[2] : 2.6) ? GALLOP : WALK;
      if (abs(f) < .25 && abs(r) < .3 && abs(ev) < .3 && abs(u - v) < 1.5 || v < 1.2 && hypot(ox, oz) < .6) rb = 0;
    }
    else if (run && !rb) {                          // 달린다: 몸은 가는 쪽으로. 벌어진 틈은 곧 메운다
      const to = atan2(-vz, vx), e = wrap(to - yaw), top = v > 7 ? 3.4 : 4.4; g = v > (g >= CHARGE ? DOWN[3] : UP[3]) ? CHARGE : v > (g >= GALLOP ? DOWN[2] : UP[2]) ? GALLOP : WALK; bk = 0; if (tn) S.te[i] = 1;
      w += (cl(e * 6, -top, top) - w) * (1 - exp(-dt * 12)); yaw += w * dt; const f = exp(-dt * 4); ox = (ox + B.raw2[0] * dt) * f; oz = (oz + B.raw2[1] * dt) * f; go = v; S.st[i] = 0;
    } else {
      if (rb) { g = STAND; u *= exp(-dt * 14); ox += cos(yaw) * u * dt; oz -= sin(yaw) * u * dt; } const c = cos(yaw), sn = sin(yaw), f = -ox * c + oz * sn, r = -ox * sn - oz * c, vf = vx * c - vz * sn, vr = vx * sn + vz * c, d = hypot(ox, oz), pf = f + vf * .35, pr = r + vr * .35, ph = atan2(-pr, pf), busy = name.startsWith('attack') || name === 'hit' || name === 'shoot', want = rb ? yaw + ev : hot || d < .9 && v < 1.6 ? aim : atan2(-(vz - oz * 1.5), vx - ox * 1.5);      // f r: 규칙의 자리까지 몸에서 본 앞과 오른쪽, ph: 그쪽의 각, want: 몸이 보고 싶은 쪽(싸우지 않고 멀리 갈 때는 가는 쪽)
      S.md[i] += dt; if (g >= GALLOP) { g = WALK; bk = AHEAD; }
      const choose = () => { const a = abs(ph); return v > 2.3 || !hot && (v > 1.7 || d > 1.2) ? AHEAD : a < 48 * DEG ? AHEAD : a > 132 * DEG ? BACK : ph > 0 ? LEFT : RIGHT; };
      if (!g && !rb && !tn && d > NEAR && !(busy && d < 1.15)) { const m = choose(); if (m !== AHEAD || abs(ph) < 62 * DEG || v > 2.3) { g = WALK; bk = m; u = 0; S.gj[i] += gp - BEGIN[m]; gp = BEGIN[m]; S.md[i] = 0; } }
      if (g) {
        let along = [f, -f, -r, r][bk], va = [vf, -vf, -vr, vr][bk]; if (S.md[i] > .45 && abs(wrap(ph - AXIS[bk])) > 72 * DEG && d > .2) { const m = choose(); if (m !== bk) { u = 0; if ((m > 1) !== (bk > 1)) { S.gj[i] += gp - BEGIN[m]; gp = BEGIN[m]; } bk = m; S.md[i] = 0; along = [f, -f, -r, r][bk]; va = [vf, -vf, -vr, vr][bk]; } }
        // 거의 다 왔으면 발이 모이는 때를 골라 선다
        const near = along < .05 && va < .5; if (near && (min(abs(wrap((gp - BEGIN[bk]) * TAU)), abs(wrap((gp - BEGIN[bk] - (bk > 1 ? .4 : .5)) * TAU))) < .5 || along < -.10)) { g = STAND; S.st[i] = 0; }
        else {
          go = min(cl(va * .95 + along * 1.8, bk > 1 ? .55 : .8, TOPV[bk]), max(u, .5) + 8 * dt); const e = wrap(want - yaw), top = bk ? .5 : cl(.35 + go * .5, .6, 1.9), lim = near ? 0 : top; w += (cl(e * 3, -lim, lim) - w) * (1 - exp(-dt * 9)); yaw += w * dt;
          const st = go * dt, off = bk > 1 ? f : r, sl = cl(off, -.10 * dt, .10 * dt), [mf, mr] = bk === 0 ? [st, sl] : bk === 1 ? [-st, sl] : bk === 2 ? [sl, -st] : [sl, st]; ox += c * mf + sn * mr; oz += -sn * mf + c * mr; S.slip[i] += abs(sl);
        }
      } else {
        // 서 있다: 허리와 목으로 모자라거나 어긋난 채 오래 지나면 발을 옮겨 돈다. 도는 쪽이 뒤집히면 하던 것을 마치고(자세가 거의 풀린 뒤) 새로 돈다
        const e = wrap(want - yaw), a = abs(e); S.st[i] = a > 20 * DEG ? S.st[i] + dt : 0; if (rb) { const o = e > 0 ? 1 : -1; if (!tn || S.te[i] && (tn === o || S.tk[i] < .3)) { if (tn !== o) tp = 0; tn = o; S.ta[i] = a > 66 * DEG ? QUARTER : QUARTER / 2; S.te[i] = 0; } } else if (!tn && !S.tn[i] && (a > (hot ? 46 : 34) * DEG || S.st[i] > (hot ? 1.1 : .55) + r0 * .5) && !(busy && a < 80 * DEG)) { tn = e > 0 ? 1 : -1; tp = 0; S.ta[i] = a > 66 * DEG ? QUARTER : QUARTER / 2; S.te[i] = 0; }
        if (tn && !S.te[i]) {
          const left = e * tn > 0 || a > 2.6 ? a : 0, top = (rb ? WHIRL : SPIN * (hot ? 1.15 : 1)) * min(1, .25 + left * 2.2); w += (tn * top - w) * (1 - exp(-dt * 14)); const q = min(left, abs(w) * dt); yaw += tn * q;
          const rest = max(.02, left), n = max(1 - fr(tp), round(rest / S.ta[i] + fr(tp)) - fr(tp)), k = cl(n * S.ta[i] / rest, .7, 1.7); tp += q / S.ta[i] * k; if (rb && left < 34 * DEG) { rb = 2; S.te[i] = 1; w *= tn; } else if (left < 1.5 * DEG) { S.te[i] = 1; w = 0; }
        } else w *= exp(-dt * 10);
      }
    }
    const far = hypot(ox, oz), lim = S.lim[i] = rb ? FARTHER : max(LOOSE, S.lim[i] - dt * 3); if (far > lim) { ox *= lim / far; oz *= lim / far; }
    if (g) { const [dur, sp] = g === WALK && bk > 1 ? GAIT.side : GAIT[GN[g]]; let L = dur * sp; if (H.k[i] > 0 && H.p[i] && bk < 2) { const k = H.k[i]; L = max(L * .3, L + ((STRIDE[H.p[i].n] || 0) - L) * k * k * (3 - 2 * k)); } gp = fr(gp + (g === WALK && bk === BACK ? -1 : 1) * dt * cl(go / L * dur, .25, 1.75) / dur + 1); if (tn) S.te[i] = 1; }
    const on = tn && !S.te[i]; S.tk[i] += ((on ? 1 : 0) - S.tk[i]) * (1 - exp(-dt * (on ? 18 : 13))); S.yaw[i] = wrap(yaw); S.w[i] = w; S.ox[i] = ox; S.oz[i] = oz; S.gp[i] = gp; S.g[i] = g; S.bk[i] = bk; if (tn && S.te[i] && S.tk[i] < .03) { tn = 0; S.te[i] = 0; } S.tn[i] = tn; S.tp[i] = tp; S.sp[i] = v; S.rb[i] = rb; S.u[i] = rb ? u : go; S.lean[i] += (cl(-w * v * .034, -.24, .24) - S.lean[i]) * (1 - exp(-dt * 6));
    // 허리와 말의 목: 창을 쥔 쪽으로는 많이, 말 목이 막는 쪽으로는 조금
    const e = wrap(aim - S.yaw[i]), k = 1 - exp(-dt * 8), L = S.hd[i], fight = hot ? 1 : g >= GALLOP ? .4 : .55, tw = down ? 0 : cl(e, bow || !L ? -72 * DEG : -20 * DEG, bow || L ? 72 * DEG : 20 * DEG) * fight; S.tw[i] += (tw - S.tw[i]) * k; S.bd[i] += ((down ? 0 : cl(e * .4 + w * .16, -.5, .5)) - S.bd[i]) * k; return go;
  };
  const reset = (i, yaw) => { S.yaw[i] = yaw; S.w[i] = S.ox[i] = S.oz[i] = S.tw[i] = S.bd[i] = S.tk[i] = S.st[i] = S.lean[i] = S.low[i] = S.rb[i] = S.u[i] = S.lim[i] = 0; S.g[i] = S.bk[i] = S.tn[i] = S.te[i] = 0; S.md[i] = 9; S.gj[i] = M.co[i] = M.po[i] = H.co[i] = H.po[i] = 0; S.gp[i] = fr(i * .618); S.foe[i] = 99; S.on[i] = 1; M.c[i] = H.c[i] = null; };
  // 가장 가까운 적까지의 거리(turn-foot.js가 창병에게 세는 것을 빌린다). 한 사람에게 1초에 네다섯 번
  const near = i => { const f = B.foot, r = f.round; if (!r?.grid || !f.near || i >= r.n || r !== B.foot.round) return 99; if ((frame + i) % 13 === 0 && r.x[i] !== undefined) { try { f.near(r, i); } catch { f.foe[i] = 99; } } return f.over ? 99 : f.foe[i]; };

  const far = [165, 100];      // 화면에서 기수의 키가 이만큼(1440 높이 기준 점) 넘으면 가까운 몸, 보통 몸. 먼 몸은 고삐와 갈기 끝만 빠져 100점에서도 가리기 어렵고, 기병은 사람과 말 둘이라 보병(72)보다 일찍 바꾼다. 재는 도구(tools/cav-cost.mjs)가 바꿔 본다
  return {
    S, M, H, far, put(K, G, kind, horse, x, y, z, yaw, scale, clipA, tA, clipB, tB, mix, hClip, hT, team, flash, fade, seed, hClipB, hTB, hMix) {
      const A = LIST[clipA], Bc = LIST[clipB], h = LIST[hClip]; let { who, aim, air, tint, mark, glow, wet, tone, jh, jp, hurtA } = cs; cs.who = cs.aim = cs.hurtA = undefined; cs.air = 0; cs.tint = cs.glow = NONE; cs.mark = ZERO; cs.wet = cs.tone = 0; cs.jh = 9; if (!A) return -1; if (B.frame !== frame) { frame = B.frame; clock += B.dt; }
      const s = seed > 1 ? seed / 255 : seed, r0 = fr(s * 97.31), r1 = fr(s * 53.17 + .37), r2 = fr(s * 193.7 + .71), r3 = fr(s * 71.9 + .19), dt = B.dt, size = SIZE.cav * scale * (.95 + .10 * r0), i = who >= 0 && who < N ? who : -1, name = A.name, V = C.U.uView.value, dead = name === 'fall', set = K.set || 'cav', blow = name === 'shoot' || name.startsWith('attack');
      let lean = 0, pitch = 0, twist = 0, bend = 0, L = 0, ma, mt, mb = null, mbt = 0, mk = 0, ha, ht, hb = null, hbt = 0, hk = 0, tc = null, tt = 0, tk = 0, mc = null, vx = 0, vz = 0, w = 0;
      if (i >= 0) {
        const to = aim ?? yaw, jump = B.move(i, x, z, to, dt) || !S.on[i]; if (jump) { reset(i, to); S.hd[i] = sin(to) * V.x + cos(to) * V.z < 0 ? 1 : 0; } if (dt > 0 && !jump) drive(i, x, z, to, name, min(dt, .1), r0, set === 'obow'); yaw = S.yaw[i]; const g = S.g[i], still = !g, fast = g >= GALLOP;
        // 화면을 보는 옆구리의 손에 창을 쥔다. 치는 동안과 쓰러진 뒤에는 바꾸지 않는다
        const vis = sin(yaw) * V.x + cos(yaw) * V.z; if (!dead && name !== 'rise' && !blow && (S.hd[i] ? vis > .24 : vis < -.24)) S.hd[i] ^= 1; L = S.hd[i]; const hand = L ? 'M' : '';
        const foe = fast ? near(i) : 99; S.low[i] = fast && (foe < 26 || name === 'ready' || name === 'brace') ? 1 : 0;
        // 기수
        let n = name, b = .16; if (dead || name === 'rise' || name === 'cheer') b = dead ? .07 : .16; else if (name === 'hit') { n = fast ? 'hitG' : 'hit'; b = .05; } else if (name === 'attack1' || name === 'attack2') { n = fast ? name + 'G' : pick(name === 'attack1' ? ONE : TWO, r1); b = .07; } else if (name === 'shoot') b = .07;
        else if (g === CHARGE) { n = pick(S.low[i] ? LEVEL : RUSH, r3); b = .3; } else if (g === GALLOP) { n = S.low[i] ? 'gallop2' : pick(RIDE, r3); b = .26; } else if (name === 'ready') { n = pick(READY, r3); b = .18; } else if (name === 'brace') n = 'brace'; else if (g) { n = pick(STEP, r3); b = .2; } else { n = pick(IDLE, r2); b = .28; }
        // 말: 서 있으면 기수의 짝, 아니면 걸음
        let hn = still ? n.replace(/b$/, '') : GN[g]; if (dead || name === 'rise') hn = name + hand; else if (g === WALK && S.bk[i] > 1) hn = S.bk[i] === LEFT ? 'sideL' : 'sideR'; else if (!still) hn = g >= GALLOP && r2 > .5 ? hn + '2' : hn; const a = kin(set, n, hand) || of(man, n + hand) || of(man, n) || of(man, 'idle'), tm = !a.loop && a.q.hit && A.hit ? max(0, tA + a.q.hit - A.hit) : tA, q = of(nag, hn) || of(nag, hn.replace(/[23M]$/, '')) || of(nag, 'idle');
        const must = dead || name === 'rise' || name === 'hit' || blow && tA < .2; if (S.gj[i]) { const j = S.gj[i]; S.gj[i] = 0; for (const T of [M, H]) { T.co[i] = fr(T.co[i] + j + 2); T.po[i] = fr(T.po[i] + j + 2); } } track(M, i, a, tm, b, dt, jump, must); track(H, i, q, name === 'shoot' ? tm : tA, dead ? .1 : blow ? .1 : .2, dt, jump, dead || still && must); const gp = S.gp[i]; ma = M.c[i].q; mt = when(M.c[i], M.t[i], gp + M.co[i], r0); if (M.k[i] > 0 && M.p[i]) { mb = M.p[i].q; mbt = when(M.p[i], M.pt[i], gp + M.po[i], r0); mk = M.k[i]; mk = mk * mk * (3 - 2 * mk); } ha = H.c[i].q; ht = when(H.c[i], H.t[i], gp + H.co[i], r0); if (H.k[i] > 0 && H.p[i]) { hb = H.p[i].q; hbt = when(H.p[i], H.pt[i], gp + H.po[i], r0); hk = H.k[i]; hk = hk * hk * (3 - 2 * hk); }
        if (S.tk[i] > .02 && S.tn[i]) { const t = S.tn[i] > 0 ? 'L' : 'R', big = S.ta[i] > 1, c = of(nag, (big ? 'turn' : 'veer') + t) || of(nag, 'turn' + t); if (c) { tc = c.q; tt = fr(S.tp[i] + .9999) * c.q.dur; tk = S.tk[i]; } if (name === 'idle') mc = (kin(set, 'turn' + t, hand) || of(man, 'turn' + t + hand))?.q || null; }
        lean = S.lean[i]; twist = S.tw[i]; bend = S.bd[i]; x += S.ox[i]; z += S.oz[i]; if ((S.ox[i] || S.oz[i]) && B.ground) y += B.ground(x, z) - B.ground(x - S.ox[i], z - S.oz[i]); if (B.foot.ex) { B.foot.ex[i] = -S.ox[i]; B.foot.ez[i] = -S.oz[i]; } if (dt > 0) B.wy[i] = S.w[i]; B.y0[i] = yaw + (L ? TAU : 0); vx = B.vx[i]; vz = B.vz[i]; w = S.w[i];
      } else {
        // 번호가 없는 사람(판이 끝난 뒤의 몸, 쓰러져 남은 몸): 받은 값 그대로 그린다. 왼손잡이였던 몸은 yaw에 2π가 더해져 있다
        L = yaw > PI + .001 ? 1 : dead ? 0 : sin(yaw) * V.x + cos(yaw) * V.z < 0 ? 1 : 0; const hand = L ? 'M' : '', gait = c => c?.name === 'gallop' ? 'gallop' : c?.name === 'walk' ? 'walk' : 'idle', n = LEAD.has(name) ? name : gait(h), hn = dead ? 'fall' + hand : gait(h); if (dead) { ma = of(man, 'fall' + hand).q; ha = (of(nag, hn) || of(nag, 'fall')).q; mt = ht = tA; } else { ma = (kin(set, n, hand) || of(man, n + hand) || of(man, 'idle')).q; ha = of(nag, hn).q; mt = LEAD.has(name) ? tA : hT; ht = hT; if (mix > .01 && Bc) { const bn = LEAD.has(Bc.name) ? Bc.name : gait(Bc); mb = (kin(set, bn, hand) || of(man, bn + hand) || of(man, 'idle')).q; mbt = tB; mk = mix; hb = of(nag, gait(Bc))?.q || null; hbt = hT; hk = hb ? mix : 0; } }
      }
      const D = B.seen(x, y + 1.6, z, 6); if (!D) return -1;
      // 맞은 몸: 힘이 뻗은 쪽으로 윗몸이 꺾인다
      let hx = 0, hz = 0, q = null; if (jh < JOLT) { const k = (jh < .05 ? 1 : exp((.05 - jh) * (10 - 3 * jp)) * cos((jh - .05) * 16)) * (.14 + .36 * jp), a = (hurtA ?? (cs.js < 0 ? PI : 0)) - yaw, fx = cos(a), fz = -sin(a); hx = fz * k * 1.1; hz = -fx * k * 1.1; q = qaxis(fz, 0, -fx, k * .16); }
      let R = B.root(yaw, lean, pitch); if (q) R = qmul(R, q, Q2); const nr = C.row(1, ha, ht, hb, hbt, hk, tc, tt, tk, 1, -1, bend, 0, 0, R, x, y, z, size, s), mr = nr < 0 ? -1 : C.row(0, ma, mt, mb, mbt, mk, mc, tt, mc ? tk : 0, 1, nr, twist, hx, hz, R, x, y, z, size, s); if (mr < 0) return -1;
      if (set === 'obow' && i >= 0 && name === 'shoot' && abs(tA - A.hit) < .15) { const p = B.where({ a: ma, ta: min(mt, ma.hit - .01), na: ha, nta: ht, tw: twist, q: R, x, y, z, s: size }, B.rigs.man.id.weapon_bow); if (p) { B.nockP.set(p, i * 3); B.nockT[i] = cs.clock; } }      // 시위를 놓는 순간의 활의 자리. 화살이 여기서 나간다(index.js의 loosed)
      const px = size * 1.72 * RIDER * B.k / D, lod = dead && tA > 2.6 ? 3 : (px > far[0] ? 0 : px > far[1] ? 1 : 2) + (dead && tA > 1.4 ? 1 : 0), old = dead ? sm(1.5, 9, tA) : 0, tn = tint[3] > 0 ? tint : OLD, tk2 = tint[3] > 0 ? tint[3] : .34 * old, dim = 1 - .42 * old, c = cos(yaw), sn = -sin(yaw), bx = -vx + sn * w * .5, bz = -vz - c * w * .5, bw = max(0, wet - air), coat = G.fig.has ? floor(r2 * .999 * G.fig.has.length) : 0;
      C.gone = dead ? tA : 0; C.put(G, lod, nr, x, y, z, y - air, size, s, bw, bx, 0, bz, coat, tn, tk2, glow, glow[3], cl((.44 + .18 * r1 + .2 * tone) * dim, 0, 1), fade, flash, team);
      C.gone = dead ? tA : 0; C.put(K, lod, mr, x, y, z, y - air, size, s, bw, bx, 0, bz, 0, tn, tk2, glow, glow[3], cl((.42 + .16 * r1 + .24 * tone) * dim, 0, 1), fade, flash, team);
      if (K.arms) { C.gone = dead ? tA : 0; C.put(K.arms, lod, mr, x, y, z, y - air, size, s, bw, bx, 0, bz, 0, tn, tk2, glow, glow[3], cl((.42 + .16 * r1 + .24 * tone) * dim, 0, 1), fade, flash, team); }
      C.disc(x, y - air, z, 1.2 * UNIT, mark[0], mark[1], (1 - .5 * min(1, air)) * fade); out.nr = nr; return mr;
    },
    adopt(to, from) { for (const T of [S, M, H]) for (const k in T) T[k][to] = T[k][from]; },
  };
}
