// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 코드로 그림을 칠하는 연장. 붓 자국을 하나씩 얹어 불투명한 채색화(구아슈)처럼 만든다. ground.mjs, trees.mjs, solids.mjs, sky.mjs가 쓴다.
//   const c = new Canvas(1024, 1024, { wrap: true, fill: '#97995a' });  c.stroke(x, y, 각도, 길이, 너비, 색, 짙기);  await c.save('이름.webp')
// 색은 화면색(sRGB) 0~1 세 칸. wrap이면 가장자리를 넘어간 붓 자국이 반대쪽으로 이어진다(이음매 없는 바닥 그림)
import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';

export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, TAU = Math.PI * 2;
export const hex = h => typeof h === 'string' ? [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255] : h;
export const mix = (a, b, t) => (a = hex(a), b = hex(b), [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]), mul = (a, k) => (a = hex(a), Array.isArray(k)) ? [a[0] * k[0], a[1] * k[1], a[2] * k[2]] : [a[0] * k, a[1] * k, a[2] * k];
export function rng(seed) { let a = (Math.imul(seed | 0, 2654435761) ^ 0x9e3779b9) >>> 0; const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.r = (x, y) => x + (y - x) * f(); f.i = n => Math.floor(f() * n); f.pick = l => l[Math.floor(f() * l.length)]; f.s = () => f() * 2 - 1; f.g = () => (f() + f() + f() + f() - 2) * .87; return f; }
const h2 = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y, px = 0, py = 0) { const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const X = px ? i => ((i % px) + px) % px : i => i, Y = py ? i => ((i % py) + py) % py : i => i, a = h2(X(xi), Y(yi)), b = h2(X(xi + 1), Y(yi)), c = h2(X(xi), Y(yi + 1)), d = h2(X(xi + 1), Y(yi + 1)); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
// 이어 붙는 겹 잡음. cells: 그림 한 장에 들어가는 칸 수
export const fbm = (u, v, cells, oct = 4, seed = 0) => { let s = 0, a = .5, t = 0, c = cells; for (let o = 0; o < oct; o++) { s += noise(u * c + seed * 0, v * c, c, c) * a + 0 * seed; t += a; a *= .5; c *= 2; } return s / t; };

export class Canvas {
  constructor(w, h, { wrap = false, fill = null } = {}) { this.w = w; this.h = h; this.wrap = wrap; this.d = new Float32Array(w * h * 4); if (fill) { const c = hex(fill); for (let i = 0; i < w * h; i++) { this.d[i * 4] = c[0]; this.d[i * 4 + 1] = c[1]; this.d[i * 4 + 2] = c[2]; this.d[i * 4 + 3] = 1; } } }
  // 한 점에 색을 얹는다(미리 곱한 색으로 쌓는다). erase면 지운다
  put(x, y, c, a) {
    if (this.wrap) { x = ((x % this.w) + this.w) % this.w; y = ((y % this.h) + this.h) % this.h; } else if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; if (this.clip && !this.clip(x, y)) return;
    const i = (y * this.w + x) * 4, d = this.d, k = 1 - a; if (this.inside) { const q = d[i + 3]; d[i] = d[i] * k + c[0] * a * q; d[i + 1] = d[i + 1] * k + c[1] * a * q; d[i + 2] = d[i + 2] * k + c[2] * a * q; return; }
    d[i] = d[i] * k + c[0] * a; d[i + 1] = d[i + 1] * k + c[1] * a; d[i + 2] = d[i + 2] * k + c[2] * a; d[i + 3] = d[i + 3] * k + a;
  }
  // 붓 한 획. (x, y)는 획의 가운데. bend 휘는 정도(길이에 견준 비율), dry 갈라짐(0~1), taper 끝이 가늘어지는 정도, soft 가장자리 번짐(px), c2가 있으면 끝으로 가며 그 색
  stroke(x, y, ang, len, wid, col, alpha = 1, { bend = 0, dry = .35, taper = .6, soft = .8, c2 = null, seed = (x * 7.13 + y * 3.77) * 91 | 0, grain = .10 } = {}) {
    col = hex(col); c2 = c2 && hex(c2); const cs = Math.cos(ang), sn = Math.sin(ang), L = len / 2, W = wid / 2, R = Math.ceil(L + Math.abs(bend) * len + W + 2), rx = Math.ceil(Math.abs(cs) * L + Math.abs(sn) * (W + Math.abs(bend) * len) + 2), ry = Math.ceil(Math.abs(sn) * L + Math.abs(cs) * (W + Math.abs(bend) * len) + 2), x0 = Math.floor(x - Math.min(R, rx)), x1 = Math.ceil(x + Math.min(R, rx)), y0 = Math.floor(y - Math.min(R, ry)), y1 = Math.ceil(y + Math.min(R, ry)), hairs = Math.max(2, W * .9), out = [0, 0, 0];
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const dx = i + .5 - x, dy = j + .5 - y, a = dx * cs + dy * sn; let u = a / L; if (u < -1.02 || u > 1.02) continue; const v = -dx * sn + dy * cs - bend * len * (u * u - .5), end = 1 - Math.abs(u), w = W * (1 - taper * Math.pow(Math.abs(u), 2.4)); let m = clamp((w - Math.abs(v)) / soft + .5); if (m <= 0) continue; m *= clamp(end * L / (soft + 1.2)); if (m <= 0) continue;
      const q = v / W * hairs, hr = noise(q + seed, a * .045 + seed * .37), h1 = noise(q * 2.1 + seed * 1.7, a * .16 + 9); if (dry) m *= smooth(dry * (.35 + .75 * (u * .5 + .5)) - .22, dry * (.35 + .75 * (u * .5 + .5)) + .16, hr * .7 + h1 * .3 + .02); if (m <= .004) continue;
      const k = 1 + (hr - .5) * 2 * grain, t = c2 ? u * .5 + .5 : 0; out[0] = (c2 ? lerp(col[0], c2[0], t) : col[0]) * k; out[1] = (c2 ? lerp(col[1], c2[1], t) : col[1]) * k; out[2] = (c2 ? lerp(col[2], c2[2], t) : col[2]) * k; this.put(i, j, out, m * alpha);
    }
  }
  // 풀잎, 솔잎, 가지처럼 밑이 굵고 끝이 뾰족한 획. 밑(x0,y0)에서 끝(x1,y1)으로, bend만큼 옆으로 휜다(px)
  blade(x0, y0, x1, y1, w0, w1, c0, c1, alpha = 1, bend = 0) {
    c0 = hex(c0); c1 = hex(c1); const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, mx = (x0 + x1) / 2 + nx * bend, my = (y0 + y1) / 2 + ny * bend, n = Math.max(2, Math.ceil(L / 1.6)), W = Math.max(w0, w1) / 2 + 1.5, X0 = Math.floor(Math.min(x0, x1, mx) - W), X1 = Math.ceil(Math.max(x0, x1, mx) + W), Y0 = Math.floor(Math.min(y0, y1, my) - W), Y1 = Math.ceil(Math.max(y0, y1, my) + W), out = [0, 0, 0], P = []; for (let i = 0; i <= n; i++) { const t = i / n, q = 1 - t; P.push(q * q * x0 + 2 * q * t * mx + t * t * x1, q * q * y0 + 2 * q * t * my + t * t * y1); }
    for (let j = Y0; j <= Y1; j++) for (let i = X0; i <= X1; i++) { let bd = 1e9, bt = 0; const px = i + .5, py = j + .5; for (let s = 0; s < n; s++) { const ax = P[s * 2], ay = P[s * 2 + 1], ex = P[s * 2 + 2] - ax, ey = P[s * 2 + 3] - ay, k = clamp(((px - ax) * ex + (py - ay) * ey) / (ex * ex + ey * ey + 1e-9)), qx = px - ax - ex * k, qy = py - ay - ey * k, d = qx * qx + qy * qy; if (d < bd) { bd = d; bt = (s + k) / n; } } const m = clamp(lerp(w0, w1, bt) / 2 - Math.sqrt(bd) + .5); if (m <= 0) continue; out[0] = lerp(c0[0], c1[0], bt); out[1] = lerp(c0[1], c1[1], bt); out[2] = lerp(c0[2], c1[2], bt); this.put(i, j, out, m * alpha); }
  }
  // 나뭇잎 한 장: 양 끝이 뾰족한 타원. 가운데 줄기 쪽이 조금 어둡다
  leaf(x, y, ang, len, wid, col, alpha = 1, { tip = .8, vein = .10, lite = 0 } = {}) {
    col = hex(col); const cs = Math.cos(ang), sn = Math.sin(ang), L = len / 2, W = wid / 2, R = Math.ceil(Math.max(L, W) + 1.5), out = [0, 0, 0];
    for (let j = Math.floor(y - R); j <= y + R; j++) for (let i = Math.floor(x - R); i <= x + R; i++) { const dx = i + .5 - x, dy = j + .5 - y, u = (dx * cs + dy * sn) / L, v = -dx * sn + dy * cs; if (u < -1.1 || u > 1.1) continue; const w = W * Math.pow(Math.max(0, 1 - u * u), tip), m = clamp(w - Math.abs(v) + .5) * clamp((1 - Math.abs(u)) * L + .6); if (m <= 0) continue; const k = 1 - vein * smooth(1.1, 0, Math.abs(v)) + lite * clamp(-v / (W + .01)) + (u * .06); out[0] = col[0] * k; out[1] = col[1] * k; out[2] = col[2] * k; this.put(i, j, out, m * alpha); }
  }
  // 둥근 얼룩(물감 방울, 조약돌). lx, ly는 밝은 쪽
  blob(x, y, rx, ry, ang, col, alpha = 1, { soft = 1, shade = 0, lx = -.6, ly = -.75, wob = 0, seed = 1 } = {}) {
    col = hex(col); const cs = Math.cos(ang), sn = Math.sin(ang), R = Math.ceil(Math.max(rx, ry) * (1 + wob) + soft + 1), out = [0, 0, 0];
    for (let j = Math.floor(y - R); j <= y + R; j++) for (let i = Math.floor(x - R); i <= x + R; i++) { const dx = i + .5 - x, dy = j + .5 - y, u = (dx * cs + dy * sn) / rx, v = (-dx * sn + dy * cs) / ry; let r = Math.hypot(u, v); if (wob) { const a = Math.atan2(v, u); r /= 1 + (noise(Math.cos(a) * 1.7 + seed, Math.sin(a) * 1.7 + seed * .7) - .5) * 2 * wob; } const m = clamp((1 - r) * Math.min(rx, ry) / soft + .5); if (m <= 0) continue; const k = 1 + shade * (dx / rx * lx + dy / ry * ly); out[0] = col[0] * k; out[1] = col[1] * k; out[2] = col[2] * k; this.put(i, j, out, m * alpha); }
  }
  // 칠한 색에 곱하거나 더하는 고른 손질. f(색[3], u, v, 덮임) → 색
  map(f) { const { w, h, d } = this, c = [0, 0, 0]; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (j * w + i) * 4, a = d[k + 3]; if (a <= .002) continue; c[0] = d[k] / a; c[1] = d[k + 1] / a; c[2] = d[k + 2] / a; const o = f(c, i / w, j / h, a, i, j) || c; d[k] = clamp(o[0]) * a; d[k + 1] = clamp(o[1]) * a; d[k + 2] = clamp(o[2]) * a; } return this; }
  at(x, y) { const i = ((y | 0) * this.w + (x | 0)) * 4, a = this.d[i + 3]; return a > .002 ? [this.d[i] / a, this.d[i + 1] / a, this.d[i + 2] / a, a] : [0, 0, 0, 0]; }
  alpha(x, y) { x |= 0; y |= 0; return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.d[(y * this.w + x) * 4 + 3]; }
  // 선형으로 잰 고른 색(바탕 그림을 나눌 값)
  mean() { let r = 0, g = 0, b = 0; const n = this.w * this.h, L = v => v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); for (let i = 0; i < n; i++) { r += L(clamp(this.d[i * 4])); g += L(clamp(this.d[i * 4 + 1])); b += L(clamp(this.d[i * 4 + 2])); } return [r / n, g / n, b / n]; }
  // 넓은 얼룩을 걷어 내어 되풀이가 눈에 띄지 않게 한다(반지름 r의 흐린 그림으로 나눈다)
  flatten(r, k = .8) { const { w, h, d } = this, n = w * h, B = [0, 1, 2].map(() => new Float32Array(n)); for (let c = 0; c < 3; c++) { let a = new Float32Array(n), b = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = d[i * 4 + c]; for (let q = 0; q < 2; q++) { for (let y = 0; y < h; y++) { let s = 0; for (let x = -r; x <= r; x++) s += a[y * w + ((x % w) + w) % w]; for (let x = 0; x < w; x++) { b[y * w + x] = s / (2 * r + 1); s += a[y * w + (x + r + 1) % w] - a[y * w + ((x - r) % w + w) % w]; } } for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += b[(((y % h) + h) % h) * w + x]; for (let y = 0; y < h; y++) { a[y * w + x] = s / (2 * r + 1); s += b[((y + r + 1) % h) * w + x] - b[(((y - r) % h + h) % h) * w + x]; } } } B[c] = a; }
    const m = [0, 0, 0]; for (let c = 0; c < 3; c++) { let s = 0; for (let i = 0; i < n; i++) s += B[c][i]; m[c] = s / n; } for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) d[i * 4 + c] = clamp(d[i * 4 + c] * lerp(1, m[c] / Math.max(.02, B[c][i]), k)); return this; }
  // 투명한 곳에도 가까운 색을 깔아 둔다(줄인 그림의 가장자리가 검거나 희게 뜨지 않는다)
  bytes(bleed = 0) { const { w, h, d } = this, n = w * h, o = Buffer.alloc(n * 4), c = new Float32Array(n * 3), on = new Uint8Array(n); for (let i = 0; i < n; i++) { const a = d[i * 4 + 3]; if (a > .004) { on[i] = 1; for (let k = 0; k < 3; k++) c[i * 3 + k] = d[i * 4 + k] / a; } }
    for (let s = 0; s < bleed; s++) { const add = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (on[i]) continue; let r = 0, g = 0, b = 0, t = 0; for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const X = x + p, Y = y + q; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X; if (!on[j]) continue; r += c[j * 3]; g += c[j * 3 + 1]; b += c[j * 3 + 2]; t++; } if (t) add.push(i, r / t, g / t, b / t); } if (!add.length) break; for (let k = 0; k < add.length; k += 4) { const i = add[k]; on[i] = 1; c[i * 3] = add[k + 1]; c[i * 3 + 1] = add[k + 2]; c[i * 3 + 2] = add[k + 3]; } }
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) o[i * 4 + k] = Math.round(clamp(c[i * 3 + k]) * 255); o[i * 4 + 3] = Math.round(clamp(d[i * 4 + 3]) * 255); } return o; }
  // 반으로 줄인다(두 배로 크게 그려 매끄럽게 만들 때)
  half() { const o = new Canvas(this.w >> 1, this.h >> 1); for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) for (let k = 0; k < 4; k++) o.d[(y * o.w + x) * 4 + k] = (this.d[(y * 2 * this.w + x * 2) * 4 + k] + this.d[(y * 2 * this.w + x * 2 + 1) * 4 + k] + this.d[((y * 2 + 1) * this.w + x * 2) * 4 + k] + this.d[((y * 2 + 1) * this.w + x * 2 + 1) * 4 + k]) / 4; return o; }
  save(file, { q = 88, alpha = true, lossless = false, bleed = 12 } = {}) { savePic(file, this.bytes(alpha ? bleed : 0), this.w, this.h, { q, alpha, lossless }); return this; }
}
export function savePic(file, buf, w, h, { q = 88, alpha = true, lossless = false } = {}) {
  fs.mkdirSync(path.dirname(file), { recursive: true }); const png = /\.png$/.test(file); const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-i', '-', ...(png ? alpha ? [] : ['-pix_fmt', 'rgb24'] : ['-c:v', 'libwebp', '-compression_level', '6', ...(lossless ? ['-lossless', '1', '-pix_fmt', 'bgra'] : ['-quality', String(q), '-pix_fmt', alpha ? 'yuva420p' : 'yuv420p'])]), file], { input: buf, maxBuffer: 1 << 28 }); if (r.status) throw new Error(String(r.stderr)); return fs.statSync(file).size;
}
// 다른 그림을 선형이 아닌 화면색 그대로 읽는다. 크기를 맞춰 줄인다
export function loadPic(file, w, h) { const r = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', `scale=${w}:${h}:flags=lanczos`, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1 << 30 }); if (r.status) throw new Error(String(r.stderr)); const c = new Canvas(w, h), b = r.stdout; for (let i = 0; i < w * h; i++) { const a = b[i * 4 + 3] / 255; c.d[i * 4] = b[i * 4] / 255 * a; c.d[i * 4 + 1] = b[i * 4 + 1] / 255 * a; c.d[i * 4 + 2] = b[i * 4 + 2] / 255 * a; c.d[i * 4 + 3] = a; } return c; }
// 확인용: 여러 그림을 한 장에 늘어놓는다. list [Canvas...]
export function sheet(file, list, cols, back = '#8a8f78', cell = null) { const cw = cell || Math.max(...list.map(c => c.w)), ch = cell || Math.max(...list.map(c => c.h)), rows = Math.ceil(list.length / cols), o = new Canvas(cw * cols, ch * rows, { fill: back }); list.forEach((c, k) => { const X = (k % cols) * cw + ((cw - c.w) >> 1), Y = Math.floor(k / cols) * ch + (ch - c.h); for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) { const i = (y * c.w + x) * 4, a = c.d[i + 3], j = ((Y + y) * o.w + X + x) * 4; if (X + x < 0 || X + x >= o.w || Y + y < 0 || Y + y >= o.h) continue; for (let q = 0; q < 3; q++) o.d[j + q] = o.d[j + q] * (1 - a) + c.d[i + q]; } }); o.save(file, { alpha: false, q: 90 }); }
