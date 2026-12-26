// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 천하 지도의 모든 그림. 화면(src/ui/map.js)은 이것 하나만 부른다.
//   const view = await WorldView.ready(gfx, onStep(0~1), { hurry })    한 번만 만들고 게임 내내 둔다. 첫 화면 뒤에서 조금씩 나눠 준비한다. 준비된 뒤에는 WorldView.now로도 얻는다
//   WorldView.hurry()                준비가 끝나기 전에 지도가 필요해졌을 때. 화면이 조금 끊기더라도 서둘러 마친다({ hurry: true }는 처음부터 서두른다)
//   view.setState(world, frac)       날이 바뀌거나 주인, 군대가 바뀔 때. frac은 하루 안의 0~1
//   view.frame(dt, frac)             매 프레임. 움직이고 #game 캔버스에 그린다. 바꾼 그리기 상태는 모두 되돌린다
//   view.attach({ onHover(target|null), onPick(target|null, x, y), onSend(target|null, x, y) 오른쪽 단추, covered(x, y), active() })   view.detach()     누르기, 끌기, 휠, WASD, 화면 가장자리를 여기서 받는다
//   view.only = 'castle' | null       성만 가리키고 고르게 한다(갈 곳을 고르는 동안). 오른쪽 누르기는 언제나 성과 view.prey의 군대만 찾는다
//   view.hover(target|null)  view.select(target|null)  view.focus(target, { dist, k, ms, pad: { l, r, t, b }, cut })  view.center({ ms, cut })  view.zoom(k)
//   view.project(target | { x, z }) → { x, y, on, top, bottom, r }     화면 자리(CSS px). top, bottom은 그림의 위아래 끝, r은 반너비      view.taken() → 이름표와 깃발이 차지한 네모들      view.ahead() → 가리킨 것과 고른 것과 가는 길의 이름표만      view.seen(target) → 이름표가 보이는지      view.preview(target|null, { k, pad }) → 그리로 가면 성들이 화면 어디에 올지
//   view.trail({ path: [성id…], kind: 'move'|'attack', army, more: [성id…], tags: { 성id: [글, 'bad'|'gold'|'info'] }, meet: { t 마지막 길의 어디쯤(0~1)에서 만나는지, text } } | null)     가리킨 성까지의 길: 금빛은 이동, 붉은빛은 공격. army면 그 군대가 선 자리부터, more는 먼저 얻어야 하는 성 너머의 길(흐리게), tags는 지나는 성의 이름표에 붙일 날수
//   view.highlight([성id...] | { attack: [성id…], march: [성id…] } | null, 'march'|'attack')     고를 수 있는 성에 번지는 고리
//   view.lord(세력 id | null)          그 세력의 땅과 성만 밝힌다      view.center({ f: 세력 id, … })  그 세력의 땅 한가운데로      view.middle(세력 id)
//   view.pulse(target, 'pick'|'grand'|'got'|'lost'|'news'|'fight'|'grown')    소리는 화면 쪽이 낸다
//   view.note(target, [[글, 'bad'|'info'|'good'|'gold']] | null)       이름표에 붙일 딱지를 화면이 직접 정할 때(적이 오는 날을 알리는 붉은 딱지는 그 앞에 그대로 남는다)
//   view.suspend()  view.resume()    전투 동안 큰 판을 놓았다가 다시 잡는다
//   view.opt = { flash, shake }      설정의 번쩍임, 흔들림
//   view.prey = Set(군대 id) | null     갈 곳을 고를 때 성과 함께 고를 수 있는 군대(쫓아가 칠 수 있는 물러나는 적)
// target = { kind: 'castle'|'army'|'place'|'envoy', id }
import * as THREE from 'three';
import { CASTLES, CASTLE, FACTIONS, PLACES } from '../../data/world.js';
import { OFFICER, OFFICERS } from '../../data/officers.js';
import { loadPaint } from '../paint.js';
import { AIR } from './air.js';
import { xz, castleXZ, placeXZ, roadLine, LAND } from './geo.js';
import { riders } from './envoys.js';
import { Land } from './land.js';
import { UI, clamp, near, soft, lin, within, rest, turn, work, pour } from './layer.js';
import { WorldCam, kOf } from './camera.js';
import { Post } from './post.js';
import { Rings, Ribbon, PICK, HOVER, MAY } from './rings.js';
import { Puffs, GLOW } from './puffs.js';
import { Flags, fonts } from './flags.js';
import { Cities, loadCityArt, kindOf, sizeOf, KIND } from './cities.js';
import { Trees, loadTreeArt } from './trees.js';
import { Clouds } from './clouds.js';
import { Armies } from './armies.js';
import { Labels } from './labels.js';
import { Names, brush, nameOf } from './names.js';

const HOLE = { capital: 3.5, mid: 2.9, small: 2.5, south: 2.9, west: 2.8, pass: 2.4, yungjung: 1.7 };        // 나무를 비워 둘 성터의 반지름
const C = { gold: lin('#ffbe55'), cream: lin('#fff0cf'), jade: lin('#9fe6c8'), red: lin('#ff7a55'), deep: lin('#f0472f'), way: lin('#ffc85a'), news: lin('#ffe2a0'), blood: lin('#e2452c'), white: lin('#fff6df') };
// 적의 병사는 어림으로. ui/worldparts.js와 world/lines.js의 about과 같은 셈이어야 지도와 창의 수가 어긋나지 않는다
const comma = n => Math.round(n).toLocaleString('ko-KR'), about = n => { const r = n >= 1000 ? 100 : n >= 200 ? 50 : 10; return '약 ' + comma(Math.max(r, Math.round(n / r) * r)); }, days = d => (d <= 0 ? '오늘' : d === 1 ? '내일' : `${d}일 뒤`);
const walks = t => t?.kind === 'army' || t?.kind === 'envoy';      // 길 위를 걷는 것: 군대와 사신
const same = (a, b) => a === b || (!!a && !!b && a.kind === b.kind && a.id === b.id), keyOf = t => (t ? t.kind + ':' + t.id : null), targetOf = k => { if (!k) return null; const i = k.indexOf(':'); return { kind: k.slice(0, i), id: k.slice(i + 1) }; };
const bars = (s, a, me) => a.kind === 'block' && s.armies.some(b => b.f === me && b.road === a.road && b.from === a.to && b.kind !== 'retreat');      // 우리 군대가 가는 길을 막으러 나온 부대
const raids = a => a.kind === 'attack' && !a.meet;                         // 성을 치러 가는 부대인지. 길만 막고 돌아올 부대(meet)는 아니다
const goalOf = a => a.path?.at(-1) ?? a.to;                                // 군대가 가는 마지막 성. a.to는 지금 걷는 길의 끝이라 지나가는 성일 수 있다
const quiet = matchMedia('(prefers-reduced-motion: reduce)');
let ready = null, making = null, want = null, last = null;                 // 만들었거나 만드는 중인 것, 그 땅의 이름, 치우는 중인 앞의 것

export class WorldView {
  static now = null;
  // 판마다 땅이 다르다(geo.js의 LAND). 지금 판의 땅이 아니면 앞의 것을 치우고 새로 만든다. 만드는 도중에 판이 바뀌면 만들던 것은 그만둔다
  static ready(gfx, onStep, { hurry = false } = {}) {
    if (hurry) WorldView.hurry(); if (ready && want !== LAND) { const old = ready, m = making; ready = making = null; WorldView.now = null; if (m) { m.dead = true; m.land?.dispose(); } last = old.then(v => v.dispose(), () => 0); }
    if (ready) return ready; want = LAND; const mine = ready = Promise.resolve(last).then(async () => { if (ready !== mine) throw new Error('다른 판으로 바뀜'); last = null; const v = making = new WorldView(gfx); try { return await v.build(onStep); } catch (e) { v.dispose(); throw e; } finally { if (making === v) making = null; } }).catch(e => { if (ready === mine) ready = null; throw e; }); return mine;
  }
  static hurry() { work.rush = true; making?.land?.hurry?.(); }
  constructor(gfx) { this.gfx = gfx; this.opt = { flash: true, shake: true }; this.t = 0; this.hot = null; this.sel = null; this.selT = 0; this.notes = {}; this.high = null; this.paths = new Map(); this.day = 0; this.frac = 0; this.ptr = { x: -1, y: -1, in: false }; this.keys = new Set(); this.edge = 0; this.asleep = false; this.glow = null; this.first = true; this.stale = true; new ResizeObserver(() => { this.stale = true; }).observe(gfx.canvas); }
  async build(onStep) {
    const say = v => onStep?.(v);
    const names = [...CASTLES.map(c => c.name), ...PLACES.map(p => p.name), ...OFFICERS.map(o => o.name)].join(''), art = Promise.all([loadCityArt(), loadTreeArt(), fonts(names, '0123456789,약일뒤오늘내일포로적명물러남돌아옴 ', Object.values(FACTIONS).map(f => f.flag).join(''))]); await within(loadPaint?.(), 8000);
    const land = this.land = new Land(this.gfx); if (work.rush) land.hurry(); await land.build(v => say(v * .5)); this.alive(); const h = this.h = (x, z) => land.heightAt(x, z); const [cityArt, treeArt] = await art; say(.6); await rest();
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = true; this.cam = new WorldCam(h); if (LAND) this.cam.mid = -15; this.post = new Post(this.gfx.renderer); await rest(); this.puffs = new Puffs(); await rest(); this.flags = new Flags(); await rest(); this.rings = new Rings(h); await rest(); this.cities = new Cities(cityArt, h, this.puffs, this.flags); await rest();
    const holes = [...land.S.map(s => ({ x: s.x, z: s.z, r: land.name ? (s.gate ? 1.7 : 3.3) : CASTLE[s.id] ? HOLE[kindOf(s.id)] : 3.2 })), ...PLACES.map(p => { const [x, z] = xz(p.ll); return { x, z, r: HOLE[p.id] || 1.6 }; })]; this.trees = new Trees(treeArt, land, holes); await rest(); await this.trees.plant(async v => { if (await rest()) say(.6 + v * .2); this.alive(); }); this.alive();
    this.clouds = await Clouds.create(land); await rest(); this.armies = await Armies.create(h, this.puffs, this.flags); await rest(); await brush(Object.keys(FACTIONS).map(nameOf).join('')); this.names = new Names(land); this.scene.add(this.names.mesh); await rest(); this.labels = new Labels(); this.way = new Ribbon(h, 3); this.beyond = new Ribbon(h, 3); say(.88); await rest();
    this.scene.add(land.group, this.cities.group, this.trees.group, this.armies.group, this.rings.mesh, this.way.mesh, this.beyond.mesh, this.flags.group, this.puffs.mesh, this.clouds.group); await this.warm(); this.alive(); say(1); WorldView.now = this; return this;
  }
  alive() { if (this.dead) throw new Error('다른 판으로 바뀜'); }
  // 첫 화면 뒤에서 셰이더를 엮고 그림과 나무를 올려 둔다. 한꺼번에 하면 첫 화면이 멈칫하므로 한 프레임에 조금씩, 화면에는 보이지 않게 한 점짜리 창에만 그린다
  async warm() {
    const r = this.gfx.renderer, P = this.post, cam = this.cam.cam, all = [], was = new Map(), hold = f => { const k = this.keep(); try { f(); } finally { r.setScissorTest(false); this.back(k); } }, next = () => (work.rush ? rest() : turn()), t9 = performance.now(), late = () => work.rush && performance.now() - t9 > 2500;      // 미리 그려 두기는 덤이라, 기다리는 사람이 있는데 오래 걸리면 거기서 그만두고 연다. 서두를 때도 0.02초마다 한 번은 쉬어, 기다리는 막대가 멈추지 않게 한다
    this.size(); this.scene.traverse(o => { was.set(o, o.visible); o.visible = true; if (o.isMesh) all.push(o); }); const last = this.kept = new THREE.Scene(); for (const m of [P.down, P.up, P.mix, this.labels.mat()]) { const o = new THREE.Mesh(this.labels.geo, m); o.frustumCulled = false; last.add(o); }   // 마무리와 이름표의 셰이더도 미리
    // three는 화면에 바로 그릴 때와 판에 그릴 때 다른 셰이더를 쓴다. 정말로 그릴 판을 걸어 두고 엮어야 그리는 순간에 다시 엮느라 멈칫하지 않는다. 마무리(mix)와 이름표만 화면에 바로 그린다. 시키는 데도 하나에 몇 밀리초가 들어서 하나씩 한다
    const tiny = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }), onScreen = o => o.material === P.mix || o === last.children.at(-1), cook = [], met = new Set();
    for (const [s, to] of [[this.scene, P.rt], [this.clouds.top, this.clouds.rt], [last, tiny]]) { const L = []; s.traverse(o => { if (o.isMesh && !met.has(o.material)) { met.add(o.material); L.push(o); } }); for (const o of L) { if (late()) break; try { hold(() => { r.setRenderTarget(s === last && onScreen(o) ? null : to); cook.push(within(r.compileAsync ? r.compileAsync(o, cam, s) : r.compile(o, cam, s))); }); } catch { /* 엮지 못해도 처음 그릴 때 엮인다 */ } await next(); } } await Promise.all(cook); met.clear();
    for (const o of all) o.visible = false; const pics = new Set(); for (const o of all) for (const u of Object.values(o.material.uniforms || {})) if (u.value?.isTexture && !u.value.isRenderTargetTexture && u.value.image) pics.add(u.value);
    for (const t of pics) { if (late()) break; if (!work.rush && t.isCanvasTexture && t.image.width * t.image.height > 4e5) await pour(r, t); else r.initTexture(t); await next(); }
    for (let i = 0; i < all.length && !late();) { const B = []; for (let fresh = 0; i < all.length && B.length < 14; B.push(all[i++])) if (!met.has(all[i].material)) { if (fresh++) break; met.add(all[i].material); } for (const o of B) o.visible = true; hold(() => { P.begin(); r.setScissorTest(true); r.setScissor(0, 0, 1, 1); r.render(this.scene, cam); }); for (const o of B) o.visible = false; await next(); }
    // 처음 쓰는 셰이더는 그래픽카드의 대답을 기다려야 한다. 여는 순간에 기다리지 않도록 작은 판에 한 번씩 그려 둔다
    hold(() => this.clouds.shade(r, 0, 0, 100)); await next(); for (const o of last.children) o.visible = false; for (const o of last.children) { if (late()) break; if (onScreen(o)) continue; o.visible = true; hold(() => { r.setRenderTarget(tiny); r.render(last, cam); }); o.visible = false; await next(); } tiny.dispose();
    for (const [o, v] of was) o.visible = v;
  }
  keep() { const r = this.gfx.renderer, c = new THREE.Color(); r.getClearColor(c); return { t: r.getRenderTarget(), c, a: r.getClearAlpha(), auto: r.autoClear, v: r.getViewport(new THREE.Vector4()), s: r.getScissor(new THREE.Vector4()), st: r.getScissorTest() }; }
  back(k) { const r = this.gfx.renderer; r.autoClear = k.auto; r.setClearColor(k.c, k.a); r.setViewport(k.v); r.setScissor(k.s); r.setScissorTest(k.st); r.setRenderTarget(k.t); }
  size() {
    const G = this.gfx, cv = G.canvas; if (this.stale) { this.stale = false; this.box = [cv.clientWidth || innerWidth, cv.clientHeight || innerHeight]; }      // 프레임마다 재면 그때마다 화면 배치를 다시 셈하게 되므로, 크기가 바뀌었을 때만 잰다
    const [w, h] = this.box, W = Math.max(2, Math.round(w * G.dpr)), H = Math.max(2, Math.round(h * G.dpr)); if (cv.width !== W || cv.height !== H) G.resize ? G.resize() : G.renderer.setSize(W, H, false);
    const q = G.q || {}, k = q.scale || 1, rw = Math.round(W * k), rh = Math.round(H * k); this.w = w; this.hh = h; this.k = rh / h; this.rem = Math.min(h / 67.5, w / 112); this.cam.size(w, h); this.post.size(rw, rh, { msaa: q.msaa ?? 4, bloom: q.bloom ?? true }); this.rh = rh; UI.uUi.value = this.rem / 16 * this.k; this.labels?.size(w, h, G.dpr, this.rem); if (this.trees) this.trees.dense = q.bloom != null && !q.bloom ? .5 : k < 1 ? .78 : 1; this.tilt = q.tilt === 0 ? 0 : 1;
  }
  get still() { return quiet.matches || this.opt.shake === false; }

  // ── 천하의 모습 받기 ──
  setState(world, frac = 0) {
    const other = this.world !== world;      // 새 천하이거나 불러온 저장이다. 앞의 판과 견주지 않고, 국경과 깃발도 번지거나 내려가는 움직임 없이 바로 제 모습이 된다
    this.world = world; const s = world.s, me = s.player, day = s.day, before = this.own || {}, own = {}; const list = []; this.me = me;
    const near1 = new Set(s.armies.filter(a => raids(a) && s.castles[a.to]?.f !== a.f && a.day1 - day <= 1).map(a => a.to)), p = s.pending; if (p?.castle && (p.kind === 'siege' || p.kind === undefined)) near1.add(p.castle);
    // 먼 데서 깃발을 세울 성: 군주가 있는 성. 군주가 길에 나가 있으면 사람이 가장 많은 성
    const seats = {}; for (const c of CASTLES) { const st = s.castles[c.id]; if (!st?.f || c.gate) continue; const v = (st.officers?.includes(FACTIONS[st.f]?.lord) ? 1e9 : 0) + (st.pop || c.pop || 0); if (!(seats[st.f]?.v >= v)) seats[st.f] = { v, id: c.id }; }
    for (const c of CASTLES) { const st = s.castles[c.id]; if (!st) continue; own[c.id] = st.f; const [x, z] = xz(c.ll); list.push({ id: 'castle:' + c.id, x, z, kind: kindOf(c.id, sizeOf(world, c.id)), fac: st.f, open: !!c.gate, seat: !LAND || st.f === me || seats[st.f]?.id === c.id, siege: near1.has(c.id) }); }
    const quest = this.quest = world.quest?.() || null; for (const pl of PLACES) { const [x, z] = xz(pl.ll); if (quest?.place === pl.id || !LAND && s.officers?.[pl.who]?.state === 'free' || this.showPlaces) list.push({ id: 'place:' + pl.id, x, z, kind: KIND[pl.id] ? pl.id : 'small', fac: null, siege: false }); }
    const sig = JSON.stringify(own); this.land.setMe(me); if (LAND) this.land.setSizes(Object.fromEntries(CASTLES.filter(c => !c.gate).map(c => [c.id, sizeOf(world, c.id)]))); if (sig !== this.sig || other) { this.land.setOwners(own, other); this.sig = sig; }
    // 지난번과 견주어: 주인이 바뀐 성과 싸움이 끝난 성에 짧은 장면을 보여 준다
    this.own = own; if (!this.first && !other) { for (const id in own) if (before[id] !== undefined && before[id] !== own[id]) this.pulse({ kind: 'castle', id }, before[id] === me ? 'lost' : 'got'); for (const a of this.was || []) if (raids(a) && a.day1 <= day && !s.armies.some(b => b.id === a.id) && before[a.to] === own[a.to] && own[a.to] !== a.f) this.pulse({ kind: 'castle', id: a.to }, 'fight'); }
    this.was = s.armies.map(a => ({ id: a.id, kind: a.kind, meet: a.meet, to: a.to, day1: a.day1, f: a.f })); for (const c of list) c.dry = this.land.dryAt(c.x, c.z); this.cities.set(list, other); this.names?.set(own, me, () => this.busy(), other || this.first, Object.fromEntries(Object.entries(seats).map(([f, v]) => [f, v.id]))); this.armies.sizes = id => sizeOf(world, id); this.riders = riders(world); this.armies.set([...s.armies, ...this.riders]); this.ends = Object.fromEntries((world.armies?.() || s.armies).map(a => [a.id, a.dayEnd ?? a.day1])); this.day = day; this.frac = frac; this.land.setSeason(day);
    if (this.sel?.kind === 'army' && !s.armies.some(a => a.id === this.sel.id)) this.select(null); if (walks(this.hot) && !this.armies.army.get(this.hot.id) || this.hot?.kind === 'army' && !s.armies.some(a => a.id === this.hot.id)) this.setHot(null); if (this.first) { this.first = false; this.center({ cut: true }); }
  }
  // 가장 먼 눈에서 성의 그림과 이름표가 덮는 땅 [[x0, z0, x1, z1, 얼마나] …]. 군주의 이름은 이 자리와 길을 비켜서, 이름표에는 조금 떨어져서 쓴다
  busy() {
    this.size(); const C = this.cam, was = C.keep(), u = this.rem / 16, k = this.k, out = []; C.fly(0, 0, { k: 0, cut: true }); const P = C.cam.projectionMatrix.elements[5] * this.hh * k * .5, e = C.cam.matrixWorldInverse.elements, f = 15.4 * u, lay = (x0, y0, x1, y1, v) => { const a = C.plane(x0, y0, 0), b = C.plane(x1, y1, 0); out.push([a.x, a.z, b.x, b.z, v]); };
    for (const c of this.cities.list) { const q = this.screen(c.x, c.y, c.z), p = P / Math.max(1, -(e[2] * c.x + e[6] * c.y + e[10] * c.z + e[14])), m = Math.max(1, c.min * UI.uUi.value / (c.w * p)) * p / k, r = c.w * .46 * m, w = ((CASTLE[targetOf(c.id).id]?.name || '').length * .95 + .8) * f * .5, y = q.y + c.foot * c.hh * m, near_ = f * (this.own?.[targetOf(c.id).id] === this.me ? .8 : .25); lay(q.x - r, q.y - (c.peak - c.foot) * c.hh * m, q.x + r, y, 1); if (w > f) lay(q.x - w - near_, y, q.x + w + near_, y + f * 1.6 + near_ * .5, 1); }      // 우리 성의 이름표는 둘레가 은은히 빛나 획이 묻힌다
    C.back(was); for (const l of Object.values(this.land.L)) for (let i = 0; i < l.length; i += 6) out.push([l[i] - .5, l[i + 1] - .5, l[i] + .5, l[i + 1] + .5, .1]); return out;
  }
  // ── 매 프레임 ──
  frame(dt, frac = this.frac) {
    if (this.asleep || !this.world || !this.scene) return; dt = clamp(dt || 0, 0, .1); this.t += dt; this.selT += dt; this.frac = frac; this.size(); const r = this.gfx.renderer, old = this.keep(); r.info?.reset?.(); this.input(dt);      // 크기 맞추기가 먼저다. 창이 바뀐 뒤의 그리는 칸을 적어 두어야, 다 그리고 되돌릴 때 옛 크기로 돌아가지 않는다
    const cam = this.cam, c = cam.cam, still = this.still; cam.step(dt, still); const e = c.matrixWorld.elements, eye = c.position, ppu = this.ppu = (x, y, z) => AIR.uPpu.value / Math.max(1, e[8] * (eye.x - x) + e[9] * (eye.y - y) + e[10] * (eye.z - z));
    if (this.solo) this.land.setFocusRealm(this.solo); else this.land.setFocusRegion(...(this.hot?.kind === 'castle' ? [this.hot.id, 'hover'] : this.sel?.kind === 'castle' ? [this.sel.id, 'pick'] : [null, 'hover'])); this.land.update(dt, c, this.rh, cam.dist); const day = this.day + clamp(frac, 0, 1), mid = ppu(cam.x, cam.y, cam.z);
    const far = this.names ? 1 - soft((cam.k - .07) / .08) : 0; this.names?.step(dt, far, this.solo); this.labels.zoom = Math.round(cam.k * 25); this.labels.still = still; this.labels.named = far > .3; this.far = far; this.cities.body.mesh.renderOrder = LAND || far > 0 ? 7 : 5;      // 가장 먼 눈에서는 깃발 대신 군주의 이름. 성의 그림은 이름 위에 놓인다
    this.flags.begin(); this.cities.step(dt, { hot: keyOf(this.hot), pick: keyOf(this.sel), lord: this.solo, ppu, cam: c, still, bare: far });
    this.armies.step(dt, { day, ppu, cam: c, front: (x, z) => this.front(x, z), hot: walks(this.hot) ? this.hot.id : null, pick: this.sel?.kind === 'army' ? this.sel.id : null, snow: AIR.uSnow.value * AIR.uSeason.value.w, still }); this.flags.end();
    this.marks(dt); this.trees.step(c, mid); this.clouds.step(dt, { x: cam.x, y: cam.y, z: cam.z, dist: cam.dist, k: cam.k, still, men: this.world.s.armies.flatMap(a => { const m = this.armies.at(a.id); return m && Math.hypot(m.x - cam.x, m.z - cam.z) < cam.dist * 1.5 ? [{ id: a.id, x: m.x, z: m.z }] : []; }) }); this.puffs.step(); this.tags(dt); this.labels.end(dt); this.pick();
    const half = clamp(cam.dist * 1.15, 24, 175); this.clouds.shade(r, cam.x, cam.z - cam.dist * .12, half); this.post.begin(AIR.uMistCol.value); r.render(this.scene, c);
    let g = null; if (this.glow) { const o = this.glow; o.t += dt; const u = o.t / o.s; if (u >= 1) this.glow = null; else { const q = this.project(o.at); g = { x: q.x / this.w, y: 1 - q.y / this.hh, a: o.a * (1 - u) * (1 - u), r: .05 + u * .75 }; } }
    this.post.end(c, { time: this.t, tilt: soft((cam.k - .1) / .3) * .85 * this.tilt, focusY: .5, pulse: g, ink: .42 + .58 * soft((cam.k - .22) / .42) }); this.labels.draw(r); this.back(old);
  }
  front(x, z) { let f = 0; for (const c of this.cities.list) { const dx = Math.abs(x - c.x), dz = z - c.z; if (dx < c.w * .62 * (c.g || 1) + 1 && dz > -.2 && dz < c.hh * 1.5) f = Math.max(f, c.hh * (c.g || 1) * 1.15 + .9); } return f; }
  // 고리와 길 띠
  marks(dt) {
    const s0 = this.world.s, R = this.rings; R.begin(); const size = t => { const c = walks(t) ? null : this.cities.box(keyOf(t)); if (c) return { x: c.x, z: c.z, r: c.w * c.g * .5 * 1.42 / .74 }; const m = walks(t) && this.armies.at(t.id); return m ? { x: m.x - m.dx * .5 * m.g, z: m.z - m.dz * .5 * m.g, r: 1.75 * Math.max(1, m.g * .8) } : null; };
    this.hotA = near(this.hotA || 0, this.hot && !same(this.hot, this.sel) ? 1 : 0, 14, dt); if (this.hot) this.hotLast = this.hot; if (this.hotLast && this.hotA > .02 && !same(this.hotLast, this.sel)) { const q = size(this.hotLast); if (q) R.ring(HOVER, q.x, q.z, q.r * .98, C.cream, this.hotA); }
    if (this.sel) { const q = size(this.sel), t = this.selT, pop = this.still ? 0 : Math.pow(1 - Math.min(1, t / .18), 2); if (q) R.ring(PICK, q.x, q.z, q.r * (1 + .25 * pop), C.gold, Math.min(1, t / .06), t); }
    const T = this.trip, may = (id, col, a, i, k = 1) => { const c = this.cities.box('castle:' + id); if (c) R.ring(MAY, c.x, c.z, c.w * c.g * .5 * 1.40 / .72 * k, col, a, i * .37); };
    this.highA = near(this.highA || 0, this.high ? (T ? .3 : 1) : 0, 10, dt); if (this.high) this.highLast = this.high; if (this.highLast && this.highA > .02) this.highLast.forEach(([id, how], i) => { if (this.hot?.id !== id && !T?.path.includes(id)) may(id, how === 'attack' ? C.red : C.jade, this.highA * .95, i); });
    // 가리킨 성까지의 길: 지나는 성마다 고리가 켜지고, 갈 성의 고리가 가장 크다
    const col = T?.kind === 'attack' ? C.deep : C.way, how = T?.kind === 'attack' ? 'dash' : 'flow', dash = b => (b.u.uDash.value ? 'dash' : 'flow'); this.tripA = near(this.tripA || 0, T ? 1 : 0, 16, dt);
    if (T) { T.path.slice(1, T.meet ? -1 : undefined).forEach((id, i, L) => { const end = !T.meet && i === L.length - 1; may(id, end && T.kind === 'attack' ? C.red : C.way, this.tripA * (end ? 1 : .7), i, end ? 1.1 : .92); }); if (T.spot) { const [x, z] = T.spot, r = Math.max(2, 27 * UI.uUi.value / this.ppu(x, 0, z)); R.ring(MAY, x, z, r, C.red, this.tripA); } let from = 1.6; const a = T.army && s0.armies.find(x => x.id === T.army), at = a && this.armies.at(a.id); if (at) from = (T.path[0] === a.from ? at.s : at.line.len - at.s) + 1.2 * at.g; this.way.show(col, 1, from, how, 1.3, 1); } else this.way.show(null, 0, this.way.u.uFrom.value, dash(this.way), 1.3, 1);
    if (T?.more?.length > 1) this.beyond.show(col, .62, 1.2, how, 1); else this.beyond.show(null, 0, 0, dash(this.beyond), 1); R.end(dt); this.way.step(dt); this.beyond.step(dt);
    // 우리 군대의 갈 길은 은은한 금빛, 우리 성으로 오는 적의 길은 붉게
    const live = new Set(); for (const m of this.world.s.armies) { const at = this.armies.at(m.id); if (!at) continue; const foe = m.f !== this.me, aim = foe && raids(m) && this.own[goalOf(m)] === this.me, on = same(this.sel, { kind: 'army', id: m.id }) || same(this.hot, { kind: 'army', id: m.id }); if (foe && !aim && !on) continue; live.add(m.id); let b = this.paths.get(m.id); if (!b) { b = new Ribbon(this.h, 3); this.scene.add(b.mesh); this.paths.set(m.id, b); } const off = T?.army === m.id ? .22 : 1; b.lay(this.run(m.path?.length > 2 ? m.path.slice(m.leg || 0) : [m.from, m.to])); b.show(aim || !foe && raids(m) && on ? C.deep : C.way, (on ? 1 : aim ? .85 : .42) * off, at.s + 1.2 * at.g, aim ? 'dash' : 'flow', on ? 1 : aim ? .85 : .7); }
    for (const [id, b] of this.paths) { if (!live.has(id)) b.show(null, 0, b.u.uFrom.value, b.u.uDash.value ? 'dash' : 'flow'); b.step(dt); if (!live.has(id) && b.a <= 0) { this.scene.remove(b.mesh); b.dispose(); this.paths.delete(id); } }
  }
  // 산등성이가 성의 아랫도리를 가리면 이름표를 보이는 데까지 끌어올린다. 한 프레임에 성 하나씩 살핀다
  sunk(dt) {
    const L = this.cities.list, c = L[this.turn = ((this.turn || 0) + 1) % Math.max(1, L.length)]; for (const o of L) o.sink = near(o.sink || 0, o.low || 0, 9, dt); if (!c) return; const q = this.project(c), h = q.bottom - q.top; c.low = 0; if (!q.on || h < 8) return;
    const e = this.cam.cam.matrixWorldInverse.elements, deep = (x, y, z) => e[2] * x + e[6] * y + e[10] * z + e[14], wall = deep(c.x, c.y, c.z) + c.hh * c.g * 1.15 + .5; for (let i = 0; i < 5; i++) { const g = this.cam.ground(q.x, q.bottom - h * (.04 + i * .13)); if (!g || deep(g.x, Math.max(0, this.h(g.x, g.z)), g.z) < wall) break; c.low = .04 + (i + 1) * .13; }
  }
  // 이름표
  tags(dt) {
    this.sunk(dt); const held = Object.values(this.own).filter(f => f === this.me).length, glow = (this.far || 0) * clamp(1.4 - held / 5, 0, 1);      // 땅이 넓어지면 금빛은 사라진다
    const on1 = this.on; if (!on1?.covered) this.labels.scan(null); else this.labels.scan(on1.covered, !!on1.active && !on1.active());
    const L = this.labels, s = this.world.s, me = this.me, k = this.k, on = this.day, u = this.rem / 16; L.begin(); L.ptr = this.ptr.in ? this.ptr : null; const threat = {}; for (const a of s.armies) if (a.f !== me && raids(a) && this.own[goalOf(a)] === me) threat[goalOf(a)] = Math.min(threat[goalOf(a)] ?? 1e9, (this.ends[a.id] ?? a.day1) - on); const trip = this.trip?.tags || {};
    const veil = (id, f, u, what) => { if (!f) return; const q = this.screen(f.x, f.y, f.z), r = this.flags.rect(f, u); if (q.x > -200) L.block(q.x + r.x / k, q.y + r.y / k, r.w / k, r.h / k, id, what); };
    if (this.names?.mesh.visible) for (const o of this.names.live) { const q = this.screen(o.x, o.y, o.z), d = o.s * this.ppu(o.x, o.y, o.z) / k; if (q.x > -200) L.block(q.x - d * .42, q.y - d * .45, d * .84, d * .9, 'name'); }
    for (const c of this.cities.list) {
      const t = targetOf(c.id), q = this.project(c), ours = t.kind === 'castle' && this.own[t.id] === me; veil(c.id, c.cloth, c.ppu, ours ? 'mine' : 'flag'); if (q.x > -200) L.block(q.x - q.r * .8, q.top, q.r * 1.6, q.bottom - q.top, c.id, ours ? 'home' : 'pic'); const foot = q.bottom - (c.sink || 0) * (q.bottom - q.top), hot = same(t, this.hot), sel = same(t, this.sel); if (t.kind === 'place') { const P = PLACES.find(v => v.id === t.id), Q = this.quest; L.put(c.id, { kind: 'place', name: P.name, sub: '', tags: this.notes[c.id] || (Q?.place === t.id ? [Q.can ? ['찾아가기', 'gold'] : Q.nextDay > on ? [days(Q.nextDay - on), 'info'] : ['', 'info']].filter(v => v[0]) : []), color: '#c9a45c', side: '', hot, far: !hot && !sel && c.ppu / k / u < 9, pr: hot ? 1000 : sel ? 990 : Q?.place === t.id && Q.can ? 80 : 58, r: q.r, mid: foot - q.y }, q.x, foot + 4 * u); continue; }
      const st = s.castles[t.id], d = CASTLE[t.id], own = st.f === me, tags = []; const come = threat[t.id] != null; if (come) tags.push([days(threat[t.id]), 'bad']); const jail = (st.jailed || []).filter(o => own || s.officers[o]?.f === me).length; if (jail) tags.push([`포로 ${jail}`, 'info']); if (this.notes[c.id]) tags.splice(come ? 1 : 0, 9, ...this.notes[c.id]); const step = trip[t.id]; if (step) tags.splice(0, 9, step);
      const small = c.ppu / k / u < (LAND ? 11.4 : 7.6); if (LAND && small && !step) for (let i = tags.length - 1; i >= 0; i--) if (tags[i][1] === 'info') tags.splice(i, 1);      // 먼 데서는 급한 것만 적는다
      L.put(c.id, { kind: 'city', gate: !!d.gate, none: !st.f, name: d.name, sub: small && !hot && !sel || d.gate && !(st.troops > 0) ? '' : own ? comma(st.troops) : about(st.troops), tags, color: FACTIONS[st.f]?.color, seal: FACTIONS[st.f]?.flag, ink: FACTIONS[st.f]?.ink, side: own ? 'mine' : '', big: d.big, hot: hot || sel, far: !hot && !sel && !tags.length && small, short: (!!LAND || small) && !hot && !sel, glow: own && !d.gate ? glow : 0, pr: hot ? 1000 : sel ? 990 : step ? 985 : (d.gate ? 60 : d.big ? 90 : 84) + (own ? 14 : 0) + (tags.length ? 12 : 0) - Math.max(0, this.cam.dist * 1.6 - 20 > 0 ? (this.cam.z - c.z) / this.cam.dist * 4 : 0), r: q.r, mid: foot - q.y, up: foot + 3 * u - q.top }, q.x, foot + 3 * u);
    }
    // 물러나는 적을 따라잡을 곳, 길 위의 사신
    if (this.trip?.spot) { const [x, z] = this.trip.spot, q = this.screen(x, this.h(x, z), z); L.put('meet:', { kind: 'place', mute: true, name: '따라잡는 곳', sub: '', tags: this.trip.meet.text ? [[this.trip.meet.text, 'bad']] : [], color: '#d8513f', side: '', hot: false, far: false, pr: 986, r: 20 * u, mid: 12 * u }, q.x, q.y + 16 * u); }
    for (const r of this.riders || []) { const m = this.armies.at(r.id); if (!m) continue; const t = { kind: 'envoy', id: r.id }, hot = same(t, this.hot); if (!hot && m.ppu / k / u < 7.6) continue; const q = this.project(t); L.put(keyOf(t), { kind: 'army', one: true, name: OFFICER[r.officers[0]]?.name || '사신', sub: '', tags: [['사신', 'gold']], color: FACTIONS[r.f]?.color, seal: '', ink: FACTIONS[r.f]?.ink, side: 'mine', hot, far: false, pr: hot ? 1000 : 71, r: q.r, drop: q.bottom - q.top + 3 * u }, q.x, q.top - 3 * u); }
    for (const a of s.armies) { const m = this.armies.at(a.id); if (!m) continue; veil('army:' + a.id, m.cloth, m.ppu); { const p = this.screen(m.x, m.y, m.z), px = m.ppu / k, w = m.h * .55 * px, t = m.end && this.screen(m.end[0], m.y, m.end[1]); let x0 = p.x - w, x1 = p.x + w, y0 = p.y - m.h * px, y1 = p.y; if (t?.on) { x0 = Math.min(x0, t.x - w * .4); x1 = Math.max(x1, t.x + w * .4); y0 = Math.min(y0, t.y - m.h * .7 * px); y1 = Math.max(y1, t.y); } if (p.x > -200) L.block(x0, y0, x1 - x0, y1 - y0, 'army:' + a.id); } const t = { kind: 'army', id: a.id }, hot = same(t, this.hot), sel = same(t, this.sel), own = a.f === me, q = this.project(t), aim = !own && (raids(a) && this.own[goalOf(a)] === me || bars(s, a, me)); if (!own && !aim && !hot && !sel && m.ppu / k / u < 7.6) continue; L.put('army:' + a.id, { kind: 'army', name: OFFICER[a.officers[0]]?.name || '군대', sub: !(a.troops > 0) || m.ppu / k / u < 7.6 && !hot && !sel ? '' : own ? comma(a.troops) : about(a.troops), tags: this.notes['army:' + a.id] || (a.kind === 'retreat' ? [[own ? '돌아옴' : '물러남', 'info']] : []), color: FACTIONS[a.f]?.color, seal: FACTIONS[a.f]?.flag, ink: FACTIONS[a.f]?.ink, side: own ? 'mine' : aim ? 'foe' : '', hot: hot || sel, far: false, pr: hot ? 1000 : sel ? 990 : own ? 93 : aim ? 77 : 72, r: q.r, drop: q.bottom - q.top + 3 * u }, q.x, q.top - 3 * u); }
  }
  // 그것의 이름표가 지금 화면에 보이는지
  seen(t) { const it = this.labels.m.get(keyOf(t)); return !!it && !!it.want && !it.out; }
  // 이름표와 깃발과 군대가 화면에서 차지한 네모들 [왼쪽, 위, 오른쪽, 아래, 이름표인지]. 화면 쪽이 길 날수 표를 놓을 때 비켜 선다
  taken() { const L = this.labels, out = []; for (const it of L.m.values()) if (it.want && it.w) { const x = it.x + (it.tx || 0) - it.w / 2, y = (it.L.kind === 'army' ? it.y - it.hh : it.y) + (it.ty || 0); out.push([x, y, x + it.w, y + it.hh, true]); } for (const [x, y, w, h, , what] of L.flags || []) if (what !== 'pic' && what !== 'home') out.push([x, y, x + w, y + h, false]); return out; }
  // 앞에 나선 이름표들(가리킨 것, 고른 것, 가는 길의 성)이 설 네모 [왼쪽, 위, 오른쪽, 아래]. 화면 쪽의 가리킴 판이 그것을 덮지 않게 한다
  ahead() { const out = []; for (const it of this.labels.m.values()) if (it.want && it.w && it.pr >= 980) { const x = it.x + (it.tx || 0) - it.w / 2, y = (it.L.kind === 'army' ? it.y - it.hh : it.y) + (it.ty || 0); out.push([x, y, x + it.w, y + it.hh]); } return out; }
  // ── 자리 ──
  screen(x, y, z, out = {}) { const v = this._p ||= new THREE.Vector3(), e = this.cam.cam.matrixWorldInverse.elements; if (e[2] * x + e[6] * y + e[10] * z + e[14] > -1) { out.x = out.y = -9999; out.on = false; return out; } v.set(x, y, z).project(this.cam.cam); out.x = (v.x * .5 + .5) * this.w; out.y = (.5 - v.y * .5) * this.hh; out.on = out.x > 0 && out.y > 0 && out.x < this.w && out.y < this.hh; return out; }
  project(t) { const q = this.lay(t); q.top ??= q.y; q.bottom ??= q.y; q.r ??= 0; return q; }
  lay(t) {
    if (!t) return { x: 0, y: 0, on: false }; const c = t.hh ? t : t.kind && !walks(t) ? this.cities.box(keyOf(t)) : null; if (c) { const q = this.screen(c.x, c.y, c.z), p = (c.ppu || 10) * (c.g || 1) / this.k; q.top = q.y - (1 - c.foot) * c.hh * p; q.bottom = q.y + c.foot * c.hh * p; q.r = c.w * .5 * p; return q; }
    if (walks(t)) { const m = this.armies.at(t.id); if (!m) return { x: 0, y: 0, on: false }; const q = this.screen(m.x, m.y, m.z), p = m.ppu / this.k; q.top = q.y - m.top * p; q.bottom = q.y; q.r = m.h * .6 * p; return q; }
    if (t.kind) { const [x, z] = t.kind === 'place' ? placeXZ(t.id) : castleXZ(t.id); return this.screen(x, this.h(x, z), z); } return this.screen(t.x, t.y ?? Math.max(0, this.h(t.x, t.z)), t.z);
  }
  where(t) { if (!t) return null; if (walks(t)) { const m = this.armies.at(t.id); return m && [m.x, m.z]; } return t.kind === 'castle' ? castleXZ(t.id) : t.kind === 'place' ? placeXZ(t.id) : t.x != null ? [t.x, t.z] : null; }
  // 깃발의 천이 그 자리에 있는지
  cloth(f, u, x, y) { if (!f) return false; const q = this.screen(f.x, f.y, f.z), r = this.flags.rect(f, u), k = this.k, g = this.rem * .2; return q.x > -200 && x > q.x + r.x / k - g && x < q.x + (r.x + r.w) / k + g && y > q.y + r.y / k - g && y < q.y + (r.y + r.h) / k + g; }
  // 화면 자리에 있는 것. 성의 그림(성벽과 발치), 이름표, 군대와 성의 언저리, 깃발 차례. 겹치면 한가운데가 가장 가까운 것
  // 성의 그림이 먼저라야 가장 먼 눈에서도 이웃 성의 깃발이나 앞에 선 군대가 성을 가로채지 않는다. 비추기, 누르기, 오른쪽 누르기가 모두 이것으로 찾는다. only가 'castle'이면 성만 찾는다
  at(x, y, only = this.only) {
    const m = this.rem / 16, C = only ? this.cities.list.filter(c => targetOf(c.id).kind === only) : this.cities.list, P = this.prey, A = [...this.world.s.armies.filter(a => !only || P?.has(a.id)).map(a => ({ kind: 'army', id: a.id })), ...(only ? [] : this.riders || []).map(r => ({ kind: 'envoy', id: r.id }))].map(t => [t, this.armies.at(t.id)]).filter(v => v[1]); let best = null, d0 = 1e9;
    const near = (t, px, py, rx, ry) => { const u = x - px, v = y - py, d = u * u + v * v; if (d < d0 && (u / rx) ** 2 + (v / ry) ** 2 < 1) { d0 = d; best = t; } }, cities = (rx, ry) => { for (const c of C) { const q = this.project(c); near(targetOf(c.id), q.x, (q.top + q.bottom) / 2, Math.max(rx, q.r * .98), Math.max(ry, (q.bottom - q.top) * .52)); } return best; };
    if (cities(0, 0)) return best; const tag = this.labels.hit(x, y, only) || only && P?.size && targetOf(this.labels.hit(x, y, 'army')); if (tag && (typeof tag === 'string' || P.has(tag.id))) return typeof tag === 'string' ? targetOf(tag) : tag;
    for (const [t, g] of A) { const q = this.screen(g.x - g.dx * .8 * g.g, g.y, g.z - g.dz * .8 * g.g), p = g.ppu / this.k; near(t, q.x, q.y - g.h * .45 * p, Math.max(24 * m, 1.5 * p * g.g), Math.max(22 * m, 1.05 * p * g.g)); }
    if (cities(18 * m, 16 * m)) return best; const f = [...A, ...C.map(c => [targetOf(c.id), c])].find(([, g]) => this.cloth(g.cloth, g.ppu, x, y)); return f ? f[0] : null;
  }
  // ── 고르기와 가리키기 ──
  setHot(t) { if (same(t, this.hot)) return; this.hot = t; this.on?.onHover?.(t); }
  hover(t) { this.hot = t || null; }
  select(t) { if (same(t, this.sel)) return; this.sel = t || null; this.selT = 0; }
  // 지도가 스스로 날아가거나 글쇠로 움직이면 가만히 둔 마우스 밑으로 다른 성이 지나간다. 마우스를 정말로 움직일 때까지 그것을 가리킨 것으로 치지 않는다(누르면 고른다)
  nap() { const P = this.ptr; P.nap = true; P.nx = P.x; P.ny = P.y; }
  focus(t, o = {}) { const p = this.where(t); if (!p) return; this.nap(); this.cam.fly(p[0], p[1], { ...o, ms: this.still ? 0 : o.ms, cut: o.cut || this.still }); }
  // 우리(또는 그 세력의) 땅 한가운데 { x, z, k }. 땅이 넓으면 그만큼 물러선다
  middle(who = this.me) { const L = Object.entries(this.own || {}).filter(([, f]) => f === who).map(([id]) => castleXZ(id)); if (!L.length) return { x: 0, z: 0, k: .2 }; const x = L.reduce((s, p) => s + p[0], 0) / L.length, z = L.reduce((s, p) => s + p[1], 0) / L.length, r = Math.max(...L.map(p => Math.hypot((p[0] - x) * .62, p[1] - z))); return { x, z: z + 1.5, k: clamp(kOf(46 + r * 2.1), .14, .52) }; }
  lord(f) { this.solo = f || null; }
  center({ f, ...o } = {}) { this.nap(); const m = this.middle(f || this.me); this.cam.fly(m.x, m.z, { k: m.k, cut: this.still, ...o }); }
  // 그리로 날아간다면 성들이 화면 어디에 올지 [{ id, x, top, bottom, r }]. 카메라는 그대로 둔다. top은 깃발 끝까지
  preview(t, o = {}) { const p = t ? this.where(t) : (({ x, z }) => [x, z])(this.middle()); if (!p) return []; this.size(); const C = this.cam, was = C.keep(); C.fly(p[0], p[1], { ...o, cut: true }); const P = C.cam.projectionMatrix.elements[5] * this.hh * this.k * .5, e = C.cam.matrixWorldInverse.elements;
    const out = this.cities.list.map(c => { const q = this.screen(c.x, c.y, c.z), u = P / Math.max(1, -(e[2] * c.x + e[6] * c.y + e[10] * c.z + e[14])), m = Math.max(1, c.min * UI.uUi.value / (c.w * u)) * u / this.k, f = c.cloth, y = f && q.x > -9000 ? this.screen(f.x, f.y, f.z).y + this.flags.rect(f, u).y / this.k : q.y; return { id: c.id, x: q.x, top: Math.min(y, q.y - (1 - c.foot) * c.hh * m), bottom: q.y + c.foot * c.hh * m, r: c.w * .5 * m }; }); C.back(was); return out; }
  zoom(k) { if (k == null) return this.cam.k; this.cam.zoomTo(k); return this.cam.want; }
  // 성들을 잇는 길의 점들. 같은 길은 한 번만 잇는다
  run(ids) { const L = this.runs ||= new Map(), key = ids.join('>'), had = L.get(key); if (had) return had; let p = roadLine(ids[0], ids[1]).pts; if (ids.length > 2) { const all = [...p]; for (let i = 2; i < ids.length; i++) { const q = roadLine(ids[i - 1], ids[i]).pts; for (let j = 2; j < q.length; j++) all.push(q[j]); } p = new Float32Array(all); } if (L.size > 80) L.clear(); L.set(key, p); return p; }
  // 길을 따라 고르게 놓은 점들 [[x, z] …]. 지도 위의 판이 길을 덮지 않게 할 때 쓴다
  sample(ids, n = 22, meet = null) { const p = meet ? this.upTo(ids, meet.t) : this.run(ids), m = p.length / 2, k = Math.min(n, m); return Array.from({ length: k }, (_, i) => { const j = Math.round(i * (m - 1) / (k - 1)); return [p[j * 2], p[j * 2 + 1]]; }); }
  // 마지막 길은 u(0~1)까지만 가는 점들. 물러나는 적을 따라잡는 곳에서 끝난다
  upTo(ids, u) { const q = roadLine(ids.at(-2), ids.at(-1)).pts, out = ids.length > 2 ? [...this.run(ids.slice(0, -1))] : [q[0], q[1]], D = []; let all = 0; for (let j = 2; j < q.length; j += 2) all += D[j] = Math.hypot(q[j] - q[j - 2], q[j + 1] - q[j - 1]); let left = clamp(u, .02, 1) * all; for (let j = 2; j < q.length && left > 0; left -= D[j], j += 2) { const k = Math.min(1, left / (D[j] || 1)); out.push(q[j - 2] + (q[j] - q[j - 2]) * k, q[j - 1] + (q[j + 1] - q[j - 1]) * k); } return new Float32Array(out); }
  trail(t) { const T = this.trip = t?.path?.length > 1 ? t : null; if (!T) return; const p = T.meet ? this.upTo(T.path, T.meet.t) : this.run(T.path); if (T.meet) T.spot = [p.at(-2), p.at(-1)]; this.way.lay(p); if (T.more?.length > 1) this.beyond.lay(this.run(T.more)); }
  highlight(ids, how = 'march') { const L = !ids ? [] : Array.isArray(ids) ? ids.map(id => [id, how]) : Object.entries(ids).flatMap(([k, l]) => l.map(id => [id, k])); this.high = L.length ? L : null; }
  note(t, tags) { const k = keyOf(t); if (tags?.length) this.notes[k] = tags; else delete this.notes[k]; }
  // 땅 위의 반짝임
  pulse(t, kind = 'pick') {
    const p = this.where(t); if (!p) return; const [x, z] = p, c = walks(t) ? null : this.cities.box(keyOf(t)), m = walks(t) ? this.armies.at(t.id) : null, y = Math.max(0, this.h(x, z)), r = c ? c.w * c.g * .72 : m ? 1.7 * m.g : 3, key = keyOf(t), still = this.still, flash = this.opt.flash !== false, f = c ? c.hh * c.g * 1.15 + .4 : 1, n = still ? .3 : 1, big = c ? c.g : 1;
    if (c && flash) this.cities.flash(key, kind === 'pick' ? .6 : kind === 'grand' ? 1 : .8); this.labels.flash(key); const W = (R, col, s, a, w = 0) => this.rings.wave(x, z, R, col, s, flash ? a : a * .5, w);
    if (kind === 'pick') { W(r * 2.0, C.gold, .62, .8); this.puffs.gold(x, y, z, Math.round(22 * n), r * .9, f); }
    else if (kind === 'grand') { W(r * 2.8, C.gold, .85, 1.0); W(r * 3.6, C.white, 1.1, .5, .08); this.puffs.gold(x, y, z, Math.round(46 * n), r * 1.05, f); if (flash) this.glow = { at: { x, y, z }, t: 0, s: .7, a: .34 }; }
    else if (kind === 'grown') { W(r * 2.6, C.gold, 1.2, .9); W(r * 3.3, C.news, 1.6, .5, .35); this.puffs.gold(x, y, z, Math.round(44 * n), r * 1.05, f); }      // 성이 자랐다: 먼지와 새 성벽은 cities.js가 그린다
    else if (kind === 'news') { W(r * 2.4, C.news, 1.0, .95); W(r * 2.4, C.news, 1.0, .55, .35); }
    else if (kind === 'fight') { this.puffs.burst(x, y + 1.2 * big, z, C.gold, Math.round(26 * n), 3.2 * big, big, f); this.puffs.burst(x, y + 1.2 * big, z, C.deep, Math.round(16 * n), 2.6 * big, big, f); for (let i = 0; i < 9 * n; i++) this.puffs.smoke(x + (Math.random() - .5) * r, y + .4, z, .8 * big, .55, undefined, f); W(r * 2.2, C.red, .8, .9); }
    else { const got = kind === 'got', col = got ? lin(FACTIONS[this.own?.[t.id]]?.color || '#ffcf6e').lerp(C.white, .25) : C.blood; W(r * 3.4, col, 1.5, 1.2); W(r * 2.8, got ? C.gold : C.deep, 1.3, .9, .22); this.puffs.burst(x, y + 1.6 * big, z, got ? C.gold : C.deep, Math.round(44 * n), 4.4 * big, 1.2 * big, f); if (flash) { this.puffs.add(GLOW, { x, y: y + 1.4 * big, z, life: .7, a: r * 1.2, b: r * 2.4, c: got ? C.gold : C.deep, k: .34, front: f }); this.glow = { at: { x, y, z }, t: 0, s: 1, a: got ? .32 : .22 }; } if (got) this.puffs.gold(x, y, z, Math.round(54 * n), r * 1.1, f); else for (let i = 0; i < 14 * n; i++) this.puffs.smoke(x + (Math.random() - .5) * r * 1.2, y + .3, z, .9 * big, .7, undefined, f); if (!still && this.cam.k > .4) this.cam.shake = .5; }
  }
  // ── 손 ──
  attach(on) {
    this.detach(); this.on = on; const ok = () => !this.asleep && !!this.world && (on.active ? on.active() : true), over = e => !!on.covered?.(e.clientX, e.clientY), P = this.ptr, L = [];
    const add = (t, n, f, o) => { t.addEventListener(n, f, o); L.push([t, n, f, o]); };
    add(window, 'pointermove', e => { if (P.nap && Math.hypot(e.clientX - P.nx, e.clientY - P.ny) > 3) P.nap = false; P.x = e.clientX; P.y = e.clientY; P.in = true; P.fresh = true; P.cov = over(e); const d = this.down; if (!d) return; if (!d.drag && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) { d.drag = true; this.setHot(null); this.cam.grab(d.x, d.y); } if (d.drag) this.cam.pull(e.clientX, e.clientY); });
    add(window, 'pointerdown', e => { P.x = e.clientX; P.y = e.clientY; P.in = true; if (e.button === 2) { this.down2 = ok() && !over(e) ? { x: e.clientX, y: e.clientY, t: this.at(e.clientX, e.clientY, 'castle') } : null; return; } if (e.button !== 0 || !ok() || over(e)) return; this.down = { x: e.clientX, y: e.clientY, t: this.at(e.clientX, e.clientY), drag: false }; });
    add(window, 'pointerup', e => { if (e.button === 2) { const d = this.down2; this.down2 = null; if (d && ok() && !over(e) && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 10) on.onSend?.(d.t, e.clientX, e.clientY); return; } const d = this.down; if (e.button !== 0 || !d) return; this.down = null; if (d.drag) { this.cam.drop(); this.nap(); P.fresh = true; return; } if (!ok() || over(e)) return; const t = this.at(e.clientX, e.clientY); on.onPick?.(same(t, d.t) ? t : d.t, e.clientX, e.clientY); });
    const off = () => { if (this.down?.drag) this.cam.drop(); this.down = this.down2 = null; this.keys.clear(); P.in = false; P.fresh = true; }; add(window, 'pointercancel', off); add(window, 'blur', off); add(document, 'pointerleave', () => { P.in = false; P.fresh = true; });
    add(window, 'wheel', e => { if (!ok() || over(e) || e.ctrlKey) return; e.preventDefault(); P.nap = false; this.cam.wheel(e.deltaY * (e.deltaMode === 1 ? 32 : 1), e.clientX, e.clientY); }, { passive: false });
    const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '') || e.target?.isContentEditable; add(window, 'keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || typing(e) || !ok()) return; if (/^Key[WASD]$/.test(e.code)) this.keys.add(e.code); }); add(window, 'keyup', e => this.keys.delete(e.code)); this.L = L;
  }
  detach() { for (const [t, n, f, o] of this.L || []) t.removeEventListener(n, f, o); this.L = null; this.on = null; this.down = null; this.only = null; this.keys.clear(); this.cursor(''); }
  cursor(c) { if (c === this.cur) return; this.cur = c; document.body.style.cursor = c; this.gfx.canvas.style.cursor = c; }
  // 키와 화면 가장자리로 움직이기
  input(dt) {
    const K = this.keys, live = this.on && (this.on.active ? this.on.active() : true); if (!live) { this.cam.push(0, 0); if (this.hot && !this.down) this.setHot(null); return; } let x = (K.has('KeyD') ? 1 : 0) - (K.has('KeyA') ? 1 : 0), z = (K.has('KeyS') ? 1 : 0) - (K.has('KeyW') ? 1 : 0); const P = this.ptr, E = 6, idle = !x && !z;
    if (idle && P.in && !this.down && !P.cov && document.hasFocus()) { const ex = P.x <= E ? -1 : P.x >= this.w - 1 - E ? 1 : 0, ez = P.y <= E ? -1 : P.y >= this.hh - 1 - E ? 1 : 0; this.edge = ex || ez ? this.edge + dt : 0; if (this.edge > .16) { x = ex; z = ez; } } else this.edge = 0; if (x || z) { const l = Math.hypot(x, z); this.cam.trip = null; x /= l; z /= l; if (!this.walk) { this.nap(); this.setHot(null); } this.walk = true; } else this.walk = false; this.cam.push(x, z);
  }
  // 마우스 밑에 무엇이 있는지. 마우스나 카메라가 움직였을 때만 다시 본다
  pick() { const P = this.ptr; if (!this.on || this.down?.drag) { if (this.down?.drag) this.cursor('grabbing'); return; } if (!P.fresh && this.cam.moved < .002 && this.t - (this.lookT || 0) < .25) return; this.lookT = this.t; P.fresh = false; const live = this.on.active ? this.on.active() : true, cov = P.in && !!this.on.covered?.(P.x, P.y); P.cov = cov; if (!live) { if (!P.nap) this.setHot(null); this.nap(); return this.cursor(''); } if (!P.in || cov) { this.cursor(''); if (P.wasMap) this.setHot(null); P.wasMap = false; return; } P.wasMap = true; const t = this.at(P.x, P.y); if (!P.nap) this.setHot(t); this.cursor(t ? 'pointer' : 'grab'); }
  // ── 전투에 자리를 내주기 ──
  suspend() { if (this.asleep) return; this.asleep = true; this.down = null; this.keys.clear(); this.cursor(''); this.post.free(); this.clouds.rt.dispose(); }
  resume() { this.asleep = false; }
  dispose() { this.detach(); for (const k of ['post', 'names', 'puffs', 'flags', 'rings', 'cities', 'trees', 'clouds', 'armies', 'labels', 'way', 'beyond', 'land']) this[k]?.dispose?.(); for (const b of this.paths.values()) b.dispose(); if (WorldView.now === this) { ready = null; WorldView.now = null; } }
}
