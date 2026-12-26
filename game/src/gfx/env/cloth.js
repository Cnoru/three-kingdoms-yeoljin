// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 깃발과 불: 바람에 물결치는 깃발, 화톳불의 불꽃과 연기, 땅에 비치는 불빛
import * as THREE from 'three';
import { paintMaterial } from '../paint.js';
import { MATS, M } from './mats.js';
import { WIND } from './cards.js';
import { LAND_Y, HIGH, MASK } from './ground.js';
import { once } from './util.js';

const inst = (attrs, n, base, idx) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(base), 3)); g.setIndex(idx); for (const k in attrs) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(attrs[k][0]), attrs[k][1])); g.instanceCount = n; return g; };
const quad = [[-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], [0, 1, 2, 0, 2, 3]];
// list: [[x, y(깃대 끝), z, 크기, 편]]. colors: 편마다 [r,g,b]. 반환: { mesh, shadow(그림자판에 넣는다) }
export function flagMesh(list, colors) {
  const nx = 14, ny = 5, P = [], I = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) P.push(i / nx, j / ny, 0); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; I.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
  const a = [], c = []; for (const [x, y, z, s, t] of list) { a.push(x, y, z, s); c.push(...colors[t], Math.abs(Math.sin(x * 12.9 + z * 7.3) * 43758.5) % 1); } const g = inst({ iA: [a, 4], iC: [c, 4] }, list.length, P, I);
  const V = /* glsl */`attribute vec4 iA,iC; varying vec3 vW,vN,vC; varying vec2 vQ; varying float vS; uniform vec3 uWind;
    vec3 P(vec2 q){ float t=uAir*(1.+.12*sin(iC.w*9.)), g=textureLod(uNoise,iA.xz*.012-uWind.xy*uAir*.05,0.).r; float a=q.x*(.55+g*.9), w=sin(q.x*7.2-t*6.2+iC.w*20.+q.y*1.2)*.20*a+sin(q.x*13.-t*9.3+iC.w*31.)*.055*a; return vec3(q.x*2.9*(1.-.10*a*abs(cos(q.x*7.2-t*6.2))),-q.y*1.9-q.x*q.x*(.62-g*.62)+w*.32,w*1.5+q.x*.30)*iA.w; }`;
  const cut = 'float tn=fract(vQ.y*5.+.02), sl=min(tn,1.-tn), end=.74+.26*fract(sin(floor(vQ.y*5.)*12.9+vS*40.)*43.7), sd=max((vQ.x-end)/.10,mix(-1.,(.10-sl)*9.,smoothstep(.64,.70,vQ.x)));';
  const m = once('깃발', () => paintMaterial({ side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { uMats: MATS, ...WIND }, vertex: V + 'void main(){ vec2 q=position.xy; vec3 p=P(q), dx=P(q+vec2(.03,0.))-p, dy=P(q+vec2(0.,.05))-p; vN=normalize(cross(dy,dx)); vQ=q; vC=iC.rgb; vS=iC.w; vec4 w=vec4(iA.xyz+p,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragment: /* glsl */`varying vec3 vW,vN,vC; varying vec2 vQ; varying float vS; uniform highp sampler2DArray uMats; void main(){ ${cut} float w=max(fwidth(sd),.001), a=clamp(.5-sd/w,0.,1.); if(a<.06) discard; vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N;
      vec3 mt=texture(uMats,vec3(vQ*vec2(1.25,.8),${M.cloth}.)).rgb, al=vC*mix(.55,1.45,mt.r); vec2 e=min(vQ,1.-vQ); float bd=min(e.x*2.9,e.y*1.9); al=mix(al,vec3(.76,.50,.14)*(.7+.6*mt.r),smoothstep(.17,.15,bd)*smoothstep(.09,.11,bd)*step(vQ.x,.66)); al*=1.-.35*smoothstep(.10,.0,vQ.x);
      float d=dot(N,uSunDir), cl=cloudLit(vW.xz); vec3 L=mix(uAmbBot,uAmbTop,.7)+uSunCol*(.30+.62*smoothstep(-.1,.9,d)+.34*smoothstep(.1,.9,-d))*cl; gl_FragColor=vec4(fogged(moonlit(al,L)+al*fireLit(vW),vW,0.,1.),a); }` }));
  const s = once('깃발 그림자', () => paintMaterial({ uniforms: { ...WIND, ...HIGH }, ...MASK, vertex: LAND_Y + V + 'void main(){ vec2 q=position.xy; vQ=q; vS=iC.w; vec3 p=iA.xyz+P(q); float b=landY(p.xz); vec2 g=p.xz+uShadow*max(0.,p.y-b); vW=p; vN=p; vC=p; gl_Position=projectionMatrix*viewMatrix*vec4(g.x,landY(g)+.02,g.y,1.); }', fragment: `varying vec2 vQ; varying float vS; void main(){ ${cut} if(sd>0.) discard; gl_FragColor=vec4(.85,0.,0.,0.); }` }));
  const mesh = new THREE.Mesh(g, m), shadow = new THREE.Mesh(g, s); mesh.frustumCulled = shadow.frustumCulled = false; mesh.renderOrder = 1; return { mesh, shadow };
}
export const FIRE = { uGlowK: { value: .5 } };
// fires: [[x, y, z, 크기, 연기 양]]
export function fireMeshes(fires) {
  const G = new THREE.Group(), f = [], s = []; let ns = 0; for (const [x, y, z, k, sm] of fires) { f.push(x, y, z, k); if (sm > 0) { const n = Math.round(9 * sm) + 2; for (let i = 0; i < n; i++) { s.push(x, y, z, i / n + (x * .37 % 1)); ns++; } } } const n = fires.length, add = (g, m, o) => { const e = new THREE.Mesh(g, m); e.frustumCulled = false; e.renderOrder = o; G.add(e); };
  // 땅에 비치는 빛
  add(inst({ iA: [f, 4] }, n, [-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], [0, 2, 1, 0, 3, 2]), once('불빛', () => paintMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { ...FIRE, ...HIGH }, vertex: LAND_Y + 'attribute vec4 iA; varying vec2 vC; varying float vS; void main(){ vC=position.xz; vS=iA.x; vec2 g=iA.xz+vC*vec2(8.2,7.2)*iA.w; gl_Position=projectionMatrix*viewMatrix*vec4(g.x,landY(g)+.06,g.y,1.); gl_Position.z-=.0006*gl_Position.w; }',
    fragment: 'uniform float uGlowK; varying vec2 vC; varying float vS; void main(){ float d=1.-dot(vC,vC); if(d<=0.) discard; float k=.84+.10*sin(uAir*9.+vS)+.08*sin(uAir*23.+vS*3.); float q=d*d; gl_FragColor=vec4(vec3(2.5,1.02,.26)*(q*q*.62+q*d*.38)*uGlowK*k,1.); }' })), 6);
  // 불꽃: 밑은 넓고 위로 갈수록 흔들리며 갈라진다. 가운데는 희고 가장자리는 붉다
  add(inst({ iA: [f, 4] }, n, ...quad), once('불꽃', () => paintMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...WIND }, vertex: 'attribute vec4 iA; uniform vec3 uRight,uWind; uniform float uStretch; varying vec2 vC; varying float vS; void main(){ vC=vec2(position.x*2.,position.y); vS=iA.x*1.7+iA.z; vec3 w=iA.xyz+uRight*position.x*1.9*iA.w+vec3(0.,(position.y*2.3-.1)*iA.w*uStretch,0.); w.xz+=uWind.xy*position.y*position.y*.6*iA.w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragment: /* glsl */`varying vec2 vC; varying float vS; void main(){ float y=vC.y, n=texture(uNoise,vec2(vC.x*.12+vS,y*.13-uAir*.50)).g, m=texture(uNoise,vec2(vC.x*.27-vS,y*.24-uAir*.86)).r, x=vC.x+(n-.5)*1.1*smoothstep(0.,.8,y)+(m-.5)*.4*y;
      float w=.56*sqrt(max(0.,1.-y))*smoothstep(-.02,.16,y)*(.84+.3*m), k=smoothstep(w,w*.22,abs(x))*smoothstep(1.,.70,y+(n-.5)*.5), core=smoothstep(w*.72,0.,abs(x))*smoothstep(.72,.05,y); if(k<.01) discard;
      vec3 c=mix(vec3(1.5,.22,.03),vec3(2.5,1.0,.15),smoothstep(.15,.6,k)); c=mix(c,vec3(3.4,2.3,1.),smoothstep(.35,.9,core)); gl_FragColor=vec4(c*k,k*.92); }` })), 12);
  if (ns) add(inst({ iA: [s, 4] }, ns, ...quad), once('연기', () => paintMaterial({ transparent: true, depthWrite: false, uniforms: { ...WIND }, vertex: 'attribute vec4 iA; uniform vec3 uWind; varying vec2 vQ; varying float vA,vS; varying vec3 vW; void main(){ vQ=position.xy-vec2(0.,.5); float a=fract(uAir*.10+iA.w); vA=a; vS=iA.w*17.; vec3 p=iA.xyz+vec3(0.,1.1,0.); p.y+=a*8.; p.x+=(a*a*4.8+sin(a*7.+vS)*.35*a)*uWind.x; p.z+=a*a*1.6*uWind.y; float s=.6+a*2.9,r=vS+a*1.4; vW=p; vec4 v=viewMatrix*vec4(p,1.); v.xy+=vec2(vQ.x*cos(r)-vQ.y*sin(r),vQ.x*sin(r)+vQ.y*cos(r))*s*1.35; gl_Position=projectionMatrix*v; }',
    fragment: /* glsl */`varying vec2 vQ; varying float vA,vS; varying vec3 vW; void main(){ float r=length(vQ)*2.; vec4 n=texture(uNoise,vQ*.20+vS), m=texture(uNoise,vQ*.5+vS*2.3); float d=1.-r+(n.r-.5)*.95+(m.g-.5)*.3, a=smoothstep(.05,.5,d)*smoothstep(0.,.10,vA)*pow(1.-vA,1.35)*.42; if(a<.01) discard; vec3 c=mix(vec3(.30,.27,.26),vec3(.62,.59,.56),smoothstep(.05,.8,d+vQ.y*.9))*(uAmbTop*1.2+uSunCol*.55); c+=vec3(1.,.36,.10)*.55*smoothstep(.28,0.,vA); gl_FragColor=vec4(fogged(c,vW,0.,.8),a); }` })), 13);
  return G;
}
