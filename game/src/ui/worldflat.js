// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 작은 천하 지도. 새 게임과 도움말에서 쓴다. canvas 한 장에 비스듬히 내려다본 땅, 세력의 색과 경계, 성 점과 이름을 그린다.
//   flatMap({ f, names, own }) → <div class="minimap">     f를 주면 그 세력의 땅만 환하고 그 성에만 이름이 붙는다. names가 참이면 모든 성에 이름. own { 성id: 세력id }이 없으면 처음 시작할 때의 주인
//   크기는 놓인 자리에 맞춰 다시 그린다(비율은 202:100이 좋고 달라도 된다). 지금 판(CASTLES)의 성이 모두 들어오게 자리를 잡으므로 작은 천하에서는 가까이 본다
// 밑그림 두 장(assets/ui/flat-land.webp, flat-own.png. 190년 판은 이름 뒤에 -190)은 dev/flatart.html이 진짜 3D 땅에서 찍은 것이다. FLAT은 그때 찍은 네모(지도 단위)와 앞뒤로 누른 비율
import { h } from './kit.js';
import { CASTLES, FACTIONS, lookOf } from '../data/world.js';
import { SITES, LAND, xz, nearestSites } from '../gfx/world/geo.js';
import { ASSETS } from '../root.js';

export const FLAT = { x: -97, y: -50, w: 202, h: 100, tilt: .6 };
const FALL = Math.sqrt(1 - FLAT.tilt ** 2), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const at = c => { const s = SITES.find(v => v.id === c.id), [x, z] = s ? [s.x, s.z] : xz(c.ll); return [x, z * FLAT.tilt - (s?.y || 0) * FALL]; };      // 성이 놓이는 자리(FLAT의 단위)
const load = src => fetch(src).then(r => { if (!r.ok) throw new Error(src); return r.blob(); }).then(b => createImageBitmap(b));      // 그림을 푸는 일은 브라우저가 뒤에서 한다
// 긴 셈은 줄마다 나눠 하고, 7ms쯤 셈할 때마다 화면에 양보한다. 창을 여는 순간에 화면이 멈추지 않는다
let since = 0; const breath = () => new Promise(ok => setTimeout(() => { since = performance.now(); ok(); }));
async function rows(n, f) { for (let y = 0; y < n; y++) { if (!(y & 7) && performance.now() - since > 7) await breath(); f(y); } }
const sheet = (w, hh) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; };

// 땅 그림과 땅 번호. 땅마다 한 번만 읽는다
const arts = {};
const ready = (land = LAND) => arts[land] ||= Promise.all([load(`${ASSETS}ui/flat-land${land}.webp`), load(`${ASSETS}ui/flat-own${land}.png`)]).then(async ([land, own]) => { await breath(); const c = sheet(own.width, own.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(own, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data, id = new Uint8Array(c.width * c.height); for (let i = 0; i < id.length; i++) id[i] = d[i * 4]; return { land, id, w: c.width, h: c.height }; }).catch(e => { arts[land] = null; throw e; });

// 세력의 땅: 화소마다 주인과 이웃 세력까지의 거리. 주인이 같으면 다시 셈하지 않는다
let held = null;
function realm(A, own) { const key = LAND + Object.entries(own).join(); if (held?.key !== key) held = { key, p: measure(A, own, key) }; return held.p; }
async function measure(A, own, key) {
  const sides = FACTIONS, IDS = Object.keys(sides), near = nearestSites(Object.keys(own)), of = new Uint8Array(256), { w, h: hh, id } = A, n = w * hh, who = new Uint8Array(n), far = new Uint8Array(n).fill(255);
  SITES.forEach((s, i) => { of[i + 1] = s.gate ? 0 : IDS.indexOf(own[near[s.id]]) + 1; }); await rows(hh, y => { for (let i = y * w, z = i + w; i < z; i++) who[i] = of[id[i] & 127]; });      // 관문에는 제 땅이 없다
  await rows(hh, y => { for (let x = 0, i = y * w; x < w; x++, i++) { const a = who[i]; if (!a) continue; const r = x < w - 1 ? who[i + 1] : 0, d = y < hh - 1 ? who[i + w] : 0; if (r && r !== a) far[i] = far[i + 1] = 0; if (d && d !== a) far[i] = far[i + w] = 0; } });
  const f = (i, j, c) => { const v = far[j] + c; if (v < far[i]) far[i] = v; };                       // 거리는 화소의 3배로 적는다
  await rows(hh - 1, k => { const y = k + 1; for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) { f(i, i - 1, 3); f(i, i - w, 3); f(i, i - w - 1, 4); f(i, i - w + 1, 4); } });
  await rows(hh - 1, k => { const y = hh - 2 - k; for (let x = w - 2, i = y * w + x; x > 0; x--, i--) { f(i, i + 1, 3); f(i, i + w, 3); f(i, i + w + 1, 4); f(i, i + w - 1, 4); } });
  return { key, who, far, id, w, h: hh, sides };
}
// 세력 물감 두 장: tint는 땅의 밝기는 두고 빛깔만 바꾸는 물감, line은 경계의 밝은 띠와 옅은 덧칠. pick이 있으면 그 세력만 짙고 나머지는 어둡다. 강과 호수에는 물감이 거의 들지 않는다
const washes = new Map();
function wash(R, pick) { const k = R.key + '|' + (pick || ''); if (!washes.has(k)) { if (washes.size > 8) washes.clear(); washes.set(k, tinge(R, pick)); } return washes.get(k); }
async function tinge(R, pick) {
  const FACTIONS = R.sides, IDS = Object.keys(FACTIONS), c = sheet(R.w, R.h), t = sheet(R.w, R.h), g = c.getContext('2d'), G = t.getContext('2d'), im = g.createImageData(R.w, R.h), tm = G.createImageData(R.w, R.h), d = im.data, D = tm.data, me = IDS.indexOf(pick) + 1, glow = new Float32Array(256).map((_, v) => Math.exp(-v / 3 / 5.5)), line = new Float32Array(256).map((_, v) => clamp(1.75 - v / 3 / 1.5, 0, 1));
  const C = [[0, 0, 0], ...IDS.map(f => hex(FACTIONS[f].color))], L = [[0, 0, 0], ...IDS.map(f => { const q = hex(FACTIONS[f].color), l = hex(FACTIONS[f].light); return q.map((v, i) => Math.min(255, (v * .55 + l[i] * .45) * 1.08)); })];
  await rows(R.h, y => { for (let i = y * R.w, z = i + R.w, o = i * 4; i < z; i++, o += 4) {
    const w = R.who[i], v = R.far[i]; if (!w) { if (me) d[o + 3] = 96; continue; } const on = !me || w === me, e = line[v], s = glow[v], q = C[w], l = L[w], dry = R.id[i] & 128 ? .22 : 1; for (let j = 0; j < 3; j++) D[o + j] = q[j]; D[o + 3] = 255 * dry * (on ? (me ? .52 : .40) + s * .4 : .26);
    if (on) { const a = Math.min(1, ((me ? .16 : .07) + s * .30) * dry + e * .62); for (let j = 0; j < 3; j++) d[o + j] = q[j] + (l[j] - q[j]) * Math.max(e, s * .25); d[o + 3] = a * 255; }
    else { for (let j = 0; j < 3; j++) d[o + j] = q[j] * .42 + 8; d[o + 3] = (.50 + e * .12) * 255; }
  } });
  await breath(); g.putImageData(im, 0, 0); G.putImageData(tm, 0, 0); return { line: c, tint: t };
}

// 이름표가 앉을 자리: 성 점과 다른 이름을 덮지 않는 곳
const SPOTS = [[1, 0], [0, 1], [0, -1], [-1, 0], [1, -.8], [1, .8], [-1, -.8], [-1, .8], [1, -1.5], [1, 1.5], [-1, -1.5], [-1, 1.5]];
function seats(list, dots, W, H, gap) {
  const put = [], hit = (a, b, m) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + m) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + m);
  for (const t of list) { let best = null, low = 1e9; SPOTS.forEach(([sx, sy], n) => { const r = t.r + gap, b = { x: t.x + sx * (r + t.w / 2) - t.w / 2, y: t.y + sy * (sx ? t.h * .62 : r + t.h / 2) - t.h / 2, w: t.w, h: t.h }; let v = n * t.h * .5; for (const p of put) v += hit(b, p, gap) * 3; for (const q of dots) if (q !== t) v += hit(b, { x: q.x - q.r, y: q.y - q.r, w: q.r * 2, h: q.r * 2 }, 0) * 5; v += (Math.max(0, gap - b.x) + Math.max(0, b.x + b.w + gap - W) + Math.max(0, gap - b.y) + Math.max(0, b.y + b.h + gap - H)) * t.h * 2; if (v < low) { low = v; best = b; } }); if (low < t.w * t.h * .8 || t.must) put.push(Object.assign(best, { t })); }
  return put;
}

function paint(cv, A, R, { f, names, own }) {
  const W = cv.width, H = cv.height, g = cv.getContext('2d'), css = getComputedStyle(cv), rem = parseFloat(getComputedStyle(document.documentElement).fontSize) * W / cv.clientWidth, P = CASTLES.map(c => ({ c, p: at(c), who: own[c.id] })), asp = W / H;
  // 성이 모두 들어오는 네모
  const X = P.map(v => v.p[0]), Y = P.map(v => v.p[1]); let x0 = Math.min(...X) - 17, x1 = Math.max(...X) + 17, y0 = Math.min(...Y) - 10, y1 = Math.max(...Y) + 9, w = Math.min(FLAT.w, Math.max(x1 - x0, (y1 - y0) * asp)); const hh = Math.min(FLAT.h, w / asp), cx = clamp((x0 + x1) / 2, FLAT.x + w / 2, FLAT.x + FLAT.w - w / 2), cy = clamp((y0 + y1) / 2, FLAT.y + hh / 2, FLAT.y + FLAT.h - hh / 2); x0 = cx - w / 2; y0 = cy - hh / 2;
  const lay = im => { const u = im.width / FLAT.w, v = im.height / FLAT.h; g.drawImage(im, (x0 - FLAT.x) * u, (y0 - FLAT.y) * v, w * u, hh * v, 0, 0, W, H); }, s = W / w, sy = H / hh; g.imageSmoothingQuality = 'high'; g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; lay(A.land);
  g.globalCompositeOperation = 'color'; lay(R.tint); g.globalCompositeOperation = 'source-over'; lay(R.line);
  // 어두운 귀퉁이와 얇은 금테
  { const q = g.createRadialGradient(W / 2, H / 2, H * .35, W / 2, H / 2, W * .62); q.addColorStop(0, 'rgba(12,7,4,0)'); q.addColorStop(1, 'rgba(12,7,4,.62)'); g.fillStyle = q; g.fillRect(0, 0, W, H); const t = Math.max(1, rem * .09); g.strokeStyle = 'rgba(12,6,3,.9)'; g.lineWidth = t * 3; g.strokeRect(t * 1.5, t * 1.5, W - t * 3, H - t * 3); g.strokeStyle = '#b98d48'; g.lineWidth = t; g.strokeRect(t * .5, t * .5, W - t, H - t); }
  // 성 점
  const size = clamp(s * 1.05, rem * .2, rem * .42), dots = P.map(({ c, p, who }) => ({ c, who, x: (p[0] - x0) * s, y: (p[1] - y0) * sy, r: size * (c.gate ? .6 : c.big ? 1.3 : 1) * (f && who === f && !c.gate ? 1.2 : f ? .8 : 1), on: !f || who === f })).sort((a, b) => a.on - b.on || a.y - b.y);
  for (const d of dots) { const F = lookOf(d.who), u = d.r, dot = (r, c, dy = 0) => { g.fillStyle = c; g.beginPath(); g.arc(d.x, d.y + dy, r, 0, 7); g.fill(); }; g.globalAlpha = d.on ? 1 : .7; dot(u * 1.75, 'rgba(8,4,2,.5)', u * .3); dot(u * 1.5, '#140b07'); dot(u * 1.26, d.c.big ? '#ffdf94' : '#d9b36a'); dot(u * .92, '#1a0f0a'); dot(u * .82, F.color); if (!d.c.gate) dot(u * .34, 'rgba(255,255,255,.5)', -u * .3); } g.globalAlpha = 1;
  // 이름. 아주 작은 지도에 성이 많으면 큰 성만 적는다. 성이 서른을 넘으면 서로 겹치지 않는 이름만 적고(큰 성, 주인 있는 성 차례), 관문은 작은 점으로만 찍는다
  const px = clamp(rem, 0, H * .11), font = css.fontFamily, bar = px * .24, pad = px * .3, tall = px * 1.32; g.font = `700 ${px}px ${font}`; g.textBaseline = 'middle';
  const few = W / px < 24 && dots.filter(d => d.who === f && !d.c.gate).length > 5, list = dots.filter(d => !d.c.gate && (f ? d.who === f && (!few || d.c.big) : names)).sort((a, b) => b.c.big - a.c.big || !!b.who - !!a.who).map(d => Object.assign(d, { w: g.measureText(d.c.name).width + pad * 2 + bar, h: tall, must: !!names && (dots.length <= 30 || W / px > 60) }));
  for (const b of seats(list, dots, W, H, px * .14)) { const F = lookOf(b.t.who), x = Math.round(b.x), y = Math.round(b.y); g.fillStyle = 'rgba(17,10,7,.88)'; g.fillRect(x, y, b.w, b.h); g.strokeStyle = 'rgba(201,164,92,.55)'; g.lineWidth = Math.max(1, px * .06); g.strokeRect(x + .5, y + .5, b.w - 1, b.h - 1); g.fillStyle = F.color; g.fillRect(x, y, bar, b.h); g.fillStyle = '#fbeccb'; g.fillText(b.t.c.name, x + bar + pad, y + b.h * .53); }
}

// 처음 화면이 한가할 때 미리 물들여 둔다: 새 천하와 도움말을 열자마자 지도가 보인다
export const warmFlat = async list => { const A = await ready(), R = await realm(A, Object.fromEntries(CASTLES.map(c => [c.id, c.f]))); for (const f of list) await wash(R, f); };
export function flatMap({ f = null, names = false, own = null } = {}) {
  own ||= Object.fromEntries(CASTLES.map(c => [c.id, c.f])); const cv = h('canvas', { style: { position: 'absolute', inset: 0, width: '100%', height: '100%', fontFamily: 'var(--body, serif)' } }), mine = CASTLES.filter(c => !c.gate && own[c.id] === f).map(c => c.name);
  const box = h('div.minimap', { role: 'img', 'aria-label': f ? `천하 지도. ${FACTIONS[f].name}의 성: ${mine.join(', ')}` : '천하 지도' }, cv); let last = ''; if (!document.getElementById('flat-css')) document.head.append(h('style', { id: 'flat-css' }, `:where(.minimap) { position: relative; aspect-ratio: ${FLAT.w} / ${FLAT.h}; overflow: hidden; background: #241c14; }`));
  const draw = async () => { const w = Math.round(cv.clientWidth * devicePixelRatio), hh = Math.round(cv.clientHeight * devicePixelRatio); if (w < 8 || hh < 8) return; try { const A = await ready(), R = await wash(await realm(A, own), f); await document.fonts.load(`700 16px ${getComputedStyle(cv).fontFamily}`, '낙양').catch(() => 0); const key = w + 'x' + hh; if (key === last || !cv.isConnected) return; await breath(); if (key === last || !cv.isConnected) return; last = key; cv.width = w; cv.height = hh; paint(cv, A, R, { f, names, own }); } catch (e) { console.warn('작은 지도', e); } };
  new ResizeObserver(draw).observe(box); return box;
}
