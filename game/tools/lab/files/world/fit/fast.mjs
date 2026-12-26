// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 빠른 로지스틱 회귀(성긴 줄, 촐레스키). logitS(F, y, {ridge(n), prior(n)}) F: 이름→값 꼴의 줄들
import { sg, clamp } from './lib.mjs';
function chol(A, n, g) { for (let j = 0; j < n; j++) { for (let k = 0; k < j; k++) { const l = A[j * n + k]; if (l) for (let i = j; i < n; i++) A[i * n + j] -= A[i * n + k] * l; } const d = Math.sqrt(Math.max(1e-12, A[j * n + j])); for (let i = j; i < n; i++) A[i * n + j] /= d; } const x = Float64Array.from(g); for (let i = 0; i < n; i++) { for (let k = 0; k < i; k++) x[i] -= A[i * n + k] * x[k]; x[i] /= A[i * n + i]; } for (let i = n - 1; i >= 0; i--) { for (let k = i + 1; k < n; k++) x[i] -= A[k * n + i] * x[k]; x[i] /= A[i * n + i]; } return x; }
export function logitS(F, y, { ridge = () => 1, prior = () => 0, weight = null, names = null, it = 25, se = false } = {}) {
  names ||= [...new Set(F.flatMap(f => Object.keys(f)))].sort(); const n = names.length, at = new Map(names.map((k, i) => [k, i])), rows = F.map(f => { const I = [], V = []; for (const k in f) { const i = at.get(k); if (i !== undefined && f[k]) { I.push(i); V.push(f[k]); } } return [I, V]; }), lam = names.map(ridge), b0 = names.map(prior), b = Float64Array.from(b0); let H;
  for (let t = 0; t < it; t++) {
    const g = new Float64Array(n); H = new Float64Array(n * n); for (let i = 0; i < n; i++) { g[i] = -lam[i] * (b[i] - b0[i]); H[i * n + i] = lam[i] + 1e-9; }
    for (let r = 0; r < rows.length; r++) { const [I, V] = rows[r]; let z = 0; for (let q = 0; q < I.length; q++) z += b[I[q]] * V[q]; const p = sg(z), w = weight ? weight[r] : 1, e = (y[r] - p) * w, h = Math.max(1e-4, p * (1 - p)) * w; for (let q = 0; q < I.length; q++) { const i = I[q], v = V[q]; g[i] += e * v; for (let s = 0; s < I.length; s++) if (I[s] <= i) H[i * n + I[s]] += h * v * V[s]; } }
    const d = chol(Float64Array.from(H), n, g); let m = 0; for (let i = 0; i < n; i++) { m = Math.max(m, Math.abs(d[i])); b[i] += clamp(d[i], -1.5, 1.5); } if (m < 1e-5) break;
  }
  const B = Object.fromEntries(names.map((k, i) => [k, b[i]])), out = { names, B, z: f => { let z = 0; for (const k in f) z += (B[k] || 0) * f[k]; return z; } };
  if (se) { out.se = {}; names.forEach((k, i) => { const e = new Float64Array(n); e[i] = 1; out.se[k] = Math.sqrt(chol(Float64Array.from(H), n, e)[i]); }); } return out;
}
export function cvS(F, y, key, opt = {}, seeds = 2, folds = 6) { const out = []; for (let s = 0; s < seeds; s++) { const P = Array(F.length), fold = key.map(i => (Math.imul(i + 11, 7919 + s * 104729) >>> 8) % folds); for (let k = 0; k < folds; k++) { const I = fold.map((v, i) => (v === k ? -1 : i)).filter(i => i >= 0), m = logitS(I.map(i => F[i]), I.map(i => y[i]), { ...opt, weight: opt.weight ? I.map(i => opt.weight[i]) : null }); fold.forEach((v, i) => { if (v === k) P[i] = sg(m.z(F[i])); }); } out.push(P); } return out; }
