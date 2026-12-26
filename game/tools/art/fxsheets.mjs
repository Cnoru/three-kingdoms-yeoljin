// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 전투 효과의 그림판을 코드로 그려 굽는다: assets/fx/{bits,brush,marks,flame,boom}.webp
//   node tools/art/fxsheets.mjs            모두
//   node tools/art/fxsheets.mjs bits boom  고른 것만.  --view <폴더> 를 붙이면 눈으로 볼 견본(png)도 남긴다
// 모두 흑백이다. 밝기는 물감의 단(짙은 곳 → 밝은 곳), 투명도는 덮는 정도. 색은 게임에서 색띠(fx/ramps.js)로 입힌다
//   bits  2048x2048  8x8칸 알갱이: 구름, 먼지, 튄 물감, 흙덩이, 깃발 조각, 잎, 화살, 별빛 …
//   brush 1024x1024  8줄 붓결. 옆으로 이어 붙는다
//   marks 2048x1024  4x2칸 땅 자국: 갈라짐, 먹 터짐, 소용돌이, 그을음, 번개 무늬 …
//   flame 1024x1024  8x4장 타오르는 불꽃(끝과 처음이 이어진다)
//   boom  2048x1024  8x4장 터지는 불덩이. 밝기 0~.5 연기, .5~1 불
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import zlib from 'node:zlib'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, '../../assets/fx'), args = process.argv.slice(2), vi = args.indexOf('--view'), VIEW = vi >= 0 ? args.splice(vi, 2)[1] : null, want = n => !args.length || args.includes(n);
const TAU = Math.PI * 2, { sin, cos, abs, min, max, sqrt, floor, exp, atan2, hypot, PI } = Math;

// ───────── 밑천: 난수, 잡음, 모양
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const GX = new Float64Array(1024), GY = new Float64Array(1024); { const r = rng(7); for (let i = 0; i < 1024; i++) { const a = r() * TAU; GX[i] = cos(a); GY[i] = sin(a); } }
const hsh = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return (h ^ (h >>> 16)) & 1023; };
const wrap = (a, p) => p ? ((a % p) + p) % p : a, fade = t => t * t * t * (t * (t * 6 - 15) + 10), lerp = (a, b, t) => a + (b - a) * t, sat = v => v < 0 ? 0 : v > 1 ? 1 : v, ss = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
// 기울기 잡음 -1~1쯤. px, py를 주면 그 칸 수마다 되풀이된다
function noise(x, y, s = 0, px = 0, py = 0) {
  const x0 = floor(x), y0 = floor(y), fx = x - x0, fy = y - y0, xa = wrap(x0, px), xb = wrap(x0 + 1, px), ya = wrap(y0, py), yb = wrap(y0 + 1, py), a = hsh(xa, ya, s), b = hsh(xb, ya, s), c = hsh(xa, yb, s), d = hsh(xb, yb, s), u = fade(fx), v = fade(fy);
  return lerp(lerp(GX[a] * fx + GY[a] * fy, GX[b] * (fx - 1) + GY[b] * fy, u), lerp(GX[c] * fx + GY[c] * (fy - 1), GX[d] * (fx - 1) + GY[d] * (fy - 1), u), v) * 1.45;
}
const fbm = (x, y, s = 0, o = 4) => { let v = 0, k = .5, n = 0; for (let i = 0; i < o; i++) { v += noise(x, y, s + i * 13) * k; n += k; k *= .5; x *= 2.03; y *= 2.03; } return v / n; };
const band = (x, n, w) => { const s = x * n, f = floor(s); return (f + ss(.5 - w, .5 + w, s - f)) / n; };      // 물감의 단
const polyD = (P, x, y) => { let d = 1e9, w = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, ay] = P[j], [bx, by] = P[i], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay, t = sat((wx * ex + wy * ey) / (ex * ex + ey * ey)); d = min(d, hypot(wx - ex * t, wy - ey * t)); if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) w = !w; } return w ? d : -d; };   // 안쪽이 +
// 길을 따라가는 붓: 가장 가까운 곳의 u(0~1)와 옆으로 벗어난 거리
const course = pts => { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const T = L.at(-1); return (x, y) => { let d = 1e9, u = 0, s = 0; for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], ex = bx - ax, ey = by - ay, l2 = ex * ex + ey * ey, wx = x - ax, wy = y - ay, t = sat((wx * ex + wy * ey) / l2), q = hypot(wx - ex * t, wy - ey * t); if (q < d) { d = q; u = (L[i - 1] + sqrt(l2) * t) / T; s = wx * ey - wy * ex >= 0 ? -q : q; } } return [u, s, T]; }; };
const curve = (f, n = 48) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

// ───────── 그림 하나를 이루는 붓질들. 모두 (x, y, p) → [밝기, 덮는 정도], x y는 -1~1(위가 +), p는 한 점의 크기
// 뭉게뭉게: 둥근 덩어리를 부드럽게 이어 붙이고 위 왼쪽에서 오는 빛으로 네 단을 칠한다
function heap(C, x, y) { let nx = 0, ny = 0, nz = 0, W = 0, cov = -9, top = 0; for (const c of C) { const dx = (x - c[0]) / c[2], dy = (y - c[1]) / c[2], r2 = dx * dx + dy * dy; cov = max(cov, (1 - sqrt(r2)) * c[2]); if (r2 < 1) { const h = sqrt(1 - r2), w = exp((c[3] + h * c[2]) * 17) * h; nx += dx * w; ny += dy * w; nz += h * w; top += (c[4] || 0) * w; W += w; } } return W ? [cov, nx / W, ny / W, nz / W, top / W] : [cov, 0, 0, 0, 0]; }
function lumps(seed, o = {}) {
  const { n = 17, rx = .60, ry = .50, r0 = .15, r1 = .40, up = 0, rag = .05, flat = 0, lo = .36, hi = 1 } = o, R = rng(seed), C = [];
  for (let i = 0; i < n; i++) { const a = i * 2.39996 + R() * .8, q = sqrt((i + .25) / n), x = cos(a) * q * rx, y = sin(a) * q * ry + up, r = lerp(r1, r0, q) * (.80 + .40 * R()); C.push([x, flat ? max(y, -.46 + r * .5) : y, r, (1 - q) * .26 + R() * .08]); }
  return (x, y, p) => {
    const a = noise(x * 2.3, y * 2.3, seed), b = noise(x * 2.3, y * 2.3, seed + 7), wx = x + a * rag * 1.5 + noise(x * 6, y * 6, seed + 3) * rag * .35, wy = y + b * rag * 1.5 + noise(x * 6, y * 6, seed + 9) * rag * .35, [cov, nx, ny, nz] = heap(C, wx, wy);
    const g = noise(x * 4 + y * 2, y * 9 - x * 3, seed + 21), l = (-.44 * nx + .72 * ny + .50 * nz) * .5 + .46 + y * .14 + g * .06 + fbm(x * 2.6, y * 2.6, seed + 31, 3) * .12, t = band(sat(l * 1.10 - .04), 4, .30);
    return [lerp(lo, hi, t) * (1 - .12 * ss(.40, .05, nz)) + g * .03, ss(0, p * 2 + .035, cov + noise(x * 13, y * 13, seed + 41) * .022)];
  };
}
// 휘어진 한 획. w(u) 굵기, dry 뒤로 갈수록 갈라지는 정도
function stroke(pts, w, o = {}) {
  const at = course(pts), { seed = 1, dry = .5, edge = .22, lo = .62, hi = 1, hair = 1 } = o; return (x, y, p) => {
    const [u, s, T] = at(x, y), W = w(u); if (W <= .002 || abs(s) > W * 1.35) return [hi, 0]; const v = s / W, h = noise(u * T * 5, v * 6.5 * hair, seed) * .6 + noise(u * T * 9 + 7, v * 15 * hair, seed + 5) * .4, r = 1 - abs(v) + h * edge;
    const gap = dry > 0 ? ss(-.30, .06, h + .62 - dry * (u * 1.15 + abs(v) * .35)) : 1; return [lerp(lo, hi, band(sat(.58 + h * .75 + v * .16), 3, .2)), ss(0, max(p * 1.6 / W, .10), r) * gap];
  };
}
// 여러 그림을 겹친다(뒤의 것이 위)
const over = (...F) => (x, y, p) => { let t = 1, a = 0; for (const f of F) { const [c, b] = f(x, y, p); if (b <= 0) continue; const A = b + a * (1 - b); t = (c * b + t * a * (1 - b)) / A; a = A; } return [t, a]; };
const move = (f, dx, dy, k = 1, r = 0) => { const c = cos(-r), s = sin(-r); return (x, y, p) => { const X = (x - dx) / k, Y = (y - dy) / k; return f(X * c - Y * s, X * s + Y * c, p / k); }; };
const bez = (a, b, c) => curve(t => [(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * b[0] + t * t * c[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * b[1] + t * t * c[1]], 28);
const lens = (a = .5, k = 1) => u => k * (u < a ? sin(u / a * PI / 2) ** .8 : cos((u - a) / (1 - a) * PI / 2) ** .8);
// 모서리가 굳은 조각: 면마다 단이 다르고 어두운 테두리가 있다
function chip(P, faces, o = {}) { const { rim = .055, dark = .20, seed = 1, grain = .08 } = o; return (x, y, p) => { const wx = x + noise(x * 6, y * 6, seed) * .025, wy = y + noise(x * 6, y * 6, seed + 4) * .025, d = polyD(P, wx, wy); if (d < -p * 2) return [dark, 0]; let t = .5; for (const [nx, ny, c, v] of faces) if (wx * nx + wy * ny > c) t = v; t += noise(x * 9 + y * 3, y * 9, seed + 8) * grain; return [lerp(dark, t, ss(rim * .55, rim, d)), ss(-p, p * .8, d)]; }; }
const blob = (seed, n, r, j) => { const R = rng(seed); return Array.from({ length: n }, (_, i) => { const a = (i + R() * .55) / n * TAU, q = r * (1 - j + 2 * j * R()); return [cos(a) * q, sin(a) * q]; }); };
// 튄 물감: 가운데 덩이, 뻗친 가시, 떨어져 나간 방울
function splat(seed, o = {}) {
  const { r = .30, spikes = 13, far = .86, dir = 0, drops = 16, lo = .55, thin = 1 } = o, R = rng(seed), S = [], D = []; for (let i = 0; i < spikes; i++) { const a = dir ? (R() - .5) * 1.15 : (i + R() * .8) / spikes * TAU, l = r + (far - r) * R() ** 1.7; S.push([cos(a), sin(a), l, (.035 + .075 * R()) * thin]); }
  for (let i = 0; i < drops; i++) { const a = dir ? (R() - .5) * 1.25 : R() * TAU, q = lerp(r * 1.2, far, sqrt(R())); D.push([cos(a) * q, sin(a) * q, .012 + .042 * R() ** 2, 1 + R() * 1.4, a]); } const ox = dir ? -.55 : 0;
  return (x, y, p) => {
    const X = x - ox, wx = X + noise(X * 4, y * 4, seed) * .06, wy = y + noise(X * 4, y * 4, seed + 5) * .06, d0 = hypot(wx, wy); let d = r * (dir ? .62 : 1) - d0;
    for (const s of S) { const a = wx * s[0] + wy * s[1], b = abs(-wx * s[1] + wy * s[0]), k = a / s[2]; if (k > 0 && k < 1) d = max(d, s[3] * (1 - k) ** .75 * (1 + .5 * k) - b); const e = hypot(wx - s[0] * s[2], wy - s[1] * s[2]); d = max(d, s[3] * .42 - e); }
    for (const c of D) { const ex = X - c[0], ey = y - c[1], q = cos(c[4]) * ex + sin(c[4]) * ey, w = -sin(c[4]) * ex + cos(c[4]) * ey; d = max(d, c[2] - hypot(q / c[3], w)); }
    const g = fbm(X * 5, y * 5, seed + 9, 3); return [sat(lerp(lo, 1, ss(.0, .16, d + g * .10)) + g * .16 - ss(.03, 0, d) * .10), ss(-p * .6, p * 1.4, d)];
  };
}
// 둥글게 두른 한 획. gap 비우는 정도
function hoop(R0, w, o = {}) { const { seed = 1, dry = .6, wob = .03, taper = 0, a0 = 0 } = o; return (x, y, p) => { const r = hypot(x, y), a = wrap(atan2(y, x) - a0, TAU) / TAU, W = w * (taper ? sin(min(1, a * 1.02) * PI) ** taper : 1); if (W < .003) return [1, 0]; const n = noise(a * 9, r * 4, seed, 9), v = (r - R0 - n * wob) / W; if (abs(v) > 1.4) return [1, 0]; const h = noise(a * 26, v * 5, seed + 3, 26) * .6 + noise(a * 54, v * 13, seed + 4, 54) * .4; return [.80 + h * .35, ss(0, max(.12, p * 1.6 / W), 1 - abs(v) + h * .35) * ss(-.28, .10, h + .55 - dry * (.35 + .75 * a))]; }; }
const soft = (f, k = 2) => (x, y) => { const r = hypot(x, y); return [1, max(0, f(r)) ** k]; };
const spike = (n, r1, seed, o = {}) => { const { r0 = .05, w = .12, j = .5 } = o, R = rng(seed), S = Array.from({ length: n }, (_, i) => [(i + (R() - .5) * j) / n * TAU, r1 * (1 - j * .75 * R()), w * (.6 + .8 * R())]); return (x, y, p) => { const r = hypot(x, y), a = atan2(y, x); let d = -1; for (const s of S) { let e = abs(wrap(a - s[0] + PI, TAU) - PI); const k = (r - r0) / (s[1] - r0); if (k > 1 || e > 1) continue; const b = r * sin(e), W = s[2] * (k < 0 ? 1 : (1 - k) ** .85) * min(1, .35 + r * 3); d = max(d, (W - b)); } const h = noise(r * 5, a * 9, seed); return [sat(.86 + h * .3 + (1 - r) * .1), ss(-p * .6, p * 1.8, d + h * .012)]; }; };
const leafy = (L, W, o = {}) => { const { bend = .12, vein = 1, notch = 0, seed = 3, tipK = .9 } = o; return (x, y, p) => { const u = (x / L + 1) / 2; if (u < 0 || u > 1) return [1, 0]; const cy = sin(u * PI) * bend, w = W * sin(PI * u ** tipK) ** .85 - (notch ? max(0, u - .86) * notch : 0); if (w <= .002) return [1, 0]; const v = (y - cy) / max(w, .001), d = (1 - abs(v)) * w, n = noise(x * 6, y * 14, seed); return [sat(lerp(.52, .98, ss(-.7, .7, v + n * .5)) - (vein ? ss(.10, .02, abs(v)) * .28 : 0) - ss(.05, .0, d) * .30), ss(-p, p, d)]; }; };

// ───────── 알갱이 64칸. 이름과 차례는 src/gfx/fx/bits.js의 CELL과 같다
const RR = rng(99), puffs = Array.from({ length: 8 }, (_, i) => lumps(100 + i * 7, { n: 15 + i % 4 * 2, rx: .62, ry: .54, r0: .14, r1: .42 })), dusts = Array.from({ length: 4 }, (_, i) => lumps(300 + i * 11, { n: 19, rx: .72, ry: .34, up: -.10, r0: .11, r1: .33, rag: .075, flat: 1, lo: .44 }));
const wisp = i => { const s = [1, -1, 1, -1][i], P = [bez([-.80, -.34], [-.1, .62 * s], [.74, .10]), bez([-.74, .30], [.05, -.60 * s], [.78, .20 * s]), curve(t => { const a = t * 4.6 + 1.2, r = .66 - t * .50; return [cos(a) * r - .05, sin(a) * r * .82]; }), curve(t => [-.78 + t * 1.55, sin(t * 7.2) * .27 * (1 - t * .3)])][i]; return over(stroke(P, u => .20 * lens(.38)(u), { seed: 40 + i, dry: .7, edge: .5, lo: .5 }), stroke(P.map(([x, y]) => [x + .05, y - .17]), u => .085 * lens(.5)(u), { seed: 60 + i, dry: .8, edge: .5, lo: .5 })); };
const chunk = i => { const P = blob(500 + i * 3, 7 + i % 2, [.62, .56, .66, .50][i], .17), a = 2.1 + i * .35; return chip(P, [[0, 0, -9, .52], [cos(a), sin(a), .10, 1], [cos(a - 1.9), sin(a - 1.9), .20, .70], [cos(a + 2.7), sin(a + 2.7), .24, .34]], { seed: 510 + i, rim: .085, dark: .16, grain: .16 }); };
const splinter = i => chip(i ? [[-.84, -.05], [-.70, .10], [-.30, .13], [.34, .15], [.60, .07], [.86, .10], [.66, -.02], [.80, -.10], [.30, -.13], [-.40, -.12]] : [[-.86, .02], [-.62, .09], [-.10, .10], [.40, .13], [.88, .03], [.52, -.02], [.62, -.10], [0, -.11], [-.55, -.10]], [[0, 0, -9, .50], [.05, 1, .015, .92]], { seed: 530 + i, rim: .042, dark: .14, grain: .30 });
const rag = i => { const P = i ? [[-.74, .52], [.60, .62], [.80, .30], [.42, .18], [.72, -.06], [.24, -.20], [.40, -.56], [-.02, -.30], [-.30, -.64], [-.50, -.22], [-.82, -.30], [-.62, .10]] : [[-.70, -.56], [-.80, .48], [-.30, .60], [.20, .42], [.62, .62], [.52, .22], [.84, .02], [.40, -.12], [.58, -.52], [.10, -.32], [-.16, -.62], [-.34, -.36]]; return (x, y, p) => { const wx = x + noise(x * 5, y * 5, 540 + i) * .06, wy = y + noise(x * 5, y * 5, 544 + i) * .06, d = polyD(P, wx, wy), f = sin(x * 5.2 + y * 2.4 + i * 2 + noise(x * 2, y * 2, 550) * 1.6), t = band(sat(.60 + .36 * f + noise(x * 16, y * 16, 551) * .09), 4, .14); return [lerp(.16, lerp(.40, 1, t), ss(.02, .055, d)), ss(-p, p, d)]; }; };
const shard = i => chip(i ? [[-.78, -.10], [-.20, .20], [.86, .04], [.10, -.24]] : [[-.70, .02], [-.12, .30], [.84, .10], [.20, -.06], [-.10, -.30]], [[0, 0, -9, .55], [.12, 1, .01, 1], [-1, .4, .30, .75]], { seed: 560 + i, rim: .03, dark: .35, grain: .05 });
const tongue = i => { const P = i ? curve(t => [.13 * sin(t * 5.4) + .05, -.88 + t * 1.74]) : curve(t => [-.17 * sin(t * 4.4), -.88 + t * 1.76]), W = u => .54 * (sin(min(1, u * 2.1 + .12) * PI / 2)) * (1 - u) ** (i ? .80 : .95), at = course(P); return (x, y, p) => { const wx = x + noise(x * 2.4, y * 1.7, 570 + i) * .12, [u, s] = at(wx, y), w = W(u) + noise(u * 5, s > 0 ? 3 : 9, 575 + i) * .05 * (1 - u); let d = w - abs(s); const g = noise(x * 6, y * 2.6, 580 + i), k = d / max(.03, .40 * (1 - u * .55)); return [band(sat(.20 + k * .95 + g * .18 - u * .20), 5, .18), ss(-p * .5, p * 2, d) * ss(-.92, -.62, y + g * .08)]; }; };
const CELLS = [
  soft(r => 1 - r / .94, 2.1), (x, y) => { const r = hypot(x, y); return [1, sat(max(0, 1 - r / .92) ** 3.2 * .75 + exp(-r * r * 60))]; },
  over(spike(4, .92, 4, { j: 0, w: .085, r0: .0 }), move(spike(4, .52, 5, { j: 0, w: .07, r0: 0 }), 0, 0, 1, PI / 4), (x, y) => { const r = hypot(x, y); return [1, exp(-r * r * 38)]; }),
  (x, y, p) => { const u = (x + .94) / 1.88; if (u < 0 || u > 1) return [1, 0]; const w = .24 * u ** 1.25 * (1 - ss(.90, 1, u)) ** .7 + .012 * u, h = noise(x * 4, y * 26, 12), d = 1 - abs(y) / max(w, .004); return [sat(.80 + u * .25 + h * .18), ss(0, .55, d + h * .25) * ss(0, .30, u)]; },
  (x, y, p) => { const r = hypot(x, y * 1.12) + noise(x * 3.4, y * 3.4, 14) * .17; return [lerp(.62, 1, ss(.52, .16, r)), ss(.66, .60 - p, r) * .97 + ss(.92, .55, r) * .0]; }, hoop(.78, .055, { seed: 15, dry: .35, wob: .02 }), hoop(.70, .17, { seed: 16, dry: .95, wob: .05, taper: .18 }), hoop(.68, .24, { seed: 17, dry: .55, wob: .03, taper: 1.25, a0: .4 }),
  ...puffs, ...dusts, ...[0, 1, 2, 3].map(wisp),
  splat(601), splat(602, { r: .24, spikes: 17, drops: 22 }), splat(603, { r: .34, spikes: 10, far: .80 }), splat(604, { r: .20, spikes: 20, drops: 26, far: .90 }), splat(605, { dir: 1, r: .26, spikes: 12, far: 1.38, drops: 18 }), splat(606, { dir: 1, r: .20, spikes: 15, far: 1.42, drops: 26 }),
  stroke(bez([-.80, -.06], [-.1, .16], [.82, .02]), u => .34 * lens(.30)(u) + .02, { seed: 31, dry: .95, edge: .5, lo: .55 }), stroke(bez([-.78, .10], [0, -.18], [.80, .08]), u => .25 * lens(.45)(u) + .02, { seed: 32, dry: 1.1, edge: .6, lo: .5 }),
  ...[0, 1, 2, 3].map(chunk), splinter(0), splinter(1), rag(0), rag(1),
  leafy(.84, .30, { bend: .10 }), leafy(.90, .15, { bend: .20, seed: 5 }), leafy(.66, .42, { vein: 0, bend: .05, notch: 1.1, seed: 6, tipK: 1.25 }), leafy(.70, .33, { vein: 0, bend: -.16, seed: 7, tipK: 1.4 }),
  over(stroke(bez([-.72, -.30], [-.1, -.10], [.86, .34]), u => .085 * (1 - u) ** .7 + .006, { seed: 44, dry: 0, lo: .5 }), stroke(bez([-.72, -.34], [0, -.40], [.80, -.10]), u => .075 * (1 - u) ** .7 + .006, { seed: 45, dry: 0, lo: .45 }), stroke(bez([-.72, -.28], [-.35, .20], [.36, .66]), u => .070 * (1 - u) ** .7 + .006, { seed: 46, dry: 0, lo: .6 })),
  // 상서로운 구름 무늬: 말린 획 셋
  over(stroke(curve(t => { const a = -.4 + t * 5.6, r = .40 - t * .30; return [-.28 + cos(a) * r, .04 + sin(a) * r]; }), u => .085 * (1 - u * .55), { seed: 47, dry: .25 }), stroke(curve(t => { const a = 3.5 - t * 5.2, r = .32 - t * .23; return [.36 + cos(a) * r, .16 + sin(a) * r]; }), u => .075 * (1 - u * .55), { seed: 48, dry: .25 }), stroke(bez([-.86, -.40], [0, -.30], [.84, -.42]), u => .080 * lens(.4)(u), { seed: 49, dry: .5 })),
  // 긴 방패: 밝은 테, 가운데 능선, 배꼽
  (x, y, p) => { const d = polyD([[-.50, .70], [0, .84], [.50, .70], [.55, .06], [.38, -.50], [0, -.90], [-.38, -.50], [-.55, .06]], x, y), r = hypot(x, y - .08), g = noise(x * 5, y * 16, 50) * .10; let t = (x < 0 ? .60 : .40) + .14 * y + g; t = lerp(t, .08, ss(.245, .225, r)); t = lerp(t, (y - .08 > -x * .4 ? .98 : .70), ss(.195, .175, r)); t = lerp(.08, t, ss(.175, .20, d)); t = lerp(t, .94 - .22 * ss(-.2, .7, x - y * .3) + g, ss(.17, .145, d)); t = lerp(.05, t, ss(.030, .055, d)); return [t, ss(-p, p * .8, d)]; }, spike(15, .94, 51, { r0: .10, w: .085, j: .62 }),
  // 화살: 촉이 +x
  (x, y, p) => { const a = x > .52 ? .115 * (1 - (x - .52) / .40) : -1, sh = x > -.86 && x < .56 ? .020 : -1, fl = x > -.92 && x < -.50 ? .115 * sat((x + .92) / .16) * ss(-.48, -.64, x) + .02 : -1, d = max(a, sh, fl) - abs(y), head = x > .52, k = fl > .02 && abs(y) > .025; return [head ? (y > 0 ? 1 : .62) : k ? .92 - .22 * (abs((x * 9) % 1) > .7 ? 1 : 0) : .58, ss(-p, p * .7, d)]; },
  over(spike(2, .94, 53, { j: 0, w: .045, r0: 0 }), move(spike(2, .60, 53, { j: 0, w: .04, r0: 0 }), 0, 0, 1, PI / 2), (x, y) => { const r = hypot(x, y); return [1, exp(-r * r * 90)]; }),
  over(...[0, 1, 2].map(i => move((x, y, p) => { const t = abs(x) < .80 ? .036 : -1, b = abs(abs(x) - .50) < .20 ? .030 - abs(abs(y) - (abs(x) - .34) * .75) : -1; return [1, ss(-p, p, max(t - abs(y), abs(x) > .34 ? b : -1))]; }, 0, 0, 1, i * PI / 3))), hoop(.62, .05, { seed: 55, dry: 0, wob: .01 }), shard(0), shard(1),
  (x, y, p) => { const u = (x + .82) / 1.64; if (u < 0 || u > 1) return [1, 0]; const w = .30 * sin(PI * u ** 1.9) ** .7, d = w - abs(y); return [sat(.62 + ss(-.2, .25, y) * .36 + ss(.09, .03, hypot(x - .34, y - .10)) * .4), ss(-p, p, d)]; },
  // 물 왕관: 위로 튀는 물줄기
  over(...Array.from({ length: 9 }, (_, i) => { const k = (i - 4) / 4, h = .95 - k * k * .55 + (i % 2) * .22; return stroke(bez([k * .34, -.80], [k * .55, -.80 + h * .9], [k * .86, -.80 + h * 1.42]), u => .085 * (1 - u) ** .6 + .012, { seed: 80 + i, dry: .3, lo: .6 }); }), stroke(bez([-.62, -.72], [0, -.94], [.62, -.72]), u => .10 * lens(.5)(u), { seed: 91, dry: .3 })),
  over(...[-1, 0, 1].map(i => stroke(bez([-.62 + i * .30, .84 - abs(i) * .10], [-.02 + i * .32, .20], [.28 + i * .26, -.86 + abs(i) * .12]), u => .105 * lens(.42)(u), { seed: 95 + i, dry: .35, lo: .7 }))),
  stroke(curve(t => { const a = t * TAU * 2.05, r = .84 * (1 - t) ** .85 + .03; return [cos(a) * r, sin(a) * r]; }, 90), u => .115 * (1 - u) ** .55 * ss(0, .10, u) + .014, { seed: 97, dry: .35, edge: .3 }),
  (x, y) => { const h = (y + .92) / 1.84; if (h < 0 || h > 1) return [1, 0]; const w = .36 * (1 - h) ** .55 + .06, n = noise(x * 5, y * 1.6, 98) * .5 + .5; return [1, exp(-((x / w) ** 2) * 2.2) * ss(0, .16, h) * (1 - h) ** .8 * (.72 + .5 * n)]; },
  // 구덩이: 어두운 속, 밝게 밀려난 흙 테
  (x, y, p) => { const n = fbm(x * 2.6, y * 2.6, 99, 3), r = hypot(x, y) + n * .20, rim = exp(-(((r - .56) / .13) ** 2)); return [sat(lerp(.07, .42, ss(.30, .56, r)) + rim * .60 * (.55 + .45 * (y - x) * .7) + n * .15), ss(.90, .62, r + noise(x * 8, y * 8, 100) * .10)]; }, tongue(0), tongue(1),
  stroke(bez([-.90, -.24], [.04, .46], [.90, -.10]), u => .155 * lens(.40)(u), { seed: 103, dry: .85, edge: .35, lo: .7 }), (x, y, p) => { let t = 1, a = 0; for (let i = 0; i < 4; i++) { const [c, b] = hoop(.60 + i * .075, .042, { seed: 110 + i, dry: .95 - i * .12, wob: .018, a0: i * 1.7 })(x, y, p); if (b > a) { a = b; t = c; } } return [t, a]; },
];
if (CELLS.length !== 64) throw new Error('알갱이 칸이 64가 아니에요: ' + CELLS.length); void RR;

// ───────── 붓결 8줄. u 0~1이 옆으로 한 바퀴, v 0~1이 획의 폭
const BR = [
  (u, v) => { const e = noise(u * 26, v * 3, 201, 26) * .11 + noise(u * 80, v * 9, 202, 80) * .06, h = noise(u * 10, v * 22, 203, 10), d = min(v, 1 - v) * 2; return ss(.03, .15, d + e) * (.90 + h * .16); },                                                                         // 0 짙은 획
  (u, v) => { const h = noise(u * 7, v * 19, 211, 7) * .6 + noise(u * 15, v * 44, 212, 15) * .4, l = noise(u * 5, v * 2.4, 213, 5), d = min(v, 1 - v) * 2; return ss(.02, .22, d + h * .40) * ss(-.22, .12, h + .16 + l * .62 + d * .14) * (.84 + h * .30); },                                                     // 1 마른 붓
  (u, v) => { const h = noise(u * 6, v * 15, 221, 6) * .65 + noise(u * 12, v * 38, 222, 12) * .35, l = noise(u * 6, v * 1.6, 223, 6), d = min(v, 1 - v) * 2; return ss(.0, .34, d + h * .5) * ss(-.10, .20, h + l * .55 + d * .10); },                                                                              // 2 갈라진 붓
  (u, v) => { const n = noise(u * 12, v * 1.9, 231, 12) * .6 + noise(u * 28, v * 4.2, 232, 28) * .4, d = min(v, 1 - v) * 2 + n * .36, c = ss(.05, .17, d); return c * (.60 + .40 * ss(.45, .16, d) + n * .22); },                                                                                                   // 3 번진 물감(가장자리가 짙다)
  (u, v) => { const a = noise(u * 4, v * 26, 241, 4), b = noise(u * 9, v * 52, 242, 9), l = noise(u * 5, v * 5, 243, 5), d = min(v, 1 - v) * 2; return ss(.10, .40, a * .75 + b * .45 + l * .35) * ss(0, .4, d); },                                                                                               // 4 바람결
  (u, v) => { const x = u * 18, y = v * 4.4, q = noise(x, y, 251, 18), r = noise(x * 2, y * 2, 252, 36), l = 1 - min(1, abs(q + r * .5) * 5.2), d = min(v, 1 - v) * 2; return sat(l * 1.1) * ss(0, .25, d) + ss(.62, .95, v + q * .2) * ss(0, .12, d) * .8; },                                                      // 5 물거품 그물
  (u, v) => { const k = noise(u * 13, 1.7, 261, 13) * .34 + noise(u * 31, 5.1, 262, 31) * .20, top = .52 + k, h = noise(u * 24, v * 4, 263, 24); return ss(top + .05, top - .07, v + h * .08) * ss(0, .05, v) * (.70 + .30 * sat((top - v) * 2.4) + h * .12); },                                                 // 6 혀처럼 뻗친 끝
  (u, v) => { const x = u * 9, i = floor(x), f = x - i, sd = hsh(i, 3, 271) / 1023, a = f - .08 - sd * .05, l = .74, k = a / l; if (k < 0 || k > 1) return 0; const w = .92 * sin(min(1, k * 3.2) * PI / 2) * (1 - k ** 3.2), h = noise(x * 5, v * 17, 272, 45), d = w - abs(v * 2 - 1); return ss(0, .22, d + h * .30) * ss(-.42, .06, h + .72 - k * .74); },   // 7 끊어 찍은 붓(점선)
];

// ───────── 땅 자국 8칸(512). 갈라짐은 .56보다 밝은 곳이 틈(깊을수록 밝다), 그 아래는 둘레로 번지는 그늘
// 깨진 땅: 가운데가 잘고 밖으로 갈수록 큰 흙 판들의 곧은 틈과, 판 너머로 꺾이며 뻗는 뾰족한 금
function faults(seed, arms, fan) {
  const R = rng(seed), P = [], S = [], rings = fan ? [.09, .22, .39, .60, .85, 1.14, 1.48, 1.86] : [0, .12, .25, .41, .60, .82, 1.08], ox = fan ? -.95 : 0;
  rings.forEach((r, i) => { const n = fan ? 3 + i : i ? 4 + i * 2 : 1; for (let j = 0; j < n; j++) { const a = fan ? ((j + .5 + (R() - .5) * .7) / n - .5) * 1.9 : (j + (i & 1) * .5 + (R() - .5) * .7) / n * TAU, q = r * (1 + (R() - .5) * .30); P.push([cos(a) * q + ox, sin(a) * q]); } });
  const go = (x, y, a0, l, w, d) => { let px = x, py = y; const n = max(2, Math.round(l / .13)); for (let i = 0; i < n; i++) { const a = a0 + (R() - .5) * (i ? 1.15 : .35), st = l / n * (.65 + .7 * R()), nx = px + cos(a) * st, ny = py + sin(a) * st, wa = w * (1 - i / n) ** .8, wb = w * (1 - (i + 1) / n) ** .8; S.push([px, py, nx, ny, wa, wb]); px = nx; py = ny; if (d < 2 && i < n - 1 && R() < (d ? .30 : .55)) go(px, py, a + (R() < .5 ? -1 : 1) * (.55 + R() * .55), l * (.20 + .24 * R()) * (1 - i / n * .5), wb * .72, d + 1); } };
  for (let i = 0; i < arms; i++) { const a = fan ? ((i + .5) / arms - .5) * 1.36 + (R() - .5) * .10 : (i + R() * .55) / arms * TAU; go(ox + cos(a) * .02, sin(a) * .02, a, fan ? 1.45 + R() * .42 : .72 + R() * .24, fan ? .050 : .056, 0); }
  return (x, y) => {
    const wx = x + noise(x * 19, y * 19, seed) * .006, wy = y + noise(x * 19, y * 19, seed + 1) * .006, r = fan ? hypot((x + .95) / 1.9, y / 1.25) : hypot(x, y), rag = noise(x * 3.1, y * 3.1, seed + 2) * .20 + noise(x * 7, y * 7, seed + 3) * .10; let d = 9;
    let a = 0, b1 = 9; for (let i = 0; i < P.length; i++) { const e = (wx - P[i][0]) ** 2 + (wy - P[i][1]) ** 2; if (e < b1) { b1 = e; a = i; } } const A = P[a], w = .040 * ss(.60, .02, r + rag) + .010 * ss(.78, .40, r + rag); if (w > .0015) { let v = 9; for (let i = 0; i < P.length; i++) { if (i === a) continue; const ex = P[i][0] - A[0], ey = P[i][1] - A[1], l = hypot(ex, ey); if (l > .8) continue; v = min(v, ((A[0] + P[i][0]) / 2 - wx) * ex / l + ((A[1] + P[i][1]) / 2 - wy) * ey / l); } d = v - w * .5 * (.55 + .9 * sat(.5 + noise(x * 5, y * 5, seed + 4))); d += ss(.012, 0, w) * .05; }
    for (const s of S) { const ex = s[2] - s[0], ey = s[3] - s[1], hx = wx - s[0], hy = wy - s[1]; if (abs(hx) > .6 || abs(hy) > .6) continue; const t = sat((hx * ex + hy * ey) / (ex * ex + ey * ey + 1e-9)), e = hypot(hx - ex * t, hy - ey * t); d = min(d, e - lerp(s[4], s[5], t) * .5); }
    const lim = fan ? ss(1, .90, abs(y)) * ss(1, .92, x) * ss(-1, -.975, x) : ss(.985, .90, hypot(x, y)); return sat(d < 0 ? .56 + min(.44, -d * 24) : .56 * exp(-d * (30 + 14 * r))) * lim; };
}
function web(seed) { const R = rng(seed), S = []; const go = (x, y, a, l, w, d) => { let px = x, py = y; const n = max(4, Math.round(l / .045)); for (let i = 0; i < n; i++) { a += (R() - .5) * 1.25; const st = l / n, nx = px + cos(a) * st, ny = py + sin(a) * st; S.push([px, py, nx, ny, w * (1 - i / n * .7)]); px = nx; py = ny; if (d < 4 && R() < .34) go(px, py, a + (R() < .5 ? -1 : 1) * (.45 + R() * .6), l * (.35 + .25 * R()) * (1 - i / n * .5), w * .62, d + 1); } }; for (let i = 0; i < 9; i++) go(0, 0, (i + R() * .7) / 9 * TAU, .80 + R() * .14, .026, 0); return (x, y) => { let v = 0; for (const s of S) { const ex = s[2] - s[0], ey = s[3] - s[1], hx = x - s[0], hy = y - s[1]; if (abs(hx) > .3 || abs(hy) > .3) continue; const t = sat((hx * ex + hy * ey) / (ex * ex + ey * ey + 1e-9)), e = hypot(hx - ex * t, hy - ey * t); v = max(v, ss(s[4], s[4] * .35, e) * .9 + .42 * exp(-e * 24)); } return sat(v) * ss(.97, .86, hypot(x, y)); }; }
const MK = () => [
  faults(701, 9, 0), faults(702, 7, 1),
  (() => { const a = splat(703, { r: .26, spikes: 52, far: .97, drops: 90, lo: .5, thin: .42 }), b = splat(704, { r: .30, spikes: 30, far: .70, drops: 40, lo: .5, thin: .7 }); return (x, y, p) => { const h = noise(x * 17, y * 17, 705) * .012, q = a(x + h, y - h, p), w = b(x - h, y + h, p), r = hypot(x, y), s = noise(atan2(y, x) / TAU * 70, r * 3, 706, 70); return max(q[1] * (.55 + .45 * q[0]), w[1]) * ss(1, .93, r) * ss(-.62, -.30, s + .55 - r * .75); }; })(),
  (x, y, p) => { const r = hypot(x, y); if (r > .98) return 0; const a = atan2(y, x), t = wrap(a / TAU * 3 + r ** .62 * 3.4, 1), h = noise(r * 5, wrap(a / TAU * 3 + r ** .62 * 3.4, 3) * 6, 711) * .6 + noise(r * 13, t * 9, 712) * .4, w = .30 + .16 * noise(a / TAU * 6, r * 3, 713, 6), d = 1 - abs(t - .5) / w; return ss(0, .5, d + h * .55) * ss(-.34, .10, h + .42 - r * .35) * ss(.98, .70, r) * ss(.02, .14, r); },
  (x, y) => { const r = hypot(x, y), a = atan2(y, x), n = fbm(x * 2.7, y * 2.7, 721, 5), ray = noise(a / TAU * 30, r * 2.2, 722, 30) * .6 + noise(a / TAU * 62, r * 4, 723, 62) * .4; return sat(ss(.86, .34, r + n * .34 + ray * .26) * (.80 + n * .45)); },
  // 둥글게 도는 구름 무늬
  (() => { const L = []; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, cx = cos(a) * .64, cy = sin(a) * .64; L.push(stroke(curve(t => { const b = a + PI * .5 + 1.2 - t * 5.4, r = .235 - t * .165; return [cx + cos(b) * r, cy + sin(b) * r]; }), u => .040 * (1 - u * .5), { seed: 731 + i, dry: .15 }), stroke(curve(t => { const b = a + .30 + t * .52; return [cos(b) * (.80 - .10 * sin(t * PI)), sin(b) * (.80 - .10 * sin(t * PI))]; }), u => .034 * lens(.4)(u), { seed: 741 + i, dry: .3 })); } const f = over(...L); return (x, y, p) => { const q = f(x, y, p); return q[1] * (.7 + .3 * q[0]); }; })(),
  web(751),
  // 여덟 잎 방패 무늬: 두 겹 테, 가운데 배꼽, 둘레의 못
  (() => { const o1 = hoop(.90, .045, { seed: 761, dry: .15, wob: .006 }), o2 = hoop(.66, .030, { seed: 762, dry: .15, wob: .006 }), o3 = hoop(.24, .035, { seed: 763, dry: .1, wob: .005 }); return (x, y, p) => { const r = hypot(x, y), a = atan2(y, x), k = abs(wrap(a / TAU * 8 + .5, 1) - .5) * 2, nail = ss(.032, .024, hypot(r - .78, (k) * r * TAU / 16)), q = sat((r - .28) / .34), pet = r > .28 && r < .62 ? ss(.05, .10, sin(q * PI) * .62 - k * .9 + .28) * ss(.0, .06, abs(sin(q * PI) * .62 - k * .9 + .28 - .24)) : 0; return max(o1(x, y, p)[1], o2(x, y, p)[1], o3(x, y, p)[1], nail, pet * .62 * (.8 + noise(x * 8, y * 8, 764) * .4)); }; })(),
];

// ───────── 타오르는 불꽃 32장. 위로 흐르는 잡음이 한 바퀴 돌면 처음과 이어진다
function flameAt(x, y, f) {      // x -1~1, y 0(밑)~1(끝)
  const t = f / 32, sway = (noise(y * 1.3 - t * 2, 3.3, 804, 2) * .8 + .4 * noise(y * 3 - t * 5, 7.7, 805, 5)) * .30 * y, X = x + sway, n0 = noise(X * 1.5 + 4, y * .9 - t * 3, 801, 0, 3), n1 = noise(X * 2.9 + 9, y * 1.5 - t * 5, 802, 0, 5), n2 = noise(X * 5.6 + n1 * .5, y * 3.1 - t * 9, 803, 0, 9), n3 = noise(X * 10, y * 6 - t * 15, 806, 0, 15);
  const wide = 1 - abs(X / (.86 - .34 * y)) ** 2.4, ridge = 1 - abs(n1) * 1.9; let h = .30 + .62 * wide - y * 1.02 + (n0 * .52 + ridge * .34 - .12 + n2 * .26 + n3 * .10) * (.42 + y * .95); h *= ss(1.0, .72, abs(X)); h -= ss(.62, 1, y) * .62; return sat(h * 1.10) * ss(0, .06, 1 - y);
}
// ───────── 터지는 불덩이 32장
function boomFrames() {
  const R = rng(911), N = 30, L = Array.from({ length: N }, (_, i) => { const a = i * 2.39996 + R() * .8, q = sqrt((i + .3) / N); return { a, q, r: lerp(.36, .15, q) * (.78 + .5 * R()), z: (1 - q) * .3 + R() * .10, hot: .62 + .45 * R() - q * .12, sp: .78 + .5 * R(), tw: (R() - .5) * 1.2 }; });
  return f => {
    const t = (f + .5) / 32, e = 1 - (1 - min(1, t * 1.35)) ** 3.4, cool = ss(.04, .60, t), gone = sat((t - .40) / .58), C = L.map(l => { const d = l.q * .62 * e * l.sp, g = (.34 + .66 * e) * (1 + .26 * t), a = l.a + l.tw * t; return [cos(a) * d, sin(a) * d * .88 + .20 * t * t + .02 - .03, l.r * g * 1.06, l.z * g, sat(l.hot * 1.42 - cool * (1.18 + l.q * .5))]; });
    return (x, y, p) => {
      const k = .035 + .05 * t, wx = x + noise(x * 2.4, y * 2.4 - t * 1.4, 921) * k * 1.4 + noise(x * 6.5, y * 6.5 - t * 2, 922) * k * .45, wy = y + noise(x * 2.4, y * 2.4 - t * 1.4, 923) * k * 1.4 + noise(x * 6.5, y * 6.5 - t * 2, 924) * k * .45, [cov, nx, ny, nz, H] = heap(C, wx, wy);
      const g = noise(x * 5 + y * 2, y * 8 - x * 2 - t * 3, 925), l = band(sat((-.42 * nx + .68 * ny + .50 * nz) * .55 + .44 + g * .12), 4, .30), fire = band(sat(H * (.50 + .75 * nz) + g * .16 - (1 - nz) * .30 * ss(0, .14, t)), 6, .22), smoke = lerp(.04 + .24 * l, .08 + .37 * l, ss(.30, .75, t)), hot = ss(.04, .26, H + g * .07); let v = lerp(smoke, .5 + .5 * fire, hot); const flash = f < 3 ? 1 - f / 3 : 0; v = lerp(v, 1, flash * ss(.9, .1, hypot(x, y)));
      const er = gone > 0 ? ss(gone * 1.22 - .16, gone * 1.22 + .05, (fbm(x * 2.0, y * 2.0 - t * .8, 930, 4) * .85 + .5) * .82 + nz * .30 - .02) : 1; return [v, ss(0, p * 2 + .035, cov + noise(x * 12, y * 12 - t * 2, 931) * .022) * er];
    };
  };
}

// ───────── 굽기
const CRC = Int32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n; }), crc = b => { let c = -1; for (const v of b) c = CRC[(c ^ v) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function png(w, h, ch, data) { const st = w * ch, raw = Buffer.alloc((st + 1) * h); for (let y = 0; y < h; y++) Buffer.from(data.buffer, data.byteOffset + y * st, st).copy(raw, y * (st + 1) + 1); const part = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; }, hd = Buffer.alloc(13); hd.writeUInt32BE(w, 0); hd.writeUInt32BE(h, 4); hd[8] = 8; hd[9] = [0, 0, 4, 2, 6][ch]; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', hd), part('IDAT', zlib.deflateSync(raw, { level: 6 })), part('IEND', Buffer.alloc(0))]); }
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'fxsheet-'));
function save(name, w, h, ch, data, q) {
  fs.mkdirSync(OUT, { recursive: true }); const p = path.join(TMP, name + '.png'), o = path.join(OUT, name + '.webp'); fs.writeFileSync(p, png(w, h, ch, data)); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', p, '-c:v', 'libwebp', '-pix_fmt', ch === 2 ? 'yuva420p' : 'yuv420p', '-quality', String(q), '-compression_level', '6', o]);
  console.log(name + '.webp', w + 'x' + h, (fs.statSync(o).size / 1024 | 0) + 'KB');
  if (VIEW) { fs.mkdirSync(VIEW, { recursive: true }); const v = new Uint8Array(w * h * 3), bg = [118, 124, 82], fire = [[28, 11, 8], [74, 16, 9], [168, 38, 13], [230, 96, 26], [251, 166, 46], [255, 224, 138], [255, 246, 220]], at = [0, .14, .25, .42, .6, .8, 1], ramp = q => { let i = 0; while (i < 5 && q > at[i + 1]) i++; const t = sat((q - at[i]) / (at[i + 1] - at[i])); return fire[i].map((c, k) => c + (fire[i + 1][k] - c) * t); }; for (let i = 0; i < w * h; i++) { let t = data[i * ch], a = ch === 2 ? data[i * 2 + 1] / 255 : 1, c = [t, t, t]; if (name === 'flame') { a = ss(.07, .17, t / 255); c = ramp(sat(t / 255)); } if (name === 'boom') c = t < 128 ? [t * 1.6, t * 1.5, t * 1.42] : ramp((t - 128) / 127); for (let k = 0; k < 3; k++) v[i * 3 + k] = min(255, c[k] * a + bg[k] * (1 - a)); } fs.writeFileSync(path.join(VIEW, name + '.png'), png(w, h, 3, v)); }
}
const B = v => v <= 0 ? 0 : v >= 1 ? 255 : v * 255 + .5 | 0, t0 = Date.now(), lap = n => console.log('  ' + n, ((Date.now() - t0) / 1000).toFixed(1) + '초');
function grid(cols, rows, S, H, ch, f) { const W = cols * S, D = new Uint8Array(W * rows * H * ch); for (let k = 0; k < cols * rows; k++) { const g = f(k), cx = k % cols, cy = floor(k / cols); for (let j = 0; j < H; j++) for (let i = 0; i < S; i++) { const o = ((cy * H + j) * W + cx * S + i) * ch, r = g((i + .5) / S * 2 - 1, 1 - (j + .5) / H * 2, 2 / S); if (ch === 2) { const x = (i + .5) / S * 2 - 1, y = (j + .5) / H * 2 - 1, e = ss(.995, .955, max(abs(x), abs(y))); D[o] = B(r[0]); D[o + 1] = B(r[1] * e); } else D[o] = B(r); } } return D; }
if (want('bits')) { save('bits', 2048, 2048, 2, grid(8, 8, 256, 256, 2, k => CELLS[k]), 88); lap('알갱이'); }
if (want('brush')) { const W = 1024, H = 128, D = new Uint8Array(W * H * 8); BR.forEach((f, r) => { for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) D[(r * H + j) * W + i] = B(f((i + .5) / W, sat(((j + .5) / H - .03) / .94))); }); save('brush', W, H * 8, 1, D, 90); lap('붓결'); }
if (want('marks')) { const F = MK(); save('marks', 2048, 1024, 1, grid(4, 2, 512, 512, 1, k => F[k]), 88); lap('땅 자국'); }
if (want('flame')) { save('flame', 1024, 1024, 1, grid(8, 4, 128, 256, 1, k => (x, y) => flameAt(x, (y + 1) / 2, k) * ss(1, .90, abs(x))), 88); lap('불꽃'); }
if (want('boom')) { const F = boomFrames(); save('boom', 2048, 1024, 2, grid(8, 4, 256, 256, 2, k => F(k)), 88); lap('불덩이'); }
fs.rmSync(TMP, { recursive: true, force: true });
