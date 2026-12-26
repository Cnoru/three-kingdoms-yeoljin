// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 바위 그림: 평면 여럿으로 깎은 덩어리를 빛에 비춰 보고, 그 색을 붓 자국으로 옮겨 칠한다. 손으로 그린 그림이 들어오기 전의 임시 그림
//   node tools/art/rocks.mjs [--look 폴더]     결과: assets/field/rock-1..8.webp (바닥 가운데가 발밑)
import path from 'node:path'; import { existsSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
import { Canvas, rng, noise, clamp, lerp, smooth, mix, mul, hex, TAU, sheet } from './brush.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, '../../assets/field'), arg = process.argv.slice(2), li = arg.indexOf('--look'), look = li >= 0 ? arg[li + 1] : null;
const P = l => l.map(hex), ramp = (pal, t) => { t = clamp(t) * (pal.length - 1); const i = Math.min(pal.length - 2, Math.floor(t)); return mix(pal[i], pal[i + 1], t - i); };
const PAL = P(['#2b2422', '#463c37', '#665b50', '#877a69', '#a89a82', '#cdbd9c']), norm = v => { const l = Math.hypot(...v); return v.map(q => q / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// 보는 방향: 앞에서 25도 위. x 오른쪽, y 위, z 앞
const pit = .44, F = [0, Math.sin(pit), Math.cos(pit)], Uv = [0, Math.cos(pit), -Math.sin(pit)], LIT = norm([-.55, .72, .28]), RIM = norm([-.4, .7, -.6]);
function make(id, W, H, parts, { moss = .5 } = {}) {
  const R = rng(900 + id), S = parts.map(([x, y, z, rx, ry, rz, n], k) => { const L = []; for (let i = 0; i < n; i++) { const u = R.s() * .95, a = i * 2.39996 + R.s() * .5, h = Math.sqrt(1 - u * u), d = norm([Math.cos(a) * h, Math.abs(u) * .9 - .12, Math.sin(a) * h]); L.push({ n: norm([d[0] / rx, d[1] / ry, d[2] / rz]), d: 0, w: d, k: R() }); } for (const p of L) { const s = [p.w[0] * rx, p.w[1] * ry, p.w[2] * rz]; p.d = dot(p.n, s) * R.r(.8, 1.0) + dot(p.n, [x, y, z]); } return L; });
  // 한 점에서 보이는 면: 볼록한 덩어리마다 시선이 들어가는 평면
  const hit = (px, py) => { let best = null; const o = [px, py * Uv[1], py * Uv[2]]; for (const L of S) { let t0 = -1e9, t1 = 1e9, f = null; for (const p of L) { const a = dot(p.n, F), b = dot(p.n, o) - p.d; if (Math.abs(a) < 1e-6) { if (b > 0) { t0 = 1; t1 = 0; } continue; } const t = -b / a; if (a > 0) { if (t < t1) { t1 = t; f = p; } } else if (t > t0) t0 = t; } if (t1 < t0 || !f) continue; const y = o[1] + F[1] * t1; if (y < 0) continue; if (!best || t1 > best.t) best = { t: t1, f, y, id: S.indexOf(L) * 100 + L.indexOf(f) }; } return best; };
  const w = W * 2, h = H * 2, c = new Canvas(w, h), K = 1 / (w * .42), gx = w / 2, gy = h - 26, M = new Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) M[j * w + i] = hit((i + .5 - gx) * K, (gy - j - .5) * K / Math.cos(pit) * .92);
  const at = (x, y) => { x = Math.floor(x); y = Math.floor(y); return x < 0 || y < 0 || x >= w || y >= h ? null : M[y * w + x]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], slant = v => Math.atan2(-dot(v, Uv), v[0]);
  const shade = (q, x, y) => clamp(.20 + Math.max(0, dot(q.f.n, LIT)) * .55 + Math.max(0, dot(q.f.n, RIM)) * .18 + (q.f.k - .5) * .12 + (noise(x * .02, y * .02 + id) - .5) * .22 - smooth(.4, 0, q.y) * .16, .04, .96), area = M.reduce((a, q) => a + (q ? 1 : 0), 0);
  for (let i = 0; i < w * h; i++) if (M[i]) { const k = i * 4; c.d[k] = PAL[1][0]; c.d[k + 1] = PAL[1][1]; c.d[k + 2] = PAL[1][2]; c.d[k + 3] = 1; }
  const spot = () => { for (let t = 0; t < 40; t++) { const x = R() * w, y = R() * h, q = at(x, y); if (q) return [x, y, q]; } return null; };
  // 면의 결을 따라 획을 얹는다. 다른 면으로 넘어가지 않는다
  for (let pass = 0; pass < 3; pass++) for (let k = 0; k < area / [130, 90, 70][pass]; k++) { const o = spot(); if (!o) break; const [x, y, q] = o, dir = slant([q.f.n[2], -q.f.n[0] * .2, -q.f.n[0]]) + TAU / 4 * (q.f.k > .5 ? 1 : .55) + R.s() * .25, L = [50, 30, 17][pass] * R.r(.7, 1.2), B = [19, 11, 6][pass] * R.r(.7, 1.2), same = p => p && p.id === q.id; let l = L; for (let t = 0; t < 4 && !(same(at(x + Math.cos(dir) * l / 2, y + Math.sin(dir) * l / 2)) && same(at(x - Math.cos(dir) * l / 2, y - Math.sin(dir) * l / 2))); t++) l *= .6; c.stroke(x, y, dir, Math.max(6, l), Math.min(B, l * .8), mul(ramp(PAL, shade(q, x, y) + R.s() * .06), [1 + R.s() * .03, 1, 1 + R.s() * .04]), [.95, .75, .62][pass], { dry: [.1, .35, .55][pass], taper: .3 }); }
  // 모서리: 볕 쪽 모서리는 밝은 선, 덩어리가 겹치는 틈은 어두운 선. 두 면이 만나는 방향을 따라 긋는다
  for (let j = 3; j < h - 3; j++) for (let i = 3; i < w - 3; i++) { if (R() > .16) continue; const q = M[j * w + i]; if (!q) continue; const p = M[j * w + i + 2] || M[(j + 2) * w + i], p2 = M[(j + 2) * w + i], z = p && p.id !== q.id ? p : p2 && p2.id !== q.id ? p2 : null; if (!z) continue; const one = Math.floor(z.id / 100) === Math.floor(q.id / 100), dir = one ? slant(cross(q.f.n, z.f.n)) : TAU / 4 + R.s(), l0 = shade(q, i, j), l1 = shade(z, i, j); if (one && Math.abs(l0 - l1) > .03 && noise(i * .03 + id, j * .03) > .36) c.stroke(i, j, dir, R.r(9, 20), R.r(2, 3.6), ramp(PAL, Math.max(l0, l1) + .15), .34, { dry: .4 }); else if (!one) c.stroke(i + R.s() * 2, j + R.s() * 2, dir, 9, 6, PAL[0], .5, { dry: .1 }); }
  // 하늘 쪽 테두리의 밝은 선, 그리고 매끄러운 바깥 선
  for (let i = 4; i < w - 4; i += 3) for (let j = 4; j < h - 40; j++) if (M[j * w + i] && !M[(j - 1) * w + i]) { let sx = 0, sy = 0; for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; if (at(i + Math.cos(a) * 9, j + Math.sin(a) * 9)) { sx += Math.cos(a); sy += Math.sin(a); } } const dir = Math.atan2(sy, sx) + TAU / 4; if (noise(i * .04, id * 3) > .3) c.stroke(i, j + 3, dir, R.r(10, 22), R.r(2.6, 4.6), PAL[sx < 0 ? 4 : 5], .75, { dry: .3 }); }
  for (let i = 0; i < w * h; i++) if (!M[i]) { c.d[i * 4] = c.d[i * 4 + 1] = c.d[i * 4 + 2] = c.d[i * 4 + 3] = 0; }
  // 금
  for (let k = 0; k < 9; k++) { let x = R.r(.25, .75) * w, y = R.r(.25, .8) * h, a = TAU / 4 + R.s() * .8; for (let s = 0; s < 4; s++) { const L = R.r(12, 34), X = x + Math.cos(a) * L, Y = y + Math.sin(a) * L; if (!at(X, Y) || !at(x, y)) break; c.blade(x, y, X, Y, 3.2 - s * .6, 2.6 - s * .6, PAL[0], PAL[1], .8, R.s() * 4); c.blade(x + 2.4, y + 1, X + 2.4, Y + 1, 1.8, 1, PAL[4], PAL[3], .5, R.s() * 4); x = X; y = Y; a += R.s() * .7; } }
  // 이끼: 위를 보는 면에
  const G = P(['#3f4f28', '#5f7734', '#87994a', '#b0b765']); for (let k = 0; k < area * moss * .02; k++) { const o = spot(); if (!o) break; const [x, y, q] = o; if (q.f.n[1] < .42 || noise(x * .018 + id * 3, y * .022) < .52) continue; c.blob(x, y, R.r(3, 7), R.r(2, 4.4), 0, ramp(G, .2 + R() * .7), .9, { wob: .3, seed: k }); }
  for (let i = 0; i < w * .16; i++) { const x = gx + R.g() * w * .42, hh = R.r(10, 34); if (!at(x, gy - 20)) continue; c.blade(x, gy + 10, x + R.s() * 12, gy + 6 - hh, 3.6, .8, '#46542a', R.pick(P(['#7f8f45', '#a3a657', '#66793a'])), .95, R.s() * 5); }
  return c.half();
}
const L = [
  [320, 300, [[0, .25, 0, .8, .95, .6, 26], [.55, .1, .35, .45, .45, .4, 20], [-.6, .05, .3, .4, .35, .35, 18]]], [360, 230, [[-.1, .1, 0, .85, .55, .55, 26], [.6, .05, .25, .45, .36, .4, 20]]], [300, 220, [[0, .1, 0, .8, .6, .55, 24], [-.55, .02, .4, .36, .28, .3, 16]]], [230, 160, [[0, .06, 0, .85, .5, .6, 22]]],
  [340, 420, [[-.05, .5, -.1, .55, 1.35, .5, 26], [.42, .2, .25, .42, .8, .42, 22], [-.55, .1, .3, .38, .5, .36, 18], [.05, .02, .6, .5, .26, .34, 16]]], [180, 120, [[0, .05, 0, .85, .46, .6, 20]]], [400, 260, [[-.4, .12, 0, .55, .62, .5, 24], [.4, .08, .05, .6, .5, .5, 24], [0, .02, .5, .5, .24, .3, 16]]], [300, 330, [[0, .35, 0, .62, 1.05, .55, 24], [.5, .08, .3, .42, .4, .38, 18]]],
];
const seen = L.map(([w, h, parts], i) => { if (!process.argv.includes('--force') && existsSync(path.join(OUT, `rock-${i + 1}.webp`))) { console.log('rock-' + (i + 1), '이미 있어서 그대로 둬요(--force로 다시 그림)'); return null; } const c = make(i + 1, w, h, parts); c.save(path.join(OUT, `rock-${i + 1}.webp`), { q: 90, bleed: 10 }); console.log('rock-' + (i + 1), c.w + 'x' + c.h); return c; }).filter(Boolean); if (look && seen.length) sheet(path.join(look, 'rocks.png'), seen, 4, '#8f9150');
