// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 알갱이: 먼지, 연기, 불티, 흙덩이, 깃발 조각, 잎 … 태어날 때 한 번만 적고 움직임은 모두 꼭짓점 셰이더가 시간으로 셈한다. 한 층이 그리기 한 번이다.
//   const g = bit({ cell: CELL.puff, vary: 8, row: R.smoke, v0: .8, s0: 2, s1: 5, life: 1, … });     성격(크기 s0, s1과 중력 grav는 본보기 크기로 적는다. core.js의 S가 곱해진다)
//   layer.put(g, 늦춤, x, y, z, vx, vy, vz, 크기 배, 돌린 각, 수명 배)                                  자리와 빠르기는 m
import * as THREE from 'three';
import { F, S, Pool, material, rnd, TAU, kindAt, GRASS, SNOW, WET, STONE, pen, slotOf } from './core.js';
import { VH, FH, ZONE } from './glsl.js';

// 그림판(bits.webp)의 칸. tools/art/fxsheets.mjs의 CELLS와 차례가 같다. 64 불덩이, 65 타오르는 불꽃은 움직이는 그림
export const CELL = { glow: 0, core: 1, star: 2, streak: 3, ember: 4, ring: 5, inkRing: 6, arc: 7, puff: 8, dust: 16, wisp: 20, splat: 24, spray: 28, dab: 30, chunk: 32, splinter: 36, rag: 38, leaf: 40, slim: 41, petal: 42, grass: 44, curl: 45, shield: 46, burst: 47, arrow: 48, glint: 49, flake: 50, hoop: 51, shard: 52, drop: 54, crown: 55, claw: 56, swirl: 57, shine: 58, crater: 59, tongue: 60, slash: 62, dryRing: 63, boom: 64, flame: 65 };
// 움직임: 화면을 보는 판, 날아가는 줄기, 땅에 눕기, 곧게 서기(밑동 기준), 공중제비, 둘레 돌기, 목표로 모이기, 튀는 조각
export const BOARD = 0, STREAK = 1, FLAT = 2, STAND = 3, TUMBLE = 4, ORBIT = 5, SEEK = 6, BOUNCE = 7;

const BASE = { cell: 0, vary: 1, row: R0(), v0: 1, v1: null, alpha: 1, add: 0, lit: 0, s0: 1, s1: null, sizeV: .25, life: 1, lifeV: .3, drag: 0, grav: 0, wind: 0, turb: 0, spin: 0, mode: BOARD, stretch: 0, asp: 1, fin: .06, out: .5, erode: 0, fps: 0, soft: 0, pull: 0, rot: null, rotV: 0 };      // pull: 앞에 선 사람 몇 m까지 뚫고 보이나(층의 바탕값에 더한다)
function R0() { return 12; }
export const like = (g, o) => bit({ ...g.raw, ...o });     // 다른 성격을 조금만 바꿔서
export const bit = o => { const g = { ...BASE, ...o, raw: o }; g.v1 ??= g.v0; g.s1 ??= g.s0; g.s0 *= S; g.s1 *= S; g.grav *= S; g.soft *= S; return Object.freeze(g); };

// 땅에서 튀는 풀잎과 물방울. 풀빛은 금빛 줄과 옥빛 줄의 사이(3.6)다
const BLADE = bit({ cell: CELL.slim, row: 3.6, lit: 1, v0: .56, v1: .44, s0: 1.15, s1: .95, life: 1.1, grav: 9, drag: .9, turb: .4, wind: .5, spin: 9, mode: TUMBLE, fin: 0, out: .25, pull: .3 }), DROP = bit({ cell: CELL.drop, row: 9, lit: 1, v0: 1.25, alpha: .95, s0: .62, s1: .3, life: .75, grav: 16, mode: STREAK, stretch: .03, fin: 0, out: .3 });

const VERT = VH + ZONE + /* glsl */`
attribute vec4 i0,i1,i2,i3,i4,i5,i6,i7; uniform float uPull; uniform vec4 uFenA[32],uFenB[32],uFenC[32]; varying vec2 vUv; flat varying vec4 vT; varying vec4 vC; varying vec3 vE; vec3 H;
// 한 번 튀고 구르다 멎는다
float bounce(float h,float vy,float g,float t,out float tx){ float a=(vy+sqrt(max(vy*vy+2.*g*h,0.)))/g; if(t<a){ tx=t; return h+vy*t-.5*g*t*t; } float vb=.36*(g*a-vy),b=2.*vb/g,s=t-a; tx=a+.5*min(s,b)+.22*(1.-exp(-2.5*max(s-b,0.)))/2.5; return s<b?vb*s-.5*g*s*s:0.; }
vec3 at(float t,int m){
  if(m==5){ float k=t/i1.w,r=mix(i1.x,i1.z,k),a=i2.z+i2.w*t; return i0.xyz+vec3(cos(a)*r,i1.y*t-.5*i4.x*t*t,sin(a)*r); }
  if(m==6){ float k=sat(t/i1.w),e=pow(k,max(i4.y,.2)); vec3 p=mix(i0.xyz,i1.xyz,e); p.y+=sin(e*PI)*i4.x; float w=sin(e*PI)*i6.z; return p+w*vec3(sin(t*3.+H.x*TAU),.5*sin(t*3.7+H.y*TAU),cos(t*2.6+H.z*TAU)); }
  if(m==7){ float g=gy(i0.xz),tx,y=bounce(max(i0.y-g,0.),i1.y,max(i4.x,.1),t,tx); vec2 q=i0.xz+i1.xz*tx; return vec3(q.x,gy(q)+y+i2.x*.28,q.y); }
  float d=i4.y,e=d>.001?(1.-exp(-d*t))/d:t; vec3 p=i0.xyz+i1.xyz*e; p.y-=d>.001?i4.x*(t-e)/d:.5*i4.x*t*t; if(m!=3) p.xz+=uWind*i4.z*t*t/(t+.6);
  if(i6.z!=0.) p+=i6.z*vec3(sin(t*1.7+H.x*TAU)-sin(H.x*TAU),.55*(sin(t*2.3+H.y*TAU)-sin(H.y*TAU)),cos(t*1.35+H.z*TAU)-cos(H.z*TAU)); return p; }
// 깊이는 p를 지나는 곧추선 판으로 친다. 병사 그림이 모두 곧추선 판이라, 눈을 보고 누운 판으로 재면 연기가 병사 허리께에서 반듯하게 잘린다
vec3 stand(vec3 w,vec3 p){ vec3 f=normalize(vec3(uCamF.x,0.,uCamF.z)),r=w-cameraPosition; float a=dot(r,f),b=dot(p-cameraPosition,f); return a>.5&&b>.5?cameraPosition+r*(b/a):w; }
void main(){
  float t=uT-i0.w,k=t/i1.w; vUv=vec2(0.); vT=vec4(0.); vC=vec4(0.); vE=vec3(0.); if(t<0.||k>=1.||i1.w<=0.){ gl_Position=NOWHERE; return; }
  int m=int(i5.x+.5); H=h13(i0.w*91.7+i2.z*37.1+i0.x*3.3+i0.z*1.7); vec3 p=at(t,m),w; vec2 q=position.xy; vUv=q+.5;
  float sz=mix(i2.x,i2.y,i2.y>i2.x?1.-(1.-k)*(1.-k):k),an=i2.z+(m==5?0.:i2.w*t),asp=i6.x;
  if(m==1||((m==5||m==6)&&i5.y>0.)){ vec3 v=(at(t+.012,m)-p)/.012; vec2 s=vec2(dot(v,uCamR),dot(v,uCamU)); float l=length(s); vec2 d=l>1e-3?s/l:vec2(1.,0.); float L=sz*asp+i5.y*l; vec2 c=d*(q.x-.5)*L+vec2(-d.y,d.x)*q.y*sz; w=p+uCamR*c.x+uCamU*c.y; }
  else if(m==2){ vec2 c=rot(q*vec2(asp,1.)*sz,an); w=vec3(p.x+c.x,0.,p.z+c.y); w.y=gy(w.xz)+.06+i5.y; }
  else if(m==3){ vec3 r=normalize(vec3(uCamR.x,0.,uCamR.z)); float h=(q.y+.5)*sz; w=p+r*q.x*sz*asp+vec3(0.,h,0.); w.xz+=uWind*i4.z*h*h/(sz+1.)*.10; }
  else if(m==4){ vec3 ax=normalize(H-.5+vec3(0.,.001,0.)),b=vec3(q.x*asp,0.,q.y)*sz; float c=cos(an),s=sin(an); w=p+b*c+cross(ax,b)*s+ax*dot(ax,b)*(1.-c); }
  else { if(m==7) an=i2.z+i2.w*min(t,1.1); vec2 c=rot(q*vec2(asp,1.)*sz,an); w=p+uCamR*c.x+uCamU*c.y; }
  gl_Position=proj(m==2||m==3||m==4?w:stand(w,p),m==2?.35:m==7?.12:max(min(sz*.35,1.4),uPull)+i7.y);
  float fi=i5.z>0.?smoothstep(0.,i5.z,k):1.,fo=i5.w>0.?1.-smoothstep(1.-i5.w,1.,k):1.,fr=0.,c=i4.w; if(c>64.5) fr=floor(mod(t*i6.y+floor(H.y*32.),32.)); else if(c>63.5) fr=min(31.,floor(k*28.));
  vT=vec4(c,c<63.5?H.z:fr,i5.w<0.?1.:0.,i3.x); float near=smoothstep(5.,11.,distance(w,cameraPosition)); vC=vec4(mix(i3.y,i3.z,k),i3.w*fi*fo*near,i6.w,0.); if(c==4.||c==1.) vC.y*=.72+.28*sin(t*(13.+H.x*12.)+H.y*TAU);
  if(i7.z>.5){ int f=int(i7.z-.5); vC.y*=mix(smoothstep(.55,-.45,fenced(p.xz,uFenA[f],uFenB[f],uFenC[f])+min(sz*.26,1.5)),1.,smoothstep(3.4,6.4,p.y-gy(p.xz))); }      // 울타리 밖으로 나간 알갱이는 옅어진다
  vE=vec3(i5.w<0.?smoothstep(1.+i5.w,1.,k):0.,i7.x>0.?sat((w.y-gy(w.xz)+.05)/i7.x):1.,fogAmt(w,1.)); }`;
const FRAG = FH + /* glsl */`
uniform sampler2D uBits,uFlame,uBoom; varying vec2 vUv; flat varying vec4 vT; varying vec4 vC; varying vec3 vE;
void main(){
  vec2 dx=dFdx(vUv),dy=dFdy(vUv); vec3 c; float a,x;
  if(vT.x<63.5){ vec2 u=(vec2(mod(vT.x,8.),7.-floor(vT.x/8.))+vUv)/8.; vec2 t=textureGrad(uBits,u,dx/8.,dy/8.).ra; a=t.y; x=t.x; c=ramp(vT.w,x*vC.x); }
  else { vec2 s=vec2(8.,4.),u=(vec2(mod(vT.y,8.),3.-floor(vT.y/8.))+clamp(vUv,.004,.996))/s;
    if(vT.x<64.5){ vec2 t=textureGrad(uBoom,u,dx/s,dy/s).ra; a=t.y; x=t.x; c=x<.5?ramp(7.,x*1.7)*day():ramp(vT.w,(x-.5)*2.); c=mix(ramp(7.,.85)*day(),c,smoothstep(.0,.06,abs(x-.5))*.4+.6); }
    else { float h=textureGrad(uFlame,u,dx/s,dy/s).r; a=smoothstep(.07,.17,h)*smoothstep(0.,.16,vUv.y); x=steps(h*.94,7.,.55)*vC.x; c=ramp(vT.w,x); } }
  if(vT.z>.5){ float n=vT.x<63.5?fbm(vUv*.42+vec2(vT.y*7.3,vT.y*3.1)):.5,th=vE.x*1.16; a*=smoothstep(th-.12,th+.15,a*.55+n*.66-.08); }   // 옅어지는 대신 성기게 헤진다
  a*=vC.y*vE.y; float add=vC.z; if(add<0.){ c*=day(); add=0.; } put(c,a,add,vE.z); }`;

export class Bits {
  constructor(scene, cap, order, { seg = 1, pull = 0 } = {}) { const geo = new THREE.PlaneGeometry(1, 1, seg, seg); this.pool = new Pool(cap, 8, geo).attach(material({ vert: VERT, frag: FRAG, uniforms: { uPull: { value: pull } } }), order, scene); }
  put(g, wait, x, y, z, vx = 0, vy = 0, vz = 0, k = 1, rot, lifeK = 1) {
    // 흙빛 먼지와 흙덩이는 땅을 따라 바뀐다: 풀밭이면 먼지가 옅고 풀잎이 튀고, 눈밭이면 눈가루, 물이면 물보라, 돌바닥이면 잿빛 돌가루
    let row = g.row, v0 = g.v0, v1 = g.v1, al = g.alpha;
    if (row === 11 && (g.cell > 7 && g.cell < 36 || g.mode === FLAT)) {
      const q = kindAt(x, z), dust = g.cell < 20, lump = g.cell > 31 && g.cell < 36;
      if (q === GRASS) { if (dust) { al *= .74; if (rnd() < .16) this.put(BLADE, wait, x, y + .1, z, vx * .8, 1.6 + Math.abs(vy) * 1.5 + rnd() * 2.4, vz * .8, .7 + .5 * k); } else if (lump && rnd() < .5) { this.put(BLADE, wait, x, y, z, vx, vy * .8, vz, .8 + .5 * k); return; } }
      else if (q === SNOW) { if (dust) { row = 13; v0 = 1; v1 = .92; } else if (lump && rnd() < .72) { row = 13; v0 = .98; v1 = .88; } }
      else if (q === WET) { if (g.mode === FLAT) return; if (lump) { this.put(DROP, wait, x, y, z, vx, vy, vz, k); return; } if (dust) { row = 9; v0 = 1.22; v1 = 1.08; al *= .84; } }
      else if (q === STONE) { if (dust || lump) { row = 13; v0 *= .84; v1 *= .80; al *= dust ? .70 : 1; } }
    }
    const T = F.uT.value + wait, life = g.life * (1 + (rnd() * 2 - 1) * g.lifeV) * lifeK, P = this.pool, i = P.next(T + life, 0), a = P.a, j = k * (1 + (rnd() * 2 - 1) * g.sizeV);
    a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = T; a[i + 4] = vx; a[i + 5] = vy; a[i + 6] = vz; a[i + 7] = life; a[i + 8] = g.s0 * j; a[i + 9] = g.s1 * j; a[i + 10] = rot ?? (g.rot === null ? rnd() * TAU : g.rot + (rnd() * 2 - 1) * g.rotV); a[i + 11] = g.spin * (g.mode === ORBIT ? 1 : rnd() * 2 - 1);
    a[i + 12] = row; a[i + 13] = v0; a[i + 14] = v1; a[i + 15] = al; a[i + 16] = g.grav; a[i + 17] = g.drag; a[i + 18] = g.wind; a[i + 19] = g.vary > 1 ? g.cell + (rnd() * g.vary | 0) : g.cell;
    a[i + 20] = g.mode; a[i + 21] = g.stretch; a[i + 22] = g.fin; a[i + 23] = g.erode ? -g.erode : g.out; a[i + 24] = g.asp; a[i + 25] = g.fps; a[i + 26] = g.turb; a[i + 27] = g.lit ? -1 : g.add; a[i + 28] = g.soft; a[i + 29] = g.pull; a[i + 30] = slotOf(pen.now);
  }
  // 한 점에서 사방으로 n개. r 처음 퍼진 거리(m), v 빠르기(본보기 크기), 위로 u0~u1
  puff(n, g, wait, x, y, z, r, v, u0 = 0, u1 = 0, k = 1) { for (let i = n + rnd() | 0; i > 0; i--) { const a = rnd() * TAU, q = Math.sqrt(rnd()) * r, c = Math.cos(a), s = Math.sin(a), w = v * S * (.4 + .6 * rnd()); this.put(g, wait, x + c * q, y, z + s * q, c * w, (u0 + (u1 - u0) * rnd()) * S, s * w, k); } }
  // 둘레를 돈다: r0에서 r1로, w 도는 빠르기(라디안/초)는 성격의 spin
  orbit(g, wait, x, y, z, r0, r1, up, k = 1, a) { this.put(g, wait, x, y, z, r0, up * S, r1, k, a); }
  // 목표로 모인다
  seek(g, wait, x, y, z, tx, ty, tz, k = 1) { this.put(g, wait, x, y, z, tx, ty, tz, k); }
}
