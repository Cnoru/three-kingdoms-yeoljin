// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 알리고 쓰는 무장기(R)의 땅: 떨어지기 전에 그 넓이가 먼저 보인다. 적의 것은 붉게 오래, 우리 것은 금빛으로 잠깐.
//   테는 첫 프레임부터 온전하고 가장 밝다. 안은 쓰는 사람 쪽(둥근 것은 가운데)에서 차올라, 떨어지는 바로 그 순간 테에 닿는다. 그래서 언제인지가 숫자 없이 보인다.
//   적의 땅은 마지막 한 방이 떨어질 때까지 남는다(tailOf): 뛰어드는 것은 내려앉을 때 다 차고, 이어지는 차례(강화한 고리, 춤)는 그때마다 처음부터 다시 차고, 쏟아지는 것(별, 화살, 맹수)은 그치는 때까지 옅게 남는다.
//   나아가는 것(용, 철기, 물결, 회오리)은 아직 닿지 않은 앞쪽이 남았다가 지나가는 대로 꺼진다. 끊기면 0.2초 안에 테가 조각조각 흩어진다.
//   이어진 테: 이 안에 선 사람은 모두 쓰러진다.   끊어 그은 테: 이 안의 어딘가에 떨어진다(별, 요래요래, 맹수. 칠진칠출은 첫 길이 이어진 테, 오가며 더 뚫는 둘레가 끊어 그은 테)
//   const t = new Tells(fx); t.look(round, 구역 x)      매 프레임. 엔진의 o.warn { slot, x, z, ax, az, t0, t1 }만 보고 켜고 끈다(사건을 놓쳐도 어긋나지 않는다)
//   t.has(편, 무장기)   지금 알리고 있거나 막 떨어졌나      define(P)   이 파일의 판 둘(땅에 눕는 것, 사람들 위로 옅게 비치는 것)
// 땅은 때리는 순간의 테, 그림의 울타리와 같은 것(skills.js의 areaOf) 하나다. 그린 만큼이 곧 쓰러지는 만큼이다.
//
// 날아올 길: 적장이 장수를 노려 쏘고 던지는 것(shape.k 'foe', by 'shot' 'hook' 'leash')은 벼르는 동안(8틱) 그 길이 가는 붉은 줄로 땅에 비친다. 엔진이 벼르기 시작할 때 정한 쪽과 떠날 자리, 맞는 폭 그대로이고, 닿는 거리의 끝까지다. 날아가는 대로 지나간 데부터 꺼진다. 우리 것은 비치지 않는다.
//   t.wind(무장기, 규칙, x, z)   벼르기 시작했다(windUp)      t.shot(hunt 사건, 길)   하나가 떠났다(flight.js의 fly)      t.halt(편, 무장기)   벼르다 그만두었다(fx.cancel)
import { SK, SKILL } from '../../battle/const.js';
import { GRAND } from '../../battle/grand.js';
import { ZONE } from './glsl.js';
import { F, R, rnd, rr, rs } from './core.js';
import { G } from './matter.js';
import { areaOf, away, boxOf } from './skills.js';
import { ZIG } from '../../battle/area.js';

// 색띠, [테의 짙기, 처음부터 깔린 물감, 차오른 물감], 사람들 위로 비치는 정도. 0 우리 1 적
const LOOK = [{ row: R.gold, mix: [.92, .10, .20], up: .34 }, { row: R.blood, mix: [1, .22, .34], up: .46 }];
const BREAK = .22, AFTER = .16;                            // 끊긴 테가 흩어지는 시간, 떨어진 자리에 남는 시간(초)
const SOME = new Set(['stars', 'flit', 'bounce', 'beasts', 'device']), ACROSS = new Set(['belt', 'slit', 'wall']);      // 이 안의 어딘가에 떨어지는 것, 겨눈 곳을 가로지르는 띠(가운데에서 양 끝으로 찬다)
const RUNS = new Set(['line', 'dash', 'zig', 'fan', 'star', 'lanes', 'cross', 'converge', 'snake', 'curve', 'gust', 'storm', 'lunge', 'push', 'salvo']);      // 떨어진 뒤 v(m/s)로 나아가는 것
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), VANISH = .16, OVER = .24;      // 날아올 길이 걷히는 시간(초), 사람들 위로 비치는 정도

// 알림이 끝난 뒤(w.t1) 그 땅이 언제까지 위험한가. 엔진(cast.js, moves.js, grand.js)과 같은 셈이다
//   fly 뛰어올라 내려앉기까지(초)  v 휩쓸고 지나가는 빠르기(m/s, 둥근 것은 안에서 밖으로)  n, gap 이어지는 차례의 수와 사이(초), last 마지막 차례가 퍼지는 시간  hold 쉬지 않고 이어지는 시간(초)  go 장수와 함께 움직인다
// 금쇄진은 묶은 땅이 다시 다 찰 때 쇠문이 무너진다. 그 자리에 저마다의 그림이 끝까지 깔려 있는 것(불바다, 쇠사슬)은 남길 것이 없다
export function tailOf(s, w) {
  const h = s.shape, n = (SK.echo[s.echo] || [1]).length - 1, ring = SK.gap.ring / 30;
  switch (h.k) {
    case 'leap': return { fly: Math.round(clamp(Math.min(h.range || 99, Math.hypot(w.ax - w.x, w.az - w.z)) / h.v, .35, .9) * 30) / 30, n, gap: ring };
    case 'ring': return n ? { n, gap: ring, last: .27, go: true } : { v: h.r / .27 }; case 'dance': return { n: 1, gap: h.dur, go: true }; case 'spin': return { hold: h.dur, go: true };
    case 'star': return { v: h.v }; case 'flood': return { v: h.r * 30 / GRAND.flood }; case 'quake': return { v: h.r * 30 / (h.n * GRAND.ring) }; case 'belt': return { hold: GRAND.belt / 30 };
    case 'field': return SKILL[s.id]?.late ? { n: 1, gap: s.stun, last: .2 } : {}; case 'rain': return { hold: h.dur + .27 }; case 'barrage': case 'beasts': return { hold: h.dur }; case 'stars': case 'flit': return { hold: h.n * h.gap };
    default: return RUNS.has(h.k) ? { v: h.v || 0, n: h.k === 'line' ? n : 0, gap: (h.v > 90 ? SK.gap.shot : SK.gap.line) / 30 } : {};
  }
}

export function define(P) {
  // uP=모양의 크기 넷  uQ=(모양 0~7, 색띠, 나아가는 빠르기(없으면 0), 꼴 0 모두 1 어딘가 2 가로지르는 띠 3 둘레만)  uCol=(테, 바닥, 차오름)  uLife=떨어질 때까지의 시간  uCol2=(떨어진 뒤 더 위험한 시간, 이어지는 차례의 사이와 수. 없으면 0)  uOut=끊겨 흩어진 정도
  const body = ZONE + /* glsl */`void main(){
    float al,pe,sd; int K=int(uQ.x+.5),S=int(uQ.w+.5); float d=zone(K,vP,uP,al,pe,sd),px=.7*length(fwidth(vP)),T=max(uLife,.01),go=uAge-T,D=max(uP.x,1.),row=uQ.y,W=uCol2.r,G=uCol2.g,run=uQ.z,N1=uCol2.b*uCol2.g;
    float n=texture(uNoise,vXZ*.21).r,m=fbm(vXZ*.055),bl=h11(floor(pe/1.9)+floor(uSeed*97.)); d+=uOut*(2.-uOut)*(bl-.30)*2.6; if(d>1.5+px*3.) discard;      // bl: 끊기면 테가 1.9m 조각으로 갈라져 저마다 튄다
    // k 떨어지기까지의 몫. 이어질 차례가 남았으면(more) G초마다 처음부터 다시 찬다.  past 첫 차례가 지나간 곳, left 마지막 차례까지 다 지나가면 0, ebb 떨어진 뒤에는 안쪽이 옅어져 저마다의 그림에 자리를 내준다
    float more=step(.01,G)*step(0.,go)*step(go,N1-.005),k=more>.5?fract(go/max(G,.01)):sat(uAge/T),end=go-W;
    float past=go<=0.?0.:run>0.?1.-smoothstep(go*run-1.5,go*run+1.5,al):smoothstep(0.,.12,go),left=end<=0.?1.:run>0.?smoothstep(end*run-1.5,end*run+1.5,al):1.-smoothstep(0.,${AFTER.toFixed(2)},end),ebb=1.-past*(more>.5?.12:.52);
    float on=left*(1.-smoothstep(.45,1.,uOut)),in_=smoothstep(.06,-.06,d),calm=(1.-uOut)*(1.-uOut)*ebb;
    // 안쪽: 옅은 바닥, 차오른 자리, 그 앞줄, 테 안쪽으로 번진 물감. 앞줄은 테 쪽만 또렷하고 뒤로 풀린다: 둘째 테로 보이지 않는다
    float u=S==2?abs(al-D*.5)*2./D:sat(al/D),q=(k-u)*D*(S==2?.5:1.)+(m-.5)*1.6*(1.-k),full=smoothstep(-.12,.12,q)*step(.001,k),front=smoothstep(-.16,.04,q)*smoothstep(1.5,.12,q)*step(k,.985)*step(.02,k); if(S==3) full=front=0.; float some=S==1?.80:S==3?.50:1.;
    lay(INK,in_*uCol.g*.8*calm*some); lay(ramp(row,.42),in_*uCol.g*(.70+.6*n)*calm*some); lay(ramp(row,.47),in_*full*uCol.b*(.72+.56*n)*calm*some); if(S!=3) lay(ramp(row,.50),in_*exp(min(d,0.)*.85)*(.10+.24*k)*uCol.b*2.6*calm*some);
    if(run>0.&&K!=2&&K!=0&&S==0){ float N=K==1?max(1.,floor(uP.y/6.5+.5)):1.,h=uP.y/N*.5,y=K==1?abs((fract((vP.y/uP.y+.5)*N)-.5)*h*2.):sd,c=abs(fract((al+y*.8-uAge*11.)/5.4)-.5)*5.4; lay(ramp(row,.66),smoothstep(.46,.20,c+(n-.5)*.2)*smoothstep(h*.80,h*.62,y)*in_*uCol.b*1.05*calm); }      // 나아갈 쪽으로 흐르는 꺾쇠
    lay(ramp(row,.74),front*front*in_*.58*calm*uCol.r*some); L+=ramp(row,.55)*front*in_*.12*calm*some;
    // 테: 밝은 땅에서도 어두운 땅에서도 보이게 먹 띠 위에 밝은 획. 떨어질 때가 가까울수록 굵고 밝다. 화면을 벗어나는 큰 땅은 조금 더 굵다
    float hw=max(.25,px*1.5)*(1.+.45*k*k*ebb)*(S==1?1.2:S==3?1.4:1.)*(K==0||K==2?1.+.35*sat((uP.x-12.)/18.):1.),e=abs(d+hw),sg=fract(pe/3.4+uAge*.30),dash=S==1||S==3?smoothstep(0.,.06,sg)*smoothstep(S==1?.80:.70,S==1?.74:.64,sg):1.,br=dash*step(uOut*1.15,bl+.22)*uCol.r*(run>0.||G>0.?1.:1.-.28*past);
    float hot=max(smoothstep(T-.13,T,uAge)*(1.-smoothstep(.10,.24,go)),step(.01,G)*(more>.5?smoothstep(G-.13,G,k*G):step(N1,go)*(1.-smoothstep(N1+.12,N1+.26,go))))*(1.-uOut);      // 한 방이 떨어지는 순간마다 테가 하얗게 달아오른다
    float ln=smoothstep(hw,hw*.45,e+(n-.5)*.10),b=.74+.26*brush(1.,pe*.085+uSeed,.5+.5*(d+hw)/(hw*1.25)); lay(INK,smoothstep(hw*2.1+.30,hw*.85,e)*.62*br); vec3 c=mix(ramp(row,mix(.57,.66,k)),ramp(row,.84),smoothstep(hw*.42,hw*.08,e)*.62); c=mix(c,vec3(1.,.96,.88),hot*smoothstep(hw*.62,hw*.10,e)*.95); c=mix(c,ramp(13.,.62),uOut*.8);
    lay(c,ln*b*br); L+=ramp(row,.58)*ln*b*br*(.16+.46*k*k*k*ebb)*(1.-uOut); show(uAlpha*on,vFog*.5); }`;
  P.decal('tell', body, { order: 12, seg: [56, 28], n: 8 }); P.decal('tellUp', body, { order: 51, seg: [56, 28], n: 8, over: true });
  // 날아올 길. R의 붉은 땅과 같은 붓이지만 훨씬 옅다: 가는 테와 드문 꺾쇠, 끝은 둥글다. uP=(길이, 폭, 지나간 데(m), 색띠) uQ=(그어진 정도 0~1, 1이면 사람들 위에 비치는 판)
  const path = /* glsl */`void main(){
    float L0=uP.x,h=uP.y*.5,x=vP.x,y=abs(vP.y),row=uP.w,px=.7*length(fwidth(vP)),n=texture(uNoise,vXZ*.21).r,q=x-L0+h,d=q>0.?length(vec2(q,y))-h:y-h; if(d>.9+px*3.) discard;
    float seen=smoothstep(uP.z-.4,uP.z+1.8,x)*smoothstep(0.,3.,uQ.x*(L0+6.)-x)*smoothstep(1.4,4.6,x),in_=smoothstep(.06,-.06,d),low=1.-uQ.y;
    lay(INK,in_*.10*seen*low); lay(ramp(row,.44),in_*(.13+.07*n)*seen*low); lay(ramp(row,.50),in_*exp(min(d,0.)*1.5)*.30*seen*(.4+.6*low));
    float c=abs(fract((x+y*.8-uAge*13.)/8.)-.5)*8.; lay(ramp(row,.66),smoothstep(.50,.22,c+(n-.5)*.2)*smoothstep(h*.74,h*.50,y)*in_*.46*seen);
    float hw=max(.15,px*1.3),e=abs(d+hw),ln=smoothstep(hw,hw*.4,e+(n-.5)*.08); lay(INK,smoothstep(hw*2.2+.18,hw*.8,e)*.40*seen); lay(ramp(row,.64),ln*.88*seen); L+=ramp(row,.58)*ln*.16*seen; show(uAlpha*(1.-uOut),vFog*.5); }`;
  P.decal('path', path, { order: 12.4, seg: [44, 6], n: 6 }); P.decal('pathUp', path, { order: 51, seg: [44, 6], n: 6, over: true });
}
// 엔진의 areaOf(battle/area.js)와 같은 차례로 쪽과 자리를 정해서 얻는 울타리. 넓이가 없는 무장기는 null
export function groundOf(s, x, z, ax, az, dir = 1) {
  let dx = ax - x, dz = az - z, d = Math.hypot(dx, dz); if (d < .5) { dx = dir; dz = 0; d = 1; ax = x + dir; az = z; } dx /= d; dz /= d; if (s.range && d > s.range) { ax = x + dx * s.range; az = z + dz * s.range; }
  return areaOf(s, x, z, dx, dz, ax, az);
}
const turned = (f, a) => { const c = Math.cos(a), s = Math.sin(a); return { a: { x: f.a.x, y: f.a.y, z: f.a.z * c - f.a.w * s, w: f.a.z * s + f.a.w * c }, b: f.b, c: f.c }; };

export class Tells {
  constructor(fx) { this.fx = fx; this.on = new Map(); this.at = 0; this.r = null; this.paths = []; }
  clear() { this.on.clear(); this.r = null; this.paths.length = 0; }
  has(team, id) { for (const q of this.on.values()) if (q.team === team && q.id === id && q.off < 0) return true; return false; }
  look(r, ox) {
    this.at = F.uT.value; this.r = r; if (r.off) for (const L of r.off) for (const o of L) {
      const key = o.team * 8 + o.k, w = !r.over && !o.out && o.warn || null, q = this.on.get(key); if (q && q.w === w) continue;
      if (q?.w) { q.w = null; if (r.over || o.out || r.tick < q.t1) this.broke(q); else q.t2 = this.at + .5; } if (w) this.on.set(key, this.show(o, w, r, ox)); else if (q && (q.off >= 0 || this.at > q.t2)) this.on.delete(key);
    }
  }
  // 한 판을 빌려 울타리에 맞춘다. T 떨어질 때까지, v 나아가는 빠르기, W 그 뒤로 더 위험한 시간, gap 이어지는 차례의 사이. go: 떨어진 뒤 이때까지 장수를 따라간다, late: 첫 차례가 떨어진 뒤에야 제 짙기가 된다
  lay(L, f, team, { T, v = 0, style = 0, a = 1, W = 0, gap = 0, n = 0, go = 0, late = 0 }) {
    const K = LOOK[team]; for (const up of [false, true]) {
      const p = this.fx.piece(up ? 'tellUp' : 'tell'), u = p.u, [r, g, b] = K.mix; p.at(f.a.x, f.a.y, f.a.z, f.a.w, ...boxOf(f, 2.2)).P(f.b.x, f.b.y, f.b.z, f.b.w).Q(f.c.x, K.row, v, style); u.uLife.value = T; u.uCol2.value.setRGB(W, gap, n);
      u.uCol.value.setRGB(r, up ? 0 : g, up ? b * .3 : b); u.uAlpha.value = a * (up ? K.up : 1); L.push({ p, go, late, a: u.uAlpha.value });      // 사람들 위로는 테와 앞줄만 비친다: 싸움을 가리지 않는다
    }
  }
  show(o, w, r, ox) {
    const { fx } = this, s = o.sk[w.slot], h = s.shape, team = o.team ? 1 : 0, x = w.x + ox, z = w.z, f = groundOf(h, x, z, w.ax + ox, w.az, o.dir), T0 = Math.max(.05, (w.t1 - w.t0) / 30), q = { w, id: s.id, team, t1: w.t1, off: -1, f, t2: 0 }; if (!f) return q;
    // 우리 땅은 첫 한 방까지만 보인다: 비켜설 사람이 없다
    const t = tailOf(s, w), T = T0 + (t.fly || 0), n = team ? t.n || 0 : 0, W = team && t.hold || n * (t.gap || 0) + (n && t.last || 0), gap = t.v || t.hold || !n ? 0 : t.gap, style = SOME.has(h.k) ? 1 : ACROSS.has(h.k) ? 2 : 0, L = []; let end = T + W + (t.v ? (f.b.x + 3) / t.v : AFTER);
    this.lay(L, f, team, { T, v: t.v, style, W, gap, n, go: t.go ? T + (t.hold || n * t.gap) : 0 });
    if (h.k === 'zig') { const hold = h.n * (Math.ceil(h.L / h.v * 30) + 3) / 30, g = { a: { x: x + f.a.z * h.L * ZIG.at, y: z + f.a.w * h.L * ZIG.at, z: 1, w: 0 }, b: { x: h.L * ZIG.R, y: 0, z: 0, w: 0 }, c: { x: 0 } }; this.lay(L, g, team, { T, style: 3, W: team ? hold : 0 }); if (team) end = Math.max(end, T + hold + AFTER); }      // 첫 길을 뚫은 뒤에는 이 둘레 안을 오간다(gfx/aim.js의 겨눔과 같다)
    if (h.k === 'star' && s.echo) { const g = SK.gap.ring / 30; this.lay(L, turned(f, Math.PI / h.n), team, { T: T + g, v: t.v, late: T, go: T + g }); end += g; }      // 강화한 광풍난무: 빈 곳으로 한 번 더 뻗는다. 그 자리도 처음부터 보이되, 앞차례보다 옅고 늦게 찬다
    const follow = Math.max(...L.map(e => e.go)); let S = null, cut = -1; S = fx.run(L.map(e => e.p), 90, () => {
      const now = Math.max(0, (fx.tk - w.t0) / 30), at = F.uT.value; if (q.off < 0 && at - this.at > .3) q.off = at;      // 아무도 보지 않으면(판을 닫는 중) 거둔다
      const out = q.off < 0 ? 0 : Math.min(1, (at - q.off) / BREAK), R = this.r; if (cut < 0 && q.off < 0 && now > T0 + .15 && now < end - AFTER && R?.magic?.list && (R.over || o.out || !R.magic.list.some(e => e.o === o && e.id === s.id && !e.cut))) cut = now;      // 쓰던 장수가 쓰러졌거나 붙잡혀 끊겼다: 남은 땅을 바로 거둔다
      const c = now > T0 && now < follow && cut < 0 && !o.out ? fx.whereIs({ team: o.team, off: o.k }) : null; for (const { p, go, late, a } of L) { p.t(now, out); if (c && now < go) { p.u.uPlace.value.x = c.x; p.u.uPlace.value.y = c.z; } if (late) p.u.uAlpha.value = a * clamp(.62 + (now - late) * 4, .62, 1); if (cut >= 0) { p.u.uLife.value = Math.min(p.u.uLife.value, cut); p.u.uCol2.value.setRGB(0, 0, 0); p.u.uQ.value.z = 0; } }
      if (out >= 1 || q.off < 0 && now > (cut < 0 ? end : cut + AFTER)) if (S) S.life = 0;
    }); return q;
  }
  // ───────── 날아올 길
  wind(id, k, x, z) {
    const { fx } = this, r = fx.round, h = k.shape; let o = -1, d = 1e9; (r?.off?.[1] || []).forEach((q, i) => { const e = Math.hypot(q.x + fx.ox - x, q.z - z); if (!q.out && q.cast_?.id === id && e < d) { d = e; o = i; } });
    const c = r?.off?.[1]?.[o]?.cast_; if (!c || !h.w) return; const b = r.magic?.bolts?.find(b => b.team === 1 && b.dx === c.dx && b.dz === c.dz && b.go > r.tick);      // 맞는 폭이 없는 무장기는 적장을 따라간다: 길을 비추면 거짓이 된다
    this.path({ o, id, c, go: b?.go ?? r.tick + 8, x: b ? b.x + fx.ox : x, z: b ? b.z : z, dx: c.dx, dz: c.dz, L: h.range, W: h.w, left: -1, heads: [] });
  }
  // 하나가 떠났다. 벼르던 길이 그대로 이 길이 된다. 잇달아 쏘는 것은 마지막 하나가 지나갈 때까지 남고, 쪽이 달라진 것은 새 길을 얻는다
  shot(e, w) {
    if (!e.team || !w.line) return; const now = F.uT.value, o = e.o || 0, left = Math.max(0, (e.n || 1) - 1 - (e.i || 0)); let q = this.paths.find(q => q.o === o && q.id === e.skill && q.end === null && !q.show?.dead);
    if (q && q.left >= 0) { const X = w.x0 - q.x, Z = w.z0 - q.z; if (Math.abs(w.dx * q.dz - w.dz * q.dx) > .03 || Math.abs(Z * q.dx - X * q.dz) > .9) { q.left = 0; q = null; } }
    if (!q) { this.path({ o, id: e.skill, L: w.L, W: e.w || 4.4, left, last: now, heads: [w], quick: true, x: w.x0, z: w.z0, dx: w.dx, dz: w.dz }); return; }
    if (q.left < 0) { q.x = w.x0; q.z = w.z0; q.dx = w.dx; q.dz = w.dz; q.L = w.L; if (e.w) q.W = e.w; } else q.L = Math.max(q.L, (w.x0 - q.x) * q.dx + (w.z0 - q.z) * q.dz + w.L);
    q.left = left; q.last = now; q.heads.push(w);
  }
  halt(team, id) { if (team) for (const q of this.paths) if (q.left < 0 && (id === undefined || q.id === id)) q.end ??= F.uT.value; }
  path(q) {
    const { fx } = this, P = [fx.piece('path'), fx.piece('pathUp')]; q.end = null; P[1].u.uAlpha.value = OVER; this.paths = this.paths.filter(p => !p.show?.dead && p.show?.life > 0); this.paths.push(q);
    q.show = fx.run(P, 30, t => {
      const now = F.uT.value; let from = 0;
      if (q.left < 0 && !q.heads.length) { const o = fx.round?.off?.[1]?.[q.o]; if (!o || o.out || o.cast_ !== q.c || fx.tk > q.go + 6 || t > 1.5) q.end ??= now; }      // 끊겼거나, 때가 지났는데 아무것도 떠나지 않았다
      else {
        if (q.left > 0 && now - q.last > .7) q.left = 0; const H = q.heads.filter(w => w.over < 0); if (q.left <= 0) { from = H.length ? Math.min(...H.map(w => (w.x - q.x) * q.dx + (w.z - q.z) * q.dz)) : q.L; if (!H.length) q.end ??= now; }
      }
      const out = q.end === null ? 0 : Math.min(1, (now - q.end) / VANISH); if (out >= 1 && q.show) q.show.life = 0;
      for (const p of P) p.at(q.x, q.z, q.dx, q.dz, q.L / 2, 0, q.L / 2 + 2, q.W / 2 + 2).t(t, out).P(q.L, q.W, from, LOOK[1].row).Q(q.quick ? 1 : Math.min(1, t / .10), p === P[1] ? 1 : 0);
    });
  }
  // 끊겼다: 테가 흩어지고, 테를 따라 불티가 조금 튄다
  broke(q) {
    if (q.off >= 0) return; q.off = F.uT.value; const { fx } = this, f = q.f; if (!f) return; const [ox, oz, hx, hz] = boxOf(f, 0), Q = q.team ? G.spark : G.glint; if (!Q) return;
    for (let i = 0, n = 0; i < 160 && n < 16; i++) { const a = ox + rs(hx), b = oz + rs(hz), X = f.a.x + a * f.a.z - b * f.a.w, Z = f.a.y + a * f.a.w + b * f.a.z; if (Math.abs(away(f, X, Z)) > .7) continue; n++; fx.glow.put(Q, rnd() * .05, X, fx.h(X, Z) + .3, Z, rs(5), rr(3, 7), rs(5), rr(.7, 1.1)); }
  }
}
