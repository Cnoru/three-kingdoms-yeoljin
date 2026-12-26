// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 불과 번개, 무장기의 빛이 둘레의 병사와 땅을 비춘다. 한꺼번에 세 개까지(paint.js의 GU.uLitP, uLitC와 GLSL fireLit). el 자리에 색 [r, g, b]를 바로 주어도 된다.
//   const g = new Glow(); g.add('fire', x, y, z, { r: 16, k: 1, dur: .9 }); g.keep('fire', x, y, z, r)  // keep은 이번 프레임에만
//   g.update(dt, time); g.clear()
import { GU as U } from './paint.js';

// 빛의 색(선형). 칼과 바위처럼 빛나지 않는 것은 옅은 금빛만 잠깐 낸다
const COL = { fire: [1.9, .78, .24], meteor: [1.9, .84, .34], lightning: [1.05, 1.2, 2.3], spirit: [.62, .42, 1.05], heal: [.7, 1.0, .5], water: [.35, .65, .85], wind: [.45, .72, .62], roar: [.9, .75, .5], drum: [1.0, .72, .3], shield: [.8, .72, .45] }, PALE = [.85, .72, .46];
export const glows = el => el === 'fire' || el === 'meteor' || el === 'lightning' || el === 'spirit';

export class Glow {
  constructor() { this.L = [0, 1, 2].map(() => ({ t: 1, dur: 0, k: 0, r: 1, x: 0, y: 0, z: 0, c: PALE, el: '', keep: false })); }
  add(el, x, y, z, { r = 14, k = 1, dur = .7 } = {}) {
    let s = this.L[0]; for (const q of this.L) if (!q.keep && (s.keep || q.dur - q.t < s.dur - s.t)) s = q; if (s.keep) return;
    s.el = el; s.x = x; s.y = y; s.z = z; s.r = r; s.k = k; s.dur = dur; s.t = 0; s.c = Array.isArray(el) ? el : COL[el] || PALE;
  }
  // 타고 있는 땅처럼 이어지는 빛. 매 프레임 부른다
  keep(el, x, y, z, r, k = .8, c) { const s = this.L.find(q => q.keep && q.el === el) || this.L[2]; if (!s.keep) s.ramp = 0; s.keep = true; s.now = true; s.el = el; s.x = x; s.y = y; s.z = z; s.r = r; s.k = k; s.c = c || COL[el] || PALE; }
  update(dt, time) {
    this.L.forEach((s, i) => {
      let v = 0; const p = U.uLitP.value[i], c = U.uLitC.value[i];
      if (s.keep) { s.ramp = Math.min(1, (s.ramp || 0) + dt * 3); v = s.k * s.ramp * (.86 + .1 * Math.sin(time * 11 + i) + .08 * Math.sin(time * 23.7)); if (!s.now) { s.keep = false; s.t = 0; s.dur = .5; } s.now = false; }
      else if (s.t < s.dur) { const q = s.t / s.dur; v = s.k * (q < .12 ? q / .12 : (1 - (q - .12) / .88) ** 1.6) * (s.el === 'lightning' ? .7 + .3 * Math.sin(time * 90) : 1); s.t += dt; }
      p.set(s.x, s.y, s.z, Math.max(.01, s.r)); c.set(s.c[0] * v, s.c[1] * v, s.c[2] * v);
    });
  }
  clear() { for (const s of this.L) { s.keep = false; s.t = 1; s.dur = 0; } this.update(0, 0); }
}
