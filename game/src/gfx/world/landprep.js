// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 땅을 그리는 데 쓰는 그림들을 그래픽카드로 한 번 만든다(처음 한 번, 여러 프레임에 나눠서). land.js만 쓴다.
//   Bench            그리기 판. 렌더러의 상태를 건드리지 않고 판 그림(render target)을 채운다
//   heightTex        높이와 물가까지의 거리(RG16F, 밉맵)       shapeJob   기울기, 골의 어둠, 둘레보다 높은 정도
//   inkJob           능선의 먹, 비탈의 붓결, 햇그림자, 울퉁불퉁한 정도      Way  길과 성 마당까지의 거리
//   fieldsJob        논밭 조각보(이어 붙는 무늬)               dabsJob    붓자국 네 가지(풀밭, 흙, 바위, 수풀. 이어 붙는 무늬)
//   Realm            세력의 땅과 경계까지의 거리, 고른 성의 땅
// …Job은 { mats 미리 엮을 셰이더들, run(서두르는 정도) → 그림 }을 준다. 재료 그림은 셰이더 값 객체({ value })째로 받아 run할 때까지만 채워 두면 된다
import * as THREE from 'three';
import { DOM } from './roads.js';
import { within, lull, turn, rest, work } from './layer.js';

const VS = 'out vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
export const passMat = (uniforms, frag, o) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, vertexShader: VS, fragmentShader: 'in vec2 vUv; out vec4 outColor;\n' + frag, depthTest: false, depthWrite: false, ...o });
export const pause = async () => { if (!work.rush) return turn(); await lull(); return new Promise(ok => { let done = false; const go = () => { if (!done) { done = true; ok(); } }; requestAnimationFrame(go); setTimeout(go, 50); }); };
const uDom = { value: new THREE.Vector4(DOM.x, DOM.z, DOM.w, DOM.h) };

export class Bench {
  constructor(renderer) { this.r = renderer; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.tri = new THREE.Mesh(g); this.tri.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.tri); this.cam = new THREE.Camera(); this.col = new THREE.Color(); }
  target(w, h, { type = THREE.UnsignedByteType, format = THREE.RGBAFormat, mips = false, depth = false, near = false, wrap = false, layers = 0, aniso = 1 } = {}) {
    const f = near ? THREE.NearestFilter : THREE.LinearFilter, o = { type, format, depthBuffer: depth, generateMipmaps: false, magFilter: f, minFilter: mips ? THREE.LinearMipmapLinearFilter : f, anisotropy: aniso, wrapS: wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping, wrapT: wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping, colorSpace: THREE.NoColorSpace };
    const t = layers ? new THREE.WebGLArrayRenderTarget(w, h, layers, o) : new THREE.WebGLRenderTarget(w, h, o); if (layers) { const x = t.texture; x.magFilter = o.magFilter; x.minFilter = o.minFilter; x.wrapS = o.wrapS; x.wrapT = o.wrapT; x.type = type; x.format = format; x.generateMipmaps = false; x.anisotropy = aniso; } return t;
  }
  // 렌더러가 쓰던 상태를 되돌려 놓는다
  keep(fn) { const r = this.r, t = r.getRenderTarget(), f = r.getActiveCubeFace(), a = r.autoClear, ca = r.getClearAlpha(); r.getClearColor(this.col); r.autoClear = false; try { return fn(r); } finally { r.setRenderTarget(t, f); r.setClearColor(this.col, ca); r.autoClear = a; } }
  // 한 장(또는 그 일부 box [x, y, w, h])을 채운다. mips를 주면 끝난 뒤 밉맵을 만든다
  fill(mat, target, { layer = 0, box, mips = false } = {}) { this.keep(r => { this.tri.material = mat; this.tri.visible = true; if (box) { target.scissorTest = true; target.scissor.set(...box); } target.texture.generateMipmaps = mips; r.setRenderTarget(target, layer); r.render(this.scene, this.cam); target.texture.generateMipmaps = false; if (box) { target.scissorTest = false; target.scissor.set(0, 0, target.width, target.height); } }); }
  // 셰이더를 뒤에서 미리 엮는다(그리는 순간에 멈칫하지 않게). three는 화면에 그릴 때와 판에 그릴 때 다른 셰이더를 쓰므로 판을 걸어 두고 엮는다
  async warm(...mats) { const s = new THREE.Scene(), g = this.tri.geometry; for (const m of mats) { const o = new THREE.Mesh(g, m); o.frustumCulled = false; s.add(o); } let p; try { this.keep(r => { r.setRenderTarget(this.spot ||= new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })); p = r.compileAsync(s, this.cam); }); await within(p); } catch { /* 그릴 때 엮는다 */ } }
  // 셰이더를 처음 쓸 때는 그래픽카드의 대답을 기다려야 한다. 여럿이 한 프레임에 몰리지 않게 작은 판에 하나씩 미리 그려 둔다(warm을 거친 다음에 부른다)
  async prime(...mats) { for (const m of mats) { await rest(); this.fill(m, this.spot ||= new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })); } }
  // 큰 그림을 조각으로 나눠 여러 프레임에 걸쳐 채운다
  async tiles(mat, target, n, hurry, { mips = true } = {}) { await this.warm(mat); const w = Math.ceil(target.width / n), h = Math.ceil(target.height / n); let k = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { this.fill(mat, target, { box: [i * w, j * h, w, h], mips: mips && i === n - 1 && j === n - 1 }); if (++k % Math.max(1, hurry()) === 0) await pause(); } }
  draw(scene, target, { layer = 0, clear = null, depth = false, mips = false } = {}) { this.keep(r => { target.texture.generateMipmaps = mips; r.setRenderTarget(target, layer); if (clear) { r.setClearColor(clear[0], clear[1]); r.clear(true, depth, false); } if (scene) r.render(scene, this.cam); target.texture.generateMipmaps = false; }); }
  dispose() { this.tri.geometry.dispose(); this.spot?.dispose(); }
}

// ── 높이판: 여덟 조각으로 나눠 보낸다
export async function heightTex(bench, d, hurry) {
  const r = bench.r, t = new THREE.DataTexture(null, d.nx, d.nz, THREE.RGFormat, THREE.HalfFloatType); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.source.dataReady = false; t.needsUpdate = true; r.initTexture(t);
  const n = 8, rows = d.nz / n, at = new THREE.Vector2(); for (let i = 0; i < n; i++) { const s = new THREE.DataTexture(d.hw.subarray(i * rows * d.nx * 2, (i + 1) * rows * d.nx * 2), d.nx, rows, THREE.RGFormat, THREE.HalfFloatType); t.generateMipmaps = i === n - 1; at.set(0, i * rows); r.copyTextureToTexture(s, t, null, at); s.dispose(); if (i % Math.max(1, hurry()) === 0) await pause(); }
  return t;
}
export function dataTex(a, w, h) { const t = new THREE.DataTexture(a, w, h, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; }

const HEAD = /* glsl */`uniform sampler2D uHW, uBase; uniform vec2 uSize; uniform float uDx; uniform vec3 uSun;
float H(vec2 q, float l){ return textureLod(uHW, q, l).r; }
vec2 grad(vec2 q, float r, float l){ vec2 e = r / (uSize * uDx); return vec2(H(q + vec2(e.x, 0.), l) - H(q - vec2(e.x, 0.), l), H(q + vec2(0., e.y), l) - H(q - vec2(0., e.y), l)) / (2. * r); }
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;
// 넓게 흐린 높이와 울퉁불퉁한 정도. R 넓은 평균(4.5), G 좁은 평균(1.6), B 높낮이의 흩어진 정도
export function baseJob(bench, uHW) {
  const W = 512, HH = 480, T = () => bench.target(W, HH, { type: THREE.HalfFloatType }), a = T(), b = T(), out = T(), u = { uHW, t: { value: null }, t2: { value: null }, uD: { value: new THREE.Vector2() }, uS: { value: 1 } };
  const m0 = passMat(u, `uniform sampler2D uHW; void main(){ vec2 e = vec2(.25) / vec2(512., 480.); float s = 0., q = 0.; for (int i = -1; i <= 1; i += 2) for (int j = -1; j <= 1; j += 2) { float h = textureLod(uHW, vUv + e * vec2(i, j), 1.3).r; s += h; q += h * h; } outColor = vec4(s * .25, q * .25, 0., 1.); }`);
  const m1 = passMat(u, `uniform sampler2D t; uniform vec2 uD; uniform float uS; void main(){ vec4 s = vec4(0.); float w = 0.; for (int i = -12; i <= 12; i++) { float x = float(i) / 12. * 2.4, k = exp(-.5 * x * x); s += texture(t, vUv + uD * x * uS) * k; w += k; } outColor = s / w; }`);
  const m2 = passMat(u, `uniform sampler2D t, t2; void main(){ vec4 a = texture(t2, vUv); outColor = vec4(texture(t, vUv).r, a.r, sqrt(max(0., a.g - a.r * a.r)), 1.); }`), near = T(), go = (from, to, x, y, s) => { u.t.value = from.texture; u.uD.value.set(x / W, y / HH); u.uS.value = s; bench.fill(m1, to); };
  return { mats: [m0, m1, m2], async run() { await bench.warm(m0, m1, m2); bench.fill(m0, a); await rest(); go(a, b, 1, 0, 3.2); go(b, near, 0, 1, 3.2); go(near, b, 1, 0, 8); go(b, a, 0, 1, 8); await rest(); u.t.value = a.texture; u.t2.value = near.texture; bench.fill(m2, out); for (const v of [a, b, near]) v.dispose(); for (const m of [m0, m1, m2]) m.dispose(); return out; } };
}
// R, G 땅이 바라보는 쪽(x, z), B 하늘이 트인 정도, A 둘레보다 높은 정도(.5가 둘레와 같음)
export function shapeJob(bench, uHW, uBase, uSun) {
  const w = 2560, h = 2400, out = bench.target(w, h, { mips: true, aniso: 4 }), m = passMat({ uHW, uBase, uSize: { value: new THREE.Vector2(w, h) }, uDx: { value: .1 }, uSun }, `${HEAD}
void main(){
  vec4 b = texture(uBase, vUv); float h = H(vUv, 0.), rough = smoothstep(.03, .2, b.b); vec2 g = mix(grad(vUv, .32, 1.6), grad(vUv, .1, 0.), rough); vec3 n = normalize(vec3(-g.x, 1., -g.y));
  float occ = 0., j = hash(gl_FragCoord.xy) * .6283;
  for (int i = 0; i < 10; i++) { float a = float(i) * .62832 + j, m = 0.; vec2 d = vec2(cos(a), sin(a)) / (uSize * uDx); for (int k = 1; k <= 7; k++) { float t = .15 * pow(1.74, float(k)) * (.8 + .4 * hash(gl_FragCoord.yx + float(k) * 3.7)); m = max(m, (H(vUv + d * t, float(k) * .4) - h) / t); } occ += m / sqrt(1. + m * m); }
  outColor = vec4(n.x * .5 + .5, n.z * .5 + .5, 1. - occ * .1, clamp(.5 + (h - b.r) * .19, 0., 1.)); }`);
  return { mats: [m], async run(hurry) { await bench.tiles(m, out, 5, hurry); m.dispose(); return out; } };
}
// R 능선의 먹, G 비탈을 따라 끌어 내린 붓결, B 햇그림자(1이 볕), A 울퉁불퉁한 정도
export function inkJob(bench, uHW, uBase, uSun) {
  const w = 2560, h = 2400, out = bench.target(w, h, { mips: true, aniso: 4 }), m = passMat({ uHW, uBase, uSize: { value: new THREE.Vector2(w, h) }, uDx: { value: .1 }, uSun }, `${HEAD}
float hair(vec2 q){ vec2 p = q * uSize, i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
// 가장 볼록한 쪽으로 굽은 정도
float crease(vec2 q, float e, float l){ vec2 x = vec2(e / (uSize.x * uDx), 0.), y = vec2(0., e / (uSize.y * uDx)); float d = 1. / (e * e), h = H(q, l), a = (H(q + x, l) + H(q - x, l) - 2. * h) * d, c = (H(q + y, l) + H(q - y, l) - 2. * h) * d, k = (H(q + x + y, l) + H(q - x - y, l) - H(q + x - y, l) - H(q - x + y, l)) * d * .25, t = (a + c) * .5, s = sqrt((a - c) * (a - c) * .25 + k * k); return -(t - s) - max(0., -(t + s)) * .45; }
void main(){
  vec4 b = texture(uBase, vUv); float h = H(vUv, 0.); vec2 px = 1. / uSize;
  float ridge = smoothstep(3.2, 9., crease(vUv, .17, .4)) * .42 + smoothstep(1.7, 5., crease(vUv, .38, 1.5)) * .72; ridge *= smoothstep(-.1, .5, h - b.g + .12);
  float s = hair(vUv), w = 1.; for (int dir = -1; dir <= 1; dir += 2) { vec2 q = vUv; for (int i = 0; i < 14; i++) { vec2 g = grad(q, .16, 1.); float l = length(g); if (l < .02) break; q += g / l * px * .84 * float(dir); float k = 1. - float(i) / 14.; s += hair(q) * k; w += k; } }
  float sh = 1., j = hash(gl_FragCoord.xy + 7.); vec2 sd = uSun.xz / (uSize * uDx);
  for (int i = 1; i <= 44; i++) { float t = (float(i) - j * .7) * .19; sh = min(sh, .5 + 3. * (h + uSun.y * t + .02 - H(vUv + sd * t, min(2.2, float(i) * .06))) / t); if (sh <= 0.) break; }
  outColor = vec4(clamp(ridge, 0., 1.), clamp(.5 + (s / w - .5) * 2.7, 0., 1.), clamp(sh, 0., 1.), clamp(b.b * 1.5, 0., 1.)); }`);
  return { mats: [m], async run(hurry) { await bench.tiles(m, out, 6, hurry); m.dispose(); return out; } };
}

// ── 길과 성 마당. R 길까지의 거리(1.4까지), G 마당 가장자리까지의 거리(안쪽이 음수, .5가 가장자리)
export const ROAD_REACH = 1.4, yardR = k => (typeof k === 'number' ? [1.75, 2.2, 2.9][k] : k ? 2.6 : 2.1);      // 성 마당의 반지름. 190년 판은 크기 0~2, 예전 판은 큰 성인지
export class Way {
  constructor(bench) {
    this.bench = bench; this.rt = bench.target(DOM.w * 10, DOM.h * 10, { format: THREE.RGFormat });
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { uDom }, depthTest: false, depthWrite: false, transparent: true, forceSinglePass: true, blending: THREE.CustomBlending, blendEquation: THREE.MinEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide,
      vertexShader: `in vec4 aL; in vec2 aK; uniform vec4 uDom; out vec2 vP; flat out vec4 vL; flat out vec2 vK; void main(){ vec2 a = aL.xy, b = aL.zw, d = b - a; float l = length(d); d = l > 1e-4 ? d / l : vec2(1., 0.); float R = aK.y + ${ROAD_REACH}; vec2 p = (position.x < 0. ? a - d * R : b + d * R) + vec2(-d.y, d.x) * position.y * R; vP = p; vL = aL; vK = aK; gl_Position = vec4((p - uDom.xy) / uDom.zw * 2. - 1., 0., 1.); }`,
      fragmentShader: `in vec2 vP; flat in vec4 vL; flat in vec2 vK; out vec4 outColor; void main(){ vec2 a = vL.xy, d = vL.zw - a, q = vP - a; float t = clamp(dot(q, d) / max(dot(d, d), 1e-6), 0., 1.), e = length(q - d * t); outColor = vK.x < .5 ? vec4(e / ${ROAD_REACH}, 1., 1., 1.) : vec4(1., .5 + (e - vK.y) / ${ROAD_REACH} * .5, 1., 1.); }` });
  }
  // lines: 쓰는 길들의 점 [x, z, ...], ids: 마당을 그릴 성 id들, sites: 땅의 자리들(geo.js의 SITES), sizes: { 성 id: 크기 0~2 }(190년 판)
  draw(lines, ids, sites, sizes = null) {
    const A = [], add = (x1, z1, x2, z2, kind, r) => A.push(x1, z1, x2, z2, kind, r); for (const p of lines) { const n = p.length / 2; let a = 0; for (let i = 1; i < n; i++) if (i - a >= 2 || i === n - 1) { add(p[a * 2], p[a * 2 + 1], p[i * 2], p[i * 2 + 1], 0, 0); a = i; } } for (const s of sites) if (ids.has(s.id)) add(s.x, s.z, s.x, s.z, 1, s.gate ? 1 : yardR(sizes?.[s.id] ?? s.big));
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const b = new THREE.InstancedInterleavedBuffer(new Float32Array(A), 6); g.setAttribute('aL', new THREE.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('aK', new THREE.InterleavedBufferAttribute(b, 2, 4)); g.instanceCount = A.length / 6;
    const mesh = new THREE.Mesh(g, this.mat), s = new THREE.Scene(); mesh.frustumCulled = false; s.add(mesh); this.bench.draw(s, this.rt, { clear: [0xffffff, 1] }); g.dispose();
  }
  dispose() { this.rt.dispose(); this.mat.dispose(); }
}

// ── 논밭 조각보. 한 장이 34 단위. R 밭마다의 색, G 두렁과 마을길, B 이랑, A 작은 숲
export const FIELD_SPAN = 34;
export function fieldsJob(bench, uNoise) {
  const out = bench.target(2048, 2048, { mips: true, wrap: true, aniso: 8 }), m = passMat({ uNoise }, `uniform sampler2D uNoise; const float N = 7., S = ${FIELD_SPAN}.;
vec4 h4(vec2 p){ vec4 q = fract(vec4(p.xyxy) * vec4(.1031, .1030, .0973, .1099) + .17); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }
void main(){
  vec2 q = vUv + (textureLod(uNoise, vUv, 5.).rg - .5) * .13 + (textureLod(uNoise, vUv * 3., 4.).gr - .5) * .016, g = q * N, i = floor(g), f = fract(g), id = vec2(0.), ce = vec2(0.); float d1 = 9., d2 = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y), c = mod(i + o, N); vec4 h = h4(c * 1.31 + 5.3); vec2 e = o + .16 + .68 * h.xy; float d = length((e - f) * vec2(1., 1.18)); if (d < d1) { d2 = d1; d1 = d; id = c; ce = e; } else if (d < d2) d2 = d; }
  vec4 h = h4(id * 2.3 + 9.1); float a = (h.x - .5) * 1.7, ca = cos(a), sa = sin(a); vec2 p = mat2(ca, sa, -sa, ca) * (f - ce) * S / N; p.y += .10 * sin(p.x * .7 + h.y * 6.28); p.x += .10 * sin(p.y * 1.1 + h.z * 6.28);
  float rows = mix(.50, 1.18, h.y), r = floor(p.y / rows); vec4 hr = h4(vec2(r * 1.7 + 3., id.x * 7.1 + id.y * 13.7)); float cols = mix(.85, 3.1, hr.x * hr.x), cx = p.x / cols + hr.y; vec4 hc = h4(vec2(floor(cx) + r * 17., id.x * 3.1 + id.y * 31.));
  float ex = (.5 - abs(fract(cx) - .5)) * cols, ey = (.5 - abs(fract(p.y / rows) - .5)) * rows, e = min(ex, ey), lane = (d2 - d1) * S / N * .8, wob = texture(uNoise, vUv * 11.).r - .5;
  float dike = max(1. - smoothstep(.016, .055, e + wob * .025), (1. - smoothstep(.05, .20, lane + wob * .12)) * 1.0), fur = .5 + .5 * sin((hc.y > .4 ? p.y : p.x) * 6.2832 / mix(.11, .16, hc.w) + wob * .8);
  float grove = max((1. - smoothstep(.06, .46, lane + (texture(uNoise, vUv * 9.).g - .5) * .9)) * step(.35, h.z), step(.96, hc.z));
  outColor = vec4(clamp(mix(hc.x, h.w, .32), 0., 1.), dike, fur, grove); }`);
  return { mats: [m], async run() { await bench.warm(m); bench.fill(m, out, { mips: true }); m.dispose(); return out; } };
}

// ── 붓자국: 물감 묻은 붓을 수천 번 그어 만든다. R 밝기, G 따뜻함(.5가 가운데), B 두껍게 앉은 물감, A 붓털 결
const TAU = Math.PI * 2, LAYERS = [
  { n: 7600, len: [30, 84], wid: [7, 17], ang: (x, y, r) => .34 * Math.sin(TAU * (x + .16 * Math.sin(TAU * y))) + .3 * Math.sin(TAU * (y * 2 + x)) + (r - .5) * 1.5, tone: .50, hue: .8, dry: .6, press: .42 },   // 풀밭: 비스듬히 누운 짧은 붓질
  { n: 6200, len: [44, 150], wid: [8, 24], ang: (x, y, r) => .3 * Math.sin(TAU * (y + .2 * Math.sin(TAU * x))) + (r - .5) * .9, tone: .42, hue: .7, dry: .8, press: .4 },                                   // 흙: 길게 쓸어 간 붓질
  { n: 7800, len: [36, 150], wid: [8, 26], ang: (x, y, r) => Math.PI / 2 + .26 * Math.sin(TAU * (x * 2 + y)) + (r - .5) * .8, tone: .62, hue: 1, dry: .9, press: .6 },                                     // 바위: 비탈을 타고 내려온 붓질
  { n: 6400, len: [18, 40], wid: [12, 24], ang: (x, y, r) => r * TAU, tone: .8, hue: .9, dry: .25, press: .8, leaf: 1 },                                                                                       // 수풀: 톡톡 찍은 붓점
];
export function dabsJob(bench, uNoise) {
  const S = 1024, out = bench.target(S, S, { mips: true, wrap: true, layers: 4, aniso: 8 }), tmp = bench.target(S, S, { type: THREE.HalfFloatType, mips: true, wrap: true }); let seed = 4711; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { uNoise, uDry: { value: .5 }, uLeaf: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `in vec4 aP, aC; out vec2 vQ; flat out vec4 vC; flat out float vA; void main(){ float c = cos(aP.z), s = sin(aP.z); vec2 q = position.xy * vec2(aP.w, aC.x) * .5; vQ = position.xy; vC = aC; vA = aP.w / aC.x; gl_Position = vec4((aP.xy + mat2(c, s, -s, c) * q) / ${S}. * 2. - 1., 0., 1.); }`,
    fragmentShader: `in vec2 vQ; flat in vec4 vC; flat in float vA; out vec4 outColor; uniform sampler2D uNoise; uniform float uDry, uLeaf;
void main(){ float u = vQ.x, v = vQ.y, s = vC.w * 7.13, br = textureLod(uNoise, vec2(u * vA * .006 + s, v * .17 + s * 1.7), 0.).g, fi = textureLod(uNoise, vec2(u * vA * .011 + s * 3., v * .10 + s), 0.).a, edge = 1. - abs(v);
  float head = smoothstep(-1., -.78, u - (br - .5) * .3 - v * v * .16), tail = smoothstep(0., .30, (1. - u) * .5 - v * v * .1 - (1. - br) * .62 * uDry), body = smoothstep(0., .15, edge - (br - .5) * .42), a = head * tail * body, hair = textureLod(uNoise, vec2(u * vA * .004 + s * 5., v * .31 + s * 2.), 0.).a; a *= mix(1., smoothstep(.24, .44, br * .52 + hair * .48 + (1. - u) * .20), uDry * .85);   // 마른 붓의 털 자국
  if (uLeaf > .5) a = smoothstep(1., .62, length(vQ) + (br - .5) * .7);
  float tone = vC.y + (br - .5) * .42 + (hair - .5) * .20 + (fi - .5) * .10 - smoothstep(.30, .0, edge) * .12; outColor = vec4(.5 + .5 * tone, .5 + .5 * (vC.z + (br - .5) * .3), .35 + .5 * br * smoothstep(0., .5, edge), a * .93); }` });
  m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor;
  const fin = passMat({ t: { value: tmp.texture }, uNoise, uP: { value: 0 }, uG: { value: 1 } }, `uniform sampler2D t, uNoise; uniform float uP, uG; void main(){ vec3 a = textureLod(t, vUv, 0.).rgb, mean = textureLod(t, vec2(.5), 10.).rgb; vec2 e = vec2(1.6, -1.6) / 1024.; float em = textureLod(t, vUv - e, 0.).b - textureLod(t, vUv + e, 0.).b; float r = (a.r - mean.r) * uG + em * uP, br = texture(uNoise, vUv * 6.).a;
    outColor = vec4(clamp(.5 + r + (br - .5) * .03, 0., 1.), clamp(.5 + (a.g - mean.g) * uG, 0., 1.), clamp(a.b, 0., 1.), 1.); }`);
  return { mats: [m, fin], async run(hurry) { await bench.warm(m, fin);
  for (let L = 0; L < 4; L++) {
    const o = LAYERS[L], A = []; for (let i = 0; i < o.n; i++) { if (i % 500 === 0) await rest(); const t = i / o.n, x = rnd(), y = rnd(), k = 1.35 - .6 * t, len = (o.len[0] + (o.len[1] - o.len[0]) * rnd() * rnd()) * k, w = (o.wid[0] + (o.wid[1] - o.wid[0]) * rnd()) * k, an = o.ang(x, y, rnd()) + (rnd() < .5 ? Math.PI : 0), g = (rnd() + rnd() - 1), h = (rnd() + rnd() - 1), s = rnd(), R = (len + w) / 2 / S; for (const ox of [-1, 0, 1]) for (const oy of [-1, 0, 1]) { const cx = x + ox, cy = y + oy; if (cx > -R && cx < 1 + R && cy > -R && cy < 1 + R) A.push(cx * S, cy * S, an, len, w, g * o.tone, h * o.hue, s); } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const b = new THREE.InstancedInterleavedBuffer(new Float32Array(A), 8); g.setAttribute('aP', new THREE.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('aC', new THREE.InterleavedBufferAttribute(b, 4, 4)); g.instanceCount = A.length / 8;
    m.uniforms.uDry.value = o.dry; m.uniforms.uLeaf.value = o.leaf || 0; fin.uniforms.uP.value = o.press; fin.uniforms.uG.value = 1.25; const mesh = new THREE.Mesh(g, m), sc = new THREE.Scene(); mesh.frustumCulled = false; sc.add(mesh); await rest(); bench.draw(sc, tmp, { clear: [0x808080, 1], mips: true }); await rest(); bench.fill(fin, out, { layer: L, mips: L === 3 }); g.dispose(); if (L % Math.max(1, hurry()) === 0) await pause();
  }
  m.dispose(); fin.dispose(); tmp.dispose(); return out; } };
}

// ── 세력의 땅. 칸마다 (주인 번호 + 가까운 경계가 물 위인지, 그 경계까지의 거리). 소수는 경계가 강 위일 때 먼 쪽 물가까지의 거리(.05 뭍 ~ .45 3.2 단위). 주인이 바뀔 때만 다시 그린다
export const EDGE_REACH = 5, RW = DOM.w * 5, RH = DOM.h * 5;
export class Realm {
  constructor(bench, uNoise, N) {                                        // N: 땅의 가짓수
    this.bench = bench; const uReg = this.uReg = { value: null };
    const T = () => bench.target(RW, RH, { type: THREE.HalfFloatType, format: THREE.RGFormat, depth: true, near: true }); this.now = T(); this.old = T(); this.foc = [0, 1].map(() => bench.target(RW / 2, RH / 2)); this.uOwn = { value: new Float32Array(N) }; this.uPick = { value: new Float32Array(N) };
    this.base = passMat({ uReg, uOwn: this.uOwn }, `uniform sampler2D uReg; uniform float uOwn[${N}]; void main(){ int r = int(texelFetch(uReg, ivec2(gl_FragCoord.xy), 0).r * 255. + .5); outColor = vec4((r < ${N} ? uOwn[r] : 0.) + .05, 1., 0., 1.); }`);
    this.line = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { uDom }, depthTest: true, depthWrite: true, depthFunc: THREE.LessEqualDepth, side: THREE.DoubleSide,
      vertexShader: `in vec4 aL; in vec2 aO; uniform vec4 uDom; out vec2 vP; flat out vec4 vL; flat out vec2 vO; void main(){ vec2 a = aL.xy, b = aL.zw, d = b - a; float l = length(d); d = l > 1e-4 ? d / l : vec2(1., 0.); const float R = ${EDGE_REACH}.; vec2 p = (position.x < 0. ? a - d * R : b + d * R) + vec2(-d.y, d.x) * position.y * R; vP = p; vL = aL; vO = aO; gl_Position = vec4((p - uDom.xy) / uDom.zw * 2. - 1., 0., 1.); }`,
      fragmentShader: `in vec2 vP; flat in vec4 vL; flat in vec2 vO; out vec4 outColor; void main(){ vec2 a = vL.xy, d = vL.zw - a, q = vP - a; float l = max(length(d), 1e-5), t = clamp(dot(q, d) / (l * l), 0., 1.), e = length(q - d * t), c = (d.x * q.y - d.y * q.x) / l; if (e > ${EDGE_REACH}.) discard; outColor = vec4(c < 0. ? vO.x : vO.y, e / ${EDGE_REACH}., 0., 1.); gl_FragDepth = clamp((e * 1.004 - abs(c) * .004) / ${EDGE_REACH}., 0., .9999); }` });
    this.mask = passMat({ uReg, uPick: this.uPick, uNoise }, `uniform sampler2D uReg, uNoise; uniform float uPick[${N}]; void main(){ vec2 c = vUv * vec2(${RW}., ${RH}.) + (texture(uNoise, vUv * 9.).rg - .5) * 3.; float s = 0., w = 0.; for (int y = -4; y <= 4; y++) for (int x = -4; x <= 4; x++) { float k = exp(-float(x * x + y * y) * .11); int r = int(texelFetch(uReg, clamp(ivec2(c) + ivec2(x, y), ivec2(0), ivec2(${RW - 1}, ${RH - 1})), 0).r * 255. + .5); s += (r < ${N} ? uPick[r] : 0.) * k; w += k; } outColor = vec4(s / w); }`);
  }
  get mats() { return [this.base, this.line, this.mask]; }
  // d: loadLand()가 준 자료
  open(d) {
    this.d = d; const reg = this.reg = new THREE.DataTexture(d.region, d.wx, d.wz, THREE.RedFormat); reg.minFilter = reg.magFilter = THREE.NearestFilter; reg.colorSpace = THREE.NoColorSpace; reg.unpackAlignment = 1; reg.needsUpdate = true; this.uReg.value = reg; this.bench.r.initTexture(reg);
    this.g = new THREE.InstancedBufferGeometry(); this.g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); this.g.setIndex([0, 1, 2, 0, 2, 3]); this.buf = new THREE.InstancedInterleavedBuffer(new Float32Array(d.sides.length / 2 * 6), 6); this.buf.setUsage(THREE.DynamicDrawUsage); this.g.setAttribute('aL', new THREE.InterleavedBufferAttribute(this.buf, 4, 0)); this.g.setAttribute('aO', new THREE.InterleavedBufferAttribute(this.buf, 2, 4)); this.mesh = new THREE.Mesh(this.g, this.line); this.mesh.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.mesh);
  }
  // own: 땅 번호 → 주인 번호(0은 없음). 앞의 그림은 old로 밀려난다
  set(own) {
    const { edges: E, sides: S, banks: B } = this.d, A = this.buf.array; let n = 0; this.uOwn.value.set(own); for (let i = 0; i < S.length / 2; i++) { const wet = .05 + B[i] / 640, a = own[S[i * 2]], b = own[S[i * 2 + 1]]; if (a === b) continue; const o = n++ * 6; for (let c = 0; c < 4; c++) A[o + c] = E[i * 4 + c] / 100; A[o + 4] = a + wet; A[o + 5] = b + wet; }
    const t = this.now; this.now = this.old; this.old = t; this.g.instanceCount = n; this.buf.clearUpdateRanges(); if (n) this.buf.addUpdateRange(0, n * 6); this.buf.needsUpdate = true; this.bench.draw(null, this.now, { clear: [0x000000, 1], depth: true }); this.bench.fill(this.base, this.now); if (n) this.bench.draw(this.scene, this.now);
  }
  pick(list) { this.uPick.value.set(list); this.foc.reverse(); this.bench.fill(this.mask, this.foc[0]); }
  dispose() { for (const t of [this.now, this.old, ...this.foc]) t.dispose(); for (const m of this.mats) m.dispose(); this.g?.dispose(); this.reg?.dispose(); }
}
