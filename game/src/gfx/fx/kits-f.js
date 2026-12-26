// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 무장기 효과 바: 첫째 자리(Q)를 서로 닮지 않게 새로 그린 것. 스물여덟 가지가 저마다 다른 꼴과 다른 움직임을 갖는다.
//   READY[id](fx, c)     준비 동작이 시작될 때(터지기 .27초 앞). 자리와 쪽은 그때의 것
//   CAST[id](fx, c)      터질 때.  ON[사건][id](fx, e)  계산이 알려 준 때.  나머지는 kits.js의 약속과 같다
// 땅에 닿는 것은 모두 areaOf의 넓이(skills.js)에서 길이를 얻는다. 보이는 데가 곧 쓰러지는 데다.
//   assets/fx/arms.webp  언월도, 살무사의 머리, 호랑이와 표범이 달리는 세 모습(2048×1024)   assets/fx/viper-body.webp  옆으로 이어 붙는 뱀의 몸통(1024×256)
import { F, R, TAU, V4, rnd, rr, rs, clamp01, smooth, easeOut } from './core.js';
import { CELL, like } from './bits.js';
import { G } from './matter.js';
import { BIG } from './solids.js';
import { ZONE } from './glsl.js';
import { loadTexture } from '../gfx.js';
import { areaAt, areaOf, boxOf } from './skills.js';
import { RAD, CHEST, kit, paint, side, clods, ringDust, sparks, spot } from './moves.js';

export const pics = { arms: null, viper: null };
export async function load(path) { const [a, b] = await Promise.all([loadTexture(path + 'arms.webp', { repeat: false, aniso: 4 }), loadTexture(path + 'viper-body.webp', { repeat: true, aniso: 8 })]); pics.arms = a; pics.viper = b; }
export const ARMS = { halberd: [8, 8, 455, 1016], viper: [484, 8, 1204, 382], tiger: [[484, 504, 850, 749], [860, 504, 1348, 749], [1358, 504, 1777, 749]], leopard: [[484, 764, 835, 1009], [845, 764, 1343, 1009], [1353, 764, 1775, 1009]] };
export const cutOut = ([x0, y0, x1, y1]) => [x0 / 2048, 1 - y1 / 1024, x1 / 2048, 1 - y0 / 1024];      // 그림의 자리(px) → 텍스처 좌표 [왼쪽 아래 오른쪽 위]
const tone = (g, row, o) => like(g, { row, lit: 0, ...o });
const M = {
  ink: tone(G.puff, R.smoke, { v0: .20, v1: .10, alpha: .66 }), big: like(G.puff, { s0: 2.8, s1: 8.0, life: 1.45 }), jadeMist: tone(G.puff, R.jade, { v0: .78, v1: .50, alpha: .42, add: .2, s0: 1.8, s1: 5, life: .7 }),
};

export function define(P) {
  // 휩쓸린 땅: 무장기가 덮는 바로 그 모양(ZONE) 안에만 결이 그어진다. 앞줄이 지나가는 빛의 끝이고 뒤로 갈수록 식는다. uP=모양의 크기 넷 uQ=(모양, 색띠, 나아가는 빠르기(0이면 한꺼번에), 식는 시간(초)) uCol=(파인 흙의 짙기, 결의 짙기, 빛)
  P.decal('swath', ZONE + /* glsl */`void main(){ int md=int(uQ.x+.5); float al,pe,sd,d=zone(md,vP,uP,al,pe,sd); if(d>.5) discard; bool rad=md==0||md==2; float t=uAge-(uQ.z>0.?(max(al,0.)+LAG(rad,sd))/uQ.z:0.); if(t<0.) discard; float n=texture(uNoise,vXZ*.11).r-.5,m=texture(uNoise,vXZ*.43+.3).g; float lat=rad?pe:sd,run=al;
      float st=texture(uNoise,vec2(run*.040-uAge*.30+uSeed,lat*.13+uSeed*3.)).a*.55+texture(uNoise,vec2(run*.12-uAge*.5,lat*.36+uSeed)).g*.45,k=exp(-t/uQ.w),hot=exp(-t/.09),in_=smoothstep(.10,-.60,d+n*.8+(m-.5)*.7)*(rad?1.:mix(1.,.30,smoothstep(.70,1.,al/max(uP.x,1.)))),lip=smoothstep(uQ.z>0.?1.3/uQ.z:.06,.0,t)*smoothstep(.12,-.40,d+n*.45),ln=smoothstep(.50,.66,st+.16*hot),fr=fray(n+.5+.3*(m-.5),uOut);
      lay(soil(.10+.30*m),in_*uCol.x*(.22+.55*smoothstep(.35,.65,st))*fr); lay(ramp(uQ.y,.07),in_*k*.26*uCol.y); lay(ramp(uQ.y,steps(.30+.62*(st-.35)+.35*hot,5.,.45)),in_*ln*(.30*k+.60*hot)*uCol.y); lay(vec3(1.,.99,.95),lip*.75*uCol.z); L+=ramp(uQ.y,.66)*(lip*.50+ln*k*.22)*in_*uCol.z; show(uAlpha*(1.-uOut*uOut),vFog); }`, { order: 11, seg: [36, 26], n: 12 });
  // 그림으로 된 큰 무기: 자루는 진짜 방향으로 서고 날의 넓은 면이 늘 화면을 본다. 앞의 넷은 뒤따르는 잔상. uP=(길이, 땅에서 선 각, 자루에서 손이 있는 자리 0~1, 그림의 가로 비율) uQ=(손의 높이, 앞으로 나간 거리, 옆, 그림에서 자루의 가로 자리 0~1) uRect=그림의 자리 uPath=(잔상 사이의 각, 날이 향한 쪽 ±1, 색띠, 빛)
  P.surf('f-arm', /* glsl */`uniform vec4 uRect,uPath; vec3 surf(vec2 uv,float i){ float g=4.-i,a=uP.y+g*uPath.x; vec3 D=vec3(uPlace.z,0.,uPlace.w),ax=D*cos(a)+vec3(0.,1.,0.)*sin(a),p=W(uQ.y,uQ.x,uQ.z)+ax*(uv.y-uP.z)*uP.x,c=cross(ax,normalize(p-cameraPosition)); float l=length(c); c=l>.04?c/l:uCamR; K=1.-.17*g; if(g>.5&&abs(uPath.x)<.004) K=0.;
      UV=vec2(mix(uRect.x,uRect.z,uv.x),mix(uRect.y,uRect.w,uv.y)); return p+c*uPath.y*(uv.x-uQ.w)*uP.x*uP.w*min(1.,.2+l*1.1); }`,
  /* glsl */`uniform vec4 uRect,uPath; void main(){ vec4 t=texture(uMap,vUv); float hi=(vUv.y-uRect.y)/(uRect.w-uRect.y),n=texture(uNoise,vUv*vec2(3.1,2.3)+uSeed).r,g=texture(uNoise,vUv*vec2(1.7,5.)+uSeed).a,a=smoothstep(.06,.60,t.a),wide=textureLod(uMap,vUv,4.6).a; if(vI<3.5){ float q=a*vK*smoothstep(.45,.62,hi)*(1.-uOut); vec3 c=ramp(uPath.z,.40+.45*max(t.g,t.r)); D=vec4(0.); lay(c,q*.42); L=c*q*.35*uPath.w; show(uAlpha,vFog); return; }
      float k=sat(uOut*1.3-.04),l=max(t.r,max(t.g,t.b)); vec3 c=t.rgb*mix(.78,1.16,sat(l*1.3)); c=mix(c,ramp(uPath.z,.95),k*.75); D=vec4(0.); lay(INK,smoothstep(.04,.6,textureLod(uMap,vUv,2.6).a)*.55*(1.-k)); lay(c,a*fray(n*.6+g*.4,k)); L=ramp(uPath.z,.66)*(wide*(1.-a)*.55+a*l*l*(.22+.8*k)*smoothstep(.40,.62,hi))*uPath.w*(1.-k*.4); show(uAlpha,vFog); }`, { order: 46, seg: [1, 12], inst: 5, n: 3, pull: 2.2, uniforms: () => ({ uMap: { value: null }, uRect: { value: V4() }, uPath: { value: V4() } }) });
  // 갈퀴: 부채꼴 폭 그대로의 휜 날이 끝에서 장수 쪽으로 오므라들고, 안쪽에 달린 갈고리들이 땅을 긁으며 끌고 온다. uP=(지금의 반지름, 절반 각, 처음 반지름, 색띠) uQ=(갈고리 수, 갈고리 길이, 뒤로 끌리는 결의 길이, 높이)
  P.surf('f-rake', /* glsl */`vec3 surf(vec2 uv,float i){ float a=(uv.x*2.-1.)*uP.y,T=uQ.y,B=max(.7,min(uQ.z,uP.z-uP.x)),m=mix(-T,B,uv.y),r=max(uP.x+m,.8); UV=vec2(uv.x,m); return W(cos(a)*r,uQ.w*(m<0.?1.+m/T*.72:1.-.8*sat(m/6.))+.25,sin(a)*r); }`,
  /* glsl */`void main(){ float m=vUv.y,T=uQ.y,d=sat(-m/T),n=texture(uNoise,vec2(vUv.x*3.1+uSeed,m*.10)).r-.5,q=vUv.x*uQ.x+.62*pow(d,1.5)-.30,x=abs(fract(q)-.5),w=.40*pow(1.-d,.72)+.015,side=smoothstep(0.,.03,vUv.x)*smoothstep(1.,.97,vUv.x),out_=1.-uOut; D=vec4(0.);
      if(m<0.){ float t=smoothstep(w+.03,w-.03,x)*step(d,.985),in_=smoothstep(w-.03,w-.11,x); vec3 c=mix(vec3(.06,.02,.025),mix(ramp(uP.w,.36+.2*n),ramp(13.,.34+.52*smoothstep(.02,-.05,fract(q)-.5)+.25*n),smoothstep(.02,.42,d)),in_); lay(c,t*side*out_); L=ramp(uP.w,.62)*t*in_*.18*out_; }
      else { float st=texture(uNoise,vec2(vUv.x*7.+uSeed,m*.05-uAge*1.8)).a,bd=smoothstep(1.05,.80,m+n*.5),tr=smoothstep(uQ.z,.6,m)*smoothstep(.40,.62,st+.24*(1.-m/uQ.z)); float gr=texture(uNoise,vec2(vUv.x*19.+uSeed,m*.6)).g; vec3 c=mix(vec3(.05,.018,.022),mix(ramp(13.,.26+.22*gr),ramp(uP.w,.40+.25*gr),smoothstep(.42,.95,m)),smoothstep(.0,.14,m)*smoothstep(1.05,.84,m)); lay(ramp(uP.w,.16+.30*st),tr*.80*side*out_); lay(c,smoothstep(1.12,.98,m+n*.3)*side*out_); lay(ramp(13.,.88),smoothstep(.10,.03,abs(m-.27))*(.30+.70*smoothstep(-.12,.16,n))*side*out_*.85); L=ramp(uP.w,.55)*(bd*.05+tr*.12)*out_*side; } show(uAlpha,vFog); }`, { order: 34, seg: [72, 7], n: 2, pull: 1.5 });
}

// ───────── 조각을 쓰는 법
// 휩쓸린 땅을 깐다. f 넓이(Fence), v 앞줄의 빠르기(m/s, 0이면 한꺼번에), cool 결이 식는 시간, life 사라지기까지
export function swath(fx, f, row, { v = 0, cool = .28, life = 1.5, soil = .8, lines = 1, light = 1, wait = 0, run = 0 } = {}) {
  if (!f) return; const go = () => { const p = fx.piece('swath'), b = f.b, [ox, oz, hx, hz] = boxOf(f); p.u.uCol.value.setRGB(soil, lines, light); fx.run([p], life, t => { p.at(f.a.x, f.a.y, f.a.z, f.a.w, ox, oz, hx, hz).t(t, smooth(Math.max(run, life * .45), life, t)); p.u.uP.value.copy(b); p.Q(f.c.x, row, v, cool); }); }; if (wait > 0) fx.later(wait, go); else go();
}
// 무기 그림의 날이 도는 쪽을 보게 하는 부호(셰이더의 c와 같은 셈)
function edgeSide(fx, x, z, dx, dz, a = .9) { const C = fx.gfx.camera.position, ax = [dx * Math.cos(a), Math.sin(a), dz * Math.cos(a)], v = [x + ax[0] * 6 - C.x, fx.h(x, z) + 2.6 + ax[1] * 6 - C.y, z + ax[2] * 6 - C.z], c = [ax[1] * v[2] - ax[2] * v[1], ax[2] * v[0] - ax[0] * v[2], ax[0] * v[1] - ax[1] * v[0]]; return c[0] * dx * Math.sin(a) - c[1] * Math.cos(a) + c[2] * dz * Math.sin(a) >= 0 ? 1 : -1; }
function arm(fx, x, z, dx, dz, row, glow = 1) { const p = fx.piece('f-arm').at(x, z, dx, dz), s = edgeSide(fx, x, z, dx, dz), [a, b, c, d] = cutOut(ARMS.halberd); p.u.uMap.value = pics.arms; p.u.uRect.value.set(a, b, c, d); p.u.uPath.value.set(0, s, row, glow); return p; }

export const READY = {}, CAST = {}, HITS = {}, SND = {}, SND_AT = {}, ON = { smash: {}, cross: {}, snake: {}, lanes: {}, shot: {}, burst: {}, slit: {}, swing: {}, lob: {}, push: {}, gust: {}, orbit: {}, curve: {} };

// ═════════ 관우: 언월참. 머리 위로 치켜든 언월도의 빛이 곧게 떨어져 땅을 깨뜨린다. 휘두르지 않는다
const HILT = .24, BLADE = .80, W2H = 447 / 1008, SHAFT = .5025, FALL = 6 / 30, UP = 2.02;      // 자루에서 손의 자리, 날의 가운데(모두 밑동에서의 비율), 그림의 가로 비율, 떨어지는 시간(계산이 치는 때), 치켜든 각
const reachOf = c => { const at = c.k.at || (c.k.r || 13) * .95, go = at * .16; return { at, go, len: (at - go) / (BLADE - HILT) }; };
READY.eonwol = (fx, c) => {
  if (!pics.arms) return; const { len } = reachOf(c), p = arm(fx, c.x, c.z, c.dx, c.dz, R.jade, .8), T = paint('jade'); let n = 0;
  fx.run([p], .30, (t, dt) => {
    const w = spot(fx, c.team, c.off, c.x, c.z), u = easeOut(clamp01(t / .25), 2), a = 3.05 + (UP - 3.05) * u, l = len * (.50 + .50 * u); let dx = c.ax - w.x, dz = c.az - w.z; const d = Math.hypot(dx, dz); if (d > .6) { dx /= d; dz /= d; } else { dx = c.dx; dz = c.dz; } p.at(w.x, w.z, dx, dz).t(t, 0).P(l, a, HILT, W2H).Q(3.0 + w.y - fx.h(w.x, w.z), 0, 0, SHAFT); p.u.uPath.value.x = .05 * (1 - u); p.u.uAlpha.value = smooth(0, .12, t);
    const tx = w.x + dx * Math.cos(a) * l * .56, ty = w.y + 3 + Math.sin(a) * l * .56, tz = w.z + dz * Math.cos(a) * l * .56; for (n += dt * 90; n >= 1; n--) fx.glow.seek(T.gather, 0, tx + rs(5), ty + rs(4), tz + rs(4), tx + rs(.8), ty + rs(1), tz + rs(.6), rr(.8, 1.4));
  });
};
CAST.eonwol = (fx, c) => {
  if (!pics.arms) return; const { go, len } = reachOf(c), T = paint('jade'), p = arm(fx, c.x, c.z, c.dx, c.dz, R.jade, 1.1), q = fx.piece('chop').at(c.x, c.z, c.dx, c.dz), l1 = len * (1 - HILT); let n = 0, a1 = UP;
  // 처음엔 무겁게, 끝에서 가장 빠르게 떨어진다. 땅에 박힌 채 잠깐 섰다가 빛으로 흩어진다
  fx.run([q, p], .78, (t, dt) => {
    const u = clamp01(t / FALL), e = u ** 2.1, a = UP + (.03 - UP) * e, f = go * e, k = smooth(.46, .78, t), y = 3.0 - 1.5 * e; p.at(c.x, c.z, c.dx, c.dz).t(t, k).P(len, a, HILT, W2H).Q(y, f, 0, SHAFT); p.u.uPath.value.x = u < 1 ? .035 + .16 * u : .19 * (1 - clamp01((t - FALL) / .08)); p.u.uPath.value.w = 1.1 + 1.2 * (1 - smooth(FALL, .5, t)) * u;
    q.u.uBox.value.set(0, .55, .10, 0); q.t(t, smooth(FALL, .52, t)).P(l1 * 1.02, a, -(.05 + (UP - a) * .92), R.jade).Q(.34, y, 1.5, f); q.mesh.visible = u > .12 && t < .52;
    if (u < 1) { for (n += dt * 220; n >= 1; n--) { const b = a1 + (a - a1) * rnd(), s = rr(.45, 1.02) * l1; fx.glow.put(T.dash, 0, c.x + c.dx * (f + Math.cos(b) * s), fx.h(c.x, c.z) + y + Math.sin(b) * s, c.z + c.dz * (f + Math.cos(b) * s), c.dx * Math.sin(b) * 34, -Math.cos(b) * 34, c.dz * Math.sin(b) * 34, rr(.8, 1.5)); } a1 = a; }
  });
};
ON.smash.eonwol = (fx, e) => {
  const T = paint('jade'), { x, z, r } = e, y = fx.h(x, z), up = e.stage > 1, O = r + (e.crack ?? kit(e.skill, e.stage, e.size).crack ?? 0); let dx = 1, dz = 0; { const o = spot(fx, e.team, e.o, x - 1, z), l = Math.hypot(x - o.x, z - o.z); if (l > 1) { dx = (x - o.x) / l; dz = (z - o.z) / l; } }
  // 둥글게 꺼진 땅: 뒤집힌 흙, 옥빛이 새는 금, 날이 박힌 골
  fx.stamp('burst', x, z, dx, dz, { box: [0, 0, r * 1.08, r * 1.08], P: [r * .98, 0, 0, 1], life: 4.2, hold: 2.6 }); { const g = fx.piece('crack').at(x, z, dx, dz, 0, 0, r * 1.08, r * 1.08); fx.run([g], 3.0, t => g.t(t, smooth(1.4, 3, t)).P(r * 1.0, 0, R.jade, 1.5 * (1 - smooth(.3, 1.8, t)) + .15).Q(.10, .70)); }
  { const g = fx.piece('gash').at(x, z, dx, dz, 0, 0, r + 1, 2.8); fx.run([g], 2.4, t => { g.at(x - dx * r, z - dz * r, dx, dz, r, 0, r + 1, 2.8).t(t, smooth(1.2, 2.4, t)).P(r * 2, 1.25, R.jade, 2.4 * (1 - smooth(.1, 1.0, t))); }); }
  fx.stamp('ring', x, z, 1, 0, { box: [0, 0, r * 1.2, r * 1.2], P: [r * .97, 1.1 + r * .05, R.jade, 0], Q: [.10, 3.0, 1.3], life: .42 });
  // 둘레의 땅덩이가 바깥으로 젖혀져 선다
  const N = Math.round(9 + r * .7), g0 = (r / 11) ** .5; for (let i = 0; i < N; i++) { const a = (i + rs(.3)) / N * TAU, C = Math.cos(a), S = Math.sin(a), q = r * rr(.70, .86), k = rr(1.9, 3.0) * g0, X = x + C * q, Z = z + S * q; fx.so.rise(BIG.SLAB, .01 + rnd() * .04, X, fx.h(X, Z) - .25, Z, k, k * 1.15, C, S, rr(.75, 1.1), rr(1.5, 2.3)); fx.soft.puff(2, G.puff, .02, X, fx.h(X, Z) + .5, Z, .8, 7, .8, 3.6, 1.0); clods(fx, X, Z, .9, 3, 6, 6, 13, 1.2, .02); }
  for (let i = 0; i < 7; i++) { const a = rnd() * TAU, q = r * rr(.2, .5), k = rr(1.1, 1.9) * g0, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q; fx.so.rise(i % 2 ? BIG.SPIKE : BIG.SLAB, rnd() * .04, X, fx.h(X, Z) - .2, Z, k, k * 1.3, Math.cos(a), Math.sin(a), rr(.4, .8), rr(1.2, 1.9)); }
  for (let i = 0; i < 4 + (e.stage || 1) * 2; i++) { const a = rnd() * TAU, v = rr(3, 7); fx.so.hurl(i % 2 ? BIG.BOULDER2 : BIG.BOULDER, 0, x + rs(1.5), y + .6, z + rs(1.5), Math.cos(a) * v, rr(9, 15), Math.sin(a) * v, rr(.45, .95), y + .2, 1.7); }
  fx.glow.put(T.star, 0, x, y + 1.6, z, 0, 0, 0, 3.4); fx.glow.put(T.burst, 0, x, y + 1.2, z, 0, 0, 0, 1.6 + r * .05); fx.glow.put(T.glow, 0, x, y + 1.5, z, 0, 0, 0, 2.2); sparks(fx, T.spark, x, y + 1, z, 26, 12 + r * .6, 6, 20, 1.5); ringDust(fx, x, z, r * .25, 20, 6 + r * .85, M.big, .8, 4, 0); ringDust(fx, x, z, r * .6, 22, 5 + r * .35, G.puff, 1.1, 4.5, .04); clods(fx, x, z, r * .35, 22, 5 + r * .5, 9, 19, 1.35);
  fx.soft.puff(10, M.jadeMist, 0, x, y + .8, z, r * .3, 12, 1, 6, 1.2); for (let i = 0; i < 26; i++) { const u = rs(r * .95), X = x + dx * u, Z = z + dz * u; fx.glow.put(T.dash, rnd() * .05, X, fx.h(X, Z) + .3, Z, rs(2), rr(16, 40), rs(2), rr(.8, 1.5)); }
  if (up) { fx.stamp('ring', x, z, 1, 0, { box: [0, 0, O * 1.2, O * 1.2], P: [O * .98, .9, R.pale, 0], Q: [r / O * .8, 2.4, 1], life: .5, wait: .10 }); for (let i = 0; i < 18; i++) { const a = (i + rnd() * .6) / 18 * TAU, C = Math.cos(a), S = Math.sin(a), q = (r + O) / 2, X = x + C * q, Z = z + S * q, k = rr(1.2, 1.9); fx.so.rise(BIG.SPIKE, .12 + rnd() * .05, X, fx.h(X, Z) - .1, Z, k * .8, k * 1.25, C, S, rr(.35, .6), rr(1.1, 1.6)); fx.glow.put(T.dash, .12, X, fx.h(X, Z) + .4, Z, C * 4, rr(18, 30), S * 4, 1.2); fx.soft.puff(1, G.puff, .12, X, fx.h(X, Z) + .4, Z, .4, 5, 1, 4, .9); } }
};
SND.eonwol = [['swing-big', 1], ['whirl', .5, .04]]; SND_AT.smash = { eonwol: [['cleave-big', 1.1], ['earth-crack', 1, .01], ['slam', .9, .02], ['rock', .6, .10]] };

// ═════════ 여포: 화극 휘두르기. 검붉은 갈고리들이 먼저 적을 끌어모으고, 모인 것을 납작하고 거대한 한 획이 날려 버린다
const SWEEP = 5 / 30;
CAST.banghwa = (fx, c) => {
  const { r, a } = c.k, H = a * RAD / 2, T = paint('blood'), D = c.art.rake || 0, up = c.stage > 1, B = Math.atan2(c.dz, c.dx), y = fx.h(c.x, c.z); let i0 = 0, m = 0;
  if (D) {
    const n = up ? 11 : 9, T0 = 2.0 + r * .07, p = fx.piece('f-rake').at(c.x, c.z, c.dx, c.dz), g = fx.piece('kbDrag').at(c.x, c.z, 1, 0, 0, 0, r * 1.05, r * 1.05); let R1 = r;
    fx.run([g, p], D + .12, (t, dt) => {
      const k = clamp01(t / D), q = R1 = r - .8 + (4.6 - r) * k ** 1.5; p.t(t, smooth(D - .02, D + .12, t)).P(q, H, r, R.blood).Q(n, T0 * (1 - .25 * k), 5.5, 1.7); g.t(t, smooth(D * .7, D + .12, t)).P(r, 3, R.blood, D); if (dt <= 0 || t > D) return;
      // 갈고리마다 흙이 튀고, 바깥에서 안으로 바람이 빨려 든다
      for (let i = 0; i < n; i++) { const A = B + ((i + .5) / n * 2 - 1) * H, C = Math.cos(A), S = Math.sin(A), X = c.x + C * R1, Z = c.z + S * R1, Y = fx.h(X, Z); fx.soft.put(rnd() < .75 ? G.puff : M.ink, 0, X + rs(.6), Y + .3, Z + rs(.6), -C * rr(8, 18), rr(1, 4), -S * rr(8, 18), rr(.55, .95)); if (rnd() < .6) fx.soft.put(G.chunk, 0, X, Y + .3, Z, -C * rr(4, 12), rr(5, 11), -S * rr(4, 12), rr(.8, 1.4)); if (rnd() < .5) fx.glow.put(T.spark, 0, X - C * T0, Y + .5, Z - S * T0, -C * 10 + rs(6), rr(4, 10), -S * 10 + rs(6), rr(.8, 1.2)); }
      for (m += dt * 170; m >= 1; m--) { const A = B + rs(H), d = r * rr(.45, 1), C = Math.cos(A), S = Math.sin(A), X = c.x + C * d, Z = c.z + S * d, Y = fx.h(X, Z); fx.glow.put(T.dash, 0, X, Y + rr(.5, 3), Z, -C * rr(26, 48), 0, -S * rr(26, 48), rr(.8, 1.5)); }
    });
  }
  fx.later(Math.max(0, D - .03), () => {
    const p = fx.piece('blade').at(c.x, c.z, c.dx, c.dz), q = fx.piece('blade').at(c.x, c.z, c.dx, c.dz), w = fx.piece('blade').at(c.x, c.z, c.dx, c.dz), g = fx.piece('scar').at(c.x, c.z, c.dx, c.dz, 0, 0, r * 1.05, r * 1.05); swath(fx, areaOf(c.k, c.x, c.z, c.dx, c.dz, c.ax, c.az), R.blood, { v: r / .10, cool: .16, life: 1.5, soil: .95, lines: .7, light: .45 });
    // 한 획: 먹 그림자, 핏빛 날, 바깥의 흰 가는 날. 끝에서 끝까지 .17초
    fx.run([g, q, p, w], 1.8, t => {
      const u = easeOut(clamp01(t / SWEEP), 1.5), k = clamp01((t - SWEEP * .8) / .40), hd = -H + 2 * H * u + k * .10; q.u.uBox.value.set(0, 0, .10, 0); q.t(t, clamp01(k * .85)).P(r * (.93 + .03 * k), hd - .26, .4 + 2.2 * u, 1).Q(.84, .9, .10, R.smoke); p.u.uBox.value.set(0, 0, .22, 0); p.t(t, k).P(r * (.985 + .02 * k), hd, .4 + 2.4 * u, 1).Q(.50, 1.7, .14, R.blood); w.u.uBox.value.set(0, 0, .06, 0); w.t(t, clamp01(k * 1.5)).P(r * .985, hd + .04, .3 + 1.5 * u, 1).Q(.075, 2.3, .14, R.steel); p.mesh.visible = q.mesh.visible = k < 1; w.mesh.visible = k < .7;
      g.t(t, smooth(.6, 1.8, t)).P(r * .97, H, clamp01((t - .05) / SWEEP), R.blood).Q(.30, 1.7);
      for (const N = 44; i0 < u * N; i0++) { const A = B - H + 2 * H * i0 / N, C = Math.cos(A), S = Math.sin(A), d = r * rr(.45, .92), X = c.x + C * d, Z = c.z + S * d, Y = fx.h(X, Z); fx.glow.put(T.dash, 0, X, Y + rr(.6, 3.6), Z, C * 26 - S * 26, rr(-1, 4), S * 26 + C * 26, rr(1.1, 1.9)); fx.soft.put(i0 % 3 ? M.big : M.ink, .01, X, Y + .8, Z, C * rr(9, 16) - S * 6, rr(2, 7), S * rr(9, 16) + C * 6, rr(.6, 1)); if (i0 % 2) clods(fx, X, Z, .8, 3, 9, 7, 15, 1.3); if (i0 % 3 === 0) { fx.debris(X, Y + 1.6, Z, C, S, 1.3); fx.bleed(X, Y + 1.8, Z, C, S, 4); } }
    });
  });
};
SND.banghwa = [['chain', .8], ['roar-wave', .6], ['blade-sweep', 1.1, .30], ['cleave-big', 1, .32], ['slam', .8, .34]];
