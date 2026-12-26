// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 숲 싸움터 안에 선 나무들. 자리는 전투 규칙이 정하고(setTrees) 여기서는 그 자리에 나무를 세우고 밑동 둘레를 꾸민다.
// 뒤에 사람이 서면 그 자리의 잎이 옅어진다(cards.js의 PEEK). 앞장선 장수를 가리면 나무 전체가 옅어진다(Cards.fade)
import { Cards, pick } from './cards.js';
import { plantArt } from './season.js';
import { Tufts, batch } from './tufts.js';
import { rng } from './util.js';
import { EZ, W, zx } from './land.js';

export class WoodTrees {
  constructor(bf, zone) { this.bf = bf; this.zone = zone; this.cx = zx(zone); this.key = null; this.cards = null; this.t = 1; }
  // list가 없으면 비슷하게 스스로 정한다(전투 규칙이 자리를 알려 주기 전에 보이는 숲)
  set(list) {
    const { bf, cx, zone } = this, L = bf.land, S = bf.S, R = rng(bf.seed * 13 + zone); if (!list) { list = []; for (let k = 0; k < 600 && list.length < 32; k++) { const x = (k % 2 ? 1 : -1) * (3 + R() * (W / 2 - 24)), z = R.s() * (EZ - 4.5); if (list.some(t => (t.x - x) ** 2 + (t.z - z) ** 2 < 86)) continue; list.push({ x, z, r: .6 + R() * .25 }); } }
    const key = list.map(t => t.x.toFixed(2) + ',' + t.z.toFixed(2)).join(' '); if (key === this.key) return; const first = this.key === null; this.key = key; if (this.cards) this.drop();
    const T = new Tufts(L, R), items = list.map(t => { const q = rng(Math.round(t.x * 100) * 31 + Math.round(t.z * 100)), x = cx + t.x, z = t.z, k = pick(bf.set, plantArt(S, S.plant.lane ? 'lane' : 'tall', q()), q()); for (let i = 0; i < 4; i++) T.add(S.snow ? 'dry' : i < 2 && bf.season !== 'autumn' ? 'fern' : 'low', x + q.s() * (.5 + t.r), z + .10 + q() * .6, { s: .58 + q() * .25 }); return { ...k, x, y: L.landAt(x, z) - .06, z, h: Math.min(9.6, k.p.m * (.78 + t.r * .16)) * (.92 + q() * .16), flip: q() < .5, b: .92 + q() * .16, r: q() }; }); const n = items.length; for (let i = 0; i < n; i++) { const t = items[i], q = rng(Math.round(t.x * 90) + Math.round(t.z * 170)); if (q() < .3) continue; const l = bf.set.by[plantArt(S, 'under', q())]; if (!l) break; const p = l[0], x = t.x + (q() < .5 ? -1 : 1) * (.8 + q() * .7), z = t.z + .15 + q() * .7; items.push({ ...p, x, y: L.landAt(x, z) - .03, z, h: p.p.m * (.66 + q() * .24), flip: q() < .5, b: .9 + q() * .16, r: q() }); }
    this.cards = new Cards(items, bf.set, { peek: true }); this.grass = batch(T.all, bf.tuftMat, '나무 밑 풀'); bf.zones[zone + 1].add(this.cards.group, this.grass); bf.lows[zone + 1].add(this.cards.shade); if (!first) { this.t = 0; this.cards.grow(0); }
  }
  // 새 나무는 짧게 자라난다
  update(dt) { if (this.t >= 1) return; this.t = Math.min(1, this.t + Math.min(dt, .05) / .5); this.cards.grow(this.t); }
  fade(heroes, camera, dt) { this.cards?.fade(heroes, camera, dt); }
  drop() { this.cards.dispose(); this.grass.parent?.remove(this.grass); this.grass.geometry.dispose(); this.cards = null; }
}
