// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 보물대로 바뀌는 장수의 모습. 조합마다 그림을 두지 않고 몸, 말, 무기를 따로 그려 두었다가, 싸움을 준비할 때(또는 창을 열 때) 한 번만 겹쳐 그림판 한 장을 만든다.
// 싸우는 동안에는 보통 그림판과 똑같으므로 따로 드는 비용이 없다.
//   wear(id, items)                     지닌 보물로 정한 모습 { weapon, horse } 또는 null(처음 그림 그대로). items는 보물 이름(id)들
//   await dress(sheets, w, look, coat)  겹친 그림판을 만들어 올린다(chars/index.js의 addOfficer가 부른다). w는 who()가 준 { sheet, tint }, coat는 ride(sheet)
//   rider(id, items, color)             천하 화면에 세우는 말 탄 모습(요소). el.wear(items, 다른 장수, 그 세력의 색)로 갈아입힌다. 크기는 글자 크기로 정한다(그림판의 100점이 1em)
//   await figure(id, items, color)      그 그림 한 장(canvas, 선 키 250점). color는 세력의 색(붉은 천을 물들인다)
//   compose(src, look, opt)             겹치는 셈만 한다. 화면이 없어도(node) 돈다
// 조각(assets/sprites): <그림판>-bare.webp 무기를 지운 몸 · <그림판>-horse.webp 말의 밝기와 앞에 둘 곳 · gear/<무기>.webp · gear.json 칸마다 쥐는 손과 방향
import { OFFICER } from '../../data/officers.js';
import { ITEMS } from '../../data/world.js';
import { who, ride } from './who.js';
import { ASSETS } from '../../root.js';

const ITEM = Object.fromEntries(ITEMS.map(i => [i.id, i])), DRAWN = id => id !== 'zhaoyun' && id !== 'caohong';   // 조운의 그림은 창을 들고 있고, 조홍은 제 그림이 없다
const PLAIN = { halberd: 'spear', snake: 'spear', spear: 'spear', glaive: 'glaive', axe: 'glaive', bow: 'bow' }, might = i => (i.str || 0) + (i.lead || 0) * .6 + ((i.skill || 1) - 1) * 30, swift = i => (i.speed || 1) + ((i.hp || 1) - 1) * .3;
const best = (L, kind, by) => L.filter(i => i?.kind === kind).sort((a, b) => by(b) - by(a))[0]?.id ?? null;
// 무엇을 들고 무엇을 탄 모습인가. 처음부터 지닌 보물은 그림에 이미 있으므로 그대로 두고, 그것을 남에게 주면 보통 무기와 보통 말이 된다
export function wear(id, items) {
  if (!OFFICER[id] || !items) return null; const L = items.map(i => ITEM[typeof i === 'string' ? i : i?.id]).filter(Boolean), first = k => ITEMS.find(i => i.at === id && i.kind === k)?.id ?? null, w = best(L, 'weapon', might), h = best(L, 'horse', swift), w0 = first('weapon'), h0 = first('horse');
  const weapon = w ? (w === w0 ? null : w) : w0 && DRAWN(id) ? PLAIN[OFFICER[id].weapon] || 'sword' : null, horse = h ? (h === h0 && DRAWN(id) ? null : h) : h0 && DRAWN(id) ? 'plain' : null; return weapon || horse ? { weapon, horse } : null;
}
export const lookKey = l => l ? `+${l.weapon || ''}+${l.horse || ''}` : '';
export const shoots = items => (items || []).some(i => (i?.id || i) === 'manseok');   // 활이 손에 보이면 쏜다

// ── 빛깔
// 말의 빛깔. 밝기 0(먹선)부터 1(흰 빛)까지 아홉 단. coat 몸, mane 갈기와 꼬리와 발목
const hex = s => s.split(' ').map(h => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]);
export const HORSE = {
  jeokto:    { coat: hex('1a0f0b 34180f 5a2a18 7a3a20 97492a af5a35 c87446 dd9566 f0bd94'), mane: hex('120d0c 1c1514 28201e 352b28 423632 53453f 6a5a52 8a786e b09e92') },
  jeolyeong: { coat: hex('0c0b0d 15151a 1f2026 2a2c34 363944 474c5a 616879 8890a2 b9c0ce'), mane: hex('0a090b 111115 18191e 212329 2b2e36 3a3e49 525764 757b8a a3a9b6') },
  jeokro:    { coat: hex('241a12 4c3d2e 857360 b3a18b d3c4ae e4d8c5 efe6d7 f7f1e7 fffdf8'), mane: hex('2a1f15 5a4935 94805f bda987 d8c7a6 e8dabd f2e8d1 f9f2e2 fffcf4') },
  johwang:   { coat: hex('1f130a 45290f 7a4d1c a36b28 c58838 d9a04c e8b968 f3d28d fbe9bd'), mane: hex('2a2016 5c4c38 978468 c0ae91 dccdb3 ebdfc9 f4ebda faf5ea fffdf8') },
  daewan:    { coat: hex('190d08 361b0e 5e3118 834724 a55e33 bf7644 d79460 e9b586 f7d9b8'), mane: hex('0f0b09 191210 251b17 32261f 3f3128 514036 6b574a 8d786a b5a294') },
  plain:     { coat: hex('17100b 2d1d12 4c3320 674629 805a37 987049 b38c63 cda985 e6cbae'), mane: hex('100c0a 1a1411 261e19 332922 40342c 514439 695a4d 897969 ad9d8d') },
};
const shade = (R, v, o) => { const f = Math.max(0, Math.min(7.999, v * 8)), i = f | 0, t = f - i, a = R[i], b = R[i + 1]; o[0] = a[0] + (b[0] - a[0]) * t; o[1] = a[1] + (b[1] - a[1]) * t; o[2] = a[2] + (b[2] - a[2]) * t; return o; };
// 그림의 색을 전투 화면의 셰이더(figure.js)와 같은 셈으로 바꾼다. 붉은 천 고르기, 같은 그림을 나눠 쓰는 장수의 빛깔
const LIN = new Float32Array(256), SRGB = v => (v <= 0 ? 0 : v >= 1 ? 255 : (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055) * 255), step = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); }; for (let i = 0; i < 256; i++) { const v = i / 255; LIN[i] = v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }
export function cloth(r, g, b) { const R = Math.sqrt(r), G = Math.sqrt(g), B = Math.sqrt(b); if (R < G || R < B) return 0; const d = Math.max(R - Math.min(G, B), 1e-3), S = d / Math.max(R, 1e-3), k = (G - B) / d * 60 + Math.max(0, .78 - S) * 30; return step(16.5, 12, k) * step(-30, -18, k) * step(.3, .44, S) * step(.003, .014, r); }
function bake(d, tint, [x, y, z]) { for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 4) continue; const r = LIN[d[i]], g = LIN[d[i + 1]], b = LIN[d[i + 2]], hi = Math.sqrt(r), lo = Math.sqrt(Math.min(g, b)), S = Math.max(hi - lo, 1e-3) / Math.max(hi, 1e-3), G = step(.36, .2, S), B = (1 - G) * step(z, z - .14, hi), k = (1 - cloth(r, g, b)) * (G * x + B * y) * (tint[3] ?? 1); if (k < .01) continue; const l = 3 * (r * .3 + g * .55 + b * .15); d[i] = SRGB(r + (tint[0] * l - r) * k); d[i + 1] = SRGB(g + (tint[1] * l - g) * k); d[i + 2] = SRGB(b + (tint[2] * l - b) * k); } }
export function dye(d, [r1, g1, b1], red) { const u = 1 / (red || .34); for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 4) continue; const r = LIN[d[i]], g = LIN[d[i + 1]], b = LIN[d[i + 2]], m = cloth(r, g, b); if (m < .01) continue; const v = r * u, k = (v < 1 ? v ** 1.45 : 1 + .35 * (v - 1)) * .64, h = step(.95, 1.8, v), f = c => c * k * 1.28 + (c * .3 + .03) * h; d[i] = SRGB(r + (f(r1) - r) * m); d[i + 1] = SRGB(g + (f(g1) - g) * m); d[i + 2] = SRGB(b + (f(b1) - b) * m); } }

// ── 겹치기
// 새 그림판의 칸은 옆으로 64, 위로 110 넓다. 긴 무기가 잘리지 않는다
export const PX = 64, PT = 110; const RAD = Math.PI / 180, Q = .5, INK = [26, 18, 13];
// 무기 한 자루를 칸 하나에 그린다. at: { x, y 쥔 손, a 날 쪽 각도(도, 아래가 +), back, fore 손에서 두 끝까지, s0, s1 몸 앞으로 지나는 범위(손에서 잰 거리), draw 당긴 거리 }
function arm(out, W, H, X0, Y0, M, at, front, big = 1) {
  const q = Q * big, c = Math.cos(at.a * RAD), s = Math.sin(at.a * RAD), flip = c < -.15 ? -1 : 1, pole = M.kind === 'pole', bow = M.kind === 'bow', t0 = pole ? -at.back : bow ? -(at.draw || M.x * q) - 4 : -M.grip * q, t1 = pole ? at.fore : bow ? (M.w - M.x) * q : (M.w - M.grip) * q, d0 = -M.y * q, d1 = (M.h - M.y) * q;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const t of [t0, t1]) for (const e of [d0, d1]) { const x = at.x + c * t - s * e * flip, y = at.y + s * t + c * e * flip; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  x0 = Math.max(0, Math.floor(x0) - 3); y0 = Math.max(0, Math.floor(y0) - 3); x1 = Math.min(W - 1, Math.ceil(x1) + 3); y1 = Math.min(H - 1, Math.ceil(y1) + 3); const w = x1 - x0 + 1, h = y1 - y0 + 1; if (w < 3 || h < 3) return; const B = new Float32Array(w * h * 5), S = M.d;
  const headT = pole ? t1 - (M.w - M.head) * q : 0, capT = pole ? t0 + M.cap * q : 0, pull = bow && at.draw ? at.draw / ((M.x - 14) * q) : 1;
  // 그림에서 한 점 읽기(네 점 사이를 고르게). 색에는 투명도를 곱해 둔다
  const tex = (u, v, o) => { u -= .5; v -= .5; const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j; o[0] = o[1] = o[2] = o[3] = 0; for (let n = 0; n < 4; n++) { const X = i + (n & 1), Y = j + (n >> 1); if (X < 0 || Y < 0 || X >= M.w || Y >= M.h) continue; const p = (Y * M.w + X) * 4, k = (n & 1 ? f : 1 - f) * (n >> 1 ? g : 1 - g) * S[p + 3] / 255; o[0] += S[p] * k; o[1] += S[p + 1] * k; o[2] += S[p + 2] * k; o[3] += k; } return o; }, z = [0, 0, 0, 0];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let r = 0, g = 0, b = 0, a = 0, tm = 0; for (let n = 0; n < 4; n++) { const px = x0 + x + .25 + (n & 1) * .5 - at.x, py = y0 + y + .25 + (n >> 1) * .5 - at.y, t = px * c + py * s, e = (-px * s + py * c) * flip; tm += t / 4; if (t < t0 || t > t1) continue;
      const u = pole ? (t >= headT ? M.w - (t1 - t) / q : t <= capT ? (t - t0) / q : M.cap + (t - capT) / Math.max(1, headT - capT) * (M.head - M.cap)) : bow ? M.x + (t < 0 ? t / pull : t) / q : M.grip + t / q; tex(u, M.y + e / q, z); r += z[0]; g += z[1]; b += z[2]; a += z[3]; } const p = (y * w + x) * 5; B[p] = r / 4; B[p + 1] = g / 4; B[p + 2] = b / 4; B[p + 3] = a / 4; B[p + 4] = tm; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = (y * w + x) * 5, a = B[p + 3]; let k = a; if (a < .98) { const n = (i, j, f) => { if (i >= 0 && j >= 0 && i < w && j < h) k = Math.max(k, B[(j * w + i) * 5 + 3] * f); }; n(x - 1, y, .82); n(x + 1, y, .82); n(x, y - 1, .82); n(x, y + 1, .82); n(x - 1, y - 1, .5); n(x + 1, y - 1, .5); n(x - 1, y + 1, .5); n(x + 1, y + 1, .5); } if (k < .01) continue;
    const ink = k - a, R = B[p] + INK[0] * ink, G = B[p + 1] + INK[1] * ink, D = B[p + 2] + INK[2] * ink, t = B[p + 4], X = x0 + x, Y = y0 + y; let v = at.s0 === undefined ? 1 : Math.max(0, Math.min(1, t - at.s0 + .5)) * Math.max(0, Math.min(1, at.s1 - t + .5)); const fx = X - PX, fy = Y - PT; if (v > 0 && front && fx >= 0 && fy >= 0 && fx < 512 && fy < 340) v *= 1 - front[fy * 512 + fx];
    const i = ((Y0 + Y) * out.w + X0 + X) * 4, d = out.d, A = d[i + 3] / 255, k1 = k * v, k2 = k * (1 - v), o = k1 + (1 - k1) * (A + (1 - A) * k2); if (o < .004) continue; const mix = (n, w) => (w * v + (1 - k1) * (d[i + n] * A + (1 - A) * w * (1 - v))) / o; d[i] = mix(0, R); d[i + 1] = mix(1, G); d[i + 2] = mix(2, D); d[i + 3] = o * 255; }
}
// src: { bare, orig, horse: 그림판의 점(1536x1020 RGBA), row 그림판의 줄(sheets.json), pose gear.json의 줄, arms { 이름: { w, h, d, …재어 둔 값 } }, tint, coat }
// opt.cells: 겹칠 칸(주지 않으면 모두). 반환 { w, h, d, cols, rows, cw, ch, ax, ay, body, box, hand, … } sheets.json의 한 줄과 같은 이름을 쓴다
export function compose(src, look, { cells } = {}) {
  const { row, pose, arms } = src, L = cells || Array.from({ length: 9 }, (_, i) => i), cols = Math.min(3, L.length), rows = Math.ceil(L.length / cols), cw = row.cw + PX * 2, ch = row.ch + PT, w = cw * cols, h = ch * rows, d = new Uint8ClampedArray(w * h * 4), out = { w, h, d }, box = [], wp = look.weapon && arms[look.weapon], sw = row.cw * row.cols; let hand = row.hand && [row.hand[0] + PX, row.hand[1] + PT]; const rgb = [0, 0, 0], rg2 = [0, 0, 0];
  L.forEach((k, n) => {
    const X0 = n % cols * cw, Y0 = (n / cols | 0) * ch, sx = k % row.cols * row.cw, sy = (k / row.cols | 0) * row.ch, P = pose?.cells?.[k] || {}, keep = !wp || wp.kind !== 'bow' && pose?.kind === 'bow' && (k === 3 || k === 4), body = keep ? src.orig || src.bare : src.bare, front = new Float32Array(row.cw * row.ch), H = look.horse && HORSE[look.horse];   // 활 든 장수에게 칼을 주어도 쏘는 두 칸은 활 그대로다
    const cell = new Uint8ClampedArray(row.cw * row.ch * 4); for (let y = 0; y < row.ch; y++) cell.set(body.subarray(((sy + y) * sw + sx) * 4, ((sy + y) * sw + sx + row.cw) * 4), y * row.cw * 4); if (src.tint) bake(cell, src.tint, src.coat);
    if (src.horse) for (let y = 0; y < row.ch; y++) for (let x = 0; x < row.cw; x++) { const i = ((sy + y) * sw + sx + x) * 4, a = src.horse[i + 3]; if (a < 100) continue; const p = y * row.cw + x, j = p * 4; if (a < 175) { front[p] = src.horse[i] / 255; continue; } if (a > 230) { const f = src.horse[i + 2], left = keep && f > 7 && f < 96 ? (f - 8) / 80 : 0; if (f > 95) front[p] = f / 255; if (!H || left > .97) continue; const v = src.horse[i] / 255, m = src.horse[i + 1] / 255; shade(H.coat, v, rgb); if (m > 0) { shade(H.mane, v, rg2); for (let c = 0; c < 3; c++) rgb[c] += (rg2[c] - rgb[c]) * m; } for (let c = 0; c < 3; c++) cell[j + c] = rgb[c] + (cell[j + c] - rgb[c]) * left; cell[j + 3] = Math.max(cell[j + 3], 250); } else if (H) { cell[j] = src.horse[i]; cell[j + 1] = src.horse[i + 1]; cell[j + 2] = src.horse[i + 2]; } }
    for (let y = 0; y < row.ch; y++) d.set(cell.subarray(y * row.cw * 4, (y + 1) * row.cw * 4), ((Y0 + PT + y) * w + X0 + PX) * 4);
    if (!keep) { const put = (M, v, more) => v && M && arm(out, cw, ch, X0, Y0, M, { x: v[0] + PX, y: v[1] + PT, a: v[2], ...more }, front);
      if (wp.kind === 'pole') { const p = P.p; if (p) { const f = k < 3 ? Math.min(wp.fwd || 0, Math.max(0, p[3] - 60)) : 0; put(wp, p, { back: p[3] - f, fore: p[4] + f, s0: p[5], s1: p[6] }); if (k === 4) hand = [p[0] + PX + Math.cos(p[2] * RAD) * p[4], p[1] + PT + Math.sin(p[2] * RAD) * p[4]]; } }
      else if (wp.kind === 'bow') { const b = P.w; if (k === 5) put(arms.sword, P.s);   // 가까이서 벨 때는 활이 아니라 허리의 칼을 뽑는다
         if (b) put(b[3] ? arms[look.weapon + '-draw'] : wp, b, { draw: b[3] || 0, ...(b[4] ? { s0: 1e4, s1: 1e4 } : null) }); if (k === 4 && b) hand = [b[0] + PX + 30, b[1] + PT]; }
      else { if (look.weapon === 'ssanggo') put(wp, P.t, P.t?.[3] ? { s0: 1e4, s1: 1e4 } : null); put(wp, P.s); const s = P.s; if (k === 4 && s) hand = [s[0] + PX + Math.cos(s[2] * RAD) * (wp.w - wp.grip) * Q, s[1] + PT + Math.sin(s[2] * RAD) * (wp.w - wp.grip) * Q]; } }
    let x0 = cw, y0 = ch, x1 = 0, y1 = 0; for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (d[((Y0 + y) * w + X0 + x) * 4 + 3] > 90) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; } box.push([x0, y0, x1, y1]);
  });
  return { ...out, kind: row.kind, cols, rows, cw, ch, ax: row.ax + PX, ay: row.ay + PT, body: row.body, box, off: L.map(k => row.off?.[k] || 0), hand: hand || [cw - 20, ch / 2], red: row.red, ...(wp ? null : { cut: row.cut }) };   // cut: 원본에서 무기가 잘린 칸. 말만 바꿨으면 그대로 피해 쓰고, 무기를 바꿨으면 온전하다
}

// ── 화면에서 쓰기
const memo = new Map(), once = (k, f) => { let p = memo.get(k); if (!p) { memo.set(k, p = f()); p.catch(() => memo.delete(k)); } return p; };
async function pixels(url, one) { const q = await fetch(url, { cache: 'no-cache' }); if (!q.ok) throw new Error(url + ' ' + q.status); const im = await createImageBitmap(await q.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = one?.[0] || im.width; c.height = one?.[1] || im.height; g.drawImage(im, 0, 0); im.close?.(); return { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; }
// 창에서 여러 보물을 짚어 볼 때 같은 몸을 다시 읽지 않게, 한 칸짜리 그림은 최근 것 열두 장을 들고 있는다
const near = new Map(), peek = (url, one) => { if (!one) return pixels(url); let p = near.get(url); if (!p) { near.set(url, p = pixels(url, one)); p.catch(() => near.delete(url)); if (near.size > 12) near.delete(near.keys().next().value); } return p; };
const DIR = ASSETS + 'sprites/', book = () => once('book', async () => { const q = await fetch(DIR + 'gear.json', { cache: 'no-cache' }); if (!q.ok) throw new Error('gear.json ' + q.status); return q.json(); });
async function parts(sheet, look, one) {
  const J = await book(), ids = !look.weapon ? [] : J.arms[look.weapon + '-draw'] ? [look.weapon, look.weapon + '-draw', 'sword'] : [look.weapon], pose = J.sheets[sheet]; if (!pose || ids.some(i => !J.arms[i])) throw new Error('조각이 없어요: ' + sheet);
  const [bare, orig, horse, ...A] = await Promise.all([look.weapon ? peek(DIR + sheet + '-bare.webp', one) : null, !look.weapon || pose.kind === 'bow' ? peek(DIR + sheet + '.webp', one) : null, peek(DIR + sheet + '-horse.webp', one), ...ids.map(i => once('arm ' + i, () => pixels(`${DIR}gear/${i}.webp`)))]);
  return { bare: (bare || orig).d, orig: orig?.d, horse: horse.d, pose, arms: Object.fromEntries(ids.map((i, n) => [i, { ...J.arms[i], ...A[n] }])) };
}
// 겹친 그림판을 만든다. 조각을 못 읽으면 null(부르는 쪽이 원래 그림판을 쓴다. 싸움은 언제나 열린다)
export async function dress(sheets, w, look, coat) {
  const name = w.sheet + lookKey(look) + (w.tint ? '~' + w.tint.map(v => v.toFixed(3)).join() : ''); if (sheets.has(name)) return sheets.load(name, 'horse');
  try { const row = sheets.table[w.sheet], src = await parts(w.sheet, look), made = compose({ ...src, row, tint: w.tint && [...w.tint, 1], coat }, look), { d, w: width, h: height, ...D } = made; sheets.table[name] = { ...D, sewn: { data: new Uint8Array(d.buffer), width, height } }; return await sheets.load(name, 'horse'); } catch (e) { console.warn('모습을 바꾸지 못했어요:', e.message); return null; }
}
// 말 탄 모습 한 장. 첫 칸(서 있는 모습)만 읽고 겹쳐 둘레의 빈자리를 잘라 낸다. 전투와 같은 그림, 같은 셈이라 전장에서 보는 모습 그대로다
const shots = new Map(), keep = (key, c) => { shots.set(key, c); if (shots.size > 40) shots.delete(shots.keys().next().value); return c; }, twin = c => { const e = document.createElement('canvas'); e.width = c.width; e.height = c.height; e.getContext('2d').drawImage(c, 0, 0); e.foot = c.foot; e.key = c.key; e.k = c.k; return e; };
// 3D 모델이 있는 장수는 그것으로 그린다(body/still.js). main.js가 켤 때 넣어 준다: f(id, { weapon, horse }, color) → canvas, 모델이 없으면 null, 더 급한 부탁에 밀렸으면 undefined
let model = null; export const useModel = f => { model = f; };
export async function figure(id, items, color = '#a01818') {
  if (model) { const look = wear(id, items), key = ['3d', id, lookKey(look), color].join(' '); let c = shots.get(key); if (!c) { try { c = await model(id, look, color); } catch (e) { console.warn('3D 모습을 그리지 못했어요:', e.message); c = null; } if (c === undefined) return null; if (c) { c.key = key; keep(key, c); } } if (c) return twin(c); }
  const table = await once('table', async () => (await fetch(DIR + 'sheets.json', { cache: 'no-cache' })).json()), w = who(id, n => !!table[n]), row0 = table[w.sheet], look = wear(id, items) || { weapon: null, horse: null }, key = [id, lookKey(look), color].join(' '); if (!row0) return null;
  let c = shots.get(key); if (!c) {
    const one = [row0.cw, row0.ch], row = { ...row0, cols: 1 }, src = look.weapon || look.horse ? await parts(w.sheet, look, one) : { bare: (await peek(DIR + w.sheet + '.webp', one)).d, arms: {} }, m = compose({ ...src, row, tint: w.tint && [...w.tint, 1], coat: ride(w.sheet) }, look, { cells: [0] }); dye(m.d, [1, 3, 5].map(i => LIN[parseInt(color.slice(i, i + 2), 16)]), row.red);
    const [x0, y0, x1, y1] = m.box[0], pad = 4, im = new ImageData(m.w, m.h); im.data.set(m.d); c = document.createElement('canvas'); c.width = x1 - x0 + 1 + pad * 2; c.height = y1 - y0 + 1 + pad * 2; c.getContext('2d').putImageData(im, pad - x0, pad - y0); c.foot = m.ax - x0 + pad; c.key = key; keep(key, c);
  }
  return twin(c);
}
export function rider(id, items, color) {
  const el = document.createElement('span'); let turn = 0; el.className = 'rider'; el.setAttribute('aria-hidden', 'true');
  // 갈아입힌다. 모습이 정말 바뀌었으면 요소를, 그대로면 null을 돌려준다(부르는 쪽이 빛과 소리를 낼지 정한다)
  el.wear = async (items, who = id, hue = color) => { const t = ++turn, c = await figure(who, items, hue).catch(e => (console.warn('모습을 그리지 못했어요:', e.message), null)); if (!c || t !== turn) return null; const same = el.firstChild?.key === c.key; const u = 100 * (c.k || 1); c.style.cssText = `position:absolute;bottom:0;left:calc(50% - ${c.foot / u}em);width:${c.width / u}em;height:auto`; el.replaceChildren(c); return same ? null : el; };
  if (id) el.wear(items); return el;
}
