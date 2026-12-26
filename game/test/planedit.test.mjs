// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 진을 고치는 셈(src/ui/planedit.js): 옮기고 넓히고 바꾸고 되돌려도 부대가 겹치거나 땅 밖으로 나가지 않는다.   node --test test/planedit.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Edit, keyOf, OFF, square, shapeOf } from '../src/ui/planedit.js';
import { zoneOf, STYLES, KINDS, cleanPlan, seatAll } from '../src/battle/plan.js';

const off = (id, troop, men, post = 'front') => ({ id, troop, men, post }), LANDS = [['plain', false], ['street', false], ['gate', false], ['gate', true]];
const ok = (E, why) => {
  const { placed: P, zone } = E; assert.ok(P.fits, why + ' 다 서지 못함');
  for (const q of P.squads) { assert.ok(Math.abs(q.z) + q.half <= zone.half + .11, why + ' 옆으로 나감'); assert.ok(q.f <= .06 && P.front - q.f + q.depth <= zone.back + .11, why + ' 앞뒤로 나감'); }
  for (const [i, a] of P.squads.entries()) for (const b of P.squads.slice(i + 1)) assert.ok(!(Math.abs(a.z - b.z) < a.half + b.half + 1.2 && a.f + 1.2 * P.tight > b.f - b.depth && b.f + 1.2 * P.tight > a.f - a.depth), why + ` 겹침 ${keyOf(a)} ${keyOf(b)}`);
};
const pose = E => JSON.stringify([E.placed.squads.map(q => [keyOf(q), q.kind, q.shape, q.F, Math.round(q.f * 10), Math.round(q.z * 10)]), E.placed.offs.map(o => o && [Math.round(o.f * 10), Math.round(o.z * 10)])]);

test('부대를 옮기면 놓은 데에 서고, 다른 부대는 그대로 있다. 되돌리면 처음과 똑같다', () => {
  const E = new Edit({ who: [off('a', 'sword', 100), off('b', 'bow', 100)], zone: zoneOf() }), at0 = pose(E), q = E.placed.squads[0], k = keyOf(q), rest = E.placed.squads.slice(1).map(q => [keyOf(q), q.f, q.z]);
  assert.equal(E.move(new Set([k]), -45, 0), true); const p = E.by.get(k); assert.ok(Math.abs(p.f - (q.f - 45)) < .11 && Math.abs(p.z - q.z) < .11); for (const [key, f, z] of rest) { const r = E.by.get(key); assert.ok(Math.abs(r.f - f) < .11 && Math.abs(r.z - z) < .11, '옆 부대가 움직임'); } ok(E, '옮김');
  assert.equal(E.undo(), true); assert.equal(pose(E), at0); assert.equal(E.undo(), false); assert.equal(E.redo(), true); assert.ok(Math.abs(E.by.get(k).f - p.f) < .11); assert.equal(E.reset(), true); assert.equal(pose(E), at0); assert.ok(E.fresh);
});
test('여럿을 함께 옮기면 서로의 모양이 그대로다. 땅의 끝에서도 찌그러지지 않는다', () => {
  const E = new Edit({ who: [off('a', 'sword', 100), off('b', 'bow', 100)], zone: zoneOf() }), all = E.keys(q => q.k === 0), L = () => E.placed.squads.filter(q => q.k === 0), gap = () => { const [a, ...b] = L(); return b.map(q => [q.f - a.f, q.z - a.z]); }, was = gap();
  assert.equal(E.move(all, -60, -30), true); gap().forEach((g, i) => { assert.ok(Math.abs(g[0] - was[i][0]) < .21 && Math.abs(g[1] - was[i][1]) < .21, '모양이 바뀜'); }); ok(E, '함께 옮김');
});
test('손잡이로 넓혀도 맞은편 끝은 그대로 있고, 끄는 동안의 일은 되돌리기 한 번이다', () => {
  const E = new Edit({ who: [off('a', 'sword', 25)], zone: zoneOf() }), q = E.placed.squads[0], k = keyOf(q), top = q.z - q.half, at0 = pose(E); E.hold(); for (const F of [8, 9, 12, 10]) assert.notEqual(E.widen(k, 1, F), null); assert.equal(E.release(), true);
  const p = E.by.get(k); assert.equal(p.F, 10); assert.ok(Math.abs(p.z - p.half - top) < .11, '맞은편 끝이 움직임'); assert.equal(E.back.length, 1); E.undo(); assert.equal(pose(E), at0);
});
test('병종, 대열, 간격, 한 줄의 사람 수', () => {
  const E = new Edit({ who: [off('a', 'sword', 100), off('b', 'bow', 130)], zone: zoneOf() }), k = new Set([keyOf(E.placed.squads[1])]), one = () => E.by.get([...k][0]);
  assert.equal(E.setKind(k, 'bow'), true); assert.equal(one().kind, 'bow'); assert.equal(E.plan.lanes[0].seats[0].kind, 'sword', '섞이면 제 병종도 적음'); assert.equal(E.setKind(k, 'bow'), false); assert.equal(E.setKind(k, 'sword'), true); assert.equal(E.plan.lanes[0].seats[0].kind, null, '모두 제 병종이면 적지 않음');
  for (const s of ['ring', 'wedge', 'box', 'rows']) { assert.equal(E.setShape(k, s), true, s); assert.equal(shapeOf(one()), s); ok(E, s); } assert.equal(E.setRow(k, 1), true); assert.equal(one().F, 10); assert.equal(E.setGap(k, 2), true); assert.equal(one().seat.gap, 2); ok(E, '간격');
  E.setShape(k, 'ring'); assert.equal(E.setRow(k, 1), false, '둥근 대열은 줄이 없음'); const n = E.count(); assert.equal(n.sword + n.bow, 230); assert.equal(n.ride, 30);
});
test('혼자일 때의 진을 고쳐도 둘일 때의 모양은 그대로다', () => {
  const E = new Edit({ who: [off('a', 'sword', 100), off('b', 'bow', 100)], zone: zoneOf(), plan: { style: 'wings' } }), two = pose(E); E.solo = true; E.look(); assert.equal(E.placed.offs.length, 1); assert.equal(E.move(new Set([0]), -20, 5), true); ok(E, '혼자'); assert.equal(E.style('line'), true); assert.ok(E.plan.lanes[0] && E.plan.lanes[1] && E.plan.lanes[2]);
  const lone = pose(E); E.solo = false; E.look(); assert.equal(pose(E), two); assert.equal(E.flip(), true); assert.ok(E.twin(0)); E.solo = true; E.look(); assert.notEqual(pose(E), two); E.undo(); E.undo(); assert.equal(pose(E), lone);
});
test('장수를 옮기고, 앞이나 뒤로 돌려보내고, 알아서 서게 한다', () => {
  const E = new Edit({ who: [off('a', 'sword', 100), off('b', 'bow', 100)], zone: zoneOf() }), f0 = E.placed.offs[0].f; assert.equal(E.moveOff(0, -70, -20), true); assert.ok(E.placed.offs[0].own && Math.abs(E.placed.offs[0].f + 70) < .11); assert.equal(E.post(0, 'rear'), true); assert.ok(!E.placed.offs[0].own && E.placed.offs[0].f < f0 - 5); E.moveOff(0, -80, 0); assert.equal(E.auto(new Set([OFF])), true); assert.ok(!E.placed.offs[0].own);
});
test('다른 부대와 자리를 맞바꾼다. 크기가 달라도 나란한 둘은 제 폭 안에서 바뀌고, 다른 부대는 그대로 있다', () => {
  const E = new Edit({ who: [off('a', 'sword', 100), off('b', 'bow', 100)], zone: zoneOf() }), at0 = pose(E), at = k => { const q = E.by.get(k); return [Math.round(q.f * 10), Math.round(q.z * 10)]; }, a0 = at(0), b0 = at(9), others = () => E.placed.squads.filter(q => ![0, 9].includes(keyOf(q))).map(q => [q.f, q.z]), was = others();
  assert.equal(E.swap(0, 9), true); ok(E, '맞바꿈'); for (const [k, w] of [[0, b0], [9, a0]]) assert.ok(Math.hypot(at(k)[0] - w[0], at(k)[1] - w[1]) < 13, '서로의 자리에 섬'); others().forEach((o, i) => assert.ok(Math.hypot(o[0] - was[i][0], o[1] - was[i][1]) < .5, '다른 부대는 그대로')); assert.equal(E.back.length, 1); assert.equal(E.swap(0, 9), true); for (const [k, w] of [[0, a0], [9, b0]]) assert.ok(Math.hypot(at(k)[0] - w[0], at(k)[1] - w[1]) < 2, '두 번 바꾸면 제자리'); E.undo(); E.undo(); assert.equal(pose(E), at0); assert.equal(E.swap(0, 0), false);
  const P = (f, z) => ({ f, z }); E.line(new Set([0]), P(-40, -34), P(-40, -14)); E.line(new Set([1]), P(-40, -11), P(-40, 30)); const [p, q] = [E.by.get(0), E.by.get(1)], top = p.z - p.half, low = q.z + q.half; assert.ok(p.F < q.F); assert.equal(E.swap(0, 1), true); assert.ok(Math.abs(E.by.get(1).z - E.by.get(1).half - top) < .11 && Math.abs(E.by.get(0).z + E.by.get(0).half - low) < .11, '둘이 차지한 폭은 그대로'); ok(E, '크기가 다름');
  for (const [land, keep, men] of [['plain', false, 200], ['gate', true, 150], ['street', false, 150]]) { const F = new Edit({ who: [off('a', 'sword', men), off('b', 'bow', men)], zone: zoneOf(land, keep) }), foot = F.placed.squads.filter(q => !q.ride), start = pose(F); let no = 0; for (const [i, x] of foot.entries()) for (const y of foot.slice(i + 1)) { const r = F.swap(keyOf(x), keyOf(y)); if (r === null) no++; else ok(F, `${land} ${keyOf(x)} ${keyOf(y)}`); F.reset(); } assert.equal(pose(F), start); assert.equal(no, 0, `${land}: 꽉 찬 땅에서도 걷는 부대끼리는 바뀜`); }
});
test('줄을 그으면 앞줄이 그 위에 서고, 줄의 길이가 앞줄의 너비가 된다', () => {
  const E = new Edit({ who: [off('a', 'sword', 100), off('b', 'bow', 100)], zone: zoneOf() }), at0 = pose(E), k = new Set([1]), P = (f, z) => ({ f, z }); assert.equal(E.line(k, P(-30, -30), P(-30, -6)), true); const q = E.by.get(1); assert.equal(q.F, 11, '24m면 열한 명'); assert.ok(Math.abs(q.f + 30) < .11 && Math.abs(q.z + 18) < .11 && q.half <= 12.01); ok(E, '한 부대');
  assert.equal(E.back.length, 1); E.undo(); assert.equal(pose(E), at0); E.line(k, P(-30, -6), P(-30, -30)); const there = pose(E); E.undo(); E.line(k, P(-30, -30), P(-30, -6)); assert.equal(pose(E), there, '어느 쪽에서 그어도 같음'); E.undo();
  assert.equal(E.line(k, P(-60, -35), P(-60, 35)), true); assert.equal(E.by.get(1).ranks, 1, '길게 그으면 한 줄'); ok(E, '한 줄로');
});
test('여럿이면 위아래 차례대로 나란히 나누어 서고, 짧은 줄에서는 겹겹이 선다', () => {
  const who = [off('a', 'sword', 100), off('b', 'bow', 100)], E = new Edit({ who, zone: zoneOf() }), all = E.keys(q => q.k === 0), mine = () => E.placed.squads.filter(q => q.k === 0), byZ = L => [...L].sort((p, q) => (Math.abs(p.z - q.z) > .2 ? p.z - q.z : q.f - p.f)).map(q => q.slot).join(''), P = (f, z) => ({ f, z }), order = byZ(mine());
  assert.equal(E.line(all, P(-50, -30), P(-50, 30)), true); assert.equal(byZ(mine()), order, '위아래의 차례 그대로'); for (const q of mine()) { assert.ok(Math.abs(q.f + 50) < .11, '모두 줄 위에'); assert.ok(q.z - q.half >= -30.1 && q.z + q.half <= 30.1); } assert.equal(new Set(mine().map(q => q.F)).size, 1); ok(E, '나란히');
  assert.equal(E.line(all, P(-20, 0), P(-20, 14)), true); assert.ok(mine().every(q => q.z - q.half >= -.1 && q.z + q.half <= 14.1), '줄의 너비 안에'); assert.equal(new Set(mine().map(q => Math.round(q.f))).size, 4, '네 겹'); assert.ok(Math.abs(Math.max(...mine().map(q => q.f)) + 20) < .11, '첫 겹은 줄 위에'); ok(E, '겹겹이');
  E.reset(); assert.equal(E.line(all, P(-75, 0), P(-75, 14)), true); ok(E, '뒤가 모자라면 앞으로'); assert.equal(new Set(mine().map(q => Math.round(q.f))).size, 4);
  E.reset(); const slope = z => -40 - (z + 30) / 3; assert.equal(E.line(all, P(slope(-30), -30), P(slope(30), 30)), true); for (const q of mine()) assert.ok(Math.abs(q.f - slope(q.z)) < .2, '비스듬한 줄 위에'); ok(E, '비스듬히');
  E.reset(); const F0 = mine().map(q => q.F).join(); assert.equal(E.line(all, P(-20, 10), P(-80, 10)), true); assert.equal(mine().map(q => q.F).join(), F0, '앞뒤로 그으면 폭은 그대로'); const L = mine().sort((p, q) => q.f - p.f); assert.ok(Math.abs(L[0].f + 20) < .11); assert.ok(Math.abs(L[3].f - L[3].depth + 80) < .4, '줄의 끝까지'); assert.ok(L.every(q => Math.abs(q.z - 10) < .11)); ok(E, '앞뒤로');
});
test('쐐기와 둥근 대열은 그 모습 그대로 줄 위에 선다. 미리 보기는 아무것도 바꾸지 않는다', () => {
  const E = new Edit({ who: [off('a', 'sword', 130), off('b', 'bow', 100)], zone: zoneOf(), plan: { style: 'wings' } }), P = (f, z) => ({ f, z }); E.setShape(new Set([0]), 'wedge'); E.setShape(new Set([1]), 'ring'); const at0 = pose(E), n = E.back.length, k = new Set([0, 1, 2, 4]), A = P(-45, -32), B = P(-38, 30), see = E.ahead(() => E.line(k, A, B)); assert.ok(see); assert.equal(pose(E), at0); assert.equal(E.back.length, n);
  assert.equal(E.line(k, A, B), true); assert.equal(E.by.get(0).shape, 'wedge'); assert.equal(E.by.get(1).shape, 'ring'); assert.deepEqual(see.squads.map(q => [q.f, q.z, q.F]), E.placed.squads.map(q => [q.f, q.z, q.F]), '미리 본 그대로 섬'); ok(E, '섞인 대열');
  assert.equal(E.line(new Set(), A, B), false);
});
test('마구 고쳐도 언제나 서로 겹치지 않고, 적은 진은 그대로 다시 읽힌다', () => {
  let s = 12345; const R = n => { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((s ^ s >>> 13) >>> 0) % n; };
  for (const [land, keep] of LANDS) for (const [a, b] of [[55, 0], [55, 80], [150, 100], [200, 200]]) for (const style of Object.keys(STYLES)) {
    const E = new Edit({ who: [off('a', KINDS[R(3)], a), b ? off('b', KINDS[R(3)], b, 'rear') : null], zone: zoneOf(land, keep), plan: { style } }), why0 = `${land}${keep ? ' 지킴' : ''} ${style} ${a}+${b}`; let none = 0;
    for (let i = 0; i < 14; i++) {
      const L = E.placed.squads, k = new Set(Array.from({ length: 1 + R(3) }, () => keyOf(L[R(L.length)]))), what = R(13), why = `${why0} ${i}번째 일 ${what}`;
      const r = what === 0 ? E.move(k, R(120) - 60, R(60) - 30) : what === 1 ? E.setKind(k, KINDS[R(3)]) : what === 2 ? E.setShape(k, ['rows', 'box', 'wedge', 'ring'][R(4)]) : what === 3 ? E.setGap(k, R(3)) : what === 4 ? E.setRow(k, R(9) - 4) : what === 5 ? E.flip() : what === 6 ? E.auto(k) : what === 7 ? E.moveOff(0, -R(60), R(40) - 20) : what > 10 ? E.swap(...[...k, 0, 1].slice(0, 2)) : what > 8 ? E.line(k, { f: 10 - R(130), z: R(80) - 40 }, { f: 10 - R(130), z: R(80) - 40 }) : (E.hold(), E.widen([...k][0], R(2) * 2 - 1, 1 + R(14)), E.release());
      if (r === null) none++; ok(E, why); if (E.plan.lanes) { assert.deepEqual(cleanPlan(JSON.parse(JSON.stringify(E.plan))), E.plan, why + ' 다시 읽으면 달라짐'); assert.equal(JSON.stringify(seatAll(E.plan, E.who, E.zone).squads.map(q => [q.f, q.z, q.F])), JSON.stringify(E.placed.squads.map(q => [q.f, q.z, q.F]))); }
    }
    const end = pose(E); while (E.undo()); while (E.redo()); assert.equal(pose(E), end, why0 + ' 되돌렸다 다시 하면 달라짐'); assert.ok(none < 10, why0 + ' 자꾸 자리가 모자람 ' + none);
  }
});
test('네모는 폭과 깊이가 비슷하다', () => { const E = new Edit({ who: [off('a', 'sword', 200)], zone: zoneOf() }); for (const q of E.placed.squads) { const F = square(q), w = (F - 1) * q.fs, d = (Math.ceil(q.n / F) - 1) * q.rs; assert.ok(Math.abs(w - d) < 5.2, `${F} ${w} ${d}`); } });
test('이어서 넓혔다가 도로 좁히면 비켜섰던 부대도 제자리로 돌아온다', () => {
  const E = new Edit({ who: [off('a', 'sword', 150), off('b', 'spear', 130)], zone: zoneOf(), plan: { style: 'base' } }), was = pose(E), k = new Set([2]); for (let i = 0; i < 6; i++) assert.equal(E.setRow(k, 1, 'row2'), true); assert.notEqual(pose(E), was); assert.equal(E.placed.squads.find(q => keyOf(q) === 2).F, 13);
  for (let i = 0; i < 6; i++) assert.equal(E.setRow(k, -1, 'row2'), true); assert.equal(pose(E), was); assert.equal(E.undo(), true); assert.equal(pose(E), was); assert.equal(E.undo(), false, '굴린 것은 되돌리기 한 번');
});
test('부대 하나의 대열을 바꿔도 둘레의 부대는 되도록 제자리에 있다', () => {
  for (const [a, b] of [[100, 100], [150, 130]]) for (const style of Object.keys(STYLES)) for (const s of ['wedge', 'ring', 'box']) for (let k = 0; k < 13; k++) {
    const E = new Edit({ who: [off('a', 'sword', a), off('b', 'spear', b)], zone: zoneOf(), plan: { style } }), old = new Map(E.placed.squads.map(q => [keyOf(q), { f: q.f, z: q.z }])); if (!old.has(k) || !E.setShape(new Set([k]), s)) continue;
    const way = E.placed.squads.reduce((n, q) => n + (keyOf(q) === k ? 0 : Math.hypot(q.f - old.get(keyOf(q)).f, q.z - old.get(keyOf(q)).z)), 0); assert.ok(way < 45, `${a}+${b} ${style}에서 ${k}번 부대를 ${s}로: 다른 부대가 모두 ${way.toFixed(0)}m 움직임`);
  }
});
