// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 이간계와 십면매복이 천하에서 하는 일(world/war.js, people.js의 sow, quick.js).   node --test test/ruse.test.mjs
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { World, T } from '../src/world/world.js';
import { useWorld, ITEMS } from '../src/data/world.js';
import { OFFICER } from '../src/data/officers.js';
import { KITS, KIT_OF } from '../src/data/kits.js';
import { setVigor, isGreat } from '../src/world/people.js';
import { tacticFor } from '../src/world/war.js';
import { quickBattle } from '../src/world/quick.js';
import { playGame } from '../src/world/autoplay.js';

useWorld('small'); beforeEach(() => { useWorld('small'); });
const clean = t => { assert.doesNotMatch(t, /undefined|null|NaN|[A-Za-z]|—|\d/); assert.doesNotMatch(t, /부상|등급/); return t; };
// 유비의 세 장수와 유비가 허창을 친다. 다른 군주는 재워 둔다
const LINE = ['guanyu', 'zhangfei', 'zhaoyun'];
const move = (w, id, at) => { const o = w.s.officers[id]; for (const c of Object.values(w.s.castles)) c.officers = c.officers.filter(x => x !== id); Object.assign(o, { state: 'ok', at, army: null, held: null }); w.s.castles[at].officers.push(id); };
const still = (o = {}) => { const w = World.create({ map: 'small', lord: 'liu', seed: 1, difficulty: 1, ...o }); w.s.ai = {}; w.finishJanuary(); w.s.armies = []; return w; };
function siege(w, ids = LINE, men = 900) {
  for (const id of ids) { move(w, id, 'gangneung'); setVigor(w.s, id, 1); } w.s.castles.gangneung.troops = men; const r = w.march({ from: 'gangneung', to: 'heochang', officers: ids }); assert.ok(r.ok, r.why);
  for (let k = 0; k < 90; k++) { const e = w.advance(1).find(x => x.t === 'battle'); if (e) return e; } throw new Error('싸움이 열리지 않음');
}
const over = (set, more = {}) => ({ winner: -1, how: 'cap', rounds: 1, fallen: [[], []], troops: set.sides.map(S => Object.fromEntries(S.officers.map((o, k) => [o.id, Math.round(S.troops[k] * .6)]))), hp: set.sides.map(S => Object.fromEntries(S.officers.map(o => [o.id, 1]))), log: [], ...more });
const rec = (w, id) => w.s.officers[id];
// 허창을 지키는 장수: 군주 조조와 이름난 장수들
const GUARD = ['caocao', 'xiahoudun', 'zhangliao', 'xuhuang'];
function meet(o = {}) { const w = still(o), c = w.s.castles.heochang; for (const id of [...c.officers]) if (!GUARD.includes(id)) move(w, id, Object.keys(w.s.castles).find(x => x !== 'heochang' && w.s.castles[x].f === 'cao')); for (const id of GUARD) { move(w, id, 'heochang'); if (id !== 'caocao') rec(w, id).loyal = 80; } const ev = siege(w), set = w.battleSetup(ev), line = set.sides[1].officers.map(o => o.id), foes = [...line, ...GUARD.filter(id => !line.includes(id))].filter(id => id !== 'caocao'); return { w, ev, set, foes }; }      // foes: 나선 장수 둘과 성에 남은 하나

test('이간계: 싸우고 돌아간 적장의 충성이 책사의 지력에 따라 8, 15, 25 떨어진다. 군주와 싸우지 않은 장수는 그대로다', () => {
  for (const [wit, down] of [[60, 8], [74, 8], [75, 15], [89, 15], [90, 25], [100, 25]]) {
    const { w, ev, set, foes: [a, b, c] } = meet(), out = w.applyBattle(ev, over(set, { fought: [LINE, ['caocao', a, b]], igan: [{ back: false, wit }, null] }));
    assert.deepEqual([rec(w, a).loyal, rec(w, b).loyal, rec(w, c).loyal], [80 - down, 80 - down, 80], `지력 ${wit}`); assert.equal(rec(w, 'caocao').loyal, 100); assert.deepEqual([...out.sway].sort(), [a, b].sort()); assert.ok(!out.swayBack);
    const n = w.s.news.at(-1), line = w.s.news.findLast(x => /이간계/.test(x.text)); assert.ok(line, n.text); clean(line.text); assert.ok(out.news.includes(line.text)); for (const id of [a, b]) assert.ok(line.text.includes(OFFICER[id].name));
  }
});
test('한 장수에게는 한 해에 한 번만 통하고, 해가 바뀌면 다시 통한다', () => {
  const { w, ev, set, foes: [a, b, c] } = meet(), use = (ids, e = ev, s = set) => w.applyBattle(e, over(s, { fought: [LINE, ids], igan: [{ back: false, wit: 95 }, null] })); use([a]); assert.equal(rec(w, a).loyal, 55); assert.equal(rec(w, a).sown, w.s.year);
  move(w, c, Object.keys(w.s.castles).find(x => x !== 'heochang' && w.s.castles[x].f === 'cao')); const again = () => { for (const id of LINE) { rec(w, id).state = 'ok'; } w.s.armies = []; const e = siege(w); return [e, w.battleSetup(e)]; };      // 셋만 남아 셋이 모두 나선다
  const [e, s] = again(), year = w.s.year; assert.equal(rec(w, a).sown, year, '같은 해'); const out = use([a, b], e, s); assert.equal(rec(w, a).loyal, 55); assert.equal(rec(w, b).loyal, 55); assert.deepEqual(out.sway, [b]);
  rec(w, a).sown = year - 1; const [e2, s2] = again(); assert.deepEqual(use([a], e2, s2).sway, [a]); assert.equal(rec(w, a).loyal, 30);
});
test('사로잡힌 장수는 흔들렸다고 하지 않는다. 이긴 싸움에서도 달아난 적장은 흔들린다', () => {
  const { w, ev, set, foes: [a, b] } = meet(), won = over(set, { winner: 0, how: 'empty', fallen: [[], [a]], fought: [LINE, [a, b]], igan: [{ back: false, wit: 95 }, null] }), was = rec(w, b).loyal, out = w.applyBattle(ev, won); assert.ok(out.captives.includes(a)); assert.deepEqual(out.sway, [b]); assert.ok(rec(w, b).loyal < was - 25, '성을 잃은 것까지 더해진다'); assert.equal(rec(w, a).sown, undefined);
});
test('적의 이간계와 되돌아온 이간계: 우리 장수가 흔들린다. 의형제는 흔들리지 않는다', () => {
  for (const back of [false, true]) {
    const { w, ev, set } = meet(), was = rec(w, 'zhaoyun').loyal, out = w.applyBattle(ev, over(set, { fought: [LINE, ['caocao']], igan: [null, { back, wit: 80 }] }));
    assert.equal(rec(w, 'zhaoyun').loyal, was - 15); assert.deepEqual([rec(w, 'guanyu').loyal, rec(w, 'zhangfei').loyal], [100, 100]); assert.deepEqual(out.sway, ['zhaoyun']); assert.equal(!!out.swayBack, back); const t = clean(out.news.find(x => /이간계/.test(x))); assert.match(t, back ? /^되돌아온 이간계에/ : /^조조군의 이간계에/);
  }
});
test('흔들린 해는 저장에 남고, 이간계가 없던 옛 저장도 그대로 읽힌다', () => {
  const { w, ev, set, foes: [a, b] } = meet(); w.applyBattle(ev, over(set, { fought: [LINE, [a]], igan: [{ back: false, wit: 95 }, null] })); const x = World.load(w.save()); assert.equal(rec(x, a).sown, w.s.year); assert.ok(!('sown' in rec(x, b))); assert.deepEqual(x.save(), w.save());
});
test('두 군사기는 쓸 까닭이 있을 때만 떠올린다. 책사가 뛰어날수록 자주 고른다', () => {
  const zones = Array.from({ length: 5 }, () => ({ terrain: 'plain', up: null })), rolls = Array.from({ length: 400 }, (_, k) => (k + .5) / 400), pick = (wit, see) => { const n = {}; for (const r of rolls) { const t = tacticFor(['yujin'], wit, 70, zones, false, r, see); n[t] = (n[t] || 0) + 1; } return n; };
  for (const wit of [60, 95]) { const n = pick(wit); assert.ok(!n.igan && !n.simmyeon); assert.equal(Object.keys(n).length, 5); }
  const both = { trap: true, sour: true }, low = pick(60, both), high = pick(95, both); assert.ok(low.igan > 20 && low.simmyeon > 20); assert.ok(high.igan > low.igan && high.simmyeon > low.simmyeon); assert.ok(high.igan + high.simmyeon < 270, '늘 이 둘만 쓰지는 않는다');
  assert.equal(tacticFor(['yujin'], 95, 70, zones, false, undefined, { trap: true }), 'simmyeon'); assert.equal(tacticFor(['yujin'], 95, 70, zones, false, undefined, { sour: true }), 'igan');
});
test('컴퓨터는 뚜렷이 앞서고 놓치기 아까운 적장이 있을 때 길을 막고, 이름난 적장의 마음이 식었을 때 이간계를 쓴다', () => {
  const seen = (tune, seeds = 40) => { const n = {}; for (let seed = 1; seed <= seeds; seed++) { const { w, ev } = meet({ seed }); tune(w); const t = w.battleSetup(ev).sides[1].tactic; n[t] = (n[t] || 0) + 1; } return n; }, strong = w => { w.s.castles.heochang.troops = 3000; for (const id of GUARD) rec(w, id).lv = 20; }, weak = w => { w.s.castles.heochang.troops = 30; for (const id of GUARD) setVigor(w.s, id, .4); }, horse = ITEMS.filter(i => i.kind === 'horse').map(i => i.id);
  assert.ok(LINE.every(id => OFFICER[id].famous || isGreat(id))); const a = seen(strong); assert.ok(a.simmyeon >= 2, JSON.stringify(a)); assert.ok(!a.igan, '우리 장수의 충성이 높다'); assert.ok(!seen(weak).simmyeon);
  const b = seen(w => { strong(w); LINE.forEach((id, k) => { rec(w, id).items = [horse[k]]; }); }); assert.ok(!b.simmyeon, '모두 이름난 말을 탔다'); const c = seen(w => { strong(w); rec(w, 'zhaoyun').loyal = 50; }); assert.ok(c.igan >= 2, JSON.stringify(c)); const d = seen(w => { rec(w, 'zhaoyun').loyal = 50; rec(w, 'zhaoyun').sown = w.s.year; }); assert.ok(!d.igan, '올해는 이미 흔들었다');
});

// ── 빠른 계산 ──
const plain = [0, 1, 2, 3, 4].map(() => ({ terrain: 'plain', up: null })), off = (id, more = {}) => { const o = OFFICER[id]; return { id, name: o.name, str: o.str, lead: o.lead, int: o.int, lv: 10, hp: 200, hpMax: 200, mp: 100, troop: o.troop, habit: o.habit, skills: (KITS[id] || KITS[KIT_OF[id]] || KITS.blade).skills, arts: [1, 1, 1, 0], items: [], ...more }; };
const fight = (seed, t0, t1, o = {}) => quickBattle({ seed, kind: 'field', attacker: 0, per: o.per || 1, cap: 7, zones: plain, sides: [{ faction: 'liu', plan: o.plan || null, tactic: t0, wit: o.wit?.[0] ?? 70, officers: o.a || ['yujin', 'yuejin', 'lidian'].map(x => off(x)), troops: [100, 100, 100] }, { faction: 'cao', plan: null, tactic: t1, wit: o.wit?.[1] ?? 70, officers: o.b || ['xuhuang', 'zhanghe', 'caoren'].map(x => off(x)), troops: [100, 100, 100] }] });
const N = 500, fell = (t0, t1, o) => { let f = 0, n = 0, wins = 0; for (let k = 1; k <= N; k++) { const r = fight(k * 7919, t0, t1, o); if (r.winner === 0) wins++; for (const l of r.log) if (l.winner === 0) { n++; if ([].concat(l.fallen || []).length) f++; } } return { rate: f / n, wins: wins / N }; };
test('십면매복에 걸린 편은 진 장수가 거의 달아나지 못한다. 이긴 비율은 그대로고, 이름난 말을 탄 장수는 뚫고 나간다', () => {
  const none = fell(null, null), shut = fell('simmyeon', null), mine = fell(null, 'simmyeon'), rode = fell('simmyeon', null, { b: ['xuhuang', 'zhanghe', 'caoren'].map(x => off(x, { items: [ITEMS.find(i => i.kind === 'horse').id] })) });
  assert.ok(shut.rate > none.rate + .15, `${none.rate.toFixed(2)} → ${shut.rate.toFixed(2)}`); assert.ok(Math.abs(shut.wins - none.wins) < .06); assert.ok(Math.abs(mine.rate - none.rate) < .05, '가둔 편은 달아날 수 있다'); assert.ok(Math.abs(rode.rate - none.rate) < .05);
});
test('반계는 십면매복을 풀기만 하고, 이간계는 책사가 더 뛰어나면 되돌린다', () => {
  const none = fell(null, null).rate, undone = fell('simmyeon', 'bangye', { wit: [60, 99] }); assert.ok(Math.abs(undone.rate - none) < .05); const back = (() => { let f = 0, n = 0; for (let k = 1; k <= N; k++) for (const l of fight(k * 7919, 'simmyeon', 'bangye', { wit: [60, 99] }).log) if (l.winner === 1) { n++; if ([].concat(l.fallen || []).length) f++; } return f / n; })(), base = (() => { let f = 0, n = 0; for (let k = 1; k <= N; k++) for (const l of fight(k * 7919, null, null).log) if (l.winner === 1) { n++; if ([].concat(l.fallen || []).length) f++; } return f / n; })(); assert.ok(Math.abs(back - base) < .05, '되돌려져 우리가 갇히지는 않는다');
  assert.deepEqual(fight(3, 'igan', null).igan, [{ back: false, wit: 70 }, null]); assert.deepEqual(fight(3, 'igan', 'bangye', { wit: [80, 90] }).igan, [null, { back: true, wit: 90 }]); assert.deepEqual(fight(3, 'igan', 'bangye', { wit: [90, 80] }).igan, [null, null]); assert.deepEqual(fight(3, 'igan', 'igan').igan.map(x => x.back), [false, false]); assert.deepEqual(fight(3, 'hwagong', 'bangye').igan, [null, null]);
});
test('싸운 장수만 싸웠다고 적는다', () => { for (let k = 1; k < 60; k++) { const r = fight(k, null, null), off_ = [0, 1].map(t => new Set(r.log.flatMap(l => [].concat(l.off[t])))); for (const t of [0, 1]) { assert.deepEqual([...r.fought[t]].sort(), [...off_[t]].sort()); assert.ok(r.fallen[t].every(id => r.fought[t].includes(id))); } } });
test('부대마다 고른 병종: 제 병종뿐이면 없는 것과 같고, 섞은 만큼 상성도 섞인다', () => {
  // 앞의 두 부대는 제 병종, 뒤의 두 부대는 kind를 든다
  const back = kind => ({ lanes: [0, 1, 2].map(() => ({ off: null, seats: Array.from({ length: 8 }, (_, k) => (k < 4 ? { f: k < 2 ? 0 : -12, l: k % 2 ? 7 : -7, kind: k < 2 ? null : kind, row: 0, gap: 1, shape: 'rows' } : null)) })) }), A = ['yujin', 'yuejin', 'lidian'].map(x => off(x, { troop: 'sword' })), B = ['xuhuang', 'zhanghe', 'caoren'].map(x => off(x, { troop: 'bow' }));
  for (let k = 1; k < 40; k++) for (const plan of [{ style: 'base' }, back(null), back('sword')]) assert.deepEqual(fight(k, null, null, { a: A, plan }), fight(k, null, null, { a: A }));
  const wins = plan => fell(null, null, { a: A, b: B, plan }).wins, pure = wins(null), spear = wins(back('spear')), bow = wins(back('bow')); for (const v of [spear, bow]) assert.ok(v < pure + .1 && v > pure - .35, [pure, spear, bow].join(' ')); assert.ok(bow > spear, `궁병 앞에서 창을 섞으면 손해다 ${bow} ${spear}`);
  assert.ok(Math.abs(wins({ style: 'bows' }) - bow) < .06, '밑그림 활 뒤로도 뒤의 절반이 활이다');
});
test('컴퓨터 군주들도 서로 이간계를 쓴다. 충성은 언제나 0에서 100 사이이고 천하는 같은 씨앗에서 똑같이 흐른다', () => {
  useWorld('y190'); const go = seed => { const w = World.create({ map: 'y190', lord: 'cao', seed, difficulty: 1 }); playGame(w, 'normal', { years: 5 }); return w; }, L = [1, 2, 3, 4, 5, 6].map(go), sown = L.flatMap(w => Object.values(w.s.officers).filter(o => o.sown)); assert.ok(sown.length >= 2, `${sown.length}명`);      // 다섯 해에 한 판마다 한두 명쯤이다(열여섯 판을 재어 1.9명)
  for (const w of L) for (const o of Object.values(w.s.officers)) assert.ok(o.loyal >= 0 && o.loyal <= 100 && Number.isInteger(o.loyal)); assert.deepEqual(go(1).save(), L[0].save());
});
