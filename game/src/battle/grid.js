// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 가까운 사람만 찾기 위한 격자. 편마다 하나씩 둔다. 한 줄(x 방향)의 칸이 이어져 있어서 줄 단위로 훑으면 빠르다.
import { W, D } from './const.js';
export const CELL = 2.7, GW = Math.ceil(W / CELL), GH = Math.ceil(D / CELL), NC = GW * GH;
export const colOf = x => { const c = ((x + W / 2) / CELL) | 0; return c < 0 ? 0 : c >= GW ? GW - 1 : c; };
export const rowOf = z => { const c = ((z + D / 2) / CELL) | 0; return c < 0 ? 0 : c >= GH ? GH - 1 : c; };

export class Grid {
  constructor(cap) { this.start = new Int32Array(NC + 1); this.item = new Int32Array(cap); this.cell = new Int32Array(cap); this.fill = new Int32Array(NC); this.ids = new Int32Array(cap); this.m = 0; }
  // ids에 넣을 사람을 차례로 add 한 뒤 build
  clear() { this.m = 0; }
  add(i) { this.ids[this.m++] = i; }
  build(x, z) {
    const { start, item, cell, fill, ids, m } = this;
    start.fill(0);
    for (let q = 0; q < m; q++) { const i = ids[q], c = rowOf(z[i]) * GW + colOf(x[i]); cell[q] = c; start[c + 1]++; }
    for (let c = 0; c < NC; c++) { start[c + 1] += start[c]; fill[c] = start[c]; }
    for (let q = 0; q < m; q++) item[fill[cell[q]]++] = ids[q];
  }
}
