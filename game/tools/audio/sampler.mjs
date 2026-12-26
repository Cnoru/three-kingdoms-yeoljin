// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 녹음 악기 재생기. 한 음씩 녹음된 파일을 읽어서 실제 음높이와 시작점과 크기를 재고, 늘이거나 줄여서 원하는 높이로 낸다.
// 녹음 원본은 게임에 넣지 않는다. 원본 폴더는 환경 변수 MUSIC_RAW에 적는다(처음 값은 게임 폴더에서 두 칸 위의 snd/music/raw). 없으면 musicraw.mjs가 다시 받아 준다.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process';
import * as D from './dsp.mjs';
const { SR, sec, db, toDb, clamp, smooth } = D;
export const RAW = process.env.MUSIC_RAW || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../snd/music/raw');
const VER = 6, PAD = 64; // 재는 방법이 바뀌면 VER를 올린다. PAD: 앞뒤에 덧대는 빈 표본

// ── 파일 읽기 ── WAV 16·24비트는 바로 읽고, mp3는 ffmpeg로 푼다. 표본율은 그대로 두고 낼 때 함께 맞춘다.
const kept = new Map();
export function load(file) {
  if (kept.has(file)) return kept.get(file); const f = path.join(RAW, file); if (!fs.existsSync(f)) throw new Error(`녹음 원본이 없어요: ${f}\nnode tools/audio/musicraw.mjs 를 돌리면 다시 받아요. 다른 폴더에 있으면 MUSIC_RAW에 적어 주세요.`); let o;
  if (/\.mp3$/i.test(file)) { const b = execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', f, '-ac', '2', '-ar', '48000', '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }), q = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), n = q.length >> 1, L = new Float32Array(n), R = new Float32Array(n); for (let i = 0; i < n; i++) { L[i] = q[i * 2]; R[i] = q[i * 2 + 1]; } o = { sr: 48000, ch: [L, R] }; }
  else {
    const b = fs.readFileSync(f); let i = 12, h = null; while (i + 8 <= b.length) { const id = b.toString('latin1', i, i + 4), n = b.readUInt32LE(i + 4); if (id === 'fmt ') h = { ch: b.readUInt16LE(i + 10), sr: b.readUInt32LE(i + 12), bits: b.readUInt16LE(i + 22) }; if (id === 'data') { h.at = i + 8; h.n = Math.min(n, b.length - i - 8); break; } i += 8 + n + (n & 1); }
    const w = h.bits / 8, n = Math.floor(h.n / (w * h.ch)), ch = Array.from({ length: h.ch }, () => new Float32Array(n)); let p = h.at; if (w === 2) for (let k = 0; k < n; k++) for (let c = 0; c < h.ch; c++, p += 2) ch[c][k] = (b[p] | (b[p + 1] << 24 >> 16)) / 32768; else for (let k = 0; k < n; k++) for (let c = 0; c < h.ch; c++, p += 3) ch[c][k] = (b[p] | b[p + 1] << 8 | (b[p + 2] << 24 >> 8)) / 8388608; o = { sr: h.sr, ch };
  }
  for (const c of o.ch) { let s = 0; for (let i = 0; i < c.length; i++) s += c[i]; s /= c.length; if (Math.abs(s) > 1e-5) for (let i = 0; i < c.length; i++) c[i] -= s; }
  kept.set(file, o); return o;
}
export const mono = o => { if (o.ch.length === 1) return o.ch[0]; const [a, b] = o.ch, m = new Float32Array(a.length); for (let i = 0; i < m.length; i++) m[i] = (a[i] + b[i]) / 2; return m; };

// ── 재기 ──
// 음높이: 앞뒤를 밀어 견주어 되풀이되는 길이를 찾는다(YIN). least면 범위 안에서 가장 잘 맞는 자리를 고른다. 돌려주는 값은 [Hz, 고르지 않은 정도]
export function yin(x, sr, at, W, fmin, fmax, least = false) {
  const t1 = Math.min(Math.ceil(sr / fmin), W - 2), t0 = Math.max(2, Math.floor(sr / fmax)); if (at < 0 || at + W + t1 >= x.length) return null;
  const N = 1 << Math.ceil(Math.log2(W + t1 + 1)), ar = new Float64Array(N), ai = new Float64Array(N), br = new Float64Array(N), bi = new Float64Array(N); for (let i = 0; i < W; i++) ar[i] = x[at + i]; for (let i = 0; i < W + t1; i++) br[i] = x[at + i];
  D.fft(ar, ai); D.fft(br, bi); for (let i = 0; i < N; i++) { const r = ar[i] * br[i] + ai[i] * bi[i], m = ar[i] * bi[i] - ai[i] * br[i]; ar[i] = r; ai[i] = m; } D.fft(ar, ai, true);
  let e0 = 0; for (let i = 0; i < W; i++) e0 += x[at + i] ** 2; if (e0 < 1e-9) return null; const d = new Float64Array(t1 + 1); let e1 = e0, cum = 0; d[0] = 1; for (let t = 1; t <= t1; t++) { e1 += x[at + W + t - 1] ** 2 - x[at + t - 1] ** 2; const v = Math.max(0, e0 + e1 - 2 * ar[t]); cum += v; d[t] = cum ? v * t / cum : 1; }
  let best = -1; if (!least) for (let t = t0; t < t1; t++) if (d[t] < .12 && d[t] <= d[t + 1]) { best = t; break; } if (best < 0) { let m = 9; for (let t = t0; t < t1; t++) if (d[t] < m) { m = d[t]; best = t; } } if (best < 1) return null;
  const a = d[best - 1], b = d[best], c = d[best + 1] ?? b, k = a + c - 2 * b, sh = k ? clamp((a - c) / (2 * k), -1, 1) : 0; return [sr / (best + sh), b];
}
export const med = l => { const s = [...l].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };
export const ftom = f => 69 + 12 * Math.log2(f / 440);
// 소리의 뼈대: h초마다의 크기
export function envelope(x, sr, h = .005) { const H = Math.round(sr * h), n = Math.floor(x.length / H), e = new Float32Array(n); for (let k = 0; k < n; k++) { let s = 0; for (let i = k * H; i < (k + 1) * H; i++) s += x[i] * x[i]; e[k] = Math.sqrt(s / H); } return e; }
// 녹음 하나 재기. kind: 'hit' 치거나 뜯는 것, 'sus' 길게 이어지는 것, 'drum' 음높이를 재지 않는 것. want: 파일 이름에서 나온 음(미디)
export function scan(file, kind, want) {
  const o = load(file), x = mono(o), sr = o.sr, e = envelope(x, sr), pk = Math.max(...e), res = { file, dur: x.length / sr, ch: o.ch.length }; let i = 0;
  // 시작: 가장 큰 곳에서 거꾸로 가며 조용해지는 자리. 치는 소리는 -34 dB, 이어지는 소리는 -30 dB
  const top = e.findIndex(v => v > pk * (kind === 'sus' ? .35 : .5)), lim = pk * (kind === 'sus' ? .03 : .02); i = top; while (i > 0 && e[i] > lim) i--; let on = (i + 1) * .005;
  if (kind !== 'sus') { const s0 = Math.max(0, Math.round((on - .012) * sr)), s1 = Math.min(x.length, Math.round((on + .02) * sr)); let nz = 0; for (let k = Math.max(0, s0 - 400); k < s0; k++) nz = Math.max(nz, Math.abs(x[k])); const th = Math.max(nz * 2.5, pk * .05); for (let k = s0; k < s1; k++) if (Math.abs(x[k]) > th) { on = k / sr; break; } }
  res.on = +on.toFixed(4); const pre = e.slice(0, Math.max(0, Math.floor((on - .015) / .005))); res.noise = pre.length > 3 ? +(toDb(med(pre)) - toDb(pk)).toFixed(0) : null; let clip = 0; for (const c of o.ch) { let run = 0, last = 0; for (let k = 0; k < c.length; k++) { if (Math.abs(c[k]) > .985 && c[k] === last) { if (++run === 3) clip++; } else run = 0; last = c[k]; } } res.clip = clip; res.peak = +toDb(Math.max(...o.ch.map(D.peak))).toFixed(1);
  // 크기는 귀의 느낌에 가깝게(K 가중) 잰다
  const kw = D.kweight(x), ek = envelope(kw, sr), a = Math.round(on * sr), k0 = Math.round(on / .005), pow = (p, q) => { let s = 0; for (let k = p; k < q; k++) s += ek[k] ** 2; return toDb(Math.sqrt(s / Math.max(1, q - p))); };
  if (kind === 'sus') {
    const lv = med(e.slice(Math.round((on + .4) / .005), Math.round(Math.min(res.dur - .2, on + 3.5) / .005))), t = q => { let j = k0; while (j < e.length && e[j] < lv * q) j++; return +((j - k0) * .005).toFixed(3); }; res.a50 = t(.5); res.a80 = t(.8);
    let j = e.length - 1; const wide = q => med(e.slice(Math.max(0, q - 12), q + 1)); while (j > 20 && wide(j) < lv * .55) j--; res.end = +Math.max(on + .8, (j + 1) * .005 - (j > e.length - 4 ? .012 : .09)).toFixed(3); res.lev = +pow(Math.round((on + Math.max(.35, res.a80)) / .005), Math.round(res.end / .005)).toFixed(1);
  } else { let p = 0, pi = k0; for (let j = k0; j < Math.min(e.length, k0 + 60); j++) if (e[j] > p) { p = e[j]; pi = j; } let q = k0; while (q < pi && e[q] < p * .5) q++; res.a50 = +((q - k0) * .005).toFixed(3); res.a80 = +((pi - k0) * .005).toFixed(3); const t = q => { for (let j = pi; j < e.length - 4; j++) if (Math.max(e[j], e[j + 1], e[j + 2], e[j + 3]) < p * q) return +((j - k0) * .005).toFixed(2); return null; }; res.t20 = t(.1); res.t40 = t(.01); res.lev = +pow(k0, Math.min(ek.length, k0 + (kind === 'hit' ? 70 : 50))).toFixed(1); }
  if (kind !== 'drum' && want) { const f0 = 440 * 2 ** ((want - 69) / 12), l = [], from = kind === 'sus' ? Math.max(.35, res.a50) : .1, to = Math.min(res.dur - on - .15, kind === 'sus' ? 4 : 1.1), W = Math.round(sr * clamp(7 / f0, .035, .15)); for (let t = from; t < to; t += .05) { const y = yin(x, sr, a + Math.round(t * sr), W, f0 / 1.1, f0 * 1.1, true); if (y && y[1] < .5) l.push(ftom(y[0])); } if (l.length) { const m = med(l), near = l.filter(v => Math.abs(v - m) < .5); res.note = +(near.reduce((s, v) => s + v, 0) / near.length).toFixed(3); res.sure = +(near.length / l.length).toFixed(2); } else { res.note = want; res.sure = 0; } }
  return res;
}
// 잰 값은 원본 폴더의 map.json에 적어 두고 다시 쓴다
const MAP = path.join(RAW, 'map.json'); let map = null, fresh = false;
export function measure(file, kind, want) { if (!map) try { map = JSON.parse(fs.readFileSync(MAP)); } catch { map = {}; } const f = path.join(RAW, file), size = fs.existsSync(f) ? fs.statSync(f).size : -1, q = map[file]; if (q && q.size === size && q.kind === kind && q.ver === VER && q.want === want) return q; fresh = true; return map[file] = { ...scan(file, kind, want), size, kind, ver: VER, want }; }
export function saveMap() { if (!fresh) return; const t = `${MAP}.${process.pid}`; fs.writeFileSync(t, JSON.stringify(map, null, 0)); fs.renameSync(t, MAP); fresh = false; }

// ── 구역 ── 녹음 하나 = 한 음. 폴더와 고르는 규칙으로 묶음을 만든다. oct: 이름과 실제 소리의 차이(반음)
const banks = new Map();
export function bank(dir, pick, kind, oct = 0) {
  const key = `${dir}|${pick}|${kind}|${oct}`; if (banks.has(key)) return banks.get(key); const at = path.join(RAW, dir); if (!fs.existsSync(at)) throw new Error(`녹음 원본 폴더가 없어요: ${at}\nnode tools/audio/musicraw.mjs 를 돌리면 다시 받아요. 다른 폴더에 있으면 MUSIC_RAW에 적어 주세요.`);
  const l = fs.readdirSync(at).filter(f => /\.(wav|mp3)$/i.test(f) && pick.test(f)).sort().map(f => { const m = kind === 'drum' ? null : /(?:^|_)([A-Ga-g])([#b]?)(-?\d)(?:_|\.)/.exec(f), want = m ? D.midi(m[1].toUpperCase() + m[2] + m[3]) + oct : 0, z = { ...measure(`${dir}/${f}`, kind, want) }; z.p = z.note || want; z.name = f; return z; }).sort((a, b) => a.p - b.p); if (!l.length) throw new Error(`녹음이 없음: ${dir} ${pick}`); banks.set(key, l); return l;
}
export const LEV = -20; // 모든 녹음을 이 크기로 맞춰서 낸다
// 다듬기: 기본음 아래의 웅웅거림을 걷어 내고, 앞뒤에 빈 표본을 덧댄다
const cooked = new Map();
export function cook(z) {
  if (cooked.has(z.file)) return cooked.get(z.file); const o = load(z.file), g = db(LEV - z.lev), k = SR / o.sr, f = z.kind === 'drum' ? 22 : D.mtof(z.p) * (z.kind === 'sus' ? .66 : .6); const ch = o.ch.map(c => { const y = new Float32Array(c.length + PAD * 2); for (let i = 0; i < c.length; i++) y[i + PAD] = c[i] * g; const v = y.subarray(PAD, PAD + c.length); D.hp(v, f * k, .5412); if (z.kind !== 'drum') D.hp(v, f * k, 1.3066); if (z.dur > .3) { const n = Math.min(480, c.length >> 2); for (let i = 0; i < n; i++) v[c.length - 1 - i] *= smooth(i / n); } return y; });
  const r = { ch, sr: o.sr, n: o.ch[0].length }; kept.delete(z.file); cooked.set(z.file, r); return r;
}
// 고르게 펴기: 길게 이어지는 녹음에서 천천히 커지고 작아지는 것을 편다. 세기의 흐름은 연주가 정한다(빠른 떨림은 그대로 남는다)
const flats = new Map();
export function flat(z, win = .34) {
  if (flats.has(z.file)) return flats.get(z.file); const c = cook(z), h = .01, e = envelope(D.kweight(mono({ ch: c.ch })), c.sr, h), n = e.length, w = Math.round(win / h), G = Float64Array.from({ length: 2 * w + 1 }, (_, i) => Math.exp(-(((i - w) / (w * .5)) ** 2) / 2)), from = Math.round((z.on + z.a80) / h), to = Math.max(from + 4, Math.min(n - 1, Math.round(z.end / h))), s = new Float32Array(n);
  for (let k = 0; k < n; k++) { let a = 0, b = 0; for (let j = -w; j <= w; j++) { const q = clamp(k + j, from, to), g = G[j + w]; a += g * e[q] * e[q]; b += g; } s[k] = Math.sqrt(a / b); } const want = db(LEV), g = Float32Array.from(s, v => clamp(want / Math.max(v, 1e-6), db(-15), db(15))); for (let k = 0; k < from; k++) g[k] = g[Math.min(from, n - 1)]; for (let k = to; k < n; k++) g[k] = g[to];
  const H = Math.round(c.sr * h), ch = c.ch.map(x => { const y = new Float32Array(x.length); for (let i = 0; i < x.length; i++) { const q = i / H - .5, k = clamp(Math.floor(q), 0, n - 2), u = clamp(q - k, 0, 1); y[i] = x[i] * (g[k] + (g[k + 1] - g[k]) * u); } return y; }); const r = { ...c, ch }; flats.set(z.file, r); return r;
}
// 내려앉기: 세게 뜯은 줄은 처음에 높았다가(많게는 두 반음) 제 높이로 내려앉는다. 그 흐름을 재서 a + b·e^(-u/tau) 센트로 맞춘다. u는 뜯은 뒤의 시간(초), 기준은 적어 둔 높이 z.p
const sinks = new Map();
export function sink(z) {
  if (sinks.has(z.file)) return sinks.get(z.file); const c = cook(z), x = mono(c), f0 = D.mtof(z.p), W = Math.round(Math.max(.028, 5 / f0) * c.sr), at = [];
  for (let u = .012; u < Math.min(2.2, z.dur - z.on - .15); u *= 1.22) { const y = yin(x, c.sr, PAD + Math.round((z.on + u) * c.sr), W, f0 / 1.16, f0 * 1.16, true); if (y && y[1] < .25) at.push([u + (W / c.sr + 1 / f0) / 2, (ftom(y[0]) - z.p) * 100, 1]); }
  let best = { a: 0, b: 0, tau: .2, err: 1e9 }; if (at.length > 5) for (let turn = 0; turn < 3; turn++) { best = { err: 1e9 }; for (let tau = .04; tau < 1.3; tau *= 1.15) { let n = 0, sx = 0, sy = 0, xx = 0, xy = 0; for (const [u, v, w] of at) { const e = Math.exp(-u / tau); n += w; sx += w * e; sy += w * v; xx += w * e * e; xy += w * e * v; } const q = n * xx - sx * sx; if (q < 1e-9) continue; const b = (n * xy - sx * sy) / q, a = (sy - b * sx) / n; let err = 0; for (const [u, v, w] of at) err += w * (v - a - b * Math.exp(-u / tau)) ** 2; err = Math.sqrt(err / n); if (err < best.err) best = { a, b, tau, err }; } for (const o of at) o[2] = 1 / (1 + ((o[1] - best.a - best.b * Math.exp(-o[0] / best.tau)) / 8) ** 2); }
  if (!(best.err < 9) || best.b < 10) best = { a: 0, b: 0, tau: .2, err: best.err }; best.b = Math.min(best.b, 260); sinks.set(z.file, best); return best;
}
// 밀려 오르기: 낮은 금관은 입술이 자리를 잡는 처음 0.1~0.4초 동안 음이 낮다(많게는 두 반음). 처음 1초의 높이를 20ms마다 재 두었다가 낼 때 되돌린다. 돌려주는 함수의 값은 되돌릴 센트이고, 심하지 않으면 null
const scoops = new Map();
export function scoop(z) {
  if (scoops.has(z.file)) return scoops.get(z.file); const c = cook(z), x = mono(c), f0 = D.mtof(z.p), h = .02, n = 50, W = Math.round(Math.max(.028, 4 / f0) * c.sr), lag = (W / c.sr + 1 / f0) / 2, at = Array.from({ length: n }, (_, i) => { const y = yin(x, c.sr, PAD + Math.round((z.on + Math.max(0, i * h - lag)) * c.sr), W, f0 / 1.16, f0 * 1.16, true); return y && y[1] < .5 ? clamp((ftom(y[0]) - z.p) * 100, -230, 230) : null; });
  let v = at.map((q, i) => { for (let k = 0; k < n; k++) { if (at[i + k] != null) return at[i + k]; if (at[i - k] != null) return at[i - k]; } return 0; }); v = v.map((q, i) => med([v[Math.max(0, i - 1)], q, v[Math.min(n - 1, i + 1)]])); for (let t = 0; t < 2; t++) v = v.map((q, i) => (v[Math.max(0, i - 1)] + 2 * q + v[Math.min(n - 1, i + 1)]) / 4);
  v = v.map((q, i) => (q - clamp(q * .12, -12, 12)) * smooth((n - 1 - i) / 14)); const f = Math.max(...v.slice(0, 20).map(Math.abs)) < 14 ? null : u => { const k = clamp(u / h, 0, n - 1), i = Math.min(n - 2, Math.floor(k)); return v[i] + (v[i + 1] - v[i]) * (k - i); }; scoops.set(z.file, f); return f;
}
// 길게 늘이기: 끝까지 가면 안쪽의 닮은 자리로 돌아가 겹쳐 잇는다. xf 겹치는 시간(초). 물결의 자리가 맞는 곳을 찾아 이으므로 덜컥거리지 않는다.
const longs = new Map();
export function long(z, need, xf = .3, seed = 1) {
  const base = flat(z), sr = base.sr, have = z.end; if (need <= have) return base; const key = `${z.file}|${xf}|${seed}`, old = longs.get(key); if (old && old.len >= need) return old;
  const r = D.rng(`${key}/늘이기`), X = Math.round(xf * sr), S = base.ch, m = S.length > 1 ? Float32Array.from(S[0], (v, i) => v + S[1][i]) : S[0], end = PAD + Math.floor(have * sr), lo = PAD + Math.round((z.on + z.a80 + .12) * sr), hi = Math.max(lo + 64, end - X - Math.round(Math.min(1.2, (have - z.on) * .4) * sr)), tot = Math.ceil((need + 1) * sr) + X; const out = S.map(c => { const y = new Float32Array(PAD * 2 + tot); y.set(c.subarray(0, end)); return y; }), om = new Float32Array(PAD * 2 + tot); om.set(m.subarray(0, end)); let at = end, last = -1e9;
  while (at < PAD + tot - X) {
    // 끝의 X만큼과 가장 닮은 자리를 [lo, hi]에서 찾는다
    const a = om.subarray(at - X, at), R = hi - lo + X, N = 1 << Math.ceil(Math.log2(R + X)), ar = new Float64Array(N), ai = new Float64Array(N), br = new Float64Array(N), bi = new Float64Array(N); for (let i = 0; i < X; i++) ar[i] = a[i]; for (let i = 0; i < R; i++) br[i] = m[lo + i]; D.fft(ar, ai); D.fft(br, bi); for (let i = 0; i < N; i++) { const p = br[i] * ar[i] + bi[i] * ai[i], q = bi[i] * ar[i] - br[i] * ai[i]; ar[i] = p; ai[i] = q; } D.fft(ar, ai, true);
    let ea = 0; for (let i = 0; i < X; i++) ea += a[i] ** 2; let eb = 0; for (let i = 0; i < X; i++) eb += m[lo + i] ** 2; const c = new Float32Array(hi - lo + 1); for (let i = 0; i <= hi - lo; i++) { c[i] = ar[i] / Math.sqrt(ea * eb + 1e-12); eb += m[lo + i + X] ** 2 - m[lo + i] ** 2; }
    let pick = 0, bv = -9; for (let i = 0; i < c.length; i++) { const v = c[i] - (Math.abs(i - last) < sr * .35 ? .5 : 0) + r() * .03; if (v > bv) { bv = v; pick = i; } } last = pick; const rho = clamp(c[pick], 0, .98), s0 = lo + pick, len = Math.min(end - s0, PAD + tot - at + X);
    // 닮은 만큼 더해져 커지는 것을 막으며 겹친다
    const lay = (o, x) => { for (let i = 0; i < len; i++) { const j = at - X + i; if (i < X) { const u = (i + .5) / X, g1 = Math.cos(u * Math.PI / 2), g2 = Math.sin(u * Math.PI / 2), k = 1 / Math.sqrt(1 + 2 * rho * g1 * g2); o[j] = (o[j] * g1 + x[s0 + i] * g2) * k; } else o[j] = x[s0 + i]; } }; out.forEach((o, q) => lay(o, S[q])); lay(om, m); at += len - X; }
  const q = { ...base, ch: out, n: at - PAD, len: (at - PAD) / sr }; longs.set(key, q); return q;
}

// ── 내기 ── 높이를 부드럽게 움직이며 읽는다. 창을 씌운 sinc로 사이값을 만든다.
const PH = 2048, kern = new Map();
const I0 = x => { let s = 1, t = 1; for (let k = 1; k < 30; k++) { t *= (x / 2 / k) ** 2; s += t; } return s; };
function kernel(cut) { const q = Math.max(.2, Math.round(cut * 25) / 25); if (kern.has(q)) return kern.get(q); const T = q > .7 ? 24 : q > .45 ? 32 : 48, H = T / 2, K = new Float32Array((PH + 1) * T), b0 = I0(7.5); for (let p = 0; p <= PH; p++) { let s = 0; const o = p * T; for (let i = 0; i < T; i++) { const t = i - (H - 1) - p / PH, w = Math.abs(t) >= H ? 0 : I0(7.5 * Math.sqrt(1 - (t / H) ** 2)) / b0, v = q * (Math.abs(t) < 1e-9 ? 1 : Math.sin(Math.PI * q * t) / (Math.PI * q * t)) * w; K[o + i] = v; s += v; } for (let i = 0; i < T; i++) K[o + i] /= s; } const r = { K, T, H }; kern.set(q, r); return r; }
export const BL = 32; // 높이와 세기를 이 표본마다 새로 정한다
// src 다듬은 녹음, from 녹음 안의 시작(초), semi(t) 녹음보다 몇 반음 높게(숫자나 함수), gain(t) 세기, n 낼 표본 수
export function pour(src, from, semi, gain, n) {
  const m = Math.ceil(n / BL) + 2, inc = new Float64Array(m), g = new Float32Array(m), base = src.sr / SR; let top = 0; for (let b = 0; b < m; b++) { const t = b * BL / SR; inc[b] = base * Math.pow(2, (typeof semi === 'function' ? semi(t) : semi) / 12); if (inc[b] > top) top = inc[b]; g[b] = typeof gain === 'function' ? gain(t) : gain; }
  const { K, T, H } = kernel(Math.min(.95, .95 / top)), x = src.ch[0], y = src.ch[1], L = new Float32Array(n), R = y ? new Float32Array(n) : null, N = x.length - T - 2; let pos = PAD + from * src.sr;
  for (let b = 0, i = 0; i < n; b++) { let d = inc[b], a = g[b]; const dd = (inc[b + 1] - d) / BL, da = (g[b + 1] - a) / BL, e = Math.min(n, i + BL); if (a === 0 && da === 0) { pos += (d + dd * (BL - 1) / 2) * (e - i); i = e; continue; } for (; i < e; i++) { const k = Math.floor(pos), j = k - H + 1; if (j >= 0 && j < N) { let o = ((pos - k) * PH + .5 | 0) * T, s = 0; if (R) { let q = 0; for (let t = 0; t < T; t++) { const w = K[o + t]; s += x[j + t] * w; q += y[j + t] * w; } R[i] = q * a; } else for (let t = 0; t < T; t++) s += x[j + t] * K[o + t]; L[i] = s * a; } pos += d; d += dd; a += da; } }
  return R ? [L, R] : [L];
}
// 가까운 녹음 고르기. 같은 것이 잇달아 나오지 않게 한다. reach: 몇 반음까지 옮겨 써도 되는지
export function choose(list, p, r, mem, { reach = 3.2, luck = 1.3, avoid = 2.2 } = {}) { let best = null, bc = 1e9; for (const z of list) { const d = Math.abs(z.p - p), c = d + (d > reach ? (d - reach) * 3 : 0) + r() * luck + (mem && mem.a === z ? avoid : 0) + (mem && mem.b === z ? avoid * .4 : 0); if (c < bc) { bc = c; best = z; } } if (mem) { mem.b = mem.a; mem.a = best; } return best; }
// 판에 담기: pan 자리, wide 녹음의 좌우 넓이(1 그대로, 0 가운데로 모음)
export function seat(B, st, at, g, pan = 0, wide = 1) { const a = (clamp(pan, -1, 1) + 1) * Math.PI / 4, gl = Math.cos(a) * g * Math.SQRT2, gr = Math.sin(a) * g * Math.SQRT2, [L, R] = st, i0 = at < 0 ? Math.round(-at * SR) : 0, s = at < 0 ? 0 : sec(at), N = Math.min(L.length - i0, B.n - s), bl = B.L, br = B.R; if (!R) { for (let i = 0; i < N; i++) { const v = L[i0 + i]; bl[s + i] += v * gl; br[s + i] += v * gr; } return; } for (let i = 0; i < N; i++) { const l = L[i0 + i], q = R[i0 + i], m = (l + q) / 2, d = (l - q) / 2 * wide; bl[s + i] += (m + d) * gl; br[s + i] += (m - d) * gr; } }
