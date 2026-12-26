// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 진영의 끝: 싸우는 구역의 양 끝에 서는 큰 깃발 줄, 낮은 목책 몇 토막, 가운데의 열린 문. 달아나는 장수가 어디까지 달려야 하는지 한눈에 보인다(규칙은 battle/flight.js, GEO.exit).
//   const c = new Camps(bf);  c.front(i, shut)   판이 시작할 때 부른다. 왼쪽 끝은 0번 편, 오른쪽 끝은 1번 편의 색이다. shut[편]이 참이면(십면매복) 그 편의 끝에는 상대편이 숨어 있다가 길을 막았다(ambush.js)
// 병사가 서는 땅(|x| < GEO.exit) 안에는 아무것도 세우지 않는다. 앞쪽(카메라 쪽) 깃발은 낮아서 싸움을 가리지 않는다
import { Arch, archMeshes, TINT as C } from './build.js';
import { castOf, M } from './mats.js';
import { flagMesh } from './cloth.js';
import { GEO, zx } from './land.js';
import { mixc, mulc, rng } from './util.js';
import * as P from './props.js';
import { Ambush } from './ambush.js';

const LINE = GEO.exit + 2.4, GATE = 7.6;                      // 목책이 서는 |x|, 문 폭의 절반
export class Camps {
  constructor(bf) { this.bf = bf; this.on = ''; this.parts = []; this.trap = new Ambush(bf); }
  // 끝마다 쓸 수 있는 폭의 절반. 성안 거리와 맞닿은 끝은 집 앞까지만
  wide(i, s) { const k = q => ['street'].includes(this.bf.land.kindAt(q)) ? GEO.street - 2.4 : GEO.edgeZ + 1.6; return Math.min(k(i), k(i + s)); }
  front(i, shut) {
    const key = i + (shut?.[0] ? '<' : '') + (shut?.[1] ? '>' : ''); if (key === this.on || !this.bf.land.zones[i]) return; this.on = key; this.clear(); this.trap.clear(); const flags = [], { bf } = this, L = bf.land, here = L.zones[i].terrain;
    for (const s of [-1, 1]) {
      const t = s < 0 ? 0 : 1; if (shut?.[t]) { this.trap.end(i, s, this.wide(i, s), 1 - t); continue; }
      if (here === 'gate' && s === L.dir) continue;           // 성문을 지키는 편의 끝은 성문이다
      this.end(i, s, flags, here === 'camp' && s === L.dir || here === 'gate' && L.kindAt(i + s) === 'camp');
    }
    if (flags.length) { const f = flagMesh(flags, bf.colors); this.add(f.mesh, f.shadow); }
    this.trap.done();
  }
  // 한쪽 끝. plain: 공격군 진영의 목책이 이미 서 있는 곳이라 깃발만 세운다
  end(i, s, flags, plain) {
    const { bf } = this, L = bf.land, team = s < 0 ? 0 : 1, X = zx(i) + s * LINE, y0 = L.landAt(X, 0), A = new Arch(X, s, y0), R = rng(bf.seed * 7 + i * 13 + team), g = (x, z) => L.landAt(X + s * x, z) - y0, w = this.wide(i, s), tint = mixc(bf.colors[team], C.cloth, .08);
    const flag = (x, z, h, k) => { const y = g(x, z); A.at(x, y, z, 0, () => { A.post(0, -.3, 0, .11, h + .3, C.woodDark, M.grain, { sides: 6, r2: .07 }); A.box(0, h, 0, .16, .46, .16, C.gold, 0, { e: .7, top: [.2, .2] }); A.box(0, h - .5, 0, .24, .24, .24, tint, M.cloth, { e: .7 }); }); flags.push([X + s * x, y0 + y + h - .14, z, k, team]); };
    // 문 곁의 가장 큰 깃발 둘, 그 바깥으로 줄지어 선 깃발. 앞쪽은 낮다
    for (const q of [-1, 1]) flag(q < 0 ? .5 : 2.2, q * (GATE + 1.1), q < 0 ? 10.4 : 4.5, q < 0 ? 2 : .95);
    for (const q of [-1, 1]) for (let z = GATE + 7.4, k = 0; z < w; z += 6.3, k++) flag((q < 0 ? .9 : 2) + (k & 1) * .8, q * z, (q < 0 ? 8.4 : 4) + R() * .4, q < 0 ? 1.55 : .85);
    if (!plain) {
      for (const [a, b] of [[GATE + 3.2, GATE + 9.4], [GATE + 13.6, GATE + 19.8], [GATE + 24, GATE + 30]]) for (const q of [-1, 1]) if (b < w + 1.5) P.palisade(A, R, [0, q * a], [0, q * b], g, { h: 1.5, gap: .4 });
      // 바깥으로 활짝 열린 문
      for (const q of [-1, 1]) A.at(0, g(0, q * GATE), q * GATE, 0, () => {
        A.box(0, -.4, 0, .7, 4.4, .7, C.wood, M.bark, { e: .8 }); A.box(0, 4, 0, 1, .26, 1, C.woodDark, 0, { e: .8 }); A.box(0, 2.6, 0, .78, .8, .78, tint, M.cloth, { e: .8 });
        A.at(.4, 0, 0, q * .22, () => { for (let k = 0; k < 7; k++) A.box(.5 + k * .66, .15, 0, .58, 2.5 + (k % 2) * .12, .16, mulc(C.woodPale, .82 + R() * .2), M.plank, { e: .85, rot: true }); for (const y of [.7, 1.9]) A.box(2.5, y, q * .12, 4.5, .2, .14, C.woodDark, M.grain, { e: .7 }); });
      });
    }
    for (const m of archMeshes(A, bf.S)) this.add(m, m.userData.cast ? castOf(m) : null);
  }
  add(m, shade) { this.bf.root.add(m); this.parts.push([this.bf.root, m]); if (shade) { this.bf.low.add(shade); this.parts.push([this.bf.low, shade]); } }
  clear() { const gone = new Set(); for (const [g, m] of this.parts) { g.remove(m); if (!gone.has(m.geometry)) { gone.add(m.geometry); m.geometry.dispose(); } } this.parts.length = 0; }
}
