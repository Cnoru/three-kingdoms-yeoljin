// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 천하의 나무와 바위. 숲이 우거진 곳에 수만 그루를 세우고, 계절마다 그림을 갈아 끼운다. 산비탈에는 바위를 놓는다. 멀어지면 솎아 낸다.
//   const art = await loadTreeArt(onStep)        그림은 assets/field/tree-*.webp와 rock-*.webp. 없는 나무는 코드로 칠한 덩어리가, 잎 진 나무는 코드로 그린 가는 가지가 맡는다
//   const t = new Trees(art, land, [{ x, z, r }]) ; await t.plant(쉬어 가기)      빈자리(성터)를 비우고 심는다
//   t.group  t.step(cam, 화면에서 1만큼의 화소)      t.dense 0~1(화질)
import * as THREE from 'three';
import { worldMaterial } from './air.js';
import { canvas, picture, rng, clamp, LIN, rest } from './layer.js';
import { DOM } from './geo.js';
import { ASSETS } from '../../root.js';

const NAMES = ['pine', 'fir', 'oak', 'willow', 'bamboo', 'poplar', 'shrub', 'maple', 'ginkgo', 'peach', 'bare', 'snowpine', 'bare2', 'twig', ...[1, 3, 5, 6, 7, 8].map(i => 'rock-' + i)], TREES = 14, IX = Object.fromEntries(NAMES.map((n, i) => [n, i]));
// 봄 여름 가을 겨울의 그림과 키(지도 단위)
const SORT = { pine: [['pine', 'pine', 'pine', 'snowpine'], .84], fir: [['fir', 'fir', 'fir', 'fir'], .98], oak: [['oak', 'oak', 'oak', 'bare'], .64], maple: [['oak', 'oak', 'maple', 'bare2'], .62], ginkgo: [['oak', 'oak', 'ginkgo', 'bare'], .66], peach: [['peach', 'oak', 'maple', 'twig'], .52], willow: [['willow', 'willow', 'willow', 'bare2'], .60], poplar: [['poplar', 'poplar', 'poplar', 'bare2'], .80], bamboo: [['bamboo', 'bamboo', 'bamboo', 'bamboo'], .64], shrub: [['shrub', 'shrub', 'shrub', 'twig'], .28] };
const ROCK = [.44, .40, .66, .28, .40, .56];                    // 바위의 키
const CELL = 208, COLS = 5, ROWS = 4, TILE = 16;
export async function loadTreeArt(onStep) {
  const cv = canvas(CELL * COLS, CELL * ROWS), g = cv.getContext('2d', { willReadFrequently: true }), asp = []; g.imageSmoothingQuality = 'high'; let n = 0;
  await Promise.all(NAMES.map(async (k, i) => {
    const rock = i >= TREES, bare = BARE[k], p = bare ? null : await picture(`${ASSETS}field/${rock ? '' : 'tree-'}${k}.webp`), cx = i % COLS * CELL, cy = Math.floor(i / COLS) * CELL; let w = CELL * .7, h = CELL - 8; await rest();
    if (p) { const H = p.height * (rock ? 1 : .976), s = Math.min((CELL - 8) / p.width, (CELL - 8) / H); w = p.width * s; h = H * s; g.drawImage(p, 0, 0, p.width, H, cx + (CELL - w) / 2, cy + CELL - 4 - h, w, h); p.close?.(); } else if (bare) [w, h] = await leafless(g, cx + CELL / 2, cy + CELL - 4, CELL - 10, ...bare); else if (!rock) clump(g, k, cx + CELL / 2, cy + CELL - 4, w, h, i);
    asp[i] = [w / h, w, h, cx + (CELL - w) / 2, cy + CELL - 4 - h]; onStep?.(++n / NAMES.length);
  }));
  const gain = []; for (let i = 0; i < NAMES.length; i++) { await rest(); gain.push(level(g, i % COLS * CELL, Math.floor(i / COLS) * CELL, WANT[NAMES[i]] || (i < TREES ? .115 : .215))); } const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 2;
  return { tex, cell: asp.map(([, w, h, x, y]) => new THREE.Vector4(x / cv.width, 1 - (y + h) / cv.height, w / cv.width, h / cv.height)), asp: asp.map((a, i) => new THREE.Vector3(a[0], a[2], gain[i])) };
}
// 그림의 가운데 밝기(선형)를 재어 바라는 밝기로 맞출 곱을 구한다
const WANT = { maple: .118, ginkgo: .27, peach: .34, bare: .070, bare2: .078, twig: .105, snowpine: .20, willow: .145, bamboo: .115, fir: .068, pine: .076, oak: .108, poplar: .120, shrub: .095 };
function level(g, x, y, want) { const d = g.getImageData(x, y, CELL, CELL).data; let s = 0, n = 0; for (let i = 0; i < d.length; i += 4 * 3) if (d[i + 3] > 200) { s += .2126 * LIN[d[i]] + .7152 * LIN[d[i + 1]] + .0722 * LIN[d[i + 2]]; n++; } return n ? clamp(want / Math.max(.01, s / n), .45, 1.6) : 1; }
// 잎 진 나무 셋: [씨앗, 바탕색, 볕 든 색, 잔가지 색, 모양]. 굵은 줄기가 갈라질수록 가늘어지고, 마디마다 조금씩 꺾이며, 끝에는 실가지가 달린다. 뿌리목은 땅으로 퍼진다
const BARE = { bare: [47, '#46301f', '#94745a', '#5a4536', { rx: .47, ry: .37, cy: -.60 }], bare2: [11, '#4a3124', '#9a7860', '#604838', { rx: .52, ry: .34, cy: -.57, fork: .17, lean: .16 }], twig: [7, '#6a352c', '#b06a55', '#84463d', { stems: 6, fork: .15, trunk: .026, rx: .54, ry: .33, cy: -.30, twig: .0085, deep: 5, buds: ['#c25a52', '#e2a196'] }] };
async function limbs(seed, { stems = 1, rx = .46, ry = .37, cy = -.60, fork = .21, trunk = .092, twig = .0056, lean = .08, deep = 7 }) {      // [x0, y0, x1, y1, 앞 굵기, 뒤 굵기]들
  const r = rng(seed), L = [], T = [], Q = [], far = (x, y) => Math.hypot(x / rx, (y - cy) / ry);
  for (let s = 0; s < stems; s++) { const t = stems > 1 ? s / (stems - 1) - .5 : 0; Q.push([t * .09, 0, -Math.PI / 2 + t * 1.75 + (r() - .5) * 2 * lean, fork * (.85 + r() * .35), trunk * (stems > 1 ? .7 + r() * .6 : 1), 0]); }
  while (Q.length && L.length < 2600) {
    if (L.length % 40 === 0) await rest(); let [x, y, a, len, w, d] = Q.shift(); const at = L.length, n = Math.max(2, Math.round(len / .026)), st = len / n, w1 = Math.max(twig, w * .80), turn = (r() - .5) * (d ? .7 : .3);
    for (let i = 0; i < n; i++) {
      const out = Math.atan2(y + fork * 1.1, x); a += (r() - .5) * (d ? .46 : .16) + turn / n + (d ? Math.sin(out - a) * .13 : 0) - Math.max(0, Math.sin(a)) * .3 * Math.sign(Math.cos(a) || 1); const nx = x + Math.cos(a) * st, ny = y + Math.sin(a) * st, u = i / n, v = (i + 1) / n; L.push([x, y, nx, ny, w + (w1 - w) * u, w + (w1 - w) * v]); x = nx; y = ny;
      if (d < deep - 1 && (d || i > n * .62) && r() < (w1 > twig * 2 ? .24 : .13) && (d < 2 || far(x, y) < 1.02)) Q.push([x, y, a + (r() < .5 ? -1 : 1) * (.5 + r() * .6), len * (.45 + r() * .35), Math.max(twig, w1 * (.32 + r() * .22)), d + 1]);
    }
    if (d < deep && len > .028 && (d < 2 || far(x, y) < 1)) { const s = .34 + r() * .32, k = (d ? .75 : 1.05) + r() * .5; Q.push([x, y, a - k * (1 - s), len * (.70 + r() * .20), Math.max(twig, w1 * Math.sqrt(s) * 1.02), d + 1], [x, y, a + k * s, len * (.70 + r() * .20), Math.max(twig, w1 * Math.sqrt(1 - s) * 1.02), d + 1]); } else { T.push([x, y]); for (let j = at; j < L.length; j++) { L[j][4] = w + (twig * .8 - w) * (j - at) / n; L[j][5] = w + (twig * .8 - w) * (j - at + 1) / n; } }
  }
  if (stems === 1) for (const [a, l] of [[.10, .085], [.55, .05], [2.62, .05], [3.02, .09]]) { let x = Math.cos(a) * trunk * .18, y = -.030, w = trunk * .62; for (let i = 0; i < 4; i++) { const nx = x + Math.cos(a) * l / 4, ny = Math.min(.004, y + .012 + Math.sin(a) * .006); L.push([x, y, nx, ny, w * (1 - i * .22), w * (1 - (i + 1) * .22)]); x = nx; y = ny; } }
  return [L, T, r];
}
async function leafless(g, cx, by, S, seed, dark, light, thin, shape) {
  const [L, T, r] = await limbs(seed, shape); let x0 = 9, x1 = -9, y0 = 9; for (const [, , x, y] of L) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); }
  const k = (S - 6) / Math.max(x1 - x0, -y0), X = x => cx + (x - (x0 + x1) / 2) * k, Y = y => by - 3 + y * k, pass = async (color, pick, wide, dx = 0, dy = 0) => { let n = 0; for (const [a, b, c, d, u, v] of L) { const w = (u + v) / 2 * k; if (!pick(w)) continue; if (n % 200 === 0) { if (n) await rest(); g.strokeStyle = color; g.lineCap = 'round'; } n++; g.lineWidth = wide(w); g.beginPath(); g.moveTo(X(a) + dx * w, Y(b) + dy * w); g.lineTo(X(c) + dx * w, Y(d) + dy * w); g.stroke(); } };      // 다른 나무도 같은 붓으로 그리고 있어서, 쉬고 나면 색부터 다시 잡는다
  await pass(thin, w => w <= 3.2, w => w); await pass('#22140e', w => w > 3.6, w => w + Math.min(1.3, (w - 3.6) * .6)); await pass(dark, w => w > 2.6, w => w); await pass(light, w => w > 3.2, w => w * .34, -.24, -.10); await pass('#2c1a12', w => w > 6, w => w * .20, .30, .06);      // 볕은 왼쪽 위에서 든다
  if (shape.buds) for (const [x, y] of T) { if (r() < .4) continue; g.fillStyle = shape.buds[r() < .35 ? 1 : 0]; g.beginPath(); g.arc(X(x), Y(y), 1.3 + r() * 1.4, 0, 7); g.fill(); }
  return [(x1 - x0) * k + 6, -y0 * k + 6];
}
function clump(g, k, x, y, w, h, seed) {                                  // 그림이 없을 때의 나무
  const C = { pine: '#3f6a4a', fir: '#35614c', oak: '#6c8a3e', willow: '#8fa84e', bamboo: '#7fa551', poplar: '#6f9147', shrub: '#7c8a48', maple: '#c4482a', ginkgo: '#dcab35', peach: '#e8a3ae', bare: '#6b5546', snowpine: '#8fa3a0' }[k], r = rng(seed + 9), c = new THREE.Color(C), cone = /pine|fir/.test(k); g.fillStyle = '#4a3526'; g.fillRect(x - 5, y - h * .4, 10, h * .4);
  for (let i = 0; i < 420; i++) { const v = Math.pow(r(), .9), hw = cone ? (1 - v) * w * .46 + 6 : Math.sin(Math.PI * clamp(v * .92 + .06, 0, 1)) * w * .46, u = (r() * 2 - 1) * hw, l = clamp(.62 - u / w * .7 + v * .35 + (r() - .5) * .35, .25, 1.25); g.fillStyle = `rgb(${[c.r, c.g, c.b].map(q => Math.round(Math.pow(clamp(q * l, 0, 1), 1 / 2.2) * 255)).join()})`; g.beginPath(); g.ellipse(x + u, y - h * .16 - v * h * .82, 7 + r() * 8, 5 + r() * 5, r() * 3, 0, 7); g.fill(); }
}

export class Trees {
  constructor(art, land, holes) {
    this.art = art; this.land = land; this.holes = holes.map(h => ({ ...h, y: land.heightAt(h.x, h.z) })); this.group = new THREE.Group(); this.tiles = []; this.dense = 1; this.count = 0;
    this.u = { uArt: { value: art.tex }, uCell: { value: art.cell }, uAsp: { value: art.asp }, uDense: { value: 1 } };
    this.mat = worldMaterial({ uniforms: this.u, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.ZeroFactor, vertex: `in vec4 aP, aK, aQ; uniform vec4 uCell[20]; uniform vec3 uAsp[20]; uniform float uDense; out vec2 vUv; out vec3 vP, vL; flat out float vM; flat out vec4 vS; flat out float vHue; out float vUp; // aP 자리+난수, aK 계절마다의 그림(-1은 그 철에 없음), aQ 키 솎는차례 뒤집기 밝기
      void main(){ float r = fract(aP.w * 7.31), a = uSeason.x, b = a + uSeason.y, c = b + uSeason.z; float kk = r < a ? aK.x : r < b ? aK.y : r < c ? aK.z : aK.w; int k = int(max(kk, 0.) + .5); if (k == 11 && snowAt(aP.z, aP.y, aP.w) < .3) k = 0; // 눈이 안 오는 남쪽의 소나무는 겨울에도 푸르다
        float ppu = ppuAt(aP.xyz), keep = smoothstep(8., 30., ppu) * uDense * 1.12, up = kk < -.5 ? 0. : smoothstep(0., .10, keep - aQ.y), s = aQ.x * up * mix(1.40, 1., smoothstep(12., 42., ppu)), live = edgeLife(aP.xz); vec3 as = uAsp[k]; float own = fract(aP.w * 23.17); vec2 q = vec2(position.x * as.x * mix(.88, 1.16, own), position.y * mix(1.06, .95, own)) * s; // 나무마다 조금 홀쭉하거나 퍼졌다
        if (k < 14) q.x += sin(uT * (1.1 + aP.w) + aP.x * .8 + aP.z * .6) * .022 * position.y * position.y * s; vec4 e = uCell[k]; vUv = e.xy + vec2(aQ.z > .5 ? .5 - position.x : position.x + .5, position.y) * e.zw; vP = aP.xyz + vec3(0., position.y * s, 0.); vUp = position.y;
        vL = mix(vec3(.42, .54, .60), vec3(1.10, 1.10, .98) * mix(vec3(.907), uSunCol, .5), 1. - .75 * cloudShade(aP.xz)) * aQ.w * as.z; vS = vec4(snowAt(aP.z, aP.y, aP.w) * (k == 10 || k == 12 || k == 13 ? .3 : 1.), live, aP.w, float(k)); vHue = clamp(fract(aP.w * 13.7) * .66 + textureLod(uNoise, aP.xz * .033, 0.).g * .9 - .28, 0., 1.); vM = clamp(log2(as.y / max(1., s * ppu)) - .35, 0., 4.); gl_Position = up <= 0. || live < .6 ? vec4(2., 2., 2., 1.) : standUp(aP.xyz - vec3(0., .02, 0.), q, .16 + s * .22); }`,
    fragment: `uniform sampler2D uArt; // 가을의 단풍은 나무마다 진홍, 주홍, 감빛으로(그림의 밝고 어두운 잎은 그대로 살린다). 참나무는 누런 풀빛, 버들과 사시나무와 떨기는 누렇게, 바위의 이끼는 바래게
      vec3 autumn(vec3 c, float leaf, float k, float h){ if (k > 6.5 && k < 7.5) { c *= h < .26 ? mix(vec3(.86, .46, 1.45), vec3(1.02, .84, 1.30), h / .26) : h < .70 ? mix(vec3(1.02, .84, 1.30), vec3(1.16, 1.85, 1.05), (h - .26) / .44) : mix(vec3(1.16, 1.85, 1.05), vec3(1.20, 2.90, 1.), (h - .70) / .30); return mix(vec3(lumaOf(c)), c, .95) * 1.06; }
        vec3 f = k > 13.5 ? vec3(1.3, .95, .7) : k > 1.5 && k < 2.5 ? mix(vec3(1.42, .94, .62), vec3(2.10, .96, .42), h) : k > 5.5 && k < 6.5 ? mix(vec3(1.5, .98, .6), vec3(2.1, .72, .5), step(.5, h)) : k > 4.5 && k < 5.5 ? vec3(2., 1.16, .5) : k > 2.5 && k < 3.5 ? vec3(1.22, 1., .66) : vec3(1.); return mix(c, c * f, leaf); }
      in vec2 vUv; in vec3 vP, vL; flat in float vM, vHue; flat in vec4 vS; in float vUp;
      void main(){ vec4 t = textureLod(uArt, vUv, vM); bool thin = vS.w == 10. || vS.w == 12. || vS.w == 13.; float a = t.a * (1. + vM * (thin ? .12 : .22)); a = thin ? smoothstep(.08, .86, a) : clamp((a - .5) / max(fwidth(a), .0001) + .5, 0., 1.); if (a < (thin ? .12 : .35)) discard; // 잎 진 나무의 실가지는 멀리서 옅게 비치게 두고, 빈 곳과 섞여 어두워진 색을 되돌린다
        vec3 c = thin ? t.rgb / max(t.a, .05) : t.rgb; float k = vS.w, l0 = lumaOf(c), rg = c.r / max(c.g, .001), bg = c.b / max(c.g, .001), green = uSeason.x + uSeason.y;
        float leaf = k > 13.5 ? smoothstep(1.02, .80, rg) * smoothstep(.95, .62, bg) : max(smoothstep(1.24, 1.04, rg) * smoothstep(1.02, .74, bg), smoothstep(1.95, 1.55, rg) * smoothstep(.36, .24, bg)); // 잎과 잎 끝의 금빛(바위에서는 이끼만). 줄기는 파랑이 더 섞여 있어 걸리지 않는다
        if (k > 13.5) c = mix(vec3(l0), c, .86) * vec3(1.05, 1., .90); else {
          c = mix(c, mix(vec3(l0), c, k < 1.5 ? .80 : .90), leaf); c.r = mix(c.r, min(c.r, c.g * (uSeason.x * .92 + uSeason.y * .80) / max(green, .001)), leaf * green); // 봄여름에는 노을 든 잎 끝까지 풀빛으로
          vec3 own = k < 1.5 ? mix(vec3(.90, 1., 1.02), vec3(1.06, 1.02, .88), vHue) : k > 2.5 && k < 5.5 ? mix(vec3(.80, .98, .88), vec3(.98, 1.04, .82), vHue) : mix(vec3(.76, .94, .98), vec3(1.10, 1.08, .82), vHue); // 나무마다 조금씩 다른 풀빛
          c = mix(c, c * own * (uSeason.x * vec3(1.22, 1.30, 1.) + uSeason.y * vec3(.90, 1.06, .92)) / max(green, .001), leaf * green); }
        c = mix(c, autumn(c, leaf, k, vHue), uSeason.z); c = mix(c, vec3(lumaOf(c)), uSeason.w * .3); c *= vL * mix(.66, 1.14, vUp);
        float cap = vS.x * max(smoothstep(.25, .9, vUp + (l0 - .1) * 1.6) * .72, k > 10.5 && k < 11.5 ? smoothstep(.22, .50, l0) : 0.); c = mix(c, mix(vec3(.40, .50, .66), vec3(.90, .90, .89), clamp(l0 * 1.5 * (.62 + .6 * vUp) + .06, 0., 1.)), cap); // 눈은 햇빛에 희고 그늘에 푸르다
        c = mix(vec3(lumaOf(c)) * vec3(.95, .86, .72) + .10, c, vS.y); outColor = vec4(misty(c, vP), a); }` });
  }
  // 심기. 0.5 단위 한 줄마다 pause(얼마나 됐는지)를 기다리며 조금씩 나아간다. 한 칸(16)을 한꺼번에 심으면 바쁜 컴퓨터에서 화면이 0.05초까지 멈춘다
  async plant(pause) {
    const L = this.land, R = rng(20251), W = rng(77), G = .53, nx = Math.ceil(DOM.w / TILE), nz = Math.ceil(DOM.h / TILE), cl = (x, z, s) => { const h = Math.sin(Math.floor(x / s) * 127.1 + Math.floor(z / s) * 311.7) * 43758.5453; return h - Math.floor(h); }, near = (x, z, m) => { for (const h of this.holes) { const dz = z - h.z, d = Math.hypot((x - h.x) * .94, dz * (dz > 0 ? .64 : 1)); if (d < h.r + m) return true; } return false; };
    const cs = (x, z, s) => { x /= s; z /= s; const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (cl(i, j, 1) * (1 - a) + cl(i + 1, j, 1) * a) * (1 - b) + (cl(i, j + 1, 1) * (1 - a) + cl(i + 1, j + 1, 1) * a) * b; };
    // 성보다 남쪽의 높은 산에 선 나무는 화면에서 성을 가린다. 땅이 높을수록 멀리까지 비운다(가장자리는 들쭉날쭉하게)
    const hides = (x, z, y, t) => { for (const h of this.holes) { const dz = z - h.z; if (dz <= 0 || dz > 11 || Math.abs(x - h.x) > h.r * 1.3) continue; const n = .80 + .42 * cs(x + 5, z, 1.3); if (Math.abs(x - h.x) < h.r * 1.06 * n && dz < ((y + t - h.y) * 1.75 + .9) * n) return true; } return false; };
    const kind = (x, z, y, lat, dry, water) => { const r = R(), c = cs(x + 31, z + 7, 5.2) * .62 + r * .38 + clamp((y - 1.4) * .09, -.08, .24), q = cs(x - 17, z + 43, 6.4) * .62 + R() * .38; if (water > 0 && water < .8 && r < .5) return 'willow'; if (dry > .5) return q < .66 ? 'shrub' : 'poplar'; if (c > .62) return R() < (y > 1.6 ? .86 : .68) ? 'fir' : 'pine'; if (lat > 34.8) return q < .40 ? 'maple' : q < .64 ? 'oak' : q < .80 ? 'poplar' : 'ginkgo'; if (lat < 28.8) return q < .36 ? 'bamboo' : q < .74 ? 'oak' : 'maple'; return q < .22 ? 'bamboo' : q < .46 ? 'oak' : q < .76 ? 'maple' : q < .90 ? 'ginkgo' : 'peach'; };
    for (let j = 0; j < nz; j++) { for (let i = 0; i < nx; i++) {
      const x0 = DOM.x + i * TILE, z0 = DOM.z + j * TILE, B = []; for (let gz = 0; gz < TILE; gz += G) { if (pause) await pause((j * nx + i) / (nx * nz)); for (let gx = 0; gx < TILE; gx += G) {
        const x = x0 + gx + (R() - .5) * G * .9, z = z0 + gz + (R() - .5) * G * .9, f = L.forestAt(x, z), w = L.waterAt(x, z); if (w < .12) continue; const y = L.heightAt(x, z); let p = Math.pow(clamp((f + (cs(x, z, 3.7) * .6 + cs(x + 9, z - 5, 1.6) * .4 - .5) * .62 - .36) / .42, 0, 1), 1.3) * .74 * (1 - .75 * (L.farmAt?.(x, z) || 0) * clamp(1.4 - y, 0, 1)); if (w < .8) p += .10; const way = L.roadAt(x, z); if (y > 1.1 && R() < (.0035 + .012 * clamp(L.slopeAt(x, z) - .4, 0, 1)) * (1 - .8 * L.dryAt(x, z)) && way > .6 && w > .5 && !near(x, z, .3) && !hides(x, z, y, .5)) { this.rock(B, x, y, z, R); continue; } if (R() > p) continue; if (y > 6.1 || y < -.05 || L.slopeAt(x, z) > 1.25 || way < .5 || (way < .95 && R() < .55) || near(x, z, 0) || hides(x, z, y, 1.15)) continue;
        this.one(B, x, y, z, kind(x, z, y, 32.85 - z * .1, L.dryAt(x, z), w), R);
      } }
      for (const h of this.holes) if (h.x >= x0 && h.x < x0 + TILE && h.z >= z0 && h.z < z0 + TILE) for (let k = 0; k < 26; k++) { const a = R() * 6.283, d = h.r + .2 + R() * 1.6, sn = Math.sin(a), x = h.x + Math.cos(a) * d / .94, z = h.z + sn * d; if (sn > .3) continue; if (L.waterAt(x, z) < .15 || L.roadAt(x, z) < .5 || L.slopeAt(x, z) > 1) continue; this.one(B, x, L.heightAt(x, z), z, ['peach', 'willow', 'oak', 'shrub', 'maple'][Math.floor(R() * 5)], R); }   // 성 둘레의 과수와 버들
      this.winter(B, W); if (B.length) this.tile(B, x0, z0);
    } }
  }
  rock(B, x, y, z, R) { const i = Math.floor(R() * ROCK.length), k = TREES + i; B.push([x, y - .03, z, R(), k, k, k, k, ROCK[i] * (.7 + .9 * R() * R()), R() * .5, R() < .5 ? 0 : 1, .9 + .2 * R()]); }
  one(B, x, y, z, k, R) { const [p, h] = SORT[k], q = R(); B.push([x, y, z, R(), ...p.map(n => IX[n]), h * (.72 + .62 * q * (.4 + .6 * q)), R(), R() < .5 ? 0 : 1, .86 + .28 * R()]); }
  // 겨울에는 외따로 선 잎 진 나무를 솎고, 남은 나무 곁에 한두 그루를 더 세워 몇 그루씩 모아 보이게 한다. 숲에서도 조금 솎는다. 그림 자리의 -1은 그 철에는 서 있지 않다는 뜻이다
  winter(B, R) {
    const S = 1.2, C = new Map(), key = (i, j) => i * 4096 + j, more = []; for (const b of B) { const k = key(Math.floor(b[0] / S), Math.floor(b[2] / S)); C.set(k, (C.get(k) || 0) + 1); }
    for (const b of B) {
      const w = b[7]; if (w !== IX.bare && w !== IX.bare2 && w !== IX.twig) continue; const i = Math.floor(b[0] / S), j = Math.floor(b[2] / S); let n = -1; for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) n += C.get(key(i + u, j + v)) || 0;
      if (R() < (n < 3 ? .62 : n < 8 ? .40 : .30)) { b[7] = -1; continue; } if (n >= 3) continue;
      for (let m = 1 + (R() < .55 ? 1 : 0); m--;) { const a = R() * 6.283, d = .34 + R() * .34, x = b[0] + Math.cos(a) * d, z = b[2] + Math.sin(a) * d * .8; if (this.land.waterAt(x, z) < .15 || this.land.roadAt(x, z) < .5) continue; more.push([x, this.land.heightAt(x, z), z, R(), -1, -1, -1, w === IX.twig ? w : R() < .5 ? IX.bare : IX.bare2, b[8] * (.58 + .34 * R()), b[9], R() < .5 ? 0 : 1, .86 + .28 * R()]); }
    }
    B.push(...more);
  }
  tile(B, x0, z0) {
    B.sort((a, b) => a[2] - b[2]); const n = B.length, g = new THREE.InstancedBufferGeometry(); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('position', QUAD); let top = 0; for (const [k, o] of [['aP', 0], ['aK', 4], ['aQ', 8]]) { const a = new Float32Array(n * 4); B.forEach((b, i) => { a.set(b.slice(o, o + 4), i * 4); if (!o) top = Math.max(top, b[1]); }); g.setAttribute(k, new THREE.InstancedBufferAttribute(a, 4)); } g.instanceCount = n;
    const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 6; this.group.add(m); this.tiles.push({ m, s: new THREE.Sphere(new THREE.Vector3(x0 + TILE / 2, top / 2, z0 + TILE / 2), TILE * .74 + top / 2 + 1) }); this.count += n;
  }
  step(cam, ppu) { this.u.uDense.value = this.dense; const on = ppu > 5.5; this.group.visible = on; if (!on) return; const F = this._f ||= new THREE.Frustum(), M = this._m ||= new THREE.Matrix4(); F.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const c = cam.position; this.tiles.sort((a, b) => a.d - b.d); for (const t of this.tiles) { t.m.visible = F.intersectsSphere(t.s); t.d = t.s.center.distanceToSquared(c); t.m.renderOrder = 6; } }
  dispose() { for (const t of this.tiles) t.m.geometry.dispose(); this.mat.dispose(); this.art.tex.dispose(); }
}
const QUAD = new THREE.BufferAttribute(new Float32Array([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0]), 3);
