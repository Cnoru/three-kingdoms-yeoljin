// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 세워 둔 그림(나무와 바위와 큰 풀). 그림 한 장이 나무 한 그루이고 언제나 보는 사람을 향한다. 그림자는 같은 그림을 해 반대쪽 땅에 눕혀 gfx.mask에 그린다.
//   assets/field/tree-<종류>.webp, rock-<번호>.webp, tuft-<번호>.webp(field.json에 적힌 것만), field.json(없어도 된다). 그림을 바꿔 넣으면 코드를 고치지 않아도 바뀐다: 발밑 자리와 여백은 읽을 때 스스로 잰다
//   같은 종류를 더 넣으려면 tree-oak-2.webp처럼 이름 짓고 field.json에 그 이름을 적는다. 거기에 m(키, 미터)과 sway(흔들림)를 적으면 아래 표보다 먼저 쓴다
// 계절마다 잎을 물들이고 겨울에는 눈을 얹어 텍스처 배열 하나로 묶는다(dress). 전투마다 다시 하지 않는다
import * as THREE from 'three';
import { GU, paintMaterial } from '../paint.js';
import { LAND_Y, HIGH, MASK } from './ground.js';
import { HAZE } from './land.js';
import { clamp, keep } from './util.js';
import { ASSETS } from '../../root.js';

const DIR = ASSETS + 'field/', W = 640, H = 512, MAXN = 40;
const TREES = ['oak', 'maple', 'ginkgo', 'peach', 'poplar', 'shrub', 'pine', 'snowpine', 'fir', 'willow', 'bamboo', 'bare'], ROCKS = [1, 2, 3, 4, 5, 6, 7, 8];
// 종류마다: 키(m), 흔들림, 눈 두께(그림 높이에 견준 값)
const SORT = { oak: [9, .75, .045], maple: [8.2, .9, .045], ginkgo: [9, .85, .045], peach: [7, .7, .04], poplar: [11, .9, .035], shrub: [2.3, .9, .07], pine: [10.4, .5, .04], snowpine: [10, .35, 0], fir: [10.8, .5, .035], willow: [8.6, 1.3, .03], bamboo: [7.6, 1.4, .03], bare: [8.6, .5, .014] };
// 큰 풀: 1 포기, 2 바람에 누운 포기, 3 마른 포기, 4 억새, 5 넓은 잎, 6 들꽃, 7 부들, 8 고사리. 심는 이름은 t1~t8
const WEED = { t1: [1.15, 1.9, .05], t2: [1.2, 2.3, .05], t3: [1.2, 2.1, .05], t4: [1.95, 2.3, .03], t5: [1.0, 1.3, .06], t6: [1.05, 1.8, .05], t7: [1.8, 1.4, .03], t8: [.95, 1.4, .06] };
const ROCK = { 1: 2.9, 2: 1.75, 3: 1.9, 4: 1.15, 5: 3.6, 6: .95, 7: 2.4, 8: 2.7 };
export const WIND = { uWind: { value: new THREE.Vector3(.86, .5, .5) } };       // 바람이 부는 쪽 x, z와 세기

// ── 그림 읽기: 불투명한 데의 네모와 발밑 가운데를 잰다
let wait; const PICS = new Map();
export const loadCards = () => wait ||= (async () => {
  const j = await fetch(DIR + 'field.json').then(r => r.ok ? r.json() : null).catch(() => null) || {}, names = [...new Set([...TREES.map(k => 'tree-' + k), ...ROCKS.map(k => 'rock-' + k), ...Object.keys(j)])].filter(n => /^(tree|rock|tuft)-/.test(n));
  await Promise.all(names.map(async n => {
    const b = await fetch(DIR + n + '.webp').then(r => r.ok ? r.blob() : null).then(b => b && createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).catch(() => null); if (!b) return; const k = n.split('-'), weed = k[0] === 'tuft', tree = weed || k[0] === 'tree', sort = weed ? 't' + k[1] : k[1], s = (weed ? WEED[sort] || WEED.t1 : SORT[sort]) || [8, .6, .04], q = j[n] || {};
    const w = 96, h = Math.max(8, Math.round(96 * b.height / b.width)), c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data; let x0 = w, x1 = 0, y0 = h, y1 = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < x0) return; let sx = 0, sn = 0; for (let y = Math.max(y0, Math.round(y1 - (y1 - y0) * .07)); y <= y1; y++) for (let x = x0; x <= x1; x++) if (d[(y * w + x) * 4 + 3] > 120) { sx += x + .5; sn++; } const e = b.width / w, box = [Math.max(0, (x0 - 1) * e), Math.max(0, (y0 - 1) * e), Math.min(b.width, (x1 + 2) * e), Math.min(b.height, (y1 + 1.5) * e)];
    PICS.set(n, { n, b, box, foot: (tree && sn ? sx / sn : (x0 + x1 + 1) / 2) * e, sort, tree, m: q.m || (tree ? s[0] : ROCK[k[1]] || 1.8), sway: q.sway ?? (tree ? s[1] : 0), cap: tree ? s[2] : .10 });
  })); return PICS;
})();

// ── 계절 옷 입히기: 그림마다 한 층
const sets = {};
export function dress(gfx, S) {
  return sets[S.name] ||= (() => {
    const r = gfx.renderer, use = new Set(Object.values(S.plant).flat()), L = [...PICS.values()].filter(p => !p.tree || use.has(p.sort)).slice(0, MAXN), by = {}, rect = Array.from({ length: MAXN }, () => new THREE.Vector4()), uv = Array.from({ length: MAXN }, () => new THREE.Vector4());
    const rt = new THREE.WebGLArrayRenderTarget(W, H, Math.max(1, L.length), { depthBuffer: false, colorSpace: THREE.SRGBColorSpace, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, anisotropy: 4 });
    const u = { t: { value: null }, uBox: { value: new THREE.Vector4() }, uPut: { value: new THREE.Vector4() }, uLeaf: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, uOn: { value: 0 }, uCap: { value: 0 }, uSeed: { value: 0 }, uNoise: GU.uNoise }, m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: DRESS }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), s = new THREE.Scene(), cam = new THREE.Camera(), old = r.getRenderTarget(); q.frustumCulled = false; s.add(q);
    L.forEach((p, i) => {
      const [x0, y0, x1, y1] = p.box, bw = x1 - x0, bh = y1 - y0, k = Math.min((W - 8) / bw, (H - 6) / bh, 1.3), pw = bw * k, ph = bh * k, ox = (W - pw) / 2, oy = H - 2 - ph, fx = ox + (p.foot - x0) * k; const t = new THREE.Texture(p.b); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.NearestFilter; t.flipY = false; t.premultiplyAlpha = false; t.needsUpdate = true;
      u.t.value = t; u.uBox.value.set(x0, y0, p.b.width, p.b.height); u.uPut.value.set(ox, oy, 1 / k, ph); const lf = p.tree && S.leaf[p.sort]; u.uOn.value = lf ? S.rim ? 2 : 1 : S.rim && (p.sort === 'pine' || p.sort === 'fir') ? 3 : 0; if (u.uOn.value) (lf || [S.rim, S.rim, S.rim]).forEach((c, j) => { const h = parseInt(c.slice(1), 16); u.uLeaf.value[j].set((h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255); }); u.uCap.value = S.snow ? p.cap * ph : 0; u.uSeed.value = i * 3.7; if (i === L.length - 1) rt.texture.generateMipmaps = true; r.setRenderTarget(rt, i); r.render(s, cam); t.dispose();
      rect[i].set((ox - 3 - fx) / ph, -2 / ph, (ox + pw + 3 - fx) / ph, 1 + 3 / ph); uv[i].set((ox - 3) / W, 1, (ox + pw + 3) / W, (oy - 3) / H); (by[p.tree ? p.sort : 'rock'] ||= []).push({ i, p, half: Math.max(fx - ox, ox + pw - fx) / ph });
    });
    r.setRenderTarget(old); m.dispose(); q.geometry.dispose(); return { S, rt, by, uni: { uMap: { value: rt.texture }, uRect: { value: rect }, uUv: { value: uv }, ...WIND } };
  })();
}
const DRESS = /* glsl */`uniform sampler2D t,uNoise; uniform vec4 uBox,uPut; uniform vec3 uLeaf[3]; uniform float uOn,uCap,uSeed; varying vec2 vUv;
vec4 px(ivec2 i){ if(i.x<0||i.y<0||i.x>=int(uBox.z)||i.y>=int(uBox.w)) return vec4(0.); vec4 c=texelFetch(t,i,0); return vec4(c.rgb*c.a,c.a); }
vec4 at(vec2 c){ vec2 s=(c-uPut.xy)*uPut.z+uBox.xy-.5; if(s.x<uBox.x-1.||s.y<uBox.y-1.) return vec4(0.); ivec2 i=ivec2(floor(s)); vec2 f=s-vec2(i); return mix(mix(px(i),px(i+ivec2(1,0)),f.x),mix(px(i+ivec2(0,1)),px(i+ivec2(1)),f.x),f.y); }
vec3 toL(vec3 c){ return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)); }
void main(){ vec2 c=vUv*vec2(${W}.,${H}.); vec4 k=at(c); if(k.a<.004){ gl_FragColor=vec4(0.); return; } vec3 s=k.rgb/k.a; float mx=max(max(s.r,s.g),s.b);
  if(uOn>.5){ float lf=step(uOn,2.5)*smoothstep(-.12,.05,(s.g-s.r*.90)/max(mx,.06))*smoothstep(.04,.16,(s.g-s.b)/max(mx,.06)), gold=step(1.5,uOn)*smoothstep(.40,.62,1.-(c.y-uPut.y)/uPut.w)*smoothstep(.62,.80,mx)*smoothstep(.45,.62,s.g/max(s.r,.06))*smoothstep(.30,.46,(s.g-s.b)/max(mx,.06)), l=smoothstep(.06,.80,dot(s,vec3(.3,.58,.12))), n=texture2D(uNoise,c*.0026+uSeed).r-.5; vec3 e=l<.5?mix(uLeaf[0],uLeaf[1],l*2.):mix(uLeaf[1],uLeaf[2],l*2.-1.); e*=1.+n*vec3(.20,.04,-.16); s=mix(s,e*mix(.92,1.06,smoothstep(.0,.9,mx)),lf); s=mix(s,uLeaf[2]*vec3(1.10,1.08,.92)*(.72+.36*mx),gold*.80); }
  // 눈: 하늘을 보는 가장자리마다 얹는다. 위는 희고 아래는 푸르스름하다
  if(uCap>0.){ float w=uCap*(.45+.9*texture2D(uNoise,vec2(c.x*.011+uSeed,c.y*.004)).r+.25*texture2D(uNoise,vec2(c.x*.07,uSeed)).g), d=w+3.; for(int j=1;j<=14;j++){ float o=float(j)*w/11.; if(at(c-vec2(0.,o)).a<.45){ d=o; break; } } float sn=1.-smoothstep(w-2.,w+1.,d); s=mix(s,mix(vec3(.97,.985,1.),vec3(.66,.76,.88),smoothstep(w*.35,w,d)),sn*.96); }
  gl_FragColor=vec4(toL(s)*k.a,k.a); }`;

// ── 심기
const VERT = /* glsl */`attribute vec4 iPos,iTrs,iMis; uniform vec4 uRect[${MAXN}],uUv[${MAXN}]; uniform vec3 uRight,uWind; uniform float uStretch; varying vec3 vUv; varying float vH;
vec2 card(){ int L=int(iPos.w+.5); vec4 q=uRect[L],r=uUv[L]; vUv=vec3(mix(r.xy,r.zw,position.xy),iPos.w); vec2 l=mix(q.xy,q.zw,position.xy); vH=l.y; return l*iTrs.xy; }
vec2 blow(float lx){ float g=textureLod(uNoise,iPos.xz*.023-uWind.xy*uAir*.05,0.).r; return uWind.xy*(iTrs.z*vH*vH*iTrs.y*.05*(sin(uAir*(1.1+iTrs.w*.7)+iTrs.w*40.+lx*.5)*(.25+.5*g)+g*1.3-.3)*(.4+uWind.z)); }`;
const BODY_V = VERT + /* glsl */`varying vec3 vLit,vGlow; varying vec2 vRim; varying float vFog,vSee,vNear,vPx; flat varying float vB; varying float vCut;
void main(){ vec2 l=card(); vCut=iTrs.z<.05?position.x*2.-1.:-9.; vec3 w=iPos.xyz+uRight*l.x+vec3(0.,l.y*mix(1.,uStretch,.8),0.); w.xz+=blow(l.x); vec4 v=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*v; float cl=cloudLit(iPos.xz);
  vLit=mix(uAmbBot*.8,uAmbTop,smoothstep(0.,.9,vH))+uSunCol*.74*cl*mix(.5,1.05,smoothstep(.05,.85,vH)); vGlow=fireLit(iPos.xyz+vec3(0.,2.,0.))*exp(-vH*iTrs.y*.12);
  vRim=vec2(sign(iTrs.x)*dot(uSunDir,uRight),-uSunDir.y*.8); vRim=vRim/max(length(vRim),.01)*vec2(.0085,.011); vB=iMis.x; vSee=iMis.y; float lim=5.+iTrs.y*1.1; vNear=smoothstep(lim*.72,lim,-(viewMatrix*vec4(iPos.xyz+vec3(0.,iTrs.y*.4,0.),1.)).z);
  vPx=uRes.y*projectionMatrix[1][1]*.5/max(-v.z,1.); vFog=max(fogAmt(iPos.xyz,l.y),.94*${HAZE('iPos.z', 'iPos.x')}); }`;
const BODY_F = /* glsl */`uniform highp sampler2DArray uMap; uniform sampler2D uMask; varying vec3 vUv,vLit,vGlow; varying vec2 vRim; varying float vFog,vH,vSee,vNear,vPx; flat varying float vB; varying float vCut;
void main(){ if(vNear<.02) discard; vec4 t=texture(uMap,vUv,-.5); if(t.a<.02) discard; float core=smoothstep(.3,.9,texture(uMap,vUv,3.5).a)*smoothstep(.06,.3,vH), see=mix(1.,vSee,core);
#ifdef PEEK
  // 뒤에 사람이 서 있으면 그 자리만 잎이 옅어진다. 그림자판의 발밑 그늘(G)이 이 점 바로 아래에 있으면 사람이 있는 것이다
  { float s=0.; vec2 b=gl_FragCoord.xy; float j=dither8(b); for(int i=0;i<9;i++){ float k=(float(i)+j)/9.; s=max(s,texture2D(uMask,(b-vec2(sin(k*19.)*.34,k*2.5-.1)*vPx)/uRes).g); } see*=mix(1.,.24,smoothstep(.12,.5,s)*smoothstep(.10,.34,vH)); }
#endif
  see*=vNear*(1.-.97*smoothstep(.70,.96,vFog)); if(see<.03) discard;
  float a=clamp((t.a-.42)/max(fwidth(t.a),.004)+.5,0.,1.); if(see<.99) a*=clamp(see+(dither8(gl_FragCoord.xy)-.5)*.2,0.,1.); float low=vH; if(vCut>-2.){ low=vH-.15*vCut*vCut-(textureLod(uNoise,vec2(vCut*.4+vB*9.,.3),0.).g-.5)*.07; a*=smoothstep(-.012,.02,low); } else a*=smoothstep(-.012,.03,vH+(dither8(gl_FragCoord.xy)-.5)*.02); if(a<.03) discard;
  vec3 c=t.rgb/max(t.a,.02)*vB; if(vCut>-2.) c*=mix(vec3(.46,.42,.40),vec3(1.),smoothstep(-.02,.30,low)); vec3 k=moonlit(duskPale(c,0.),vLit)+c*vGlow*1.1; float ra=texture(uMap,vec3(vUv.xy+vRim,vUv.z),1.).a; k+=uSunCol*clamp(t.a-ra,0.,1.)*(.05+c*.9)*.6*smoothstep(.1,.5,vH);
  gl_FragColor=vec4(mix(k,uFogCol,vFog),a); }`;
const SHADE_V = VERT + LAND_Y + /* glsl */`flat varying float vFill; void main(){ vec2 l=card(); int L=int(iPos.w+.5); vFill=iTrs.z<.05?mix(uUv[L].y,uUv[L].w,.26):9.; vec2 g=iPos.xz+uRight.xz*l.x+uShadow*max(l.y,0.)*mix(1.,.82,step(.05,iTrs.z))+blow(l.x); if(iTrs.z<.05) g.y-=.15*iTrs.y; gl_Position=projectionMatrix*viewMatrix*vec4(g.x,(iTrs.z<.05?max(landY(g),iPos.y):landY(g))+.02,g.y,1.); }`;
const SHADE_F = /* glsl */`uniform highp sampler2DArray uMap; varying vec3 vUv; flat varying float vFill; void main(){ float a=texture(uMap,vUv,1.4).a; if(vFill<2.&&vUv.y>vFill) a=max(a,texture(uMap,vec3(vUv.x,vFill,vUv.z),1.4).a); if(a<.1) discard; gl_FragColor=vec4(smoothstep(.15,.8,a),0.,0.,0.); }`;
// 밑동 둘레의 그늘. 땅 위에 곱해서 어둡게 한다(그림자판의 발밑 그늘은 사람 것이라 섞지 않는다)
const FOOT_V = LAND_Y + /* glsl */`attribute vec4 iB; varying vec2 vC; varying float vFog; void main(){ vC=position.xy*2.-1.; vec2 g=iB.xy+vC*iB.zw; vec3 w=vec3(g.x,landY(g)+.04,g.y); vFog=fogAmt(w,0.); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); gl_Position.z-=.0006*gl_Position.w; }`;
const FOOT_F = `varying vec2 vC; varying float vFog; void main(){ float d=1.-length(vC); if(d<=0.) discard; gl_FragColor=vec4(mix(vec3(1.),vec3(.50,.46,.50),smoothstep(0.,.8,d)*.85*(1.-vFog)),1.); }`;

// 세로로 네 토막 낸 네모: 그림자가 땅의 높낮이를 따라 꺾인다
export const strip = () => { const g = new THREE.InstancedBufferGeometry(), P = [], I = []; for (let j = 0; j <= 4; j++) P.push(0, j / 4, 0, 1, j / 4, 0); for (let j = 0; j < 4; j++) I.push(j * 2, j * 2 + 1, j * 2 + 3, j * 2, j * 2 + 3, j * 2 + 2); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); return g; };
const mats = {}; function materials(set) {
  return mats[set.S.name] ||= keep({
    back: paintMaterial({ uniforms: set.uni, vertex: BODY_V, fragment: BODY_F, side: THREE.DoubleSide, alphaToCoverage: true, defines: {} }), peek: paintMaterial({ uniforms: set.uni, vertex: BODY_V, fragment: BODY_F, side: THREE.DoubleSide, alphaToCoverage: true, defines: { PEEK: 1 } }),
    shade: paintMaterial({ uniforms: { ...set.uni, ...HIGH }, vertex: SHADE_V, fragment: SHADE_F, defines: {}, ...MASK }), foot: paintMaterial({ uniforms: { ...HIGH }, vertex: FOOT_V, fragment: FOOT_F, defines: {}, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, side: THREE.DoubleSide }),
  });
}
// 한 무리의 그림들. list: [{ i 층, p 그림, half, x, y, z, h 키(m), flip, b 밝기, r 난수 }]
export class Cards {
  constructor(list, set, { peek = false, foot = true } = {}) {
    this.list = list = list.slice().sort((a, b) => b.z - a.z); this.set = set; const n = this.n = list.length, M = materials(set), g = this.geo = strip(); g.instanceCount = n;
    const P = new Float32Array(n * 4), T = new Float32Array(n * 4), D = this.D = new Float32Array(n * 4), B = new Float32Array(n * 4), box = new THREE.Box3(), v = new THREE.Vector3();
    list.forEach((o, i) => { const s = o.p.sway, w = o.half * o.h; P.set([o.x, o.y, o.z, o.i], i * 4); T.set([o.flip ? -o.h : o.h, o.h, s, o.r], i * 4); D.set([o.b, 1, 0, 0], i * 4); B.set(o.p.tree ? [o.x + w * .12, o.z + .1, o.h * .11 + w * .22, o.h * .07 + w * .13] : [o.x, o.z + .06 * o.h, w * 1.12, Math.max(.4, w * .62)], i * 4); box.expandByPoint(v.set(o.x - w * 1.3, o.y - 1, o.z - 3)); box.expandByPoint(v.set(o.x + w * 1.3 + o.h, o.y + o.h * 1.3, o.z + o.h)); o.see = 1; });
    const A = (k, a, dyn) => { const t = new THREE.InstancedBufferAttribute(a, 4); if (dyn) t.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, t); return t; }; A('iPos', P); this.aT = A('iTrs', T, true); this.aD = A('iMis', D, true); g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); this.group = new THREE.Group(); const mk = (m, geo, o) => { const e = new THREE.Mesh(geo, m); e.renderOrder = o; e.matrixAutoUpdate = false; return e; };
    this.body = mk(peek ? M.peek : M.back, g, 2); this.shade = mk(M.shade, g, 0); this.group.add(this.body); if (foot) { const f = strip(); f.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); f.instanceCount = n; f.boundingSphere = g.boundingSphere; this.group.add(this.foot = mk(M.foot, f, 6)); }
    this.tall = list.map((o, i) => [o, i]).filter(([o]) => peek && o.h > 3.4);
  }
  // 앞장선 장수를 가리는 나무는 통째로 옅어진다. heroes: [{x, z}] 세계 좌표
  fade(heroes, camera, dt) {
    if (!this.tall.length) return; const e = camera.matrixWorld.elements, l = Math.hypot(e[0], e[2]) || 1, rx = e[0] / l, rz = e[2] / l, bx = rz, bz = -rx, tan = Math.tan(clamp(Math.asin(clamp(e[9], .1, .98)), .3, 1.2)), k = 1 - Math.exp(-dt * 6); let dirty = false;
    for (const [o, i] of this.tall) { let g = 1; const far = (o.h * .95) / tan + 1.6, w = Math.min(o.half * o.h, 3.6) + 1.1; for (const p of heroes) { const dx = p.x - o.x, dz = p.z - o.z, a = dx * bx + dz * bz, s = Math.abs(dx * rx + dz * rz); if (a > .2 && a < far && s < w) { g = .36; break; } } if (g === o.see) continue; o.see += (g - o.see) * k; if (Math.abs(g - o.see) < .004) o.see = g; this.D[i * 4 + 1] = o.see; dirty = true; } if (dirty) this.aD.needsUpdate = true;
  }
  // t 0~1: 땅에서 자라난다
  grow(t) { const k = 1 - Math.pow(1 - clamp(t), 3), T = this.aT.array; this.list.forEach((o, i) => { T[i * 4] = (o.flip ? -o.h : o.h) * (.55 + .45 * k); T[i * 4 + 1] = o.h * Math.max(.02, k); }); this.aT.needsUpdate = true; }
  dispose() { this.group.parent?.remove(this.group); this.shade.parent?.remove(this.shade); this.geo.dispose(); this.foot?.geometry.dispose(); }
}
// 그림을 고른다: sort 종류(나무 이름이나 'rock'), r 0~1
export const pick = (set, sort, r) => { const l = set.by[sort] || set.by.oak || Object.values(set.by)[0]; return l?.[Math.min(l.length - 1, Math.floor(r * l.length))]; };
export const rockNo = (set, no) => set.by.rock?.find(o => +o.p.sort === no) || set.by.rock?.[0];
