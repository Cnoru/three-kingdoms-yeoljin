// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 번개: 하늘에서 땅으로, 또는 땅 위를 기는 지그재그. 한 줄기가 인스턴스 하나이고 꺾이는 자리는 셰이더가 씨앗으로 정한다.
//   bolts.strike(x0,y0,z0, x1,y1,z1, { w 반폭, life, jag 꺾임, row, wait })   가지(branch)는 같은 씨앗으로 줄기의 자리를 다시 셈해 거기서 갈라진다
import * as THREE from 'three';
import { F, Pool, material, rnd, rs, rr } from './core.js';
import { VH, FH } from './glsl.js';

const N = 26, VERT = VH + /* glsl */`
attribute vec4 i0,i1,i2,i3; varying vec2 vQ; varying vec4 vB; varying float vF;
// 큰 꺾임 위에 작은 꺾임을 얹는다. 두 끝은 붙들어 둔다
vec3 path(vec3 a,vec3 b,float s,float sd,float jag){ vec3 d=b-a; float l=length(d); vec3 t=d/max(l,.01),x=normalize(cross(t,abs(t.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),y=cross(t,x); vec2 o=vec2(0.); float f=5.,k=1.;
  for(int i=0;i<3;i++){ float q=s*f,j=floor(q),u=q-j; vec2 p=vec2(h11(j*7.1+sd+float(i)*31.),h11(j*3.7+sd*1.7+float(i)*17.))-.5,r=vec2(h11((j+1.)*7.1+sd+float(i)*31.),h11((j+1.)*3.7+sd*1.7+float(i)*17.))-.5; o+=mix(p,r,u)*k; f*=2.6; k*=.46; }
  return a+d*s+(x*o.x+y*o.y)*jag*l*smoothstep(0.,.08,s)*smoothstep(1.,.90,s); }
void main(){ float t=uT-i0.w,k=t/i1.w; vQ=vec2(position.x*.5+.5,position.y); vB=vec4(0.); vF=0.; if(t<0.||k>=1.){ gl_Position=NOWHERE; return; }
  float s=vQ.x,e=.012; vec3 p,q; float w=i2.y;
  if(i3.w<0.){ p=path(i0.xyz,i1.xyz,s,i2.x,i2.z); q=path(i0.xyz,i1.xyz,min(s+e,1.),i2.x,i2.z); if(s>=1.) { q=p; p=path(i0.xyz,i1.xyz,1.-e,i2.x,i2.z); vec3 h=q; q=q+(q-p); p=h; } }
  else { vec3 o=path(i0.xyz,i1.xyz,i3.w,i2.x,i2.z),z=o+i3.xyz; p=path(o,z,s,i2.x+77.,i2.z*1.1); q=path(o,z,s+e,i2.x+77.,i2.z*1.1); w*=.55*(1.-s*.85); }
  vec3 c=normalize(cross(q-p,p-cameraPosition)); w*=mix(1.15,.8,s)*(.12+.88*smoothstep(0.,.10,s)); p+=c*vQ.y*w*4.;
  float fl=k<.12?1.:.55+.45*step(.35,h11(floor(t*34.)+i2.x)); vB=vec4(fl*(1.-smoothstep(.45,1.,k)),i2.w,i2.x,k); vF=fogAmt(p,2.); gl_Position=proj(p,1.6); }`;
const FRAG = FH + /* glsl */`varying vec2 vQ; varying vec4 vB; varying float vF;
void main(){ float y=abs(vQ.y)*4.,n=texture(uNoise,vec2(vQ.x*3.+vB.z,vQ.y*.2)).a; float co=smoothstep(1.05,.62,y),md=smoothstep(2.1,.9,y+(n-.5)*.9),ha=exp(-y*y*.30); lay(ramp(vB.y,.10),smoothstep(3.6,1.4,y+(n-.5)*1.4)*.55); lay(ramp(vB.y,.42),md*.9); lay(vec3(1.),co); L+=ramp(vB.y,.42)*ha*.85+vec3(1.)*co*1.6; show(vB.x,vF); }`;
export class Bolts {
  constructor(scene, cap = 96, order = 48) { this.pool = new Pool(cap, 4, new THREE.PlaneGeometry(2, 2, N, 1)).attach(material({ vert: VERT, frag: FRAG }), order, scene); }
  strike(x0, y0, z0, x1, y1, z1, { w = .14, life = .3, jag = .16, row = 8, wait = 0, branch = 2 } = {}) {
    const T = F.uT.value + wait, sd = rnd() * 90, l = Math.hypot(x1 - x0, y1 - y0, z1 - z0); for (let b = 0; b <= branch; b++) { const i = this.pool.next(T + life, 0), a = this.pool.a; a[i] = x0; a[i + 1] = y0; a[i + 2] = z0; a[i + 3] = T; a[i + 4] = x1; a[i + 5] = y1; a[i + 6] = z1; a[i + 7] = life; a[i + 8] = sd; a[i + 9] = w; a[i + 10] = jag; a[i + 11] = row; const m = l * rr(.16, .34); a[i + 12] = rs(m); a[i + 13] = (y1 - y0) / l * m * .8; a[i + 14] = rs(m * .6); a[i + 15] = b ? rr(.2, .8) : -1; }
  }
}
