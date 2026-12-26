// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 성문 문짝. open()을 부르면 부서지지 않고 두 문짝이 안으로 돌아 열린다(주인 없는 성의 성 사람들이 열어 줄 때).
// way(on)은 안의 편이 드나드는 동안만 여는 것이다: 열려 있다가 도로 닫히고, 다 닫히면 다시 한 장의 닫힌 문이다.
// 닫힌 문 → brk()를 부르면 문짝이 터져 나가고 널빤지와 나뭇조각이 튀었다가 땅(또는 해자)에 떨어져 남는다.
import * as THREE from 'three';
import { paintMaterial } from '../paint.js';
import { Arch, TINT as C, archMesh } from './build.js';
import { M, solid } from './mats.js';
import { rng, mulc, keep, clamp } from './util.js';
import { WALL, GK } from './castle.js';

const X = 1.25, r = WALL.arch, r1 = r * GK, top = z => WALL.spring + WALL.rise * Math.sqrt(Math.max(0, 1 - (z / r) ** 2)), G = 15;      // 문짝은 작은 치수로 짓고 GK배 한다
function leaf(A, q) {
  const n = 5, p = r / n, h = WALL.spring + WALL.rise; for (let i = 0; i < n; i++) A.box(0, 0, q * (i + .5) * p, .22, h, p - .03, mulc(C.redDark, 1.0 + (i * 37 % 5) * .05), M.plank, { e: .85 });
  for (const y of [.45, 2.2, 3.75]) A.box(-.15, y, q * r / 2, .09, .28, r - .10, mulc(C.iron, .85), 0, { e: .85 }); for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) A.ball(-.13, .98 + j * .74, q * (.42 + i * .78), .10, .10, .10, C.gold, 0, { sides: 7, rows: 4 }); A.ball(-.17, 2.02, q * .44, .16, .25, .25, C.gold, 0, { sides: 12, rows: 6 }); for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; A.ball(-.27, 1.74 + Math.cos(a) * .25, q * .44 + Math.sin(a) * .21, .055, .085, .085, mulc(C.gold, .74 + .2 * Math.cos(a)), 0, { sides: 6, rows: 4 }); }
}
// 부서진 뒤에 문설주에 매달려 남는 것
function wreck(A, R) {
  for (const q of [-1, 1]) A.at(X, 0, q * (r - .08), -q * 1.18, () => { for (let i = 0; i < 2; i++) { const z = -q * (.40 + i * .80), h = (i ? 1.7 : 3.2) + R() * .5; A.box(0, 0, z, .22, h, .76, mulc(C.redDark, .95 + i * .08), M.plank, { e: .85, top: [1, .55] }); A.box(.02, h - .02, z + .12, .16, .55 + R() * .4, .26, mulc(C.woodPale, .9), M.grain, { e: .7, top: [.4, .1] }); A.box(.0, h - .06, z - .20, .14, .35 + R() * .3, .20, mulc(C.woodPale, .8), M.grain, { e: .7, top: [.4, .1] }); } A.box(-.15, .45, -q * .75, .09, .28, 1.3, mulc(C.iron, .85), 0, { e: .85 }); A.box(-.15, 2.2, -q * .45, .09, .28, .8, mulc(C.iron, .85), 0, { e: .85 }); });
}
// 조각 모양: 긴 쪽이 y, 얇은 쪽이 x, 가운데가 원점
const KIND = [
  (A, R) => plank(A, R, 2.5, .74), (A, R) => plank(A, R, 1.7, .74), (A, R) => plank(A, R, 1.15, .70), (A, R) => plank(A, R, 2.1, .38),
  A => { A.box(0, -1.35, 0, .30, 2.7, .34, C.woodDark, M.grain, { e: .8, skip: '' }); A.box(0, 1.35, 0, .28, .55, .30, C.woodPale, M.grain, { e: .7, top: [.2, .5] }); },
  A => { A.box(0, -.8, 0, .08, 1.6, .28, mulc(C.iron, .9), 0, { e: .85, skip: '' }); for (const y of [-.5, 0, .5]) A.box(-.05, y, 0, .10, .16, .16, C.gold, 0, { e: .6 }); },
  A => { A.box(0, -.32, 0, .07, .40, .13, C.woodPale, M.grain, { e: .7, top: [.8, .8] }); A.box(0, .08, 0, .055, .34, .10, C.woodPale, M.grain, { e: .7, top: [.1, .1] }); },
  A => { A.box(0, -.18, 0, .05, .36, .09, mulc(C.redDark, 1.2), M.grain, { e: .6, top: [.2, .2] }); },
];
function plank(A, R, l, w) { A.box(0, -l / 2, 0, .20, l, w, mulc(C.redDark, 1.05), M.plank, { e: .85, skip: '' }); for (const s of [1, -1]) for (let i = 0; i < 3; i++) { const z = (i - 1) * w * .31, h = .16 + R() * .42, y = s * l / 2; A.at(0, y, 0, 0, () => { const b = w * .29; A.face(s > 0 ? [[.09, 0, z + b / 2], [.09, 0, z - b / 2], [.03, h, z - b * .05], [.03, h, z + b * .1]] : [[.09, -h, z + b * .1], [.09, -h, z - b * .05], [.09, 0, z - b / 2], [.09, 0, z + b / 2]], C.woodPale, M.grain, { e: .6 }); A.face(s > 0 ? [[-.09, 0, z - b / 2], [-.09, 0, z + b / 2], [-.03, h, z + b * .1], [-.03, h, z - b * .05]] : [[-.09, -h, z - b * .05], [-.09, -h, z + b * .1], [-.09, 0, z + b / 2], [-.09, 0, z - b / 2]], C.woodPale, M.grain, { e: .6 }); }); } }
let shapes = null;

export class Gate {
  constructor(bf) {
    this.bf = bf; const L = bf.land, d = this.d = L.dir, y0 = this.y0 = L.level(L.gateX), R = this.R = rng(bf.seed + 17); this.gx = L.gateX; this.group = new THREE.Group(); this.broken = false; this.t = 0;
    const A = new Arch(this.gx, d, y0), W = new Arch(this.gx, d, y0); A.scale(GK, () => A.at(X, 0, 0, 0, () => { leaf(A, -1); leaf(A, 1); A.box(.02, 0, 0, .26, WALL.spring + WALL.rise, .07, mulc(C.black, 1.2), 0, { e: .5 }); })); W.scale(GK, () => wreck(W, R)); this.doors = archMesh(A, bf.S); this.wreck = archMesh(W, bf.S); this.wreck.visible = false; this.group.add(this.doors, this.wreck); this.cracks();
    // 안에서 열어 줄 때의 두 문짝. 문설주를 축으로 돈다. 그림자를 함께 만들도록 처음부터 숨겨 둔다
    this.wings = [-1, 1].map(q => { const B = new Arch(0, d, 0); B.scale(GK, () => B.at(0, 0, -q * r, 0, () => leaf(B, q))); const m = archMesh(B, bf.S); m.position.set(this.gx + d * X * GK, y0, q * r1); m.updateMatrix(); m.visible = false; m.userData.q = q; this.group.add(m); return m; });
    // 날아갈 조각들. 처음 자리는 문짝 위
    shapes ||= keep(KIND.map((f, i) => { const B = new Arch(0, 1, 0); f(B, rng(i + 3)); return B.geometry(); })); const P = this.P = [], add = (k, y, z, out) => { const o = out ?? (R() < .62 ? -1 : 1); P.push({ k, p: new THREE.Vector3(this.gx + d * (X + R.s() * .15) * GK, y0 + y * GK, z * GK), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(R.s() * .15, R.s() * .2, R.s() * .15)), v: new THREE.Vector3(d * o * (5 + R() * 14) * (o > 0 ? .75 : 1), 3 + R() * 9, (z * (.5 + R() * 1.1) + R.s() * 2.6) * 1.3), w: new THREE.Vector3(R.s() * 9, R.s() * 7, R.s() * 9), n: 0, rest: 0 }); };
    for (const q of [-1, 1]) for (let i = 0; i < 5; i++) { const z = q * (i + .5) * .8, H = top(z); add(i % 2 ? 0 : 1, 1.3, z); if (H > 3.4) add(i % 2 ? 2 : 1, H - 1.0, z); if (i < 4) add(3, H * .55, z + .2); add(2, .8 + R() * 2, z); } for (const q of [-1, 1]) { add(4, 1.9, q * 1.6, -1); for (const y of [.6, 2.3, 3.6]) add(5, y, q * (1 + R() * 2)); }
    for (let i = 0; i < 44; i++) add(6, .5 + R() * 3.8, R.s() * 3.2, R() < .75 ? -1 : 1); for (let i = 0; i < 46; i++) add(7, .5 + R() * 4, R.s() * 3.2, R() < .8 ? -1 : 1); for (const o of P) if (o.k > 5) { o.v.multiplyScalar(1.25); }
    const S = solid(bf.S); this.sets = shapes.map((g, k) => { const L = P.filter(o => o.k === k), m = new THREE.InstancedMesh(g, S, L.length); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.renderOrder = 1; m.visible = false; m.userData.cast = true; m.userData.floor = -99; this.group.add(m); return { m, L }; }); this.dust();
  }
  dust() {
    const R = this.R, n = 64, a = [], b = []; for (let i = 0; i < n; i++) { const o = i < 44 ? -1 : 1, s = R(); a.push(R.s() * 3.4, R() * 3.6 * GK, R.s() * 3.4 * GK, R() * 10); b.push(this.d * o * (5 + s * 17), .4 + R() * R() * 5.2, R.s() * 9.5, 1.8 + R() * 2.9); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(b), 4)); g.instanceCount = n; this.uT = { value: 0 };
    const m = paintMaterial({ transparent: true, depthWrite: false, uniforms: { uT: this.uT, uO: { value: new THREE.Vector3(this.gx + this.d * X * GK, this.y0, 0) } }, vertex: `attribute vec4 iA,iB; varying vec2 vQ; varying float vA,vS,vG; varying vec3 vW; uniform vec3 uO; uniform float uT; void main(){ vQ=position.xy; float k=1.-exp(-uT*2.6), life=1.0+fract(iA.w)*1.5; vA=clamp(1.-uT/life,0.,1.); vS=iA.w; vec3 p=uO+vec3(iA.x*.2,iA.y,iA.z)+iB.xyz*k*.62; p.y+=uT*.35-uT*uT*.03; p.y=max(p.y,uO.y+.4); vW=p; float s=iB.w*(.35+k*.95+uT*.22), r=vS*3.+uT*(fract(iA.w*7.)-.5); vec4 v=viewMatrix*vec4(p,1.); vec2 o=vec2(vQ.x*cos(r)-vQ.y*sin(r),vQ.x*sin(r)+vQ.y*cos(r))*s; v.xy+=o; vG=p.y-uO.y+o.y*viewMatrix[1][1]; gl_Position=projectionMatrix*v; }`,
      fragment: `varying vec2 vQ; varying float vA,vS,vG; varying vec3 vW; void main(){ float r=length(vQ); vec4 n=texture(uNoise,vQ*.12+vS), m=texture(uNoise,vQ*.34+vS*2.3); float d=1.-r+(n.r-.5)*1.1+(m.g-.5)*.45, e=smoothstep(.10,.10+.4*(1.2-vA),d)*smoothstep(1.,.70,r), a=e*pow(vA,1.1)*.74*smoothstep(-.05,1.5,vG+(n.b-.5)*.8); if(a<.01) discard; float h=steps(clamp(.5+vQ.y*.55+(n.g-.5)*.8,0.,1.),4.,.5); vec3 c=mix(vec3(.27,.225,.19),vec3(.60,.53,.455),h); gl_FragColor=vec4(fogged(lit(c,.7,.55+.45*h),vW,0.,1.),a); }` });
    const o = this.puff = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 11; o.visible = false; this.group.add(o);
  }
  // 금 간 자국 세 벌. 두드릴 때마다 한 벌씩 더 드러난다
  cracks() {
    const R = rng(this.bf.seed + 71), dark = mulc(C.black, .8), pale = mulc(C.woodPale, 1.05), SPOT = [[[.1, 2.0, .9, 2.4], [-.1, 1.9, 3.9, 2.0]], [[.2, 1.6, -.3, 2.8], [-.3, 2.5, 2.5, 2.4], [0, 1.8, 1.6, 2.2]], [[1.6, 1.0, 2.0, 2.4], [-1.5, 1.2, 1.0, 2.6], [.3, 3.0, .2, 2.2], [-.4, .9, 3.6, 2.2]]];
    const vein = (A, z, y, a, l, w) => {
      for (let n = 0; l > 0 && n < 9; n++) {
        const s = .34 + R() * .36, b = a + R.s() * .75, z2 = z + Math.cos(b) * s, y2 = y + Math.sin(b) * s; if (Math.abs(z2) > r - .12 || y2 < .12 || y2 > top(z2) - .12) break; const w2 = Math.max(.02, w * .8), nz = -Math.sin(b), ny = Math.cos(b);
        for (const [x, k, c] of [[-.150, 1, pale], [-.156, .55, dark]]) for (const f of [k, -k]) A.face([[x, y + ny * w * f, z + nz * w * f], [x, y2 + ny * w2 * f, z2 + nz * w2 * f], [x, y2 - ny * w2 * f, z2 - nz * w2 * f], [x, y - ny * w * f, z - nz * w * f]], c, 0, { e: 0, n: [-1, 0, 0] });
        if (n && R() < .34) vein(A, z2, y2, b + (R() < .5 ? 1 : -1) * (.7 + R() * .6), l * .5, w * .6); z = z2; y = y2; a += (b - a) * .3; w = w2; l -= s;
      }
    };
    this.split = SPOT.map(L => { const A = new Arch(this.gx, this.d, this.y0); A.scale(GK, () => A.at(X, 0, 0, 0, () => { for (const [z, y, a, l] of L) vein(A, z, y, a, l, .12); })); const m = archMesh(A, this.bf.S, { cast: false }); m.visible = false; this.group.add(m); return m; });
  }
  // k 0~1: 두드리기 시작해서 부서질 때까지. 새로 한 번 두드린 순간이면 참을 돌려준다
  hit(k) {
    if (this.broken) return false; if (this.gap > 0) { this.want = 0; this.ajar(Math.min(this.gap, 1 - k / .2)); }      // 아직 열려 있었으면 첫 번에 두드리기 앞에 쾅 닫는다
    const at = [.22, .52, .80], i = k < at[0] ? -1 : k < at[1] ? 0 : k < at[2] ? 1 : 2, was = this.blow ?? -1, u = i < 0 ? 1 : (k - at[i]) * .7, j = i < 0 ? 0 : Math.exp(-u * 13) * Math.sin(u * 60 + .6) * (.28 + i * .16);
    for (const o of [this.doors, ...this.split]) { o.position.x = this.d * j; o.updateMatrix(); } this.blow = i; if (i === was) return false; for (let s = 0; s <= i; s++) this.split[s].visible = true; return true;
  }
  way(on) { this.want = on && !this.broken ? 1 : 0; }
  // 두 문짝을 k(0 닫힘 ~ 1 활짝)만큼 연다
  ajar(k) { const was = this.gap > 0, on = k > 0; this.gap = Math.max(0, k); if (was !== on) { this.show(this.doors, !on); for (const w of this.wings) this.show(w, on); } this.turn(this.gap); }
  open() { if (this.broken) return; this.broken = true; this.t = 99; for (const o of this.split) o.visible = false; this.show(this.doors, false); for (const w of this.wings) this.show(w, true); this.swing = this.gap || 0; }
  // k 0~1: 무거운 문이라 천천히 움직이기 시작해서 벽에 닿기 앞에 멎는다
  turn(k) { const a = 1.48 * k * k * (3 - 2 * k); for (const w of this.wings) { w.rotation.y = -w.userData.q * this.d * a; w.updateMatrix(); if (w.userData.shadow) w.userData.shadow.matrixWorldNeedsUpdate = true; } }
  show(o, on) { o.visible = on; if (o.userData.shadow) o.userData.shadow.visible = on; }
  // instant: 이미 부서진 채로 시작한다
  brk(instant = false) { if (this.broken) return; this.broken = true; for (const o of this.split) o.visible = false; this.show(this.doors, false); for (const w of this.wings) this.show(w, false); this.show(this.wreck, true); for (const s of this.sets) this.show(s.m, true); this.t = 0; if (instant) { for (let i = 0; i < 260; i++) this.step(1 / 60); this.t = 99; this.write(); this.puff.visible = false; } else { this.puff.visible = true; this.write(); } }
  step(dt) {
    const bf = this.bf, d = this.d, up = new THREE.Vector3(), lg = new THREE.Vector3(), th = new THREE.Vector3(), m = new THREE.Matrix4(), tq = new THREE.Quaternion(), dq = new THREE.Quaternion(); let live = 0;
    for (const o of this.P) { if (o.rest > 1) continue; live++; const { p, q, v, w } = o; if (!o.rest) { v.y -= G * dt; const k = 1 - dt * (o.k > 5 ? 1.1 : .35); v.x *= k; v.z *= k; p.addScaledVector(v, dt); const a = w.length() * dt; if (a > 1e-5) q.premultiply(dq.setFromAxisAngle(up.copy(w).normalize(), a)); }
      const inn = (p.x - this.gx) * d; if (inn > -.4 && inn < 10.8 * GK) { const lim = r1 - .6; if (p.z > lim) { p.z = lim; v.z *= -.3; } if (p.z < -lim) { p.z = -lim; v.z *= -.3; } const c = this.y0 + top(p.z / GK) * GK - .5; if (p.y > c && v.y > 0) { p.y = c; v.y *= -.2; } }
      const g = bf.heightAt(p.x, p.z), wa = bf.waterAt(p.x, p.z), wet = wa > g, f = (wet ? wa - .03 : g) + (o.k === 4 ? .16 : o.k < 4 ? .10 : .04) * GK;
      if (o.rest) { o.rest += dt * 3; lg.set(0, 1, 0).applyQuaternion(q); lg.y = 0; if (lg.lengthSq() < .01) lg.set(1, 0, .3); lg.normalize(); up.set(1, 0, 0).applyQuaternion(q); up.set(o.tx, up.y < 0 ? -1 : 1, o.tz).normalize(); th.crossVectors(up, lg).normalize(); lg.crossVectors(th, up); m.makeBasis(up, lg, th); tq.setFromRotationMatrix(m); q.slerp(tq, Math.min(1, dt * 14)); p.y += (f - p.y) * Math.min(1, dt * 14); if (o.rest > 2) q.copy(tq); continue; }
      if (p.y < f) { p.y = f; if (!wet && v.y < -2.6 && o.n < 3) { o.n++; v.y *= -.30 - .12 * (o.k > 5); v.x *= .55; v.z *= .55; w.multiplyScalar(.55); } else { o.rest = .01; o.tx = ((o.p.x * 7.3) % 1) * .10; o.tz = ((o.p.z * 5.1) % 1) * .10; } } }
    return live;
  }
  write() { const m = new THREE.Matrix4(), one = new THREE.Vector3(GK, GK, GK); for (const s of this.sets) { s.L.forEach((o, i) => s.m.setMatrixAt(i, m.compose(o.p, o.q, one))); s.m.instanceMatrix.needsUpdate = true; } }
  update(dt) { if (!this.broken && (this.gap || 0) !== (this.want || 0)) this.ajar(clamp((this.gap || 0) + (this.want ? dt / .55 : -dt / 1.0))); if (this.swing < 1) this.turn(this.swing = Math.min(1, this.swing + dt / 1.3)); if (!this.broken || this.t > 9) return; this.t += dt; this.uT.value = this.t * 1.3; this.puff.visible = this.t < 3.1; let h = Math.min(dt, .1); let live = 0; while (h > 0) { live = this.step(Math.min(h, 1 / 90)); h -= 1 / 90; } this.write(); if (!live && this.t > 4) this.t = 99; }
}
