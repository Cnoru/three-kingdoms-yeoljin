// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 맞은 자리: 맞은 순간의 별빛, 불티, 조각, 발밑 먼지, 장수 칼의 붓 자국, 활 든 장수의 한 발, 돌격의 첫 충돌.
//   hits.look(v, r, k)      매 프레임(battleview.js). 계산이 적어 둔 r.hitT(맞은 틱), hitP(세기 0~1), hitA(밀려난 쪽), cause를 보고 그 틱이 지난 바로 그 프레임에 그린다. v는 전투 화면, k는 틱 사이(0~1)
//   hits.swing(v, r, e)     장수의 한 칼. n 맞은 수, kill 쓰러진 수만큼 붓 자국이 굵어진다
//   hits.duel(v, r, e)      장수끼리 무기가 맞부딪힘      hits.shot(v, r, e, o), hits.shothit(v, r, e)  활 든 장수의 한 발      hits.charge(v, r, e)  돌격의 첫 충돌
// 게임 시간은 건드리지 않는다. 별빛과 붓 자국은 이 파일의 셰이더 둘, 불티와 먼지는 bits.js의 층을 함께 쓴다. 크기는 m
import * as THREE from 'three';
import { F, R, MAN, TAU, Pool, material, rnd, rr, rs, wetAt, clamp01 } from './core.js';
import { like } from './bits.js';
import { G } from './matter.js';
import { PIECE } from './solids.js';
import { OFF } from '../../battle/officers.js';
import { K } from '../../battle/const.js';
import { VH, FH } from './glsl.js';

const TICK = 1 / 30, WIDE = Math.acos(OFF.arc), REACH = OFF.reach;             // 장수의 칼이 휩쓰는 절반 각과 닿는 거리(계산이 쓰는 그 값)
const STAR = 0, LENS = 1, SHOCK = 2;                       // 별빛, 꿰뚫은 줄기, 앞으로 밀려나는 초승달
const M = {
  spark: like(G.spark, { fin: 0, pull: 2.2, s0: .40, s1: .10, life: .27, grav: 20, stretch: .055 }), sparkR: like(G.spark, { fin: 0, pull: 2.2, s0: .40, s1: .10, life: .27, grav: 20, stretch: .055, row: R.fire, v1: .5 }),
  chip: like(G.splinter, { fin: 0, s0: .95, s1: .85, life: .8, pull: 1.2 }), plate: like(G.chunk, { fin: 0, row: R.steel, v0: .62, s0: .55, s1: .48, life: .8, pull: 1.2 }), clod: like(G.chunk, { fin: 0, s0: .46, s1: .38, life: .9 }),
  dust: like(G.puff, { fin: 0, s0: 1.0, s1: 3.0, life: .75, alpha: .58 }), wave: like(G.puff, { fin: 0, s0: 2.6, s1: 6.6, life: 1.0, alpha: .88, erode: .85, drag: 2.4, pull: 1.7 }), gust: like(G.dash, { fin: 0, s0: .60, s1: .14, life: .34, stretch: .11, add: .14, v0: 1, pull: 1.6 }),
  red: like(G.drop, { fin: 0, s0: .62, s1: .34, life: .42 }),
};

// ── 별빛 한 층. 한 벌에 네모 하나, 그리기 한 번
const VERT = VH + /* glsl */`
attribute vec4 i0,i1,i2,i3; varying vec2 vQ; flat varying vec4 vK; varying float vF,vA; flat varying vec2 vS;
void main(){ float t=uT-i0.w,k=t/i1.w; vQ=vec2(0.); vK=vec4(0.); vF=0.; vA=0.; vS=vec2(0.); if(t<0.||k>=1.){ gl_Position=NOWHERE; return; }
  vec3 d=vec3(i1.x,i1.z,i1.y); vec2 s=vec2(dot(d,uCamR),dot(d,uCamU)); float l=length(s); s=rot(l>.12?s/l:vec2(1.,0.),i3.z);
  float g=i2.x<.5?.86+.34*k:1.; vec2 q=position.xy*2.,h=vec2(i2.y*i2.z,i2.y)*.5*g,c=s*q.x*h.x+vec2(-s.y,s.x)*q.y*h.y; vec3 w=i0.xyz+uCamR*c.x+uCamU*c.y;
  vQ=q; vK=vec4(i2.x,i2.w,i3.x,i3.y); vA=k; vS=vec2(i2.z,i2.y); vF=fogAmt(w,1.); gl_Position=proj(w,i3.w); }`;
const FRAG = FH + /* glsl */`
varying vec2 vQ; flat varying vec4 vK; varying float vF,vA; flat varying vec2 vS;
void main(){ vec2 p=vQ; float k=vA,px=max(max(length(dFdx(p)),length(dFdy(p))),.002),a=0.,x=0.,ink=0.,hole=0.,sd=vK.y;
  if(vK.x<.5){ // 빛살: 가는 살이 여럿이고, 힘이 뻗은 쪽의 살이 훨씬 길다. 만화 같은 별이 되지 않게 검은 둘레를 두르지 않는다
    float r=length(p),an=atan(p.y,p.x)/TAU+.5,n=13.,u=an*n,id=floor(u),f=abs(fract(u)-.5)*2.,ce=cos(((id+.5)/n-.5)*TAU),L=(.26+.44*h11(id*3.7+sd*91.))*(.62+.85*pow(max(ce,0.),1.6)); L=min(L,.97);
    float Rr=.10+max(L-.10,0.)*pow(1.-f,3.1),sl=max(L-.10,0.)*3.1*pow(1.-f,2.1)*2.*n/(TAU*max(r,.04)),e=max((Rr-r)/sqrt(1.+sl*sl),.10-r); hole=smoothstep(.42,1.,k)*1.02; a=smoothstep(-px,px,e+px*.35)*smoothstep(-px*2.,px,L-r)*smoothstep(hole-.10,hole+.02,r/max(Rr,.05)+step(hole,.001))*(1.-.35*smoothstep(.3,.95,r)); x=clamp(1.20-r*.62,.66,1.);
  } else if(vK.x<1.5){ // 줄기: 꼬리는 가늘고 머리는 두껍다. 머리가 먼저 뻗고 꼬리가 따라간다
    float s=p.x*.5+.5,hd=smoothstep(0.,.18,k+.12),tl=smoothstep(.30,1.,k)*.96,q=(s-tl)/max(hd-tl,.02),w=q>0.&&q<1.?pow(q,1.2)*pow(1.-q,.80)*3.1:0.,n=texture(uNoise,vec2(s*vS.x*.09+sd,p.y*.30)).a,n2=texture(uNoise,vec2(s*vS.x*.22+sd*3.,p.y*.8)).g,e=w*(.40+.62*n+.30*n2)-abs(p.y); a=smoothstep(-px,px,e+.07*step(.01,w))*smoothstep(.0,.35,q+n2*.5-.12); ink=smoothstep(.01+px,-.03,e)*.8; x=.60+.44*smoothstep(0.,.40,e);
  } else { // 앞으로 밀려나는 초승달
    vec2 c=p-vec2(-.55,0.); float r=length(c),an=abs(atan(c.y,c.x)),g=1.-pow(1.-k,2.4),Rr=.55+.92*g,th=(.36-.26*k)*pow(max(cos(an*1.25),0.),1.15),n=texture(uNoise,vec2(an*.5+sd,r*.4)).a,e=th*(.7+.5*n)-abs(r-Rr+th); a=smoothstep(-px,px,e+.05)*step(an,1.25)*(1.-smoothstep(.55,1.,k)*.6); ink=smoothstep(.02+px,0.,e); x=.70+.30*smoothstep(0.,.10,e);
  }
  a*=vK.w; if(a<.02) discard; vec3 c=mix(ramp(vK.z,x),INK*1.6,ink); put(c*(1.+.55*(1.-ink)*smoothstep(.80,1.,x)),a,.10*(1.-ink),vF); }`;

// 장수의 한 칼: 몸 앞을 휩쓴 굵은 붓 자국. uP=(바깥 반지름, 머리의 각, 꼬리의 각, 두께 비율) uQ=(꼬리의 높이, 머리의 높이, 색띠, 세기 0~1)
export function defineHits(P) {
  P.surf('brush', /* glsl */`vec3 surf(vec2 uv,float i){
    i=1.-i; float s=uv.x,a=mix(uP.z,uP.y,s),sh=smoothstep(0.,.46,s)*(1.-.62*smoothstep(.86,1.,s)),th=uP.w*sh*(1.+.26*i),r=uP.x*(1.+.035*i)*(1.-th*(1.-uv.y)); UV=uv; return W(cos(a)*r,mix(uQ.x,uQ.y,s)-i*.12+uv.y*th*uP.x*.16,sin(a)*r); }`,
  /* glsl */`void main(){ float s=vUv.x,v=vUv.y,ln=uP.x*abs(uP.y-uP.z)*.115,sd=uSeed; float b=brush(0.,s*ln+sd,v),d=brush(2.,s*ln*.9+sd*3.,v),n=texture(uNoise,vec2(v*.30+sd,s*ln*.8)).a,m=n*.45+d*.55,go=sat((1.-s)*.92-.30+uOut*1.45),tip=smoothstep(1.,.965,s);
    if(vI<.5){ put(INK*1.4,smoothstep(.10,.42,b*.6+.5*v)*fray(m,go*1.05)*tip*uAlpha*.50,0.,vFog); return; }
    float body=smoothstep(.12,.28,b*.50+.60*v+d*.28-.12),x=steps(.58+.34*v+.14*uQ.w+(n-.5)*.30,7.,.5),edge=smoothstep(.60,.76,v+(n-.5)*.22); vec3 c=mix(ramp(uQ.z,x),vec3(1.),edge*.94); c=mix(INK*2.,c,smoothstep(.05,.20,v+(d-.5)*.20)); float dry=mix(smoothstep(.34,.62,d*.7+n*.5),1.,smoothstep(.18,.62,v)); put(c*(1.+.55*edge),body*dry*fray(m,go)*tip*uAlpha*mix(.34+.30*d,1.,smoothstep(.40,.72,v)),.06+.22*edge,vFog); }`, { order: 41, seg: [40, 3], inst: 2, n: 6, pull: 3.2 });
}

// 칼이 닿는 tick까지 더 돌아설 각(rad). 돌아서며 벨 때 붓 자국의 첫 조각이 등 뒤에 보이지 않게, 다 돌아섰을 때의 쪽으로 긋기 시작한다.
// 바라볼 쪽을 고르는 순서는 officers.js의 fight와 같다: 가까운 적장, 겨눈 적병, 서 있으면 둘레의 적병, 달리면 달리는 쪽
function turnLeft(r, o) {
  const n = o.cutT - r.tick; if (!(n > 0)) return 0; const v = Math.hypot(o.vx, o.vz), man = !!o.cmd, a = man ? o.aimAt : null; let foe = null, m = K.duelR, x = o.vx, z = o.vz;
  for (const q of r.offs || []) if (q.team !== o.team && !q.out && !q.absent) { const d = Math.hypot(q.x - o.x, q.z - o.z); if (d < m) { m = d; foe = q; } }
  const fast = v > 4.3 && (man || foe?.flight >= 0); if (foe && !fast) { x = foe.x - o.x; z = foe.z - o.z; } else if (a?.i >= 0 && !fast) { x = r.x[a.i] - o.x; z = r.z[a.i] - o.z; } else if (v < 2.3) { if (!o.near) return 0; x = o._sx; z = o._sz; }
  if (!(Math.hypot(x, z) > .05)) return 0; const lim = (man ? 16 : 8) * n / 30, k = Math.atan2(o.fx * z - o.fz * x, o.fx * x + o.fz * z); return k > lim ? lim : k < -lim ? -lim : k;
}

export class Hits {
  constructor(fx, scene) {
    this.fx = fx; this.pool = new Pool(260, 4, new THREE.PlaneGeometry(1, 1)).attach(material({ vert: VERT, frag: FRAG }), 52, scene); fx.pools.push(this.pool);
    this.round = null; this.T = 0; this.cuts = new Map(); this.V = new Int32Array(1024); this.nick = 0; this.lens = 0; this.dim = 1; this.count = { mob: 0, cut: 0, arrow: 0, skill: 0 }; this.pan = 0; this.lag = 0; this.dimF = 1;      // lag: 효과의 시계는 이 프레임 끝에 흐른다. 그만큼 늦춰 적어야 사건이 난 프레임에 0초째 모습이 보인다
  }
  clear() { this.round = null; this.cuts.clear(); }
  // 별빛, 줄기, 초승달 하나. (dx, dy, dz) 힘이 뻗은 쪽, size 높이(m), asp 가로세로 비, row 색띠
  mark(kind, x, y, z, dx, dy, dz, size, { asp = 1, row = R.sun, life = .085, alpha = 1, turn = 0, pull = 2.4, wait = 0 } = {}) {
    const T = F.uT.value + this.lag + wait, P = this.pool, i = P.next(T + life, 0), a = P.a; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = T; a[i + 4] = dx; a[i + 5] = dz; a[i + 6] = dy; a[i + 7] = life; a[i + 8] = kind; a[i + 9] = size * this.dimF; a[i + 10] = asp; a[i + 11] = rnd(); a[i + 12] = row; a[i + 13] = alpha; a[i + 14] = turn; a[i + 15] = pull;
  }
  sparks(n, x, y, z, dx, dz, v, k, row) { const g = this.fx.glow, b = row === R.fire ? M.sparkR : M.spark; for (let i = n + rnd() | 0; i > 0; i--) { const u = rr(.35, 1) * v, s = rs(.42) * u; g.put(b, this.lag - .018, x, y, z, dx * u - dz * s, rr(.05, .55) * v * .6 + rs(1), dz * u + dx * s, k * rr(.75, 1.25)); } }
  dust(x, z, dx, dz, n, k) { const fx = this.fx; if (wetAt(x, z)) return fx.splash(x, z, .35 * k); const y = fx.h(x, z); for (let i = n + rnd() | 0; i > 0; i--) fx.soft.put(M.dust, this.lag - .02, x + rs(.35), y + .3, z + rs(.3), dx * rr(1.5, 5) + rs(1.4), rr(.4, 1.3), dz * rr(1.5, 5) + rs(1.2), k * rr(.75, 1.1)); }

  // 사람 하나가 맞은 자리. p 세기 0~1, how 0 병사 1 장수의 칼 2 무장기 3 화살 4 장수의 화살, foe 때린 쪽이 적이면 1, H 맞은 사람의 키, dead 이 한 대로 쓰러졌는지, full 다 그릴지
  spot(x, y, z, dx, dz, p, how, foe, H, dead, full) {
    const fx = this.fx, q = .5 + 1.5 * p, big = how === 1 || how === 4, row = foe ? R.fire : R.sun, X = x - dx * .22, Z = z - dz * .22 + .25, Y = y + H * (H > 2.6 ? .62 : .60) + rs(.12);
    if (how === 3) { this.mark(STAR, X, Y, Z, dx, .1, dz, .85 * q, { row: R.pale, life: .075 }); if (full) { this.sparks(2, X, Y, Z, dx, dz, 5, .7, row); fx.glow.put(M.red, 0, X, Y, Z, dx * rr(1, 4) + rs(1.5), rr(1, 3.4), dz * rr(1, 4) + rs(1.4), 1); this.dust(x, z, dx, dz, .7, .6); } return; }
    if (how === 2 && !full) { if (rnd() < .4) this.sparks(1, X, Y, Z, dx, dz, 7, .8, row); return; }
    this.mark(STAR, X, Y, Z, dx, .12, dz, (big ? 1.5 : how === 2 ? 1.25 : 1.12) * q * this.dim, { row, life: big ? .10 : .085, asp: 1.12 });
    if (!full) { this.sparks(1.5, X, Y, Z, dx, dz, 7, .8, row); return; }
    this.sparks(big ? 5 + 7 * p : 2.4 + 5 * p, X, Y, Z, dx, dz, 7 + 9 * p, .75 + .5 * p, row); if (p > .28) this.dust(x, z, dx, dz, big ? .7 + 1.4 * p : .2 + .9 * p, .55 + .4 * p);
    if (p > .4) { const n = 1 + 2.2 * p; for (let i = n + rnd() | 0; i > 0; i--) { const u = rr(2.5, 9) * (.5 + .6 * p); (rnd() < .55 ? fx.soft.put(M.plate, this.lag, X, Y, Z, dx * u + rs(2), rr(3, 7.5), dz * u + rs(2), rr(.8, 1.3)) : fx.soft.put(M.chip, this.lag, X, Y, Z, dx * u + rs(2), rr(3, 7), dz * u + rs(2), rr(.7, 1.1))); } }
    if (dead) { fx.glow.put(M.red, 0, X, Y, Z, dx * rr(2, 6) + rs(1.6), rr(1.4, 4.4), dz * rr(2, 6) + rs(1.5), 1.1); if (big || how === 2 ? rnd() < .62 : rnd() < .30) this.drop(x, y + H * .8, z, dx, dz, p, 1 - foe); }
    if (big && dead && this.lens > 0) { this.lens--; this.mark(LENS, x + dx * .9, Y, z + dz * .9 + .2, dx, .10, dz, .30, { asp: 9.5, row, life: .11, pull: 1.9 }); }
  }
  // 떨어져 나가는 투구, 창, 방패. 땅에 한참 남는다
  drop(x, y, z, dx, dz, p, side) { const so = this.fx.so; so.side = side; const u = rnd(), k = u < .40 ? PIECE.HELM : u < .78 ? PIECE.STICK : PIECE.SHIELD, v = 1.5 + 4 * p; this.fx.toss(k, 0, x, y, z, dx * v * rr(.5, 1.2) + rs(1.4), rr(4, 7.5), dz * v * rr(.5, 1.2) + rs(1.4), k === PIECE.SHIELD ? .72 : .92, .04, rr(9, 14)); so.side = undefined; }

  // 매 프레임: 새로 맞은 사람들과, 이제 칼을 뻗는 장수들
  look(v, r, k) {
    const T = r.tick, fx = this.fx, B = v.cs?.body; fx.so.caps = B?.on ? B.caps : null; fx.so.gear = B?.on && B.loose ? B.loose.fly ||= (...a) => B.loose.toss(...a) : null; this.lag = Math.max(0, (v.vdt || 0) - 1e-4); this.dimF = v.opt?.flash === false ? .62 : 1; if (r !== this.round) { this.round = r; this.T = T; this.cuts.clear(); let any = false; for (let i = 0; i < r.n && !any; i++) any = r.type[i] === 0; fx.so.shields = any; return; }      // 칼방패가 한 사람도 없는 싸움에서는 방패가 날지 않는다(3D일 때)
    for (let t = 0; t < 2; t++) for (const o of r.off[t]) if (o.st === 'attack' && o.atkK !== 'shot' && !o.out && o.hp > 0) { const c = this.cuts.get(o); if (c?.n !== o.atkN && (o.cutT - T) * TICK - v.acc <= .046 && o.cutT > this.T - 2) this.stroke(v, o, t); }
    if (T === this.T) return; const from = this.T, V = this.V, E = v.x0; this.T = T; let m = 0, men = 0, cut = 0, sk = 0, ar = 0, sx = 0;
    for (let i = 0; i < r.n && m < 1024; i++) if (r.hitT[i] > from && r.hitT[i] <= T) { V[m++] = i; const c = r.cause[i]; if (c === 1) men++; else if (c === 2) cut++; else if (c === 3 || c === 5) sk++; else ar++; }
    // 한 프레임에 다 그리는 수를 정한다. 넘치면 별빛만 남긴다
    const skip = Math.max(1, men / 9), sskip = Math.max(1, sk / 5), askip = Math.max(1, ar / 7); let a = 0, b = 0, c = 0, d = 0, g = 0; this.lens = 1;
    for (let j = 0; j < m; j++) {
      const i = V[j], cs = r.cause[i], x = r.px[i] + (r.x[i] - r.px[i]) * k + E + v.dx[i], z = r.pz[i] + (r.z[i] - r.pz[i]) * k + v.dz[i], A = r.hitA[i], dx = Math.cos(A), dz = -Math.sin(A), foe = r.team[i] ? 0 : 1, cav = r.type[i] === 3 || r.mount?.[i] === 1, H = cav ? MAN * 1.43 : MAN, dead = r.st[i] === 10 || r.hp[i] <= 0; let how = 0, full = false; sx += x;
      if (cs === 2) { how = 1; full = b++ < 7; if (b > 3) this.dim = .58; } else if (cs === 6) { how = 4; full = true; } else if (cs === 3 || cs === 5) { how = 2; full = c++ % sskip < 1; } else if (cs === 4) { how = 3; full = d++ % askip < 1; } else { full = a++ % skip < 1; if (r.hitP[i] > .6 && ++g > 4) this.dim = .5; }
      fx.so.man = i; this.spot(x, fx.h(x, z) + r.y[i], z, dx, dz, r.hitP[i], how, foe, H, dead, full); this.dim = 1;
    } fx.so.man = undefined;
    if (m) { this.pan = sx / m; this.count.mob += men; this.count.cut += cut; this.count.skill += sk; this.count.arrow += ar; v.bs.melee?.(men, cut, ar, sx / m, v.time); }
    for (let t = 0; t < 2; t++) for (const o of r.off[t]) if (o.hitT > from && o.hitT <= T) { const q = v.oa.get(o.id); if (!q || q.x == null) continue; const dx = Math.cos(o.hitA), dz = -Math.sin(o.hitA), big = o.hitP >= .5; if (!big && v.time < this.nick) continue; if (!big) this.nick = v.time + .16; this.spot(q.x + (big ? 0 : rs(.8)), q.y + (big ? .3 : -.7 + rs(.3)), q.z + .3, dx, dz, o.hitP * (big ? 1 : .8), big ? 1 : 0, t ? 0 : 1, 4, false, big); }
  }
  // 붓 자국: 맞는 순간보다 .045초 먼저 긋기 시작해 맞는 순간에 거의 다 그어져 있고, 잠깐 머물다 꼬리부터 헤진다. 달리면서 베면 몸을 따라간다
  stroke(v, o, t) {
    const a = v.oa.get(o.id); if (!a || a.x == null) return; const fx = this.fx, p = fx.piece('brush'), sd = o.atkN & 1 ? 1 : -1, n = 1 + o.atkN % 3, c = { n: o.atkN, pow: 0, add: 0 }, late = Math.max(0, .045 - ((o.cutT - v.r.tick) * TICK - v.acc)), hi = sd * (n === 2 ? 1 : .5); this.cuts.set(o, c); const row = t ? R.blood : R.pale;
    fx.run([p], .30, s => { const u = s + late, q = clamp01(u / .05), e = 1 - (1 - q) * (1 - q), f = clamp01((u - .105) / .19), w = c.pow, x = a.x, z = a.z; let dx = Math.cos(o.face), dz = -Math.sin(o.face); if (!c.fix && (s < .05 || !c.dx)) { const k = turnLeft(v.r, o), cs = Math.cos(k), sn = Math.sin(k), q = dx * cs - dz * sn; dz = dx * sn + dz * cs; dx = q; c.dx = dx; c.dz = dz; }
      p.at(x, z, c.dx, c.dz); p.t(u, f).P(REACH * (.95 + .05 * e) + w * .2, sd * (-WIDE + 2 * WIDE * e + .10 * f), sd * (-WIDE + .9 * WIDE * f * f), .18 + .12 * w).Q(2.0 - hi * .8, 1.8 + hi * .8, w > .02 || c.hit == null || t ? row : R.steel, w); p.u.uAlpha.value = (c.hit === false ? .55 : 1) * Math.min(1, e * 2.4); }, this.lag);
  }
  swing(v, r, e) {
    const o = r.off[e.team][e.o]; if (!o) return; let c = this.cuts.get(o); if (!c || c.n !== o.atkN) { this.stroke(v, o, e.team); c = this.cuts.get(o); } if (!c) return; c.fix = 1; c.dx = Math.cos(e.face); c.dz = -Math.sin(e.face); c.hit = e.n > 0; c.pow = e.n ? Math.min(1, .16 + .05 * Math.min(6, e.n) + .14 * (e.kill || 0)) : 0; if (!e.n) return;
    const a = v.oa.get(o.id), dx = Math.cos(e.face), dz = -Math.sin(e.face), k = c.pow; if (!a || a.x == null) return;

    for (let i = 0; i < 3 + 7 * k; i++) { const s = rs(WIDE), u = rr(.7, 1) * REACH, X = a.x + (dx * Math.cos(s) - dz * Math.sin(s)) * u, Z = a.z + (dz * Math.cos(s) + dx * Math.sin(s)) * u; this.dust(X, Z, X > a.x ? .8 : -.8, .2, .8, .7 + .4 * k); }
  }
  // 두 장수의 무기가 맞부딪힘: 두 사람 사이에서 크게 한 번, 불티는 양쪽으로
  duel(v, r, e) {
    const a = v.oa.get(r.off[0][0]?.id), x = e.x + v.x0, z = e.z, y = this.fx.h(x, z) + 2.7, q = r.off[1 - e.team].find(o => o.hitT === r.tick), d = q ? Math.cos(q.hitA) < 0 ? -1 : 1 : e.team ? -1 : 1, p = Math.min(1, .55 + (e.dmg || 0) * .012), got = q?.hitP >= .5; if (!a) return;
    if (!got) this.mark(STAR, x, y, z + .4, d, .15, 0, 2.5 * (.6 + .6 * p), { row: e.team ? R.fire : R.sun, life: .11, asp: 1.15, pull: 3 }); if (got) this.mark(LENS, x + d * 1.6, y + .1, z + .4, d, .25, 0, .46, { asp: 9, row: R.pale, life: .12, pull: 3 });
    this.sparks(9 + 6 * p, x, y, z + .5, d, 0, 15, 1.3, e.team ? R.fire : R.sun); this.sparks(4, x, y, z + .5, -d, 0, 9, 1.1, R.sun); this.dust(x, z, d, 0, 3, .9);
  }

  // ── 활 든 장수의 한 발. 놓는 순간 활시위가 튕기고, 굵은 화살이 빛 꼬리를 끌고 날아가 꿰뚫는다
  shot(v, r, e) {
    const fx = this.fx, a = v.oa.get(r.off[e.team][e.o]?.id), x0 = e.x + v.x0, dx0 = e.tx - e.x, dz0 = e.tz - e.z, d = Math.hypot(dx0, dz0) || 1, dx = dx0 / d, dz = dz0 / d, nk = a && v.cs.nock?.(r.off[e.team][e.o].id), bx = nk ? nk[0] + dx * .5 : (a?.x ?? x0) + dx * 1.7, bz = nk ? nk[2] + dz * .5 : (a?.z ?? e.z) + dz * 1.7 + .3, by = nk ? nk[1] : fx.h(x0, e.z) + 3.1, row = e.team ? R.fire : R.sun;      // 3D 활이 있으면 그 활에서 나간다
    this.mark(STAR, bx + dx * .4, by, bz, dx, 0, dz, 1.5, { row: R.pale, life: .07, asp: 1.3, pull: 2.6 }); this.mark(LENS, bx + dx * 1.9, by, bz, dx, 0, dz, .40, { asp: 8, row, life: .11, pull: 2.6 }); this.sparks(5, bx, by, bz, dx, dz, 13, 1, row);
    const T = Math.max(.05, (e.t1 - e.t0) * TICK), ex = e.tx + v.x0, ey = fx.h(ex, e.tz) + 1.7, L = Math.min(17, d * .62), p = fx.piece('bolt'), late = Math.max(0, (r.tick - e.t0) * TICK + v.acc);
    fx.run([p], T + .16, s => { const u = Math.min(1, (s + late) / T), f = clamp01((s + late - T) / .15), h = u * d, y = by + (ey - by) * u; p.at(bx, bz, dx, dz).t(s, f).P(Math.max(.4, h - 1.5 * (1 - f)), L * Math.min(1, .25 + u * 1.6), .34, row).Q(y - fx.h(bx, bz), (ey - by) / d, 0, 0); }, this.lag);
  }
  shothit(v, r, e) {
    if (!e.n) return; const o = r.off[e.team][e.o], x = e.x + v.x0, z = e.z, ox = o ? o.x + v.x0 : x - 1, oz = o ? o.z : z, d = Math.hypot(x - ox, z - oz) || 1, dx = (x - ox) / d, dz = (z - oz) / d, y = this.fx.h(x, z) + 1.7, p = clamp01(e.p ?? .7), row = e.team ? R.fire : R.sun;
    this.mark(LENS, x + dx * 2.2, y, z + dz * 2.2 + .3, dx, .02, dz, .62, { asp: 11, row: R.pale, life: .14, pull: 2.6 }); this.sparks(8 + 5 * p, x, y, z + .3, dx, dz, 17, 1.2, row); this.dust(x + dx, z + dz, dx, dz, 3, .9);
  }

  // ── 돌격의 첫 충돌: 부딪힌 줄의 너비만큼 흙먼지 물결이 앞으로 밀려가고, 조각이 튄다. 앞줄이 날아가는 것은 계산이 한다
  charge(v, r, e) {
    const fx = this.fx, S = r.sqs[e.squad], dx = S?.ux ?? (e.team ? -1 : 1), dz = S?.uz ?? 0, w = Math.min(34, Math.max(6, e.w || 14)), p = e.p ?? .6, cav = e.cav, x = e.x + v.x0, z = e.z, n = Math.round(w * (cav ? 1.9 : 1.0)), row = e.team ? R.fire : R.sun;
    for (let i = 0; i < n; i++) { const s = ((i + rnd()) / n - .5) * w, h = rs(1.8), X = x - dz * s + dx * h, Z = z + dx * s + dz * h, y = fx.h(X, Z), u = rr(5, 17) * (.6 + .6 * p); if (wetAt(X, Z)) { fx.splash(X, Z, rr(.6, 1.2)); continue; } fx.soft.put(M.wave, this.lag - .05, X, y + .5, Z, dx * u, rr(.5, 2.4) * (.7 + .5 * p), dz * u + rs(1.4), rr(.6, 1.05) * (cav ? 1.05 : .72)); if (i % 2) fx.soft.put(M.clod, 0, X, y + .3, Z, dx * u + rs(3), rr(3.5, 8), dz * u + rs(2), rr(.8, 1.5)); if (i % 3 === 0) fx.glow.put(M.gust, 0, X, y + rr(.6, MAN), Z, dx * rr(16, 28), rs(1), dz * rr(16, 28), rr(.8, 1.3)); }

    for (let i = 0; i < (cav ? 2 : 1) + 2 * p; i++) { const s = rs(w * .42), X = x - dz * s, Z = z + dx * s, y = fx.h(X, Z) + MAN * .7; this.mark(STAR, X, y, Z + .3, dx, .1, dz, rr(1.5, 2.3) * (.7 + .5 * p), { row, wait: i * .012 }); this.sparks(4, X, y, Z + .3, dx, dz, 13, 1.1, row); if (rnd() < .6) this.drop(X, y + .4, Z, dx, dz, p); }
  }
}
// 활 든 장수의 화살: 짙은 테를 두른 빛 줄기와 그 앞의 화살. uP=(머리까지 간 거리, 꼬리 길이, 반폭, 색띠) uQ=(머리의 높이, 기울기)
export function defineBolt(P) {
  P.surf('bolt', /* glsl */`vec3 surf(vec2 uv,float i){ float s=1.-uv.x,x=max(uP.x-s*uP.y,0.),w=uP.z*pow(max(1.-s,0.),1.9)*smoothstep(0.,.07,s); return rib(W(x,uQ.x-(uP.x-x)*uQ.y,0.),vec3(uPlace.z,uQ.y,uPlace.w),uv.y,max(w,.0014*distance(W(x,uQ.x,0.),cameraPosition))); }`,
  /* glsl */`void main(){ float s=1.-vUv.x,e=abs(vUv.y*2.-1.),n=texture(uNoise,vec2(vUv.y*.3+uSeed,s*1.4-uAge*3.)).a,f=fray(n,sat(s*1.05-.18+uOut*1.2)),x=1.02-e*.55-s*.30; vec3 c=mix(ramp(uP.w,x),vec3(1.),smoothstep(.50,.15,e)*smoothstep(.75,.15,s)); c=mix(c,ramp(uP.w,.10),smoothstep(.70,.92,e)*.9); put(c*(1.+.4*smoothstep(.5,.1,e)),smoothstep(1.02,.86,e)*f*uAlpha,.12,vFog); }`, { order: 42, seg: [24, 2], n: 4, pull: 2 });
}
