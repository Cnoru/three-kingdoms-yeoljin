// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 지도 위에 그리는 것들(성, 나무, 군대, 고리, 구름)이 함께 쓰는 잔손.
//   UI.uUi          1rem이 지금 그리는 그림에서 몇 화소인지를 16으로 나눈 값. 멀어져도 너무 작아지지 않게 할 때 곱한다. view.js가 채운다
//   Swarm           같은 네모를 여러 번 그리는 무리. new Swarm(재질, 최대 수, { 값이름: 칸수 }, 그리는 차례) → .put(i, 값이름, ...수) .show(몇 개, 바뀐 값이름...)
//   VEIL            앞을 가리는 구름과 연기의 섞기: 뒤에 숨은 것의 먹선이 비치지 않게 알파도 덜어 낸다
//   PREMUL          미리 곱한 색 섞기(알파를 낮추면 빛처럼 더해진다)
//   DYE_GLSL        dyeCloth(색, 세력색): 그림판의 붉은 천을 세력 색으로 물들인다. 선형 빛에서 초록/빨강의 몫이 천은 .12 아래, 말과 가죽과 나무는 .18 위에 모여 있어 그 사이에서 가른다
//   pulse01         0~1 사이를 부드럽게
import * as THREE from 'three';
import { PATIENT } from '../../root.js';

export const UI = { uUi: { value: 1 } };
export const VEIL = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
export const PREMUL = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, soft = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const near = (v, want, rate, dt) => v + (want - v) * (1 - Math.exp(-rate * dt));                       // 매 프레임 조금씩 다가간다(프레임 수와 상관없이 같은 빠르기)
export const rng = seed => { let s = seed >>> 0 || 1; return () => { s = Math.imul(s ^ (s >>> 15), 2246822519) ^ (s << 7) ^ (s >>> 3); s = Math.imul(s ^ (s >>> 13), 3266489917); return ((s ^ (s >>> 16)) >>> 0) / 4294967296; }; };
export const lin = c => new THREE.Color(c);                                                                 // 화면색(#rrggbb)을 선형 값으로

const QUAD = new Float32Array([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0]), QI = [0, 1, 2, 0, 2, 3];
export class Swarm {
  constructor(material, cap, attrs, order = 0, shape) {
    const g = this.geo = new THREE.InstancedBufferGeometry(); this.cap = cap; this.a = {};
    if (shape) { g.setIndex(shape.index); g.setAttribute('position', shape.attributes.position); } else { g.setIndex(QI); g.setAttribute('position', new THREE.BufferAttribute(QUAD, 3)); }
    for (const [k, n] of Object.entries(attrs)) { const b = this.a[k] = new THREE.InstancedBufferAttribute(new Float32Array(cap * n), n); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); }
    g.instanceCount = 0; const m = this.mesh = new THREE.Mesh(g, material); m.frustumCulled = false; m.renderOrder = order; m.matrixAutoUpdate = false;
  }
  put(i, k, x, y, z, w) { const b = this.a[k], n = b.itemSize, o = i * n, a = b.array; a[o] = x; if (n > 1) a[o + 1] = y; if (n > 2) a[o + 2] = z; if (n > 3) a[o + 3] = w; }
  // n개를 보인다. 바뀐 값이름을 적으면 그 앞부분만 보낸다(안 적으면 보내지 않는다)
  show(n, ...keys) { this.geo.instanceCount = n; this.mesh.visible = n > 0; for (const k of keys) { const b = this.a[k]; b.clearUpdateRanges(); if (n) { b.addUpdateRange(0, n * b.itemSize); b.needsUpdate = true; } } }
  all() { return Object.keys(this.a); }
  dispose() { this.geo.dispose(); this.mesh.material.dispose(); }
}
export const DYE_GLSL = /* glsl */`
vec3 dyeCloth(vec3 c, vec3 dye){ float q = max(c.r, .0001), m = smoothstep(.165, .115, c.g / q) * smoothstep(.125, .075, c.b / q) * smoothstep(.008, .03, c.r), v = c.r * 1.42; return mix(c, dye * v + .05 * smoothstep(.75, 1.05, v), m); }
`;
// 큰 그림판(CanvasTexture)을 그래픽카드에 가로 띠로 나눠 올린다. 한꺼번에 올리면 그 프레임이 0.015초쯤 늦는다. 뒤집기, 알파, 색, 밉맵은 three가 한 번에 올릴 때와 같다
export async function pour(r, t, bands = 8) {
  const cv = t.image, g = cv.getContext('2d'), W = cv.width, H = cv.height, h = Math.ceil(H / bands), mips = t.generateMipmaps, at = new THREE.Vector2(); t.source.dataReady = false; r.initTexture(t);
  for (let y = 0; y < H; y += h) { const n = Math.min(h, H - y), s = new THREE.DataTexture(g.getImageData(0, y, W, n).data, W, n); t.generateMipmaps = mips && y + n >= H; r.copyTextureToTexture(s, t, null, at.set(0, t.flipY ? H - y - n : y)); s.dispose(); await rest(); } t.source.dataReady = true; t.generateMipmaps = mips;
}
// 파일 하나 청하기. 아홉 초가 지나도 안 오면 끊는다. 대답 없는 파일 하나 때문에 지도가 영영 안 열리는 일이 없게 한다
export const ask = (url, ms = 9000) => fetch(url, { signal: AbortSignal.timeout(ms * PATIENT) });
// 그림 하나 읽기. 없으면 null(빈 자리는 코드로 그린 임시 그림이 맡는다)
const grab = url => ask(url).then(r => (r.ok && /image/.test(r.headers.get('content-type') || 'image') ? r.blob() : null)).then(b => b && createImageBitmap(b));
export const picture = url => grab(url).catch(() => new Promise(ok => setTimeout(ok, 400)).then(() => grab(url))).catch(() => null);      // 읽다가 끊기면 한 번 더 해 본다
// 오래 걸리는 일은 여기까지만 기다린다. 컴퓨터가 바쁠 때 하나가 늦는다고 지도가 열리지 않는 일이 없게 한다
// ── 지도를 미리 만드는 일이 다른 화면을 멈칫하게 하지 않게 나눠서 하기 ──
//   work.rush      지도를 기다리는 사람이 있으면 참. 그때는 0.02초마다 한 번만 쉬며 서두른다
//   await lull()   전투가 열려 있는 동안에는 쉰다(첫 화면에서 곧바로 연습 전투로 들어가면 둘이 겹쳐 싸움이 멈칫했다). 사람이 막 무언가를 눌러 화면이 바뀌는 1.2초 동안에도 비켜 준다. 잇달아 눌러도 2.5초 넘게 미루지는 않는다
//   await rest()   긴 일의 사이사이에 부른다. 이번 프레임에 쓸 시간(0.005초)이 남았으면 그대로 이어 가고, 다 썼으면 다음 프레임에 돌아온다(쉬었으면 참)
//   await turn()   늘 다음 프레임에 돌아온다. 성 그림, 나무, 땅이 함께 만들어져도 한 줄로 서서 한 프레임에 하나씩만 나아간다
export const work = { rush: false }; const nap = ms => new Promise(ok => setTimeout(ok, ms)); let poke = -1e9, slice = -1e9, line = Promise.resolve();
for (const k of ['pointerdown', 'keydown']) globalThis.addEventListener?.(k, () => { poke = performance.now(); }, { capture: true, passive: true });
export const lull = async () => { while (globalThis.app?.fight) { do await nap(300); while (globalThis.app?.fight); await nap(1800); } for (const t = performance.now(); !work.rush && performance.now() - poke < 1200 && performance.now() - t < 2500;) await nap(50); };      // 결과 화면이 나타나는 동안에도 잠깐 더 쉰다
const frame = () => new Promise(ok => { requestAnimationFrame(() => setTimeout(ok, 0)); setTimeout(ok, 80); });       // 그리기를 마친 바로 뒤. 창이 가려져 그리지 않을 때도 멈추지 않는다
export const turn = () => (line = line.then(async () => { await lull(); await (work.rush ? nap(0) : frame()); slice = performance.now(); return true; }));
export const rest = () => (!globalThis.app?.fight && performance.now() - slice < (work.rush ? 20 : 5) ? false : turn());
export const within = (p, ms = 5000) => { let t; return Promise.race([Promise.resolve(p).catch(() => null), new Promise(ok => { t = setTimeout(ok, ms, null); })]).finally(() => clearTimeout(t)); };
// 그림을 줄여 읽는다(shrink.js 일꾼이 맡는다. 일꾼을 부를 수 없으면 여기서 한다). 없으면 null
let hand = null, last = 0; const jobs = new Map(), here = (url, w, h) => ask(url).then(r => (r.ok ? r.blob() : null)).then(b => b && createImageBitmap(b, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' })).catch(() => null);
export function shrunk(url, w, h) {
  if (hand === null) try { hand = new Worker(new URL('./shrink.js', import.meta.url)); hand.onmessage = e => { const j = jobs.get(e.data[0]); jobs.delete(e.data[0]); j?.ok(e.data[1]); }; hand.onerror = () => { hand = false; for (const [n, j] of jobs) { jobs.delete(n); here(j.url, j.w, j.h).then(j.ok); } }; } catch { hand = false; }
  if (!hand) return here(url, w, h); return new Promise(ok => { const n = ++last; jobs.set(n, { ok, url, w, h }); hand.postMessage([n, new URL(url, location.href).href, w, h]); setTimeout(() => { if (jobs.delete(n)) here(url, w, h).then(ok); }, 6000 * PATIENT); });
}
export const LIN = Float32Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2));                      // 0~255의 화면색을 선형 값으로
const json = url => ask(url).then(r => (r.ok ? r.json() : null)); export const readJson = url => json(url).catch(() => json(url)).catch(() => null);
export const CPU = { willReadFrequently: true };                                                             // 작은 그림판은 그래픽카드를 거치지 않고 그린다. 거치면 새 붓질(섞기, 그러데이션)을 처음 할 때 브라우저가 0.1초쯤 멈춘다
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
