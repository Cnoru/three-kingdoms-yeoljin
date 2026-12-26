// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 땅 그림: 이음매 없는 바닥 그림(1024x1024)을 붓 자국으로 칠한다. 게임은 여기서 무늬만 쓰고 색은 계절마다 season.js의 색으로 물들인다.
//   node tools/art/ground.mjs [이름 ...]      이름을 안 적으면 모두. 결과: assets/tex/g-<이름>.webp, brush.webp, ground.json(고른 색)
//   확인용 그림은 --look 폴더
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { Canvas, rng, noise, fbm, clamp, lerp, smooth, mix, mul, hex, TAU, sheet } from './brush.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, '../../assets/tex'), N = 1024, arg = process.argv.slice(2), look = arg.includes('--look') ? arg[arg.indexOf('--look') + 1] : null, want = arg.filter((a, i) => !a.startsWith('--') && arg[i - 1] !== '--look');
const P = l => l.map(hex), flow = (x, y, s = 0, c = 4) => (fbm(x / N, y / N + s, c, 3) - .5) * 2.6;
// 바탕 붓질: 넓은 획을 겹쳐 얼룩을 만든다
function wash(c, R, pal, n, len, wid, a, ang, o = {}) { for (let i = 0; i < n; i++) { const x = R() * N, y = R() * N, t = ang(x, y, R); c.stroke(x, y, t, R.r(...len), R.r(...wid), mul(R.pick(pal), 1 + R.s() * .06), R.r(...a), { bend: R.s() * .12, dry: .3, taper: .5, soft: 1.6, seed: i * 3 + 1, ...o }); } }
// 풀 포기: 한 밑에서 부챗살로 뻗는 잎들. 화면에서 납작해지므로 세로로 길게 그린다
function tuft(c, R, x, y, n, h, w, dark, lite, a = .9) { for (let k = 0; k < n; k++) { const t = n > 1 ? k / (n - 1) * 2 - 1 : 0, q = t * .62 + R.s() * .2, L = h * (1 - Math.abs(t) * .35) * R.r(.75, 1.15), bx = x + t * w * 1.6 + R.s(), ex = bx + Math.sin(q) * L * .8, ey = y - Math.cos(q) * L; c.blade(bx, y + R.s() * 1.5, ex, ey, w, .5, dark, mix(lite, dark, R() * .35), a, q * L * .16); } }

const T = {
  grass() {
    const R = rng(11), c = new Canvas(N, N, { wrap: true, fill: '#8b8a4a' }), swirl = (x, y, r) => flow(x, y, 0) * 1.1 + r.s() * .5;
    wash(c, R, P(['#7c8145', '#9a9450', '#a79a56', '#86853f', '#74793c', '#a08c4c']), 420, [120, 280], [34, 84], [.25, .5], swirl, { dry: .15 });
    wash(c, R, P(['#6d7539', '#a8a05c', '#b0a35e', '#7f8542', '#948a46', '#b9a765']), 2600, [34, 92], [7, 17], [.3, .62], swirl);
    for (let i = 0; i < 5200; i++) { const x = R() * N, y = R() * N, k = fbm(x / N, y / N, 7, 3); if (R() > smooth(.28, .62, k) * .9 + .12) continue; const d = R() < .5; tuft(c, R, x, y, 3 + R.i(4), R.r(15, 34), R.r(1.7, 2.7), d ? '#5b6430' : '#737a3c', d ? '#8f9148' : R.pick(P(['#b8ae66', '#a9a756', '#c4b673', '#98a04f'])), .85); }
    for (let i = 0; i < 2400; i++) { const x = R() * N, y = R() * N, a = swirl(x, y, R); c.stroke(x, y, a, R.r(8, 26), R.r(1.6, 3.4), R.pick(P(['#c5b878', '#d0c17e', '#5a5f2e', '#6b7034'])), R.r(.4, .8), { dry: .2, taper: .8 }); }
    return c.flatten(150, .8);
  },
  lush() {
    const R = rng(12), c = new Canvas(N, N, { wrap: true, fill: '#55702f' }), swirl = (x, y, r) => flow(x, y, 3) * 1.1 + r.s() * .6;
    wash(c, R, P(['#48662a', '#63803a', '#6e8a3e', '#3f5b27', '#577534', '#7a8f43']), 420, [90, 220], [30, 76], [.3, .55], swirl, { dry: .15 });
    wash(c, R, P(['#3d5826', '#6d8c3f', '#7f9a49', '#4c6a2c', '#5f7f37']), 3000, [22, 60], [6, 15], [.35, .68], swirl);
    for (let i = 0; i < 6400; i++) { const x = R() * N, y = R() * N, k = fbm(x / N, y / N + .4, 8, 3); if (R() > smooth(.25, .6, k) * .95 + .1) continue; const d = R() < .5; tuft(c, R, x, y, 4 + R.i(4), R.r(14, 32), R.r(2, 3.3), d ? '#33501f' : '#46682a', d ? '#678a3a' : R.pick(P(['#8fae52', '#9ab55a', '#7fa045', '#a9bd63'])), .9); }
    // 넓은 잎과 토끼풀
    for (let i = 0; i < 1700; i++) { const x = R() * N, y = R() * N; if (fbm(x / N + .3, y / N, 6, 2) < .52) continue; const q = R.pick(P(['#86a84c', '#6f9340', '#9cb660', '#587a33'])), a = R() * TAU; for (let k = 0; k < 3; k++) c.leaf(x + Math.cos(a + k * 2.1) * 4, y + Math.sin(a + k * 2.1) * 4.6, a + k * 2.1, R.r(8, 13), R.r(5, 8), mul(q, 1 + R.s() * .1), .9, { lite: .16 }); }
    return c.flatten(140, .8);
  },
  dirt() {
    const R = rng(13), c = new Canvas(N, N, { wrap: true, fill: '#a07a52' }), lay = (x, y, r) => flow(x, y, 5, 3) * .55 + r.s() * .28;
    wash(c, R, P(['#94704a', '#ad865c', '#b8925f', '#8a6643', '#a67e50', '#c09b6b']), 460, [140, 320], [30, 80], [.25, .5], lay, { dry: .3 });
    wash(c, R, P(['#83603e', '#b9935f', '#c9a573', '#97704a', '#a98258', '#7b5a3b']), 2600, [22, 74], [8, 22], [.22, .5], (x, y, r) => lay(x, y, r) + r.s() * .5, { dry: .5 });
    for (let i = 0; i < 1100; i++) { const x = R() * N, y = R() * N; c.stroke(x, y, lay(x, y, R) + R.s() * .7, R.r(8, 26), R.r(2, 5), R.pick(P(['#d8b988', '#6c4d32', '#7a583a', '#cfad7a'])), R.r(.3, .6), { dry: .45, taper: .7 }); }
    // 밟힌 자국: 어두운 움푹이와 그 위의 밝은 흙덩이
    for (let i = 0; i < 620; i++) { const x = R() * N, y = R() * N, s = R.r(5, 13); c.blob(x, y + s * .35, s * 1.5, s * .62, R.s() * .4, '#7c5a3a', R.r(.3, .55), { soft: 4, wob: .3, seed: i }); c.blob(x + R.s() * 2, y - s * .3, s * 1.2, s * .36, R.s() * .3, '#cda878', R.r(.35, .6), { soft: 3, wob: .3, seed: i + 7 }); }
    // 잔돌과 그늘
    for (let i = 0; i < 900; i++) { const x = R() * N, y = R() * N, s = R.r(1.6, 4.6) * (R() < .1 ? 1.8 : 1); if (fbm(x / N, y / N + .7, 6, 2) < .47) continue; c.blob(x + s * .5, y + s * .7, s * 1.25, s * .9, 0, '#5f432b', .5, { soft: 2 }); c.blob(x, y, s * 1.15, s * .85, R.s() * .4, R.pick(P(['#b9a285', '#a18a6d', '#c9b494', '#8d765c'])), .95, { shade: .22, wob: .2, seed: i }); }
    // 마른 풀 부스러기
    for (let i = 0; i < 700; i++) { const x = R() * N, y = R() * N, a = R() * TAU, L = R.r(7, 20); c.blade(x, y, x + Math.cos(a) * L, y + Math.sin(a) * L, 1.5, .6, '#8e7c46', '#d3c084', .7, R.s() * 3); }
    return c.flatten(170, .8);
  },
  mud() {
    const R = rng(14), c = new Canvas(N, N, { wrap: true, fill: '#6b5a48' }), lay = (x, y, r) => flow(x, y, 7, 3) * .8 + r.s() * .3;
    wash(c, R, P(['#5c4c3c', '#7a6753', '#66563f', '#82705a', '#4f4135']), 520, [100, 260], [24, 70], [.3, .55], lay, { dry: .1 });
    wash(c, R, P(['#54453a', '#8a7862', '#726049', '#473a30', '#95836a']), 2300, [20, 70], [8, 22], [.3, .6], (x, y, r) => lay(x, y, r) + r.s() * .4, { dry: .25 });
    for (let i = 0; i < 560; i++) { const x = R() * N, y = R() * N; c.stroke(x, y, lay(x, y, R), R.r(10, 44), R.r(1.4, 3.4), R.pick(P(['#b3a48c', '#3c3028', '#a4947a', '#40342b'])), R.r(.35, .7), { dry: .2, taper: .85 }); }
    for (let i = 0; i < 420; i++) { const x = R() * N, y = R() * N, s = R.r(2, 6); c.blob(x + 1, y + s * .6, s * 1.3, s * .8, 0, '#3a2f27', .5, { soft: 2 }); c.blob(x, y, s * 1.2, s * .8, R.s() * .4, R.pick(P(['#8f8472', '#a39883', '#7a6f60'])), .9, { shade: .3, wob: .16, seed: i }); }
    return c.flatten(150, .8);
  },
  snow() {
    const R = rng(15), c = new Canvas(N, N, { wrap: true, fill: '#dfe6ee' }), lay = (x, y, r) => flow(x, y, 9, 3) * .6 + r.s() * .25;
    wash(c, R, P(['#d3dce8', '#e8edf2', '#f2f4f5', '#c9d5e4', '#e2e8ef']), 520, [120, 300], [28, 80], [.3, .55], lay, { dry: .1 });
    wash(c, R, P(['#bfcddf', '#f7f7f5', '#d4deea', '#eef1f4', '#c6d3e3']), 1900, [30, 100], [9, 26], [.25, .5], lay, { dry: .3 });
    for (let i = 0; i < 520; i++) { const x = R() * N, y = R() * N; c.stroke(x, y, lay(x, y, R), R.r(12, 50), R.r(1.4, 3.4), R.pick(P(['#fdfcf8', '#adbdd3', '#b7c5d9', '#ffffff'])), R.r(.35, .75), { dry: .3, taper: .85 }); }
    return c.flatten(170, .8);
  },
  sand() {
    const R = rng(16), c = new Canvas(N, N, { wrap: true, fill: '#cdb07a' }), lay = (x, y, r) => Math.sin(y / N * TAU * 3 + Math.sin(x / N * TAU * 2) * 1.3) * .22 + r.s() * .16;
    wash(c, R, P(['#c0a26c', '#d9be8a', '#c8aa73', '#b99a66', '#e0c897']), 460, [140, 320], [22, 64], [.25, .5], lay, { dry: .2 });
    wash(c, R, P(['#ad8e5b', '#e2cb9a', '#d2b581', '#b7986433'.slice(0, 7), '#ead6a8']), 2200, [40, 140], [4, 12], [.25, .5], lay, { dry: .45 });
    for (let i = 0; i < 1500; i++) { const x = R() * N, y = R() * N, s = R.r(1, 2.8); c.blob(x, y, s * 1.2, s * .9, 0, R.pick(P(['#8f7448', '#f2e2bb', '#a3875a', '#c9bba0'])), .8, { shade: .2 }); }
    for (let i = 0; i < 230; i++) { const x = R() * N, y = R() * N, s = R.r(3, 8); c.blob(x + 1, y + s * .6, s * 1.35, s * .8, 0, '#8a6d44', .5, { soft: 2.4 }); c.blob(x, y, s * 1.25, s * .85, R.s() * .5, R.pick(P(['#b3a68f', '#c9bda6', '#998b75'])), .95, { shade: .3, wob: .14, seed: i }); }
    return c.flatten(160, .8);
  },
  rock() {
    const R = rng(17), c = new Canvas(N, N, { wrap: true, fill: '#8d867b' });
    wash(c, R, P(['#7d776e', '#9c958a', '#a89f91', '#6f6a63', '#918675']), 520, [90, 230], [28, 76], [.35, .6], (x, y, r) => flow(x, y, 11, 3) + (r() < .5 ? .5 : -.4), { dry: .15 });
    // 모난 돌의 면: 위는 밝고 아래는 어둡다
    for (let i = 0; i < 520; i++) { const x = R() * N, y = R() * N, a = -.35 + R.s() * .5, L = R.r(40, 130), W = R.r(16, 46), q = R.pick(P(['#a39a8c', '#8a8379', '#b3a998', '#7c766e', '#978c7a'])); c.stroke(x, y + W * .42, a, L * 1.02, W * .36, '#4c4741', .55, { dry: .1, taper: .35, bend: .04 }); c.stroke(x, y, a, L, W, q, .72, { dry: .22, taper: .3, grain: .2 }); c.stroke(x, y - W * .4, a + R.s() * .05, L * .86, W * .16, '#cfc6b4', .62, { dry: .4, taper: .6 }); }
    for (let i = 0; i < 90; i++) { let x = R() * N, y = R() * N, a = R() * TAU; for (let k = 0; k < 4; k++) { const L = R.r(14, 40), X = x + Math.cos(a) * L, Y = y + Math.sin(a) * L; c.blade(x, y, X, Y, 2.6 - k * .5, 2 - k * .5, '#3f3a35', '#4c4640', .75, R.s() * 5); x = X; y = Y; a += R.s() * .9; } }
    for (let i = 0; i < 1500; i++) { const x = R() * N, y = R() * N; c.stroke(x, y, -.3 + R.s() * .6, R.r(10, 34), R.r(2, 6), R.pick(P(['#c2b9a8', '#625c55', '#a59b8b', '#74806a', '#8a9374'])), R.r(.3, .6), { dry: .5, taper: .6 }); }
    return c.flatten(150, .75);
  },
  forest() {
    const R = rng(18), c = new Canvas(N, N, { wrap: true, fill: '#5e6236' }), any = (x, y, r) => r() * TAU;
    wash(c, R, P(['#4c5530', '#6d6a3a', '#7a6a3c', '#444b2a', '#6a7a3f', '#59502f']), 520, [80, 200], [28, 70], [.3, .55], any, { dry: .2 });
    wash(c, R, P(['#3c4326', '#7d7340', '#6c7c3e', '#8a7743', '#4b5a2e']), 1900, [22, 70], [6, 15], [.3, .6], any);
    // 떨어진 잎: 어두운 것부터 밝은 것까지 겹겹이
    const L = [P(['#3b3a20', '#454d29', '#4c3f25']), P(['#6f6636', '#5e6f37', '#7b5f34', '#66753c']), P(['#a08a4c', '#8d9a50', '#b0934f', '#96683a', '#a7a35c']), P(['#c8ad62', '#b7b869', '#c48f4c', '#d3bd78'])];
    for (let k = 0; k < 4; k++) for (let i = 0; i < [3200, 4200, 2900, 900][k]; i++) { const x = R() * N, y = R() * N; if (R() > smooth(.2, .7, fbm(x / N + k * .2, y / N, 6, 2)) * 1.2) continue; c.leaf(x, y, R() * TAU, R.r(9, 20), R.r(4.5, 9), mul(R.pick(L[k]), 1 + R.s() * .1), .92, { lite: .14, vein: .14 }); }
    for (let i = 0; i < 230; i++) { const x = R() * N, y = R() * N, a = R() * TAU, q = R.r(20, 70); c.blade(x + 1, y + 2, x + Math.cos(a) * q + 1, y + Math.sin(a) * q + 2, 3, 1.4, '#2f2b1a', '#2f2b1a', .5, 3); c.blade(x, y, x + Math.cos(a) * q, y + Math.sin(a) * q, 2.8, 1.2, '#7b5f41', '#9a7d58', .95, 3); }
    for (let i = 0; i < 700; i++) tuft(c, R, R() * N, R() * N, 4 + R.i(3), R.r(12, 26), 2, '#3f5526', R.pick(P(['#7f9a48', '#93a957', '#6c8a3f'])), .9);
    return c.flatten(150, .8);
  },
  // 성 안의 포장길: 고르지 않은 판석. 한 장에 가로 8줄
  paved() {
    const R = rng(19), c = new Canvas(N, N, { wrap: true, fill: '#5c564d' }), rows = 8, H = N / rows; wash(c, R, P(['#514b43', '#686157', '#4a453e']), 300, [60, 160], [16, 40], [.3, .5], (x, y, r) => r.s() * .3);
    for (let j = 0; j < rows; j++) { let x = R() * 90; const end = x + N; while (x < end - 30) { let w = Math.min(R.r(92, 190), end - x); if (end - x - w < 60) w = end - x; const h = H - 7, X = x + w / 2, Y = j * H + H / 2, q = mul(R.pick(P(['#a19684', '#b0a48f', '#958b7b', '#a99a82', '#8d867a', '#b7ab96'])), 1 + R.s() * .05), hw = w / 2 - 3.5, a0 = R.s() * .012;
        for (let k = 0; k < 7; k++) { const yy = Y - h / 2 + (k + .5) * h / 7; c.stroke(X, yy, a0 + R.s() * .015, hw * 2, h / 7 + 5, mul(q, 1 + R.s() * .07), .95, { dry: .05, taper: .05, soft: 1.4, bend: R.s() * .01 }); }
        for (let k = 0; k < 12; k++) c.stroke(X + R.s() * hw * .7, Y + R.s() * h * .36, R.s() * .4, R.r(20, 70), R.r(4, 13), mul(q, R() < .5 ? 1.12 : .86), R.r(.2, .5), { dry: .5 });
        c.stroke(X, Y - h / 2 + 3, a0, hw * 1.9, 5, '#d8cdb6', .6, { dry: .4, taper: .3 }); c.stroke(X - hw + 2.5, Y, TAU / 4, h * .8, 4, '#cfc4ad', .45, { dry: .4, taper: .4 }); c.stroke(X, Y + h / 2 - 3, a0, hw * 1.95, 6, '#5a5147', .55, { dry: .2, taper: .2 }); c.stroke(X + hw - 2.5, Y, TAU / 4, h * .86, 4, '#5f564b', .45, { dry: .2, taper: .3 }); x += w; } }
    for (let i = 0; i < 90; i++) { let x = R() * N, y = R() * N, a = R() * TAU; for (let k = 0; k < 3; k++) { const L = R.r(10, 26), X = x + Math.cos(a) * L, Y = y + Math.sin(a) * L; c.blade(x, y, X, Y, 1.8, 1.2, '#4c453c', '#5d554a', .7, R.s() * 3); x = X; y = Y; a += R.s(); } }
    for (let i = 0; i < 420; i++) { const j = R.i(rows), x = R() * N; tuft(c, R, x, j * H + R.r(-2, 3), 3 + R.i(3), R.r(6, 13), 1.6, '#5a6236', '#98a05a', .8); }
    return c.flatten(200, .6);
  },
  // 밭: 가로로 이어지는 이랑. 한 장에 열두 이랑
  crop() {
    const R = rng(20), c = new Canvas(N, N, { wrap: true, fill: '#7d6340' }), rows = 12, H = N / rows; wash(c, R, P(['#6d5536', '#8c7048', '#5f4a30', '#947850']), 700, [80, 240], [10, 26], [.3, .55], (x, y, r) => r.s() * .05);
    for (let j = 0; j < rows; j++) { const y0 = j * H; for (let i = 0; i < 26; i++) { const x = R() * N; c.stroke(x, y0 + H * .84 + R.s() * 4, R.s() * .03, R.r(50, 130), R.r(12, 20), '#4c3a26', .5, { dry: .2, taper: .3 }); c.stroke(x + 30, y0 + H * .26 + R.s() * 4, R.s() * .03, R.r(50, 130), R.r(8, 15), '#a48558', .5, { dry: .4, taper: .3 }); }
      for (let x = 0; x < N; x += R.r(13, 21)) { const y = y0 + H * .5 + Math.sin(x / N * TAU * 2 + j) * 3 + R.s() * 4, d = R() < .45; tuft(c, R, x, y + 14, 6 + R.i(4), R.r(28, 46), R.r(2.4, 3.8), d ? '#46602a' : '#5b7a34', d ? '#7f9c48' : R.pick(P(['#a4b85e', '#93ad52', '#b9c06c'])), .95); } }
    return c.flatten(220, .5);
  },
};
// 붓결 지도(한 칸짜리): 가운데 .5, 밝은 획과 어두운 획. 땅의 밝기를 흔들고 빛의 층을 비뚤비뚤하게 한다
function brushMap() { const R = rng(31), c = new Canvas(512, 512, { wrap: true, fill: '#808080' }); for (let i = 0; i < 1900; i++) { const v = clamp(.5 + R.g() * .34, .12, .88), big = i < 500, x = R() * 512, y = R() * 512, a = -.5 + (fbm(x / 512, y / 512, 3, 2) - .5) * 2.4 + R.s() * .35; c.stroke(x, y, a, big ? R.r(70, 150) : R.r(22, 78), big ? R.r(16, 34) : R.r(4, 13), [v, v, v], big ? .45 : .62, { dry: .5, taper: .5, bend: R.s() * .14, seed: i, grain: .2 }); } c.flatten(90, 1); let m = 0; for (let i = 0; i < 512 * 512; i++) m += c.d[i * 4]; m = .5 - m / 512 / 512; return c.map(k => [k[0] + m, k[0] + m, k[0] + m]); }

const jf = path.join(OUT, 'ground.json'), J = fs.existsSync(jf) ? JSON.parse(fs.readFileSync(jf, 'utf8')) : { mean: {} }, seen = [];
for (const k of [...Object.keys(T), 'brush']) { if (want.length && !want.includes(k)) continue; const t0 = Date.now(), c = k === 'brush' ? brushMap() : T[k](); if (k === 'brush') c.save(path.join(OUT, 'brush.webp'), { alpha: false, q: 92 }); else { J.mean[k] = c.mean().map(v => +v.toFixed(4)); c.save(path.join(OUT, `g-${k}.webp`), { alpha: false, q: 86 }); } seen.push(c); if (look) c.save(path.join(look, `g-${k}.jpg`.replace('.jpg', '.png')), { alpha: false }); console.log(k, ((Date.now() - t0) / 1000).toFixed(1) + '초', J.mean[k] || ''); }
fs.writeFileSync(jf, JSON.stringify(J, null, 1));
if (look && seen.length > 1) sheet(path.join(look, 'ground-sheet.png'), seen.map(c => c.w > 512 ? c.half() : c), 4);
