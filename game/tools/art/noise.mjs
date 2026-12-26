// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 모든 재질이 함께 쓰는 잡음 그림을 만든다: assets/tex/noise.bin (256x256, RGBA, 이어 붙여도 이음매가 없다)
//   node tools/art/noise.mjs
// R 큰 얼룩(구름 그늘), G 중간 얼룩, B 갈라진 금, A 고운 알갱이. 네 가지 모두 값이 0부터 1까지 고르게 퍼져 있다
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const N = 256, out = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../assets/tex/noise.bin');
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const fade = t => t * t * t * (t * (t * 6 - 15) + 10), mix = (a, b, t) => a + (b - a) * t;
function grad(u, v, cells, s) {      // u, v: 0~1. cells 칸마다 되풀이되는 기울기 잡음(-1~1)
  const x = u * cells, y = v * cells, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const g = (i, j) => { const a = hash(((x0 + i) % cells + cells) % cells, ((y0 + j) % cells + cells) % cells, s) * Math.PI * 2; return Math.cos(a) * (fx - i) + Math.sin(a) * (fy - j); };
  return mix(mix(g(0, 0), g(1, 0), fade(fx)), mix(g(0, 1), g(1, 1), fade(fx)), fade(fy)) * 1.5;
}
function layer(cells, oct, gain, seed, ridge) {
  const a = new Float64Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let v = 0, k = 1, c = cells; for (let o = 0; o < oct; o++) { const n = grad(i / N, j / N, c, seed + o * 17); v += (ridge ? .35 - Math.abs(n) : n) * k; k *= gain; c *= 2; } a[j * N + i] = v; }
  let lo = 1 / 0, hi = -1 / 0; for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const rank = new Float64Array(N * N); [...a.keys()].sort((p, q) => a[p] - a[q]).forEach((k, i) => { rank[k] = i / (N * N - 1); });
  return a.map((v, i) => .45 * (v - lo) / (hi - lo) + .55 * rank[i]);
}
const L = [layer(4, 5, .52, 11), layer(7, 5, .55, 47), layer(6, 4, .5, 83, true), layer(32, 2, .6, 131)], b = Buffer.alloc(N * N * 4);
for (let i = 0; i < N * N; i++) for (let k = 0; k < 4; k++) b[i * 4 + k] = Math.round(Math.min(1, Math.max(0, L[k][i])) * 255);
fs.writeFileSync(out, b); const mean = L.map(l => (l.reduce((s, v) => s + v, 0) / l.length).toFixed(3)); console.log(path.relative(process.cwd(), out), b.length, '평균', mean.join(' '));
