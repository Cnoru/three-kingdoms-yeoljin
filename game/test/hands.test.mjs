// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 우리 장수 둘을 쥔 손(src/game/hands.js)의 시험. 진짜 판(Round)에 장수 둘씩 세워 놓고 돌린다.   node --test test/hands.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Hands, seatsOf } from '../src/game/hands.js';
import { Control } from '../src/game/control.js';
import { Round } from '../src/battle/round.js';

const off = (id, more) => ({ id, name: id, str: 88, lead: 80, int: 60, troop: 'sword', habit: null, lv: 20, skills: ['banwol', 'yeonhwancham'], hp: 900, hpMax: 900, mp: 100, items: [], target: null, ...more });
const side = (ids, more) => ({ officers: ids.map(id => off(id, more?.[id])), troops: ids.map(() => 100), plan: { style: 'base' }, tactic: null, ai: null, spirit: 0, edge: 0 });
// 판 하나. go(초)는 fight.js의 한 프레임처럼 붙들고(hold) 한 tick씩 흘린다. walk는 장수마다 제 발로 움직인 길이(밀려난 것은 치지 않는다)
function bout({ H = new Hands(), k = 0, seed = 5, mine, foes, still = false } = {}) {
  const r = new Round({ seed, zone: { terrain: 'plain' }, sides: [side(['a', 'b'], mine), side(['x', 'y'], foes)] }), g = { r, H, k, o: r.off[0], foe: r.off[1], walk: [0, 0] };
  g.give = (i, c) => { const ok = r.command(0, c, i); if (ok && c.t !== 'stop' && c.t !== 'dash') H.gave(r.off[0][i]); return ok; };
  g.go = sec => { for (let n = 0; n < sec * 30 && !r.over; n++) { H.hold(r, g.k, still); r.step(); r.ev.length = 0; for (const o of r.off[0]) if (!o.out && o.left > 0) g.walk[o.k] += Math.hypot(o.vx, o.vz) / 30; } }; H.hold(r, k, still); return g;
}

test('첫 tick부터 두 장수 모두 붙들려 서 있고, 시키지 않으면 한 걸음도 떼지 않고 무장기도 쓰지 않는다', () => {
  const g = bout(); assert.deepEqual(g.o.map(o => [o.driven, o.cmd.t]), [[true, 'stop'], [true, 'stop']]); const at = g.o.map(o => o.x); g.go(4); for (const o of g.o) assert.ok(Math.abs(o.x - at[o.k]) < .5, `${o.id} ${(o.x - at[o.k]).toFixed(2)}m`);
  g.go(26); assert.deepEqual(g.walk, [0, 0]); assert.deepEqual(g.o.map(o => o.casts), [0, 0]);
});
test('서 있는 장수도 닿는 적은 친다', () => { const g = bout(); g.r.order(1, 'charge'); let hit = 0; for (let i = 0; i < 240 && !hit; i++) { g.go(.25); if (g.o[1].aimAt) hit++; } assert.ok(hit, '병사가 다가와도 치지 않았어요'); assert.equal(g.walk[1], 0); });
test('시킨 일은 다른 장수를 골라도 이어지고, 마치면 그 자리에 선다', () => {
  const g = bout(), o = g.o[0], x = o.x + 24; g.give(0, { t: 'move', x, z: o.z }); g.go(.5); g.k = 1; g.go(1); assert.equal(o.cmd.t, 'move'); assert.ok(o.vx > 3, '계속 달린다'); g.go(4); assert.ok(Math.abs(o.x - x) < 2, `${o.x.toFixed(1)} / ${x.toFixed(1)}`); assert.equal(o.cmd.t, 'stop'); const w = g.walk[0]; g.go(5); assert.equal(g.walk[0], w);
});
test('고른 장수가 할 일을 마치면 가까운 적까지는 치러 나선다(idle). 고르지 않은 장수만 꼼짝하지 않는다', () => { const g = bout(), o = g.o[0]; g.give(0, { t: 'move', x: o.x + 12, z: o.z }); g.go(4); assert.equal(o.cmd.t, 'idle'); g.k = 1; g.go(.1); assert.equal(o.cmd.t, 'stop'); });
test('쫓아가 치라고 한 장수는 그 적이 쓰러질 때까지 친 다음 선다', () => {
  const g = bout({ foes: { x: { hp: 5, hpMax: 900, str: 40 } } }), o = g.o[0], q = g.foe[0]; q.x = o.x + 30; q.z = o.z; g.r.command(1, { t: 'stop' }, 0); assert.ok(g.give(0, { t: 'attack', o: 0 })); g.k = 1; g.go(.3); assert.equal(o.cmd.t, 'attack'); for (let i = 0; i < 120 && !q.out && !g.r.over; i++) g.go(.25); assert.ok(q.out, '적장이 남았어요'); g.go(.2); assert.equal(o.cmd.t, 'stop');
});
test('시키지 않은 추격은 하지 않는다: 고르지 않은 장수가 달아나는 적장을 스스로 쫓기 시작하면 세운다', () => { const g = bout(), o = g.o[1]; g.k = 0; o.cmd = { t: 'attack', o: 0 }; g.go(1 / 30); assert.equal(o.cmd.t, 'stop'); g.give(1, { t: 'attack', o: 0 }); g.go(.2); assert.equal(o.cmd.t, 'attack', '시킨 것은 그대로'); });
test('알아서 싸우기를 켠 장수만 스스로 싸우고, 판이 바뀌어도 그 전투 동안 그대로다', () => {
  const g = bout(); assert.equal(g.H.set(g.o[1], true), true); assert.equal(g.H.set(g.o[1], true), false); g.r.command(0, null, 1); g.go(8); assert.equal(g.o[1].driven, false); assert.ok(g.walk[1] > 5, '스스로 움직인다'); assert.equal(g.walk[0], 0);
  const n = bout({ H: g.H, seed: 6 }); assert.deepEqual(n.o.map(o => o.driven), [true, false]); n.H.set(n.o[1], false); n.go(.1); assert.deepEqual(n.o.map(o => o.cmd?.t), ['stop', 'stop']); assert.deepEqual(bout().o.map(o => o.driven), [true, true], '새 전투에서는 아무도 켜져 있지 않다');
});
test('쓰러졌거나 달아나는 장수와, 실험장에서 서 있기만 하라고 한 장수는 건드리지 않는다', () => { const g = bout({ still: true }); assert.deepEqual(g.o.map(o => o.driven), [false, false]); const f = bout(); f.o[1].cmd = null; f.o[1].driven = false; f.o[1].flight = 3; f.H.hold(f.r, 0); assert.equal(f.o[1].driven, false); });
test('Q를 누르고 곧바로 다른 장수를 골라도, 앞의 장수가 몸을 가누자마자 누른 자리로 쓴다', () => {
  const g = bout(), { r, o } = g, deny = []; let k = 0; const at = { x: o[0].x + 6, z: o[0].z };
  const c = new Control({ state: () => 'fight', me: () => o[k], now: () => r.tick * 1000 / 30, sec: () => r.tick / 30, ground: () => ({ ...at }), pick: () => ({ ...at, o: null, s: null }), auto: () => false, self() {}, command: (q, quiet, w = o[k]) => r.command(0, q, w.k), cast: (i, x, z, w = o[k]) => r.cast(0, i, x, z, w.k), slot: (i, w = o[k]) => w.slot(i), dash: (w = o[k]) => ({ ready: r.tick >= w.dashCd, left: 0, busy: w.busy }), mark() {}, sound() {}, deny: (i, q) => deny.push([i, q?.lack]), event() {} });
  g.go(1); for (const w of o) { w.fill.fill(1); w.mp = 100; } o[0].stun = r.tick + 24; assert.equal(o[0].slot(0).lack, 'busy'); c.act('skill1', true); c.act('skill1', false); assert.equal(o[0].casts, 0); k = g.k = 1; c.turn(); at.x = o[1].x - 20; for (let i = 0; i < 60 && !o[0].casts; i++) { c.tick(1 / 30); g.go(1 / 30); }
  assert.equal(o[0].casts, 1, '앞의 장수가 쓴다 ' + JSON.stringify(deny)); assert.equal(o[1].casts, 0); assert.deepEqual(deny, []);
});
test('아직 아무 명령도 받지 못한 장수: 무엇이든 한 번 시키면 빠지고, 알아서 싸우는 장수와 쓰러진 장수는 치지 않는다. 새 판이 시작되면 다시 센다', () => {
  const { H, o: [a, b] } = bout(); assert.ok(H.waits(a) && H.waits(b)); H.told.add(a.id); assert.ok(!H.waits(a) && H.waits(b)); H.set(b, true); assert.ok(!H.waits(b)); H.set(b, false); b.out = true; assert.ok(!H.waits(b)); b.out = false; H.told.clear(); assert.ok(H.waits(a) && H.waits(b) && !H.waits(null));
});
test('두 장수의 번호는 한 전투 동안 그대로다: 앞 판에 선 장수는 제 번호를 쓰고 새로 온 장수가 남은 번호를 받는다', () => {
  assert.deepEqual(seatsOf(['b', 'a'], ['a', 'b']), ['a', 'b'], '고른 차례가 바뀌어도'); assert.deepEqual(seatsOf(['b', 'c'], ['a', 'b']), ['c', 'b'], '첫째가 쓰러지면 새 장수가 첫째'); assert.deepEqual(seatsOf(['c', 'a'], ['a', 'b']), ['a', 'c']);
  assert.deepEqual(seatsOf(['c', 'd'], ['a', 'b']), ['c', 'd']); assert.deepEqual(seatsOf(['b'], ['a', 'b']), ['b'], '혼자 남으면 첫째'); assert.deepEqual(seatsOf(['a', 'b']), ['a', 'b'], '첫 판');
});
