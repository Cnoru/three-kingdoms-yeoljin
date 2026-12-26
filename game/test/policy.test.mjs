// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 자치 지침(world/policy.js). 실행: node --test game/test/policy.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { World, T } from '../src/world/world.js'; import { POLICY } from '../src/data/world.js'; import { castlesOf, isFront, reach, NEAR } from '../src/world/map.js';
import { readyIn, send } from '../src/world/march.js'; import { takeCastle } from '../src/world/war.js'; import { suggestFor } from '../src/world/january.js'; import { statsOf } from '../src/world/people.js';

const make = (lord = 'cao', o = {}) => World.create({ map: 'wide', lord, seed: 5, difficulty: 1, ...o });
// 다음 1월까지. 컴퓨터 군주는 재워 둔다
const newYear = w => { w.s.ai = {}; for (let k = 0; k < 800 && w.s.phase !== 'january'; k++) { if (w.s.phase === 'battle') { w.applyBattle(w.s.pending, w.quickBattle(w.s.pending)); continue; } while (w.s.phase === 'captives') w.decideCaptive(w.s.captives[0], 'release'); w.advance(1); } assert.equal(w.s.phase, 'january'); };
const jobs = (w, c) => readyIn(w.s, c).map(id => w.s.officers[id].job?.job ?? null), count = (w, c, j) => jobs(w, c).filter(x => x === j).length;
const rich = (w, n = 4) => castlesOf(w.s, w.s.player).filter(c => readyIn(w.s, c).length >= n);

test('지침은 네 가지이고, 처음에는 없으며, 우리 성에만 내린다', () => {
  assert.deepEqual(POLICY, { even: '고루', farm: '개발', men: '징병', find: '수색' });
  for (const difficulty of [0, 1, 2]) {
    const w = make('cao', { difficulty }), mine = castlesOf(w.s, 'cao'), foe = castlesOf(w.s, 'sun')[0]; for (const c of mine) assert.equal(w.policyOf(c), null);
    assert.deepEqual(w.setPolicy(mine[0], 'farm'), { ok: true, why: '' }); assert.equal(w.policyOf(mine[0]), 'farm'); assert.equal(w.setPolicy(mine[0], 'rest').ok, false); assert.equal(w.setPolicy(mine[0], 'constructor').ok, false); assert.equal(w.policyOf(mine[0]), 'farm');
    const r = w.setPolicy(foe, 'farm'); assert.equal(r.ok, false); assert.ok(r.why); assert.equal(w.policyOf(foe), null); assert.ok(w.setPolicy(mine[0], null).ok); assert.equal(w.policyOf(mine[0]), null); assert.ok(!('pol' in w.s.castles[mine[0]]));
  }
});
test('지침을 내린 성은 1월이 되면 장수들이 이미 일을 맡고 있고, 나머지 성은 비어 있다', () => {
  const w = make(); w.finishJanuary(); const l = rich(w, 3), a = l[0], b = l[1]; w.setPolicy(a, 'even'); assert.ok(jobs(w, a).every(x => x === null), '1월이 아니면 일은 다음 1월에 나눈다'); newYear(w);
  assert.ok(readyIn(w.s, a).length); assert.ok(jobs(w, a).every(Boolean)); assert.ok(jobs(w, b).every(x => x === null));
  // 고루는 형편대로 나누는 것과 같다
  const want = suggestFor(w, a); for (const x of want) assert.deepEqual(w.s.officers[x.officer].job, { job: x.job, target: x.target });
});
test('개발은 농사와 성벽, 징병은 병사와 훈련, 수색은 사람 찾기부터 채운다', () => {
  const w = make(), c = rich(w, 4)[0], s = w.s, k = readyIn(s, c).length; s.castles[c].gold = 4000; s.castles[c].troops = 0; s.castles[c].wall = 40; s.castles[c].farm = 100;
  w.setPolicy(c, 'farm'); assert.ok(count(w, c, 'farm') >= 2, jobs(w, c).join()); assert.equal(count(w, c, 'wall'), 1); const best = readyIn(s, c).map(id => statsOf(s, id).pol).sort((x, y) => y - x)[0]; assert.ok(readyIn(s, c).some(id => s.officers[id].job.job === 'farm' && statsOf(s, id).pol === best));
  w.setPolicy(c, 'men'); assert.ok(count(w, c, 'recruit') >= 1); assert.equal(count(w, c, 'recruit') + count(w, c, 'train') + count(w, c, 'persuade'), k); assert.equal(count(w, c, 'farm') + count(w, c, 'search') + count(w, c, 'wall'), 0);
  w.setPolicy(c, 'find'); assert.equal(count(w, c, 'search'), Math.min(3, Math.ceil(k / 2)));
  s.castles[c].troops = 9999; w.setPolicy(c, 'men'); assert.equal(count(w, c, 'recruit'), 0, '더 둘 자리가 없으면 모두 훈련한다');
});
test('1월에 내리면 곧바로 나누고, 같은 지침을 다시 내리면 손으로 바꾼 일도 다시 정한다. 거두면 맡은 일은 그대로다', () => {
  const w = make(), c = rich(w, 3)[0]; w.setPolicy(c, 'men'); const id = readyIn(w.s, c)[0], was = JSON.stringify(readyIn(w.s, c).map(x => w.s.officers[x].job));
  assert.ok(w.assign(id, 'search', c).ok); assert.equal(w.s.officers[id].job.job, 'search'); assert.equal(w.policyOf(c), 'men'); w.setPolicy(c, 'men'); assert.equal(JSON.stringify(readyIn(w.s, c).map(x => w.s.officers[x].job)), was);
  w.setPolicy(c, null); assert.equal(JSON.stringify(readyIn(w.s, c).map(x => w.s.officers[x].job)), was);
  // 손으로 비워 둔 장수도 1월을 마칠 때는 지침을 따른다
  w.setPolicy(c, 'men'); for (const x of readyIn(w.s, c)) w.assign(x, null, c); w.finishJanuary(); assert.ok(w.s.report.filter(r => r.castle === c).every(r => ['recruit', 'train', 'persuade', 'leave'].includes(r.job)), JSON.stringify(w.s.report.filter(r => r.castle === c).map(r => r.job)));
});
test('후방의 성 모두에 한 번에 내리고, 바뀐 성을 돌려준다', () => {
  const w = make(), rear = castlesOf(w.s, 'cao').filter(c => !isFront(w.s, c)), front = castlesOf(w.s, 'cao').filter(c => isFront(w.s, c)); assert.ok(rear.length > 1 && front.length > 1);
  w.setPolicy(rear[0], 'farm'); assert.deepEqual(w.policyAll('farm').sort(), rear.slice(1).sort()); for (const c of rear) assert.equal(w.policyOf(c), 'farm'); for (const c of front) assert.equal(w.policyOf(c), null); assert.deepEqual(w.policyAll('farm'), []);
  assert.deepEqual(w.policyAll(null).sort(), [...rear].sort()); for (const c of rear) assert.equal(w.policyOf(c), null);
});
test('직접 정할 성이 앞에 온다', () => {
  const w = make(), l = castlesOf(w.s, 'cao'); for (const c of l.slice(0, 3)) w.setPolicy(c, 'even'); const J = w.january(); assert.deepEqual(J.map(x => x.castle), [...l.slice(3), ...l.slice(0, 3)]); assert.ok(J.every(x => Array.isArray(x.officers) && x.list.length === 6));
});
test('새로 얻은 성은 가장 가까운 우리 성의 지침을 따르고, 빼앗긴 성의 지침은 사라진다', () => {
  const w = make(); w.finishJanuary(); const s = w.s; s.ai = {}; const from = castlesOf(s, 'cao').find(c => readyIn(s, c).length > 2 && NEAR[c].some(n => s.castles[n.id].f !== 'cao')), to = NEAR[from].filter(n => s.castles[n.id].f !== 'cao')[0].id, near = reach(to).find(x => x.id !== to && s.castles[x.id].f === 'cao').id;
  for (const c of castlesOf(s, 'cao')) w.setPolicy(c, c === near ? 'find' : 'farm'); const a = send(w, { f: 'cao', from, to, officers: readyIn(s, from).slice(0, 2), troops: 100, kind: 'attack' }); takeCastle(w, to, a); assert.equal(s.castles[to].f, 'cao'); assert.equal(w.policyOf(to), 'find');
  const old = s.castles[to].was, back = castlesOf(s, old).find(c => readyIn(s, c).length > 1), b = send(w, { f: old, from: back, to, officers: readyIn(s, back).slice(0, 1), troops: 50, kind: 'attack' }); takeCastle(w, to, b); assert.equal(s.castles[to].f, old); assert.ok(!('pol' in s.castles[to]));
});
test('저장했다가 불러와도 그대로이고, 두 해를 지내도 말썽이 없다', () => {
  for (const [map, lord] of [['wide', 'cao'], ['small', 'liu'], ['y190', 'yuan']]) {
    const w = World.create({ map, lord, seed: 3, difficulty: 2 }), keys = Object.keys(POLICY); castlesOf(w.s, lord).forEach((c, k) => w.setPolicy(c, keys[k % 4])); const v = World.load(w.save()); for (const c of castlesOf(w.s, lord)) assert.equal(v.policyOf(c), w.policyOf(c));
    for (let y = 0; y < 2; y++) { v.finishJanuary(); for (let k = 0; k < 1200 && v.s.phase !== 'january' && !['won', 'lost'].includes(v.s.phase); k++) { if (v.s.phase === 'battle') { v.applyBattle(v.s.pending, v.quickBattle(v.s.pending)); continue; } if (v.s.phase === 'captives') { v.decideCaptive(v.s.captives[0], 'release'); continue; } if (v.plea?.()) v.answerPlea(false); v.advance(1); } if (v.s.phase !== 'january') break; for (const c of castlesOf(v.s, lord)) if (v.policyOf(c)) assert.ok(readyIn(v.s, c).every(id => v.s.officers[id].job), c); }
  }
});
test('지침대로 두 해를 두어도 손으로 형편대로 나눈 것과 같다(고루)', () => {
  const a = make('cao', { seed: 9 }), b = make('cao', { seed: 9 }); for (const c of castlesOf(a.s, 'cao')) a.setPolicy(c, 'even'); b.applySuggest(); a.finishJanuary(); b.finishJanuary();
  const strip = s => JSON.stringify({ ...s, castles: Object.fromEntries(Object.entries(s.castles).map(([k, { pol, ...c }]) => [k, c])) }); assert.equal(strip(a.s), strip(b.s));
});
