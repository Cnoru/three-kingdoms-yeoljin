// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 화면 틀: 그리기 준비, 그림자판, 빛 번짐, 마무리 색.
//   const gfx = new Gfx(canvas); gfx.scene.add(...); gfx.look(x,y,z, 거리, 내려보는 각도(도)); gfx.render(dt)
//   한 프레임: gfx.mask(그림자판) → gfx.scene → gfx.overlay → 빛 번짐 → 마무리(대비, 물들임, 갈색 가장자리)
// gfx.post 값(0~1)을 바꾸면 화면 분위기가 바뀐다: slow(느린 시간: 조금 어둡고 가장자리가 짙고 색이 빠짐), flash(번쩍), dark(멈춤), hurt(가장자리가 붉음), wipe(어두워짐), blur(center 쪽으로 번짐)
// 때와 날씨마다의 대비와 물들임은 paint.js의 SKY[..].grade가 정한다. post.sat, bloom, vignette는 거기에 곱하는 값이다
import * as THREE from 'three';
import { GU, frame, exposure, grade } from './paint.js';

const FS = /* glsl */`varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
export const QUALITY = { high: { scale: 1, msaa: 4, bloom: 6, tilt: 1 }, mid: { scale: .85, msaa: 4, bloom: 5, tilt: 0 }, low: { scale: .67, msaa: 4, bloom: 0, tilt: 0 } };

export class Gfx {
  constructor(canvas, { quality = 'high', dpr } = {}) {
    this.canvas = canvas; this.ratio = dpr;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = false; r.info.autoReset = false; r.shadowMap.enabled = false;
    this.scene = new THREE.Scene(); this.overlay = new THREE.Scene();        // overlay: 마무리 처리 전에 맨 위에 그리는 것(용과 호랑이)
    this.U = GU; this.mask = new THREE.Scene();                              // mask: 화면 크기의 그림자판. R 그림자, G 발밑 그늘, B 우리 쪽 고른 부대, A 적 (paint.js의 MARKS가 읽는다)
    this.camera = new THREE.PerspectiveCamera(27, 16 / 9, 1, 900); this.focus = new THREE.Vector3(); this.time = 0; this.back = new THREE.Color('#c9b48c');
    this.post = { slow: 0, flash: 0, flashColor: new THREE.Color('#fff4d8'), wipe: 0, wipeSeed: 0, dark: 0, hurt: 0, bloom: 1, paper: 0, vignette: 1, sat: 1, blur: 0, center: new THREE.Vector2(.5, .5) };
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.qscene = new THREE.Scene(); this.qscene.add(this.quad); this.qcam = new THREE.Camera();
    const px = () => ({ value: new THREE.Vector2() });
    // 빛 번짐: 아주 밝은 것만 골라 반씩 줄여 가며 흐리고, 다시 키우며 겹친다
    this.mBright = this.pass({ t: { value: null }, uPx: px() }, `uniform sampler2D t; uniform vec2 uPx; void main(){ vec3 c=vec3(0.); for(int i=-1;i<=1;i+=2)for(int j=-1;j<=1;j+=2) c+=min(max(texture2D(t,vUv+vec2(i,j)*uPx*.5).rgb,0.),vec3(12.)); c*=.25; gl_FragColor=vec4(c*smoothstep(1.02,1.4,dot(c,vec3(.2127,.7152,.0722))),1.); }`);
    this.mDown = this.pass({ t: { value: null }, uPx: px() }, `uniform sampler2D t; uniform vec2 uPx; vec3 T(float x,float y){ return texture2D(t,vUv+vec2(x,y)*uPx).rgb; }
      void main(){ vec3 c=(T(-1.,-1.)+T(1.,-1.)+T(-1.,1.)+T(1.,1.))*.125; c+=(T(0.,0.)+T(-2.,-2.)+T(2.,-2.)+T(-2.,2.)+T(2.,2.)+T(-2.,0.)+T(2.,0.)+T(0.,-2.)+T(0.,2.))*.05556; gl_FragColor=vec4(c,1.); }`);
    this.mUp = this.pass({ t: { value: null }, uPx: px() }, `uniform sampler2D t; uniform vec2 uPx; vec3 T(float x,float y){ return texture2D(t,vUv+vec2(x,y)*uPx).rgb; }
      void main(){ vec3 c=T(0.,0.)*.25+(T(-1.,0.)+T(1.,0.)+T(0.,-1.)+T(0.,1.))*.125+(T(-1.,-1.)+T(1.,-1.)+T(-1.,1.)+T(1.,1.))*.0625; gl_FragColor=vec4(c,.72); }`, { transparent: true });
    const v3 = () => ({ value: new THREE.Vector3(1, 1, 1) }), f = (v = 0) => ({ value: v });
    this.mPost = this.pass({ t: { value: null }, tB: { value: null }, uRes: GU.uRes, uTime: f(), uSlow: f(), uFlash: f(), uFlashCol: { value: this.post.flashColor }, uWipe: f(), uDark: f(), uHurt: f(), uBloom: f(), uVig: f(), uSat: f(1), uBlur: f(), uCenter: { value: this.post.center }, uExp: f(1), uCon: f(1), uLow: v3(), uHigh: v3(), uMoon: f(), uTilt: f() }, /* glsl */`
      uniform sampler2D t,tB; uniform vec2 uRes,uCenter; uniform float uTime,uSlow,uFlash,uWipe,uDark,uHurt,uBloom,uVig,uSat,uBlur,uExp,uCon,uMoon,uTilt; uniform vec3 uFlashCol,uLow,uHigh;
      vec3 toS(vec3 c){ return mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c)); }
      vec3 shoulder(vec3 x){ const float a=.68; return mix(x,a+(1.-a)*(1.-exp(-(x-a)/(1.-a))),step(a,x)); }
      float gh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      void main(){ vec2 uv=vUv; vec3 c=max(texture2D(t,uv).rgb,0.); float r=uTilt*smoothstep(.32,.6,abs(uv.y-.47))*uRes.y/900.;
        if(r>.35){ vec3 s=min(c,6.); for(int i=1;i<12;i++){ float a=float(i)*2.399963,q=sqrt(float(i)/11.); s+=min(max(texture2D(t,uv+vec2(cos(a),sin(a))*q*r/uRes).rgb,0.),6.); } c=s/12.; }      // 화면 위아래 끝은 살짝 흐리다(작은 모형을 들여다보는 느낌)
        if(uBlur>.001){ vec2 d=(uCenter-uv)*uBlur*.05; for(int i=1;i<6;i++) c+=max(texture2D(t,uv+d*float(i)).rgb,0.); c/=6.; }
        if(uBloom>.001){ vec3 b=texture2D(tB,uv).rgb*uBloom; c=c+b-min(c*b,vec3(1.)); }
        c*=uExp; float hot=max(max(c.r,c.g),c.b); c=shoulder(mix(c,vec3(hot),smoothstep(1.2,4.,hot)*.55));
        vec3 g=pow(c,vec3(1./2.2)); float l=dot(g,vec3(.3,.57,.13)); g=mix(vec3(l),g,uSat*(1.+.1*(1.-l))*(1.-.45*uSlow));
        if(uMoon>.001){ float w=smoothstep(.02,.2,g.r-g.b); g=mix(g,l*vec3(.6,.84,1.28)+vec3(0.,.004,.02),uMoon*(1.-w)*(1.-.5*smoothstep(.5,.9,l))); }
        g=(g-.46)*uCon+.46; g*=mix(uLow,uHigh,smoothstep(.12,.82,l));
        vec2 q=uv-.5; float v=length(q*vec2(mix(1.,uRes.x/uRes.y,.45),1.05)); g*=mix(vec3(1.),vec3(.5,.42,.4),(uVig+uSlow*.55)*smoothstep(.36,.98,v)); g*=1.-.15*uSlow;
        g=mix(g,vec3(.46,.07,.04),smoothstep(.42,.95,v)*uHurt*.75); g*=(1.-uDark*.72)*(1.-uWipe); g+=(gh(gl_FragCoord.xy+fract(uTime)*61.)-.5)/255.; g=mix(g,uFlashCol,clamp(uFlash,0.,.85));
        gl_FragColor=vec4(toS(pow(max(g,0.),vec3(2.2))),1.); }`);
    this.B = []; this.setQuality(quality); this.resize(); new ResizeObserver(() => { this.known = false; }).observe(canvas);      // 프레임마다 재면 그때마다 화면 배치를 다시 셈하므로 크기가 바뀌었을 때만 잰다
  }
  // 화면 배율. 게임을 켠 채 윈도 배율이나 브라우저 확대를 바꾸거나 다른 모니터로 옮기면 달라지므로, 적어 두지 않고 그때그때 읽는다
  get dpr() { return this.ratio ?? Math.min(2, window.devicePixelRatio || 1); }
  pass(uniforms, frag, o) { return new THREE.ShaderMaterial({ uniforms, vertexShader: FS, fragmentShader: `varying vec2 vUv; ${frag}`, depthTest: false, depthWrite: false, ...o }); }
  setQuality(q) { this.q = { ...(typeof q === 'string' ? QUALITY[q] || QUALITY.high : q) }; if (this.w) this.resize(true); }
  resize(force) {
    if (force || !this.known) { this.known = true; this.cw = this.canvas.clientWidth || window.innerWidth; this.ch = this.canvas.clientHeight || window.innerHeight; } const { cw, ch } = this, w = Math.max(2, Math.round(cw * this.dpr)), h = Math.max(2, Math.round(ch * this.dpr)); if (!force && w === this.w && h === this.h) return;
    this.w = w; this.h = h; this.renderer.setPixelRatio(1); this.renderer.setSize(w, h, false); const rw = Math.max(2, Math.round(w * this.q.scale)), rh = Math.max(2, Math.round(h * this.q.scale)); this.rw = rw; this.rh = rh;
    this.rt?.dispose(); this.maskRT?.dispose(); this.B.forEach(b => b.dispose());
    this.rt = new THREE.WebGLRenderTarget(rw, rh, { type: THREE.HalfFloatType, samples: this.q.msaa, depthBuffer: true });
    this.maskRT = new THREE.WebGLRenderTarget(rw, rh, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); GU.uMask.value = this.maskRT.texture; GU.uRes.value.set(rw, rh);
    this.B = Array.from({ length: +this.q.bloom || 0 }, (_, i) => new THREE.WebGLRenderTarget(Math.max(4, rw >> i + 1), Math.max(4, rh >> i + 1), { type: THREE.HalfFloatType, depthBuffer: false }));
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  // 초점(x,y,z)에서 dist만큼 떨어져 pitch도 내려다본다. yaw는 옆으로 살짝 튼 각도(도)
  look(x, y, z, dist = 70, pitch = 32, yaw = 0) { this.focus.set(x, y, z); const a = pitch * Math.PI / 180, b = yaw * Math.PI / 180; this.camera.position.set(x + Math.sin(b) * Math.cos(a) * dist, y + Math.sin(a) * dist, z + Math.cos(b) * Math.cos(a) * dist); this.camera.lookAt(x, y, z); this.dist = dist; }
  draw(mat, target) { this.quad.material = mat; this.renderer.setRenderTarget(target); this.renderer.render(this.qscene, this.qcam); }
  render(dt = 1 / 60) {
    this.time += dt; const r = this.renderer, p = this.post, u = this.mPost.uniforms, B = this.B; r.info.reset(); this.resize(); this.camera.updateMatrixWorld(); frame(this.camera, this.dist || 60, this.time, dt);
    r.setRenderTarget(this.maskRT); r.setClearColor(0x000000, 0); r.clear(true, false, false); if (this.mask.children.length) r.render(this.mask, this.camera);
    r.setRenderTarget(this.rt); r.setClearColor(this.back, 1); r.clear(true, true, false); r.render(this.scene, this.camera); if (this.overlay.children.length) r.render(this.overlay, this.camera);
    if (B.length && p.bloom > 0) {
      const go = (m, a, b) => { m.uniforms.t.value = a.texture; m.uniforms.uPx.value.set(1 / a.width, 1 / a.height); this.draw(m, b); };
      go(this.mBright, this.rt, B[0]); for (let i = 1; i < B.length; i++) go(this.mDown, B[i - 1], B[i]); for (let i = B.length - 1; i > 0; i--) go(this.mUp, B[i], B[i - 1]); u.uBloom.value = p.bloom * grade.bloom; u.tB.value = B[0].texture;
    } else { u.uBloom.value = 0; u.tB.value = this.rt.texture; }
    u.t.value = this.rt.texture; u.uTime.value = this.time; u.uSlow.value = p.slow; u.uFlash.value = p.flash; u.uWipe.value = Math.min(1, p.wipe); u.uDark.value = p.dark; u.uHurt.value = p.hurt; u.uVig.value = p.vignette * grade.vig; u.uSat.value = p.sat * grade.sat; u.uBlur.value = p.blur;
    u.uExp.value = exposure; u.uCon.value = grade.con; u.uLow.value.fromArray(grade.low); u.uHigh.value.fromArray(grade.high); u.uMoon.value = grade.moon; u.uTilt.value = this.q.tilt ? 3.2 : 0; this.draw(this.mPost, null);
  }
  // 세계 좌표를 화면 좌표(CSS 픽셀)로
  toScreen(x, y, z, out = {}) { const v = this._v || (this._v = new THREE.Vector3()); v.set(x, y, z).project(this.camera); out.x = (v.x * .5 + .5) * this.w / this.dpr; out.y = (-v.y * .5 + .5) * this.h / this.dpr; out.front = v.z < 1; return out; }
  // 화면 좌표(CSS 픽셀)가 가리키는 땅(y=h)의 자리
  toGround(sx, sy, h = 0, out = {}) { const v = this._v2 || (this._v2 = new THREE.Vector3()), c = this.camera.position; v.set(sx * this.dpr / this.w * 2 - 1, 1 - sy * this.dpr / this.h * 2, .5).unproject(this.camera).sub(c); const k = (h - c.y) / (v.y || -1e-4); out.x = c.x + v.x * k; out.z = c.z + v.z * k; return out; }
}
// 못 읽으면 잠시 뒤 세 번까지 다시 읽는다. 효과의 그림은 게임을 켤 때 한 번만 읽으므로 여기서 놓치면 끝까지 보이지 않는다
export const loadTexture = (url, { repeat = true, srgb = true, aniso = 8, flipY = true } = {}, left = 3) => new Promise(ok => new THREE.TextureLoader().load(url, t => { if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; t.flipY = flipY; ok(t); }, undefined, () => { if (left) return setTimeout(() => ok(loadTexture(url, { repeat, srgb, aniso, flipY }, left - 1)), 900 / left); console.warn('그림을 못 읽었어요: ' + url); ok(null); }));
