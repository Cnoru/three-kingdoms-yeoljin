// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 녹음에서 온 소리. 원본에서 토막을 잘라 높이, 대역, 바탕 잡음을 고쳐 돌려준다. 원본 목록(SRC)과 자르는 값(CUT)은 rawlist.mjs에 있다.
// 푼 것을 다시 쓰려면 AUDIO_CACHE에 빈 폴더를 적는다(여러 번 만들 때 빠르다).
// 원본은 게임에 넣지 않는다. AUDIO_RAW에 적은 폴더(처음 값은 게임 폴더에서 두 칸 위의 snd/raw)에서 찾는다. 없으면 docs/credits.md에 적힌 주소에서 다시 받아 같은 자리에 둔다.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import * as D from './dsp.mjs'; import { decode } from './pic.mjs'; import { SRC, CUT } from './rawlist.mjs';
const { SR, sec, db } = D, ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const RAW = process.env.AUDIO_RAW || path.resolve(ROOT, '../../snd/raw');

const whole = new Map(), clean = new Map(), seen = new Set();
// 소리 하나를 만드는 동안 쓴 원본을 모은다(출처 목록에 쓴다)
export const begin = () => seen.clear(), used = () => [...seen];
export function raw(id, ch = 1) {
  const s = SRC[id]; if (!s) throw new Error('모르는 녹음: ' + id); seen.add(id); const k = id + ch; if (whole.has(k)) return whole.get(k); const f = path.join(RAW, s.file);
  if (!fs.existsSync(f)) throw new Error(`녹음 원본이 없어요: ${f}\n${s.at} 에서 다시 받아 그 자리에 두세요(${s.title}, ${s.by}). 다른 폴더에 있으면 AUDIO_RAW에 적어 주세요.`); const c = process.env.AUDIO_CACHE && path.join(process.env.AUDIO_CACHE, k.replace(/[^\w-]/g, '_') + '.f32'); let x; if (c && fs.existsSync(c)) { const b = fs.readFileSync(c), n = b.length / 4 / ch, all = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); x = Array.from({ length: ch }, (_, i) => all.slice(i * n, i * n + n)); } else { x = decode(f, ch); if (c) fs.writeFileSync(c, Buffer.concat(x.map(y => Buffer.from(y.buffer, y.byteOffset, y.byteLength)))); } whole.set(k, x); return x;
}
// 높이 바꾸기: rate가 1보다 크면 높고 짧아진다
export function pitch(x, rate) {
  if (Math.abs(rate - 1) < 1e-4) return x; const n = Math.floor(x.length / rate), o = new Float32Array(n), c = Math.min(1, 1 / rate) * .97, H = Math.ceil(14 / c);
  for (let i = 0; i < n; i++) { const p = i * rate, k0 = Math.floor(p); let s = 0; for (let k = Math.max(0, k0 - H + 1); k <= Math.min(x.length - 1, k0 + H); k++) { const t = p - k; if (Math.abs(t) >= H) continue; s += x[k] * (Math.abs(t) < 1e-9 ? c : Math.sin(Math.PI * c * t) / (Math.PI * t)) * (.5 + .5 * Math.cos(Math.PI * t / H)); } o[i] = s; } return o;
}
// 바탕 잡음 줄이기: 높이마다 조용할 때의 세기를 재고, 그보다 조금 큰 것까지 dB만큼 줄인다
export function quiet(x, dB = 18, { over = 2.4, q = .2, N = 1024 } = {}) {
  const H = N / 4, win = Float64Array.from({ length: N }, (_, i) => Math.sin(Math.PI * (i + .5) / N)), F = Math.ceil(x.length / H) + 4, B = N / 2 + 1, re = new Float64Array(N), im = new Float64Array(N), mags = Array.from({ length: F }, () => new Float32Array(B)), at = f => (f - 3) * H, load = f => { for (let i = 0; i < N; i++) { re[i] = (x[at(f) + i] || 0) * win[i]; im[i] = 0; } D.fft(re, im); };
  for (let f = 0; f < F; f++) { load(f); for (let b = 0; b < B; b++) mags[f][b] = Math.hypot(re[b], im[b]); } const live = mags.filter(m => m.some(v => v > 1e-7)), nz = new Float32Array(B); for (let b = 0; b < B; b++) { const l = live.map(m => m[b]).sort((a, c) => a - c); nz[b] = (l[Math.floor(l.length * q)] || 0) * over; } const nb = nz.map((_, b) => { let s = 0, n = 0; for (let j = Math.max(0, b - 2); j <= Math.min(B - 1, b + 2); j++) { s += nz[j]; n++; } return s / n; });
  const lo = db(-dB), g = new Float32Array(B).fill(lo), out = new Float32Array(x.length); for (let f = 0; f < F; f++) { load(f); for (let b = 0; b < B; b++) { const m = mags[f][b], ahead = Math.max(m, mags[Math.min(F - 1, f + 1)][b]), w = Math.sqrt(Math.max(lo * lo, 1 - (nb[b] / Math.max(ahead, 1e-9)) ** 2)); g[b] = w > g[b] ? w : g[b] + (w - g[b]) * .35; } for (let b = 0; b < B; b++) { const k = (g[Math.max(0, b - 1)] + 2 * g[b] + g[Math.min(B - 1, b + 1)]) / 4; re[b] *= k; im[b] *= k; if (b && b < N / 2) { re[N - b] *= k; im[N - b] *= k; } } D.fft(re, im, true); for (let i = 0; i < N; i++) { const j = at(f) + i; if (j >= 0 && j < out.length) out[j] += re[i] * win[i] * .5; } }
  return out;
}
// 때리는 소리만 남기기: 그림에서 옆으로 길게 이어지는 줄(사람 목소리)과 한순간 위아래로 퍼지는 것(부딪힘)을 갈라 부딪힘을 남긴다.
// 사람 말이 섞인 싸움 녹음에서 말을 지울 때 쓴다. top(Hz)보다 높은 곳은 쇠의 울림이 살도록 keep만큼은 남긴다.
const mid = (a, n) => { for (let i = 1; i < n; i++) { const v = a[i]; let j = i - 1; while (j >= 0 && a[j] > v) { a[j + 1] = a[j]; j--; } a[j + 1] = v; } return a[n >> 1]; };
export function strikes(x, { N = 2048, w = 8, top = 3600, keep = .6, lo = .04 } = {}) {
  const H = N / 4, win = Float64Array.from({ length: N }, (_, i) => Math.sin(Math.PI * (i + .5) / N)), F = Math.ceil(x.length / H) + 4, B = N / 2 + 1, re = new Float64Array(N), im = new Float64Array(N), at = f => (f - 3) * H, load = f => { for (let i = 0; i < N; i++) { re[i] = (x[at(f) + i] || 0) * win[i]; im[i] = 0; } D.fft(re, im); }, m = Array.from({ length: F }, (_, f) => { load(f); return Float32Array.from({ length: B }, (_, b) => Math.hypot(re[b], im[b])); }), t = new Float32Array(w * 2 + 1), out = new Float32Array(x.length), g = new Float32Array(B), hi = Math.round(top * N / SR);
  for (let f = 0; f < F; f++) { for (let b = 0; b < B; b++) { let n = 0; for (let k = Math.max(0, f - w); k <= Math.min(F - 1, f + w); k++) t[n++] = m[k][b]; const h = mid(t, n); n = 0; for (let k = Math.max(0, b - w); k <= Math.min(B - 1, b + w); k++) t[n++] = m[f][k]; const p = mid(t, n), q = p * p / (p * p + h * h + 1e-20); g[b] = Math.max(b > hi ? keep : lo, q); } load(f); for (let b = 0; b < B; b++) { re[b] *= g[b]; im[b] *= g[b]; if (b && b < N / 2) { re[N - b] *= g[b]; im[N - b] *= g[b]; } } D.fft(re, im, true); for (let i = 0; i < N; i++) { const j = at(f) + i; if (j >= 0 && j < out.length) out[j] += re[i] * win[i] * .5; } }
  return out;
}
// 높이를 시간에 따라 바꾸기: rate(지금까지 지난 비율 0~1)가 1보다 크면 그 자리가 높고 빨라진다
export function bend(x, rate) { const o = []; let p = 0; while (p < x.length - 2) { const i = p | 0, f = p - i, a = x[i - 1] || 0, b = x[i], c = x[i + 1], d = x[i + 2] || 0; o.push(b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))); p += rate(p / x.length); } return Float32Array.from(o); }
// 토막 하나. 봉우리를 1로 맞춰 돌려준다. o로 값을 덮어쓸 수 있다.
// at 시작(초), d 길이(높이를 바꾸기 전), rate 높이, hp/lp 자르는 주파수(가파르게), dn 바탕 잡음을 줄이는 dB, hit 때리는 소리만 남김(strikes의 값), fi/fo 앞뒤를 여닫는 시간, rev 거꾸로
export function cut(name, o = {}) {
  const c = CUT[name]; if (!c) throw new Error('모르는 토막: ' + name); const { src, at = 0, d = 9, rate = 1, hp, lp, dn, hit, fi = .0006, fo, rev, keep } = { ...c, ...o }; let x = raw(src)[0]; if (hit) { const k = [src, at, d, JSON.stringify(hit)].join(); if (!clean.has(k)) { const a = Math.max(0, sec(at - .5)); clean.set(k, [a, strikes(x.slice(a, sec(at + d + .5)), hit)]); } const [a, y] = clean.get(k); x = new Float32Array(Math.min(x.length, sec(at + d + .5))); x.set(y.subarray(0, x.length - a), a); } if (dn) { const k = src + dn; if (!clean.has(k)) clean.set(k, quiet(x, dn)); x = clean.get(k); }
  const a = Math.max(0, Math.round((at - .0004) * SR)); x = x.slice(a, Math.min(x.length, a + sec(d + .0004))); if (hp) D.hp4(x, hp); if (lp) D.lp4(x, lp); if (rev) x.reverse(); x = pitch(x, rate); D.fade(x, fi, fo ?? Math.min(.03, x.length / SR * .35)); return keep ? x : D.norm(x);
}
// 천천히 커졌다 작아지는 것을 고르게 한다(w초 창, k 1이면 완전히). 고리가 돌 때마다 출렁이지 않게
export function even(x, w = .6, k = .85) { const n = x.length, h = sec(w / 2), c = new Float64Array(n + 1); for (let i = 0; i < n; i++) c[i + 1] = c[i] + x[i] * x[i]; const all = Math.sqrt(c[n] / n) || 1; for (let i = 0; i < n; i++) { const a = Math.max(0, i - h), b = Math.min(n, i + h); x[i] *= D.clamp(Math.pow(all / Math.sqrt((c[b] - c[a]) / (b - a) + 1e-12), k), .4, 2.5); } return x; }
// 이어지는 소리용: 길이 L초, 끝에 이어 붙일 여분 F초를 함께 잘라 앞과 섞어서 이음매를 없앤다(스테레오)
export function ring(src, { at = 0, d, F = 2, hp, lp, dn, hit, rate = 1, flat, rev } = {}) {
  const s = raw(src, 2), n = sec(d), f = sec(F), a = sec(at), need = Math.ceil((n + f) * rate); if (a + need > s[0].length) throw new Error(`${src}: ${(at + (n + f) * rate / SR).toFixed(1)}초까지 필요한데 ${(s[0].length / SR).toFixed(1)}초뿐`);
  return s.map(c => { let x = c.slice(a, a + need); if (dn) x = quiet(x, dn); if (hit) x = strikes(x, hit); x = pitch(x, rate); if (hp) D.hp4(x, hp); if (lp) D.lp4(x, lp); if (flat) even(x, ...[flat].flat()); if (rev) x.reverse(); const o = new Float32Array(n); for (let i = 0; i < n; i++) { const k = Math.min(1, i / f); o[i] = (x[i] || 0) * Math.sin(Math.PI / 2 * k) + (i < f ? (x[i + n] || 0) * Math.cos(Math.PI / 2 * k) : 0); } return o; });
}
