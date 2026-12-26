// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 철기돌파의 기병: 3D 기병이 달리는 여덟 장(assets/body/rush.webp, tools/keep-lead/rush.mjs가 굽는다. 없으면 assets/sprites/u-cavalry.webp의 두 장)을 검푸른 쇳빛으로 다시 칠해 달리게 한다. 뒤에는 붓으로 쓸린 듯한 잔상이 따른다.
// 그림이 없으면 아무것도 그리지 않는다(먼지와 바람 자국은 그대로 나온다)
import * as THREE from 'three';
import { F, MAN, Pool, material, rnd } from './core.js';
import { VH, FH } from './glsl.js';
import { loadTexture } from '../gfx.js';
import { ASSETS } from '../../root.js';

const VERT = VH + /* glsl */`attribute vec4 i0,i1,i2; uniform vec4 uCell,uFrames; uniform float uStretch; varying vec2 vU,vQ; varying vec4 vT; varying float vF; flat varying float vR;
void main(){ float t=uT-i0.w,run=i2.x/i1.z,k=t/(run+.30); vU=vQ=vec2(0.); vT=vec4(0.); vF=vR=0.; if(t<0.||k>=1.){ gl_Position=NOWHERE; return; }
  float d=t*i1.z,ph=t*8.6+i2.z*2.,fr=floor(fract(ph*.5)*uFrames.y),f=dot(i1.xy,uCamR.xz)<0.?-1.:1.,gh=i2.w; vec2 q=position.xy+.5,P=(q*uCell.xy-uCell.zw)*i2.y; d-=gh*1.15; vec3 r=normalize(vec3(uCamR.x,0.,uCamR.z)),b=vec3(i0.x+i1.x*d,0.,i0.z+i1.y*d); b.y=gy(b.xz)+.10*abs(sin(ph*PI));
  float lean=.05*sin(ph*PI)-.03; P=rot(P,lean); vec3 w=b+r*P.x*f+vec3(0.,P.y*uStretch,0.); float c=uFrames.x+fr; vQ=q; vU=vec2((mod(c,uFrames.z)+q.x)/uFrames.z,1.-(floor(c/uFrames.z)+1.-q.y)/uFrames.w);
  vT=vec4(t,max(smoothstep(.10,0.,t),smoothstep(run-.02,run+.28,t)),gh,i2.z); vR=i1.w; vF=fogAmt(w,1.); gl_Position=proj(w,.35); }`;
const FRAG = FH + /* glsl */`uniform sampler2D uRider; uniform vec4 uFrames; varying vec2 vU,vQ; varying vec4 vT; varying float vF; flat varying float vR;
void main(){ vec2 px=1./(uFrames.zw*vec2(512.,340.)); float gh=vT.z; vec4 t=texture(uRider,vU); float n=texture(uNoise,vec2(vQ.x*.30+vT.w,vQ.y*1.3+vT.w)).a*.55+texture(uNoise,vQ*vec2(.7,1.1)+vT.w).r*.45;
  if(gh>.5){ float a=0.; for(int i=0;i<5;i++) a+=texture(uRider,vU+vec2(float(i)*7.*px.x,0.)).a; float st=texture(uNoise,vec2(vQ.x*.16+vT.w,vQ.y*2.6+vT.w*3.)).a; a=smoothstep(.15,.8,a*.2)*smoothstep(.34,.60,st*.75+vQ.x*.40-.12*gh)*(1.-vT.y)*(.46-.12*gh); put(mix(ramp(13.,.22+.45*st),ramp(vR,.40+.3*st),.45),a,.06,vF); return; }
  float a=smoothstep(.38,.62,t.a)*fray(n,vT.y); if(a<.04) discard; float l=dot(t.rgb,vec3(.30,.55,.15)),rd=max(smoothstep(.10,.34,t.r-max(t.g,t.b)),gh<-.5?.82:0.),x=pow(sat(l*1.25),.52);
  bool iron=gh<-1.5; if(iron){ x=pow(sat(l*1.5),1.05); rd=smoothstep(.10,.30,t.r-max(t.g,t.b)); } vec3 c=iron?ramp(13.,steps(.05+x*.62,6.,.5))*vec3(.60,.60,.68):ramp(13.,steps(.10+x*.86,7.,.5))*vec3(.60,.76,1.06); c=mix(c,ramp(vR,steps((gh<-.5?.12:.16)+x*(gh<-.5?.94:.80),6.,.5)),rd*.95); c=mix(c,t.rgb*vec3(.8,.9,1.1),.20); c*=mix(vec3(1.),lit(vec3(1.),.55,1.),.55);
  float rim=sat(t.a-texture(uRider,vU+vec2(9.,9.)*px).a)*smoothstep(.35,.8,vQ.y); c+=iron?ramp(15.,.92)*rim*1.25:ramp(5.,.70)*rim*.75; put(c,a,.0,vF); }`;
export class Riders {
  constructor(scene, cap = 96) { this.ok = false; this.u = { uRider: { value: null }, uCell: { value: new THREE.Vector4(1, 1, .5, 0) }, uFrames: { value: new THREE.Vector4(1, 2, 3, 3) } }; this.pool = new Pool(cap, 3, new THREE.PlaneGeometry(1, 1)).attach(material({ vert: VERT, frag: FRAG, uniforms: this.u }), 32, scene); }
  // 기병 그림판과 그 칸의 크기를 읽는다
  async load(path = ASSETS + 'sprites/', name = 'u-cavalry') {
    let j = null, first = 0, n = 0; const get = async u => { try { const q = await fetch(u, { cache: 'no-cache' }); return q.ok ? await q.json() : null; } catch { return null; } };
    j = await get(ASSETS + 'body/rush.json'); let t = j && await loadTexture(ASSETS + 'body/rush.webp', { repeat: false, aniso: 4 }); if (t) n = j.cols; else { j = (await get(path + 'sheets.json'))?.[name]; first = 1; n = 2; t = j && await loadTexture(`${path}${name}.webp`, { repeat: false, aniso: 4 }); } this.u.uRider.value = t || F.uRamp.value; if (!t) return; const m = MAN * 1.4 / j.body; this.u.uCell.value.set(j.cw * m, j.ch * m, j.ax * m, (j.ch - j.ay) * m); this.u.uFrames.value.set(first, n, j.cols, j.rows); this.ok = true;
  }
  // 한 떼가 달린다. L: [[x, z, 달릴 거리, 크기], …], (dx, dz) 쪽으로 v(m/s). 먼 것부터 그리고, 잔상(ghosts)은 모두 몸보다 먼저 그린다. row는 천의 색띠, skin -1이면 말과 갑옷까지 그 색띠로 칠하고, -2면 검은 쇠갑옷에 천만 그 색띠다
  herd(t, L, dx, dz, v, row = 1, ghosts = 2, skin = 0) { if (!this.ok) return; const S = L.map(() => rnd()), I = L.map((_, i) => i).sort((a, b) => L[a][1] - L[b][1]); for (let g = ghosts; g >= 0; g--) for (const i of I) this.put(t, L[i][0], L[i][1], dx, dz, v, L[i][2], L[i][3], row, S[i], g || skin); }
  put(t, x, z, dx, dz, v, L, size, row = 1, s = rnd(), g = 0) { const now = F.uT.value, P = this.pool, i = P.next(now + t + L / v + .4, 0), a = P.a; a[i] = x; a[i + 1] = 0; a[i + 2] = z; a[i + 3] = now + t; a[i + 4] = dx; a[i + 5] = dz; a[i + 6] = v; a[i + 7] = row; a[i + 8] = L; a[i + 9] = size; a[i + 10] = s; a[i + 11] = g; }
}
