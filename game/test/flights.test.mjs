// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 곧게 날아가는 무장기(shape.by 'shot' 'hook' 'leash')의 그림: 겨눈 쪽으로만 난다, 빗나간 것은 맞은 그림도 소리도 없다, 날아올 길은 적의 것만 땅에 비친다.   node --test test/flights.test.mjs
// 진짜 그림 코드(gfx/fx, moveview.js)를 그래픽카드 없이 돌린다: three.js는 index.html의 이름표대로 읽고, 캔버스와 그림 파일은 빈 것으로 대신한다
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register } from 'node:module';

const HOME = new URL('../', import.meta.url), MAP = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(fs.readFileSync(new URL('index.html', HOME), 'utf8'))[1]).imports;
register('data:text/javascript,' + encodeURIComponent(`const M=${JSON.stringify(MAP)},G=${JSON.stringify(HOME.href)};export async function resolve(s,c,n){for(const k in M)if(s===k||k.endsWith('/')&&s.startsWith(k))return{url:new URL((M[k]+s.slice(k.length)).replace(/^\\//,'./'),G).href,shortCircuit:true};return n(s,c)}`));
const pen = new Proxy({}, { get: (_, k) => k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' || k === 'createImageData' ? (a, b, w = 1, h = 1) => ({ data: new Uint8ClampedArray(4 * w * h) }) : () => ({ addColorStop() {} }), set: () => true });
const canvas = () => ({ width: 1, height: 1, style: {}, getContext: () => pen, toDataURL: () => '' }), image = () => { const L = []; return { width: 256, height: 128, style: {}, addEventListener: (k, f) => { if (k === 'load') L.push(f); }, removeEventListener() {}, set src(_) { setTimeout(() => L.forEach(f => f.call(this, {})), 0); }, get src() { return ''; } }; };
globalThis.document = { createElement: k => k === 'img' ? image() : canvas(), createElementNS: (_, k) => k === 'img' ? image() : canvas(), getElementById: () => null, querySelector: () => null, addEventListener() {}, fonts: { load: async () => [] }, documentElement: { style: {} }, body: { style: {} } };
globalThis.window ??= globalThis; globalThis.fetch = async () => ({ ok: false });

const THREE = await import('three'), { FX } = await import('../src/gfx/fx/fx.js'), { F } = await import('../src/gfx/fx/core.js'), { onMove, castYaw } = await import('../src/gfx/moveview.js'), { SKILLS, artOf } = await import('../src/data/skills.js'), { fly } = await import('../src/gfx/fx/flight.js'), { showSkill } = await import('../src/gfx/aim.js');
const FLYING = ['tuchang', 'nakil', 'bongin', 'yakjeom', 'nungil', 'bido', 'wonmun', 'sokkeul', 'saho', 'swaesaseul', 'kkotsal'], CLOSE = Object.keys(SKILLS).filter(id => SKILLS[id].shape.k === 'foe' && !FLYING.includes(id) && SKILLS[id].shape.by !== 'hunt');
const camera = new THREE.PerspectiveCamera(30, 16 / 9, 1, 900); camera.position.set(0, 60, 80); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
const fx = await FX.create({ scene: new THREE.Scene(), camera }, { warm: false }); fx.auto = false;

// 두 장수만 선 판. 1초에 30번 나아가고 화면은 60번 그린다. 사건은 손으로 넣는다
const DT = 1 / 60, V = 40, L = 50;
function stage({ team = 0, at = 30 } = {}) {
  fx.clear(); const off = (k, t, x) => ({ id: 'abcd'[t * 2 + k], k, team: t, x, z: 0, px: x, pz: 0, hp: 100, hpMax: 100, st: 'idle', sk: [], cast_: null, h: 0 }), r = { tick: 100, off: [[off(0, 0, team ? at : 0)], [off(0, 1, team ? 0 : at)]], magic: { list: [], bolts: [] }, ev: [] };
  const oa = new Map(), said = [], hits = [], logs = [], paths = []; fx.round = r; fx.ox = 0; fx.tk = r.tick - 1; fx.say = (name, gain) => said.push([name, gain]);
  const v = { fx, r, x0: 0, mode: 'fight', acc: 0, time: 0, oa, off(id) { let a = oa.get(id); if (!a) { const c = new Proxy({}, { get: (q, k) => q[k] ??= { name: k } }); oa.set(id, a = { c, cur: c.idle, t: 0, push: 0, flash: 0 }); } return a; }, bump() {}, play(a, c) { a.cur = c; if (c === a.c.hit) hits.push(c); } };
  const S = { r, v, said, hits, logs, me: r.off[team][0], foe: r.off[1 - team][0], w: null,
    ev(e) { const n = AIRED.length; onMove(v, { team, o: 0, stage: 1, size: 1, ...e }, r); if (e.t === 'hunt') S.w = AIRED[n]; return S.w; },
    step(sec, each) { for (let i = 0; i < Math.round(sec / DT); i++) { if (i % 2 === 0) { r.tick++; for (const o of [S.me, S.foe]) { o.px = o.x; o.pz = o.z; } } fx.tk = r.tick - 1 + (i % 2 ? .5 : 0); fx.update(DT, DT); each?.(i); for (const s of fx.shows) if (!s.dead) for (const p of s.L) for (const k in p.u) { const q = p.u[k].value, a = typeof q === 'number' ? [q] : q?.isVector4 ? [q.x, q.y, q.z, q.w] : q?.isColor ? [q.r, q.g, q.b] : []; assert.ok(a.every(Number.isFinite), `${p.name || ''} ${k} ${a}`); } } },
    hunt(id, a = 0, more = {}) { const s = artOf(id, 1, 1).shape, n = more.n || 1; return { t: 'hunt', skill: id, i: 0, n, x: S.me.x, z: S.me.z, dx: Math.cos(a), dz: Math.sin(a), L, v: V, w: 4.4, t0: r.tick, t1: r.tick + Math.ceil(L / V * 30), ...(s.by && { foe: 0 }), ...more }; } };
  return S;
}
// 떠난 것의 길(w)을 엿본다: fly는 떠날 때마다 fx.tells.shot을 부른다
const AIRED = [], told = fx.tells.shot.bind(fx.tells); fx.tells.shot = (e, w) => { AIRED.push(w); told(e, w); };
const quiet = fn => { const E = console.error, W = console.warn, L = []; console.error = console.warn = (...a) => L.push(a.map(x => x?.stack || String(x)).join(' ').slice(0, 600)); try { fn(); } finally { console.error = E; console.warn = W; } assert.deepEqual(L, []); };
const lanes = () => fx.tells.paths.filter(p => !p.show?.dead && p.show?.life > 0), HURT = /hit|impact|boom|blow|clang|slam/;

test('겨눈 쪽으로 곧게 난다: 적장이 비켜도 따라가지 않고, 빠르기만큼만 나아간다', () => {
  for (const id of FLYING) quiet(() => {
    const S = stage(), a = -.35, w = S.ev(S.hunt(id, a)), t0 = S.r.tick; assert.ok(w?.line, id); let most = 0, far = 0;
    S.step(1.1, () => { S.foe.z -= .3; S.me.x -= .1; if (w.over >= 0) return; const px = w.x - w.x0, pz = w.z - w.z0; most = Math.max(most, Math.abs(px * Math.sin(a) - pz * Math.cos(a))); far = Math.max(far, Math.abs(Math.hypot(px, pz) - V * Math.max(0, fx.tk - t0) / 30)); });
    assert.ok(most < 1e-6, `${id}: 길에서 ${most.toFixed(2)}m 벗어남`); assert.ok(far < V / 30 + .01, `${id}: 있을 자리에서 ${far.toFixed(2)}m 어긋남`); assert.ok(w.d > 38, id);
  });
});
test('빗나간 것은 끝까지 날아가 스러진다: 맞은 그림도 맞은 소리도 없다', () => {
  for (const id of FLYING) for (const team of [0, 1]) quiet(() => {
    const S = stage({ team }), a = team ? Math.PI - .3 : .3, w = S.ev(S.hunt(id, a, { n: 1 })); S.step(L / V); S.ev({ t: 'huntend', skill: id, i: 0, x: w.x0 + w.dx * L, z: w.z0 + w.dz * L, foe: null }); S.step(.2);
    assert.equal(w.hit, false, id); assert.ok(w.over >= 0, id); assert.ok(Math.abs(Math.hypot(w.x - w.x0, w.z - w.z0) - L) < .05, id); assert.equal(S.hits.length, 0, id); assert.ok(S.said.every(([n]) => !HURT.test(n)), id + ' ' + S.said);
    S.step(4); assert.equal(w.show.dead || !fx.shows.includes(w.show), true, id + ': 그림이 남음'); assert.equal(lanes().length, 0);
  });
});
test('맞으면 그 적장의 자리에서 끝나고, 곁을 아슬아슬하게 스치면 바람 소리만 난다', () => {
  for (const id of FLYING) quiet(() => {
    const S = stage({ at: 24 }), w = S.ev(S.hunt(id)); S.step(.6); S.foe.z = 1.2; S.ev({ t: 'huntend', skill: id, i: 0, x: S.foe.x, z: S.foe.z, foe: 0 }); S.step(DT * 2); assert.equal(w.hit, true, id); assert.ok(Math.hypot(w.x - S.foe.x, w.z - S.foe.z) < .01, id); assert.ok(!S.said.some(([n]) => n === 'wind-slash')); S.step(4); assert.ok(!fx.shows.includes(w.show), id);
  });
  quiet(() => { const S = stage({ at: 24 }), w = S.ev(S.hunt('tuchang')); S.foe.z = S.foe.pz = 3.2; S.step(1.2); assert.equal(S.said.filter(([n]) => n === 'wind-slash').length, 1); assert.equal(w.hit, false); });
  quiet(() => { const S = stage({ at: 24 }); S.ev(S.hunt('tuchang')); S.foe.z = S.foe.pz = 12; S.step(1.2); assert.equal(S.said.filter(([n]) => n === 'wind-slash').length, 0); });
});
test('날아올 길은 적의 것만 땅에 비친다: 엔진이 정한 쪽과 폭 그대로이고, 지나가면 꺼진다', () => {
  const wind = (id, team, w = 4.4) => { const S = stage({ team }), k = artOf(id, 1, 1), h = k.shape; if (h.w !== undefined || w) h.w = w; const a = team ? Math.PI - .4 : .4, c = S.me.cast_ = { id, dx: Math.cos(a), dz: Math.sin(a) }; S.r.magic.bolts.push({ team, i: 0, x: .7, z: 0, dx: c.dx, dz: c.dz, go: S.r.tick + 8 }); fx.castStart(id, 0, 0, 40 * c.dx, 40 * c.dz, team, 1, 1); S.a = a; return S; };
  for (const id of FLYING) quiet(() => {
    const S = wind(id, 1), [q] = lanes(), h = artOf(id, 1, 1).shape; assert.equal(lanes().length, 1, id); assert.ok(Math.abs(q.dx - Math.cos(S.a)) < 1e-9 && Math.abs(q.x - .7) < 1e-9 && q.L === h.range && q.W === h.w, id);
    S.step(8 / 30); S.ev(S.hunt(id, S.a, { x: .7, n: 1 })); assert.equal(lanes().length, 1, id + ': 떠나면 같은 길이 이어진다'); S.step(.6); const from = q.show.L[0].u.uP.value.z; assert.ok(from > 15 && from < 30, id + ' 지나간 데 ' + from); S.step(1.2); assert.equal(lanes().length, 0, id);
  });
  for (const id of FLYING) quiet(() => { const S = wind(id, 0); assert.equal(lanes().length, 0, id + ': 우리 것'); S.step(8 / 30); S.ev(S.hunt(id, S.a)); S.step(.3); assert.equal(lanes().length, 0, id); });
  for (const id of FLYING) quiet(() => { wind(id, 1, 0); assert.equal(lanes().length, 0, id + ': 맞는 폭이 없으면 적장을 따라가는 것이라 길을 비추지 않는다'); });
  for (const id of CLOSE) quiet(() => { wind(id, 1, 0); assert.equal(lanes().length, 0, id + ': 맞붙어 쓰는 것'); });
  quiet(() => { const S = wind('tuchang', 1); S.step(.1); S.me.cast_ = null; fx.cancel(1, 'tuchang'); S.step(.3); assert.equal(lanes().length, 0, '끊기면 걷힌다'); });
  quiet(() => { const S = wind('tuchang', 1); S.step(1); assert.equal(lanes().length, 0, '아무것도 떠나지 않으면 걷힌다'); });
});
test('잇달아 쏘는 것: 쪽이 같으면 한 길, 달라지면 새 길이 비친다', () => quiet(() => {
  const S = stage({ team: 1 }), a = Math.PI; S.ev(S.hunt('bido', a, { n: 3 })); S.step(.25); assert.equal(lanes().length, 1); S.ev(S.hunt('bido', a, { n: 3, i: 1 })); assert.equal(lanes().length, 1); S.step(.25); S.ev(S.hunt('bido', a - .3, { n: 3, i: 2 })); assert.equal(lanes().length, 2); S.step(2.4); assert.equal(lanes().length, 0);
}));
test('쪽이 없는 옛 사건은 예전처럼 적장에게 가 닿고, 길도 비치지 않는다', () => {
  for (const id of FLYING) quiet(() => {
    const S = stage({ team: 1, at: 26 }), e = S.hunt(id, 0); for (const k of ['dx', 'dz', 'L', 'v', 'w']) delete e[k]; e.t1 = e.t0 + 12; const w = S.ev(e); assert.equal(w.line, false, id); assert.equal(lanes().length, 0); S.step(.6, () => { S.foe.z += .1; }); assert.equal(w.hit, true, id); S.step(4); assert.ok(!fx.shows.includes(w.show), id);
  });
});
test('몸은 쏜 쪽을 잠깐 바라본다: 적장을 따라 돌지 않는다', () => quiet(() => {
  const S = stage(), a = S.v.off(S.me.id); S.ev(S.hunt('wonmun', .5)); a.cur = a.c.attack1; assert.ok(Math.abs(castYaw(a, S.me) + .5) < 1e-9); a.sT = 0; assert.equal(castYaw(a, S.me), null);
}));
test('맞붙어 쓰는 것은 짧은 길에서도 깜박이지 않는다: 한 번 나타난 조각은 꺼졌다 다시 켜지지 않는다', () => {
  for (const id of CLOSE) for (const stage_ of [1, 2]) for (const at of [2, 5]) quiet(() => {
    const S = stage({ at }), s = artOf(id, stage_, 1).shape, n = s.n || 1, T = S.r.tick, go = Math.max(1, Math.round((at - 1.5) / 40 * 30)), seen = new Map(), bad = new Set(); let i = 0;
    const look = () => { for (const h of fx.shows) if (!h.dead) for (const p of h.L) if (p.mesh) { const q = seen.get(p) || seen.set(p, { on: false, n: 0, show: h }).get(p); if (q.show !== h) { q.show = h; q.on = false; q.n = 0; } const on = p.mesh.visible && p.mesh.parent != null; if (on && !q.on && ++q.n > 1) bad.add(p.name || p.mesh.name || '조각'); q.on = on; } };
    S.ev({ t: 'rush', skill: id, stage: stage_, foe: 0, x: 0, z: 0, n, t0: T, t1: T + go }); S.step(.02 + go / 30, () => { S.me.x = Math.min(at - 1.5, S.me.x + 40 * DT); look(); });
    for (; i < n; i++) { S.ev({ t: 'strike', skill: id, stage: stage_, foe: 0, x: S.foe.x, z: 0, a: 0, i, n, dmg: 9 }); S.step(.17, look); } S.step(4, look); assert.deepEqual([...bad], [], id + ' ' + stage_ + ' ' + at + 'm');
  });
});
test('겨누는 그림: 쏘는 것은 커서 쪽으로 닿는 끝까지의 길, 맞붙는 것은 정말 닿을 때만 붉게 켜진다', () => {
  const pad = () => ({ at: null, show(...a) { this.at = a; }, hide() { this.at = null; } }), aim = (id, shape, foe, opt) => { const a = pad(), b = pad(), s = artOf(id, 1, 1); showSkill(a, { ...s, shape: { ...s.shape, ...shape } }, 0, 0, 30, 40, { color: '#f0c95a', ...opt }, b, foe); return [a.at, b.at]; };
  for (const id of FLYING) { const [way, ring] = aim(id, { w: 4.4, range: 50 }, { x: 18, z: 24 }); assert.deepEqual([way[0], ...way.slice(1, 5).map(x => +x.toFixed(6)), ...way[5]], [1, 0, 0, .6, .8, 50, 4.4], id); assert.deepEqual(ring.slice(0, 3), [0, 18, 24], id); assert.equal(aim(id, { w: 4.4, range: 50 }, null)[1], null, id); }
  const lit = (d, opt) => CLOSE.map(id => aim(id, { range: 5 }, { x: d, z: 0 }, opt)[0][6].color === '#ff4b2b'), all = b => CLOSE.map(() => b); assert.deepEqual(lit(3), all(true)); assert.deepEqual(lit(9), all(false)); assert.deepEqual(lit(3, { near: false }), all(false), '사이를 막아선 병사');
});
