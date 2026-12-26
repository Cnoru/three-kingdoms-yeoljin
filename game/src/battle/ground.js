// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 땅: 어디까지 설 수 있는지, 얼마나 느려지는지, 발밑이 물인지, 나무를 어느 쪽으로 비켜 가는지.
// 물은 막지 않고 느리게 한다. 강과 해자는 어디로든 걸어서 건널 수 있고, 다리 위는 빠르고 안전하다.
import { W, GEO, TYPE, K } from './const.js';
import { rand } from './rand.js';
import { NC, GW, GH, colOf, rowOf } from './grid.js';

const LOOK = 3.2;                                             // 나무를 미리 보는 거리(m)
export class Ground {
  constructor(seed, zone = {}) {
    const k = this.kind = zone.terrain || 'plain';
    this.up = k === 'hill' ? (zone.up ?? null) : null;       // 높은 쪽에 선 편
    this.upx = this.up === null ? 0 : this.up === 0 ? -1 : 1; // 오르막 방향(x)
    this.home = zone.home ?? null;
    this.def = k === 'gate' || k === 'street' || k === 'hall' ? (this.home ?? 1) : null; // 지키는 편
    this.ds = this.def === null ? 0 : this.def === 1 ? 1 : -1; // 지키는 쪽의 x 부호
    this.zmax = k === 'street' ? GEO.street - .75 : GEO.edgeZ;
    this.river = k === 'bridge' ? GEO.river : k === 'gate' ? GEO.moat : 0;   // 깊은 물의 |x|
    this.bridge = this.river ? GEO.bridge : 0;                // 다리 폭의 절반 |z|
    this.ford = k === 'ford' ? GEO.ford : 0;                  // 얕은 여울의 |x|
    this.water = this.river || this.ford;
    this.xmin = -W / 2 + .6; this.xmax = W / 2 - .6;
    if (k === 'gate') { if (this.ds > 0) this.xmax = GEO.wall - .85; else this.xmin = -GEO.wall + .85; }
    this.trees = [];
    this.tx = 0; this.tz = 0;                                 // fix의 결과
    if (k === 'forest') this.plant(seed);
  }

  // 나무를 양쪽에 같은 수만큼 심는다(자리는 씨앗대로). 사이는 8m 넘게 띄워서 대가 지나갈 수 있다
  plant(seed) {
    const half = 24 + Math.floor(rand(seed, 0, 0, 900) * 8); // 한쪽 24~31그루
    for (let s = -1, q = 0; s <= 1; s += 2) {
      let c = 0;
      for (let tries = 0; tries < 400 && c < half; tries++, q++) {
        const x = s * (3 + rand(seed, 1, q, 901) * (W / 2 - 24)), z = (rand(seed, 1, q, 902) * 2 - 1) * (GEO.edgeZ - 3), r = .6 + rand(seed, 1, q, 903) * .25;
        const gap = 9.6 - tries * .0035;
        if (this.trees.some(t => (t.x - x) ** 2 + (t.z - z) ** 2 < gap * gap)) continue;
        this.trees.push({ x, z, r }); c++;
      }
    }
    // 칸마다 근처 나무를 둘까지 적어 둔다
    this.tcell = new Int16Array(NC * 2).fill(-1);
    this.trees.forEach((t, k) => {
      for (let gz = Math.max(0, rowOf(t.z) - 1); gz <= Math.min(GH - 1, rowOf(t.z) + 1); gz++) for (let gx = Math.max(0, colOf(t.x) - 1); gx <= Math.min(GW - 1, colOf(t.x) + 1); gx++) {
        const c = (gz * GW + gx) * 2; if (this.tcell[c] < 0) this.tcell[c] = k; else if (this.tcell[c + 1] < 0) this.tcell[c + 1] = k;
      }
    });
  }

  // 발밑의 물: 0 땅과 다리, 1 얕은 여울, 2 허리까지 오는 깊은 물
  wet(x, z) {
    const w = this.water; if (!w || x >= w || x <= -w) return 0;
    if (this.ford) return 1; const b = this.bridge; return z < b && z > -b ? 0 : 2;
  }
  // 언덕에서 그 자리의 높이: 아래 끝 0, 위 끝 1. 화면의 오르막(gfx/env/land.js의 RISE)과 같은 자리다
  high(x) { if (!this.upx) return 0; const q = (x * this.upx + .36 * W) / (.68 * W); return q <= 0 ? 0 : q >= 1 ? 1 : q * q * (3 - 2 * q); }
  // x0에서 x1을 볼 때 높낮이의 이로움: 한껏 위에서 1, 한껏 아래에서 -1
  lift(x0, x1) { if (!this.upx) return 0; const v = (this.high(x0) - this.high(x1)) / K.lift; return v > 1 ? 1 : v < -1 ? -1 : v; }
  // 그 자리에서 ex 방향으로 갈 때의 빠르기 배수
  pace(x, z, type, ex, running) {
    const w = this.wet(x, z); if (w) return w === 1 ? (type === TYPE.CAV ? .5 : .75) : type === TYPE.CAV ? .45 : .5;
    if (this.upx && ex * this.upx > .25) return running ? .84 : .9;
    if (this.kind === 'forest' && type === TYPE.CAV) return running ? .66 : .85;
    return 1;
  }

  // 새 자리가 설 수 없는 곳이면 고쳐서 this.tx, this.tz에 넣는다. pad는 몸 반지름(음수면 나무와 다리 난간을 지나간다)
  fix(x, z, ox, oz, pad) {
    if (z > this.zmax) z = this.zmax; else if (z < -this.zmax) z = -this.zmax;
    if (x > this.xmax) x = this.xmax; else if (x < this.xmin) x = this.xmin;
    const R = this.river;
    if (R && pad > 0 && ox < R && ox > -R) {                             // 다리 난간은 넘나들지 못한다. 다리 위에서는 안쪽으로, 물속에서는 다리 곁으로 미끄러져 간다
      const B = this.bridge, a = pad, o = oz < 0 ? -oz : oz, s = oz < 0 ? -1 : 1, q = z * s;
      if (o < B) { const m = B - a; if (q > m) z = s * Math.max(m, o - .1); } else { const m = B + a; if (q < m) z = s * Math.min(m, o + .1); }
    }
    if (this.tcell && pad > 0) {
      const c = (rowOf(z) * GW + colOf(x)) * 2;
      for (let q = 0; q < 2; q++) {
        const k = this.tcell[c + q]; if (k < 0) break;
        const t = this.trees[k], dx = x - t.x, dz = z - t.z, m = t.r + pad, d2 = dx * dx + dz * dz;
        if (d2 < m * m) { const d = Math.sqrt(d2) + 1e-6; x = t.x + dx / d * m; z = t.z + dz / d * m; }
      }
    }
    this.tx = x; this.tz = z;
  }

  // 나무가 가는 길을 막으면 비켜 갈 쪽(-1, 1)을 돌려준다. was는 앞서 정한 쪽(0이면 없음): 한번 정한 쪽으로 계속 간다
  dodge(x, z, ex, ez, pad, was) {
    if (!this.tcell) return 0;
    const c = (rowOf(z) * GW + colOf(x)) * 2;
    for (let q = 0; q < 2; q++) {
      const k = this.tcell[c + q]; if (k < 0) break;
      const t = this.trees[k], dx = t.x - x, dz = t.z - z, a = dx * ex + dz * ez;
      if (a < -.2 || a > LOOK) continue;
      const l = dx * -ez + dz * ex, m = t.r + pad + .2;      // 나무가 왼쪽(+)에 있나 오른쪽에 있나
      if (l < m && l > -m) return was || (l > 0 ? -1 : 1);
    }
    return 0;
  }
}
