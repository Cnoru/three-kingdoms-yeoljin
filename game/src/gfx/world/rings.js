// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 땅 위의 고리, 퍼지는 빛, 길 띠.
//   const r = new Rings(heightAt); r.group
//   매 프레임: r.begin(); r.ring(종류, x, z, 반지름, 색(THREE.Color), 세기, 덧값); … r.end()
//     종류 PICK 고른 자리(숨 쉬는 두 겹 금빛 고리와 네 모서리 표시, 덧값 = 고른 뒤 흐른 초) HOVER 가리킨 자리(가는 고리) MAY 고를 수 있는 자리(바깥으로 번지는 물결, 덧값 = 엇갈림) WAVE 퍼지는 빛(덧값 = 0~1)
//   r.wave(x, z, 반지름, 색, 초, 세기, 늦춤)             저절로 퍼졌다 사라지는 빛
//   const b = new Ribbon(heightAt); b.lay([[x,z,...]...] 점들)  b.show(색, 세기, 시작 길이, 'flow'|'dash')      길 위를 흐르는 띠. b.a는 지금 세기
import * as THREE from 'three';
import { worldMaterial } from './air.js';
import { UI, PREMUL, Swarm, near } from './layer.js';

export const PICK = 0, HOVER = 1, MAY = 2, WAVE = 3;
const FLAT = /* glsl */`vec4 lay(vec3 p, float bias){ vec4 v = viewMatrix * vec4(p, 1.), c = projectionMatrix * v; v.z = min(v.z + bias, -1.2); vec4 k = projectionMatrix * v; c.z = k.z / k.w * c.w; return c; }\n`;
export class Rings {
  constructor(heightAt) {
    this.h = heightAt; this.n = 0; this.waves = [];
    this.set = new Swarm(worldMaterial({ ...PREMUL, side: THREE.DoubleSide, vertex: FLAT + `in vec4 aP, aC; in vec2 aK; out vec2 vQ; out vec4 vC; flat out vec2 vK;
      void main(){ vQ = vec2(position.x, position.y - .5) * 2.; vC = aC; vK = aK; gl_Position = lay(aP.xyz + vec3(vQ.x, 0., vQ.y) * aP.w + vec3(0., .06, 0.), 1. + aP.w * .7); }`,
    fragment: `in vec2 vQ; in vec4 vC; flat in vec2 vK;
      float line(float d, float w, float aa){ return 1. - smoothstep(w + aa * .5, w + aa * 1.6, abs(d)); }
      void main(){ float r = length(vQ), an = atan(vQ.y, vQ.x) / 6.2831853, aa = fwidth(r), a = 0., hot = 1.;
        float br = textureLod(uNoise, vec2(an * 2. + uT * .01, r * .7), 1.).g * .6 + textureLod(uNoise, vec2(an * 9., r * 2.), 1.).r * .4, wob = (br - .5) * .018;
        if (vK.x < .5) { // 고른 자리
          float t = vK.y, pop = exp(-t * 7.), R = .74 + .010 * sin(t * 2.6);
          a = line(r - R + wob, .014, aa) * smoothstep(.16, .44, br + .10); a = max(a, line(r - R + .070, .005, aa) * .75);
          float seg = (fract(an * 4. + .5) - .5) / 4. * 6.2831853 * R, gem = abs(seg) * .8 + abs(r - R - .075), tick = 1. - smoothstep(.034, .034 + aa * 1.6, gem); a = max(a, tick); // 네 귀퉁이의 작은 마름모
          a = a * .95 + exp(-abs(r - R) * 13.) * (.20 + .30 * pop) + smoothstep(.15, R, r) * (1. - smoothstep(R - .02, R, r)) * (.09 + .12 * pop); hot = 1.12 + .9 * pop + .10 * sin(t * 2.6);
        } else if (vK.x < 1.5) a = line(r - .76 + wob, .009, aa) * smoothstep(.10, .40, br + .12) * .95 + exp(-abs(r - .76) * 18.) * .13 + smoothstep(.2, .76, r) * (1. - smoothstep(.74, .76, r)) * .05;
        else if (vK.x < 2.5) { float p = fract(uT * .5 + vK.y); a = line(r - .72 + wob, .013, aa) * smoothstep(.12, .42, br + .08) * .9 + exp(-abs(r - .72) * 11.) * .16 + line(r - mix(.72, .98, p), .006, aa) * (1. - p) * .5 + smoothstep(.12, .72, r) * (1. - smoothstep(.70, .72, r)) * .12; }
        else { float R = vK.y; a = (exp(-abs(r - R) * 14.) + line(r - R, .006, aa) * .6) * (1. - R) + smoothstep(R * .35, R, r) * (1. - smoothstep(R * .98, R + .001, r)) * .15 * (1. - R); a *= .7 + .6 * br; hot = 1.15; }
        a *= vC.a * (1. - smoothstep(.95, 1., r)); if (a < .004) discard; outColor = vec4(vC.rgb * a * hot, min(1., a * (vK.x > 2.5 ? .28 : .80))); }` }), 96, { aP: 4, aC: 4, aK: 2 }, 4);
    this.mesh = this.set.mesh;
  }
  begin() { this.n = 0; }
  ring(kind, x, z, r, c, a, p = 0) { if (this.n >= 96 || a < .01) return; const i = this.n++; this.set.put(i, 'aP', x, this.h(x, z), z, r); this.set.put(i, 'aC', c.r, c.g, c.b, a); this.set.put(i, 'aK', kind, p); }
  wave(x, z, r, c, s, a = 1, wait = 0) { this.waves.push({ x, z, r, c, s, a, t: -wait }); if (this.waves.length > 40) this.waves.shift(); }
  end(dt) { this.waves = this.waves.filter(w => { w.t += dt; if (w.t > w.s) return false; if (w.t > 0) { const p = 1 - Math.pow(1 - w.t / w.s, 2.2); this.ring(WAVE, w.x, w.z, w.r, w.c, w.a, p); } return true; }); this.set.show(this.n, 'aP', 'aC', 'aK'); }
  dispose() { this.set.dispose(); }
}

export class Ribbon {
  constructor(heightAt, order = 3) {
    this.h = heightAt; this.a = 0; this.want = 0; this.len = 0; this.u = { uCol: { value: new THREE.Color('#ffc85a') }, uFrom: { value: 0 }, uA: { value: 0 }, uDash: { value: 0 }, uWide: { value: 1 }, uBold: { value: 0 }, ...UI };
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), worldMaterial({ ...PREMUL, side: THREE.DoubleSide, uniforms: this.u, vertex: FLAT + `in vec2 aD; in vec3 aS; uniform float uUi, uWide; out vec3 vS; out float vW;
      void main(){ vW = max(.30, 8.5 * uUi / ppuAt(position)) * uWide; vS = aS; gl_Position = lay(position + vec3(-aD.y, 0., aD.x) * aS.y * vW, 1.7); }`,
    fragment: `in vec3 vS; in float vW; uniform vec3 uCol; uniform float uFrom, uA, uDash, uBold;
      void main(){ float s = vS.x, v = abs(vS.y), aa = fwidth(vS.y) + .005; if (s < uFrom) discard;
        if (uBold > .5) { // 가리킨 길: 어두운 테를 두른 굵은 띠 위로 밝은 화살촉이 흐른다. 어느 거리, 어느 땅빛에서도 길보다 먼저 보인다
          float edge = 1. - smoothstep(.62, .62 + aa * 2., v), line = 1. - smoothstep(.42, .42 + aa * 2., v), K = vW * 2.3, x = fract(s / K - uT * mix(1.05, .85, uDash)) - .42 + v * .5, tip = (1. - smoothstep(.11, .11 + fwidth(s) / K * 1.5, abs(x))) * line, k = smoothstep(uFrom, uFrom + .4, s) * smoothstep(0., .3, vS.z - s) * uA;
          outColor = vec4((mix(uCol, vec3(1., .95, .80) * 1.5, tip * .9) * line + uCol * exp(-max(0., v - .5) * 5.) * .30 * (1. - line)) * k, max(edge * .86, line) * k); if (outColor.a < .004) discard; return; }
        float L = vW * 3.1, f = fract(s / L - uT * mix(1.15, .55, uDash)), br = textureLod(uNoise, vec2(s * .35, vS.y * .21), 0.).g;
        float core = 1. - smoothstep(.15, .15 + aa * 2., v), glow = exp(-v * 3.) * .42, x = f - .55 + v * .52, arrow = (1. - smoothstep(.13, .13 + fwidth(s) / L * 1.5, abs(x))) * (1. - smoothstep(.74, .74 + aa * 1.6, v));
        core *= mix(1., .35, uDash); float a = max(core * .82 * (.7 + .5 * br), arrow), e = smoothstep(uFrom, uFrom + .5, s) * smoothstep(0., .4, vS.z - s) * uA, dark = (1. - smoothstep(0., 1., v)) * .38;
        outColor = vec4(uCol * (a * mix(1.05, 1.75, arrow) + glow * (.75 + .25 * sin(s * .8 - uT * 4.))) * e, clamp(a + dark, 0., 1.) * e); if (outColor.a < .004) discard; }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.visible = false; this.mesh.matrixAutoUpdate = false;
  }
  // 점들 [x,z, x,z, ...]을 땅에 눕혀 깐다
  lay(p) {
    if (p === this.src) return; this.src = p; const n = p.length / 2, P = new Float32Array(n * 6), D = new Float32Array(n * 4), S = new Float32Array(n * 6), I = []; let s = 0; const cum = new Float32Array(n); for (let i = 1; i < n; i++) cum[i] = s += Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]); this.len = s;
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = p[b * 2] - p[a * 2], dz = p[b * 2 + 1] - p[a * 2 + 1], l = Math.hypot(dx, dz) || 1, x = p[i * 2], z = p[i * 2 + 1], y = Math.max(0, this.h(x, z)) + .05; for (let k = 0; k < 2; k++) { P.set([x, y, z], (i * 2 + k) * 3); D.set([dx / l, dz / l], (i * 2 + k) * 2); S.set([cum[i], k ? 1 : -1, s], (i * 2 + k) * 3); } if (i) { const j = i * 2; I.push(j - 2, j - 1, j, j, j - 1, j + 1); } }
    const g = this.mesh.geometry; g.dispose(); const q = this.mesh.geometry = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(P, 3)); q.setAttribute('aD', new THREE.BufferAttribute(D, 2)); q.setAttribute('aS', new THREE.BufferAttribute(S, 3)); q.setIndex(I);
  }
  show(color, want, from = 0, how = 'flow', wide = 1, bold = 0) { this.u.uBold.value = bold; if (color) this.u.uCol.value.copy(color); this.want = want; this.u.uFrom.value = from; this.u.uDash.value = how === 'dash' ? 1 : 0; this.u.uWide.value = wide; }
  step(dt) { this.a = near(this.a, this.want, 9, dt); if (this.a < .01 && !this.want) this.a = 0; this.u.uA.value = this.a; this.mesh.visible = this.a > 0 && !!this.src; }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
