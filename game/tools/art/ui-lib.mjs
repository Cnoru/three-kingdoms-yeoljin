// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 화면 부품의 그림을 점 하나하나 셈해서 그리는 작은 도구. 설치가 필요 없고, webp로 묶는 일만 ffmpeg가 한다.
//   const im = new Img(256, 256);  im.stroke(frame(8, 8, 248, 248), 2.5);  im.save('a.webp')
// 길(path)은 가로세로로만 꺾이는 선의 모음이고, stroke는 그 길을 둥근 금줄처럼 빛을 받게 칠한다. 색은 0~1, 알파를 곱해 둔 값으로 담는다.
import { spawnSync } from 'node:child_process';

export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255), mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
// 색띠: ramp([[0,'#000000'],[1,'#ffffff']])(0.3) → [r,g,b]
export const ramp = list => { const L = list.map(([t, c]) => [t, hex(c)]); return v => { if (v <= L[0][0]) return L[0][1]; for (let i = 1; i < L.length; i++) if (v <= L[i][0]) return mix3(L[i - 1][1], L[i][1], (v - L[i - 1][0]) / (L[i][0] - L[i - 1][0])); return L.at(-1)[1]; }; };
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s + 11, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// 값 잡음. px, py를 주면 그 칸 수마다 되풀이되어 이음매가 없다
export const noise = (x, y, s = 1, px = 0, py = px) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), m = (a, p) => (p ? ((a % p) + p) % p : a), h = (i, j) => hash(m(xi + i, px), m(yi + j, py), s); return mix(mix(h(0, 0), h(1, 0), u), mix(h(0, 1), h(1, 1), u), v); };
export const fbm = (x, y, s, n = 4, px = 0, py = px) => { let a = .5, o = 0, k = 0; for (let i = 0; i < n; i++) { o += a * noise(x, y, s + i * 7, px, py); k += a; a *= .5; x *= 2; y *= 2; px *= 2; py *= 2; } return o / k; };

// 금: 빛을 받는 정도(0~1)를 색으로
export const GOLD = ramp([[0, '#24150a'], [.22, '#5e3f1b'], [.45, '#9b7236'], [.66, '#c9a45c'], [.84, '#efd290'], [.95, '#fdf0c4'], [1, '#fffbe8']]);
export const BRONZE = ramp([[0, '#1a0f07'], [.3, '#4a3016'], [.6, '#8a6a3c'], [.85, '#c09a58'], [1, '#ecd296']]);
const LIGHT = [-.42, -.72, .55];                                  // 왼쪽 위에서 비치는 빛

// ── 길. 가로세로 선만: [[x0,y0],[x1,y1],...]
export const path = (pts, closed = false) => { const o = []; for (let i = 0; i + 1 < pts.length + (closed ? 1 : 0); i++) o.push([...pts[i], ...pts[(i + 1) % pts.length]]); return o; };
export const frame = (x0, y0, x1, y1, n = 0) => path(n ? [[x0 + n, y0], [x1 - n, y0], [x1 - n, y0 + n], [x1, y0 + n], [x1, y1 - n], [x1 - n, y1 - n], [x1 - n, y1], [x0 + n, y1], [x0 + n, y1 - n], [x0, y1 - n], [x0, y0 + n], [x0 + n, y0 + n]] : [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], true);
// 네 모서리에 같은 무늬를 뒤집어 놓는다
export const corners = (segs, w, h) => { const o = []; for (const [fx, fy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) for (const [a, b, c, d] of segs) o.push([fx ? w - a : a, fy ? h - b : b, fx ? w - c : c, fy ? h - d : d]); return o; };

export class Img {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Float32Array(w * h * 4); }
  over(i, c, a) { if (a <= 0) return; const d = this.d, k = 1 - a; d[i] = c[0] * a + d[i] * k; d[i + 1] = c[1] * a + d[i + 1] * k; d[i + 2] = c[2] * a + d[i + 2] * k; d[i + 3] = a + d[i + 3] * k; }
  // 점마다 f(x, y) → [색, 알파] 또는 null
  each(f, x0 = 0, y0 = 0, x1 = this.w, y1 = this.h) { x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(this.w, Math.ceil(x1)); y1 = Math.min(this.h, Math.ceil(y1)); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const r = f(x + .5, y + .5); if (r) this.over((y * this.w + x) * 4, r[0], r[1]); } return this; }
  // 가로세로 선을 두께 hw*2로. look: 'bead' 둥근 금줄, 'flat' 납작한 선. pal 색띠, a 알파, wear 금이 닳은 정도
  stroke(segs, hw, { look = 'bead', pal = GOLD, color = null, a = 1, wear = .16, seed = 3, lift = 0 } = {}) {
    const c0 = color && hex(color); let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9; for (const s of segs) { bx0 = Math.min(bx0, s[0], s[2]); bx1 = Math.max(bx1, s[0], s[2]); by0 = Math.min(by0, s[1], s[3]); by1 = Math.max(by1, s[1], s[3]); }
    const S = segs.map(([x0, y0, x1, y1]) => (Math.abs(x1 - x0) >= Math.abs(y1 - y0) ? { h: 1, c: y0, a: Math.min(x0, x1), b: Math.max(x0, x1) } : { h: 0, c: x0, a: Math.min(y0, y1), b: Math.max(y0, y1) }));
    return this.each((x, y) => {
      let cov = 0, best = null, bd = 0; for (const s of S) { const p = s.h ? x : y, q = (s.h ? y : x) - s.c, k = clamp(hw + .5 - Math.abs(q)) * clamp(Math.min(p - s.a, s.b - p) + hw + .5); if (k > cov + 1e-6 || (k > 0 && Math.abs(k - cov) < 1e-6 && Math.abs(q) < Math.abs(bd))) { cov = k; best = s; bd = q; } }
      if (!best) return null; if (c0) return [c0, cov * a];
      let l; if (look === 'flat') l = .66 + lift; else { const u = clamp(bd / hw, -1, 1) * .94, nz = Math.sqrt(1 - u * u), dot = (best.h ? u * LIGHT[1] : u * LIGHT[0]) + nz * LIGHT[2]; l = .3 + .62 * Math.max(0, dot) + lift; }
      l *= 1 + wear * ((fbm(x * .035, y * .035, seed, 3) - .5) * 1.7 + (noise(x * .7, y * .7, seed + 5) - .5) * .5); return [pal(clamp(l)), cov * a];
    }, bx0 - hw - 1, by0 - hw - 1, bx1 + hw + 1, by1 + hw + 1);
  }
  // 네모(모서리를 n만큼 따낸 것도) 안을 칠한다. f(u, v, x, y) → 색 또는 [색, 알파]
  fill(x0, y0, x1, y1, f, { n = 0, a = 1 } = {}) {
    const box = (x, y, ax, ay, bx, by) => clamp(Math.min(x - ax, bx - x) + .5) * clamp(Math.min(y - ay, by - y) + .5);
    return this.each((x, y) => { const cov = n ? Math.max(box(x, y, x0 + n, y0, x1 - n, y1), box(x, y, x0, y0 + n, x1, y1 - n)) : box(x, y, x0, y0, x1, y1); if (cov <= 0) return null; const r = f((x - x0) / (x1 - x0), (y - y0) / (y1 - y0), x, y); return Array.isArray(r[0]) ? [r[0], r[1] * cov * a] : [r, cov * a]; }, x0 - 1, y0 - 1, x1 + 1, y1 + 1);
  }
  // 마름모 금못
  stud(cx, cy, r, { pal = GOLD, rim = '#1a0e06' } = {}) { const R = hex(rim); return this.each((x, y) => { const d = Math.abs(x - cx) + Math.abs(y - cy), out = clamp((r + 2.2 - d) * .7 + .5), inn = clamp((r - d) * .7 + .5); if (out <= 0) return null; const nx = x < cx ? -1 : 1, ny = y < cy ? -1 : 1, l = clamp(.52 + (nx * LIGHT[0] + ny * LIGHT[1]) * .42 + .1 * (1 - d / r)); return [mix3(R, pal(l), inn), out]; }, cx - r - 4, cy - r - 4, cx + r + 4, cy + r + 4); }
  // 알파만 뽑아 흐리게(그림자와 빛무리). r은 번지는 반지름
  static blur(a, w, h, r) { for (let k = 0; k < 3; k++) { const q = Math.max(1, Math.round(r / 1.8)), o = new Float32Array(a.length); for (let y = 0; y < h; y++) { let s = 0; for (let x = -q; x <= q; x++) s += a[y * w + clamp(x, 0, w - 1)]; for (let x = 0; x < w; x++) { o[y * w + x] = s / (2 * q + 1); s += a[y * w + Math.min(w - 1, x + q + 1)] - a[y * w + Math.max(0, x - q)]; } } for (let x = 0; x < w; x++) { let s = 0; for (let y = -q; y <= q; y++) s += o[clamp(y, 0, h - 1) * w + x]; for (let y = 0; y < h; y++) { a[y * w + x] = s / (2 * q + 1); s += o[Math.min(h - 1, y + q + 1) * w + x] - o[Math.max(0, y - q) * w + x]; } } } return a; }
  bytes() { const o = Buffer.alloc(this.w * this.h * 4), d = this.d; for (let i = 0; i < d.length; i += 4) { const a = d[i + 3], k = a > 1e-4 ? 1 / a : 0, g = (hash(i, 7, 5) - .5) * .9; for (let c = 0; c < 3; c++) o[i + c] = clamp(d[i + c] * k * 255 + g, 0, 255); o[i + 3] = clamp(a * 255, 0, 255); } return o; }
  save(file, { q = 90, lossless = false, alpha = true } = {}) { return save(file, this.w, this.h, this.bytes(), { q, lossless, alpha }); }
}

const ff = (args, input) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { input, maxBuffer: 1 << 29 }); if (r.status) throw new Error(String(r.stderr) || 'ffmpeg'); return r.stdout; };
export const save = (file, w, h, rgba, { q = 90, lossless = false, alpha = true } = {}) => { ff(['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-i', '-', '-frames:v', '1', ...(/\.png$/.test(file) ? [] : ['-c:v', 'libwebp', '-pix_fmt', lossless ? 'bgra' : alpha ? 'yuva420p' : 'yuv420p', '-lossless', lossless ? '1' : '0', '-quality', String(q), '-compression_level', '6']), file], rgba); return file; };
// 그림 읽기 → 0~1 rgb
export const load = (file, w, h, vf = '') => { const b = ff(['-i', file, '-vf', `${vf ? vf + ',' : ''}scale=${w}:${h}:flags=area`, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']), o = new Float32Array(w * h * 3); for (let i = 0; i < o.length; i++) o[i] = b[i] / 255; return o; };
