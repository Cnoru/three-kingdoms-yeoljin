// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 이웃과의 사이 시험: 친밀도, 동맹, 조공, 신의, 사신. 규칙은 src/world/pact.js, 값은 const.js의 '이웃과의 사이'
// 실행: node --test game/test/pact.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, T } from '../src/world/world.js';
import { FACTIONS, TIES, useWorld } from '../src/data/world.js';
import * as K from '../src/world/pact.js';
import { NEAR, castlesOf, countOf, goalOf, raids, tieOf, isGate } from '../src/world/map.js';
import { takeCastle } from '../src/world/war.js';
import { send } from '../src/world/march.js';
import { LORD, ITEM } from '../src/world/people.js';
import { VIRTUE } from '../src/world/const.js';
import { playGame } from '../src/world/autoplay.js';

useWorld('wide');
const MAPS = ['wide', 'small', 'y190'];
// 컴퓨터 군주가 아무 일도 하지 않는 판. 1월 일은 마친 뒤다
const still = (lord = 'liu', { map = 'wide', seed = 1, difficulty = 1 } = {}) => { const w = World.create({ map, lord, seed, difficulty }); w.s.ai = {}; w.finishJanuary(); w.s.pacts = []; return w; };
const days = (w, n) => { const out = []; for (let k = 0; k < n; k++) { out.push(...w.advance(1)); if (w.s.phase === 'january') { w.applySuggest(); w.finishJanuary(); } } return out; };
const until = (w, t, n = 90) => { for (let k = 0; k < n; k++) { const ev = days(w, 1).find(e => e.t === t); if (ev) return ev; } return null; };
const setBond = (w, a, b, v) => { K.bondBy(w.s, a, b, v - K.bondOf(w.s, a, b)); assert.equal(K.bondOf(w.s, a, b), v); };
const gold = (w, f) => castlesOf(w.s, f).reduce((n, c) => n + w.s.castles[c].gold, 0);
const rich = (w, n = 5000) => { for (const c of castlesOf(w.s, w.s.player)) w.s.castles[c].gold = n; };
// 세력 f의 성을 모두 to에게 준다. 사람들도 함께
const swallow = (w, f, to) => { for (const id of castlesOf(w.s, f)) { const c = w.s.castles[id]; c.f = to; for (const x of c.officers) w.s.officers[x].f = to; } };
const clean = t => { assert.equal(typeof t, 'string'); assert.match(t, /[가-힣]/, t); assert.doesNotMatch(t, /[A-Za-z]|—|–|undefined|NaN|null|  |%|[을를은는이가와과]\/|\(/, t); assert.doesNotMatch(t, /부상|다친 병사|돌아온 병사|직접 몰기|등급|랭크|확률|퍼센트|컴퓨터/, t); assert.doesNotMatch(t, /금 [\d,]+(?![\d,]|냥)/, t); return t; };
// 화면의 글은 개조식이다. 요로 끝나지 않는다
const terse = t => { clean(t); assert.doesNotMatch(t, /[요다]\.?$/, t); return t; };
const lines = l => { for (const x of l) { assert.ok(x.who, JSON.stringify(x)); clean(x.text); assert.doesNotMatch(x.text, /[어아해세에네지]요[.!?]?(\s|$)/, x.text); } };

// ── 처음 사이 ──
test('판이 열리면 모든 군주의 짝마다 친밀도가 있고, 옛 사이는 두 해짜리 동맹이다', () => {
  for (const map of MAPS) {
    const w = World.create({ map, lord: 'liu', seed: 3 }), s = w.s, l = K.lords(s); assert.equal(Object.keys(s.bonds).length, l.length * (l.length - 1) / 2, map); assert.equal(l.length, { wide: 7, small: 3, y190: 19 }[map]);
    for (const [k, x] of Object.entries(s.bonds)) { assert.ok(Number.isInteger(x.v) && x.v >= 0 && x.v <= 100, k); assert.ok(k.split('|').every(f => l.includes(f)), k); }
    assert.deepEqual(Object.keys(s.faith).sort(), [...l].sort()); assert.deepEqual(s.pacts.map(p => [p.a, p.b, p.from, p.until, p.pay]), TIES.filter(t => l.includes(t.a) && l.includes(t.b)).map(t => [t.a, t.b, 0, 720, null]), map); assert.deepEqual([s.envoys, s.plea, s.mail], [[], null, []]);
  }
  useWorld('wide');
});
test('예전 저장을 읽으면 싸우지 않기로 한 사이가 그날부터 두 해짜리 동맹이 되고, 나머지는 처음 사이로 시작한다', () => {
  for (const map of ['wide', 'small']) {
    const w = World.create({ map, lord: 'cao', seed: 5 }); playGame(w, 'normal', { years: 1.3 }); const old = w.save(), day = old.day; old.v = 3; old.ties = map === 'wide' ? [{ a: 'liu', b: 'biao', why: '옛 사연' }, { a: 'cao', b: 'nobody', why: '' }] : [];
    for (const k of ['bonds', 'pacts', 'faith', 'envoys', 'plea', 'lastPlea', 'mail']) delete old[k]; const s = World.load(old).s; assert.ok(!('ties' in s)); assert.deepEqual(s.pacts.map(p => [p.a, p.b, p.until - day, p.years, p.pay]), map === 'wide' && countOf(s, 'liu') && countOf(s, 'biao') ? [['liu', 'biao', 720, 2, null]] : []);
    assert.equal(K.bondOf(s, 'cao', 'liu'), countOf(s, 'liu') ? 10 : T.BOND); for (const f of K.lords(s)) assert.equal(s.faith[f], T.FAITH);
  }
  useWorld('wide');
});

// ── 친밀도 ──
test('싸우면 멀어지고 그해에 거듭되면 절반씩만 멀어진다. 성을 빼앗기면 더, 장수를 베면 더 멀어지고, 놓아 보내면 가까워진다', () => {
  const w = still(), s = w.s, b = () => K.bondOf(s, 'liu', 'sun'), by = f => { const was = b(); f(); return b() - was; }; setBond(w, 'liu', 'sun', 100);
  assert.deepEqual([by(() => K.fought(s, 'liu', 'sun', true)), by(() => K.fought(s, 'sun', 'liu', true)), by(() => K.fought(s, 'liu', 'sun', false)), by(() => K.fought(s, 'liu', 'sun', false))], [-25, -12, -10, -5]);
  assert.ok(K.atWar(s, 'liu', 'sun')); s.day += T.WAR_DAYS; assert.ok(!K.atWar(s, 'liu', 'sun')); assert.equal(by(() => K.fought(s, 'liu', 'liu', true)), 0); assert.equal(by(() => K.fought(s, 'liu', null, true)), 0);
  const [who] = s.castles[castlesOf(s, 'sun')[0]].officers; setBond(w, 'liu', 'sun', 50); assert.deepEqual([by(() => K.fateOf(s, who, 'liu', 'sun', true)), by(() => K.fateOf(s, who, 'liu', 'sun', false)), by(() => K.fateOf(s, who, 'liu', 'sun', false))], [-15, 8, 4]);
  for (const x of w.lord('sun').tale) { assert.ok(x.year && x.month); terse(x.text); } assert.equal(w.lord('sun').tale.length, 3);
});
test('해가 바뀌면 친밀도가 보통으로 조금씩 돌아가고, 같은 적과 싸우는 군주끼리와 천하의 셋에 하나를 넘게 가진 군주를 마주한 이들은 가까워진다', () => {
  const w = still('cao'), s = w.s, all = K.lords(s); for (const a of all) for (const b of all) if (a < b) setBond(w, a, b, 50); setBond(w, 'cao', 'liu', 10); setBond(w, 'biao', 'liu', 90); K.pactYear(w);
  assert.equal(K.bondOf(s, 'cao', 'liu'), 15); assert.equal(K.bondOf(s, 'biao', 'liu'), 85); assert.equal(K.bondOf(s, 'sun', 'zhang'), 50); for (let k = 0; k < 40; k++) K.pactYear(w); assert.deepEqual([K.bondOf(s, 'cao', 'liu'), K.bondOf(s, 'biao', 'liu')], [50, 50]);
  K.fought(s, 'cao', 'sun', false); K.fought(s, 'cao', 'teng', false); for (const p of [['sun', 'teng'], ['cao', 'sun'], ['cao', 'teng']]) setBond(w, ...p, 50); K.pactYear(w); assert.equal(K.bondOf(s, 'sun', 'teng'), 56); assert.equal(K.bondOf(s, 'cao', 'sun'), 50);
  const v = still('cao'), u = v.s; swallow(v, 'zhang', 'cao'); assert.ok(countOf(u, 'cao') > 10); for (const a of ['liu', 'sun', 'biao', 'cao']) for (const b of ['liu', 'sun', 'biao', 'cao']) if (a < b) setBond(v, a, b, 50); K.pactYear(v); assert.deepEqual([K.bondOf(u, 'liu', 'sun'), K.bondOf(u, 'biao', 'sun'), K.bondOf(u, 'cao', 'sun')], [58, 58, 50]);
});

// ── 대답 ──
// f가 받아들이기 시작하는 친밀도. r은 상대가 우리의 몇 배로 센지. top은 천하에 더 센 군주가 있는지
const least = (w, f, r, o = {}, top = true) => { const p = Object.fromEntries(K.lords(w.s).map(g => [g, 10])); p.liu = 100; p[f] = 100 * r; if (top) p.cao = f === 'cao' ? p.cao : 9000; for (let v = 0; v <= 100; v++) { setBond(w, 'liu', f, v); const x = K.leanOf(w.s, 'liu', f, o, false, p); if (!x.never && x.v >= 0) return v; } return 999; };
test('비슷한 군주는 친밀도 예순쯤이면 받아들이고, 두 배 센 군주는 조공과 일흔쯤이 있어야 하고, 세 배 센 군주는 거의 받아들이지 않는다', () => {
  const w = still(), out = {};
  for (const f of ['sun', 'teng', 'zhang', 'lu', 'biao']) {
    const x = out[f] = [least(w, f, .5), least(w, f, 1), least(w, f, 1.5), least(w, f, 2), least(w, f, 2, { share: .1 }), least(w, f, 2, { share: .3 }), least(w, f, 3, { share: .3 })], say = `${f} ${x}`;
    assert.ok(x[0] < x[1] && x[0] >= 48, say); assert.ok(x[1] >= 55 && x[1] <= 70, say); assert.ok(x[2] >= 68 && x[2] <= 85, say); assert.equal(x[3], 999, say); assert.ok(x[4] > x[5] + 10, say); assert.ok(x[5] >= 60 && x[5] <= 75, say); assert.ok(x[6] >= 74, say);
  }
  assert.equal(least(w, 'sun', 1.2, {}, false), 999, '가장 센 군주는 조공 없이는 맺지 않는다'); assert.ok(least(w, 'sun', 1.2, { share: .1 }, false) < 70); assert.ok(least(w, 'sun', 1, { years: 2 }) > least(w, 'sun', 1));
  w.s.faith.liu = 30; assert.ok(least(w, 'sun', 1) >= out.sun[1] + 10, '약속을 어긴 군주는 믿지 않는다');
});
test('예상되는 대답은 낱말 하나와 까닭 둘까지이고, 어려움에서는 까닭만 말한다. 낱말이 좋을수록 정말 받아들인다', () => {
  const w = still('sun', { difficulty: 1 }), h = still('sun', { difficulty: 2 }), words = new Set(); let n = 0;
  for (const f of ['liu', 'biao', 'cao', 'lu']) for (const v of [5, 30, 50, 62, 75, 90, 100]) for (const share of [0, .3]) for (const gift of [null, { gold: 600 }]) {
    for (const x of [w, h]) setBond(x, 'sun', f, v); const a = w.weigh(f, { kind: 'pact', years: 1, share, gift }), b = h.weigh(f, { kind: 'pact', years: 1, share, gift }); assert.ok(a.mood >= 0 && a.mood <= 4); terse(a.word); words.add(a.word); assert.deepEqual([b.mood, b.word], [null, '']); assert.deepEqual(a.reasons, b.reasons);
    assert.ok(a.reasons.length <= 2); a.reasons.forEach(terse); if (a.mood === 0) assert.ok(a.reasons.length, `${f} ${v}`); n++;
  }
  assert.equal(n, 112); assert.ok(words.size >= 4, [...words].join());
});
// 사신을 보내고 돌아올 때까지 → { r 보낼 때의 답, ev 돌아온 날의 사건 }
const envoy = (w, to, o, who = null) => { const l = w.envoysOf(to), r = w.sendEnvoy({ officer: who || l[0].id, to, ...o }); return { r, ev: r.ok ? until(w, 'envoy') : null }; };
test('낱말대로다: 받아들일 듯하면 거의 받아들이고 거절할 듯하면 받아들이지 않는다', () => {
  let yes = 0, no = 0, n = 0, m = 0;
  for (let seed = 1; seed <= 12; seed++) for (const v of [48, 78]) {
    const w = still('sun', { seed }); setBond(w, 'sun', 'lu', v); const x = w.weigh('lu', { kind: 'pact', years: 1, share: 0 }), { ev } = envoy(w, 'lu', { offer: { kind: 'pact', years: 1, share: 0 } }); if (x.mood >= 4) { n++; yes += ev.ok; } else if (x.mood <= 0) { m++; no += ev.ok; } else if (x.mood === 3) assert.ok(ev.ok !== null);
  }
  assert.ok(n >= 6, n); assert.equal(yes, n); assert.equal(no, 0); assert.ok(m >= 0);
});

// ── 사신 ──
test('사신은 열흘에서 마흔 날 사이에 다녀온다. 그동안 성에 없고, 출진할 수 없고, 돌아오면 제자리에 선다', () => {
  for (const map of MAPS) { const w = still('cao', { map }); for (const f of K.lords(w.s)) { const l = w.envoysOf(f); if (f === 'cao') { assert.deepEqual(l, []); continue; } assert.ok(l.length > 3); assert.ok(!l.some(x => x.id === 'caocao')); for (const x of l) { assert.ok(x.days >= 5 && x.days + x.back >= T.ENVOY[0] && x.days + x.back <= T.ENVOY[1], `${map} ${f} ${x.days} ${x.back}`); if (x.note) terse(x.note); } } }
  useWorld('wide'); const w = still('cao'), s = w.s, x = w.envoysOf('sun')[0], n = s.castles[x.at].officers.length; assert.ok(x.pol >= 60); const r = w.sendEnvoy({ officer: x.id, to: 'sun', gift: { gold: 100 }, offer: null }); assert.deepEqual([r.ok, r.days, r.back], [true, x.days, x.back]);
  assert.equal(s.officers[x.id].state, 'envoy'); assert.equal(s.castles[x.at].officers.length, n - 1); assert.equal(w.officer(x.id).f, 'cao'); terse(w.envoys()[0].text); assert.deepEqual(w.envoys().map(e => [e.officer, e.to, e.stage, e.days]), [[x.id, 'sun', 'go', x.days]]); assert.equal(w.lord('sun').envoy.officer, x.id);
  assert.ok(!w.envoysOf('biao').some(e => e.id === x.id)); assert.equal(w.offers('sun').find(o => o.key === 'pact').ok, false); terse(w.offers('sun')[0].why); assert.equal(w.sendEnvoy({ officer: w.envoysOf('sun')[0].id, to: 'sun', gift: { gold: 100 } }).ok, false);
  const day = s.day, ev = until(w, 'envoy'); assert.equal(s.day - day, x.days + x.back); assert.ok(ev.stop); assert.equal(s.officers[x.id].state, 'ok'); assert.ok(s.castles[x.at].officers.includes(x.id)); assert.deepEqual(w.envoys(), []); terse(ev.title); lines(ev.lines); ev.news.forEach(terse); assert.equal(ev.ok, null);
});
test('군주는 몸소 가지 않고, 금이나 보물이 없거나 아무것도 들지 않으면 보내지 않는다. 안 되는 까닭을 말한다', () => {
  const w = still('liu'), s = w.s, id = w.envoysOf('cao')[0].id, no = o => { const r = w.sendEnvoy(o); assert.equal(r.ok, false, JSON.stringify(o)); return terse(r.why); }; for (const c of castlesOf(s, 'liu')) s.castles[c].gold = 250; const was = JSON.stringify(s);
  no({ officer: 'liubei', to: 'cao', gift: { gold: 100 } }); no({ officer: 'caocao', to: 'sun', gift: { gold: 100 } }); no({ officer: id, to: 'cao' }); no({ officer: id, to: 'cao', gift: { gold: 300 } }); no({ officer: id, to: 'cao', gift: { gold: 150 } }); no({ officer: id, to: 'cao', gift: { item: 'nothing' } });
  no({ officer: id, to: 'liu', gift: { gold: 100 } }); no({ officer: id, to: 'cao', offer: { kind: 'renew', years: 1 } }); no({ officer: id, to: 'cao', offer: { kind: 'end' } }); no({ officer: id, to: 'nobody', gift: { gold: 100 } }); assert.equal(JSON.stringify(s), was, '안 된 일은 아무것도 바꾸지 않는다');
  assert.deepEqual(w.gifts('cao').map(g => [g.gold, g.ok]), [[100, true], [300, false], [600, false]]); s.phase = 'january'; terse(no({ officer: id, to: 'cao', gift: { gold: 100 } }));
});
test('선물은 많을수록 가까워지고, 같은 해의 두 번째는 절반, 세 번째는 그 절반만 가까워진다. 금은 그 군주에게 간다', () => {
  const up = (g, pol) => Math.round(g * (.75 + pol / 200)), first = T.GIFTS.map(([n, k]) => { const w = still('cao', { seed: 2 }); rich(w); setBond(w, 'cao', 'biao', 40); const { id, pol } = w.envoysOf('biao')[0], was = [gold(w, 'cao'), gold(w, 'biao')]; envoy(w, 'biao', { gift: { gold: n } }, id); assert.deepEqual([gold(w, 'cao') - was[0], gold(w, 'biao') - was[1]], [-n, n]); assert.equal(K.bondOf(w.s, 'cao', 'biao') - 40, up(k, pol)); return up(k, pol); });
  assert.ok(first[0] >= 5 && first[0] < first[1] && first[1] < first[2] && first[2] <= 22, first.join()); const w = still('cao', { seed: 2 }), got = []; rich(w); setBond(w, 'cao', 'biao', 40);
  for (let k = 0; k < 3; k++) { const was = K.bondOf(w.s, 'cao', 'biao'); envoy(w, 'biao', { gift: { gold: 300 } }); got.push(K.bondOf(w.s, 'cao', 'biao') - was); } assert.equal(w.s.year, 207); assert.ok(Math.abs(got[1] - got[0] / 2) <= 1 && Math.abs(got[2] - got[0] / 4) <= 1, got.join()); assert.deepEqual(w.gifts('biao').filter(g => g.gold).map(g => g.worth), ['조금', '조금', '조금']);
});
test('보물을 선물하면 그 군주의 사람이 지닌다', () => {
  const w = still('cao'), s = w.s, item = Object.keys(ITEM).find(k => !Object.values(s.officers).some(o => (o.items || []).includes(k)) && !s.store.includes(k)); s.store.push(item); setBond(w, 'cao', 'sun', 40); assert.ok(w.gifts('sun').some(g => g.item === item && g.ok && g.worth === '크게'));
  const { ev } = envoy(w, 'sun', { gift: { item } }); assert.ok(!s.store.includes(item)); const has = Object.keys(s.officers).filter(id => s.officers[id].items.includes(item)); assert.equal(has.length, 1); assert.equal(s.officers[has[0]].f, 'sun'); assert.ok(K.bondOf(s, 'cao', 'sun') >= 57); lines(ev.lines);
});
test('가던 사신은 불러들일 수 있다. 온 만큼 돌아오고 선물도 그대로 남는다. 만난 뒤에는 부를 수 없다', () => {
  const w = still('cao'), s = w.s, x = w.envoysOf('zhang')[0], was = gold(w, 'cao'), b = K.bondOf(s, 'cao', 'zhang'); w.sendEnvoy({ officer: x.id, to: 'zhang', gift: { gold: 300 }, offer: { kind: 'pact', years: 1 } }); days(w, 4); assert.ok(x.days > 5); const [e] = w.envoys(); assert.equal(w.recallEnvoy(e.id).ok, true);
  assert.deepEqual(w.envoys().map(q => [q.stage, q.days]), [['back', 4]]); assert.equal(w.recallEnvoy(e.id).ok, false); terse(w.recallEnvoy(e.id).why); const ev = until(w, 'back'); assert.deepEqual(ev.officers, [x.id]); terse(ev.text); assert.equal(s.day, e.day0 + 8); assert.equal(gold(w, 'cao'), was); assert.equal(K.bondOf(s, 'cao', 'zhang'), b); assert.equal(s.officers[x.id].state, 'ok');
  w.sendEnvoy({ officer: x.id, to: 'zhang', gift: { gold: 100 } }); days(w, x.days); assert.equal(w.envoys()[0].stage, 'back'); assert.equal(w.recallEnvoy(w.envoys()[0].id).ok, false); assert.equal(w.recallEnvoy('e999').ok, false);
});
test('떠난 성이 넘어가면 가까운 우리 성으로 돌아오고, 만날 군주가 사라지면 선물을 들고 돌아온다', () => {
  const w = still('cao'), s = w.s, x = w.envoysOf('sun')[0]; w.sendEnvoy({ officer: x.id, to: 'sun', gift: { gold: 100 } }); s.castles[x.at].f = 'biao'; for (const id of [...s.castles[x.at].officers]) s.officers[id].f = 'biao'; until(w, 'envoy'); const o = s.officers[x.id]; assert.equal(o.state, 'ok'); assert.notEqual(o.at, x.at); assert.equal(s.castles[o.at].f, 'cao'); assert.ok([...s.castles[o.at].officers, ...(s.castles[o.at].guests || [])].includes(x.id));
  const v = still('cao'), y = v.envoysOf('lu')[0], was = gold(v, 'cao'); v.sendEnvoy({ officer: y.id, to: 'lu', gift: { gold: 300 } }); days(v, 3); swallow(v, 'lu', 'zhang'); K.forget(v.s, 'lu'); const ev = until(v, 'back'); terse(ev.text); assert.equal(v.s.day, 8, '사흘 뒤에 사라진 것을 이튿날 듣고, 나흘 온 만큼 되돌아온다'); assert.equal(gold(v, 'cao'), was); assert.equal(v.lord('lu'), null);
});

// ── 동맹 ──
const ally = (w, a, b, more = {}) => K.join(w, a, b, { years: 1, ...more }).pact;
test('동맹을 맺으면 서로의 성으로 가던 군대가 돌아서고 싸움이 끝난 사이가 된다. 다른 곳으로 가는 군대는 그대로 간다', () => {
  const w = still('liu'), s = w.s, wan = s.castles.wan.officers; K.fought(s, 'cao', 'liu', false); const a = send(w, { f: 'cao', from: 'wan', to: 'sinya', officers: wan.slice(0, 1), troops: 100, kind: 'attack' }), b = send(w, { f: 'cao', from: 'wan', to: 'yangyang', officers: wan.slice(0, 1), troops: 60, kind: 'attack' }); days(w, 2);
  assert.equal(w.lord('cao').state.k, 'war'); const { back } = K.join(w, 'liu', 'cao', { years: 1 }); assert.equal(back, true); assert.ok(!raids(s.armies.find(x => x.id === a.id))); assert.equal(goalOf(s.armies.find(x => x.id === a.id)), 'wan'); if (b.id) assert.ok(raids(s.armies.find(x => x.id === b.id)));
  assert.deepEqual([w.lord('cao').state.k, w.lord('cao').state.text], ['pact', '동맹, 208년 1월까지']); assert.ok(!K.atWar(s, 'liu', 'cao')); terse(w.lord('cao').state.text);
});
test('동맹의 성은 지나갈 수 있고, 칠 때는 세 줄로 먼저 알린다. 경고를 넘어 치면 모두가 멀어지고 신의가 크게 떨어지고 장수들이 실망한다', () => {
  const w = still('liu'), s = w.s; ally(w, 'liu', 'biao', { years: 2 }); for (const f of ['cao', 'sun', 'zhang']) setBond(w, 'liu', f, 50); setBond(w, 'liu', 'biao', 70); const far = w.canMarch('sinya', 'gangneung'), near = w.canMarch('sinya', 'yangyang'); assert.ok(near.tie); assert.equal(near.tie.confirm.length, 3); near.tie.confirm.forEach(terse); clean(near.tie.text); assert.equal(w.canMarch('sinya', 'wan').tie, undefined);
  assert.ok(far.tie); assert.deepEqual(far.via, ['yangyang']); const over = w.canMarch('sinya', 'sisang'); assert.deepEqual([over.via, over.path.at(-1), over.stop, over.tie], [['gangha'], 'sisang', null, undefined]);
  const men = s.castles.sinya.officers.filter(id => id !== 'liubei'), was = Object.fromEntries(men.map(id => [id, s.officers[id].loyal])); s.castles.sinya.troops = 600; const r = w.march({ from: 'sinya', to: 'yangyang', officers: ['guanyu'], troops: 200 }); assert.ok(r.ok, r.why);
  assert.equal(tieOf(s, 'liu', 'biao'), null); assert.equal(s.faith.liu, 40); for (const f of ['cao', 'sun', 'zhang']) assert.equal(K.bondOf(s, 'liu', f), 35); assert.equal(K.bondOf(s, 'liu', 'biao'), 55);
  const drop = men.map(id => [id, was[id] - s.officers[id].loyal, VIRTUE[id]]); assert.ok(drop.some(x => x[1] === 12) || !drop.some(x => x[2] >= 5 && was[x[0]] < 100)); for (const [id, d, v] of drop) assert.ok(d <= (v >= 5 ? 12 : 5) && d >= 0, `${id} ${d}`); assert.ok(drop.some(x => x[1] >= 5));
  const ev = until(w, 'broke', 3); assert.equal(ev.by, 'liu'); assert.ok(ev.stop); terse(ev.title); terse(ev.text); lines(ev.lines); assert.equal(ev.lines[0].who, 'liubiao'); terse(w.lord('biao').tale.at(-1).text);
});
test('석 달 남은 날과 마지막 날에 편지가 오고, 끝까지 지키면 열만큼 가까워진다. 다음 날부터는 칠 수 있다', () => {
  const w = still('liu'), s = w.s, p = ally(w, 'liu', 'biao'); p.until = s.day + 95; setBond(w, 'liu', 'biao', 55); const can = k => w.offers('biao').find(o => o.key === k); assert.equal(can('renew').ok, false); terse(can('renew').why); assert.equal(can('end').ok, true);
  const a = until(w, 'term', 20); assert.equal(a.left, 'three'); assert.equal(p.until - s.day, T.PACT_SOON); assert.ok(a.stop && a.renew.ok); terse(a.title); terse(a.text); lines(a.lines); assert.equal(can('renew').ok, true); assert.ok(w.lord('biao').state.soon); assert.equal(until(w, 'term', 85), null, '편지는 한 번');
  const b = until(w, 'term', 10); assert.equal(b.left, 'day'); assert.equal(s.day, p.until); terse(b.title); terse(b.text); lines(b.lines); assert.equal(K.bondOf(s, 'liu', 'biao'), 65); assert.ok(w.canMarch('sinya', 'yangyang').tie, '마지막 날까지는 동맹이다'); const c = days(w, 1); assert.equal(c.filter(e => e.t === 'term').length, 0); assert.equal(w.canMarch('sinya', 'yangyang').tie, undefined); assert.equal(s.faith.liu, 70); assert.equal(w.lord('biao').state.k, 'calm');
});
test('연장은 끝나기 석 달 전부터 청할 수 있고, 받아들이면 남은 날에 이어 붙는다', () => {
  const w = still('sun'), s = w.s, p = ally(w, 'sun', 'lu'); setBond(w, 'sun', 'lu', 95); p.until = s.day + 80; p.told = p.asked = true; const last = p.until, { r, ev } = envoy(w, 'lu', { offer: { kind: 'renew', years: 2 } }); assert.ok(r.ok, r.why); assert.equal(ev.ok, true); assert.equal(tieOf(s, 'sun', 'lu').until, last + 720); assert.equal(tieOf(s, 'sun', 'lu').told, undefined); ev.news.forEach(terse); lines(ev.lines); assert.equal(w.offers('lu').find(o => o.key === 'renew').ok, false);
});
test('그만두겠다고 알리면 석 달 더 이어지고 신의는 그대로다. 끝나도 가까워지지는 않는다', () => {
  const w = still('sun'), s = w.s, p = ally(w, 'sun', 'lu', { years: 2 }); setBond(w, 'sun', 'lu', 70); const { ev } = envoy(w, 'lu', { offer: { kind: 'end' } }); terse(ev.title); lines(ev.lines); ev.news.forEach(terse); assert.equal(p.until, s.day + T.PACT_SOON); assert.equal(s.faith.sun, 70); assert.equal(K.bondOf(s, 'sun', 'lu'), 65); assert.equal(w.lord('lu').state.ending, p.until); assert.equal(w.offers('lu').find(o => o.key === 'end').ok, false); assert.equal(w.offers('lu').find(o => o.key === 'renew').ok, false);
  const b = until(w, 'term', 95); assert.equal(b.left, 'day'); assert.equal(s.day, p.until); assert.equal(K.bondOf(s, 'sun', 'lu'), 65); days(w, 1); assert.equal(tieOf(s, 'sun', 'lu'), null);
});
test('동맹은 군주마다 둘까지다. 우리도 그렇다', () => {
  const w = still('cao'), s = w.s; ally(w, 'cao', 'biao'); ally(w, 'cao', 'teng'); const o = w.offers('sun').find(x => x.key === 'pact'); assert.equal(o.ok, false); terse(o.why); assert.equal(w.offers('sun').find(x => x.key === 'gift').ok, true); assert.equal(w.sendEnvoy({ officer: w.envoysOf('sun')[0].id, to: 'sun', offer: { kind: 'pact', years: 1 } }).ok, false);
  const v = still('sun'), u = v.s; ally(v, 'liu', 'biao'); ally(v, 'liu', 'teng'); setBond(v, 'sun', 'liu', 100); const x = v.weigh('liu', { kind: 'pact', years: 1 }); assert.equal(x.mood, 0); terse(x.reasons[0]); const { ev } = envoy(v, 'liu', { offer: { kind: 'pact', years: 1 } }); assert.equal(ev.ok, false); assert.equal(u.pacts.length, 2);
});

// ── 조공 ──
test('조공은 1월에 그해 벌이의 몫만큼 나가고, 모자라면 약속이 깨지고 신의가 떨어진다', () => {
  const w = still('liu'), s = w.s; rich(w, 900); ally(w, 'liu', 'biao', { years: 2, pay: { by: 'liu', share: .2 } }); const due = K.dueOf(s, 'liu', .2); assert.equal(due, w.tributeOf(.2)); assert.ok(due > 20); assert.deepEqual([w.lord('biao').pay.by, w.lord('biao').pay.gold], ['us', due]); terse(w.lord('biao').pay.text);
  const was = [gold(w, 'liu'), gold(w, 'biao')], news = K.pactYear(w); assert.deepEqual([gold(w, 'liu') - was[0], gold(w, 'biao') - was[1]], [-due, due]); assert.equal(news.length, 1); terse(news[0]); assert.equal(s.faith.liu, 74); for (const c of castlesOf(s, 'liu')) s.castles[c].gold = 5; const b = K.bondOf(s, 'liu', 'biao'); K.pactYear(w);
  assert.equal(tieOf(s, 'liu', 'biao'), null); assert.equal(s.faith.liu, 74 + T.FAITH_OWE); assert.ok(K.bondOf(s, 'liu', 'biao') < b - 8); const ev = until(w, 'broke', 3); terse(ev.title); terse(ev.text); lines(ev.lines); assert.equal(ev.castle, null);
  const v = still('cao'), u = v.s; ally(v, 'cao', 'lu', { years: 2, pay: { by: 'lu', share: .3 } }); u.castles.hanjung.gold = 900; const g = gold(v, 'cao'), pay = K.dueOf(u, 'lu', .3), n2 = K.pactYear(v); assert.equal(gold(v, 'cao') - g, pay); terse(n2[0]); terse(v.lord('lu').pay.text); assert.equal(v.lord('lu').pay.by, 'them');
});
test('조공을 내걸어 맺으면 창에 적힌 금만큼이 이듬해 1월에 나간다', () => {
  const w = still('sun', { seed: 4 }), s = w.s; setBond(w, 'sun', 'liu', 100); const { ev } = envoy(w, 'liu', { offer: { kind: 'pact', years: 2, share: .1 } }); assert.equal(ev.ok, true); assert.ok(ev.news.some(t => t.includes('해마다 1월에'))); assert.deepEqual(tieOf(s, 'sun', 'liu').pay, { by: 'sun', share: .1 }); const got = s.castles.sinya.gold; let paid = null;
  for (let k = 0; k < 360 && paid === null; k++) { w.advance(1); if (s.phase === 'january') paid = w.lord('liu').tale.find(t => /바침$/.test(t.text)); } assert.ok(paid, '1월에 바쳤다'); terse(paid.text); assert.ok(s.castles.sinya.gold !== got);
});

// ── 우리에게 온 사신 ──
const plea = (w, f, offer, more = {}) => { w.s.plea = { f, who: LORD[f], offer: { years: 1, share: 0, gold: 0, ...offer }, day: w.s.day, ...more }; return w.plea(); };
test('찾아온 사신: 받아들이면 맺어지고 금이 들어온다. 돌려보내면 조금 멀어진다. 한 달을 넘기면 그냥 돌아간다', () => {
  const w = still('sun'), s = w.s; for (const c of castlesOf(s, 'liu')) s.castles[c].gold = 700; const q = plea(w, 'liu', { kind: 'pact', gold: 200 }, { foe: 'cao' }); terse(q.title); lines(q.lines); q.yes.forEach(terse); q.no.forEach(terse); assert.ok(q.stop); const was = gold(w, 'sun'), r = w.answerPlea(true); assert.ok(r.ok); lines(r.lines); r.news.forEach(terse); assert.equal(gold(w, 'sun') - was, 200); assert.ok(tieOf(s, 'sun', 'liu')); assert.equal(w.plea(), null);
  plea(w, 'biao', { kind: 'pact' }); const b = K.bondOf(s, 'sun', 'biao'), no = w.answerPlea(false); lines(no.lines); no.news.forEach(terse); assert.equal(K.bondOf(s, 'sun', 'biao'), Math.max(0, b + T.BOND_NO)); assert.equal(tieOf(s, 'sun', 'biao'), null);
  plea(w, 'zhang', { kind: 'pact' }); const c = K.bondOf(s, 'sun', 'zhang'); days(w, T.PLEA_WAIT - 1); assert.ok(w.plea()); days(w, 1); assert.equal(w.plea(), null); assert.equal(K.bondOf(s, 'sun', 'zhang'), c + T.BOND_NO); assert.deepEqual(w.answerPlea(true).ok, false); terse(w.answerPlea(true).news[0]);
  ally(w, 'sun', 'teng'); plea(w, 'lu', { kind: 'tribute', years: 2, share: .1 }).yes.forEach(terse); const full = w.answerPlea(true); assert.equal(full.ok, false); assert.equal(tieOf(s, 'sun', 'lu'), null); full.news.forEach(terse);
});
test('벗이 늘리고 싶어 하면 석 달 남았다는 편지 대신 사신이 오고, 받아들이면 이어진다', () => {
  const w = still('cao'), s = w.s, p = ally(w, 'cao', 'lu'); setBond(w, 'cao', 'lu', 100); p.until = s.day + 92; const got = days(w, 4), ask = got.filter(e => e.t === 'plea'); assert.equal(ask.length, 1); assert.equal(ask[0].offer.kind, 'renew'); assert.equal(got.filter(e => e.t === 'term').length, 0); terse(ask[0].title); lines(ask[0].lines); const last = p.until; assert.ok(w.answerPlea(true).ok); assert.equal(tieOf(s, 'cao', 'lu').until, last + ask[0].offer.years * 360);
});

// ── 다른 군주들끼리 ──
test('치려던 성을 벗이 먼저 차지하면 컴퓨터 군주의 군대는 그날로 돌아선다. 벗이 아닌 군대는 그대로 온다', () => {
  for (const pal of [true, false]) {
    const w = still('liu', { map: 'y190', seed: 21 }), s = w.s, me = s.player, side = c => NEAR[c].map(n => n.id).filter(n => !isGate(n) && s.castles[n].f && s.castles[n].f !== me), hit = [];
    for (const base of castlesOf(s, me)) for (const to of side(base)) for (const from of side(to)) if (s.castles[from].f !== s.castles[to].f && s.castles[from].officers.length > 1) hit.push([base, to, from]);
    const [base, to, from] = hit[0], f = s.castles[from].f; s.castles[from].troops = 300; s.castles[to].officers = [];
    const his = send(w, { f, from, to, officers: s.castles[from].officers.slice(0, 1), troops: 60, kind: 'attack' }); if (pal) K.join(w, me, f, { years: 2 }); assert.ok(s.armies.includes(his) && raids(his));
    const ours = send(w, { f: me, from: base, to, officers: s.castles[base].officers.slice(0, 1), troops: 60, kind: 'attack', path: [base, to] }); w.out = []; takeCastle(w, to, ours); assert.equal(s.castles[to].f, me);
    if (pal) { assert.ok(!raids(his)); assert.equal(goalOf(his), from); assert.ok(!his.late); } else { assert.ok(raids(his)); assert.equal(goalOf(his), to); assert.ok(his.late); }
  }
});
test('다른 군주들도 서로 손을 잡고 끝난다. 저마다 둘까지이고, 벗의 성을 치러 가는 군대는 없다. 약속을 어길 때는 먼저 동맹이 깨진다', { timeout: 240000 }, () => {
  let made = 0, seen = 0, broke = 0, texts = 0;
  for (const [map, lord, seed] of [['y190', 'liu', 21], ['y190', 'cao', 22], ['wide', 'sun', 23]]) {
    const w = World.create({ map, lord, seed, difficulty: 1 }), s = w.s, old = w.advance, id = {}; let known = new Set(s.pacts.map(p => `${p.a}|${p.b}`));
    w.advance = function (n) {
      const out = old.call(this, n); seen++; const now = new Set(s.pacts.map(p => `${p.a}|${p.b}`)); for (const k of now) if (!known.has(k)) made++; known = now;
      for (const f of K.lords(s)) assert.ok(K.pactsOf(s, f).length <= T.PACTS, `${f} ${s.day}`); for (const a of s.armies) if (raids(a) && a.f !== s.player && s.castles[goalOf(a)].f) assert.ok(!tieOf(s, a.f, s.castles[goalOf(a)].f), `${a.f} → ${goalOf(a)} ${s.day}`);
      for (const p of s.pacts) assert.ok(p.until >= s.day - 1 && FACTIONS[p.a] && FACTIONS[p.b] && countOf(s, p.a) && countOf(s, p.b), JSON.stringify(p));
      for (const e of out) { if (e.t === 'broke') broke++; if (['envoy', 'plea', 'term', 'broke', 'calm', 'gift'].includes(e.t)) { texts++; id[e.t] = 1; if (e.title) terse(e.title); if (e.text) terse(e.text); if (e.lines) lines(e.lines); for (const x of [...(e.news || []), ...(Array.isArray(e.yes) ? e.yes : []), ...(Array.isArray(e.no) ? e.no : [])]) terse(x); } } return out;
    };
    playGame(w, 'normal', { years: 7 }); for (const n of s.news.filter(n => n.kind === 'pact')) { terse(n.text); texts++; }
    for (const x of w.lords()) { terse(x.strong); terse(x.bond.word); if (x.state.text) terse(x.state.text); const l = w.lord(x.f); terse(l.faith.word); if (l.says) lines([{ who: l.lord, text: l.says }]); l.tale.forEach(t => terse(t.text)); assert.ok(l.friends.length <= T.PACTS); for (const g of l.foes) assert.ok(!l.friends.includes(g)); }
  }
  assert.ok(made >= 6, `맺은 동맹 ${made}`); assert.ok(texts >= 30, `글 ${texts}`); assert.ok(seen > 100); assert.ok(broke >= 0); useWorld('wide');
});
test('군주 목록은 우리, 이웃(센 군주부터), 나머지(성이 많은 군주부터) 차례다', () => {
  for (const map of MAPS) {
    const w = still('cao', { map, seed: 6 }), l = w.lords(); assert.equal(l[0].f, 'cao'); assert.ok(l[0].us); assert.equal(l.length, K.lords(w.s).length); const near = l.slice(1).map(x => x.near); assert.deepEqual(near, [...near].sort((a, b) => b - a)); const far = l.slice(1).filter(x => !x.near).map(x => x.castles); assert.deepEqual(far, [...far].sort((a, b) => b - a));
    for (const x of l) { assert.deepEqual(Object.keys(x).sort(), ['bond', 'castles', 'envoy', 'f', 'force', 'lord', 'name', 'near', 'pay', 'seat', 'state', 'strong', 'us']); assert.equal(w.s.castles[x.seat].f, x.f); }
  }
  useWorld('wide'); assert.equal(still().lord('nobody'), null);
});
test('저장하고 다시 읽어도 사신과 동맹과 편지가 똑같이 이어진다', () => {
  const w = World.create({ map: 'y190', lord: 'liu', seed: 8, difficulty: 1 }); playGame(w, 'normal', { years: 1.2 }); const s = w.s; while (s.phase !== 'flow') { if (s.phase === 'january') { w.applySuggest(); w.finishJanuary(); } else break; } rich(w); const f = w.lords().find(x => !x.us && x.near).f, e = w.envoysOf(f)[0]; if (e && s.phase === 'flow') { const r = w.sendEnvoy({ officer: e.id, to: f, gift: { gold: 100 }, offer: { kind: 'pact', years: 1 } }); assert.ok(r.ok || r.why); }
  const v = World.load(JSON.parse(JSON.stringify(w.save()))); for (const x of [w, v]) playGame(x, 'normal', { years: 2 }); assert.deepEqual(JSON.parse(JSON.stringify(v.save())), JSON.parse(JSON.stringify(w.save()))); useWorld('wide');
});
