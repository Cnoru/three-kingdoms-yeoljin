// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 무장기 효과 가: 유비 관우 장비 조운 제갈량의 W와 E, 만인지적과 칠진칠출, 갈래의 연환참 일점창 투창. 이들의 Q는 kits-f.js와 kits-g.js, 나머지 R은 ults.js와 azure.js에 있다.
// 부르는 약속은 kits.js 머리글과 같다. 크기는 모두 규칙이 실제로 치는 자리(k)에 맞춘다. 길이는 m, 때는 초
import { F, V4, R, TAU, rnd, rr, rs, easeOut, clamp01, smooth, pen } from './core.js';
import { like } from './bits.js';
import { G } from './matter.js';
import { BIG } from './solids.js';
import { swath } from './kits-f.js';
import { BASE, CHEST, RAD, paint, side, ringDust, clods, sparks, embers, blast, fling, spot, span, push, lean, cut, chop, upright, slam } from './moves.js';
import { fly, streak, head, thud } from './flight.js';

const JADE = paint('jade'), GOLD = paint('gold'), BLOOD = paint('blood'), ICE = paint('ice'), SPIRIT = paint('spirit'), STEEL = paint('steel'), PALE = paint('pale'), PINK = paint('pink');
const peach = like(G.petal, { row: R.pink, v0: .97, s0: 1.35, s1: 1 }), scaleLeaf = like(G.leaf, { row: R.jade, v0: .7, s0: .9, s1: .6, life: .9 }), inkPuff = like(G.puff, { row: R.earth, v0: .46, v1: .74, alpha: .60 }), snow = like(G.mote, { row: R.ice }), calm = like(G.mote, { row: R.spirit, life: 1.5 }), dizzy = like(G.dizzy, { row: R.spirit });
const gush = like(G.crown, { v0: .96, v1: .66, s0: 1.5, s1: 3.2, life: .52 }), spout = (fx, x, z, k, wait = 0) => { const y = fx.h(x, z); fx.soft.put(gush, wait, x, y - .1, z, 0, 0, 0, k); for (let i = 0; i < 9 * k; i++) fx.glow.put(G.spray, wait + rnd() * .05, x + rs(.6), y + .4, z + rs(.4), rs(5), rr(4, 12), rs(4), k * rr(.7, 1.2)); };
const base = c => Math.atan2(c.dz, c.dx), ringAt = (fx, x, z, r, w, row, o = {}) => fx.stamp('ring', x, z, 1, 0, { box: [0, 0, r * 1.2 + 1, r * 1.2 + 1], P: [r, w, row, o.teeth || 0], Q: [o.from ?? .12, o.pow ?? 2.2, o.inner ?? .9], life: o.life ?? .6, wait: o.wait || 0 });
// 꽃잎이 한쪽으로(또는 둥글게) 흩날린다
const petals = (fx, g, x, y, z, n, v, u0, u1, r = .6, dx = 0, dz = 0, wait = 0) => { for (let i = 0; i < n; i++) { const a = rnd() * TAU, q = v * rr(.3, 1); fx.soft.put(g, wait + rnd() * .06, x + rs(r), y + rs(r), z + rs(r), Math.cos(a) * q + dx * v, rr(u0, u1), Math.sin(a) * q + dz * v, rr(.8, 1.35)); } };

// ───────── 제 조각
export function define(P) {
  // 팔괘의 원. uP=(반지름, 돌아간 각, 색띠, 그려진 정도 0~1) uQ=(밝기, 가운데 태극 0~1, 바탕의 그늘)
  P.decal('kaGua', /* glsl */`float bar(float d,float w){ float px=fwidth(d); return smoothstep(w+px,w-px*.3,d); }
  void main(){ float r=length(vP)/uP.x; if(r>1.05) discard; vec2 p=rot(vP,uP.y)/uP.x; float a=atan(p.y,p.x),n=texture(uNoise,vXZ*.11+uSeed).r,n2=texture(uNoise,vXZ*.47).g,k=(.13+.0065*uP.x)/uP.x,on=step(fract(a/TAU+.5),uP.w*1.02)*step(.001,uP.w),in_=smoothstep(1.02,.98,r);
    float ln=max(bar(abs(r-.965),k),max(bar(abs(r-.915),.42*k),max(bar(abs(r-.575),.62*k),bar(abs(r-.335),.75*k))));
    float s=(a/TAU+1.)*8.+.5,id=mod(floor(s),8.),f=(fract(s)-.5)*TAU/8.,q=0.,v=id<3.5?7.-id:id-4.; for(int j=0;j<3;j++){ float fj=float(j),rk=.655+.085*fj,bit=mod(floor(v/pow(2.,fj)),2.),L=abs(f*rk),b=bar(abs(r-rk),.017)*step(L,.150); if(bit<.5) b*=step(.026,L); q=max(q,b); }
    vec2 t=p/.30; float d=length(t),yin=step(0.,t.x); yin=mix(yin,1.,step(length(t-vec2(0.,.5)),.5)); yin=mix(yin,0.,step(length(t+vec2(0.,.5)),.5)); yin=mix(yin,0.,step(length(t-vec2(0.,.5)),.14)); yin=mix(yin,1.,step(length(t+vec2(0.,.5)),.14)); float tj=step(d,1.)*uQ.y;
    float br=brush(1.,a*uP.x*.05+n*.2,.5+.5*sin(r*uP.x*3.1)),wear=smoothstep(.16,.50,n2*.7+br*.35+.10),ink=max(ln,q)*wear*on; lay(ramp(uP.z,.04),in_*uQ.z*(.75+.5*n)*on); lay(ramp(uP.z,.10),smoothstep(.0,.35,ink)*.5); lay(ramp(uP.z,steps(.58+.34*n,5.,.4)),ink*.92); lay(ramp(uP.z,mix(.05,.80,yin)),tj*(.30+.42*wear)*on); L+=ramp(uP.z,.75)*(ink*uQ.x+exp(-abs(r-.965)*uP.x*1.1)*.16*uQ.x)*on; show(fray(n,uOut*1.1)*uAlpha,vFog); }`, { order: 14, seg: [36, 36], n: 4 });
  // 팔진도의 돌기둥 스물넷. uPil=(x, z, 높이, 향한 각) 먼 것부터. uP=(가라앉기 시작하는 때, -, 글자의 색띠)
  P.surf('kaPillar', /* glsl */`uniform vec4 uPil[24]; vec3 surf(vec2 uv,float i){ float j=floor(i/3.+.01),f=i-j*3.; vec4 q=uPil[int(j)]; float t=uAge-.06-.26*fract(j*.61803),up=smoothstep(0.,.15,t)*(1.+.10*sin(min(t,.6)*24.)*exp(-t*7.)),dn=smoothstep(uP.x,uP.x+.4,uAge-.1*fract(j*.37)),H=q.z*up*(1.-dn),hw=q.z*.175,hd=hw*.74; K=step(.02,H);
    vec2 a=vec2(cos(q.w),sin(q.w)),b=vec2(-a.y,a.x); vec3 o=vec3(q.x,gy(q.xy)-.1,q.y),c=cameraPosition-o; vec2 e=uv*2.-1.,p; float y=H,k=mix(1.,.84,uv.y); UV=uv; if(f<.5){ p=a*sign(dot(a,c.xz))*hd*k+b*e.x*hw*k; y=uv.y*H; } else if(f<1.5){ p=b*sign(dot(b,c.xz))*hw*k+a*e.x*hd*k; y=uv.y*H; } else p=(b*e.x*hw+a*e.y*hd)*.84; UV.y=f<1.5?1.-(1.-uv.y)*H/q.z:uv.y; return o+vec3(p.x,y,p.y); }`,
  /* glsl */`void main(){ float j=floor(vI/3.+.01),f=vI-j*3.; vec2 p=vUv; float n=texture(uNoise,p*vec2(.31,.62)+j*.37).r,n2=texture(uNoise,p*vec2(1.1,1.9)+j*.61).g,cr=texture(uNoise,p*vec2(.8,.5)+j*.23).a,sd=f<.5?.66:f<1.5?.36:.90,x=steps(sd+(n-.5)*.36+(n2-.5)*.18-(f<1.5?.20*(1.-p.y):0.),6.,.35); vec3 c=mix(ramp(11.,x),ramp(13.,x*.92),.66); c=mix(c,INK*2.,smoothstep(.075,.03,abs(cr-.5))*.55*step(f,1.5));
    float ex=min(p.x,1.-p.x),ey=f<1.5?1.-p.y:min(p.y,1.-p.y),ed=max(smoothstep(.085,.035,ex+(n2-.5)*.05),smoothstep(f<1.5?.030:.10,f<1.5?.010:.04,ey+(n2-.5)*.02)); c=mix(c,INK,ed*.88);
    float g=0.; if(f<1.5){ vec2 q=(p-vec2(.5,.70))*vec2(1.,1.); float id=mod(j,8.); for(int m=0;m<3;m++){ float fm=float(m),bit=mod(floor(id/pow(2.,fm)),2.),b=smoothstep(.026,.016,abs(q.y-(fm-1.)*.085))*smoothstep(.31,.27,abs(q.x)); if(bit<.5) b*=smoothstep(.03,.06,abs(q.x)); g=max(g,b); } g*=f<.5?1.:.7; } float pu=.75+.25*sin(uAge*3.+j); c=mix(c,INK,smoothstep(0.,.3,g)*.5); c=mix(c,ramp(uP.z,.82)*1.12,g*pu);
    put(c*mix(mix(vec3(1.),day(),.45),vec3(1.),g),uAlpha*(1.-uOut),.22*g,vFog); }`, { order: 26, seg: [1, 1], inst: 72, n: 2, pull: .3, uniforms: () => ({ uPil: { value: Array.from({ length: 24 }, () => V4()) } }) });
  // 오간 자리에 남는 가는 선. uP=(선두, 절반 폭, 색띠, 번쩍임)
  P.decal('kaLine', /* glsl */`void main(){ float x=vP.x,k=x/max(uP.x,.1); if(k<0.||k>1.) discard; float n=texture(uNoise,vec2(x*.07+uSeed,vP.y*.35)).r,m=texture(uNoise,vXZ*.42).g,y=vP.y-.20*sin(x*.33+uSeed*20.)-.10*sin(x*.9+uSeed*9.),w=uP.y*(.35+.65*smoothstep(0.,.22,k))*pow(max(1.-k,0.)*7.,.7)*(k>.857?1.:1./pow(max(1.-k,.001)*7.,.7))*(1.-.4*uOut)*(1.+.6*uP.w)*1.25,q=sat(.5+.5*y/max(w,.02)),st=brush(1.,x*.038+uSeed,q),s2=brush(4.,x*.055+uSeed*3.,q),d=abs(y)/max(w,.01)+(st-.5)*.55+(m-.5)*.25;
    lay(ramp(uP.z,.06),smoothstep(1.45,.80,d)*.55); lay(ramp(uP.z,steps(.30+.55*s2,5.,.45)),smoothstep(1.02,.72,d)*(.35+.65*smoothstep(.30,.55,st))); lay(mix(ramp(uP.z,.95),vec3(1.),.6),smoothstep(.52,.16,d)*smoothstep(.36,.62,s2+.25*uP.w)*.95); L+=ramp(uP.z,.75)*(exp(-d*d*1.4)*(.10+1.1*uP.w)); show(fray(n*.6+st*.4,uOut*1.12)*uAlpha,vFog); }`, { order: 14, seg: [30, 4], n: 12 });
  // 땅에서 솟는 창 일흔두 자루. uP=(선두의 거리, 길이, 절반 폭, 빠르기) uQ=(창의 길이, 서 있는 초, 굵기, 술의 색띠)
  P.surf('kaSpear', /* glsl */`vec3 surf(vec2 uv,float i){ float h=h11(i*3.7+uSeed*53.),h2=h11(i*7.9+uSeed*91.),h3=h11(i*1.31+uSeed*29.),d=1.5+(i+h*.9)/72.*(uP.y-2.),t=(uP.x-d)/uP.w,up=smoothstep(0.,.075,t),dn=smoothstep(uQ.y,uQ.y+.22,t); K=step(0.,t)*step(t,uQ.y+.21)*(1.+exp(-max(t,0.)*4.2)); float H=uQ.x*(.72+.5*h2),z=(fract(i*.61803+h3*.12)*2.-1.)*uP.z,s=1.+.10*sin(min(t,.5)*34.)*exp(-t*8.),y=(uv.y-1.)*H+H*(up*s*(1.-dn)),ln=(h-.5)*.42+uPlace.z*uCamR.x*.20;
    vec3 r=normalize(vec3(uCamR.x,0.,uCamR.z)); UV=uv; return W(d,0.,z)+r*((uv.x-.5)*uQ.z*2.+ln*(y+.2))+upv()*y; }`,
  /* glsl */`void main(){ float x=(vUv.x-.5)*2.,y=vUv.y,b=(y-.74)/.26,pr=y>.74?.70*pow(max(1.-b,0.),.86)*smoothstep(-.02,.20,b)+.03:y>.655?.44+.16*sin(x*9.+y*40.):.15,d=abs(x)/pr; if(d>1.) discard; vec3 c; if(y>.74){ c=ramp(13.,x<0.?.90:.52); c=mix(c,vec3(1.),smoothstep(.16,.03,abs(x))*.4); } else if(y>.655) c=ramp(uQ.w,.42+.28*step(x,0.)); else c=ramp(11.,.16+.26*step(x,0.)); c=mix(c,INK,smoothstep(.66,.90,d)*.9); float fr=sat(vK-1.); c=mix(c*mix(vec3(1.),day(),.35),ramp(15.,.72+.24*(1.-d)),fr*(y>.74?.34:.20)); put(c,uAlpha*(1.-uOut),.10*fr,vFog); }`, { order: 27, seg: [1, 10], inst: 72, n: 4, pull: .4 });
  // 날아가는 창 한 자루. uPlace=(x0,z0,x1,z1) uP=(창끝의 자리 0~1, 길이, 반폭, 술의 색띠) uQ=(시작 높이, 끝 높이, 솟는 만큼)
  P.surf('kaJav', /* glsl */`vec3 at(float k){ vec2 p=mix(uPlace.xy,uPlace.zw,k); return vec3(p.x,mix(uQ.x,uQ.y,k)+4.*uQ.z*k*(1.-k),p.y); }
    vec3 surf(vec2 uv,float i){ float D=max(distance(vec3(uPlace.x,uQ.x,uPlace.y),vec3(uPlace.z,uQ.y,uPlace.w)),.4); vec3 h=at(uP.x),t=normalize(at(uP.x+.01)-at(uP.x-.01)); UV=uv; return rib(h-t*(1.-uv.x)*uP.y,t,uv.y,uP.z); }`,
  /* glsl */`void main(){ float s=1.-vUv.x,q=vUv.y*2.-1.,pr=s<.22?.98*pow(s/.22,.75)*smoothstep(.235,.15,s)+.05:s<.32?.55+.18*sin(q*8.+s*60.-uAge*30.):.17,d=abs(q)/max(pr,.02); if(d>1.) discard; vec3 c=s<.22?mix(ramp(13.,q<0.?.92:.55),vec3(1.1),smoothstep(.25,.05,abs(q))*.8):s<.32?ramp(uP.w,.5+.25*step(q,0.)):ramp(11.,.20+.30*step(q,0.)); c=mix(c,INK,smoothstep(.66,.92,d)*.9); put(c*mix(vec3(1.),day(),.3),uAlpha*(1.-uOut),.06,vFog); }`, { order: 43, seg: [24, 1], n: 3, pull: 1.6 });
}

// ───────── 조운: 칠진칠출. 오간 자리마다 하늘빛 선이 하나씩 남고, 다섯이 모이면 한꺼번에 번쩍인다
const LINES = {};
function chiljin(fx, e) {
  const D = span(e), n = e.n || 5, i = e.i || 0, last = i >= n - 1, l = Math.hypot(e.tx - e.x, e.tz - e.z) || 1, c = { x: e.x, z: e.z, dx: (e.tx - e.x) / l, dz: (e.tz - e.z) / l }, key = e.team * 9 + (e.o || 0); if (!i || !LINES[key]) LINES[key] = { hit: 1e9 }; const S = LINES[key];
  const p = fx.piece('wake'), h = fx.piece('wake'), g = fx.piece('kaLine').at(c.x, c.z, c.dx, c.dz, l / 2, 0, l / 2 + .6, 3.8), q = fx.piece('wake'); p.u.uBox.value.set(1, 1, 0, 0); q.u.uBox.value.set(1, .7, 0, 0); let far = 0, d0 = 0; const y0 = fx.h(c.x, c.z), hold = D + .15 + (n - 1 - i) * .52 + .55;
  ringAt(fx, c.x, c.z, 5.6, .55, R.ice, { life: .42 }); fx.glow.put(ICE.star, 0, c.x, y0 + 2.5, c.z, 0, 0, 0, 1.5); ringDust(fx, c.x, c.z, .8, 7, 9);
  fx.run([p, h, q], D + .5, t => {
    const w = fx.whereIs({ team: e.team, off: e.o || 0 }); if (t < D + .03) far = w ? Math.max(far, Math.min(l, (w.x - c.x) * c.dx + (w.z - c.z) * c.dz)) : l * clamp01(t / D); const k = clamp01((t - D) / .34), [hx, hz] = side(c, far + .5 + k * 4, 0), hy = fx.h(hx, hz);
    p.u.uPlace.value.set(c.x, c.z, hx, hz); p.t(t, k).P(1, 21, 2.9, R.ice).Q(y0 + 2.2, hy + 2.2, 0, .10); h.u.uPlace.value.set(c.x, c.z, hx, hz); h.u.uBox.value.set(.9, .3, 0, 0); h.t(t, clamp01(k * 1.2)).P(1, 28, .85, R.blue).Q(y0 + 1.2, hy + 1.1, 0, -1.1); q.u.uPlace.value.set(c.x, c.z, hx, hz); q.t(t, clamp01(k * 1.5)).P(1, 24, .62, R.pale).Q(y0 + 3.5, hy + 3.3, 0, .22); p.mesh.visible = q.mesh.visible = k < 1; h.mesh.visible = k < .8 && far > 1;
    for (; d0 < far; d0 += .75) { const s = (rnd() < .5 ? -1 : 1) * rr(.5, 3.4), [X, Z] = side(c, d0, s), Y = fx.h(X, Z), v = Math.sign(s); fx.glow.put(ICE.dash, 0, X, Y + rr(.6, 4.2), Z, c.dx * rr(26, 44) - c.dz * v * 5, rs(1), c.dz * rr(26, 44) + c.dx * v * 5, rr(.7, 1.3)); fx.soft.put(rnd() < .6 ? G.puff : ICE.puff, 0, X, Y + .5, Z, c.dx * 5 - c.dz * v * 7, rr(.8, 2.4), c.dz * 5 + c.dx * v * 7, rr(.5, .85)); if (rnd() < .5) fx.fire.put(snow, rnd() * .1, X, Y + rr(.5, 3), Z, rs(2), rr(.5, 3), rs(2), rr(.7, 1.2)); }
  });
  fx.run([g], hold + .75, t => { const q = F.uT.value - S.hit, f = q >= 0 && q < .45 ? 1 - q / .45 : 0; g.t(t, smooth(hold, hold + .75, t)).P(Math.max(.2, Math.min(l, far + 1.2)), .95 + f * 1.1, R.ice, Math.max(clamp01(1 - (t - D) / .3) * .6 * (t > D * .8), f)); });
  fx.later(D, () => {
    const [X, Z] = side(c, l, 0), Y = fx.h(X, Z); fx.glow.put(ICE.star, 0, X, Y + 2.6, Z, 0, 0, 0, last ? 2.2 : 1.5); cut(fx, X, 2.4, Z, last ? 12 : 7.5, last ? 1.6 : .9, lean(fx, c.dx, c.dz) + (i % 2 ? .7 : -.7), R.ice, { bend: 1.05, life: last ? .5 : .32, draw: .05, core: .8 }); ringDust(fx, X, Z, 1, 8, 10);
    if (!last) return; S.hit = F.uT.value; ringAt(fx, X, Z, 16, 1.4, R.ice, { life: .8 }); ringAt(fx, X, Z, 11, .8, R.pale, { life: .7, wait: .08 }); sparks(fx, ICE.spark, X, Y + 2, Z, 34, 20, 2, 15, 1.4); for (let j = 0; j < 14; j++) fx.fire.put(snow, rnd() * .2, X + rs(3), Y + rr(.5, 4), Z + rs(3), rs(3), rr(1, 5), rs(3), rr(.9, 1.6));
  });
}
// ───────── 제갈량: 동남풍. 바람이 먼저 지나가며 깃발과 잎을 날리고, 불의 벽이 뒤를 따른다

// ───────── 장비: 만인지적
function maninLeap(fx, e) {
  BASE.leap(fx, e, { size: 1.35 }); const y = fx.h(e.x, e.z), l = Math.hypot(e.tx - e.x, e.tz - e.z) || 1, dx = (e.tx - e.x) / l, dz = (e.tz - e.z) / l, D = span(e); let n = 0; for (let i = 0; i < 9; i++) fx.soft.put(inkPuff, rnd() * .05, e.x + rs(1.5), y + .8, e.z + rs(1), -dx * rr(2, 9) + rs(4), rr(1, 5), -dz * rr(2, 9) + rs(4), rr(.9, 1.4));
  // 떨어질 자리의 그늘과 붉은 테
  fx.stamp('ring', e.tx, e.tz, 1, 0, { box: [0, 0, 26, 26], P: [23, .5, R.blood, 0], Q: [.55, 1.4, .5], life: Math.max(.35, D) }); fx.run([], D, (t, dt) => { const w = spot(fx, e.team, e.o, e.x, e.z); for (n += dt * 26; n >= 1; n--) fx.soft.put(inkPuff, 0, w.x + rs(1), w.y + rr(.6, 3), w.z + rs(.8), -dx * 5, rs(1.5), -dz * 5, rr(.55, .95)); });
}
function maninLand(fx, e) {
  const r = e.r || 23, x = e.x, z = e.z, y = fx.h(x, z), w = spot(fx, e.team, e.o, x, z), dir = e.team ? -1 : 1, g = fx.piece('burst').at(x, z, 1, 0, 0, 0, r * .8, r * .8); slam(fx, x, z, r, BLOOD, { crack: 1, hot: 1.1, rock: 1.7, dust: 1.4, life: 3.2 }); fx.run([g], 1.6, t => g.t(t, smooth(.7, 1.6, t)).P(r * .72, R.blood, .9, .85));
  for (let i = 0; i < 26; i++) { const ring = i < 9 ? .24 : i < 17 ? .50 : .80, a = i * 2.39996 + rs(.2), q = r * (ring + rs(.07)), C = Math.cos(a), S = Math.sin(a), X = x + C * q, Z = z + S * q, k = (1.05 - ring * .35) * rr(1.9, 2.8), t = ring * .17; fx.so.rise(i % 3 ? BIG.SPIKE : BIG.SLAB, t, X, fx.h(X, Z) - .15, Z, k * rr(.5, .7), k * rr(.75, 1.05), C, S, rr(.35, .75), rr(1.4, 2.2)); }
  for (const [t, k, row] of [[0, 1.12, R.blood], [.09, .92, R.pale], [.20, .70, R.blood]]) ringAt(fx, x, z, r * k, 1.3 - t * 2, row, { life: .62, wait: t, pow: 2.6 });
  chop(fx, w.x - dir * 1.5, z, dir, 0, 12.5, { from: 2.4, to: -.42, sweep: .09, tail: 2.3, tilt: 1.38, th: .46, h: 2, row: R.blood, life: .62 }); cut(fx, w.x + dir * 3, 5.2, z + .3, 15, .7, -dir * 1.18, R.pale, { bend: .05, life: .24, draw: .04, core: 1 }); fx.glow.put(BLOOD.star, 0, x + dir * 2, y + 2.6, z, 0, 0, 0, 4.4); fx.glow.put(BLOOD.glow, 0, x, y + 2, z, 0, 0, 0, 2.3);
  ringDust(fx, x, z, r * .2, 26, r * 1.35, inkPuff, 1.3, 3); sparks(fx, BLOOD.spark, x, y + 1.4, z, 30, 24, 4, 17, 1.5); embers(fx, x, y + 1, z, 3, 16, 16, 5, 14, BLOOD.mote, 1.3); clods(fx, x, z, r * .5, 26, 15, 7, 17, 1.5, .03); for (let i = 0; i < 12; i++) fx.soft.put(G.splinter, 0, x, y + 1, z, rs(15), rr(7, 15), rs(13), rr(.8, 1.4));
}

// ───────── 관우: 만군 속의 한 칼. 무거운 한 번으로 땅까지 가른다
function mangunRush(fx, e) { BASE.rush(fx, e, { size: 1.12 }); const D = span(e), f = spot(fx, 1 - e.team, e.foe, e.x + 10, e.z), l = Math.hypot(f.x - e.x, f.z - e.z) || 1, dx = (f.x - e.x) / l, dz = (f.z - e.z) / l; let n = 0; fx.run([], D + .1, (t, dt) => { const w = spot(fx, e.team, e.o, e.x, e.z); for (n += dt * 60; n >= 1; n--) { fx.soft.put(scaleLeaf, 0, w.x - dx * rr(0, 2), w.y + rr(.6, 4.4), w.z - dz * rr(0, 2) + rs(1), -dx * rr(2, 12) + rs(3), rr(-1, 4), -dz * rr(2, 12) + rs(3), rr(.8, 1.3)); fx.fire.put(JADE.mote, 0, w.x + rs(.8), w.y + rr(.6, 4.6), w.z + rs(.6), rs(2), rr(0, 3), rs(2), rr(.7, 1.3)); } }); }
function mangun(fx, e) {
  const [dx, dz] = push(e), f = spot(fx, 1 - e.team, e.foe, e.x, e.z), w = spot(fx, e.team, e.o, f.x - dx * 4, f.z - dz * 4), x = f.x, z = f.z, y = f.y, a0 = lean(fx, dx, dz), R1 = 6, Lg = 17;
  chop(fx, w.x, w.z, dx, dz, 11.4, { from: 2.75, to: -.40, sweep: .11, tail: 2.6, tilt: upright(fx, dx, dz), th: .50, h: 2.3, row: R.jade, life: .78, scale: 1 }); chop(fx, w.x, w.z, dx, dz, 7.2, { from: 2.4, to: -.35, sweep: .10, tail: 2.0, tilt: upright(fx, dx, dz) * .97, th: .30, h: 2.4, row: R.pale, life: .42, wait: .02 });
  cut(fx, x, 4.4, z + .2, 16, .62, a0 - 1.34 * (Math.cos(a0) < 0 ? -1 : 1), R.pale, { bend: .05, life: .30, draw: .045, core: 1, wait: .05 }); fx.glow.put(JADE.star, .04, x + dx * 1.5, y + 3.2, z + dz * 1.5, 0, 0, 0, 2.2); fx.glow.put(JADE.burst, .04, x + dx * 1.5, y + 2.4, z + dz * 1.5, 0, 0, 0, .9);
  // 갈라진 땅
  const g = fx.piece('gash').at(x, z, dx, dz, Lg / 2 - 2, 0, Lg / 2 + 1, 3), c = { x: x - dx * 2, z: z - dz * 2, dx, dz }; let d0 = 0; g.at(c.x, c.z, dx, dz, Lg / 2, 0, Lg / 2 + 1, 3); fx.run([g], 2.8, t => { const D = Lg * easeOut(clamp01((t - .05) / .20), 2); g.t(t, smooth(1.5, 2.8, t)).P(Math.max(.2, D), 1.25, R.jade, 1.5);
    for (; d0 < D; d0 += .85) for (const s of [-1, 1]) { const [X, Z] = side(c, d0, s * rr(.9, 1.5)), k = (1 - d0 / Lg * .55) * rr(1.3, 2.3); fx.so.rise(rnd() < .6 ? BIG.SLAB : BIG.SPIKE, 0, X, fx.h(X, Z) - .1, Z, k * .9, k, -dz * s, dx * s, rr(.45, .9), rr(1.3, 2)); fx.soft.put(G.puff, 0, X, fx.h(X, Z) + .5, Z, -dz * s * 7 + dx * 3, rr(1, 3), dx * s * 7 + dz * 3, rr(.6, 1)); if (rnd() < .7) fx.fire.put(JADE.mote, 0, X, fx.h(X, Z) + .5, Z, rs(2), rr(3, 9), rs(2), rr(.9, 1.5)); } });
  slam(fx, x, z, R1, JADE, { rock: 1.6, dust: 1, hot: 1, wait: .05 }); fling(fx, JADE.spark, x, y + CHEST, z, dx, dz, 26, 25, 1, 13, .8, 1.5); fling(fx, JADE.dash, x, y + CHEST, z, dx, dz, 12, 30, -1, 7, .5, 1.4); for (let i = 0; i < 16; i++) fx.soft.put(scaleLeaf, .03, x + rs(1), y + rr(1, 5), z + rs(1), dx * rr(2, 14) + rs(5), rr(1, 8), dz * rr(2, 14) + rs(5), rr(.9, 1.5)); fx.inkHit?.(x, y + CHEST, z, dx, dz, 1.6);
}
// ───────── 장비: 사모 난격. 붉은 별이 잇달아 터지는 찌르기
// ───────── 칼 장수: 연환참. 상앗빛 초승달 다섯이 돌아가며 핀다
function yeonhwan(fx, e) {
  const n = e.n || 5, i = e.i || 0, last = i >= n - 1, [dx, dz] = push(e), f = spot(fx, 1 - e.team, e.foe, e.x, e.z), a0 = lean(fx, dx, dz), b = Math.cos(a0) < 0 ? -1 : 1; BASE.strike(fx, e, { size: last ? 1.1 : 1.32, seed: 2 });
  if (!last) { cut(fx, f.x + dx * .3, f.h + CHEST, f.z + dz * .3, 8.4 + i * 1.5, 1.5 + i * .26, a0 + [.85, -.55, .15, -1.05][i % 4] * b, i % 2 ? R.gold : R.sun, { bend: .95, flip: i % 2 ? 1 : -1, life: .32, draw: .045, wait: .03, core: .7, fill: .6 }); ringAt(fx, f.x, f.z, 4.6 + i * .8, .6, R.pale, { life: .36 }); return; }
  const X = f.x + dx * 1.2, Z = f.z + dz * 1.2 + .2; for (let j = 0; j < 5; j++) { const p = a0 + b * (j * TAU / 5 + .5); cut(fx, X + Math.cos(p) * 5.6, f.h + 3.8 + Math.sin(p) * 4.9, Z, 13, 2.8, p - b * .62, j % 2 ? R.gold : R.pale, { bend: .82, flip: b, life: .64 - j * .035, draw: .06, wait: .02 + j * .038, core: .85, fill: .7 }); } slam(fx, f.x, f.z, 6, GOLD, { crack: 0, rock: .7, dust: .9, hot: .8, wait: .1, life: 1.4 }); ringAt(fx, X, Z, 12, 1.1, R.gold, { life: .65, wait: .1 }); fx.glow.put(PALE.star, .19, X, f.y + 3.5, Z, 0, 0, 0, 2.1);
}
// ───────── 창 장수: 투창. 창 한 자루가 곧게 날아가 꽂힌 채 떨린다. 비키면 땅에 비스듬히 박힌다
function tuchang(fx, e) {
  const q = fx.piece('dart'), g = fx.piece('dart'), h = fx.piece('helix'), p = fx.piece('kaJav'), b = fx.piece('orb'); let d0 = 1; q.u.uAlpha.value = .55; const quiver = t => Math.sin(t * 60) * .5 * Math.exp(-t * 7);
  const w = fly(fx, e, [q, g, h, p, b], { row: R.blood, from: 3.6, sink: 5, wide: 1.3, end: .95, miss: 1.25, lost: w => thud(fx, w, 1.3) }, (w, t) => {
    const o = Math.max(0, w.over), k = clamp01(o / .3), { dx, dz } = w; streak(q, w, 18, 2.2, R.blood, t, k, .12, .2); streak(g, w, 14, 1.2, R.sun, t, k, .02); head(b, w, .72, R.sun, t, { ahead: .4, tail: 2.2 });
    h.at(w.x0, w.z0, dx, dz).t(t, k).P(Math.min(13, w.d + .6), 2.0, 2.3, R.sun).Q(w.y - fx.h(w.x, w.z), w.d + .8, 26); h.mesh.visible = k < 1 && w.d > 1.5;
    if (w.over < 0) { const a = w.at(w.d - 6); p.u.uPlace.value.set(a[0], a[2], w.x + dx * .9, w.z + dz * .9); p.t(t, 0).P(1, 7.8, .74, R.blood).Q(a[1], w.y - .1, 0); }
    else if (w.hit) { const f = spot(fx, 1 - e.team, w.foe, w.x, w.z); p.u.uPlace.value.set(f.x - dx * 9, f.z - dz * 9, f.x, f.z); p.t(t, smooth(.6, .95, o)).P(1.10, 7.8, .70, R.blood).Q(f.y + CHEST + 3.1 + quiver(o), f.y + CHEST, 0); }
    else { p.u.uPlace.value.set(w.x - dx * 6, w.z - dz * 6, w.x + dx * .3, w.z + dz * .3); p.t(t, smooth(.8, 1.25, o)).P(1, 7.8, .70, R.blood).Q(fx.h(w.x, w.z) + 3.6 + quiver(o), fx.h(w.x, w.z) - .1, 0); }
    for (; d0 < w.d; d0 += 1.3) { const [X, Y, Z] = w.at(d0); fx.soft.put(G.puff, .04, X + rs(.5), fx.h(X, Z) + .3, Z + rs(.5), -dx * rr(1, 4), rr(.8, 2), -dz * rr(1, 4), rr(.5, .85)); fx.glow.put(rnd() < .5 ? GOLD.dash : BLOOD.dash, 0, X, Y + rs(1), Z, dx * rr(26, 40), rs(.8), dz * rr(26, 40), rr(.8, 1.3)); }
  }), { x0, z0, dx, dz, y } = w;
  fx.glow.put(GOLD.hoop, 0, x0 + dx * 2.8, y, z0 + dz * 2.8, 0, 0, 0, 1.1); fx.glow.put(BLOOD.star, 0, x0 + dx * 1.5, y, z0 + dz * 1.5, 0, 0, 0, 2.1); fx.glow.put(BLOOD.burst, 0, x0 + dx * 1.5, y, z0 + dz * 1.5, 0, 0, 0, 1.1); for (let i = 0; i < 9; i++) fx.soft.put(G.puff, 0, x0 - dx * rr(0, 2), fx.h(x0, z0) + .5, z0 + rs(1.4), -dx * rr(3, 9) + rs(2), rr(.8, 2.6), -dz * rr(3, 9) + rs(2), rr(.7, 1.1));
}
const tuchangHit = (fx, e) => { BASE.strike(fx, e, { shot: true, tone: 'blood', size: 1.5 }); const f = spot(fx, 1 - e.team, e.foe, e.x, e.z), y = f.y + CHEST; slam(fx, f.x, f.z, 5.6, BLOOD, { rock: .9, dust: .8, hot: .9, life: 1.8 }); fx.glow.put(GOLD.hoop, .03, f.x, y, f.z, 0, 0, 0, 1.7); };

// ───────── 유비: 단계 도약. 물보라를 차고 뛰어올라 덮친다
function dangyeLeap(fx, e) {
  BASE.leap(fx, e, { size: .95 }); const y = fx.h(e.x, e.z), D = span(e), l = Math.hypot(e.tx - e.x, e.tz - e.z) || 1, dx = (e.tx - e.x) / l, dz = (e.tz - e.z) / l; let n = 0; spout(fx, e.x, e.z, 2); for (let i = 0; i < 4; i++) { const a = (i + .5) / 4 * TAU; spout(fx, e.x + Math.cos(a) * 3, e.z + Math.sin(a) * 2.2, rr(.8, 1.1), .03 + rnd() * .04); } petals(fx, peach, e.x, y + 2, e.z, 16, 7, 1, 6, 1.4);
  fx.run([], D, (t, dt) => { const w = spot(fx, e.team, e.o, e.x, e.z); for (n += dt * 52; n >= 1; n--) { fx.glow.put(G.spray, 0, w.x + rs(1.6), w.y + rr(0, 1.6), w.z + rs(.8), -dx * rr(1, 7), rr(-3, 2), -dz * rr(1, 7), rr(.9, 1.6)); if (rnd() < .4) fx.soft.put(peach, 0, w.x + rs(1.4), w.y + rr(.5, 4), w.z + rs(.8), -dx * rr(1, 6), rs(1.5), -dz * rr(1, 6), rr(.8, 1.3)); } });
}
function dangyeLand(fx, e) {
  const r = e.r || 13, x = e.x, z = e.z, y = fx.h(x, z); slam(fx, x, z, r, JADE, { crack: 0, rock: .5, dust: .35 }); spout(fx, x, z, 2.7); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, q = r * .84; spout(fx, x + Math.cos(a) * q, z + Math.sin(a) * q, rr(1.1, 1.6), .13 + rnd() * .04); }
  for (const [t, k, row] of [[0, 1.1, R.water], [.07, .86, R.jade], [.17, .6, R.pink]]) ringAt(fx, x, z, r * k, 1.1, row, { life: .7, wait: t }); fx.glow.put(JADE.star, 0, x, y + 2.4, z, 0, 0, 0, 2.2); fx.glow.put(JADE.burst, 0, x, y + 1.8, z, 0, 0, 0, 1);
  petals(fx, peach, x, y + 2, z, 46, 15, 2, 9, 2); for (let i = 0; i < 26; i++) { const a = rnd() * TAU, q = rr(8, 19); fx.glow.put(G.spray, rnd() * .05, x, y + 1, z, Math.cos(a) * q, rr(5, 13), Math.sin(a) * q, rr(1, 1.7)); } fx.soft.puff(14, G.foam, 0, x, y + .5, z, r * .3, r * 1.1, .4, 2, .9);
}
// ───────── 제갈량: 팔진도. 팔괘의 원 위에 돌기둥 미로가 선다
function paljin(fx, c) {
  const { r, dur } = c.k, x = c.ax, z = c.az, y = fx.h(x, z), g = fx.piece('kaGua').at(x, z, 1, 0, 0, 0, r * 1.06, r * 1.06), m = fx.piece('mist').at(x, z, 1, 0); let n = 0;
  fx.run([g, m], dur + .9, (t, dt) => { const o = smooth(dur, dur + .9, t); g.t(t, o).P(r, 0, R.spirit, smooth(0, .42, t)).Q((.55 + .16 * Math.sin(t * 2.4)) * (t < .6 ? 1.6 : 1), 1, .34); m.t(t, o).P(r * .9 * smooth(0, .6, t) + .1, 1.6, .34, R.spirit).Q(.7, 1, .62); if (t < dur - .4) for (n += dt * 16; n >= 1; n--) { const a = rnd() * TAU, q = r * Math.sqrt(rnd()); fx.fire.put(calm, 0, x + Math.cos(a) * q, y + rr(.2, 1.5), z + Math.sin(a) * q, 0, rr(1.4, 3.6), 0, rr(.8, 1.4)); } });
  // 고리 셋에 틈을 두고 세운 돌기둥 스물넷. 바깥이 높다
  const S = [], e = fx.gfx.camera.matrixWorld.elements, s = fx.piece('kaPillar'); for (const [q, N, gap, h, off] of [[.95, 16, 4, 4.7, 0], [.62, 9, 4, 4.1, .35], [.31, 6, 3, 3.6, .1]]) for (let i = 0; i < N && S.length < 24; i++) { if (i % gap === gap - 1) continue; const a = (i + off) / N * TAU; S.push([x + Math.cos(a) * r * q, z + Math.sin(a) * r * q, h * rr(.92, 1.08), a]); } while (S.length < 24) S.push([x, z, .001, 0]); S.sort((a, b) => a[0] * e[8] + a[1] * e[10] - b[0] * e[8] - b[1] * e[10]); S.forEach((q, i) => s.u.uPil.value[i].set(q[0], q[1], q[2], q[3])); s.mesh.visible = true;
  fx.run([s], dur + .6, t => s.t(t, 0).P(dur - .1, 0, R.spirit)); S.forEach(([X, Z, h], i) => { if (h < .1) return; const t = .06 + .26 * (i * .61803 % 1); fx.soft.puff(3, G.puff, t, X, fx.h(X, Z) + .4, Z, .7, 6, .5, 2.4, .8); for (let j = 0; j < 2; j++) fx.soft.put(G.chunk, t, X + rs(.6), fx.h(X, Z) + .3, Z + rs(.4), rs(5), rr(4, 9), rs(4), rr(.7, 1.1)); fx.glow.put(G.glint, t + .1, X, fx.h(X, Z) + h, Z, 0, 0, 0, .9); });
  ringAt(fx, x, z, r * 1.05, .9, R.spirit, { life: .6 }); fx.glow.put(SPIRIT.star, 0, x, y + 3, z, 0, 0, 0, 3); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; fx.glow.put(SPIRIT.star, .12 + i * .045, x + Math.cos(a) * r * .78, y + 1.4, z + Math.sin(a) * r * .78, 0, 0, 0, 1.3); }
}

// ───────── 유비: 쌍검 가르기. 금빛 칼과 옥빛 칼이 X로 엇갈린다
// ───────── 관우: 언월참. 비늘 돋은 무거운 날이 위에서 비스듬히 내려온다
// ───────── 장비: 장팔 찌르기. 붉은 뱀이 몸을 비틀며 뻗는다
// ───────── 조운: 은창 세 줄기. 눈 깜짝할 사이의 세 번
// ───────── 제갈량: 제갈노. 별빛 화살 다섯이 한꺼번에
// ───────── 유비: 인의의 부름. 금빛과 옥빛 고리가 번지고 복사꽃이 우리 군사 위로 내린다
// ───────── 관우: 무성의 눈빛. 두 눈에서 뻗은 빛줄기 뒤로 옥빛 위엄이 번진다
function museong(fx, c) {
  const { r, a } = c.k, H = a * RAD / 2, p = fx.piece('roar').at(c.x, c.z, c.dx, c.dz), B = base(c), y = fx.h(c.x, c.z), E = [], o = spot(fx, c.team, c.off, c.x, c.z), hy = y + 4.25, sx = c.dx >= 0 ? 1 : -1; let n = 0, d0 = 2;
  for (const s of [-1, 1]) { const q = B + s * H * .52, e = [c.x + Math.cos(q) * r, c.z + Math.sin(q) * r], d = fx.piece('dart'), b = fx.piece('dart'); d.u.uBox.value.set(1, .15, 0, 0); b.u.uBox.value.set(0, -.6, 0, 0); E.push([d, b, e, c.x + c.dx * .5 + sx * .16 * s, c.z + c.dz * .5]); fx.glow.put(JADE.star, 0, c.x + c.dx * .55 + s * .32, hy + s * .05, c.z + c.dz * .55 + .2, 0, 0, 0, 1.05); fx.glow.put(G.glint, .06, c.x + c.dx * .55 + s * .32, hy, c.z + c.dz * .55 + .2, 0, 0, 0, 1.5); }
  fx.run([p, ...E.flatMap(q => [q[0], q[1]])], 1.25, (t, dt) => {
    p.t(Math.max(0, t - .05)).P(r * 1.02, H * .97, .62, R.jade).Q(1.5, .13); p.mesh.visible = t > .05 && t < 1.15; const u = easeOut(clamp01(t / .16), 2), k = smooth(.34, .66, t), w = 1 + .18 * Math.sin(t * 46); for (const [d, b, e, X, Z] of E) { const q = Math.max(.06, u * 1.16), FX = X + (e[0] - X) * q, FZ = Z + (e[1] - Z) * q, l = r * q * 1.02, fy = hy + (fx.h(e[0], e[1]) + .5 - hy) * Math.min(1, q); d.u.uPlace.value.set(FX, FZ, X, Z); b.u.uPlace.value.set(FX, FZ, X, Z); d.t(t * .3, k).P(1, l, .40 * w, R.pale).Q(fy, hy, 0, 0); b.t(t * .25, k).P(1, l, 1.75, R.jade).Q(fy, hy, 0, 0); b.u.uAlpha.value = .55; d.mesh.visible = b.mesh.visible = k < 1; }
    for (const D = r * easeOut(clamp01(t / .5), 2); d0 < D; d0 += .7) for (let i = 0; i < 1 + d0 * .07; i++) { const q = B + rs(H), C = Math.cos(q), S = Math.sin(q), X = c.x + C * d0, Z = c.z + S * d0, Y = fx.h(X, Z); fx.soft.put(rnd() < .5 ? JADE.puff : G.dust, 0, X, Y + .5, Z, C * 7, rr(.4, 1.6), S * 7, rr(.6, .95)); if (rnd() < .5) fx.fire.put(JADE.mote, 0, X, Y + rr(.5, 2), Z, 0, rr(2, 6), 0, rr(.8, 1.3)); }
  });
  ringAt(fx, c.x, c.z, 7, .7, R.jade, { life: .6 });
}
// ───────── 조운: 단기필마. 바람이 몸을 감고, 달리면 흰 띠가 뒤로 길게 끌린다
function dangi(fx, e) {
  BASE.self(fx, e); const D = span(e), w0 = spot(fx, e.team, e.o, e.x || 0, e.z || 0), g = fx.piece('gale').at(w0.x, w0.z, 1, 0), id = 'dg' + e.team + (e.o || 0); let px = w0.x, pz = w0.z, n = 0; ringAt(fx, w0.x, w0.z, 9, .6, R.ice, { life: .6 });
  fx.run([g], 1.2, t => { const w = spot(fx, e.team, e.o, w0.x, w0.z), k = clamp01((t - .6) / .6); g.at(w.x, w.z, 1, 0).t(t, k).P(5.2, 11, 5.4, R.ice).Q(.35 + .65 * easeOut(clamp01(t / .35), 2) + k * .3, .5, 2.4); });
  const s = fx.piece('gale').at(w0.x, w0.z, 1, 0); fx.run([s], D + .1, t => { const w = spot(fx, e.team, e.o, w0.x, w0.z), o = 1 - smooth(D - .5, D, t); s.at(w.x, w.z, 1, 0).t(t, 1 - o).P(2.7, 9, 4.6, R.ice).Q(1, .30, 2.2); s.u.uAlpha.value = .85 * o * smooth(.5, 1, t); s.mesh.visible = t > .5 && w.on && w.st !== 'fall'; });
  fx.run([], D, (t, dt) => { const w = spot(fx, e.team, e.o, w0.x, w0.z); if (!w.on || w.st === 'fall' || dt <= 0) return; const vx = (w.x - px) / dt, vz = (w.z - pz) / dt, v = Math.hypot(vx, vz); px = w.x; pz = w.z; if (v < 3 || v > 200) return; const dx = vx / v, dz = vz / v; fx.trail(id + 'a', w.x - dx, w.y + 3.3, w.z - dz, w.x - dx, w.y + 3.75, w.z - dz, [.8, 1.1, 1.3], .5, .55); fx.trail(id + 'b', w.x - dx * 1.4, w.y + 1.3, w.z - dz * 1.4, w.x - dx * 1.4, w.y + 1.6, w.z - dz * 1.4, [.5, .95, 1.3], .34, .45); for (n += dt * v * 1.1; n >= 1; n--) { fx.glow.put(ICE.dash, 0, w.x + rs(1), w.y + rr(.5, 4), w.z + rs(1), -dx * rr(2, 9), rs(.6), -dz * rr(2, 9), rr(.6, 1)); if (rnd() < .4) fx.fire.put(snow, 0, w.x + rs(1), w.y + rr(.4, 3), w.z + rs(.8), -dx * 2, rr(0, 1.4), -dz * 2, rr(.7, 1.1)); } });
}
// ───────── 제갈량: 공성계. 거문고 소리가 잔잔한 고리로 번지고 태극이 천천히 돈다
function gongseong(fx, c) {
  const { r } = c.k, x = c.x, z = c.z, y = fx.h(x, z), g = fx.piece('kaGua').at(x, z, 1, 0, 0, 0, r * 1.06, r * 1.06); let n = 0; fx.run([g], 2.4, (t, dt) => { g.t(t, smooth(1.4, 2.4, t)).P(r * easeOut(clamp01(t / .5), 2), .35 + t * .16, R.spirit, 1).Q(.55, 1, .30); if (t < 1.5) for (n += dt * 26; n >= 1; n--) { const a = rnd() * TAU, q = r * Math.sqrt(rnd()); fx.fire.put(calm, 0, x + Math.cos(a) * q, y + rr(.3, 2), z + Math.sin(a) * q, 0, rr(.8, 2.6), 0, rr(.8, 1.4)); if (rnd() < .4) fx.soft.put(peachSpirit, 0, x + Math.cos(a) * q, y + rr(2, 5), z + Math.sin(a) * q, rs(1), rr(-1.2, .4), rs(1), rr(.8, 1.2)); } });
  for (let i = 0; i < 6; i++) ringAt(fx, x, z, r * 1.04, .34, i % 2 ? R.pale : R.spirit, { life: .95, wait: i * .17, pow: 1.25, from: .05, inner: .3 }); fx.glow.put(SPIRIT.star, 0, x, y + 6.6, z, 0, 0, 0, 1.5);
}
const peachSpirit = like(G.petal, { row: R.spirit, v0: .95 });

// ───────── 창 장수: 일점창. 바늘 같은 한 점
function iljeom(fx, c) {
  const { L, v } = c.k, T = L / v, y = fx.h(c.x, c.z), p = fx.piece('dart'), s = fx.piece('dart'), h = fx.piece('hoops').at(c.x, c.z, c.dx, c.dz), q = fx.piece('helix').at(c.x, c.z, c.dx, c.dz), [ex, ez] = side(c, L, 0), [mx, mz] = side(c, 2, 0), y1 = fx.h(ex, ez) + 2.4; let d0 = 1; p.u.uBox.value.set(1, 1, 0, 0); s.u.uBox.value.set(.2, 1, 0, 0); swath(fx, pen.now, R.ice, { v, cool: .28, life: 1.5, soil: .95, lines: .6, light: .55 }); fx.glow.put(ICE.star, 0, mx, y + 2.6, mz, 0, 0, 0, 1.2); fx.glow.put(ICE.hoop, 0, mx, y + 2.6, mz, 0, 0, 0, .8);
  fx.run([s, p, h, q], T + 1.3, t => { const D = Math.min(L, v * t), k = clamp01((t - T) / .3); q.t(t, k).P(Math.min(15, D + 1), 2.1, 2.6, R.ice).Q(2.6, D + 1.2 + k * 2, 30); q.mesh.visible = k < 1; for (const [e, w, len, row] of [[s, 2.35, 24, R.blue], [p, 1.1, 26, R.ice]]) { e.u.uPlace.value.set(c.x, c.z, ex, ez); e.t(t, k).P(D / L, len, w, row).Q(y + 2.6, y1, 0, 0); e.mesh.visible = k < 1; } h.t(t, clamp01((t - T - .1) / .3)).P(5.5, 2.9, v, R.ice).Q(0, 2.6, L, .42); h.mesh.visible = t < T + .4; for (; d0 < D; d0 += 1) { const f = rnd() < .5 ? -1 : 1, [X, Z] = side(c, d0, f * rr(.3, 1.8)), Y = fx.h(X, Z); fx.glow.put(ICE.dash, 0, X, Y + rr(1, 3.6), Z, c.dx * rr(32, 48), rs(.6), c.dz * rr(32, 48), rr(.7, 1.2)); fx.soft.put(G.puff, 0, X, Y + .5, Z, c.dx * 4 - c.dz * f * 6, rr(.6, 2), c.dz * 4 + c.dx * f * 6, rr(.5, .75)); } });
  fx.later(T, () => { fx.glow.put(ICE.star, 0, ex, y1, ez, 0, 0, 0, 2.6); fx.glow.put(ICE.hoop, 0, ex, y1, ez, 0, 0, 0, 1.6); fx.glow.put(ICE.hoop, .07, ex, y1, ez, 0, 0, 0, 1); fling(fx, ICE.spark, ex, y1, ez, c.dx, c.dz, 20, 26, 0, 8, .5, 1.25); fling(fx, ICE.dash, ex, y1, ez, c.dx, c.dz, 8, 30, -2, 6, .5, 1.2); });
}
// ───────── 창 장수: 창의 숲
// ───────── 내보내기
export const CAST = { paljin, museong, iljeom };
export const RUSH = { mangun: mangunRush,};
export const STRIKE = { mangun, yeonhwancham: yeonhwan, tuchang: tuchangHit };
export const HUNT = { tuchang };
export const LEAP = { manin: maninLeap, dangye: dangyeLeap };
export const LAND = { manin: maninLand, dangye: dangyeLand };
export const ZIG = { chiljin };
export const SELF = { dangi };
// 눈빛에 굳었거나 속아서 멈춘 병사: 크게 터지지 않고 머리 위에 작은 표시만
const awe = (T, mark) => (fx, E) => { const n = Math.min(4, 1 + (E.n >> 1)); for (let i = 0; i < n; i++) { const x = E.x + rs(E.r * .8), z = E.z + rs(E.r * .8); fx.fire.put(mark, rnd() * .15, x, fx.h(x, z) + 3.1, z, 0, .3, 0, rr(.7, 1)); fx.fire.put(T.mote, 0, x, E.y + rr(.5, 2), z, rs(1), rr(1, 3), rs(1), rr(.7, 1.1)); } };
export const HITS = { museong: awe(JADE, like(G.dizzy, { row: R.jade })), gongseong: awe(SPIRIT, dizzy) };

// ───────── 소리
export const SND = {
  paljin: [['earth-crack', 1, .06], ['spirit', .7]], 
  museong: [['gong', 1], ['drum-big', .7, .05]], dangi: [['skill-wind', 1], ['shield-up', .5, .06]], 
  iljeom: [['wind-slash', 1], ['spear', .7, .04]], 
};
export const SND_AT = {
  strike: { tuchang: [['pierce-hit', 1]] },
  hunt: { tuchang: [['swing-big', 1], ['arrow-fly', .8, .06]] },
  leap: { manin: [['leap-up', 1], ['roar-wave', .5, .05]], dangye: [['leap-up', 1], ['water-wave', .7, .03]] },
  land: { manin: [['leap-land', 1], ['earth-crack', .7, .04], ['drum-big', .6, .08]], dangye: [['leap-land', 1], ['water-wave', .7, .04]] },
  zig: { chiljin: [['gallop-by', .9], ['wind-slash', .7, .04]] }, self: { dangi: [] },
};
