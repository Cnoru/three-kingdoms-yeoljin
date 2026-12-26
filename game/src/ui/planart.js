// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 진을 그리는 붓: 위에서 내려다본 진짜 땅과 한 사람 한 사람의 병사. 그림은 assets/ui/plan(만드는 도구 tools/plan-art.mjs), 자리는 battle/plan.js의 seatAll이 정한다.
//   const A = await art();                              목록(병사의 칸, 땅의 크기). 한 번만 읽는다
//   const pic = await ground('ford', '#2f9a4f');        땅 한 장. 우리 편 깃발에 세력의 색이 들어 있다. 없는 땅이면 들판
//   const M = new Men('liu', '#2f9a4f', 1m의 점 수);  await M.ready;   M.put(ctx, 병종, 말, 방향, 걸음, 발의 x, y)    방향은 0(앞, 오른쪽)부터 왼쪽으로 돌며 7까지, 걸음은 -1이면 선 모습
//   mini(canvas, placed, zone, { color })                부대의 모양을 알아보는 작은 그림(카드, 적의 진). 자리는 진짜 그대로
//   ART.wedge                                            대열(rows box wedge ring)과 간격(g0 g1 g2)을 점으로 그린 <svg> 글
import { SLOTS } from '../battle/plan.js';
import { ASSETS } from '../root.js';

const BASE = ASSETS + 'ui/plan/', RAD = Math.PI / 180;
const json = n => fetch(BASE + n).then(r => { if (!r.ok) throw new Error(n + ' ' + r.status); return r.json(); });
let book = null; export const art = () => (book ||= Promise.all([json('men.json'), json('land.json')]).then(([men, land]) => ({ men, land }), e => { book = null; throw e; }));
const pics = new Map(), pic = url => { let p = pics.get(url); if (!p) { pics.set(url, p = new Promise((ok, no) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().then(() => ok(i), () => ok(i)) : ok(i)); i.onerror = () => { pics.delete(url); no(new Error(url)); }; i.src = url; })); } return p; };
export const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.ceil(w)), height: Math.max(1, Math.ceil(h)) });

// ── 세력의 색 ── 전장의 병사에게 입히는 것(gfx/chars의 vivid)과 같은 셈: 너무 어둡거나 탁한 색은 조금 밝힌다. 빛의 세기로 돌려준다
export function dyeOf(hex) {
  const [r, g, b] = [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }), hi = Math.max(r, g, b), lo = Math.min(r, g, b), l0 = (hi + lo) / 2, d = hi - lo, s = Math.min(.88, d ? d / (l0 > .5 ? 2 - hi - lo : hi + lo) : 0), l = Math.min(.72, Math.max(.13, l0 * 1.02 + .015)), h = !d ? 0 : hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q, at = t => { t = (t % 6 + 6) % 6; return t < 1 ? p + (q - p) * t : t < 3 ? q : t < 4 ? p + (q - p) * (4 - t) : p; }; return [at(h + 2), at(h), at(h - 2)];
}
const DEC = Float32Array.from({ length: 256 }, (_, i) => 1.6 * (i / 255) ** 2.2), TN = 2048, TOP = 4, TONE = Float32Array.from({ length: TN + 1 }, (_, i) => 255 * 1.07 * ((i / TN) ** 2 * TOP) ** (1.24 / 2.2)), tone = v => TONE[v >= TOP ? TN : Math.sqrt(v / TOP) * TN | 0];      // 병사의 그림은 빛의 세기로 적혀 있다. 마지막에 전장과 같은 맛으로 옮긴다

// ── 땅 ──
const lands = new Map();
export function ground(name, color) {
  const key = name + color; let p = lands.get(key); if (p) return p; if (lands.size > 3) lands.delete(lands.keys().next().value);
  lands.set(key, p = (async () => {
    const { land } = await art(), id = land.lands[name] ? name : 'plain', L = land.lands[id], im = await pic(BASE + `land-${id}.webp`), out = { s: land.s, back: land.back, ahead: land.ahead, z: land.z, w: L.w, h: L.h, img: im }; if (!L.dye) return out;
    const [x, y, w, h] = L.dye, c = canvas(L.w, L.h), g = c.getContext('2d'), t = dyeOf(color); g.drawImage(im, 0, 0); const d = g.getImageData(x, y, w, h), D = d.data;      // 자홍색으로 찍어 둔 우리 깃발만 골라 물들인다
    const W = d.width, hot = new Uint8Array(W * d.height); for (let i = 0; i < D.length; i += 4) if (Math.min(D[i], D[i + 2]) - D[i + 1] > 40) hot[i >> 2] = 1;
    for (let i = 0, j = 0; i < D.length; i += 4, j++) { const m = Math.min(D[i], D[i + 2]) - D[i + 1]; if (m < 12) { if (hot[j - 1] || hot[j + 1] || hot[j - 2] || hot[j + 2] || hot[j - W] || hot[j + W] || hot[j - 2 * W] || hot[j + 2 * W] || hot[j - W - 1] || hot[j - W + 1] || hot[j + W - 1] || hot[j + W + 1]) { D[i] = Math.min(D[i], D[i + 1] * 1.05); D[i + 2] = Math.min(D[i + 2], D[i + 1] * .8); } continue; }      // 깃발의 가장자리에는 자홍색이 옅게 번져 있다: 둘레의 풀빛으로 눌러 둔다
      const k = m / 255, v = (k * .92) ** 2.2; const G = D[i + 1]; D[i] = Math.min(255, Math.min(D[i] - m, G * 1.05) + tone(t[0] * v)); D[i + 1] = Math.min(255, G + tone(t[1] * v)); D[i + 2] = Math.min(255, Math.min(D[i + 2] - m, G) + tone(t[2] * v)); }
    g.putImageData(d, x, y); out.img = c; return out;
  })()); p.catch(() => lands.delete(key)); return p;
}
// 싸울 땅의 그림 이름. keep: 성을 지키는 편이면 거리와 관청이 우리 쪽에서 보이고, 진영은 적의 것이다
const HELD = { gate: 'hold', street: 'street-hold', hall: 'hall-hold', camp: 'camp-foe' };
export const landName = (terrain, keep) => (keep && HELD[terrain]) || terrain || 'plain';

// ── 병사 ──
const WEAR = { sword: { sun: 'sword-sun', jian: 'sword-sun', zhang: 'sword-zhang', yan: 'sword-zhang', liu: 'sword-liu' }, spear: { liu: 'spear-liu', lu: 'spear-lu' }, bow: { cao: 'bow-cao', liu: 'bow-liu' } };      // look.json의 units와 같은 옷
const FACE = [[0, 0], [1, 0], [2, 0], [1, 1], [0, 1], [3, 1], [4, 0], [3, 0]];      // 방향 여덟 → [찍어 둔 방향, 좌우를 뒤집나]
const dyed = new Map();
async function sheet(wear, color) {
  const key = wear + color; let p = dyed.get(key); if (p) return p; if (dyed.size > 11) dyed.delete(dyed.keys().next().value);
  dyed.set(key, p = (async () => {
    const { men } = await art(), S = men.wear[wear], im = await pic(BASE + `men-${wear}.webp`), c = canvas(S.w, S.h), g = c.getContext('2d', { willReadFrequently: true }), t = dyeOf(color); const q = canvas(S.w, S.h * 2), qg = q.getContext('2d', { willReadFrequently: true }); qg.drawImage(im, 0, 0); const A = qg.getImageData(0, 0, S.w, S.h), a = A.data, m = qg.getImageData(0, S.h, S.w, S.h).data;
    for (let i = 0; i < a.length; i += 4) { if (!a[i + 3]) continue; const k = DEC[m[i]], R = tone(DEC[a[i]] + t[0] * k), G = tone(DEC[a[i + 1]] + t[1] * k), B = tone(DEC[a[i + 2]] + t[2] * k), l = R * .3 + G * .57 + B * .13; a[i] = l + (R - l) * 1.06; a[i + 1] = l + (G - l) * 1.06; a[i + 2] = l + (B - l) * 1.06; }
    g.putImageData(A, 0, 0); return { c, S, s: men.s, steps: men.steps };
  })()); p.catch(() => dyed.delete(key)); return p;
}
export class Men {
  constructor(faction, color, s) { this.f = faction; this.color = color; this.s = s; this.K = {}; this.shade = [this.dark(false), this.dark(true)]; this.ready = Promise.all(['sword', 'spear', 'bow'].map(async k => [k, this.fit(await sheet(WEAR[k][faction] || k, color))])).then(L => { this.K = Object.fromEntries(L); return this; }); }      // 세 병종이 다 와야 K가 찬다: 하나씩 채우면 아직 안 온 병종을 그리려다 멈춘다
  // 화면의 크기에 맞춰 한 벌을 다시 담는다. 그릴 때마다 줄이면 자글거린다. 거울에 비친 방향도 여기서 만든다
  fit({ c, S, s, steps }) {
    const k = this.s / s, list = []; for (const [ride, d, run, i, x, y, w, h, ox, oy] of S.cells) for (const flip of [0, 1]) if (!flip || d === 0 || d === 1 || d === 3) list.push({ ride, d, run, i, x, y, w, h, ox: flip ? w - ox : ox, oy, flip, W: Math.ceil(w * k) + 2, H: Math.ceil(h * k) + 2 }); list.sort((a, b) => b.H - a.H);
    const AW = 1024; let px = 0, py = 0, rh = 0; for (const q of list) { if (px + q.W > AW) { px = 0; py += rh; rh = 0; } q.X = px; q.Y = py; px += q.W; rh = Math.max(rh, q.H); } const out = canvas(AW, py + rh), g = out.getContext('2d'); g.imageSmoothingQuality = 'high'; const T = {};
    for (const q of list) { const w = q.w * k, h = q.h * k; if (q.flip) { g.setTransform(-1, 0, 0, 1, q.X + 1 + w, q.Y + 1); g.drawImage(c, q.x, q.y, q.w, q.h, 0, 0, w, h); g.setTransform(1, 0, 0, 1, 0, 0); } else g.drawImage(c, q.x, q.y, q.w, q.h, q.X + 1, q.Y + 1, w, h); (T[[q.ride, q.d, q.flip, q.run]] ||= [])[q.i] = [q.X, q.Y, q.W, q.H, q.ox * k + 1, q.oy * k + 1]; }
    const F = [0, 1].map(ride => FACE.map(([d, f]) => [0, 1].map(run => T[[ride, d, f, run]]))); return { c: out, F, steps, pace: S.pace };
  }
  // 해가 왼쪽 위에 있어 그림자는 오른쪽 아래로 눕는다
  dark(ride) { const s = this.s, S = s * Math.sin(55 * RAD), pad = 6, L = ride ? 1.25 : .2, dx = ride ? 1.5 : 1.35, dy = ride ? 1.2 : 1.1, w = (L * 2 + dx + 1.4) * s + pad * 2, h = (dy + 1.3) * S + pad * 2, c = canvas(w, h), g = c.getContext('2d'), x0 = pad + (L + .7) * s, y0 = pad + .65 * S; g.filter = `blur(${Math.max(1, s * .07)}px)`; g.lineCap = 'round'; g.strokeStyle = '#120a04'; g.lineWidth = (ride ? .9 : .62) * s; g.beginPath(); for (let i = 0; i <= 6; i++) { const x = x0 + (i / 3 - 1) * L * s; g.moveTo(x, y0); g.lineTo(x + dx * s, y0 + dy * S); if (!ride) break; } g.stroke(); return { c, x: x0, y: y0 }; }
  shadow(ctx, ride, x, y) { const q = this.shade[ride ? 1 : 0]; ctx.drawImage(q.c, Math.round(x - q.x), Math.round(y - q.y)); }
  put(ctx, kind, ride, dir, step, x, y, seed = 0) { const K = this.K[kind], F = K?.F[ride ? 1 : 0][dir]; if (!F) return; const L = F[step < 0 ? 0 : 1], q = L[(step < 0 ? seed : step) % L.length]; ctx.drawImage(K.c, q[0], q[1], q[2], q[3], Math.round(x - q[4]), Math.round(y - q[5]), q[2], q[3]); }
}

// 쐐기의 둘레를 이루는 점 [앞줄에서 뒤로, 옆으로](m). 마지막 줄이 모자라면 그 줄은 좁게 이어진다
export function wedge(q, pad = 0) { const k = q.ranks, last = Math.floor((q.n - (k - 1) ** 2) / 2) * q.fs, prev = (k - 2) * q.fs, R = q.depth, w = pad * 1.25, side = last >= prev - .01 ? [[R + pad, last + w]] : [[R - q.rs, prev + w], [R + pad, prev * .5 + last * .5 + w], [R + pad, last + w * .6]]; return [[-pad * 1.9, 0], ...side.map(([a, z]) => [a, z]), ...side.reverse().map(([a, z]) => [a, -z])]; }
// ── 작은 그림 ── 부대마다 그 모양의 자리를 깔고 한 사람을 점 하나로 찍는다. 궁병은 옅은 빛, 창병은 조금 밝은 세력의 색, 칼방패병은 세력의 색. 적(foe)은 왼쪽을 본다
const mix = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
// land(ground가 준 것)를 주면 그 땅 위에, near(m)를 주면 앞 선을 마주 보는 쪽 끝에서 그만큼 떨어진 데에 맞춘다. foot(점)은 아래에 비워 둘 높이
export function mini(cv, placed, zone, { color = '#c9a45c', foe = false, off = true, land = null, near = null, foot = 0 } = {}) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height - foot, tall = zone.half * 2 + 5, s = H / (tall * .82), S = s * .82; g.clearRect(0, 0, W, cv.height); if (!placed && !land) return;
  // 앞 선에서 맨 뒤까지를 칸의 가운데에. 너무 깊으면 앞뒤만 눌러 담는다
  const L = placed?.squads || [], O = off && placed ? placed.offs.filter(Boolean) : [], top = near ?? Math.max(0, ...O.map(o => o.f + 2)), far = Math.max(8, ...L.map(q => q.depth - q.f + 1.5), ...O.map(o => 2 - o.f)), k = Math.min(1, (W / s - 3) / (far + top)), mid = (far - top) / 2, d = foe ? -1 : 1, X = near === null ? f => W / 2 + (f + mid) * k * s * d : f => (foe ? 0 : W) + (f - near) * k * s * d, Y = z => H / 2 + z * S;
  if (land) { const a = X(-land.back), b = X(land.ahead), y = Y(-land.z); g.save(); g.imageSmoothingQuality = 'high'; if (b < a) { g.translate(a, 0); g.scale(-1, 1); g.drawImage(land.img, 0, y, a - b, land.z * 2 * S); } else g.drawImage(land.img, a, y, b - a, land.z * 2 * S); g.restore(); g.fillStyle = 'rgba(24, 15, 6, .3)'; g.fillRect(0, 0, W, cv.height); if (!placed) return; }
  const tint = { sword: mix(color, '#ffffff', .16), spear: mix(color, '#ffffff', .46), bow: '#ffeec2' }, bed = mix(color, '#140a04', .52), rim = mix(color, '#fff2cc', .34), x0 = Math.round(X(1.2)); g.fillStyle = 'rgba(255, 224, 150, .5)'; g.fillRect(x0, Y(-zone.half), Math.max(1, Math.round(s * .4)), zone.half * 2 * S);
  for (const q of L) {
    const l = Math.min(X(q.f + 1.1), X(q.f - q.depth - 1.1)), r = Math.max(X(q.f + 1.1), X(q.f - q.depth - 1.1)), t = Y(q.z - q.half - 1.1), b = Y(q.z + q.half + 1.1); g.beginPath(); if (q.shape === 'ring') g.ellipse((l + r) / 2, (t + b) / 2, (r - l) / 2, (b - t) / 2, 0, 0, 7); else if (q.shape === 'wedge') { wedge(q, 1.1).forEach(([a, z], i) => g[i ? 'lineTo' : 'moveTo'](X(q.f - a), Y(q.z + z))); g.closePath(); } else g.roundRect(l, t, r - l, b - t, Math.min(s * .8, 3 * W / 200)); g.fillStyle = bed; g.globalAlpha = .82; g.fill(); g.globalAlpha = .8; g.strokeStyle = rim; g.lineWidth = Math.max(1, s * .16); g.stroke(); g.globalAlpha = 1;
    g.fillStyle = tint[q.kind]; const c = Math.max(.75, s * (q.ride ? .92 : .72)); for (let i = 0; i < q.n; i++) { const x = X(q.f - q.men[i * 2]), y = Y(q.z + q.men[i * 2 + 1]); g.beginPath(); if (q.kind === 'spear') g.rect(x - c * .5, y - c * 1.15, c, c * 2.3); else if (q.kind === 'bow') g.arc(x, y, c * .9, 0, 7); else g.rect(x - c * .85, y - c * .85, c * 1.7, c * 1.7); g.fill(); }
  }
  for (const o of O) { const x = X(o.f), y = Y(o.z), r = Math.max(3 * H / 100, s * 1.9); g.fillStyle = '#1b0e05'; g.beginPath(); g.arc(x, y, r * 1.32, 0, 7); g.fill(); g.fillStyle = '#ffd98a'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
}
export const slotName = (slot, n = 1) => (slot >= SLOTS ? '말 탄 ' : '') + (n > 1 ? ['첫째', '둘째', '셋째', '넷째'][slot % SLOTS] + ' ' : '') + '부대';

// ── 대열과 간격의 작은 그림 ── 점 하나가 한 사람. 진 짜기의 단추와 도움말이 함께 쓴다
const dots = L => `<svg viewBox="0 0 40 28">${L.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.9"/>`).join('')}</svg>`, grid = (c, r, dx, dy) => Array.from({ length: c * r }, (_, i) => [20 + (Math.floor(i / r) - (c - 1) / 2) * dx, 14 + (i % r - (r - 1) / 2) * dy]);
export const ART = { rows: dots(grid(2, 6, 6, 4.7)), box: dots(grid(4, 4, 6, 6)), wedge: dots([[32, 14], [26, 9.6], [26, 14], [26, 18.4], [20, 5.2], [20, 9.6], [20, 14], [20, 18.4], [20, 22.8], [14, 2.6], [14, 7.4], [14, 14], [14, 20.6], [14, 25.4]]), ring: dots(Array.from({ length: 12 }, (_, i) => [20 + Math.cos(i * Math.PI / 6) * 11, 14 + Math.sin(i * Math.PI / 6) * 11]).concat([[20, 9], [25, 14], [20, 19], [15, 14]])), g0: dots(grid(3, 4, 4.6, 4.6)), g1: dots(grid(3, 4, 6.4, 6.2)), g2: dots(grid(3, 3, 9, 8.6)) };
