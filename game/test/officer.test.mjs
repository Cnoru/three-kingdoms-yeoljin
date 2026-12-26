// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 장수의 시험: 사람이 내리는 명령(command.js)과 손맛, 장수의 한 칼, 활 든 장수, 무장기 자리 넷, 홀로 싸울 때의 위험.
// 실행:        node --test game/test/officer.test.mjs        (1분쯤)
// 하나만:      node --test --test-name-pattern="활" game/test/officer.test.mjs
// 균형을 자세히: LONG=1을 붙이면 판 수가 8배가 된다
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { Round } from '../src/battle/round.js';
import { Battle } from '../src/battle/battle.js';
import { Commander } from '../src/battle/ai.js';
import { GEO, HARD, ST } from '../src/battle/const.js';
import { RING, WARD } from '../src/battle/ring.js';
import { rand } from '../src/battle/rand.js';
import { OFF, mowOf } from '../src/battle/officers.js';
import { SKILLS, SLOT, costOf } from '../src/data/skills.js';
import { OFFICERS } from '../src/data/officers.js';

const LONG = process.env.LONG === '1', X = LONG ? 8 : 1, RUN = OFF.run;
const off = (o = {}) => ({ id: 'x', name: '장수', str: 85, lead: 80, int: 60, troop: 'sword', habit: null, lv: 10, skills: ['banwol'], hp: 200, hpMax: 200, mp: 100, items: [], target: null, ...o });
const side = (o = {}, s = {}) => ({ officers: [off(o)], troops: [200], plan: { style: 'base' }, tactic: null, ai: null, spirit: 0, edge: 0, ...s });
const mk = (seed, land = 'plain', a = {}, b = {}, sa = {}, sb = {}, more = {}) => new Round({ seed, zone: { terrain: land, up: land === 'hill' ? 0 : null, home: ['gate', 'street', 'hall'].includes(land) ? 1 : null }, sides: [side(a, sa), side(b, sb)], ...more });
const tough = { hp: 1e6, hpMax: 1e6 }, one = { troops: [1] };
// n tick을 돌리며 사건을 모두 fn에 넘긴다
const go = (r, n, fn, ev) => { for (let k = 0; k < n && !r.over; k++) { r.step(); if (ev) for (const e of r.ev) ev(e); r.ev.length = 0; fn?.(k); } return r; };
const put = (r, o, x, z) => { o.x = o.px = o.x2 = x; o.z = o.pz = o.z2 = z; o.vx = o.vz = 0; };
const far = (o, p) => Math.hypot(o.x - p.x, o.z - p.z), avg = L => L.reduce((a, b) => a + b, 0) / Math.max(1, L.length), mid = L => [...L].sort((a, b) => a - b)[L.length >> 1], pc = v => (v * 100).toFixed(0) + '%';

// ── 일꾼이 푸는 판 ──
const V = (w, me) => (w === me ? 1 : w < 0 || w === undefined ? .5 : 0);
// 두 장수가 컴퓨터의 지휘로 싸운다(무장기 없이). 활과 칼의 균형
function bout(j) {
  const n0 = j.men ? { troops: [j.men] } : {}, r = mk(j.seed, 'plain', j.a, j.b, n0, n0); for (let t = 0; t < 2; t++) r.brain[t] = new Commander(null, t, 1); const n = [[0, 0, 0], [0, 0, 0]];
  while (!r.over && r.tick < 4400) { r.step(); for (const e of r.ev) if (e.t === 'swing' || e.t === 'shothit') { n[e.team][0]++; n[e.team][1] += e.n; n[e.team][2] += e.kill; } r.ev.length = 0; }
  return { w: r.over?.winner, hit: n, share: r.stats.map(s => s.officer / Math.max(1, s.officer + s.soldiers + s.arrow)) };
}
// 병사 다섯만 데린 보통 장수가 200명과 적장을 상대한다
function solo(j) {
  const r = mk(j.seed, 'plain', { str: 75, weapon: j.weapon }, { str: 80 }, { troops: [5] }, {}, { limit: 110 }), o = r.off[0][0]; r.brain[1] = new Commander(null, 1, 1);
  while (!r.over && r.tick < 3400) { if (r.tick % 10 === 0) { if (j.how === 'duel') r.command(0, { t: 'attack', o: 0 }); else if (j.how === 'amove') r.command(0, { t: 'amove', x: 45, z: 0 }); } if (r.tick % 12 === 0 && r.canCast(0, 0)) { const a = r.sense.bestAim(0, 0); if (a.n > 8) r.cast(0, 0, a.ax, a.az); } r.step(); r.ev.length = 0; }
  return { w: r.over?.winner, dead: r.dead[1], kills: o.kills };
}
// 사람이 장수만 몰아 가장 빽빽한 적 한가운데로 들어가 머문다. 쓰러지기 몇 초 전에 위험하다고 말하나
function lone(j) {
  const r = mk(j.seed, 'plain', { str: j.str }, { troop: j.troop }, { troops: [250] }, { troops: [250], ai: { level: 1 } }, { limit: 300 }), o = r.off[0][0]; let from = 0, say = 0, near = 0;
  while (!o.out && !r.over && r.tick < 3600) { if (r.tick % 10 === 0) { const c = r.sense.densest(1, 10); r.command(0, far(o, c) > 5 ? { t: 'move', x: c.x, z: c.z } : { t: 'stop' }); } if (!from && r.sense.count(1, o.x, o.z, 10) >= 12) from = r.tick; if (from && o.near >= 5) near++; r.step(); if (!say && r.ev.some(e => e.t === 'say' && e.team === 0 && e.key === 'hurt')) say = r.tick; r.ev.length = 0; }
  return { fell: o.hp <= 0, in5: near / 30, all: (r.tick - from) / 30, kills: o.kills, warn: say ? (r.tick - say) / 30 : 0 };
}
// 사람이 모는 장수: 잘 모는 봇(smart)과 뭉친 적 한가운데로 뛰어드는 봇(rush)
const count = (r, t, x, z, R) => { let m = 0; for (let i = 0; i < r.n; i++) if (r.team[i] === t && r.hp[i] > 0 && (r.x[i] - x) ** 2 + (r.z[i] - z) ** 2 < R * R) m++; return m; };
const frontOf = (r, z) => { let f = -999; for (let i = 0; i < r.n; i++) if (r.team[i] === 0 && r.hp[i] > 0 && Math.abs(r.z[i] - z) < 9 && !r.sqs[r.sq[i]].broken && r.x[i] > f) f = r.x[i]; return f; };
function smart(r, o) {
  if (r.tick < 40 || r.tick % 6) return; const foe = r.off[1][0], hp = o.hp / o.hpMax, fd = far(o, foe), move = (t, x, z) => r.command(0, { t, x, z }); if (foe.flight >= 0) { r.command(0, { t: 'attack', o: 0 }); return; }
  const cell = new Map(); for (let i = 0; i < r.n; i++) if (r.team[i] === 1 && r.hp[i] > 0 && r.st[i] < 9 && !r.sqs[r.sq[i]].broken) { const k = Math.floor((r.x[i] + 102) / 6) * 100 + Math.floor((r.z[i] + 42) / 6); cell.set(k, (cell.get(k) || 0) + 1); }
  let best = null; for (const [k, n] of cell) { const x = Math.floor(k / 100) * 6 - 99, z = (k % 100) * 6 - 39, f = frontOf(r, z), d = Math.hypot(x - o.x, z - o.z), deep = x - f; if (f < -900 || deep > 9) continue; const v = n - d * .12 - Math.max(0, deep - 4) * .6; if (!best || v > best.v) best = { v, x, z, n, f, d }; }
  const f0 = frontOf(r, o.z); if (hp < .35) { move('move', Math.min(o.x, f0 - 16), o.z); return; } if (o.near > 5 && count(r, 0, o.x, o.z, 8) < 4) { move('move', f0 - 3, o.z); return; }
  if (fd < 14 && foe.hp / foe.hpMax < hp - .02 && foe.x - f0 < 9) { r.command(0, { t: 'attack', o: 0 }); if (fd > 5 && fd < 13 && r.tick >= o.dashCd) move('dash', foe.x, foe.z); return; }
  if (fd < 9 && foe.hp / foe.hpMax > hp + .25) { move('move', f0 - 9, o.z + (o.z > foe.z ? 6 : -6)); return; }
  if (!best) { move('amove', f0 < -900 ? o.x + 10 : f0 + 1, o.z); return; } if (best.n >= 5 && best.d > 5 && best.d < 14 && r.tick >= o.dashCd && hp > .5) { move('dash', best.x, best.z); return; }
  const tx = Math.min(best.f + 1, best.x - 2.6); if (Math.hypot(tx - o.x, best.z - o.z) < 3.2) r.command(0, { t: 'stop' }); else move(o.near < 2 ? 'move' : 'amove', tx, best.z);
}
function rush(r, o) { if (r.tick < 40 || r.tick % 10) return; const c = r.sense.densest(1, 10); r.command(0, far(o, c) > 5 ? { t: 'move', x: c.x, z: c.z } : { t: 'stop' }); }
function human(j) { const r = mk(j.seed, j.land, j.a, { ...j.a }), o = r.off[0][0]; for (let t = 0; t < 2; t++) r.brain[t] = new Commander(null, t, 1); while (!r.over && r.tick < 4400) { if (!o.out) (j.play === 'smart' ? smart : j.play === 'rush' ? rush : () => { })(r, o); r.step(); r.ev.length = 0; } return { w: r.over?.winner }; }
// 명령을 섞어 내리며 한 판을 두 번: 마지막 한 자리까지 같은가, 숫자가 깨지지 않는가
function twice(j) {
  const run = () => {
    const h = createHash('md5'), r = mk(j.seed, j.land, { weapon: j.weapon, skills: ['banwol', 'hoecheon'] }, { weapon: j.seed & 1 ? 'bow' : 'glaive', habit: j.habit }, {}, { ai: { level: 1 } }), o = r.off[0][0], num = q => [q.x, q.z, q.vx, q.vz, q.hp, q.mp, q.face, q.hitT, q.hitP, q.hitA, ...q.fill]; let bad = 0;
    while (!r.over && r.tick < 4400) {
      const T = r.tick, u = rand(j.seed, T, 1, 7), v = rand(j.seed, T, 2, 7), w = rand(j.seed, T, 3, 7);
      if (T % 25 === 9) { const c = [{ t: 'move', x: o.x + (u - .5) * 60, z: (v - .5) * 70 }, { t: 'amove', x: 60 * u, z: (v - .5) * 60 }, { t: 'attack', o: 0 }, { t: 'attack', s: 10 + Math.floor(v * 5) }, { t: 'stop' }, { t: 'dash', x: o.x + (u - .5) * 30, z: o.z + (v - .5) * 30 }, { t: 'auto' }][Math.floor(w * 7)]; r.command(0, c); }
      if (T % 60 === 30 && r.canCast(0, T % 120 > 60 ? 1 : 0)) r.cast(0, T % 120 > 60 ? 1 : 0, o.x + 20 * u, o.z + 20 * (v - .5));
      r.step(); r.ev.length = 0; for (const q of r.offs) for (const x of num(q)) if (!Number.isFinite(x)) bad++; if (T % 20 === 0) { h.update(Float64Array.from(r.offs.flatMap(num))); h.update(r.x); h.update(r.hp); }
    }
    return [h.digest('hex'), bad, r.tick, r.over?.winner];
  };
  return { a: run(), b: run() };
}
const WORK = { bout, solo, lone, human, twice };
if (!isMainThread) parentPort.on('message', m => { if (!m) { parentPort.close(); return; } parentPort.postMessage({ k: m.k, out: WORK[m.fn](m.job) }); });
const many = (fn, jobs, n = 4) => new Promise((ok, no) => { const out = []; let k = 0, left = jobs.length; if (!left) ok(out); for (let w = 0; w < n; w++) { const W = new Worker(fileURLToPath(import.meta.url)), next = () => { if (k < jobs.length) { W.postMessage({ fn, job: jobs[k], k }); k++; } else W.postMessage(null); }; W.on('message', m => { out[m.k] = m.out; if (--left === 0) ok(out); next(); }); W.on('error', no); next(); } });

if (isMainThread) {
  describe('장수: 명령과 손맛', () => {
    test('여덟 가지 명령을 받고, 할 수 없는 명령은 받지 않는다', () => {
      const r = mk(3), o = r.off[0][0]; put(r, o, -70, 0); assert.equal(o.driven, false); assert.equal(o.cmd, null);
      for (const c of [{ t: 'move' }, { t: 'move', x: NaN, z: 1 }, { t: 'amove', x: 1 }, { t: 'attack' }, { t: 'attack', o: 5 }, { t: 'attack', s: 99 }, { t: 'zzz' }]) assert.equal(r.command(0, c), false, JSON.stringify(c)); assert.equal(o.driven, false);
      const took = c => { assert.equal(r.command(0, c), true, JSON.stringify(c)); assert.equal(o.driven, true); };
      took({ t: 'move', x: -60, z: 5 }); assert.deepEqual({ ...o.cmd }, { t: 'move', x: -60, z: 5 }); took({ t: 'amove', x: -50, z: 0 }); assert.equal(o.cmd.t, 'amove'); took({ t: 'attack', o: 0 }); assert.equal(o.cmd.o, 0); took({ t: 'attack', s: r.squads[1][2].id }); assert.equal(o.cmd.s, r.squads[1][2].id); took({ t: 'stop' }); assert.equal(o.cmd.t, 'stop'); took({ t: 'dash', x: -40, z: 0 }); assert.equal(o.cmd.t, 'stop');
      assert.equal(r.command(0, null), true); assert.equal(o.driven, false); assert.equal(o.cmd, null); r.command(0, { t: 'stop' }); assert.equal(r.command(0, { t: 'auto' }), true); assert.equal(o.driven, false); assert.equal(r.drive, undefined, '옛 r.drive는 없다');
    });
    test('명령을 받은 다음 계산에 방향을 바꾸고 0.2초 안에 제 빠르기가 난다', t => {
      const slow = []; for (let q = 0; q < 16; q++) {
        const r = mk(q + 3), o = r.off[0][0]; put(r, o, -70, -20 + q * 2.5); r.command(0, { t: 'move', x: -90, z: -30 }); go(r, 20); const a = rand(q, 1, 1) * 6.283, dx = Math.cos(a), dz = Math.sin(a), v0 = o.vx * dx + o.vz * dz; r.command(0, { t: 'move', x: o.x + dx * 14, z: o.z + dz * 14 }); r.step(); const v1 = o.vx * dx + o.vz * dz; assert.ok(v1 > v0 + .5 || v1 > RUN * .9, `${q}번째: 다음 계산에 ${v0.toFixed(1)} → ${v1.toFixed(1)}m/s`);
        let k = 1; while (o.vx * dx + o.vz * dz < RUN * .9 && k < 30) { r.step(); k++; } slow.push(k);
      }
      t.diagnostic(`제 빠르기의 90%까지 ${mid(slow)}번 계산(가장 늦어도 ${Math.max(...slow)}번, ${(Math.max(...slow) / 30).toFixed(2)}초)`); assert.ok(Math.max(...slow) <= 6);
    });
    test('찍은 자리에 0.5m 안으로 서고, 지나쳤다가 되돌아오지 않는다', t => {
      let end = 0, back = 0, late = 0; for (let q = 0; q < 40; q++) {
        const r = mk(q + 50), o = r.off[0][0]; put(r, o, -75, 0); const a = rand(q, 2, 1) * 6.283, d = 1 + 24 * rand(q, 2, 2); r.command(0, { t: 'move', x: Math.max(-95, -75 + Math.cos(a) * d), z: Math.max(-34, Math.min(34, Math.sin(a) * d)) }); const to = { ...o.cmd }, L = far(o, to); let min = 1e9, n = 0; go(r, 200, k => { const e = far(o, to); if (e < min) min = e; back = Math.max(back, e - min); if (o.cmd.t === 'move') n = k + 1; }); assert.equal(o.cmd.t, 'idle'); end = Math.max(end, far(o, to)); late = Math.max(late, n / 30 - L / RUN);
      }
      t.diagnostic(`찍은 자리에서 가장 멀리 ${end.toFixed(2)}m, 되돌아온 거리 ${back.toFixed(2)}m, 곧장 달릴 시간보다 늦어도 ${late.toFixed(2)}초`); assert.ok(end < .5 && back < .3 && late < .6);
    });
    test('누른 채 끌거나 짧은 사이에 여러 번 찍어도 느려지지 않는다', () => {
      const r = mk(5), o = r.off[0][0], v = []; put(r, o, -72, 0); go(r, 150, k => { const a = k / 30 * 1.6; r.command(0, { t: 'move', x: o.x + Math.cos(a) * 12, z: o.z + Math.sin(a) * 12 }); if (k > 8) v.push(Math.hypot(o.vx, o.vz) / RUN); }); assert.ok(Math.min(...v) > .9, `끌 때 가장 느린 빠르기 ${pc(Math.min(...v))}`);
      const w = []; put(r, o, -72, 0); go(r, 120, k => { if (k % 4 === 0) r.command(0, { t: 'move', x: -72 + k * .4 + rand(1, k, 1) * 2, z: rand(1, k, 2) * 2 }); if (k > 10 && k < 60) w.push(Math.hypot(o.vx, o.vz) / RUN); }); assert.ok(avg(w) > .85, `여러 번 찍을 때 빠르기 ${pc(avg(w))}`);
    });
    test('숲, 강, 다리, 성문, 성안에서도 갈 수 있는 길을 찾아간다', t => {
      for (const land of ['forest', 'ford', 'bridge', 'gate', 'street', 'hill', 'camp', 'hall']) {
        let miss = 0, sum = 0, len = 0; for (let q = 0; q < 14; q++) {
          const r = mk(q * 3 + 1, land, tough, tough, one, one, { limit: 999 }), o = r.off[0][0], g = r.ground, R = (i, a, b) => a + (b - a) * rand(q, 9, i, 5); for (const S of r.sqs) S.order = 'hold'; put(r, r.off[1][0], g.xmax - 1, g.zmax - 1);
          const a = [R(1, g.xmin + 2, g.xmax - 2), R(2, 2 - g.zmax, g.zmax - 2)], b = [R(3, g.xmin + 2, g.xmax - 2), R(4, 2 - g.zmax, g.zmax - 2)]; g.fix(a[0], a[1], a[0], a[1], 1.2); g.fix(g.tx, g.tz, g.tx, g.tz, 1.2); put(r, o, g.tx, g.tz); assert.equal(r.command(0, { t: 'move', x: b[0], z: b[1] }), true); const to = { ...o.cmd }, L = far(o, to); let k = 0; while (o.cmd.t === 'move' && k < 30 * (L / RUN * 3 + 6)) { r.step(); r.ev.length = 0; k++; } if (far(o, to) > .5) miss++; else { sum += k / 30; len += L / RUN; }
        }
        t.diagnostic(`${land}: 걸린 시간은 곧장 달릴 때의 ${(sum / len).toFixed(2)}배`); assert.equal(miss, 0, `${land}에서 ${miss}번 닿지 못했다`); assert.ok(sum / len < 1.9, `${land} ${(sum / len).toFixed(2)}배`);
      }
    });
    test('우리 병사 사이에서는 90%, 에워싸려고 막아서는 적 사이에서는 3분의 1이 넘는 빠르기로 지나간다', t => {
      for (const [own, least] of [[1, .9], [0, .33]]) {
        const L = []; for (let q = 0; q < 8; q++) {
          const troop = ['sword', 'spear'][q & 1], r = mk(q * 5 + 2, 'plain', { troop, ...tough }, { troop, ...tough }), o = r.off[0][0]; r.order(0, 'hold'); r.order(1, 'hold'); go(r, 40); const S = r.squads[own ? 0 : 1].filter(s => s.n > 0), cx = avg(S.map(s => s.cx)), cz = avg(S.map(s => s.cz)), a = q * .8 + .3, dx = Math.cos(a), dz = Math.sin(a), ez = z => Math.max(-34, Math.min(34, z)); put(r, o, cx - dx * 26, ez(cz - dz * 34)); const x0 = o.x, z0 = o.z, to = { x: cx + dx * 26, z: ez(cz + dz * 34) }, m = Math.hypot(to.x - x0, to.z - z0), ux = (to.x - x0) / m, uz = (to.z - z0) / m; r.command(0, { t: 'move', ...to }); go(r, 6); const v = []; for (let k = 0; k < 400 && o.cmd.t === 'move' && o.left > 2; k++) { const px = o.x, pz = o.z; r.step(); r.ev.length = 0; if (count(r, own ? 0 : 1, o.x, o.z, 5) > 1) v.push(((o.x - px) * ux + (o.z - pz) * uz) * 30 / RUN); } if (v.length) L.push(avg(v));
        }
        t.diagnostic(`${own ? '우리 편' : '적'} 사이의 빠르기 ${pc(avg(L))}`); assert.ok(avg(L) > least, pc(avg(L)));
      }
    });
    test('적장을 찍으면 쫓아가 닿으면 서서 치고, 쓰러지면 그 자리에서 이어 싸운다', () => {
      const wound = []; for (const weapon of ['glaive', 'bow']) for (let s = 0; s < 6; s++) {
        const r = mk(9 + s * 17, 'plain', { weapon, str: 90, ...tough }, {}, one, { officers: [off({ str: 60, ...tough }), off({ str: 60, ...tough })], troops: [1, 1] }, { limit: 999 }), o = r.off[0][0], q = r.off[1][0], h0 = q.hp; put(r, o, -30, 0); put(r, q, -8, 6); put(r, r.off[1][1], 90, 30); r.command(1, { t: 'stop' }, 1); assert.ok(r.command(0, { t: 'attack', o: 0 })); let first = 0, near = 0;
        go(r, 600, k => { if (!near && far(o, q) < o.range) near = (k + 1) / 30; if (first) return; r.command(1, { t: 'move', x: q.x + Math.cos(k * .0083) * 9, z: Math.max(-30, Math.min(30, q.z + Math.sin(k * .0083) * 9)) }); if (q.hp < h0) first = k / 30; }); assert.ok(near > 0 && near < 9, `${weapon} 닿기까지 ${near.toFixed(1)}초`); assert.ok(first > 0, `${weapon} 달아나는 적장을 20초 동안 한 번도 못 맞혔다`); wound.push(first);
        r.command(1, { t: 'stop' }); go(r, 75); assert.deepEqual({ ...o.aimAt }, { o: 0 }); let v = 0; go(r, 60, () => { v = Math.max(v, Math.hypot(o.vx, o.vz)); }); assert.ok(v < .5, `${weapon} 닿은 뒤 빠르기 ${v.toFixed(2)}`); assert.ok(far(o, q) < o.range + 1); q.hp = 1; q.harm(9, 1); go(r, 3); assert.equal(o.cmd.t, 'idle');
      }
      assert.ok(avg(wound) < 10, `첫 상처까지 평균 ${avg(wound).toFixed(1)}초`);
    });
    test('적 부대를 찍으면 그 부대를 치고, 공격하며 이동은 만나는 적을 치고, 멈추면 움직이지 않는다', () => {
      { const r = mk(11, 'plain', { str: 95, ...tough }, tough), o = r.off[0][0], S = r.squads[1][1]; r.command(0, { t: 'attack', s: S.id }); let other = 0; go(r, 700, () => { other = o.cmd.t === 'attack' && o.aimAt?.i !== undefined && r.sqs[r.sq[o.aimAt.i]].id !== S.id ? other + 1 : 0; assert.ok(other < 2, '다른 부대를 겨눴다'); }); assert.ok(o.kills > 3 && S.n < S.n0, `무찌른 수 ${o.kills}`); while (!S.broken && S.n > 0 && !r.over && r.tick < 3000) { r.step(); r.ev.length = 0; } if (!r.over) { go(r, 3); assert.equal(o.cmd.t, 'idle', '부대가 무너지면 그 자리에서 이어 싸운다'); } }
      { const r = mk(12, 'plain', tough, tough), o = r.off[0][0]; r.command(0, { t: 'amove', x: GEO.front + 20, z: 5 }); go(r, 700); assert.ok(o.kills >= 2, `공격하며 이동 ${o.kills}명`); const e = mk(12, 'plain', tough, tough, {}, one), p = e.off[0][0]; put(e, e.off[1][0], 90, 30); e.command(0, { t: 'amove', x: 20, z: -20 }); go(e, 260); assert.ok(far(p, { x: 20, z: -20 }) < IDLE_FAR, '적이 없으면 끝까지 간다'); }
      { const r = mk(13, 'plain', tough, tough), o = r.off[0][0]; r.order(1, 'advance'); r.command(0, { t: 'move', x: -34, z: 0 }); go(r, 60); r.command(0, { t: 'stop' }); go(r, 12); const at = { x: o.x, z: o.z }; let m = 0; go(r, 1100, () => { m = Math.max(m, far(o, at)); }); assert.ok(m < 3, `멈춘 장수가 ${m.toFixed(2)}m 움직였다`); assert.ok(o.kills > 2, `닿는 적 ${o.kills}명`); }
    });
    test('돌진은 하던 명령을 잊지 않고, 곧 찰 때 누르면 기다렸다가 나간다', () => {
      const r = mk(14), o = r.off[0][0]; put(r, o, -80, 0); r.command(0, { t: 'move', x: -80, z: 30 }); go(r, 10); const at = { x: o.x, z: o.z }; assert.equal(r.command(0, { t: 'dash', x: -60, z: 0 }), true); assert.equal(o.cmd.t, 'move'); go(r, OFF.dashN); const d = far(o, at); assert.ok(d > 12 && d < 20, `돌진 ${d.toFixed(1)}m`); go(r, 200); assert.ok(far(o, { x: -80, z: 30 }) < .5, '가던 곳으로 마저 간다'); assert.equal(r.command(0, { t: 'dash', x: 0, z: 0 }), false, '돌진은 12초에 한 번'); while (r.tick < o.dashCd) { r.step(); r.ev.length = 0; } assert.equal(r.command(0, { t: 'dash', x: 0, z: 0 }), true); go(r, OFF.dashCd - 5); assert.ok(r.tick < o.dashCd); const n = o.dashT; assert.equal(r.command(0, { t: 'dash', x: -90, z: 0 }), true); go(r, 12); assert.ok(o.dashT > n, '기다렸다가 나간다'); assert.equal(r.command(0, { t: 'dash', x: 0, z: 0 }), false, '아직 안 찼으면 받지 않는다');
    });
  });

  describe('장수: 무장기 자리 넷', () => {
    test('Q W E는 비어 있다가 함께 차고 하나를 쓰면 셋이 함께 빈다. 쓴 것은 그 판에 다시 쓰지 못한다. R은 따로 차고, 못 쓰는 까닭을 알려 준다', () => {
      const ids = ['banwol', 'hoecheon', 'samo', 'eophwa'], r = mk(21, 'plain', { skills: ids, lv: 20 }), o = r.off[0][0], S = i => ({ ...o.slot(i) }); go(r, 1);
      assert.deepEqual(SLOT.first.slice(0, 3), SLOT.cool.slice(0, 3)); assert.ok(SLOT.cool[0] === SLOT.cool[1] && SLOT.cool[1] === SLOT.cool[2]);
      for (let i = 0; i < 4; i++) { const s = S(i); assert.equal(s.id, ids[i]); assert.equal(s.cost, costOf(ids[i], i)); assert.equal(s.stage, 1); assert.ok(s.fill < .01 && Math.abs(s.left - SLOT.first[i]) < .1, `${i}번 자리는 ${SLOT.first[i]}초 뒤에 찬다 ${s.left}`); assert.equal(s.lack, 'cool'); assert.equal(s.ready, false); assert.equal(r.canCast(0, i), false); }
      o.gauge = 100; for (let i = 0; i < 4; i++) assert.equal(S(i).lack, null); assert.equal(o.gauge, 100); const e = r.off[1][0]; assert.equal(r.cast(0, 1, e.x, e.z), true); for (const i of [0, 1, 2]) assert.equal(S(i).fill, 0, '하나를 쓰면 셋이 함께 빈다'); assert.equal(S(3).fill, 1, 'R은 그대로 차 있다'); assert.equal(S(3).lack, 'busy'); assert.equal(o.gauge, 100, '가장 많이 찬 자리의 값');
      go(r, 60); assert.equal(S(3).lack, null); assert.equal(S(1).lack, 'used'); assert.equal(S(1).left, 0); for (const i of [0, 2]) { assert.equal(S(i).lack, 'cool'); assert.equal(S(i).left, S(0).left); assert.ok(Math.abs(S(i).left - SLOT.cool[i] + 2) < .1, '쓰고 나면 cool초 뒤에 찬다'); } o.mp = 0; assert.equal(S(3).lack, 'mp'); const f = S(2).left; go(r, 30); assert.ok(S(2).left < f - .9, '1초마다 1초씩 줄어든다'); assert.equal(o.mp, 0, '기력은 판 안에서 차지 않는다');
      const p = mk(22, 'plain', { skills: ['banwol'] }).off[0][0]; assert.deepEqual({ ...p.slot(2) }, { id: null, stage: 0, fill: 0, left: 0, cost: 0, ready: false, lack: 'none' });
    });
  });

  describe('장수: 한 칼과 위험', () => {
    test('한 칼에 앞쪽의 여럿이 맞고, 맞은 병사는 모두 밀려나고 셋에 하나쯤은 날아간다', t => {
      const hits = [], kills = []; let moved = 0, flew = 0, n = 0; for (let q = 0; q < 6; q++) {
        const r = mk(q + 31, 'plain', { str: 90, ...tough }, { troop: ['sword', 'spear'][q & 1], ...tough }), o = r.off[0][0]; r.order(0, 'advance'); r.order(1, 'advance'); r.command(0, { t: 'amove', x: 60, z: 0 }); const watch = []; let last = null;
        go(r, 1300, k => { if (last && last.n) { hits.push(last.n); kills.push(last.kill); for (let i = 0; i < r.n; i++) if (r.team[i] === 1 && r.cause[i] === 2 && r.hitT[i] >= r.tick - 1 && r.hitT[i] > 0) watch.push([i, r.x[i], r.z[i], r.tick, r.st[i] === ST.AIR]); } last = null; while (watch.length && r.tick - watch[0][3] >= 12) { const [i, x, z, , f] = watch.shift(); n++; if (f) flew++; if (Math.hypot(r.x[i] - x, r.z[i] - z) > .15) moved++; } }, e => { if (e.t === 'swing' && e.team === 0) { assert.ok(e.kill <= e.n && e.p >= 0 && e.p <= 1); last = e; } });
      }
      t.diagnostic(`무력 90: 한 칼에 ${avg(hits).toFixed(1)}명 맞고(많을 때 ${Math.max(...hits)}명) ${avg(kills).toFixed(2)}명 쓰러짐. 밀려난 몫 ${pc(moved / n)}, 날아간 몫 ${pc(flew / n)}`); assert.ok(avg(hits) > 2 && Math.max(...hits) >= 4 && Math.max(...hits) <= 9); assert.ok(avg(kills) > .6 && avg(kills) <= avg(hits)); assert.ok(moved / n > .8); assert.ok(flew / n > .22);   // 몇 칼에 쓰러지는지는 round.test가 잰다
    });
    test('장수가 다치면 맞은 때와 세기와 방향이 남는다', () => {
      const r = mk(33, 'plain', tough, tough), o = r.off[0][0]; r.order(1, 'charge'); r.command(0, { t: 'amove', x: 40, z: 0 }); let n = 0, h = o.hp; go(r, 700, () => { if (o.hp < h) { n++; assert.ok(o.hitT >= r.tick - 2 && o.hitP > 0 && o.hitP <= 1 && Number.isFinite(o.hitA)); } h = o.hp; }); assert.ok(n > 10);
    });
    test('적진 한가운데에 혼자 머무는 장수는 언젠가 쓰러지고, 그 몇 초 전에 위험하다고 말한다', async t => {
      const L = (await many('lone', Array.from({ length: 16 * X }, (_, q) => ({ seed: q * 11 + 5, str: 70, troop: q & 1 ? 'spear' : 'sword' })))).filter(v => v.fell), last = mid(L.map(v => v.in5)), warn = L.map(v => v.warn).sort((a, b) => a - b); assert.ok(L.length > 9 * X, `쓰러진 판 ${L.length}`);
      t.diagnostic(`무력 70: 쓰러질 때까지 ${mid(L.map(v => v.kills))}명을 베고, 둘러싸인 채로 버틴 시간 ${last.toFixed(1)}초, 들어가서 쓰러질 때까지 ${mid(L.map(v => v.all)).toFixed(1)}초, 알린 뒤 ${warn[0].toFixed(1)}~${warn.at(-1).toFixed(1)}초`); assert.ok(warn[L.length >> 2] > 1.5, warn.map(v => v.toFixed(1)).join(' '));
    });
    test('병사 없이 나온 장수에게도 적병이 몰려간다', () => {
      for (const seed of [3, 4]) { const r = mk(seed, 'plain', { hp: 9e5, hpMax: 9e5 }, {}, { troops: [0] }, { troops: [100] }, { lab: true }), o = r.off[0][0]; put(r, o, 0, 0); r.command(0, { t: 'stop' }); r.command(1, { t: 'stop' }); r.order(1, 'charge'); let near = 0; go(r, 40 * 30, () => { near = Math.max(near, o.near); }); assert.ok(near >= 5, `둘러싼 적병 ${near}명`); }
    });
    test('보통 장수(무력 75) 혼자서는 병사 200명과 적장을 함께 이기지 못한다', async t => {
      const jobs = []; for (let q = 0; q < 3 * X; q++) for (const weapon of ['glaive', 'bow']) for (const how of ['self', 'amove', 'duel']) jobs.push({ seed: q * 97 + 11, weapon, how }); const R = await many('solo', jobs), w = R.filter(x => x.w === 0).length; t.diagnostic(`${R.length}판에 ${w}번 이김, 쓰러뜨린 수 가운데 ${mid(R.map(x => x.dead))}명`); assert.ok(w <= Math.max(2, R.length * .08), `${w}번 이겼다`);
    });
  });

  // 레벨이 낮은 장수는 약하게, 적장은 에워싸고, 크게 다친 제 장수는 지키고, 어려움의 적장은 체력과 공격력이 20% 높게
  describe('장수: 레벨, 에워싸기, 지키기, 어려움', () => {
    const angles = (r, o, t, R) => { const L = []; for (let i = 0; i < r.n; i++) if (r.team[i] === t && r.hp[i] > 0 && r.st[i] < ST.AIR && Math.hypot(r.x[i] - o.x, r.z[i] - o.z) < R) L.push(Math.atan2(r.z[i] - o.z, r.x[i] - o.x)); return L.sort((a, b) => a - b); }, gap = L => L.length ? Math.max(L[0] + Math.PI * 2 - L.at(-1), ...L.slice(1).map((a, i) => a - L[i])) : 7;
    // 제 병사 60명을 멀리 두고 홀로 나선 장수와 병사 100명(적장은 멀리)
    const alone = (seed, order) => { const r = mk(seed, 'plain', tough, tough, { troops: [60] }, { troops: [100] }, { limit: 999 }), o = r.off[0][0]; r.order(0, 'hold'); put(r, r.off[1][0], r.ground.xmax - 3, 0); r.command(1, { t: 'stop' }); r.order(1, order); r.command(0, { t: 'stop' }); go(r, 2); return { r, o, face: () => Math.min(...r.squads[1].filter(S => S.n > 0).map(S => S.x0)) }; };
    test('한 칼에 제대로 맞는 사람은 레벨과 무력을 따라 는다: 1레벨에는 하나 남짓, 30레벨에는 넷 넘게', () => {
      const m = (str, lv) => mowOf({ str, lv }); assert.ok(m(87, 1) > 1 && m(87, 1) < 1.5 && m(97, 30) > 4 && m(97, 30) < 8, `${m(87, 1)} ${m(97, 30)}`); for (const str of [30, 60, 80, 97]) for (let lv = 2; lv <= 30; lv++) assert.ok(m(str, lv) >= m(str, lv - 1)); for (const lv of [1, 10, 30]) for (let str = 31; str <= 110; str++) assert.ok(m(str, lv) >= m(str - 1, lv));
    });
    test('병사들 앞에 홀로 선 적장은 둥글게 에워싸인다. 겹치지 않고, 알림은 풀려났다가 다시 갇힐 때만 또 온다', t => {
      for (const seed of [61, 62, 63]) {
        const { r, o, face } = alone(seed, 'advance'); let rings = 0; const ev = e => { if (e.t === 'ring' && e.team === 0) { rings++; assert.ok(e.o === 0 && e.n >= RING.shut[0]); } }; put(r, o, face() - 12, 0); go(r, 270, null, ev); const L = angles(r, o, 1, 6.5), seated = r.rings.n[0]; let near = 9; for (let i = 0; i < r.n; i++) for (let j = i + 1; j < r.n; j++) if (r.seatO[i] === 0 && r.seatO[j] === 0) near = Math.min(near, Math.hypot(r.x[i] - r.x[j], r.z[i] - r.z[j]));
        t.diagnostic(`씨앗 ${seed}: 자리 맡은 병사 ${seated}명, 6.5m 안에 ${L.length}명, 가장 넓은 틈 ${gap(L).toFixed(2)}라디안, 가장 가까운 두 사람 ${near.toFixed(2)}m, 알림 ${rings}번`); assert.ok(seated >= 14 && seated <= RING.alone && L.length >= 8 && gap(L) < RING.shut[2] && near > .5); assert.equal(rings, 1, '갇혀 있는 동안에는 다시 알리지 않는다'); assert.ok(o.boxed > 1);
        put(r, o, face() - 50, 0); go(r, 120, null, ev); assert.ok(o.boxed < .5 && angles(r, o, 1, 6.5).length < 3, '멀리 빠져나가면 풀려난다'); go(r, 420, null, ev); assert.equal(rings, 2, '다시 갇히면 또 알린다');
      }
    });
    test('버티라는 명령을 받은 병사는 몇 걸음 안에 온 적장만 에워싼다. 돌진은 고리를 뚫는다', () => {
      const { r, o, face } = alone(64, 'hold'); put(r, o, face() - 11, 0); go(r, 150); assert.equal(r.rings.n[0], 0, '떨어져 있으면 제자리를 지킨다'); const S = r.squads[1].find(S => S.n > 0); put(r, o, S.x0 - 1.5, S.cz); go(r, 120); assert.ok(r.rings.n[0] >= 3 && r.rings.n[0] <= RING.alone, `나선 병사 ${r.rings.n[0]}`);
      const b = alone(65, 'advance'), q = b.o; put(b.r, q, b.face() - 12, 0); go(b.r, 270); assert.ok(q.boxed > 1); const x = q.x; b.r.command(0, { t: 'dash', x: q.x - 60, z: q.z }); go(b.r, 24); assert.ok(x - q.x > 7, `돌진으로 ${(x - q.x).toFixed(1)}m 빠져나감`);
    });
    test('두 줄이 싸우는 동안에는 적장 한 사람에게 몇 명만 나서서 앞줄이 비지 않는다', () => {
      let top = 0; for (const seed of [71, 72, 73]) { const r = mk(seed, 'plain', {}, {}, { troops: [100], ai: { level: 1 } }, { troops: [100], ai: { level: 1 } }); go(r, 45 * 30, () => { for (const o of r.offs) if (!o.out && r.men(o.team) > 20 && r.sense.count(o.team, o.x, o.z, RING.pal + 3) > 6) top = Math.max(top, r.rings.n[o.idx]); }); } assert.ok(top >= 3 && top <= RING.alone, `나선 사람 ${top}`);
    });
    test('체력이 30% 아래로 떨어진 장수는 둘레의 제 병사들이 적장과의 사이를 막아선다. 알림은 한 판에 한 번이다', t => {
      const act = hp => { const r = mk(81, 'plain', tough, { ...tough, str: 95 }, { troops: [100] }, { troops: [5] }, { limit: 999 }), [o, q] = [r.off[0][0], r.off[1][0]]; go(r, 2); const S = r.squads[0].filter(S => S.n > 0), X = Math.max(...S.map(S => S.x1)); r.order(0, 'advance'); put(r, o, X + 4, 0); put(r, q, X + 19, 0); o.hp = o.hpMax * hp; r.command(0, { t: 'stop' }); r.command(1, { t: 'attack', o: 0 }); let n = 0; go(r, 75, null, e => { if (e.t === 'guard') { n++; assert.ok(e.team === 0 && e.o === 0); } }); const dx = q.x - o.x, dz = q.z - o.z, d = Math.hypot(dx, dz) + 1e-6; let wall = 0; for (let i = 0; i < r.n; i++) if (r.team[i] === 0 && r.hp[i] > 0) { const a = ((r.x[i] - o.x) * dx + (r.z[i] - o.z) * dz) / d, s = Math.abs((r.x[i] - o.x) * dz - (r.z[i] - o.z) * dx) / d; if (a > .5 && a < Math.max(8, d) && s < 4) wall++; } const m = r.rings.m[0]; go(r, 300, null, e => { if (e.t === 'guard') n++; }); return { n, wall, m }; };
      const hurt = act(.25), well = act(.8); t.diagnostic(`다쳤을 때 나선 병사 ${hurt.m}명, 적장 쪽을 막은 ${hurt.wall}명 · 성할 때 ${well.m}명`); assert.equal(hurt.n, 1); assert.ok(hurt.m >= 6 && hurt.m <= WARD.most && hurt.wall >= 3); assert.equal(well.n, 0); assert.equal(well.m, 0);
    });
    test('어려움에서는 사람의 맞은편 장수만 체력과 공격력이 20% 높다', () => {
      const at = (difficulty, a, b) => mk(91, 'plain', {}, {}, a, b, { difficulty }).off.map(L => L[0]), mine = { mine: true }, plain = at(1, mine, {}), hard = at(2, mine, {}), none = at(2, {}, {}), easy = at(0, mine, {});
      assert.deepEqual([HARD.foe.hp, HARD.foe.atk], [[1, 1, 1.2], [1, 1, 1.2]]); for (const L of [plain, none, easy]) assert.deepEqual(L.map(o => o.brawn), [1, 1]); assert.deepEqual(hard.map(o => o.brawn), [1, 1.2]); const [, foe] = at(2, {}, mine); assert.equal(foe.brawn, 1, '사람이 오른쪽이어도 사람 편은 그대로다');
      const loss = o => { const was = o.dmgIn; o.harm(10, 2); return o.dmgIn - was; }, body = k => 1 - HARD.body * mk(91, 'plain', {}, {}, mine, {}, { difficulty: k }).hard[1]; const k = loss(hard[1]) / loss(plain[1]) * body(1) / body(2); assert.ok(Math.abs(k - 1 / 1.2) < .01, `받는 피해 ${k.toFixed(3)}`);
    });
  });

  describe('장수: 활', () => {
    const B = OFFICERS.filter(o => o.weapon === 'bow');
    test('활 든 장수 열 명이 모두 활을 쏘고, 화살은 0.7초 안에 54m까지 닿고, 1.1초에 한 발이다', () => {
      assert.equal(B.length, 10); for (const q of B) { const r = mk(41, 'plain', { ...q, ...tough, look: undefined, skills: [], items: [] }, tough), o = r.off[0][0], shot = []; assert.ok(o.bow && o.range === OFF.bow); r.order(0, 'advance'); r.order(1, 'advance'); r.command(0, { t: 'amove', x: 60, z: 0 }); go(r, 480, null, e => { if (e.t === 'shot' && e.team === 0) { shot.push(e); assert.equal(o.atkK, 'shot'); assert.ok(e.t1 - e.t0 <= 21 && e.t1 > e.t0); assert.ok(Math.hypot(e.tx - e.x, e.tz - e.z) < OFF.bow + 9); } }); assert.ok(shot.length >= 4, `${q.name} ${shot.length}발`); const gap = shot.slice(1).map((e, i) => e.t0 - shot[i].t0); assert.ok(Math.min(...gap) >= 30, `${q.name} 사이 ${Math.min(...gap)}번 계산`); }
    });
    test('한 발이 셋까지 꿰뚫고, 다 자란 무력 90이면 한 명쯤 쓰러뜨린다. 1레벨에는 두세 발에 한 명이다. 적이 바짝 붙으면 칼을 뽑는다', t => {
      const rate = lv => { let n = 0, hit = 0, kill = 0; for (let q = 0; q < 8; q++) { const r = mk(q * 7 + 3, 'plain', { str: 90, lv, weapon: 'bow', ...tough }, { troop: ['sword', 'spear', 'bow'][q % 3], ...tough }, {}, {}, { limit: 999 }), o = r.off[0][0]; r.order(0, 'hold'); r.order(1, 'hold'); go(r, 3); const f = Math.min(...r.squads[1].filter(S => S.n > 0).map(S => S.ax)); r.command(0, { t: 'move', x: f - 24, z: 0 }); while (o.cmd.t === 'move') { r.step(); r.ev.length = 0; } r.command(0, { t: 'stop' }); go(r, 600, null, e => { if (e.t === 'shothit' && e.n) { assert.ok(e.n <= 3 && e.kill <= e.n); n++; hit += e.n; kill += e.kill; } }); } assert.ok(kill <= hit); return [hit / n, kill / n]; }, [h30, k30] = rate(30), [h1, k1] = rate(1);
      t.diagnostic(`한 발에 ${h30.toFixed(2)}명 맞고 레벨 30은 ${k30.toFixed(2)}명, 레벨 1은 ${k1.toFixed(2)}명 쓰러짐`); assert.ok(h30 > 2 && h1 > 2 && k30 > .75 && k1 > .2 && k1 < k30 * .75);
      const r = mk(43, 'plain', { weapon: 'bow', ...tough }, tough), o = r.off[0][0]; r.order(1, 'advance'); r.command(0, { t: 'move', x: -34, z: 0 }); go(r, 60); r.command(0, { t: 'stop' }); const k = { shot: 0, cut: 0 }; go(r, 900, null, e => { if (e.team === 0 && e.t === 'shot') k.shot++; if (e.team === 0 && e.t === 'swing') { k.cut++; assert.equal(o.atkK, 'cut'); } }); assert.ok(k.shot > 3 && k.cut > 3, JSON.stringify(k));
    });
    test('선 적장은 맞고, 옆으로 돌진하는 적장은 빗나갈 수 있다', t => {
      const hit = dash => { let n = 0, m = 0; for (let q = 0; q < 6; q++) { const r = mk(q + 51, 'plain', { weapon: 'bow', ...tough }, tough, one, one, { limit: 999 }), o = r.off[0][0], f = r.off[1][0]; put(r, o, -20, 0); put(r, f, 5, -20); r.command(0, { t: 'attack', o: 0 }); r.command(1, { t: 'stop' }); go(r, 700, () => { if (dash && r.tick >= f.dashCd) { put(r, o, -20, 0); r.command(1, { t: 'dash', x: f.x, z: f.z > 0 ? -30 : 30 }); } }, e => { if (e.t === 'shothit' && e.team === 0) { if (dash && e.T === undefined && r.tick - f.dashT > 20) return; n++; if (e.n) m++; } }); } return m / Math.max(1, n); }; const a = hit(0), b = hit(1); t.diagnostic(`선 적장 ${pc(a)}, 돌진하는 적장 ${pc(b)}`); assert.ok(a > .95 && b < .75);
    });
    // 칼 든 장수와 병사의 세기가 바뀌면 함께 어긋난다. 그때는 officers.js의 OFF.easy(스스로 쏘는 사이) 셋만 다시 맞춘다: 활이 이기면 키우고 지면 줄인다
    // 저마다의 무장기 넷과 병종으로 잰다: 무장기 없이 활과 칼만 견주면 활이 더 세 보이지만, 실제 판에서는 늘 무장기가 있다
    test('활 든 장수도 무력이 비슷한 장수와 제 무장기로 스스로 싸우면 비슷하게 이긴다', async t => {
      const jobs = [], full = o => ({ ...o, look: undefined, hp: 200, hpMax: 200, mp: 100, items: [], lv: 10, target: null }); for (let q = 0; q < 10 * X; q++) for (const [i, o] of B.entries()) { const P = OFFICERS.filter(p => p.weapon !== 'bow' && Math.abs(p.str - o.str) < 7), L = [full(o), full(P[(q * 53 + i * 17) % P.length])], f = q & 1; jobs.push({ seed: q * 7919 + o.str * 13, a: L[f], b: L[1 - f], f, men: 100 }); }      // 레벨 10이 거느리는 만큼
      const R = await many('bout', jobs), w = avg(R.map((x, i) => V(x.w, jobs[i].f))); t.diagnostic(`활이 이긴 몫 ${pc(w)} (${R.length}판)`); assert.ok(w > (LONG ? .44 : .36) && w < (LONG ? .56 : .64), pc(w));
    });
  });

  describe('장수: 사람이 몰 때', () => {
    test('잘 몰면 스스로 싸울 때보다 낫고, 아무렇게나 뛰어들면 더 못하다', async t => {
      const good = OFFICERS.filter(o => o.str + o.lead > 145 && o.weapon !== 'bow'), jobs = []; for (let q = 0; q < 180 * X; q++) for (const play of q < 24 * X ? ['self', 'smart', 'rush'] : ['self', 'smart']) { const o = good[(q * 53 + 11) % good.length]; jobs.push({ seed: 100003 + q * 7919, play, land: ['plain', 'plain', 'hill', 'ford', 'forest'][q % 5], a: { ...o, look: undefined, hp: 200, hpMax: 200, mp: 100, items: [], lv: 10, arts: [0, 0, 0, 0], target: null, habit: null } }); }       // 무장기 없이: 손으로 모는 봇은 무장기를 쓰지 않는다
      const R = await many('human', jobs), of = p => avg(R.filter((_, i) => jobs[i].play === p).map(x => V(x.w, 0))); t.diagnostic(`스스로 ${pc(of('self'))}, 잘 몰 때 ${pc(of('smart'))}, 뛰어들기만 할 때 ${pc(of('rush'))}`); assert.ok(of('smart') > of('self') + .05); assert.ok(of('rush') < of('smart') - .15);
    });
    test('같은 씨앗과 같은 명령이면 마지막 한 자리까지 같고, 깨진 숫자가 없다', async () => {
      const jobs = []; for (let q = 0; q < 12 * X; q++) jobs.push({ seed: q * 131 + 7, land: ['plain', 'hill', 'ford', 'forest', 'bridge', 'gate', 'street', 'hall', 'camp'][q % 9], weapon: q % 3 ? 'glaive' : 'bow', habit: [null, 'charge', 'hold', 'trick', 'hunt'][q % 5] }); for (const [i, x] of (await many('twice', jobs)).entries()) { assert.deepEqual(x.a, x.b, JSON.stringify(jobs[i])); assert.equal(x.a[1], 0, `깨진 숫자 ${x.a[1]}`); assert.ok(x.a[3] !== undefined, '판이 끝난다'); }
    });
    test('사람이 직접 움직이는 장수는 맞을 때 덜 아프다. 스스로 싸울 때와 달아날 때는 그대로다', () => {
      const r = mk(3), o = r.off[0][0]; go(r, 30); const hit = why => { o.air = o.safe = 0; const was = o.dmgIn; o.harm(10, why); return o.dmgIn - was; }, own = [0, 1, 3].map(hit);
      assert.equal(o.driven, false); r.command(0, { t: 'stop' }); assert.equal(o.driven, true); [0, 1, 3].forEach((why, i) => assert.ok(Math.abs(hit(why) - own[i] * OFF.hand) < 1e-9, `까닭 ${why}: ${hit(why)}`));
      r.command(0, null); assert.equal(o.driven, false); [0, 1, 3].forEach((why, i) => assert.ok(Math.abs(hit(why) - own[i]) < 1e-9)); assert.ok(OFF.hand > .5 && OFF.hand < 1);
    });
    test('판과 판 사이에 저장한 전투를 이어 해도 활 든 장수와 자리 넷이 그대로다', () => {
      const pick = id => ({ ...OFFICERS.find(o => o.id === id), hp: 200, hpMax: 200, mp: 100, items: [], target: null }), set = { seed: 77, zones: ['plain', 'forest', 'ford', 'hill', 'plain'].map(terrain => ({ terrain, up: terrain === 'hill' ? 1 : null })), per: 1, sides: [['huangzhong', 'zhaoyun', 'taishici'], ['xiahouyuan', 'xuchu', 'zhangliao']].map((ids, t) => ({ faction: t ? 'cao' : 'liu', human: false, officers: ids.map(pick), troops: ids.map(() => 200), plan: { style: 'base' }, tactic: null, level: 1 })) };
      const play = b => { for (let t = b.turn(); t !== null; t = b.turn()) b.autoChoose(t); const r = b.begin(); assert.equal(r.off[0][0].bow, r.off[0][0].weapon === 'bow'); while (!r.over) { r.step(); r.ev.length = 0; } b.finish(); return [r.over.winner, r.tick, ...r.offs.map(o => o.hp)]; };
      const a = new Battle(set); play(a); const b = Battle.load(JSON.parse(JSON.stringify(a.save()))); while (!a.result) assert.deepEqual(play(a), play(b)); assert.deepEqual(b.result.winner, a.result.winner);
    });
  });
}
const IDLE_FAR = 4.6;
