// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 땅. 구운 무늬 열 장(assets/tex/g-*.webp)의 결에 계절의 물감을 입히고, 1m 한 칸짜리 지도와 잡음으로 섞는다.
// 그림자, 발밑 그늘, 고른 부대의 금빛 테는 gfx.mask에서 받는다(paint.js의 MARKS). 켜질 때 땅 그림을 따로 그리지 않는다.
import * as THREE from 'three';
import { GU, paintMaterial } from '../paint.js';
import { X0, X1, Z0, Z1, W, EZ, HALF, HAZE, GRID, zx } from './land.js';
import { SOIL } from './season.js';
import { clamp, smooth, loadTex, lin, once } from './util.js';
import { ASSETS } from '../../root.js';

const MX = X1 - X0, MZ = Z1 - Z0, TEX = ASSETS + 'tex/';
export const EDGES = [X0, -HALF, ...[-1, 0, 1, 2, 3].map(i => zx(i) + W * 1.5), X1];     // 구역의 경계(바깥 둘까지 일곱)
export const OM = 2.128;                 // 무늬와 잡음을 읽을 때 1m를 몇으로 보는가(붓결의 크기)
// 무늬가 물감 위에 얼마나 드러나는가
const BITE = [.85, .72, .72, .95, .85, 1, 1, .8, .95, 1];

// 무늬 열 장을 텍스처 배열 하나로 올린다. 한 번만
let soilWait, soilRead; const EDGE = 1024;
export const readSoil = () => soilRead ||= Promise.all([fetch(TEX + 'ground.json').then(r => r.json()).then(j => j.mean).catch(() => ({})), loadTex(TEX + 'brush.webp', { repeat: true, aniso: 8 }), ...SOIL.map(k => fetch(`${TEX}g-${k}.webp`).then(r => r.ok ? r.blob() : Promise.reject(new Error(k))).then(b => createImageBitmap(b, { colorSpaceConversion: 'none' })).catch(() => (console.warn('땅 그림을 못 읽었어요: ' + k), null)))]);
export const loadSoil = gfx => soilWait ||= (async () => {
  const [mean, stroke, ...pics] = await readSoil();
  const r = gfx.renderer, gl = r.getContext();
  // three는 그림 여러 장을 배열 하나로 올리지 못하므로 직접 올리고 ExternalTexture로 건네준다
  const h = gl.createTexture(), levels = Math.log2(EDGE) + 1; gl.bindTexture(gl.TEXTURE_2D_ARRAY, h); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.SRGB8_ALPHA8, EDGE, EDGE, SOIL.length); for (const [k, v] of [[gl.UNPACK_FLIP_Y_WEBGL, false], [gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false], [gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE], [gl.UNPACK_ALIGNMENT, 4]]) gl.pixelStorei(k, v);
  pics.forEach((b, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, EDGE, EDGE, 1, gl.RGBA, gl.UNSIGNED_BYTE, b || new Uint8Array(EDGE * EDGE * 4).fill(150))); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); const an = gl.getExtension('EXT_texture_filter_anisotropic'); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  r.resetState(); pics.forEach(b => b?.close());
  return { map: new THREE.ExternalTexture(h), stroke, mean: SOIL.map(k => new THREE.Vector3(...(mean[k] || [.3, .3, .3]))) };
})();

const VERT = `varying vec3 vW,vN; void main(){ vW=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
const FRAG = /* glsl */`
uniform highp sampler2DArray uSoil; uniform sampler2D uMapA,uMapB,uStroke; uniform vec3 uMean[10],uPal[10],uWet; uniform float uBite[10]; uniform vec4 uShare; uniform float uLedge,uFall; varying vec3 vW,vN;
const mat2 TURN=mat2(.454,.891,-.891,.454);
// 한 겹의 색. 크기와 방향이 다른 두 번을 넓은 잡음으로 섞어 되풀이되는 무늬를 숨긴다
vec3 coat(int i,vec2 p,vec2 dx,vec2 dy,float two,out float lum){ const float A=1./26.,B=1./35.; vec3 t=textureGrad(uSoil,vec3(p*A,float(i)),dx*A,dy*A).rgb; if(two>.01) t=mix(t,textureGrad(uSoil,vec3(TURN*p*B+.37,float(i)),TURN*dx*B,TURN*dy*B).rgb,two); vec3 q=t/uMean[i]; lum=dot(q,vec3(.3,.5,.2)); return uPal[i]*mix(vec3(1.),q,uBite[i]); }
void main(){
  vec2 p=vW.xz*${OM}, dx=dFdx(p)*.75, dy=dFdy(p)*.75; const vec2 LO=vec2(${X0}.,${Z0}.), SZ=vec2(${MX}.,${MZ}.);
  vec4 nA=texture(uNoise,p*.0185), nB=texture(uNoise,p*.083), nC=texture(uNoise,p*.0052+.31), nD=texture(uNoise,p*vec2(.0034,.0071)+.57); vec2 wob=(nA.xy-.5)*1.5+(nB.xy-.5)*.75, uv=(vW.xz-LO)/SZ;
  vec4 a=texture(uMapA,uv+wob/SZ), b=texture(uMapB,uv+wob/SZ); float paved=texture(uMapA,uv).b, crop=texture(uMapB,uv+wob*.35/SZ).r;
  float br=texture(uStroke,p*.043).r-.5, br2=texture(uStroke,TURN*p*.0125).r-.5, two=smoothstep(.36,.64,nA.r*.5+nC.g*.5), foot=max(length(dx),length(dy));
  // 무엇이 얼마나 있나: 뒤에 오는 것이 앞의 것을 밀어낸다
  float lush=smoothstep(.30,.66,nC.g*.55+nA.b*.3+(uShare.x-.5)*.75+b.a*.35-.12), bare=smoothstep(.50,.66,nD.r*.62+nB.g*.16+nA.g*.14+(uShare.y-.4)*.8)*(1.-a.g)*uShare.w;
  vec4 w0=vec4(1.-lush,lush,0.,0.), w1=vec4(0.), w2=vec4(0.);
#define PUSH(k,W,c) { float kk=clamp(k,0.,1.); w0*=1.-kk; w1*=1.-kk; w2*=1.-kk; W.c+=kk; }
  PUSH(bare*.86,w0,z) PUSH(smoothstep(.25,.75,crop+br*.5),w2,y) PUSH(smoothstep(.2,.8,a.g+(nA.r-.5)*.5)*.95,w1,w)
  float road=smoothstep(.22,.78,a.r+(nB.r-.5)*.45+br*.5); PUSH(road,w0,z) PUSH(b.b*.93,w0,z) PUSH(b.b*smoothstep(.50,.64,nC.g*.50+nA.b*.32+nB.r*.12+br*.3+.04)*.62,w0,w) PUSH(b.b*smoothstep(.575,.66,nD.g*.42+nA.g*.40+nB.g*.18+br*.35)*.72*(1.-a.g)*(.25+.75*uShare.w)*(1.-.75*smoothstep(.88,.98,b.b)),w0,x)
  float bank=smoothstep(.16,.72,a.a+(nB.g-.5)*.34+br*.3); PUSH(bank*mix(.95,.75,uShare.z),w0,w) PUSH(bank*uShare.z*smoothstep(.25,.6,nA.g*.5+nB.b*.35+a.a*.25),w1,y)
  PUSH(smoothstep(.4,.6,paved),w2,x)
  // 바위 비탈: 갈라진 붓 자국 같은 또렷한 가장자리와 가는 그늘
  float rk=b.g+br*.5+(nB.r-.5)*.34+(nB.b-.5)*.16, fr=clamp(foot*.3,.05,.16), on=smoothstep(.42-fr,.42+fr,rk)*step(.02,b.g), rim=smoothstep(.2,.42,rk)*(1.-on)*step(.02,b.g); PUSH(on*.95,w1,z)
  // 언덕의 둑: 가파른 곳은 풀이 벗겨져 군데군데 흙이 비치고 바위 턱이 드러난다. 빛과 그늘은 땅의 기울기가 만든다
  float brink=0.,crag=0.; if(uLedge>.5){ float sl=length(vN.xz)/max(vN.y,.2); brink=smoothstep(.15,.33,sl)*(1.-bank); PUSH(brink*smoothstep(.45,.60,nB.g*.45+nA.b*.35+br*.55+.10)*.85,w0,z)
    float cg=smoothstep(.16,.40,sl)*.70+br*.5+(nB.r-.5)*.5+(nA.g-.5)*1.1-road*.7-bank; float lane=smoothstep(42.,33.,abs(vW.z)); PUSH(brink*lane*(.55+.4*smoothstep(.35,.6,nB.g)),w0,z) crag=smoothstep(.46-fr,.46+fr,cg-lane*.62)*step(.12,sl); rim=max(rim,smoothstep(.24,.46,cg)*(1.-crag)*step(.12,sl)); on=max(on,crag); PUSH(crag*.95,w1,z) }
  float w[10]=float[10](w0.x,w0.y,w0.z,w0.w,w1.x,w1.y,w1.z,w1.w,w2.x,w2.y); vec3 al=vec3(0.); float sum=0.,lum=1.;
  bool side=uLedge>.5&&abs(vN.x)>abs(vN.z);      // 바위 결은 비탈을 따라 눕는다: 옆으로 난 둑과 뒤쪽 비탈은 결의 방향이 다르다
#define FACE(v) (side?vec2((v).z+(v).x*.25,(v).y*1.4+(v).x*.35):vec2((v).x+(v).z*.25,(v).y*1.4+(v).z*.35))
  vec3 ox=dFdx(vW)*${OM}, oy=dFdy(vW)*${OM}; vec2 rp=FACE(vW*${OM}); for(int i=0;i<10;i++){ if(w[i]<.035) continue; vec3 c=i==6?coat(6,rp,FACE(ox),FACE(oy),two,lum):coat(i,p,dx,dy,i==8||i==9?0.:two,lum); if(i==7&&uFall>.5){ vec3 r=c/uPal[7]; float hi=max(r.r,r.g), lo=min(r.r,r.g); r=vec3(hi*1.05,mix(lo,r.g,.30),r.b*.72); float l=dot(r,vec3(.3,.5,.2)); r=max(mix(vec3(l),r,1.75),0.); c=mix(c,uPal[7]*r,smoothstep(1.04,1.34,lum)); } float k=w[i]*w[i]*(.35+lum*lum); al+=c*k; sum+=k; } al/=max(sum,1e-4); al*=mix(vec3(1.),vec3(1.02,.86,.68),crag);
  // 넓은 얼룩과 붓결: 이것이 밋밋한 땅을 그림으로 만든다
  float flat_=max(paved,crop*.6); al*=mix(mix(vec3(.80,.885,.97),vec3(1.19,1.09,.97),nC.r)*(.88+.24*nA.g),vec3(1.),flat_*.55); al*=(1.+(br*.55+br2*.75)*(1.-flat_*.5))*(1.-.3*rim); al*=1.-.10*brink; if(uLedge>.5) al*=mix(vec3(1.),vec3(1.02,.86,.70),brink*(1.-crag)*smoothstep(42.,33.,abs(vW.z))*(.45+.35*nA.b)); al=duskPale(al,on*.9);
#ifdef SNOW
  // 덜 녹은 눈: 바람결을 따라 찢긴 가장자리. 길과 싸움터 한가운데는 밟혀서 흙이 드러난다
  vec2 wp=TURN*p; float thin=texture(uNoise,wp*vec2(.115,.27)).g-.5, crumb=texture(uNoise,wp*vec2(.41,.63)+.19).r-.5, lane=smoothstep(${(EZ + 4).toFixed(1)},10.,abs(vW.z+wob.y*4.)), hz=clamp(foot*.16,.014,.06);
  float sv=.86+(nC.r-.5)*.42+(nD.g-.5)*.36-a.r*.42-lane*(.30-.06*b.b)-a.g*.12-bank*.62-paved*.17+b.b*.19-on*.10+(nB.r-.5)*.2+br*.42+thin*.26+crumb*.08, sk=smoothstep(.5-hz,.5+hz,sv), gx=dFdx(sv), gy=dFdy(sv), det=dx.x*dy.y-dx.y*dy.x; vec2 lip=vec2(dy.y*gx-dx.y*gy,dx.x*gy-dy.x*gx)/(abs(det)>1e-7?det:1e-7); lip*=sk*(1.-smoothstep(.55,.72,sv))/max(1.,length(lip)*1.3);
  al*=1.-.26*smoothstep(.3,.5,sv)*(1.-sk); if(sk>.01){ float sl; vec3 sc=coat(4,p,dx,dy,two,sl)*(1.+br*.3+br2*.4); al=mix(al,mix(mix(al,sc,.62),sc,smoothstep(.5,.6,sv)),sk*.97); }
#endif
  al*=1.-uWet*smoothstep(.12,.62,a.a+(nB.r-.5)*.2);                                             // 물가는 젖어 어둡다
  // 빛: 물감의 켜처럼 몇 단으로 나눈 햇빛과 고른 햇빛을 섞는다
  vec3 N=normalize(vN);
#ifdef SNOW
  N=normalize(vec3(N.x-lip.x*.75,N.y,N.z-lip.y*.75));
#endif
  float ndl=dot(normalize(N+vec3(br*.08,0.,br*.05)),uSunDir), q=ndl+br2*.16+br*.1, band=.28*smoothstep(.04,.2,q)+.34*smoothstep(.3,.46,q)+.38*smoothstep(.56,.78,q), sun=mix(max(ndl,0.),band,.45); vec4 mk=maskAt();
  float ao=clamp(.76+b.a*.48+(b.a-.5)*uLedge*1.5,.62,1.24)*maskAmb(mk); vec3 L=mix(uAmbBot,uAmbTop,.5+.5*N.y)*ao+uSunCol*sun*cloudLit(vW.xz)*maskSun(mk);
  vec3 c=moonlit(al,L)+al*fireLit(vW)*(1.-.35*mk.g); c=maskMarks(c,mk); c=mix(c,uFogCol,max(fogAmt(vW,0.),.97*${HAZE('vW.z', 'vW.x')})); gl_FragColor=vec4(c,1.); }`;

const OWN = { uSoil: { value: null }, uStroke: { value: null }, uMean: { value: [] }, uPal: { value: [] }, uBite: { value: BITE }, uMapA: { value: null }, uMapB: { value: null }, uWet: { value: new THREE.Vector3() }, uFall: { value: 0 } };
export class Ground {
  // fields: 밭뙈기 [{ x, z, w, d }], trails: 샛길 [[[x, z], ...]] (layout.js의 farmland)
  constructor(land, soil, S, fields = [], trails = []) {
    this.land = land; this.S = S; this.fields = fields; this.trails = trails; this.group = new THREE.Group(); this.group.name = 'ground'; this.maps(); for (const [k, v] of Object.entries(this.values(soil))) OWN[k].value = v;
    const edges = EDGES; this.chunks = edges.slice(0, 7).map((x0, i) => { const m = once(`땅${S.snow}${i}`, () => paintMaterial({ defines: S.snow ? { SNOW: 1 } : {}, marks: true, uniforms: { ...OWN, uShare: { value: null }, uLedge: { value: 0 } }, vertex: VERT, fragment: FRAG })), o = new THREE.Mesh(this.mesh(i, x0, edges[i + 1]), m); m.uniforms.uShare.value = this.share(i); const Z = this.land.zones, hill = q => q?.terrain === 'hill' && q.up !== null; m.uniforms.uLedge.value = hill(Z[i - 1]) ? 1 : hill(Z[i - 2]) || hill(Z[i]) ? .6 : 0; o.renderOrder = 4; o.matrixAutoUpdate = false; o.name = '땅' + (i - 1); this.group.add(o); return o; });
  }
  values(soil) { return { uSoil: soil.map, uStroke: soil.stroke, uMean: soil.mean, uPal: this.S.soil.map(c => new THREE.Vector3(...lin(c))), uMapA: this.tA, uMapB: this.tB, uFall: this.S.name === 'autumn' ? 1 : 0, uWet: this.S.snow ? new THREE.Vector3(.24, .22, .19) : new THREE.Vector3(.28, .26, .20) }; }
  // 구역마다: 촉촉한 풀밭의 몫, 드러난 흙의 몫, 물가가 모래인가(여울), 흙 얼룩의 세기
  share(i) { const k = this.land.kindAt(i - 1), g = this.S.grass; return new THREE.Vector4(g.lush + ({ ford: .12, bridge: .06, hill: -.05, forest: .1 }[k] || 0), g.bare + ({ hill: .05, camp: .06, plain: .02 }[k] || 0), k === 'ford' ? 1 : .15, k === 'hall' || k === 'street' ? .15 : k === 'camp' ? .5 : 1); }
  // 지도 두 장. A 흙길, 숲바닥, 돌바닥, 젖은 물가 / B 밭, 바위 비탈, 다져진 흙(진영과 성안), 우묵한 정도. 그리고 그림자가 땅의 높낮이를 따라가게 하는 높이 그림
  maps() {
    const L = this.land, { nx, nz } = GRID, h = L.grid, n = MX * MZ, a = new Uint8Array(n * 4), b = new Uint8Array(n * 4), o = [0, 0, 0, 0, 99], soft = blur(blur(h, nx, nz, 4), nx, nz, 4);
    for (let j = 0, k = 0; j < MZ; j++) for (let i = 0, z = Z0 + j + .5; i < MX; i++, k++) {
      const c = L.col[i], q = k * 4, g = j * nx + i; L.mask(X0 + i + .5, z, o, c); const sh = o[4];
      a[q] = o[0] * 255; a[q + 1] = o[2] * 255; a[q + 2] = o[3] * 255; if (sh < 12) a[q + 3] = Math.max(o[1], 1 - smooth(-.5, 3.2, sh)) * 255;
      if (sh > 3 && (z < -EZ || z > EZ)) { const u = h[g + 1] - h[g], v = h[g + nx] - h[g], s = u * u + v * v; if (s > .17) b[q + 1] = smooth(.42, .95, Math.sqrt(s)) * 255 * (1 - Math.min(1, c.climb * 4) * .8); } if (L.dir) b[q + 2] = Math.max(c.city, c.camp * .8) * 255; b[q + 3] = clamp(.5 + (h[g] - soft[g]) * .42) * 255;
    }
    for (const t of this.trails) for (let e = 0; e + 1 < t.length; e++) { const [ax, az] = t[e], [bx, bz] = t[e + 1], l2 = (bx - ax) ** 2 + (bz - az) ** 2, w = 1.5; for (let z = Math.floor(Math.min(az, bz) - 3); z <= Math.max(az, bz) + 3; z++) for (let x = Math.floor(Math.min(ax, bx) - 3); x <= Math.max(ax, bx) + 3; x++) { const i = x - X0, j = z - Z0; if (i < 0 || j < 0 || i >= MX || j >= MZ) continue; const u = clamp(((x + .5 - ax) * (bx - ax) + (z + .5 - az) * (bz - az)) / l2), d = Math.hypot(x + .5 - ax - u * (bx - ax), z + .5 - az - u * (bz - az)), v = (1 - smooth(w - .9, w + 1.1, d)) * 225, q = (j * MX + i) * 4; if (v > a[q]) a[q] = v; } }
    for (const f of this.fields) for (let z = Math.floor(f.z - f.d / 2); z <= f.z + f.d / 2; z++) for (let x = Math.floor(f.x - f.w / 2); x <= f.x + f.w / 2; x++) { const i = x - X0, j = z - Z0; if (i >= 0 && j >= 0 && i < MX && j < MZ && a[(j * MX + i) * 4] < 90) b[(j * MX + i) * 4] = 255; }
    const T = d => { const t = new THREE.DataTexture(d, MX, MZ, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }; this.A = a; this.B = b; this.tA = T(a); this.tB = T(b);
    const t = this.tH = new THREE.DataTexture(h, nx, nz, THREE.RedFormat, THREE.FloatType); t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; HIGH.uHigh.value = t;
  }
  // 셰이더가 칠하는 흙 얼룩과 촉촉한 풀밭을 같은 잡음으로 짚어 본다(풀을 심을 때 쓴다). 돌려주는 값 [흙이 드러난 정도, 촉촉한 정도] 0~1
  soilAt(x, z, o = [0, 0]) {
    const d = GU.uNoise.value?.image?.data; if (!d) { o[0] = 0; o[1] = .6; return o; } const N = (u, v, c) => { u = (u - Math.floor(u)) * 256 - .5; v = (v - Math.floor(v)) * 256 - .5; const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, q = (a, b) => d[(((b & 255) << 8) + (a & 255)) * 4 + c] / 255; return (q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - g) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * g; };
    let k = 0; while (k < 6 && x >= EDGES[k + 1]) k++; const s = (this.shares ||= [])[k] ||= this.share(k), px = x * OM, pz = z * OM, i = clamp(Math.floor(x - X0), 0, MX - 1), j = clamp(Math.floor(z - Z0), 0, MZ - 1), low = this.B[(j * MX + i) * 4 + 3] / 255;
    o[1] = smooth(.30, .66, N(px * .0052 + .31, pz * .0052 + .31, 1) * .55 + N(px * .0185, pz * .0185, 2) * .3 + (s.x - .5) * .75 + low * .35 - .12); o[0] = smooth(.50, .66, N(px * .0034 + .57, pz * .0071 + .57, 0) * .62 + N(px * .083, pz * .083, 1) * .16 + N(px * .0185, pz * .0185, 1) * .14 + (s.y - .4) * .8) * s.w; return o;
  }
  // 땅거죽 값을 읽는다: 0 흙길, 1 젖음, 2 숲, 3 돌바닥, 4 밭 (0~1)
  maskAt(x, z, c) { const i = clamp(Math.floor(x - X0), 0, MX - 1), j = clamp(Math.floor(z - Z0), 0, MZ - 1), k = (j * MX + i) * 4; return (c === 0 ? Math.max(this.A[k], this.B[k + 2]) : c === 1 ? this.A[k + 3] : c === 2 ? this.A[k + 1] : c === 3 ? this.A[k + 2] : this.B[k]) / 255; }
  // 한 구역의 그물. 물가에서는 촘촘하고 먼 곳은 성글다
  mesh(i, x0, x1) {
    const L = this.land, xs = [], zs = [], r = L.riverAt((x0 + x1) / 2), k0 = L.kindAt(i - 1), end = i === 0 || i === 6, city = k0 === 'street' || k0 === 'hall'; for (let x = x0; x < x1 - .01;) { xs.push(x); x += end || city ? 4 : k0 === 'hill' || r && Math.abs(x + .5 - r.x) < r.half + (r.k === 'moat' ? 6 : 34) ? 1 : 2; if (x > x1) x = x1; } xs.push(x1);
    for (let z = Z0; z < Z1 - .01;) { zs.push(z); z += z < -100 ? 5 : z < -EZ - 6 ? 2 : z < EZ + 6 ? (city ? 6 : k0 === 'hill' ? 1.5 : 2) : 3; } zs.push(Z1); if (zs.length > 2 && Z1 - zs[zs.length - 2] < .6) zs.splice(zs.length - 2, 1);
    const nx = xs.length, nz = zs.length, P = new Float32Array(nx * nz * 3), N = new Float32Array(nx * nz * 3), I = new Uint32Array((nx - 1) * (nz - 1) * 6), h = (x, z) => L.landAt(x, z); let k = 0;
    for (let j = 0; j < nz; j++) for (let q = 0; q < nx; q++, k += 3) { const x = xs[q], z = zs[j], e = 1; P[k] = x; P[k + 1] = h(x, z); P[k + 2] = z; const a = (h(x - e, z) - h(x + e, z)) / (2 * e), b = (h(x, z - e) - h(x, z + e)) / (2 * e), l = Math.hypot(a, 1, b); N[k] = a / l; N[k + 1] = 1 / l; N[k + 2] = b / l; }
    k = 0; for (let j = nz - 2; j >= 0; j--) for (let q = 0; q < nx - 1; q++) { const a = j * nx + q, b = a + nx; I[k++] = a; I[k++] = b; I[k++] = a + 1; I[k++] = b; I[k++] = b + 1; I[k++] = a + 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
  dispose() { this.tA.dispose(); this.tB.dispose(); this.tH.dispose(); HIGH.uHigh.value = null; }
}
// 그림자를 땅에 눕힐 때 쓰는 높이. HIGH의 값과 landY(xz)를 함께 셰이더에 넣는다
export const HIGH = { uHigh: { value: null } };
export const LAND_Y = /* glsl */`uniform highp sampler2D uHigh; float landY(vec2 g){ vec2 q=g-vec2(${X0}.,${Z0}.); ivec2 i=ivec2(floor(q)); vec2 f=q-vec2(i); ivec2 m=ivec2(${GRID.nx - 1},${GRID.nz - 1}); float a=texelFetch(uHigh,clamp(i,ivec2(0),m),0).r,b=texelFetch(uHigh,clamp(i+ivec2(1,0),ivec2(0),m),0).r,c=texelFetch(uHigh,clamp(i+ivec2(0,1),ivec2(0),m),0).r,d=texelFetch(uHigh,clamp(i+ivec2(1),ivec2(0),m),0).r; return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }`;
// 그림자판(gfx.mask)에 그리는 재질의 섞는 법: 겹쳐도 더 짙어지지 않는다
export const MASK = { transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendEquationAlpha: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false, side: THREE.DoubleSide };

function blur(a, w, h, r) {
  const o = new Float32Array(a.length), t = new Float32Array(a.length), n = 2 * r + 1; for (let j = 0; j < h; j++) { let s = 0; for (let i = -r; i <= r; i++) s += a[j * w + clamp(i, 0, w - 1)]; for (let i = 0; i < w; i++) { t[j * w + i] = s / n; s += a[j * w + Math.min(w - 1, i + r + 1)] - a[j * w + Math.max(0, i - r)]; } }
  for (let i = 0; i < w; i++) { let s = 0; for (let j = -r; j <= r; j++) s += t[clamp(j, 0, h - 1) * w + i]; for (let j = 0; j < h; j++) { o[j * w + i] = s / n; s += t[Math.min(h - 1, j + r + 1) * w + i] - t[Math.max(0, j - r) * w + i]; } } return o;
}
