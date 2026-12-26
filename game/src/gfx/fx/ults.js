// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 강화한 넷째 무장기(R)의 짙은 그림. 저마다 제 물건(불길, 바위, 말, 배, 꽃)이 더 크고 많아지고, 이어서 치는 물결(c.echo 1, 2)이 갈수록 크고, 둘레의 병사와 땅이 그 빛을 받는다.
//   rich(fx, c, base, id)   무장기가 터질 때. c는 skills.js와 같고 c.stage는 늘 2, base는 강화하지 않은 그림(그대로 부르거나 크기를 바꿔 부른다)
//   MORE[사건][id](fx, e)   사건마다의 그림(도약, 내려앉기, 오가기, 한 방, 돌면서 베기, 부르기, 쏟아 붓기) 위에 덧그리는 것
//   dragon(fx, x, z, dx, dz, {…})  길을 따라 나는 용. tiger(fx, x, z, dx, dz, {…})  덮치는 호랑이. pool 땅의 빛, blaze 솟구치는 기둥
import { F, R, TAU, V4, rnd, rr, rs, clamp01, smooth, easeOut } from './core.js';
import { like } from './bits.js';
import { G } from './matter.js';
import { BIG } from './solids.js';
import { RAD, CHEST, kit, paint, rowOfId, side, ringDust, clods, sparks, embers, blast, geyser, fling, span, push, cut, slam, tintOf } from './moves.js';
import { ringAt, foeAt, meAt, glyph } from './states.js';
import { bigStar } from './skills.js';
import { flags, shock, cheer, riseB } from './kits-b.js';
import { MC, petals, feathers, rays, bloom, claws } from './kits-c.js';
import { pics as DRAKE } from './azure.js';

export function define(P) {
  const pic = { uniforms: () => ({ uMap: { value: null }, uPath: { value: V4() }, uWave: { value: V4(0, 0, 12, 1) } }) };
  // 솟구치는 기둥 여럿(불, 물보라, 피어오르는 기운). uP=(둘레의 반지름, 키, 수, 색띠) uQ=(하나가 서 있는 시간, 차례 사이의 늦음, 반폭, 처음 각) uBox=(안쪽 고리로 갈마드는 정도 0~1, 속의 희기, 뿌리의 퍼짐)
  P.surf('u-blaze', /* glsl */`vec3 surf(vec2 uv,float i){ float h=h11(i*5.3+uSeed*19.),h2=h11(i*9.1+uSeed*7.),t=uAge-i*uQ.y,k=t/(uQ.x*(.85+.3*h)); K=step(0.,t)*step(k,1.)*step(i,uP.z-.5)*(1.+sat(k)); float up=1.-pow(1.-sat(t/.16),3.),R1=uP.x*mix(1.,mod(i,2.)<.5?1.:.52,uBox.x)*(.94+.12*h),a=uQ.w+i/uP.z*TAU+(h2-.5)*.25,H=uP.y*(.78+.44*h)*up*(1.-.55*smoothstep(.15,.95,sin(a))); vec3 r=normalize(vec3(uCamR.x,0.,uCamR.z)); UV=uv; return W(cos(a)*R1,-.2,sin(a)*R1)+r*(uv.x*2.-1.)*uQ.z*1.7*(.85+.3*h2)+upv()*uv.y*1.12*H; }`,
  /* glsl */`void main(){ float k=sat(vK-1.),t=uAge*1.5+vI*3.7,y=vUv.y*1.12,x=(vUv.x*2.-1.)*1.7,n=texture(uNoise,vec2(x*.16+vI*.31,y*.42-t*.62)).r,n2=texture(uNoise,vec2(x*.52+vI*.7,y*.95-t*1.35)).g,g=texture(uNoise,vec2(x*.9+vI,y*.22-t*.8)).a; x+=(n-.5)*1.5*y+sin(y*5.-t*4.)*.12*y;
      float w=mix(1.10+.45*uBox.z,.60,smoothstep(0.,.22,y))*(1.-.42*y)*(.55+.45*smoothstep(0.,.12,k)),d=abs(x)/w+(n2-.5)*.75+(g-.5)*.35+smoothstep(.55,1.10,y+(n-.5)*.5)*1.05+smoothstep(.62,1.,k)*1.1*(.4+.6*y),b=smoothstep(1.02,.90,d),q=steps(1.02-.72*d+(n2-.5)*.22-.10*y,6.,.42); vec3 c=ramp(uP.w,q); c=mix(c,ramp(uP.w,.09),smoothstep(.80,.96,d)*.8); c=mix(c,vec3(1.1),smoothstep(.34,.10,d)*uBox.y); put(c,b*smoothstep(.01,.085,y-.075*x*x+(n2-.5)*.09+(g-.5)*.05)*(1.-uOut)*uAlpha,.16+.18*smoothstep(.5,.1,d),vFog); }`, { order: 43, seg: [8, 10], inst: 14, n: 9, pull: .7 });
  // 땅에 뻗치는 붓 획과 그 빛: 병사들의 발밑이 환해진다. uP=(반지름, 색띠, 뻗은 정도 0~1, 짙기) uQ=(빛, 휘돌림, 속이 빈 정도)
  P.decal('u-rays', /* glsl */`void main(){ float r=length(vP)/uP.x; if(r>1.) discard; float a=(atan(vP.y,vP.x)+uQ.y*r*r)/TAU,st=texture(uNoise,vec2(a*3.,r*.12+uSeed)).a*.70+texture(uNoise,vec2(a*8.,r*.22+uSeed*2.)).g*.30,rc=uP.z*(.66+.52*texture(uNoise,vec2(a*8.,uSeed)).r),k=1.-uOut,b=smoothstep(.44,.72,st)*smoothstep(rc,rc-.22,r)*smoothstep(uQ.z,uQ.z+.10,r)*fray(st*.5+.5*texture(uNoise,vXZ*.09).r,uOut);
      lay(ramp(uP.y,.05),b*.26*uP.w); lay(ramp(uP.y,steps(.36+.40*(1.-r)+(st-.5)*.8,5.,.45)),b*smoothstep(.50,.80,st)*(.62-.40*r)*uP.w); L+=ramp(uP.y,.62)*(smoothstep(1.,.05,r)*.20+b*.12*(1.-r))*uQ.x*k*k; show(uAlpha,vFog); }`, { order: 12, seg: [24, 24], n: 4 });
  // 땅에서 솟은 회오리 하나: 밑은 좁고 위로 벌어진다. uP=(위쪽 반지름, 키, 도는 빠르기, 색띠) uQ=(솟은 정도 0~1, 비틀거리는 폭, 속의 희기)
  P.surf('u-twist', /* glsl */`vec3 surf(vec2 uv,float i){ float h=uv.y,R1=uP.x*(.24+.76*pow(h,1.3))*(1.+.12*sin(h*9.-uAge*uP.z*.8+uSeed*9.)),a=uv.x*TAU; vec2 o=vec2(sin(h*3.1-uAge*3.7+uSeed*20.),cos(h*2.3-uAge*2.9+uSeed*11.))*uQ.y*h; UV=uv; K=1.; return W(o.x+cos(a)*R1,uP.y*h*uQ.x-.1,o.y+sin(a)*R1); }`,
  /* glsl */`void main(){ float y=vUv.y,a=vUv.x-uAge*uP.z*.16,q=y*uP.y*.20,n=texture(uNoise,vec2(q*.62+a,q*.16+uSeed)).r,m=texture(uNoise,vec2(q*1.5+a*2.,q*.30+uSeed)).g,s=texture(uNoise,vec2(q*.80+a+uSeed,q*.07-uAge*.05)).a,b=smoothstep(.40,.50,s*.62+n*.38+.10*(1.-y)-.20*smoothstep(.55,1.,y)); vec3 c=ramp(uP.w,steps(.26+.62*s+.30*(n-.5)-.10*y,6.,.42));
      c=mix(c,ramp(uP.w,.07),smoothstep(.50,.42,s)*.6); c=mix(c,vec3(1.1),smoothstep(.62,.78,m)*uQ.z); put(c,b*smoothstep(0.,.04,y)*smoothstep(1.,.84,y+(n-.5)*.35)*fray(n,uOut*1.1)*uAlpha,.16+.20*smoothstep(.6,.8,m),vFog); }`, { order: 42, seg: [26, 12], n: 5, pull: .6 });
  // 하늘에서 내리꽂히는 큰 깃발. uP=(깃대 높이, 땅에서 떠 있는 높이, 천의 폭, 천의 높이) uQ=(펄럭임, 떨어질 때 천이 들리는 높이) uMap 글자
  P.surf('u-ban', /* glsl */`vec3 surf(vec2 uv,float i){ vec3 r=normalize(vec3(uCamR.x,0.,uCamR.z)),f=vec3(-r.z,0.,r.x),b=W(0.,uP.y,0.),u=vec3(0.,1.10,0.); float H=uP.x,x=uv.x,y=uv.y; UV=uv; K=1.; float w=(sin(x*4.4-uAge*7.+y*1.4)*.62+sin(x*9.-uAge*11.+y*2.)*.2)*x*uQ.x; return i<.5?b+r*(x-.5)*.80+u*(y*(H+2.1)-.8):b+r*(.12+x*uP.z*(1.-.06*abs(w)))+u*(H-.35-(1.-y)*uP.w-x*x*.8+w*.32+uQ.y*x*x)+f*w; }`,
  /* glsl */`void main(){ vec2 u=vUv; vec3 c; if(vI<.5){ float X=(u.x-.5)*.80,s=abs(X),Y=u.y*(uP.x+2.1)-.8,H=uP.x,tp=(Y-H+.1)/1.35,m=(Y-H+.1)/.42; float hw=tp>0.?.30*pow(max(sin(PI*pow(sat(tp),.62)),0.),.9):.13; if(tp>0.&&tp<.16) hw=max(hw,.24); if(s>hw||tp>1.) discard; c=tp>.16?ramp(13.,X<0.?.62:.94):tp>0.?ramp(3.,.72-.3*X):ramp(6.,.20+.34*smoothstep(.14,-.10,X)); if(tp<=0.) c=mix(c,ramp(3.,.66-X),step(abs(fract(Y*.36)-.5),.055)); if(s>hw-.045) c=INK; put(c*mix(vec3(1.),day(),.45),fray(.5,uOut)*uAlpha,0.,vFog); return; }
      float t=u.x*4.4-uAge*7.+u.y*1.4,w=cos(t)*u.x*uQ.x,sh=.5+.5*w,n=fbm(u*vec2(1.1,.8)+uSeed),g=texture(uNoise,u*vec2(.22,1.6)+uSeed).a,tooth=abs(fract(u.y*5.)-.5)*2.,xe=1.-.10*tooth,yb=.075*(1.-abs(fract(u.x*7.)-.5)*2.),ed=min(min((u.y-yb)*uP.w,(1.-u.y)*uP.w),(xe-u.x)*uP.z); if(ed<0.) discard;
      c=ramp(1.,steps(.13+.25*sh+(n-.5)*.16+(g-.5)*.08,6.,.45)); float cl=smoothstep(.60,.66,texture(uNoise,u*vec2(.62,.50)+uSeed*3.).r); c=mix(c,ramp(1.,.46+.22*sh),cl*.45); c=mix(c,ramp(3.,steps(.40+.42*sh+.2*(g-.5),5.,.5)),smoothstep(.50,.46,ed)); c=mix(c,ramp(12.,.70+.28*sh),smoothstep(.66,.63,ed)*smoothstep(.52,.55,ed)); c=mix(c,INK,smoothstep(.085,.05,ed)); c=mix(c,INK*1.3,smoothstep(.035,.012,abs(ed-.50))*.8);
      vec2 q=vec2((u.x-.455)*uP.z,(u.y-.53)*uP.w)/(min(uP.z,uP.w)*.80)+.5; float gl=(min(q.x,q.y)<0.||max(q.x,q.y)>1.)?0.:texture(uMap,q).r,sd=(min(q.x,q.y)<.03||max(q.x,q.y)>.97)?0.:texture(uMap,q+vec2(-.022,.026)).r,dry=texture(uNoise,u*vec2(.6,.26)+uSeed).a; c=mix(c,INK,smoothstep(.3,.6,sd)*.75); c=mix(c,ramp(12.,.82+.18*sh),smoothstep(.35,.6,gl)*smoothstep(.02,.24,dry+.10)); put(c*mix(vec3(1.),day(),.45),fray(n,uOut)*uAlpha,.03,vFog); }`, { order: 40, seg: [30, 8], inst: 2, n: 2, pull: 1.1, uniforms: () => ({ uMap: { value: null } }) });
  // 둘레를 도는 긴 비단 한 폭. uP=(선두가 온 거리, 길이, 폭, 색띠) uQ=(도는 반지름, 높이, 안팎으로 넘실거리는 폭, 처음 각) uBox=(도는 쪽 ±1, 위아래로 넘실거리는 폭, 처음 굽이)
  P.surf('u-silk', /* glsl */`vec3 at(float s){ float d=uP.x-s*uP.y,a=uQ.w+uBox.x*d/uQ.x,q=uQ.x+sin(d*.52+uBox.z)*uQ.z*(.4+.6*s); return W(cos(a)*q,uQ.y+sin(d*.40-uAge*2.+uBox.z*1.7)*uBox.y*(.35+.65*s),sin(a)*q); }
    vec3 surf(vec2 uv,float i){ float s=uv.x,f=sin(s*13.-uAge*6.+uBox.z); vec3 a=at(s),b=at(s+.012),t=normalize(a-b),r=normalize(vec3(-t.z,0.,t.x)),n=normalize(upv()*(1.+.25*f)+r*(.75*f)); UV=uv; K=smoothstep(0.,2.,uP.x-s*uP.y)*(1.+.999*sat(.5+.5*f)); return a+n*(uv.y-.5)*uP.z*(.42+.58*smoothstep(0.,.18,s))*(1.-.35*s); }`,
  /* glsl */`void main(){ float s=vUv.x,v=vUv.y*2.-1.,a=abs(v),f=sat(vK-1.),g=texture(uNoise,vec2(s*2.2+uSeed,v*.22)).a; if(vK<.05||s>1.-.05*(1.-a)-.02*sin(v*9.)) discard; vec3 c=ramp(uP.w,steps(.40+.40*f+.22*(g-.5)+.10*v,5.,.5)); c=mix(c,ramp(uP.w,.96),smoothstep(.80,.95,f)*.45); c=mix(c,ramp(3.,steps(.50+.34*f,4.,.5)),smoothstep(.70,.75,a)); c=mix(c,INK*1.3,smoothstep(.06,.02,abs(a-.72))*.65); c=mix(c,INK,smoothstep(.90,.98,a)*.9);
      put(c*mix(vec3(1.),day(),.3),smoothstep(1.03,.97,a)*smoothstep(.0,.25,min(vK,1.))*fray(g,uOut*1.1)*uAlpha,.05,vFog); }`, { order: 41, seg: [46, 1], n: 4, pull: .6 });
}

// ───────── 함께 쓰는 손놀림
// 둘레의 병사와 땅을 비추는 빛(battleview.js가 fx.lamp에 glow.js를 이어 둔다)
export const lamp = (fx, row, x, y, z, r = 26, k = .6, dur = .8) => { const c = tintOf(row); fx.lamp?.add([c[0], c[1], c[2]], x, y, z, { r, k, dur }); };
const hold = (fx, row, x, y, z, r, k) => { const c = tintOf(row); fx.lamp?.keep('ult', x, y, z, r, k, [c[0], c[1], c[2]]); };
export function pool(fx, x, z, r, row, { life = 1.1, light = .8, dark = 1, turn = .5, hollow = .06, wait = 0, grow = .28 } = {}) { fx.later(wait, () => { const p = fx.piece('u-rays').at(x, z, 1, 0, 0, 0, r, r); fx.run([p], life, t => p.t(t, smooth(life * .4, life, t)).P(r, row, easeOut(t / grow, 2.4) * 1.12, dark).Q(light * (1.4 - .4 * clamp01(t / .2)), turn, hollow)); lamp(fx, row, x, fx.h(x, z) + 5, z, r * 1.25, light * .62, life * .8); }); }
export function blaze(fx, x, z, r, h, n, row, { stay = .8, gap = .05, wide = 1.5, a0 = Math.PI / 2 + Math.PI / n, inner = 0, core = .5, foot = .6, wait = 0, alpha = 1, dust = true } = {}) {
  fx.later(wait, () => { const p = fx.piece('u-blaze').at(x, z, 1, 0), T = stay * 1.15 + gap * n; p.u.uAlpha.value = alpha; p.u.uBox.value.set(inner, core, foot, 0); fx.run([p], T, t => p.t(t, 0).P(r, h, n, row).Q(stay, gap, wide, a0)); const K = paint(row); for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU, q = r * (inner && i % 2 ? .52 : 1), X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q, Y = fx.h(X, Z), t = i * gap; if (dust) { fx.soft.puff(5, G.puff, t, X, Y + .4, Z, wide * .6, 7, .8, 3.4, .85); clods(fx, X, Z, wide * .5, 3, 6, 5, 11, 1, t); } fx.low.put(G.soot, t, X, 0, Z, 0, 0, 0, wide * .8); for (let k = 0; k < 6; k++) fx.fire.put(row === R.fire ? G.ember : K.mote, t + rnd() * stay * .6, X + rs(wide * .7), Y + rr(.4, h * .5), Z + rs(wide * .5), rs(2.4), rr(4, 11), rs(2), rr(.7, 1.4)); } });
}
// 나는 용. v 빠르기, T 나는 시간, R이 0이면 곧게, 아니면 (x, z) 둘레를 a0에서 hand 쪽으로 돈다. bits(X, Y, Z, dx, dz, s)는 몸에서 떨어지는 것(s 0 머리 → 1 꼬리)
export function dragon(fx, x, z, dx, dz, { row = R.jade, w = 1.25, L = 27, v = 42, T = 1, R: Q = 0, a0 = 0, hand = 1, off = 0, h = 6.5, slope = 0, amp = 2.4, lift = .9, wave = 17, shrink = 0, dip = 0, wait = 0, out = .42, alpha = 1, glow = .7, bits, rate = 60, at, which = rnd() < .5 ? 0 : 1 } = {}) {
  if (!DRAKE.head || !DRAKE.body) return; const way = d => { const u = d / wave * TAU, am = smooth(0, wave * .6, d), s = Math.sin(u) * amp * am, y = Math.max(.9, h + slope * d + Math.sin(u * 1.31 + 1.1) * lift * am); if (!Q) return [d, off + s, y]; const q = Math.max(1.6, Q - shrink * d) + s, a = a0 + hand * d / Q; return [Math.cos(a) * q, Math.sin(a) * q, Math.max(.9, y - dip * Math.sin(a))]; };
  fx.later(wait, () => {
    const p = fx.piece('drake'), u = p.u, g = w * .48, c = { x, z, dx, dz }, V = d => { const [f, s, y] = way(Math.max(0, d)), [X, Z] = side(c, f, s); return [X, y + fx.h(X, Z), Z]; }; u.uMap.value = DRAKE.head; u.uBody.value = DRAKE.body; u.uPath.value.set(off, 0, slope, dip); u.uRing.value.set(Q, a0, hand, shrink); u.uWave.value.set(amp, lift, wave, 1); let m = 0;
    fx.run([p], T + out, (t, dt) => {
      const o = at?.(t); if (o) { c.x = o.x; c.z = o.z; } const D = v * Math.min(t, T + out * .5); p.at(c.x, c.z, dx, dz).t(t, smooth(T, T + out, t)).P(D, L, 1.8, row).Q(h, 0, g, .9); u.uBox.value.set(-.70 + .85 * smooth(.05, .30, t) + .10 * Math.sin(t * 13), which, t * 11, row === R.jade ? .12 : .94); u.uAlpha.value = alpha * smooth(0, .06, t); const H = V(D); if (t < T) hold(fx, row, H[0], H[1] - 1, H[2], 20, glow); if (dt <= 0 || t > T + out * .6) return;
      for (m += dt * rate; m >= 1; m--) { const s = rnd() * .85, d = D - s * L; if (d < 0) continue; const A = V(d), C = V(d + .5), l = Math.hypot(C[0] - A[0], C[2] - A[2]) || 1; bits ? bits(A[0], A[1], A[2], (C[0] - A[0]) / l, (C[2] - A[2]) / l, s) : fx.glow.put(paint(row).dash, 0, A[0] + rs(1), A[1] + rs(1), A[2] + rs(1), (C[0] - A[0]) / l * 16, rs(2), (C[2] - A[2]) / l * 16, rr(.7, 1.2)); }
    });
  });
}
// 덮치는 호랑이. from에서 to까지(m, 앞으로) arch만큼 솟았다가 내려앉으며 흩어진다. at()이 있으면 그 자리를 따라간다
export function tiger(fx, x, z, dx, dz, { row = R.sun, tint = .14, H = 7, from = -13, to = 8, h0 = 5, h1 = 4.4, arch = 4.5, T = .5, stay = .10, out = .26, pic = 0, wait = 0, alpha = 1, p0 = .34, p1 = -.24, land = true, glow = .6, trail = true } = {}) {
  const q = fx.pic.tiger[pic % (fx.pic.tiger.length || 1)]; if (!q) return; const K = paint(row);
  fx.later(wait, () => {
    const p = fx.piece('beast').at(x, z, dx, dz, 0, 0, 1, 1), c = { x, z, dx, dz }, hh = H * q.a; p.u.uMap.value = q.t; p.u.uBox.value.set(0, 0, 1, 1); let done = false, m = 0;
    fx.run([p], T + stay + out, (t, dt) => {
      const u = clamp01(t / T), e = 1 - (1 - u) ** 1.35, X = from + (to - from) * e, y = h0 + (h1 - h0) * e + arch * 4 * e * (1 - e); p.u.uBox.value.set(0, 0, 1, 1); p.t(t, smooth(T + stay, T + stay + out, t)).P(X, H, hh, y).Q(p0 + (p1 - p0) * e, row, tint, 1); p.u.uAlpha.value = alpha * smooth(0, .06, t); const [A, B] = side(c, X, 0), Y = fx.h(A, B); if (t < T) hold(fx, row, A, Y + y, B, 18, glow);
      if (trail && t < T) for (m += dt * 70; m >= 1; m--) { const s = rnd(); fx.glow.put(K.dash, 0, A - dx * s * H * 1.6 + rs(1.6), Y + y + rs(hh), B - dz * s * H * 1.6 + rs(1.6), dx * rr(14, 34), rs(3), dz * rr(14, 34), rr(.7, 1.3)); if (rnd() < .4) fx.soft.put(MB.ink, 0, A - dx * s * H, Y + y + rs(hh * .8), B - dz * s * H, dx * 6 + rs(2), rs(2), dz * 6 + rs(2), rr(.5, .9)); }
      if (!done && t >= T * .94) { done = true; if (land) { const [a, b] = side(c, to + H * .55, 0); ringDust(fx, a, b, 1.4, 16, 13, G.puff, 1); clods(fx, a, b, 1.6, 10, 9, 5, 12, 1.2); fx.glow.put(K.burst, 0, a, fx.h(a, b) + 1.4, b, 0, 0, 0, 1.4); ringAt(fx, a, b, 9, 1, row, { life: .55 }); const g = fx.piece('kbClaws').at(a, b, dx, dz, 0, 0, 7, 4.4); fx.run([g], 2.4, s => g.t(s, smooth(1.4, 2.4, s)).P(6, 1.9, row, .9 * (1 - smooth(.2, 1.2, s))).Q(.09)); } }
    });
  });
}
const M_FLAME = like(G.flame, { s0: .9, s1: 1.7 });
const MB = {
  ink: like(G.puff, { row: R.smoke, lit: 1, v0: .16, v1: .34, alpha: .55, s0: 1.4, s1: 3.2, life: .6, lifeV: .2 }), bigPuff: like(G.puff, { s0: 2.8, s1: 5.6, life: 1.4, lifeV: .3, alpha: .62 }), foam: like(G.foam, { s0: 1.6, s1: 3.6 }),
};
// 달려가는 회오리. at(t)는 그때의 자리 [x, z]
export function twist(fx, at, { r = 2, h = 9, spin = 11, row = R.fire, T = 1, out = .5, wait = 0, white = .5, lean = .9 } = {}) {
  fx.later(wait, () => { const [x0, z0] = at(0), p = fx.piece('u-twist').at(x0, z0, 1, 0), K = paint(row); let m = 0; fx.run([p], T + out, (t, dt) => { const [x, z] = at(Math.min(t, T)), y = fx.h(x, z); p.at(x, z, 1, 0).t(t, smooth(T, T + out, t)).P(r, h, spin, row).Q(easeOut(clamp01(t / .22), 2), lean, white); if (dt > 0 && t < T) for (m += dt * 46; m >= 1; m--) { const a = rnd() * TAU, C = Math.cos(a), S = Math.sin(a); fx.fire.orbit(row === R.fire ? G.ember : K.mote, 0, x, y + rr(.3, h * .8), z, r * rr(.5, 1.1), .5, rr(4, 9), rr(.7, 1.2), a); if (rnd() < .5) fx.soft.put(G.puff, 0, x + C * r * .5, y + .4, z + S * r * .5, C * rr(5, 10), rr(.6, 2.4), S * rr(5, 10), rr(.5, .85)); } }); });
}
// 춤추는 비단: at()은 추는 사람의 자리
export function silk(fx, at, { r = 6, len = 16, wide = 1.5, h = 3.2, v = 30, T = 3, row = R.pink, a0 = 0, hand = 1, wait = 0, out = .5, wave = 1.0, lift = .8 } = {}) {
  fx.later(wait, () => { const [x0, z0] = at(), p = fx.piece('u-silk').at(x0, z0, 1, 0), ph = rnd() * TAU; fx.run([p], T + out, t => { const [x, z] = at(); p.at(x, z, 1, 0).t(t, smooth(T, T + out, t)).P(v * t, len, wide, row).Q(r, h, wave, a0); p.u.uBox.value.set(hand, lift, ph, 0); p.mesh.visible = t > .03; }); });
}
// 큰 깃발이 하늘에서 떨어져 땅에 박힌다. 천은 떨어지는 동안 위로 들렸다가 박히는 순간 크게 펄럭인다
export function ram(fx, x, z, ch, { H = 13, w = 6.6, h = 5.6, T = .15, stay = 1.7, out = .4, wait = 0, row = R.blue } = {}) {
  fx.later(wait, () => {
    const p = fx.piece('u-ban').at(x, z, 1, 0), K = paint(row), y = fx.h(x, z); p.u.uMap.value = glyph(ch); fx.run([p], T + stay + out, t => { const k = clamp01(t / T), s = Math.max(0, t - T), jolt = Math.exp(-s * 7); p.t(t, smooth(T + stay, T + stay + out, t)).P(H, t < T ? 26 * (1 - k ** 1.6) : -.35 + .28 * jolt * Math.cos(s * 46), w, h).Q(.85 + 1.5 * jolt, 5.5 * (t < T ? 1 : Math.exp(-s * 6) * Math.cos(s * 9))); });
    fx.later(T, () => { slam(fx, x, z, 7.5, K, { rock: 1.5, dust: 1.4, hot: .9, life: 3 }); slabs(fx, x, z, 2.4, 6, .95, 0, 1.5); fx.soft.puff(16, MB.bigPuff, 0, x, y + .5, z, 1, 13, .8, 3.4, 1); fx.glow.put(K.star, 0, x, y + 1.6, z + .4, 0, 0, 0, 1.9); fling(fx, K.dash, x, y + 1.5, z, 0, 1, 12, 20, 4, 16, 3, 1.2); });
  });
}
// 바위 판이 둘레로 젖혀지며 솟는 고리
export function slabs(fx, x, z, r, n, k = 1, wait = 0, stay = 1.7) { for (let i = 0; i < n; i++) { const a = (i + rs(.25)) / n * TAU, C = Math.cos(a), S = Math.sin(a), q = r * rr(.94, 1.06), X = x + C * q, Z = z + S * q, t = wait + rnd() * .05; fx.so.rise(i % 3 ? BIG.SLAB : BIG.SPIKE, t, X, fx.h(X, Z) - .2, Z, k * rr(1.2, 1.7), k * rr(1.3, 2.0), C, S, rr(.35, .7), stay * rr(.8, 1.15)); fx.soft.put(MB.bigPuff, t, X, fx.h(X, Z) + .6, Z, C * 6, rr(1, 3), S * 6, rr(.6, .9)); clods(fx, X, Z, .8, 3, 7, 6, 13, 1.2, t); } }

// 줄의 양옆으로 튀는 것: each(X, Y, Z, 바깥쪽 dx, dz, 온 거리 0~1)
function furrow(fx, c, each, { step = 1.2, v = c.k.v, L = c.k.L, w = c.k.w / 2, wait = 0 } = {}) { let d0 = 1; fx.run([], L / v + .06, t => { for (const D = Math.min(L, v * t); d0 < D; d0 += step) for (const s of [-1, 1]) { const [X, Z] = side(c, d0, s * w); each(X, fx.h(X, Z), Z, -c.dz * s, c.dx * s, d0 / L); } }, wait); }
// 줄의 끝에서 한 번 더 터진다
function finish(fx, c, r, T, { back = 5, rays: n = 14, hot = 1, light = .9, ...o } = {}) { fx.later(c.k.L / c.k.v, () => { const [X, Z] = side(c, c.k.L - back, 0), Y = fx.h(X, Z); slam(fx, X, Z, r, T, { rock: 1.6, dust: 1.4, hot, life: 2.6, ...o }); pool(fx, X, Z, r * 1.25, T.row, { life: 1.1, light }); fx.glow.put(T.star, 0, X, Y + 3, Z, 0, 0, 0, 2.8); fling(fx, T.dash, X, Y + 2, Z, c.dx, c.dz, n, 34, -1, 9, .9, 1.5); fling(fx, T.spark, X, Y + 2, Z, c.dx, c.dz, n * 1.6, 24, 2, 14, 1.2, 1.4); }); }
// 한 바퀴 도는 날. dir -1이면 거꾸로 돈다
export function whirl(fx, c, r, row, { dir = 1, n = 3, tail = 1.6, th = .46, h = 1.2, up = .28, T = .34, life = .52, spin = 15, shrink = .16, lag = .16, from = .25, wait = 0 } = {}) {
  fx.later(wait, () => { const p = fx.piece('blade').at(c.x, c.z, 1, 0), a0 = rnd() * TAU; fx.run([p], life + .42, t => { const u = clamp01(t / T), k = clamp01((t - life) / .42); p.u.uBox.value.set(0, shrink, lag, 0); p.t(t, k).P(r * (from + (1 - from) * u) * (1 + .05 * k), a0 + dir * t * spin * (1 - .45 * clamp01(t)), dir * tail, n).Q(th, h, up, row); p.mesh.visible = k < 1; }); });
}
// 둘레를 따라 잇달아 번쩍이는 칼빛
export function rim(fx, x, z, r, n, T, { wait = 0, step = .012, k = 1, out = 16, h = 2 } = {}) { const a0 = rnd() * TAU; for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU + rs(.1), C = Math.cos(a), S = Math.sin(a), q = r * rr(.86, 1.02), X = x + C * q, Z = z + S * q, Y = fx.h(X, Z), t = wait + i * step; fx.glow.put(T.star, t, X, Y + h, Z, 0, 0, 0, k * rr(.8, 1.3)); for (let j = 0; j < 3; j++) fx.glow.put(T.dash, t, X, Y + h + rs(1), Z, C * out * rr(.7, 1.3), rs(3), S * out * rr(.7, 1.3), k * rr(.8, 1.3)); } }

// ───────── 무장기마다. (fx, c, base) c.echo는 몇 번째 물결인지. 다음 물결까지는 고리와 부채꼴이 .5초, 줄이 .8초(battle)
const big = (c, k) => ({ ...c, k: { ...c.k, r: c.k.r * k } });
// 강화한 넷째 무장기가 더 내는 소리: [이름, 크기, 터진 뒤 몇 초]. e는 줄의 끝에 닿는 때. 첫 울음은 준비할 때 이미 났으므로(battlesound.js) 뒤의 큰 순간에만 다시 운다
const say = (fx, x, L) => { for (const [n, g = 1, t = 0] of L || []) t > .01 ? fx.later(t, () => fx.say?.(n, g, x)) : fx.say?.(n, g, x); };
const SAY = {
  cheonha: c => c.echo > 1 && [['slam', .9], ['fire-burst', .5, .05], ['roar-wave', .6, .08]], cheongryong: c => c.echo && [['blade-sweep', .8, .12]],
  paewang: c => !c.echo && [['slam', .8, .48]], manin: c => c.echo && [['earth-crack', 1], ['roar-wave', .8, .05]],
  cheolgi: (c, e) => c.echo && [['cav-rush', .8, .1], ['slam', .7, e]], baekbo: (c, e) => c.echo > 1 && [['wind-slash', .8, .04], ['slam', .7, e]],
  geumswae: c => { const D = c.art.stun || 3; return [['chain', .9, D - .24], ['earth-crack', 1, D], ['gong', .6, D + .28]]; }, bulhwasal: c => [['arrow-great', .9, c.k.dur - .22], ['fire-burst', 1, c.k.dur + .1], ['slam', .7, c.k.dur + .12]],
  yeonhwan: c => [['fire-wave', .8, .4], ['fire-burst', .8, c.k.dur - .05]], jeokbyeok: c => [.7, .7 + (c.k.dur - 2.2) / 2.4, .7 + (c.k.dur - 2.2) / 1.2].map(t => ['fire-burst', .85, t]),
  indeok: () => [['bells', .5, .2], ['crowd-cheer', .8, .9]],
  samo: c => c.echo && [['cleave-big', .8], ['wind-slash', .8, .06]], cheolgap: () => [['horse-neigh', .7, .30]], jangang: c => c.echo && [['roar-wave', .8, .10]], dongnam: () => [['fire-burst', .7, .55], ['whirl', .7, .2]],
  yorae: c => { const t = (c.k.n - 1) * c.k.gap + .18; return [['lightning', 1, t], ['thunder-far', .8, t + .06]]; },
};
export const MORE = {}, ULT = {
};
Object.assign(ULT, {
  // 천하무쌍: 세 번의 칼, 갈수록 넓고 붉다. 마지막엔 네 겹의 날이 한꺼번에 돌고 땅이 뒤집힌다
  cheonha(fx, c, base) {
    const r = c.k.r, i = c.echo || 0, T = paint('blood'); if (!i) { base(big(c, .80)); pool(fx, c.x, c.z, r * .9, R.blood, { life: .8, light: .6 }); return; }
    if (i < 2) { base(big(c, .94)); whirl(fx, c, r, R.sun, { dir: -1, n: 2, tail: 2.9, h: 3.6, up: .4 }); pool(fx, c.x, c.z, r * 1.05, R.blood, { life: .9, light: .8, turn: -1.2 }); rim(fx, c.x, c.z, r * .9, 10, paint('sun'), { k: 1 }); return; }
    base(big(c, 1.08)); whirl(fx, c, r * .92, R.sun, { dir: -1, n: 3, tail: 1.2, h: 2.6, up: .30, life: .5 }); pool(fx, c.x, c.z, r * 1.3, R.blood, { life: 1.9, light: 1.25, turn: .2 }); clods(fx, c.x, c.z, r * .7, 26, 12, 7, 17, 1.4);
    slam(fx, c.x, c.z, r * .95, T, { rock: 1.8, dust: 1.5, hot: 1.3, life: 3.4 }); slabs(fx, c.x, c.z, r * .42, 9, 1.3, .03); whirl(fx, c, r * .62, R.blood, { dir: 1, n: 4, tail: .9, h: 3.4, up: .34, life: .5, T: .22, wait: .05 }); embers(fx, c.x, fx.h(c.x, c.z) + 1, c.z, 4, 40, 20, 6, 18, T.mote, 1.6); rim(fx, c.x, c.z, r * 1.05, 18, paint('sun'), { k: 1.3, out: 26 });
  },
  // 패왕의 호령: 큰 깃발 하나가 뒤에 내리꽂히고, 그 자리에서 두 번째 물결이 퍼진다. 령(令) 깃발이 겹으로 선다
  paewang(fx, c, base) {
    const r = c.k.r, i = c.echo || 0; if (!i) { base(big(c, .92)); pool(fx, c.x, c.z, r, R.blue, { life: 1, light: .7, turn: .3 }); fx.later(.5 - .17, () => { const o = fx.whereIs(c) || c; ram(fx, o.x - 1.4, o.z - 3.4, '覇'); }); return; }
    const p = shock(fx, c.x, c.z, 3, { base: .10, wide: .3, thin: 1 }), f = flags(fx, c.x, c.z, 'order'), a0 = rnd() * TAU, s = fx.piece('crack').at(c.x, c.z, 1, 0, 0, 0, r * 1.15, r * 1.15); fx.run([p, f, s], 3.3, t => { p.t(t).P(r * 1.12, 2.8, .62, R.night).Q(.12, 0, 5.0, 1.6); p.mesh.visible = t < 1; f.t(t, smooth(1.9, 2.4, t)).P(15.5, 7, 14, R.night).Q(.22, 2.5, 1.9, a0); f.mesh.visible = t < 2.45; s.t(t, smooth(1.2, 3, t)).P(r * 1.1, 0, R.blue, 1.4).Q(.25, .5); });
    pool(fx, c.x, c.z, r * 1.2, R.blue, { life: 1.9, light: 1.2, turn: .4 }); ringDust(fx, c.x, c.z, 3, 26, 22, G.puff, 1.3); rim(fx, c.x, c.z, r * .95, 16, paint('blue'), { k: 1.2 }); for (let j = 0; j < 3; j++) ringAt(fx, c.x, c.z, r * (1.1 - j * .25), 1.3 - j * .3, j % 2 ? R.steel : R.blue, { life: .8, wait: j * .09 });
  },
});
Object.assign(ULT, {
  // 철기돌파: 두 번째 떼는 붉은 갑옷의 선봉 일곱이 쐐기로 이끈다
  cheolgi(fx, c, base) {
    base(); const T = paint('sun'); if (!c.echo) { pool(fx, c.x, c.z, 13, R.sun, { life: .8, light: .5 }); return; } { const V = []; for (let i = 0; i < 7; i++) { const u = (i + 1) >> 1, o = (i % 2 ? 1 : -1) * u * c.k.w * .15, [X, Z] = side(c, 5 - u * 2.6, o); V.push([X, Z, c.k.L - 5 + u * 1.2, i ? 1.36 : 1.6]); } fx.ri.herd(0, V, c.dx, c.dz, c.k.v, R.blood, 2, -1); } finish(fx, c, 12, T);
    furrow(fx, c, (X, Y, Z, ox, oz) => { for (let i = 0; i < 2; i++) fx.soft.put(i ? MB.bigPuff : G.puff, rnd() * .04, X, Y + .6, Z, ox * rr(6, 15) + c.dx * 9, rr(1.5, 5), oz * rr(6, 15) + c.dz * 9, rr(.55, .9)); fx.glow.put(T.dash, 0, X, Y + rr(.8, 3.6), Z, c.dx * rr(30, 50) + ox * 8, rs(2), c.dz * rr(30, 50) + oz * 8, rr(.9, 1.5)); if (rnd() < .5) clods(fx, X, Z, .6, 2, 8, 5, 11, 1.2); });
  },
  // 백보천양: 셋째 화살은 해처럼 달아올라 버들잎을 휘말아 올리며 끝까지 꿰뚫는다
  baekbo(fx, c, base) {
    const { L, v } = c.k, i = c.echo || 0, T = paint('sun'), y = fx.h(c.x, c.z); base(); ringAt(fx, c.x, c.z, 6 + i * 3, .8 + i * .3, R.sun, { life: .5 }); if (i < 2) { pool(fx, c.x, c.z, 8 + i * 3, R.sun, { life: .6, light: .5 }); return; }
    pool(fx, c.x, c.z, 15, R.sun, { life: 1.1, light: 1 }); { const p = fx.piece('comet').at(c.x, c.z, c.dx, c.dz); p.u.uBox.value.set(1, 0, 0, 0); let l0 = 2; fx.run([p], L / v + .4, t => { const D = Math.min(L, v * t), k = clamp01((t - L / v) / .32); p.t(t, k).P(D + 2.4 + k * 5, 26, 2.5, R.fire).Q(0, 2.8, 0, .02); p.mesh.visible = k < 1; for (; l0 < D; l0 += .9) { const [X, Z] = side(c, l0, 0), Y = fx.h(X, Z); for (let i = 0; i < 2; i++) fx.soft.orbit(G.leaf, i * .05, X, Y + rr(1.6, 4), Z, rr(1.2, 3.4), 1.6, rr(5, 11), rr(.9, 1.4), rnd() * TAU); } }); } for (const [d, r] of [[12, 7], [30, 6], [50, 5.4], [72, 5]]) fx.later(d / v, () => { const [X, Z] = side(c, d, 0); fx.glow.put(T.burst, 0, X, CHEST + 1 + fx.h(X, Z), Z, 0, 0, 0, r * .30); fx.glow.put(T.star, 0, X, CHEST + 1 + fx.h(X, Z), Z, 0, 0, 0, r * .34); ringAt(fx, X, Z, r + 2, .8, R.sun, { life: .45 }); sparks(fx, T.spark, X, CHEST + 1 + fx.h(X, Z), Z, 12, 18, 2, 10, 1.3); }); furrow(fx, c, (X, Y, Z, ox, oz) => { fx.soft.put(G.puff, 0, X, Y + .5, Z, ox * rr(8, 16) + c.dx * 14, rr(1, 4), oz * rr(8, 16) + c.dz * 14, rr(.7, 1.1)); fx.glow.put(T.dash, 0, X, Y + rr(1, 4), Z, c.dx * 60 + ox * 6, rs(1), c.dz * 60 + oz * 6, rr(1, 1.6)); }, { step: 2 }); finish(fx, c, 12, T, { rays: 18 });
  },
});
Object.assign(ULT, {
  // 금쇄진: 금빛 사슬 고리가 땅에서 두 겹으로 돌고, 끝나는 순간 안으로 조여들어 잠기며 두 번 울린다
  geumswae(fx, c, base) {
    const x = c.ax, z = c.az, r = c.k.r, D = c.art.stun || 3, T = paint('gold'), y = fx.h(x, z); base(); pool(fx, x, z, r * 1.05, R.gold, { life: 1.4, light: .8, turn: .2 });
    const p = fx.piece('e-links').at(x, z, 1, 0, 0, 0, r * .84, r * .84), q = fx.piece('e-links').at(x, z, 1, 0, 0, 0, r * .52, r * .52), g = fx.piece('emblem').at(x, z, 1, 0, 0, 0, r * .36, r * .36); fx.run([p, q, g], D + .5, t => { const o = smooth(D, D + .5, t), h = .35 + .8 * smooth(D - 1.2, D, t); const z0 = easeOut(clamp01((t - D + .22) / .22), 2); p.t(t, o).P(r * (.74 - .44 * z0), .62 + .3 * z0, R.gold, clamp01(t / .5)).Q(.5, h); q.t(t, o).P(r * .44, .56, R.gold, clamp01((t - .15) / .5)).Q(-.8, h); g.t(t, o).P(r * .30, 8, R.gold, .10).Q(.4 + .5 * h, .80, 1); });
    let n = 0; fx.run([], D - .2, (t, dt) => { if (dt > 0) for (n += dt * 34; n >= 1; n--) { const a = rnd() * TAU, u = r * Math.sqrt(rnd()) * .9; fx.fire.put(T.mote, 0, x + Math.cos(a) * u, y + rr(.2, 1), z + Math.sin(a) * u, 0, rr(1.5, 4), 0, rr(.8, 1.4)); } });
    fx.later(D, () => { slam(fx, x, z, r * .9, T, { rock: 2, dust: 1.6, hot: 1.3, life: 3.2 }); slabs(fx, x, z, r * .45, 9, 1.5, .02, 1.9); pool(fx, x, z, r * 1.2, R.gold, { life: 1.7, light: 1.2, turn: .1 }); rim(fx, x, z, r * .95, 16, T, { k: 1.3 }); });
    fx.later(D + .28, () => { for (let j = 0; j < 2; j++) ringAt(fx, x, z, r * (1.25 - j * .3), 1.6 - j * .4, j ? R.pale : R.gold, { life: .8, wait: j * .08 }); blaze(fx, x, z, r * .94, 8, 10, R.gold, { stay: .7, gap: .02, wide: 1.6, core: .7 }); ringDust(fx, x, z, r * .5, 26, 18, MB.bigPuff, .9); });
  },
  // 불화살비: 쏟아지던 끝에 기둥만 한 불화살 한 대가 한가운데로 내리꽂힌다
  bulhwasal(fx, c, base) {
    const x = c.ax, z = c.az, { r, dur } = c.k, T = paint('fire'); base(); pool(fx, x, z, r, R.fire, { life: 1.6, light: .8 });
    { const s = c.team ? 1 : -1, y = fx.h(x, z), X = x + s * 26, Z = z - 7, p = fx.piece('kaJav'), W = .34; p.u.uPlace.value.set(X, Z, x, z); let m = 0; fx.run([p], W + 1.5, (t, dt) => { const k = Math.min(1, t / W); p.t(t, smooth(W + .9, W + 1.5, t)).P(k, 12, .75, R.fire).Q(y + 34, y + .6, 0, 0); if (dt > 0) for (m += dt * (t < W ? 260 : 40); m >= 1; m--) { const u = Math.max(0, k - rnd() * .22), A = X + (x - X) * u, B = Z + (z - Z) * u, H = y + 34 - 33.4 * u; fx.fire.put(rnd() < .5 ? M_FLAME : G.ember, 0, A + rs(.5), H + rs(.6), B + rs(.4), s * rr(1, 5), rr(0, 4), rs(2), rr(.7, 1.4)); } }, dur + .1 - W); }
    fx.later(dur + .1, () => { blast(fx, x, z, 6.5, 0); blaze(fx, x, z, r * .62, 12, 14, R.fire, { stay: 1.1, gap: .03, wide: 2.0, inner: .7 }); pool(fx, x, z, r * 1.15, R.fire, { life: 1.6, light: 1.2 }); slam(fx, x, z, r * .6, T, { rock: 1.2, dust: 1.2, hot: 1 }); for (let j = 0; j < 2; j++) ringAt(fx, x, z, r * (1.1 - j * .3), 1.5 - j * .4, R.fire, { life: .7, wait: j * .08 }); embers(fx, x, fx.h(x, z) + 1, z, 3, 40, 18, 6, 18, G.cinder, 1.4); });
  },
  // 연환계: 불이 둘레의 사슬을 타고 한 바퀴 돌며 말뚝마다 옮겨 붙는다
  yeonhwan(fx, c, base) {
    const x = c.ax, z = c.az, r = c.k.r, T1 = 2.0, a0 = -2.4, n = 14, D = c.k.dur; base(); pool(fx, x, z, r, R.fire, { life: 1.6, light: .7, wait: .3 });
    { const at = t => { const a = a0 + t / T1 * TAU; return [x + Math.cos(a) * r * .98, z + Math.sin(a) * r * .98]; }; twist(fx, at, { r: 1.7, h: 7, spin: 13, T: T1, wait: .40 }); }
    blaze(fx, x, z, r * .98, n, 9.5, R.fire, { stay: 1.0, gap: T1 / n, wide: 1.8, a0, wait: .40 }); fx.later(D - .05, () => { ringAt(fx, x, z, r * 1.15, 1.4, R.fire, { life: .7 }); blaze(fx, x, z, r * .5, 8, 11, R.fire, { stay: .8, gap: .02, wide: 1.9 }); pool(fx, x, z, r, R.fire, { life: 1.1, light: .9 }); embers(fx, x, fx.h(x, z) + 1, z, 8, 34, 16, 5, 15, G.cinder, 1.4); });
  },
  // 적벽대화: 불기둥이 차례로 솟고, 줄지어 선 배가 하나씩 터지며 무너진다
  jeokbyeok(fx, c, base) {
    const x = c.ax, z = c.az, { r, dur } = c.k, T = paint('fire'); base(); pool(fx, x, z, r * 1.1, R.fire, { life: 1.8, light: 1 });
    { const f = F.uCamF.value, l = Math.hypot(f.x, f.z) || 1; for (let i = 0; i < 9; i++) { const b = ((i + .5) / 9 - .5) * 4.1, A = f.x / l, B = f.z / l, C = Math.cos(b), S = Math.sin(b), X = x + (A * C - B * S) * r * .94, Z = z + (B * C + A * S) * r * .94; fx.later(2.1 + ((i * 4) % 9) * .16, () => { const y = fx.h(X, Z); blast(fx, X, Z, 3.0, 0, false); for (let j = 0; j < 9; j++) fx.soft.put(G.splinter, 0, X + rs(1.5), y + rr(2, 7), Z, rs(9), rr(5, 13), rs(7), rr(1, 1.8)); fx.fire.put(MC.bigFlame, .04, X, y, Z, 0, 0, 0, 1.4); say(fx, X, [['fire-burst', .4]]); }); } }
    for (let k = 0; k < 3; k++) { const w = .7 + k * (dur - 2.2) / 2.4, q = r * [.58, .86, .40][k], m = [7, 11, 6][k]; blaze(fx, x, z, q, m, [13, 12, 16][k], R.fire, { stay: 1.05, gap: .055, wide: 2.2, wait: w, a0: Math.PI / 2 + Math.PI / m + k * .2 }); fx.later(w, () => { ringAt(fx, x, z, q * 1.25, 1.3, R.fire, { life: .7 }); for (let j = 0; j < 3; j++) { const a = rnd() * TAU; blast(fx, x + Math.cos(a) * q, z + Math.sin(a) * q, 3.6, j * .08, false); } lamp(fx, R.fire, x, fx.h(x, z) + 6, z, r * 1.2, .8, .8); }); }
    fx.later(dur - .1, () => { slam(fx, x, z, r * .7, T, { crack: 0, rock: .8, dust: 1.4 }); embers(fx, x, fx.h(x, z) + 1, z, 10, 40, 16, 6, 18, G.cinder, 1.5); });
  },
  // 인덕의 깃발: 금빛 기둥이 서고, 우리 병사들 사이에도 작은 깃발이 선다
  indeok(fx, c, base) {
    const x = c.x, z = c.z, y = fx.h(x, z), T = paint('gold'), m = fx.middle(c.team); base(); pool(fx, x, z, 24, R.gold, { life: 2.2, light: 1, turn: .25 }); const p = fx.piece('shaft').at(x, z, 1, 0); fx.run([p], 2.8, t => p.t(t, clamp01((t - 1.9) / .9)).P(7.5, 24, .7, R.gold).Q(.7, .17 * smooth(0, .2, t)));
    for (let i = 0; i < 4; i++) ringAt(fx, x, z, 30, 1.2, i % 2 ? R.pale : R.gold, { life: 1.3, wait: .1 + i * .30, pow: 1.6, inner: .5 }); const f = flags(fx, m.x, m.z), a0 = rnd() * TAU; fx.run([f], 3.4, t => f.t(t, smooth(2.6, 3.4, t)).P(13.5, 5.6, 14, R.jade).Q(.4, 1.7, 1.7, a0)); for (let i = 0; i < 14; i++) { const a = a0 + i / 14 * TAU, X = m.x + Math.cos(a) * 13.5, Z = m.z + Math.sin(a) * 13.5; fx.soft.puff(3, G.puff, i * .02, X, fx.h(X, Z) + .3, Z, .4, 4, .6, 2.4, .7); fx.glow.put(T.star, .3 + i * .03, X, fx.h(X, Z) + 5.6, Z, 0, 0, 0, .8); }
    riseB(fx, c.team, T.mote, 60, 20, 1.5, 5); lamp(fx, R.gold, m.x, fx.h(m.x, m.z) + 6, m.z, 30, .7, 2.4);
  },
});
// 사건으로 움직이는 것: 터지는 순간에는 발밑의 빛만 깔고, 나머지는 MORE가 그린다
for (const id of ['samo', 'changrim', 'cheonbung', 'yuseong', 'gyeokryu', 'wolhamu', 'maengsu', 'cheolgap', 'dongnam', 'yorae', 'jangang']) ULT[id] = (fx, c, base) => base();      // 강화한 모습까지 kits-h.js가 다 그린다
for (const [id, row, r] of [['baekgi', R.blue, 13], ['chiljin', R.ice, 14], ['hochi', R.sun, 7], ['maenghahu', R.blood, 20], ['kkotbi', R.pink, 13], ['dungap', R.spirit, 14]]) ULT[id] = (fx, c, base) => { base(); pool(fx, c.x, c.z, r, row, { life: 1.1, light: .8, turn: .9 }); rim(fx, c.x, c.z, r * .8, 9, paint(row), { step: .02 }); };
// 만인지적: 한 번 더 갈라질 때 바위 고리가 두 겹으로 젖혀지고, 벼락같은 고함이 핏빛 고리로 번진다
ULT.manin = (fx, c, base) => {
  if (!c.echo) { base(); pool(fx, c.x, c.z, 12, R.blood, { life: .9, light: .8 }); return; } const x = c.x, z = c.z, r = c.k.r, T = paint('blood');
  slam(fx, x, z, r * 1.08, T, { rock: 2.4, dust: 1.8, hot: 1.5, life: 3.8 }); slabs(fx, x, z, r * .46, 7, 1.6, .02, 1.6); slabs(fx, x, z, r * .92, 13, 1.25, .10, 1.5); pool(fx, x, z, r * 1.3, R.blood, { life: 2, light: 1.4, turn: .1 }); rim(fx, x, z, r, 16, paint('sun'), { k: 1.3, out: 24 });
  for (let j = 0; j < 3; j++) ringAt(fx, x, z, r * (1.2 - j * .28), 1.8 - j * .4, j % 2 ? R.pale : R.blood, { life: .8, wait: j * .07 }); const p = shock(fx, x, z, 3, { base: .06, wide: .3 }); fx.run([p], .9, t => { p.t(t).P(r * 1.0, 2.8, .42, R.blood).Q(.10, 0, 5.4, 1.5); });
};
Object.assign(MORE, {
  // 둔갑천서: 회오리마다 속에서 번개가 친다
  storm: { dungap(fx, e) {
    const D = span(e), at = t => { const d = Math.min(e.L, e.v * Math.min(t, D)); return { x: e.x + e.dx * d, z: e.z + e.dz * d }; }; let n = .3 + rnd() * .5;
    fx.run([], D, (t, dt) => { if (dt <= 0 || (n -= dt) > 0) return; n = rr(.42, .8); const w = at(t), a = rnd() * TAU, X = w.x + Math.cos(a) * e.r * .6, Z = w.z + Math.sin(a) * e.r * .5, y = fx.h(X, Z); say(fx, X, [['lightning', .35]]); fx.bolts.strike(w.x + rs(2), y + 15, w.z - 1, X, y, Z, { w: .24, life: .28, jag: .14, branch: 3, row: R.bolt }); fx.glow.put(paint('bolt').star, 0, X, y + .8, Z, 0, 0, 0, 1.2); lamp(fx, R.bolt, X, y + 5, Z, 15, .6, .3); clods(fx, X, Z, .5, 4, 7, 5, 11, 1.1); });
  } },
  land: {
    // 만인지적: 첫 번째부터 땅이 붉게 달아오른다
    manin(fx, e) { pool(fx, e.x, e.z, (e.r || 13) * .95, R.blood, { life: 1, light: .9, turn: .1 }); },
    // 백기 야습: 밤빛 기병이 네 쪽에서 엇갈려 지나가고, 흰 깃이 흩날리는 속에 칼빛이 별처럼 번쩍인다
    baekgi(fx, e) {
      const r = e.r || 22, x = e.x, z = e.z, y = fx.h(x, z), T = paint('blue'), s = e.team ? -1 : 1; say(fx, x, [['blade-sweep', .8, .12]]); pool(fx, x, z, r * 1.2, R.blue, { life: 1.8, light: 1.2, turn: 2.2 }); whirl(fx, e, r * 1.08, R.night, { dir: -1, n: 4, tail: 1.5, h: 3.8, up: .4, life: .6 }); rim(fx, x, z, r, 22, T, { k: 1.4, out: 26, step: .02 }); feathers(fx, x, y + 4, z, r * .5, 46, 9); feathers(fx, x, y + 7, z, r * .8, 26, 4);
      for (let g = 0; g < 4; g++) { const a = .35 + g * TAU / 4 + (s < 0 ? Math.PI : 0), C = Math.cos(a), S = Math.sin(a), V = []; for (let j = 0; j < 4; j++) { const b = r * .96 - 1.5 - (j >> 1) * 3.6, o = (j % 2 ? 1 : -1) * 1.3; V.push([x - C * b - S * o, z - S * b + C * o, r * 1.7, rr(1.16, 1.28)]); } fx.ri.herd(.04 + g * .07, V, C, S, 46, R.night, 2, -1); } for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + rs(.2), q = r * rr(.45, .9), X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q; cut(fx, X, 2.4, Z, rr(7, 11), rr(.5, .8), rs(1.5), i % 3 ? R.ice : R.pale, { bend: rs(.3), life: .3, draw: .04, core: .9, wait: .10 + i * .035 }); }
    },
  },
  // 기병이 솟는 자리마다 밤빛 고리
  call: { baekgi(fx, e) { (e.at_ || []).forEach(([x, z], i) => { fx.later(.02 * i, () => { ringAt(fx, x, z, 3.6, .6, R.blue, { life: .6 }); fx.glow.put(paint('blue').star, 0, x, fx.h(x, z) + 3.4, z, 0, 0, 0, 1.1); if (i % 2 === 0) feathers(fx, x, fx.h(x, z) + 3, z, 1, 5, 5); }); }); } },
  // 칠진칠출: 마지막에 얼음빛 고리가 터지고 흰 용이 그 자리에서 하늘로 감아 오른다
  zig: { chiljin(fx, e) {
    const D = span(e), i = e.i || 0, last = i >= (e.n || 1) - 1, l = Math.hypot(e.tx - e.x, e.tz - e.z) || 1, dx = (e.tx - e.x) / l, dz = (e.tz - e.z) / l, T = paint('ice');
    if (!last) return; say(fx, e.tx, [['wind-slash', 1, D], ['dragon', .7, D + .06]]); fx.later(D, () => { const x = e.tx, z = e.tz, y = fx.h(x, z), r = 12; pool(fx, x, z, r * 1.2, R.ice, { life: 1.8, light: 1.2, turn: 1.2 }); slam(fx, x, z, r * .7, T, { rock: 1.2, dust: 1.3, hot: .8 }); for (let j = 0; j < 3; j++) ringAt(fx, x, z, r * (1.1 - j * .26), 1.6 - j * .4, j % 2 ? R.pale : R.ice, { life: .8, wait: j * .07 }); rim(fx, x, z, r * .9, 18, T, { k: 1.3, out: 24 }); sparks(fx, T.spark, x, y + 2, z, 30, 24, 3, 14, 1.4);
      dragon(fx, x, z, 1, 0, { row: R.steel, tint: .42, bright: .54, w: 1.4, L: 32, v: 64, T: 1.4, R: 9, a0: -.6, hand: 1, h: 4.5, slope: .10, dip: 2.5, amp: 1.2, lift: .7, wave: 18, out: .5 }); });
  } },
  // 호치 난투: 한 방마다 발톱 자국, 마지막은 바위 판이 두 겹으로 젖혀진다
  strike: { hochi(fx, e) {
    const n = e.n || 1, i = e.i || 0, last = i >= n - 1, f = foeAt(fx, e), [dx, dz] = push(e), T = paint('sun'), r = kit('hochi', 2, e.size).shape.r; if (!last) { if (i % 2) claws(fx, f, 6.5 + i * .25, .5, rs(.9) - .6, i % 4 === 1 ? 1 : -1, i % 4 === 1 ? R.sun : R.pale); clods(fx, f.x, f.z, 1, 3 + i * .5, 8, 5, 11, 1.1); return; }
    say(fx, f.x, [['earth-crack', .9, .02], ['tiger', .7, .06]]); pool(fx, f.x, f.z, r * 1.1, R.sun, { life: 1.9, light: 1.2, turn: .1 }); slam(fx, f.x, f.z, r, T, { rock: 2.2, dust: 1.7, hot: 1.3, life: 3.4 }); slabs(fx, f.x, f.z, r * .50, 9, 1.6, .02, 2.1); slabs(fx, f.x, f.z, r * .84, 13, 1.25, .10, 1.8); rim(fx, f.x, f.z, r * .94, 14, T, { k: 1.2, wait: .06 }); tiger(fx, f.x, f.z - 5, dx, dz, { row: R.sun, tint: .22, H: 9.5, from: -6, to: 6, h0: 9, h1: 5.4, arch: 3, T: .34, stay: .16, p0: .05, p1: -.5, land: false });
    for (let k = 0; k < 9; k++) { const a = rnd() * TAU, v = rr(8, 17), C = Math.cos(a), S = Math.sin(a); fx.so.hurl(k % 2 ? BIG.BOULDER : BIG.BOULDER2, 0, f.x + C * 3, fx.h(f.x, f.z) + 1.5, f.z + S * 3, C * v, rr(10, 18), S * v, rr(.5, 1), fx.h(f.x + C * 10, f.z + S * 10)); }
  } },
  // 맹하후 난무: 거꾸로 도는 핏빛 날이 한 겹 더 돌고 두 바퀴마다 땅이 번쩍인다. 끝에는 핏빛 기둥
  turn: { maenghahu(fx, e) {
    const w = fx.whereIs({ team: e.team, off: e.o }) || e, r = e.r || 21, i = e.i || 0, last = i >= (e.n || 1) - 1; whirl(fx, w, r * (.82 + .18 * (i % 2)), i % 2 ? R.sun : R.blood, { dir: i % 2 ? 1 : -1, n: 2, tail: 2.0, h: 3.6, up: .42, T: .18, life: .30, spin: 14 }); if (i % 2 === 0) pool(fx, w.x, w.z, r, R.blood, { life: .8, light: .6, turn: i % 4 ? -1.6 : 1.6 }); rim(fx, w.x, w.z, r * .9, 6, paint('blood'), { k: .9 });
    if (last) { const T = paint('blood'); say(fx, w.x, [['cleave-big', .9], ['slam', .7, .05]]); blaze(fx, w.x, w.z, r * .85, 9, 9.5, R.blood, { stay: .8, gap: .02, wide: 1.6 }); pool(fx, w.x, w.z, r * 1.35, R.blood, { life: 1.9, light: 1.3 }); slam(fx, w.x, w.z, r, T, { rock: 1.6, dust: 1.5, hot: 1.3 }); for (let j = 0; j < 9; j++) { const a = j / 9 * TAU + rs(.15), q = r * .56, X = w.x + Math.cos(a) * q, Z = w.z + Math.sin(a) * q; cut(fx, X, 2.6, Z, r * .72, 1.0, Math.atan2(-Math.sin(a) * .62, Math.cos(a)), j % 3 ? R.blood : R.sun, { bend: rs(.25), life: .42, draw: .05, core: .85, wait: j * .018 }); } }
  } },
  // 꽃비 화살: 물결마다 꽃의 고리가 앞으로 번지고, 끝에 큰 꽃 한 송이가 벌어진다
  wave: { kkotbi(fx, e) {
    const b = fx.states?.fan(e); if (!b) return; const w = meAt(fx, e), n = e.n || 18, i = e.i || 0, a0 = Math.atan2(b.dz, b.dx), H = b.a / 2 * RAD, g = i / n * 2 % 1, d = b.L * (.18 + .76 * g), T = paint('pink'); if (i % 3 === 0) { const m = 3 + Math.round(g * 4); for (let j = 0; j < m; j++) { const a = a0 + H * .9 * ((j + .5) / m * 2 - 1), X = w.x + Math.cos(a) * d, Z = w.z + Math.sin(a) * d; bloom(fx, X, Z, 3.4 + g * 1.6, { flat: true, life: 1.4, open: .2, wait: j * .02 }); fx.glow.put(T.star, j * .02, X, fx.h(X, Z) + 1.6, Z, 0, 0, 0, 1.2); petals(fx, X, fx.h(X, Z) + 1, Z, 6, 9, 1.2); } }
    if (i === n - 1) { say(fx, w.x, [['bells', .6]]); const X = w.x + b.dx * b.L * .55, Z = w.z + b.dz * b.L * .55; bloom(fx, X, Z, b.L * .25, { flat: true, life: 1.5, open: .16, alpha: .6 }); pool(fx, X, Z, 26, R.pink, { life: 1.5, light: 1, turn: .8 }); petals(fx, X, fx.h(X, Z) + 3, Z, 60, 26, 1.4); for (let j = 0; j < 2; j++) ringAt(fx, X, Z, 25 - j * 8, 1.4, j ? R.pale : R.pink, { life: .8, wait: j * .08 }); }
  } },
});

export function rich(fx, c, base, id) {
  say(fx, c.ax, SAY[id]?.(c, c.k.L / c.k.v)); const u = ULT[id]; if (u) { u(fx, c, (q = c) => base(fx, q, id)); return; } base(fx, c, id);
  const T = paint(rowOfId(id)), k = c.k, far = k.k === 'rain' || k.k === 'field' || k.k === 'leap' || k.k === 'device', x = far ? c.ax : c.x, z = far ? c.az : c.z, r = k.r || k.w || 12; pool(fx, x, z, r * 1.1, T.row);
}
