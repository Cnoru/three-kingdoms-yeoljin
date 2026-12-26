// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 무장기의 그림 라: 몸과 땅으로 하는 것. 칼(투지) 창(도발) 방패(목책, 금쇄진) 힘(길 열기) 기마(가르기) 장수, 그리고 갑옷 벗기, 소 끌기, 쇠사슬 낚기, 화룡진.
//   CAST[id](fx, c)      준비 동작이 끝난 때. 그림이 뒤따르는 사건(taunt wall call …)에 있으면 비워 둔다
//   ON[사건][id](fx, e)  states.js의 바탕 대신 그릴 것. e.x와 e.tx는 세계 좌표
//   HITS SND SND_AT define   kits-b.js와 같다
import * as THREE from 'three';
import { F, R, TAU, rnd, rr, rs, easeOut, clamp01, smooth } from './core.js';
import { CELL, like, STAND } from './bits.js';
import { G } from './matter.js';
import { PIECE, TIMBER, BIG } from './solids.js';
import { RAD, CHEST, paint, side, ringDust, clods, sparks, embers, blast, fling, spot, span, lean, cut, chop, slam } from './moves.js';
import { fly } from './flight.js';
import { ringAt, meAt, foeAt, flash, sign, glyph } from './states.js';
import { shock, auraB, spray } from './kits-b.js';
import { inkCut } from './kits-c.js';

const tone = (g, row, o) => like(g, { row, lit: 0, ...o });
const back = t => { const e = clamp01(t) - 1; return 1 + 2.4 * e * e * e + 1.4 * e * e; };      // 살짝 넘쳤다가 멎는다
const M = {
  tongue: tone(G.shine, R.blood, { cell: CELL.tongue, vary: 2, asp: .55, s0: 1.7, s1: 3.2, life: .6, v0: .78, v1: .46, alpha: .92, add: .12 }), rage: tone(G.shine, R.blood, { cell: CELL.tongue, vary: 2, asp: .62, s0: .95, s1: 1.25, life: .55, v0: .86, v1: .58, alpha: .95, add: .1, mode: STAND }),
  bigPuff: like(G.puff, { s0: 2.8, s1: 8.4, life: 1.5 }), bark: like(G.splinter, { v0: 1.05, s0: 1.9, s1: 1.7, life: 1.5 }), iron: like(G.chunk, { row: R.steel, v0: .58, s0: .66, s1: .58 }), sand: tone(G.dash, R.earth, { v0: .86, v1: .62, alpha: .85, add: .05, s0: .7, s1: .3 }),
};
// 문 여덟의 이름 휴생상두경사경개(休生傷杜景死驚開)를 한 판에
let names = null; function eight() {
  if (names) return names; const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'), t = names = new THREE.CanvasTexture(c), S = '休生傷杜景死驚開', draw = () => { g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#fff'; g.font = '104px "Yuji Boku", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 8; i++) g.fillText(S[i], 64 + i % 4 * 128, 68 + (i >> 2) * 128); t.needsUpdate = true; };
  t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; draw(); document.fonts?.load('104px "Yuji Boku"', S).then(draw).catch(() => { /* 글꼴이 없으면 바탕 글꼴로 */ }); return t;
}

export function define(P) {
  // 외침이나 분노가 터지는 꼴: 장수 뒤에서 사방으로 뻗친 붓 획. 가운데는 비어 있다. uP=(반지름, 획의 수, 펼친 정도 0~1, 색띠) uQ=(높이, 기울기, 속이 빈 정도)
  P.surf('d-shout', /* glsl */`vec3 surf(vec2 uv,float i){ UV=uv; vec2 q=rot((uv*2.-1.)*uP.x*1.06,uQ.y); return W(0.,uQ.x,0.)+uCamR*q.x+uCamU*q.y*.92; }`,
  /* glsl */`void main(){ vec2 p=(vUv*2.-1.)*1.06; float r=length(p),N=uP.y,a=atan(p.y,p.x)/TAU*N+uSeed*N,id=mod(floor(a),N),f=fract(a)-.5,h=h11(id*3.1+uSeed*7.),h2=h11(id*5.7+uSeed*3.),L=(.56+.44*h)*uP.z,g=texture(uNoise,vec2(r*1.1-uAge*.5,id*.37+f*.35)).a,g2=texture(uNoise,vec2(r*3.4,id*.19+f*1.3)).g,in0=uQ.z*(.30+.16*h2),k=(r-in0)/max(L-in0,.02); if(k<-.1||k>1.05) discard;
    float w=(.46-.12*h2)*pow(max(1.-k,0.),.62)*smoothstep(-.06,.20,k),e=abs(f+.10*sin(k*3.+h*6.)*k)/max(w,.004)+(g-.5)*.9+(g2-.5)*.35,al=smoothstep(1.05,.80,e)*fray(g*.6+g2*.4,sat(uOut*1.1)); vec3 c=ramp(uP.w,steps(.34+.52*(1.-e*.8)*(.5+.6*k)+(g2-.5)*.25,5.,.4)); c=mix(c,ramp(uP.w,.05),smoothstep(.62,.86,e)*.85); c=mix(c,ramp(uP.w,.95),smoothstep(.34,.10,e)*smoothstep(.5,.0,abs(k-.42))*.8); put(c,al*uAlpha,.10,vFog); }`, { order: 37, seg: [1, 1], n: 4, pull: -1.6 });
  // 갈라지는 흙: 길 양옆으로 말려 넘어가는 두 줄기의 흙 물결. uP=(선두, 물결의 길이, 길의 절반 폭, 높이) uQ=(뒤로 갈수록 벌어지는 폭, 빛의 색띠, 빛의 세기)
  P.surf('d-furrow', /* glsl */`vec3 surf(vec2 uv,float i){ float s=i<.5?1.:-1.,k=uv.x,v=uv.y,d=uP.x-k*min(uP.x+1.,uP.y),n=texture(uNoise,vec2(d*.050+s*.3,uSeed)).r,n2=texture(uNoise,vec2(d*.021-s*.2,uSeed+.4)).g,h=uP.w*smoothstep(-.02,.16,k)*pow(1.-k,.75)*(.50+.75*n+.35*n2)*(1.-.7*uOut),a=v*2.55; K=step(.3,uP.x)*step(-.5,d);
      float q=uP.z*smoothstep(0.,.14,k)+uQ.x*k+h*(.10+.52*(1.-cos(a))),y=h*sin(min(a,2.05)); UV=vec2(d*.11,v); return W(d,y-.12,s*q); }`,
  /* glsl */`void main(){ float v=vUv.y,g=texture(uNoise,vec2(vUv.x*.62+vI*.4,v*.20-uAge*.42)).a,g2=texture(uNoise,vec2(vUv.x*2.2,v*.5-uAge*.9)).g,e=v+(g-.5)*.62+(g2-.5)*.30,al=smoothstep(1.0,.84,e); vec3 c=soil(steps(.40+.42*v+(g-.5)*.34,5.,.5)); c=mix(c,soil(.12),smoothstep(.72,.88,e)*.70); float f=smoothstep(.10,.02,abs(e-.56)); c=mix(c,ramp(uQ.y,.90),f*uQ.z); put(c*mix(vec3(1.),day(),.55),al*fray(g*.6+g2*.4,uOut)*uAlpha,.10*f*uQ.z,vFog); }`, { order: 31, seg: [44, 7], inst: 2, n: 3, pull: .6 });
  // 말뚝 밑의 파인 흙. uP=(절반 길이, 절반 폭, 짙기, 벌어진 정도 0~1). 길이는 옆(y)으로 놓인다
  P.decal('d-strip', /* glsl */`void main(){ float n=fbm(vXZ*.16),m=texture(uNoise,vXZ*.31).a,y=abs(vP.y)/uP.x,x=abs(vP.x)/uP.y; if(y>uP.w*1.05) discard; float e=smoothstep(1.05,.45,x+(n-.5)*.9+(m-.5)*.4)*smoothstep(uP.w,uP.w-.06,y+(n-.5)*.05),k=uP.z*(1.-uOut); lay(soil(.10),e*.80*k); lay(soil(.62),smoothstep(.42,.60,m)*smoothstep(1.,.5,x+(n-.5)*.7)*e*.65*k); lay(soil(.02),smoothstep(.36,.10,x)*e*.55*k); show(fray(n,uOut)*uAlpha,vFog); }`, { order: 12, seg: [6, 34], n: 4 });
  // 금쇄진의 바닥: 여덟모 테와 문의 이름, 갈라진 여덟 칸. uP=(반지름, 색띠, 짙기, 그려진 정도 0~1) uQ=(빛, 이름의 밝기)
  P.decal('d-gates', /* glsl */`uniform sampler2D uMap; void main(){ float D=uP.x,r=length(vP); if(r>D*1.10) discard; float S=TAU/8.,an=atan(vP.y,vP.x)/S,id=mod(floor(an)+8.,8.),f=fract(an)-.5,n=fbm(vXZ*.09),g=texture(uNoise,vXZ*.13+uSeed).a,k=uP.z*(1.-uOut),oc=r*cos(f*S),tx=r*sin(f*S),on=uP.w;
      for(int i=0;i<2;i++){ float q=(i==0?.955:.60)*D*mix(1.12,1.,on),w=(i==0?.42:.26)+.010*D,d=(oc-q)/w; lay(ramp(uP.y,.05),smoothstep(2.,.8,abs(d)+(n-.5)*.6)*.62*k*on); lay(ramp(uP.y,.60+.30*g),brush(1.,tx*.05+id*.13+float(i)*.4,.5+d*.5)*k*on); }
      float sp=r*sin((.5-abs(f))*S),w2=.30+.006*D,in2=smoothstep(D*.60,D*.64,oc)*smoothstep(D*.95,D*.92,oc); lay(ramp(uP.y,.05),smoothstep(w2*1.9,w2*.8,sp)*in2*.55*k*on); lay(ramp(uP.y,.62+.25*g),brush(2.,r*.07+id*.2,.5+sp/w2*.45)*in2*k*on);
      vec2 q=vec2(tx,oc-D*.775)/(D*.115); if(max(abs(q.x),abs(q.y))<.98){ vec2 u=vec2((mod(id,4.)+.5+q.x*.5)/4.,1.-(floor(id/4.)+.5-q.y*.5)/2.); float c=texture(uMap,u).r,o=max(max(texture(uMap,u+vec2(.006,0.)).r,texture(uMap,u-vec2(.006,0.)).r),max(texture(uMap,u+vec2(0.,.012)).r,texture(uMap,u-vec2(0.,.012)).r)),e=smoothstep(id/8.,id/8.+.2,on*1.2)*smoothstep(.98,.90,max(abs(q.x),abs(q.y))); lay(INK*1.5,smoothstep(.15,.5,o)*.75*k*e); lay(ramp(3.,.66+.3*g),smoothstep(.35,.62,c)*k*e*uQ.y); L+=ramp(3.,.6)*c*e*k*uQ.x*.5; }
      L+=ramp(uP.y,.55)*smoothstep(D*.6,D*.96,oc)*step(oc,D*.96)*uQ.x*.20*k; show(fray(n,uOut)*uAlpha,vFog); }`, { order: 13, seg: [28, 28], n: 2, uniforms: () => ({ uMap: { value: null } }) });
  // 올가미: 날아가며 도는 굵은 밧줄 고리. uPlace=(x, z, 나는 쪽) uP=(반지름, 줄의 반폭, 세계의 높이, 색띠) uQ.x 늘어진 정도 0~1
  P.surf('d-noose', /* glsl */`vec3 at(float a){ vec3 f=vec3(uPlace.z,0.,uPlace.w),s=vec3(-uPlace.w,0.,uPlace.z); return vec3(uPlace.x,uP.z,uPlace.y)+(f*cos(a)*1.30+s*sin(a))*uP.x*(1.+.07*sin(a*3.+uAge*13.))+vec3(0.,(sin(a*2.-uAge*11.)*.16+cos(a-uAge*7.)*.20)*uP.x*(1.-uQ.x),0.); }
    vec3 surf(vec2 uv,float i){ float a=uv.x*TAU; vec3 p=at(a); UV=uv; return rib(p,at(a+.03)-p,uv.y,uP.y); }`,
  /* glsl */`void main(){ float v=vUv.y*2.-1.,q=vUv.x*TAU*uP.x/uP.y*.42,st=abs(fract(q+v*.55-uAge*1.2)-.5)*2.,n=texture(uNoise,vec2(q*.2,v*.4)).a,x=.40+.38*sqrt(max(1.-v*v,0.))*(.35+.65*st)+(n-.5)*.22; vec3 c=ramp(uP.w,steps(x,5.,.45)); c=mix(c,INK,max(smoothstep(.74,.92,abs(v)),smoothstep(.20,.06,st)*.75)); put(c,fray(n,uOut)*uAlpha,.04,vFog); }`, { order: 43, seg: [40, 1], n: 2, pull: 2.2 });
  // 가로막고 선 불의 벽. 옆으로 길게 서고 앞뒤 세 겹으로 탄다. uP=(절반 길이, 높이, 색띠, 솟은 정도 0~1) uQ=(가운데부터 번진 정도 0~1, 겹 사이)
  P.surf('d-fire', /* glsl */`vec3 surf(vec2 uv,float i){ float u=uv.x*2.-1.,v=uv.y,q=u*uP.x*uQ.x,n=texture(uNoise,vec2(q*.060+i*.31+uSeed,uAge*.42+i*.2)).r,n2=texture(uNoise,vec2(q*.023+i*.17,uAge*.21)).g,h=uP.y*uP.w*(.26+.80*n+.55*n2)*pow(max(1.-pow(abs(u),6.),0.),.5)*(1.-.17*abs(i-1.))*(1.-.6*uOut); UV=uv; return W((i-1.)*uQ.y+.55*sin(q*.5+i*2.4+uAge*2.2)+.30*sin(v*5.+uAge*7.+i)*v,v*h-.12,q+.35*sin(v*4.+uAge*6.+i)*v); }`,
  /* glsl */`void main(){ float v=vUv.y,t=uAge,x0=(vUv.x*2.-1.)*uP.x*uQ.x*.082,a=texture(uNoise,vec2(x0*1.7+vI*.37+uSeed,v*.24-t*.85)).r,b=texture(uNoise,vec2(x0*4.6+vI*.71,v*.55-t*1.6)).g,l=texture(uNoise,vec2(x0*6.5+vI*.2,v*.12-t*.6)).a,n=a*.55+b*.25+l*.20,e=v+(.5-n)*1.55,ed=smoothstep(1.,.95,abs(vUv.x*2.-1.)+(n-.5)*.1);
    float al=smoothstep(.93,.84,e)*ed,x=steps(1.02-e*.80+(b-.5)*.30,6.,.36); vec3 c=ramp(uP.z,x); c=mix(c,ramp(uP.z,.05),smoothstep(.70,.85,e)*.85); float hot=smoothstep(.72,.95,x); put(c*(1.+.35*hot),al*fray(n,sat(uOut*1.15))*uAlpha*(.95-.10*abs(vI-1.)),.06+.30*hot,vFog); }`, { order: 33, seg: [48, 8], inst: 3, n: 3, pull: .9 });
}

const none = () => { /* 뒤따르는 사건이 그린다 */ };
// 외치는 순간. at()은 장수가 보이는 자리
export const shout = (fx, at, r, row, { n = 15, h = 3.2, life = .52, wait = 0 } = {}) => fx.later(wait, () => { const p = fx.piece('d-shout'), tilt = rs(.2); fx.run([p], life, t => { const w = at(); if (w) p.at(w.x, w.z); p.t(t, smooth(life * .34, life, t)).P(r, n, .30 + .70 * easeOut(t / (life * .34), 3), row).Q(h + (w?.h || 0), tilt, .62 + .5 * smooth(life * .2, life, t)); }); });
export const CAST = { hwaryong: none, sokkeul: none, 
  // 금쇄진: 쇠문 여덟이 솟고 문마다 쇠사슬이 이어진다. 묶인 시간이 끝나면 문이 한꺼번에 내리꽂힌다
  geumswae(fx, c) {
    const x = c.ax, z = c.az, r = c.k.r, D = c.art.stun || 3, T = paint('steel'), big = c.stage > 1, g = fx.piece('d-gates').at(x, z, 1, 0, 0, 0, r * 1.1, r * 1.1); g.u.uMap.value = eight();
    fx.run([g], D + 1.7, t => g.t(t, smooth(D + .5, D + 1.7, t)).P(r, R.steel, 1, easeOut(t / .5, 2)).Q((big ? .8 : .45) + 2.2 * Math.exp(-Math.abs(t - D) * 6), .9));
    for (let i = 0; i < 8; i++) {
      const a = (i + .5) / 8 * TAU, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, Y = fx.h(X, Z), w = i * .035, b = (i + 1.5) / 8 * TAU, X1 = x + Math.cos(b) * r, Z1 = z + Math.sin(b) * r, l = Math.hypot(X1 - X, Z1 - Z), ux = (X1 - X) / l, uz = (Z1 - Z) / l;
      fx.so.plant(TIMBER.GATE, w, X, Y, Z, 5.6 + r * .06, 4.9, 5.2, Math.atan2(-Math.cos(a), -Math.sin(a)), Math.cos(a), Math.sin(a), .05, D + .38 - w);
      fx.soft.puff(9, G.puff, w, X, Y + .5, Z, 2.4, 8, .8, 4, 1.05); clods(fx, X, Z, 2.2, 7, 7, 5, 12, 1.1, w); fx.glow.put(T.star, w + .12, X, Y + 4, Z, 0, 0, 0, .8);
      fx.later(.22 + w, () => { const p = fx.piece('c-chain'); p.at(X, Z, ux, uz); fx.run([p], D - .2 - w, t => { const e = easeOut(t / .16, 2); p.t(t, smooth(D - .4 - w, D - .2 - w, t)).P(2.6 + (l - 5.6) * e, 2.6, .30, big ? R.gold : R.steel).Q(2.35, .55 * Math.exp(-t * 6) + .04); }); });
      fx.later(D + .06, () => { slam(fx, X, Z, 4.6, T, { crack: 0, rock: .8, dust: .8 }); fx.soft.puff(6, M.bigPuff, 0, X, Y + .6, Z, 1.6, 9, .8, 3, .9); for (let k = 0; k < 5; k++) fx.soft.put(M.iron, 0, X + rs(1.6), Y + 1, Z + rs(1.6), rs(9), rr(5, 12), rs(9), rr(.7, 1.3)); });
    }
    fx.later(D, () => { const s = shock(fx, x, z, 3, { deep: 1.2, base: .5, wide: .30, other: R.steel }); fx.run([s], 1, t => s.t(t, smooth(.5, 1, t)).P(r * 1.05, 2.6, .55, R.steel).Q(.07, 9, .5, r * .25)); slam(fx, x, z, r * .62, T, { rock: 1.3, dust: 1.2 }); for (let i = 0; i < 26; i++) { const a = rnd() * TAU, q = r * Math.sqrt(rnd()) * .95, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q; fx.soft.put(G.puff, rnd() * .1, X, fx.h(X, Z) + .4, Z, rs(4), rr(2, 5), rs(4), rr(.9, 1.4)); if (i % 2) fx.so.rise(BIG.SPIKE, rnd() * .06, X, fx.h(X, Z), Z, rr(.6, 1), rr(.7, 1.2), rs(1), rs(1), .3, .9); } fx.glow.put(T.burst, 0, x, fx.h(x, z) + 2, z, 0, 0, 0, 3); });
  },
};

// 말뚝 울타리(mokchaek)
function fence(fx, e) {
  const D = span(e), W = e.W, ax = -e.dz, az = e.dx, n = Math.round(W / .98), g = fx.piece('d-strip').at(e.x, e.z, e.dx, e.dz, 0, 0, 2.6, W / 2 + 1), at = (s, d) => [e.x + ax * s + e.dx * d, e.z + az * s + e.dz * d], late = s => Math.abs(s) / 85;
  fx.run([g], D + 1.6, t => g.t(t, smooth(D + .3, D + 1.6, t)).P(W / 2, 1.7, 1, clamp01(t / .26)));
  for (let i = 0; i < n; i++) { const s = (i + .5) / n * W - W / 2 + rs(.08), [X, Z] = at(s, rs(.14)), Y = fx.h(X, Z), t = late(s), h = rr(3.1, 3.9); fx.so.plant(TIMBER.STAKE, t, X, Y, Z, 2.5, h, 2.5, rnd() * TAU, e.dx + rs(.5), e.dz + rs(.5), rr(.02, .12), D - t + rnd() * .1); if (i % 2) fx.soft.puff(2, G.puff, t, X, Y + .3, Z, .5, 6, .8, 3.4, .75); if (i % 3 === 0) fx.soft.put(G.chunk, t, X, Y + .2, Z, rs(5), rr(4, 10), rs(5), rr(.6, 1.1)); }
  for (let i = 0, m = Math.max(2, Math.round(W / 6)); i < m; i++) { const s = (i + .5) / m * W - W / 2, [X, Z] = at(s, -.34), Y = fx.h(X, Z), rot = Math.atan2(-az, ax), t = late(s) + .10; for (const y of [1.05, 2.15]) fx.so.plant(TIMBER.BEAM, t, X, Y + y, Z, W / m + .5, .26, .26, rot, 0, 0, 0, D - t); }
  for (let i = 0, m = Math.round(W / 2.7); i < m; i++) { const s = (i + .5) / m * W - W / 2 + rs(.3), [X, Z] = at(s, .9), Y = fx.h(X, Z), t = late(s) + .06; fx.so.plant(TIMBER.STAKE, t, X, Y - .1, Z, 2.0, 3.2, 2.0, rnd() * TAU, e.dx + ax * rs(.5), e.dz + az * rs(.5), .92, D - t + rnd() * .1); }      // 적 쪽으로 비스듬히 내민 말뚝
  fx.later(D - .12, () => { for (let i = 0; i < n; i += 2) { const [X, Z] = at((i + .5) / n * W - W / 2, 0), Y = fx.h(X, Z); fx.soft.put(M.bark, rnd() * .12, X, Y + rr(.8, 2.6), Z, rs(6), rr(2, 8), rs(6), rr(.7, 1.2)); fx.soft.put(G.puff, rnd() * .15, X, Y + .6, Z, rs(3), rr(.6, 2), rs(3), rr(.7, 1)); } });
}
// 흙이 양옆으로 갈라지며 길이 난다
function plough(fx, e, T, v = 95, H = 2.7) {
  const D = span(e), L = e.L, w = e.w / 2, p = fx.piece('st-lane').at(e.x, e.z, e.dx, e.dz, L / 2, 0, L / 2 + 2, w + 3), f = fx.piece('d-furrow').at(e.x, e.z, e.dx, e.dz), t1 = L / v; let d0 = 1;
  fx.run([p], D + .7, t => p.t(t, smooth(D, D + .7, t)).P(L, w, T.row, easeOut(t / .3, 3)).Q(1, 9, v * t)); fx.run([f], t1 + .65, t => f.t(t, smooth(t1 + .05, t1 + .65, t)).P(Math.min(L, v * t) + 1.4, 30, w * .72, H).Q(w * .5, T.row, .35));
  fx.run([], t1 + .05, t => { for (const D1 = Math.min(L, v * t); d0 < D1; d0 += .8) for (const s of [-1, 1]) { const X = e.x + e.dx * d0 - e.dz * s * w * .7, Z = e.z + e.dz * d0 + e.dx * s * w * .7, Y = fx.h(X, Z), ox = -e.dz * s, oz = e.dx * s, q = rr(8, 17); fx.soft.put(rnd() < .3 ? M.bigPuff : G.puff, rnd() * .03, X, Y + .5, Z, ox * q + e.dx * 7, rr(1, 4), oz * q + e.dz * 7, rr(.6, 1)); if (rnd() < .7) fx.soft.put(G.chunk, 0, X, Y + .3, Z, ox * q * .8 + e.dx * 5, rr(4, 11), oz * q * .8 + e.dz * 5, rr(.7, 1.5)); if (rnd() < .5) fx.glow.put(M.sand, 0, X, Y + rr(.6, 2.6), Z, ox * 18 + e.dx * 26, rr(0, 3), oz * 18 + e.dz * 26, rr(.8, 1.3)); } });
}
// 화난 병사의 머리 위: 도발에 걸린 적병이 붉게 달아오른다
function anger(fx, e, D) { const r = fx.round; if (!r?.st) return; let n = 0; fx.run([], D, (t, dt) => { if (dt <= 0) return; const o = r.off[e.team]?.[e.o || 0]; if (!o || o.out) return; for (let i = 0; i < r.n; i++) { if (r.team[i] === e.team || r.st[i] > 5) continue; const d = (r.x[i] - o.x) ** 2 + (r.z[i] - o.z) ** 2; if (d > e.r * e.r || rnd() > dt * 1.5) continue; const X = r.x[i] + fx.ox, Z = r.z[i]; fx.glow.put(M.rage, 0, X, fx.h(X, Z) + 2.2, Z, 0, 0, 0, rr(.8, 1.1)); } n++; }); }
// 줄 하나로 적장을 끌어온다. rope면 꼰 밧줄, 아니면 쇠사슬과 갈고리
function haul(fx, e, { row, wide = .34, wave = .7, y = .4, rope = 0, bits }) {
  const D = span(e), T = paint(row), p = fx.piece('c-chain'); let d0 = 0; const l0 = Math.hypot(e.x0 - e.x, e.z0 - e.z) || 1;
  fx.run([p], D + .32, t => { const m = meAt(fx, e), f = foeAt(fx, e), q = Math.hypot(f.x - m.x, f.z - m.z) || 1, k = clamp01((t - D) / .32); p.at(m.x, m.z, (f.x - m.x) / q, (f.z - m.z) / q, rope, rope).t(t, k).P(rope ? q - 1.2 : q, .9, wide, row).Q(CHEST + y, wave * (1 - clamp01(t / D)) + .05); p.mesh.visible = k < 1; for (; d0 < t / D * l0 && t <= D; d0 += .7) bits?.(f, d0); });
  return T;
}

export const ON = {
  hunt: {
    // 소 끌기를 던진다: 굵은 밧줄 끝의 올가미가 돌며 곧게 날아간다. 걸리면 hook이 이어서 끌어오고, 비키면 밧줄이 늘어져 떨어진다
    sokkeul(fx, e) {
      const T = paint('earth'), p = fx.piece('c-chain'), n = fx.piece('d-noose'); let d0 = 2; const w0 = meAt(fx, e); ringDust(fx, w0.x, w0.z, 1, 8, 8);
      fly(fx, e, [p, n], { row: R.earth, wide: 1.4, sink: 5, end: .06, miss: .7, lost: w => { ringDust(fx, w.x, w.z, 1.6, 9, 5, G.puff, .8); fx.say?.('arrow-ground', .5, w.x); } }, (w, t) => {
        const m = meAt(fx, e), o = Math.max(0, w.over), out = w.over < 0 ? 0 : smooth(w.hit ? 0 : .25, w.hit ? .06 : .7, o), l = Math.hypot(w.x - m.x, w.z - m.z) || 1, u = (w.x - m.x) / l, v = (w.z - m.z) / l, y = w.over < 0 || w.hit ? CHEST + .5 : CHEST * (1 - smooth(0, .35, o)) + .35;
        p.at(m.x, m.z, u, v, 1, 1).t(t, out).P(Math.max(.4, l - 1.9), .9, .46, R.earth).Q(y, w.over < 0 ? .75 : .9 * (1 - smooth(0, .4, o)) + .1); p.mesh.visible = l > 3 && out < 1; n.at(w.x, w.z, w.dx, w.dz).t(t, out).P(1.75 * smooth(-.05, .14, t), .34, w.y, R.earth).Q(w.over < 0 ? 0 : clamp01(o / .3)); n.mesh.visible = out < 1;
        for (; d0 < w.d; d0 += 1.2) { const [X, , Z] = w.at(d0), Y = fx.h(X, Z); fx.soft.put(G.puff, 0, X + rs(.6), Y + .4, Z + rs(.6), w.dx * 4 + rs(2), rr(.6, 2), w.dz * 4 + rs(2), rr(.5, .85)); fx.glow.put(M.sand, 0, X, Y + rr(1.4, 3.4), Z, w.dx * rr(18, 30), rs(1), w.dz * rr(18, 30), rr(.8, 1.3)); }
      }); fx.glow.put(T.star, 0, e.x, w0.y + 3, e.z, 0, 0, 0, 1.1);
    },
  },
  self: {
    // 투지: 붉은 기운이 등 뒤에서 타오르고, 벨수록 커지고 짙어진다
    tuji(fx, e) {
      const T = paint('blood'), D = span(e), w0 = meAt(fx, e), y = w0.y, p = fx.piece('kbAura').at(w0.x, w0.z, 1, 0), q = fx.piece('aura').at(w0.x, w0.z), o = fx.round?.off?.[e.team]?.[e.o || 0], k0 = o?.kills || 0; let n = 0, k = 0;
      fx.stamp('burst', w0.x, w0.z, 1, 0, { box: [0, 0, 8, 8], P: [7, 0, 0, .9], life: 1.6 }); ringAt(fx, w0.x, w0.z, 8.5, 1.2, R.blood, { life: .6 }); ringAt(fx, w0.x, w0.z, 5, .7, R.sun, { life: .5, wait: .06 }); shout(fx, () => meAt(fx, e), 7.6, R.blood, { n: 17, h: 3.2 });
      for (let i = 0; i < 26; i++) { const a = rnd() * TAU, r = rr(1.2, 3.4); fx.fire.put(M.tongue, rnd() * .16, w0.x + Math.cos(a) * r, y - .1, w0.z + Math.sin(a) * r, 0, 0, 0, rr(.8, 1.5)); } sparks(fx, T.spark, w0.x, y + CHEST, w0.z, 26, 15, 2, 12, 1.3); fx.glow.put(T.star, 0, w0.x, y + CHEST + .8, w0.z, 0, 0, 0, 1.7); ringDust(fx, w0.x, w0.z, 1, 14, 11);
      fx.run([p, q], D + .5, (t, dt) => { const w = meAt(fx, e), up = Math.min(1, ((o?.kills || 0) - k0) / 14); k += (up - k) * Math.min(1, dt * 3); const g = back(t / .3), z = smooth(D - .3, D + .5, t), s = .92 + .42 * k; p.at(w.x, w.z, 1, 0).t(t, z).P(4.3 * g * s, 8.2 * g * s, .84 + .16 * k, R.blood).Q(1.5, .40); q.at(w.x, w.z).t(t, z).P(2.9 * g * s, 6.0 * g * s, .70 + .30 * k, R.sun).Q(1.9, .70); q.u.uAlpha.value = .50 + .50 * k;
        if (t < D) for (n += dt * (20 + 24 * k); n >= 1; n--) { if (rnd() < .55) { const a = rnd() * TAU; fx.fire.put(M.tongue, 0, w.x + Math.cos(a) * rr(2, 2.8), w.y - .1, w.z + Math.sin(a) * rr(2, 2.8), 0, 0, 0, rr(.45, .85) * s); } else fx.fire.put(T.mote, 0, w.x + rs(1.7), w.y + rr(.3, 2.6), w.z + rs(1), 0, rr(2.5, 6), 0, rr(.7, 1.2)); } });
    },
  },
  taunt: {
    // 도발: 칼을 치켜들고 외친다. 소리가 퍼져 나가 끝에 닿으면 붉은 획이 거꾸로 이 장수를 가리킨다
    dobal(fx, e) {
      const T = paint('blood'), r = e.r, w = meAt(fx, e), D = span(e); for (let i = 0; i < 3; i++) ringAt(fx, w.x, w.z, r, .8 + .1 * i, i ? R.blood : R.pale, { life: .5, wait: i * .10, from: .10, pow: 1.7, inner: .4, alpha: .85 - i * .2 });
      shout(fx, () => meAt(fx, e), 8.4, R.blood, { n: 15, h: 3.6 }); sign(fx, '挑', () => meAt(fx, e), R.blood, { size: 1.75, h: 8.2, life: 1.15 }); fx.glow.put(T.star, 0, w.x, w.y + 5.6, w.z, 0, 0, 0, 1.8); ringDust(fx, w.x, w.z, 1.2, 14, 12);
      fx.later(.22, () => { for (let i = 0; i < 30; i++) { const a = rnd() * TAU, q = r * rr(.62, 1), c = Math.cos(a), s = Math.sin(a), X = w.x + c * q, Z = w.z + s * q; fx.glow.seek(T.gather, rnd() * .2, X, fx.h(X, Z) + rr(.5, 2.4), Z, w.x + c * 2.4, w.y + 1.8, w.z + s * 2.4, rr(1, 1.6)); } }); anger(fx, e, D);
    },
    // 갑옷 벗기: 갑옷 조각이 사방으로 날고, 맨주먹의 기운이 흙빛으로 오른다
    naui(fx, e) {
      const T = paint('earth'), w = meAt(fx, e), D = span(e), r = e.r, y = w.y; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + rs(.2), v = rr(7, 14), k = [PIECE.SHIELD, PIECE.HALF, PIECE.HELM, PIECE.STONE][i % 4]; if (k === PIECE.STONE) fx.soft.put(M.iron, 0, w.x, y + 2.6, w.z, Math.cos(a) * v, rr(6, 12), Math.sin(a) * v, rr(1.1, 1.8)); else fx.so._put(fx.so.small, k, 0, w.x, y + 2.6, w.z, Math.cos(a) * v, rr(6, 11), Math.sin(a) * v, 2.6, -Math.sin(a), rs(.2), Math.cos(a), rr(6, 12), 1.5, 1.5, 1.5, 0, fx.h(w.x, w.z), rnd() * 6, 0, [1, 1, 1], 0); }
      for (let i = 0; i < 10; i++) { const a = rnd() * TAU; fx.soft.put(G.rag, 0, w.x, y + 2.4, w.z, Math.cos(a) * 9, rr(5, 11), Math.sin(a) * 9, rr(.8, 1.4)); } slam(fx, w.x, w.z, 6.5, T, { rock: 1.2, dust: 1.2 }); shout(fx, () => meAt(fx, e), 7.8, R.sun, { n: 13, h: 3.2 }); fx.glow.put(T.burst, 0, w.x, y + CHEST, w.z, 0, 0, 0, 1.4);
      for (let i = 0; i < 2; i++) ringAt(fx, w.x, w.z, r, .9, i ? R.blood : R.earth, { life: .5, wait: i * .10, pow: 1.7, inner: .5 }); sign(fx, '來', () => meAt(fx, e), R.sun, { size: 1.6, h: 8.2, life: 1.05 }); auraB(fx, { ...e, x: w.x, z: w.z }, R.earth, { w: 3.0, h: 6.2, k: .72, v: .42, sp: 1.5 }); anger(fx, e, D);
    },
  },
  part: { gilyeolgi(fx, e) { const w = meAt(fx, e), T = paint('earth'); plough(fx, e, T); chop(fx, e.x + e.dx * 1.5, e.z + e.dz * 1.5, e.dx, e.dz, 7.5, { row: R.earth, life: .42, th: .46, h: 1.4 }); slam(fx, e.x + e.dx * 5, e.z + e.dz * 5, 4.6, T, { rock: 1.4, dust: 1, wait: .06 }); fx.glow.put(T.burst, .05, e.x + e.dx * 5, w.y + 1.4, e.z + e.dz * 5, 0, 0, 0, 1.3); } },
  wall: {
    mokchaek: fence,
    // 화룡진: 불길이 가운데에서 양 끝으로 번져 벽이 되고, 화룡이 그 위를 타고 달린다
    hwaryong(fx, e) {
      const D = span(e), W = e.W, H = W / 2, ax = -e.dz, az = e.dx, row = R.fire, p = fx.piece('d-fire').at(e.x, e.z, e.dx, e.dz), g = fx.piece('d-strip').at(e.x, e.z, e.dx, e.dz, 0, 0, 5, H + 2), L = fx.pic.dragon, c = L[L.length - 1]; let a = 0, b = 0; const at = s => [e.x + ax * s, e.z + az * s];
      fx.run([p], D + .8, (t, dt) => { const o = smooth(D - .1, D + .8, t), s = easeOut(t / .42, 2); p.t(t, o).P(H + 1, 5.6, row, back(t / .5)).Q(s, 1.35); if (t > D - .2) return; const n = H * s; for (a += dt * W * .55; a >= 1; a--) { const [X, Z] = at(rr(-n, n)); fx.fire.put(G.flame, 0, X + e.dx * rs(1.6), fx.h(X, Z) - .1, Z + e.dz * rs(1.6), 0, 0, 0, rr(.55, 1.15)); } for (b += dt * W * 1.0; b >= 1; b--) { const [X, Z] = at(rr(-n, n)); fx.fire.put(G.ember, 0, X, fx.h(X, Z) + rr(1, 4.5), Z, rs(1.6), rr(2, 6), rs(1.6), rr(.7, 1.3)); if (rnd() < .22) fx.soft.put(G.smoke, 0, X, fx.h(X, Z) + rr(4, 5.5), Z, rs(1), rr(1.4, 3), rs(1), rr(.7, 1.1)); } });
      fx.run([g], D + 3, t => g.t(t, smooth(D + .8, D + 3, t)).P(H + 1, 3.2, 1, easeOut(t / .42, 2))); for (let i = 0; i < 7; i++) { const s = (i / 6 * 2 - 1) * H * .92, [X, Z] = at(s); fx.later(Math.abs(s) / H * .32, () => { embers(fx, X, fx.h(X, Z) + .8, Z, 1, 9, 9, 5, 13); fx.fire.put(G.boom, 0, X, fx.h(X, Z) + 1.8, Z, 0, .5, 0, .62); }); }
      if (c) for (const s of [1, -1]) { if (s < 0 && e.stage < 2) break; const q = fx.piece('beast'); q.u.uMap.value = c.t; const h = 6.4, u = ax * F.uCamR.value.x + az * F.uCamR.value.z >= 0 ? s : -s; fx.run([q], 1.25, t => { const k = t / 1.25, d = (-1 + 2 * k ** .8) * H * u, [X, Z] = at(d); q.at(X, Z, ax * u, az * u, 0, 0, 1, 1).t(t, smooth(.55, 1, k)).P(-h * .4, h, h * c.a, 5.6 + 1.5 * Math.sin(k * 5)).Q(.10 * Math.sin(k * 6.3), R.fire, .10, 1); q.u.uAlpha.value = .95 * smooth(0, .08, k); }); }
    },
  },
  hook: {
    // 소 끌기: 굵은 밧줄이 팽팽해지고, 끌려오는 자리의 땅이 파인다
    sokkeul(fx, e) {
      const T = haul(fx, e, { row: R.earth, wide: .46, wave: .9, rope: 1, bits: f => { const Y = fx.h(f.x, f.z); fx.soft.put(G.puff, 0, f.x, Y + .5, f.z, rs(5), rr(1, 3), rs(5), rr(.7, 1.1)); fx.soft.put(G.chunk, 0, f.x + rs(1), Y + .3, f.z + rs(1), rs(6), rr(4, 9), rs(6), rr(.7, 1.3)); } }), l = Math.hypot(e.x0 - e.x, e.z0 - e.z) || 1, dx = (e.x0 - e.x) / l, dz = (e.z0 - e.z) / l, D = span(e), g = fx.piece('gash').at(e.x, e.z, dx, dz, l / 2, 0, l / 2 + 1, 4); fx.run([g], 2.6, t => g.t(t, smooth(1.2, 2.6, t)).P(l * clamp01(t / D + .2), 1.7, R.earth, .3));
      { const n = fx.piece('d-noose'); fx.run([n], D + .28, t => { const f = foeAt(fx, e); n.at(f.x, f.z, dx, dz).t(t, smooth(D, D + .28, t)).P(1.45, .34, f.y + 2.1, R.earth).Q(.6); }); } const w = meAt(fx, e); shout(fx, () => meAt(fx, e), 6.2, R.earth, { n: 13, h: 2.8, life: .42 }); flash(fx, foeAt(fx, e), T, .9); fx.later(D, () => { slam(fx, e.x, e.z, 5.5, T, { rock: 1.4 }); fx.glow.put(paint('sun').burst, 0, e.x, fx.h(e.x, e.z) + CHEST, e.z, 0, 0, 0, 1.2); });
    },
  },
};

export const HITS = {
  // 방패에 밀린 병사: 흙먼지와 쇠의 별
  bangpae(fx, e) { const T = paint('steel'), n = Math.min(6, e.n); fx.soft.puff(3 + n, G.puff, 0, e.x, e.y + .7, e.z, 1, 9, .8, 3, .8); fx.glow.put(T.star, 0, e.x, e.y + 2, e.z, 0, 0, 0, .55 + n * .05); spray(fx, T.spark, e.x, e.y + 1.8, e.z, e.ux, e.uz, 5 + n, 16); fx.debris(e.x, e.y + 1.6, e.z, e.ux, e.uz, .7 + n * .15); },
  geumswae(fx, e) { const n = Math.min(6, e.n); fx.soft.puff(3 + n, G.puff, 0, e.x, e.y + .6, e.z, 1.2, 8, .8, 4, .9); clods(fx, e.x, e.z, 1, 4 + n, 7, 4, 10); fx.glow.put(paint('steel').star, 0, e.x, e.y + 1.8, e.z, 0, 0, 0, .5 + n * .05); fx.debris(e.x, e.y + 1.6, e.z, 0, 0, .7 + n * .15); },
};
HITS.mokchaek = HITS.gilyeolgi = HITS.bangpae;
export const SND = {
  geumswae: [['gate-break', 1], ['chain', .75, .10], ['earth-crack', .6, .04]], hwaryong: [['fire-wave', .6]], sokkeul: [['whirl', .7]], 
};
export const SND_AT = {
  self: { tuji: [['roar-wave', .8], ['fire-burst', .6, .05], ['drum-big', .7, .02]] }, taunt: { dobal: [['roar-wave', 1], ['drum-big', .7, .05], ['crowd-charge', .5, .15]], naui: [['armor', 1], ['roar-wave', .8, .10], ['slam', .6, .04]] }, part: { gilyeolgi: [['earth-crack', 1], ['cleave-big', .7, .04], ['crowd-charge', .4, .12]] }, wall: { mokchaek: [['arrow-wood', 1], ['earth-crack', .7, .05], ['spear', .5, .10]], hwaryong: [['fire-burst', 1], ['dragon', .7, .08], ['fire-wave', .7, .04]] },
};
