// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 새로 짠 E(적장 노리기) 아홉 가지의 그림과 소리. 쓰는 법은 kits.js 머리말과 같다. 무장기마다 멀리서도 알아볼 큰 모양이 하나씩 있다:
//   사모 걸어 던지기 하늘을 넘는 좁은 붉은 띠 · 금사자 연격 금사자와 엇갈리는 발톱 자국 · 소요진 급습 휘어 도는 푸른 번개와 등 뒤의 울 · 정군산 참 높은 데서 내리닫는 좁은 획 두세 줄과 곧은 한 칼
//   원문사극 갈수록 커지는 화살 하나 · 쇠사슬 걸기 진짜 쇠사슬 · 꽃살 발밑에 피는 꽃 · 눈길 분홍 비단 한 가닥 · 비도 독 묻은 단도와 초록 맥박
//   그림판 assets/fx/foes.webp(2048×1024: 금사자, 큰 화살, 단도, 가시, 꽃), assets/fx/foes-chain.webp(옆으로 이어 붙는 쇠사슬). aids.js도 여기의 조각과 손놀림을 쓴다
// 길이는 언제나 사건과 artOf의 값에서 온다. 적장 하나만 노리는 기술은 땅에 닿는 넓이가 없으므로 큰 모양은 울타리(pen.now) 밖에 그린다(free)
import { F, R, TAU, V4, rnd, rr, rs, clamp01, smooth, easeOut, pen } from './core.js';
import { like } from './bits.js';
import { G } from './matter.js';
import { loadTexture } from '../gfx.js';
import { CHEST, side, clods, ringDust, paint, sparks, embers, fling, spot, span, push, lean, kit, cut, chop, slam, upright, geyser } from './moves.js';
import { ringAt, foeAt, meAt, flash } from './states.js';
import { fly, head, thud, wane } from './flight.js';
import { ASSETS } from '../../root.js';

export const pics = { foes: null, chain: null, aids: null };
let asked = null;
export const load = (path = ASSETS + 'fx/') => asked ||= Promise.all([loadTexture(path + 'foes.webp', { repeat: false, aniso: 4 }), loadTexture(path + 'foes-chain.webp', { repeat: true, aniso: 8 }), loadTexture(path + 'aids.webp', { repeat: false, aniso: 4 })]).then(([a, b, c]) => { pics.foes = a; pics.chain = b; pics.aids = c; });
// 그림판의 자리(px): 왼쪽, 위, 오른쪽, 아래
export const RECT = { lion: [8, 8, 908, 599], arrow: [924, 8, 2040, 283], dagger: [924, 320, 1444, 492], thorn: [1460, 330, 2040, 399], hook: [924, 512, 1207, 692], plum: [1460, 420, 1800, 659], bloom: [[46, 700, 296, 1016], [348, 722, 674, 994], [688, 717, 1014, 1000], [1028, 720, 1354, 996], [1368, 712, 1694, 1005], [1708, 712, 2034, 1005]] };
const LINK = 5.72;                                         // 쇠사슬 그림 한 장의 길이(높이의 배수)

export const free = fn => { const f = pen.now; pen.now = null; try { return fn(); } finally { pen.now = f; } };      // 울타리 없이 그린다
// 아직 화면에 있는 그림인가. 판이 바뀌면 fx.clear()가 시계를 0으로 돌리고 그림을 거두므로, 앞 판에서 남은 기록을 산 것으로 치지 않는다
export const alive = (fx, s) => !!s && !s.dead && s.life > 0 && fx.shows.includes(s);
export const live = (fx, team, off) => { const o = fx.round?.off?.[team ? 1 : 0]?.[off || 0]; return !!o && !o.out; };
const v4 = (...a) => ({ value: V4(...a) });

// ───────── 조각(FX.create가 부른다)
// 세 점을 지나는 길. uPlace=(A, M) uBox=(B, 꺾임 0 부드럽게 1 M에서 꺾어, 옆으로 굽이치는 폭) uP=(반폭, 머리, 꼬리(길의 몫 0~1), 색띠) uQ=(땅에서의 높이(0이면 땅에 눕는다), 굽이의 수, 빛, 길이 m)
const WAY = /* glsl */`vec2 way(float k){ vec2 A=uPlace.xy,M=uPlace.zw,B=uBox.xy,p,d; if(uBox.z>.5){ float a=distance(A,M),b=distance(M,B),q=k*(a+b); p=q<a?mix(A,M,q/max(a,.01)):mix(M,B,(q-a)/max(b,.01)); } else { vec2 C=2.*M-.5*(A+B); p=mix(mix(A,C,k),mix(C,B,k),k); } if(uBox.w!=0.){ d=normalize(B-A+1e-4); p+=vec2(-d.y,d.x)*sin(k*TAU*uQ.y)*uBox.w*smoothstep(0.,.12,k)*smoothstep(1.,.86,k); } return p; }
  vec2 dirAt(float k){ return normalize(way(min(k+.014,1.))-way(max(k-.014,0.))+1e-5); }`;
const FLAT = WAY + /* glsl */`vec3 surf(vec2 uv,float i){ float k=mix(uP.z,uP.y,uv.x); vec2 d=dirAt(k),w=way(k)+vec2(-d.y,d.x)*(uv.y*2.-1.)*uP.x; UV=vec2(k,uv.y); return vec3(w.x,gy(w)+.10,w.y); }`;

export function define(P) {
  load();
  // 그림판의 그림 하나를 세계의 한 방향(uAx.xyz)으로 놓는다. uPlace=(x, z) uP=(반길이, 반높이, 세계의 높이, 색띠) uQ=(더 기울인 각, 빛, 물들임 0~1, 먹 테두리) uAx.w 화면에서 왼쪽으로 가면 -1(뒤집어 바로 세운다)
const CARDV = /* glsl */`uniform vec4 uAx; vec3 surf(vec2 uv,float i){ vec3 p=vec3(uPlace.x,uP.z,uPlace.y),V=normalize(p-cameraPosition),ax=uAx.xyz-V*dot(uAx.xyz,V); float l=length(ax); ax=l>.12?ax/l:uCamR; vec3 ay=cross(ax,V)*uAx.w; vec2 q=(uv*2.-1.)*1.10*vec2(uP.x*mix(.55,1.,smoothstep(.15,.85,l)),uP.y); q=rot(q,uQ.x*uAx.w); UV=uv; return p+ax*q.x+ay*q.y; }`,
    CARDF = /* glsl */`uniform vec4 uRect; void main(){ vec2 w=(vUv-.5)*1.10+.5,q=vec2(mix(uRect.x,uRect.z,w.x),mix(uRect.w,uRect.y,w.y)),uv=vec2(q.x/2048.,1.-q.y/1024.); float ed=min(min(w.x,1.-w.x),min(w.y,1.-w.y)),row=uP.w; vec4 t=texture(uMap,uv); float soft=smoothstep(-.05,.02,ed),a=smoothstep(.04,.62,t.a)*step(-.004,ed),l=max(t.r,max(t.g,t.b)),near=textureLod(uMap,uv,3.).a*soft,wide=textureLod(uMap,uv,5.).a*soft,n=texture(uNoise,vUv*vec2(1.9,1.3)+uSeed).r,g=texture(uNoise,vUv*vec2(1.1,5.)+uSeed).a,k=sat(uOut*1.35-.05);
    vec3 c=mix(t.rgb,ramp(row,.10+.84*l),uQ.z)*mix(.84,1.16,sat(l*1.3)); c=mix(c,ramp(row,.96),k*.7); float fa=a*fray(n*.6+g*.4,k); lay(ramp(row,.03),smoothstep(.05,.75,near)*uQ.w*(1.-k)); lay(c,fa); L=ramp(row,.62)*wide*(1.-a)*.42*uQ.y*(1.-k)+ramp(row,.85)*(l*l*.16+k*.55)*fa*uQ.y; show(uAlpha,vFog); }`, own = () => ({ uMap: { value: null }, uRect: v4(), uAx: v4(1, 0, 0, 1) });
  P.surf('w-card', CARDV, CARDF, { order: 46, seg: [1, 1], n: 14, pull: 2.4, see: .66, uniforms: own }); P.surf('w-stuck', CARDV, CARDF, { order: 46.4, seg: [1, 1], n: 3, pull: 3.2, see: 0, uniforms: own }); P.surf('w-beast', CARDV, CARDF, { order: 45.8, seg: [1, 1], n: 4, pull: 1.8, see: .90, uniforms: own });      // 짐승은 커서, 장수의 둘레를 훨씬 더 비워 준다

  // 쇠사슬. uPlace=(두 끝의 x z) uQ=(두 끝의 세계 높이, 늘어진 깊이, 떨림) uP=(반폭, 사슬의 길이, 던져진 머리 0~1, 색띠) uBox=(팽팽함 0~1, 번쩍임, 떨림의 각)
  P.surf('w-chain', /* glsl */`vec3 at(float k){ vec2 p=mix(uPlace.xy,uPlace.zw,k),d=normalize(uPlace.zw-uPlace.xy+1e-4),n=vec2(-d.y,d.x); float s=4.*k*(1.-k),y=mix(uQ.x,uQ.y,k)-uQ.z*s,b=sin(k*PI*2.+uBox.z)*.7+sin(k*PI*5.-uBox.z*1.3)*.3; p+=n*(sin(k*11.+uSeed*6.)*min(uQ.z*.20,.9)*s+b*uQ.w*.35*s); y+=b*uQ.w*s; float g=gy(p)+uP.x*.55; return vec3(p.x,y<g?g+.0*y:y,p.y); }
    vec3 surf(vec2 uv,float i){ float k=uv.x*uP.z; vec3 p=at(k),t=at(min(k+.006,1.))-at(max(k-.006,0.)); UV=uv; return rib(p,t,uv.y,uP.x*(i<.5?2.3:1.)); }`,
  /* glsl */`void main(){ float u=vUv.x*uP.z*uP.y/(2.*uP.x*${LINK}),v=vUv.y,row=uP.w,tight=uBox.x,fl=uBox.y; if(vI<.5){ float y=abs(v*2.-1.),st=texture(uNoise,vec2(vUv.x*uP.y*.05-uAge*2.,v*.6+uSeed)).a,q=smoothstep(1.,.1,y); float rim=smoothstep(.70,.50,y)*smoothstep(.30,.42,y); lay(ramp(row,.04),q*q*.42*(1.-uOut)); lay(ramp(row,.74+.2*st),rim*uBox.w*(.55+.45*st)*(1.-uOut)); L=ramp(row,.66)*q*q*(.10+.20*uBox.w+.55*tight*smoothstep(.35,.8,st)+1.3*fl)*(1.-uOut); show(uAlpha,vFog); return; }
    vec4 t=texture(uMap,vec2(u,v)); float n=texture(uNoise,vec2(u*.9,v)+uSeed).r,l=max(t.r,max(t.g,t.b)),a=smoothstep(.10,.60,t.a)*fray(n,uOut); vec3 c=t.rgb*(1.75+.55*uBox.w)+ramp(row,.55)*l*(.35+.25*uBox.w); c=mix(c,ramp(row,.92),sat(fl*.8)*smoothstep(.10,.5,l)); lay(c,a); L=ramp(row,.80)*l*(.25*tight+1.2*fl)*a; show(uAlpha,vFog); }`,
  { order: 43, seg: [72, 1], inst: 2, n: 6, pull: 1.6, uniforms: () => ({ uMap: { value: null } }) });
  // 몸에 감긴 쇠사슬 두 바퀴. uP=(반지름, 사슬의 반폭, 조인 정도, 색띠) uQ=(세계의 높이, 번쩍임)
  P.surf('w-coil', /* glsl */`vec3 surf(vec2 uv,float i){ float a=uv.x*TAU,r=uP.x*(1.+.10*i),s=i<.5?1.:-1.; UV=vec2(uv.x,uv.y); return vec3(uPlace.x+cos(a)*r,uQ.x+(uv.y*2.-1.)*uP.y+sin(a+i*2.1)*.42*s+i*.75,uPlace.y+sin(a)*r); }`,
  /* glsl */`void main(){ float u=vUv.x*TAU*uP.x/(2.*uP.y*${LINK})*1.; u=vUv.x*max(1.,floor(u*4.+.5))/4.; vec4 t=texture(uMap,vec2(u,vUv.y)); vec2 fr=normalize(uCamF.xz),q=normalize(vW.xz-uPlace.xy); float f=smoothstep(.35,-.05,dot(q,fr)),l=max(t.r,max(t.g,t.b)),a=smoothstep(.10,.60,t.a)*fray(texture(uNoise,vUv*vec2(3.,1.)+uSeed).r,uOut)*mix(.0,1.,f); lay(t.rgb*1.75+ramp(uP.w,.55)*l*.35,a); L=ramp(uP.w,.8)*l*uQ.y*a; show(uAlpha,vFog); }`,
  { order: 46.5, seg: [40, 1], inst: 2, n: 4, pull: 1.0, uniforms: () => ({ uMap: { value: null } }) });

  // 땅에 남는 발톱 자국 네 줄(금사자): 저마다 굽고, 두 끝이 뾰족하고, 붓결이 갈라진다. uQ.z 다 함께 번쩍이는 정도
  P.surf('w-claw', FLAT, /* glsl */`void main(){ float k=vUv.x,y=vUv.y*2.-1.,s=k*uQ.w,row=uP.w,back=max((uP.y-k)*uQ.w,0.),fresh=exp(-back*.24),n=texture(uNoise,vec2(s*.05+uSeed,y*.7)).r,dirt=(1.-y*y)*smoothstep(0.,.10,k)*smoothstep(1.,.88,k); vec3 body=vec3(0.); float in_=0.,rim=0.,hot=0.;
    float W=.34+.66*sin(PI*pow(clamp(k,.001,.999),.55)),Y=y/W,u=s*.038+uSeed,kk=k-.045*Y,ends=smoothstep(0.,.09,kk)*smoothstep(1.02,.55,kk),m=brush(2.,u,Y*.5+.5),d=brush(1.,u*1.4+.3,Y*.5+.5),p=brush(0.,u*.8+.6,Y*.5+.5),g3=smoothstep(-.42,.62,cos((Y+.05*sin(s*.5+uSeed*9.))*TAU*1.30)),f=(max(m,d*.8)*.70+p*.42)*g3*(.30+.70*ends)*smoothstep(1.,.88,abs(Y)); in_=smoothstep(.30,.42,f); rim=smoothstep(.10,.26,f); hot=smoothstep(.40,1.02,f); body=vec3(steps(.26+.52*smoothstep(.34,.86,f)+.16*(d-.5),6.,.45));
    lay(ramp(row,.06),dirt*(.22+.16*n)); lay(ramp(row,.035),rim*.94); lay(ramp(row,body.x),in_); lay(vec3(1.,.96,.78),in_*smoothstep(.35,.85,hot)*sat(fresh*1.2+uQ.z*.8)); L=ramp(row,.62)*(in_*(.10+.9*fresh+1.1*uQ.z)+dirt*(.02+.42*fresh+.38*uQ.z)); float a=fray(n*.6+hot*.3+.1,uOut)*smoothstep(0.,.5,back); D*=a; L*=a; show(uAlpha,vFog); }`,
  { order: 14.5, seg: [64, 6], n: 12, pull: .5 });
  // 휘어 도는 빛: 가운데가 굵고 두 끝이 뾰족하다(소요진 급습). 바깥쪽이 날이다
  P.surf('w-bend', WAY + /* glsl */`vec3 surf(vec2 uv,float i){ float k=mix(uP.z,uP.y,uv.x); vec2 p=way(k),d=dirAt(k); float w=uP.x*pow(max(sin(PI*clamp((uv.x+.02)/1.02,0.,1.)),0.),.55)*(i<.5?1.5:1.); vec3 c=vec3(p.x,gy(p)+uQ.x+(i<.5?-.25:0.),p.y); UV=uv; return rib(c,vec3(d.x,0.,d.y),uv.y,w); }`,
  /* glsl */`void main(){ float s=vUv.x,v=vUv.y,q=s*uQ.w,y=abs(v*2.-1.),u=q*.020-uAge*.9+uSeed,m=brush(0.,u,v),d=brush(2.,u*1.6,v),t=smoothstep(uOut*1.25-.25,uOut*1.25,mix(d,m,.55)*.8+.2*s); if(vI<.5){ put(ramp(uP.w,.03),smoothstep(1.,.45,y)*max(m,.3)*t*uAlpha*.62,0.,vFog); return; }
    float b=mix(max(d,m*.45),m,smoothstep(.10,.62,s)),x=steps(.26+.44*(1.-y)+.34*(d-.35)*(1.-s*.4),6.,.42); vec3 c=ramp(uP.w,x); c=mix(c,ramp(uP.w,.05),smoothstep(.66,.95,y)*.75); lay(c,b); lay(vec3(1.),smoothstep(.40,.10,y)*smoothstep(.45,.95,s)*(.45+.55*d)*b); L=ramp(uP.w,.62)*b*(.18+uQ.z*.6*smoothstep(.45,1.,s)); D*=t; L*=t; show(uAlpha,vFog); }`,
  { order: 45, seg: [56, 2], inst: 2, n: 12, pull: 2.2 });
  // 등 뒤를 막은 푸른 울: 칼날처럼 선 빛이 초승달로 늘어선다. uPlace=(적장) + 막은 쪽, uP=(반지름, 벌어진 각의 절반, 높이, 색띠) uQ=(솟은 정도 0~1, 날의 수, 빛)
  P.surf('w-fence', /* glsl */`vec3 surf(vec2 uv,float i){ float a=(uv.x*2.-1.)*uP.y,q=abs(uv.x*2.-1.),g=step(.5,i),h=uP.z*uQ.x*(1.-.20*q*q),r=mix(uP.x*(1.-.15*uv.y),uP.x+(uv.y*2.-1.)*.95,g); UV=uv; return W(cos(a)*r,mix(uv.y*h-.05,.12,g),sin(a)*r); }`,
  /* glsl */`void main(){ if(vI>.5){ float y=abs(vUv.y*2.-1.),e=smoothstep(0.,.06,vUv.x)*smoothstep(1.,.94,vUv.x),b=brush(1.,vUv.x*2.4+uSeed,vUv.y),fr=fray(b,uOut)*uQ.x; lay(ramp(13.,.03),smoothstep(1.,.60,y)*.72*e); lay(ramp(uP.w,steps(.22+.44*b,5.,.4)),smoothstep(.74,.52,y)*smoothstep(.10,.42,b)*e); lay(ramp(uP.w,.94),smoothstep(.17,.07,y)*smoothstep(.2,.5,b)*e*.8); L=ramp(uP.w,.60)*smoothstep(.8,.1,y)*e*(.08+.9*sat(uQ.z-1.)); D*=fr; L*=fr; show(uAlpha,vFog); return; } float f=vUv.x*uQ.y,id=floor(f),j=h11(id+uSeed*9.),j2=h11(id*3.1+uSeed*4.),v=vUv.y/(.82+.18*j),cx=fract(f)-.5+(v-.4)*(j2-.5)*.36,ax=abs(cx),n=texture(uNoise,vec2(f*.17,vUv.y*.6)+uSeed).r,hv=(v-.64)/.36,hw=hv<0.||hv>1.?0.:hv<.27?.275*sqrt(hv/.27):.275*(1.-(hv-.27)/.73),wood=step(v,.68)*smoothstep(.118,.085,ax),hd=step(0.,hv)*step(hv,1.)*smoothstep(hw,hw-.045,ax),edge=max(step(v,.68)*smoothstep(.190,.150,ax),step(-.05,hv)*step(hv,1.05)*smoothstep(hw+.085,hw+.045,ax)),tas=smoothstep(.225,.17,ax)*smoothstep(.50,.55,v)*smoothstep(.665,.625,v)*step(.32,fract(cx*15.+j*3.)),fl=uQ.z-1.,du=smoothstep(.34,0.,vUv.y+(n-.5)*.34)*smoothstep(0.,.06,vUv.x)*smoothstep(1.,.94,vUv.x);
    lay(ramp(13.,.03),edge*.96); lay(ramp(uP.w,.18+.36*step(0.,cx)+.16*(n-.5)),wood); lay(ramp(uP.w,.66),tas*.95); lay(ramp(13.,.40+.36*step(0.,cx)+.10*hv),hd); lay(ramp(uP.w,.96),hd*sat(fl)*.7); lay(ramp(11.,.80+.18*n),du*.80); L=ramp(uP.w,.62)*(hd*(.14+1.1*fl)+edge*.10*(1.-hd)); float a=fray(n*.6+j*.4,uOut); D*=a; L*=a; show(uAlpha,vFog); }`,
  { order: 41, seg: [48, 1], inst: 2, n: 4, pull: 3.6, see: .30 });

  // 큰 화살 뒤의 붉은 꼬리: 활에서는 가늘고 멀리 갈수록 굵다. uPlace=(시작, 머리) uQ=(두 높이, 두 끝의 반폭) uP=(흩어지는 앞머리, 길이 m, 빛, 색띠)
  P.surf('w-red', /* glsl */`vec3 surf(vec2 uv,float i){ float k=1.-pow(1.-uv.x,1.45); vec2 p=mix(uPlace.xy,uPlace.zw,k),d=uPlace.zw-uPlace.xy; UV=vec2(k,uv.y); vec3 c=vec3(p.x,mix(uQ.x,uQ.y,k),p.y); float hd=(1.-k)*uP.y/max(uBox.x,.1),w=mix(uQ.z,uQ.w,pow(k,1.1))*sqrt(clamp(hd,0.,1.)*(2.-clamp(hd,0.,1.))+.004); return rib(c,vec3(d.x,uQ.y-uQ.x,d.y),uv.y,w*(i<.5?1.45:1.25)); }`,
  /* glsl */`void main(){ float s=vUv.x,v=vUv.y,y=abs(v*2.-1.),q=s*uP.y,u=q*.017-uAge*1.5+uSeed,m=brush(0.,u,v),d=brush(2.,u*1.7,v),w=brush(1.,u*1.25+.4,v),k=sat(uOut*1.15+(1.-s)*uOut*.7),t=smoothstep(k*1.3-.3,k*1.3,mix(d,m,.5)*.85+.15),st=max(d,w*.85),rag=sat((st*1.15+.16+.30*s-pow(y,1.5)*1.22)*3.4),tl=smoothstep(.02,.46,s+(st-.55)*.42); if(vI<.5){ put(ramp(uP.w,.02),smoothstep(1.,.40,y)*max(w,.35)*rag*tl*t*uAlpha*.60,0.,vFog); return; }
    float b=mix(st,m,smoothstep(.30,.90,s))*rag*tl,x=steps(.18+.40*(1.-y)*m+.34*(d-.4)+.16*s,6.,.42); vec3 c=ramp(uP.w,x); c=mix(c,ramp(uP.w,.04),smoothstep(.55,.90,y)*.80); lay(c,b); lay(vec3(1.,.90,.78),smoothstep(.36,.05,y)*smoothstep(.66,1.,s)*(.35+.65*d)*b*(1.-uOut)); L=ramp(uP.w,.62)*b*(.08+.42*s*s*s)*uP.z; D*=t; L*=t; show(uAlpha,vFog); }`,
  { order: 42, seg: [64, 2], inst: 2, n: 10, pull: 1.6 });
  // 화살이 바람을 뚫은 고리: 나는 쪽을 보고 선다. uP=(반지름, 굵기, 세계의 높이, 색띠)
  P.surf('w-hole', /* glsl */`vec3 surf(vec2 uv,float i){ float a=uv.x*TAU,r=uP.x+(uv.y-.5)*uP.y; UV=uv; return vec3(uPlace.x-uPlace.w*cos(a)*r,uP.z+sin(a)*r,uPlace.y+uPlace.z*cos(a)*r); }`,
  /* glsl */`void main(){ float y=abs(vUv.y*2.-1.),m=texture(uNoise,vec2(vUv.x*2.+uSeed,vUv.y*.3+uAge*.5)).a,e=y+(m-.5)*.9,b=smoothstep(1.,.72,e)*fray(m,uOut*1.1); vec3 c=ramp(uP.w,steps(.30+.55*(1.-e),5.,.4)); c=mix(c,ramp(uP.w,.05),smoothstep(.5,.85,e)*.8); lay(c,b); L=ramp(uP.w,.62)*b*.55*(1.-uOut); show(uAlpha,vFog); }`,
  { order: 41.5, seg: [48, 1], n: 10, pull: 1.2 });

  // 몸 뒤로 끌리는 좁은 붓 자국. 머리(vUv.x=1)가 가장 밝고 뒤로 갈수록 옅어진다. 짝수 번째 벌은 그 밑의 먹. 색조와 빛에 같은 수(.40*s)를 쓰면 D3D가 '최적화가 끝나지 않음'을 알리므로 서로 다르게 둔다. vK-1은 길의 몫, uP.z는 길이 m
  const TAIL = /* glsl */`void main(){ float s=vUv.x,v=vUv.y,y=abs(v*2.-1.),q=(vK-1.)*uP.z,row=uP.w,n=texture(uNoise,vec2(q*.05,v*.8)+uSeed+vI*.17).r,b=brush(2.,q*.055+uSeed+vI*.31,v*.9+.05),d=brush(0.,q*.035+uSeed*2.,v*.9+.05),o=fray(n*.7+s*.3,uOut);
    if(mod(vI,2.)<.5){ lay(ramp(row,.03),smoothstep(1.,.62,y)*smoothstep(.06,.55,s)*.80*o); show(uAlpha,vFog); return; }
    float e=y+(.55-d)*.95,a=smoothstep(1.,.78,e)*smoothstep(.16,.44,mix(b,1.,.10+.38*s*s))*smoothstep(0.,.62,s); lay(ramp(row,steps(.20+.40*s+.46*(d-.45)+.16*(v-.5),6.,.4)),a); lay(ramp(row,.94),smoothstep(.13,.04,abs(v-.74))*smoothstep(.35,.7,b)*smoothstep(.35,.9,s)*a*.9); L=ramp(row,.66)*a*(.10+.43*s*s*s); D*=o; L*=o; show(uAlpha,vFog); }`;
  // 하늘을 넘는 붉은 띠(던져진 적장의 길). 폭이 고르고 아래가 비어서 그 밑의 병사가 보인다. uPlace=(시작, 끝) uQ=(두 끝의 세계 높이, 솟은 높이, 반폭) uP=(머리, 꼬리(길의 몫), 길이 m, 색띠)
  P.surf('w-arch', /* glsl */`vec3 at(float k){ vec2 p=mix(uPlace.xy,uPlace.zw,k); return vec3(p.x,mix(uQ.x,uQ.y,k)+4.*uQ.z*k*(1.-k),p.y); }
    vec3 surf(vec2 uv,float i){ float k=mix(uP.y,uP.x,uv.x),ink=1.-step(.5,i),w=uQ.w*smoothstep(0.,.14,uv.x)*(1.-.75*smoothstep(.975,1.,uv.x))*(1.+.50*ink); K=1.+k; UV=uv; return rib(at(k),at(k+.01)-at(k-.01),uv.y,w)-uCamU*.10*ink; }`, TAIL, { order: 44, seg: [56, 1], inst: 2, n: 4, pull: 2.0, see: .5 });
  // 비탈을 달려 내려온 자국(정군산 참): 뛰어든 자리에서 높고 적장에게로 낮아지는 좁은 획 두세 줄. uPlace=(높은 곳, 낮은 곳) uP=(높이, 드러난 머리 0~1, 길이 m, 색띠) uQ=(획의 수)
  P.surf('w-slope', /* glsl */`vec3 at(float k,float m){ vec2 d=normalize(uPlace.zw-uPlace.xy+1e-4),p=mix(uPlace.xy,uPlace.zw,k)+vec2(-d.y,d.x)*(m-1.)*1.3*(1.-k*.6); float j=texture(uNoise,vec2(k*uP.z*.022+uSeed,.3)).r-.5; return vec3(p.x,gy(p)+uP.x*(1.-.31*m)*pow(max(1.-k,0.),1.15)*(1.+.40*j)+1.5+.2*m,p.y); }
    vec3 surf(vec2 uv,float i){ float m=floor(i*.5),ink=1.-mod(i,2.),h=max(uP.y,.02),k=mix(min(m*.13,h),h,uv.x),w=(.50-.09*m)*smoothstep(0.,.18,uv.x)*(1.-.7*smoothstep(.97,1.,uv.x))*(1.+.60*ink); K=step(m,uQ.x-.5)*(1.+k); UV=uv; return rib(at(k,m),at(min(k+.01,1.),m)-at(max(k-.01,0.),m),uv.y,w)-uCamU*.08*ink; }`, TAIL, { order: 43.5, seg: [44, 1], inst: 6, n: 3, pull: .8, see: .5 });

  // 발밑에 피는 꽃밭(꽃살 세 대): 봉오리가 하나씩 벌어진다. uP=(둘레 반지름, 꽃의 반폭, 꽃 수, 색띠) uQ=(핀 정도 0~1, 빛, 흩날려 오른 높이)
  P.surf('w-bed', /* glsl */`vec4 bl(float s){ return s<.5?vec4(46.,700.,296.,1016.):s<1.5?vec4(348.,722.,674.,994.):s<2.5?vec4(688.,717.,1014.,1000.):s<3.5?vec4(1028.,720.,1354.,996.):s<4.5?vec4(1368.,712.,1694.,1005.):vec4(1708.,712.,2034.,1005.); }
    vec3 surf(vec2 uv,float i){ float N=uP.z,j=h11(i*5.3+uSeed*8.),j2=h11(i*2.9+uSeed*5.),od=mod(i*4.+1.,N),g=sat((uQ.x*(N+1.8)-od)/1.8); K=step(i,N-.5)*step(.03,g); float a=floor((i+1.)*.5)*TAU/N*(mod(i,2.)<.5?1.:-1.)+(j-.5)*.25,fr=.5-.5*cos(a); vec2 b=normalize(uCamF.xz),r=normalize(uCamR.xz),c=uPlace.xy+(b*cos(a)+r*sin(a))*uP.x*(.86+.30*j2); vec4 R=bl(g<.34?0.:g<.62?1.:2.+floor(j*3.99)); float hw=uP.y*mix(1.12,.80,fr)*(.85+.3*j2)*smoothstep(0.,.75,g)*(1.+.16*sin(g*PI)),hh=hw*(R.w-R.y)/(R.z-R.x);
      vec3 up=normalize(vec3(0.,1.,0.)+uCamU*.55),p=vec3(c.x,gy(c)-.25+uQ.z*(.6+j),c.y); float f=uv.y; UV=vec2(mix(R.x,R.z,uv.x)/2048.,1.-mix(R.w,R.y,uv.y)/1024.); return p+uCamR*((uv.x*2.-1.)*hw+sin(uAge*2.1+i*1.7)*.16*f*hw)+up*(f*2.*hh); }`,
  /* glsl */`void main(){ vec4 t=texture(uMap,vUv); float a=smoothstep(.04,.62,t.a),l=max(t.r,max(t.g,t.b)),n=texture(uNoise,vUv*vec2(9.,5.)+vI*.37).r,near=textureLod(uMap,vUv,2.6).a,k=uOut; vec3 c=t.rgb*1.06; lay(ramp(uP.w,.03),smoothstep(.1,.8,near)*.5*(1.-k)); c=mix(c,ramp(uP.w,.95),k*.6); lay(c,a*fray(n,k)); L=(t.rgb*.30*uQ.y+ramp(uP.w,.7)*k*.6)*a*fray(n,k)*l; show(uAlpha,vFog); }`,
  { order: 44, seg: [1, 1], inst: 13, n: 4, pull: 1.8, uniforms: () => ({ uMap: { value: null } }) });
  // 발목을 감은 덩굴. uP=(반지름, 자란 정도 0~1, 빛, 색띠)
  P.decal('w-vine', /* glsl */`void main(){ float r=length(vP),R=uP.x; if(r>R*1.5) discard; float an=atan(vP.y,vP.x)+uSeed*TAU,g=smoothstep(uP.y*PI*1.04+.02,uP.y*PI*1.04-.20,abs(atan(vP.y,vP.x))),n=texture(uNoise,vXZ*.21).r,w=.17,z=R*.085*sin(an*6.),d1=abs(r-R-z),d2=abs(r-R+z),v=min(d1,d2),cell=an*9./TAU*2.,id=floor(cell),f=fract(cell)-.5,sd=mod(id,2.)<.5?1.:-1.; vec2 q=vec2(f*TAU*R/18.,(r-R)*sd-.42); q=rot(q,.7*sd); float leaf=smoothstep(1.,.80,length(q/vec2(.55,.24))); float in_=smoothstep(R,0.,r);
    lay(ramp(uP.w,.62),in_*(.16+.10*n)*g); lay(ramp(4.,.03),smoothstep(w*2.6,w*1.5,v)*.75*g); lay(ramp(4.,steps(.36+.40*smoothstep(w,0.,v)+.3*(n-.5),5.,.4)),smoothstep(w*1.35,w*.95,v)*g); lay(ramp(4.,.05),smoothstep(1.45,1.15,length(q/vec2(.55,.24)))*.8*g); lay(ramp(4.,.52+.30*smoothstep(.1,-.1,q.y)),leaf*g); L=ramp(uP.w,.6)*(in_*.16+smoothstep(1.6,.0,abs(r-R))*.12)*g*uP.z; show(fray(n,uOut)*uAlpha,vFog); }`,
  { order: 14.2, seg: [14, 14], n: 4 });

  // 눈길의 비단 한 가닥과 그것을 감아 도는 가는 빛 두 줄. uPlace=(여인, 적장) uQ=(두 높이, 물결의 깊이, 빛) uP=(반폭, 뻗은 머리 0~1, 뜻 없음, 색띠)
  P.surf('w-silk', /* glsl */`vec3 at(float k,float i){ vec2 p=mix(uPlace.xy,uPlace.zw,k),e=uPlace.zw-uPlace.xy,d=normalize(e+1e-4),n=vec2(-d.y,d.x); float l=length(e),b=sin(PI*clamp(k,0.,1.)),w=k*l*.30-uAge*3.0+uSeed*6.; float tw=step(.5,i)*1.05,a=k*l*.62-uAge*5.2+i*PI; p+=n*(sin(w)*uQ.z+sin(w*.47+1.)*uQ.z*.6+cos(a)*tw)*b; return vec3(p.x,mix(uQ.x,uQ.y,k)+(cos(w*.8)*uQ.z*.55+.5+sin(a)*tw)*b,p.y); }
    vec3 surf(vec2 uv,float i){ float k=uv.x*uP.y; vec3 p=at(k,i),t=at(min(k+.012,1.),i)-at(max(k-.012,0.),i); UV=uv; float w=i<.5?uP.x*(.55+.45*sin(k*17.-uAge*2.6))*smoothstep(0.,.05,uv.x)*smoothstep(1.,.93,uv.x)+.10:uP.x*.17; return rib(p,t,uv.y,w); }`,
  /* glsl */`void main(){ float l=length(uPlace.zw-uPlace.xy)*uP.y,q=vUv.x*l,v=vUv.y,y=abs(v*2.-1.),row=uP.w,n=texture(uNoise,vec2(q*.05+vI*.3,v)+uSeed).r,o=fray(n*.7+vUv.x*.3,uOut); if(vI>.5){ float b=smoothstep(1.,.1,y); lay(ramp(row,.72),smoothstep(.9,.5,y)*.8); lay(vec3(1.,.95,.97),smoothstep(.55,.2,y)); L=ramp(row,.70)*b*b*1.1*uQ.w; D*=o; L*=o; show(uAlpha,vFog); return; }
    float f=brush(0.,q*.018-uAge*.10,v),g=brush(4.,q*.022-uAge*.25+.3,v),x=steps(.46+.34*f*(v*.7+.4)-.22*g+.16*(n-.5),6.,.45); vec3 c=ramp(row,x); lay(ramp(row,.12),smoothstep(1.,.96,y)*.92); lay(c,smoothstep(.93,.84,y)); lay(vec3(1.,.93,.96),smoothstep(.80,.95,v)*smoothstep(1.,.96,v)*.75); L=ramp(row,.64)*(.16+.22*g)*uQ.w*smoothstep(1.,.8,y); D*=o; L*=o; show(uAlpha,vFog); }`,
  { order: 44.5, seg: [80, 1], inst: 3, n: 4, pull: 1.4, see: .45 });

  // 독이 도는 맥박(비도): 발밑에 핏줄 무늬가 심장처럼 두 번씩 뛴다. uP=(반지름, 퍼지는 물결 0~1, 뛰는 세기, 색띠)
  P.decal('w-pulse', /* glsl */`void main(){ float R=uP.x,r=length(vP)/R; if(r>1.) discard; vec2 q=rot(vP/R,uSeed*TAU); float m=mark(6.,q*(1.02-.10*uP.z)),n=texture(uNoise,vXZ*.16).r,b=uP.z,w=smoothstep(.13,.0,abs(r-uP.y*.95))*(1.-uP.y),in_=smoothstep(1.,.15,r+(n-.5)*.35); lay(ramp(uP.w,.10),in_*(.42+.16*b)); lay(ramp(uP.w,.03),smoothstep(.10,.45,m)*.9*smoothstep(1.,.8,r)); lay(ramp(uP.w,steps(.42+.36*b+.3*(n-.5),5.,.4)),smoothstep(.34,.70,m)*smoothstep(1.,.82,r)); lay(ramp(uP.w,.86),w*.85); L=ramp(uP.w,.62)*(smoothstep(.25,.9,m)*(.12+.95*b)+w*.8+in_*.30*b); float o=fray(n,uOut); D*=o; L*=o; show(uAlpha,vFog); }`,
  { order: 14.3, seg: [12, 12], n: 6 });
}

// ───────── 손놀림
// 그림판의 그림 하나를 빌린다. 아직 못 읽었으면 null
export function card(fx, rect, map = pics.foes, kind = 'w-card') { if (!map) return null; const p = fx.piece(kind); p.u.uMap.value = map; p.u.uRect.value.set(...rect); p.hw = (rect[3] - rect[1]) / (rect[2] - rect[0]); return p; }
// 놓는다: (x, y, z)는 그림의 한가운데(세계), (dx, dy, dz)는 그림의 오른쪽이 향하는 쪽
export function pose(p, x, y, z, dx, dy, dz, half, row, { turn = 0, glow = 1, tint = 0, ink = .55, tall = 1 } = {}) { const cr = F.uCamR.value, f = dx * cr.x + dy * cr.y + dz * cr.z < 0 ? -1 : 1; p.u.uPlace.value.set(x, z, 1, 0); p.u.uAx.value.set(dx, dy, dz, f); p.P(half, half * p.hw * tall, y, row).Q(turn, glow, tint, ink); return p; }
// 세 점을 지나는 띠 하나를 놓는다(w-claw, w-bend)
const lay = (p, A, M, B, w, head, tail, row, { h = 0, kink = 0, amp = 0, waves = 1, light = 0 } = {}) => { const u = p.u; u.uPlace.value.set(A[0], A[1], M[0], M[1]); u.uBox.value.set(B[0], B[1], kink, amp); u.uP.value.set(w, head, tail, row); u.uQ.value.set(h, waves, light, Math.hypot(M[0] - A[0], M[1] - A[1]) + Math.hypot(B[0] - M[0], B[1] - M[1])); return p; };
export const HAND = 3.0;                                          // 말 탄 장수가 뻗은 손의 높이(m)
const K = {}, bits = () => K.gold ? K : Object.assign(K, {
  gold: like(G.dash, { row: R.gold, s0: .5, s1: .08, life: .4, stretch: .08 }), fur: like(G.leaf, { row: R.gold, v0: .95, s0: .7, s1: .4, life: .7, grav: 2, spin: 6 }), redPuff: like(G.puff, { row: R.blood, v0: .80, v1: .45, alpha: .46, add: .1, s0: 1.2, s1: 3.6, life: .7 }), shard: like(G.dash, { row: R.blood, s0: .62, s1: .06, life: .42, stretch: .07, v1: .62 }), drip: like(G.drop, { row: R.water, v0: .95, s0: .42, s1: .26, life: .7 }),
  volt: like(G.dash, { row: R.bolt, s0: .42, s1: .06, life: .30, stretch: .07 }), bluePuff: like(G.puff, { row: R.bolt, v0: .88, v1: .55, alpha: .36, add: .25, s0: 1.1, s1: 3.0, life: .55 }),
});

export const CAST = {}, HITS = {}, SND = {}, SND_AT = { rush: {}, hunt: {}, strike: {}, last: {}, zig: {}, toss: {}, leash: {}, pin: {}, root: {}, walk: {}, venom: {}, hook: {} }, ON = { rush: {}, hunt: {}, strike: {}, zig: {}, toss: {}, leash: {}, pin: {}, root: {}, walk: {}, venom: {}, hook: {}, weave: {} };
const none = () => {};

// ───────── 사모 걸어 던지기(장비, 핏빛): 사모로 걸어 올려 머리 위를 넘겨 등 뒤로 메친다. 붉은 붓 한 획이 그 길을 하늘에 남기고, 떨어진 자리가 r만큼 깨진다
CAST.baekhap = none;
ON.rush.baekhap = (fx, e) => free(() => {                                               // 뱀처럼 굽이치며 파고드는 사모의 자국
  const T = paint(R.blood), D = span(e), A = [e.x, e.z], p = fx.piece('w-bend'), f0 = foeAt(fx, e), l = Math.hypot(f0.x - e.x, f0.z - e.z) || 1, dx = (f0.x - e.x) / l, dz = (f0.z - e.z) / l; let d = 0;
  ringDust(fx, e.x, e.z, 1, 9, 9); fling(fx, G.puff, e.x, fx.h(e.x, e.z) + .5, e.z, -dx, -dz, 7, 13, .6, 3, .7, .95, 'soft');
  fx.run([p], D + .34, t => { const f = foeAt(fx, e), w = meAt(fx, e), B = [w.x + dx * 2.6, w.z + dz * 2.6], k = clamp01((t - D) / .32); lay(p, A, [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], B, .95, 1, 0, R.blood, { h: 2.1, amp: 1.15, waves: Math.max(1, l / 11), light: 1 }).t(t, k); if (t < D) for (const far = Math.hypot(w.x - e.x, w.z - e.z); d < far; d += .9) { const s = rs(1.4), X = e.x + dx * d - dz * s, Z = e.z + dz * d + dx * s; fx.soft.put(G.puff, 0, X, fx.h(X, Z) + .5, Z, dx * 5 + rs(4), rr(.8, 2.4), dz * 5 + rs(4), rr(.5, .8)); } });
});
ON.toss.baekhap = (fx, e) => free(() => {
  const T = paint(R.blood), B = bits(), k = kit(e.skill, e.stage, e.size), now = fx.round?.tick ?? 0, D0 = Math.max(0, (e.t0 - now) / 30), D = Math.max(.2, span(e)), x0 = e.x0 ?? e.x, z0 = e.z0 ?? e.z, x1 = e.x, z1 = e.z, l = Math.hypot(x1 - x0, z1 - z0) || 1, bx = (x1 - x0) / l, bz = (z1 - z0) / l, y0 = fx.h(x0, z0), y1 = fx.h(x1, z1), r = e.r || k?.shape.r || 7, big = (e.stage || 1) > 1 ? 1.22 : 1, H = (e.h || 5.5) + 1.7;
  // 들어 올리는 한 획: 앞에서 머리 위로
  chop(fx, x0, z0, -bx, -bz, 6.4 * big, { from: -.5, to: 1.75, sweep: Math.max(.12, D0 * .9), tail: 1.7, tilt: upright(fx, bx, bz), th: .34, h: 2.2, row: R.blood, life: D0 + .34 });
  // 하늘에 남는 활. 적장의 몸이 그 머리에 있다
  fx.later(D0, () => {
    const p = fx.piece('w-arch').at(x0, z0); p.u.uPlace.value.set(x0 - bx * 1.2, z0 - bz * 1.2, x1, z1); let n = 0; fx.glow.put(T.star, 0, x0, y0 + 6.2, z0, 0, 0, 0, 1.7 * big); fx.glow.put(T.burst, 0, x0, y0 + 6.2, z0, 0, 0, 0, 1.1 * big);
    fx.run([p], D + .95, (t, dt) => { const u = clamp01(t / D), out = smooth(D + .18, D + .95, t); p.t(t, out).P(Math.max(.04, u), 0, l + H * 1.6, R.blood).Q(y0 + 5.0, y1 + .4, H, big > 1 ? .76 : .68); if (dt <= 0 || t > D) return; const f = spot(fx, 1 - e.team, e.foe, x0 + (x1 - x0) * u, z0 + (z1 - z0) * u), y = f.y + 1.8; for (n += dt * 90; n >= 1; n--) { fx.glow.put(B.shard, 0, f.x + rs(1.2), y + rs(1.2), f.z + rs(1.2), bx * rr(8, 30), rr(-4, 8), bz * rr(8, 30), rr(.8, 1.4)); if (rnd() < .4) fx.soft.put(B.redPuff, 0, f.x + rs(1), y + rs(1), f.z + rs(1), bx * 6, rs(2), bz * 6, rr(.5, .9)); } });
  });
  // 떨어진 자리: 둘레 r 안의 병사가 쓰러진다
  fx.later(D0 + D, () => {
    slam(fx, x1, z1, r, T, { crack: 1, hot: 1, dust: 1.5, rock: 2.2, life: 3.2 }); ringAt(fx, x1, z1, r, 1.1, R.blood, { life: .7, pow: 1.6, from: .3, inner: .6 }); fx.glow.put(T.star, 0, x1, y1 + 2, z1, 0, 0, 0, 2.6 * big); fx.glow.put(T.glow, 0, x1, y1 + 1, z1, 0, 0, 0, 1.6 * big); fling(fx, B.shard, x1, y1 + 1, z1, bx, bz, 26 * big, 26, 2, 14, 1.2, 1.4); sparks(fx, B.shard, x1, y1 + 1, z1, 16, 15, 4, 16, 1.2);
    for (let i = 0; i < 12 * big; i++) { const a = rnd() * TAU, q = r * rr(.25, .8), X = x1 + Math.cos(a) * q, Z = z1 + Math.sin(a) * q; fx.soft.put(G.puff, rnd() * .05, X, fx.h(X, Z) + .4, Z, Math.cos(a) * 7, rr(5, 11), Math.sin(a) * 7, rr(1, 1.7)); fx.soft.put(G.chunk, 0, X, fx.h(X, Z) + .4, Z, Math.cos(a) * rr(3, 9), rr(8, 17), Math.sin(a) * rr(3, 9), rr(1.1, 2)); }
  });
});
ON.strike.baekhap = none;                                                               // 떨어지는 그림은 toss가 그린다
HITS.baekhap = (fx, e) => { fx.debris(e.x, e.y + 1, e.z, e.ux, e.uz, .5 + Math.min(8, e.n) * .12); };

// ───────── 원문사극(여포, 핏빛): 화살 하나. 멀리 갈수록 화살도 꼬리도 바람 고리도 커진다. 비키면 끝까지 날아가 땅에 깊이 박힌다
CAST.wonmun = (fx, c) => free(() => { const T = paint(R.blood), y = fx.h(c.x, c.z) + HAND + .1, x = c.x + c.dx * 2, z = c.z + c.dz * 2; fx.glow.put(T.star, 0, x, y, z, 0, 0, 0, 1.4); ringDust(fx, c.x, c.z, 1.4, 12, 10); fling(fx, G.puff, c.x, y - 2.5, c.z, -c.dx, -c.dz, 6, 10, .5, 2, .8, .9, 'soft'); });
const farther = (d, k) => .62 + (Math.min(d, 110) / 95) * (k?.far ? (k.far - 1) * 1.15 : 1);      // 날아온 거리(m)에 따른 크기
ON.hunt.wonmun = (fx, e) => free(() => {
  const T = paint(R.blood), B = bits(), k = kit(e.skill, e.stage, e.size), a = card(fx, RECT.arrow), p = fx.piece('w-red'), b = fx.piece('orb'); let q0 = 9, m = 0;
  const w = fly(fx, e, a ? [p, b, a] : [p, b], { row: R.blood, from: HAND + .1, to: 2.3, sink: 7, wide: 1.5, end: .72, miss: 1.35, lost(w) { const g = farther(w.d, k); thud(fx, w, 1.1 * g); fling(fx, B.redPuff, w.x, w.y + .3, w.z, w.dx, w.dz, 5, 7, .4, 2, .8, .8 * g, 'soft'); } }, (w, t, dt) => {
    const { dx, dz, d } = w, o = Math.max(0, w.over), g = farther(d, k), half = 4.5 * g, out = clamp01(o / .70), s0 = Math.max(1.5, d - 34), s1 = Math.max(s0 + .1, d - half * 1.05), A = w.at(s0), Z = w.at(s1), land = w.over >= 0 && !w.hit, sh = land ? Math.exp(-o * 7) : 0;
    p.u.uPlace.value.set(A[0], A[2], Z[0], Z[2]); p.u.uBox.value.set(half * 1.5, 0, 0, 0); p.t(t, out).P(0, Math.max(1, s1 - s0), 1, R.blood).Q(A[1], Z[1], .5 + farther(s0, k) * s0 / Math.max(d, 1), 1.75 * g); p.mesh.visible = d > half && out < 1; head(b, w, .85 * g, R.blood, t, { ahead: .9 * g, tail: 1.2, star: 1.7 });
    if (a) { const q = w.at(d - half * 1.44), dy = land ? -.40 : (w.y - q[1]) / (half * 1.44); pose(a, w.x - dx * half * .72, w.y - dy * half * .72 - (land ? .1 : 0), w.z - dz * half * .72, dx, dy + .05 * sh * Math.sin(o * 88), dz, half, R.blood, { glow: land ? .5 + .8 * sh : 1.7, ink: .95 }).t(t, land ? smooth(.9, 1.33, o) : 0); a.u.uAlpha.value = smooth(0, .03, t); a.mesh.visible = !w.hit; }
    if (dt <= 0 || w.over >= 0) return;
    for (; q0 < d; q0 += 13) { const q = farther(q0, k), [X, Y, Z] = w.at(q0), h = fx.piece('w-hole').at(X, Z, dx, dz); fx.run([h], .46, t => h.at(X, Z, dx, dz).t(t, smooth(.12, .46, t)).P((1.3 + 3.3 * easeOut(clamp01(t / .3), 2)) * q, (1.15 - .5 * clamp01(t / .46)) * q, Y, R.blood)); }
    for (m += dt * 130; m >= 1; m--) { const r = rr(0, 7), X = w.x - dx * r + rs(.6 * g), Z = w.z - dz * r + rs(.6 * g), Y = fx.h(X, Z), q = rnd() < .5 ? -1 : 1; fx.glow.put(B.shard, 0, X, w.y + rs(.8 * g), Z, dx * rr(12, 40), rs(3), dz * rr(12, 40), rr(.6, 1) * g); if (rnd() < .55) fx.soft.put(G.puff, 0, X, Y + .4, Z, -dz * q * rr(5, 10) * g + dx * 6, rr(.6, 2.4), dx * q * rr(5, 10) * g + dz * 6, rr(.5, .85) * g); }
  }); fx.glow.put(T.burst, 0, w.x0 + w.dx * 2, w.y, w.z0 + w.dz * 2, 0, 0, 0, .9);
});
ON.strike.wonmun = (fx, e) => free(() => {
  const T = paint(R.blood), B = bits(), k = kit(e.skill, e.stage, e.size), f = foeAt(fx, e), w = spot(fx, e.team, e.o, e.x, e.z), [dx, dz] = push(e), g = farther(Math.hypot(f.x - w.x, f.z - w.z), k), y = f.y + CHEST, a0 = lean(fx, dx, dz);
  cut(fx, f.x + dx * 3 * g, f.h + CHEST, f.z + dz * 3 * g, 12 * g, 1.5 * g, a0, R.blood, { bend: .05, life: .42, draw: .04, core: 1 }); cut(fx, f.x, f.h + CHEST, f.z, 7.5 * g, .7 * g, a0 + 1.57, R.blood, { bend: .05, life: .30, draw: .04, core: 1 });
  fx.glow.put(T.star, 0, f.x, y, f.z, 0, 0, 0, 3.0 * g); fx.glow.put(T.burst, 0, f.x, y, f.z, 0, 0, 0, 1.9 * g); fx.glow.put(T.glow, 0, f.x, y, f.z, 0, 0, 0, 1.8 * g); fling(fx, B.shard, f.x, y, f.z, dx, dz, 34 * g, 34, -1, 12, .42, 1.4 * g); fling(fx, B.redPuff, f.x, y, f.z, dx, dz, 9 * g, 16, 0, 5, .5, g, 'soft'); fling(fx, G.puff, f.x, f.y + .5, f.z, dx, dz, 14 * g, 15, .5, 3, .6, g, 'soft'); sparks(fx, T.spark, f.x, y, f.z, 12 * g, 13, 1, 9);
  // 화살은 갑옷에 꽂힌 채 부르르 떨다가 스러진다. 날아올 때의 큰 빛은 번쩍임과 함께 벗겨지고 쇠와 나무만 남는다
  const a = card(fx, RECT.arrow, pics.foes, 'w-stuck'), half = 3.5 * Math.sqrt(g); if (a) fx.run([a], .78, t => { const q = foeAt(fx, e), sh = Math.exp(-t * 7); pose(a, q.x - dx * half * .62, q.y + CHEST + .25 + half * .10, q.z - dz * half * .62, dx, -.16 + .05 * sh * Math.sin(t * 88), dz, half, R.blood, { turn: .16 * sh * Math.sin(t * 88), glow: .8 + 1.4 * sh, ink: .95 }).t(t, smooth(.56, .76, t)); });
  ringAt(fx, f.x, f.z, 6.2 * g, 1.15 * g, R.blood, { life: .75, from: .2 }); ringAt(fx, f.x, f.z, 9 * g, .55 * g, R.blood, { life: .6, from: .35, wait: .07, alpha: .8 }); clods(fx, f.x, f.z, 1.5, 12 * g, 8 * g, 5, 11, 1.1); fx.inkHit?.(f.x, y, f.z, dx, dz, 1.2 * g);
});

// ───────── 쇠사슬 걸기(감녕, 물빛): 진짜 쇠사슬이 둘 사이를 잇는다. 가까우면 늘어져 땅에 끌리고, len까지 멀어지면 팽팽하게 튕기며 물방울을 턴다
const TIES = new Map(), W2 = .52;
const tieKey = e => (e.team ? 'b' : 'a') + (e.o || 0);
CAST.swaesaseul = (fx, c) => free(() => { const T = paint(R.water), y = fx.h(c.x, c.z) + HAND; fx.glow.put(T.star, 0, c.x + c.dx * 1.5, y, c.z + c.dz * 1.5, 0, 0, 0, 1.2); geyser(fx, c.x + c.dx, c.z + c.dz, 1.1); ringDust(fx, c.x, c.z, 1, 8, 8); });
ON.hunt.swaesaseul = (fx, e) => free(() => {                                            // 던진다: 갈고리가 사슬을 끌고 곧게 뻗는다. 비키면 사슬이 늘어져 땅에 떨어진다
  if (!pics.chain) return; const B = bits(), p = fx.piece('w-chain'), a = card(fx, RECT.hook), b = fx.piece('orb'); p.u.uMap.value = pics.chain; let m = 0;
  const w = fly(fx, e, a ? [p, b, a] : [p, b], { row: R.water, from: HAND, to: 2.5, sink: 6, wide: 1.4, end: .5, miss: .85, lost(w) { thud(fx, w, 1); geyser(fx, w.x, w.z, .7); fx.say?.('chain', .4, w.x); } }, (w, t, dt) => {
    const c = meAt(fx, e), o = Math.max(0, w.over), l = Math.hypot(w.x - c.x, w.z - c.z) || 1, dx = (w.x - c.x) / l, dz = (w.z - c.z) / l, u = clamp01(w.d / w.L), land = w.over >= 0 && !w.hit, fall = land ? smooth(0, .34, o) : 0, out = land ? smooth(.4, .85, o) : 0, ex = w.x - dx * 2.5, ez = w.z - dz * 2.5;
    p.u.uPlace.value.set(c.x + dx * 1.2, c.z + dz * 1.2, ex, ez); p.t(t, out).P(W2, Math.max(1, l - 3.7) * (1.10 + .06 * fall), 1, R.water).Q(c.y + HAND * (1 - .82 * fall), w.y * (1 - fall) + (fx.h(ex, ez) + .3) * fall, -1.3 * (1 - u * .7) * (1 - fall), 1.5 * (1 - u) * (1 - fall) + .2); p.u.uBox.value.set(.8 * (1 - fall), .5 * (1 - u) * (1 - fall), t * 26, .6); p.mesh.visible = l > 5;
    head(b, w, .66, R.water, t, { ahead: .3, tail: 1.8 }); if (a) { pose(a, w.x - dx * 1.3, w.y + (land ? .35 : 0), w.z - dz * 1.3, dx, land ? -.25 : 0, dz, 2.9, R.water, { turn: land ? 0 : Math.sin(t * 24) * .22 * (1 - u), glow: 1.1 - .6 * fall, ink: .75 }).t(t, w.hit ? smooth(.04, .2, o) : out); a.mesh.visible = !(w.hit && o > .2); }
    if (dt > 0 && w.over < 0) for (m += dt * 80; m >= 1; m--) { const [X, Y, Z] = w.at(w.d * rr(.6, 1)); fx.glow.put(B.drip, 0, X + rs(.8), Y + .4 + rs(1), Z + rs(.8), dx * rr(4, 18), rr(-1, 5), dz * rr(4, 18), rr(.8, 1.4)); }
  }); w.show.tie = 1; TIES.set(tieKey(e), w.show);
});
ON.leash.swaesaseul = (fx, e) => {
  const key = tieKey(e), was = TIES.get(key); if (was) was.life = 0; if (e.off || !pics.chain) { if (was?.end) was.end(); return; }
  free(() => {
    const T = paint(R.water), B = bits(), D = span(e), len = e.len || kit(e.skill, e.stage, e.size)?.shape.len || 13, p = fx.piece('w-chain'), c = fx.piece('w-coil'); p.u.uMap.value = c.u.uMap.value = pics.chain; let shake = 1.2, tight = 0, fl = 1, ang = 0, end = D, last = 0, wet = 0;
    const f0 = foeAt(fx, e); flash(fx, f0, T, 1); geyser(fx, f0.x, f0.z, 1.5);
    const s = fx.run([p, c], D + .45, (t, dt) => {
      const w = meAt(fx, e), f = foeAt(fx, e); if (t < end && !(live(fx, e.team, e.o) && live(fx, 1 - e.team, e.foe))) end = t; const d = Math.hypot(f.x - w.x, f.z - w.z) || 1, dx = (f.x - w.x) / d, dz = (f.z - w.z) / d, out = clamp01((t - end) / .42), on = d > len - .9;
      if (dt > 0) { if (on && !last) { shake = 1.7; fl = 1; for (let i = 0; i < 26; i++) { const k = rnd(), X = w.x + (f.x - w.x) * k, Z = w.z + (f.z - w.z) * k; fx.glow.put(B.drip, 0, X, w.y + 2.6 + rs(.5), Z, rs(7), rr(2, 9), rs(7), rr(.8, 1.5)); } ringAt(fx, f.x, f.z, 4, .5, R.water, { life: .5 }); clods(fx, f.x, f.z, 1, 5, 6, 3, 7); } last = on; tight += ((on ? 1 : 0) - tight) * Math.min(1, dt * 16); ang += dt * (30 + 26 * tight); shake *= Math.exp(-dt * 5); fl *= Math.exp(-dt * 6); if (on && rnd() < dt * 26) { const k = rnd(); fx.glow.put(B.drip, 0, w.x + (f.x - w.x) * k, w.y + 2.5, w.z + (f.z - w.z) * k, rs(3), rr(0, 4), rs(3), rr(.6, 1.1)); } }
      const slack = Math.max(0, len + 1.5 - d), sag = Math.min(3.4, Math.sqrt(slack * d) * .52) * (1 - tight); p.u.uPlace.value.set(w.x + dx * 1.2, w.z + dz * 1.2, f.x - dx * 1.5, f.z - dz * 1.5); p.u.uBox.value.set(tight, fl, ang, 1); p.t(t, out).P(W2 * 1.34, Math.max(d, len) * 1.0, 1, R.water).Q(w.y + HAND - .4, f.y + CHEST, sag, shake * .55 + tight * .10);
      c.at(f.x, f.z); c.t(t, out).P(1.95, W2 * .80, 1, R.water).Q(f.y + 1.7, fl);
    }); s.end = () => { end = Math.min(end, fx.now - s.t0); }; TIES.set(key, s);
  });
};
ON.strike.swaesaseul = (fx, e) => { const T = paint(R.steel), f = foeAt(fx, e); fx.glow.put(T.star, 0, f.x, f.y + CHEST, f.z, 0, 0, 0, 1.5); sparks(fx, T.spark, f.x, f.y + CHEST, f.z, 14, 13, 1, 9); };
ON.hook.swaesaseul = (fx, e) => ON.leash.swaesaseul(fx, { ...e, t1: e.t1 + 45 });       // 엔진이 아직 끌어오기로 대신하는 동안
HITS.swaesaseul = none;

// ───────── 금사자 연격(마초, 금빛): 금사자가 적장을 가로지를 때마다 발톱 자국이 남아, 한 점에서 엇갈리는 금빛 별이 된다
CAST.geumsaja = none; ON.rush.geumsaja = (fx, e) => leg(fx, e, null, true);
const STARS = new Map();
function leg(fx, e, B0, first) {
  free(() => {
    const T = paint(R.gold), Bt = bits(), k = kit(e.skill, e.stage, e.size), D = span(e), key = tieKey(e), f0 = foeAt(fx, e), w = (k?.shape.w || 5) / 2, A = [e.x, e.z], M = [f0.x, f0.z], end = e.i === undefined ? D : 0; let S = STARS.get(key); if (first || !S || fx.now > S.t + 2.2) { S = { t: fx.now, L: [], flash: 0, out: 1e9 }; STARS.set(key, S); } S.t = fx.now; S.out = 1e9;
    const p = fx.piece('w-claw'), lion = card(fx, RECT.lion, pics.foes, 'w-beast'), B = B0 || M; const l1 = Math.hypot(M[0] - A[0], M[1] - A[1]) || 1, l2 = B0 ? Math.hypot(B[0] - M[0], B[1] - M[1]) : 0, d1 = [(M[0] - A[0]) / l1, (M[1] - A[1]) / l1], d2 = l2 ? [(B[0] - M[0]) / l2, (B[1] - M[1]) / l2] : d1; let q0 = 0, n = 0, px = A[0], pz = A[1]; S.L.push(p); const me = S.L.length;
    ringDust(fx, A[0], A[1], 1, 6, 8); fx.glow.put(T.star, 0, A[0], fx.h(...A) + 2.6, A[1], 0, 0, 0, 1.1);
    let s = null; s = fx.run([p], 3.4, (t, dt) => {
      const u = clamp01(t / D), gone = fx.now - S.out; if (dt > 0 && me === S.L.length) S.flash *= Math.exp(-dt * 4.5); lay(p, A, M, B, w, u, 0, R.gold, { kink: 1, light: S.flash }).t(t, clamp01(Math.max(gone / .8, (t - 2.6) / .8))); if (gone > .8 && s) s.life = 0;
      const far = (l1 + l2) * u, on = far < l1, dir = on ? d1 : d2, X = on ? A[0] + d1[0] * far : M[0] + d2[0] * (far - l1), Z = on ? A[1] + d1[1] * far : M[1] + d2[1] * (far - l1);
      if (dt > 0 && t < D + .02) { for (; q0 < far; q0 += 1.1) { const on1 = q0 < l1, d = on1 ? d1 : d2, x = on1 ? A[0] + d1[0] * q0 : M[0] + d2[0] * (q0 - l1), z = on1 ? A[1] + d1[1] * q0 : M[1] + d2[1] * (q0 - l1), g = rnd() < .5 ? -1 : 1, y = fx.h(x, z); fx.soft.put(G.puff, 0, x - d[1] * g * w * .6, y + .4, z + d[0] * g * w * .6, -d[1] * g * 7 + d[0] * 4, rr(.8, 2.6), d[0] * g * 7 + d[1] * 4, rr(.6, .95)); fx.glow.put(Bt.gold, 0, x + rs(w * .8), y + rr(.4, 4), z + rs(w * .8), d[0] * rr(16, 40), rs(2), d[1] * rr(16, 40), rr(.8, 1.4)); if (rnd() < .4) fx.soft.put(Bt.fur, 0, x + rs(1.6), y + rr(1, 4.6), z + rs(1.6), d[0] * 9 + rs(4), rr(0, 4), d[1] * 9 + rs(4), rr(.7, 1.2)); if (rnd() < .5) fx.soft.put(G.chunk, 0, x, y + .2, z, -d[1] * g * 6, rr(4, 9), d[0] * g * 6, rr(.6, 1.1)); } }
    });
    // 금사자는 말보다 한 몸 앞에서 달리고, 한 번에 0.4초를 넘기지 않는다. 마초와 적장의 둘레는 비워 둔다(see)
    if (lion) { let ax = d1[0], az = d1[1]; const t1 = Math.max(0, D - .33); lion.mesh.visible = false; fx.run([lion], .42, (t0, dt) => { const t = t0 + t1, u = clamp01(t / D), w = meAt(fx, e), far = (l1 + l2) * u, on = far < l1, d = on ? d1 : d2, q = Math.min(1, dt * 26); ax += (d[0] - ax) * q; az += (d[1] - az) * q; const m = Math.hypot(ax, az) || 1, dx = ax / m, dz = az / m, x = on ? A[0] + d1[0] * far : M[0] + d2[0] * (far - l1), z = on ? A[1] + d1[1] * far : M[1] + d2[1] * (far - l1), gx = w.on ? w.x : x, gz = w.on ? w.z : z, half = 6.4 * (.72 + .28 * smooth(0, .08, t0)); lion.mesh.visible = true; pose(lion, gx + dx * 5.0, fx.h(gx, gz) + 3.9 + Math.sin(t * 17) * .35, gz + dz * 5.0, dx, .06 * Math.cos(t * 17), dz, half, R.gold, { turn: .05 * Math.sin(t * 17), glow: 1.15, ink: .6 }).t(t0, smooth(.27, .41, t0)); lion.u.uAlpha.value = smooth(0, .04, t0); }, t1); }
  });
}
ON.zig.geumsaja = (fx, e) => leg(fx, e, [e.tx, e.tz], !e.i);
ON.weave.geumsaja = ON.zig.geumsaja;
ON.strike.geumsaja = (fx, e) => free(() => {
  const T = paint(R.gold), B = bits(), n = e.n || 1, last = e.i >= n - 1, f = foeAt(fx, e), [dx, dz] = push(e), y = f.y + CHEST, S = STARS.get(tieKey(e)); if (S) S.flash = last ? 1.5 : .7; if (S && last) S.out = fx.now + .22;
  fx.glow.put(T.star, 0, f.x, y, f.z, 0, 0, 0, last ? 2.8 : 1.5); fling(fx, B.gold, f.x, y, f.z, dx, dz, last ? 30 : 12, last ? 30 : 22, -1, 9, .7, 1.2); sparks(fx, T.spark, f.x, y, f.z, last ? 24 : 8, 14, 1, 10, 1.1); if (!last) return;
  fx.glow.put(T.burst, 0, f.x, y, f.z, 0, 0, 0, 1.7); fx.glow.put(T.glow, 0, f.x, y, f.z, 0, 0, 0, 1.6); ringAt(fx, f.x, f.z, 7, 1, R.gold, { life: .6, from: .2 }); slam(fx, f.x, f.z, 4.6, T, { rock: 1, dust: .9, hot: 1 }); for (let i = 0; i < 26; i++) { const a = rnd() * TAU, q = rr(5, 15); fx.soft.put(B.fur, 0, f.x, y, f.z, Math.cos(a) * q, rr(2, 10), Math.sin(a) * q, rr(.9, 1.5)); }
});
HITS.geumsaja = (fx, e) => { const T = paint(R.gold); fx.glow.put(T.star, 0, e.x, e.y + 1.8, e.z, 0, 0, 0, .6 + Math.min(8, e.n) * .05); fx.debris(e.x, e.y + 1.2, e.z, e.ux, e.uz, .4 + Math.min(8, e.n) * .12); };

// ───────── 소요진 급습(장료, 번개빛): 푸른 빛이 적장의 옆구리를 휘어 돌아 등 뒤에 서고, 거기 선 울이 pin초 동안 달아날 길을 막는다
CAST.soyo = none;
ON.rush.soyo = (fx, e) => free(() => {
  const T = paint(R.bolt), B = bits(), D = span(e), f = foeAt(fx, e), q = fx.round?.off?.[1 - e.team]?.[e.foe], home = -(q?.dir ?? (e.team ? 1 : -1)), bx = f.x + home * 6.2, l = Math.hypot(bx - e.x, f.z - e.z) || 1, ux = (bx - e.x) / l, uz = (f.z - e.z) / l, X = bx - ux * 3.1, Z = f.z - uz * 3.1, sg = e.z > f.z ? 1 : -1, A = [e.x, e.z], M = [(e.x + X) / 2, (e.z + Z) / 2 + sg * 4], E = [X, Z], p = fx.piece('w-bend'), g = fx.piece('w-bend'); let k0 = 0;
  const way = k => { const cx = 2 * M[0] - .5 * (A[0] + E[0]), cz = 2 * M[1] - .5 * (A[1] + E[1]), a = 1 - k; return [a * a * A[0] + 2 * a * k * cx + k * k * E[0], a * a * A[1] + 2 * a * k * cz + k * k * E[1]]; };
  fx.glow.put(T.star, 0, e.x, fx.h(e.x, e.z) + 2.6, e.z, 0, 0, 0, 1.6); ringAt(fx, e.x, e.z, 5, .7, R.bolt, { life: .4 }); ringDust(fx, e.x, e.z, 1, 9, 10);
  fx.run([p, g], D + .62, t => {
    const u = clamp01(t / D), k = clamp01((t - D - .08) / .5); lay(p, A, M, E, 1.7, u, Math.max(0, u * .25), R.bolt, { h: 2.4, light: 1.6 }).t(t, k); lay(g, A, M, E, .55, u, 0, R.bolt, { h: .35, light: .8 }).t(t, clamp01(k * .8)); g.u.uAlpha.value = .8;
    for (const s = 1.5 / l; k0 < u - s; k0 += s) { const a = way(k0), b = way(k0 + s), w = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / w, dz = (b[1] - a[1]) / w, y = fx.h(...a); for (let i = 0; i < 2; i++) fx.glow.put(B.volt, 0, a[0] + rs(1), y + rr(.8, 4), a[1] + rs(1), dx * rr(14, 36), rs(3), dz * rr(14, 36), rr(.8, 1.3)); fx.soft.put(rnd() < .6 ? G.puff : B.bluePuff, 0, a[0], y + .5, a[1], dz * sg * 7, rr(.6, 2), -dx * sg * 7, rr(.6, .9)); if ((k0 / s | 0) % 4 === 1) fx.bolts.strike(a[0], y + 2.4, a[1], a[0] + rs(4), y + rr(.2, 1), a[1] + rs(4), { w: .10, life: .24, jag: .2, row: R.bolt, branch: 0 }); }
  });
});
ON.strike.soyo = (fx, e) => free(() => {
  const T = paint(R.bolt), B = bits(), n = e.n || 1, last = e.i >= n - 1, f = foeAt(fx, e), [dx, dz] = push(e), a0 = lean(fx, dx, dz), y = f.y + CHEST, bk = Math.cos(a0) < 0 ? -1 : 1;
  cut(fx, f.x, f.h + CHEST, f.z, last ? 10.5 : 6.6, last ? 1.6 : .95, a0 + (last ? -.62 : e.i % 2 ? .9 : -.9) * bk, R.bolt, { bend: last ? .85 : .5, flip: (e.i % 2 ? -1 : 1) * bk, life: last ? .46 : .28, draw: .05, core: .8 }); fx.glow.put(T.star, 0, f.x, y, f.z, 0, 0, 0, last ? 2.1 : 1.2); fling(fx, B.volt, f.x, y, f.z, dx, dz, last ? 22 : 9, 24, 0, 9, .9, 1.2);
  if (last) { cut(fx, f.x, f.h + CHEST, f.z, 9, 1.1, a0 + .75 * bk, R.bolt, { bend: .7, flip: -bk, life: .40, draw: .05, wait: .05, core: .9 }); fx.glow.put(T.burst, 0, f.x, y, f.z, 0, 0, 0, 1.1); slam(fx, f.x, f.z, 4, T, { rock: .5, dust: .7, hot: 1 }); }
});
const FENCES = new Map();
function fence(fx, e, D) {
  const key = (e.team ? 'a' : 'b') + e.foe, was = FENCES.get(key); if (alive(fx, was)) { if (was.till > fx.now + D - .5) return; was.life = 0; }
  free(() => {
    const up2 = (e.stage || 1) > 1, FR = up2 ? 6 : 5.4, FH = up2 ? 4.3 : 3.4, FN = up2 ? 15 : 12, p = fx.piece('w-fence'), T = paint(R.bolt), B = bits(), q = fx.round?.off?.[1 - e.team]?.[e.foe], home = -(q?.dir ?? (e.team ? 1 : -1)); let x = 0, z = 0, on = false, end = D, n = 0;
    const s = fx.run([p], D + .5, (t, dt) => { const f = foeAt(fx, e); if (!on) { x = f.x; z = f.z; on = true; } else { const k = Math.min(1, dt * 9); x += (f.x - x) * k; z += (f.z - z) * k; } if (t < end && !live(fx, 1 - e.team, e.foe)) end = t; const up = easeOut(clamp01(t / .16), 2), out = clamp01((t - end) / .45); p.at(x, z, home, 0).t(t, out).P(FR, 1.42, FH, R.bolt).Q(up, FN, 1 + .8 * (1 - smooth(0, .4, t))); if (dt > 0 && t < end) for (n += dt * 11; n >= 1; n--) { const a = rs(1.42), X = x + home * Math.cos(a) * FR, Z = z + Math.sin(a) * FR; fx.soft.put(G.puff, 0, X, fx.h(X, Z) + .3, Z, rs(1.6), rr(.3, 1.1), rs(1.6), rr(.45, .75)); if (rnd() < .3) fx.glow.put(B.volt, 0, X, fx.h(X, Z) + rr(2, 3), Z, rs(1), rr(2, 5), rs(1), rr(.5, .8)); } });
    s.till = fx.now + D; FENCES.set(key, s); const f = foeAt(fx, e); for (let i = 0; i < 9; i++) { const a = (i / 8 * 2 - 1) * 1.42, X = f.x + home * Math.cos(a) * FR, Z = f.z + Math.sin(a) * FR; fx.soft.put(G.puff, 0, X, fx.h(X, Z) + .4, Z, home * Math.cos(a) * 5, rr(1, 3), Math.sin(a) * 5, rr(.7, 1)); }
  });
}
ON.pin.soyo = (fx, e) => fence(fx, e, span(e));

// ───────── 정군산 참(황충, 햇빛): 높은 데서 내리닫는 좁은 획이 말을 따라오고, 그 끝에서 한 칼이 하늘에서 땅까지 곧게 떨어진다. 걸려든 적장에게는 획이 하나 더 겹친다
const RIPE = new Map(), caught = (fx, e) => { const q = fx.round?.off?.[1 - e.team]?.[e.foe], T = fx.round?.tick ?? 0; return !!q && ['slowT', 'rootT', 'walkT', 'stun', 'heldT', 'haltT'].some(k => (q[k] | 0) > T + 1) || q?.st === 'cast'; };
CAST.jeonggun = none;
ON.rush.jeonggun = (fx, e) => free(() => {
  const T = paint(R.sun), D = span(e), f0 = foeAt(fx, e), A = [e.x, e.z], l = Math.hypot(f0.x - e.x, f0.z - e.z) || 1, dx = (f0.x - e.x) / l, dz = (f0.z - e.z) / l, H = Math.min(11, 5.5 + l * .13) * ((e.stage || 1) > 1 ? 1.14 : 1), p = fx.piece('w-slope'), key = tieKey(e); let d = 0;
  fx.glow.put(T.star, 0, e.x, fx.h(e.x, e.z) + 3, e.z, 0, 0, 0, 1.5); ringDust(fx, e.x, e.z, 1, 9, 9);
  fx.run([p], D + .62, t => {
    const f = foeAt(fx, e), w = meAt(fx, e), u = clamp01(t / D), k = clamp01((t - D - .06) / .54); if (t < D) RIPE.set(key, caught(fx, e)); p.u.uPlace.value.set(A[0] - dx * 2.5, A[1] - dz * 2.5, f.x, f.z); p.t(t, k).P(H * easeOut(clamp01(t / .10), 2), Math.min(1, u + .01), l + 2.5, R.sun).Q((e.stage || 1) > 1 ? 3 : 2);
    for (const far = Math.hypot(w.x - e.x, w.z - e.z); d < far; d += 1.0) { const s = rs(1.6), X = e.x + dx * d - dz * s, Z = e.z + dz * d + dx * s, y = fx.h(X, Z); fx.soft.put(G.puff, 0, X, y + .5, Z, dx * 8 + rs(4), rr(1, 3.4), dz * 8 + rs(4), rr(.7, 1.1)); fx.soft.put(G.chunk, 0, X, y + H * (1 - d / l) * .5 + .4, Z, dx * rr(14, 26), rr(0, 6), dz * rr(14, 26), rr(1.1, 2.3)); if (rnd() < .5) fx.glow.put(T.dash, 0, X, y + rr(.6, 3.4), Z, dx * rr(18, 34), -rr(2, 6), dz * rr(18, 34), rr(.8, 1.3)); }
  });
});
ON.strike.jeonggun = (fx, e) => free(() => {
  const T = paint(R.sun), f = foeAt(fx, e), [dx, dz] = push(e), key = tieKey(e), big = RIPE.get(key) ? 1.25 : 1, k = big * ((e.stage || 1) > 1 ? 1.12 : 1), y = f.y + CHEST, a0 = lean(fx, dx, dz), up = Math.cos(a0) < 0 ? -1 : 1; RIPE.delete(key);
  // 하늘에서 땅까지 곧은 한 획
  cut(fx, f.x, f.h + 5.6 * k, f.z, 19 * k, 5.4 * k, Math.PI / 2 + .26 * up, R.sun, { bend: .20, flip: up, life: .50, draw: .05, core: .2 }); cut(fx, f.x, f.h + 5.4 * k, f.z, 18 * k, 2.9 * k, Math.PI / 2 + .26 * up, R.sun, { bend: .22, flip: up, life: .62, draw: .05, core: 1 }); chop(fx, f.x - dx * 4.5, f.z - dz * 4.5, dx, dz, 9.5 * k, { from: 1.95, to: -.35, sweep: .08, tail: 1.5, tilt: upright(fx, dx, dz), th: .34, h: 2, row: R.sun, life: .46 });
  if (big > 1) { cut(fx, f.x, f.h + 4.4, f.z, 13, 1.3, Math.PI / 2 - .42 * up, R.sun, { bend: .3, flip: -up, life: .5, draw: .05, wait: .07, core: 1 }); fx.glow.put(T.burst, .07, f.x, y, f.z, 0, 0, 0, 1.7); }
  fx.glow.put(T.star, 0, f.x, y, f.z, 0, 0, 0, 2.6 * k); fx.glow.put(T.glow, 0, f.x, y, f.z, 0, 0, 0, 1.7 * k); slam(fx, f.x, f.z, 5.4 * k, T, { crack: 1, hot: 1, dust: 1.2, rock: 2, life: 2.6 }); fling(fx, G.chunk, f.x, f.y + .6, f.z, dx, dz, 16 * k, 17, 4, 13, .7, 1.7, 'soft'); fling(fx, T.dash, f.x, y, f.z, dx, dz, 20 * k, 26, 0, 10, .7, 1.2); sparks(fx, T.spark, f.x, y, f.z, 14, 13, 2, 12, 1.1);
});

// ───────── 꽃살 세 대(손상향, 분홍): 꽃을 매단 화살이 맞을 때마다 발밑에서 모란이 피고, 다 맞으면 만발한 꽃밭과 덩굴이 bind초 동안 발을 묶는다
const BEDS = new Map(), over = (fx, S) => S.gone || !alive(fx, S.show);      // 이미 걷히는 중인가
function bed(fx, e, want, till) {
  const key = (e.team ? 'a' : 'b') + e.foe, now = fx.now; let S = BEDS.get(key); if (S && over(fx, S)) S = null;
  if (!S) { if (!pics.foes) return null; S = { want: 0, till: now + 1.2, root: 0, gone: 0 }; free(() => {
    const n = e.n || 3, big = (e.stage || 1) > 1, p = fx.piece('w-bed'), v = fx.piece('w-vine'), T = paint(R.pink); p.u.uMap.value = pics.foes; let g = 0, end = null; const q = S;
    q.show = fx.run([p, v], 30, (t, dt) => { const f = foeAt(fx, e), done = fx.now >= q.till || !live(fx, 1 - e.team, e.foe); if (done && end === null) { end = t; q.gone = 1; for (let i = 0; i < 26; i++) { const a = rnd() * TAU; fx.glow.put(T.petal, 0, f.x + Math.cos(a) * 3, fx.h(f.x, f.z) + rr(.5, 3), f.z + Math.sin(a) * 3, Math.cos(a) * 5, rr(3, 9), Math.sin(a) * 5, rr(.9, 1.5)); } } const out = end === null ? 0 : clamp01((t - end) / .55); if (out >= 1) q.show.life = 0; g += (q.want - g) * Math.min(1, dt * 11); const r = big ? 3.5 : 3.1; p.at(f.x, f.z); p.t(t, out).P(r, big ? 2.0 : 1.8, Math.min(13, 5 + n * 2), R.pink).Q(g, q.root ? 1 : .45, out * 2.4); v.at(f.x, f.z, 1, 0, 0, 0, r * 1.5, r * 1.5); v.t(t, out).P(r, q.root ? easeOut(clamp01((fx.now - q.root) / .35), 2) : 0, 1, R.pink); if (dt > 0 && end === null && rnd() < dt * (q.root ? 14 : 5)) { const a = rnd() * TAU; fx.soft.put(T.petal, 0, f.x + Math.cos(a) * r, fx.h(f.x, f.z) + rr(1, 2.6), f.z + Math.sin(a) * r, rs(1.4), rr(.6, 2), rs(1.4), rr(.7, 1.1)); } }); });
    BEDS.set(key, S); }
  S.want = Math.max(S.want, want); S.till = Math.max(S.till, now + till); return S;
}
CAST.kkotsal = (fx, c) => free(() => { const T = paint(R.pink), y = fx.h(c.x, c.z) + HAND; fx.glow.put(T.star, 0, c.x + c.dx * 1.6, y, c.z + c.dz * 1.6, 0, 0, 0, 1.1); });
ON.hunt.kkotsal = (fx, e) => free(() => {                                               // 꽃을 매단 화살이 곧게 난다. 비키면 끝에서 꽃잎으로 흩어진다
  const T = paint(R.pink), a = card(fx, RECT.bloom[2 + e.i % 4]), p = fx.piece('w-red'), b = fx.piece('orb'); let m = 0;
  const w = fly(fx, e, a ? [p, b, a] : [p, b], { row: R.pink, from: HAND + .2, wide: 1.15, end: .32, miss: .5, lost(w) { wane(fx, w, R.pink, 6); for (let i = 0; i < 16; i++) fx.soft.put(T.petal, rnd() * .08, w.x + rs(.9), w.y + rs(.8), w.z + rs(.9), w.dx * rr(0, 8) + rs(3), rr(-.5, 3), w.dz * rr(0, 8) + rs(3), rr(.9, 1.5)); } }, (w, t, dt) => {
    const o = Math.max(0, w.over), out = clamp01(o / (w.hit ? .32 : .45)), A = w.tail(15), l = Math.min(w.d, 15); p.u.uPlace.value.set(A[0], A[2], w.x, w.z); p.u.uBox.value.set(1.8, 0, 0, 0); p.t(t, out).P(0, Math.max(1, l), 1, R.pink).Q(A[1], w.y, .06, .74); p.mesh.visible = l > 1 && out < 1; head(b, w, .72, R.pink, t, { ahead: 1.9, tail: 2.2, star: .9 });
    if (a) { const c = F.uCamR.value, f = w.hit ? .12 : .4; pose(a, w.x, w.y, w.z, c.x, c.y, c.z, 2.05 * (1 + (w.hit ? 0 : .5 * out)), R.pink, { turn: t * 15, glow: 1.25, ink: .85 }).t(t, smooth(0, f, o)); a.mesh.visible = o < f; } if (dt > 0 && w.over < 0) for (m += dt * 60; m >= 1; m--) fx.soft.put(T.petal, 0, w.x + rs(.7), w.y + rs(.7), w.z + rs(.7), rs(3), rr(-1, 2), rs(3), rr(.8, 1.3));
  }); fx.glow.put(T.burst, 0, w.x0, w.y, w.z0, 0, 0, 0, .6); fling(fx, T.petal, w.x0, w.y, w.z0, w.dx, w.dz, 6, 13, 0, 4, .7, 1);
});
ON.strike.kkotsal = (fx, e) => { const T = paint(R.pink), n = e.n || 3, f = foeAt(fx, e), y = f.y + CHEST, S = bed(fx, e, (e.i + 1) / n * .72, 1.3); if (S && e.i >= n - 1) S.want = Math.max(S.want, .8); fx.glow.put(T.star, 0, f.x, y, f.z, 0, 0, 0, 1.5); fx.glow.put(T.burst, 0, f.x, y, f.z, 0, 0, 0, .8); fling(fx, T.petal, f.x, y, f.z, ...push(e), 16, 13, 1, 9, 1.4, 1.3); sparks(fx, T.spark, f.x, y, f.z, 8, 10, 2, 9); ringAt(fx, f.x, f.z, 4.4, .5, R.pink, { life: .5 }); };
ON.root.kkotsal = (fx, e) => { const S = bed(fx, e, 1, span(e)); if (!S) return; S.want = 1; S.till = fx.now + span(e); S.root = fx.now; const T = paint(R.pink), f = foeAt(fx, e); ringAt(fx, f.x, f.z, 6, .8, R.pink, { life: .6 }); fx.glow.put(T.glow, 0, f.x, f.y + 1.5, f.z, 0, 0, 0, 1.5); for (let i = 0; i < 22; i++) { const a = rnd() * TAU, q = rr(4, 10); fx.glow.put(T.petal, 0, f.x, f.y + 1, f.z, Math.cos(a) * q, rr(4, 10), Math.sin(a) * q, rr(1, 1.6)); } };

// ───────── 눈길(초선, 대교, 소교, 분홍): 두 사람 사이에 비단 한 가닥이 이어지고, 적장은 그것을 따라 무기를 내린 채 걸어온다
const SILKS = new Map();
CAST.nungil = (fx, c) => free(() => { const T = paint(R.pink), y = fx.h(c.x, c.z) + 3.6; for (const s of [-.5, .5]) fx.glow.put(T.star, 0, c.x + c.dx - c.dz * s, y, c.z + c.dz + c.dx * s, 0, 0, 0, 1.2); ringAt(fx, c.x, c.z, 4, .4, R.pink, { life: .6 }); });
function silk(fx, e, D, grow) {
  const key = tieKey(e); let S = SILKS.get(key); if (S && !over(fx, S)) { S.till = Math.max(S.till, fx.now + D); return S; }
  S = { till: fx.now + D, gone: 0 }; const q = S; free(() => { const p = fx.piece('w-silk'), T = paint(R.pink); let end = null, m = 0; const big = (e.stage || 1) > 1 ? 1.2 : 1;
    q.show = fx.run([p], 30, (t, dt) => { const w = meAt(fx, e), f = foeAt(fx, e), done = fx.now >= q.till || !live(fx, e.team, e.o) || !live(fx, 1 - e.team, e.foe), d = Math.hypot(f.x - w.x, f.z - w.z) || 1, dx = (f.x - w.x) / d, dz = (f.z - w.z) / d; if (done && end === null) { end = t; q.gone = 1; for (let i = 0; i < 24; i++) { const k = rnd(); fx.soft.put(T.petal, 0, w.x + (f.x - w.x) * k, w.y + 3 + rs(.8), w.z + (f.z - w.z) * k, rs(3), rr(0, 3), rs(3), rr(.8, 1.3)); } } const out = end === null ? 0 : clamp01((t - end) / .5); if (out >= 1) q.show.life = 0;
      p.u.uPlace.value.set(w.x + dx * .8, w.z + dz * .8, f.x - dx * .5, f.z - dz * .5); p.t(t, out).P(.78 * big, easeOut(clamp01(t / grow), 1.3), 0, R.pink).Q(w.y + 3.4, f.y + 3.1, Math.min(1.5, d * .05 + .35), big); if (dt > 0 && end === null) for (m += dt * 26; m >= 1; m--) { const k = rnd() * clamp01(t / grow), X = w.x + (f.x - w.x) * k + rs(1), Z = w.z + (f.z - w.z) * k + rs(1); fx.soft.put(T.petal, 0, X, w.y + 3 + rs(1), Z, -dx * rr(3, 8), rr(-.4, 1), -dz * rr(3, 8), rr(.7, 1.1)); if (t > grow && rnd() < .5) fx.glow.orbit(T.mote, 0, f.x, f.y + 4.2, f.z, 1.5, 1.2, .2, 1); } }); });
  SILKS.set(key, S); return S;
}
ON.hunt.nungil = (fx, e) => free(() => {                                                // 비단이 분홍 빛을 앞세워 곧게 뻗어 간다. 닿으면 두 사람을 잇고, 비키면 끝에서 꽃잎으로 풀린다
  const T = paint(R.pink), p = fx.piece('w-silk'), b = fx.piece('orb'), big = (e.stage || 1) > 1 ? 1.2 : 1; let m = 0;
  fly(fx, e, [p, b], { row: R.pink, from: 3.5, to: 2.9, wide: 1.3, end: .06, miss: .8, got: w => silk(fx, { ...e, foe: w.foe }, .45, .01), lost(w) { wane(fx, w, R.pink, 10, 1.1); for (let i = 0; i < 26; i++) { const [X, Y, Z] = w.at(w.d * Math.sqrt(rnd())); fx.soft.put(T.petal, rnd() * .25, X + rs(.8), Y + rs(.8), Z + rs(.8), w.dx * 2 + rs(2), rr(-.4, 2), w.dz * 2 + rs(2), rr(.8, 1.3)); } } }, (w, t, dt) => {
    const c = meAt(fx, e), o = Math.max(0, w.over), out = w.hit ? clamp01(o / .06) : smooth(.05, .75, o), l = Math.hypot(w.x - c.x, w.z - c.z) || 1, dx = (w.x - c.x) / l, dz = (w.z - c.z) / l; p.u.uPlace.value.set(c.x + dx * .8, c.z + dz * .8, w.x, w.z); p.t(t, out).P(.80 * big, 1, 0, R.pink).Q(c.y + 3.4, w.y, Math.min(1.3, l * .04 + .3), big); p.mesh.visible = l > 2.5 && out < 1; head(b, w, 1.0 * big, R.pink, t, { ahead: .5, tail: 1.8, star: 1.1, out: .5 });
    if (dt > 0 && w.over < 0) for (m += dt * 60; m >= 1; m--) { fx.soft.put(T.petal, 0, w.x + rs(1), w.y + rs(1), w.z + rs(1), -dx * rr(0, 6) + rs(2), rr(-.6, 2), -dz * rr(0, 6) + rs(2), rr(.8, 1.3)); if (rnd() < .5) fx.fire.put(T.mote, 0, w.x + rs(.8), w.y + rs(.8), w.z + rs(.8), rs(1.4), rs(1.4), rs(1.4), rr(.7, 1.1)); }
  });
});
ON.strike.nungil = (fx, e) => { const T = paint(R.pink), f = foeAt(fx, e); fx.glow.put(T.glow, 0, f.x, f.y + 3.4, f.z, 0, 0, 0, 1.4); fx.glow.put(T.star, 0, f.x, f.y + 3.6, f.z, 0, 0, 0, 1.4); ringAt(fx, f.x, f.z, 4.2, .5, R.pink, { life: .7 }); fling(fx, T.petal, f.x, f.y + 3, f.z, ...push(e), 12, 7, 1, 6, 3, 1.1); };
ON.walk.nungil = (fx, e) => { const S = silk(fx, e, span(e), .2); S.till = fx.now + span(e); };

// ───────── 비도(맹획, 축융, 사마가, 독빛): 독 묻은 단도가 돌며 날아가 박히고, 독이 도는 동안 발밑의 핏줄 무늬가 심장처럼 뛴다
const VEINS = new Map();
CAST.bido = none;
ON.hunt.bido = (fx, e) => free(() => {                                                  // 단도가 돌며 곧게 난다. 비키면 땅에 박혀 독이 조금 샌다
  const T = paint(R.venom), a = card(fx, RECT.dagger), p = fx.piece('w-red'), b = fx.piece('orb'), side_ = (e.i || 0) % 2 ? -1 : 1; let m = 0;
  const w = fly(fx, e, a ? [p, b, a] : [p, b], { row: R.venom, from: HAND, sink: 5, wide: 1, end: .62, miss: 1.05, lost(w) { thud(fx, w, .8); fling(fx, DRIP(), w.x, w.y + .4, w.z, w.dx, w.dz, 7, 5, 1, 5, 1.6, 1); fling(fx, FUME(), w.x, w.y + .4, w.z, w.dx, w.dz, 3, 3, 0, 2, 1.4, .8, 'soft'); } }, (w, t, dt) => {
    const { dx, dz } = w, o = Math.max(0, w.over), out = clamp01(o / .34), A = w.tail(12), l = Math.min(w.d, 12); p.u.uPlace.value.set(A[0], A[2], w.x, w.z); p.u.uBox.value.set(1.5, 0, 0, 0); p.t(t, out).P(0, Math.max(1, l), 1, R.venom).Q(A[1], w.y, .05, .66); p.mesh.visible = l > 1 && out < 1; head(b, w, .78, R.venom, t, { tail: 1.7, star: 1 });
    if (a) { const sh = Math.exp(-o * 8) * Math.sin(o * 80); if (w.over < 0) pose(a, w.x, w.y, w.z, dx, 0, dz, 2.45, R.venom, { turn: -t * 34, glow: 1.25, ink: .8 }).t(t, 0); else if (w.hit) { const g = spot(fx, 1 - e.team, w.foe, w.x, w.z); pose(a, g.x - dx * 1.5, g.y + CHEST + .3 * side_, g.z - dz * 1.5, dx, 0, dz, 2.1, R.venom, { turn: -.15 * side_, glow: 1.2, ink: .75 }).t(t, smooth(.36, .6, o)); } else pose(a, w.x - dx * 1.1, w.y + .75, w.z - dz * 1.1, dx * .78, -.62, dz * .78, 2.1, R.venom, { turn: .14 * sh, glow: .8, ink: .9 }).t(t, smooth(.7, 1.03, o)); }
    if (dt > 0 && w.over < 0) for (m += dt * 70; m >= 1; m--) fx.glow.put(DRIP(), 0, w.x + rs(.4), w.y + rs(.4), w.z + rs(.4), dx * rr(2, 9), rr(-1, 2), dz * rr(2, 9), rr(.8, 1.3));
  }); fx.glow.put(T.star, 0, w.x0, w.y, w.z0, 0, 0, 0, .9);
});
const DRIP = () => K.venom ||= like(G.drop, { row: R.venom, v0: .78, s0: .40, s1: .28, life: .7 }), FUME = () => K.fume ||= like(G.puff, { row: R.venom, v0: .80, v1: .52, alpha: .56, add: .08, s0: 1, s1: 2.8, life: .95 });
ON.strike.bido = (fx, e) => free(() => { const T = paint(R.venom), f = foeAt(fx, e), [dx, dz] = push(e), y = f.y + CHEST; fx.glow.put(T.star, 0, f.x, y, f.z, 0, 0, 0, 1.4); fling(fx, DRIP(), f.x, y, f.z, dx, dz, 18, 12, 2, 10, 1.5, 1.4); fling(fx, FUME(), f.x, y, f.z, dx, dz, 5, 5, 0, 3, 1.4, 1, 'soft'); sparks(fx, T.spark, f.x, y, f.z, 8, 11, 1, 8); if (!KNOWS.venom) vein(fx, e, 6); });
const KNOWS = { venom: false };
function vein(fx, e, D) {
  const key = (e.team ? 'a' : 'b') + e.foe; let S = VEINS.get(key); if (S && !over(fx, S)) { S.till = fx.now + D; S.kick = 1; return; }
  S = { till: fx.now + D, gone: 0, kick: 1 }; const q = S; free(() => { const p = fx.piece('w-pulse'), T = paint(R.venom); let end = null, m = 0, was = 0; q.show = fx.run([p], 60, (t, dt) => { const f = foeAt(fx, e), o = fx.round?.off?.[1 - e.team]?.[e.foe], tk = fx.round?.tick ?? 0, done = fx.now >= q.till || !live(fx, 1 - e.team, e.foe) || o && t > .2 && (o.venomT | 0) <= tk; if (done && end === null) { end = t; q.gone = 1; } const out = end === null ? 0 : clamp01((t - end) / .5); if (out >= 1) q.show.life = 0; const h = t % .95, b = Math.exp(-h * 9) + (h > .24 ? .75 * Math.exp(-(h - .24) * 8) : 0) + (q.kick || 0) * .6; q.kick = (q.kick || 0) * Math.exp(-dt * 5); p.at(f.x, f.z, 1, 0, 0, 0, 5, 5); p.t(t, out).P(5, clamp01(h / .6), Math.max(.34, Math.min(1.2, b)), R.venom);
      if (dt > 0 && end === null) { if (h < was) { fx.glow.put(T.glow, 0, f.x, f.y + 1.8, f.z, 0, 0, 0, 1.2); for (let i = 0; i < 7; i++) fx.glow.put(DRIP(), 0, f.x + rs(.9), f.y + rr(1.6, 3.4), f.z + rs(.7), rs(3), rr(1, 5), rs(3), rr(.8, 1.4)); } was = h; for (m += dt * 13; m >= 1; m--) { fx.soft.put(FUME(), 0, f.x + rs(1.3), f.y + rr(1.2, 3), f.z + rs(1), rs(.8), rr(1.4, 3.2), rs(.8), rr(.6, 1)); fx.glow.put(DRIP(), 0, f.x + rs(.8), f.y + rr(1.4, 2.8), f.z + rs(.6), rs(.6), rr(-1, 1), rs(.6), rr(.7, 1.1)); } } }); });
  VEINS.set(key, S);
}
ON.venom.bido = (fx, e) => { KNOWS.venom = true; vein(fx, e, span(e)); };

// ───────── 소리. [이름, 크기, 늦춤]. 한 순간에 셋을 넘지 않고 하나만 크게
SND.baekhap = [['roar-wave', .55]]; SND_AT.rush.baekhap = [['gallop-by', .8]]; SND_AT.toss.baekhap = [['swing-big', 1], ['leap-up', .8, .36], ['wind-slash', .6, .46]]; SND_AT.strike.baekhap = SND_AT.last.baekhap = [['slam', 1], ['earth-crack', .75, .04], ['rock', .6, .16]];
SND.wonmun = []; SND_AT.hunt.wonmun = [['arrow-great', 1], ['bow-shot', .7, .045], ['wind-slash', .55, .16]]; SND_AT.strike.wonmun = SND_AT.last.wonmun = [['pierce-hit', 1], ['strike-last', .75, .03], ['slam', .5, .06]];
SND.swaesaseul = []; SND_AT.hunt.swaesaseul = [['chain', 1], ['whirl', .5, .03]]; SND_AT.leash.swaesaseul = [['chain', .8, .05], ['splash', .7]]; SND_AT.strike.swaesaseul = SND_AT.last.swaesaseul = [['armor', .9]]; SND_AT.hook.swaesaseul = [['chain', .8, .05], ['splash', .7]];
SND.geumsaja = [['tiger', 1]]; SND_AT.rush.geumsaja = [['gallop-by', .8]]; SND_AT.zig.geumsaja = [['dash', .9]]; SND_AT.strike.geumsaja = [['spear', .9], ['swing-light', .5, .045]]; SND_AT.last.geumsaja = [['strike-last', 1], ['cleave-big', .7, .04]];
SND.soyo = []; SND_AT.rush.soyo = [['lightning', .6], ['wind-slash', .9, .05]]; SND_AT.strike.soyo = [['swing-light', .8], ['strike', .7, .02]]; SND_AT.last.soyo = [['strike-last', 1], ['lightning', .6, .05]]; SND_AT.pin.soyo = [['shield-up', .6], ['bells', .35, .06]];
SND.jeonggun = []; SND_AT.rush.jeonggun = [['gallop-by', .9], ['rock', .7, .08]]; SND_AT.strike.jeonggun = SND_AT.last.jeonggun = [['cleave-big', 1], ['earth-crack', .75, .03], ['strike-last', .6, .07]];
SND.kkotsal = []; SND_AT.hunt.kkotsal = [['bow-shot', .9], ['arrow-fly', .5, .02]]; SND_AT.strike.kkotsal = SND_AT.last.kkotsal = [['pierce-hit', .75], ['bells', .3, .04]]; SND_AT.root.kkotsal = [['bells', .8], ['spirit', .5, .05]];
SND.nungil = [['bells', .5]]; SND_AT.hunt.nungil = [['spirit', .8]]; SND_AT.strike.nungil = SND_AT.last.nungil = []; SND_AT.walk.nungil = [['zither', .75]];
SND.bido = []; SND_AT.hunt.bido = [['sword-draw', .55], ['swing-light', .8, .02]]; SND_AT.strike.bido = SND_AT.last.bido = [['pierce-hit', .95], ['splash', .4, .04]]; SND_AT.venom.bido = [];
