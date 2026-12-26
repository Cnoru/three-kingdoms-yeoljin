// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 건물과 소품을 짓는 연장. 네모, 기둥, 들보, 기와지붕을 한 통(Pile)에 모아서 구역마다 한 덩어리로 그린다.
//   const A = new Arch(가운데 x, 좌우 뒤집기 1|-1);  A.box(...); A.at(x, y, z, yaw, () => {...});  mesh = A.mesh()
// 좌표는 '성이 오른쪽'일 때 기준으로 쓰고, 성이 왼쪽이면 통째로 좌우를 뒤집는다. 색은 선형 [r,g,b].
import * as THREE from 'three';
import { Pile, lin, lerp, mulc, vnoise, TAU } from './util.js';
import { M, solid } from './mats.js';

const N3 = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; }, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(a[0], a[1], a[2]);
// 바탕색: 붓결과 빛은 재질(mats.js)이 입힌다
export const TINT = Object.fromEntries(Object.entries({ tile: '#7d807a', tileDark: '#5d605f', brick: '#947d69', brickDark: '#73604f', earth: '#9d7f5b', earthDark: '#7f6446', stone: '#a6967e', stoneDark: '#7f7160', red: '#96392a', redDark: '#67291d', wood: '#74492f', woodDark: '#4a2f1f', woodPale: '#8f6644', plaster: '#cfbc95', cloth: '#cfbb8d', clothDark: '#a68a5c', green: '#3f7462', gold: '#d6a03c', iron: '#514c49', straw: '#a98c54', paper: '#ecd8ac', black: '#2a211b', rope: '#a5824f', indigo: '#33487c', cinnabar: '#bb4128' }).map(([k, v]) => [k, lin(v)]));
const C = TINT;

export class Arch {
  // cut을 주면 옆으로 cut m마다 다른 통에 모은다(part). 화면 밖의 토막은 그리지 않는다
  constructor(cx = 0, mx = 1, y0 = 0, cut = 0) { this.piles = new Map(); this.cut = cut; this.lv = 0; this.part(0); this.cx = cx; this.mx = mx; this.o = [0, y0, 0]; this.k = 1; this.s = 0; this.f = 1; }
  part(x) { const i = this.cut ? Math.floor(x / this.cut) : 0; let P = this.piles.get(i); if (!P) this.piles.set(i, P = new Pile({ aFace: 4 })); this.P = P; return this; }
  at(x, y, z, yaw, fn) { if (this.cut && !this.lv) this.part(x); const old = [this.o, this.k, this.s], { o, k, s, f } = this, a = Math.atan2(s, k) + yaw; this.o = [o[0] + x * k + z * s, o[1] + y * f, o[2] - x * s + z * k]; this.k = Math.cos(a) * f; this.s = Math.sin(a) * f; this.lv++; fn(this); this.lv--; [this.o, this.k, this.s] = old; return this; }
  // 통째로 v배 크게 짓는다
  scale(v, fn) { const old = [this.k, this.s, this.f]; this.k *= v; this.s *= v; this.f *= v; fn(this); [this.k, this.s, this.f] = old; return this; }
  // 지역 좌표 → 세계 좌표
  world(x, y, z) { const { o, k, s } = this; return [this.cx + this.mx * (o[0] + x * k + z * s), o[1] + y * this.f, o[2] - x * s + z * k]; }
  V(p, n, c, u, v) { const { o, k, s, mx, f } = this; return this.P.v(this.cx + mx * (o[0] + p[0] * k + p[2] * s), o[1] + p[1] * f, o[2] - p[0] * s + p[2] * k, mx * (n[0] * k + n[2] * s), n[1] * f, -n[0] * s + n[2] * k, c, u, v); }
  tri(a, b, c) { this.mx > 0 ? this.P.tri(a, b, c) : this.P.tri(a, c, b); }
  quad(a, b, c, d) { this.mx > 0 ? this.P.quad(a, b, c, d) : this.P.quad(a, d, c, b); }
  // 네모 면. p: 왼아래, 오른아래, 오른위, 왼위(바깥에서 볼 때)
  face(p, c, layer = 0, { e = .9, rot = false, sm = null, n = null, u0 = 0, v0 = 0, cs = null, uv: UV = null } = {}) {
    n ||= N3(...cross(sub(p[1], p[0]), sub(p[3], p[0]))); const w = (len(sub(p[1], p[0])) + len(sub(p[2], p[3]))) / 2, h = (len(sub(p[3], p[0])) + len(sub(p[2], p[1]))) / 2; this.P.def.aFace = e > 0 ? (rot ? [h, w, layer, e] : [w, h, layer, e]) : [0, 0, layer, 0];
    const uv = UV || [[0, 0], [w, 0], [w, h], [0, h]], q = p.map((a, i) => { const [u, v] = uv[i]; return this.V(a, n, cs ? cs[i] : c, (rot ? v : u) + (e > 0 ? 0 : u0), (rot ? u : v) + (e > 0 ? 0 : v0), sm ? sm[i] : n); }); this.quad(q[0], q[1], q[2], q[3]); return this;
  }
  // 상자. (x, z)는 가운데, y는 바닥. top [가로, 세로] 배율로 위를 좁힌다. skip에 뺄 면: f b r l t u(밑면)
  box(x, y, z, w, h, d, c, layer = 0, { top = [1, 1], e = .9, rot = false, skip = 'u', cTop = 1.08, lean = 0, layerTop = layer, rotTop = rot } = {}) {
    const a = w / 2, b = d / 2, A = a * top[0], B = b * top[1], P = [[x - a, y, z - b], [x + a, y, z - b], [x + a, y, z + b], [x - a, y, z + b], [x - A + lean, y + h, z - B], [x + A + lean, y + h, z - B], [x + A + lean, y + h, z + B], [x - A + lean, y + h, z + B]];
    const S = [[-1, -.7, -1], [1, -.7, -1], [1, -.7, 1], [-1, -.7, 1], [-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]].map(v => N3(...v)), f = (i, cc, l, r) => this.face(i.map(q => P[q]), cc, l, { e, rot: r, sm: i.map(q => S[q]) });
    if (!skip.includes('f')) f([3, 2, 6, 7], c, layer, rot); if (!skip.includes('b')) f([1, 0, 4, 5], c, layer, rot); if (!skip.includes('r')) f([2, 1, 5, 6], c, layer, rot); if (!skip.includes('l')) f([0, 3, 7, 4], c, layer, rot); if (!skip.includes('t')) f([7, 6, 5, 4], mulc(c, cTop), layerTop, rotTop); if (!skip.includes('u')) f([0, 1, 2, 3], mulc(c, .7), layer, rot); return this;
  }
  // 둥근 기둥
  post(x, y, z, r, h, c, layer = M.grain, { sides = 8, r2 = r, cap = true, e = .8 } = {}) {
    this.P.def.aFace = [0, 0, layer, 0]; const L = []; for (const [yy, rr, v, sy] of [[y, r, 0, -.4], [y + h, r2, h, .7]]) { const q = []; for (let i = 0; i <= sides; i++) { const a = i / sides * TAU, cs = Math.cos(a), sn = Math.sin(a); q.push(this.V([x + cs * rr, yy, z + sn * rr], [cs, 0, sn], c, i / sides * Math.max(1, Math.round(TAU * r / .6)) * .6, v, N3(cs, sy, sn))); } L.push(q); }
    for (let i = 0; i < sides; i++) this.quad(L[0][i + 1], L[0][i], L[1][i], L[1][i + 1]); if (cap) { const cc = mulc(c, 1.25), m = this.V([x, y + h, z], [0, 1, 0], cc, 0, 0); const q = []; for (let i = 0; i <= sides; i++) { const a = i / sides * TAU; q.push(this.V([x + Math.cos(a) * r2, y + h, z + Math.sin(a) * r2], [0, 1, 0], cc, Math.cos(a) * r2, Math.sin(a) * r2, N3(Math.cos(a), 1, Math.sin(a)))); } for (let i = 0; i < sides; i++) this.tri(q[i + 1], q[i], m); } return this;
  }
  // 둥근 덩어리(타원체). 항아리, 자루, 돌사자
  ball(x, y, z, rx, ry, rz, c, layer = 0, { sides = 10, rows = 6, y0 = -1, y1 = 1, wob = 0, seed = 0 } = {}) {
    this.P.def.aFace = [0, 0, layer, 0]; const G = []; for (let j = 0; j <= rows; j++) { const v = lerp(y0, y1, j / rows), r = Math.sqrt(Math.max(0, 1 - v * v)), row = []; for (let i = 0; i <= sides; i++) { const a = i / sides * TAU, cs = Math.cos(a), sn = Math.sin(a), k = wob ? 1 + (vnoise(cs * 2 + seed, sn * 2 + v * 2.3 + seed) - .5) * wob : 1; row.push(this.V([x + cs * r * rx * k, y + v * ry * k, z + sn * r * rz * k], N3(cs * r / rx, v / ry, sn * r / rz), mulc(c, .92 + .14 * (v + 1) / 2), i / sides * Math.max(1, Math.round(6.28 * rx)), v * ry)); } G.push(row); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < sides; i++) this.quad(G[j][i + 1], G[j][i], G[j + 1][i], G[j + 1][i + 1]); return this;
  }
  // 물레로 빚은 모양. prof [[반지름, 높이], ...]
  lathe(x, y, z, prof, c, layer = 0, { sides = 10 } = {}) {
    this.P.def.aFace = [0, 0, layer, 0]; const G = prof.map(([r, h], j) => { const a = prof[Math.max(0, j - 1)], b = prof[Math.min(prof.length - 1, j + 1)], dr = b[0] - a[0], dh = b[1] - a[1], l = Math.hypot(dr, dh) || 1, row = []; for (let i = 0; i <= sides; i++) { const q = i / sides * TAU, cs = Math.cos(q), sn = Math.sin(q); row.push(this.V([x + cs * r, y + h, z + sn * r], N3(cs * dh / l, -dr / l, sn * dh / l), c, i / sides * 2, h)); } return row; }); for (let j = 0; j + 1 < G.length; j++) for (let i = 0; i < sides; i++) this.quad(G[j][i + 1], G[j][i], G[j + 1][i], G[j + 1][i + 1]); return this;
  }
  // 두 점을 잇는 각재. w 옆 두께, h 위아래 두께
  beam(a, b, w, h, c, layer = M.grain, { e = .8, up = [0, 1, 0], ends = true } = {}) {
    const d = N3(...sub(b, a)); let s = cross(d, up); if (len(s) < .02) s = [1, 0, 0]; s = N3(...s); const u = cross(s, d), at = (p, i, j) => [p[0] + s[0] * w * .5 * i + u[0] * h * .5 * j, p[1] + s[1] * w * .5 * i + u[1] * h * .5 * j, p[2] + s[2] * w * .5 * i + u[2] * h * .5 * j], sm = (i, j, k) => N3(s[0] * i + u[0] * j + d[0] * k, s[1] * i + u[1] * j + d[1] * k, s[2] * i + u[2] * j + d[2] * k);
    for (const [i0, j0, i1, j1] of [[1, -1, 1, 1], [-1, 1, -1, -1], [1, 1, -1, 1], [-1, -1, 1, -1]]) this.face([at(a, i0, j0), at(b, i0, j0), at(b, i1, j1), at(a, i1, j1)], j0 > 0 && j1 > 0 ? mulc(c, 1.08) : c, layer, { e, rot: true, sm: [sm(i0, j0, -1), sm(i0, j0, 1), sm(i1, j1, 1), sm(i1, j1, -1)] });
    if (ends) { this.face([at(b, 1, -1), at(b, -1, -1), at(b, -1, 1), at(b, 1, 1)], mulc(c, 1.2), 0, { e, sm: [sm(1, -1, 1), sm(-1, -1, 1), sm(-1, 1, 1), sm(1, 1, 1)] }); this.face([at(a, -1, -1), at(a, 1, -1), at(a, 1, 1), at(a, -1, 1)], mulc(c, 1.2), 0, { e, sm: [sm(-1, -1, -1), sm(1, -1, -1), sm(1, 1, -1), sm(-1, 1, -1)] }); } return this;
  }
  // 길을 따라가는 네모 단면(마루, 처마 끝)
  sweep(pts, w, h, c, layer = 0, { e = .55 } = {}) { for (let i = 0; i + 1 < pts.length; i++) this.beam(pts[i], pts[i + 1], w, h, c, layer, { e, ends: i === 0 || i + 2 === pts.length }); return this; }
  // 기와지붕. (x, z) 가운데, y 처마 높이, w 좌우(용마루 방향), d 앞뒤, h 높이, ridge 용마루 길이, gable: 0이면 우진각, 0~1이면 그 높이부터 박공이 선다(팔작지붕)
  roof(x, y, z, w, d, h, { ridge = w * .55, gable = 0, up = .55, c = C.tile, cr = C.tileDark, thick = .22, soffit = C.redDark, gc = C.red, nx = 14, ns = 6, orn = 1, layer = M.tile, span = 1 } = {}) {
    const W = w / 2, D = d / 2, R = ridge / 2, f = s => .50 * s + .50 * s * s, L = s => gable ? (s < gable ? lerp(W, R, s / gable) : R) : lerp(W, R, s), lift = (t, s) => up * Math.pow(Math.abs(t), 5) * Math.pow(1 - s, 1.5), sg = Math.sign;
    const front = (t, s, q) => { const k = lift(t, s); return [x + t * L(s) + sg(t) * k * .30, y + h * f(s) + k, z + q * (D * (1 - s) + k * .30)]; }, side = (t, s, q) => { const k = lift(t, s); return [x + q * (L(s) + k * .30), y + h * f(s) + k, z + t * D * (1 - s) + sg(t) * k * .30]; };
    const sheet = (fn, s1, tN, flip, vlen) => { const G = [], S = []; for (let j = 0; j <= ns; j++) { const s = s1 * j / ns, row = []; for (let i = 0; i <= tN; i++) row.push(fn(i / tN * 2 - 1, s)); G.push(row); } this.P.def.aFace = [0, 0, layer, 0];
      for (let j = 0; j <= ns; j++) { const row = []; for (let i = 0; i <= tN; i++) { const p = G[j][i], a = G[j][Math.min(tN, i + 1)], b = G[j][Math.max(0, i - 1)], u = G[Math.min(ns, j + 1)][i], v = G[Math.max(0, j - 1)][i]; let n = N3(...cross(sub(a, b), sub(u, v))); if (len(sub(a, b)) < .01) n = N3(0, 1, .4); if (n[1] < 0) n = n.map(q => -q); const o = N3(n[0], n[1] + (j ? 0 : .2), n[2]); const tn = mulc(c, .93 + .14 * vnoise(p[0] * .7 + 3, p[2] * .7 + j * .9)); row.push(this.V(p, n, tn, (fn === fA || fn === fB ? p[0] : p[2]) * span, vlen * s1 * j / ns * span, o)); } S.push(row); }
      for (let j = 0; j < ns; j++) for (let i = 0; i < tN; i++) flip ? this.quad(S[j][i + 1], S[j][i], S[j + 1][i], S[j + 1][i + 1]) : this.quad(S[j][i], S[j][i + 1], S[j + 1][i + 1], S[j + 1][i]); return G[0]; };
    const fA = (t, s) => front(t, s, 1), fB = (t, s) => front(t, s, -1), fC = (t, s) => side(t, s, 1), fD = (t, s) => side(t, s, -1), sl = Math.hypot(D, h), s2 = gable || 1, nz = Math.max(6, Math.round(nx * d / w)); const eave = [];
    eave.push([sheet(fA, 1, nx, false, sl), [0, 0, 1]], [sheet(fB, 1, nx, true, sl), [0, 0, -1]], [sheet(fC, s2, nz, true, Math.hypot(W - R, h)), [1, 0, 0]], [sheet(fD, s2, nz, false, Math.hypot(W - R, h)), [-1, 0, 0]]);
    // 처마 끝: 기와 두께와 서까래 밑면
    for (const [E, n] of eave) { const flip = n[2] < 0 || n[0] > 0; for (let i = 0; i + 1 < E.length; i++) { let a = E[i], b = E[i + 1]; if (flip) [a, b] = [b, a]; const lo = p => [p[0], p[1] - thick, p[2]], inn = p => [x + (p[0] - x) * (1 - 1.15 / W), p[1] - thick + .12, z + (p[2] - z) * (1 - 1.15 / D)], sm0 = N3(n[0], .5, n[2]), sm1 = N3(n[0], -.9, n[2]); this.face([lo(a), lo(b), b, a], mulc(cr, 1.05), 0, { e: 0, n, sm: [sm1, sm1, sm0, sm0] }); this.face([inn(a), inn(b), lo(b), lo(a)], soffit, M.plank, { e: 0, n: [0, -1, 0], sm: [[0, -1, 0], [0, -1, 0], sm1, sm1] }); } }
    // 마루: 용마루, 내림마루, 추녀마루
    const top = y + h, rh = .16 + h * .055, rw = .30 + h * .02; this.box(x, top - .10, z, ridge + .3, rh * 2, rw, cr, 0, { e: .8, skip: 'u' }); if (orn) for (const q of [-1, 1]) { const ox = x + q * (R + .05); this.box(ox, top - .05, z, rw * 1.5, rh * 3.4, rw * 1.15, cr, 0, { e: .8, top: [.62, .8], lean: -q * rw * .35, skip: 'u' }); this.box(ox - q * rw * .30, top + rh * 3.2, z, rw * .95, rh * 1.5, rw * .8, cr, 0, { e: .8, top: [.3, .6], lean: -q * rw * .6, skip: 'u' }); }
    for (const q of [-1, 1]) for (const k of [-1, 1]) { const N = 6, pts = [], s0 = gable || 1; if (gable) { const g = []; for (let i = 0; i <= 4; i++) { const s = lerp(1, gable, i / 4); g.push([x + q * (R - .08), y + h * f(s) + .10, z + k * D * (1 - s)]); } this.sweep(g, rw * .72, rh * 1.3, cr); } for (let i = 0; i <= N; i++) { const s = lerp(s0, -.012, i / N), p = front(q, Math.max(0, s), k); pts.push([p[0], p[1] + .10 + (i === N ? .05 : 0), p[2]]); } this.sweep(pts, rw * .72, rh * 1.3, cr); }
    if (gable) for (const q of [-1, 1]) { const gx = x + q * (R - .42), a = [gx, y + h * f(gable) - .1, z + D * (1 - gable)], b = [gx, y + h * f(gable) - .1, z - D * (1 - gable)], t = [gx, top, z]; this.P.def.aFace = [0, 0, M.plank, 0]; const n = [q, 0, 0], v = [a, b, t].map(p => this.V(p, n, gc, p[2], p[1])); q > 0 ? this.tri(v[0], v[1], v[2]) : this.tri(v[1], v[0], v[2]); }
    return this;
  }
  // 처마 밑의 받침(공포): 앞면을 따라 작은 토막을 늘어놓는다. 길이 l, 간격 gap. (x, z)에서 바깥은 +z
  brackets(x, y, z, l, gap, c1 = C.red, c2 = C.green, s = 1) { const n = Math.max(2, Math.round(l / gap)); this.box(x, y, z, l, .16 * s, .22 * s, c1, 0, { e: .7 }); for (let i = 0; i <= n; i++) { const X = x - l / 2 + l * i / n; this.box(X, y + .16 * s, z + .04 * s, .26 * s, .14 * s, .34 * s, c2, 0, { e: .7 }); this.box(X, y + .30 * s, z + .12 * s, .44 * s, .13 * s, .52 * s, c1, 0, { e: .7 }); } return this; }
  // 뾰족한 삼각 지붕(초가, 천막). 양 끝이 막힌다
  prism(x, y, z, w, d, h, c, layer, { thick = .25, over = .3, cg = c, layerG = layer, sag = 0, e = .5, n = 6 } = {}) {
    const W = w / 2, D = d / 2, slope = q => { for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, P = (t, s) => { const yy = h * s - sag * Math.sin(Math.PI * s) * h; return [x + t * (W + over * 0), y + yy, z + q * D * (1 - s)]; }; const p = q > 0 ? [P(-1, a), P(1, a), P(1, b), P(-1, b)] : [P(1, a), P(-1, a), P(-1, b), P(1, b)], nn = N3(...cross(sub(p[1], p[0]), sub(p[3], p[0]))), o = i === 0 ? N3(0, -.3, q) : i === n - 1 ? [0, 1, 0] : nn; const l = Math.hypot(D, h); this.face(p, c, layer, { e: 0, sm: [N3(p[0][0] < x ? -1 : 1, o[1], o[2]), N3(p[1][0] < x ? -1 : 1, o[1], o[2]), nn, nn], u0: p[0][0], v0: a * l }); } }; slope(1); slope(-1);
    for (const q of [-1, 1]) { const X = x + q * W, a = [X, y, z + D], b = [X, y, z - D], t = [X, y + h, z]; this.P.def.aFace = [0, 0, layerG, 0]; const m = [q, 0, 0], v = [a, b, t].map(p => this.V(p, m, cg, p[2], p[1], N3(q, p[1] > y + .1 ? 1 : -.4, Math.sign(p[2] - z) * .8))); q > 0 ? this.tri(v[0], v[1], v[2]) : this.tri(v[1], v[0], v[2]); if (thick) for (const k of [-1, 1]) this.beam([X, y, z + k * D], [X, y + h, z], thick * .6, thick, mulc(c, .82), 0, { e: .5 }); }
    if (thick) for (const k of [-1, 1]) this.beam([x - W, y, z + k * D], [x + W, y, z + k * D], thick * .6, thick, mulc(c, .78), 0, { e: .5 }); return this;
  }
  // 따로 지어 둔 통 Q를 지금 자리에 찍는다(at 안에서 쓴다. 돌린 각도는 0이나 반 바퀴만)
  stamp(Q, k = 1) { const { o, mx } = this; this.P.stamp(Q, this.cx + mx * o[0], o[1], o[2], mx, this.k < 0 ? -1 : 1, k); return this; }
  geometry() { return this.P.geometry(); }
  get empty() { return [...this.piles.values()].every(P => P.empty); }
}
// 한 통을 메시로. deck: 사람이 올라서는 것(다리), floor: 물 위에 걸린 것의 물 높이(그림자가 물 위에 눕는다)
export const archMeshes = (A, S, o) => [...A.piles.values()].filter(P => !P.empty).map(P => archMesh(P, S, o));
export function archMesh(A, S, { deck = false, floor = -99, span, cast = true } = {}) { const m = new THREE.Mesh(A.geometry(), solid(S, deck ? 'deck' : 'hard')); m.renderOrder = 1; m.matrixAutoUpdate = false; m.userData.cast = cast; m.userData.floor = floor; m.userData.span = span; return m; }