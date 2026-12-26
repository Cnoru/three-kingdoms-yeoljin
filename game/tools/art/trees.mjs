// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 나무 그림: 붓 자국 수천 개를 겹쳐 세워 둘 나무를 칠한다. 손으로 그린 그림이 들어오기 전의 임시 그림이고, 같은 이름의 파일로 바꾸면 그대로 바뀐다.
//   node tools/art/trees.mjs [이름 ...] [--look 폴더]     결과: assets/field/tree-<이름>.webp (높이 512 안쪽, 바닥 가운데가 발밑). 다음에 field.mjs로 크기를 잰다
// 두 배로 크게 칠하고 반으로 줄인다. 해는 왼쪽 위 뒤편: 잎 덩어리마다 위 테두리가 밝고 아래가 어둡다
import path from 'node:path'; import { existsSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
import { Canvas, rng, noise, clamp, lerp, smooth, mix, mul, hex, TAU, sheet } from './brush.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, '../../assets/field'), arg = process.argv.slice(2), li = arg.indexOf('--look'), look = li >= 0 ? arg[li + 1] : null, want = arg.filter((a, i) => !a.startsWith('--') && !(li >= 0 && i === li + 1));
const P = l => l.map(hex), ramp = (pal, t) => { t = clamp(t) * (pal.length - 1); const i = Math.min(pal.length - 2, Math.floor(t)); return mix(pal[i], pal[i + 1], t - i); };
const BARK = { oak: P(['#2a1d15', '#4d3726', '#77583d', '#a58561', '#d3b68b']), pine: P(['#2c1a13', '#5a3322', '#8a5236', '#b87a52', '#dfae7f']), grey: P(['#29231f', '#4b423a', '#756a5d', '#a4967f', '#d2c3a6']), dark: P(['#1d1411', '#3a2822', '#5c4337', '#87695a', '#b9988a']) };

// 줄기와 가지: 점들을 잇는 굽은 선을 따라 나뭇결을 여러 가닥 겹친다. 왼쪽 가장자리가 밝고 오른쪽이 어둡다
function curve(p, n = 9) { const o = [], at = i => p[clamp(i, 0, p.length - 1)]; for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < n; k++) { const t = k / n, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), f = q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); o.push([f(0), f(1)]); } o.push(p[p.length - 1]); return o; }
// 나무 한 그루의 줄기와 가지를 모아 두었다가(add) 한꺼번에 칠한다(paint): 테두리 먼저, 나뭇결 나중. 그래야 이음매에 검은 줄이 생기지 않는다
class Wood {
  constructor(c, R, pal) { this.c = c; this.R = R; this.pal = pal; this.L = []; }
  // flare: 밑동이 벌어지는 정도
  add(pts, w0, w1, dim = 1, flare = 0) { const S = curve(pts), n = S.length - 1, W = S.map((_, i) => lerp(w0, w1, Math.pow(i / n, .8)) + w0 * flare * Math.pow(1 - i / n, 9)); this.L.push({ S, W, dim, n }); return S; }
  paint() {
    const { c, R, pal } = this; for (const { S, W, dim, n } of this.L) for (let i = 0; i < n; i++) c.blade(S[i][0], S[i][1], S[i + 1][0], S[i + 1][1], W[i] + 4.5, W[i + 1] + 4.5, mul(pal[0], dim), mul(pal[0], dim), .96);
    for (const { S, W, dim, n } of this.L) {
      const nor = i => { const a = S[Math.max(0, i - 1)], b = S[Math.min(n, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; }, m = Math.max(2, Math.round(W[0] / 4.2)), order = [...Array(m).keys()].sort(() => R() - .5);
      for (const k of order) { const o = k / (m - 1) * 2 - 1, j = R.s() * .1; for (let i = 0; i < n; i++) { const a = nor(i), b = nor(i + 1), q = clamp(o * .86 + j + (noise(i * .3, k * 7.7) - .5) * .3, -.94, .94), side = q * (a[0] >= 0 ? 1 : -1), up = -a[1] * q * .5, t = .5 - side * .36 + up * .25 + (noise(i * .7 + k * 3.1, k * 1.3) - .5) * .55, wa = W[i], wb = W[i + 1]; c.blade(S[i][0] + a[0] * q * wa / 2, S[i][1] + a[1] * q * wa / 2, S[i + 1][0] + b[0] * q * wb / 2, S[i + 1][1] + b[1] * q * wb / 2, Math.max(1.4, wa / m * 1.5), Math.max(1.2, wb / m * 1.5), mul(ramp(pal, t), dim), mul(ramp(pal, t + R.s() * .06), dim), .92); } }
      if (W[0] > 18) for (let q = 0; q < n * 1.8; q++) { const i = R.i(n), a = nor(i), o = R.s() * .78, x = S[i][0] + a[0] * o * W[i] / 2, y = S[i][1] + a[1] * o * W[i] / 2, dx = S[i + 1][0] - S[i][0], dy = S[i + 1][1] - S[i][1], L = Math.hypot(dx, dy) || 1, l = R.r(6, 24), dk = R() < .62; c.blade(x, y, x + dx / L * l + R.s() * 3, y + dy / L * l, 2.4, .8, mul(pal[dk ? 0 : 4], dim), mul(pal[dk ? 0 : 3], dim), dk ? .75 : .6); }
    } this.L.length = 0; }
}
// 잎 한 장씩의 모양
const LEAF = {
  oval: (c, R, x, y, s, q, a) => c.leaf(x, y, R() * TAU, s * R.r(1.0, 1.5), s * R.r(.62, .85), q, a, { lite: .12 }),
  up: (c, R, x, y, s, q, a) => c.leaf(x, y, -TAU / 4 + R.s() * .7, s * R.r(1.1, 1.7), s * R.r(.6, .8), q, a, { lite: .12 }),
  maple: (c, R, x, y, s, q, a) => { const r = R() * TAU; for (let k = 0; k < 5; k++) { const t = r + (k - 2) * .72, L = s * (k === 2 ? 1.05 : Math.abs(k - 2) === 1 ? .9 : .62); c.leaf(x + Math.cos(t) * L * .42, y + Math.sin(t) * L * .42, t, L, s * .40, q, a, { tip: .6, lite: .08 }); } },
  fan: (c, R, x, y, s, q, a) => { const r = -TAU / 4 + R.s() * 1.5; for (let k = -2; k <= 2; k++) { const t = r + k * .3; c.leaf(x + Math.cos(t) * s * .42, y + Math.sin(t) * s * .42, t, s * 1.0, s * .42, mul(q, 1 + k * .03), a, { tip: .45 }); } },
  petal: (c, R, x, y, s, q, a) => { const r = R() * TAU; for (let k = 0; k < 5; k++) { const t = r + k * TAU / 5; c.blob(x + Math.cos(t) * s * .36, y + Math.sin(t) * s * .36, s * .30, s * .26, t, q, a); } c.blob(x, y, s * .13, s * .13, 0, '#c2455f', a); },
};
// 잎 덩어리 하나: 어두운 밑칠 → 가운데 빛깔 → 위쪽의 밝은 잎 → 테두리에 반짝이는 잎
function clump(c, R, x, y, rx, ry, pal, { leaf = 'oval', size = 13, dim = 0, dens = 1, rag = .16, seed = 0, gap = 0 } = {}) {
  const L = LEAF[leaf], n = rx * ry / (size * size) * dens, edge = a => 1 + (noise(Math.cos(a) * 1.9 + seed * 3.1 + 5, Math.sin(a) * 1.9 + seed) - .5) * 2 * rag;
  const pt = (k, up) => { const a = R() * TAU, r = Math.pow(R(), k) * edge(a); return [Math.cos(a) * r, Math.sin(a) * r * (up && Math.sin(a) > 0 ? .55 : 1)]; };
  for (let i = 0; i < n * 5.2; i++) { const [u, v] = pt(.45); if (gap && noise(x * .02 + u * 3 + seed, y * .02 + v * 3) < gap) continue; L(c, R, x + u * rx, y + v * ry, size * R.r(.9, 1.2), ramp(pal, .02 + R() * .14 + (1 - v) * .05 - dim * .1), .96); }
  for (let i = 0; i < n * 6.5; i++) { const [u, v] = pt(.55, true); if (gap && noise(x * .02 + u * 3 + seed, y * .02 + v * 3) < gap + .04) continue; const h = -v * .5 + .5, t = .16 + h * .42 - u * .07 + (noise(u * 3.3 + seed * 7, v * 3.3 + 3) - .5) * .42 + R.s() * .09 - dim * .22; if (t < .16 && R() < .5) continue; L(c, R, x + u * rx * .98, y + v * ry * .96 - ry * .03, size * R.r(.8, 1.12), ramp(pal, t), .95); }
  for (let i = 0; i < n * 2.6; i++) { const a = -TAU / 4 - .25 + R.g() * .95, r = Math.sqrt(R.r(.32, 1)) * edge(a), u = Math.cos(a) * r, v = Math.sin(a) * r, t = .60 + r * .26 - u * .08 + R.s() * .1 - dim * .26 + (noise(u * 4 + seed, v * 4 + 8) - .5) * .3; if (noise(u * 5 + seed * 2, v * 5) < .38) continue; L(c, R, x + u * rx, y + v * ry, size * R.r(.75, 1.05), ramp(pal, t), .96); }
  for (let i = 0; i < n * .55; i++) { const a = -TAU / 4 - .35 + R.g() * .8, r = R.r(.86, 1.04) * edge(a); L(c, R, x + Math.cos(a) * r * rx, y + Math.sin(a) * r * ry, size * R.r(.6, .95), ramp(pal, 1 - dim * .3 - R() * .1), .98); }
}
// 잎 층 한 장: 옆으로 퍼진 잎 뭉치. 위가 밝고 밑이 어둡고, 밑자락은 잎이 삐져나와 들쭉날쭉하다. G는 층 전체의 밝기
function pad(c, R, x, y, w, h, pal, { leaf, size, G, seed, dens = 1 }) {
  const L = LEAF[leaf], n = w * h / (size * size) * dens, edge = a => 1 + (noise(Math.cos(a) * 2.3 + seed, Math.sin(a) * 2.3 + seed * 1.7) - .5) * .62, sag = u => u * u * h * .42, put = (u, v, k, t) => L(c, R, x + u * w, y + v * h + sag(u), size * k, ramp(pal, clamp(t * G - u * .05, .01, 1)), .97);
  for (let i = 0; i < n * 3.4; i++) { const a = R() * TAU, r = Math.pow(R(), .42) * edge(a) * 1.05; put(Math.cos(a) * r, Math.sin(a) * r + .16, R.r(.9, 1.25), .05 + R() * .13); }
  const B = []; for (let i = 0; i < n * 5.2; i++) { const a = R() * TAU, r = Math.sqrt(R()) * edge(a), u = Math.cos(a) * r, v = Math.sin(a) * r; B.push([u, v, R()]); } B.sort((a, b) => b[1] - a[1] + (a[2] - b[2]) * .5);
  for (const [u, v, q] of B) { const lump = noise(u * w / 58 + seed * 3, v * h / 34 + seed), k = (.5 - v * .5) * .62 + (lump - .5) * .95 + .05; if (k < .16 && q < .55) continue; put(u, v, R.r(.82, 1.15), .13 + clamp(k) * .74 + R.s() * .07); }
  for (let i = 0; i < n * .8; i++) { const u = R.s(), v = -Math.sqrt(1 - u * u) * (.62 + R() * .42), lump = noise(u * w / 58 + seed * 3, v * h / 34 + seed); if (lump < .36) continue; put(u, v, R.r(.7, 1.0), .74 + lump * .22 + R.s() * .08); }
}
// 넓은 우듬지: 층을 위에서 아래로 겹친다. 층 사이로 어두운 속과 굵은 가지가 비친다. top은 우듬지 꼭대기, bot은 밑자락, half(t)는 높이마다의 반너비
function crown(c, R, cx, top, bot, half, pal, { leaf = 'oval', size = 14, rows = 5, pw = 150, ph = 62, boughs = [], bark, dens = 1, thin = .30 } = {}) {
  const L = LEAF[leaf], P = []; for (let r = 0; r < rows; r++) { const t = r / (rows - 1), y = lerp(top + ph * 1.05, bot - ph * .9, t), H = half(t), n = Math.max(1, Math.round(H * 2 / (pw * 1.42))); for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) * 2 - 1 : R.s() * .2, w = pw * R.r(.80, 1.22) * (n < 2 ? 1.1 : 1); P.push({ x: clamp(cx + u * Math.max(0, H - w * .72) + R.s() * pw * .30, w * 1.24 + 22, c.w - w * 1.24 - 22), y: Math.max(top + ph * 1.1, y + R.s() * ph * .72 + u * u * ph * .35), w, h: ph * R.r(.80, 1.28), u, t, s: R() * 90 }); } }
  for (const p of P) for (let i = 0, n = p.w * p.h / (size * size) * 2.6; i < n; i++) { const a = R() * TAU, q = Math.sqrt(R()) * 1.12, x = p.x + Math.cos(a) * q * p.w, y = p.y + Math.sin(a) * q * p.h + p.h * .5; if (noise(x * .016 + p.s * 0, y * .02) < thin) continue; L(c, R, x, y, size * R.r(.9, 1.2), ramp(pal, .02 + R() * .10), .96); }
  if (bark) { const wd = new Wood(c, R, bark); for (const b of boughs) wd.add(...b); wd.paint(); }
  P.sort((a, b) => a.y - b.y); for (const p of P) pad(c, R, p.x, p.y, p.w, p.h, pal, { leaf, size, G: lerp(1.12, .74, p.t) * (1 - Math.max(0, p.u) * .12), seed: p.s, dens }); return P;
}
// 가지를 뻗는다. 끝점들을 tips에 모은다
function grow(wd, x, y, ang, len, w, depth, tips, o = {}) {
  const { fork = 2, spread = .62, bend = .25, keep = .74, minw = 2, dim = .82 } = o, R = wd.R, k = R.s() * bend, a1 = ang + k, x1 = x + Math.cos(ang + k * .5) * len * .5, y1 = y + Math.sin(ang + k * .5) * len * .5, x2 = x1 + Math.cos(a1) * len * .5, y2 = y1 + Math.sin(a1) * len * .5, w2 = Math.max(minw, w * .66);
  wd.add([[x, y], [x1 + R.s() * w * .4, y1 + R.s() * w * .3], [x2, y2]], w, w2, dim + depth * .05); if (!depth) { tips.push([x2, y2, a1]); return; }
  const n = fork + (R() < .4 ? 1 : 0); for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) * 2 - 1 : 0; grow(wd, x2, y2, a1 + t * spread * R.r(.7, 1.2) + R.s() * .15, len * keep * R.r(.78, 1.12), w2 * R.r(.72, 1), depth - 1, tips, o); }
}
// 뿌리와 밑동 둘레의 풀
const roots = (wd, x, y, w) => { for (const s of [-1, 1, -.45, .5]) wd.add([[x + s * w * .16, y - w * .9], [x + s * w * .5, y - w * .26], [x + s * w * 1.05, y + 2]], w * .42, w * .10, .92); };
function sod(c, R, x, y, w, grass = P(['#3c4a24', '#5d7033', '#8a9a4c'])) { for (let i = 0; i < w * 1.5; i++) { const u = R.g() * w * 1.35, h = R.r(8, 26) * (1 - Math.abs(u) / w / 3.4); c.blade(x + u, y + 5, x + u + R.s() * 8, y + 4 - h, 3.2, .7, grass[0], R.pick(grass.slice(1)), .95, R.s() * 3); } }
// 넓은 우듬지: 돔 모양으로 잎 덩어리를 놓고 위에서 아래로 칠한다
function dome(R, cx, cy, rx, ry, n, r0, r1, flat = .5) { const L = []; for (let t = 0; L.length < n && t < n * 60; t++) { const a = R() * TAU, q = Math.pow(R(), .6), x = cx + Math.cos(a) * q * rx, y = cy + Math.sin(a) * q * ry * (Math.sin(a) > 0 ? flat : 1), r = R.r(r0, r1) * (1 - q * .22); if (L.some(p => Math.hypot(p.x - x, (p.y - y) * 1.35) < (p.r + r) * .5)) continue; L.push({ x, y, r, q }); } return L.sort((a, b) => a.y - b.y + (a.q - b.q) * 30); }

const GREEN = P(['#1f3318', '#33521f', '#55782b', '#83a13c', '#b5c65c', '#e0e28c']), T = {
  oak() {
    const R = rng(101), W = 1200, H = 1024, c = new Canvas(W, H), x = W / 2, y = H - 20, wd = new Wood(c, R, BARK.oak); for (const [a, l, w] of [[-2.5, 190, 46], [-2.0, 240, 50], [-1.5, 240, 54], [-1.1, 236, 48], [-.66, 190, 44]]) grow(wd, x + Math.cos(a) * 16, y - 190, a, l, w, 1, [], { spread: .4, bend: .15, keep: .6 });
    roots(wd, x, y, 84); wd.add([[x + 6, y + 2], [x - 10, y - 80], [x + 6, y - 150], [x, y - 250]], 88, 70, 1, .45); wd.paint(); sod(c, R, x, y, 84);
    crown(c, R, x, 26, y - 250, t => lerp(250, 560, Math.sin(Math.pow(t, .8) * Math.PI * .66)), GREEN, { size: 15, rows: 5, pw: 168, ph: 74, bark: BARK.oak, boughs: [[[[x - 10, y - 230], [x - 120, y - 400], [x - 260, y - 520]], 40, 14, .8], [[[x + 10, y - 230], [x + 130, y - 410], [x + 290, y - 500]], 40, 13, .8], [[[x, y - 240], [x + 20, y - 450], [x - 40, y - 700]], 46, 14, .8], [[[x + 20, y - 440], [x + 120, y - 600], [x + 180, y - 730]], 24, 9, .8]] }); return c;
  },
  maple() {
    const pal = P(['#4a0f14', '#7d1a17', '#b8301d', '#e0552a', '#f28a3a', '#ffc765']), R = rng(102), W = 1200, H = 1024, c = new Canvas(W, H), x = W / 2 + 10, y = H - 20, wd = new Wood(c, R, BARK.dark); for (const [a, l, w] of [[-2.5, 200, 36], [-2.1, 236, 40], [-1.45, 240, 44], [-1.0, 234, 38], [-.62, 196, 34]]) grow(wd, x + Math.cos(a) * 12, y - 165, a, l, w, 1, [], { spread: .4, bend: .15, keep: .6 });
    roots(wd, x, y, 70); wd.add([[x - 12, y + 2], [x + 14, y - 70], [x - 6, y - 140], [x, y - 220]], 70, 54, 1, .5); wd.paint(); sod(c, R, x, y, 70, P(['#5b4a24', '#8d7034', '#c08a3c']));
    crown(c, R, x, 24, y - 262, t => lerp(230, 560, Math.sin(Math.pow(t, .9) * Math.PI * .62)), pal, { leaf: 'maple', size: 21, rows: 5, pw: 184, ph: 68, dens: 1.25, thin: .36, bark: BARK.dark, boughs: [[[[x - 6, y - 200], [x - 150, y - 360], [x - 330, y - 430]], 34, 11, .8], [[[x + 6, y - 200], [x + 140, y - 380], [x + 320, y - 470]], 34, 11, .8], [[[x, y - 220], [x - 30, y - 450], [x + 50, y - 700]], 40, 12, .8], [[[x - 20, y - 440], [x - 150, y - 590], [x - 210, y - 680]], 22, 8, .8]] }); return c;
  },
  ginkgo() {
    const pal = P(['#6a3d10', '#9c6318', '#cf8d1f', '#efb52f', '#fbd257', '#fff0a0']), R = rng(103), W = 1080, H = 1024, c = new Canvas(W, H), x = W / 2, y = H - 20, wd = new Wood(c, R, BARK.grey); for (const [a, l, w] of [[-2.3, 180, 36], [-1.95, 240, 42], [-1.55, 260, 48], [-1.15, 240, 42], [-.84, 180, 36]]) grow(wd, x + Math.cos(a) * 12, y - 190, a, l, w, 1, [], { spread: .35, bend: .15, keep: .6 });
    roots(wd, x, y, 72); wd.add([[x, y + 2], [x + 8, y - 90], [x - 4, y - 160], [x, y - 260]], 74, 58, 1, .45); wd.paint(); sod(c, R, x, y, 72, P(['#5b4a24', '#a07e34', '#d8a83c']));
    crown(c, R, x, 24, y - 250, t => lerp(130, 455, Math.sin(Math.pow(t, .85) * Math.PI * .68)), pal, { leaf: 'fan', size: 18, rows: 7, pw: 138, ph: 70, thin: .30, bark: BARK.grey, boughs: [[[[x - 6, y - 230], [x - 110, y - 420], [x - 210, y - 560]], 34, 11, .8], [[[x + 6, y - 230], [x + 110, y - 400], [x + 230, y - 520]], 34, 11, .8], [[[x, y - 250], [x + 14, y - 520], [x - 10, y - 800]], 42, 11, .8]] }); return c;
  },
  peach() {
    const pal = P(['#6b2440', '#a93c62', '#d85f86', '#ef8fa8', '#fbbccb', '#fff0f0']), R = rng(104), W = 1060, H = 900, c = new Canvas(W, H), x = W / 2 - 10, y = H - 20, tips = [], wd = new Wood(c, R, BARK.dark); for (const [a, l, w] of [[-2.72, 210, 30], [-2.2, 220, 34], [-1.55, 224, 36], [-.95, 226, 34], [-.42, 212, 29]]) grow(wd, x + Math.cos(a) * 10, y - 135, a, l, w, 2, tips, { spread: .56, bend: .5, keep: .7 });
    roots(wd, x + 12, y, 54); wd.add([[x + 16, y + 2], [x - 24, y - 58], [x + 14, y - 112], [x, y - 178]], 56, 42, 1, .45); wd.paint(); sod(c, R, x + 12, y, 54);
    const L = [...tips.map(([a, b]) => ({ x: a, y: b, r: R.r(58, 88) })), ...dome(R, x, 370, 430, 290, 34, 52, 84, .8)].sort((a, b) => a.y - b.y); for (const p of L) { p.x = clamp(p.x, p.r * 1.62 + 14, W - p.r * 1.62 - 14); p.y = Math.max(p.y, p.r * 1.2 + 10); } for (const p of L) clump(c, R, p.x, p.y, p.r * 1.15, p.r * .82, pal, { leaf: 'petal', size: 16, dens: .72, dim: clamp((p.y - 300) / 680), seed: p.x, rag: .4, gap: .26 });
    for (let i = 0; i < 170; i++) { const p = R.pick(L); c.leaf(p.x + R.s() * p.r * 1.2, p.y + R.s() * p.r * .8, R() * TAU, 19, 7.4, R.pick(P(['#7d9a3e', '#a3b850', '#5f7d33'])), .95); } return c;
  },
  poplar() {
    const pal = P(['#1c3316', '#30521d', '#4f7a29', '#76a038', '#a2c052', '#cfdc80']), R = rng(105), W = 560, H = 1024, c = new Canvas(W, H), x = W / 2, y = H - 18, wd = new Wood(c, R, BARK.grey); roots(wd, x, y, 44); wd.add([[x, y + 2], [x + 4, y - 200], [x - 3, y - 480], [x, y - 860]], 46, 10, 1, .5); wd.paint(); sod(c, R, x, y, 46);
    const L = []; for (let i = 0; i < 46; i++) { const t = i / 45, r = Math.sin(Math.pow(t * .97 + .03, .56) * Math.PI * .97) * 160 + 12; L.push({ x: x + R.s() * r * .72, y: y - 118 - t * 780, r: 48 + r * .24, t }); } for (const p of L.sort((a, b) => a.y - b.y)) clump(c, R, p.x, p.y, p.r * .84, p.r * 1.22, pal, { leaf: 'up', size: 12.5, dim: clamp(.72 - p.t) * .8, seed: p.x + p.y, rag: .26 }); return c;
  },
  shrub() {
    const R = rng(106), W = 760, H = 520, c = new Canvas(W, H), x = W / 2, y = H - 16, wd = new Wood(c, R, BARK.oak); for (let i = 0; i < 12; i++) { const a = -Math.PI * (.12 + .76 * R()); wd.add([[x + R.s() * 40, y], [x + Math.cos(a) * 110, y + Math.sin(a) * 90], [x + Math.cos(a) * 220, y + Math.sin(a) * 200]], 14, 4); } wd.paint();
    crown(c, R, x, 24, y - 24, t => lerp(150, 345, Math.sin(Math.pow(t, .8) * Math.PI * .58)), GREEN, { size: 15, rows: 4, pw: 118, ph: 62, thin: .2 }); for (let i = 0; i < 150; i++) { const u = R.g() * 230, h = R.r(12, 40) * (1 - Math.abs(u) / 420); c.blade(x + u, y + 6, x + u + R.s() * 14, y + 4 - h, 4, .8, '#33491f', R.pick(P(['#6d8a37', '#93a94a', '#55732c'])), .95, R.s() * 5); } return c;
  },
  // 소나무: 붉은 줄기가 굽고 솔잎이 판판한 구름처럼 층을 이룬다
  pine(snow = false) {
    const pal = snow ? P(['#152a26', '#2b4a42', '#6f8f8d', '#cbdae1', '#f0f5f9', '#ffffff']) : P(['#132819', '#21441f', '#3d6b2a', '#6e9a35', '#a7c457', '#dfe58a']), R = rng(107), W = 1100, H = 1024, c = new Canvas(W, H), x = W / 2 - 50, y = H - 20, wd = new Wood(c, R, BARK.pine);
    const spine = [[x, y + 2], [x - 34, y - 130], [x + 36, y - 300], [x + 6, y - 460], [x + 74, y - 620], [x + 60, y - 800]], pads = [[x - 270, y - 350, 206, 74], [x + 296, y - 318, 220, 78], [x + 30, y - 420, 176, 62], [x - 214, y - 540, 214, 78], [x + 268, y - 520, 224, 80], [x - 60, y - 700, 216, 80], [x + 236, y - 700, 190, 72], [x + 76, y - 850, 214, 92]];
    roots(wd, x, y, 64); const S = wd.add(spine, 72, 20, 1, .4); for (const [px, py] of pads) { let b = S[0], d = 1e9; for (const s of S) { const q = Math.abs(s[1] - (py + 90)); if (q < d) { d = q; b = s; } } wd.add([b, [lerp(b[0], px, .5), lerp(b[1], py, .4) + 14], [px, py + 16]], 26, 9, .86); } wd.paint(); sod(c, R, x, y, 64);
    // 솔잎 다발: 부챗살로 뻗는 굵은 잎. 어두운 다발 위에 밝은 다발을 드문드문 얹어 결이 보이게 한다
    const fan = (fx, fy, s, t, a = .97, open = 2.5) => { const n = 11, base = -TAU / 4 + R.s() * .25; for (let k = 0; k < n; k++) { const q = base + (k / (n - 1) - .5) * open + R.s() * .08, L = s * R.r(.8, 1.12); c.blade(fx, fy, fx + Math.cos(q) * L, fy + Math.sin(q) * L * .9, 3.4, 1, ramp(pal, t - .2), ramp(pal, t + R.s() * .05), a); } };
    pads.sort((a, b) => a[1] - b[1]).forEach(([px, py, rx, ry], i) => { const dim = clamp((py - 180) / 700) * .16, sub = []; for (let k = 0, m = 5 + R.i(3); k < m; k++) { const u = m > 1 ? k / (m - 1) * 2 - 1 : 0; sub.push([clamp(px + u * rx * .74 + R.s() * 22, rx * .46 + 44, W - rx * .46 - 44), py + u * u * ry * .55 + R.s() * ry * .42, rx * R.r(.30, .46), ry * R.r(.52, .86), R() * 50]); }
      const tw = new Wood(c, R, BARK.pine); for (const [x1, y1] of sub) tw.add([[px, py + ry * .55], [(px + x1) / 2, (py + y1) / 2 + ry * .5], [x1, y1 + ry * .22]], 9, 4, .7); tw.paint();
      sub.sort((a, b) => a[1] - b[1]); for (const [x1, y1, w, h, sd] of sub) { const n = w * h / 128, F = [];
        for (let k = 0; k < n * 1.5; k++) { const a = R() * TAU, r = Math.sqrt(R()); fan(x1 + Math.cos(a) * r * w, y1 + Math.sin(a) * r * h * .7 + h * .30, R.r(24, 38), .04 + R() * .12, .97, 3.9); }
        for (let k = 0; k < n * 2.4; k++) { const a = R() * TAU, r = Math.sqrt(R()); F.push([Math.cos(a) * r, Math.sin(a) * r]); } F.sort((a, b) => b[1] - a[1] + R.s() * .5);
        for (const [u, v] of F) { const lump = noise(u * 1.8 + sd, v * 1.6 + sd * 2), t = .12 + (.5 - v * .5) * .52 + (lump - .5) * .62 - u * .05 - dim; if (t < .15 && R() < .6) continue; fan(x1 + u * w * 1.04, y1 + v * h * .8, R.r(22, 34), clamp(t + R.s() * .07, .06, .86), .97, v > .1 ? 3.4 : 2.7); }
        for (let k = 0; k < w * .16; k++) { const u = R.s() * .94, v = -Math.sqrt(1 - u * u) * (.7 + R() * .3); fan(x1 + u * w, y1 + v * h * .8, R.r(18, 28), clamp(.78 - dim + R.s() * .16, .4, 1), .98); } } });
    return c;
  },
  snowpine() { return T.pine(true); },
  // 전나무: 뾰족한 고깔. 가지가 층층이 처진다
  fir() {
    const pal = P(['#12261d', '#1d3f2a', '#325c37', '#578446', '#8aa95b', '#c6cf86']), R = rng(109), W = 760, H = 1024, c = new Canvas(W, H), x = W / 2, y = H - 18, wd = new Wood(c, R, BARK.oak); roots(wd, x, y, 44); wd.add([[x, y + 2], [x, y - 200], [x, y - 940]], 44, 8, 1, .5); wd.paint(); sod(c, R, x, y, 46);
    const n = 15; for (let j = 0; j < n; j++) { const t = j / (n - 1), yy = y - 110 - t * 850, r = lerp(330, 34, Math.pow(t, .82)), m = Math.round(lerp(17, 7, t));
      for (let layer = 0; layer < 2; layer++) for (let i = 0; i < m; i++) { const u = (i / (m - 1) * 2 - 1) * (layer ? .82 : 1) + R.s() * .05, ex = x + u * r, drop = lerp(84, 22, t) * (.5 + .5 * Math.sqrt(1 - Math.min(1, u * u)) * (layer ? 1 : .2)) + Math.abs(u) * 34, ey = yy + drop * (layer ? .9 : .5) + 20, L = Math.hypot(ex - x, ey - yy), steps = Math.max(5, Math.round(L / 9));
        for (let s = 1; s <= steps; s++) { const q = s / steps, bx = lerp(x, ex, q), by = lerp(yy, ey, q * q * .6 + q * .4), nl = lerp(30, 17, q) * lerp(1, .6, t), dir = Math.atan2(ey - yy, ex - x), lit = clamp((layer ? .36 : .12) + (1 - q) * -.06 + q * .22 + R.s() * .12 - u * .05 - (1 - t) * .08 + (noise(i * 3.7 + j, q * 4) - .5) * .4, .03, .98); for (let k = 0; k < 5; k++) { const a = dir + (k / 4 - .5) * 2.3 + R.s() * .15; c.blade(bx, by, bx + Math.cos(a) * nl, by + Math.sin(a) * nl * .8 + 4, 3.4, .9, ramp(pal, lit - .14), ramp(pal, lit + (k === 0 || k === 4 ? -.05 : .06)), .95); } } } } return c;
  },
  // 버들: 활처럼 휘어 늘어진 가지마다 가는 잎
  willow() {
    const pal = P(['#2e3512', '#51591b', '#7f8527', '#aeb03b', '#d5cf5c', '#f3eb9a']), R = rng(110), W = 1200, H = 1024, c = new Canvas(W, H), x = W / 2, y = H - 20, wd = new Wood(c, R, BARK.oak);
    for (const [a, l, w] of [[-2.35, 190, 40], [-1.95, 230, 46], [-1.5, 240, 50], [-1.1, 230, 44], [-.78, 190, 38]]) grow(wd, x + Math.cos(a) * 14, y - 235, a, l, w, 1, [], { spread: .4, bend: .2, keep: .6 }); roots(wd, x + 16, y, 84); wd.add([[x + 24, y + 2], [x - 22, y - 95], [x + 16, y - 185], [x, y - 290]], 86, 64, 1, .45); wd.paint(); sod(c, R, x + 16, y, 84);
    // 늘어진 가지 다발: 우산처럼 위가 둥글고 밝으며, 다발 사이로 어두운 속과 줄기가 비친다
    const strand = (px, py, len, out, lo, hi) => { const n = Math.round(len / 9); for (let k = 0; k <= n; k++) { const t = k / n, X = px + out * Math.sin(Math.min(1, t * 1.8) * 1.57) + Math.sin(t * 6 + px) * 4, Y = py + t * len, lit = clamp(lerp(hi, lo, smooth(0, .62, t)) + R.s() * .09, .02, .99), a = TAU / 4 + (R() < .5 ? -1 : 1) * R.r(.2, .75) + out * .003; c.leaf(X + R.s() * 4, Y, a, R.r(18, 28), R.r(5.4, 8), ramp(pal, lit), .97, { tip: .7, lite: .1 }); } };
    const B = []; for (const [yy, half, n, r0] of [[118, 90, 2, 128], [206, 270, 3, 138], [300, 400, 4, 146], [386, 455, 5, 128]]) for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0; B.push({ x: x + u * half * R.r(.86, 1.04) + R.s() * 26, y: yy + R.s() * 24 + u * u * 34, r: r0 * R.r(.84, 1.14), len: R.r(330, 520) * (1 - Math.abs(u) * .10), g: R.r(.90, 1.08) - u * .05 }); }
    for (const p of B) p.x = clamp(p.x, p.r + 46, W - p.r - 46); B.sort((a, b) => a.y - b.y);
    B.forEach((p, i) => { const cap = y - R.r(120, 210); for (let k = 0; k < 40; k++) { const u = R.s(), top = p.y - Math.sqrt(1 - u * u) * p.r * .5 + R() * 40; strand(p.x + u * p.r * .92, top, Math.min(p.len * R.r(.62, 1.05), cap - top), u * R.r(8, 40), .06, .30 * p.g); } for (let k = 0; k < 46; k++) { const u = R.s() * .97, q = R(), top = p.y - Math.sqrt(1 - u * u) * p.r * .74 + q * 46; strand(p.x + u * p.r, top, Math.min(p.len * R.r(.34, .92) * (1 - Math.abs(u) * .2), cap - top), u * R.r(10, 48), .28 * p.g, (.92 - q * .26 - u * .07) * p.g); } }); return c;
  },
  // 대나무 숲 한 무더기
  bamboo() {
    const pal = P(['#23351a', '#3d5a22', '#64832d', '#93a93d', '#c1c95d', '#ebe99b']), stem = P(['#33401b', '#5d6e2a', '#8c9a3d', '#b8bd5c', '#e0dc92']), R = rng(111), W = 900, H = 1024, c = new Canvas(W, H), x = W / 2, y = H - 14, C = [];
    for (let i = 0; i < 15; i++) { const u = (i / 14 * 2 - 1) + R.s() * .1, h = R.r(640, 960) * (1 - Math.abs(u) * .22), lean = u * R.r(80, 170) + R.s() * 30; C.push({ x: x + u * 190, h, lean, b: R(), w: R.r(13, 19) }); }
    const tuft = (px, py, s, lit) => { const n = 4 + R.i(4), b = TAU / 4 + R.s() * .9; for (let k = 0; k < n; k++) { const a = b + (k / (n - 1) - .5) * 2.3, L = s * R.r(.75, 1.15); c.leaf(px + Math.cos(a) * L * .5, py + Math.sin(a) * L * .5, a, L, s * .19, ramp(pal, lit + R.s() * .12), .96, { tip: .62, lite: .16, vein: .16 }); } };
    C.sort((a, b) => a.b - b.b).forEach((q, i) => { const back = 1 - i / C.length, at = t => [q.x + q.lean * t * t, y - q.h * t]; for (let s = 0; s < 14; s++) { const [x0, y0] = at(s / 14), [x1, y1] = at((s + 1) / 14), w = lerp(q.w, 4, s / 14); for (let k = 0; k < 4; k++) { const o = (k / 3 - .5) * w * .72; c.blade(x0 + o, y0 - 2, x1 + o, y1 + 2, w * .42, w * .4, ramp(stem, clamp(.78 - k * .2 - back * .3)), ramp(stem, clamp(.72 - k * .2 - back * .3)), 1); } c.stroke(x0, y0, 0, w * 1.5, 4, stem[0], .8, { dry: 0 }); c.stroke(x0, y0 - 4, 0, w * 1.2, 2.4, stem[4], .7, { dry: 0 }); }
      for (let k = 0; k < 44; k++) { const t = R.r(.32, 1.02), [px, py] = at(Math.min(1, t)), sp = R.g() * lerp(130, 60, t), lit = clamp(.3 + t * .26 - back * .24 + (sp < 0 ? .06 : 0) + R.s() * .12, .04, .95); if (Math.abs(sp) > 26 && k % 3 === 0) c.blade(px, py, px + sp, py - 14 + Math.abs(sp) * .1, 2.6, 1.2, stem[1], stem[2], .9, -8); tuft(px + sp, py - 14 + Math.abs(sp) * .12, R.r(46, 70), lit); } });
    for (let i = 0; i < 120; i++) { const u = R.g() * 220, h = R.r(14, 50); c.blade(x + u, y + 6, x + u + R.s() * 18, y + 4 - h, 4.4, .8, '#33491f', R.pick(P(['#6d8a37', '#93a94a', '#55732c'])), .95, R.s() * 5); } return c;
  },
  // 헐벗은 나무
  bare() { const R = rng(112), W = 1060, H = 1024, c = new Canvas(W, H), x = W / 2, y = H - 20, pal = BARK.grey, wd = new Wood(c, R, pal), tips = []; for (const [a, l, w] of [[-2.6, 190, 34], [-2.1, 224, 40], [-1.55, 240, 44], [-1.0, 222, 38], [-.52, 188, 32]]) grow(wd, x + Math.cos(a) * 12, y - 205, a, l, w, 4, tips, { spread: .50, bend: .5, keep: .70, minw: 1.8, dim: .84 }); roots(wd, x, y, 76); wd.add([[x - 8, y + 2], [x + 18, y - 90], [x - 10, y - 180], [x, y - 270]], 76, 56, 1, .45); wd.paint(); for (const [a, b, t] of tips) for (let k = 0; k < 5; k++) { const q = t + (k / 4 - .5) * 1.6 + R.s() * .2, L = R.r(24, 54); c.blade(a, b, a + Math.cos(q) * L, b + Math.sin(q) * L, 2.4, .8, pal[1], pal[2], .95, R.s() * 7); } sod(c, R, x, y, 76, P(['#5d5134', '#8a7a4c', '#b5a468'])); return c; },
};
const seen = []; for (const k of Object.keys(T)) { if (want.length && !want.includes(k)) continue; if (!process.argv.includes('--force') && existsSync(path.join(OUT, `tree-${k}.webp`))) { console.log(k, '이미 있어서 그대로 둬요(--force로 다시 그림)'); continue; } const t0 = Date.now(); let c = T[k]().half(); c.save(path.join(OUT, `tree-${k}.webp`), { q: 90, bleed: 10 }); seen.push(c); console.log(k, c.w + 'x' + c.h, ((Date.now() - t0) / 1000).toFixed(1) + '초'); }
if (look) sheet(path.join(look, 'trees.png'), seen, Math.min(4, seen.length), '#8f9150');
