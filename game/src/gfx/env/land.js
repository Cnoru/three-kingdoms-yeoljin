// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 땅의 높낮이, 물길, 길, 땅거죽의 종류. 그림 없이 숫자만 다룬다(three.js를 쓰지 않는다).
//   const land = new Land({ zones, kind, attacker, seed });  land.heightAt(x, z)  // 세계 좌표
// 치수는 모두 전투 규칙(battle/const.js의 W, GEO)에서 나온다. 규칙이 바뀌면 땅도 따라 바뀐다
import { W, GEO } from '../../battle/const.js';

export { W, GEO };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, S = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const fbm = (x, y) => noise(x, y) * .57 + noise(x * 2.1 + 9.2, y * 2.1 + 3.1) * .29 + noise(x * 4.3 + 1.7, y * 4.3 + 8.8) * .14;

export const HALF = W * 2.5, zx = i => (i - 2) * W;         // 다섯 구역의 끝 |x|, i번째 구역의 가운데 x
export const EZ = GEO.edgeZ + 1.5;                          // 병사가 서는 땅의 끝 |z|. 이 바깥에 나무와 집을 둔다
export const SIDE = 140, X0 = -HALF - SIDE, X1 = HALF + SIDE, Z0 = -150, Z1 = 90;       // 땅을 만드는 범위
export const HAZE = (z, x) => `max(smoothstep(${(Z0 + 46).toFixed(1)},${(Z0 + 4).toFixed(1)},${z}),smoothstep(${(X1 - 60).toFixed(1)},${(X1 - 4).toFixed(1)},abs(${x})))`;   // GLSL: 땅의 끝이 안개에 잠기는 정도
export const STEP = 3;                                      // 언덕 가장자리 한 층의 높이
export const HILL = 24, BANKS = HILL / STEP;                // 언덕 한 번에 오르는 높이와 둔덕의 수
const RISE = [-.36 * W, .32 * W];                           // 언덕 구역 안에서 오르막이 시작하고 끝나는 자리
// 언덕은 여러 둔덕으로 오른다: 둑은 가파르고 사이는 판판하다. t는 0에서 1까지 오르는 정도
const BANK = .82, stair = t => { const q = t * BANKS, f = Math.floor(q); return STEP * (q * (1 - BANK) + (f + S(.385, .615, q - f)) * BANK); }, wind = (z, cx) => Math.sin(z * .058 + cx * .7) * 3.4 + Math.sin(z * .16 + cx * .7) * 1.4 + Math.sin(z * .37 + cx) * .5;
const NX = X1 - X0 + 1, NZ = Z1 - Z0 + 1;                    // 1m마다 한 점
export const GRID = { nx: NX, nz: NZ };
const CITY = { gate: 1, street: 1, hall: 1 };

export class Land {
  constructor({ zones, kind = 'field', attacker = 0, seed = 1 } = {}) {
    this.kind = kind; this.seed = (seed | 0) || 1; this.zones = zones.map(z => typeof z === 'string' ? { terrain: z.split(':')[0], up: null } : { terrain: z.terrain || 'plain', up: z.up ?? null });
    const at = k => this.zones.findIndex(z => z.terrain === k); const h = at('hall'), c = at('camp'), g = at('gate');
    this.dir = kind !== 'siege' ? 0 : h >= 0 && c >= 0 ? (h > c ? 1 : -1) : h >= 0 && g >= 0 ? (h > g ? 1 : -1) : attacker === 1 ? -1 : 1;   // 성이 오른쪽이면 1
    // 구역이 시작하는 높이. 언덕을 하나 지나면 그 뒤 땅은 계속 그 높이다.
    const B = this.base = [0]; for (const z of this.zones) B.push(B[B.length - 1] + (z.terrain === 'hill' ? z.up === 1 ? HILL : z.up === 0 ? -HILL : 0 : 0)); const lo = Math.min(...B); for (let i = 0; i < B.length; i++) B[i] -= lo;
    // 물길. half 둑 위의 반 폭, bed 바닥까지의 깊이, water 둑에서 물까지. 깊은 물도 허리까지만 온다(병사가 걸어서 건넌다)
    this.rivers = []; this.zones.forEach((z, i) => { const s = hash(this.seed, i * 7 + 3) < .5 ? -1 : 1, o = { i, x: zx(i), y: this.level(zx(i)), s };
      if (z.terrain === 'ford') this.rivers.push({ ...o, k: 'ford', half: GEO.ford, bed: .55, edge: 4.5, water: -.12, bend: 1 });
      if (z.terrain === 'bridge') this.rivers.push({ ...o, k: 'bridge', half: GEO.river + 1, bed: 2.15, edge: 3, water: -1.12, bend: .8 });
      if (z.terrain === 'gate') this.rivers.push({ ...o, k: 'moat', half: GEO.moat + 1, bed: 2.15, edge: 2, water: -1.1, bend: 0 }); });
    this.gateI = this.dir ? g : -1; this.gateX = this.dir ? zx(g) + this.dir * GEO.wall : 0;   // 성벽 앞면
    this.grid = null; this.col = null;
  }
  zoneAt(x) { return clamp(Math.floor((x + HALF) / W), 0, 4); }
  // 구역 바깥(왼쪽 끝 너머, 오른쪽 끝 너머)은 이웃한 구역과 비슷한 땅
  kindAt(i) { if (i >= 0 && i < 5) return this.zones[i].terrain; const t = this.zones[i < 0 ? 0 : 4].terrain; return t === 'forest' || t === 'hall' ? t : 'plain'; }
  // 어떤 땅의 비중(0~1). 구역이 바뀌는 곳에서 부드럽게 섞인다.
  share(x, test, soft = 18) { const f = (x + HALF) / W, i = Math.floor(f), l = (f - i) * W, a = test(this.kindAt(i)) ? 1 : 0; let v = a; if (l < soft) { const b = test(this.kindAt(i - 1)) ? 1 : 0; v = b + (a - b) * S(-soft, soft, l); } else if (l > W - soft) { const b = test(this.kindAt(i + 1)) ? 1 : 0; v = a + (b - a) * S(-soft, soft, l - W); } return v; }
  level(x, z = 0) { const i = this.zoneAt(x), q = this.zones[i], b = this.base; if (q.terrain !== 'hill' || q.up === null) return b[i]; const cx = zx(i), l = clamp(x - cx, -W / 2, W / 2); return (q.up === 1 ? b[i] : b[i + 1]) + stair(S(RISE[0], RISE[1], (q.up === 1 ? l : -l) + wind(z, cx))); }
  // 언덕 구역 i의 f번째 둑 한가운데의 x
  bankX(i, f, z) { const cx = zx(i), y = (f + .5) / BANKS, s = RISE[0] + (RISE[1] - RISE[0]) * (.5 - Math.sin(Math.asin(1 - 2 * y) / 3)) - wind(z, cx); return this.zones[i].up === 1 ? cx + s : cx - s; }
  // 언덕 등성이의 세기(0~1). 높은 쪽 끝은 이웃 구역까지 완만하게 이어져 내려간다
  climb(x) { let v = 0; const e = RISE[1]; for (let i = this.zoneAt(x) - 1, n = i + 2; i <= n; i++) { const z = this.zones[i]; if (!z || z.terrain !== 'hill' || z.up === null) continue; const l = x - zx(i), s = z.up === 1 ? l : -l; if (s > RISE[0] && s < e + .44 * W) v = Math.max(v, S(RISE[0], e, s) * (1 - S(e + .08 * W, e + .44 * W, s))); } return v; }
  riverAt(x) { for (const r of this.rivers) if (Math.abs(x - r.x) < W / 2) return r; return null; }
  // 강 가운데 선의 x. 싸움터 안에서는 거의 곧고 뒤로 가며 굽이친다.
  riverX(r, z) { if (!r.bend) return r.x; const b = z < -EZ ? (-EZ - z) / 88 : 0, f = z > EZ ? (z - EZ) / 52 : 0; return r.x + r.s * r.bend * (Math.sin(Math.min(b, 1.25) * 4.1) * 19 * S(0, .5, b) + b * b * 22 - f * f * 10) + Math.sin(z * .105 + r.i * 2.1) * (r.k === 'ford' ? 1.9 : 1) * S(GEO.bridge + 2, 24, Math.abs(z)); }
  riverHalf(r, z) { return r.half - (r.bend ? (r.k === 'ford' ? 1.6 : .7) * (noise(z * .12 + 31, r.i + 4.5) - .25) * (r.k === 'ford' ? 1 : S(GEO.bridge + 1, 16, Math.abs(z))) : 0) - (r.bend ? 4.2 * S(-EZ - 8, -EZ - 80, z) : 0) + (r.bend ? 3 * S(EZ + 2, EZ + 34, z) : 0); }
  // 물이 얼마나 가까운가: 물 가장자리까지의 거리(물속이면 음수), 강이 없으면 99
  shore(x, z) { const r = this.riverAt(x); if (!r) return 99; return Math.abs(x - this.riverX(r, z)) - this.riverHalf(r, z); }
  roadZ(x) { const i = this.zoneAt(x), l = x - zx(i), t = this.kindAt(i); let z = 6.2 * Math.sin(x * .0127 + 1.1 + this.seed) + 2.8 * Math.sin(x * .033 + 2); const k = t === 'bridge' || t === 'ford' ? 1 - S(20, 74, Math.abs(l)) : t === 'gate' ? 1 - S(24, 88, -l * this.dir) : t === 'street' || t === 'hall' ? 1 : 0; return z * (1 - k); }
  // 구역 하나의 성격을 x 1m마다 미리 적어 둔다
  column(x) {
    const c = { city: this.dir ? this.cityAt(x) : 0, near: 0, climb: this.climb(x), forest: this.share(x, t => t === 'forest'), r: this.riverAt(x), road: this.roadZ(x) };
    if (this.dir) { c.near = S(-W * .8, -W * .5, (x - this.gateX) * this.dir); c.camp = this.share(x, q => q === 'camp'); c.hall = this.share(x, q => q === 'hall', 1.5); const q = this.kindAt(Math.floor((x + HALF) / W)); c.street = q === 'street' || q === 'gate' && c.city > .5; }
    const i = this.zoneAt(x), k = this.kindAt(Math.floor((x + HALF) / W)); c.worn = k === 'street' || k === 'hall' ? 0 : 1 - S(GEO.front * .55, GEO.front * 1.9, Math.abs(x - zx(i))); return c;
  }
  // 다리와 계단을 뺀 맨땅의 높이
  ground(x, z, c = this.column(x)) {
    let h = this.level(x, z); const az = Math.abs(z), rough = (1 - c.city) * (1 - c.near * .97), r = c.r, d = r ? this.shore(x, z) : 99;
    h += (Math.sin(x * .31 + z * .17) * .035 + Math.sin(x * .13 - z * .29 + 2.1) * .045) * (1 - c.city) + (fbm(x * .023 + this.seed * 1.3, z * .031 + 5) - .5) * 1.7 * rough * S(3, 20, d);      // 넓은 들판도 느리게 오르내린다
    if (az > EZ) {
      const e = az - EZ, k = c.climb;
      if (z < 0) {
        h += rough * S(1, 52, e) * (fbm(x * .0125 + this.seed * 3.7, z * .019) * 8.5 - 2.6); if (!this.dir) h -= 8.5 * S(60, 112, e);        // 들판에서는 땅 끝이 내려앉아 먼 산이 그 뒤에 선다
        if (k > 0) h += k * (6.6 * S(2, 46, e) + 1.6 * S(-1, 10, e));
        h += 2.2 * S(2, 34, e) * c.forest;
      } else { h -= rough * (1.9 * S(2, 40, e) + (k > 0 ? k * 3.4 * S(2, 34, e) : 0)); h += rough * S(1, 20, e) * (fbm(x * .05 + 7, z * .07 + this.seed) - .5) * 1.4; }
      if (k > .02) { const t = k * S(0, 5, e), q = h / STEP, f = Math.floor(q), u = q - f; h += ((f + (z < 0 ? S(.42, .58, u) : S(.36, .64, u))) * STEP - h) * t * .85; }   // 언덕 가장자리는 층이 진다(뒤쪽 층은 돌담이 받친다)
    }
    if (r) { const side = S(0, 10, az - EZ), top = this.waterY(r, z) - r.water;
      if (r.k !== 'moat' && side > 0) h += (top - h) * (1 - S(0, r.k === 'ford' ? 20 : 14, d)) * side;       // 싸움터 밖에서는 강가의 땅이 물 높이를 따라간다
      if (r.k === 'moat' ? d < 6 : side <= 0 && d < 4) h += (r.y - h) * (1 - S(r.k === 'moat' ? 1 : 0, r.k === 'moat' ? 6 : 4, d));      // 둑 위는 다리 어귀와 높이를 맞춘다
      if (d < 0) h -= r.bed * (r.k === 'moat' ? Math.min(1, -d / r.edge) : S(0, -r.edge, d)); }
    return h;
  }
  cityAt(x) { return this.dir ? S(-13, -4, (x - this.gateX) * this.dir + 6) : 0; }
  deckAt(x, z) { if (z > GEO.bridge + .3 || z < -GEO.bridge - .3) return -99; for (const r of this.rivers) if (r.k !== 'ford') { const l = Math.abs(x - r.x), R = r.half; if (l < R + 2.6) return r.y + .42 * (1 - S(R - .4, R + 2.6, l)) + .56 * Math.max(0, 1 - (l / R) * (l / R)); } return -99; }
  waterAt(x, z) { const r = this.riverAt(x); return r && this.shore(x, z) < .4 ? this.waterY(r, z) : -Infinity; }
  waterY(r, z) { return r.y + r.water - (r.k === 'moat' ? 0 : 7 * S(EZ + 58, EZ + 112, -z)); }
  build() { const g = this.grid = new Float32Array(NX * NZ), C = this.col = Array.from({ length: NX }, (_, i) => this.column(X0 + i)); for (let i = 0; i < NX; i++) for (let j = 0, c = C[i], x = X0 + i, k = i; j < NZ; j++, k += NX) g[k] = this.ground(x, Z0 + j, c); return this; }
  // 발이 닿는 높이(다리 위 포함). 아주 가볍다.
  heightAt(x, z) { const h = this.landAt(x, z); if (this.rivers.length && z <= GEO.bridge + .3 && z >= -GEO.bridge - .3) { const e = this.deckAt(x, z); if (e > h) return e; } return h; }
  // 맨땅의 높이(다리 빼고)
  landAt(x, z) {
    if (!this.grid) this.build(); const g = this.grid; let u = x - X0, v = z - Z0; u = u < 0 ? 0 : u > NX - 1.001 ? NX - 1.001 : u; v = v < 0 ? 0 : v > NZ - 1.001 ? NZ - 1.001 : v;
    const i = u | 0, j = v | 0, k = j * NX + i; u -= i; v -= j; const a = g[k], b = g[k + 1], c = g[k + NX], d = g[k + NX + 1]; return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  // 땅거죽: [흙길, 젖은 모래, 숲바닥, 돌길] 0~1과 물가까지의 거리. c는 column(x)
  mask(x, z, o, c = this.column(x)) {
    const az = z < 0 ? -z : z, n = fbm(x * .085 + 3, z * .12 + this.seed), n2 = noise(x * .29 + 11, z * .39);
    const road = Math.abs(z - c.road) - 3.0 - n2 * 1.5; let dirt = 1 - S(-1.4, 1.8, road);
    if (c.worn > 0) { const worn = c.worn * (1 - S(13, 33, az + n2 * 6)) * S(.44, .66, n + .04); dirt = Math.max(dirt * .92, worn * .85); }
    let wet = 0, stone = 0; const r = c.r; o[4] = 99; if (r && r.k !== 'moat') { const sh = o[4] = this.shore(x, z); wet = sh > 12 ? 0 : 1 - S(-.4, r.k === 'ford' ? 5.4 : 3, sh - n * 2.4 + .6); }
    if (this.dir) { dirt = Math.max(dirt, c.camp * S(.18, .55, n + .34 - S(EZ + 6, EZ + 60, az) * .3), c.city); stone = c.hall; if (c.street) stone = Math.max(stone, 1 - S(PAVE - .4, PAVE + .4, az)); }
    o[0] = clamp(dirt, 0, 1); o[1] = wet; o[2] = c.forest; o[3] = stone; return o;
  }
}
export const PAVE = 7.6;                                     // 저잣거리 가운데 돌길의 절반 폭
