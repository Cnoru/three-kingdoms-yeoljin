// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 자홍(또는 초록) 바탕에 여러 물건을 그린 판을 물건마다 하나씩 투명한 그림으로 오려 낸다. 나무, 바위, 풀, 지도의 성에 쓴다.
//   node cutout.mjs <원본> <이름,이름,...> --cols 3 --rows 2 [--out assets/field] [--max 512 | --width 640] [--foot trunk|mass|none] [--json assets/field/field.json] [--back magenta|green] [--check 확인그림.jpg]
//   --max 높이의 한도(더 크면 줄인다, 키우지는 않는다)      --width 결과의 폭(지도의 성)
//   --foot trunk: 줄기 밑동이 그림 아래 한가운데에 오도록 옆을 채운다.  mass: 땅에 닿는 넓은 부분의 가운데
//   이름 자리에 - 를 적으면 그 칸은 버린다.  --json이 있으면 { 이름: { w, h, ax, ay } }를 더해 적는다(ax ay는 발밑의 화소 자리)
import fs from 'node:fs'; import path from 'node:path'; import { argv, read, write, writeAll, key, cells, pad, resize, sharpen, stain, board } from './px.mjs';
const a = argv(), [src, list] = a._; if (!src || !list) { console.error('쓰는 법: node cutout.mjs <원본> <이름,이름,...> --cols n --rows n [--out 폴더] [--max 512 | --width 640] [--foot trunk|mass]'); process.exit(1); }
const names = list.split(','), cols = +(a.cols || 3), rows = +(a.rows || 2), out = a.out || 'assets/field', max = +(a.max || 512), width = +(a.width || 0), foot = a.foot || 'trunk';
const p = read(src), k = key(p, a.back || 'auto'); if (!k.how) { console.error('바탕색을 못 찾았어요: ' + src); process.exit(2); }
const { cells: C, warn } = cells(k, cols, rows), done = [], J = {}, save = [], say = []; if (k.share < .25) warn.push(`바탕이 ${Math.round(k.share * 100)}%뿐이에요(바탕이 고르지 않은 듯)`);
// 땅에 닿는 자리의 가운데(가로)
function footX(q) {
  const { w, h, d } = q, on = (x, y) => d[(y * w + x) * 4 + 3] > 120; let bottom = h - 1; for (; bottom > 0; bottom--) { let n = 0; for (let x = 0; x < w; x++) if (on(x, bottom)) n++; if (n > Math.max(2, w * .01)) break; } if (foot === 'none') return w / 2;
  if (foot === 'mass') { let a0 = w, b0 = 0; for (let y = Math.max(0, Math.floor(bottom - h * .3)); y <= bottom; y++) for (let x = 0; x < w; x++) if (on(x, y)) { if (x < a0) a0 = x; if (x > b0) b0 = x; } return (a0 + b0 + 1) / 2; }
  // 줄기: 바닥에서 3~10% 높이의 줄마다 가장 두꺼운 토막의 가운데. 그 가운데값
  const M = []; for (let y = Math.floor(bottom - h * .10); y <= bottom - h * .025; y++) { let best = 0, at = 0, s = -1; for (let x = 0; x <= w; x++) { const v = x < w && on(x, Math.max(0, y)); if (v && s < 0) s = x; if (!v && s >= 0) { if (x - s > best) { best = x - s; at = (x + s) / 2; } s = -1; } } if (best) M.push(at); } M.sort((u, v) => u - v); return M.length ? M[M.length >> 1] : w / 2;
}
names.forEach((n, i) => {
  let q = C[i]; if (!q || n === '-') return; const s = width ? width / q.w : Math.min(1, max / q.h, max * 1.5 / q.w); if (width && s > 1.02) warn.push(`${n}: 원본이 작아 ${s.toFixed(2)}배로 키웠어요`);
  q = resize(q, q.w * s, q.h * s); if (s < .98) q = sharpen(q, .18); let ax = footX(q); if (!width && foot !== 'none') { const half = Math.ceil(Math.max(ax, q.w - ax)) + 1, x = Math.round(half - ax); q = pad(q, x, 0, half * 2, q.h); ax = half; }
  const st = stain(q, k.how); save.push([path.join(out, n + '.webp'), q, { q: 90 }]); if (st > 40) warn.push(`${n}: 바탕색 물이 ${st}화소 남았어요`); J[n] = { w: q.w, h: q.h, ax: Math.round(ax), ay: q.h }; done.push(q); say.push(`${n} ${q.w}x${q.h} 발밑 ${Math.round(ax)}${st ? ', 물 ' + st : ''}`);
});
(await writeAll(save)).forEach((z, i) => console.log(say[i] + `, ${(z / 1024) | 0}KB`));
if (a.json) { const all = fs.existsSync(a.json) ? JSON.parse(fs.readFileSync(a.json, 'utf8')) : {}; Object.assign(all, J); fs.writeFileSync(a.json, '{\n' + Object.keys(all).sort().map(q => JSON.stringify(q) + ': ' + JSON.stringify(all[q])).join(',\n') + '\n}\n'); }
if (a.check) write(a.check, board(done, Math.min(4, done.length), 380, 380, [122, 138, 88]), { alpha: false });
if (warn.length) console.log('주의: ' + warn.join(' / '));
