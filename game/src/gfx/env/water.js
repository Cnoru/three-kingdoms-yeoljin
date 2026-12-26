// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 강물. 짙은 남색 위에 물살을 따라 길게 그은 흰 붓질과 두 겹의 밝은 물가 선. 땅 위에 얇은 그물로 덮어 얕은 곳은 바닥이 비친다.
// 붓질은 강을 따라 편 좌표(가운데서 옆으로, 앞뒤로)에서 앞뒤로 길게 늘인 잡음이라 굽이치는 곳에서도 물살을 따라 휜다. 사람과 바위 둘레의 물결은 그림자판의 발밑 그늘(G)로 그린다.
import * as THREE from 'three';
import { paintMaterial } from '../paint.js';
import { Z0, Z1, HAZE } from './land.js';
import { MASK } from './ground.js';
import { lin, once } from './util.js';

const VERT = `attribute vec4 aS; uniform vec3 uRight; varying vec3 vW; varying vec4 vS,vU,vPX,vPZ; varying vec3 vD; void main(){ vW=position; vS=aS; vPX=projectionMatrix*viewMatrix*vec4(uRight,0.); vPZ=projectionMatrix*viewMatrix*vec4(-uRight.z,0.,uRight.x,0.); vU=projectionMatrix*viewMatrix*vec4(position.x,position.y-aS.x,position.z,1.); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); vD=vec3(projectionMatrix[2][2],projectionMatrix[3][2],gl_Position.w); }`;
// 물낯은 잔잔히 일렁인다. 깊이를 보는 쪽으로 조금(m) 당겨 적으면, 물에 선 몸과 바위가 일자로 잘리지 않고 물결 모양으로 잠긴다
const LAP = /* glsl */`varying vec3 vD; float lap(vec2 p){ float a=textureLod(uNoise,p*vec2(.150,.095)+uAir*vec2(.016,.009),0.).r, b=textureLod(uNoise,p*vec2(.37,.23)-uAir*vec2(.027,.016),0.).g; return .46*smoothstep(.34,.70,a*.62+b*.38); }
float pulled(float m){ return clamp(.5+.5*(vD.y/max(vD.z-m,1.)-vD.x),0.,1.); }
`;
// vS: x 물 깊이, y 물가까지의 거리, z 가운데서 옆으로. uKind: 물살 빠르기, 여울인가, 해자인가, 얼음
const HEAD = LAP + /* glsl */`uniform vec3 uDeep,uShal,uLine; uniform vec4 uKind,uDeck; varying vec3 vW; varying vec4 vS,vU,vPX,vPZ;
#define AT(r,f) texture2D(uMask,(vU+vPX*(r)+vPZ*(f)).xy/(vU+vPX*(r)+vPZ*(f)).w*.5+.5).g      // 바닥 자리에서 오른쪽으로 r, 보는 쪽으로 f만큼 옮긴 곳의 발밑 그늘
`;
const FRAG = HEAD + /* glsl */`
#define NZ(p,f) texture(uNoise,p,f)      // 멀수록 저절로 뭉개져 가는 붓털이 모래알처럼 부서지지 않는다. f가 작을수록 또렷하다
float band(float x,float a,float b,float w){ return smoothstep(a-w,a+w*.3,x)-smoothstep(b-w*.3,b+w,x); }
void main(){
  // 발밑 그늘과 고른 부대의 테는 물 밑 바닥에 찍혀 있다. 물에 선 사람 둘레에 오도록 바로 밑 바닥 자리에서 읽는다(다리 위에 찍힌 것은 뺀다)
  vec4 mk=maskAt(); float fg=0.; { vec3 b=vec3(vW.x,vW.y-vS.x,vW.z)-cameraPosition; vec2 h=cameraPosition.xz+b.xz*(uDeck.w-cameraPosition.y)/min(b.y,-.001); if(uDeck.y>0.&&abs(h.x-uDeck.x)<uDeck.y&&abs(h.y)<uDeck.z) mk.gba=vec3(0.); else { mk.gba=texture2D(uMask,vU.xy/vU.w*.5+.5).gba; fg=1.-exp(-1.15*(mk.g+.85*(AT(-.44,-.10)+AT(.44,-.10))+.70*AT(0.,-.46)+.45*AT(0.,-.95))); } }      // fg: 몸 가까이에서 1, 바깥으로 갈수록 0. 물살이 흘러가는 쪽으로 꼬리가 길다
  float lp=log2(sqrt(length(dFdx(vW.xz))*length(dFdy(vW.xz)))*256.)-1.3; vec2 q=vec2(vS.z,vW.z); float t=uAir*uKind.x, ford=uKind.y, moat=uKind.z;
  vec4 nA=texture(uNoise,q*vec2(.036,.028)), nB=texture(uNoise,q*vec2(.12,.16)+.3), nC=texture(uNoise,vW.xz*.0112+.31);
  float t1=texture(uNoise,q*vec2(.105,.030)+vec2(0.,-t*.003)).g, t2=texture(uNoise,q*vec2(.30,.075)+.57).g, fw=max(fwidth(vS.y),.004);
  // 물가 선은 천천히 들락날락한다
  float sd=vS.y-(.60+(nA.r-.5)*1.0+(nB.g-.5)*.5+sin(uAir*.8+vW.z*.4+nA.g*9.)*.05)*(1.-moat), wtr=smoothstep(0.,fw*1.5+.03,sd); if(wtr<.01) discard;
  // 깊이는 물감 세 켜. 켜의 가장자리는 물살을 따라 길게 그은 붓 자국처럼 찢긴다
  float dd=sd+(nC.r-.5)*2.4+(t1-.5)*2.6+(t2-.5)*1.3, dep=(.40*smoothstep(1.2,1.9,dd)+.60*smoothstep(2.9,4.3,dd))*mix(1.,.94,ford); dep=mix(dep,.60+.40*smoothstep(.6,2.6,dd),moat);
  // 물살의 붓결: 물이 흐르는 쪽으로 떠내려간다
  float s1=textureLod(uNoise,vec2(q.x*.075+nA.r*.03,q.y*.0115-t*.0085),0.).g-.5, s2=textureLod(uNoise,vec2(q.x*.19+nA.g*.04,q.y*.021-t*.0145+.4),0.).g-.5, s3=NZ(vec2(q.x*.47+.2,q.y*.055-t*.032),-.9).r-.5;
  vec3 body=mix(uShal,uDeep,clamp(dep+s1*.22*(1.-.7*moat),0.,1.))*(1.+(.40*s1+.34*s2+.20*s3)*(1.-.30*moat-.32*ford));
  float cl=cloudLit(vW.xz), sh=texture2D(uMask,(gl_FragCoord.xy+vec2((t2-.5)*uRes.y*.016,0.))/uRes).r*uShadowAmt; if(moat>.5) sh=max(sh,smoothstep(.2,-.2,vS.z*uShadow.x<0.?vS.y+(t2-.5)*.4-1.15*abs(uShadow.x)+1.06:9.)*uShadowAmt);
  // 물빛은 저녁 햇살에 누렇게 뜨지 않게 빛의 색을 덜 받는다
  vec3 L=mix(uAmbBot,uAmbTop,.9)*maskAmb(mk)+uSunCol*max(uSunDir.y,.5)*cl*(1.-sh); L=mix(L,vec3(dot(L,vec3(.3,.5,.2))),.60)*(1.-.30*clamp((uSunCol.r-uSunCol.b-.5)*2.2,0.,1.));
  // 얕은 바닥에 어른거리는 빛의 그물
  float net=textureLod(uNoise,vW.xz*.17+vec2(s1,s2)*.10+uAir*.008,1.).b*textureLod(uNoise,vW.xz*.22-vec2(s2,s1)*.09-uAir*.007,1.).b; body+=uShal*smoothstep(.40,.80,net)*.30*(1.-smoothstep(.2,.6,dep))*cl*(1.-sh);
  vec3 V=normalize(cameraPosition-vW), c=moonlit(body,L)+body*fireLit(vW); float fr=.05+.55*pow(1.-max(V.y,0.),3.); c=mix(c,mix(uFogCol,uAmbTop*1.5,.55),clamp(fr*(1.+(s2*1.6+s1)*(1.-.75*moat)),0.,.7)*(1.-sh*.5));
  // 하늘이 비친 넓은 붓 자국: 물살을 따라 길고, 깊은 곳에만 어린다
  float rf=smoothstep(.38,.76,texture(uNoise,q*vec2(.024,.0090)+vec2(.2,-t*.0011)).g*.60+nC.b*.40+s2*.22+s3*.10); c=mix(c,mix(uAmbTop*1.7,uFogCol,.64)+uSunCol*.035,rf*dep*(.07+.26*fr)*(1.-.35*moat)*(1.-sh*.7)*(1.-.5*ford));
  // 물살 위의 흰 붓질: 길게 그은 획이 군데군데 끊긴다
  float w1=textureLod(uNoise,vec2(q.x*mix(.128,.215,ford)+nA.r*.05+.13,q.y*.0125-t*.0100),0.).g, w2=NZ(vec2(q.x*.78,q.y*.115-t*.066),-.9).r, w3=NZ(vec2(q.x*1.9+.3,q.y*.34-t*.15),-.9).g, lim=mix(mix(.770,.775,ford),.85,moat);
  // 넓은 획 하나가 가는 붓털 자국 여러 가닥으로 갈라지고, 끝으로 갈수록 성글어진다
  float line=smoothstep(lim-.06,lim+.10,w1+(w2-.5)*.16)*smoothstep(.52,.68,w2*.45+w3*.55+(w1-lim)*.7)*smoothstep(.5,1.8,sd);
  float l1=band(sd,.06,.06+max(.075,fw*1.7),fw), l2=band(sd+(nB.r-.5)*.30-.05*sin(uAir*.6+vW.z*.6),.40,.40+max(.055,fw*1.4),fw)*smoothstep(.30,.48,nB.b*.5+nA.b*.5);
  // 여울은 얕아서 잔물결이 인다: 물살을 가로지르는 짧은 활 모양 선
  if(ford>.5){ float r1=textureLod(uNoise,vec2(q.x*.16+t2*.04,q.y*.44-t*.045+sin(q.x*.9+nA.g*6.)*.05),0.).b, r2=nB.g*.5+nC.g*.5; line=max(line,smoothstep(.74,.84,r1)*smoothstep(.48,.64,r2)*smoothstep(.9,2.2,sd)*.50); }
  // 해자는 고여 있어 바람이 지나간 자리에만 잔주름이 진다
  if(moat>.5){ float r1=NZ(vec2(q.x*.085+t2*.05,q.y*.42-t*.02+sin(q.x*.6+nA.g*7.)*.05),-.7).b, r2=nB.g*.45+nC.g*.55; line=max(line*.7,smoothstep(.66,.84,r1)*smoothstep(.47,.62,r2)*.46); }
  // 물에 선 사람과 말, 기둥과 바위 둘레: 몸 가까이의 밝은 획, 바깥으로 번져 나가며 사라지는 가는 물결 하나
  float n0=texture(uNoise,vW.xz*vec2(.15,.24)+uAir*vec2(.008,.005)).r, n1=NZ(vW.xz*vec2(.40,.60)-uAir*vec2(.03,.01),-.3).g, e=fg+((n0-.5)*.30+(n1-.5)*.18)*smoothstep(0.,.12,fg), wv=fract(uAir*.40+nC.r*2.7+n0*.25), wr=mix(.40,.06,wv);
  float ring=min(1.,band(e,.40,.55,.05)*smoothstep(.36,.50,n1*.6+n0*.4)+band(e,wr,wr+.08,.035)*smoothstep(1.,.35,wv)*smoothstep(.36,.50,n0)*.7)*smoothstep(.02,.10,fg); c=mix(c,c*1.22+uLine*L*.05,smoothstep(.1,.7,fg)*.7);
  float white=clamp(max(line*mix(mix(.72,.56,ford),.46,moat),max(l1*.88,l2*.62)*(1.-.7*moat))+ring*.72,0.,1.); vec3 lineC=uLine*L*(1.-.15*sh); c=mix(c,lineC,white);
  float sk=textureLod(uNoise,vW.xz*vec2(.20,.30)+uAir*vec2(.012,.009),0.).a*textureLod(uNoise,vW.xz*vec2(.18,.27)-uAir*vec2(.011,-.013),0.).a; c+=uSunCol*smoothstep(.71,.84,sk)*smoothstep(-.1,.15,s1+s2)*1.1*cl*(1.-sh)*(1.-uKind.w*.6)*smoothstep(2.6,1.1,lp);      // 반짝임은 가까이 볼 때만
  float al=mix(mix(mix(.58,.44,ford),mix(.97,.92,ford),smoothstep(0.,mix(.55,.9,ford),dep)),1.,white);
  al*=1.-.46*smoothstep(.42,.95,fg)*(1.-white*.8);      // 몸 둘레의 물은 비친다: 물에 잠긴 다리가 물빛에 싸여 깊어질수록 사라진다
  if(uKind.w>.5){ float ice=smoothstep(.5,-.3,sd-1.4-(nC.r-.5)*3.2-(nB.r-.5)*1.3), ck=smoothstep(.62,.70,nB.b)*.4; c=mix(c,vec3(.62,.72,.81)*L*(1.-ck*.4)*(.9+.2*nA.g),ice*.86); al=max(al,ice*.95); }
  c=maskMarks(c,mk); c=mix(c,uFogCol,max(fogAmt(vW,0.),.97*${HAZE('vW.z', 'vW.x')})); gl_FragColor=vec4(c,al*wtr); gl_FragDepth=pulled(lap(vW.xz)*(1.-.6*uKind.w*smoothstep(1.5,.3,sd))); }`;
// 물낯을 따라 몸에 두르는 흰 물결: 물보다 조금 더 당겨 먼저 그리고 물이 그 위를 덮으면, 물낯 바로 위의 가는 띠만 남는다
const LIP = HEAD + /* glsl */`void main(){
  vec3 b=vec3(vW.x,vW.y-vS.x,vW.z)-cameraPosition; vec2 h=cameraPosition.xz+b.xz*(uDeck.w-cameraPosition.y)/min(b.y,-.001); if(uDeck.y>0.&&abs(h.x-uDeck.x)<uDeck.y&&abs(h.y)<uDeck.z) discard;
  float g=texture2D(uMask,vU.xy/vU.w*.5+.5).g+.8*AT(0.,.45)+.6*AT(0.,-.45), on=smoothstep(.10,.42,g)*smoothstep(-.1,.25,vS.y); if(on<.03) discard;
  float px=fwidth(vW.x), n=textureLod(uNoise,vW.xz*vec2(.33,.21)+uAir*vec2(.03,-.012),0.).r*.6+textureLod(uNoise,vW.xz*vec2(.83,.5)-uAir*vec2(.05,.02),0.).g*.4;
  vec3 L=mix(uAmbBot,uAmbTop,.9)+uSunCol*max(uSunDir.y,.5)*cloudLit(vW.xz)*(1.-.6*texture2D(uMask,gl_FragCoord.xy/uRes).r*uShadowAmt); vec3 c=mix(uShal,uLine,.72)*L*(.86+.2*n);
  gl_FragColor=vec4(fogged(c,vW,0.,1.),on*mix(.40,.95,smoothstep(.36,.58,n))); gl_FragDepth=pulled(lap(vW.xz)+max(.13,px*2.4)*(.55+.9*n)); }`;

// deck: 다리 상판(castle.js의 deckSpan)
export function riverMesh(land, r, S, deck = [0, 0, 0, 0]) {
  const zs = [], moat = r.k === 'moat', nx = moat ? 10 : 36, P = [], A = [], I = []; for (let z = Z0; z < Z1; z += moat ? 3 : z < -60 ? 2.5 : 1.25) zs.push(z); zs.push(Z1);
  // 땅이 물 위로 올라오는 곳이 진짜 물가다. 가운데에서 바깥으로 더듬어 찾는다
  const edge = (cx, z, y, hw, s) => { if (moat) return hw + .04 - r.edge * (.05 - r.water) / (r.bed + .01); let d = hw * .45; while (d < hw + 5 && land.landAt(cx + s * d, z) < y - .01) d += .12; return d; };
  for (const z of zs) { const cx = land.riverX(r, z), hw = land.riverHalf(r, z), y = land.waterY(r, z), eL = edge(cx, z, y, hw, -1), eR = edge(cx, z, y, hw, 1); for (let i = 0; i <= nx; i++) { const u = i / nx * 2 - 1, k = Math.sign(u) * (1 - Math.pow(1 - Math.abs(u), 1.5)), e = u < 0 ? eL : eR, x = cx + k * (e + .1); P.push(x, y, z); A.push(Math.max(0, y - land.landAt(x, z)), e - Math.abs(x - cx), x - cx, 0); } }
  for (let j = 0; j + 1 < zs.length; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(A), 4)); g.setIndex(I); g.computeBoundingSphere(); const v = c => new THREE.Vector3(...lin(c));
  const m = once('물' + S.name + r.k, () => paintMaterial({ marks: true, transparent: true, depthWrite: false, uniforms: { uDeep: { value: v(S.water[r.k === 'ford' ? 3 : 0]) }, uShal: { value: v(S.water[1]) }, uLine: { value: v(S.water[2]) }, uDeck: { value: new THREE.Vector4() }, uKind: { value: new THREE.Vector4(moat ? .3 : r.k === 'ford' ? 1.2 : .7, r.k === 'ford' ? 1 : 0, moat ? 1 : 0, S.snow ? 1 : 0) } }, vertex: VERT, fragment: FRAG })), o = new THREE.Mesh(g, m); m.uniforms.uDeck.value.set(...(r.k === 'ford' ? [0, 0, 0, 0] : deck)); o.renderOrder = 7; o.matrixAutoUpdate = false; o.name = '물';
  const l = new THREE.Mesh(g, once('물낯' + S.name + r.k, () => paintMaterial({ marks: true, transparent: true, depthWrite: false, uniforms: m.uniforms, vertex: VERT, fragment: LIP }))); l.renderOrder = 6.9; l.matrixAutoUpdate = false; l.name = '물낯'; const G = new THREE.Group(); G.add(l, o); return G;
}
// 물에 잠긴 바위와 기둥: 그림자판에 둥근 발자국을 찍으면 물 재질이 그 둘레에 고리를 그린다. list [{x, z, s 반지름}]
export function wetDiscs(land, r, list) {
  const L = list.filter(k => Math.abs(k.x - land.riverX(r, k.z)) < land.riverHalf(r, k.z) + .3); if (!L.length) return null; const n = L.length, a = new Float32Array(n * 4); L.forEach((k, i) => a.set([k.x, Math.min(land.waterY(r, k.z), land.landAt(k.x, k.z)) + .02, k.z, k.s * 1.5 + .35], i * 4));
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3)); g.setIndex([0, 2, 1, 0, 3, 2]); g.setAttribute('iP', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(r.x, 0, -30), 130);
  const o = new THREE.Mesh(g, once('물고리', () => paintMaterial({ vertex: 'attribute vec4 iP; varying vec2 vC; void main(){ vC=position.xz; gl_Position=projectionMatrix*viewMatrix*vec4(iP.xyz+vec3(position.x,0.,position.z*.8)*iP.w,1.); }', fragment: 'varying vec2 vC; void main(){ float d=1.-length(vC); if(d<=0.) discard; gl_FragColor=vec4(0.,smoothstep(0.,.75,d),0.,0.); }', ...MASK }))); o.matrixAutoUpdate = false; return o;
}
