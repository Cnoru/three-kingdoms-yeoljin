// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 효과 공용 부품: 시계, 크기의 기준, 땅 높이 그림, 미리 잡아 둔 자리 묶음(Pool), 난수, 색띠
// 움직임은 모두 그래픽카드가 계산한다. CPU는 태어날 때 숫자를 한 번 적어 넣기만 한다.
import * as THREE from 'three';
import { GU } from '../paint.js';
import { loadTexture } from '../gfx.js';
import { WIND } from '../../battle/cast.js';
import { W as ZW } from '../../battle/const.js';
import { TALLNESS } from '../chars/index.js';

export { WIND };                                          // 준비 동작(tick). 규칙이 정한 값을 그대로 쓴다
export const MAN = TALLNESS.foot;                         // 화면에 선 병사의 키(m). 인물의 크기(chars/index.js의 TALLNESS)를 바꾸면 효과의 크기도 따라간다
export const S = MAN / 3.6;                               // 효과의 크기, 높이, 튀는 빠르기에 곱하는 배율. 기술이 닿는 거리와 폭(m)에는 곱하지 않는다

// uT 싸움 시계(느려지거나 멈춘다). uR 진짜 시계(시간이 멈춘 동안에도 흐른다: 겨눔과 명령 표시)
export const F = {
  uT: { value: 0 }, uR: { value: 0 }, uGround: { value: null }, uGArea: { value: new THREE.Vector4(-2.5 * ZW, -44, 1 / (5 * ZW), 1 / 88) }, uSnow: { value: 0 },
  uCamR: { value: new THREE.Vector3(1, 0, 0) }, uCamU: { value: new THREE.Vector3(0, 1, 0) }, uCamF: { value: new THREE.Vector3(0, 0, -1) }, uWind: { value: new THREE.Vector2(.9, .15) },
  uMen: { value: [0, 0, 0, 0].map(() => new THREE.Vector4()) },      // 싸우는 장수 넷까지: (몸 가운데 x, y, z, 1). 큰 그림이 그 앞을 가리면 둘레가 옅어진다(glsl.js의 veil)
  uFenA: { value: Array.from({ length: 32 }, () => new THREE.Vector4()) }, uFenB: { value: Array.from({ length: 32 }, () => new THREE.Vector4()) }, uFenC: { value: Array.from({ length: 32 }, () => new THREE.Vector4(-1, 0, 0, 0)) },      // 울타리 서른둘(아래의 Fence)
  uBits: { value: null }, uBrush: { value: null }, uMarks: { value: null }, uFlame: { value: null }, uBoom: { value: null }, uRamp: { value: null },
};
export const V4 = (x = 0, y = 0, z = 0, w = 0) => new THREE.Vector4(x, y, z, w);
// 울타리: 무장기가 실제로 때리는 넓이. 무장기를 그리는 동안(pen.now) 태어난 자국과 물결과 알갱이는 모두 이 끝에서 옅어진다. 그려진 만큼이 곧 쓰러지는 만큼이다.
//   사람 키의 두 배쯤부터는 풀어 준다(용과 호랑이, 기둥과 빛은 하늘에서 넓어도 된다). m 모양(0 원, 1 길, 2 부채꼴, 3 갈래: glsl.js의 ZONE), P 크기 넷, (cx, cz, cr) 쓴 장수의 발밑은 넓이 밖이어도 그린다
export class Fence { constructor(m, x, z, dx, dz, P, cx = x, cz = z, cr = 0) { this.a = V4(x, z, dx, dz); this.b = V4(P[0], P[1] || 0, P[2] || 0, P[3] || 0); this.c = V4(m, cx, cz, cr); this.slot = -1; } }
export const pen = { now: null }; const POSTS = []; let post = 0;
export function slotOf(f) { if (!f) return 0; if (POSTS[f.slot] !== f) { f.slot = post = (post + 1) % 32; POSTS[post] = f; F.uFenA.value[post].copy(f.a); F.uFenB.value[post].copy(f.b); F.uFenC.value[post].copy(f.c); } return f.slot + 1; }
// 물감이 먼저, 빛은 나중: 미리 곱한 알파 하나로 덮기와 더하기를 함께 그린다
export const PREMUL = { transparent: true, depthWrite: false, depthTest: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
export const material = ({ uniforms = {}, vert, frag, ...o }) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, ...PREMUL, ...o, vertexShader: vert, fragmentShader: frag, uniforms: { ...GU, ...F, ...uniforms } });

// 색띠 16줄. [자리x1000, 색, …] 왼쪽이 짙은 물감, 오른쪽이 밝은 물감. 효과의 색은 모두 여기서만 나온다
export const SEASON = { snow: 0 };                          // 눈밭이면 1. 흙먼지가 눈가루 빛으로 바뀐다(fx.setGround이 정한다)
export const R = { fire: 0, blue: 1, poison: 2, gold: 3, jade: 4, ice: 5, blood: 6, smoke: 7, bolt: 8, water: 9, pink: 10, earth: 11, pale: 12, steel: 13, spirit: 14, sun: 15, venom: 16, night: 17 };
const RAMPS = [
  [0, 0x1c0b08, 140, 0x4a1009, 250, 0xa8260d, 420, 0xe6601a, 600, 0xfba62e, 800, 0xffe08a, 1000, 0xfff6dc], [0, 0x050a1c, 180, 0x0c2358, 380, 0x1f5bb8, 580, 0x4fa6ee, 780, 0xa6e0ff, 1000, 0xf4fdff],
  [0, 0x0d0616, 200, 0x2a1048, 420, 0x5b2a92, 620, 0x9456cc, 820, 0xc99af0, 1000, 0xf6e6ff], [0, 0x1f0f04, 180, 0x5a2f08, 380, 0xb06a12, 580, 0xeca92c, 790, 0xffdc80, 1000, 0xfffbe6],
  [0, 0x03130f, 180, 0x07382e, 380, 0x128068, 580, 0x36c99e, 790, 0xa0f6d6, 1000, 0xf2fffa], [0, 0x0a1a2c, 200, 0x1f4c74, 420, 0x4f9cc8, 640, 0x9ed8f2, 840, 0xdcf5ff, 1000, 0xffffff],
  [0, 0x140304, 180, 0x4a070b, 380, 0x9c1318, 580, 0xdc3426, 790, 0xff8258, 1000, 0xffe6cc], [0, 0x0d0a09, 250, 0x251e1b, 500, 0x4c4440, 750, 0x8d847b, 1000, 0xded5c6],
  [0, 0x0a0820, 180, 0x2c2478, 380, 0x5f5ae0, 580, 0x9fb6ff, 780, 0xdfeaff, 1000, 0xffffff], [0, 0x07202a, 200, 0x0e4350, 420, 0x1f7282, 620, 0x55aab2, 820, 0xb6e0dc, 1000, 0xf8fffb],
  [0, 0x1a0618, 180, 0x5a1650, 380, 0xb23a8c, 580, 0xec79b8, 790, 0xffbfe0, 1000, 0xfff2fa], [0, 0x140d08, 220, 0x3a281a, 440, 0x6e5136, 660, 0xa58457, 840, 0xd2b88a, 1000, 0xf3e6c8],
  [0, 0x2a1d08, 200, 0x7a5a20, 420, 0xd2a850, 620, 0xf6dfa0, 820, 0xfff6dc, 1000, 0xffffff], [0, 0x10131a, 220, 0x3a4350, 440, 0x77838f, 660, 0xb4c0ca, 840, 0xe2ebf0, 1000, 0xffffff],
  [0, 0x061616, 220, 0x103c3a, 440, 0x3c8a80, 660, 0x8cd0bc, 840, 0xd2f4e2, 1000, 0xfafff8], [0, 0x1a0c02, 200, 0x6a2c04, 400, 0xd06a08, 600, 0xffae28, 800, 0xffe890, 1000, 0xffffff],
  [0, 0x0c1405, 180, 0x23400b, 380, 0x517f16, 580, 0x90bf2a, 790, 0xd2ec6c, 1000, 0xfbffd8], [0, 0x04060e, 220, 0x0f1830, 440, 0x263b64, 660, 0x5b7bab, 840, 0xadc6e2, 1000, 0xf4f9ff],
];
export const ROWS = RAMPS.length;
export function rampTexture() {
  const W = 256, d = new Uint8Array(W * ROWS * 4); RAMPS.forEach((r, row) => { for (let i = 0, k = 0; i < W; i++) { const t = i / (W - 1) * 1000; while (k < r.length - 4 && t > r[k + 2]) k += 2; const q = Math.min(1, Math.max(0, (t - r[k]) / (r[k + 2] - r[k]))), o = (row * W + i) * 4; for (let c = 0; c < 3; c++) { const s = 16 - c * 8, a = r[k + 1] >> s & 255, b = r[k + 3] >> s & 255; d[o + c] = a + (b - a) * q; } d[o + 3] = 255; } });
  const t = new THREE.DataTexture(d, W, ROWS, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
// 그림판 다섯 장. 없으면 빈 그림으로 이어 간다
const blank = v => { const t = new THREE.DataTexture(new Uint8Array([v, v, v, v]), 1, 1); t.needsUpdate = true; return t; };
export async function loadSheets(path) {
  F.uRamp.value ||= rampTexture(); await Promise.all([['uBits', 'bits'], ['uBrush', 'brush', true], ['uMarks', 'marks'], ['uFlame', 'flame'], ['uBoom', 'boom']].map(async ([k, n, rep]) => { if (F[k].value) return; const t = await loadTexture(path + n + '.webp', { srgb: false, aniso: 4, repeat: false }) || blank(0); if (rep) t.wrapS = THREE.RepeatWrapping; F[k].value = t; }));
}
// 매 프레임: 카메라의 축
export function frameAxes(cam) { const e = cam.matrixWorld.elements; F.uCamR.value.set(e[0], e[1], e[2]).normalize(); F.uCamU.value.set(e[4], e[5], e[6]).normalize(); F.uCamF.value.set(-e[8], -e[9], -e[10]).normalize(); }

// 자리 묶음. v4: 한 개가 쓰는 vec4 수
export class Pool {
  constructor(cap, v4, geo) {
    this.cap = cap; this.st = v4 * 4; this.a = new Float32Array(cap * this.st); this.buf = new THREE.InstancedInterleavedBuffer(this.a, this.st, 1); this.buf.setUsage(THREE.DynamicDrawUsage);
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); for (let i = 0; i < v4; i++) g.setAttribute('i' + i, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4));
    g.instanceCount = 0; this.head = 0; this.top = 0; this.lo = cap; this.hi = -1; this.end = [-1, -1]; this.range = { start: 0, count: 0 }; this.mesh = null;
  }
  attach(material, order, scene) { const m = this.mesh = new THREE.Mesh(this.geo, material); m.frustumCulled = false; m.renderOrder = order; m.visible = false; m.matrixAutoUpdate = false; scene.add(m); return this; }
  // 다음 자리의 시작 번호를 준다. until: 사라지는 시각, clock: 0 싸움 시계 1 진짜 시계
  next(until, clock) { const i = this.head; this.head = i + 1 === this.cap ? 0 : i + 1; if (i >= this.top) this.top = i + 1; if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i; if (until > this.end[clock]) this.end[clock] = until; return i * this.st; }
  flush() {
    if (this.top && F.uT.value > this.end[0] && F.uR.value > this.end[1]) { this.head = this.top = 0; this.lo = this.cap; this.hi = -1; }
    // 아직 그래픽카드에 올라가지 않은 범위가 남아 있으면 합친다(그리기 사이에 update가 여러 번 불려도 잃지 않는다)
    if (this.hi >= this.lo) { const r = this.range, b = this.buf; let s = this.lo * this.st, e = (this.hi + 1) * this.st; if (b.updateRanges.length) { s = Math.min(s, r.start); e = Math.max(e, r.start + r.count); } r.start = s; r.count = e - s; b.updateRanges.length = 0; b.updateRanges.push(r); b.needsUpdate = true; this.lo = this.cap; this.hi = -1; }
    this.geo.instanceCount = this.top; if (this.mesh) this.mesh.visible = this.top > 0;
  }
  clear() { this.head = this.top = 0; this.end[0] = this.end[1] = -1; this.lo = this.cap; this.hi = -1; this.geo.instanceCount = 0; if (this.mesh) this.mesh.visible = false; }
}

// 땅 높이(r)와 물인지(g)를 그림으로 떠 둔다. 땅 자국과 물결이 언덕을 따라간다. water(x,z)는 물 위의 높이(물이 아니면 null)
// land는 땅거죽(env의 Ground. maskAt(x, z, 0 흙길 3 돌바닥 4 밭)). 없으면 모두 흙으로 친다
export const DIRT = 0, GRASS = 1, SNOW = 2, WET = 3, STONE = 4;
export function bakeGround(heightAt, water, { x0 = -2.5 * ZW, z0 = -44, w = 5 * ZW, d = 88, step = .5, snow = 0, land = null } = {}) {
  const nx = Math.round(w / step) + 1, nz = Math.round(d / step) + 1, a = new Uint16Array(nx * nz * 2), H = THREE.DataUtils.toHalfFloat, one = H(1); if (MAP.y?.length !== nx * nz) { MAP.y = new Float32Array(nx * nz); MAP.w = new Uint8Array(nx * nz); MAP.g = new Uint8Array(nx * nz); } MAP.nx = nx; MAP.nz = nz; MAP.x0 = x0; MAP.z0 = z0; MAP.k = 1 / step;
  for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) { const x = x0 + i * step, z = z0 + j * step; let y = +heightAt(x, z) || 0, w = 0; if (water) { const q = water(x, z); if (q !== null && q !== undefined && q > y) { w = q > y + .03 ? 1 : 0; y = q; } } a[k * 2] = H(y); a[k * 2 + 1] = w ? one : 0; MAP.y[k] = y; MAP.w[k] = w; MAP.g[k] = w ? WET : i & 1 ? MAP.g[k - 1] === WET ? DIRT : MAP.g[k - 1] : land?.maskAt ? land.maskAt(x, z, 3) > .5 ? STONE : snow ? SNOW : land.maskAt(x, z, 0) > .5 || land.maskAt(x, z, 4) > .5 ? DIRT : GRASS : snow ? SNOW : DIRT; }
  let t = F.uGround.value; if (t && t.image.width === nx && t.image.height === nz) { t.image.data.set(a); } else { t?.dispose(); t = new THREE.DataTexture(a, nx, nz, THREE.RGFormat, THREE.HalfFloatType); t.internalFormat = 'RG16F'; t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.unpackAlignment = 4; F.uGround.value = t; }
  t.needsUpdate = true; F.uGArea.value.set(x0 - step / 2, z0 - step / 2, 1 / (nx * step), 1 / (nz * step)); return t;
}

// 떠 둔 땅 높이를 CPU에서 읽는다(그래픽카드가 읽는 값과 같다)
const MAP = { y: null, w: null, g: null, nx: 0, nz: 0, x0: 0, z0: 0, k: 1 };
export function groundAt(x, z) {
  if (!MAP.y) return 0; let u = (x - MAP.x0) * MAP.k, v = (z - MAP.z0) * MAP.k; u = u < 0 ? 0 : u > MAP.nx - 1.001 ? MAP.nx - 1.001 : u; v = v < 0 ? 0 : v > MAP.nz - 1.001 ? MAP.nz - 1.001 : v;
  const i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * MAP.nx + i, y = MAP.y; return (y[k] * (1 - f) + y[k + 1] * f) * (1 - g) + (y[k + MAP.nx] * (1 - f) + y[k + MAP.nx + 1] * f) * g;
}

// 땅의 갈래: DIRT GRASS SNOW WET STONE
export function kindAt(x, z) { if (!MAP.g) return DIRT; const i = Math.round((x - MAP.x0) * MAP.k), j = Math.round((z - MAP.z0) * MAP.k); return i >= 0 && j >= 0 && i < MAP.nx && j < MAP.nz ? MAP.g[j * MAP.nx + i] : DIRT; }
// 물 위인가
export function wetAt(x, z) {
  if (!MAP.w) return false; const i = Math.round((x - MAP.x0) * MAP.k), j = Math.round((z - MAP.z0) * MAP.k); return i >= 0 && j >= 0 && i < MAP.nx && j < MAP.nz && MAP.w[j * MAP.nx + i] > 0;
}

// 병사와 장수의 옷감 색처럼 그때그때 정해지는 색을 선형 값으로. 같은 값은 한 번만 만든다
const cache = new Map(), T3 = [0, 0, 0], C = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const rgb = c => { if (Array.isArray(c)) return c; if (c && c.isColor) { T3[0] = c.r; T3[1] = c.g; T3[2] = c.b; return T3; } let v = cache.get(c); if (!v) cache.set(c, v = C(c)); return v; };
export const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x, smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, easeOut = (t, p = 3) => 1 - (1 - clamp01(t)) ** p, TAU = Math.PI * 2;
// 화면 효과용 난수(싸움 계산과는 상관없다). 씨앗을 고정해 같은 장면을 다시 찍을 수 있다
let seed = 20481; export const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const reseed = s => { seed = s | 0; }; export const rr = (a, b) => a + (b - a) * rnd(); export const rs = a => (rnd() * 2 - 1) * a;
