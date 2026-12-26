// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 장수가 설 자리와 우리 편의 진: 고른 것이 전투에 들어가고, 치른 다음에야 남는다.   node --test test/stand.test.mjs
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world/world.js';
import { useWorld, TERRAIN } from '../src/data/world.js';
import { OFFICER, OFFICERS } from '../src/data/officers.js';
import { postOf } from '../src/data/kits.js';
import { STYLES, SLOTS, seatAll, zoneOf } from '../src/battle/plan.js';
import { setVigor } from '../src/world/people.js';
import { sideFor, stand, planTip } from '../src/world/stand.js';
import { NEAR, castlesOf, isGate } from '../src/world/map.js';

useWorld('small'); beforeEach(() => { useWorld('small'); });
// 형주의 세 장수가 허창으로 가다 만나는 전투. 다른 군주들은 재워 둔다
const LINE = ['guanyu', 'zhangfei', 'zhaoyun'], BASE = { style: 'base' };
const still = (difficulty = 1) => { const w = World.create({ map: 'small', lord: 'liu', seed: 1, difficulty, seats: [{ name: '첫 번째 자리' }] }); w.s.ai = {}; w.finishJanuary(); w.s.armies = []; return w; };
const home = (w, id) => { const o = w.s.officers[id]; for (const c of Object.values(w.s.castles)) c.officers = c.officers.filter(x => x !== id); o.state = 'ok'; o.at = 'gangneung'; o.army = null; o.held = null; w.s.castles.gangneung.officers.push(id); };
const go = (w, ids = LINE) => { for (const id of ids) { home(w, id); setVigor(w.s, id, 1); } w.s.castles.gangneung.troops = 900; const r = w.march({ from: 'gangneung', to: 'heochang', officers: ids }); assert.notEqual(r?.ok, false, r?.why); for (let k = 0; k < 90; k++) { const e = w.advance(1).find(x => x.t === 'battle'); if (e) return e; } assert.fail('전투가 없음'); };
const over = (set, winner = 1, more = {}) => ({ winner, how: 'empty', rounds: 1, fallen: [[], []], troops: set.sides.map(S => Object.fromEntries(S.officers.map((o, k) => [o.id, S.troops[k]]))), hp: set.sides.map(S => Object.fromEntries(S.officers.map(o => [o.id, 1]))), log: [], ...more });
const of = (set, id) => [...set.sides[0].officers, ...set.sides[0].bench.map(x => x.off)].find(o => o.id === id), rec = (w, id) => w.s.officers[id];
// 손으로 짠 진: 첫째 장수의 두 부대만 자리를 정했고 뒤의 부대는 활을 들었다. 관우는 앞으로 끌어 두었다
const seat = (f, l, kind = null) => ({ f, l, kind, row: 0, gap: 1, shape: 'rows' }), lane = (seats, off = null) => ({ off, seats: Array.from({ length: SLOTS * 2 }, (_, k) => seats[k] || null) }), HAND = { lanes: [lane([seat(0, -6), seat(-9.5, 6, 'bow')], { f: 2, l: 0, id: 'guanyu' }), null, null] };

test('아무것도 고르지 않으면 장수는 갈래대로, 병사는 두 겹으로 선다. 적의 진도 미리 정해져 있다', () => {
  const w = still(), set = w.battleSetup(go(w)); for (const id of LINE) assert.equal(of(set, id).post, postOf(id)); assert.deepEqual(set.sides[0].plan, BASE); assert.ok(STYLES[set.sides[1].plan.style]);
});
test('고른 자리와 진이 전투에 들어간다. 고르기만 한 것은 남지 않는다', () => {
  const w = still(), ev = go(w, [...LINE, 'liubei']), pick = { officers: ['guanyu', 'zhangfei'], post: { guanyu: 'rear', zhaoyun: 'rear' }, plan: HAND }, set = w.battleSetup(ev, pick);
  assert.equal(of(set, 'guanyu').post, 'rear'); assert.equal(of(set, 'zhaoyun').post, 'rear', '나서지 않는 장수에게도'); assert.equal(of(set, 'zhangfei').post, 'front'); assert.deepEqual(set.sides[0].plan, HAND); assert.deepEqual(JSON.parse(JSON.stringify(set)), set, '그냥 JSON이다');
  const again = w.battleSetup(ev); assert.equal(of(again, 'guanyu').post, 'front'); assert.deepEqual(again.sides[0].plan, BASE); assert.equal(rec(w, 'guanyu').post, undefined); assert.equal(w.s.plan, undefined);
});
test('말이 안 되는 자리와 진은 없는 것으로 보고, 진 안의 이상한 값은 고친다', () => {
  const w = still(), ev = go(w), at = plan => w.battleSetup(ev, { post: { guanyu: 'middle' }, plan }); for (const p of [{ style: 'hakik' }, 'wings', 3, {}, [], { lanes: [] }, { lanes: [null, null, null] }]) { const set = at(p); assert.deepEqual(set.sides[0].plan, BASE, JSON.stringify(p)); assert.equal(of(set, 'guanyu').post, postOf('guanyu')); }
  const odd = at({ lanes: [lane([{ ...seat(-1e9, 1e9, 'cav'), row: 'x', gap: 9, shape: 'star' }])] }).sides[0].plan.lanes[0].seats[0]; assert.equal(odd.kind, null); assert.ok(odd.f > -230 && odd.l < 100 && odd.row === 0 && odd.gap === 1 && odd.shape === 'rows', JSON.stringify(odd));
});
test('치른 전투의 자리와 진을 기억한다: 저장에도 남고 다음 전투에서 먼저 골라져 있다', () => {
  const w = still(), ev = go(w), set = w.battleSetup(ev, { post: { guanyu: 'rear' }, plan: HAND });
  const x = World.load(JSON.stringify(w.save()));      // 싸우는 동안 저장했다가 이어 해도 같다
  for (const q of [w, x]) { q.applyBattle(ev, over(set)); assert.equal(rec(q, 'guanyu').post, 'rear'); assert.equal('post' in rec(q, 'zhaoyun'), false, '손대지 않은 장수에게는 적지 않는다'); assert.deepEqual(q.s.plan, HAND); }
  const y = World.load(JSON.stringify(x.save())); assert.deepEqual(y.save(), x.save()); y.s.armies = []; const e2 = go(y), again = y.battleSetup(e2); assert.equal(of(again, 'guanyu').post, 'rear'); assert.deepEqual(again.sides[0].plan, HAND);
  // 자리를 처음대로 되돌리면 저장에서도 지워진다
  const back = y.battleSetup(e2, { post: { guanyu: postOf('guanyu') }, plan: { style: 'wedge' } }); assert.equal(of(back, 'guanyu').post, postOf('guanyu')); y.applyBattle(e2, over(back)); assert.equal('post' in rec(y, 'guanyu'), false); assert.deepEqual(y.s.plan, { style: 'wedge' });
});
test('판과 판 사이에 바꾼 자리(result.post)와 진(result.plan)도 기억한다. 전투가 알려 주지 않으면 싸우기 앞서 고른 것이 남는다', () => {
  const w = still(), ev = go(w), set = w.battleSetup(ev, { post: { guanyu: 'rear' }, plan: { style: 'line' } }); w.applyBattle(ev, over(set, 1, { post: { guanyu: 'front', zhangfei: 'rear', zhaoyun: undefined }, plan: HAND })); assert.equal('post' in rec(w, 'guanyu'), false); assert.equal(rec(w, 'zhangfei').post, 'rear'); assert.equal('post' in rec(w, 'zhaoyun'), false); assert.deepEqual(w.s.plan, HAND);
  for (const plan of [undefined, null, { style: '없는 것' }]) { const v = still(), e = go(v); v.applyBattle(e, over(v.battleSetup(e, { plan: { style: 'line' } }), 1, { plan })); assert.deepEqual(v.s.plan, { style: 'line' }); }
});
test('컴퓨터의 장수는 활과 꾀가 뒤에, 힘이 앞에 선다. 우리에게 있던 때 고른 자리는 쓰지 않는다', () => {
  const at = id => sideFor({ ...OFFICER[id], target: null });
  for (const id of ['guanyu', 'dianwei', 'zhangfei', 'lvbu', 'zhaoyun', 'caoren', 'zhangliao']) assert.equal(at(id), 'front', id);
  for (const id of ['zhugeliang', 'zhouyu', 'huangzhong', 'simayi', 'caocao', 'guojia', 'lusu']) assert.equal(at(id), 'rear', id);
  for (const o of OFFICERS) if (o.troop === 'bow' && o.habit !== 'charge' && o.habit !== 'hunt') assert.equal(at(o.id), 'rear', o.name);
  assert.equal(sideFor({ ...OFFICER.simayi, target: 'liubei' }), 'front', '원한이 있으면 앞에 나선다');
  const w = still(), s = w.s; s.officers.caoren.post = 'rear'; assert.equal(stand(s, { ...OFFICER.caoren, target: null }, false, { post: { caoren: 'rear' } }).post, 'front');
  const ev = go(w); for (const o2 of w.battleSetup(ev).sides[1].officers) assert.equal(o2.post, sideFor(o2));
});
test('옛 저장의 진형과 둘째 병종은 버리고 그대로 이어진다', () => {
  const w = still(), ev = go(w); w.battleSetup(ev, { post: { guanyu: 'rear' } }); const now = w.save(), old = structuredClone(now), p = old.pending.pick; Object.assign(old, { form: 'hakik', form1: 'wonjin' }); old.officers.guanyu.second = 'bow'; old.officers.zhangfei.second = 'cav'; Object.assign(p, { formation: 'hakik', second: { guanyu: 'bow' } }); delete p.plan;
  const x = World.load(JSON.stringify(old)), want = structuredClone(now); delete want.pending.pick.plan; assert.deepEqual(x.save(), want); assert.deepEqual(World.load(JSON.stringify(x.save())).save(), want);
  const set = x.battleSetup(x.s.pending); assert.deepEqual(set.sides[0].plan, BASE); for (const S of set.sides) { assert.equal('formation' in S, false); for (const o of S.officers) assert.equal('second' in o, false); } x.applyBattle(x.s.pending, over(set)); assert.deepEqual(x.s.plan, BASE); assert.equal('form' in x.s, false);
  const bad = structuredClone(now); bad.plan = { style: 'hakik' }; assert.equal('plan' in World.load(bad).s, false, '읽을 수 없는 진은 없는 것으로 본다');
});
test('주인 없는 성을 지키는 성 사람들은 싸움을 배운 적이 없어서 언제나 두 겹으로만 선다', () => {
  let n = 0; for (const lord of ['liu', 'cao', 'jian']) for (const difficulty of [0, 1, 2]) {
    const w = World.create({ map: 'y190', lord, seed: 5, difficulty }), s = w.s; s.ai = {}; w.finishJanuary(); s.armies = []; const pair = castlesOf(s, lord).flatMap(a => NEAR[a].filter(b => !isGate(b.id) && !s.castles[b.id].f).map(b => [a, b.id]))[0]; if (!pair) continue;
    const [from, to] = pair, ids = s.castles[from].officers.slice(0, 2); for (const id of ids) setVigor(s, id, 1); s.castles[from].troops = 600; assert.ok(ids.length && w.march({ from, to, officers: ids }).ok); let ev = null; for (let k = 0; k < 120 && !ev; k++) ev = w.advance(1).find(x => x.t === 'battle');
    const set = w.battleSetup(ev); assert.ok(set.sides[1].mobs.length && !set.sides[1].officers.length); assert.deepEqual(set.sides[1].plan, BASE); n++;
  }
  assert.ok(n >= 3, String(n));
});
test('권하는 진은 나서는 장수들과 땅만으로 정해서 판과 판 사이에도 물을 수 있다. 어느 땅에서나 다 들어간다', () => {
  const S = ['sword', 100], R = ['spear', 130], B = ['bow', 100], ask = (land, keep, ...who) => planTip({ who: who.map(([troop, men]) => ({ troop, men })), land, keep }), at = (...x) => ask(...x).style;
  assert.equal(at('gate', false, S, R), 'deep'); assert.equal(at('bridge', false, B, B), 'deep'); assert.equal(at('gate', true, S, R), 'base'); assert.equal(at('gate', true, S, B), 'bows'); assert.equal(at('hill', false, R, B), 'bows'); assert.equal(at('plain', false, S), 'base'); assert.equal(at('plain', false, S, R), 'wings');
  for (const land of ['street', 'hall']) assert.equal(at(land, false, S, R), 'base', '성안에서는 벌려 서지 못한다'); assert.equal(at('plain', false), 'base', '아직 아무도 고르지 않았을 때');
  for (const land of Object.keys(TERRAIN)) for (const keep of [false, true]) for (const who of [[S], [R], [B], [S, R], [R, B], [B, B], [['sword', 200], ['spear', 200]], [['bow', 200], ['spear', 200]]]) {
    const a = ask(land, keep, ...who); assert.match(a.why, /[가-힣]/); assert.ok(seatAll({ style: a.style }, who.map(([troop, men], i) => ({ id: 'x' + i, troop, men, post: 'front' })), zoneOf(land, keep)).fits, `${land} ${keep} ${a.style} ${who}`);
  }
});
test('쉬움에서는 땅과 병사에 맞는 밑그림 하나를 까닭과 함께 권한다. 권하는 것이 먼저 골라져 있지는 않고, 다른 난이도에서는 권하지 않는다', () => {
  const w = still(0), S = w.battleSetup(go(w)).sides[0]; assert.equal(S.advice.plan.style, 'deep'); assert.deepEqual(S.plan, BASE); for (const d of [1, 2]) { const q = still(d); assert.equal(q.battleSetup(go(q)).sides[0].advice, null); }
  // 네 해를 살면서 만나는 싸움마다: 다리를 건너거나 성문을 칠 때는 깊게, 성문을 지킬 때는 날개를 권하지 않는다(땅이 얕다)
  const seen = new Set(); for (const lord of ['liu', 'cao', 'sun']) {
    const q = World.create({ map: 'small', lord, seed: 7, difficulty: 0 }), s = q.s;
    for (let g = 0; g < 4000 && s.day < 4 * 360; g++) {
      if (s.phase === 'january') { q.finishJanuary(); continue; } if (s.phase === 'captives') { q.decideCaptive(s.captives[0], 'release'); continue; }
      if (s.phase === 'battle') {
        const ev = s.pending, land = q.zones(ev)[2].terrain, a = q.battleSetup(ev).sides[0].advice.plan; assert.ok(STYLES[a.style], a.style); assert.match(a.why, /[가-힣]/); assert.doesNotMatch(a.why, /undefined|[A-Za-z0-9—]|요$|진형|기병|등급/);
        if (land === 'bridge' || (land === 'gate' && ev.attacker === 0)) assert.equal(a.style, 'deep'); else if (land === 'gate') assert.notEqual(a.style, 'wings'); seen.add(a.style); q.applyBattle(ev, q.quickBattle(ev)); continue;
      }
      if (s.phase !== 'flow') break; const x = s.day % 30 ? null : q.hints().act; if (x?.kind === 'march') q.march(x); q.advance(1);
    }
  }
  assert.ok(seen.size >= 2, [...seen].join(' '));
});
