// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 큰길의 수레바퀴 자국. 길(land.roadZ)을 따라 두 줄이 이어지고 군데군데 끊긴다. 땅 위에 곱해서 그리므로 땅의 색과 그림자가 그대로 비친다.
// 성안의 돌길, 다리, 깊은 물에는 그리지 않는다. 구역이 320m로 길어져 싸움터 가운데가 비어 보이지 않게 넣었다
import * as THREE from 'three';
import { paintMaterial } from '../paint.js';
import { LAND_Y, HIGH } from './ground.js';
import { HAZE, HALF, W } from './land.js';
import { once } from './util.js';

const HW = 3.4, DX = 2.5, S = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
const material = () => once('수레 자국', () => paintMaterial({ uniforms: { ...HIGH }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
  vertex: LAND_Y + /* glsl */`attribute float aK; varying vec3 vP; varying float vK; void main(){ vP=position; vec3 w=vec3(position.x,0.,position.y+position.z); w.y=landY(w.xz)+.045; vK=aK*(1.-max(fogAmt(w,0.),.97*${HAZE('w.z', 'w.x')})); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); gl_Position.z-=.0006*gl_Position.w; }`,
  fragment: /* glsl */`varying vec3 vP; varying float vK; void main(){ if(vK<.01) discard; float x=vP.x, v=vP.z, px=fwidth(v);
    vec3 n=texture2D(uNoise,vec2(x*.021,.37)).rgb, m=texture2D(uNoise,vec2(x*.13,v*.21)).rgb, f=texture2D(uNoise,vec2(x*.47,v*.52)).rgb; float o=(n.r-.5)*1.5, a=0.;
    for(int k=0;k<2;k++){ float q=k==0?0.:.62+n.b*.5, u=v-o-q, h=k==0?1.:.5*smoothstep(.40,.62,n.g); for(int s=0;s<2;s++){ float d=abs(u-(s==0?-.92:.92)), w=.15+.09*m.g; a=max(a,h*(1.-smoothstep(w-px*.5,w+px+.10,d))*smoothstep(.26,.52,texture2D(uNoise,vec2(x*.034+float(s)*.41+float(k)*.2,.71)).g*.7+m.r*.35)); } }
    float worn=(1.-smoothstep(.9,2.9,abs(v-o)))*(.35+.65*smoothstep(.35,.65,m.b)), print=smoothstep(.70,.80,f.r)*worn; a=clamp(a*(.72+.4*f.g)+print*.34+worn*.16,0.,1.)*vK; gl_FragColor=vec4(mix(vec3(1.),vec3(.56,.47,.43),a),1.); }` }));

// 구역 하나(또는 바깥)의 자국. 그릴 것이 없으면 null
export function ruts(L, x0, x1) {
  const n = Math.ceil((x1 - x0) / DX), P = [], K = [], I = []; let any = false;
  for (let i = 0; i <= n; i++) {
    const x = x0 + (x1 - x0) * i / n, z = L.roadZ(x), r = L.riverAt(x), city = L.dir ? S(.02, .3, L.cityAt(x)) : 0, wet = !r ? 1 : r.k === 'ford' ? S(-1, 5, L.shore(x, z)) : S(r.half + 2.8, r.half + 8, Math.abs(x - r.x)), k = (1 - city) * wet * (1 - S(HALF + W * .1, HALF + W * .34, Math.abs(x))); if (k > .02) any = true;
    for (const v of [-HW, HW]) { P.push(x, z, v); K.push(k); } if (i < n) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  if (!any) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I); const cx = (x0 + x1) / 2; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, L.level(cx), 0), (x1 - x0) / 2 + 24);
  const m = new THREE.Mesh(g, material()); m.renderOrder = 4.5; m.matrixAutoUpdate = false; m.name = '수레 자국'; return m;
}
