// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 앞을 내다보는 적장(ahead.js, clone.js, mind.js)의 시험. 이것만: node --test game/test/ahead.test.mjs
import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/battle/battle.js';
import { Commander } from '../src/battle/ai.js';
import { areaOf, boundOf } from '../src/battle/area.js';
import { cloner, pack, unpack, indexOf } from '../src/battle/clone.js';
import { AHEAD, SHARE, PROTOS, Ahead, apply, copy, feats, look, options, plans, refit, restore, snapshot, trials, value } from '../src/battle/ahead.js';
import { Mind, MIND, closeMind } from '../src/battle/mind.js';
import { autoArts, menAt } from '../src/data/growth.js';
import { kitOf } from '../src/data/kits.js';
import { OFFICER } from '../src/data/officers.js';

const who = (id, lv, o = {}) => { const b = OFFICER[id]; return { id, name: b.name, str: b.str, lead: b.lead, int: b.int, troop: b.troop, weapon: b.weapon, habit: b.habit, lv, skills: kitOf(id).skills, arts: autoArts(id, lv), hp: 200, hpMax: 200, mp: 100, items: [], target: null, ...o }; };
const side = (ids, lv, faction, o = {}) => ({ faction, human: false, mine: false, officers: ids.map(id => who(id, lv)), troops: ids.map(() => menAt(lv)), plan: { style: 'pair' }, tactic: null, wit: 70, level: 2, ...o });
function fight(a, b, { land = 'plain', seed = 7, lv = 10, heads = 2, difficulty = 1 } = {}) {
  const x = new Battle({ seed, kind: land === 'gate' || land === 'street' ? 'siege' : 'field', zones: Array.from({ length: 5 }, () => ({ terrain: land, up: land === 'hill' ? 0 : null })), attacker: 0, wall: 0, per: 2, difficulty, cap: 7, sides: [side(a, lv, 'liu'), side(b, lv, 'cao')] });
  for (const t of [0, 1]) if (!x.picks[t]) x.choose(t, 0, 1); const r = x.begin(); r.brain = [0, 1].map(t => new Commander(x, t, heads)); return { b: x, r };
}
const go = (r, sec) => { const end = r.tick + sec * 30; while (r.tick < end && !r.over) { r.step(); r.ev.length = 0; } return r; };
const hash = r => { let h = 7; const add = v => { h = Math.imul(h ^ (Math.round((v || 0) * 1000) | 0), 16777619) >>> 0; }; for (let i = 0; i < r.n; i++) { add(r.x[i]); add(r.z[i]); add(r.hp[i]); add(r.st[i]); } for (const o of r.offs) { add(o.x); add(o.z); add(o.hp); add(o.mp); } return h; };
const send = r => { const L = SHARE(); return unpack(structuredClone(pack(r, indexOf(L))), [...L], PROTOS, (...a) => (a.length > 6 ? boundOf(...a) : areaOf(...a))); };
after(() => closeMind());

describe('베낀 전장', () => {
  test('어느 땅에서나 베낀 판은 본과 똑같이 흐른다', () => {
    const P = [['guanyu', 'zhangfei', 'xuchu', 'caoren'], ['zhaoyun', 'huangzhong', 'zhangliao', 'xunyu'], ['lvbu', 'diaochan', 'liubei', 'taishici']];
    ['plain', 'hill', 'forest', 'ford', 'bridge', 'gate', 'street'].forEach((land, i) => {
      const [a, b, c, d] = P[i % 3], { r } = fight([a, b], [c, d], { land, seed: 40 + i, lv: [1, 20, 30][i % 3] });
      for (const sec of [6, 9, 9, 9]) { go(r, sec); if (r.over) break; const X = send(r), Y = cloner(SHARE())(r); for (const q of [X, Y, r]) go(q, 3); assert.equal(hash(X), hash(r), `${land}: 보낸 것`); assert.equal(hash(Y), hash(r), `${land}: 그 자리에서 베낀 것`); }
    });
  });
  test('베껴서 싸워 봐도 본은 그대로다', () => {
    const { r } = fight(['guanyu', 'zhangfei'], ['xuchu', 'zhangliao'], { seed: 3 }), { r: q } = fight(['guanyu', 'zhangfei'], ['xuchu', 'zhangliao'], { seed: 3 });
    go(r, 12); go(q, 12); look(r, 1, 0, { far: 45 }); look(r, 1, 0, { far: 45, L: plans(r, 1) }); go(r, 4); go(q, 4); assert.equal(hash(r), hash(q));
  });
  test('앞날의 주사위는 모른다: 베낀 판은 씨앗이 다르다', () => { const { r } = fight(['guanyu', 'zhangfei'], ['xuchu', 'zhangliao']); go(r, 5); assert.notEqual(copy(r, 3).seed, r.seed); assert.notEqual(copy(r, 3).seed, copy(r, 4).seed); assert.equal(copy(r, 3).ev.length, 0); });
});

describe('수를 고르는 법', () => {
  test('형편이 나은 쪽의 값이 높고, 두 편의 값은 서로 뒤집힌다', () => {
    const { r } = fight(['guanyu', 'zhangfei'], ['xuchu', 'zhangliao']); go(r, 2); const v = value(r, 1); r.off[0][0].hp *= .3; assert.ok(value(r, 1) > v + .05); assert.ok(Math.abs(value(r, 0) + value(r, 1) - 1) < 1e-9); feats(r, 0).forEach((f, i) => assert.ok(Math.abs(f + feats(r, 1)[i]) < 1e-3));
  });
  test('그냥 두는 것이 언제나 첫 수로 들어 있고, 나간 장수에게는 그것뿐이다', () => {
    const { r } = fight(['guanyu', 'zhangfei'], ['xuchu', 'zhangliao']); go(r, 14); const L = options(r, 1, 0); assert.equal(L[0].a, 'base'); assert.ok(L.length > 4); assert.equal(plans(r, 1)[0].a, 'base'); r.off[1][1].out = true; assert.deepEqual(options(r, 1, 1), [{ a: 'base' }]);
  });
  test('쉬고 있거나 다 쓴 무장기는 수에 없다', () => { const { r } = fight(['guanyu', 'zhangfei'], ['xuchu', 'zhangliao'], { lv: 25 }); go(r, 14); const o = r.off[1][0]; o.fill.fill(0); o.ult = true; assert.ok(!options(r, 1, 0).some(a => a.a === 'cast')); });
  test('셈하는 사이에 사라진 적장을 노리지 않는다', () => { const { r } = fight(['guanyu', 'zhangfei'], ['xuchu', 'zhangliao']); go(r, 14); const act = { a: 'go', c: { t: 'attack', o: 0 }, sec: 3 }; assert.ok(refit(r, 1, 0, act)); r.off[0][0].out = true; assert.equal(refit(r, 1, 0, act), null); assert.equal(refit(r, 1, 0, { a: 'plan', c: {}, gang: 0, sec: 4 }), null); });
  test('이끄는 동안의 명령은 손으로 모는 힘을 받지 않고, 때가 지나면 제 머리로 돌아간다', () => {
    const { r } = fight(['guanyu', 'zhangfei'], ['xuchu', 'zhangliao']); go(r, 14); const o = r.off[1][0]; assert.ok(apply(r, 1, 0, { a: 'go', c: { t: 'attack', o: 0 }, sec: 2 })); assert.ok(o.led && !o.driven); go(r, 3.5); assert.ok(!o.led || o.ledT <= r.tick + 60);
  });
  test('사람이 고르지 않아 서 있는 장수는 내다본 앞날에서도 그 자리에 서서 닿는 적만 친다. 고른 장수는 제 머리로 싸우는 것으로 본다', () => {
    const { r } = fight(['guanyu', 'zhangfei'], ['xuchu', 'zhangliao']); go(r, 14); const [a, b] = r.off[0]; for (const o of [a, b]) o.driven = true; a.cmd = { t: 'idle', x: a.x, z: a.z }; r.command(0, { t: 'stop' }, 1); const c = restore(snapshot(r)), [p, q] = c.off[0]; assert.ok(!p.driven && p.led && p.cmd === null); assert.ok(q.driven && q.cmd.t === 'stop'); const x = q.x, z = q.z; for (let i = 0; i < 90 && !c.over; i++) { c.step(); c.ev.length = 0; } assert.ok(Math.hypot(q.x - x, q.z - z) < 6, `서 있던 장수가 ${Math.hypot(q.x - x, q.z - z).toFixed(1)}m 움직임`); assert.ok(q.casts === b.casts);
  });
  test('쓰러져 가는 적장이 곁에 있으면 둘이 함께 노리는 수도 헤아린다', () => {
    const { r } = fight(['guanyu', 'zhangfei'], ['xuchu', 'zhangliao']); for (let i = 0; i < 40 && !r.over; i++) { go(r, 1); if (plans(r, 1).some(a => a.gang !== undefined)) break; } const a = plans(r, 1).find(q => q.gang !== undefined); assert.ok(a, '두 장수가 가까워졌는데도 함께 노리는 수가 없음'); assert.ok(apply(r, 1, 0, a)); assert.ok(r.off[1].filter(o => !o.out).every(o => o.cmd?.t === 'attack' && o.cmd.o === a.gang));
  });
  test('우리 편에서 스스로 싸우는 장수는 병사에게 명령하지 않고, R은 스스로 고르지 않는다', () => {
    const { r } = fight(['guanyu', 'zhangfei'], ['xuchu', 'zhangliao'], { lv: 25 }); go(r, 14); const o = r.off[0][0]; o.fill.fill(1); o.mp = o.mpMax; o.ult = false; const L = options(r, 0, 0, { cast: true });
    assert.ok(options(r, 0, 0).some(a => a.a === 'order')); assert.ok(L.length > 1 && L.every(a => a.a !== 'order' && a.a !== 'plan')); assert.ok(!L.some(a => a.a === 'cast' && a.i === 3)); assert.ok(!options(r, 0, 0, { cast: false }).some(a => a.a === 'cast' || a.a === 'quiet'));
  });
});

describe('일꾼에게 맡기기', () => {
  test('사람이 이끄는 편은 판을 보낼 때 머리가 빠지고, 받은 쪽에서 하던 명령을 이어받는다', () => {
    const { r } = fight(['guanyu', 'zhangfei'], ['xuchu', 'zhangliao']); go(r, 10); r.brain[0] = null; r.order(0, 'hold', 0); r.order(0, 'hold', 1); const c = restore(snapshot(r)); assert.ok(c.brain[0]); go(c, 2); assert.ok(!Number.isNaN(value(c, 1)));
  });
  test('일꾼은 받은 판을 수마다 다시 베낀다: 그래도 두 편의 머리는 솜씨와 하던 명령을 지키고, 버티던 병사를 전진시키는 수는 그냥 두는 수와 다르다', () => {
    const { r } = fight(['guanyu', 'zhangfei'], ['xuchu', 'zhangliao']); go(r, 12); for (const t of [0, 1]) for (const c of r.brain[t].caps) c.go(r, 'hold', 20); go(r, 1.5);
    const w = restore(snapshot(r)), c = copy(w, 3), on = q => q.squads[1].filter(S => S.k === 0 && S.n > 0).map(S => S.order);
    for (const q of [c, copy(c, 4)]) for (const t of [0, 1]) { const B = q.brain[t].cap || q.brain[t]; assert.equal(B.level, 2); assert.deepEqual(B.caps.map(p => p.cmd), ['hold', 'hold']); assert.ok(q.squads[t].every(S => !S.n || S.order === 'hold')); }
    assert.ok(apply(c, 1, 0, { a: 'order', c: 'advance', sec: 2.5 })); go(c, 1.5); assert.ok(on(c).every(x => x === 'advance'), String(on(c)));
    const [z, v] = trials(w, 1, 0, [{ a: 'base' }, { a: 'order', c: 'advance', sec: 9 }], 270, 5); assert.ok(Math.abs(v.v + AHEAD.gain - z.v) > 1e-6, '전진이 그냥 두는 것과 똑같음');
    r.brain[0] = null; const k = copy(copy(restore(snapshot(r)), 1), 2), h = k.brain[0].cap; assert.equal(h.level, 1); assert.deepEqual(h.caps.map(p => p.cmd), ['hold', 'hold']);
  });
  test('일꾼이 다시 베낀 판은 씨앗만 돌려주면 진짜와 똑같이 흐른다: 땅마다, 화공이 번지는 동안에도, 두고 있던 수도 그대로 이어진다', () => {
    for (const [land, tactic, sec, lv] of [['plain', 'hwagong', 1.5, 10], ['hill', 'yeonno', 2, 1], ['forest', null, 14, 20], ['bridge', null, 24, 10], ['street', null, 20, 30]]) {
      const x = new Battle({ seed: 5, kind: land === 'street' ? 'siege' : 'field', zones: Array.from({ length: 5 }, () => ({ terrain: land, up: land === 'hill' ? 0 : null })), attacker: 0, wall: 0, per: 2, difficulty: 2, cap: 7, sides: [side(['guanyu', 'zhangfei'], lv, 'liu'), side(['xuchu', 'zhangliao'], lv, 'cao', { tactic })] });
      for (const t of [0, 1]) if (!x.picks[t]) x.choose(t, 0, 1); const r = x.begin(); go(r, sec); assert.equal(!!r.brain[1].trick, !!tactic); apply(r, 1, 0, { a: 'stance', v: 'front', sec: 5 }); apply(r, 1, 1, tactic ? { a: 'quiet', sec: 4 } : { a: 'go', c: { t: 'attack', o: 0 }, sec: 4 });
      const c = copy(restore(snapshot(r)), 1); assert.notEqual(c.seed, r.seed); c.seed = r.seed; go(r, 5); go(c, 5); assert.equal(hash(c), hash(r), land + (tactic ? ' ' + tactic : ''));
    }
  });
  test('답을 받아 두면서도 싸움은 끝까지 흐른다', async () => {
    const { r } = fight(['guanyu', 'zhangfei'], ['xuchu', 'zhangliao'], { lv: 1, seed: 5, difficulty: 2 }), got = [], m = new Mind(r, 1, { level: 2, log: x => got.push(x) }); assert.ok(!m.off, String(m.err || ''));
    while (!r.over && r.tick < 1500) { for (let i = 0; i < 3 && !r.over; i++) r.step(); m.step(); await new Promise(ok => setTimeout(ok, 12)); r.ev.length = 0; } m.stop(); assert.ok(got.length > 5, `답이 ${got.length}번뿐`); assert.ok(got.some(x => x.act.a !== 'base'));
  });
  test('사람이 몰고 있는 장수에게는 손대지 않고, 화면에 알리지도 않는다', async () => {
    const { r } = fight(['guanyu', 'zhangfei'], ['xuchu', 'zhangliao'], { lv: 1, seed: 5 }), got = [], told = [], m = new Mind(r, 0, { mate: () => ({ cast: true }), log: x => got.push(x) }); assert.ok(!m.off, String(m.err || ''));
    while (!r.over && r.tick < 900) { if (r.tick % 60 === 0) r.command(0, { t: 'move', x: r.off[0][0].x + 4, z: 0 }, 0); for (let i = 0; i < 3 && !r.over; i++) r.step(); m.step(); await new Promise(ok => setTimeout(ok, 12)); told.push(...r.ev.filter(e => e.t === 'mind')); r.ev.length = 0; if (r.off[0][0].out) break; }
    m.stop(); assert.ok(got.length > 2, `답이 ${got.length}번뿐`); assert.ok(got.every(x => x.k === 1), '몰고 있는 장수도 셈함'); assert.equal(told.length, 0);
  });
  test('쉬움에서는 앞을 내다보지 않는다', () => { const { r } = fight(['guanyu', 'zhangfei'], ['xuchu', 'zhangliao']); assert.equal(MIND[0], null); assert.ok(new Mind(r, 1, { level: 0 }).off); });
});

test('같은 장수와 병사면 내다보는 머리가 더 자주 이긴다', () => {
  // 편을 바꿔 가며 여섯 판. 값싸게 보려고 낮은 레벨에서 짧게 내다본다
  let win = 0; for (let i = 0; i < 6; i++) { const t = i & 1, { b, r } = fight(['guanyu', 'caoren'], ['guanyu', 'caoren'], { seed: 60 + (i >> 1), lv: 1 }); r.brain[t] = new Ahead(b, t, 2, { every: 60, far: 75, plan: 240, planFar: 180, planGain: .02 }); while (!r.over) { r.step(); r.ev.length = 0; } if (r.over.winner === t) win++; } assert.ok(win >= 4, `여섯 판에 ${win}판`);
});
