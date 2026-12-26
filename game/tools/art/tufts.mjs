// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 풀 포기와 들꽃과 잔돌: 256px 그림 스무 칸을 세로로 이은 띠 한 장. 큰 풀 그림(assets/field/tuft-*.webp)을 작게 모아 찍는다. 색이 아니라 값을 담는다(계절마다 색이 바뀐다)
//   R 밝기(.5가 가운데), G 밑에서 끝까지의 비율, B 꽃이나 돌의 자리(그 색을 따로 준다), A 덮임
//   node tools/art/tufts.mjs [--look 폴더]     결과: assets/tex/tufts.webp (손실 없음)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { Canvas, rng, noise, clamp, lerp, TAU, loadPic, savePic, sheet } from './brush.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, '../../assets/tex/tufts.webp'), arg = process.argv.slice(2), look = arg.includes('--look') ? arg[arg.indexOf('--look') + 1] : null, S = 256, G0 = S - 10;
const blade = (c, x, y, ex, ey, w, v0, v1, b = 0, g0 = 0, g1 = 1) => c.blade(x, y, ex, ey, w, .7, [v0, g0, 0], [v1, g1, 0], 1, b);
// 부챗살로 뻗는 풀. h 키, n 잎 수, sp 벌어짐
function fan(c, R, x, h, n, sp, w, { droop = .2, g = 1 } = {}) { const L = []; for (let i = 0; i < n; i++) { const t = (i / Math.max(1, n - 1) * 2 - 1) * .9 + R.s() * .22, H = h * (1 - Math.abs(t) * .38) * R.r(.72, 1.1); L.push([t, H, R()]); } L.sort((a, b) => a[2] - b[2]); L.forEach(([t, H], i) => { const bx = x + t * sp * .32 + R.s() * 3, ex = bx + t * sp * .8 + R.s() * 8, back = i / L.length, v = lerp(.18, .58, back) + R.s() * .07; blade(c, bx, G0 + R.s() * 3, ex, G0 - H, w * R.r(.8, 1.2), v * .62, clamp(v + .26), t * H * droop, 0, g); }); }
// 풀 그림을 값으로 바꿔 찍는다. no 그림 번호, x 가운데, w h 크기, fl 1이면 흰 꽃과 노란 꽃을, 2면 흰 이삭을 꽃 자리(B)로
const F = path.join(HERE, '../../assets/field/'), J = JSON.parse(fs.readFileSync(F + 'field.json', 'utf8')), SRC = {}, lum = (d, i) => (d[i] * .32 + d[i + 1] * .50 + d[i + 2] * .18) / d[i + 3];
const src = no => SRC[no] ||= (() => { const { w, h } = J['tuft-' + no], c = loadPic(F + `tuft-${no}.webp`, w, h), d = c.d, v = []; let x0 = w, x1 = 0, y0 = h, y1 = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (d[i + 3] < .3) continue; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (d[i + 3] > .9) v.push(lum(d, i)); } v.sort((a, b) => a - b); return { d, w, h, x0, y0, bw: x1 - x0 + 1, bh: y1 - y0 + 1, lo: v[v.length * .04 | 0], hi: v[v.length * .96 | 0] }; })();
function pic(c, no, x, w, h, { flip = 0, fl = 0, k = 1, up = 0 } = {}) {
  const p = src(no), n = Math.max(1, Math.ceil(p.bw / w)), m = Math.max(1, Math.ceil(p.bh / h)); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    let r = 0, g = 0, b = 0, a = 0; for (let u = 0; u < m; u++) for (let q = 0; q < n; q++) { const X = p.x0 + Math.min(p.bw - 1, (i + (q + .5) / n) / w * p.bw | 0), Y = p.y0 + Math.min(p.bh - 1, (j + (u + .5) / m) / h * p.bh | 0), o = (Y * p.w + X) * 4; r += p.d[o]; g += p.d[o + 1]; b += p.d[o + 2]; a += p.d[o + 3]; } if (a < .02 * n * m) continue; r /= a; g /= a; b /= a; a /= n * m;
    const v = clamp((r * .32 + g * .50 + b * .18 - p.lo) / (p.hi - p.lo), 0, 1.15), t = 1 - j / h, mx = Math.max(r, g, b), mn = Math.min(r, g, b); let B = 0; if (fl === 1 && t > .3 && (mn > .56 || r > .80 && g > .60 && b < .42 && r > g * 1.02 && t > .4)) B = 1; if (fl === 2 && t > .42 && mx > .46 && (mx - mn) / mx < .50 && r > g * 1.02) B = .85;
    c.put(Math.round(x - w / 2 + (flip ? w - 1 - i : i)), G0 + 5 - up - h + j, B ? [.34 + .58 * v, 1, B] : [clamp((.03 + .74 * v) * k), clamp(t * .50 + v * .56 - .04), 0], a);
  } }
const petal = (c, R, x, y, s, n = 5) => { for (let k = 0; k < n; k++) { const a = R() * .4 + k * TAU / n; c.blob(x + Math.cos(a) * s * .55, y + Math.sin(a) * s * .42, s * .5, s * .36, a, [.86 + Math.sin(a) * -.12, 1, 1], 1); } c.blob(x, y, s * .24, s * .2, 0, [.42, 1, .55], 1); };
const D = [
  (c, R) => pic(c, 1, 128, 188, 120),   // 0 짧은 풀
  (c, R) => { pic(c, 2, 142, 150, 196, { k: .86 }); pic(c, 1, 112, 150, 136); },   // 1 키 큰 풀
  (c, R) => { pic(c, 3, 66, 108, 88); pic(c, 2, 196, 96, 108); pic(c, 1, 124, 150, 124, { flip: 1 }); },   // 2 낮게 퍼진 풀
  (c, R) => pic(c, 3, 128, 176, 164),   // 3 마른 풀(휘어짐)
  (c, R) => { fan(c, R, 130, 236, 13, 44, 8, { droop: .12 }); pic(c, 1, 128, 128, 104); },                // 4 갈대
  (c, R) => { pic(c, 4, 128, 206, 238, { fl: 2 }); for (let i = 0; i < 0; i++) { const t = i / 6 * 2 - 1, x = 128 + t * 26, ex = 128 + t * 66 + R.s() * 8, ey = G0 - R.r(176, 226) * (1 - Math.abs(t) * .14); blade(c, x, G0, ex, ey, 4, .3, .7, t * 14); for (let k = 0; k < 26; k++) { const u = k / 26, px = ex - t * u * 16, py = ey + u * 62; c.blade(px, py, px + R.s() * 13 + t * 9, py + 12 + R() * 10, 5, 1.4, [.68 + R() * .2, 1, .55], [.95, 1, .75], 1, R.s() * 3); } } },   // 5 억새
  (c, R) => { pic(c, 6, 132, 176, 196, { fl: 1 }); },   // 6 들꽃
  (c, R) => { pic(c, 1, 128, 150, 92); for (let i = 0; i < 6; i++) { const x = 128 + (i / 5 * 2 - 1) * 60 + R.s() * 8, y = G0 - R.r(120, 200); blade(c, 128 + (x - 128) * .4, G0, x, y, 3.6, .28, .46, R.s() * 6, 0, .7); for (let k = 0; k < 13; k++) { const u = k / 12, s = lerp(4.5, 11, u); c.blob(x + R.s() * s * .9, y - 8 + u * 50, s * .66, s * .5, 0, [.62 + R() * .34, 1, 1], 1); } } },   // 7 이삭 꽃
  (c, R) => pic(c, 5, 128, 190, 188),   // 8 넓은 잎
  (c, R) => { for (const [n, x, w, h, up] of [[4, 92, 96, 66, 8], [6, 186, 76, 50, 4], [6, 34, 48, 32, 2], [4, 140, 44, 30, -2], [6, 230, 38, 26, 0]]) { const p = loadPic(path.join(HERE, `../../assets/field/rock-${n}.webp`), w, h).d; for (let j = 0; j < h; j++) for (let q = 0; q < w; q++) { const k = (j * w + q) * 4, a = p[k + 3]; if (a < .02) continue; const v = (p[k] * .32 + p[k + 1] * .50 + p[k + 2] * .18) / a; c.put(Math.round(x - w / 2 + q), G0 + 4 - up - h + j, [clamp(.02 + v * 1.28), 0, 1], a); } } },   // 9 잔돌: 바위 그림을 작게 모은 것
  (c, R) => pic(c, 8, 128, 240, 184),   // 10 고사리
  (c, R) => { pic(c, 1, 128, 206, 74); for (let i = 0; i < 26; i++) { const x = 128 + R.s() * 92, y = G0 - R.r(8, 74) * (1 - Math.abs(x - 128) / 190); petal(c, R, x, y, R.r(8, 11), 4); } },   // 11 낮은 꽃 무더기
  (c, R) => { pic(c, 1, 66, 108, 84, { flip: 1 }); pic(c, 2, 190, 104, 118, { flip: 1 }); pic(c, 3, 126, 136, 130); },   // 12 섞인 풀
  (c, R) => { for (let i = 0; i < 18; i++) { const x = 40 + i * 10 + R.s() * 5, h = R.r(150, 196); blade(c, x, G0, x + R.s() * 16, G0 - h, 5.4, .3, .6, R.s() * 10, 0, .85); for (let k = 0; k < 9; k++) { const u = k / 9; c.leaf(x + R.s() * 6 + 7, G0 - h + u * 44, TAU / 4 + R.s() * .5, 14, 7, [.62 + R() * .3, 1, .8], 1, { lite: .2 }); } } },   // 13 익은 이삭(밭)
  (c, R) => { for (let i = 0; i < 11; i++) { const x = 34 + i * 19 + R.s() * 5; c.blade(x, G0, x + R.s() * 4, G0 - R.r(34, 52), 7, 5, [.36, .3, 0], [.72, .9, 0], 1); } },   // 14 그루터기
  (c, R) => { for (let i = 0; i < 17; i++) { const x = 128 + R.g() * 78, y = G0 - 4 - R() * 50 * (1 - Math.abs(x - 128) / 170); c.leaf(x, y, R.s() * .7 + (R() < .5 ? 0 : TAU / 2), R.r(15, 24), R.r(7, 11), [.32 + R() * .55, 1, 1], 1, { lite: .2, vein: .25 }); } },   // 15 떨어진 잎
  (c, R) => pic(c, 1, 128, 168, 104), (c, R) => { pic(c, 1, 182, 106, 68, { flip: 1, up: 8 }); pic(c, 1, 92, 142, 94); }, (c, R) => { pic(c, 3, 60, 92, 60, { up: 8 }); pic(c, 2, 200, 84, 74, { up: 5 }); pic(c, 1, 130, 130, 88, { flip: 1 }); },   // 16~18 작고 도톰한 포기: 온 풀밭에 뿌리는 것
  (c, R) => { pic(c, 1, 128, 160, 84); for (let i = 0; i < 9; i++) { const x = 128 + R.s() * 66; petal(c, R, x, G0 - R.r(30, 92) * (1 - Math.abs(x - 128) / 130), R.r(8, 11), 4); } },   // 19 꽃이 핀 작은 포기
];
const N = D.length, big = Buffer.alloc(S * S * N * 4), seen = []; D.forEach((f, i) => { const c = new Canvas(S, S), R = rng(400 + i); f(c, R); c.bytes(12).copy(big, i * S * S * 4); seen.push(c); });
savePic(OUT, big, S, S * N, { q: 93 }); console.log('tufts', N + '칸'); if (look) sheet(path.join(look, 'tufts.png'), seen, 8, '#303030');
