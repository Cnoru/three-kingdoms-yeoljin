// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 무장기를 얼마나 자주 쓰나가 화면에서 어떻게 읽히는가: 한 판에 한 번, 함께 쉬는 셋, 전투를 통틀어 쓰는 기력(src/ui/hud-parts.js), 무엇을 어떻게 겨누나(src/game/control.js).   node --test test/uses.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import './dom.mjs';
const P = await import('../src/ui/hud-parts.js'), { aimOf } = await import('../src/game/control.js'), { SKILLS, SLOT, artOf } = await import('../src/data/skills.js'), { FLIES } = await import('../src/battle/moves.js'), { Round } = await import('../src/battle/round.js'), { OFFICER } = await import('../src/data/officers.js');

const off = (id, lv, more) => { const d = OFFICER[id]; return { id, name: d.name, str: d.str, lead: d.lead, int: d.int, troop: d.troop, habit: null, lv, skills: d.skills, arts: [1, 1, 1, lv >= 19 ? 1 : 0], hp: 900, hpMax: 900, items: [], target: null, ...more }; };
const bout = (id = 'guanyu', lv = 20, more) => { const r = new Round({ seed: 3, zone: { terrain: 'plain' }, sides: [[id], ['xiahoudun']].map((L, t) => ({ officers: L.map(x => off(x, lv, t ? {} : more)), troops: [100], plan: { style: 'base' }, tactic: null, ai: null, spirit: 0, edge: 0 })) }); return { r, o: r.off[0][0], foe: r.off[1][0] }; };
const fate = (r, o, i) => P.fateOf(o, P.slotOf(r, o, i));

test('무장기의 형편: 기력이 모자라면 차는 중이거나 이번 판에 이미 썼어도 "기력 부족"이 먼저다(다시 차지 않으므로). 안 배운 것과 이번 전투에 이미 쓴 R은 그대로 말한다', () => {
  const at = (mp, lack) => P.fateOf({ mp }, { lack, cost: 14 }); for (const l of ['cool', 'used', 'busy', 'seal', 'foe', 'mp', null]) assert.equal(at(13, l), 'dry', String(l)); assert.equal(at(13, 'none'), 'none'); assert.equal(at(13, 'spent'), 'spent');
  assert.deepEqual(['cool', 'used', 'busy', 'seal', 'foe', null].map(l => at(14, l)), ['cool', 'used', 'busy', 'seal', 'foe', 'ready']);
});
test('판이 시작되면 셋이 함께 빈 채로 차기 시작하고, 하나를 쓰면 그것만 도장이 찍히고 나머지는 처음부터 다시 찬다', () => {
  const { r, o } = bout(), t0 = P.trioOf(r, o); assert.equal(t0.st, 'rest'); assert.ok(t0.fill < .02 && t0.left > SLOT.first[0] - .2, `${t0.fill} ${t0.left}`); assert.deepEqual([0, 1, 2, 3].map(i => fate(r, o, i)), ['cool', 'cool', 'cool', 'cool']);
  o.fill.fill(1); assert.equal(P.trioOf(r, o).st, 'ready'); o.spent[0] = 1; o.fill[0] = o.fill[1] = o.fill[2] = 0; const t = P.trioOf(r, o); assert.equal(t.st, 'rest'); assert.deepEqual([0, 1, 2].map(i => P.openOf(r, o, i)), [false, true, true]); assert.equal(fate(r, o, 0), 'used');
  o.spent[1] = 1; o.fill[2] = .5; const h = P.trioOf(r, o); assert.ok(Math.abs(h.fill - .5) < 1e-9 && Math.abs(h.left - SLOT.cool[2] / 2) < .1, `남은 하나의 기다림을 말한다: ${h.fill} ${h.left}`); o.spent[2] = 1; assert.equal(P.trioOf(r, o).st, 'used');
});
test('기력으로 셋 가운데 하나도 쓸 수 없으면 묶음 전체가 "기력 부족"이고, 하나라도 쓸 수 있으면 그 하나의 형편을 말한다', () => {
  const { r, o } = bout(); o.fill.fill(1); o.mp = Math.min(...o.costs.slice(0, 3)) - 1; assert.equal(P.trioOf(r, o).st, 'dry'); assert.equal(P.timesOf(o), 0); const low = o.costs.indexOf(Math.min(...o.costs.slice(0, 3))); o.mp += 1; assert.equal(P.trioOf(r, o).st, 'ready'); assert.deepEqual([0, 1, 2].map(i => P.openOf(r, o, i)), [0, 1, 2].map(i => i === low)); o.spent[low] = 1; assert.equal(P.trioOf(r, o).st, 'used', '쓸 수 있던 하나를 이미 썼다');
});
test('기력 막대는 온 양에 견준 몫이고, 눈금으로 센 횟수는 정말로 쓸 수 있는 횟수와 하나 넘게 다르지 않다', () => {
  for (const [id, lv] of [['zhangfei', 1], ['zhangfei', 15], ['zhangfei', 30], ['zhugeliang', 1], ['zhugeliang', 30], ['guanyu', 19]]) {
    const { o } = bout(id, lv); assert.equal(P.mpOf(o), 1); assert.equal(P.fullOf(o), o.mpMax); const n = P.timesOf(o), c = o.costs.slice(0, 3); let mp = o.mp, real = 0; while (mp >= Math.min(...c)) { const i = real % 3, k = mp >= c[i] ? c[i] : Math.min(...c); mp -= k; real++; }
    assert.ok(n > 0 && Math.abs(n - real) <= 1, `${id} ${lv}: 눈금 ${n}, 실제 ${real}`); o.mp = o.mpMax / 2; assert.ok(Math.abs(P.mpOf(o) - .5) < 1e-9);
    const e = document.createElement('u'); P.notch(e, o); assert.ok(Math.abs(e.childNodes.length - (n - 1)) <= 1, `${id} ${lv}: 금 ${e.childNodes.length}, 횟수 ${n}`);
  }
});
test('판과 판 사이의 자료(엔진의 장수가 아닌 것)에서도 온 기력과 횟수를 읽는다', () => { const { o } = bout('zhangfei', 12), plain = off('zhangfei', 12, { mp: 30 }); assert.equal(P.fullOf(plain), o.mpMax); assert.equal(P.unitOf(plain), P.unitOf(o)); assert.ok(P.mpTip(plain).includes(`기력 30 / ${o.mpMax}`)); assert.ok(!/차오|쉬면/.test(P.mpTip(plain))); });
test('겨누는 법: 곧게 날아가는 것은 쪽으로, 바짝 붙어야 쓰는 것은 적장으로 겨눈다', () => {
  let fly = 0, near = 0; for (const id of Object.keys(SKILLS)) for (const n of [1, 2]) { const s = artOf(id, n)?.shape; if (s?.k !== 'foe') continue; if (FLIES[s.by]) { fly++; assert.equal(aimOf(s), 'ahead', id); assert.ok(s.w > 0 && s.range > 0, id); } else { near++; assert.equal(aimOf(s), 'foe', id); } } assert.ok(fly >= 10 && near >= 10, `${fly} ${near}`);
});
test('붙어야 쓰는 무장기를 멀리서 누르면 그에게 다가가는 동안 누구에게 가는지 쪽지가 뜨고, 다른 명령을 내리면 걷힌다', () => {
  const id = Object.keys(SKILLS).find(k => artOf(k).shape.k === 'foe' && artOf(k).shape.by === 'rush'), { r, o, foe } = bout('guanyu', 20, { skills: [id, ...OFFICER.guanyu.skills.slice(1)] }); r.command(0, { t: 'stop' }, 0); o.fill.fill(1); for (let i = 0; i < 3; i++) r.step(); o.fill.fill(1);
  assert.ok(r.cast(0, 0, foe.x, foe.z, 0)); assert.equal(o.cmd.t, 'skill'); const L = P.statesOf(o, r), c = L.find(q => String(q.k).startsWith('go')); assert.ok(c, '쪽지가 없음'); assert.match(c.name, /하후돈에게 다가가는 중/); assert.equal(o.mp, o.mpMax, '아직 쓰지 않았다'); r.command(0, { t: 'move', x: o.x - 5, z: o.z }, 0); assert.ok(!P.statesOf(o, r).some(q => String(q.k).startsWith('go')));
});
test('붙어야 쓰는 무장기가 아직 나가지 않는 까닭: 멀면 다가가는 중이고, 닿을 만큼 가까운데 적병이 사이에 서 있으면 가로막혔다고 말한다', () => {
  const id = Object.keys(SKILLS).find(k => artOf(k).shape.k === 'foe' && artOf(k).shape.by === 'rush'), { r, o, foe } = bout('guanyu', 20, { skills: [id, ...OFFICER.guanyu.skills.slice(1)] }); r.command(0, { t: 'stop' }, 0); for (let i = 0; i < 3; i++) r.step(); assert.equal(P.wayOf(r, o), null); o.fill.fill(1); r.cast(0, 0, foe.x, foe.z, 0);
  const w = P.wayOf(r, o); assert.ok(w.q === foe && !w.wall, '멀다'); const j = [...Array(r.n).keys()].find(i => r.team[i] === 1 && r.hp[i] > 0); foe.x = o.x + 4; foe.z = o.z; r.x[j] = o.x + 2; r.z[j] = o.z; assert.ok(P.wayOf(r, o).wall); assert.match(P.statesOf(o, r)[0].name, /병사가 하후돈 앞을 가로막음/);
  r.x[j] = o.x + 60; assert.ok(P.wayOf(r, o).wall, '잠깐은 말을 바꾸지 않는다'); r.tick += 20; assert.ok(!P.wayOf(r, o).wall); foe.out = true; assert.equal(P.wayOf(r, o), null, '쓰러졌으면 가는 길도 없다');
});
