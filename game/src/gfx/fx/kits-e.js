// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 무장기의 그림 마: 재주와 술법. 책사(봉인 부적, 낙뢰) 모사(약점 간파) 미인(매혹) 도사(분신술, 축지법, 둔갑천서) 남만(도끼 던지기, 독 안개), 그리고 매복, 인의의 깃발, 제갈노, 호표기, 백기 야습, 꽃비 화살.
//   쓰는 법은 kits-d.js와 같다: CAST[id](fx, c), HUNT STRIKE[id](fx, e), ON[사건][id](fx, e), HITS[id](fx, E), SND SND_AT define
import { F, R, TAU, rnd, rr, rs, easeOut, clamp01, smooth, pen } from './core.js';
import { CELL, like, ORBIT } from './bits.js';
import { G } from './matter.js';
import { TIMBER } from './solids.js';
import { RAD, CHEST, paint, side, ringDust, clods, sparks, blast, fling, span, push, lean, cut, slam, strike } from './moves.js';
import { fly, streak, head, wane } from './flight.js';
import { EVENT, ringAt, meAt, foeAt, flash, sign, glyph, smokePop, papers, PAPERF } from './states.js';
import { MC, petals, flower, inkCut, bloom, loose, aimTo, step, away, pinkHit } from './kits-c.js';
import { swath } from './kits-f.js';

const tone = (g, row, o) => like(g, { row, lit: 0, ...o }), back = t => { const e = clamp01(t) - 1; return 1 + 2.4 * e * e * e + 1.4 * e * e; }, isLast = e => (e.i || 0) >= (e.n || 1) - 1, few = n => Math.min(6, n || 0);
const M = {
  fog: tone(G.puff, R.venom, { v0: .80, v1: .42, alpha: .56, life: 1.6 }), fogOrbit: tone(G.orbitDust, R.venom, { v0: .74, v1: .36, alpha: .50, s0: 3, s1: 7.4, life: 2.6, spin: .4, grav: -.5 }), bubble: tone(G.mote, R.venom, { cell: CELL.hoop, v0: 1, v1: .86, add: .12, s0: .7, s1: 1.9, life: 1.2, out: .08 }), drop: tone(G.mote, R.venom, { v0: .9, v1: .6, add: .15, s0: .8, s1: .3, life: .9 }),
  jade: tone(G.puff, R.jade, { v0: .66, v1: .34, alpha: .62, s0: 1.8, s1: 5, life: .95 }), grass: like(G.leaf, { cell: CELL.grass, v0: .86, s0: 1.5, s1: 1.3, life: 1.1, grav: 9, drag: .6, turb: .3 }), leafOrbit: like(G.leaf, { mode: ORBIT, grav: 0, life: 1.0, spin: 5, s0: 1.2 }),
  night: tone(G.puff, R.night, { v0: .34, v1: .16, alpha: .78, s0: 1.9, s1: 5.6, life: 1.05 }), nightDash: tone(G.dash, R.blue, { v0: .95, v1: .6, life: .34 }), scrap: like(G.rag, { row: R.sun, v0: .92, s0: 1.0, s1: .85, life: 1.3 }), debris: tone(G.orbitDust, R.earth, { v0: .62, v1: .5, alpha: .60, s0: 1.6, s1: 3.0, life: .9 }), leafUp: like(G.leaf, { mode: ORBIT, grav: -2, life: 1.2, spin: 7 }),
  soulPetal: like(G.petal, { mode: ORBIT, row: R.pink, v0: .97, v1: .84, spin: 2.4, life: 1.5, grav: 0, turb: 0, wind: 0, s0: 1.3, s1: 1.1 }), windOrbit: tone(G.orbitDash, R.spirit, { v0: .95, v1: .7, life: .55 }), beastDust: like(G.puff, { s0: 2.4, s1: 7.2, life: 1.25 }), shard: like(G.chunk, { cell: CELL.shard, vary: 2, row: R.blue, lit: 0, v0: .82, v1: .7, s0: 1.0, s1: .8, stretch: 0 }), claw: like(G.pit, { cell: CELL.claw, row: R.smoke, v0: .12, alpha: .8, s0: 4.2, s1: 4.6, life: 3 }),
};

export function define(P) {
  // 날아가는 부적: 여러 장이 꼬리를 물고 서로 감기며 간다. uPlace=(x0, z0, x1, z1) uP=(나아간 정도, 장 수, 종이 크기, 장 사이의 늦음) uQ=(처음 높이, 끝 높이(세계), 솟음, 몇째 글자(음수면 저마다)) uBox.x 곧게 나는 정도(1이면 길에서 벗어나지 않는다)
  P.surf('e-paper', /* glsl */`vec3 surf(vec2 uv,float i){ float q=uP.x-i*uP.w; K=step(i,uP.y-.5)*step(.001,q)*step(q,1.06); q=sat(q); vec2 g0=uPlace.xy,g1=uPlace.zw; float l=max(length(g1-g0),.1); vec2 d=(g1-g0)/l,s=vec2(-d.y,d.x); float ph=i*2.4+uAge*8.+uSeed*6.,am=mix(.30+1.5*sin(PI*q),.55*smoothstep(0.,.12,q),uBox.x)*(.5+.5*h11(i*3.3+uSeed)); vec2 g=mix(g0,g1,q)+s*cos(ph)*am;
      vec3 c=vec3(g.x,mix(uQ.x,uQ.y,q)+uQ.z*4.*q*(1.-q)+sin(ph)*am*.6,g.y),t=normalize(vec3(d.x,(uQ.y-uQ.x+uQ.z*4.*(1.-2.*q))/l,d.y)),v=normalize(cameraPosition-c),r=normalize(cross(t,v)); r=normalize(r+v*sin(ph*.7)*.5); vec2 p=(uv*2.-1.)*vec2(.27,.52)*uP.z; UV=uv; return c+r*p.x-t*p.y+v*sin(uAge*26.+uv.y*5.+i)*.10*uP.z; }`, PAPERF, { order: 43, seg: [2, 6], inst: 8, n: 4, pull: 1, uniforms: () => ({ uMap: { value: null } }) });
  // 접히는 땅: 병풍처럼 주름져 가운데로 바짝 모이는 길. uP=(길이, 절반 폭, 나아간 정도 0~1, 주름의 높이) uQ=(뜻 없음, 색띠)
  P.surf('e-fold', /* glsl */`vec3 surf(vec2 uv,float i){ float s=uv.x,k=uP.z,e=smoothstep(.16,1.,k),f=abs(fract(s*10.)-.5)*2.,d=uP.x*(.5+(s-.5)*(1.-.95*e)),h=uP.w*f*smoothstep(0.,.22,k)*(1.-.3*e); UV=uv; return W(d,h+.08,(uv.y*2.-1.)*uP.y*(1.-.22*f*smoothstep(0.,.3,k))); }`,
  /* glsl */`void main(){ float s=vUv.x*10.,f=fract(s),v=abs(vUv.y*2.-1.),g=texture(uNoise,vW.xz*.11).a,n=texture(uNoise,vW.xz*.33).r,cr=min(f,1.-f),md=abs(f-.5); vec3 c=soil(steps(.44+.36*step(.5,f)+(g-.5)*.4,5.,.4)); c=mix(c,INK,smoothstep(.10,.03,md)*.8); c=mix(c,ramp(uQ.y,.92),smoothstep(.12,.05,cr)*.9); c=mix(c,INK,smoothstep(.90,.97,v)*.85); put(c*mix(vec3(1.),day(),.45),smoothstep(1.,.985,v)*uAlpha*fray(n,uOut)*.94,.0,vFog); }`, { order: 17, seg: [20, 2], n: 2, pull: .5 });
  // 회오리: 밑동은 좁고 위는 넓은 깔때기. 비쳐 보이는 먼지 기둥(0번)을, 앞이 굵고 뒤가 가는 붓 획들이 비스듬히 휘돌며 감아 오른다. uP=(위의 반지름, 키, 색띠, 도는 빠르기) uQ=(솟은 정도 0~1, 밑동의 비율, 먼지의 색띠)
  P.surf('e-twist', /* glsl */`vec3 surf(vec2 uv,float i){ float g=uQ.x,sg=uP.w<0.?-1.:1.,ring=step(.5,i),ph=fract(i*.1+uAge*.40),v=mix(uv.y,.03+.95*ph,ring),R=uP.x*(uQ.y*(1.+1.2*exp(-v*9.))+(1.-uQ.y)*pow(v,1.45)),hw=uP.x*(.20+.25*v),b=(uv.y*2.-1.)*ring,a=mix(uv.x*TAU+uAge*uP.w*.5,sg*uv.x*TAU*.90+uAge*uP.w*(1.35-.55*v)+i*2.4,ring);
      R=(R*mix(.80,1.,ring)+b*hw*.55)*(.4+.6*g); vec2 ax=vec2(sin(v*3.-uAge*2.6+uSeed*6.),cos(v*2.4-uAge*2.1))*pow(v,1.5)*uP.x*.30; UV=uv; K=ring*(1.+ph*.999); return W(ax.x+cos(a)*R,(v*uP.y+b*hw+ring*sin(a+i*1.7)*R*.14)*(.2+.8*g)+.1,ax.y+sin(a)*R); }`,
  /* glsl */`void main(){ float s=vUv.x,q=vUv.y,fr=dot(normalize(vW.xz-uPlace.xy+.001),normalize(cameraPosition.xz-vW.xz)),front=smoothstep(-.35,.35,fr); vec3 c; float a;
      if(vK<.5){ float n=texture(uNoise,vec2(s*2.+q*1.3,q*.6-uAge*.35)).r,m=texture(uNoise,vec2(s*4.+q*2.1+uSeed,q*1.3-uAge*.7)).g; c=mix(ramp(uQ.z,steps(.34+.34*n+.16*m,5.,.5)),ramp(uP.z,steps(.22+.40*n,5.,.5)),smoothstep(.12,.62,q+(n-.5)*.3)); a=smoothstep(.30,.62,n*.65+m*.35+.22*(1.-q))*mix(.86,.62,q)*smoothstep(0.,.05,q)*smoothstep(1.,.70,q); }
      else { float ph=sat((vK-1.)/.999),k=mod(vI,3.),b=brush(k<.5?1.:k<1.5?0.:4.,s*1.7+vI*.31,q),g=texture(uNoise,vec2(s*3.+vI*.37,q*.30+uSeed)).a,row=k<.5?uQ.z:uP.z,w=smoothstep(0.,.55,s),e=abs(q*2.-1.)/max(w,.03),body=smoothstep(1.02,.84,e+(g-.5)*.35),lf=smoothstep(0.,.10,ph)*smoothstep(1.,.74,ph)*smoothstep(1.,.965,s);
        c=ramp(row,steps((k<.5?.30:.40)+.40*b+.16*(g-.5)+.18*q,6.,.45)); c=mix(c,ramp(row,.08),smoothstep(.62,.90,e)*.75); c=mix(c,vec3(1.,1.,.97),smoothstep(.55,.95,s)*smoothstep(.60,.78,q)*smoothstep(.98,.86,q)*(k<.5?.35:.85)); a=body*lf*smoothstep(.05,.35,b+.28+.4*s)*smoothstep(.02,.30,s); }
      c*=mix(.58,1.,front); put(c,a*mix(.70,1.,front)*fray(texture(uNoise,vec2(s*2.,q*.4+vI*.2)).r,uOut)*uAlpha,.04,vFog); }`, { order: 42, seg: [48, 8], inst: 11, n: 4, pull: 1.2 });
  // 머리 위에 떠서 뜨는 눈. 먹 붓으로 그은 눈매다. uP=(반폭, 높이, 뜬 정도 0~1, 눈동자의 색띠) uQ=(눈동자가 쏠린 쪽 -1~1, 기울기, 눈두덩의 색띠, 0 고운 눈 1 매의 눈)
  P.surf('e-eye', /* glsl */`vec3 surf(vec2 uv,float i){ UV=uv; vec2 q=rot((uv*2.-1.)*vec2(1.45,1.1)*uP.x,uQ.y); return W(0.,uP.y,0.)+uCamR*q.x+uCamU*q.y; }`,
  /* glsl */`void main(){ vec2 p=(vUv*2.-1.)*vec2(1.45,1.1); float hk=uQ.w,o=uP.z,sd=uQ.x<0.?-1.:1.; p.y+=hk*.13*p.x*sd; float x=abs(p.x),b=max(1.-p.x*p.x,0.),yu=o*mix(.54,.40,hk)*pow(b,mix(.70,.95,hk)),yl=-o*mix(.28,.25,hk)*pow(b,mix(.85,1.05,hk)),n=texture(uNoise,p*.3+uSeed).r,g=texture(uNoise,p*vec2(.5,1.6)+uSeed).a,h=texture(uNoise,p*vec2(1.5,.6)+uSeed*2.).a; if(x>1.) yu=(x-1.)*mix(.46,.10,hk);
    float in_=step(x,1.)*smoothstep(yl-.02,yl+.03,p.y)*smoothstep(yu+.02,yu-.03,p.y),sw=mix(.46,.20,hk),st=smoothstep(.25,.60,brush(1.,p.x*.55+uSeed,sat((p.y-yu)/sw))),sh=st*smoothstep(sw,.0,p.y-yu)*step(yu-.05,p.y)*smoothstep(1.24,.55,x); vec3 c=ramp(uQ.z,.40+.42*g); float a=sh*.85;
    vec3 sc=mix(mix(vec3(1.,.965,.91),vec3(1.,.90,.66),hk),ramp(uQ.z,.58),sat(.40*x*x+.85*smoothstep(.24,.0,yu-p.y)+(h-.5)*.5)); c=mix(c,sc,in_); a=max(a,in_); vec2 ic=p-vec2(uQ.x*.30,.06); float rr=mix(.34,.37,hk),r=length(ic)/rr,an=atan(ic.y,ic.x); vec3 ir=ramp(uP.w,steps(.40+.50*smoothstep(1.,.25,r)-.34*smoothstep(-.05,.30,ic.y)+(texture(uNoise,vec2(an*1.3,r*.18)).a-.5)*.75,5.,.45)); float pu=mix(r/.46,length(ic*vec2(3.4,1.05))/rr/.92,hk);
    ir=mix(ir,INK,smoothstep(1.06,.94,pu)); ir=mix(ir,INK,smoothstep(.80,.96,r+(g-.5)*.10)); ir=mix(ir,vec3(1.),smoothstep(.095,.055,length(ic-vec2(-.11,.13)))+.8*smoothstep(.05,.02,length(ic-vec2(.09,-.11)))); c=mix(c,ir,in_*smoothstep(1.03,.96,r));
    float lw=(.085+.055*smoothstep(-.4,1.,p.x*sd))*(1.-smoothstep(1.,1.40,x)),bv=(p.y-yu)/lw*.5+.5,ln=smoothstep(.20,.46,brush(1.,p.x*.42+uSeed*3.,bv))*step(0.,bv)*step(bv,1.); ln=max(ln,smoothstep(.55,.35,abs(p.y-yu+.01)/lw)); float lo=smoothstep(.034,.012,abs(p.y-yl-(g-.5)*.02))*step(x,1.)*.85*smoothstep(-.9,.2,p.x*sd);
    float la=(1.-hk)*smoothstep(.34,.12,abs(fract(p.x*4.6)-.5)+max(p.y-yu,0.)*1.5)*step(yu,p.y)*smoothstep(yu+.24,yu+.16,p.y)*smoothstep(.12,.55,x)*step(x,1.08); float by=yu*.55+.40+.16*p.x*sd-.10*x*x,bw=.115*smoothstep(1.25,.35,abs(p.x*sd-.12)),br=hk*smoothstep(.18,.44,brush(2.,p.x*.5+uSeed,(p.y-by)/bw*.5+.5))*step(abs(p.y-by),bw);
    ln=max(max(ln,br),max(la,lo)); c=mix(c,INK*1.15,ln); a=max(a,ln); put(c,a*fray(n,uOut)*uAlpha,.04*hk,vFog*.4); }`, { order: 47, seg: [1, 1], n: 3, pull: 2.6 });
  // 달: 가는 빛 테와 한쪽의 초승달만 또렷하고 속은 비친다(뒤의 싸움을 가리지 않는다). uP=(반지름, 가운데 높이, 옆, 색띠) uQ.x 속의 짙기
  P.surf('e-moon', /* glsl */`vec3 surf(vec2 uv,float i){ UV=uv; vec2 q=(uv*2.-1.)*uP.x*1.4; return W(0.,uP.y,0.)+uCamR*(q.x+uP.z)+uCamU*q.y; }`,
  /* glsl */`void main(){ vec2 q=(vUv*2.-1.)*1.4; float an=atan(q.y,q.x),d=length(q),n=fbm(q*.17+.31),st=texture(uNoise,vec2(an*.42+uSeed,d*.5)).a,g=texture(uNoise,q*.42+.3).a,d2=length(q-vec2(-.13,.075)),in_=smoothstep(.985,.955,d+(st-.5)*.02),rim=smoothstep(.046,.014,abs(d-.955+(st-.5)*.022)),cres=in_*smoothstep(.835,.925,d2+(st-.5)*.10),face=in_*uQ.x*(.42+.58*smoothstep(.62,.44,n)),halo=smoothstep(1.4,.96,d)*(1.-in_)*.20+in_*smoothstep(.55,1.,d)*.10; vec3 c=ramp(uP.w,.80); float a=face; c=mix(c,ramp(uP.w,steps(.78+.22*g,5.,.5)),cres); a=max(a,cres*.72); c=mix(c,ramp(uP.w,.97),rim); a=max(a,rim*.92); c=mix(ramp(uP.w,.66),c,sat(a*4.)); put(c,max(a,halo)*fray(n*.6+g*.4,uOut)*uAlpha,mix(.75,.35,max(rim,cres)),vFog*.4); }`, { order: 34, seg: [2, 2], n: 2, pull: -2.4 });
  // 땅에 고인 달빛이나 등불빛. uP=(반지름, 세기, 색띠)
  P.decal('e-light', /* glsl */`void main(){ float r=length(vP)/uP.x,n=fbm(vXZ*.05+uAge*.02); if(r>1.) discard; float k=uP.y*(1.-uOut),d=(1.-r)*uP.x; lay(ramp(uP.z,.55),smoothstep(1.,.55,r+(n-.5)*.3)*.10*k); L+=ramp(uP.z,.72)*smoothstep(1.,.15,r+(n-.5)*.25)*.20*k; L+=ramp(uP.z,.82)*(smoothstep(.40,.12,abs(d-.42))*(.30+.14*sin(atan(vP.y,vP.x)*24.+uAge*1.6))+smoothstep(3.4,0.,d)*.06)*k; show(uAlpha,vFog); }`, { order: 11, seg: [18, 18], n: 3 });
  // 땅에 둘러 놓인 쇠사슬 고리. uP=(반지름, 고리의 반폭, 색띠, 그려진 정도 0~1) uQ=(도는 빠르기, 달아오른 불빛)
  P.decal('e-links', /* glsl */`void main(){ float D=uP.x,w=uP.y,r=length(vP); if(abs(r-D)>w*2.4) discard; float a=atan(vP.y,vP.x)/TAU+.5,U=a*floor(D*TAU/(w*2.6))+uAge*uQ.x,v=(r-D)/w,n=texture(uNoise,vXZ*.23).a,k=(1.-uOut)*step(a,uP.w); vec2 p=vec2((fract(U)-.5)*2.6,v),b=vec2((fract(U+.5)-.5)*2.6,v); float da=abs(length(vec2(max(abs(p.x)-.45,0.),p.y))-.60)-.21,db=length(vec2(max(abs(b.x)-.55,0.),b.y))-.25,d=min(da,db);
      lay(INK,smoothstep(.75,.0,d)*.50*k); vec3 c=ramp(uP.z,steps(.48+.36*v+(n-.5)*.4+(db<da?.10:0.),5.,.4)); c=mix(c,ramp(0.,.45+.4*n),uQ.y*smoothstep(.35,.65,n)); lay(c,smoothstep(.04,-.02,d)*k); lay(INK,smoothstep(-.11,-.03,d)*smoothstep(.06,.0,d)*.9*k); L+=ramp(0.,.55)*smoothstep(2.2,.1,abs(v))*uQ.y*.30*k; show(fray(n,uOut)*uAlpha,vFog); }`, { order: 13, seg: [30, 30], n: 2 });
}

// ───────── 함께 쓰는 손놀림
// 두 자리를 잇는 휘는 띠(꽃 리본, 눈길). life초 동안 뻗었다가 꼬리부터 사라진다
function ribbon(fx, x0, y0, z0, x1, y1, z1, row, { life = .55, fly = .26, w = .55, far = 30, arch = 2, wave = .3, core = .5, wait = 0, to } = {}) { fx.later(wait, () => { const p = fx.piece('dart'); p.u.uBox.value.set(core, 1, 0, 0); let X = x1, Z = z1, Y = y1; fx.run([p], life, t => { const q = to?.(); if (q) { X = q.x; Z = q.z; Y = q.y; } p.u.uPlace.value.set(x0, z0, X, Z); p.t(t, smooth(fly, life, t)).P(clamp01(t / fly), far, w, row).Q(y0, Y, arch, wave); }); }); }
// 여러 사람 자리에서 한 번씩
const each = (e, f) => (e.at_ || []).forEach(([x, z], i) => f(x, z, i));

export const CAST = {}, HUNT = {}, STRIKE = {}, HITS = {}, ON = { bolt: {}, decoy: {}, blink: {}, storm: {}, back: {}, call: {}, gone: {}, zone: {}, device: {}, shoot: {}, barrage: {}, wave: {}, charm: {}, seal: {}, vuln: {} };

// ═════════ 책사와 모사
// 봉인 부적: 커다란 부적 다섯 장이 꼬리를 물고 곧게 날아가 달라붙는다. 비키면 끝에서 낱장으로 흩어져 떨어진다. 붙은 뒤의 부적은 states.js가 돌린다
HUNT.bongin = (fx, e) => {
  const T = paint('spirit'), q = fx.piece('dart'), p = fx.piece('e-paper'), b = fx.piece('orb'), [dx, dz] = aimTo(fx, e), y0 = fx.h(e.x, e.z) + 3.2; let n = 0; p.u.uMap.value = papers(); q.u.uAlpha.value = .6;
  fx.glow.put(T.star, 0, e.x + dx * 1.4, y0, e.z + dz * 1.4, 0, 0, 0, 1.4); ringAt(fx, e.x, e.z, 5.4, .7, R.spirit, { life: .5 }); fling(fx, T.dash, e.x + dx, y0, e.z + dz, dx, dz, 8, 26, -2, 4, .6, 1);
  fly(fx, e, [q, p, b], { row: R.spirit, from: 3.2, wide: 1.2, end: .28, miss: .45, lost(w) { wane(fx, w, R.spirit, 14, 1.1); for (let i = 0; i < 9; i++) fx.soft.put(M.scrap, rnd() * .1, w.x + rs(1.6) - dx * rr(0, 5), w.y + rs(1), w.z + rs(1.6) - dz * rr(0, 5), dx * rr(0, 5) + rs(3), rr(1, 4), dz * rr(0, 5) + rs(3), rr(1.1, 1.7)); } }, (w, t, dt) => {
    const o = Math.max(0, w.over), k = clamp01(o / .3), l = Math.max(1, w.d + (w.over < 0 ? 0 : o * (e.v || 40))), gap = 2.5; streak(q, w, 15, 1.35, R.spirit, t, k, .10, .3); head(b, w, .62, R.spirit, t, { star: .7, ahead: 1.1 });
    const A = w.at(0); p.u.uPlace.value.set(A[0], A[2], w.x, w.z); p.u.uBox.value.set(1, 0, 0, 0); p.t(t, w.hit ? smooth(.18, .28, o) : k).P(l / Math.max(1, w.d), 5, 3.3, gap / Math.max(1, w.d)).Q(A[1], w.y, 0, -1); p.mesh.visible = w.d > 1;
    if (w.over < 0) for (n += dt * 70; n >= 1; n--) { const [X, Y, Z] = w.tail(rnd() * 9); fx.glow.put(T.dash, 0, X + rs(1), Y + rs(1), Z + rs(1), dx * rr(8, 24), rs(1), dz * rr(8, 24), rr(.6, 1)); fx.fire.put(T.mote, 0, X + rs(1), Y + rs(1), Z + rs(1), rs(1), rs(1), rs(1), rr(.7, 1.1)); }
  });
};
STRIKE.bongin = (fx, e) => strike(fx, e, { shot: true, size: .8 });
ON.seal.bongin = (fx, e) => { const T = paint('spirit'), f = foeAt(fx, e); flash(fx, f, T, 1.3); ringAt(fx, f.x, f.z, 3, .8, R.sun, { from: 2.6, life: .5, pow: 1.6 }); sign(fx, '封', () => foeAt(fx, e), R.sun, { size: 1.7, life: 1.3 }); };
// 낙뢰: 벼락이 적병에서 적병으로 건너뛴다. 옮겨 갈 때마다 하늘에서도 한 줄기가 떨어진다
ON.bolt.nakroe = (fx, e) => {
  const T = paint('bolt'), y1 = fx.h(e.x, e.z), y0 = fx.h(e.x0, e.z0) + (e.i ? 1.8 : 3.2), k = 1 + .25 * isLast(e); fx.bolts.strike(e.x0, y0, e.z0, e.x, y1 + 1.5, e.z, { w: .42 * k, life: .36, jag: .16, branch: 3, row: R.bolt }); fx.bolts.strike(e.x0, y0 + .4, e.z0, e.x, y1 + 1.7, e.z, { w: .16, life: .26, jag: .24, branch: 0, row: R.bolt, wait: .04 });
  fx.stamp('emblem', e.x, e.z, 1, 0, { box: [0, 0, 3.6, 3.6], P: [3.2, 6, R.bolt, 0], Q: [.04, .95, 0], life: 1.1, hold: .3 }); ringAt(fx, e.x, e.z, 3.6 * k, .5, R.bolt, { life: .35 }); fx.glow.put(T.burst, 0, e.x, y1 + 1.6, e.z, 0, 0, 0, .8 * k); sparks(fx, T.spark, e.x, y1 + 1.4, e.z, 9, 12, 2, 10, 1.1);
};
// 약점 간파: 머리 위에 뜬 눈이 훑고, 가는 빛이 적장을 꿰뚫어 갑옷이 유리처럼 깨진다
const eyeAt = (fx, e, iris, lid, { h = 8.0, s = 2.0, life = .95, dir = 1, hawk = 0 } = {}) => { const p = fx.piece('e-eye'); fx.run([p], life, t => { const w = meAt(fx, e), o = back(t / .16) * (1 - .92 * smooth(.40, .46, t) * (1 - smooth(.46, .54, t))) * (1 - .9 * smooth(life - .16, life, t)); p.at(w.x, w.z).t(t, smooth(life - .14, life, t)).P(s, h + w.h, Math.max(.03, o), iris).Q(dir * (.02 + smooth(.08, .22, t)), hawk ? 0 : .05 * dir, lid, hawk); }); };
const sideOf = (fx, dx, dz) => (dx * F.uCamR.value.x + dz * F.uCamR.value.z >= 0 ? 1 : -1);
// 눈이 쏘아 보낸 표적: 금빛 테가 도는 푸른 빛이 가는 금을 끌며 곧게 난다. 비키면 끝에서 깜박 꺼진다
HUNT.yakjeom = (fx, e) => {
  const T = paint('blue'), S = paint('sun'), [dx, dz] = aimTo(fx, e), q = fx.piece('dart'), g = fx.piece('dart'), b = fx.piece('orb'); let d0 = 1; q.u.uAlpha.value = .8; eyeAt(fx, e, R.sun, R.blue, { dir: sideOf(fx, dx, dz), hawk: 1, s: 2.3 }); fx.later(.1, () => { const w = meAt(fx, e); fx.glow.put(S.star, 0, w.x, 8.0 + w.h, w.z, 0, 0, 0, 1.5); }); fx.glow.put(T.star, 0, e.x + dx, fx.h(e.x, e.z) + 3.4, e.z + dz, 0, 0, 0, 1.4);
  fly(fx, e, [q, g, b], { row: R.blue, from: 3.4, wide: 1.1, end: .3, miss: .4, lost(w) { wane(fx, w, R.blue, 8); for (let i = 0; i < 7; i++) fx.soft.put(M.shard, 0, w.x + rs(.6), w.y + rs(.6), w.z + rs(.6), dx * rr(1, 6) + rs(4), rr(1, 6), dz * rr(1, 6) + rs(4), rr(.5, .9)); } }, (w, t) => {
    const k = w.over < 0 ? 0 : clamp01(w.over / .3); streak(q, w, 26, .80, R.blue, t, k, 0, .4); streak(g, w, 34, .24, R.sun, t, k); head(b, w, 1.12, R.blue, t, { ring: 1, tint: R.sun, tail: .9, star: 1.1 });
    for (; d0 < w.d; d0 += 1.4) { const [X, Y, Z] = w.at(d0); fx.glow.put(T.dash, 0, X, Y + rs(.8), Z + rs(.6), dx * rr(14, 30), rs(.6), dz * rr(14, 30), rr(.6, 1)); if (rnd() < .4) fx.fire.put(S.mote, rnd() * .06, X, Y, Z, rs(1), rs(1), rs(1), rr(.6, .9)); }
  });
};
STRIKE.yakjeom = (fx, e) => {
  const T = paint('blue'), f = foeAt(fx, e), [dx, dz] = push(e), y = f.y + CHEST, a = lean(fx, dx, dz); for (let i = 0; i < 3; i++) ringAt(fx, f.x, f.z, 2.2, .55, i === 1 ? R.sun : R.blue, { from: 3.6 - i * .6, life: .42, wait: i * .08, pow: 1.5 }); fx.glow.put(paint('sun').star, 0, f.x, y, f.z, 0, 0, 0, 2.1); fx.glow.put(T.burst, 0, f.x, y, f.z, 0, 0, 0, 1.3); cut(fx, f.x, f.h + CHEST, f.z, 12, .5, a, R.sun, { bend: .02, life: .30, draw: .03, core: 1 });
  for (let i = 0; i < 16; i++) { const q = rnd() * TAU, v = rr(5, 13); fx.soft.put(M.shard, 0, f.x + rs(.8), y + rs(1), f.z + rs(.6), Math.cos(q) * v + dx * 6, rr(3, 10), Math.sin(q) * v + dz * 6, rr(.7, 1.5)); } sparks(fx, T.spark, f.x, y, f.z, 14, 14, 1, 10, 1.1);
};
ON.vuln.yakjeom = (fx, e) => sign(fx, '破', () => foeAt(fx, e), R.blue, { size: 1.6, life: 1.2 });
HITS.yeonhwan = (fx, e) => { const T = paint('steel'), n = few(e.n); fx.glow.put(T.star, 0, e.x, e.y + 2, e.z, 0, 0, 0, .5 + n * .06); sparks(fx, T.spark, e.x, e.y + 1.8, e.z, 5 + n * 2, 11, 1, 8); fx.soft.puff(2 + n, G.puff, 0, e.x, e.y + .5, e.z, e.r * .6, 6, .5, 2, .7); fx.debris(e.x, e.y + 1.5, e.z, e.ux, e.uz, .4 + n * .2); };

// ═════════ 미인
// 매혹: 땅에 큰 꽃이 피고, 분홍 띠가 적병 한 사람 한 사람에게 가서 감긴다
ON.charm.maehok = (fx, e) => {
  const w = meAt(fx, e), K = paint('pink'), y = w.y + 3.2; bloom(fx, e.x, e.z, 8.5, { flat: true, life: 1.9, open: .2, alpha: .78 }); ringAt(fx, e.x, e.z, 10, .8, R.pink, { life: .8, pow: 1.8 }); fx.glow.put(K.star, 0, w.x, y, w.z, 0, 0, 0, 1.6); petals(fx, w.x, y - .6, w.z, 14, 7);
  each(e, (x, z, i) => { const t = i * .05, Y = fx.h(x, z); ribbon(fx, w.x, y, w.z, x, Y + 1.6, z, R.pink, { wait: t, life: .75, fly: .24, w: .62, arch: 2.4, wave: .42 }); fx.later(t + .22, () => { fx.glow.put(K.star, 0, x, Y + 2.2, z, 0, 0, 0, 1.0); flower(fx, x, z, 2.2); ringAt(fx, x, z, 2.6, .45, R.pink, { life: .6 }); for (let k = 0; k < 10; k++) { fx.soft.orbit(M.soulPetal, rnd() * .25, x, Y + rr(.3, 1), z, rr(.9, 1.6), rr(.5, .9), rr(1.6, 3), rr(.7, 1), rnd() * TAU); } fx.glow.put(MC.note, .1, x, Y + 3.1, z, 0, .8, 0, 1); }); });
};
ON.charm.wolhamu = (fx, e) => { const w = meAt(fx, e), K = paint('pink'); each(e, (x, z, i) => { const Y = fx.h(x, z); ribbon(fx, w.x, w.y + 3, w.z, x, Y + 1.6, z, R.pink, { wait: i * .04, life: .8, fly: .22, w: .7, arch: 3, wave: .4 }); fx.later(i * .04 + .2, () => { fx.glow.put(K.star, 0, x, Y + 2.2, z, 0, 0, 0, 1.1); bloom(fx, x, z, 2.6, { flat: true, life: 1.6 }); for (let k = 0; k < 10; k++) fx.soft.orbit(M.soulPetal, rnd() * .2, x, Y + rr(.3, 1), z, 1.4, .7, rr(1.6, 3), rr(.7, 1), rnd() * TAU); }); }); };
HITS.wolhamu = pinkHit;

// ═════════ 도사
// 분신술: 먹 연기 속에서 갈라져 나온다
ON.decoy.bunsin = (fx, e) => { EVENT.decoy(fx, e); const w = meAt(fx, e), K = paint('spirit'); sign(fx, '分', () => meAt(fx, e), R.spirit, { size: 1.5, life: .9 }); for (const p of e.spots || []) { ribbon(fx, w.x, w.y + 2.2, w.z, p.x, fx.h(p.x, p.z) + 2.2, p.z, R.spirit, { life: .5, fly: .14, w: 1.1, arch: 0, wave: .12, far: 20 }); fx.glow.put(K.star, .1, p.x, fx.h(p.x, p.z) + 3, p.z, 0, 0, 0, 1.1); for (let i = 0; i < 5; i++) fx.fire.put(K.shine, .06 + rnd() * .15, p.x + rs(1.3), fx.h(p.x, p.z) - .1, p.z + rs(1), 0, 0, 0, rr(.8, 1.3)); } };
// 축지법: 두 자리 사이의 땅이 병풍처럼 접혀 모이고, 그 사이에 옮겨 가 있다
ON.blink.chukji = (fx, e) => {
  const K = paint('spirit'), l = Math.hypot(e.tx - e.x, e.tz - e.z) || 1, dx = (e.tx - e.x) / l, dz = (e.tz - e.z) / l, y0 = fx.h(e.x, e.z), y1 = fx.h(e.tx, e.tz), p = fx.piece('e-fold').at(e.x, e.z, dx, dz); fx.run([p], .62, t => p.t(t, smooth(.40, .62, t)).P(l, 3.4, clamp01(t / .50), 2.3).Q(0, R.spirit));
  smokePop(fx, e.x, e.z, .9, 9); ribbon(fx, e.x, y0 + CHEST, e.z, e.tx, y1 + CHEST, e.tz, R.spirit, { life: .42, fly: .08, w: 1.2, arch: 0, wave: .05, core: 1, far: 70 }); for (let i = 0; i < 12; i++) { const a = rnd() * TAU; fx.fire.put(K.shine, rnd() * .1, e.tx + Math.cos(a) * 2, y1 - .1, e.tz + Math.sin(a) * 2, 0, 0, 0, rr(.8, 1.5)); }
  const r = 9; ringAt(fx, e.tx, e.tz, r, 1, R.spirit, { life: .6 }); ringAt(fx, e.tx, e.tz, r * .6, .7, R.pale, { life: .5, wait: .06 }); fx.stamp('emblem', e.tx, e.tz, 1, 0, { box: [0, 0, 7, 7], P: [6, 5, R.spirit, .2], Q: [.2, .85, 1], life: 1.4, hold: .6 }); flash(fx, { x: e.tx, z: e.tz, y: y1 }, K, 1.4); ringDust(fx, e.tx, e.tz, 1.2, 16, 14);
};
// 둔갑천서: 하늘까지 선 회오리가 흙과 잎과 사람을 감아올리며 천천히 나아간다
ON.storm.dungap = (fx, e) => {
  const D = span(e), r = e.r, K = paint('spirit'), p = fx.piece('e-twist').at(e.x, e.z), g = fx.piece('vortex').at(e.x, e.z, 1, 0, 0, 0, r * 1.1, r * 1.1), s = (e.i || 0) % 2 ? -1 : 1; let n = 0, m = 0, k0 = 0;
  fx.run([p, g], D + .7, (t, dt) => {
    const d = Math.min(e.L, e.v * Math.min(t, D)), x = e.x + e.dx * d, z = e.z + e.dz * d, y = fx.h(x, z), o = smooth(D - .05, D + .7, t), u = back(t / .7); p.at(x, z).t(t, o).P(r * 1.05, 14, R.spirit, s * -7.4).Q(u, .30, R.earth); g.at(x, z, 1, 0, 0, 0, r * 1.1, r * 1.1).t(t, o).P(r, 3.4 * s, R.spirit, .85).Q(.3, .45); if (t > D || dt <= 0) return;
    for (n += dt * r * 5; n >= 1; n--) { const a = rnd() * TAU, q = r * rr(.25, 1); fx.soft.orbit(M.debris, 0, x + e.dx * 2, y + rr(.3, 1.4), z + e.dz * 2, q, q * rr(.35, .8), rr(4, 11), rr(.6, 1.15), a); } for (m += dt * r * 3; m >= 1; m--) { const a = rnd() * TAU, q = r * rr(.3, .9), h = rr(.5, 7); if (rnd() < .5) fx.soft.orbit(M.leafUp, 0, x + e.dx * 2, y + h, z + e.dz * 2, q, q * .8, rr(3, 8), rr(.7, 1.2), a); else fx.glow.orbit(M.windOrbit, 0, x + e.dx, y + h * 1.4, z + e.dz, q * .7 + h * .4, q * .6 + h * .5, rr(2, 6), rr(.8, 1.4), a); }
    if (t > k0) { k0 = t + .16; clods(fx, x, z, r * .5, 4, 9, 7, 15, 1.2); fx.soft.puff(5, MC.bigPuff, 0, x, y + .5, z, r * .5, 8, 1, 5, .75); }
  }); ringAt(fx, e.x, e.z, r * 1.15, 1, R.spirit, { life: .7 });
};
HITS.dungap = (fx, e) => { const n = few(e.n); fx.soft.puff(2 + n, G.puff, 0, e.x, e.y + .6, e.z, e.r * .4, 8, .8, 4, .8); sparks(fx, paint('spirit').spark, e.x, e.y + 1.8, e.z, 3 + n, 11, 3, 10, 1); fx.debris(e.x, e.y + 1.8, e.z, e.ux, e.uz, .5 + n * .2); };

// ═════════ 남만
// 도끼: 돌로 된 큰 도끼가 돌며 나아갔다가 손으로 돌아온다. 땅에는 긁힌 자국
function axe(fx, x0, z0, x1, z1, T, at, tail) {
  const p = fx.so.prop('axe'), b = fx.piece('blade'), l = Math.hypot(x1 - x0, z1 - z0) || 1, dx = (x1 - x0) / l, dz = (z1 - z0) / l; let d0 = 0;
  fx.run([p, b], T + (tail ? .22 : .02), t => {
    const k = clamp01(t / T), q = at?.(), X1 = q ? q.x : x1, Z1 = q ? q.z : z1, X = x0 + (X1 - x0) * k, Z = z0 + (Z1 - z0) * k, y = fx.h(X, Z) + 2.0 + .5 * Math.sin(k * 3.1), a = -t * 27; p.at(X, y, Z, a).go(t < T ? 1 : 0, 0, 1.75, .18); b.at(X, Z, 1, 0); b.u.uBox.value.set(0, 0, .2, 0); b.t(t, clamp01((t - T) / .2)).P(3.6, -a + 1.5, 4.4, 1).Q(.42, 2.0, .10, R.pale);
    if (t <= T) for (const D = l * k; d0 < D; d0 += .8) { const A = x0 + (X1 - x0) * d0 / l, B = z0 + (Z1 - z0) * d0 / l, Y = fx.h(A, B); fx.soft.put(G.puff, 0, A + rs(1.6), Y + .5, B + rs(1.6), dx * 6 + rs(4), rr(.8, 2.6), dz * 6 + rs(4), rr(.6, .95)); fx.glow.put(paint('pale').dash, 0, A + rs(1.8), Y + rr(1.4, 2.8), B + rs(1.8), dx * rr(16, 34), rs(1), dz * rr(16, 34), rr(.6, 1)); if (rnd() < .5) fx.soft.put(G.chunk, 0, A, Y + .3, B, rs(6), rr(3, 8), rs(6), rr(.6, 1.1)); }
  });
}
CAST.dokki = (fx, c) => { const { L, w, v } = c.k, T = L / v, [x1, z1] = side(c, L, 0); swath(fx, pen.now, R.earth, { v, cool: .24, life: 2, soil: .95, lines: .35, light: .25 }); const g = fx.piece('gash').at(c.x, c.z, c.dx, c.dz, L / 2, 0, L / 2 + 1, w * .6); loose(fx, c.x, c.z, c.dx, c.dz, paint('earth'), 1); axe(fx, c.x + c.dx * 1.5, c.z + c.dz * 1.5, x1, z1, T); fx.run([g], T + 2.2, t => g.t(t, smooth(T + .9, T + 2.2, t)).P(L * clamp01(t / T), w * .34, R.earth, .25)); };
ON.back.dokki = (fx, e) => { const D = span(e); axe(fx, e.x, e.z, e.tx, e.tz, D, () => meAt(fx, e)); fx.later(D, () => { const w = meAt(fx, e), K = paint('steel'); fx.glow.put(K.star, 0, w.x, w.y + 3, w.z, 0, 0, 0, 1.2); sparks(fx, K.spark, w.x, w.y + 3, w.z, 6, 8, 1, 7); }); };
HITS.dokki = (fx, e) => { const n = few(e.n), K = paint('pale'); for (let i = 0; i < 1 + n * .6; i++) { const X = e.x + rs(e.r * .7), Z = e.z + rs(e.r * .6), Y = fx.h(X, Z); fx.glow.put(K.slash, i * .02, X, Y + rr(1.4, 2.3), Z, 0, 0, 0, rr(.5, .8)); fx.bleed(X, Y + 1.8, Z, e.ux, e.uz, 4); } fx.glow.put(K.star, 0, e.x, e.y + 2, e.z, 0, 0, 0, .8 + n * .08); fx.soft.puff(3 + n, G.puff, 0, e.x, e.y + .5, e.z, e.r * .6, 8, .6, 2.4, .8); clods(fx, e.x, e.z, .8, 3 + n, 7, 4, 9); fx.debris(e.x, e.y + 1.6, e.z, e.ux, e.uz, .6 + n * .25); };
// 독 안개: 풀빛 안개가 번지고 부글부글 거품이 터진다. 속의 병사가 비쳐 보일 만큼 엷다
CAST.dokmu = (fx, c) => {
  const { r, dur } = c.k, x = c.ax, z = c.az, y = fx.h(x, z), p = fx.piece('mist').at(x, z), g = fx.piece('venom').at(x, z, 1, 0, 0, 0, r * 1.2, r * 1.2); let n = 0, m = 0, b = 0; fx.soft.puff(20, M.fog, 0, x, y + .8, z, 1.4, 21, .8, 4, 1); ringAt(fx, x, z, r, 1, R.venom, { life: .8 }); for (let i = 0; i < 14; i++) fx.glow.put(M.drop, 0, x, y + 1, z, rs(12), rr(5, 13), rs(12), rr(.8, 1.4));
  fx.run([p, g], dur + 1.3, (t, dt) => {
    const e = easeOut(t / .8, 2), o = clamp01((t - dur) / 1.3); p.t(t, o).P(r * (.3 + .78 * e), 2.7 * e, .44, R.venom).Q(1, .96, .46); g.t(t, o).P(r, e, R.venom); if (t > dur - .3) return;
    for (n += dt * r * .8; n >= 1; n--) { const a = rnd() * TAU, q = r * (rnd() < .7 ? rr(.7, 1.05) : rr(.15, .7)); fx.soft.orbit(M.fogOrbit, 0, x, y + rr(.5, 1.6), z, q, q * .95, rr(.3, 1.1), rr(.7, 1), a); } for (b += dt * r * .95; b >= 1; b--) { const a = rnd() * TAU, q = r * Math.sqrt(rnd()); fx.fire.put(M.bubble, 0, x + Math.cos(a) * q, y + .3, z + Math.sin(a) * q, 0, rr(.8, 2.4), 0, rr(.7, 1.3)); } for (m += dt * 7; m >= 1; m--) { const a = rnd() * TAU, q = r * Math.sqrt(rnd()) * .9; fx.glow.put(M.drop, 0, x + Math.cos(a) * q, y + .4, z + Math.sin(a) * q, rs(1), rr(2, 5), rs(1), rr(.7, 1.2)); }
  });
};
HITS.dokmu = (fx, e) => { const n = few(e.n); fx.soft.puff(2 + n * .5, M.fog, 0, e.x, e.y + 1, e.z, .8, 3, .4, 1.6, .5); fx.glow.put(M.bubble, 0, e.x, e.y + 2.4, e.z, 0, 1, 0, 1.2); };
// ═════════ 불러내기: 매복, 호표기, 백기 야습
// 매복: 풀숲이 흔들리고 잎과 옥빛 연기 속에서 한 사람씩 일어선다
ON.call.maebok = (fx, e) => {
  const K = paint('jade'); each(e, (x, z, i) => { const t = i % 5 * .04, y = fx.h(x, z); fx.soft.puff(3, M.jade, t, x, y + .5, z, .6, 4, .8, 3, .75); for (let k = 0; k < 7; k++) fx.soft.put(M.grass, t + rnd() * .1, x + rs(1), y + .3, z + rs(1), rs(4), rr(4, 9), rs(4), rr(.7, 1.2)); for (let k = 0; k < 4; k++) fx.soft.orbit(M.leafOrbit, t + rnd() * .15, x, y + rr(.3, 1.4), z, rr(.7, 1.4), rr(1.2, 2), rr(1, 2.6), rr(.7, 1), rnd() * TAU); fx.glow.put(K.dash, t, x, y + 1, z, 0, 9, 0, rr(.8, 1.2)); fx.glow.put(K.star, t + .1, x, y + 2.6, z, 0, 0, 0, .55); });
  if (e.x != null) { const at = { x: e.x, z: e.z, y: fx.h(e.x, e.z), h: 0 }; ringAt(fx, e.x, e.z, 9.5, .9, R.jade, { life: .9, pow: 1.8 }); sign(fx, '伏', () => at, R.jade, { size: 2.0, h: 7.4, life: 1.35 }); fx.glow.put(K.star, 0, e.x, at.y + 7.4, e.z, 0, 0, 0, 1.6); }
};
ON.gone.maebok = (fx, e) => each(e, (x, z) => { const y = fx.h(x, z); fx.soft.puff(3, M.jade, rnd() * .1, x, y + .9, z, .5, 3, .8, 3, .7); for (let k = 0; k < 5; k++) fx.soft.put(G.leaf, rnd() * .1, x + rs(.6), y + rr(.5, 2), z + rs(.6), rs(3), rr(1, 4), rs(3), rr(.7, 1.1)); });
// 정예 기병: 짙은 밤빛 연기를 찢고 나온다. 등 뒤로 푸른 바람
const horse = (k = 1) => (fx, e) => {
  const K = paint('blue'), w = meAt(fx, e), s = e.team ? -1 : 1; each(e, (x, z, i) => { const t = (i >> 1) * .035, y = fx.h(x, z); fx.soft.puff(4, M.night, t, x, y + 1, z, .8, 5.5, .8, 3, .9); fx.soft.puff(2, G.puff, t, x, y + .4, z, .8, 7, .8, 2, .9); for (let k = 0; k < 4; k++) fx.glow.put(M.nightDash, t + rnd() * .1, x - s * rr(0, 2), y + rr(.8, 3.4), z + rs(.8), s * rr(16, 34), rs(1), 0, rr(.7, 1.2)); fx.glow.put(K.star, t + .06, x, y + 3.2, z, 0, 0, 0, .7); });
  ringAt(fx, e.x ?? w.x, e.z ?? w.z, 11 * k, 1, R.blue, { life: .8, pow: 1.9 }); ringAt(fx, e.x ?? w.x, e.z ?? w.z, 8 * k, .7, R.night, { life: .9, wait: .08 });
};
ON.call.hopyo = (fx, e) => { horse()(fx, e); sign(fx, '虎', () => meAt(fx, e), R.blue, { size: 1.6, life: 1.1 }); }; ON.call.baekgi = horse(1.1);
ON.gone.hopyo = ON.gone.baekgi = (fx, e) => each(e, (x, z) => { const y = fx.h(x, z); fx.soft.puff(5, M.night, rnd() * .12, x, y + 1.2, z, .7, 4, .8, 3.4, .9); fx.glow.put(paint('blue').mote, 0, x, y + 1.6, z, 0, 3, 0, 1); });

// ═════════ 놓아두는 것: 인의의 깃발, 제갈노, 꽃비 화살
// 인의의 깃발: '義' 깃발이 꽂혀 끝날 때까지 나부끼고, 땅에는 방패 무늬의 옥빛 고리가 돈다
ON.zone.uiui = (fx, e) => {
  EVENT.zone(fx, e, 7); const K = paint('jade'), D = span(e), p = fx.piece('banner').at(e.x - 1.0, e.z - 2.6, 1, 0), y = fx.h(e.x, e.z), s = fx.piece('shaft').at(e.x - 1, e.z - 2.6, 1, 0); p.u.uMap.value = glyph('義'); fx.run([p], D + .6, t => p.t(t, smooth(D, D + .6, t)).P(9.2, back(t / .42), 5.6, 4.3)); fx.run([s], 1.6, t => s.t(t, clamp01((t - .6) / 1)).P(2.6, 13, .7, R.jade).Q(.6, .24 * smooth(0, .12, t)));
  slam(fx, e.x - 1, e.z - 2.6, 4, K, { rock: .6, dust: .8 }); for (let i = 0; i < 2; i++) ringAt(fx, e.x, e.z, e.r * 1.02, 1, i ? R.pale : R.jade, { life: .9, wait: .10 + i * .22, pow: 1.7, inner: .6 }); fx.glow.put(K.star, .1, e.x - 1, y + 8, e.z - 2.6, 0, 0, 0, 1.6); for (let i = 0; i < 26; i++) { const a = rnd() * TAU, q = e.r * Math.sqrt(rnd()); fx.fire.put(K.shine, .1 + rnd() * .6, e.x + Math.cos(a) * q, y - .1, e.z + Math.sin(a) * q, 0, 0, 0, rr(.6, 1.1)); }
};
// 제갈노: 쇠뇌 틀이 쿵 내려앉아 가까운 적을 향해 돌며 쏜다. 쏠 때마다 뒤로 튄다
const bows = new Map();                                    // 편과 장수와 몇째 틀 → 지금 서 있는 쇠뇌
ON.device.jegalno = (fx, e) => {
  const key = e.team + '.' + (e.o || 0) + '.' + (e.i || 0), D = span(e), p = fx.so.prop('bow'), K = paint('spirit'), S = { yaw: e.team ? Math.PI : 0, want: e.team ? Math.PI : 0, kick: 0 }, y = fx.h(e.x, e.z), g = fx.piece('emblem').at(e.x, e.z, 1, 0, 0, 0, 6.3, 6.3); bows.set(key, S); slam(fx, e.x, e.z, 4.2, K, { rock: .8, dust: 1.1 }); ringAt(fx, e.x, e.z, 5.6, .7, R.spirit, { life: .6 }); fx.glow.put(K.star, .05, e.x, y + 3, e.z, 0, 0, 0, 1.4);
  fx.run([p, g], D + .3, (t, dt) => { const d = Math.atan2(Math.sin(S.want - S.yaw), Math.cos(S.want - S.yaw)); S.yaw += d * Math.min(1, dt * 16); S.kick *= Math.exp(-dt * 11); p.at(e.x, y, e.z, S.yaw).go(t < D ? back(t / .2) : 1 - clamp01((t - D) / .3), S.kick, 1.65); g.t(t, clamp01((t - D) / .3)).P(5.6, 5, R.spirit, .12).Q(.25, .75, 1); }); fx.later(D, () => fx.soft.puff(10, G.puff, 0, e.x, y + .7, e.z, 1, 8, .8, 3, 1));
};
ON.shoot.jegalno = (fx, e) => {
  const S = bows.get(e.team + '.' + (e.o || 0) + '.' + (e.i || 0)), dx = e.tx - e.x, dz = e.tz - e.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, y = fx.h(e.x, e.z) + 3.2, X = e.x + ux * 3.1, Z = e.z + uz * 3.1, Y1 = fx.h(e.tx, e.tz) + 1.4, K = paint('spirit'); if (S) { S.want = Math.atan2(-dz, dx); S.kick = 1; }
  for (let i = 0; i < 3; i++) fx.volley(i * .012, X - uz * (i - 1) * .4, y, Z + ux * (i - 1) * .4, e.tx + rs(.7), Y1 + rs(.4), e.tz + rs(.7), 4 / 30, 2.0, 0); ribbon(fx, X, y, Z, e.tx, Y1, e.tz, R.spirit, { life: .28, fly: .13, w: .5, arch: 0, wave: 0, core: 1, far: 16 }); fx.glow.put(K.star, 0, X, y, Z, 0, 0, 0, 1.0); fling(fx, K.dash, X, y, Z, ux, uz, 4, 26, -1, 2, .35, .8); fx.soft.puff(3, G.puff, 0, X, y - 1.6, Z, .4, 6, .4, 1.4, .55);
};
// 꽃비 화살: 부채꼴로 퍼지는 분홍 화살이 쉴 새 없이 쏟아진다. 땅에는 꽃이 하나둘 핀다
ON.barrage.kkotbi = (fx, e) => { const D = span(e), w = meAt(fx, e), p = fx.piece('kbAura').at(w.x, w.z, 1, 0); swath(fx, pen.now, R.pink, { v: e.L / .4, cool: D * .5, life: D + .9, run: D, soil: .16, lines: .5, light: .7 }); fx.run([p], D + .4, t => { const q = meAt(fx, e); p.at(q.x, q.z).t(t, smooth(D - .2, D + .3, t)).P(3.4 * back(t / .3), 7, .75, R.pink).Q(1.3, .42); }); bloom(fx, w.x, w.z, 6.4, { h: w.h + 3.6, life: .9, open: .2, behind: 3.4 }); bloom(fx, w.x, w.z, 5.2, { flat: true, life: D + .6, alpha: .9 }); petals(fx, w.x, w.y + 2.4, w.z, 26, 11, 1.1); };
ON.wave.kkotbi = (fx, e) => {
  const b = fx.states?.fan(e); if (!b) return; const w = meAt(fx, e), K = paint('pink'), H = b.a / 2 * RAD, a0 = Math.atan2(b.dz, b.dx), y = w.y + 3.3, s = (e.i || 0) % 2 ? 1 : -1; fx.glow.put(K.star, 0, w.x + b.dx * 1.6, y, w.z + b.dz * 1.6, 0, 0, 0, 1.3); fling(fx, K.dash, w.x + b.dx, y, w.z + b.dz, b.dx, b.dz, 7, 30, -2, 5, H, 1);
  for (let i = 0; i < 18; i++) { const a = a0 + H * s * ((i + rnd()) / 18 * 2 - 1), d = b.L * Math.sqrt(rr(.05, 1)), t = i / 18 * .07, X = w.x + Math.cos(a) * d, Z = w.z + Math.sin(a) * d, Y = fx.h(X, Z), T = .10 + d / 260; fx.volley(t, w.x + Math.cos(a) * 1.4, y, w.z + Math.sin(a) * 1.4, X, Y + .5, Z, T, 1.8, rnd() < .4 ? 40 : 0); fx.glow.put(MC.pinkTail, t, w.x + Math.cos(a) * 1.4, y, w.z + Math.sin(a) * 1.4, X, Y + .8, Z, rr(1.1, 1.8), 0, T); if (i % 3 === 0) flower(fx, X, Z, rr(1, 1.6), t + T); if (i % 2) petals(fx, X, Y + .5, Z, 2, 5, 1, t + T); }
  for (let i = 0; i < 26; i++) { const a = a0 + rs(H), v = rr(18, 62); fx.soft.put(MC.petal, rnd() * .05, w.x + Math.cos(a) * 2, y, w.z + Math.sin(a) * 2, Math.cos(a) * v, rr(-1, 3), Math.sin(a) * v, rr(.9, 1.4)); }
};

// 모양이 바뀐 무장기는 옛 그림이 겹치지 않게 비운다. 그림과 소리는 사건(bolt, barrage, zone, device, call)마다 난다
for (const id of ['nakroe', 'kkotbi', 'uiui', 'jegalno', 'hopyo']) CAST[id] ||= () => {};
export const SND = {
  kkotbi: [], uiui: [], jegalno: [], hopyo: [],
  dokki: [['whirl', 1], ['swing-big', .7, .02]], dokmu: [['spirit', .9], ['splash', .7, .06], ['skill-wind', .5, .04]], 
};
export const SND_AT = {
  bolt: { nakroe: [['lightning', .8]] }, charm: { maehok: [['zither', .9], ['bells', .7, .08], ['spirit', .5, .04]], wolhamu: [['bells', .9], ['spirit', .6, .05]] }, decoy: { bunsin: [['spirit', 1], ['skill-wind', .7, .04]] }, blink: { chukji: [['skill-wind', 1], ['earth-crack', .6, .05], ['spirit', .6, .08]] }, storm: { dungap: [['whirl', 1], ['skill-wind', .8, .05], ['roar-wave', .5, .10]] }, back: { dokki: [['whirl', .8]] },
  call: { maebok: [['drum-mid', 1], ['crowd-charge', .7, .08], ['skill-wind', .5, .02]], hopyo: [['horn', .8], ['cav-rush', .8, .06], ['horse-neigh', .7, .14]], baekgi: [['cav-rush', .8], ['horse-neigh', .7, .08]] }, gone: { maebok: [['skill-wind', .5]], hopyo: [['skill-wind', .5], ['horse-snort', .5, .05]] }, zone: { uiui: [['banner', 1], ['drum-mid', .7, .05], ['heal', .6, .12]] }, device: { jegalno: [['arrow-wood', 1], ['slam', .7, .04]] }, shoot: { jegalno: [['bow-shot', .7]] },
  barrage: { kkotbi: [['bow-draw', 1], ['zither', .6, .06]] }, wave: { kkotbi: [['volley', .6], ['bow-shot', .7, .03]] },
};
