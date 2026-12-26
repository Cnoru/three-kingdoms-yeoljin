// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 그린 그림을 게임 파일로 바꾸는 도구들이 함께 쓰는 부품. node와 ffmpeg만 쓴다.
//   read(파일) → { w, h, d(RGBA 바이트) }      write(파일, 그림, { q, lossless })      crop(그림, x, y, w, h)  resize(그림, w, h)  pad(그림, x, y, w, h)
//   key(그림, 'magenta'|'green'|'auto') 바탕색을 투명하게(가장자리는 반투명, 물든 색은 뺀다)      blobs(그림, 최소 크기) 떨어진 덩어리들
import { spawnSync, spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const make = (w, h) => ({ w, h, d: Buffer.alloc(w * h * 4) });
function run(bin, args, input) { const r = spawnSync(bin, args, { input, maxBuffer: 1 << 30 }); if (r.error || r.status) throw new Error(bin + ' 실패: ' + (r.error?.message || r.stderr.toString().trim().split('\n').slice(-2).join(' '))); return r.stdout; }
export function read(f) {
  if (!fs.existsSync(f)) throw new Error('그림이 없어요: ' + f); const [w, h] = run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f]).toString().trim().split(/[,\s]/).map(Number);
  const d = run('ffmpeg', ['-v', 'error', '-i', f, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-']); if (d.length !== w * h * 4) throw new Error('크기가 안 맞아요: ' + f); return { w, h, d };
}
function how(f, p, { q = 88, lossless = false, alpha = true } = {}) {
  fs.mkdirSync(path.dirname(f), { recursive: true }); const ext = path.extname(f).toLowerCase(), t = f.replace(/(\.\w+)$/, '.tmp$1');
  const out = ext === '.webp' ? ['-c:v', 'libwebp', ...(lossless ? ['-lossless', '1'] : ['-quality', String(q)]), '-compression_level', '6', '-pix_fmt', lossless ? 'bgra' : alpha ? 'yuva420p' : 'yuv420p'] : ext === '.png' ? ['-pix_fmt', alpha ? 'rgba' : 'rgb24'] : ['-q:v', '3'];
  return [t, ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${p.w}x${p.h}`, '-i', '-', ...out, t]];
}
export function write(f, p, o) { const [t, a] = how(f, p, o); run('ffmpeg', a, p.d); fs.renameSync(t, f); return fs.statSync(f).size; }
// 여러 장을 한꺼번에 저장한다: [[파일, 그림, 옵션], ...] → 바이트 수들
export async function writeAll(L, n = 8) { const R = []; let k = 0; await Promise.all(Array.from({ length: Math.min(n, L.length) }, async () => { while (k < L.length) { const i = k++, [f, p, o] = L[i], [t, a] = how(f, p, o); await new Promise((ok, no) => { const c = spawn('ffmpeg', a, { stdio: ['pipe', 'ignore', 'pipe'], windowsHide: true }); let e = ''; c.stderr.on('data', d => e += d); c.on('error', no); c.on('close', s => s ? no(new Error('저장 실패: ' + f + ' ' + e.trim())) : ok()); c.stdin.on('error', () => {}); c.stdin.end(p.d); }); fs.renameSync(t, f); R[i] = fs.statSync(f).size; } })); return R; }
export function crop(p, x, y, w, h) { x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h); const o = make(w, h), a = Math.max(0, x), b = Math.min(p.w, x + w); for (let j = Math.max(0, -y); j < h && y + j < p.h; j++) if (b > a) p.d.copy(o.d, (j * w + a - x) * 4, ((y + j) * p.w + a) * 4, ((y + j) * p.w + b) * 4); return o; }
export const pad = (p, x, y, w, h) => crop(p, -x, -y, w, h);
// 크기 바꾸기: 투명한 곳의 색이 섞이지 않게 알파를 곱해서 란초스로 줄이거나 키운다
export function resize(p, W, H) {
  W = Math.max(1, Math.round(W)); H = Math.max(1, Math.round(H)); if (W === p.w && H === p.h) return p; const { w, h, d } = p, f = new Float32Array(w * h * 4); for (let i = 0; i < w * h * 4; i += 4) { const a = d[i + 3] / 255; f[i] = d[i] * a; f[i + 1] = d[i + 1] * a; f[i + 2] = d[i + 2] * a; f[i + 3] = d[i + 3]; }
  const sinc = x => (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)), table = (n, N) => { const s = Math.max(1, n / N), R = 3 * s, T = []; for (let i = 0; i < N; i++) { const c = (i + .5) * n / N - .5, a = Math.max(0, Math.ceil(c - R)), b = Math.min(n - 1, Math.floor(c + R)), k = []; let sum = 0; for (let j = a; j <= b; j++) { const x = (j - c) / s, v = Math.abs(x) < 3 ? sinc(x) * sinc(x / 3) : 0; k.push(v); sum += v; } T.push([a, k.map(v => v / sum)]); } return T; };
  const m = new Float32Array(W * h * 4), X = table(w, W), Y = table(h, H), o = make(W, H);
  for (let y = 0; y < h; y++) for (let x = 0; x < W; x++) { const [a, k] = X[x], q = (y * W + x) * 4; let r = 0, g = 0, b = 0, l = 0; for (let j = 0, i = (y * w + a) * 4; j < k.length; j++, i += 4) { const v = k[j]; r += f[i] * v; g += f[i + 1] * v; b += f[i + 2] * v; l += f[i + 3] * v; } m[q] = r; m[q + 1] = g; m[q + 2] = b; m[q + 3] = l; }
  for (let y = 0; y < H; y++) { const [a, k] = Y[y]; for (let x = 0; x < W; x++) { let r = 0, g = 0, b = 0, l = 0; for (let j = 0, i = (a * W + x) * 4; j < k.length; j++, i += W * 4) { const v = k[j]; r += m[i] * v; g += m[i + 1] * v; b += m[i + 2] * v; l += m[i + 3] * v; } const q = (y * W + x) * 4, A = clamp(l, 0, 255), z = A > .5 ? 255 / A : 0; o.d[q] = clamp(r * z, 0, 255) + .5; o.d[q + 1] = clamp(g * z, 0, 255) + .5; o.d[q + 2] = clamp(b * z, 0, 255) + .5; o.d[q + 3] = A + .5; } } return o;
}
// 줄인 그림을 살짝 또렷하게(투명도는 그대로)
export function sharpen(p, k = .35) { const { w, h, d } = p, o = make(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; o.d[i + 3] = d[i + 3]; for (let c = 0; c < 3; c++) { let s = 0, n = 0; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = (Y * w + X) * 4; if (d[j + 3] < 128) continue; s += d[j + c]; n++; } o.d[i + c] = n ? clamp(d[i + c] + (d[i + c] - s / n) * k, 0, 255) : d[i + c]; } } return o; }

// ── 바탕색 지우기. 자홍: min(r,b)-g, 초록: g-max(r,b). 바탕에 붙은 좁은 띠에서만 반투명을 만들고, 물든 색은 그 색의 몫을 빼서 없앤다
const HOW = { magenta: d => i => Math.min(d[i], d[i + 2]) - d[i + 1], green: d => i => d[i + 1] - Math.max(d[i], d[i + 2]) };
export function backOf(p) { const n = { magenta: 0, green: 0 }; for (const k of Object.keys(HOW)) { const f = HOW[k](p.d); for (let x = 0; x < p.w; x += 3) for (const y of [1, p.h - 2]) if (f((y * p.w + x) * 4) > 90) n[k]++; for (let y = 0; y < p.h; y += 3) for (const x of [1, p.w - 2]) if (f((y * p.w + x) * 4) > 90) n[k]++; } return n.magenta >= n.green ? (n.magenta ? 'magenta' : null) : 'green'; }
// 그림이 처음부터 투명한 바탕으로 왔는지. 그러면 바탕색을 찾지 않고 그 투명도를 그대로 쓴다
export function clearEdge(p) { let n = 0, t = 0; const at = i => { t++; if (p.d[i * 4 + 3] < 12) n++; }; for (let x = 0; x < p.w; x += 3) for (const y of [1, p.h - 2]) at(y * p.w + x); for (let y = 0; y < p.h; y += 3) for (const x of [1, p.w - 2]) at(y * p.w + x); return n > t * .4; }
// 불투명해야 하는 그림에 투명한 곳이 있으면 어두운 밤색 위에 얹는다. 돌려주는 값은 투명했던 몫
export function flat(p, bg = [38, 26, 18]) { let n = 0; const d = p.d; for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; if (a >= .996) continue; if (a < .8) n++; for (let c = 0; c < 3; c++) d[i + c] = d[i + c] * a + bg[c] * (1 - a); d[i + 3] = 255; } return n / (p.w * p.h); }
export function key(p, how = 'auto') {
  const { w, h, d } = p, N = w * h; if (clearEdge(p)) { const o = make(w, h); let n = 0; o.d.set(d); for (let i = 3; i < o.d.length; i += 4) { const a = d[i]; o.d[i] = a > 240 ? 255 : a < 14 ? 0 : a; if (a < 14) n++; } return { ...bleed(clean(o), 3), how: 'alpha', share: n / N, back: [0, 0, 0] }; }
  if (how === 'auto') how = backOf(p); if (!how) return { ...p, how: null, share: 0 };
  const f = HOW[how](d), v = new Float32Array(N); for (let i = 0; i < N; i++) v[i] = f(i * 4);
  // 이 그림의 진짜 바탕색(그림마다 조금씩 다르다)
  const S = [[], [], []]; for (let i = 0; i < N; i += 7) if (v[i] > 150) for (let c = 0; c < 3; c++) S[c].push(d[i * 4 + c]); const B = S[0].length > 50 ? S.map(a => a.sort((x, y) => x - y)[a.length >> 1]) : how === 'magenta' ? [255, 0, 255] : [0, 255, 0], top = how === 'magenta' ? Math.min(B[0], B[2]) - B[1] : B[1] - Math.max(B[0], B[2]);
  // 바탕: 거의 순수한 바탕색이 넓게 모인 곳(둘러싸인 구멍도). 가까운 띠 안에서만 섞인 색으로 본다
  const bg = new Uint8Array(N); let share = 0; for (let i = 0; i < N; i++) if (v[i] > top * .72) { bg[i] = 1; share++; }
  const R = Math.max(3, Math.round(Math.min(w, h) / 300)), dist = new Uint8Array(N).fill(255); let F = []; for (let i = 0; i < N; i++) if (bg[i]) { dist[i] = 0; F.push(i); }
  for (let r = 1; r <= R + 2 && F.length; r++) { const G = []; for (const i of F) { const x = i % w, y = (i / w) | 0; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y ? i - w : -1, y < h - 1 ? i + w : -1]) if (j >= 0 && dist[j] === 255) { dist[j] = r; G.push(j); } } F = G; }
  const o = make(w, h), D = o.d; for (let i = 0; i < N; i++) {
    const q = i * 4; let r = d[q], g = d[q + 1], b = d[q + 2], a = 1; if (bg[i]) { const t = clamp(v[i] / top); a = t > .9 ? 0 : clamp((1 - t) * 1.0); } else if (dist[i] <= R) { const lim = top * (dist[i] <= 2 ? .06 : .16); if (v[i] > lim) a = clamp(1 - (v[i] - lim * .5) / top); } else if (v[i] > top * .26) a = clamp(1 - (v[i] - top * .06) / top);   // 잎 사이의 아주 작은 구멍도 비친다
    a = a < .06 ? 0 : a > .96 ? 1 : a; if (a > 0 && a < 1) { r = clamp((r - B[0] * (1 - a)) / a, 0, 255); g = clamp((g - B[1] * (1 - a)) / a, 0, 255); b = clamp((b - B[2] * (1 - a)) / a, 0, 255); }
    if (a > 0) { const lim = dist[i] <= R + 2 || a < 1 ? 5 : 16; if (how === 'magenta') { const e = Math.min(r, b) - g; if (e > lim) { const k = e - lim; r -= k; b -= k; } } else if (dist[i] <= R + 2) { const e = g - Math.max(r, b); if (e > 4) g -= e - 4; } }   // 남은 물든 색을 뺀다(연분홍 꽃은 16까지 남는다)
    D[q] = r; D[q + 1] = g; D[q + 2] = b; D[q + 3] = a * 255 + .5;
  }
  return { ...bleed(clean(o), 3), how, share: share / N, back: B };
}
// 반투명한 가장자리의 색을 안쪽의 불투명한 색으로 바꿔 간다(바탕색이 조금 섞여 탁해진 색을 버린다)
function clean(p, n = 4) {
  const { w, h, d } = p, N = w * h, on = new Uint8Array(N), C = new Float32Array(N * 3); let F = []; for (let i = 0; i < N; i++) if (d[i * 4 + 3] >= 236) { on[i] = 1; for (let c = 0; c < 3; c++) C[i * 3 + c] = d[i * 4 + c]; } else if (d[i * 4 + 3] > 0) F.push(i);
  for (let r = 0; r < n && F.length; r++) { const G = [], put = []; for (const i of F) { const x = i % w, y = (i / w) | 0; let k = 0, a = 0, b = 0, c = 0; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y ? i - w : -1, y < h - 1 ? i + w : -1]) if (j >= 0 && on[j]) { a += C[j * 3]; b += C[j * 3 + 1]; c += C[j * 3 + 2]; k++; } if (k) put.push(i, a / k, b / k, c / k); else G.push(i); } for (let q = 0; q < put.length; q += 4) { const i = put[q]; on[i] = 1; C[i * 3] = put[q + 1]; C[i * 3 + 1] = put[q + 2]; C[i * 3 + 2] = put[q + 3]; } F = G; }
  for (let i = 0; i < N; i++) { const a = d[i * 4 + 3]; if (!on[i] || a >= 236 || !a) continue; const t = Math.pow(a / 255, 1.6) * .8; for (let c = 0; c < 3; c++) d[i * 4 + c] = C[i * 3 + c] * (1 - t) + d[i * 4 + c] * t; } return p;
}
// 투명한 곳에 이웃한 색을 번져 둔다. 작게 그릴 때 가장자리가 뜨지 않게
export function bleed(p, n = 3) { const { w, h, d } = p; let F = []; const on = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > 8) on[i] = 1; for (let i = 0; i < w * h; i++) if (!on[i]) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 0; } for (let r = 0; r < n; r++) { F = []; for (let i = 0; i < w * h; i++) { if (on[i]) continue; const x = i % w, y = (i / w) | 0; let k = 0, R = 0, G = 0, B = 0; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y ? i - w : -1, y < h - 1 ? i + w : -1]) if (j >= 0 && on[j]) { R += d[j * 4]; G += d[j * 4 + 1]; B += d[j * 4 + 2]; k++; } if (k) F.push(i, R / k, G / k, B / k); } for (let i = 0; i < F.length; i += 4) { const q = F[i] * 4; d[q] = F[i + 1]; d[q + 1] = F[i + 2]; d[q + 2] = F[i + 3]; on[F[i]] = 1; } } return p; }

// ── 떨어진 덩어리들: { id 번호판, list [{ n 화소 수, x0 y0 x1 y1, cx cy 무게 가운데 }] }
export function blobs(p, min = 12, cut = 60) {
  const { w, h, d } = p, id = new Int32Array(w * h), list = [null], S = new Int32Array(w * h); for (let s = 0; s < w * h; s++) {
    if (id[s] || d[s * 4 + 3] < cut) continue; const k = list.length, b = { k, n: 0, x0: w, y0: h, x1: 0, y1: 0, cx: 0, cy: 0 }; let t = 0; S[t++] = s; id[s] = k;
    while (t) { const i = S[--t], x = i % w, y = (i / w) | 0; b.n++; b.cx += x; b.cy += y; if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y; for (let Y = Math.max(0, y - 1); Y <= Math.min(h - 1, y + 1); Y++) for (let X = Math.max(0, x - 1); X <= Math.min(w - 1, x + 1); X++) { const j = Y * w + X; if (!id[j] && d[j * 4 + 3] >= cut) { id[j] = k; S[t++] = j; } } }
    b.cx /= b.n; b.cy /= b.n; list.push(b);
  } return { id, list: list.filter(b => b && b.n >= min) };
}
// 판을 칸으로 나눈다. 덩어리마다 가장 많이 걸친 칸에 주고, 큰 덩어리가 칸을 조금 넘어도 자르지 않는다. 두 칸의 그림이 맞닿아 한 덩어리가 되었으면 칸 경계에서 가른다. 칸줄처럼 길고 가는 것은 버린다
export function cells(p, cols, rows, { min = 30, dust = .004 } = {}) {
  const { id, list } = blobs(p, min), cw = p.w / cols, ch = p.h / rows, big = Math.max(...list.map(b => b.n), 1), out = Array.from({ length: cols * rows }, () => []), warn = [], at = (x, y) => Math.min(rows - 1, (y / ch) | 0) * cols + Math.min(cols - 1, (x / cw) | 0), torn = new Set();
  const share = new Map(); for (let y = 0; y < p.h; y++) { const r = Math.min(rows - 1, (y / ch) | 0); for (let x = 0; x < p.w; x++) { const k = id[y * p.w + x]; if (!k) continue; let a = share.get(k); if (!a) share.set(k, a = new Float64Array(cols * rows)); a[r * cols + Math.min(cols - 1, (x / cw) | 0)]++; } }
  for (const b of list) {
    const a = share.get(b.k), W = b.x1 - b.x0 + 1, H = b.y1 - b.y0 + 1; if ((W > p.w * .7 || H > p.h * .7) && b.n < W * H * .05) { warn.push('칸줄처럼 길고 가는 것을 버렸어요'); continue; }
    let c = 0; for (let i = 1; i < a.length; i++) if (a[i] > a[c]) c = i; const part = [...a.keys()].filter(i => a[i] > b.n * .16 && a[i] > big * .12);
    if (part.length > 1 && (W > cw * 1.12 || H > ch * 1.12)) { torn.add(b.k); warn.push(`칸 ${part.map(i => i + 1).join(', ')}의 그림이 맞닿아 경계에서 갈랐어요`); const B = new Map(part.map(i => [i, { k: b.k, n: 0, x0: p.w, y0: p.h, x1: 0, y1: 0 }])); for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) if (id[y * p.w + x] === b.k) { const q = B.get(at(x, y)); if (!q) continue; q.n++; if (x < q.x0) q.x0 = x; if (x > q.x1) q.x1 = x; if (y < q.y0) q.y0 = y; if (y > q.y1) q.y1 = y; } for (const [i, q] of B) out[i].push(q); continue; }
    if (a[c] / b.n < .75 && b.n > big * .05) warn.push(`칸 ${c + 1}의 그림이 옆 칸으로 ${Math.round((1 - a[c] / b.n) * 100)}% 넘어가요`); out[c].push(b);
  }
  return { warn, cells: out.map((L, c) => {
    if (!L.length) { warn.push(`칸 ${c + 1}이 비었어요`); return null; } const m = Math.max(...L.map(b => b.n)), K = L.filter(b => b.n >= m * dust), S = new Set(K.map(b => b.k)), x0 = Math.min(...K.map(b => b.x0)), y0 = Math.min(...K.map(b => b.y0)), x1 = Math.max(...K.map(b => b.x1)), y1 = Math.max(...K.map(b => b.y1)), g = 2;
    const X = Math.max(0, x0 - g), Y = Math.max(0, y0 - g), W = Math.min(p.w, x1 + g + 1) - X, H = Math.min(p.h, y1 + g + 1) - Y, o = make(W, H); if (x0 <= 1 || y0 <= 1 || x1 >= p.w - 2 || y1 >= p.h - 2) warn.push(`칸 ${c + 1}의 그림이 판 끝에 닿았어요(잘렸을 수 있음)`);
    // 이 칸의 덩어리와 그 둘레의 반투명한 가장자리만 옮긴다
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (Y + y) * p.w + X + x; let k = id[i]; if (!k && p.d[i * 4 + 3]) for (let v = -2; v <= 2 && !k; v++) for (let u = -2; u <= 2 && !k; u++) { const a = X + x + u, b = Y + y + v; if (a >= 0 && b >= 0 && a < p.w && b < p.h) k = id[b * p.w + a]; } if (k && S.has(k) && (!torn.has(k) || at(X + x, Y + y) === c)) p.d.copy(o.d, (y * W + x) * 4, i * 4, i * 4 + 4); }
    return { ...bleed(o, 3), x: X, y: Y, cell: c };
  }) };
}
// 남은 바탕색 물이 있는지 잰다(0이어야 한다): 보이는 화소 가운데 자홍이나 초록 기운이 센 것의 수
export function stain(p, how) { let n = 0; if (!HOW[how]) return 0; const f = HOW[how](p.d); for (let i = 0; i < p.w * p.h; i++) { const q = i * 4; if (p.d[q + 3] > 40 && f(q) > 70) n++; } return n; }
// 여러 그림을 한 장에 늘어놓는다(확인용). bg [r,g,b]
export function board(list, cols, cw, ch, bg = [23, 16, 12], gap = 8) { const rows = Math.ceil(list.length / cols), o = make(cols * (cw + gap) + gap, rows * (ch + gap) + gap); for (let i = 0; i < o.w * o.h; i++) { o.d[i * 4] = bg[0]; o.d[i * 4 + 1] = bg[1]; o.d[i * 4 + 2] = bg[2]; o.d[i * 4 + 3] = 255; } list.forEach((p, i) => { if (!p) return; const s = Math.min(cw / p.w, ch / p.h, 1), q = s < 1 ? resize(p, p.w * s, p.h * s) : p; over(o, q, gap + i % cols * (cw + gap) + Math.round((cw - q.w) / 2), gap + ((i / cols) | 0) * (ch + gap) + ch - q.h); }); return o; }
export function over(o, p, X, Y) { for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const u = X + x, v = Y + y; if (u < 0 || v < 0 || u >= o.w || v >= o.h) continue; const i = (y * p.w + x) * 4, j = (v * o.w + u) * 4, a = p.d[i + 3] / 255; for (let c = 0; c < 3; c++) o.d[j + c] = o.d[j + c] * (1 - a) + p.d[i + c] * a; o.d[j + 3] = Math.max(o.d[j + 3], p.d[i + 3]); } return o; }
// 명령줄: 이름 붙은 값과 나머지
export function argv(flags = []) { const o = { _: [] }, a = process.argv.slice(2); for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) { const k = a[i].slice(2); o[k] = flags.includes(k) ? true : a[++i]; } else o._.push(a[i]); return o; }
