// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 깃발. 큰 깃발(세력 글자 + 장수 이름 띠, 불꽃 테두리)과 부대 안의 작은 깃발 셋(네모, 세모, 긴 것). 바람에 휘날린다.
//   const F = new Flags(gfx); await F.fonts(); F.design(0, 세력 색, '劉', '관우') → 그림 번호;  F.begin(); F.put(모양, 그림 번호, x, y, z, 땅 높이, 기울기, 보임 0~1, 펼침 0~1, 빛남 0~1, 씨앗); F.end();
//   글자는 화면에서 늘 바로 읽힌다: 천이 화면 왼쪽으로 날릴 때(side -1)는 그림도 그쪽 것을 따로 그려 둔다
import * as THREE from 'three';
import { paintMaterial as pm } from '../paint.js';
import { Layers, picture } from './sheets.js';
import { MASK } from './figure.js';
import { ASSETS } from '../../root.js';

export const BIG = 0, SQUARE = 1, PENNANT = 2, TALL = 3;
const SIZE = [[3.7, 2.72, 7.1], [1.24, 1, 4.05], [1.62, .9, 4.15], [.72, 1.9, 4.6]], W = 384, H = 288, MAXL = 56, MAXF = 220, NX = 14, NY = 7;   // 천의 너비, 높이, 깃대 끝 높이(m)

const paintMaterial = o => pm({ defines: {}, ...o });
const HEAD = /* glsl */`attribute vec4 fA,fB,fC; uniform vec3 uRight; uniform float uStretch; uniform vec4 uFly; varying float vFold;
vec3 pole(float h,float up){ float s=sin(fC.x),c=cos(fC.x); return fA.xyz+uRight*(s*h)+vec3(0.,c*h*up,0.); }
vec3 cloth(vec2 q,float up){ float W=fB.x*fC.z,H=fB.y,s=q.x*W,ph=fA.w*50.,gust=textureLod(uNoise,fA.xz*.013-uFly.xy*uTime*.07,0.).r, f=clamp(uFly.z*(.72+.62*gust),0.,1.25), droop=(1.12-f*.92)*(.35+.65*q.x);
  float k=6.2831/(W*mix(.72,1.05,f)),w=3.1+6.2*f,a=W*mix(.035,.078,f)*pow(q.x,.75),t1=k*s-uTime*w+ph+q.y*1.5,t2=k*2.13*s-uTime*w*1.42+ph*1.7-q.y*2.2; vFold=a*k*(cos(t1)+.9*cos(t2));
  vec3 dir=vec3(uFly.x,0.,uFly.y),n=vec3(-uFly.y,0.,uFly.x),o=dir*(s*cos(droop))+n*(a*(sin(t1)+.42*sin(t2))); o.y-=(s*sin(droop)+a*.5*sin(t1*.8+1.3))*up; return pole(fB.z-q.y*H,up)+o; }
// 땅에 눕힌 그림자의 자리
vec4 onGround(vec3 p){ vec2 g=p.xz+uShadow*max(0.,p.y-fC.w); return projectionMatrix*viewMatrix*vec4(g.x,fC.w+.02,g.y,1.); }
`;
const LIGHT = /* glsl */`varying vec3 vLit; varying float vFog; void light(vec3 w){ vLit=mix(uAmbBot,uAmbTop,.8)+uSunCol*.86*cloudLit(w.xz)+fireLit(w); vFog=fogAmt(fA.xyz,3.); }`;
const CLOTH_V = HEAD + LIGHT + /* glsl */`varying vec3 vUv; varying vec2 vK; void main(){ vec2 q=position.xy; vec3 p=cloth(q,uStretch); vUv=vec3(uFly.w<0.?1.-q.x:q.x,q.y,floor(fB.w)); vK=vec2(fC.y,fract(fB.w)*2.); light(p); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const CLOTH_F = /* glsl */`uniform sampler2DArray uMap; varying vec3 vUv,vLit; varying vec2 vK; varying float vFold,vFog; void main(){ vec4 t=texture(uMap,vUv,-.6); float a=clamp((t.a-.45)/max(fwidth(t.a),.004)+.5,0.,1.); if(vK.x<.985) a*=clamp(vK.x+(dither8(gl_FragCoord.xy)-.5)*.25,0.,1.); if(a<.03) discard;
  vec3 c=t.rgb/max(t.a,.02); float f=clamp(vFold*1.5,-1.,1.),b=.62+.2*smoothstep(-.55,-.25,f)+.2*smoothstep(-.02,.2,f)+.2*smoothstep(.38,.62,f),lum=dot(c,vec3(.3,.55,.15));   // 접힌 천은 세 단으로 끊어 칠한다
  vec3 col=moonlit(c,vLit)*b; if(vK.y>.01){ float band=smoothstep(.55,1.,sin(vUv.x*5.-uTime*4.6)*.5+.5); col=mix(col,vec3(1.5,.92,.3)*(.24+lum*1.5)*(.75+.35*b),vK.y*.62)+vec3(1.5,.86,.26)*vK.y*(band*.5+lum*.6); } gl_FragColor=vec4(mix(col,uFogCol,vFog*.9),a); }`;
// 깃대: 창날, 붉은 술, 나무 자루, 놋쇠 고리
const POLE_V = HEAD + LIGHT + /* glsl */`varying vec3 vP; varying float vO; void main(){ float big=step(3.,fB.x),hw=mix(.2,.36,big),h=position.y*(fB.z+mix(.42,.7,big)); vP=vec3(position.x*hw,h,fB.z); vO=fC.y; vec3 p=pole(h,uStretch)+uRight*(position.x*hw); light(p); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const POLE_F = /* glsl */`varying vec3 vP,vLit; varying float vO,vFold,vFog; void main(){ float big=step(5.,vP.z),k=mix(.6,1.,big),x=vP.x/k,y=(vP.y-vP.z)/k; vec3 c; float d;
  if(y>.16){ float u=(y-.16)/.5; d=(1.-u)*.105*smoothstep(0.,.22,u)+.012-abs(x); c=x>0.?vec3(.42,.45,.5):vec3(.86,.88,.9); }                                // 창날
  else if(y>-.2){ float sway=.05*sin(vP.y*9.+uTime*3.)*(.2-y); d=.05+.11*smoothstep(.17,-.16,y)-abs(x-sway); c=mix(vec3(.8,.14,.06),vec3(.45,.05,.03),smoothstep(-.02,.09,abs(x-sway-.03))); }   // 술
  else { d=.062-abs(x); float r=step(.93,fract(vP.y*.9)); c=mix(mix(vec3(.36,.2,.1),vec3(.09,.045,.025),smoothstep(-.03,.05,x)),vec3(.72,.5,.16)*(1.2-smoothstep(-.02,.06,x)),r); }
  float w=max(fwidth(x),.001),a=clamp(d/w+.9,0.,1.)*vO; if(a<.05) discard; c=mix(vec3(.02,.012,.008),c,smoothstep(0.,1.3,d/w-.35)); gl_FragColor=vec4(mix(moonlit(c,vLit),uFogCol,vFog*.9),a); }`;
const SHADE = 'varying float vO; varying vec3 vUv; ';

const FONT = "'Yuji Boku','Gungsuh','Batang',serif", NAME = "'Song Myung','Gowun Batang','Batang',serif";
export class Flags {
  // k: 작은 깃발의 크기(병사의 키에 맞춘다). 장수의 큰 깃발은 늘 제 크기다
  constructor(gfx, k = 1) {
    this.gfx = gfx; this.k = k; this.n = 0; this.use = 0; this.ids = new Map(); this.L = new Layers(gfx.renderer, W, H, MAXL, 4); this.side = 1; this.pw = 1; this.data = new Float32Array(MAXF * 12); const b = this.buf = new THREE.InstancedInterleavedBuffer(this.data, 12, 1); b.setUsage(THREE.DynamicDrawUsage);
    const geo = (P, I) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); ['fA', 'fB', 'fC'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(b, 4, i * 4))); g.instanceCount = 0; return g; };
    const P = [], I = []; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) P.push(i / NX, j / NY, 0); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, d = a + NX + 1; I.push(a, d, a + 1, a + 1, d, d + 1); }
    const cg = geo(P, I), pg = geo([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], [0, 1, 2, 0, 2, 3]), u = this.u = { uMap: { value: this.L.map }, uFly: { value: new THREE.Vector4(1, .2, .7, 1) } }, two = { side: THREE.DoubleSide, alphaToCoverage: true }; this.geo = [cg, pg];
    const mk = (g, m, scene, order) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.matrixAutoUpdate = false; q.visible = false; q.renderOrder = order; q.name = '깃발'; scene.add(q); return q; };
    this.mesh = [mk(cg, paintMaterial({ uniforms: u, vertex: CLOTH_V, fragment: CLOTH_F, ...two }), gfx.scene, .5), mk(pg, paintMaterial({ uniforms: u, vertex: POLE_V, fragment: POLE_F, ...two }), gfx.scene, .4),
      mk(cg, paintMaterial({ uniforms: u, vertex: HEAD + SHADE + 'void main(){ vec2 q=position.xy; vUv=vec3(uFly.w<0.?1.-q.x:q.x,q.y,floor(fB.w)); vO=fC.y; gl_Position=onGround(cloth(q,1.)); }', fragment: 'uniform sampler2DArray uMap; varying float vFold; ' + SHADE + 'void main(){ float a=texture(uMap,vUv).a*vO; if(a<.3) discard; gl_FragColor=vec4(.8*a,0.,0.,0.); }', ...MASK }), gfx.mask, 1),
      mk(pg, paintMaterial({ uniforms: u, vertex: HEAD + SHADE + 'void main(){ vO=fC.y; vUv=vec3(0.); gl_Position=onGround(pole(position.y*fB.z,1.)+uRight*(position.x*mix(.05,.085,step(3.,fB.x)))); }', fragment: 'varying float vFold; ' + SHADE + 'void main(){ gl_FragColor=vec4(.8*vO,0.,0.,0.); }', ...MASK }), gfx.mask, 1)];
  }
  // 붓글씨 글꼴을 읽은 다음에 그려야 한다. 화면 쪽(theme.css)이 이미 부른 글꼴이면 그것을 쓴다
  async fonts() {
    const one = async (fam, file, text) => { try { if ((await document.fonts.load(`80px '${fam}'`, text)).length) return; const f = new FontFace(fam, `url(${ASSETS}fonts/${file})`); document.fonts.add(await f.load()); } catch (e) { console.warn('글꼴을 못 읽었어요: ' + fam); } };
    return Flags.ready ||= Promise.race([Promise.all([one('Yuji Boku', 'yuji-boku-japanese-400.woff2', '劉'), one('Song Myung', 'song-myung-korean-400.woff2', '관우')]), new Promise(ok => setTimeout(ok, 4000))]);
  }
  // 그림 한 장. kind 모양, c 세력 { color, dark, light, ink }, han 큰 글자, name 이름 띠(큰 깃발만). 같은 것은 한 번만 그린다
  design(kind, c, han, name = '') {
    const key = [kind, c.color, han, name, this.side].join('|'); let i = this.ids.get(key); if (i !== undefined) return i; if (this.use >= MAXL) { this.ids.clear(); this.use = 0; } i = this.use++; this.ids.set(key, i);
    const cv = this.cv ||= Object.assign(document.createElement('canvas'), { width: W, height: H }), g = this.g ||= cv.getContext('2d', { willReadFrequently: false }); paint(g, kind, c, han, name, this.side, i); const t = picture(cv); this.L.draw(t, i, 0, 0, true); t.dispose(); return i;
  }
  // 그림 자리가 need개보다 적게 남았으면 처음부터 다시 쓴다(싸움을 열 때만 부른다)
  room(need) { if (this.use + need > MAXL) { this.ids.clear(); this.use = 0; } }
  begin() { this.n = 0; }
  put(kind, layer, x, y, z, gy, tilt, show, open, glow, seed, size = 1) {
    if (this.n >= MAXF || show <= .01) return; const d = this.data, o = this.n++ * 12, S = SIZE[kind], K = kind === BIG ? 1 : this.k * size; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = seed; d[o + 4] = S[0] * K; d[o + 5] = S[1] * K; d[o + 6] = S[2] * K; d[o + 7] = layer + Math.min(.49, glow * .5); d[o + 8] = tilt; d[o + 9] = show; d[o + 10] = Math.max(.12, open); d[o + 11] = gy;
  }
  end() {
    const n = this.n, e = this.gfx.camera.matrixWorld.elements, l = Math.hypot(e[0], e[2]) || 1, s = this.side, x = .55 * s + e[0] / l * s, z = .2 + e[2] / l * s, m = Math.hypot(x, z); this.u.uFly.value.set(x / m, z / m, .4 + .5 * this.pw, s);   // 천은 늘 보는 사람에게 넓게 펼쳐진다
    for (const g of this.geo) g.instanceCount = n; for (const m of this.mesh) m.visible = n > 0; if (n) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, n * 12); this.buf.needsUpdate = true; }
  }
  dispose() { for (const m of this.mesh) { m.removeFromParent(); m.material.dispose(); } this.geo.forEach(g => g.dispose()); this.L.dispose(); }
}

// ── 깃발 그림. u는 깃대에서 끝까지 0~1, v는 위에서 아래로 0~1. side가 -1이면 천이 왼쪽으로 날리므로 깃대가 오른쪽에 오게 그린다
function paint(g, kind, c, han, name, side, seed) {
  const X = u => (side < 0 ? 1 - u : u) * W, Y = v => v * H, base = new THREE.Color(c.color), hsl = base.getHSL({}, THREE.SRGBColorSpace), col = (l, s = 1, h = 0) => '#' + new THREE.Color().setHSL((hsl.h + h + 1) % 1, Math.min(1, hsl.s * s), Math.min(.94, hsl.l * l), THREE.SRGBColorSpace).getHexString();
  const lum = .3 * base.r + .55 * base.g + .15 * base.b, own = c.ink && new THREE.Color(c.ink), pale = own ? .3 * own.r + .55 * own.g + .15 * own.b < .3 : lum > .42, word = c.ink || (pale ? '#2b1a12' : '#f7ead0'), trim = lum < .3 ? '#d9b061' : col(.42), dark = lum < .3 ? '#8d6427' : col(.28); let q = seed * 9301 + 49297; const rnd = () => (q = (q * 9301 + 49297) % 233280) / 233280;
  const path = L => { g.beginPath(); L.forEach(([u, v], i) => i ? g.lineTo(X(u), Y(v)) : g.moveTo(X(u), Y(v))); g.closePath(); };
  const body = kind === BIG ? [[.01, .02], [.85, .02], [.85, .87], [.01, .87]] : kind === SQUARE ? [[.01, .03], [.97, .05], [.9, .3], [.98, .5], [.9, .72], [.97, .96], [.01, .97]] : kind === PENNANT ? [[.01, .03], [.985, .46], [.01, .97]] : [[.02, .01], [.97, .01], [.97, .9], [.82, .985], [.66, .9], [.5, .985], [.34, .9], [.18, .985], [.02, .9]];
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.lineJoin = 'round'; g.lineCap = 'round';
  if (kind === BIG) {                                       // 불꽃 테두리: 오른쪽 여섯, 아래 일곱
    const T = [[.84, .02]]; for (let i = 0; i < 6; i++) T.push([.93 + .065 * (i % 2 ? .72 : 1), .02 + (i + .62) / 6 * .85], [.85, .02 + (i + 1) / 6 * .85]); T.push([.85, .86]); const B = []; for (let i = 0; i < 7; i++) B.push([.85 - (i + .38) / 7 * .84, .93 + .065 * (i % 2 ? .7 : 1)], [.85 - (i + 1) / 7 * .84, .87]);
    path([[.8, .02], ...T, ...B, [.01, .8], [.8, .8]]); g.fillStyle = trim; g.fill(); g.lineWidth = 5; g.strokeStyle = 'rgba(24,14,8,.9)'; g.stroke();
  }
  path(body); g.save(); g.clip(); const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, col(1.2, 1.02)); gr.addColorStop(.5, col(1.02, 1.06)); gr.addColorStop(1, col(.74, 1.08)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) { const y = rnd() * H, x = rnd() * W, l = (.12 + rnd() * .4) * W; g.globalAlpha = .05 + rnd() * .15; g.strokeStyle = i & 1 ? col(1.5, .95, .015) : col(.56, 1.1, -.015); g.lineWidth = (.01 + rnd() * .025) * H; g.beginPath(); g.moveTo(x - l / 2, y); g.quadraticCurveTo(x, y + (rnd() - .5) * 22, x + l / 2, y + (rnd() - .5) * 12); g.stroke(); } g.globalAlpha = 1;
  const e = kind === TALL ? .7 : 1; for (const [w, s, a] of [[.078, trim, .95], [.032, dark, .9], [.013, 'rgba(20,12,8,.95)', 1]]) { path(body); g.lineWidth = w * W * e * 1.15; g.strokeStyle = s; g.globalAlpha = a; g.stroke(); } g.globalAlpha = 1; g.restore();
  const put = (t, u, v, size, sx = 1, sy = 1) => { g.save(); g.translate(X(u), Y(v)); g.scale(sx, sy); g.font = `${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const m = g.measureText(t), oy = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2; g.lineWidth = size * .13; g.strokeStyle = pale ? 'rgba(255,244,220,.75)' : 'rgba(24,12,8,.85)'; g.strokeText(t, 0, oy); g.fillStyle = word; g.fillText(t, 0, oy); g.restore(); };
  // 천의 가로세로 비율이 그림과 달라 글자가 찌그러지지 않게 미리 되돌려 둔다
  const S = SIZE[kind], ar = S[0] / S[1] / (W / H), fx = 1 / Math.sqrt(ar), fy = Math.sqrt(ar);
  if (kind === BIG) {
    const u0 = .05, u1 = .215, v0 = .085, v1 = .805; path([[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); g.fillStyle = '#efe0bf'; g.fill(); g.lineWidth = 3.5; g.strokeStyle = 'rgba(36,20,12,.9)'; g.stroke();
    const L = [...name], h = (v1 - v0) * H / Math.max(3, L.length), z = Math.min(h * .98, (u1 - u0) * W * .92); g.font = `${z}px ${NAME}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#23130d'; g.strokeStyle = '#23130d'; g.lineWidth = z * .035; const top = (v0 + v1) / 2 * H - h * (L.length - 1) / 2 * .98; L.forEach((t, i) => { const y = top + i * h * .98; g.fillText(t, X((u0 + u1) / 2), y); g.strokeText(t, X((u0 + u1) / 2), y); }); put(han, .545, .445, H * .74);
  } else if (kind === SQUARE) put(han, .46, .5, H * .8, fx, fy); else if (kind === TALL) { put(han, .5, .25, H * .3, fx * 1.02, fy); g.fillStyle = word; for (const v of [.52, .63, .74]) { g.beginPath(); g.ellipse(X(.5), Y(v), H * .034 * fx, H * .034 * fy, 0, 0, 7); g.lineWidth = 5; g.strokeStyle = pale ? 'rgba(255,244,220,.7)' : 'rgba(24,12,8,.8)'; g.stroke(); g.fill(); } }
  else { g.beginPath(); g.ellipse(X(.29), Y(.48), H * .15 * fx, H * .15 * fy, 0, 0, 7); g.lineWidth = H * .1; g.strokeStyle = pale ? 'rgba(255,244,220,.7)' : 'rgba(24,12,8,.8)'; g.stroke(); g.lineWidth = H * .065; g.strokeStyle = word; g.stroke(); }
}
