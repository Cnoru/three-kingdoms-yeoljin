// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 무장기의 그림 나: 조조, 하후돈, 장료, 허저, 손권의 E와 R, 그리고 들어 메치기, 말발굽 돌격, 추격참. 이들의 Q는 kits-g.js가 그리고(여기에는 맞은 자리만 있다), 요래래와 장강은 kits-h.js다.
//   CAST[id](fx, c)    준비 동작이 끝난 때. c는 skills.js와 같다
//   RUSH HUNT STRIKE TURN SELF[id](fx, e)    같은 이름의 사건을 그대로(brief의 kits.md). x만 구역의 x를 더한 세계 좌표다
//   HITS[id](fx, E)    병사가 맞은 자리. 없으면 skills.js의 HIT[el]을 쓴다
//   SND[id] = [[소리, 크기, 늦춤 초], …]  무장기가 터질 때,  SND_AT.strike / last / turn / land 는 그 사건 때
//   define(P)          이 파일의 큰 조각을 등록한다. FX.create에서 defineForms 바로 다음에 부른다(그래야 미리 데워진다)
// 장수마다 빛깔과 모양이 하나씩 있다: 조조 짙은 남빛 물결과 깃발, 하후돈 이 빠진 쇳날과 핏빛, 장료 꺾이는 선과 달, 허저 발톱 자국과 바위, 손권 물결 같은 칼빛
import * as THREE from 'three';
import { F, R, TAU, rnd, rr, rs, easeOut, clamp01, smooth, pen } from './core.js';
import { CELL, ORBIT, SEEK, like } from './bits.js';
import { G } from './matter.js';
import { BIG, PIECE } from './solids.js';
import { Riders } from './riders.js';
import { swath } from './kits-f.js';
import { kit } from './moves.js';
import { fly as soar, wane } from './flight.js';

const RING = 8 / 30, RAD = Math.PI / 180, HALF = Math.PI / 2;
const tone = (g, row, o) => like(g, { row, lit: 0, ...o }), orb = (g, o) => like(g, { mode: ORBIT, life: .42, spin: 11, stretch: .06, ...o });

// ───────── 이 파일의 큰 조각
const maps = {};                                            // 깃발에 쓰는 글자
export function define(P) {
  // 적장을 가르는 큰 칼빛. 화면을 보고 선다. uP=(길이, 폭, 기운 각, 색띠) uQ=(가운데 높이, 휜 정도, 그어지는 시간(음수면 거꾸로), 0 초승달 1 꺾인 날 2 발톱 세 줄) uBox=(그은 뒤 밀려 나가는 거리, 화면에서 옆으로, 위로 비켜 놓는 거리, 모래빛 0~1)
  P.surf('kbCut', /* glsl */`float kd(float j){ return h11(j*7.3+uSeed*51.)*2.-1.; }
    vec2 mid(float u){ float l=uP.x*.5; vec2 c=vec2(u*l,uQ.y*l*(1.-u*u)); if(uQ.w>.5&&uQ.w<1.5){ float q=(u*.5+.5)*6.,j=floor(q); c.y+=mix(kd(j),kd(j+1.),q-j)*l*.22*smoothstep(1.,.75,abs(u)); } return c; }
    vec3 surf(vec2 uv,float i){ bool cl=uQ.w>1.5; float e=cl?i-1.:0.,ec=cl?0.:i; K=cl?step(i,2.5):step(i,1.5); float u=uv.x*2.-1.,s=uQ.z<0.?1.-uv.x:uv.x; vec2 a=mid(u),t=normalize(mid(min(u+.03,1.))-mid(max(u-.03,-1.))),n=vec2(-t.y,t.x);
      float w=uP.y*pow(max(1.-u*u,0.),.62)*(.40+.60*smoothstep(0.,.65,s))*(1.-.22*abs(e))*(1.+.30*ec); a+=n*((uv.y-.70)*w+e*uP.y*1.18*(1.-.3*u*u)-ec*uP.y*.22)+vec2(e*uP.x*.05,uBox.x*uOut); a=rot(a,uP.z)+uBox.yz; UV=uv; return W(0.,uQ.x,0.)+uCamR*a.x+uCamU*a.y; }`,
  /* glsl */`void main(){ float s=uQ.z<0.?1.-vUv.x:vUv.x,v=vUv.y,ln=uP.x*.14,sd=uSeed+vI*.37,T=max(abs(uQ.z),.01),late=uQ.w>1.5?abs(vI-1.)*.35:vI*.45,pr=(uAge/T-late)*1.2; float m=texture(uNoise,vec2(v*.30+sd,s*ln*.55)).a*.62+texture(uNoise,vec2(v*.85+sd,s*ln*1.4)).g*.38,on=smoothstep(pr,pr-.12,s)*fray(m,sat(uOut*1.6-.6*s));
    if(uQ.w<1.5&&vI>.5){ put(ramp(uP.w,steps(mix(.06,.36,uBox.w)+.24*v+(m-.5)*.25,4.,.5)),smoothstep(0.,.30,v)*on*uAlpha*.6,0.,vFog); return; } vec4 c=blade(uP.w,s*ln,v,uAge*.25,sd,1.);
    if(uBox.w>.01){ float b=texture(uNoise,vec2(v*.24+sd,s*ln*.30+sd)).a*.6+texture(uNoise,vec2(v*.7+sd,s*ln*.9)).g*.4; vec3 d=ramp(uP.w,steps(.44+.40*v+(b-.5)*.70,5.,.5)); d=mix(d,ramp(uP.w,.10),smoothstep(.045,.015,abs(v-.855))*.85); c.rgb=mix(c.rgb,d,uBox.w*step(v,.88)); } put(c.rgb,c.a*on*uAlpha,.10+.22*smoothstep(.86,.95,v),vFog); }`, { order: 45, seg: [36, 3], inst: 3, n: 16, pull: 2.6 });
  // 땅과 나란히 휩쓰는 날. uP=(반지름, 머리 각, 꼬리 길이(음수면 거꾸로 돈다), 날 수) uQ=(두께 비율, 높이, 세운 정도, 색띠) uBox=(0 혜성 1 초승달 2 앞이 두꺼운 초승달, 안쪽 줄임, 그림자 늦음)
  //   uCol=(이 빠진 정도, 물거품 0~1, -) uCol2=(기운 높이 m, 기운 쪽 각, 초승달을 뒤로 겹치는 간격 m)
  P.surf('kbArc', /* glsl */`uniform vec3 uCol2; vec3 surf(vec2 uv,float i){ float N=uP.w,j=mod(i,N),ec=step(N-.5,i),cr=uBox.x; K=step(i,N*2.-.5); float s=uv.x,a=uP.y+(cr>.5?0.:j*TAU/N)-uP.z*(1.-s)*(1.-.35*ec)-ec*uBox.z*sign(uP.z),sh=cr>1.5?pow(max(sin(PI*pow(s,1.5)),0.),.75):cr>.5?pow(max(sin(PI*s),0.),.62):smoothstep(0.,.80,s)*(1.-.80*smoothstep(.90,1.,s));
      float R=uP.x*(1.-uBox.y*j)*(1.+.05*ec),th=uQ.x*sh*(1.+.25*ec),r=R*(1.-th*(1.-uv.y)),fa=dot(vec2(cos(a)*uPlace.z-sin(a)*uPlace.w,cos(a)*uPlace.w+sin(a)*uPlace.z),normalize(uCamU.xz)),y=uQ.y+(cr>.5?0.:j*.35)-ec*.25+mix(1.-uv.y,uv.y,smoothstep(-.45,.30,fa))*th*R*uQ.z+uCol2.x*sin(a-uCol2.y)*r/uP.x; UV=uv; return W(cos(a)*r-(cr>.5?j*uCol2.z:0.),max(y,.12),sin(a)*r); }`,
  /* glsl */`void main(){ float N=uP.w,j=mod(vI,N),ec=step(N-.5,vI),s=vUv.x,v=vUv.y,ln=uP.x*abs(uP.z)*.10,sd=uSeed+vI*.37; if(uCol.x>.01){ float q=s*ln*1.25+sd*9.,hh=h11(floor(q)*3.7+uSeed*31.); v/=1.-uCol.x*step(.30,hh)*max(0.,1.-abs(fract(q)-.5)/(.07+.11*hh))*(.13+.17*hh); if(v>1.) discard; } if(uCol.y>.01){ float q=s*ln*3.1+.35*sin(s*ln*2.3+uSeed*9.)+uSeed*3.,f=fract(q),hh=h11(floor(q)*2.7+uSeed*13.); v/=1.-uCol.y*(.10+.13*hh)*(1.-(f<.70?pow(f/.70,1.5):pow((1.-f)/.30,.7))); if(v>1.) discard; }
    float m=texture(uNoise,vec2(v*.30+sd,s*ln*.55-uAge*.8)).a*.62+texture(uNoise,vec2(v*.85+sd,s*ln*1.4-uAge*1.6)).g*.38,tail=uBox.x>.5?smoothstep(.0,.10,s)*smoothstep(1.,.92,s)*fray(m,uOut*1.1)*(1.-.30*j):fray(m,sat((1.-s)*(1.12-.42*max(uCol.x,uCol.y))-.14+uOut*1.15));
    if(ec>.5){ put(ramp(uQ.w,steps(.04+.20*v+(m-.5)*.20,4.,.5)),smoothstep(0.,.30,v)*tail*uAlpha*.62*(1.-uCol.y)*(1.-step(.01,uCol.x)*smoothstep(.56,.80,v)),0.,vFog); return; } vec4 c=blade(uQ.w,s*ln,v,uAge,sd,1.);
    if(uCol.x>.01){ float g=texture(uNoise,vec2(s*ln*.12+sd,v*.50+sd*3.)).g,g2=texture(uNoise,vec2(s*ln*.20-uAge*1.1+sd,v*1.5)).r,be=step(.60,v); c.rgb=ramp(uQ.w,steps(mix(.13+.40*v,.50+.70*(v-.60),be)+(g-.5)*mix(.42,.24,be),6.,.45)); c.rgb=mix(c.rgb,ramp(uQ.w,.78),smoothstep(.62,.72,g2)*(1.-be)*.55); c.rgb=mix(c.rgb,ramp(6.,.46),smoothstep(.36,.14,v+(g-.5)*.4)*.85*step(12.5,uQ.w)); c.rgb=mix(c.rgb,ramp(uQ.w,.03),max(smoothstep(.030,.010,abs(v-.60))*.7,smoothstep(.07,.03,v))); c.rgb=mix(c.rgb,vec3(1.12),smoothstep(.885,.905,v)); c.rgb=mix(c.rgb,ramp(uQ.w,.04),smoothstep(.972,.985,v)); c.a=smoothstep(0.,.02,v); } if(uCol.y>.01){ float la=brush(5.,s*ln*.75-uAge*.4,sat((v-.30)*1.3)),wv=v+(m-.5)*.16,bb=texture(uNoise,vec2(s*ln*1.15-uAge*.6+sd,v*2.6)).g,fo=max(smoothstep(.83,.87,wv),smoothstep(.40,.66,la)*smoothstep(.42,.74,v)*.9); c.rgb=ramp(9.,steps(.16+.34*v+(m-.5)*.40,5.,.45)); c.rgb=mix(c.rgb,ramp(9.,.66),smoothstep(.58,.74,m)*.5*step(v,.7)); c.rgb*=vec3(.80,1.10,.92); c.rgb=mix(c.rgb,ramp(9.,.06),smoothstep(.05,.015,abs(wv-.805))*.75); c.rgb=mix(c.rgb,ramp(9.,.97-.40*smoothstep(.50,.60,bb)*smoothstep(.98,.90,v)),sat(fo)); c.rgb=mix(c.rgb,ramp(9.,.22)*vec3(.80,1.10,.92),smoothstep(.945,.975,v)*.9); c.a=max(c.a,smoothstep(.0,.16,v)*smoothstep(1.,.985,v)); }
    put(c.rgb,c.a*tail*uAlpha,.10+.20*smoothstep(.86,.95,v)*(1.-uCol.y),vFog); }`, { order: 41, seg: [48, 3], inst: 6, n: 7, pull: 1.6 });
  // 온 둘레로 퍼지는 낮은 물결. uP=(끝 반지름, 높이, 한 겹의 수명, 색띠) uQ=(겹 사이 늦음, 톱니 수, 두께, 처음 반지름) uBox=(겹 수, 톱니 깊이, 옅기 0~1: 흰 마루가 가늘어지고 속이 비친다) uCol=(바탕 밝기, 짝수 겹의 색띠 0이면 같다, 밝기의 폭)
  P.surf('kbShock', /* glsl */`vec3 surf(vec2 uv,float i){ float t=uAge-i*uQ.x,k=t/uP.z; K=step(0.,t)*step(k,1.)*step(i,uBox.x-.5); float g=1.-pow(1.-sat(k),2.2),a=uv.x*TAU,z=sin(a*9.+i*2.1+uSeed*20.)*.30+sin(a*23.+i*4.)*.12+(uQ.y>.5?(abs(fract(uv.x*uQ.y+i*.37)*2.-1.)-.5)*uBox.y:0.),r=mix(uQ.w,uP.x*(1.-.05*i),g)+z*(.3+.9*g)*uv.y*uv.y,th=uQ.z*(.35+.9*g),h=uP.y*pow(sin(PI*pow(sat(k),.55)),.8)*(1.-.12*i);
      UV=uv; float q=r-(1.-uv.y)*th; return W(cos(a)*q,.10+h*(.25*uv.y+.75*uv.y*uv.y),sin(a)*q); }`,
  /* glsl */`void main(){ float t=uAge-vI*uQ.x,k=sat(t/uP.z),v=vUv.y,u=vUv.x+vI*.137,st=texture(uNoise,vec2(u*7.,v*.10+uSeed+vI*.3)).a*.55+texture(uNoise,vec2(u*19.,v*.16+uSeed)).g*.45,m=texture(uNoise,vec2(u*5.,v*.22+vI*.2)).r;
    float rw=uCol.y>.5&&mod(vI,2.)>.5?uCol.y:uP.w,body=smoothstep(.66-.50*v,.88-.44*v,st+.10)*smoothstep(.0,.34,v),wv=v+(m-.5)*.12,lip=smoothstep(.875+.050*uBox.z,.925+.030*uBox.z,wv)*smoothstep(1.,.985,v)*(1.-.45*uBox.z),ik=smoothstep(.12,.02,abs(wv-.81-.06*uBox.z))*(1.-.4*uBox.z); body*=1.-.38*uBox.z; lay(ramp(rw,.06),body*.55); lay(ramp(rw,steps(uCol.x+uCol.z*v+.20*(st-.5),5.,.5)),body*.88); lay(ramp(rw,.04),ik*.7); lay(ramp(rw,.94),lip); L+=ramp(rw,.55)*lip*.3; show(fray(st*.55+m*.45,sat(k*1.35-.35))*uAlpha,vFog); }`, { order: 40, seg: [84, 3], inst: 4, n: 3, pull: 1.2 });
  // 둘러 솟는 깃발들. uP=(둘레 반지름, 깃대 높이, 개수, 천의 색띠) uQ=(솟는 시간, 천의 폭, 천의 높이, 처음 각)
  P.surf('kbFlags', /* glsl */`vec3 surf(vec2 uv,float i){ float N=uP.z,h=h11(i*5.3+uSeed*9.),a=(i+.5)/N*TAU+uQ.w,t=uAge-h*.16,q=sat(t/uQ.x)-1.,e=1.+2.4*q*q*q+1.4*q*q,H=uP.y*(.88+.24*h),r=uP.x*(.90+.20*h); K=step(0.,t)*step(i,N-.5); vec3 rt=normalize(vec3(uCamR.x,0.,uCamR.z)),b=W(cos(a)*r,0.,sin(a)*r); float x=uv.x*(uQ.y+.16),cx=max(x-.16,0.)/uQ.y,wv=(sin(cx*5.-uAge*8.+i*2.)*.5+sin(cx*9.-uAge*11.+i)*.2)*cx;
      UV=uv; return b+rt*(x-.08-cx*cx*.12)+vec3(0.,(uv.y*H-(1.-e)*H*1.08-uOut*H*1.15)*1.06+wv*.26*step(.001,cx)-cx*cx*.22,0.); }`,
  /* glsl */`uniform sampler2D uGround; uniform vec4 uGArea; void main(){ float y=vW.y-textureLod(uGround,(vW.xz-uGArea.xy)*uGArea.zw,0.).r; if(y<0.) discard; float H=uP.y,x=vUv.x*(uQ.y+.16),Y=vUv.y*H; vec3 c;
    if(x<.16){ float s=abs(x-.08)/.08,tp=(H-Y)/.62; if(tp<1.){ if(s>tp*1.1+.12) discard; c=ramp(13.,x<.08?.95:.62); } else { if(s>.72) discard; c=ramp(11.,.52-.36*s); } if(s>.52) c=INK*1.5; }
    else { float X=(x-.16)/uQ.y,V=(Y-(H-.75-uQ.z))/uQ.z,sc=.96-.06*abs(sin(V*PI*4.)); if(V<0.||V>1.||X>sc) discard; float w=cos(X*5.-uAge*8.+vI*2.)*X,sh=.5+.5*w,n=fbm(vec2(X,V)*vec2(.7,.5)+vI*.13),ed=min(min(V,1.-V)*uQ.z,(sc-X)*uQ.y); c=ramp(uP.w,steps(.17+.17*sh+(n-.5)*.16,5.,.5)); c=mix(c,ramp(13.,.60+.30*sh),smoothstep(.30,.26,ed)*smoothstep(.10,.14,ed)); c=mix(c,INK*1.4,smoothstep(.09,.05,ed)); vec2 g=vec2((X-.46)*uQ.y,(V-.5)*uQ.z)/(uQ.z*.74)+.5; float gl=(min(g.x,g.y)<0.||max(g.x,g.y)>1.)?0.:texture(uMap,g).r; c=mix(c,ramp(12.,.80+.18*sh),smoothstep(.35,.6,gl)); }
    put(c*mix(vec3(1.),day(),.55),uAlpha*smoothstep(0.,.25,y),0.,vFog); }`, { order: 37, seg: [14, 3], inst: 12, n: 3, pull: .5, uniforms: () => ({ uMap: { value: null } }) });
  // 몸을 두른 기운: 장수 바로 뒤에 선다. uP=(절반 폭, 높이, 세기, 색띠) uQ=(타오르는 빠르기, 바탕 밝기)
  P.surf('kbAura', /* glsl */`vec3 surf(vec2 uv,float i){ UV=uv; vec3 r=normalize(vec3(uCamR.x,0.,uCamR.z)); return W(0.,0.,0.)+r*(uv.x*2.-1.)*uP.x+vec3(0.,uv.y*uP.y*1.1-.2,0.); }`,
  /* glsl */`void main(){ vec2 q=vec2(vUv.x*2.-1.,vUv.y); float t=uAge*uQ.x,n=texture(uNoise,vec2(q.x*.20+uSeed,q.y*.26-t*.42)).r,n3=texture(uNoise,vec2(q.x*.7+uSeed,q.y*.45-t*.75)).g,y=q.y,x=q.x*(1.+.34*smoothstep(.30,0.,y))+(n-.5)*.80*y+.08*y*sin(y*6.-t*5.+uSeed*9.),tp=0.;
    for(int k=0;k<2;k++){ float K1=float(k),ph=x*(k==0?1.55:2.6)+uSeed*(7.+K1*5.)+K1*.37,id=floor(ph),c=1.-abs(fract(ph)*2.-1.),fl=.5+.5*sin(t*(6.+3.*h11(id+3.))+id*2.4); tp=max(tp,(1.-.18*K1)*(.44+.56*pow(c,1.15)*(.62+.38*fl)*(.70+.30*h11(id*3.1+uSeed*11.))*uP.z)); }
    float e=y/max(pow(max(1.-x*x*1.03,0.),.50)*tp,.02),a=smoothstep(1.02,.66,e)*(1.-.45*y)*smoothstep(0.,.10,y-.11*q.x*q.x+(n3-.5)*.07)*fray(n*.6+n3*.4,uOut); vec3 c=ramp(uP.w,steps(uQ.y+.46*(1.-e)+(n3-.5)*.20,6.,.45)); c=mix(c,ramp(uP.w,.30),smoothstep(.70,.95,e)*.5); float ax=abs(x),wd=mix(.02,.40,smoothstep(.16,.80,ax)),sp=abs(fract(y*4.2+ax*1.7+(n3-.5)*.45-t*.16)-.5)*2.; c=mix(c,ramp(uP.w,.02),smoothstep(wd,wd-.10,sp)*step(.04,wd)*uBox.x*.55); put(c,a*uAlpha*.66,.34+.3*sat(1.-e*1.4),vFog); }`, { order: 36, seg: [10, 6], n: 5, pull: -.7 });
  // 밀려오는 높은 물마루. 앞머리가 발톱처럼 갈라져 넘어간다. uP=(선두, 절반 폭, 높이, 솟은 정도) uQ=(줄 사이 거리, 줄 수)
  P.surf('kbTide', /* glsl */`vec3 surf(vec2 uv,float i){ float u=uv.x*2.-1.,v=uv.y,bw=pow(max(1.-u*u,0.),.42),n=texture(uNoise,vec2(u*.16+i*.37+uSeed,uAge*.22+i*.4)).r,up=i<.5?.62:i<1.5?1.:.80,h=uP.z*uP.w*up*(.14+.86*bw)*(.60+.74*n)*(1.-uOut*.88),x=uP.x-u*u*uP.y*.40-i*uQ.x+.7*sin(u*4.+i*2.3+uAge*2.6);
      float fg=pow(abs(sin(u*uP.y*1.15+i*1.7+n*3.)),.55),w=1.-v; vec2 a=vec2(-.70,-.04),b=vec2(-.52,.80),c=vec2(-.02,1.26),d=vec2(.50+.22*fg,.80-.26*fg+.08*sin(u*7.+uAge*6.+i)),q=a*w*w*w+3.*b*w*w*v+3.*c*w*v*v+d*v*v*v; K=step(.3,x)*step(i,uQ.y-.5); UV=uv; return W(x+q.x*h,q.y*h,u*uP.y*(1.+.05*sin(v*3.))); }`,
  /* glsl */`void main(){ float u=vUv.x,v=vUv.y,t=uAge,U=(u*2.-1.)*uP.y,a=texture(uNoise,vec2(U*.085+vI*.4,v*.30-t*.72)).a,b=texture(uNoise,vec2(U*.040+vI*.2,v*.46-t*.5)).r,n=a*.6+b*.4,sd=smoothstep(0.,.08,u+(n-.5)*.10)*smoothstep(1.,.92,u+(n-.5)*.10);
    float x=steps(.10+.40*v+(n-.5)*.62,6.,.42); vec3 c=ramp(9.,x); c=mix(c,ramp(9.,.04),smoothstep(.40,.24,n)*.75*(1.-v)); float ln=smoothstep(.52,.70,texture(uNoise,vec2(U*.16+vI,v*.10-t*.25)).a)*smoothstep(.10,.4,v)*smoothstep(.85,.6,v); c=mix(c,ramp(9.,.72),ln*.55); c*=vec3(.78,1.10,.90);
    float fg=abs(sin(U*1.15*1.6+vI*2.1+b*4.)),lace=brush(5.,U*.10+vI*.3-t*.06,sat((v-.38)*1.8)),lip=smoothstep(.74,.86,v+(n-.5)*.26+.06*fg),fo=max(lip,smoothstep(.25,.58,lace)*smoothstep(.36,.72,v)); c=mix(c,ramp(9.,.96),fo); c=mix(c,ramp(9.,.30),smoothstep(.05,.0,abs(v-.74-(n-.5)*.2))*.6);
    float cut=smoothstep(.93-.20*pow(fg,3.),.99-.12*pow(fg,3.),v+(a-.5)*.12),al=sd*(1.-cut)*smoothstep(0.,.10,v+(b-.5)*.10)*fray(n,sat(uOut*1.15))*(.96-.08*vI); put(c*mix(vec3(1.),day(),.45),al*uAlpha,0.,vFog); }`, { order: 33, seg: [40, 10], inst: 4, n: 2, pull: 1.2 });
  // 땅을 할퀸 네 줄. uP=(절반 길이, 줄 사이, 색띠, 빛) uQ=(그어지는 시간)
  P.decal('kbClaws', /* glsl */`void main(){ float x=vP.x/uP.x,k=1.-smoothstep(.15,1.,uOut),n=fbm(vXZ*.14),g2=texture(uNoise,vXZ*vec2(.12,.5)).a; if(abs(x)>1.) discard; float hot=uP.w*exp(-uAge*2.2);
    for(int j=0;j<4;j++){ float f=float(j)-1.5,yc=f*uP.y*(1.-.22*x*x)+uP.x*.16*(x*x-.4),w=uP.y*.30*pow(max(1.-x*x,0.),.55)*(1.-.14*abs(f)),y=(vP.y-yc)/max(w,.02)+(n-.5)*.7,on=step(x,sat(uAge/max(uQ.x,.01)-.12*float(j))*2.2-1.1)*k; if(abs(y)>2.6) continue; lay(ramp(11.,.16),smoothstep(2.4,1.1,abs(y)+(g2-.5))*.62*on); lay(ramp(11.,.70),smoothstep(.42,.12,abs(y-1.08))*.75*on); lay(soil(.17),smoothstep(1.,.62,abs(y))*on*.95); lay(ramp(uP.z,.86),smoothstep(.50,.14,abs(y))*sat(hot)*on); L+=ramp(uP.z,.45)*exp(-y*y*1.4)*hot*on*.5; } show(uAlpha,vFog); }`, { order: 12, seg: [18, 18], n: 4 });
  // 안으로 끌려가는 땅: 둘레에서 가운데로 그어지는 거친 자국. uP=(반지름, 안쪽 반지름, 색띠, 걸리는 시간)
  P.decal('kbDrag', /* glsl */`void main(){ float R=uP.x,r=length(vP),a=atan(vP.y,vP.x)/TAU+.5; if(r>R) discard; float u=r/R,in0=uP.y/R,n=fbm(vXZ*.12),k=1.-smoothstep(.1,1.,uOut); for(int q=0;q<2;q++){ float N=q==0?26.:17.,c=floor(a*N+float(q)*.37),f=fract(a*N+float(q)*.37),h=h11(c*1.7+float(q)*9.+uSeed*50.),p=sat((uAge-h*.14)/uP.w),hd=mix(1.,in0+(.30*h)*(1.-in0),1.-pow(1.-p,1.8)),on=smoothstep(hd-.015,hd+.03,u)*smoothstep(1.02,.86,u+(n-.5)*.2)*step(.12,h),y=(f-.5)*2.,w=(.34+.40*h)*(.5+.5*u);
      float br=brush(1.,u*1.5+h,.5+y*.5/w); lay(ramp(11.,.24),br*on*.72*k); lay(ramp(11.,.08),smoothstep(.26,.08,abs(y)/w+(n-.5)*.4)*on*k*.70); lay(ramp(uP.z,.72),brush(4.,u*1.1+uAge*1.4+h,.5+y*.5/w)*on*.75*k*smoothstep(hd+.45,hd,u)); lay(ramp(uP.z,.90),smoothstep(.05,.0,abs(u-hd))*smoothstep(1.,.3,abs(y)/w)*step(p,.98)*k); } show(uAlpha,vFog); }`, { order: 12, seg: [24, 24], n: 2 });
  // 커다란 발굽 자국. uP=(반지름, 빛)
  P.decal('kbHoof', /* glsl */`void main(){ vec2 p=vP/uP.x; float n=fbm(vXZ*.30),g2=texture(uNoise,vXZ*.21).r,k=1.-smoothstep(.2,1.,uOut),r=length(p*vec2(.90,1.)),a=abs(atan(p.y,p.x)),w=.20*(1.-.40*smoothstep(1.5,2.5,a)),d=abs(r-.60)/w+(n-.5)*.55,op=smoothstep(2.62,2.40,a),pop=smoothstep(0.,.06,uAge); if(r>1.4) discard;
    lay(ramp(11.,.24),smoothstep(1.35,.55,r+(g2-.5)*.5)*.38*k*pop); lay(ramp(11.,.74),smoothstep(.30,.10,abs(d-1.20))*op*.85*k*pop*smoothstep(.2,.5,g2+.2)); lay(soil(.30+.08*g2),smoothstep(1.06,.86,d)*op*.80*k*pop); lay(ramp(11.,.34),smoothstep(.42,.20,abs(d-.15))*op*.55*k*pop*step(.5,g2)); for(int j=0;j<6;j++){ float b=.9*float(j)/5.*2.62-1.18; vec2 q=vec2(cos(b)*1.05,sin(b))*.60; lay(ramp(11.,.60),smoothstep(.045,.02,length(p-q))*.8*k*pop); }
    float ck=smoothstep(.055,.0,abs(fract(atan(p.y,p.x)*1.75+n*.9)-.5)*r*.5)*smoothstep(.80,.92,r)*smoothstep(1.38,1.0,r+(n-.5)*.5); lay(soil(.27),ck*.75*k*pop); L+=ramp(15.,.5)*smoothstep(1.,.5,d)*op*uP.y*exp(-uAge*7.); show(uAlpha,vFog); }`, { order: 11, seg: [8, 8], n: 9 });
  // 매실 숲의 아지랑이: 군사들 뒤쪽 먼 곳에 매화나무가 피어올랐다가 흩어진다. uP=(좌우로 늘어선 절반 폭, 나무 키, 그루 수, 짙기) uQ=(솟는 시간)
  P.surf('kbGrove', /* glsl */`vec4 onGround(vec3 p){ vec4 c=projectionMatrix*viewMatrix*vec4(p,1.); vec3 o=cameraPosition,d=p-o; float y=gy(uPlace.xy)+.35,k=(y-o.y)/min(d.y,-.001); vec4 q=projectionMatrix*viewMatrix*vec4(o+d*max(k,1.),1.); c.z=q.z/q.w*c.w; return c; } vec3 surf(vec2 uv,float i){ float N=uP.z,h=h11(i*3.1+uSeed*17.),h2=h11(i*7.7+2.),t=uAge-h*.22,q=sat(t/uQ.x),e=1.-pow(1.-q,3.),H=uP.y*(.80+.40*h),x=((i+.5)/N*2.-1.)*uP.x+(h2-.5)*3.4,z=-h2*4.2; K=step(0.,t)*step(i,N-.5); UV=vec2(h>.5?uv.x:1.-uv.x,uv.y); vec3 r=normalize(vec3(uCamR.x,0.,uCamR.z)); float sw=sin(uAge*1.7+i*2.)*.12*uv.y*uv.y*H*.3+sin(uAge*5.+uv.y*9.+i)*.05; return W(x,0.,z)+r*((uv.x-.5)*H*1.04+sw)+vec3(0.,uv.y*H*(.55+.45*e)*1.08-.1,0.); }`,
  /* glsl */`void main(){ vec4 t=texture(uMap,vUv); float n=texture(uNoise,vUv*vec2(.9,.7)+vI*.21+uSeed).r,m=texture(uNoise,vUv*2.3+vI*.4).g,a=smoothstep(.30,.55,t.a)*fray(n*.6+m*.4,sat(max(uOut,1.-sat((uAge-.02)/uQ.x*1.6)))); if(a<.03) discard; vec3 c=t.rgb/max(t.a,.02); c*=.88+.24*m; c=mix(c,ramp(1.,.42),.12); put(c*mix(vec3(1.),day(),.5),a*uP.w*uAlpha,0.,vFog*.6); }`, { order: 9, seg: [6, 5], inst: 10, n: 2, pull: .2, uniforms: () => ({ uMap: { value: null } }) });
  for (const p of P.list) if (p.name === 'kbGrove') p.mesh.material.vertexShader = p.mesh.material.vertexShader.replace(/proj\(p,[^)]*\)/, 'onGround(p)');
  for (const [k, ch] of [['order', '令']]) maps[k] ||= glyph(ch); maps.plum ||= plumTree();
  dark = new Riders(P.scene, 40); const m = dark.pool.mesh.material; m.fragmentShader = m.fragmentShader.replace('vec3(.60,.76,1.06)', 'vec3(.20,.23,.32)').replace('c=mix(c,t.rgb*vec3(.8,.9,1.1),.20)', 'c=mix(c,t.rgb*vec3(.5,.55,.7),.12)').replace('(gh<-.5?.30:.16)+x*.80', '(gh<-.5?.20:.06)+x*.50');   // 검은 갑옷의 기병(호표기)
  const dm = dark.pool.mesh; dark.put(9, 0, 0, 1, 0, 20, 1, 1); dark.pool.flush(); dm.onAfterRender = () => { dark.pool.clear(); dm.onAfterRender = () => { /* 한 번이면 된다 */ }; };   // FX.warm 때 한 번 그려 두어 처음 쓸 때 멈칫하지 않는다
}
let dark = null;
// 매화나무 한 그루를 붓으로 그리듯 캔버스에 그려 둔다(그림 파일이 없다): 먹빛 줄기, 흰 꽃과 분홍 꽃, 푸른 매실
function plumTree() {
  const c = document.createElement('canvas'), S = 384; c.width = c.height = S; const g = c.getContext('2d'); let q = 11; const r = () => { q = q * 16807 % 2147483647; return q / 2147483647; }, tip = []; g.lineCap = 'round';
  const limb = (x, y, a, l, w, d) => { const n = 5; let X = x, Y = y; for (let i = 0; i < n; i++) { a += (r() - .5) * .5; const x1 = X + Math.cos(a) * l / n, y1 = Y - Math.sin(a) * l / n; for (const [k, s] of [[1.5, '#0d0908'], [1, '#3a2a22'], [.35, '#7a604a']]) { g.strokeStyle = s; g.lineWidth = Math.max(1, w * (1 - i / n * .45) * k); g.beginPath(); g.moveTo(X + (k < 1 ? -w * .18 : 0), Y); g.lineTo(x1 + (k < 1 ? -w * .18 : 0), y1); g.stroke(); } X = x1; Y = y1; if (d < 3 && i > 0) limb(X, Y, a + (r() < .5 ? -1 : 1) * (.55 + r() * .6), l * (.52 + r() * .2), w * .52, d + 1); if (d > 0) tip.push([X, Y]); } };
  limb(S * .5, S * .98, 1.62, S * .52, 21, 0); const five = (x, y, R0, A, B) => { g.fillStyle = '#2a1016'; for (let k = 0; k < 5; k++) { const a = k * 1.2566 + r(); g.beginPath(); g.arc(x + Math.cos(a) * R0 * .62, y + Math.sin(a) * R0 * .62, R0 * .66, 0, 7); g.fill(); } g.fillStyle = A; for (let k = 0; k < 5; k++) { const a = k * 1.2566 + r() * .3; g.beginPath(); g.arc(x + Math.cos(a) * R0 * .55, y + Math.sin(a) * R0 * .55, R0 * .50, 0, 7); g.fill(); } g.fillStyle = B; g.beginPath(); g.arc(x, y, R0 * .26, 0, 7); g.fill(); };
  for (const [x, y] of tip) { if (y > S * .72) continue; const n = r() < .75 ? 1 : 2; for (let i = 0; i < n; i++) { const X = x + (r() - .5) * 26, Y = y + (r() - .5) * 26, k = r(); if (X < 16 || X > S - 16 || Y < 14) continue; if (k < .14) { g.fillStyle = '#12240c'; g.beginPath(); g.arc(X, Y, 8, 0, 7); g.fill(); g.fillStyle = '#7fae3a'; g.beginPath(); g.arc(X, Y, 6, 0, 7); g.fill(); g.fillStyle = '#d6e88a'; g.beginPath(); g.arc(X - 2, Y - 2, 2, 0, 7); g.fill(); } else five(X, Y, 7 + r() * 6, k < .60 ? '#fbeef0' : k < .88 ? '#f3a9bd' : '#d9607f', k < .60 ? '#d9607f' : '#ffe9a8'); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.premultiplyAlpha = true; t.anisotropy = 4; return t;
}
function glyph(ch) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), t = new THREE.CanvasTexture(c), draw = () => { g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#fff'; g.font = '104px "Yuji Boku", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 64, 68); t.needsUpdate = true; };
  t.colorSpace = THREE.NoColorSpace; draw(); document.fonts?.load('104px "Yuji Boku"', ch).then(draw).catch(() => { /* 글꼴이 없으면 바탕 글꼴로 */ }); return t;
}

// ───────── 색을 바꾼 재료
const Q = {
  navyDash: tone(G.dash, R.blue, { v0: .86, v1: .46 }), navyPuff: tone(G.puff, R.blue, { v0: .50, v1: .30, alpha: .55 }), navyStar: tone(G.star, R.blue, { s0: 7, s1: 2.6, life: .3 }), navyBurst: tone(G.burst, R.blue, { s0: 5, s1: 12, life: .28 }), navySpark: tone(G.spark, R.blue), navyMote: tone(G.mote, R.blue, { v0: .92, v1: .6 }), navySlash: tone(G.slash, R.blue, { s0: 5, s1: 6.6, v0: .72, v1: .44 }), darkPuff: tone(G.puff, R.smoke, { lit: 1, v0: .52, v1: .74, alpha: .62 }),
  steelDash: tone(G.dash, R.steel, { v0: .95, v1: .62, life: .3 }), steelSpark: tone(G.spark, R.steel, { v1: .8 }), steelPuff: tone(G.puff, R.steel, { lit: 1, v0: .80, v1: .62, alpha: .5 }), steelStar: tone(G.star, R.steel, { s0: 6, s1: 2 }), steelMote: tone(G.mote, R.steel, { v0: 1, v1: .8 }), shard: like(G.chunk, { cell: CELL.shard, vary: 2, row: R.steel, v0: .56, s0: .95, s1: .85, stretch: 0 }), iron: like(G.chunk, { row: R.steel, v0: .50, s0: .62, s1: .54 }),
  redDash: tone(G.dash, R.blood, { v0: .9, v1: .5 }), redSpark: tone(G.spark, R.blood), redStar: tone(G.star, R.blood, { s0: 7, s1: 3 }), redPuff: tone(G.puff, R.blood, { v0: .44, v1: .26, alpha: .5 }), redMote: tone(G.mote, R.blood, { v0: .85, v1: .5 }), redSlash: tone(G.slash, R.blood, { s0: 5, s1: 6.6, v0: .66, v1: .40, add: .05 }), eye: tone(G.glint, R.blood, { s0: 5, s1: 2, life: .34, rot: 0, rotV: .1, add: .6 }), eyeLine: tone(G.dash, R.blood, { v0: .95, v1: .6, s0: .7, s1: .3, life: .34, add: .4 }),
  boltDash: tone(G.dash, R.bolt, { v0: .98, v1: .66 }), boltSpark: tone(G.spark, R.bolt, { v1: .72, life: .4 }), boltStar: tone(G.star, R.bolt, { s0: 8, s1: 3, life: .26 }), boltPuff: tone(G.puff, R.bolt, { v0: .74, v1: .52, alpha: .42 }), moonDash: tone(G.dash, R.ice, { v0: 1, v1: .72, life: .32 }), frost: tone(G.mote, R.ice, { cell: CELL.flake, vary: 1, s0: 1.1, s1: .7, grav: .9, life: 1.5, spin: 1.5, add: .15, turb: 1 }), chill: tone(G.dizzy, R.bolt, { v0: .86, life: 1.5 }), boltSlash: tone(G.slash, R.bolt, { s0: 5, s1: 6.6, v0: .80, v1: .55 }),
  earthBurst: tone(G.burst, R.earth, { v0: .95, s0: 4, s1: 9, life: .28 }), redBurst: tone(G.burst, R.blood, { s0: 4, s1: 9, life: .26 }), sunStar: tone(G.star, R.sun, { s0: 8, s1: 3, life: .3 }), clawBit: tone(G.slash, R.earth, { cell: CELL.claw, v0: 1.05, s0: 4.6, s1: 6, life: .3 }), sand: tone(G.dash, R.earth, { v0: .82, v1: .6, alpha: .8, add: .05, s0: .7, s1: .3 }), drag: like(G.puff, { mode: SEEK, drag: 1.5, grav: 0, life: .55, lifeV: .2, wind: 0, s0: 2.0, s1: 3.4, erode: .6 }), dragDash: tone(G.gather, R.earth, { v0: .62, v1: .85, add: .05, s0: .9, s1: .4, life: .42, grav: .4, drag: 1.4 }), steam: tone(G.puff, R.pale, { lit: 1, v0: .95, v1: .8, alpha: .34, s0: 1.4, s1: 3.6, grav: -5, life: .9 }),
  waveDash: tone(G.dash, R.water, { v0: 1.05, v1: .8, add: .12 }), waveStar: tone(G.star, R.water, { s0: 7, s1: 3 }), waveSlash: tone(G.slash, R.water, { s0: 5, s1: 6.6, v0: .78, v1: .5 }), waveMote: tone(G.mote, R.water, { v0: 1, v1: .7, add: .3 }), bigFoam: like(G.foam, { s0: 2.4, s1: 6.4, life: 1.1 }), bigCrown: like(G.crown, { s0: 2.6, s1: 5.4, life: .7 }),
  plum: like(G.petal, { row: R.pink, v0: .80, s0: 2.3, s1: 1.9, life: 2.2, fin: .06 }), plumPale: like(G.petal, { row: R.pink, v0: 1, s0: 2.1, s1: 1.7, life: 2.2, fin: .06 }), plumLeaf: like(G.leaf, { life: 2.2, grav: -.2, v0: .9 }), hoof: like(G.hoop, { row: R.earth, lit: 1, v0: .95, v1: .8, s0: 1.4, s1: 5.4, life: .4 }), wood: like(G.splinter, { v0: 1.05, s0: 1.5, s1: 1.4 }), clawMark: like(G.pit, { cell: CELL.claw, row: R.smoke, v0: .12, alpha: .8, s0: 4.4, s1: 4.8, life: 4 }),
};
const O = { steel: orb(Q.steelDash), red: orb(Q.redDash), bolt: orb(Q.boltDash), navy: orb(Q.navyDash), rust: orb(Q.redPuff, { cell: CELL.puff, vary: 8, life: .9, spin: 5, stretch: 0, grav: -1 }), sand: orb(G.puff, { life: 1, spin: 4, stretch: 0, grav: -1.4 }) };

// ───────── 함께 쓰는 손놀림
const side = (c, d, s) => [c.x + c.dx * d - c.dz * s, c.z + c.dz * d + c.dx * s];
const spot = (fx, team, off) => { const w = fx.whereIs({ team, off }); return w ? [w.x, w.z] : null; };
const dirOf = e => [Math.cos(e.a), -Math.sin(e.a)];
// 땅 위의 방향이 화면에서 기운 각
const scr = (dx, dz) => { const u = F.uCamU.value, r = F.uCamR.value; return Math.atan2(dx * u.x + dz * u.z, dx * r.x + dz * r.z); };
function ringDust(fx, x, z, r, n, v, g = G.puff, k = 1, up = 1.6, wait = 0) { for (let i = 0; i < n; i++) { const a = (i + rnd() * .8) / n * TAU, c = Math.cos(a), s = Math.sin(a), q = v * rr(.7, 1.1), X = x + c * r, Z = z + s * r; fx.soft.put(g, wait + rnd() * .04, X, fx.h(X, Z) + .5, Z, c * q, up * rr(.3, 1), s * q, k * rr(.8, 1.2)); } }
function clods(fx, x, z, r, n, v, u0, u1, k = 1, wait = 0, g = G.chunk) { const y = fx.h(x, z) + .3; for (let i = 0; i < n; i++) { const a = rnd() * TAU, q = v * rr(.4, 1); fx.soft.put(g, wait, x + rs(r), y, z + rs(r), Math.cos(a) * q, rr(u0, u1), Math.sin(a) * q, k * rr(.6, 1.3)); } }
function sparks(fx, g, x, y, z, n, v, u0, u1, k = 1, wait = 0) { for (let i = 0; i < n; i++) { const a = rnd() * TAU, q = v * rr(.35, 1); fx.glow.put(g, wait + rnd() * .03, x, y, z, Math.cos(a) * q, rr(u0, u1), Math.sin(a) * q, k * rr(.7, 1.3)); } }
// 한쪽으로 튀는 불티
function spray(fx, g, x, y, z, dx, dz, n, v, wide = .7, k = 1) { const b = Math.atan2(dz, dx); for (let i = 0; i < n; i++) { const a = b + rs(wide), q = v * rr(.35, 1); fx.glow.put(g, rnd() * .03, x, y + rs(.6), z, Math.cos(a) * q, rr(-1, 8), Math.sin(a) * q, k * rr(.7, 1.4)); } }
function geyser(fx, x, z, k, wait = 0) { const y = fx.h(x, z); fx.soft.put(G.crown, wait, x, y - .1, z, 0, 0, 0, k); for (let i = 0; i < 4 * k; i++) fx.glow.put(G.spray, wait, x + rs(.5), y + .5, z + rs(.4), rs(4), rr(3, 9), rs(3), k * rr(.7, 1.2)); }
const ringOf = (fx, x, z, r, w, row, o = {}) => fx.stamp('ring', x, z, 1, 0, { box: [0, 0, r * 1.25, r * 1.25], P: [r, w, row, o.saw || 0], Q: [o.from ?? .12, o.pow ?? 2.2, o.wash ?? 1], life: o.life ?? .65, wait: o.wait || 0 });
// 적장을 가로지르는 칼빛 하나. a 기운 각(화면), bow 휜 정도, T 그어지는 시간, go 밀려 나가는 거리, kind 0 초승달 1 꺾인 날 2 발톱
function cut(fx, x, y, z, { L = 7, w = 1.5, a = 0, bow = .22, row = R.pale, T = .07, life = .36, kind = 0, go = .8, wait = 0, hold = .38, sand = 0 }) {
  const f = () => { const p = fx.piece('kbCut').at(x, z, 1, 0).P(L, w, a, row).Q(y, bow, T, kind); p.u.uBox.value.set(go, 0, 0, sand); fx.run([p], life, t => p.t(t, smooth(life * hold, life, t))); }; if (wait) fx.later(wait, f); else f();
}
// 화면에서 a만큼 기운 번개 한 줄이 (x, y, z)를 꿰뚫는다
function zap(fx, x, y, z, a, L, w, life, wait = 0) { const u = F.uCamU.value, r = F.uCamR.value, c = Math.cos(a) * L / 2, s = Math.sin(a) * L / 2, X = r.x * c + u.x * s, Y = r.y * c + u.y * s, Z = r.z * c + u.z * s, h = fx.h(x, z) + y, lo = (X0, Z0, v) => Math.max(v, fx.h(X0, Z0) + .3); fx.bolts.strike(x - X, lo(x - X, z - Z, h - Y), z - Z, x + X, lo(x + X, z + Z, h + Y), z + Z, { w, life, jag: .09, branch: 2, wait }); }
// 날아가거나 몸과 함께 달리는 날: 매 프레임 자리를 옮긴다. turn 가는 쪽에서 더 기운 각, ox oy 화면에서 비켜 놓는 거리
function fly(p, x, z, dx, dz, t, out, { L, w, y = 3.2, bow = .3, row, turn = 0, ox = 0, oy = 0, alpha = 1, draw = .03, sand = 0 }) { p.at(x, z, dx, dz).t(t, out).P(L, w, scr(dx, dz) - HALF + turn, row).Q(y, bow, draw, 0); p.u.uBox.value.set(0, ox, oy, sand); p.u.uAlpha.value = alpha; p.mesh.visible = out < 1; }
// 쐐기: 두 날이 앞에서 만나 화살촉 꼴이 된다. (x, z)가 뾰족한 끝, open은 벌어진 각
function wedge(p, q, x, z, c, t, out, { L, w, y, open, row, alpha = 1 }) { const th = scr(c.dx, c.dz); for (const [e, s] of [[p, 1], [q, -1]]) { const d = th + Math.PI - s * open; fly(e, x, z, c.dx, c.dz, t, out, { L, w, y, bow: .10, row, turn: HALF + (s > 0 ? -open : Math.PI + open), ox: Math.cos(d) * L * .47, oy: Math.sin(d) * L * .47, alpha }); } }
// 땅과 나란한 날 하나를 꺼낸다
function arc(fx, x, z, dx, dz, { crescent = 0, shrink = 0, late = .13, rough = 0, lace = 0, lean = 0, leanTo = 0, back = 0 } = {}) { const p = fx.piece('kbArc').at(x, z, dx, dz), u = p.u; u.uBox.value.set(crescent, shrink, late, 0); u.uCol.value.r = rough; u.uCol.value.g = lace; u.uCol2.value.r = lean; u.uCol2.value.g = leanTo; u.uCol2.value.b = back; return p; }
function shock(fx, x, z, n, { deep = 0, base = .34, wide = .36, other = 0, thin = 0 } = {}) { const p = fx.piece('kbShock').at(x, z, 1, 0); p.u.uBox.value.set(n, deep, thin, 0); p.u.uCol.value.setRGB(base, other, wide, THREE.LinearSRGBColorSpace); return p; }
function flags(fx, x, z, map) { const p = fx.piece('kbFlags').at(x, z, 1, 0); p.u.uMap.value = maps[map] || fx.glyph; return p; }
// 우리 군사가 힘을 얻는 동안 머리 위의 표시(melee.js의 cheer)
function cheer(fx, team, dur, ...ks) { const A = fx.aids[team ? 1 : 0]; for (const k of ks) if (A[k]) A[k].t = Math.max(A[k].t, fx.now + dur); }
// 우리 군사 한가운데에서 알갱이가 떠오른다
function rise(fx, team, g, n, R0 = 17, u0 = 1.5, u1 = 4) { const m = fx.middle(team), x = m.x, z = m.z; for (let i = 0; i < n; i++) { const a = rnd() * TAU, q = Math.sqrt(rnd()) * R0, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q * .8; fx.fire.put(g, rnd() * .7, X, fx.h(X, Z) + rr(.4, 2.4), Z, 0, rr(u0, u1), 0, rr(.8, 1.4)); } }

// 적장에게 달려드는 길: 앞머리의 빛살과 땅의 금, 양옆으로 갈라지는 먼지. more(X, Z, l, q)로 저마다의 것을 더한다
function rush(fx, e, { row, dash, puff = G.puff, len = 9, w = 1.25, y = 2.0, gash = .6, hot = .9, more = null, step = .9 }) {
  const T = Math.max(.07, (e.t1 - e.t0) / 30), B = spot(fx, 1 - e.team, e.foe) || [e.x + (e.team ? -14 : 14), e.z]; let dx = B[0] - e.x, dz = B[1] - e.z; const D = Math.hypot(dx, dz) || 1; dx /= D; dz /= D; const l = { x: e.x, z: e.z, dx, dz }, L = Math.max(1, D - 2.4); let far = 0, d0 = 0;
  const p = fx.piece('comet').at(e.x, e.z, dx, dz), g = fx.piece('gash'), G2 = D / 2 + 8; p.u.uBox.value.set(.9, 0, 0, 0); ringDust(fx, e.x, e.z, .8, 10, 9, puff, .85);
  fx.run([p, g], T + 1.2, t => {
    const me = t < T + .04 ? spot(fx, e.team, e.o) : null; if (me) { const a = me[0] - e.x, b = me[1] - e.z, q = Math.hypot(a, b); if (q > far && q < D + 18) { far = q; if (q > 2) { dx = l.dx = a / q; dz = l.dz = b / q; } } } else if (t < T + .04) far = L * clamp01(t / T); const k = clamp01((t - T) / .26);
    p.at(e.x, e.z, dx, dz); p.u.uBox.value.set(.9, 0, 0, 0); g.at(e.x, e.z, dx, dz, G2, 0, G2 + 1, 2);
    p.t(t, k).P(far + 1.8 + k * 1.6, len, w * (.4 + .6 * clamp01(far / 6)), row).Q(0, y, 0, .06); p.mesh.visible = k < 1; g.t(t, smooth(T + .25, T + 1.2, t)).P(far + .5, gash, row, hot);
    for (; d0 < far; d0 += step) { const q = rnd() < .5 ? -1 : 1, [X, Z] = side(l, d0, q * rr(.3, 1.5)), Y = fx.h(X, Z); fx.soft.put(puff, 0, X, Y + .5, Z, dx * 5 - dz * q * 5, rr(.7, 2.2), dz * 5 + dx * q * 5, rr(.5, .8)); for (let i = 0; i < 2; i++) fx.glow.put(dash, 0, X, Y + rr(.6, 4), Z, dx * rr(24, 40), rs(1), dz * rr(24, 40), rr(.6, 1.1)); more?.(X, Z, l, q); }
  });
  return T;
}

// ───────── 준비 동작이 끝난 때
export { shock, flags, zap, spray, geyser, cheer, rise as riseB, wedge, fly, arc, aura as auraB, scr, lift, gore, blown };
export const CAST = {
  // 패왕의 호령: 남빛 물결 세 겹이 온 둘레로 퍼지고 령(令) 깃발이 둘러 솟는다
  paewang(fx, c) {
    const r = c.k.r, y = fx.h(c.x, c.z), p = shock(fx, c.x, c.z, 3, { base: .10, wide: .26, thin: 1 }), g = fx.piece('crack').at(c.x, c.z, 1, 0, 0, 0, r * 1.06, r * 1.06), f = flags(fx, c.x, c.z, 'order'), m = fx.piece('emblem').at(c.x, c.z, 1, 0, 0, 0, 8.2, 8.2), a0 = rnd() * TAU; let i0 = 0;
    fx.glow.put(Q.navyStar, 0, c.x, y + 5.8, c.z, 0, 0, 0, .8); fx.glow.put(Q.navyBurst, 0, c.x, y + .6, c.z - .6, 0, 0, 0, .8); ringDust(fx, c.x, c.z, 2, 18, 13);
    fx.run([p, g, f, m], 3.3, t => {
      const u = clamp01(t / RING); p.t(t).P(r * 1.04, 2.5, .62, R.blue).Q(.12, 0, 5.4, 1.6); p.mesh.visible = t < .9; g.t(t, smooth(1.2, 3, t)).P(r, 0, R.blue, 1.15).Q(.30, .5); f.t(t, smooth(1.9, 2.4, t)).P(9.0, 6.2, 8, R.blue).Q(.22, 2.3, 1.75, a0); f.mesh.visible = t < 2.45; m.t(t, clamp01((t - 2.1) / 1.1)).P(7.2, 7, R.steel, .10).Q(.35, .80, 1);
      for (const N = 46; i0 < u * N; i0++) { const A = i0 * 2.39996, C = Math.cos(A), D = Math.sin(A), rad = r * (i0 / N) * rr(.8, 1) + 1.6, X = c.x + C * rad, Z = c.z + D * rad, Y = fx.h(X, Z); fx.glow.put(i0 % 3 ? Q.navyDash : Q.steelDash, 0, X, Y + rr(.6, 3.2), Z, C * 34, rs(1.5), D * 34, rr(.9, 1.5)); fx.soft.put(i0 % 3 ? G.puff : Q.navyPuff, .02, X, Y + .6, Z, C * 12, rr(.8, 2.6), D * 12, rr(.7, 1.1)); if (i0 % 2) clods(fx, X, Z, .5, 2, 8, 5, 10, 1); }
    });
    for (let i = 0; i < 2; i++) ringOf(fx, c.x, c.z, r * (1.06 - i * .3), 1.3 - i * .4, i ? R.steel : R.blue, { from: .08, life: .85, wait: i * .10 }); rise(fx, c.team, Q.navyMote, 40); cheer(fx, c.team, 10, 'gomu');
  },
  // 노도 돌파: 이 빠진 쇳날 같은 앞머리로 들이받으며 달린다. 땅이 붉게 파인다
  nodo(fx, c) {
    const { L, w, v } = c.k, T = L / v, P = [0, 1, 2, 3].map(() => fx.piece('kbCut')), g = fx.piece('gash').at(c.x, c.z, c.dx, c.dz, L / 2, 0, L / 2 + 1, 4.6), h = fx.piece('hooves').at(c.x, c.z, c.dx, c.dz, L / 2, 0, L / 2 + 1, w * .60); let far = 0, d0 = 0, n = 0; const y = fx.h(c.x, c.z);
    fx.soft.puff(14, G.puff, 0, c.x, y + .5, c.z, 1, 12, .6, 2.6, 1); fx.glow.put(Q.eye, 0, c.x + c.dx * .7, y + 4, c.z + c.dz * .7, 0, 0, 0, .8); fx.glow.put(Q.redStar, 0, c.x, y + 2.4, c.z, 0, 0, 0, .9);
    fx.run([...P, g, h], T + 1.9, t => {
      const o = fx.whereIs(c), run = t < T + .06; if (run && o) far = Math.max(far, (o.x - c.x) * c.dx + (o.z - c.z) * c.dz); else if (run) far = Math.min(L, v * t); const k = clamp01((t - T) / .30), a = Math.min(1, t / .12), D = far + 4.4 + k * 3, j = .06 * Math.sin(t * 60);
      wedge(P[0], P[1], c.x + c.dx * D, c.z + c.dz * D, c, t, k, { L: 9.4 * a, w: 2.2 * a, y: 2.7, open: .60 + j, row: R.steel }); wedge(P[2], P[3], c.x + c.dx * (D - 1.9), c.z + c.dz * (D - 1.9), c, t, Math.min(1, k * 1.4), { L: 7.4 * a, w: 1.1 * a, y: 2.7, open: .72 - j, row: R.blood, alpha: .9 });
      const o2 = smooth(T + .4, T + 1.9, t); g.t(t, o2).P(far + 1, 1.8, R.blood, 1.2); h.t(t, o2).P(far + 1, w * .52, L, R.steel);
      for (; d0 < far; d0 += .7) for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, [X, Z] = side(c, d0, s * rr(.8, w * .44)), Y = fx.h(X, Z); if (rnd() < .62) fx.soft.put(rnd() < .3 ? Q.redPuff : G.puff, 0, X, Y + .5, Z, c.dx * 5 - c.dz * s * 8, rr(.7, 2.2), c.dz * 5 + c.dx * s * 8, rr(.5, .85)); if (rnd() < .6) fx.glow.put(rnd() < .6 ? Q.steelDash : Q.redDash, 0, X, Y + rr(.6, 4), Z, c.dx * rr(24, 40), rs(1), c.dz * rr(24, 40), rr(.8, 1.3)); if (rnd() < .6) fx.soft.put(rnd() < .55 ? Q.shard : G.chunk, 0, X, Y + .3, Z, c.dx * 6 - c.dz * s * 7, rr(4, 10), c.dz * 6 + c.dx * s * 7, rr(.7, 1.2)); }
      if (far > n * 8 + 3 && far < L) { n++; const [X, Z] = side(c, far + 3, 0); sparks(fx, G.spark, X, fx.h(X, Z) + 1.6, Z, 10, 15, 2, 10); fx.glow.put(Q.redSlash, 0, X, fx.h(X, Z) + 2, Z, 0, 0, 0, .7); }
    });
    fx.later(T, () => { const [X, Z] = side(c, far + 3, 0), Y = fx.h(X, Z); ringOf(fx, X, Z, 7.5, 1.1, R.steel, { from: .15, life: .6 }); ringOf(fx, X, Z, 5, .8, R.blood, { from: .15, life: .5, wait: .04 }); fx.glow.put(Q.redStar, 0, X, Y + 1.8, Z, 0, 0, 0, .9); clods(fx, X, Z, 1, 12, 9, 5, 12, 1.1); clods(fx, X, Z, .6, 12, 11, 5, 12, 1.1, 0, Q.shard); sparks(fx, G.spark, X, Y + 1.6, Z, 20, 16, 2, 12); });
  },
  // 맹하후 난무: 달리는 동안 발밑에서 핏빛 소용돌이가 돈다(날은 한 바퀴마다 TURN이 그린다)
  maenghahu(fx, c) {
    const { r, dur } = c.k, g = fx.piece('vortex').at(c.x, c.z, 1, 0, 0, 0, r * 1.1, r * 1.1), y = fx.h(c.x, c.z); let n = 0, x = c.x, z = c.z; fx.glow.put(Q.eye, 0, c.x + c.dx * .7, y + 4, c.z + c.dz * .7, 0, 0, 0, 1.1); ringDust(fx, c.x, c.z, 2, 16, 12);
    fx.run([g], dur + 1.1, (t, dt) => {
      const o = t < dur ? fx.whereIs(c) : null; if (o) { x = o.x; z = o.z; } g.at(x, z, 1, 0, 0, 0, r * 1.1, r * 1.1).t(t, smooth(dur - .2, dur + 1.1, t)).P(r * .98, -5.5, R.blood, .62).Q(.3, .62); if (t > dur) return;
      for (n += dt * 95; n >= 1; n--) { const a = rnd() * TAU, q = r * rr(.45, .98), X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q, Y = fx.h(X, Z), k = rnd(); if (k < .42) fx.glow.orbit(rnd() < .6 ? O.steel : O.red, 0, x, Y + rr(.6, 3.4), z, q, q * 1.1, 0, rr(.8, 1.3), a); else if (k < .75) fx.soft.orbit(O.sand, 0, x, Y + .5, z, q, q * 1.08, rr(.4, 1.6), rr(.5, .85), a); else if (k < .9) fx.soft.put(rnd() < .5 ? Q.shard : G.chunk, 0, X, Y + .3, Z, Math.sin(a) * 9, rr(3, 8), -Math.cos(a) * 9, rr(.6, 1.1)); else fx.fire.put(Q.redMote, 0, X, Y + rr(.5, 2), Z, 0, rr(1, 4), 0, rr(.8, 1.3)); }
    });
  },
  // 말발굽 돌격: 말이 땅을 박차며 앞을 걷어찬다. 발굽마다 흙이 튄다
  mabal(fx, c) {
    const { L, w, v } = c.k, T = L / v, g = fx.piece('hooves').at(c.x, c.z, c.dx, c.dz, L / 2, 0, L / 2 + 1, w * .66), p = fx.piece('kbCut'); let far = 0, d0 = 0, n = 0; swath(fx, pen.now, R.earth, { v, cool: .24, life: 1.9, soil: 1, lines: .3, light: .2 }); fx.soft.puff(14, G.puff, 0, c.x, fx.h(c.x, c.z) + .5, c.z, 1, 11, .8, 3, 1);
    fx.run([g, p], T + 1.6, t => {
      const o = fx.whereIs(c), run = t < T + .06; if (run && o) far = Math.max(far, (o.x - c.x) * c.dx + (o.z - c.z) * c.dz); else if (run) far = Math.min(L, v * t); g.t(t, smooth(T + .4, T + 1.6, t)).P(far + 1.4, w * .56, L, R.earth); const k = clamp01((t - T) / .24), a = Math.min(1, t / .1), D = far + 3.2 + k * 3; fly(p, c.x + c.dx * D, c.z + c.dz * D, c.dx, c.dz, t, k, { L: 8.2 * a, w: 2.2 * a, y: 2.8, bow: .62, row: R.earth, sand: 1 });
      for (; d0 < far; d0 += .6) for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, [X, Z] = side(c, d0, s * rr(.8, w * .46)), Y = fx.h(X, Z); if (rnd() < .6) fx.soft.put(G.puff, 0, X, Y + .5, Z, c.dx * 4 - c.dz * s * 7, rr(.8, 2.6), c.dz * 4 + c.dx * s * 7, rr(.7, 1.15)); if (rnd() < .5) fx.soft.put(G.chunk, 0, X, Y + .2, Z, -c.dx * 3 - c.dz * s * 4, rr(5, 11), -c.dz * 3 + c.dx * s * 4, rr(.8, 1.4)); if (rnd() < .6) fx.glow.put(Q.sand, 0, X, Y + rr(.5, 3.6), Z, c.dx * rr(20, 36), rs(1), c.dz * rr(20, 36), rr(.8, 1.4)); }
      if (far > n * 4.6 + 1.6 && n < 7) { const s = n++ % 2 ? 1 : -1, [X, Z] = side(c, (n - 1) * 4.6 + 3, s * 1.7), Y = fx.h(X, Z); fx.stamp('kbHoof', X, Z, c.dx, c.dz, { box: [0, 0, 3.6, 3.6], P: [2.6, 1], life: 3, hold: 1.7 }); fx.low.put(Q.hoof, 0, X, 0, Z, 0, 0, 0, 1.2); fx.glow.put(Q.earthBurst, 0, X, Y + .8, Z, 0, 0, 0, .5); clods(fx, X, Z, .6, 6, 7, 6, 12, 1.3); ringDust(fx, X, Z, 1.4, 6, 6, G.puff, .7); }
    });
    fx.later(T, () => { const [X, Z] = side(c, far + 3, 0), Y = fx.h(X, Z); fx.stamp('kbHoof', X + c.dx * 1.2, Z + c.dz * 1.2, c.dx, c.dz, { box: [0, 0, 7.6, 7.6], P: [5.6, 1], life: 3, hold: 1.7 }); ringOf(fx, X, Z, 8.4, 1.1, R.earth, { life: .6 }); ringDust(fx, X, Z, 2.4, 14, 13, G.puff, 1.25, 3.4); fx.glow.put(Q.earthBurst, 0, X, Y + 2, Z, 0, 0, 0, 1); fx.glow.put(G.star, 0, X, Y + 1.8, Z, 0, 0, 0, 1.0); clods(fx, X, Z, .8, 16, 10, 6, 13, 1.4); sparks(fx, G.spark, X, Y + 1.4, Z, 14, 14, 2, 10); });
  },
};

// ───────── 적장에게 달려든다(t1에 닿는다)
export const RUSH = {
  hochi(fx, e) { rush(fx, e, { row: R.earth, dash: Q.sand, len: 8, w: 1.7, y: 1.9, gash: 1.0, hot: .3, more(X, Z, l, q) { if (rnd() < .7) fx.soft.put(G.chunk, 0, X, fx.h(X, Z) + .3, Z, l.dx * 3 - l.dz * q * 5, rr(4, 9), l.dz * 3 + l.dx * q * 5, rr(.8, 1.3)); } }); },
  mechigi(fx, e) { const T = rush(fx, e, { row: R.earth, dash: Q.sand, len: 7, w: 1.4, y: 1.7, gash: .8, hot: .2 }); fx.later(T + .07, () => { const w = fx.whereIs({ team: 1 - e.team, off: e.foe }); if (w && w.h > .15) lift(fx, e); }); },
  chugyeok(fx, e) { let d = 0; rush(fx, e, { row: R.steel, dash: Q.steelDash, len: 11, w: 1.15, y: 2.1, gash: .5, hot: .8, more(X, Z, l, q) { if ((d += .9) > 4) { d = 0; fx.low.put(Q.hoof, 0, X, 0, Z, 0, 0, 0, .7); clods(fx, X, Z, .3, 3, 5, 4, 8, .9); } } }); },
};
// 번쩍 들어 올린 동안: 흙바람이 적장을 감아 오른다
function lift(fx, e) { const B = spot(fx, 1 - e.team, e.foe) || [e.fx ?? e.x, e.fz ?? e.z], [x, z] = B, y = fx.h(x, z); fx.glow.put(Q.sunStar, 0, x, y + .8, z, 0, 0, 0, .45); for (let i = 0; i < 26; i++) { const a = rnd() * TAU, r = rr(1.2, 3); fx.soft.orbit(O.sand, rnd() * .3, x, y + rr(.3, 1), z, r, r * .6, rr(5, 11), rr(.5, .85), a); if (i % 2) fx.soft.put(G.chunk, rnd() * .25, x + Math.cos(a) * r, y + .3, z + Math.sin(a) * r, -Math.cos(a) * 2, rr(7, 12), -Math.sin(a) * 2, rr(.7, 1.1)); } fx.stamp('ring', x, z, 1, 0, { box: [0, 0, 7, 7], P: [2.2, .8, R.earth, 0], Q: [2.7, 1.8, .6], life: .4, hold: .3 }); }

// ───────── 날아가 쫓는 것 하나
export const HUNT = {
  // 범 사냥: 물빛 범이 곧게 내달린다. 비키면 그대로 지나쳐 끝에서 물보라로 풀린다
  saho(fx, e) {
    const p = fx.piece('comet'), b = fx.pic.tiger[0] ? fx.piece('beast') : null; let d0 = 1.5; if (b) b.u.uMap.value = fx.pic.tiger[0].t;
    const w = soar(fx, e, b ? [p, b] : [p], { row: R.water, wide: 1.6, end: .52, miss: .62, lost(w) { geyser(fx, w.x, w.z, 1.1); wane(fx, w, R.water, 14, 1.2); fx.soft.puff(6, G.foam, 0, w.x, fx.h(w.x, w.z) + 1, w.z, 1.6, 5, .5, 2, .8); } }, (w, t) => {
      const { dx, dz } = w, o = Math.max(0, w.over), k = clamp01(o / .26), far = w.d, l = { x: w.x0, z: w.z0, dx, dz };
      p.at(w.x0, w.z0, dx, dz); p.u.uBox.value.set(1, 0, 0, 0); p.t(t, k).P(far + 1 + k * 3, 17, .85, R.water).Q(0, 1.3, 0, .05); p.mesh.visible = k < 1; if (b) { const g = clamp01(t / .10), h = 5.6 * (.55 + .45 * g), a = clamp01(o / .5), T = w.D; b.at(w.x0, w.z0, dx, dz, 0, 0, 1, 1).t(t, w.over < 0 ? 0 : smooth(.12, w.hit ? .5 : .6, o)).P(far - 2.8 + a * 3.4, h, h * fx.pic.tiger[0].a, 3.9).Q(.12 - .26 * clamp01(t / (T + .2)), R.water, .50, 1); b.u.uAlpha.value = g * .98; }
      for (; d0 < far; d0 += .9) { const [X, Z] = side(l, d0, rs(1.3)), Y = fx.h(X, Z); fx.glow.put(G.spray, 0, X, Y + rr(1.2, 4), Z, dx * rr(8, 18), rr(1, 6), dz * rr(8, 18), rr(.8, 1.4)); fx.glow.put(Q.waveDash, 0, X, Y + rr(1.2, 4), Z, dx * rr(24, 44), rs(1), dz * rr(24, 44), rr(.7, 1.2)); if (rnd() < .6) fx.soft.put(G.foam, 0, X, Y + rr(.8, 2.6), Z, dx * 7, rr(.5, 2.4), dz * 7, rr(.5, .8)); if (rnd() < .35) fx.soft.put(G.crown, 0, X, Y - .1, Z, dx * 6, 0, dz * 6, rr(.5, .8)); }
    }); fx.glow.put(Q.waveStar, 0, w.x0, w.y, w.z0, 0, 0, 0, 1.4); geyser(fx, w.x0, w.z0, 1.4);
  },
};

// ───────── 적장이 맞는 한 방. i가 n-1이면 마지막
export const STRIKE = {
  // 호치 난투: 범의 발톱이 열 번 할퀴고, 마지막에 땅에 내리꽂는다
  hochi(fx, e) {
    const last = e.i === e.n - 1, [dx, dz] = dirOf(e), y = fx.h(e.x, e.z), q = e.i / Math.max(1, e.n - 1), k = .86 + .50 * q, s = e.i % 2 ? -1 : 1, a = scr(dx, dz) - HALF + s * (.5 + .5 * rnd());
    if (!last) { cut(fx, e.x + rs(.5), 2.3 + rs(.5), e.z, { L: 10.8 * k, w: 1.9 * k, a, bow: .24, row: e.i % 3 === 2 ? R.sun : R.earth, T: .055 * s, life: .32, kind: 2, go: .7, hold: .45 }); fx.glow.put(e.i % 2 ? G.star : Q.sunStar, .02, e.x, y + 2.4, e.z, 0, 0, 0, e.i % 2 ? 1.1 * k : .55 * k); spray(fx, G.spark, e.x, y + 2.2, e.z, dx, dz, 7 + e.i, 14, .9); fx.soft.puff(3, G.puff, 0, e.x, y + .6, e.z, .8, 9, .8, 2.6, .8); clods(fx, e.x, e.z, .5, 3, 6, 4, 9, 1); if (e.i % 2 === 0) fx.low.put(Q.clawMark, 0, e.x + rs(1.4), 0, e.z + rs(1), 0, 0, 0, .8); return; }
    const r = kit('hochi', e.stage, e.size).shape.r; slam(fx, e, r * .97, 1); for (const [o, L, w] of [[0, 17, 3.0], [-3.1, 13.5, 2.3], [3.1, 13.5, 2.3]]) cut(fx, e.x + o, 4.2, e.z, { L, w, a: -HALF - .35 * (dx < 0 ? -1 : 1), bow: .18, row: R.sun, T: .06, life: .58, kind: 2, go: .4 }); fx.stamp('kbClaws', e.x, e.z, dx, dz, { box: [0, 0, 12.4, 9.4], P: [11.4, 2.8, R.sun, 1.7], Q: [.08], life: 3.2, hold: 1.6 }); ringOf(fx, e.x, e.z, r, 1.5, R.sun, { life: .7 }); clods(fx, e.x, e.z, 1, 16, 10, 7, 14, 1.4);
  },
  // 들어 메치기: 머리 위에서 땅으로 메친다
  mechigi(fx, e) { const y = fx.h(e.x, e.z), [dx, dz] = dirOf(e), s = dx < 0 ? -1 : 1; slam(fx, e, 8, .8); cut(fx, e.x - dx * 1.7, 3.0, e.z - dz * 1.7, { L: 8.6, w: 1.9, a: scr(dx, dz) - HALF + .72 * s, bow: .46, row: R.earth, T: .06 * s, life: .44, go: .3, hold: .4, sand: 1 }); for (let i = 0; i < 9; i++) fx.glow.put(Q.sand, 0, e.x + rs(1.4), y + rr(3, 6), e.z + rs(.8), 0, -26, 0, rr(.9, 1.5)); },
  // 추격참: 쇳빛 칼이 엇갈려 두 번 긋는다
  chugyeok(fx, e) {
    const last = e.i === e.n - 1, [dx, dz] = dirOf(e), y = fx.h(e.x, e.z), k = last ? 1.28 : .95, s = e.i % 2 ? -1 : 1, a = scr(dx, dz) - HALF + s * .62; cut(fx, e.x, 2.5, e.z, { L: 9.6 * k, w: 2.1 * k, a, bow: .30, row: R.steel, T: .06 * s, life: last ? .50 : .38, go: 1.2, hold: .45 });
    fx.glow.put(last ? Q.sunStar : G.star, .02, e.x - dx * 1.2, y + 2.5, e.z - dz * 1.2, 0, 0, 0, last ? .62 : 1.0); spray(fx, G.spark, e.x, y + 2.4, e.z, dx, dz, last ? 24 : 14, last ? 18 : 14, .8, 1.1); fx.soft.puff(last ? 9 : 4, G.puff, 0, e.x, y + .6, e.z, .8, 9, .6, 2.4, .85); if (last) { ringOf(fx, e.x, e.z, 5.4, .8, R.steel, { life: .5 }); fx.stamp('gash', e.x - dx * 2.6, e.z - dz * 2.6, dx, dz, { box: [3.5, 0, 4, 2], P: [7, .8, R.steel, .9], life: 1.4, hold: .4 }); clods(fx, e.x, e.z, .5, 8, 8, 4, 10); } fx.debris(e.x, y + 2, e.z, dx, dz, last ? .8 : .4);
  },
  // 범 사냥이 꽂힌다: 물기둥과 발톱
  saho(fx, e) {
    const [dx, dz] = dirOf(e), y = fx.h(e.x, e.z), a = scr(dx, dz) - HALF; cut(fx, e.x, 2.7, e.z, { L: 9, w: 1.35, a: a + .45, bow: .24, row: R.water, T: .06, life: .48, kind: 2, go: 1.2 }); fx.glow.put(Q.waveStar, 0, e.x, y + 2.6, e.z, 0, 0, 0, 1.2); fx.glow.put(Q.waveSlash, .03, e.x, y + 2.4, e.z, 0, 0, 0, 1.2, a - .6);
    for (let i = 0; i < 7; i++) { const b = i / 7 * TAU + rs(.3), l = i ? rr(1.6, 3) : 0; geyser(fx, e.x + Math.cos(b) * l, e.z + Math.sin(b) * l * .8, i ? rr(.9, 1.5) : 2.4, i * .012); } for (let i = 0; i < 18; i++) fx.glow.put(G.spray, 0, e.x, y + rr(1, 3), e.z, dx * rr(4, 18) + rs(6), rr(4, 13), dz * rr(4, 18) + rs(6), rr(1, 1.8)); for (let i = 0; i < 8; i++) fx.soft.put(Q.bigFoam, rnd() * .05, e.x + rs(1), y + rr(.6, 2), e.z + rs(1), dx * 6 + rs(5), rr(1, 4), dz * 6 + rs(5), rr(.5, .9));
    ringOf(fx, e.x, e.z, 6.4, 1, R.water, { life: .65 }); ringOf(fx, e.x, e.z, 4, .7, R.pale, { life: .45, wait: .05 }); fx.low.put(G.pit, 0, e.x, 0, e.z, 0, 0, 0, .9); fx.debris(e.x, y + 2, e.z, dx, dz, .8);
  },
};
// 땅에 내리꽂는다. r은 울림이 닿는 둘레
function slam(fx, e, r, k) {
  const W = shock(fx, e.x, e.z, 2, { base: .40, wide: .46 }); fx.run([W], .75, t => W.t(t).P(r * .92, 1.1 + .7 * k, .56, R.earth).Q(.09, 0, 2.6, 1.8));
  const { x, z } = e, y = fx.h(x, z), g = fx.piece('crack').at(x, z, 1, 0, 0, 0, r * 1.08, r * 1.08), a0 = rnd() * TAU; fx.run([g], 2.8, t => g.t(t, smooth(1.4, 2.8, t)).P(r * 1.04, 0, R.fire, 1).Q(.20, .8)); fx.low.put(G.pit, 0, x, 0, z, 0, 0, 0, 1 + k * .7);
  const n = Math.round(r * 1.3); for (let i = 0; i < n; i++) { const a = a0 + (i + rs(.25)) / n * TAU, C = Math.cos(a), D = Math.sin(a), rad = r * rr(.26, .5), X = x + C * rad, Z = z + D * rad, h = r * rr(.055, .085); if (i % 2) fx.so.rise(BIG.SLAB, rnd() * .03, X, fx.h(X, Z) + h * .3, Z, h * 1.2, h * 1.2, C, D, rr(.7, 1.1), rr(1.1, 1.7)); else fx.so.rise(BIG.SPIKE, rnd() * .03, X, fx.h(X, Z) - .15, Z, h * .9, h * .85, C, D, rr(.4, .7), rr(1.1, 1.7)); }
  for (let i = 0; i < 5; i++) { const a = rnd() * TAU, v = rr(4, 9); fx.so.toss(rnd() < .5 ? PIECE.STONE : PIECE.STONE2, 0, x, y + .8, z, Math.cos(a) * v, rr(8, 13), Math.sin(a) * v, rr(.36, .6), y, 2.4); }
  ringOf(fx, x, z, r * 1.08, 1.3 * k + .3, R.earth, { life: .75 }); ringOf(fx, x, z, r * .6, .9, R.sun, { life: .5, wait: .04 }); ringDust(fx, x, z, 1.8, Math.round(12 + r), r * .95, G.puff, 1.2, 3); clods(fx, x, z, 1, Math.round(10 + r), 10, 6, 14, 1.3); fx.glow.put(Q.earthBurst, 0, x, y + 1.0, z, 0, 0, 0, .8 + k * .5); fx.glow.put(Q.sunStar, 0, x, y + .8, z, 0, 0, 0, .34 + k * .2); sparks(fx, G.spark, x, y + 1.2, z, 22, 17, 3, 13, 1.2);
}

// ───────── 돌면서 베는 것의 한 바퀴
export const TURN = {
  // 맹하후 난무: 여섯 겹의 날이 번갈아 기울며 엇갈려 돈다
  maenghahu(fx, e) {
    const last = e.i === e.n - 1, s = e.i % 2 ? -1 : 1, a0 = e.i * 2.1 + rnd(), r = (e.r || 17) * (last ? 1.06 : 1), red = e.i % 2 === 1, W = 13.5, T = .40, p = arc(fx, e.x, e.z, 1, 0, { rough: .38, late: .12, lean: .7, leanTo: e.i * 1.05 }), q = arc(fx, e.x, e.z, 1, 0, { rough: .22, late: .1, lean: -.5, leanTo: e.i * 1.05 }); let i0 = 0; const w = { team: e.team, off: e.o };
    fx.run([p, q], T + .42, t => {
      const o = fx.whereIs(w), x = o ? o.x : e.x, z = o ? o.z : e.z, u = clamp01(t / T), k = clamp01((t - T) / .36), hd = a0 + s * t * W * (1 - .25 * u), tl = s * (.5 + 4.6 * clamp01(t / .3)); p.at(x, z, 1, 0); p.u.uBox.value.set(0, 0, .12, 0); q.at(x, z, 1, 0); q.u.uBox.value.set(0, 0, .1, 0); p.t(t, k).P(r * (.62 + .40 * easeOut(clamp01(t / .16), 2)), hd, tl, 1).Q(last ? .25 : .19, 1.0 + (e.i % 3) * .25, .12, red ? R.blood : R.steel); q.t(t, clamp01(k * 1.3)).P(r * .60, hd - s * .8, tl * .8, 1).Q(.17, 1.7, .12, red ? R.steel : R.blood); p.u.uAlpha.value = last ? .86 : .70; q.u.uAlpha.value = .58; p.mesh.visible = q.mesh.visible = k < 1;
      for (const N = 14; i0 < u * N; i0++) { const A = a0 + s * (i0 / N) * T * W, C = Math.cos(A), D = Math.sin(A), X = x + C * r * rr(.8, 1), Z = z + D * r * rr(.8, 1), Y = fx.h(X, Z); fx.soft.put(G.puff, 0, X, Y + .5, Z, C * 7 - s * D * 6, rr(.8, 2.6), D * 7 + s * C * 6, rr(.6, 1)); fx.soft.put(i0 % 2 ? Q.shard : G.chunk, 0, X, Y + .6, Z, C * 6 - s * D * 9, rr(3, 8), D * 6 + s * C * 9, rr(.7, 1.1)); if (i0 % 3 === 0) sparks(fx, i0 % 2 ? Q.redSpark : G.spark, X, Y + 1, Z, 4, 12, 1, 8); }
    });
    if (last) { ringOf(fx, e.x, e.z, r * 1.04, 1.4, R.blood, { from: .3, life: .8, wash: .3 }); const y = fx.h(e.x, e.z), g = fx.piece('crack').at(e.x, e.z, 1, 0, 0, 0, r * 1.06, r * 1.06); fx.run([g], 2.4, t => g.t(t, smooth(1, 2.4, t)).P(r, 0, R.blood, 1.1).Q(.26, .6)); ringDust(fx, e.x, e.z, 3, 22, 13, G.puff, 1.1); }
  },
};

// ───────── 장수 스스로 세지는 것. t1까지 몸을 두른 기운이 따라다닌다
function aura(fx, e, row, { w = 3.4, h = 7.0, k = 1, v = .30, sp = 1.3, stripe = 0, each }) { const T = Math.max(.6, (e.t1 - e.t0) / 30), p = fx.piece('kbAura').at(e.x, e.z, 1, 0), o = { team: e.team, off: e.o }; let n = 0, x = e.x, z = e.z; fx.run([p], T + .5, (t, dt) => { const q = fx.whereIs(o); if (q) { x = q.x; z = q.z; if (q.st === 'dead' || q.st === 'down') { p.mesh.visible = false; return; } } const g = easeOut(t / .22, 3), b = 1 + .35 * Math.exp(-t * 5); p.at(x, z, 1, 0).t(t, smooth(T - .2, T + .5, t)).P(w * g * b, h * g * b, k, row).Q(sp, v); p.u.uBox.value.set(stripe, 0, 0, 0); if (t < T) for (n += dt * 9; n >= 1; n--) each?.(x, z); }); }
export const SELF = {
};

// ───────── 병사가 맞은 자리
const few = n => Math.min(6, n || 0);
function gore(fx, e, star, slash, spark, k = 1) { const n = few(e.n); for (let i = 0; i < 1 + n * .6; i++) { const X = e.x + rs(e.r * .8), Z = e.z + rs(e.r * .6), Y = fx.h(X, Z); fx.glow.put(slash, i * .02, X, Y + rr(1.3, 2.4), Z, 0, 0, 0, rr(.55, .9) * k); fx.bleed(X, Y + 1.8, Z, e.ux, e.uz, 3); } fx.glow.put(star, 0, e.x, e.y + 2, e.z, 0, 0, 0, (.34 + n * .04) * k); sparks(fx, spark, e.x, e.y + 1.9, e.z, 6 + n * 2, 13, 1, 9); fx.soft.puff(2 + n, G.puff, 0, e.x, e.y + .5, e.z, e.r * .8, 8, .5, 2, .7); fx.debris(e.x, e.y + 1.6, e.z, e.ux, e.uz, .5 + n * .3); }
function blown(fx, e, spark, puff = G.puff, burst = Q.earthBurst) { const n = few(e.n); fx.soft.puff(5 + n * 2, puff, 0, e.x, e.y + .6, e.z, e.r * .8, 10, .8, 3, .9); clods(fx, e.x, e.z, e.r * .6, 4 + n, 7, 4, 9); fx.glow.put(burst, 0, e.x + rs(e.r * .5), e.y + 2, e.z + rs(e.r * .5), 0, 0, 0, .5); sparks(fx, spark, e.x, e.y + 1.8, e.z, 5 + n * 2, 12, 1, 8); fx.debris(e.x, e.y + 1.6, e.z, e.ux, e.uz, .6 + n * .25); }
function scared(fx, e, g, m) { for (let i = 0; i < m + few(e.n) * .4; i++) { const a = rnd() * TAU, q = e.r * Math.sqrt(rnd()), X = e.x + Math.cos(a) * q, Z = e.z + Math.sin(a) * q; fx.glow.put(g, rnd() * .25, X, fx.h(X, Z) + 3.1, Z, 0, .3, 0, rr(.85, 1.15)); } }
export const HITS = {
  uicheon: (fx, e) => gore(fx, e, Q.navyStar, Q.navySlash, Q.navySpark), hopyo: (fx, e) => blown(fx, e, Q.navySpark, Q.darkPuff, Q.navyBurst), paewang(fx, e) { const n = few(e.n); for (let i = 0; i < 5 + n; i++) { const a = rnd() * TAU, q = e.r * rr(.6, 1), X = e.x + Math.cos(a) * q, Z = e.z + Math.sin(a) * q; fx.soft.put(i % 2 ? G.puff : Q.navyPuff, 0, X, fx.h(X, Z) + .6, Z, Math.cos(a) * 9, rr(1, 3), Math.sin(a) * 9, rr(.7, 1.1)); } scared(fx, e, G.dizzy, 2); fx.debris(e.x + rs(e.r * .6), e.y + 1.6, e.z + rs(e.r * .6), e.ux, e.uz, .5 + n * .25); },
  dokan: (fx, e) => gore(fx, e, Q.redStar, Q.redSlash, G.spark, .85), nodo: (fx, e) => blown(fx, e, G.spark, G.puff, Q.redBurst), maenghahu(fx, e) { const n = few(e.n); for (let i = 0; i < 2 + n * .5; i++) { const a = rnd() * TAU, q = e.r * rr(.3, .95), X = e.x + Math.cos(a) * q, Z = e.z + Math.sin(a) * q, Y = fx.h(X, Z); fx.glow.put(Q.redSlash, i * .02, X, Y + rr(1.3, 2.4), Z, 0, 0, 0, rr(.5, .75)); sparks(fx, G.spark, X, Y + 1.8, Z, 3, 11, 1, 8); fx.bleed(X, Y + 1.8, Z, Math.cos(a), Math.sin(a), 3); fx.debris(X, Y + 1.6, Z, Math.cos(a), Math.sin(a), .25 + n * .08); } },
  beongae: (fx, e) => gore(fx, e, Q.boltStar, Q.boltSlash, Q.boltSpark), yorae(fx, e) { scared(fx, e, Q.chill, 3); for (let i = 0; i < 8; i++) { const a = rnd() * TAU, q = e.r * Math.sqrt(rnd()), X = e.x + Math.cos(a) * q, Z = e.z + Math.sin(a) * q; fx.fire.put(Q.frost, rnd() * .3, X, fx.h(X, Z) + rr(1, 3.4), Z, rs(1), rr(-.4, .4), rs(1), rr(.8, 1.2)); } },
  sokkeul(fx, e) { const n = few(e.n); for (let i = 0; i < 4 + n; i++) { const a = rnd() * TAU, q = e.r * rr(.6, 1), X = e.x + Math.cos(a) * q, Z = e.z + Math.sin(a) * q; fx.soft.put(G.puff, 0, X, fx.h(X, Z) + .5, Z, -Math.cos(a) * 8, rr(.8, 2.4), -Math.sin(a) * 8, rr(.6, 1)); } if (n) fx.debris(e.x, e.y + 1.4, e.z, 0, 0, .2 + n * .12); }, gangdong(fx, e) { gore(fx, e, Q.waveStar, Q.waveSlash, G.spray, .9); geyser(fx, e.x + rs(e.r * .5), e.z + rs(e.r * .4), rr(.8, 1.2)); },
  saho(fx, e) { for (let i = 0; i < 3; i++) geyser(fx, e.x + rs(e.r), e.z + rs(e.r * .7), rr(.8, 1.2), i * .03); fx.debris(e.x, e.y + 1.4, e.z, e.ux, e.uz, .4); }, mabal: (fx, e) => blown(fx, e, G.spark),
};

// ───────── 소리: [이름, 크기, 늦춤(초)]
export const SND = {
  paewang: [['roar-wave', 1, 0], ['drum-big', .7, .05], ['banner', .6, .30], ['crowd-cheer', .7, .6]],
  nodo: [['cav-rush', 1, 0], ['roar-wave', .6, .05]], maenghahu: [['whirl', 1, 0], ['armor', .5, .06]], 
  mabal: [['gallop-by', 1, 0], ['cav-impact', .7, .35]], hochi: [['tiger', 1, 0], ['dash', .7, .04]], mechigi: [['dash', 1, 0]], chugyeok: [['gallop-by', 1, 0], ['dash', .6, .04]], saho: [['tiger', 1, 0], ['swing-big', .8, .04], ['arrow-fly', .7, .1]], 
};
export const SND_AT = {
  turn: { maenghahu: [['swing-big', .9, 0]] },
};
