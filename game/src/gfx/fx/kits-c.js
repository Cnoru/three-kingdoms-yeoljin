// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 무장기 효과 다: 주유(주홍 불빛) 감녕(청록 물보라와 비단) 손상향(분홍 꽃잎) 황충(저녁놀 주황) 마초(금빛) 여포(핏빛과 먹빛), 그리고 연사 관일시 불화살비. Q는 kits-f.js와 kits-g.js, 서량철기는 kits-h.js가 그린다.
//   define(P)          여기서만 쓰는 큰 조각을 등록한다(FX.create에서 warm보다 먼저)
//   CAST[id](fx, c)    fx/skills.js와 같은 약속. 준비 동작이 끝난 때
//   RUSH HUNT STRIKE LEAP LAND SELF [id](fx, e)   규칙이 보내는 같은 이름의 사건을 그대로(x와 tx는 세계 좌표, t0 t1은 tick). 없는 것은 moves.js의 바탕이 나온다
//   HITS[id](fx, E)    병사가 맞은 자리(HIT[el] 대신)
//   SND, SND_AT        [[소리 이름, 크기, 늦춤], …]
// 움직임은 그래픽카드가 셈한다. 자리와 거리는 m, 잔 알갱이의 크기는 bits.js의 본보기 크기
import { F, R, TAU, rnd, rr, rs, easeOut, clamp01, smooth } from './core.js';
import { CELL, like, FLAT, SEEK, ORBIT } from './bits.js';
import { G } from './matter.js';
import { many } from './skills.js';
import { RAD, CHEST, BASE, paint, side, ringDust, clods, sparks, embers, blast, geyser, fling, spot, span, push, lean, upright, cut, chop, slam } from './moves.js';
import { fly } from './flight.js';

// ───────── 색을 바꾼 재료
const tone = (g, row, o) => like(g, { row, lit: 0, ...o }), seek = { mode: SEEK, drag: 1, grav: 0, lifeV: 0, sizeV: .1, fin: .02, out: .02, life: 1 };
const M = {
  petal: like(G.petal, { row: R.pink, v0: .95, v1: .82, s0: 1.15, s1: .8 }), petalFly: like(G.petal, { row: R.pink, v0: 1, v1: .85, s0: 1.25, s1: .9, grav: 3.2, drag: 1.7, turb: 1.3, life: 1.5 }), petalOrbit: like(G.petal, { mode: ORBIT, row: R.pink, v0: .95, spin: 3.6, life: 1.2, grav: 0, turb: 0, wind: 0 }),
  petalFlat: tone(G.petal, R.pink, { mode: FLAT, v0: .98, v1: .84, s0: .6, s1: 1.6, life: 1.8, sizeV: .08, grav: 0, turb: 0, wind: 0, drag: 5, spin: 0, fin: 0, out: 0, erode: .55, asp: 1 }), heart: tone(G.mote, R.gold, { mode: FLAT, cell: CELL.core, s0: .9, s1: .9, life: 1.5, grav: 0, turb: 0, spin: 0, add: .3 }),
  feather: like(G.petal, { cell: CELL.slim, vary: 1, row: R.pale, v0: 1, v1: .92, s0: 1.5, s1: 1.3, grav: .9, drag: 1.5, turb: 1.5, wind: .5, spin: 2.6, life: 1.9, out: .3 }),
  night: tone(G.puff, R.steel, { v0: .24, v1: .10, alpha: .66 }), nightBig: tone(G.puff, R.steel, { v0: .22, v1: .08, alpha: .62, s0: 2.8, s1: 8.6, life: 1.35 }), ink: tone(G.puff, R.smoke, { v0: .20, v1: .10, alpha: .66 }), inkOrbit: tone(G.puff, R.smoke, { mode: ORBIT, v0: .16, v1: .08, alpha: .55, s0: 1.4, s1: 3, life: .8, spin: 5, grav: -1 }),
  bigPuff: like(G.puff, { s0: 2.8, s1: 8.4, life: 1.5 }), sand: tone(G.puff, R.earth, { v0: .86, v1: .70, alpha: .46, lit: 1, s0: 2.6, s1: 7.4 }), bigFlame: like(G.flame, { s0: 4.4, s1: 8.4, life: 1.05, asp: .56 }), flame2: like(G.flame, { s0: 1.7, s1: 3.2, life: .75 }),
  tongue: tone(G.shine, R.blood, { cell: CELL.tongue, vary: 2, asp: .55, s0: 1.8, s1: 3.4, life: .6, v0: .72, v1: .42, alpha: .92, add: .1 }), inkTongue: tone(G.shine, R.smoke, { cell: CELL.tongue, vary: 2, asp: .55, s0: 2.2, s1: 4.2, life: .65, v0: .10, v1: .06, alpha: .72, add: 0 }),
  fireTail: tone(G.dash, R.fire, { ...seek, s0: 2.3, s1: 1.8, stretch: .100, v0: .74, v1: .56, add: .20 }), fireHead: like(G.ember, { ...seek, s0: 2.9, s1: 2.3, turb: 0, v1: .9, add: .4 }), pinkTail: tone(G.dash, R.pink, { ...seek, s0: .8, s1: .7, stretch: .075, v0: .95, v1: .8, add: .12 }),
  note: tone(G.dizzy, R.pink, { cell: CELL.curl, s0: 1.5, s1: 1.9, life: 1.5, spin: 0, rot: 0, rotV: .3, grav: -1.6, turb: .9, v0: .9 }), daze: tone(G.dizzy, R.pink, { s0: 1.8, s1: 2.3, life: 1.4 }),
  foamOrbit: like(G.foam, { mode: ORBIT, grav: 0, life: 1.3, spin: 1.9, s0: 1.8, s1: 4.2 }), waterOrbit: tone(G.dash, R.water, { mode: ORBIT, stretch: .10, life: .75, spin: 2.4, v0: 1.05, v1: .9, add: .1, s0: .6 }), glowSun: tone(G.glow, R.sun, { s0: 9, s1: 12, life: .4, alpha: .5 }), glowFire: tone(G.glow, R.fire, { s0: 10, s1: 14, life: .5, alpha: .5 }),
  fallStar: tone(G.dash, R.sun, { ...seek, s0: 1.2, s1: 1, stretch: .07, v0: 1, v1: .8 }), goldWind: tone(G.dash, R.gold, { v0: .95, v1: .6, life: .5, s0: .6, stretch: .10 }),
};

// ───────── 새 조각
export function define(P) {
  // 큰 칼빛: 적장의 몸을 가로지르는 붓 한 획. 화면을 본다. uP=(길이, 폭, 기울기, 색띠) uQ=(높이, 휨, 그어지는 시간) uBox=(등 쪽의 먹빛, 1이면 속이 흰 곧은 획)
  P.surf('c-cut', /* glsl */`vec3 surf(vec2 uv,float i){ float u=uv.x*2.-1.,L=uP.x*.5,sh=mix(pow(max(1.-u*u,0.),.74)*(.66+.34*smoothstep(-1.,.5,u)),2.3*pow(max(uv.x,0.),.42)*pow(max(1.-uv.x,0.),.95),uBox.y),w=uP.y*sh*(i<.5?1.34:1.)+.01; vec2 q=vec2(u*L,uQ.y*L*(1.-u*u)+(uv.y-.5)*w-(i<.5?.12*uP.y*sh:0.)); q=rot(q,uP.z); return W(0.,uQ.x,0.)+uCamR*q.x+uCamU*q.y; }`,
  /* glsl */`void main(){ float u=vUv.x,v=vUv.y,ln=uP.x*.09,dr=sat(uAge/max(uQ.z,.01))*1.14,on=smoothstep(dr,dr-.12,u),sd=uSeed+vI*.3,m=texture(uNoise,vec2(v*.34+sd,u*ln*.5-uAge*.7)).a*.62+texture(uNoise,vec2(v*.9+sd,u*ln*1.5-uAge*1.4)).g*.38,f=fray(m,sat((1.-u)*.34*smoothstep(0.,.3,uOut)+uOut*1.12));
    if(vI<.5){ put(ramp(uP.w,.03)*.7,smoothstep(0.,.25,v)*smoothstep(1.,.78,v)*on*f*.74*uAlpha,0.,vFog); return; }
    if(uBox.y>.5){ float k=uQ.y<0.?1.-v:v,s1=texture(uNoise,vec2(k*1.4+sd,u*ln*.26)).g,q=k+(m-.5)*.36+(s1-.5)*.26,hi=smoothstep(.66,.71,q); vec3 g=ramp(uP.w,mix(.36,mix(.68,.97,hi),smoothstep(.34,.39,q))); g=mix(g,ramp(uP.w,.10),smoothstep(.20,.13,q)*.9); put(g*(1.+.22*hi),smoothstep(.02,.09,q)*smoothstep(1.02,.95,q)*smoothstep(-.05,.14,s1*.95-(u-.52)*1.45)*on*f*uAlpha,.10,vFog); return; }
    vec4 c=blade(uP.w,u*ln,v,uAge,sd,1.); c.rgb=mix(c.rgb,mix(INK*1.4,ramp(uP.w,.14),.35),uBox.x*smoothstep(.76,.46,v)); put(c.rgb,c.a*on*f*uAlpha,.10+.28*smoothstep(.84,.95,v),vFog); }`, { order: 43, seg: [34, 3], inst: 2, n: 16, pull: 3 });
  // 휘어 날아가는 화살의 긴 빛: uP=(거리, 앞 끝 0~1, 꼬리의 몫, 반폭) uQ=(위로 휨, 옆으로 휨, 색띠, 쏜 높이) uBox=(속의 희기, 꽂히는 높이, 먹 테)
  P.surf('c-arrow', /* glsl */`vec3 at(float p){ float q=p*(1.-p)*4.; return W(uP.x*p,mix(uQ.w,uBox.y,p)+uQ.x*q,uQ.y*q); }
    vec3 surf(vec2 uv,float i){ float s=1.-uv.x,p1=uP.y,p0=max(0.,p1-uP.z),p=mix(p1,p0,s),w=uP.w*pow(min(s*5.+.004,1.),.8)*pow(max(1.-s*.93,0.),.9); K=step(.004,p1); vec3 a=at(p),b=at(p+.01); return rib(a,b-a,uv.y,w); }`,
  /* glsl */`void main(){ float s=1.-vUv.x,q=vUv.y*2.-1.,L=uP.x*uP.z*.09,m=texture(uNoise,vec2(vUv.y*.30+uSeed,s*L-vUv.x*.1+uAge*2.6)).a*.62+texture(uNoise,vec2(vUv.y*.8+uSeed*2.,s*L*2.4+uAge*4.2)).g*.38,e=abs(q)+(m-.5)*(.40+1.1*s);
    float a=smoothstep(1.02,.84,e)*fray(m,sat(s*1.22-.26+uOut*1.2)),x=steps(.98-e*.62-s*.30+(m-.5)*.34,6.,.45); vec3 c=ramp(uQ.z,x); c=mix(c,mix(ramp(uQ.z,.07),INK,uBox.z),smoothstep(.58-.22*uBox.z,.86-.18*uBox.z,e)*.90); float co=smoothstep(.36,.10,e+s*.62)*uBox.x; c=mix(c,vec3(1.),co); put(c*(1.+co*.8),a*uAlpha,.08+.40*co*(1.-uBox.z*.5),vFog); }`, { order: 42, seg: [40, 2], n: 16, pull: 1.8 });
  // 제비: 뒤로 젖힌 날개와 갈라진 꼬리. uP=(선두, 크기, 높이, 색띠) uQ=(옆, 날갯짓 -1~1)
  P.surf('c-swallow', /* glsl */`vec3 surf(vec2 uv,float i){ vec2 q=(uv*2.-1.)*uP.y; vec3 c=W(uP.x,uP.z,uQ.x),t=normalize(vec3(uPlace.z,0.,uPlace.w)),sd=normalize(cross(t,normalize(c-cameraPosition))); float f=abs(uv.y*2.-1.); return c+t*(q.x-f*f*uP.y*.22*abs(uQ.y))+sd*q.y*(1.-.16*abs(uQ.y))+vec3(0.,f*uQ.y*uP.y*.42,0.); }`,
  /* glsl */`void main(){ vec2 p=vUv*2.-1.; float y=abs(p.y),g=texture(uNoise,p*vec2(.18,.30)+uSeed).a,xc=.30+.16*sin(min(y*3.2,1.57))-.98*pow(y,1.75),th=.30*pow(max(1.-y/.98,0.),.72),wg=abs(p.x-xc)-th,bt=sat((p.x+.46)/1.24),bd=(p.x<-.46||p.x>.78)?1.:y-.165*sqrt(max(sin(PI*pow(bt,1.15)),0.)),ts=sat((-.22-p.x)/.76),tl=(p.x>-.16||p.x<-.98)?1.:abs(y-(.05+.40*pow(ts,1.35)))-.085*(1.-ts*.78);
    float d=min(wg,min(bd,tl))+(g-.5)*.05; if(d>.05) discard; float ld=smoothstep(-.5,.75,(p.x-xc)/max(th,.02))*step(wg,.01),x=steps(.40+.34*ld+.30*(g-.5)+.10*(1.-y),5.,.5); vec3 c=ramp(uP.w,x); c=mix(c,vec3(1.),smoothstep(.62,.92,ld)*.85); c=mix(c,vec3(1.,.97,.95),smoothstep(.02,-.05,bd)*smoothstep(-.42,.10,p.x)*.92); c=mix(c,ramp(uP.w,.30),smoothstep(.50,.60,p.x)*step(bd,0.)); c=mix(c,ramp(uP.w,.04),smoothstep(-.042,-.006,d)*.95); put(c,smoothstep(.05,.0,d)*uAlpha*(1.-uOut),.10,vFog); }`, { order: 44, seg: [2, 10], n: 8, pull: 2.4 });
  // 쇠사슬과 갈고리. uP=(앞 끝, 뒤 끝, 고리의 반폭, 물들임 색띠) uQ=(높이, 출렁임) uBox=(1이면 갈고리를 감춘다, 1이면 쇠사슬 대신 꼰 밧줄)
  P.surf('c-chain', /* glsl */`vec3 at(float s){ float d=mix(uP.y,uP.x,s),k=sin(s*PI); return W(d,uQ.x+sin(d*.55-uAge*26.)*uQ.y*k*.8,cos(d*.42-uAge*21.)*uQ.y*k); }
    vec3 surf(vec2 uv,float i){ vec3 a=at(uv.x),b=at(uv.x+.006),r=rib(a,b-a,uv.y,uP.z),e=at(1.); K=i<.5?1.:1.-uBox.x; vec3 t=normalize(vec3(uPlace.z,0.,uPlace.w)),sd=normalize(cross(t,normalize(e-cameraPosition))); vec2 q=(uv*2.-1.)*uP.z*4.2; return i<.5?r:e+t*(q.x+uP.z*2.6)+sd*q.y; }`,
  /* glsl */`void main(){ float d,x,n=texture(uNoise,vUv*vec2(3.,.4)+vI*.3).a,cord=0.; if(vI<.5&&uBox.y>.5){ float v=vUv.y*2.-1.,s=fract(vUv.x*max(uP.x-uP.y,.01)/(uP.z*1.8)+v*.34),b=sin(s*PI); cord=1.; d=abs(v)-.60-.08*b; x=.34+.34*b+.24*v+(n-.5)*.34; x-=smoothstep(.16,.03,min(s,1.-s))*.34; } else if(vI<.5){ float U=vUv.x*max(uP.x-uP.y,.01)/(uP.z*2.6),v=vUv.y*2.-1.; vec2 a=vec2((fract(U)-.5)*2.6,v),b=vec2((fract(U+.5)-.5)*2.6,v); float da=abs(length(vec2(max(abs(a.x)-.45,0.),a.y))-.60)-.21,db=length(vec2(max(abs(b.x)-.55,0.),b.y))-.25; d=min(da,db); x=.46+.30*v+(n-.5)*.3+(db<da?.10:0.); }
    else { vec2 p=vUv*2.-1.; p.x+=.12; float cr=max(length(p-vec2(-.05,0.))-.74,-(length(p-vec2(.20,.24))-.60)),sp=max(abs(p.y+.02)-.12*(1.-sat((p.x+.9)/1.1)*.4),abs(p.x+.62)-.34); d=min(cr,sp); x=.66+.34*p.y+.25*p.x+(n-.5)*.3; }
    if(d>.06) discard; vec3 c=mix(ramp(13.,steps(x,5.,.45)),ramp(uP.w,steps(x+.06,5.,.45)),mix(.42,1.,cord)); c=mix(c,vec3(1.),smoothstep(.78,.92,x)*.7*(1.-cord)); c=mix(c,INK*1.5,smoothstep(-.12,-.04,d)*.95); put(c,smoothstep(.06,.0,d)*uAlpha*(1.-uOut),.05,vFog); }`, { order: 43, seg: [90, 1], inst: 2, n: 18, pull: 1.8 });
  // 소용돌이치는 물마루: 안쪽으로 감겨 드는 물의 벽 여러 갈래. uP=(반지름, 높이, 도는 빠르기, 갈래 수) uQ=(감긴 각, 솟은 정도)
  P.surf('c-maelstrom', /* glsl */`vec3 surf(vec2 uv,float i){ float N=uP.w; K=step(i,N-.5); float s=uv.x,v=uv.y,w=1.-v,a=i*TAU/N+uSeed*6.+uAge*uP.z+s*uQ.x,R=uP.x*(1.02-.80*pow(s,.80)),bw=pow(max(sin(PI*min(s*.95+.03,1.)),0.),.50),h=uP.y*uQ.y*bw*(1.-.50*s)*(.62+.76*texture(uNoise,vec2(s*.55+i*.37+uSeed,uAge*.22+i*.4)).r)*(1.-.85*uOut)*(1.-.48*smoothstep(.0,.9,-dot(vec2(cos(a),sin(a)),normalize(uCamF.xz))));
      vec2 A=vec2(-.62,-.04),B=vec2(-.46,.80),C=vec2(.02,1.20),E=vec2(.58,.66+.12*sin(s*14.+uAge*7.+i)),q=A*w*w*w+3.*B*w*w*v+3.*C*w*v*v+E*v*v*v; float r=R-q.x*h; return W(cos(a)*r,q.y*h,sin(a)*r); }`,
  /* glsl */`void main(){ float u=vUv.x,v=vUv.y,t=uAge,W=uP.x*.16; float a=texture(uNoise,vec2(u*W*1.4+vI*.4-t*.30,v*.26-t*.75)).a,b=texture(uNoise,vec2(u*W*.7+vI*.2-t*.18,v*.42-t*.55)).r,n=a*.6+b*.4,sd=smoothstep(0.,.07,u+(n-.5)*.10)*smoothstep(1.,.88,u+(n-.5)*.12);
    float x=steps(.14+.42*v+(n-.5)*.55+.10*smoothstep(.4,.7,v),6.,.42); vec3 c=ramp(9.,x); c=mix(c,ramp(9.,.05),smoothstep(.36,.20,n)*.7*(1.-v)); float lace=brush(5.,u*W*1.2+vI*.3-t*.16,sat((v-.40)*1.8)),lip=smoothstep(.78,.94,v+(n-.5)*.26),fo=max(lip,smoothstep(.25,.6,lace)*smoothstep(.40,.75,v)); c=mix(c,ramp(9.,.95),fo);
    float al=sd*smoothstep(1.,.95,v+(a-.5)*.18)*smoothstep(0.,.10,v+(b-.5)*.10)*fray(n,sat(uOut*1.15)); put(c*mix(vec3(1.),day(),.45),al*.96*uAlpha,0.,vFog); }`, { order: 33, seg: [36, 8], inst: 5, n: 2, pull: 1.2 });
  // 불타는 배: 둘레의 뒤쪽에 늘어선다. uP=(반지름, 높이, 솟은 정도, 탄 정도 0~1) uQ=(폭, 수, 벌어진 각)
  P.surf('c-sail', /* glsl */`vec3 surf(vec2 uv,float i){ float N=uQ.y; K=step(i,N-.5)*step(.01,uP.z); vec2 f=normalize(uCamF.xz),r=normalize(uCamR.xz); float h=.5+.5*sin(i*2.4+1.3+uSeed*6.28),g=.5+.5*sin(i*4.1+.7+uSeed*6.28),b=((i+.5)/N-.5)*uQ.z+(h-.5)*.16; vec2 c=uPlace.xy+(f*cos(b)+r*sin(b))*uP.x*(.92+.16*g);
      float H=uP.y*(.80+.36*g),x=uv.x*2.-1.,y=uv.y,wd=uQ.x*(.86+.28*h)*.5,bl=max(1.-x*x*1.6,0.)*sin(PI*sat(y*1.1-.12))*1.4*(1.+.22*sin(uAge*5.+i+y*3.)); vec2 q=rot(vec2(x*wd,y*H*uP.z),(h-.5)*.16+sin(uAge*1.9+i*2.)*.035),w=c+r*q.x-f*bl; return vec3(w.x,gy(c)-.25+q.y*1.08,w.y); }`,
  /* glsl */`void main(){ vec2 u=vUv; float y=u.y,x=u.x*2.-1.,g=texture(uNoise,vec2(u.x*.30+vI*.2,u.y*1.6)).a,n=texture(uNoise,u*vec2(.34,.46)+vI*.17+uSeed).r,m=texture(uNoise,u*vec2(1.1,1.5)+vI*.3).r,fl=.75+.25*sin(uAge*13.+vI*2.+y*5.);
    float hb=.012+.12*x*x*x*x,ht=.105+.03*x*x+.12*pow(abs(x),6.),hd=max(hb-y,y-ht),ys=(y-.17)/.83,hw=.80*(1.-.28*max(ys,0.)),sx=x/hw,top=.92+.04*(sx+1.),sd=max(max(-ys,ys-top),(abs(sx)-1.)*hw*.6),ms=max(abs(x+.10)-.034,max(.08-y,y-.985)); if(min(hd,min(sd,ms))>0.) discard;
    float bt=smoothstep(.41,.46,abs(fract(ys*6.)-.5)); vec3 c=ramp(6.,steps(.20+.24*(1.-sx*sx)+.14*ys+(g-.5)*.30,5.,.5)); c=mix(c,ramp(3.,.34),smoothstep(.5,.0,abs(ys-.52)*9.)*.55); c=mix(c,ramp(6.,.05),bt*.85); c=mix(c,INK,smoothstep(-.030,-.008,sd)); float sail=step(sd,0.),q=ys*.46+n*.70+m*.18-(uP.w*1.52-.10);
    c+=ramp(0.,.46)*.30*(1.-ys)*fl; c=mix(c,vec3(.018,.010,.006),smoothstep(.24,.08,q)*.92); float hot=smoothstep(.12,.02,q)*(1.-smoothstep(.0,-.05,q))*sail,a=sail*(1.-smoothstep(-.02,-.06,q)); c=mix(c,ramp(0.,.52+.36*m),hot);
    float mk=step(ms,0.),hk=step(hd,0.); c=mix(mix(c,INK*1.6,.94),c,a*(1.-mk)); a=max(a,mk*step(uP.w,.90)); if(hk>.5){ c=ramp(11.,steps(.16+.42*smoothstep(hb,ht,y)+(g-.5)*.34-.10*smoothstep(.30,.42,abs(fract((y-hb)*22.)-.5)),5.,.5)); c=mix(c,ramp(3.,.42),smoothstep(-.030,-.018,y-ht)*.8); c=mix(c,INK,smoothstep(-.012,-.003,hd)); float qh=n*.8+m*.2-uP.w*.62; hot=smoothstep(.10,.0,abs(qh))*.9; c=mix(c,vec3(.02,.012,.008),smoothstep(.06,-.04,qh)*.85); c=mix(c,ramp(0.,.50+.36*m),hot); a=1.; }
    put(c*(1.+hot*.9*fl),a*uAlpha*(1.-uOut),.10*hot,vFog); }`, { order: 29, seg: [8, 10], inst: 9, n: 2, pull: .3 });
  // 지는 해: 붓으로 칠한 둥근 해. 땅에 걸치면 반만 보인다. uP=(반지름, 가운데 높이(반지름의 배), 빛살 길이, 색띠) uQ=(뒤로 물러난 거리)
  P.surf('c-sun', /* glsl */`vec3 surf(vec2 uv,float i){ vec2 q=(uv*2.-1.)*uP.x*1.8,f=normalize(uCamF.xz); vec3 b=W(0.,0.,0.),r=normalize(vec3(uCamR.x,0.,uCamR.z)); b.xz+=f*uQ.x; return b+r*q.x+vec3(0.,1.12,0.)*(q.y+uP.y*uP.x); }`,
  /* glsl */`void main(){ vec2 p=(vUv*2.-1.)*1.8; float r=length(p),an=atan(p.y,p.x)/TAU,g=texture(uNoise,p*vec2(.07,.36)+uSeed).a,g2=texture(uNoise,p*.23+uSeed).r,k=uAlpha*fray(g2*.6+g*.4,uOut*1.1); if(r>1.){ float ry=texture(uNoise,vec2(an*3.+uSeed,r*.10-uAge*.22)).a*.7+texture(uNoise,vec2(an*7.,r*.05-uAge*.3+uSeed)).g*.3,a=smoothstep(.46,.62,ry)*smoothstep(1.+uP.z,1.03,r); put(ramp(uP.w,.62+.2*g),a*.80*k,.30,vFog); return; }
    float y=p.y,bd=smoothstep(.36+.10*g2,.46+.06*g2,abs(fract(y*3.3+.15)-.5))*smoothstep(.30,-.45,y); vec3 c=ramp(uP.w,steps(.54+.26*y+.26*(g-.5)+.14*(1.-r),6.,.5)); c=mix(c,ramp(uP.w,.16),smoothstep(.88,.985,r)*.85); c=mix(c,ramp(uP.w,.10),bd*.80); put(c,(1.-bd*.55)*k,.10,vFog); }`, { order: 31, seg: [1, 1], n: 6, pull: 0 });
  // 사자 갈기: 머리에서 뒤로 흩날리는 굵은 붓결. uP=(선두, 길이, 퍼짐, 색띠) uQ=(높이, 굵기) uBox=(어둡게, 먹빛 붓결)
  P.surf('c-mane', /* glsl */`vec3 at(float s,float i){ float h=.5+.5*sin(i*7.1+uSeed*40.),g=.5+.5*sin(i*3.7+uSeed*70.),b=(i+.5)/18.*TAU+uSeed*6.,L=min(uP.y*(.50+.62*g),uP.x+2.),r=uP.z*(.14+1.02*pow(max(s,0.),.62))*(.55+.60*h),wv=sin(s*6.-uAge*15.+h*9.)*.42*s; return W(uP.x+.6-s*L,uQ.x+sin(b)*r*.80+wv*.7,cos(b)*r+wv); }
    vec3 surf(vec2 uv,float i){ vec3 p=at(uv.x,i),q=at(uv.x+.02,i); return rib(p,p-q,uv.y,uQ.y*(.55+.8*fract(i*.618))*pow(max(sin(PI*pow(uv.x,.5)),0.),.8)+.015); }`,
  /* glsl */`void main(){ float s=vUv.x,b=mod(vI,3.),k=brush(b<1.?0.:1.,s*1.5-uAge*1.3+vI*.27,vUv.y),n=brush(0.,s*1.5-uAge*1.3+vI*.27,vUv.y),e=smoothstep(0.,.05,s)*fray(texture(uNoise,vec2(vUv.y*.5+vI*.13,s*1.3-uAge*.6)).a,sat(s*1.15-.35+uOut*1.2)); vec3 c=mix(ramp(uP.w,.10),ramp(uP.w,steps(.36+.44*k+.22*(1.-s)-.12*b*.5-uBox.x,6.,.5)),smoothstep(.14,.42,k)); c=mix(c,INK*1.6,step(1.5,b)*uBox.y); put(c,max(k,n*.6)*e*uAlpha*.96,.12,vFog); }`, { order: 42, seg: [22, 1], inst: 18, n: 8, pull: 1.8 });
  // 한 점에서 터지는 붓결. uP=(안쪽 반지름, 바깥 반지름, 굵기, 수) uQ=(높이, 휘돌림, 색띠, 먹빛)
  P.surf('c-rays', /* glsl */`vec3 at(float s,float i){ float h=.5+.5*sin(i*7.1+uSeed*40.),g=.5+.5*sin(i*3.7+uSeed*70.),a=(i+.5*h)/uP.w*TAU+uSeed*6.+uQ.y*s*s+.08*sin(s*5.+i),r=mix(uP.x,uP.y*(.60+.52*g),s); return W(0.,uQ.x,0.)+uCamR*cos(a)*r+uCamU*sin(a)*r*.92; }
    vec3 surf(vec2 uv,float i){ K=step(i,uP.w-.5); vec3 p=at(uv.x,i),q=at(uv.x+.03,i); return rib(p,q-p,uv.y,uP.z*(.55+.8*fract(i*.618))*pow(max(sin(PI*pow(uv.x,.6)),0.),.9)+.012); }`,
  /* glsl */`void main(){ float s=vUv.x,b=mod(vI,3.),k=brush(b<1.?0.:1.,s*1.1+vI*.27,vUv.y),n=brush(0.,s*1.1+vI*.27,vUv.y),e=fray(texture(uNoise,vec2(vUv.y*.5+vI*.13,s*.9)).a,sat((1.-s)*.55*uOut+uOut*1.05)); vec3 c=mix(ramp(uQ.z,.08),ramp(uQ.z,steps(.40+.46*k+.14*s-uBox.x,6.,.5)),smoothstep(.14,.42,k)); c=mix(c,INK*1.6,step(1.5,b)*uQ.w); put(c,max(k,n*.6)*e*uAlpha*.96,.14*(1.-step(1.5,b)*uQ.w),vFog); }`, { order: 41, seg: [14, 1], inst: 26, n: 6, pull: 2.4 });
  // 벚꽃 한 송이. 선 것(c-bloom)은 화면을, 누운 것(c-flower)은 하늘을 본다. uP=(반지름, 열린 정도, 돌린 각, 색띠) uQ=(높이)
  const BLOOM = /* glsl */`void main(){ vec2 p=vUv*2.-1.; float op=max(uP.y,.02),r=length(p)/op,f=fract(atan(p.y,p.x)/TAU*5.+.5)-.5,n=texture(uNoise,p*.24+uSeed).a,n2=texture(uNoise,vec2(f*.9,r*.25)+uSeed).a,pt=.58+.42*pow(max(cos(f*PI),0.),.55)-.12*smoothstep(.13,.0,abs(f)),e=r/pt+(n-.5)*.05; if(e>1.) discard;
    vec3 c=ramp(uP.w,steps(.44+.46*smoothstep(.10,.95,e)+(n2-.5)*.34-.16*abs(f)*2.,6.,.5)); c=mix(c,ramp(uP.w,.30),smoothstep(.30,.05,e)*.8); c=mix(c,ramp(uP.w,.14),max(smoothstep(.90,.975,e),smoothstep(.42,.49,abs(f))*smoothstep(.22,.42,e))*.88); float st=smoothstep(.10,.0,abs(fract(f*3.+.5)-.5))*smoothstep(.12,.18,r)*smoothstep(.40,.34,r),dt=smoothstep(.05,.03,length(vec2((fract(f*3.+.5)-.5)*r*.42,r-.39))); c=mix(c,ramp(3.,.78),max(st*.8,max(dt,smoothstep(.13,.10,r)))); put(c,uAlpha*fray(n,uOut*1.15),.05,vFog); }`;
  P.surf('c-bloom', /* glsl */`vec3 surf(vec2 uv,float i){ vec2 q=rot((uv*2.-1.)*uP.x,uP.z); return W(0.,uQ.x,0.)+uCamR*q.x+uCamU*q.y; }`, BLOOM, { order: 40, seg: [1, 1], n: 6, pull: 2 });
  P.surf('c-flower', /* glsl */`vec3 surf(vec2 uv,float i){ vec2 q=rot((uv*2.-1.)*uP.x,uP.z); return W(q.x,.05,q.y); }`, BLOOM, { order: 13, seg: [12, 12], n: 14, pull: .35, flat: true });
  // 몸을 도는 금방울이나 화살. uP=(도는 반지름, 높이, 도는 빠르기, 수) uQ=(크기) uBox.x=1이면 화살
  P.surf('c-bells', /* glsl */`vec3 surf(vec2 uv,float i){ K=step(i,uP.w-.5); float a=i/uP.w*TAU+uAge*uP.z,sw=sin(uAge*11.+i*1.7)*.42,sg=sign(uP.z),b=a+(uv.y*4.-3.)*uQ.x/uP.x*sg,hh=uP.y+(mod(i,3.)-1.)*.75+.20*sin(uAge*2.6+i*2.); vec3 c=W(cos(b)*uP.x,hh,sin(b)*uP.x),t=vec3(-sin(b),0.,cos(b))*sg,sd=normalize(cross(t,normalize(c-cameraPosition))),ar=c+sd*(uv.x*2.-1.)*uQ.x*.9; vec2 q=rot((uv*2.-1.)*uQ.x-vec2(0.,uQ.x*.6),sw); vec3 bl=W(cos(a)*uP.x,uP.y+uQ.x*.6+.18*sin(uAge*3.+i*2.),sin(a)*uP.x)+uCamR*q.x+uCamU*q.y; float fa=(i-(uP.w-1.)*.5)*uBox.y+.03*sin(uAge*3.+i),ph=fract(uAge*uBox.z+i*.382+.35),go=step(ph,.10); vec2 fu=vec2(sin(fa),cos(fa)),fq=fu*(1.3+go*ph*ph*400.+uv.y*2.*uQ.x*max(go,smoothstep(.10,.32,ph)))+vec2(fu.y,-fu.x)*(uv.x*2.-1.)*uQ.x*1.35; vec3 fn=W(0.,uP.y,0.)+uCamR*fq.x+uCamU*fq.y; return uBox.x>1.5?fn:uBox.x>.5?ar:bl; }`,
  /* glsl */`void main(){ vec2 p=vUv*2.-1.; if(uBox.x>.5){ if(uBox.x<1.5) p.y=vUv.y*4.-3.; float ax=abs(p.x),bk=sat((-p.y-.2)/2.8),gn=texture(uNoise,vec2(p.x*.5+vI*.3,p.y*.35-uAge*1.6)).a; if(uBox.x<1.5&&p.y<-.78){ float wv=ax/(.34*(1.-bk*.75))+(gn-.5)*.9; float al=smoothstep(1.,.80,wv)*smoothstep(1.,.35,bk+(gn-.5)*.5); vec3 c=mix(ramp(15.,steps(.86-.40*bk-.25*wv,5.,.45)),ramp(15.,.10),smoothstep(.62,.86,wv)*.8); put(c,al*uAlpha*(1.-uOut),.10,vFog); return; } float sh=max(ax-.040,max(-.80-p.y,p.y-.56)),hd=max(ax-.17*sat((.98-p.y)/.44),.50-p.y),fl=max(ax-.19*smoothstep(-.98,-.72,p.y),max(-.96-p.y,p.y+.50+.5*ax)),d=min(sh,min(hd,fl)); if(d>.030) discard; vec3 c=hd<sh&&hd<fl?ramp(13.,steps(.62+.3*sign(p.x)*step(.012,ax),5.,.5)):fl<sh?ramp(15.,steps(.62+.25*sin(p.y*46.),4.,.5)):ramp(3.,.52); c=mix(c,INK*1.4,smoothstep(-.028,-.004,d)*.9); put(c,smoothstep(.030,.0,d)*uAlpha*(1.-uOut),.06,vFog); return; } float w=mix(.30,.66,smoothstep(.50,-.52,p.y))+.10*smoothstep(-.38,-.56,p.y),bd=max(abs(p.x)-w*sqrt(sat(1.-pow(sat((p.y-.05)/.52),2.))),max(-.60-p.y,p.y-.57)),kn=abs(length(p-vec2(0.,.70))-.13)-.055,cl=length(p-vec2(0.,-.70))-.15,d=min(bd,min(kn,cl)); if(d>.04) discard; float x=steps(.50+.34*(-p.x*.8)+.18*p.y+smoothstep(.10,.0,abs(p.x+.26))*.3,5.,.5); x=mix(x,.16,smoothstep(.05,.02,abs(p.y+.30))*step(bd,0.)); vec3 c=ramp(3.,x); c=mix(c,INK*1.6,smoothstep(-.13,-.04,d)); put(c*1.05,smoothstep(.04,.0,d)*uAlpha*(1.-uOut),.10,vFog); }`, { order: 44, seg: [1, 12], inst: 7, n: 4, pull: 1.4 });
  // 끝이 말려 드는 바람결(옛 그림의 바람 무늬). 저절로 그어졌다가 꼬리부터 지워진다. uP=(내닫는 거리, 옆 반폭, 높이, 색띠) uQ=(굵기, 앞뒤로 흩어진 길이)
  P.surf('c-curl', /* glsl */`vec2 path(float s,float A,float R,float sg){ float k=max(s-.55,0.)/.45,a=k*8.4,r=R*(1.-.66*k); vec2 l=vec2(-(.55-s)/.55*A,sin(s*9.)*.35*(1.-s/.55)),c=vec2(sin(a)*r,sg*(R-cos(a)*r)); return s<.55?l:c; }
    vec3 at(float s,float i){ float h=.5+.5*sin(i*7.1+uSeed*40.),g=.5+.5*sin(i*3.7+uSeed*70.),t=max(uAge-g*.42,0.),sg=mod(i,3.)<1.5?1.:-1.,R=1.3+1.3*h; vec2 q=path(s,7.+7.*g,R,sg); return W(-g*uQ.y-uP.x*.12+uP.x*(1.-pow(1.-sat(t/1.25),1.7))+q.x,(sg>0.?.9:1.2+2.*R)+h*uP.z+q.y,((i+.5)/10.*2.-1.)*uP.y+(h-.5)*3.); }
    vec3 surf(vec2 uv,float i){ float s=uv.x; vec3 a=at(s,i),b=at(s+.012,i); return rib(a,b-a,uv.y,uQ.x*(.08+.92*pow(max(sin(PI*pow(s,.64)),0.),.8))); }`,
  /* glsl */`void main(){ float s=vUv.x,g=.5+.5*sin(vI*3.7+uSeed*70.),t=uAge-g*.42,rv=t/.42*1.1,er=(t-.50)/.62*1.15,v=(mod(vI,3.)<1.5?1.:-1.)*uPlace.z>0.?vUv.y:1.-vUv.y,m=texture(uNoise,vec2(s*1.6+vI*.3,v*.35)).a*.6+texture(uNoise,vec2(s*4.+vI*.3,v*.9)).g*.4,e=min(abs(v-.26)/.22+.9*smoothstep(.90,1.,s),min(abs(v-.66)/.12+1.6*smoothstep(.74,.90,s)+1.6*smoothstep(.16,.04,s),abs(v-.90)/.07+1.6*smoothstep(.52,.70,s)+1.6*smoothstep(.34,.20,s)))+(m-.5)*.70,al=smoothstep(1.02,.86,e)*smoothstep(rv,rv-.10,s)*smoothstep(er-.02,er+.14,s+(m-.5)*.3)*step(0.,t); vec3 c=ramp(uP.w,steps(.94-.40*e+(m-.5)*.40,5.,.35)); c=mix(c,ramp(uP.w,.14),smoothstep(.66,.88,e)*.86); put(c,al*uAlpha*(1.-uOut),.10,vFog); }`, { order: 42, seg: [54, 1], inst: 10, n: 6, pull: 1.4 });
  // 뒤로 나부끼는 비단 띠: 금테와 마름모 무늬. uP=(길이, 반폭, 벌어짐, 색띠) uQ=(높이, 출렁임, 가닥 수, 늘어짐)
  P.surf('c-silk', /* glsl */`vec3 at(float s,float i){ float h=.5+.5*sin(i*2.7+uSeed*20.),p=s*5.2-uAge*(8.+2.*h)+i*2.1; return W(-.3-s*uP.x*(.82+.26*h),uQ.x+(h-.5)*.9+sin(p)*uQ.y*s-s*s*1.6*uQ.w,((i+.5)/uQ.z-.5)*uP.z*(1.+.8*s)+cos(p*.83+i)*uQ.y*.9*s); }
    vec3 surf(vec2 uv,float i){ K=step(i,uQ.z-.5); float s=uv.x,f=cos(s*5.2-uAge*9.+i*2.1); vec3 a=at(s,i),b=at(s+.02,i); return rib(a,a-b,uv.y,uP.y*(.60+.40*abs(f))*(.55+.45*smoothstep(0.,.12,s))); }`,
  /* glsl */`void main(){ float s=vUv.x,v=vUv.y*2.-1.,a=abs(v),f=cos(s*5.2-uAge*9.+vI*2.1),g=texture(uNoise,vec2(s*.9+vI*.3,v*.3)).a; if(s>1.-.10*(1.-a)) discard; vec3 c=ramp(uP.w,steps(.46+.30*f+.24*(g-.5),5.,.5)); float q=abs(fract(s*uP.x*.9)-.5)*1.3+a*.9; c=mix(c,ramp(3.,.70),smoothstep(.34,.28,q)); c=mix(c,ramp(3.,steps(.56+.28*f,4.,.5)),smoothstep(.62,.68,a)); c=mix(c,INK*1.3,smoothstep(.07,.03,abs(a-.64))*.75); c=mix(c,INK,max(smoothstep(.86,.95,a),smoothstep(.965,.985,s+.10*(1.-a)))*.95); put(c,smoothstep(1.03,.96,a)*uAlpha*(1.-uOut),.04,vFog); }`, { order: 41, seg: [30, 1], inst: 4, n: 3, pull: .6 });
}

// ───────── 함께 쓰는 손놀림
const back = t => { const e = clamp01(t) - 1; return 1 + 2.4 * e * e * e + 1.4 * e * e; };      // 살짝 넘쳤다가 멎는다
const ringAt = (fx, x, z, r, w, row, life = .6, o = {}) => fx.stamp('ring', x, z, 1, 0, { box: [0, 0, r * 1.2, r * 1.2], P: [r, w, row, o.teeth || 0], Q: [o.from ?? .12, o.pow ?? 2.3, o.in ?? 1], life, wait: o.wait || 0 });
const foeOf = (fx, e) => spot(fx, 1 - e.team, e.foe, e.tx ?? e.x, e.tz ?? e.z), meOf = (fx, e) => spot(fx, e.team, e.o, e.x, e.z), isLast = e => (e.i || 0) >= (e.n || 1) - 1;
// 땅에 핀 작은 꽃(잔 알갱이 다섯 장)
function flower(fx, x, z, k = 1, wait = 0) { const a0 = rnd() * TAU; for (let i = 0; i < 5; i++) { const a = a0 + i / 5 * TAU, c = Math.cos(a), s = Math.sin(a), d = .42 * k; fx.low.put(M.petalFlat, wait, x + c * d, 0, z + s * d, c * 1.1 * k, 0, s * 1.1 * k, k, a); } fx.low.put(M.heart, wait, x, 0, z, 0, 0, 0, k); }
function petals(fx, x, y, z, n, v, k = 1, wait = 0) { for (let i = 0; i < n; i++) { const a = rnd() * TAU, q = v * rr(.3, 1); fx.soft.put(M.petalFly, wait + rnd() * .03, x, y, z, Math.cos(a) * q, rr(-1, 6), Math.sin(a) * q, k * rr(.7, 1.3)); } }
function feathers(fx, x, y, z, r, n, v = 2) { for (let i = 0; i < n; i++) { const a = rnd() * TAU; fx.soft.put(M.feather, rnd() * .06, x + rs(r), y + rs(.6), z + rs(r), Math.cos(a) * v * rr(.3, 1), rr(.4, 3.4), Math.sin(a) * v * rr(.3, 1), rr(.7, 1.2)); } }
// 먹빛 등을 가진 칼빛(여포). 나머지 뜻은 moves.js의 cut과 같다
function inkCut(fx, x, h, z, L, w, roll, row, { bend = .10, wait = 0, life = .42, ink = 1, draw = .05, line = 0 } = {}) { fx.later(wait, () => { const p = fx.piece('c-cut').at(x, z, 1, 0, ink, line, 1, 1); fx.run([p], life, t => p.t(t, smooth(life * .34, life, t)).P(L * (1 + .06 * t / life), w, roll, row).Q(h, bend, draw)); }); }
// 화면 안쪽으로 k(m) 물러난 자리. 사람 뒤에 그림을 세울 때 쓴다
const away = k => { const f = F.uCamF.value, l = Math.hypot(f.x, f.z) || 1; return [f.x / l * k, f.z / l * k]; };
// 한 점에서 터지는 붓결(갈기, 햇살, 핏빛 가시). behind(m)만큼 사람 뒤에 서고, dark만큼 어둡다
function rays(fx, x, h, z, r0, r1, w, n, row, { curl = .3, life = .5, ink = 0, wait = 0, behind = 0, dark = 0 } = {}) { fx.later(wait, () => { const [bx, bz] = away(behind), p = fx.piece('c-rays').at(x + bx, z + bz, 1, 0, dark, 0, 1, 1); fx.run([p], life, t => { const e = easeOut(t / (life * .45), 3), s = smooth(life * .3, life, t); p.t(t, s).P(r0 + (r1 * .55 - r0) * s, r0 + (r1 - r0) * (.25 + .75 * e), w, n).Q(h, curl, row, ink); }); }); }
// 꽃 한 송이가 활짝 핀다. flat이면 땅에 눕는다
function bloom(fx, x, z, r, { h = CHEST, life = .8, row = R.pink, wait = 0, flat = false, rot = rnd() * TAU, turn = .5, open = .2, alpha = 1, behind = 0 } = {}) { fx.later(wait, () => { const [bx, bz] = away(behind), p = fx.piece(flat ? 'c-flower' : 'c-bloom').at(x + bx, z + bz); p.u.uAlpha.value = alpha; fx.run([p], life, t => p.t(t, smooth(life * .45, life, t)).P(r, back(t / open), rot + turn * easeOut(t / life, 2), row).Q(h)); }); }
// 지는 해. h0에서 h1(반지름의 배)로 가라앉는다. at()이 있으면 따라간다
function sunset(fx, x, z, r, { h0 = .5, h1 = -.4, life = 1, rays: ry = .5, behind = 1.4, row = R.sun, wait = 0, alpha = 1, at } = {}) { fx.later(wait, () => { const p = fx.piece('c-sun').at(x, z); p.u.uAlpha.value = alpha; fx.run([p], life, t => { const u = t / life, o = at?.(); if (o) p.at(o.x, o.z); p.t(t, smooth(.55, 1, u)).P(r * back(t / .16), h0 + (h1 - h0) * u * u, ry * (1 - .4 * u), row).Q(behind); }); }); }
// 활시위를 놓는 빛
function loose(fx, x, z, dx, dz, T, k = 1) { const y = fx.h(x, z) + 2.9, X = x + dx * 1.4, Z = z + dz * 1.4; fx.glow.put(T.star, 0, X, y, Z, 0, 0, 0, 1.2 * k); fx.glow.put(T.burst, 0, X, y, Z, 0, 0, 0, .8 * k); fling(fx, T.dash, X, y, Z, dx, dz, 9 * k, 34, -4, 5, .5, 1); fx.soft.puff(7 * k, G.puff, 0, X, y - 2.2, Z, .6, 8, .5, 2, .75); ringAt(fx, x, z, 3.6 * k, .5, T.row, .4); }
const aimTo = (fx, e) => { if (e.dx !== undefined && e.L > 0) return [e.dx, e.dz, e.L]; const f = foeOf(fx, e), l = Math.hypot(f.x - e.x, f.z - e.z) || 1; return [(f.x - e.x) / l, (f.z - e.z) / l, l]; };
const step = (d0, D, gap, fn) => { for (; d0 < D; d0 += gap) fn(d0); return d0; };

// ───────── 터지는 그림(준비 동작이 끝난 때)과 사건마다의 그림
export { M as MC, petals, flower, feathers, inkCut, rays, bloom, loose, aimTo, step, mantle, away, pinkHit, sunset, claws, bladeHit };
export const CAST = {}, RUSH = {}, HUNT = {}, STRIKE = {}, LEAP = {}, LAND = {}, SELF = {}, HITS = {};

// ═════════ 주유: 주홍 불빛. 불새의 깃, 다섯 줄의 현, 타오르는 돛과 큰불
// 적벽대화(R): 불타는 배의 돛이 뒤쪽에 늘어서고, 불길이 둘레를 닫은 다음 안을 채운다. 타는 땅은 fx.field가 그린다
CAST.jeokbyeok = (fx, c) => {
  const { r } = c.k, x = c.ax, z = c.az, y = fx.h(x, z), a0 = Math.atan2(c.dz, c.dx) + Math.PI, up = c.stage > 1, p = fx.piece('c-sail').at(x, z), N = up ? 9 : 6, W = up ? 3.9 : 3.3, seed = p.u.uSeed.value, Q = r * .94, H0 = up ? 9.6 : 8.8, SP = up ? 4.1 : 3.0; let n = 0;
  const mast = i => { const f = F.uCamF.value, l = Math.hypot(f.x, f.z) || 1, A = f.x / l, B = f.z / l, h = .5 + .5 * Math.sin(i * 2.4 + 1.3 + seed * 6.28), g = .5 + .5 * Math.sin(i * 4.1 + .7 + seed * 6.28), b = ((i + .5) / N - .5) * SP + (h - .5) * .16, C = Math.cos(b), S = Math.sin(b), q = Q * (.92 + .16 * g); return [x + (A * C - B * S) * q, z + (B * C + A * S) * q, H0 * (.8 + .36 * g)]; };
  fx.run([p], W, (t, dt) => {
    const burn = smooth(.2, W - .6, t); p.t(t, smooth(W - .5, W, t)).P(Q, H0, back(t / .32), burn).Q(8.6, N, SP);
    for (n += dt * 50 * (1 - smooth(2.2, W, t)); n >= 1; n--) { const [X, Z, H] = mast(rnd() * N | 0), u = rnd(), Y = fx.h(X, Z); fx.fire.put(G.flame, 0, X + rs(3.4), Y + H * clamp01(burn * 1.1) * u * .75, Z + .4, 0, 0, 0, rr(.8, 1.5)); if (u < .5) fx.fire.put(G.ember, 0, X + rs(3), Y + H * u, Z, c.dx * rr(2, 8) + rs(2), rr(3, 8), c.dz * 4 + rs(1), rr(.8, 1.5)); }
  });
  for (let i = 0; i < 54; i++) { const u = (i >> 1) / 27, a = a0 + (i % 2 ? 1 : -1) * u * Math.PI, q = r * rr(.93, 1.01), X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q, t = u * .30; fx.fire.put(i % 5 === 2 ? M.bigFlame : G.flame, t, X, fx.h(X, Z) - .2, Z, 0, 0, 0, rr(.55, 1.05)); fx.fire.put(G.ember, t, X, fx.h(X, Z) + 1.2, Z, rs(2), rr(5, 10), rs(2), rr(.8, 1.4)); }
  for (let i = 0; i < 44; i++) { const q = Math.sqrt((i + .5) / 44) * .88, a = a0 + i * 2.39996 + rs(.4), t = .16 + (1 - q) * .26 + rnd() * .08, X = x + Math.cos(a) * r * q, Z = z + Math.sin(a) * r * q; fx.fire.put(M.bigFlame, t, X, fx.h(X, Z) - .2, Z, 0, 0, 0, i % 7 === 1 ? rr(1.2, 1.6) : rr(.45, .9)); if (i % 3 === 0) fx.soft.put(G.smoke, t + .3, X, fx.h(X, Z) + 3, Z, rs(1), rr(2, 3), 0, rr(.8, 1.2)); }
  ringAt(fx, x, z, r * 1.08, 1.1, R.fire, .55); for (let i = 0; i < 6; i++) { const a = a0 + i * 1.05 + rs(.2), q = i ? r * .60 : 0; fx.later(.12 + i * .06, () => blast(fx, x + Math.cos(a) * q, z + Math.sin(a) * q, i ? 2.9 : 5, 0, false)); } fx.fire.put(M.glowFire, .1, x, y + 3, z, 0, 0, 0, 2.2);
  const w = fx.piece('draft').at(x - c.dx * r * .5, z - c.dz * r * .5, c.dx, c.dz); fx.run([w], 1.3, t => w.t(t).P(r * 2, r * .8, 3.6, R.fire).Q(clamp01(t / 1.15), .52));
};

// ═════════ 감녕: 청록 물보라와 비단. 쇠사슬, 금방울, 밤빛 연기, 소용돌이
// 금범의 소용돌이(R): 안으로 감겨 드는 물마루 네 갈래. 비단 돛의 금빛 띠가 함께 돈다
CAST.geumbeom = (fx, c) => {
  const { r, dur } = c.k, x = c.ax, z = c.az, y = fx.h(x, z), p = fx.piece('c-maelstrom').at(x, z), g = fx.piece('vortex').at(x, z, 1, 0, 0, 0, r * 1.1, r * 1.1), s = fx.piece('gale').at(x, z, 1, 0); let n = 0, m = .1; s.u.uAlpha.value = .95;
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; geyser(fx, x + Math.cos(a) * r * .95, z + Math.sin(a) * r * .95, rr(1.1, 1.8), i * .014); } ringAt(fx, x, z, r * 1.08, 1.3, R.water, .6);
  fx.run([p, g, s], dur + 1.3, (t, dt) => {
    const o = smooth(dur - .15, dur + .7, t), in_ = easeOut(t / .5, 2); p.t(t, o).P(r, 4.4, 1.55, 4).Q(2.7, Math.min(1.1, back(t / .45))); p.mesh.visible = o < 1; g.t(t, smooth(dur + .1, dur + 1.3, t)).P(r * 1.02, 1.9, R.water, .95).Q(.3, .88); s.t(t, clamp01((t - dur + .2) / .5)).P(r * .92, 2.7, 3.0, R.gold).Q(.25 + .75 * in_, .36, 1.5); s.mesh.visible = t < dur + .3;
    if (t > dur - .2) return; for (n += dt * 62; n >= 1; n--) { const a = rnd() * TAU, q = r * rr(.45, 1.02); if (rnd() < .5) fx.soft.orbit(M.foamOrbit, 0, x, y + rr(.5, 1.4), z, q, q * .55, rr(.2, 1), rr(.6, 1.1), a); else fx.glow.orbit(M.waterOrbit, 0, x, y + rr(.6, 3.4), z, q, q * .6, .3, rr(.8, 1.4), a); }
    if ((m -= dt) <= 0) { m = rr(.05, .11); const a = rnd() * TAU, q = r * (rnd() < .4 ? rr(0, .3) : rr(.6, 1)); geyser(fx, x + Math.cos(a) * q, z + Math.sin(a) * q, rr(.6, 1.1)); }
  });
  fx.later(dur - .1, () => { for (let i = 0; i < 9; i++) { const a = i * 2.4, q = i * .55; geyser(fx, x + Math.cos(a) * q, z + Math.sin(a) * q, rr(1.4, 2.3) - i * .08, i * .02); } ringAt(fx, x, z, r * .9, 1.1, R.water, .7); });
};
// 백기 야습(E): 밤빛 연기를 끌며 뛰어들고, 내려앉으면 그림자 기병이 사방으로 내닫는다
LEAP.baekgi = (fx, e) => { BASE.leap(fx, e, { tone: 'blue' }); const D = span(e), y = fx.h(e.x, e.z); let n = 0; for (let i = 0; i < 12; i++) { const a = rnd() * TAU; fx.soft.put(M.nightBig, 0, e.x, y + .8, e.z, Math.cos(a) * 9, rr(.5, 2.4), Math.sin(a) * 9, rr(.6, .9)); } fx.run([], D + .05, (t, dt) => { const w = meOf(fx, e); if (w.on) for (n += dt * 60; n >= 1; n--) fx.soft.put(M.night, 0, w.x + rs(1), w.y + rr(.4, 3.4), w.z + rs(.8), rs(2), rr(-1, 1.4), rs(2), rr(.7, 1.2)); }); };
LAND.baekgi = (fx, e) => {
  const r = e.r || 14, T = paint('blue'), y = fx.h(e.x, e.z), a0 = rnd() * TAU, p = fx.piece('blade').at(e.x, e.z, 1, 0), q = fx.piece('blade').at(e.x, e.z, 1, 0); slam(fx, e.x, e.z, r, T, { dust: .4, hot: .7 });
  fx.run([p, q], .8, t => { const u = clamp01(t / .24), k = clamp01((t - .26) / .5); p.u.uBox.value.set(0, 0, .18, 0); q.u.uBox.value.set(0, 0, .12, 0); p.t(t, k).P(r * (.25 + .77 * u), a0 + t * 19, 4.8, 1).Q(.46, 1.3, .3, R.blue); q.t(t, clamp01(k * 1.2)).P(r * (.2 + .52 * u), a0 + 2.4 - t * 17, -4.2, 1).Q(.40, 2.7, .3, R.water); });
  for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + rs(.1), C = Math.cos(a), S = Math.sin(a); fx.soft.put(M.nightBig, rnd() * .05, e.x + C * 1.6, y + .8, e.z + S * 1.6, C * rr(12, 26), rr(.5, 2.6), S * rr(12, 26), rr(.6, 1)); }
  for (let i = 0; i < 9; i++) { const a = a0 + i / 9 * TAU + rs(.12), C = Math.cos(a), S = Math.sin(a); fx.ri.put(.02, e.x + C * 1.5, e.z + S * 1.5, C, S, 34, r * 1.02, 1.05, R.blue, rnd(), 0); fx.ri.put(.02, e.x + C * 1.5, e.z + S * 1.5, C, S, 34, r * 1.02, 1.05, R.blue, rnd(), 1); }
  fx.glow.put(T.star, 0, e.x, y + 2.2, e.z, 0, 0, 0, 2.2); sparks(fx, paint('gold').spark, e.x, y + 2, e.z, 14, 15, 3, 12, 1.1); fling(fx, T.dash, e.x, y + 1.6, e.z, 1, 0, 26, 34, -1, 6, 3.14, 1.2);
};
// 방울 소리(W, 8초): 금방울이 둘레를 돌고, 딸랑일 때마다 물빛 바람이 퍼진다
SELF.bangul = (fx, e) => mantle(fx, e, { tone: 'water', bells: 4, silk: 3, beat: 1.15, onBeat: (w, i) => { ringAt(fx, w.x, w.z, 5, .5, i % 2 ? R.gold : R.water, .6); for (let j = 0; j < 5; j++) fx.glow.put(G.glint, rnd() * .12, w.x + rs(2.2), w.y + rr(2, 4), w.z + rs(1), 0, 0, 0, rr(.7, 1.1)); } });

// ═════════ 손상향: 분홍 꽃잎. 제비의 갈라진 꼬리, 꽃을 단 화살, 꽃비
HITS.kkotbi = (fx, e) => { const X = e.x + rs(.7), Z = e.z + rs(.6), T = paint('pink'); fx.volley(0, X - 1.4, e.y + 6, Z - .4, X, e.y, Z, .07, 1.2, rr(50, 90)); flower(fx, X, Z, rr(1.1, 1.5), .06); petals(fx, X, e.y + .8, Z, 2 + Math.min(3, e.n), 6, 1, .06); fx.glow.put(T.star, .05, X, e.y + 1.2, Z, 0, 0, 0, .55); if (e.n) fx.bleed(e.x, e.y + 1.6, e.z, 1, .3, 2); };
const pinkHit = (fx, e) => { const T = paint('pink'), n = Math.min(6, e.n); fx.glow.put(T.star, 0, e.x, e.y + 2.2, e.z, 0, 0, 0, .8 + n * .08); sparks(fx, T.spark, e.x, e.y + 2, e.z, 6 + n, 13, 1, 8); petals(fx, e.x, e.y + 1.8, e.z, 4 + n, 8); fx.soft.puff(2 + n, G.puff, 0, e.x, e.y + .6, e.z, .8, 9, .6, 2.4, .7); fx.bleed(e.x, e.y + 1.8, e.z, e.ux, e.uz, 3 + n); fx.debris(e.x, e.y + 1.6, e.z, e.ux, e.uz, .4 + n * .2); };
HITS.jebi = HITS.jebidolgi = pinkHit;
// 제비돌기(W): 갈라진 꼬리를 그리며 뛰어, 내려앉는 자리에서 화살을 사방으로 흩뿌린다
LEAP.jebidolgi = (fx, e) => { BASE.leap(fx, e, { tone: 'pink', size: .85 }); const D = span(e), s = fx.piece('c-swallow'); let x0 = e.x, z0 = e.z, n = 0; petals(fx, e.x, fx.h(e.x, e.z) + 1, e.z, 14, 8); const l = Math.hypot(e.tx - e.x, e.tz - e.z) || 1, dx = (e.tx - e.x) / l, dz = (e.tz - e.z) / l; fx.run([s], D + .1, (t, dt) => { const w = meOf(fx, e), q = clamp01(t / D), [bx, bz] = away(4.2); s.at((w.on ? w.x : e.x + dx * l * q) + bx, (w.on ? w.z : e.z + dz * l * q) + bz, dx, dz).t(t, smooth(D - .06, D + .1, t)).P(-.4, 4.6, (w.on ? w.h : 6 * q * (1 - q) * 4) + 1.9, R.pink).Q(0, .3 + Math.sin(t * 20) * .45); for (n += dt * 50; n >= 1; n--) fx.soft.put(M.petal, 0, w.x + rs(1.4), w.y + rr(.6, 3.6), w.z + rs(1), -dx * 3 + rs(1), rr(-1.5, 1), -dz * 3 + rs(1), rr(.8, 1.2)); x0 = w.x; z0 = w.z; }); };
LAND.jebidolgi = (fx, e) => {
  const r = e.r || 9, T = paint('pink'), y = fx.h(e.x, e.z); slam(fx, e.x, e.z, r * .8, T, { crack: 0, rock: .4, dust: .7 }); bloom(fx, e.x, e.z, r * .86, { flat: true, life: 2.1, open: .3, alpha: .92 }); ringAt(fx, e.x, e.z, r * 1.1, 1, R.pink, .6); petals(fx, e.x, y + 1.4, e.z, 46, 15, 1.2); fx.glow.put(T.star, 0, e.x, y + 2.2, e.z, 0, 0, 0, 1.8);
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU + rs(.08), C = Math.cos(a), S = Math.sin(a), q = r * rr(.8, 1.08), X = e.x + C * q, Z = e.z + S * q; fx.volley(rnd() * .04, e.x + C, y + 3.2, e.z + S, X, fx.h(X, Z), Z, rr(.12, .17), 1.15, rr(30, 60)); fx.glow.put(M.pinkTail, 0, e.x + C, y + 3.2, e.z + S, X, fx.h(X, Z) + .4, Z, 1.2, 0, .16); if (i % 2) flower(fx, X, Z, rr(.9, 1.3), .16); }
};
// ═════════ 황충: 저녁놀 주황. 지는 해, 굵은 화살, 흩날리는 흰 깃
// 관일시(활 장수): 화살이 땅 위를 낮게 가르며 갈수록 커지는 저녁 해가 된다. 비키면 닿는 거리의 끝에서 해가 땅 밑으로 조용히 진다
HUNT.nakil = (fx, e) => {
  const T = paint('sun'), [dx, dz] = aimTo(fx, e), s = fx.piece('c-sun'), p = fx.piece('c-arrow'), q = fx.piece('c-arrow'); let d0 = 2, r = 1; q.u.uAlpha.value = .5; loose(fx, e.x, e.z, dx, dz, T, 1.5);
  fly(fx, e, [s, q, p], { row: R.sun, from: 2.9, to: 2.4, wide: 1.9, end: .34, miss: 1.15 }, (w, t) => {
    const o = Math.max(0, w.over), out = w.over < 0 ? 0 : clamp01(o / .34), [ax, ay, az] = w.tail(30), l = Math.max(.1, Math.min(w.d, 30)), g0 = fx.h(ax, az), g1 = fx.h(w.x, w.z); if (w.over < 0) r = 1.1 + 2.5 * smooth(0, .8, w.d / Math.max(24, w.L));
    for (const [d, hw, core] of [[q, 2.1, .1], [p, 1.3, 1]]) { d.at(ax, az, w.dx, w.dz, core, w.y - g1, 0, 1).t(t, out).P(l, 1, 1, hw).Q(0, 0, R.sun, ay - g0); d.mesh.visible = l > 1 && out < 1; }
    const sink = w.hit ? 0 : smooth(0, 1.1, o); s.at(w.x, w.z).t(t, w.hit ? clamp01(o / .08) : smooth(.6, 1.12, o)).P(r, (w.y - g1) / r / 1.12 * (1 - sink) - .95 * sink, .85 * (1 - sink), R.sun).Q(.2); s.mesh.visible = w.d > 1.5 && !(w.hit && o > .08);
    for (; d0 < w.d; d0 += 1.1) { const [X, Y, Z] = w.at(d0); fx.glow.put(T.dash, 0, X + rs(r * .5), Y + rs(r * .6), Z + rs(r * .4), dx * rr(6, 16), rs(2), dz * rr(6, 16), rr(.7, 1.3)); fx.fire.put(T.mote, rnd() * .08, X + rs(r * .6), Y + rs(r * .6), Z, rs(1.4), rr(-1, 1), rs(1), rr(.8, 1.3)); if (rnd() < .22) fx.soft.put(M.feather, rnd() * .1, X, Y, Z, dx * 3, rr(-1, 1), dz * 3, rr(.8, 1.1)); }
  });
};
STRIKE.nakil = (fx, e) => {
  const T = paint('sun'), f = foeOf(fx, e), [dx, dz] = push(e), y = f.y + CHEST; sunset(fx, f.x, f.z, 7.2, { h0: .34, h1: -.70, life: 1.2, rays: .75, behind: 2.6 }); inkCut(fx, f.x, 1.0, f.z, 21, .75, .02, R.sun, { ink: 0, life: .8, bend: .01, draw: .08 });
  slam(fx, f.x, f.z, 5.4, T, { hot: 1.3, rock: 1.1 }); fx.glow.put(T.star, 0, f.x, y, f.z, 0, 0, 0, 2.5); fx.glow.put(T.burst, 0, f.x, y, f.z, 0, 0, 0, 1.2); fx.glow.put(M.glowSun, 0, f.x, y, f.z, 0, 0, 0, 1.7); sparks(fx, T.spark, f.x, y, f.z, 26, 18, 2, 15, 1.4); fling(fx, T.dash, f.x, y, f.z, dx, dz, 14, 30, 0, 9, 1.1, 1.3); feathers(fx, f.x, y + 2, f.z, 2.4, 18, 8); embers(fx, f.x, y, f.z, 1, 18, 10, 3, 12, T.mote, 1.6); ringAt(fx, f.x, f.z, 10, 1, R.sun, .75, { wait: .06 });
};
// 연사(활 장수 W, 8초): 등 뒤에 화살 일곱 대가 부채처럼 펼쳐져 하나씩 튀어 나가고, 그 자리에 새 화살이 돋는다
SELF.yeonsa = (fx, e) => mantle(fx, e, { tone: 'sun', arrows: 7, fan: 1, every: (w, dt) => { if (rnd() < dt * 20) fx.glow.orbit(paint('sun').orbit, 0, w.x, w.y + rr(.8, 4), w.z, 3, 3.3, .5, rr(.7, 1.1), rnd() * TAU); } });
// 불화살비(활 장수 R): 불붙은 화살이 쏟아져 꽂힌 자리마다 작은 불이 남는다
CAST.bulhwasal = (fx, c) => {
  const { r, dur } = c.k, x = c.ax, z = c.az, T = dur + .3, g = fx.piece('rainzone').at(x, z, 1, 0, 0, 0, r + 2, r + 2); fx.run([g], T + 1.5, t => g.t(t, smooth(T, T + 1.5, t)).P(r, R.fire, 1.6, T));
  const up = c.stage > 1; fx.field('fire', x, z, r * .97, dur + (c.art.burn || 1) - .45, .45);      // 계산과 같은 동안 땅이 통째로 탄다
  for (let i = 0, N = many(170, r, 24, dur, 2); i < N; i++) {
    const w = i % 5, t1 = .24 + (w + rnd() * .62) / 5 * dur, a = rnd() * TAU, q = Math.sqrt(rnd()) * r, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q, Y = fx.h(X, Z), fly = rr(.34, .44), b = rr(12, 16), X0 = X - c.dx * b + rs(1), Y0 = Y + rr(19, 23), Z0 = Z - c.dz * b + rs(1);
    fx.volley(t1 - fly, X0, Y0, Z0, X, Y, Z, fly, 1.15, rnd() < .5 ? rr(40, 78) : 0); fx.glow.put(M.fireTail, t1 - fly, X0, Y0, Z0, X, Y + .3, Z, rr(.8, 1.2), 0, fly); fx.fire.put(M.fireHead, t1 - fly, X0, Y0, Z0, X, Y + .4, Z, 1, 0, fly); if (fx.wet(X, Z)) { fx.later(t1, () => fx.splash(X, Z, .5)); fx.soft.put(G.puff, t1 + .06, X, Y + .5, Z, rs(.5), rr(1.2, 2.4), 0, .6); continue; } fx.fire.put(M.flame2, t1, X, Y - .1, Z, 0, 0, 0, rr(.8, 1.6) * (up ? 1.2 : 1), 0, rr(1.2, 2.6) * (up ? 1.5 : 1)); if (i % 3 === 0) fx.low.put(G.soot, t1, X, 0, Z, 0, 0, 0, rr(.45, .75)); if (rnd() < .5) fx.fire.put(G.cinder, t1, X, Y + .4, Z, rs(5), rr(3, 8), rs(5), rr(.7, 1.1)); if (rnd() < .2) fx.soft.put(G.smoke, t1 + .2, X, Y + 1.2, Z, rs(.6), rr(1, 2), 0, .5); if (i % 9 === 3) { fx.fire.put(M.bigFlame, t1, X, Y - .2, Z, 0, 0, 0, rr(.8, 1.2), 0, 1.5); blast(fx, X, Z, 2.3, t1); }
  }
};
HITS.bulhwasal = (fx, e) => { const X = e.x + rs(.6), Z = e.z + rs(.5); fx.volley(0, X - 1.4, e.y + 6, Z - .4, X, e.y, Z, .07, 1.2, rr(40, 80)); fx.fire.put(M.fireHead, 0, X - 1.4, e.y + 6, Z - .4, X, e.y + .5, Z, 1.2, 0, .07); if (fx.wet(X, Z)) { fx.splash(X, Z, .5); return; } fx.fire.put(G.flame, .05, X, e.y - .1, Z, 0, 0, 0, rr(.75, 1.05), 0, 1.3); embers(fx, X, e.y + .8, Z, .3, 5, 6, 3, 9, G.cinder, .9, .05); if (e.n) fx.bleed(e.x, e.y + 1.6, e.z, 1, .3, 2); };

// ═════════ 마초: 흰빛과 금빛. 사자 갈기 같은 붓결, 흙먼지 속의 금빛 기병
HITS.cheolgap = (fx, e) => { const n = Math.min(6, e.n), T = paint('gold'); fx.soft.puff(6 + n * 2, G.puff, 0, e.x, e.y + .6, e.z, e.r * .8, 10, .8, 3, .9); clods(fx, e.x, e.z, e.r * .6, 4 + n, 7, 4, 9); fx.glow.put(T.burst, 0, e.x + rs(e.r * .5), e.y + 2, e.z + rs(e.r * .5), 0, 0, 0, .7); sparks(fx, T.spark, e.x, e.y + 1.8, e.z, 6 + n * 2, 12, 1, 8); fx.debris(e.x, e.y + 1.6, e.z, e.ux, e.uz, .6 + n * .25); };
// 서량의 바람(W): 모래 섞인 금빛 바람이 뒤에서 앞으로 우리 군사를 떠민다. 끝이 말리는 바람결이 장수에게서, 그리고 우리 병사들 사이로 내닫는다
CAST.seoryang = (fx, c) => {
  const dir = c.team ? -1 : 1, mid = fx.middle(c.team), mx = mid.x, mz = mid.z, q0 = fx.round, p = fx.piece('c-curl').at(c.x - dir * 5, c.z, dir, 0), q = fx.piece('c-curl').at(mx - dir * 8, mz - 11, dir, 0), q2 = fx.piece('c-curl').at(mx - dir * 8, mz + 11, dir, 0), g = fx.piece('gust').at(c.x, c.z, dir, 0, 0, 0, 30, 30); let n = 0;
  const man = () => { if (q0?.st) for (let k = 0; k < 6; k++) { const i = rnd() * q0.n | 0; if (q0.team[i] === c.team && (q0.st[i] < 5 || q0.st[i] > 11)) return [q0.x[i] + fx.ox - dir * 2, q0.z[i]]; } return [c.x + dir * rr(-24, 14), c.z + rs(13)]; };      // 바람은 우리 병사가 선 자리마다 인다
  ringDust(fx, c.x, c.z, 1, 16, 12); ringAt(fx, c.x, c.z, 9, .9, R.gold, .6);
  fx.run([p, q, q2, g], 1.9, (t, dt) => {
    p.t(t).P(34, 8, 2.8, R.gold).Q(.92, 7); q.t(Math.max(0, t - .06)).P(40, 10, 3.0, R.sun).Q(.88, 13); q2.t(Math.max(0, t - .14)).P(40, 10, 3.0, R.gold).Q(.88, 13); p.u.uAlpha.value = q.u.uAlpha.value = q2.u.uAlpha.value = .86; g.t(t).P(28, R.sun); g.u.uLife.value = 1.3; g.mesh.visible = t < 1.3;
    if (t < 1.4) for (n += dt * 190; n >= 1; n--) { const [X, Z] = man(), Y = fx.h(X, Z), u = rnd(); if (u < .4) fx.soft.put(u < .26 ? M.sand : G.puff, 0, X, Y + rr(.4, 1.6), Z, dir * rr(12, 24), rr(.2, 1.8), rs(2), rr(.6, 1)); fx.glow.put(M.goldWind, 0, X, Y + rr(.6, 4.2), Z, dir * rr(26, 44), rs(.6), rs(1), rr(1, 1.9)); }
  });
};
// 나란한 발톱 자국 셋
const claws = (fx, f, L, w, ang, flip, row, gap = 1.15, wait = 0) => { const [ax, az] = away(-.6), cx = Math.cos(ang + Math.PI / 2), cy = Math.sin(ang + Math.PI / 2), R3 = F.uCamR.value; for (const k of [0, -1, 1]) inkCut(fx, f.x + ax + R3.x * cx * k * gap, f.h + CHEST + cy * k * gap / .85, f.z + az + R3.z * cx * k * gap, L * (k ? .78 : 1), w * (k ? .74 : 1), ang, row, { bend: .15 * flip, life: .40, draw: .035, ink: 0, line: 1, wait: wait + (k + 1) * .012 }); };
// ═════════ 여포: 핏빛과 검정. 초승달 날, 붉은 화살의 긴 빛줄기
// ───────── 몸에 두르는 기운(self). 바탕의 기운 위에 저마다의 것을 얹는다. every(w, dt)의 w = { x, z, y, dx, dz 가는 쪽, v 빠르기 }
function mantle(fx, e, { tone: t0, bells = 0, arrows = 0, fan = 0, silk = 0, sun = 0, mane, beat = 0, onBeat, every }) {
  const D = span(e), w = { x: 0, z: 0, y: 0, dx: e.team ? -1 : 1, dz: 0, v: 0 }, N = bells || arrows, b = N ? fx.piece('c-bells') : null, tail = silk ? fx.piece('c-silk') : mane !== undefined ? fx.piece('c-mane') : null, halo = sun ? fx.piece('c-sun') : null, me = () => fx.round?.off?.[e.team]?.[e.o]; BASE.self(fx, e, { tone: t0 }); let px, pz, n = 0, end = 1e9;
  fx.run([b, tail, halo].filter(Boolean), D + .3, (t, dt) => {
    const s = meOf(fx, e); if ((s.st === 'fall' || me()?.out) && end > t) end = t; w.x = s.x; w.z = s.z; w.y = s.y; if (px !== undefined && dt > 0) { const vx = (w.x - px) / dt, vz = (w.z - pz) / dt, v = Math.hypot(vx, vz); w.v += (Math.min(40, v) - w.v) * Math.min(1, dt * 14); if (v > 2) { w.dx = vx / v; w.dz = vz / v; } } px = w.x; pz = w.z;
    const o = smooth(Math.min(D - .3, end), Math.min(D, end + .3), t); if (halo) { halo.at(w.x, w.z).t(t, o).P(Math.max(.01, sun * back(clamp01((t - 1.1) / .4))), (2.9 + s.h) / (1.12 * sun), .45, R.sun).Q(1.5); halo.mesh.visible = t > 1.1 && o < 1; }
    if (b && fan) { const [bx, bz] = away(1.5); b.at(w.x + bx, w.z + bz, 1, 0, 2, .30 * back(t / .4), .42, 1).t(t, o).P(3.3, 2.6 + s.h, 1, N).Q(1.35 * back(t / .3)); } else if (b) b.at(w.x, w.z, 1, 0, arrows ? 1 : 0, 0, 1, 1).t(t, o).P(arrows ? 3.3 : 3.2, (arrows ? 2.5 : 2.3) + s.h, arrows ? 3.6 : 1.9, N).Q((arrows ? 1.5 : 1.15) * back(t / .3));
    if (tail) { const [bx, bz] = away(silk ? .9 : 1.4), v = Math.min(26, w.v); if (silk) tail.at(w.x + bx, w.z + bz, w.dx, w.dz).t(t, o).P((2.4 + v * .34) * back(t / .4), .62, 1.7, R.water).Q(3.5 + s.h, .30 + v * .022, silk, clamp01(1 - v / 12)); else { const k = smooth(2, 8, v); tail.at(w.x + bx - w.dx * 6, w.z + bz - w.dz * 6, w.dx, w.dz, .20, .9, 1, 1).t(t, o).P(5.7, 4.6 + v * .44, 1.35, mane).Q(2.6 + s.h, .54); tail.u.uAlpha.value = k; tail.mesh.visible = k > .02 && o < 1; } } if (o >= 1 || dt <= 0) return; every?.(w, dt); if (beat && t > n * beat) { onBeat?.(w, n); n++; }
  });
}

// ───────── 칼에 맞은 자리의 빛깔
const bladeHit = (name, o = {}) => (fx, e) => { const T = paint(name), n = Math.min(6, e.n); for (let i = 0; i < 1 + n * .6; i++) { const X = e.x + rs(e.r * .8), Z = e.z + rs(e.r * .6), Y = fx.h(X, Z); fx.glow.put(o.pale ? G.slash : T.slash, i * .02, X, Y + rr(1.3, 2.4), Z, 0, 0, 0, rr(.45, .75)); fx.bleed(X, Y + 1.8, Z, e.ux, e.uz, 3); } fx.glow.put(T.star, 0, e.x, e.y + 2, e.z, 0, 0, 0, .8 + n * .08); sparks(fx, T.spark, e.x, e.y + 1.9, e.z, 6 + n * 2, 13, 1, 9); fx.soft.puff(2 + n, o.puff || G.puff, 0, e.x, e.y + .5, e.z, e.r * .8, 8, .5, 2, .7); fx.debris(e.x, e.y + 1.6, e.z, e.ux, e.uz, .5 + n * .3); };
HITS.banghwa = bladeHit('blood'); HITS.geumchang = bladeHit('gold'); HITS.baekgi = bladeHit('blue', { puff: M.night });

// ───────── 소리. SND는 무장기가 터질 때, SND_AT은 그 사건 때(last는 마지막 한 방). 한 순간에 셋을 넘지 않고 하나만 크게
export const SND = {
  jeokbyeok: [['fire-burst', 1], ['fire-wave', .7, .06], ['meteor', .5, .3]], 
  geumbeom: [['bells', 1], ['whirl', 1, .04], ['water-wave', .8, .3], ['whirl', .7, 1.3]], 
  bulhwasal: [['volley', 1], ['fire-wave', .7, .05], ['arrow-rain', .8, .3]],
  seoryang: [['wind-slash', .9], ['banner', .6, .05], ['horse-neigh', .6, .1]],
};
export const SND_AT = {
  leap: { baekgi: [['leap-up', 1]], jebidolgi: [['leap-up', .9]] }, land: { baekgi: [['leap-land', 1], ['swing-big', .6, .04]], jebidolgi: [['leap-land', .6], ['volley', .8, .03]] },
};
