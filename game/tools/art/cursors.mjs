// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 마우스 커서 그림을 만든다 → assets/ui/cursor/<이름>-<크기>.png 와 src/ui/cursor.css의 주소 목록(가운데 토막)
//   node tools/art/cursors.mjs <그림판 폴더>        그림판 cur-a.png, cur-b.png(1536x1024, 투명 바탕, 512칸 여섯 개씩)이 있는 폴더
//   node tools/art/cursors.mjs <폴더> --try <파일>   파일로 내보내지 않고 바탕 위에 올린 견본만 만든다(부르는 쪽이 쓴다)
// 크게 그린 그림에서 옅은 빛무리를 걷어 내고, 짙은 테를 화면에서 3px쯤 되게 두른 다음 한 번에 줄인다. 끝(핫스팟)은 줄인 그림에서 다시 잰다.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { read, write, resize, crop, make, over, clamp } from './px.mjs';

export const STEP = { m: 44, l: 56, xl: 72 }, SIZES = [32, 64, 44, 88, 56, 112, 72, 144];      // 32 화면 끝에서 쓰는 것, 설정의 세 크기(보통, 크게, 아주 크게), 그리고 저마다 두 배 화면에 쓸 것
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, '../../assets/ui/cursor'), CSS = path.join(HERE, '../../src/ui/cursor.css');
const INK = [20, 11, 6], C = 512;
// 이름: 그림판, 칸, 끝의 자리('tip' 왼쪽 위 끝, 'mid' 가운데), 그림에 있는 테에 더 두르는 두께(40px일 때 몇 px), 바꾸는 색
const LIST = {
  arrow: { s: 'cur-b', at: [0, 1], hot: 'tip', rim: 1.15, tone: 'bright' },
  hand: { s: 'cur-b', at: [0, 1], hot: 'tip', rim: 1.0, tone: 'shine', halo: 1.35 },
  attack: { s: 'cur-a', at: [2, 0], hot: 'tip', rim: 1.15, tone: 'blood' },
  target: { draw: 'red', hot: 'mid', rim: 1.5 },
  aim: { draw: 'gold', hot: 'mid', rim: 1.5 },
  no: { s: 'cur-a', at: [2, 1], hot: 'mid', rim: 1.3, tone: 'ash' },
  grab: { s: 'cur-b', at: [0, 0], hot: 'mid', rim: 1.3 },
  grabbing: { s: 'cur-b', at: [1, 0], hot: 'mid', rim: 1.3 },
  text: { s: 'cur-b', at: [2, 0], hot: 'mid', rim: 1.6 },
};
const mix = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const TONE = {
  // 보통: 날의 어두운 쪽도 밝은 금빛으로 끌어올린다
  bright: ([r, g, b]) => { const l = (r * .4 + g * .5 + b * .1) / 255, red = r > 90 && g < r * .52; return red ? [Math.min(255, r * 1.16 + 12), g * 1.08 + 6, b * 1.05 + 5] : l < .2 ? [r, g, b] : l < .62 ? mix3([r, g, b], [255, 196, 66], clamp((l - .2) * 1.9, 0, .72)) : mix3([255, 214, 104], [255, 247, 212], clamp((l - .62) * 3.2)); },
  // 누를 수 있는 것: 금빛 날을 거의 흰 금으로. 붉은 보석과 술은 더 선명하게
  shine: ([r, g, b]) => { const l = (r * .4 + g * .5 + b * .1) / 255, red = r > 90 && g < r * .52; return red ? [Math.min(255, r * 1.18 + 14), g * 1.1 + 8, b * 1.05 + 6] : l < .2 ? [r, g, b] : mix3([r, g, b], [255, 250, 226], clamp((l - .2) * 1.5, 0, .86)); },
  blood: ([r, g, b]) => (r > 110 && g < r * .62 ? [Math.min(255, r * 1.12 + 18), g * 1.05, b * 1.0] : [r, g, b]),
  ash: ([r, g, b]) => { const l = (r + g + b) / 765; return l < .2 ? [r, g, b] : [Math.min(255, r * 1.3 + 22), Math.min(255, g * 1.3 + 22), Math.min(255, b * 1.32 + 26)]; },
};
// 과녁은 코드로 그린다. 그려 받은 과녁은 40px에서 수레바퀴처럼 보였다: 굵은 고리를 가로질러 안을 겨누는 네 촉과 가운데 점, 가운데는 비워서 아래의 적이 보인다. 치수는 반지름 1에 대한 것
const SIGHT = { ring: .70, th: .125, tip: .34, base: 1, half: .22, notch: .08, dot: .12 }, PAINT = { red: [[255, 74, 48], [206, 14, 8], [255, 196, 170]], gold: [[255, 222, 118], [214, 136, 26], [255, 250, 220]] };
function sight([hi, lo, edge]) {
  const n = C, v = SIGHT, S = n / 2, aa = 1.2 / S, p = make(n, n), k = d => clamp(.5 - d / aa); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const X = (x + .5) / S - 1, Y = (y + .5) / S - 1, r = Math.hypot(X, Y), q = Math.abs(X) > Math.abs(Y) ? [Math.abs(X), Y * Math.sign(X)] : [Math.abs(Y), -X * Math.sign(Y)], t = (q[0] - v.tip) / (v.base - v.tip), side = (Math.abs(q[1]) - v.half * t) / Math.hypot(1, v.half / (v.base - v.tip));
    const head = Math.max(side, q[0] - (v.base - v.notch * (1 - Math.abs(q[1]) / v.half)), v.tip - q[0]), ring = Math.abs(r - v.ring) - v.th, dot = r - v.dot, aH = k(head), aD = k(dot), a = Math.max(aH, k(ring), aD); if (a <= 0) continue;
    const lit = clamp(.5 - (X + Y) / (2.2 * Math.max(r, .2))), c = aD > .5 ? mix3(lo, hi, clamp(.6 - (X + Y) / v.dot * .5)) : aH > .5 ? mix3(q[1] < 0 ? hi : lo, edge, head > -.028 && q[1] < 0 ? .45 : 0) : mix3(mix3(lo, hi, .25 + .75 * lit), edge, -ring / v.th > .55 ? .22 * lit : 0), i = (y * n + x) * 4;
    for (let j = 0; j < 3; j++) p.d[i + j] = clamp(c[j], 0, 255); p.d[i + 3] = Math.round(a * 255);
  } return p;
}
const box = p => { let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.d[(y * p.w + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return [x0, y0, x1, y1]; };
// 칸에서 꺼내 빛무리를 걷고, 떨어진 부스러기를 지운다
function cell(sheet, [c, r]) {
  const p = crop(sheet, c * C, r * C, C, C), n = C * C, id = new Int32Array(n), size = [0]; for (let i = 0; i < n; i++) { const a = p.d[i * 4 + 3] / 255, k = clamp((a - .55) / .4); p.d[i * 4 + 3] = Math.round(k * 255); if (!k) p.d[i * 4] = p.d[i * 4 + 1] = p.d[i * 4 + 2] = 0; }
  for (let i = 0; i < n; i++) { if (id[i] || p.d[i * 4 + 3] < 40) continue; const k = size.length, q = [i]; id[i] = k; let m = 0; while (q.length) { const j = q.pop(), x = j % C; m++; for (const e of [x ? j - 1 : -1, x < C - 1 ? j + 1 : -1, j - C, j + C]) if (e >= 0 && e < n && !id[e] && p.d[e * 4 + 3] >= 40) { id[e] = k; q.push(e); } } size.push(m); }
  for (let i = 0; i < n; i++) if (id[i] && size[id[i]] < 260 || !id[i] && p.d[i * 4 + 3]) p.d[i * 4 + 3] = 0; const [x0, y0, x1, y1] = box(p); return crop(p, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
}
// 바깥으로 거리 R만큼 짙은 테(와 그 밖의 밝은 테)를 두른다. 구멍 안쪽으로도 두른다
function rim(p, R, halo = 0) {
  const m = Math.ceil(R + halo) + 3, w = p.w + 2 * m, h = p.h + 2 * m, s = crop(p, -m, -m, w, h), d = new Float32Array(w * h).fill(1e9), D = 1.4142; for (let i = 0; i < w * h; i++) if (s.d[i * 4 + 3] > 127) d[i] = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let v = d[i]; if (x) v = Math.min(v, d[i - 1] + 1); if (y) { v = Math.min(v, d[i - w] + 1); if (x) v = Math.min(v, d[i - w - 1] + D); if (x < w - 1) v = Math.min(v, d[i - w + 1] + D); } d[i] = v; }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; let v = d[i]; if (x < w - 1) v = Math.min(v, d[i + 1] + 1); if (y < h - 1) { v = Math.min(v, d[i + w] + 1); if (x < w - 1) v = Math.min(v, d[i + w + 1] + D); if (x) v = Math.min(v, d[i + w - 1] + D); } d[i] = v; }
  const o = make(w, h); for (let i = 0; i < w * h; i++) { const a = clamp(R + .5 - d[i]), g = halo ? clamp(R + halo + .5 - d[i]) : 0, k = a, c = halo ? mix3([255, 238, 176], INK, k) : INK, al = Math.max(a, g); o.d[i * 4] = c[0]; o.d[i * 4 + 1] = c[1]; o.d[i * 4 + 2] = c[2]; o.d[i * 4 + 3] = Math.round(al * 255); } over(o, s, 0, 0); return o;
}
const sheets = {};
export function big(name, dir) {
  const q = LIST[name], p = q.draw ? sight(PAINT[q.draw]) : cell(sheets[q.s] ||= read(path.join(dir, q.s + '.png')), q.at), t = TONE[q.tone]; if (t) for (let i = 0; i < p.d.length; i += 4) if (p.d[i + 3]) { const c = t([p.d[i], p.d[i + 1], p.d[i + 2]]); p.d[i] = clamp(c[0], 0, 255); p.d[i + 1] = clamp(c[1], 0, 255); p.d[i + 2] = clamp(c[2], 0, 255); }
  const u = Math.max(p.w, p.h) / 36, o = rim(p, q.rim * u, (q.halo || 0) * u), [x0, y0, x1, y1] = box(o), w = x1 - x0 + 1, h = y1 - y0 + 1, n = Math.max(w, h), sq = make(n, n); over(sq, crop(o, x0, y0, w, h), q.hot === 'tip' ? 0 : (n - w) >> 1, q.hot === 'tip' ? 0 : (n - h) >> 1); return sq;
}
// 작은 그림을 조금 또렷하게(줄이면 흐려진 만큼만)
function crisp(p, k) { const o = make(p.w, p.h), A = (x, y, c) => { x = clamp(x, 0, p.w - 1); y = clamp(y, 0, p.h - 1); return p.d[(y * p.w + x) * 4 + c]; }; for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const i = (y * p.w + x) * 4, a = p.d[i + 3]; o.d[i + 3] = a; for (let c = 0; c < 3; c++) { let s = 0, n = 0; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (A(x + u, y + v, 3) > 200) { s += A(x + u, y + v, c); n++; } const v = p.d[i + c]; o.d[i + c] = clamp(n && a > 200 ? v + (v - s / n) * k : v, 0, 255); } } return o; }
export function small(b, n) { return crisp(resize(b, n, n), n <= 40 ? .34 : n <= 64 ? .2 : .1); }
// 끝의 자리: 가장 왼쪽 위(x + y가 가장 작은) 또렷한 점에서 조금(44px일 때 한 점) 안쪽. 짙은 테의 끝과 금빛 끝의 사이다
export function hot(name, p) { if (LIST[name].hot === 'mid') return [Math.floor(p.w / 2), Math.floor(p.h / 2)]; let best = 1e9, at = [0, 0]; for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.d[(y * p.w + x) * 4 + 3] > 150 && x + y < best) { best = x + y; at = [x, y]; } const k = Math.round(p.w * .026); return [at[0] + k, at[1] + k]; }
export const names = Object.keys(LIST);

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2]; if (!dir) throw new Error('그림판이 있는 폴더를 적어 주세요'); fs.mkdirSync(OUT, { recursive: true }); const H = {}; let sum = 0;
  for (const n of names) { const b = big(n, dir); H[n] = {}; for (const s of SIZES) { const p = small(b, s); H[n][s] = hot(n, p); sum += write(path.join(OUT, `${n}-${s}.png`), p); } }
  // cursor.css의 주소 목록: 크기마다 [그 크기, 32px]. 창 끝에서는 32px 것이 대신 나온다
  const one = (n, s) => { const a = H[n][s], big2 = s * 2; return `image-set(url(../../assets/ui/cursor/${n}-${s}.png) 1x, url(../../assets/ui/cursor/${n}-${big2}.png) 2x) ${a[0]} ${a[1]}`; }, last = { arrow: 'default', hand: 'pointer', attack: 'crosshair', target: 'crosshair', aim: 'crosshair', no: 'not-allowed', grab: 'grab', grabbing: 'grabbing', text: 'text' };
  const set = s => names.map(n => `  --c-${n}: ${one(n, s)}, ${one(n, 32)}, ${last[n]};`).join('\n'), body = `/* <목록: tools/art/cursors.mjs가 적는다> */\n:root {\n${set(STEP.m)}\n}\n:root[data-cursize='l'] {\n${set(STEP.l)}\n}\n:root[data-cursize='xl'] {\n${set(STEP.xl)}\n}\n/* </목록> */`;
  if (fs.existsSync(CSS)) { const t = fs.readFileSync(CSS, 'utf8'); fs.writeFileSync(CSS, t.replace(/\/\* <목록[\s\S]*?<\/목록> \*\//, () => body)); } else fs.writeFileSync(CSS, body + '\n'); console.log(`커서 ${names.length}가지 × ${SIZES.length}크기, 모두 ${(sum / 1024).toFixed(0)}KB`, JSON.stringify(Object.fromEntries(names.map(n => [n, H[n][STEP.m]]))));
}
