// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 아이콘 판(자홍 바탕, 6x4칸)을 256x256 투명 그림으로 나눈다. 싸움터 판(3x3 풍경)은 --cards로 나눈다.
//   node iconsheet.mjs <원본> <이름,이름,...> [--cols 6 --rows 4] [--size 256] [--out assets/icons] [--check 확인그림.jpg]
//   node iconsheet.mjs <원본> <이름,이름,...> --cards 480x270 --cols 3 --rows 3 [--out assets/icons]
//   이름은 왼쪽 위부터 오른쪽으로 읽는 차례. - 를 적으면 그 칸은 버린다.
import path from 'node:path'; import { argv, read, write, writeAll, key, cells, crop, resize, sharpen, pad, stain, board } from './px.mjs';
const a = argv(), [src, list] = a._; if (!src || !list) { console.error('쓰는 법: node iconsheet.mjs <원본> <이름,이름,...> [--cols 6 --rows 4] [--out 폴더] [--cards 480x270]'); process.exit(1); }
const names = list.split(','), cards = a.cards ? a.cards.split('x').map(Number) : null, cols = +(a.cols || (cards ? 3 : 6)), rows = +(a.rows || (cards ? 3 : 4)), S = +(a.size || 256), out = a.out || 'assets/icons', p = read(src), warn = [], done = [], save = [];
if (cards) {
  // 칸 사이의 어두운 줄을 찾는다: 줄이 있어야 할 자리 둘레에서 가장 어두운 곳
  const lum = i => p.d[i * 4] * .299 + p.d[i * 4 + 1] * .587 + p.d[i * 4 + 2] * .114, lineAt = (vert, at) => { const n = vert ? p.w : p.h, m = vert ? p.h : p.w, R = Math.round(n * .025), V = []; for (let i = Math.max(0, at - R); i <= Math.min(n - 1, at + R); i++) { let s = 0; for (let j = 0; j < m; j += 4) s += lum(vert ? j * p.w + i : i * p.w + j); V.push([s / (m / 4), i]); } const lo = Math.min(...V.map(v => v[0])), hi = V.map(v => v[0]).sort((x, y) => x - y)[V.length >> 1], T = V.filter(v => v[0] < lo + (hi - lo) * .5).map(v => v[1]); return hi - lo < 8 ? [at, at] : [Math.min(...T), Math.max(...T)]; };
  const X = [[-1, -1]], Y = [[-1, -1]]; for (let i = 1; i < cols; i++) X.push(lineAt(true, Math.round(p.w * i / cols))); X.push([p.w, p.w]); for (let i = 1; i < rows; i++) Y.push(lineAt(false, Math.round(p.h * i / rows))); Y.push([p.h, p.h]);
  names.forEach((n, i) => { if (n === '-') return; const c = i % cols, r = (i / cols) | 0, g = 5; let x0 = X[c][1] + g, x1 = X[c + 1][0] - g, y0 = Y[r][1] + g, y1 = Y[r + 1][0] - g; const t = cards[0] / cards[1]; let w = x1 - x0, h = y1 - y0; if (w / h > t) { x0 += (w - h * t) / 2; w = h * t; } else { y0 += (h - w / t) / 2; h = w / t; } const q = sharpen(resize(crop(p, x0, y0, w, h), ...cards), .2); for (let k = 3; k < q.d.length; k += 4) q.d[k] = 255; save.push([path.join(out, n + '.webp'), q, { q: 84, alpha: false }]); done.push(q); });
} else {
  const k = key(p, a.back || 'auto'); if (!k.how) { console.error('바탕색을 못 찾았어요: ' + src); process.exit(2); }
  const R = cells(k, cols, rows, { min: 14, dust: .0015 }); warn.push(...R.warn);
  names.forEach((n, i) => {
    let q = R.cells[i]; if (!q || n === '-') return; let area = 0; for (let j = 3; j < q.d.length; j += 4) if (q.d[j] > 120) area++;
    // 크기 맞추기: 테두리가 칸 안에 들어가고, 꽉 찬 네모난 물건은 조금 작게 해서 눈에 보이는 크기를 고르게
    const fit = S * .93 / Math.max(q.w, q.h), even = Math.sqrt(S * S * .50 / area), s = Math.min(fit, Math.max(fit * .86, even)); if (s > 1.6) warn.push(`${n}: 원본이 작아요(${q.w}x${q.h})`);
    q = resize(q, q.w * s, q.h * s); q = sharpen(q, s > 1 ? .3 : .22); q = pad(q, Math.round((S - q.w) / 2), Math.round((S - q.h) / 2), S, S); const st = stain(q, k.how); if (st > 30) warn.push(`${n}: 바탕색 물이 ${st}화소 남았어요`);
    save.push([path.join(out, n + '.webp'), q, { q: 90 }]); done.push(q);
  });
}
const bytes = (await writeAll(save)).reduce((s, v) => s + v, 0);
if (a.check) write(a.check, board(done, cols, cards ? 320 : 150, cards ? 180 : 150), { alpha: false });
console.log(`${done.length}장, 한 장 평균 ${(bytes / Math.max(1, done.length) / 1024).toFixed(1)}KB${warn.length ? '\n주의: ' + warn.join(' / ') : ''}`);
