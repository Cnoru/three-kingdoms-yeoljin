// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 둘째 단계에서 더한 전투 규칙의 시험: 부대마다 다른 병종, 장수의 자리(앞뒤), 알리고 쓰는 R과 흩어지기, 돌격에 묶인 병사, 십면매복과 이간계, 결과와 저장.
//   node --test game/test/battle2.test.mjs        (1분쯤)
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/battle/battle.js';
import { Round } from '../src/battle/round.js';
import { Commander } from '../src/battle/ai.js';
import { best, thrift } from '../src/battle/brain.js';
import { SCANT, strikes } from '../src/battle/sense.js';
import { options, refit } from '../src/battle/ahead.js';
import { HARD, K, ST, TYPE } from '../src/battle/const.js';
import { TELL, WIND, lasts, told } from '../src/battle/cast.js';
import { OFF, heeds } from '../src/battle/officers.js';
import { runBattle, runLab } from '../src/battle/auto.js';
import { mixOf, chance } from '../src/battle/choose.js';
import { reasons } from '../src/battle/why.js';
import { KITS, kitOf, postOf, postFor } from '../src/data/kits.js';
import { SKILLS, SLOT, TACTICS } from '../src/data/skills.js';
import { STYLES, seatAll, zoneOf } from '../src/battle/plan.js';
import { OFFICERS, OFFICER } from '../src/data/officers.js';
import { ITEMS } from '../src/data/world.js';

const FORMS = Object.keys(STYLES), KINDS = ['sword', 'spear', 'bow'], TY = { sword: TYPE.SWORD, spear: TYPE.SPEAR, bow: TYPE.BOW };
// 앞의 두 부대는 제 병종, 뒤의 두 부대는 back 병종인 손으로 짠 진
const hand = back => { const s = (f, l, kind = null) => ({ f, l, kind, row: 0, gap: 1, shape: 'rows' }), L = { off: null, seats: [s(0, -9), s(0, 9), s(-20, -9, back), s(-20, 9, back), null, null, null, null] }; return { lanes: [L, L, L] }; };
const off = (id, x = {}) => { const o = OFFICER[id]; return { id, name: o.name, str: o.str, lead: o.lead, int: o.int, troop: o.troop, habit: o.habit, lv: 25, hpMax: 260, hp: 260, mp: 100, skills: [...kitOf(id).skills], arts: [2, 2, 2, 1], items: [], ...x }; };
const war = (a, b, o = {}) => { const S = (L, human, plan, tactic) => ({ faction: human ? 'liu' : 'cao', human, mine: human, officers: L, troops: L.map(() => o.n || 100), plan, tactic }), P = v => (typeof v === 'string' ? { style: v } : v || { style: 'base' }); return new Battle({ seed: o.seed ?? 7, per: o.per ?? 1, zones: Array.from({ length: 5 }, () => ({ terrain: o.land || 'plain' })), difficulty: o.diff ?? 1, sides: [S(a, true, P(o.plan), o.t0), S(b, false, P(o.plan1), o.t1)] }); };
const enter = B => { while (B.turn() !== null) B.autoChoose(B.turn()); return B.begin(); };
const run = (r, n) => { const E = []; for (let i = 0; i < n && !r.over; i++) { r.step(); E.push(...r.ev.splice(0)); } return E; };
const live = (r, t, f = () => true) => { const L = []; for (let i = 0; i < r.n; i++) if (r.team[i] === t && r.hp[i] > 0 && f(i)) L.push(i); return L; };
// 두 편이 멀리 선 들판의 한 판. 머리(brain)가 없어 시킨 것만 한다
const quiet = (a, b, o = {}) => { const r = enter(war(a, b, o)); r.brain = [null, null]; r.ev.length = 0; return r; };
const place = (o, x, z) => { o.x = o.px = o.x2 = x; o.z = o.pz = o.z2 = z; o.vx = o.vz = 0; };
const ripe = o => { o.fill.fill(1); o.spent.fill(0); o.mp = o.mpMax; o.ult = false; };
// 싸우지 않고 판을 끝낸다: 판의 끝만 적어 넣고 결과를 받는다
const done = (B, w = 0) => { const r = enter(B); run(r, 5); r.over = { winner: w, how: 'fall', left: [r.men(0), r.men(1)], hp: [100, 100], sec: 1 }; B.finish(); return B; };

describe('부대마다 다른 병종', () => {
  test('병사들이 짠 진의 병종대로 서고, 100명이 넘는 병사는 말을 탄다. 병사의 수는 그대로다', () => {
    for (const plan of [...FORMS.map(style => ({ style })), hand('bow'), hand('spear'), hand('sword')]) for (const troop of KINDS) for (const n of [55, 150, 200]) {
      const r = quiet([off('guanyu', { troop })], [off('caoren')], { n, plan }), P = seatAll(plan, [{ id: 'guanyu', troop, men: n, post: r.sides[0].officers[0].post }], zoneOf('plain', false)), S = r.squads[0].filter(q => q.n > 0), at = `${plan.style || '손'} ${troop} ${n}`;
      assert.equal(live(r, 0).length, n, at); assert.equal(live(r, 0, i => r.ride[i]).length, Math.max(0, n - 100), at); assert.equal(S.length, P.squads.length, at); for (const q of S) for (const i of q.files.flat()) assert.equal(r.type[i], TY[P.squads[q.i].kind], `${at} ${q.i}번 부대`);
    }
  });
  test('다른 병종을 맡은 부대의 칼과 화살은 제 병종보다 조금 약하다', () => {
    const q = quiet([off('guanyu', { troop: 'sword' })], [off('caoren')], { plan: hand('bow') }).squads[0], S = quiet([off('guanyu', { troop: 'bow' })], [off('caoren')], { plan: hand(null) }).squads[0], B = q.filter(Q => Q.type === TYPE.BOW), W = q.filter(Q => Q.type === TYPE.SWORD); assert.ok(K.second < 1 && K.second > .8); assert.equal(B.length, 2); assert.equal(W.length, 2);
    for (const Q of B) assert.ok(Q.q.bow < S[0].q.bow && Q.q.bow > S[0].q.bow * .8, `${Q.q.bow} / ${S[0].q.bow}`);
  });
  test('나설 장수를 고르는 셈이 짠 진의 병종까지 본다', () => {
    const p = (plan, foe) => { const B = war([off('guanyu', { troop: 'sword' })], [off('caoren', { troop: foe })], { plan }); return chance(B, 0, B.choices(0)[0], B.choices(1)[0]); }; assert.ok(p(hand('bow'), 'spear') > p(hand(null), 'spear'), '창병에게는 활을 섞는 편이 낫다'); assert.ok(p(hand('bow'), 'sword') < p(hand(null), 'sword'));
    const m = mixOf({ id: 'guanyu', troop: 'sword' }, hand('bow'), 100); assert.deepEqual(m.map(x => x[0]), ['sword', 'bow']); assert.ok(Math.abs(m.reduce((n, x) => n + x[1], 0) - 1) < 1e-9);
  });
});

describe('장수의 자리', () => {
  test('처음 자리는 갈래와 버릇을 따르고, 사람이 고른 것은 그대로 둔다', () => {
    for (const o of OFFICERS) assert.ok(['front', 'rear'].includes(postOf(o.id)), o.id); assert.equal(postOf('guanyu'), 'front'); assert.equal(postOf('zhugeliang'), 'rear'); assert.equal(postOf('xiahouyuan'), 'rear');
    for (const post of ['front', 'rear']) for (const mine of [true, false]) assert.equal(postFor(off('guanyu', { post }), mine), post); assert.equal(postFor(off('zhugeliang', { target: 'caocao' }), false), 'front');
    // 컴퓨터의 장수는 활과 꾀가 뒤에, 힘센 장수가 앞에 선다. 처음 능력으로 가리므로 레벨이 올라도 자리가 바뀌지 않는다
    const foe = id => postFor(off(id), false, OFFICERS.find(o => o.id === id)), at = L => Object.fromEntries(L.map(id => [id, foe(id)])), all = (L, v) => Object.fromEntries(L.map(id => [id, v]));
    assert.deepEqual(at(['guanyu', 'dianwei', 'zhoutai', 'caoren', 'xiahouyuan', 'zhangfei', 'lvbu']), all(['guanyu', 'dianwei', 'zhoutai', 'caoren', 'xiahouyuan', 'zhangfei', 'lvbu'], 'front')); assert.deepEqual(at(['caocao', 'zhugeliang', 'zhouyu', 'simayi', 'huangzhong']), all(['caocao', 'zhugeliang', 'zhouyu', 'simayi', 'huangzhong'], 'rear'));
    for (const o of OFFICERS) assert.equal(postFor({ ...o, int: o.int + 25, str: o.str + 25 }, false, o), postFor(o, false, o), o.id);
  });
  test('앞에 선 장수는 첫 줄보다 앞에, 뒤에 선 장수는 마지막 줄보다 뒤에서 시작한다. 병사가 전장 끝까지 찼으면 그 끝에 서고, 밖으로는 나가지 않는다', () => {
    const full = [];
    for (const form of FORMS) for (const troop of KINDS) for (const land of ['plain', 'hill', 'ford', 'bridge', 'forest']) for (const post of ['front', 'rear']) for (const n of [60, 200]) {
      const r = quiet([off('guanyu', { troop, post })], [off('zhangliao', { troop, post })], { plan: form, plan1: form, land, n }); for (const t of [0, 1]) { const o = r.off[t][0], f = live(r, t).map(i => r.x[i] * o.dir), x = o.x * o.dir, at = `${form} ${troop} ${land} ${post} ${n}`; if (post === 'front' && !r.ground.river) assert.ok(x > Math.max(...f), at); if (post === 'rear') { const edge = x <= -(r.ground.xmax - 2.01); if (edge) full.push(at); else assert.ok(x < Math.min(...f), at); assert.ok(x < Math.max(...f) - 8, at); } assert.ok(o.x > r.ground.xmin && o.x < r.ground.xmax, at); }
    } assert.ok(full.every(at => / 200$/.test(at)) && full.length < 60, [...new Set(full)].join(' | '));
  });
  test('자리는 판과 판 사이에만 바꾼다', () => { const B = war([off('guanyu')], [off('caoren')]); assert.ok(B.setPost(0, 0, 'rear')); assert.equal(B.sides[0].officers[0].post, 'rear'); assert.equal(B.setPost(0, 0, 'middle'), false); assert.equal(B.setPost(0, 5, 'rear'), false); enter(B); assert.equal(B.setPost(0, 0, 'front'), false); });
  test('뒤에 선 적장은 앞줄에서 멀리 머물고, 곧장 쫓아가도 앞에 선 적장보다 늦게 칼이 닿는다', t => {
    // 우리 장수는 사람처럼 적장만 쫓는다. 스스로 싸우는 판은 만나는 때가 들쭉날쭉해서 판 수를 늘려 dev/post.mjs로 잰다
    const mid = L => [...L].sort((a, b) => a - b)[L.length >> 1], PAIR = [['zhangfei', 'caoren'], ['guanyu', 'zhangliao'], ['zhaoyun', 'xiahoudun']], back = post => {
      let d = 0, n = 0; const met = []; for (let s = 0; s < 15; s++) {
        const [me, foe] = PAIR[s % 3], r = enter(war([off(me)], [off(foe, { post })], { seed: 40 + s * 3, n: 120, plan1: FORMS[s % FORMS.length] })), q = r.off[0][0], o = r.off[1][0]; r.brain[0] = new Commander(null, 0, 1); let m = null;
        while (!r.over && r.tick < 30 * 40 && m === null) { if (r.tick >= 40 && r.tick % 15 === 0 && !q.out && !o.out) r.command(0, { t: 'attack', o: 0 }, 0); r.step(); r.ev.length = 0; const F = Math.max(-1e9, ...r.squads[1].filter(S => S.n > 0 && !S.exit).map(S => S.ax * o.dir)); if (!o.out && o.flight < 0 && F > -1e8) { d += F - o.x * o.dir; n++; } if (o.from[1] > 0 && Math.hypot(o.x - q.x, o.z - q.z) < 8) m = r.tick / 30; } met.push(m ?? 40);
      } return [d / n, mid(met)];
    };
    const [f, a] = back('front'), [b, c] = back('rear'); t.diagnostic(`앞줄보다 뒤로 앞 ${f.toFixed(1)}m 뒤 ${b.toFixed(1)}m, 칼이 처음 닿은 때 앞 ${a.toFixed(1)}초 뒤 ${c.toFixed(1)}초(가운데 값, 15판씩)`); assert.ok(b > 8 && b > f + 5, `${f} ${b}`); assert.ok(c > a + 3, `${a} ${c}`);
  });
});

describe('알리고 쓰는 R', () => {
  const OWN = Object.values(KITS).map(k => k.skills[3]).filter((id, i, L) => L.indexOf(id) === i), holder = id => Object.keys(OFFICER).find(q => kitOf(q).skills[3] === id);
  test('곳을 때리는 R은 모두 알린다. 적의 것은 2.1초(강화 2.3초), 우리 것은 0.6초이고, 떨어지기 전에는 아무도 다치지 않는다', () => {
    let n = 0; for (const id of OWN) for (const stage of [1, 2]) for (const t of [0, 1]) {
      const A = off(holder(id), { arts: [2, 2, 2, stage] }), B = off('caoren'), r = quiet(t ? [B] : [A], t ? [A] : [B], { n: 100 }), o = r.off[t][0], q = r.off[1 - t][0]; place(o, 0, 0); place(q, o.dir * 9, 3); for (const i of live(r, 1 - t)) { r.x[i] = r.nx[i] = r.px[i] = o.dir * (4 + (i % 10) * 1.1); r.z[i] = r.nz[i] = r.pz[i] = -6 + (i % 13); } r.brain = [null, null]; run(r, 2); ripe(o); place(o, 0, 0); r.ev.length = 0;
      assert.ok(r.cast(t, 3, o.dir * 9, 0, 0), `${id} ${stage} ${t}`); const w = o.warn, tell = told(o.sk[3], 3), T = r.tick; assert.equal(!!w, tell, id); if (!w) { assert.ok(['indeok', 'hochi'].includes(id), id); continue; } n++;
      const long = (t ? TELL.foe : TELL.mine)[stage - 1]; assert.equal(w.t1 - w.t0, long, id); assert.deepEqual([TELL.foe, TELL.mine], [[63, 69], [18, 18]]); assert.ok(r.ev.some(e => e.t === 'warn' && e.t1 === w.t1) && !r.ev.some(e => e.t === 'cast')); r.ev.length = 0;
      let cast = null; const log = r.skillLog.length; while (r.tick < w.t1 - 1) { r.step(); for (const e of r.ev) if (e.t === 'cast' && e.team === t) cast = r.tick; assert.ok(!r.ev.some(e => (e.t === 'hit' || e.t === 'fell') && e.skill === id), `${id}: 너무 일찍 맞음`); r.ev.length = 0; assert.equal(o.warn, w, '알림은 하나의 물건이다'); assert.ok(Math.hypot(o.vx, o.vz) < .01, '알리는 장수는 서 있다'); }
      assert.ok(cast !== null && Math.abs(cast - (w.t1 - WIND)) <= 1, `${id} 던지는 동작 ${cast - T}`); run(r, 3); assert.equal(o.warn, null); assert.equal(o.ult, true); assert.ok(r.skillLog.length >= log);
    } assert.ok(n >= 90, String(n));
  });
  test('Q W E는 알리지 않고 바로 나간다', () => { for (const id of ['guanyu', 'zhugeliang', 'zhangliao']) for (const t of [0, 1]) { const r = quiet(t ? [off('caoren')] : [off(id)], t ? [off(id)] : [off('caoren')]), o = r.off[t][0], q = r.off[1 - t][0]; for (let i = 0; i < 3; i++) { place(o, 0, 0); place(q, o.dir * 5, 0); ripe(o); o.castT = -1; r.ev.length = 0; if (!r.cast(t, i, q.x, q.z, 0)) continue; assert.equal(o.warn, null); assert.ok(r.ev.some(e => e.t === 'cast')); r.magic.undo(o); } } });
  test('알리는 동안 붙잡히면 끊기고, 쓰지 않은 것으로 치되 10초 뒤에 다시 쓸 수 있다', () => {
    const r = quiet([off('caoren')], [off('guanyu')]), o = r.off[1][0]; place(o, 20, 0); ripe(o); assert.ok(r.cast(1, 3, 0, 0, 0)); run(r, 10); const men = r.men(0); r.magic.halt(o); const E = run(r, 2); assert.equal(o.warn, null); assert.equal(o.ult, false); assert.ok(E.some(e => e.t === 'warnoff' && e.team === 1)); const s = o.slot(3); assert.equal(s.lack, 'cool'); assert.ok(Math.abs(s.left - TELL.again) < .2, String(s.left)); run(r, 60); assert.equal(r.men(0), men); run(r, 30 * 9); o.mp = 100; assert.ok(o.slot(3).ready); assert.equal(TELL.again, 10);
  });
  test('흩어지면 그 땅에 선 사람만 뛰쳐나오고, 다 지나갈 때까지 밖에 서 있다가 돌아온다', () => {
    const r = quiet([off('caoren')], [off('guanyu')], { n: 100 }), o = r.off[1][0]; run(r, 30); const S = r.squads[0][1]; place(o, S.cx + 22, S.cz); ripe(o); assert.ok(r.cast(1, 3, S.cx, S.cz, 0)); const A = r.magic.signs[0].A, w = o.warn, inn = live(r, 0, i => A.has(r.x[i], r.z[i])), out = live(r, 0, i => !A.has(r.x[i], r.z[i], 3)), at = new Map(out.map(i => [i, [r.x[i], r.z[i]]])); assert.ok(inn.length > 8, String(inn.length));
    run(r, 8); r.order(0, 'scatter'); run(r, 6); assert.ok(inn.filter(i => r.outT[i] > r.tick).length > inn.length * .9); assert.equal(out.filter(i => r.outT[i] > r.tick).length, 0); while (r.tick < w.t1 - 1) run(r, 1); const left = inn.filter(i => A.has(r.x[i], r.z[i])).length; assert.ok(left < inn.length * .5, `${left} / ${inn.length}`);
    run(r, 20); r.order(0, 'close'); run(r, 5); const wait = inn.filter(i => r.hp[i] > 0 && r.outT[i] > r.tick); assert.ok(wait.every(i => !A.has(r.x[i], r.z[i])), '다 지나가기 전에는 돌아가지 않는다'); run(r, 90); assert.equal(live(r, 0, i => r.outT[i] > r.tick).length, 0); assert.ok(!r.squads[0].some(Q => Q.n && Q.mod === 'scatter')); assert.equal([...at].filter(([i, [x, z]]) => Math.hypot(r.x[i] - x, r.z[i] - z) > 12).length, 0);
  });
  test('뛰쳐나온 병사는 새 명령을 받으면 곧바로 그 명령을 듣는다', () => { const r = quiet([off('caoren')], [off('guanyu')]), o = r.off[1][0]; run(r, 30); const S = r.squads[0][1]; place(o, S.cx + 22, S.cz); ripe(o); r.cast(1, 3, S.cx, S.cz, 0); r.order(0, 'scatter'); run(r, 6); assert.ok(live(r, 0, i => r.outT[i] > r.tick).length); r.order(0, 'hold'); run(r, 45); assert.equal(live(r, 0, i => r.outT[i] > r.tick).length, 0); });
  test('가운데만 아니면 장수는 어느 R에서도 걸어서 벗어날 수 있다', () => {
    for (const id of OWN) { const h = holder(id), r = quiet([off('caoren')], [off(h, { lv: 30, arts: [2, 2, 2, 2] })]), o = r.off[1][0], q = r.off[0][0]; place(o, 30, 0); ripe(o); if (!told(o.sk[3], 3) || o.sk[3].shape.k === 'stars') continue;      // 별은 넓은 땅에서 적이 몰린 곳만 찾아 떨어진다: 그 땅을 벗어날 것 없이 병사들에게서 떨어지면 된다
      assert.ok(r.cast(1, 3, 6, 0, 0)); const A = r.magic.signs[0].A, sec = (o.warn.t1 - o.warn.t0) / 30, wind = o.sk[3].shape.k === 'gust' ? o.sk[3].shape.v : 0; let far = 0, n = 0;                      // 바람은 앞에서부터 번져 와서, 멀리 선 사람에게는 그만큼 늦게 닿는다
      for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12; for (const f of [.4, .6, .8, .95]) { const x = A.x + Math.cos(a) * A.R * f, z = A.z + Math.sin(a) * A.R * f; if (!A.has(x, z) || Math.abs(z) > 36) continue; n++; let best = 99; for (let b = 0; b < 32; b++) for (let d = .5; d < 40; d += .5) if (!A.has(x + Math.cos(b * Math.PI / 16) * d, z + Math.sin(b * Math.PI / 16) * d)) { best = Math.min(best, d); break; } if (best > OFF.run * (sec - .35 + (wind ? Math.hypot(x - 30, z) / wind : 0))) far++; } } assert.ok(far <= n * .12, `${id}: ${n}곳 가운데 ${far}곳에서 못 벗어남`); assert.ok(q); }
  });
  test('알린 땅 밖에 선 사람은 쓰러지지 않고, 컴퓨터가 위험하다고 보는 동안에 모두 끝난다', () => {
    const MID = new Set(['ring', 'spin', 'orbit', 'quake', 'star', 'dance']); let fell = 0; for (const id of OWN) for (const stage of [1, 2]) {
      const S = (o, n) => ({ officers: [o], troops: [n], plan: { style: 'base' }, tactic: null, ai: null, spirit: 0, edge: 0 }), r = new Round({ seed: 7, zone: { terrain: 'plain' }, sides: [S(off(holder(id), { arts: [2, 2, 2, stage] }), 40), S(off('caoren', { hp: 900, hpMax: 900 }), 200)] }), o = r.off[0][0], s = o.sk[3]; if (!told(s, 3)) continue; r.order(0, 'hold'); r.order(1, 'hold'); run(r, 45);
      const mid = MID.has(s.shape.k), X = Math.min(...r.squads[1].filter(q => q.n > 0).map(q => q.ax)) + (mid ? 8 : -8); place(o, X, 0); place(r.off[1][0], 120, 30); for (const t of [0, 1]) r.command(t, { t: 'stop' }); run(r, 1); ripe(o); const a = r.sense.bestAim(0, 3); assert.ok(a && r.cast(0, 3, a.ax, a.az), id);
      const A = r.magic.signs[0].A, t1 = o.warn.t1, at = new Map(live(r, 1).filter(i => r.st[i] !== ST.GONE).map(i => [i, [r.x[i], r.z[i]]])); let last = 0;
      while (r.tick < t1 + 260) { r.step(); r.ev.length = 0; for (const [i, p] of at) { if (r.hp[i] > 0) { p[0] = r.x[i]; p[1] = r.z[i]; r.haltT[i] = r.tick + 9; r.kx[i] = r.kz[i] = 0; continue; } at.delete(i); if (r.cause[i] !== 3) continue; fell++; last = r.tick - t1; assert.ok(A.has(p[0], p[1], .4), `${id} ${stage}: 알린 땅 밖에서 쓰러짐 (${(last / 30).toFixed(1)}초)`); } o.hp = o.hpMax; o.cd = r.tick + 9; if (mid) place(o, X, 0); }
      assert.ok(last <= lasts(s) + 2, `${id} ${stage}: ${(last / 30).toFixed(1)}초까지 위험한데 ${(lasts(s) / 30).toFixed(1)}초로 봄`);
    } assert.ok(fell > 1500, String(fell));
  });
  test('컴퓨터가 알아차리는 때와 몫은 난이도를 따른다', () => {
    for (const [lv, sec, p] of [[0, .9, .25], [1, .7, .6], [2, .35, .9]]) { let yes = 0; const N = 600; for (let s = 0; s < N; s++) { const r = { seed: s * 7 + 1, tick: 100 + Math.ceil(sec * 30), brain: [null, { level: lv }] }, q = { w: { t0: 100 } }, o = { team: 1, idx: 2 }; if (heeds(r, o, q)) yes++; r.tick -= 2; assert.equal(heeds(r, o, q), false); } assert.ok(Math.abs(yes / N - p) < .06, `${lv}: ${yes / N}`); }
  });
  test('앞을 내다보는 머리가 몰던 장수도 알린 땅으로 들어가지 않고, 그 안에 섰으면 떨어지기 전에 나온다. 사람이 모는 장수는 시킨 대로 한다', () => {
    let seen = 0; for (let seed = 1; seed <= 12; seed++) for (const led of [true, false]) for (const inside of [true, false]) {
      const r = quiet([off('caoren')], [off('guanyu')], { seed }), o = r.off[0][0], e = r.off[1][0]; r.brain[0] = new Commander(null, 0, 2); r.brain[0].think = () => { }; run(r, 30); place(e, 20, 0); place(o, -4, inside ? 2 : -20); ripe(e); assert.ok(r.cast(1, 3, -20, 0)); const w = e.warn, A = r.magic.signs[0].A; assert.equal(A.has(o.x, o.z), inside, '시험의 자리');
      if (!heeds({ tick: w.t1, seed: r.seed, brain: r.brain }, o, r.magic.signs[0])) continue; seen++; r.command(0, { t: 'move', x: 2, z: 1 }, 0, led); while (r.tick < w.t1) { o.hp = o.hpMax; run(r, 1); }
      if (led) assert.ok(!A.has(o.x, o.z), `${seed}: 알린 땅에 서 있어요 (${o.x.toFixed(1)}, ${o.z.toFixed(1)})`); else assert.ok(o.driven && A.has(o.x, o.z), `${seed}: 사람이 모는 장수가 제멋대로 비켜섰어요`);
    } assert.ok(seen > 30, `${seen}번`);
  });
  test('어려움의 적장은 우리 R 앞에서 병사를 흩고, 지나간 뒤에 다시 모은다', () => {
    let told0 = 0, spread = 0, closed = 0; for (let s = 0; s < 12; s++) { const r = quiet([off('guanyu')], [off('caoren')], { seed: 100 + s, diff: 2 }), o = r.off[0][0]; r.brain[1] = new Commander(null, 1, 2); run(r, 40); const S = r.squads[1][1]; place(o, S.cx - 20, S.cz); ripe(o); if (!r.cast(0, 3, S.cx, S.cz, 0)) continue; told0++; const w = o.warn, E = run(r, w.t1 - r.tick + 40); if (E.some(e => e.t === 'order' && e.team === 1 && e.cmd === 'scatter')) { spread++; if (E.some(e => e.t === 'order' && e.team === 1 && e.cmd === 'close')) closed++; } } assert.ok(told0 >= 10); assert.ok(spread >= told0 * .6, `${spread} / ${told0}`); assert.equal(closed, spread);
  });
});

describe('병사가 넉넉히 들어올 때 무장기를 쓰는 컴퓨터', () => {
  // 장수의 앞 7m에 적병 n명을 모아 세우고 나머지는 멀리 둔다
  const herd = (id, n, all = 100, x = {}) => {
    const r = quiet([off(id, x)], [off('caoren')], { n: all }), o = r.off[0][0]; run(r, 5); place(o, -40, 0); place(r.off[1][0], 130, 30); for (const t of [0, 1]) r.command(t, { t: 'stop' });
    live(r, 1).forEach((i, k) => { const near = k < n; r.x[i] = r.nx[i] = r.px[i] = near ? -34 + (k % 6) * 1.1 : 95 + (k % 12) * 1.2; r.z[i] = r.nz[i] = r.pz[i] = near ? -3.3 + Math.floor(k / 6) * 1.2 : -12 + Math.floor(k / 12) * 2; }); run(r, 1); place(o, -40, 0); ripe(o); return { r, o };
  }, WHO = Object.keys(OFFICER).filter((id, i) => kitOf(id) && strikes({ kills: 0, ...SKILLS[kitOf(id).skills[0]], kills: SKILLS[kitOf(id).skills[0]].men ? 9 : 0 }) && SKILLS[kitOf(id).skills[0]].shape.k !== 'foe').filter((id, i, L) => L.findIndex(q => kitOf(q).skills[0] === kitOf(id).skills[0]) === i);
  test('적병이 많이 남았는데 안에 한두 명뿐이면 아무리 오래 기다렸어도 쓰지 않고, 모이면 쓴다', () => {
    assert.ok(WHO.length > 20, String(WHO.length)); for (const id of WHO) {
      for (const n of [1, 2]) { const { r, o } = herd(id, n), b = best(r, o, [-9000, -9000, -9000, -9000], .06); assert.ok(!b || !strikes(o.sk[b.i]) || o.sk[b.i].shape.k === 'foe', `${id}: ${n}명에게 ${b && o.skills[b.i]}`); }
      const { r, o } = herd(id, 60); assert.ok([0, 1, 2, 3].some(i => { const a = r.sense.bestAim(0, i, 0); return a && strikes(o.sk[i]) && !r.sense.scant(o, i, a); }), `${id}: 예순 명이 모였는데도 아까워함`);
    }
  });
  test('앞을 내다보는 머리도 그런 수는 내놓지 않고, 늦게 온 답도 그사이에 흩어졌으면 쓰지 않는다', () => {
    const hits = (r, o) => options(r, 0, 0).filter(a => a.a === 'cast' && strikes(o.sk[a.i]) && o.sk[a.i].shape.k !== 'foe'); for (const id of ['guanyu', 'zhangfei', 'xiahouyuan', 'zhouyu', 'zhangliao', 'xuchu']) {
      const one = herd(id, 1), many = herd(id, 60); assert.equal(hits(one.r, one.o).length, 0, id); const L = hits(many.r, many.o); assert.ok(L.length, id); assert.ok(refit(many.r, 0, 0, L[0]), id); assert.equal(refit(one.r, 0, 0, L[0]), null, id);
    }
  });
  test('몇 명 남지 않았거나 그 한 번에 적장이 쓰러지면 적은 사람에게도 쓴다', () => {
    const few = herd('guanyu', 12, 12), a = few.r.sense.bestAim(0, 0, 0); assert.ok(few.r.men(1) < SCANT.many && !few.r.sense.scant(few.o, 0, a), `${a.m}명`);
    const { r, o } = herd('guanyu', 1), q = r.off[1][0]; place(q, -35, 0); const at = () => { const n = r.sense.expect(o, 0, -34, 0); return { ax: -34, az: 0, n, m: r.sense.hitN, foe: r.sense.foe }; }; assert.ok(at().foe > 0); assert.ok(r.sense.scant(o, 0, at()), '성한 적장 하나로는 아깝다'); q.hp = 1; assert.ok(!r.sense.scant(o, 0, at()), '쓰러질 적장에게는 아끼지 않는다');
  });
  test('기력은 다시 차지 않으므로 싸울 판이 남았고 쓸 횟수가 적을수록 아낀다. 마지막 판에서는 아끼지 않고, R을 쓸 기력은 남겨 둔다', () => {
    const { r, o } = herd('guanyu', 60), at = (mp, more = 2) => { o.mp = mp; o.more = more; return thrift(r, o, 0); }; assert.ok(o.owns(3)); assert.ok(at(45) > .6 && at(45) > at(75) && at(75) >= at(o.mpMax), [45, 75, o.mpMax].map(v => at(v).toFixed(2)).join()); assert.equal(at(45, 0), 0); assert.ok(at(45, .5) < at(45, 2) || at(45, .5) === 1);
    const pick = (mp, more, ult = false) => { ripe(o); o.mp = mp; o.more = more; o.ult = ult; return best(r, o, [r.tick, r.tick, r.tick, r.tick], .06)?.i; }; assert.equal(pick(o.costs[3] + 4, 2), 3, 'R을 쓸 기력으로 약한 것을 쓰지 않는다'); assert.ok(pick(o.costs[3] + 4, 0, true) < 3, 'R을 이미 썼으면 남은 기력을 쓴다');
  });
  test('목책에 막히는 돌진은 그 너머의 적병을 세지 않는다', () => {
    const id = Object.keys(OFFICER).find(q => kitOf(q)?.skills[0] === 'mabal'), { r, o } = herd(id, 40), n = r.sense.expect(o, 0, -30, 0); assert.ok(n > 8, String(n)); const w = r.magic.bars.add({ k: 'wall', team: 1, x: -38, z: 0, dx: -1, dz: 0, W: 40, t0: 0, t1: r.tick + 300 }); assert.equal(r.sense.expect(o, 0, -30, 0), 0); w.t1 = r.tick; assert.equal(r.sense.expect(o, 0, -30, 0), n);
  });
  test('모자라면 떼 쪽으로 몇 걸음 나서서 채운다', () => {
    let went = 0; for (const id of WHO) for (const x of [-52, -58]) { const { r, o } = herd(id, 48); place(o, x, 0); o.turn = 0; o.fill[3] = 0; run(r, 1); ripe(o); o.fill[3] = 0; place(o, x, 0); const a = r.sense.bestAim(0, 0, 0); if (!a || !r.sense.scant(o, 0, a)) continue; const p = r.sense.step(o, 14); if (!p) continue; went++; const m = a.n; assert.ok(p.x > o.x || Math.abs(p.z) > 3, `${id}: 떼에서 멀어짐`); place(o, p.x, p.z); assert.ok(r.sense.bestAim(0, 0, 0).n > m, `${id}: 나서도 더 덮지 못함`); } assert.ok(went >= 4, `${went}번 나섬`);
  });
  test('저절로 싸우는 판에서 두 명 아래로 덮는 무장기는 백에 하나도 없다', () => {
    const L = Object.keys(OFFICER).filter(id => kitOf(id)); let all = 0, bad = 0; for (let s = 0; s < 27; s++) {
      const who = k => off(L[(s * 37 + k * 53) % L.length], { lv: 1 + (s % 3) * 10, arts: [2, s % 3 ? 2 : 0, s % 3 ? 1 : 0, s % 3 > 1 ? 1 : 0] }), r = enter(war([who(0), who(1)], [who(2), who(3)], { seed: 900 + s, per: 2, n: 60 + (s % 3) * 45, diff: s % 3 })); r.brain = [new Commander(null, 0, 1), new Commander(null, 1, s % 3)];
      while (!r.over && r.tick < 3600) { r.step(); for (const e of r.ev) { if (e.t !== 'cast' && e.t !== 'warn') continue; const o = r.off[e.team][e.o], k = o.sk[e.slot]; if (!strikes(k) || k.shape.k === 'foe' || r.men(1 - e.team) < SCANT.many || (e.t === 'cast' && told(k, e.slot))) continue; all++; const n = r.sense.expect(o, e.slot, e.ax, e.az, e.x, e.z), a = { ax: e.ax, az: e.az, n, m: r.sense.hitN, foe: r.sense.foe }; if (a.m <= 2 && r.sense.scant(o, e.slot, a)) bad++; } r.ev.length = 0; }
    } assert.ok(all > 120, String(all)); assert.ok(bad <= all * .01, `${all}번 가운데 ${bad}번`);
  });
});

describe('돌격에 묶인 병사', () => {
  test('돌격한 병사는 1.5초 동안 다른 명령을 미뤄 두었다가 듣고, 전군 철수는 바로 듣는다', () => {
    const r = quiet([off('guanyu')], [off('caoren')]); run(r, 30); r.order(0, 'charge'); const q = r.rush[0]; assert.equal(q.t1 - q.t0, 45); r.ev.length = 0; run(r, 10); assert.ok(r.order(0, 'hold')); assert.equal(r.rush[0].next, 'hold'); r.order(0, 'retreat'); assert.equal(r.rush[0].next, 'retreat', '마지막 하나만 든다'); const E = run(r, 50); assert.equal(r.rush[0], null); assert.equal(E.filter(e => e.t === 'order' && e.late).length, 1);
    r.order(0, 'charge'); run(r, 5); r.order(0, 'hold'); r.order(0, 'charge'); assert.equal(r.rush[0].next, null); assert.ok(r.order(0, 'withdraw')); assert.ok(r.quit[0]);
  });
  test('묶여 있는 동안에도 장수는 제 마음대로 움직인다', () => { const r = quiet([off('guanyu')], [off('caoren')]), o = r.off[0][0]; run(r, 30); r.order(0, 'charge'); const x = o.x; assert.ok(r.command(0, { t: 'move', x: x - 15, z: 0 }, 0) !== false); run(r, 25); assert.ok(o.x < x - 5, `${x} → ${o.x}`); });
});

describe('십면매복과 이간계', () => {
  test('군사기는 일곱 가지다', () => assert.deepEqual(Object.keys(TACTICS), ['hwagong', 'yeonno', 'gyeokmun', 'heobo', 'bangye', 'igan', 'simmyeon']));
  test('십면매복에 걸린 편은 물러나지 못하고, 이름난 말을 탄 장수만 뚫고 나간다', () => {
    const horse = ITEMS.find(i => i.kind === 'horse').id, go = items => { const r = quiet([off('guanyu', { items })], [off('caoren')], { t1: 'simmyeon' }); run(r, 60); assert.deepEqual(r.shut, [true, false]); r.order(0, 'retreat'); run(r, 20); const ok = r.order(0, 'withdraw'), E = [...r.ev, ...run(r, 40)]; return { ok, E, o: r.off[0][0] }; };
    const a = go([]); assert.equal(a.ok, false); assert.ok(a.E.some(e => e.t === 'shut' && e.team === 0)); assert.ok(a.o.flight < 0); assert.equal(go([horse]).ok, false, '전군 철수는 말이 있어도 막힌다');
    const twice = items => { const r = quiet([off('guanyu', { items })], [off('caoren')], { t1: 'simmyeon' }); run(r, 30); r.order(0, 'retreat'); run(r, 60); const ok = r.order(0, 'retreat'); return { ok, o: r.off[0][0], E: [...r.ev, ...run(r, 3)] }; }, x = twice([]), y = twice([horse]);
    assert.ok(!x.ok && x.o.flight < 0 && x.E.some(e => e.t === 'shut') && !x.E.some(e => e.t === 'flee')); assert.ok(y.o.horse === horse && y.o.flight >= 0); const i = y.E.findIndex(e => e.t === 'through' && e.horse === horse); assert.ok(i >= 0 && i < y.E.findIndex(e => e.t === 'flee'));
  });
  test('반계는 십면매복을 풀기만 하고 되돌리지 않는다', () => { for (const wit of [50, 99]) { const r = quiet([off('zhugeliang', { int: wit })], [off('caoren')], { t0: 'bangye', t1: 'simmyeon' }); assert.deepEqual(r.shut, [false, false]); } });
  test('이간계는 결과에 누가 걸었는지로만 남고, 더 뛰어난 책사의 반계는 되돌린다. 연습과 실험장에서는 없는 것으로 친다', () => {
    const end = (t0, t1, a = 'zhugeliang', b = 'caoren') => { const B = war([off(a)], [off(b)], { t0, t1 }); while (!B.result) done(B); return B.result; };
    const x = end('igan', null); assert.equal(x.igan[0]?.back, false); assert.ok(x.igan[0].wit > 80); assert.equal(x.igan[1], null); const y = end('bangye', 'igan'); assert.ok(y.igan[0]?.back === true && y.igan[1] === null, JSON.stringify(y.igan)); const z = end('igan', 'bangye', 'zhangfei', 'simayi'); assert.ok(z.igan[1]?.back === true && !z.igan[0], JSON.stringify(z.igan));
    const lab = new Battle({ seed: 1, zones: Array.from({ length: 5 }, () => ({ terrain: 'plain' })), lab: { on: true }, sides: [{ human: true, officers: [off('zhugeliang')], troops: [50], tactic: 'igan' }, { officers: [off('caoren')], troops: [50] }] }); assert.equal(lab.sides[0].tactic, null);
  });
});

describe('결과와 저장', () => {
  test('결과에 짠 진과 나선 장수가 남는다', () => { const B = war([off('guanyu'), off('zhangfei')], [off('caoren'), off('zhangliao')], { plan: 'wings' }); while (!B.result) done(B); assert.deepEqual(B.result.plan, { style: 'wings' }); for (const t of [0, 1]) for (const id of B.result.fought[t]) assert.ok(B.sides[t].officers.some(o => o.id === id)); assert.ok(B.result.fought[0].length > 0 && B.result.fought[0].length <= 2); });
  test('화면 없이 싸우는 판은 난이도의 힘만 다른 줄에서 읽는다', () => {
    const was = HARD.auto; try {
      HARD.auto = [-.5, .2, .9]; for (const difficulty of [0, 1, 2]) { const S = auto => { const B = war([off('guanyu')], [off('caoren')], { diff: difficulty }), b = new Battle({ ...JSON.parse(JSON.stringify(B.save())), ...(auto && { auto }) }); return [enter(b), b]; }, [a, A] = S(false), [b, B] = S(true);
        assert.deepEqual(a.hard, [-HARD.lean[difficulty], HARD.lean[difficulty]]); assert.deepEqual(b.hard, [-HARD.auto[difficulty], HARD.auto[difficulty]]); const plain = r => JSON.stringify(Object.entries(r).filter(([k, v]) => k !== 'hard' && (typeof v !== 'object' || Array.isArray(v) && v.every(q => typeof q !== 'object')))); assert.equal(plain(a), plain(b)); assert.deepEqual(a.offs.map(o => [o.x, o.z, o.hp, o.brawn]), b.offs.map(o => [o.x, o.z, o.hp, o.brawn])); assert.deepEqual([...a.x], [...b.x]);
        for (const [q, on] of [[A, undefined], [B, true]]) { q.round.over = { winner: 0, how: 'fall', left: [90, 0], hp: [100, 0], sec: 1 }; q.finish(); const j = JSON.parse(JSON.stringify(q.save())); assert.equal(j.auto, on); assert.equal(Battle.load(j).auto, !!on); }
      }
      const hard = []; HARD.auto = new Proxy([0, 0, 0], { get: (t, k) => { hard.push(k); return t[k]; } }); const s = () => ({ ...JSON.parse(JSON.stringify(war([off('guanyu')], [off('caoren')], { n: 40, diff: 2 }).save())), cap: 1 }); runBattle(s()); const n = hard.length; assert.ok(n > 0 && hard.every(k => k === '2')); runLab({ ...s(), lab: { limit: 5 } }); assert.ok(hard.length > n);
    } finally { HARD.auto = was; }
  });
  test('저장했다 열어도 자리와 짠 진, 책으로 바꾼 무장기가 그대로다', () => {
    const own = kitOf('guanyu').skills, book = Object.keys(SKILLS).find(id => !own.includes(id)), skills = [own[0], book, own[2], own[3]], B = war([off('guanyu', { post: 'rear', skills })], [off('caoren')], { plan: hand('bow') }), C = Battle.load(JSON.parse(JSON.stringify(B.save()))), o = C.sides[0].officers[0]; assert.equal(o.post, 'rear'); assert.deepEqual(C.sides[0].plan, B.sides[0].plan); assert.deepEqual(o.skills, skills);
    const J = JSON.parse(JSON.stringify(B.save())); J.sides[0].officers[0].skills[1] = '없는것'; delete J.sides[0].officers[0].post; const q = Battle.load(J).sides[0].officers[0]; assert.deepEqual(q.skills, own); assert.equal(q.post, postOf('guanyu'));
  });
  test('알림과 흩어지기가 섞여도 같은 씨앗은 같은 판이 된다', () => { const end = () => { const r = new Round({ seed: 77, zone: { terrain: 'plain' }, difficulty: 2, limit: 125, sides: ['guanyu', 'zhangliao'].map((id, t) => ({ officers: [off(id)], troops: [120], plan: { style: FORMS[t] }, tactic: null, ai: { level: 2 }, spirit: 0, edge: 0 })) }); r.brain = [0, 1].map(t => new Commander(null, t, 2)); const L = []; while (!r.over && r.tick < 3000) { r.step(); for (const e of r.ev) if (['warn', 'warnoff', 'cast', 'order'].includes(e.t)) L.push(e.t + e.team + r.tick); r.ev.length = 0; } return [r.tick, r.men(0), r.men(1), L.join()]; }; const a = end(); assert.deepEqual(a, end()); assert.ok(a[3].includes('warn')); });
});
assert.ok(SLOT.once[3]);
