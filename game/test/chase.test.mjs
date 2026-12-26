// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 달아나기와 쫓기의 시험(src/battle/flight.js). 규칙마다 하나씩 있다.
// 실행: node --test game/test/chase.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Round } from '../src/battle/round.js';
import { Commander } from '../src/battle/ai.js';
import { GEO, ST, TYPE } from '../src/battle/const.js';
import { FL, exitX, wayLeft, startFlight, wantsOut } from '../src/battle/flight.js';

const LANDS = ['plain', 'hill', 'ford', 'forest', 'bridge', 'gate', 'street'], sec = s => Math.round(s * 30), far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const off = (o = {}) => ({ id: 'x', name: '장수', str: 85, lead: 80, int: 60, troop: 'sword', habit: null, lv: 10, skills: [], hp: 200, hpMax: 200, mp: 100, items: [], target: null, ...o });
const side = (o = {}, s = {}) => ({ officers: [off(o)], troops: [120], plan: { style: 'base' }, tactic: null, ai: { level: 1 }, spirit: 0, edge: 0, ...s });
// 왼쪽은 사람, 오른쪽은 컴퓨터. lead: 오른쪽에 지휘관을 둔다
const duel = (a = {}, b = {}, more = {}) => { const { sa, sb, land, seed = 7, lead, ...rest } = more; const r = new Round({ seed, zone: { terrain: land || 'plain', home: ['gate', 'street', 'hall'].includes(land) ? 1 : null }, sides: [side(a, { ai: null, ...sa }), side(b, sb)], ...rest }); if (lead) r.brain[1] = new Commander(null, 1, 1); return r; };
// 끝까지, 또는 s초 동안 돌리며 사건을 모은다. f가 참을 주면 멈춘다
function go(r, s, f) { const L = [], end = r.tick + sec(s); while (!r.over && r.tick < end) { r.step(); for (const e of r.ev) L.push({ ...e, T: r.tick }); r.ev.length = 0; if (f?.(r)) break; } for (const e of r.ev) L.push({ ...e, T: r.tick }); return L; }
// 장수를 옮긴다
function put(r, o, x, z = 0) { o.x = o.px = x; o.z = o.pz = z; o.vx = o.vz = 0; }
// 병사를 모두 멀리 치운다(장수끼리의 달리기만 볼 때)
function bare(r) { for (let i = 0; i < r.n; i++) { r.hp[i] = 0; r.st[i] = ST.DEAD; r.dead[r.team[i]]++; } r.look(); }
const kinds = L => L.map(e => e.t);

test('물러나기를 한 번 더 고르면 진영 끝으로 달아나고, 끝에 닿아야 벗어난다', () => {
  const r = duel(), o = r.off[0][0]; go(r, 2); assert.ok(r.order(0, 'retreat')); go(r, 1.5); assert.equal(o.flight, -1, '한 번은 물러나기만 한다');
  assert.ok(r.order(0, 'retreat')); assert.ok(o.flight >= 0); assert.equal(o.fleeWhy, 'order');
  const L = go(r, 30); assert.ok(kinds(L).includes('escape')); const e = L.find(q => q.t === 'escape'); assert.ok(Math.abs(e.x) >= GEO.exit - .5, '진영 끝에서 벗어난다 ' + e.x);
  assert.equal(r.over.winner, 1); assert.equal(r.over.how, 'rout'); assert.ok(o.hp > 0 && r.over.left[0] > 0, '체력과 남은 병사를 지킨다');
});

test('물러나기만 고르면 진영 앞에서 멈추고, 전장의 끝은 그냥 벽이다', () => {
  const r = duel({}, {}, { sb: { ai: null } }), o = r.off[0][0]; go(r, 1); r.order(0, 'retreat'); go(r, 25); assert.ok(!r.over && o.flight < 0 && !o.out);
  r.command(0, { t: 'move', x: -199, z: 0 }); const L = go(r, 12); assert.ok(!r.over && !o.out, '끝까지 몰아도 나가지 않는다'); assert.ok(o.x < -90, '벽까지는 간다 ' + o.x); assert.ok(!kinds(L).includes('flee'));
});

test('끝에 닿기 전에 버티기, 전진, 돌격을 고르면 돌아서서 다시 싸운다', () => {
  for (const cmd of ['hold', 'advance', 'charge']) {
    const r = duel(), o = r.off[0][0]; go(r, 3); r.order(0, 'retreat'); go(r, 1); r.order(0, 'retreat'); go(r, 1.5); assert.ok(o.flight >= 0); const x = o.x;
    assert.ok(r.order(0, cmd)); assert.equal(o.flight, -1); assert.ok(r.squads[0].every(S => !S.exit), '병사도 돌아선다'); const L = go(r, 4); assert.ok(kinds(L).includes('rally')); assert.ok(!r.over);
    if (cmd !== 'hold') assert.ok(o.x > x - 6, cmd + ': 끝으로 계속 달리지 않는다');
  }
});

test('전군 철수는 그 자리에서 끝나지 않는다. 장수가 끝에 닿거나 쓰러져야 끝나고, 되돌리지 못한다', () => {
  const r = duel(), o = r.off[0][0]; go(r, 4); assert.ok(r.order(0, 'withdraw')); assert.ok(!r.over && o.flight >= 0 && o.fleeWhy === 'withdraw'); assert.ok(!r.order(0, 'advance'), '되돌리지 못한다'); assert.ok(o.flight >= 0);
  const L = go(r, 30); assert.equal(r.over.winner, 1); assert.equal(r.over.how, 'withdraw'); assert.ok(kinds(L).includes('escape')); assert.ok(r.over.sec > 6);
  const q = duel(), p = q.off[0][0]; go(q, 4); q.order(0, 'withdraw'); go(q, 1); p.hp = .01; p.harm(5, 1); go(q, 1); assert.equal(q.over.how, 'withdraw'); assert.equal(q.over.winner, 1); assert.equal(q.over.hp[0], 0);
});

test('사람이 모는 장수는 달아나는 동안에도 몰 수 있다: 옆으로 비키고, 돌진하고, 적 쪽으로는 가지 않는다', () => {
  const r = duel(), o = r.off[0][0]; go(r, 5); r.order(0, 'retreat'); go(r, .5); r.order(0, 'retreat'); go(r, .6);
  assert.equal(r.command(0, { t: 'move', x: o.x + 30, z: 0 }), false); assert.equal(r.command(0, { t: 'attack', o: 0 }), false); assert.ok(r.command(0, { t: 'move', x: o.x - 15, z: 14 })); go(r, 1); assert.ok(o.z > 3, '비켜 달린다 ' + o.z);
  assert.ok(o.flight >= 0); const v = Math.hypot(o.vx, o.vz); assert.ok(r.command(0, { t: 'dash', x: o.x - 20, z: o.z })); go(r, .2); assert.ok(Math.hypot(o.vx, o.vz) > v + 8, '내달린다'); go(r, 25); assert.equal(o.why, 'rout');
});

test('달아나는 장수는 쫓는 장수보다 언제나 5% 느리다: 막 달아날 때도, 오래 달린 뒤에도', () => {
  const run = (f, sec) => { const r = duel({}, {}, { sb: { ai: null } }), a = r.off[0][0], b = r.off[1][0]; bare(r); put(r, a, 40); put(r, b, 90, 30); if (f) { r.order(0, 'retreat'); go(r, .5); r.order(0, 'retreat'); } else r.command(0, { t: 'move', x: -150, z: 0 }); go(r, sec); return Math.hypot(a.vx, a.vz); };
  for (const sec of [2.5, 9, 12]) { const k = run(true, sec) / run(false, sec); assert.ok(Math.abs(k - .95) < .005, `${sec}초 뒤의 비율 ${k}`); }
  // 바람처럼 빨라지는 무장기를 쓰고 달아나도 마찬가지다. 쫓는 장수가 쓰면 더 빨리 따라붙는다
  const wind = f => { const r = duel({ skills: ['banwol', 'dangi', 'yeonhwancham', 'samo'], arts: [1, 2, 0, 0], int: 80 }, {}, { sb: { ai: null } }), a = r.off[0][0], b = r.off[1][0]; bare(r); put(r, a, 40); put(r, b, 90, 30); a.fill.fill(1); assert.ok(r.cast(0, 1, a.x, a.z)); go(r, .5); if (f) { r.order(0, 'retreat'); go(r, .5); r.order(0, 'retreat'); } else r.command(0, { t: 'move', x: -150, z: 0 }); go(r, 2.5); assert.ok(a.own.speed > 1.3, '빨라진 채다'); return Math.hypot(a.vx, a.vz); }, v = run(false, 2.5);
  assert.ok(wind(true) / v < .955, `빨라진 채 달아날 때 ${wind(true) / v}`); assert.ok(wind(false) / v > 1.3, `빨라진 채 달릴 때 ${wind(false) / v}`);
});

test('맞은 장수는 잠깐 휘청거리고, 두 번에서 네 번은 맞아야 쓰러진다', () => {
  const r = duel({ hp: 110 }, { str: 95 }), a = r.off[0][0], b = r.off[1][0]; bare(r); put(r, a, 40); put(r, b, 47); startFlight(r, a, 'order'); const hits = []; let hp = a.hp, slow = 0;
  go(r, 20, () => { if (a.hp < hp - .01) hits.push([r.tick, hp - a.hp]); hp = a.hp; if (r.tick < a.lurch) slow++; return a.out; });
  assert.ok(hits.length >= 2, '맞은 횟수 ' + hits.length); assert.ok(hits.every(h => h[1] <= a.hpMax * FL.most + 12), '한 대에 잃는 체력에 끝이 있다'); assert.ok(slow > 0, '휘청거린다');
});

test('쫓는 장수는 달리면서 벤다: 칼이 닿아도 멈춰 서지 않는다', () => {
  const r = duel({ hp: 200 }, { str: 90 }), a = r.off[0][0], b = r.off[1][0]; bare(r); put(r, a, 45); put(r, b, 52); startFlight(r, a, 'order'); let cut = 0, low = 99, was = -1;
  go(r, 9, () => { if (b.atkN > was) { was = b.atkN; if (far(a, b) < 6) cut++; } if (r.tick > 60 && far(a, b) < 9) low = Math.min(low, Math.hypot(b.vx, b.vz)); return a.out; });
  assert.ok(cut >= 2, '벤 횟수 ' + cut); assert.ok(low > 5, '가장 느린 순간 ' + low);
});

test('컴퓨터 장수: 병사의 수나 사기만으로는 달아나지 않고, 성문을 지키는 장수와 돌격형은 거의 달아나지 않는다', () => {
  const r = duel({}, {}, { sa: { troops: [200] }, sb: { troops: [60] } }), o = r.off[1][0]; go(r, 9); for (const S of r.squads[1]) S.morale = 10; for (let q = 0; q < 10; q++) { r.tick++; assert.equal(wantsOut(r, o), null, '튼튼한 장수는 병사가 적고 사기가 바닥이어도 남는다'); }
  const g = duel({}, {}, { land: 'gate' }), d = g.off[1][0]; go(g, 9); d.hp = 20; for (let q = 0; q < 10; q++) { g.tick++; assert.equal(wantsOut(g, d), null); }
});

test('달아나는 끝: 성문을 지키는 편은 성문 안쪽, 나머지는 제 진영의 끝이다', () => {
  for (const land of LANDS) { const r = duel({}, {}, { land }), g = r.ground; for (const t of [0, 1]) assert.equal(exitX(g, t), land === 'gate' && g.def === t ? GEO.wall - 3 : GEO.exit); assert.ok(Math.abs(wayLeft(r, r.off[0][0]) - (GEO.exit + r.off[0][0].x)) < 1e-9); }
});

test('시간이 다 되어도 달아나는 장수가 있으면 이어지고, 많아야 25초 더다', () => {
  const r = duel({}, {}, { limit: 12, sb: { ai: null } }), o = r.off[0][0]; put(r, o, 60); go(r, 11); r.order(0, 'retreat'); go(r, .5); r.order(0, 'retreat'); go(r, 40); assert.ok(r.over.sec > 12 && r.over.sec <= 12 + FL.extra + .1, r.over.sec); assert.notEqual(r.over.how, 'time');
});

test('기병은 달아나는 장수를 멀리까지 쫓고, 보병은 25m쯤 쫓다가 선다', () => {
  for (const troop of ['cav', 'sword']) {
    const r = duel({}, { troop }), a = r.off[0][0]; go(r, 3); for (let i = 0; i < r.n; i++) if (r.team[i] === 0) { r.hp[i] = 0; r.st[i] = ST.DEAD; r.dead[0]++; } r.look(); const x0 = r.squads[1].filter(S => S.n > 0).reduce((s, S) => s + S.cx, 0) / r.squads[1].filter(S => S.n > 0).length; put(r, a, x0 - 14, 0); startFlight(r, a, 'order');
    go(r, 11, () => a.out); const S = r.squads[1].filter(q => q.n > 0), x1 = S.reduce((s, q) => s + q.cx, 0) / S.length, d = x0 - x1; if (troop === 'cav') assert.ok(d > 30, '기병이 쫓은 길 ' + d); else assert.ok(d > 8 && d < 36, '보병이 쫓은 길 ' + d);
  }
});

test('달아나는 장수의 병사: 사람이 고르면 모두 함께 나가고, 컴퓨터면 맞붙은 병사는 남아 뒤를 막는다. 병사가 되살아나는 일은 없다', () => {
  const r = duel(); go(r, 4); r.order(0, 'withdraw'); assert.ok(r.squads[0].filter(S => S.n > 0).every(S => S.exit)); const d0 = r.dead[0]; go(r, 30); assert.ok(r.dead[0] >= d0); assert.equal(r.over.left[0], 120 - r.dead[0]);
  const q = duel({}, {}, { sa: { troops: [200] }, lead: true }); q.order(0, 'charge'); go(q, 16); const b = q.off[1][0]; assert.ok(q.squads[1].some(S => S.engF > .2), '맞붙어 있다'); startFlight(q, b, 'hurt'); assert.ok(q.squads[1].some(S => S.n > 0 && !S.exit), '맞붙은 병사는 남는다');
});

test('함께 달린 병사는 장수가 벗어날 때까지 진영 끝에서 기다리고, 돌아서면 한 사람도 빠짐없이 돌아선다', () => {
  const r = duel({}, {}, { sa: { officers: [off({ troop: 'cav' })], troops: [200] } }), o = r.off[0][0], here = () => { let n = 0; for (let i = 0; i < r.n; i++) if (r.team[i] === 0 && r.hp[i] > 0 && r.st[i] !== ST.GONE) n++; return n; }, live = () => { let n = 0; for (let i = 0; i < r.n; i++) if (r.team[i] === 0 && r.hp[i] > 0) n++; return n; };
  put(r, o, 40); startFlight(r, o, 'order'); go(r, 7); assert.ok(o.flight >= 0 && !o.out, '아직 달아나는 중'); assert.equal(here(), live(), '장수보다 먼저 닿은 병사도 사라지지 않는다');
  assert.ok(r.order(0, 'hold')); go(r, 2); assert.equal(here(), live()); assert.ok(r.squads[0].every(S => !S.exit)); assert.ok(live() > 150);
});

test('적병이 빽빽한 한가운데에서도 갇히지 않고 헤치고 나간다', () => {
  for (const seed of [3, 4, 5]) {
    const r = duel({ hp: 200 }, {}, { sa: { officers: [off({ troop: 'cav' })], troops: [10] }, sb: { officers: [off({ troop: 'cav' })], troops: [230] }, seed, lead: true }), o = r.off[0][0]; for (let i = 0; i < r.n; i++) if (r.team[i] === 0) { r.hp[i] = 0; r.st[i] = ST.DEAD; } go(r, 5); let x = 0, z = 0, n = 0; for (let i = 0; i < r.n; i++) if (r.team[i] === 1) { x += r.x[i]; z += r.z[i]; n++; }
    put(r, o, x / n, z / n); r.look(); const x0 = o.x; startFlight(r, o, 'order'); go(r, 4, () => { o.hp = 200; }); assert.ok(x0 - o.x > 9, `씨앗 ${seed}: 4초에 ${(x0 - o.x).toFixed(1)}m`);
  }
});

test('달아나다 적장의 한 방에 맞아도 적진 쪽으로 도로 날아가지 않는다', () => {
  const r = duel(), o = r.off[0][0]; bare(r); put(r, o, 0); put(r, r.off[1][0], -4); startFlight(r, o, 'order'); go(r, 1); const x0 = o.x; o.vx = 32; o.stun = r.tick + 30; go(r, 1); assert.ok(o.x - x0 < 2, '되밀린 거리 ' + (o.x - x0).toFixed(1) + 'm');
});

test('직접 몰던 장수는 돌아선 뒤에도 사람의 손에 남아 다음 명령을 기다린다', () => {
  const r = duel(), o = r.off[0][0]; r.command(0, { t: 'move', x: -20, z: 4 }); assert.ok(o.driven); startFlight(r, o, 'order'); assert.ok(o.driven, '달아나는 동안에도'); go(r, 1); r.order(0, 'hold'); assert.ok(o.driven, '돌아선 뒤에도'); assert.equal(o.cmd.t, 'idle'); const x = o.x; go(r, 1); assert.ok(Math.abs(o.x - x) < 4, '그 자리에 선다');
  const q = duel(), p = q.off[0][0]; go(q, 1); startFlight(q, p, 'order'); go(q, 1); q.order(0, 'hold'); assert.ok(!p.driven, '스스로 싸우던 장수는 다시 스스로 싸운다');
});

test('병사가 하나도 없으면 물러나기 한 번에 달아난다', () => {
  const r = duel(), o = r.off[0][0]; bare(r); go(r, 1); assert.ok(r.order(0, 'retreat')); assert.ok(o.flight >= 0);
});

test('둘씩 싸우는 판: 달아나던 장수가 쓰러지면 병사는 나가지 않고 남은 장수를 따른다. 정말 벗어나면 함께 나간다', () => {
  const two = { sa: { officers: [off({ id: 'a' }), off({ id: 'b' })], troops: [100, 100] }, sb: { officers: [off({ id: 'c' }), off({ id: 'd' })], troops: [100, 100] } };
  const r = duel({}, {}, two), [a, b] = r.off[0]; go(r, 2); startFlight(r, a, 'order'); go(r, 1); assert.ok(r.squads[0].some(S => S.k === 0 && S.exit)); a.hp = 0; go(r, 1); assert.ok(a.out && a.why === 'fall' && !b.out && !r.over);
  assert.ok(r.squads[0].every(S => !S.exit), '남아서 싸운다'); assert.ok(r.order(0, 'advance')); go(r, 2); assert.ok(r.squads[0].filter(S => S.k === 0 && S.n > 0).every(S => S.order === 'advance'), '남은 장수의 명령을 듣는다');
  const q = duel({}, {}, two), c = q.off[0][0]; go(q, 1); put(q, c, 7 - GEO.exit); startFlight(q, c, 'order'); go(q, 3); assert.ok(c.out && c.why === 'rout' && !q.over); assert.ok(q.squads[0].filter(S => S.k === 0 && S.n > 0).every(S => S.exit), '벗어난 장수의 병사는 함께 나간다'); assert.ok(q.squads[0].filter(S => S.k === 1).every(S => !S.exit), '남은 장수의 병사는 싸운다');
});

test('달아나는 적장을 쫓는 동안에는 혼자 너무 앞서 나왔다고 말하지 않는다', () => {
  const run = flee => { const r = duel({ hp: 400, hpMax: 400 }, {}, { sb: { ai: null } }), a = r.off[0][0], b = r.off[1][0]; go(r, 1); put(r, a, 24); put(r, b, 34); if (flee) startFlight(r, b, 'order'); r.command(0, flee ? { t: 'attack', o: 0 } : { t: 'move', x: 60, z: 0 }); return go(r, 4).some(e => e.t === 'say' && e.key === 'ahead'); };
  assert.ok(run(false), '쫓는 적장이 없으면 말한다'); assert.ok(!run(true), '쫓을 때는 말하지 않는다');
});

test('같은 씨앗이면 같은 결과이고, 여섯 땅에서 NaN이 없다', () => {
  for (const land of LANDS) { const run = () => { const r = duel({ hp: 120 }, { hp: 200, str: 95 }, { land, seed: 31, lead: true }); r.brain[0] = new Commander(null, 0, 1); go(r, 20); r.order(0, 'withdraw'); let bad = 0; go(r, 90, () => { for (const o of r.offs) if (!Number.isFinite(o.x + o.z + o.hp + (o.away || 0))) bad++; return false; }); assert.equal(bad, 0); return JSON.stringify([r.over, r.tick, r.dead]); }; assert.equal(run(), run(), land); }
});
