// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 무장기 효과 아: 넷째 자리(R)의 새 그림 열둘. 처음 .25초에 보이는 꼴이 서로 다르고, 강화한 것(stage 2)은 훨씬 짙고 겹이 많다. 용과 호랑이는 그것이 주인인 무장기에만 나온다(둔갑천서의 용, 맹수 떼의 범과 표범)
//   난무 여덟 쪽으로 달리는 칼바람 · 창의 숲 줄지어 솟는 긴 창 · 천붕 고리마다 뒤집히는 땅 · 유성 큰 불별 하나씩 · 연환계 적병 사이의 쇠사슬 · 격류 터져 나와 쏟아지는 물의 갓
//   월하무 달과 달빛 · 맹수 떼 정말로 달리는 범과 표범 · 서량철기 여러 쪽에서 엇갈리는 기병 · 동남풍 부채꼴로 번지는 불의 벽 · 요래 몰린 곳마다의 번개 · 장강 전장을 채운 물마루
// 길이와 넓이는 모두 계산이 보낸 사건(src/battle/grand.js, forms.js)의 값이다. 불화살비의 그림은 kits-c.js, 강화한 연환계와 불화살비의 불용은 ults.js
import { F, R, TAU, V4, rnd, rr, rs, clamp01, smooth, easeOut, pen } from './core.js';
import { like, ORBIT } from './bits.js';
import { G } from './matter.js';
import { BIG, PIECE, TIMBER } from './solids.js';
import { RAD, kit, paint, side, clods, ringDust, sparks, embers, blast, geyser, fling, slam, spot, span, lean, cut } from './moves.js';
import { ringAt } from './states.js';
import { ARMS, swath } from './kits-f.js';
import { beast } from './kits-g.js';
import { petals, flower, bloom, away } from './kits-c.js';
import { bigStar } from './skills.js';
import { blaze, pool, rim, silk, slabs, twist, whirl } from './ults.js';

const CHAINS = 64;                                         // 한꺼번에 그리는 쇠사슬 토막
export function define(P) {
  // 사방으로 달리는 칼바람: 선 채로 달리는 초승달 날과 뒤로 끌리는 바람결. uP=(온 거리, 날의 키, 두께, 색띠) uQ=(수, 처음 각, 바람결의 길이, 빛)
  P.surf('f-fin', /* glsl */`vec3 surf(vec2 uv,float i){ float n=uQ.x,j=mod(i,n),a=uQ.y+j/n*TAU,F=uP.x-.7*h11(j*3.1+uSeed*7.),t=uv.x*2.-1.; vec3 d=vec3(cos(a),0.,sin(a)); K=step(i,n*2.-.5);
      float H=uP.y,b=step(n-.5,i),s=mix(max(F-uQ.z*(1.-uv.x),.2),F-H*.40*t*t-H*.08*t,b); UV=vec2(uv.x,b*step(0.,dot(d,uCamR))>.5?1.-uv.y:uv.y); return rib(W(d.x*s,mix(H*.36,H*(.5+.5*t)+.05,b),d.z*s),mix(d,d*(-.80*t-.08)+vec3(0.,.5,0.),b),uv.y,mix(H*.34*(.35+.65*uv.x),uP.z*pow(max(1.-t*t,0.),.55),b)); }`,
  /* glsl */`void main(){ float s=vUv.x,v=vUv.y,e=1.-abs(s*2.-1.); D=vec4(0.); if(vI<uQ.x-.5){ float st=texture(uNoise,vec2(s*.42-uAge*1.7+vI*.3,v*1.7+uSeed)).a*.6+texture(uNoise,vec2(s*1.1-uAge*3.,v*4.1)).g*.4,k=s*s*(1.-uOut)*smoothstep(0.,.18,v)*smoothstep(1.,.82,v),b=smoothstep(.48,.62,st+.14*s); lay(ramp(uP.w,.08),k*.36); lay(mix(ramp(uP.w,.62+.3*st),vec3(1.05),smoothstep(.70,.82,st)),b*k*.9); L=ramp(uP.w,.6)*b*k*.24*uQ.w; show(uAlpha,vFog); return; }
      float n=texture(uNoise,vec2(s*1.7+uSeed+vI*.3,v*.5-uAge*.9)).r; vec4 c=blade(uP.w,s*uP.y*.8,v,uAge,uSeed+vI*.13,1.); c.rgb=mix(c.rgb,vec3(1.14),smoothstep(.58,.90,v)*smoothstep(0.,.25,e)*.85); put(c.rgb,c.a*fray(n,uOut)*uAlpha,.16+.40*smoothstep(.6,.95,v),vFog); }`, { order: 44, seg: [18, 5], inst: 16, n: 3, pull: 1.7 });
  // 줄지어 솟는 긴 창. 놓인 쪽이 줄의 쪽이고 옆(+)이 가까운 줄이다. uP=(줄의 길이, 줄들이 덮는 폭, 줄 수, 창의 키) uQ=(한 줄의 자루 수, 가라앉은 정도 0~1, 술의 색띠, 빛)
  P.surf('f-spears', /* glsl */`float back(float u){ u=sat(u)-1.; return 1.+3.1*u*u*u+2.1*u*u; } vec3 surf(vec2 uv,float i){ float m=uQ.x,w=floor(i/m),j=i-w*m,h=h11(i*3.7+uSeed*53.),h2=h11(i*7.9+uSeed*91.),h3=h11(i*1.31+uSeed*29.),t=uAge-(1.+w*17./uP.z)/30.-h*.05; K=step(0.,t)*step(i,m*uP.z-.5)*(1.+exp(-t*5.));
      float H=uP.w*(.82+.32*h2),x=((j+.5+(h-.5)*.8)/m-.5)*uP.x,z=uP.y*.5-(w+.5+(h3-.5)*.7)*uP.y/uP.z,s=back(t/.13)*(1.-smoothstep(h2*.4,h2*.4+.6,uQ.y)),q=.05*sin(t*38.+i)*exp(-t*6.); vec3 b=W(x,0.,z),ax=normalize(W(x+(h-.5)*.34+q,1.,z-.20-.16*h3)-W(x,0.,z)+vec3(0.,.001,0.)); UV=vec2((uv.x*2.-1.)*.66,(1.-uv.y)*H); return rib(b+ax*H*(uv.y-1.+s),ax,uv.x,.66); }`,
  /* glsl */`void main(){ float l=vUv.x,al=abs(l),d=vUv.y,b=d/1.55,g=texture(uNoise,vec2(l*1.2+vI*.37,d*.6)).g,hw=b<1.?.34*pow(max(b,0.),.62)*(1.-smoothstep(.50,1.02,b)*.72):.085,tas=smoothstep(1.02,1.08,b)*smoothstep(1.62,1.36,b); hw=max(hw,tas*(.17+.16*g)); float e=al-hw; if(e>.10) discard; float a=smoothstep(.035,-.02,e)*(1.-uOut); vec3 c; if(b<1.){ c=l>0.?ramp(13.,.94):ramp(13.,.48+.2*g); c=mix(c,vec3(1.1),smoothstep(.07,.01,al)*.7); } else if(tas>.05) c=ramp(uQ.z,steps(.34+.5*g,4.,.4)); else { c=ramp(11.,.12+.34*smoothstep(-1.,.8,l/.085)); c=mix(c,ramp(3.,.62),smoothstep(.10,.05,abs(fract(d/1.4)-.5))*.7); }
      float hot=sat(vK-1.); D=vec4(0.); lay(INK,smoothstep(.10,.02,e)*.8*(1.-uOut)); lay(c*mix(vec3(1.),day(),.35),a); L=ramp(13.,.8)*a*hot*(b<1.?.75:.2)*uQ.w; show(uAlpha,vFog); }`, { order: 27, seg: [1, 1], inst: 240, n: 2, pull: .5 });
  // 고리로 일어서는 흙이나 물의 물마루. uP=(고리의 반지름, 물마루의 폭, 높이, 색띠) uQ=(물이면 1, 빛, 거친 정도)
  P.surf('f-heave', /* glsl */`vec3 surf(vec2 uv,float i){ float a=uv.x*TAU,n=texture(uNoise,vec2(uv.x*5.+uSeed,.3+uAge*.2*uQ.x)).r,n2=texture(uNoise,vec2(uv.x*17.,uSeed)).g,f=smoothstep(.0,.62,uv.y)*smoothstep(1.,.72,uv.y),h=uP.z*f*(1.-uQ.z+uQ.z*(1.25*n+.75*n2)),r=max(uP.x+(uv.y-.72)*uP.y+uQ.x*f*uP.z*.22,.05); K=step(.02,uP.z); return W(cos(a)*r,h-.12,sin(a)*r); }`,
  /* glsl */`void main(){ float U=vUv.x*TAU*uP.x,v=vUv.y,n=texture(uNoise,vec2(U*.055+uSeed,v*.35)).r,g=texture(uNoise,vec2(U*.19,v*1.3+uSeed)).g,st=texture(uNoise,vec2(U*.11,v*.35-uAge*.9)).a,edge=smoothstep(0.,.10,v)*smoothstep(1.,.93,v); D=vec4(0.);
      if(uQ.x>.5){ float x=steps(.16+.52*v+.5*(st-.5)+.2*(g-.5),6.,.42),fo=smoothstep(.60,.74,v+(st-.5)*.45+(g-.5)*.2)*smoothstep(1.,.86,v+(g-.5)*.1); vec3 c=ramp(9.,x); c=mix(c,ramp(9.,.97),max(fo,smoothstep(.72,.80,st)*.6)); lay(c,edge*fray(n*.5+g*.5,uOut)*.94); L=ramp(9.,.7)*fo*.10*uQ.y; show(uAlpha,vFog); return; }
      float ck=smoothstep(.055,.0,abs(n-.5+.25*(g-.5)))*smoothstep(.05,.3,v),lt=.20+.62*smoothstep(.15,.66,v)-.52*smoothstep(.70,.90,v); vec3 c=ramp(11.,steps(lt+.36*(g-.5)+.24*(n-.5),6.,.4)); c=mix(c,INK*1.4,ck*.85); lay(c*mix(vec3(1.),day(),.4),edge*fray(n*.4+g*.6,uOut)); L=ramp(uP.w,.60)*ck*uQ.y*edge*(1.-uOut); show(uAlpha,vFog); }`, { order: 26, seg: [84, 7], n: 5, pull: .9 });
  // 두 사람을 잇는 쇠사슬 토막들. uTie=(x0, z0, x1, z1) uLk=(이어진 정도 0~1, 당겨진 정도 0~1, 처짐, 짙기) uP=(-, -, 고리의 반폭, 색띠) uQ=(달아오른 정도, 빛)
  P.surf('f-chains', /* glsl */`uniform vec4 uTie[${CHAINS}],uLk[${CHAINS}]; vec3 surf(vec2 uv,float i){ int j=int(i+.5); vec4 A=uTie[j],B=uLk[j]; float l=distance(A.xy,A.zw),u=uv.x*B.x,sg=B.z*(1.-.85*B.y),n=.16*B.y*sin(u*26.+uAge*70.); vec2 q=mix(A.xy,A.zw,u),d=(A.zw-A.xy)/max(l,.01); K=l<.3||B.w<.02?0.:floor(B.y*9.)+clamp(B.w,.02,.98); UV=vec2(u*l,uv.y); return rib(vec3(q.x,gy(q)+1.45-4.*sg*u*(1.-u)+n,q.y),vec3(d.x,-4.*sg*(1.-2.*u)/max(l,.5),d.y),uv.y,uP.z*(1.+.35*B.y)); }`,
  /* glsl */`void main(){ float hot=uQ.x,al=fract(vK),pl=floor(vK)/9.,U=vUv.x/(uP.z*2.7),v=vUv.y*2.-1.,n=texture(uNoise,vUv*vec2(.5,.6)+vI*.3).a; vec2 a=vec2((fract(U)-.5)*2.6,v),b=vec2((fract(U+.5)-.5)*2.6,v); float da=abs(length(vec2(max(abs(a.x)-.45,0.),a.y))-.60)-.22,db=length(vec2(max(abs(b.x)-.55,0.),b.y))-.26,d=min(da,db); if(d>.16) discard; float x=.44+.34*v+(n-.5)*.35+(db<da?.12:0.); vec3 c=ramp(13.,steps(x,5.,.45)); c=mix(c,vec3(1.08),smoothstep(.76,.92,x)*.7); c=mix(c,ramp(0.,.42+.5*n),sat(hot*smoothstep(.30,.62,n)+pl*hot)); c=mix(c,vec3(1.15),pl*.6); D=vec4(0.); lay(INK,smoothstep(.16,.03,d)*.85*al); lay(c,smoothstep(.05,-.03,d)*al); L=(ramp(mix(13.,0.,step(.05,hot)),.70)*(pl*1.1+hot*.30))*smoothstep(.16,-.1,d)*al*uQ.y; show(uAlpha*(1.-uOut),vFog); }`,
  { order: 40, seg: [14, 1], inst: CHAINS, n: 2, pull: 1.3, uniforms: () => ({ uTie: { value: Array.from({ length: CHAINS }, () => V4()) }, uLk: { value: Array.from({ length: CHAINS }, () => V4()) } }) });
  // 터져 나와 바깥으로 쏟아지는 물의 갓(세 겹). uP=(물이 닿은 반지름, 높이, 무너진 정도 0~1, 색띠) uQ=(가운데 기둥의 굵기, 빛)
  P.surf('f-fount', /* glsl */`vec3 surf(vec2 uv,float i){ float n=texture(uNoise,vec2(uv.x*5.+i*.37+uSeed,uAge*.30)).r,n2=texture(uNoise,vec2(uv.x*15.+uSeed,i*.4)).g,a=(uv.x+i*.02)*TAU,v=uv.y,p=pow(v,.72),Q=uP.x*(1.-.30*i)*(.80+.20*n),H=uP.y*(1.+.16*i)*(.60+.50*n+.30*n2)*(1.-uP.z),r=mix(uQ.x*(.6+.4*n),Q,pow(v,1.25)); K=step(.2,uP.x); return W(cos(a)*r,max(H*4.*p*(1.-p),0.)-.05,sin(a)*r); }`,
  /* glsl */`void main(){ float U=vUv.x*(9.+uP.x*1.1),v=vUv.y,a=texture(uNoise,vec2(U*.34+vI*.37+uSeed,v*.55-uAge*1.6)).a,b=texture(uNoise,vec2(U*1.05+vI*.2,v*1.2-uAge*2.9)).g,n=a*.62+b*.38,cv=smoothstep(.36+.20*v,.46+.22*v,n)*smoothstep(0.,.04,v)*smoothstep(1.,.90,v+(b-.5)*.2),x=steps(.12+.62*n+.26*v,6.,.42),fo=max(smoothstep(.64,.74,n+.12*v),smoothstep(.80,.98,v+(n-.5)*.5)*.8); vec3 c=ramp(uP.w,x); c=mix(c,ramp(uP.w,.10),smoothstep(.50,.40,n)*.55); c=mix(c,ramp(uP.w,.98),fo); D=vec4(0.); lay(c*mix(vec3(1.),day(),.35),cv*fray(n,sat(uOut*1.1))*(.92-.12*vI)); L=ramp(uP.w,.7)*fo*cv*.10*uQ.y*(1.-uOut); show(uAlpha,vFog); }`, { order: 34, seg: [64, 12], inst: 3, n: 2, pull: 1.0 });
  // 물이 쓸고 간 진창: 젖어 번들거리는 흙, 물웅덩이, 잔물결. uP=(반지름, 지금 번진 반지름, 물이 남은 정도 0~1)
  P.decal('f-mud', /* glsl */`void main(){ float r=length(vP),n=fbm(vXZ*.10+uSeed),m=texture(uNoise,vXZ*.33).g,e=smoothstep(uP.x,uP.x-.9,r+(m-.5)*.8)*smoothstep(uP.y,uP.y-.7,r); if(r>uP.x||e<.01) discard; float q=n+.12*(m-.5)+.17*uP.z,pu=smoothstep(.52,.56,q),t=uAge,s=texture(uNoise,vXZ*.075+vec2(t*.05,-t*.03)).a,k=1.-smoothstep(.2,1.,uOut+(n-.5)*.4); vec2 c=floor(vXZ/2.6),f=fract(vXZ/2.6)-.5-(vec2(h21(c),h21(c+7.))-.5)*.5; float ph=fract(t*.55+h21(c+3.)),w=smoothstep(.055,.0,abs(length(f)-ph*.42))*(1.-ph)*step(.45,h21(c+1.)); lay(vec3(.052,.036,.023)*(.6+.8*m),e*(.70+.25*n)*k); lay(ramp(11.,.44+.3*m),smoothstep(.60,.72,texture(uNoise,vXZ*vec2(.5,.16)).a)*e*(1.-pu)*.35*k); lay(ramp(9.,steps(.26+.46*s,5.,.4)),pu*e*.90*k); lay(ramp(9.,.95),(smoothstep(.030,.0,abs(q-.545))*.65+smoothstep(.70,.80,s)*pu*.75+w*pu*.8)*e*k); show(uAlpha,vFog); }`, { order: 11, seg: [26, 26], n: 2 });
  // 달빛 기둥: 위가 좁고 아래가 넓은 옅은 빛. uP=(바닥의 반지름, 높이, 꼭대기의 반지름, 색띠) uQ=(짙기)
  P.surf('f-beam', /* glsl */`vec3 surf(vec2 uv,float i){ float a=uv.x*TAU,r=mix(uP.x,uP.z,uv.y); return W(cos(a)*r,uv.y*uP.y-.1,sin(a)*r); }`,
  /* glsl */`void main(){ float st=texture(uNoise,vec2(vUv.x*3.+uAge*.03+uSeed,vUv.y*.12)).a; D=vec4(0.); L=ramp(uP.w,.80)*smoothstep(.30,.75,st)*pow(1.-vUv.y,.7)*smoothstep(0.,.05,vUv.y)*.085*uQ.x*(1.-uOut); show(uAlpha,vFog); }`, { order: 36, seg: [48, 4], n: 2, pull: 0 });
  // 부채꼴로 번지는 불의 벽(네 겹). uP=(앞줄의 반지름, 절반 각, 높이, 솟은 정도) uQ=(앞으로 쏠림, 겹 사이, 색띠)
  P.surf('f-wall', /* glsl */`vec3 surf(vec2 uv,float i){ float u=uv.x*2.-1.,v=uv.y,a=u*uP.y,w=uP.x*uP.y,n=texture(uNoise,vec2(u*w*.050+i*.31+uSeed,uAge*.40+i*.2)).r,n2=texture(uNoise,vec2(u*w*.021+i*.17,uAge*.21)).g,r=uP.x-i*uQ.y-.8+.5*sin(u*w*.45+i*2.4+uAge*2.6),h=uP.z*uP.w*(.30+.75*n+.55*n2)*pow(max(1.-u*u*u*u,0.),.35)*(1.-.13*i); K=step(.6,uP.x-i*uQ.y); r=max(r,.5)+uQ.x*v*v; UV=uv; return W(cos(a)*r,v*h-.1,sin(a)*r+.25*sin(v*5.+uAge*7.+i)*v); }`,
  /* glsl */`void main(){ float u=vUv.x,v=vUv.y,t=uAge,w=max(uP.x*uP.y*2.,3.)*.17; float a=texture(uNoise,vec2(u*w*.85+vI*.37+uSeed,v*.24-t*.85)).r,b=texture(uNoise,vec2(u*w*2.3+vI*.71,v*.55-t*1.6)).g,l=texture(uNoise,vec2(u*w*3.2+vI*.2,v*.12-t*.6)).a,n=a*.55+b*.25+l*.20,e=v+(.5-n)*1.55;
    float al=smoothstep(.93,.84,e)*smoothstep(0.,.05,u+(n-.5)*.07)*smoothstep(1.,.95,u+(n-.5)*.07),x=steps(1.02-e*.80+(b-.5)*.30,6.,.36); vec3 c=ramp(uQ.z,x); c=mix(c,ramp(uQ.z,.05),smoothstep(.70,.85,e)*.85); float hot=smoothstep(.72,.95,x); put(c*(1.+.35*hot),al*fray(n,sat(uOut*1.15))*uAlpha*(.96-.10*vI),.06+.30*hot,vFog); }`, { order: 33, seg: [48, 8], inst: 4, n: 2, pull: 1.2 });
}

// ───────── 잔 조각과 손놀림
const tone = (g, row, o) => like(g, { row, lit: 0, ...o });
const M = {
  big: like(G.puff, { s0: 2.8, s1: 8.0, life: 1.45 }), low: like(G.puff, { s0: 1.6, s1: 4.2, life: .8, alpha: .60 }), foam: like(G.foam, { s0: 1.7, s1: 3.8 }), flame: like(G.flame, { s0: 1.7, s1: 3.0, life: .50, asp: .7 }), tongue: like(G.flame, { s0: 1.3, s1: 2.6, life: .34, asp: .62 }), bigFlame: like(G.flame, { s0: 3.4, s1: 6.4, life: .8, asp: .6 }),
  soul: tone(G.petal, R.pink, { mode: ORBIT, v0: 1, v1: .9, s0: 1.0, s1: .8, spin: 2.2, life: 1.3, grav: 0, turb: 0, wind: 0 }), night: tone(G.puff, R.smoke, { v0: .22, v1: .30, alpha: .62, s0: 1.8, s1: 4.4, life: .7 }), crown: like(G.crown, { s0: 3.0, s1: 5.6 }),
};
const open = fn => { const a = pen.now; pen.now = null; try { return fn(); } finally { pen.now = a; } };      // 넓이의 울타리에 갇히지 않게(하늘과 사람 사이를 잇는 것)
const march = (d0, D, st, fn) => { for (; d0 < D; d0 += st) fn(d0); return d0; };
const back = t => { const e = clamp01(t) - 1; return 1 + 2.4 * e * e * e + 1.4 * e * e; };
const MEM = new WeakMap(), mem = fx => { let m = MEM.get(fx); if (!m) MEM.set(fx, m = {}); return m; };      // 여러 사건에 걸친 그림이 서로를 찾는 곳(맹수, 쇠사슬, 요래)
const live = (fx, id, team) => fx.round?.magic?.list?.findLast?.(q => q.id === id && q.team === team);
export const READY = {}, CAST = {}, HITS = {}, SND = {}, SND_AT = { star: {}, belt: {}, quake: {}, star1: {}, link: {}, jerk: {}, flood: {}, burst: {}, beasts: {}, converge: {}, gust: {}, flit: {}, dance: {} };
export const ON = { star: {}, belt: {}, bar: {}, quake: {}, star1: {}, link: {}, jerk: {}, flood: {}, dance: {}, burst: {}, beasts: {}, converge: {}, gust: {}, flit: {} };

// ═════════ 칼 장수: 광풍난무. 한 바퀴 휘두르면 칼바람 여덟 줄기가 사방으로 달려 나간다
CAST.samo = (fx, c) => { const T = paint('steel'), y = fx.h(c.x, c.z), r = Math.min(9, c.k.L * .30), up = c.stage > 1; open(() => whirl(fx, c, r, c.echo ? R.blood : R.steel, { n: 3, tail: 1.7, h: 1.8, up: .34, T: .16, life: .30, spin: 22, dir: c.echo ? -1 : 1 })); fx.glow.put(T.star, 0, c.x, y + 2.4, c.z, 0, 0, 0, 2.0); ringDust(fx, c.x, c.z, 1.4, 18, 14, G.puff, 1.05); if (up) pool(fx, c.x, c.z, 8, c.echo ? R.blood : R.steel, { life: 1, light: .8, turn: c.echo ? -2 : 2 }); };
ON.star.samo = (fx, e) => {
  const { n, L, w, v } = e, up = e.stage > 1, row = e.i ? R.blood : R.steel, T = paint(row), T1 = L / v, H = 3.5 + w * .42, th = .75 + w * .13, p = fx.piece('f-fin').at(e.x, e.z, 1, 0); let d0 = 1.5; swath(fx, pen.now, row, { v, cool: .30, life: 1.9, soil: .9, lines: .9, light: .85 });
  fx.run([p], T1 + .34, t => {
    const D = Math.min(L, v * t + 1.2), k = clamp01((t - T1) / .28); p.t(t, k).P(D + k * .3, H * (.45 + .55 * clamp01(t / .10)), th, row).Q(n, e.a0, 7.5, up ? 1.5 : 1.1); p.mesh.visible = k < 1;
    d0 = march(d0, D, .95, d => { for (let i = 0; i < n; i++) { const a = e.a0 + i / n * TAU, C = Math.cos(a), S = Math.sin(a), o = rs(w * .45), X = e.x + C * d - S * o, Z = e.z + S * d + C * o, Y = fx.h(X, Z), q = Math.sign(o); if (rnd() < .75) fx.soft.put(rnd() < .7 ? M.low : G.puff, 0, X, Y + .5, Z, C * 7 - S * q * 6, rr(1, 3.4), S * 7 + C * q * 6, rr(.5, .9)); fx.glow.put(T.dash, 0, X, Y + rr(.6, 3.6), Z, C * rr(28, 46), rs(1), S * rr(28, 46), rr(.8, 1.3)); if (rnd() < .35) fx.soft.put(G.chunk, 0, X, Y + .3, Z, C * 6 - S * q * 5, rr(4, 9), S * 6 + C * q * 5, rr(.6, 1.1)); if (rnd() < .3) fx.glow.put(T.spark, 0, X, Y + .6, Z, C * 14 + rs(5), rr(3, 10), S * 14 + rs(5), 1); } });
  });
  fx.later(T1, () => { for (let i = 0; i < n; i++) { const a = e.a0 + i / n * TAU, X = e.x + Math.cos(a) * (L - 1), Z = e.z + Math.sin(a) * (L - 1); fx.glow.put(T.star, rnd() * .03, X, fx.h(X, Z) + 2, Z, 0, 0, 0, rr(1, 1.5)); fling(fx, T.dash, X, fx.h(X, Z) + 1.8, Z, Math.cos(a), Math.sin(a), 3, 26, 0, 7, .5, 1.1); } });
  if (!up) return; rim(fx, e.x, e.z, L * .92, n * 2, T, { k: 1.1, out: 20, wait: T1 * .8 });
  if (e.i) for (let i = 0; i < n; i++) { const a = e.a0 + (i + .5) / n * TAU, C = Math.cos(a), S = Math.sin(a), d = L * .5; cut(fx, e.x + C * d, 2.4, e.z + S * d, L * .46, .9, lean(fx, C, S), i % 2 ? R.steel : R.blood, { bend: .3, life: .34, draw: .05, core: .85, wait: T1 * .55 + i * .012, flip: i % 2 ? 1 : -1 }); }
};
SND.samo = [['whirl', 1]]; SND_AT.star.samo = [['wind-slash', .9], ['cleave-big', .6, .08], ['blade-sweep', .6, .18]];

// ═════════ 창 장수: 창의 숲. 겨눈 곳을 가로질러 긴 창이 줄줄이 솟아 울타리처럼 선다
CAST.changrim = (fx, c) => { const T = paint('steel'), y = fx.h(c.x, c.z); fx.glow.put(T.star, 0, c.x + c.dx, y + 1, c.z + c.dz, 0, 0, 0, 1.5); ringDust(fx, c.x, c.z, 1, 14, 11); clods(fx, c.x + c.dx * 1.5, c.z + c.dz * 1.5, .8, 8, 6, 5, 11, 1.1); };
ON.belt.changrim = (fx, e) => {
  const { W, w, rows } = e, D = span(e), stay = kit(e.skill, e.stage, e.size).bar || 3, up = e.stage > 1, m = Math.min(Math.floor(240 / rows), Math.round(W / 1.05)), T = paint(up ? 'gold' : 'steel'), p = fx.piece('f-spears').at(e.x, e.z, e.dx, e.dz), P2 = paint('pale'); swath(fx, pen.now, R.earth, { v: 0, cool: .5, life: D + stay + .6, soil: .8, lines: .35, light: .2 });
  fx.run([p], D + stay + .75, t => p.t(t, smooth(D + stay + .4, D + stay + .75, t)).P(W, w, rows, 4.9).Q(m, smooth(D + stay, D + stay + .6, t), up ? R.gold : R.blood, up ? 1.3 : .8));
  // 가까운 줄부터: 땅이 터지고 창끝이 번쩍인다
  for (let i = 0; i < rows; i++) fx.later((1 + i * 17 / rows) / 30, () => { const z = w / 2 - (i + .5) * w / rows; for (let k = 0, N = Math.round(W / 1.5); k < N; k++) { const [X, Z] = side(e, ((k + rnd()) / N - .5) * W, z + rs(.5)), Y = fx.h(X, Z); fx.soft.put(rnd() < .4 ? M.big : G.puff, 0, X, Y + .4, Z, rs(4), rr(2, 6), rs(4), rr(.55, .9)); fx.soft.put(G.chunk, 0, X, Y + .3, Z, rs(5), rr(6, 13), rs(5), rr(.8, 1.4)); if (k % 2) fx.glow.put(T.dash, 0, X, Y + 1, Z, 0, rr(26, 44), 0, rr(.8, 1.3)); if (k % 3 === 0) fx.glow.put(P2.star, .05, X, Y + 4.6, Z, 0, 0, 0, rr(.6, 1)); if (rnd() < .3) fx.debris(X, Y + 2, Z, rs(1), rs(1), .5); } });
  // 서 있는 동안 창끝을 따라 빛이 한 번씩 훑는다
  let n = .9; fx.run([], D + stay - .4, t => { if (t < n) return; n += up ? .9 : 1.5; for (let k = 0; k < 14; k++) { const [X, Z] = side(e, (k / 13 - .5) * W * .96, rs(w * .4)); fx.glow.put(G.glint, k * .028, X, fx.h(X, Z) + 4.5, Z, 0, 0, 0, rr(.8, 1.2)); } });
  if (!up) return; fx.later(D, () => { for (let k = 0; k < 10; k++) { const [a, b] = side(e, (k / 9 - .5) * W, rs(w * .3)); fx.glow.put(T.star, k * .02, a, fx.h(a, b) + 4.8, b, 0, 0, 0, 1.5); } });
};
ON.bar.changrim = () => { /* 창은 belt에서 이미 서 있다 */ };
SND.changrim = [['earth-crack', .7]]; SND_AT.belt.changrim = [['earth-crack', 1], ['spear', .9, .12], ['spear', .8, .34], ['armor', .5, .5]];

// ═════════ 힘 장수: 천붕. 땅이 고리처럼 뒤집혀 나간다
CAST.cheonbung = (fx, c) => { const T = paint('earth'), y = fx.h(c.x, c.z); fx.glow.put(paint('pale').star, 0, c.x, y + 1.6, c.z, 0, 0, 0, 2.6); fx.glow.put(T.burst, 0, c.x, y + 1.2, c.z, 0, 0, 0, 1.4); fx.low.put(G.pit, .02, c.x, y, c.z, 0, 0, 0, 1.5); ringDust(fx, c.x, c.z, 1, 16, 12, M.big, .6, 3); };
ON.quake.cheonbung = (fx, e) => {
  const { i, n, r0, r1 } = e, up = e.stage > 1, last = i >= n - 1, T = paint(up ? 'sun' : 'earth'), rm = (r0 + r1) / 2 + .4, N = Math.max(6, Math.min(up ? 26 : 22, Math.round(TAU * rm / 4.2))), a0 = rnd() * TAU, k = 1.15 + (r1 - r0) * .10 + i * .10, H = 2.0 + (r1 - r0) * .16 + i * .25, p = fx.piece('f-heave').at(e.x, e.z), g = fx.piece('crack').at(e.x, e.z, 1, 0, 0, 0, r1 * 1.05, r1 * 1.05); swath(fx, pen.now, up ? R.sun : R.earth, { v: 0, cool: .4, life: 2.6, soil: .9, lines: .3, light: up ? .4 : .12 });
  fx.run([g, p], 3.0, t => { const u = easeOut(clamp01(t / .20), 1.6), f = clamp01(t / .09) * (1 - smooth(.16, .46, t)); p.t(t, smooth(.30, .48, t)).P(r0 + (r1 - r0) * u, 2.2 + (r1 - r0) * .55, H * f, T.row).Q(0, up ? 1.3 : .35, .8); p.mesh.visible = t < .48; g.t(t, smooth(1.4, 3, t)).P(r1 * .985, 0, up ? R.fire : R.earth, (up ? 1.4 : .4) * (1 - smooth(.3, 1.5, t))).Q(.10, .8); });
  for (let j = 0; j < N; j++) { const a = a0 + (j + rs(.24)) / N * TAU, C = Math.cos(a), S = Math.sin(a), q = rm + rs((r1 - r0) * .14), X = e.x + C * q, Z = e.z + S * q, Y = fx.h(X, Z), t = .02 + rnd() * .03, m = k * rr(.85, 1.2); if (i % 2 && j % 3 === 1) fx.so.rise(BIG.SPIKE, t, X, Y - .15, Z, m * .6, m * .8, C, S, rr(.3, .6), rr(1.1, 1.6)); else fx.so.rise(BIG.SLAB, t, X, Y + m * .08, Z, m, m * rr(.9, 1.15), C, S, rr(.55, .95), rr(1.2, 1.8)); fx.soft.put(M.big, t, X, Y + .5, Z, C * 7, rr(1.4, 4), S * 7, rr(.55, .85)); clods(fx, X, Z, .8, 4, 7, 6, 13, 1.4, t); }
  for (let j = 0; j < 6 + i * 3; j++) { const a = rnd() * TAU, q = r0 + (r1 - r0) * rnd(), X = e.x + Math.cos(a) * q, Z = e.z + Math.sin(a) * q; fx.so.toss(rnd() < .5 ? PIECE.STONE : PIECE.STONE2, .02, X, fx.h(X, Z) + .5, Z, Math.cos(a) * rr(1, 5), rr(10, 16), Math.sin(a) * rr(1, 5), rr(.45, .85), fx.h(e.x, e.z), 2.4, [.92, .78, .60]); }
  fx.stamp('ring', e.x, e.z, 1, 0, { box: [0, 0, r1 * 1.08, r1 * 1.08], P: [r1 * .975, 1.1 + i * .15, up ? R.sun : R.pale, 0], Q: [r0 / r1, 2, 1], life: .40 }); ringDust(fx, e.x, e.z, r0 + (r1 - r0) * .5, 12 + i * 6, 9, G.puff, 1.1, 3, .03);
  if (!up) return; if (!i) pool(fx, e.x, e.z, r1 * n, R.sun, { life: 1.9, light: 1, turn: .2 }); for (let j = 0; j < 4; j++) { const a = rnd() * TAU, v = rr(6, 14); fx.so.hurl(j % 2 ? BIG.BOULDER : BIG.BOULDER2, .03, e.x + Math.cos(a) * rm, fx.h(e.x, e.z) + .6, e.z + Math.sin(a) * rm, Math.cos(a) * v * .4, rr(10, 16), Math.sin(a) * v * .4, rr(.5, .95), fx.h(e.x, e.z) + .3, 2); }
  if (last) { blaze(fx, e.x, e.z, r1 * .80, 12, 9, R.sun, { stay: .7, gap: .012, wide: 1.6 }); slabs(fx, e.x, e.z, r1 * .42, 7, 1.7, .04, 1.8); }
};
SND.cheonbung = [['drum-big', .7]]; SND_AT.quake.cheonbung = [['earth-crack', 1], ['slam', .9, .03]];

// ═════════ 책사: 유성화우. 큰 불별이 하나씩, 제 그림자가 짙어진 자리에 떨어진다
CAST.yuseong = (fx, c) => { const T = paint('fire'), y = fx.h(c.x, c.z); ringAt(fx, c.x, c.z, 4, .6, R.fire, { life: .6 }); for (let i = 0; i < 16; i++) fx.glow.orbit(T.orbit, rnd() * .2, c.x, y + rr(.4, 2), c.z, rr(1.6, 2.6), .8, rr(5, 10), 1, rnd() * TAU); };
ON.star1.yuseong = (fx, e) => {
  const T1 = span(e), up = e.stage > 1, last = up && e.i >= e.n - 1, r = e.r, k = r / 4.4 * (last ? 1.35 : 1.12), T = paint('fire'), y = fx.h(e.x, e.z), s = e.team ? -1 : 1, X = e.x - s * 17, Y = y + 36, Z = e.z - 9, q = fx.piece('f-shade').at(e.x, e.z, 1, 0, 0, 0, r, r), a0 = rnd() * TAU; fx.run([q], T1, t => { const u = clamp01(t / T1); q.t(t, 0).P(r * (.45 + .53 * u), .20 + .55 * u); });
  // 불덩이 속에 진짜 바위가 있다: 떨어져 박힌 채 달아오른 빛을 낸다
  open(() => { bigStar(fx, e.x, e.z, 0, k, { T: T1, omen: T1, burn: up ? 3.4 : 2.2, head: 1.9 }); fx.so.fall(BIG.BOULDER, 0, T1, X, Y, Z, (e.x - X) / T1, (y + k * .5 - Y) / T1, (e.z - Z) / T1, 1.9 * k, -7 * s, up ? 2.4 : 1.6); });
  fx.later(T1, () => {
    swath(fx, pen.now, R.fire, { v: 0, cool: .8, life: up ? 3.2 : 2.2, soil: 1, lines: .3, light: 1 }); fx.stamp('ring', e.x, e.z, 1, 0, { box: [0, 0, r * 1.15, r * 1.15], P: [r * .97, 1 + r * .05, R.fire, 0], Q: [.15, 2.6, 1.4], life: .42 }); const g = fx.piece('crack').at(e.x, e.z, 1, 0, 0, 0, r * 1.05, r * 1.05); fx.run([g], 2.6, t => g.t(t, smooth(1.3, 2.6, t)).P(r * .97, 0, R.fire, 1.6 * (1 - smooth(.2, 1.8, t))).Q(.08, .8));
    const N = Math.round(5 + r * .8); for (let i = 0; i < N; i++) { const a = a0 + (i + rs(.25)) / N * TAU, C = Math.cos(a), S = Math.sin(a), d = r * rr(.62, .84), m = k * rr(.75, 1.1), A = e.x + C * d, B = e.z + S * d; fx.so.rise(BIG.SLAB, rnd() * .03, A, fx.h(A, B) - .2, B, m, m, C, S, rr(.6, 1), rr(1.3, 1.9)); } for (let i = 0; i < 5; i++) { const a = rnd() * TAU, v = rr(.4, .9) * r; fx.so.hurl(i % 2 ? BIG.BOULDER : BIG.BOULDER2, 0, e.x + Math.cos(a), y + .8, e.z + Math.sin(a), Math.cos(a) * v, rr(7, 13), Math.sin(a) * v, k * rr(.3, .5), y + .2, 1.8); }
    embers(fx, e.x, y + 1, e.z, 1.5, 16, 12, 6, 17, G.ember, 1.4); fx.glow.put(T.star, 0, e.x, y + 2, e.z, 0, 0, 0, 2.4 * k); ringDust(fx, e.x, e.z, r * .5, 16, 6 + r, M.big, .75, 3);
    if (last) { slam(fx, e.x, e.z, r * .95, T, { rock: 2, dust: 1.6, hot: 1.4, life: 3.4 }); blaze(fx, e.x, e.z, r * .7, 9, 13, R.fire, { stay: 1, gap: .02, wide: 1.9, inner: .5 }); }
  });
};
SND.yuseong = [['skill-wind', .9], ['drum-buff', .5, .05]]; SND_AT.star1.yuseong = [['meteor', 1], ['slam', 1, .39], ['fire-burst', .7, .42]];

// ═════════ 모사: 연환계. 둘레에 쇠말뚝이 박히고 쇠사슬이 적병과 적병을 잇는다. 한 명이 쓰러지면 이어진 사슬이 팽팽해지며 둘을 끌어 쓰러뜨린다. 강화하면 사슬이 탄다
CAST.yeonhwan = (fx, c) => {
  const x = c.ax, z = c.az, r = c.k.r, D = kit(c.id, c.stage, c.size).link?.[0] || c.k.dur || 8, up = c.stage > 1, T = paint('steel'), N = 10, a0 = rnd() * TAU, g = fx.piece('e-links').at(x, z, 1, 0, 0, 0, r * 1.05, r * 1.05); fx.run([g], D + .8, t => g.t(t, smooth(D, D + .8, t)).P(r * .985, .60, R.steel, clamp01(t / .26)).Q(.25, up ? smooth(.2, .8, t) : 0));
  for (let i = 0; i < N; i++) { const a = a0 + i / N * TAU, C = Math.cos(a), S = Math.sin(a), X = x + C * r * .985, Z = z + S * r * .985, w = i * .022, Y = fx.h(X, Z); fx.so.plant(TIMBER.PIKE, w, X, Y, Z, 2.2, 3.2, 2.2, rnd() * 6, C, S, .16, D + .2 - w); fx.soft.puff(4, G.puff, w, X, Y + .4, Z, .6, 7, .8, 4, .85); clods(fx, X, Z, .7, 4, 6, 5, 11, 1, w); fx.glow.put(T.star, w + .05, X, Y + 2.6, Z, 0, 0, 0, .8); }
  ringAt(fx, x, z, r, 1.1, R.steel, { life: .5 });
};
ON.link.yeonhwan = (fx, e) => {
  const r = fx.round, D = span(e), hot = e.stage > 1, W = [...(e.men || [])], at = e.at_ || [], POS = new Map(), T = paint(hot ? 'fire' : 'steel'), p = open(() => fx.piece('f-chains').at(e.x, e.z)), U = p.u.uTie.value, V = p.u.uLk.value, S = Array(CHAINS).fill(null), deg = new Map(); W.forEach((j, i) => POS.set(j, { x: at[i][0], z: at[i][1] })); for (const v of V) v.set(0, 0, 0, 0); if (W.length < 2) return;
  const up = j => r ? r.hp[j] > 0 && r.st[j] < 6 : true, near = j => { const a = POS.get(j); let b = -1, bd = 9.5; for (const k of W) { if (k === j || (deg.get(k) || 0) > 2 || !up(k) || S.some(s => s && (s.a === j && s.b === k || s.a === k && s.b === j))) continue; const q = POS.get(k), d = Math.hypot(q.x - a.x, q.z - a.z); if (d > 1.0 && d < bd) { bd = d; b = k; } } return b; };
  const tie = (i, t) => { for (let n = 0; n < 6; n++) { const j = W[rnd() * W.length | 0]; if (!up(j) || (deg.get(j) || 0) > 2) continue; const k = near(j); if (k < 0) continue; S[i] = { a: j, b: k, t, pull: 0, end: -1, sag: rr(.35, .75) }; deg.set(j, (deg.get(j) || 0) + 1); deg.set(k, (deg.get(k) || 0) + 1); return; } };
  for (let i = 0; i < CHAINS; i++) tie(i, .06 + i * .004); let nx = .6, m = 0; const me = mem(fx); me.ties = me.ties || [null, null]; me.ties[e.team] = { S, POS, t: 0, run: true };
  open(() => fx.run([p], D + .5, (t, dt) => {
    const f = 1 - Math.exp(-dt * 16), k = smooth(D, D + .5, t); me.ties[e.team].t = t; if (r) for (const [j, q] of POS) { q.x += (r.x[j] + fx.ox - q.x) * f; q.z += (r.z[j] - q.z) * f; }
    S.forEach((s, i) => { if (!s) { V[i].w = 0; return; } const a = POS.get(s.a), b = POS.get(s.b), age = t - s.t; U[i].set(a.x, a.z, b.x, b.z); if (s.end < 0 && !(up(s.a) && up(s.b)) && !s.keep) s.end = t; if (s.end >= 0 && t - s.end > .34 || Math.hypot(a.x - b.x, a.z - b.z) > 13) { deg.set(s.a, (deg.get(s.a) || 1) - 1); deg.set(s.b, (deg.get(s.b) || 1) - 1); S[i] = null; V[i].w = 0; return; } s.pull = Math.max(0, s.pull - dt * 3.2); const o = s.end < 0 ? 1 : 1 - (t - s.end) / .34; V[i].set(easeOut(clamp01(age / .16), 1.6), Math.max(s.pull, 1 - clamp01(age / .22), s.end >= 0 ? o : 0), s.sag, o * clamp01(age / .03) * .96); });
    p.t(t, k).P(0, 0, .30, R.steel).Q(hot ? .75 + .25 * Math.sin(t * 7) : 0, hot ? 1.2 : .9); if (t > nx && t < D - .5) { nx = t + .22; for (let i = 0, n = 0; i < CHAINS && n < 6; i++) if (!S[i]) { tie(i, t); n++; } }
    if (hot && t > .25 && t < D) for (m += dt * 90; m >= 1; m--) { const i = rnd() * CHAINS | 0, s = S[i]; if (!s) continue; const u = rnd(), a = U[i], X = a.x + (a.z - a.x) * u, Z = a.y + (a.w - a.y) * u, Y = fx.h(X, Z) + 1.1; fx.fire.put(M.tongue, 0, X, Y - .2, Z, 0, 0, 0, rr(.5, .95)); if (rnd() < .4) fx.fire.put(G.ember, 0, X, Y + .4, Z, rs(1), rr(2, 6), rs(1), rr(.6, 1.1)); }
  }));
  fx.later(.10, () => { for (let i = 0; i < Math.min(26, at.length); i++) { const [X, Z] = at[rnd() * at.length | 0]; fx.glow.put(T.star, rnd() * .1, X, fx.h(X, Z) + 1.8, Z, 0, 0, 0, .6); fx.soft.put(M.low, rnd() * .1, X, fx.h(X, Z) + .4, Z, rs(4), rr(.6, 2), rs(4), rr(.4, .7)); } });
};
// 한 명이 쓰러지자 이어진 사람들이 끌려 넘어진다: 사슬이 번쩍이며 팽팽해진다
ON.jerk.yeonhwan = (fx, e) => {
  const o = mem(fx).ties?.[e.team], hot = e.stage > 1, T = paint(hot ? 'fire' : 'steel'), y0 = fx.h(e.x, e.z); (e.at_ || []).forEach(([X, Z], n) => {
    const Y = fx.h(X, Z), l = Math.hypot(e.x - X, e.z - Z) || 1, dx = (e.x - X) / l, dz = (e.z - Z) / l, j = e.men[n]; if (o && o.S) { let s = o.S.find(q => q && (q.a === e.from && q.b === j || q.a === j && q.b === e.from)); if (!s && o.POS.has(e.from) && o.POS.has(j)) { const i = o.S.findIndex(q => !q); if (i >= 0) { s = o.S[i] = { a: e.from, b: j, t: o.t - .05, pull: 1, end: -1, sag: .3 }; } } if (s) { s.pull = 1; s.end = o.t + .10; s.keep = 1; } }
    fling(fx, T.dash, X, Y + 1.3, Z, dx, dz, 4, 22, 0, 4, .3, 1.1); fx.glow.put(T.star, 0, X, Y + 1.6, Z, 0, 0, 0, 1.0); sparks(fx, T.spark, X, Y + 1.5, Z, 5, 9, 2, 9, 1); fling(fx, G.puff, X, Y + .4, Z, dx, dz, 3, 9, .6, 2.6, .7, .8, 'soft'); if (hot) fx.fire.put(M.flame, .03, X, Y, Z, 0, 0, 0, rr(.9, 1.3)); });
  fx.glow.put(T.star, 0, e.x, y0 + 1.5, e.z, 0, 0, 0, 1.2);
};
SND.yeonhwan = [['chain', 1], ['gate-break', .6, .05]]; SND_AT.link.yeonhwan = [['chain', .8, .10], ['armor', .5, .16]]; SND_AT.jerk.yeonhwan = [['chain', .6]];

// ═════════ 문관: 격류. 겨눈 곳에서 물이 터져 올라 갓처럼 바깥으로 쏟아지고, 진창이 남는다
READY.gyeokryu = (fx, c) => { const { r } = c.k; for (let i = 0; i < 12; i++) { const a = rnd() * TAU, q = r * .3 * rnd(), X = c.ax + Math.cos(a) * q, Z = c.az + Math.sin(a) * q; fx.glow.put(G.spray, rnd() * .22, X, fx.h(X, Z) + .3, Z, rs(2), rr(4, 9), rs(2), rr(.7, 1.1)); } };
CAST.gyeokryu = (fx, c) => { const T = paint('water'); ringAt(fx, c.x, c.z, 5, .7, R.water, { life: .5 }); fx.glow.put(T.star, 0, c.x, fx.h(c.x, c.z) + 2.8, c.z, 0, 0, 0, 1.3); };
ON.flood.gyeokryu = (fx, e) => {
  const { x, z, r } = e, T1 = span(e), up = e.stage > 1, T = paint('water'), y = fx.h(x, z), H = 4.4 + r * .16, mud = Math.max(2, ((e.mud || e.t1 + 150) - e.t0) / 30), p = fx.piece('f-fount').at(x, z), w = fx.piece('f-heave').at(x, z), g = fx.piece('f-mud').at(x, z, 1, 0, 0, 0, r, r), a0 = rnd() * TAU; let n = 0, m = 0;
  fx.run([g], mud + .8, t => g.t(t, smooth(mud, mud + .8, t)).P(r, r * clamp01(t / T1) * 1.02 + .7, 1 - smooth(.6, mud * .8, t)));
  fx.run([w, p], T1 + .75, (t, dt) => {
    const u = clamp01(t / T1), k = clamp01((t - T1) / .38), Q = r * u; p.t(t, smooth(T1 + .08, T1 + .55, t)).P(Math.max(.8, r * Math.min(1, u * 1.15 + .10)), H * easeOut(clamp01(t / .14), 2), clamp01((t - T1 * .7) / .55) ** 1.5, R.water).Q(1.3 + r * .08, 1); p.mesh.visible = t < T1 + .55; w.t(t, k).P(Math.max(.6, Q - .6), 2.6, (1.5 + r * .11) * (1 - .8 * k), R.water).Q(1, 1, .5); w.mesh.visible = k < 1;
    if (t < T1 + .1) for (n += dt * (170 + r * 9); n >= 1; n--) { const a = rnd() * TAU, C = Math.cos(a), S = Math.sin(a), v = rr(.5, 1) * r / T1 * .75; fx.glow.put(G.spray, 0, x + C * rr(.3, 2), y + rr(1, H * .9), z + S * rr(.3, 2), C * v, rr(3, 12), S * v, rr(.9, 1.6)); if (rnd() < .5) { const X = x + C * Q * .95, Z = z + S * Q * .95; fx.soft.put(rnd() < .5 ? M.foam : G.foam, 0, X, fx.h(X, Z) + rr(.3, 1.8), Z, C * rr(6, 14), rr(1, 5), S * rr(6, 14), rr(.55, .95)); } }
    if (t > .16 && t < T1 + .4) for (m += dt * 26; m >= 1; m--) { const a = rnd() * TAU, q = r * Math.sqrt(rnd()) * .95, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q; geyser(fx, X, Z, rr(.7, 1.2)); }
  });
  fx.soft.put(M.crown, 0, x, y - .1, z, 0, 0, 0, 1.5); ringDust(fx, x, z, 1, 10, 8, G.puff, .8); fx.later(T1, () => { for (let i = 0, N = Math.round(8 + r); i < N; i++) { const a = a0 + i / N * TAU, X = x + Math.cos(a) * r * .9, Z = z + Math.sin(a) * r * .9; geyser(fx, X, Z, rr(.7, 1.1), rnd() * .08); } });
  // 물이 빠진 뒤 진창에서 거품이 인다
  let b = 0; fx.run([], mud - .4, (t, dt) => { if (t > .8) for (b += dt * r * .9; b >= 1; b--) { const a = rnd() * TAU, q = r * Math.sqrt(rnd()) * .92, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q; if (rnd() < .3) fx.soft.put(G.crown, 0, X, fx.h(X, Z) - .1, Z, 0, 0, 0, rr(.35, .6)); else fx.glow.put(G.spray, 0, X, fx.h(X, Z) + .2, Z, rs(1), rr(1.5, 4), rs(1), rr(.5, .8)); } });
  if (!up) return; pool(fx, x, z, r * 1.05, R.water, { life: 1.2, light: .8, turn: 1.4 }); for (let i = 0; i < 3; i++) fx.later(.05 + i * .13, () => { geyser(fx, x + rs(1), z + rs(.6), 3.2 - i * .4); fx.soft.put(M.crown, 0, x, y - .1, z, 0, 0, 0, 1.9 + i * .4); });
  fx.later(T1 * .8, () => { for (let i = 0; i < 7; i++) { const a = a0 + i / 7 * TAU, X = x + Math.cos(a) * r * .6, Z = z + Math.sin(a) * r * .6; geyser(fx, X, Z, 2.0, i * .05); fx.soft.put(M.crown, i * .05, X, fx.h(X, Z) - .1, Z, 0, 0, 0, 1.1); } });
};
SND.gyeokryu = [['splash', .5]]; SND_AT.flood.gyeokryu = [['water-wave', 1.1], ['roar-wave', .5, .10]];

// ═════════ 가인: 월하무. 등 뒤에 달이 뜨고 달빛 속에서 춤추는 동안 꽃잎과 적이 함께 끌려온다. 끝에 꽃보라가 쓸어 낸다
CAST.wolhamu = (fx, c) => { const T = paint('pink'); fx.glow.put(T.star, 0, c.x, fx.h(c.x, c.z) + 3, c.z, 0, 0, 0, 1.6); petals(fx, c.x, fx.h(c.x, c.z) + 2.4, c.z, 24, 9); };
ON.dance.wolhamu = (fx, e) => {
  const r = e.r, H = span(e), up = e.stage > 1, m = open(() => fx.piece('e-moon')), b = open(() => fx.piece('f-beam')), l = fx.piece('e-light'), s = open(() => fx.piece('c-silk')); let x = e.x, z = e.z, y = fx.h(x, z), n = 0, k0 = 0, g = 0; const me = mem(fx); me.moon = { end: -1 };
  fx.run([l, b, m, s], H + 1.0, (t, dt) => {
    const w = spot(fx, e.team, e.o, x, z); if (w.on && t < H) { x = w.x; z = w.z; y = w.y; } const [bx, bz] = away(5), G0 = back(t / .5), R0 = up ? 3.3 : 2.8, top = Math.max(4.2, Math.min(fx.roof(x + bx, z + bz) - R0 * 1.04, 10.2 + 1.3 * easeOut(clamp01(t / 1.2)))), o = smooth(H - .02, H + .7, t), a = t * 4.2;
    m.at(x + bx, z + bz).t(t, o).P(R0 * G0, top, 0, R.pale).Q(.30); b.at(x, z).t(t, o).P(r * .97, top * .96, R0 * .55, R.pale).Q((up ? 1.25 : 1) * easeOut(clamp01(t / .5))); l.at(x, z, 1, 0, 0, 0, r, r).t(t, o).P(r * .99, 1.5 * easeOut(clamp01(t / .5)), R.pale); s.at(x, z, Math.cos(a), Math.sin(a)).t(t, smooth(H - .1, H + .3, t)).P(5.4 * back(t / .4), .60, 2.6, R.pink).Q(3.3, .62, up ? 4 : 3, .25);
    if (t < H) { for (n += dt * (up ? 105 : 80); n >= 1; n--) { const q = r * rr(.45, .98); fx.soft.orbit(M.soul, 0, x, y + rr(.4, 2.6), z, q, q * .35, rr(-.2, .7), rr(.8, 1.4), rnd() * TAU); if (rnd() < .3) { const a = rnd() * TAU, d = r * Math.sqrt(rnd()); fx.soft.put(G.petal, 0, x + Math.cos(a) * d, y + rr(5, 9), z + Math.sin(a) * d, rs(1.5), -2, rs(1.5), rr(.9, 1.3)); } } for (g += dt * 26; g >= 1; g--) { const a = rnd() * TAU, q = r * rr(.6, .98), C = Math.cos(a), S = Math.sin(a); fx.glow.put(paint('pink').dash, 0, x + C * q, y + rr(.6, 2.6), z + S * q, -C * rr(8, 16), rs(.4), -S * rr(8, 16), rr(.7, 1.2)); } if (t >= k0) { k0 += .75; ringAt(fx, x, z, r, .7, k0 % 1.5 < .75 ? R.pale : R.pink, { from: r, life: .9, pow: 1.4, inner: .5, alpha: .8 }); } }
  });
  for (let i = 0; i < (up ? 3 : 1); i++) silk(fx, () => [x, z], { r: r * [.60, .86, .40][i], len: r * [1.5, 1.9, 1.2][i], wide: [1.5, 1.3, 1.2][i], h: [3.4, 2.4, 5.0][i], v: r * [2.0, 2.4, 1.8][i], T: H - .1, row: [R.pink, R.pale, R.blood][i], a0: -2.8 + i * 2.1, hand: i === 1 ? -1 : 1, wait: i * .12 });
};
ON.burst.wolhamu = (fx, e) => {
  const { x, z, r } = e, y = fx.h(x, z), K = paint('pink'), up = e.stage > 1, p = fx.piece('blade').at(x, z, 1, 0), q = fx.piece('blade').at(x, z, 1, 0), a0 = rnd() * TAU; swath(fx, pen.now, R.pink, { v: r / .16, cool: .5, life: 2, soil: .3, lines: .9, light: .9 }); for (const b of [p, q]) b.u.uBox.value.set(1, 0, .12, 0);
  fx.run([p, q], .85, t => { const u = clamp01(t / .30), k = clamp01((t - .30) / .46); p.t(t, k).P(r * (.25 + .74 * easeOut(u, 2)), a0 + t * 9, 1.3, 4).Q(.15, 1.6, .22, R.pink); q.t(t, k).P(r * (.12 + .62 * easeOut(u, 2)), a0 - t * 11, -1.2, 3).Q(.17, 2.8, .30, R.pale); });
  bloom(fx, x, z, r * .78, { flat: true, life: 1.5, open: .12, alpha: .70 }); fx.stamp('ring', x, z, 1, 0, { box: [0, 0, r * 1.1, r * 1.1], P: [r * .975, 1.3, R.pink, 0], Q: [.15, 2.6, 1.2], life: .5 });
  for (let i = 0, N = up ? 190 : 120; i < N; i++) { const a = rnd() * TAU, C = Math.cos(a), S = Math.sin(a), d = r * rr(.05, .5), v = rr(.8, 2.2) * r; fx.soft.put(G.petal, rnd() * .06, x + C * d, y + rr(.6, 3.4), z + S * d, C * v - S * v * .5, rr(0, 7), S * v + C * v * .5, rr(.9, 1.7)); } petals(fx, x, y + 3, z, 40, r * 1.2, 1.2); sparks(fx, K.spark, x, y + 2, z, 26, r * 1.2, 2, 12, 1.3); fx.glow.put(K.star, 0, x, y + 3, z, 0, 0, 0, 2.8); fx.glow.put(K.burst, 0, x, y + 2.4, z, 0, 0, 0, 2.0); ringDust(fx, x, z, r * .3, 22, 8 + r * .7, G.puff, 1.1);
  for (let i = 0; i < 22; i++) { const a = rnd() * TAU, d = r * .95 * Math.sqrt(rnd()); flower(fx, x + Math.cos(a) * d, z + Math.sin(a) * d, rr(1, 1.8), rnd() * .25); } if (up) { pool(fx, x, z, r, R.pink, { life: 1.9, light: 1.2, turn: 1.4 }); for (let i = 0; i < 90; i++) { const a = rnd() * TAU, q = r * rr(.35, .95); fx.soft.orbit(G.petal, rnd() * .5, x, y + rr(.4, 2), z, q, q * .8, rr(3, 9), rr(1.1, 1.9), a); } rim(fx, x, z, r * .92, 16, K, { k: 1.2, out: 18 }); }
};
SND.wolhamu = [['zither', .9], ['bells', .7, .10]]; SND_AT.burst.wolhamu = [['wind-slash', 1], ['skill-wind', .7, .06]];

// ═════════ 남만: 맹수 떼. 우리를 박차고 나온 범과 표범이 저마다 사람을 쫓아 달리고 덮친다. 자리는 계산의 것을 그대로 따른다
const PX = { tiger: 4.9 / 488, leopard: 4.5 / 498 }, FEET = { tiger: [224, 227, 244], leopard: [202, 203, 238] }, GAIT = 5.4;      // 그림 1px의 길이(m), 그림에서 발이 닿는 줄(px), 한 번 뛰는 거리(m)
CAST.maengsu = (fx, c) => { const T = paint('sun'), y = fx.h(c.x, c.z); ringDust(fx, c.x, c.z, 1.6, 20, 13, M.big, .55, 2.4); clods(fx, c.x + c.dx * 2, c.z + c.dz * 2, 2, 14, 8, 5, 12, 1.2); fx.glow.put(T.star, 0, c.x, y + 3, c.z, 0, 0, 0, 1.6); if (c.stage > 1) { pool(fx, c.x, c.z, 13, R.sun, { life: .9, light: .7 }); } };
ON.beasts.maengsu = (fx, e) => {
  const me = mem(fx), key = e.team + ':' + e.t0, H = me.herd?.[key]; if (H && H.round === fx.round) { H.list = e.list; return; } const D = Math.max(.5, (e.t1 - (fx.round?.tick ?? e.t0)) / 30), up = e.stage > 1, S = { list: e.list, round: fx.round }; me.herd = { [key]: S };
  const B = e.list.map((b, i) => { const kind = i % 3 === 2 ? 'leopard' : 'tiger', p = open(() => beast(fx, kind, 1, b.x + fx.ox, b.z, b.dx, b.dz)), q = open(() => fx.piece('f-shade').at(b.x + fx.ox, b.z, 1, 0, 0, 0, 2, 2)); return { i, kind, p, q, x: b.x + fx.ox, z: b.z, dx: b.dx, dz: b.dz, gone: rnd() * 4, pose: -1, step: 0, maul: 0, s: (up ? 1.42 : 1.28) * rr(.94, 1.06), roar: rr(.4, 3) }; });
  open(() => fx.run([...B.map(b => b.q), ...B.map(b => b.p)], D + .4, (t, dt) => {
    const L = live(fx, 'maengsu', e.team)?.beasts || S.list, k = smooth(D, D + .4, t), f = 1 - Math.exp(-dt * 20);
    for (const b of B) {
      const o = L[b.i]; if (!o) { b.p.mesh.visible = b.q.mesh.visible = false; continue; } const X = o.x + fx.ox, rest = typeof o.rest === 'number' && o.rest > 1 ? o.rest > (fx.round?.tick ?? 0) : !!o.rest; if (t > D) { b.x += b.dx * 13 * dt; b.z += b.dz * 13 * dt; } else { b.x += (X - b.x) * f; b.z += (o.z - b.z) * f; } b.dx += (o.dx - b.dx) * f; b.dz += (o.dz - b.dz) * f; const l = Math.hypot(b.dx, b.dz) || 1, Y = fx.h(b.x, b.z); b.maul = rest ? b.maul + dt : 0; if (!rest) b.gone += 15 * dt;
      // 뛰는 걸음: 뻗음 → 내려앉음 → 움츠림. 덮친 동안은 내려앉은 채 물고 흔든다
      const u = b.gone / GAIT, h = u - Math.floor(u), pose = rest ? 2 : h < .46 ? 1 : h < .72 ? 2 : 0, A = ARMS[b.kind][pose], px = PX[b.kind] * b.s * (b.kind === 'tiger' ? 1 : 1), w = (A[2] - A[0]) * px / 2, hh = (A[3] - A[1]) * px / 2, foot = FEET[b.kind][pose] * px - hh, hop = rest ? 0 : Math.max(0, Math.sin((h < .5 ? h / .5 : 0) * Math.PI)) * .75, shake = rest ? Math.sin(b.maul * 38) * .10 * Math.max(0, 1 - b.maul * 2.4) : 0;
      if (pose !== b.pose) { b.pose = pose; b.p.u.uRect.value.set(A[0] / 2048, 1 - A[3] / 1024, A[2] / 2048, 1 - A[1] / 1024); } b.p.at(b.x, b.z, b.dx / l, b.dz / l).t(t, k).P(w, hh, (rest ? -.10 : h < .46 ? .10 - .42 * h : .04) + shake, R.sun).Q(foot + hop, 0, 0, up ? 1.5 : .7); b.p.u.uBox.value.set(up && !rest ? 1.1 : 0, 0, 0, 0); b.p.mesh.visible = k < 1; b.q.at(b.x, b.z, b.dx / l, b.dz / l, 0, 0, w * .95, w * .50).t(t, k).P(w * .95, .42); b.q.mesh.visible = k < 1;
      const st = Math.floor(u + .54); if (!rest && st > b.step && t < D) { b.step = st; const q = -b.dx / l, v = -b.dz / l; for (let i = 0; i < 4; i++) fx.soft.put(i % 2 ? M.low : G.puff, 0, b.x + q * w * .6 + rs(.5), Y + .4, b.z + v * w * .6 + rs(.5), q * rr(3, 8) + rs(2), rr(1, 3), v * rr(3, 8) + rs(2), rr(.55, .9)); clods(fx, b.x + q * w * .7, b.z + v * w * .7, .4, 3, 5, 4, 8, 1); }
      if (rest && b.maul === dt) { fx.glow.put(paint('blood').slash, 0, b.x + b.dx, Y + 1.6, b.z + b.dz, 0, 0, 0, 1.0); ringDust(fx, b.x + b.dx, b.z + b.dz, .5, 9, 7, G.puff, .9); fx.bleed(b.x + b.dx, Y + 1.4, b.z + b.dz, b.dx, b.dz, 7); fx.debris(b.x + b.dx, Y + 1.4, b.z + b.dz, b.dx, b.dz, .9); } if (up && !rest && rnd() < dt * 26) fx.glow.put(paint('sun').dash, 0, b.x - b.dx * w + rs(.6), Y + rr(.6, 2.2), b.z - b.dz * w, b.dx * 12, rs(1), b.dz * 12, rr(.7, 1.1));
    }
    if (t > S.roar_ || S.roar_ === undefined) { if (S.roar_ !== undefined && t < D - .5) fx.say?.('tiger', .5, B[rnd() * B.length | 0].x); S.roar_ = t + rr(1.3, 2.1); }
  }));
};
HITS.maengsu = (fx, e) => { const n = Math.min(4, e.n); fx.soft.puff(3 + n, G.puff, 0, e.x, e.y + .6, e.z, .8, 7, .8, 3, .85); clods(fx, e.x, e.z, .7, 3 + n, 6, 4, 9); if (e.n) { fx.glow.put(tone(G.slash, R.pale, { s0: 3, s1: 4, life: .22 }), 0, e.x, e.y + 1.6, e.z, 0, 0, 0, .9); fx.bleed(e.x, e.y + 1.4, e.z, e.ux, e.uz, 3 + n); } };
SND.maengsu = [['tiger', 1.1], ['horn', .6, .05]];

// ═════════ 마초: 서량철기. 철갑 기병이 여러 쪽에서 몰려와 겨눈 곳에서 엇갈려 지나간다
CAST.cheolgap = (fx, c) => { const T = paint('gold'), y = fx.h(c.x, c.z); fx.glow.put(T.star, 0, c.x, y + 3.6, c.z, 0, 0, 0, 1.8); ringAt(fx, c.x, c.z, 7, .9, R.gold, { life: .6 }); ringDust(fx, c.x, c.z, 1, 12, 9); };
ON.converge.cheolgap = (fx, e) => {
  const { L, w, v, a } = e, up = e.stage > 1, T = paint('gold'), T1 = L / v, half = T1 / 2, y = fx.h(e.x, e.z), m = Math.max(2, Math.min(3, Math.round(w / 2.6))), ranks = up ? 3 : 4; swath(fx, pen.now, R.gold, { v: 0, cool: .5, life: T1 + 1.6, soil: .8, lines: .5, light: .35 });
  a.forEach((g, i) => {
    const dx = Math.cos(g), dz = Math.sin(g), c = { x: e.x - dx * L / 2, z: e.z - dz * L / 2, dx, dz }, herd = [], q = fx.piece('f-moon').at(c.x, c.z, dx, dz), o = fx.piece('hooves').at(c.x, c.z, dx, dz, L / 2, 0, L / 2 + 1, w * .55); let d0 = 0;
    for (let k = 0; k < ranks; k++) for (let j = 0; j < m; j++) { const s = ((j + .5) / m - .5) * w * .92 + rs(.2), b = .8 + k * 4.9 + rnd() * .7, [X, Z] = side(c, -b, s); herd.push([X, Z, L + b * .35, rr(1.30, 1.42)]); } open(() => fx.ri.herd(i * .02, herd, dx, dz, v, R.gold, 1, -1)); fx.soft.puff(9, M.big, i * .02, c.x, fx.h(c.x, c.z) + .6, c.z, w * .5, 8, .6, 3, .8);
    fx.run([o, q], T1 + 1.8, t => { const D = Math.min(L, v * t), k = clamp01((t - T1) / .24); q.t(t, k).P(D + 1.2, w * .56, 1.5, R.gold).Q(1.7, 0, 5, up ? 1.3 : .9); q.mesh.visible = k < 1 && D > .5; o.t(t, smooth(T1 + .5, T1 + 1.8, t)).P(D, w * .5, L, R.gold); d0 = march(d0, D, .6, d => { for (let j = 0; j < 2; j++) { const s = rs(w * .5), [X, Z] = side(c, d - rnd() * 6, s), Y = fx.h(X, Z), n = Math.sign(s); fx.soft.put(rnd() < .5 ? M.low : G.puff, 0, X, Y + .5, Z, dx * 9 - dz * n * 5, rr(.8, 2.8), dz * 9 + dx * n * 5, rr(.6, 1)); if (rnd() < .5) fx.glow.put(T.dash, 0, X, Y + rr(.8, 3.8), Z, dx * rr(26, 42), rs(1), dz * rr(26, 42), rr(.7, 1.2)); if (rnd() < .35) fx.soft.put(G.chunk, 0, X, Y + .2, Z, dx * 8 + rs(3), rr(4, 9), dz * 8 + rs(3), rr(.6, 1.1)); } }); });
    fx.later(T1, () => { const [X, Z] = side(c, L - 1, 0); fx.soft.puff(8, M.big, 0, X, fx.h(X, Z) + .6, Z, w * .4, 8, .6, 3, .8); fling(fx, T.dash, X, fx.h(X, Z) + 2, Z, dx, dz, 5, 28, 0, 6, .5, 1.1); });
  });
  // 가운데에서 엇갈리는 순간 쇠와 쇠가 부딪친다
  fx.later(half - .02, () => { fx.glow.put(T.star, 0, e.x, y + 2.6, e.z, 0, 0, 0, 2.8); fx.glow.put(T.burst, 0, e.x, y + 1.8, e.z, 0, 0, 0, 1.5); sparks(fx, T.spark, e.x, y + 1.8, e.z, 34, 17, 3, 14, 1.3); ringDust(fx, e.x, e.z, 1.5, 22, 14, M.big, .7, 3.4); clods(fx, e.x, e.z, 2, 16, 9, 6, 14, 1.3); fx.stamp('ring', e.x, e.z, 1, 0, { box: [0, 0, 9, 9], P: [8, 1.1, R.gold, 0], Q: [.15, 2.4, 1.2], life: .5 }); if (up) blaze(fx, e.x, e.z, 5, 7, 10, R.gold, { stay: .7, gap: .02, wide: 1.6, inner: .5 }); });
  if (up) { pool(fx, e.x, e.z, 8, R.gold, { life: T1 + .6, light: .9 }); open(() => a.forEach((g, i) => { const dx = Math.cos(g), dz = Math.sin(g), [X, Z] = side({ x: e.x - dx * L / 2, z: e.z - dz * L / 2, dx, dz }, 4.6, 0); fx.ri.herd(i * .02, [[X, Z, L - 4.6, 1.72]], dx, dz, v, R.pale, 2, -1); })); }
};
SND.cheolgap = [['horn', 1], ['horse-neigh', .7, .08]]; SND_AT.converge.cheolgap = [['cav-rush', 1.1], ['cav-impact', 1, .40], ['cav-rush', .7, .5]];

// ═════════ 제갈량: 동남풍. 바람이 먼저 앞을 쓸고, 갈수록 넓어지는 불의 벽이 뒤를 따른다
CAST.dongnam = (fx, c) => { const T = paint('spirit'), y = fx.h(c.x, c.z); fx.stamp('kaGua', c.x, c.z, 1, 0, { box: [0, 0, 6, 6], P: [5.4, 0, R.fire, 1], Q: [.8, 1, .3], life: 1.1, hold: .5 }); fx.glow.put(T.star, 0, c.x, y + 6, c.z, 0, 0, 0, 1.6); ringDust(fx, c.x, c.z, 1.2, 12, 11); fling(fx, G.leaf, c.x, y + 2.4, c.z, c.dx, c.dz, 24, 34, -1, 5, .5, 1.1, 'soft'); fling(fx, T.dash, c.x, y + 2.4, c.z, c.dx, c.dz, 18, 50, -1, 5, .42, 1.4); };
ON.gust.dongnam = (fx, e) => {
  const { L, v } = e, H = e.a * RAD / 2, T1 = L / v, B = Math.atan2(e.dz, e.dx), up = e.stage > 1, burn = kit(e.skill, e.stage, e.size).burn || 1.1, p = fx.piece('f-wall').at(e.x, e.z, e.dx, e.dz), q = up ? fx.piece('f-wall').at(e.x, e.z, e.dx, e.dz) : null, HH = 6.2; let d0 = .6, n = 0, m = 0, b = 1; swath(fx, pen.now, R.fire, { v, cool: 1.1, life: T1 + burn + .8, run: T1 + burn * .6, soil: 1, lines: .5, light: .9 });
  const at = (d, u) => { const a = B + u * H; return [e.x + Math.cos(a) * d, e.z + Math.sin(a) * d, Math.cos(a), Math.sin(a)]; };
  fx.run(q ? [q, p] : [p], T1 + burn + .5, (t, dt) => {
    const D = Math.min(L, v * t + 1), k = clamp01((t - T1 + .04) / .50); p.t(t, k).P(D, H, HH * (1 - .3 * k), smooth(0, .20, t)).Q(1.0, 1.5, R.fire); p.mesh.visible = k < 1; if (q) { q.t(t + 3, k).P(Math.max(.4, D - 7), H * .96, HH * .8, smooth(.1, .3, t)).Q(.8, 1.3, R.fire); q.mesh.visible = k < 1 && D > 8; }
    if (t < T1) for (n += dt * 60; n >= 1; n--) { const [X, Z, C, S] = at(Math.min(L * .98, D + rr(1, 14)), rs(1)), Y = fx.h(X, Z); fx.soft.put(rnd() < .6 ? G.leaf : M.low, 0, X, Y + rr(.6, 4), Z, C * rr(14, 26), rr(-1, 3), S * rr(14, 26), rr(.6, 1)); fx.glow.put(paint('pale').dash, 0, X, Y + rr(.6, 4), Z, C * rr(34, 48), rs(1), S * rr(34, 48), rr(.8, 1.4)); }
    d0 = march(d0, D, .7, d => { for (let i = 0, N = 2 + d * H * .28; i < N; i++) { const [X, Z, C, S] = at(d - rnd() * .8, rs(1)), Y = fx.h(X, Z); if (rnd() < .55) fx.fire.put(M.bigFlame, rnd() * .05, X, Y - .15, Z, C * 4, 0, S * 4, rr(.55, .9)); fx.fire.put(G.ember, 0, X, Y + rr(1, 5), Z, C * rr(10, 22) + rs(3), rr(1, 7), S * rr(10, 22) + rs(3), rr(.7, 1.3)); if (rnd() < .12) fx.soft.put(G.smoke, .25, X, Y + 4, Z, C * 6, rr(1.5, 3), S * 6, rr(.6, .95)); } });
    if (D > b * 9 && D < L - 2) { b++; const [X, Z] = at(D - 1, rs(.7)); blast(fx, X, Z, 2.6, 0, false); }
    // 지나간 땅은 잠시, 강화하면 한참 낮게 타오른다
    const left = T1 + burn - t; if (left > 0) for (m += dt * D * D * H * (up ? .085 : .05) * Math.min(1, left / .8); m >= 1; m--) { const [X, Z] = at(D * Math.sqrt(rnd()), rs(1)), Y = fx.h(X, Z); fx.fire.put(M.tongue, 0, X, Y - .15, Z, 0, 0, 0, rr(.6, 1.2)); if (rnd() < .2) fx.fire.put(G.ember, 0, X, Y + .6, Z, rs(1.5) + e.dx * 3, rr(2, 6), rs(1.5), rr(.6, 1.1)); }
  });
  fx.later(T1, () => { for (let i = 0; i < 5; i++) { const [X, Z] = at(L - 2.2, (i + .5) / 2.5 - 1); blast(fx, X, Z, 2.8, i * .02, false); } }); if (!up) return; 
  for (const s of [-1, 0, 1]) twist(fx, t => at(Math.min(L - 1.6, v * t * (s ? 1 : 1.04) + 1.5), s * .62 + .10 * Math.sin(t * 5 + s)), { r: s ? 2.3 : 2.8, h: s ? 10.5 : 13, spin: 12, row: R.fire, T: T1 + burn * .45, out: .6, wait: .06 + (s ? .05 : 0), white: .75 });
};
SND.dongnam = [['skill-wind', 1.1], ['banner', .6, .04]]; SND_AT.gust.dongnam = [['fire-wave', 1.1], ['wind-slash', .5, .04], ['fire-burst', .7, .7]];

// ═════════ 장료: 요래요래. 적이 몰린 곳마다 번쩍 나타나 베고 사라진다. 사이를 푸른 번개가 잇는다
CAST.yorae = (fx, c) => { const T = paint('bolt'), y = fx.h(c.x, c.z); fx.glow.put(T.star, 0, c.x, y + 2.4, c.z, 0, 0, 0, 2.4); fx.glow.put(T.burst, 0, c.x, y + 2, c.z, 0, 0, 0, 1.1); for (let i = 0; i < 9; i++) fx.soft.put(M.night, rnd() * .04, c.x + rs(.8), y + rr(.4, 3), c.z + rs(.6), rs(5), rr(.4, 2), rs(4), rr(.8, 1.2)); if (c.stage > 1)  mem(fx).trail = []; };
ON.flit.yorae = (fx, e) => {
  const { x, z, r, i } = e, last = i >= e.n - 1, up = e.stage > 1, T = paint('bolt'), y = fx.h(x, z), y0 = fx.h(e.x0, e.z0), dx = x - e.x0, dz = z - e.z0, l = Math.hypot(dx, dz) || 1, a = lean(fx, dx / l, dz / l), W = open(() => fx.piece('wake')), me = mem(fx); (me.trail ||= []).push([x, z]); W.u.uBox.value.set(.9, 1, 0, 0);
  // 지나온 길: 짙은 푸른 잔상 한 줄과 가는 번개
  open(() => { W.u.uPlace.value.set(e.x0, e.z0, x, z); fx.run([W], .30, t => { const k = clamp01(t / .30); W.t(t, k).P(1, Math.max(2, l * (1 - k * .8)), .95 * (1 - k * .5), R.bolt).Q(y0 + 2.1, y + 2.1, 0, .05); }); fx.bolts.strike(e.x0, y0 + rr(1.4, 2.6), e.z0, x, y + rr(1.4, 2.6), z, { w: .12, life: .26, jag: .13, row: 8, branch: 2 }); if (up) fx.bolts.strike(e.x0, y0 + rr(1, 3), e.z0, x, y + rr(1, 3), z, { w: .08, life: .36, jag: .2, row: 1, branch: 1, wait: .03 }); });
  swath(fx, pen.now, R.bolt, { v: 0, cool: .22, life: 1.2, soil: .9, lines: .9, light: .9 }); const g = i % 2 ? 1 : -1, len = r * 2.3 + 1.6; cut(fx, x, 2.0, z, len, .8 + r * .10, a + g * .62, R.bolt, { bend: .28, life: .30, draw: .035, core: .75, flip: g }); cut(fx, x, 2.0, z, len * .92, .6 + r * .08, a - g * .78, R.steel, { bend: .2, life: .26, draw: .035, core: .8, wait: .035, flip: -g });
  fx.stamp('ring', x, z, 1, 0, { box: [0, 0, r * 1.15, r * 1.15], P: [r * .97, .7, R.bolt, 0], Q: [.3, 2.4, 1], life: .30 }); fx.glow.put(T.star, .01, x, y + 2.2, z, 0, 0, 0, last ? 2.4 : 1.3); sparks(fx, T.spark, x, y + 1.6, z, last ? 20 : 9, 11 + r, 2, 11, 1.2); ringDust(fx, x, z, .8, last ? 14 : 8, 6 + r, G.puff, .85); for (let j = 0; j < 3; j++) fx.soft.put(M.night, 0, x + rs(.8), y + rr(.4, 2.6), z + rs(.6), -dx / l * 5 + rs(2), rr(.3, 1.4), -dz / l * 5 + rs(2), rr(.5, .8)); fx.debris(x, y + 1.6, z, dx / l, dz / l, .8);
  if (up && i % 2 === 0) open(() => { fx.bolts.strike(x + rs(4), y + 26, z - 7, x, y + .2, z, { w: .20, life: .30, jag: .10, row: 8, branch: 3 }); fx.glow.put(T.burst, 0, x, y + 1, z, 0, 0, 0, 1); });
  // 강화: 마지막에 지나온 자리들이 한꺼번에 번개 그물로 다시 번쩍인다
  if (up && last) { const Q = me.trail.slice(-e.n); me.trail = []; fx.later(.16, () => open(() => { for (let j = 1; j < Q.length; j++) { const [X0, Z0] = Q[j - 1], [X, Z] = Q[j]; fx.bolts.strike(X0, fx.h(X0, Z0) + 1.6, Z0, X, fx.h(X, Z) + 1.6, Z, { w: .15, life: .34, jag: .12, row: 8, branch: 1, wait: j * .006 }); fx.glow.put(T.star, j * .006, X, fx.h(X, Z) + 2, Z, 0, 0, 0, 1.2); } }));  }
};
SND.yorae = [['wind-slash', .9]]; SND_AT.flit.yorae = [['blade-sweep', .75], ['lightning', .42, .02]];

// ═════════ 손권: 장강의 물결. 전장을 가로로 가득 채운 물마루가 일어서서 앞으로 넘어진다
READY.jangang = (fx, c) => { const { w } = c.k; for (let i = 0, N = Math.round(w / 2.2); i < N; i++) { const [X, Z] = side(c, rr(-1.5, .5), ((i + rnd()) / N - .5) * w), Y = fx.h(X, Z); fx.glow.put(G.spray, rnd() * .2, X, Y + .3, Z, rs(2), rr(4, 10), rs(2), rr(.8, 1.3)); if (i % 2) fx.soft.put(G.foam, rnd() * .2, X, Y + .3, Z, 0, rr(1, 3), 0, rr(.5, .8)); } };
CAST.jangang = (fx, c) => {
  const { L, w, v } = c.k, T1 = L / v, H = w / 2, e = c.echo || 0, up = c.stage > 1, HH = (up && e ? 8.2 : 6.8), p = fx.piece('kbTide').at(c.x, c.z, c.dx, c.dz), g = fx.piece('flood').at(c.x, c.z, c.dx, c.dz, L / 2, 0, L / 2 + 1, H * 1.02); let d0 = 0, n = 0; for (let i = 0; i < 12; i++) { const [X, Z] = side(c, .6, ((i + .5) / 12 - .5) * w * .96); geyser(fx, X, Z, rr(1.2, 1.8), rnd() * .04); }
  fx.run([g, p], T1 + 2.8, (t, dt) => {
    // 물마루는 길 끝에서 무너지며 앞으로 거품을 쏟는다. 앞줄은 쓸려 나가는 줄과 같다
    const D = Math.min(L, v * t), k = clamp01((t - T1 + .02) / .55); p.t(t, k * k).P(D - .4 + k * .8, H * .99, HH, Math.min(1, .50 + D / L * .7)).Q(3.0, up ? 4 : 3); p.mesh.visible = k < 1; g.t(t, clamp01((t - T1) / 2.8)).P(D + .4, H * .99, 26);
    d0 = march(d0, D, .55, d => { for (let i = 0, N = w * .24; i < N; i++) { const u = rs(1), [X, Z] = side(c, d + rr(-1.6, .4), u * H * .97), Y = fx.h(X, Z), q = rnd(); if (q < .16) fx.soft.put(M.crown, 0, X, Y - .15, Z, c.dx * 8, 0, c.dz * 8, rr(.5, .9)); else if (q < .6) fx.soft.put(rnd() < .5 ? M.foam : G.foam, 0, X, Y + rr(.4, 5), Z, c.dx * rr(8, 18), rr(1, 6), c.dz * rr(8, 18), rr(.6, 1)); fx.glow.put(G.spray, 0, X, Y + rr(2, 6.4), Z, c.dx * rr(10, 22) + rs(3), rr(2, 9), c.dz * rr(10, 22) + rs(3), rr(.8, 1.5)); } });
    if (t > T1 && t < T1 + .4) for (n += dt * w * 2.2; n >= 1; n--) { const [X, Z] = side(c, L - rr(.2, 2.6), rs(H * .97)), Y = fx.h(X, Z); fx.soft.put(M.foam, 0, X, Y + rr(.3, 2), Z, c.dx * rr(1, 6), rr(2, 8), c.dz * rr(1, 6), rr(.6, 1.1)); }
  });
  fx.later(T1, () => { for (let i = 0, N = Math.round(w / 2.6); i < N; i++) { const [X, Z] = side(c, L - rr(.4, 1.6), ((i + rnd()) / N - .5) * w * .97); geyser(fx, X, Z, rr(1, 1.8), rnd() * .12); } });
  if (!up) return;if (e) fx.later(T1 * .25, () => { for (let i = 0; i < 9; i++) { const [X, Z] = side(c, L * rr(.35, .8), ((i + .5) / 9 - .5) * w * .94), Y = fx.h(X, Z); fx.soft.put(M.crown, i * .02, X, Y - .1, Z, c.dx * 6, 0, c.dz * 6, rr(1.2, 1.7)); geyser(fx, X, Z, rr(1.8, 2.5), i * .02); } });
};
SND.jangang = [['water-wave', 1.2], ['splash', .9, .10], ['roar-wave', .6, .05]];
