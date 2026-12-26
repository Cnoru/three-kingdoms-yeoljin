// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 한 판(Round)의 시험. 규칙마다 하나씩 있다. 판은 일꾼 4개가 나누어 푼다.
// 실행:        node --test game/test/round.test.mjs          (2~3분)
// 하나만:      node --test --test-name-pattern="성문" game/test/round.test.mjs
// 숫자를 고친 뒤: LONG=1을 붙인다. 판 수가 10배라서 승률이 ±5% 안으로 잡힌다. 오래 걸리니 하나씩 돌린다.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { Round } from '../src/battle/round.js';
import { BasicBrain } from '../src/battle/brain.js';
import { Commander } from '../src/battle/ai.js';
import { COMMANDS, GEO, ST, TYPE } from '../src/battle/const.js';
import { OFF } from '../src/battle/officers.js';
import { LANES, laneOf, spirit } from '../src/battle/squads.js';
import { flyT } from '../src/battle/arrows.js';
import { rand } from '../src/battle/rand.js';
import { KITS, KIT_OF } from '../src/data/kits.js';
import { autoArts, menAt } from '../src/data/growth.js';
import { SKILLS, costOf, energyOf } from '../src/data/skills.js';
import { STYLES } from '../src/battle/plan.js';

const X = process.env.LONG === '1' ? 10 : 1;
const TROOPS = ['sword', 'spear', 'bow'], MOULDS = Object.keys(STYLES), LANDS = ['plain', 'hill', 'ford', 'forest', 'bridge', 'gate', 'street', 'hall', 'camp'], IDS = Object.keys(SKILLS);
const down = s => s === ST.DEAD || s === ST.GONE;

// ── 판 만들기 ──
const off = (o = {}) => ({ id: 'x', name: '장수', str: 85, lead: 80, int: 60, troop: 'sword', habit: null, lv: 10, skills: ['banwol'], hp: 200, hpMax: 200, mp: 100, items: [], target: null, ...o });
const side = (o = {}, s = {}) => ({ officers: [off(o)], troops: [200], plan: { style: 'base' }, tactic: null, ai: { level: 1 }, spirit: 0, edge: 0, ...s });
// 아무도 지휘하지 않는 판. 명령을 하나씩 내려 볼 때 쓴다
const calm = (a = {}, b = {}, more = {}) => new Round({ seed: 7, zone: { terrain: 'plain' }, sides: [side(a, { ai: null }), side(b, { ai: null })], ...more });
const go = (r, sec) => { const end = r.tick + Math.round(sec * 30); while (r.tick < end) { r.step(); r.ev.length = 0; } return r; };

// ── 일꾼이 하는 일 ──
// 한 가지 명령만 되풀이하는 지휘. 무장기는 쓴다
class Only {
  constructor(cmd) { this.cmd = cmd; this.b = new BasicBrain(1); }
  think(r, t) { if (r.tick === 15) r.order(t, this.cmd); if (r.tick % 10 === 0) for (let k = 0; k < r.off[t].length; k++) this.b.skill(r, t, k); }
}
// 한 판을 끝까지 돌린다. a, b 병종 / fa, fb 짠 모양 / sa, sb 무력 / pa, pb 한 가지만 하는 지휘('ai'는 판단하는 적장) / plain 무장기 없이
const four = q => KITS[['blade', 'spear', 'brute', 'rider'][q % 4]].skills;
function play(c) {
  if (c.per) return field(c);
  const r = new Round({ seed: c.seed, zone: { terrain: c.land || 'plain', up: c.up ?? null, home: c.home ?? null }, sides: [side({ troop: c.a, str: c.sa ?? 85, ...(c.plain && { skills: [] }), ...(c.kit !== undefined && { skills: four(c.kit) }) }, { plan: { style: c.fa || 'base' } }), side({ troop: c.b, str: c.sb ?? 85, ...(c.plain && { skills: [] }), ...(c.kit !== undefined && { skills: four(c.kit + 1) }) }, { plan: { style: c.fb || 'base' } })] });
  [c.pa, c.pb].forEach((p, t) => { if (p) r.brain[t] = p === 'ai' ? new Commander(null, t, 1) : new Only(p); });
  while (!r.over && r.tick < 4600) { r.step(); r.ev.length = 0; }
  const s = r.stats;
  return { w: r.over?.winner ?? -9, how: r.over?.how, sec: r.tick / 30, cut: [0, 1].map(t => s[t].officer / Math.max(1, s[t].officer + s[t].soldiers + s[t].arrow)) };
}
// 게임에서 벌어지는 그대로의 판: per 편마다 장수의 수, lv 레벨(병사도 무장기도 레벨대로), 판단하는 적장끼리. 두 편이 같은 갈래의 장수와 같은 모양으로 서고 병종만 다르다
const CREW = ['blade', 'spear', 'guard', 'brute', 'sage', 'schemer', 'civil', 'beauty', 'mystic', 'nanman', 'rider', 'archer'].map(k => [k, Object.keys(KIT_OF).find(q => KIT_OF[q] === k && !KITS[q])]);
function field(c) {
  const men = menAt(c.lv), hp = 160 + 4 * c.lv, make = troop => ({ officers: Array.from({ length: c.per }, (_, k) => { const [kit, id] = CREW[(c.kit + k * 5) % 12]; return off({ id, str: 80, lead: 80, int: 80, troop, lv: c.lv, skills: [...KITS[kit].skills], arts: autoArts(id, c.lv), hp, hpMax: hp }); }), troops: Array(c.per).fill(men), plan: { style: MOULDS[c.kit % MOULDS.length] }, tactic: null, ai: { level: 1 }, spirit: 0, edge: 0 });
  const r = new Round({ seed: c.seed, zone: { terrain: 'plain' }, sides: [make(c.a), make(c.b)], limit: 125 }); [0, 1].forEach(t => { r.brain[t] = new Commander(null, t, 1); }); while (!r.over && r.tick < 4600) { r.step(); r.ev.length = 0; } return { w: r.over?.winner ?? -9, how: r.over?.how, sec: r.tick / 30, cut: [0, 0] };
}
// 아무렇게나 짠 진: 부대마다 자리와 병종과 대열이 제멋대로다
const wild = R => ({ lanes: [0, 1, 2].map(k => ({ off: null, seats: Array.from({ length: 8 }, (_, i) => { const u = j => R(k * 60 + i * 6 + j); return u(0) < .15 ? null : { f: -70 * u(1), l: 70 * u(2) - 35, kind: [null, 'sword', 'spear', 'bow'][Math.floor(4 * u(3))], row: Math.floor(26 * u(4)), gap: [.85, 1, 1.5][Math.floor(3 * u(5))], shape: ['rows', 'wedge', 'ring'][Math.floor(3 * R(k * 60 + i * 6 + 400))] }; }) })) });
// 아무 설정으로 만든 판. 사람이 맡은 편은 아무 명령이나 내리고, 장수를 아무렇게나 몰고, 무장기도 아무 데나 쓴다
function fuzz({ seed }) {
  const R = i => rand(seed, 3, i, 700), any = (L, i) => L[Math.floor(R(i) * L.length)], ok = v => Number.isFinite(v);
  const land = LANDS[seed % LANDS.length], per = R(1) < .2 ? 2 : 1, each = f => Array.from({ length: per }, (_, k) => f(k)), bad = [];
  const make = t => {
    const q = i => 20 + t * 40 + i;
    return {
      officers: each(k => off({ id: 'o' + t + k, str: 40 + 60 * R(q(2 + k)), lead: 30 + 70 * R(q(4 + k)), int: 20 + 80 * R(q(6 + k)), troop: any(TROOPS, q(8 + k)), lv: 1 + Math.floor(20 * R(q(10 + k))), hp: 40 + 160 * R(q(12 + k)), mp: 100 * R(q(14 + k)), skills: [any(IDS, q(16 + k)), any(IDS, q(18 + k))] })),
      troops: each(k => 20 + Math.floor(180 * R(q(20 + k)))), plan: R(q(26)) < .4 ? wild(i => R(q(100 + i))) : { style: any(MOULDS, q(22)) }, tactic: R(q(23)) < .3 ? 'gyeokmun' : null,
      ai: R(q(0)) < .5 ? { level: Math.floor(R(q(1)) * 3) } : null, spirit: R(q(24)) < .3 ? 1 : 0, edge: any([0, 0, .06, .12], q(25)),
    };
  };
  const r = new Round({ seed, zone: { terrain: land, up: land === 'hill' ? +(R(2) < .5) : null, home: any([null, 0, 1], 3), wall: 100 * R(4), broken: R(5) < .3 }, sides: [make(0), make(1)], difficulty: Math.floor(3 * R(6)) }), g = r.ground;
  const say = m => { if (bad.length < 3) bad.push(`씨앗 ${seed} ${land} ${(r.tick / 30).toFixed(1)}초: ${m}`); };
  const outside = (a, b) => a < g.xmin - .01 || a > g.xmax + .01 || Math.abs(b) > g.zmax + .01;
  while (!r.over && r.tick < 4600) {
    const T = r.tick, U = (t, s) => rand(seed, T, t, s);
    for (let t = 0; t < 2; t++) if (!r.sides[t].ai) {
      if (T % 40 === 10 + t) { let c = COMMANDS[Math.floor(U(t, 701) * COMMANDS.length)]; if (c === 'withdraw' && (T < 1200 || U(t, 702) < .8)) c = 'advance'; r.order(t, c, U(t, 703) < .5 ? undefined : 0); }
      if (T % 25 === 5 + t) { const u = U(t, 704), w = U(t, 705) * 6.283; const p = { x: 100 * Math.cos(w), z: 40 * Math.sin(w) }; r.command(t, [null, { t: 'move', ...p }, { t: 'amove', ...p }, { t: 'dash', ...p }, { t: 'attack', o: 0 }, { t: 'attack', s: (1 - t) * 10 + Math.floor(5 * U(t, 708)) }, { t: 'stop' }][Math.floor(7 * u)], 0); }
      if (T % 30 === 20 + t) for (let k = 0; k < per; k++) for (let i = 0; i < 2; i++) r.cast(t, i, 100 * U(t, 706) - 50, 60 * U(t, 707) - 30, k);
    }
    r.step(); r.ev.length = 0;
    if (r.tick % 15) continue;
    for (let i = 0; i < r.n; i++) {
      if (down(r.st[i])) continue;
      if (![r.x[i], r.z[i], r.y[i], r.hp[i], r.face[i]].every(ok)) { say(`${i}번 병사의 값이 숫자가 아니에요`); break; }
      if (outside(r.x[i], r.z[i])) { say(`${i}번 병사가 밖으로 나갔어요 (${r.x[i].toFixed(1)}, ${r.z[i].toFixed(1)})`); break; }
    }
    for (const o of r.offs) if (!o.absent && !o.out && (![o.x, o.z, o.hp, o.mp, o.gauge, o.face].every(ok) || outside(o.x, o.z))) say('장수의 값이 이상하거나 밖으로 나갔어요');
    for (const S of r.sqs) if (![S.morale, S.stamina, S.cx, S.cz].every(ok) || S.n < 0 || S.n > S.n0) say(`부대의 값이 이상해요 (${S.n}/${S.n0}명)`);
  }
  if (!r.over) say('끝나지 않았어요');
  else { for (let q = 0; q < 60; q++) r.step(); if (r.over.left.some(v => !ok(v) || v < 0)) say('남은 병사 수가 이상해요'); }
  return { bad, land, how: r.over?.how, sec: r.tick / 30 };
}
// 같은 판을 두 번 돌려서 병사 하나하나의 자리까지 견준다. 한 번은 전장을 들여다보는 함수를 섞어 부른다
function twice({ q }) {
  const run = peek => {
    const r = new Round({ seed: 11 + q, zone: { terrain: LANDS[q], up: LANDS[q] === 'hill' ? 1 : null, home: q % 2 }, sides: [side({ troop: TROOPS[q % 3], skills: [IDS[q * 2]] }), side({ troop: TROOPS[(q + 1) % 3], skills: [IDS[q * 2 + 1]] })] }), h = createHash('md5');
    while (!r.over && r.tick < 1500) {
      if (r.tick === 200) { r.command(0, { t: 'amove', x: 60, z: 10 }); r.command(0, { t: 'dash', x: 20, z: 0 }); }
      if (r.tick === 320) r.command(0, null);
      if (peek && r.tick % 40 === 0) { r.sense.densest(1); r.sense.state(0); r.sense.bestAim(0, 0); r.sense.flanks(1); }
      r.step(); r.ev.length = 0;
      for (const k of ['x', 'z', 'hp', 'st', 'face']) h.update(r[k].slice(0, r.n));
    }
    return h.digest('hex');
  };
  return { land: LANDS[q], same: run(false) === run(true) };
}
// 두 장수가 붙어 서서 끝까지 겨룬다. 이긴 쪽을 돌려준다
function duel({ seed, sa, sb }) {
  const r = new Round({ seed, zone: { terrain: 'plain' }, sides: [side({ str: sa }, { ai: null, troops: [5] }), side({ str: sb }, { ai: null, troops: [5] })], limit: 900 }), L = [r.off[0][0], r.off[1][0]];
  while (!r.over) { L.forEach((o, t) => { r.command(t, { t: 'stop' }); o.x = t ? 2 : -2; o.z = 0; }); r.step(); r.ev.length = 0; }
  return { w: r.over.winner, how: r.over.how, sec: r.tick / 30 };
}
// 가만히 선 200명에게 무장기를 한 번 쓴다. cmd: hold 그대로 / gather 모인 적 / scatter 흩어진 적
function blast({ id, cmd, q }) {
  const r = calm({ skills: [id], str: 90 }, {}, { seed: q * 13 + 5 }), o = r.off[0][0], ring = ['ring', 'spin'].includes(SKILLS[id].shape.k);
  r.order(1, 'hold'); if (cmd !== 'hold') r.order(1, cmd); go(r, 6);
  const front = Math.min(...r.squads[1].filter(S => Math.abs(S.az) < 15).map(S => S.ax));
  o.x = o.px = ring ? front + 4.2 : front - 2.7; o.z = o.pz = 0; r.command(0, { t: 'stop' }); go(r, .03); o.gauge = 100; o.mp = o.mpMax;
  const a = r.sense.bestAim(0, 0), can = r.canCast(0, 0), did = r.cast(0, 0, a.ax, a.az), T = r.tick, mp = o.mp, fill = o.slot(0).fill; let n = null, hits = 0, first = 0;
  for (let k = 0; k < 400 && n === null; k++) { r.step(); for (const e of r.ev) { if (e.t === 'hit') { hits++; first ||= r.tick - T; } if (e.t === 'skillend') n = e.n; } r.ev.length = 0; }
  return { can, did, n, hits, first, mp, fill };
}
// 싸우는 모습을 숫자로 잰다: 겹친 사람, 등지고 미끄러지는 사람, 적 뒤에 섞여 든 사람, 전선의 휨과 움직인 폭
function shape({ seed, a, b }) {
  const r = new Round({ seed, zone: { terrain: 'plain' }, sides: [side({ troop: a }), side({ troop: b })] }), gone = s => s >= ST.AIR && s <= ST.GONE, M = { men: 0, over: 0, moves: 0, slide: 0, front: 0, mix: 0, bend: [], mid: [] };
  while (!r.over && r.tick < 3350) {
    r.step(); r.ev.length = 0;
    if (r.tick % 10) continue;
    const L = r.lane, xs = [];
    for (let k = 0; k < LANES; k++) if (L[0][k] > -900 && L[1][k] > -900 && L[0][k] + L[1][k] > -7) xs.push((L[0][k] - L[1][k]) / 2);
    if (xs.length > 6) { const m = xs.reduce((p, q) => p + q) / xs.length; M.mid.push(m); M.bend.push(Math.sqrt(xs.reduce((p, q) => p + (q - m) ** 2, 0) / xs.length)); }
    for (let i = 0; i < r.n; i++) {
      if (gone(r.st[i])) continue; M.men++;
      const vx = (r.x[i] - r.px[i]) * 30, vz = (r.z[i] - r.pz[i]) * 30, v = Math.hypot(vx, vz), t = r.team[i];
      if (v > 1.9) { M.moves++; if ((vx * Math.cos(r.face[i]) - vz * Math.sin(r.face[i])) / v < .35) M.slide++; }
      for (let j = 0; j < r.n; j++) if (j !== i && !gone(r.st[j]) && Math.hypot(r.x[i] - r.x[j], r.z[i] - r.z[j]) < 1) { M.over++; break; }
      const e = L[1 - t][laneOf(r.z[i])]; if (e > -900) { M.front++; if (r.x[i] * (t ? -1 : 1) > -e + 4.2) M.mix++; }
    }
  }
  return M;
}

// 장수 한 명(무장기, 돌진, 제 병사 없음)이 병사 men명(칼과 창 반씩, 돌격, 장수 없음)과 싸운다. 사람이 "공격하며 가기"를 한 번 누른 셈이다. 모두 쓰러뜨렸나, 한 칼에 몇이 쓰러졌나, 위험하다는 말이 쓰러지기 몇 초 전에 나왔나
function lone({ seed, str, lv, men = 100 }) {
  const hp = 120 + str / 2 + 4 * lv, r = new Round({ seed, zone: { terrain: 'plain', foot: 9999 }, sides: [side({ str, lv, hp, hpMax: hp, skills: [] }, { ai: null, troops: [1] }), side({}, { ai: null, officers: [off({ id: 'a', lv, lead: 75, skills: [] }), off({ id: 'b', lv, lead: 75, troop: 'spear', skills: [] })], troops: [men >> 1, men - (men >> 1)] })], limit: 9999 }), o = r.off[0][0]; let from = 0, warn = 0, kill = 0, cuts = 0;
  for (let i = 0; i < r.n; i++) if (!r.team[i]) r.hurt(i, 999, 1); for (const q of r.off[1]) q.out = q.absent = true; r.judge = () => { if (r.tick % 15 === 0) { r.ringed(); r.join(); } }; r.order(1, 'charge');
  while (o.hp > 0 && r.men(1) > 0 && r.tick < 3600) {
    if (r.tick === 15) r.command(0, { t: 'amove', x: 45, z: 0 }); r.step(); if (!from && o.near > 2) from = r.tick;
    for (const e of r.ev) { if (e.t === 'swing' && e.n) { kill += e.kill; cuts++; } if (e.t === 'say' && e.key === 'hurt') warn ||= r.tick; } r.ev.length = 0;
  }
  return { kills: o.kills, alive: o.hp > 0, sec: (r.tick - from) / 30, kill, cuts, warn: o.hp > 0 ? null : warn ? (r.tick - warn) / 30 : 0 };
}

// 한쪽은 돌격만 한다. 3초 동안 거의 움직이지 못한 대와, 제자리에서 7m 넘게 떨어진 채 둘레에 적도 없이 멈춰 선 병사를 센다
function stick({ land, foe, q, team }) {
  const kind = t => TROOPS[(q * (t === team ? 7 : 5) + (t === team ? team : 1)) % 3], r = new Round({ seed: 100 + q * 17 + team, zone: { terrain: land, up: land === 'hill' ? q % 2 : null, home: 1 - team }, sides: [0, 1].map(t => side({ troop: kind(t) }, { ai: null, plan: { style: MOULDS[(q + t * 2) % MOULDS.length] } })) }), M = { squads: 0, stand: 0, men: 0, lost: 0, far: 0 }, H = [];
  r.order(team, 'charge'); r.order(1 - team, foe);
  while (!r.over && r.squads[1 - team].reduce((a, S) => a + S.n, 0) > 40) {                      // 적이 얼마 남지 않으면 다섯 대가 한곳을 에워싸고 기다리게 되므로 거기까지만 센다
    r.step(); r.ev.length = 0; if (r.tick % 30) continue; H.push({ x: r.x.slice(), z: r.z.slice(), c: r.squads[team].map(S => [S.cx, S.cz]) }); if (H.length < 4) continue; const P = H.shift();
    for (const S of r.squads[team]) if (S.n > 0) { M.squads++; if (S.engF < .1 && Math.hypot(S.cx - P.c[S.i][0], S.cz - P.c[S.i][1]) < 1.4 && !r.squads[team].some(Q => Q !== S && Q.n > 0 && (Q.cx - S.cx) * S.dir > 1 && (Q.cx - S.cx) * S.dir < 16 && Math.abs(Q.cz - S.cz) < 9)) M.stand++; }                     // 우리 부대 바로 뒤에서 차례를 기다리는 것은 막힌 것이 아니다
    for (let i = 0; i < r.n; i++) {
      const S = r.sqs[r.sq[i]]; if (r.team[i] !== team || down(r.st[i]) || r.hp[i] <= 0) continue; M.men++; if (Math.hypot(r.x[i] - P.x[i], r.z[i] - P.z[i]) > .85) continue;
      const l = (r.file[i] - (S.F - 1) / 2) * S.fs, a = -r.rank[i] * S.rs, d = Math.hypot(S.ax + S.ux * a - S.uz * l - r.x[i], S.az + S.uz * a + S.ux * l - r.z[i]); if (d < Math.max(7, S.rs * 1.67)) continue;                   // 제자리에서 두 줄 가까이 떨어졌나(기병은 줄 사이가 넓다)
      let near = false; for (let j = 0; j < r.n && !near; j++) near = r.team[j] !== team && r.hp[j] > 0 && !down(r.st[j]) && Math.hypot(r.x[j] - r.x[i], r.z[j] - r.z[i]) < 5.9; if (!near) { M.lost++; M.far = Math.max(M.far, d); }
    }
  }
  return M;
}

const WORK = { play, fuzz, twice, duel, blast, shape, lone, stick };
if (!isMainThread) parentPort.on('message', L => parentPort.postMessage(L.map(c => WORK[c.do](c))));
else describe('한 판', { concurrency: true }, () => {
  // 시험마다 제 판을 줄에 세우고, 노는 일꾼이 몇 개씩 가져가 푼다
  const line = [], crew = [];
  const feed = w => { const j = w.job = line.shift(); if (j) { w.ref(); w.postMessage(j.L); } else w.unref(); };
  const hire = () => { const w = new Worker(fileURLToPath(import.meta.url)); w.on('message', v => { const j = w.job; feed(w); j.done(v); }); w.on('error', e => w.job?.fail(e)); crew.push(w); return w; };
  const run = (kind, list, chunk = 3) => new Promise((ok, fail) => {
    const out = []; let left = list.length;
    for (let a = 0; a < list.length; a += chunk) line.push({ L: list.slice(a, a + chunk).map(c => ({ do: kind, ...c })), fail, done: v => { v.forEach((q, i) => { out[a + i] = { ...q, c: list[a + i] }; }); if ((left -= v.length) === 0) ok(out); } });
    while (crew.length < 4) hire(); for (const w of crew) if (!w.job) feed(w);
  });
  const many = (n, f) => Array.from({ length: n }, (_, q) => ({ seed: 1000 + q * 7919, ...f(q) }));
  const share = (L, f) => L.filter(f).length / Math.max(1, L.length), pc = v => (100 * v).toFixed(0) + '%', mid = L => [...L].sort((a, b) => a - b)[L.length >> 1];
  const tol = (n, k = 3) => k * Math.sqrt(.25 / n);                      // 판 수에 따라 우연히 흔들리는 폭의 k배

  // ── 판이 늘 끝나고, 공평하고, 되풀이된다 ──
  const wild = async (t, from) => {
    const L = await run('fuzz', Array.from({ length: 150 }, (_, q) => ({ seed: from + q }))), how = {}; for (const v of L) how[v.how] = (how[v.how] || 0) + 1;
    t.diagnostic('끝난 까닭 ' + JSON.stringify(how));
    assert.deepEqual(L.flatMap(v => v.bad), []); assert.ok(L.every(v => v.sec <= 151)); assert.ok(LANDS.every(l => L.some(v => v.land === l)));
  };
  test('아무 땅, 아무 병종, 아무 명령으로 150판을 돌려도 150초 안에 끝나고 아무도 밖으로 나가지 않는다', t => wild(t, 100));
  test('다른 씨앗으로 다시 150판을 돌려도 제때 끝나고 아무도 밖으로 나가지 않는다', t => wild(t, 250));
  const even = async (t, kinds) => {
    const L = await run('play', kinds.flatMap(a => many(36 * X, () => ({ a, b: a })))), left = q => share(q, v => v.w === 0) + share(q, v => v.w === -1) / 2;
    for (const a of kinds) { const q = L.filter(v => v.c.a === a), p = left(q); t.diagnostic(`${a} 왼쪽 ${pc(p)} (${q.length}판)`); assert.ok(Math.abs(p - .5) < tol(q.length), `${a}: 왼쪽이 ${pc(p)}`); }
    assert.ok(Math.abs(left(L) - .5) < tol(L.length, 2.6), `모두 합쳐 왼쪽이 ${pc(left(L))}`);
    const C = L.filter(v => v.c.a !== 'bow').flatMap(v => v.cut); if (!C.length) return; const cut = mid(C); t.diagnostic(`장수의 칼이 쓰러뜨린 몫 ${pc(cut)}`); assert.ok(cut > .16 && cut < .36, `장수의 칼이 쓰러뜨린 몫은 4분의 1 안팎이어야 하는데 ${pc(cut)}`);
  };
  test('힘이 같으면 왼쪽과 오른쪽이 반반씩 이긴다: 칼방패와 창병', t => even(t, ['sword', 'spear']));
  test('힘이 같으면 왼쪽과 오른쪽이 반반씩 이긴다: 궁병', t => even(t, ['bow']));
  const alike = async (a, b) => { for (const v of await run('twice', LANDS.map((_, q) => ({ q })).slice(a, b), 1)) assert.ok(v.same, v.land + '에서 두 번 돌린 판이 달라요'); };
  test('씨앗과 명령이 같으면 마지막 한 자리까지 똑같다: 들판, 언덕, 여울, 숲, 다리', () => alike(0, 5));
  test('씨앗과 명령이 같으면 마지막 한 자리까지 똑같다: 성문, 거리, 궁, 진영', () => alike(5, 9));
  test('1초에 30번 계산해도 넉넉할 만큼 빠르다', t => {
    const L = [0, 1, 2].map(g => { const r = new Round({ seed: 60 + g, zone: { terrain: 'plain' }, sides: [side(), side({ troop: g ? 'bow' : 'spear' })] }), M = []; while (!r.over && r.tick < 1200) { const a = performance.now(); r.step(); M.push(performance.now() - a); r.ev.length = 0; } return mid(M); });
    t.diagnostic(`한 번 계산에 ${Math.min(...L).toFixed(3)}ms (400명, 장수 2명)`); assert.ok(Math.min(...L) < .5);
  });

  // ── 싸움답게 보인다 ──
  test('전선이 서고, 휘고, 움직인다. 겹치거나 섞이거나 미끄러지지 않는다', async t => {
    const L = await run('shape', many(8, q => ({ a: TROOPS[q % 2], b: TROOPS[q % 2] })), 1), sum = k => L.reduce((a, v) => a + v[k], 0), bend = mid(L.flatMap(v => v.bend)), move = mid(L.map(v => Math.max(...v.mid) - Math.min(...v.mid)));
    t.diagnostic(`겹침 ${(100 * sum('over') / sum('men')).toFixed(2)}% 섞임 ${(100 * sum('mix') / sum('front')).toFixed(2)}% 미끄러짐 ${(100 * sum('slide') / sum('moves')).toFixed(1)}% | 전선이 휜 폭 ${bend.toFixed(1)}m, 움직인 폭 ${move.toFixed(1)}m`);
    assert.ok(sum('over') < sum('men') * .01); assert.ok(sum('mix') < sum('front') * .04); assert.ok(sum('slide') < sum('moves') * .04); assert.ok(bend > .8 && bend < 8); assert.ok(move > 3 && move < 26);
  });

  test('돌격한 부대는 어느 땅에서도 막혀 서 있지 않고, 병사가 물가나 나무에 끼지 않는다', async t => {
    const L = await run('stick', LANDS.slice(0, 8).flatMap(land => ['hold', 'charge'].flatMap(foe => Array.from({ length: 2 * X }, (_, q) => ({ land, foe, q: q + 1, team: q % 2 })))), 1), sum = (q, k) => q.reduce((a, v) => a + v[k], 0);
    for (const land of LANDS.slice(0, 8)) { const q = L.filter(v => v.c.land === land), a = sum(q, 'stand') / sum(q, 'squads'), b = sum(q, 'lost') / sum(q, 'men'); t.diagnostic(`${land} 서 있는 부대 ${(100 * a).toFixed(1)}%, 홀로 멈춘 병사 ${(100 * b).toFixed(2)}%, 가장 멀리 ${Math.max(...q.map(v => v.far)).toFixed(0)}m`); assert.ok(a < .08, `${land} 서 있는 부대 ${pc(a)}`); }
    assert.ok(sum(L, 'stand') < sum(L, 'squads') * .05); assert.ok(sum(L, 'lost') < sum(L, 'men') * .003);
  });

  // ── 유불리 ──
  // 게임에서 벌어지는 그대로(무장기를 쓰고, 레벨대로 병사를 이끌고) 병종만 다른 판. 앞이 이기는 짝과 그 비율. 짝마다는 판이 적어 크게 어긋난 것만 잡고, 병종마다 모은 몫으로 더 좁게 본다. 숫자를 고친 뒤에는 LONG=1로 잰다
  const WINS = [['spear', 'sword', .55], ['bow', 'spear', .6], ['sword', 'bow', .6]];      // 둘씩 나선 싸움에서 셋 다 60%쯤이 되게 맞춘 상성(ADV, ADV_TWO). 한 장수씩 나서면 창이 칼에게 조금 덜 이긴다
  const kinds = async (t, per, n, W) => {
    const L = await run('play', W.flatMap(([a, b]) => many(n * X, q => ({ ...(q % 2 ? { a: b, b: a, good: 1 } : { a, b, good: 0 }), k: a + b, per, lv: [1, 10, 20][(q >> 1) % 3], kit: q >> 1 }))));
    for (const k of TROOPS) { const P = W.filter(([a, b]) => a === k || b === k); if (P.length < 2) continue; const q = L.filter(v => v.c.a === k || v.c.b === k), p = share(q, v => (v.w === 0 ? v.c.a : v.w === 1 ? v.c.b : '') === k), want = P.reduce((s, [a, , w]) => s + (a === k ? w : 1 - w), 0) / P.length; t.diagnostic(`${k} 모두 ${pc(p)} (기준 ${pc(want)}, ${q.length}판)`); assert.ok(Math.abs(p - want) < tol(q.length, 2.6) + .04, `${k} 모두 ${pc(p)}`); }
    for (const [a, b, want] of W) { const q = L.filter(v => v.c.k === a + b), p = share(q, v => v.w === v.c.good); t.diagnostic(`${a} > ${b} ${pc(p)} (기준 ${pc(want)}, ${q.length}판, 레벨 1/10/20 ${[1, 10, 20].map(l => pc(share(q.filter(v => v.c.lv === l), v => v.w === v.c.good))).join(' ')})`); assert.ok(Math.abs(p - want) < tol(q.length, 2.6) + .04, `${a} > ${b} ${pc(p)}`); }
  };
  test('병종 상성은 뚜렷하되 어느 병종도 헛되지 않다: 한 장수씩 나선 싸움', t => kinds(t, 1, 18, WINS));
  test('두 장수씩 나서서 겹겹이 서도 활은 너무 세지도 약하지도 않다', t => kinds(t, 2, 18, WINS.filter(q => q.includes('bow'))));      // 겹겹이 선 싸움의 화살은 K.dense와 ADV_TWO가 맞춘다
  // 짠 모양의 세기: 들판에서 두 겹을 이기는 비율. 어느 모양도 늘 이기거나 늘 지지 않는다(셈이 고르는 모양이 뜻을 가지려면 저마다 쓸 데가 있어야 한다)
  test('어느 모양으로 짜도 들판에서 해볼 만하고, 두 겹보다 훨씬 센 모양은 없다', async t => {
    const L = await run('play', MOULDS.filter(m => m !== 'base').flatMap(m => many(30 * X, q => ({ a: TROOPS[q % 3], b: TROOPS[Math.floor(q / 3) % 3], pa: 'ai', pb: 'ai', kit: q, m, ...(q % 2 ? { fa: 'base', fb: m, good: 1 } : { fa: m, fb: 'base', good: 0 }) }))));
    for (const m of MOULDS) { const q = L.filter(v => v.c.m === m); if (!q.length) continue; const p = share(q, v => v.w === v.c.good) + share(q, v => v.w === -1) / 2; t.diagnostic(`${STYLES[m].name || m} ${pc(p)} (${q.length}판)`); assert.ok(p > .25 - tol(q.length, 1.2) && p < .7 + tol(q.length, 1.2), `${m} ${pc(p)}`); }
  });
  // 돌격만 되풀이하는 편(good)과 pb로 싸우는 편
  const rushing = pb => run('play', many(54 * X, q => { const M = ['sword', 'spear'], g = { a: M[q % 2], b: M[(q >> 1) % 2] }, o = (q >> 2) % 2; return { ...(o ? { a: g.b, b: g.a, pa: pb, pb: 'charge' } : { ...g, pa: 'charge', pb }), good: o, foe: g.b, plain: 1 }; })), won = q => share(q, v => v.w === v.c.good);
  test('돌격만 하면 버티고 선 줄을 다섯에 한 번쯤 뚫고, 창 앞에서는 더 안 된다', async t => {
    const H = await rushing('hold'), h = won(H), s = won(H.filter(v => v.c.foe === 'spear')); t.diagnostic(`버티기만 하는 적에게 ${pc(h)} (창 앞에서 ${pc(s)})`); assert.ok(h > .2 - tol(H.length, 2.4) && h < .4 + tol(H.length, 1.5), pc(h)); assert.ok(s < h + .05, pc(s));
  });
  test('돌격만 되풀이해서는 판단하는 적장을 이기지 못한다', async t => { const A = await rushing('ai'), a = won(A); t.diagnostic(`판단하는 적장에게 ${pc(a)}`); assert.ok(a < .36 + tol(A.length, 2), pc(a)); });
  test('성문에서는 공격군도 수비군도 이길 수 있다', async t => { const L = await run('play', many(30 * X, () => ({ a: 'sword', b: 'sword', land: 'gate', home: 1 }))), p = share(L, v => v.w === 0); t.diagnostic(`공격군 ${pc(p)}`); assert.ok(p > .25 - tol(L.length, 1.6) && p < .7, pc(p)); });      // 길게 재면 23%(300판)
  test('좁은 다리에서는 깊게 선 진이 좋다', async t => {
    const L = await run('play', many(36 * X, q => ({ a: 'sword', b: 'sword', land: 'bridge', ...(q % 2 ? { fa: ['line', 'wings', 'base'][q % 3], fb: 'deep', good: 1 } : { fa: 'deep', fb: ['line', 'wings', 'base'][q % 3], good: 0 }) }))), p = share(L, v => v.w === v.c.good) + share(L, v => v.w === -1) / 2;
    t.diagnostic(`깊게 ${pc(p)}`); assert.ok(p > .58 - tol(L.length, 2.2), pc(p));
  });
  test('판은 장수가 쓰러지거나 달아나서 끝난다. 시간이 다 되어 끝나는 판은 열에 하나가 안 된다', async t => {
    const L = await run('play', many(80 * X, q => ({ a: TROOPS[q % 3], b: TROOPS[Math.floor(q / 3) % 3], pa: 'ai', pb: 'ai', kit: q }))), p = k => share(L, v => v.how === k), len = mid(L.map(v => v.sec)); t.diagnostic(`쓰러짐 ${pc(p('fall'))}, 달아남 ${pc(p('rout'))}, 시간 ${pc(p('time'))}, 판의 길이 가운데값 ${len.toFixed(0)}초 (${L.length}판)`);
    assert.ok(p('fall') > .35 - tol(L.length, 2.6) && p('fall') < .55 + tol(L.length, 2.6) + .1, pc(p('fall'))); assert.ok(p('time') < .1 + tol(L.length, 1.2), pc(p('time'))); assert.ok(len > 36 && len < 78, len.toFixed(0) + '초');   // 무력 85끼리는 43초쯤, 이름난 장수까지 섞으면 56초쯤이다
  });
  test('언덕 위에 선 쪽이 유리하다', async t => { const L = await run('play', many(24 * X, q => ({ a: 'sword', b: 'sword', land: 'hill', up: q % 2, pa: 'ai', pb: 'ai', plain: 1 }))), p = share(L, v => v.w === v.c.up); t.diagnostic(`위쪽 ${pc(p)}`); assert.ok(p > .66 - tol(L.length, 2.2), pc(p)); });
  test('무력이 훨씬 높은 장수의 편이 더 자주 이긴다', async t => { const L = await run('play', many(24 * X, q => ({ a: 'sword', b: 'sword', sa: q % 2 ? 70 : 100, sb: q % 2 ? 100 : 70, good: q % 2 }))), p = share(L, v => v.w === v.c.good); t.diagnostic(`100 대 70: ${pc(p)}`); assert.ok(p > .5, pc(p)); });

  // ── 명령 ──
  const middle = (r, t) => { const L = r.squads[t].filter(S => S.n > 0); return L.reduce((s, S) => s + S.cx, 0) / L.length; };
  const gap = cmd => { // 이웃한 병사와의 평균 거리
    const r = calm(); r.order(0, 'hold'); if (cmd) r.order(0, cmd); go(r, 6); let s = 0, n = 0;
    for (let i = 0; i < r.n; i++) { if (r.team[i]) continue; let m = 15; for (let j = 0; j < r.n; j++) if (j !== i && !r.team[j]) m = Math.min(m, Math.hypot(r.x[i] - r.x[j], r.z[i] - r.z[j])); s += m; n++; }
    return s / n;
  };
  test('전진하면 다가가고, 후퇴하면 물러나되 제 땅 끝에서 멈춘다', () => {
    const r = calm(), x0 = middle(r, 0); r.order(0, 'advance'); go(r, 5); const x1 = middle(r, 0); assert.ok(x1 > x0 + 9, `전진 ${(x1 - x0).toFixed(1)}m`);
    r.order(0, 'retreat'); go(r, 40); assert.ok(middle(r, 0) < x1 - 17); assert.ok(Math.min(...r.squads[0].map(S => S.x0)) > r.ground.xmin); assert.equal(r.over, null);
  });
  test('돌격은 전진보다 빠르고, 기력을 쓴다', () => { const f = c => { const r = calm(); r.order(0, 'advance'); while (r.squads[0][0].gap > 24) r.step(); r.order(0, c); go(r, 1); const x = middle(r, 0), s = r.squads[0][0].stamina; go(r, 2); return [middle(r, 0) - x, s - r.squads[0][0].stamina]; }, a = f('advance'), c = f('charge'); assert.ok(c[0] > a[0] * 1.35, `${c[0]} ${a[0]}`); assert.ok(c[1] > a[1] + 4, `${c[1]} ${a[1]}`); });
  test('멀면 뛰어서 다가가고, 가까워지면 걷는다. 뛰어가도 지치지 않는다', () => {
    const r = calm(); r.order(0, 'advance'); go(r, 4); const S = r.squads[0][0], far = S.vf; assert.equal(S.farOff, true); assert.ok(S.stamina > 98); while (S.gap > 20) r.step(); go(r, 1); assert.equal(S.farOff, false); assert.ok(far > S.vf * 1.5, `멀 때 ${far.toFixed(1)}, 가까울 때 ${S.vf.toFixed(1)}m/s`);
  });
  test('궁병은 100m 안팎에서 쏘기 시작하고, 화살은 그 거리를 2.4초 안에 난다', () => {
    const r = calm({ troop: 'bow' }); r.order(1, 'advance'); let at = 0; while (!at && r.tick < 900) { r.step(); if (r.ev.some(e => e.t === 'volley')) at = Math.min(...r.squads[1].map(S => S.cx)) - Math.max(...r.squads[0].map(S => S.cx)); r.ev.length = 0; } assert.ok(at > 88 && at < 104, `첫 화살 ${at.toFixed(0)}m`); assert.ok(flyT(100) <= 2.41);
  });
  test('높은 데 선 궁병은 더 멀리, 낮은 데 선 궁병은 덜 닿고, 까닭이 S.edge에 적힌다', () => {
    const f = (zone, a = 'bow') => { const r = new Round({ seed: 7, zone, sides: [side({ troop: a }, { ai: null }), side({}, { ai: null })] }); r.order(1, 'advance'); let S = r.squads[0][0]; while (!r.squads[0].some(q => q.shooting) && r.tick < 1200) r.step(); go(r, .6); S = r.squads[0].find(q => q.shooting) || S; return [S.reachN, S.edge]; };
    const [high, a] = f({ terrain: 'hill', up: 0 }), [low, b] = f({ terrain: 'hill', up: 1 }), [flat, c] = f({ terrain: 'plain' }); assert.ok(high > flat * 1.05 && low < flat * .95, `위 ${high.toFixed(0)}, 들판 ${flat.toFixed(0)}, 아래 ${low.toFixed(0)}m`); assert.deepEqual([a, b, c], ['high', 'low', null]); assert.equal(f({ terrain: 'gate', home: 0, wall: 60 })[1], 'wall'); assert.equal(f({ terrain: 'forest' })[1], 'wood');
    const r = new Round({ seed: 7, zone: { terrain: 'ford' }, sides: [side({ troop: 'bow' }, { ai: null }), side({}, { ai: null })] }); r.order(0, 'hold'); r.order(1, 'advance'); let wet = 0; while (r.tick < 900 && !wet) { r.step(); if (r.squads[0].some(q => q.edge === 'water')) wet = 1; } assert.equal(wet, 1);
  });
  test('흩어지면 사이가 벌어지고, 모이면 좁아진다', () => { const n = gap(), s = gap('scatter'), g = gap('gather'); assert.ok(s > n * 1.1 && g < n * .9, `모이기 ${g.toFixed(2)}, 보통 ${n.toFixed(2)}, 흩어지기 ${s.toFixed(2)}m`); });
  test('길 열기를 하면 어느 모양에서나 가운데에 10m 넘는 길이 난다', () => {
    for (const style of MOULDS) {
      const r = new Round({ seed: 7, zone: { terrain: 'plain' }, sides: [side({}, { ai: null, plan: { style } }), side({}, { ai: null })] }); r.order(0, 'hold'); r.order(0, 'open'); go(r, 6); let up = 99, dn = 99;
      for (let i = 0; i < r.n; i++) if (!r.team[i]) { if (r.z[i] >= 0) up = Math.min(up, r.z[i]); else dn = Math.min(dn, -r.z[i]); }
      assert.ok(up + dn > 10, `${style} ${(up + dn).toFixed(1)}m`);
    }
  });
  test('앞줄 전진은 앞의 부대만 나아간다', () => { const r = calm(), L = r.squads[0].filter(S => S.n > 0), x = L.map(S => S.cx), F = L.map(S => S.front); r.order(0, 'front'); go(r, 5); const d = L.map((S, i) => S.cx - x[i]), a = d.filter((_, i) => L[i].hf > -2), b = d.filter((_, i) => L[i].hf < -12); assert.ok(a.length && b.length && Math.min(...a) > 7 && Math.max(...b) < 2.5, d.map(v => v.toFixed(1)).join(' ') + F.length); });
  test('명령은 눈에 보일 만큼만 늦게 닿는다', () => { const r = calm(), L = r.squads[0].filter(S => S.n > 0); r.order(0, 'advance'); r.step(); assert.ok(L.some(S => S.order === 'hold')); go(r, 1.6); assert.ok(L.every(S => S.order === 'advance')); });

  // ── 장수 ──
  test('장수를 직접 몰면 바로 달리고, 돌진은 16~20m, 12초에 한 번이다', () => {
    const r = calm(), o = r.off[0][0]; o.x = o.px = -66; o.z = o.pz = 30; r.command(0, { t: 'move', x: 0, z: 30 }); go(r, .2); const v = Math.hypot(o.vx, o.vz); assert.ok(o.driven && v > 12 && v < 15, `0.2초 뒤 ${v.toFixed(1)}m/s`);
    r.command(0, { t: 'stop' }); go(r, .2); assert.ok(Math.hypot(o.vx, o.vz) < .5, '멈추라고 하면 바로 서야 해요'); let n = 0; const x = o.x;
    for (let k = 0; k < 90; k++) { r.command(0, { t: 'dash', x: 60, z: 30 }); r.step(); n += r.ev.filter(e => e.t === 'dash').length; r.ev.length = 0; if (k === 30) assert.ok(o.x - x > 15.5 && o.x - x < 21, `돌진 ${(o.x - x).toFixed(1)}m`); }
    assert.equal(n, 1); assert.equal(o.dashCd - o.dashT, 360); r.command(0, null); assert.equal(o.driven, false);
  });
  test('무력이 10 높은 장수가 맞대결에서 열에 일곱쯤 이긴다', async t => { const L = await run('duel', many(80 * X, q => q % 2 ? { sa: 80, sb: 90, good: 1 } : { sa: 90, sb: 80, good: 0 }), 10), p = share(L, v => v.w === v.c.good); t.diagnostic(`${pc(p)}, 승부가 날 때까지 ${mid(L.map(v => v.sec)).toFixed(0)}초`); assert.ok(L.every(v => v.how === 'fall')); assert.ok(Math.abs(p - .7) < tol(L.length), pc(p)); });
  test('체력이 다한 장수는 쓰러지고 판이 끝난다', () => { const r = calm(); go(r, 1); r.off[1][0].harm(999, 1); go(r, .2); assert.equal(r.off[1][0].st, 'fall'); assert.equal(r.over?.how, 'fall'); assert.equal(r.over.winner, 0); });
  test('둘씩 싸우면 한 장수가 쓰러져도 남은 장수가 싸우고, 둘 다 져야 끝난다', () => {
    const two = () => side({}, { ai: null, officers: [off({ id: 'a' }), off({ id: 'b' })], troops: [100, 100] }), r = new Round({ seed: 5, zone: { terrain: 'plain' }, sides: [two(), two()] });
    go(r, 1); r.off[1][0].harm(999, 1); go(r, 2); assert.equal(r.over, null); assert.equal(r.off[1][0].st, 'fall'); assert.ok(r.squads[1].every(S => S.n > 0 && !S.exit), '장수를 잃은 병사도 남아서 싸워요'); r.order(1, 'charge', 1); go(r, 1); assert.ok(r.squads[1].every(S => S.order === 'charge'), '남은 장수의 명령을 따라요'); r.off[1][1].harm(999, 1); go(r, .2); assert.equal(r.over?.winner, 0);
  });
  // 무장기 없이 혼자서 1레벨에는 스무 명쯤, 레벨이 오를수록 늘어 30레벨의 이름난 장수는 백 명쯤. 한 칼에 하나둘은 정말로 쓰러진다
  test('무장기 없이 혼자 이기는 병사의 수는 레벨과 무력을 따라 는다: 1레벨에 스무 명쯤, 끝에는 백 명쯤', async t => {
    const WHO = [[30, 1, 5, 15, .15, 1], [70, 1, 9, 28, .6, 1.6], [87, 1, 14, 34, .8, 2], [90, 10, 25, 62, 1.3, 3.2], [92, 20, 46, 98, 2, 4.6], [97, 30, 70, 135, 3, 6.4]], n = 7 * X;      // 무력, 레벨, 반 넘게 이기는 수, 반도 못 이기는 수, 한 칼에 쓰러지는 수의 아래와 위
    const L = await run('lone', WHO.flatMap(([str, lv, few, many_]) => [few, many_].flatMap(men => many(n, () => ({ str, lv, men })))), 3); let was = 0;
    for (const [str, lv, few, much, lo, hi] of WHO) { const of = men => L.filter(v => v.c.str === str && v.c.lv === lv && v.c.men === men), a = share(of(few), v => v.alive), b = share(of(much), v => v.alive), Q = [...of(few), ...of(much)], c = Q.reduce((s, v) => s + v.kill, 0) / Q.reduce((s, v) => s + v.cuts, 0); t.diagnostic(`무력 ${str}(레벨 ${lv}) ${few}명을 ${pc(a)}, ${much}명을 ${pc(b)} 이기고, 한 칼에 ${c.toFixed(2)}명 쓰러짐, ${mid(of(few).map(v => v.sec)).toFixed(0)}초`); assert.ok(a > .5, `무력 ${str} ${few}명을 ${pc(a)}`); assert.ok(b < .5, `무력 ${str} ${much}명을 ${pc(b)}`); assert.ok(c > lo && c < hi && c > was, `무력 ${str} 한 칼에 ${c.toFixed(2)}명`); was = c; }
    const warn = L.filter(v => v.warn !== null).map(v => v.warn).sort((a, b) => a - b); t.diagnostic(`쓰러지기 전에 위험하다고 알린 때 ${warn[0].toFixed(1)}~${warn.at(-1).toFixed(1)}초`); assert.ok(warn[warn.length >> 3] > 2.7, warn.map(v => v.toFixed(1)).join(' '));
  });
  test('원한이 있는 장수는 병사들과 함께 싸운다. 두 편이 맞붙기 전에는 앞줄에서 기다린다', () => {
    for (const land of ['bridge', 'plain']) {
      const r = new Round({ seed: 21, zone: { terrain: land }, sides: [side({ id: 'me' }, { troops: [250] }), side({ id: 'foe', str: 95, target: 'me' }, { troops: [250] })] }), o = r.off[1][0]; let before = 0, after = 0, met = false;
      while (!r.over && r.tick < 1500) { r.step(); r.ev.length = 0; o.stance = 'hunt'; const L = r.squads[1].filter(S => S.n > 0); met ||= L.some(S => S.engF > .08); if (L.length < 5) break; const d = Math.min(...L.map(S => S.x0)) - o.x; if (met) after = Math.max(after, d); else before = Math.max(before, d); }
      assert.ok(before < 7, `${land} 맞붙기 전 ${before.toFixed(1)}m`); assert.ok(after < 26, `${land} 맞붙은 뒤 ${after.toFixed(1)}m`);
    }
  });
  test('적진 뒤까지 뚫고 나간 장수는 적을 뚫고 우리 줄로 돌아온다', () => {
    const r = calm({}, {}, { sides: [side({ str: 92, arts: [0, 0, 0, 0] }, { ai: null, troops: [250] }), side({}, { ai: null, troops: [250] })] });      // 무장기가 차 있으면 쓸 곳을 먼저 찾아가므로 돌아오는 길만 본다
    r.order(0, 'advance'); r.order(1, 'hold'); go(r, 24); const o = r.off[0][0]; o.x = o.px = Math.max(...r.squads[1].map(S => S.x1)) + 15; o.z = o.pz = 10; const hp = o.hp; let sec = 0;
    while (!r.over && sec < 26 && (sec < .5 || r.sense.count(0, o.x, o.z, 7.6) < 4)) { go(r, .1); sec += .1; }
    assert.ok(!r.over && sec < 24, `${sec.toFixed(1)}초`);      // 씨앗 열에 10~21초 assert.ok(o.hp > hp * .5, `체력 ${o.hp.toFixed(0)}`);
  });
  test('줄지어 선 병사들은 장수의 돌진을 막아 세운다. 모이면 앞줄에서, 보통은 두어 줄 안에서 멎고, 흩어진 적은 뚫고 나간다', () => {
    const far = (cmd, seed) => {
      const r = calm({}, {}, { seed }); r.order(1, 'hold'); if (cmd) r.order(1, cmd); go(r, 6); const o = r.off[0][0], S = r.squads[1].filter(q => q.n > 0 && q.mv !== TYPE.CAV).reduce((a, q) => q.az > a.az ? q : a), x = Math.min(...S.files.filter(f => f.length).map(f => r.x[f[0]]));       // 적장이 없는 아래쪽 부대의 앞줄로 달린다
      o.x = o.px = x - 5; o.z = o.pz = S.az; r.command(0, { t: 'dash', x: x + 50, z: S.az }); go(r, .1); r.command(0, { t: 'stop' }); go(r, 1); return o.x - x;
    }, L = c => mid([1, 2, 3, 4, 5, 6, 7].map(s => far(c, s))), n = L(), g = L('gather'), s = L('scatter'); t0(`앞줄을 지나 보통 ${n.toFixed(1)}m, 모이면 ${g.toFixed(1)}m, 흩어지면 ${s.toFixed(1)}m`, n < 5 && g <= n + .1 && s > 9);
  });
  const t0 = (why, ok) => assert.ok(ok, why);
  // 적병은 사람이 모는 말의 길도 막는다: 적 사이로 걸어 들어가면 느려지고, 우리 병사 사이는 거의 그대로다
  test('적병은 사람이 모는 장수의 길을 정말로 막는다', () => {
    const pass = own => { const r = calm({ hp: 9999, hpMax: 9999 }); r.order(0, 'hold'); r.order(1, 'hold'); go(r, 2); const o = r.off[0][0], S = r.squads[own ? 0 : 1].filter(q => q.n > 0 && q.mv !== TYPE.CAV).reduce((a, q) => q.az > a.az ? q : a), d = own ? -1 : 1, x0 = own ? S.x1 + 3 : S.x0 - 3, deep = S.x1 - S.x0 + 6; o.x = o.px = x0; o.z = o.pz = S.cz; const T = r.tick; r.command(0, { t: 'move', x: x0 + d * deep, z: S.cz }); while ((o.x - x0) * d < deep - 1.5 && r.tick < T + 900) { r.step(); r.ev.length = 0; } return (deep - 1.5) / ((r.tick - T) / 30) / OFF.run; }, a = pass(true), b = pass(false); assert.ok(a > .8 && b < .6, `우리 병사 사이 ${pc(a)}, 적 사이 ${pc(b)}`);
  });

  // ── 끝나는 규칙 ──
  // 아무도 움직이지 않은 채 시간이 다 된 성문. men: 해자를 건너가 있는 공격군 수
  const late = (men, broken = false) => {
    const r = new Round({ seed: 7, zone: { terrain: 'gate', home: 1, broken }, sides: [side({}, { ai: null, troops: [200] }), side({}, { ai: null, troops: [120] })], limit: 5 }); r.order(0, 'hold'); r.order(1, 'hold'); go(r, 4.8);
    for (let i = 0; i < men; i++) { r.x[i] = r.px[i] = GEO.moat + 5; r.z[i] = r.pz[i] = (i - men / 2) * 1.6; } go(r, .4); return r.over;
  };
  test('시간이 다 되었을 때 해자를 건넌 공격군이 거의 없으면 성문을 지킨 것이다', () => {
    const a = late(0), b = late(30), c = late(0, true); assert.deepEqual([a.winner, a.how, a.held], [1, 'time', true]);
    assert.equal(b.how, 'time'); assert.equal(b.held, false, '건너간 공격군이 많으면 남은 힘을 견주어요'); assert.equal(c.held, false, '이미 부서진 성문은 지킨 것이 아니에요');
  });
  // ── 병사는 끝까지 싸운다 ──
  const alive = (r, t) => { let n = 0; for (let i = 0; i < r.n; i++) if (r.team[i] === t && r.hp[i] > 0) n++; return n; }, gone = r => { let n = 0; for (let i = 0; i < r.n; i++) if (r.st[i] === ST.GONE) n++; return n; };
  test('사기가 바닥나도, 몇 명이 남아도 병사는 달아나지 않고 쓰러질 때까지 싸운다', () => {
    const r = calm({ str: 40 }, { str: 40 }); r.order(0, 'charge'); r.order(1, 'charge'); let low = 100;
    while (!r.over && r.tick < 2400) { for (const S of r.squads[1]) S.morale = 0; r.step(); assert.ok(!r.ev.some(e => e.t === 'break'), '무너졌다는 알림'); r.ev.length = 0; for (const S of r.squads[1]) if (S.n > 0) { low = Math.min(low, S.n / S.n0); assert.ok(r.over || !S.exit); } assert.ok(r.over || gone(r) === 0, '전장을 떠난 병사'); if (alive(r, 0) === 0 || alive(r, 1) === 0) break; }
    assert.ok(low < .3, `가장 많이 줄어든 부대에 ${pc(low)}가 남았을 때까지 싸웠다`);
  });
  test('사기는 힘으로만 남고, 바닥은 10이며, 가만히 두면 제자리로 천천히 돌아온다', () => {
    assert.ok(Math.abs(spirit(100) - 1.1) < 1e-9 && Math.abs(spirit(60) - 1) < 1e-9 && Math.abs(spirit(10) - .75) < 1e-9); const r = calm(); go(r, 1); for (const S of r.squads[1]) S.morale = -50; go(r, .5); assert.ok(r.squads[1].every(S => S.morale >= 10 && S.morale < 16)); go(r, 20); assert.ok(r.squads[1].every(S => S.morale > 25 && S.morale < 75), r.squads[1].map(S => S.morale.toFixed(0)).join(' '));
  });
  test('몇 명 남지 않은 부대는 가까운 부대에 들어가 함께 싸운다', () => {
    const r = calm(); go(r, 1); let n = 0; for (let i = 0; i < r.n; i++) if (r.team[i] === 1 && r.squad[i] === 2 && n < 20) { r.hurt(i, 999, 3, -1); n++; } go(r, 1); const L = r.squads[1];
    assert.equal(L[2].n, 0); assert.equal(L.reduce((a, S) => a + S.n, 0), 180); assert.ok(L.some(S => S.mv !== TYPE.CAV && S.n === 30), '걷는 부대에 들어간다'); for (let i = 0; i < r.n; i++) if (r.team[i] === 1 && r.hp[i] > 0) assert.ok(r.squad[i] !== 2 && r.sqs[r.sq[i]].files[r.file[i]].includes(i)); assert.equal(r.over, null);
  });
  test('적병이 모두 쓰러지면 남은 병사는 적장에게 몰려간다', () => {
    const r = calm(); r.order(0, 'hold'); go(r, 1); for (let i = 0; i < r.n; i++) if (r.team[i] === 1) r.hurt(i, 999, 3, -1); let most = 0; const o = r.off[1][0]; r.command(1, { t: 'stop' });
    while (!r.over && r.tick < 1800) { r.step(); r.ev.length = 0; most = Math.max(most, o.near); } assert.ok(most >= 5, `둘레에 ${most}명`); assert.equal(r.over?.winner, 0); assert.equal(r.over.how, 'fall');
  });
  test('본진 가까이에서 싸우는 편의 도움은 처음 맞붙을 때 한 번만 알린다', () => {
    const r = new Round({ seed: 7, zone: { terrain: 'plain' }, sides: [side({}), side({}, { edge: .06 })] }), L = []; while (r.tick < 900) { r.step(); for (const e of r.ev) if (e.t === 'home') L.push([e.team, r.tick]); r.ev.length = 0; }
    assert.equal(L.length, 1); assert.equal(L[0][0], 1); assert.ok(L[0][1] > 60);
  });
  test('판이 끝난 뒤에는 장수가 다치지 않고, 몰 수도 없다', () => {
    const r = calm(), o = r.off[0][0]; r.command(0, { t: 'move', x: 20, z: 0 }); go(r, 1); assert.equal(o.driven, true); r.off[1][0].harm(999, 1); go(r, 1); assert.equal(r.over?.winner, 0); assert.equal(o.driven, false);
    const hp = o.hp, end = JSON.stringify(r.over); o.harm(999, 1); assert.equal(r.command(0, { t: 'move', x: 20, z: 0 }), false); go(r, 2); assert.equal(o.hp, hp); assert.equal(o.driven, false); assert.equal(JSON.stringify(r.over), end);
  });

  // ── 무장기 ──
  test('무장기가 모두 나가고, 찬 자리와 기력을 쓰고, 준비 동작 뒤에 맞는다', async () => {                                  // 적장 한 명을 노리는 것은 kits.test.mjs에서 본다
    for (const { c: { id }, ...v } of await run('blast', IDS.filter(id => SKILLS[id].shape.k !== 'foe').map(id => ({ id, cmd: 'hold', q: 1 })))) {
      assert.ok(v.can && v.did && v.n !== null, id + ' 무장기가 나가지 않아요'); assert.ok(v.fill === 0 && Math.abs(energyOf(10, 60) - costOf(id, 0) - v.mp) < .01, `${id} 찬 몫 ${v.fill} 기력 ${v.mp}`);
      if (!['aid', 'self'].includes(SKILLS[id].shape.k) && SKILLS[id].men) assert.ok(v.hits > 0 && v.first >= 8 && v.n > 3, `${id} ${v.first}번째 계산에 처음 맞고 ${v.n}명`);
    }
  });
  test('첫 무장기도 모인 적을 많이, 흩어진 적을 적게 쓰러뜨린다', async t => {
    const big = IDS.filter(id => SKILLS[id].men?.[0] === 7 && SKILLS[id].shape.k !== 'foe'), L = await run('blast', ['hold', 'gather', 'scatter'].flatMap(cmd => big.flatMap(id => [0, 1, 2].map(q => ({ id, cmd, q }))))), av = cmd => { const q = L.filter(v => v.c.cmd === cmd); return q.reduce((s, v) => s + v.n, 0) / q.length; }, n = av('hold'), g = av('gather'), s = av('scatter');
    t.diagnostic(`200명 가운데 모이면 ${g.toFixed(0)}, 보통 ${n.toFixed(0)}, 흩어지면 ${s.toFixed(0)}명`); assert.ok(n > 11 && n < 31 && g > n * 1.15 && s < n * .8);
  });

  // ── 다른 부분이 읽는 값 ──
  test('그림과 화면이 읽는 배열과 이름이 약속대로 있다', () => {
    const S2 = (a, b) => side({}, { troops: [200, 120], officers: [off({ id: a }), off({ id: b, troop: 'bow' })], plan: { style: 'base' } }), r = new Round({ seed: 3, zone: { terrain: 'forest' }, sides: [S2('a', 'b'), S2('c', 'd')] });
    assert.equal(r.n, 640); for (const k of ['x', 'z', 'px', 'pz', 'y', 'face', 'type', 'team', 'squad', 'st', 'stT', 'va', 'atT', 'hp']) assert.ok(r[k].length >= r.n, k);
    for (const t of [0, 1]) { const L = r.squads[t]; assert.equal(L.length, 13, '스물다섯 명씩: 200명은 여덟 부대, 120명은 다섯 부대'); L.forEach((S, i) => assert.equal(S.i, i)); assert.equal(L.reduce((n, S) => n + S.n, 0), 320); assert.equal(L.filter(S => S.mv === TYPE.CAV).reduce((n, S) => n + S.n, 0), 120, '100명을 넘은 병사는 같은 무기를 들고 말을 탄다'); for (const S of L) for (const i of S.files.flat()) assert.ok(r.squad[i] === S.i && r.team[i] === t && r.sqs[r.sq[i]] === S && r.type[i] === S.type && r.ride[i] === +(S.mv === TYPE.CAV)); }
    for (const L of r.squads) { for (const k of ['n0', 'n', 'type', 'cx', 'cz', 'morale', 'stamina', 'exit', 'order']) assert.ok(k in L[0], k); }
    for (const k of ['id', 'name', 'x', 'z', 'px', 'pz', 'face', 'hp', 'hpMax', 'mp', 'gauge', 'st', 'stT', 'atkN', 'driven', 'buffs', 'kills']) assert.ok(k in r.off[1][1], k);
    for (const k of ['n', 'x0', 'z0', 'y0', 'x1', 'z1', 't0', 't1', 'team']) assert.ok(k in r.arrows, k);
    assert.ok(Array.isArray(r.fields) && Array.isArray(r.ev)); assert.ok(r.trees.length >= 44 && r.trees.length <= 64, `나무 ${r.trees.length}그루`); assert.equal(r.trees.filter(q => q.x < 0).length, r.trees.filter(q => q.x > 0).length);
    const seen = new Set(), end = 45 * 30; while (r.tick < end) { r.step(); for (const e of r.ev) seen.add(e.t); r.ev.length = 0; }
    for (const k of ['clash', 'volley', 'arrowhit', 'charge', 'swing', 'duel', 'cast', 'hit', 'skillend', 'order']) assert.ok(seen.has(k), k + ' 알림이 없어요');
  });
});
