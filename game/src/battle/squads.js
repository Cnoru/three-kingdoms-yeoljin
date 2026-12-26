// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 대(隊, 부대): 병사 25명쯤의 판단. 대는 '틀'(앞줄 가운데 자리, 바라보는 쪽, 줄 간격)을 움직이고 병사는 그 틀의 제 자리를 지킨다.
// 두 편이 아직 멀 때는 짠 진 그대로 한 몸으로 나아가고, 가까워지면 대마다 맞설 적의 대를 하나씩 맡는다. 앞이 우리 대로 막혀 있으면 기다리지 않고 빈 길이나 넓은 옆으로 돌아 나가 적의 옆구리를 친다.
// 줄의 수와 간격과 모양은 진에 짠 그대로 지킨다. 좁은 길을 지날 때만 줄이고, 옆을 돌아보며 크게 돌았을 때만 풀린다.
import { TICK, TYPE, ST, U, K, GEO, D } from './const.js';
import { rand, gauss } from './rand.js';
import { aimBows } from './arrows.js';
import { GAPS, blockOf } from './plan.js';
import { mark, menChase, waits } from './flight.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const idealFiles = (n, type) => clamp(Math.round(Math.sqrt(n * (type === TYPE.CAV ? 1.3 : 1.6))), 2, 10);      // 짠 줄이 풀린 뒤에 서는 줄의 수
export const EVERY = 8;                       // 대가 판단하는 간격(tick)
const DT = EVERY * TICK;
export const LANES = 20, LANE = D / LANES;    // 폭 3.8m 길 20개로 전선을 본다
export const laneOf = z => clamp(Math.floor((z + D / 2) / LANE), 0, LANES - 1);
const SHARE = 16;                             // 이미 다른 대가 맡은 적은 이만큼(m) 더 멀게 친다
const ROOM = 1.3, ROW = 3, SNUG = 1.2;        // 길을 지날 때 우리 대와 띄우는 폭, 앞 대의 뒷줄과 띄우는 폭(m), 짠 진 그대로 서 있거나 나아갈 때 띄우는 폭

export class Squad {
  // 쓰는 값은 모두 여기서 만들어 둔다(나중에 더하면 계산이 느려진다). 소수가 될 값은 소수로 시작한다
  constructor(r, team, i, k, n, type, p) {
    const f = .5;
    const mv = p.ride ? TYPE.CAV : type; this.id = i < 10 ? team * 10 + i : team * 100 + 100 + i; this.team = team; this.i = i; this.k = k; this.idx = 0; this.n0 = n; this.n = n; this.type = type; this.mv = mv; this.mk = false; this.guest = false; this.t1 = 0; this.dir = team ? -1 : 1;      // type 무기, mv 걷는지 타는지(U의 차례), mk 장수를 겨누는 표적, guest 불려 나온 병사(t1에 사라진다)
    this.cx = f; this.cz = f; this.morale = 99.5; this.stamina = 99.5; this.exit = this.wait = this.ran = false; this.from = null; this.lend = false; this.haste = false; this.order = 'hold'; this.mod = null; this.mode = 'stand';
    this.hf = p.f + .001; this.hz = p.l + .001; this.F = p.F; this.fs = U.file[mv]; this.rs = U.rank[mv]; this.fsT = this.fs; this.rsT = this.rs;
    this.ax = f; this.az = f; this.ux = this.dir * .999999; this.uz = 1e-9; this.vx = f; this.vz = f; this.vf = f; this.vl = f;      // 틀
    this.files = Array.from({ length: p.F }, () => []);
    this.foff = new Float32Array(40); this.lead = new Float32Array(40); this.set = new Float32Array(40);   // 줄마다 앞사람이 틀보다 얼마나 나가 있나, 쐐기로 설 때 줄마다 물러선 폭
    // 짠 대열: shape 지금의 모양(0 줄지어, 1 쐐기, 2 둥글게)과 처음 짠 모양, row 지킬 줄의 수와 처음 짠 줄의 수, gap 간격, rs0 앞뒤 사이, R 원의 반지름, bent 크게 돌아서 풀렸나, body 진 전체와 한 몸으로 나아가는 중, arr 대열을 마지막으로 지었을 때의 수, calm 조용히 선 시간(초)
    this.shape = 0; this.shape0 = 0; this.row = p.F; this.row0 = p.F; this.gap0 = 1; this.gapK = 1.0001; this.rs0 = this.rs; this.R = f; this.bent = false; this.body = false; this.arr = n; this.stuck = 0; this.jam = 0; this.calm = f; this.thru = 0; this.past5 = 0; this.wayT = 0; this.wayZ = f; this.wayW = f; this.wayK = f;
    this.hx = this.dir * .999999; this.hz2 = 1e-9; this.goalZ = f; this.zc = f; this.zh = 36.5; this.near = false; this.follow = false; this.farOff = false; this.reachN = 60.5; this.edge = null; this.scare = 0; this.tightK = 1.0001; this.free = false; this.front = true; this.alert = false; this.tgt = null; this.aimS = null;
    this.cap = 1e9 + f; this.gap = 99.5; this.lagK = .999; this.loose = 1; this.fl = f; this.openK = f; this.spot = 0;
    this.eng = 0; this.engF = f; this.cF = 0; this.cE = 0; this.fo = f; this.fX = f; this.fZ = f; this.fN = 0; this.pA = f; this.pB = f; this.pN = 0; this.fightN = 0; this.fightX = f; this.fightZ = f; this.frontOff = f;
    this.mood = f; this.s0 = f; this.s1 = f; this.surge = 1.5; this.imp = f; this.press = f; this.atk = f; this.def = f; this.cdk = f; this.lossE = f; this.winE = f; this.fear = f; this.runT = f;
    this.give = f; this.giveT = -99; this.giveD = f; this.bal = f; this.chgT = -999; this.flk = f; this.storm = false; this.pend = []; this._x = f; this._z = f; this._m = 0; this._xx = f; this._zz = f; this._t = null;
    // 길 찾기: 돌아 나가는 길의 z(없으면 null), 그 폭의 절반, 다시 찾을 때, 이 대를 맡은 적 대의 수, 병사들이 차지한 폭의 절반(x, z), 발밑이 늦추는 배수, 옆걸음 빠르기
    this.hole = null; this.hw = f; this.holeT = 0; this.load = 0; this.ex = f; this.ez = f; this.drag = .999; this.latV = 1.75; this.sx = this.ux; this.sz = 1e-9; this.sortT = 0; this.chgK = 1.001; this.past = false; this.faceT = 0;
    this.q = null; this.x0 = f; this.x1 = f; this.z0 = f; this.z1 = f; this.shooting = false;      // q: 이 병종의 병사 힘(round.js의 rate)
    this.hunt = 0; this.huntX = f; this.huntZ = f; this.volley = 0; this.volGap = 0; this.volN = 0; this.aimX = f; this.aimZ = f; this.aimQ = f; this.sat = 0;
    for (const q of ['wayZ', 'wayW', 'wayK', 'R', 'calm', 'capV', 'vx', 'vz', 'vf', 'vl', 'openK', 'engF', 'fo', 'fX', 'fZ', 'pA', 'pB', 'fightX', 'fightZ', 'frontOff', 'mood', 's0', 's1', 'imp', 'lossE', 'winE', 'fear', 'give', 'giveD', 'bal', 'flk', 'runT']) this[q] = 0;
    this.calmP = 1.0001; this.calmP = 1; this.morale = 100; this.stamina = 100; this.press = this.atk = this.def = this.cdk = 1; this.surge = 1; this.gap = 99; this.drag = 1;
  }
  get half() { return this.shape === 2 ? this.R : (this.F - 1) / 2 * this.fs; }
  // 진에 짠 대열을 적는다. p는 plan.js의 seatAll이 준 부대
  dress(p) { this.fs = this.fsT = p.fs; this.rs = this.rsT = this.rs0 = p.rs; this.shape = this.shape0 = p.shape === 'wedge' ? 1 : p.shape === 'ring' ? 2 : 0; this.row = this.row0 = p.F; this.gap0 = p.seat?.gap ?? 1; this.gapK = GAPS[this.gap0] ?? 1; this.R = this.shape === 2 ? p.half : 0; }
}
// 싸울 때 지킬 줄의 수: 짠 그대로. 다만 셋보다 적게 선 깊은 줄은 맞붙으면 넷까지 벌리고, 크게 돌아 풀린 대는 보통의 네모로 선다
const fullOf = S => clamp(S.bent ? Math.min(S.row, idealFiles(S.n, S.mv) + 1) : S.row, Math.min(4, S.n), Math.max(1, S.n));

// 줄 정리: 쓰러진 사람을 빼고, 앞사람을 정하고, 짧아진 줄을 채운다
export function keepFiles(r, S) {
  const { st, x, z, file, rank, seatO } = r, { files, ux, uz } = S;
  for (const L of files) {
    let w = 0, back = null;
    for (let q = 0; q < L.length; q++) {
      const i = L[q], s = st[i];
      if (s === ST.DEAD || s === ST.GONE || r.hp[i] <= 0) continue;
      if (s === ST.AIR || s === ST.DOWN || seatO[i] >= 0) { (back ||= []).push(i); continue; }   // 넘어진 사람과 장수를 에워싸러(지키러) 간 사람의 자리는 뒷사람이 메운다
      L[w++] = i;
    }
    if (back) for (const i of back) L[w++] = i;
    L.length = w;
    // 앞에 나가 있는 사람이 앞사람이다(반 걸음 넘게 앞설 때만 바꿔서 서로 자리를 다투지 않게 한다)
    for (let q = w - 1; q > 0; q--) {
      const a = L[q - 1], b = L[q];
      if (S.shape === 2 || st[b] === ST.DOWN || st[b] === ST.AIR) continue;
      if ((x[b] - x[a]) * ux + (z[b] - z[a]) * uz > .94 || st[a] === ST.DOWN || st[a] === ST.AIR) { L[q - 1] = b; L[q] = a; }
    }
  }
  // 가장 긴 줄에서 가장 짧은 줄로 한 사람씩 옆으로 넘긴다(쐐기와 둥근 대열은 form이 다시 짓는다)
  for (let pass = S.shape ? 2 : 0; pass < 2; pass++) {
    let hi = 0, lo = 0;
    for (let f = 1; f < files.length; f++) { if (files[f].length > files[hi].length) hi = f; if (files[f].length < files[lo].length) lo = f; }
    if (files[hi].length - files[lo].length < 2) break;
    const step = hi < lo ? 1 : -1;
    for (let f = hi; f !== lo; f += step) files[f + step].push(files[f].pop());
  }
  for (let f = 0; f < files.length; f++) { const L = files[f]; for (let q = 0; q < L.length; q++) { file[L[q]] = f; rank[L[q]] = q; } }
}

const live = S => S.n > 0 && !S.exit;

// 대마다 맞설 적의 대를 하나씩 맡는다: 가까운 짝부터 정하고, 이미 맡은 적은 멀게 친다. 그래서 싸움이 한곳에 뭉치지 않는다
export function pair(r, t) {
  const e = 1 - t, mine = r.squads[t], his = r.prey[e]; let left = 0, idle = 0, men = 0; his.length = 0; for (const S of mine) S._t = null;
  for (const Q of r.squads[e]) if (Q.n > 0) { Q.load = 0; his.push(Q); left++; if (!Q.guest) men += Q.n; if (Q.engF < .08) idle++; }
  r.bare[e] = left === 0; r.busyAll[e] = left > 0 && idle === 0;
  // 병사가 얼마 남지 않은 편은 장수도 하나의 대처럼 겨눈다. 병사가 모두 쓰러졌거나 처음부터 없으면 남은 병사가 모두 그 장수에게 몰려간다
  for (const o of r.off[e]) if (!o.out && r.tick >= o.hideT && o.mark && (men <= r.men0[e] * K.bareN || o.flight >= 0)) { const M = mark(o); M.load = 0; his.push(M); }
  for (let q = mine.length; q > 0; q--) {
    let bc = 1e9, A = null, B = null;
    for (const S of mine) {
      if (S._t || !live(S)) continue; const other = r.off[e][S.k] && !r.off[e][S.k].out;
      for (const Q of his) {
        const dx = (Q.cx - S.cx) * S.dir, c = Math.abs(dx) + Math.abs(Q.cz - S.cz) * 1.15 + (dx < -7 ? 14 : 0) - (Q === S.tgt ? S.engF > .15 ? 20 : 6 : 0) + (Q.k !== S.k && other ? 68 : 0) + Q.load * SHARE + (Q.mk && S.mv === TYPE.CAV && S.engF < .15 ? -40 : 0) + (S.hunt === 2 && (Q.exit || Q.mk) ? 60 : 0);      // 기병은 달아나는 적장을 먼저 쫓고, 다 쫓은 보병은 남아 있는 적에게 간다
        if (c < bc) { bc = c; A = S; B = Q; }
      }
    }
    if (!A) break; A._t = B; B.load++;
  }
  for (const S of mine) S.tgt = S._t;
}

// 지금 서 있는 자리대로 F줄로 다시 선다: 앞에 있는 사람이 앞줄이 되고, 저마다 가까운 줄로 간다. 넓게 선 줄은 옆자리 차례로 나눠서 아무도 옆으로 멀리 뛰지 않게 한다
function reshape(r, S, F) {
  const dp = i => (r.x[i] - S.ax) * S.ux + (r.z[i] - S.az) * S.uz, la = i => (r.z[i] - S.az) * S.ux - (r.x[i] - S.ax) * S.uz, M = S.files.flat(), wide = F > 10;
  F = clamp(F, 1, Math.max(1, Math.min(40, M.length))); S.F = F; S.files = Array.from({ length: F }, () => []); S.foff.fill(0); S.lead.fill(0); S.arr = S.n;
  if (wide) { M.sort((a, b) => la(a) - la(b) || a - b); const c = Math.floor(M.length / F), more = M.length % F, m0 = (F - more) >> 1; for (let f = 0, q = 0; f < F; f++) { const k = c + (f >= m0 && f < m0 + more ? 1 : 0); S.files[f] = M.slice(q, q + k).sort((a, b) => dp(b) - dp(a) || a - b); q += k; } }
  else M.sort((a, b) => dp(b) - dp(a) || a - b); if (!wide) for (let q = 0; q < M.length; q += F) { const row = M.slice(q, q + F).sort((a, b) => la(a) - la(b) || a - b), k = (F - row.length) >> 1; for (let c = 0; c < row.length; c++) S.files[c + k].push(row[c]); }
  keepFiles(r, S); S.sx = S.ux; S.sz = S.uz; S.sortT = r.tick + 45;
  for (let f = 0; f < F; f++) if (S.files[f].length) S.foff[f] = clamp(dp(S.files[f][0]), wide ? -14 : -9, wide ? 14 : 9);
}
// 쐐기와 둥근 대열을 푼다: 쐐기는 적과 부딪힌 자리에서 옆이 따라붙고, 둥근 대열은 네모로 선다
export function loosen(r, S) { if (!S.shape) return; const ring = S.shape === 2; S.shape = 0; S.set.fill(0); S.R = 0; S.arr = S.n; if (ring) { S.row = idealFiles(S.n, S.mv); reshape(r, S, S.row); } }
// 남은 사람으로 쐐기나 둥근 대열을 다시 짓는다. 저마다 가까운 자리로 간다
function form(r, S) {
  const M = S.files.flat(), n = M.length, dir = S.dir; S.arr = S.n; S.sortT = r.tick + 45;
  const B = blockOf(n, S.mv, { row: 0, gap: S.gap0, shape: S.shape === 2 ? 'ring' : 'wedge' }, r.ground.zmax, S.tightK); if (n < 4 || (B.shape === 'ring' ? 2 : B.shape === 'wedge' ? 1 : 0) !== S.shape) { loosen(r, S); return; }
  const put = (i, id) => { const f = B.file[i]; S.files[f][B.rank[i]] = id; r.file[id] = f; r.rank[id] = B.rank[i]; }; S.F = S.row = B.F; S.files = Array.from({ length: B.F }, () => []);
  if (S.shape === 2) {
    const cx = S.ax - S.ux * S.R, cz = S.az - S.uz * S.R, far = i => Math.hypot(r.x[i] - cx, r.z[i] - cz); M.sort((a, b) => far(b) - far(a) || a - b); S.R = B.half; S.ax = cx + S.ux * S.R; S.az = cz + S.uz * S.R;
    for (const [i0, i1] of [[0, B.out], [B.out, n]]) {
      const m = i1 - i0; if (m < 1) continue; const px = i => dir * (B.half - B.men[i * 2]), pz = i => dir * B.men[i * 2 + 1], spots = Array.from({ length: m }, (_, i) => i0 + i).map(i => [Math.atan2(pz(i), px(i)), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), men = M.slice(i0, i1).map(i => [Math.atan2(r.z[i] - cz, r.x[i] - cx), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      let s = 0, bs = 1e9; for (let q = 0; q < m; q++) { let c = 0; for (let j = 0; j < m; j++) { const d = Math.abs(men[j][0] - spots[(j + q) % m][0]); c += Math.min(d, 2 * Math.PI - d); } if (c < bs - 1e-9) { bs = c; s = q; } }      // 한 바퀴 돌려 보아 가장 덜 움직이는 짝을 고른다
      men.forEach(([, id], j) => { const i = spots[(j + s) % m][1]; put(i, id); r.spX[id] = px(i); r.spZ[id] = pz(i); r.spO[id] = i0 ? 0 : 1; });
    }
    return;
  }
  const dp = i => (r.x[i] - S.ax) * S.ux + (r.z[i] - S.az) * S.uz, la = i => (r.z[i] - S.az) * S.ux - (r.x[i] - S.ax) * S.uz; M.sort((a, b) => dp(b) - dp(a) || a - b); S.set.fill(0);
  for (let i0 = 0; i0 < n;) { let i1 = i0; while (i1 < n && B.men[i1 * 2] === B.men[i0 * 2]) i1++; const spots = Array.from({ length: i1 - i0 }, (_, i) => i0 + i).sort((a, b) => B.men[a * 2 + 1] - B.men[b * 2 + 1]); M.slice(i0, i1).sort((a, b) => la(a) - la(b) || a - b).forEach((id, j) => put(spots[j], id)); i0 = i1; }
  for (let i = 0; i < n; i++) if (!B.rank[i]) { const f = B.file[i]; S.set[f] = B.men[i * 2]; S.foff[f] = S.lead[f] = clamp(dp(S.files[f][0]), -18, 9); }
}
// 줄이 앞뒤로 크게 어긋났거나 바라보는 쪽이 많이 돌았으면 줄을 다시 선다. 제자리를 찾아 우리 편 사이를 헤매는 사람이 없게
function tidy(r, S) {
  if (r.tick < S.sortT) return; if (S.shape) { if (S.arr !== S.n && (S.shape === 2 || S.engF < .1)) form(r, S); return; } if (S.n < 5) return;
  let lo = 1e9, hi = -1e9, none = 0; for (let f = 0; f < S.F; f++) if (S.files[f].length) { const v = S.foff[f]; if (v < lo) lo = v; if (v > hi) hi = v; } else none++;
  if (none && S.engF < .1 && !S.near) { reshape(r, S, S.F - none); return; }                      // 사람이 줄보다 적어졌으면 빈 줄을 메워 좁힌다
  if (hi - lo > (S.mv === TYPE.CAV ? 8 : 6) + clamp((S.F - 10) * .6, 0, 9) || S.ux * S.sx + S.uz * S.sz < .87) reshape(r, S, S.F);
}

// 크게 돌아설 때는 틀을 빙 돌리지 않고 저마다 선 자리에서 몸을 돌린다. 길게 달리던 대가 옆을 보면 넓은 줄이 된다
function wheel(r, S, hx, hz) {
  if (S.shape) loosen(r, S); S.bent = true;
  const g = r.ground; let n = 0, sa = 0, sl = 0, l0 = 1e9, l1 = -1e9; for (const L of S.files) for (const i of L) { const l = r.z[i] * hx - r.x[i] * hz; n++; sa += r.x[i] * hx + r.z[i] * hz; sl += l; if (l < l0) l0 = l; if (l > l1) l1 = l; }
  if (!n) return; const full = Math.min(idealFiles(S.n, S.mv), Math.max(4, S.row0)), F = clamp(Math.round((l1 - l0) / S.fs) + 1, Math.min(full, S.n), Math.min(full + 3, 15)), deep = (Math.ceil(S.n / F) - 1) * S.rs, a = sa / n + deep / 2, l = sl / n, v = Math.max(0, S.vx * hx + S.vz * hz);
  S.ux = hx; S.uz = hz; S.ax = hx * a - hz * l; S.az = hz * a + hx * l; S.vf = v; S.vl = 0; S.faceT = r.tick + 75;
  const zr = S.az - hz * deep, zl = g.zmax - .5, xl = Math.abs(hz) * (F - 1) / 2 * S.fs + 1.7; if (Math.abs(zr) > zl) S.az = Math.sign(zr) * zl + hz * deep; S.az = clamp(S.az, -zl, zl); S.ax = clamp(S.ax, g.xmin + xl, g.xmax - xl); reshape(r, S, F);      // 뒷줄까지 전장 안에 선다
}

// z를 가운데로 지나갈 때 쓸 수 있는 폭의 절반: 앞쪽과 곁에 있는 우리 대, 땅의 끝까지
function space(r, S, z) {
  let w = r.ground.zmax + .6 - Math.abs(z); const back = S.ax * S.dir - 4;
  for (const Q of r.squads[S.team]) {
    if (Q === S || !live(Q) || Q.cx * S.dir + Q.ex < back) continue;
    w = Math.min(w, Math.abs(z - Q.cz) - Q.ez - ROOM); if (Q.hole !== null) w = Math.min(w, Math.abs(z - Q.hole) - Q.hw - ROOM);
  }
  return w;
}
// 앞이 우리 대로 막힌 대가 지나갈 길을 찾는다: 쓰러진 앞 대의 자리, 대와 대 사이, 줄 바깥. 좁은 길은 줄을 줄여 지나간다. 없으면 null
function hole(r, S) {
  const least = (S.mv === TYPE.CAV ? 1 : 1.5) * S.fs, full = (fullOf(S) - 1) / 2 * S.fs, lane = r.lane[1 - S.team], top = r.ground.zmax - least; let best = null, bs = 1e9, bw = 0;
  let lo = -99, hi = 99; for (const Q of r.squads[S.team]) if (Q !== S && live(Q) && Math.abs(Q.cx - S.cx) < Q.ex + S.ex + 1) { if (Q.cz > S.cz) hi = Math.min(hi, Q.cz); else lo = Math.max(lo, Q.cz); }   // 곁에 나란히 선 우리 대를 가로질러 가지는 않는다
  for (let z = -Math.floor(top / 2) * 2; z <= top; z += 2) {
    if (z < lo || z > hi) continue; const w = space(r, S, z); if (w < least) continue;
    const c = Math.abs(z - S.az) - Math.min(w, full) * 1.5 - (lane[laneOf(z)] > -900 ? 4 : 0) - (S.hole !== null && Math.abs(z - S.hole) < 2.5 ? 5 : 0); if (c < bs) { bs = c; best = z; bw = w; }
  }
  S.hw = Math.min(bw, full); return best;
}
// 한자리에 서 있는 우리 대: 멈춰서 쏘거나, 그 뒤에 막혀 있다
const planted = Q => Q.engF < .05 && !Q.near && Math.abs(Q.vf) < .6 && (Q.mode === 'stand' || (Q.type === TYPE.BOW && (Q.shooting || Q.stuck > 3)));
// 처음 짠 대열로 다시 선다
function remake(r, S) { S.bent = false; S.row = S.row0; if (S.shape0) { S.shape = S.shape0; S.R = S.shape === 2 ? blockOf(S.n, S.mv, { gap: S.gap0, shape: 'ring' }, r.ground.zmax, S.tightK).half : 0; form(r, S); } else reshape(r, S, Math.min(S.row0, S.n)); }
// 나서는 길의 폭에 맞춰 줄 수를 바꾼다
function fit(r, S, w) { const F = clamp(Math.floor(2 * w / S.fs + 1.05), Math.min(S.n, S.mv === TYPE.CAV ? 3 : 4), fullOf(S)); if (F < S.F) S.bent = true; if (F < S.F || F > S.F + 1) { loosen(r, S); reshape(r, S, F); } }

// 사기를 힘의 배수로: 바닥이면 .75, 제자리(60)면 1, 100이면 1.1
export const spirit = m => { const [a, b, c] = K.heart; return m >= K.morHome ? b + (c - b) * (m - K.morHome) / (100 - K.morHome) : a + (b - a) * Math.max(0, m - K.morLow) / (K.morHome - K.morLow); };

// 땅에서 지금 받는 이로움(화면과 글이 읽는다): 'high' 적보다 높은 데 섰다 · 'low' 적보다 낮은 데 섰다 · 'water' 맞선 적이 물에 들었다(화살을 막지 못하고 더 다친다) · 'wood' 나무 사이라 화살을 덜 맞는다 · 'wall' 성벽을 등지고 지킨다 · null 없음
function edgeOf(r, S) {
  const g = r.ground, Q = S.type === TYPE.BOW && S.shooting && S.aimS ? S.aimS : S.tgt; if (g.upx) { const v = Q ? g.high(S.cx) - g.high(Q.cx) : 0; return v > .06 ? 'high' : v < -.06 ? 'low' : null; }
  if (g.kind === 'forest') return 'wood'; if (g.water && Q && g.wet(Q.cx, Q.cz) && !g.wet(S.cx, S.cz)) return 'water'; return g.kind === 'gate' && g.def === S.team && !r.zone.broken ? 'wall' : null;
}

export function decide(r, S) {
  const { team: t, dir } = S, e = 1 - t, T = r.tick, g = r.ground, mine = r.squads[t];
  keepFiles(r, S);
  if (S.n <= 0) return;
  if ((S.shape === 1 && S.engF > .2) || (S.shape === 2 && (S.order === 'charge' || S.hunt === 1))) loosen(r, S);
  tidy(r, S);

  // --- 기분: 천천히 오르내리는 기세와 이따금 몰아치는 순간 ---
  const tau = K.moodT;
  S.mood += -S.mood * DT / tau + K.moodS * Math.sqrt(2 * DT / tau) * gauss(r.seed, T, S.id, 11);
  const melee = S.engF > .12;
  if (T >= S.s1) { S.s0 = T + 30 * (1.4 + 2.6 * rand(r.seed, T, S.id, 12)); S.s1 = S.s0 + 30 * (.7 + .6 * rand(r.seed, T, S.id, 13)); }

  // --- 기력 ---
  const run = S.mode === 'go' && S.order === 'charge' && !S.farOff && Math.abs(S.vf) > U.walk[S.mv] * 1.15, o = r.off[t][S.k];
  // 사람이 모는 장수가 앞서 나가면 걷지 않고 뛰어서 따라간다. 적 앞에서는 다시 걸으며 줄을 맞춘다
  S.follow = !!o && o.driven && S.order === 'advance' && o.ahead > (S.follow ? 1.7 : K.follow) && S.stamina > 10;
  S.haste = !!S.tgt && S.type !== TYPE.BOW && S.order !== 'charge' && S.mode === 'go' && r.homed && !S.near && S.stamina > 10 && Math.abs(S.tgt.cx - S.cx) + Math.abs(S.tgt.cz - S.cz) > 16;      // 싸움이 벌어진 뒤에 앞의 적이 없어진 대는 다음 적에게 뛰어간다
  let ds = 0; S.runT = run ? S.runT + DT : Math.max(0, S.runT - DT);                                                       // 오래 달릴수록 숨이 찬다
  if (run) ds -= S.runT > K.windT ? K.wind : K.breath; else if (S.order === 'charge') ds -= melee ? K.chgS : K.marchS;
  else if (S.order === 'hold') ds += melee ? .4 : 6; else if (S.order === 'retreat') ds += Math.abs(S.vf) > 3.7 ? .8 : 2.6; else ds -= melee ? 1.3 : S.follow && S.vf > U.walk[S.mv] * 1.15 ? K.followS : S.farOff ? 0 : S.haste ? K.breath : -.6;
  S.stamina = clamp(S.stamina + ds * DT, 0, 100);

  // --- 사기: 힘으로만 남는다. 바닥이어도 달아나지 않고, 가만히 두면 제자리로 천천히 돌아온다. 장수가 곁에 있으면 그 자리가 높다 ---
  const near = o && o.hp > 0 && !o.out && (o.x - S.cx) ** 2 + (o.z - S.cz) ** 2 < 350;
  let dm = (K.morHome + (near ? K.morNear : 0) - S.morale) * K.morBack; if (melee) dm += clamp((S.winE - S.lossE) * 1.2, -1.5, 1.8);
  dm -= S.fear; S.fear *= .8; S.flk *= .92;
  S.morale = clamp(S.morale + dm * DT, K.morLow, 100);
  const decay = Math.exp(-DT / 4); S.lossE *= decay; S.winE *= decay;

  // --- 힘 ---
  const tired = K.tired + (1 - K.tired) * Math.min(1, S.stamina / 45), heart = spirit(S.morale), q = S.q, b = r.buff(t, S.k);
  const ch = S.order === 'charge', ho = S.order === 'hold';
  const luck = Math.exp(S.mood);
  // 멈춰 선 말에게 돌격만 외치면 서로 엉켜서 도리어 약해진다
  S.atk = q.atk * tired * heart * luck * b.atk * (S.mod === 'gather' ? 1.12 : S.mod === 'scatter' ? .85 : 1) * (ho ? .9 : ch ? (melee && S.imp < .1 ? (S.mv === TYPE.CAV ? .88 : K.wildA) : 1.06) : 1) * (near ? 1.05 + clamp((o.str - 85) * .002, -.04, .04) : 1);
  S.def = q.def / luck * (1.5 - .5 * heart) * b.def * (ho ? K.holdD : ch ? (melee && S.imp < .1 ? (S.mv === TYPE.CAV ? 1.24 : K.wildD) : 1.1) : 1) * (S.order === 'retreat' && S.mv !== TYPE.CAV ? 1.15 : 1) * (S.mod === 'scatter' ? 1.08 : 1) * (2 - tired);
  S.press = U.press[S.type === TYPE.BOW ? 2 : S.mv] * luck * heart * heart * tired * b.press * (ho ? 1.05 : ch ? 1.12 + .8 * S.imp : S.order === 'retreat' ? .5 : 1) * (S.mod === 'gather' ? 1.15 : S.mod === 'scatter' ? .75 : 1) * (g.up === t ? 1.1 : 1);
  S.cdk = (ho && S.type !== TYPE.BOW ? 1.12 : 1) * (2 - tired);

  // --- 간격 ---
  const gm = S.mod === 'gather', sm = S.mod === 'scatter';
  S.fsT = U.file[S.mv] * (gm ? Math.max(.8, S.gapK * .84) : S.gapK * (sm ? 1.14 : 1)); S.rsT = U.rank[S.mv] * S.tightK * (gm ? Math.max(.82, S.gapK * .86) : sm ? Math.max(1.9, S.gapK * 1.3) : S.gapK * (melee && S.mv !== TYPE.CAV ? 1.22 : 1));   // 맞붙은 대의 뒷줄은 바짝 밀고 들지 않고 한 걸음 떨어져 받친다

  // --- 적이 얼마나 가까운가 ---
  const pad = S.mv === TYPE.CAV ? 22 : 12.8; S.near = false;
  for (const Q of r.squads[e]) {
    if (Q.n <= 0) continue; if (Q.x0 - S.x1 < pad && S.x0 - Q.x1 < pad && Q.z0 - S.z1 < pad && S.z0 - Q.z1 < pad) { S.near = true; break; }
  }
  if (!S.near) for (const E of r.off[e]) if (!E.out && T >= E.hideT && E.x - S.x1 < 8.5 && S.x0 - E.x < 8.5 && E.z - S.z1 < 8.5 && S.z0 - E.z < 8.5) S.near = true;

  // --- 앞에 우리 대가 있나 ---
  const f0 = S.ax * dir; S.fl = f0; S.storm = g.kind === 'gate' && t !== g.def && f0 > g.river - 6;   // 해자를 건너온 공격군은 사기를 덜 잃는다
  S.cap = 1e9; let ahead = null, amid = false; const row = S.body || (S.mode === 'stand' && !r.homed) ? SNUG : ROW, thru = T < S.thru, tail = f0 - (Math.ceil(S.n / S.F) - 1) * S.rs - 2;
  for (const Q of mine) {
    // 멈춰 선 우리 대의 사이로 지나가는 중: 그 대가 길을 터 준다
    if (thru && Q !== S && live(Q) && (planted(Q) || (Q.type === TYPE.BOW && Q.engF < .05))) { const m = Q.cx * dir; if (m + Q.ex > tail && m - Q.ex < f0 + 22 && Math.abs(Q.cz - S.az) < Q.ez + S.half + 1.5) { amid = true; Q.wayZ = S.az; Q.wayW = S.half + 2; Q.wayT = T + EVERY + 3; } continue; }
    if ((T < Q.thru || T < Q.past5) && (S.type === TYPE.BOW || S.mode === 'stand')) continue;      // 사이로 지나가는 대와 막 지나간 대는 앞을 막은 것이 아니다
    if (Q === S || !live(Q) || Math.min(S.az + S.half, Q.cz + Q.ez) - Math.max(S.az - S.half, Q.cz - Q.ez) < 1.4) continue;
    const qf = Q.cx * dir + Q.ex; if (qf < f0 + 1.4 || (Math.abs(qf - f0) < 1.5 && Q.i > S.i)) continue;
    const c = Q.cx * dir - Q.ex - row; if (c < S.cap) { S.cap = c; ahead = Q; }
  }
  if (amid) S.thru = Math.max(S.thru, T + 30); else if (S.thru && !thru) { S.thru = 0; S.past5 = T + 150; if (S.shape0 !== 2 && !S.near && S.gap > 34) remake(r, S); else if (!S.shape) fit(r, S, (fullOf(S) - 1) / 2 * S.fs); }      // 다 지나오면 처음 짠 대열로 다시 선다
  S.front = !ahead; S.capV = S.body && ahead && ahead.body ? Math.max(0, ahead.vf) + 2.6 : 0;      // 한 몸으로 나아갈 때는 앞 부대가 비켜 주는 만큼 함께 나아간다(앞이 비기를 기다리면 진이 아코디언처럼 늘어진다)

  // --- 앞길의 적까지 거리 ---
  const L = r.lane[e]; let gap = 99;
  for (let k = laneOf(S.az - S.half - .85), k1 = laneOf(S.az + S.half + .85); k <= k1; k++) if (L[k] > -900) { const d = -L[k] - f0; if (d > -8.5 && d < gap) gap = d; }
  S.gap = gap;

  // --- 무엇을 할까 ---
  // 버티고 선 대라도 적병이 모두 쓰러졌거나, 남은 적이 모두 다른 대와 싸우고 있으면 서 있지 않고 돌아 들어간다
  const Q = S.tgt, lend = S.lend = ho && !!Q && T > 300 && (S.lend || r.bare[e] || (S.engF < .06 && !S.near && r.busyAll[e] && Math.hypot(Q.cx - S.cx, Q.cz - S.cz) < 45)); menChase(r, S); const go = S.hunt ? S.hunt === 1 : S.order === 'advance' || ch || lend;
  S.mode = S.order === 'retreat' ? 'back' : go ? 'go' : 'stand';
  S.alert = gap < 30;
  // 적에게서 떨어져 조용히 서 있으면 처음 짠 대열로 다시 선다
  if (S.mode !== 'go' && !S.exit && !S.near && S.engF < .03 && gap > 30 && S.n > 4 && (S.shape !== S.shape0 || (!S.shape && S.F !== Math.min(S.row0, S.n)))) { S.calm += DT; if (S.calm > 1.5 && T >= S.sortT) { S.calm = 0; remake(r, S); } } else S.calm = 0;
  // 적이 아직 멀면 뛰어서 다가간다. 화살이 닿는 데부터는 걷고, 마주 설 때쯤이면 걸음을 늦춰 줄을 맞춘다
  S.farOff = S.mode === 'go' && !!Q && S.engF < .05 && !S.near && T >= S.scare && Math.abs(Q.cx - S.cx) - Q.ex - S.ex > (ch ? K.marchC : Q.type === TYPE.BOW && !Q.mk ? K.marchB : K.marchR) + (S.farOff ? 0 : 5);
  if (S.type === TYPE.BOW) {                                                                                                         // 궁병은 닿는 데서 멈춰 쏜다. 바로 뒤에 궁병이 더 있으면 그 줄도 닿을 만큼 더 나아간다
    aimBows(r, S); if (S.shooting && S.mode === 'go') { let b = 0; for (const Q of mine) if (Q !== S && Q.type === TYPE.BOW && live(Q) && Q.mode === 'go' && !Q.hunt && Math.abs(Q.az - S.az) < Q.half + S.half - 1) { const d = f0 - Q.ax * dir; if (d > 1.5 && d < 17 && d > b) b = d; } if (gap < S.reachN * .92 - b * .8) S.mode = 'stand'; }
  }

  // 두 편이 아직 멀면 진 전체와 한 몸으로 나아간다. 앞을 막고 선 우리 대(멈춰서 쏘는 궁병)가 있으면 기다리지 않는다
  S.jam = ahead && ahead.mode === 'go' && !ahead.body && ahead.vf < .6 ? S.jam + 1 : 0;      // 앞의 앞이 멈춰서 막힌 대도 한 숨 뒤에는 한 몸에서 빠져 돌아갈 길을 찾는다
  S.body = r.apart[t] && !S.guest && S.mode === 'go' && !ch && !lend && !S.hunt && !S.near && S.engF < .05 && T >= S.scare && !(ahead && ahead.mode !== 'go') && S.jam < 4 && !S.thru;
  if (T % 16 < EVERY) S.edge = edgeOf(r, S);

  // --- 갈 길과 바라보는 쪽 ---
  let hx = dir, hz = 0, lim = gap < 20 ? .3 : .55; S.free = false; S.latV = 1.75; S.goalZ = S.zc + (S.hz - S.zc) * (gm ? .8 : 1);
  const by = go && Q && !gm ? (Q.cx - S.cx) * dir : 99, few = S.engF < .1; S.past = S.past ? by < 12 || (!few && by < 99) : by < 3 && few && S.fightN < S.n * .4;      // 맡은 적을 이미 지나쳤나
  if (S.body) S.hole = null;                                                                                                       // 한 몸으로: 곧장 앞으로 가며 제 옆자리를 지킨다
  else if (S.hunt === 1 && few) { const dx = Q.cx + Q.vf * Q.ux * .5 - S.cx, dz = Q.cz + Q.vf * Q.uz * .5 - S.cz, d = Math.hypot(dx, dz) + 1e-6; hx = dx / d; hz = dz / d; lim = 3.15; S.free = true; S.hole = null; }      // 달아나는 적에게 곧장 뛰어간다
  else if (S.past && few) { const dx = Q.cx - S.cx, dz = Q.cz - S.cz, d = Math.hypot(dx, dz) + 1e-6; hx = dx / d; hz = dz / d; lim = 3.15; S.free = true; S.hole = null; }      // 되돌아서 그 적의 옆과 뒤를 친다
  else if (S.near && S.fightN >= 2) { const d = Math.hypot(S.fightX, S.fightZ), full = fullOf(S); if (d > Math.max(.3, S.fightN * .4)) { hx = S.fightX / d; hz = S.fightZ / d; } else { hx = S.hx; hz = S.hz2; } if (!S.shape && S.engF > .15 && S.F < full - 1 && T >= S.sortT) reshape(r, S, full); if (S.hole !== null || S.past) { lim = S.past ? 3.15 : 2.2; S.goalZ = S.az; } }   // 붙어 있는 적 무리 쪽
  else if (S.mode === 'go' && Q && !gm) {
    const qf = Q.cx * dir - Q.ex, dz = Q.cz - S.az, side = dz > 0 ? -1 : 1, off = Math.abs(dz) - Q.ez - S.half * .6;           // off > 0: 맞설 적이 앞길 옆으로 비켜 있다
    if (ahead) {                                                         // 앞이 막혔다: 앞 대가 붙었거나 곧 붙으면 돌아 나간다
      S.stuck = S.cap - f0 < 1.5 && !(ahead.mode === 'go' && ahead.vf > 1) ? S.stuck + 1 : 0;                                    // 앞 부대가 비켜 주지 않은 지 얼마나 됐나(판단할 때마다 하나). 처음에는 바짝 붙어 서 있으므로 잠깐은 기다린다
      const hot = ahead.engF > .06 || ahead.near || ahead.gap < (ch ? 60 : 26) || S.stuck > 2;
      if (hot && T >= S.holeT) { S.holeT = T + 24; S.hole = hole(r, S); if (S.hole !== null) fit(r, S, S.hw); }
      if (S.hole === null && S.stuck > 5 && S.type !== TYPE.BOW && planted(ahead)) { S.thru = T + 60; S.stuck = 0; fit(r, S, S.mv === TYPE.CAV ? 5.6 : 5); }      // 돌아갈 틈이 어디에도 없다: 멈춰 선 궁병 사이로 지나간다
      if (S.hole !== null) { S.goalZ = S.hole; S.latV = ch ? U.run[S.mv] * .8 : U.walk[S.mv] * 1.2; }
    } else if (off > 0 && (Q.engF > .08 || Q.load > 1 || S.hole !== null) && f0 < qf + 1.5) {                                  // 그 적은 다른 대가 이미 맡았다: 옆을 지나쳐 옆구리까지 간다
      const z = clamp(Q.cz + side * (Q.ez + S.half + 4), S.half - g.zmax, g.zmax - S.half); S.goalZ = S.hole === null ? z : side > 0 ? Math.max(S.hole, z) : Math.min(S.hole, z); if (S.hole === null) { S.hole = S.goalZ; S.hw = S.half; } S.latV = ch ? U.run[S.mv] * .6 : U.walk[S.mv];
    } else if (off > 0 && (gap > 27 || S.hole !== null)) { const dx = Q.cx - S.ax, d = Math.hypot(dx, dz) + 1e-6; hx = dx / d; hz = dz / d; lim = 2.4; S.free = true; }   // 곧장 그 적에게 간다
    else if (S.hole !== null) S.goalZ = S.hole;
    else if (gap < 40 && Math.abs(dz) > 1.5) S.goalZ = S.az + clamp(dz, -5, 5);                                                // 마주 선 적과 가운데를 맞춘다
    if (S.hole === null && !ahead && !S.free) for (const M of mine) if (M !== S && live(M) && Math.abs(M.cx - S.cx) < M.ex + S.ex) { const need = M.ez + S.half + 1.6, d = S.az - M.cz; if (Math.abs(d) < need) S.goalZ += (d === 0 ? (S.i > M.i ? 1 : -1) : Math.sign(d)) * (need - Math.abs(d)) * .6; }   // 옆 대와 사이를 띄운다
  } else if (S.mode !== 'back' && S.front && Q && gap > 27 && (Q.cx - S.cx) ** 2 + (Q.cz - S.cz) ** 2 < 416) { const dx = Q.cx - S.cx, dz = Q.cz - S.cz, d = Math.hypot(dx, dz) + 1e-6; hx = dx / d; hz = dz / d; lim = 2.2; }   // 버티고 선 대는 옆으로 온 적을 돌아본다
  if (!go || gm) S.hole = null;
  const a = clamp(Math.atan2(hz, hx * dir), -lim, lim), deep = (Math.ceil(S.n / S.F) - 1) * S.rs; S.hx = Math.cos(a) * dir; S.hz2 = Math.sin(a);
  if (S.shape !== 2 && S.mode !== 'back' && S.engF < .15 && T >= S.faceT && S.ux * S.hx + S.uz * S.hz2 < .5) wheel(r, S, S.hx, S.hz2);
  else if (S.hz2 * S.az < 0 && deep > 1) { const m = Math.max(.05, (g.zmax + .4 - Math.abs(S.az) - S.half) / deep); if (Math.abs(S.hz2) > m) { S.hz2 = Math.sign(S.hz2) * m; S.hx = Math.sign(S.hx) * Math.sqrt(1 - m * m); } }   // 가장자리에서 안쪽으로 돌아설 때 뒷줄이 전장 끝에 눌려 늘어서지 않게 덜 돈다

  // 발밑: 앞줄과 가운데와 뒷줄이 밟은 땅의 빠르기. 뒷줄이 아직 물속이면 앞줄도 조금 기다린다
  const rn = ch || S.follow || S.haste, sg = S.mode === 'back' ? -1 : 1, dp = deep, p0 = g.pace(S.ax, S.az, S.mv, S.ux * sg, rn);
  S.drag = g.water ? Math.min(p0, (p0 + g.pace(S.ax - S.ux * dp * .5, S.az - S.uz * dp * .5, S.mv, S.ux, rn) + g.pace(S.ax - S.ux * dp, S.az - S.uz * dp, S.mv, S.ux, rn)) / 3) : p0;
}

// 힘에서 밀리는 대는 앞줄이 함께 한 걸음(1m쯤) 물러선다. 이긴 쪽 앞줄은 저절로 따라붙는다
function giveGround(r, S) {
  if (S.engF < .15) { S.give = 0; return; }
  if (S.bal < -.02) S.give += K.push * -S.bal * TICK * (S.order === 'hold' ? .7 : 1);
  if (S.give > 1 && r.tick - S.giveT > 14) { S.giveD = 1; S.give -= 1; S.giveT = r.tick + 1; S.morale -= .5; }
}

// 돌격한 대가 적과 처음 부딪힌 순간을 한 번만 알린다. w: 부딪힌 앞줄의 폭(m), p: 세기 0~1(오래 달려올수록 세다)
// 돌려주는 값: 부딪히는 힘의 배수. 첫 충돌이 가장 크고 1초쯤 지나면 보통으로 돌아온다
export function charged(r, S) {
  const T = r.tick; let d = T - S.chgT;
  if (d >= 150) {
    const run = Math.min(1, S.runT / K.runup), cav = S.mv === TYPE.CAV; S.chgT = T; S.chgK = 1 + (K.first - 1) * (.4 + .6 * run); d = 0;
    r.ev.push({ t: 'charge', team: S.team, squad: S.i, x: S.ax + S.ux * (Math.max(0, S.frontOff) + 1.7), z: S.az + S.uz * 1.7, cav, w: 2 * S.half + S.fs, p: clamp(S.imp * (.5 + .3 * run + (cav ? .2 : 0)), .2, 1) });
  }
  return d < 30 ? 1 + (S.chgK - 1) * (1 - d / 30) : 1;
}

// 틀을 한 tick 움직인다
export function moveFrame(r, S) {
  if (S.n <= 0) return;
  const dt = TICK, { dir, mv: type } = S, x0 = S.ax, z0 = S.az, g = r.ground, T = r.tick;
  S.fs += clamp(S.fsT - S.fs, -.034, .034); S.rs += clamp(S.rsT - S.rs, -.05, .05);
  S.surge = T >= S.s0 && T < S.s1 && S.order !== 'hold' && S.order !== 'retreat' ? 1.5 : 1;

  // 바라보는 쪽을 천천히 돌린다
  const cr = S.ux * S.hz2 - S.uz * S.hx, dt0 = S.ux * S.hx + S.uz * S.hz2, w = Math.min(S.engF > .2 ? .22 : S.hole !== null ? .9 : .6, 6 / Math.max(6, S.half)) * dt, ang = clamp(Math.atan2(cr, dt0), -w, w);      // 넓게 선 줄은 끝사람이 따라올 만큼만 돈다
  if (Math.abs(ang) > 1e-4) { const c = Math.cos(ang), s = Math.sin(ang), ux = S.ux * c - S.uz * s, uz = S.ux * s + S.uz * c, m = Math.hypot(ux, uz); if (S.shape === 2) { S.ax += (ux / m - S.ux) * S.R; S.az += (uz / m - S.uz) * S.R; } S.ux = ux / m; S.uz = uz / m; }      // 둥근 대열은 가운데를 축으로 방향만 바꾼다

  giveGround(r, S);
  let want = 0, lat = 0;
  const pq = S.q ? S.q.pace : 1, walk = U.walk[type] * pq, run = U.run[type] * pq, b = r.buff(S.team, S.k);
  const f = S.ax * dir;
  if (S.mode === 'go') {
    const charge = (S.order === 'charge' || S.hunt === 1) && S.stamina > 4, hurry = (S.follow || S.haste) && !S.near;
    want = (S.farOff && S.stamina > 4 ? Math.max(U.march[type], charge ? run * .92 : 0) : charge ? run * .92 : hurry ? run * K.followV : walk) * b.speed * S.drag;
    if (S.body) want = Math.min(want, r.pack[S.team] * b.speed * S.drag) * S.lagK; else if (!charge && S.front && !S.near && S.hole === null && !S.free) want *= S.lagK;  // 줄을 맞춰 걷는다
    if (dt0 < .9) want *= Math.max(.35, dt0);                            // 크게 돌 때는 늦춘다
    if (S.cap < 1e8 && S.ux * dir > .5 && !(S.hunt === 1 && type === TYPE.CAV)) want = Math.min(want, Math.max(-2.3, S.capV + (S.cap - f) * 1.2));
    if (S.frontOff > 3) want = Math.max(want, Math.min(run, S.frontOff * 1.5));   // 앞줄이 틀보다 멀리 나가 있으면 틀이 따라간다
  } else if (S.mode === 'back') {
    const chased = !r.over && (S.gap < 19 || S.near || S.exit);
    S.wait = S.exit && waits(r, S); want = f <= -GEO.retreat + 1.7 + Math.max(0, (Math.ceil(S.n / S.F) - 1) * S.rs - 9) && (!S.exit || S.wait) ? 0 : S.shooting ? (T < S.volley + 26 ? 0 : -1.6 * S.drag) : -(chased ? run * .8 : walk * S.lagK) * b.speed * S.drag;   // 활을 쏘며 물러날 때는 뒷걸음으로, 쏘는 동안은 멈춘다
  } else if (S.cap < f - 1) want = Math.max(-2.3, (S.cap - f) * 1.2);
  else if (S.mod === 'gather' && S.cap < 1e8 && S.cap > f + 1 && S.order === 'hold') want = Math.min(walk * .8, (S.cap - f) * 1.2); // 모이기: 뒤 대가 앞 대 바로 뒤까지 붙는다

  if (S.sat > S.n * .6) { want = 0; S.ax += (S.cx - S.ax) * .1; S.az += (S.cz - S.az) * .1; }                          // 거의 모두 장수를 에워싸러 갔으면 틀은 그 사람들을 따라간다
  // 붙어 싸우는 동안 틀은 앞줄 사람들을 따라간다
  if (S.mode !== 'back' && S.engF > .15) {
    const m = S.mode === 'stand' ? Math.min(0, S.frontOff) : S.frontOff;
    want = clamp(m * 2.1, -2, 2.3);
  }
  // 달려온 힘: 1.2초쯤 달려야 차고, 붙어 싸우면 금방 빠진다
  if (S.order === 'charge' || S.hunt === 1) { if (Math.abs(S.vf) > run * .6 * S.drag && S.engF < .35) S.imp = Math.min(1, S.imp + dt / (type === TYPE.CAV ? 1.6 : 1.1)); else if (S.engF > .2) S.imp = Math.max(0, S.imp - dt / 3.2); } else S.imp = 0;
  if (S.imp > .45 && S.engF > .12) charged(r, S);
  if (S.volN > 0 && T === S.volley + 12) r.ev.push({ t: 'volley', team: S.team, squad: S.i, n: S.volN, x: S.cx, z: S.cz });
  const acc = (type === TYPE.CAV ? 6.5 : 4.6) * dt;
  S.vf += clamp(want - S.vf, -acc * 2, acc);
  // 옆 자리
  if ((!S.free || S.mode !== 'go' || S.mod === 'gather') && S.engF < .2) { const m = S.latV * S.drag; lat = clamp((S.goalZ - S.az) * .8, -m, m); }
  S.wayK = clamp(S.wayK + (T < S.wayT ? dt / 1.1 : -dt / 1.6), 0, 1);
  S.openK = clamp(S.openK + (S.mod === 'open' ? dt / 1.2 : -dt / 1.2), 0, 1);
  const al = (S.latV > 2 ? acc : 3.6 * dt); S.vl += clamp(lat - S.vl, -al, al);
  S.vx = S.ux * S.vf; S.vz = S.uz * S.vf + S.vl;
  S.ax += S.vx * dt; S.az += S.vz * dt;
  const zl = Math.max(0, g.zmax - Math.min(S.half, g.zmax - 1.7)); S.az = clamp(S.az, -zl, zl); const xl = S.exit ? -3 : 1.7; S.ax = clamp(S.ax, g.xmin + xl, g.xmax - xl);
  if (!S.exit) r.magic.bars.frame(S, x0, z0);
}
