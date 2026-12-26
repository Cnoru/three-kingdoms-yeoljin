// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 풀 포기, 들꽃, 갈대, 떨어진 잎. assets/tex/tufts.webp의 128px 칸 스무 개를 세워 심는다. 색은 계절이 정하고 땅과 같은 얼룩을 입어 땅에서 돋은 것처럼 보인다
//   const t = new Tufts(land); t.add('grass', x, z, { s: 1.1 }); t.build(sheet, S) → 구역마다 메시
import * as THREE from 'three';
import { paintMaterial } from '../paint.js';
import { WIND, strip } from './cards.js';
import { OM } from './ground.js';
import { HAZE } from './land.js';
import { lin, once } from './util.js';
import { ASSETS } from '../../root.js';

// 이름 → [칸, 너비 m, 높이 m]. 여럿이면 자리마다 고른다
const KIND = { grass: [[0, 1.5, 1.45], [2, 1.7, 1.45], [12, 1.7, 1.5]], tall: [[1, 1.6, 1.75], [3, 1.75, 1.65]], low: [[16, 2.1, 1.9], [17, 2.1, 1.85], [18, 1.9, 1.7]], bloom: [[19, 2.1, 1.85]], dry: [[3, 1.7, 1.5], [12, 1.6, 1.4]], reed: [[4, 1.7, 2.5]], plume: [[5, 1.9, 2.35]], flower: [[6, 1.35, 1.45], [7, 1.35, 1.6], [11, 1.5, 1.3]], daisy: [[11, 1.45, 1.25]], leaf: [[8, 1.35, 1.3]], fern: [[10, 1.75, 1.6]], grain: [[13, 1.5, 1.75]], stub: [[14, 1.5, 1.3]], litter: [[15, 1.3, 1.1]] };
let wait; const BOX = Array.from({ length: 20 }, () => new THREE.Vector3(0, 1, 1));
export const loadTufts = () => wait ||= fetch(ASSETS + 'tex/tufts.webp').then(r => r.blob()).then(b => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then(b => {
  const S = b.width, n = b.height / S | 0, c = new OffscreenCanvas(S, b.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); b.close(); const d = g.getImageData(0, 0, S, S * n).data; for (let i = 0; i < n; i++) { let x0 = S, x1 = 0, y0 = S; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (d[((i * S + y) * S + x) * 4 + 3] > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; } BOX[i].set(Math.max(0, x0 - 2) / S, Math.min(S, x1 + 3) / S, Math.min(1, 1 - (y0 - 2) / S)); } const t = new THREE.DataArrayTexture(new Uint8Array(d.buffer), S, S, n); t.format = THREE.RGBAFormat; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}).catch(() => { console.warn('그림을 못 읽었어요: tufts.webp'); return null; });

const VERT = /* glsl */`attribute vec4 iPos,iTrs; uniform vec3 uRight,uWind,uBase,uTip,uDry,uFl[4],uCrop[2],uBox[20]; uniform float uStretch; varying vec3 vUv,vLit,vA,vB,vF; varying float vFog,vTall,vOn; varying vec4 vC;
void main(){ float r=iTrs.z, r1=fract(r*57.31), r2=fract(r*131.7), r3=fract(r*313.1), mat_=step(15.5,iPos.w), crop=step(12.5,iPos.w)*step(iPos.w,14.5); vOn=step(iTrs.w,4.);
  // 멀리서는 붓점처럼 흩어져 보이지 않게 작은 포기를 솎고, 남은 것은 땅빛에 섞는다. pm은 1080줄 화면에서 1m가 차지하는 점의 수
  float pm=540.*projectionMatrix[1][1]/max(-(viewMatrix*vec4(iPos.xyz,1.)).z,1.), far=smoothstep(30.,12.,pm)*(1.-crop), small=max(mat_,smoothstep(1.35,.8,iTrs.y)), live=mix(1.,smoothstep(0.,.14,r1-.62*far),small);
  if(live<.02){ gl_Position=vec4(2.,2.,2.,1.); vC=vec4(0.); vUv=vLit=vA=vB=vF=vec3(0.); vFog=vTall=0.; return; } vec3 bx=uBox[int(iPos.w+.5)]; vec2 c=vec2(mix(bx.x,bx.y,position.x),position.y*bx.z); vUv=vec3(c.x,1.-c.y,iPos.w); if(r>.5) c.x=1.-c.x; float h=iTrs.y*live*mix(1.,mix(.86,1.42,r2),small), wd=iTrs.x*mix(1.,mix(.52,1.04,r3)*mix(1.,1.25,far),small); float g=textureLod(uNoise,iPos.xz*.028-uWind.xy*uAir*.075,0.).r;
  float bend=c.y*c.y*h*(iPos.w>13.5&&iPos.w<15.5?0.:.10+uWind.z*(g*1.1-.2)+sin(uAir*(2.2+r)+r*30.+iPos.x*.8)*(.04+.10*uWind.z)); vec3 w=iPos.xyz+uRight*((c.x-.5)*wd+c.y*h*(r2-.5)*.55*small)+vec3(0.,c.y*h*uStretch,0.); w.xz+=uWind.xy*bend; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
  float cl=cloudLit(iPos.xz); vec3 tint=mix(vec3(.80,.885,.97),vec3(1.19,1.09,.97),textureLod(uNoise,iPos.xz*${(.0052 * OM).toFixed(5)}+.31,0.).r); bool cr=iPos.w>12.5&&iPos.w<14.5; float dry=fract(iTrs.w);
  vA=(cr?uCrop[0]:mix(uBase,uDry*.7,dry))*tint; vB=(cr?uCrop[1]:mix(uTip,uDry*1.15,dry))*tint; vF=iPos.w>4.5&&iPos.w<5.5?mix(uTip,vec3(.86,.80,.70),.6):cr?uCrop[1]*1.08:uFl[int(floor(iTrs.w))&3];
  { vec3 mid=mix(vA,vB,.58); float k=mat_*.34+small*.10; vA=mix(vA,mid,min(.92,k+.55*far)); vB=mix(vB,mid,.42*far*small); vA*=1.+(r2-.5)*.22; vB*=1.+(r1-.5)*.24; } vC=vec4(position.x*2.-1.,position.y,mat_*.75+small*.25,far*small);
  vLit=(mix(uAmbBot,uAmbTop,.75)+uSunCol*.78*cl)+fireLit(iPos.xyz)*1.1; vFog=max(fogAmt(iPos.xyz,0.),.94*${HAZE('iPos.z', 'iPos.x')}); vTall=max(1.,h/1.5); }`;
const FRAG = /* glsl */`uniform highp sampler2DArray uMap; uniform sampler2D uMask; uniform vec4 uSnowF; varying vec3 vUv,vLit,vA,vB,vF; varying float vFog,vTall,vOn; varying vec4 vC;
void main(){ vec4 t=texture(uMap,vUv,-.4); float a=clamp((t.a-.38)/max(fwidth(t.a),.004)+.5,0.,1.); a*=smoothstep(.0,.085,1.-vUv.y+(t.r-.45)*.09);
  if(vC.z>.1){ float lo=vC.y-vC.x*vC.x*.40-(t.r-.45)*.34; a*=mix(1.,smoothstep(.02,.46,lo),vC.z); a*=1.-.34*vC.w; if(a<.98) a=clamp(a+(dither8(gl_FragCoord.xy)-.5)*.22,0.,1.); } if(a<.04) discard;
  vec3 c=mix(vA,vB,smoothstep(.05,.75,t.g))*(.32+t.r*1.05); c=mix(c,vF*(.35+t.r*.8),smoothstep(.55,.85,t.b)); float fy=(1.-vUv.y)*vTall; // 겨울: 밑동은 눈에 묻혀 보이지 않고 풀잎만 눈 위로 솟는다
  if(uSnowF.a>0.){ float up=fy+(t.r-.5)*.12; a*=smoothstep(.075,.135,up); if(a<.04) discard; c=mix(c,uSnowF.rgb,uSnowF.a*vOn*smoothstep(.26,.10,up)); }
  vec3 k=moonlit(c,vLit*(1.-.30*texture2D(uMask,gl_FragCoord.xy/uRes).r)); gl_FragColor=vec4(mix(k,uFogCol,vFog),a); }`;

export class Tufts {
  constructor(land, R) { this.L = land; this.R = R; this.z = new Map(); this.n = 0; }
  // s 크기, fl 꽃색 번호(0~3), dry 마른 정도, y 높이(안 주면 땅). bare(x, z)가 참이면 겨울에도 밑동에 눈이 없다
  add(kind, x, z, { s = 1, fl, dry, y } = {}) { const R = this.R, K = KIND[kind] || KIND.grass, k = K[K.length > 1 ? R.i(K.length) : 0], i = Math.floor(x / 50); let l = this.z.get(i); if (!l) this.z.set(i, l = []); l.push([x, (y ?? this.L.landAt(x, z)) - .03, z, k[0], k[1] * s * (.85 + R() * .3), k[2] * s * (.8 + R() * .4), R(), (fl ?? R.i(4)) + (this.bare?.(x, z) ? 4 : 0) + Math.min(.99, dry ?? (R() < .3 ? R() * .9 : R() * .25))]); this.n++; }
  get all() { return [...this.z.values()].flat(); }
  build(mat) { return [...this.z].map(([i, l]) => [i * 50 + 25, batch(l, mat)]); }
}
export function tuftMat(sheet, S) {
  const v = c => new THREE.Vector3(...lin(c)), G = S.grass; return once('풀' + S.name, () => paintMaterial({ uniforms: { uMap: { value: sheet }, uBox: { value: BOX }, ...WIND, uBase: { value: v(G.base) }, uTip: { value: v(G.tip) }, uDry: { value: v(G.dry) }, uFl: { value: G.flower.map(v) }, uCrop: { value: G.crop.map(v) }, uSnowF: { value: new THREE.Vector4(.575, .64, .735, S.snow ? .5 : 0) } }, vertex: VERT, fragment: FRAG, side: THREE.DoubleSide, alphaToCoverage: true }));
}
export function batch(l, mat, name = '풀') {
  l.sort((a, b) => b[2] - a[2]); const n = l.length, P = new Float32Array(n * 4), T = new Float32Array(n * 4), g = strip(), box = new THREE.Box3(), v = new THREE.Vector3(); g.setIndex([0, 1, 9, 0, 9, 8]); l.forEach((o, i) => { P.set([o[0], o[1], o[2], o[3]], i * 4); T.set([o[4], o[5], o[6], o[7]], i * 4); box.expandByPoint(v.set(o[0], o[1] + 1, o[2])); });
  g.setAttribute('iPos', new THREE.InstancedBufferAttribute(P, 4)); g.setAttribute('iTrs', new THREE.InstancedBufferAttribute(T, 4)); g.instanceCount = n; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 2; const m = new THREE.Mesh(g, mat); m.renderOrder = 3; m.matrixAutoUpdate = false; m.name = name; return m;
}
