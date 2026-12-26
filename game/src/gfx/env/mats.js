// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 딱딱한 것(성, 다리, 집, 천막, 수레, 문짝 조각)이 함께 쓰는 재질. 겉면은 assets/tex/solids.webp(열여섯 칸을 세로로 쌓은 띠, tools/art/solids.mjs)의 붓결이고 바탕색은 꼭짓점 색이다.
// 꼭짓점 속성 aFace: [면의 가로 m, 면의 세로 m, 겉면 번호, 모서리가 닳아 밝은 정도]. 가로가 0이면 모서리가 없다. uv는 면 위의 자리(m)다.
import * as THREE from 'three';
import { paintMaterial } from '../paint.js';
import { LAND_Y, HIGH, MASK } from './ground.js';
import { HAZE, GEO } from './land.js';
import { keep, once } from './util.js';
import { ASSETS } from '../../root.js';

export const LAYERS = ['plain', 'bark', 'rock', 'grain', 'plank', 'tile', 'brick', 'earth', 'slab', 'cloth', 'thatch', 'bamboo', 'lattice', 'fret', 'wicker', 'plaster'];
export const M = Object.fromEntries(LAYERS.map((k, i) => [k, i]));
// 한 칸이 몇 m를 덮는가
export const SPAN = { plain: 2.6, bark: 1.3, rock: 2.6, grain: 1.5, plank: 2.8, tile: 3.0, brick: 4.6, earth: 3.6, slab: 4.4, cloth: 2.2, thatch: 2.0, bamboo: 1.5, lattice: 1.5, fret: 1.0, wicker: 1.1, plaster: 3.4 };
export const MATS = { value: null };
let wait; export const loadSolids = () => wait ||= fetch(ASSETS + 'tex/solids.webp').then(r => r.ok ? r.blob() : Promise.reject(new Error('solids'))).then(b => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then(b => {
  const S = b.width, n = b.height / S | 0, c = new OffscreenCanvas(S, b.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); b.close(); return strip(new Uint8Array(g.getImageData(0, 0, S, S * n).data.buffer), S, n);
}).catch(() => { console.warn('그림을 못 읽었어요: solids.webp'); return strip(new Uint8Array(LAYERS.length * 4).map((_, i) => [128, 0, 128, 255][i % 4]), 1, LAYERS.length); });
const strip = (d, S, n) => { const t = new THREE.DataArrayTexture(d, S, S, n); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; MATS.value = t; return t; };

export const NEAR = { uNear: { value: new THREE.Vector2(6, 12) } };            // 카메라에 이보다 가까운 것은 걷는다(m): 다 사라지는 거리, 다 보이는 거리
const SPOT = '\n#ifdef USE_INSTANCING\n mat4 m=modelMatrix*instanceMatrix;\n#else\n mat4 m=modelMatrix;\n#endif\n vec4 w=m*vec4(position,1.);';
const VERT = LAND_Y + /* glsl */`attribute vec3 color; attribute vec4 aFace; varying vec3 vW,vN,vC; varying vec4 vFace; varying vec2 vUv; varying float vFog,vUp;
void main(){ ${SPOT} vW=w.xyz; vN=mat3(m)*normal; vC=color; vFace=aFace; vUv=uv; vUp=w.y-landY(w.xz); vFog=max(fogAmt(w.xyz,0.),.97*${HAZE('w.z', 'w.x')}); gl_Position=projectionMatrix*viewMatrix*w; }`;
const FRAG = /* glsl */`uniform highp sampler2DArray uMats; uniform float uScale[${LAYERS.length}]; uniform vec2 uNear; varying vec3 vW,vN,vC; varying vec4 vFace; varying vec2 vUv; varying float vFog,vUp;
void main(){
  float keep=(1.-.97*smoothstep(.74,.97,vFog))*smoothstep(uNear.x,uNear.y,distance(vW,cameraPosition)); if(keep<.03) discard;
  int ly=int(vFace.z+.5); vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; float up=smoothstep(.62,.80,N.y);
  vec3 mt=texture(uMats,vec3(vUv*uScale[ly],float(ly))).rgb; vec2 fw=fwidth(vUv); float px=max(fw.x,fw.y)+1e-5;
  vec3 gx=dFdx(vW), gy=dFdy(vW), gn=cross(gx,gy); bool flo=abs(gn.y)>.985*length(gn)&&ly!=5&&ly!=10;      // 판판한 바닥(돌길, 성벽 위): 벽처럼 비스듬한 좌표로 얼룩을 뜨면 빗금이 생기므로 땅 좌표로 뜬다
  vec4 n1=texture(uNoise,flo?vW.xz*vec2(.045,.052)+.4:vec2(vW.x+vW.z,vW.y*1.4+vW.z*.2)*.045), n2=texture(uNoise,flo?vW.zx*vec2(.23,.17)+.7:vec2(vW.x-vW.z,vW.y*1.1+vW.x*.3)*.21);
  // 다진 흙벽: 군데군데 흙이 떨어져 속의 벽돌이 드러난다
  vec3 base=vC; if(ly==7){ float ex=n1.r*.62+n2.g*.30+mt.r*.16, on=smoothstep(.70,.725,ex), rim=smoothstep(.655,.70,ex)*(1.-on); vec3 bk=texture(uMats,vec3(vUv*uScale[6],6.)).rgb; mt=mix(mix(mt,vec3(.5,mt.g,.5),.35),bk,on); base=mix(vC,vC*vec3(.62,.63,.68),on)*(1.-.34*rim); }
  vec3 c=base*mix(.46,1.54,mt.r)*(1.-mt.g*.62)*(1.+(mt.b-.5)*vec3(.60,.06,-.60))*(.82+.36*n1.r);
  // 바닥에 가까운 벽은 흙때가 묻어 어둡다
  c=mix(c,c*vec3(.60,.52,.43),smoothstep(2.2,0.,vUp)*.62*n2.g*(1.-up));
  float edge=0.; if(vFace.x>0.){ vec2 q=min(vUv,vFace.xy-vUv); float d=min(q.x,q.y), wd=max(px*.9,.018)*(.4+1.3*n2.r); edge=(1.-smoothstep(wd,wd*2.3,d))*vFace.w; }
  float sn=0.;
#ifdef SNOW
  // 눈: 위를 보는 면에 쌓이되 기왓골과 판자 틈은 비치고, 처마 쪽은 바람에 벗겨져 있다. 다리 상판은 사람이 밟아 난간 곁에만 남는다
  vec2 sq=vec2(vUv.x*.22+vUv.y*.05,vUv.y*.085); float pt=texture(uNoise,sq+vW.xz*.004).r*.6+n2.g*.4, gap=mt.g*.85+max(0.,.5-mt.r)*.9; if(vFace.z>5.5||vFace.z<4.5) pt=mix(pt,texture(uNoise,vW.xz*.0135+.2).g*.62+texture(uNoise,vW.xz*.052).r*.38+.02,up); sn=smoothstep(.34,.72,N.y+(n2.g-.5)*.55)*step(vC.r,8.)*smoothstep(.30,.46,pt-gap*.36+(LOW>50.?.06:.15)); if(ly==8) sn*=.15+.85*up;
  if(flo&&LOW<50.){ float f=texture(uNoise,vW.xz*.0135+.2).g*.55+texture(uNoise,vW.xz*.052).r*.33+(texture(uNoise,vW.xz*vec2(.13,.29)+.6).g-.5)*.34+(texture(uNoise,vW.zx*vec2(.61,.43)).r-.5)*.17-gap*.09; sn=smoothstep(.392,.428,f)*step(vC.r,8.); c*=1.-.30*smoothstep(.33,.40,f)*(1.-sn); }      // 돌길의 눈은 가장자리가 또렷하게 녹고, 그 둘레의 돌은 젖어 있다
  if(LOW>50.) sn*=smoothstep(${(GEO.bridge - 3).toFixed(1)},${(GEO.bridge + .4).toFixed(1)},abs(vW.z)+(n2.r-.5)*4.4+(n1.g-.5)*2.)*(1.-mt.g*.8); c=mix(c,vec3(.575,.64,.735)*(.80+.24*n2.g+.16*(mt.r-.5))*(1.-.34*gap),sn*.96);
#endif
  // 해가 뒤에 있어도 보는 쪽 면이 죽지 않게 앞에서 드는 부드러운 빛을 조금 섞는다
  float nl=dot(N,uSunDir), pl=dot(N,normalize(vec3(uSunDir.x,.50,.66))), l=max(smoothstep(-.05,.85,nl),.60*smoothstep(-.05,.95,pl)); l=mix(l,floor(l*4.+.5)/4.,.35);
  float ao=mix(mix(.66,1.,smoothstep(0.,2.4,vUp)),1.,up); vec4 mk=maskAt(); float flat_=up*step(vUp,LOW); mk.rba*=flat_; mk.g*=up;
  vec3 L=(mix(uAmbBot,uAmbTop,N.y*.5+.5)*.94*maskAmb(mk)+uSunCol*l*cloudLit(vW.xz)*maskSun(mk))*ao;
  c+=c*edge*(.20+.75*l)*(1.-sn); vec3 k=moonlit(duskPale(c,ly>4&&ly<9?.55:0.),L)+c*fireLit(vW); if(flat_>0.) k=maskMarks(k,mk);
  float al=keep<.99?clamp(keep+(dither8(gl_FragCoord.xy)-.5)*.22,0.,1.):1.; if(al<.04) discard; gl_FragColor=vec4(mix(k,uFogCol,vFog),al); }`;
// 그림자: 꼭짓점을 해 반대쪽 땅에 눕힌다. uFloor는 물 위에 걸친 것의 물 높이
const CAST = LAND_Y + /* glsl */`uniform float uFloor; varying vec3 vG; varying float vCh; void main(){ ${SPOT} float b=max(landY(w.xz),uFloor); vCh=w.y-b; vec2 g=w.xz+uShadow*max(0.,w.y-b); b=max(landY(g),uFloor); g=w.xz+uShadow*max(0.,w.y-b); vG=vec3(g.x,max(landY(g),uFloor)+.02,g.y); gl_Position=projectionMatrix*viewMatrix*vec4(vG,1.); }`;
// uDeck: 다리 상판(가운데 x, 반 길이, 반 폭, 높이). 보는 쪽에서 상판 뒤로 숨는 그림자는 그리지 않는다(그리면 상판에 묻는다)
const CAST_F = `uniform vec4 uDeck; varying vec3 vG; varying float vCh; void main(){ if(vCh<.12) discard; if(uDeck.y>0.){ vec3 d=vG-cameraPosition; vec2 h=cameraPosition.xz+d.xz*(uDeck.w-cameraPosition.y)/min(d.y,-.001); if(abs(h.x-uDeck.x)<uDeck.y&&abs(h.y)<uDeck.z) discard; } gl_FragColor=vec4(1.,0.,0.,0.); }`;

const scale = new Float32Array(LAYERS.map(k => 1 / SPAN[k])), sets = {};
// kind: 'hard' 보통, 'deck' 사람이 올라서는 것(다리): 높아도 그림자와 금빛 테를 받는다
export const solid = (S, kind = 'hard') => sets[S.snow + kind] ||= keep([paintMaterial({ marks: true, side: THREE.DoubleSide, alphaToCoverage: true, defines: { LOW: kind === 'deck' ? '99.' : '1.4', ...(S.snow ? { SNOW: 1 } : {}) }, uniforms: { uMats: MATS, uScale: { value: scale }, ...HIGH, ...NEAR }, vertex: VERT, fragment: FRAG })])[0];
const casts = {}; export const castMat = (floor = -99, deck = [0, 0, 0, 0]) => casts[[floor, ...deck]] ||= keep([paintMaterial({ uniforms: { ...HIGH, uFloor: { value: floor }, uDeck: { value: new THREE.Vector4(...deck) } }, vertex: CAST, fragment: CAST_F, ...MASK })])[0];
// 물건의 그림자 메시. 그림자판(bf.low)에 넣는다. 원래 물건이 숨으면 함께 숨는다
export function castOf(o) {
  const m = castMat(o.userData.floor, o.userData.span), s = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, m, o.count) : new THREE.Mesh(o.geometry, m); if (o.isInstancedMesh) s.instanceMatrix = o.instanceMatrix; s.matrixAutoUpdate = false; s.matrix = o.matrix; s.frustumCulled = o.frustumCulled;
  if (o.frustumCulled) { o.geometry.boundingSphere || o.geometry.computeBoundingSphere(); s.boundingSphere = o.geometry.boundingSphere.clone(); s.boundingSphere.radius += 8; } s.visible = o.visible; o.userData.shadow = s; return s;
}
// 물건 밑의 그늘: 땅 위에 곱해 어둡게 한다. list: [[x, z, 가로, 세로, 돌린 각도, 짙기, 둥근 정도]]
export function shadeMesh(list) {
  const n = list.length, a = new Float32Array(n * 4), b = new Float32Array(n * 3), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 0, 0, -1, 1, 0, -1, -1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 1, 0, 0, 1, 1, 0, 1]), 3)); g.setIndex([0, 3, 4, 0, 4, 1, 1, 4, 5, 1, 5, 2, 3, 6, 7, 3, 7, 4, 4, 7, 8, 4, 8, 5]);
  const box = new THREE.Box3(), v = new THREE.Vector3(); list.forEach(([x, z, w, d, r = 0, k = .8, o = .5], i) => { a.set([x, z, w / 2 + .9, d / 2 + .9], i * 4); b.set([r, k, o], i * 3); const e = Math.max(w, d) / 2 + 1; box.expandByPoint(v.set(x - e, -2, z - e)); box.expandByPoint(v.set(x + e, 12, z + e)); }); g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 3)); g.instanceCount = n; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  const mat = once('밑그늘', () => paintMaterial({ uniforms: { ...HIGH }, vertex: LAND_Y + `attribute vec4 iA; attribute vec3 iB; varying vec2 vC,vH; varying vec2 vK; void main(){ vC=position.xz*iA.zw; vH=iA.zw; float c=cos(iB.x),s=sin(iB.x); vec2 g=iA.xy+vec2(vC.x*c+vC.y*s,-vC.x*s+vC.y*c); vec3 w=vec3(g.x,landY(g)+.05,g.y); vK=vec2(iB.y*(1.-max(fogAmt(w,0.),.97*${HAZE('w.z', 'w.x')})),iB.z); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); gl_Position.z-=.0006*gl_Position.w; }`,
    fragment: `varying vec2 vC,vH,vK; void main(){ float r=1.8*vK.y+.2; vec2 q=abs(vC)-vH+r+.0; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r; float a=smoothstep(0.,-1.7,d)*vK.x; if(a<.01) discard; gl_FragColor=vec4(mix(vec3(1.),vec3(.40,.36,.42),a),1.); }`, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor }));
  const m = new THREE.Mesh(g, mat); m.renderOrder = 5; m.matrixAutoUpdate = false; m.name = '밑그늘'; return m;
}
