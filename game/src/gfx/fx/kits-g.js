// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 무장기 효과 사: 첫째 자리(Q)의 나머지 열다섯. 처음 .25초에 보이는 꼴이 서로 다르게 짰다.
//   쌍검 X자로 엇갈리는 두 초승달 · 장팔 붉은 살무사 · 은창 나란히 뻗는 가는 창 · 삼연시 큰 금빛 화살 한 대씩 · 금창 황금 갈기 · 의천 땅에서 솟는 푸른 칼날의 줄 · 독안 마른 먹붓 · 번개 정적 뒤에 되돌아 달리는 번개
//   바위 던지기 큰 바위 · 범의 도약 물빛 범과 발톱 · 방패 한 줄로 선 방패 · 꽃바람 꽃잎의 앞줄 · 부적 도는 부적 · 제비 잎 모양으로 휘는 제비 · 불화살 불붙은 화살과 타는 길
// 길이와 넓이는 모두 계산이 보낸 사건(src/battle/forms.js)의 값이다
import { F, R, TAU, V4, rnd, rr, rs, clamp01, smooth, easeOut, pen } from './core.js';
import { like } from './bits.js';
import { G } from './matter.js';
import { BIG } from './solids.js';
import { lanesOf, bend } from '../../battle/area.js';
import { RAD, paint, side, clods, ringDust, sparks, embers, blast, fling, spot, span, lean, cut } from './moves.js';
import { papers, PAPERF } from './states.js';
import { pics, ARMS, cutOut, swath } from './kits-f.js';

const DIR = 'vec3(uPlace.z,0.,uPlace.w)';                   // 놓인 쪽(셰이더에서)
export function define(P) {
  // 날아가는 초승달 칼빛. 등이 앞을 보고 한쪽 끝이 들린다. 0 뒤로 끌리는 결 1 칼빛. uP=(온 거리, 폭의 절반, 두께, 색띠) uQ=(가운데 높이, 끝이 들린 높이(음수면 반대쪽), 결의 길이, 빛)
  P.surf('f-moon', /* glsl */`vec3 surf(vec2 uv,float i){ float a=uv.x*2.-1.,q=uP.y*.95*a*a,T=uP.z*pow(max(1.-a*a,0.),.60),b=i<.5?mix(uQ.z*(1.-.55*a*a),T*.5,uv.y):T*(1.-uv.y); return W(uP.x-q-b,max(uQ.x+a*uQ.y-(i<.5?.1:0.),.15),a*uP.y); }`,
  /* glsl */`void main(){ float v=vUv.y,s=vUv.x,e=1.-abs(s*2.-1.); D=vec4(0.); if(vI<.5){ float st=texture(uNoise,vec2(s*3.7+uSeed,v*.22-uAge*1.9)).a*.6+texture(uNoise,vec2(s*9.1,v*.5-uAge*3.)).g*.4,k=v*v*smoothstep(0.,.16,e)*(1.-uOut); lay(ramp(uP.w,.10),k*.34); lay(ramp(uP.w,.55+.4*st),smoothstep(.50,.64,st+.16*v)*k*.85); L=ramp(uP.w,.6)*k*.22*uQ.w; show(uAlpha,vFog); return; }
      float n=texture(uNoise,vec2(s*2.3+uSeed,v*.5-uAge*.9)).r; vec4 c=blade(uP.w,s*uP.y*.5,v,uAge,uSeed,1.); c.rgb=mix(c.rgb,vec3(1.12),smoothstep(.62,.92,v)*smoothstep(0.,.3,e)*.8); put(c.rgb,c.a*fray(n,uOut)*uAlpha,.16+.34*smoothstep(.6,.95,v),vFog); }`, { order: 45, seg: [30, 5], inst: 2, n: 6, pull: 1.8 });
  // 땅을 기는 큰 살무사: 0 그림자와 붉은 빛 1 몸통 2 머리(arms.webp). uP=(목이 온 거리, 몸길이, 몸통의 반지름, 색띠) uQ=(머리를 쳐든 높이, 크기, 빛, 고갯짓) uPath=(굽이의 폭, 굽이의 잦기, -, 그림의 위아래 ±1)
  P.surf('f-viper', /* glsl */`uniform vec4 uPath; vec3 way(float s){ float q=max(s,0.); return W(q,uP.z*.78+uQ.x*smoothstep(uP.x-6.5*uQ.y,uP.x+.4*uQ.y,s),uPath.x*sin(q*uPath.y)*min(1.,q/6.)); }
    vec3 surf(vec2 uv,float i){ float d=uP.x,s=1.-uv.y,r=uP.z; if(i<1.5) d=uP.x+.55*uQ.y-s*uP.y; vec3 p=way(d),t=normalize(way(max(d,0.)+.9)-way(max(d-.9,-.01)))+(i>1.5?${DIR}*.6:vec3(0.)),V=normalize(p-cameraPosition),ax=t-V*dot(t,V),ay,o; ax=length(ax)>.12?normalize(ax):uCamR; ay=cross(ax,V)*uPath.w;
      if(i<1.5){ r*=(.90+.16*smoothstep(0.,.25,s))*pow(max(1.-s*.995,0.),.40)*smoothstep(0.,4.,d); K=smoothstep(.2,2.5,d); UV=i<.5?vec2(s,uv.x*2.-1.):vec2(-s*uP.y/(uP.z*2.*4.276),uv.x); o=p+ay*(uv.x*2.-1.)*r*(i<.5?2.5:1.); }
      else { vec2 q=vec2(mix(484.,1204.,uv.x),mix(382.,8.,uv.y)),m=rot((q-vec2(541.,205.))*vec2(1.,-1.)*r*2.1/197.,uQ.w); UV=vec2(q.x/2048.,1.-q.y/1024.); o=p+ax*m.x+ay*m.y; } return o; }`,
  /* glsl */`uniform sampler2D uBody; void main(){ float row=uP.w,k=sat(uOut*1.3-.04),n=texture(uNoise,vUv*vec2(2.3,1.9)+uSeed).r,g=texture(uNoise,vUv*vec2(1.7,6.)+uSeed).a; D=vec4(0.);
      if(vI<.5){ float s=vUv.x,y=abs(vUv.y),q=(1.-smoothstep(.10,1.,y))*smoothstep(1.,.6,s)*smoothstep(0.,.04,s)*(1.-uOut)*vK; lay(vec3(.012,.004,.004),q*.55); L=ramp(row,.60)*q*q*.55*uQ.z; show(uAlpha,vFog); return; }
      if(vI<1.5){ float v=vUv.y; vec4 t=textureGrad(uBody,vec2(vUv.x,v),dFdx(vUv),dFdy(vUv)); float a=smoothstep(.10,.60,t.a)*smoothstep(0.,.05,v)*smoothstep(1.,.95,v)*vK,l=max(t.r,max(t.g,t.b)),w=pow(.5+.5*sin(vUv.x*25.+uAge*21.),6.); vec3 c=t.rgb*(.42+.86*pow(max(sin(PI*v),0.),.8)); c=mix(c,INK*1.3,smoothstep(.16,.04,min(v,1.-v))*.9); float f=fray(n*.5+g*.5,k),em=smoothstep(.02,.35,f)*(1.-smoothstep(.45,.95,f))*step(.02,k); c*=1.-.35*k; c=mix(c,ramp(row,.80),em*.85); a*=f; lay(c,a); L=ramp(row,.70)*(l*l*(.10+.55*w)*(1.-k)+em*.9)*a*uQ.z; show(uAlpha,vFog); return; }
      vec4 t=texture(uMap,vUv); float nk=smoothstep(488.,560.,vUv.x*2048.),near=textureLod(uMap,vUv,2.8).a*nk,wide=textureLod(uMap,vUv,4.8).a*nk,a=smoothstep(.05,.60,t.a)*nk,l=max(t.r,max(t.g,t.b)); vec2 e=(vUv*vec2(2048.,-1024.)+vec2(-948.,1024.-78.)); float eye=exp(-dot(e,e)/260.); vec3 c=t.rgb*mix(.80,1.18,sat(l*1.3)); c=mix(c,ramp(row,.95),k*.75); lay(INK,smoothstep(.05,.7,near)*.60*(1.-k)); lay(c,a*fray(n*.6+g*.4,k)); L=(ramp(row,.62)*wide*(1.-a)*.40*(1.-k)+ramp(row,.8)*(l*l*.12+k*.5)*a+vec3(1.,.75,.2)*eye*.8*(1.-k))*uQ.z; show(uAlpha,vFog); }`,
  { order: 44, seg: [3, 60], inst: 3, n: 2, pull: 2.4, uniforms: () => ({ uMap: { value: null }, uBody: { value: null }, uPath: { value: V4() } }) });
  // 뱀이 긴 자국. uP=(길이, 폭의 절반, 온 거리, 색띠) uQ=(굽이의 폭, 굽이의 잦기, 빛)
  P.decal('f-rut', /* glsl */`void main(){ float d=vP.x,y=vP.y-uQ.x*sin(d*uQ.y)*sat(d/6.); if(d<0.||d>uP.z) discard; float n=texture(uNoise,vXZ*.13).r,m=texture(uNoise,vXZ*.47+.3).g,fresh=exp(-(uP.z-d)*.06)*exp(-uAge*1.4),w=uP.y*(.85+.5*(n-.5))*smoothstep(0.,4.,d)*smoothstep(uP.x+.5,uP.x-6.,d),e=abs(y)/max(w,.05); if(e>1.9) discard;
      float in_=smoothstep(1.05,.75,e+(m-.5)*.35),rim=smoothstep(1.85,1.2,e+(m-.5)*.5)*(1.-in_),sc=smoothstep(.30,.10,abs(fract(d*.62+abs(y)*.35)-.5))*in_; lay(soil(.08+.20*m),in_*.80); lay(soil(.34+.2*m),sc*.35); lay(soil(.60+.4*m),rim*.80*step(.36,m+.2*n)); L+=ramp(uP.w,.62)*in_*(fresh*1.1+.06)*uQ.z; D*=fray(n*.6+m*.4,uOut); show(uAlpha,vFog); }`, { order: 11, seg: [60, 8], n: 3 });
  // 나란히 뻗는 가는 창: 자루 끝에 양날의 창끝과 흰 술. uP=(앞끝, 뒤끝, 자루의 반폭, 색띠) uQ=(수, 사이, 날의 길이, 높이) uBox=(바깥 창이 늦는 거리, 빛)
  P.surf('f-lance', /* glsl */`vec3 surf(vec2 uv,float i){ float m=i-(uQ.x-1.)*.5,f=uP.x-abs(m)*uBox.x,len=max(f-uP.y,.1),d=pow(1.-uv.x,1.7)*len; K=i<uQ.x-.5?len:0.; UV=vec2(d,(uv.y*2.-1.)*1.05); return rib(chord(f-d,f,uP.y,uQ.w,m*uQ.y),W(f,0.,m*uQ.y)-W(min(uP.y,f-.1),0.,m*uQ.y),uv.y,1.05); }`,
  /* glsl */`void main(){ float d=vUv.x,l=vUv.y,al=abs(l),b=d/uQ.z,n=texture(uNoise,vec2(d*.11+uSeed,l*.5+vI*.3)).r,g=texture(uNoise,vec2(d*.9,l*.7+vI)).g,hw=b<1.?.70*pow(max(b,0.),.60)*(1.-smoothstep(.52,1.02,b)*.74):uP.z,tas=smoothstep(1.02,1.10,b)*smoothstep(1.75,1.30,b); hw=max(hw,tas*(.36+.40*g)); float e=al-hw,k=sat(uOut*1.25-.05),tail=smoothstep(0.,2.4,vK-d),a=smoothstep(.04,-.03,e)*fray(n*.6+g*.4,k)*tail; vec3 c;
      if(b<1.){ c=l>0.?ramp(13.,.96):ramp(5.,.34+.22*g); c=mix(c,vec3(1.1),smoothstep(.08,.01,al)*.85); } else if(tas>.05) c=ramp(5.,steps(.42+.55*g,4.,.4)); else { c=ramp(13.,.36+.56*smoothstep(-1.,.7,l/uP.z)); c=mix(c,ramp(5.,.28),smoothstep(.12,.06,abs(fract(d/3.4)-.5))*.8); }
      D=vec4(0.); lay(INK,smoothstep(.19,.04,e)*.74*(1.-k)*tail); lay(c,a); L=ramp(5.,.74)*(exp(-max(e,0.)*4.6)*.15*(1.-k)+a*k*.5)*uBox.y*tail; show(uAlpha,vFog); }`, { order: 44, seg: [40, 1], inst: 7, n: 2, pull: 1.8 });
  // 큰 화살 한 대. uP=(앞끝이 온 거리, 길이, 굵기의 배수, 색띠) uQ=(높이, 옆, 빛)
  // 땅이 굽어도 곧다: 촉과 오늬 밑의 높이를 이은 선 위에 놓는다. 넓은 촉, 옻칠한 대, 붉은 줄을 맨 깃이 한 몸이고, 둘레의 빛은 판의 끝에 닿기 전에 사라진다. 어느 쪽으로 날아도 위쪽이 밝다
  P.surf('f-arrow', /* glsl */`vec3 surf(vec2 uv,float i){ float d=(1.-uv.x)*(uP.y+1.8*uP.z)-.9*uP.z; vec3 a=W(uP.x,uQ.x,uQ.y),b=W(uP.x-uP.y,uQ.x,uQ.y),t=normalize(a-b),p=mix(a,b,d/uP.y); UV=vec2(d/uP.z,(uv.y*2.-1.)*1.6*(cross(t,p-cameraPosition).y<0.?-1.:1.)); return rib(p,t,uv.y,1.6*uP.z); }`,
  /* glsl */`void main(){ float d=vUv.x,l=vUv.y,al=abs(l),N=uP.y/uP.z,n=texture(uNoise,vec2(d*.17+uSeed,l*.4)).r,g=texture(uNoise,vec2(d*.9+uSeed,l*1.7)).g,st=texture(uNoise,vec2(d*.11+uSeed*2.,l*1.3+uSeed)).a,k=sat(uOut*1.25-.05),up=smoothstep(-.03,.03,l),F=N-3.5;
      float eh=max(al-.92*pow(max(d,0.)/2.35,.80),(d-1.50-.86*max(al-.15,0.))*.75),es=max(al-mix(.27,.15,smoothstep(1.5,2.6,d)),max(1.0-d,d-N+.10)),fy=d-al-F,ef=max(al-.15-.78*smoothstep(0.,1.35,d-F),max(F-d,d-N+.55-al*.60)); ef=max(ef,.07*smoothstep(.50,.92,al)-abs(fy-1.72)); float e=min(eh,min(es,ef)),a=smoothstep(.035,-.025,e)*fray(n*.6+g*.4,k); vec3 c;
      if(eh<0.&&d<2.4){ float bev=smoothstep(-.02,-.20,eh); c=mix(ramp(uP.w,steps(.34+.26*st,5.,.5)),ramp(uP.w,steps(.72+.22*st,5.,.5)),up); c=mix(c,vec3(1.,.97,.88),(1.-bev)*mix(.35,.80,up)); c=mix(c,vec3(1.,.98,.92),smoothstep(.055,.015,al)*smoothstep(.1,.6,d)*.75); }
      else if(d>F&&al>.155){ float q=(al-.15)/.78,b=fract(fy*4.6+.25*n),bar=max(smoothstep(.36,.24,abs(fy-.95)),smoothstep(.30,.18,abs(fy-2.35))); c=ramp(12.,steps(mix(.50,.80,up)+.30*(st-.4),5.,.45)); c=mix(c,ramp(6.,mix(.30,.46,up)+.10*st),bar*.92); c*=1.-.26*smoothstep(.13,.02,min(b,1.-b)); c=mix(c,ramp(uP.w,.22),smoothstep(.20,.0,q)*.65); }
      else { float y=l/.15,wr=max(smoothstep(.30,.22,abs(d-2.75)),smoothstep(.26,.18,abs(d-F+.18))); c=ramp(uP.w,steps(.26+.40*smoothstep(-1.,.8,y)+.14*st,6.,.5)); c=mix(c,vec3(1.,.95,.82),smoothstep(.26,.06,abs(y-.36))*.70); c=mix(c,ramp(6.,.24+.30*smoothstep(-1.,1.,y)),wr*.95); c=mix(c,ramp(3.,.86),smoothstep(.07,.03,min(abs(abs(d-2.75)-.30),abs(abs(d-F+.18)-.26)))); }
      float ed=smoothstep(0.,.60,1.6-al)*smoothstep(0.,.80,min(d+.9,N+.9-d)); D=vec4(0.); lay(INK,smoothstep(.15,.05,e)*.86*(1.-k)*ed); lay(c,a); L=(ramp(uP.w,.66)*exp(-max(e,0.)*2.8)*.46*(1.-k)*(1.-a)+ramp(uP.w,.72)*a*(.05+k*.65))*ed*uQ.z; show(uAlpha,vFog); }`, { order: 45, seg: [2, 1], n: 6, pull: 2.0 });
  // 시위를 떠나며 터지는 바람의 고리들(나는 쪽을 보고 선다). uP=(첫 고리의 자리, 고리 사이, 반지름, 색띠) uQ=(높이, 퍼진 정도 0~1, 고리 수, 빛)
  P.surf('f-bang', /* glsl */`vec3 surf(vec2 uv,float i){ float u=sat(uQ.y*1.25-i*.08),r=uP.z*(.30+.70*u)*(1.-.17*i),a=uv.x*TAU,q=r*(1.-(1.-uv.y)*(.46-.34*u)); K=step(i,uQ.z-.5)*step(.001,u); return W(uP.x-i*uP.y-(1.-uv.y)*.6,uQ.x+sin(a)*q,cos(a)*q); }`,
  /* glsl */`void main(){ float n=texture(uNoise,vec2(vUv.x*2.+uSeed,vUv.y*.4+vI*.3)).r,b=brush(1.,vUv.x*2.+vI*.3+uSeed,vUv.y)*fray(n,uOut); D=vec4(0.); lay(ramp(uP.w,.06),b*.62); lay(mix(ramp(uP.w,.72),vec3(1.05),smoothstep(.55,.9,vUv.y)),smoothstep(.25,.65,b)*smoothstep(.15,.5,vUv.y)); L=ramp(uP.w,.7)*b*.34*uQ.w; show(uAlpha,vFog); }`, { order: 43, seg: [44, 2], inst: 4, n: 4, pull: 1.6 });
  // 갈기: 한가운데에서 둥글게 뻗어 휘는 굵은 터럭. uP=(반지름, 자란 정도 0~1, 솟는 높이, 색띠) uQ=(가닥 수, 휘는 정도, 반폭의 비율, 빛)
  P.surf('f-mane', /* glsl */`vec3 at(float s,float i,float h){ float a=(i+.8*(h-.5))/uQ.x*TAU+uQ.y*s*s*(mod(i,2.)<.5?1.:.55),r=mix(uP.x*.13,uP.x*(.84+.16*h),s); return W(cos(a)*r,.35+uP.z*sin(PI*pow(s,.72)*.80)*(.55+.85*h),sin(a)*r); }
    vec3 surf(vec2 uv,float i){ float h=h11(i*7.3+uSeed*11.),s=uv.x*uP.y; K=step(i,uQ.x-.5); vec3 p=at(s,i,h); return rib(p,at(s+.03,i,h)-p,uv.y,uP.x*uQ.z*(.75+.5*h)*pow(max(sin(PI*pow(uv.x,.62)),0.),.75)); }`,
  /* glsl */`void main(){ float v=vUv.y*2.-1.,s=vUv.x,h=h11(vI*3.7+uSeed*5.),st=texture(uNoise,vec2(s*.55-uAge*.9+h,vUv.y*1.35+vI*.17)).a*.6+texture(uNoise,vec2(s*1.6-uAge*1.6,vUv.y*3.1+h)).g*.4,e=abs(v)+(st-.5)*.5,a=smoothstep(1.02,.86,e)*fray(st,sat(uOut*1.2+(1.-s)*uOut*.5-.05)); vec3 c=ramp(uP.w,steps(.26+.62*s+.55*(st-.5)+.16*h,6.,.42)); c=mix(c,ramp(uP.w,.03),smoothstep(.62,.90,e)*.92); c=mix(c,vec3(1.1,1.05,.9),smoothstep(.62,.74,st+.12*s)*.75); D=vec4(0.); lay(c,a); L=ramp(uP.w,.6)*a*(.16+.5*smoothstep(.55,.72,st))*uQ.w; show(uAlpha,vFog); }`, { order: 42, seg: [18, 2], inst: 42, n: 2, pull: 1.4 });
  // 땅에서 줄지어 솟는 칼날. 놓인 쪽이 벤 줄의 쪽이고 그 줄의 가운데가 놓인 자리다. uP=(줄의 길이, 빛의 머리가 온 거리, 높이, 색띠) uQ=(자루 수, 다 솟는 데 걸리는 거리, 앞뒤로 흩어지는 폭, 빛)
  P.surf('f-blades', /* glsl */`float back(float u){ u=sat(u)-1.; return 1.+2.7*u*u*u+1.7*u*u; } vec3 surf(vec2 uv,float i){ float h=h11(i*3.1+uSeed*7.),h2=h11(i*5.9+uSeed*3.),x=(i-.5+(h2-.5)*.6)/(uQ.x-1.)*uP.x,u=(uP.y-x)/uQ.y,H=uP.z*(.52+.62*h*h)*back(u),y=uv.y*H,X=uv.x*clamp(uP.y,.1,uP.x),sh=step(i,.5); K=sh>.5?1.:(i<uQ.x-.5&&u>0.)?1.:0.; UV=vec2(sh>.5?X:uv.x*2.-1.,uv.y); vec3 a=W(X-uP.x*.5,uv.y*uP.z*.86*sat((uP.y-X)/uQ.y+.05),0.),b=W(x-uP.x*.5+(h2-.5)*.34*y,y-.1,(h-.5)*2.*uQ.z)+uCamR*(uv.x*2.-1.)*(.36+.13*h2); return sh>.5?a:b; }`,
  /* glsl */`void main(){ if(vI<.5){ float x=vUv.x,t=vUv.y,q=texture(uNoise,vec2(x*.30+uSeed,t*.10-uAge*1.1)).a*.6+texture(uNoise,vec2(x*.95+uSeed,t*.22-uAge*2.)).g*.4,f=pow(1.-t,1.25)*(1.-uOut),b=smoothstep(.46,.72,q+.22*f)*f; D=vec4(0.); lay(ramp(uP.w,.20),f*.30); lay(ramp(uP.w,.62+.4*q),b*.72); L=ramp(uP.w,.62)*(b*.40+f*f*.16)*uQ.w; show(uAlpha,vFog); return; }
      float t=vUv.y,l=vUv.x,al=abs(l),hw=.74*(1.-pow(smoothstep(.70,1.,t),1.6))*(1.-.10*t),e=al-hw,n=texture(uNoise,vec2(l*.3+vI*.37,t*1.3+uSeed)).r,g=texture(uNoise,vec2(l*.8+vI,t*3.-uAge*2.)).a,k=uOut,a=smoothstep(.05,-.05,e)*smoothstep(k*1.25-.25,k*1.25,t+(n-.5)*.5)*smoothstep(0.,.10,t); vec3 c=l<0.?ramp(13.,.70+.28*t):ramp(uP.w,.30+.34*t+.2*(g-.5)); c=mix(c,ramp(uP.w,.16),smoothstep(.17,.08,al)*smoothstep(.92,.80,t)*.8); c=mix(c,vec3(1.14),smoothstep(.20,.04,abs(e+.06))*.75*step(.2,t)+smoothstep(.80,1.,t)*.5); c=mix(c,ramp(uP.w,.60),smoothstep(.40,.0,t)*.7); a*=mix(.35,1.,smoothstep(.0,.42,t));
      D=vec4(0.); lay(ramp(uP.w,.03),smoothstep(.24,.06,e)*.78*smoothstep(k*1.25-.25,k*1.25,t+(n-.5)*.5)*smoothstep(0.,.14,t)); lay(c,a); L=ramp(uP.w,.66)*(exp(-max(e,0.)*5.)*.50*(1.-k)*smoothstep(1.02,.7,t)+a*(.10+.5*k))*uQ.w; show(uAlpha,vFog); }`, { order: 42, seg: [12, 12], inst: 42, n: 2, pull: 1.4 });
  // 마른 먹붓 한 획: 굵게 부풀었다가 갈라지며 마른다. uP=(반지름, 절반 각, 그어진 정도 0~1, 도는 쪽 ±1) uQ=(가장 굵은 곳의 비율, 높이, 기운 높이, 마른 정도 0~1)
  P.surf('f-ink', /* glsl */`vec3 surf(vec2 uv,float i){ float a=(uv.x*2.-1.)*uP.y*uP.w,r=uP.x*mix(1.-uQ.x,1.,uv.y); return W(cos(a)*r,uQ.y+sin(a)*uQ.z*uv.y-(i<.5?0.:.12),sin(a)*r); }`,
  /* glsl */`void main(){ float u=vUv.x,v=vUv.y,ln=uP.x*uP.y*.16,on=smoothstep(uP.z,uP.z-.05,u),env=pow(max(sin(PI*pow(u,.78)*.90+.10),0.),.62),q=(v-(1.-env))/max(env,.02),dry=sat(uQ.w+.42*smoothstep(.45,1.,u)); if(q<0.||on<=0.) discard; float hair=texture(uNoise,vec2(u*ln*.09+uSeed,v*3.6+uSeed*2.)).a*.62+texture(uNoise,vec2(u*ln*.28,v*8.5+uSeed)).g*.38,n=texture(uNoise,vec2(u*ln*.7+uSeed,v*2.)).r,body=smoothstep(.02,.10,q)*smoothstep(dry*1.05-.16,dry*1.05+.04,hair+.22*(n-.5)+.24*q)*on; float ed=smoothstep(.86,.93,v)*smoothstep(1.,.985,v)*smoothstep(.34,.52,hair+.2*(1.-dry)),tip=smoothstep(uP.z-.10,uP.z-.01,u)*step(uP.z,.995);
      vec3 c=mix(vec3(.012,.011,.014),vec3(.20,.21,.25),smoothstep(.44,.74,hair)); D=vec4(0.); lay(c,body*.96); lay(mix(ramp(13.,.80),vec3(1.12),ed),max(ed*(1.-dry*.6),tip*.7*smoothstep(.4,.9,v))*on); L=ramp(13.,.8)*(ed*.22+tip*v*v*.5)*on*(1.-dry); show(uAlpha*(1.-uOut),vFog); }`, { order: 45, seg: [46, 4], n: 5, pull: 1.8 });
  // 날아드는 것의 그림자. uP=(반지름, 짙기)
  P.decal('f-shade', /* glsl */`void main(){ float r=length(vP)/uP.x; if(r>1.) discard; lay(vec3(.010,.008,.007),smoothstep(1.,.45,r+(texture(uNoise,vXZ*.2).r-.5)*.12)*uP.y); show(uAlpha*(1.-uOut),vFog); }`, { order: 14, seg: [12, 12], n: 16 });
  // 그림으로 된 짐승 한 마리(arms.webp). 나아가는 쪽을 보고 선다. 앞의 둘은 뒤따르는 잔상. uP=(반길이, 반높이, 기운 각, 색띠) uQ=(가운데 높이, 앞 치우침, 물빛으로 물든 정도, 빛) uBox=(잔상의 사이, 잔상이 처지는 높이)
  P.surf('f-beast', /* glsl */`uniform vec4 uRect; vec3 surf(vec2 uv,float i){ float g=2.-i; K=g<.5?1.:(uBox.x>.05?1.-.3*g:0.); vec3 p=card(uv,W(uQ.y-g*uBox.x,uQ.x-g*uBox.y,0.),uP.xy*(1.-.05*g),uP.z); UV=vec2(mix(uRect.x,uRect.z,UV.x),mix(uRect.y,uRect.w,uv.y)); return p; }`,
  /* glsl */`uniform vec4 uRect; void main(){ vec4 t=texture(uMap,vUv); float a=smoothstep(.06,.60,t.a),l=max(t.r,max(t.g,t.b)),n=texture(uNoise,vUv*vec2(6.,5.)+uSeed).r,g=texture(uNoise,vUv*vec2(4.,16.)+uSeed).a,k=sat(uOut*1.3-.04),near=textureLod(uMap,vUv,2.4).a,wide=textureLod(uMap,vUv,4.2).a; D=vec4(0.); if(vI<1.5){ float q=a*vK*(1.-uOut); lay(ramp(uP.w,.30+.55*l),q*.50); L=ramp(uP.w,.6)*q*l*.35*uQ.w; show(uAlpha,vFog); return; }
      vec3 c=mix(t.rgb*mix(.80,1.16,sat(l*1.3)),ramp(uP.w,.06+.94*l),uQ.z); c=mix(c,ramp(uP.w,.95),k*.7); lay(mix(INK,ramp(uP.w,.04),uQ.z),smoothstep(.05,.7,near)*.6*(1.-k)); lay(c,a*fray(n*.6+g*.4,k)*mix(1.,.90,uQ.z)); L=ramp(uP.w,.64)*(wide*(1.-a)*.45*(1.-k)+a*(l*l*.45*uQ.z+k*.5))*uQ.w; show(uAlpha,vFog); }`, { order: 43, seg: [1, 1], inst: 3, n: 10, pull: 1.6, uniforms: () => ({ uMap: { value: null }, uRect: { value: V4() } }) });
  // 네 줄의 발톱 자국: 원 안을 가로지르는 휜 골. uP=(반지름, 그어진 정도 0~1, 색띠, 빛) uQ=(줄 수, 줄 사이, 휜 정도, 줄의 절반 폭)
  P.decal('f-claw', /* glsl */`void main(){ float r=uP.x,x=vP.x/r,n=texture(uNoise,vXZ*.23).r-.5,m=texture(uNoise,vXZ*.6).g,b=1e3,w=0.; for(int j=0;j<6;j++){ if(float(j)>=uQ.x) break; float c=(float(j)-(uQ.x-1.)*.5)*uQ.y,len=sqrt(max(1.-c*c/(r*r),.02))*.96,u=x/len,h=uQ.w*pow(max(1.-u*u,0.),.45)*(.75+.5*smoothstep(-1.,.3,u)),d=abs(vP.y-c-uQ.z*(1.-x*x)+n*.35); if(abs(u)>1.||u>uP.y*2.2-1.1-float(j)*.05) continue; if(d-h<b){ b=d-h; w=h; } }
      if(b>.9) discard; float in_=smoothstep(.10,-.12,b+n*.3),rim=smoothstep(.8,.15,b+m*.4)*(1.-in_),core=smoothstep(-.25*w,-.95*w,b),hot=uP.w*exp(-uAge*2.2); lay(soil(.62+.38*m),rim*.75); lay(soil(.07+.14*m),in_*.92); lay(ramp(uP.z,.90),core*sat(hot*1.3)); L+=ramp(uP.z,.62)*(in_*.8+rim*.22)*hot; D*=fray(m,uOut); show(uAlpha*(1.-uOut*uOut),vFog); }`, { order: 12, seg: [30, 30], n: 3 });
  // 한 줄로 선 큰 방패. uP=(앞으로 나간 거리, 방패 수, 사이, 색띠) uQ=(높이, 솟은 정도 0~1, 앞으로 기운 거리, 빛)
  P.surf('f-shields', /* glsl */`vec3 surf(vec2 uv,float i){ float n=uP.y,m=i-(n-1.)*.5,e=abs(m)/max((n-1.)*.5,1.),h=uQ.x*(.94+.10*h11(i*3.3+uSeed*5.)); K=step(i,n-.5); vec3 r=normalize(vec3(uCamR.x,0.,uCamR.z)),t=vec3(-uPlace.w,0.,uPlace.z); if(dot(t,r)<0.) t=-t; t=normalize(mix(t,r,.52)); vec3 p=W(uP.x-e*e*.7+uv.y*uQ.z+.10*sin(uAge*23.+i*2.1),h*uv.y*uQ.y-.1,m*uP.z); return p+t*(uv.x*2.-1.)*uP.z*.66; }`,
  /* glsl */`void main(){ vec2 q=vec2(vUv.x*2.-1.,vUv.y*2.-1.),c=abs(q)-vec2(.62,.70); float e=length(max(c,0.))+min(max(c.x,c.y),0.)-.24,n=texture(uNoise,vUv*vec2(.7,1.1)+vI*.31+uSeed).r,g=texture(uNoise,vec2(vUv.x*2.+vI,vUv.y*.5)).a,k=sat(uOut*1.25-.05),a=smoothstep(.03,-.03,e)*fray(n,k),x=.13+.20*(q.y*.5+.5)-.10*q.x+.20*(g-.5); vec3 b=ramp(uP.w,steps(x,6.,.42)); b=mix(b,ramp(6.,steps(.16+.22*(q.y*.5+.5)+.2*(g-.5),4.,.4))*.85,smoothstep(.03,-.03,abs(q.y+.02)-.60+.10*abs(q.x))*smoothstep(.03,-.03,abs(q.x)-.58)*.9); float rim=smoothstep(-.17,-.12,e),rd=abs(q.x),boss=length(q*vec2(1.,1.35)),ring=smoothstep(.05,.02,abs(boss-.40)); b=mix(b,ramp(3.,steps(.45+.5*(q.y*.5+.5)+.2*(n-.5),5.,.4)),max(rim*smoothstep(0.,-.03,e),max(ring,smoothstep(.07,.04,rd)*step(.40,boss)*.85))); b=mix(b,INK*1.4,max(smoothstep(.030,.010,abs(e+.155))*.8,smoothstep(.035,.01,abs(boss-.47))*.7)); b=mix(b,ramp(3.,.96-1.1*boss),smoothstep(.30,.26,boss)); b=mix(b,vec3(1.12),smoothstep(.13,.02,length(q-vec2(-.09,.09)))*.8); b=mix(b,vec3(1.08),smoothstep(.955,1.,vUv.y)*.7*a);
      D=vec4(0.); lay(INK,smoothstep(.13,.02,e)*.72*(1.-k)); lay(b,a); L=ramp(3.,.72)*(exp(-max(e,0.)*7.)*.30*(1.-k)*(1.-a)+a*(rim*.16+k*.8))*uQ.w; show(uAlpha,vFog); }`, { order: 42, seg: [1, 3], inst: 15, n: 2, pull: 1.4 });
  // 부챗바람: 부채꼴 앞줄을 따라 겹겹이 이는 바람결. uP=(앞줄의 반지름, 절반 각, 뒤로 겹친 사이, 색띠) uQ=(높이, 짙기, 물결, 빛)
  P.surf('f-breeze', /* glsl */`vec3 surf(vec2 uv,float i){ float a=(uv.x*2.-1.)*uP.y*(1.-.03*i),h=h11(i*4.7+uSeed*9.),r=uP.x-i*uP.z+uQ.z*sin(a*7.+i*1.9+uAge*9.)*.5,y=uQ.x*(.10+.17*mod(i*2.,5.))+.32*sin(a*5.+i*2.4-uAge*8.),H=.55+.65*h; K=step(.8,r); r=max(r,.8); return W(cos(a)*(r-uv.y*1.1*H),max(y+uv.y*H*1.5,.08),sin(a)*(r-uv.y*1.1*H)); }`,
  /* glsl */`void main(){ float u=vUv.x,v=vUv.y,ln=uP.x*uP.y*.2,sd=smoothstep(0.,.10,u)*smoothstep(1.,.90,u),st=brush(vI>2.5?4.:1.,u*ln*.30+vI*.37+uSeed+uAge*(mod(vI,2.)<.5?.55:-.4),v),n=texture(uNoise,vec2(u*3.+uSeed,v*.4+vI)).r,a=smoothstep(.16,.50,st)*sd*fray(n,uOut)*(1.-.10*vI); D=vec4(0.); lay(ramp(uP.w,.16),smoothstep(.05,.3,st)*sd*.34*(1.-uOut)*uQ.y); lay(mix(ramp(uP.w,.50+.40*st),vec3(1.05,.98,1.),smoothstep(.62,.9,st+.1*(1.-vI*.2))),a*uQ.y); L=ramp(uP.w,.66)*a*.30*uQ.w; show(uAlpha,vFog); }`, { order: 41, seg: [48, 2], inst: 7, n: 2, pull: 1.4 });
  // 도는 부적이 쓸고 가는 땅: 부적마다 뒤로 옅어지는 빛의 자락. uP=(반지름, 지금 각, 부적 수, 색띠) uQ=(짙기, 빛)
  P.decal('f-wheel', /* glsl */`void main(){ float r=length(vP),D1=uP.x; if(r>D1) discard; float ph=fract((uP.y-atan(vP.y,vP.x))/TAU*uP.z),n=texture(uNoise,vXZ*.16).r,g=texture(uNoise,vec2(ph*.7+uSeed,r*.16)).a,q=r/D1,k=uQ.x*(1.-uOut),f=exp(-ph*3.6),bd=smoothstep(.05,.0,ph)*smoothstep(.0,.004,ph); lay(ramp(uP.w,.30+.35*g),f*(.18+.42*q)*smoothstep(.42,.62,g+.35*f)*k); lay(ramp(uP.w,.92),smoothstep(.060/max(q,.12),.0,ph)*smoothstep(.10,.45,q)*.85*k); float e=(r-D1*.965)/.32; lay(ramp(uP.w,.70+.2*n),brush(1.,atan(vP.y,vP.x)*D1*.05-uAge*.2,.5+e*.5)*(.35+.65*f)*k); L+=ramp(uP.w,.55)*(f*.30*q+bd*.5*q)*k*uQ.y; show(uAlpha,vFog); }`, { order: 12, seg: [28, 28], n: 2 });
  // 도는 부적: 종이는 장수의 둘레를 따라 서고 옷자락처럼 나부낀다. uP=(도는 반지름, 지금 각, 수, 종이의 반높이) uQ=(가운데 높이, 솟은 정도 0~1, -, 글자)
  P.surf('f-charm', /* glsl */`vec3 surf(vec2 uv,float i){ K=step(i,uP.z-.5); float a=uP.y+i/uP.z*TAU,h=h11(i*3.7+uSeed*9.); vec2 q=uv*2.-1.; vec3 r=normalize(vec3(uCamR.x,0.,uCamR.z)),t=normalize(W(-sin(a),0.,cos(a))-W(0.,0.,0.)); t.y=0.; t*=dot(t,r)<0.?-1.:1.; t=normalize(mix(t,r,.62)); vec3 c=W(cos(a)*uP.x,uQ.x*uQ.y+.22*sin(uAge*5.+i*2.3),sin(a)*uP.x); return c+t*q.x*uP.w*.52+upv()*q.y*uP.w+t*sin(q.y*2.2+uAge*9.+i)*.10*(1.-q.y); }`,
    PAPERF.replace('put(', 'c=mix(c,ramp(15.,.98),smoothstep(.10,.0,min(min(vUv.x,1.-vUv.x)*.52,min(vUv.y,1.-vUv.y)))*.55); put(').replace(',0.,vFog)', ',.12,vFog)'), { order: 43, seg: [2, 6], inst: 11, n: 2, pull: 1.6, uniforms: () => ({ uMap: { value: null } }) });
  // 부적의 뒤에 끌리는 불빛 띠. uP=(도는 반지름, 지금 각, 수, 색띠) uQ=(가운데 높이, 끌리는 각, 반폭, 빛)
  P.surf('f-tail', /* glsl */`vec3 surf(vec2 uv,float i){ K=step(i,uP.z-.5); float s=1.-uv.x,a=uP.y+i/uP.z*TAU-s*uQ.y; return W(cos(a)*uP.x,uQ.x+(uv.y*2.-1.)*uQ.z*(1.-s*.75)+.2*sin(a*5.+uAge*6.),sin(a)*uP.x); }`,
  /* glsl */`void main(){ float s=1.-vUv.x,v=abs(vUv.y*2.-1.),n=texture(uNoise,vec2(s*1.1-uAge*1.2+vI*.3,vUv.y*.9+uSeed)).a,a=smoothstep(1.,.55,v+(n-.5)*.9)*pow(1.-s,1.4)*smoothstep(.36,.56,n+.35*(1.-s))*(1.-uOut); D=vec4(0.); lay(ramp(uP.w,.36+.6*(1.-s)),a*.9); L=ramp(uP.w,.6)*a*.5*uQ.w; show(uAlpha,vFog); }`, { order: 41, seg: [16, 2], inst: 11, n: 2, pull: 1.2 });
  // 제비가 지나간 휜 길. uP=(앞끝, 뒤끝, 반폭, 색띠) uQ=(높이, 벌어진 폭, 길의 길이, 빛)
  P.surf('f-swift', /* glsl */`vec3 at(float s){ return W(s,uQ.x,uQ.y*sin(PI*clamp(s/uQ.z,0.,1.))); } vec3 surf(vec2 uv,float i){ float s=mix(uP.y,uP.x,uv.x),q=1.-uv.x; return rib(at(s),at(s+.4)-at(s-.4),uv.y,uP.z*pow(max(sin(PI*pow(uv.x,1.6)*.97+.03),0.),.55)); }`,
  /* glsl */`void main(){ float u=vUv.x,v=vUv.y*2.-1.,ln=(uP.x-uP.y)*.06,n=texture(uNoise,vec2(u*ln+uSeed,vUv.y*.7)).a,g=texture(uNoise,vec2(u*ln*3.-uAge*1.4,vUv.y*1.6)).g,e=abs(v)+(n-.5)*.7,a=smoothstep(1.,.80,e)*fray(n*.5+g*.5,sat(uOut*1.2+(1.-u)*uOut*.6-.05))*smoothstep(0.,.12,u); D=vec4(0.); vec3 c=ramp(uP.w,steps(.46+.5*u+.5*(g-.5),5.,.42)); c=mix(c,ramp(uP.w,.10),smoothstep(.60,.86,e)*.85); c=mix(c,vec3(1.1),smoothstep(.36,.08,e)*.75); lay(c,a); L=ramp(uP.w,.6)*a*.35*uQ.w; show(uAlpha,vFog); }`, { order: 42, seg: [40, 2], n: 12, pull: 1.6 });
}

// ───────── 잔 조각
const tone = (g, row, o) => like(g, { row, lit: 0, ...o });
const M = {
  big: like(G.puff, { s0: 2.8, s1: 8.0, life: 1.45 }), low: like(G.puff, { s0: 1.6, s1: 4.2, life: .8, alpha: .60 }), inkDrop: tone(G.drop, R.smoke, { v0: .03, v1: .02, s0: 1.15, s1: .6, life: .62, grav: 13, alpha: .96 }), inkBlot: like(G.stain, { row: R.smoke, v0: .02, alpha: .60, s0: 1.0, s1: 1.7, life: 3.4 }),
  ice: like(G.glint, { row: R.ice, s0: 1.9, s1: .5, life: .42, rotV: 2 }), shard: like(G.splinter, { row: R.ice, lit: 0, v0: .95, s0: 1.3, s1: .9, life: .8, add: .2 }), frost: tone(G.puff, R.ice, { v0: 1, v1: .8, alpha: .34, s0: 1.4, s1: 3.8, life: .6 }),
  venom: tone(G.puff, R.blood, { v0: .62, v1: .34, alpha: .40, add: .15, s0: 1.6, s1: 4.6, life: .6 }), petal: like(G.petal, { row: R.pink, v0: 1.0, s0: 1.25, s1: 1.05, life: 1.35, grav: 2.2, drag: 1.4 }), petal2: like(G.petal, { row: R.pink, v0: .78, s0: .95, s1: .8, life: 1.6, grav: 1.6, drag: 1.6 }),
  sea: tone(G.puff, R.water, { v0: .95, v1: .66, alpha: .44, add: .12, s0: 1.8, s1: 5, life: .7 }), flame: like(G.flame, { s0: 1.7, s1: 3.0, life: .50, asp: .7 }), tongue: like(G.flame, { s0: 1.3, s1: 2.6, life: .34, asp: .62 }),
};
// d0에서 D까지 st마다 fn(거리)를 부르고 다음 자리를 돌려준다
const march = (d0, D, st, fn) => { for (; d0 < D; d0 += st) fn(d0); return d0; };
// 넓이의 울타리에 갇히지 않게 부른다(하늘을 나는 것)
const open = fn => { const a = pen.now; pen.now = null; try { return fn(); } finally { pen.now = a; } };
const camSide = (dx, dz) => { const r = F.uCamR.value; return dx * r.x + dz * r.z < 0 ? -1 : 1; };
// 짐승 그림을 빌린다. kind 'tiger'|'leopard', pose 0 움츠림 1 뻗음 2 내려앉음
export function beast(fx, kind, pose, x, z, dx, dz) { const q = ARMS[kind][pose], [a, b, c, d] = cutOut(q), p = fx.piece('f-beast').at(x, z, dx, dz); p.u.uMap.value = pics.arms; p.u.uRect.value.set(a, b, c, d); p.u.uBox.value.set(0, 0, 0, 0); return p; }
export const shapeOf = (kind, pose) => { const [x0, y0, x1, y1] = ARMS[kind][pose]; return (y1 - y0) / (x1 - x0); };      // 그림의 높이/길이

export const READY = {}, CAST = {}, HITS = {}, SND = {}, SND_AT = { cross: {}, snake: {}, lanes: {}, shot: {}, burst: {}, slit: {}, swing: {}, bolt: {}, lob: {}, leap: {}, land: {}, push: {}, gust: {}, orbit: {}, curve: {} };
export const ON = { cross: {}, snake: {}, lanes: {}, shot: {}, burst: {}, slit: {}, swing: {}, bolt: {}, lob: {}, leap: {}, land: {}, push: {}, gust: {}, orbit: {}, curve: {} };

// ═════════ 유비: 쌍검 가르기. 두 초승달이 엇갈려 날고, 엇갈린 자리에서 X자가 번쩍인 뒤 땅에 X가 남는다
CAST.ssanggeom = (fx, c) => { const T = paint('gold'), y = fx.h(c.x, c.z), a = lean(fx, c.dx, c.dz); for (const s of [-1, 1]) { const [X, Z] = side(c, 1.3, s * 1.2); cut(fx, X, 2.7, Z, 6.4, .85, a + s * .85, R.gold, { life: .22, draw: .05, flip: s }); fx.glow.put(T.star, 0, X, y + 2.8, Z, 0, 0, 0, .8); } ringDust(fx, c.x, c.z, 1, 9, 8, G.puff, .8); };
ON.cross.ssanggeom = (fx, e) => {
  const T = paint('gold'), H = e.w / 2, Q = lanesOf({ k: 'cross', L: e.L, gap: e.gap }, e.x, e.z, e.dx, e.dz), len = Q[0].L, T1 = len / e.v; swath(fx, pen.now, R.gold, { v: e.v, cool: .30, life: 2.0, soil: .85, lines: .32, light: .6 });
  Q.forEach((q, i) => {
    const s = i ? -1 : 1, p = fx.piece('f-moon').at(q.x, q.z, q.dx, q.dz), g = fx.piece('gash').at(q.x, q.z, q.dx, q.dz, len / 2, 0, len / 2 + 1, H); let d0 = 1.5;
    fx.run([g, p], T1 + 2.2, t => {
      const D = Math.min(len, e.v * t + 1.5), k = clamp01((t - T1) / .22); p.t(t, k).P(D + k * 1.5, H * 1.04, (1.3 + e.w * .22) * (.45 + .55 * clamp01(t / .08)), R.gold).Q(2.0, s * H * .66, 7, 1); p.mesh.visible = k < 1; g.t(t, smooth(T1 + .8, T1 + 2.2, t)).P(D, H * .40, R.gold, 2.4 * (1 - smooth(T1 * .8, T1 + 1.0, t)) + .2);
      d0 = march(d0, D, .62, d => { const o = rs(H * .9), [X, Z] = side(q, d - 1, o), Y = fx.h(X, Z), w = Math.sign(o); fx.soft.put(rnd() < .6 ? M.low : T.puff, 0, X, Y + .5, Z, q.dx * 7 - q.dz * w * 5, rr(1, 4), q.dz * 7 + q.dx * w * 5, rr(.5, .9)); fx.glow.put(T.dash, 0, X, Y + rr(.6, 3.2), Z, q.dx * rr(26, 44), rs(1), q.dz * rr(26, 44), rr(.8, 1.4)); if (rnd() < .5) fx.glow.put(T.spark, 0, X, Y + .5, Z, q.dx * 8 + rs(5), rr(5, 12), q.dz * 8 + rs(5), 1.1); if (rnd() < .3) fx.soft.put(G.chunk, 0, X, Y + .3, Z, q.dx * 5 + rs(4), rr(5, 9), q.dz * 5 + rs(4), rr(.6, 1.1)); });
    });
  });
  fx.later(T1 / 2, () => { const [X, Z] = side(e, e.L / 2, 0), Y = fx.h(X, Z), a = lean(fx, e.dx, e.dz); for (const s of [-1, 1]) { cut(fx, X, 2.4, Z, 7.5 + H * 1.6, 1.3 + H * .10, a + s * .62, R.gold, { bend: .10, life: .42, draw: .05, core: .9 }); cut(fx, X, 2.4, Z, 10 + H * 1.8, .34, a + s * .62, R.pale, { bend: .05, life: .30, draw: .04, core: 1, wait: .02 }); } fx.glow.put(T.star, 0, X, Y + 2.4, Z, 0, 0, 0, 2.6); fx.glow.put(T.burst, 0, X, Y + 1.8, Z, 0, 0, 0, 1.4); sparks(fx, T.spark, X, Y + 1.6, Z, 20, 15, 3, 13, 1.3); ringDust(fx, X, Z, 1, 12, 8 + H); });
};
SND.ssanggeom = [['sword-draw', .8], ['wind-slash', 1, .03]]; SND_AT.cross.ssanggeom = [['swing-big', .8], ['cleave-low', .9, .20], ['wind-slash', .6, .24]];

// ═════════ 장비: 장팔 찌르기. 사모 끝에서 붉은 살무사가 튀어나와 땅을 구불구불 기어 끝에서 물어뜯는다
CAST.jangpal = (fx, c) => { const T = paint('blood'), y = fx.h(c.x, c.z), [X, Z] = side(c, 2.4, 0); fx.glow.put(T.burst, 0, X, y + 2, Z, 0, 0, 0, 1.0); fx.glow.put(T.star, 0, X, y + 2.2, Z, 0, 0, 0, 1.3); fling(fx, G.puff, c.x, y + .6, c.z, -c.dx, -c.dz, 8, 11, .8, 3.4, .9, .9, 'soft'); fling(fx, T.dash, X, y + 2, Z, c.dx, c.dz, 9, 30, -1, 5, .5, 1.1); };
ON.snake.jangpal = (fx, e) => {
  if (!pics.viper) return; const { L, w, amp, turns, v } = e, T = paint('blood'), g = w / 6, r = 1.22 * g, S = 17 * g, T1 = L / v, q = TAU * turns / L, up = e.stage > 1, p = fx.piece('f-viper').at(e.x, e.z, e.dx, e.dz), rut = fx.piece('f-rut').at(e.x, e.z, e.dx, e.dz, L / 2, 0, L / 2 + 1, amp + w / 2 + 1), h = { k: 'snake', L, amp, turns }; let d0 = 1, n = 0;
  p.u.uMap.value = pics.arms; p.u.uBody.value = pics.viper; p.u.uPath.value.set(amp, q, 0, camSide(e.dx, e.dz)); swath(fx, pen.now, R.blood, { v, cool: .22, life: 1.6, soil: .8, lines: .5, light: .4 });
  fx.run([rut, p], T1 + 2.6, (t, dt) => {
    // 끝에서 머리를 쳐들었다가 내리꽂고, 붉은 빛으로 흩어진다
    const D = Math.min(L - 1.5 * g, v * t + 1), a = clamp01((t - T1 + .05) / .16), b = clamp01((t - T1 - .10) / .09), k = clamp01((t - T1 - .20) / .38), lift = (1.3 + 2.6 * easeOut(a) - 3.0 * b * b) * g; p.t(t, k).P(D + b * 1.4 * g, S, r, R.blood).Q(Math.max(.1, lift), g, 1 + b, .10 * Math.sin(t * 34) + .42 * a - .85 * b); p.mesh.visible = k < 1; rut.t(t, smooth(T1 + 1, T1 + 2.6, t)).P(L, r * 1.05, D, R.blood).Q(amp, q, 1 - smooth(T1, T1 + .9, t));
    d0 = march(d0, D - 1, .5, d => { const m = bend(h, d), s = rnd() < .5 ? -1 : 1, [X, Z] = side(e, d, m + s * rr(.7, 1) * w * .46), Y = fx.h(X, Z); fx.soft.put(rnd() < .7 ? M.low : M.venom, 0, X, Y + .5, Z, e.dx * 5 - e.dz * s * rr(4, 9), rr(1, 4.5), e.dz * 5 + e.dx * s * rr(4, 9), rr(.6, 1.05)); if (rnd() < .55) fx.soft.put(G.chunk, 0, X, Y + .3, Z, e.dx * 4 - e.dz * s * 6, rr(4, 10), e.dz * 4 + e.dx * s * 6, rr(.7, 1.2)); if (rnd() < .5) fx.glow.put(T.dash, 0, X, Y + rr(.6, 2.4), Z, e.dx * rr(18, 34), rs(2), e.dz * rr(18, 34), rr(.7, 1.2)); });
    if (k < .6) for (n += dt * 70; n >= 1; n--) { const [X, Z] = side(e, D + 2 * g, bend(h, Math.min(L, D)) + rs(1.4)); fx.fire.put(T.mote, 0, X, fx.h(X, Z) + rr(.8, 3.4), Z, e.dx * 6 + rs(4), rr(0, 5), e.dz * 6 + rs(4), rr(.7, 1.2)); }
  });
  fx.later(T1 + .19, () => { const [X, Z] = side(e, L - 1.5 * g, bend(h, L)), Y = fx.h(X, Z); fx.glow.put(T.burst, 0, X, Y + 1.4, Z, 0, 0, 0, 1.2 * g + .3); fx.glow.put(T.star, 0, X, Y + 1.6, Z, 0, 0, 0, 1.9); ringDust(fx, X, Z, 1, 14, 9, G.puff, 1); clods(fx, X, Z, 1.2, 10, 7, 5, 13, 1.2); fx.bleed(X, Y + 1.8, Z, e.dx, e.dz, 8); if (up) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, k = rr(1, 1.6); fx.so.rise(BIG.SPIKE, .02, X + Math.cos(a) * 2, Y - .2, Z + Math.sin(a) * 2, k, k * 1.3, Math.cos(a), Math.sin(a), .6, rr(1, 1.4)); } });
};
SND.jangpal = [['spear', 1], ['chain', .4, .04]]; SND_AT.snake.jangpal = [['whirl', .9], ['roar-wave', .5, .05], ['pierce-hit', 1, .50]];

// ═════════ 조운: 은창 세 줄기. 가늘고 곧은 은빛 창들이 나란히 뻗어 줄을 꿰고, 얼음 조각으로 부서진다
CAST.eunchang = (fx, c) => { const T = paint('ice'), y = fx.h(c.x, c.z), [X, Z] = side(c, 2, 0); fx.glow.put(T.star, 0, X, y + 2.4, Z, 0, 0, 0, 1.5); fling(fx, T.dash, X, y + 2.3, Z, c.dx, c.dz, 10, 34, -1, 3, .6, 1.1); ringDust(fx, c.x, c.z, 1, 8, 9, G.puff, .8); };
ON.lanes.eunchang = (fx, e) => {
  const { n, gap, L, w, v } = e, T = paint('ice'), T1 = L / v, HOLD = .15, p = fx.piece('f-lance').at(e.x, e.z, e.dx, e.dz), Y0 = 2.2, C = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * gap), g = C.map(s => { const [X, Z] = side(e, 0, s); return fx.piece('gash').at(X, Z, e.dx, e.dz, L / 2, 0, L / 2 + 1, w * .5); }); let d0 = 1, done = 0;
  swath(fx, pen.now, R.ice, { v, cool: .34, life: 1.4, soil: .7, lines: .42, light: .6 }); for (const s of C) { const [X, Z] = side(e, .8, s); fx.glow.put(T.star, 0, X, fx.h(X, Z) + Y0, Z, 0, 0, 0, 1.2); }
  fx.run([...g, p], T1 + 1.9, t => {
    const D = Math.min(L, v * t + 1), k = clamp01((t - T1 - HOLD) / .40); p.t(t, k).P(D, .4, .17, R.ice).Q(n, gap, 3.7, Y0); p.u.uBox.value.set(1.6 * (1 - smooth(T1 * .5, T1, t)), 1 + 1.4 * (1 - smooth(T1, T1 + .2, t)), 1, 1); p.mesh.visible = k < 1; g.forEach(q => q.t(t, smooth(T1 + .7, T1 + 1.9, t)).P(D, w * .20, R.ice, 1.6 * (1 - smooth(T1, T1 + .6, t))));
    d0 = march(d0, D, .8, d => { for (const s of C) { const [X, Z] = side(e, d, s + rs(w * .4)), Y = fx.h(X, Z); if (rnd() < .5) fx.soft.put(rnd() < .5 ? M.low : M.frost, 0, X, Y + .6, Z, e.dx * 6 + rs(4), rr(1, 3), e.dz * 6 + rs(4), rr(.45, .8)); if (rnd() < .5) fx.glow.put(T.dash, 0, X, Y + rr(1.2, 3), Z, e.dx * rr(40, 60), rs(.6), e.dz * rr(40, 60), rr(.7, 1.2)); } });
    if (!done && t > T1 + HOLD) { done = 1; for (const s of C) for (let d = 1.5; d < L; d += 1.5) { const [X, Z] = side(e, d + rs(.6), s), Y = fx.h(X, Z) + Y0; fx.fire.put(M.ice, rnd() * .14, X, Y + rs(.5), Z + rs(.4), rs(2), rr(-1, 3), rs(2), rr(.7, 1.3)); if (rnd() < .6) fx.soft.put(M.shard, 0, X, Y, Z, rs(4), rr(2, 6), rs(4), rr(.5, .95)); } }
  });
  fx.later(T1, () => { for (const s of C) { const [X, Z] = side(e, L - .4, s), Y = fx.h(X, Z) + Y0; fx.glow.put(T.star, 0, X, Y, Z, 0, 0, 0, 1.7); fling(fx, T.spark, X, Y, Z, e.dx, e.dz, 5, 16, 0, 7, .7, 1.1); } });
};
SND.eunchang = [['spear', 1.1]]; SND_AT.lanes.eunchang = [['wind-slash', 1], ['arrow-great', .6, .02], ['pierce-hit', .8, .16]];

// ═════════ 황충: 삼연시. 한 발마다 시위가 터지고, 굵은 금빛 화살 한 대가 곧게 지나간다
CAST.samyeon = (fx, c) => { const y = fx.h(c.x, c.z); ringDust(fx, c.x, c.z, 1, 8, 7, G.puff, .8); fx.glow.put(paint('sun').glow, 0, c.x, y + 2.5, c.z, 0, 0, 0, .6); };
ON.shot.samyeon = (fx, e) => {
  const { L, w, v } = e, T = paint('sun'), last = e.i >= e.n - 1, g = (.92 + (last ? .28 : .07 * e.i)) * Math.sqrt(w / 2.6), T1 = L / v, Y0 = 2.7, p = fx.piece('f-arrow').at(e.x, e.z, e.dx, e.dz), q = fx.piece('f-bang').at(e.x, e.z, e.dx, e.dz), m = fx.piece('comet').at(e.x, e.z, e.dx, e.dz), c = fx.piece('gash').at(e.x, e.z, e.dx, e.dz, L / 2, 0, L / 2 + 1, w * .5), [X0, Z0] = side(e, 2, 0), y = fx.h(X0, Z0) + Y0; let d0 = 1; m.u.uBox.value.set(.6, 0, 0, 0);
  swath(fx, pen.now, R.sun, { v, cool: .20, life: 1.1, soil: .5, lines: .7, light: .7 });
  fx.run([c, m, q, p], T1 + 1.5, t => {
    const D = Math.min(L, v * t + 2.5), k = clamp01((t - T1) / .18); p.t(t, k).P(D, 9.2 * g, g, R.sun).Q(Y0, 0, 1.1); m.t(t, k).P(D - 6.5 * g, 12, .62 * g, R.sun).Q(0, Y0, 0, .05); p.mesh.visible = k < 1; m.mesh.visible = k < 1 && D > 8 * g; q.t(t, smooth(.10, .34, t)).P(3.4 + 5 * t, 1.5, (2.1 + .4 * g) * g, R.sun).Q(Y0, clamp01(t / .20), 3, 1.1); q.mesh.visible = t < .34; c.t(t, smooth(T1 + .3, T1 + 1.5, t)).P(D, w * .22, R.sun, 1.5 * (1 - smooth(T1, T1 + .5, t)));
    d0 = march(d0, D, .95, d => { const o = rs(w * .45), [X, Z] = side(e, d, o), Y = fx.h(X, Z), s = Math.sign(o); fx.soft.put(M.low, 0, X, Y + .4, Z, e.dx * 6 - e.dz * s * 5, rr(1, 3), e.dz * 6 + e.dx * s * 5, rr(.45, .8)); fx.glow.put(T.dash, 0, X, Y + rr(1.2, 3.6), Z, e.dx * rr(30, 55), rs(.6), e.dz * rr(30, 55), rr(.7, 1.2)); });
  });
  fx.glow.put(T.star, 0, X0, y, Z0, 0, 0, 0, 1.15 * g); fx.glow.put(T.burst, 0, X0, y, Z0, 0, 0, 0, .7 * g); fling(fx, G.puff, e.x, fx.h(e.x, e.z) + .5, e.z, -e.dx, -e.dz, 6, 10, .5, 2.4, 1, .85, 'soft'); fling(fx, T.spark, X0, y, Z0, e.dx, e.dz, 8, 18, -2, 6, .8, 1);
  fx.later(T1, () => { const [X, Z] = side(e, L - 1, 0), Y = fx.h(X, Z); fx.glow.put(T.burst, 0, X, Y + 1.6, Z, 0, 0, 0, .9 * g); ringDust(fx, X, Z, .6, 8, 7); clods(fx, X, Z, .8, 5, 5, 4, 10, 1); });
};
SND.samyeon = [['bow-draw', .6]]; SND_AT.shot.samyeon = [['arrow-great', 1.1], ['bow-shot', .8, .01], ['strike-last', .45, .03]];

// ═════════ 마초: 금창 찌르기. 금빛 한 줄로 내달아 멈춘 자리에서 사자의 갈기가 둥글게 터진다
CAST.geumchang = (fx, c) => {
  const { L, w, v } = c.k, T = paint('gold'), T1 = L / v, p = fx.piece('wake'), q = fx.piece('wake'), g = fx.piece('gash').at(c.x, c.z, c.dx, c.dz, L / 2, 0, L / 2 + 1, w * .5), m = fx.piece('f-moon').at(c.x, c.z, c.dx, c.dz), y0 = fx.h(c.x, c.z); let d0 = 1, far = 1; p.u.uBox.value.set(.7, 1, 0, 0); q.u.uBox.value.set(1, .7, 0, 0);
  fx.glow.put(T.star, 0, c.x, y0 + 2.4, c.z, 0, 0, 0, 1.5); ringDust(fx, c.x, c.z, 1, 12, 10); fling(fx, G.puff, c.x, y0 + .5, c.z, -c.dx, -c.dz, 9, 13, .6, 3, .8, 1, 'soft'); swath(fx, pen.now, R.gold, { v, cool: .22, life: 1.4, soil: .7, lines: .6, light: .6 });
  fx.run([g, p, q, m], T1 + 1.6, t => {
    const s = spot(fx, c.team, c.off, c.x, c.z), on = t < T1 + .05; if (on) far = Math.max(far, Math.min(L, s.on ? (s.x - c.x) * c.dx + (s.z - c.z) * c.dz : L * clamp01(t / T1))); const k = clamp01((t - T1) / .26), [X, Z] = side(c, far + .8, 0), y = fx.h(X, Z); for (const [d, W, len, row, h] of [[p, w * .56, 17, R.gold, 2.0], [q, w * .16, 20, R.pale, 2.6]]) { d.u.uPlace.value.set(c.x, c.z, X, Z); d.t(t, k).P(1, Math.min(far, len), W, row).Q(y0 + h, y + h, 0, .06); d.mesh.visible = k < 1 && far > 1; }
    m.t(t, clamp01(k * 1.8)).P(far + 3.2, w * .52, 1.5, R.gold).Q(2.1, 0, 4, 1); m.mesh.visible = k < .55 && far > 2; g.t(t, smooth(T1 + .5, T1 + 1.6, t)).P(far, w * .24, R.gold, 1.6 * (1 - smooth(T1, T1 + .6, t)));
    d0 = march(d0, far, .6, d => { const o = rs(w * .5), [x, z] = side(c, d, o), Y = fx.h(x, z), j = Math.sign(o); fx.soft.put(M.low, 0, x, Y + .5, z, c.dx * 5 - c.dz * j * 7, rr(1, 3.4), c.dz * 5 + c.dx * j * 7, rr(.55, .95)); fx.glow.put(T.dash, 0, x, Y + rr(.8, 3.6), z, c.dx * rr(26, 44), rs(1), c.dz * rr(26, 44), rr(.8, 1.4)); if (rnd() < .4) fx.glow.put(T.spark, 0, x, Y + .4, z, -c.dx * 6 + rs(5), rr(4, 10), -c.dz * 6 + rs(5), 1); });
  });
};
ON.burst.geumchang = (fx, e) => {
  const T = paint('gold'), r = e.r, y = fx.h(e.x, e.z), up = e.stage > 1, p = fx.piece('f-mane').at(e.x, e.z, 1, 0), s = fx.piece('crack').at(e.x, e.z, 1, 0, 0, 0, r * 1.06, r * 1.06); swath(fx, pen.now, R.gold, { v: r / .10, cool: .30, life: 1.7, soil: .9, lines: .8, light: .7 }); let n = 0;
  fx.run([s, p], 2.2, (t, dt) => { const u = easeOut(clamp01(t / .15), 2.4), k = clamp01((t - .24) / .36); p.t(t, k).P(r, Math.max(.04, u), 2.5 + r * .10, R.gold).Q(up ? 42 : 36, .62 + .5 * t, .058, 1.25); p.mesh.visible = k < 1; s.t(t, smooth(1.1, 2.2, t)).P(r * .96, 0, R.gold, 1.3 * (1 - smooth(.2, 1.1, t))).Q(.10, .7); if (t < .22) for (n += dt * 150; n >= 1; n--) { const a = rnd() * TAU, C = Math.cos(a), S = Math.sin(a), q = r * rr(.25, .75); fx.glow.put(T.dash, 0, e.x + C * q, y + rr(.6, 3.4), e.z + S * q, C * rr(18, 32), rr(-1, 3), S * rr(18, 32), rr(.9, 1.5)); } });
  fx.stamp('ring', e.x, e.z, 1, 0, { box: [0, 0, r * 1.15, r * 1.15], P: [r * .97, .8 + r * .05, R.gold, 0], Q: [.15, 2.8, 1.2], life: .45 }); fx.glow.put(T.star, 0, e.x, y + 2.4, e.z, 0, 0, 0, 2.7); fx.glow.put(T.burst, 0, e.x, y + 1.4, e.z, 0, 0, 0, 1 + r * .08); sparks(fx, T.spark, e.x, y + 1.4, e.z, 24, 9 + r, 4, 15, 1.3); ringDust(fx, e.x, e.z, r * .3, 18, 6 + r * .9, M.big, .55, 3); clods(fx, e.x, e.z, r * .4, 16, 5 + r * .6, 6, 14, 1.2);
};
SND.geumchang = [['gallop-by', 1], ['spear', .8, .03]]; SND_AT.burst.geumchang = [['strike-last', 1], ['roar-wave', .9, .02], ['slam', .7, .04]];

// ═════════ 조조: 의천검기. 겨눈 곳을 푸른 금이 가로질러 달리고, 그 뒤를 따라 칼날들이 줄지어 솟는다
CAST.uicheon = (fx, c) => { const T = paint('blue'), y = fx.h(c.x, c.z), a = lean(fx, c.dx, c.dz); cut(fx, c.x + c.dx * 1.6, 2.9, c.z + c.dz * 1.6, 7.2, .8, a - .5, R.blue, { life: .26, draw: .05 }); fx.glow.put(T.star, 0, c.x + c.dx * 2.4, y + 3.2, c.z + c.dz * 2.4, 0, 0, 0, 1.2); };
ON.slit.uicheon = (fx, e) => {
  const { W, w } = e, T = paint('blue'), D = span(e), H = w / 2, n = Math.min(42, Math.round(W / .95)), c = { x: e.x - e.dx * W / 2, z: e.z - e.dz * W / 2, dx: e.dx, dz: e.dz }, v = W / D, p = fx.piece('f-blades').at(e.x, e.z, e.dx, e.dz), g = fx.piece('gash').at(c.x, c.z, c.dx, c.dz, W / 2, 0, W / 2 + 1, H); let d0 = .3; swath(fx, pen.now, R.blue, { v, cool: .30, life: 1.8, soil: .9, lines: .8, light: .8 });
  fx.run([g, p], D + 2.2, (t, dt) => {
    const f = v * t, k = clamp01((t - D - .20) / .40), h = Math.min(W, f), [X, Z] = side(c, h, 0), Y = fx.h(X, Z); p.t(t, k).P(W, f, 5.4 + w * .32, R.blue).Q(n, v * .11, H * .42, 1.1); p.mesh.visible = k < 1; g.t(t, smooth(D + .9, D + 2.2, t)).P(h, H * .36, R.blue, 2.6 * (1 - smooth(D + .1, D + 1, t)) + .15);
    if (t < D && dt > 0) { fx.glow.put(T.glow, 0, X, Y + .8, Z, 0, 0, 0, .8); for (let i = 0; i < 3; i++) fx.glow.put(T.spark, 0, X, Y + .4, Z, -c.dx * 9 + rs(8), rr(4, 13), -c.dz * 9 + rs(8), rr(1, 1.5)); }
    d0 = march(d0, h, .55, d => { const [x, z] = side(c, d, rs(H * .8)), y = fx.h(x, z); fx.glow.put(T.dash, rnd() * .06, x, y + .4, z, rs(1), rr(20, 42), rs(1), rr(.9, 1.6)); fx.soft.put(M.low, .02, x, y + .4, z, -c.dz * rs(9), rr(2, 6), c.dx * rs(9), rr(.55, .95)); if (rnd() < .5) fx.soft.put(G.chunk, .02, x, y + .3, z, rs(5), rr(6, 12), rs(5), rr(.7, 1.2)); if (rnd() < .4) fx.fire.put(T.mote, .1, x, y + rr(1, 4), z, 0, rr(2, 6), 0, rr(.7, 1.1)); });
  });
};
SND.uicheon = [['sword-draw', 1], ['wind-slash', .5, .05]]; SND_AT.slit.uicheon = [['blade-sweep', .9], ['earth-crack', .8, .05], ['wind-slash', .8, .16]];

// ═════════ 하후돈: 독안참. 마른 먹붓처럼 거친 획을 엇갈려 긋고, 그을 때마다 더 넓다
CAST.dokan = (fx, c) => { const y = fx.h(c.x, c.z); ringDust(fx, c.x, c.z, 1, 8, 8, G.puff, .85); fx.glow.put(G.glint, 0, c.x, y + 3.6, c.z, 0, 0, 0, 1.2); };
ON.swing.dokan = (fx, e) => {
  const i = e.i || 0, last = i >= (e.of || 3) - 1, r = e.r, H = e.a * RAD / 2, s = i % 2 ? -1 : 1, T = paint('steel'), B = Math.atan2(e.dz, e.dx), y = fx.h(e.x, e.z), p = fx.piece('f-ink').at(e.x, e.z, e.dx, e.dz), g = fx.piece('scar').at(e.x, e.z, e.dx, e.dz, 0, 0, r * 1.05, r * 1.05), SW = .11 + i * .012, th = .46 + .05 * i; let i0 = 0;
  swath(fx, pen.now, R.steel, { v: r / .08, cool: .13, life: 1.1, soil: .8, lines: .35, light: .3 });
  fx.run([g, p], 1.5, t => {
    const u = easeOut(clamp01(t / SW), 1.4), k = clamp01((t - SW) / .34); p.t(t, clamp01((t - SW - .20) / .20)).P(r * (.985 + .015 * k), H, u * 1.02, s).Q(th, 1.5 + .25 * i, last ? 1.5 : .7 * s, .30 + .45 * k); p.mesh.visible = t < SW + .40; g.t(t, smooth(.5, 1.5, t)).P(r * .97, H, clamp01(t / SW), R.steel).Q(.35, 1.0 + .25 * i);
    for (const N = 20 + i * 6; i0 < u * N; i0++) { const A = B + s * (-H + 2 * H * i0 / N), C = Math.cos(A), S = Math.sin(A), d = r * rr(.62, .95), X = e.x + C * d, Z = e.z + S * d, Y = fx.h(X, Z), tx = -S * s, tz = C * s; fx.fire.put(M.inkDrop, 0, X, Y + rr(1, 2.8), Z, tx * rr(9, 20) + C * rr(1, 7), rr(1, 7), tz * rr(9, 20) + S * rr(1, 7), rr(.7, 1.5)); fx.soft.put(M.low, .01, X, Y + .5, Z, tx * 7 + C * 5, rr(1, 4), tz * 7 + S * 5, rr(.5, .9)); if (i0 % 2) fx.glow.put(T.spark, 0, X, Y + 1.6, Z, tx * 16 + C * 6, rr(0, 9), tz * 16 + S * 6, rr(.9, 1.4)); if (i0 % 4 === 0) fx.low.put(M.inkBlot, .02, X, Y + .05, Z, 0, 0, 0, rr(.6, 1.3)); if (i0 % 5 === 0) fx.debris(X, Y + 1.6, Z, tx, tz, .8 + .2 * i); }
  });
  const A = B + s * H * .5; fx.glow.put(G.glint, .05, e.x + Math.cos(A) * r * .9, y + 2, e.z + Math.sin(A) * r * .9, 0, 0, 0, 1.6 + .4 * i); if (last) { fx.stamp('ring', e.x, e.z, 1, 0, { box: [0, 0, r * 1.1, r * 1.1], P: [r * .96, .9, R.steel, 0], Q: [.4, 2.4, .8], life: .34 }); clods(fx, e.x + e.dx * r * .6, e.z + e.dz * r * .6, r * .3, 14, 8, 6, 14, 1.2); }
};
SND.dokan = [['armor', .6]]; SND_AT.swing.dokan = [['swing-big', 1], ['cleave-low', .8, .03], ['pierce-hit', .5, .05]];

// ═════════ 장료: 번개 베기. 섬광과 함께 사라져 길 끝에 선다. 고요한 한 박자 뒤 가는 번개가 되돌아 달리고, 길 위의 모두가 한꺼번에 쓰러진다
CAST.beongae = (fx, c) => {
  const { L, w, v } = c.k, T = paint('bolt'), T1 = L / v, late = c.art.late || .35, y0 = fx.h(c.x, c.z), g = fx.piece('gash').at(c.x, c.z, c.dx, c.dz, L / 2, 0, L / 2 + 1, w * .5), q = fx.piece('wake'); let d0 = 1, n = 0; q.u.uBox.value.set(1, .5, 0, 0);
  fx.glow.put(T.star, 0, c.x, y0 + 2.3, c.z, 0, 0, 0, 2.6); fx.glow.put(T.burst, 0, c.x, y0 + 1.6, c.z, 0, 0, 0, 1.0); ringDust(fx, c.x, c.z, 1, 14, 12, G.puff, .9); fling(fx, G.puff, c.x, y0 + .5, c.z, -c.dx, -c.dz, 8, 15, .6, 3, .7, 1, 'soft');
  fx.run([g, q], T1 + late + .3, (t, dt) => {
    // 지나간 뒤에는 머리카락 같은 빛 한 줄만 남아 파르르 떤다
    const D = Math.min(L, v * t), k = clamp01((t - T1) / .16), [X, Z] = side(c, D, 0), y = fx.h(X, Z); q.u.uPlace.value.set(c.x, c.z, X, Z); q.t(t, k).P(1, Math.min(D, 30), .5, R.pale).Q(y0 + 2.2, y + 2.2, 0, .02); q.mesh.visible = k < 1 && D > 1; g.t(t, smooth(T1 + late, T1 + late + .3, t)).P(D, .5 + .10 * Math.sin(t * 90), R.bolt, .75 + .35 * Math.sin(t * 61)); g.u.uAge.value = Math.min(t, .1);
    d0 = march(d0, D, 1.1, d => { const o = rs(w * .4), [x, z] = side(c, d, o), s = Math.sign(o), Y = fx.h(x, z); fx.soft.put(M.low, 0, x, Y + .4, z, -c.dz * s * 6, rr(.6, 1.8), c.dx * s * 6, rr(.4, .7)); fx.glow.put(T.dash, 0, x, Y + rr(1, 3.6), z, c.dx * rr(50, 80), 0, c.dz * rr(50, 80), rr(.7, 1.2)); });
    if (t > T1) for (n += dt * 26; n >= 1; n--) { const [x, z] = side(c, rnd() * L, rs(w * .4)); fx.glow.put(T.spark, 0, x, fx.h(x, z) + rr(.3, 2.2), z, rs(3), rr(1, 5), rs(3), rr(.6, 1)); }
  });
  fx.later(T1, () => { const [X, Z] = side(c, L, 0), y = fx.h(X, Z); fx.glow.put(T.star, 0, X, y + 2.4, Z, 0, 0, 0, 1.6); fling(fx, G.puff, X, y + .5, Z, c.dx, c.dz, 9, 11, .5, 2.6, .9, .9, 'soft'); });
};
ON.bolt.beongae = (fx, e) => {
  const T = paint('bolt'), dx = e.x - e.x0, dz = e.z - e.z0, l = Math.hypot(dx, dz) || 1, c = { x: e.x0, z: e.z0, dx: dx / l, dz: dz / l }, H = (e.w || 7) / 2, up = e.stage > 1, N = Math.max(3, Math.round(l / 4.2)); swath(fx, pen.now, R.bolt, { v: 0, cool: .24, life: 1.6, soil: .9, lines: 1, light: 1 });
  // 가는 번개 두세 가닥이 길을 되짚어 달린다. 토막마다 조금씩 늦게 번쩍인다
  for (let b = 0; b < (up ? 3 : 2); b++) { let px = c.x, pz = c.z, py = fx.h(px, pz) + 2; for (let i = 1; i <= N; i++) { const o = i === N ? 0 : rs(H * .62), [X, Z] = side(c, l * i / N, o), Y = fx.h(X, Z) + rr(.9, 2.7); fx.bolts.strike(px, py, pz, X, Y, Z, { w: b ? .07 : .12, life: .26, jag: .20, row: 8, wait: i * .010 + b * .035, branch: b ? 0 : 1 }); px = X; py = Y; pz = Z; } }
  for (const s of [-1, 1]) { const [X, Z] = side(c, 0, s * H * .92); fx.stamp('gash', X, Z, c.dx, c.dz, { box: [l / 2, 0, l / 2 + 1, 1.4], P: [l, .34, R.bolt, 1.6], life: .9, hold: .15 }); }
  { const g = fx.piece('gash').at(c.x, c.z, c.dx, c.dz, l / 2, 0, l / 2 + 1, H); fx.run([g], 1.8, t => g.t(t, smooth(.6, 1.8, t)).P(l, H * .45, R.bolt, 2.4 * (1 - smooth(.05, .8, t)))); }
  for (let d = .8; d < l; d += .55) { const o = rs(H * .9), [X, Z] = side(c, d, o), Y = fx.h(X, Z), t = d / l * .06, s = Math.sign(o); fx.glow.put(T.dash, t, X, Y + .6, Z, rs(2), rr(16, 34), rs(2), rr(.8, 1.4)); fx.glow.put(T.spark, t, X, Y + 1.6, Z, rs(12), rr(3, 12), rs(12), rr(1, 1.5)); fx.soft.put(M.low, t, X, Y + .4, Z, -c.dz * s * 8, rr(2, 5), c.dx * s * 8, rr(.6, 1)); if (rnd() < .35) fx.glow.put(T.star, t, X, Y + 1.8, Z, 0, 0, 0, rr(.5, .9)); if (rnd() < .4) fx.soft.put(G.chunk, t, X, Y + .3, Z, rs(6), rr(5, 11), rs(6), rr(.6, 1.1)); }
};
SND.beongae = [['wind-slash', 1], ['gallop-by', .5, .02]]; SND_AT.bolt.beongae = [['lightning', 1.1], ['cleave-big', .8, .02], ['thunder-far', .6, .10]];

// ═════════ 허저: 바위 던지기. 말만 한 바위를 땅에서 뽑아 들어 던진다. 그림자가 짙어지다가 떨어져 산산이 깨진다
const rockSize = r => 1.15 + r * .11, OVER = 6.0;            // 바위의 반지름, 머리 위로 치켜든 높이(m)
READY.maengho = (fx, c) => {
  const s = rockSize(c.k.r), p = fx.so.prop('rock'), y = fx.h(c.x, c.z), [X0, Z0] = side(c, 2.6, 0), yaw = Math.atan2(-c.dx, -c.dz); let n = 0;
  fx.low.put(G.pit, 0, X0, y + .05, Z0, 0, 0, 0, 1 + s * .12); clods(fx, X0, Z0, 1.4, 16, 6, 5, 12, 1.2); fx.soft.puff(10, G.puff, 0, X0, y + .4, Z0, 1.6, 7, .6, 3.4, 1);
  fx.run([p], .30, (t, dt) => { const w = spot(fx, c.team, c.off, c.x, c.z), u = easeOut(clamp01(t / .25), 1.7), [gx, gz] = side({ x: w.x, z: w.z, dx: c.dx, dz: c.dz }, 2.6 * (1 - u), 0); p.at(gx, w.y - s * .8 + (OVER + s * .8) * u, gz, yaw).go(1, 0, s, .5 - .5 * u); for (n += dt * 40; n >= 1; n--) { fx.soft.put(G.chunk, 0, gx + rs(s), w.y + OVER * u - s, gz + rs(s), rs(2), rr(-2, 2), rs(2), rr(.6, 1.2)); fx.soft.put(M.low, 0, gx + rs(s), w.y + OVER * u - s, gz + rs(s), rs(2), -1, rs(2), rr(.4, .7)); } });
};
CAST.maengho = (fx, c) => { ringDust(fx, c.x, c.z, 1, 12, 9); };
ON.lob.maengho = (fx, e) => {
  const T1 = span(e), r = e.r, s = rockSize(r), up = e.stage > 1, y0 = fx.h(e.x0, e.z0) + OVER, y1 = fx.h(e.x, e.z) + s * .5, l = Math.hypot(e.x - e.x0, e.z - e.z0) || 1, dx = (e.x - e.x0) / l, dz = (e.z - e.z0) / l, yaw = Math.atan2(-dx, -dz), A = 2.4 + l * .10, p = fx.so.prop('rock'), q = fx.piece('f-shade').at(e.x, e.z, 1, 0, 0, 0, r, r), m = open(() => fx.piece('f-shade').at(e.x0, e.z0, 1, 0, 0, 0, s * 1.4, s * 1.4)), free = fx.piece('wake'); let n = 0; free.u.uBox.value.set(.1, 1, 0, 0);
  open(() => fx.run([q, m, p, free], T1, (t, dt) => {
    const u = clamp01(t / T1), X = e.x0 + (e.x - e.x0) * u, Z = e.z0 + (e.z - e.z0) * u, Y = y0 + (y1 - y0) * u + 4 * A * u * (1 - u), b = Math.max(0, u - .22), bx = e.x0 + (e.x - e.x0) * b, bz = e.z0 + (e.z - e.z0) * b; p.at(X, Y, Z, yaw).go(1, 0, s, -t * 13); q.t(t, 0).P(r * (.55 + .45 * u), .15 + .5 * u * u); m.at(X, Z, 1, 0, 0, 0, s * 1.5, s * 1.5).t(t, 0).P(s * 1.4, .55 * (1 - .4 * u));
    free.u.uPlace.value.set(bx, bz, X, Z); free.t(t, 0).P(1, 14, s * .8, R.earth).Q(y0 + (y1 - y0) * b + 4 * A * b * (1 - b), Y, 0, .1); free.u.uAlpha.value = .5; free.mesh.visible = u > .05; for (n += dt * 60; n >= 1; n--) { fx.soft.put(G.chunk, 0, X + rs(s), Y - s * .5, Z + rs(s), dx * 12 + rs(3), rr(-2, 3), dz * 12 + rs(3), rr(.7, 1.3)); fx.soft.put(M.low, 0, X + rs(s), Y + rs(s), Z + rs(s), dx * 5, 0, dz * 5, rr(.5, .8)); }
  }));
  fx.later(T1, () => {
    const T = paint('earth'), P = paint('pale'), { x, z } = e, y = fx.h(x, z), N = Math.round(8 + r * .7); swath(fx, pen.now, R.earth, { v: r / .10, cool: .3, life: 2, soil: 1, lines: .5, light: .2 }); fx.stamp('burst', x, z, dx, dz, { box: [0, 0, r * 1.05, r * 1.05], P: [r * .95, 0, 0, 1], life: 4, hold: 2.4 }); { const g = fx.piece('crack').at(x, z, dx, dz, 0, 0, r * 1.05, r * 1.05); fx.run([g], 2.6, t => g.t(t, smooth(1.2, 2.6, t)).P(r * .98, 0, R.earth, .7 * (1 - smooth(.1, .8, t))).Q(.09, .75)); }
    fx.stamp('ring', x, z, 1, 0, { box: [0, 0, r * 1.15, r * 1.15], P: [r * .97, 1.0 + r * .05, R.pale, 0], Q: [.15, 2.8, 1], life: .40 });
    // 깨진 바위는 앞으로 더 많이 튄다
    for (let i = 0; i < N; i++) { const a = Math.atan2(dz, dx) + rs(2.6) * (i % 3 ? 1 : .4), v = rr(.35, 1) * r * .85, k = rr(.32, .62) * s * (i < 3 ? 1.25 : 1); fx.so.hurl(i % 2 ? BIG.BOULDER2 : BIG.BOULDER, 0, x + Math.cos(a) * s * .5, y + .5 + rnd() * s * .6, z + Math.sin(a) * s * .5, Math.cos(a) * v, rr(5, 12), Math.sin(a) * v, k, y + k * .4, 2.2); }
    for (let i = 0; i < 9; i++) { const a = (i + rs(.3)) / 9 * TAU, C = Math.cos(a), S = Math.sin(a), q = r * rr(.62, .8), k = rr(1.5, 2.3) * (r / 9) ** .5, X = x + C * q, Z = z + S * q; fx.so.rise(BIG.SLAB, .01 + rnd() * .03, X, fx.h(X, Z) - .25, Z, k, k, C, S, rr(.7, 1.1), rr(1.4, 2.1)); }
    fx.glow.put(P.star, 0, x, y + 1.6, z, 0, 0, 0, 2.4); fx.glow.put(P.burst, 0, x, y + 1.2, z, 0, 0, 0, 1 + r * .07); ringDust(fx, x, z, r * .2, 20, 6 + r * .9, M.big, .8, 4); ringDust(fx, x, z, r * .6, 18, 5 + r * .3, G.puff, 1.1, 4, .04); clods(fx, x, z, r * .35, 26, 5 + r * .7, 7, 17, 1.4); for (let i = 0; i < 26; i++) { const a = rnd() * TAU, v = rr(4, 5 + r); fx.soft.put(T.dash, 0, x, y + 1, z, Math.cos(a) * v, rr(5, 15), Math.sin(a) * v, rr(.9, 1.5)); }
  });
};
SND.maengho = [['roar-wave', .6]]; SND_AT.lob.maengho = [['whirl', .7], ['swing-big', .6, .03], ['slam', 1.2, .68]];

// ═════════ 손권: 범의 도약. 물빛 범이 되어 덮치고, 내려앉은 자리에 발톱 네 줄이 빛난다
CAST.gangdong = (fx, c) => { const T = paint('water'), y = fx.h(c.x, c.z); ringDust(fx, c.x, c.z, 1, 10, 8, M.sea, .8); fx.glow.put(T.burst, 0, c.x, y + 1.2, c.z, 0, 0, 0, .5); };
ON.leap.gangdong = (fx, e) => {
  if (!pics.arms) return; const T = paint('water'), D = span(e), x0 = e.x, z0 = e.z, y0 = fx.h(x0, z0), l = Math.hypot(e.tx - x0, e.tz - z0) || 1, dx = (e.tx - x0) / l, dz = (e.tz - z0) / l, p = open(() => beast(fx, 'tiger', 1, x0, z0, dx, dz)), X1 = 5.4, k0 = shapeOf('tiger', 1); let n = 0;
  ringDust(fx, x0, z0, 1, 16, 11); clods(fx, x0, z0, 1.4, 10, 6, 5, 11, 1.1); fx.glow.put(T.star, 0, x0, y0 + 1.6, z0, 0, 0, 0, 1.5); fling(fx, M.sea, x0, y0 + .6, z0, -dx, -dz, 10, 12, .8, 4, .9, 1, 'soft'); fx.stamp('ring', x0, z0, 1, 0, { box: [0, 0, 5.4, 5.4], P: [4.6, .9, R.water, 0], Q: [.2, 2.4, 1], life: .42 });
  open(() => fx.run([p], D + .02, (t, dt) => { const w = spot(fx, e.team, e.o, x0 + dx * l * clamp01(t / D), z0 + dz * l * clamp01(t / D)), u = clamp01(t / D); p.at(w.x, w.z, dx, dz).t(t, 0).P(X1, X1 * k0, .42 * (1 - 1.9 * u), R.water).Q(w.y - fx.h(w.x, w.z) + 2.1, .8, 1, 1.2); p.u.uBox.value.set(1.5, .30 - .5 * u, 0, 0); p.u.uAlpha.value = .92 * smooth(0, .05, t); for (n += dt * 90; n >= 1; n--) { fx.glow.put(T.dash, 0, w.x + rs(2.4), w.y + rr(.4, 4.2), w.z + rs(1.4), -dx * rr(6, 16), rs(3), -dz * rr(6, 16), rr(.8, 1.3)); if (rnd() < .4) fx.soft.put(M.sea, 0, w.x - dx * 2, w.y + rr(.8, 3), w.z - dz * 2, rs(2), rs(2), rs(2), rr(.4, .7)); } }));
};
ON.land.gangdong = (fx, e) => {
  if (!pics.arms) return; const T = paint('water'), r = e.r, y = fx.h(e.x, e.z), up = e.stage > 1, f = spot(fx, e.team, e.o, e.x, e.z), o = F.uCamR.value, d = fx.round?.off?.[e.team]?.[e.o], dx = d?.fx ?? (e.team ? -1 : 1), dz = d?.fz ?? 0, h = Math.hypot(dx, dz) || 1, s = camSide(dx, dz), p = beast(fx, 'tiger', 2, e.x, e.z, dx / h, dz / h), ang = -.55 * s, C = Math.cos(ang), S = Math.sin(ang), cx = o.x * C + F.uCamF.value.x * S, cz = o.z * C + F.uCamF.value.z * S, cl = Math.hypot(cx, cz) || 1, k0 = shapeOf('tiger', 2);
  swath(fx, pen.now, R.water, { v: r / .10, cool: .30, life: 1.8, soil: .9, lines: .8, light: .7 }); fx.run([p], .46, t => { p.at(f.x, f.z, dx / h, dz / h).t(t, smooth(.12, .46, t)).P(5.0 + t * 1.5, (5.0 + t * 1.5) * k0, 0, R.water).Q(2.9, 1.0 + t * 3, 1, 1.4); p.u.uBox.value.set(0, 0, 0, 0); });
  const n = up ? 5 : 4, gap = r * 1.5 / n; { const g = fx.piece('f-claw').at(e.x, e.z, cx / cl, cz / cl, 0, 0, r * 1.02, r * 1.02); fx.run([g], 2.6, t => g.t(t, smooth(1.2, 2.6, t)).P(r, clamp01(t / .09), R.water, 1.7).Q(n, gap, r * .13, .30 + r * .035)); }
  for (let i = 0; i < n; i++) cut(fx, e.x, 1.6, e.z, r * 1.75, .85 + r * .03, -.50 * s, R.water, { bend: .35, life: .36, draw: .07, core: .8, off: (i - (n - 1) / 2) * gap * .62, wait: i * .012 });
  fx.stamp('ring', e.x, e.z, 1, 0, { box: [0, 0, r * 1.15, r * 1.15], P: [r * .97, .9 + r * .05, R.water, 0], Q: [.15, 2.8, 1.1], life: .42 }); fx.glow.put(T.star, 0, e.x, y + 2, e.z, 0, 0, 0, 2.4); fx.glow.put(T.burst, 0, e.x, y + 1.2, e.z, 0, 0, 0, .9 + r * .06); sparks(fx, T.spark, e.x, y + 1, e.z, 20, 8 + r, 4, 14, 1.3); ringDust(fx, e.x, e.z, r * .3, 16, 6 + r * .9, M.big, .6, 3); ringDust(fx, e.x, e.z, r * .4, 12, 6 + r * .6, M.sea, 1, 3); clods(fx, e.x, e.z, r * .4, 16, 5 + r * .5, 5, 13, 1.2);
};
SND.gangdong = [['tiger', 1]]; SND_AT.leap.gangdong = [['leap-up', 1]]; SND_AT.land.gangdong = [['leap-land', 1], ['cleave-big', .9, .02], ['wind-slash', .7, .05]];

// ═════════ 방패 장수: 방패 밀치기. 큰 방패가 한 줄로 서서 밀고 나아가고, 끝에서 빛으로 부서지며 쌓인 적을 내던진다
CAST.bangpae = (fx, c) => { const y = fx.h(c.x, c.z); fx.glow.put(paint('steel').star, 0, c.x + c.dx * 2, y + 2, c.z + c.dz * 2, 0, 0, 0, 1.4); fling(fx, G.puff, c.x, y + .5, c.z, -c.dx, -c.dz, 10, 12, .6, 3, 1, 1, 'soft'); };
ON.push.bangpae = (fx, e) => {
  const { L, w, v } = e, T = paint('steel'), T1 = span(e), n = Math.min(15, Math.round(w / 1.75)), gap = w / n, y = fx.h(e.x, e.z), p = fx.piece('f-shields').at(e.x, e.z, e.dx, e.dz), up = e.stage > 1; let far = 1.6, end = 0, m = 0; swath(fx, pen.now, R.steel, { v, cool: .24, life: 1.5, soil: 1, lines: .25, light: .35 });
  for (let i = 0; i < n; i++) { const [X, Z] = side(e, 1.6, (i - (n - 1) / 2) * gap); fx.soft.puff(1.5, G.puff, i * .004, X, y + .4, Z, .5, 5, .6, 2.6, .8); fx.glow.put(T.dash, 0, X, y + .4, Z, 0, rr(18, 30), 0, 1.1); }
  const boom = () => { for (let i = 0; i < n; i++) { const [X, Z] = side(e, far, (i - (n - 1) / 2) * gap), Y = fx.h(X, Z); fx.soft.puff(3, G.puff, 0, X, Y + .8, Z, .8, 9, 1, 5, 1.05); fling(fx, T.dash, X, Y + 1.6, Z, e.dx, e.dz, 3, 34, 2, 12, .8, 1.3); fling(fx, T.spark, X, Y + 1.8, Z, e.dx, e.dz, 3, 20, 3, 12, 1, 1.2); clods(fx, X, Z, .6, 2, 7, 5, 12, 1.1); if (i % 2) fx.glow.put(T.star, rnd() * .03, X, Y + 1.9, Z, 0, 0, 0, 1.3); } const [X, Z] = side(e, far, 0); fx.glow.put(T.burst, 0, X, fx.h(X, Z) + 1.6, Z, 0, 0, 0, 1.6); };
  fx.run([p], T1 + .9, (t, dt) => {
    const o = spot(fx, e.team, e.o, e.x, e.z); if (!end) { far = Math.max(far, Math.min(L, (o.on ? (o.x - e.x) * e.dx + (o.z - e.z) * e.dz : v * t) + 1.8)); if (t >= T1) { end = t; boom(); } } const k = end ? clamp01((t - end - .04) / .30) : 0, u = clamp01(t / .10); p.t(t, k).P(far + (end ? easeOut(clamp01((t - end) / .10)) * .9 : 0), n, gap, R.steel).Q(3.5, .25 + .75 * easeOut(u, 2.4) + .12 * Math.sin(Math.min(1, t / .16) * Math.PI), end ? .9 : .35, end ? 2 : 1); p.mesh.visible = k < 1;
    if (!end) for (m += dt * 150; m >= 1; m--) { const q = rs(w / 2), [X, Z] = side(e, far + .5, q), Y = fx.h(X, Z), s = Math.sign(q); fx.soft.put(rnd() < .6 ? M.low : G.puff, 0, X, Y + .3, Z, e.dx * rr(10, 20) - e.dz * s * 3, rr(1, 4), e.dz * rr(10, 20) + e.dx * s * 3, rr(.5, .85)); if (rnd() < .4) fx.soft.put(G.chunk, 0, X, Y + .3, Z, e.dx * rr(12, 20), rr(3, 9), e.dz * rr(12, 20), rr(.6, 1.1)); if (rnd() < .35) fx.glow.put(T.spark, 0, X, Y + .5, Z, e.dx * 18 + rs(4), rr(3, 9), e.dz * 18 + rs(4), rr(.9, 1.3)); if (rnd() < .3) { const [A, B] = side(e, far - rr(1, 4), q); fx.glow.put(T.dash, 0, A, Y + rr(.6, 3.2), B, e.dx * rr(20, 34), 0, e.dz * rr(20, 34), rr(.7, 1.2)); } }
  });
};
SND.bangpae = [['shield-up', 1], ['drum-mid', .6, .03]]; SND_AT.push.bangpae = [['cav-rush', .8], ['shield', .9, .10], ['slam', 1.1, .42]];

// ═════════ 가인: 꽃바람. 부채 한 번에 꽃잎이 앞줄을 이루어 점점 넓게 번져 나간다
CAST.kkotbaram = (fx, c) => { const T = paint('pink'), y = fx.h(c.x, c.z), a = lean(fx, c.dx, c.dz); cut(fx, c.x + c.dx * 1.4, 2.6, c.z + c.dz * 1.4, 7, 1.1, a + 1.2, R.pink, { life: .28, draw: .07, core: .2 }); fx.glow.put(T.star, 0, c.x + c.dx * 2, y + 2.6, c.z + c.dz * 2, 0, 0, 0, 1.1); };
ON.gust.kkotbaram = (fx, e) => {
  const { L, v } = e, H = e.a * RAD / 2, T = paint('pink'), T1 = L / v, B = Math.atan2(e.dz, e.dx), up = e.stage > 1, p = fx.piece('f-breeze').at(e.x, e.z, e.dx, e.dz), q = fx.piece('f-breeze').at(e.x, e.z, e.dx, e.dz); let n = 0, m = 0; swath(fx, pen.now, R.pink, { v, cool: .42, life: 1.9, soil: .55, lines: .42, light: .6 });
  fx.run([q, p], T1 + .55, (t, dt) => {
    const D = Math.min(L, v * t + 1.4), k = clamp01((t - T1 + .03) / .40); p.t(t, k).P(D, H, .85, R.pink).Q(3.0, 1, .9, 1); q.t(t + .7, k).P(D - 2.6 - D * .10, H * .96, 1.5, R.pink).Q(3.8, .62, 1.2, .8); if (t > T1 + .05) return;
    // 꽃잎은 앞줄에서 쏟아지고, 바람은 그 뒤에서 민다
    for (n += dt * (420 + D * 26) * (up ? 1.25 : 1); n >= 1; n--) { const a = B + rs(H), C = Math.cos(a), S = Math.sin(a), d = D - rnd() ** 2 * 4, X = e.x + C * d, Z = e.z + S * d, s = rr(.55, 1.05) * v, w = rs(7); fx.soft.put(rnd() < .6 ? M.petal : M.petal2, rnd() * .03, X, fx.h(X, Z) + rr(.3, 3.8), Z, C * s - S * w, rr(-1, 5), S * s + C * w, rr(1.05, 1.95)); }
    for (m += dt * (40 + D * 3); m >= 1; m--) { const a = B + rs(H), C = Math.cos(a), S = Math.sin(a), X = e.x + C * D, Z = e.z + S * D, Y = fx.h(X, Z); fx.glow.put(T.dash, 0, X, Y + rr(.6, 3.4), Z, C * v * 1.1, rs(2), S * v * 1.1, rr(.9, 1.5)); fx.soft.put(M.low, 0, X, Y + .4, Z, C * 14, rr(.8, 3), S * 14, rr(.45, .8)); }
  });
};
HITS.kkotbaram = (fx, e) => { const T = paint('pink'), n = Math.min(6, e.n); fx.glow.put(T.star, 0, e.x, e.y + 1.8, e.z, 0, 0, 0, .6 + n * .06); fx.soft.puff(3 + n, M.petal, 0, e.x, e.y + 1.4, e.z, .8, 8, 2, 8, 1); fx.soft.puff(2, G.puff, 0, e.x, e.y + .6, e.z, .8, 6, .6, 2.4, .8); fx.debris(e.x, e.y + 1.5, e.z, e.ux, e.uz, .5 + n * .12); };
SND.kkotbaram = [['skill-wind', 1], ['bells', .4, .05]]; SND_AT.gust.kkotbaram = [['wind-slash', .9], ['whirl', .7, .05]];

// ═════════ 도사: 부적 폭발. 부적들이 둘레를 돌며 그와 함께 움직이고, 스치는 적마다 작게 터진다
CAST.bujeok = (fx, c) => { const T = paint('sun'), y = fx.h(c.x, c.z); fx.glow.put(T.star, 0, c.x, y + 3, c.z, 0, 0, 0, 1.6); ringDust(fx, c.x, c.z, 1, 12, 10, G.puff, .85); };
ON.orbit.bujeok = (fx, e) => {
  const { r, n } = e, W = TAU * (e.turn || 1.1), D = span(e), T = paint('sun'), g = fx.piece('f-wheel').at(e.x, e.z, 1, 0, 0, 0, r * 1.02, r * 1.02), p = fx.piece('f-charm').at(e.x, e.z), q = fx.piece('f-tail').at(e.x, e.z); p.u.uMap.value = papers(); let m = 0;
  fx.run([g, q, p], D + .35, (t, dt) => {
    // 계산과 같은 각에 부적이 선다(n번째는 2π/n씩 앞). 처음 .2초에 몸에서 둘레로 퍼져 나간다
    const w = spot(fx, e.team, e.o, e.x, e.z), o = easeOut(clamp01(t / .20), 2), k = smooth(D - .05, D + .35, t), a = W * t, Q = r * (.30 + .54 * o); g.at(w.x, w.z, 1, 0, 0, 0, r * 1.02, r * 1.02).t(t, k).P(r * (.35 + .65 * o), a, n, R.sun).Q(.95, 1); p.at(w.x, w.z, 1, 0).t(t, k).P(Q, a, n, 1.42).Q(2.35, o, 0, 2); q.at(w.x, w.z, 1, 0).t(t, k).P(Q, a - .10, n, R.sun).Q(2.2, TAU / n * .72, .95, 1); if (k > .3) return;
    for (m += dt * 46; m >= 1; m--) { const i = (rnd() * n) | 0, A = a + i / n * TAU - .08, X = w.x + Math.cos(A) * Q, Z = w.z + Math.sin(A) * Q; fx.fire.put(rnd() < .6 ? T.mote : G.ember, 0, X + rs(.4), w.y + rr(1.2, 3.6), Z + rs(.4), rs(2), rr(.5, 3), rs(2), rr(.6, 1.1)); }
  });
};
HITS.bujeok = (fx, e) => { const T = paint('sun'), n = Math.min(5, e.n); if (!n) return; for (let i = 0; i < Math.min(3, n); i++) { const a = rnd() * TAU, q = e.r * Math.sqrt(rnd()) * .8, X = e.x + Math.cos(a) * q, Z = e.z + Math.sin(a) * q; fx.glow.put(T.burst, i * .02, X, fx.h(X, Z) + 1.8, Z, 0, 0, 0, .55); fx.fire.put(G.boom, i * .02, X, fx.h(X, Z) + 1.7, Z, 0, 0, 0, .42); embers(fx, X, fx.h(X, Z) + 1.6, Z, .4, 4, 7, 3, 8, G.cinder, .8); } };
SND.bujeok = [['banner', .8], ['spirit', .8, .04]]; SND_AT.orbit.bujeok = [['whirl', .7]];

// ═════════ 손상향: 제비 화살. 꼬리 갈라진 제비들이 양옆으로 휘어 나갔다가 앞에서 다시 만나 잎 모양을 그린다
CAST.jebi = (fx, c) => { const T = paint('pink'), y = fx.h(c.x, c.z), [X, Z] = side(c, 1.8, 0); fx.glow.put(T.star, 0, X, y + 2.9, Z, 0, 0, 0, 1.5); fling(fx, T.dash, X, y + 2.7, Z, c.dx, c.dz, 10, 26, -1, 6, 1.1, 1); ringDust(fx, c.x, c.z, 1, 7, 7, G.puff, .75); };
ON.curve.jebi = (fx, e) => {
  const { L, w, v, b } = e, T = paint('pink'), T1 = L / v, Y0 = 2.4; swath(fx, pen.now, R.pink, { v, cool: .24, life: 1.2, soil: .35, lines: .8, light: .7 });
  b.forEach((m, i) => {
    const p = fx.piece('c-swallow').at(e.x, e.z, e.dx, e.dz), q = fx.piece('f-swift').at(e.x, e.z, e.dx, e.dz), at = s => m * Math.sin(Math.PI * clamp01(s / L)), y = Y0 + (i % 2) * .5; let d0 = 1;
    fx.run([q, p], T1 + .62, t => {
      const D = Math.min(L, v * t + 1), k = clamp01((t - T1) / .55), o = at(D), sl = (at(Math.min(L, D + .5)) - at(D - .5)), l = Math.hypot(1, sl), [X, Z] = side(e, D, o), dx = (e.dx - e.dz * sl) / l, dz = (e.dz + e.dx * sl) / l; p.at(X, Z, dx, dz).t(t, clamp01(k * 4)).P(.6, 2.5, y, R.pink).Q(0, .15 + Math.sin(t * 46 + i * 1.7) * .6); p.mesh.visible = k < .25; q.t(t, k).P(D, Math.max(0, D - 30), w * .30, R.pink).Q(y - .1, m, L, 1);
      d0 = march(d0, D, 1.3, d => { const [x, z] = side(e, d, at(d) + rs(w * .4)), h = fx.h(x, z); fx.soft.put(rnd() < .7 ? M.petal : M.petal2, 0, x, h + rr(1, 3), z, dx * rr(6, 16) + rs(4), rr(-1, 3), dz * rr(6, 16) + rs(4), rr(.6, 1)); if (rnd() < .6) fx.glow.put(T.dash, 0, x, h + rr(1.4, 3), z, dx * rr(30, 50), 0, dz * rr(30, 50), rr(.6, 1.1)); if (rnd() < .5) fx.soft.put(M.low, 0, x, h + .4, z, dx * 5, rr(.8, 2), dz * 5, rr(.4, .7)); });
    });
  });
  fx.later(T1, () => { const [X, Z] = side(e, L, 0), y = fx.h(X, Z); fx.glow.put(T.star, 0, X, y + 2.4, Z, 0, 0, 0, 2.2); fx.glow.put(T.burst, 0, X, y + 2, Z, 0, 0, 0, 1); fx.soft.puff(16, M.petal, 0, X, y + 2, Z, 1, 11, 2, 8, 1.1); ringDust(fx, X, Z, 1, 8, 8); });
};
SND.jebi = [['bow-shot', 1], ['bells', .35, .04]]; SND_AT.curve.jebi = [['volley', .9], ['wind-slash', .7, .03], ['pierce-hit', .8, .44]];

// ═════════ 주유: 불화살. 불길에 싸인 큰 화살이 지나간 길이 그대로 불의 도랑이 된다
CAST.hwajeon = (fx, c) => {
  const { L, w, v } = c.k, T = paint('fire'), T1 = L / v, burn = c.art.burn || 3, g = Math.sqrt(w / 6.4) * 1.12, Y0 = 2.6, p = fx.piece('f-arrow').at(c.x, c.z, c.dx, c.dz), q = fx.piece('comet').at(c.x, c.z, c.dx, c.dz), s = fx.piece('scorch').at(c.x, c.z, c.dx, c.dz, L / 2, 0, L / 2 + 1, w * .56), y0 = fx.h(c.x, c.z); let d0 = .5, n = 0, m = 0; q.u.uBox.value.set(.8, 0, 0, 0);
  { const [X, Z] = side(c, 2, 0); fx.glow.put(T.star, 0, X, y0 + Y0, Z, 0, 0, 0, 1.8); fx.fire.put(G.boom, 0, X, y0 + Y0, Z, 0, 0, 0, .55); fling(fx, G.puff, c.x, y0 + .5, c.z, -c.dx, -c.dz, 6, 10, .5, 2.4, 1, .85, 'soft'); }
  fx.run([s, q, p], T1 + burn + .9, (t, dt) => {
    const D = Math.min(L, v * t + 2.5), k = clamp01((t - T1) / .18), left = T1 + burn - t; p.t(t, k).P(D, 9.4 * g, g, R.fire).Q(Y0, 0, 1.2); q.t(t, k).P(D + .4, 13, 1.35 * g, R.fire).Q(0, Y0 - .1, 0, .12); p.mesh.visible = q.mesh.visible = k < 1; s.t(t, smooth(T1 + burn, T1 + burn + .9, t)).P(D, w * .47, 13, R.fire).Q(clamp01((t - T1) / burn * .55));
    // 화살이 지나는 순간 길 가득 불이 치솟고, 그 뒤로는 낮게 타오른다
    d0 = march(d0, D, .55, d => { for (let j = 0; j < 2; j++) { const o = (j ? 1 : -1) * rnd() * w * .47, [X, Z] = side(c, d + rs(.3), o), Y = fx.h(X, Z); fx.fire.put(M.flame, rnd() * .06, X, Y - .1, Z, c.dx * 3, 0, c.dz * 3, rr(.8, 1.4)); if (rnd() < .5) fx.fire.put(G.ember, 0, X, Y + rr(.8, 3), Z, c.dx * rr(6, 18) + rs(3), rr(0, 7), c.dz * rr(6, 18) + rs(3), rr(.7, 1.3)); } if (rnd() < .22) { const [X, Z] = side(c, d, rs(w * .3)); fx.soft.put(G.smoke, .15, X, fx.h(X, Z) + 2.2, Z, c.dx * 2, rr(1.2, 2.4), c.dz * 2, rr(.5, .8)); } });
    if (t > .1 && left > 0) { const u = Math.min(1, left / .7) * D * w; for (n += dt * u * .20; n >= 1; n--) { const [X, Z] = side(c, rnd() * D, rs(w * .47)); fx.fire.put(M.tongue, 0, X, fx.h(X, Z) - .15, Z, 0, 0, 0, rr(.6, 1.15)); } for (m += dt * u * .035; m >= 1; m--) { const [X, Z] = side(c, rnd() * D, rs(w * .4)); fx.fire.put(G.ember, 0, X, fx.h(X, Z) + .6, Z, rs(1.5), rr(2, 5), rs(1.5), rr(.6, 1.1)); if (rnd() < .25) fx.soft.put(G.smoke, 0, X, fx.h(X, Z) + 1.8, Z, rs(1), rr(1.4, 2.6), 0, rr(.45, .75)); } }
  });
  fx.later(T1, () => { const [X, Z] = side(c, L - 1, 0); blast(fx, X, Z, w * .42); });
};
SND.hwajeon = [['arrow-great', 1], ['fire-wave', .8, .04], ['fire-burst', .6, .30]];
