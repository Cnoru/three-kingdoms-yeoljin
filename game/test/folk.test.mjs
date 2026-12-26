// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 사는 사람(인구) 시험: 성의 크기, 벌이, 늘고 줄기, 머물 자리와 손님, 예전 저장. 규칙은 src/world/folk.js에 있다
// 실행: node --test game/test/folk.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, T, menCap } from '../src/world/world.js';
import { CASTLES, CASTLE, useWorld } from '../src/data/world.js';
import * as F from '../src/world/folk.js';
import { castlesOf, goalOf, isFront } from '../src/world/map.js';
import { send, readyIn } from '../src/world/march.js';
import { growOf, crowded } from '../src/world/january.js';
import { playGame } from '../src/world/autoplay.js';
import { VERSION, ruleOf } from '../src/world/const.js';

useWorld('wide');
const make = (lord = 'liu', seed = 1, more = {}) => World.create({ lord, seed, difficulty: 0, ...more });
const still = (lord, seed, more) => { const w = make(lord, seed, more); w.s.ai = {}; w.finishJanuary(); return w; };
const put = (w, id, castle, f) => { const o = w.s.officers[id]; for (const c of Object.values(w.s.castles)) { c.officers = c.officers.filter(x => x !== id); c.jailed = c.jailed.filter(x => x !== id); } if (f) o.f = f; Object.assign(o, { state: 'ok', at: castle, army: null, held: null, loyal: 90 }); w.s.castles[castle].officers.push(id); };
// 세력 f의 성을 list로만 만든다. 나머지는 other에게 준다(장수도 함께 넘어간다)
const only = (w, f, list, other) => { for (const id of castlesOf(w.s, f)) if (!list.includes(id)) { const c = w.s.castles[id]; c.f = other; for (const x of c.officers) w.s.officers[x].f = other; } for (const id of list) { const c = w.s.castles[id]; if (c.f !== f) { for (const x of [...c.officers]) { w.s.officers[x].f = f; } c.f = f; } } };
const spare = (w, n, not = []) => Object.keys(w.s.officers).filter(id => !not.includes(id) && !['liubei', 'caocao', 'sunquan', 'liubiao', 'liuzhang', 'zhanglu', 'mateng'].includes(id) && w.s.officers[id].state === 'ok').slice(0, n);
const days = (w, n, on = () => {}) => { const out = []; for (let k = 0; k < n; k++) { out.push(...w.advance(1)); if (w.s.phase === 'january') { w.applySuggest(); w.finishJanuary(); } on(); } return out; };
const clean = t => { assert.match(t, /[가-힣]/); assert.doesNotMatch(t, /[A-Za-z]|—|–|undefined|NaN|  |[을를은는이가와과]\/|\(/, t); return t; };

test('성의 크기는 사는 사람으로 정해지고, 자리와 예비병과 나서는 장수가 거기서 나온다', () => {
  const w = still(), s = w.s; assert.deepEqual([0, 9.99e4, 1e5, 2.99e5, 3e5, 9e5].map(F.sizeFor), [0, 0, 1, 1, 2, 2]);
  for (const c of CASTLES) { const p = w.popOf(c.id), v = w.castle(c.id), st = s.castles[c.id]; assert.equal(p.size, F.sizeFor(st.pop)); assert.deepEqual([v.size, v.cap, p.room.max], [p.size, [T.CAP_SMALL, T.CAP, T.CAP_BIG][p.size], T.ROOM[p.size]], c.name); assert.ok(p.room.n <= p.room.max, `${c.name} ${p.room.n}/${p.room.max}`); assert.ok(p.at[0] <= p.pop && p.pop < p.at[1]); clean(p.text); clean(p.name); p.why.forEach(clean); if (p.next) { clean(p.next.gain); assert.equal(p.next.at, T.SIZE_AT[p.size + 1]); } else assert.equal(p.size, 2); }
  assert.deepEqual([0, 1, 2].map(k => F.manyIn(5, 5, k, false)), [3, 4, 5]); assert.equal(F.manyIn(3, 5, 2, true), 3); assert.equal(F.manyIn(4, 5, 0, true), 5);
});
test('첫날의 벌이는 예전과 같고, 사람이 네 배가 되면 벌이는 두 배가 된다', () => {
  for (const map of ['wide', 'small']) { const w = World.create({ map, lord: 'cao', seed: 3 }), s = w.s; for (const { id } of CASTLES) assert.equal(F.folkMul(s, id), 1, id);
    const id = 'heochang', c = s.castles[id], was = w.incomeOf(id), sum = () => { let n = 0; for (let k = 0; k < 12; k++) { n += growOf(s, id); s.day += 30; } s.day = 0; return n; }, men = sum(); c.pop *= 4; assert.ok(Math.abs(w.incomeOf(id) - was * 2) <= 1); assert.ok(Math.abs(sum() - men * 2) <= 2); }
  useWorld('wide');
});
test('농사가 좋고 조용할수록 사람이 많이 모이고, 적과 맞닿았거나 싸움이 지나간 곳은 더디다', () => {
  const year = (farm, hurt, front) => { const w = still('cao', 2), s = w.s, id = front ? 'wan' : 'heochang', c = s.castles[id]; assert.equal(isFront(s, id), front); c.pop = 2e5; c.farm = farm; if (hurt !== null) { s.day = 2000 + hurt; c.hurt = 2000; } for (let k = 0; k < 12; k++) F.popMonth(w); const p = w.popOf(id); return { k: c.pop / 2e5 - 1, why: p.why }; };
  const good = year(80, 800, false), poor = year(30, 800, false), hurt = year(80, 10, false), front = year(80, 800, true), all = [good, poor, hurt, front].map(x => (x.k * 100).toFixed(1)).join(' ');
  assert.ok(good.k > poor.k && good.k > hurt.k && good.k > front.k, all); for (const x of [good, poor, hurt, front]) assert.ok(x.k > .005 && x.k < .07, all);
  assert.ok(good.why.includes('농사가 좋아 사람이 모임')); assert.ok(poor.why.includes('농사가 서툴러 더디게 모임')); assert.ok(hurt.why.includes('싸움을 겪어 떠나는 사람이 있음')); assert.ok(front.why.includes('적과 맞닿아 떠나는 사람이 있음'));
});
test('1월의 농사에 사람이 모이고, 정치가 높을수록 많이 모인다. 여럿이 함께 하면 뒤의 사람은 절반씩 모은다', () => {
  const w = make('cao', 4), s = w.s, id = 'heochang', c = s.castles[id]; s.ai = {}; assert.ok(F.comers(s, id, 95) > F.comers(s, id, 60) && F.comers(s, id, 60) > F.comers(s, id, 40)); assert.ok(Math.abs(F.comers(s, id, 80, 1) * 2 - F.comers(s, id, 80)) <= 200);
  const [a] = c.officers.filter(x => x !== 'caocao').sort((x, y) => w.officer(y).stats.pol - w.officer(x).stats.pol), was = c.pop; for (const x of c.officers) w.assign(x, x === a ? 'farm' : 'train', id); const est = w.jobs(id).officers.find(x => x.id === a).est.farm; clean(est); w.finishJanuary(); assert.equal(c.pop, was + F.comers({ castles: { [id]: { pop: was } } }, id, w.officer(a).stats.pol)); assert.match(est, /사람/);
});
test('징병한 병사 한 명에 사람 열 명이 줄고, 사람이 바닥난 성에서는 더 모을 수 없다', () => {
  const w = make('cao', 4), s = w.s, id = 'heochang', c = s.castles[id]; s.ai = {}; c.gold = 3000; c.troops = 100; const pop = c.pop, men = c.troops; for (const x of c.officers) w.assign(x, 'recruit', id); w.finishJanuary(); const n = c.troops - men; assert.ok(n > 50); assert.equal(c.pop, pop - n * T.POP_MAN);
  const v = make('cao', 4), d = v.s.castles[id]; v.s.ai = {}; d.gold = 3000; d.troops = 100; d.pop = T.POP_MIN + 200; for (const x of d.officers) v.assign(x, 'recruit', id); v.finishJanuary(); assert.equal(d.troops, 120, '스무 명까지만'); assert.equal(d.pop, T.POP_MIN);
});
test('성을 지켜 내도 사람이 조금 떠나고, 빼앗기면 더 떠난다. 싸우지 않고 넘어간 성은 덜 떠난다', () => {
  const run = (win, empty) => { const w = still('liu', 3), s = w.s, c = s.castles.wan; if (empty) for (const x of [...c.officers]) put(w, x, 'heochang'); const pop = c.pop; w.march({ from: 'sinya', to: 'wan', officers: ['guanyu', 'zhangfei', 'zhaoyun'] }); let ev = null; for (let k = 0; k < 90 && !ev; k++) ev = w.advance(1).find(e => e.t === 'battle' || e.t === 'take'); if (ev.t === 'battle') { const set = w.battleSetup(ev); w.applyBattle(ev, { winner: win, fallen: win ? [set.sides[0].officers.map(o => o.id), []] : [[], set.sides[1].officers.map(o => o.id)], hp: [0, 1].map(t => Object.fromEntries(set.sides[t].officers.map(o => [o.id, t === win ? .8 : 0]))), lost: [0, 0], bouts: [], troops: set.sides.map((x, t) => Object.fromEntries(x.officers.map((o, k) => [o.id, t === win ? x.troops[k] : 0]))) }); } return { ev: ev.t, f: c.f, k: 1 - c.pop / pop, hurt: c.hurt, day: s.day }; };
  const kept = run(1), fell = run(0), left = run(0, true); assert.deepEqual([kept.f, fell.f, left.f, left.ev], ['cao', 'liu', 'liu', 'take']);
  assert.ok(Math.abs(kept.k - T.POP_SIEGE) < .006, `${kept.k}`); assert.ok(Math.abs(fell.k - T.POP_FALL) < .006, `${fell.k}`); assert.ok(Math.abs(left.k - T.POP_EMPTY) < .006, `${left.k}`); for (const x of [kept, fell, left]) assert.equal(x.hurt, x.day);
});
test('우리 성이 처음으로 새 크기가 되면 한 번만 알린다. 줄었다가 도로 커져도 다시 알리지 않는다', () => {
  const w = still('liu', 5), s = w.s, c = s.castles.sinya; c.pop = 299500; c.top = 1; const got = days(w, 60).filter(e => e.t === 'grown'); assert.equal(got.length, 1); const e = got[0]; assert.deepEqual([e.castle, e.size, e.name, e.stop], ['sinya', 2, '큰 성', undefined]); clean(e.text); clean(e.gain); assert.ok(e.text.includes(e.gain)); const n = s.news.filter(x => x.kind === 'grown'); assert.equal(n.length, 1); assert.ok(n[0].big && n[0].castle === 'sinya');
  c.pop = 299000; assert.equal(days(w, 60).filter(x => x.t === 'grown').length, 0); assert.ok(c.pop >= 3e5);
  const v = still('liu', 5), wan = v.s.castles.wan; wan.pop = 299800; assert.equal(days(v, 40).filter(x => x.t === 'grown').length, 0, '남의 성은 알리지 않는다'); assert.ok(wan.pop >= 3e5);
});
test('자리가 찬 성으로 간 장수는 앞사람부터 들어가고, 넘친 사람은 자리가 있는 가까운 성으로 마저 간다', () => {
  const w = still('cao', 6), s = w.s, small = 'wan', c = s.castles[small]; c.pop = 6e4; assert.equal(T.ROOM[F.sizeOf(s, small)], 5); for (const x of [...c.officers]) put(w, x, 'nakyang'); for (const x of spare(w, 3).filter(x => s.officers[x].f === 'cao')) put(w, x, small);
  const here = c.officers.length, left = F.roomLeft(s, small), ids = castlesOf(s, 'cao').filter(z => z !== small).flatMap(z => s.castles[z].officers).filter(x => x !== 'caocao').slice(0, left + 2); assert.ok(left >= 2); for (const x of ids) put(w, x, 'heochang');
  const view = w.marchView({ from: 'heochang', to: small, officers: ids }); assert.ok(view.notes.some(t => /자리/.test(t)), view.notes.join('|')); view.notes.forEach(clean); assert.ok(w.move(ids, 'heochang', small).ok); assert.equal(F.roomLeft(s, small), 0, '오는 장수의 자리도 센다');
  let e = null; for (let k = 0; k < 60 && !e; k++) e = w.advance(1).find(x => x.t === 'arrive'); clean(e.text); assert.match(e.text, /빈자리가 없어/); assert.deepEqual(c.officers.slice(here), ids.slice(0, left)); const on = s.armies.find(a => a.officers.includes(ids.at(-1))); assert.ok(on && on.kind === 'move' && on.f === 'cao'); assert.deepEqual(on.officers, ids.slice(left)); const goal = goalOf(on); days(w, 60); assert.ok(ids.slice(left).every(x => s.castles[goal].officers.includes(x)));
});
test('어디에도 자리가 없으면 손님으로 머문다: 일도 싸움도 맡지 않고, 자리가 나면 들어간다', () => {
  const w = still('liu', 7), s = w.s, c = s.castles.sinya; assert.deepEqual(castlesOf(s, 'liu'), ['sinya']); c.pop = 6e4; const five = c.officers.slice(0, 5), more = c.officers.slice(5); for (const x of more) { s.officers[x].f = 'free'; Object.assign(s.officers[x], { state: 'free', at: 'sinya' }); } c.officers = five; const x = more.find(y => y !== 'liubei');
  Object.assign(s.officers[x], { f: 'liu', state: 'ok', at: 'sinya', loyal: 90 }); const text = F.lodge(w, [x], 'sinya'); clean(text); assert.match(text, /손님/); assert.deepEqual(c.guests, [x]); assert.ok(F.isGuest(s, x)); assert.deepEqual([w.popOf('sinya').room.n, w.popOf('sinya').room.max], [5, 5]);
  assert.ok(!readyIn(s, 'sinya').includes(x)); assert.deepEqual(w.castle('sinya').guests, [x]); assert.equal(w.march({ from: 'sinya', to: 'wan', officers: [x] }).ok, false); clean(w.officer(x).where); assert.match(w.officer(x).where, /손님/); assert.deepEqual(World.load(w.save()).save(), w.save());
  days(w, 3); assert.deepEqual(c.guests, [x], '아직 자리가 없다'); F.unseat(s, five.at(-1)); Object.assign(s.officers[five.at(-1)], { f: 'free', state: 'free' }); const was = s.news.length; days(w, 1); assert.ok(c.officers.includes(x)); assert.equal(c.guests, undefined); assert.ok(s.news.slice(was).some(n => /자리가 나서/.test(clean(n.text))));
});
test('손님은 다른 성에 자리가 나면 그리로 간다. 적이 오는 성에는 자리가 없어도 들어간다', () => {
  const w = still('cao', 8), s = w.s, c = s.castles.wan; c.pop = 6e4; const five = spare(w, 99).filter(x => s.officers[x].f === 'cao').slice(0, 5); for (const x of [...c.officers]) put(w, x, 'nakyang'); for (const x of five) put(w, x, 'wan'); const extra = castlesOf(s, 'cao').filter(z => z !== 'wan').flatMap(z => s.castles[z].officers).find(x => x !== 'caocao');
  F.unseat(s, extra); s.officers[extra].at = 'wan'; c.guests = [extra]; days(w, 1); assert.equal(c.guests, undefined); const a = s.armies.find(y => y.officers.includes(extra)); assert.ok(a && a.kind === 'move' && goalOf(a) !== 'wan');
  // 적이 오고 있으면 손님도 자리를 받아 함께 막는다
  const v = still('cao', 8), t = v.s, d = t.castles.wan; d.pop = 6e4; for (const x of [...d.officers]) put(v, x, 'nakyang'); for (const x of five) put(v, x, 'wan'); const b = send(v, { f: 'liu', from: 'sinya', to: 'wan', officers: ['guanyu', 'zhangfei', 'zhaoyun'], troops: 150, kind: 'attack' }); b.day1 = t.day + 20; F.unseat(t, extra); t.officers[extra].at = 'wan'; d.guests = [extra]; days(v, 1); assert.ok(d.officers.includes(extra)); assert.equal(d.officers.length, 6);
});
test('방금 빼앗은 성에는 자리와 상관없이 모두 들어간다. 그 성에서 싸우러 나간 장수의 자리는 비워 둔다', () => {
  const w = still('liu', 9), s = w.s, c = s.castles.wan; c.pop = 6e4; for (const x of [...c.officers]) put(w, x, 'heochang'); for (const x of ['guanping', 'zhoucang']) if (s.officers[x].state !== 'ok') put(w, x, 'sinya', 'liu'); const go = ['guanyu', 'zhangfei', 'zhaoyun', 'guanping', 'zhoucang'], before = F.roomOf(s, 'sinya').n; assert.ok(w.march({ from: 'sinya', to: 'wan', officers: go }).ok); assert.equal(F.roomOf(s, 'sinya').n, before, '나간 장수의 자리도 센다');
  days(w, 60, () => {}); assert.equal(c.f, 'liu'); assert.ok(go.every(x => c.officers.includes(x)), c.officers.join());
});
test('장수가 자리의 합보다 많으면 모두의 마음이 식는다', () => { const w = still('cao', 2), s = w.s; assert.equal(crowded(s, 'cao'), 0); for (const id of castlesOf(s, 'cao')) s.castles[id].pop = 5e4; const n = Object.values(s.officers).filter(o => o.f === 'cao' && o.state === 'ok').length, max = castlesOf(s, 'cao').length * T.ROOM[0]; assert.equal(crowded(s, 'cao'), Math.min(T.LOYAL_CROWD_MAX, Math.round(Math.max(0, n - max) * T.LOYAL_CROWD))); assert.ok(n > max === crowded(s, 'cao') > 0); });
test('예전(3판) 저장에도 사람이 살고, 이어서 해도 벌이가 하루아침에 달라지지 않는다', () => {
  for (const map of ['wide', 'small']) { const w = World.create({ map, lord: 'cao', seed: 12, difficulty: 1 }); playGame(w, 'normal', { years: 3 }); const old = w.save(); old.v = 3; const plain = {}; for (const { id } of CASTLES) { const c = old.castles[id]; plain[id] = c.farm; delete c.pop; delete c.top; delete c.hurt; if (c.guests) { c.officers.push(...c.guests); delete c.guests; } } old.ties = map === 'wide' ? [{ a: 'liu', b: 'biao', why: '같은 집안' }] : []; for (const k of ['pacts', 'bonds', 'faith', 'envoys', 'plea', 'lastPlea', 'mail']) delete old[k];
    const x = World.load(JSON.stringify(old)), s = x.s; assert.equal(s.v, VERSION); for (const { id } of CASTLES) { const k = F.folkMul(s, id) * (1 + ruleOf(s, 'AGE') * 3) / (1 + (map === 'wide' ? .035 : 0) * 3); assert.ok(Math.abs(k - 1) < .02, id + ' ' + k); assert.ok(s.castles[id].pop >= CASTLE[id].pop); assert.equal(s.castles[id].farm, plain[id]); assert.equal(s.castles[id].officers.length, old.castles[id].officers.length); } const r = playGame(x, 'normal', { years: 6 }); assert.ok(r); assert.deepEqual(World.load(x.save()).save(), x.save()); }
  useWorld('wide');
});
test('여러 해를 굴려도 사람이 끝없이 늘거나 사라지지 않고, 자리의 셈이 맞다', () => {
  const w = make('sun', 21, { difficulty: 1 }), from = CASTLES.reduce((n, c) => n + c.pop, 0); playGame(w, 'normal', { years: 12, onYear: x => { const s = x.s; for (const { id } of CASTLES) { const c = s.castles[id]; assert.ok(Number.isInteger(c.pop) && c.pop >= T.POP_MIN, `${id} ${c.pop}`); for (const y of c.guests || []) { assert.equal(s.officers[y].at, id); assert.ok(!c.officers.includes(y)); } assert.ok(c.troops <= F.capMen(s, id) + 5 * 200); } } });
  const s = w.s, now = CASTLES.reduce((n, c) => n + s.castles[c.id].pop, 0); assert.ok(now > from * .9 && now < from * 1.9, `${from} → ${now}`); for (const id of Object.keys(s.officers)) { const o = s.officers[id]; if (o.state === 'march') assert.ok(s.armies.find(a => a.id === o.army).men[id] <= menCap(o) || s.armies.find(a => a.id === o.army).kind === 'move'); }
});
