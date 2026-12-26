// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 전장 그림이 함께 쓰는 작은 도구: 씨앗 있는 난수, 잡음, 도형 모으기.
import * as THREE from 'three';

export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const TAU = Math.PI * 2;

export function rng(seed) {
  let a = (Math.imul(seed | 0, 2654435761) ^ 0x9e3779b9) >>> 0;
  const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.r = (x, y) => x + (y - x) * f(); f.i = n => Math.floor(f() * n); f.pick = l => l[Math.floor(f() * l.length)]; f.s = () => f() * 2 - 1; f.g = () => (f() + f() + f() + f() - 2) * .87; return f;
}
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const fbm = (x, y, n = 3) => { let v = 0, a = .5, t = 0; for (let i = 0; i < n; i++) { v += vnoise(x, y) * a; t += a; a *= .5; x = x * 2.03 + 17.1; y = y * 2.03 + 5.7; } return v / t; };

export const lin = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };      // 화면색(#) → 선형 [r,g,b]
export const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const mulc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

// 삼각형을 모으는 통. attrs: { 이름: 칸수 }. 언제나 position, normal, color, uv가 있다.
export class Pile {
  constructor(extra = {}) { this.extra = extra; this.names = Object.keys(extra); this.n = this.m = this.cap = this.top = 0; this.p = this.nn = this.c = this.t = new Float32Array(0); this.x = {}; this.def = {}; for (const k of this.names) { this.x[k] = this.p; this.def[k] = new Array(extra[k]).fill(0); } this.i = new Uint32Array(0); }
  room(n) { if (this.n + n <= this.cap) return; const c = this.cap = Math.max(1024, this.cap * 2, this.n + n), g = (a, k) => { const b = new Float32Array(c * k); b.set(a); return b; }; this.p = g(this.p, 3); this.nn = g(this.nn, 3); this.c = g(this.c, 3); this.t = g(this.t, 2); for (const k of this.names) this.x[k] = g(this.x[k], this.extra[k]); }
  more(n) { if (this.m + n <= this.top) return; this.top = Math.max(2048, this.top * 2, this.m + n); const b = new Uint32Array(this.top); b.set(this.i); this.i = b; }
  v(px, py, pz, nx, ny, nz, c, u, v) { if (this.n === this.cap) this.room(1); const i = this.n, k = i * 3, { p, nn, c: q, t } = this; p[k] = px; p[k + 1] = py; p[k + 2] = pz; nn[k] = nx; nn[k + 1] = ny; nn[k + 2] = nz; q[k] = c[0]; q[k + 1] = c[1]; q[k + 2] = c[2]; t[i * 2] = u; t[i * 2 + 1] = v; for (const s of this.names) this.x[s].set(this.def[s], i * this.extra[s]); return this.n++; }
  tri(a, b, c) { this.more(3); const i = this.i; i[this.m++] = a; i[this.m++] = b; i[this.m++] = c; }
  quad(a, b, c, d) { this.more(6); const i = this.i; i[this.m++] = a; i[this.m++] = b; i[this.m++] = c; i[this.m++] = a; i[this.m++] = c; i[this.m++] = d; }
  // 다른 통 Q를 (x, y, z)에 옮겨 찍는다. mx: 좌우 뒤집기 1|-1, tn: 반 바퀴 돌리기 1|-1, k: 색의 밝기
  stamp(Q, x, y, z, mx = 1, tn = 1, k = 1) {
    this.room(Q.n); this.more(Q.m); const o = this.n, sx = mx * tn, a = this.p, b = this.nn, c = this.c, e = o * 3; for (let i = 0; i < Q.n * 3; i += 3) { a[e + i] = x + sx * Q.p[i]; a[e + i + 1] = y + Q.p[i + 1]; a[e + i + 2] = z + tn * Q.p[i + 2]; b[e + i] = sx * Q.nn[i]; b[e + i + 1] = Q.nn[i + 1]; b[e + i + 2] = tn * Q.nn[i + 2]; c[e + i] = Q.c[i] * k; c[e + i + 1] = Q.c[i + 1] * k; c[e + i + 2] = Q.c[i + 2] * k; }
    this.t.set(Q.t.subarray(0, Q.n * 2), o * 2); for (const s of this.names) this.x[s].set(Q.x[s].subarray(0, Q.n * this.extra[s]), o * this.extra[s]); const I = this.i, m = this.m; for (let i = 0; i < Q.m; i += 3) { I[m + i] = o + Q.i[i]; I[m + i + 1] = o + Q.i[i + (mx > 0 ? 1 : 2)]; I[m + i + 2] = o + Q.i[i + (mx > 0 ? 2 : 1)]; } this.n += Q.n; this.m += Q.m;
  }
  get empty() { return !this.m; }
  geometry() {
    const g = new THREE.BufferGeometry(), f = (k, a, n) => g.setAttribute(k, new THREE.BufferAttribute(a.slice(0, this.n * n), n));
    f('position', this.p, 3); f('normal', this.nn, 3); f('color', this.c, 3); f('uv', this.t, 2); for (const k in this.extra) f(k, this.x[k], this.extra[k]);
    g.setIndex(new THREE.BufferAttribute(this.n > 65535 ? this.i.slice(0, this.m) : new Uint16Array(this.i.subarray(0, this.m)), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}
export const loadTex = (url, { repeat = false, srgb = false, aniso = 8, flipY = false, mip = true } = {}) => fetch(url).then(r => r.ok ? r.blob() : null).then(b => b && createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: flipY ? 'flipY' : 'none' })).then(b => {
  if (!b) return null; const t = new THREE.Texture(b); t.flipY = false; t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; t.generateMipmaps = mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.needsUpdate = true; return t; }).catch(() => null);

// 한 번만 만들어 계속 쓰는 재질(전투마다 셰이더를 다시 만들지 않는다). 값은 쓰는 쪽에서 바꾼다
const made = {}; export const once = (key, f) => made[key] ||= keep([f()])[0];
// 전투가 바뀌어도 버리지 않고 다시 쓰는 도형과 재질에 표시한다
export const keep = o => { for (const k of Array.isArray(o) ? o : Object.values(o)) if (k?.isBufferGeometry || k?.isMaterial) k.userData.keep = true; else if (k && typeof k === 'object' && !ArrayBuffer.isView(k)) keep(k); return o; };
