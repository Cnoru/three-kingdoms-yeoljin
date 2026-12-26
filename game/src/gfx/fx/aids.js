// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 새로 짠 W(버티거나 우리 편을 돕기) 열 가지의 그림과 소리. 쓰는 법은 kits.js 머리말과 같다. 무장기마다 멀리서도 알아볼 큰 모양이 하나씩 있다:
//   몰이사냥 적장 머리 위의 늑대와 조여 드는 살촉 · 공성계 활짝 열린 성문과 고요한 둘레 · 노익장 빛으로 된 큰 활과 꿰뚫는 금빛 살 · 비장의 질주 뱃머리처럼 갈라지는 붉은 물살 · 망매지갈 매실 가지와 푸른 물결
//   발시담정 둘레에 돋은 핏빛 가시 · 팔백 결사대 한 사람마다의 흰 테와 불꽃 · 갑옷 벗기 튀어 나가는 갑옷 조각과 어깨에서 뿜는 김, 걸음마다 갈라지는 땅 · 결단의 칼 수평으로 그은 한 줄과 끊어진 쇠사슬 · 거문고 한 가락 거문고와 다섯 줄 물결
//   그림판 assets/fx/aids.webp(2048×1024: 성문, 거문고, 늑대, 뿔나팔, 갑옷 여덟 조각)와 foes.js의 것
// 이어지는 그림은 사건의 t0~t1, 곧 싸움의 상태와 꼭 같은 동안만 산다. 쓴 장수가 쓰러지면 먼저 걷힌다
import { F, R, TAU, V4, rnd, rr, rs, clamp01, smooth, easeOut } from './core.js';
import { like } from './bits.js';
import { G } from './matter.js';
import { CHEST, clods, ringDust, paint, sparks, fling, spot, span, push, lean, kit, cut } from './moves.js';
import { ringAt, foeAt, meAt } from './states.js';
import { OFF } from '../../battle/officers.js';
import { pics, card, pose, free, live, RECT, HAND } from './foes.js';

const ART = { gate: [8, 8, 908, 595], zither: [924, 8, 1931, 308], wolf: [924, 330, 1227, 680], horn: [1330, 330, 1710, 671] };
const MEN = 40, PATH = 16, STEPS = 9, TAG = 7.9;                       // TAG: 이름표 위쪽 끝의 높이(m)

export function define(P) {
  // 조여 드는 살촉(몰이사냥). uP=(안쪽 반지름, 살촉 수, 흐르는 때, 색띠)
  P.decal('w-herd', /* glsl */`void main(){ float r=length(vP),R=uP.x; if(r>R*2.2) discard; float N=uP.y,an=atan(vP.y,vP.x)+uSeed*TAU,id=floor(an/TAU*N+.5),a=an-id*TAU/N,n=texture(uNoise,vXZ*.2).r,ink=0.,fill=0.; for(int k=0;k<3;k++){ float u=fract(uP.z+float(k)/3.+.17*mod(id,2.)),c=mix(2.0,1.04,u)*R,s=mix(1.20,.85,u); vec2 q=vec2((r-c)/(R*.30*s),abs(a)*r/(R*.30*s)); float t=(q.x+1.)*.5,h=t*1.05,notch=.62+q.y*.42,fa=smoothstep(0.,.18,u)*smoothstep(1.,.86,u); ink=max(ink,smoothstep(h+.24,h+.05,q.y)*smoothstep(notch+.26,notch+.08,t)*smoothstep(-.14,.02,t)*fa); fill=max(fill,smoothstep(h,h-.12,q.y)*smoothstep(notch,notch-.10,t)*smoothstep(.02,.10,t)*fa); }
    float e=(r-R*.94)/.42,ring=smoothstep(1.,.75,abs(e))*brush(0.,an*R*.05,.5+e*.45); lay(ramp(uP.w,.05),max(ink,smoothstep(1.7,1.,abs(e)))*.85); lay(ramp(uP.w,.62+.3*n),ring); lay(ramp(uP.w,steps(.80+.35*(n-.3),5.,.4)),fill); L=ramp(uP.w,.86)*(fill*.42+ring*.24); show(fray(n,uOut)*uAlpha,vFog); }`,
  { order: 14.1, seg: [18, 18], n: 3 });

  // 늑대 뒤의 둥근 달: 작은 표식이 붐비는 싸움 위에서도 한눈에 보이게 한다. uP=(반지름, 세계의 높이, 뛰는 정도 0~1, 색띠)
  P.surf('w-moon', /* glsl */`vec3 surf(vec2 uv,float i){ UV=uv; return vec3(uPlace.x,uP.y,uPlace.y)+(uCamR*(uv.x*2.-1.)+uCamU*(uv.y*2.-1.))*uP.x*1.45; }`,
  /* glsl */`void main(){ vec2 q=(vUv*2.-1.)*1.45; float r=length(q),n=texture(uNoise,vUv*.8+uSeed).r,d=smoothstep(1.02,.95,r),ed=smoothstep(1.20,1.10,r)*smoothstep(.90,.98,r); lay(ramp(uP.w,.03),smoothstep(1.24,1.10,r)*.92); lay(ramp(uP.w,steps(.74+.22*(n-.4)+.12*q.y,6.,.4)),d); lay(ramp(uP.w,.98),ed*(1.-d)*.8); L=ramp(8.,.70)*smoothstep(1.45,.6,r)*(.10+.34*uP.z); show(fray(n,uOut)*uAlpha,vFog); }`,
  { order: 46, seg: [1, 1], n: 3, pull: 2.2 });

  // 고요한 둘레(공성계). uP=(반지름, 열린 정도 0~1, 뜻 없음, 색띠)
  P.decal('w-yard', /* glsl */`void main(){ float R=uP.x*uP.y,r=length(vP); if(r>R+1.2) discard; float an=atan(vP.y,vP.x),n=fbm(vXZ*.085+uAge*.008),in_=smoothstep(R,R*.35,r),e=(r-R+.9)/.9,edge=smoothstep(1.15,.8,abs(e))*brush(0.,an*R*.022+uSeed,.5+e*.42),w=abs(fract(r/max(R,.1)*3.-uAge*.16)-.5),rip=smoothstep(.055,.012,w)*smoothstep(R,R*.75,r)*smoothstep(2.,5.,r),cl=mark(5.,rot(vP/max(R,.1)*1.18,uAge*.05));
    lay(ramp(uP.w,.60),(.20+.20*n)*smoothstep(R,R-.8,r)); lay(ramp(uP.w,.10),smoothstep(1.9,1.1,abs(e))*.5); lay(ramp(uP.w,steps(.66+.36*(n-.4),5.,.4)),edge*.95); lay(ramp(uP.w,.90),rip*.42+cl*.30*in_); L=ramp(uP.w,.66)*(edge*.30+rip*.14+cl*.10+in_*.05); show(fray(n,uOut)*uAlpha,vFog); }`,
  { order: 13.4, seg: [36, 36], n: 3 });
  // 둘레에 낮게 선 안개 담. uP=(반지름, 높이, 뜻 없음, 색띠)
  P.surf('w-rim', /* glsl */`vec3 surf(vec2 uv,float i){ float a=uv.x*TAU,j=texture(uNoise,vec2(uv.x*3.+uSeed,uAge*.03)).r; UV=uv; return W(cos(a)*(uP.x-.4*uv.y),uv.y*uP.y*(.65+.8*j)-.05,sin(a)*(uP.x-.4*uv.y)); }`,
  /* glsl */`void main(){ vec2 fr=normalize(uCamF.xz),q=normalize(vW.xz-uPlace.xy); float far=smoothstep(-1.,.4,dot(q,fr)),n=texture(uNoise,vec2(vUv.x*TAU*uP.x*.05,vUv.y*.35-uAge*.10)+uSeed).r,m=texture(uNoise,vec2(vUv.x*TAU*uP.x*.13,vUv.y*.8-uAge*.18)).g,h=1.-vUv.y,a=h*h*(.35+.75*n)*mix(.42,.86,far),x=steps(.60+.4*(m-.5)+.2*h,5.,.4); lay(ramp(uP.w,x),a); lay(ramp(uP.w,.95),smoothstep(.72,.98,h)*.55*(.5+n)); L=ramp(uP.w,.66)*a*.22; show(fray(n,uOut)*uAlpha,vFog); }`,
  { order: 39.5, seg: [96, 2], n: 3, pull: .4, see: .5 });

  // 빛으로 된 큰 활(노익장). uPlace=(자리, 겨눈 쪽) uP=(활의 반높이, 배의 깊이, 세계에서 띄운 높이, 색띠) uQ=(시위를 당긴 정도 0~1, 빛, 시위의 떨림)
  P.surf('w-bow', /* glsl */`vec3 at(float s,float i){ float m=abs(s),H=uP.x,B=uP.y,k=s*.5+.5,x=B*(1.-pow(m,2.1))+B*.66*smoothstep(.60,1.,m),y=s*H*(1.-.06*m); if(i>.5){ x=mix(-uQ.x*B*1.25,B*.66,m)+uQ.z*sin(uAge*70.)*(1.-m)*.35; y=s*H*.94; } if(i>1.5){ x=mix(-uQ.x*B*1.25,B*1.55,k); y=0.; } return vec3(uPlace.x+uPlace.z*x,gy(uPlace.xy)+uP.z+y,uPlace.y+uPlace.w*x); }
    vec3 surf(vec2 uv,float i){ float s=uv.x*2.-1.; vec3 p=at(s,i),t=at(min(s+.02,1.),i)-at(max(s-.02,-1.),i); UV=uv; float m=abs(s),w=i<.5?uP.x*(.074-.044*m+.030*smoothstep(.10,.02,m)):.07; if(i>1.5) w=(.13+.34*smoothstep(.80,.86,uv.x)*(1.-uv.x)*7.)*smoothstep(.05,.25,uQ.x); return rib(p,t,uv.y,w); }`,
  /* glsl */`void main(){ float m=abs(vUv.x*2.-1.),y=vUv.y*2.-1.,a=abs(y),n=texture(uNoise,vec2(vUv.x*4.,vUv.y*.5)+uSeed).r,o=fray(n,uOut); if(vI>.5){ lay(vec3(1.,.96,.80),smoothstep(1.,.4,a)*.95); L=ramp(uP.w,.72)*smoothstep(1.,.0,a)*uQ.y; D*=o; L*=o; show(uAlpha,vFog); return; }
    float b=brush(0.,vUv.x*1.3+uSeed,vUv.y),bd=smoothstep(.10,.06,abs(fract(m*4.+.1)-.5)),x=steps(.40+.34*(1.-a)+.24*(b-.6)+.10*y,6.,.4); vec3 c=mix(ramp(uP.w,x),ramp(R_GOLD,.30+.5*(1.-a)),bd*.75); lay(ramp(uP.w,.04),smoothstep(1.,.92,a)*.94); lay(c,smoothstep(.86,.74,a)); lay(vec3(1.,.97,.82),smoothstep(.30,.05,abs(y+.28))*.8*(1.-m*.6)); L=ramp(uP.w,.66)*smoothstep(1.,.1,a)*(.28+uQ.y*.7); D*=o; L*=o; show(uAlpha,vFog); }`.replace('R_GOLD', R.gold + '.'),
  { order: 45, seg: [56, 1], inst: 3, n: 4, pull: 1.6, see: .34 });
  // 화살이 지난 금빛 한 줄. uPlace=(시작, 끝) uQ=(두 높이, 두 끝의 반폭) uP=(머리 0~1, 꼬리 0~1, 길이 m, 색띠)
  P.surf('w-ray', /* glsl */`vec3 surf(vec2 uv,float i){ float k=mix(uP.y,uP.x,uv.x); vec2 p=mix(uPlace.xy,uPlace.zw,k),d=uPlace.zw-uPlace.xy; UV=vec2(uv.x,uv.y); float w=mix(uQ.z,uQ.w,uv.x)*smoothstep(0.,.10,uv.x)*(uv.x>.93?mix(1.,.05,(uv.x-.93)/.07):1.); return rib(vec3(p.x,mix(uQ.x,uQ.y,k),p.y),vec3(d.x,uQ.y-uQ.x,d.y),uv.y,w*(i<.5?1.8:1.)); }`,
  /* glsl */`void main(){ float y=abs(vUv.y*2.-1.),q=vUv.x*uP.z*(uP.x-uP.y),m=brush(2.,q*.03-uAge*1.4+uSeed,vUv.y),n=texture(uNoise,vec2(q*.05,vUv.y)+uSeed).r,o=fray(n*.7+vUv.x*.3,uOut); if(vI<.5){ put(ramp(uP.w,.03),smoothstep(1.,.3,y)*.42*o*uAlpha*vUv.x,0.,vFog); return; } float b=smoothstep(1.,.75,y)*mix(m,1.,vUv.x); lay(ramp(uP.w,steps(.36+.5*(1.-y)+.2*(m-.4),6.,.4)),b); lay(vec3(1.,.97,.82),smoothstep(.45,.1,y)*smoothstep(.2,.8,vUv.x)); L=ramp(uP.w,.66)*b*(.25+.7*vUv.x); D*=o; L*=o; show(uAlpha,vFog); }`,
  { order: 42.5, seg: [40, 1], inst: 2, n: 8, pull: 1.6 });

  // 갈라지는 붉은 물살(비장의 질주): 지나온 길을 따라 뒤로 갈수록 벌어진다. uPath[0] 가장 오래된 자리 … [15] 말발굽. uP=(말 앞의 반폭, 벌어지는 배수, 길이 m, 색띠) uQ=(세기)
  P.surf('w-wake', /* glsl */`uniform vec4 uPath[${PATH}]; vec2 pt(float s){ s=clamp(s,0.,${PATH - 1}.); int i=int(min(floor(s),${PATH - 2}.)); float f=s-float(i); vec2 a=uPath[max(i-1,0)].xy,b=uPath[i].xy,c=uPath[i+1].xy,d=uPath[min(i+2,${PATH - 1})].xy; return .5*(2.*b+(c-a)*f+(2.*a-5.*b+4.*c-d)*f*f+(3.*b-a-3.*c+d)*f*f*f); }
    float dd(float s){ s=clamp(s,0.,${PATH - 1}.); int i=int(min(floor(s),${PATH - 2}.)); return mix(uPath[i].z,uPath[i+1].z,s-float(i)); }
    vec3 surf(vec2 uv,float i){ float E=${PATH - 1}.,wall=step(.5,i),sd=i<1.5?-1.:1.,s=(wall>.5?min(uv.x/.84,1.):uv.x)*E,fr=max(uv.x-.84,0.)/.16*PI*.5,g=clamp(dd(s)/uP.z,0.,1.); vec2 p=pt(s),t=normalize(pt(s+.3)-pt(s-.3)+uBox.xy*.02),n=vec2(-t.y,t.x),c=p+n*(uv.y*2.-1.)*uP.x*(.66+.50*g); float h=0.; UV=uv; K=1.+g;
      if(wall>.5){ float cs=cos(fr),sn=sin(fr); vec2 o=normalize(n*sd*cs+uBox.xy*sn); h=uP.y*pow(max(1.-g,0.),.70)*(1.-.34*sn); c=p+n*sd*uP.x*(.46+.86*pow(g,.8))*cs+uBox.xy*2.2*sn+o*uv.y*uv.y*h*.62; } return vec3(c.x,gy(c)+(wall>.5?uv.y*h-.12:.12),c.y); }`,
  /* glsl */`void main(){ float g=vK-1.,y=vUv.y,m=g*uP.z,row=uP.w,n=texture(uNoise,vW.xz*.11+uSeed).r,o=fray(n,uOut)*uQ.x*(1.-smoothstep(uQ.y*.45,uQ.y,g+(n-.5)*.16)); if(vI<.5){ float b=brush(2.,m*.045+uSeed,y),d=brush(1.,m*.060+.4+uSeed,y),e=smoothstep(1.,.62,abs(y*2.-1.)+(d-.5)*.55); lay(ramp(row,.05),e*.40); lay(ramp(row,steps(.30+.36*b,6.,.4)),e*smoothstep(.22,.60,max(b,d*.85))*.82); L=ramp(row,.62)*e*b*.10; }
    else { float u=m*.050-y*.17+uAge*1.5+vI*.37,tg=brush(6.,u,clamp(y*.90+.05,0.,1.)),w=brush(0.,u*.9,y),a=smoothstep(.16,.46,tg)*smoothstep(1.,.90,y); lay(ramp(row,.04),smoothstep(.02,.22,tg)*smoothstep(1.,.92,y)*.88); lay(ramp(row,steps(.24+.50*y+.34*(w-.5),6.,.42)),a); lay(vec3(1.,.88,.82),a*smoothstep(.48,.92,y+(tg-.5)*.4)*.85); L=ramp(row,.64)*a*(.16+.36*y); } D*=o; L*=o; show(uAlpha,vFog); }`,
  { order: 38.6, seg: [64, 8], inst: 3, n: 3, pull: .8, see: .45, uniforms: () => ({ uPath: { value: Array.from({ length: PATH }, () => V4()) } }) });

  // 핏빛 가시(발시담정). uP=(둘레 반지름, 가시의 반길이, 돋은 정도 0~1, 색띠) uQ=(가시 수, 도는 각, 빛)
  P.surf('w-thorns', /* glsl */`vec3 surf(vec2 uv,float i){ float N=uQ.x; K=step(i,N-.5); float od=floor((i+1.)*.5)*(mod(i,2.)<.5?1.:-1.),a=od*TAU/N+uQ.y,j=h11(i*3.1+uSeed*7.); vec2 b=normalize(uCamF.xz),r=normalize(uCamR.xz),d=b*cos(a)+r*sin(a); vec3 ax=normalize(vec3(d.x,.34+.22*j,d.y)),c=vec3(uPlace.x,gy(uPlace.xy)+1.5+.5*j,uPlace.y)+ax*(uP.x+uP.y*uP.z),V=normalize(c-cameraPosition),e=ax-V*dot(ax,V); float l=length(e); e=e/max(l,.05); vec3 q=cross(e,V)*(dot(e,uCamR)<0.?-1.:1.); vec2 z=(uv*2.-1.)*vec2(uP.y*uP.z*mix(.5,1.,l),uP.y*.17); UV=vec2(mix(1460.,2040.,uv.x)/2048.,1.-mix(399.,330.,uv.y)/1024.); return c+e*z.x+q*z.y; }`,
  /* glsl */`void main(){ vec4 t=texture(uMap,vUv); float a=smoothstep(.04,.6,t.a),l=max(t.r,max(t.g,t.b)),near=textureLod(uMap,vUv,2.5).a,n=texture(uNoise,vUv*vec2(9.,11.)+vI*.31).r,o=fray(n,uOut); lay(ramp(uP.w,.03),smoothstep(.08,.6,near)*.6); lay(t.rgb*1.35+ramp(uP.w,.5)*l*.35,a); L=(ramp(uP.w,.62)*near*.25+ramp(uP.w,.75)*l*a*.45)*uQ.z; D*=o; L*=o; show(uAlpha,vFog); }`,
  { order: 44.8, seg: [1, 1], inst: 14, n: 3, pull: 1.6, uniforms: () => ({ uMap: { value: null } }) });

  // 결사대 한 사람마다의 흰 테와 어깨 위의 불꽃(팔백 결사대). uBand[i]=(x, 땅의 높이, z, 켜진 정도) uP=(테의 반지름, 불꽃의 키, 뜻 없음, 색띠)
  P.surf('w-oath', /* glsl */`uniform vec4 uBand[${MEN}]; vec3 surf(vec2 uv,float i){ int m=int(mod(i,${MEN}.)); vec4 q=uBand[m]; K=q.w; UV=uv; vec2 p=q.xz+(uv*2.-1.)*uP.x*1.25; vec3 up=normalize(vec3(0.,1.,0.)+uCamU*.4),o=vec3(p.x,gy(p)+.13,p.y); if(i>=${MEN}.) o=q.xyz+vec3(0.,1.62,0.)+uCamR*(uv.x*2.-1.)*uP.y*.46+up*uv.y*uP.y; return o; }`,
  /* glsl */`void main(){ vec2 q=vUv*2.-1.; float on=1.,row=uP.w; if(vI<${MEN}.){ float r=length(q)*1.25,b=brush(1.,atan(q.y,q.x)*.4+vI*.13,.5+(r-.86)/.42),d=abs(r-.86); if(r>1.24) discard; lay(ramp(row,.04),smoothstep(.27,.17,d)*.85); lay(ramp(row,.95),smoothstep(.17,.09,d)*(.65+.35*b)); L=ramp(row,.75)*(smoothstep(.17,.03,d)*.45+smoothstep(1.,.2,r)*.10); show((1.-uOut)*uAlpha,vFog); return; }
    float y=vUv.y,x=q.x,w0=texture(uNoise,vec2(vI*.17,y*.55-uAge*1.5)).r-.5,w1=texture(uNoise,vec2(x*.4+vI*.29,y*.9-uAge*2.3)).g-.5,X=x+w0*1.1*y,w=.62*pow(max(1.-y,0.),.62)*smoothstep(0.,.16,y)+w1*.35*y,e=abs(X)/max(w,.02),f=smoothstep(1.05,.80,e)*smoothstep(1.,.90,y),band=smoothstep(.055,.030,abs(y-.10-.05*sin(x*5.-uAge*11.+vI)*max(x,0.)))*step(-.42,x)*smoothstep(.99,.80,x),bi=smoothstep(.085,.055,abs(y-.10-.05*sin(x*5.-uAge*11.+vI)*max(x,0.)))*step(-.47,x)*smoothstep(1.,.84,x);
    lay(ramp(row,.05),smoothstep(1.5,1.0,e)*smoothstep(1.,.86,y)*.55); lay(ramp(8.,steps(.34+.50*(1.-e)-.22*y,6.,.42)),f); lay(ramp(row,.92),smoothstep(.52,.20,e)*f*(1.-y)*.80); lay(INK,bi*.9); lay(vec3(1.,.99,.95),band); L=ramp(8.,.62)*f*(.12+.30*(1.-e)); show((1.-uOut)*uAlpha,vFog); }`,
  { order: 44.2, seg: [6, 6], inst: MEN * 2, n: 2, pull: 1.0, uniforms: () => ({ uBand: { value: Array.from({ length: MEN }, () => V4()) } }) });

  // 튀어 나가는 갑옷 조각(갑옷 벗기). uP=(퍼지는 거리, 조각의 반키, 솟는 높이, 색띠). 땅에 떨어져 잠깐 놓였다가 빛으로 흩어진다
  P.surf('w-plates', /* glsl */`vec4 pl(float s){ return s<.5?vec4(8.,703.,248.,1013.):s<1.5?vec4(262.,708.,502.,1008.):s<2.5?vec4(516.,700.,756.,1016.):s<3.5?vec4(780.,700.,1000.,1016.):s<4.5?vec4(1024.,703.,1264.,1014.):s<5.5?vec4(1278.,721.,1518.,996.):s<6.5?vec4(1532.,743.,1772.,974.):vec4(1786.,738.,2026.,979.); }
    vec3 surf(vec2 uv,float i){ vec4 R=pl(i); float j=h11(i*4.7+uSeed*6.),a=i/8.*TAU+j*.5+uSeed*3.,T=.62+.16*j,t=min(uAge/T,1.),k=1.-pow(1.-t,1.7),r=(.6+uP.x*(.75+.4*j))*k,h=uP.z*(1.+.5*j)*4.*t*(1.-t)+mix(2.2,uP.y*.80,t),sp=(1.-t)*(5.+4.*j)*(mod(i,2.)<.5?1.:-1.)+(j-.5)*1.1; vec2 g=uPlace.xy+vec2(cos(a),sin(a))*r,z=rot((uv*2.-1.)*vec2((R.z-R.x)/(R.w-R.y),1.)*uP.y*(i<.5?1.25:1.),sp); vec3 up=normalize(vec3(0.,1.,0.)+uCamU*.7); UV=vec2(mix(R.x,R.z,uv.x)/2048.,1.-mix(R.w,R.y,uv.y)/1024.); return vec3(g.x,gy(g)+h+uOut*1.8,g.y)+uCamR*z.x+up*z.y; }`,
  /* glsl */`void main(){ vec4 t=texture(uMap,vUv); float a=smoothstep(.04,.62,t.a),l=max(t.r,max(t.g,t.b)),near=textureLod(uMap,vUv,3.).a,n=texture(uNoise,vUv*vec2(11.,6.)+vI*.23).r,f=smoothstep(.60,.05,uAge),k=uOut,o; o=1.-smoothstep(n*.45,n*.45+.55,k); lay(ramp(uP.w,.02),smoothstep(.04,.34,near)*.70*(1.-k)); lay(ramp(15.,.90),smoothstep(.20,.52,near)*o); lay(mix(t.rgb*1.7,ramp(15.,.35+.75*l),clamp(.30+f*.5+k*.6,0.,1.)),a*o); L=ramp(15.,.70)*(near*(.22+.6*f)+l*a*(.20+.5*f)+a*k*.5)*o; show(uAlpha,vFog); }`,
  { order: 45.5, seg: [1, 1], inst: 8, n: 3, pull: 1.6, uniforms: () => ({ uMap: { value: null } }) });
  // 발밑과 칼끝에서 갈라지는 땅(갑옷 벗기). uStep[i]=(x, z, 생긴 때, 반지름) uP=(남아 있는 초, 틈의 불빛, 뜻 없음, 색띠)
  P.surf('w-tread', /* glsl */`uniform vec4 uStep[${STEPS}]; vec3 surf(vec2 uv,float i){ vec4 q=uStep[int(i)]; float a=uAge-q.z,k=a/uP.x; K=step(.01,q.w)*step(0.,a)*step(k,1.)*(1.+clamp(k,0.,1.)); vec2 p=q.xy+(uv*2.-1.)*q.w*1.1; UV=uv; return vec3(p.x,gy(p)+.09,p.y); }`,
  /* glsl */`void main(){ float k=vK-1.,s=h11(vI*3.7+floor(uSeed*50.)); vec2 q=rot((vUv*2.-1.)*1.1,s*TAU); float r=length(q),n=texture(uNoise,vW.xz*.23).r,g=.35+.70*(1.-pow(1.-min(k*11.,1.),3.)),m=mark(0.,q*.97),ed=smoothstep(g*1.05,g*.80,r+(n-.5)*.30),f=1.-smoothstep(.50,1.,k); vec2 c=cracks(m)*ed; float lip=smoothstep(.47,.60,mark(0.,q*.97-vec2(.07,.085)))*ed*(1.-c.x),hot=uP.y*exp(-k*4.2),d=smoothstep(.60,.96,m)*ed;
    lay(soil(.20),smoothstep(1.,.30,r+(n-.5)*.6)*.62*f); lay(ramp(11.,.04),c.y*.80*f); lay(soil(.88),lip*.90*f); lay(soil(.05),c.x*f); lay(ramp(uP.w,steps(.34+.5*d,6.,.4)),smoothstep(.05,.30,d)*min(hot*1.2,1.)*f); L=ramp(uP.w,.52)*(d*.42+c.y*.16)*hot*f; show(uAlpha*(1.-uOut),vFog); }`,
  { order: 13.2, seg: [7, 7], inst: STEPS, n: 3, pull: .35, uniforms: () => ({ uStep: { value: Array.from({ length: STEPS }, () => V4()) } }) });

  // 끊어져 튀는 쇠사슬(결단의 칼). uP=(퍼진 넓이, 토막의 반폭, 솟는 높이, 토막 수)
  P.surf('w-snap', /* glsl */`vec3 surf(vec2 uv,float i){ K=step(i,uP.w-.5); float j=h11(i*4.1+uSeed*6.),g=h11(i*7.7+uSeed*3.),a=i*2.4+uSeed*6.,T=.55+.35*j,t=min(max(uAge-g*.14,0.)/T,1.),r=uP.x*sqrt((i+.5)/uP.w)+3.4*t,h=uP.z*(.7+.8*j)*4.*t*(1.-t)+mix(1.9,.35,t),sp=(j-.5)*2.+t*(7.+6.*g)*(mod(i,2.)<.5?1.:-1.); vec2 q=uPlace.xy+vec2(cos(a),sin(a))*r,z=rot((uv*2.-1.)*vec2(${(5.72 / 4 * 1.5).toFixed(3)},1.)*uP.y,sp); UV=vec2((uv.x*1.5+floor(j*4.))*.25,uv.y); return vec3(q.x,gy(q)+h,q.y)+uCamR*z.x+uCamU*z.y; }`,
  /* glsl */`void main(){ vec4 t=texture(uMap,vUv); float l=max(t.r,max(t.g,t.b)),a=smoothstep(.10,.60,t.a),n=texture(uNoise,vUv*vec2(3.,2.)+vI*.3).r,o=fray(n,uOut),f=smoothstep(.40,0.,uAge); lay(mix(t.rgb*1.75+ramp(9.,.55)*l*.35,ramp(9.,.95),f*l+uOut*.6),a*o); L=ramp(9.,.72)*l*a*o*(.25+1.2*f+uOut); show(uAlpha,vFog); }`,
  { order: 45.6, seg: [1, 1], inst: 26, n: 3, pull: 1.4, uniforms: () => ({ uMap: { value: null } }) });

  // 맑은 물빛 테(결단의 칼이 이어지는 동안 우리 장수의 발밑). uP=(반지름, 그어진 정도 0~1, 세기, 색띠)
  P.decal('w-clear', /* glsl */`void main(){ float R=uP.x,r=length(vP); if(r>R*1.3) discard; float an=atan(vP.y,vP.x),g=smoothstep(uP.y*PI*1.05,uP.y*PI*1.05-.2,abs(an)),n=texture(uNoise,vXZ*.2+uAge*.05).r,d=abs(r-R),d2=abs(r-R*.80); lay(ramp(uP.w,.60),smoothstep(R,R*.4,r)*.12*g); lay(ramp(uP.w,.05),smoothstep(.34,.20,d)*.7*g); lay(ramp(uP.w,.90+.1*n),smoothstep(.20,.11,d)*g); lay(ramp(uP.w,.80),smoothstep(.09,.04,d2)*.8*g); L=ramp(uP.w,.68)*(smoothstep(.5,.0,d)*.40+smoothstep(R,0.,r)*.06)*g*uP.z; show(fray(n,uOut)*uAlpha,vFog); }`,
  { order: 14.4, seg: [10, 10], n: 6 });

  // 다섯 줄이 나란히 퍼지는 가락(거문고). uP=(반지름, 세기 0~1, 첫 가락의 지난 시간, 색띠)
  P.decal('w-tune', /* glsl */`void main(){ float R=uP.x,r=length(vP); if(r>R+.6) discard; float an=atan(vP.y,vP.x),n=texture(uNoise,vXZ*.13).r,c=0.,ink=0.,gl=0.; for(int k=0;k<3;k++){ float u=(uP.z-float(k)*.42)/1.25; if(u<0.) continue; u=fract(u*step(u,1.)+step(1.,u)*(uP.z*.32+float(k)/3.)); float f=R*(1.-pow(1.-u,1.6)),fa=smoothstep(0.,.10,u)*smoothstep(1.,.80,u); for(int j=0;j<5;j++){ float q=f-float(j)*.62-.16*sin(an*9.+float(j)*1.3+uAge*13.)*(1.-u),d=abs(r-q); if(q<.4) continue; ink=max(ink,smoothstep(.27,.15,d)*fa); c=max(c,smoothstep(.13,.06,d)*fa); gl=max(gl,smoothstep(.9,.0,d)*fa); } }
    float in_=smoothstep(R,R*.2,r),e=(r-R+.35)/.35,ed=smoothstep(1.3,.7,abs(e))*brush(1.,an*R*.03,.5+e*.4); lay(ramp(uP.w,.55),in_*.14*(.6+n)*uP.y+gl*.16); lay(ramp(uP.w,.10),ink*.62*uP.y); lay(ramp(uP.w,.93),c*uP.y); lay(ramp(uP.w,.74),ed*.75); L=ramp(uP.w,.66)*(c*.55+gl*.16+ed*.2)*uP.y; show(fray(n,uOut)*uAlpha,vFog); }`,
  { order: 13.5, seg: [30, 30], n: 3 });
}

// ───────── 손놀림
const T0 = {}, bits = () => T0.on ? T0 : Object.assign(T0, { on: 1,
  streak: like(G.dash, { row: R.blue, s0: .42, s1: .06, life: .34, stretch: .07 }), red: like(G.dash, { row: R.blood, s0: .55, s1: .06, life: .36, stretch: .08, v1: .62 }), redPuff: like(G.puff, { row: R.blood, v0: .78, v1: .42, alpha: .38, add: .08, s0: 1.1, s1: 3.2, life: .6 }), gold: like(G.dash, { row: R.sun, s0: .5, s1: .06, life: .4, stretch: .08 }), drop: like(G.drop, { row: R.water, v0: .95, s0: .4, s1: .25, life: .7 }), steam: like(G.puff, { row: R.pale, v0: .95, v1: .8, alpha: .22, s0: .8, s1: 2.6, life: .9 }), ember: like(G.dash, { row: R.blood, s0: .32, s1: .05, life: .7, stretch: .04 }), hot: like(G.puff, { row: R.steel, lit: 0, v0: 1.02, v1: .95, alpha: .86, add: .06, s0: 1.0, s1: 3.4, life: .66, drag: 2.5, grav: -.6, wind: .25, erode: .84, fin: .02 }), hotRed: like(G.puff, { row: R.blood, lit: 0, v0: .98, v1: .92, alpha: .70, add: .08, s0: .8, s1: 2.2, life: .46, drag: 2.5, grav: -.6, wind: .25, erode: .84, fin: .02 }),
});
// 상태와 함께 사는 그림: D초가 지나거나 쓴 장수가 쓰러지면 fade초 동안 걷힌다. step(t, dt, 걷힌 정도, 아직 살아 있나)
function keep(fx, e, parts, D, fade, step, { foe = false, done } = {}) { let end = null, S = null; S = fx.run(parts, D + fade + .15, (t, dt) => { if (end === null && (t >= D || S?.stop || !live(fx, e.team, e.o) || foe && !live(fx, 1 - e.team, e.foe))) { end = t; done?.(t); } const out = end === null ? 0 : clamp01((t - end) / fade); step(t, dt, out, end === null); if (out >= 1 && S) S.life = 0; }); return S; }
const men = (fx, team, n, fn) => { const r = fx.round; if (!r?.x) return; for (let q = 0, k = 0; q < n * 8 && k < n; q++) { const i = rnd() * r.n | 0; if (r.team[i] !== (team ? 1 : 0) || !(r.hp[i] > 0) || r.st[i] > 5) continue; k++; fn(r.x[i] + fx.ox, r.z[i], i); } };      // 우리 병사 가운데 아무나 n명
const none = () => {};

export const CAST = {}, HITS = {}, SND = {}, SND_AT = { self: {}, ward: {}, prey: {}, haste: {}, band: {}, cleanse: {}, sleep: {}, thorn: {}, shield: {} }, ON = { self: {}, ward: {}, prey: {}, haste: {}, band: {}, cleanse: {}, sleep: {}, thorn: {} };

// ───────── 몰이사냥(말 탄 장수들, 쇠빛): 뿔나팔이 울리면 적장 머리 위에 늑대가 뜨고, 땅의 살촉이 그를 향해 조여 든다. 불려 간 병사의 뒤에는 흙먼지가 인다
CAST.gareugi = (fx, c) => free(() => {
  const T = paint(R.steel), h = card(fx, ART.horn, pics.aids), k = kit(c.id, c.stage, c.size), r = k?.shape.R || 30, y = fx.h(c.x, c.z); for (let i = 0; i < 3; i++) ringAt(fx, c.x, c.z, r, 1.1 - i * .25, R.steel, { life: .85, wait: i * .13, pow: 1.5, from: .12 }); ringDust(fx, c.x, c.z, 1.5, 12, 11);
  if (h) fx.run([h], 1.0, t => { const w = spot(fx, c.team, c.off, c.x, c.z), q = F.uCamR.value, s = c.dx * q.x + c.dz * q.z < 0 ? -1 : 1; pose(h, w.x + q.x * s * 2.4, w.y + 6.3, w.z + q.z * s * 2.4, q.x * s, q.y * s, q.z * s, 2.5 * (.7 + .3 * easeOut(clamp01(t / .12), 2)) * (1 + .04 * Math.sin(t * 42) * (t < .6 ? 1 : 0)), R.steel, { turn: .08, glow: .7, ink: .8 }).t(t, smooth(.68, .98, t)); });
  for (let i = 0; i < 3; i++) fx.later(i * .13, () => fx.glow.put(T.hoop, 0, c.x + c.dx * 5, y + 7.4, c.z + c.dz * 5, 0, 0, 0, .8 + i * .4));
});
ON.prey.gareugi = (fx, e) => free(() => {
  const T = paint(R.steel), D = span(e), g = fx.piece('w-herd'), w = card(fx, ART.wolf, pics.aids, 'w-stuck'), moon = fx.piece('w-moon'), f0 = foeAt(fx, e), big = (e.stage || 1) > 1 ? 1.16 : 1, L = e.men || []; let m = 0; fx.glow.put(T.star, 0, f0.x, f0.y + TAG + 1.3, f0.z, 0, 0, 0, 1.4);
  // 늑대는 이름표(땅에서 4.4~7.6m)의 바로 위에 작게(키 2.5m) 뜬다
  keep(fx, e, w ? [g, moon, w] : [g, moon], D, .5, (t, dt, out, on) => {
    const f = foeAt(fx, e), q = F.uCamR.value, r = 4.6 * big; g.at(f.x, f.z, 1, 0, 0, 0, r * 2.2, r * 2.2); g.t(t, out).P(r, 8, t * .85, R.steel);
    const hop = Math.exp(-t * 11), Y = f.y + TAG + 1.35 + 3 * hop, sz = 1.25 * (1 + .9 * Math.exp(-t * 13)); moon.at(f.x, f.z); moon.t(t, out).P(sz, Y, .5 + .5 * Math.sin(t * 7.4), R.steel); moon.u.uAlpha.value = smooth(0, .08, t);
    if (w) { pose(w, f.x - q.x * .06, Y - .05, f.z - q.z * .06, q.x, q.y, q.z, sz * .84, R.night, { glow: .35, ink: .95 }).t(t, out); w.u.uAlpha.value = smooth(0, .08, t); }
    const o = fx.round; if (dt > 0 && on && o?.x && L.length) for (m += dt * Math.min(110, L.length * 2.6); m >= 1; m--) { const i = L[rnd() * L.length | 0]; if (!(o.hp[i] > 0)) continue; const x = o.x[i] + fx.ox, z = o.z[i], d = Math.hypot(f.x - x, f.z - z) || 1, ux = (f.x - x) / d, uz = (f.z - z) / d; if (d < 5) continue; fx.soft.put(G.puff, 0, x - ux * .9, fx.h(x, z) + .3, z - uz * .9, -ux * 3 + rs(1), rr(.8, 2), -uz * 3 + rs(1), rr(.5, .8)); if (rnd() < .5) fx.glow.put(T.dash, 0, x - ux, fx.h(x, z) + rr(.6, 1.6), z - uz, ux * rr(12, 20), 0, uz * rr(12, 20), rr(.7, 1)); }
  }, { foe: true });
});

// ───────── 공성계(제갈량, 넋빛): 등 뒤에 성문이 활짝 열려 있고 둘레는 고요하다. 적병은 그 가장자리에서 멈춘다
CAST.gongseong = none;
ON.ward.gongseong = (fx, e) => free(() => {
  const T = paint(R.spirit), D = span(e), r = e.r || kit(e.skill, e.stage, e.size)?.shape.r || 20, x = e.x, z = e.z, y = fx.h(x, z), g = fx.piece('w-yard'), m = fx.piece('w-rim'), p = card(fx, ART.gate, pics.aids), b = F.uCamF.value, l = Math.hypot(b.x, b.z) || 1, bx = b.x / l, bz = b.z / l, half = r * .36; let n = 0; g.at(x, z, 1, 0, 0, 0, r + 1.2, r + 1.2); m.at(x, z);
  fx.glow.put(T.star, 0, x, y + 3, z, 0, 0, 0, 1.6);
  keep(fx, e, p ? [g, m, p] : [g, m], D, .7, (t, dt, out, on) => {
    const up = easeOut(clamp01(t / .45), 2.4); g.t(t, out).P(r, up, 0, R.spirit); m.t(t, out).P(r * up, 2.3, 0, R.spirit); m.u.uAlpha.value = .9;
    if (p) { const q = F.uCamR.value, X = x + bx * r * .52, Z = z + bz * r * .52, h = half * p.hw; pose(p, X, fx.h(X, Z) + h * (.35 + .62 * up), Z, q.x, q.y, q.z, half, R.spirit, { glow: .8, tint: .52, ink: .35 }).t(t, out); p.u.uAlpha.value = .92 * smooth(0, .35, t); }
    if (dt > 0 && on) for (n += dt * 14; n >= 1; n--) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * r * .9, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; fx.glow.put(T.mote, 0, X, fx.h(X, Z) + rr(.3, 1.4), Z, rs(.4), rr(.5, 1.5), rs(.4), rr(.8, 1.4)); if (rnd() < .3) fx.soft.put(bits().steam, 0, x + Math.cos(a) * r * .97, fx.h(X, Z) + .5, z + Math.sin(a) * r * .97, -Math.sin(a) * 1.2, .4, Math.cos(a) * 1.2, rr(1, 1.5)); }
  });
});

// ───────── 노익장(황충, 햇빛): 빛으로 된 큰 활이 등 뒤에 선다. 그동안 제 화살은 금빛 줄을 남기고, 꽂힌 자리 너머까지 꿰뚫고 나간다
CAST.noik = none;
ON.self.noik = (fx, e) => free(() => {
  const T = paint(R.sun), B = bits(), D = span(e), p = fx.piece('w-bow'), k = kit(e.skill, e.stage, e.size), big = (e.stage || 1) > 1 ? 1.14 : 1, seen = new WeakSet(), w0 = meAt(fx, e); let draw = 0, hum = 0, lit = 1, dx = (e.team ? -1 : 1), dz = 0; fx.glow.put(T.star, 0, w0.x, w0.y + 4, w0.z, 0, 0, 0, 2.2); fx.glow.put(T.glow, 0, w0.x, w0.y + 3, w0.z, 0, 0, 0, 1.5); ringAt(fx, w0.x, w0.z, 5.4, .7, R.sun, { life: .6 }); ringDust(fx, w0.x, w0.z, 1.2, 12, 11); for (const a of fx.round?.shafts || []) seen.add(a);
  keep(fx, e, [p], D, .55, (t, dt, out, on) => {
    const w = meAt(fx, e), o = fx.round?.off?.[e.team]?.[e.o || 0]; if (o) { const l = Math.hypot(o.fx, o.fz) || 1, q = Math.min(1, dt * 9); dx += (o.fx / l - dx) * q; dz += (o.fz / l - dz) * q; } const l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
    if (on && dt > 0) for (const a of fx.round?.shafts || []) if (a.o === o && !seen.has(a)) { seen.add(a); bolt(fx, a, k, big); draw = 0; hum = 1; lit = 1; }
    const T1 = fx.round?.tick ?? 0; if (o && o.looseT > T1) draw += (1 - draw) * Math.min(1, dt * 14); hum *= Math.exp(-dt * 7); lit *= Math.exp(-dt * 2.6); const up = easeOut(clamp01(t / .22), 2.2); p.at(w.x + ux * 1.3, w.z + uz * 1.3, ux, uz); p.t(t, out).P(4.3 * big * up, 2.1 * big, 5.0 * big, R.sun).Q(draw, .35 + .9 * lit, hum); p.u.uAlpha.value = .72 + .28 * Math.max(lit, 1 - smooth(.6, 1.3, t));
    if (on && rnd() < dt * 12) fx.glow.put(T.mote, 0, w.x + rs(1.6), w.y + rr(.5, 5), w.z + rs(1), 0, rr(1, 3), 0, rr(.8, 1.3));
  });
});
function bolt(fx, a, k, big) {
  const T = paint(R.sun), B = bits(), D = Math.max(.08, (a.t1 - (fx.round?.tick ?? a.t1)) / 30), x0 = a.x + fx.ox, z0 = a.z, x1 = a.tx + fx.ox, z1 = a.tz, L = Math.hypot(x1 - x0, z1 - z0) || 1, far = OFF.bowL * (1 + (k?.bore || 3) * OFF.bore[1]), y0 = fx.h(x0, z0) + HAND + .1, y1 = fx.h(x1, z1) + 1.7, X = x1 + a.dx * far, Z = z1 + a.dz * far, W = L + far;      // 꿰뚫는 길이는 계산(officers.js의 land)과 같다
  free(() => { const p = fx.piece('w-ray'); let n = 0, hit = false; fx.glow.put(T.star, 0, x0 + a.dx * 2, y0, z0 + a.dz * 2, 0, 0, 0, 1.2); p.u.uPlace.value.set(x0 + a.dx * 1.6, z0 + a.dz * 1.6, X, Z);
    fx.run([p], D + .78, (t, dt) => { const u = t < D ? t / D * (L / W) : L / W + (1 - L / W) * easeOut(clamp01((t - D) / .16), 2); p.t(t, clamp01((t - D - .20) / .56)).P(Math.max(.03, u), 0, W, R.sun).Q(y0, y0 + (y1 - y0) * W / L * .86, .22, 1.02 * big); if (dt > 0 && u < 1) for (n += dt * 90; n >= 1; n--) fx.glow.put(B.gold, 0, x0 + (X - x0) * u + rs(.3), y0 + (y1 - y0) * Math.min(1, u * W / L) + rs(.4), z0 + (Z - z0) * u + rs(.3), a.dx * rr(10, 34), rs(2.5), a.dz * rr(10, 34), rr(.7, 1.2)); if (t >= D && !hit) { hit = true; fx.glow.put(T.star, 0, x1, y1, z1, 0, 0, 0, 1.6 * big); fling(fx, B.gold, x1, y1, z1, a.dx, a.dz, 16, 30, -1, 5, .22, 1.3); fling(fx, G.puff, x1, y1 - 1, z1, a.dx, a.dz, 8, 14, .5, 2.4, .3, .9, 'soft'); } }); });
}

// ───────── 비장의 질주(여포, 핏빛): 말 앞에서 갈라진 붉은 물살이 지나온 길을 따라 벌어지고, 막아선 병사는 두 옆으로 튕겨 나간다
CAST.bijang = none;
ON.self.bijang = (fx, e) => free(() => {
  const T = paint(R.blood), B = bits(), D = span(e), p = fx.piece('w-wake'), k = kit(e.skill, e.stage, e.size), half = (k?.ram || 4.5) * .72, V = p.u.uPath.value, w0 = meAt(fx, e), step = 1.5, dir0 = e.team ? -1 : 1; let hx = dir0, hz = 0, px = w0.x, pz = w0.z, on_ = 0, m = 0; for (let i = 0; i < PATH; i++) V[i].set(w0.x - dir0 * (PATH - 1 - i) * .01, w0.z, 0, 0); fx.glow.put(T.star, 0, w0.x, w0.y + 3, w0.z, 0, 0, 0, 2); fx.glow.put(T.burst, 0, w0.x, w0.y + 2, w0.z, 0, 0, 0, 1.2); ringAt(fx, w0.x, w0.z, 6, .9, R.blood, { life: .5 }); ringDust(fx, w0.x, w0.z, 1.5, 14, 13);
  keep(fx, e, [p], D, .6, (t, dt, out, on) => {
    const w = meAt(fx, e), vx = (w.x - px) / Math.max(dt, 1e-3), vz = (w.z - pz) / Math.max(dt, 1e-3), v = Math.hypot(vx, vz); if (dt > 0) { px = w.x; pz = w.z; } if (on) { V[PATH - 1].set(w.x, w.z, 0, 0); if (Math.hypot(w.x - V[PATH - 2].x, w.z - V[PATH - 2].y) > step) { for (let i = 0; i < PATH - 2; i++) V[i].copy(V[i + 1]); V[PATH - 2].set(w.x, w.z, 0, 0); } } else if (dt > 0) for (let i = 0; i < PATH - 1; i++) V[i].lerp(V[i + 1], Math.min(1, dt * 1.5)); if (dt > 0) on_ += ((v > 4 ? 1 : .15) - on_) * Math.min(1, dt * 7);
    if (v > 3) { const q = Math.min(1, dt * 12); hx += (vx / v - hx) * q; hz += (vz / v - hz) * q; } const hl = Math.hypot(hx, hz) || 1; for (let i = PATH - 2, d = 0; i >= 0; i--) V[i].z = d += Math.hypot(V[i + 1].x - V[i].x, V[i + 1].y - V[i].y);      // z는 머리에서 거기까지 지나온 길이
    p.u.uBox.value.set(hx / hl, hz / hl, 0, 0); p.t(t, out).P(half, 3.4, PATH * step, R.blood).Q(on_, Math.max(.05, Math.min(1, V[0].z / (PATH * step)))); if (!(dt > 0) || !on || v < 4) return; const ux = vx / v, uz = vz / v;
    for (m += dt * 60; m >= 1; m--) { const s = rnd() < .5 ? -1 : 1, X = w.x + ux * 1.6 - uz * s * half * .8, Z = w.z + uz * 1.6 + ux * s * half * .8, y = fx.h(X, Z); fx.glow.put(B.red, 0, X, y + rr(.4, 2.6), Z, -ux * rr(4, 16) - uz * s * rr(6, 13), rr(1, 6), -uz * rr(4, 16) + ux * s * rr(6, 13), rr(.8, 1.3)); if (rnd() < .5) fx.soft.put(rnd() < .6 ? G.puff : B.redPuff, 0, X, y + .4, Z, -uz * s * rr(6, 11), rr(1, 3.4), ux * s * rr(6, 11), rr(.7, 1.1)); if (rnd() < .4) fx.glow.put(B.red, 0, w.x + rs(1), w.y + rr(1.5, 4), w.z + rs(1), -ux * rr(16, 34), rs(1), -uz * rr(16, 34), rr(.8, 1.3)); }
  });
});
HITS.bijang = (fx, e) => { const T = paint(R.blood); fx.glow.put(T.star, 0, e.x, e.y + 1.8, e.z, 0, 0, 0, .9); sparks(fx, T.spark, e.x, e.y + 1.4, e.z, 5 + Math.min(9, e.n), 13, 3, 10); fx.debris(e.x, e.y + 1, e.z, e.ux, e.uz, .5 + Math.min(8, e.n) * .1); clods(fx, e.x, e.z, 1.2, 5, 8, 4, 9); };

// ───────── 망매지갈(조조, 푸른빛): 하늘에 매실 가지가 떠오르고 푸른 물결이 우리 줄을 지나간다. 함께 싸우는 장수에게는 매실이 날아가 무장기를 채운다
CAST.maesil = (fx, c) => free(() => {
  const T = paint(R.blue), B = bits(), a = card(fx, RECT.plum), D = c.k.dur || 6, y = fx.h(c.x, c.z), e = { team: c.team, o: c.off }; for (let i = 0; i < 3; i++) ringAt(fx, c.x, c.z, 44, 1.7 - i * .4, R.blue, { life: 1.25, wait: i * .16, pow: 1.4, from: .05 }); ringDust(fx, c.x, c.z, 1.5, 12, 11); fx.glow.put(T.star, 0, c.x, y + 3.6, c.z, 0, 0, 0, 1.8);
  if (a) fx.run([a], 1.75, t => { const w = spot(fx, c.team, c.off, c.x, c.z), q = F.uCamR.value, s = easeOut(clamp01(t / .22), 2.2); pose(a, w.x + c.dx * 1.2, w.y + 6 + 2.6 * s + Math.sin(t * 3) * .15, w.z + c.dz * 1.2, q.x, q.y, q.z, 3.9 * (.35 + .65 * s) * (1 + .10 * Math.sin(Math.min(1, t / .3) * Math.PI)), R.blue, { turn: Math.sin(t * 2.6) * .05, glow: 1.1, ink: .8 }).t(t, smooth(1.2, 1.7, t)); }); let n = 0;
  keep(fx, e, [], D, .1, (t, dt, out, on) => { if (dt > 0 && on) for (n += dt * 46; n >= 1; n--) men(fx, c.team, 1, (x, z, i) => { const r = fx.round, v = Math.hypot(r.vx[i], r.vz[i]); if (v < 1.2) return; const ux = r.vx[i] / v, uz = r.vz[i] / v, h = fx.h(x, z); fx.glow.put(B.streak, 0, x - ux * .8, h + rr(.3, 1.5), z - uz * .8, -ux * rr(3, 9), rs(.6), -uz * rr(3, 9), rr(.9, 1.4)); }); });
});
ON.haste.maesil = (fx, e) => free(() => {
  const T = paint(R.blue), a = card(fx, RECT.plum), own = (e.mate ?? 0) === (e.o || 0), D = own ? .12 : .5, x0 = e.x, z0 = e.z, y0 = fx.h(x0, z0) + 7; let done = false, n = 0;
  if (!a) return; const s = fx.run([a], D + 1.0, (t, dt) => {
    const w = spot(fx, e.team, e.mate, x0, z0), u = clamp01(t / D), q = F.uCamR.value, X = x0 + (w.x - x0) * u, Z = z0 + (w.z - z0) * u, Y = y0 + (w.y + 6.4 - y0) * u + 16 * u * (1 - u) * (own ? 0 : 1); a.mesh.visible = !own; pose(a, X, Y, Z, q.x, q.y, q.z, 2.1, R.blue, { turn: own ? 0 : (1 - u) * 5, glow: 1.2, ink: .8 }).t(t, smooth(D + .45, D + .95, t)); if (dt > 0 && u < 1 && !own) for (n += dt * 70; n >= 1; n--) fx.glow.put(T.mote, 0, X + rs(.8), Y + rs(.8), Z + rs(.8), rs(1), rs(1), rs(1), rr(1, 1.6));
    if (u >= 1 && !done) { done = true; const k = clamp01(e.share ?? .6) * 1.5; fx.glow.put(T.star, 0, w.x, w.y + 3.4, w.z, 0, 0, 0, 1.6 + k); fx.glow.put(T.glow, 0, w.x, w.y + 2, w.z, 0, 0, 0, 1 + k * .6); ringAt(fx, w.x, w.z, 5.2, .8, R.blue, { life: .6 }); for (let i = 0; i < 16 * k; i++) { const b = rnd() * TAU; fx.glow.put(T.dash, rnd() * .25, w.x + Math.cos(b) * 1.8, w.y + .3, w.z + Math.sin(b) * 1.8, 0, rr(9, 18), 0, rr(.8, 1.3)); } } });
});

// ───────── 발시담정(하후돈, 핏빛): 몸 둘레에 핏빛 가시가 돋는다. 때린 이에게는 그 가시가 날아가 박힌다
CAST.balsi = none;
const THORNS = new Map();
ON.self.balsi = (fx, e) => free(() => {
  if (!pics.foes) return; const T = paint(R.blood), D = span(e), p = fx.piece('w-thorns'), big = (e.stage || 1) > 1, N = big ? 13 : 10, w0 = meAt(fx, e), key = e.team + '-' + (e.o || 0); let hit = 1, ang = 0, S = null; p.u.uMap.value = pics.foes; fx.glow.put(T.star, 0, w0.x, w0.y + 3.4, w0.z, 0, 0, 0, 2); fx.glow.put(T.burst, 0, w0.x, w0.y + 2.6, w0.z, 0, 0, 0, 1.2); ringAt(fx, w0.x, w0.z, 5.4, .9, R.blood, { life: .5 }); sparks(fx, T.spark, w0.x, w0.y + 2.6, w0.z, 18, 15, 2, 12, 1.1); ringDust(fx, w0.x, w0.z, 1.4, 12, 11);
  S = keep(fx, e, [p], D, .5, (t, dt, out, on) => { const w = meAt(fx, e); ang += dt * .55; hit *= Math.exp(-dt * 4.5); hit = Math.max(hit, S?.kick || 0); if (S) S.kick = 0; const up = easeOut(clamp01(t / .16), 1.6) * (1 + .22 * hit); p.at(w.x, w.z); p.t(t, out).P(1.55, big ? 2.9 : 2.5, up, R.blood).Q(N, ang, .7 + 1.6 * hit); if (on && rnd() < dt * 9) { const a = rnd() * TAU; fx.glow.put(bits().ember, 0, w.x + Math.cos(a) * 3, w.y + rr(1, 3), w.z + Math.sin(a) * 3, Math.cos(a) * 3, rr(0, 3), Math.sin(a) * 3, rr(.8, 1.2)); } }); THORNS.set(key, S);
});
ON.thorn.balsi = (fx, e) => free(() => {
  const T = paint(R.blood), S = THORNS.get(e.team + '-' + (e.o || 0)); if (S && !S.dead) S.kick = 1; const man = e.man !== undefined, x1 = e.x, z1 = e.z, x0 = e.x0, z0 = e.z0, l = Math.hypot(x1 - x0, z1 - z0) || 1, dx = (x1 - x0) / l, dz = (z1 - z0) / l, y = fx.h(x0, z0) + CHEST, a = card(fx, RECT.thorn), half = man ? 1.6 : 2.6;
  if (a) fx.run([a], .42, t => { const u = clamp01(t / .10), d = 1 + (l - 1) * u; pose(a, x0 + dx * (d - half * .35), y, z0 + dz * (d - half * .35), dx, 0, dz, half, R.blood, { glow: 1.6, ink: .8, tall: 1.5 }).t(t, smooth(.18, .40, t)); }); fx.later(.09, () => { fx.glow.put(T.star, 0, x1, y, z1, 0, 0, 0, man ? 1.1 : 1.8); fling(fx, bits().red, x1, y, z1, dx, dz, man ? 7 : 16, 20, 0, 8, .7, 1.1); });
});

// ───────── 팔백 결사대(장료, 쇠빛): 뽑힌 병사마다 발밑에 흰 테가, 어깨 위에 흰 띠와 불꽃이 선다. 몇 사람인지 셀 수 있다
CAST.palbaek = (fx, c) => free(() => { const T = paint(R.steel), y = fx.h(c.x, c.z); fx.glow.put(T.star, 0, c.x, y + 3.6, c.z, 0, 0, 0, 2); ringAt(fx, c.x, c.z, 13, 1.2, R.steel, { life: .7, pow: 1.5 }); ringDust(fx, c.x, c.z, 1.5, 14, 12); });
ON.band.palbaek = (fx, e) => free(() => {
  const T = paint(R.steel), D = span(e), p = fx.piece('w-oath'), L = (e.men || []).slice(0, MEN), r = fx.round, V = p.u.uBand.value, P = L.map(i => ({ i, x: r.x[i] + fx.ox, z: r.z[i], a: 0 })); for (const v of V) v.w = 0; const w = meAt(fx, e), big = (e.stage || 1) > 1 ? 1.08 : 1; P.forEach(q => { q.wait = Math.min(.45, Math.hypot(q.x - w.x, q.z - w.z) * .03); fx.later(q.wait, () => { const y = fx.h(q.x, q.z); fx.glow.put(T.star, 0, q.x, y + 2.4, q.z, 0, 0, 0, .9); fx.soft.puff(2, G.puff, 0, q.x, y + .3, q.z, .5, 4, .5, 2, .6); }); });
  keep(fx, e, [p], D, .5, (t, dt, out, on) => { const o = fx.round; P.forEach((q, n) => { const i = q.i, alive = o === r && r.hp[i] > 0 && r.st[i] <= 9 && t > q.wait, k = Math.min(1, dt * 22), X = r.x[i] + fx.ox, Z = r.z[i]; if (Math.hypot(X - q.x, Z - q.z) > 6) { q.x = X; q.z = Z; } else { q.x += (X - q.x) * k; q.z += (Z - q.z) * k; } q.a += ((alive && on ? 1 : 0) - q.a) * Math.min(1, dt * 12); V[n].set(q.x, fx.h(q.x, q.z) + (r.y?.[i] || 0), q.z, q.a < .04 ? 0 : q.a); }); p.t(t, out).P(1.15 * big, 1.95 * big, 0, R.steel); });
});

// ───────── 갑옷 벗기(허저, 흙빛에서 핏빛으로): 갑옷 여덟 조각이 튀어 나가 땅에 뒹굴다 빛으로 흩어진다. 옷은 그대로 입고 있다. 다칠수록 등 뒤의 기운이 붉게 달아오른다
CAST.naui = none;
ON.self.naui = (fx, e) => free(() => {
  const T = paint(R.gold), B = bits(), D = span(e), w0 = meAt(fx, e), up = (e.stage || 1) > 1, big = up ? 1.14 : 1, x0 = w0.x, z0 = w0.z, g = fx.piece('w-tread'), V = g.u.uStep.value; let k = 0, puff = .30, i = 0, px = x0, pz = z0, go = 0, atk = -1, blow = 0, ux = e.team ? -1 : 1, uz = 0;
  if (pics.aids) { const p = fx.piece('w-plates'); p.u.uMap.value = pics.aids; p.at(x0, z0); fx.run([p], 1.75, t => { p.t(t, smooth(.95, 1.70, t)).P(7.0 * big, 1.60 * big, 2.3, R.earth); }); }
  fx.glow.put(T.star, 0, x0, w0.y + 3, z0, 0, 0, 0, 2.2); fx.glow.put(T.burst, 0, x0, w0.y + 2.4, z0, 0, 0, 0, 1.4); ringAt(fx, x0, z0, 7, 1.1, R.earth, { life: .55 }); ringDust(fx, x0, z0, 1.4, 18, 14, G.puff, 1.2); clods(fx, x0, z0, 1.2, 14, 9, 5, 12, 1.2); sparks(fx, T.spark, x0, w0.y + 2.4, z0, 24, 17, 3, 13, 1.2); fx.later(.66, () => ringDust(fx, x0, z0, 6 * big, 14, 4, G.puff, .8));
  for (const v of V) v.set(0, 0, 0, 0); const tread = (x, z, r, t) => { V[i++ % STEPS].set(x, z, t, r); ringDust(fx, x, z, r * .4, 3 + r * 1.4 | 0, 3 + r, G.puff, .42 + r * .05); clods(fx, x, z, r * .35, 1 + r | 0, 4 + r, 3, 5 + r, .6 + r * .08); }; tread(x0, z0, 4.6 * big, 0);
  keep(fx, e, [g], D, .6, (t, dt, out, on) => {                                          // 김은 어깨와 등에서 짧게 끊어 뿜고, 땅은 걸음과 칼질마다 조금씩 갈라진다. 체력이 적을수록 김이 잦고 틈이 붉다
    const w = meAt(fx, e), r = fx.round, o = r?.off?.[e.team]?.[e.o || 0], low = o ? 1 - clamp01(o.hp / (o.hpMax || 1)) : 0; k += (Math.min(1, low * 1.25) - k) * Math.min(1, dt * 4); g.t(t, out).P(1.7, .25 + 1.25 * k, 0, R.blood); if (o) { const l = Math.hypot(o.fx, o.fz) || 1; ux = o.fx / l || ux; uz = o.fz / l || 0; } if (!(dt > 0) || !on) return;
    const v = Math.hypot(w.x - px, w.z - pz); px = w.x; pz = w.z; go += v; if (go > 3.1 + Math.min(2, v / dt * .10)) { go = 0; const s = i % 2 ? .6 : -.6; tread(w.x - uz * s, w.z + ux * s, 2.2 * big, t); }
    if (o && o.atkK !== 'shot') { if (atk >= 0 && o.atkN !== atk) blow = o.cutT || 0; atk = o.atkN; if (blow && r.tick >= blow) { blow = 0; tread(w.x + ux * 2.6, w.z + uz * 2.6 + .9, (3.5 + .7 * k) * big, t); if (rnd() < .4 + k) sparks(fx, B.ember, w.x + ux * 3, w.y + .6, w.z + uz * 3, 5 + 9 * k | 0, 8, 4, 10); } }
    if ((puff -= dt) > 0) return; puff = Math.max(.12, puff + (up ? .40 : .46) - .16 * k); for (const [s, b, h] of [[.85, -.1, 3.05], [-.85, -.1, 3.05], [.1, -1.0, 2.6]]) for (let q = 0; q < (up ? 5 : 4); q++) fx.soft.put(rnd() < k * .45 ? B.hotRed : B.hot, q * .035, w.x + ux * b - uz * s + rs(.22), w.y + h + rs(.18), w.z + uz * b + ux * s + rs(.22), -uz * s * 2.2 - ux * rr(.6, 2.2) + rs(.6), rr(2.8, 5.2), ux * s * 2.2 - uz * rr(.6, 2.2) + rs(.6), rr(.8, 1.15) * big);
  });
});

// ───────── 결단의 칼(손권, 물빛): 우리 줄을 가로질러 수평으로 곧게 그은 한 줄. 그 순간 쇠사슬이 토막 나 튀고, 풀린 동안 장수들의 발밑에 맑은 테가 남는다
CAST.gyeoldan = (fx, c) => free(() => {
  const T = paint(R.water), y = fx.h(c.x, c.z), big = c.stage > 1 ? 1.15 : 1; cut(fx, c.x, 4.4, c.z, 40 * big, 2.0 * big, -.07, R.water, { bend: .03, life: .75, draw: .10, core: 1, grow: .04 }); fx.glow.put(T.star, 0, c.x, y + 4.4, c.z, 0, 0, 0, 2.6); fx.glow.put(T.glow, 0, c.x, y + 3, c.z, 0, 0, 0, 1.5); ringAt(fx, c.x, c.z, 17, .8, R.water, { life: .8, pow: 1.4 });
  if (pics.chain) fx.later(.09, () => { const p = fx.piece('w-snap'); p.u.uMap.value = pics.chain; p.at(c.x, c.z); fx.run([p], 1.5, t => p.t(t, smooth(.85, 1.45, t)).P(13 * big, .55, 2.6, c.stage > 1 ? 26 : 20)); });
  fx.later(.08, () => { for (let i = 0; i < 26 * big; i++) { const a = rnd() * TAU, q = Math.sqrt(rnd()) * 15, X = c.x + Math.cos(a) * q, Z = c.z + Math.sin(a) * q; fx.glow.put(bits().drop, rnd() * .1, X, fx.h(X, Z) + rr(1, 3), Z, rs(4), rr(4, 10), rs(4), rr(.9, 1.5)); fx.soft.put(bits().steam, rnd() * .1, X, fx.h(X, Z) + 1.4, Z, rs(3), rr(2, 5), rs(3), rr(1, 1.5)); } });
});
ON.cleanse.gyeoldan = (fx, e) => {                                                      // 우리 장수마다 맑은 물빛 테. steel초 동안 아무것도 걸리지 않는다
  const D = span(e), T = paint(R.water); (fx.round?.off?.[e.team] || []).forEach((o, i) => { if (o.out || o.absent) return; free(() => { const E = { ...e, o: i }, p = fx.piece('w-clear'), w0 = meAt(fx, E); fx.glow.put(T.star, .08, w0.x, w0.y + 3, w0.z, 0, 0, 0, 1.3); let n = 0; keep(fx, E, [p], D, .4, (t, dt, out, on) => { const w = meAt(fx, E); p.at(w.x, w.z, 1, 0, 0, 0, 4.4, 4.4); p.t(t, out).P(3.3, easeOut(clamp01(t / .3), 2), D - t < 1.2 ? .5 + .5 * Math.sin(t * 22) : 1, R.water); if (dt > 0 && on) for (n += dt * 5; n >= 1; n--) { const a = rnd() * TAU; fx.glow.put(T.mote, 0, w.x + Math.cos(a) * 3.2, w.y + .3, w.z + Math.sin(a) * 3.2, 0, rr(1.5, 3.5), 0, rr(.8, 1.2)); } }); }); });
};

// ───────── 거문고 한 가락(주유, 분홍): 앞에 놓인 거문고에서 다섯 줄 물결이 나란히 퍼지고, 둘레의 적병은 고개를 떨구고 잠든다
CAST.tangeum = (fx, c) => free(() => {
  const T = paint(R.pink), a = card(fx, ART.zither, pics.aids), y = fx.h(c.x, c.z); fx.glow.put(T.glow, 0, c.x, y + 2.4, c.z, 0, 0, 0, 1.4);
  if (a) fx.run([a], 2.1, t => { const w = spot(fx, c.team, c.off, c.x, c.z), q = F.uCamR.value, b = F.uCamF.value, l = Math.hypot(b.x, b.z) || 1, s = easeOut(clamp01(t / .2), 2), X = w.x - b.x / l * 2.6, Z = w.z - b.z / l * 2.6; pose(a, X, fx.h(X, Z) + 1.9 + .5 * s + Math.sin(t * 60) * .03 * Math.exp(-t * 2), Z, q.x, q.y, q.z, 5.0 * (.7 + .3 * s), R.pink, { turn: -.06, glow: .9, ink: .8 }).t(t, smooth(1.5, 2.05, t)); a.u.uAlpha.value = smooth(0, .1, t); });
  for (let i = 0; i < 3; i++) fx.later(i * .42, () => { const w = spot(fx, c.team, c.off, c.x, c.z); fx.glow.put(T.star, 0, w.x + rs(3), w.y + 2, w.z + 1, 0, 0, 0, 1.1); for (let j = 0; j < 16; j++) { const g = rnd() * TAU, v = rr(5, 11); fx.soft.put(T.petal, 0, w.x + Math.cos(g) * 2, w.y + rr(1, 3), w.z + Math.sin(g) * 2, Math.cos(g) * v, rr(.6, 3), Math.sin(g) * v, rr(.9, 1.4)); } });
});
ON.sleep.tangeum = (fx, e) => free(() => {
  const T = paint(R.pink), D = span(e), r = e.r || kit(e.skill, e.stage, e.size)?.shape.r || 20, p = fx.piece('w-tune').at(e.x, e.z, 1, 0, 0, 0, r + .6, r + .6); let n = 0;
  fx.run([p], D + .7, (t, dt) => { p.t(t, clamp01((t - D) / .6)).P(r, 1 - .50 * smooth(1.5, 2.3, t), t, R.pink); if (dt > 0 && t < D) for (n += dt * 12; n >= 1; n--) { const a = rnd() * TAU, q = Math.sqrt(rnd()) * r, X = e.x + Math.cos(a) * q, Z = e.z + Math.sin(a) * q; fx.soft.put(T.petal, 0, X, fx.h(X, Z) + rr(3, 5), Z, rs(1), -rr(.3, 1), rs(1), rr(.8, 1.2)); } });
});
HITS.tangeum = none;

// ───────── 소리. [이름, 크기, 늦춤]
SND.gareugi = [['horn', 1], ['crowd-charge', .5, .30]]; SND_AT.prey.gareugi = [['tiger', .45, .14]];
SND.gongseong = [['gate-break', .35], ['zither', .8, .10]]; SND_AT.ward.gongseong = [['spirit', .5, .06]];
SND.noik = [['bow-draw', 1], ['drum-mid', .6, .12]]; SND_AT.self.noik = [];
SND.bijang = [['horse-neigh', 1], ['cav-rush', .8, .12]]; SND_AT.self.bijang = [];
SND.maesil = [['crowd-cheer', 1], ['banner', .5, .05]]; SND_AT.haste.maesil = [['bells', .5, .45]];
SND.balsi = [['roar-wave', .8], ['pierce-hit', .7, .05]]; SND_AT.self.balsi = []; SND_AT.shield.balsi = []; SND_AT.thorn.balsi = [['pierce-hit', .6]];
SND.palbaek = [['drum-big', 1], ['drum-mid', .7, .22], ['shield-up', .5, .30]]; SND_AT.band.palbaek = [];
SND.naui = [['armor', 1], ['gate-break', .5, .05], ['armor', .6, .62]]; SND_AT.self.naui = [];
SND.gyeoldan = [['sword-draw', 1], ['wind-slash', .7, .08], ['chain', .8, .14]]; SND_AT.cleanse.gyeoldan = [];
SND.tangeum = [['zither', 1], ['zither', .6, .42]]; SND_AT.sleep.tangeum = [];
