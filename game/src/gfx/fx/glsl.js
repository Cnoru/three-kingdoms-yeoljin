// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 효과 셰이더의 공용 조각. 색은 모두 선형 값이고, 물감(덮는 색)을 먼저 깔고 빛(더하는 색)은 마지막에 조금만 얹는다.
//   VH  꼭짓점 머리: 땅 높이 gy, 깊이만 당기는 proj, 난수
//   FH  조각 머리: 색띠 ramp, 붓결 brush, 땅 자국 mark, 헤지기 fray, 덧칠 lay/show, 한 번에 내보내기 put
//   ZONE 기술이 닿는 자리의 모양(겨눔과 적의 예고가 함께 쓴다)
//   DECALV(당김) 땅에 눕는 판, surfV(식, 당김) 식으로 휘는 띠와 곡면
import { PAINT } from '../paint.js';

const MATH = /* glsl */`
#define PI 3.14159265
#define TAU 6.2831853
float sat(float x){ return clamp(x,0.,1.); }
vec2 rot(vec2 p,float a){ float c=cos(a),s=sin(a); return vec2(p.x*c-p.y*s,p.x*s+p.y*c); }
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 h13(float p){ vec3 q=fract(vec3(p)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
`;
export const VH = PAINT + MATH + /* glsl */`
uniform float uT; uniform sampler2D uGround; uniform vec4 uGArea; uniform vec3 uCamR,uCamU,uCamF; uniform vec2 uWind;
float gy(vec2 p){ return textureLod(uGround,(p-uGArea.xy)*uGArea.zw,0.).r; }
float wet(vec2 p){ return textureLod(uGround,(p-uGArea.xy)*uGArea.zw,0.).g; }
// 화면 자리는 그대로 두고 깊이만 카메라 쪽으로 당긴다(m). 사람 떼에 파묻히거나 땅에 잘린 금이 보이지 않게 한다
vec4 proj(vec3 w,float pull){ vec4 v=viewMatrix*vec4(w,1.),c=projectionMatrix*v; float l=length(v.xyz); vec4 q=projectionMatrix*vec4(v.xyz*(1.-min(pull,l*.5)/l),1.); c.z=q.z/q.w*c.w; return c; }
#define NOWHERE vec4(0.,0.,-9.,1.)
`;
export const FH = PAINT + MATH + /* glsl */`
uniform float uT,uSnow; uniform sampler2D uBrush,uMarks,uRamp; uniform vec3 uCamR,uCamU,uCamF;
float lodOf(vec2 px){ vec2 a=dFdx(px),b=dFdy(px); return .5*log2(max(max(dot(a,a),dot(b,b)),1e-6)); }
// 색띠의 줄 r에서 x(0 짙음 ~ 1 밝음)
vec3 ramp(float r,float x){ return textureLod(uRamp,vec2(clamp(x,.004,.996),(r+.5)/18.),0.).rgb; }
vec3 soil(float x){ vec3 c=ramp(11.,x); return uSnow>.5?mix(c,ramp(13.,.58+x*.42),smoothstep(.16,.46,x)):c; }   // 땅의 빛깔: 흙. 눈밭에서는 밝은 쪽이 눈이고 짙은 쪽은 그 밑의 흙
float fbm(vec2 p){ return texture(uNoise,p).r*.62+texture(uNoise,p*2.3+.37).g*.38; }
// 붓결: 0 짙은 획 1 마른 붓 2 갈라진 붓 3 번진 물감 4 바람결 5 물거품 그물 6 혀처럼 뻗친 끝 7 끊어 찍은 붓. v는 획의 폭(0~1)
float brush(float row,float u,float v){ vec2 q=vec2(u,1.-(row+.03+clamp(v,0.,1.)*.94)/8.); float l=clamp(lodOf(q*1024.)-.4,0.,3.); return (v<0.||v>1.)?0.:textureLod(uBrush,q,l).r; }
// 땅 자국: 0 둘레 갈라짐 1 부채 갈라짐 2 먹 터짐 3 소용돌이 4 그을음 5 구름 무늬 6 번개 무늬 7 방패 무늬. q는 -1~1
float mark(float k,vec2 q){ vec2 u=vec2((mod(k,4.)+.5+q.x*.5)/4.,1.-(floor(k/4.)+.5-q.y*.5)/2.); float l=clamp(lodOf(u*vec2(2048.,1024.))-.3,0.,4.); return max(abs(q.x),abs(q.y))>.994?0.:textureLod(uMarks,u,l).r; }
vec2 cracks(float p){ return vec2(smoothstep(.50,.62,p),smoothstep(.08,.54,p)); }   // 틈의 속, 둘레로 번진 빛
// 성기게 헤지며 사라진다. k 0 온전 → 1 모두 사라짐, m은 0~1 잡음
float fray(float m,float k){ return smoothstep(k*1.3-.3,k*1.3,m); }
vec3 day(){ return (uAmbTop+uSunCol)*.76; }                                          // 흙과 연기처럼 스스로 빛나지 않는 것에 곱하는 오늘의 빛
#define INK vec3(.013,.009,.007)
void put(vec3 c,float a,float add,float fog){ a=sat(a); if(a<.003) discard; c=mix(c,uFogCol,fog*(1.-add)); a*=1.-fog*add*.75; gl_FragColor=vec4(c*a,a*(1.-add)); }
// 장수 앞에 선 큰 그림(호랑이, 용, 문, 돛, 물결, 회오리)은 그 장수의 둘레에서만 옅어진다: 뒤에 선 장수를 늘 알아볼 수 있게. w는 칠하는 자리(세계), 반환 0 그대로 ~ 1 창의 한가운데
uniform vec4 uMen[4]; float veil(vec3 w){ float k=0.; vec3 v=w-cameraPosition; for(int i=0;i<4;i++){ vec4 m=uMen[i]; vec3 d=m.xyz-cameraPosition; float l=max(length(d),1.),a=dot(v,d)/l; vec3 q=(v-d*(a/l))*(l/max(a,1.)); k=max(k,step(a,l-1.2)*m.w*smoothstep(1.,.56,length(vec2(dot(q,uCamR)/3.6,dot(q,uCamU)/3.2)))); } return k; }
vec4 D=vec4(0.); vec3 L=vec3(0.);                                                    // 겹쳐 칠하는 판: lay로 물감을 덧칠하고 L에 빛을 더한 뒤 show
void lay(vec3 c,float a){ a=sat(a); D=vec4(c*a+D.rgb*(1.-a),a+D.a*(1.-a)); }
void show(float al,float fog){ float a=D.a; vec3 c=a>1e-4?D.rgb/a:vec3(0.),l=max(L,0.)*(1.-fog*.75); c=mix(c,uFogCol,fog); if(max(a,max(l.r,max(l.g,l.b)))*al<.004) discard; gl_FragColor=vec4((c*a+l)*al,a*al); }
`;

// 기술이 닿는 자리: 안쪽이 음수인 거리. k 0 원(반지름) 1 길(길이, 폭) 2 부채꼴(반지름, 절반 각) 3 갈래(길이, 폭, 수, 사이 각)
//   al 앞으로 간 거리(원과 부채꼴은 반지름), pe 둘레를 따라간 길이, sd 가운데 줄에서 옆으로 벗어난 거리
export const ZONE = /* glsl */`
#ifndef ZONE_GLSL
#define ZONE_GLSL
float boxd(vec2 p,float L,float w,out float pe){ vec2 c=p-vec2(L*.5,0.),q=abs(c)-vec2(L*.5,w*.5); pe=q.x>q.y?c.y+L*.7:c.x*(c.y<0.?-1.:1.); return length(max(q,0.))+min(max(q.x,q.y),0.); }
float zone(int k,vec2 p,vec4 s,out float al,out float pe,out float sd){
  float r=length(p),a=atan(p.y,p.x); al=p.x; sd=abs(p.y); if(k==0){ al=r; sd=0.; pe=a*s.x; return r-s.x; } if(k==1) return boxd(p,s.x,s.y,pe);
  if(k==2){ float e=abs(a)-s.y,q=e>0.?r*sin(min(e,1.57)):-r*sin(min(-e,1.57)); al=r; sd=0.; pe=r-s.x>q?a*s.x:r*(a<0.?-1.:1.); return max(r-s.x,q); }
  if(k==5){ float c=s.z*sin(6.28318*s.w*p.x/s.x)*sat(p.x/6.); al=p.x; sd=abs(p.y-c); pe=p.y<c?-p.x:p.x; return max(sd-s.y*.5,max(-p.x,p.x-s.x)); }
  float d=1e3,m=(s.z-1.)*.5; for(int i=0;i<10;i++){ if(float(i)>=s.z) break; float h=float(i)-m,b=h*s.w,u,e; vec2 q; if(k==6){ b=h/max(m,.5)*s.w; q=vec2(p.x,p.y-b*sin(3.14159*sat(p.x/s.x))); } else if(k==4) q=vec2(p.x,p.y-b); else { q=rot(p,-b); if(k==7) q.x+=s.x*.5; } e=boxd(q,s.x,s.y,u); if(e<d){ d=e; al=q.x; pe=u; sd=abs(q.y); } } return d; }
// 달려 나가는 길의 앞머리: 가운데가 앞서고 가장자리는 이만큼(m) 늦어 뾰족하게 모인다(uP.y는 길의 폭)
#define LAG(rad,sd) ((rad)?0.:min(uP.y*.95,6.5)*pow(sat((sd)*2./max(uP.y,.1)),1.6))
// 울타리(core.js의 Fence)에서 얼마나 벗어났나(m). 안쪽이 음수, 울타리가 없으면 -99
float fenced(vec2 w,vec4 A,vec4 B,vec4 C){ if(C.x<-.5) return -99.; vec2 q=w-A.xy; float al,pe,sd; return min(zone(int(C.x+.5),vec2(q.x*A.z+q.y*A.w,q.y*A.z-q.x*A.w),B,al,pe,sd),distance(w,C.yz)-C.w); }
#endif
`;

// 땅에 눕는 판. vP는 놓인 자리 기준(m): x 앞, y 옆
export const DECALV = (pull = .3) => VH + /* glsl */`
uniform vec4 uPlace,uBox; uniform float uLift; varying vec2 vP,vXZ; varying float vFog,vWet;
void main(){ vec2 l=uBox.xy+position.xy*uBox.zw; vP=l; vec2 w=uPlace.xy+vec2(l.x*uPlace.z-l.y*uPlace.w,l.x*uPlace.w+l.y*uPlace.z); vXZ=w; vWet=wet(w); vec3 p=vec3(w.x,gy(w)+uLift,w.y); vFog=fogAmt(p,0.); gl_Position=proj(p,${pull.toFixed(2)}); }`;
export const DECALF = FH + /* glsl */`
varying vec2 vP,vXZ; varying float vFog,vWet; uniform float uAge,uOut,uLife,uSeed,uAlpha; uniform vec4 uBox,uP,uQ; uniform vec3 uCol,uCol2;
`;
// 식으로 만든 곡면. body에 vec3 surf(vec2 uv,float i)를 적는다(세계 좌표). i는 몇 번째 벌인지
//   W(앞, 위, 옆)  놓인 자리 기준 → 세계 좌표,  rib(자리, 가는 쪽, v, 반폭)  카메라를 보는 띠,  card  진행 방향을 보고 선 그림판(왼쪽으로 가면 뒤집힌다)
export const surfV = (body, pull = 0) => VH + /* glsl */`
uniform vec4 uPlace,uP,uQ,uBox; uniform float uAge,uOut,uSeed; varying vec2 vUv; flat varying float vI; varying vec3 vW; varying float vFog,vK,vH; vec2 UV; float K;
vec3 W(float f,float y,float s){ vec2 w=uPlace.xy+vec2(f*uPlace.z-s*uPlace.w,f*uPlace.w+s*uPlace.z); return vec3(w.x,gy(w)+y,w.y); }
// 앞 fa와 뒤 fb 밑의 땅을 이은 곧은 선 위의 점(f). 땅이 그 선보다 솟은 데서만 살짝 넘는다
vec3 chord(float f,float fa,float fb,float y,float s){ vec3 p=W(f,0.,s); p.y=max(mix(W(fa,0.,s).y,W(fb,0.,s).y,(f-fa)/min(fb-fa,-.1)),p.y-y+.7)+y; return p; }
vec3 rib(vec3 p,vec3 t,float v,float w){ vec3 c=cross(normalize(t),normalize(p-cameraPosition)); float l=length(c); return p+(l>1e-4?c/l:uCamU)*(v-.5)*2.*w; }
vec3 upv(){ return normalize(vec3(0.,.62,0.)+uCamU*.38)*1.12; }
vec3 card(vec2 uv,vec3 base,vec2 hf,float pitch){
  vec2 r=normalize(uCamR.xz),d=uPlace.zw; float f=dot(d,r)<0.?-1.:1.; vec2 a=d*f,ax=rot(r,clamp(atan(r.x*a.y-r.y*a.x,dot(r,a)),-.62,.62));
  vec2 q=(uv*2.-1.)*hf; q=rot(q,pitch*f); UV.x=f>0.?uv.x:1.-uv.x; return base+vec3(ax.x,0.,ax.y)*q.x+upv()*q.y; }
${body}
void main(){ UV=position.xy*.5+.5; K=1.; float i=float(gl_InstanceID); vec3 p=surf(UV,i); vUv=UV; vI=i; vW=p; vH=p.y-gy(p.xz); vK=K; vFog=fogAmt(p,1.); gl_Position=K<=0.?NOWHERE:proj(p,${pull.toFixed(2)}); }`;
export const SURFF = FH + /* glsl */`
varying vec2 vUv; flat varying float vI; varying vec3 vW; varying float vFog,vK,vH; uniform float uAge,uOut,uLife,uSeed,uAlpha; uniform vec4 uPlace,uP,uQ,uBox; uniform vec3 uCol,uCol2; uniform sampler2D uMap;
// 큰 칼날의 물감: 짙은 물감 위에 단을 지어 밝아지고, 뒤쪽 끝은 붓결로 갈라지고, 날 끝만 희다. v 0 등 → 1 날
vec4 blade(float row,float u,float v,float t,float sd,float tip){
  float g=texture(uNoise,vec2(v*.10-t*1.1+sd,u*.42+sd*.7)).a,g2=texture(uNoise,vec2(v*.22-t*2.3,u*1.15+sd)).g,r=v+(g-.5)*.62+(g2-.5)*.34;
  float body=smoothstep(.20,.30,r),rim=body*smoothstep(.50,.30,r),edge=smoothstep(.885,.945,v),x=steps(.16+.52*v*v+.26*smoothstep(.7,1.,v)+(g-.5)*.40,6.,.45);
  vec3 c=ramp(row,x); c=mix(c,ramp(row,.05),rim*.80); c=mix(c,vec3(1.),edge); return vec4(c*(1.+edge*.55),body*tip); }
`;
