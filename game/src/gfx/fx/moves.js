// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 새 무장기의 바탕 그림: 달려들기, 한 방, 날아가는 화살, 도약과 내려앉기, 몸에 두르는 기운, 돌면서 베기, 오가기, 그리고 아직 제 그림이 없는 무장기의 기본 그림.
// 빛깔은 data/kits.js의 tone 하나로 바뀐다. 무기나 말의 그림에는 기대지 않는다(보물로 무기가 바뀌어도 그대로 어울린다).
//   BASE[사건](fx, e, o)   e는 전투가 알려 준 사건 그대로이고 x와 tx만 세계 좌표다. o = { tone, size, … }로 조금 바꿔 쓴다
//   cut, chop, dart, puffs …   kits-*.js가 엮어 쓰는 조각. 길이는 m, 각은 라디안
//   날아가는 것(hunt, huntend)의 길은 flight.js가 센다: 겨눈 쪽으로 곧게 가고, 비키면 빗나간다
import { R, TAU, rnd, rr, rs, clamp01, smooth } from './core.js';
import { like } from './bits.js';
import { G } from './matter.js';
import { artOf } from '../../data/skills.js';
import { CAST as OLD } from './skills.js';
import { fly, streak, head, wane, huntend } from './flight.js';

export const RAD = Math.PI / 180, CHEST = 2.2;             // 말 탄 장수의 가슴 높이(m). 장수의 키는 4.0(chars/index.js TALLNESS)
export const kit = (id, stage = 1, size = 1) => artOf(id, stage || 1, size || 1);      // 강화 단계와 장수(size, 넓이의 배수)마다 길이와 넓이가 다르다: 언제나 사건에 적힌 둘과 함께 묻는다

// ───────── 빛깔 한 벌. tone 이름이나 색띠의 줄 번호 → { row, dash, spark, star, slash, burst, puff, mote, shine, orbit, gather, glow, petal, hoop }
const tint = (g, row, o) => like(g, { row, lit: 0, ...o }), POTS = new Map();
const BY_EL = { wind: R.ice, arrow: R.sun, cavalry: R.steel, fire: R.fire, water: R.water, blade: R.pale, rock: R.earth, roar: R.pale, lightning: R.bolt, meteor: R.fire, spirit: R.spirit, drum: R.gold, shield: R.steel, heal: R.jade };
export const rowOfId = id => { const k = artOf(id, 1); return (k?.tone === 'poison' ? R.venom : R[k?.tone]) ?? BY_EL[k?.el] ?? R.pale; };      // 독은 초록이다(R.poison은 보랏빛 띠의 이름)
export function paint(t) {
  const row = typeof t === 'number' ? t : R[t] ?? rowOfId(t); let p = POTS.get(row); if (p) return p; const soil = row === R.earth;
  p = { row, dash: tint(G.dash, row, { v1: .62, life: .32 }), spark: tint(G.spark, row, { v1: .7 }), star: tint(G.star, row, { s0: 6, s1: 2.4, life: .3 }), slash: tint(G.slash, row, { s0: 6, s1: 8 }), burst: tint(G.burst, row, { s0: 4, s1: 9, life: .26 }),
    puff: soil ? G.puff : tint(G.puff, row, { v0: .88, v1: .60, alpha: .56 }), mote: tint(G.mote, row), shine: tint(G.shine, row), orbit: tint(G.orbitDash, row, { v1: .7 }), gather: like(G.gather, { row }), glow: tint(G.glow, row, { s0: 7, s1: 10, life: .26, alpha: .42 }), petal: like(G.petal, { row, v0: .95 }), hoop: tint(G.hoop, row, { s0: 2, s1: 8 }) };
  POTS.set(row, p); return p;
}

// ───────── 손놀림
export const side = (c, d, s) => [c.x + c.dx * d - c.dz * s, c.z + c.dz * d + c.dx * s];
export function ringDust(fx, x, z, r, n, v, g = G.puff, k = 1, up = 1.6, wait = 0) { for (let i = 0; i < n; i++) { const a = (i + rnd() * .8) / n * TAU, c = Math.cos(a), s = Math.sin(a), q = v * rr(.7, 1.1), X = x + c * r, Z = z + s * r; fx.soft.put(g, wait + rnd() * .04, X, fx.h(X, Z) + .5, Z, c * q, up * rr(.3, 1), s * q, k * rr(.8, 1.2)); } }
export function clods(fx, x, z, r, n, v, u0, u1, k = 1, wait = 0) { const y = fx.h(x, z) + .3; for (let i = 0; i < n; i++) { const a = rnd() * TAU, q = v * rr(.4, 1); fx.soft.put(G.chunk, wait, x + rs(r), y, z + rs(r), Math.cos(a) * q, rr(u0, u1), Math.sin(a) * q, k * rr(.6, 1.3)); } }
export function sparks(fx, g, x, y, z, n, v, u0, u1, k = 1, wait = 0) { for (let i = 0; i < n; i++) { const a = rnd() * TAU, q = v * rr(.35, 1); fx.glow.put(g, wait + rnd() * .03, x, y, z, Math.cos(a) * q, rr(u0, u1), Math.sin(a) * q, k * rr(.7, 1.3)); } }
export function embers(fx, x, y, z, r, n, v, u0, u1, g = G.cinder, k = 1, wait = 0) { for (let i = 0; i < n; i++) { const a = rnd() * TAU, q = v * rr(.2, 1); fx.fire.put(g, wait + rnd() * .05, x + rs(r), y, z + rs(r), Math.cos(a) * q, rr(u0, u1), Math.sin(a) * q, k * rr(.6, 1.3)); } }
export function blast(fx, x, z, s, wait = 0, soot = true) {                             // 불덩이가 터진다. s는 반지름쯤(m)
  const y = fx.h(x, z), k = s / 3.6; fx.fire.put(G.boom, wait, x, y + s * .55, z, 0, .5, 0, k * 1.15); embers(fx, x, y + .6, z, s * .2, s * 4, s * 1.7, 4, 12, G.cinder, 1, wait); for (let i = 0; i < s; i++) fx.soft.put(G.smoke, wait + rr(.15, .32), x + rs(s * .4), y + rr(1.2, 2.2), z + rs(s * .4), rs(1.6), rr(1, 3), rs(1.2), k * rr(.7, 1.1));
  clods(fx, x, z, s * .3, s * 2, s * 1.5, 5, 11, .9, wait); if (soot) fx.low.put(G.soot, wait, x, 0, z, 0, 0, 0, k * 1.5); fx.soft.puff(s * 2, G.puff, wait, x, y + .5, z, s * .2, s * 3.6, .6, 3, k * .8);
}
export function geyser(fx, x, z, k, wait = 0) { const y = fx.h(x, z); fx.soft.put(G.crown, wait, x, y - .1, z, 0, 0, 0, k); for (let i = 0; i < 4 * k; i++) fx.glow.put(G.spray, wait, x + rs(.5), y + .5, z + rs(.4), rs(4), rr(3, 9), rs(3), k * rr(.7, 1.2)); }
// 한쪽으로 쏠려 튀는 것: (dx, dz) 쪽으로 부채꼴 h(라디안)
export function fling(fx, g, x, y, z, dx, dz, n, v, u0, u1, h = .8, k = 1, layer = 'glow', wait = 0) { const a0 = Math.atan2(dz, dx); for (let i = 0; i < n; i++) { const a = a0 + rs(h), q = v * rr(.35, 1); fx[layer].put(g, wait + rnd() * .02, x, y, z, Math.cos(a) * q, rr(u0, u1), Math.sin(a) * q, k * rr(.7, 1.3)); } }

// 장수가 화면에서 서 있는 자리(세계 좌표). y는 발밑의 높이이고 뛰어오른 만큼 높다. 알 수 없으면 준 자리를 그대로
export function spot(fx, team, off, x = 0, z = 0) { const o = fx.whereIs({ team: team ? 1 : 0, off: off || 0 }); return o ? { x: o.x, z: o.z, y: fx.h(o.x, o.z) + (o.h || 0), h: o.h || 0, st: o.st, on: true } : { x, z, y: fx.h(x, z), h: 0, st: '', on: false }; }
export const span = e => Math.max(.04, ((e.t1 ?? 0) - (e.t0 ?? 0)) / 30);              // 사건이 걸리는 시간(초)
export const push = e => [Math.cos(e.a || 0), -Math.sin(e.a || 0)];                     // 한 방의 힘이 향하는 쪽 [dx, dz]
// 땅 위의 방향이 화면에서 기운 각. 0이면 오른쪽
export function lean(fx, dx, dz) { const m = fx.gfx.camera.matrixWorld.elements; return Math.atan2(m[4] * dx + m[6] * dz, m[0] * dx + m[2] * dz); }

// ───────── 새 조각 넷(FX.create가 부른다)
export function define(P) {
  // 칼빛: 화면을 보고 선 초승달 하나와 먹 그림자. uP=(끝에서 끝까지, 가장 굵은 곳, 화면에서 기운 각, 색띠) uQ=(땅에서의 높이, 휜 정도(절반 각 .05~1.4), 그어진 정도 0~1.1, 배가 나온 쪽 1|-1) uBox=(옆으로, 속의 희기, 가운데가 빈 정도)
  P.surf('cut', /* glsl */`vec3 surf(vec2 uv,float i){
    float s=uv.x*2.-1.,A=max(uQ.y,.03),Q=uP.x*.5/sin(A),a=s*A,ec=step(.5,i),pr=pow(max(1.-s*s,0.),.66)*(1.+.24*s),th=uP.y*pr*(1.+.20*ec),r=Q+(uv.y-.62)*th; vec2 q=vec2(sin(a)*r,cos(a)*r-Q*mix(cos(A),1.,.62)); q.y*=uQ.w; q=rot(q,uP.z)+vec2(uBox.x,0.)+ec*vec2(.07,-.20); UV=uv; return W(0.,uQ.x,0.)+uCamR*q.x+uCamU*q.y; }`,
  /* glsl */`void main(){ float s=vUv.x,v=vUv.y,ln=uP.x*.12,sd=uSeed+vI*.37,m=texture(uNoise,vec2(v*.30+sd,s*ln*.55-uAge*.8)).a*.62+texture(uNoise,vec2(v*.85+sd,s*ln*1.4-uAge*1.6)).g*.38,on=smoothstep(uQ.z,uQ.z-.12,s),t=on*fray(m,sat((1.-s)*uOut*.9+uOut*1.1-.04));
    if(vI>.5){ put(ramp(uP.w,.03),smoothstep(0.,.35,v)*smoothstep(1.,.9,v)*t*uAlpha*.60,0.,vFog); return; }
    vec4 c=blade(uP.w,s*ln,v,uAge,sd,1.); float co=smoothstep(.52,.86,v)*smoothstep(0.,.22,s)*smoothstep(1.,.80,s)*uBox.y; c.rgb=mix(c.rgb,ramp(uP.w,steps(.50+.44*v+(m-.5)*.34,5.,.4)),uBox.w*smoothstep(.04,.30,v)); c.rgb=mix(c.rgb,vec3(1.18),co); put(c.rgb,c.a*t*uAlpha*(1.-uBox.z*smoothstep(.5,.1,v)),.12+.30*smoothstep(.70,.95,v),vFog); }`, { order: 47, seg: [40, 3], inst: 2, n: 14, pull: 3.2 });
  // 두 점 사이를 나는 빛살. uPlace=(x0,z0,x1,z1) uQ=(시작 높이, 끝 높이(세계 좌표), 가운데가 솟는 만큼, 출렁임) uP=(선두 0~1, 길이, 반폭, 색띠) uBox=(속의 희기, 뒤로 갈수록 가늘어지는 정도)
  const DART = [/* glsl */`vec3 at(float k){ vec2 p=mix(uPlace.xy,uPlace.zw,k); return vec3(p.x,mix(uQ.x,uQ.y,k)+4.*uQ.z*k*(1.-k),p.y); }
    vec3 surf(vec2 uv,float i){ float D=max(distance(vec3(uPlace.x,uQ.x,uPlace.y),vec3(uPlace.z,uQ.y,uPlace.w)),.4),s=1.-uv.x,L=min(uP.y,max(uP.x*D+.3,.6))/D,k=uP.x-s*L; vec3 p=at(k),t=at(k+.01)-p; p.y+=sin(s*9.-uAge*16.)*uQ.w*s; return rib(p,t,uv.y,uP.z*pow(min(s*4.4+.004,1.),.82)*pow(max(1.-s*.92,0.),.9*uBox.y+.1)*(1.-.15*uOut)); }`,
  /* glsl */`void main(){ float s=1.-vUv.x,q=vUv.y*2.-1.,L=uP.y*.09,m=texture(uNoise,vec2(vUv.y*.30+uSeed,s*L-vUv.x*.1+uAge*2.6)).a*.62+texture(uNoise,vec2(vUv.y*.8+uSeed*2.,s*L*2.4+uAge*4.2)).g*.38,e=abs(q)+(m-.5)*(.40+1.1*s),a=smoothstep(1.02,.84,e)*fray(m,sat(s*1.22-.26+uOut*1.2)),x=steps(.98-e*.62-s*.30+(m-.5)*.34,6.,.45);
    vec3 c=ramp(uP.w,x); c=mix(c,ramp(uP.w,.07),smoothstep(.58,.86,e)*.85); float co=smoothstep(.36,.10,e+s*.62)*uBox.x; c=mix(c,vec3(1.),co); put(c*(1.+co*.8),a*uAlpha,.08+.40*co,vFog); }`]; P.surf('dart', ...DART, { order: 42, seg: [36, 2], n: 14, pull: 1.4 }); P.surf('wake', ...DART, { order: 28, seg: [36, 2], n: 8, pull: -1.5 });      // wake는 같은 그림을 사람의 뒤에 그린다(달리는 장수를 가리지 않는다)
  // 기울인 판 위를 휩쓰는 큰 날(내려찍기, 엇갈려 긋기). uP=(바깥 반지름, 머리의 각, 꼬리의 각(음수면 거꾸로), 색띠) uQ=(두께 비율, 가운데 높이, 판의 기울기 0 눕힘 ~ 1.57 세움, 가운데의 앞 치우침) uBox=(0 혜성 꼴 1 초승달 꼴, 용 비늘 0~1, 그림자의 늦음)
  P.surf('chop', /* glsl */`vec3 surf(vec2 uv,float i){ float ec=step(.5,i),s=uv.x,a=uP.y-uP.z*(1.-s)*(1.-.35*ec)-ec*uBox.z*sign(uP.z),sh=uBox.x>.5?pow(max(sin(PI*s),0.),.62):smoothstep(0.,.80,s)*(1.-.80*smoothstep(.90,1.,s)),Q=uP.x*(1.+.04*ec),th=uQ.x*sh*(1.+.22*ec),r=Q*(1.-th*(1.-uv.y)),y=sin(a)*r; UV=uv; vec3 p=W(uQ.w+cos(a)*r,0.,y*cos(uQ.z)); p.y+=max(uQ.y+y*sin(uQ.z),.08); return p; }`,
  /* glsl */`float scale(vec2 p){ p.x+=.5*mod(floor(p.y),2.); vec2 f=fract(p)-vec2(.5,.0); return length(f*vec2(1.,.92)); }
    void main(){ float ec=step(.5,vI),s=vUv.x,v=vUv.y,ln=uP.x*abs(uP.z)*.10,sd=uSeed+vI*.37,m=texture(uNoise,vec2(v*.30+sd,s*ln*.55-uAge*.8)).a*.62+texture(uNoise,vec2(v*.85+sd,s*ln*1.4-uAge*1.6)).g*.38,t=uBox.x>.5?smoothstep(0.,.10,s)*smoothstep(1.,.92,s)*fray(m,uOut*1.1):fray(m,sat((1.-s)*1.12-.14+uOut*1.15));
    if(ec>.5){ put(ramp(uP.w,steps(.05+.20*v+(m-.5)*.25,4.,.5)),smoothstep(0.,.30,v)*smoothstep(.98,.52,v)*t*uAlpha*.46,0.,vFog); return; }
    vec4 c=blade(uP.w,s*ln,v,uAge,sd,1.); if(uBox.y>0.){ float d=scale(vec2(s*ln*5.2,v*5.5)),z=smoothstep(.16,.30,v)*smoothstep(.90,.80,v)*smoothstep(.10,.35,s)*uBox.y; c.rgb=mix(c.rgb,ramp(uP.w,.10),smoothstep(.09,.03,abs(d-.50))*z*.85); c.rgb=mix(c.rgb,ramp(uP.w,.80),smoothstep(.34,.10,d)*z*.45); }
    put(c.rgb,c.a*t*uAlpha,.10+.22*smoothstep(.86,.95,v),vFog); }`, { order: 45, seg: [48, 3], inst: 2, n: 8, pull: 2.0 });
  // 몸을 감싸 오르는 기운: 장수의 등 뒤에 서서 몸을 가리지 않는다. uP=(절반 폭, 높이, 세기 0~1, 색띠) uQ=(타오르는 빠르기, 속이 빈 정도)
  P.surf('aura', /* glsl */`vec3 surf(vec2 uv,float i){ vec3 r=normalize(vec3(uCamR.x,0.,uCamR.z)); vec2 q=vec2((uv.x*2.-1.)*uP.x*1.4,uv.y*uP.y*1.2); UV=uv; return W(0.,-.15,0.)+r*q.x+upv()*q.y; }`,
  /* glsl */`void main(){ vec2 q=vec2((vUv.x*2.-1.)*1.4,vUv.y*1.2); float t=uAge*uQ.x,n=texture(uNoise,vec2(q.x*.34+uSeed,q.y*.30-t*.55)).r*.62+texture(uNoise,vec2(q.x*.95+uSeed*2.,q.y*.62-t*1.15)).g*.38,l=texture(uNoise,vec2(q.x*1.7+uSeed*3.,q.y*.16-t*.8)).a;
    float w=(.30+.66*pow(max(1.-q.y*.88,0.),.60))*smoothstep(-.06,.16,q.y),d=abs(q.x)/max(w,.05)+(n-.5)*1.25+smoothstep(.62,1.08,q.y)*.85+(l-.5)*.35,b=smoothstep(1.03,.90,d),in_=mix(1.,smoothstep(.26,.70,d),uQ.y),x=steps(.30+.60*(1.-abs(d-.62)/.42)+(n-.5)*.42,6.,.42);
    vec3 c=ramp(uP.w,x); c=mix(c,ramp(uP.w,.10),smoothstep(.82,.96,d)*.75); put(c,b*in_*fray(n,1.-uP.z)*(1.-uOut)*uAlpha,.14,vFog); }`, { order: 29, seg: [10, 8], n: 6, pull: -1.7 });
}

// ───────── 조각을 한 번에 쓰는 법. 자리는 세계 좌표, h는 땅에서의 높이
// 칼빛 한 줄. L 끝에서 끝까지, th 굵기, ang 화면에서 기운 각(lean으로 잰다), row 색띠. draw초에 그어지고 life초에 헤져 사라진다
export function cut(fx, x, h, z, L, th, ang, row, { bend = .9, flip = 1, life = .34, draw = .06, wait = 0, core = .35, grow = .14, off = 0, fill = 0 } = {}) {
  const go = () => { const p = fx.piece('cut').at(x, z, 1, 0); p.u.uBox.value.set(off, core, 0, fill); fx.run([p], life, t => p.t(t, smooth(draw, life, t)).P(L * (1 - grow * .5 + grow * t / life), th, ang, row).Q(h, bend, clamp01(t / draw) * 1.13, flip)); }; if (wait > 0) fx.later(wait, go); else go();
}
// 기울여 휩쓰는 큰 날. from에서 to까지(라디안, 0이 앞, 1.57이 위) sweep초. tilt 1.57이면 세워서 내려찍는다
export function chop(fx, x, z, dx, dz, r, { from = 2.2, to = -.35, sweep = .12, tail = 1.9, tilt = 1.35, th = .52, h = 1.6, ahead = 0, row = R.pale, life = .55, scale = 0, moon = 0, wait = 0, grow = .05, follow } = {}) {
  const go = () => { const p = fx.piece('chop').at(x, z, dx, dz), s = Math.sign(to - from) || 1; p.u.uBox.value.set(moon, scale, .14, 0); fx.run([p], life, t => { const u = clamp01(t / sweep), k = clamp01((t - sweep * .9) / (life - sweep * .9)), o = follow?.(); if (o) p.at(o.x, o.z, dx, dz); p.u.uBox.value.set(moon, scale, .14, 0); p.t(t, k).P(r * (1 + grow * k), from + (to - from) * (1 - (1 - u) ** 1.6) + s * k * .10, s * (.25 + (tail - .25) * u), row).Q(th * (.10 + .90 * u * (2 - u)), h, tilt, ahead); }); }; if (wait > 0) fx.later(wait, go); else go();
}
// 화면에서 납작해 보이지 않게 판의 기울기를 고른다(앞뒤로 겨누면 조금 눕힌다)
export const upright = (fx, dx, dz) => { const e = fx.gfx.camera.matrixWorld.elements, q = Math.abs(e[0] * dx + e[2] * dz); return 1.42 - (1 - q) * .72; };
// 땅의 충격: 금, 고리, 먼지, 흙덩이. r은 규칙이 치는 반지름
export function slam(fx, x, z, r, T, { crack = 1, hot = .9, dust = 1, rock = 1, wait = 0, ring = 1, life = 2.6 } = {}) {
  const y = fx.h(x, z), go = () => { if (crack) { const g = fx.piece('crack').at(x, z, 1, 0, 0, 0, r * 1.1, r * 1.1); fx.run([g], life, t => g.t(t, smooth(life * .5, life, t)).P(r * 1.04, 0, T.row, hot).Q(.12, .62)); } if (ring) { fx.stamp('ring', x, z, 1, 0, { box: [0, 0, r * 1.4, r * 1.4], P: [r * 1.12, .55 + r * .05, T.row, 0], Q: [.12, 2.4, 1.1], life: .55 }); fx.stamp('ring', x, z, 1, 0, { box: [0, 0, r * 1.2, r * 1.2], P: [r * .84, .5 + r * .03, R.earth, 0], Q: [.15, 2, .6], life: .6, wait: .05 }); } };
  if (wait > 0) fx.later(wait, go); else go(); const n = Math.min(34, 8 + r * 1.1) * dust; ringDust(fx, x, z, r * .16, n, 5 + r * .75, G.puff, .85 + r * .018, 2.4, wait); ringDust(fx, x, z, r * .5, n * .6, 4 + r * .4, G.puff, .8, 2, wait + .05); clods(fx, x, z, r * .3, (6 + r * .9) * rock, 5 + r * .35, 5, 9 + r * .2, 1.1, wait); fx.glow.put(T.burst, wait, x, y + 1, z, 0, 0, 0, .7 + r * .05);
}

// ───────── 사건마다의 바탕
const SWAY = [-.52, .66, -1.12, .18, 1.02, -.80, .40, -.16, .84, -.34];                 // 한 방마다 다른 기울기
// 달려들기: 박차는 자리의 고리, 몸 뒤로 끌리는 빛살, 양옆으로 갈라지는 먼지. 잔상은 chars가 그린다
export function rush(fx, e, o = {}) {
  const T = paint(o.tone ?? rowOfId(e.skill)), z = o.size ?? 1, D = span(e), x0 = e.x, z0 = e.z, y0 = fx.h(x0, z0), p = fx.piece('wake'), q = fx.piece('wake'), f = spot(fx, 1 - e.team, e.foe, x0 + (e.team ? -8 : 8), z0); let d0 = .6; const l = Math.hypot(f.x - x0, f.z - z0) || 1, dx = (f.x - x0) / l, dz = (f.z - z0) / l; p.u.uBox.value.set(.8, 1, 0, 0); q.u.uBox.value.set(1, .6, 0, 0);
  fx.stamp('ring', x0, z0, 1, 0, { box: [0, 0, 6.6, 6.6], P: [5.4 * z, .8, T.row, 0], Q: [.2, 2.4, 1], life: .5 }); ringDust(fx, x0, z0, 1, 10, 9); fling(fx, G.puff, x0, y0 + .5, z0, -dx, -dz, 8, 13, .6, 3, .8, .95, 'soft'); fx.glow.put(T.star, 0, x0 + dx, y0 + 2.4, z0 + dz, 0, 0, 0, 1.1 * z);
  fx.run([p, q], D + .32, t => {
    const w = spot(fx, e.team, e.o, x0 + dx * l * clamp01(t / D), z0 + dz * l * clamp01(t / D)), k = clamp01((t - D) / .30), hx = w.x + dx * .4, hz = w.z + dz * .4, far = Math.hypot(hx - x0, hz - z0); p.u.uPlace.value.set(x0, z0, hx, hz); q.u.uPlace.value.set(x0, z0, hx, hz); p.t(t, k).P(1, Math.min(far, 17), 2.0 * z, T.row).Q(y0 + 2.1, w.y + 2.2, 0, .10); q.t(t, clamp01(k * 1.4)).P(1, Math.min(far, 22), .55 * z, R.pale).Q(y0 + 3.4, w.y + 3.6, 0, .16); p.mesh.visible = q.mesh.visible = k < 1 && far > 1;
    if (t < D + .05) for (; d0 < far - 1; d0 += .8) { const s = (rnd() < .5 ? -1 : 1) * rr(.5, 2), X = x0 + dx * d0 - dz * s, Z = z0 + dz * d0 + dx * s, Y = fx.h(X, Z), g = Math.sign(s); fx.soft.put(rnd() < .7 ? G.puff : T.puff, 0, X, Y + .5, Z, dx * 5 - dz * g * 6, rr(.8, 2.4), dz * 5 + dx * g * 6, rr(.5, .82)); fx.glow.put(T.dash, 0, X, Y + rr(.8, 4), Z, dx * rr(24, 40), rs(1), dz * rr(24, 40), rr(.6, 1.1)); if (rnd() < .4) fx.soft.put(G.chunk, 0, X, Y + .2, Z, dx * 4 - dz * g * 4, rr(3, 7), dz * 4 + dx * g * 4, rr(.5, 1)); }
  });
}
// 적장에게 들어간 한 방. 뒤로 갈수록 크고, 마지막은 장수 키의 두 배쯤 되는 칼빛과 땅의 자국. 쏜 것이면 꽂히며 터진다
export function strike(fx, e, o = {}) {
  const K = kit(e.skill, e.stage, e.size), T = paint(o.tone ?? rowOfId(e.skill)), n = e.n || 1, i = e.i || 0, last = o.last ?? i >= n - 1, f = spot(fx, 1 - e.team, e.foe, e.x, e.z), [dx, dz] = push(e), g = last ? 1 : .56 + .30 * i / Math.max(1, n - 1), z = (o.size ?? 1), x = f.x, Z = f.z, y = f.y + CHEST, a0 = lean(fx, dx, dz), back = Math.cos(a0) < 0 ? -1 : 1;
  if (o.shot ?? K?.shape.by === 'shot') {
    cut(fx, x - dx * 1.2, f.h + CHEST, Z - dz * 1.2, 10.5 * g * z, 1.05 * z, a0, T.row, { bend: .06, life: .30, draw: .03, core: .9 }); cut(fx, x, f.h + CHEST, Z, 6.4 * g * z, .55 * z, a0 + 1.45, T.row, { bend: .06, life: .24, draw: .03, core: .9 });
    fx.glow.put(T.star, 0, x, y, Z, 0, 0, 0, 1.9 * g * z); fx.glow.put(T.burst, 0, x, y, Z, 0, 0, 0, 1.0 * g * z); fx.glow.put(T.glow, 0, x, y, Z, 0, 0, 0, 1.1 * z); fling(fx, T.spark, x, y, Z, dx, dz, 16 * g, 20, 0, 9, .7, 1.2); sparks(fx, T.spark, x, y, Z, 10 * g, 13, 1, 9); fling(fx, T.dash, x, y, Z, -dx, -dz, 5, 12, 2, 7, .8, .9); fx.soft.puff(6, T.puff, 0, x, y - .4, Z, .6, 9, .4, 2.4, .8);
    ringDust(fx, x, Z, 1, 10, 9, G.puff, .85); for (let j = 0; j < 4; j++) fx.soft.put(G.splinter, 0, x, y, Z, dx * 4 + rs(5), rr(4, 9), dz * 4 + rs(5), rr(.6, 1)); if (last && (K?.shape.r || 0) > 0) slam(fx, x, Z, Math.max(3.4, K.shape.r), T, { rock: .7, dust: .7 }); return;
  }
  const an = a0 + (o.ang ?? (last ? -.44 : SWAY[(i + (o.seed || 0)) % SWAY.length]) * back), L = (last ? 10.4 : 5.4 + 2.6 * i / Math.max(1, n - 1)) * z; cut(fx, x + dx * .4, f.h + CHEST, Z + dz * .4, L, L * (last ? .19 : .16), an, T.row, { bend: last ? 1.0 : .62 + rnd() * .5, flip: (last || i % 2 === 0 ? 1 : -1) * back, life: last ? .50 : .27, draw: last ? .075 : .045, core: .45, fill: T.row === R.pale || T.row === R.steel ? .75 : 0 });
  fx.glow.put(T.star, .02, x, y, Z, 0, 0, 0, (last ? 2.0 : 1.05) * z); fx.glow.put(G.glint, 0, x + rs(.6), y + rs(.6), Z, 0, 0, 0, last ? 1.9 : 1.1); fling(fx, T.spark, x, y, Z, dx, dz, last ? 20 : 7, last ? 21 : 15, 1, last ? 11 : 7, .9, last ? 1.3 : 1); fling(fx, T.dash, x, y, Z, dx, dz, last ? 9 : 3, 26, -1, 6, .55, last ? 1.3 : .8); fling(fx, G.puff, x, f.y + .5, Z, dx, dz, last ? 9 : 2, 9, .4, 2, 1.1, .7, 'soft');
  if (!last) return; cut(fx, x, f.h + CHEST, Z, L * 1.35, .42 * z, an, R.pale, { bend: .05, life: .26, draw: .05, core: 1, wait: .015 }); fx.glow.put(T.burst, 0, x, y, Z, 0, 0, 0, 1.1 * z); fx.glow.put(T.glow, 0, x, y, Z, 0, 0, 0, 1.2 * z); slam(fx, x, Z, Math.max(4.4, K?.shape.r || 0) * z, T, { rock: .8, dust: .8, hot: .8 }); fx.inkHit?.(x, y, Z, dx, dz, 1.2);
}
// 날아가는 것(화살, 던진 것): 시위를 놓는 빛 → 빛의 머리와 긴 꼬리. 겨눈 쪽으로 곧게 가고(flight.js), 비키면 지나쳐 끝에서 스러진다. 꽂히는 그림은 strike가 그린다
export function hunt(fx, e, o = {}) {
  const T = paint(o.tone ?? rowOfId(e.skill)), z = o.size ?? 1, q = fx.piece('dart'), p = fx.piece('dart'), b = fx.piece('orb'); let d0 = 1; q.u.uAlpha.value = .55;
  const w = fly(fx, e, [q, p, b], { row: T.row, from: o.from ?? 3.1, sink: o.sink ?? 0, wide: z, end: .26, miss: .42, lost: w => wane(fx, w, T.row, 12, z) }, (w, t) => {
    const k = w.over < 0 ? 0 : clamp01(w.over / (w.hit ? .24 : .4)); streak(q, w, 15 * z, 1.7 * z, T.row, t, k, .12, .2); streak(p, w, 11 * z, 1.0 * z, T.row, t, k, .02); head(b, w, .95 * z, T.row, t);
    for (; d0 < w.d; d0 += .9) { const [X, Y, Z] = w.at(d0); fx.glow.put(T.dash, 0, X + rs(.4), Y + rs(.5), Z + rs(.4), w.dx * rr(10, 26), rs(1), w.dz * rr(10, 26), rr(.5, .9) * z); if (rnd() < .6) fx.fire.put(T.mote, rnd() * .06, X, Y, Z, rs(1.6), rs(1.4), rs(1.6), rr(.5, .9) * z); }
  }), x = w.x0 + w.dx * 1.5, y = w.y, Z = w.z0 + w.dz * 1.5;
  fx.glow.put(T.star, 0, x, y, Z, 0, 0, 0, 1.5 * z); fx.glow.put(T.burst, 0, x, y, Z, 0, 0, 0, .8 * z); fling(fx, T.dash, x, y, Z, w.dx, w.dz, 6, 22, -2, 4, .7, .9); fx.soft.puff(5, G.puff, 0, w.x0, fx.h(w.x0, w.z0) + .5, w.z0, .8, 9, .5, 2, .8); return w;
}
// 도약: 땅을 박차는 고리와 흙, 몸을 따라 휘는 띠
export function leap(fx, e, o = {}) {
  const T = paint(o.tone ?? rowOfId(e.skill)), z = o.size ?? 1, D = span(e), x0 = e.x, z0 = e.z, y0 = fx.h(x0, z0), l = Math.hypot(e.tx - x0, e.tz - z0) || 1, dx = (e.tx - x0) / l, dz = (e.tz - z0) / l, id = 'leap' + e.team + e.o, C = o.colour ?? tintOf(T.row); let n = 0;
  slam(fx, x0, z0, 4.6 * z, T, { rock: 1.2, hot: .5, life: 1.8 }); fling(fx, G.puff, x0, y0 + .6, z0, -dx, -dz, 9, 12, .8, 4, .9, 1, 'soft'); fx.glow.put(T.star, 0, x0, y0 + 1.6, z0, 0, 0, 0, 1.3 * z);
  fx.run([], D + .05, (t, dt) => { const w = spot(fx, e.team, e.o, x0, z0); if (!w.on || t > D) return; fx.trail(id, w.x, w.y + .5, w.z, w.x - dx * .3, w.y + 3.9, w.z - dz * .3, C, 3.0 * z, .42); for (n += dt * 46; n >= 1; n--) { fx.glow.put(T.dash, 0, w.x + rs(1), w.y + rr(.6, 4), w.z + rs(1), -dx * rr(4, 12), rs(3), -dz * rr(4, 12), rr(.6, 1)); if (rnd() < .5) fx.fire.put(T.mote, 0, w.x + rs(1), w.y + rr(.4, 3), w.z + rs(1), rs(1), rs(1.5), rs(1), rr(.6, 1)); } });
}
export const tintOf = row => TINT[row] || TINT[R.pale];    // 무기의 궤적(fx.trail)에 물들일 색. 색띠의 줄 → 선형 RGB
const TINT = { [R.fire]: [1.3, .52, .16], [R.blue]: [.34, .72, 1.4], [R.poison]: [.86, .50, 1.3], [R.gold]: [1.25, .92, .36], [R.jade]: [.34, 1.18, .86], [R.ice]: [.66, 1.05, 1.3], [R.blood]: [1.3, .40, .28], [R.smoke]: [.5, .46, .42], [R.bolt]: [.72, .86, 1.4], [R.water]: [.36, .92, 1.0], [R.pink]: [1.3, .58, .92], [R.earth]: [.92, .72, .46], [R.pale]: [1.1, 1.0, .78], [R.steel]: [.92, 1.02, 1.12], [R.spirit]: [.70, 1.1, 1.0], [R.sun]: [1.3, .80, .34], [R.venom]: [.80, 1.2, .36], [R.night]: [.42, .58, 1.1] };
// 내려앉기
export function land(fx, e, o = {}) {
  const T = paint(o.tone ?? rowOfId(e.skill)), r = e.r || kit(e.skill, e.stage, e.size)?.shape.r || 12, y = fx.h(e.x, e.z); slam(fx, e.x, e.z, r, T, o); fx.glow.put(T.star, 0, e.x, y + 1.8, e.z, 0, 0, 0, 2.4 + r * .05); fx.glow.put(T.glow, 0, e.x, y + 1.4, e.z, 0, 0, 0, 1.6); sparks(fx, T.spark, e.x, y + 1, e.z, 18, 10 + r * .5, 3, 13, 1.2);
  if (kit(e.skill)?.el === 'water') for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, q = r * rr(.45, .8); geyser(fx, e.x + Math.cos(a) * q, e.z + Math.sin(a) * q, rr(.8, 1.4), .04 + q / r * .16); }
}
// 몸에 두르는 기운: 처음 0.6초는 크게 타오르고, 뒤로는 은은히. 남은 시간이 1초 아래면 깜박이며 스러진다
export function aura(fx, e, o = {}) {
  const T = paint(o.tone ?? rowOfId(e.skill)), D = span(e), w0 = spot(fx, e.team, e.o, e.x || 0, e.z || 0), p = fx.piece('aura'); let n = 0, m = 0, end = 1e9; const x = w0.x, z = w0.z, y = w0.y;
  for (let i = 0; i < 2; i++) fx.stamp('ring', x, z, 1, 0, { box: [0, 0, 9, 9], P: [7.6, .9 - i * .3, T.row, 0], Q: [.12, 2.2, .9], life: .7, wait: i * .12 }); ringDust(fx, x, z, 1, 14, 10); fx.glow.put(T.star, 0, x, y + 6.2, z, 0, 0, 0, 1.7); fx.glow.put(T.burst, 0, x, y + .4, z, 0, 0, 0, 1); sparks(fx, T.spark, x, y + 1.6, z, 18, 9, 4, 14, 1.1);
  fx.run([p], D + .4, (t, dt) => {
    const w = spot(fx, e.team, e.o, x, z); if (w.st === 'fall' && end > t) end = t; const hot = 1 - smooth(.35, .8, t), left = Math.min(D - t, end + .3 - t), fade = clamp01(left / .5), wink = left < 1.2 ? .75 + .25 * Math.sin(t * 22) : 1; p.at(w.x, w.z, 1, 0).t(t, 1 - fade).P(1.9 + .8 * hot, 4.9 + 2.0 * hot, (.50 + .42 * hot) * wink, T.row).Q(1 + hot * .8, .85); p.mesh.visible = fade > 0; if (left < .2) return;
    for (n += dt * (8 + 44 * hot); n >= 1; n--) { const a = rnd() * TAU, r = rr(1.4, 2.4); fx.glow.orbit(T.orbit, 0, w.x, w.y + rr(.4, 3), w.z, r, r * 1.1, 1.6, rr(.6, 1), a); } for (m += dt * (5 + 22 * hot); m >= 1; m--) fx.fire.put(T.mote, 0, w.x + rs(1.6), w.y + rr(.2, 1.4), w.z + rs(1), 0, rr(2, 5), 0, rr(.6, 1.1));
  });
}
// 돌면서 베기의 한 바퀴. 벤 자리에 그대로 두고(그 둘레의 병사가 쓰러진다) 차례마다 높이와 도는 쪽이 바뀐다
export function turn(fx, e, o = {}) {
  const T = paint(o.tone ?? rowOfId(e.skill)), r = (e.r || 14) * (o.size ?? 1), s = (e.i || 0) % 2 ? -1 : 1, a0 = rnd() * TAU, y = fx.h(e.x, e.z), p = fx.piece('blade').at(e.x, e.z, 1, 0); let n = 0;
  fx.run([p], .62, (t, dt) => { const w = e, u = clamp01(t / .16), k = clamp01((t - .20) / .38); p.at(w.x, w.z, 1, 0); p.u.uBox.value.set(0, 0, .16, 0); p.t(t, k).P(r * (.42 + .60 * u), a0 + s * t * 17, s > 0 ? 4.6 : -4.6, 1).Q(.44, 1.1 + ((e.i || 0) % 3) * .8, .24, T.row); if (t < .34) for (n += dt * 80; n >= 1; n--) { const a = rnd() * TAU, q = r * rr(.5, 1); fx.glow.orbit(T.orbit, 0, w.x, y + rr(.6, 3.4), w.z, q, q * 1.04, 0, rr(.8, 1.3), a); if (rnd() < .4) fx.soft.orbit(G.orbitDust, 0, w.x, y + .5, w.z, q, q * 1.05, rr(.5, 2), rr(.5, .85), a); } });
}
// 적진을 한 번 꿰뚫고 지나가기
export function zig(fx, e, o = {}) {
  const T = paint(o.tone ?? rowOfId(e.skill)), D = span(e), l = Math.hypot(e.tx - e.x, e.tz - e.z) || 1, c = { x: e.x, z: e.z, dx: (e.tx - e.x) / l, dz: (e.tz - e.z) / l }, p = fx.piece('wake'), y0 = fx.h(c.x, c.z), g = fx.piece('gash').at(c.x, c.z, c.dx, c.dz, l / 2, 0, l / 2 + 1, 2); p.u.uBox.value.set(1, 1, 0, 0); let far = 0, d0 = 0; ringDust(fx, c.x, c.z, 1, 8, 10);
  fx.run([p, g], D + 1.3, t => {
    const w = fx.whereIs({ team: e.team, off: e.o }), on = t < D + .04; if (on) far = w ? Math.max(far, Math.min(l, (w.x - c.x) * c.dx + (w.z - c.z) * c.dz)) : l * clamp01(t / D); const k = clamp01((t - D) / .3); { const [hx, hz] = side(c, far + .6 + k * 3, 0); p.u.uPlace.value.set(c.x, c.z, hx, hz); p.t(t, k).P(1, 14, 2.1, T.row).Q(y0 + 2.2, fx.h(hx, hz) + 2.2, 0, .10); p.mesh.visible = k < 1 && far > 1; } g.t(t, smooth(D + .3, D + 1.3, t)).P(far + 1, .7, T.row, 1.1);
    for (; d0 < far; d0 += .9) { const s = (rnd() < .5 ? -1 : 1) * rr(.4, 2.6), [X, Z] = side(c, d0, s), Y = fx.h(X, Z), q = Math.sign(s); fx.soft.put(rnd() < .6 ? G.puff : T.puff, 0, X, Y + .5, Z, c.dx * 5 - c.dz * q * 6, rr(.8, 2.4), c.dz * 5 + c.dx * q * 6, rr(.5, .8)); fx.glow.put(T.dash, 0, X, Y + rr(.7, 4), Z, c.dx * rr(26, 40), rs(1), c.dz * rr(26, 40), rr(.6, 1.1)); }
  });
  fx.later(D, () => { const [X, Z] = side(c, l, 0); fx.glow.put(T.star, 0, X, fx.h(X, Z) + 2.3, Z, 0, 0, 0, 1.7); ringDust(fx, X, Z, 1, 8, 10); });
}
export const BASE = { rush, strike, hunt, huntend, leap, land, zig, turn, self: aura };

// ───────── 제 그림이 아직 없는 무장기. 모양과 el이 가장 가까운 옛 그림을 빌리고, 없으면 tone으로 물들인 바탕을 그린다
const NEAR = { line: { cavalry: 'cheolgi', water: 'gyeokryu', fire: 'hwaryong', '': 'baekbo' }, dash: { '': 'yongdam' }, fan: { '': 'pacheon' }, arc: { roar: 'hotong', '': 'banwol' }, ring: { rock: 'maengho', wind: 'hoecheon', '': 'samo' }, rain: { fire: 'hwasalbi', arrow: 'hwasalbi', rock: 'nakseok', lightning: 'nakroe', '': 'yuseong' }, field: { fire: 'eophwa', '': 'hyeonhok' }, aid: { heal: 'cheongnang', drum: 'gomu', shield: 'cheolbyeok', '': 'jilpung' } };
export function basic(fx, c, id) { const L = NEAR[c.k.k], f = L && OLD[L[kit(id)?.el] || L['']]; if (f) f(fx, c); }
