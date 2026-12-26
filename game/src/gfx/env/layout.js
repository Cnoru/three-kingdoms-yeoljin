// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 무엇을 어디에 놓을지 정한다: 나무, 바위, 풀, 밭, 초가. 벌판 쪽 땅(들판, 언덕, 여울, 다리, 숲)을 맡고 성과 진영은 siege.js에 있다.
// 병사는 |z| < EZ에서 싸운다. 그 안에는 밟고 지나갈 낮은 풀과 꽃과 잔돌만 둔다. 나무, 바위, 집은 바깥에 겹겹이 둔다
import { rng, vnoise, fbm, clamp, smooth, lerp } from './util.js';
import { STEP, BANKS, W, EZ, HALF, SIDE, X0, X1, Z0, Z1, GEO, zx } from './land.js';
import { EDGES } from './ground.js';
import { plantArt } from './season.js';
import { pick, rockNo } from './cards.js';
import { Arch } from './build.js';
import * as P from './props.js';

const LONG = W / 200, WIDE = (X1 - 12) / 628;                // 구역의 길이와 온 전장의 길이가 200m일 때의 몇 배인가. 심는 수에 곱한다
const HILLROCK = { small: [6, 4, 3], mid: [2, 3, 4, 7], big: [1, 5, 7, 8] }, BACK = -EZ, NX = X1 - X0, NZ = Z1 - Z0, OUT = HALF + SIDE * .45, IN = EZ - 1;
// 구역 다섯과 그 바깥 둘: [번호, 가운데 x, 폭]
const PLOTS = land => [...land.zones.map((z, i) => [i, zx(i), W]), [-1, -OUT, SIDE * .9], [5, OUT, SIDE * .9]];
// 들판의 밭과 초가 자리, 초가에서 큰길로 난 샛길. 땅을 칠하기 전에 정해야 해서 따로 있다
export function farmland(land, seed) {
  const R = rng(seed * 11 + 5), fields = [], homes = [], trails = []; for (const [i, cx, w] of PLOTS(land)) {
    if (land.kindAt(i) !== 'plain' || land.dir && land.cityAt(cx) > .1) continue; const s = R() < .5 ? -1 : 1, wide = w > 150;
    for (const g of wide ? [-1, 1] : [1]) { let x = cx + g * s * (wide ? 22 + R() * 6 : 6); for (let k = 0; k < (wide ? Math.round(W / 105) : 1); k++) { if (k && R() < .24) { x += g * s * 17; continue; } const fw = 19 + R() * 9; let z = BACK - 5.5 - R() * 3; for (let j = 0; j < 4; j++) { const d = 8.5 + R() * 4, m = fw * (.86 + R() * .14); if (R() < .84) fields.push({ x: Math.round(x + g * s * fw / 2), z: Math.round(z - d / 2), w: Math.round(m), d: Math.round(d) }); z -= d + 1.8 + R() * 1.6; } x += g * s * (fw + 2.4); } }
    const home = (x, z) => { homes.push({ i, x, z, s: R() < .5 ? -1 : 1 }); const q = R() < .5 ? -1 : 1, a = x + q * (5 + R() * 5), b = a + q * (7 + R() * 9); trails.push([[x, z + 6.6], [x + q * 1.6, z + 12], [a, BACK + 11], [b, land.roadZ(b) - 6], [b + q * 5, land.roadZ(b + q * 5)]]); };
    home(cx + (R() - .5) * 8, BACK - 13 - R() * 4); if (wide && R() < .7) home(cx - s * (W * .455), BACK - 17 - R() * 6); }
  return { fields, homes, trails };
}

export class Layout {
  constructor(bf) { this.bf = bf; this.S = bf.S; this.set = bf.set; this.L = bf.land; this.G = bf.ground; this.T = bf.tufts; const L = () => Array.from({ length: 7 }, () => []); this.trees = L(); this.front = L(); this.weeds = L(); this.rocks = L(); this.props = new Array(7).fill(null); this.R = rng(bf.seed * 7 + 1);
    // 이미 무엇이 놓인 자리. 1m 바둑판에 적어 둔다
    this.occ = new Uint8Array(NX * NZ); this.block = { push: b => this.fill(b) }; for (const r of this.L.rivers) if (r.k !== 'ford') this.fill([r.x - r.half - 2.6, r.x + r.half + 2.6, -GEO.bridge - .4, GEO.bridge + .4]);
    if (this.S.snow) this.T.bare = (x, z) => { const G = this.G; return .86 - G.maskAt(x, z, 0) * .42 - smooth(EZ + 4, 10, Math.abs(z)) * .30 - G.maskAt(x, z, 1) * .62 - G.maskAt(x, z, 2) * .12 - G.maskAt(x, z, 3) * .34 < .55; }; }
  fill([x0, x1, z0, z1]) { const a = clamp(Math.round(x0 - X0 - .4), 0, NX), b = clamp(Math.round(x1 - X0 + .4), 0, NX); for (let j = clamp(Math.round(z0 - Z0 - .4), 0, NZ), e = clamp(Math.round(z1 - Z0 + .4), 0, NZ); j < e; j++) this.occ.fill(1, j * NX + a, j * NX + b); }
  at(x, z) { const i = Math.floor(x - X0), j = Math.floor(z - Z0); return i < 0 || j < 0 || i >= NX || j >= NZ ? 1 : this.occ[j * NX + i]; }
  // 물이나 길, 건물 자리를 피한다
  free(x, z, pad = 1) { if (this.at(x, z) || this.L.shore(x, z) < pad) return false; if (pad > 1.2) { const p = pad - .5; if (this.at(x - p, z) || this.at(x + p, z) || this.at(x, z - p) || this.at(x, z + p)) return false; } return true; }
  zi(x) { for (let i = 6; i > 0; i--) if (x >= EDGES[i]) return i; return 0; }
  y(x, z) { return this.L.landAt(x, z); }
  arch(x) { const i = this.zi(x), A = this.props[i] ||= new Arch(0, 1, 0, 50); return A.part(x); }
  // k: season.js의 심는 이름(broad round pine tall willow bamboo bush poplar fir bloom)
  tree(k, x, z, s = 1, o = {}) {
    if (x < X0 + 8 || x > X1 - 8) return; const R = this.R, q = pick(this.set, plantArt(this.S, k, R()), R()); if (!q) return; const h = q.p.m * s * (.86 + R() * .28), y = this.y(x, z) - .06; (z >= IN ? this.front : this.trees)[this.zi(x)].push({ ...q, x, y, z, h, flip: R() < .5, b: .90 + R() * .2, r: R(), ...o });
    if (k !== 'bush' && z > BACK - 38) for (let i = 0, n = 2 + R.i(2); i < n; i++) this.T.add(this.S.snow ? 'dry' : R() < .6 ? 'low' : 'grass', x + R.s() * .7, z + .12 + R() * .4, { s: .62 + R() * .3 }); }
  // 큰 풀 한 포기. k: weed marsh under plume. 그림이 없으면 심지 않는다
  weed(k, x, z, s = 1) { const R = this.R, l = this.set.by[plantArt(this.S, k, R())]; if (!l || x < X0 + 8 || x > X1 - 8) return; const q = l[Math.floor(R() * l.length)]; this.weeds[this.zi(x)].push({ ...q, x, y: this.y(x, z) - .03, z, h: q.p.m * s * (.84 + R() * .32), flip: R() < .5, b: (.90 + R() * .18) * (q.p.sort === 't4' ? .86 : 1), r: R() }); }
  // h 높이(m). no를 안 주면 크기에 맞는 그림을 고른다
  rock(x, z, h, no, o = {}) { const R = this.R, w = this.L.waterAt(x, z), q = rockNo(this.set, no ?? R.pick(h < .85 ? HILLROCK.small : h < 1.9 ? HILLROCK.mid : HILLROCK.big)); if (!q || this.at(x, z)) return; const y = Math.max(this.y(x, z) - h * .05, w - .03); this.rocks[this.zi(x)].push({ ...q, x, y, z, h, flip: R() < .5, b: .88 + R() * .22, r: R(), ...o }); if (!o.bare && this.L.shore(x, z) > .6) for (let i = 0, n = 1 + R.i(3); i < n; i++) this.T.add(R() < .5 ? 'low' : 'grass', x + R.s() * h * .7, z + .10 + R() * .35, { s: .55 + R() * .35 }); }
  rocksNear(x, z, n, r, h0, h1) { const R = this.R; for (let i = 0; i < n; i++) { const a = R() * 6.28, q = Math.sqrt(R()) * r, b = z + Math.sin(a) * q, X = x + Math.cos(a) * q * 1.4; if (Math.abs(b) > EZ) this.rock(X, b, lerp(h0, h1, R() * R())); } }
  // 물건: 땅에 맞춰 놓고 밑에 그늘을 깐다
  put(x, z, yaw, w, d, fn, a = .85) { const A = this.arch(x), y = this.y(x, z); A.at(x, y, z, yaw, () => fn(A)); this.bf.shades.push([x, z, w * .9, d * .9, yaw, a, .4]); this.fill([x - w / 2, x + w / 2, z - d / 2, z + d / 2]); }

  // 온 전장에 고루: 풀 포기, 들꽃, 잔돌
  carpet() {
    const { R, L, G, T, S } = this, more = S.grass.more, F = S.name, dry = F === 'autumn' ? .34 : F === 'winter' ? .5 : .16, ok = (x, z, pad = .5) => G.maskAt(x, z, 3) < .2 && G.maskAt(x, z, 4) < .3 && this.free(x, z, pad), lx = X1 - 12;
    // 온 풀밭에 작은 포기를 고루: 바둑판을 흩트린 자리. 흙길에는 드문드문, 멀수록 성글게
    const fb = { spring: .16, summer: .10, autumn: .03, winter: 0 }[F];
    const soil = [0, 0], far = z => z < BACK - 20 || z > EZ + 12; for (let gz = -100; gz < Z1 - 4; gz += far(gz) ? 3 : 2) { const dx = far(gz) ? 3 : 2; for (let gx = -lx; gx < lx; gx += dx) {
      const x = gx + R.s() * 1.3, z = gz + R.s() * 1.2, road = G.maskAt(x, z, 0), f = G.maskAt(x, z, 2), [bare, lush] = G.soilAt(x, z, soil), clump = smooth(.40, .66, fbm(x * .11 + 2, z * .17 + 7, 2)), p = (.10 + 1.02 * clump) * (.55 + .6 * lush) * Math.min(1.15, more) * (1 - road * .93) * (1 - f * .66) * (1 - bare * .9); if (R() > p || !ok(x, z, .4)) continue;
      const two = R() < .30 + clump * .4, s = .62 + clump * .30 + R() * .30, parch = Math.min(.95, bare * .7 + (1 - lush) * .25), tall = R() < .16 + clump * .14; T.add(R() < dry * .22 + bare * .3 ? 'dry' : R() < fb ? 'bloom' : tall ? 'grass' : 'low', x, z, { s: s * (road > .5 ? .8 : 1) * (tall ? .62 : 1), dry: Math.max(parch, R() < dry ? .4 + R() * .5 : R() * .3) }); if (two) for (let k = 0, e = 1 + (clump > .6 && R() < .5 ? 1 : 0); k < e; k++) T.add(R() < .2 ? 'grass' : 'low', x + (R() < .5 ? -1 : 1) * (.5 + R() * .8), z + R.s() * .55, { s: s * (.45 + R() * .4), dry: parch });
    } }
    // 큰 포기는 무리를 지어 난다: 무리의 가운데를 뿌리고 그 둘레에 몇 포기씩. 싸움터 안에서는 무릎 높이다
    for (let i = 0; i < 9000 * more * WIDE; i++) {
      const x = (R() * 2 - 1) * lx, u = R(), z = u < .34 ? BACK - Math.pow(R(), .85) * 52 : u < .46 ? EZ + R() * 24 : (R() * 2 - 1) * EZ, lane = Math.abs(z) < EZ - .5, road = G.maskAt(x, z, 0); if (road > .30 + R() * .25 || !ok(x, z) || G.soilAt(x, z, soil)[0] > .35 + R() * .4) continue; const f = G.maskAt(x, z, 2), n = fbm(x * .045 + 9, z * .07 + 4, 2);
      if (R() > smooth(.36, .62, n) * (lane ? .72 : 1) + .06) continue; const wet = clamp(1 - L.shore(x, z) / 12), c = 2 + R.i(lane ? 4 : 5), big = lane ? .62 + R() * .16 : .86 + R() * .22, far = z < BACK - 24;
      const lush = F === 'spring' || F === 'summer', k = f > .5 ? R() < (lush ? .42 : .22) ? 'fern' : lush && R() < .3 ? 'leaf' : 'low' : R() < .12 + wet * .3 && !lane ? 'tall' : R() < dry ? 'dry' : 'grass'; if (f > .5 && lane && R() < .35) continue;
      for (let j = 0; j < c; j++) { const a = x + R.g() * 1.25, b = z + R.g() * .74; if (j && (G.maskAt(a, b, 0) > .5 || !ok(a, b, .3))) continue; T.add(j && R() < .25 ? 'low' : k, a, b, { s: big * (j ? .7 + R() * .35 : 1) * (far ? 1.12 : 1) * (k === 'fern' || k === 'leaf' ? .72 : 1) }); }
    }
    // 들꽃 무리
    const fl = (F === 'spring' ? 820 : F === 'summer' ? 480 : F === 'autumn' ? 300 : 0) * WIDE; for (let i = 0; i < fl; i++) { const x = (R() * 2 - 1) * lx, u = R(), z = u < .3 ? BACK - R() * 34 : u < .42 ? EZ + R() * 16 : (R() * 2 - 1) * EZ, c = R.i(4), n = 4 + R.i(F === 'spring' ? 12 : 8), k = R() < .5 ? 'daisy' : 'flower', lane = Math.abs(z) < EZ; for (let j = 0; j < n; j++) { const a = x + R.g() * 2.6, b = z + R.g() * 1.6; if (G.maskAt(a, b, 0) > .35 || G.maskAt(a, b, 2) > .6 || !ok(a, b, 1)) continue; T.add(k, a, b, { s: lane ? .60 : .8 + R() * .2, fl: c, dry: .1 }); } }
    // 억새(가을 들판의 주인공)와 키 큰 풀
    const pl = (F === 'autumn' ? 330 : F === 'winter' ? 170 : 90) * WIDE; for (let i = 0; i < pl; i++) { const x = (R() * 2 - 1) * lx, z = R() < .72 ? BACK - 1.5 - R() * 30 : EZ + 1.5 + R() * 14, n = 4 + R.i(8); if (G.maskAt(x, z, 2) > .4) continue; for (let j = 0; j < n; j++) { const a = x + R.g() * 2.6, b = z + R.g() * 1.2; if (Math.abs(b) < EZ + .3 || G.maskAt(a, b, 0) > .3 || !ok(a, b, 1.2)) continue; T.add(R() < .75 ? 'plume' : 'dry', a, b, { s: .72 + R() * .34, dry: .3 }); } }
    // 잔돌: 길과 물가에 하나씩, 또는 두셋씩 모여서
    for (let i = 0; i < 1000 * WIDE; i++) { const x = (R() * 2 - 1) * lx, z = -74 + R() * 126, d = G.maskAt(x, z, 0), w = G.maskAt(x, z, 1); if (d + w < .3 && R() < .7 || !ok(x, z, .4)) continue; const n = R() < .3 ? 2 + R.i(2) : 1; for (let j = 0; j < n; j++) this.rock(x + j * (.45 + R() * .5), z + R.s() * .35, (.17 + R() * R() * .42) * (j ? .7 : 1), undefined, { bare: 1 }); }
    if (F === 'autumn') for (const l of [...this.trees, ...this.front]) for (const t of l) if (t.h > 4 && t.z > BACK - 26 && !/pine|fir|bamboo/.test(t.p.sort)) for (let j = 0; j < 3; j++) T.add('litter', t.x + R.g() * t.h * .22, t.z + .3 + R() * t.h * .16, { s: .42 + R() * .2, dry: .8 });
  }
  // 큰 풀: 싸움터 안에서는 무릎 높이로 드문드문, 바깥은 허리 높이로 무리 지어. 물가에는 부들과 억새
  herbs() {
    const { R, L, G, S } = this, F = S.name, lx = X1 - 12, k0 = F === 'winter' ? .6 : 1, ok = (x, z, pad) => G.maskAt(x, z, 3) < .2 && G.maskAt(x, z, 4) < .3 && this.free(x, z, pad);
    for (let i = 0; i < 5200 * k0 * WIDE; i++) {
      const x = (R() * 2 - 1) * lx, u = R(), z = u < .30 ? BACK - Math.pow(R(), .9) * 40 : u < .46 ? EZ + 1 + R() * 26 : (R() * 2 - 1) * (EZ - .5), lane = Math.abs(z) < EZ, n = fbm(x * .05 + 31, z * .08 + 12, 2); if (L.dir && L.cityAt(x) > .3 && R() < .8 || R() > smooth(.44, .66, n) * (lane ? .62 : 1) + .05 || G.maskAt(x, z, 0) > .28 || !ok(x, z, .8)) continue;
      const f = G.maskAt(x, z, 2) > .5, c = lane ? 1 + (R() < .3 ? 1 : 0) : 1 + R.i(3), k = f ? 'under' : !lane && R() < .3 ? 'plume' : 'weed'; for (let j = 0; j < c; j++) { const a = x + (j ? R.g() * 1.1 : 0), b = z + (j ? R.g() * .7 : 0); if (!j || ok(a, b, .6)) this.weed(k, a, b, lane ? .62 + R() * .14 : .86 + R() * .3); }
    }
    // 물가를 따라
    for (const r of L.rivers) if (r.k !== 'moat') for (let z = Z0 + 8; z < Z1 - 6; z += 2.6 + R() * 4.2) for (const s of [-1, 1]) { if (R() < .42 || Math.abs(z) < GEO.bridge + 2 && r.k === 'bridge') continue; const lane = Math.abs(z) < EZ, x = L.riverX(r, z) + s * (L.riverHalf(r, z) + (r.k === 'ford' ? 1.2 : .4) + R() * 1.6), n = lane ? 1 + R.i(2) : 2 + R.i(4); for (let j = 0; j < n; j++) { const a = x + R.g() * .8, b = z + R.g() * 1.0; if (L.shore(a, b) > .15 && !this.at(a, b)) this.weed(R() < .75 ? 'marsh' : 'weed', a, b, lane ? .66 + R() * .12 : .9 + R() * .25); } }
  }
  // 밭의 이삭: 이랑을 따라 줄지어
  crops(fields) { const { R, T, S } = this, k = S.name === 'winter' ? 'stub' : S.name === 'autumn' || S.name === 'summer' ? 'grain' : 'grass'; fields.forEach((f, i) => { const cut = S.name === 'autumn' && i % 3 === 2, far = f.z < BACK - 26, dz = far ? 1.4 : 1.1, dx = far ? 1.15 : .9; for (let z = f.z - f.d / 2 + .5; z < f.z + f.d / 2; z += dz) for (let x = f.x - f.w / 2 + .4; x < f.x + f.w / 2; x += dx) if (R() < .95) T.add(cut ? 'stub' : k, x + R.s() * .18, z + R.s() * .10, { s: (cut || k === 'stub' ? .72 : k === 'grass' ? .7 : .86) * (far ? 1.22 : 1.06), dry: .1 }); this.fill([f.x - f.w / 2, f.x + f.w / 2, f.z - f.d / 2, f.z + f.d / 2]); }); }
  // 초가 한 채와 살림살이
  home(h) {
    const { R } = this, x = h.x, z = h.z; if (this.L.shore(x, z) < 12) return; this.put(x, z, R.s() * .10, 9, 7, A => P.house(A, R, { w: 7.4, d: 5.4, h: 2.35, rh: 2.3, style: 3 })); this.put(x + h.s * -8.4, z + 1.2, R.s() * .2, 6, 5.4, A => P.house(A, R, { w: 4.8, d: 4.2, h: 2.0, rh: 1.8, style: 3, detail: false }));
    this.put(x + h.s * 6.4, z + 2.4, 0, 2.6, 2.6, A => P.hay(A, 0, 0, 1)); this.put(x + h.s * 8.8, z + 1.2, 0, 2.2, 2.2, A => P.hay(A, 0, 0, .8)); this.put(x + h.s * 1.4, z + 5.0, .3, 3.6, 2, A => P.cart(A, R, R() < .5 ? 1 : 0)); for (const [a, b] of [[-3.4, 3.7], [-2.6, 3.9], [3.2, 3.6]]) this.put(x + a, z + b, 0, .8, .8, A => P.jar(A, 0, 0, 0, 1.05, R), .6);
    const g = (a, b) => this.y(a, b); P.fence(this.arch(x), R, [x - 12, z + 7.2], [x - 2.6, z + 6.9], g); P.fence(this.arch(x), R, [x + 2.4, z + 7.1], [x + 11, z + 6.8], g); this.fill([x - 12, x + 11, z + 6.4, z + 7.6]); this.tree('broad', x - h.s * 4.6, z - 4.6, 1.02); this.tree('round', x + h.s * 5.4, z - 5.2, .9); this.tree('bush', x + h.s * 3.6, z - 3.4, .8);
  }
  // 멀리 겹겹이 선 숲
  farWoods() {
    const { R, L } = this, N = { forest: 300, hill: 150, ford: 170, bridge: 170, plain: 150, camp: 120 }; for (const [i, cx, w] of PLOTS(L)) { if (L.dir && L.cityAt(cx) > .3 || L.zones[i]?.terrain === 'gate') continue; const n = Math.round((N[L.kindAt(i)] ?? 90) * w / 200);
      for (let k = 0, m = 0; k < n * 5 && m < n; k++) { const x = cx + (R() - .5) * w, z = BACK - 30 - Math.pow(R(), .8) * 62, c = vnoise(x * .034 + 50, z * .045), row = smooth(BACK - 38, BACK - 62, z); if (R() > smooth(.30, .60, c) * .8 + row * .5 || !this.free(x, z, 2)) continue; m++; this.tree(R() < .20 ? 'pine' : R() < .16 ? 'poplar' : R() < .6 ? 'broad' : 'tall', x, z, 1.04 + R() * .24, { b: .84 + R() * .16 }); } }
  }
  // 앞가장자리: 우듬지와 키 큰 풀만 화면 아래로 걸친다
  fore(cx, wet = 0, w = W) {
    const { R, T } = this, h = w / 2 - 3; for (let g = 0; g < Math.round(w / 26); g++) { const x0 = cx + R.s() * h, z0 = EZ + 3.5 + R() * 5; for (let k = 0; k < 10; k++) { const x = x0 + R.g() * 4, z = z0 + R.g() * 1.6; if (z > EZ + .8 && this.free(x, z, .5)) T.add(R() < .5 ? 'plume' : 'tall', x, z, { s: .74 + R() * .25 }); } }
    for (let g = 0; g < Math.round(w / 15); g++) { const x = cx + R.s() * h, z = EZ + 9 + R() * 26; if (this.free(x, z, 3)) this.tree(wet && R() < .5 ? 'willow' : R() < .55 ? 'round' : 'broad', x, z, .62 + (z > EZ + 20 ? .2 : 0)); } for (let k = 0; k < Math.round(w / 9); k++) { const x = cx + R.s() * h, z = EZ + 3 + R() * 20; if (this.free(x, z, 1.5)) this.tree('bush', x, z, .62 + R() * .35); }
    for (let k = 0; k < Math.round(w / 34); k++) this.rocksNear(cx + R.s() * h, EZ + 2.6 + R() * 9, 2 + R.i(3), 1.8, .4, 1.5);
  }
  // 나무 한 무리
  grove(x, z, n, r, mix) { const { R } = this; for (let k = 0; k < n; k++) { const a = x + R.g() * r, b = Math.min(z + R.g() * r * .45, BACK - 1.6); if (this.free(a, b, 2.2)) this.tree(mix ? R.pick(mix) : R() < .6 ? 'broad' : R() < .6 ? 'round' : 'pine', a, b, .88 + R() * .2); } }
  plain(i, cx, w = W) {
    const { R } = this, u = w / 200; for (let k = 0, n = Math.round(9 * u); k < n; k++) { const x = cx - w / 2 + (k + .2 + R() * .6) * w / n; this.grove(x, BACK - 5 - R() * 9, 3 + R.i(5), 5 + R() * 4); if (R() < .7) this.grove(x + R.s() * 9, BACK - 24 - R() * 16, 4 + R.i(5), 9); }
    for (let k = 0; k < 42 * u; k++) { const x = cx + R.s() * w * .49, z = BACK - 1.4 - Math.pow(R(), 1.3) * 34; if (this.free(x, z, 1.5)) this.tree('bush', x, z, .72 + R() * .6); }
    for (let k = 0; k < 13 * u; k++) { const x = cx + R.s() * w * .47, z = BACK - 1.6 - R() * 18; if (this.free(x, z, 2)) this.rocksNear(x, z, 2 + R.i(4), 2.0, .5, 2.2); } this.fore(cx, 0, w);
  }
  // 언덕 뒤쪽 비탈을 층층이 받치는 돌담. 같은 높이로 이어지는 줄을 따라 쌓는다. 군데군데 허물어져 있다
  terraces(i, cx) {
    const { R, L } = this, Q = [], ext = j => L.zones[j] && L.zones[j].terrain !== 'hill' ? W * .22 : 0, xa = cx - W * .5 - ext(i - 1), xb = cx + W * .5 + ext(i + 1), zs = BACK - 2.5, dz = .5, nz = 104, nx = Math.floor((xb - xa) / 1.5), H = new Float32Array(nx * nz); let hi = -99, lo = 99;
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) { const h = H[a * nz + b] = L.landAt(xa + a * 1.5, zs - b * dz); if (h > hi) hi = h; if (h < lo) lo = h; }
    for (let f = Math.floor(lo / STEP); f < hi / STEP; f++) { const y = (f + .5) * STEP; let run = []; const lay = () => {
        if (run.length >= 5) for (let k = 0; k + 1 < run.length; k++) { const [ax, az] = run[k], [bx, bz] = run[k + 1], x = (ax + bx) / 2, z = (az + bz) / 2, whole = vnoise(x * .06 + f * 5.3, f * 2.7 + 4); Q.push([x, z]); if (whole < .40) { if (R() < .3) this.rock(x + R.s() * .4, z + .6 + R() * .7, .45 + R() * .5); continue; } for (let j = 0; j < 2; j++) { const t = (j + R() * .7) / 2, w = R(); this.rock(lerp(ax, bx, t), lerp(az, bz, t) + .45 + R() * .25, STEP * (w < .16 ? 1.05 + R() * .3 : .58 + R() * .34), R.pick([2, 3, 4, 6, 2, 7]), { b: .74 + R() * .18, bare: 1 }); } }
        run = []; };
      for (let a = 0; a < nx; a++) { const x = xa + a * 1.5; let z0 = 0; for (let b = 0; b + 1 < nz; b++) { const h0 = H[a * nz + b], h1 = H[a * nz + b + 1]; if (h0 < y && h1 >= y) { z0 = zs - b * dz - dz * (y - h0) / (h1 - h0); break; } } if (!z0 || run.length && Math.abs(z0 - run[run.length - 1][1]) > 2.4) lay(); if (z0 && L.climb(x) > .12 && L.shore(x, z0) > 9) run.push([x, z0]); } lay(); }
    // 돌담 자리를 적어 두어 나무가 비켜 서게 한다
    this.wall = new Set(Q.map(([x, z]) => Math.round(x / 2) + ',' + Math.round(z / 2))); return Q;
  }
  hill(i, cx, up) {
    const { R, T, L } = this; if (up !== null) { const g = up === 1 ? 1 : -1; for (let f = 0; f < BANKS; f++) for (let z = BACK; z < 60; z += .74) { const x0 = L.bankX(i, f, z), road = this.G.maskAt(x0, z, 0);
        if (R() < .72 && road < .7) T.add(R() < .22 ? 'grass' : 'low', x0 + g * (1.6 + R() * 1.2), z + R.s() * .3, { s: .74 + R() * .3, dry: R() * .4 });          // 둑 위에 걸친 풀
        if (R() < .30 && road < .6) T.add('low', x0 + g * (-1.9 + R() * 2.9), z, { s: .62 + R() * .25, dry: .3 + R() * .5 }); if (R() < .12) this.rock(x0 + g * (-2.2 + R() * 1.8), z, .28 + R() * .42, undefined, { bare: 1 }); } }
    const s = up === 1 ? 1 : -1, Q = this.terraces(i, cx), off = (x, z) => { const a = Math.round(x / 2), b = Math.round(z / 2); for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) if (this.wall.has((a + j) + ',' + (b + k))) return false; return true; }, put = (n, f) => { for (let k = 0, t = 0; k < n && t < n * 5; t++) if (f()) k++; };      // 돌담 자리는 비켜 둔다
    put(52 * LONG, () => { const x = cx + s * (-12 + R() * (W / 2 + 10)), z = BACK - 3 - R() * 40; return off(x, z) && (this.tree(R() < .72 ? 'pine' : 'tall', x, z, (z > BACK - 14 ? .62 : .78) + R() * .22), true); }); for (let k = 0; k < 24 * LONG; k++) this.tree('broad', cx - s * (24 + R() * (W / 2 - 26)), BACK - 4 - R() * 32, .78 + R() * .16); put(62 * LONG, () => { const x = cx + R.s() * W * .49, z = BACK - 1.8 - R() * 36; return off(x, z) && (this.tree('bush', x, z, .7 + R() * .6), true); });
    put(30 * LONG, () => { const x = cx + s * (-22 + R() * (W / 2 + 20)), z = BACK - 1.8 - R() * 20, h = 1.7 + R() * 2.6; if (!off(x, z)) return false; this.rock(x, z, h); this.rocksNear(x, z + .8, 3, 2.2, .45, 1.3); return true; }); for (let k = 0; k < 20 * LONG; k++) { const x = cx + s * (-26 + R() * (W / 2 + 22)), z = EZ + 1.4 + R() * 9; this.rock(x, z, 1.1 + R() * 1.4); this.rocksNear(x, z + .5, 3, 2, .4, 1); }
    for (const [x, z] of Q) { if (R() < .8) T.add(R() < .5 ? 'grass' : 'dry', x + R.s() * .6, z + .62 + R() * .5, { s: .66 + R() * .3 }); if (R() < .5) T.add('low', x + R.s() * .6, z - .5 - R() * .4, { s: .7 }); } this.fore(cx);
  }
  ford(i, cx, r) {
    const { R, L, T } = this, deep = r.k === 'bridge', at = (z, o, s) => L.riverX(r, z) + s * (L.riverHalf(r, z) + o), abs = Math.abs, way = deep ? GEO.bridge + 2.6 : 7;
    for (const s of [-1, 1]) {
      for (let k = 0; k < 11; k++) { const z = BACK - 2.5 - k * 5 - R() * 3; this.tree(k % 4 === 3 ? 'round' : 'willow', at(z, 4 + R() * 5, s), z, .94 + R() * .2); } for (let k = 0; k < 30 * LONG; k++) { const z = BACK - 3 - R() * 36, x = at(z, 14 + R() * (W / 2 - 36), s); if (abs(x - cx) < W * .5) this.tree(R() < .55 ? 'broad' : R() < .5 ? 'pine' : 'round', x, z, .94); }
      for (let k = 0; k < 30 * LONG; k++) { const z = BACK - 1.6 - R() * 36; this.tree('bush', at(z, 2.6 + R() * (W / 2 - 30), s), z, .7 + R() * .5); } for (let k = 0; k < 3; k++) { const z = EZ + 9 + k * 8 + R() * 4; this.tree('willow', at(z, 5 + R() * 4, s), z, .7); }
      // 물가의 둥근 바위. 싸움터 안에는 낮은 것만
      for (let k = 0; k < 96; k++) { const z = -92 + R() * 150, o = -1.4 + R() * 3.2, h = .5 + R() * R() * 1.9; if (abs(z) < EZ) { if (abs(z) < way) continue; this.rock(at(z, deep ? -1.3 - R() * 1.1 : o * .8, s), z, Math.min(h, .58)); continue; } this.rock(at(z, o, s), z, h); }
      for (let k = 0; k < 5; k++) { const z = EZ + 1.6 + R() * 12; this.rocksNear(at(z, .5, s), z, 4, 2, .5, 1.6); } for (let k = 0; k < 7; k++) { const z = BACK - 1.6 - R() * 24; this.rocksNear(at(z, .3, s), z, 5, 2.2, .6, 2.4); }
      // 갈대와 물가 풀
      for (let k = 0; k < 40; k++) { const z = k < 20 ? BACK - .6 - R() * 46 : k < 26 ? EZ + .8 + R() * 16 : R.s() * EZ, lane = abs(z) < EZ, o = -.4 + R() * 1.4, n = (lane ? 4 : 7) + R.i(lane ? 5 : 9); if (abs(z) < way + 1.5) continue; for (let j = 0; j < n; j++) { const b = z + R.g() * 1.5; T.add('reed', at(b, o + R.g() * .55, s), b, { s: (lane ? .54 : z > 0 ? .7 : .86) * (.72 + R() * .42), dry: R() * .5 }); } if (R() < .6 && !lane) T.add('plume', at(z, o + 1.6, s), z + .8, { s: .8 }); }
      for (let k = 0; k < 470; k++) { const z = -96 + R() * 156; if (deep && abs(z) < way) continue; T.add(R() < .5 ? 'grass' : R() < .5 ? 'tall' : 'low', at(z, (deep ? .3 : 3.4) + R() * 3.8, s), z, { s: abs(z) < EZ ? .62 : .9, dry: .1 }); } for (let k = 0; k < 110; k++) { const z = -78 + R() * 130; if (abs(z) < way) continue; this.rock(at(z, -.5 + R() * 3.2, s), z, .24 + R() * R() * .55, undefined, { bare: 1 }); }
    }
    for (let k = 0; k < (deep ? 10 : 30); k++) { const z = R() < .7 ? BACK - 1.6 - R() * 46 : EZ + 1.6 + R() * 16; this.rock(L.riverX(r, z) + R.s() * r.half * .55, z, .7 + R() * 1.2); } this.fore(cx, 1);
  }
  forest(i, cx, w = W) {
    const { R, T, G } = this, u = w / 200, Q = new Map(), put = (k, x, z, s, gap) => { const a = Math.floor(x / 4), b = Math.floor(z / 4); for (let j = -1; j <= 1; j++) for (let e = -1; e <= 1; e++) for (const p of Q.get((a + j) + ',' + (b + e)) || []) if (Math.hypot(p[0] - x, (p[1] - z) * 1.3) < gap) return false; const q = a + ',' + b; Q.has(q) ? Q.get(q).push([x, z]) : Q.set(q, [[x, z]]); this.tree(k, x, z, s); return true; };
    for (let k = 0, n = 0; k < 4200 * u && n < 330 * u; k++) { const x = cx + R.s() * (w / 2 + 3), z = BACK - 1.8 - Math.pow(R(), .85) * 40, edge = smooth(w / 2, w / 2 - 18, Math.abs(x - cx)); if (R() > .4 + edge || !this.free(x, z, 2)) continue; const c = vnoise(x * .05 + 3, z * .08 + i); if (put(c > .56 ? 'broad' : c > .38 ? 'tall' : R() < .7 ? 'pine' : 'round', x, z, .84 + R() * .26, 2.6 + (z < BACK - 14 ? .5 : 0))) n++; }
    for (let k = 0; k < 13 * u; k++) { const x = cx - w * .46 + (k + R() * .5) * w * .92 / (13 * u), z = BACK - 2.2 - R() * 9; for (let j = 0; j < 2; j++) this.tree('bamboo', x + j * 2.3, z + R.s(), .9 + R() * .2); } for (let k = 0; k < 100 * u; k++) { const x = cx + R.s() * w * .5, z = R() < .75 ? BACK - .8 - R() * 18 : EZ + 1.4 + R() * 10; this.tree('bush', x, z, .6 + R() * .5); } for (let k = 0; k < 24 * u; k++) this.rocksNear(cx + R.s() * w * .47, k % 3 ? BACK - 1.4 - R() * 12 : EZ + 1.4 + R() * 8, 3, 1.8, .45, 1.9);
    for (let k = 0; k < 40 * u; k++) { const x = cx + R.s() * w * .49, z = EZ + 9 + R() * 34; if (this.free(x, z, 2)) this.tree(R() < .5 ? 'round' : 'tall', x, z, .64 + R() * .2); }
    for (let k = 0; k < 2100 * u; k++) { const x = cx + R.s() * w * .52, z = -72 + R() * 128, f = G.maskAt(x, z, 2); if (f < .35 || G.maskAt(x, z, 0) > .5 || !this.free(x, z, .4)) continue; const li = this.S.name === 'winter' || R() < .5, lane = Math.abs(z) < EZ, n = 1 + (R() < .4 ? 1 + R.i(3) : 0); for (let j = 0; j < n; j++) T.add(li ? 'litter' : 'fern', x + (j ? R.g() * 1.3 : 0), z + (j ? R.g() * .8 : 0), { s: (lane ? .62 : .85) * (li ? .66 : 1), dry: this.S.name === 'autumn' ? .8 : .3 }); }
    // 이끼 낀 바위: 싸움터 안에는 낮은 것만
    for (let k = 0; k < 26 * u; k++) { const x = cx + R.s() * w * .47, z = R.s() * (EZ - 2); if (G.maskAt(x, z, 0) < .3) { const h = .26 + R() * .26; this.rock(x, z, h); if (R() < .6) this.rock(x + .7 + R() * .5, z + .3, h * .6); } }
  }
  // 성 앞 벌판(해자 바깥): 버려진 목책과 덤불. 싸움터 밖에만
  moatField(i, cx) {
    const { R } = this, d = this.L.dir, x0 = GEO.moat + 8, len = W / 2 - x0, m = len / 83, X = () => cx - d * (x0 + R() * len); for (let k = 0; k < 8 * m; k++) this.grove(X(), BACK - 6 - R() * 26, 3 + R.i(5), 6); for (let k = 0; k < 26 * m; k++) { const x = X(), z = BACK - 1.4 - R() * 34; if (this.free(x, z, 1.5)) this.tree('bush', x, z, .7 + R() * .5); } for (let k = 0; k < 9 * m; k++) this.rocksNear(X(), BACK - 2 - R() * 16, 2 + R.i(4), 2, .5, 2);
    for (let k = 0; k < 60 * m; k++) { const x = X(), z = BACK - 34 - R() * 58; if (this.free(x, z, 2)) this.tree(R() < .3 ? 'pine' : R() < .6 ? 'broad' : 'tall', x, z, 1.05 + R() * .2, { b: .86 + R() * .14 }); }
    for (let k = 0; k < 7 * m; k++) { const x = X(), z = k % 2 ? EZ + 3 + R() * 6 : BACK - 2.4 - R() * 5; if (this.free(x, z, 2.4)) this.put(x, z, R.s() * .5, 3.6, 1.8, A => P.barricade(A, R)); } this.fore(cx - d * (x0 + len / 2), 0, len);
  }
  field() { const L = this.L; for (const [i, cx, w] of PLOTS(L)) { const t = L.kindAt(i); if (i >= 0 && t === 'hill') this.hill(i, cx, L.zones[i].up); else if (t === 'ford' || t === 'bridge') this.ford(i, cx, L.riverAt(cx)); else if (t === 'gate') this.moatField(i, cx); else if (L.dir && L.cityAt(cx) > .3) continue; else if (t === 'forest') this.forest(i, cx, w); else if (t === 'plain') this.plain(i, cx, w); } }
}
