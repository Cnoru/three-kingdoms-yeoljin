// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 쫓고 쫓기는 장면: 달아나는 장수의 흙먼지 꼬리, 적장 발밑의 붉은 고리, 이름표에 적는 남은 길, 쫓는 이와 쫓기는 이를 함께 담는 카메라, 급한 말발굽 소리.
// 규칙은 battle/flight.js에 있고 여기서는 보기만 한다. battleview.js가 부른다. 시간을 멈추거나 느리게 하지 않는다
//   const c = new ChaseView(v);  c.trail(a, x, z, sp, dt)   c.way(o) → 진영 끝까지 남은 길의 몫(0~1), 달아나지 않으면 -1
//   c.marks(보일지, dt)   c.look(x, z, d, 맡은 장수, dt) → { x, z, d, k } 또는 null   c.dispose()
import { GroundMark } from './aim.js';
import { hidden } from './stateview.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const runs = o => o.flight >= 0 && !o.out && o.hp > 0;
const SEE = 58;                                              // 쫓는 이와 쫓기는 이가 이보다 멀면(m) 함께 담지 않는다

export class ChaseView {
  constructor(v) {
    this.v = v; this.s = { w: 0, x: 0, z: 0, d: 50, on: false }; this.beat = null; this.quiet = 0;
    const h = (x, z) => Math.abs(z) < 7 ? v.markH(x, z) : v.env.heightAt(x, z); this.rings = Array.from({ length: Math.max(1, v.b.per || 1) }, () => new GroundMark(v.gfx, h, { seg: 10 }));
  }
  way(o) { return runs(o) ? clamp(o.away / Math.max(1, o.away0), 0, 1) : -1; }
  // 달리는 만큼 뒤에 남는 흙먼지. 늘 이는 먼지보다 짙고 촘촘하다
  trail(a, x, z, sp, dt) {
    if (!(dt > 0) || sp < 4) return; const dx = x - (a.tx ?? x), dz = z - (a.tz ?? z), l = Math.hypot(dx, dz) || 1; a.tx = x; a.tz = z; a.dust = (a.dust || 0) + dt * sp; if (a.dust < 1.15) return; a.dust = 0;
    const v = this.v, k = l > 6 ? 0 : 1.7 / l; if (v.wet(x, z)) { v.fx.splash?.(x, z, 1); v.bs.splash(x); } else v.fx.dust?.(x - dx * k, z - dz * k, 1.25);
  }
  marks(on, dt) {
    const v = this.v, r = on ? v.r : null, L = r ? r.off[1].filter(o => runs(o) && !hidden(v, o)) : [], p = .5 + .5 * Math.sin(v.time * 9);
    this.rings.forEach((m, i) => { const o = L[i], a = o && v.off(o.id, 1); if (!a || a.x == null) { m.hide(); return; } m.show(0, a.x, a.z, 1, 0, [2.8 + .3 * p, 0], { color: '#ff3a20', fill: .1 + .16 * p, alpha: 1 }); });
    this.hooves(r, dt);
  }
  // 급하게 달리는 말발굽: 화면 가까이에서 쫓고 쫓기는 동안만 들린다
  hooves(r, dt) {
    const v = this.v, S = v.snd; if (!S?.loop) return; let g = 0, at = 0; if (r && !v.paused) for (const L of r.off) for (const o of L) if (runs(o)) { const a = v.off(o.id, o.team), q = clamp(1.25 - Math.abs((a.x ?? 0) - v.cam.x) / 60, 0, 1) * (Math.hypot(o.x - o.px, o.z - o.pz) > .12 ? 1 : .2); if (q > g) { g = q; at = a.x; } }
    if (g > .02) { this.quiet = 0; if (!this.beat) this.beat = S.loop('chase-gallop', { gain: 0, fade: .15 }); this.beat?.set?.({ gain: .8 * g, pan: v.pan(at) }); } else if (this.beat) { this.beat.set?.({ gain: 0, tau: .25 }); if ((this.quiet += dt) > 1.2) { this.beat.stop?.(.2); this.beat = null; } }
  }
  // 함께 담을 두 사람 [달아나는 이, 쫓는 이]. 맡은 장수가 달아나면 그를, 아니면 맡은 장수가 쫓을 만한 거리의 적장을 고른다
  pair(me) {
    const r = this.v.r, near = (o, L) => { let b = null, s = 1e9; for (const q of L) { if (q.out || q.hp <= 0) continue; const d = Math.hypot(q.x - o.x, q.z - o.z); if (d < s) { s = d; b = q; } } return s < SEE ? b : null; };
    if (!me || me.hp <= 0) return null; if (runs(me)) return [me, near(me, r.off[1])];
    const q = near(me, r.off[1].filter(runs)); return q ? [q, me] : null;
  }
  look(x, z, d, me, dt) {
    const v = this.v, s = this.s, P = v.mode === 'fight' && v.r ? this.pair(me) : null; s.w = clamp(s.w + (P ? dt / 1.15 : -dt / 1.1), 0, 1);
    if (P) {
      const [q, c] = P, mine = q === me; let X, Z, D;
      if (mine) { const end = -q.dir * Math.min(9, q.away * .4), back = c ? clamp((c.x - q.x) * .3, -9, 9) : 0; X = q.x + end + back; Z = q.z * .75; D = 48 + (c ? clamp(Math.abs(c.x - q.x) * .25, 0, 9) : 0); }      // 내가 달아난다: 가는 쪽을 조금 더 보이고, 쫓아오는 이도 화면에 남긴다
      else { const w = me.driven ? .42 : .5, gx = q.x - c.x, gz = q.z - c.z; X = c.x + clamp(gx * w, -17, 17); Z = c.z + clamp(gz * w, -9, 9); D = (me.driven ? 44 : 46) + clamp((Math.hypot(gx, gz) - 10) * .42, 0, 15); }
      s.x = X + v.x0; s.z = Z; s.d = D;
    }
    if (s.w <= 0) return null; const k = s.w * s.w * (3 - 2 * s.w); return { x: lerp(x, s.x, k), z: lerp(z, s.z, k), d: lerp(d, s.d, k), k: 3.6 };
  }
  dispose() { for (const m of this.rings) m.dispose(); this.beat?.stop?.(0); this.beat = null; }
}
