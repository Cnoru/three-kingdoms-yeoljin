// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 십면매복: 달아날 길이 막힌 진영의 끝. 제 깃발과 목책이 서 있어야 할 자리에, 숨어 있던 상대편이 거마를 한 줄로 늘어놓고 그 뒤에 깃발을 세우고 불을 피운다.
// 먼 쪽 가장자리에도 그 끝에서부터 앞줄 곁까지 깃발이 선다: 첫 순간부터 에워싸인 것이 보인다. 카메라 쪽 가장자리에는 아무것도 세우지 않는다(싸움을 가리지 않는다).
//   const a = new Ambush(bf);  a.clear();  a.end(구역, 쪽 -1|1, 폭의 절반, 숨어 있던 편);  a.done()      camp.js의 front가 부른다
//   a.breach(편, z)  이름난 말을 탄 장수가 그 자리를 뚫는다: 거마가 넘어가고 깃발이 쓰러진다. 뚫린 곳의 세계 좌표 { x, z }를 돌려준다(뚫을 것이 없으면 null)
// 거마, 깃대, 횃불, 모닥불은 도형 하나씩을 여러 번 찍는다. 전장을 만들 때 땅 밑에 하나씩 넣어 두어 셰이더를 미리 만든다(싸우다가 새로 만들지 않는다)
import * as THREE from 'three';
import { Arch, TINT as C } from './build.js';
import { castOf, solid, M } from './mats.js';
import { flagMesh, fireMeshes } from './cloth.js';
import { GEO, zx } from './land.js';
import { mulc, rng, keep, clamp } from './util.js';
import * as P from './props.js';

export const TRAP = {
  line: GEO.exit + 2.4,      // 거마가 서는 |x|(진영의 끝 바로 밖)
  gap: 4.7,                  // 거마 사이
  flags: 6.9, tall: 1, low: .54,      // 거마 뒤 깃발 사이, 먼 쪽과 카메라 쪽 깃대의 크기(1이면 9m)
  side: [9, 100], step: 11,  // 먼 쪽 가장자리: 진영의 끝에서 몇 m부터 몇 m까지, 깃발 사이
  fall: .62,                 // 쓰러지는 시간(초)
};
const POLE = 9, MAX = { pole: 56, block: 40, stand: 28, pyre: 12 }, UP = new THREE.Vector3(0, 1, 0);
const SHAPE = {
  pole(A) { A.post(0, -.5, 0, .12, POLE + .5, C.woodDark, M.grain, { sides: 6, r2: .075 }); A.lathe(0, POLE - .05, 0, [[.05, 0], [.15, .24], [.015, .86]], mulc(C.iron, 1.25), 0, { sides: 6 }); A.ball(0, POLE - .1, 0, .17, .20, .17, C.cinnabar, 0, { sides: 7, rows: 4 }); },
  block(A, R) { A.at(0, 0, 0, Math.PI / 2, () => A.scale(1.42, () => P.barricade(A, R))); },
  stand(A) { A.post(0, -.3, 0, .085, 2.5, C.woodDark, M.bark, { sides: 6, r2: .07, cap: false }); A.lathe(0, 2.05, 0, [[.07, 0], [.23, .16], [.29, .40], [.21, .38]], C.iron, 0, { sides: 9 }); },
  pyre(A, R) { A.scale(1.5, () => P.campfire(A, R, { pot: false })); },
};
let shapes = null;

export class Ambush {
  constructor(bf) {
    this.bf = bf; this.parts = []; this.falls = []; this.lists(); shapes ||= keep(Object.fromEntries(Object.entries(SHAPE).map(([k, f], i) => { const A = new Arch(0, 1, 0); f(A, rng(i + 11)); return [k, A.geometry()]; }))); const S = solid(bf.S), dot = new THREE.Matrix4().makeScale(.01, .01, .01).setPosition(0, -60, 0); this.sets = {};
    for (const k in shapes) { const m = new THREE.InstancedMesh(shapes[k], S, MAX[k]); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setMatrixAt(0, dot); m.count = 1; m.frustumCulled = false; m.renderOrder = 1; m.visible = false; m.userData.floor = -99; bf.root.add(m); const s = castOf(m); s.count = 1; bf.low.add(s); this.sets[k] = m; }
    const f = fireMeshes([[0, -60, 0, .01, 1]]); f.traverse(o => { if (o.isMesh) o.visible = false; }); bf.root.add(f); bf.ticks.push(dt => this.update(dt));
  }
  lists() { this.at = { pole: [], block: [], stand: [], pyre: [] }; this.flags = []; this.fires = []; }
  clear() { for (const [g, o] of this.parts) { g.remove(o); o.traverse(q => { if (q.isMesh) q.geometry.dispose(); }); } this.parts.length = this.falls.length = 0; this.lists(); for (const k in this.sets) this.show(k, 0); }
  show(k, n) { const m = this.sets[k], s = m.userData.shadow; m.count = s.count = Math.max(1, n); m.visible = s.visible = n > 0; }
  put(k, x, y, z, yaw = 0, size = 1, end = 0) { const L = this.at[k]; if (L.length >= MAX[k]) return null; const o = { x, y, z, yaw, size, end, i: L.length }; L.push(o); return o; }
  // 깃발 하나: 깃대와 천. size는 깃대 크기, cloth는 천의 크기
  flag(x, z, size, cloth, team, end = 0) { const y = this.bf.land.landAt(x, z), o = this.put('pole', x, y, z, 0, size, end); if (o) { o.f = this.flags.length; o.cloth = cloth; this.flags.push([x, y + POLE * size - .16, z, cloth, team]); } }
  torch(x, z) { const y = this.bf.land.landAt(x, z); if (this.put('stand', x, y, z)) this.fires.push([x, y + 2.3, z, .5, 0]); }
  pyre(x, z, k = 1, smoke = 1) { const y = this.bf.land.landAt(x, z); if (this.put('pyre', x, y, z, 0, k)) this.fires.push([x, y + .2, z, 1.25 * k, smoke]); }
  // 한쪽 끝을 막는다. s -1은 왼쪽(0번 편의 끝), 1은 오른쪽. team은 숨어 있던 편
  end(i, s, w, team) {
    const L = this.bf.land, T = TRAP, X = zx(i) + s * T.line, R = rng(this.bf.seed * 5 + i * 17 + (s > 0 ? 3 : 1)), here = L.zones[i].terrain, dry = (x, z) => !(L.waterAt(x, z) > L.landAt(x, z));
    // 성문을 지키는 편: 성벽 밑, 성문의 양옆에 적의 깃발이 섰다. 문 앞은 싸우는 땅이라 거마를 놓지 않는다
    if (here === 'gate' && s === L.dir) { const x = L.gateX - s * 1.5; for (const z of [-33, -27, -21, -15]) this.flag(x, z + R.s() * .6, T.tall * .9, 1.6, team, s); for (const z of [15, 22, 29]) this.flag(x, z, T.low, .95, team, s); for (const z of [-30, -18, 18]) this.torch(x - s * .4, z); return; }
    const n = Math.max(2, Math.round(2 * w / T.gap)); for (let k = 0; k < n; k++) { const z = -w + (k + .5) * 2 * w / n, x = X + R.s() * .4; this.put('block', x, L.landAt(x, z), z, R.s() * .16 + (R() < .5 ? Math.PI : 0), .94 + R() * .14, s); }
    const m = Math.max(2, Math.round(2 * w / T.flags)); for (let k = 0; k < m; k++) { const z = -w + (k + .5) * 2 * w / m, far = z < 5; this.flag(X + s * (2.5 + (k & 1) * 1.2), z + R.s() * .7, (far ? T.tall : T.low) * (.94 + R() * .14), far ? 1.75 : .95, team, s); }
    for (const [z, k] of [[-.72, 1], [-.30, 1.15], [.10, .9], [.58, .62]]) this.pyre(X + s * (1.9 + R() * .5), z * w, k, z < .3 ? 1 : 0); for (const z of [-.94, -.50, -.10, .34, .80]) this.torch(X + s * 1.7, z * w);
    // 먼 쪽 가장자리: 집과 담이 선 구역에는 세우지 않는다
    if (here === 'street' || here === 'hall') return; const E = GEO.edgeZ; let k = 0;
    for (let d = T.side[0] + R() * 2; d < T.side[1]; d += T.step + R.s() * 1.6, k++) { const x = X - s * d, z = -(E + .5 + R() * 1.3); if (L.cityAt?.(x) > .2 || !dry(x, z)) continue; this.flag(x, z, T.tall * (.80 + R() * .16), 1.4, team); if (k % 3 === 1) { if (dry(x + 4.6, z - 1.6)) this.pyre(x + 4.6, z - 1.6, .85, .8); } else if (dry(x + 2.4, z + .3)) this.torch(x + 2.4, z + .3); }
  }
  done() {
    for (const k in this.sets) { const L = this.at[k]; for (const o of L) this.set(k, o); this.show(k, L.length); this.sets[k].instanceMatrix.needsUpdate = true; }
    if (this.flags.length) { const f = this.cloth = flagMesh(this.flags, this.bf.colors); this.bf.root.add(f.mesh); this.bf.low.add(f.shadow); this.parts.push([this.bf.root, f.mesh], [this.bf.low, f.shadow]); }
    if (this.fires.length) { const g = fireMeshes(this.fires); this.bf.root.add(g); this.parts.push([this.bf.root, g]); }
  }
  set(k, o, q = null, dx = 0, dy = 0, dz = 0) { const { M4, V, Q, Z } = this.tmp ||= { M4: new THREE.Matrix4(), V: new THREE.Vector3(), Q: new THREE.Quaternion(), Z: new THREE.Vector3() }; Q.setFromAxisAngle(UP, o.yaw); if (q) Q.premultiply(q); this.sets[k].setMatrixAt(o.i, M4.compose(V.set(o.x + dx, o.y + dy, o.z + dz), Q, Z.setScalar(o.size))); }

  // 말 한 필이 뚫고 나간다. 가장 가까운 거마는 밖으로 넘어가고 양옆의 것은 밀리고, 곁의 깃발 둘이 바깥쪽으로 쓰러진다
  breach(team, z) {
    const s = team ? 1 : -1, near = (L, r) => L.filter(o => o.end === s && !o.down && Math.abs(o.z - z) < r).sort((a, b) => Math.abs(a.z - z) - Math.abs(b.z - z)), B = near(this.at.block, 7.2), F = near(this.at.pole, 7.5).slice(0, 2); if (!B.length && !F.length) return null;
    B.forEach((o, j) => { o.down = 1; const side = Math.sign(o.z - z) || 1; this.falls.push({ k: 'block', o, t: j ? -.03 : 0, s, side, roll: j ? .35 : 2.75, out: j ? 1.1 : 3.6, up: j ? .15 : 1.25, turn: j ? side * .5 : .25 }); });
    F.forEach((o, j) => { o.down = 1; const a = (Math.sign(o.z - z) || 1) * (.45 + j * .3); this.falls.push({ k: 'pole', o, t: -.08 - j * .13, ax: new THREE.Vector3(Math.sin(a), 0, -s * Math.cos(a)), life: 1.0 }); });
    return { x: (B[0] || F[0]).x, z: clamp(z, (B[0] || F[0]).z - 2, (B[0] || F[0]).z + 2) };
  }
  update(dt) {
    if (!this.falls.length || !(dt > 0)) return; const q = this.q ||= new THREE.Quaternion(), r = this.q2 ||= new THREE.Quaternion(), v = this.v ||= new THREE.Vector3(), ZA = this.za ||= new THREE.Vector3(0, 0, 1);
    this.falls = this.falls.filter(f => {
      f.t += dt; const k = clamp(f.t / (f.life || TRAP.fall)), o = f.o; if (f.t <= 0) return true;
      if (f.k === 'block') { const e = 1 - (1 - k) * (1 - k); q.setFromAxisAngle(ZA, -f.s * f.roll * e).multiply(r.setFromAxisAngle(UP, f.turn * e)); this.set('block', o, q, f.s * f.out * e, f.up * 4 * k * (1 - k) + (f.roll > 1 ? 1.85 * o.size * e : 0), f.side * f.out * .25 * e); }
      else { const a = 1.5 * (k < .82 ? (k / .82) ** 2.2 : 1 - .10 * Math.sin((k - .82) / .18 * Math.PI)); q.setFromAxisAngle(f.ax, a); this.set('pole', o, q); v.set(0, POLE * o.size - .16, 0).applyQuaternion(q); const A = this.cloth?.mesh.geometry.getAttribute('iA'); if (A) { A.setXYZW(o.f, o.x + v.x, o.y + v.y + .1, o.z + v.z, o.cloth * (1 - .35 * k)); A.needsUpdate = true; } }
      this.sets[f.k].instanceMatrix.needsUpdate = true; return k < 1; });
  }
}
