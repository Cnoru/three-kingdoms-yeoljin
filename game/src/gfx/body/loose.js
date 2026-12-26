// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 싸우다 벗겨져 날아가는 투구와 방패와 무기. 병사가 입은 옷 파일에서 그 조각만 떼어, 몸과 같은 그림과 셰이더로 그린다: 무엇을 떨구었는지가 그 병사의 차림 그대로 보인다.
//   const L = new Loose(B);  const g = await L.cut('sword', fig)   옷 한 벌에서 조각을 떼어 묶음으로 만든다 → { K, bits: [투구, 방패, 무기] } 없는 조각은 null
//   L.toss(조각(0 투구 1 방패 2 무기), x, y, z, vx, vy, vz, 초, 맞은 병사의 번호)   L.step(dt)는 매 프레임 한 번, crowd의 end 앞에   L.clear()
// 움직임은 여기서 셈한다: 떨어져 두세 번 튀고, 창과 방패는 땅에 납작하게, 투구는 옆으로 눕는다. 물에 떨어지면 가라앉는다.
import { build, fileOf, qmul, qaxis, qrot } from './data.js';
import { wetAt } from '../fx/core.js';

const MOST = 110, CAP = 64, LIFT = 1.2, G = [.0745, .8649, .3351], A = [.9961, .0736, -.0485], KINDS = ['sword', 'spear', 'bow', 'cav', 'rsword', 'rspear', 'rbow'];      // LIFT 셰이더는 발에서의 높이로 빛을 정한다(발치는 어둡다). 조각도 가슴 높이의 빛을 받게 이만큼 띄워 셈한다. G, A 창과 칼을 쥔 곳과 뻗은 쪽(notes/ride.md)
const NONE = [0, 0, 0, 0], own = (m, i) => { let b = 0; for (let q = 1; q < 4; q++) if (m.wt[i * 4 + q] > m.wt[i * 4 + b]) b = q; return m.bone[i * 4 + b]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
let seed = 77; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, rr = (a, b) => a + (b - a) * rnd();

// 이어진 덩어리마다의 점들. 같은 자리의 점은 하나로 본다
function lumps(m) {
  const n = m.pos.length / 3, key = new Map(), id = new Int32Array(n), out = new Map(); for (let i = 0; i < n; i++) { const k = [0, 1, 2].map(q => Math.round(m.pos[i * 3 + q] * 2e3)).join(); let q = key.get(k); if (q === undefined) key.set(k, q = key.size); id[i] = q; }
  const up = Int32Array.from({ length: key.size }, (_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < m.idx.length; i += 3) { up[root(id[m.idx[i]])] = root(id[m.idx[i + 1]]); up[root(id[m.idx[i + 1]])] = root(id[m.idx[i + 2]]); }
  for (let i = 0; i < n; i++) { const r = root(id[i]); (out.get(r) || out.set(r, []).get(r)).push(i); } return [...out.values()];
}
// 고른 점들만 떼어 가운데를 원점으로 옮기고, 뼈 하나(b)에 묶는다. cut이 있으면 쥔 곳에서 그만큼(m) 앞까지를 잘라 버린다(부러진 창): 자른 면으로 점을 모으므로 자루 끝이 저절로 막힌다
function take(m, keep, b, cut = null) {
  const at = new Int32Array(m.pos.length / 3).fill(-1), L = [], idx = [], far = i => dot([0, 1, 2].map(q => m.pos[i * 3 + q] - G[q]), A); for (let i = 0; i < m.idx.length; i += 3) { const t = [m.idx[i], m.idx[i + 1], m.idx[i + 2]]; if (!t.every(v => keep(v)) || cut !== null && t.every(v => far(v) <= cut)) continue; for (const v of t) { if (at[v] < 0) { at[v] = L.length; L.push(v); } idx.push(at[v]); } } if (!L.length) return null;
  const n = L.length, copy = (a, k) => { if (!a) return undefined; const o = new Float32Array(n * k); L.forEach((v, j) => { for (let q = 0; q < k; q++) o[j * k + q] = a[v * k + q]; }); return o; }, pos = copy(m.pos, 3); if (cut !== null) for (let i = 0; i < n; i++) { const t = dot([0, 1, 2].map(q => pos[i * 3 + q] - G[q]), A); if (t < cut) for (let q = 0; q < 3; q++) pos[i * 3 + q] += A[q] * (cut - t); }
  const lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < n * 3; i++) { lo[i % 3] = Math.min(lo[i % 3], pos[i]); hi[i % 3] = Math.max(hi[i % 3], pos[i]); } const c = lo.map((v, q) => (v + hi[q]) / 2); for (let i = 0; i < n * 3; i++) pos[i] -= c[i % 3]; const wt = new Uint8Array(n * 4), bone = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { wt[i * 4] = 255; bone[i * 4] = b; }
  const white = copy(m.white, 1); if (white) for (let i = 0; i < n; i++) if (white[i] < 2) white[i] = Math.max(0, white[i] === .25 ? 0 : white[i]);      // 카메라 쪽으로 돌아서는 날(-2)과 방패(.25)의 표시는 지운다: 던져진 조각은 제 돌림만 따른다
  return { mesh: { pos, nor: copy(m.nor, 3), uvA: copy(m.uvA, 2), uvB: copy(m.uvB, 2), mix: copy(m.mix, 1), edge: copy(m.edge, 1), sway: copy(m.sway, 1), white, bone, wt, idx: new Uint32Array(idx) }, ...shape(pos) };
}
// 땅에 닿을 자리를 셈할 바깥쪽 점 열넷과, 누웠을 때 위를 볼 축(가장 얇은 쪽)
function shape(pos) {
  const n = pos.length / 3, P = i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], pts = [], d = new Float32Array(n).fill(1e9); let k = 0; for (let i = 1; i < n; i++) if (Math.hypot(...P(i)) > Math.hypot(...P(k))) k = i; for (let j = 0; j < Math.min(14, n); j++) { const p = P(k); pts.push(p); let b = -1; for (let i = 0; i < n; i++) { const q = P(i); d[i] = Math.min(d[i], Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2])); if (d[i] > b) { b = d[i]; k = i; } } }
  const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (let i = 0; i < n; i++) { const p = P(i); for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) C[a][b] += p[a] * p[b] / n; } const tr = C[0][0] + C[1][1] + C[2][2]; let v = [.31, .72, .62]; for (let i = 0; i < 80; i++) { const w = [0, 1, 2].map(a => tr * v[a] - dot(C[a], v)), l = Math.hypot(...w) || 1; v = w.map(q => q / l); } return { pts, thin: v };
}

export class Loose {
  constructor(B) {
    this.B = B; this.list = []; const M = B.rigs.man, id = M.id, bones = this.bones = [id.head, id.shield, id.weapon_R];      // 조각마다 묶을 뼈. 그 뼈만 제자리에 두고 나머지 둘은 땅 밑으로 치운 쉬는 자세 셋을 동작 그림에 더한다
    this.clips = bones.map(b => { const data = new Float32Array(M.n * 14); for (let f = 0; f < 2; f++) for (let k = 0; k < M.n; k++) data.set([0, 0, 0, 1, M.pos[k][0], bones.includes(k) && k !== b ? -60 : M.pos[k][1], M.pos[k][2]], (f * M.n + k) * 7); return { R: M, name: 'loose', start: 0, N: 1, dur: 1, loop: false, src: { n: 2, dur: 1, data } }; }); B.rigs.reel.add(this.clips);
  }
  async cut(name, fig) {
    const f = await fileOf(name), id = this.B.rigs.man.id, mid = p => p?.lods[Math.min(1, p.lods.length - 1)], body = mid(f.parts.body), arm = mid(f.parts.weapon), H = f.parts.helmet ? mid(f.parts.helmet) : body, S = new Set();
    // 투구: 따로 적힌 부분이 있으면 그것, 없으면 머리뼈에 붙은 덩어리 가운데 정수리와 넓은 챙과 목가리개와 술. 얼굴과 수염과 뒷머리는 남긴다
    if (f.parts.helmet) for (let i = 0; i < H.pos.length / 3; i++) S.add(i); else for (const L of lumps(body)) { if (L.filter(i => own(body, i) === id.head).length < L.length * .9) continue; const top = Math.max(...L.map(i => body.pos[i * 3 + 1])), wide = Math.max(...L.map(i => Math.abs(body.pos[i * 3 + 2]))), tail = body.sway && L.some(i => body.sway[i] > .5) && L.every(i => body.pos[i * 3] < 0); if (top > 1.7 || wide > .105 || tail) for (const i of L) S.add(i); }
    const bow = arm && [...Array(arm.pos.length / 3).keys()].some(i => own(arm, i) === id.weapon_bow), long = arm && !bow && Math.max(...Array.from({ length: arm.pos.length / 3 }, (_, i) => arm.pos[i * 3])) > 1.1, bits = [S.size ? take(H, i => S.has(i), id.head) : null, take(body, i => own(body, i) === id.shield, id.shield), arm ? take(arm, i => own(arm, i) === (bow ? id.weapon_bow : id.weapon_R), id.weapon_R, long ? .12 : null) : null]; if (bits[0]) bits[0].thin = [0, 0, 1];      // 긴 창은 부러진 앞토막만 날아간다. 투구는 옆으로 눕는다
    const on = bits.flatMap((b, i) => b ? [i] : []); if (!on.length) return null; const K = this.B.C.add(name + ' 조각', { ...fig, turn: undefined, drop: undefined, lods: [build(on.map(i => bits[i].mesh), 1, on.map(i => i === 2 ? 'weapon' : 'body'))] }, { cap: CAP, tall: 1.72 }); K.hide = [1]; for (const b of bits) if (b) delete b.mesh; return { K, bits };
  }
  clear() { this.list.length = 0; }
  // 누구의 것인가: 맞은 병사를 알면 그 사람, 모르면 그 자리에서 가장 가까운 사람, 그도 없으면 싸움에 나온 종류 가운데 하나
  whose(x, z, man) {
    const B = this.B, r = B.round, cs = B.cs, T = i => B.kit[r.team[i] ? 1 : 0][cs.kinds[KINDS[r.mount?.[i] && r.type[i] < 3 ? 4 + r.type[i] : r.type[i]]]]; if (r) { if (!(man >= 0 && man < r.n)) { let d = 36; man = -1; for (let i = 0; i < r.n; i++) { const e = (B.px[i] - x) ** 2 + (B.pz[i] - z) ** 2; if (e < d && B.at[i] > cs.clock - 2) { d = e; man = i; } } } if (man >= 0) return T(man)?.loose ? [T(man), r.team[man] ? 1 : 0] : null; }
    const all = [0, 1].flatMap(t => [...new Set(B.kit[t].filter(k => k?.loose))].map(k => [k, t])); return all.length ? all[rnd() * all.length | 0] : null;
  }
  toss(part, x, y, z, vx, vy, vz, life, man, wait = 0) {
    const w = this.whose(x, z, man); if (!w) return false; const [T, team] = w, b = T.loose.bits; let k = part; if (!b[k]) k = k === 1 && b[0] && rnd() < .5 ? 0 : b[2] ? 2 : b[0] ? 0 : 1; const c = b[k]; if (!c) return false;
    const l = Math.hypot(vx, vz) || 1, a = rnd() * 6.283, L = this.list; if (L.length >= MOST) L.shift(); const n = { T, k, team, c, x, y, z, vx, vy, vz, q: qmul(qaxis(0, 1, 0, a), qaxis(rr(-1, 1), rr(-1, 1), rr(-1, 1), rr(0, 3))), ax: vz / l + rr(-.4, .4), ay: rr(-.35, .35), az: -vx / l + rr(-.4, .4), w: rr(4.5, 11) * (k === 2 ? .8 : 1), t: -wait, life: life * rr(.8, 1.2), hits: 0, still: false, wet: 0, s: rnd(), size: (T.H ? 1.30 : 1.26) * rr(.96, 1.04) }; L.push(n); return true;
  }
  step(dt) {
    const B = this.B, L = this.list; if (!L.length) return; const ground = B.ground || (() => 0), low = p => { let m = 0; for (const v of p.c.pts) m = Math.min(m, qrot(p.q, v)[1]); return -m * p.size; }; let n = 0; for (const p of L) { p.t += dt; if (p.t < p.life && p.wet < 1.1) L[n++] = p; } L.length = n; dt = Math.min(dt, .05);
    for (const p of L) {
      if (p.t < 0) continue; if (dt > 0) {
        if (!p.still) { p.vy -= 18 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.q = qmul(qaxis(p.ax, p.ay, p.az, p.w * dt), p.q); }
        p.g = ground(p.x, p.z); const floor = p.g + low(p); if (p.wet || p.vy < 0 && p.y < p.g + .35 && wetAt(p.x, p.z)) { p.wet += dt; p.still = true; p.y -= 1.5 * dt; }
        else {
          if (p.y <= floor && !p.still) { p.y = floor; p.hits++; if (p.hits > 2 || p.vy > -1.6) { p.still = true; p.vy = 0; } else { p.vy *= -.36; p.vx *= .45; p.vz *= .45; p.w *= .5; } }
          // 땅에 닿은 뒤로는 얇은 쪽이 위를 보도록 눕는다. 비탈에서는 비탈을 따라 눕는다
          if (p.hits) { if (p.still && !p.up) { const e = .4, a = (ground(p.x - e, p.z) - ground(p.x + e, p.z)) / (2 * e), b = (ground(p.x, p.z - e) - ground(p.x, p.z + e)) / (2 * e), l = Math.hypot(a, 1, b); p.up = [a / l, 1 / l, b / l]; } const U = p.up || [0, 1, 0], m = qrot(p.q, p.c.thin), s = dot(m, U) < 0 ? -1 : 1, X = [m[1] * U[2] - m[2] * U[1], m[2] * U[0] - m[0] * U[2], m[0] * U[1] - m[1] * U[0]], an = Math.acos(Math.min(1, Math.abs(dot(m, U)))); if (an > .004) p.q = qmul(qaxis(X[0] * s, X[1] * s, X[2] * s, an * (1 - Math.exp(-dt * (p.still ? 13 : 5)))), p.q); if (p.still) p.y = p.g + low(p); }
        }
      }
      const e = Math.max(0, Math.min(1, (p.t - p.life + .5) / .5)), y = p.y - e * e * .45, C = B.C; if (!B.seen(p.x, y, p.z, 2)) continue; const row = C.row(0, this.clips[p.k], 0, null, 0, 0, null, 0, 0, 0, -1, 0, 0, 0, p.q, p.x, y, p.z, p.size, p.s); if (row < 0) return; C.J[row * 24 + 17] = LIFT; const f = p.still ? 0 : 1;
      C.put(p.T.loose.K, 0, row, p.x, y - LIFT * C.U.uUp.value, p.z, p.g ?? y, p.size, p.s, 0, -p.vx * f, -p.vy * f, -p.vz * f, 0, NONE, 0, NONE, 0, .56, 1, 0, p.team); if (!p.wet) C.disc(p.x, p.g ?? y, p.z, p.k === 2 ? .5 : .42, 0, 0, .7 * Math.max(0, 1 - (p.y - (p.g ?? y)) * .8) * (1 - e));
    }
  }
}
