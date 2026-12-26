// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 전장. 옆으로 이어진 다섯 구역과 그 둘레의 땅, 나무, 물, 건물, 먼 산을 만든다.
//   const bf = await Battlefield.create(gfx, { zones:[{terrain,up}x5], kind:'field'|'siege', attacker:0|1, mood:'noon'|'late'|'overcast'|'dusk', season:'spring'|'summer'|'autumn'|'winter', seed });
//   매 프레임 bf.update(dt, gfx.camera);  땅 높이는 bf.heightAt(x, z)  (세계 좌표)
// 그리는 차례(renderOrder): 사람 0, 건물 1, 나무와 바위 2, 풀 3, 땅 4, 밑동 그늘 5~6, 물 7, 먼 산 8. 앞의 것이 먼저라 가려진 땅은 칠하지 않는다. 그림자는 bf.low(gfx.mask)에 그린다
import * as THREE from 'three';
import { GU, sky, loadPaint } from '../paint.js';
import { Land } from './land.js';
import { Ground, EDGES, loadSoil, readSoil } from './ground.js';
import { loadCards, dress, Cards } from './cards.js';
import { loadTufts, Tufts, tuftMat } from './tufts.js';
import { loadSolids, castOf, shadeMesh, NEAR } from './mats.js';
import { riverMesh, wetDiscs } from './water.js';
import { Layout, farmland } from './layout.js';
import { buildCastle, bridge, deckSpan } from './castle.js';
import { Arch, archMesh, archMeshes } from './build.js';
import { Siege } from './siege.js';
import { Gate } from './gate.js';
import { flagMesh, fireMeshes, FIRE } from './cloth.js';
import { WoodTrees } from './grove.js';
import { Life, LIFE } from './life.js';
import { Far } from './far.js';
import { Camps } from './camp.js';
import { ruts } from './ruts.js';
import { seasonOf, seasonSet, skyOf, farOf } from './season.js';
import { rng, clamp, lin } from './util.js';

// 때와 날씨의 이름. fire는 불빛이 땅에 번지는 세기, shaft는 숲에 드는 햇살의 세기
export const MOODS = { dawn: { fire: .7, shaft: 1 }, noon: { fire: .42, shaft: .8 }, late: { fire: .6, shaft: .85 }, overcast: { fire: .5, shaft: .1 }, dusk: { fire: 1.1, shaft: .62 } };
// 긴 구역은 옆으로 나누어 담는다. 화면에 드는 조각만 그린다
const CELL = 50, cells = (l, x) => { const m = new Map(); for (const o of l) { const k = Math.floor(x(o) / CELL); m.has(k) ? m.get(k).push(o) : m.set(k, [o]); } return [...m.values()]; };

export class Battlefield {
  // 첫 화면에 있는 동안 불러 두면 첫 전장이 빨리 열린다. 안 불러도 된다
  static async preload() { await Promise.all([loadPaint(), readSoil(), loadCards(), loadTufts(), loadSolids()]); }
  static async create(gfx, o = {}) { const b = new Battlefield(gfx, o); await b.init(); return b; }
  // colors: 편마다의 깃발 색 ['#..', '#..'], gateBroken: 성문이 이미 부서진 채로 시작
  constructor(gfx, { zones, kind = 'field', attacker = 0, mood = 'noon', season, seed = 1, colors = ['#4a5a86', '#b1493a'], gateBroken = false } = {}) {
    this.season = seasonOf(season); this.S = seasonSet(this.season); this.gfx = gfx; this.seed = (seed | 0) || 1; this.attacker = attacker === 1 ? 1 : 0; this.land = new Land({ zones, kind, attacker, seed: this.seed }); this.kind = kind; this.dir = this.land.dir; this.colors = colors.map(c => typeof c === 'string' ? lin(c) : c); this.opt = { gateBroken };
    this.root = new THREE.Group(); this.root.name = 'battlefield'; this.low = new THREE.Group(); this.low.name = 'shadows'; this.zones = []; this.lows = []; for (let i = 0; i < 7; i++) for (const [l, r] of [[this.zones, this.root], [this.lows, this.low]]) { const g = new THREE.Group(); g.name = 'zone' + (i - 1); r.add(g); l.push(g); }
    this.moodName = mood; this.ticks = []; this.groves = {}; this.archers = []; this.shades = []; this.cards = []; this.lead = [];
  }
  async init() {
    const L = this.land, S = this.S, g = this.gfx, kinds = L.zones.map(z => z.terrain), T = [performance.now()], lap = k => { const n = performance.now(); (this.times ||= {})[k] = +(n - T[0]).toFixed(1); T[0] = n; };
    const [soil, , sheet] = await Promise.all([loadSoil(g), loadCards(), loadTufts(), loadSolids(), loadPaint()]); lap('load'); this.set = dress(g, S); lap('dress'); L.build(); lap('land');
    const farm = farmland(L, this.seed); this.ground = new Ground(L, soil, S, farm.fields, farm.trails); this.root.add(this.ground.group); lap('ground'); this.tuftMat = tuftMat(sheet, S); this.tufts = new Tufts(L, rng(this.seed * 5 + 2)); const lay = this.layout = new Layout(this);
    const flags = [], fires = []; if (this.dir) { const c = this.castle = buildCastle(L, this), W = new Siege(this); this.archers = c.archers; this.zones[L.gateI + 1].add(c.group); this.gate = new Gate(this); this.zones[L.gateI + 1].add(this.gate.group); for (const k of ['camp', 'street', 'hall']) { const o = W[k](); if (o) this.zones[o.i + 1].add(...o.g); } flags.push(...c.flags, ...W.flags); fires.push(...W.fires); lap('castle'); }
    lay.crops(farm.fields); farm.homes.forEach(h => lay.home(h)); lay.field(); lay.farWoods(); lay.carpet(); lay.herbs(); lap('layout');
    for (const r of L.rivers) if (r.k === 'bridge') { const A = new Arch(r.x, 1, r.y); r.piles = bridge(A, L, r); this.zones[r.i + 1].add(archMesh(A, S, { deck: true, floor: r.y + r.water, span: deckSpan(r) })); }
    lay.props.forEach((A, i) => A && this.zones[i].add(...archMeshes(A, S))); for (let i = 0; i < 7; i++) for (const k of [0, 1]) { const a = EDGES[i], b = EDGES[i + 1], h = (b - a) / 2, m = ruts(L, a + h * k, a + h * (k + 1)); if (m) this.zones[i].add(m); }
    const plant = (l, i, o) => { for (const q of cells(l, k => k.x)) { const c = new Cards(q, this.set, o); this.cards.push(c); this.zones[i].add(c.group); this.lows[i].add(c.shade); } }; for (let i = 0; i < 7; i++) { plant(lay.trees[i].concat(lay.rocks[i], lay.weeds[i]), i); plant(lay.front[i], i, { peek: true }); } lap('trees'); for (const [x, m] of this.tufts.build(this.tuftMat)) this.zones[lay.zi(x)].add(m); lap('grass');
    for (const r of L.rivers) { this.zones[r.i + 1].add(riverMesh(L, r, S, deckSpan(r))); const near = (r.k === 'moat' ? this.castle.piles : r.piles || []).concat(lay.rocks[r.i + 1].filter(k => L.shore(k.x, k.z) < 1).map(k => ({ x: k.x, z: k.z, s: k.half * k.h * .8 }))), d = wetDiscs(L, r, near); if (d) this.lows[r.i + 1].add(d); } lap('water');
    this.camp = new Camps(this); { const end = this.camp.end, k = q => L.kindAt(q); this.camp.end = (i, s, f, p) => end.call(this.camp, i, s, f, p || k(i + s) === 'camp' || k(i) === 'camp' && s === this.dir || k(i) === 'hall' || k(i + s) === 'hall'); }      // 진영의 목책이나 궁궐 담이 이미 서 있는 끝에는 깃발만 세운다
    this.camp.front(2);      // 진영의 끝(깃발과 목책). 싸우는 구역이 바뀌면 화면이 front(i)를 부른다
    if (flags.length) { const f = flagMesh(flags, this.colors); this.root.add(f.mesh); this.low.add(f.shadow); } if (fires.length) this.root.add(fireMeshes(fires)); kinds.forEach((k, i) => { if (k === 'forest') this.setTrees(i, null); });
    for (const l of cells(this.shades.filter(s => s[0] > EDGES[0] && s[0] < EDGES[7]), s => s[0])) this.zones[lay.zi(l[0][0])].add(shadeMesh(l)); this.zones.forEach((z, i) => { const c = []; z.traverse(o => { if (o.userData.cast) c.push(o); }); for (const o of c) this.lows[i].add(castOf(o)); });
    if (this.opt.gateBroken) this.gate?.brk(true); this.far = new Far(); this.root.add(this.far.mesh); this.life = new Life(this); this.root.add(this.life.group); this.setMood(this.moodName); lap('rest'); await this.warm(); g.scene.add(this.root); g.mask.add(this.low); lap('shader');
  }
  // 셰이더를 나란히 만들고 온 전장을 한 점에 한 번 그려 둔다. 옆 구역으로 처음 갈 때 멈칫하지 않는다
  async warm() {
    const { renderer: r, camera: c, rt, maskRT } = this.gfx, old = r.getRenderTarget(), jobs = []; this.far.update(c); for (const [o, t] of [[this.root, rt], [this.low, maskRT]]) { r.setRenderTarget(t); jobs.push(r.compileAsync(o, c)); } r.setRenderTarget(old); await Promise.race([Promise.all(jobs), new Promise(ok => setTimeout(ok, 6000))]);
    const all = []; for (const o of [this.root, this.low]) o.traverse(m => { if (m.isMesh) { all.push([m, m.frustumCulled, m.visible]); m.frustumCulled = false; m.visible = true; } }); for (const [o, t] of [[this.root, rt], [this.low, maskRT]]) { t.scissorTest = true; t.scissor.set(0, 0, 1, 1); r.setRenderTarget(t); r.render(o, c); t.scissorTest = false; t.scissor.set(0, 0, t.width, t.height); } for (const [m, f, v] of all) { m.frustumCulled = f; m.visible = v; } r.setRenderTarget(old);
  }
  // 발이 닿는 높이(다리 위 포함). 세계 좌표
  heightAt(x, z) { return this.land.heightAt(x, z); }
  // 물 높이. 물이 없는 곳이면 -Infinity
  waterAt(x, z) { return this.land.waterAt(x, z); }
  // 숲 구역의 싸움터 안 나무를 정한다. list: [{x, z, r}] 구역 안 좌표(가운데가 0), r은 줄기 반지름(m)
  setTrees(zone, list) { if (this.land.zones[zone]?.terrain !== 'forest') return; (this.groves[zone] ||= new WoodTrees(this, zone)).set(list); }
  // 성문이 부서진다
  breakGate() { this.gate?.brk(); }
  // 성문이 안에서 열린다
  openGate() { this.gate?.open(); }
  // 성을 지키는 편이 드나드는 동안에만 열어 둔다(on)
  gateWay(on) { this.gate?.way(on); }
  // 부서지기 앞의 두드림(k 0~1). 새로 두드린 순간이면 참
  knock(k) { return !!this.gate?.hit(k); }
  setMood(name) {
    const k = this.moodName = MOODS[name] ? name : 'noon', m = skyOf(k, this.S, this.dir); sky(m); this.gfx.back.setRGB(...m.fogCol); FIRE.uGlowK.value = MOODS[k].fire; LIFE.uShaft.value = MOODS[k].shaft; this.far?.mood(farOf(k, this.S));
  }
  // 나무에 가리면 안 되는 장수들의 자리(세계 좌표)
  heroes(list) { this.lead = list; }
  update(dt, camera) {
    GU.uAir.value += Math.min(dt, .1); const e = camera.matrixWorld.elements, d = (camera.position.y - (LIFE.uBaseY.value = this.land.landAt(camera.position.x, 0))) / clamp(e[9], .2, 1); NEAR.uNear.value.set(d * .22, d * .36); this.far.update(camera); { const r = this.land.riverAt(camera.position.x), w = GU.uWade.value; if (r) w.set(r.x, r.half + 4, r.y + r.water, 1); else w.w = 0; } this.gate?.update(dt);
    for (const c of this.cards) c.fade(this.lead, camera, dt); for (const k in this.groves) { this.groves[k].update(dt); this.groves[k].fade(this.lead, camera, dt); } for (const f of this.ticks) f(dt, camera);
  }
  // 그래픽카드에 올린 것을 돌려준다. 그림과 재질처럼 다음 전투에서 또 쓰는 것(keep)은 남긴다
  dispose() {
    this.gfx.scene.remove(this.root); this.gfx.mask.remove(this.low); const gone = new Set(), drop = o => { if (o && !o.userData?.keep && !gone.has(o)) { gone.add(o); o.dispose(); } };
    for (const r of [this.root, this.low]) r.traverse(o => { if (!o.isMesh) return; if (o.isInstancedMesh) o.dispose(); drop(o.geometry); drop(o.material); }); this.ground.dispose(); this.ticks.length = 0;
  }
}
