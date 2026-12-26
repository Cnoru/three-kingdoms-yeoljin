// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 성 그림. 땅 위에 세워 둔 그림(assets/world/city-*.webp)과 발밑 그늘, 계절에 따라 바뀌는 둘레의 풀과 지붕의 눈, 공격받는 성의 연기와 불빛, 세력 깃발.
//   const art = await loadCityArt(onStep)       그림판 한 장으로 모은다. 그림이 바뀌면(같은 이름) 코드를 고칠 필요가 없다
//   const c = new Cities(art, heightAt, puffs, flags); c.group
//   c.set([{ id, x, z, kind, fac, siege, open, seat }], 바로)      성과 특별한 자리(kind: KIND의 이름). open이고 주인이 없으면 깃발도 없다(빈 관문). seat가 거짓이면 먼 데서는 깃발을 걷는다(성이 마흔다섯이라 모두 세우면 이웃 성을 덮는다). 주인이 바뀌면 깃발이 내려가고 새 깃발이 올라간다(둘째 값이 참이면 바로 바뀐다)
//   c.step(dt, { hot, pick, lord, ppu(x,y,z), cam, bare })  lord 그 세력의 성을 모두 가리킨 것처럼   bare 깃발을 걷은 정도 0~1(가장 먼 눈에서는 군주의 이름이 대신한다)       c.box(id) → { x, y, z, w, h, foot, g, ppu } 화면에서의 크기(지도 단위와 화소)      c.flash(id, 세기)
//   artOf(성 id, world) → 지금 그 성에 쓰는 그림의 이름(assets/world/city-이름.webp)
//   kindOf(성 id, 크기) → 그림 종류. 크기는 190년 판에서만 준다: 0 고을, 1 성, 2 큰 성(world.popOf(id).size). 관문은 언제나 'gate-…'(GATE)
import * as THREE from 'three';
import { CASTLE } from '../../data/world.js';
import { LAND } from './geo.js';
import { worldMaterial } from './air.js';
import { UI, Swarm, canvas, picture, near, clamp, soft, lin, LIN, rest } from './layer.js';
import { ASSETS } from '../../root.js';

const DUST = lin('#d6bd92');

// 종류마다: 지도에서의 폭, 아무리 멀어도 이만큼은 넓게(16px 글자 기준 화소), 깃발 크기, 땅에 닿는 자리(아래에서부터의 비율. 0이면 그림에서 잰다)
export const KIND = { capital: { w: 6.6, min: 58, flag: 1.18 }, mid: { w: 5.3, min: 46, flag: 1 }, small: { w: 4.5, min: 38, flag: .9 }, south: { w: 5.2, min: 45, flag: 1 }, west: { w: 5, min: 43, flag: 1 }, pass: { w: 5, min: 42, flag: .95 }, yungjung: { w: 3.3, min: 34, flag: 0 },
  // 190년 판: 사는 사람 수로 크기가 셋이고, 자라면 바뀐다. 울타리 두른 고을, 성벽 두른 성(예전 그림 그대로), 궁궐과 해자가 있는 큰 성. 멀리서도 가려지게 폭을 크게 벌렸다. art는 쓰는 그림
  town: { art: 'small', w: 4.1, min: 31, flag: .84 }, great: { art: 'capital', w: 7.4, min: 65, flag: 1.24 }, 'gate-east': { w: 3.9, min: 31, flag: .7 }, 'gate-rock': { w: 3.9, min: 31, flag: .7 }, 'gate-north': { w: 4.3, min: 33, flag: .7 } };
// 관문이 선 땅: 황하 가의 누런 흙벼랑, 진령과 촉의 잿빛 바위, 북쪽 끝의 긴 성벽
const GATE = { horo: 'east', donggwan: 'east', anmun: 'north' };
const PASS = new Set(['hanjung', 'jadong', 'yeongan']), WEST = new Set(['muwi', 'cheonsu', 'anjeong']), SOUTH = new Set(['gangha', 'sisang', 'ogun', 'hoegye', 'jangsa', 'gangju', 'gangneung', 'geoneop', 'yeogang', 'yejang', 'yeongneung']), SMALL = new Set(['sinya', 'muryeong', 'gyeyang', 'geonnyeong']);
export const kindOf = (id, size) => (CASTLE[id]?.gate ? 'gate-' + (GATE[id] || 'rock') : size != null ? (size > 1 ? 'great' : size < 1 ? 'town' : WEST.has(id) ? 'west' : SOUTH.has(id) ? 'south' : 'mid') : CASTLE[id]?.big ? 'capital' : PASS.has(id) ? 'pass' : WEST.has(id) ? 'west' : SOUTH.has(id) ? 'south' : SMALL.has(id) ? 'small' : 'mid');

// 성의 크기 0~2: 사는 사람 수를 따른다. 예전 판의 성은 그림이 바뀌지 않는다(null)
export const sizeOf = (w, id) => (LAND ? w?.popOf?.(id)?.size ?? (CASTLE[id]?.big ? 2 : CASTLE[id]?.pop < 1e5 ? 0 : 1) : null);
export const artOf = (id, w) => { const k = kindOf(id, sizeOf(w, id)); return KIND[k].art || k; };
const CW = 656, CH = 528, COLS = 3, ROWS = 3, MW = CW / 2, MH = CH / 2, CITY = ['capital', 'mid', 'small', 'south', 'west', 'yungjung'], bare = k => k === 'pass' || k.startsWith('gate');      // bare: 바위 사이의 성문. 물이 없고 발밑이 얕다
const url = k => (k === 'yungjung' ? ASSETS + 'world/place-yungjung.webp' : `${ASSETS}world/city-${k}.webp`);
export async function loadCityArt(onStep) {
  const cv = canvas(CW * COLS, CH * ROWS), g = cv.getContext('2d', { willReadFrequently: true }), cells = {}, mask = new Uint8Array(MW * COLS * MH * ROWS * 4); g.imageSmoothingQuality = 'high'; let done = 0; const NAMES = [...CITY, ...(LAND ? ['gate-east', 'gate-rock', 'gate-north'] : ['pass'])], pics = await Promise.all(NAMES.map(k => picture(url(k)).then(p => { onStep?.(++done / NAMES.length * .8); return p; })));
  for (let i = 0; i < NAMES.length; i++) {
    const k = NAMES[i]; await rest();                             // 화면이 멈칫하지 않게 조금씩 나눠서. 한 장도 한꺼번에 하면 0.03초쯤 걸린다
    const cx = i % COLS * CW, cy = Math.floor(i / COLS) * CH, p = pics[i], t = p ? trim(p) : null; await rest(); g.save(); g.beginPath(); g.rect(cx, cy, CW, CH); g.clip(); let w = 560, h = 400;
    if (t) { const s = Math.min(1, (CW - 12) / t.w, (CH - 10) / t.h); w = t.w * s; h = t.h * s; g.drawImage(p, t.x, t.y, t.w, t.h, cx + (CW - w) / 2, cy + CH - 5 - h, w, h); } else plain(g, cx + CW / 2, cy + CH - 5, w, h);
    g.restore(); await rest(); const q = await parts(g.getImageData(cx, cy, CW, CH).data, k !== 'yungjung' && !k.startsWith('gate')), mx = i % COLS * MW, my = (ROWS - 1 - Math.floor(i / COLS)) * MH; for (let y = 0; y < MH; y++) mask.set(q.out.subarray((MH - 1 - y) * MW * 4, (MH - y) * MW * 4), ((my + y) * MW * COLS + mx) * 4); cells[k] = { peak: clamp((q.peak * 2 - 5) / h, .5, 1), u: (cx + (CW - w) / 2) / cv.width, v: 1 - (cy + CH - 5) / cv.height, uw: w / cv.width, vh: h / cv.height, ratio: h / w, px: h, foot: footOf(g, cx + (CW - w) / 2, cy + CH - 5 - h, w, h, k) }; p?.close?.();
  }
  const parted = new THREE.DataTexture(mask, MW * COLS, MH * ROWS); parted.generateMipmaps = true; parted.minFilter = THREE.LinearMipmapLinearFilter; parted.magFilter = THREE.LinearFilter; parted.needsUpdate = true;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 4; tex.premultiplyAlpha = false; onStep?.(1); return { tex, mask: parted, cells };
}
// 그림을 읽어 네 몫으로 가른다(절반 크기): R 둘레의 땅, G 기와와 돌, B 풀과 나무, A 물. 계절마다 그 자리만 바꾸려는 것이다. peak는 한가운데에서 그림이 솟은 높이(깃대를 꽂을 자리)
async function parts(d, town) {
  const W = MW, H = MH, D = new Float32Array(W * H), out = new Uint8Array(W * H * 4), S = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : D[y * W + x]), src = (x, y) => (y * 2 * CW + x * 2) * 4; let peak = 0;
  for (let y = 0; y < H; y++) { if (y % 8 === 0) await rest(); for (let x = 0; x < W; x++) if (d[src(x, y) + 3] > 128) { D[y * W + x] = Math.min(99, at(x - 1, y) + 1, at(x, y - 1) + 1.6, at(x - 1, y - 1) + 1.6); if (!peak && Math.abs(x - W / 2) < 7) peak = H - y; } }
  for (let y = H - 1; y >= 0; y--) { if (y % 8 === 0) await rest(); for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (D[i]) D[i] = Math.min(D[i], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.4, at(x - 1, y + 1) + 1.4); } }
  for (let y = 0; y < H; y++) { if (y % 4 === 0) await rest(); for (let x = 0; x < W; x++) {
    const i = y * W + x, j = i * 4, s = src(x, y); if (!D[i]) continue; const r = LIN[d[s]], g = LIN[d[s + 1]], b = LIN[d[s + 2]], hi = Math.max(r, g, b, .001), l = .2126 * r + .7152 * g + .0722 * b, rg = r / Math.max(g, .001), water = town ? S(1.02, 1.30, b / Math.max(r, .001)) * S(.62, .38, y < H * .55 ? 1 : 0) : 0, green = S(1.16, .96, rg) * S(.92, .70, b / Math.max(g, .001)) * S(.004, .012, l) * (1 - water);
    const grey = S(.62, .40, (hi - Math.min(r, g, b)) / hi) * S(.010, .024, l) * (1 - green) * (1 - water); out[j] = 255 * S(15, 3, D[i]) * S(H * .24, H * .42, y) * (1 - .8 * S(1.42, 1.66, rg) * S(.10, .2, l)) * (1 - .85 * grey); out[j + 1] = 255 * grey * S(.42, .26, l); out[j + 2] = 255 * green; out[j + 3] = 255 * water;
  } }
  return { out, peak };
}
function trim(p) {                                                        // 투명한 둘레를 잰다
  const s = Math.min(1, 256 / p.width), w = Math.round(p.width * s), h = Math.round(p.height * s), c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(p, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return { x: 0, y: 0, w: p.width, h: p.height }; x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(w, x1 + 2); y1 = Math.min(h, y1 + 1); return { x: x0 / s, y: y0 / s, w: (x1 - x0) / s, h: (y1 - y0) / s };
}
// 땅에 닿는 자리: 성벽 둘레가 가장 넓게 벌어진 줄이 성 한가운데의 땅이다
function footOf(g, x, y, w, h, k) {
  const d = g.getImageData(Math.round(x), Math.round(y), Math.round(w), Math.round(h)), W = d.width, H = d.height, L = []; let top = 0; for (let j = 0; j < H; j += 2) { let a = -1, b = -1; for (let i = 0; i < W; i += 2) if (d.data[(j * W + i) * 4 + 3] > 140) { if (a < 0) a = i; b = i; } const n = b - a; L.push(n); if (n > top) top = n; }
  const wide = []; L.forEach((n, j) => { if (n >= top * .965) wide.push(j * 2); }); const f = 1 - wide[wide.length >> 1] / H; return bare(k) ? clamp(f, .16, .30) : k === 'yungjung' ? clamp(f, .16, .34) : clamp(f, .24, .46);
}
function plain(g, x, y, w, h) { g.fillStyle = '#6b5a45'; g.strokeStyle = '#1d140d'; g.lineWidth = 4; const p = (...q) => { g.beginPath(); q.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](x + a * w, y - b * h)); g.closePath(); g.fill(); g.stroke(); }; p([-.48, .34], [0, .06], [.48, .34], [0, .62]); g.fillStyle = '#4d6a6a'; p([-.26, .56], [0, .44], [.26, .56], [0, 1]); }

export class Cities {
  constructor(art, heightAt, puffs, flags) {
    this.art = art; this.h = heightAt; this.puffs = puffs; this.flags = flags; this.list = []; this.by = {}; this.t = 0; this.group = new THREE.Group(); const attrs = { aP: 4, aS: 4, aC: 4, aT: 4, aD: 2 };
    const head = `in vec4 aP, aS, aC, aT; uniform float uUi; float growOf(){ return max(1., aP.w * uUi / (aS.x * ppuAt(aP.xyz))); }\n`;            // aP 자리+가장 좁은 화소, aS 폭 높이 발밑 그림칸높이, aC 그림칸, aT 가리킴 고름 번쩍 불탐
    this.body = new Swarm(worldMaterial({ uniforms: { ...UI, uArt: { value: art.tex }, uPart: { value: art.mask } }, alphaToCoverage: true, vertex: head + `in vec2 aD; out vec2 vUv, vQ; out vec3 vP; flat out vec4 vT; flat out vec3 vE; flat out float vL; out float vG;
      void main(){ float g = growOf() * (1. + .045 * aT.x + .06 * aT.z), ppu = ppuAt(aP.xyz); vUv = aC.xy + vec2(position.x + .5, position.y) * aC.zw; vQ = position.xy; vT = aT; vP = aP.xyz + vec3(0., position.y * aS.y * .5, 0.); vE = vec3(snowAt(aP.z, aP.y + .4, .5), cloudShade(aP.xz), aD.x); vL = clamp(log2(aS.w / max(1., aS.y * g * ppu)) - .45, 0., 5.);
        vec2 q = vec2(position.x * aS.x, (position.y - aS.z) * aS.y) * g; gl_Position = standUp(aP.xyz, q, aS.y * g * 1.15 + .5);
        vec3 v = (viewMatrix * vec4(aP.xyz, 1.)).xyz, up = mat3(viewMatrix) * vec3(0., 1., 0.); vec4 e = projectionMatrix * vec4(0., 0., v.z * clamp(dot(up, v) / min(dot(up, vec3(v.xy + q, v.z)), -.01), .3, 3.) + .45, 1.); vG = e.z / e.w * .5 + .5; } // vG 그 화소 자리의 땅의 깊이`,
    fragment: `uniform sampler2D uArt, uPart; in vec2 vUv, vQ; in vec3 vP; flat in vec4 vT; flat in vec3 vE; flat in float vL; in float vG;
      void main(){ vec4 t = textureLod(uArt, vUv, vL); float a = t.a * (1. + vL * .12); a = clamp((a - .5) / max(fwidth(a), .0001) + .5, 0., 1.);
        vec4 m = textureLod(uPart, vUv, max(0., vL - 1.)); float ns = texture(uNoise, vQ * vec2(1.7, 1.2) + .3).g, rim = m.r * (1. - smoothstep(.55, .97, textureLod(uArt, vUv, max(vL, 2.) + 2.).a)); a *= 1. - rim * smoothstep(.36, .58, ns + rim * .16); if (a < .3) discard; // 둘레의 땅은 바깥으로 갈수록 군데군데 풀어진다
        vec3 c = t.rgb; float l = mix(lumaOf(c), .17, rim); c = mix(c, vec3(l), rim); c = mix(vec3(l), c, .78 - .18 * uSeason.w); c *= mix(vec3(1.), vec3(.86, .885, .91), (1. - clamp(m.r + m.g + m.b + m.a, 0., 1.)) * smoothstep(.08, .28, l)); // m 둘레의 땅, 기와, 풀, 물. 나머지는 성벽이라 볕에 너무 누렇지 않게 누른다
        gl_FragDepth = mix(gl_FragCoord.z, vG, m.r); // 둘레는 땅에 붙은 것으로 쳐서 먹선이 그어지지 않고, 앞의 풀과 나무가 그 위를 덮는다
        c = mix(c, c * vec3(1.75, .98, .58), m.b * uSeason.z * .7 * smoothstep(.35, .62, ns)); c *= mix(vec3(1.10, 1.07, 1.03) * mix(vec3(.907), uSunCol, .4), vec3(.74, .80, .88), clamp(smoothstep(-.5, .5, vQ.x) * .22 + vE.y * .8, 0., 1.)); // 해는 왼쪽에서
        vec3 land = mix(uSeason.x * vec3(.270, .345, .060) + uSeason.y * vec3(.150, .260, .055) + uSeason.z * vec3(.42, .26, .075) + uSeason.w * vec3(.33, .27, .15), vec3(.47, .34, .17), vE.z * .8); c = mix(c, land * mix(.42 + l * 3.4, .86 + l * .5, uSeason.w * .75) * (1. - .4 * vE.y), m.r * .88); // 둘레는 그 계절의 땅빛으로 풀어져 오려 붙인 듯하지 않다
        float cover = clamp(m.g * (.62 + .38 * smoothstep(.28, .55, ns)) + m.b * .62 + m.r + m.a * .55 + smoothstep(.10, .34, l) * smoothstep(.50, .72, ns) * .34, 0., 1.) * vE.x; c = mix(c, mix(vec3(.36, .46, .62), vec3(.88, .88, .87), clamp(smoothstep(.0, .15, l) * .9 + m.r * 1.1, 0., 1.)) * (1. - .3 * vE.y), cover * .93); // 기와와 풀과 둘레에 눈이 덮이고, 해자는 얼고, 마당에는 군데군데 남는다
        c *= mix(vec3(1.), vec3(.70, .58, .52), vT.w * .6); c += vec3(1.1, .34, .06) * vT.w * (.5 + .5 * texture(uNoise, vec2(vQ.x * .6 + uT * .13, vQ.y * .5 - uT * .21)).r) * smoothstep(.45, .8, texture(uNoise, vec2(vQ.x * 1.1 + 3., uT * .17)).g) * (.2 + l) * .6; // 그을음과 너울대는 불빛
        c *= 1. + .17 * vT.x + .08 * vT.y; c = mix(c, c * 1.42 + vec3(.045, .030, .008), vT.z); outColor = vec4(mix(c, uMistCol, mistAt(vP) * .72), a); }` }), 64, attrs, 5);
    this.shade = new Swarm(worldMaterial({ uniforms: UI, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertex: head + `out vec2 vQ; void main(){ float g = growOf(); vQ = vec2(position.x, position.y - .5) * 2.; vec3 p = aP.xyz + vec3(vQ.x * aS.x * .62 * g + aS.x * .07 * g, .05, vQ.y * aS.x * .44 * g); vec4 v = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; v.z += .9 + g * .3; vec4 k = projectionMatrix * v; gl_Position.z = k.z / k.w * gl_Position.w; }`,
      fragment: `in vec2 vQ; void main(){ float r = length(vQ) + (texture(uNoise, vQ * .35).r - .5) * .3; outColor = vec4(.05, .045, .035, (1. - smoothstep(.45, 1., r)) * .52); }` }), 64, attrs, 2);
    this.group.add(this.shade.mesh, this.body.mesh);
  }
  set(list, cut = false) {
    const old = this.by; this.by = {}; this.list = list.map(q => {
      const K = KIND[q.kind] || KIND.mid, c = this.art.cells[K.art || q.kind] || this.art.cells.mid, o = old[q.id], n = o || { id: q.id, hot: 0, pick: 0, lit: 0, burn: 0, seed: (q.x * 7.3 + q.z * 3.1) % 6.28, fac: q.fac, was: null, up: 1, smoke: 0 };
      if (cut) n.turn = null; else if (o && o.fac !== q.fac) { n.was = o.fac; n.turn = 0; }                                 // 주인이 바뀌었다: 옛 깃발이 내려가고 새 깃발이 올라간다
      if (cut) n.rise = null; else if (o && o.kind !== q.kind && o.cell) { n.was0 = { w: o.w, hh: o.hh, foot: o.foot, min: o.min, cell: o.cell }; n.rise = 0; }      // 크기가 바뀌었다
      return this.by[q.id] = Object.assign(n, q, { y: Math.max(0, this.h(q.x, q.z)), w: K.w, hh: K.w * c.ratio, foot: c.foot, peak: c.peak, dry: q.dry || 0, min: K.min, flag: K.flag, cell: c, dirty: true });
    }).sort((a, b) => a.z - b.z); this.moved = true;
  }
  flash(id, k = 1) { const c = this.by[id]; if (c) c.lit = Math.max(c.lit, k); }
  step(dt, { hot = null, pick = null, lord = null, ppu, cam, still, bare = 0 }) {
    this.t += dt; const S = [this.body, this.shade], e = cam.matrixWorld.elements; let i = 0;
    for (const c of this.list) {
      c.hot = near(c.hot, c.id === hot || lord && c.fac === lord ? 1 : 0, 12, dt); c.pick = near(c.pick, c.id === pick ? 1 : 0, 9, dt); c.lit = Math.max(0, c.lit - dt * 4); c.burn = near(c.burn, c.siege ? 1 : 0, 2.2, dt); c.ppu = ppu(c.x, c.y, c.z); c.g = Math.max(1, c.min * UI.uUi.value / (c.w * c.ppu));
      // 크기가 바뀌는 동안(1.7초): 앞의 셋째까지는 옛 그림이 내려앉고, 그 뒤로 새 그림이 솟는다. 바뀌는 순간은 먼지가 가린다
      let b = c, tall = 1; if (c.rise != null) { const t = c.rise += dt / (still ? .5 : 1.7); if (t >= 1) c.rise = null; else if (t < .32) { b = c.was0; tall = 1 - .5 * soft(t / .32); } else { const v = (t - .32) / .68; tall = .35 + .65 * (1 + 1.9 * (v - 1) ** 3 + .9 * (v - 1) ** 2); }
        if (t < .8 && c.ppu > 4) { c.air = (c.air || 0) + dt * (still ? 14 : 46); while (c.air > 1) { c.air -= 1; const a = Math.random() * 6.283, r = c.w * .5 * c.g; this.puffs.smoke(c.x + Math.cos(a) * r, c.y + .15, c.z + Math.sin(a) * r * .55, c.w * .15 * c.g, .6, DUST, c.hh * c.g * 1.15 + .4); } } }
      for (const s of S) { s.put(i, 'aP', c.x, c.y, c.z, b.min); s.put(i, 'aS', b.w, b.hh * tall, b.foot, b.cell.px); s.put(i, 'aC', b.cell.u, b.cell.v, b.cell.uw, b.cell.vh); s.put(i, 'aT', c.hot, c.pick, c.lit, c.burn); s.put(i, 'aD', c.dry, 0); } i++;
      const g = c.g * (1 + .045 * c.hot); if (c.flag && (c.fac || c.turn != null || !c.open)) {      // 주인 없는 성에는 물들이지 않은 깃발, 빈 관문에는 아무것도 없다
        const show = (1 - bare) * (c.seat === false && c.turn == null ? soft((c.ppu / UI.uUi.value - 7.4) / 1.8) : 1); let k = 1, f = c.fac; if (c.turn != null) { c.turn += dt; if (c.turn < .55) { k = 1 - c.turn / .55; f = c.was; } else { k = Math.min(1, (c.turn - .55) / .6); k = 1 - (1 - k) * (1 - k); if (c.turn > 1.2) c.turn = null; } }
        if (show < .03) c.cloth = null; else this.flags.flag(c.cloth = { a: show, x: c.x, y: c.y, z: c.z, up: c.hh * tall * (c.peak - .02 - c.foot) * g, size: c.flag * 1.08, min: 30 * c.flag, max: 74 * c.flag, pole: .95, fac: f, t: c.seed, k, front: c.hh * g * 1.15 + .7 });
      }
      if (c.burn > .3 && c.ppu > 4 && !(still && c.smoke > 40)) { c.air = (c.air || 0) + dt * (still ? 3 : 9); while (c.air > 1) { c.air -= 1; const s = c.w * .17 * g, a = (c.smoke++ % 4), ox = [-.27, .18, .02, -.09][a] * c.w * g, oy = [.30, .34, .52, .22][a] * c.hh * g, f = c.hh * g * 1.15 + .3, x = c.x + e[0] * ox + e[4] * oy, y = c.y + e[1] * ox + e[5] * oy, z = c.z + e[2] * ox + e[6] * oy; this.puffs.smoke(x, y, z, s, .62, undefined, f); if (a !== 2) this.puffs.fire(x, y, z, s * .9, f); } }
    }
    for (const s of S) s.show(i, ...s.all());
  }
  box(id) { return this.by[id] || null; }
  dispose() { this.body.dispose(); this.shade.dispose(); this.art.tex.dispose(); this.art.mask.dispose(); }
}
