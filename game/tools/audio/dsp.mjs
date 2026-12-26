// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 소리 합성 도구: 난수, 잡음, 포락선, 필터, 울림 모드, 뜯는 줄, 파형표, 합성곱, 잔향, 리미터, 음량 재기, WAV 쓰기.
// 모든 버퍼는 Float32Array(48 kHz). 시간은 초, 세기는 배율(dB는 db()로 바꿔 쓴다). 같은 씨앗이면 늘 같은 소리가 난다.
import fs from 'node:fs';

export const SR = 48000, TAU = Math.PI * 2;
export const db = d => Math.pow(10, d / 20);
export const toDb = v => 20 * Math.log10(Math.max(Math.abs(v), 1e-10));
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
export const sec = s => Math.max(0, Math.round(s * SR));
export const buf = s => new Float32Array(sec(s));
export const cents = c => Math.pow(2, c / 1200);
export const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function midi(s) { const m = /^([A-G])([#b]?)(-?\d)$/.exec(s); if (!m) throw new Error('음 이름: ' + s); return 12 * (+m[3] + 1) + STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); }

// ── 난수 ──
export const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
export function rng(seed) {
  let a = typeof seed === 'number' ? seed >>> 0 : hash(seed);
  const f = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.log = (lo, hi) => lo * Math.pow(hi / lo, f());
  f.gauss = (s = 1) => { let u; do u = f(); while (u < 1e-12); return s * Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * f()); };
  f.int = (lo, hi) => Math.floor(f.range(lo, hi + 1));
  f.pick = l => l[Math.floor(f() * l.length)];
  f.chance = p => f() < p;
  f.sign = () => f() < .5 ? -1 : 1;
  return f;
}

// ── 버퍼 다루기 ──
export function add(dst, src, at = 0, g = 1) { let i0 = Math.round(at * SR), i = i0 < 0 ? -i0 : 0; const n = Math.min(src.length, dst.length - i0); for (; i < n; i++) dst[i + i0] += src[i] * g; return dst; }
// 끝에서 넘친 부분을 앞으로 감아 넣는다(반복 재생용).
export function addWrap(dst, src, at = 0, g = 1) { const L = dst.length; let j = Math.round(at * SR) % L; if (j < 0) j += L; for (let i = 0; i < src.length; i++) { dst[j] += src[i] * g; if (++j === L) j = 0; } return dst; }
export function mul(x, e) { if (typeof e === 'number') for (let i = 0; i < x.length; i++) x[i] *= e; else for (let i = 0; i < x.length; i++) x[i] *= i < e.length ? e[i] : 0; return x; }
export function map(x, fn) { for (let i = 0; i < x.length; i++) x[i] = fn(x[i], i / SR); return x; }
export const copy = x => Float32Array.from(x);
export function mix(...parts) { const n = Math.max(...parts.map(p => (Array.isArray(p) ? p[0].length + sec(p[2] || 0) : p.length))); const o = new Float32Array(n); for (const p of parts) Array.isArray(p) ? add(o, p[0], p[2] || 0, p[1] ?? 1) : add(o, p); return o; }
export const peak = x => { let m = 0; for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > m) m = v; } return m; };
export const rms = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, b - a)); };
export function norm(x, p = 1) { const m = peak(x); return m > 0 ? mul(x, p / m) : x; }
export function fade(x, tin = .001, tout = .01) { const a = Math.min(sec(tin), x.length), b = Math.min(sec(tout), x.length); for (let i = 0; i < a; i++) x[i] *= .5 - .5 * Math.cos(Math.PI * i / a); for (let i = 0; i < b; i++) x[x.length - 1 - i] *= .5 - .5 * Math.cos(Math.PI * i / b); return x; }
export function dc(x) { let s = 0; for (let i = 0; i < x.length; i++) s += x[i]; s /= x.length; for (let i = 0; i < x.length; i++) x[i] -= s; return x; }
export const reverse = x => Float32Array.from(x).reverse();

// ── 잡음 ──
export function white(n, r) { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = r() * 2 - 1; return x; }
export function gauss(n, r) { const x = new Float32Array(n); for (let i = 0; i < n; i += 2) { let u; do u = r(); while (u < 1e-12); const m = Math.sqrt(-2 * Math.log(u)), a = TAU * r(); x[i] = m * Math.cos(a); if (i + 1 < n) x[i + 1] = m * Math.sin(a); } return x; }
export function pink(n, r) { const x = new Float32Array(n); let a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0; for (let i = -4000; i < n; i++) { const w = r() * 2 - 1; a = .99886 * a + w * .0555179; b = .99332 * b + w * .0750759; c = .969 * c + w * .153852; d = .8665 * d + w * .3104856; e = .55 * e + w * .5329522; f = -.7616 * f - w * .016898; if (i >= 0) x[i] = (a + b + c + d + e + f + g + w * .5362) * .16; g = w * .115926; } return x; }
export function brown(n, r) { const x = new Float32Array(n); let y = 0; for (let i = -8000; i < n; i++) { y = y * .9985 + (r() * 2 - 1) * .055; if (i >= 0) x[i] = y; } return x; }
// 천천히 떠도는 값(대략 -1~1). rate는 1초에 바뀌는 횟수.
export function drift(n, rate, r) { const x = new Float32Array(n), st = SR / rate; let a = r.gauss(.5), b = r.gauss(.5), c = r.gauss(.5), d = r.gauss(.5), k = r() * st; for (let i = 0; i < n; i++) { const t = k / st; x[i] = b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); if (++k >= st) { k -= st; a = b; b = c; c = d; d = r.gauss(.5); } } return x; }

// ── 포락선 ── 점 [시각, 값, 모양]. 모양: 없음 직선, 'e' 지수, 's' 부드럽게, 숫자 휘는 정도
export function env(n, pts) {
  const o = new Float32Array(n); let k = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR; while (k < pts.length - 1 && t >= pts[k + 1][0]) k++;
    if (k >= pts.length - 1) { o[i] = pts[pts.length - 1][1]; continue; }
    const [t0, a] = pts[k], [t1, b, c] = pts[k + 1]; if (t < t0) { o[i] = a; continue; }
    const u = (t - t0) / (t1 - t0);
    o[i] = c === 'e' ? Math.max(a, 1e-5) * Math.pow(Math.max(b, 1e-5) / Math.max(a, 1e-5), u) : c === 's' ? a + (b - a) * u * u * (3 - 2 * u) : typeof c === 'number' ? a + (b - a) * Math.pow(u, c) : a + (b - a) * u;
  }
  return o;
}
// 때리는 소리의 포락선: a초 동안 올라가고 t60초에 -60 dB
export function hitEnv(n, a, t60, hold = 0) { const o = new Float32Array(n), na = Math.max(1, a * SR), nh = na + hold * SR, k = Math.log(.001) / (t60 * SR); for (let i = 0; i < n; i++) o[i] = i < na ? .5 - .5 * Math.cos(Math.PI * i / na) : i < nh ? 1 : Math.exp(k * (i - nh)); return o; }

// ── 필터 ──
export function bq(type, f, q = .7071, g = 0) {
  f = clamp(f, 5, SR * .49); const w = TAU * f / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = Math.pow(10, g / 40); let b0, b1, b2, a0, a1, a2;
  if (type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'hp') { b1 = -(1 + c); b0 = b2 = (1 + c) / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'notch') { b0 = 1; b1 = -2 * c; b2 = 1; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'ap') { b0 = 1 - al; b1 = -2 * c; b2 = 1 + al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'pk') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
  else { const r = 2 * Math.sqrt(A) * (s / 2 * Math.SQRT2), k = type === 'ls' ? 1 : -1; b0 = A * (A + 1 - k * (A - 1) * c + r); b1 = k * 2 * A * (A - 1 - k * (A + 1) * c); b2 = A * (A + 1 - k * (A - 1) * c - r); a0 = A + 1 + k * (A - 1) * c + r; a1 = -k * 2 * (A - 1 + k * (A + 1) * c); a2 = A + 1 + k * (A - 1) * c - r; }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
export function run(x, c, out = x) { const [b0, b1, b2, a1, a2] = c; let s1 = 0, s2 = 0; for (let i = 0; i < x.length; i++) { const v = x[i] + 1e-18, y = b0 * v + s1; s1 = b1 * v - a1 * y + s2; s2 = b2 * v - a2 * y; out[i] = y; } return out; } // 1e-18: 조용한 곳에서 계산이 느려지는 것을 막는다
export const lp = (x, f, q) => run(x, bq('lp', f, q));
export const hp = (x, f, q) => run(x, bq('hp', f, q));
export const bp = (x, f, q) => run(x, bq('bp', f, q));
export const pk = (x, f, q, g) => run(x, bq('pk', f, q, g));
export const ls = (x, f, g) => run(x, bq('ls', f, .7071, g));
export const hs = (x, f, g) => run(x, bq('hs', f, .7071, g));
export const lp4 = (x, f) => lp(lp(x, f, .5412), f, 1.3066);
export const hp4 = (x, f) => hp(hp(x, f, .5412), f, 1.3066);
// 움직이는 필터(사다리꼴 적분). f와 q는 숫자, 배열, t초의 함수 모두 된다.
const val = v => typeof v === 'number' ? () => v : typeof v === 'function' ? (i => v(i / SR)) : (i => v[Math.min(i, v.length - 1)]);
export function svf(x, type, f, q = .7071, out = x) {
  const F = val(f), Q = val(q); let c1 = 0, c2 = 0, a1 = 0, a2 = 0, a3 = 0, k = 0;
  for (let i = 0; i < x.length; i++) {
    if ((i & 15) === 0) { const g = Math.tan(Math.PI * clamp(F(i), 8, SR * .46) / SR); k = 1 / Math.max(Q(i), .05); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; }
    const v0 = x[i], v3 = v0 - c2, v1 = a1 * c1 + a2 * v3, v2 = c2 + a2 * c1 + a3 * v3; c1 = 2 * v1 - c1; c2 = 2 * v2 - c2;
    out[i] = type === 'lp' ? v2 : type === 'bp' ? v1 * k : type === 'hp' ? v0 - k * v1 - v2 : v0 - k * v1;
  }
  return out;
}

// ── 울림 모드 ── 쇠, 나무, 북, 종은 여러 개의 사그라지는 사인파로 만든다. {f 주파수, a 세기, t 60 dB 줄어드는 시간, ph, at 올라오는 시간, up 처음에 높아지는 비율, ut 그 시간}
export function modal(n, modes, r) {
  const o = new Float32Array(n);
  for (const m of modes) {
    if (m.f > SR * .46 || m.f < 8) continue; const ph = m.ph ?? (r ? r() * TAU : 0), d = Math.pow(10, -3 / (m.t * SR)), w = TAU * m.f / SR, N = Math.min(n, Math.ceil(m.t * SR * 1.6));
    if (!m.at && !m.up) { let y1 = m.a * Math.sin(ph - w) / d, y2 = m.a * Math.sin(ph - 2 * w) / (d * d); const k1 = 2 * d * Math.cos(w), k2 = d * d; for (let i = 0; i < N; i++) { const y = k1 * y1 - k2 * y2; o[i] += y; y2 = y1; y1 = y; } }
    else { let p = ph, a = m.a; const na = (m.at || 0) * SR, up = m.up || 0, ku = up ? Math.exp(-1 / ((m.ut || .03) * SR)) : 0; let u = up; for (let i = 0; i < N; i++) { o[i] += Math.sin(p) * a * (i < na ? .5 - .5 * Math.cos(Math.PI * i / na) : 1); a *= d; p += w * (1 + u); u *= ku; } }
  }
  return o;
}
// 입력 소리로 울림통을 흔든다(문지르기, 부딪히기).
export function resonate(x, modes, out = new Float32Array(x.length), hit = false) { for (const m of modes) { if (m.f > SR * .46) continue; const d = Math.pow(10, -3 / (m.t * SR)), w = TAU * m.f / SR, k1 = 2 * d * Math.cos(w), k2 = d * d, g = hit ? m.a * .5 : m.a * (1 - d) * 2; let y1 = 0, y2 = 0, x2 = 0, x1 = 0; for (let i = 0; i < x.length; i++) { const y = g * (x[i] - x2) + k1 * y1 - k2 * y2; out[i] += y; y2 = y1; y1 = y; x2 = x1; x1 = x[i]; } } return out; }
// 때리기: 짧은 접촉(tc초)과 몇 번의 잔 튐(b번)으로 모드를 흔든다. 접촉이 길수록 둔하다. nz는 닿을 때의 거친 잡음.
export function strike(r, modes, { tc = .0004, b = 2, spread = .003, bg = .5, nz = .25 } = {}) { const tm = Math.max(...modes.map(m => m.t)), x = new Float32Array(sec(tm * 1.35 + spread * 4 + .01)), pulse = (at, g) => { const n = Math.max(2, Math.round(tc * SR * r.range(.8, 1.25))), s = sec(at); for (let i = 0; i < n && s + i < x.length; i++) x[s + i] += g * Math.sin(Math.PI * (i + .5) / n) * Math.PI / 2 / n; }; pulse(.0004, 1); for (let i = 0; i < b; i++) pulse(.0006 + Math.abs(r.gauss(spread)), r.sign() * r.range(.2, 1) * bg); if (nz) { const n = sec(tc * 9 + .002), kc = 1 - Math.exp(-1 / (tc * SR * .35)); let z = 0; for (let i = 0; i < n && i < x.length; i++) { z += (r.gauss(1) - z) * kc; x[i] += z * nz * .3 * Math.sin(Math.PI * i / n) ** .5 * Math.exp(-3 * i / n) / Math.sqrt(kc) * .35; } } return resonate(x, modes, new Float32Array(x.length), true); }
// 접촉 시간 tc만큼 부드럽게 시작시킨다. 짧을수록 딱딱한 소리.
export function contact(x, tc) { const n = Math.min(x.length, Math.max(1, Math.round(tc * SR))); for (let i = 0; i < n; i++) x[i] *= .5 - .5 * Math.cos(Math.PI * i / n); return x; }
// 사인파 하나: f는 숫자나 t초의 함수
export function sine(n, f, ph = 0) { const o = new Float32Array(n), F = val(f); let p = ph; for (let i = 0; i < n; i++) { o[i] = Math.sin(p); p += TAU * F(i) / SR; } return o; }

// ── 부드러운 찌그러뜨리기(4배 표본율로 계산) ──
const HB = (() => { const N = 63, h = new Float64Array(N); let s = 0; for (let i = 0; i < N; i++) { const t = i - 31, w = .42 - .5 * Math.cos(TAU * i / (N - 1)) + .08 * Math.cos(2 * TAU * i / (N - 1)); h[i] = (t === 0 ? .23 : Math.sin(Math.PI * .23 * t) / (Math.PI * t)) * w; s += h[i]; } return h.map(v => v / s); })();
export function shape(x, fn, os = 4) {
  if (os === 1) return map(x, fn); const n = x.length, up = new Float32Array(n * 4 + 64);
  for (let i = 0; i < n; i++) { const v = x[i] * 4; if (v) for (let j = 0; j < 63; j++) up[i * 4 + j] += v * HB[j]; }
  for (let i = 0; i < up.length; i++) up[i] = fn(up[i]);
  for (let i = 0; i < n; i++) { let s = 0; const c = i * 4 + 31; for (let j = 0; j < 63; j++) { const k = c + 31 - j; if (k >= 0 && k < up.length) s += up[k] * HB[j]; } x[i] = s; }
  return x;
}
export const drive = (x, d, os = 4) => { const k = 1 / Math.tanh(d); return shape(x, v => Math.tanh(v * d) * k, os); };

// ── 파형표 ── 배음 세기 함수 amp(k)로 한 주기를 만든다. 접힘 잡음이 없다.
const WT = 4096;
export function table(H, amp, phase) { const o = new Float32Array(WT + 3); for (let k = 1; k <= H; k++) { const a = amp(k); if (!a) continue; const ph = phase ? phase(k) : 0; for (let i = 0; i < WT; i++) o[i] += a * Math.sin(TAU * ((k * i) % WT) / WT + ph); } o[WT] = o[0]; o[WT + 1] = o[1]; o[WT + 2] = o[2]; return o; }
const sawCache = new Map();
export function sawTable(f) { const H = Math.max(1, Math.floor(17500 / f)); if (!sawCache.has(H)) sawCache.set(H, table(H, k => .55 / k * (k > H * .7 ? Math.cos(Math.PI / 2 * (k / H - .7) / .3 * .9) : 1))); return sawCache.get(H); }
// ph는 0~1. 직선 보간.
export const look = (T, ph) => { const x = ph * WT, i = x | 0, f = x - i; return T[i] + (T[i + 1] - T[i]) * f; };

// ── 뜯는 줄 ── 되먹임 지연선에 손실 필터와 뻣뻣함을 넣은 모형. 두 가닥을 살짝 어긋나게 겹친다.
// f, dur, vel 0~1, t60 낮은 배음이 사라지는 시간, t60h 높은 배음(fh)의 시간, pos 뜯는 자리, w 손톱의 부드러움(초), nz 잡음 비율, det 두 가닥 차이(센트), stiff 뻣뻣함, bend(t)=센트, rise 세게 뜯을 때 처음에 높아지는 센트
export function pluck({ f, dur, vel = .8, t60 = 4, t60h = .5, fh = 4000, pos = .14, w = .0003, nz = .15, det = .6, stiff = 0, bend = null, rise = 6, r, two = .5 }) {
  const n = sec(dur), out = new Float32Array(n), P = SR / f;
  // 들뜨게 하는 신호: 짧은 손톱 튕김 + 잡음, 뜯는 자리에 따라 빗살 모양으로 배음이 빠진다.
  const ex = new Float32Array(Math.ceil(P * 1.5) + 400), nw = Math.max(2, w * SR * (1.7 - vel)); for (let i = 0; i < nw; i++) ex[i] += (.5 - .5 * Math.cos(TAU * i / nw)) * 2 / nw * 14;
  const nn = Math.min(ex.length, Math.ceil(P)); let l = 0; const kl = Math.exp(-TAU * (2500 + 7000 * vel) / SR); for (let i = 0; i < nn; i++) { l = (r() * 2 - 1) * (1 - kl) + l * kl; ex[i] += l * nz * 1.6; }
  const e2 = new Float32Array(ex.length + Math.ceil(P * pos) + 2), pd = P * pos, pi = Math.floor(pd), pf = pd - pi; for (let i = 0; i < ex.length; i++) { e2[i] += ex[i]; e2[i + pi] -= ex[i] * (1 - pf) * .92; e2[i + pi + 1] -= ex[i] * pf * .92; }
  let m = 0; for (let i = 0; i < e2.length; i++) m += e2[i]; m /= e2.length; for (let i = 0; i < e2.length; i++) e2[i] -= m;
  for (let s = 0; s < 2; s++) {
    const fs = f * cents(s ? det * .5 : -det * .5), T = s ? t60 * 1.25 : t60 * .8, Th = Math.min(s ? t60h * 1.2 : t60h, T * .98), g0 = Math.pow(10, -3 / (fs * T)), rr = Math.pow(10, -3 / (fs * Th)) / g0, cw = Math.cos(TAU * fh / SR);
    const A = 1 - rr * rr, B = 1 - rr * rr * cw, a = A < 1e-7 ? 0 : (-B + Math.sqrt(Math.max(0, B * B - A * A))) / A, w0 = TAU * fs / SR, pdl = Math.atan2(-a * Math.sin(w0), 1 + a * Math.cos(w0)) * -1 / w0;
    // 뻣뻣함: 전역 통과 필터 둘. 높은 배음이 조금 높아진다.
    const c = -stiff, pda = stiff ? 2 * (w0 - 2 * Math.atan2(c * Math.sin(w0), 1 + c * Math.cos(w0))) / w0 : 0, fixed = -pdl + pda;
    const L = Math.ceil(P * 1.6) + 64, line = new Float32Array(L); let wi = 0, y1 = 0, ax = 0, ay = 0, bx = 0, by = 0; const g = g0 * (1 + a), amp = s ? two : 1, kr = Math.exp(-1 / (.045 * SR)); let rs = rise * vel * vel;
    let h0 = 0, h1 = 0, h2 = 0, h3 = 0, h4 = 0, h5 = 0, D0 = 0, last = -1;
    for (let i = 0; i < n; i++) {
      if ((i & 3) === 0) { const ct = (bend ? bend(i / SR) : 0) + rs; rs *= kr * kr * kr * kr; const D = SR / (fs * (Math.abs(ct) < .01 ? 1 : cents(ct))) - fixed; if (D !== last) { last = D; D0 = Math.floor(D) - 2; const d = D - D0; /* 2~3 사이 */
        const d1 = d - 1, d2 = d - 2, d3 = d - 3, d4 = d - 4, d5 = d - 5; h0 = -d1 * d2 * d3 * d4 * d5 / 120; h1 = d * d2 * d3 * d4 * d5 / 24; h2 = -d * d1 * d3 * d4 * d5 / 12; h3 = d * d1 * d2 * d4 * d5 / 12; h4 = -d * d1 * d2 * d3 * d5 / 24; h5 = d * d1 * d2 * d3 * d4 / 120; } }
      let k = wi - D0; if (k < 0) k += L; let v = line[k] * h0; if (--k < 0) k += L; v += line[k] * h1; if (--k < 0) k += L; v += line[k] * h2; if (--k < 0) k += L; v += line[k] * h3; if (--k < 0) k += L; v += line[k] * h4; if (--k < 0) k += L; v += line[k] * h5;
      let y = g * v - a * y1; y1 = y;
      if (stiff) { const p = c * y + ax - c * ay; ax = y; ay = p; const q = c * p + bx - c * by; bx = p; by = q; y = q; }
      if (i < e2.length) y += e2[i]; line[wi] = y; if (++wi === L) wi = 0; out[i] += y * amp;
    }
  }
  return mul(out, vel * .6);
}

// ── 푸리에 변환과 합성곱 ──
const tw = new Map();
export function fft(re, im, inv = false) {
  const n = re.length; if (!tw.has(n)) { const c = new Float64Array(n / 2), s = new Float64Array(n / 2), rev = new Uint32Array(n), bits = Math.log2(n); for (let i = 0; i < n / 2; i++) { c[i] = Math.cos(TAU * i / n); s[i] = Math.sin(TAU * i / n); } for (let i = 0; i < n; i++) { let v = i, q = 0; for (let b = 0; b < bits; b++) { q = q << 1 | v & 1; v >>= 1; } rev[i] = q; } tw.set(n, { c, s, rev }); }
  const { c, s, rev } = tw.get(n), sg = inv ? 1 : -1;
  for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let h = 1; h < n; h <<= 1) { const st = n / (2 * h); for (let i = 0; i < n; i += 2 * h) for (let j = 0, k = 0; j < h; j++, k += st) { const p = i + j, q = p + h, wr = c[k], wi = sg * s[k], xr = re[q] * wr - im[q] * wi, xi = re[q] * wi + im[q] * wr; re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi; } }
  if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
// x(모노)를 [L,R] 울림으로 합성곱해 스테레오로 돌려준다. len은 결과 길이.
export function convolve(x, ir, len = x.length + ir[0].length - 1) {
  const H = ir[0].length; let N = 32768; while (N < H * 2.5) N <<= 1; const B = N - H + 1, hr = new Float64Array(N), hi = new Float64Array(N); for (let i = 0; i < H; i++) { hr[i] = ir[0][i]; hi[i] = ir[1][i]; } fft(hr, hi);
  const L = new Float32Array(len), R = new Float32Array(len), re = new Float64Array(N), im = new Float64Array(N);
  for (let at = 0; at < x.length && at < len; at += B) {
    re.fill(0); im.fill(0); let any = false; for (let i = 0; i < B && at + i < x.length; i++) if (x[at + i]) { re[i] = x[at + i]; any = true; } if (!any) continue;
    fft(re, im); for (let i = 0; i < N; i++) { const a = re[i], b = im[i]; re[i] = a * hr[i] - b * hi[i]; im[i] = a * hi[i] + b * hr[i]; } fft(re, im, true);
    const m = Math.min(N, len - at); for (let i = 0; i < m; i++) { L[at + i] += re[i]; R[at + i] += im[i]; }
  }
  return [L, R];
}

// ── 잔향 ── 주파수마다 다르게 사그라지는 잡음 울림. t60은 [[Hz, 초]...], pre 처음 비는 시간, size 첫 반사가 퍼지는 시간
// 왼쪽 소리와 오른쪽 소리가 서로 다른 울림을 타도록 두 쌍을 만든다(.r). 같은 쌍을 뒤집어 쓰면 가운데 소리의 잔향이 모노가 된다.
export function room(o = {}) { const a = roomPair(o); let b; Object.defineProperty(a, 'r', { get: () => b || (b = roomPair({ ...o, seed: (o.seed || 1) + 1000 }).reverse()) }); return a; }
function roomPair({ t60 = [[125, 1.6], [500, 1.5], [2000, 1.1], [8000, .5]], pre = .012, size = .05, er = .5, seed = 1, width = 1, low = 90 } = {}) {
  const r = rng(seed), len = Math.max(...t60.map(b => b[1])) * 1.05 + pre, n = sec(len), out = [new Float32Array(n), new Float32Array(n)], np = sec(pre);
  const bands = []; for (let i = 0; i < t60.length; i++) bands.push({ lo: i ? Math.sqrt(t60[i - 1][0] * t60[i][0]) : 0, hi: i < t60.length - 1 ? Math.sqrt(t60[i][0] * t60[i + 1][0]) : 0, t: t60[i][1] });
  const mid = [];
  for (let c = 0; c < 2; c++) for (const [bi, b] of bands.entries()) {
    let x = gauss(n - np, r); if (b.lo) hp(x, b.lo); if (b.hi) lp(x, b.hi);
    const wd = width * (bi ? 1 : .3); if (c === 0) mid[bi] = copy(x); else if (wd < 1) for (let i = 0; i < x.length; i++) x[i] = x[i] * wd + mid[bi][i] * Math.sqrt(1 - wd * wd); // 낮은 소리의 울림은 가운데로 모은다
    const k = Math.log(.001) / (b.t * SR), nb = size * SR; for (let i = 0; i < x.length; i++) out[c][i + np] += x[i] * Math.exp(k * i) * (i < nb ? .25 + .75 * Math.sin(Math.PI / 2 * i / nb) : 1);
  }
  let e = 0; for (const c of out) for (let i = 0; i < n; i++) e += c[i] * c[i]; const g = Math.SQRT2 / Math.sqrt(e); mul(out[0], g); mul(out[1], g);
  // 첫 반사: 좌우로 번갈아 드문드문
  if (er) for (let i = 0; i < 14; i++) { const t = pre * .5 + size * (.1 + 1.5 * Math.pow(i / 14, 1.3)) + r() * .004, a = er * .34 * Math.pow(.82, i) * r.sign(), c = i & 1, j = sec(t); for (let d = 0; d < 9; d++) if (j + d < n) { const h = a * [.06, .16, .3, .42, .3, .16, .06, .02, 0][d]; out[c][j + d] += h; const j2 = j + d + sec(.0004 + r() * .0001); if (j2 < n) out[1 - c][j2] += h * .45; } }
  for (const c of out) { hp(c, low, .7071); fade(c, 0, .05); }
  return out;
}
// 울림통: 짧은 나무 울림. 악기 소리에 섞어 몸통을 만든다. list = [[Hz, 세기, 초]...]에 촘촘한 높은 모드를 더한다.
export function bodyIR({ list, n = 60, lo = 500, hi = 5000, t = [.05, .012], g = .35, seed = 1, len = .22 }) { const r = rng(seed), m = list.map(([f, a, tt]) => ({ f, a, t: tt, ph: Math.PI / 2 + r.gauss(.4) })); for (let i = 0; i < n; i++) { const f = r.log(lo, hi), u = Math.log(f / lo) / Math.log(hi / lo); m.push({ f, a: g * r.gauss(1) * Math.pow(lo / f, .35), t: lerp(t[0], t[1], u) * r.range(.7, 1.4), ph: r() * TAU }); } const x = modal(sec(len), m); fade(x, 0, .02); let e = 0; for (const v of x) e += v * v; return mul(x, 1 / Math.sqrt(e)); }
export function conv1(x, h, len = x.length) { return convolve(x, [h, h], len)[0]; }

// ── 음량 ── BS.1770 가중
const K1 = [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, .73248077421585], K2 = [1, -2, 1, -1.99004745483398, .99007225036621];
export const kweight = x => run(run(copy(x), K1), K2);
const chans = x => Array.isArray(x) ? x : [x];
// win초 창에서 잰 음량(LUFS 눈금)의 배열
export function loudness(x, win = .4, hop = .1) { const ks = chans(x).map(kweight), n = ks[0].length, W = sec(win), H = sec(hop), o = []; const cum = new Float64Array(n + 1); for (const k of ks) { let s = 0; for (let i = 0; i < n; i++) { s += k[i] * k[i]; cum[i + 1] += s; } } const g = ks.length === 1 ? 1 : 1; for (let i = 0; i === 0 || i + W <= n; i += H) o.push(-.691 + 10 * Math.log10(Math.max(1e-12, g * (cum[Math.min(n, i + W)] - cum[i]) / W))); return o; }
export function lufs(x) { const b = loudness(x, .4, .1), p = l => l.length ? 10 * Math.log10(l.reduce((s, v) => s + Math.pow(10, v / 10), 0) / l.length) : -99; const a = b.filter(v => v > -70), g = p(a) - 10; return p(a.filter(v => v > g)); }
export const loud = (x, win = .1) => Math.max(...loudness(x, win, win / 8)); // 가장 큰 순간
export function truePeak(x) { let m = 0; for (const c of chans(x)) { m = Math.max(m, peak(c)); const o = new Float32Array(8); for (let i = 16; i < c.length - 16; i++) { if (Math.abs(c[i]) < m * .6) continue; for (let p = 1; p < 4; p++) { let s = 0; for (let k = -15; k <= 16; k++) { const t = k - p / 4, w = .5 + .5 * Math.cos(Math.PI * t / 17); s += c[i + k] * (Math.sin(Math.PI * t) / (Math.PI * t)) * w; } if (Math.abs(s) > m) m = Math.abs(s); } } } return m; }

export const EDGES = [0, 120, 300, 700, 1500, 2400, 5000, 9000, 24000];
// 대역별 에너지(%). 귀의 느낌에 가깝게 K 가중을 먼저 건다.
export function spectrum(x, hop = 2048) { const N = 4096, k = kweight(x), sp = new Float64Array(N / 2), win = Float64Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(TAU * i / N)), re = new Float64Array(N), im = new Float64Array(N); for (let at = -N / 2; at < k.length; at += hop) { im.fill(0); let any = 0; for (let i = 0; i < N; i++) { const v = k[at + i] || 0; re[i] = v * win[i]; any += v * v; } if (any < 1e-12) continue; fft(re, im); for (let i = 1; i < N / 2; i++) sp[i] += re[i] * re[i] + im[i] * im[i]; } return sp; }
export function share(sp, edges = EDGES) { const e = new Float64Array(edges.length - 1), n = sp.length; let tot = 0, cen = 0; for (let i = 1; i < n; i++) { const f = i * SR / (n * 2); tot += sp[i]; cen += Math.log2(f) * sp[i]; for (let b = 0; b < e.length; b++) if (f >= edges[b] && f < edges[b + 1]) e[b] += sp[i]; } return { pct: Array.from(e, v => 100 * v / (tot || 1)), cen: Math.pow(2, cen / (tot || 1)) }; }
export const bands = (x, edges = EDGES, hop = 2048) => share(spectrum(x, hop), edges);
// 이중 이차 필터가 f Hz에서 갖는 배율(제곱)
export function gain2([b0, b1, b2, a1, a2], f) { const w = TAU * f / SR, c = Math.cos(w), s = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w), nr = b0 + b1 * c + b2 * c2, ni = -(b1 * s + b2 * s2), dr = 1 + a1 * c + a2 * c2, di = -(a1 * s + a2 * s2); return (nr * nr + ni * ni) / (dr * dr + di * di); }
// 목표로 삼은 대역 비율(%)에 가까워지도록 완만한 이퀄라이저를 건다. 대역마다 최대 max dB까지만 움직인다.
export function balance(x, want, max = 11, times = 7) {
  const G = new Float64Array(8), F = [95, 190, 460, 1020, 1900, 3460, 6700, 10500], Q = [0, 1.15, 1.2, 1.3, 1.7, 1.35, 1.5, 0], use = () => { const y = copy(x); for (let b = 0; b < 8; b++) if (Math.abs(G[b]) > .1) run(y, b === 0 ? bq('ls', 115, .7071, G[b]) : b === 7 ? bq('hs', 9000, .7071, G[b]) : bq('pk', F[b], Q[b], G[b])); return y; };
  let y = x, best = null, be = 1e9; const tot = want.reduce((s, v) => s + v, 0);
  for (let k = 0; k <= times; k++) { const p = bands(y).pct; let err = 0; const e = want.map((w, b) => 10 * Math.log10((w / tot * 100 + .6) / (p[b] + .6))); for (const v of e) err += v * v; if (err < be) { be = err; best = [y, Float64Array.from(G)]; } if (k === times) break; for (let b = 0; b < 8; b++) G[b] = clamp(G[b] + e[b] * .75, -max * 1.4, max); y = use(); }
  return { x: best[0], gain: Array.from(best[1], v => Math.round(v)), err: Math.sqrt(be / 8) };
}

// ── 마무리 ── 앞을 내다보는 리미터(좌우 함께)
export function limit(x, ceil = db(-1.5), look = .004, rel = .09) {
  const cs = chans(x), n = cs[0].length, W = Math.max(2, sec(look)), need = new Float32Array(n + W); need.fill(1); let hot = false;
  for (let i = 0; i < n; i++) { let m = 0; for (const c of cs) m = Math.max(m, Math.abs(c[i])); if (m > ceil) { need[i] = ceil / m; hot = true; } } if (!hot) return x;
  // 창 안의 최솟값(앞쪽 W 표본) → 천천히 돌아오기 → 평균으로 부드럽게
  const mn = new Float32Array(n + W), dq = new Int32Array(n + W); let a = 0, b = 0; for (let i = 0; i < n + W; i++) { while (b > a && need[dq[b - 1]] >= need[i]) b--; dq[b++] = i; if (dq[a] <= i - W) a++; mn[i] = need[dq[a]]; }
  const k = 1 - Math.exp(-1 / (rel * SR)); let g = 1; for (let i = 0; i < mn.length; i++) { g = mn[i] < g ? mn[i] : g + (mn[i] - g) * k; mn[i] = g; }
  let s = 0; const sm = new Float32Array(n); for (let i = 0; i < W; i++) s += mn[i]; for (let i = 0; i < n; i++) { sm[i] = s / W; s += (mn[i + W] ?? 1) - mn[i]; }
  // mn[i]는 i-W+1..i의 최솟값이므로 i..i+W-1의 평균은 i를 덮는다.
  for (const c of cs) for (let i = 0; i < n; i++) c[i] = clamp(c[i] * sm[i], -ceil, ceil);
  return x;
}
// 묶어 주는 압축기(좌우 함께)
export function comp(x, { th = -18, ratio = 2.5, knee = 8, att = .02, rel = .2, make = 0 } = {}) { const cs = chans(x), n = cs[0].length, ka = Math.exp(-1 / (att * SR)), kr = Math.exp(-1 / (rel * SR)); let e = 0, g = 0; const mk = db(make); for (let i = 0; i < n; i++) { let p = 0; for (const c of cs) p += c[i] * c[i]; p /= cs.length; e = e * .9985 + p * .0015; const l = 10 * Math.log10(e + 1e-10), o = l - th; const t = o <= -knee / 2 ? 0 : o >= knee / 2 ? o * (1 - 1 / ratio) : (1 - 1 / ratio) * (o + knee / 2) * (o + knee / 2) / (2 * knee); g = t > g ? t + (g - t) * ka : t + (g - t) * kr; const m = Math.pow(10, -g / 20) * mk; for (const c of cs) c[i] *= m; } return x; }

// ── 스테레오 판 ──
export class Bus {
  constructor(s) { this.n = typeof s === 'number' ? sec(s) : s.n; this.L = new Float32Array(this.n); this.R = new Float32Array(this.n); }
  // pan -1~1(같은 힘), at 초
  add(x, at = 0, g = 1, pan = 0) { const st = Array.isArray(x), a = (clamp(pan, -1, 1) + 1) * Math.PI / 4, gl = Math.cos(a) * g * Math.SQRT2 * (st ? 1 : 1), gr = Math.sin(a) * g * Math.SQRT2; add(this.L, st ? x[0] : x, at, gl); add(this.R, st ? x[1] : x, at, gr); return this; }
  wrap(x, at = 0, g = 1, pan = 0) { const st = Array.isArray(x), a = (clamp(pan, -1, 1) + 1) * Math.PI / 4; addWrap(this.L, st ? x[0] : x, at, Math.cos(a) * g * Math.SQRT2); addWrap(this.R, st ? x[1] : x, at, Math.sin(a) * g * Math.SQRT2); return this; }
  each(fn) { fn(this.L); fn(this.R); return this; }
  mul(g) { mul(this.L, g); mul(this.R, g); return this; }
  // 잔향 더하기. 좌우를 따로 넣어 자리를 지킨다.
  verb(ir, g, dry = 1) { const a = convolve(this.L, ir, this.n), b = convolve(this.R, ir.r || [ir[1], ir[0]], this.n); for (let i = 0; i < this.n; i++) { this.L[i] = this.L[i] * dry + (a[0][i] + b[0][i]) * g * .7071; this.R[i] = this.R[i] * dry + (a[1][i] + b[1][i]) * g * .7071; } return this; }
  get st() { return [this.L, this.R]; }
}
// 반복 재생용 잔향: 끝에서 남은 울림을 앞에 더한다.
export function verbWrap(st, ir, g) { const n = st[0].length, H = ir[0].length, o = [new Float32Array(n), new Float32Array(n)]; [[st[0], ir], [st[1], ir.r || [ir[1], ir[0]]]].forEach(([x, h]) => { const y = convolve(x, h, n + H); for (let c = 0; c < 2; c++) { addWrap(o[c], y[c], 0, g * .7071); } }); for (let c = 0; c < 2; c++) add(st[c], o[c]); return st; }

// ── WAV ── 32비트 실수
export function writeWav(file, x) { const cs = chans(x), n = cs[0].length, k = cs.length, b = Buffer.alloc(44 + n * k * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * k * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(3, 20); b.writeUInt16LE(k, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * k * 4, 28); b.writeUInt16LE(k * 4, 32); b.writeUInt16LE(32, 34); b.write('data', 36); b.writeUInt32LE(n * k * 4, 40); const f = new Float32Array(n * k); for (let i = 0; i < n; i++) for (let c = 0; c < k; c++) f[i * k + c] = cs[c][i]; Buffer.from(f.buffer).copy(b, 44); fs.writeFileSync(file, b); }
