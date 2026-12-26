// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 전투 실험장의 시험: 차림(src/game/lab.js)이 전투로 제대로 바뀌는지, 규칙(src/battle/lab.js)이 듣는지, 여느 전투는 그대로인지.
// 실행: node --test game/test/lab.test.mjs   (3초쯤)
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../src/game/lab.js';
import { runLab } from '../src/battle/auto.js';
import { Battle } from '../src/battle/battle.js';
import { sumTales } from '../src/battle/lab.js';
import { menAt } from '../src/data/growth.js';
import { kitOf } from '../src/data/kits.js';
import { OFFICER } from '../src/data/officers.js';

const off = (id, lv = 20, more = {}) => ({ id, lv, ...more }), mob = (troop, n, act = 'fight') => ({ troop, n, act }), O = (...l) => ({ kind: 'off', off: l }), M = (...l) => ({ kind: 'mob', mob: l });
const set = (a, b, more = {}) => L.tidy({ ...more, sides: [a, b] }), run = (v, seed = 5) => runLab(L.labSetup(v, seed));
// 한 판을 b.lab의 스위치를 바꿔 가며 직접 돌린다
function live(v, seed = 9) { const b = new Battle(L.labSetup(v, seed)); b.sides[0].human = false; b.choose(0, 0); b.choose(1, 0); const r = b.begin(); return { b, r, go: n => { for (let i = 0; i < n && !r.over; i++) { r.step(); r.ev.length = 0; } } }; }

describe('차림', () => {
  test('손대지 않은 장수는 게임의 그 레벨 장수와 같다', () => { for (const id of ['guanyu', 'zhugeliang', 'guanping']) for (const lv of [1, 20, 30]) { const a = L.offOf(off(id, lv)), b = L.plainOff(off(id, lv)); assert.deepEqual([a.str, a.lead, a.int, a.hpMax, a.troop, a.skills.join(), a.arts.join()], [b.str, b.lead, b.int, b.hpMax, b.troop, b.skills.join(), b.arts.join()], id + lv); assert.equal(L.menOf(off(id, lv)), menAt(lv)); assert.deepEqual([...a.skills], [...kitOf(id).skills]); } });
  test('고친 값이 장수에게 들어간다', () => { const v = set(O(off('lvbu', 20, { str: 140, hp: 900, cool: .2, cost: .5, duel: 2, area: [3, 1, 1, 1], arts: [2, 0, 0, 2], men: 30, troop: 'bow' })), M(mob('spear', 50))), o = L.offOf(v.sides[0].off[0]); assert.deepEqual([o.str, o.hpMax, o.areaK[0], o.coolK[0], o.costK[0], o.duelK[0], o.arts.join(), o.troop], [140, 900, 3, .2, .5, 2, '2,0,0,2', 'bow']); assert.equal(L.menOf(v.sides[0].off[0]), 30); assert.ok(L.tweaks(v).length >= 6); });
  test('한 장수가 두 편에 서지 않고, 엉뚱한 차림도 다듬어진다', () => { const v = set(O(off('lvbu')), O(off('lvbu'))); assert.notEqual(v.sides[1].off[0].id, 'lvbu'); const w = L.tidy({ sides: [{ off: [{ id: 'nobody' }] }, 7], land: 3, limit: 'x', runs: -4, free: 9 }); assert.ok(OFFICER[w.sides[0].off?.[0]?.id] || w.sides[0].mob?.length); assert.ok(L.LAND[w.land] && w.limit >= L.LIMIT.min && w.limit <= L.LIMIT.max && L.RUNS.includes(w.runs) && w.free.length === 2); assert.ok(run(w)); assert.ok(L.tidy(null) && L.tidy('안녕') && L.tidy({})); });
  test('글로 옮겼다가 똑같이 되살아난다', () => { const v = set(O(off('zhaoyun', 1, { men: 0 }), off('huangzhong', 25, { area: [1, 1, 1, 2] })), M(mob('cav', 120), mob('bow', 80, 'hold')), { land: 'hill', up: 1, level: 2, stay: true }), S = sumTales([run(v)]), text = L.report(v, S, 5), w = L.parse(text); assert.deepEqual(L.labSetup(w, 7), L.labSetup(v, 7)); assert.match(text, /조운 1/); assert.doesNotMatch(text, /등급|랭크/); for (const t of ['', '안녕', '{"land":oops}', '차림: {']) assert.equal(L.parse(t), null); });
  test('우리 편에 장수가 있어야 직접 싸운다', () => { assert.equal(L.playable(set(O(off('lvbu')), M(mob('spear', 50)))), true); assert.equal(L.playable(set(M(mob('sword', 50)), M(mob('spear', 50)))), false); });
});

describe('싸움', () => {
  const duo = set(O(off('xuchu')), O(off('zhangfei'), off('zhaoyun')));
  test('모든 싸움터에서 끝까지 싸운다', () => { for (const land of Object.keys(L.LAND)) { const q = run({ ...duo, land }); assert.ok([0, 1, -1].includes(q.winner) && q.sec > 5 && q.sec <= 126, land + ' ' + JSON.stringify([q.winner, q.sec])); assert.equal(q.off[1].length, 2); } });
  test('같은 씨앗이면 같은 결과', () => { assert.deepEqual(run(duo, 11), run(duo, 11)); });
  test('병사들끼리도, 장수 혼자서도 싸운다', () => { const a = run(set(M(mob('cav', 100)), M(mob('spear', 100)))); assert.ok(a.left[0] < 100 && a.left[1] < 100, JSON.stringify(a.left)); const b = run(set(O(off('lvbu', 20, { men: 0 })), M(mob('sword', 55)))); assert.ok(b.off[0][0].kills > 10, JSON.stringify(b.off[0])); });
  test('무장기의 성적이 남는다', () => { const S = sumTales([1, 2, 3].map(s => run(set(O(off('lvbu', 30)), M(mob('spear', 150))), s))); assert.equal(S.n, 3); assert.ok(S.skills.some(k => k.team === 0 && k.uses > 0 && k.fell > 3), JSON.stringify(S.skills)); assert.ok(Math.abs(S.win[0] + S.win[1]) <= 1.0001); });
  test('범위를 넓히면 더 많이 쓰러진다', () => { const f = k => { const S = sumTales([1, 2, 3, 4].map(s => run(set(O(off('guanyu', 12, { area: [k, k, k, k] })), M(mob('spear', 150, 'still')), { limit: 60 }), s))), q = S.skills.filter(x => x.team === 0 && x.fell > 0); return q.reduce((a, x) => a + x.fell * x.uses, 0) / Math.max(1e-6, q.reduce((a, x) => a + x.uses, 0)); }; const a = f(.6), b = f(1.8); assert.ok(b > a * 1.3, `${a.toFixed(1)} → ${b.toFixed(1)}`); });
});

describe('규칙', () => {
  const pair = set(O(off('lvbu')), O(off('guanyu')));
  test('가만히 서 있기: 때리지도 걷지도 않고, 풀면 다시 싸운다', () => { const { b, r, go } = live(pair); go(300); b.lab.still[1] = true; go(1); const m = r.men(0), x = r.off[1][0].x; go(300); assert.equal(r.men(0), m); assert.ok(r.off[1][0].out || Math.abs(r.off[1][0].x - x) < 8, String(r.off[1][0].x - x)); b.lab.still[1] = false; go(900); assert.ok(r.men(0) < m || r.over); });
  test('다치지 않음: 체력이 줄지 않는다', () => { const { b, r, go } = live(pair); b.lab.safe[0] = b.lab.safe[1] = true; go(900); for (const t of [0, 1]) assert.equal(r.off[t][0].hp, r.off[t][0].hpMax); });
  test('기다림 없음: 무장기를 훨씬 자주 쓴다', () => { const n = on => { const { b, r, go } = live(set(O(off('guanyu', 30)), M(mob('spear', 200, 'still')))); b.lab.free[0] = on; b.lab.stay = true; go(900); return r.skillLog.filter(q => q.team === 0).length; }; const a = n(false), c = n(true); assert.ok(c > a * 1.8 && c >= 4, `${a} → ${c}`); });
  test('아무도 달아나지 않음: 체력이 바닥나도 달아나지 않는다', () => { const { b, r, go } = live(set(O(off('lvbu', 30)), O(off('mizhu', 1)))); b.lab.stay = true; go(1500); assert.ok(r.off.flat().every(o => !o.flee), '달아난 장수가 있음'); });
  test('시간을 줄이면 그때 끝난다', () => { const q = run(set(O(off('huangzhong')), M(mob('sword', 100, 'still')), { limit: 30, still: [true, true] })); assert.equal(q.how, 'time'); assert.ok(Math.abs(q.sec - 30) < 1, String(q.sec)); });
});
