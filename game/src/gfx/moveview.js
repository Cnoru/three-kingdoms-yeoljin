// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 무장기의 새 사건(달려들기, 한 방, 쏜 것, 도약, 내려앉기, 오가기, 돌아 베기)을 장수의 몸짓으로 바꾼다. battleview.js가 부른다.
//   onMove(v, e, r)      사건 하나: 효과(fx.move)와 흔들림, 때린 쪽의 다음 동작, 맞은 쪽의 튕김
//   tickMoves(r, v)      계산이 한 걸음 나아갈 때마다: 뜬 높이를 기억해 프레임 사이를 잇는다
//   clipFor(v, a, atk)   베거나 내달리기 시작할 때 고를 동작. 없으면 null(늘 쓰던 동작)
//   castYaw(a, o)        무장기를 쓰는 동안 바라볼 쪽. 준비하는 순간부터 겨눈 곳을 보고, 쏜 뒤 잠깐은 날아간 쪽을 본다(적장을 따라 돌지 않는다). 없으면 null
//   lift(v, a, o, dt)    뜬 높이(m)를 돌려주고 a.ox, a.oz(튕겨 밀린 거리)를 정한다
//   dress(v, a, o, ...)  그리기 바로 전에: 잔상(cs.ghost), 말머리의 기울기(cs.pitch), 몸을 두르는 빛(cs.glow)
import { kit, rowOfId, tintOf } from './fx/moves.js';

const STILL = new Set(['aid', 'self', 'taunt', 'zone', 'decoy', 'call', 'orbit', 'quake', 'dance', 'star', 'ward']);      // 겨누지 않고 제자리에서 쓰는 모양
const BLOW = ['blow1', 'blow3', 'blow2'], TICK = 1 / 30, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const TRAIL = new Set(['attack1', 'attack2', 'attack3', 'dash', 'cast', 'blow1', 'blow2', 'blow3', 'blowx', 'land']);      // 무기 끝의 궤적을 그리는 동작
const colour = new Map(), tint = id => { let c = colour.get(id); if (!c) colour.set(id, c = tintOf(rowOfId(id))); return c; };

// 엔진은 준비(0.27초)가 끝나 쓸 때에야 몸을 돌린다. 그림은 누른 순간부터 겨눈 곳으로 돌아서고, 휘두르는 동안(0.8초까지) 그대로 본다
export function castYaw(a, o) {
  const q = o.cast_; if (o.st === 'cast' && q && q !== a.cq) { a.cq = q; const k = kit(q.id)?.shape.k; a.cy = !k || STILL.has(k) && !o.warn ? null : Math.atan2(-q.dz, q.dx); }      // 땅을 먼저 알리는 큰 무장기는 제자리 기술이라도 겨눈 쪽을 노려본다
  if (a.cur !== a.c.cast) { if (o.st !== 'cast') a.cy = null; return a.sT > 0 && !a.fallen ? a.sy : null; }                 // 다음 구역에 들어설 때 옛 쪽을 보지 않게 지운다
  return a.t < .8 && !a.fallen ? a.cy ?? null : null;
}
// 칼빛의 차례. 동작이 바뀌거나 처음으로 돌아가면 새 칼빛으로 끊는다(잇달아 벨 때 앞 칼의 끝과 다음 칼의 처음이 곧은 금으로 이어져 번개처럼 각졌다)
// 도는 순간에는 무기 끝이 한 번에 반대쪽으로 넘어가므로 거기서도 끊는다
export function trailNo(a, solid) { const sd = !solid && (a.turnF ?? a.flip) < 0; if (a.tc !== a.cur || a.t < a.tt - .02 || sd !== a.ts) a.tn = (a.tn | 0) + 1 & 7; a.tc = a.cur; a.tt = a.t; a.ts = sd; return a.tn | 0; }
export function onMove(v, e, r) {
  const k = kit(e.skill, e.stage, e.size), s = k?.shape, me = r.off[e.team]?.[e.o || 0]; if (!s || !me) return;
  const X = v.x0, a = v.off(me.id, e.team), q = e.foe == null ? null : r.off[1 - e.team]?.[e.foe], b = q ? v.off(q.id, 1 - e.team) : null, last = e.i === e.n - 1;
  const line = e.dx !== undefined, w = { ...e, x: (e.x ?? me.x) + X + (e.t === 'strike' ? b?.push || 0 : e.t === 'zig' || e.t === 'huntend' || line ? 0 : a.push || 0), z: e.z ?? me.z }; if (e.tx !== undefined) w.tx = e.tx + X; if (line) w.px = a.push || 0; v.fx.move?.(w);      // 곧게 나는 것은 계산의 길 그대로 그린다: 그 길에서 비키면 정말로 비킨 것이다
  if (e.t === 'huntend') { if (a.mv?.id === e.skill && a.mv.eye) a.mv.eye = Math.min(a.mv.eye, r.tick + 9); return; }
  if (a.mv?.id !== e.skill || a.mv.end < r.tick) a.mv = { id: e.skill, c: tint(e.skill), go: 'rush', end: 0 }; const m = a.mv;
  switch (e.t) {
    case 'rush': m.go = 'rush'; m.end = e.t1 + Math.round((s.dur || 0) * 30) + 9; break;
    case 'zig': m.go = 'rush'; m.end = e.t1 + 4; a.next = 'rush'; v.bump(last ? .3 : .16); break;
    case 'leap': m.go = 'leap'; m.end = e.t1 + 4; break;
    case 'land': a.next = 'land'; m.end = r.tick + 6; v.bump(Math.min(.62, .3 + s.r * .013)); break;
    case 'turn': m.go = 'rush'; m.end = r.tick + 9; a.next = e.i & 1 ? 'blow2' : 'blow1'; v.bump(.16); break;
    case 'self': a.buf = { c: m.c, end: e.t1 }; break;
    case 'hunt': m.go = 'rush'; m.shot = e.foe ?? null; m.end = m.eye = e.t1 + 8; if (line) { a.sy = Math.atan2(-e.dz, e.dx); if (a.cy != null) a.cy = a.sy; a.sT = .36; m.end = Math.min(m.end, r.tick + 12); } if (k.el !== 'arrow' || /찌|투창|창을/.test(k.name + k.desc)) a.next = 'blow3'; break;
    case 'strike': {
      if (s.by !== 'shot') a.next = last ? 'blowx' : BLOW[e.i % 3];
      if (b && !b.fallen) {
        const dx = Math.cos(e.a || 0), dz = -Math.sin(e.a || 0); b.jx = dx; b.jz = dz; b.jt = 0; b.jk = last ? .35 : .5 + .3 * e.i / e.n; b.flash = Math.max(b.flash, last ? .7 : .4); v.play(b, last && s.by === 'grab' ? b.c.slam : b.c.hit, .03);
        if (last && s.by !== 'grab') b.hop = { t: 0, T: .3 + k.knock * .016, h: .7 + k.knock * .11 };
      }
      v.bump(last ? Math.min(.6, .4 + k.knock * .02) : .12 + .14 * e.i / e.n); break;
    }
  }
}
// 무장기가 내 장수를 옮기는 동안의 카메라: [내 장수 쪽으로 당기는 몫, 따라가는 빠르기]. 아니면 null
export function ride(v, o) { const m = o && v.r && v.mode === 'fight' ? v.oa.get(o.id)?.mv : null; if (!m) return null; if (m.shot != null && v.r.tick <= m.eye) { const f = v.r.off[1 - o.team]?.[m.shot]; return [.94, 3.6, f && !f.out ? (o.x + f.x) / 2 : o.x]; } if (v.r.tick > m.end) return null; const k = kit(m.id)?.shape.k; return k === 'zig' ? [.85, 1.7] : k === 'leap' ? [.9, 3.2] : k === 'foe' ? [.88, 4.6] : [.8, 3]; }
export function tickMoves(r, v) { for (const L of r.off) for (const o of L) { const a = v.oa.get(o.id); if (a) { a.ph = a.hh || 0; a.hh = o.h || 0; } } }
export function clipFor(v, a, atk) { if (atk) { const n = a.next; a.next = null; return n ? a.c[n] : null; } return a.mv && v.r && v.r.tick <= a.mv.end ? a.c[a.mv.go] : null; }

export function lift(v, a, o, dt) {
  const r = v.r, k = r && v.mode === 'fight' ? clamp(v.acc / TICK, 0, 1) : 1; let up = r ? (a.ph || 0) + ((a.hh || 0) - (a.ph || 0)) * k : 0;
  if (a.sT > 0) a.sT -= dt; if (a.jt != null) { a.jt += dt; const u = a.jt, g = a.jk * (u < .035 ? u / .035 : Math.max(0, 1 - (u - .035) / .22) ** 1.6); a.ox = a.jx * g; a.oz = a.jz * g; if (u > .26) { a.jt = null; a.ox = a.oz = 0; } }
  if (a.hop) { a.hop.t += dt; const u = a.hop.t / a.hop.T; if (u >= 1) a.hop = null; else up += a.hop.h * 4 * u * (1 - u); }
  if (r && !a.fallen && (a.hh > .05 || a.ph > .05) && !(o.air >= r.tick) && a.mv?.go !== 'leap' && a.cur !== a.c.held) v.play(a, a.c.held, .06);      // 붙잡혀 들린 적장
  return up;
}
// 적장의 빛: 무장기의 색은 조금만 섞고 붉은빛을 지킨다. 금빛은 내 장수의 것이다
const FL = [0, 0, 0], foeLit = c => { FL[0] = 1; FL[1] = .1 + .16 * Math.min(1, c[1]); FL[2] = .05 + .16 * Math.min(1, c[2]); return FL; };
// 지나온 자리를 짧게 기억해, 빨리 움직일 때만 1.8m마다 잔상을 남긴다
export function dress(v, a, o, x, y, z, up, dt) {
  const cs = v.cs, m = a.mv, T = v.r ? v.r.tick : 1e9, act = m && T <= m.end, buf = !act && a.buf && T <= a.buf.end && v.r ? a.buf : null, on = act || !!buf, c = buf ? buf.c : m?.c; cs.air = up; const H = a.tr ||= []; a.turnF = null;
  if (cs.solid?.(o.id) && a.dance > T && !a.whirl) { a.turn_ = ((a.turn_ || 0) + dt * 3.6) % (Math.PI * 2); cs.spin = a.turn_; } else a.turn_ = 0;      // 춤추며 천천히 돈다
  if (cs.solid?.(o.id) && (a.whirl || on && o.spin > T)) { const w = (a.whirl || 0) + dt * 12, full = Math.PI * 2; a.whirl = o.spin > T || w % full > (a.whirl || 0) % full ? w : 0; cs.spin = a.whirl; }      // 입체는 정말로 돈다. 끝날 때는 마지막 바퀴를 채운다
  if (on && dt > 0) { if (o.spin > T) a.turnF = Math.cos(v.time * 15); if (!(a.lit > 0)) { const q = o.team ? foeLit(c) : c; cs.glow = a.gl = [Math.min(1, q[0]), Math.min(1, q[1]), Math.min(1, q[2]), buf ? .16 + .06 * Math.sin(v.time * 6) : .3]; } }
  if (!on && !H.length) { a.pit = 0; return; }
  if (dt > 0) { for (const p of H) p[3] += dt; while (H.length && H[H.length - 1][3] > .15) H.pop(); if (on) H.unshift([x, y, z, 0]); if (H.length > 24) H.pop(); }
  if (H.length > 1 && dt > 0 && on) { const p = H[1], vy = (y - p[1]) / dt, vh = Math.hypot(x - p[0], z - p[2]) / dt, to = up > .2 ? clamp(vy / Math.max(10, vh), -.6, .6) * .7 : 0; a.pit = (a.pit || 0) + (to - (a.pit || 0)) * Math.min(1, dt * 16); } else a.pit = (a.pit || 0) * Math.max(0, 1 - dt * 14);
  cs.pitch = a.pit || 0; const G = a.gp ||= []; let n = 0, d = 0, want = 1.8, A = [x, y, z];
  for (const B of H) { const L = Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]); while (n < 4 && L > 1e-4 && d + L >= want) { const u = (want - d) / L; G[n++] = [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u, A[2] + (B[2] - A[2]) * u]; want += 1.8; } d += L; A = B; if (n > 3) break; }
  if (n) cs.ghost = { p: G, n, c: o.team ? foeLit(c || [1, .5, .4]) : c || [1, .9, .7] };
}
