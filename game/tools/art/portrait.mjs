// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 초상 한 장을 게임에서 쓰는 세 크기로 만든다.
//   node portrait.mjs <원본> <장수id> [--out assets/portraits] [--face x,y,폭] [--flip] [--check 확인그림.jpg]
//   결과: <out>/<id>.webp 720x960, <out>/m/<id>.webp 204x272(얼굴과 어깨), <out>/s/<id>.webp 96x128(얼굴)
//   --face: 720x960으로 다듬은 그림에서 얼굴 한가운데의 자리(폭과 높이에 대한 비율)와 얼굴 폭(폭에 대한 비율). 없으면 .49,.345,.30
//   --flip: 왼쪽을 보고 있는 그림을 뒤집어 오른쪽을 보게 한다(--face는 뒤집기 전의 자리로 적는다)
import path from 'node:path'; import { argv, read, write, writeAll, crop, resize, sharpen, board, clamp, flat } from './px.mjs';
const a = argv(['flip']), [src, id] = a._; if (!src || !id) { console.error('쓰는 법: node portrait.mjs <원본> <장수id> [--out 폴더] [--face x,y,폭] [--check 그림]'); process.exit(1); }
const out = a.out || 'assets/portraits'; let [fx, fy, fw] = a.face ? a.face.split(',').map(Number) : [.49, .345, .30]; const W = 720, H = 960, p = read(src), hole = flat(p);
if (a.flip) { for (let y = 0; y < p.h; y++) for (let l = y * p.w * 4, r = l + (p.w - 1) * 4; l < r; l += 4, r -= 4) for (let k = 0; k < 4; k++) { const t = p.d[l + k]; p.d[l + k] = p.d[r + k]; p.d[r + k] = t; } if (a.face) fx = 1 - fx; }
// 3:4로 자른다. 위(머리)는 남기고, 넓은 그림은 얼굴 쪽으로 옮겨 자른다
let w = p.w, h = p.h, x = 0, y = 0; if (w / h > .751) { w = h * .75; x = clamp(fx * p.w - w / 2, 0, p.w - w); if (a.face) x = clamp((p.w - w) / 2, 0, p.w - w); } else if (w / h < .749) { h = w / .75; y = 0; }
const big = resize(crop(p, x, y, w, h), W, H); for (let i = 3; i < big.d.length; i += 4) big.d[i] = 255;
const cut = (k, at, mw, mh, s) => { const cw = clamp(fw * k, .46, .96) * W, ch = cw * 4 / 3, q = crop(big, clamp(fx * W - cw / 2, 0, W - cw), clamp(fy * H - ch * at, 0, H - ch), cw, ch); return sharpen(resize(q, mw, mh), s); };
const m = cut(2.62, .41, 204, 272, .28), s = cut(2.08, .45, 96, 128, .34), f = d => path.join(out, d, id + '.webp');
const n = await writeAll([[f('s'), s, { q: 88, alpha: false }], [f('m'), m, { q: 87, alpha: false }], [f('.'), big, { q: 85, alpha: false }]]);
// 화면에서 읽히는지 재 본다: 가운데 밝기, 어두운 곳, 모서리
const L = []; for (let i = 0; i < W * H; i += 5) L.push(big.d[i * 4] * .299 + big.d[i * 4 + 1] * .587 + big.d[i * 4 + 2] * .114); L.sort((u, v) => u - v); const pc = q => Math.round(L[Math.floor(L.length * q)]), warn = [];
if (hole > .01) warn.push('원본에 투명한 곳이 있어 어두운 색으로 메웠어요');
if (pc(.5) > 150) warn.push('전체가 밝아요'); if (pc(.5) < 40) warn.push('전체가 어두워요'); if (pc(.05) > 70) warn.push('어두운 곳이 없어요'); if (!(n[0] < n[1] && n[1] < n[2])) warn.push('파일 크기 차례가 이상해요');
if (Math.abs(p.w / p.h - .75) > .09) warn.push(`원본이 3:4가 아니에요(${p.w}x${p.h})`);
if (a.check) { const o = board([big, m, s], 3, 360, 480); write(a.check, o, { alpha: false }); }
console.log(`${id} 720x960 ${(n[2] / 1024) | 0}KB, 204x272 ${(n[1] / 1024) | 0}KB, 96x128 ${(n[0] / 1024).toFixed(1)}KB, 밝기 ${pc(.05)}/${pc(.5)}/${pc(.95)}${warn.length ? '  주의: ' + warn.join(', ') : ''}`);
