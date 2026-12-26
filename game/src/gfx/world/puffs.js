// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 지도 위의 연기, 불꽃, 불티, 금가루, 흙먼지. 태어날 때 한 번만 적어 두면 그다음은 그래픽 카드가 움직인다.
//   const p = new Puffs(960); p.mesh; p.step(dt)
//   p.add(종류, { x, y, z, vx, vy, vz, life, a(처음 크기), b(끝 크기), c: THREE.Color, k(짙기), g(떨어지는 힘), wait, front(그림 앞으로 당길 거리) })   종류: SMOKE 연기 GLOW 빛 덩이 SPARK 불티(날아가는 쪽으로 길다) GOLD 금가루(반짝이며 돈다) FLAME 불꽃 DUST 흙먼지
//   p.smoke(x, y, z, 크기)  p.fire(x, y, z, 크기)  p.burst(x, y, z, 색, 몇 개, 빠르기)  p.gold(x, y, z, 몇 개, 넓이)
import * as THREE from 'three';
import { AIR, worldMaterial } from './air.js';
import { UI, Swarm, lin } from './layer.js';

export const SMOKE = 0, GLOW = 1, SPARK = 2, GOLD = 3, FLAME = 4, DUST = 5;
const R = Math.random, SOOT = lin('#4a423c'), GREY = lin('#8d857a'), FIRE = lin('#ff8a2e'), EMBER = lin('#ffb457'), GOLDC = lin('#ffd98a');
export class Puffs {
  constructor(cap = 960) {
    this.cap = cap; this.i = 0; this.lo = 1e9; this.hi = -1; this.until = 0;
    this.set = new Swarm(worldMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, uniforms: { ...UI },
      vertex: `in vec4 aA, aB, aC, aD; uniform float uUi; out vec2 vQ; out vec4 vC; flat out vec3 vK; // aA 자리+태어난 때, aB 빠르기+사는 동안, aC 색+짙기, aD 처음 크기, 끝 크기, 종류, 떨어지는 힘
        void main(){ float t = uT - aA.w, f = t / max(.01, aB.w); if (f < 0. || f >= 1.) { gl_Position = vec4(2.); return; }
          float k = mod(aD.z, 8.), seed = fract(aA.x * 7.31 + aA.z * 3.7 + aA.w * 1.7), drag = k == 2. ? 1.6 : k == 3. ? 1.9 : .9; vec3 p = aA.xyz + aB.xyz * (1. - exp(-drag * t)) / drag; p.y -= .5 * aD.w * t * t; if (k == 0. || k == 5.) p.xz += vec2(.22, -.05) * t * (.5 + seed);
          float ppu = ppuAt(p), s = mix(aD.x, aD.y, k == 3. ? f : 1. - (1. - f) * (1. - f)); s = max(s, (k == 0. || k == 4. ? 5. : k == 2. ? 2.2 : 2.6) * uUi / ppu);
          vec2 q = vec2(position.x, position.y - .5); vQ = q * 2.; vec2 o = q * s; float an = seed * 6.28 + t * (k == 3. ? 6. * (seed - .5) : .4 * (seed - .5));
          if (k == 2.) { vec3 vv = mat3(viewMatrix) * (aB.xyz * exp(-drag * t) - vec3(0., aD.w * t, 0.)); vec2 d = normalize(vv.xy + vec2(1e-4)); float L = 1. + min(4., length(vv.xy) * .9); o = d * q.y * s * L * 1.6 + vec2(-d.y, d.x) * q.x * s * .7; }
          else if (k == 3.) { o.x *= .35 + .65 * abs(cos(t * 7. + seed * 20.)); o = mat2(cos(an), sin(an), -sin(an), cos(an)) * o; } else if (k != 4.) o = mat2(cos(an), sin(an), -sin(an), cos(an)) * o;
          gl_Position = standUp(p, o, .6 + s * .6 + floor(aD.z / 8.) * .25); float al = k == 1. ? (1. - f) * (1. - f) : k == 2. ? 1. - f * f : k == 3. ? smoothstep(0., .08, f) * (1. - smoothstep(.55, 1., f)) : smoothstep(0., .16, f) * (1. - smoothstep(.35, 1., f)); vC = vec4(aC.rgb, aC.a * al); vK = vec3(k, seed, f); }`,
      fragment: `in vec2 vQ; in vec4 vC; flat in vec3 vK;
        void main(){ float r = length(vQ), k = vK.x, a; vec3 c = vC.rgb; float add = 0.;
          if (k == 0. || k == 5.) { float n = texture(uNoise, vQ * .16 + vK.y * 3.).r * .65 + texture(uNoise, vQ * .37 + vK.y * 7.).g * .35; a = smoothstep(1., .25, r + (n - .5) * 1.25) * vC.a; float lit = clamp(.5 - vQ.x * .35 + vQ.y * .4 + (n - .5) * 1.4, 0., 1.); c *= mix(.62, 1.35, lit); if (k == 0.) c += vec3(.9, .28, .06) * smoothstep(.28, 0., vK.z) * smoothstep(.9, .1, r) * .8; }
          else if (k == 1.) { a = exp(-r * r * 4.) * vC.a; add = 1.; } else if (k == 2.) { a = max(0., 1. - r) * vC.a * 1.6; add = 1.; }
          else if (k == 3.) { float d = max(abs(vQ.x), abs(vQ.y)); a = (1. - smoothstep(.55, .9, d)) * vC.a; c *= 1.6; add = .5; }
          else { float n = texture(uNoise, vec2(vQ.x * .22 + vK.y * 5., vQ.y * .16 - uT * .55 + vK.y)).g, y = vQ.y * .5 + .5; a = smoothstep(.0, .22, (1. - abs(vQ.x) * (1. + y * 1.4)) * (1.15 - y) - n * .62) * vC.a; c = mix(vec3(1.7, .95, .30), vec3(1.25, .24, .04), smoothstep(.1, .85, y + n * .3)); add = .75; }
          if (a < .006) discard; outColor = vec4(c * a, a * (1. - add)); }` }), cap, { aA: 4, aB: 4, aC: 4, aD: 4 }, 21);
    this.set.a.aA.array.fill(-1e6); this.mesh = this.set.mesh; this.set.show(0);
  }
  add(kind, { x, y, z, vx = 0, vy = 0, vz = 0, life = 1, a = .3, b = .6, c = GREY, k = 1, g = 0, wait = 0, front = 0 }) {
    const i = this.i; this.i = (i + 1) % this.cap; const S = this.set, t = AIR.uT.value + wait; S.put(i, 'aA', x, y, z, t); S.put(i, 'aB', vx, vy, vz, life); S.put(i, 'aC', c.r, c.g, c.b, k); S.put(i, 'aD', a, b, kind + 8 * Math.round(front * 4), g); this.lo = Math.min(this.lo, i); this.hi = Math.max(this.hi, i); this.until = Math.max(this.until, t + life);
  }
  step() { const S = this.set; if (this.hi >= 0) { for (const k of ['aA', 'aB', 'aC', 'aD']) { const b = S.a[k]; b.clearUpdateRanges(); b.addUpdateRange(this.lo * 4, (this.hi - this.lo + 1) * 4); b.needsUpdate = true; } this.lo = 1e9; this.hi = -1; } S.geo.instanceCount = this.cap; S.mesh.visible = AIR.uT.value < this.until; }
  smoke(x, y, z, s = 1, k = .7, c = SOOT, front = 0) { this.add(SMOKE, { front, x: x + (R() - .5) * .2 * s, y, z: z + (R() - .5) * .1 * s, vx: .12 * s, vy: (.75 + R() * .5) * s, life: 2.6 + R() * 1.6, a: .34 * s, b: (1.5 + R() * .9) * s, c, k }); }
  fire(x, y, z, s = 1, front = 0) { this.add(FLAME, { front, x: x + (R() - .5) * .24 * s, y: y + .06 * s, z, vy: .25 * s, life: .5 + R() * .5, a: .42 * s, b: .72 * s, c: FIRE, k: .95 }); if (R() < .35) this.add(SPARK, { front, x, y, z, vx: (R() - .3) * .8 * s, vy: (1.2 + R()) * s, vz: 0, life: .8 + R() * .7, a: .05 * s, b: .02 * s, c: EMBER, k: 1.4, g: .3 }); }
  burst(x, y, z, c, n = 20, v = 2.4, s = 1, front = 0) { for (let i = 0; i < n; i++) { const a = R() * 6.283, e = .25 + R() * 1.1, q = v * (.4 + R() * .8); this.add(SPARK, { front, x, y, z, vx: Math.cos(a) * Math.cos(e) * q, vy: Math.sin(e) * q, vz: Math.sin(a) * Math.cos(e) * q * .7, life: .5 + R() * .7, a: .10 * s, b: .02, c, k: 1.6, g: 2.4 }); } }
  gold(x, y, z, n = 12, wide = 2, front = 0) { for (let i = 0; i < n; i++) { const a = R() * 6.283; this.add(GOLD, { front, x: x + Math.cos(a) * wide * .82, y: y + .1, z: z + Math.sin(a) * wide * .82, vx: Math.cos(a) * wide * .55 * R(), vy: 1.1 + R() * 1.7, vz: Math.sin(a) * wide * .4 * R(), life: .8 + R() * .9, a: .15, b: .08, c: GOLDC, k: 1.5, g: 1.6, wait: R() * .08 }); } }
  dust(x, y, z, s, c, k = .4, front = 0) { this.add(DUST, { front, x: x + (R() - .5) * .3, y: y + .05, z: z + (R() - .5) * .3, vy: .16 + R() * .16, vx: (R() - .5) * .3, life: .9 + R() * .7, a: .14 * s, b: (.5 + R() * .4) * s, c, k }); }
  dispose() { this.set.dispose(); }
}
