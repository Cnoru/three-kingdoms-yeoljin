// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 짠 진이 전장에서 그대로 지켜지는지의 시험(plan.test.mjs는 화면이 쓰는 셈만 본다). 이것만: node --test game/test/plan2.test.mjs
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/battle/battle.js';
import { Round } from '../src/battle/round.js';
import { K, SHAPE, MASTER, TYPE } from '../src/battle/const.js';
import { STYLES, KINDS, seatAll, zoneOf, blockOf, kindsOf, cleanPlan } from '../src/battle/plan.js';
import { styleFor, mixOf } from '../src/battle/choose.js';
import { autoArts, menAt } from '../src/data/growth.js';
import { kitOf } from '../src/data/kits.js';
import { OFFICER } from '../src/data/officers.js';

const LANDS = ['plain', 'hill', 'ford', 'forest', 'bridge', 'gate', 'street'], ID = { sword: 'caoren', spear: 'zhangren', bow: 'taishici' };
const off = (troop, lv = 10, o = {}) => { const b = OFFICER[o.id || ID[troop] || 'zhangren']; return { id: b.id, name: b.name, str: 82, lead: 80, int: 65, troop, weapon: b.weapon, habit: null, lv, skills: kitOf(b.id).skills, arts: autoArts(b.id, lv), hp: 200, hpMax: 200, mp: 100, items: [], target: null, ...o }; };
const team = (kinds, plan, lv = 10, o = {}) => ({ faction: 'liu', officers: kinds.map(k => off(k, lv, o)), troops: kinds.map(() => o.men ?? menAt(lv)), plan, tactic: null, wit: 60, level: 1 });
const fight = (a, b, { land = 'plain', up = null, seed = 7, mine = true, difficulty = 1, men } = {}) => new Battle({ seed, kind: land === 'gate' ? 'siege' : 'field', zones: Array.from({ length: 5 }, () => ({ terrain: land, up })), attacker: 0, wall: 0, per: 2, difficulty, sides: [{ ...a, mine, human: mine }, { ...b, faction: 'cao' }] });
const begin = b => { for (const t of [0, 1]) b.choose(t, 0, 1); return b.begin(); };
const go = (r, sec, f) => { const end = r.tick + Math.round(sec * 30); while (r.tick < end && !r.over) { r.step(); f?.(r); r.ev.length = 0; } return r; };
const quiet = r => { r.brain[0] = r.brain[1] = null; return r; };
// 손으로 짠 진: 앞에 shape로 선 두 부대, 뒤에 궁병 두 부대. 말 탄 부대는 쐐기
const hand = (shape, o = {}) => { const s = (f, l, more) => ({ f, l, kind: null, row: 0, gap: 1, shape: 'rows', ...more }), L = { off: null, seats: [s(0, -9, { shape, ...o }), s(0, 9, { shape, ...o }), s(-20, -9, { kind: 'bow' }), s(-20, 9, { kind: 'bow' }), s(-36, -9, { shape: 'wedge' }), s(-36, 9, { shape: 'wedge' }), null, null] }; return { lanes: [L, L, L] }; };
const menOf = S => S.files.flat(), live = (r, t) => r.squads[t].filter(S => S.n > 0 && !S.guest);

describe('짠 진 그대로', () => {
  test('어느 땅에서 어떤 모양으로 짜도 한 사람 한 사람이 그 자리에서 시작한다', () => {
    for (const land of LANDS) for (const st of [...Object.keys(STYLES), 'hand']) for (const lv of [1, 20, 30]) {
      const plan = st === 'hand' ? hand('ring') : { style: st }, b = fight(team(['sword', 'bow'], plan, lv), team(['spear', 'spear'], plan, lv), { land, up: land === 'hill' ? 0 : null }), r = begin(b);
      for (const t of [0, 1]) {
        const R = r.sides[t], dir = t ? -1 : 1, who = R.officers.map((o, k) => ({ id: o.id, troop: o.troop, men: R.troops[k], post: o.post })), P = seatAll(R.plan, who, zoneOf(land, land === 'gate' && t === 1)), why = `${land} ${st} ${lv} ${t}`; assert.equal(live(r, t).length, P.squads.length, why);
        P.squads.forEach((q, i) => {
          const S = r.squads[t][i]; assert.equal(S.F, q.F, why); assert.equal(S.type, q.type); assert.equal(S.mv === TYPE.CAV, q.ride); assert.equal(menOf(S).length, q.n);
          for (let k = 0; k < q.n; k++) { const id = S.files[q.file[k]][q.rank[k]], d = Math.hypot(r.x[id] + dir * (P.front - q.f) + dir * q.men[k * 2], r.z[id] - q.z - dir * q.men[k * 2 + 1]); assert.ok(Number.isFinite(d) && d < (land === 'forest' || land === 'gate' ? 4 : 1.1), `${why} 부대 ${i} ${d.toFixed(2)}m`); }
        });
        P.offs.forEach((o, k) => { const q = r.off[t][k]; assert.ok(Math.hypot(q.x + dir * (P.front - o.f), q.z - o.z) < .1, why); });
      }
    }
  });

  test('적이 멀 때는 진 전체가 한 몸으로 나아가고, 가까워지면 부대마다 싸운다', () => {
    for (const st of ['base', 'wings', 'wedge', 'deep']) for (const lv of [1, 10, 30]) {
      const r = quiet(begin(fight(team(['sword', 'spear'], { style: st }, lv), team(['spear', 'sword'], { style: 'base' }, lv)))); r.order(0, 'advance'); let mx = 0, mz = 0, end = 0;
      go(r, 26, () => { if (end) return; if (!r.apart[0]) { end = r.tick / 30; return; } if (r.tick < 60) return; const L = live(r, 0), at = L.map(S => S.ax * S.dir - S.hf), a = at.reduce((x, y) => x + y, 0) / at.length; L.forEach((S, i) => { mx = Math.max(mx, Math.abs(at[i] - a)); mz = Math.max(mz, Math.abs(S.az - S.hz)); }); });
      assert.ok(mx < 5.5 && mz < 1, `${st} ${lv} 앞뒤 ${mx.toFixed(1)}m 옆 ${mz.toFixed(1)}m`); assert.ok(end > 10 && end < 23, `${st} ${lv} ${end}초에 풀림`); go(r, 12); assert.ok(live(r, 0).some(S => S.engF > 0 || S.lost > 0) || r.men(1) < r.men0[1], `${st} ${lv} 싸우지 않음`);
    }
  });

  test('뒤에 세운 궁병은 닿는 데서 멈춰 쏘고, 앞의 부대는 기다리지 않고 나아간다', () => {
    const r = quiet(begin(fight(team(['sword', 'spear'], { style: 'bows' }, 10), team(['spear', 'sword'], { style: 'base' }, 10)))); r.order(0, 'advance'); let shot = 0; go(r, 18, () => { shot += r.ev.filter(e => e.t === 'volley' || e.t === 'arrows' || e.t === 'shoot').length; });
    const L = live(r, 0), bows = L.filter(S => S.type === TYPE.BOW), rest = L.filter(S => S.type !== TYPE.BOW); assert.equal(bows.length, 4); assert.equal(rest.length, 4); assert.ok(Math.min(...rest.map(S => S.ax)) > Math.max(...bows.map(S => S.ax)) + 15, '앞의 부대가 궁병을 기다림'); assert.ok(r.men(1) < r.men0[1], '화살에 쓰러진 적이 없음');
  });

  test('멈춰 서서 쏘는 궁병 뒤에 세운 말 탄 병사는 궁병이 터 준 길로 지나가 싸운다', () => {
    for (const lv of [20, 30]) {
      const r = quiet(begin(fight(team(['sword', 'spear'], { style: 'bows' }, lv), team(['spear', 'sword'], { style: 'base' }, lv)))); r.order(0, 'advance'); let way = 0, back = 0; go(r, 36, () => { for (const S of live(r, 0)) { way = Math.max(way, S.wayK); if (S.type === TYPE.BOW && r.tick > 480 && !S.near) back = Math.min(back, S.vf); } });
      const L = live(r, 0), bows = L.filter(S => S.type === TYPE.BOW), ride = L.filter(S => S.mv === TYPE.CAV); assert.ok(ride.length >= 4 && bows.length >= 4 && way > .9, `${lv} 길 ${way}`); const f = Math.max(...bows.map(S => S.ax)); assert.ok(ride.every(S => S.ax > f), `${lv} 막혀 있음: ${ride.map(S => S.ax.toFixed(0))} / 궁병 ${f.toFixed(0)}`); assert.ok(back > -2.4, `궁병이 ${back.toFixed(1)}m/s로 밀려남`);
    }
  });

  test('둥글게 선 부대는 버티는 동안 원을 지키고 저마다 바깥을 본다. 돌격하면 네모로 선다', () => {
    const r = quiet(begin(fight(team(['spear', 'spear'], hand('ring'), 10), team(['spear', 'sword'], { style: 'base' }, 10)))); r.order(0, 'hold'); r.order(1, 'hold'); go(r, 4); const rings = r.squads[0].filter(S => S.shape === 2); assert.equal(rings.length, 4);
    for (const S of rings) { const cx = S.ax - S.ux * S.R, cz = S.az - S.uz * S.R; let n = 0; for (const i of menOf(S)) { const d = Math.hypot(r.x[i] - cx, r.z[i] - cz); assert.ok(d < S.R + 1.2, `${d.toFixed(1)}m`); if (r.spO[i] && (r.x[i] - cx) * r.fx[i] + (r.z[i] - cz) * r.fz[i] > 0) n++; } assert.ok(n >= menOf(S).filter(i => r.spO[i]).length * .9, '바깥을 보지 않음'); }
    r.order(1, 'charge'); go(r, 14); const K0 = rings.filter(S => S.n > 6); assert.ok(K0.length > 0 && K0.every(S => S.shape === 2), '맞붙자 원이 풀림'); r.order(0, 'charge'); go(r, 2); assert.ok(rings.every(S => S.shape === 0 || S.n < 4), '돌격해도 원을 풀지 않음'); for (const S of r.sqs) for (const [f, L] of S.files.entries()) L.forEach((i, k) => { assert.equal(r.file[i], f); assert.equal(r.rank[i], k); });
  });

  test('쐐기는 맨 앞사람부터 부딪히고, 맞붙으면 풀렸다가, 조용해지면 다시 쐐기로 선다', () => {
    const r = quiet(begin(fight(team(['spear', 'spear'], hand('wedge'), 10), team(['spear', 'sword'], { style: 'base' }, 1)))); r.order(0, 'charge'); r.order(1, 'hold'); const W = r.squads[0].filter(S => S.shape === 1 && S.mv !== TYPE.CAV); assert.equal(W.length, 4); go(r, 5);
    for (const S of W) { const M = menOf(S).map(i => [(r.x[i] - S.ax) * S.dir, r.z[i] - S.az]).sort((a, b) => b[0] - a[0]), wide = L => Math.max(...L.map(m => Math.abs(m[1]))); assert.ok(wide(M.slice(0, 4)) < wide(M.slice(-8)), '앞이 뾰족하지 않음'); }
    go(r, 19); assert.ok(W.some(S => S.shape === 0), '맞붙어도 풀리지 않음'); r.order(0, 'retreat'); go(r, 14); r.order(0, 'hold'); go(r, 16); const Q = W.filter(S => S.n > 15 && !S.near && S.gap > 30); for (const S of Q) assert.equal(S.shape, 1, '다시 쐐기로 서지 않음');
  });

  test('병종과 대열과 간격과 익힌 진법이 부대의 힘에 그대로 든다', () => {
    const one = (o, form) => { const r = begin(fight(team(['spear', 'spear'], o, 10, form ? { form } : {}), team(['spear', 'sword'], { style: 'base' }, 10))); return r.squads[0][0].q; }, base = one(hand('rows')), near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ${b}`);
    near(one(hand('rows', { kind: 'sword' })).atk, base.atk * K.second); near(one(hand('wedge')).charge, base.charge * SHAPE.wedge.charge); near(one(hand('ring')).side, base.side * SHAPE.ring.side); near(one(hand('ring')).pace, SHAPE.ring.pace);
    for (const [form, shape] of [['wonjin', 'ring'], ['bongsi', 'wedge']]) { const [want, gift] = MASTER[form]; assert.equal(want, shape); const a = one(hand(shape)), b = one(hand(shape), form); for (const k in gift) near(b[k], a[k] * gift[k]); const c = one(hand('rows'), form); near(c.atk, base.atk); near(c.def, base.def); } near(one(hand('rows'), 'guhaeng').flank, base.flank * MASTER.guhaeng[1].flank);
  });

  test('한 장수의 병사가 100명을 넘으면 넘는 만큼 말을 탄다. 실험장의 말 탄 병사는 모두 말을 탄 창병이다', () => {
    const r = begin(fight(team(['sword', 'bow'], { style: 'base' }, 20), team(['spear', 'spear'], { style: 'base' }, 20))), L = live(r, 0); assert.equal(L.filter(S => S.mv === TYPE.CAV).reduce((n, S) => n + S.n, 0), 2 * (menAt(20) - 100)); for (const S of L) assert.ok(S.type !== TYPE.CAV);
    const q = new Round({ seed: 3, zone: { terrain: 'plain' }, sides: [{ officers: [off('cav')], troops: [90], plan: { style: 'base' }, spirit: 0, edge: 0 }, { officers: [off('spear')], troops: [90], plan: { style: 'base' }, spirit: 0, edge: 0 }] }); assert.ok(q.squads[0].every(S => S.mv === TYPE.CAV && S.type === TYPE.SPEAR)); assert.equal(q.squads[0].reduce((n, S) => n + S.n, 0), 90);
  });

  test('진은 판과 판 사이에서만 바뀌고, 컴퓨터는 첫 판에 정해진 진으로, 그 뒤에는 판마다 스스로 고른 진으로 선다', () => {
    const b = fight(team(['sword', 'spear'], { style: 'base' }, 10), team(['spear', 'sword'], { style: 'wedge' }, 10)); assert.equal(b.setPlan(0, null), false); assert.equal(b.setPlan(0, { style: 'wings' }), true); assert.deepEqual(b.planOf(0), { style: 'wings' }); assert.deepEqual(b.planOf(1), { style: 'wedge' }); let r = begin(b); assert.equal(b.setPlan(0, { style: 'line' }), false); assert.deepEqual(b.shown, [{ style: 'wings' }, { style: 'wedge' }]);
    const seen = new Set(); for (let i = 0; i < 6 && !b.result; i++) { while (!r.over) { r.step(); r.ev.length = 0; } b.settle?.(); b.finish?.(); if (b.phase !== 'pick') break; for (const t of [0, 1]) if (!b.picks[t] && b.turn() === t) { if (t) b.autoChoose(t); else { const o = b.options ? b.options(t) : null; b.autoChoose(t); void o; } } const P = b.planOf(1); if (P) { seen.add(P.style); assert.ok(STYLES[P.style]); } r = b.begin(); if (!r) break; if (P) assert.deepEqual(b.shown[1], P, '고르는 화면이 물은 것과 다른 진으로 섬'); }
    const c = Battle.load(b.save()); assert.deepEqual(c.shown, b.shown); assert.deepEqual(c.sides[0].plan, b.sides[0].plan);
  });

  test('예전 저장의 진형과 둘째 병종과 기병은 두 겹과 그 장수의 병종으로 읽는다', () => {
    const b = fight(team(['sword', 'spear'], { style: 'base' }, 10), team(['spear', 'sword'], null, 10)), j = b.save(); delete j.shown; j.sides.forEach((s, t) => { delete s.plan; s.formation = 'hakik'; s.plain = 'bangjin'; s.officers[0].troop = 'cav'; s.officers[0].second = 'bow'; if (t) s.officers[1].second = 'sword'; });
    const c = Battle.load(j); assert.deepEqual(c.sides[0].plan, { style: 'base' }); assert.equal(c.sides[1].plan, null); for (const s of c.sides) { assert.equal(s.formation, undefined); assert.equal(s.plain, undefined); for (const o of s.officers) { assert.ok(KINDS.includes(o.troop)); assert.equal(o.second, undefined); } } const r = begin(c); go(r, 3); assert.ok(r.men(0) > 0);
  });

  test('컴퓨터가 고르는 모양: 땅과 솜씨에 맞고, 병종의 몫은 짠 진에서 센다', () => {
    const me = [{ id: 'caoren', troop: 'sword', men: 100 }, { id: 'zhangren', troop: 'spear', men: 100 }], foe = me, tally = o => { const n = {}; for (let i = 0; i < 400; i++) { const s = styleFor({ me, foe, seed: i * 17 + 1, ...o }).style; assert.ok(STYLES[s]); n[s] = (n[s] || 0) + 1; } return n; };
    assert.ok(tally({ level: 0 }).base > 240); for (const land of ['bridge', 'street']) { const n = tally({ level: 2, land }); assert.ok((n.deep || 0) > (n.wings || 0) + (n.line || 0) + 40, JSON.stringify(n)); } assert.ok(tally({ level: 2, last: { style: 'line' } }).wedge > tally({ level: 2 }).wedge * 1.15); for (const land of LANDS) tally({ land, level: 1 });
    assert.deepEqual(kindsOf({ style: 'base' }, me), [[['sword', 1]], [['spear', 1]]]); const m = kindsOf(hand('rows'), me)[0]; assert.deepEqual(m.map(x => x[0]), ['sword', 'bow']); assert.ok(Math.abs(m[0][1] - .5) < .02); assert.deepEqual(mixOf(me[0], null), [['sword', 1]]); assert.ok(Math.abs(mixOf(me[0], hand('rows'), 100).reduce((n, x) => n + x[1], 0) - 1) < 1e-9);
    const p = cleanPlan({ lanes: [{ off: null, seats: [{ f: -900, l: 999, kind: 'cav', row: 99, gap: 7, shape: 'star' }] }] }); if (p?.lanes) { const s = p.lanes[0].seats[0]; assert.equal(s.kind, null); assert.ok(s.f >= -220 && s.row <= 40 && s.gap === 1 && s.shape === 'rows'); }
  });
});
