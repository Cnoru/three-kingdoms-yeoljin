// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 천하 지도의 마무리: 밝기를 넉넉히 담는 판(HDR)에 그린 그림에 산등성이의 먹선, 위아래의 옅은 흐림, 번지는 빛, 따뜻한 색과 어두운 귀퉁이를 입혀 화면에 옮긴다.
//   const p = new Post(renderer); p.size(가로, 세로, { msaa, bloom })     화소 크기. 판을 다시 만든다
//   p.begin(하늘 빛)  … 장면을 그린다 …  p.end({ time, focusY, tilt, warm, fade, pulse, ink })     fade 0~1 검은 막, ink 먹선의 세기, pulse 고른 자리에서 퍼지는 빛 { x, y(0~1), a, r }
//   p.free()     전투 동안 큰 판을 모두 놓는다. 다시 size를 부르면 살아난다
import * as THREE from 'three';
import { GU } from '../paint.js';

const VS = 'out vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', HDR = { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false };
const mat = (uniforms, frag, o) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, vertexShader: VS, fragmentShader: 'in vec2 vUv; out vec4 o;\n' + frag, depthTest: false, depthWrite: false, ...o });
export class Post {
  constructor(renderer) {
    this.r = renderer; const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.mesh = new THREE.Mesh(tri); this.mesh.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.mesh); this.cam = new THREE.Camera();
    this.back = new THREE.Color('#e6d8bb');
    this.down = mat({ t: { value: null }, uPx: { value: new THREE.Vector2() }, uCut: { value: 0 } }, `uniform sampler2D t; uniform vec2 uPx; uniform float uCut;
      void main(){ vec3 a = texture(t, vUv + uPx * vec2(-1., -1.)).rgb, b = texture(t, vUv + uPx * vec2(1., -1.)).rgb, c = texture(t, vUv + uPx * vec2(-1., 1.)).rgb, d = texture(t, vUv + uPx).rgb, e = texture(t, vUv).rgb;
        vec3 s = min((a + b + c + d) * .175 + e * .3, vec3(12.)); if (uCut > 0.){ float l = max(s.r, max(s.g, s.b)); s *= smoothstep(.94, 1.5, l); } o = vec4(s, 1.); }`);
    this.up = mat({ t: { value: null }, uPx: { value: new THREE.Vector2() }, uK: { value: 1 } }, `uniform sampler2D t; uniform vec2 uPx; uniform float uK;
      void main(){ vec3 s = texture(t, vUv).rgb * 4.; for (int i = -1; i <= 1; i += 2) { s += (texture(t, vUv + uPx * vec2(i, 0.)).rgb + texture(t, vUv + uPx * vec2(0., i)).rgb) * 2.; s += texture(t, vUv + uPx * vec2(i, i)).rgb + texture(t, vUv + uPx * vec2(i, -i)).rgb; } o = vec4(s / 16. * uK, 1.); }`, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.u = { uS: { value: null }, uD: { value: null }, uG: { value: null }, uA: { value: null }, uB: { value: null }, uNoise: GU.uNoise, uPx: { value: new THREE.Vector2() }, uNF: { value: new THREE.Vector2(1, 900) }, uBloom: { value: .75 }, uTilt: { value: 0 }, uFocusY: { value: .54 }, uWarm: { value: 0 }, uFade: { value: 0 }, uTime: { value: 0 }, uAsp: { value: 1.78 }, uInk: { value: 1 }, uPulse: { value: new THREE.Vector4(0, 0, 0, 0) } };
    this.mix = mat(this.u, `uniform sampler2D uS, uD, uG, uA, uB, uNoise; uniform vec2 uPx, uNF; uniform float uBloom, uTilt, uFocusY, uWarm, uFade, uTime, uAsp, uInk; uniform vec4 uPulse;
      float inv(vec2 p){ return (uNF.y - texture(uD, p).r * (uNF.y - uNF.x)) / (uNF.x * uNF.y); }             // 거리의 역수: 평평한 곳에서는 화면에서 곧은 값이라 꺾이는 데만 잡힌다
      const vec2 AT[12] = vec2[12](vec2(1., 0.), vec2(-1., 0.), vec2(0., 1.), vec2(0., -1.), vec2(1., 1.), vec2(-1., 1.), vec2(1., -1.), vec2(-1., -1.), vec2(2., 0.), vec2(-2., 0.), vec2(0., 2.), vec2(0., -2.));
      void main(){
        vec4 s = texture(uS, vUv); vec3 c = s.rgb; float n = texture(uNoise, vUv * vec2(3.1, 1.9)).r, z = inv(vUv); vec2 e = uPx * (.72 + .55 * n) * max(1., 1. / (uPx.y * 1440.));
        float a[12], lo = z, hi = z; for (int i = 0; i < 12; i++) { a[i] = inv(vUv + AT[i] * e); lo = min(lo, a[i]); hi = max(hi, a[i]); } float gap = (hi - lo) / max(hi, 1e-6), ink = 0.;
        if (gap > .035) { float m = (lo + hi) * .5, f = step(m, z) * .16; for (int i = 0; i < 12; i++) f += step(m, a[i]) * (i < 4 ? .10 : i < 8 ? .065 : .045); float al = s.a; for (int i = 0; i < 8; i++) al = min(al, texture(uS, vUv + AT[i] * e).a); ink = smoothstep(.10, .80, 1. - abs(2. * f - 1.)) * smoothstep(.035, .16, gap) * clamp(al, 0., 1.) * (.50 + .75 * n) * uInk; }
        if (uTilt > 0.) { float k = smoothstep(.30, .62, abs(vUv.y - uFocusY)) * uTilt; vec3 b = mix(texture(uA, vUv).rgb, texture(uB, vUv).rgb, smoothstep(.45, 1., k)); c = mix(c, b, min(.88, k * 1.05)); ink *= 1. - k; c = mix(c, max(c, texture(uB, vUv).rgb), .12); }
        c = mix(c, vec3(.030, .034, .036), clamp(ink, 0., .8)); if (uBloom > 0.) c += texture(uG, vUv).rgb * uBloom;
        if (uPulse.z > 0.) { float d = length((vUv - uPulse.xy) * vec2(uAsp, 1.)); c += vec3(1., .80, .44) * uPulse.z * (exp(-d * d * 26.) * .34 + exp(-pow((d - uPulse.w) * 9., 2.)) * .22); }
        float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, 1.10);
        c *= mix(vec3(.93, 1., 1.05), vec3(1.05, 1., .945), smoothstep(.02, .5, l)); c *= mix(vec3(1.), vec3(1.07, .985, .90), uWarm);   // 그늘은 청록, 밝은 데는 따뜻하게
        c *= 1.10; c = c / (1. + max(vec3(0.), c - .74) * .55); c = pow(max(c, 0.), vec3(1.055));
        vec2 q = (vUv - .5) * vec2(1., 1.12); c *= 1. - smoothstep(.13, .56, dot(q, q)) * .52; c = mix(c, vec3(.045, .032, .022), uFade);
        vec3 k = mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(1. / 2.4)) - .055, step(.0031308, c)); k *= 1. + (texture(uNoise, gl_FragCoord.xy / 190.).g - .5) * .035;
        o = vec4(k + (texture(uNoise, gl_FragCoord.xy / 256.).a - .5) / 190., 1.); }`);
  }
  size(w, h, q = {}) {
    if (this.rt && w === this.w && h === this.h && q.msaa === this.msaa && q.bloom === this.bloom) return; this.free(); this.w = w; this.h = h; this.msaa = q.msaa ?? 4; this.bloom = q.bloom ?? true;
    const d = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.msaa, depthTexture: d, depthBuffer: true, generateMipmaps: false });
    const T = (n, k = 1) => { const t = new THREE.WebGLRenderTarget(Math.max(2, w >> n), Math.max(2, h >> n), HDR); t.k = k; return t; };
    if (this.bloom) { this.soft = [1, 2, 3].map(n => T(n)); this.glow = [2, 3, 4, 5, 6].map(n => T(n)); }
    this.u.uPx.value.set(1 / w, 1 / h); this.u.uAsp.value = w / h; this.u.uS.value = this.rt.texture; this.u.uD.value = d; this.u.uA.value = this.soft?.[1].texture || null; this.u.uB.value = this.soft?.[2].texture || null; this.u.uG.value = this.glow?.[0].texture || null;
  }
  draw(m, to) { this.mesh.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  begin(back) { const r = this.r, c = back || this.back; r.setRenderTarget(this.rt); r.state.buffers.color.setClear(c.r ?? c.x, c.g ?? c.y, c.b ?? c.z, 0, false); r.clear(true, true, false); }   // 알파 0인 하늘 빛으로 비운다(먹선은 알파가 있는 곳에만. 나무는 알파 0을 남겨 그 둘레까지 먹선이 없다)
  end(cam, { time = 0, focusY = .54, tilt = 0, warm = 0, fade = 0, pulse = null, ink = 1 } = {}) {
    const u = this.u, D = this.down.uniforms, U = this.up.uniforms; u.uNF.value.set(cam.near, cam.far); u.uTime.value = time; u.uFocusY.value = focusY; u.uWarm.value = warm; u.uInk.value = ink; u.uFade.value = fade; if (pulse) u.uPulse.value.set(pulse.x, pulse.y, pulse.a, pulse.r); else u.uPulse.value.z = 0;
    if (this.bloom) {
      const step = (a, b, cut) => { D.t.value = a.texture; D.uPx.value.set(1 / a.width, 1 / a.height); D.uCut.value = cut; this.draw(this.down, b); }, S = this.soft, G = this.glow; step(this.rt, S[0], 0); step(S[0], S[1], 0); step(S[1], S[2], 0);
      step(S[0], G[0], 1); for (let i = 1; i < G.length; i++) step(G[i - 1], G[i], 0); for (let i = G.length - 1; i > 0; i--) { U.t.value = G[i].texture; U.uPx.value.set(1 / G[i].width, 1 / G[i].height); U.uK.value = .62; this.draw(this.up, G[i - 1]); }
      u.uBloom.value = .55; u.uTilt.value = tilt;
    } else { u.uBloom.value = 0; u.uTilt.value = 0; }
    this.draw(this.mix, null);
  }
  free() { this.rt?.depthTexture?.dispose(); this.rt?.dispose(); for (const t of [...(this.soft || []), ...(this.glow || [])]) t.dispose(); this.rt = this.soft = this.glow = null; for (const k of ['uS', 'uD', 'uG', 'uA', 'uB']) this.u[k].value = null; }
  dispose() { this.free(); for (const m of [this.down, this.up, this.mix]) m.dispose(); this.mesh.geometry.dispose(); }
}
