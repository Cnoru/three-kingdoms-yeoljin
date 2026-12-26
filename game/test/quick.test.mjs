// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 빠른 계산(world/quick.js)이 진짜 전투와 맞는지 본다. node --test test/quick.test.mjs (3초쯤)
// quick-real.json은 넓은 천하에서 정말로 벌어진 싸움의 차림을 진짜 엔진(battle/auto.js의 runBattle)으로 끝까지 싸우게 한 결과다.
// 전투의 숫자가 바뀌어 이 시험이 실패하면 표를 다시 만들고 Q와 AFTER를 다시 맞춘다(quick.js 머리말).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { OFFICER } from '../src/data/officers.js';
import { KITS, KIT_OF } from '../src/data/kits.js';
import { Q, quickBattle, quickPredict, quality, knack, vim } from '../src/world/quick.js';

const { list } = JSON.parse(fs.readFileSync(new URL('./quick-real.json', import.meta.url), 'utf8')), avg = l => l.reduce((a, b) => a + b, 0) / l.length, sum = l => l.reduce((a, b) => a + b, 0);
const zone = t => { const m = t.match(/^([a-z]+)(\d?)$/); return { terrain: m[1], up: m[2] === '' ? null : +m[2] }; };
const kitOf = id => (KITS[id] || KITS[KIT_OF[id]] || KITS.blade).skills, setupOf = x => ({ seed: 1, kind: x.k ? 'siege' : 'field', per: x.p, attacker: x.a, wall: x.w, cap: 7, zones: x.z.split(' ').map(zone), sides: x.s.map(s => ({ faction: 'cao', human: false, tactic: s.t || null, wit: s.i, troops: s.o.map(o => o[1]), officers: s.o.map(([id, , lv, str, lead, int, hp, hpMax, skill, speed, arts, ult, rear, ride]) => { const b = OFFICER[id]; return { id, name: b.name, str, lead, int, lv, hp, hpMax, mp: 100, troop: b.troop, habit: b.habit, skills: kitOf(id), arts: [...arts].map(Number), ult: !!ult, post: rear ? 'rear' : 'front', items: ride ? [ride] : [], skill, speed, target: null }; }) })) });
const HAND = { lanes: Array.from({ length: 3 }, () => ({ seats: Array.from({ length: 4 }, (_, i) => ({ x: i % 2 ? 3 : -3, z: i > 1 ? -4 : 0, kind: i < 2 ? 'bow' : null })) })) };
test('손으로 다른 병종을 섞은 진은 진을 짠 편에서는 판마다, 컴퓨터가 고르는 편에서는 첫 판에만 힘을 바꾼다', () => {
  const zones = Array.from({ length: 5 }, () => ({ terrain: 'plain', up: null })), ids = ['caoren', 'zhangren', 'xuhuang', 'yujin'], side = (troop, o) => ({ faction: 'cao', human: false, tactic: null, wit: 60, plan: null, troops: ids.map(() => 150), officers: ids.map(id => ({ id, str: 80, lead: 80, int: 70, lv: 10, troop, habit: null, hp: 300, hpMax: 300 })), ...o });
  // 0번 편은 사람. 1번 편이 진을 지키는 편이면 난이도의 힘이 붙지 않으므로 그만큼을 edge로 넣어 준다
  const go = (plan, mine, k) => quickBattle({ seed: seed(k), kind: 'field', per: 2, attacker: 0, wall: 0, cap: 7, difficulty: 1, zones, sides: [side('spear', { human: true }), side('sword', { plan, mine })] }, { edge: [1, mine ? Q.HARD[1] : 1] }).log.map(l => l.winner + ':' + l.lost).join(' ');
  const all = Array.from({ length: 400 }, (_, k) => [go(null, true, k), go(null, false, k), go(HAND, true, k), go(HAND, false, k)]), part = f => all.filter(f).length, first = x => x.split(' ')[0];
  assert.equal(part(([a, b]) => a !== b), 0, '섞지 않으면 두 편의 셈이 같다'); assert.ok(part(([a, , c]) => first(a) !== first(c)) > 20, '섞으면 첫 판부터 다르다'); assert.equal(part(([, , c, d]) => first(c) !== first(d)), 0, '첫 판은 같다'); assert.ok(part(([, , c, d]) => c !== d) > 20, '그 뒤는 진을 짠 편만 섞인 채로 싸운다');
});
const N = 80, seed = k => Math.imul(k + 1, 2654435761) >>> 0, LIST = list.map(x => { const s = setupOf(x), q = { win: 0, n: 0, men: [0, 0], hp: [0, 0], fell: [0, 0] }; for (let k = 0; k < N; k++) { const r = quickBattle({ ...s, seed: seed(k) }); q.win += r.winner === 0 ? 1 : r.winner < 0 ? .5 : 0; q.n += r.rounds; for (const t of [0, 1]) { q.men[t] += sum(Object.values(r.troops[t])) / Math.max(1, sum(s.sides[t].troops)); q.hp[t] += avg(Object.values(r.hp[t])); q.fell[t] += r.fallen[t].length; } } for (const k of ['win', 'n']) q[k] /= N; for (const k of ['men', 'hp', 'fell']) q[k] = q[k].map(v => v / N);
  return { x, s, q, real: { win: avg(x.r.map(r => (r[0] === 0 ? 1 : r[0] < 0 ? .5 : 0))), n: avg(x.r.map(r => r[1])), men: [0, 1].map(t => avg(x.r.map(r => r[2 + t * 3]))), hp: [0, 1].map(t => avg(x.r.map(r => r[3 + t * 3]))), fell: [0, 1].map(t => avg(x.r.map(r => r[4 + t * 3]))) } }; });
const groups = { 모두: LIST, 공성: LIST.filter(l => l.x.k), 들판: LIST.filter(l => !l.x.k), '다섯씩': LIST.filter(l => l.s.sides.some(s => s.officers.length > 3)), 둘씩: LIST.filter(l => l.x.p > 1), '낮은 레벨': LIST.filter(l => avg(l.x.s.flatMap(s => s.o.map(o => o[2]))) < 7), '높은 레벨': LIST.filter(l => avg(l.x.s.flatMap(s => s.o.map(o => o[2]))) > 13) };

test('이긴 편을 열에 여덟 번 넘게 맞히고, 뻔한 싸움은 거의 틀리지 않는다', () => {
  let hit = 0, n = 0, sure = 0, m = 0; for (const { x, q } of LIST) for (const [w] of x.r) { if (w < 0) continue; const ok = q.win > .5 === (w === 0) ? 1 : 0; hit += ok; n++; if (q.win > .9 || q.win < .1) { sure += ok; m++; } }
  assert.ok(hit / n >= .8, `맞힘 ${(hit / n).toFixed(2)} (${n}번)`); assert.ok(m >= n * .2 && sure / m >= .93, `뻔한 싸움 ${(sure / m).toFixed(2)} (${m}번)`);
});
test('이길 가망, 남는 병사와 체력, 쓰러지는 장수, 판의 수가 진짜와 비슷하다', () => {
  for (const [name, L] of Object.entries(groups)) { const two = k => [0, 1].map(t => [avg(L.map(l => l.q[k][t])), avg(L.map(l => l.real[k][t]))]), say = `${name} (${L.length}차림)`; assert.ok(L.length >= 8, say);
    const w = [avg(L.map(l => l.q.win)), avg(L.map(l => l.real.win))]; assert.ok(Math.abs(w[0] - w[1]) <= .13, `${say} 이긴 비율 ${w.map(v => v.toFixed(2))}`); for (const [k, what] of [['men', '남은 병사'], ['hp', '남은 체력']]) for (const [a, b] of two(k)) assert.ok(Math.abs(a - b) <= .12, `${say} ${what} ${a.toFixed(2)} ${b.toFixed(2)}`);
    for (const t of [0, 1]) { const n = sum(L.map(l => l.s.sides[t].officers.length)), a = sum(L.map(l => l.q.fell[t])) / n, b = sum(L.map(l => l.real.fell[t])) / n; assert.ok(Math.abs(a - b) <= .1, `${say} 쓰러진 몫 ${a.toFixed(2)} ${b.toFixed(2)}`); } const r = [avg(L.map(l => l.q.n)), avg(L.map(l => l.real.n))]; assert.ok(Math.abs(r[0] - r[1]) <= .7, `${say} 판 ${r.map(v => v.toFixed(2))}`); }
});
test('같은 씨앗은 같은 결과이고, 병사도 체력도 늘지 않으며, 쓰러진 장수와 진 장수는 다시 나오지 않는다', () => {
  for (const { s } of LIST) for (let k = 0; k < 6; k++) { const a = quickBattle({ ...s, seed: k }), b = quickBattle({ ...s, seed: k }); assert.deepEqual(a, b); assert.ok(a.rounds >= 1 && a.rounds <= 7 && a.log.length === a.rounds); assert.ok(['empty', 'home', 'cap'].includes(a.how) && [0, 1, -1].includes(a.winner));
    for (const t of [0, 1]) s.sides[t].officers.forEach((o, i) => { assert.ok(Number.isInteger(a.troops[t][o.id]) && a.troops[t][o.id] >= 0 && a.troops[t][o.id] <= Math.max(1, s.sides[t].troops[i]), '병사가 없는 장수에게는 진짜 전투처럼 한 명을 붙인다'); assert.ok(a.hp[t][o.id] >= 0 && a.hp[t][o.id] <= o.hp / o.hpMax + .001); if (a.fallen[t].includes(o.id)) assert.equal(a.hp[t][o.id], 0); });
    const out = new Set(); for (const l of a.log) { const off = l.off.map(x => [].concat(x)), fell = [].concat(l.fallen || []); for (const t of [0, 1]) { assert.equal(off[t].length, Math.min(s.per, s.sides[t].officers.filter(o => !out.has(o.id)).length), '둘 넘게 남은 쪽은 둘이 나온다'); for (const id of off[t]) assert.ok(!out.has(id), '진 장수와 쓰러진 장수는 다시 나오지 않는다'); } for (const id of fell) { assert.ok(off.flat().includes(id)); out.add(id); } if (l.winner < 0) off.flat().forEach(id => out.add(id)); else { off[1 - l.winner].forEach(id => out.add(id)); assert.ok(off[l.winner].some(id => !fell.includes(id)), '이긴 쪽에서는 한 명은 서 있다'); } } }
});
test('사람이 이끄는 편은 첫 판에 정해 둔 차례대로 내보낸다(맡기기와 같게)', () => { for (const { s } of LIST) for (let k = 0; k < 4; k++) { const h = { ...s, seed: k, sides: s.sides.map((x, t) => ({ ...x, human: t === 0, tactic: null })) }; assert.deepEqual([].concat(quickBattle(h).log[0].off[0]), s.sides[0].officers.slice(0, s.per).map(o => o.id)); } });
test('난이도는 플레이어와 싸울 때만 힘을 바꾸고, 쉬움에서 더 자주 이기고 어려움에서 더 자주 진다', () => {
  const L = LIST.filter(l => l.q.win > .2 && l.q.win < .8), win = (d, mine) => avg(L.map(({ s }) => { let n = 0; for (let k = 0; k < 60; k++) { const r = quickBattle({ ...s, seed: seed(k), difficulty: d, sides: s.sides.map((x, t) => ({ ...x, human: mine && t === 0 })) }); n += r.winner === 0 ? 1 : r.winner < 0 ? .5 : 0; } return n / 60; })), P = [0, 1, 2].map(d => win(d, true)); assert.ok(L.length >= 5, `${L.length}차림`); assert.ok(P[0] > P[1] + .05 && P[1] > P[2] + .03, P.map(v => v.toFixed(2)).join(' ')); assert.equal(win(0, false), win(2, false), '컴퓨터끼리는 난이도와 상관없다');
});
test('장수의 실력과 지친 정도가 힘에 드러난다', () => {
  const o = { id: 'nobody', str: 80, lead: 80, int: 70, lv: 10, hp: 200, hpMax: 200, troop: 'spear', habit: null }; assert.ok(Math.abs(quality(o) - 1) < .02); assert.ok(quality({ ...o, id: 'guanyu' }) > quality({ ...o, id: 'yujin' }) && quality({ ...o, id: 'yujin' }) >= quality(o), '숫자가 같으면 솜씨가 좋은 장수가 더 값진다'); assert.ok(quality({ ...o, str: 95 }) > quality(o) && quality({ ...o, lv: 5, arts: [1, 1, 0, 0] }) < quality(o) && quality({ ...o, arts: [2, 2, 2, 1] }) > quality(o)); assert.equal(vim(o), 1);
  const v = [1, .8, .6, .4, .2].map(k => vim({ ...o, hp: 200 * k })); for (let i = 1; i < v.length; i++) assert.ok(v[i] < v[i - 1]); // 같은 장수끼리 진짜로 겨루게 했더니 체력 60%인 쪽이 한 명씩은 .41, 둘씩은 .31을 이겼다(360판씩, 오차 .03). 어림은 온갖 싸움에 맞춘 값이라 이보다 조금 가파르다
  for (const [k, solo, how] of [[Q.K, true, '한 명씩'], [Q.K2, false, '둘씩']]) { const p = vim({ ...o, hp: 120 }, solo) ** k; assert.ok(p / (1 + p) < .42 && p / (1 + p) > .18, `체력이 60%면 비슷한 상대를 이길 가망이 열에 넷 아래로 준다(${how}) ${(p / (1 + p)).toFixed(2)}`); } for (const id of Object.keys(OFFICER)) { const k = knack(OFFICER[id]); assert.ok(k > .5 && k < 1.8, `${id} ${k}`); }
});
test('잃을 병사의 범위가 진짜를 열에 일곱 번쯤 담는다', () => { let hit = 0, n = 0; for (const { x, s } of LIST) { const T = sum(s.sides[0].troops), [lo, hi] = quickPredict(s, 80).loss; if (T) for (const r of x.r) { const loss = (1 - r[2]) * T; n++; if (loss >= lo - T * .01 && loss <= hi + T * .01) hit++; } } assert.ok(hit / n > .62, `${(hit / n).toFixed(2)} (${n}번)`); });
test('어림은 스스로와 맞고 빠르다', () => { const s = LIST.find(l => l.s.sides.every(x => x.officers.length === 5))?.s || LIST[0].s, a = quickPredict(s, 80), b = quickPredict(s, 80); assert.deepEqual(a, b); assert.ok(a.win >= 0 && a.win + a.draw <= 1 && a.loss[0] <= a.loss[1] && a.loss[1] <= sum(s.sides[0].troops)); const t0 = process.cpuUsage().user; for (let i = 0; i < 10; i++) quickPredict(s, 80); const ms = (process.cpuUsage().user - t0) / 1e4; assert.ok(ms < 150, `다섯씩 나선 싸움의 어림 한 번에 ${ms.toFixed(1)}ms`); });
