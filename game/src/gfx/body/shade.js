// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 입체 몸의 셰이더 글. 앞의 둘은 자세 셈(그림에 적기), 나머지는 몸 · 둘레 선 · 장수를 두르는 빛 · 그림자 · 발밑 원반.
// 색의 셈은 chars/figure.js와 chars/index.js의 finish()를 그대로 옮겼다: 같은 줄이 바뀌면 여기도 바꾼다.
import { PAINT } from '../paint.js';
import { BONES, DEEP, POLE, TALL } from './data.js';

const Q = /* glsl */`
vec4 qm(vec4 a,vec4 b){ return vec4(a.w*b.xyz+b.w*a.xyz+cross(a.xyz,b.xyz),a.w*b.w-dot(a.xyz,b.xyz)); }
vec3 ro(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
vec4 nl(vec4 a,vec4 b,float k){ return normalize(mix(a,dot(a,b)<0.?-b:b,k)); }`;
export const FLAT_V = 'void main(){ gl_Position=vec4(position.xy,0.,1.); }';
// 한 사람이 uJobs의 한 줄을 쓴다(여섯 칸): 0 [앞 동작의 줄, 뒤 동작의 줄, 섞는 정도, 뼈대(0 사람 1 말)]  1 [발 돌리는 동작의 줄, 그 정도, 윗몸이 받는 몫, 태운 말의 줄(없으면 -1)]
//   2 [윗몸이 더 돈 각, 꺾인 축 x, 꺾인 축 z(길이가 각), 달릴 때 숙인 각]  3 온몸의 회전  4 [온몸을 옮긴 자리, 크기]  5 [선 자리 x, y, z, 씨앗]
// 첫째 셈: 두 동작(과 발 돌리는 동작)을 섞는다. 뼈마다 세 칸 [회전, 자리, 부모 뼈에 견준 자리]
export const BLEND = Q + /* glsl */`uniform highp sampler2D uClips,uJobs,uRig; layout(location=0) out highp vec4 o0;
vec4 rd(float row,int x,bool q){ float r=floor(row),f=row-r; int i=int(r),X=x+i/${TALL}*${BONES * 3}; i%=${TALL}; vec4 a=texelFetch(uClips,ivec2(X,i),0); if(f<.002) return a; vec4 c=texelFetch(uClips,ivec2(X,i+1),0); return q?nl(a,c,f):mix(a,c,f); }
void main(){ int x=int(gl_FragCoord.x),y=int(gl_FragCoord.y),b=x/3; bool q=x==b*3; vec4 j=texelFetch(uJobs,ivec2(0,y),0),t=texelFetch(uJobs,ivec2(1,y),0); vec4 v=rd(j.x,x,q);
  if(j.z>.002){ vec4 w=rd(j.y,x,q); v=q?nl(v,w,j.z):mix(v,w,j.z); }
  if(t.y>.002){ float up=texelFetch(uRig,ivec2(b+int(j.w+.5)*${BONES},1),0).x, k=t.y*(up>.01?t.z:1.); if(k>.002){ vec4 w=rd(t.x,x,q); v=q?nl(v,w,k):mix(v,w,k); } }
  o0=v; }`;
// 둘째 셈: 골반과 다리는 섞은 자리를 그대로, 윗몸과 목은 뿌리 쪽에서부터 뼈 길이를 지키며 이어 붙인다. 그러면서 비틀림과 꺾임을 얹고, 말에 태우고, 온몸을 돌려 세 줄짜리 행렬로 적는다.
// 맨 끝 칸에는 뼈 대신 그 사람이 받는 빛과, 그 몸에서 카메라가 보이는 쪽을 적는다: [구름 그늘, 바람, 먼 안개, 낮은 안개], 불빛, [앞, 오른쪽]. 꼭짓점마다 다시 셈하지 않게
export const COMPOSE = 'uniform vec3 uEye;\n#define cameraPosition uEye\n' + PAINT + Q + /* glsl */`uniform highp sampler2D uMix,uJobs,uRig; uniform vec3 uSeat; uniform vec2 uRider; uniform vec4 uWind; layout(location=0) out highp vec4 o0; layout(location=1) out highp vec4 o1; layout(location=2) out highp vec4 o2;
// w [이 뼈의 몫, 팔이면 1]. 숙인 각(h.w)은 등과 가슴에만 온전히 준다: 목과 머리는 들어 앞을 보고, 팔과 무기는 어깨를 따라 자리만 옮긴다
vec4 layer(vec2 w,vec4 h){ if(w.x<.001) return vec4(0.,0.,0.,1.); float a=h.x*w.x*.5; vec4 q=vec4(0.,sin(a),0.,cos(a)); vec3 B=vec3(h.y*w.x,0.,h.z*w.x-h.w*(w.y>.5?0.:w.x-max(0.,w.x-.75)*3.4)); float l=length(B); if(l>.0005) q=qm(vec4(B/l*sin(l*.5),cos(l*.5)),q); return q; }
void main(){ int b=int(gl_FragCoord.x),y=int(gl_FragCoord.y);
  if(b==${BONES}){ vec4 P=texelFetch(uJobs,ivec2(5,y),0); vec2 f=vec2(0.); f.x=1.-exp(-max(0.,distance(P.xyz,uEye)-uFog.x)*uFog.y); if(uFog.z>0.) f.y=max(0.,fogAmt(P.xyz,0.)-f.x); o0=vec4(cloudLit(P.xz),textureLod(uNoise,P.xz*.013-uWind.xz*uTime*.045+P.w*.21,0.).r,f); o1=vec4(fireLit(P.xyz+vec3(0.,1.,0.)),0.); vec4 R=texelFetch(uJobs,ivec2(3,y),0); vec3 g=ro(vec4(-R.xyz,R.w),normalize(uEye-P.xyz)); o2=vec4(g.x,g.z,0.,0.); return; }
  vec4 j=texelFetch(uJobs,ivec2(0,y),0),t=texelFetch(uJobs,ivec2(1,y),0),h=texelFetch(uJobs,ivec2(2,y),0),R=texelFetch(uJobs,ivec2(3,y),0),O=texelFetch(uJobs,ivec2(4,y),0); int off=int(j.w+.5)*${BONES};
  vec4 r0=texelFetch(uRig,ivec2(b+off,0),0); if(r0.w<.5){ o0=o1=o2=vec4(0.); return; } float w0=texelFetch(uRig,ivec2(b+off,1),0).x; vec4 q=texelFetch(uMix,ivec2(b*3,y),0); vec3 p=texelFetch(uMix,ivec2(b*3+1,y),0).xyz;
  if(w0>.001){ int n=int(r0.w+.5),was=-1; vec4 T=vec4(0.,0.,0.,1.),c=vec4(0.); for(int i=0;i<${DEEP};i++){ if(i>=n) break; if((i&3)==0) c=texelFetch(uRig,ivec2(b+off,2+(i>>2)),0); int k=int(c[i&3]+.5); vec2 w=texelFetch(uRig,ivec2(k+off,1),0).xy;
      if(w.x<.001||was<0) p=texelFetch(uMix,ivec2(k*3+1,y),0).xyz; else p+=ro(T,ro(texelFetch(uMix,ivec2(was*3,y),0),texelFetch(uMix,ivec2(k*3+2,y),0).xyz)); T=layer(w,h); was=k; } q=qm(T,q); }
  float K=O.w; if(t.w>=0.){ int m=int(t.w+.5); vec4 s=texelFetch(uMix,ivec2(6,m),0); vec3 H=texelFetch(uMix,ivec2(int(uRider.y)*3+1,y),0).xyz; K*=uRider.x; p=texelFetch(uMix,ivec2(7,m),0).xyz+ro(s,uSeat+H+(p-H)*uRider.x); q=qm(s,q); }      // 말의 등뼈(2번)에 앉힌다. uRider [말에 견주어 사람을 키운 배수(골반이 가운데), 골반 뼈]
  p=ro(R,p)*O.w+O.xyz; q=normalize(qm(R,q)); vec3 x=ro(q,vec3(1.,0.,0.))*K,u=ro(q,vec3(0.,1.,0.))*K,z=ro(q,vec3(0.,0.,1.))*K; p-=x*r0.x+u*r0.y+z*r0.z; o0=vec4(x.x,u.x,z.x,p.x); o1=vec4(x.y,u.y,z.y,p.y); o2=vec4(x.z,u.z,z.z,p.z); }`;

// ── 살을 움직이는 부분(모든 판이 함께 쓴다)
// iPos 자리와 자세 줄 · iTrs [땅 높이, 크기, 씨앗, 잠긴 깊이(m)] · iVel [천을 끄는 바람 x, y, z, 그림의 겹 + 몸이 화면 안쪽으로 뻗은 길이/10] · iMisc [밝기, 옅어짐, 번쩍임, 편(0, 1. 쓰러져 바랜 몸은 가운데로 .39까지 다가온다)]
const SKIN = /* glsl */`attribute vec4 aSm,aUv,aBone,aWt,aHang,iPos,iTrs,iVel,iTint,iGlow,iMisc; attribute vec4 aSoft;
#if defined(OFFICER)&&!defined(HORSE)
attribute vec4 iDye;
#endif
uniform highp sampler2D uP0,uP1,uP2; uniform float uUp,uTall,uPx,uPlume[2]; uniform vec4 uWind; uniform vec3 uView;
vec4 at(vec3 p){ return projectionMatrix*(viewMatrix*vec4(p,1.)); }
vec3 gHang; vec4 gAir;
#ifdef FACE
float tall(); uniform float uTop; uniform vec3 uFaceG,uFaceA,uFaceW;
#define FACE_G uFaceG
#define FACE_A uFaceA
#define FACE_W uFaceW
// 투구 술과 창날은 납작해서 어떤 쪽에서는 가는 줄 하나로만 보인다. 술은 투구 꼭지를 축으로, 날은 창대를 축으로 돌려 어디서 보아도 넓은 쪽이 보이게 한다. a, b, c는 뼈의 세 줄, FACE_G 쥔 곳, FACE_A 창의 방향, FACE_W 날의 넓은 쪽
// 술이 화면 왼쪽으로 누울지 오른쪽으로 누울지는 온몸이 보는 쪽으로 정한다(COMPOSE가 뼈 다음 칸에 적은 g: 몸에서 본 카메라의 쪽). 머리로 정하면 걸을 때 끄덕이는 대로 넘어간다. 바로 앞이나 바로 뒤를 지나는 7도 사이에 반대쪽으로 넘어간다
// 창 술은 멀어질수록 굵힌다. 그대로 두면 한두 점 너비가 되어 자루에 찍힌 흰 점선처럼 보인다
void face(int r,vec3 a,vec3 b,vec3 c,inout vec3 p,inout vec3 n,inout vec3 s,inout vec3 h){ vec3 d=a*uView.x+b*uView.y+c*uView.z;
  // 방패(fig의 white에 .25): 앞면(+x)이 카메라에서 40도 넘게 벗어나면 세로축으로 돌려 40도쯤으로 맞춘다. 바로 앞과 바로 뒤에서는, 그리고 누운 방패는 돌지 않는다. o는 shield 뼈(35)의 쉴 때 자리
  if(aSoft.w>.15&&aSoft.w<.35){ float f=atan(-d.z,d.x),g=abs(f),t=sign(f)*clamp(min(g-.7,(3.1416-g)*.86),0.,1.2)*smoothstep(.45,.85,b.y/max(length(b),1e-4)),C=cos(t),Q=sin(t); mat3 M=mat3(C,0.,-Q,0.,1.,0.,Q,0.,C); vec3 o=vec3(.0706,.8787,-.401); p=o+M*(p-o)+vec3(.20*abs(Q),0.,0.); n=M*n; s=M*s; }
  else if(aSoft.w>2.5){ vec2 g=texelFetch(uP2,ivec2(${BONES},r),0).xy; float k=g.y<0.?-1.:1.,t=atan(d.x*k,d.z*k+1e-4)*.82*smoothstep(0.,.13,abs(g.y)/max(length(g),.05)),C=cos(t),Q=sin(t); mat3 M=mat3(C,0.,-Q,0.,1.,0.,Q,0.,C); vec3 o=vec3(uTop,0.,0.); p=M*(p-o)+o; n=M*n; s=M*s; h=M*h; }
  else if(aSoft.w>.5&&aSoft.w<1.5){ vec3 g=p-FACE_G; p+=(g-FACE_A*dot(g,FACE_A))*.65*smoothstep(98.,50.,tall()); }
  else if(aSoft.w<-1.5){ vec3 w=cross(FACE_A,d); float l=length(w); w*=dot(w,FACE_W)<0.?-1.:1.; w=normalize(mix(FACE_W,w/max(l,1e-3),smoothstep(.08,.30,l))); float C=dot(w,FACE_W),Q=dot(cross(FACE_W,w),FACE_A); mat3 M=mat3(C)+(1.-C)*outerProduct(FACE_A,FACE_A)+Q*mat3(0.,FACE_A.z,-FACE_A.y,-FACE_A.z,0.,FACE_A.x,FACE_A.y,-FACE_A.x,0.); p=FACE_G+M*(p-FACE_G); n=M*n; s=M*s; } }
#endif
#if defined(OFFICER)&&!defined(HORSE)
// 관우의 머리띠: 구운 동작은 카메라가 어디 있는지 몰라 낮게 눕혀 두었다(카메라를 보고 달릴 때 정수리 위로 솟지 않게). 옆이나 뒤에서 볼 때는 그대로면 망토에 붙어 초록 너울 한 장이 되므로, 머리에 묶인 곳을 축으로 들어 올려 망토와 떼어 놓는다
//   30, 31 끈의 가운데와 끝을 무는 뼈(helmet, neck_guard). 묶인 곳과 끝의 쉴 때 자리는 moves-ride.mjs의 RB와 같다. 넘어져 누우면 들지 않는다
void ribbon(int r,inout vec3 p,inout vec3 n,inout vec3 s){ float w=0.; for(int k=0;k<4;k++){ if(aWt[k]<.002) break; int q=int(aBone[k]*255.+.5); if(q==30||q==31) w+=aWt[k]; } if(w<.01) return;
  vec4 a=texelFetch(uP0,ivec2(10,r),0),b=texelFetch(uP1,ivec2(10,r),0),c=texelFetch(uP2,ivec2(10,r),0),R=vec4(-.19,1.662,0.,1.),T=vec4(-.795,1.43,0.,1.); vec3 o=vec3(dot(a,R),dot(b,R),dot(c,R)),e=vec3(dot(texelFetch(uP0,ivec2(31,r),0),T),dot(texelFetch(uP1,ivec2(31,r),0),T),dot(texelFetch(uP2,ivec2(31,r),0),T))-o;
  vec2 g=texelFetch(uP2,ivec2(${BONES},r),0).xy; float f=g.x/max(length(g),.05),run=smoothstep(.8,5.,length(iVel.xz)),want=mix(mix(-.42,-.05,run),mix(-.16,.22,run),smoothstep(.1,.9,-f)),h=max(length(e.xz),.05);
  float k=max(0.,want-atan(e.y,h))*smoothstep(.62,.12,f)*smoothstep(.5,.85,b.y/length(vec3(a.y,b.y,c.y)))*w; vec3 x=vec3(-e.z,0.,e.x)/h; float C=cos(k),S=sin(k);
  #define TURN(v) (v*C+cross(x,v)*S+x*dot(x,v)*(1.-C))
  p-=o; p=o+TURN(p); n=TURN(n); s=TURN(s); gHang=TURN(gHang); }
#endif
// aSoft.w가 2와 3인 것(흰 깃을 쓰는 편의 털과 큰 부채 깃)은 다른 편에서, 4인 것(짧은 투구 술)은 그 편에서 한 점으로 접어 그리지 않는다
void skin(out vec3 p,out vec3 n,out vec3 s){ if(aSoft.w>1.5&&(aSoft.w>3.5)==((iMisc.w<.5?uPlume[0]:uPlume[1])>.5)){ p=vec3(0.,-60.,0.); n=s=gHang=vec3(0.,1.,0.); gAir=vec4(0.); return; } int r=int(iPos.w+.5); gAir=texelFetch(uP0,ivec2(${BONES},r),0); vec4 a=vec4(0.),b=vec4(0.),c=vec4(0.); for(int k=0;k<4;k++){ float w=aWt[k]; if(w<.002) break; ivec2 q=ivec2(int(aBone[k]*255.+.5),r); a+=texelFetch(uP0,q,0)*w; b+=texelFetch(uP1,q,0)*w; c+=texelFetch(uP2,q,0)*w; }
  vec3 P=position,N=normal,S=aSm.xyz,H=aHang.xyz;
#ifdef FACE
  face(r,a.xyz,b.xyz,c.xyz,P,N,S,H);
#endif
  vec4 v=vec4(P,1.); p=vec3(dot(a,v),dot(b,v),dot(c,v)); n=vec3(dot(a.xyz,N),dot(b.xyz,N),dot(c.xyz,N)); s=vec3(dot(a.xyz,S),dot(b.xyz,S),dot(c.xyz,S)); gHang=vec3(dot(a.xyz,H),dot(b.xyz,H),dot(c.xyz,H));
#if defined(OFFICER)&&!defined(HORSE)
  ribbon(r,p,n,s);
#endif
}
// 천: 뼈가 놓은 쪽(gHang)에서 바람 부는 쪽으로 휘고, 길이는 그대로 둔 채 물결친다. 이미 바람을 타고 뻗은 천은 더 밀리지 않는다. fold는 주름의 밝고 어두운 띠
vec3 blow(vec3 p,out float fold){ float L=aSoft.z*iTrs.y; fold=0.; if(L<.004) return vec3(0.); float e=aSoft.y,ph=iTrs.z*41.+dot(position.zy,vec2(3.1,1.7)),g=gAir.y;
  vec3 f=iVel.xyz+uWind.xyz*(.35+1.3*g); float q=length(f.xz); vec2 d=f.xz/max(q,1e-3);
#ifdef INWARD
  if(aSoft.w<.5){ vec2 o=p.xz/max(length(p.xz),.02); float in_=max(0.,-dot(d,o)); q*=1.-.82*in_; e*=1.-.5*in_; } else q*=1.25;      // 몸 쪽으로 미는 바람은 천을 몸속으로 밀지 않는다. 투구 깃과 창 술은 몸에서 떨어져 있으므로 바람대로 눕는다
#endif
  vec3 D=gHang/max(length(gHang),1e-4),T=normalize(D+(vec3(d.x*q,0.,d.y*q)+vec3(0.,iVel.y,0.))*.088*(.5+.7*aSoft.y)); float w=4.4+q*.75,k1=e*3.4+ph*.30,a=L*e*(.016+.060*min(1.,q/8.))*uWind.w,s1=sin(uTime*w-k1),s2=sin(uTime*w*1.63-k1*1.7+ph*.7); fold=uWind.w*e*(cos(uTime*w-k1)*.7+cos(uTime*w*1.63-k1*1.9+ph)*.45)*min(1.,.35+q/6.);
  return (T-D)*L+vec3(-d.y,0.,d.x)*(s1+.4*s2)*a+vec3(0.,s2*a*.5,0.); }
#ifdef OFFICER
float gone(){ return 0.; }      // 장수는 바래지 않는다. 그 칸에는 둘레 빛의 판에서 쓸 칸(0~3)이 온다
#else
float gone(){ return min(iMisc.w,1.-iMisc.w)*2.55; }      // 쓰러져 바랜 정도
#endif
// 사람마다 화면에서 보이는 키(점, 1440 기준)
float tall(){ return iTrs.y*uTall*uPx/distance(cameraPosition,iPos.xyz)*1440./uRes.y; }
// 발끝 0, 투구 1. 병사는 쉴 때 자세의 높이를 쓴다: 쓰러져 누운 몸이 온통 발치처럼 어두워지지 않게
#ifdef OFFICER
float high(vec3 p){ return p.y/(iTrs.y*uTall); }
#else
float high(vec3 p){ return max(p.y/(iTrs.y*uTall),position.y/uTall*.92); }
#endif
// 무기인가. 선을 두르지 않는 작은 조각은 1(data.js)
bool ARM(){ return abs(aHang.w-${(POLE/127).toFixed(4)})<.006||abs(aHang.w-.0079)<.003; }
void pull(vec3 w,float m){ vec4 q=at(w+normalize(cameraPosition-w)*m); gl_Position.z=q.z/q.w*gl_Position.w; }
#ifdef OFFICER
float PULL(){ return iTrs.w>.01?.2:.9; }
#else
float PULL(){ return .16; }
#endif
`;
// 발치는 어둡고 어깨는 밝다(figure.js의 vLit과 같은 셈). foggy는 paint.js의 fogAmt와 같다. team은 편(0, 1)에, 희게 그릴 술이면 2를 더한 값
const LIGHT = /* glsl */`vec3 lightAt(float u){ float up=smoothstep(-.02,.62,u); return mix(uAmbBot*.84,uAmbTop*.98+uAmbBot*.14,up)+uSunCol*.74*gAir.x*mix(.56,1.,up)+texelFetch(uP1,ivec2(${BONES},int(iPos.w+.5)),0).xyz*(1.1-.35*up); }
float foggy(float above){ return clamp(gAir.z+gAir.w*exp(-above*.5),0.,.94); }
float side(){ return iMisc.w<.5?2.*step(.5,aSoft.w*uPlume[0]):1.+2.*step(.5,aSoft.w*uPlume[1]); }
`;
// 꼭짓점에서 점으로 넘기는 값이 많을수록 느리다(멀리 있는 작은 몸도). 사람마다 같은 값은 묶어서 flat으로 넘기고 점에서 푼다
//   vP [쉴 때의 자리, 1 창 술 2 흰 털 3 부채 깃 4 짧은 투구 술 0 몸 -1 무기]   vW 세계의 자리   vOne [그림의 겹 + 바랜 정도의 절반, 작게 보이는 정도(병사만), 물에 잠긴 깊이, 선 자리의 높이]   vBits 물든 색, 빛, [밝기, 옅어짐, 번쩍임, 편]을 한 값씩에
export const BODY_V = SKIN + LIGHT + /* glsl */`varying vec4 vUv,vP,vK; varying vec3 vN,vW,vLit; flat varying vec4 vOne; flat varying uvec4 vBits;
uint shut(vec4 c){ uvec4 b=uvec4(c*255.+.5); return b.x|(b.y<<8)|(b.z<<16)|(b.w<<24); }
void main(){ vec3 p,n,s; skin(p,n,s); float fold; p+=blow(p,fold); vec3 w=iPos.xyz+vec3(p.x,p.y*uUp,p.z); gl_Position=at(w); pull(w,PULL()); float u=high(p);
  vUv=aUv; vN=n; vP=vec4(position,aSoft.w<.5&&ARM()?-1.:aSoft.w); vW=w; vK=vec4(aSoft.x,u,fold,foggy(max(0.,p.y))); vLit=lightAt(u); vOne=vec4(floor(iVel.w+.01)+gone()*.5,0.,iTrs.w,iPos.y); vBits=uvec4(shut(iTint),shut(iGlow),shut(vec4(iMisc.xyz,side()/255.)),0u);
#if defined(OFFICER)&&!defined(HORSE)
  vBits.w=shut(iDye);
#endif
#ifndef OFFICER
  vOne.y=smoothstep(122.,76.,tall());
#endif
}`;
// 물에 잠긴 몸(그림판의 finish()와 같은 셈). vSea.y 잠긴 깊이
const SEA = /* glsl */`float seaAt(){ return vSea.x+(texture(uNoise,vec2(vSea.z*.21+uTime*.05,vSea.w*.21)).r-.5)*.34+.045*sin(vSea.z*3.4+uTime*3.1); }
vec3 seaCol(vec3 col,float dive,float still){ float L=dot(uAmbTop,vec3(.3,.55,.15))*1.1+dot(uSunCol,vec3(.3,.55,.15))*.42,line=smoothstep(.13,.05,abs(dive-.05)); col=mix(col,vec3(.10,.24,.34)*L,smoothstep(.34,-.06,dive)*.82); return mix(col,vec3(.86,.95,1.)*L,line*(1.-.92*still)*(.35+.5*texture(uNoise,vec2(vSea.z*.5-uTime*.11,uTime*.06)).g)); }      // still 쓰러져 누운 정도: 거품 줄은 물살을 가르는 다리에 이는 것이다. 떠 있는 몸에 두르면 흰 테두리처럼 보인다
`;
// 그림의 색에 편의 색과 사람마다의 밝기, 물든 색을 입힌다(figure.js와 같은 셈). up 발끝에서의 높이(키가 1), M iMisc, T iTint
// 둘째 물들임(나눠 쓰는 몸): 짙은 파랑 천(#1f46c8 둘레)을 장수마다의 빛깔 vDye로. 붉은 천과 같은 셈에서 붉은 칸과 푸른 칸을 바꾼 것이다. vDye.rgb는 빛깔의 제곱근, vDye.a가 0이면 그림 그대로
const AZURE = /* glsl */`uniform float uDye2; float azure(vec3 s,float b){ float d=max(s.b-min(s.r,s.g),1e-3),S=d/max(s.b,1e-3),k=(s.g-s.r)/d*60.; return smoothstep(40.,30.,k)*smoothstep(-36.,-26.,k)*smoothstep(.34,.48,S)*smoothstep(.003,.014,b)*step(max(s.r,s.g),s.b); }
`;
const DYE = /* glsl */`uniform vec3 uTeamCol[2],uSteel[2]; uniform float uDye,uPlume[2]; float gPaint,gCloth;      // gPaint 그림에 칠해진 밝기(0~1): 빛의 경계가 칠을 따라가게 한다. gCloth 편의 색으로 물든 천
vec3 dye(vec3 c,float up,vec4 M,vec4 T,out float lum){ vec3 s=sqrt(max(c,vec3(0.))); float b0=c.b; float lo0=min(s.g,s.b),d0=max(s.r-lo0,1e-3),S=d0/max(s.r,1e-3),k=(s.g-s.b)/d0*60.+max(0.,.78-S)*30.,m=smoothstep(16.5,12.,k)*smoothstep(-30.,-18.,k)*smoothstep(.3,.44,S)*smoothstep(.003,.014,c.r)*step(max(s.g,s.b),s.r);      // 붉은 천만 고른다
  gCloth=m; bool white=M.w>1.5,us=mod(M.w,2.)<.5; float pale=us?uPlume[0]:uPlume[1];      // pale 흰 깃과 밝은 쇠를 쓰는 편(유비)인가
  vec3 team=us?uTeamCol[0]:uTeamCol[1]; float v=c.r*uDye; c=mix(c,white?mix(vec3(.17,.125,.085),vec3(.78,.715,.60),smoothstep(.08+.20*vFar.x,.92,v)):team*(v<1.?pow(v,1.8+vFar.x*FOLD*mix(.35,1.,pale)):1.+.35*(v-1.))*.66+(team*.3+.07)*smoothstep(.95,1.8,v),m);
#if defined(OFFICER)&&!defined(HORSE)
  if(vDye.a>.5){ float n=azure(s,b0); if(n>.004){ vec3 D=vDye.rgb*vDye.rgb; D=mix(vec3(dot(D,vec3(.3,.55,.15))),D,.80); float w=b0*uDye2; c=mix(c,D*(w<1.?pow(w,1.45):1.+.35*(w-1.))*DYEK+(D*.3+.03)*smoothstep(.95,1.8,w),n); if(n>m){ m=n; v=w; } gCloth=max(gCloth,n); } }
#endif
  float hi=max(max(c.r,c.g),c.b),lo=min(min(c.r,c.g),c.b),l0=dot(c,vec3(.3,.55,.15)); gPaint=mix(smoothstep(.0,.34,l0),smoothstep(.05,1.15,v),m); c*=1.+.85*exp(-l0*9.);
#ifdef WASH
  // 갑옷 빛깔: 유비 쪽은 밝은 쇠, 나머지는 짙은 갈색이 도는 쇠. 입체는 볕 받는 면이 넓어, 그림판과 같은 값을 곱하면 허옇게 뜨고 거기에 편의 색이 비쳐 회보라가 된다. 그래서 나머지 편은 한 번 더 곱해(판 사이의 틈은 IRON0, 볕 받는 판은 IRON1) 그림판에서 잰 색에 맞추고, 편의 색은 조금만 비친다. 창날은 어느 편이나 밝은 쇠다
  vec3 iron=us?uSteel[0]:uSteel[1]; iron=vP.w<-.5?mix(iron,vec3(1.02,1.02,1.06),.65):iron*mix(mix(IRON0,IRON1,smoothstep(.03,.20,l0)),vec3(1.),pale); c*=mix(vec3(1.),iron,(1.-m)*smoothstep(.50,.30,(hi-lo)/max(hi,.001))); l0=dot(c,vec3(.3,.55,.15));
  vec3 th=team/max(max(max(team.r,team.g),team.b),.01); c=mix(c,(l0*1.5+.012)*mix(vec3(.62),th,.75),(1.-m)*mix(.10,.34,pale)*smoothstep(.72,.3,(hi-lo)/max(hi,.001))*smoothstep(.42,.16,l0));
#endif
#ifdef HORSE
  float lh=dot(c,vec3(.3,.55,.15)); c*=1.+(1.-m)*(.030+.35*lh*exp(-lh*6.))/max(lh,.012);      // 말 털은 어둡게 칠해져 있어 전장에서 온통 검게 뭉친다. 어두운 데만 그림판의 말만큼 올린다
  if(T.a>.01) c=mix(c,T.rgb*3.*dot(c,vec3(.3,.55,.15)),T.a*(1.-m));      // 같은 말을 나눠 쓰는 장수의 말 빛깔
#endif
#ifdef OFFICER
  c*=.82+.42*M.x;
#else
  c*=mix(.62-.12*vFar.x,1.07,smoothstep(.02,.66,up)); c*=.72+.62*M.x;
#endif
  lum=dot(c,vec3(.3,.55,.15));
#ifndef HORSE
  c=mix(c,T.rgb*(lum*1.7+.1),T.a);
#endif
  return c; }
// 쓰러져 흙먼지를 뒤집어쓴 몸: 빛깔이 빠지고 어두워지며 흙빛이 돈다. 밝던 곳(흰 깃, 쇠)일수록 더 가라앉는다
// 물든 천은 빛깔을 덜 빼고 더 어둡게 누른다(많이 빼면 파랑이 옅은 회보라로 떠서 땅과 섞인다). 갑옷은 판과 틈의 밝기 차를 줄인다(그대로면 멀리서 그물처럼 보인다)
vec3 dusty(vec3 c,float k){ float l=dot(c,vec3(.36,.48,.16)); vec3 d=mix(c,l*vec3(1.30,1.,.70),mix(.60,.34,gCloth))*mix(mix(.74,.46,smoothstep(.05,.45,l)),.40,gCloth); d*=mix(mix(l,.075,.55)/max(l,.012),1.,gCloth); return mix(c,d+vec3(.012,.008,.004),k); }
// 작게 보일 때는 투구와 깃과 창끝, 얼굴과 팔의 볕 받은 살을 밝힌다: 멀리서도 한 사람 한 사람이 읽힌다. 쇠는 밝은 데만 밝히고 어두운 데는 조금 더 눌러 두 빛으로 나눈다. 흰 깃은 이미 밝으므로 그대로
// 창대는 두세 점 너비라 둘레의 어두운 선과 섞여 풀빛으로 죽는다. 그림판의 창대만큼 붉고 밝게 올린다
vec3 lift(vec3 c,float lum){ float hi=max(max(c.r,c.g),c.b),S=1.-min(min(c.r,c.g),c.b)/max(hi,.001); return mix(vec3(1.),vec3(1.38,1.10,1.12),vP.w<-.5?vFar.x*smoothstep(.40,.55,S):0.)*(1.+LIFT*vFar.y*(vP.w>.5?(vMisc.w>1.5?.0:.8):smoothstep(.46,.28,S)*(1.45*smoothstep(.07,.26,lum)-.35))+LIFT*vFar.z*(1.-gCloth)*smoothstep(.40,.52,S)*smoothstep(.05,.13,lum)); }
vec3 flashed(vec3 col,float lum,float k){ return mix(col,col*2.2+vec3(1.20,1.10,.92)*(.03+.27*smoothstep(.012,.13,lum)),min(k,.92)); }
`;
// seen 옅어지는 몸이 그 점에 보이는 정도. 쓰러진 몸은 비치지 않게 두고(비치면 갑옷의 격자만 그물처럼 남는다) 땅이나 물 밑으로 가라앉혀 없앤다(crowd.js). 다 가라앉을 무렵에만 지운다
const GHOST = /* glsl */`float seen(float fade,float down){ return mix(clamp(fade+(dither8(gl_FragCoord.xy)-.5)*.25,0.,1.),smoothstep(.0,.10,fade),step(.5,down)); }
#ifdef OFFICER
// 옅은 몸(잔상)은 본체와 그 둘레 빛의 자리를 비켜 그린다. 본체와 같은 깊이에 있어, 그대로 두면 빛을 가린다
uniform sampler2D uRing; void clear(float fade){ if(fade>.6) return; float e=0.; for(int i=0;i<8;i++){ float a=float(i)*.7854; vec4 c=textureLod(uRing,(gl_FragCoord.xy+vec2(cos(a),sin(a))*uRes.y*.0034)/uRes,0.); e=max(e,max(max(c.r,c.g),max(c.b,c.a))); } if(e>.4) discard; }
#endif
`;
export const BODY_F = GHOST + /* glsl */`uniform sampler2DArray uMap; uniform vec3 uKey; varying vec4 vUv,vP,vK; varying vec3 vN,vW,vLit; flat varying vec4 vOne; flat varying uvec4 vBits; vec4 vSea,vTint,vGlow,vMisc,vDye; vec3 vFar,vV; float vLay,vGone;      // vFar [작게 보이는 정도, 거기에 투구 · 깃 · 무기인 정도를 곱한 값, 얼굴 높이거나 팔뚝 자리(쉬는 자세에서 몸통 옆)인 정도를 곱한 값]
${SEA}${AZURE}${DYE}
vec4 open(uint b){ return vec4((uvec4(b)>>uvec4(0u,8u,16u,24u))&255u)/255.; }
void main(){ vLay=floor(vOne.x); vGone=(vOne.x-vLay)*2.; vTint=open(vBits.x); vGlow=open(vBits.y); vMisc=open(vBits.z); vDye=open(vBits.w); vMisc.w=floor(vMisc.w*255.+.5); vV=cameraPosition-vW; vSea=vec4(vW.y-vOne.w-vOne.z,vOne.z,vW.xz);
  vFar=vOne.y*vec3(1.,abs(abs(vP.w)-1.)<.4?1.:smoothstep(1.58,1.64,vP.y),vP.w<-.5||vP.w>.15&&vP.w<.35?0.:max(.8*smoothstep(1.44,1.49,vP.y),1.25*smoothstep(.245,.28,abs(vP.z))*step(.79,vP.y)));
#ifdef OFFICER
  clear(vMisc.y);
#endif
  vec4 t=texture(uMap,vec3(vUv.xy,vLay),BIAS); if(vK.x>.004) t=mix(t,texture(uMap,vec3(vUv.zw,vLay),BIAS),vK.x); float a=clamp((t.a-.5)/max(fwidth(t.a),.01)+.5,0.,1.),dive=0.,lum; if(vSea.y>.01){ dive=seaAt(); a*=smoothstep(-.62,-.10,dive); }
  if(vMisc.y<.985) a*=seen(vMisc.y,vGone); if(a<.03) discard; vec3 c=dye(t.rgb/max(t.a,.02),vK.y,vMisc,vTint,lum); if(vFar.x>.01) c*=lift(c,lum); if(vGone>.004) c=dusty(c,vGone*.5);
  // 붓으로 나누어 칠한 빛: 네 단계이고 경계는 몸에 붙은 붓결을 따라 흔들린다. 그림에 이미 그늘이 있으므로 가볍게 얹는다
  vec3 N=normalize(vN); float back=gl_FrontFacing||vP.w>.5?1.:-1.; N*=back; vec3 V=normalize(vV); vec2 bp=vec2(vP.x*2.3+abs(vP.z)*1.9,vP.y*.62+vP.z*.23); float br=texture(uNoise,bp).r*.5+texture(uNoise,bp*2.9+.37).g*.35+texture(uNoise,bp*8.3+.71).b*.15,d=dot(N,uKey)*.5+.5+(br-.5)*mix(.34,.16,vFar.x)+(gPaint-.5)*.24+vK.z*.10;
  if(vP.w>.5&&vMisc.w>1.5) d=mix(d,.82,.5);      // 흰 깃과 털과 술은 빛이 비쳐 들어 그늘이 옅다
  float s0=smoothstep(.34,.43,d),s1=smoothstep(.55,.65,d),s2=smoothstep(.86,.98,d); vec3 form=mix(mix(mix(SHADE0,SHADE1,s0),vec3(.98,.965,.94),s1),SHADE3,s2); form*=back>0.?1.:.60; form=mix(form,form*form*1.08,vFar.x*APART); form*=.92+.16*br;
  float st=texture(uNoise,vec2(bp.x*5.3,bp.y*2.1)+.19).g; form*=1.+gCloth*((st-.5)*WEAVE+(br-.5)*WEAVE*.8)*(1.-.7*vFar.x);      // 물든 넓은 천은 밋밋해 보이므로 붓 자국을 더 짙게
  vec3 col=moonlit(c,vLit*form); float fr=1.-max(dot(N,V),0.),rim=smoothstep(.80,1.02,fr+(br-.5)*.30)*smoothstep(.10,.5,dot(N,uSunDir))*smoothstep(.1,.5,vK.y); col+=uSunCol*rim*(1.-vGone*.8)*(vec3(.050,.036,.018)+c*.26);      // 햇빛이 스치는 어깨와 등
#ifndef OFFICER
  float edge=smoothstep(-.02,-.13,vP.x)*step(-.5,vP.w)*smoothstep(.78,1.06,vP.y)*smoothstep(.62,.92,fr+(br-.5)*.28)*smoothstep(-.45,.15,N.y)*(vP.w>2.5&&vP.w<3.5?.40:1.); col=mix(col,uSunCol*vec3(.80,.56,.27)*(.62+.5*br),edge*.85*(1.-vGone));      // 등과 투구 술의 뒤쪽 가장자리에 칠한 금빛 테(그림판의 병사는 어느 쪽을 보든 등에 이 테가 있다)
#endif
#ifdef DBG
  gl_FragColor=vec4(DBG<1.5?form*.6:DBG<2.5?N*.5+.5:DBG<3.5?vec3(rim):DBG<4.5?vLit*.5:c,1.); return;
#endif
  float gk=vGlow.a;
#ifdef OFFICER
  gk=max(0.,gk-.3)*1.43;
#endif
  if(gk>.01) col+=vGlow.rgb*gk*(fr*fr*fr*1.1+.05+lum*.6);
  col=flashed(col,lum,vMisc.z); if(vSea.y>.01) col=seaCol(col,dive,vGone); col=mix(col,uFogCol,vK.w*.9); gl_FragColor=vec4(col,a); }`;

// 둘레 선: 고른 결을 따라 화면에서 몇 점 넓힌 몸을 조금 뒤에 깐다. 홑겹 천도 둘러진다
// 해 쪽(왼쪽 위)으로는 금빛 테의 굵기만큼 먼저 나아간다. uSun은 화면에서 해가 있는 쪽
const HULL = /* glsl */`uniform vec2 uSun; vec2 away(vec3 s){ vec4 q=projectionMatrix*(viewMatrix*vec4(s,0.)); vec2 d=q.xy*uRes; return d/max(length(d),1e-4); }
float px(float v){ return max(v*uRes.y/1440.,min(v,1.2)); }      // 1440 기준의 점을 이 화면의 점으로. 한 점보다 가는 선은 점선처럼 끊겨 보이므로 그 아래로는 줄이지 않는다
// 등 쪽의 테(병사만): 그림판의 병사는 해가 어디에 있든 등과 망토, 투구 술의 뒤쪽에 금빛 테가 칠해져 있다. 해 쪽보다 약하게 넣는다
#ifdef OFFICER
float rear(){ return 0.; }
#else
float rear(){ return smoothstep(.10,.60,-aSm.x)*smoothstep(.55,.95,position.y)*(aSoft.w>.5||aSoft.y>.01?1.:.6); }
#endif
bool POLES(){ return ARM()&&aSoft.w<.5; }      // 창대와 날(술은 뺀다)
#ifdef OFFICER
float airy(){ return 1.; }
#else
float airy(){ return aSoft.w>.5&&(iMisc.w<.5?uPlume[0]:uPlume[1])>.5?.0:1.; }      // 흰 깃과 털과 술에는 금빛 테를 두르지 않는다: 깃 사이의 틈을 크림빛으로 메워 솜뭉치가 된다. 테가 없으면 짙은 선이 틈에 들어 깃이 갈라져 보인다
#endif
float sunny(vec2 d,float u,float h){ return max(smoothstep(.12,.46,dot(d,uSun))*smoothstep(.10,.30,u),.85*rear())*clamp(RIMW+h*.0046,RIMW+.55,2.4)*step(.01,aHang.w)*mix(.6,1.,aHang.w)*airy(); }      // 해 쪽 테의 폭. 고르게 두고, 얼마나 금빛인가(shine)만 붓결을 따라 바뀐다
float shine(vec2 d,float u){ return (1.-gone())*max(smoothstep(.36,.92,dot(d,uSun))*smoothstep(.14,.48,u),.80*rear())*smoothstep(RIMN,RIMN+.32,textureLod(uNoise,position.xy*.9+position.zz*.7+iTrs.z,0.).g)*min(1.,aHang.w*1.3); }
float inked(float h,float e){ return (mix(1.35,1.75,smoothstep(60.,190.,h))+max(0.,h-190.)*.002)*e*step(.01,aHang.w)*(POLES()?mix(.62,.90,smoothstep(70.,170.,h)):1.); }      // 둘레 선의 굵기(점, 1440 기준). 창대는 두세 점 너비라 멀리서는 더 가늘게 두른다
void grow(vec3 w,vec2 d,float px){ gl_Position=at(w); gl_Position.xy+=d*px*2./uRes*gl_Position.w; }
// 카메라를 마주 보는 면은 부풀리지 않는다(넓게 비스듬한 면에서 부푼 껍질이 몸 앞으로 나와 얼룩이 된다). 반환 [부풀리는 정도, 뒤로 물리는 깊이(부푼 1m마다)]
float inner(){ return INNER*(1.+2.2*aSoft.y)*iTrs.y; }      // 껍질을 이만큼 뒤에 둔다: 이보다 얕은 주름에는 테와 선이 생기지 않는다. 펄럭이는 천일수록 깊게
vec2 turned(vec3 w,vec3 s){ float c=max(0.,dot(normalize(s),normalize(cameraPosition-w))); return vec2(1.-smoothstep(.38,.80,c),min(5.,sqrt(max(0.,1.-c*c))/max(c,.18))); }
`;
const INK = /* glsl */`uniform vec3 uTeamCol[2]; vec3 ink(float u){ float k=POLES()?0.:1.; return ((iMisc.w<.5?uTeamCol[0]:uTeamCol[1])*TEAM*(1.-gone())*k+vec3(.021,.012,.007)*(1.+gone()+(1.-k)*.7))*(.35+lightAt(u)); }      // 창대의 선은 편의 색이 아니라 짙은 갈색: 남색 선을 두르면 멀리서 나무색이 묻힌다
`;
export const LINE_V = SKIN + LIGHT + HULL + INK + /* glsl */`varying vec4 vC; varying vec4 vSea; varying vec3 vUvL; varying vec2 vFade;
void main(){ vec3 p,n,s; skin(p,n,s); float fold,h=tall(),R=1440./uRes.y; p+=blow(p,fold); vec3 w=iPos.xyz+vec3(p.x,p.y*uUp,p.z); float e=aSm.w*2.,u=high(p); vec2 d=away(s),f=turned(w,s); float g=px(sunny(d,u,h)*min(1.,e)),k=px(inked(h,e)); grow(w,d,(k+g)*f.x); k*=R; g*=R; pull(w,PULL()-inner()-.008*iTrs.y-(k*f.y+g*5.4)*f.x*iTrs.y*uTall/h); if(e<.02) gl_Position=vec4(2.,2.,2.,1.);
  vC=vec4(ink(u),foggy(max(0.,p.y))*.9); vC.rgb=mix(vC.rgb,vC.rgb*2.2+.12,iMisc.z*.6); vUvL=vec3(aUv.xy,floor(iVel.w+.01)); vFade=vec2(iMisc.y,gone()); vSea=vec4(p.y*uUp-iTrs.w,iTrs.w,w.x,w.z); }`;
export const LINE_F = GHOST + /* glsl */`uniform sampler2DArray uMap; varying vec4 vC,vSea; varying vec3 vUvL; varying vec2 vFade; ${SEA}
void main(){ float a=1.,dive=0.;
#ifdef OFFICER
  clear(vFade.x);
#endif
  if(texture(uMap,vUvL).a<.35) discard; if(vSea.y>.01){ dive=seaAt(); a*=smoothstep(-.62,-.10,dive); } if(vFade.x<.985) a*=seen(vFade.x,vFade.y); if(a<.03) discard; vec3 c=vC.rgb; if(vSea.y>.01) c=seaCol(c,dive,vFade.y); gl_FragColor=vec4(mix(c,uFogCol,vC.a),a); }`;
// 금빛 테: 해 쪽으로만 한두 점 넓힌 몸을 몸과 둘레 선 사이에 깐다. 모난 몸에서도 굵기가 고르고, 팔과 몸통이 겹치는 안쪽에도 생긴다. 천의 색이 무엇이든 크림빛 도는 금빛이고, 붓이 지나간 결대로 짙고 옅다
export const RIM_V = SKIN + LIGHT + HULL + INK + /* glsl */`varying vec4 vC; varying vec4 vSea; varying vec3 vUvL; varying vec2 vFade;
void main(){ vec3 p,n,s; skin(p,n,s); float fold,h=tall(); p+=blow(p,fold); vec3 w=iPos.xyz+vec3(p.x,p.y*uUp,p.z); float e=min(1.,aSm.w*2.),u=high(p); vec2 d=away(s),f=turned(w,s); float g=px(sunny(d,u,h)*e)*f.x; grow(w,d,g); pull(w,PULL()-inner()-g*1440./uRes.y*f.y*iTrs.y*uTall/h); if(e<.02) gl_Position=vec4(2.,2.,2.,1.);
  vC=vec4(mix(ink(u),uSunCol*vec3(.80,.56,.27)*RIM*mix(.72,1.,gAir.x),shine(d,u)),foggy(max(0.,p.y))*.9); vC.rgb=mix(vC.rgb,vC.rgb*2.2+vec3(.36,.33,.28),iMisc.z*.9); vUvL=vec3(aUv.xy,floor(iVel.w+.01)); vFade=vec2(iMisc.y,gone()); vSea=vec4(p.y*uUp-iTrs.w,iTrs.w,w.x,w.z); }`;
export const RIM_F = LINE_F.replace('vec3 c=vC.rgb;', 'vec3 c=vC.rgb*mix(vec3(.88,.60,.42),vec3(1.),smoothstep(.30,.52,texture(uNoise,vUvL.xy*vec2(7.,5.)).r));');
// 싸우는 장수를 두르는 빛. 장수만(말과 무기까지, 둘레 선만큼 넓혀) 절반 크기의 판에 찍고(GLOW), 장수마다 네모 한 장을 그 뒤에 깔아 판을 둘레로 번지게 읽는다(RING).
// 그래서 갈기와 꼬리와 수염까지 고른 굵기로 끊기지 않고 이어진다. 겹쳐 선 장수끼리 섞이지 않게 네 칸(RGBA)을 나눠 쓴다(crowd.js의 who)
export const GLOW_V = SKIN + HULL + /* glsl */`flat varying vec4 vCh; varying vec4 vUvL;
void main(){ vec3 p,n,s; skin(p,n,s); float fold; p+=blow(p,fold); vec3 w=iPos.xyz+vec3(p.x,p.y*uUp,p.z); float h=tall(),e=aSm.w*2.; grow(w,away(s),px(inked(h,e))+px(sunny(away(s),high(p),h)*min(1.,e))); int c=int(min(iMisc.w,1.-iMisc.w)*63.75+.5); vCh=vec4(c==0,c==1,c==2,c==3); vUvL=vec4(aUv.xy,floor(iVel.w+.01),iTrs.w>.01?p.y*uUp-iTrs.w:1.); if(iGlow.a<.01||iMisc.y<.6) gl_Position=vec4(2.,2.,2.,1.); }`;
export const GLOW_F = /* glsl */`uniform sampler2DArray uMap; flat varying vec4 vCh; varying vec4 vUvL; void main(){ if(texture(uMap,vUvL.xyz,.5).a<.35) discard; gl_FragColor=vCh*(vUvL.w<-.05?.35:1.); }`;      // 물에 잠긴 데는 옅게(.35) 찍어 RING이 두르지 않게 한다
// 네모는 몸 뒤의 한 평면에 서고, 그 평면이 땅에 묻히는 아래쪽은 땅에 눕는다(발굽 둘레에서 빛이 땅에 가려지지 않게). iA [x, y, z, 땅 높이], iB [크기, 몸이 화면 안쪽으로 뻗은 길이/10, 칸, 빛의 세기], position [옆, 줄(0 아래, 1 땅과 만나는 곳, 2 위)]
export const RING_V = /* glsl */`attribute vec4 iA,iB; attribute vec3 iC; uniform vec3 uView; uniform float uPx; flat varying vec4 vCh; flat varying vec4 vC;
vec3 at(vec3 p){ vec4 q=projectionMatrix*(viewMatrix*vec4(p,1.)); return q.xyz/q.w; }
void main(){ vec3 P=iA.xyz+vec3(0.,1.6,0.)-uView*iB.y*10.,F=-normalize(vec3(uView.x,0.,uView.z)),B=vec3(iA.x,iA.w+.25,iA.z),q=at(P); float m=2.*uPx*iB.x/1.56/distance(cameraPosition,iA.xyz)/uRes.y,flat_=max(.2,length(uView.xz)); vec3 g=at(B+F*(dot(B-P,uView)/flat_)),z=at(B-F*5.*iB.x);
  q.x=at(iA.xyz).x+position.x*m*7.6*uRes.y/uRes.x; if(position.y>1.5) q.y+=7.6*m; else if(position.y>.5) q.y=g.y; else q.yz=z.yz; gl_Position=vec4(q,1.); int c=int(iB.z+.5); vCh=vec4(c==0,c==1,c==2,c==3); vC=vec4(iC*1.5,(2.2+2.0*smoothstep(.3,.9,iB.w))/1080.*uRes.y*(fract(iB.z)>.1?-1.:1.)); }`;
export const RING_F = /* glsl */`const float GAP=1.7; uniform sampler2D uRing; flat varying vec4 vCh; flat varying vec4 vC; float on(vec2 o){ return dot(textureLod(uRing,(gl_FragCoord.xy+o)/uRes,0.),vCh); }
void main(){ bool wet=vC.w<0.; if(wet){ float m=1.,M=0.; for(int i=0;i<4;i++){ float k=on(vec2(i<2?i*4-2:0,i<2?0:i*4-10)); m=min(m,k); M=max(M,k); } if(m>.2&&M<.5) discard; }      // 물에 잠긴 다리 위에는 그리지 않는다
  float R=abs(vC.w),e=0.,far=0.,low=1.,gap=0.; for(int i=0;i<8;i++){ float a=float(i)*.3927; vec2 o=vec2(cos(a),sin(a))*R; e=max(e,max(on(o),on(-o))); gap=max(gap,min(on(o*GAP),on(-o*GAP))); if((i&1)==0){ float k=on(o*.5),l=on(-o*.5); e=max(e,max(k,l)); low=min(low,min(k,l)); far+=(on(o*3.6)+on(o*-3.6))*.125; } }
  float a=(wet?smoothstep(.42,.75,e):smoothstep(.15,.65,e))*(1.-smoothstep(.56,.78,far))*(1.-.9*smoothstep(.25,.75,gap)); if(a<.12||low>.97) discard; gl_FragColor=vec4(vC.rgb,a); }`;      // 바깥 윤곽만 따라간다: 둘레가 거의 다 몸인 자리와, 마주 보는 양쪽이 다 몸인 좁은 틈(다리 사이, 배 밑, 창과 몸 사이)에는 두르지 않는다. 채우면 노란 얼룩이 된다
// 땅에 눕힌 그림자. 가는 자루(무기)의 그림자는 옅고, 땅에서 높을수록 더 옅다: 세워 든 창이 줄줄이 늘어서면 땅이 빗금으로 덮인다. 몸도 머리 쪽으로 갈수록 조금 옅어진다
export const SHADE_V = SKIN + /* glsl */`varying float vA;
#ifdef OFFICER
const vec3 CAST=vec3(.85,.60,.92);
#else
const vec3 CAST=vec3(.50,.0,.86);
#endif
void main(){ vec3 p,n,s; skin(p,n,s); float fold; p+=blow(p,fold); float h=max(0.,p.y+iPos.y-iTrs.x); vec2 g=iPos.xz+p.xz+uShadow*h; vA=iMisc.y*(ARM()?mix(CAST.x,CAST.y,smoothstep(.1,1.5,h)):mix(1.,CAST.z,smoothstep(.7,2.1,h))); gl_Position=at(vec3(g.x,iTrs.x+.02,g.y)); }`;
export const SHADE_F = /* glsl */`varying float vA; void main(){ gl_FragColor=vec4(vA,0.,0.,0.); }`;
// 절반 크기의 그림자를 둘레까지 다섯 번 읽어 가장자리를 흐린다. uSoft 흐리는 폭(점, 1440 기준): 사람이 작게 보일수록 좁다. 그때는 그림자도 몇 점 너비뿐이라 흐리면 옅어지므로 조금 짙게 한다
export const SOFT_F = /* glsl */`uniform sampler2D uDark; uniform float uSoft; void main(){ vec2 u=gl_FragCoord.xy/uRes,e=vec2(uSoft*uRes.y/1440.)/uRes; float s=texture2D(uDark,u).r*.24+(texture2D(uDark,u+e*vec2(.92,.38)).r+texture2D(uDark,u+e*vec2(-.38,.92)).r+texture2D(uDark,u-e*vec2(.92,.38)).r+texture2D(uDark,u-e*vec2(-.38,.92)).r)*.19; if(s<.004) discard; gl_FragColor=vec4(min(1.,s*mix(1.22,1.,smoothstep(.5,1.3,uSoft))),0.,0.,0.); }`;
// 발밑 그늘과 고른 표시(figure.js의 DISC와 같다). iA [x, 땅 높이, z, 반지름], iB [우리 쪽, 적, 그늘]
export const DISC_V = /* glsl */`attribute vec4 iA; attribute vec3 iB; varying vec2 vC; varying float vK,vR; varying vec3 vS;
void main(){ vC=position.xy*2.-1.; vS=iB; float w=iA.w,rad=max(w,iB.x+iB.y>.01?w+2.4:0.); vK=rad/max(w,.01); vR=rad*.54; vec2 g=iA.xz+vC*rad+uShadow*.12; gl_Position=projectionMatrix*viewMatrix*vec4(g.x,iA.y+.02,g.y,1.); }`;
export const DISC_F = /* glsl */`varying vec2 vC; varying float vK,vR; varying vec3 vS; void main(){ float d=length(vC),q=min(1.,(1.-d)*vR); if(d>1.) discard; float c=1.-smoothstep(.25,1.,length(vC*vec2(1.,1.35))*vK); gl_FragColor=vec4(0.,c*vS.z,q*vS.x,q*vS.y); }`;
