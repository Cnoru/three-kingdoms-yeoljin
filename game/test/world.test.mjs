// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 천하 계산 시험. 규칙마다 하나씩 있다.
// 실행: node --test game/test/world.test.mjs   (또는 node game/test/world.test.mjs)
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { World, MIGRATE, JOBS, T, makeOff, menCap, LORD, quickBattle } from '../src/world/world.js';
import { menAt, statsAt, autoArts, pointsAt, spentOf } from '../src/data/growth.js';
import * as PEOPLE from '../src/data/officers.js';
import { CASTLES, ROADS, FACTIONS, ITEMS, useWorld } from '../src/data/world.js';
import { seats, marks } from '../src/world/small.js';
import { SKILLS } from '../src/data/skills.js';
import { STYLES } from '../src/battle/plan.js';
import { Battle } from '../src/battle/battle.js';
import { levelUp } from '../src/world/lines.js';
import { takeCastle } from '../src/world/war.js';
import { statsOf, xpNeed, gainXp, gainOf, addMark, favorOf, grudgeOf, badgesOf, fansOf, vigorNow, setVigor, fit, unitOf } from '../src/world/people.js';
import { answersOf, hintOf } from '../src/world/advice.js';
import { castlesOf, isFront, roadOf, foesNear } from '../src/world/map.js';
import { ruleOf, VERSION } from '../src/world/const.js';
import { agrees, chance, heart, reactsOf } from '../src/world/captives.js';
import { crowded } from '../src/world/january.js';
import { danger, party, siegeOdds } from '../src/world/judge.js';
import { send, readyIn, setMen } from '../src/world/march.js';
import { comesOut, mayHelp } from '../src/world/ai.js';
import { josa, eun, i, eul, gwa, ro, names, cnt } from '../src/world/text.js';
import { playGame, playJanuary, fightBattle, settleCaptives, answerEnvoy, answerThreat } from '../src/world/autoplay.js';

// 이 파일은 작은 천하(208년, 성 열 곳, 장수 쉰다섯 명. 예전 저장이 이어지는 판이다)로 규칙을 하나씩 본다. 넓은 천하의 시험은 wide.test.mjs에 있다.
useWorld('small'); beforeEach(() => { useWorld('small'); });      // 넓은 천하에서 끝난 시험 뒤에도, 시험을 한데 모아 돌리는 도구에서도 여기는 늘 작은 천하다
const OFFICERS = seats().map(x => ({ ...PEOPLE.OFFICER[x.id], f: x.f, at: x.at })), OFFICER = Object.fromEntries(OFFICERS.map(o => [o.id, o])), START_MARKS = marks(), { FRIENDS } = PEOPLE;

// ── 도우미 ──
const make = (lord = 'liu', seed = 1, more = {}) => World.create({ map: 'small', lord, seed, seats: [{ name: '첫 번째 자리' }, { name: '두 번째 자리' }], ...more });
const flow = (lord, seed, more) => { const w = make(lord, seed, more); w.finishJanuary(); return w; };
// 컴퓨터 군주를 재운 천하. 규칙 하나만 떼어 볼 때 쓴다. 권하는 말은 쉬움에서만 나오므로 쉬움으로 둔다(군주들이 자고 있어 다른 것은 달라지지 않는다)
const still = (lord, seed) => { const w = make(lord, seed, { difficulty: 0 }); w.s.ai = {}; w.finishJanuary(); w.s.armies = []; for (const o of OFFICERS) { const x = w.s.officers[o.id]; if (x.state === 'march') { x.state = 'ok'; x.at = o.at; x.army = null; w.s.castles[o.at].officers.push(o.id); } } return w; };
const put = (w, id, castle, f) => { const o = w.s.officers[id]; for (const c of Object.values(w.s.castles)) { c.officers = c.officers.filter(x => x !== id); c.jailed = c.jailed.filter(x => x !== id); } if (f) o.f = f; o.state = 'ok'; o.at = castle; o.army = null; o.held = null; w.s.castles[castle].officers.push(id); };
// 적의 군대를 길에 올린다. days를 주면 그만큼 뒤에 닿는다
const raid = (w, f, from, to, officers, troops, days = 0) => { w.s.castles[from].troops = Math.max(w.s.castles[from].troops, troops); const a = send(w, { f, from, to, officers, troops, kind: 'attack' }); if (days) a.day1 = w.s.day + days; return a; };
// 병사 수의 잣대: 1레벨 장수 한 명이 이끄는 병사
const ONE = menAt(1);
const clear = (w, castle, to) => { for (const id of [...w.s.castles[castle].officers]) put(w, id, to); };
// 성을 지키는 장수를 딱 정한다(다른 장수는 이웃 성으로)
const guard = (w, castle, ids, away) => { clear(w, castle, away); for (const id of ids) { w.s.officers[id].marks = []; put(w, id, castle, w.s.castles[castle].f); } };
const jail = (w, id, castle, by, day = w.s.day) => { put(w, id, castle); const c = w.s.castles[castle], o = w.s.officers[id]; c.officers = c.officers.filter(x => x !== id); o.state = 'captive'; o.held = c.f; o.by = by; o.since = day; c.jailed.push(id); };
// 원하는 대로 끝난 전투 결과
const over = (set, winner, fallen = [[], []], left = .7, hp = null) => ({
  winner, how: 'home', rounds: 3, fallen, ...(hp ? { hp } : {}),
  troops: set.sides.map(s => Object.fromEntries(s.officers.map((o, k) => [o.id, Math.round(s.troops[k] * left)]))),
  log: [0, 1, 2].map(k => ({ no: k + 1, zone: 2, off: [set.sides[0].officers[0].id, set.sides[1].officers[k % set.sides[1].officers.length].id], winner, how: 'fall', fallen: fallen[1 - winner]?.includes(set.sides[1 - winner].officers[winner ? 0 : k % set.sides[1].officers.length].id) ? set.sides[1 - winner].officers[winner ? 0 : k % set.sides[1].officers.length].id : null })),
});
const until = (w, t, max = 720) => { for (let k = 0; k < max; k++) { const l = w.advance(1), e = l.find(x => x.t === t); if (e) return e; if (w.s.phase !== 'flow') return l.find(x => x.stop) || null; } return null; };
// 하루씩 n일을 보낸다. 그동안 멈추는 일이 없어야 한다
const pass = (w, n) => { for (let k = 0; k < n; k++) { w.advance(1); assert.equal(w.s.phase, 'flow'); } };
const total = l => l.reduce((a, b) => a + b, 0);
// 1레벨부터 지금까지 얻은 경험을 모두 더한 값(레벨이 오르면 xp는 처음부터 다시 센다)
const learned = o => { let n = o.xp; for (let l = 1; l < o.lv; l++) n += xpNeed(l); return n; };
const settleAll = w => { while (w.s.phase === 'captives') { const id = w.s.captives[0]; const r = w.decideCaptive(id, 'release'); assert.ok(r.ok); } };
const HANGUL = /[가-힣]/, LATIN = /[A-Za-z]/;

// ── 날짜와 1월 ──
test('208년 1월에 시작하고, 열두 달이 서른 날씩이다', () => {
  const w = make(); assert.deepEqual([w.s.year, w.s.month, w.s.date, w.s.phase], [208, 1, 1, 'january']);
  w.s.ai = {}; w.finishJanuary(); assert.equal(w.s.phase, 'flow');
  w.advance(29); assert.deepEqual([w.s.month, w.s.date], [1, 30]);
  w.advance(1); assert.deepEqual([w.s.month, w.s.date], [2, 1]);
  const ev = until(w, 'january'); assert.equal(ev.t, 'january'); assert.deepEqual([w.s.year, w.s.month, w.s.date, w.s.day], [209, 1, 1, 360]);
});
test('일은 1월에만, 장수마다 하나씩 맡긴다', () => {
  const w = make(), id = w.s.castles.gangneung.officers[0];
  assert.ok(w.assign(id, 'farm', 'gangneung').ok); assert.ok(w.assign(id, 'wall', 'gangneung').ok); assert.equal(w.s.officers[id].job.job, 'wall');
  assert.equal(w.assign(id, 'farm', 'seongdo').ok, false, '다른 성의 일은 못 한다'); assert.equal(w.assign('caocao', 'farm', 'heochang').ok, false);
  w.finishJanuary(); const r = w.assign(id, 'farm', 'gangneung'); assert.equal(r.ok, false); assert.match(r.why, HANGUL);
  assert.ok(Object.values(w.s.officers).every(o => o.job === null));
});
test('일의 결과는 알맞은 능력치를 따른다', () => {
  const run = (id, job, look) => { const w = make('liu', 5); w.s.ai = {}; for (const x of w.s.castles.gangneung.officers) w.assign(x, 'train', 'gangneung'); w.assign(id, job, 'gangneung'); w.s.castles.gangneung.gold = 3000; w.finishJanuary(); return look(w); };
  const c = w => w.s.castles.gangneung;
  assert.ok(run('zhugeliang', 'farm', w => c(w).farm) > run('zhangfei', 'farm', w => c(w).farm), '농사는 정치');
  assert.ok(run('guanyu', 'recruit', w => c(w).troops) > run('mizhu', 'recruit', w => c(w).troops), '징병은 통솔');
  assert.ok(run('guanyu', 'wall', w => c(w).wall) > run('mizhu', 'wall', w => c(w).wall), '성벽은 통솔');
  const xp = (w, id) => learned(w.s.officers[id]); assert.ok(run('zhangfei', 'train', w => xp(w, 'zhangfei')) > run('mizhu', 'train', w => xp(w, 'mizhu')), '훈련은 무력');
  assert.ok(run('zhangfei', 'train', w => xp(w, 'zhangfei')) > T.XP_MATE, '훈련한 사람이 가장 많이 배운다');
});
test('훈련하면 같은 성의 다른 장수도 조금 배운다', () => {
  const w = make('liu', 5); w.s.ai = {}; for (const x of w.s.castles.gangneung.officers) w.assign(x, 'farm', 'gangneung'); w.assign('zhangfei', 'train', 'gangneung'); w.finishJanuary();
  const a = learned(w.s.officers.zhangfei), b = learned(w.s.officers.guanyu); assert.ok(b > 0 && a > b * 2, `${a} ${b}`);
});
test('수색은 지력이 높을수록 잘 찾고, 숨은 인재와 보물과 돈을 찾는다', () => {
  const tryIt = id => { let men = 0, things = 0, gold = 0; for (let seed = 1; seed <= 120; seed++) { const w = make('liu', seed); w.s.ai = {}; for (const x of w.s.castles.gangneung.officers) w.assign(x, 'train', 'gangneung'); w.assign(id, 'search', 'gangneung'); const g = w.s.castles.gangneung.gold; w.finishJanuary(); if (w.s.officers.huangyueying.f === 'liu') men++; else if (w.s.store.length) things++; else if (w.s.castles.gangneung.gold > g) gold++; } return { men, things, gold }; };
  const wise = tryIt('zhugeliang'), dull = tryIt('zhangfei');
  assert.ok(wise.men + wise.things > dull.men + dull.things, JSON.stringify([wise, dull])); assert.ok(wise.men > 0 && wise.things > 0 && wise.gold > 0);
});
test('봤다는 소문이 있는 떠돌이는 수색이 먼저 찾아낸다', () => {
  let found = 0; for (let seed = 1; seed <= 60; seed++) {
    const w = make('liu', seed), s = w.s, o = s.officers.lvbu; s.ai = {}; for (const c of Object.values(s.castles)) c.officers = c.officers.filter(x => x !== 'lvbu'); Object.assign(o, { f: 'free', state: 'free', at: 'gangneung', army: null });
    assert.match(w.rumors('gangneung')[0].text, /여포/); assert.ok(w.suggest('gangneung').some(x => x.job === 'search'), '이름을 아는 떠돌이가 있으면 수색을 맡긴다');
    for (const x of s.castles.gangneung.officers) w.assign(x, 'train', 'gangneung'); w.assign('zhugeliang', 'search', 'gangneung'); w.finishJanuary(); if (o.f === 'liu') found++;
  }
  assert.ok(found >= 42, `예순 번 가운데 ${found}번`);
});
test('추천은 모든 장수에게 일을 주고, 그대로 두고 마쳐도 된다', () => {
  for (const lord of ['liu', 'cao', 'sun']) {
    const w = make(lord), all = castlesOf(w.s, lord).flatMap(c => w.s.castles[c].officers), sug = w.suggest();
    assert.deepEqual(sug.map(x => x.officer).sort(), [...all].sort()); assert.ok(sug.every(x => JOBS.some(j => j.id === x.job) && HANGUL.test(x.text)));
    const lines = w.finishJanuary(); assert.ok(lines.length >= castlesOf(w.s, lord).length); assert.ok(lines.every(l => HANGUL.test(l) && OFFICERS.some(o => l.includes(o.name)) && CASTLES.some(c => l.includes(c.name))), '누가 어디에서 무엇을 했는지 적는다');
    assert.equal(w.s.report.length, lines.length);
  }
});
test('1월 화면의 정보가 모두 채워져 있다', () => {
  const w = make(), j = w.jobs('gangneung'); assert.equal(j.officers.length, w.s.castles.gangneung.officers.length); assert.equal(j.list.length, 6);
  for (const o of j.officers) for (const k of JOBS) assert.match(o.est[k.id], HANGUL); assert.equal(j.list.find(x => x.id === 'persuade').open, false); assert.equal(j.rumor, 'man');
});

// ── 돈과 병사 ──
test('1월마다 농사만큼 돈이 들어오고, 병사는 달마다 는다', () => {
  const w = still(), c = w.s.castles.gangneung, men = c.troops, mine = f => castlesOf(w.s, 'liu').reduce((n, id) => n + f(id), 0); w.s.officers.liubei.loyal = 100;
  const near = w.s.castles.hanjung, was = near.troops, sent = Math.min(T.SUPPLY_MEN, w.s.castles.seongdo.troops + w.growOf('seongdo') - Math.round(T.SUPPLY_KEEP * unitOf(w.s, 'liu'))), up = w.growOf('gangneung'), up2 = w.growOf('hanjung'); assert.ok(up > 0); w.advance(30); assert.equal(c.troops, men + up); assert.equal(near.troops, was + up2 + sent, '후방 성도의 병사는 가까운 한중으로 간다'); const gold = mine(id => w.s.castles[id].gold), farm = mine(id => w.incomeOf(id)), e = until(w, 'january');
  assert.equal(mine(id => w.s.castles[id].gold), gold + e.income); assert.equal(e.income, mine(id => w.incomeOf(id))); assert.ok(e.income >= farm && e.income < farm * 1.05, '사는 사람이 는 만큼만 더 들어온다'); assert.ok(c.troops > men);
});
test('후방의 돈과 쓰고 남을 돈은 이어진 전선 가운데 모자란 성으로 간다', () => {
  const w = still(), s = w.s, { seongdo, hanjung, gangneung } = s.castles; seongdo.gold = 3000; hanjung.gold = 0; gangneung.gold = 9000; until(w, 'january');
  assert.equal(seongdo.gold, T.SUPPLY_GOLD, '후방에는 조금만 남긴다'); assert.ok(hanjung.gold > 3000, `한중 ${hanjung.gold}냥`); assert.match(s.news.find(n => n.kind === 'year' && n.year === s.year).text, /남는 금은 전선으로/);
  const v = still(), g = v.s.castles, cao = f => castlesOf(v.s, 'cao').reduce((n, id) => n + f(id), 0); g.gangneung.f = 'cao'; g.seongdo.gold = 3000; const was = cao(id => g[id].gold); until(v, 'january'); assert.equal(cao(id => g[id].gold), was + cao(id => v.incomeOf(id)), '남의 성으로는 가지 않는다');
});
test('돈이 많으면 추천도 그만큼 여러 명에게 징병을 맡긴다', () => {
  const w = make(), c = w.s.castles.gangneung, n = () => w.suggest('gangneung').filter(x => x.job === 'recruit').length; c.troops = 300; c.gold = 100; assert.equal(n(), 0); c.gold = 900; const few = n(); c.gold = 6000; assert.ok(few >= 1 && n() > few && n() < c.officers.length, `${few} ${n()}`);
});
test('훈련은 레벨이 높을수록 더디게 는다', () => {
  const got = lv => { const w = make(), o = w.s.officers.zhangfei; for (const id of w.s.castles.gangneung.officers) w.assign(id, 'farm'); o.lv = lv; o.xp = 0; const had = learned(o); w.assign('zhangfei', 'train'); w.finishJanuary(); return learned(o) - had; };
  assert.ok(got(8) > got(14) && got(14) > got(22) && got(22) > 0, `${got(8)} ${got(14)} ${got(22)}`);
});
test('한 장수는 병사 55명에서 시작해 한 레벨에 다섯씩, 30레벨에 200명까지 이끈다. 누구나 같다', () => {
  assert.deepEqual([1, 2, 10, 20, 30].map(lv => menCap({ lv })), [55, 60, 100, 150, 200]); const w = make(); for (const id of Object.keys(w.s.officers)) assert.equal(w.s.officers[id].lv, 1, '모두 1레벨에서 시작한다');
  // 백 명까지는 걷고, 넘는 만큼 말을 탄다. 스스로 말을 잘 타는 장수의 병사도 같다. 병종은 셋뿐이다
  const o = w.s.officers.guanyu, m = w.s.officers.machao; assert.deepEqual([w.officer('guanyu').foot, w.officer('guanyu').horse], [55, 0]); o.lv = m.lv = 20; assert.deepEqual([w.officer('guanyu').men, w.officer('guanyu').foot, w.officer('guanyu').horse], [150, 100, 50]); assert.deepEqual([w.officer('machao').foot, w.officer('machao').horse], [100, 50]);
  const kinds = Object.keys(PEOPLE.TROOP); assert.deepEqual(kinds, ['sword', 'spear', 'bow']); for (const map of ['small', 'wide', 'y190']) { useWorld(map); for (const o of PEOPLE.OFFICERS) assert.ok(kinds.includes(o.troop), `${o.name} ${o.troop}`); } useWorld('small');
});
test('성에 둘 수 있는 병사에는 끝이 있고, 돈이 없으면 모을 수 없다', () => {
  const w = make(), c = w.s.castles.gangneung; c.troops = T.CAP; assert.match(w.jobs('gangneung').officers[0].est.recruit, /가득/); c.troops = 100; c.gold = 0;
  assert.match(w.jobs('gangneung').officers[0].est.recruit, /모자람/); assert.equal(w.jobs('gangneung').list.find(x => x.id === 'recruit').open, false);
});

// ── 행군 ──
test('행군과 이동은 길의 날수만큼 걸린다. 먼 성으로 보내면 길에서 처음 만나는 남의 성을 먼저 친다', () => {
  const w = still(), far = w.canMarch('gangneung', 'nakyang'); assert.deepEqual([far.ok, far.kind, far.stop, far.path], [true, 'attack', 'heochang', ['gangneung', 'heochang']]); assert.deepEqual(far.full.path, ['gangneung', 'heochang', 'nakyang']); assert.equal(w.canMarch('heochang', 'nakyang').ok, false);
  const a = w.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun'] }); assert.ok(a.ok); assert.equal(a.day1 - w.s.day, roadOf('gangneung', 'heochang').days);
  assert.equal(w.s.officers.guanyu.state, 'march'); assert.equal(w.s.officers.guanyu.at, null);
  const m = w.move(['fazheng'], 'seongdo', 'hanjung', { troops: 40 }); assert.ok(m.ok); assert.deepEqual(w.army(m.army).men, { fazheng: 40 }); assert.equal(m.day1 - w.s.day, 40); assert.equal(w.move(['jianyong'], 'seongdo', 'jangan').ok, false);
  w.advance(39); assert.equal(w.s.officers.fazheng.state, 'march'); w.advance(1); assert.equal(w.s.officers.fazheng.at, 'hanjung');
});
test('한 부대는 다섯 명까지이고, 데려가는 병사는 장수가 이끌 수 있는 만큼이다', () => {
  const w = still(), l = [...w.s.castles.gangneung.officers]; assert.equal(w.march({ from: 'gangneung', to: 'heochang', officers: l.slice(0, 6) }).ok, false); assert.equal(w.march({ from: 'gangneung', to: 'heochang', officers: [] }).ok, false);
  w.s.castles.gangneung.troops = 5000; const r = w.march({ from: 'gangneung', to: 'heochang', officers: l.slice(0, 5), troops: 9999 }), a = w.army(r.army);
  assert.equal(a.troops, l.slice(0, 5).reduce((n, id) => n + menCap(w.s.officers[id]), 0)); assert.equal(w.s.castles.gangneung.troops, 5000 - a.troops);
});
test('부대를 되돌리면 간 만큼 되돌아온다', () => {
  const w = still(), r = w.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun'] }); w.advance(20); const back = w.recall(r.army); assert.ok(back.ok); assert.equal(back.day1 - w.s.day, 20);
  w.advance(20); assert.equal(w.s.officers.guanyu.at, 'gangneung'); assert.equal(w.recall(r.army).ok, false);
});
test('같은 길에서 적과 마주치면 그 길의 구역에서 싸운다. 0번 구역은 늘 우리 쪽이다', () => {
  const field = (lord, from, to) => {
    const w = still(lord), me = w.s.castles[from].officers.slice(0, 4), foe = w.s.castles[to].officers.slice(0, 4); w.march({ from, to, officers: me });
    raid(w, w.s.castles[to].f, to, from, foe, 200);
    const ev = until(w, 'battle'); assert.equal(ev.kind, 'field'); assert.equal(w.s.day, Math.ceil(roadOf(from, to).days / 2)); return w.battleSetup(ev);
  };
  const r = ROADS.find(x => x.a === 'jangan' && x.b === 'nakyang'), z = r.zones.map(x => x.split(':')[0]);
  // 한중(a)에서 장안(b)으로, 장안(b)에서 한중(a)으로: 좌우와 언덕의 높은 쪽이 뒤집힌다
  const ab = field('liu', 'hanjung', 'jangan').zones, ba = field('cao', 'jangan', 'hanjung').zones; assert.ok(z.length === 5);
  assert.deepEqual(ab.map(x => x.terrain), ['plain', 'hill', 'forest', 'plain', 'plain']); assert.deepEqual(ba.map(x => x.terrain), ['plain', 'plain', 'forest', 'hill', 'plain']); assert.equal(ab[1].up, 0); assert.equal(ba[3].up, 1);
});
test('적의 성에 닿으면 공성이고, 지키는 장수가 없는 성은 싸우지 않고 얻는다', () => {
  const w = still(); w.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun'] }); const ev = until(w, 'battle'); assert.equal(ev.kind, 'siege'); assert.equal(ev.castle, 'heochang'); assert.equal(ev.attacker, 0);
  assert.deepEqual(w.battleSetup(ev).zones.map(z => z.terrain), ['camp', 'plain', 'gate', 'street', 'hall']);
  const e = still(); clear(e, 'heochang', 'nakyang'); e.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun'] }); const t = until(e, 'take'); assert.equal(t.castle, 'heochang'); assert.equal(e.s.castles.heochang.f, 'liu'); assert.equal(e.s.tally.battles, 0);
});
test('우리 성을 지킬 때도 우리는 왼쪽이고 관청이 우리 쪽 끝이다', () => {
  const w = still('liu'); raid(w, 'cao', 'heochang', 'gangneung', w.s.castles.heochang.officers.slice(0, 5), 270, 3);
  const ev = until(w, 'battle'), set = w.battleSetup(ev); assert.equal(ev.attacker, 1); assert.deepEqual(set.zones.map(z => z.terrain), ['hall', 'street', 'gate', 'plain', 'camp']); assert.equal(set.sides[0].faction, 'liu'); assert.equal(set.sides[0].human, true); assert.equal(set.sides[1].human, false);
});
test('막으러 나간 부대는 성을 치지 않고, 막을 적이 없으면 나가지 않는다', () => {
  const w = still(); assert.equal(w.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei'], meet: true }).ok, false);
  const r = w.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun'] }); w.army(r.army).meet = true; w.advance(60); assert.equal(w.s.castles.heochang.f, 'cao'); assert.equal(w.s.officers.guanyu.at, 'gangneung'); assert.equal(w.s.tally.battles, 0);
});

// ── 전투에 넘기는 값 ──
test('작은 성에서는 세 명, 중간 성에서는 네 명, 큰 성이나 이름난 적장과는 다섯 명까지 싸운다', () => {
  const n = (from, to, k, foes) => { const w = still('liu'); if (foes) { clear(w, to, 'habi'); for (const id of foes) put(w, id, to, 'cao'); } w.march({ from, to, officers: w.s.castles[from].officers.slice(0, k) }); return w.battleSetup(until(w, 'battle')); };
  assert.equal(n('gangneung', 'heochang', 5).sides[0].officers.length, 5, '큰 성'); assert.equal(n('gangneung', 'heochang', 3).sides[1].officers.length, 3, '한쪽이 셋이면 셋씩');
  for (const [pop, k, why] of [[6e4, 3, '작은 성'], [2e5, 4, '중간 성'], [4e5, 5, '큰 성']]) {
    const v = still('liu'), five = ['guanyu', 'zhangfei', 'zhaoyun', 'liubei', 'machao']; v.s.castles.sisang.pop = pop; clear(v, 'sisang', 'geoneop'); for (const id of ['huanggai', 'lingtong', 'handang', 'chengpu', 'dingfeng']) put(v, id, 'sisang'); for (const id of five) put(v, id, 'gangneung', 'liu');
    v.march({ from: 'gangneung', to: 'sisang', officers: five }); const g = v.battleSetup(until(v, 'battle')); assert.deepEqual(g.sides.map(x => x.officers.length), [k, k], why); assert.equal(g.size, v.popOf('sisang').size);
  }
  const great = still('liu'); clear(great, 'sisang', 'geoneop'); for (const id of ['zhouyu', 'lingtong', 'handang', 'chengpu', 'dingfeng']) put(great, id, 'sisang'); great.march({ from: 'gangneung', to: 'sisang', officers: ['guanyu', 'zhangfei', 'zhaoyun', 'liubei'] }); const g = great.battleSetup(until(great, 'battle')); assert.deepEqual(g.sides.map(x => x.officers.length), [4, 5], '이름난 적장');
});
test('이름난 적장 앞에서 세 명이 나으면 세 명을 추천한다', () => {
  let few = 0, many = 0;
  for (let k = 0; k < 24; k++) { const lord = ['liu', 'cao', 'sun'][k % 3], w = flow(lord, 900 + k * 7), s = w.s; for (const f of ['liu', 'cao', 'sun']) for (const c of castlesOf(s, f)) for (const n of foesNear(s, c)) {
    const got = party(s, c, n.id), three = party(s, c, n.id, { max: 3 }); if (!got || !three || readyIn(s, c).length < 6) continue; if (got.officers.length > 3) many++; else few++;
    if (three.p >= T.FEW) assert.ok(got.p >= three.p - .021, `${lord} ${c}>${n.id}: ${got.p} < ${three.p}`); if (got.officers.length <= 3) assert.ok(got.p >= T.FEW);
  } }
  assert.ok(few > 0 && many > 0, `셋 ${few}, 넷 이상 ${many}`);
});
test('전투 값에는 구역, 병사, 추천이 모두 있고, 고른 대로 나선다', () => {
  const w = still(); w.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun', 'zhugeliang', 'liubei'] }); const ev = until(w, 'battle'), a = w.battleSetup(ev);
  for (const s of a.sides) { assert.equal(s.officers.length, s.troops.length); assert.ok(s.troops.every(n => n > 0 && Number.isInteger(n))); assert.equal(s.reserve, undefined, '예비 병사는 없다'); assert.ok(s.folk >= 0 && s.folk <= total(s.troops)); assert.ok(STYLES[s.plan.style]); assert.ok(s.wit > 0); for (const k of ['formation', 'plain']) assert.equal(k in s, false); }
  assert.equal(a.sides[0].tactic, null); assert.ok(a.sides[1].tactic); assert.ok(a.sides[0].advice.tactic); assert.equal(a.cap, 7); assert.equal(a.per, 2, '둘씩 함께 싸운다'); assert.ok(a.wall > 0);
  for (const s of a.sides) for (const o of s.officers) { assert.equal(o.skills.length, 4); assert.equal(o.arts.length, 4); assert.equal(o.ult, false); }
  const pick = { officers: ['zhaoyun', 'guanyu', 'liubei', 'zhangfei', 'zhugeliang'], plan: { style: 'line' }, tactic: 'yeonno' }, b = w.battleSetup(ev, pick); assert.deepEqual(b.sides[0].officers.map(o => o.id), pick.officers); assert.deepEqual([b.sides[0].plan, b.sides[0].tactic], [{ style: 'line' }, 'yeonno']);
  assert.equal(JSON.stringify(w.battleSetup(ev)), JSON.stringify(a), '여러 번 불러도 같다'); assert.deepEqual(JSON.parse(JSON.stringify(a)), a, '그냥 JSON이다');
});
test('한쪽에 한 명뿐이면 한 명씩 싸운다', () => {
  const w = still(); w.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu'] }); const set = w.battleSetup(until(w, 'battle')); assert.equal(set.per, 1); assert.equal(set.sides[0].officers.length, 1);
});
test('성 사람들은 나서는 장수의 빈자리에만 처음부터 함께 선다. 한도를 넘지 않고, 성안에 장수가 더 있으면 더 모인다', () => {
  const run = (ids, men, line) => { const w = still(), s = w.s; guard(w, 'gangneung', ids, 'seongdo'); s.castles.gangneung.troops = men; raid(w, 'cao', 'heochang', 'gangneung', ['xuhuang', 'yujin', 'xiahoudun'], 165); const ev = until(w, 'battle'); s.castles.gangneung.troops = men; const b = w.battleSetup(ev, line && { officers: line }).sides[0]; return { b, had: s.castles.gangneung.troops, crowd: Math.round(s.castles.gangneung.wall * ruleOf(s, 'MILITIA')), cap: b.officers.map(o => menCap(s.officers[o.id])), room: id => menCap(s.officers[id]) }; };
  const three = ['guanyu', 'zhangfei', 'zhaoyun'], five = [...three, 'mizhu', 'jianyong'], few = run(three, 70), more = run(five, 70, three), full = run(five, 700, three);
  assert.equal(few.b.folk, few.crowd); assert.equal(total(few.b.troops), few.had + few.b.folk, '예비병에 더해진다'); assert.deepEqual(few.b.own, [few.cap[0], 70 - few.cap[0], 0], '예비병은 앞 장수부터 한도까지 채운다'); few.b.troops.forEach((n, k) => { assert.equal(n, few.b.own[k] + few.b.folks[k]); assert.ok(n <= few.cap[k], '한도를 넘지 않는다'); });
  assert.equal(more.b.folk, Math.min(more.crowd + 2 * T.FOLK_MAN, total(more.cap) - 70), '나서지 않는 장수가 사람을 더 모아 온다');
  assert.equal(full.b.folk, 0, '모두 가득 이끌면 성 사람이 설 자리가 없다'); assert.deepEqual(full.b.troops, full.cap); assert.deepEqual([full.b.total, full.b.rest], [700, 700 - total(full.cap)], '나머지 예비병은 나서지 않는다');
  // 누구를 골라도 한 사람이 이끄는 수는 제 한도까지다(벤치에 적힌 수도 그 수다)
  assert.deepEqual(full.b.bench.map(x => [x.off.id, x.troops]).sort(), five.slice(3).map(id => [id, full.room(id)]).sort()); assert.deepEqual(full.b.limit, Object.fromEntries(five.map(id => [id, full.room(id)])));
});
test('성을 지키는 병사는 한 명씩 나눠 줄 수 있고, 미리 정해 둘 수도 있다', () => {
  const w = still(), s = w.s, c = s.castles.gangneung, most = menCap(s.officers.guanyu); guard(w, 'gangneung', ['guanyu', 'zhangfei', 'zhaoyun', 'mizhu'], 'seongdo'); c.troops = 100; assert.deepEqual([w.guard('gangneung').set, w.guard('gangneung').rest], [false, 0]); assert.ok(total(Object.values(w.guard('gangneung').men)) === 100);
  assert.equal(w.setGuard('heochang', { xuhuang: 10 }).ok, false); assert.ok(w.setGuard('gangneung', { mizhu: 30, guanyu: 99 }).ok); const g = w.guard('gangneung'); assert.deepEqual([g.set, g.men.mizhu, g.men.guanyu, g.rest], [true, 30, most, 70 - most]); assert.deepEqual([...g.officers].sort(), ['guanyu', 'mizhu']);
  raid(w, 'cao', 'heochang', 'gangneung', ['xuhuang', 'yujin', 'xiahoudun'], 165); const ev = until(w, 'battle'), had = c.troops, a = w.battleSetup(ev).sides[0]; assert.deepEqual(a.officers.map(o => o.id).sort(), ['guanyu', 'mizhu'], '정해 둔 사람이 지킨다'); assert.equal(a.own[a.officers.findIndex(o => o.id === 'mizhu')], 30);
  const pick = { officers: ['zhaoyun', 'zhangfei', 'guanyu'], men: { zhaoyun: 50, zhangfei: 20, guanyu: 999 } }, set = w.battleSetup(ev, pick), b = set.sides[0]; assert.deepEqual(b.own, [50, 20, Math.min(most, had - 70)], '한도와 있는 병사까지만'); assert.equal(b.rest, had - total(b.own));
  const out = w.applyBattle(ev, over(set, 0, [[], []], .5)); assert.equal(c.troops, had - out.men[0]); assert.ok(w.setGuard('gangneung', null).ok); assert.equal(w.guard('gangneung').set, false);
});
test('잃은 병사는 성에서 줄어드는 수와 똑같고, 쓰러진 성 사람은 따로 센다', () => {
  const mine = ['guanyu', 'zhangfei', 'zhaoyun']; for (const men of [80, 600]) for (const left of [.8, .35, 0]) {
    const w = still(), s = w.s; guard(w, 'gangneung', mine, 'seongdo'); s.castles.gangneung.troops = men; raid(w, 'cao', 'heochang', 'gangneung', ['xuhuang', 'yujin', 'xiahoudun'], 165);
    const ev = until(w, 'battle'), set = w.battleSetup(ev, { officers: mine }), a = set.sides[0], had = s.castles.gangneung.troops, foe = s.armies.find(x => x.f === 'cao').troops, r = over(set, 0, [[], []], left), line = total(a.troops) - total(Object.values(r.troops[0])), out = w.applyBattle(ev, r);
    assert.equal(out.men[0] + out.folk[0], line, '싸움터에서 줄어든 수'); assert.equal(s.castles.gangneung.troops, had - out.men[0], '성에서 줄어드는 수'); assert.ok(Math.abs(out.folk[0] - a.troops.reduce((n, all, k) => n + (all ? (all - r.troops[0][a.officers[k].id]) * a.folks[k] / all : 0), 0)) <= 1.5, '섞여 서 있던 만큼 나눈다');
    const army = s.armies.find(x => x.f === 'cao'); assert.equal(out.folk[1], 0); assert.equal(army.troops, foe - out.men[1]); assert.doesNotMatch(out.news.join(' '), /다친|부상|돌아왔|예비/);
  }
});
test('병사가 하나도 없는 부대가 싸워도 잃은 병사는 가진 병사를 넘지 않는다', () => {
  for (const n of [0, 2]) {
    const w = still(), s = w.s; guard(w, 'heochang', ['xuhuang', 'yujin', 'caohong'], 'nakyang'); const m = w.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun'] }); assert.ok(m.ok); let ev = null;
    for (let k = 0; k < 200 && !ev; k++) { setMen(s.armies.find(a => a.id === m.army), { guanyu: n, zhangfei: 0, zhaoyun: 0 }); ev = w.advance(1).find(e => e.t === 'battle') || null; } assert.ok(ev);
    const set = w.battleSetup(ev), r = over(set, 1, [[], []], 0); r.full = set.sides.map(x => Object.fromEntries(x.officers.map((o, k) => [o.id, Math.max(1, x.troops[k])]))); const out = w.applyBattle(ev, r); assert.equal(out.men[0], n); assert.ok(Object.values(s.castles).every(c => c.troops >= 0));
  }
});
test('makeOff는 레벨, 보물, 무장기와 그 단계, 원한의 상대를 담는다', () => {
  const all = OFFICER.zhaoyun.skills, s = { player: 'liu', officers: { zhaoyun: { f: 'liu', lv: 13, items: [], marks: [] } } }, base = makeOff(s, 'zhaoyun'); assert.equal(all.length, 4); assert.deepEqual(base.skills, all, '무장기 넷은 언제나 적혀 있다'); assert.equal(base.str, statsAt('zhaoyun', 13).str); assert.equal(base.hp, base.hpMax); assert.equal(base.target, null); assert.equal(base.ult, false);
  assert.deepEqual(base.arts, autoArts('zhaoyun', 13), '단계가 적혀 있지 않으면(연습 전투) 레벨에 맞게 스스로 찍은 것으로 본다'); s.officers.zhaoyun.arts = [1, 0, 0, 0]; assert.deepEqual(makeOff(s, 'zhaoyun').arts, [1, 0, 0, 0]); s.officers.zhaoyun.lv = 22; const up = makeOff(s, 'zhaoyun'); assert.equal(up.str, statsAt('zhaoyun', 22).str); assert.ok(up.str > base.str && up.hp > base.hp);
  s.officers.zhaoyun.items = ['cheonggang', 'jeokto', 'sonja']; const rich = makeOff(s, 'zhaoyun'); assert.equal(rich.str, up.str + 4); assert.equal(rich.lead, up.lead + 5); assert.ok(rich.hp > up.hp && rich.skill > 1 && rich.speed > 1);
  const w = still(), g = makeOff(w.s, 'lvbu', ['liubei', 'guanyu'], 'liu'); assert.equal(g.target, 'liubei'); assert.ok(g.rage && g.str > statsAt('lvbu', w.s.officers.lvbu.lv).str); assert.equal(makeOff(w.s, 'lvbu', ['guanyu'], 'liu').target, null); assert.equal(makeOff(w.s, 'lvbu').rage, false);
});
test('둘이 함께 이긴 판만 있으면 결과 화면의 일등 공신은 제목에 나온 장수다', () => {
  const run = order => {
    const w = still(); guard(w, 'heochang', ['xiahoudun', 'xuhuang', 'yujin'], 'nakyang'); w.march({ from: 'gangneung', to: 'heochang', officers: order }); const ev = until(w, 'battle'), r = over(w.battleSetup(ev, { officers: order }), 0);
    r.log = [{ no: 1, zone: 2, off: [order.slice(0, 2), ['xiahoudun', 'xuhuang']], winner: 0, how: 'fall', fallen: ['xiahoudun', 'xuhuang'] }]; const out = w.applyBattle(ev, r); assert.ok(order.slice(0, 2).includes(out.hero)); assert.ok(JSON.stringify(out.news).includes(OFFICER[out.hero].name)); return out.hero;
  };
  assert.equal(run(['zhaoyun', 'guanyu', 'zhangfei']), run(['guanyu', 'zhaoyun', 'zhangfei']));      // 셈이 같으면 나선 차례가 아니라 센 장수
});
test('이긴 판이 많고 강한 상대를 이길수록 경험이 많다', () => {
  const total = (w, id) => { const o = w.s.officers[id]; let n = o.xp; for (let l = 1; l < o.lv; l++) n += xpNeed(l); return n; };
  const run = lv => {
    const w = still(); guard(w, 'heochang', ['xiahoudun', 'xuhuang', 'yujin'], 'nakyang'); w.s.officers.xiahoudun.lv = lv;
    const all = ['guanyu', 'zhangfei', 'zhaoyun', 'zhugeliang'], was = Object.fromEntries(all.map(id => [id, total(w, id)]));
    w.march({ from: 'gangneung', to: 'heochang', officers: all }); const ev = until(w, 'battle'), set = w.battleSetup(ev, { officers: ['guanyu', 'zhangfei', 'zhaoyun'] }), r = over(set, 0);
    r.log = [{ no: 1, zone: 2, off: ['guanyu', 'xiahoudun'], winner: 0, how: 'rout', fallen: null }]; w.applyBattle(ev, r);
    return Object.fromEntries(all.map(id => [id, total(w, id) - was[id]]));
  };
  const strong = run(20), weak = run(8);
  assert.ok(strong.guanyu > weak.guanyu, '강한 상대'); assert.ok(strong.guanyu > strong.zhangfei, '이긴 판'); assert.ok(strong.zhangfei > strong.zhugeliang && strong.zhugeliang > 0, '나선 장수가 뒤에 있던 장수보다 많이');
  const w = still(), up = gainXp(w.s, 'guanping', xpNeed(w.s.officers.guanping.lv)); assert.equal(up.to, up.from + 1);
});
test('레벨이 오르면 무엇이 좋아졌는지 이름과 함께 알려 준다', () => {
  const w = still(), s = w.s, id = 'zhaoyun', o = s.officers[id]; o.lv = 3; o.xp = 0; const cap = menCap(o), was = statsOf(s, id), up = gainXp(s, id, xpNeed(3)); assert.deepEqual([up.from, up.to, up.points, up.men, up.ult], [3, 4, 1, 5, 0], '세 레벨마다 포인트 하나'); assert.equal(menCap(o), cap + 5); for (const k of ['str', 'lead', 'int', 'pol']) assert.equal(statsOf(s, id)[k] - was[k], up.up[k]);
  assert.equal(gainOf(id, 4, 5).points, 0); assert.deepEqual([gainOf(id, 18, 19).ult, gainOf(id, 21, 22).ult, gainOf(id, 19, 20).ult], [1, 2, 0], 'R은 19레벨에 배우고 22레벨에 강화한다'); const far = gainOf(id, 1, 30); assert.equal(far.men, 145); assert.equal(far.points, pointsAt(30) - 1); assert.equal(far.hp, 29 * T.HP_LV + far.up.str * T.HP_STR);
  for (const u of [up, gainOf(id, 4, 5), gainOf(id, 18, 19), far]) { const t = levelUp(u); assert.ok(t.startsWith(`조운 레벨 ${u.to} 달성. `), t); assert.equal(/무장기 포인트 \+/.test(t), u.points > 0, t); assert.match(t, new RegExp(`병사 \\+${u.men}(,|$)`)); }
  // 전투 결과와 1월 결과의 글
  put(w, 'zhangfei', 'gangneung'); for (const x of ['guanyu', 'zhangfei', 'zhaoyun']) { s.officers[x].lv = 3; s.officers[x].xp = xpNeed(3) - 1; } const { out } = siegeWin(w, []); assert.ok(out.levels.length >= 3); for (const u of out.levels) assert.ok(out.news.includes(levelUp(u)), u.id);
  const v = make('liu', 3), id2 = v.s.castles.gangneung.officers[1], p = v.s.officers[id2]; p.lv = 3; p.xp = xpNeed(3) - 1; assert.ok(v.assign(id2, 'train', 'gangneung').ok); const line = v.finishJanuary().find(t => t.startsWith('강릉') && t.includes(OFFICER[id2].name)); assert.match(line, /레벨 \d+.*무장기 포인트를 얻음/, line);
});
test('무장기 포인트: 우리 장수는 플레이어가 찍고, 다른 군주의 장수는 스스로 찍는다', () => {
  const w = still(), s = w.s; for (const id of castlesOf(s, 'liu').flatMap(c => s.castles[c].officers)) assert.deepEqual(s.officers[id].arts, [0, 0, 0, 0]); assert.equal(w.spenders().length, castlesOf(s, 'liu').flatMap(c => s.castles[c].officers).length, '처음에 하나씩 있다');
  const o = s.officers.guanyu, no = w.learn('guanyu', 3); assert.deepEqual([no.ok, no.key], [false, 'level']); assert.match(no.why, /19레벨/); const one = w.learn('guanyu', 2); assert.deepEqual([one.ok, one.stage, one.points, one.skill], [true, 1, 0, OFFICER.guanyu.skills[2]]); assert.equal(w.learn('guanyu', 0).key, 'point'); assert.ok(!w.spenders().includes('guanyu'));
  assert.ok(w.unlearn('guanyu', 2).ok); assert.deepEqual(o.arts, [0, 0, 0, 0]); assert.equal(w.unlearn('guanyu', 2).ok, false); assert.equal(w.learn('xuhuang', 0).key, 'owner'); o.lv = 22; assert.equal(w.officer('guanyu').points, pointsAt(22)); const all = w.autoLearn('guanyu'); assert.deepEqual([...all.arts], autoArts('guanyu', 22)); assert.equal(o.arts[3], 2); assert.equal(all.points, 0); assert.equal(w.learn('guanyu', 3).key, 'full'); assert.ok(!w.spenders().includes('guanyu'), '쓸 곳이 없으면 부르지 않는다');
  o.lv = 30; assert.deepEqual([w.officer('guanyu').points, w.officer('guanyu').canSpend], [2, false], '25레벨과 28레벨의 포인트는 남는다');
  const x = s.officers.xuhuang, up = gainXp(s, 'xuhuang', 99999); assert.equal(x.lv, 30); assert.equal(up.to, 30); assert.deepEqual(x.arts, autoArts('xuhuang', 30)); assert.equal(x.xp, 0);
  // 우리에게 온 장수는 포인트를 모두 돌려받는다. 병사는 데려오지 않는다
  guard(w, 'heochang', ['xuhuang', 'yujin', 'caohong'], 'nakyang'); x.loyal = 0; siegeWin(w, ['xuhuang']); assert.ok(w.decideCaptive('xuhuang', 'recruit').ok); assert.deepEqual([x.f, x.arts], ['liu', [0, 0, 0, 0]]); assert.equal(w.officer('xuhuang').points, pointsAt(30));
});

const level = (w, d) => { w.setDifficulty(d); assert.equal(w.advice(), d === 0); return w; };
test('전투 준비의 첫 진은 어느 난이도에서나 지난번에 쓴 것이고, 땅에 맞춰 골라 주지 않는다. 저장에도 남는다', () => {
  const go = w => { const r = w.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun'] }); assert.ok(r.ok, r.why); return until(w, 'battle'); };
  for (let seed = 1; seed <= 12; seed++) { const w = level(still('liu', seed), seed % 3), set = w.battleSetup(go(w)); assert.equal(set.zones[2].terrain, 'gate'); assert.deepEqual(set.sides[0].plan, { style: 'base' }); assert.equal(set.sides[0].advice?.plan.style ?? null, seed % 3 ? null : 'deep', '쉬움에서만 땅에 맞는 것을 권한다'); }
  const w = level(still('liu', 3), 1), ev = go(w), at = p => w.battleSetup(ev, p).sides[0].plan.style; assert.equal(at({ plan: { style: 'wedge' } }), 'wedge'); assert.equal(at(), 'base', '고르기만 한 것은 쓴 것이 아니다');
  const set = w.battleSetup(ev, { plan: { style: 'wings' } }); w.applyBattle(ev, over(set, 1)); assert.deepEqual(w.s.plan, { style: 'wings' });
  const x = World.load(JSON.stringify(w.save())); assert.deepEqual(x.s.plan, { style: 'wings' }); assert.deepEqual(x.save(), w.save()); x.s.armies = []; for (const id of ['guanyu', 'zhangfei', 'zhaoyun']) { put(x, id, 'gangneung'); setVigor(x.s, id, 1); }
  x.s.castles.gangneung.troops = 900; x.s.castles.gangneung.f = 'liu'; if (x.s.phase === 'captives') settleAll(x); const e2 = go(x); assert.deepEqual(x.battleSetup(e2).sides[0].plan, { style: 'wings' });
  x.applyBattle(e2, { ...over(x.battleSetup(e2), 1), plan: { style: 'line' } }); assert.deepEqual(x.s.plan, { style: 'line' }, '판과 판 사이에 바꾼 진도 기억한다');
});
test('보통부터는 군대가 출진할 때 고른 차례대로 서고, 성을 지킬 때만 이름난 차례로 선다. 지친 장수는 뒤로 간다', () => {
  const ids = w => w.battleSetup(w.s.pending).sides[0].officers.map(o => o.id), five = ['mizhu', 'zhaoyun', 'guanyu', 'liubei', 'zhangfei'], w = level(still('liu', 2), 1), s = w.s; for (const id of five) put(w, id, 'gangneung'); s.castles.gangneung.troops = 900;
  assert.ok(w.march({ from: 'gangneung', to: 'heochang', officers: five }).ok); const ev = until(w, 'battle'), n = w.battleSetup(ev).n; assert.deepEqual(ids(w), five.slice(0, n)); setVigor(s, 'zhaoyun', .2); assert.deepEqual(ids(w), five.filter(x => x !== 'zhaoyun').concat('zhaoyun').slice(0, n));
  assert.deepEqual(w.battleSetup(ev, { officers: ['zhangfei', 'mizhu', 'liubei'] }).sides[0].officers.map(o => o.id), ['zhangfei', 'mizhu', 'liubei'], '고른 차례가 먼저다');
  const d = level(still('liu', 2), 2); guard(d, 'gangneung', ['mizhu', 'zhaoyun', 'guanyu'], 'seongdo'); raid(d, 'cao', 'heochang', 'gangneung', ['xuhuang', 'yujin', 'xiahoudun'], 165); until(d, 'battle'); const l = ids(d); assert.equal(l[0], 'guanyu'); assert.equal(l.at(-1), 'mizhu');
});

// ── 장수의 체력 ──
const VIG = (s, id) => +vigorNow(s, id).toFixed(6);
test('전투를 마친 체력이 그대로 이어지고, 성에서 쉴 때만 한 달에 20%씩 찬다', () => {
  const w = still(), s = w.s; w.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun', 'zhugeliang'] }); const ev = until(w, 'battle'), set = w.battleSetup(ev, { officers: ['guanyu', 'zhangfei', 'zhaoyun'] }), foe = set.sides[1].officers[0].id;
  const out = w.applyBattle(ev, over(set, 1, [[], []], .6, [{ guanyu: .5, zhangfei: .3, zhaoyun: 1 }, { [foe]: .8 }])); assert.deepEqual(['guanyu', 'zhangfei', 'zhaoyun', 'zhugeliang', foe].map(id => VIG(s, id)), [.5, .3, 1, 1, .8], '싸우지 않은 장수는 그대로다');
  assert.deepEqual([out.vigor[0].guanyu.was, out.vigor[0].guanyu.k, out.vigor[0].guanyu.ready, out.vigor[0].zhaoyun.ready], [1, .5, false, true]); assert.equal(out.vigor[0].guanyu.hp, Math.round(out.vigor[0].guanyu.hpMax * .5)); assert.equal(out.vigor[0].zhugeliang, undefined);
  const a = s.armies.find(x => x.officers.includes('guanyu')), road = a.day1 - s.day; assert.equal(a.kind, 'retreat'); assert.ok(road > 0); assert.deepEqual([w.vigorOf('guanyu').days, w.vigorOf('guanyu').full], [road + 15, road + 75], '성에 닿은 뒤부터 열닷새');
  pass(w, road - 1); assert.equal(VIG(s, 'guanyu'), .5, '길 위에서는 차지 않는다'); pass(w, 1); assert.equal(s.officers.guanyu.state, 'ok'); assert.equal(w.vigorOf('guanyu').days, 15); pass(w, 14); assert.equal(fit(s, 'guanyu'), false); assert.equal(w.vigorOf('guanyu').days, 1); pass(w, 1); assert.ok(fit(s, 'guanyu') && w.vigorOf('guanyu').ready);
  pass(w, 15); assert.equal(VIG(s, 'guanyu'), .7, '서른 날에 20%'); assert.equal(VIG(s, 'zhangfei'), .5); pass(w, 60); assert.equal(VIG(s, 'guanyu'), 1, '다 차면 멈춘다');
  // 다음 싸움에는 그 체력으로 나선다. 전투가 끝나고 체력이 늘어나는 일은 없다
  setVigor(s, 'zhangfei', .62); const r = w.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun'] }); assert.ok(r.ok, r.why); const e2 = until(w, 'battle'), s2 = w.battleSetup(e2), z = s2.sides[0].officers.find(o => o.id === 'zhangfei'); assert.equal(z.hp, Math.round(z.hpMax * .62)); w.applyBattle(e2, over(s2, 1, [[], []], .6, [{ zhangfei: 1 }, {}])); assert.equal(VIG(s, 'zhangfei'), .62);
});
test('쓰러졌던 장수는 5%에서 시작한다. 옥에 갇힌 동안에는 차지 않는다', () => {
  for (const choice of ['jail', 'release', 'recruit']) {
    const w = still('liu', 3), s = w.s; guard(w, 'heochang', ['xuhuang', 'yujin', 'caohong'], 'nakyang'); s.officers.xuhuang.loyal = 0; siegeWin(w, ['xuhuang']); assert.deepEqual(s.captives, ['xuhuang']); assert.equal(VIG(s, 'xuhuang'), T.VIGOR_FELL); const r = w.decideCaptive('xuhuang', choice); assert.ok(r.ok, r.line); assert.equal(VIG(s, 'xuhuang'), T.VIGOR_FELL);
    if (choice === 'jail') { pass(w, 40); assert.equal(VIG(s, 'xuhuang'), .05); assert.ok(w.decideCaptive('xuhuang', 'release').ok); assert.equal(VIG(s, 'xuhuang'), .05); }
    for (let k = 0; k < 90 && s.officers.xuhuang.state !== 'ok'; k++) w.advance(1); assert.equal(s.officers.xuhuang.state, 'ok'); const from = VIG(s, 'xuhuang'); pass(w, 30); assert.ok(Math.abs(VIG(s, 'xuhuang') - from - .2) < 1e-5); if (choice === 'recruit') assert.equal(s.officers.xuhuang.f, 'liu');
  }
  // 우리 군주가 쓰러졌다가 달아났을 때, 싸우다 쓰러진 장수가 사로잡혔을 때
  const v = still(), t = v.s, o = siegeWin(v, ['liubei', 'guanyu'], { winner: 1 }).out; assert.deepEqual(o.escaped, ['liubei']); assert.equal(VIG(t, 'liubei'), .05); assert.ok(o.jailed.includes('guanyu')); assert.equal(VIG(t, 'guanyu'), .05); assert.equal(o.vigor[0].liubei.k, .05);
});
test('체력이 60%가 안 되면 치러 갈 수도, 길을 막으러 나갈 수도 없다. 까닭과 남은 날을 말해 준다', () => {
  const w = still(), s = w.s; setVigor(s, 'zhaoyun', .52); const go = officers => w.march({ from: 'gangneung', to: 'heochang', officers }), r = go(['guanyu', 'zhaoyun']); assert.deepEqual([r.ok, r.why, r.who, r.wait], [false, '조운은 지쳐 있음. 12일 더 쉬면 출진 가능', 'zhaoyun', 12]);
  assert.equal(s.armies.length, 0); assert.ok(w.move(['zhaoyun'], 'gangneung', 'seongdo').ok, '우리 성끼리는 옮길 수 있다'); assert.ok(go(['guanyu', 'zhangfei']).ok, '기운 있는 장수들은 떠난다');
  const v = still(), t = v.s; for (const id of readyIn(t, 'gangneung')) setVigor(t, id, .3); setVigor(t, 'guanyu', .4); const c = v.canMarch('gangneung', 'heochang'); assert.deepEqual([c.ok, c.kind, c.wait], [false, 'attack', 30]); assert.match(c.why, /지쳐 있음.*30일/); assert.ok(v.canMarch('gangneung', 'seongdo').ok);
  setVigor(t, 'guanyu', .6); assert.ok(v.canMarch('gangneung', 'heochang').ok); assert.ok(v.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu'] }).ok, '꼭 60%면 나선다');
  // 막으러 나가는 답에도 지친 장수는 끼지 않는다
  const { w: x, s: y } = facing(); for (const id of ['guanyu', 'zhangfei']) setVigor(y, id, .2); const meet = x.answers(x.threats()[0]).find(k => k.kind === 'meet'); assert.ok(meet && !meet.officers.includes('guanyu') && !meet.officers.includes('zhangfei')); assert.equal(x.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu'], meet: true }).ok, false); for (const id of readyIn(y, 'gangneung')) setVigor(y, id, .2); assert.equal(x.answers(x.threats()[0]).find(k => k.kind === 'meet'), undefined);
  // 1월의 일은 지쳐도 할 수 있다
  const j = make(), id = j.s.castles.gangneung.officers[0]; setVigor(j.s, id, .1); assert.ok(j.assign(id, 'farm', 'gangneung').ok); assert.ok(j.suggest('gangneung').some(k => k.officer === id));
});
test('성을 지키는 싸움에는 지친 장수도 지금 체력 그대로 서고, 나설 장수를 고를 때 체력을 함께 본다', () => {
  const w = still(), s = w.s; guard(w, 'gangneung', ['guanyu', 'zhangfei', 'zhaoyun'], 'seongdo'); send(w, { f: 'cao', from: 'heochang', to: 'gangneung', officers: ['xuhuang', 'yujin', 'xiahoudun'], troops: 600, kind: 'attack' }); const ev = until(w, 'battle');
  setVigor(s, 'guanyu', .2); setVigor(s, 'zhangfei', .5); setVigor(s, 'yujin', .45); const [a, b] = w.battleSetup(ev).sides, at = (l, id) => l.officers.find(o => o.id === id); assert.equal(at(a, 'guanyu').hp, Math.round(at(a, 'guanyu').hpMax * .2)); assert.equal(at(a, 'zhaoyun').hp, at(a, 'zhaoyun').hpMax); assert.equal(at(b, 'yujin').hp, Math.round(at(b, 'yujin').hpMax * .45));
  const l = w.battleWarnings(ev), mine = l.find(x => x.kind === 'tired'), foe = l.find(x => x.kind === 'foetired'); assert.deepEqual([[...mine.ids].sort(), foe.ids], [['guanyu', 'zhangfei'], ['yujin']]); assert.match(mine.text, /아직 지쳐 있음/); assert.match(foe.text, /^적장 우금은 지쳐 있음/);
  for (const id of ['machao', 'huangzhong']) put(w, id, 'gangneung'); assert.deepEqual([...w.battleSetup(ev).sides[0].advice.officers].sort(), ['huangzhong', 'machao', 'zhaoyun'], '기운 있는 장수가 더 있으면 그들을 앞세운다'); setVigor(s, 'guanyu', 1); assert.ok(w.battleSetup(ev).sides[0].advice.officers.includes('guanyu'));
});
test('컴퓨터 군주도 지친 장수는 치러 보내지 않고, 지친 적은 더 만만하게 본다', () => {
  let out = 0, weary = 0; for (const [lord, seed] of [['liu', 4], ['cao', 5], ['sun', 6]]) {
    const w = make(lord, seed), s = w.s, adv = w.advance.bind(w), seen = new Set(); w.advance = d => { const r = adv(d); for (const a of s.armies) if (!seen.has(a.id)) { seen.add(a.id); if (a.f !== lord && ['attack', 'block'].includes(a.kind) && a.day0 === s.day && !a.prey) { out++; for (const id of a.officers) assert.ok(fit(s, id), `${OFFICER[id].name} ${vigorNow(s, id)}`); } } if (Object.keys(s.ai).some(f => castlesOf(s, f).some(c => readyIn(s, c).some(id => !fit(s, id))))) weary++; return r; }; playGame(w, 'normal', { years: 6 });
  }
  assert.ok(out > 15 && weary > 100, `떠난 군대 ${out}, 지친 장수가 있던 날 ${weary}`);
  const v = still(), t = v.s, three = ['xuhuang', 'yujin', 'caohong'], go = ['guanyu', 'zhangfei', 'zhaoyun']; guard(v, 'heochang', three, 'nakyang'); t.castles.heochang.troops = 500; const odds = by => siegeOdds(t, go, 600, 'heochang', [], by), fresh = odds(); assert.ok(fresh > .1 && fresh < .9, `${fresh}`);
  for (const id of three) setVigor(t, id, .1); const easy = odds(); assert.ok(easy > fresh + .05, `${fresh} → ${easy}`); assert.ok(Math.abs(odds(t.day + 200) - fresh) < .001, '닿을 때까지 쉰 만큼 도로 찬다'); for (const id of three) setVigor(t, id, 1); for (const id of go) setVigor(t, id, .6); assert.ok(odds() < fresh - .02);
});
test('도움말과 성 정보, 장수첩, 출병 화면이 지친 장수를 알려 준다', () => {
  const w = still(), s = w.s, mine = castlesOf(s, 'liu').flatMap(c => readyIn(s, c)); for (const id of mine) setVigor(s, id, .3);
  const c = w.castle('gangneung'); assert.deepEqual([c.able, c.tired], [0, c.officers.length]); assert.equal(c.vigor.guanyu.k, .3); assert.match(c.danger.text, /^장수들이 지쳐 있음\. /); assert.deepEqual([w.officer('guanyu').vigor.k, w.officer('guanyu').vigor.days], [.3, 45]);
  const none = w.suggestMarch('gangneung', 'heochang'); assert.deepEqual([none.officers, none.wait], [[], 45]); assert.match(none.reason, /지쳐 있음/); assert.match(w.hints().text, /^성도에 장수가 세 명 남아 있음/, '할 일이 있으면 지쳤다는 말보다 먼저다');
  // 할 일이 없을 때, 적이 넘볼 만한 성을 달마다 처음 열흘만 말한다. 남은 날은 어림으로
  const q = still('sun', 7); clear(q, 'hoegye', 'geoneop'); for (const c of castlesOf(q.s, 'sun')) for (const id of readyIn(q.s, c)) setVigor(q.s, id, .3); assert.match(q.hints().text, /^지금 시상의 장수들이 모두 지쳐 있음\. 적이 오면 막기 어려움\. 한 달 넘게 쉬면 다시 출진 가능$/); q.s.date = 11; assert.doesNotMatch(q.hints().text, /지쳐 있/);
  for (const id of mine) setVigor(s, id, 1); setVigor(s, 'zhangfei', .7); setVigor(s, 'zhaoyun', .52); guard(w, 'heochang', ['xuhuang', 'yujin', 'caohong'], 'nakyang'); setVigor(s, 'xuhuang', .1); const v = w.marchView({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun'] });
  assert.equal(v.vigor.zhangfei.k, .7); assert.ok(v.notes.includes('조운은 지쳐 있음. 12일 더 쉬면 출진 가능')); assert.ok(v.notes.some(t => /^장비는 아직 다 쉬지 못함/.test(t))); assert.ok(v.notes.some(t => /지키는 서황은 지쳐 있음/.test(t))); for (const t of v.notes) assert.doesNotMatch(t, LATIN);
  assert.ok(!w.suggestMarch('gangneung', 'heochang').officers.includes('zhaoyun'), '추천에는 지친 장수가 없다');
});
test('저장하고 다시 읽어도 체력이 그대로이고, 체력이 적히지 않은 예전 저장은 모두 기운이 가득하다', () => {
  const w = still(), s = w.s; setVigor(s, 'guanyu', .33); setVigor(s, 'zhangfei', .1); w.march({ from: 'hanjung', to: 'jangan', officers: readyIn(s, 'hanjung').slice(0, 1) }); pass(w, 7); const x = World.load(JSON.stringify(w.save())); for (const id of Object.keys(s.officers)) assert.equal(vigorNow(x.s, id), vigorNow(s, id), id); pass(w, 20); pass(x, 20); assert.equal(JSON.stringify(x.save()), JSON.stringify(w.save())); assert.ok(vigorNow(s, 'guanyu') > .5 && vigorNow(s, 'guanyu') < .52);
  const old = make('sun', 4).save(); old.v = 1; for (const k of ['map', 'quest', 'pacts', 'bonds', 'faith', 'envoys', 'plea', 'lastPlea', 'mail']) delete old[k]; const y = World.load(old); for (const id of Object.keys(y.s.officers)) { assert.equal(y.s.officers[id].vigor, undefined); assert.equal(vigorNow(y.s, id), 1); assert.ok(fit(y.s, id)); } assert.equal(y.officer('sunquan').vigor.ready, true);
});

// ── 적의 움직임 ──
test('적이 우리 성으로 떠나면 미리 알려 주고, 막거나 도울 시간이 있다', () => {
  let seen = 0, meet = 0, help = 0;
  for (let seed = 1; seed <= 14 && seen < 10; seed++) {
    const w = flow('liu', seed);
    for (let k = 0; k < 900 && seen < 10; k++) {
      if (w.s.phase === 'january') { w.finishJanuary(); continue; } if (w.s.phase === 'battle') { w.applyBattle(w.s.pending, w.quickBattle(w.s.pending)); continue; } if (w.s.phase === 'captives') { settleAll(w); continue; } if (w.s.phase !== 'flow') break;
      for (const e of w.advance(1)) if (e.t === 'warn' && e.stage === 'muster') { for (const a of answersOf(w, e)) if (a.kind === 'help') { help++; assert.ok(a.days <= e.days); assert.match(a.text, HANGUL); } } else if (e.t === 'warn' && e.stage === 'march') {
        seen++; assert.equal(e.stop, true); assert.ok(w.army(e.army)); assert.equal(e.day1 - w.s.day, e.days); assert.ok(e.days >= 25, '길을 떠날 때 알려 준다'); assert.match(e.text, HANGUL);
        const ans = answersOf(w, e); assert.equal(ans[0].kind, 'wait'); assert.deepEqual(w.answers(e), [], '보통에서는 어떻게 막을지 권하지 않는다'); for (const a of ans) { assert.match(a.text, HANGUL); if (a.kind === 'help') { help++; assert.ok(a.days <= e.days); } if (a.kind === 'meet') meet++; }
      }
    }
  }
  assert.ok(seen >= 5, `경고 ${seen}번`); assert.ok(meet > 0 && help > 0, `마중 ${meet}, 도움 ${help}`);
});
test('후방에서 도우러 갈 때도 성에 장수 한 명은 남긴다', () => {
  const w = still(), five = ['zhangliao', 'xuchu', 'dianwei', 'xiahoudun', 'caocao']; for (const id of five) put(w, id, 'jangan'); w.s.castles.jangan.troops = 2000; send(w, { f: 'cao', from: 'jangan', to: 'hanjung', officers: five, troops: 1400, kind: 'attack' });
  const h = w.answers(w.threats()[0]).find(x => x.kind === 'help' && x.from === 'seongdo'); assert.ok(h); assert.equal(h.officers.length, readyIn(w.s, 'seongdo').length - 1); assert.ok(w.answer(h).ok); assert.equal(readyIn(w.s, 'seongdo').length, 1);
});
test('오래 내버려 둔 플레이어도 두 해쯤이면 공격받고, 보통에서는 막아 볼 만한 싸움이 많다', () => {
  // 보통의 전투는 플레이어 편이 조금 센 채로 싸운다(quick.js의 HARD). 그래서 가만히 있어도 열에 여덟아홉은 지킨다
  let early = 0, held = 0, n = 0; for (const lord of ['liu', 'cao', 'sun']) for (let k = 0; k < 8; k++) { const w = make(lord, 60 + k * 9); let first = null; playGame(w, 'passive', { years: 5, onEvent: (_, e) => { if (e.t === 'warn' && e.stage === 'march' && first === null) first = w.s.day; if (e.t === 'fought' && e.ev.kind === 'siege') { n++; if (w.s.castles[e.ev.castle].f === lord) held++; } } }); if (first !== null && first <= 900) early++; }
  assert.ok(early >= 14, `두 해 반 안에 공격받은 판 ${early}/24`); assert.ok(n >= 20 && held / n > .3 && held / n < .95, `지킨 싸움 ${held}/${n}`);
});
test('마중을 나가면 길에서 만나 싸운다', () => {
  const w = still('liu'), foe = w.s.castles.heochang.officers.slice(0, 5); const come = raid(w, 'cao', 'heochang', 'gangneung', foe, 900, 45);
  assert.equal(w.threats()[0].army, come.id); const a = w.answers(w.threats()[0]).find(x => x.kind === 'meet'); assert.ok(a); assert.ok(w.answer(a).ok); const ev = until(w, 'battle'); assert.equal(ev.kind, 'field'); assert.ok(w.s.day < 45);
  w.applyBattle(ev, over(w.battleSetup(ev), 0)); assert.equal(w.s.armies.find(x => x.f === 'liu').kind, 'retreat', '이긴 뒤에는 성으로 돌아온다');
});
// ── 길에서 막아서기 ──
// 허창의 조조군이 강릉으로 쳐들어오고, 우리가 길로 나가 막는 자리. 컴퓨터 군주는 재워 두었다
const facing = (troops = 900, own = 900) => {
  const w = still('liu'), s = w.s, foe = ['xiahoudun', 'xuchu', 'dianwei', 'zhangliao', 'yujin']; for (const id of foe) { s.officers[id].marks = []; put(w, id, 'heochang', 'cao'); }
  s.castles.heochang.troops = 2000; s.castles.gangneung.troops = own; const a = send(w, { f: 'cao', from: 'heochang', to: 'gangneung', officers: foe, troops, kind: 'attack' });
  return { w, s, a, ans: w.answers(w.threats()[0]).find(x => x.kind === 'meet') };
};
// 한중의 유비군이 장안으로 쳐들어가고, 적이 길로 나와 막아선 자리
const blocked = (stay = [], men = 600, lv = 1) => {
  const w = still('liu'), s = w.s; guard(w, 'jangan', ['zhanghe', 'pangde', 'xuhuang', ...stay], 'nakyang'); s.castles.jangan.troops = men; s.castles.hanjung.troops = 1200; for (const id of ['machao', 'huangzhong', 'weiyan']) { put(w, id, 'hanjung'); s.officers[id].lv = lv; }
  const r = w.march({ from: 'hanjung', to: 'jangan', officers: ['machao', 'huangzhong', 'weiyan'] }); assert.ok(r.ok, r.why); const a = w.army(r.army);
  const b = send(w, { f: 'cao', from: 'jangan', to: 'hanjung', officers: ['zhanghe', 'pangde', 'xuhuang'], troops: men - 50, kind: 'block', meet: true }); return { w, s, a, b };
};
test('제 성으로 오는 길을 막아설 때는 성 사람들이 빈자리에 함께 서고, 치러 온 쪽에는 없다', () => {
  const { w, s } = facing(275, 190), five = readyIn(s, 'gangneung').slice(0, 5); assert.ok(w.march({ from: 'gangneung', to: 'heochang', officers: five, men: Object.fromEntries(five.map(id => [id, 30])), meet: true }).ok);
  const ev = until(w, 'battle'), set = w.battleSetup(ev), [me, foe] = set.sides, crowd = Math.round(s.castles.gangneung.wall * T.MILITIA_ROAD) + Math.min(T.FOLK_MAX, five.length - set.n) * T.FOLK_MAN;
  assert.equal(ev.kind, 'field'); assert.deepEqual(me.own, me.officers.map(() => 30)); assert.equal(me.folk, Math.min(crowd, total(me.officers.map(o => menCap(s.officers[o.id]) - 30)))); assert.ok(me.folk > 5); assert.equal(total(me.troops), 30 * me.officers.length + me.folk); assert.equal(foe.folk, 0);
});
test('길에서 져도 적보다 먼저 성으로 돌아와 한 번 더 막고, 물러나는 길에 병사를 더 잃는다', () => {
  const { w, s, a, ans } = facing(); w.answer(ans); const ev = until(w, 'battle'), own = w.army(ev.armies[0]), set = w.battleSetup(ev), had = own.troops, out = w.applyBattle(ev, over(set, 1, [[], []], .5));
  const left = had - out.men[0]; assert.ok(Math.abs(own.troops - left * (1 - T.ROUT)) <= own.officers.length / 2, '장수마다 따르는 병사에서 같은 몫이 흩어진다'); assert.match(out.news.join(' '), /성으로 물러나 다시 막아야 함.*더 잃음/); assert.ok(own.day1 <= a.day1);
  const next = until(w, 'battle'); assert.equal(next.kind, 'siege'); assert.equal(next.castle, 'gangneung'); for (const id of ans.officers) assert.ok(s.castles.gangneung.officers.includes(id), id); assert.equal(s.day, a.day1);
});
test('싸우지 않고 물러난 부대도 적보다 먼저 성에 들어간다', () => {
  const { w, s, a, ans } = facing(); w.answer(ans); const ev = until(w, 'battle'); assert.ok(w.leaveBattle(ev).ok); const next = until(w, 'battle'); assert.equal(next.kind, 'siege'); assert.equal(s.day, a.day1); assert.ok(ans.officers.every(id => s.castles.gangneung.officers.includes(id)));
});
test('벌판에서 이겨도 쓰러진 병사는 돌아오지 않는다. 공성에서도 같다', () => {
  const { w, a } = blocked(['caohong']), ev = until(w, 'battle'), had = a.troops; assert.equal(ev.kind, 'field'); const out = w.applyBattle(ev, over(w.battleSetup(ev), 0, [[], []], .6)); assert.ok(out.men[0] > 50); assert.equal(a.troops, had - out.men[0]); assert.match(out.news.join(' '), /장안으로 계속 나아감/); assert.doesNotMatch(out.news.join(' '), /다친|돌아왔/); w.s.castles.jangan.troops = 1900;
  const next = until(w, 'battle'), before = a.troops; assert.equal(next.kind, 'siege'); const lost = w.applyBattle(next, over(w.battleSetup(next), 1, [[], []], .6)).men[0]; assert.equal(a.troops, before - lost);
});
test('길에서 진 컴퓨터 군주는 거의 빈 작은 성만 버리고 달아난다. 큰 성, 군주의 성, 마지막 성, 플레이어의 첫 성에서는 끝까지 싸운다', () => {
  // 쳐들어온 다섯이 8레벨이면 어느 경우나 지킬 가망이 다섯에 하나가 안 된다. 그래도 싸우는 것은 규칙 때문이다
  const run = ({ to = 'sisang', guards = ['lingtong', 'dingfeng'], men = 130, taken = 1, last = false } = {}) => {
    const w = still('liu'), s = w.s, from = to === 'sisang' ? 'gangneung' : 'hanjung', f = s.castles[to].f, five = ['guanyu', 'zhangfei', 'zhaoyun', 'machao', 'huangzhong']; s.tally.taken = taken; guard(w, to, guards, f === 'sun' ? 'geoneop' : 'nakyang'); s.castles[to].troops = men; for (const id of five) { put(w, id, from); s.officers[id].lv = 8; } s.castles[from].troops = 1700;
    if (last) for (const c of castlesOf(s, f)) if (c !== to) { for (const id of [...s.castles[c].officers]) put(w, id, 'heochang', 'cao'); s.castles[c].f = 'cao'; }
    assert.ok(w.march({ from, to, officers: five }).ok); send(w, { f, from: to, to: from, officers: guards, troops: men - 20, kind: 'block', meet: true }); const ev = until(w, 'battle'); assert.equal(ev.kind, 'field'); w.applyBattle(ev, over(w.battleSetup(ev), 0, [[], []], .4));
    for (let k = 0; k < 90; k++) { const e = w.advance(1).find(x => x.t === 'take' || x.t === 'battle'); if (e) return { w, s, e }; } return { e: {} };
  };
  const a = run(); assert.equal(a.e.t, 'take'); assert.match(a.e.text, /손권군이 시상을 버리고 달아남\. 이제 우리 성/); assert.equal(a.s.castles.sisang.f, 'liu'); assert.ok(a.s.armies.some(x => x.f === 'sun' && x.officers.includes('lingtong')), '지키던 장수는 이웃 성으로 간다');
  for (const more of [{ taken: 0 }, { guards: ['sunquan', 'dingfeng'] }, { last: true }, { to: 'jangan', guards: ['zhanghe', 'pangde'] }]) { const b = run(more); assert.equal(b.e.t, 'battle', JSON.stringify(more)); assert.equal(b.e.kind, 'siege'); }
});
test('플레이어가 오래 싸우지 않으면 이웃 군주가 편지로 알리고 꼭 쳐들어온다', () => {
  let calls = 0, off = 0, days = 0, long = 0; for (const lord of ['liu', 'cao', 'sun']) for (const seed of [21, 22, 23]) {
    const w = make(lord, seed), s = w.s; let last = 0, sure = null; for (let g = 0; g < 9000 && s.day < 5 * 360; g++) {
      if (s.phase === 'january') { w.finishJanuary(); continue; } if (s.phase === 'battle') { w.applyBattle(s.pending, w.quickBattle(s.pending)); last = s.day; continue; } if (s.phase === 'captives') { settleAll(w); continue; } if (s.phase !== 'flow') break;
      for (const e of w.advance(1)) { if (e.t === 'warn' && e.stage === 'muster' && s.ai[e.f].plan?.sure) { calls++; sure = e; } if (e.t === 'warn' && e.stage === 'march') { if (sure && sure.f === e.f) sure = null; last = s.day; } if (e.t === 'calm' && sure && sure.f === e.f && sure.to === e.to) { off++; assert.match(e.text, /다른 적을 막느라/); } }
      if (castlesOf(s, lord).length < 2) last = s.day; days++; if (s.day - last > T.QUIET[1] + 60 && castlesOf(s, lord).some(c => foesNear(s, c).some(n => { const x = party(s, n.id, c, { keep: 1, stay: 200 }); return x && (x.p >= T.STIR_MIN || (x.officers.length >= T.SMALL && x.troops >= 300)); }))) long++;       // 군대다운 군대를 보낼 이웃이 하나도 없으면 더 늦어질 수 있다
    }
  }
  assert.ok(calls > 8 && off * 10 <= calls, `${calls}번 가운데 ${off}번을 거두었다`); assert.ok(long < days * .03, `${days}일 가운데 ${long}일`);
});
test('190년 판에서 하나뿐인 우리 성은 어려움에서도 세 해 동안 치지 않는다. 그 뒤에는 오지만 이웃 성에서 군사를 더 불러 모으지는 않는다', () => {
  const seen = { one: 0, more: 0, called: 0 };
  for (const [lord, style] of [['liu', 'passive'], ['liu', 'normal'], ['cao', 'normal']]) for (let k = 1; k <= 4; k++) {
    const w = World.create({ map: 'y190', lord, seed: k * 13, difficulty: 2 }), s = w.s, emit = w.emit.bind(w);
    w.emit = e => { if (e.t === 'warn' && e.stage === 'muster') { const alone = castlesOf(s, lord).length === 1, called = s.armies.filter(a => a.f === e.f && a.kind === 'move' && a.day0 === s.day && a.path.at(-1) === e.from).reduce((n, a) => n + a.officers.length, 0) > (castlesOf(s, lord).length === 1 ? 1 : 0); seen[alone ? 'one' : 'more']++; if (alone) { assert.ok(s.day >= 1080, `${lord} ${k * 13} ${s.day}일`); assert.equal(called, false, `${lord} ${k * 13} ${s.day}일에 불러 모음`); } else if (called) seen.called++; } return emit(e); };
    playGame(w, style, { years: 5 });
  } assert.ok(seen.one >= 4 && seen.more >= 8 && seen.called >= 1, JSON.stringify(seen));
});
test('컴퓨터 군주는 넉넉히 막을 수 있거나 두 길로 쳐들어오면 성을 나오지 않고, 다른 적과도 맞닿았으면 한 명은 남긴다', () => {
  const w = still('liu'), s = w.s; guard(w, 'heochang', ['xiahoudun', 'xuchu', 'dianwei', 'yujin'], 'nakyang'); s.castles.heochang.troops = 900; const foe = { f: 'liu', ids: ['guanyu', 'zhangfei', 'zhaoyun'], men: 600, from: 'gangneung' };
  const go = comesOut(s, 'heochang', foe, .5); assert.ok(go); assert.ok(go.officers.length <= 4 && go.hold > go.p); assert.equal(comesOut(s, 'heochang', foe, .9), null);
  s.castles.habi.f = 'sun'; assert.ok(comesOut(s, 'heochang', foe, .5).officers.length <= 3, '하비에도 적이 있다');
  s.armies.push({ id: 'x9', f: 'sun', kind: 'attack', from: 'habi', to: 'heochang', road: roadOf('habi', 'heochang').road, officers: ['zhoutai'], troops: 200, gold: 0, day0: s.day, day1: s.day + 35, meet: false }); assert.equal(comesOut(s, 'heochang', foe, .5), null);
});
test('돌격을 좋아하는 대장은 성을 나오기 쉽고, 버티기를 좋아하는 대장은 성에 머문다', () => {
  const lean = chief => { const w = still('liu'), s = w.s; guard(w, 'heochang', [chief, 'yujin', 'manchong', 'xunyu'].filter(id => OFFICER[id]), 'nakyang'); s.castles.heochang.troops = 900; const x = comesOut(s, 'heochang', { f: 'liu', ids: ['guanyu', 'zhangfei', 'zhaoyun'], men: 600, from: 'gangneung' }, .5); assert.equal(x.chief, chief); return x.lean - (x.hold - .5); };
  assert.equal(OFFICER.xiahoudun.habit, 'charge'); assert.equal(OFFICER.caoren.habit, 'hold'); assert.ok(lean('xiahoudun') > lean('caoren') + .1);
});
test('맞붙은 만큼만 배운다: 나서자마자 물러난 싸움에서는 어느 쪽도 배우지 않는다', () => {
  // left 남은 병사의 몫, fell 쓰러진 장수, hp 남은 체력. 우리는 성을 치러 갔다가 곧바로 물러난다(winner 1)
  const run = (left, { fell = false, hp = 1 } = {}) => {
    const w = still(), s = w.s; w.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun', 'zhugeliang'] }); const ev = until(w, 'battle'), set = w.battleSetup(ev), ids = [...s.armies.find(a => a.f === 'liu' && a.kind === 'attack').officers, ...s.castles.heochang.officers], was = ids.map(id => learned(s.officers[id]));
    w.applyBattle(ev, over(set, 1, [fell ? [set.sides[0].officers[0].id] : [], []], left, set.sides.map(x => Object.fromEntries(x.officers.map(o => [o.id, hp]))))); return ids.map((id, k) => learned(s.officers[id]) - was[k]);
  };
  const none = run(1), full = run(.3), some = run(.95), tired = run(1, { hp: .9 }), down = run(1, { fell: true }); assert.ok(none.length >= 6 && none.every(n => n === 0), none.join(' ')); assert.ok(full.every(n => n > 0), full.join(' '));
  assert.deepEqual(run(.74), full, '넷 가운데 하나를 넘게 쓰러졌으면 다 배운다'); assert.ok(down.every((n, k) => n >= full[k]), '장수가 쓰러졌으면 병사를 잃지 않았어도 다 배운다'); full.forEach((n, k) => { assert.ok(Math.abs(some[k] - n * .2) <= 1.5, `${some[k]} / ${n}`); assert.ok(Math.abs(tired[k] - n * .4) <= 1.5, `${tired[k]} / ${n}`); });
});
test('싸워 보지도 않고 물러나면 성벽도 고을도 적장의 마음도 그대로다', () => {
  // left 남은 병사의 몫, gate 성문이 부서졌나. 우리는 이간계를 쓰고 물러난다
  const run = (left, gate = false) => {
    const w = still(), s = w.s; w.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun', 'zhugeliang'] }); const ev = until(w, 'battle'), set = w.battleSetup(ev), c = s.castles.heochang, foes = set.sides[1].officers.map(o => o.id), was = [c.wall, c.pop];
    w.applyBattle(ev, { ...over(set, 1, [[], []], left, set.sides.map(x => Object.fromEntries(x.officers.map(o => [o.id, 1])))), gate, fought: set.sides.map(x => x.officers.map(o => o.id)), igan: [{ back: false, wit: 98 }, null] });
    return { wall: was[0] - c.wall, gone: 1 - c.pop / was[1], hurt: c.hurt === s.day, shaken: foes.filter(id => s.officers[id].sown === s.year).length };
  };
  const none = run(1), full = run(.3), some = run(.95), gate = run(1, true), W = full.wall; assert.deepEqual([none.wall, none.gone, none.hurt, none.shaken], [0, 0, false, 0]);
  assert.ok(W > 0 && Math.abs(full.gone - T.POP_SIEGE) < .002 && full.shaken > 0, JSON.stringify(full)); assert.equal(some.wall, Math.round(W * .2)); assert.ok(Math.abs(some.gone - T.POP_SIEGE * .2) < .002, `${some.gone}`);
  assert.equal(gate.wall, W, '부서진 성문은 언제나 센다'); assert.equal(run(.3, true).wall, W * 2);
});
test('적이 떠났다는 소식은 며칠 뒤에야 닿는다. 그 전에는 돕지도 막아서지도 않는다', () => {
  let n = 0; for (let k = 0; k < 20; k++) { const w = make(['liu', 'cao', 'sun'][k % 3], 40 + k, { difficulty: k % 2 }), s = w.s; playGame(w, 'normal', { years: 6, onEvent: (_, e) => { const to = e.t === 'help' ? e.to : e.t === 'warn' && e.stage === 'meet' ? e.from : null; if (!to) return; if (e.stage) { const b = w.army(e.army), a = w.army(e.mine); assert.ok(b.kind === 'block' && b.officers === e.officers && a.f === s.player && a.to === b.from && a.road === b.road); assert.match(e.text, k % 2 ? /길에서 먼저 싸우게 됨$/ : /길에서 먼저 싸우게 됨\. (많이 불리함|조금 불리함|해 볼 만함|유리함|크게 유리함)$/); assert.deepEqual(w.answers(e).map(x => x.kind), ['go', 'recall']); } const a = s.armies.find(x => x.f === s.player && x.kind === 'attack' && x.to === to); if (a) { n++; assert.ok(s.day - a.day0 >= T.MIND.NEWS[w.difficulty], `${s.day - a.day0}일`); } } }); }
  assert.ok(n > 8, `${n}번`);
});
test('적과 같은 날 닿은 응원군은 함께 싸운다', () => {
  const { w, s, a } = facing(); put(w, 'machao', 'seongdo'); s.castles.seongdo.troops = 800; const r = w.move(['machao'], 'seongdo', 'gangneung', { troops: 300 }); assert.ok(r.ok); w.army(r.army).day1 = a.day1; const ev = until(w, 'battle'); assert.equal(s.day, a.day1); assert.ok(s.castles.gangneung.officers.includes('machao')); const set = w.battleSetup(ev); assert.ok([...set.sides[0].officers.map(o => o.id), ...set.sides[0].bench.map(x => x.off.id)].includes('machao'));
});
test('길만 막으러 나온 적은 우리 성을 노리는 적으로 세지 않고, 그 군주를 돕거나 되막는 일도 없다', () => {
  const { w, a, b } = blocked(); assert.equal(b.kind, 'block'); assert.equal(w.threats().length, 0);
  const [go, back] = w.answers({ t: 'warn', stage: 'meet', army: b.id, mine: a.id }); assert.match(go.text, /^그대로 나아가 싸움\. /); assert.equal(back.text, '마초의 군대를 되돌림'); assert.ok(w.answer(go).ok); assert.equal(a.kind, 'attack'); assert.ok(w.answer(back).ok); assert.equal(a.kind, 'retreat');
  const v = flow('liu', 9), s = v.s; for (const f in s.ai) { s.ai[f].next = 1e9; s.ai[f].plan = null; } s.armies = s.armies.filter(x => x.f !== 'cao'); const foe = s.castles.heochang.officers.slice(0, 3); send(v, { f: 'cao', from: 'heochang', to: 'gangneung', officers: foe, troops: 500, kind: 'attack' });
  assert.ok(v.march({ from: 'gangneung', to: 'heochang', officers: s.castles.gangneung.officers.slice(0, 5), meet: true }).ok); const own = s.armies.at(-1).id; for (let k = 0; k < 20; k++) { const l = v.advance(1); assert.ok(!l.some(e => e.t === 'help' || (e.t === 'warn' && e.stage === 'meet'))); if (s.phase !== 'flow') break; } assert.ok(!s.ai.cao.seen.includes(own));
});
test('떠날 때보다 형편이 크게 나빠지면 되돌리라고 알려 주고, 출병 전에는 적이 어떻게 나올지 귀띔한다', () => {
  const { w, s, a } = blocked(['caohong'], 90, 9); s.armies = s.armies.filter(x => x.kind !== 'block'); const more = l => { for (const id of l) put(w, id, 'jangan'); }; more(['zhanghe', 'pangde']); s.castles.jangan.troops = 150; const was = { ...a.men }; assert.ok(a.hope > .4 && a.men0 === a.troops, `${a.hope}, ${a.men0}명`);
  setMen(a, Object.fromEntries(a.officers.map(id => [id, 12]))); assert.match(w.hints().text, /^길에서 병사를 잃어 장안을 치기에는 모자람\. 마초의 군대를 되돌리는 것도 방법임$/);
  more(['xuhuang', 'lvbu', 'xiahoudun', 'dianwei']); s.castles.jangan.troops = 900; for (const id of ['lvbu', 'xiahoudun', 'dianwei']) s.officers[id].lv = 14; setMen(a, was); const h = w.hints(); assert.match(h.text, /^장안을 지키는 적이 늘어남\. 마초의 군대를 되돌리는 것도 방법임$/); assert.equal(h.act.kind, 'recall'); assert.ok(w.recall(h.act.army).ok);
  const h2 = still('liu'); guard(h2, 'heochang', ['yujin', 'caohong', 'xunyu'], 'nakyang'); h2.s.castles.heochang.troops = 120; h2.s.castles.nakyang.troops = 700; h2.s.castles.gangneung.troops = 700; const five = h2.suggestMarch('gangneung', 'heochang'); assert.ok(five.p > .4); assert.ok(h2.marchView({ from: 'gangneung', to: 'heochang', ...five }).notes.some(t => /^적이 (낙양이나 하비|하비나 낙양|낙양)에서 도우러 올 수 있음$/.test(t)));
  // 시작하자마자가 아니라 한 해를 보낸 뒤의 천하도 본다. 처음에는 치러 갈 만한 성에 막으러 나올 만한 적이 거의 없다
  const seen = { block: 0, help: 0 }; for (let k = 1; k <= 10; k++) for (const lord of ['liu', 'cao', 'sun']) for (const map of ['small', 'wide']) { const v = World.create({ lord, seed: k, map, difficulty: 0 }); if (map === 'wide' && k < 6) playGame(v, 'normal', { years: 1 }); if (v.s.phase === 'january') v.finishJanuary(); if (v.s.phase !== 'flow') continue; for (const c of castlesOf(v.s, lord)) for (const n of Object.keys(v.s.castles)) { const g = v.canMarch(c, n), x = g.ok && g.kind === 'attack' && v.suggestMarch(c, n); if (!x) continue; for (const t of v.marchView({ from: c, to: n, ...x }).notes) { if (/막아설 수 있음/.test(t)) seen.block++; if (/도우러 올 수 있음/.test(t)) seen.help++; assert.match(t, HANGUL); assert.doesNotMatch(t, LATIN); } } }
  assert.ok(seen.block > 5, JSON.stringify(seen));
});
test('도움말은 이미 막으러 나간 적과 스스로 비운 성을 두고 다시 말하지 않고, 적이 오는 성에서 장수를 빼 가지 않는다', () => {
  const scene = () => { const w = still('liu'), s = w.s, foe = ['xiahoudun', 'xuchu', 'dianwei', 'zhangliao', 'lvbu']; for (const id of foe) { s.officers[id].marks = []; s.officers[id].lv = 6; put(w, id, 'heochang', 'cao'); } clear(w, 'gangneung', 'seongdo'); for (const id of ['jianyong', 'madai', 'mizhu']) put(w, id, 'gangneung'); s.castles.heochang.troops = 2000; s.castles.gangneung.troops = 400; send(w, { f: 'cao', from: 'heochang', to: 'gangneung', officers: foe, troops: 1400, kind: 'attack' }); return w; };
  const a = scene(), h = a.hints(); assert.match(h.text, /강릉은 지키기 어려움\. .*물러나는 것도/); const meet = a.answers(a.threats()[0]).find(x => x.kind === 'meet'); assert.ok(a.answer(meet).ok);
  assert.doesNotMatch(a.hints().text, /강릉/);
  const b = scene(), out = b.hints().act; assert.equal(out.kind, 'move'); assert.ok(b.move(out.officers, out.from, out.to, { troops: out.troops }).ok); assert.equal(readyIn(b.s, 'gangneung').length, 0); assert.doesNotMatch(b.hints().text, /강릉에 지키는 장수 없음|강릉에 장수가 모자람|강릉이 허술함/);
  // 적이 오고 있는 성은 장수를 내주는 곳으로 고르지 않는다
  for (const [lord, seed] of [['liu', 405], ['cao', 203], ['sun', 304]]) { const w = make(lord, seed), s = w.s; for (let g = 0; g < 6000 && s.day < 7 * 360; g++) { if (s.phase === 'january') { w.finishJanuary(); continue; } if (s.phase === 'battle') { w.applyBattle(s.pending, w.quickBattle(s.pending)); continue; } if (s.phase === 'captives') { settleAll(w); continue; } if (s.phase !== 'flow') break;
    const x = s.day % 10 ? null : w.hints(); if (x && x.act) { if (x.act.kind === 'move' && !/물러나는/.test(x.text)) for (const c of [x.act.from, x.act.to]) assert.ok(!s.armies.some(y => y.f !== s.player && y.kind === 'attack' && y.to === c), x.text); if (x.act.kind === 'march') w.march(x.act); else if (x.act.kind === 'move') w.move(x.act.officers, x.act.from, x.act.to, { troops: x.act.troops }); else if (['help', 'meet'].includes(x.act.kind)) w.answer(x.act); else if (x.act.kind === 'recall') assert.ok(w.recall(x.act.army).ok); } w.advance(1); } }
});
test('막으러 나간 부대가 적을 언제 만나는지 도움말이 맞힌다', () => {
  const { w, s, ans } = facing(); clear(w, 'seongdo', 'hanjung'); put(w, 'mizhu', 'seongdo'); assert.ok(w.answer(ans).ok); for (const c of Object.values(s.castles)) c.troops = c.f === 'liu' ? 60 : 2600; const h = w.hints(); assert.match(h.text, /이끄는 군대가 장판 길에서 적을 만나러 가는 중\. .*에 맞붙음$/);
  const said = h.text.match(/중\. (.*)에 맞붙음/)[1]; until(w, 'battle'); assert.ok(said.startsWith(`${s.month}월`), `${said}, 실제 ${s.month}월 ${s.date}일`);
});
test('컴퓨터 군주도 같은 규칙을 따르고, 해마다 거저 레벨이 오르지 않는다', () => {
  const w = make('liu', 3), before = Object.fromEntries(OFFICERS.map(o => [o.id, w.s.officers[o.id].lv])); for (const x of w.suggest()) assert.ok(x); let xp = 0;
  for (let y = 0; y < 2; y++) { w.finishJanuary(); for (let k = 0; k < 720 && w.s.phase !== 'january'; k++) { if (w.s.phase === 'battle') w.applyBattle(w.s.pending, w.quickBattle(w.s.pending)); else if (w.s.phase === 'captives') settleAll(w); else w.advance(1); } }
  // 싸우지 않은 장수는 1월의 훈련으로만 자란다. 해마다 세 레벨을 넘지 못하고, 앞장서 싸운 장수가 앞선다
  const idle = [], busy = []; for (const o of OFFICERS) { const x = w.s.officers[o.id]; if (x.f === 'liu' || x.f === 'free') continue; const up = x.lv - before[o.id]; if (x.wins + x.losses) busy.push(up); else { idle.push(up); assert.ok(up <= 6, `${o.name} ${before[o.id]}→${x.lv}`); } xp += up; }
  const mean = l => l.reduce((a, b) => a + b, 0) / l.length; assert.ok(w.s.news.some(n => n.kind === 'war' || n.kind === 'rumor')); assert.ok(idle.length > 5 && busy.length > 5 && mean(busy) > mean(idle), `${mean(busy).toFixed(1)}, ${mean(idle).toFixed(1)}`); assert.ok(xp > 0);
});
test('컴퓨터 군주끼리도 싸우고, 노림수와 허술한 국경은 소문으로 들린다', () => {
  let war = 0, aim = 0; const weak = [0, 0]; for (let seed = 1; seed <= 12; seed++) { const lv = seed % 2, w = make('sun', seed, { difficulty: lv }); playGame(w, 'passive', { years: 3 }); for (const n of w.s.news) { if (n.kind === 'war' && /치러 떠남/.test(n.text)) war++; if (/노린다는 소문|힘을 쏟는다는 소문/.test(n.text)) aim++; if (/뿐이라는 소문|한 명도 없다는 소문/.test(n.text)) weak[lv]++; } }
  assert.ok(war > 3, `전쟁 ${war}`); assert.ok(aim > 5, `노림수 ${aim}`); assert.ok(weak[0] > 0, `허술한 국경 ${weak}`); assert.equal(weak[1], 0, '보통부터는 어디가 약한지 알려 주지 않는다');
});
test('거의 빈 우리 성은 어려움에서는 곧바로, 쉬움과 보통에서는 더 늦게 노린다', () => {
  const hit = [0, 1, 2].map(difficulty => { let n = 0; for (let seed = 1; seed <= 16; seed++) { const w = flow('liu', seed, { difficulty }); clear(w, 'gangneung', 'seongdo'); put(w, 'jianyong', 'gangneung'); w.s.castles.gangneung.troops = 120; for (let k = 0; k < 120 && w.s.phase === 'flow'; k++) if (w.advance(1).some(e => e.t === 'warn' && e.stage === 'march' && e.to === 'gangneung')) { n++; break; } } return n; });
  assert.ok(hit[2] > hit[1] && hit[1] >= hit[0] + 3, `넉 달 안에 공격받은 판(쉬움, 보통, 어려움) ${hit}`); assert.ok(hit[0] <= 8);
});

// ── 포로 ──
test('성을 잃은 소식은 한 줄이고, 성이 넘어갔다는 소식이 거기서 생긴 일보다 앞에 온다', () => {
  const w = still(), s = w.s; clear(w, 'gangneung', 'seongdo'); put(w, 'jianyong', 'gangneung'); raid(w, 'cao', 'heochang', 'gangneung', ['xiahoudun', 'xuchu'], 200, 5); const ev = until(w, 'battle'), out = w.applyBattle(ev, over(w.battleSetup(ev), 1, [['jianyong'], []])), about = s.news.filter(x => x.day === s.day && /강릉을 .*(빼앗김|지키지 못함)/.test(x.text));
  assert.equal(out.lost, 'gangneung'); assert.equal(out.news[0], '강릉을 조조군에게 빼앗김'); assert.deepEqual(about.map(x => [x.kind, x.text]), [['castle', '강릉을 조조군에게 빼앗김']]);
  let falls = 0, freed = 0; for (const [map, lord, seed] of [['y190', 'cao', 1], ['y190', 'liu', 2], ['wide', 'cao', 3], ['wide', 'sun', 4]]) {
    const v = World.create({ map, lord, seed, difficulty: 1 }), adv = v.advance.bind(v), look = () => { const l = v.s.news.filter(x => x.day === v.s.day && x.text), took = l.findIndex(x => ['castle', 'war'].includes(x.kind) && x.big && /차지|빼앗|얻/.test(x.text)), fall = l.findIndex(x => x.kind === 'fall'), free = l.findIndex(x => x.kind === 'freed' && /구해 냄/.test(x.text)); if (fall >= 0 && took >= 0) { falls++; assert.ok(took < fall, l.map(x => x.text).join(' / ')); } if (free >= 0 && took >= 0) { freed++; assert.ok(took < free, l.map(x => x.text).join(' / ')); } };
    v.advance = d => { const r = adv(d); look(); return r; }; const apply = v.applyBattle.bind(v); v.applyBattle = (...a) => { const r = apply(...a); look(); return r; }; playGame(v, 'normal', { years: 6 });
  } assert.ok(falls >= 5, `${falls}번`);
});
test('진 싸움의 소식은 누가 돌아오는지 사실대로 말한다', () => {
  const say = (left, fell) => { const w = still(); w.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun'] }); const ev = until(w, 'battle'); return w.applyBattle(ev, over(w.battleSetup(ev), 1, [fell, []], left)).news.join(' / '); };
  assert.match(say(1, []), /빼앗지 못함\. 군대는 그대로 돌아오는 중/); assert.match(say(.5, []), /빼앗지 못함\. 남은 병사들은 돌아오는 중/); assert.match(say(0, ['guanyu']), /빼앗지 못함\. 장수들만 돌아오는 중/); assert.match(say(0, ['guanyu', 'zhangfei']), /장수만 돌아오는 중/); assert.match(say(.5, ['guanyu', 'zhangfei', 'zhaoyun']), /아무도 돌아오지 못함/);
});
const siegeWin = (w, fallen, more = {}) => { w.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun', 'zhugeliang', 'liubei'] }); const ev = until(w, 'battle'), set = w.battleSetup(ev), r = over(set, more.winner ?? 0, more.winner === 1 ? [fallen, []] : [[], fallen]); return { ev, set, out: w.applyBattle(ev, r) }; };
test('쓰러진 장수는 전투에서 이긴 쪽만 데려간다', () => {
  const w = still(), { set, out } = siegeWin(w, ['xiahoudun', 'xuchu']); assert.deepEqual(out.captives.sort(), ['xiahoudun', 'xuchu'].filter(x => set.sides[1].officers.some(o => o.id === x)).sort()); assert.equal(w.s.phase, 'captives'); assert.equal(out.taken, 'heochang');
  const l = still(), b = siegeWin(l, ['guanyu', 'zhangfei'], { winner: 1 }); assert.deepEqual(b.out.jailed.length + b.out.freed.length >= 0, true); assert.equal(b.out.captives.length, 0); assert.ok(['captive', 'ok', 'march'].includes(l.s.officers.guanyu.state));
  const d = still(); d.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun', 'zhugeliang', 'liubei'] }); const ev = until(d, 'battle'), r = over(d.battleSetup(ev), 0, [['guanyu'], ['xuchu']]); r.winner = -1; const o = d.applyBattle(ev, r); assert.deepEqual([o.captives, o.jailed], [[], []], '비기면 아무도 잡혀가지 않는다'); assert.equal(d.s.castles.heochang.f, 'cao');
});
test('네 가지 선택은 얻는 것과 뒤탈을 보여 주고, 보여 준 대로 된다', () => {
  for (const choice of ['release', 'execute']) {
    const w = still(); siegeWin(w, ['xiahoudun']); const id = 'xiahoudun', v = w.captiveView(id); assert.deepEqual(v.map(x => x.choice), ['recruit', 'release', 'jail', 'execute']); for (const x of v) { assert.match(x.gain, HANGUL); assert.match(x.cost, HANGUL); }
    const want = v.find(x => x.choice === choice), r = w.decideCaptive(id, choice); assert.ok(r.ok); assert.deepEqual(r.reacts.map(x => [x.id, x.kind]), want.reacts.map(x => [x.id, x.kind]));
    for (const x of r.reacts) { const m = w.s.officers[x.id].marks.find(y => y.me && y.kind === x.kind); assert.ok(m, `${x.id}의 ${x.kind}`); assert.match(m.why, HANGUL); assert.ok(m.year >= 208); assert.equal(m.to, x.to); }
    if (choice === 'release') { assert.ok(favorOf(w.s, id)); assert.equal(w.s.officers[id].f, 'cao'); assert.ok(['ok', 'march'].includes(w.s.officers[id].state)); } else { assert.equal(w.s.officers[id].state, 'dead'); assert.ok(grudgeOf(w.s, 'xiahouyuan').heavy); assert.ok(v[3].confirm.length >= 1); w.advance(400); assert.equal(w.s.officers[id].state, 'dead'); }
  }
});
test('등용이 될지는 미리 정해져 있어서 다시 불러와도 같다. 거절하면 그해에는 다시 권할 수 없다', () => {
  let yes = 0, no = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const w = still('liu', seed); guard(w, 'heochang', ['xuhuang', 'yujin', 'zhanghe', 'pangde', 'caohong'], 'nakyang'); w.s.officers.xuhuang.loyal = 56; siegeWin(w, ['xuhuang', 'yujin']); assert.ok(w.s.captives.includes('xuhuang')); const save = JSON.stringify(w.save()), a = w.decideCaptive('xuhuang', 'recruit'); for (let k = 0; k < 3; k++) assert.equal(World.load(save).decideCaptive('xuhuang', 'recruit').ok, a.ok);
    const f = World.load(save).captiveView('xuhuang')[0].feel; assert.match(f.text, HANGUL); assert.doesNotMatch(f.text, /\d|%/); if (a.ok) { yes++; const o = w.s.officers.xuhuang; assert.equal(o.f, 'liu'); assert.ok(o.loyal >= 35 && o.loyal <= 55); continue; }
    no++; assert.match(a.line, /“.+”/); assert.ok(w.s.captives.includes('xuhuang'), '남은 셋 가운데 다시 고른다'); const v = w.captiveView('xuhuang'); assert.equal(v[0].locked, true); assert.match(v[0].why, /1월/); assert.ok(v.slice(1).every(x => !x.locked)); assert.equal(w.decideCaptive('xuhuang', 'recruit').ok, false); assert.ok(w.decideCaptive('xuhuang', 'jail').ok);
  }
  assert.ok(yes > 0 && no > 0, `응낙 ${yes}, 거절 ${no}`);
});
test('마음을 말로 보여 준 만큼 등용이 된다', () => {
  const by = [0, 0, 0, 0, 0], all = [0, 0, 0, 0, 0]; for (let seed = 1; seed <= 30; seed++) { const w = still('liu', seed); for (const o of OFFICERS) { if (o.f === 'liu' || Object.values(LORD).includes(o.id)) continue; w.s.officers[o.id].loyal = (seed * 13 + o.lv * 7) % 100; const l = w.feeling(o.id).level; all[l]++; if (agrees(w.s, o.id)) by[l]++; } }
  // 화면의 다섯 칸: 다섯 칸과 네 칸은 열에 아홉 넘게, 세 칸은 열에 여섯, 두 칸은 넷에 하나, 한 칸은 아주 드물게
  const p = all.map((n, k) => by[k] / Math.max(1, n)); assert.ok(p[4] > .97 && p[3] > .86 && p[2] > .5 && p[2] < .72 && p[1] > .15 && p[1] < .35 && p[0] < .08, p.map(x => x.toFixed(2)).join(' '));
  let last = 0; for (let v = -60; v <= 120; v++) { const c = chance(v); assert.ok(c >= last && c <= 1); last = c; } assert.equal(chance(-10), 0); assert.equal(chance(80), 1);
  const w = still(); for (const id of ['guanyu', 'zhangfei']) assert.ok(!agrees(w.s, id, 'cao'), '적 군주의 의형제는 따르지 않는다'); const c = still('cao', 5); for (const id of ['guanyu', 'zhangfei', 'liubei']) assert.ok(!agrees(c.s, id));
});
test('첫해에 사로잡은 장수도 열에 서너 명은 그 자리에서 따른다', () => {
  let all = 0, yes = 0; for (const lord of ['liu', 'cao', 'sun']) for (let seed = 1; seed <= 45; seed++) {
    const w = make(lord, seed, { difficulty: 0 }), s = w.s; for (let g = 0; g < 900 && s.day < 360; g++) { if (s.phase === 'january') { w.finishJanuary(); continue; } if (s.phase === 'battle') { w.applyBattle(s.pending, w.quickBattle(s.pending)); continue; } if (s.phase === 'captives') { for (const id of s.captives) { all++; if (agrees(s, id)) yes++; } settleAll(w); continue; } if (s.phase !== 'flow') break; const x = s.day % 10 ? null : w.hints().act; if (x?.kind === 'march') w.march(x); w.advance(1); }
  }
  assert.ok(all > 30 && yes / all > .27 && yes / all < .6, `${all}명 가운데 ${yes}명`);      // 405판을 재면 728명 가운데 239명, 0.33. 135판에서는 0.03쯤 흔들린다
});
test('싸움의 소식과 사로잡은 사람은 실제로 나선 장수를 부른다', () => {
  let won = 0, bench = 0, held = 0; for (const lord of ['liu', 'cao', 'sun']) for (let seed = 1; seed <= 8; seed++) {
    const w = make(lord, seed, { difficulty: 0 }), s = w.s; for (let g = 0; g < 1500 && s.day < 720; g++) {
      if (s.phase === 'january') { w.finishJanuary(); continue; } if (s.phase === 'captives') { settleAll(w); continue; } if (s.phase !== 'battle' && s.phase !== 'flow') break;
      if (s.phase === 'battle') {
        const ev = s.pending, line = w.battleSetup(ev).sides[0].officers.map(o => o.id), army = s.armies.find(a => a.id === ev.armies[0]), cell = ev.castle ? [...s.castles[ev.castle].jailed] : [], out = w.applyBattle(ev, w.quickBattle(ev)); if (out.winner !== 0) continue;
        const n = s.news.find(x => x.text === out.news[0] && x.day === s.day); won++; assert.equal(n.who.length, 1); assert.ok(line.includes(n.who[0]), `${n.who[0]}은 나서지 않았다`); assert.ok(n.text.includes(`${i(OFFICER[n.who[0]].name)} 앞장서`), n.text); if (army && !line.includes(army.officers[0])) bench++;
        for (const id of out.captives) if (!s.officers[id].stay && !cell.includes(id)) { held++; assert.ok(line.includes(s.officers[id].by), `${id}을 잡은 사람`); } continue;
      }
      const x = s.day % 10 ? null : w.hints().act; if (x?.kind === 'march') w.march(x); w.advance(1);
    }
  }
  assert.ok(won > 8 && held > 5, `이긴 싸움 ${won}, 잡은 장수 ${held}, 이끄는 장수가 쉰 싸움 ${bench}`);
});
test('군주는 섬기지 않고, 마지막 성이 아니면 달아난다', () => {
  const w = still(); siegeWin(w, ['caocao']); assert.ok(!w.s.captives.includes('caocao')); assert.equal(w.s.officers.caocao.f, 'cao');
  const e = still(); for (const c of ['jangan', 'nakyang', 'habi']) { e.s.castles[c].f = 'sun'; for (const id of [...e.s.castles[c].officers]) put(e, id, 'heochang'); } siegeWin(e, []); assert.ok(e.s.captives.includes('caocao'), '마지막 성이 떨어지면 잡힌다'); const v = e.captiveView('caocao'); assert.equal(v[0].locked, true); assert.equal(e.decideCaptive('caocao', 'recruit').ok, false); assert.ok(e.decideCaptive('caocao', 'release').ok); assert.equal(e.s.officers.caocao.f, 'free'); assert.ok(e.s.news.some(n => n.kind === 'fall'));
});
test('우리 군주는 언제나 달아난다', () => {
  const w = still(), { out } = siegeWin(w, ['liubei', 'guanyu'], { winner: 1 }); assert.ok(out.escaped.includes('liubei')); assert.notEqual(w.s.officers.liubei.state, 'captive');
});
test('옥에 가둔 장수는 1월마다 설득할 수 있고, 세월과 선물에 마음이 풀린다', () => {
  const w = make('liu', 2); w.s.ai = {}; w.s.officers.xuhuang.marks = []; jail(w, 'xuhuang', 'gangneung', 'guanyu');
  const v0 = heart(w.s, 'xuhuang').v; w.s.officers.xuhuang.since = w.s.day - 720; assert.ok(heart(w.s, 'xuhuang').v > v0, '세월'); w.s.officers.xuhuang.since = w.s.day;
  w.s.store.push('sonja'); assert.ok(w.gift('sonja', 'xuhuang').ok); assert.ok(heart(w.s, 'xuhuang').v > v0, '선물');
  assert.equal(w.jobs('gangneung').list.find(x => x.id === 'persuade').open, true); assert.ok(w.assign('zhugeliang', 'persuade', 'gangneung', 'xuhuang').ok);
  assert.equal(w.assign('liubei', 'persuade', 'gangneung', 'xuhuang').ok, false, '한 사람에게는 한 명만 간다');
  const lines = w.finishJanuary(); assert.ok(lines.some(l => l.includes('서황')));
  let joined = w.s.officers.xuhuang.f === 'liu' ? 1 : 0;
  for (let y = 2; y < 9 && !joined; y++) { until(w, 'january'); if (w.s.officers.xuhuang.state === 'captive') w.assign('zhugeliang', 'persuade', 'gangneung', 'xuhuang'); w.finishJanuary(); if (w.s.officers.xuhuang.f === 'liu') joined = y; }
  assert.ok(joined, '여러 해 찾아가면 마음을 연다');
  // 정치가 높은 장수가 더 잘 달랜다
  const soft = by => { const x = make('liu', 2); x.s.ai = {}; jail(x, 'caoren', 'gangneung', 'guanyu'); x.assign(by, 'persuade', 'gangneung', 'caoren'); x.finishJanuary(); assert.equal(x.s.officers.caoren.state, 'captive'); return x.s.officers.caoren.soft; };
  assert.ok(soft('zhugeliang') > soft('zhangfei'));
});
test('두 해 넘게 가두면 아끼던 사람이 원한을 품는다', () => {
  const w = still(); jail(w, 'xiahouyuan', 'gangneung', 'guanyu'); const who = reactsOf(w.s, 'xiahouyuan', 'jail')[0]; assert.equal(who.id, 'xiahoudun'); assert.equal(who.later, true);
  const v = w.captiveView('xiahouyuan').find(x => x.choice === 'jail'); assert.match(v.cost, /하후돈/, '미리 알려 준다');
  until(w, 'january'); assert.equal(grudgeOf(w.s, 'xiahoudun'), null, '첫해'); w.finishJanuary(); until(w, 'january'); w.finishJanuary(); until(w, 'january');
  assert.equal(w.s.officers.xiahouyuan.state, 'captive'); assert.ok(grudgeOf(w.s, 'xiahoudun'), '두 해 뒤'); assert.ok(w.s.news.some(n => n.kind === 'mark' && n.text.includes('하후돈')));
});
test('우리가 지면 컴퓨터 군주가 정한다. 첫해에는 베지 않고, 그 성을 빼앗으면 구한다', () => {
  let jailed = 0, freed = 0, killed = 0, turned = 0, n = 0;
  for (let seed = 1; seed <= 60; seed++) { const w = still('liu', seed); w.s.officers.weiyan.loyal = 36; put(w, 'weiyan', 'gangneung'); put(w, 'machao', 'gangneung'); addMark(w.s, 'xiahouyuan', 'grudge', 'zhangfei', '시험', 0, true); w.march({ from: 'gangneung', to: 'heochang', officers: ['weiyan', 'machao', 'zhangfei', 'guanping', 'zhoucang'] }); const ev = until(w, 'battle'), set = w.battleSetup(ev), fell = set.sides[0].officers.map(o => o.id), out = w.applyBattle(ev, over(set, 1, [fell, []])); assert.ok(w.s.day < 360); for (const id of fell) { n++; const st = w.s.officers[id]; if (st.state === 'captive') jailed++; else if (st.state === 'dead') killed++; else if (st.f !== 'liu') turned++; else freed++; } assert.equal(out.jailed.length, fell.length); }
  assert.equal(killed, 0); assert.ok(jailed > n * .5 && freed > 0 && turned > 0, `옥 ${jailed} 석방 ${freed} 넘어감 ${turned} / ${n}`);
  const w = still(); put(w, 'zhangfei', 'hanjung'); jail(w, 'zhangfei', 'heochang', 'xuchu'); w.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhaoyun', 'zhugeliang'] }); const ev = until(w, 'battle'), out = w.applyBattle(ev, over(w.battleSetup(ev), 0)); assert.ok(out.freed.includes('zhangfei')); assert.equal(w.s.officers.zhangfei.state, 'ok'); assert.equal(w.s.officers.zhangfei.at, 'heochang');
});

// ── 충성 ──
test('충성은 이기고, 해가 지나고, 보물을 받으면 오른다', () => {
  const w = still(), o = w.s.officers.weiyan, a = o.loyal; w.s.store.push('sonja'); assert.ok(w.gift('sonja', 'weiyan').ok); assert.ok(o.loyal > a); const b = o.loyal; w.takeBack('sonja', 'weiyan'); w.gift('sonja', 'weiyan'); assert.ok(o.loyal <= b, '같은 보물을 다시 주어도 더 오르지 않는다');
  const c = o.loyal; until(w, 'january'); assert.ok(o.loyal > c || o.loyal >= 90); const x = still(); x.s.officers.zhaoyun.loyal = 60; siegeWin(x, []); assert.ok(x.s.officers.zhaoyun.loyal > 60);
});
test('성을 잃으면 그 세력 모두의 충성이 떨어지고, 달아난 장수는 더 떨어진다. 컴퓨터 군주의 장수도 떠날 수 있다', () => {
  const w = still(), s = w.s, o = s.officers; guard(w, 'heochang', ['xuhuang'], 'nakyang'); for (const id of ['xuhuang', 'zhangliao', 'guanyu']) o[id].loyal = 70; s.castles.heochang.troops = 200;
  w.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun'] }); const ev = until(w, 'battle'); w.applyBattle(ev, over(w.battleSetup(ev), 0)); assert.equal(s.castles.heochang.f, 'liu');
  assert.equal(o.zhangliao.loyal, 70 + ruleOf(s, 'LOYAL_FALL')); assert.ok(o.xuhuang.loyal <= 70 + ruleOf(s, 'LOYAL_FLED')); assert.ok(o.guanyu.loyal > 70);
  let gone = 0; for (let seed = 1; seed <= 12; seed++) { const v = make('liu', seed); v.s.officers.zhangliao.loyal = 5; v.finishJanuary(); if (v.s.officers.zhangliao.f !== 'cao') { gone++; assert.ok(v.s.news.some(n => n.kind === 'rumor' && n.who?.includes('zhangliao'))); } } assert.ok(gone > 3, `떠난 판 ${gone}/12`);
});
test('성마다의 자리보다 장수가 많으면 어느 세력이나 마음이 식는다', () => {
  const w = still(), s = w.s, o = s.officers; for (const c of ['seongdo', 'hanjung']) { clear(w, c, 'gangneung'); s.castles[c].f = 'sun'; }
  const seats = T.ROOM[w.castle('gangneung').size], n = s.castles.gangneung.officers.length, cold = Math.round((n - seats) * T.LOYAL_CROWD); assert.ok(n > seats); assert.equal(crowded(s, 'liu'), Math.min(T.LOYAL_CROWD_MAX, cold)); o.weiyan.loyal = 70;
  const ev = until(w, 'january'); assert.equal(o.weiyan.loyal, 70 - crowded(s, 'liu')); assert.ok(ev.lines.some(l => l.includes('봉급')), '왜 식는지 알려 준다');
  for (const id of s.castles.gangneung.officers.slice(seats)) put(w, id, 'hanjung', 'sun'); assert.equal(crowded(s, 'liu'), 0);
  assert.equal(crowded(s, 'cao'), 0, '성이 넉넉하면 식지 않는다'); for (const c of ['nakyang', 'heochang', 'habi']) s.castles[c].f = 'sun'; assert.ok(crowded(s, 'cao') > 0, '컴퓨터 군주도 같다');
});
test('가까운 동료를 베면 우리 장수의 충성이 떨어진다', () => {
  const w = still(); guard(w, 'heochang', ['xuhuang', 'yujin', 'zhangliao', 'pangde', 'caohong'], 'nakyang'); put(w, 'gaoshun', 'gangneung', 'liu'); w.s.officers.gaoshun.loyal = 70;   // 고순은 장료의 벗
  siegeWin(w, ['zhangliao']); assert.deepEqual(w.s.captives, ['zhangliao']); const x = w.captiveView('zhangliao').find(y => y.choice === 'execute'); assert.ok(x.upset.includes('gaoshun')); assert.match(x.cost, /고순/);
  w.decideCaptive('zhangliao', 'execute'); assert.ok(w.s.officers.gaoshun.loyal < 60);
});
test('충성이 30보다 낮으면 미리 알려 주고, 1월에 떠날 수 있다', () => {
  let left = 0, stay = 0; for (let seed = 1; seed <= 30; seed++) { const w = still('liu', seed); w.s.officers.weiyan.loyal = 12; const ev = until(w, 'january'); assert.ok(ev.lines.some(l => l.includes('위연'))); assert.ok(w.s.news.some(n => n.kind === 'leave' && n.text.includes('위연') && n.month === 12), '한 달 전에도 알린다'); const lines = w.finishJanuary(); if (w.s.officers.weiyan.f === 'liu') stay++; else { left++; assert.ok(lines.some(l => l.includes('위연') && l.includes('떠남'))); assert.equal(w.s.officers.weiyan.f, 'free'); } }
  assert.ok(left > 5 && stay > 2, `떠남 ${left}, 남음 ${stay}`); const w = still(); w.s.officers.weiyan.loyal = 31; until(w, 'january'); w.finishJanuary(); assert.equal(w.s.officers.weiyan.f, 'liu');
});

// ── 은혜와 원한 ──
test('시작할 때의 마음은 플레이어 세력이 얽힌 것만 있다', () => {
  for (const lord of ['liu', 'cao', 'sun']) { const w = make(lord), n = OFFICERS.reduce((k, o) => k + w.s.officers[o.id].marks.length, 0), want = START_MARKS.filter(m => OFFICER[m.to].f === lord || OFFICER[m.who].f === lord).length; assert.equal(n, want); }
  assert.ok(grudgeOf(make('liu').s, 'lvbu')); assert.equal(make('sun').s.officers.lvbu.marks.length, 0);
});
test('은혜를 입은 장수는 쉽게 따르고, 원한이 있으면 따르지 않는다', () => {
  const w = still(), v0 = heart(w.s, 'xuhuang').v; addMark(w.s, 'xuhuang', 'favor', 'guanyu', '시험이에요.', 0); assert.ok(heart(w.s, 'xuhuang').v >= v0 + 20);
  addMark(w.s, 'xuhuang', 'grudge', 'guanyu', '시험이에요.', 0, true); assert.ok(heart(w.s, 'xuhuang').v < v0 - 30); assert.equal(w.feeling('xuhuang').level, 0);
});
test('표시는 두 개까지이고, 짧은 까닭과 해가 장수첩에 적힌다', () => {
  const w = still(); addMark(w.s, 'guanyu', 'favor', 'liubei', '까닭 하나.', 10); addMark(w.s, 'xuhuang', 'grudge', 'guanyu', '까닭 둘.', 400); addMark(w.s, 'xuhuang', 'favor', 'zhaoyun', '까닭 셋.', 800); addMark(w.s, 'xuhuang', 'grudge', 'zhangfei', '까닭 넷.', 900, true); assert.ok(w.s.officers.xuhuang.marks.length <= 2); assert.ok(badgesOf(w.s, 'xuhuang').length <= 2); const v = w.officer('lvbu'); assert.match(v.marks[0].line, /^\d{3}년, .+[가-힣]$/); assert.equal(v.badges[0].kind, 'grudge'); assert.equal(w.officer('zhangfei').badges[0].kind, 'sworn');
});
test('컴퓨터끼리 한 일로는 은혜도 원한도 생기지 않는다', () => {
  for (const seed of [1, 2, 3]) { const w = make('sun', seed); w.s.officers.sunquan.lv = 11; const r = playGame(w, 'passive', { years: 2 }); assert.ok(r); for (const o of OFFICERS) for (const m of w.s.officers[o.id].marks) assert.ok(m.day < 0 || m.me, o.name); }
});
test('은혜를 입은 적장은 한 번만 비켜 준다', () => {
  const w = still(); w.s.officers.zhangliao.marks = []; addMark(w.s, 'zhangliao', 'favor', 'guanyu', '시험이에요.', 0); const send = () => { const o = w.s.officers.zhangliao; put(w, 'zhangliao', 'heochang'); put(w, 'xuchu', 'heochang'); w.s.armies.push({ id: `x${w.s.day}`, f: 'cao', kind: 'attack', from: 'heochang', to: 'gangneung', road: roadOf('heochang', 'gangneung').road, officers: ['zhangliao', 'xuchu'], troops: 500, gold: 0, day0: w.s.day - 40, day1: w.s.day + 5, meet: false }); for (const id of ['zhangliao', 'xuchu']) { const x = w.s.officers[id]; x.state = 'march'; x.at = null; x.army = `x${w.s.day}`; } w.s.castles.heochang.officers = w.s.castles.heochang.officers.filter(x => !['zhangliao', 'xuchu'].includes(x)); return o; };
  send(); const a = until(w, 'favor'); assert.equal(a.how, 'turn'); assert.match(a.text, /은혜/); assert.equal(favorOf(w.s, 'zhangliao'), null, '빚은 갚았다'); w.advance(60); send(); const b = until(w, 'battle'); assert.equal(b.t, 'battle');
});
test('지키던 적장이 은혜를 입었으면 성문을 열거나 싸움에 나서지 않는다', () => {
  const alone = still(); clear(alone, 'heochang', 'nakyang'); put(alone, 'zhangliao', 'heochang'); alone.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun'] });
  const o = until(alone, 'favor'); assert.equal(o.how, 'open'); assert.equal(alone.s.castles.heochang.f, 'liu'); assert.equal(alone.s.tally.battles, 0);
  const many = still(); put(many, 'zhangliao', 'heochang'); many.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun'] });
  const ev = until(many, 'battle'); assert.equal(ev.favor.id, 'zhangliao'); assert.ok(!many.battleSetup(ev).sides[1].officers.some(x => x.id === 'zhangliao'));
});
test('싸우지 않은 장수는 성이 떨어져도 달아나지 않고 남아, 쉽게 우리 편이 된다', () => {
  const run = win => {
    const w = still(); guard(w, 'heochang', ['xuhuang', 'yujin', 'zhanghe', 'pangde'], 'nakyang'); w.s.officers.xuhuang.loyal = 60; const was = heart(w.s, 'xuhuang').v; addMark(w.s, 'xuhuang', 'favor', 'guanyu', '시험이에요.', 0);
    w.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun'] }); const ev = until(w, 'battle'); assert.equal(ev.favor.id, 'xuhuang'); return { w, was, out: w.applyBattle(ev, over(w.battleSetup(ev), win)) };
  };
  const { w, was, out } = run(0); assert.deepEqual(out.captives, ['xuhuang']); assert.ok(out.news.some(t => t.includes('남아') && t.includes('서황'))); assert.ok(heart(w.s, 'xuhuang').v >= was + 30); assert.ok(w.feeling('xuhuang').level >= 3);
  const r = w.decideCaptive('xuhuang', 'recruit'); assert.ok(r.ok); assert.equal(w.s.officers.xuhuang.f, 'liu'); assert.equal(w.s.officers.xuhuang.at, 'heochang');
  assert.deepEqual(run(1).out.captives, [], '성이 버티면 그대로 적이다');
});
test('남아 기다린 장수를 풀어 주면 은혜는 우리 쪽 사람에게 남는다', () => {
  const w = still(); guard(w, 'heochang', ['xuhuang', 'yujin', 'zhanghe', 'pangde'], 'nakyang'); addMark(w.s, 'xuhuang', 'favor', 'guanyu', '시험이에요.', 0); w.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun'] });
  const ev = until(w, 'battle'); w.applyBattle(ev, over(w.battleSetup(ev), 0)); assert.ok(w.decideCaptive('xuhuang', 'release').ok);
  const m = w.s.officers.xuhuang.marks.at(-1); assert.equal(m.kind, 'favor'); assert.equal(w.s.officers[m.to].f, 'liu'); assert.ok(!m.why.includes('서황'), m.why);
});
test('우리를 기다린 장수에게는 그해에 거절당했어도 다시 권할 수 있고, 화면이 쓸 머리글이 있다', () => {
  const w = still(), s = w.s; guard(w, 'heochang', ['xuhuang', 'yujin', 'zhanghe', 'pangde'], 'nakyang'); addMark(s, 'xuhuang', 'favor', 'guanyu', '시험이에요.', 0); s.officers.xuhuang.no = s.year; w.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun'] });
  const ev = until(w, 'battle'), set = w.battleSetup(ev), foe = set.sides[1].officers.map(x => x.id); w.applyBattle(ev, over(set, 0, [[], foe.slice(0, 1)])); s.officers[foe[0]].no = s.year;
  const v = w.captiveView('xuhuang'); assert.equal(v[0].locked, false); for (const x of v) { assert.equal(x.waited, true); assert.equal(x.title, '우리를 기다린 장수'); assert.match(x.story, /^서황은 .*기다렸음\. .*것임$/); }
  const other = w.captiveView(foe[0]); assert.ok(other[0].locked && other.every(x => x.waited === false && !x.title)); assert.ok(w.decideCaptive('xuhuang', 'recruit').ok); assert.equal(s.officers.xuhuang.f, 'liu');
});
test('은혜를 입은 적장이 여럿이면 출진 화면이 비켜 줄 한 명만 말하고, 정말로 그 장수가 비켜 준다', () => {
  const w = still(), s = w.s; guard(w, 'heochang', ['xuhuang', 'zhangliao', 'yujin', 'zhanghe', 'pangde'], 'nakyang'); for (const id of ['xuhuang', 'zhangliao', 'yujin']) addMark(s, id, 'favor', 'guanyu', '시험이에요.', 0);
  const go = { from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun'] }, note = w.marchView(go).notes.filter(t => /은혜/.test(t)); assert.equal(note.length, 1); assert.match(note[0], /적장 세 명/); assert.ok(w.march(go).ok); const ev = until(w, 'battle'); assert.ok(note[0].includes(`이번에는 ${i(OFFICER[ev.favor.id].name)}`), note[0]);
});
test('같은 장수에게 두 번 지면 설욕을 벼른다', () => {
  const w = still(); for (let k = 0; k < 2; k++) { put(w, 'guanyu', 'gangneung'); put(w, 'zhangfei', 'gangneung'); put(w, 'xuchu', 'heochang'); w.s.armies = []; w.s.castles.gangneung.troops = 900; w.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei'] }); const ev = until(w, 'battle'), r = over(w.battleSetup(ev), -1); r.winner = -1; r.log = [{ no: 1, zone: 2, off: ['guanyu', 'xuchu'], winner: 0, how: 'rout', fallen: null }]; w.applyBattle(ev, r); w.advance(60); }
  const g = grudgeOf(w.s, 'xuchu'); assert.ok(g && !g.heavy && g.to === 'guanyu'); assert.equal(makeOff(w.s, 'xuchu', ['guanyu'], 'liu').target, 'guanyu');
});
test('1월마다 사연 있는 적장이 한두 명 가까운 성으로 오고, 소문으로 들린다', () => {
  const w = make('liu', 4); w.finishJanuary(); const near = id => { const at = w.s.officers[id].at || w.army(w.s.officers[id].army)?.from; return castlesOf(w.s, 'liu').some(c => roadOf(c, at)); }; const told = w.s.news.filter(n => n.kind === 'rumor' && n.who.length === 2); assert.ok(told.length >= 1 && told.length <= 2); for (const n of told) { assert.ok(near(n.who[0]), n.text); assert.match(n.text, /고 함|듯함|소문/); }
});

test('천하의 소문은 셋까지이고, 우리 성에 숨은 이름난 장수는 이름을 불러 준다', () => {
  const w = flow('liu', 4), s = w.s, l = w.rumors(); assert.ok(l.length >= 1 && l.length <= 3); for (const x of l) { assert.ok(x.text.includes(OFFICER[x.id].name)); assert.ok(['grudge', 'favor'].includes(x.kind)); assert.equal(s.officers[x.to].f, 'liu'); assert.equal(x.here, null); }
  const roam = (id, at) => { put(w, id, at, 'free'); s.castles[at].officers = s.castles[at].officers.filter(x => x !== id); Object.assign(s.officers[id], { state: 'free', at }); }; roam('lvbu', 'seongdo'); roam('xiahoudun', 'heochang');
  const [first] = w.rumors(); assert.deepEqual([first.kind, first.id, first.castle, first.here], ['hides', 'lvbu', 'seongdo', 'seongdo']); assert.match(first.text, /성도에서 여포/); assert.deepEqual(w.rumors('seongdo').map(x => x.id), ['lvbu']); assert.ok(!w.rumors().some(x => x.id === 'xiahoudun'), '남의 성에 숨은 장수는 모른다');
  assert.match(w.castle('seongdo').rumorText, /여포/); const back = World.load(JSON.parse(JSON.stringify(w.save()))); assert.deepEqual(back.rumors(), w.rumors()); assert.ok(back.rumors().every(x => HANGUL.test(x.text) && !LATIN.test(x.text)));
});

// ── 아끼는 장수, 도움말, 자리 바꾸기 ──
test('이길 만한 편성이 없으면 추천은 아무도 고르지 않고 까닭을 말한다', () => {
  const w = still(), s = w.s; s.castles.gangneung.troops = 100; s.castles.heochang.troops = 1300; for (const id of ['xuchu', 'dianwei', 'xiahoudun', 'zhangliao', 'caocao']) { put(w, id, 'heochang'); s.officers[id].lv = 8; }
  const x = w.suggestMarch('gangneung', 'heochang'); assert.deepEqual([x.officers, x.troops, x.level], [[], 0, 0]); assert.match(x.reason, /허창을 치기에 벅참\. /); const y = x.reason.match(/(\S+)[을를] 먼저 치는 편이 나음/); if (y) assert.ok(roadOf('gangneung', CASTLES.find(c => c.name === y[1]).id), '길이 이어진 성만 권한다');
});
test('적이 첫 판에 설 진은 전투 준비에서 미리 알 수 있다: 우리가 무엇을 고르든 그대로이고 전투도 그 진으로 시작한다. 쉬움의 적은 거의 두 겹으로만 선다', () => {
  let n = 0; for (const [lord, seed, difficulty] of [['liu', 3, 0], ['cao', 4, 1], ['sun', 5, 2]]) { const w = make(lord, seed, { difficulty }), s = w.s; for (let g = 0; g < 4000 && s.day < 5 * 360; g++) { if (s.phase === 'january') { w.finishJanuary(); continue; } if (s.phase === 'captives') { settleAll(w); continue; }
    if (s.phase === 'battle') { const ev = s.pending, set = w.battleSetup(ev), P = set.sides[1].plan, ids = set.sides[0].officers.map(o => o.id); assert.ok(STYLES[P.style], JSON.stringify(P)); assert.deepEqual(new Battle(set).planOf(1), P); for (const pick of [{ officers: [...ids].reverse() }, { officers: ids.slice(0, 1), plan: { style: 'wedge' } }]) assert.deepEqual(w.battleSetup(ev, pick).sides[1].plan, P); n++; w.applyBattle(ev, w.quickBattle(ev)); continue; } if (s.phase !== 'flow') break;
    const x = s.day % 30 ? null : w.hints().act; if (x?.kind === 'march') w.march(x); w.advance(1); } } assert.ok(n > 8, String(n));
  // 같은 싸움을 씨만 바꿔 200번씩: 쉬움은 반 넘게 두 겹이고, 보통과 어려움은 여러 가지다
  const share = [0, 1, 2].map(d => { const w = level(still('liu', 3), d); w.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun'] }); const ev = until(w, 'battle'), all = Array.from({ length: 200 }, (_, k) => { w.s.seed = k + 1; return w.battleSetup(ev).sides[1].plan.style; }); if (d) assert.ok(new Set(all).size >= 4, [...new Set(all)].join(' ')); return all.filter(x => x === 'base').length / 200; });
  assert.ok(share[0] > .5 && share[0] > share[1] + .15 && share[0] > share[2] + .15, share.map(x => x.toFixed(2)).join(' '));
});
test('쉬는 동안의 도움말은 단추 없이 그때그때 다른 일을 하나씩 알려 주고, 세 줄 가운데 첫 줄은 지난 큰일을 돌아본다', () => {
  for (const [lord, seed] of [['liu', 2], ['cao', 3], ['sun', 4]]) {
    const w = make(lord, seed, { difficulty: 0 }), s = w.s, texts = new Set(); let waits = 0, last = '', run = 0, most = 0; for (let g = 0; g < 4000 && s.day < 3 * 360; g++) {
      if (s.phase === 'january') { w.finishJanuary(); continue; } if (s.phase === 'battle') { w.applyBattle(s.pending, w.quickBattle(s.pending)); continue; } if (s.phase === 'captives') { settleAll(w); continue; } if (s.phase !== 'flow') break;
      const h = w.hints(), x = h.act; if (x?.kind === 'wait') { waits++; texts.add(h.text.replace(/\d+/g, 'N')); assert.equal(x.castle, undefined); run = h.text.replace(/\d+/g, 'N') === last ? run + 1 : 1; last = h.text.replace(/\d+/g, 'N'); most = Math.max(most, run); }
      if (x?.kind === 'march') w.march(x); else if (x?.kind === 'move') w.move(x.officers, x.from, x.to, { troops: x.troops }); w.advance(10);
    }
    assert.ok(waits > 10 && texts.size >= 6, `${lord}: ${waits}번에 ${texts.size}가지`); assert.ok(most <= 9, `${lord}: 같은 말을 ${most}번 이어서`);
  }
  const v = still(), t = v.s; t.news = []; v.tell('castle', '강릉을 지켜 냄. 적은 멀리 물러남', { castle: 'gangneung', big: true }); const now = v.status(0)[0]; assert.equal(now, '강릉을 지켜 냄. 적은 멀리 물러남'); const x = t.news.at(-1);
  Object.assign(x, { day: t.day - 400, year: t.year - 1, month: 11 }); assert.equal(v.status(0)[0], '지난해 11월에 강릉을 지켜 냄'); Object.assign(x, { year: t.year - 3, month: 5 }); assert.equal(v.status(0)[0], `${t.year - 3}년 5월에 강릉을 지켜 냄`);
});
test('아끼는 장수와 탐나는 장수를 적어 두면 싸움과 포로 화면이 알려 준다', () => {
  const w = still(); assert.equal(w.toggleFav(0, 'zhaoyun'), true); assert.equal(w.toggleFav(1, 'lvbu'), true); w.toggleWish('xuchu'); assert.deepEqual([w.s.fav[0], w.s.fav[1], w.s.wish], [['zhaoyun'], ['lvbu'], ['xuchu']]); assert.equal(w.toggleFav(0, 'zhaoyun'), false); w.toggleFav(0, 'zhaoyun');
  put(w, 'lvbu', 'heochang'); w.march({ from: 'gangneung', to: 'heochang', officers: ['liubei', 'zhaoyun', 'guanyu'] }); const l = w.battleWarnings(until(w, 'battle')); assert.deepEqual([...new Set(l.map(x => x.kind))].sort(), ['fav', 'grudge', 'wish']); assert.ok(l.some(x => x.kind === 'grudge' && x.id === 'lvbu' && x.to === 'liubei')); assert.ok(l.some(x => x.id === 'zhaoyun' && x.text.includes('아끼는 장수')) && l.some(x => x.id === 'lvbu' && x.text.includes('아끼는 장수'))); assert.ok(l.every(x => HANGUL.test(x.text)));
  const v = still(); v.toggleFav(1, 'xiahoudun'); siegeWin(v, ['xiahoudun']); assert.ok(v.captiveView('xiahoudun')[3].confirm.some(t => t.includes('내가 아끼는')));
});
test('자리를 바꾸면 세 줄이 나오고, 도움말은 할 수 있는 일을 하나 알려 준다', () => {
  let acts = 0; for (const lord of ['liu', 'cao', 'sun']) { const w = make(lord, 9, { difficulty: 0 }); const look = () => { for (const seat of [0, 1]) { const l = w.status(seat); assert.equal(l.length, 3); for (const t of l) { assert.match(t, HANGUL); assert.ok(t.length <= 75, `${t.length}자: ${t}`); } } const h = w.hints(); assert.match(h.text, HANGUL); return h.act; }; look();
    for (let k = 0; k < 1500; k++) { if (w.s.phase === 'january') { look(); w.finishJanuary(); } else if (w.s.phase === 'battle') { look(); w.applyBattle(w.s.pending, w.quickBattle(w.s.pending)); } else if (w.s.phase === 'captives') { look(); settleAll(w); } else if (w.s.phase === 'flow') { if (k % 9 === 0) { const a = look(); if (a && a.kind === 'march') { const r = w.march({ from: a.from, to: a.to, officers: a.officers, troops: a.troops }); assert.ok(r.ok, r.why); acts++; } else if (a && ['help', 'meet'].includes(a.kind)) { const r = w.answer(a); assert.ok(r.ok, r.why); acts++; } } w.advance(1); } else break; } }
  assert.ok(acts > 2, `따라 한 도움말 ${acts}`); const w = make(); assert.equal(w.takeSeat(1).length, 3); assert.equal(w.s.seat, 1);
});
test('도움말: 병사가 넉넉한데 단번에 이기기 어려우면 거듭 치라고 한다', () => {
  const w = still(), s = w.s; s.castles.gangneung.troops = 2000; s.castles.seongdo.troops = s.castles.hanjung.troops = 300; s.castles.heochang.troops = 800; s.castles.sisang.troops = s.castles.jangan.troops = 1900; s.castles.heochang.wall = s.castles.sisang.wall = 100; for (const c of ['heochang', 'sisang', 'jangan']) for (const id of s.castles[c].officers) s.officers[id].lv = 9;
  const h = w.hints(); assert.match(h.text, /거듭 치면/); assert.equal(h.act.kind, 'march'); assert.equal(h.act.to, 'heochang'); assert.ok(w.march(h.act).ok);
});
test('도움말은 이웃에서 도우러 올 수 있는 성을 그만큼 어렵게 본다', () => {
  const scene = near => { const w = still('liu'), s = w.s; guard(w, 'jangan', ['caohong', 'yujin', 'zhanghe'], 'habi'); guard(w, 'nakyang', near, 'habi'); guard(w, 'heochang', ['caocao', 'caoren', 'xuhuang', 'pangde'], 'habi'); guard(w, 'hanjung', ['machao', 'zhangfei', 'zhaoyun', 'huangzhong', 'mizhu', 'jianyong'], 'seongdo'); for (const c of Object.values(s.castles)) c.troops = c.f === 'liu' ? 300 : 2400; s.castles.hanjung.troops = 1900; s.castles.jangan.troops = 500; for (const id of s.castles.hanjung.officers) s.officers[id].lv = 4; for (const id of near.filter(x => x !== 'xunyu')) s.officers[id].lv = 8; return w; };
  const a = scene(['xunyu']), b = scene(['xiahoudun', 'xuchu', 'dianwei', 'zhangliao', 'lvbu']), days = roadOf('hanjung', 'jangan').days, h = a.hints();
  assert.equal(a.suggestMarch('hanjung', 'jangan').p, b.suggestMarch('hanjung', 'jangan').p); assert.deepEqual(mayHelp(a.s, 'jangan', days), []); const [help, ...rest] = mayHelp(b.s, 'jangan', days); assert.equal(rest.length, 0); assert.equal(help.from, 'nakyang'); assert.equal(help.officers.length, 3); assert.ok(help.men >= 100);
  assert.match(h.text, /한중에서 장안을 쳐 볼 만함/); assert.equal(h.act.kind, 'march'); assert.doesNotMatch(b.hints().text, /장안을 쳐 볼 만함/);
});
test('도움말이 말한 만큼 병사가 늘면, 정말로 치라고 한다', () => {
  const id = name => CASTLES.find(c => c.name === name).id; let said = 0, kept = 0;
  for (const [lord, seed, map] of [['liu', 1, 'small'], ['cao', 2, 'small'], ['sun', 3, 'small'], ['sun', 4, 'wide'], ['cao', 5, 'wide'], ['sun', 6, 'wide']]) { const w = World.create({ lord, seed, map, difficulty: 0 }), s = w.s; for (let g = 0; g < 3000 && s.day < 4 * 360; g++) { if (s.phase === 'january') { w.finishJanuary(); continue; } if (s.phase === 'battle') { w.applyBattle(s.pending, w.quickBattle(s.pending)); continue; } if (s.phase === 'captives') { settleAll(w); continue; } if (s.phase !== 'flow') break;
    const h = s.day % 30 ? null : w.hints(), m = h && h.text.match(/^(\S+)에 병사가 (\d+)명쯤 더 있으면 (\S+)[을를] 칠 만함/); if (m) { const v = World.load(w.save()); v.s.castles[id(m[1])].troops += +m[2]; said++; if (v.hints().act?.kind === 'march') kept++; } const x = h?.act; if (x?.kind === 'march') w.march(x); else if (x?.kind === 'move') w.move(x.officers, x.from, x.to, { troops: x.troops }); else if (['help', 'meet', 'recall'].includes(x?.kind)) w.answer(x); w.advance(1); } }
  assert.ok(said > 10, `${said}번`); assert.ok(kept >= said * .95, `${said}번 가운데 ${kept}번`);
});
test('도움말: 물러나라는 말은 가망이 거의 없을 때만 하고, 모두 데리고 나온다', () => {
  const run = (men, ids, lv = 1) => {
    const w = still(), five = ['zhangliao', 'xuchu', 'dianwei', 'xiahoudun', 'caocao']; guard(w, 'gangneung', ids, 'hanjung'); clear(w, 'seongdo', 'hanjung'); put(w, 'liubei', 'seongdo'); w.s.castles.gangneung.troops = men; for (const id of ids) w.s.officers[id].lv = lv;
    for (const id of five) put(w, id, 'heochang'); w.s.castles.heochang.troops = 2000; send(w, { f: 'cao', from: 'heochang', to: 'gangneung', officers: five, troops: 1400, kind: 'attack' }); return { w, h: w.hints() };
  };
  const { w, h } = run(100, ['jianyong', 'madai']); assert.match(h.text, /물러나는 것도/); assert.deepEqual([...h.act.officers].sort(), ['jianyong', 'madai']); assert.equal(h.act.troops, 100, '한도까지 병사도 모두 데리고 나온다'); assert.ok(w.move(h.act.officers, h.act.from, h.act.to, { troops: h.act.troops }).ok); assert.equal(readyIn(w.s, 'gangneung').length, 0);
  assert.match(run(900, ['guanyu', 'zhangfei', 'zhaoyun'], 3).h.text, /기다리면 막을 만함|적을 막아 볼 만함/);
});
test('도움말: 할 일이 없을 때는 길에 있는 우리 군사가 언제 닿는지 알려 준다', () => {
  const w = still(), s = w.s; clear(w, 'seongdo', 'gangneung'); clear(w, 'hanjung', 'gangneung'); put(w, 'jianyong', 'seongdo'); put(w, 'fazheng', 'hanjung'); for (const c of ['seongdo', 'hanjung']) s.castles[c].troops = 100; for (const c of CASTLES) if (s.castles[c.id].f !== 'liu') s.castles[c.id].troops = c.cap || 2000;
  s.castles.gangneung.troops = 1300; assert.ok(w.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun', 'zhugeliang', 'weiyan'] }).ok); for (const id of [...s.castles.gangneung.officers].slice(2)) put(w, id, 'habi', 'cao');
  assert.match(w.hints().text, /관우가 이끄는 군대가 허창으로 가는 중\. .* 도착$/);
});
test('도움말: 모으라는 대로 모으면 거기서 치라고 하고, 한 성으로 모자라면 오는 장수를 세고 더 부른다', () => {
  let said = 0, kept = 0, more = 0; for (const [map, lord, seed] of [['y190', 'jian', 1], ['y190', 'cao', 2], ['y190', 'liu', 3], ['y190', 'liu', 4], ['wide', 'sun', 1], ['wide', 'cao', 2]]) {
    const w = World.create({ map, lord, seed, difficulty: 0 }), s = w.s, open = {}; for (let g = 0; g < 9000 && s.day < 4 * 360; g++) {
      if (s.phase === 'january') { playJanuary(w); continue; } if (s.phase === 'battle') { fightBattle(w, 'cautious'); continue; } if (s.phase === 'captives') { settleCaptives(w, 'normal'); continue; } if (s.phase !== 'flow') break;
      const h = s.day % 6 ? null : w.hints(), a = h && h.act; if (a) {
        if (a.kind === 'march') { if (open[a.from]) { kept++; delete open[a.from]; } w.march(a); } else if (['help', 'meet', 'recall'].includes(a.kind)) w.answer(a);
        else if (a.kind === 'move') { if (/장수가 모자람/.test(h.text)) assert.ok(!readyIn(s, a.to).length || danger(s, a.to).p > .3, `넘볼 이웃이 없는 성을 채우라 함: ${h.text}`); const m = /조금 모자람\. \S+의 장수(도|를) /.exec(h.text); assert.ok(w.move(a.officers, a.from, a.to, { troops: a.troops }).ok); if (m) { if (m[1] === '도') more++; if (!open[a.to]) said++; open[a.to] ||= s.day; } }
      }
      for (const c of Object.keys(open)) if (s.day - open[c] > 150) delete open[c]; for (const e of w.advance(1)) { if (e.t === 'plea') answerEnvoy(w, e, 'normal'); if (e.t === 'warn' && e.stage !== 'meet' && s.phase === 'flow') answerThreat(w, e, 'cautious'); }
    }
  }
  assert.ok(said >= 15, `모으라는 말 ${said}번`); assert.ok(kept >= said * .55, `${said}번 가운데 ${kept}번`); assert.ok(more >= 3, `이어서 더 부른 것 ${more}번`);
});
test('도움말대로 옮겨도 같은 장수가 두 성 사이를 오가지 않는다', () => {
  let moves = 0, moved = 0, back = 0, worse = 0, thin = 0; for (const [lord, seed] of [['sun', 1415], ['sun', 304], ['liu', 11], ['cao', 5]]) {
    const w = make(lord, seed, { difficulty: 0 }), s = w.s, trail = {}; for (let g = 0; g < 9000 && s.day < 8 * 360; g++) {
      if (s.phase === 'january') { w.finishJanuary(); continue; } if (s.phase === 'battle') { w.applyBattle(s.pending, w.quickBattle(s.pending)); continue; } if (s.phase === 'captives') { settleAll(w); continue; } if (s.phase !== 'flow') break;
      const a = s.day % 10 ? null : w.hints().act; if (a && a.kind === 'march') w.march(a); else if (a && ['help', 'meet'].includes(a.kind)) w.answer(a);
      else if (a && a.kind === 'move') {
        const text = w.hints().text, both = () => Math.max(...[a.from, a.to].map(c => isFront(s, c) ? danger(s, c).p : 0)), was = both(), r = w.move(a.officers, a.from, a.to, { troops: a.troops }); assert.ok(r.ok, r.why); moves++; moved += a.officers.length;
        for (const id of a.officers) { const y = trail[id]; if (y && y.from === a.to && y.to === a.from && s.day - y.day < 240) back++; trail[id] = { from: a.from, to: a.to, day: s.day }; }
        if (/허술함|장수가 모자람/.test(text) && was) { thin++; const v = World.load(JSON.parse(JSON.stringify(w.save()))), m = v.s.armies.at(-1); for (const id of m.officers) put(v, id, a.to); v.s.castles[a.to].troops += m.troops; v.s.armies.pop(); if (Math.max(...[a.from, a.to].map(c => isFront(v.s, c) ? danger(v.s, c).p : 0)) > was) worse++; }
      }
      w.advance(1);
    }
  }
  assert.ok(moves >= 12, `옮긴 횟수 ${moves}`); assert.ok(back <= moved * .12, `옮긴 ${moved}명 가운데 ${back}명이 되돌아갔다`); assert.equal(worse, 0, `허술한 곳을 채운 ${thin}번 가운데 더 위험해진 때 ${worse}번`);
});
test('난이도는 자리마다 따로 기억한다', () => { const w = make('liu', 1, { difficulty: 1, seats: [{ name: '첫 번째 자리', difficulty: 2 }, { name: '두 번째 자리', difficulty: 0 }] }); assert.equal(w.difficulty, 2); w.takeSeat(1); assert.equal(w.difficulty, 0); w.setDifficulty(1); assert.equal(w.difficulty, 1); });
test('맡기기 전 어림과 출병 어림은 말로 나온다', () => { const w = still(), v = w.marchView({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun'] }); assert.equal(v.days, 45); assert.match(v.text, HANGUL); assert.ok(v.level >= 0 && v.level <= 4); assert.equal(v.left.officers.length, w.s.castles.gangneung.officers.length - 3); const all = w.marchView({ from: 'gangneung', to: 'heochang', officers: w.s.castles.gangneung.officers }); assert.ok(all.notes.some(t => /지킬 장수가 남지 않음/.test(t))); guard(w, 'heochang', ['yujin', 'caohong'], 'nakyang'); w.s.castles.heochang.troops = 120; const s = w.suggestMarch('gangneung', 'heochang'); assert.ok(s.officers.length >= 1 && s.officers.length <= 5, s.reason); });

// ── 저장 ──
test('저장은 그냥 JSON이고, 불러와 이어 하면 똑같이 흘러간다', () => {
  const w = make('cao', 21); playGame(w, 'normal', { years: 2 }); const save = w.save(); assert.equal(save.v, VERSION); assert.equal(save.map, 'small'); assert.deepEqual(JSON.parse(JSON.stringify(save)), save); const a = World.load(save), b = World.load(JSON.stringify(save)); playGame(a, 'normal', { years: 5 }); playGame(b, 'normal', { years: 5 }); assert.equal(JSON.stringify(a.s), JSON.stringify(b.s)); assert.ok(a.s.day > w.s.day);
  assert.equal(JSON.stringify(w.save()), JSON.stringify(save), '불러온 판이 옛 판을 건드리지 않는다');
});
test('같은 씨앗은 같은 천하, 다른 씨앗은 다른 천하', () => { const run = seed => { const w = make('liu', seed); playGame(w, 'normal', { years: 3 }); return JSON.stringify(w.s); }; assert.equal(run(77), run(77)); assert.notEqual(run(77), run(78)); });
test('옛 판의 저장은 고쳐서 읽고, 모르는 판은 알려 준다', () => { const old = make().save(); old.v = 0; assert.throws(() => World.load(old), /판/); MIGRATE[0] = s => ({ ...s, v: 1, fixed: true }); try { assert.equal(World.load(old).s.fixed, true); } finally { delete MIGRATE[0]; } assert.throws(() => World.load({}), /읽을 수 없/); });
test('전투나 포로를 기다리는 때에도 저장하고 이어 할 수 있다', () => { const w = still(); w.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun'] }); const ev = until(w, 'battle'), x = World.load(w.save()); assert.deepEqual(x.battleSetup(x.s.pending), w.battleSetup(ev)); assert.equal(x.advance(1)[0].t, 'battle'); x.applyBattle(x.s.pending, over(x.battleSetup(x.s.pending), 0, [[], ['xuchu']])); assert.throws(() => x.applyBattle(ev, {}), /전투/); if (x.s.phase === 'captives') { const y = World.load(x.save()); assert.deepEqual(y.s.captives, x.s.captives); assert.equal(y.advance(1)[0].t, 'captives'); } });
test('싸우지 않고 물러나면 군사는 돌아가고, 지키던 성은 내준다', () => { const w = still(); w.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun'] }); const r = w.leaveBattle(until(w, 'battle')); assert.ok(r.ok); assert.match(r.text, HANGUL); assert.equal(w.s.phase, 'flow'); assert.equal(w.s.armies[0].kind, 'retreat'); w.advance(60); assert.equal(w.s.officers.guanyu.at, 'gangneung'); });

// ── 빠른 전투 ──
test('빠른 전투는 왼쪽과 오른쪽을 바꿔도 이기는 비율이 같고, 언제나 끝난다', () => { const w = still(); const side = f => { const ids = ['xiahoudun', 'xuchu', 'dianwei', 'zhangliao', 'caoren']; return { faction: f, human: false, officers: ids.map(id => makeOff(w.s, id)), troops: ids.map(() => 220), tactic: null, wit: 70 }; }; let l = 0, r = 0; const plain = Array.from({ length: 5 }, () => ({ terrain: 'plain', up: null })); for (let seed = 1; seed <= 1500; seed++) { const x = quickBattle({ seed, kind: 'field', zones: plain, attacker: 0, sides: [side('cao'), side('cao')], cap: 7, wall: 0 }); assert.ok(x.rounds >= 3 && x.rounds <= 7); if (x.winner === 0) l++; else if (x.winner === 1) r++; } assert.ok(Math.abs(l - r) / 1500 < .07, `${l} : ${r}`); });
test('어림한 승률과 실제가 비슷하다', () => { const w = still(); w.march({ from: 'gangneung', to: 'heochang', officers: ['guanyu', 'zhangfei', 'zhaoyun', 'zhugeliang', 'liubei'] }); const ev = until(w, 'battle'), p = w.quickPredict(ev, null, 200); assert.ok(p.win >= 0 && p.win <= 1 && p.loss[0] <= p.loss[1]); });

test('빠른 계산에서도 병사와 체력은 늘지 않고, 지친 쪽이 더 자주 진다', () => {
  const w = still(), ids = ['xiahoudun', 'xuchu', 'dianwei', 'zhangliao', 'caoren'], plain = Array.from({ length: 5 }, () => ({ terrain: 'plain', up: null })); for (const id of ids) w.s.officers[id].lv = 10; const side = k => ({ faction: 'cao', human: false, officers: ids.map(id => { const o = makeOff(w.s, id); return { ...o, hp: Math.round(o.hpMax * k) }; }), troops: ids.map(() => 100), tactic: null, wit: 70 });
  const share = [1, .9, .8, .6].map(k => { let n = 0; for (let seed = 1; seed <= 700; seed++) { const sides = [side(k), side(1)], r = quickBattle({ seed, kind: 'field', zones: plain, attacker: 0, per: 2, sides, cap: 7, wall: 0 }); if (r.winner === 0) n++; assert.equal(r.reserve, undefined); for (const t of [0, 1]) for (const o of sides[t].officers) { assert.ok(r.troops[t][o.id] <= 100); assert.ok(r.hp[t][o.id] <= o.hp / o.hpMax + .001 && r.hp[t][o.id] >= 0); } } return n / 700; });
  assert.ok(Math.abs(share[0] - .5) < .07 && share[1] < .45 && share[1] > .15 && share[2] < share[1] - .05 && share[3] < .2, share.map(x => x.toFixed(2)).join(' '));   // 진짜 엔진(다섯 대 다섯, 둘씩, 48번씩): 다섯이 모두 체력 90%면 25%, 80%면 33%, 60%면 8%, 40%면 0% 이긴다(그대로면 40%)
});

// ── 글 ──
test('조사는 앞말의 받침을 따른다', () => {
  assert.deepEqual([eun('관우'), eun('장안'), i('여포'), i('조운'), eul('허창'), eul('한중'), gwa('유비'), gwa('손권')], ['관우는', '장안은', '여포가', '조운이', '허창을', '한중을', '유비와', '손권과']);
  assert.deepEqual([ro('하비'), ro('강릉'), ro('서울'), i('레벨 13'), i('레벨 12'), i('레벨 10'), eul('300명'), i('‘용담’'), eul('‘화우’')], ['하비로', '강릉으로', '서울로', '레벨 13이', '레벨 12가', '레벨 10이', '300명을', '‘용담’이', '‘화우’를']);
  assert.equal(josa('칼', '으로/로'), '칼로'); assert.equal(names(['관우', '장비', '조운', '마초']), '관우, 장비 등 네 명'); assert.equal(cnt(3, '명'), '세 명'); assert.equal(cnt(14, '명'), '14명');
});
// 화면의 글은 짧은 명사형(도착함, 출진 가능)이고 끝에 마침표가 없다. 이야기하는 글은 해요체로 끝나고 마침표가 있다. 한 글 안에서 둘을 섞지 않는다
test('나오는 글은 모두 한국어이고, 말끝이 맞고, 숫자에는 단위가 있고, 쓰지 않기로 한 말이 없다', () => {
  const unit = /^(?:년|월|일|명|만 (?:\d천 ?)?명?|천 (?:\d백 )?명?|백 명|냥|점|곳|레벨|이 |가 |이|가)/, never = /등급|랭크|부상|다친 병사|돌아온 병사|직접 몰기|최상급|—|–/, seen = new Set(), check = t => {
    if (!t || seen.has(t)) return; seen.add(t); assert.match(t, HANGUL); assert.doesNotMatch(t, LATIN, t); assert.doesNotMatch(t, /undefined|null|NaN|  |\(|은\(는\)|이\(가\)/, t); assert.doesNotMatch(t, never, t);
    for (const m of t.matchAll(/\d[\d,]*/g)) if (!/(레벨 |\+)$/.test(t.slice(0, m.index))) assert.match(t.slice(m.index + m[0].length), unit, t);
    const said = t.replace(/\s*“[^”]*”/g, '').trim(); for (const x of said.split(/(?<=[.!?])\s+/)) assert.doesNotMatch(x, /(요|죠|니다)[.!?]?$/, t); if (!t.includes('“')) assert.doesNotMatch(t, /\.$/, t);      // 화면의 글은 개조식이다. 말끝을 높이는 것은 사람이 하는 말(“ ”)뿐이고, 맨 끝에는 마침표를 찍지 않는다
  };
  for (const [lord, seed] of [['liu', 11], ['cao', 12], ['sun', 13]]) { const w = make(lord, seed); let day = -1; playGame(w, 'normal', { years: 7, onEvent: (x, e) => { check(e.text); check(e.title); for (const l of e.lines || []) if (typeof l === 'string') check(l); else { assert.match(l.text, HANGUL); assert.doesNotMatch(l.text, LATIN, l.text); assert.doesNotMatch(l.text, never, l.text); } if (e.t === 'warn') { for (const a of x.answers(e)) check(a.text); for (const l of x.status(0)) check(l); check(x.hints().text); for (const c of CASTLES) { const v = x.castle(c.id); if (v.danger) check(v.danger.text); } } if (e.t === 'fought') for (const l of e.out.news) check(l); }, onYear: x => { for (const n of x.s.news) if (n.day > day) check(n.text); day = x.s.day; for (const c of castlesOf(x.s, lord)) for (const o of x.jobs(c).officers) for (const k in o.est) check(o.est[k]); for (const o of OFFICERS) { const v = x.officer(o.id); check(v.where); if (v.feel) check(v.feel.text); for (const m of v.marks) check(m.line); } } }); }
  assert.ok(seen.size > 600, `글 ${seen.size}가지`);
});

// ── 여러 판을 굴려 보기 ──
test('여러 판을 끝까지 굴려도 막다른 길이 없고, 전투는 한 해 한두 번쯤이다', () => {
  const all = []; for (const lord of ['liu', 'cao', 'sun']) for (let k = 0; k < 4; k++) { const w = make(lord, 500 + k * 7), r = playGame(w, 'normal', { years: 30 }); all.push(r); const s = w.s; assert.ok(['won', 'lost', 'time'].includes(r.end)); for (const c of CASTLES) { const x = s.castles[c.id]; assert.ok(x.gold >= 0 && x.troops >= 0 && Number.isInteger(x.gold) && Number.isInteger(x.troops)); for (const id of x.officers) assert.equal(s.officers[id].at, c.id); assert.equal(new Set(x.officers).size, x.officers.length); }
    for (const o of OFFICERS) { const x = s.officers[o.id], inC = CASTLES.filter(c => s.castles[c.id].officers.includes(o.id) || (s.castles[c.id].guests || []).includes(o.id)).length, inJ = CASTLES.filter(c => s.castles[c.id].jailed.includes(o.id)).length, inA = s.armies.filter(a => a.officers.includes(o.id)).length; assert.equal(inC + inJ + inA + (s.captives.includes(o.id) ? 1 : 0), ['ok', 'march', 'captive'].includes(x.state) ? 1 : 0, `${o.name} ${x.state} 성${inC} 옥${inJ} 길${inA}`); } }
  const won = all.filter(r => r.end === 'won'), years = won.map(r => r.years).sort((a, b) => a - b), per = all.reduce((n, r) => n + r.tally.battles / r.years, 0) / all.length; assert.ok(won.length >= 4, `통일 ${won.length}/12`); assert.ok(years[Math.floor(years.length / 2)] >= 4 && years[Math.floor(years.length / 2)] <= 16, `통일까지 ${years}`); assert.ok(per >= 1 && per <= 3.2, `한 해 ${per.toFixed(2)}번`);
});
test('가만히 지키기만 해도 처음 두 해 안에 무너지지 않고, 큰 군주도 처음 세 해에 천하를 휩쓸지 않는다', () => { let hit = 0, big = 0; for (const lord of ['liu', 'cao', 'sun']) for (let k = 0; k < 6; k++) { const w = make(lord, 900 + k), r = playGame(w, 'passive', { years: 3 }); hit += r.warns > 0 ? 1 : 0; const two = r.castles[2]; assert.ok(two[lord] >= 1, `${lord} ${JSON.stringify(two)}`); const top = Math.max(...['liu', 'cao', 'sun'].filter(f => f !== lord).map(f => castlesOf(w.s, f).length)); assert.ok(top <= 8, `${lord} ${top}`); if (top > 6) big++; } assert.ok(big <= 2, `일곱 곳 넘게 가진 판 ${big}/18`); assert.ok(hit >= 8, `공격받은 판 ${hit}/18`); });

// ── 약속 ──
test('천하 계산에는 화면, 시계, 정해지지 않은 우연이 없다', () => { const dir = new URL('../src/world/', import.meta.url); for (const f of fs.readdirSync(dir)) { const t = fs.readFileSync(new URL(f, dir), 'utf8').replace(/\/\/[^\n]*/g, ''); assert.doesNotMatch(t, /Math\.random|\bDate\b|document\.|window\.|from 'three'|performance\./, f); } assert.ok(fileURLToPath(dir)); });
test('화면이 가져다 쓰는 이름이 모두 있다', async () => {
  const src = new URL('../src/', import.meta.url), bad = []; for (const dir of ['ui/', 'game/', '']) for (const f of fs.readdirSync(new URL(dir || '.', src)).filter(x => x.endsWith('.js'))) { const t = fs.readFileSync(new URL(dir + f, src), 'utf8'); for (const m of t.matchAll(/import\s*\{([^}]*)\}\s*from\s*'(\.\.?\/world\/[^']*)'/g)) { const mod = await import(new URL(m[2].split('/world/')[1], new URL('world/', src))); for (const n of m[1].split(',').map(x => x.trim().split(/\s+as\s+/)[0]).filter(Boolean)) if (!(n in mod)) bad.push(`${dir}${f}: ${n}`); } }
  assert.deepEqual(bad, []); for (const f of Object.keys(FACTIONS)) assert.ok(LORD[f]); assert.ok(ITEMS.length && isFront(make().s, 'gangneung') && statsOf(make().s, 'guanyu').str > 0);
});
test('길에서 이겼어도 장수가 모두 지친 군대: 적은 성을 치지 않고 돌아가고, 우리 군대는 다음 날 알려 준다', () => {
  const scene = () => { const w = still('liu', 9), s = w.s, foe = s.castles.heochang.officers.filter(x => x !== 'caocao').slice(0, 2), own = ['guanyu', 'zhangfei'].filter(x => s.castles.gangneung.officers.includes(x)); return { w, s, foe, own }; };
  const fight = (w, ours, foes, won) => { const s = w.s, ev = { t: 'battle', stop: true, id: 'b900', day: s.day, kind: 'field', road: ours.road, castle: null, attacker: ours.meet ? 1 : 0, fs: [ours.f, foes.f], armies: [ours.id, foes.id], refuse: [], n: 2 }; s.pending = ev; s.phase = 'battle'; const set = w.battleSetup(ev), hp = t => Object.fromEntries(set.sides[t].officers.map(o => [o.id, .3])); return w.applyBattle(ev, { winner: won, fallen: [[], []], hp: [hp(0), hp(1)], lost: [50, 50], bouts: [], troops: [{}, {}] }); };
  { const { w, foe, own } = scene(), b = send(w, { f: 'cao', from: 'heochang', to: 'gangneung', officers: foe, troops: 700, kind: 'attack' }), a = send(w, { f: 'liu', from: 'gangneung', to: 'heochang', officers: own, troops: 400, kind: 'attack', meet: true }), r = fight(w, a, b, 1); assert.ok(foe.every(id => !fit(w.s, id))); assert.equal(b.kind, 'retreat'); assert.equal(b.to, 'heochang'); assert.match(r.news[0], /적도 모두 지쳐서 군대를 돌림\. 강릉은 무사함$/); }
  const { w, s, foe, own } = scene(), a = send(w, { f: 'liu', from: 'gangneung', to: 'heochang', officers: own, troops: 700, kind: 'attack' }), b = send(w, { f: 'cao', from: 'heochang', to: 'gangneung', officers: foe, troops: 400, kind: 'block', meet: true }); a.hope = .8; a.men0 = 700;
  const r = fight(w, a, b, 0); assert.match(r.news[0], /장수들이 모두 지침$/); assert.equal(a.kind, 'attack'); assert.ok(a.ask); a.day1 = s.day + 9;
  const ev = w.advance(1).find(e => e.t === 'weary'); assert.ok(ev && !ev.stop && ev.army === a.id && !a.ask); assert.match(ev.text, /길에서 싸우느라 모두 지침\./); assert.deepEqual(w.answers(ev).map(x => x.kind), ['go', 'recall']); if (ev.p < .5) assert.equal(w.hints().act.kind, 'recall');
  assert.ok(!w.advance(1).some(e => e.t === 'weary'), '한 번만 알린다'); assert.ok(w.answer(w.answers(ev)[1]).ok); assert.equal(a.kind, 'retreat');
});
test('우리가 막 얻은 성으로 이미 오던 적은 다음 날 편지로 알린다. 무너진 군주의 계획과 사이좋은 군대는 위협으로 세지 않는다', () => {
  const w = still('liu', 9), s = w.s, foe = s.castles.heochang.officers.filter(x => x !== 'caocao').slice(0, 3), a = send(w, { f: 'cao', from: 'heochang', to: 'gangneung', officers: foe, troops: 900, kind: 'attack' });
  s.castles.gangneung.f = 'sun'; s.castles.gangneung.officers = []; const lead = s.castles.seongdo.officers.shift(), own = { id: 'a950', f: 'liu', kind: 'attack', from: 'seongdo', to: 'gangneung', road: 0, officers: [lead], troops: 300, gold: 0, day0: s.day, day1: s.day, meet: false }; Object.assign(s.officers[lead], { state: 'march', at: null, army: 'a950' }); s.armies.push(own);
  takeCastle(w, 'gangneung', own); assert.ok(a.late); a.day1 = s.day + 12; const ev = w.advance(1).find(e => e.t === 'warn' && e.stage === 'march'); assert.ok(ev && ev.stop && ev.army === a.id && ev.to === 'gangneung' && !a.late); assert.match(ev.text, /강릉으로 오는 중\. .* 도착$/); assert.ok(w.answers(ev).some(x => x.kind === 'wait')); assert.ok(!w.advance(1).some(e => e.t === 'warn'), '한 번만 알린다');
  s.armies = []; s.ai = { cao: { plan: { from: 'heochang', to: 'gangneung', go: s.day + 20, sure: true }, next: 1e9, rest: 100, seen: [] } }; assert.equal(w.threats().length, 1); s.castles.heochang.f = 'sun'; assert.equal(w.threats().length, 0, '떠날 성을 잃은 군주는 오지 않는다');
  s.castles.heochang.f = 'cao'; s.ai = {}; send(w, { f: 'cao', from: 'heochang', to: 'gangneung', officers: s.castles.heochang.officers.slice(0, 1), troops: 200, kind: 'attack' }); assert.equal(w.threats().length, 1); s.pacts = [{ a: 'liu', b: 'cao', from: s.day, until: s.day + 360, years: 1, pay: null }]; assert.equal(w.threats().length, 0, '동맹의 군대는 닿아도 치지 않는다');
});
test('떠난 장수가 여럿이면 한 줄로 묶어 말한다', () => {
  const w = make('liu', 5), s = w.s; for (const x of Object.keys(s.officers)) if (s.officers[x].f === 'cao' && s.officers[x].state === 'ok') s.officers[x].loyal = 0; w.finishJanuary(); const l = s.news.filter(n => n.gone === 'cao'); assert.ok(l.length === 1 && l[0].who.length > 3, `${l.length}줄`); assert.match(l[0].text, /, .* 등 .*명이 조조군을 떠나 떠도는 중이라고 함$/);
  assert.ok(l[0].who.filter(x => s.officers[x].f !== 'cao').length > l[0].who.length / 2, '그 1월의 수색에 도로 붙잡힌 사람도 있다'); assert.ok(w.rumors().every(r => !/등 .*명이/.test(r.text)));
});
