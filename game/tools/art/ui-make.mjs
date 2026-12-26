// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 화면 부품의 그림을 모두 다시 만든다 → assets/ui/*.webp. 크기는 1rem = 21.333px(세로 1440일 때)로 그린다.
//   node tools/art/ui-make.mjs            모두          node tools/art/ui-make.mjs frame btn   고른 것만
//   옻칠 바탕은 CC0 나무 재질에서 만든다: 내려받은 재질이 든 폴더를 환경 변수 STOCK에 적는다(주소는 docs/credits.md)
// 9조각으로 쓰는 그림은 이름 옆에 자르는 자리를 적어 둔다. theme.css의 border-image와 같아야 한다.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { Img, load, ramp, hex, mix, mix3, clamp, step, noise, fbm, path as line, frame, corners, GOLD, BRONZE } from './ui-lib.mjs';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../assets/ui'), STOCK = process.env.STOCK || 'stock', want = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const out = n => path.join(OUT, n + '.webp'), DARK = '#0c0705';

// 나뭇결을 밝기(0~1, 가운데 .5)로. 넓은 얼룩은 덜어 내어 되풀이가 눈에 띄지 않게 한다
function grain(name, n, k = 1) {
  const s = load(`${STOCK}/${name}/color.jpg`, n, n), L = new Float32Array(n * n); let m = 0; for (let i = 0; i < L.length; i++) { L[i] = s[i * 3] * .4 + s[i * 3 + 1] * .45 + s[i * 3 + 2] * .15; m += L[i]; } m /= L.length;
  const wide = new Float32Array(n * n * 9); for (let y = 0; y < n * 3; y++) for (let x = 0; x < n * 3; x++) wide[y * n * 3 + x] = L[(y % n) * n + (x % n)]; Img.blur(wide, n * 3, n * 3, n * .07);
  let v = 0; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; L[i] = L[i] - m - (wide[(y + n) * n * 3 + x + n] - m) * .8; v += L[i] * L[i]; } const sd = Math.sqrt(v / L.length); for (let i = 0; i < L.length; i++) L[i] = .5 + L[i] / sd * .17 * k; return L;
}
let _wood; const wood = () => _wood ||= (() => { const n = 1024, a = grain('polyhaven-smoke-speckled-veneer', n), b = grain('polyhaven-smoked-walnut-veneer', n); return { n, at: (x, y) => { const i = (((y | 0) % n) + n) % n * n + (((x | 0) % n) + n) % n; return clamp(a[i] * .62 + b[(i + 0) % (n * n)] * .38); } }; })();
const LAC = ramp([[0, '#080403'], [.3, '#100806'], [.5, '#180d09'], [.68, '#26140d'], [.85, '#371e14'], [1, '#4c2c1d']]), RED = ramp([[0, '#4a100b'], [.35, '#7c2118'], [.6, '#a43427'], [.82, '#c64a37'], [1, '#df6a50']]);

const make = {
  // 옻칠한 나무. 이어 붙는다
  lacquer() { const w = wood(), n = 1024, im = new Img(n, n); im.each((x, y) => [LAC(.47 + (w.at(x, y) - .5) * .62 + (fbm(x / n * 4, y / n * 6, 9, 3, 4, 6) - .5) * .14), 1]); return im.save(out('lacquer'), { q: 84, alpha: false }); },
  // 창의 금테. 자르는 자리 128, 바깥으로 8px 나간다
  frame() {
    const n = 320, im = new Img(n, n), e = 5;
    im.each((x, y) => { const d = Math.min(x, y, n - x, n - y); return d < 9 ? [hex(DARK), clamp(d + .6)] : [hex('#050201'), .62 * (1 - step(9, 46, d)) ** 1.6]; });
    im.stroke(frame(e, e, n - e, n - e), 2.7); im.stroke(frame(14.5, 14.5, n - 14.5, n - 14.5), .75, { look: 'flat', pal: BRONZE, a: .85, lift: .06 });
    // 모서리 무늬: 두꺼운 ㄱ자 위에, 되돌아 감기는 네모 물결
    const L = line([[e, 100], [e, e], [100, e]]), K = [...line([[22, 84], [22, 22], [84, 22]]), ...line([[84, 22], [84, 38], [52, 38]]), ...line([[22, 84], [38, 84], [38, 52]]), ...line([[38, 52], [38, 38], [52, 38]])], T = [...line([[100, e], [100, 14]]), ...line([[e, 100], [14, 100]])], all = s => corners(s, n, n);
    im.stroke(all([...K]), 5.2, { color: DARK, a: .94 }); im.stroke(all([...L, ...T]), 5.8, { color: DARK }); im.stroke(all([...L, ...T]), 4, { wear: .2 }); im.stroke(all(K), 2.2, { wear: .2 });
    for (const [x, y] of [[53, 53], [n - 53, 53], [53, n - 53], [n - 53, n - 53]]) im.stud(x, y, 6.2);
    return im.save(out('frame'), { lossless: true });
  },
  // 작은 판의 금테(모서리를 따낸 겹선). 자르는 자리 32, 바깥으로 3px 나간다
  edge() { const n = 96, im = new Img(n, n); im.each((x, y) => { const d = Math.min(x, y, n - x, n - y); return [hex('#050201'), .5 * (1 - step(3, 24, d)) ** 1.5 * clamp(d + .5)]; }); im.stroke(frame(3, 3, n - 3, n - 3), 2.9, { color: DARK }); im.stroke(frame(3, 3, n - 3, n - 3), 1.35, { lift: -.04 }); im.stroke(frame(9.5, 9.5, n - 9.5, n - 9.5, 7), .7, { look: 'flat', pal: BRONZE, a: .8 }); return im.save(out('edge'), { lossless: true }); },
  // 문패. 위아래는 통째로, 좌우 72에서 자른다
  plaque() {
    const w = 288, h = 72, im = new Img(w, h), wd = wood(), C = ramp([[0, '#1a0b06'], [.3, '#2c140b'], [.55, '#431f11'], [.8, '#5f2f1a'], [1, '#7a4227']]); im.fill(1, 1, w - 1, h - 1, () => hex(DARK), { n: 9 }); im.fill(5, 5, w - 5, h - 5, (u, v, x, y) => C(clamp(.62 - v * .52 + (wd.at(x * .35 + 300, y * 1.4) - .5) * .5 + .18 * Math.exp(-(((v - .12) / .1) ** 2)))), { n: 9 });
    im.stroke(frame(4.2, 4.2, w - 4.2, h - 4.2, 9), 2.4); im.stroke(frame(11.5, 11.5, w - 11.5, h - 11.5, 9), .8, { look: 'flat', pal: BRONZE, a: .95, lift: .1 }); im.stud(33, h / 2, 8.4); im.stud(w - 33, h / 2, 8.4); return im.save(out('plaque'), { lossless: true });
  },
  // 단추 셋과 가리켰을 때의 빛. 모두 자르는 자리 18
  btn() { const w = 192, h = 60, im = new Img(w, h), wd = wood(), C = ramp([[0, '#100906'], [.3, '#1d120c'], [.55, '#322117'], [.8, '#4b3222'], [1, '#6a4a32']]); im.fill(.5, .5, w - .5, h - .5, () => hex(DARK), { n: 4 }); im.fill(2, 2, w - 2, h - 2, (u, v, x, y) => C(clamp(.7 - v * .36 + (wd.at(x * .4 + 80, y * 1.3 + 420) - .5) * .4 + .22 * Math.exp(-(((v - .07) / .05) ** 2)))), { n: 4 }); im.stroke(frame(2.4, 2.4, w - 2.4, h - 2.4, 4), 1.05, { pal: BRONZE, lift: .02 }); return im.save(out('btn'), { lossless: true }); },
  main() { const w = 192, h = 60, im = new Img(w, h), wd = wood(); im.fill(.5, .5, w - .5, h - .5, () => hex(DARK), { n: 5 }); im.fill(3, 3, w - 3, h - 3, (u, v, x, y) => RED(clamp(.74 - v * .5 + (wd.at(x * .35 + 610, y * 1.2 + 90) - .5) * .3 + .2 * Math.exp(-(((v - .1) / .06) ** 2)))), { n: 5 }); im.stroke(frame(3, 3, w - 3, h - 3, 5), 1.7); im.stroke(frame(8, 8, w - 8, h - 8, 5), .7, { look: 'flat', a: .5, lift: .12 }); return im.save(out('main'), { lossless: true }); },
  // 큰 결정 단추: 금줄이 한 겹 더 있다. 자르는 자리 30
  grand() { const w = 240, h = 100, im = new Img(w, h), wd = wood(); im.fill(.5, .5, w - .5, h - .5, () => hex(DARK), { n: 8 }); im.stroke(frame(4, 4, w - 4, h - 4, 8), 2.6); im.fill(12, 12, w - 12, h - 12, (u, v, x, y) => RED(clamp(.78 - v * .54 + (wd.at(x * .35 + 200, y * 1.1 + 700) - .5) * .3 + .2 * Math.exp(-(((v - .08) / .05) ** 2)))), { n: 6 }); im.stroke(frame(12, 12, w - 12, h - 12, 6), 1.5); im.stroke(frame(17.5, 17.5, w - 17.5, h - 17.5, 6), .7, { look: 'flat', a: .5, lift: .12 }); return im.save(out('grand'), { lossless: true }); },
  // 가리켰을 때 테와 안쪽에 드는 빛. 자르는 자리 24
  hover() { const w = 192, h = 72, im = new Img(w, h), a = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = Math.min(x + .5, y + .5, w - x - .5, h - y - .5); a[y * w + x] = d < 2.4 ? 1 : 0; } Img.blur(a, w, h, 9); im.each((x, y) => { const v = a[(y | 0) * w + (x | 0)]; return [hex('#ffd98a'), clamp(v * 1.15) * .5 + .045]; }); im.stroke(frame(2.4, 2.4, w - 2.4, h - 2.4, 4), 1.35, { lift: .26, wear: .05 }); return im.save(out('hover'), { lossless: true }); },
  // 골랐다는 표시: 밝은 금 겹테, 오른쪽 위에 접힌 붉은 모서리와 금빛 갈매기 표시. 자르는 자리 56, 바깥으로 20px
  picked() {
    const n = 168, m = 20, im = new Img(n, n), a = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = Math.min(x + .5, y + .5, n - x - .5, n - y - .5); a[y * n + x] = Math.abs(d - m) < 2.2 ? 1 : 0; } Img.blur(a, n, n, 9); im.each((x, y) => { const d = Math.min(x, y, n - x, n - y); return [hex('#ffcf73'), clamp(a[(y | 0) * n + (x | 0)] * 2.1) * .66 * clamp(d / 6)]; });
    im.stroke(frame(m, m, n - m, n - m), 3.6, { color: DARK, a: .8 }); im.stroke(frame(m, m, n - m, n - m), 2.1, { lift: .16, wear: .06 }); im.stroke(frame(m + 6, m + 6, n - m - 6, n - m - 6), .8, { look: 'flat', lift: .2, a: .9 });
    const s = 31, X = n - m, Y = m; im.each((x, y) => { const d = (X - x) + (y - Y); if (x > X + .5 || y < Y - .5 || d > s + 3) return null; const cov = clamp(X + .5 - x) * clamp(y - Y + .5), e = (s - d) / 1.414; return e < -2.4 ? null : e < 0 ? [GOLD(.86), cov * clamp(e + 2.4)] : [mix3(hex('#8c2116'), hex('#d8523b'), clamp(.25 + (1 - (y - Y) / s) * .75)), cov]; });
    const seg = (x, y, x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0, t = clamp(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy)); return Math.hypot(x - x0 - dx * t, y - y0 - dy * t); }; im.each((x, y) => { const d = Math.min(seg(x, y, X - 16.5, Y + 9.6, X - 12.2, Y + 14), seg(x, y, X - 12.2, Y + 14, X - 5, Y + 5.4)); return d > 3 ? null : [hex('#fff0c6'), clamp(1.55 - d + .5)]; }, X - s, Y, X, Y + s);
    return im.save(out('picked'), { lossless: true });
  },
  // 밀대의 손잡이: 여섯모 금 조각
  thumb() { const w = 40, h = 56, im = new Img(w, h), sd = (x, y, k) => { const q = Math.abs(x - w / 2), p = Math.abs(y - h / 2); return Math.max(q - (w / 2 - k), p * .52 + q * .86 - (h / 2 - k) * .7); }; im.each((x, y) => { const o = sd(x, y, 1.5), i = sd(x, y, 4.6), c = sd(x, y, 12); if (o > 1) return null; const nx = (x - w / 2) / w, ny = (y - h / 2) / h; return [i > 0 ? hex(DARK) : c > -1.2 && c < 1.2 ? GOLD(.22) : mix3(GOLD(clamp(.66 - nx * .42 - ny * .62 + (i > -2 ? .16 : 0))), GOLD(.5), c < -1.2 ? .55 : 0), clamp(.5 - o)]; }); return im.save(out('thumb'), { lossless: true }); },
  // 번쩍일 때 쓰는 빛무리(하얀 금빛). 자르는 자리 48, 바깥으로 24px
  glow() { const n = 144, im = new Img(n, n), a = new Float32Array(n * n), b = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = Math.min(x + .5, y + .5, n - x - .5, n - y - .5) - 24; a[y * n + x] = Math.abs(d) < 2.4 ? 1 : 0; b[y * n + x] = d > 0 ? 1 : 0; } Img.blur(a, n, n, 16); im.each((x, y) => { const d = Math.min(x, y, n - x, n - y) - 24, i = (y | 0) * n + (x | 0); return [mix3(hex('#ffb648'), hex('#fff3cf'), clamp(1 - Math.abs(d) / 7)), clamp(a[i] * 3.1 + clamp(1.8 - Math.abs(d) * .8) + (d > 0 ? .2 : 0))]; }); return im.save(out('glow'), { q: 92 }); },
  // 퍼지는 고리 둘: 금, 붉은 물결
  ring() { for (const [name, c0, c1, w0] of [['ring', '#ffb44a', '#fff3cd', 7], ['wave', '#a92a1c', '#ff8a5c', 13]]) { const n = 320, im = new Img(n, n), R = n / 2 - 26; im.each((x, y) => { const dx = x - n / 2, dy = y - n / 2, r = Math.hypot(dx, dy), th = Math.atan2(dy, dx), q = r - R + (fbm(Math.cos(th) * 3 + 5, Math.sin(th) * 3 + 5, 4, 3) - .5) * 5, core = Math.exp(-((q / (w0 * .34)) ** 2)), halo = Math.exp(-Math.abs(q) / (w0 * 1.15)) * .5, inn = q < 0 ? Math.exp(q / 44) * .16 : 0; return [mix3(hex(c0), hex(c1), clamp(core * 1.1)), clamp(core * .95 + halo + inn) * clamp((n / 2 - 1 - r) / 10)]; }); im.save(out(name), { q: 90 }); } },
  // 화면 가장자리에 드는 빛(큰 결정). 화면 크기로 늘여 쓴다
  rim() { const w = 384, h = 216, im = new Img(w, h); im.each((x, y) => { const u = Math.min(x, w - x) / w, v = Math.min(y, h - y) / h, d = Math.min(u * 1.25, v), k = Math.exp(-d * 15) * .46 + Math.exp(-d * 62) * .34; return [mix3(hex('#c8431f'), hex('#ffcf7a'), clamp(Math.exp(-d * 30) * 1.1)), clamp(k)]; }); return im.save(out('rim'), { q: 88 }); },
  // 도장과 깃발이 닳은 자리(작은 얼룩). 이어 붙는다
  worn() { const n = 192, im = new Img(n, n); im.each((x, y) => { const a = fbm(x / 6, y / 6, 21, 3, 32), b = fbm(x / 24, y / 24, 8, 2, 8), k = step(.6, .74, a * .72 + b * .4); return [hex('#1c0805'), k * .5]; }); return im.save(out('worn'), { q: 86 }); },
  // 큰 도장에 씌우는 닳은 판(하얀 자리가 남는다)
  stamp() { const n = 256, im = new Img(n, n); im.each((x, y) => { const wob = (fbm(x / 14, y / 14, 3, 3) - .5) * 9, d = Math.min(x, y, n - x, n - y) - 6 + wob, a = fbm(x / 5, y / 5, 31, 3), b = fbm(x / 40, y / 40, 17, 2); return [[1, 1, 1], clamp(d * .8) * (1 - step(.66, .76, a * .78 + b * .34) * .62)]; }); return im.save(out('stamp'), { q: 88 }); },
  // 양피지. 이어 붙는다
  parch() {
    const n = 768, im = new Img(n, n), p = load(`${STOCK}/ambientcg-paper006/color.jpg`, n, n), P = ramp([[0, '#b99a63'], [.25, '#d0b783'], [.5, '#e0cd9f'], [.75, '#eadcb8'], [1, '#f4ead0']]); let m = 0; for (let i = 1; i < p.length; i += 3) m += p[i]; m /= p.length / 3;
    const H = (x, y) => { const r = Math.abs(noise(x / n * 7, y / n * 7, 41, 7) * 2 - 1) * .6 + Math.abs(noise(x / n * 15, y / n * 15, 43, 15) * 2 - 1) * .4; return Math.pow(r, .55); };
    im.each((x, y) => { const s = fbm(x / n * 3, y / n * 3, 5, 5, 3), f = fbm(x / n * 24, y / n * 40, 12, 3, 24, 40), i = ((y | 0) * n + (x | 0)) * 3, e = (H(x + 2, y + 2) - H(x - 2, y - 2)) * .42; return [P(clamp(.62 + (s - .5) * 1.15 + (f - .5) * .3 + (p[i + 1] - m) * 1.5 + e)), 1]; }); return im.save(out('parch'), { q: 86, alpha: false });
  },
  // 양피지의 가장자리: 손으로 자른 듯 조금만 고르지 않고 볕에 바랬다. 자르는 자리 40, 이어 붙인다(round)
  torn() {
    const n = 240, c = 40, im = new Img(n, n), P = ramp([[0, '#6b4c28'], [.1, '#8a6a3e'], [.2, '#bb9c66'], [.5, '#cfb581'], [1, '#e0cd9f']]), q = n - c * 2, wob = (t, s) => (fbm(t / q * 5, s * 3.7, s, 3, 5, 0) - .5) * 2.3 + (noise(t / q * 26, s, s + 9, 26, 0) - .5) * .9;
    im.each((x, y) => { const d = Math.min(x - 5 + wob(y - c, 1), n - x - 5 + wob(y - c, 2), y - 5 + wob(x - c, 3), n - y - 5 + wob(x - c, 4)); if (d < -1) return null; const f = fbm(x / 9, y / 9, 6, 3); return [P(clamp(d / 15 + (f - .5) * .26 * step(1, 5, d))), clamp(d + .5) * (d < 9 ? 1 : 1 - step(9, 36, d))]; }); return im.save(out('torn'), { q: 92 });
  },
  // 첫 화면 차림표의 붉은 붓 띠
  brush() {
    const w = 1024, h = 128, im = new Img(w, h), C = ramp([[0, '#6d160e'], [.4, '#a52a1c'], [.7, '#c8432c'], [1, '#e06a42']]); im.each((x, y) => {
      const u = x / w, v = (y - h / 2 - (noise(u * 3, 1, 5) - .5) * 9) / (h * .41 * (.9 + .16 * noise(u * 7, 2, 8))), hair = noise(u * 5 + 3, v * 19, 11) * .58 + noise(u * 14, v * 47, 12) * .42, rag = 1 + (noise(u * 70, v * 6, 13) - .5) * .07 + (hair - .5) * .26, dry = step(.5, 1, u) * .92 + step(.03, 0, u) * .5, body = step(rag, rag - .09, Math.abs(v)), ink = step(dry * 1.02 - .16, dry * 1.02 + .1, hair + .06), tip = step(0, .012 + .03 * hair, u) * step(1, .9 - .3 * hair, u); return [C(clamp(.36 + hair * .5 - v * .16)), clamp(body * ink * tip)];
    }); return im.save(out('brush'), { q: 90 });
  },
};
for (const [k, f] of Object.entries(make)) if (!want.length || want.includes(k)) { const t = Date.now(), r = f(); console.log(k.padEnd(9), (r ? (fs.statSync(r).size / 1024).toFixed(1) + 'KB' : '').padStart(8), Date.now() - t + 'ms'); }
