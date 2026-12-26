// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 천하의 땅: 산맥과 들, 강과 바다, 논밭, 길, 세력의 물감과 경계, 네 계절.
//   const land = await Land.create(gfx, onStep?, { hurry })   한 번만 만든다. onStep(0~1)은 얼마나 됐는지. 여러 프레임에 나눠 만들어 화면이 멈추지 않는다. hurry가 참이면 서두른다(land.hurry()로 도중에 서두르게 할 수도 있다)
//   land.group                                                  장면에 넣는다. 지도 밖의 구름바다까지 들어 있다
//   land.heightAt(x, z)  land.regionAt(x, z) → 성 id | null      land.waterAt(x, z) 물가까지의 거리(물속이면 음수)   land.roadAt(x, z) 길까지의 거리(2.5가 끝)
//   land.forestAt(x, z) 숲이 우거진 정도 0~1   land.slopeAt(x, z) 기울기(0 평평, 1이면 45도)   land.dryAt(x, z) 메마른 정도 0~1   land.farmAt(x, z) 논밭 0~1
//   land.setOwners({ 성id: 세력id }, 바로)   주인이 바뀐 성에서 새 색이 2.6초 동안 번져 나간다. 처음과 판(성의 가짓수)이 바뀔 때, 그리고 둘째 값이 참이면 바로 바뀐다
//   land.setSizes({ 성id: 0~2 }) 성 마당의 넓이   land.setMe(세력id) 우리 세력(테두리가 금빛이 된다)   land.setSeason(day 0~359)   land.setFocusRegion(성id | null, 'hover' | 'pick')   land.setFocusRealm(세력id | null) 그 세력의 땅만 밝고 나머지는 어두워진다
//   land.update(dt, camera, 그릴 그림의 높이 px, 초점까지의 거리)     매 프레임 그리기 전에. AIR의 안개와 화소 값, 보이는 땅 조각이 맞춰진다
//   land.dispose()
import * as THREE from 'three';
import { FACTIONS, ROADS, CASTLES } from '../../data/world.js';
import { loadPaint } from '../paint.js';
import { AIR, airFrame, airSeason } from './air.js';
import { SITES, LINES, LAND, DOM, nearestSites, roadLine } from './geo.js';
import { loadLand } from './landload.js';
import { within, rest as sip } from './layer.js';
import { Bench, pause, Way, Realm, heightTex, dataTex, baseJob, shapeJob, inkJob, fieldsJob, dabsJob } from './landprep.js';
import { CHUNK, TURNS, FAC, landMaterial, outerMaterial, marksMaterial, marksMesh, paints, mixPaints } from './landmat.js';

const GRIDS = [128, 64, 32, 16, 8], CELL = 7.5, SPREAD = 2.6, NONE = new THREE.Vector3(.5, .5, .5), soft = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
// 땅을 물들이는 물감: 땅의 밝기에 곱하는 빛깔(선형). 깃발 색을 그대로 섞으면 누런 들에서 파랑은 자줏빛으로, 주황은 흙빛으로 죽어서 군주마다 따로 골랐다. 없는 세력은 깃발 색에서 셈한다
const WASH = { liu: [.60, 1.28, .40], cao: [.46, .94, 2.70], sun: [2.05, .66, .58], biao: [.32, 1.14, 1.28], zhang: [1.84, .85, .20], lu: [1.36, .62, 2.60], teng: [1.12, 1.17, 1.26] };
// 190년 판: 군주가 열아홉이라 빛깔만으로는 모자란다. 셋의 합이 작으면 땅이 어두워지고 크면 밝아진다. 네 계절의 땅 위에서 이웃끼리, 그리고 주인 없는 땅과도 멀어지게 셈으로 고른 뒤 눈으로 다듬었다
const WASH190 = {
  liu: [.05, 1.80, .66], cao: [.11, .48, 2.84], jian: [2.10, .46, .44], biao: [.04, 1.00, 1.22], yan: [2.70, .68, .02], lu: [1.05, .55, 2.80], teng: [.74, .94, 1.30], dong: [.08, .08, .13], shao: [2.70, 1.50, .10], han: [2.75, .98, 2.05],
  gong: [2.75, 2.62, 2.50], rong: [.50, 1.70, 2.85], mao: [.62, .27, .12], zhou: [1.55, 2.20, .14], yuan: [.85, .16, .88], tao: [2.65, 1.22, .86], yao: [.88, 2.65, 1.85], bai: [.74, .03, .20], lang: [.17, .26, 1.05] };
const washOf = id => { const w = (LAND && WASH190[id]) || WASH[id]; if (w) return new THREE.Vector3(...w); const f = FACTIONS[id]; if (!f) return new THREE.Vector3(1, 1, 1); const c = new THREE.Color(f.color), l = .2126 * c.r + .7152 * c.g + .0722 * c.b || 1, k = .5; return new THREE.Vector3(1 + (c.r / l - 1) * k, 1 + (c.g / l - 1) * k, 1 + (c.b / l - 1) * k); };
// 땅 조각 하나의 그물: 둘레에는 틈을 가리는 치맛자락이 달린다(z = 1)
function gridGeo(n, cap) {
  const P = [], I = [], m = n + 1; for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) P.push(i / n, j / n, 0); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * m + i; if (i + j & 1) I.push(a, a + m, a + 1, a + 1, a + m, a + m + 1); else I.push(a, a + m, a + m + 1, a, a + m + 1, a + 1); }
  const rim = []; for (let i = 0; i < n; i++) rim.push(i); for (let j = 0; j < n; j++) rim.push(j * m + n); for (let i = n; i > 0; i--) rim.push(n * m + i); for (let j = n; j > 0; j--) rim.push(j * m); const at = P.length / 3; for (const k of rim) P.push(P[k * 3], P[k * 3 + 1], 1); for (let k = 0; k < rim.length; k++) { const q = (k + 1) % rim.length; I.push(rim[k], rim[q], at + k, rim[q], at + q, at + k); }
  const g = new THREE.InstancedBufferGeometry(); g.setIndex(I); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aAt', a); g.instanceCount = 0; return g;
}

export class Land {
  static async create(gfx, onStep, { hurry = false } = {}) { const l = new Land(gfx); l._hurry = hurry; await l.build(onStep || (() => {})); return l; }
  constructor(gfx) { this.r = gfx.renderer; this.group = new THREE.Group(); this.turns = []; this.ownNow = null; this.focusKey = ''; this.fa = 1; this.S = SITES; this.L = LINES; this.name = LAND; this.ids = Object.keys(FACTIONS); }      // 만들 때의 판을 붙들어 둔다. 판이 바뀌면 땅도 새로 만든다(view.js)
  hurry() { this._hurry = true; }
  // 셰이더 엮기, 자료 읽기, 붓자국 만들기를 함께 시작하고, 자료가 오면 높이에서 나오는 그림들을 조각조각 그린다
  async build(step) {
    const t0 = performance.now(), b = this.bench = new Bench(this.r), T = this.made = {}, mark = (k, f) => { T[k] = Math.round(performance.now() - t0); step(f); }, rush = () => (this._hurry ? 12 : 1), rest = () => (this._hurry ? 0 : pause()), tex = (v = null) => ({ value: v }), { uNoise, uSun } = AIR;
    this.pal = paints(); const u = this.u = { ...this.pal, uHW: tex(), uShape: tex(), uInk: tex(), uSoil: tex(), uFlow: tex(), uWay: tex(), uField: tex(), uDab: tex(), uRealm: tex(), uRealm0: tex(), uFoc0: tex(), uFoc1: tex(),
      uFac: tex(Array.from({ length: FAC }, (_, i) => { const f = FACTIONS[this.ids[i - 1]]; if (!f) return NONE.clone(); const c = new THREE.Color(f.color); return new THREE.Vector3(c.r, c.g, c.b); })), uWash: tex(Array.from({ length: FAC }, (_, i) => washOf(this.ids[i - 1]))), uTint: tex(new THREE.Vector4(1, 1, 1, 0)), uTurn: tex(Array.from({ length: TURNS }, () => new THREE.Vector4())), uTurns: tex(0), uSolo: tex(0), uMe: tex(0) };
    this.mat = landMaterial(u); const sky = outerMaterial(), foam = marksMaterial(), uBase = tex(), low = baseJob(b, u.uHW), shape = shapeJob(b, u.uHW, uBase, uSun), ink = inkJob(b, u.uHW, uBase, uSun), fields = fieldsJob(b, uNoise), dabs = dabsJob(b, uNoise), way = this.way = new Way(b), realm = this.realm = new Realm(b, uNoise, this.S.length); u.uWay.value = way.rt.texture;
    const jobs = [low, shape, ink, fields, dabs], left = () => { if (!this.gone) return false; for (const m of [...jobs.flatMap(j => j.mats), sky, foam]) m.dispose(); this.dispose(); return true; };       // 만드는 도중에 치웠으면 그때까지 만든 것도 치운다
    const got = loadLand(this.name), cook = []; got.catch(() => 0); await rest(); if (left()) return; for (const m of [this.mat, sky, foam, ...low.mats, ...shape.mats, ...ink.mats, ...fields.mats, ...dabs.mats, ...realm.mats, way.mat]) { const p = b.warm(m); if (cook.length < 3) cook.push(p); await rest(); if (left()) return; }      // 셰이더를 엮으라고 시키는 데도 하나에 몇 밀리초가 들어서 하나씩
    await within(loadPaint(), 8000); if (left()) return; this.fields = await fields.run(); if (left()) return; u.uField.value = this.fields.texture; this.dabs = await dabs.run(rush); u.uDab.value = this.dabs.texture; mark('brush', .15); const d = await got; if (left()) return; mark('load', .3);
    this.d = d; this.hq = d.hq; this.hk = d.hk; const hw = this.hw = u.uHW.value = await heightTex(b, d, rush); d.hw = null; mark('height', .38); if (left()) return; const base = await low.run(); uBase.value = base.texture; if (left()) return base.dispose();
    this.shape = await shape.run(rush); u.uShape.value = this.shape.texture; mark('shape', .6); if (left()) return base.dispose(); this.ink = await ink.run(rush); u.uInk.value = this.ink.texture; base.dispose(); mark('ink', .85); if (left()) return;
    this.soil = u.uSoil.value = dataTex(d.soil, d.sx, d.sz); this.flow = u.uFlow.value = dataTex(d.flow, d.sx, d.sz); this.r.initTexture(this.soil); this.r.initTexture(this.flow); await rest(); if (left()) return; realm.open(d); await sip(); await this.cells(); await rest(); if (left()) return;
    this.outer = new THREE.Mesh(this.frame(), sky); this.outer.frustumCulled = false; this.outer.matrixAutoUpdate = false; this.outer.renderOrder = 1; this.group.add(this.outer);
    this.marks = marksMesh(d.rivers, (x, z) => this.heightAt(x, z), (x, z) => this.low(this.d.flow, x, z, 3) * 8 / 255, foam); this.group.add(this.marks); await rest(); if (left()) return;
    if (!this._hurry) await b.prime(way.mat, ...realm.mats); if (left()) return; { const p = this.pend || Object.fromEntries(CASTLES.map(c => [c.id, c.f])); this.pend = null; this.setOwners(p); } await rest(); if (left()) return; const none = new Array(this.S.length).fill(0); realm.pick(none); realm.pick(none); this.look(); this.setSeason(this.day ?? 0); mark('realm', .95);
    await Promise.all(cook); if (left()) return; mark('all', 1); this.ok = true;
  }
  // 지도 둘레를 두르는 넓은 띠(가운데는 땅이 덮는다)
  frame() { const x0 = DOM.x + .02, z0 = DOM.z + .02, x1 = DOM.x + DOM.w - .02, z1 = DOM.z + DOM.h - .02, F = 1300, V = [[-F, -F], [F, -F], [F, z0], [-F, z0], [-F, z0], [x0, z0], [x0, z1], [-F, z1], [x1, z0], [F, z0], [F, z1], [x1, z1], [-F, z1], [F, z1], [F, F], [-F, F]], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(V.flatMap(([x, z]) => [x, 0, z])), 3)); g.setIndex([0, 4, 8, 12].flatMap(k => [k, k + 2, k + 1, k, k + 3, k + 2])); return g; }
  async cells() {
    const nx = DOM.w / CHUNK, nz = DOM.h / CHUNK, d = this.d, n = CHUNK * 10; this.chunks = []; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { await sip(); let hi = 0; for (let z = 0; z < n; z += 3) for (let x = 0; x < n; x += 3) { const v = d.hq[(j * n + z) * d.nx + i * n + x]; if (v > hi) hi = v; } const x = DOM.x + i * CHUNK, z = DOM.z + j * CHUNK; this.chunks.push({ x, z, box: new THREE.Box3(new THREE.Vector3(x, -.9, z), new THREE.Vector3(x + CHUNK, hi * d.hk + .3, z + CHUNK)), far: 0, g: 0 }); }
    const M = []; for (const k of GRIDS) { await sip(); const m = new THREE.Mesh(gridGeo(k, this.chunks.length), this.mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 0; m.visible = false; m.userData.lod = Math.max(0, Math.log2(CHUNK / k * 10)); this.group.add(m); M.push(m); } await sip(); this.meshes = M; this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.seen = [];
    // 땅마다 성에서 가장 먼 자리까지의 거리(새 색이 번져 나갈 끝)
    this.reach = this.S.map(() => 8); for (let j = 0; j < d.wz; j += 6) for (let i = 0; i < d.wx; i += 6) { const k = d.region[j * d.wx + i], s = this.S[k]; if (!s) continue; const v = Math.hypot(DOM.x + (i + .5) * .2 - s.x, DOM.z + (j + .5) * .2 - s.z); if (v > this.reach[k]) this.reach[k] = v; }
  }

  // ── 물어보기
  heightAt(x, z) {
    const d = this.d; if (!d) return 0; const X = (x - DOM.x) * 10 - .5, Z = (z - DOM.z) * 10 - .5; if (!(X > -.5 && Z > -.5 && X < d.nx - .5 && Z < d.nz - .5)) return 0; const cx = X < 0 ? 0 : X > d.nx - 1.001 ? d.nx - 1.001 : X, cz = Z < 0 ? 0 : Z > d.nz - 1.001 ? d.nz - 1.001 : Z, i = cx | 0, j = cz | 0, u = cx - i, v = cz - j, k = j * d.nx + i, q = this.hq;
    const h = ((q[k] * (1 - u) + q[k + 1] * u) * (1 - v) + (q[k + d.nx] * (1 - u) + q[k + d.nx + 1] * u) * v) * this.hk, e = Math.min(x - DOM.x, DOM.x + DOM.w - x, z - DOM.z, DOM.z + DOM.h - z); return e < 10 ? h * soft(e / 10) : h;
  }
  mid(a, x, z, out) { const d = this.d; if (!d) return out; const X = (x - DOM.x) * 5 - .5, Z = (z - DOM.z) * 5 - .5; if (X < 0 || Z < 0 || X >= d.wx - 1 || Z >= d.wz - 1) return out; const i = X | 0, j = Z | 0, u = X - i, v = Z - j, k = j * d.wx + i; return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + d.wx] * (1 - u) + a[k + d.wx + 1] * u) * v; }
  low(a, x, z, c) { const d = this.d; if (!d) return 0; const X = Math.min(d.sx - 1.001, Math.max(0, (x - DOM.x) * 2 - .5)), Z = Math.min(d.sz - 1.001, Math.max(0, (z - DOM.z) * 2 - .5)), i = X | 0, j = Z | 0, u = X - i, v = Z - j, k = (j * d.sx + i) * 4 + c, w = d.sx * 4; return (a[k] * (1 - u) + a[k + 4] * u) * (1 - v) + (a[k + w] * (1 - u) + a[k + w + 4] * u) * v; }
  waterAt(x, z) { return this.d ? this.mid(this.d.water, x, z, -100) / 50 : 9; }
  roadAt(x, z) { return this.d ? this.mid(this.d.road, x, z, 255) / 100 : 9; }
  forestAt(x, z) { return this.d ? this.low(this.d.soil, x, z, 0) / 255 : 0; }
  farmAt(x, z) { return this.d ? this.low(this.d.soil, x, z, 1) / 255 : 0; }
  dryAt(x, z) { return this.d ? this.low(this.d.soil, x, z, 2) / 255 : 0; }
  slopeAt(x, z) { const e = .2, a = this.heightAt(x + e, z) - this.heightAt(x - e, z), b = this.heightAt(x, z + e) - this.heightAt(x, z - e); return Math.hypot(a, b) / (2 * e); }
  regionAt(x, z) { const d = this.d, i = Math.floor((x - DOM.x) * 5), j = Math.floor((z - DOM.z) * 5); if (!d || !this.near || i < 0 || j < 0 || i >= d.wx || j >= d.wz || this.low(d.flow, x, z, 3) / 255 * 8 > 1.6) return null; const s = this.S[d.region[j * d.wx + i]]; return s ? this.near[s.id] ?? null : null; }

  // ── 바꾸기
  setOwners(own, cut = false) {
    if (!this.realm?.d) { this.pend = { ...own }; return; } const keys = Object.keys(own).sort().join(), fresh = keys !== this.keys; if (fresh) { this.keys = keys; this.near = nearestSites(Object.keys(own)); this.roads(new Set(Object.keys(own))); }
    const now = this.S.map(s => { const f = s.gate ? null : own[this.near[s.id]]; return f ? this.ids.indexOf(f) + 1 : 0; }), was = this.ownNow; if (was && !fresh && now.every((v, i) => v === was[i])) { if (cut && this.turns.length) { this.turns = []; this.turning(); } return; } this.ownNow = now; this.realm.set(now); this.u.uRealm.value = this.realm.now.texture; this.u.uRealm0.value = this.realm.old.texture; this.turns = [];
    if (was && !fresh && !cut) { const by = new Map(); this.S.forEach((s, i) => { if (now[i] === was[i]) return; const c = this.near[s.id], h = this.S.find(v => v.id === c) || s, t = by.get(c) || { x: h.x, z: h.z, t: 0, R: 0 }; t.R = Math.max(t.R, this.reach[i] + Math.hypot(s.x - h.x, s.z - h.z)); by.set(c, t); }); this.turns = [...by.values()].slice(0, TURNS); } this.turning();
  }
  // 지금 판의 길과 성 마당을 그린다(작은 판에서는 쓰는 길만)
  roads(ids) { this.way.draw(ROADS.map(r => this.L[r.a + '-' + r.b] || this.L[r.b + '-' + r.a] || roadLine(r.a, r.b).pts), ids, this.S, this.sizes); }
  // 성의 크기 { 성 id: 0~2 }. 자라거나 줄면 마당을 다시 그린다. 예전 판의 땅에서는 부르지 않는다
  setSizes(z) { const k = Object.values(z).join(); if (k === this.sizeKey) return; this.sizeKey = k; this.sizes = z; if (this.keys) this.roads(new Set(this.keys.split(','))); }
  turning() { const a = this.u.uTurn.value; this.turns.forEach((t, i) => a[i].set(t.x, t.z, soft(t.t) * (t.R * 1.35 + 3), t.R)); this.u.uTurns.value = this.turns.length; const k = this.turns.length ? soft(this.turns[0].t) : 1; this.u.uTint.value.w = 1 - k * k; }
  setMe(f) { this.u.uMe.value = this.name ? this.ids.indexOf(f) + 1 : 0; }      // 190년 판에서는 우리 땅의 테두리를 조금 굵은 금빛으로
  setSeason(day) { this.day = day; airSeason(day); if (this.pal) mixPaints(this.pal, AIR.uSeason.value); }
  setFocusRegion(id, how = 'hover') { this.solo = false; this.light(id ? id + how : '', s => (id && this.near[s.id] === id ? (how === 'pick' ? 1 : .8) : 0)); }
  setFocusRealm(f) { const n = f ? this.ids.indexOf(f) + 1 : 0; this.solo = n > 0; this.light(n ? 'realm:' + f : '', (s, i) => (n && this.ownNow?.[i] === n ? 1 : 0)); }
  light(key, of) { if (!this.realm?.d || key === this.focusKey) return; this.focusKey = key; this.realm.pick(this.S.map(of)); this.look(); this.fa = 0; this.u.uTint.value.z = 0; }
  look() { this.u.uFoc0.value = this.realm.foc[0].texture; this.u.uFoc1.value = this.realm.foc[1].texture; }

  update(dt, camera, heightPx, dist) {
    airFrame(dt, camera, heightPx, dist); if (!this.marks || !this.realm?.d) return; if (this.fa < 1) { this.fa = Math.min(1, this.fa + dt * 6); this.u.uTint.value.z = soft(this.fa); } { const s = this.u.uSolo, w = this.solo ? 1 : 0; if (s.value !== w) s.value = Math.abs(s.value - w) < .01 ? w : s.value + (w - s.value) * (1 - Math.exp(-dt * 9)); } if (this.turns.length) { for (const t of this.turns) t.t += dt / SPREAD; if (this.turns[0].t >= 1) this.turns = []; this.turning(); }
    if (!camera) return; if (heightPx) this.marks.material.uniforms.uLen.value = Math.min(3, Math.max(-1, Math.log2(44 * heightPx / 900 * Math.max(4, dist || 60) / AIR.uPpu.value))); this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const e = camera.position, seen = this.seen, need = AIR.uPpu.value * CHUNK / CELL / (this.coarse || 1); seen.length = 0;
    for (const c of this.chunks) { if (!this.fr.intersectsBox(c.box)) continue; c.far = c.box.distanceToPoint(e); const n = need / Math.max(1, c.far); let g = 0; while (g < GRIDS.length - 1 && GRIDS[g + 1] >= n * .8) g++; c.g = g; seen.push(c); } seen.sort((a, b) => a.far - b.far);
    for (let i = 0; i < GRIDS.length; i++) { const m = this.meshes[i], a = m.geometry.attributes.aAt; let k = 0; for (const c of seen) if (c.g === i) a.setXYZ(k++, c.x, c.z, m.userData.lod); m.visible = k > 0; m.geometry.instanceCount = k; if (k) { a.clearUpdateRanges(); a.addUpdateRange(0, k * 3); a.needsUpdate = true; } }
  }
  dispose() { this.gone = true; for (const m of this.meshes || []) m.geometry.dispose(); this.outer?.geometry.dispose(); this.outer?.material.dispose(); this.marks?.geometry.dispose(); this.marks?.material.dispose(); this.mat?.dispose(); for (const t of [this.hw, this.shape, this.ink, this.fields, this.dabs, this.way, this.realm, this.soil, this.flow]) t?.dispose(); this.bench?.dispose(); this.d = null; }
}
