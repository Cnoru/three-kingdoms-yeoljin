// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 무장기가 남기는 것의 바탕 그림: 도발, 봉인, 표식, 숨기, 분신, 보호막처럼 장수에게 붙는 상태와 길, 벽, 회오리, 장치, 깃발 땅처럼 땅에 놓이는 것.
//   EVENT[사건](fx, e)  전투가 알려 준 사건 그대로다(x, tx, x0, ax, spots, at만 세계 좌표). 제 그림은 kits-*.js의 ON[사건][id]가 먼저다
//   States              장수의 상태 값(tauntT sealT markT vulnT weakT slowT shieldT undyT hideT)을 매 프레임 보고 그림을 켜고 끈다. 먼저 풀리거나 사건을 놓쳐도 어긋나지 않는다
//   define(P)           이 파일의 큰 조각
// 사람을 가리지 않는다: 자국은 발밑에, 몸을 두르는 것은 테두리만, 글자는 이름표 위에 작게
import * as THREE from 'three';
import { F, R, TAU, rnd, rr, rs, clamp01, smooth, easeOut } from './core.js';
import { like } from './bits.js';
import { G } from './matter.js';
import { BIG } from './solids.js';
import { CHEST, paint, rowOfId, spot, span, ringDust, sparks, cut, slam, lean } from './moves.js';

// ───────── 글자와 종이
export const glyphs = {};                                  // 이름표 위에 뜨는 붓글씨. 글자 → 그림
export function glyph(ch) {
  if (glyphs[ch]) return glyphs[ch]; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), t = new THREE.CanvasTexture(c), draw = () => { g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#fff'; g.font = '100px "Yuji Boku", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 64, 68); t.needsUpdate = true; };
  t.colorSpace = THREE.NoColorSpace; draw(); document.fonts?.load('100px "Yuji Boku"', ch).then(draw).catch(() => { /* 글꼴이 없으면 바탕 글꼴로 */ }); return glyphs[ch] = t;
}
// 부적 네 장을 한 판에: 누런 종이에 붉은 붓글씨. 0 봉 1 뇌 2 화 3 령
let paper = null;
export function papers() {
  if (paper) return paper; const W = 128, H = 256, c = document.createElement('canvas'); c.width = W * 4; c.height = H; const g = c.getContext('2d'), t = paper = new THREE.CanvasTexture(c), chars = ['封', '雷', '火', '令'];
  const draw = () => {
    chars.forEach((ch, k) => {
      const x = k * W, q = g.createLinearGradient(x, 0, x + W * .7, H); q.addColorStop(0, '#fbeab0'); q.addColorStop(.55, '#edcb74'); q.addColorStop(1, '#cf9a42'); g.fillStyle = q; g.fillRect(x, 0, W, H);
      g.globalAlpha = .16; g.fillStyle = '#7a4a12'; for (let i = 0; i < 26; i++) { const a = (i * 97 % 128), b = (i * 53 % 256); g.fillRect(x + a, b, 3 + i % 5 * 5, 2); } g.globalAlpha = 1;
      g.strokeStyle = g.fillStyle = '#b01a10'; g.lineCap = g.lineJoin = 'round'; g.lineWidth = 6; g.strokeRect(x + 13, 13, W - 26, H - 26); for (const d of [-22, 0, 22]) { g.beginPath(); g.arc(x + 64 + d, 32 + (d ? 5 : 0), 7, 0, 7); g.fill(); }
      g.font = '86px "Yuji Boku", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, x + 64, 98); g.lineWidth = 9; g.beginPath(); g.moveTo(x + 64, 146); g.bezierCurveTo(x + 14, 160, x + 116, 172, x + 60, 190); g.bezierCurveTo(x + 24, 204, x + 104, 206, x + 66, 230); g.stroke();
    }); t.needsUpdate = true;
  };
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; draw(); document.fonts?.load('86px "Yuji Boku"', chars.join('')).then(draw).catch(() => { /* 글꼴이 없으면 바탕 글꼴로 */ }); return t;
}

// 부적 한 장을 칠하는 식(papers의 네 글자 가운데 uQ.w째, 음수면 저마다)
export const PAPERF = /* glsl */`void main(){ float k=uQ.w<-.5?mod(vI,4.):uQ.w; vec2 u=vec2((k+clamp(vUv.x,.012,.988))*.25,vUv.y); vec3 t=texture(uMap,u).rgb; float n=texture(uNoise,vUv*vec2(.5,.9)+vI*.17+uSeed).r,e=min(min(vUv.x,1.-vUv.x)*.52,min(vUv.y,1.-vUv.y)),a=smoothstep(.0,.02,e+(n-.5)*.035)*fray(n,uOut),b=uOut; vec3 c=t*(.84+.32*n); c=mix(c,INK*1.5,smoothstep(.050,.022,e+(n-.5)*.03)*.75); c=mix(c,ramp(0.,.70),smoothstep(b*1.3-.1,b*1.3-.3,n)*step(.01,b)*.8); put(c*mix(vec3(1.),day(),.5)*1.06,a*uAlpha,0.,vFog); }`;

// ───────── 이 파일의 큰 조각
export function define(P) {
  // 도발의 고리: 안쪽을 보는 가는 이빨이 드문드문 돋은 붉은 붓 고리와, 안으로 조여 드는 옅은 물결. uP=(반지름, 색띠, 짙기, 이빨 길이) uQ=(도는 빠르기, 조여 드는 물결의 빠르기 0이면 없음)
  P.decal('st-fang', /* glsl */`void main(){ float D=uP.x,r=length(vP); if(r>D+1.2) discard; float a=atan(vP.y,vP.x)/TAU+.5,n=fbm(vXZ*.11),g=texture(uNoise,vec2(a*D*.55,r*.10+uSeed)).a,k=uP.z*(1.-uOut),w=.20+.014*D,d=D-r;
    if(uQ.y>0.) for(int i=0;i<2;i++){ float q=fract(uAge*uQ.y+float(i)*.5),e=(r-D*(1.-q*.62))/(.35+.03*D); lay(ramp(uP.y,.42),brush(2.,a*D*.20+float(i)*.4,.5+e*.5)*smoothstep(0.,.2,q)*smoothstep(1.,.45,q)*.62*k); }
    lay(ramp(uP.y,.05),smoothstep(2.1,.9,abs(d-w)/w+(n-.5)*.6)*.60*k); lay(ramp(uP.y,.44+.30*g),brush(1.,a*D*.26,.5-(d-w)/w*.5)*k);
    float N=max(floor(D*TAU/(uP.w*2.7)),7.),ph=a*N+uAge*uQ.x,f=abs(fract(ph)-.5),e=(d-w*1.5)/uP.w,h=.17*(1.-e)*(1.-.35*e),in_=step(0.,e)*step(e,1.); lay(ramp(uP.y,.04),smoothstep(h+.11,h+.03,f)*step(-.1,e)*step(e,1.12)*.66*k); lay(ramp(uP.y,.50+.30*(1.-e)),smoothstep(h+.02,h-.05,f)*in_*smoothstep(.12,.42,g+.22)*k);
    L+=ramp(uP.y,.40)*smoothstep(1.6,.2,abs(d-w)/w)*.16*k; show(fray(n,uOut)*uAlpha,vFog); }`, { order: 13, seg: [26, 26], n: 6 });
  // 깃발 땅과 안개의 둘레: 안은 비워 두고 테두리와 떠도는 무늬만. uP=(반지름, 색띠, 짙기, 무늬 5 구름 6 번개 7 방패) uQ=(그려지는 시간, 무늬가 도는 빠르기(바퀴/초), 안쪽 물감의 짙기)
  P.decal('st-zone', /* glsl */`void main(){ float D=uP.x,r=length(vP),u=r/D; if(u>1.09) discard; float a=atan(vP.y,vP.x)/TAU+.5,n=fbm(vXZ*.07+uAge*.012),g=texture(uNoise,vec2(a*D*.40,r*.12+uSeed)).a,on=sat(uAge/max(uQ.x,.01)),e=1.-pow(1.-on,3.),k=uP.z*(1.-uOut),w=.42+.016*D,st=step(a,on*1.3);
    lay(ramp(uP.y,.46),smoothstep(.10,1.,u)*step(u,1.)*(.10+.26*n)*uQ.z*e*k); float d=(r-D*e)/w; lay(ramp(uP.y,.08),smoothstep(1.8,.7,abs(d)+(n-.5)*.6)*.55*st*k); lay(ramp(uP.y,.58+.26*g),brush(1.,a*D*.22+uAge*.02,.5+d*.5)*st*k); lay(ramp(uP.y,.72),smoothstep(.17,.06,abs(r-D*.90*e))*(.35+.4*g)*st*k);
    float N=max(floor(D*.42),6.),ph=(a+uAge*uQ.y)*N,f=fract(ph)-.5,q=D*.76*e,s=.9+.045*D; vec2 m=vec2(f*q*TAU/N,q-r)/s; float mk=mark(uP.w,m)*e; lay(ramp(uP.y,.12),smoothstep(.10,.5,mk)*.42*k); lay(ramp(uP.y,.74),smoothstep(.35,.75,mk)*.78*k); show(fray(n,uOut)*uAlpha,vFog); }`, { order: 11, seg: [30, 30], n: 3 });
  // 열린 길: 쓸려 나간 흙, 양옆에 밀려 쌓인 둑, 앞으로 흐르는 꺾쇠. uP=(길이, 절반 폭, 색띠, 벌어진 정도 0~1) uQ=(짙기, 흐르는 빠르기 m/s, 그어진 거리 m)
  P.decal('st-lane', /* glsl */`void main(){ float x=vP.x,y=vP.y,D=uP.x,w=max(uP.y*uP.w,.05),u=x/D; if(u<-.02||u>1.03||abs(y)>w+2.2||x>uQ.z+1.) discard; float n=fbm(vXZ*.10),g=texture(uNoise,vec2(x*.22-uAge*.2,y*.6+uSeed)).a,k=uQ.x*(1.-uOut)*smoothstep(uQ.z+1.,uQ.z-2.,x),en=smoothstep(-.02,.05,u)*smoothstep(1.03,.90,u+(n-.5)*.1);
    lay(soil(.70),smoothstep(w+.2,w*.5,abs(y))*(.16+.55*brush(4.,x*.09-uAge*.12+uSeed,.5+y/(2.*w)))*en*k); float d=(abs(y)-w)/.85; lay(soil(.10),smoothstep(1.5,.5,abs(d-.15)+(n-.5)*.7)*.72*en*k); lay(soil(.82),smoothstep(.62,.18,abs(d+.25)+(g-.5)*.8)*.70*en*k); lay(ramp(uP.z,.58+.26*g),brush(1.,x*.13+step(0.,y)*.4,.5+(d+.2)*.62)*.80*en*k);
    float f=fract((x+abs(y)*.72-uAge*uQ.y)/4.6),c=abs(f-.5)*4.6; lay(ramp(uP.z,.10),smoothstep(.62,.30,c)*smoothstep(w*.74,w*.60,abs(y))*.34*en*k); lay(ramp(uP.z,.80),smoothstep(.36,.10,c+(g-.5)*.35)*smoothstep(w*.70,w*.58,abs(y))*.72*en*k); show(fray(n,uOut)*uAlpha,vFog); }`, { order: 11, seg: [44, 8], n: 4 });
  // 노려진 자리: 끊어진 고리와 그 틈에서 안으로 겨눈 쐐기. uP=(반지름, 조각 수, 색띠, 짙기) uQ=(벌어진 정도 1 → 0 닫힘, 도는 빠르기, 깜박이는 빠르기)
  P.decal('st-aim', /* glsl */`void main(){ float D=uP.x*(1.+uQ.x*1.5),r=length(vP); if(r>D*1.55+.8) discard; float an=atan(vP.y,vP.x)+uAge*uQ.y+uQ.x*1.2,n=fbm(vXZ*.16),k=uP.w*(1.-uOut)*(.82+.18*sin(uAge*uQ.z)),N=uP.y,s=abs(fract(an/TAU*N+.5)-.5),w=.16+.055*D,d=(r-D)/w,sg=smoothstep(.41,.35,s);
    lay(ramp(uP.z,.05),smoothstep(2.1,1.,abs(d)+(n-.5)*.5)*smoothstep(.44,.38,s)*.66*k); lay(ramp(uP.z,.64+.2*n),brush(1.,an*D*.34,.5+d*.5)*sg*k); lay(ramp(uP.z,.74),smoothstep(.10,.03,abs(r-D*.72))*sg*.7*k);
    float t=abs(fract(an/TAU*N)-.5)*TAU/N*r,e=(r-D*.62)/(D*.80),h=.30*D*e*(1.-.25*e),in_=step(0.,e)*step(e,1.); lay(ramp(uP.z,.05),smoothstep(h+.20,h+.06,t)*step(-.06,e)*step(e,1.1)*.70*k); lay(ramp(uP.z,.58+.34*(1.-e)),smoothstep(h+.02,h-.08,t)*in_*k); L+=ramp(uP.z,.45)*(smoothstep(1.4,.0,abs(d))*sg+smoothstep(h,h*.3,t)*in_)*.18*k; show(fray(n,uOut)*uAlpha,vFog); }`, { order: 14, seg: [14, 14], n: 8 });
  // 둘레를 도는 부적. uP=(도는 반지름, 높이, 도는 빠르기, 종이 키) uQ=(장 수, 옆에서 모여든 정도 1 → 0, 뜻 없음, 몇째 글자(음수면 저마다))
  P.surf('st-paper', /* glsl */`vec3 surf(vec2 uv,float i){ K=step(i,uQ.x-.5); float h=h11(i*3.7+uSeed*9.),a=i/uQ.x*TAU+uAge*uP.z+uSeed*6.,q=uP.x*(1.+2.6*uQ.y+.5*uOut),y=uP.y+.26*sin(uAge*2.3+i*2.1)+(h-.5)*.8+uOut*1.4; vec3 c=W(cos(a)*q,y,sin(a)*q),r=normalize(vec3(uCamR.x,0.,uCamR.z)),t=normalize(vec3(-sin(a)*uPlace.z-cos(a)*uPlace.w,0.,cos(a)*uPlace.z-sin(a)*uPlace.w)); t=normalize(mix(t*(dot(t,r)<0.?-1.:1.),r,.55));
      vec3 u=normalize(vec3(0.,.75,0.)+uCamU*.4+t*.14*sin(uAge*3.1+i)); vec2 p=(uv*2.-1.)*vec2(.27,.52)*uP.w; float f=1.-uv.y; UV=uv; return c+t*p.x+u*p.y+cross(t,u)*sin(uAge*8.+i*2.+f*3.4)*f*.13*uP.w; }`,
  PAPERF, { order: 41, seg: [3, 6], inst: 8, n: 6, pull: .5, uniforms: () => ({ uMap: { value: null } }) });
  // 이름표 위의 붓글씨 한 자. uP=(반 크기, 높이, 색띠, 나타난 정도 0~1) uQ=(기울기)
  P.surf('st-sign', /* glsl */`vec3 surf(vec2 uv,float i){ float e=uP.w-1.,s=uP.x*(1.+2.4*e*e*e+1.4*e*e+(1.-uP.w)*.9); vec2 q=rot((uv*2.-1.)*s,uQ.x); UV=uv; return W(0.,uP.y+uOut*.9,0.)+uCamR*q.x+uCamU*q.y; }`,
  /* glsl */`float gl(vec2 u){ return min(min(u.x,1.-u.x),min(u.y,1.-u.y))<.004?0.:texture(uMap,u).r; } void main(){ vec2 u=(vUv-.5)*1.12+.5; float g=gl(u),o=g,n=texture(uNoise,vUv*.6+uSeed).r; for(int i=0;i<8;i++){ float a=float(i)*.785; o=max(o,gl(u+vec2(cos(a),sin(a))*.045)); o=max(o,gl(u+vec2(cos(a),sin(a))*.024)); } float in_=smoothstep(.35,.62,g),al=smoothstep(.2,.6,o)*fray(n,uOut)*sat(uP.w*2.); if(al<.02) discard; vec3 c=mix(INK,ramp(uP.z,.56+.34*vUv.y+(n-.5)*.3),in_); put(c,al*uAlpha,.06*in_,vFog*.6); }`, { order: 48, seg: [1, 1], n: 6, pull: 3, uniforms: () => ({ uMap: { value: null } }) });
  // 보호막: 몸을 두른 알 모양. 테두리와 스치는 결만 보이고 속은 비어 있다. uP=(반지름, 높이, 남은 정도 0~1, 색띠) uQ=(도는 빠르기, 맞아서 번쩍인 정도)
  P.surf('st-shell', /* glsl */`vec3 surf(vec2 uv,float i){ float a=uv.x*TAU+uAge*uQ.x,p=uv.y*PI*.5,q=cos(p)*(1.+.05*uQ.y); vec3 n=normalize(vec3(cos(a)*q/uP.x,sin(p)/uP.y,sin(a)*q/uP.x)),w=W(cos(a)*q*uP.x,sin(p)*uP.y*(1.-.2*uOut),sin(a)*q*uP.x); vec3 N=normalize(vec3(n.x*uPlace.z-n.z*uPlace.w,n.y,n.x*uPlace.w+n.z*uPlace.z)); K=.01+1.-abs(dot(N,normalize(w-cameraPosition))); UV=uv; return w; }`,
  /* glsl */`void main(){ float n=texture(uNoise,vec2(vUv.x*2.,vUv.y*.7-uAge*.10)+uSeed).r,g=texture(uNoise,vec2(vUv.x*5.,vUv.y*1.6+uAge*.16)).a,f=smoothstep(.52,.95,vK+(n-.5)*.22),b=smoothstep(.80,.97,vK+(g-.5)*.16); vec2 c=vec2(vUv.x*10.+.5*mod(floor(vUv.y*5.),2.),vUv.y*5.),q=fract(c)-.5; float h=smoothstep(.40,.47,max(abs(q.x)*1.05,abs(q.y)))*smoothstep(.95,.25,vUv.y); float sw=smoothstep(.07,.0,abs(fract(vUv.y*.8+vUv.x*.35-uAge*.42)-.5))*.55;
    vec3 k=ramp(uP.w,steps(.44+.46*f+(g-.5)*.3,5.,.45)); k=mix(k,ramp(uP.w,.97),b); float al=f*.50+b*.42+h*(.10+.22*uQ.y)+sw*(.12+.3*f)+uQ.y*.22; put(k,al*smoothstep(0.,.04,vUv.y)*(.45+.55*uP.z)*fray(n*.6+g*.4,max(uOut,(1.-uP.z)*.35))*uAlpha,.18+.2*b,vFog); }`, { order: 39, seg: [36, 12], n: 4, pull: .2 });
}

// ───────── 재료와 손놀림
export const M = {
  ink: like(G.puff, { row: R.smoke, lit: 0, v0: .12, v1: .40, alpha: .84, s0: 1.7, s1: 4.8, life: .85, wind: .3 }), inkWisp: like(G.wisp, { row: R.smoke, lit: 0, v0: .20, v1: .45, alpha: .60, life: .9 }),
  halt: like(G.dizzy, { s0: 1.05, s1: 1.25, life: .8 }), drip: like(G.dash, { row: R.poison, v0: .7, v1: .45, add: .05, life: .5, s0: .5, s1: .2 }), chip: like(G.glint, { row: R.blue, s0: 1.6, s1: .7, life: .26 }), sign: like(G.hoop, { life: .35 }),
};
export const ringAt = (fx, x, z, r, w, row, { life = .6, wait = 0, pow = 2.3, from = .12, inner = 1, teeth = 0, alpha = 1 } = {}) => fx.stamp('ring', x, z, 1, 0, { box: [0, 0, r * Math.max(1, from) * 1.2, r * Math.max(1, from) * 1.2], P: [r, w, row, teeth], Q: [from, pow, inner], life, wait, alpha });
export const foeAt = (fx, e) => spot(fx, 1 - e.team, e.foe, e.tx ?? e.x ?? 0, e.tz ?? e.z ?? 0), meAt = (fx, e) => spot(fx, e.team, e.o, e.x ?? 0, e.z ?? 0);
export function smokePop(fx, x, z, k = 1, n = 9, g = M.ink, wait = 0) { const y = fx.h(x, z); for (let i = 0; i < n; i++) { const a = rnd() * TAU, q = 5.5 * k * rr(.4, 1); fx.soft.put(g, wait + rnd() * .05, x + Math.cos(a) * .5, y + rr(.4, 3) * Math.min(1.3, k), z + Math.sin(a) * .5, Math.cos(a) * q, rr(.6, 3.2), Math.sin(a) * q, k * rr(.6, 1.05)); } }
// 상태가 걸리는 순간: 몸에서 번쩍이고 발밑에 고리 하나
export function flash(fx, w, T, k = 1) { fx.glow.put(T.star, 0, w.x, w.y + CHEST + .6, w.z, 0, 0, 0, 1.5 * k); fx.glow.put(T.burst, 0, w.x, w.y + CHEST, w.z, 0, 0, 0, .85 * k); ringAt(fx, w.x, w.z, 5.2 * k, .6, T.row, { life: .5 }); sparks(fx, T.spark, w.x, w.y + CHEST, w.z, 12 * k, 11, 2, 9, 1); }
// 이름표 위의 붓글씨. live면 스스로 꺼지지 않는다(돌려준 show의 life를 0으로)
export function sign(fx, ch, at, row, { size = 1.15, h = 7.9, life = 1.1, wait = 0 } = {}) { const go = () => { const p = fx.piece('st-sign'); p.u.uMap.value = glyph(ch); fx.run([p], life, t => { const w = at(); if (w) p.at(w.x, w.z); p.t(t, smooth(life * .62, life, t)).P(size, h + (w?.h || 0), row, clamp01(t / .16)).Q(-.06); }); }; if (wait > 0) fx.later(wait, go); else go(); }

// ───────── 사건마다의 바탕 그림
const T_ = e => paint(rowOfId(e.skill));
export const EVENT = {
  // 도발: 큰 고리가 겹겹이 이 장수에게로 조여 들고, 둘레의 먼지가 끌려 온다. 남는 고리는 States가 그린다
  taunt(fx, e) {
    const T = T_(e), r = e.r || 20, w = meAt(fx, e), y = w.y; for (let i = 0; i < 3; i++) ringAt(fx, w.x, w.z, 4.2, .9 - i * .15, T.row, { from: r / 4.2 * (1 - i * .2), life: .62, wait: i * .13, pow: 1.5, teeth: 0 });
    for (let i = 0; i < 34; i++) { const a = rnd() * TAU, q = r * rr(.6, 1.02), c = Math.cos(a), s = Math.sin(a), X = w.x + c * q, Z = w.z + s * q; fx.glow.seek(T.gather, rnd() * .3, X, fx.h(X, Z) + rr(.4, 2.6), Z, w.x + c * 2.2, y + 1.8, w.z + s * 2.2, rr(.9, 1.5)); if (i < 16) fx.soft.put(G.puff, .1 + rnd() * .2, X, fx.h(X, Z) + .5, Z, -c * 9, rr(.5, 1.6), -s * 9, rr(.5, .8)); }
    fx.glow.put(T.star, 0, w.x, y + 5.4, w.z, 0, 0, 0, 1.9); ringDust(fx, w.x, w.z, 1.2, 12, 9);
  },
  // 길: 앞으로 나아가며 양옆으로 갈라지는 흙. 바닥의 자국은 길이 닫힐 때까지 남는다
  part(fx, e) {
    const T = T_(e), D = span(e), L = e.L, w = e.w / 2, v = L / .42, p = fx.piece('st-lane').at(e.x, e.z, e.dx, e.dz, L / 2, 0, L / 2 + 2, w + 3); let d0 = 1.2;
    fx.run([p], D + .7, t => { p.t(t, smooth(D, D + .7, t)).P(L, w, T.row, easeOut(t / .3, 3)).Q(1, 9, v * t);
      for (const far = Math.min(L, v * t); d0 < far; d0 += .62) for (const s of [-1, 1]) { const X = e.x + e.dx * d0 - e.dz * s * w * .5, Z = e.z + e.dz * d0 + e.dx * s * w * .5, Y = fx.h(X, Z), q = rr(8, 15), ox = -e.dz * s, oz = e.dx * s; fx.soft.put(G.puff, rnd() * .03, X, Y + .5, Z, ox * q + e.dx * 5, rr(.8, 3), oz * q + e.dz * 5, rr(.55, .95)); if (rnd() < .5) fx.soft.put(G.chunk, 0, X, Y + .3, Z, ox * q * .8, rr(3, 8), oz * q * .8, rr(.5, 1.1)); if (rnd() < .45) fx.glow.put(T.dash, 0, X, Y + rr(.6, 3), Z, ox * 16 + e.dx * 14, rs(1), oz * 16 + e.dz * 14, rr(.7, 1.1)); } });
  },
  // 벽: 겨눈 쪽과 직각으로 바위가 솟는다. burn이면 불길이 늘어선다
  wall(fx, e) {
    const D = span(e), W = e.W || 30, ax = -e.dz, az = e.dx, n = Math.round(W / 2.1); for (let i = 0; i < n; i++) { const s = (i + .5) / n * W - W / 2, X = e.x + ax * s + rs(.4), Z = e.z + az * s + rs(.4), Y = fx.h(X, Z), t = Math.abs(s) / 60; if (e.burn) { for (let k = 0; k < D * 5; k++) fx.fire.put(G.flame, t + k * .2 + rnd() * .1, X + rs(1), Y - .1, Z + rs(.6), 0, 0, 0, rr(.8, 1.4)); if (i % 3 === 0) fx.stamp('burnt', X, Z, 1, 0, { box: [0, 0, 4, 4], P: [3, 1, R.fire, 1], life: D + 1.5, hold: D }); continue; }
      fx.so.rise(BIG.SPIKE, t, X, Y, Z, rr(1.0, 1.4), rr(1.1, 1.6), rs(1), rs(1), .18, D - t); fx.soft.puff(3, G.puff, t, X, Y + .4, Z, .7, 7, .6, 3, .8); if (i % 2) fx.soft.put(G.chunk, t, X, Y + .3, Z, rs(5), rr(4, 9), rs(5), rr(.6, 1.1)); }
  },
  // 지나간 자리가 막힌다: 창끝이 남는다
  bar(fx, e) { const late = Math.max(0, ((e.t0 ?? 0) - (fx.round?.tick ?? e.t0 ?? 0)) / 30); if (late > .05) { fx.later(late, () => EVENT.bar(fx, { ...e, t1: e.t1 - e.t0, t0: 0 })); return; }      // 창 숲은 다 솟은 뒤부터 막아선다
    const D = span(e), T = T_(e), p = fx.piece('kaSpear').at(e.x, e.z, e.dx, e.dz), n = Math.round(e.L / 4); fx.run([p], D + .5, t => p.t(t, smooth(D, D + .5, t)).P(e.L, e.L, e.w / 2, 400).Q(3.6, D, .16, T.row)); for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const d = (i + .5) / n * e.L, X = e.x + e.dx * d - e.dz * s * e.w / 2, Z = e.z + e.dz * d + e.dx * s * e.w / 2; fx.soft.put(G.puff, d / 160, X, fx.h(X, Z) + .4, Z, -e.dz * s * 4, 1.4, e.dx * s * 4, rr(.5, .8)); } },
  // 불러낸 병사: 한 사람마다 먼지 기둥. at = [[x, z], …]
  call(fx, e) { const T = T_(e); (e.at_ || []).forEach(([x, z], i) => { const t = i % 4 * .03; fx.soft.puff(5, G.puff, t, x, fx.h(x, z) + .4, z, .5, 4.5, .8, 4, .9); fx.glow.put(T.hoop, t, x, fx.h(x, z) + .1, z, 0, 0, 0, .7); }); if (e.x != null) ringAt(fx, e.x, e.z, 9, .9, T.row, { life: .8 }); },
  gone(fx, e) { (e.at_ || []).forEach(([x, z]) => { fx.soft.puff(5, G.puff, rnd() * .12, x, fx.h(x, z) + .8, z, .5, 3.4, .8, 3.4, .85); }); },
  // 홀린 병사: 발밑의 고리와 머리 위의 빛
  charm(fx, e) { const T = T_(e); (e.at_ || []).forEach(([x, z], i) => { const y = fx.h(x, z), t = i * .03; fx.glow.put(T.star, t, x, y + 2.6, z, 0, 0, 0, 1); ringAt(fx, x, z, 2.4, .4, T.row, { life: .6, wait: t }); for (let k = 0; k < 5; k++) fx.soft.put(T.petal, t + rnd() * .2, x + rs(.7), y + rr(.6, 2.4), z + rs(.7), rs(2), rr(1, 3.4), rs(2), rr(.7, 1.1)); }); },
  decoy(fx, e) { const w = meAt(fx, e); smokePop(fx, w.x, w.z, 1.1, 12); for (const p of e.spots || []) { smokePop(fx, p.x, p.z, 1, 10, M.ink, .02); ringAt(fx, p.x, p.z, 3.6, .5, T_(e).row, { life: .5 }); } },
  hide(fx, e) { const w = meAt(fx, e); smokePop(fx, w.x, w.z, 1.15, 14); for (let i = 0; i < 8; i++) fx.soft.orbit(M.inkWisp, rnd() * .1, w.x, w.y + rr(.4, 3), w.z, 1.2, 3.4, 1, rr(.5, .8), rnd() * TAU); },
  seen(fx, e) { const w = meAt(fx, e); smokePop(fx, w.x, w.z, .8, 7); },
  // 순식간에 옮겨 감: 두 자리의 먹 연기와 그 사이를 긋는 빛
  blink(fx, e) { const T = T_(e), y0 = fx.h(e.x, e.z) + CHEST, y1 = fx.h(e.tx, e.tz) + CHEST, p = fx.piece('dart'); smokePop(fx, e.x, e.z, 1.1, 12); smokePop(fx, e.tx, e.tz, 1.1, 10); p.u.uPlace.value.set(e.x, e.z, e.tx, e.tz); p.u.uBox.value.set(1, 1, 0, 0); fx.run([p], .42, t => { p.u.uPlace.value.set(e.x, e.z, e.tx, e.tz); p.t(t, smooth(.12, .42, t)).P(clamp01(t / .07), 60, 1.0, T.row).Q(y0, y1, 0, .05); }); flash(fx, { x: e.tx, z: e.tz, y: y1 - CHEST }, T); },
  // 적병 사이를 옮겨 다니는 번개 한 번
  bolt(fx, e) { const y1 = fx.h(e.x, e.z) + 1.7, y0 = fx.h(e.x0, e.z0) + (e.i ? 1.7 : 2.8); fx.bolts.strike(e.x0, y0, e.z0, e.x, y1, e.z, { w: .62, life: .34, jag: .9, row: R.bolt }); fx.glow.put(paint('bolt').star, 0, e.x, y1, e.z, 0, 0, 0, 1.4); },
  // 천천히 나아가는 회오리
  storm(fx, e) { const D = span(e), T = T_(e), r = e.r, p = fx.piece('gale').at(e.x, e.z), g = fx.piece('vortex').at(e.x, e.z, 1, 0, 0, 0, r * 1.1, r * 1.1); let n = 0;
    fx.run([p, g], D + .5, (t, dt) => { const d = Math.min(e.L, e.v * Math.min(t, D)), x = e.x + e.dx * d, z = e.z + e.dz * d, k = clamp01((t - D) / .5), u = easeOut(t / .35); p.at(x, z).t(t, k).P(r * .8, 7, 7.5, T.row).Q(u, .7, 4); g.at(x, z, 1, 0, 0, 0, r * 1.1, r * 1.1).t(t, k).P(r, 3, T.row, .8).Q(.3, .5); if (t < D) for (n += dt * r * 4; n >= 1; n--) { const a = rnd() * TAU, q = r * rr(.3, 1); fx.soft.orbit(G.orbitDust, 0, x, fx.h(x, z) + rr(.3, 1.6), z, q, q * .6, rr(3, 7), rr(.6, 1), a); } }); },
  device(fx, e) { const T = T_(e); ringAt(fx, e.x, e.z, 5, .7, T.row, { life: .6 }); fx.soft.puff(12, G.puff, 0, e.x, fx.h(e.x, e.z) + .4, e.z, 1, 7, .6, 3, .9); },
  shoot(fx, e) { const y0 = fx.h(e.x, e.z) + 1.9, y1 = fx.h(e.tx, e.tz) + 1.4; fx.volley(0, e.x, y0, e.z, e.tx, y1, e.tz, 4 / 30, 1.9, 0); fx.glow.put(paint('sun').star, 0, e.x, y0, e.z, 0, 0, 0, .7); },
  // 서서 쏟아 붓기: 겨눈 자리의 모양은 barrage가 알려 주고, wave마다 한 번씩 쏟아진다
  barrage(fx, e) { ringAt(fx, e.x, e.z, 6, .8, T_(e).row, { life: .6 }); },
  wave(fx, e) { const b = fx.states?.fan(e); if (!b) return; const w = meAt(fx, e), H = b.a * Math.PI / 360, a0 = Math.atan2(b.dz, b.dx); for (let i = 0; i < 16; i++) { const a = a0 + rs(H), d = b.L * Math.sqrt(rr(.06, 1)), X = w.x + Math.cos(a) * d, Z = w.z + Math.sin(a) * d; fx.volley(rnd() * .08, w.x + rs(.8), w.y + 3.2, w.z + rs(.8), X, fx.h(X, Z) + .6, Z, .14 + d / 260, 2, 30); } fx.glow.put(T_(e).star, 0, w.x + b.dx * 1.6, w.y + 3.2, w.z + b.dz * 1.6, 0, 0, 0, 1.2); },
  // 그 자리의 우리 병사를 돕는 땅
  zone(fx, e, mk = 5) { const D = span(e), T = T_(e), r = e.r, p = fx.piece('st-zone').at(e.x, e.z, 1, 0, 0, 0, r * 1.1, r * 1.1); let n = 0; fx.run([p], D + .8, (t, dt) => { p.t(t, smooth(D, D + .8, t)).P(r, T.row, 1, mk).Q(.5, .012, 1); if (t < D) for (n += dt * r * .5; n >= 1; n--) { const a = rnd() * TAU, q = r * Math.sqrt(rnd()), X = e.x + Math.cos(a) * q, Z = e.z + Math.sin(a) * q; fx.glow.put(T.mote, 0, X, fx.h(X, Z) + .3, Z, 0, rr(1, 3), 0, rr(.7, 1.2)); } }); },
  seal(fx, e) { flash(fx, foeAt(fx, e), T_(e), 1.1); }, mark(fx, e) { flash(fx, foeAt(fx, e), T_(e), 1.1); }, vuln(fx, e) { flash(fx, foeAt(fx, e), paint('blue'), .9); },
  // 표식이 터짐
  burst(fx, e) { const T = T_(e), f = foeAt(fx, e), a = lean(fx, e.team ? -1 : 1, 0); for (const [d, k] of [[.7, 0], [-.7, .05]]) cut(fx, f.x, f.h + CHEST, f.z, 11, 1.7, a + d, T.row, { bend: .5, life: .42, draw: .06, core: .7, wait: k }); flash(fx, f, T, 1.7); slam(fx, f.x, f.z, 5, T, { rock: .7, dust: .9 }); },
  // 끌어옴: 적장에게 걸린 줄이 팽팽히 당겨진다
  hook(fx, e) { const D = span(e), T = T_(e), l = Math.hypot(e.x0 - e.x, e.z0 - e.z) || 1, p = fx.piece('c-chain').at(e.x, e.z, (e.x0 - e.x) / l, (e.z0 - e.z) / l); fx.run([p], D + .25, t => { const m = meAt(fx, e), f = foeAt(fx, e), q = Math.hypot(f.x - m.x, f.z - m.z) || 1, k = clamp01((t - D) / .25); p.at(m.x, m.z, (f.x - m.x) / q, (f.z - m.z) / q).t(t, k).P(q, .8, .34, T.row).Q(CHEST + .2, .16); p.mesh.visible = k < 1; }); flash(fx, foeAt(fx, e), T, 1); },
  back(fx, e) { const T = T_(e), D = span(e), p = fx.piece('wake'); p.u.uBox.value.set(.9, 1, 0, 0); smokePop(fx, e.x, e.z, .8, 7, T.puff); fx.run([p], D + .3, t => { const k = clamp01((t - D) / .3); p.u.uPlace.value.set(e.x, e.z, e.tx, e.tz); p.t(t, k).P(clamp01(t / D), 24, 1.7, T.row).Q(fx.h(e.x, e.z) + 2.2, fx.h(e.tx, e.tz) + 2.2, 0, .1); p.mesh.visible = k < 1; }); fx.later(D, () => ringDust(fx, e.tx, e.tz, 1, 8, 8)); },
  shield(fx, e) { flash(fx, meAt(fx, e), T_(e), 1.2); }, undying(fx, e) { const w = meAt(fx, e); flash(fx, w, paint('sun'), 1.5); slam(fx, w.x, w.z, 6, paint('sun'), { rock: .5, dust: .7, crack: 0 }); },
};

// ───────── 장수에게 붙어 있는 동안의 그림. at() 장수가 보이는 자리, S.end가 정해지면 .35초에 걸쳐 풀린다
const OUT = .35, hold = (fx, S, L, draw) => { const sh = fx.run(L, 1e9, (t, dt) => { const w = S.at(), out = S.end < 1e9 ? clamp01((F.uT.value - S.end) / OUT) : 0; if (out >= 1) { sh.life = 0; return; } draw(t, dt, w, clamp01(t / .22), out); }); S.show = sh; };
const LOOK = {
  // 넓게 열렸다가 발밑으로 조여 붙은 채 남는다. 그 안의 적병이 모두 이 장수를 본다
  taunt(fx, S) { const p = fx.piece('st-fang'), q = fx.piece('st-fang'), T = paint(S.id ? rowOfId(S.id) : 'blood'), r = S.r || 20; let n = 0; hold(fx, S, [p, q], (t, dt, w, k, out) => { p.at(w.x, w.z, 1, 0, 0, 0, r + 1.5, r + 1.5).t(t, out).P(r * easeOut(t / .28, 3), T.row, .92 - .42 * smooth(.9, 1.8, t), 1.5 + r * .045).Q(.5, .55); q.at(w.x, w.z, 1, 0, 0, 0, 6, 6).t(t, out).P(4.2 + .18 * Math.sin(t * 7), T.row, k, .95).Q(-1.6, 0); if (!out) for (n += dt * 7; n >= 1; n--) { const a = rnd() * TAU, c = Math.cos(a), s = Math.sin(a), X = w.x + c * r * rr(.5, 1), Z = w.z + s * r * rr(.5, 1); fx.glow.seek(T.gather, 0, X, fx.h(X, Z) + rr(.5, 2.2), Z, w.x + c * 3, w.y + 1.2, w.z + s * 3, rr(.7, 1.1)); } }); },
  // 부적 석 장이 돌며 기를 묶는다. 풀리면 타 버린다
  seal(fx, S) { const p = fx.piece('st-paper'), g = fx.piece('st-aim'), T = paint(S.id ? rowOfId(S.id) : 'spirit'); p.u.uMap.value = papers(); let done = 0; hold(fx, S, [p, g], (t, dt, w, k, out) => { p.at(w.x, w.z).t(t, out).P(2.35, w.h + 2.5, 1.9, 1.75).Q(3, 1 - easeOut(t / .3, 3), 0, 0); g.at(w.x, w.z, 1, 0, 0, 0, 8, 8).t(t, out).P(3.3, 4, T.row, .85).Q(1 - easeOut(t / .3, 3), .7, 0); if (out && !done) { done = 1; for (let i = 0; i < 12; i++) fx.fire.put(G.ember, 0, w.x + rs(2), w.y + rr(1.6, 3.6), w.z + rs(1.4), rs(2), rr(1, 4), rs(2), rr(.7, 1.2)); } }); },
  // 표식: 쐐기가 점점 조여 들고, 시간이 다하면 battle이 burst를 알려 준다
  mark(fx, S) { const g = fx.piece('st-aim'), T = paint(S.id ? rowOfId(S.id) : 'blood'), p = SIGN[S.id] ? fx.piece('st-sign') : null; if (p) p.u.uMap.value = glyph(SIGN[S.id]); hold(fx, S, p ? [g, p] : [g], (t, dt, w, k, out) => { const left = S.left(); g.at(w.x, w.z, 1, 0, 0, 0, 9, 9).t(t, out).P(3.5, 3, T.row, 1).Q(1 - easeOut(t / .3, 3), 1.2, left < 1.2 ? 26 : 5); p?.at(w.x, w.z).t(t, out).P(1.05 * (left < 1.2 ? 1 + .1 * Math.sin(t * 24) : 1), 7.7 + w.h, T.row, clamp01(t / .16)).Q(-.05); }); },
  // 약점: 푸른 금이 간 과녁
  vuln(fx, S) { const g = fx.piece('st-aim'), T = paint('blue'); let n = 0; hold(fx, S, [g], (t, dt, w, k, out) => { g.at(w.x, w.z, 1, 0, 0, 0, 8, 8).t(t, out).P(2.9, 4, T.row, .95).Q(1 - easeOut(t / .28, 3), -1.4, 8); if (!out) for (n += dt * 5; n >= 1; n--) fx.glow.put(M.chip, 0, w.x + rs(1.1), w.y + rr(1.2, 3.8), w.z + rs(.8), 0, 0, 0, rr(.7, 1.3)); }); },
  // 힘이 빠짐: 기운이 아래로 흘러내린다
  weak(fx, S) { let n = 0; hold(fx, S, [], (t, dt, w, k, out) => { if (!out) for (n += dt * 11; n >= 1; n--) fx.glow.put(M.drip, 0, w.x + rs(1.5), w.y + rr(2.4, 4.4), w.z + rs(1), 0, -rr(4, 8), 0, rr(.7, 1.2)); }); },
  // 느려짐: 발밑에 감기는 흙바람
  slow(fx, S) { const T = paint(S.id ? rowOfId(S.id) : 'steel'); let n = 0; hold(fx, S, [], (t, dt, w, k, out) => { if (!out) for (n += dt * 13; n >= 1; n--) { const a = rnd() * TAU; fx.soft.orbit(G.orbitDust, 0, w.x, w.y + .4, w.z, rr(1.5, 2.6), 1.2, .5, rr(.35, .6), a); if (rnd() < .4) fx.glow.orbit(T.orbit, 0, w.x, w.y + rr(.3, 1.2), w.z, 2.2, 1.6, .2, rr(.6, .9), a); } }); },
  // 보호막: 남은 만큼 짙고, 맞으면 번쩍인다
  shield(fx, S) { const p = fx.piece('st-shell'), row = S.id ? rowOfId(S.id) : R.gold; let was = 1, hit = 0; hold(fx, S, [p], (t, dt, w, k, out) => { const v = S.frac(); if (v < was - .004) hit = 1; was = v; hit = Math.max(0, hit - dt * 4); p.at(w.x, w.z).t(t, out).P(2.7 * (.6 + .4 * easeOut(t / .25)), 5.2 + w.h, Math.max(.12, v), row).Q(.35, hit); }); },
  // 쓰러지지 않는 몸: 금빛 불길이 등 뒤에서 솟고 불티가 오른다
  undying(fx, S) { const p = fx.piece('aura'), q = fx.piece('st-fang'); let n = 0; hold(fx, S, [p, q], (t, dt, w, k, out) => { p.at(w.x, w.z).t(t, out).P(2.6, 6.6 * (.7 + .3 * easeOut(t / .3)), .92 * k, R.sun).Q(1.5, .7); q.at(w.x, w.z, 1, 0, 0, 0, 5, 5).t(t, out).P(3.4, R.sun, .9 * k, .7).Q(2.2, 0); if (!out) for (n += dt * 26; n >= 1; n--) fx.fire.put(G.ember, 0, w.x + rs(1.7), w.y + rr(.2, 2), w.z + rs(1.1), 0, rr(3, 7), 0, rr(.7, 1.3)); }); },
  // 숨은 우리 장수: 발밑으로 먹 연기가 조금씩 흐른다(적이 숨으면 아무것도 그리지 않는다)
  hide(fx, S) { let n = 0; if (S.team) { S.show = { dead: false, life: 0 }; return; } hold(fx, S, [], (t, dt, w, k, out) => { if (!out) for (n += dt * 9; n >= 1; n--) fx.soft.put(M.inkWisp, 0, w.x + rs(1.4), w.y + rr(.2, 1.4), w.z + rs(1), rs(1), rr(.2, 1), rs(1), rr(.35, .6)); }); },
};
export const SIGN = { saho: '虎', kkotsal: '花' };          // 표식마다의 글자
const KEYS = [['taunt', 'tauntT'], ['seal', 'sealT'], ['mark', 'markT'], ['vuln', 'vulnT'], ['weak', 'weakT'], ['slow', 'slowT'], ['shield', 'shieldT'], ['undying', 'undyT'], ['hide', 'hideT']], ON_FOE = new Set(['seal', 'mark', 'vuln']);

export class States {
  constructor(fx) { this.fx = fx; this.on = new Map(); this.who = new Map(); this.fans = [[], []]; this.tick = 0; }
  clear() { this.on.clear(); this.who.clear(); this.fans = [[], []]; }
  // 어느 무장기가 건 상태인지 적어 둔다(빛깔과 글자가 달라진다)
  note(e) { const t = ON_FOE.has(e.t) ? 1 - e.team : e.team, i = ON_FOE.has(e.t) ? e.foe : e.o; if (e.t === 'taunt' || e.t === 'shield' || ON_FOE.has(e.t)) this.who.set(e.t + t + (i | 0), e); if (e.t === 'barrage') this.fans[e.team ? 1 : 0][e.o | 0] = e; }
  fan(e) { return this.fans[e.team ? 1 : 0][e.o | 0]; }
  look(r, ox, tick, dt) {
    this.tick = tick; if (!r?.off) return; const now = F.uT.value;
    for (let t = 0; t < 2; t++) for (let i = 0; i < r.off[t].length; i++) {
      const o = r.off[t][i], up = !o.out && o.hp > 0 && o.st !== 'fall' && !r.over, veiled = t === 1 && (o.hideT | 0) > tick;
      for (const [k, f] of KEYS) {
        const id = k + t + i, S = this.on.get(id), live = up && (o[f] | 0) > tick && !(veiled && k !== 'hide') && !(k === 'shield' && !(o.shield > 0));
        if (live && S && S.end > 1e8) { if (S.show?.dead && now - S.t0 > 1) this.on.delete(id); continue; }
        if (live) { const e = this.who.get(id), fx = this.fx, Q = { t0: now, end: 1e9, team: t, id: e?.skill, r: e?.r, at: () => spot(fx, t, i, o.x + fx.ox, o.z), left: () => ((o[f] | 0) - this.tick) / 30, frac: () => clamp01((o.shield || 0) / (e?.max || Q.max)), max: o.shield || 1 }; this.on.set(id, Q); fx.safe(LOOK[k], Q); }
        else if (S && S.end > 1e8) { S.end = now; this.on.delete(id); }
      }
    }
    if (dt > 0 && r.st) this.men(r, ox, dt, tick);
  }
  // 묶인 병사는 머리 위가 돌고, 힘이 빠진 병사는 기운이 흘러내리고, 약해진 병사는 푸른 빛이 튄다. 몇 사람만 골라 그려도 떼 전체가 그렇게 보인다
  men(r, ox, dt, tick) { const H = r.haltT, W = r.weakT, V = r.vulnT; if (!H && !W && !V) return; const fx = this.fx; for (let i = 0; i < r.n; i++) { if (r.st[i] > 5) continue; const h = H?.[i] > tick, w = W?.[i] > tick, v = V?.[i] > tick; if (!h && !w && !v) continue; const q = rnd(); if (h && q < dt * 1.1) { const x = r.x[i] + ox, z = r.z[i]; fx.soft.put(M.halt, 0, x, fx.h(x, z) + 2.75, z, 0, .1, 0, .8); } else if (w && q < dt * 1.0) { const x = r.x[i] + ox + rs(.4), z = r.z[i]; fx.glow.put(M.drip, 0, x, fx.h(x, z) + rr(1.4, 2.3), z, 0, -rr(3, 5), 0, .7); } else if (v && q > 1 - dt * .9) { const x = r.x[i] + ox + rs(.3), z = r.z[i]; fx.glow.put(M.chip, 0, x, fx.h(x, z) + rr(.8, 2), z, 0, 0, 0, .7); } } }
}
