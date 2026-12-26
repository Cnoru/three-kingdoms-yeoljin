// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 진 짜기: 25명쯤의 부대로 나누고, 자리와 대열대로 한 사람씩 세운다. 화면과 전장이 함께 읽는 셈.   node --test test/plan.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { squadsOf, zoneOf, blockOf, autoRow, widest, freeSpot, boxOf, seatAll, toPlan, cleanPlan, flip, twin, postAt, styleSeats, STYLES, SLOTS, SHAPES } from '../src/battle/plan.js';
import { TYPE, GEO, W } from '../src/battle/const.js';
import { menAt } from '../src/data/growth.js';

const LANDS = [['plain', false], ['hill', false], ['bridge', false], ['street', false], ['hall', false], ['gate', false], ['gate', true]], KINDS = ['sword', 'spear', 'bow'];
const off = (id, troop, men, post = 'front') => ({ id, troop, men, post });
const inside = (s, z, why) => { for (const q of s.squads) { assert.ok(Math.abs(q.z) + q.half <= z.half + .06, why + ' 옆으로 나감'); assert.ok(q.f <= .01 && s.front - q.f + q.depth <= z.back + .06, why + ' 앞뒤로 나감'); } };
const apart = (s, why) => { for (const [i, a] of s.squads.entries()) for (const b of s.squads.slice(i + 1)) assert.ok(!(Math.abs(a.z - b.z) < a.half + b.half + 1.2 && a.f + 1.2 * s.tight > b.f - b.depth && b.f + 1.2 * s.tight > a.f - a.depth), why + ` 겹침 ${a.k}/${a.slot} ${b.k}/${b.slot}`); };

test('모든 레벨의 병사가 22명에서 30명씩의 부대로 나뉜다. 100명까지는 걷고 넘는 병사는 말을 탄다', () => {
  assert.deepEqual(squadsOf(55).map(q => q.n), [28, 27]); assert.deepEqual(squadsOf(100).map(q => q.n), [25, 25, 25, 25]); assert.deepEqual(squadsOf(200).map(q => [q.slot, q.n, q.ride]), [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i, 25, i > 3]));
  for (let lv = 1; lv <= 30; lv++) { const n = menAt(lv), L = squadsOf(n), foot = L.filter(q => !q.ride); assert.equal(L.reduce((a, q) => a + q.n, 0), n); assert.equal(foot.reduce((a, q) => a + q.n, 0), Math.min(100, n)); for (const q of foot) assert.ok(q.n >= 20 && q.n <= 30, `${lv}레벨 ${q.n}명`); assert.ok(L.every(q => (q.slot >= SLOTS) === q.ride)); }
  assert.deepEqual(squadsOf(1).map(q => q.n), [1]); assert.deepEqual(squadsOf(0), []); assert.equal(squadsOf(103).length, 5);
});
test('어떤 대열이든 한 사람도 빠지거나 겹치지 않고, 줄과 차례가 자리와 맞는다', () => {
  for (const mv of [0, 1, 2, 3]) for (const n of [1, 3, 8, 22, 25, 28, 30]) for (const shape of SHAPES) for (const gap of [0, 1, 2]) for (const row of [0, 1, 5, 12, 40]) {
    const b = blockOf(n, mv, { shape, gap, row }), at = new Set(), seat = new Set(), why = `${mv} ${n} ${shape} ${gap} ${row}`; assert.ok(b.F >= 1 && b.F <= n, why);
    for (let i = 0; i < n; i++) { const x = b.men[i * 2], y = b.men[i * 2 + 1]; assert.ok(x >= -.01 && x <= b.depth + .02 && Math.abs(y) <= b.half + .02, why + ` 밖 ${x} ${y}`); at.add(x.toFixed(2) + ',' + y.toFixed(2)); seat.add(b.file[i] + ',' + b.rank[i]); assert.ok(b.file[i] >= 0 && b.file[i] < b.F && b.rank[i] >= 0, why); }
    assert.equal(at.size, n, why + ' 같은 자리에 둘'); assert.equal(seat.size, n, why + ' 같은 차례에 둘');
    for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) if (b.file[i] === b.file[j]) assert.equal(Math.sign(b.rank[i] - b.rank[j]), Math.sign(b.men[i * 2] - b.men[j * 2]) || Math.sign(b.rank[i] - b.rank[j]), why + ' 뒷사람이 앞에');
  }
});
test('한 줄로도 세울 수 있다: 25명이 옆으로 한 줄, 뒤로 한 줄. 폭이 좁으면 들어가는 만큼만', () => {
  const a = blockOf(25, TYPE.BOW, { row: 25, gap: 1, shape: 'rows' }); assert.equal(a.ranks, 1); assert.equal(a.F, 25); assert.ok(a.half * 2 > 60 && a.half < GEO.edgeZ); assert.equal(blockOf(25, TYPE.BOW, { row: 1, gap: 1, shape: 'rows' }).ranks, 25);
  const s = blockOf(25, TYPE.BOW, { row: 25, gap: 1, shape: 'rows' }, zoneOf('street').half); assert.ok(s.half <= zoneOf('street').half); assert.equal(s.F, widest(25, TYPE.BOW, 1, zoneOf('street').half)); assert.equal(blockOf(25, 0, { row: 0, gap: 1, shape: 'rows' }).F, autoRow(25, 0));
});
test('미리 짜 둔 모양은 어느 땅, 어느 레벨에서도 겹치지 않고 땅 안에 선다', () => {
  for (const [land, keep] of LANDS) { const z = zoneOf(land, keep); for (const style of Object.keys(STYLES)) for (const [a, b] of [[55, 55], [75, 60], [90, 100], [105, 150], [200, 200], [200, 0], [55, 0], [130, 0]]) for (const t of KINDS) {
    const who = b ? [off('a', t, a), off('b', KINDS[(KINDS.indexOf(t) + 1) % 3], b, 'rear')] : [off('a', t, a)], s = seatAll({ style }, who, z), why = `${land}${keep ? ' 지킴' : ''} ${style} ${t} ${a}+${b}`; assert.equal(s.fits, true, why); inside(s, z, why); apart(s, why); assert.equal(s.squads.reduce((n, q) => n + q.n, 0), a + b, why);
    if (!keep) assert.ok(s.front >= z.front - 15.01, why + ' 앞 선이 너무 나옴'); assert.ok(s.tight >= .45, why);
  } }
  assert.equal(GEO.front - zoneOf().lead, 15); assert.equal(zoneOf().back, W / 2 - 2);
});
test('적의 앞 선까지는 150m이고, 보통 크기의 군대는 앞 선을 내지 않는다', () => { for (const style of Object.keys(STYLES)) for (const n of [55, 100, 150]) { const s = seatAll({ style }, [off('a', 'sword', n), off('b', 'bow', n)], zoneOf()); assert.equal(s.front, 75, style + n); assert.equal(s.tight, 1); assert.equal(Math.max(...s.squads.map(q => q.f)), 0, style + n); } });

const HAND = { lanes: [{ off: null, seats: [{ f: 0, l: -6, kind: 'sword', row: 8, gap: 0, shape: 'rows' }, { f: -16, l: 0, kind: 'bow', row: 28, gap: 1, shape: 'rows' }, { f: 0, l: 11.5, kind: null, row: 5, gap: 1, shape: 'ring' }, null, null, null, null, null] }, null, null] };
test('손으로 짠 진: 놓은 자리와 병종과 대열이 그대로 선다', () => {
  const s = seatAll(HAND, [off('guanyu', 'spear', 75), null], zoneOf()), [a, b, c] = s.squads; assert.equal(s.fits, true); assert.deepEqual([a.f, a.F, a.type, a.shape], [0, 8, TYPE.SWORD, 'rows']); assert.deepEqual([b.f, b.type, b.ranks], [-16, TYPE.BOW, 1]); assert.deepEqual([c.type, c.shape], [TYPE.SPEAR, 'ring']); assert.ok(a.fs < b.fs);
  assert.ok(c.z < a.z, '첫째 장수는 위쪽이 바깥'); assert.equal(s.offs[1], null); assert.ok(s.squads.every(q => !q.fresh)); apart(s, '손으로');
});
test('병사가 늘어 새로 생긴 부대는 알아서 빈자리에 서고, 놓아 둔 부대를 밀어내지 않는다', () => {
  const was = seatAll(HAND, [off('guanyu', 'spear', 75), null], zoneOf()), s = seatAll(HAND, [off('guanyu', 'spear', 160), null], zoneOf()); assert.equal(s.fits, true); apart(s, '늘어남'); inside(s, zoneOf(), '늘어남'); assert.deepEqual(s.squads.filter(q => q.fresh).map(q => q.slot), [3, 4, 5]);
  for (const i of [0, 1, 2]) { assert.ok(Math.abs(s.squads[i].f - was.squads[i].f) < 2.7 && Math.abs(s.squads[i].z - was.squads[i].z) < .1, '부대 ' + i); }
});
test('짝이 없으면 그 묶음을 가운데에 세우고, 다른 장수가 나서면 마주 보게 세운다', () => {
  const lone = seatAll(HAND, [off('guanyu', 'spear', 75)], zoneOf()); assert.ok(Math.abs(lone.squads[0].z - 6) < .1 && Math.abs(lone.squads[2].z + 11.5) < .1); const two = seatAll(HAND, [off('a', 'spear', 75), off('b', 'spear', 75)], zoneOf()); assert.equal(two.fits, true); apart(two, '둘');
  const [a, b] = [two.squads.find(q => q.k === 0 && q.slot === 2), two.squads.find(q => q.k === 1 && q.slot === 2)]; assert.ok(Math.abs(a.z + b.z) < .2 && a.z < 0 && b.z > 0, `${a.z} ${b.z}`);
});
test('옮긴 장수의 자리는 그 장수에게만 듣는다. 다른 장수는 제 앞자리나 뒷자리에 선다', () => {
  const p = { lanes: [{ ...HAND.lanes[0], off: { f: -30, l: 10, id: 'guanyu' } }, null, null] }, at = (o) => seatAll(p, [o, null], zoneOf()); const g = at(off('guanyu', 'spear', 75)), z = at(off('zhugeliang', 'spear', 75, 'rear')), f = at(off('zhangfei', 'spear', 75, 'front'));
  assert.ok(Math.abs(g.offs[0].f + 30) < .1 && Math.abs(g.offs[0].l - 10) < .1); assert.equal(postAt(g, 0), 'rear'); assert.equal(postAt(z, 0), 'rear'); assert.equal(postAt(f, 0), 'front'); assert.ok(f.offs[0].f >= 2.5 && f.offs[0].f <= 6); assert.ok(z.offs[0].f < -18);
});
test('선 그대로를 적었다가 읽으면 같은 자리에 선다. 이번에 나서지 않은 묶음은 그대로 남는다', () => {
  for (const [land, keep] of LANDS) for (const style of Object.keys(STYLES)) {
    const z = zoneOf(land, keep), who = [off('a', 'sword', 95), off('b', 'bow', 140, 'rear')], s = seatAll({ style }, who, z), p = cleanPlan(JSON.parse(JSON.stringify(toPlan(s, who)))), again = seatAll(p, who, z), why = `${land}${keep} ${style}`; assert.equal(again.fits, true, why);
    if (s.tight === 1) for (const [i, q] of again.squads.entries()) { const w = s.squads[i]; assert.ok(Math.hypot(q.f - w.f, q.z - w.z) < .8, `${why} ${i}: ${w.f.toFixed(1)},${w.z.toFixed(1)} → ${q.f.toFixed(1)},${q.z.toFixed(1)}`); assert.deepEqual([q.F, q.type, q.shape], [w.F, w.type, w.shape], why); }
  }
  const who = [off('guanyu', 'spear', 75)], p = toPlan(seatAll(HAND, who, zoneOf()), who, HAND); assert.ok(p.lanes[2] && p.lanes[1] === null); assert.deepEqual(p.lanes[0], HAND.lanes[0]);
});
test('끌어 옮기기: 겹치면 가장 가까운 빈자리로, 땅 밖으로는 나가지 않는다', () => {
  const z = zoneOf(), s = seatAll({ style: 'base' }, [off('a', 'sword', 100), off('b', 'bow', 100)], z), [q, ...rest] = s.squads, others = rest.map(boxOf); for (const [f, zz] of [[0, 0], [-10, 20], [-40, -30], [50, 90], [-300, -90], [rest[2].f, rest[2].z]]) { const p = freeSpot({ ...boxOf(q), f, z: zz }, others, z); assert.ok(p); assert.ok(p.f <= 0 && p.f >= q.depth - 83.01 && Math.abs(p.z) + p.h <= z.half + .01); assert.ok(!others.some(b => Math.abs(p.z - b.z) < p.h + b.h + 2 && p.f + 2 > b.f - b.d && b.f + 2 > p.f - p.d)); }
  assert.equal(freeSpot({ f: 0, d: 200, z: 0, h: 3, ride: false }, [], z), null);
});
test('뒤집기와 똑같이 세우기', () => {
  const who = [off('a', 'sword', 75), off('b', 'bow', 75)], z = zoneOf(), s = seatAll(HAND, who, z), f = seatAll(flip({ lanes: [HAND.lanes[0], { off: null, seats: Array(8).fill(null) }, null] }), who, z); assert.equal(f.squads.find(q => q.k === 1 && q.slot === 2).shape, 'ring'); assert.deepEqual(flip({ style: 'base' }), { style: 'base' }); assert.ok(s.fits && f.fits);
  const t = twin(HAND, 0); assert.deepEqual(t.lanes[1].seats, HAND.lanes[0].seats); assert.notEqual(t.lanes[1].seats[0], HAND.lanes[0].seats[0]);
});
test('저장에서 읽은 진: 모르는 값은 고치고, 읽을 수 없으면 없는 것으로 본다', () => {
  for (const x of [null, undefined, 5, 'x', {}, { style: 'nope' }, { style: 'constructor' }, { lanes: 3 }, { lanes: [] }, { lanes: [null, null, null] }, { lanes: [{ seats: 1 }] }]) assert.equal(cleanPlan(x), null); assert.deepEqual(cleanPlan({ style: 'wedge', x: 1 }), { style: 'wedge' });
  const p = cleanPlan({ lanes: [{ off: { f: 'a', l: 999, id: 'x' }, seats: [{ f: 30, l: NaN, kind: 'cav', row: 1e9, gap: 7, shape: 'x' }] }] }); assert.deepEqual(p.lanes[0], { off: { f: 0, l: 72, id: 'x' }, seats: [{ f: 0, l: 0, kind: null, row: 40, gap: 1, shape: 'rows' }, ...Array(7).fill(null)] }); assert.equal(seatAll(p, [off('x', 'sword', 200), off('y', 'bow', 200)], zoneOf()).fits, true);
});
test('활 뒤로: 앞은 막는 병종, 뒤는 활. 어떤 장수가 나서도 그렇다', () => { for (const t of KINDS) for (const men of [55, 75, 100]) { const L = squadsOf(men), s = styleSeats('bows', L, t).filter(Boolean), kinds = s.map(q => q.kind || t); assert.ok(kinds.includes('bow') && kinds.some(k => k !== 'bow'), t + men); const front = Math.min(...s.filter(q => (q.kind || t) !== 'bow').map(q => q.f)), back = Math.max(...s.filter(q => (q.kind || t) === 'bow').map(q => q.f)); assert.ok(back < front, t + men); } });
