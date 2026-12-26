// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 장면, 첫 화면, 먼 산, 용과 호랑이의 크기와 품질을 맞춘다.
//   node scene.mjs <원본> <결과.webp> --w 1920 --h 1080 [--q 84] [--y .5] [--dark .42]
//     화면을 꽉 채우게 키우거나 줄이고 넘치는 곳을 자른다(--y 0 위를 남김, 1 아래를 남김)
//     --dark .42  왼쪽 42%에 글씨가 올라간다: 그 안의 밝은 곳만 눌러 어둡게 하고, 오른쪽으로 부드럽게 풀어 준다
//   node scene.mjs <원본> <결과.webp> --w 1600 --beast      검은 바탕의 용과 호랑이: 바깥의 검정은 투명하게, 몸 안의 먹선은 그대로 둔다
import path from 'node:path'; import { argv, read, write, crop, resize, sharpen, bleed, clamp, smooth, clearEdge, flat, key } from './px.mjs';
const a = argv(['beast']), [src, dst] = a._; if (!src || !dst) { console.error('쓰는 법: node scene.mjs <원본> <결과.webp> --w 1920 --h 1080 [--q 84] [--dark .42] [--beast]'); process.exit(1); }
const p = read(src), W = +(a.w || 1920), q = +(a.q || (a.beast ? 88 : 84)), warn = [];
if (a.beast && clearEdge(p)) {                                        // 검은 바탕 대신 투명한 바탕으로 왔으면 그 투명도를 그대로 쓴다
  const k = key(p), { w, h, d } = k; let x0 = w, y0 = h, x1 = 0, y1 = 0; for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > 30) { const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < x0) { console.error('그림이 비었어요'); process.exit(2); } if (x1 >= w - 2 || y1 >= h - 2 || y0 <= 1) warn.push('짐승이 그림 끝에 닿았어요(잘렸을 수 있음)'); const g = Math.round(w * .012), c = crop(k, x0 - g, y0 - g, x1 - x0 + 1 + g * 2, y1 - y0 + 1 + g * 2), o = bleed(resize(c, W, c.h * W / c.w), 2);
  const z = write(dst, o, { q }); console.log(`${path.basename(dst)} ${o.w}x${o.h} ${(z / 1024) | 0}KB, 투명 바탕 원본${warn.length ? '  주의: ' + warn.join(', ') : ''}`);
} else if (a.beast) {
  const { w, h, d } = p, N = w * h, v = new Float32Array(N); for (let i = 0; i < N; i++) v[i] = Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
  // 바탕의 검정이 새까맣지 않을 수 있다: 둘레의 밝기를 재서 그만큼 뺀다
  const E = []; for (let x = 0; x < w; x += 2) E.push(v[x], v[(h - 1) * w + x]); for (let y = 0; y < h; y += 2) E.push(v[y * w], v[y * w + w - 1]); E.sort((x, y) => x - y); const base = E[Math.floor(E.length * .9)], lo = base + 8, hi = Math.max(base + 60, 78); if (base > 40) warn.push(`바탕이 검지 않아요(${base | 0})`);
  const out = new Uint8Array(N), S = new Int32Array(N); let t = 0; const push = i => { if (!out[i] && v[i] < hi * .72) { out[i] = 1; S[t++] = i; } }; for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); } for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  const flood = () => { while (t) { const i = S[--t], x = i % w, y = (i / w) | 0; if (x) push(i - 1); if (x < w - 1) push(i + 1); if (y) push(i - w); if (y < h - 1) push(i + w); } }; flood();
  // 몸통이 고리를 이루어 갇힌 넓은 바탕도 바깥으로 본다. 입속처럼 작은 검정은 먹으로 남긴다
  const seen = new Uint8Array(N); for (let s = 0; s < N; s++) { if (seen[s] || out[s] || v[s] >= lo + 6) continue; const L = [s]; seen[s] = 1; for (let k = 0; k < L.length; k++) { const i = L[k], x = i % w, y = (i / w) | 0; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y ? i - w : -1, y < h - 1 ? i + w : -1]) if (j >= 0 && !seen[j] && !out[j] && v[j] < lo + 6) { seen[j] = 1; L.push(j); } } if (L.length > N * .006) for (const i of L) push(i); flood(); }
  // 몸의 줄무늬가 바깥 검정과 이어져 파이지 않게, 좁은 틈은 먹으로 메운다(부풀렸다가 도로 깎기)
  const K = Math.round(w / 200), spread = (on, r) => { let F = [], D = new Uint8Array(N); for (let i = 0; i < N; i++) if (on(i)) { D[i] = 1; F.push(i); } for (let k = 0; k < r; k++) { const G = []; for (const i of F) { const x = i % w, y = (i / w) | 0; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y ? i - w : -1, y < h - 1 ? i + w : -1]) if (j >= 0 && !D[j]) { D[j] = 1; G.push(j); } } F = G; } return D; };
  const fat = spread(i => !out[i], K), far = spread(i => !fat[i], K + 1); for (let i = 0; i < N; i++) if (out[i] && !far[i]) out[i] = 0;
  // 바깥에 닿은 먹선이 몇 화소 남도록: 밝은 몸에서 r화소 안쪽의 검정은 먹으로 친다
  const R = Math.max(2, Math.round(w / 420)), dist = new Uint8Array(N).fill(99); let F = []; for (let i = 0; i < N; i++) if (!out[i]) { dist[i] = 0; F.push(i); } for (let r = 1; r <= R + 1; r++) { const G = []; for (const i of F) { const x = i % w, y = (i / w) | 0; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y ? i - w : -1, y < h - 1 ? i + w : -1]) if (j >= 0 && dist[j] === 99) { dist[j] = r; G.push(j); } } F = G; }
  let x0 = w, y0 = h, x1 = 0, y1 = 0; for (let i = 0; i < N; i++) { const k = i * 4, l = smooth(lo, hi, v[i]); let al = out[i] ? l : 1; if (out[i]) { const ink = dist[i] <= R ? .92 : dist[i] === R + 1 ? .45 : 0; if (l > .02) { const z = clamp(255 / Math.max(v[i], 1) * Math.min(1, v[i] / hi + .15), 1, 3); for (let c = 0; c < 3; c++) d[k + c] = clamp(d[k + c] * z, 0, 255); } if (ink > al) { al = ink; } } d[k + 3] = al * 255 + .5; if (al > .12) { const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  if (x1 < x0) { console.error('그림이 비었어요'); process.exit(2); } if (x1 >= w - 2 || y1 >= h - 2 || y0 <= 1) warn.push('짐승이 그림 끝에 닿았어요(잘렸을 수 있음)'); const g = Math.round(w * .012), c = crop(p, x0 - g, y0 - g, x1 - x0 + 1 + g * 2, y1 - y0 + 1 + g * 2), o = bleed(resize(c, W, c.h * W / c.w), 2);
  const z = write(dst, o, { q }); console.log(`${path.basename(dst)} ${o.w}x${o.h} ${(z / 1024) | 0}KB${warn.length ? '  주의: ' + warn.join(', ') : ''}`);
} else {
  if (flat(p) > .01) warn.push('원본에 투명한 곳이 있어 어두운 색으로 메웠어요'); const H = +(a.h || 1080), s = Math.max(W / p.w, H / p.h), w = W / s, h = H / s; if (w * h / (p.w * p.h) < .86) warn.push(`원본 비율이 달라 ${Math.round((1 - w * h / (p.w * p.h)) * 100)}%를 잘라요(${p.w}x${p.h})`);
  const o = sharpen(resize(crop(p, (p.w - w) / 2, (p.h - h) * +(a.y ?? .5), w, h), W, H), s > 1.05 ? .32 : .12), D = o.d; const lum = i => D[i] * .299 + D[i + 1] * .587 + D[i + 2] * .114;
  const band = (u0, u1, t0, t1) => { const L = []; for (let y = (H * t0) | 0; y < H * t1; y += 3) for (let x = (W * u0) | 0; x < W * u1; x += 3) L.push(lum((y * W + x) * 4)); L.sort((x, y) => x - y); return c => Math.round(L[Math.floor((L.length - 1) * c)]); }; let note = '';
  if (a.dark) { const e = +a.dark, b = band(0, e, 0, 1), was = `${b(.5)}/${b(.98)}`, knee = 34; for (let y = 0; y < H; y++) for (let x = 0; x < W * (e + .10); x++) { const k = 1 - smooth(e - .02, e + .10, x / W); if (k <= 0) continue; const i = (y * W + x) * 4, l = lum(i); if (l <= knee) continue; const n = knee + (l - knee) * .42, f = 1 - k + k * n / l; D[i] *= f; D[i + 1] *= f; D[i + 2] *= f; } const c = band(0, e, 0, 1); note = `, 왼쪽 밝기 ${was} → ${c(.5)}/${c(.98)}`; if (c(.98) > 88) warn.push('왼쪽에 밝은 곳이 남았어요'); }
  for (let i = 3; i < D.length; i += 4) D[i] = 255; const L = band(0, 1, 0, 1), B = band(0, 1, .72, 1), z = write(dst, o, { q, alpha: false }); console.log(`${path.basename(dst)} ${W}x${H} ${(z / 1024) | 0}KB, 밝기 ${L(.05)}/${L(.5)}/${L(.95)}, 아래쪽 ${B(.5)}/${B(.95)}${note}${warn.length ? '  주의: ' + warn.join(', ') : ''}`);
}
