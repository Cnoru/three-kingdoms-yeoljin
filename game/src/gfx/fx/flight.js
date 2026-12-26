// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 날아가는 것(던진 창, 화살, 부적, 쇠사슬, 비단 …)의 길. 엔진이 쪽과 거리를 알려 주면 그 길로만 곧게 간다: 적장이 비키면 그 곁을 지나쳐 끝까지 간다.
//   hunt 사건     { team, o, skill, stage, size, i, n, x, z, dx, dz, L, v, w, t0, t1 }   (x, z)를 떠나 (dx, dz) 쪽으로 L(m)을 v(m/s)로 난다. 길의 한가운데에서 w / 2(m) 안에 선 적장이 맞는다
//   huntend 사건  { team, o, skill, i, x, z, foe }                                    여기서 끝났다. foe는 맞은 적장의 번호, null이면 빗나갔다. 맞은 그림과 소리는 뒤따르는 strike가 낸다
//   const w = fly(fx, e, [조각 …], { row 색띠, end 맞은 뒤와 miss 빗나간 뒤에 남는 시간(초), from 손의 높이, sink 끝에서 내려앉는 거리(m), wide 땅 그림자의 크기, got(w) 맞은 순간, lost(w) 빗나가 끝난 순간 }, (w, t, dt) => { … });
//     매 프레임. w.x w.y w.z 머리(세계), w.dx w.dz 쪽, w.d 날아온 거리(m), w.L 갈 거리, w.over 끝난 뒤의 시간(초, 나는 중이면 -1), w.hit 맞았나, w.foe 맞은 적장, w.at(s) 떠난 자리에서 s(m) 간 자리 [x, y, z], w.tail(k) 머리에서 k(m) 뒤
//     땅에 끌리는 그림자와 빛, 적장의 곁을 아슬아슬하게 스칠 때의 바람은 여기서 그린다. 빗나간 것은 번쩍이지도 맞은 소리를 내지도 않는다
// 쪽(dx, dz)이 없는 옛 사건은 예전처럼 적장을 따라가 꼭 맞는다.
import { R, rnd, rr, rs, clamp01, smooth } from './core.js';
import { like } from './bits.js';
import { G } from './matter.js';
import { CHEST, paint, spot, span, lean, cut, fling } from './moves.js';

const AIR = new Map(), keyOf = e => (e.team ? 'b' : 'a') + (e.o || 0) + ':' + e.skill + ':' + (e.i || 0), LATE = .12, NEAR = 5.5;      // 끝났다는 사건을 기다려 주는 시간(초), 스쳤다고 느끼는 거리(m)
const breeze = like(G.dash, { row: R.pale, v0: 1, v1: .8, s0: .40, s1: .06, life: .34, stretch: .11 });

export function define(P) {
  // 땅에 끌리는 그림자와 빛. (0, 0)이 머리 바로 밑이고 뒤로 uQ.x(m)만큼 빛이 끌린다: 높이 뜬 것도 어디를 어느 쪽으로 지나는지 보인다. uP=(반길이, 반폭, 짙기, 색띠)
  P.decal('shade', /* glsl */`void main(){ float n=texture(uNoise,vXZ*.23+uSeed).r,r=length(vP/uP.xy)+(n-.5)*.22,tl=max(uQ.x,.1),s=sat(1.+vP.x/tl),y=abs(vP.y)/(uP.y*mix(.25,1.30,s)),tr=step(vP.x,0.)*smoothstep(1.,.20,y+(n-.5)*.45)*s*s,hd=smoothstep(1.85,.55,r);
    lay(ramp(uP.w,.56),max(tr*.62,hd*.50)*uP.z); lay(INK,smoothstep(1.02,.35,r)*.62*uP.z); L=ramp(uP.w,.62)*(tr*.20+hd*.22)*uP.z; show(uAlpha*(1.-uOut),vFog); }`, { order: 14.6, seg: [16, 6], n: 14 });
  // 빛의 머리: 앞이 둥글고 뒤로 빠지는 빛방울. 속은 희고 테는 먹이라 밝은 땅에서도 어두운 땅에서도 보인다. uPlace=(x, z, 나는 쪽) uP=(반지름, 세계의 높이, 네 갈래로 뻗는 빛, 색띠) uQ=(꼬리의 길이(반지름의 배), 둘레를 도는 고리 0~1, 고리의 색띠)
  P.surf('orb', /* glsl */`vec3 surf(vec2 uv,float i){ vec3 p=vec3(uPlace.x,uP.y,uPlace.y),V=normalize(p-cameraPosition),ax=vec3(uPlace.z,0.,uPlace.w); ax-=V*dot(ax,V); float l=length(ax); ax=l>.15?ax/l:uCamR; vec3 ay=cross(ax,V); UV=vec2(mix(-1.-uQ.x,2.3,uv.x),(uv.y*2.-1.)*2.3); return p+(ax*UV.x+ay*UV.y)*uP.x; }`,
  /* glsl */`void main(){ vec2 p=vUv; float n=texture(uNoise,p*.22+vec2(uAge*1.6,uSeed)).r,r=length(p),bk=sat(-p.x/(1.+uQ.x)),d=p.x>0.?r:abs(p.y)/max(sqrt(1.-bk)*(1.-.55*bk),.03); d+=(n-.5)*(.25+.9*bk); float a=smoothstep(1.02,.86,d)*smoothstep(1.,.80,bk+(n-.5)*.4),rm=smoothstep(1.30,1.,d)*smoothstep(1.,.75,bk),row=uP.w;
    float an=atan(p.y,p.x)+uAge*5.,sg=abs(fract(an/TAU*3.)-.5),rg=uQ.y*smoothstep(.13,.05,abs(r-1.62))*smoothstep(.10,.22,sg),rk=uQ.y*smoothstep(.24,.12,abs(r-1.62))*smoothstep(.06,.16,sg),st=uP.z*(smoothstep(.16,.0,abs(p.y)*(1.+r*1.4))+smoothstep(.16,.0,abs(p.x)*(1.+r*1.4)))*smoothstep(2.25,.6,r);
    lay(ramp(row,.04),max(rm*.80,rk*.70)); lay(ramp(row,steps(.86-.42*d+.20*(n-.5),6.,.4)),a); lay(ramp(uQ.z,.80),rg); lay(vec3(1.,.99,.95),smoothstep(.62,.36,length(p*vec2(p.x<0.?.62:1.,1.)))); L=ramp(row,.66)*(st*.9+a*.34+smoothstep(2.1,.7,d)*.13)+ramp(uQ.z,.66)*rg*.35; float f=fray(n,uOut); show(uAlpha*f,vFog); }`, { order: 45.6, seg: [1, 1], n: 12, pull: 2.6 });
}

export function flight(fx, e, { from = 3.1, to = 2.5, sink = 0 } = {}) {
  const r0 = fx.round, x0 = e.x, z0 = e.z, line = e.dx !== undefined && e.L > 0, D = line ? e.L / e.v : span(e);
  const w = { x: x0, y: fx.h(x0, z0) + from, z: z0, x0, z0, dx: line ? e.dx : e.team ? -1 : 1, dz: line ? e.dz : 0, L: line ? e.L : 20, D, d: 0, was: 0, over: -1, hit: false, foe: null, line, stop: null }; let end = 0, q = 0, tk = null;
  // 손을 떠나 7m까지 가슴 높이로 내려오고, 무거운 것은 닿는 거리의 끝에서 땅에 내려앉는다
  const high = s => { const k = sink && line ? clamp01((s - w.L) / sink + 1) : 0; return (to + (from - to) * (1 - smooth(0, 7, s))) * (1 - .92 * k * k); }, body = f => { w.x = f.x; w.y = f.y + CHEST; w.z = f.z; }, done = (t, foe) => { w.over = 0; end = t; w.hit = foe != null; w.foe = foe; };
  w.at = s => { const X = x0 + w.dx * s + (e.px || 0) * (1 - smooth(0, 7, s)), Z = z0 + w.dz * s;      // e.px: 화면에서만 비켜 그린 만큼. 손에서 떠나 7m 안에 계산의 길로 들어선다
    return [X, fx.h(X, Z) + high(s), Z]; }; w.tail = k => w.at(Math.max(0, w.d - k));
  const follow = () => { const f = spot(fx, 1 - e.team, e.foe, x0 + w.dx * 20, z0), l = Math.hypot(f.x - x0, f.z - z0) || 1; w.dx = (f.x - x0) / l; w.dz = (f.z - z0) / l; w.L = l; return f; }; if (!line) follow();
  // 엔진의 시계(보이는 틱)를 그대로 따른다: 그린 자리가 맞고 비키는 자리다. 판이 끝나 엔진이 멎으면 제 시계로 마저 간다
  const clock = (t, dt) => { if (r0 && fx.round === r0 && e.t0 !== undefined) { q = Math.max(q, (fx.tk - e.t0) / 30, tk === fx.tk ? q + dt : 0); tk = fx.tk; } else q = tk === null ? t : q + dt; return q; };
  w.step = (t, dt = 0) => {
    const q = clock(t, dt), s = w.stop; w.was = w.d; if (w.over >= 0) { w.over = t - end; return w; }
    if (!line) { const f = follow(); w.d = w.L * clamp01(q / D); [w.x, w.y, w.z] = w.tail(0); if (q >= D) { body(f); done(t, e.foe ?? 0); } return w; }
    if (s && s.foe != null) { const f = spot(fx, 1 - e.team, s.foe, s.x, s.z); w.d = Math.min(e.L, Math.max(0, (f.x - x0) * w.dx + (f.z - z0) * w.dz)); body(f); done(t, s.foe); return w; }
    if (s) w.L = Math.min(w.L, Math.hypot(s.x - x0, s.z - z0)); w.d = Math.min(w.L, e.v * q); [w.x, w.y, w.z] = w.tail(0); if (w.d >= w.L - .01 && (s || q > D + LATE)) done(t, null); return w;
  }; return w;
}
export function fly(fx, e, L, { row = R.pale, end = .3, miss = .5, wide = 1, got, lost, ...o } = {}, fn) {
  const w = flight(fx, e, o), g = fx.piece('shade'), all = [...L, g], seen = new Set(); let s = null; AIR.set(keyOf(e), w); fx.tells?.shot?.(e, w);
  s = fx.run(all, w.D + LATE + .6 + Math.max(end, miss), (t, dt) => {
    const was = w.over; w.step(t, dt); if (was < 0 && w.over >= 0) (w.hit ? got : lost)?.(w); if (w.over > (w.hit ? end : miss)) { if (s) s.life = 0; for (const p of all) p.mesh.visible = false; return; }
    const tl = Math.min(w.d, 8); g.at(w.x, w.z, w.dx, w.dz, 1.2 - tl / 2, 0, tl / 2 + 2.6 * wide, 2.6 * wide); g.t(t, w.over < 0 ? 0 : clamp01(w.over / .2)).P(1.9 * wide, .95 * wide, 1, row).Q(tl);
    if (dt > 0 && w.line && w.over < 0) (fx.round?.off?.[1 - e.team] || []).forEach((q, k) => { if (q.out || q.hp <= 0 || seen.has(k)) return; const f = spot(fx, 1 - e.team, k), a = (f.x - w.x0) * w.dx + (f.z - w.z0) * w.dz, b = (f.z - w.z0) * w.dx - (f.x - w.x0) * w.dz; if (!f.on || a > w.d || a <= w.was) return; seen.add(k); if (Math.abs(b) < NEAR) past(fx, w, f, b); });
    fn(w, t, dt);
  }); w.show = s; return w;
}
// 끝났다. 아직 날고 있는 그 그림에게 알린다
export function huntend(fx, e) { const w = AIR.get(keyOf(e)); if (w && w.over < 0) w.stop = { x: e.x, z: e.z, foe: e.foe ?? null }; }
// 아슬아슬하게 비켜 갔다: 적장의 곁을 스치는 바람결 두 줄과 흙먼지, 낮은 바람 소리. b는 길에서 벗어나 선 거리(m, 부호가 쪽)
function past(fx, w, f, b) {
  const k = 1 - .55 * clamp01((Math.abs(b) - 2) / (NEAR - 2)), q = Math.sign(b) || 1, m = Math.max(0, Math.abs(b) - 1.3) * q, x = f.x + w.dz * (b - m), z = f.z - w.dx * (b - m), y = f.y + CHEST, a = lean(fx, w.dx, w.dz), up = Math.cos(a) < 0 ? -1 : 1;
  for (const [i, h, l] of [[0, 3.1, 8.6], [1, 1.7, 6.4]]) cut(fx, x + w.dx * (1.5 - i), f.h + h, z + w.dz * (1.5 - i), l * (.7 + .3 * k), .42 * k, a + (i ? -.05 : .06) * up, R.pale, { bend: .10, flip: (i ? -1 : 1) * up, life: .34, draw: .09, wait: i * .03, core: .7, fill: .8 });
  fling(fx, breeze, x, y + .4, z, w.dx, w.dz, 10 * k, 30, -1, 2.5, .16, 1.1); fling(fx, G.puff, x, f.y + .5, z, w.dx, w.dz, 6 * k, 11, .5, 2, .5, .75, 'soft'); fx.say?.('wind-slash', .42 * k, x);
}
// 머리 뒤로 끌리는 빛살(dart)을 길에 맞춰 놓는다. len 길이(m), half 반폭, out 사라짐, wob 출렁임
export function streak(p, w, len, half, row, t, out = 0, wob = 0, core = 1) { const a = w.tail(len), l = Math.min(w.d, len); p.u.uPlace.value.set(a[0], a[2], w.x, w.z); p.u.uBox.value.set(core, 1, 0, 0); p.t(t, out).P(1, l, half, row).Q(a[1], w.y, 0, wob); p.mesh.visible = l > .8 && out < 1; return p; }
// 빛의 머리를 놓는다. 나는 동안은 또렷하고, 맞으면 곧 걷히고(strike의 번쩍임이 덮는다) 빗나가면 out초에 걸쳐 풀린다
export function head(p, w, r, row, t, { star = 1, tail = 1.4, ring = 0, tint = row, ahead = 0, out = .4 } = {}) { const k = w.over < 0 ? 0 : clamp01(w.over / (w.hit ? .10 : out)); p.at(w.x + w.dx * ahead, w.z + w.dz * ahead, w.dx, w.dz).t(t, k).P(r * smooth(-.04, .07, t) * (1 + (w.hit ? .2 : .7) * k), w.y, star * (1 - k), row).Q(tail, ring, tint); p.mesh.visible = k < 1; return p; }
// 빗나간 것이 땅에 닿을 때: 작은 흙먼지와 튀는 흙. 맞은 빛은 없다
export function thud(fx, w, k = 1, g = G.puff) { const y = fx.h(w.x, w.z); fling(fx, g, w.x, y + .3, w.z, w.dx, w.dz, 6 * k, 6, .6, 2.4, 1, .75 * k, 'soft'); for (let i = 0; i < 6 * k; i++) fx.soft.put(G.chunk, 0, w.x + rs(.4), y + .2, w.z + rs(.4), w.dx * 3 + rs(3), rr(3, 7), w.dz * 3 + rs(3), rr(.5, .9) * k); fx.say?.('arrow-ground', .55 * k, w.x); }
// 빗나간 빛이 스러질 때: 제 빛깔의 작은 티 몇 점이 나던 쪽으로 풀린다
export function wane(fx, w, row, n = 10, k = 1) { const T = paint(row); for (let i = 0; i < n; i++) fx.fire.put(T.mote, rnd() * .12, w.x + rs(.9), w.y + rs(.8), w.z + rs(.9), w.dx * rr(1, 7) + rs(2), rr(-.6, 2), w.dz * rr(1, 7) + rs(2), rr(.7, 1.2) * k); }
