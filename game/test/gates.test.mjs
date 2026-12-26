// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 관문(world/gates.js, world/map.js). 실행: node --test game/test/gates.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { World, T } from '../src/world/world.js'; import { useWorld, CASTLES, CASTLE, FACTIONS } from '../src/data/world.js';
import * as M from '../src/world/map.js'; import { readyIn, send, capOf, turnBack, armyOf } from '../src/world/march.js'; import { setupOf } from '../src/world/war.js'; import { rosterOf } from '../src/world/people.js'; import { playGame } from '../src/world/autoplay.js';

// 동탁으로 연 190년. 다른 군주는 재워 두고 길을 비운다. 호로관(horo)은 낙양, 진류, 허창 사이에 있다
const G = 'horo', make = (lord = 'dong', o = {}) => World.create({ map: 'y190', lord, seed: 3, difficulty: 1, ...o });
const calm = (lord, o) => { const w = make(lord, o); w.finishJanuary(); w.s.ai = {}; w.s.armies = []; for (const g of M.GATES) Object.assign(w.s.castles[g], { f: null, officers: [], troops: 0 }); for (const x of rosterOf(w.s)) { const q = w.s.officers[x]; if (q.state === 'march' || (q.state === 'ok' && q.at && CASTLE[q.at].gate)) { q.state = 'ok'; q.army = null; const home = M.castlesOf(w.s, q.f)[0]; q.at = home; if (!w.s.castles[home].officers.includes(x)) w.s.castles[home].officers.push(x); } } return w; };
const run = (w, days = 90, stop = () => false) => { const ev = []; for (let k = 0; k < days && w.s.phase === 'flow' && !stop(ev); k++) ev.push(...w.advance(1)); return ev; };
const some = (w, c, n) => readyIn(w.s, c).filter(x => !Object.values(LORDS(w)).includes(x)).slice(0, n), LORDS = w => Object.fromEntries(Object.keys(FACTIONS).map(f => [f, FACTIONS[f].lord]));
// n명을 관문에 앉힌다
const seat = (w, f, from, n, troops = 200, g = G) => { const s = w.s, c = s.castles[g], ids = some(w, from, n); assert.equal(ids.length, n, `${from}에 장수가 모자람`); for (const x of ids) { s.castles[from].officers = s.castles[from].officers.filter(y => y !== x); s.officers[x].at = g; c.officers.push(x); } c.f = f; c.troops = troops; return ids; };

test('190년의 관문은 성으로 세지 않는다. 사람도 금도 예비병을 둘 자리도 없고, 관문이 없는 천하는 그대로다', () => {
  const w = make('cao'); assert.ok(M.GATES.length >= 6 && M.GATES.length <= 8); assert.equal(M.TOWNS.length, 45); assert.equal(CASTLES.length, 45 + M.GATES.length);
  for (const g of M.GATES) {
    const c = w.castle(g); assert.equal(c.gate, true); assert.equal(c.pop, null); assert.equal(c.cap, null); assert.equal(c.room.max, T.PARTY); assert.equal(c.gold, 0); assert.equal(c.income, 0); assert.ok(M.NEAR[g].length >= 2 && M.NEAR[g].every(n => !M.isGate(n.id)), '관문의 이웃은 성이다');
    for (const f of Object.keys(FACTIONS)) assert.ok(!M.castlesOf(w.s, f).includes(g)); assert.ok(!w.january().some(x => x.castle === g));
  }
  assert.ok(!('gate' in w.castle('heochang')));
  for (const map of ['wide', 'small']) { World.create({ map, lord: 'cao', seed: 1, difficulty: 1 }); assert.deepEqual(M.GATES, []); for (const c of CASTLES) assert.equal(M.NEXT[c.id], M.NEAR[c.id]); }
  useWorld('y190');
});
test('빈 관문은 누구나 지나간다. 군대는 멈추지 않고, 이웃을 셀 때도 없는 셈이다', () => {
  const w = calm(), s = w.s, r = w.canMarch('nakyang', 'jinryu'); assert.ok(r.ok); assert.deepEqual(r.path, ['nakyang', G, 'jinryu']); assert.equal(r.stop, null); assert.equal(r.days, M.roadOf('nakyang', G).days + M.roadOf(G, 'jinryu').days);
  assert.ok(M.foesNear(s, 'nakyang').some(n => n.id === 'jinryu' && n.gate === G)); assert.ok(!M.foesNear(s, 'nakyang').some(n => n.id === G)); assert.equal(w.castle(G).empty, true); assert.equal(w.castle(G).force, '지키는 이 없음');
  const ids = some(w, 'nakyang', 3), go = w.march({ from: 'nakyang', to: 'jinryu', officers: ids, troops: 150 }); assert.ok(go.ok); const ev = run(w, 60, l => l.some(e => e.t === 'battle')); assert.equal(s.castles[G].f, null); assert.equal(ev.find(e => e.stop).castle, 'jinryu', '관문에서는 멈추지 않는다');
});
test('빈 관문으로 가면 싸우지 않고 차지한다. 장수와 병사가 거기 머물고, 금은 가까운 성으로 간다', () => {
  const w = calm(), s = w.s, ids = some(w, 'nakyang', 3), can = w.canMarch('nakyang', G); assert.equal(can.kind, 'attack'); assert.ok(can.ok);
  const r = w.march({ from: 'nakyang', to: G, officers: ids, troops: 150 }); assert.ok(r.ok); const ev = run(w, 30, l => l.some(e => e.t === 'take')).find(e => e.t === 'take');
  assert.equal(ev.gate, true); assert.equal(ev.stop, true); assert.equal(ev.castle, G); assert.deepEqual(ev.captives, []); assert.equal(s.castles[G].f, 'dong'); assert.deepEqual([...s.castles[G].officers].sort(), [...ids].sort()); assert.equal(s.castles[G].troops, 150); assert.equal(M.countOf(s, 'dong'), M.castlesOf(s, 'dong').length); assert.equal(s.tally.taken, 0, '얻은 성으로 세지 않는다');
  const purse = s.castles.nakyang.gold, a = send(w, { f: 'dong', from: 'nakyang', to: G, officers: some(w, 'nakyang', 1), troops: 10, gold: 40, kind: 'move' }); assert.equal(a.gold, 40); run(w, 12); assert.equal(s.castles[G].gold, 0); assert.ok(s.castles.nakyang.gold >= purse - 1e-9, '금은 성으로 돌아온다');
});
test('적의 관문은 길을 막는다. 너머의 성으로 가려 하면 관문이 먼저 목적지가 되고, 제 관문은 그냥 지나간다', () => {
  const w = calm(), s = w.s; seat(w, 'cao', 'jinryu', 2); const r = w.canMarch('nakyang', 'heochang'); assert.equal(r.stop, G); assert.equal(r.path.at(-1), G); assert.equal(r.kind, 'attack'); assert.deepEqual(r.full.path, ['nakyang', G, 'heochang']);
  assert.ok(M.foesNear(s, 'nakyang').some(n => n.id === G)); assert.ok(M.foesNear(s, 'nakyang').some(n => n.id === 'jinryu'), '관문 너머에 있는 그 주인의 성도 조심한다'); assert.ok(!M.foesNear(s, 'nakyang').some(n => n.id === 'heochang'), '남이 막아선 길 너머의 다른 군주는 이웃이 아니다');
  const own = M.ahead(s, 'cao', 'jinryu').map(n => n.id); assert.ok(own.includes('nakyang') && own.includes('heochang'));
});
test('관문 싸움: 성문에서 시작하고 거리와 관청이 없으며, 성 사람은 함께하지 않는다. 이기면 들어가고 포로는 가까운 제 성에 가둔다', () => {
  const w = calm(), s = w.s; for (const x of readyIn(s, 'nakyang')) { s.officers[x].lv = 15; } s.castles.nakyang.troops = 900; const foe = seat(w, 'cao', 'jinryu', 2, 60), ids = some(w, 'nakyang', 4);
  assert.ok(w.march({ from: 'nakyang', to: G, officers: ids, troops: 480 }).ok); run(w, 30); assert.equal(s.phase, 'battle'); const ev = s.pending, S = setupOf(w, ev); assert.equal(ev.kind, 'siege'); assert.equal(ev.castle, G); assert.equal(S.gate, true); assert.equal(S.zones.length, 5);
  assert.equal(S.zones[2].terrain, 'gate'); assert.ok(!S.zones.some(z => z.terrain === 'street' || z.terrain === 'hall')); assert.equal(S.zones[0].terrain, 'camp'); assert.deepEqual(S.sides.map(x => x.folk || 0), [0, 0]); assert.deepEqual(w.zones(ev), S.zones); assert.deepEqual(w.zones(), S.zones);
  const before = s.castles.nakyang.pop, o = w.quickBattle(ev); assert.equal(o.winner, 0); const r = w.applyBattle(ev, o); assert.equal(s.castles[G].f, 'dong'); assert.deepEqual([...s.castles[G].officers].sort(), [...ids].sort()); assert.equal(s.tally.taken, 0); assert.ok(r.news.length);
  for (const x of r.captives) assert.ok(foe.includes(x)); while (s.phase === 'captives') w.decideCaptive(s.captives[0], 'jail'); for (const x of foe) if (s.officers[x].state === 'captive') { assert.ok(!M.isGate(s.officers[x].at)); assert.equal(s.castles[s.officers[x].at].f, 'dong'); } assert.deepEqual(s.castles[G].jailed, []);
  assert.equal(s.castles.nakyang.pop, before, '관문 싸움에는 달아날 사람이 없다');
});
test('마지막 장수가 떠나면 관문이 비고, 남은 병사는 가장 가까운 제 성으로 간다', () => {
  const w = calm(), s = w.s, ids = seat(w, 'dong', 'nakyang', 2, 150), was = s.castles.nakyang.troops; assert.ok(w.move([ids[0]], G, 'nakyang', { troops: 20 }).ok); assert.equal(s.castles[G].f, 'dong', '한 명이라도 있으면 지킨다');
  assert.ok(w.move([ids[1]], G, 'nakyang', { troops: 30 }).ok); assert.equal(s.castles[G].f, null); assert.equal(s.castles[G].troops, 0); assert.equal(s.castles.nakyang.troops, was + 100); assert.ok(s.news.some(n => n.castle === G && /호로관/.test(n.text)));
  assert.ok(w.canMarch('nakyang', 'heochang').ok);
});
test('관문에는 다섯까지 머문다. 자리가 없는 장수는 가까운 성으로 간다', () => {
  const w = calm(), s = w.s; seat(w, 'dong', 'nakyang', 5, 200); const x = some(w, 'jangan', 1); const a = send(w, { f: 'dong', from: 'jangan', to: G, officers: x, troops: 10, kind: 'move' }); assert.ok(a); run(w, 80, () => !s.armies.length); assert.equal(s.castles[G].officers.length, 5); assert.ok(!M.isGate(s.officers[x[0]].at) || s.officers[x[0]].at === null); run(w, 40, () => !s.armies.length); assert.equal(s.castles[s.officers[x[0]].at].f, 'dong');
});
test('달마다 머무는 장수가 이끌 병사가 가까운 성에서 오고, 성벽은 처음 높이까지 고쳐진다', () => {
  const w = calm(), s = w.s, ids = seat(w, 'dong', 'nakyang', 3, 0); s.castles.nakyang.troops = 900; s.castles[G].wall = 40; const cap = capOf(s, ids); run(w, 35); assert.ok(s.castles[G].troops > 0 && s.castles[G].troops <= Math.min(cap, T.GATE_SUPPLY)); assert.equal(s.castles[G].wall, 40 + T.GATE_MEND);
  run(w, 330); assert.ok(s.castles[G].troops <= capOf(s, ids)); assert.ok(s.castles[G].troops >= cap * .9); assert.ok(s.castles[G].wall <= CASTLE[G].wall);
});
test('1월: 관문에 있는 장수에게는 일을 맡기지 않는다. 대신 경험을 조금 얻는다', () => {
  const w = calm(), s = w.s, ids = seat(w, 'dong', 'nakyang', 2, 100); for (let k = 0; k < 400 && s.phase !== 'january'; k++) { if (s.phase === 'battle') { w.applyBattle(s.pending, w.quickBattle(s.pending)); continue; } while (s.phase === 'captives') w.decideCaptive(s.captives[0], 'release'); w.advance(1); }
  assert.equal(s.phase, 'january'); const id = ids.find(x => s.officers[x].at === G); assert.ok(id); assert.ok(!w.january().some(c => c.castle === G)); assert.deepEqual(w.jobs(G).list, []); const r = w.assign(id, 'train', G); assert.equal(r.ok, false); assert.ok(r.why);
  const total = x => { const o = s.officers[x]; return o.lv * 1e6 + o.xp; }, was = total(id); w.finishJanuary(); assert.ok(total(id) > was); assert.ok(!s.report.some(x => x.castle === G));
});
test('물러나는 군대는 제 관문을 지나 성까지 간다. 관문에서 나선 군대만 관문으로 돌아온다', () => {
  const w = calm(), s = w.s; seat(w, 'dong', 'nakyang', 2, 100); const x = some(w, 'nakyang', 1), a = send(w, { f: 'dong', from: 'nakyang', to: 'jinryu', officers: x, troops: 20, kind: 'attack' }); run(w, 14); assert.equal(a.from, G); turnBack(w, a); assert.equal(M.goalOf(a), 'nakyang'); run(w, 40, () => !armyOf(s, a.id)); assert.equal(s.officers[x[0]].at, 'nakyang');
  const y = readyIn(s, G)[0], b = send(w, { f: 'dong', from: G, to: 'jinryu', officers: [y], troops: 20, kind: 'attack' }); run(w, 4); turnBack(w, b); assert.equal(M.goalOf(b), G); run(w, 20, () => !armyOf(s, b.id)); assert.equal(s.officers[y].at, G);
});
test('가는 길의 빈 관문을 남이 막으면: 그 주인의 성을 치러 가던 군대는 관문부터 치고, 다른 군대는 돌아선다', () => {
  for (const foe of ['cao', 'zhou']) {
    const w = calm(), s = w.s, ids = some(w, 'nakyang', 3), r = w.march({ from: 'nakyang', to: 'jinryu', officers: ids, troops: 150 }); assert.ok(r.ok); run(w, 2); seat(w, foe, foe === 'cao' ? 'jinryu' : 'heochang', 1, 40); const ev = run(w, 60, l => l.some(e => e.t === 'back')), a = armyOf(s, r.army);
    if (foe === 'cao') { assert.equal(s.phase, 'battle'); assert.equal(s.pending.castle, G); assert.ok(a); } else { assert.equal(s.phase, 'flow'); assert.ok(ev.some(e => e.t === 'back' && /호로관|진류/.test(e.text))); assert.ok(!a || a.kind === 'retreat' || M.goalOf(a) === 'nakyang'); }
  }
});
test('관문은 천하를 얻는 데 세지 않는다. 성을 모두 잃은 군주의 관문은 빈다', () => {
  const w = calm(), s = w.s; seat(w, 'cao', 'jinryu', 2, 60); for (const c of M.TOWNS) if (s.castles[c.id].f !== 'dong' && c.id !== 'jinryu') Object.assign(s.castles[c.id], { f: 'dong', officers: s.castles[c.id].officers.filter(x => s.officers[x].f === 'dong') });
  s.castles.jinryu.troops = 5; for (const x of readyIn(s, 'jinryu')) s.officers[x].lv = 1; s.castles.jinryu.officers = s.castles.jinryu.officers.slice(0, 1); s.castles.jeongdo && (s.castles.nakyang.troops = 1500); for (const x of readyIn(s, 'nakyang')) s.officers[x].lv = 25;
  const from = M.NEAR.jinryu.map(n => n.id).find(c => !M.isGate(c)), ids = some(w, 'nakyang', 4); for (const x of ids) { s.castles.nakyang.officers = s.castles.nakyang.officers.filter(y => y !== x); s.officers[x].at = from; s.castles[from].officers.push(x); } s.castles[from].troops = 1200;
  assert.ok(w.march({ from, to: 'jinryu', officers: ids, troops: 600 }).ok); run(w, 60); assert.equal(s.phase, 'battle'); w.applyBattle(s.pending, w.quickBattle(s.pending)); while (s.phase === 'captives') w.decideCaptive(s.captives[0], 'release'); assert.equal(M.countOf(s, 'cao'), 0); assert.equal(s.castles[G].f, null); assert.equal(s.phase, 'won');
});
test('저장하고 불러와도 관문이 그대로이고, 관문이 없던 때의 저장에는 빈 관문이 생긴다', () => {
  const w = calm(); seat(w, 'dong', 'nakyang', 2, 120); const d = JSON.parse(JSON.stringify(w.save())), v = World.load(d); assert.deepEqual(v.s.castles[G], w.s.castles[G]); assert.deepEqual(v.castle(G), w.castle(G));
  const old = JSON.parse(JSON.stringify(calm().save())); for (const g of M.GATES) { delete old.castles[g]; delete old.finds[g]; } const o = World.load(old); for (const g of M.GATES) { assert.equal(o.s.castles[g].f, null); assert.equal(o.castle(g).wall, CASTLE[g].wall); } run(o, 60);
});
test('컴퓨터 군주는 성이 이웃한 관문에만 장수를 두고, 여덟 해 동안 날마다 앞뒤가 맞는다', () => {
  let held = 0, kept = 0;
  for (const [lord, seed] of [['liu', 1], ['cao', 2], ['teng', 3]]) {
    const w = make(lord, { seed }), day = w.advance.bind(w), s = w.s, lone = {};
    w.advance = d => {
      const r = day(d), seen = new Set();
      for (const g of M.GATES) {
        const c = s.castles[g], n = c.officers.length; if (c.f === null) { assert.equal(n + c.troops, 0); delete lone[g]; continue; } assert.ok(n >= 1 && n <= T.PARTY, `${g} ${n}명`); assert.equal(c.gold, 0); assert.equal(c.jailed.length, 0); assert.ok(M.countOf(s, c.f) > 0); held++;
        if (c.f !== s.player) { const near = M.NEAR[g].some(x => s.castles[x.id].f === c.f); lone[g] = near ? 0 : (lone[g] || 0) + 1; assert.ok(lone[g] <= 75, `${c.f}가 제 성도 없는 ${g}에 ${lone[g]}일째 머묾`); if (near) kept++; }
      }
      for (const [id, c] of Object.entries(s.castles)) for (const x of c.officers) { assert.ok(!seen.has(x), x); seen.add(x); assert.equal(s.officers[x].at, id); } for (const a of s.armies) for (const x of a.officers) { assert.ok(!seen.has(x), x); seen.add(x); } return r;
    };
    playGame(w, 'normal', { years: 8 });
  }
  assert.ok(held > 500 && kept > held * .8, `${held} ${kept}`);
});
test('유비가 관문에 머물러도 융중에 갈 날수와 사신이 갈 날수를 안다', () => {
  const w = calm('liu'), s = w.s, at = M.castlesOf(s, 'liu')[0], c = s.castles[at], g = s.castles[G]; s.day = 360 * 9 + 40; c.officers = c.officers.filter(x => x !== 'liubei'); s.officers.liubei.at = G; g.f = 'liu'; g.officers = ['liubei']; g.troops = 50;
  s.quest = { id: 'samgo', step: 'open', visits: 0, next: 0, told: 3 }; const q = w.quest(); assert.ok(q && Number.isFinite(q.days) && q.days > T.VISIT_DAYS, JSON.stringify(q)); assert.equal(q.from, G); assert.ok(M.daysTo(G, 'nakyang') > 0 && M.daysTo('nakyang', 'nakyang') === 0);
  for (const f of ['cao', 'dong']) assert.ok(w.envoysOf(f).every(x => Number.isFinite(x.days) && x.days > 0));
});
