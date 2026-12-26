// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 성벽, 성문, 문루, 해자 다리. x는 성벽 앞면에서 성 안쪽으로 잰 거리(m)
import * as THREE from 'three';
import { Arch, TINT as C, archMesh } from './build.js';
import { M } from './mats.js';
import { glyph } from './props.js';
import { lerp, mulc, mixc, rng, vnoise, clamp } from './util.js';
import { GEO, Z0, Z1 } from './land.js';

// 아래 치수는 성문 폭이 8m인 작은 성의 것이다. 규칙의 성문 폭(GEO.gate)에 맞춰 문루는 GK배, 성벽은 WK배로 짓는다
export const GK = GEO.gate / 4.6, WK = GK * .9;
export const WALL = { h: 6.4, gh: 7.0, thick: 9.4, gz: 9.5, arch: 4, spring: 2.3, rise: 2.7 };
const seg = (a, b, n) => Array.from({ length: n }, (_, i) => [lerp(a, b, i / n), lerp(a, b, (i + 1) / n)]);

// 성벽 한 토막: z0에서 z1까지. 앞면이 조금 뒤로 눕는다
export function wallRun(A, z0, z1, { x = .6, h = WALL.h, thick = WALL.thick - .6, R, inner = true } = {}) {
  const n = Math.max(1, Math.round((z1 - z0) / 5)), lean = .75, pl = 1.5, S0 = [-1, .2, 0], S1 = [1, .2, 0];
  for (const [a, b] of seg(z0, z1, n)) {
    const t = .93 + R() * .14, u0 = a; const F = (y) => x + lean * y / h, face = (y0, y1, c, layer, o = 0) => A.face([[F(y0) - o, y0, a], [F(y0) - o, y0, b], [F(y1) - o, y1, b], [F(y1) - o, y1, a]], mulc(c, t), layer, { e: 0, u0, v0: y0, sm: [S0, S0, S0, S0] });
    face(0, pl, C.stoneDark, M.slab, .16); face(pl, h - 1.0, C.earth, M.earth); face(h - 1.0, h + .02, C.brick, M.brick, .12); A.face([[F(pl) - .16, pl, a], [F(pl) - .16, pl, b], [F(pl), pl + .1, b], [F(pl), pl + .1, a]], mulc(C.stone, 1.05), 0, { e: 0 });
    A.face([[F(h) - .12, h, b], [x + thick, h, b], [x + thick, h, a], [F(h) - .12, h, a]], mulc(C.brickDark, 1.12 * t), M.slab, { e: 0, u0: 0, v0: u0 });
    if (inner) A.face([[x + thick + .5, 0, b], [x + thick + .5, 0, a], [x + thick, h, a], [x + thick, h, b]], mulc(C.earthDark, t), M.earth, { e: 0, u0, sm: [S1, S1, S1, S1] });
  }
  const L = z1 - z0, m = (z0 + z1) / 2, f = x + lean; A.box(f - .10, h - 1.04, m, .34, .16, L, C.stone, 0, { e: .7 }); A.box(f + .12, h, m, .42, .62, L, C.brick, M.brick, { e: .75 });
  const k = Math.round(L / 1.75); for (let i = 0; i < k; i++) { const z = z0 + (i + .5) * L / k; A.box(f + .12, h + .62, z, .46, .74, 1.12, mulc(C.brick, .94 + R() * .14), M.brick, { e: .8 }); A.box(f + .12, h + 1.36, z, .62, .13, 1.26, C.stoneDark, 0, { e: .8 }); }
  A.box(x + thick - .2, h, m, .30, .50, L, C.brick, M.brick, { e: .75 });
}
// 밖으로 튀어나온 치성과 그 위의 정자
export function bastion(A, z, R, { w = 9, out = 3.2, h = WALL.h + .5, tower = true } = {}) {
  A.box(2.6, 0, z, (out + 6), 1.5, w + .5, C.stoneDark, M.slab, { e: .6, top: [.985, .97] }); A.box(2.6, 1.5, z, out + 5.4, h - 2.5, w, C.earth, M.earth, { e: .6, top: [.95, .95] }); A.box(2.6, h - 1.0, z, out + 5.2, 1.0, w - .3, C.brick, M.brick, { e: .7, layerTop: M.slab });
  const X0 = 2.6 - (out + 5.2) / 2, W = w - .3; const mer = (x, zz, a, b) => { A.box(x, h, zz, a, 1.0, b, C.brick, M.brick, { e: .8 }); A.box(x, h + 1.0, zz, a + .14, .12, b + .14, C.stoneDark, 0, { e: .8 }); }; for (let i = 0; i < 5; i++) mer(X0 + .3, z - W / 2 + (i + .5) * W / 5, .45, 1.15); for (const q of [-1, 1]) for (let i = 0; i < 4; i++) mer(X0 + .9 + i * 1.75, z + q * (W / 2 - .25), 1.1, .45);
  if (!tower) return; const y = h, cx = 3.1; A.box(cx, y, z, 6.2, .25, 6.4, C.stone, M.slab, { e: .7 }); for (const q of [-1, 1]) for (const k of [-1, 0, 1]) A.post(cx + q * 2.5, y + .25, z + k * 2.6, .17, 2.5, C.red, M.grain); A.box(cx, y + .25, z, 3.6, 2.4, 4.0, C.plaster, M.plaster, { e: .8 }); A.box(cx - 1.84, y + .7, z, .1, 1.4, 2.4, C.woodPale, M.lattice, { e: .8 }); A.box(cx, y + .7, z + 2.04, 2.0, 1.4, .1, C.woodPale, M.lattice, { e: .8 });
  A.at(cx, 0, z, Math.PI / 2, () => { A.box(0, y + 2.68, 0, 6.4, .3, 5.6, C.red, 0, { e: .7 }); A.roof(0, y + 3.05, 0, 8.6, 7.8, 2.7, { ridge: 4.4, gable: .42, up: .5, nx: 10, ns: 5 }); });
}
// 성문 터널이 뚫린 가운데 토막
function gateBody(A, R) {
  const { gh: h, gz: Z, arch: r, spring: s, rise } = WALL, T = WALL.thick + 1.2, lean = .6, F = y => lean * y / h, N = 14, arc = i => { const a = Math.PI * i / N; return [-r * Math.cos(a), s + rise * Math.sin(a)]; }, S0 = [-1, .1, 0];
  const quad = (z0, z1, y0a, y0b, y1a, y1b, c, layer, o = 0) => A.face([[F(y0a) - o, y0a, z0], [F(y0b) - o, y0b, z1], [F(y1b) - o, y1b, z1], [F(y1a) - o, y1a, z0]], c, layer, { e: 0, u0: z0, v0: Math.min(y0a, y0b), sm: [S0, S0, S0, S0] });
  const top = s + rise + .9; for (const q of [-1, 1]) { const a = q < 0 ? -Z : r, b = q < 0 ? -r : Z; for (const [z0, z1] of seg(a, b, 2)) { quad(z0, z1, 0, 0, 1.7, 1.7, C.stone, M.slab, .14); quad(z0, z1, 1.7, 1.7, top, top, C.brick, M.brick); A.face([[F(1.7) - .14, 1.7, z0], [F(1.7) - .14, 1.7, z1], [F(1.7) + .02, 1.76, z1], [F(1.7) + .02, 1.76, z0]], mulc(C.stone, 1.05), 0, { e: 0 }); } }
  for (let i = 0; i < N; i++) { const [z0, y0] = arc(i), [z1, y1] = arc(i + 1); A.face([[F(y0), y0, z0], [F(y1), y1, z1], [F(top), top, z1], [F(top), top, z0]], C.brick, M.brick, { e: 0, uv: [[z0, y0], [z1, y1], [z1, top], [z0, top]], n: [-1, .08, 0], sm: [S0, S0, S0, S0] }); }
  for (const [z0, z1] of seg(-Z, Z, 4)) quad(z0, z1, top, top, h + .02, h + .02, C.brick, M.brick);
  // 옆면과 뒷면, 윗면
  for (const q of [-1, 1]) A.face(q > 0 ? [[0, 0, Z], [T, 0, Z], [T - .3, h, Z], [F(h), h, Z]] : [[T, 0, -Z], [0, 0, -Z], [F(h), h, -Z], [T - .3, h, -Z]], C.brickDark, M.brick, { e: .6 });
  for (const q of [-1, 1]) A.face(q > 0 ? [[T, 0, Z], [T, 0, r], [T - .3, h, r], [T - .3, h, Z]] : [[T, 0, -r], [T, 0, -Z], [T - .3, h, -Z], [T - .3, h, -r]], C.brickDark, M.brick, { e: .5 }); A.face([[T - .15, s + rise, r], [T - .15, s + rise, -r], [T - .3, h, -r], [T - .3, h, r]], C.brickDark, M.brick, { e: .4 });
  A.face([[F(h), h, Z], [T - .3, h, Z], [T - .3, h, -Z], [F(h), h, -Z]], mulc(C.stone, .95), M.slab, { e: 0 });
  // 굴 안쪽
  for (const q of [-1, 1]) A.face(q < 0 ? [[T, 0, -r], [0, 0, -r], [F(s), s, -r], [T, s, -r]].reverse().map((p, i, a) => a[(i + 2) % 4]) : [[T, 0, r], [0, 0, r], [F(s), s, r], [T, s, r]], mulc(C.stoneDark, .30), M.slab, { e: 0, n: [0, 0, -q] });
  for (let i = 0; i < N; i++) { const [z0, y0] = arc(i), [z1, y1] = arc(i + 1), m = [0, -(y0 + y1) / 2 + s, -(z0 + z1) / 2], l = Math.hypot(...m) || 1; A.face([[F(y0), y0, z0], [T, y0, z0], [T, y1, z1], [F(y1), y1, z1]], mulc(C.brickDark, .24), M.brick, { e: 0, n: m.map(v => v / l), v0: i * .8 }); }
  // 홍예돌: 문을 두른 돌테
  for (let i = 0; i < 15; i++) { const a0 = Math.PI * i / 15, a1 = Math.PI * (i + 1) / 15, p = (a, k) => [-(r + k) * Math.cos(a), s + (rise + k) * Math.sin(a)], q = [p(a0, .02), p(a1, .02), p(a1, .78), p(a0, .78)], x = .02 - .20; const o = q.map(([z, y]) => [F(y) + x, y, z]); A.face([o[0], o[1], o[2], o[3]], mulc(C.stone, .92 + R() * .16), M.plain, { e: .85, n: [-1, 0, 0], sm: o.map(p => { const dz = p[2], dy = p[1] - s, l = Math.hypot(dz, dy) || 1; return [-.7, dy / l * .7, dz / l * .7]; }) }); const inn = [o[0], o[1]]; A.face([[inn[0][0] + 1, inn[0][1], inn[0][2]], [inn[1][0] + 1, inn[1][1], inn[1][2]], inn[1], inn[0]], mulc(C.stoneDark, .8), 0, { e: .5 }); }
  for (const q of [-1, 1]) { A.box(.02, 0, q * (r + .37), .5, s, .8, C.stone, M.slab, { e: .85 }); A.box(-.25, 0, q * (r + 1.35), .9, .55, 1.1, C.stoneDark, M.plain, { e: .9 }); }
  // 위쪽 띠와 여장
  A.box(F(h) - .10, h - .55, 0, .36, .18, Z * 2 + .1, C.stone, 0, { e: .8 }); const f = F(h); A.box(f + .12, h, 0, .42, .62, Z * 2, C.brick, M.brick, { e: .75 }); const k = 11; for (let i = 0; i < k; i++) { const z = -Z + (i + .5) * Z * 2 / k; A.box(f + .12, h + .62, z, .46, .74, 1.14, mulc(C.brick, .95 + R() * .12), M.brick, { e: .8 }); A.box(f + .12, h + 1.36, z, .62, .13, 1.28, C.stoneDark, 0, { e: .8 }); }
  for (const q of [-1, 1]) for (let i = 0; i < 5; i++) { const x = 1.6 + i * 1.8; A.box(x, h, q * (Z - .22), 1.1, 1.2, .42, C.brick, M.brick, { e: .8 }); A.box(x, h + 1.2, q * (Z - .22), 1.24, .12, .56, C.stoneDark, 0, { e: .8 }); }
  // 현판
  A.box(-.16, top + .02, 0, .16, .92, 3.4, C.indigo, 0, { e: .9 }); for (const [y, z, a, b] of [[top - .06, 0, .13, 3.7], [top + .92, 0, .13, 3.7], [top, -1.78, 1.0, .13], [top, 1.78, 1.0, .13]]) A.box(-.22, y, z, .22, a, b, C.gold, 0, { e: .8 }); A.at(-.25, top + .48, 0, -Math.PI / 2, () => { { const k = .72 * (A.mx < 0 ? -1 : 1); glyph(A, '大', k, 0, .66); glyph(A, '門', -k, 0, .66); } });
}
// 두 층 문루
function gateTower(A) {
  const y = WALL.gh, cx = 5.6; A.box(cx, y, 0, 9.0, .32, 16.4, C.stone, M.slab, { e: .8 }); const Y = y + .32;
  // 아래층: 붉은 기둥, 살창, 회벽
  for (let i = 0; i <= 6; i++) for (const q of [-1, 1]) A.post(cx + q * 3.9, Y, -7.5 + i * 2.5, .20, 2.6, C.red, M.grain); for (const q of [-1, 1]) for (const k of [-1.3, 1.3]) A.post(cx + k, Y, q * 7.5, .20, 2.6, C.red, M.grain);
  A.box(cx, Y, 0, 5.8, 2.6, 13.2, C.plaster, M.plaster, { e: .8 }); for (const q of [-1, 1]) for (let i = 0; i < 5; i++) { const z = -5 + i * 2.5; A.box(cx + q * 2.94, Y, z, .12, 2.3, 2.0, i === 2 ? C.redDark : C.red, i === 2 ? M.plank : M.lattice, { e: .85 }); } for (const q of [-1, 1]) for (const k of [-1.45, 1.45]) A.box(cx + k, Y + .5, q * 6.64, 1.9, 1.7, .12, C.red, M.lattice, { e: .85 });
  A.box(cx, Y + 2.6, 0, 8.2, .30, 15.4, C.red, 0, { e: .8 }); A.at(cx, 0, 0, Math.PI / 2, () => { for (const q of [0, Math.PI]) A.at(0, 0, 0, q, () => A.brackets(0, Y + 2.86, 4.05, 15.2, 1.25, C.red, C.green, .85)); }); for (const q of [0, Math.PI]) A.at(cx, 0, 0, q, () => A.brackets(0, Y + 2.86, 7.55, 8, 1.3, C.red, C.green, .85));
  A.at(cx, 0, 0, Math.PI / 2, () => {
    A.roof(0, Y + 3.25, 0, 19.0, 11.6, 1.9, { ridge: 12, up: .62, nx: 16, ns: 5, orn: 0 });
    // 위층: 난간과 살창
    const y2 = Y + 4.35; A.box(0, y2, 0, 12.6, .7, 5.6, C.redDark, M.plank, { e: .7 }); for (const q of [-1, 1]) { A.box(0, y2 + 1.28, q * 2.72, 12.4, .10, .12, C.red, 0, { e: .7 }); for (let i = 0; i <= 10; i++) A.box(-6.1 + i * 1.22, y2 + .7, q * 2.72, .12, .62, .12, C.red, 0, { e: .7 }); A.box(q * 6.15, y2 + 1.28, 0, .12, .10, 5.4, C.red, 0, { e: .7 }); }
    A.box(0, y2 + .7, 0, 10.6, 1.9, 3.8, C.plaster, M.plaster, { e: .8 }); for (const q of [-1, 1]) { for (let i = 0; i < 5; i++) A.box(-4.2 + i * 2.1, y2 + .8, q * 1.94, 1.7, 1.6, .12, C.red, M.lattice, { e: .85 }); for (let i = 0; i <= 5; i++) A.post(-5.25 + i * 2.1, y2 + .7, q * 2.0, .14, 1.95, C.red); A.box(q * 5.34, y2 + .8, 0, .12, 1.6, 2.2, C.red, M.lattice, { e: .85 }); }
    A.box(0, y2 + 2.62, 0, 11.6, .24, 4.8, C.red, 0, { e: .8 }); for (const q of [0, Math.PI]) A.at(0, 0, 0, q, () => A.brackets(0, y2 + 2.82, 2.3, 11.4, 1.14, C.red, C.green, .75));
    A.roof(0, y2 + 3.15, 0, 15.0, 8.2, 2.9, { ridge: 9.4, gable: .40, up: .72, nx: 16, ns: 6 });
  });
}
// 다리: 판자 바닥, 난간, 말뚝. r은 land.rivers의 하나
export function bridge(A, land, r, { stone = false, rail = true } = {}) {
  const R0 = r.half + 2.5, B = GEO.bridge, H = x => land.deckAt(r.x + x, 0) - r.y, n = Math.round(R0 * 2 / .62), hw = B + .28; for (let i = 0; i < n; i++) { const x0 = -R0 + i * R0 * 2 / n, x1 = x0 + R0 * 2 / n - .035, y0 = H(x0 + .02), y1 = H(x1), t = .90 + vnoise(i * 1.7, r.i) * .22, j = (vnoise(i * 2.3, 8) - .5) * .16, c = mulc(mixc(C.wood, C.woodPale, vnoise(i * .9, 3) * .55), t * (.90 + vnoise(i * 3.1, 6) * .2)); const cut = (vnoise(i * 5.1, 2) - .5) * B * 1.3; for (const [a, b, k] of [[-hw + j, cut - .02, 1], [cut + .02, hw + j, .93 + vnoise(i * 2.9, 4) * .14]]) A.beam([(x0 + x1) / 2, (y0 + y1) / 2 - .10, a], [(x0 + x1) / 2, (y0 + y1) / 2 - .10, b], x1 - x0, .2, mulc(c, k), M.grain, { e: .8 }); }
  const ends = [-1, 1]; for (const q of ends) { const pts = []; for (let i = 0; i <= 10; i++) { const x = -R0 + i * R0 / 5; pts.push([x, H(clamp(x, -R0 + .05, R0 - .05)) - .42, q * (B - .8)]); } A.sweep(pts, .34, .46, C.woodDark, M.grain); }
  const rc = r.k === 'moat' ? C.red : C.wood, rd = r.k === 'moat' ? C.redDark : C.woodDark; if (rail) for (const q of ends) { const m = Math.round(R0 * 2 / 2.4), top = [], mid = []; for (let i = 0; i <= m; i++) { const x = -R0 + .3 + i * (R0 * 2 - .6) / m, y = H(x), big = i % m === 0; A.box(x, y - .3, q * (B + .12), big ? .36 : .20, big ? 1.75 : 1.38, big ? .36 : .20, big ? rd : rc, M.grain, { e: .85 }); A.box(x, y + (big ? 1.45 : 1.08), q * (B + .12), big ? .5 : .28, big ? .24 : .12, big ? .5 : .28, C.woodDark, 0, { e: .8, top: [.55, .55] }); top.push([x, y + .92, q * (B + .12)]); mid.push([x, y + .46, q * (B + .12)]); } A.sweep(top, .15, .16, rc, M.grain); A.sweep(mid, .10, .11, rc, M.grain); }
  const P = []; const bays = r.k === 'moat' ? 3 : 4, zp = B - .95; for (let i = 0; i <= bays; i++) { const x = -r.half + 1.4 + i * (r.half * 2 - 2.8) / bays, y = H(x) - .5; for (const z of [-zp, -zp / 3, zp / 3, zp]) { A.post(x, -r.bed - .3, z, .26, y + r.bed + .3, C.woodDark, M.bark, { sides: 7 }); P.push({ x: r.x + A.mx * x, z, s: .3 }); } A.box(x, y - .06, 0, .36, .34, B * 2 - .2, C.woodDark, M.grain, { e: .7 }); for (const q of [-1, 1]) A.beam([x, y - 1.2, q * zp], [x, y, q * (zp - 2.4)], .12, .16, C.woodDark, M.grain); } return P;
}
export const deckSpan = r => [r.x, r.half + 2.55, GEO.bridge + .32, r.y + .66];
// 해자 벽(돌축대)
function moatWalls(A, r) { for (const q of [-1, 1]) for (const [a, b] of seg(Z0, Z1, Math.round((Z1 - Z0) / 6))) { const x = q * (r.half + .04), w = q * (r.half - r.edge + .04), y = -r.bed + .04, F = q < 0 ? [[w, y, b], [w, y, a], [x, .05, a], [x, .05, b]] : [[w, y, a], [w, y, b], [x, .05, b], [x, .05, a]]; A.face(F, mulc(C.stoneDark, .80 + vnoise(a, q) * .2), M.slab, { e: 0, u0: a, v0: 0 }); A.box(x + q * .56, -.10, (a + b) / 2, 1.3, .22, b - a - .05, mulc(C.stone, .90 + vnoise(a * .7, q + 5) * .16), M.plain, { e: .85 }); } }

// 성문 구역 전체. 반환: { group, archers, breakGate(), update }
export function buildCastle(land, bf) {
  const g = new THREE.Group(), d = land.dir, gx = land.gateX, r = land.rivers.find(k => k.k === 'moat'), R = rng(land.seed + 5), y0 = land.level(gx), A = new Arch(gx, d, y0), F = new Arch(gx, d, y0);
  const side = WALL.gz * GK / WK, zf = GEO.edgeZ - 6; A.scale(GK, () => { gateBody(A, R); gateTower(A); }); A.scale(WK, () => { wallRun(A, Z0 / WK, -side, { R }); wallRun(A, side, zf / WK, { R }); bastion(A, -46 / WK, R); bastion(A, -98 / WK, R, { tower: false }); }); F.scale(WK, () => { wallRun(F, zf / WK, (Z1 + 13) / WK, { R }); bastion(F, 50 / WK, R, { tower: false }); });
  const B = new Arch(r.x, d, r.y); moatWalls(B, r); const piles = bridge(B, land, r);
  // 성벽 위의 깃발
  const flags = [], fl = (B, x, y, z, h, s) => { B.post(x, y, z, .10, h, C.woodDark, M.grain, { sides: 6, r2: .07 }); B.box(x, y + h, z, .14, .42, .14, C.gold, 0, { e: .7, top: [.2, .2] }); flags.push([gx + d * x, y0 + y + h - .1, z, s, 1 - bf.attacker]); }, wh = WALL.h * WK, hh = WALL.gh * GK; for (const [z, h] of [[-23, 6.4], [-32, 5.9], [-58, 6.4], [-70, 5.9], [-82, 6.4], [22, 5.6]]) fl(A, 2.6, wh, z, h, 1.35); for (const q of [-1, 1]) fl(A, 2.2, hh, q * (WALL.gz * GK - 1.2), 6, 1.35); fl(F, 2.6, wh, 38, 5, 1.2); fl(F, 2.6, wh, 64, 5, 1.2);
  // 궁수 자리: 여장 바로 뒤
  const archers = [], put = (x, y, z) => archers.push({ x: gx + d * x, y: y0 + y, z, yaw: d > 0 ? Math.PI : 0 }); for (const q of [-1, 1]) { for (const z of [4.4, 6.8, 9.2, 11.6]) put(1.75 * GK, hh, q * z); for (const z of [16.2, 18.6, 21, 23.4]) put(2.2 * WK, wh, q * z); } for (const z of [-25.8, -28.2, -30.6, -33]) put(2.2 * WK, wh, z); for (const z of [-2, 0, 2]) put(1.75 * GK, hh, z);
  g.add(archMesh(A, bf.S), archMesh(F, bf.S), archMesh(B, bf.S, { deck: true, floor: r.y + r.water, span: deckSpan(r) })); return { group: g, archers, piles, flags };
}
