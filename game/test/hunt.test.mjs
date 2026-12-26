// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 추격(world/hunt.js): 물러나는 군대를 뒤쫓는 일. 실행: node --test game/test/hunt.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { World, T } from '../src/world/world.js'; import { useWorld, CASTLE, FACTIONS, ROADS } from '../src/data/world.js';
import * as M from '../src/world/map.js'; import { readyIn, send, armyOf, rout, turnBack, capOf, setMen } from '../src/world/march.js'; import { setupOf, applyOf, sideOf } from '../src/world/war.js'; import { rosterOf, vigorNow, setVigor } from '../src/world/people.js'; import { chase, huntable, eager, hunters, packOf } from '../src/world/hunt.js'; import { playGame } from '../src/world/autoplay.js';

// 조조로 연 190년. 다른 군주는 재워 두고 길을 비운다. 진류(조조)와 복양, 허창 둘레에서 쫓는다
const make = (lord = 'cao', o = {}) => World.create({ map: 'y190', lord, seed: 3, difficulty: 1, ...o });
const calm = (lord, o) => { const w = make(lord, o); w.finishJanuary(); w.s.ai = {}; w.s.armies = []; for (const g of M.GATES) Object.assign(w.s.castles[g], { f: null, officers: [], troops: 0 }); for (const x of rosterOf(w.s)) { const q = w.s.officers[x]; if (q.state === 'march' || (q.at && CASTLE[q.at].gate)) { q.state = 'ok'; q.army = null; const home = M.castlesOf(w.s, q.f)[0]; q.at = home; if (!w.s.castles[home].officers.includes(x)) w.s.castles[home].officers.push(x); } } return w; };
const run = (w, days = 90, stop = () => false) => { const ev = []; for (let k = 0; k < days && w.s.phase === 'flow' && !stop(ev); k++) ev.push(...w.advance(1)); return ev; };
const give = (w, castle, f, n, troops = 600) => { const s = w.s, c = s.castles[castle]; c.f = f; c.troops = troops; const more = rosterOf(s).filter(x => s.officers[x].f === f && s.officers[x].state === 'ok' && s.officers[x].at !== castle && FACTIONS[f].lord !== x).slice(0, Math.max(0, n - c.officers.length)); for (const x of more) { const o = s.officers[x]; s.castles[o.at].officers = s.castles[o.at].officers.filter(y => y !== x); o.at = castle; c.officers.push(x); } assert.ok(c.officers.length >= n, `${castle}에 ${c.officers.length}명`); };
// 조조의 성 home과 이웃한 적(원소)의 성 far. 적의 군대가 home에서 지고 far로 달아나는 중이다
const NEAR = c => M.NEAR[c].filter(n => !M.isGate(n.id));
function field(o = {}) {
  const w = calm('cao', o), s = w.s, home = M.castlesOf(s, 'cao')[0], way = NEAR(home).sort((a, b) => b.days - a.days)[0], far = way.id;
  give(w, home, 'cao', 5, 900); give(w, far, 'shao', 4, 500);
  const ids = readyIn(s, far).filter(x => x !== FACTIONS.shao.lord).slice(0, 2), a = send(w, { f: 'shao', from: far, to: home, officers: ids, troops: 100, kind: 'attack' });
  a.day0 = s.day - way.days; a.day1 = s.day; return { w, s, home, far, way, a, ids };
}
const beaten = o => { const q = field(o); rout(q.w, q.a, readyIn(q.s, q.home).slice(0, 3), q.home); delete q.a.beat.hot; return q; };

test('싸움에 진 군대는 이틀 앞서 달아나고 걸음이 조금 빠르다. 스스로 돌아가는 군대는 보통 걸음이다', () => {
  const { s, a, way, far, home } = beaten(), len = Math.round(way.days / T.FLEE_PACE); assert.equal(a.kind, 'retreat'); assert.equal(a.to, far); assert.equal(a.from, home); assert.equal(a.day1 - a.day0, len); assert.equal(a.day1, s.day + len - T.FLEE_HEAD); assert.ok(M.armyPos(a, s.day) > 0); assert.deepEqual(a.beat.at, home);
  const q = field(); turnBack(q.w, q.a); assert.equal(q.a.day1 - q.a.day0, way.days); assert.ok(!q.a.beat);
});
test('이긴 날 곧바로 쫓으면 길에서 따라잡는다. 어디서 언제 만나는지 미리 알 수 있고, 그대로 된다', () => {
  const { w, s, home, far, a, way } = beaten(), r = w.routeTo({ from: home, prey: a.id }); assert.ok(r.ok, r.why); assert.equal(r.kind, 'attack'); assert.deepEqual(r.path, [home, far]); assert.equal(r.meet.x, home); assert.equal(r.meet.b, far); assert.ok(r.meet.t > 0 && r.meet.t <= 1); assert.equal(r.prey, a.id); assert.equal(r.legs.reduce((n, d) => n + d, 0), r.days); assert.ok(r.days < Math.round(way.days / T.FLEE_PACE));
  const ids = r.who.slice(0, 3), go = w.march({ from: home, prey: a.id, officers: ids, troops: 160 }); assert.ok(go.ok, go.why); const h = armyOf(s, go.army); assert.equal(h.prey, a.id); assert.equal(h.kind, 'attack'); assert.ok(!M.raids(h), '성을 치러 가는 군대가 아니다'); assert.equal(go.day1, s.day + r.days);
  assert.ok(s.news.some(n => /쫓음/.test(n.text))); assert.ok(!s.news.some(n => /undefined|null/.test(n.text)));
  const day = s.day + r.days, ev = run(w, 60, l => l.some(e => e.t === 'battle')).find(e => e.t === 'battle'); assert.ok(ev); assert.equal(s.day, day); assert.equal(ev.kind, 'field'); assert.equal(ev.hunt, 0); assert.equal(ev.attacker, 0); assert.match(ev.name, /추격/); assert.equal(ev.road, way.road);
  const S = setupOf(w, ev); assert.ok(S.sides.every(x => !(x.folk > 0)), '성 사람은 끼지 않는다'); assert.equal(sideOf(s, ev, 0).home, null); assert.equal(S.zones.length, 5);
});
// 하루씩 가므로 따라잡는 날에는 쫓는 쪽이 대개 조금 앞서 있다. 그날 되돌아서지 않고 싸워야 한다. 길의 길이마다 다르므로 모든 길에서 본다
test('두 천하의 모든 길에서, 진 그날 쫓으면 알린 바로 그날 싸움이 벌어진다(우리가 쫓을 때도 쫓길 때도, 하루씩 가도 사흘씩 가도)', () => {
  for (const map of ['wide', 'y190']) {
    const w0 = World.create({ map, lord: 'cao', seed: 3, difficulty: 1 }), s0 = w0.s, foe = map === 'wide' ? 'sun' : 'shao', of = f => rosterOf(s0).filter(x => s0.officers[x].f === f).slice(0, 4); w0.finishJanuary(); s0.ai = {}; s0.armies = []; const us = of('cao'), them = of(foe);
    for (const c of Object.values(s0.castles)) c.officers = []; for (const x of rosterOf(s0)) if (!us.includes(x) && !them.includes(x)) Object.assign(s0.officers[x], { state: 'hidden', at: M.TOWNS[0].id, army: null }); for (const g of M.GATES) Object.assign(s0.castles[g], { f: null, troops: 0 }); const base = JSON.stringify(w0.save()); let n = 0;
    for (const { id: A } of M.TOWNS) for (const { id: B, days } of NEAR(A)) for (const mine of [true, false]) {
      const w = World.load(base), s = w.s, [f, g, go, run] = mine ? ['cao', foe, us, them] : [foe, 'cao', them, us], put = (c, h, l) => { Object.assign(s.castles[c], { f: h, troops: 600, officers: [...l] }); for (const x of l) Object.assign(s.officers[x], { state: 'ok', at: c }); }, say = `${map} ${A}에서 ${B}로 ${days}일, ${mine ? '우리가' : '적이'} 쫓음`; put(A, f, go); put(B, g, run);
      const a = send(w, { f: g, from: B, to: A, officers: run.slice(0, 2), troops: 80, kind: 'attack' }); a.day0 = s.day - days; a.day1 = s.day; rout(w, a, go.slice(0, 3), A); delete a.beat.hot; const r = chase(s, f, { castle: A }, a); assert.ok(r, say);
      if (mine) assert.ok(w.march({ from: A, prey: a.id, officers: go.slice(0, 2), troops: 100 }).ok, say); else send(w, { f, from: A, to: r.path[r.path.length - 1], officers: go.slice(0, 2), troops: 100, kind: 'attack', meet: true, path: r.path, prey: a });
      let ev; for (let k = 0; k < 40 && !ev; k++) ev = w.advance(++n % 2 ? 1 : 3).find(e => e.t === 'battle' || e.t === 'missed'); assert.equal(ev?.t, 'battle', say); assert.equal(s.day, r.day, say); assert.equal(ev.hunt, mine ? 0 : 1);
    }
    assert.ok(n >= 200);
  }
});
test('늦게 나서면 따라잡지 못한다. 까닭은 한마디다', () => {
  const { w, s, home, a } = beaten(); for (let k = 0; k < 9; k++) w.advance(1); if (!s.armies.includes(a)) return; const r = w.routeTo({ from: home, prey: a.id }); assert.equal(r.ok, false); assert.equal(r.why, '따라잡지 못함'); assert.ok(!r.meet); const m = w.march({ from: home, prey: a.id, officers: readyIn(s, home).slice(0, 2), troops: 100 }); assert.equal(m.ok, false); assert.equal(m.why, '따라잡지 못함'); assert.ok(!s.armies.some(x => x.prey));
});
test('방금 그 군대를 이긴 장수는 지쳤어도 나선다. 아주 지쳤거나 싸우지 않은 지친 장수는 못 나선다', () => {
  const { w, s, home, a } = beaten(), [x, y, z, u] = readyIn(s, home); setVigor(s, x, .4); assert.ok(Math.abs(vigorNow(s, x) - .4) < .02); assert.ok(eager(s, x, a)); setVigor(s, y, .1); assert.ok(!eager(s, y, a)); setVigor(s, u, .4); assert.ok(!a.beat.by.includes(u)); assert.ok(!eager(s, u, a));
  const who = hunters(s, home, a); assert.ok(who.includes(x) && who.includes(z) && !who.includes(y) && !who.includes(u)); const r = w.march({ from: home, prey: a.id, officers: [x, u], troops: 100 }); assert.equal(r.ok, false); assert.equal(r.who, u); assert.ok(r.wait > 0); assert.ok(w.march({ from: home, prey: a.id, officers: [x, z], troops: 100 }).ok);
});
test('이긴 추격: 쓰러진 적장은 사로잡고, 우리 군대는 성으로 돌아온다. 진 추격: 우리도 달아난다', () => {
  for (const win of [0, 1]) {
    const { w, s, home, far, a } = beaten(), go = w.march({ from: home, prey: a.id, officers: readyIn(s, home).slice(0, 4), troops: 200 }); assert.ok(go.ok); run(w, 60, l => l.some(e => e.t === 'battle')); const ev = s.pending, o = w.quickBattle(ev), h = armyOf(s, go.army), lead = a.officers[0];
    const fake = { winner: win, bouts: [{ winner: win, off: [h.officers.slice(0, 2), a.officers.slice(0, 2)], fell: win ? [h.officers[1]] : [lead], front: 2 }], troops: [Object.fromEntries(Object.keys(o.troops[0]).map(k => [k, 10])), Object.fromEntries(Object.keys(o.troops[1]).map(k => [k, 10]))], hp: o.hp, fallen: win ? [[h.officers[1]], []] : [[], [lead]] };
    const r = w.applyBattle(ev, fake); assert.equal(r.winner, win); assert.ok(r.news.length); assert.ok(r.news.every(t => !/undefined|null/.test(t)), r.news.join(' / ')); assert.match(r.news[0], win ? /도리어/ : /달아나던/);
    if (!win) { assert.deepEqual(r.captives, [lead]); while (s.phase === 'captives') w.decideCaptive(s.captives[0], 'jail'); assert.equal(h.kind, 'retreat'); assert.ok(!h.prey && !h.beat); assert.equal(h.to, home); assert.equal(h.day1 - h.day0, ROADS[h.road].days, '돌아올 때는 보통 걸음이다'); if (s.armies.includes(a)) { assert.equal(a.to, far, '남은 적은 가던 길을 그대로 간다'); assert.ok(a.beat); } assert.equal(M.goalOf(h), home); }
    else { assert.ok(h.beat && h.kind === 'retreat' && !h.prey); assert.equal(h.day1 - h.day0, Math.round(ROADS[h.road].days / T.FLEE_PACE)); assert.equal(a.kind, 'retreat'); assert.equal(a.to, far); assert.equal(r.taken, null); }
    run(w, 60, () => !s.armies.length); assert.equal(s.armies.length, 0);
  }
});
test('병사를 모두 잃고 달아나던 장수도 붙잡히면 싸운다. 엔진이 붙여 주는 한 명은 성 사람도, 얻은 병사도 아니다', () => {
  for (const quick of [false, true]) {
    const { w, s, home, a } = beaten(); setMen(a, Object.fromEntries(a.officers.map(x => [x, 0]))); assert.ok(w.march({ from: home, prey: a.id, officers: readyIn(s, home).slice(0, 3), troops: 150 }).ok); run(w, 60, l => l.some(e => e.t === 'battle')); const ev = s.pending, S = setupOf(w, ev).sides, each = (x, f) => Object.fromEntries(x.officers.map((o, k) => [o.id, f(k)])); assert.deepEqual(S[1].troops, S[1].officers.map(() => 0)); assert.equal(S[1].tactic, null, '부릴 병사가 없으면 군사기도 없다');
    const one = () => 1, real = { winner: -1, how: 'cap', rounds: 1, fallen: [[], []], full: [each(S[0], k => S[0].troops[k]), each(S[1], one)], troops: [each(S[0], k => S[0].troops[k]), each(S[1], one)], hp: [each(S[0], one), each(S[1], one)], log: [] };
    const r = w.applyBattle(ev, quick ? w.quickBattle(ev) : real); assert.deepEqual(r.folk, [0, 0]); assert.equal(r.men[1], 0); if (!quick) { assert.equal(r.men[0], 0); assert.equal(a.troops, 0); }
  }
});
test('따라잡힌 싸움에서는 싸우지 않고 물러날 수 없다. 우리가 따라잡았을 때는 그냥 돌아올 수 있다', () => {
  for (const mine of [false, true]) {
    const { w, s, home, a, far, way } = beaten(); let ev;
    if (mine) { assert.ok(w.march({ from: home, prey: a.id, officers: readyIn(s, home).slice(0, 2), troops: 120 }).ok); ev = run(w, 60, l => l.some(e => e.t === 'battle')).find(e => e.t === 'battle'); assert.equal(ev.hunt, 0); assert.ok(w.leaveBattle(ev).ok); assert.equal(s.pending, null); assert.ok(s.armies.includes(a), '적은 가던 길을 간다'); continue; }
    s.armies = []; const ids = readyIn(s, home).slice(0, 2), us = send(w, { f: 'cao', from: home, to: far, officers: ids, troops: 80, kind: 'attack' }); us.day0 = s.day - way.days; us.day1 = s.day; rout(w, us, readyIn(s, far), far); delete us.beat.hot;
    const r = chase(s, 'shao', { castle: far }, us); assert.ok(r); send(w, { f: 'shao', from: far, to: r.path[r.path.length - 1], officers: readyIn(s, far).slice(0, 2), troops: 200, kind: 'attack', meet: true, path: r.path, prey: us }); ev = run(w, 60, l => l.some(e => e.t === 'battle')).find(e => e.t === 'battle'); assert.equal(ev.hunt, 1);
    const no = w.leaveBattle(ev); assert.equal(no.ok, false); assert.equal(no.why, '따라잡혀서 싸우지 않고는 물러날 수 없음'); assert.equal(s.phase, 'battle'); assert.equal(s.pending.id, ev.id); assert.ok(w.battleSetup(ev).sides[0].officers.length, '싸움은 그대로 기다린다'); w.applyBattle(ev, w.quickBattle(ev)); assert.equal(s.pending, null);
  }
});
test('쫓긴 싸움 한 번으로 끝난다: 이긴 적은 돌아가고, 진 군대를 다시 쫓지 않는다', () => {
  for (const win of [1, 0, -1]) {
    const { w, s, home, far, way } = beaten(); s.armies = []; for (const f of ['shao']) s.ai[f] = make().s.ai[f]; const ids = readyIn(s, home).slice(0, 3), us = send(w, { f: 'cao', from: home, to: far, officers: ids, troops: 150, kind: 'attack' }); us.day0 = s.day - way.days; us.day1 = s.day; rout(w, us, readyIn(s, far), far); delete us.beat.hot;
    const r = chase(s, 'shao', { castle: far }, us), foe = send(w, { f: 'shao', from: far, to: r.path[r.path.length - 1], officers: readyIn(s, far).slice(0, 2), troops: 200, kind: 'attack', meet: true, path: r.path, prey: us }), ev = run(w, 60, l => l.some(e => e.t === 'battle')).find(e => e.t === 'battle'), S = setupOf(w, ev).sides; assert.equal(ev.hunt, 1);
    const each = (x, f) => Object.fromEntries(x.officers.map((o, k) => [o.id, f(k)])), left = t => each(S[t], k => (win === t ? S[t].troops[k] : Math.round(S[t].troops[k] / 2)));
    w.applyBattle(ev, { winner: win, how: 'cap', rounds: 1, fallen: [[], []], troops: [left(0), left(1)], hp: [each(S[0], () => .8), each(S[1], () => .8)], log: [] }); assert.ok(s.armies.includes(us)); assert.equal(us.kind, 'retreat'); assert.equal(foe.kind, 'retreat', '쫓던 적은 돌아간다'); assert.ok(!foe.prey);
    const T0 = us.id, ev2 = run(w, 40, () => !s.armies.includes(us)); assert.ok(!ev2.some(e => (e.t === 'warn' && e.stage === 'hunt' && e.prey === T0) || (e.t === 'battle' && e.hunt === 1)), '다시 쫓기지 않는다'); assert.ok(!s.armies.includes(us), '성에 닿는다'); assert.ok(ids.every(x => s.officers[x].f === 'cao'));
  }
});
test('쫓던 군대가 사라지거나 성에 들어가면 우리 군대는 돌아온다. 소식은 한 번이다', () => {
  const { w, s, home, a } = beaten(), go = w.march({ from: home, prey: a.id, officers: readyIn(s, home).slice(0, 2), troops: 100 }), h = armyOf(s, go.army); w.advance(2); s.armies = s.armies.filter(x => x !== a); for (const x of a.officers) { s.officers[x].state = 'free'; s.officers[x].army = null; }
  const ev = run(w, 40); assert.equal(ev.filter(e => e.t === 'missed').length, 1); const text = ev.find(e => e.t === 'missed').text; assert.match(text, /놓침/); assert.ok(!/undefined|null/.test(text)); assert.ok(!s.armies.includes(h)); assert.ok(h.officers.every(x => s.officers[x].at === home));
});
test('길 위의 군대도 쫓게 할 수 있고, 다시 다른 성으로 돌리면 보통 걸음으로 돌아간다', () => {
  const { w, s, home, far, a, way } = beaten(), ids = readyIn(s, home).slice(3, 5), out = w.march({ from: home, to: far, officers: ids, troops: 100 }); assert.ok(out.ok); const h = armyOf(s, out.army); assert.equal(h.day1 - h.day0, way.days); w.advance(1);
  const r = w.routeTo({ army: h.id, prey: a.id }); if (!r.ok) { assert.equal(r.why, '따라잡지 못함'); return; } const t = w.retarget(h.id, null, { prey: a.id }); assert.ok(t.ok); assert.equal(h.prey, a.id); assert.equal(h.day1 - h.day0, Math.round(way.days / T.HUNT_PACE)); assert.equal(w.routeTo({ army: h.id, prey: a.id }).why, '이미 쫓는 중');
  const back = w.retarget(h.id, home); assert.ok(back.ok); assert.ok(!h.prey); assert.equal(h.day1 - h.day0, way.days); assert.equal(h.to, home);
});
test('동맹의 군대, 우리 군대, 치러 오는 군대는 쫓지 못한다. 옮기는 군대는 물러나는 군대를 막지 않는다', () => {
  const { w, s, home, far, a } = beaten(); assert.ok(huntable(s, 'cao', a)); s.pacts = [{ a: 'cao', b: 'shao', from: s.day, until: s.day + 300, years: 1, pay: null }]; assert.ok(!huntable(s, 'cao', a)); assert.equal(w.routeTo({ from: home, prey: a.id }).why, '동맹의 군대'); s.pacts = [];
  const mine = send(w, { f: 'cao', from: home, to: far, officers: readyIn(s, home).slice(0, 1), troops: 20, kind: 'move' }); assert.equal(w.routeTo({ from: home, prey: mine.id }).why, '물러나는 적이 아님');
  const foe = field(); assert.equal(foe.w.routeTo({ from: foe.home, prey: foe.a.id }).why, '물러나는 적이 아님');
});
test('컴퓨터 군주도 이긴 날 우리를 쫓는다. 소식을 미리 알리고, 붙잡히면 적이 쫓은 싸움이 된다', () => {
  let seen = 0;
  for (let seed = 1; seed <= 12 && seen < 2; seed++) {
    const { w, s, home, far } = field({ seed, difficulty: 2 }); s.armies = []; s.ai = { shao: { next: 1e9, plan: null } }; const mine = readyIn(s, home).slice(0, 2), a = send(w, { f: 'cao', from: home, to: far, officers: mine, troops: 60, kind: 'attack' }), way = M.roadOf(home, far); give(w, far, 'shao', 4, 900); a.day0 = s.day - way.days; a.day1 = s.day;
    rout(w, a, readyIn(s, far).slice(0, 3), far); assert.ok(a.beat.hot); const ev = w.advance(0).concat(w.advance(1)), warn = ev.find(e => e.t === 'warn' && e.stage === 'hunt'); assert.ok(!a.beat.hot); if (!warn) continue; seen++;
    assert.equal(warn.stop, true); assert.equal(warn.prey, a.id); assert.equal(warn.f, 'shao'); assert.match(warn.text, /쫓아옴/); assert.deepEqual(w.answers(warn), []); assert.ok(!w.threats().length, '성을 치러 오는 적이 아니다'); const b = run(w, 60, l => l.some(e => e.t === 'battle')).find(e => e.t === 'battle'); assert.ok(b); assert.equal(s.day, warn.day1); assert.equal(b.hunt, 1); assert.equal(b.attacker, 1); assert.match(b.text, /따라잡음/);
    const S = setupOf(w, b); assert.ok(S.sides[0].officers.length >= 1); const r = w.applyBattle(b, w.quickBattle(b)); assert.ok(r.news.every(t => !/undefined|null/.test(t)));
  }
  assert.ok(seen >= 2, `쫓아온 판 ${seen}`);
});
test('쫓을 군대를 고를 때 전선에는 둘을 남기고, 쫓기는 쪽보다 한 명 많게까지만 간다', () => {
  const { s, home, a } = beaten(), x = packOf(s, 'cao', home, a, { stay: 1 }), all = readyIn(s, home).length; assert.ok(x); assert.ok(x.officers.length <= a.officers.length + 1); assert.ok(x.officers.length <= all - (M.isFront(s, home) ? 2 : 1)); assert.ok(x.troops <= capOf(s, x.officers)); assert.ok(x.p > 0 && x.p <= 1);
});
test('추격이 있는 천하를 여섯 해 굴려도 날마다 앞뒤가 맞고, 저장했다 이어도 같다', () => {
  let hunts = 0;
  for (const [map, lord, seed] of [['y190', 'cao', 5], ['y190', 'liu', 6], ['wide', 'cao', 7], ['small', 'liu', 8]]) {
    const w = make(lord, { map, seed }), day = w.advance.bind(w); w.advance = d => {
      const r = day(d), s = w.s, seen = new Set();      // 길을 막다 진 부대는 뒤쫓는 적보다 늦지 않게 성에 들어서 보통보다 빠를 수 있다
      for (const a of s.armies) {
        if (a.prey) { hunts++; const p = armyOf(s, a.prey); assert.ok(p && p.f !== a.f); assert.ok(a.meet && a.kind === 'attack' && !a.beat); assert.ok(chase(s, a.f, { army: a }, p), '따라잡을 수 없는데 쫓음'); } if (a.beat) assert.ok(a.kind === 'retreat' && !a.beat.hot);
        assert.ok(Number.isInteger(a.day0) && Number.isInteger(a.day1) && a.day1 >= s.day); if (a.road >= 0) { const len = a.day1 - a.day0, full = ROADS[a.road].days; assert.ok(len === M.paceOf(a, full) || (a.kind === 'retreat' && !a.beat && len <= full), `${a.kind} ${len} ${full}`); }
        for (const x of a.officers) { assert.ok(!seen.has(x)); seen.add(x); assert.equal(s.officers[x].army, a.id); } assert.equal(a.troops, Object.values(a.men).reduce((p, q) => p + q, 0));
      } return r;
    };
    playGame(w, 'normal', { years: 3 }); const v = World.load(w.save()); delete w.advance; const go = x => { playGame(x, 'normal', { years: 6 }); return JSON.stringify(x.save()); }; assert.equal(go(w), go(v));
  }
  assert.ok(hunts > 0, '한 번도 쫓지 않음'); useWorld('y190');
});
test('쫓기를 끄면(HUNT_PACE 0) 아무도 쫓지 않는다', () => { const was = T.HUNT_PACE; try { T.HUNT_PACE = 0; const { w, home, a } = beaten(); assert.equal(w.routeTo({ from: home, prey: a.id }).why, '따라잡지 못함'); } finally { T.HUNT_PACE = was; } });
