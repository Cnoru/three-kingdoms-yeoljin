// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 소리 그림: 여러 소리를 한 장에 모아 스펙트로그램(로그 주파수), 평균 스펙트럼, 파형으로 그린다.
// 실행: node pic.mjs 출력.png 파일1 [파일2 ...]      옵션: --cols 3 --w 620 --h 330 --range 80 --from 초 --dur 초
//       node pic.mjs --ff 출력.png 파일              ffmpeg showspectrumpic(직선 주파수)으로 견줘 보기
// ffmpeg의 fscale=log 그림은 낮은 소리가 엉뚱한 높이에 그려져서 직접 그린다.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import zlib from 'node:zlib';
import * as D from './dsp.mjs';
const { SR } = D;

// 우리가 쓴 WAV(32비트 실수, 48kHz)는 ffmpeg 없이 바로 읽는다
function ours(file, ch) { if (!/\.wav$/i.test(file)) return null; const b = fs.readFileSync(file); if (b.length < 44 || b.readUInt16LE(20) !== 3 || b.readUInt32LE(24) !== SR || b.toString('latin1', 36, 40) !== 'data') return null; const k = b.readUInt16LE(22), n = Math.floor(b.readUInt32LE(40) / 4 / k), f = new Float32Array(b.buffer.slice(b.byteOffset + 44, b.byteOffset + 44 + n * k * 4)), o = Array.from({ length: k }, (_, c) => Float32Array.from({ length: n }, (_, i) => f[i * k + c])); return ch === 1 && k > 1 ? [o[0].map((v, i) => (v + o[1][i]) / 2)] : !ch || ch === k ? o : null; }
export function decode(file, ch = 0, from = 0, dur = 0) { const w = !from && !dur && ours(file, ch); if (w) return w; const a = ['-hide_banner', '-loglevel', 'error', ...(from ? ['-ss', String(from)] : []), ...(dur ? ['-t', String(dur)] : []), '-i', file, ...(ch ? ['-ac', String(ch)] : []), '-ar', String(SR), '-f', 'f32le', '-']; const b = execFileSync('ffmpeg', a, { maxBuffer: 1 << 30 }); const n = ch || +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=channels', '-of', 'csv=p=0', file]).toString().trim(), f = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), o = []; for (let c = 0; c < n; c++) { const x = new Float32Array(f.length / n); for (let i = 0; i < x.length; i++) x[i] = f[i * n + c]; o.push(x); } return o; }

const G = Object.fromEntries('0:75557 1:26227 2:71747 3:71717 4:55711 5:74717 6:74757 7:71111 8:75757 9:75717 a:25755 b:65656 c:34443 d:65556 e:74647 f:74644 g:34553 h:55755 i:72227 j:11152 k:55655 l:44447 m:57755 n:65555 o:25552 p:65644 q:25563 r:65655 s:34216 t:72222 u:55557 v:55552 w:55775 x:55255 y:55222 z:71247 -:00700 .:00002 _:00007 /:11244 +:02720 %:51245'.split(' ').map(s => [s[0], [...s.slice(2)].map(Number)]));
class Img {
  constructor(w, h) { this.w = w; this.h = h; this.d = Buffer.alloc(w * h * 3); }
  px(x, y, r, g, b, a = 1) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = (y * this.w + x) * 3, d = this.d; d[i] = d[i] * (1 - a) + r * a; d[i + 1] = d[i + 1] * (1 - a) + g * a; d[i + 2] = d[i + 2] * (1 - a) + b * a; }
  rect(x, y, w, h, r, g, b, a = 1) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, r, g, b, a); }
  text(x, y, s, c = [255, 255, 255], k = 2) { for (const ch of String(s).toLowerCase()) { const g = G[ch]; if (g) for (let r = 0; r < 5; r++) for (let q = 0; q < 3; q++) if (g[r] >> (2 - q) & 1) this.rect(x + q * k, y + r * k, k, k, ...c); x += 4 * k; } }
  save(f) { const raw = Buffer.alloc((this.w * 3 + 1) * this.h); for (let y = 0; y < this.h; y++) this.d.copy(raw, y * (this.w * 3 + 1) + 1, y * this.w * 3, (y + 1) * this.w * 3); const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ c >>> 1 : c >>> 1; return c >>> 0; }), crc = b => { let c = ~0 >>> 0; for (const v of b) c = crcT[(c ^ v) & 255] ^ c >>> 8; return ~c >>> 0; }; const ck = (t, b) => { const o = Buffer.alloc(12 + b.length); o.writeUInt32BE(b.length, 0); o.write(t, 4, 'latin1'); b.copy(o, 8); o.writeUInt32BE(crc(o.subarray(4, 8 + b.length)), 8 + b.length); return o; }; const h = Buffer.alloc(13); h.writeUInt32BE(this.w, 0); h.writeUInt32BE(this.h, 4); h[8] = 8; h[9] = 2; fs.writeFileSync(f, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ck('IHDR', h), ck('IDAT', zlib.deflateSync(raw, { level: 6 })), ck('IEND', Buffer.alloc(0))])); }
}
const CM = [[0, 0, 4], [28, 16, 68], [79, 18, 123], [129, 37, 129], [181, 54, 122], [229, 80, 100], [251, 135, 97], [254, 194, 135], [252, 253, 191]], cmap = v => { v = D.clamp(v, 0, 1) * 8; const i = Math.min(7, v | 0), f = v - i; return [0, 1, 2].map(k => CM[i][k] + (CM[i + 1][k] - CM[i][k]) * f); };
const F0 = 32, F1 = 18000;
// 시간마다 크기 다른 FFT 셋을 이어 붙여 낮은 소리는 높이를, 높은 소리는 시각을 또렷하게 그린다.
export function spectro(x, cols, rows) {
  const sizes = [8192, 2048, 512], split = [420, 3200], wins = sizes.map(N => { const w = new Float64Array(N); let s = 0; for (let i = 0; i < N; i++) { w[i] = .5 - .5 * Math.cos(D.TAU * i / N); s += w[i]; } return [w, 2 / s]; }), fr = r => F1 * Math.pow(F0 / F1, r / rows), out = new Float32Array(cols * rows), avg = new Float64Array(rows);
  for (let c = 0; c < cols; c++) { const mid = Math.floor((c + .5) / cols * x.length); const sp = sizes.map((N, k) => { const re = new Float64Array(N), im = new Float64Array(N), [w, g] = wins[k]; for (let i = 0; i < N; i++) re[i] = (x[mid - N / 2 + i] || 0) * w[i]; D.fft(re, im); const m = new Float64Array(N / 2); for (let i = 0; i < N / 2; i++) m[i] = Math.hypot(re[i], im[i]) * g; return m; });
    for (let r = 0; r < rows; r++) { const hi = fr(r), lo = fr(r + 1), k = hi < split[0] ? 0 : hi < split[1] ? 1 : 2, N = sizes[k], a = lo * N / SR, b = hi * N / SR; let v = 0; if (b - a < 1) { const p = (a + b) / 2, i = Math.floor(p), f = p - i; v = sp[k][i] * (1 - f) + (sp[k][i + 1] || 0) * f; } else for (let i = Math.floor(a); i <= Math.min(N / 2 - 1, b); i++) v = Math.max(v, sp[k][i]); out[r * cols + c] = v; avg[r] += v * v; } }
  return { out, avg: avg.map(v => Math.sqrt(v / cols)), y: f => Math.log(F1 / f) / Math.log(F1 / F0) * rows };
}
export function panel(img, X, Y, W, H, x, name, range = 80) {
  const wv = Math.round(H * .2), side = 90, cw = W - side - 34, ch = H - wv - 16, x0 = X + 30, y0 = Y + 14, s = spectro(x, cw, ch); let mx = 0; for (const v of s.out) if (v > mx) mx = v; const top = D.toDb(mx);
  for (let r = 0; r < ch; r++) for (let c = 0; c < cw; c++) img.px(x0 + c, y0 + r, ...cmap(1 + (D.toDb(s.out[r * cw + c]) - top) / range));
  let am = 0; for (const v of s.avg) am = Math.max(am, v); const at = D.toDb(am); img.rect(x0 + cw + 2, y0, side - 4, ch, 18, 22, 30); for (let r = 0; r < ch; r++) { const v = D.clamp(1 + (D.toDb(s.avg[r]) - at) / 60, 0, 1), w = Math.round(v * (side - 6)); img.rect(x0 + cw + 2, y0 + r, w, 1, 90, 200, 160); }
  for (const d of [12, 24, 36, 48]) img.rect(x0 + cw + 2 + Math.round((1 - d / 60) * (side - 6)), y0, 1, ch, 255, 255, 255, .18);
  for (const f of [50, 100, 200, 500, 1000, 2000, 5000, 10000]) { const y = y0 + Math.round(s.y(f)); img.rect(x0, y, cw + side - 2, 1, 255, 255, 255, f === 2000 || f === 5000 ? .3 : .15); img.text(X + 1, y - 5, f >= 1000 ? f / 1000 + 'k' : f, [170, 190, 210], 2); }
  const wy = y0 + ch + 2, hh = wv / 2 - 1, pk = D.peak(x); for (let c = 0; c < cw; c++) { const a = Math.floor(c / cw * x.length), b = Math.max(a + 1, Math.floor((c + 1) / cw * x.length)); let lo = 0, hi = 0, e = 0; for (let i = a; i < b; i++) { if (x[i] < lo) lo = x[i]; if (x[i] > hi) hi = x[i]; e += x[i] * x[i]; } const m = wy + hh, q = Math.sqrt(e / (b - a)); img.rect(x0 + c, Math.round(m - hi / pk * hh), 1, Math.max(1, Math.round((hi - lo) / pk * hh)), 70, 150, 220); img.rect(x0 + c, Math.round(m - q / pk * hh), 1, Math.max(1, Math.round(2 * q / pk * hh)), 170, 220, 255); }
  const dur = x.length / SR, step = [.05, .1, .2, .5, 1, 2, 5, 10, 20].find(q => dur / q < 9) || 30; for (let t = step; t < dur; t += step) { const c = Math.round(t / dur * cw); img.rect(x0 + c, y0, 1, ch + wv, 255, 255, 255, .1); img.text(x0 + c + 2, wy + wv - 11, +t.toFixed(2), [130, 150, 170], 2); }
  img.text(X + 2, Y + 2, name, [255, 235, 160], 2); img.text(X + W - 190, Y + 2, `${dur.toFixed(2)}s pk ${D.toDb(pk).toFixed(1)}`, [200, 220, 200], 2);
}
// 여러 파일을 ffmpeg 한 번으로 푼다(한 소리로 섞어서)
export function decodeMany(files) { const out = files.map(f => ours(f, 1)?.[0]), todo = files.map((f, i) => i).filter(i => !out[i]); for (let a = 0; a < todo.length; a += 40) { const p = todo.slice(a, a + 40), tmp = p.map(i => path.join(os.tmpdir(), `pic-${process.pid}-${i}.f32`)); execFileSync('ffmpeg', ['-v', 'error', '-y', ...p.flatMap(i => ['-i', files[i]]), ...p.flatMap((i, k) => ['-map', k + ':a:0', '-ac', '1', '-ar', String(SR), '-f', 'f32le', tmp[k]])]); p.forEach((i, k) => { const b = fs.readFileSync(tmp[k]); out[i] = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); fs.unlinkSync(tmp[k]); }); } return out; }
export function sheet(out, items, { cols = 3, w = 620, h = 330, range = 80 } = {}) { const c = Math.min(cols, items.length), im = new Img(w * c, h * Math.ceil(items.length / c)); items.forEach(([name, x], i) => panel(im, (i % c) * w, Math.floor(i / c) * h, w, h, x, name, range)); im.save(out); }

if (process.argv[1]?.endsWith('pic.mjs')) {
  const a = process.argv.slice(2), o = {}, f = []; for (let i = 0; i < a.length; i++) { if (a[i] === '--ff') o.ff = 1; else if (a[i].startsWith('--')) o[a[i].slice(2)] = +a[++i]; else f.push(a[i]); }
  if (o.ff) execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', f[1], '-lavfi', 'showspectrumpic=s=1400x700:legend=1:color=magma:scale=log:drange=90', '-frames:v', '1', f[0]], { stdio: 'inherit' });
  else { const xs = o.from || o.dur ? f.slice(1).map(p => decode(p, 1, o.from, o.dur)[0]) : decodeMany(f.slice(1)); sheet(f[0], f.slice(1).map((p, i) => [path.basename(p).replace(/\.\w+$/, ''), xs[i]]), { cols: o.cols || 3, w: o.w || 620, h: o.h || 330, range: o.range || 80 }); }
}
