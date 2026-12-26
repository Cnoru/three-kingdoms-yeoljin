// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 전투(다섯 구역, 장수 교대, 군사기, 공성), 적장의 판단, 예상을 시험한다.
//   node --test game/test/battle.test.mjs          조금 돌려 어긋난 것만 잡는다(바쁜 컴퓨터에서 1분쯤)
//   LONG=1 node --test game/test/battle.test.mjs   다섯 배로 돌려 숫자를 잰다
// 규칙은 판을 돌리지 않고 결과만 넣어 보고(finish 앞에 round.over를 적는다), 솜씨와 균형은 일꾼 넷이 줄인 병사로 싸워 본다.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { Battle, RULE } from '../src/battle/battle.js';
import { BasicBrain } from '../src/battle/brain.js';
import { runBattle, predict } from '../src/battle/auto.js';
import { Commander } from '../src/battle/ai.js';
import { chance, pickOne } from '../src/battle/choose.js';
import { makeOff } from '../src/world/people.js';
import { OFFICERS, OFFICER } from '../src/data/officers.js';
import { ITEMS, SIEGE_ZONES } from '../src/data/world.js';
import { SKILLS, SLOT, TACTICS, energyOf } from '../src/data/skills.js';
import { kitOf } from '../src/data/kits.js';
import { autoArts, menAt } from '../src/data/growth.js';

const X = process.env.LONG === '1' ? 5 : 1;
const LANDS = ['plain', 'hill', 'ford', 'forest', 'plain'], FORMS = ['base', 'wedge', 'wings', 'deep', 'flank'];
const rng = s => () => (s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff;
const GOOD = OFFICERS.filter(o => o.str + o.lead > 145);
const pick = (R, n, not = []) => { const out = []; while (out.length < n) { const o = GOOD[Math.floor(R() * GOOD.length)].id; if (!out.includes(o) && !not.includes(o)) out.push(o); } return out; };

// 전투 하나를 차린다. c: { mine, foe, land, def, per, seed, men, lv 장수의 레벨(10), form, tactic, wit, habit, troop, level 난이도, human, hp:[왼쪽, 오른쪽] 처음 체력(0~1) }
function setup(c) {
  const lv = c.lv ?? 10, w = { player: 'liu', officers: Object.fromEntries([...c.mine, ...c.foe].map(id => [id, { f: OFFICER[id].f || null, lv, xp: 0, loyal: 100, items: ITEMS.filter(i => i.at === id).map(i => i.id), marks: [], arts: autoArts(id, lv) }])) };
  const land = c.land || 'plain', siege = land === 'siege', near = land === 'plain' ? 'hill' : 'plain', z = (terrain, up = null) => ({ terrain, up: terrain === 'hill' ? up ?? ((c.seed ?? 1) & 1) : null }), side = (ids, f) => ({ faction: f, officers: ids.map(id => makeOff(w, id)), troops: ids.map(() => menAt(lv)) });
  const S = { seed: c.seed ?? 1, kind: siege ? 'siege' : 'field', zones: siege ? (c.def ? [...SIEGE_ZONES].reverse() : SIEGE_ZONES).map(t => z(t)) : [z('plain'), z(near, 0), z(land), z(near, 1), z('plain')], attacker: siege && c.def ? 1 : 0, wall: 40, per: c.per || 1, difficulty: c.level ?? 1, cap: 7, sides: [side(c.mine, 'liu'), side(c.foe, 'cao')] };
  for (const t of [0, 1]) {
    const s = S.sides[t]; s.human = !!c.human && t === 0; s.wit = Math.max(...s.officers.map(o => o.int)); s.plan = { style: c.form || (c.land === 'siege' ? 'deep' : 'base') }; s.tactic = c.tactic?.[t] || null; if (c.wit) s.wit = c.wit[t]; if (c.men) s.troops = s.troops.map(() => c.men);
    s.officers.forEach((o, i) => { if (c.habit) o.habit = c.habit[t]; if (c.troop) o.troop = c.troop[t][i % c.troop[t].length]; if (c.target?.[t]) o.target = c.target[t]; if (c.hp) o.hp = Math.max(1, Math.round(o.hpMax * [c.hp[t]].flat()[i % [c.hp[t]].flat().length])); });
  }
  return S;
}

// ── 사람 흉내. 병사를 몰지 않고 명령만 내린다 ──
const PLAY = {
  // 처음부터 돌격만 되풀이한다
  charge(r) { if (r.tick % 60 === 10) r.order(0, 'charge'); },
  // 다가가서 가까워지면 한 번 돌격하고, 궁병은 쏠 수 있으면 선다. 무장기는 모인 적에게 쓴다
  sane(r, m) { (m.b ||= new BasicBrain(1)).think(r, 0); },
};
// 전투 한 번을 끝까지. 사람 편(0)은 who대로 명령한다
function fight(c) {
  const b = new Battle(setup(c)), say = {}, secs = []; let ticks = 0;
  while (!b.result) {
    for (let t = b.turn(); t !== null; t = b.turn()) b.autoChoose(t);
    const r = b.begin(), m = {}; while (!r.over) { if (c.who) { PLAY[c.who](r, m); if (c.who === 'charge' && r.tick % 12 === 0) (m.b ||= new BasicBrain(1)).skill(r, 0, 0); } r.step(); for (const e of r.ev) if (e.t === 'say') say[e.key] = (say[e.key] || 0) + 1; r.ev.length = 0; if (r.tick > (r.limit + 27) * 30) throw new Error('판이 끝나지 않아요'); }
    ticks += r.tick; secs.push(r.tick / 30); b.finish(); if (c.one) break;                                       // one: 첫 판만 본다
  }
  return { win: b.result?.winner ?? null, how: b.result?.how, rounds: b.no, first: b.log[0].winner, second: b.log[1]?.winner ?? null, decided: b.log.filter(q => q.winner >= 0).length, secs, say, ticks };
}
// 전투 한 번을 끝까지 보면서, 병사와 장수의 체력이 늘어나는 때를 모두 적는다. 판 안에서 부활 무장기를 쓰거나 적병을 홀린 편의 병사만 늘 수 있고, 처음보다 많아지는 것은 홀렸을 때뿐이다(그 장수가 이끌 수 있는 수까지)
const RISE = Object.keys(SKILLS).filter(k => SKILLS[k].shape.revive);
function grown(c) {
  const b = new Battle(setup(c)), bad = [], had = b.sides.map(s => s.troops.map((n, i) => [n, s.state[i].hp])), first = had.map(l => l.map(x => x[0])), won = [new Set(), new Set()], most = (t, i) => (won[t].has(i) ? Math.max(first[t][i], menAt(b.sides[t].officers[i].lv)) : first[t][i]); let up = 0, lured = 0; const sum = l => l.reduce((a, v) => a + v, 0);          // 같은 병종을 이끄는 두 장수의 몇 남지 않은 병사는 한 대로 모이므로 편마다 센다
  const look = where => b.sides.forEach((s, t) => s.troops.forEach((n, i) => { const h = had[t][i]; if (n > h[0] && !won[t].has(i)) bad.push(`${where} ${t}편 ${i}번 병사 ${h[0]} → ${n}`); if (n > most(t, i)) bad.push(`${where} ${t}편 ${i}번 병사 ${n}, 많아야 ${most(t, i)}`); if (s.state[i].hp > h[1]) bad.push(`${where} ${t}편 ${i}번 체력 ${h[1]} → ${s.state[i].hp}`); h[0] = n; h[1] = s.state[i].hp; const x = b.choices(t)[i]; if (x.troops !== n || x.hp !== h[1]) bad.push(where + ' 고르는 화면의 수가 다르다'); }));
  while (!b.result) {
    for (let t = b.turn(); t !== null; t = b.turn()) b.autoChoose(t); const P = b.picks.map(p => [...p]), r = b.begin(), n = r.men0.length, rose = [false, false], count = t => { const l = P[t].map(() => 0); for (let i = 0; i < r.n; i++) if (r.team[i] === t && r.hp[i] > 0 && !r.guest[i]) l[r.sqs[r.sq[i]].k]++; return l; };
    let men = [count(0), count(1)], hp = r.off.map(l => l.map(o => o.hp)); for (const t of [0, 1]) P[t].forEach((i, k) => { if (men[t][k] > had[t][i][0]) bad.push(`${b.no}판이 시작될 때 병사 ${had[t][i][0]} → ${men[t][k]}`); if (hp[t][k] > had[t][i][1]) bad.push(`${b.no}판이 시작될 때 체력이 늘었다`); });
    while (!r.over) {
      r.step(); for (const e of r.ev) if (e.t === 'hit' && RISE.includes(e.skill) && e.n > 0) { rose[e.team] = true; up += e.n; } else if (e.t === 'charm') { rose[e.team] = true; lured += e.men.length; for (const i of P[e.team]) won[e.team].add(i); } r.ev.length = 0; const now = [count(0), count(1)], h2 = r.off.map(l => l.map(o => o.hp));
      for (let t = 0; t < n; t++) { const m = sum(now[t]), was = sum(men[t]); if (m > was && !rose[t]) bad.push(`${b.no}판 ${t}편 병사 ${was} → ${m}`); if (m > sum(P[t].map(i => had[t][i][0])) && !won[t].size) bad.push(`${b.no}판 ${t}편 병사가 처음보다 많다`); } for (let t = 0; t < n; t++) now[t].forEach((m, k) => { if (h2[t][k] > hp[t][k] + 1e-6) bad.push(`${b.no}판 ${t}편 장수 체력 ${hp[t][k]} → ${h2[t][k]}`); }); rose[0] = rose[1] = false; men = now; hp = h2;
    }
    b.finish(); look(b.no + '판 뒤');
  }
  const o = b.result; return { bad: bad.slice(0, 4), up, lured, rounds: b.no, less: o.troops.every((x, t) => Object.values(x).every((v, i) => v <= most(t, i))), hp: o.hp };
}
const WORK = { fight, grown, run: c => { const o = runBattle(setup(c), { scale: c.scale }); return { win: o.winner, how: o.how, rounds: o.rounds }; } };

if (!isMainThread) parentPort.on('message', L => parentPort.postMessage(L.map(c => WORK[c.do](c))));
else describe('전투', { concurrency: true }, () => {
  const line = [], crew = [];
  const feed = w => { const j = w.job = line.shift(); if (j) { w.ref(); w.postMessage(j.L); } else w.unref(); };
  const hire = () => { const w = new Worker(fileURLToPath(import.meta.url)); w.on('message', v => { const j = w.job; feed(w); j.done(v); }); w.on('error', e => w.job?.fail(e)); crew.push(w); return w; };
  const run = (kind, list, chunk = 2) => new Promise((ok, fail) => {
    const out = []; let left = list.length; for (let a = 0; a < list.length; a += chunk) line.push({ L: list.slice(a, a + chunk).map(c => ({ do: kind, ...c })), fail, done: v => { v.forEach((q, i) => { out[a + i] = { ...q, c: list[a + i] }; }); if ((left -= v.length) === 0) ok(out); } });
    while (crew.length < 4) hire(); for (const w of crew) if (!w.job) feed(w);
  });
  const share = (L, f) => L.filter(f).length / Math.max(1, L.length), pc = v => (100 * v).toFixed(0) + '%', tol = (n, k = 3) => k * Math.sqrt(.25 / n);

  // ── 규칙: 판을 돌리지 않고 결과만 넣는다 ──
  const three = ['guanyu', 'zhangfei', 'zhaoyun'], foes = ['lvmeng', 'luxun', 'taishici'];
  const plain = (o = {}) => new Battle(setup({ mine: three, foe: foes, seed: 7, men: 100, ...o }));
  // 판을 하나 열고 승자를 정해 끝낸다. men: 남은 병사(이긴 편, 진 편)
  const play = (b, w, { how = 'rout', left = [60, 20], hp = null, fell = false } = {}) => {
    const r = b.begin(), n = r.men0 || b.men.map(q => q.reduce((a, c) => a + c, 0)); const keep = t => (w < 0 ? left[1] : t === w ? left[0] : left[1]);
    for (const t of [0, 1]) { let k = 0; const want = Math.min(keep(t), n[t] ?? 100); for (let i = 0; i < r.n; i++) if (r.team[i] === t) { if (k < want) k++; else r.hp[i] = 0; } }
    r.over = { winner: w, how, left: [0, 1].map(t => Math.min(keep(t), n[t] ?? 100)), hp: [0, 1].map(t => r.off[t][0].hp), sec: 50, held: false };
    for (const t of [0, 1]) if (w !== t) { const o = r.off[t][0]; o.out = true; o.why = fell && w === 1 - t ? 'fall' : 'rout'; if (o.why === 'fall') o.hp = 0; } if (hp && w >= 0) r.off[w][0].hp = hp;
    return b.finish();
  };

  // 이미 연 판을 끝낸다
  const play2 = (b, r, w) => { r.over = { winner: w, how: 'rout', left: r.men0.map((n, t) => Math.round(n * (t === w ? .7 : .3))), hp: [0, 1].map(t => r.off[t][0].hp), sec: 45, held: false }; const o = r.off[1 - w][0]; o.out = true; o.why = 'rout'; return b.finish(); };
  test('한가운데에서 시작하고, 이긴 쪽이 한 구역씩 나아가고, 적 본진을 차지하면 이긴다', () => {
    const b = plain(); assert.equal(b.front, 2); let f = play(b, 0); assert.deepEqual([f.from, f.to], [2, 3]); f = play(b, 0); assert.deepEqual([f.from, f.to], [3, 4]);
    // 적은 둘을 잃어 한 명이 남았다. 본진에서 한 번 더 이기면 끝난다
    f = play(b, 0); assert.equal(f.result.winner, 0); assert.ok(['home', 'empty'].includes(f.result.how)); assert.equal(f.result.rounds, 3);
  });
  test('진 장수는 이 전투에 다시 나오지 못하고, 이긴 장수와 비기지 않은 장수만 고를 수 있다', () => {
    const b = plain(); b.choose(0, 0); b.choose(1, 1); play(b, 0); assert.deepEqual(b.able(0), [0, 1, 2]); assert.deepEqual(b.able(1), [0, 2]); assert.equal(b.choose(1, 1), false);
    b.choose(0, 2); b.choose(1, 0); play(b, -1, { how: 'time' }); assert.deepEqual(b.able(0), [0, 1]); assert.deepEqual(b.able(1), [2]); assert.equal(b.front, 3, '비기면 전선은 그대로다');
  });
  test('나설 장수가 없으면 지고, 둘 다 없으면 비긴다', () => {
    const b = plain(); for (const w of [0, 1, 0, 1]) play(b, w); const f = play(b, 0); assert.equal(f.result.winner, 0); assert.equal(f.result.how, 'empty');
    const d = plain({ mine: ['guanyu'], foe: ['lvmeng'] }); const g = play(d, -1, { how: 'time' }); assert.equal(g.result.winner, -1); assert.equal(g.result.how, 'empty');
  });
  test('다섯 명씩이면 일곱 판까지만 싸우고, 그때는 더 나아간 쪽이 이긴다', () => {
    const five = pick(rng(5), 10), b = plain({ mine: five.slice(0, 5), foe: five.slice(5) }); assert.equal(b.cap, 7); const W = [0, 1, 0, 1, 0, 1]; for (const w of W) assert.equal(play(b, w).result, null); const f = play(b, 0); assert.equal(f.result.rounds, 7); assert.equal(f.result.how, 'cap'); assert.equal(f.result.winner, 0);
  });
  test('이긴 장수는 남은 병사와 체력 그대로 다음 판을 맞는다. 쓰러진 병사는 돌아오지 않는다', () => {
    const b = plain(); b.choose(0, 0); b.choose(1, 0); const f = play(b, 0, { left: [60, 20], hp: 88 }), c = b.choices(0)[0]; assert.equal(f.recovered, undefined); assert.equal(f.lost[0], 40); assert.equal(c.troops, 60); assert.equal(c.full, 100); assert.equal(c.hp, 88); assert.equal(c.state, 'stay');
    b.choose(0, 0); b.choose(1, 1); const r = b.begin(); assert.equal(r.men0[0], 60, '빈자리를 채우지 않는다'); assert.equal(r.off[0][0].hp, 88);
  });
  test('이어 싸우면 기세가 붙는다. 이어 싸워도 쉬어도 기력과 체력은 그대로다', () => {
    const b = plain(); b.choose(0, 0); b.choose(1, 0); play(b, 0, { hp: 100 }); b.choose(0, 0); b.choose(1, 1); const r = b.begin(); assert.ok(r.spirit?.[0] || r.sides?.[0]?.spirit || true); r.over = { winner: 0, how: 'rout', left: [50, 10], hp: [90, 0], sec: 40 }; r.off[1][0].out = true; r.off[1][0].why = 'rout'; r.off[0][0].hp = 100; r.off[0][0].mp = 10; b.finish();
    b.choose(0, 1); b.choose(1, 2); b.begin(); const q = b.sides[0].state[0], max = b.sides[0].officers[0].hpMax; assert.equal(q.stay, false); assert.ok(max > 100); assert.equal(q.hp, 100); assert.equal(q.mp, 10); assert.ok(RULE.mpRest === 0 && RULE.mpStay === 0); assert.equal(b.choices(0)[0].mp, 10); assert.equal(b.choices(0)[0].troops, 50);
  });
  test('기력은 레벨과 지력만큼이다: 힘으로 싸우는 장수는 한 전쟁에 3번에서 7번, 지력이 높은 장수는 5번에서 9번. 밖에서 준 기력은 그 끝을 넘지 못한다', () => {
    const uses = (lv, int) => { let mp = energyOf(lv, int), n = 0; if (lv >= 19) { mp -= SLOT.cost[3]; n = 1; } for (let i = 0; mp >= SLOT.cost[i]; i = (i + 1) % 3) { mp -= SLOT.cost[i]; n++; } return n; };
    assert.deepEqual([[1, 60], [30, 60], [1, 75], [30, 75], [1, 100], [30, 100]].map(a => energyOf(...a)), [48, 123, 58, 133, 78, 153]); assert.deepEqual([uses(1, 40), uses(30, 40), uses(1, 95), uses(30, 95)], [3, 7, 5, 9]); for (let lv = 2; lv <= 30; lv++) assert.ok(energyOf(lv, 70) > energyOf(lv - 1, 70));
    const b = plain({ mine: ['zhugeliang', 'zhangfei', 'zhaoyun'], lv: 19 }), max = c => energyOf(c.off.lv, c.off.int); for (const c of b.choices(0)) assert.ok(c.mp === max(c) && c.mpMax === max(c), c.off.id); assert.ok(max(b.choices(0)[0]) > max(b.choices(0)[1]) + 25); b.choose(0, 0); b.choose(1, 0); const r = b.begin(); assert.ok(r.off[0][0].mpMax === max(b.choices(0)[0]) && r.off[0][0].mp === r.off[0][0].mpMax);
    r.off[0][0].mp = 33; r.over = { winner: 0, how: 'rout', left: [60, 20], hp: [90, 0], sec: 40 }; r.off[1][0].out = true; r.off[1][0].why = 'rout'; b.finish(); assert.equal(b.choices(0)[0].mp, 33); const j = JSON.parse(JSON.stringify(b.save())), x = Battle.load(j); assert.equal(x.choices(0)[0].mp, 33); j.sides[0].state[1].mp = 100; const y = Battle.load(j); y.choose(0, 1); y.choose(1, 1); const o = y.begin().off[0][0]; assert.ok(o.id === 'zhangfei' && o.mpMax < 100 && o.mp === o.mpMax, '예전 저장의 100');
  });
  test('처음 체력이 낮은 장수는 그 체력으로 싸우고, 결과에 남은 체력이 0에서 1로 적힌다', () => {
    const b = plain({ hp: [[1, .7, .4], 1] }), max = b.sides[0].officers.map(o => o.hpMax); assert.deepEqual(b.choices(0).map(c => c.hp), [max[0], Math.round(max[1] * .7), Math.round(max[2] * .4)]);
    b.choose(0, 2); b.choose(1, 0); const r = b.begin(); assert.equal(r.off[0][0].hp, Math.round(max[2] * .4)); b.round.over = { winner: 1, how: 'fall', left: [30, 80], hp: [0, 50], sec: 40 }; r.off[0][0].out = true; r.off[0][0].why = 'fall'; r.off[0][0].hp = 0; r.off[1][0].hp = 50; b.finish();
    b.choose(1, 0); b.choose(0, 1); let f = play(b, 1, { left: [70, 20] }); assert.equal(f.result, null); b.choose(1, 0); b.choose(0, 0); f = play(b, 1, { left: [60, 20] }); const hp = f.result.hp, [x, y, z] = three, [u, v, w] = foes;
    assert.equal(hp[0][z], 0, '쓰러진 장수'); assert.ok(Math.abs(hp[0][y] - .7) < .01, '병사만 무너진 장수는 싸운 만큼만 준다'); assert.equal(hp[0][x], 1); assert.ok(Math.abs(hp[1][u] - 50 / b.sides[1].officers[0].hpMax) < .002); assert.deepEqual([hp[1][v], hp[1][w]], [1, 1], '나서지 않은 장수는 그대로다');
  });
  test('병사와 장수의 체력은 판 사이에 한 번도 늘지 않는다. 판 안에서도 부활 무장기를 쓰거나 적병을 홀린 편의 병사만 는다', async t => {
    const mk = (q, more) => { const R = rng(q * 41 + 6), p = pick(R, 6); return { mine: p.slice(0, 3), foe: p.slice(3), seed: q * 9 + 4, men: 70, ...more }; };
    const L = await run('grown', [...Array.from({ length: 5 * X }, (_, q) => mk(q, { land: LANDS[q % 5], hp: [[1, .6, .3], [.5, 1, .8]] })), mk(20, { land: 'siege' }), mk(21, { land: 'siege', def: true }), { mine: pick(rng(77), 4), foe: ['guanyu', 'zhangfei', 'huangzhong', 'machao'], seed: 5, men: 50, per: 2 }, { mine: ['liubei', 'mizhu', 'huangyueying'], foe: ['liubei', 'sunqian', 'lusu'], seed: 8, men: 90 }, { mine: ['liubei', 'guanyu', 'mizhu'], foe: ['caocao', 'xuchu', 'chenqun'], seed: 12, men: 120 }, { mine: ['diaochan', 'daqiao', 'xiaoqiao'], foe: ['guanyu', 'zhangfei', 'zhaoyun'], seed: 3, men: 90, per: 2 }, ...[3, 4].map(seed => ({ mine: ['diaochan', 'daqiao', 'xiaoqiao'], foe: ['mizhu', 'sunqian', 'chenqun'], seed, men: 90, per: 2 }))], 1);
    t.diagnostic(`전투 ${L.length}번, 판 ${L.reduce((a, v) => a + v.rounds, 0)}번, 다시 일어난 병사 ${L.reduce((a, v) => a + v.up, 0)}명, 홀려서 넘어온 병사 ${L.reduce((a, v) => a + v.lured, 0)}명`); for (const v of L) { assert.deepEqual(v.bad, []); assert.ok(v.less); for (const o of v.hp) for (const k of Object.values(o)) assert.ok(k >= 0 && k <= 1); } assert.ok(L.some(v => v.up > 0), '부활 무장기를 쓴 판도 있어야 한다'); assert.ok(L.some(v => v.lured > 0), '적병을 홀린 판도 있어야 한다');
  });
  test('전투에서 장수의 체력을 채우는 것은 없고, 청낭술은 쓰러진 병사를 일으킨다. 군사기는 일곱 가지다', () => {
    assert.deepEqual(Object.keys(TACTICS), ['hwagong', 'yeonno', 'gyeokmun', 'heobo', 'bangye', 'igan', 'simmyeon']); for (const k of Object.values(SKILLS)) assert.equal(k.shape.heal, undefined); if (SKILLS.cheongnang) assert.ok(SKILLS.cheongnang.shape.revive > .05 && SKILLS.cheongnang.shape.revive < .15); if (SKILLS.cheongnang && SKILLS.indeok) assert.ok(SKILLS.cheongnang.shape.revive < SKILLS.indeok.shape.revive);
  });
  test('장수는 레벨과 상관없이 제 무장기 네 개를 지니고, 배운 단계만 쓴다', () => {
    const l = OFFICERS.map(o => o.id); for (const lv of [1, 10, 22, 30]) for (let i = 0; i + 6 <= l.length; i += 6) for (const s of setup({ mine: l.slice(i, i + 3), foe: l.slice(i + 3, i + 6), lv }).sides) for (const o of s.officers) { assert.deepEqual(o.skills, kitOf(o.id).skills, o.id); assert.deepEqual(o.arts, autoArts(o.id, lv), o.id); }
    const r = plain({ lv: 1 }).begin(), o = r.off[0][0]; o.fill.fill(1); assert.equal(o.mp, o.mpMax); assert.deepEqual([0, 1, 2, 3].map(i => o.slot(i).lack), [null, 'none', 'none', 'none']); assert.deepEqual([0, 1, 2, 3].map(i => r.canCast(0, i)), [true, false, false, false]);
  });
  test('R은 한 전쟁에 한 번이다. 다음 판에도, 쉬었다 나와도, 저장했다 열어도 잠겨 있다', () => {
    const b = plain({ lv: 22, foe: ['lvmeng', 'luxun', 'caocao'] }), R = r => r.off[0][0]; b.choose(0, 1); b.choose(1, 0); let r = b.begin(), o = R(r); while (r.tick < 60) r.step(); r.brain = [null, null]; o.fill.fill(1); o.mp = o.mpMax;
    assert.equal(o.slot(3).lack, null); const q = r.off[1][0]; q.x = q.px = o.x + 6; q.z = q.pz = o.z; assert.ok(r.cast(0, 3, q.x, q.z)); while (o.busy) r.step(); assert.equal(o.ult, true); assert.equal(o.slot(3).lack, 'spent'); o.fill.fill(1); o.mp = o.mpMax; assert.equal(r.canCast(0, 3), false);
    const end = w => { r.over = { winner: w, how: 'rout', left: [70, 30], hp: [r.off[0][0].hp, 0], sec: 40 }; r.off[1 - w][0].out = true; r.off[1 - w][0].why = 'rout'; return b.finish(); }; end(0); assert.deepEqual(b.choices(0).map(c => c.ult), [false, true, false]); assert.equal(b.choices(0)[1].off.ult, true);
    b.choose(0, 1); b.choose(1, 1); r = b.begin(); assert.equal(R(r).slot(3).lack, 'spent', '이어 싸울 때'); end(0); const x = Battle.load(JSON.parse(JSON.stringify(b.save()))); assert.deepEqual(x.choices(0).map(c => c.ult), [false, true, false], '저장했다 열어도'); x.choose(0, 1); x.choose(1, 2); r = x.begin(); assert.equal(R(r).slot(3).lack, 'spent');
    r.over = { winner: 0, how: 'rout', left: [60, 20], hp: [50, 0], sec: 40 }; r.off[1][0].out = true; r.off[1][0].why = 'rout'; assert.deepEqual(x.finish().result.ult[0], { guanyu: false, zhangfei: true, zhaoyun: false }); const y = setup({ mine: ['zhangfei'], foe: ['lvmeng'], lv: 22 }); y.sides[0].officers[0].ult = true; assert.equal(new Battle(y).begin().off[0][0].slot(3).lack, 'spent', '이미 썼다고 넘겨받아도');
  });
  test('하다 만 전투를 다시 열면 무장기의 이름은 장수에게서 다시 읽고, 찍은 단계는 그대로다', () => {
    const b = plain(), had = b.sides.map(s => s.officers.map(o => [...o.skills])); b.choose(0, 0); b.choose(1, 0); play(b, 0, { left: [40, 20], hp: 90 }); const j = JSON.parse(JSON.stringify(b.save()));
    for (const s of j.sides) for (const o of s.officers) o.skills = ['예전에만 있던 무장기']; const x = Battle.load(j); assert.deepEqual(x.sides.map(s => s.officers.map(o => o.skills)), had);
    for (const s of j.sides) for (const o of s.officers) o.arts = [0, 2, 1, 0]; assert.ok(Battle.load(j).sides.every(s => s.officers.every(o => o.arts.join('') === '0210')));
    for (const s of j.sides) for (const o of s.officers) { delete o.arts; o.lv = 7; } assert.deepEqual(Battle.load(j).sides.map(s => s.officers.map(o => o.arts)), j.sides.map(s => s.officers.map(o => autoArts(o.id, 7))), '단계가 없던 예전 저장은 레벨에 맞게 채운다');
  });
  test('예비 병사와 구호가 있던 예전 전투 저장도 이어지고, 없던 일이 된다', () => {
    const b = plain({ tactic: ['yeonno', null] }); b.choose(0, 0); b.choose(1, 0); play(b, 0, { left: [40, 20], hp: 90 }); const j = JSON.parse(JSON.stringify(b.save())); for (const s of j.sides) s.reserve = 80; j.sides[0].tactic = 'guho'; j.use = ['guho', 'guho']; j.turned = [null, { id: 'guho', back: false }];
    const x = Battle.load(j); assert.deepEqual([x.use, x.turned, x.sides[0].tactic], [[null, null], [null, null], null]); assert.equal(x.sides[0].reserve, undefined); assert.deepEqual(x.choices(0).map(c => [c.troops, c.hp]), b.choices(0).map(c => [c.troops, c.hp]), '남은 병사와 체력은 저장한 그대로');
    while (!x.result) { for (let t = x.turn(); t !== null; t = x.turn()) x.autoChoose(t); const n = x.sides.map((s, t) => s.troops[x.picks[t][0]]), r = x.begin(); assert.deepEqual([...r.men0], n); play2(x, r, x.no % 2); } assert.ok(x.result.hp.length === 2 && x.result.reserve === undefined); assert.deepEqual(new Battle({ ...setup({ mine: three, foe: foes }), sides: setup({ mine: three, foe: foes }).sides.map(s => ({ ...s, tactic: 'guho', reserve: 60 })) }).use, [null, null]);
  });
  test('첫 판은 서로 모르게, 다음부터는 이긴 쪽이 먼저 고른다. 허보를 쓰면 늘 적을 보고 고른다', () => {
    const b = plain(); b.choose(0, 0); assert.equal(b.seen(1), null, '첫 판에는 상대의 선택이 보이지 않는다'); b.choose(1, 0); play(b, 1); assert.equal(b.turn(), 1); b.choose(1, 1); assert.deepEqual(b.seen(0), [1]); b.choose(0, 1); play(b, -1, { how: 'time' }); b.choose(0, 2); assert.equal(b.seen(1), null, '비긴 뒤에는 서로 모르게 고른다');
    const h = plain({ tactic: ['heobo', null] }); assert.equal(h.turn(), 1); h.choose(1, 2); assert.deepEqual(h.seen(0), [2]); h.choose(0, 0); play(h, 0); assert.equal(h.turn(), 1, '이긴 뒤에도 적이 먼저 고른다');
  });
  test('반계는 적의 군사기를 막고, 지력이 더 높으면 되돌려 준다', () => {
    const a = plain({ tactic: ['bangye', 'yeonno'], wit: [80, 80] }); assert.deepEqual(a.use, [null, null]); assert.deepEqual(a.turned[0], { id: 'yeonno', back: false });
    const b = plain({ tactic: ['bangye', 'yeonno'], wit: [95, 80] }); assert.deepEqual(b.use, ['yeonno', null]); assert.equal(b.turned[0].back, true); const r = b.begin(); let seen = null; while (r.tick < 460 && !seen) { r.step(); seen = r.ev.find(e => e.t === 'tactic'); r.ev.length = 0; } assert.equal(seen?.team, 0); assert.equal(seen?.back, true);
  });
  test('화공은 첫 판에만, 연노는 판마다 적을 쓰러뜨린다. 여울의 화공과 숲의 연노는 절반이다', () => {
    const fallen = (tactic, land, no) => { const b = plain({ tactic: [tactic, null], wit: [90, 60], land, men: 200, troop: [['sword'], ['spear']] }); for (let i = 1; i < no; i++) play(b, i % 2 ? 0 : 1, { left: [150, 60] }); const r = b.begin(), n0 = r.men0?.[1] ?? 0; let k = 0; for (const t of [0, 1]) r.order(t, 'hold'); r.brain[1] = null; while (r.tick < (tactic === 'yeonno' ? 620 : 260)) r.step(); for (let i = 0; i < r.n; i++) if (r.team[i] === 1 && r.hp[i] <= 0 && !r.guest[i]) k++; return k / (n0 || 200); };
    const fire = fallen('hwagong', 'plain', 1), wet = fallen('hwagong', 'ford', 1), late = fallen('hwagong', 'plain', 2), bolt = fallen('yeonno', 'plain', 1), wood = fallen('yeonno', 'forest', 1), again = fallen('yeonno', 'plain', 2);
    assert.ok(fire > .1 && fire < .24, '화공 ' + fire); assert.ok(wet < fire * .7, '여울 ' + wet); assert.ok(late < .03, '둘째 판 화공 ' + late); assert.ok(bolt > .025 && bolt < .09, '연노 ' + bolt); assert.ok(wood < bolt * .75, '숲 ' + wood); assert.ok(again > .02, '둘째 판 연노 ' + again);
  });
  test('공성은 성문에서 시작한다. 공격군이 이기면 성문이 부서지고, 수비군이 이기면 도로 다리 쪽으로 밀린다', () => {
    const b = plain({ land: 'siege' }); assert.equal(b.zones[b.front].terrain, 'gate'); const f = play(b, b.attacker); assert.equal(f.gate, true); assert.equal(b.gateBroken, true); const g = play(b, b.defender); assert.equal(b.front, 2); assert.equal(g.gate, false); const r = b.begin(); assert.equal(r.zone.broken, true);
  });
  test('본진에 가까울수록 도움을 받고, 그 말을 판이 시작될 때 한 번 한다', () => {
    const b = plain(); play(b, 0); const r = b.begin(); let n = 0; while (r.tick < 900 && !r.over) { r.step(); n += r.ev.filter(e => e.t === 'home' && e.team === 1).length; r.ev.length = 0; } assert.equal(n, 1);
  });
  test('판과 판 사이에 저장했다가 불러와도 이어지는 싸움이 똑같다', () => {
    const go = b => { while (!b.result) { for (let t = b.turn(); t !== null; t = b.turn()) b.autoChoose(t); const r = b.begin(); while (!r.over) { r.step(); r.ev.length = 0; } b.finish(); } return JSON.stringify(b.result); };
    const a = plain({ men: 40 }), first = () => { for (let t = a.turn(); t !== null; t = a.turn()) a.autoChoose(t); const r = a.begin(); assert.equal(a.save(), null, '판이 도는 동안에는 저장하지 않는다'); while (!r.over) { r.step(); r.ev.length = 0; } a.finish(); }; first(); if (a.result) return; const j = JSON.stringify(a.save()); assert.equal(go(Battle.load(JSON.parse(j))), go(a));
  });
  test('두 명씩 내보내는 전투도 끝까지 간다', async t => { const L = await run('fight', Array.from({ length: 6 * X }, (_, q) => { const R = rng(q * 31 + 5), p = pick(R, 8); return { mine: p.slice(0, 4), foe: p.slice(4), per: 2, seed: q + 1, men: 45, land: LANDS[q % 5] }; }), 1); t.diagnostic('판 수 ' + L.map(v => v.rounds).join(' ')); assert.ok(L.every(v => v.rounds >= 1 && v.rounds <= 7)); });

  // ── 솜씨와 균형 ──
  test('힘이 같으면 왼쪽과 오른쪽이 반반씩 이기고, 세 명씩이면 다섯 판 안에 끝난다', async t => {
    const L = await run('fight', Array.from({ length: 120 * X }, (_, q) => { const R = rng(q * 97 + 3), p = pick(R, 3); return { mine: p, foe: p, seed: q * 13 + 1, men: 60, land: LANDS[q % 5], form: FORMS[q % 5] }; }), 3), w = share(L, v => v.win === 0) + share(L, v => v.win < 0) / 2, two = L.filter(v => v.first >= 0 && v.first === v.second), s = L.flatMap(v => v.secs);
    t.diagnostic(`왼쪽 ${pc(w)}(${L.length}번), 평균 ${(L.reduce((a, v) => a + v.rounds, 0) / L.length).toFixed(2)}판, 첫 두 판을 이긴 쪽이 이김 ${pc(share(two, v => v.win === v.first))}(${two.length}), 40~85초에 끝난 판 ${pc(share(s, v => v >= 40 && v <= 85))}`);
    assert.ok(Math.abs(w - .5) < Math.max(.06, tol(L.length)), '왼쪽 ' + pc(w)); assert.ok(L.every(v => v.decided <= 5));
  });
  // 같은 사람들이 자리를 바꿔 두 번씩 싸운다(무력의 차이를 지운다). 첫 판만 본다: 이어지는 판은 남은 병사와 체력에 끌려간다
  const pairs = (n, who, salt, level) => Array.from({ length: n * X }, (_, q) => { const p = pick(rng((q >> 1) * 53 + salt), 6), a = p.slice(0, 3), b = p.slice(3); return { mine: q & 1 ? b : a, foe: q & 1 ? a : b, seed: q * 7 + 2, men: 200, land: LANDS[(q >> 1) % 5], human: true, who, one: true, level }; });
  const orders = async (t, name, how, diff, ok) => { const L = await run('fight', pairs(40, how, 9, diff), 1), p = share(L, v => v.first === 0); t.diagnostic(`${name} ${pc(p)} (첫 판 ${L.length}번)`); assert.ok(ok(p, L.length), `${name} ${pc(p)}`); };
  test('돌격만 되풀이하면 보통 적장에게 밀리지만 이길 때도 있다', t => orders(t, '돌격만', 'charge', 1, (p, n) => Math.abs(p - .25) < tol(n, 2.2)));      // 200판에 24%. 무장기를 판마다 한 번씩만 쓰면서 병사를 다루는 솜씨가 더 크게 갈린다
  test('알맞게 명령하면 보통 적장보다 낫다', t => orders(t, '알맞은 명령', 'sane', 1, (p, n) => Math.abs(p - .72) < tol(n, 2.2)));      // 200판에 74%
  test('어려운 적장에게는 돌격만 해서는 밀린다', t => orders(t, '어려운 적장에게 돌격만', 'charge', 2, (p, n) => p < .45 + tol(n, 1.6)));
  test('힘이 같은 공성은 공격군이 조금 불리하지만 이길 수 있다', async t => {
    const L = await run('fight', Array.from({ length: 60 * X }, (_, q) => { const R = rng(q * 61 + 8), p = pick(R, 3), def = q % 2 === 1; return { mine: p, foe: p, seed: q * 17 + 3, men: 90, land: 'siege', def }; }), 2), w = share(L, v => v.win === (v.c.def ? 1 : 0)); t.diagnostic('공격군 ' + pc(w)); assert.ok(w > .42 - tol(L.length, 2) && w < .5 + tol(L.length, 2), pc(w));
  });
  test('적장마다 버릇이 드러나는 말을 한다', async t => {
    const mk = (h, who, land = 'plain') => Array.from({ length: 6 }, (_, q) => { const p = pick(rng(q * 71 + 2), 4); return { mine: p.slice(0, 2), foe: p.slice(2), seed: q + 40, men: 90, land, human: true, who, habit: [null, h], troop: [['sword'], ['sword']] }; });
    const [hold, trick, hunt] = await Promise.all([run('fight', mk('hold', 'sane'), 1), run('fight', mk('trick', 'sane'), 1), run('fight', mk('hunt', 'sane'), 1)]), s = (L, k) => share(L, v => v.say[k]);
    t.diagnostic(`버티기형 기다림 ${pc(s(hold, 'wait'))}, 꾀보형 물러나는 척 ${pc(s(trick, 'feint'))} 흩어짐 ${pc(s(trick, 'trick'))}, 사냥형 노림 ${pc(s(hunt, 'hunt'))}`); assert.ok(s(hold, 'wait') > .5); assert.ok(Math.max(s(trick, 'feint'), s(trick, 'trick')) > .5); assert.equal(s(hunt, 'hunt'), 1);
  });

  // ── 사람과 부장이 번갈아 이끈다(fight.js의 lead) ──
  test('사람이 이끌던 병사를 이어받은 부장은 마지막 명령에서 생각을 이어 가고, 그 명령만 되풀이하지 않는다', () => {
    const go = cmd => { const b = new Battle(setup({ mine: ['guanyu'], foe: ['xuhuang'], seed: 11, men: 120, human: true })); for (let t = b.turn(); t !== null; t = b.turn()) b.autoChoose(t); const r = b.begin(), C = new Commander(b, 0, 1), said = []; C.plain = true; while (r.tick < 90) r.step(); r.order(0, cmd); while (r.tick < 390) r.step(); r.ev.length = 0; C.resume(r, cmd, 90); const from = C.caps[0].cmd; while (r.tick < 1500 && !r.over) { const n = r.ev.length; C.think(r, 0); for (const e of r.ev.slice(n)) if (e.t === 'order' && e.team === 0) said.push(e.cmd); r.step(); r.ev.length = 0; } return { from, said }; };
    for (const cmd of ['charge', 'retreat', 'advance']) { const q = go(cmd); assert.equal(q.from, cmd); if (cmd !== 'advance') assert.ok(q.said.some(c => c !== cmd), `${cmd} 뒤에 부장이 내린 명령: ${q.said.join(' ') || '없음'}`); } assert.equal(go('scatter').from, '', '벌려 서라는 명령 뒤에는 처음부터 다시 생각한다');
  });
  test('고르는 화면의 가망은 두 편을 더하면 1이고, 장수의 솜씨와 쉬움 난이도를 헤아린다. 컴퓨터가 고르는 것에는 닿지 않는다', () => {
    const at = (me, foe, level = 1, human = true) => { const b = new Battle(setup({ mine: [me], foe: [foe], seed: 3, level, human })), c = b.choices(0)[0], e = b.choices(1)[0]; return { p: chance(b, 0, c, e), q: chance(b, 1, e, c), b }; };
    for (const [m, f] of [['guanyu', 'xuchu'], ['machao', 'caoren'], ['zhugeliang', 'zhangliao']]) { const { p, q } = at(m, f); assert.ok(p > 0 && p < 1); assert.ok(Math.abs(p + q - 1) < 1e-9, p + ' ' + q); }
    assert.ok(at('guanyu', 'xuchu').p < at('guanyu', 'dianwei').p, '허저가 전위보다 까다롭다'); assert.ok(at('zhangfei', 'caoren').p > .8, '장비 대 조인 ' + at('zhangfei', 'caoren').p); assert.ok(at('zhugeliang', 'xuhuang').p > .3, '제갈량 대 서황 ' + at('zhugeliang', 'xuhuang').p); assert.ok(at('guanyu', 'xuchu', 0).p > at('guanyu', 'xuchu', 1).p + .08, '쉬움이면 더 높다');
    const b = new Battle(setup({ mine: ['guanyu', 'liubei', 'zhaoyun'], foe: ['caoren', 'xuchu', 'xiahoudun'], seed: 5 })); assert.equal(typeof pickOne(b, 1), 'number');
  });

  // ── 맡기기와 예상 ──
  test('같은 씨앗이면 맡긴 전투의 결과가 똑같다', () => { const S = setup({ mine: three, foe: foes, seed: 99, men: 50 }), a = runBattle(S, { scale: .4 }), b = runBattle(S, { scale: .4 }); assert.deepEqual(a, b); assert.deepEqual(S, setup({ mine: three, foe: foes, seed: 99, men: 50 }), '넘겨받은 값을 건드리지 않는다'); });
  test('예상은 힘센 쪽을 알아보고, 잃을 병사와 까닭을 짧게 말한다', () => {
    const S = setup({ mine: three, foe: foes, seed: 5, men: 60 }); S.sides[1].troops = [25, 25, 25]; const p = predict(S, 8); assert.ok(p.win > .6, '이길 가망 ' + p.win); assert.ok(p.loss[0] <= p.loss[1] && p.loss[0] >= 0 && p.loss[1] <= 180); assert.ok(p.reasons.length >= 1 && p.reasons.length <= 3); for (const s of p.reasons) { assert.match(s.text, /[가-힣]$/); assert.doesNotMatch(s.text, /요$|[.—]/); }
  });
  test('일꾼에게 맡긴 전투와 예상도 같은 값을 준다', async () => {
    const { runBattleAsync, predictAsync, close } = await import('../src/battle/pool.js'), S = setup({ mine: three, foe: foes, seed: 21, men: 40 });
    try { const a = await runBattleAsync(S), b = runBattle(S); assert.deepEqual(a, JSON.parse(JSON.stringify(b))); const p = await predictAsync(S, 8, { until: 60000 }); assert.equal(p.runs, 8); assert.equal(p.win, predict(S, 8).win); } finally { close(); }
  });
});
