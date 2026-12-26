// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 장수마다 무장기 네 개(data/arts.js, kits.js, battle/cast.js, moves.js, shapes.js)의 시험. 규칙마다 하나씩 있다.
// 실행: node --test game/test/kits.test.mjs   (1분쯤)
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Round } from '../src/battle/round.js';
import { Commander } from '../src/battle/ai.js';
import { GEO, ST, SK } from '../src/battle/const.js';
import { OFF } from '../src/battle/officers.js';
import { rand } from '../src/battle/rand.js';
import { FLIES, MOVE, farOf } from '../src/battle/moves.js';
import { SKILLS, SLOT, PACK, ROLE_NAME, artOf, sayOf, moreOf, costOf, powerOf, sizeOf, mindOf, spreadOf, waitOf } from '../src/data/skills.js';
import { DUEL } from '../src/battle/cast.js';
import { areaOf } from '../src/battle/area.js';
import { KITS, kitOf, kitName } from '../src/data/kits.js';
import { OFFICERS, OFFICER } from '../src/data/officers.js';
import { giftOf, statsAt } from '../src/data/growth.js';

const IDS = Object.keys(SKILLS), HOME = {}, KIT = {}; for (const k of Object.values(KITS)) k.skills.forEach((id, i) => { HOME[id] ??= i; KIT[id] ??= k.skills; });
const LIVE = IDS.filter(id => id in HOME), FOE = LIVE.filter(id => SKILLS[id].shape.k === 'foe' && SKILLS[id].shape.by !== 'hunt'), OF = k => LIVE.filter(id => SKILLS[id].shape.k === k);      // LIVE: 누군가 쓰는 무장기
const FLY = FOE.filter(id => FLIES[SKILLS[id].shape.by]), BODY = FOE.filter(id => !FLIES[SKILLS[id].shape.by]), FACE = 4;      // FLY: 곧게 날아가는 것, BODY: 맞붙어 쓰는 것. FACE: 맞붙은 두 장수 사이(m)
const LANDS = ['plain', 'hill', 'ford', 'forest', 'bridge', 'gate', 'street', 'hall', 'camp'];
const off = (o = {}) => ({ id: 'x', name: '장수', str: 85, lead: 80, int: 80, troop: 'sword', habit: null, lv: 10, skills: ['banwol'], hp: 200, hpMax: 200, mp: 100, items: [], target: null, ...o });
const side = (o, s = {}) => ({ officers: (Array.isArray(o) ? o : [o]).map(off), troops: (Array.isArray(o) ? o : [o]).map(() => 120), plan: { style: 'base' }, tactic: null, ai: null, spirit: 0, edge: 0, ...s });
const calm = (a = {}, b = {}, { men = 120, ...more } = {}) => new Round({ seed: 7, zone: { terrain: 'plain' }, sides: [side(a, { troops: [men] }), side(b, { troops: [men] })], ...more });
const go = (r, n, f) => { const L = []; for (let i = 0; i < n; i++) { r.step(); for (const e of r.ev) L.push({ T: r.tick, ...e }); r.ev.length = 0; f?.(r); } return L; };
// R은 알리고 나서 떨어진다(cast.js의 TELL): 알리는 동안을 흘려보낸다. 그 뒤는 알리지 않는 무장기와 똑같이 흐른다
const hush = (r, o, f) => { while (o.warn && r.tick < o.castT) go(r, 1, f); };
const put = (o, x, z = 0) => { o.x = o.px = x; o.z = o.pz = z; o.vx = o.vz = 0; }, full = o => { o.fill.fill(1); o.spent.fill(0); o.mp = o.mpMax; };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), of = (L, t) => L.filter(e => e.t === t), all4 = s => [s, s, s, s];
// 두 장수가 병사들과 떨어진 곳에서 마주 선 판. d만큼 떨어져 있고 둘 다 멈춰 있다
function pair(id, d, more = {}, B = {}, stage = 1, A = {}) {
  const slot = HOME[id], r = calm({ skills: KIT[id], arts: all4(stage), ...A }, { hp: 500, hpMax: 500, int: 70, ...B }, more); go(r, 30); const [o, q] = [r.off[0][0], r.off[1][0]];
  put(o, -14); put(q, -14 + d); r.command(0, { t: 'stop' }); r.command(1, { t: 'stop' }); go(r, 1); full(o); return { r, o, q, slot, s: o.sk[slot] };
}
// 빽빽이 모여 버티고 선 보병 200명 앞에 장수가 선 판. 우리 병사 40명은 멀리 있다
function crowd(id, stage = 1, { gap = 3, A = {}, B = {}, men = [40, 200], more = {} } = {}) {
  const r = new Round({ seed: 7, zone: { terrain: 'plain', foot: 999 }, sides: [side({ skills: KIT[id], arts: all4(stage), ...A }, { troops: [men[0]] }), side({ hp: 900, hpMax: 900, int: 70, ...B }, { troops: [men[1]] })], ...more }), slot = HOME[id]; r.order(1, 'hold'); r.order(0, 'hold'); go(r, 45);
  const o = r.off[0][0], q = r.off[1][0], front = Math.min(...r.squads[1].filter(S => S.n > 0).map(S => S.ax)); put(o, front - gap); put(q, 120, 30); r.command(0, { t: 'stop' }); r.command(1, { t: 'stop' }); go(r, 1); full(o); return { r, o, q, slot, s: o.sk[slot], front };
}
const foesOf = (r, t = 1) => { const L = []; for (let i = 0; i < r.n; i++) if (r.team[i] === t && r.hp[i] > 0 && r.st[i] !== ST.GONE) L.push(i); return L; };
const clean = (r, why) => { for (const o of r.offs) { assert.ok([o.x, o.z, o.vx, o.vz, o.h, o.hp, o.mp, o.face, o.dmgIn].every(Number.isFinite), `${why} 숫자가 깨졌음`); assert.ok(o.h >= 0 && o.h < 12, `${why} 높이 ${o.h}`); } };

describe('무장기 네 개', () => {
  test('장수마다 네 개가 있고, 갈래와 고유 무장기의 표가 서로 맞는다. 설명은 짧은 개조식이고 숨은 것을 말하지 않는다', () => {
    assert.equal(SLOT.key.length, 4); assert.deepEqual(SLOT.once, [false, false, false, true]); assert.equal(Object.values(KITS).filter(k => k.own).length, 16);
    for (const o of OFFICERS) { const s = kitOf(o.id).skills; assert.equal(s.length, 4, o.name); assert.equal(new Set(s).size, 4); for (const id of s) assert.ok(SKILLS[id], `${o.name} ${id}`); assert.ok(kitName(o.id)); }
    for (const id of Object.keys(KITS)) if (KITS[id].own) assert.ok(OFFICER[id], id); const used = new Set(OFFICERS.flatMap(o => kitOf(o.id).skills)), names = IDS.map(id => SKILLS[id].name); assert.equal(new Set(names).size, names.length, '이름이 겹침');
    for (const id of LIVE) {
      const s = SKILLS[id]; assert.ok(used.has(id), `${id}를 쓰는 장수가 없음`); assert.ok(ROLE_NAME[s.role], id); assert.ok(s.shape.k && s.name && s.el && s.cost > 0 && s.up && s.more, id);
      for (const t of [s.desc, s.more]) { assert.match(t, /[가-힣\d]$/, id); assert.doesNotMatch(t, /요[.\s]|요$|[—–]|등급|부상|다친 병사|돌아온 병사/, `${id} ${t}`); }
      const i = HOME[id]; if (i === 0) assert.ok(s.men && s.shape.k !== 'foe', `${id} Q는 병사를 쓰러뜨리는 공격`); if (i === 1) assert.ok(!(s.shape.k === 'foe' && s.duel) && (!s.men || s.men[0] <= 6), `${id} W는 유틸`);
    }
  });

  test('자리마다 배운 단계만 쓰고, 쓸 수 없는 까닭을 저마다 알려 준다', () => {
    const { r, o, q } = pair('yeonhwancham', 12); assert.deepEqual([0, 1, 2, 3].map(i => o.slot(i).lack), all4(null)); assert.deepEqual([0, 1, 2, 3].map(i => [o.slot(i).id, o.slot(i).stage, o.slot(i).cost]), KIT.yeonhwancham.map((id, i) => [id, 1, costOf(id, i)]));
    o.fill[0] = .25; assert.equal(o.slot(0).lack, 'cool'); assert.ok(near(o.slot(0).left, .75 * o.span[0], .01)); o.mp = o.costs[2] - 1; assert.equal(o.slot(2).lack, 'mp'); o.mp = o.mpMax; o.spent[0] = 1; o.fill[0] = 1; assert.equal(o.slot(0).lack, 'used'); assert.ok(!r.canCast(0, 0)); o.spent[0] = 0; q.hideT = r.tick + 30; assert.equal(o.slot(2).lack, 'foe'); assert.ok(!r.canCast(0, 2)); q.hideT = 0;
    o.sealT = r.tick + 60; assert.ok([1, 2, 3].every(i => o.slot(i).lack === 'seal') && near(o.slot(1).left, 2, .05)); assert.ok(!r.canCast(0, 1)); o.sealT = 0; o.stun = r.tick + 9; assert.equal(o.slot(1).lack, 'busy'); o.stun = 0; o.ult = true; assert.equal(o.slot(3).lack, 'spent'); assert.ok(!r.canCast(0, 3));
    const u = calm({ skills: KITS.blade.skills, arts: [2, 0, 1, 0] }).off[0][0]; full(u); assert.deepEqual([0, 1, 2, 3].map(i => u.slot(i).lack), [null, 'none', null, 'none']); assert.equal(u.slot(0).stage, 2); assert.ok(near(u.sk[0].kills, SKILLS.banwol.men[1])); assert.ok(u.slot(1).id === 'tuji' && u.slot(1).stage === 0);
  });

  test('Q W E는 판이 시작될 때 비어 있고 함께 찬다. 하나를 쓰면 셋이 함께 비고, 저마다 판마다 한 번씩이다. R은 따로 차고, 쓰고 나면 전쟁이 끝날 때까지 잠긴다', () => {
    assert.deepEqual(SLOT.bout, [true, true, true, false]); assert.ok(SLOT.first[0] === SLOT.cool[0] && SLOT.first[3] > SLOT.first[0]);
    { const r = calm({ skills: KITS.blade.skills, arts: all4(1) }), u = r.off[0][0], S = () => [0, 1, 2, 3].map(i => u.slot(i).lack); assert.deepEqual(S(), all4('cool')); for (const i of [0, 1, 2, 3]) assert.ok(near(u.slot(i).left, SLOT.first[i], .1)); for (const t of [0, 1]) { r.order(t, 'hold'); r.command(t, { t: 'stop' }); } r.off[1][0].hideT = 1e9; go(r, SLOT.first[0] * 30 - 2); assert.deepEqual(S().slice(0, 2), ['cool', 'cool']); go(r, 4); assert.deepEqual(S(), [null, null, 'foe', 'cool']); go(r, (SLOT.first[3] - SLOT.first[0]) * 30); assert.equal(S()[3], null); }
    const { r, o, q } = pair('banwol', 60); r.cast(0, 0, q.x, 0); go(r, 20); assert.deepEqual({ ...o.slot(0) }.lack, 'used'); assert.ok(o.slot(0).left === 0 && o.slot(0).fill === 0); for (const i of [1, 2]) { assert.ok(o.fill[i] < .06); assert.ok(near(o.slot(i).left, SLOT.cool[0] - 19 / 30, .1) && o.slot(i).lack === 'cool'); } assert.equal(o.slot(3).lack, null);
    o.hp = o.hpMax; go(r, (SLOT.cool[0] - 2) * 30); assert.ok(near(o.fill[1], 1 - 4 / 3 / SLOT.cool[0], .02), `${o.fill[1]}`); o.hp = o.hpMax; go(r, 60); assert.deepEqual([0, 1, 2].map(i => o.slot(i).lack), ['used', null, null]); assert.ok(!r.canCast(0, 0) && !r.cast(0, 0, q.x, 0));
    assert.ok(r.cast(0, 3, o.x + 5, o.z)); assert.equal(o.ult, true); go(r, 90); full(o); assert.equal(o.slot(3).lack, 'spent'); assert.equal(o.slot(0).lack, null);
  });

  test('적장 한 명을 노리는 무장기: 맞붙어 쓰는 것과 곧게 날아간 것이 닿으면 n번 치고, 그 적장만 다친다', t => {
    assert.equal(FOE.length, 20); assert.equal(FLY.length + BODY.length, 20); assert.ok(FLY.length === 11 && BODY.every(id => [1, 2].every(k => artOf(id, k).shape.range === 5))); const say = [], odd = [];
    for (const stage of [1, 2]) for (const id of FOE) {
      const h = artOf(id, stage).shape, far = !!FLIES[h.by], { r, o, q, slot } = pair(id, far ? Math.min(16, h.range - 2) : FACE, {}, {}, stage), men = r.n, hp = r.hp.slice(0, men).reduce((a, b) => a + b, 0), cost = costOf(id, slot);
      assert.ok(r.cast(0, slot, far ? q.x : q.x + 3, far ? q.z : q.z + 2), id); assert.ok(near(o.mp, o.mpMax - cost, .01) && o.fill[slot] === 0, `${id} 기력 ${o.mp}`); let safe = true; o.hp = o.hpMax; q.cutT = q.looseT = -1; q.cd = r.tick + 9; const L = go(r, 230, () => { q.cd = r.tick + 9; if (r.tick < o.riding && o.hp < o.hpMax) safe = false; }), S = of(L, 'strike');
      assert.equal(S.length, h.n, `${id} ${S.length}번`); assert.ok(S.every((e, i) => e.i === i && e.n === h.n && e.foe === 0 && e.skill === id && e.stage === stage && e.dmg > 0)); assert.ok(of(L, far ? 'hunt' : 'rush').length === (far ? h.n : 1), id); assert.ok(of(L, 'huntend').length === (far ? h.n : 0) && of(L, 'huntend').every(e => e.foe === 0)); assert.equal(of(L, 'skillend').length, 1); assert.ok(safe);
      const d = q.from[2] / 202, [a, b] = slot === 3 ? [.3, .65] : ['bongin', 'yakjeom', 'nungil', 'nakil'].includes(id) ? [.06, .25] : [.1, .42]; say.push(`${SKILLS[id].name}${stage > 1 ? '+' : ''} ${(100 * d).toFixed(0)}%`); if (!(d > a && d < b)) odd.push(`${id} ${stage}단계 ${(100 * d).toFixed(0)}%`); assert.equal(o.h, 0); assert.ok(!o.busy, `${id} 끝난 뒤에도 묶여 있음`); clean(r, id);
      if (!(h.r > 0)) assert.ok(near(r.hp.slice(0, men).reduce((x, y) => x + y, 0), hp, 1), `${id} 병사가 다침`);
    }
    t.diagnostic('레벨 10의 적장(체력 202)이 다치는 몫: ' + say.join(', ')); assert.deepEqual(odd, []);
  });

  // ── 곧게 날아가는 것 ──
  test('날아가는 무장기: 겨눈 쪽으로 곧게 닿는 거리의 끝까지 간다. 적장이 없어도 쓸 수 있고, 비켜 선 적장은 맞지 않으며, 빗나가도 쓴 것이다', () => {
    for (const id of FLY) for (const stage of [1, 2]) {
      const h = artOf(id, stage).shape, { r, o, q, slot } = pair(id, 14, {}, {}, stage); assert.ok(h.w >= 4 && h.w <= 5 && h.v >= 36 && h.v <= 50 && h.range >= 20, `${id} ${JSON.stringify(h)}`); put(q, o.x + 14, h.w / 2 + 12); assert.equal(o.slot(slot).lack, null);
      assert.ok(r.cast(0, slot, o.x + 9, o.z), id); const c = o.cast_, [dx, dz] = [c.dx, c.dz], x = o.x; assert.ok(dx > .999 && Math.abs(dz) < 1e-3); const L = go(r, 170), H = of(L, 'hunt'), E = of(L, 'huntend');
      assert.ok(H.length === h.n && E.length === h.n && of(L, 'strike').length === 0, `${id} ${H.length} ${E.length}`); for (const [i, e] of H.entries()) { assert.ok(e.i === i && e.dx === dx && e.dz === dz && e.L === h.range && e.v === h.v && e.w === h.w && near(e.x, x, .05) && !('foe' in e), `${id} ${JSON.stringify(e)}`); assert.ok(near(e.t1 - e.t0, h.range / h.v * 30, 1.01)); assert.ok(E[i].foe === null && near(E[i].x, x + h.range, .1) && near(E[i].T, e.t1, 1)); }
      assert.equal(q.from[2], 0); assert.ok(near(o.mp, o.mpMax - o.costs[slot], .01)); assert.equal(o.slot(slot).lack, 'used'); assert.ok(!o.busy);
    }
  });
  test('날아가는 무장기: 길에 선 병사는 막지 못하고, 길에서 처음 닿은 적장이 맞는다', () => {
    for (const id of FLY) {
      { const { r, o, q, slot } = crowd(id, 1, { gap: 6 }); put(q, o.x + 17, 0); const men = r.men(1), L = go(r, 0); void L; assert.ok(foesOf(r).filter(i => r.x[i] > o.x && r.x[i] < q.x && Math.abs(r.z[i]) < 2).length > 3, `${id} 사이에 병사가 없음`); assert.ok(r.cast(0, slot, q.x, q.z)); assert.ok(of(go(r, 45), 'huntend')[0]?.foe === 0, id); assert.ok(men - r.men(1) < 3 || SKILLS[id].shape.r > 0, id); }
      { const r = new Round({ seed: 7, zone: { terrain: 'plain' }, sides: [side({ skills: KIT[id], arts: all4(1) }, { troops: [60] }), side([{ hp: 500, hpMax: 500 }, { id: 'y', hp: 500, hpMax: 500 }], { troops: [60, 60] })] }), o = r.off[0][0], [a, b] = r.off[1], slot = HOME[id]; go(r, 30); put(o, -10); put(a, 8); put(b, 0); for (const t of [0, 1]) for (const f of r.off[t]) r.command(t, { t: 'stop' }, f.k); go(r, 1); full(o); assert.ok(r.cast(0, slot, a.x, a.z)); const E = of(go(r, 60), 'huntend'); assert.ok(E.length && E.every(e => e.foe === 1), `${id} 뒤에 선 적장이 맞음`); assert.equal(a.from[2], 0); }
    }
  });
  test('여러 대를 쏘는 무장기는 한 대마다 새로 겨눈다. 발이 묶이는 것은 모두 맞았을 때뿐이다', () => {
    { const { r, o, q, slot, s } = pair('kkotsal', 26); r.command(1, { t: 'move', x: q.x, z: 30 }); go(r, 12); const v = q.vz, t = (8 + 26 / s.shape.v * 30) / 30; assert.ok(v > 8); r.cast(0, slot, q.x, q.z + v * t); const L = go(r, 90, () => { q.stun = 0; }), H = of(L, 'hunt'); assert.equal(H.length, 3); assert.ok(H[1].dz > H[0].dz + .05 && H[2].dz > H[0].dz + .05, H.map(e => e.dz.toFixed(2)).join()); assert.equal(of(L, 'strike').length, 3); assert.equal(of(L, 'root').length, 1); }
    { const { r, q, slot } = pair('kkotsal', 26); r.cast(0, slot, q.x, q.z + 7); const L = go(r, 90), E = of(L, 'huntend').sort((a, b) => a.i - b.i); assert.deepEqual(E.map(e => e.foe), [null, 0, 0]); assert.equal(of(L, 'root').length, 0, '한 대가 빗나가면 묶이지 않는다'); assert.equal(of(L, 'strike').length, 2); }
  });
  test('적장의 형편에 따라 더 아픈 몫은 모두 곱해도 1.3배까지다', () => {
    let most = 0; for (const id of FOE) for (const stage of [1, 2]) { const { r, o, q, slot } = pair(id, FACE, {}, {}, stage), s = o.sk[slot], M = r.magic; assert.ok(near(M.keen(s, q, null, farOf(s, 5)), 1), id); q.flight = r.tick; q.hp = q.hpMax * .05; q.stun = r.tick + 9; q.bow = true; const k = M.keen(s, q, null, farOf(s, s.shape.range)); most = Math.max(most, k); assert.ok(k > 1.2 && k <= MOVE.most + 1e-9, `${id} ${k}`); } assert.ok(near(most, 1.3) && near(MOVE.most, 1.3));
  });

  test('멀리 있는 적장을 노리면 달려가서 쓴다. 명령을 내리면 그만두고, 쓰기 전에는 기력이 줄지 않는다', () => {
    for (const drive of [false, true]) {
      const { r, o, q, slot } = pair('yeonhwancham', 60); r.command(0, drive ? { t: 'stop' } : null); assert.equal(o.driven, drive); assert.ok(r.cast(0, slot, q.x, q.z)); assert.deepEqual({ t: o.cmd.t, slot: o.cmd.slot, o: o.cmd.o }, { t: 'skill', slot, o: 0 }); assert.equal(o.mp, o.mpMax); assert.equal(o.driven, drive);
      const L = go(r, 260); assert.equal(of(L, 'strike').length, 5, drive ? '몰 때' : '스스로'); assert.equal(o.driven, drive); assert.ok(drive ? ['idle', 'stop'].includes(o.cmd.t) : o.cmd === null);
    }
    for (const stop of [{ t: 'stop' }, { t: 'move', x: -40, z: 0 }, { t: 'amove', x: -40, z: 0 }, { t: 'dash', x: -40, z: 0 }, null]) {
      const { r, o, q, slot } = pair('yeonhwancham', 60); assert.ok(r.cast(0, slot, q.x, q.z)); go(r, 12); r.command(0, stop); assert.notEqual(o.cmd?.t, 'skill'); const L = go(r, 90); assert.equal(of(L, 'cast').length, 0, JSON.stringify(stop)); assert.equal(o.fill[slot], 1);
    }
  });

  test('맞붙어 쓰는 무장기는 적장이 없으면 까닭을 알려 주고, 때리기 전에 적장을 잃으면 쓰지 않은 것으로 친다(R도). 날아가는 것은 겨눈 적장을 잃어도 그대로 날아간다', () => {
    for (const [id, how] of [['mechigi', 'fall'], ['mechigi', 'hide'], ['hochi', 'fall'], ['soyo', 'fall'], ['geumsaja', 'fall']]) {
      const { r, o, q, slot } = pair(id, FACE); assert.ok(r.cast(0, slot, q.x, q.z)); assert.equal(o.ult, slot === 3); go(r, 2); assert.equal(o.mp, o.mpMax - o.costs[slot]); if (how === 'fall') q.hp = 0; else { q.hideT = q.cd = r.tick + 90; q.cutT = q.looseT = -1; } const L = go(r, 30); assert.equal(of(L, 'strike').length, 0, id); assert.ok(o.mp === o.mpMax && o.fill[slot] === 1 && o.ult === false && o.spent[slot] === 0, `${id} ${how} 기력 ${o.mp}`); assert.ok(!r.skillLog.some(e => e.id === id));
    }
    for (const id of ['nakil', 'sokkeul']) { const { r, o, q, slot } = pair(id, 16); assert.ok(r.cast(0, slot, q.x, q.z)); go(r, 9); q.hp = 0; const L = go(r, 90); assert.ok(of(L, 'huntend').every(e => e.foe === null) && of(L, 'strike').length === 0, id); assert.ok(o.mp === o.mpMax - o.costs[slot] && o.spent[slot] === 1, id); }
    const s = new Round({ seed: 3, zone: { terrain: 'plain' }, sides: [side({ skills: KITS.brute.skills }), side([{}, { id: 'y' }])] }); go(s, 5); s.off[1].forEach(v => { v.out = 'fall'; }); const w = s.off[0][0]; w.fill.fill(1); assert.equal(w.slot(2).lack, 'foe'); assert.ok(!s.cast(0, 2, 0, 0));
  });

  test('맞붙어 쓰는 무장기는 병사들 속에 숨은 적장에게 바로 닿지 않는다. 사이를 막아선 적병을 치워야 쓴다', () => {
    for (const id of BODY) {
      const { r, o, q, slot, s, front } = crowd(id), z = r.squads[1].filter(S => S.n > 0).sort((a, b) => Math.abs(a.cz) - Math.abs(b.cz))[0].az; put(q, front + 2.4, z); put(o, front - 2.2, z); assert.ok(dist(o, q) < s.shape.range && !r.magic.near(o, s.shape, q), `${id} 두 줄 뒤`); assert.equal(o.slot(slot).lack, null);
      assert.ok(r.cast(0, slot, q.x, q.z), id); assert.ok(o.castT < 0 && o.cmd.t === 'skill' && o.mp === o.mpMax, `${id} 헤치고 들어간다`); for (const i of foesOf(r)) if (Math.abs(r.x[i] - front) < 9 && Math.abs(r.z[i] - z) < 5) { r.x[i] = r.px[i] = front + 40; r.z[i] = r.pz[i] = -30; } put(o, front - 2.2, z); q.cutT = q.looseT = -1; q.cd = r.tick + 30; assert.equal(of(go(r, 2), 'cast').length, 1, `${id} 길이 트이면 쓴다`); assert.equal(o.mp, o.mpMax - o.costs[slot]);
    }
  });
  test('스스로 움직이는 장수는 날아오는 것을 보고 사람만큼 늦게, 난이도만큼 비켜선다. 달아나거나 붙들렸으면 거의 맞고, 사람이 맡은 장수는 스스로 비켜서지 않는다', t => {
    const hit = (d, how, n = 60) => { let h = 0; for (let k = 0; k < n; k++) {
      const id = FLY.filter(x => HOME[x] === 2)[k % 7], { r, o, q, slot, s } = pair(id, 30); r.brain[1] = { level: d, think() {} }; r.command(1, how === 'driven' ? { t: 'stop' } : null); go(r, 3 + k); put(o, -14); const m = s.shape.range * .55; put(q, -14 + m); full(o); if (how === 'held') q.stun = r.tick + 60; q.dashCd = 0; q.cutT = q.looseT = -1; assert.ok(r.cast(0, slot, q.x, q.z)); h += of(go(r, 60), 'huntend').some(e => e.foe === 0);
    } return h / n; }, F = [0, 1, 2].map(d => hit(d, 'free')); t.diagnostic(`가만히 선 적장을 사거리의 가운데에서 쏘면 쉬움 보통 어려움 ${F.map(v => (100 * v).toFixed(0) + '%').join(' ')}`);
    assert.ok(F[0] > F[1] && F[1] > F[2] && F[0] > .7 && F[1] > .4 && F[1] < .8 && F[2] > .2 && F[2] < .6, F.join()); for (const d of [0, 2]) { assert.ok(hit(d, 'held', 14) === 1, '붙들린 적장'); assert.ok(hit(d, 'driven', 14) === 1, '사람이 맡은 장수'); }
  });

  test('둘 다 서로 달려들면 한 사람만 닿고, 같은 씨앗이면 늘 같은 사람이다', () => {
    const one = seed => { const r = new Round({ seed, zone: { terrain: 'plain' }, sides: [side({ skills: KITS.blade.skills }), side({ skills: KITS.blade.skills })] }); go(r, 30); const [o, q] = [r.off[0][0], r.off[1][0]]; put(o, -9); put(q, 9); full(o); full(q); r.command(0, { t: 'stop' }); r.command(1, { t: 'stop' }); go(r, 1); assert.ok(r.cast(0, 2, q.x, q.z) && r.cast(1, 2, o.x, o.z)); const S = of(go(r, 120), 'strike'); clean(r, '맞돌진'); return S.map(e => e.team).join(''); };
    const L = Array.from({ length: 12 }, (_, i) => one(i)); assert.ok(L.every(v => v === '00000' || v === '11111'), L.join()); assert.ok(L.includes('00000') && L.includes('11111')); assert.deepEqual(L, Array.from({ length: 12 }, (_, i) => one(i)));
  });

  test('잇달아 붙잡히면 멈추는 시간이 절반, 그다음은 4분의 1로 준다. 풀려난 지 6초가 지나면 처음으로 돌아간다', () => {
    for (const [id, own] of [['hochi', 0], ['nungil', 0], ['baekhap', 30], ['mechigi', 16]]) {                       // own: 던져져 나는 동안처럼 줄지 않는 시간(tick)
      const { r, o, q, slot } = pair(id, 8, {}, { hp: 9000, hpMax: 9000 }), held = wait => { go(r, wait); put(o, -10); put(q, -10 + (id === 'nungil' ? 8 : FACE)); q.cutT = q.looseT = -1; q.cd = r.tick + 99; full(o); o.ult = false; assert.ok(r.cast(0, slot, q.x, q.z), id); let n = 0; const L = go(r, 110, () => { o.cd = r.tick + 9; if (r.tick < q.stun) n++; }); assert.equal(of(L, 'strike').length, SKILLS[id].shape.n, `${id} 짧게 붙잡혀도 친 횟수는 같다`); return n; };
      const [a, b, c, d, z] = [0, 0, 0, 0, 200].map(w => held(w) - own), why = `${id} ${[a, b, c, d, z]}`; assert.ok(a >= 15 && near(b, a * .5, a * .12 + 2) && near(c, a * .25, a * .12 + 3) && near(d, c, 2) && near(z, a, 2), why); clean(r, why);
    }
  });
  test('지력이 높은 장수는 무장기에 덜 다치고, 지력으로 싸우는 장수의 무장기는 더 아프다', () => {
    const hurt = (id, A, B) => { const { r, o, q, slot } = pair(id, FACE, {}, B); Object.assign(o, A); r.cast(0, slot, q.x, q.z); go(r, 110); return q.from[2]; };
    for (const id of ['maengho', 'baekhap']) { const a = hurt(id, {}, {}), b = hurt(id, {}, { int: 90 }), c = hurt(id, { str: 45, int: 90 }, {}); assert.ok(a > 5 && b < a * .88 && b > a * .7 && near(c / a, 1 + DUEL.hurt, .06), `${id} ${[a, b, c].map(v => v.toFixed(1))}`); }
  });

  // ── 넓이: 덮는 땅 안에 선 적병은 모두 쓰러진다 ──
  // 적병을 그 자리에 굳혀 두고 쓴다. 그 땅(area.js) 안에 선 사람은 모두 쓰러지고, 밖에 선 사람은 한 명도 쓰러지지 않는다
  test('덮는 땅 안의 적병은 모두 쓰러지고 밖의 적병은 멀쩡하다: 몫도 운도 없다', t => {
    const say = [], bad = [], LOOSE = new Set(['bounce', 'device', 'zig', 'spin', 'salvo', 'stars', 'flit', 'beasts']), STAY = new Set(['ring', 'orbit', 'quake', 'star', 'dance']);
    for (const stage of [1, 2]) for (const id of LIVE) {
      if (!SKILLS[id].men || SKILLS[id].shape.k === 'foe' || SKILLS[id].cage) continue; const mid = ['ring', 'spin', 'orbit', 'quake', 'star', 'dance'].includes(SKILLS[id].shape.k), { r, o, slot, s } = crowd(id, stage, { gap: mid ? -8 : 8, A: { gift: { area: 1.5, duel: 1 } }, B: { troop: SKILLS[id].el === 'arrow' ? 'spear' : 'sword' } }), a = r.sense.bestAim(0, slot), L = foesOf(r), X0 = o.x, Z0 = o.z; assert.ok(a, id); o.hp = o.hpMax = 9999;
      const A = areaOf(s.shape, o.x, o.z, a.ax, a.az, o.dir); if (s.shape.k === 'star' && s.echo) { const w = Math.atan2(a.az - o.z, a.ax - o.x) + Math.PI / s.shape.n, B = areaOf(s.shape, o.x, o.z, o.x + 30 * Math.cos(w), o.z + 30 * Math.sin(w), o.dir), one = A.has; A.has = (x, z, m) => one(x, z, m) || B.has(x, z, m); } const inside = new Set(L.filter(i => A.has(r.x[i], r.z[i]))), edge = new Set(L.filter(i => A.has(r.x[i], r.z[i], .9) !== A.has(r.x[i], r.z[i], -.9))); assert.ok(r.cast(0, slot, a.ax, a.az), id); go(r, 260 + (o.warn ? o.warn.t1 - r.tick : 0), () => { for (const i of L) { r.haltT[i] = r.tick + 9; r.kx[i] = r.kz[i] = 0; } o.hp = o.hpMax; o.cd = r.tick + 9; if (STAY.has(s.shape.k)) put(o, X0, Z0); }); const E = r.skillLog.find(e => e.id === id); assert.ok(E, id + ' 끝나지 않음');      // 둘레를 치는 것은 장수와 함께 움직인다: 사람들에게 떠밀리지 않게 제자리에 세워 두고 땅만 본다
      const dead = new Set(L.filter(i => !(r.hp[i] > 0))), left = [...inside].filter(i => !dead.has(i) && !edge.has(i) && r.team[i] === 1), out = s.call ? [] : [...dead].filter(i => !inside.has(i) && !edge.has(i)); say.push(`${s.name}${stage > 1 ? '+' : ''} ${dead.size}/${inside.size}`);
      if (LOOSE.has(s.shape.k) ? dead.size < 5 : left.length || out.length > (s.back ? 1 : 0)) bad.push(`${id} ${stage}단계 ${s.shape.k}: 안에 선 ${inside.size}명 가운데 살아남은 ${left.length}명, 밖에서 쓰러진 ${out.length}명`);
    }
    t.diagnostic(say.join(', ')); assert.deepEqual(bad, []);
  });
  test('살아남는 까닭은 설명에 적힌 것뿐이다: 깃발과 철벽, 물에 든 사람에게 불, 숲과 치켜든 방패에 화살', () => {
    const fell = (id, more = {}, set) => { const { r, o, slot, s } = crowd(id, 1, { gap: 8, A: { gift: { area: 3, duel: 1 } }, ...more }), a = r.sense.bestAim(0, slot), L = foesOf(r), A = areaOf(s.shape, o.x, o.z, a.ax, a.az, o.dir), I = L.filter(i => A.has(r.x[i], r.z[i])); set?.(r, I); assert.ok(r.cast(0, slot, a.ax, a.az)); go(r, 150, () => { for (const i of L) { r.haltT[i] = r.tick + 9; r.kx[i] = r.kz[i] = 0; } o.hp = o.hpMax; o.cd = r.tick + 9; }); return I.filter(i => !(r.hp[i] > 0)).length / I.length; };
    assert.ok(fell('banwol') > .95); const g = fell('banwol', {}, (r, I) => { for (const i of I) { r.guardT[i] = r.tick + 200; r.guardV[i] = .5; } }); assert.ok(g > .25 && g < .75, `깃발 아래 ${g.toFixed(2)}`);
    const bow = fell('hwasalbi', { B: { troop: 'spear' } }), shield = fell('hwasalbi'); assert.ok(bow > .95 && shield < .97 && shield > .5, `화살에 창병 ${bow.toFixed(2)}, 치켜든 방패 ${shield.toFixed(2)}`); const wood = fell('hwasalbi', { B: { troop: 'spear' }, more: { zone: { terrain: 'forest', foot: 999 } } }); assert.ok(wood > .25 && wood < .85, `숲 ${wood.toFixed(2)}`);
  });
  test('지력으로 싸우는 장수일수록 Q와 R에 병사가 더 든다: 제갈량이면 PACK.mind만큼. 붙잡는 것과 W, E, 적힌 초와 수는 그대로다', () => {
    const at = (kit, str, int, lv = 1) => calm({ skills: KITS[kit].skills, arts: all4(1), gift: { area: 1.3, duel: 1.1 }, str, int, lv }).off[0][0]; assert.deepEqual([[90, 60], [70, 70], [40, 85], [30, 98]].map(([str, int]) => mindOf({ str, int })), [0, 0, 1, 1]); assert.ok(near(mindOf({ str: 60, int: 82.5 }), .5));
    for (const lv of [1, 30]) for (const kit of Object.keys(KITS)) { const a = at(kit, 90, 60, lv), m = at(kit, 60, 82.5, lv), b = at(kit, 40, 95, lv); for (let i = 0; i < 4; i++) {
      const id = a.sk[i].id, s = SKILLS[id], k = [m, b].map(o => o.sk[i].kills / (a.sk[i].kills || 1)); if (!s.men || i === 1 || i === 2 || s.role === 'hold' || s.role === 'way' || s.cage || s.stun >= 2 || s.shape.k === 'foe') { assert.deepEqual(b.sk[i], a.sk[i], id); continue; }
      assert.ok(near(k[1], 1 + PACK.mind, .02) && near(k[0], 1 + PACK.mind / 2, .02), `${id} ${k}`); assert.deepEqual([b.sk[i].stun, b.sk[i].slow, b.sk[i].call, b.sk[i].duel, b.sk[i].shape.dur, b.sk[i].shape.range], [a.sk[i].stun, a.sk[i].slow, a.sk[i].call, a.sk[i].duel, a.sk[i].shape.dur, a.sk[i].shape.range], id); } }
  });
  test('랭크가 높을수록 Q와 R에 병사가 더 들고, Q는 땅을 다 덮지 않으며 R은 전장의 폭 안에 든다', () => {
    const men = (id, i, lv) => { const o = { ...statsAt(id, lv), lv }, k = kitOf(id).skills[i]; return artOf(k, 1, spreadOf(o, k, i, giftOf(id, lv).area)).kills; }; for (const i of [0, 3]) assert.ok(men('guanyu', i, 20) > men('xuhuang', i, 20) && men('xuhuang', i, 20) > men('zhoucang', i, 20) && men('zhoucang', i, 20) > men('panfeng', i, 20)); assert.ok(near(men('xuhuang', 0, 20) / men('panfeng', 0, 20), 1.55 ** PACK.gift, .02));
    let n = 0; for (const o of OFFICERS) for (const lv of [1, 30]) for (const st of [1, 2]) kitOf(o.id).skills.forEach((id, i) => { if (!SKILLS[id].men || (i !== 0 && i !== 3)) return; n++; const h = artOf(id, st, spreadOf({ ...statsAt(o.id, lv), lv }, id, i, giftOf(o.id, lv).area)).shape, r = Math.max(0, ...[h.r || 0].flat()), top = i ? 36 : 24; assert.ok(r <= top, `${o.id} ${id} 반지름 ${r}m`); assert.ok((h.L || 0) <= (i ? 105 : 95) && ((h.w || 0) <= (i ? 38 : 30) || h.L < 40), `${o.id} ${id} ${h.L}x${h.w}m`); }); assert.ok(n > 400);
  });
  test('Q W E가 차는 초는 waitOf가 정하고, 판을 열 때와 쓴 뒤에 엔진이 그대로 쓴다', () => {
    assert.deepEqual(waitOf({ str: 90, int: 60 }), [18, 18]); const { r, o, slot } = pair('banwol', 40, { str: 40, int: 95 }); assert.deepEqual([o.span[0], o.span[1], o.span[2]], Array(3).fill(waitOf(o)[0])); assert.ok(r.cast(0, slot, 10, 0)); assert.equal(o.span[0], waitOf(o)[1]);
  });
  test('타고난 솜씨와 실험장의 배수가 넓이와 피해를 바꾼다. 사건에는 쓴 넓이가 실린다', () => {
    const at = more => calm({ skills: KITS.blade.skills, arts: all4(1), lv: 1, ...more }).off[0][0], a = at({ gift: { area: 1, duel: 1 } }), b = at({ gift: { area: 1.85, duel: 1.3 } }), c = at({ gift: { area: 1, duel: 1 }, areaK: [2, 1, 1, .5], coolK: [.5, 9, 9, 1], costK: [2, 1, 1, 1] }); assert.ok(near(b.sk[0].kills / a.sk[0].kills, 1.85 ** PACK.gift, .01) && near((b.sk[0].shape.r / a.sk[0].shape.r) ** 2, 1.85 ** (PACK.gift / PACK.crowd), .03)); assert.ok(near(c.sk[0].kills / a.sk[0].kills, 2 ** PACK.crowd, .01) && near((c.sk[0].shape.r / a.sk[0].shape.r) ** 2, 2, .03) && near(c.sk[3].kills / a.sk[3].kills, .5 ** PACK.crowd, .01)); assert.equal(c.costs[0], a.costs[0] * 2);
    const { r, o, q, slot } = pair('banwol', 40, {}, {}, 1, { gift: { area: 1.85, duel: 1.3 }, coolK: [.5, 1, 1, 1] }); r.cast(0, slot, q.x, 0); const L = go(r, 60), E = L.filter(e => e.skill === 'banwol'); assert.ok(E.length >= 2 && E.every(e => e.size === o.sk[0].size && e.stage === 1), JSON.stringify(E[0])); assert.equal(o.span[0], SLOT.cool[0] * .5); assert.equal(o.span[2], SLOT.cool[2] * .5);
    const hurt = duel => { const { r, q, slot } = pair('yeonhwancham', 8, {}, {}, 1, { gift: { area: 1, duel } }); r.cast(0, slot, q.x, q.z); go(r, 90); return q.from[2]; }; assert.ok(near(hurt(1.3) / hurt(1), 1.3, .02));
  });
  test('설명에는 쓰러뜨리는 수도 피해도 비율도 없고, R의 설명은 배우기 전까지 숨는다', () => {
    for (const id of IDS) for (const t of [SKILLS[id].desc, SKILLS[id].more]) assert.doesNotMatch(t, /%|절반|배로 |적병 \d+명까지|하나가 다시|등급|피해 \d/, `${id} ${t}`);
    assert.equal(sayOf('samo', 0, 3), '배우면 알게 됨'); assert.equal(moreOf('samo', 0, 3), ''); assert.equal(sayOf('samo', 1, 3), SKILLS.samo.desc); assert.equal(sayOf('banwol', 0, 0), SKILLS.banwol.desc); assert.equal(moreOf('banwol', 0, 0), SKILLS.banwol.more);
  });
  test('이어지는 무장기: 차례마다 echo를 알리고 한 번만 끝난다', () => {
    const E = LIVE.filter(id => artOf(id, 2).echo && !artOf(id, 1).echo); assert.ok(E.length >= 5, `${E.length}개`);
    for (const id of E) { const n = artOf(id, 2).echo + 1, { r, o, slot } = crowd(id, 2, { gap: SKILLS[id].shape.k === 'ring' ? -6 : 3 }), a = r.sense.bestAim(0, slot); assert.ok(r.cast(0, slot, a.ax, a.az), id); const L = go(r, 330, () => { o.hp = o.hpMax; }), S = of(L, 'echo').filter(e => e.skill === id); assert.deepEqual(S.map(e => [e.i, e.n]), Array.from({ length: n - 1 }, (_, i) => [i + 1, n]), id); assert.equal(of(L, 'skillend').filter(e => e.skill === id).length, 1, id); }
  });
  test('레벨이 오르면 적장 피해가 1%씩 늘고, 덮는 넓이와 적힌 초와 배수는 그대로다', () => {
    assert.ok(near(powerOf(0, 1), 1) && near(powerOf(3, 30), 1.29, .001)); const at = lv => { const { r, o, slot } = pair('gomu', 30, {}, {}, 1, { lv }); r.cast(0, slot, 0, 0); go(r, 12); return [o.bf.atk, Math.round((o.buffs.gomu.t1 - r.tick) / 30)]; }; assert.deepEqual(at(1), at(30)); assert.deepEqual(at(1), [SKILLS.gomu.shape.atk, SKILLS.gomu.shape.dur]);
    const { o: a } = crowd('banwol', 1, { A: { lv: 1 } }), { o: b } = crowd('banwol', 1, { A: { lv: 30 } }); for (const i of [0, 3]) { assert.equal(b.sk[i].kills, a.sk[i].kills); assert.deepEqual(b.sk[i].shape, a.sk[i].shape); }
    const hurt = lv => { const { r, q, slot } = pair('yeonhwancham', 8, {}, {}, 1, { lv }); r.cast(0, slot, q.x, q.z); go(r, 90); return q.from[2]; }; assert.ok(near(hurt(30) / hurt(1), 1.29, .02));
  });

  // ── 몸을 움직이는 모양 ──
  test('도약: 뜬 동안은 아무도 못 때리고, 겨눈 곳에 내려앉고, 성벽과 전장의 끝을 넘지 않는다', () => {
    for (const id of OF('leap')) {
      const { r, o, q, slot, s } = pair(id, 70), h = s.shape, x = o.x, z = o.z; assert.ok(r.cast(0, slot, x + 10, z + 8)); let top = 0; const hp = o.hp, L = go(r, 90, () => { top = Math.max(top, o.h); if (r.tick < o.air) o.harm(50, 0); }), e = of(L, 'land')[0]; assert.equal(of(L, 'leap').length, 1); assert.ok(e && Math.hypot(e.x - x - 10, e.z - z - 8) < 1.5 && e.r === h.r, id); assert.ok(top > 3 && o.h === 0, `${id} 높이 ${top}`); assert.equal(o.hp, hp); void q;
    }
    for (const land of LANDS) for (const id of ['manin', 'chukji']) for (const [x, z] of [[500, 0], [0, 500], [60, -300], [500, 30]]) {
      const r = new Round({ seed: 5, zone: { terrain: land, home: 1 }, sides: [side({ skills: [id] }), side()] }), o = r.off[0][0]; go(r, 20); full(o); if (land === 'gate') put(o, GEO.wall - 14); assert.ok(r.cast(0, 0, x, z)); go(r, 60); clean(r, land); assert.ok(o.x <= r.ground.xmax + .01 && o.x >= r.ground.xmin - .01 && Math.abs(o.z) <= r.ground.zmax + .01, `${land} ${o.x.toFixed(1)}, ${o.z.toFixed(1)}`); if (land === 'gate' && !(r.ground.open > 0)) assert.ok(o.x < GEO.wall + .5, `성벽을 넘음 ${o.x.toFixed(1)}`);
    }
  });
  test('오가며 꿰뚫기와 돌면서 베기: 정한 만큼 치고, 끝나면 몸이 풀린다', () => {
    for (const k of ['zig', 'spin']) for (const id of OF(k)) for (const stage of [1, 2]) {
      const slot = HOME[id], r = calm({ skills: KIT[id], arts: all4(stage) }, { troop: 'spear' }), h = artOf(id, stage).shape; r.order(1, 'hold'); go(r, 120); const o = r.off[0][0], front = Math.min(...r.squads[1].filter(S => S.n > 0).map(S => S.ax)); put(o, front - 4); r.command(0, { t: 'stop' }); go(r, 1); full(o); assert.ok(r.cast(0, slot, o.x + 20, 0)); if (k === 'spin') r.command(0, { t: 'move', x: o.x + 8, z: 0 }); const x = o.x, L = go(r, 240), E = of(L, k === 'zig' ? 'zig' : 'turn');
      assert.equal(E.length, h.n, id); assert.ok(E.every((e, i) => e.i === i && e.n === h.n)); assert.ok(!o.busy && o.h === 0 && of(L, 'skillend').length === 1); assert.ok(of(L, 'skillend')[0].n > 15, `${id} ${of(L, 'skillend')[0].n}명`); if (k === 'spin') assert.ok(o.x > x + 3, '돌면서 움직이지 않음'); clean(r, id);
    }
  });
  test('힘 돋우기: 정한 시간 동안만 세지고 덜 다치며, 체력은 차지 않는다', () => {
    for (const id of OF('self')) for (const stage of [1, 2]) {
      const { r, o, slot, s } = pair(id, 40, {}, {}, stage), h = s.shape; o.hp = 120; assert.ok(r.cast(0, slot, o.x, o.z)); const E = of(go(r, 20), 'self')[0]; assert.ok(E && near((E.t1 - E.t0) / 30, h.dur, .05)); for (const k of ['atk', 'quick', 'speed', 'def']) assert.ok(near(o.own[k], (h[k] || 1) * (k === 'atk' ? 1 + (s.frenzy || 0) * (1 - o.hp / o.hpMax) : 1), .01), `${id} ${k} ${o.own[k]}`);
      const was = o.hp, sh = o.shield; o.harm(10, 2); go(r, 1); assert.ok(near(was - o.hp + sh - o.shield, 10 * o.own.def * (o.driven && o.pals > 3 ? OFF.hand : 1), .6), `${id} ${was - o.hp}`); go(r, h.dur * 30); assert.deepEqual({ ...o.own }, { atk: 1, quick: 1, speed: 1, def: 1 }); assert.ok(o.hp <= was);
    }
  });
  test('벨 때마다 더 세지는 기술은 제가 쓰러뜨린 만큼만, 정한 끝까지 세진다', () => {
    for (const id of LIVE.filter(k => SKILLS[k].rage)) { const { r, o, slot, s } = crowd(id, 1, { gap: 0 }), [step, most] = s.rage; o.hp = o.hpMax = 9999; assert.ok(r.cast(0, slot, 0, 0)); go(r, 12); const k0 = o.buffs[id].n0, base = s.shape.atk; let top = 0, k = o.kills; r.command(0, { t: 'attack', i: foesOf(r)[0] }); go(r, 180, () => { if (o.buffs[id]) { assert.ok(near(o.own.atk, base * (1 + Math.min(most, (k - k0) * step)), .001), `${id} ${o.own.atk} ${k - k0}명`); top = Math.max(top, o.own.atk); } k = o.kills; }); assert.ok(top > base * 1.05, `${id} 세지지 않음 ${top}`); assert.ok(top <= base * (1 + most) + .001); }
  });

  // ── 꾀어내기 ──
  test('도발: 둘레의 적병이 그 장수만 쫓아와 때린다. 적장은 걸리지 않고, 그동안 덜 다친다', () => {
    for (const id of OF('taunt')) {
      const { r, o, q, slot, s } = crowd(id, 1, { gap: 6 }), h = s.shape, L0 = foesOf(r).filter(i => Math.hypot(r.x[i] - o.x, r.z[i] - o.z) < h.r - 1), far = L => L.reduce((a, i) => a + Math.hypot(r.x[i] - o.x, r.z[i] - o.z), 0) / L.length, before = far(L0); o.hp = o.hpMax = 9999; assert.ok(L0.length > 20); assert.ok(r.cast(0, slot, 0, 0)); const L = go(r, 12), E = of(L, 'taunt')[0]; assert.ok(E && E.r === h.r && near((E.t1 - E.t0) / 30, h.dur, .1)); assert.ok(o.tauntT > r.tick && near(o.own.def, h.def));
      go(r, 60); const men = L0.filter(i => r.hp[i] > 0); assert.ok(men.every(i => r.lureO[i] === o.idx && r.lureT[i] > r.tick), id); assert.ok(far(men) < before * .8, `${id} ${before.toFixed(1)} → ${far(men).toFixed(1)}`); assert.ok(men.every(i => r.tg[i] < 0 || r.tg[i] === r.n + o.idx), '다른 사람을 때림'); assert.equal(q.stun <= r.tick, true); assert.ok(o.from[0] > 5, '맞지도 않음'); go(r, h.dur * 30); assert.ok(men.every(i => !(r.lureT[i] > r.tick)) && o.tauntT <= r.tick); clean(r, id);
    }
  });
  test('분신: 적병이 분신에게 몰려가고 장수는 모습을 감춘다. 손을 쓰면 드러난다', () => {
    const { r, o, slot, s } = crowd('bunsin', 1, { gap: 0 }), h = s.shape; assert.ok(r.cast(0, slot, 0, 0)); let L = go(r, 12); const E = of(L, 'decoy')[0], H = of(L, 'hide')[0]; assert.ok(E.spots.length === h.n && near((E.t1 - E.t0) / 30, h.dur, .1)); assert.ok(near((H.t1 - H.t0) / 30, s.hide, .1)); assert.equal(o.spots.length, h.n); r.command(0, { t: 'move', x: o.x - 40, z: 0 });
    const lured = () => foesOf(r).filter(i => r.lureT[i] > r.tick && r.lureO[i] < 0); assert.ok(lured().length > 15); go(r, 90); const men = lured(), d = men.reduce((a, i) => a + Math.min(...E.spots.map(p => Math.hypot(p.x - r.x[i], p.z - r.z[i]))), 0) / men.length; assert.ok(d < 7, `분신에게서 ${d.toFixed(1)}m`); assert.ok(o.hideT > r.tick && o.x < E.spots[0].x - 8); assert.ok(foesOf(r).every(i => r.tg[i] !== r.n + o.idx), '숨은 장수를 때림'); go(r, h.dur * 30); assert.equal(o.spots, null); assert.ok(lured().length === 0);
  });
  test('은신: 적병도 적장도 알아채지 못하고, 제 손으로 치는 순간 드러나며, 그 첫 칼은 더 아프다', () => {
    const hit = sneak => { const { r, o, q, slot } = pair('bangul', 4, {}, {}, 1); if (sneak) { r.cast(0, slot, 0, 0); go(r, 12); assert.ok(o.hideT > r.tick); assert.equal(r.magic.prey(q, q.x, q.z), null); assert.equal(r.command(1, { t: 'attack', o: 0 }), false); assert.ok(!r.grid[0].ids.slice(0, r.grid[0].m).includes(r.n + o.idx), '격자에 보임'); } const L = []; r.command(0, { t: 'attack', o: 0 }); while (!q.from[1] && r.tick < 300) L.push(...go(r, 1)); if (sneak) { assert.equal(of(L, 'seen').length, 1); assert.ok(o.hideT <= r.tick); } return q.from[1]; };
    const a = hit(false), b = hit(true); assert.ok(b > a * 1.3, `${a.toFixed(1)} → ${b.toFixed(1)}`);
    const { r, o, slot, s } = pair('bangul', 40); r.cast(0, slot, 0, 0); go(r, 12); go(r, s.hide * 30); assert.ok(o.hideT <= r.tick);
  });
  test('매혹: 홀린 적병은 끝까지 우리 편이 된다. 남은 수와 쓰러진 수의 셈이 맞는다', () => {
    for (const [id, stage] of [['maehok', 1], ['maehok', 2], ['wolhamu', 2]]) {
      const { r, o, slot, s } = crowd(id, stage, { gap: id === 'wolhamu' ? 0 : 6, men: [40, 100] }), a = r.sense.bestAim(0, slot), n = [r.men(0), r.men(1)], want = s.charm || s.shape.n; assert.ok(r.cast(0, slot, a.ax, a.az)); let E = null; for (let k = 0; k < 40 && !E; k++) E = of(go(r, 5, () => { o.hp = o.hpMax; }), 'charm')[0]; assert.ok(E, id); go(r, 20, () => { o.hp = o.hpMax; }); assert.equal(E.men.length, want, id); for (const i of E.men) assert.equal(r.team[i], 0); assert.ok(r.men(0) > n[0] - 5 && r.men(0) <= n[0] + want); for (const t of [0, 1]) assert.equal(r.men(t), r.men0[t] - r.dead[t]);
      const live = E.men.filter(i => r.hp[i] > 0); assert.ok(live.length > 0); go(r, 400, () => { o.hp = o.hpMax; }); for (const S of r.sqs) for (const f of S.files) for (const i of f) assert.ok(r.sq[i] === S.idx && r.team[i] === S.team); r.finish(0, 'rout'); assert.equal(r.over.left[0], foesOf(r, 0).length); clean(r, id);
    }
    // 병종이 다른 적병도 데려온다: 제 무기를 그대로 든다
    const { r, slot } = crowd('maehok', 1, { A: { troop: 'bow' }, B: { troop: 'spear' }, gap: 6 }), a = r.sense.bestAim(0, slot); r.cast(0, slot, a.ax, a.az); const E = of(go(r, 40), 'charm')[0]; assert.ok(E.men.length > 0 && E.men.every(i => r.team[i] === 0 && r.type[i] === 1)); go(r, 200); assert.ok(r.sqs.every(S => S.n >= 0));
  });

  // ── 길 열고 막기 ──
  test('길 열기: 앞이 비고, 열려 있는 동안 적병이 들어오지 못한다. 다치는 사람은 없다', () => {
    const inside = (r, b) => foesOf(r).filter(i => { const dx = r.x[i] - b.x, dz = r.z[i] - b.z, a = dx * b.dx + dz * b.dz, l = Math.abs(dx * -b.dz + dz * b.dx); return a > 1 && a < b.L - 1 && l < b.w / 2 - .6 && r.st[i] !== ST.AIR; }).length;
    for (const stage of [1, 2]) { const { r, o, slot, s } = crowd('gilyeolgi', stage), sum = () => foesOf(r).reduce((a, i) => a + r.hp[i], 0), hp = sum(); assert.ok(r.cast(0, slot, o.x + 30, 0)); const L = go(r, 24), b = of(L, 'part')[0]; assert.ok(near((b.t1 - b.t0) / 30, s.shape.dur, .1) && b.w === s.shape.w); assert.ok(o.own.speed > 1.2); assert.ok(sum() > hp - 30, `다친 만큼 ${(hp - sum()).toFixed(0)}`); r.order(1, 'charge'); let most = 0; go(r, (s.shape.dur - 1) * 30, () => { most = Math.max(most, inside(r, b)); }); assert.ok(most <= 2, `${stage}단계 길 안의 적병 ${most}명`); }
    // 만군 속의 한 칼: 적진 속에서 맞붙은 적장을 치면 돌아 나올 길이 열려 있다
    const { r, o, q, slot, front } = crowd('mangun', 1); put(o, front + 6); put(q, front + 6 + FACE); assert.ok(r.cast(0, slot, q.x, q.z)); const L = go(r, 40), b = of(L, 'part')[0]; assert.ok(b && b.L > 14 && b.x < front, `길이 ${b?.L} ${b?.x} ${front}`); go(r, 10); assert.ok(inside(r, b) <= 3, `${inside(r, b)}명`); assert.equal(of(L, 'skillend').length, 1);
  });
  test('벽: 적은 병사도 장수도 지나지 못하고, 세운 편은 지난다. 사라지면 다시 지난다. 아무도 끼지 않는다', () => {
    for (const id of OF('wall')) for (const stage of [1, 2]) {
      const { r, o, q, slot, s } = crowd(id, stage, { gap: 30 }), h = s.shape, X = o.x + 14; put(q, X + 12, 0); assert.ok(r.cast(0, slot, X, 0)); const L = go(r, 10), b = of(L, 'wall')[0]; assert.ok(b && b.W === h.W && b.burn === (s.burn ? 1 : 0) && near((b.t1 - b.t0) / 30, h.dur, .1)); r.order(1, 'charge'); r.command(1, { t: 'move', x: X - 12, z: 0 }); let through = 0, foe = false;
      const s0 = r.x.slice(), side = i => Math.sign((r.x[i] - b.x) * b.dx + (r.z[i] - b.z) * b.dz); let was = foesOf(r).map(side), ids = foesOf(r); go(r, h.dur * 30 - 12, () => { ids.forEach((i, k) => { if (r.hp[i] <= 0) return; const v = side(i), l = Math.abs((r.x[i] - b.x) * -b.dz + (r.z[i] - b.z) * b.dx); if (v !== was[k] && l < b.W / 2 - 1 && r.st[i] !== ST.AIR && r.tick < b.t1) through++; was[k] = v; }); if (Math.abs(q.z - b.z) < b.W / 2 - 2 && Math.abs(q.x - b.x) < 1) foe = true; }); assert.equal(through, 0, `${id} 벽을 지나간 적병`); assert.equal(foe, false, `${id} 적장이 벽을 지남`); void s0;
      if (id === 'mokchaek') { const u = r.squads[0].find(S => S.n > 0); assert.ok(u); } go(r, 200); const mid = foesOf(r).filter(i => r.x[i] < X - 2).length; assert.ok(mid > 20 || r.over, `${id} 벽이 사라진 뒤에도 막힘 ${mid}`);
    }
    // 세운 편의 장수는 걸어서 지나간다. 적장은 벽 끝으로 돌아온다
    const { r, o, q, slot } = pair('mokchaek', 30); assert.ok(r.cast(0, slot, 0, 0)); go(r, 10); r.command(0, { t: 'move', x: 10, z: 0 }); r.command(1, { t: 'move', x: -14, z: 0 }); let swing = 0; go(r, 110, () => { swing = Math.max(swing, Math.abs(q.z)); }); assert.ok(o.x > 7, `세운 편 ${o.x.toFixed(1)}`); assert.ok(swing > 13, `적장이 돌아간 폭 ${swing.toFixed(1)}`);
  });
  test('창끝이 남은 땅과 팔진도: 정한 시간 동안 적이 들어오지도, 나가지도 못한다', () => {
    { const { r, o, slot, s } = crowd('changrim', 2, { gap: 14 }); assert.ok(r.cast(0, slot, o.x + 22, 0)); const L = go(r, 95), b = of(L, 'bar')[0]; assert.ok(b && near((b.t1 - b.t0) / 30, s.bar, .1) && near(b.L, s.shape.W) && b.w === s.shape.w && Math.abs(b.dz) > .99, JSON.stringify(b)); r.order(1, 'charge'); let m = 0; while (r.tick < b.t1 - 5) { go(r, 1); o.hp = o.hpMax; m = Math.max(m, foesOf(r).filter(i => { const x = r.x[i] - b.x, z = r.z[i] - b.z, a = x * b.dx + z * b.dz, l = Math.abs(x * -b.dz + z * b.dx); return a > 3 && a < b.L - 3 && l < b.w / 2 - 2 && r.st[i] < ST.AIR; }).length); } assert.ok(m <= 3, `닫힌 땅 안의 적병 ${m}명`); }
    { const { r, o, q, slot, s } = crowd('paljin', 1, { gap: 14 }), a = r.sense.bestAim(0, slot); put(q, a.ax + 2, a.az); assert.ok(r.cast(0, slot, a.ax, a.az)); go(r, 20); const R = s.shape.r, men = foesOf(r).filter(i => Math.hypot(r.x[i] - a.ax, r.z[i] - a.az) < R - 1.5); assert.ok(men.length > 30); r.order(1, 'charge'); r.command(1, { t: 'move', x: a.ax - 60, z: 0 }); let most = 0, foe = 0; go(r, s.shape.dur * 30 - 24, () => { for (const i of men) if (r.hp[i] > 0 && r.st[i] < ST.AIR) most = Math.max(most, Math.hypot(r.x[i] - a.ax, r.z[i] - a.az)); foe = Math.max(foe, Math.hypot(q.x - a.ax, q.z - a.az)); }); assert.ok(most < R + .6 && foe < R + .6, `병사 ${most.toFixed(1)}m, 적장 ${foe.toFixed(1)}m, 반지름 ${R}`); go(r, 20); r.command(1, { t: 'move', x: a.ax - 60, z: 0 }); go(r, 200); assert.ok(Math.hypot(q.x - a.ax, q.z - a.az) > R, '풀린 뒤에도 갇혀 있음'); void o; }
  });

  // ── 불러내기 ──
  test('불러낸 병사: 정한 수가 나타나 싸우고, 남은 병사로 세지 않으며, 때가 되면 사라진다', () => {
    for (const [id, stage] of [['maebok', 1], ['maebok', 2], ['hopyo', 1], ['hopyo', 2], ['baekgi', 1], ['baekgi', 2]]) {
      const { r, o, slot, s } = crowd(id, stage, { gap: 12 }), c = s.call || s.shape, n0 = r.men(0), a = r.sense.bestAim(0, slot); o.hp = o.hpMax = 9999; assert.ok(r.cast(0, slot, a.ax, a.az)); hush(r, o); const L = go(r, 60), E = of(L, 'call')[0]; assert.ok(E, id); assert.equal(E.men.length, c.n, id); assert.equal(E.at, c.at); assert.ok(E.men.every(i => r.guest[i] === 1 && r.team[i] === 0 && (c.type !== 'cav' || r.ride[i] === 1))); assert.ok(r.men(0) <= n0, '남은 병사로 셈'); const alive = E.men.filter(i => r.hp[i] > 0).length; assert.ok(alive > c.n * .5, `${id} ${alive}명`);
      if (c.at === 'behind') { const X = E.men.reduce((v, i) => v + r.x[i], 0) / E.men.length; assert.ok(X > o.x + 10, `뒤에서 나타나지 않음 ${X.toFixed(1)}`); } const k0 = r.men(1); go(r, 330); assert.ok(r.men(1) < k0 || alive < c.n, `${id} 싸우지 않음`);
      if (c.dur) { const M = go(r, c.dur * 30), G = of(M, 'gone')[0]; assert.ok(E.men.every(i => r.hp[i] <= 0)); assert.ok(!G || G.men.every(i => E.men.includes(i) && r.st[i] === ST.GONE)); } else { assert.equal(E.t1, 0); full(o); if (slot < 3) { assert.ok(r.cast(0, slot, a.ax, a.az)); assert.ok(of(go(r, 20), 'call')[0].men.every(i => !E.men.includes(i)), '두 번째도 새 병사'); } }
      r.finish(0, 'rout'); assert.equal(r.over.left[0], foesOf(r, 0).filter(i => !r.guest[i]).length, id); clean(r, id);
    }
  });
  test('연노 쇠뇌: 세운 자리에서 정한 만큼 쏘고, 때가 되면 사라진다', () => {
    for (const stage of [1, 2]) { const { r, slot, s } = crowd('jegalno', stage, { gap: 16 }), a = r.sense.bestAim(0, slot), h = s.shape; assert.ok(r.cast(0, slot, a.ax, a.az)); const L = go(r, 240), D = of(L, 'device'), S = of(L, 'shoot'); assert.equal(D.length, h.n); assert.ok(D.every(e => near((e.t1 - e.t0) / 30, h.dur, .1))); assert.ok(S.length >= Math.floor(h.dur / h.every) * h.n - h.n && S.every(e => D[e.i]), `${S.length}발`); assert.equal(of(L, 'skillend').length, 1); }
  });

  // ── 옮겨 가기, 떨어뜨리기 ──
  test('축지: 순식간에 옮겨 가고, 내려선 둘레의 적이 멈춘다', () => {
    const { r, o, slot, s } = crowd('chukji', 1, { gap: 14 }), a = r.sense.bestAim(0, slot, 0), x = o.x; assert.ok(r.cast(0, slot, a.ax, a.az)); const L = go(r, 9), E = of(L, 'blink')[0]; assert.ok(E && near(E.x, x, 1) && near(E.tx, o.x, .5) && near(E.tz, o.z, .5)); const men = foesOf(r).filter(i => Math.hypot(r.x[i] - o.x, r.z[i] - o.z) < s.shape.r - 1); assert.ok(men.length > 5 && men.every(i => r.haltT[i] > r.tick + 20)); const X = men.map(i => r.x[i]); go(r, 20); assert.ok(men.every((i, k) => r.hp[i] <= 0 || Math.abs(r.x[i] - X[k]) < 2.2), '굳은 병사가 걸음'); go(r, 60); assert.ok(men.every(i => r.haltT[i] <= r.tick));
  });
  test('낙뢰: 정한 횟수만큼 옮겨 다니고, 회오리는 천천히 나아가고, 꽃비는 서서 쏟는다', () => {
    for (const stage of [1, 2]) {
      { const { r, slot, s } = crowd('nakroe', stage), a = r.sense.bestAim(0, slot); r.cast(0, slot, a.ax, a.az); const B = of(go(r, 90), 'bolt'); assert.equal(B.length, s.shape.n); assert.ok(B.every((e, i) => e.i === i && e.n === s.shape.n && (i === 0 || near(e.x0, B[i - 1].x, .01)))); assert.ok(B.slice(1).every(e => Math.hypot(e.x - e.x0, e.z - e.z0) < s.shape.jump * 1.75)); }
      { const { r, slot, s, o } = crowd('dungap', stage); r.cast(0, slot, o.x + 40, 0); hush(r, o); const L = go(r, 200), S = of(L, 'storm'); assert.equal(S.length, s.shape.n); assert.ok(near((S[0].t1 - S[0].t0) / 30, s.shape.L / s.shape.v, .1)); const H = of(L, 'hit').filter(e => e.skill === 'dungap' && e.n > 0); assert.ok(H.length > 3 && H.at(-1).T - H[0].T > 18, '한꺼번에 지나감'); }
      { const { r, slot, s, o } = crowd('kkotbi', stage, { gap: 20 }), x = o.x; r.cast(0, slot, o.x + 40, 0); hush(r, o); go(r, 10); r.command(0, { t: 'move', x: o.x - 30, z: 0 }); const L = go(r, s.shape.dur * 30 - 4), W = of(L, 'wave'); assert.ok(near(o.x, x, 1), '쏟는 동안 움직임'); assert.equal(W.length, s.shape.n); go(r, 60); assert.ok(o.x < x - 5, '끝난 뒤에도 묶여 있음'); }
    }
  });
  test('끌어당기면 적이 모이고, 느려지면 천천히 걷고, 굳으면 그동안 싸우지 못한다', () => {
    const spread = id => {                                                              // 소용돌이 안에 있던 병사들이 가운데에서 얼마나 떨어져 있나: 쓰기 전과 뒤
      const { r, slot, s } = crowd(id, 1), h = s.shape, a = r.sense.bestAim(0, slot), x = r.x.slice(), z = r.z.slice(); assert.ok(r.cast(0, slot, a.ax, a.az)); const all = foesOf(r).filter(i => Math.hypot(x[i] - a.ax, z[i] - a.az) < h.r); let n = 0; while (all.filter(i => r.hp[i] > 0).length > all.length * .55 && n++ < 100) go(r, 1); const L = all.filter(i => r.hp[i] > 0), far = (X, Z) => L.reduce((q, i) => q + Math.hypot(X[i] - a.ax, Z[i] - a.az), 0) / L.length; return [far(x, z), far(r.x, r.z), L.length];
    };
    for (const id of LIVE.filter(q => SKILLS[q].pull)) { const [a, b, n] = spread(id); assert.ok(n > 6 && b < a * .85, `${id} 맞은 ${n}명이 ${a.toFixed(1)}m에서 ${b.toFixed(1)}m로`); }
    for (const id of ['hyeonhok', 'hotong']) { const { r, slot, s } = crowd(id, 1, { gap: 10 }), a = r.sense.bestAim(0, slot, undefined, 0); r.cast(0, slot, a.ax, a.az); go(r, 24); const men = foesOf(r).filter(i => r.haltT[i] > r.tick + 30), X = men.map(i => [r.x[i], r.z[i]]); assert.ok(men.length > 15, `${id} 굳은 ${men.length}명`); r.order(1, 'charge'); go(r, 30); assert.ok(men.filter((i, k) => r.hp[i] > 0 && Math.hypot(r.x[i] - X[k][0], r.z[i] - X[k][1]) > 1.5 && r.st[i] < ST.AIR).length < men.length * .1, `${id} 굳은 병사가 걸음`); assert.ok(men.every(i => r.atT[i] < r.tick - 24 || r.hp[i] <= 0), `${id} 굳은 병사가 칼질함`); go(r, s.stun * 30); assert.ok(men.every(i => r.haltT[i] <= r.tick)); }
    { const { r, slot } = crowd('museong', 1), n = r.sense; void n; r.cast(0, slot, 200, 0); go(r, 20); const men = foesOf(r).filter(i => r.weakT[i] > r.tick); assert.ok(men.length > 20 && men.every(i => near(r.weakV[i], .45) && r.slowT[i] > r.tick), `힘이 빠진 ${men.length}명`); }
    { const { r, slot } = crowd('dokmu', 1, { gap: 14 }), a = r.sense.bestAim(0, slot, undefined, 0); r.cast(0, slot, a.ax, a.az); go(r, 40); const men = foesOf(r).filter(i => r.vulnT[i] > r.tick); assert.ok(men.length > 20 && men.every(i => near(r.vulnV[i], SKILLS.dokmu.vuln[0]) && near(r.soft(i), SKILLS.dokmu.vuln[0])), `독에 든 ${men.length}명`); go(r, SKILLS.dokmu.shape.dur * 30 + 20); assert.ok(foesOf(r).every(i => r.vulnT[i] <= r.tick)); }
  });

  // ── 적장에게 남는 것 ──
  test('봉인, 약점, 느려짐, 표식: 정한 시간 동안만 남고, 표식은 그동안 다친 몫만큼 터진다', () => {
    { const { r, q, slot, s } = pair('bongin', 14); full(q); assert.ok(r.canCast(1, 0)); r.cast(0, slot, q.x, q.z); const L = go(r, 40); assert.ok(q.sealT > r.tick && of(L, 'seal')[0].t1 === q.sealT); full(q); assert.equal(q.slot(0).lack, 'seal'); assert.ok(!r.canCast(1, 0) && !r.cast(1, 0, 0, 0)); go(r, s.seal * 30); full(q); assert.ok(r.canCast(1, 0)); }
    { const { r, q, slot, s } = pair('yakjeom', 14); r.cast(0, slot, q.x, q.z); const L = go(r, 40); assert.ok(q.vulnT > r.tick && of(L, 'vuln')[0].foe === 0); const a = q.harm(10, 1); go(r, s.vuln[1] * 30); const b = q.harm(10, 1); assert.ok(near(a / b, s.vuln[0], .01), `${a} ${b}`); }
    { const { r, q, slot } = pair('tuchang', 14); r.cast(0, slot, q.x, q.z); go(r, 40); assert.ok(q.slowT > r.tick && near(q.slowV, .45)); r.command(1, { t: 'move', x: 60, z: 0 }); go(r, 30); const v = Math.hypot(q.vx, q.vz); assert.ok(v < OFF.run * .55, `빠르기 ${v.toFixed(1)}`); go(r, 70); assert.ok(Math.hypot(q.vx, q.vz) > OFF.run * .8); }
    for (const id of ['saho']) { const { r, q, slot, s } = pair(id, 14); r.cast(0, slot, q.x, q.z); const L = go(r, 45); assert.ok(of(L, 'mark')[0] && q.markT > r.tick, id); const at = q.markD, d = q.harm(20, 1) + q.harm(12, 2); const M = go(r, s.mark[0] * 30 + 5), B = of(M, 'burst')[0]; assert.ok(B && near(B.dmg, (d + at) * s.mark[1], .6), `${id} ${B?.dmg} ${(d + at) * s.mark[1]}`); assert.equal(q.markT, 0); }
  });
  test('쇠사슬: 적장이 제 병사들 사이로 끌려와 내 앞에 선다', () => {
    for (const id of FOE.filter(k => SKILLS[k].shape.by === 'hook')) { const { r, o, q, slot } = crowd(id, 1, { gap: 8 }); put(q, o.x + 17, 4); const L0 = r.n; assert.ok(r.cast(0, slot, q.x, q.z)); let L = go(r, 1), n = 0; while (!of(L, 'hook').length && n++ < 60) L = go(r, 1); const E = of(L, 'hook')[0]; assert.ok(E && E.foe === 0 && E.t1 > E.t0, id); while (r.tick <= E.t1) go(r, 1); assert.ok(dist(o, q) < 6.5, `${id} ${dist(o, q).toFixed(1)}m`); assert.ok(near(q.x, E.x, 1.2) && near(q.z, E.z, 1.2)); assert.ok(q.stun > r.tick, '끌려온 뒤 곧바로 움직임'); void L0; clean(r, id); }
  });
  test('쓰러지지 않는 몸과 보호막: 체력은 1 밑으로 내려가지 않고, 보호막이 먼저 닳는다', () => {
    { const { r, o, slot, s } = pair('maenghahu', 60); o.hp = 30; r.cast(0, slot, 0, 0); hush(r, o); const L = go(r, 12); assert.ok(of(L, 'undying')[0].t1 === o.undyT && near((o.undyT - r.tick) / 30, s.undying, .3)); go(r, 60, () => o.harm(40, 0)); assert.ok(!o.out && o.hp >= 1, `체력 ${o.hp}`); while (r.tick < o.undyT + 1) go(r, 1); o.harm(40, 0); go(r, 3); assert.ok(o.out); }
    { const { r, o, slot, s } = pair('balsi', 60); r.cast(0, slot, 0, 0); const E = of(go(r, 12), 'shield')[0]; assert.ok(near(E.max, o.hpMax * s.shield[0]) && o.shieldT === E.t1); const hp = o.hp; o.harm(10, 0); go(r, 1); assert.equal(o.hp, hp); assert.ok(near(o.shield, E.max - 10 * s.shape.def * (o.pals > 3 ? OFF.hand : 1), .1)); o.harm(500, 0); go(r, 1); assert.ok(o.hp < hp && o.shield === 0); }
  });
  test('달아나는 적장, 다친 적장에게 더 아픈 기술이 있고, 밀고 가기와 되돌아오기가 된다', () => {
    const hurt = (id, hp) => { const { r, q, slot } = pair(id, FACE); q.hp = q.hpMax * hp; r.cast(0, slot, q.x, q.z); go(r, 60); return q.from[2]; }; const a = hurt('mangun', 1), b = hurt('mangun', .4); assert.ok(b > a * 1.12 && b < a * 1.25, `만군참 ${a.toFixed(0)} ${b.toFixed(0)}`);
    { const { r, o, q, slot } = pair('nodo', 14), x = q.x; r.cast(0, slot, 60, 0); go(r, 40); assert.ok(q.x > x + 12 && dist(o, q) < 8, `밀고 간 거리 ${(q.x - x).toFixed(1)}`); }
    { const { r, o, slot, s } = pair('yongdam', 90), x = o.x, z = o.z; r.cast(0, slot, 60, 0); go(r, 8 + s.shape.L / s.shape.v * 30 + 2); assert.ok(o.x > x + s.shape.L - 4, `나아간 거리 ${(o.x - x).toFixed(1)}`); const E = of(go(r, s.back * 30 + 30), 'back')[0]; assert.ok(E && near(o.x, x, 1.5) && near(o.z, z, 1.5), `돌아온 자리 ${o.x.toFixed(1)}`); }
    { const { r, slot } = crowd('dokki', 1), a2 = r.sense.bestAim(0, slot); r.cast(0, slot, a2.ax, a2.az); const E = of(go(r, 90), 'back')[0]; assert.ok(E, '도끼가 돌아오지 않음'); }
  });

  // ── 우리 병사 돕기 ──
  test('의로운 깃발: 그 자리에 선 우리 병사만 덜 다친다. 부활은 제 병사만 일으킨다', () => {
    { const { r, o, slot, s } = pair('uiui', 70); const S = r.squads[0].find(q => q.n > 0); put(o, S.cx, S.cz); go(r, 1); r.cast(0, slot, 0, 0); const E = of(go(r, 14), 'zone')[0]; assert.ok(E.r === s.shape.r); let a = 0, b = 0; for (const i of foesOf(r, 0)) { const d = Math.hypot(r.x[i] - E.x, r.z[i] - E.z); if (d < E.r - .5) { a++; assert.ok(near(r.soft(i), s.shape.def), `${r.soft(i)}`); } else if (d > E.r + .5) { b++; assert.equal(r.soft(i), 1); } } assert.ok(a > 10 && b > 0, `${a} ${b}`); go(r, s.shape.dur * 30); assert.ok(foesOf(r, 0).every(i => r.soft(i) === 1)); }
    { const { r, slot, s } = pair('indeok', 70); let k = 0; for (const i of foesOf(r, 0)) if (k < 50) { r.hurt(i, 999, 1); k++; } go(r, 60); const n = r.men(0); r.cast(0, slot, 0, 0); go(r, 20); assert.equal(r.men(0) - n, Math.round(50 * s.shape.revive)); assert.equal(r.men(0), r.men0[0] - r.dead[0]); }
  });

  // ── 무장기마다 하는 특별한 일 ──
  test('적장의 몸을 움직이는 기술: 등 뒤로 던지고, 가로질러 오가고, 쇠사슬로 붙들고, 홀려서 걸어오게 한다', () => {
    { const { r, o, q, slot, s } = pair('baekhap', FACE); r.cast(0, slot, q.x, q.z); const L = go(r, 90), E = of(L, 'toss')[0], x = o.x; assert.ok(E && near(Math.hypot(E.x - E.x0, E.z - E.z0), s.shape.back, 1.5) && E.r === s.shape.r, JSON.stringify(E)); assert.ok(q.x < x - 15, `던져진 곳 ${(q.x - x).toFixed(1)}`); assert.equal(q.h, 0); assert.ok(!q.busy); }
    for (const stage of [1, 2]) { const { r, o, q, slot, s } = pair('geumsaja', FACE, {}, {}, stage); r.cast(0, slot, q.x, q.z); const L = go(r, 100), Z = of(L, 'zig').filter(e => e.skill === 'geumsaja'); assert.equal(Z.length, s.shape.n); assert.ok(Z.every((e, i) => e.i === i && e.foe === 0)); assert.ok(dist(o, q) < 14 && !o.busy); }
    { const { r, o, q, slot, s } = pair('swaesaseul', 18); r.cast(0, slot, q.x, q.z); let L = go(r, 1), n = 0; while (!of(L, 'leash').length && n++ < 40) L = go(r, 1); const E = of(L, 'leash')[0]; assert.ok(E && near((E.t1 - E.t0) / 30, s.shape.dur, .1)); r.command(1, { t: 'move', x: 110, z: 0 }); go(r, 40); let far = 0; while (r.tick < E.t1 - 1) { go(r, 1); far = Math.max(far, dist(o, q)); } assert.ok(far < s.shape.len + .6, `쇠사슬 끝에서 ${far.toFixed(1)}m`); go(r, 3); r.command(1, { t: 'move', x: 110, z: 0 }); go(r, 60); assert.ok(dist(o, q) > s.shape.len + 4, '풀린 뒤에도 묶여 있음'); }
    { const { r, o, q, slot, s } = pair('nungil', 22); r.cast(0, slot, q.x, q.z); let L = go(r, 1), n = 0; while (!of(L, 'walk').length && n++ < 60) L = go(r, 1); const E = of(L, 'walk')[0], d = dist(o, q); assert.ok(E && near((E.t1 - E.t0) / 30, s.walk, .15)); full(q); r.command(1, { t: 'move', x: 110, z: 0 }); let act = 0; while (r.tick < E.t1 - 1) { const M = go(r, 1); if (r.canCast(1, 0) || of(M, 'cast').length) act++; } assert.ok(dist(o, q) < d - 6 && act === 0, `${d.toFixed(1)}m에서 ${dist(o, q).toFixed(1)}m로, 손쓴 횟수 ${act}`); go(r, 60); assert.ok(dist(o, q) > d - 6, '풀려난 뒤에도 끌려옴'); }
  });
  test('적장에게 남는 것: 발이 묶이고, 돌진하지 못하고, 독에 천천히 다친다. 등 뒤에 선다', () => {
    { const { r, q, slot, s } = pair('kkotsal', 20); r.cast(0, slot, q.x, q.z); let L = go(r, 1), n = 0; while (!of(L, 'root').length && n++ < 90) L = go(r, 1); const E = of(L, 'root')[0]; assert.ok(E && near((E.t1 - E.t0) / 30, s.bind, .1) && q.rootT === E.t1); full(q); r.command(1, { t: 'move', x: 110, z: 0 }); go(r, 8); const x = q.x; while (r.tick < E.t1 - 1) go(r, 1); assert.ok(near(q.x, x, .6), `발이 묶인 채 ${(q.x - x).toFixed(1)}m 움직임`); go(r, 60); assert.ok(q.x > x + 5, '풀린 뒤에도 못 움직임'); }
    { const { r, o, q, slot, s } = pair('soyo', FACE); r.cast(0, slot, q.x, q.z); const L = go(r, 45), E = of(L, 'pin')[0]; assert.ok(E && near((E.t1 - E.t0) / 30, s.pin, .1)); assert.ok(o.x > q.x, '등 뒤에 서지 않음'); r.command(1, { t: 'dash', x: 60, z: 0 }); go(r, 3); assert.ok(r.tick - q.dashT > 20, '묶인 동안 돌진함'); }
    { const { r, o, q, slot, s } = pair('bido', 20); r.cast(0, slot, q.x, q.z); let L = go(r, 1), n = 0; while (of(L, 'venom').length === 0 && n++ < 60) L = go(r, 1); go(r, 18); r.command(0, { t: 'stop' }); const a = q.from[2], h = q.hp; go(r, 60); const b = q.from[2]; go(r, s.venom[1] * 30); const c = q.from[2]; go(r, 60); assert.ok(b > a + 3 && c > b + 3 && q.from[2] - c < .5, `독 ${[a, b, c, q.from[2]].map(v => v.toFixed(1))}`); assert.ok(q.hp < h - 8 && near((c - a) / c, s.venom[0], .12), `천천히 들어온 몫 ${((c - a) / c).toFixed(2)}`); void o; }
  });
  // 때가 지나도 적장이 눈앞에 홀로 있으면 병사들은 에워싼 채로 둔다(ring.js). 그래서 적장을 숨기고 본다
  test('몰이사냥: 둘레의 우리 병사가 그 적장에게 몰려가고, 때가 지나 적장이 사라지면 제 대로 돌아간다', () => {
    const r = calm({ skills: KITS.rider.skills, arts: all4(1) }, { hp: 9000, hpMax: 9000 }); go(r, 60); const [o, q] = [r.off[0][0], r.off[1][0]], S = r.squads[0].filter(x => x.n > 0), X = Math.max(...S.map(x => x.ax)); put(o, X + 2); put(q, X + 18); for (const t of [0, 1]) { r.order(t, 'hold'); r.command(t, { t: 'stop' }); } go(r, 1); full(o); const by = () => foesOf(r, 0).filter(i => Math.hypot(r.x[i] - q.x, r.z[i] - q.z) < 7).length, n0 = by();
    assert.ok(r.cast(0, 1, q.x, q.z)); const L = go(r, 100), E = of(L, 'prey')[0]; assert.ok(E && E.foe === 0 && E.men.length > 20 && near((E.t1 - E.t0) / 30, SKILLS.gareugi.shape.dur, .1)); assert.ok(by() > n0 + 8, `둘러싼 병사 ${n0} → ${by()}`); assert.equal(o.from[2] + q.from[2], 0); while (r.tick <= E.t1 + 1) go(r, 1); assert.ok(E.men.every(i => r.lureT[i] <= r.tick)); put(q, 150); q.hideT = 1e9; go(r, 360); const off = foesOf(r, 0).filter(i => r.x[i] > X + 11).length; assert.ok(off < 8, `제 대로 돌아오지 않은 병사 ${off}`);
  });
  test('공성계: 적병은 둘레에 들어오지 못하고 안에 있던 적병도 물러난다. 적장은 드나든다', () => {
    const { r, o, q, slot, s } = crowd('gongseong', 1, { gap: 2 }), inside = k => foesOf(r).filter(i => Math.hypot(r.x[i] - o.x, r.z[i] - o.z) < s.shape.r - k && r.st[i] < ST.AIR).length, n0 = inside(0); assert.ok(n0 > 20); r.cast(0, slot, o.x, o.z); const E = of(go(r, 50), 'ward')[0]; assert.ok(E && near((E.t1 - E.t0) / 30, s.shape.dur, .1)); r.order(1, 'charge'); put(q, o.x + 30, 0); r.command(1, { t: 'move', x: o.x + 8, z: 0 }); let most = 0, foe = 99; while (r.tick < E.t1 - 1) { go(r, 1); o.hp = o.hpMax; if (r.tick > E.t0 + 75) most = Math.max(most, inside(2)); foe = Math.min(foe, dist(o, q)); }
    assert.ok(most <= 2, `안에 남은 적병 ${n0} → ${most}`); assert.ok(foe < 14, `적장 ${foe.toFixed(1)}m`); go(r, 120, () => { o.hp = o.hpMax; }); assert.ok(inside(2) > 5, '풀린 뒤에도 들어오지 않음');
  });
  test('거문고 한 가락: 잠든 적병은 싸우지도 걷지도 않고, 맞으면 쓰러지며, 때가 되면 깬다', () => {
    const { r, o, slot, s } = crowd('tangeum', 1, { gap: 6 }), all = foesOf(r).filter(i => Math.hypot(r.x[i] - o.x, r.z[i] - o.z) < s.shape.r - 1), X = r.x.slice(), Z = r.z.slice(); r.cast(0, slot, o.x, o.z); const L = go(r, 20), men = all.filter(i => r.haltT[i] > r.tick); assert.ok(of(L, 'sleep').length === 1 && men.length > 15 && men.length >= all.length - 2, `${men.length}/${all.length}`); r.order(1, 'charge'); go(r, 60); assert.ok(men.filter(i => Math.hypot(r.x[i] - X[i], r.z[i] - Z[i]) > 1.5).length < men.length * .1); r.hurt(men[0], 8, 3, o.idx); go(r, 2); assert.ok(!(r.hp[men[0]] > 0), '잠든 채 맞고도 버팀'); go(r, s.stun * 30); assert.ok(men.every(i => r.haltT[i] <= r.tick));
  });
  test('짝을 돕기: 망매지갈은 짝의 무장기를 채우고, 결단의 칼은 걸린 것을 풀고 한동안 막는다', () => {
    const two = (id, B = {}) => { const k = KIT[id], man = (n, m) => ({ id: n, skills: m, arts: all4(1) }), r = new Round({ seed: 7, zone: { terrain: 'plain' }, sides: [side([man('a', k), man('b', KITS.blade.skills)], { troops: [100, 100] }), side([{ id: 'c', skills: KIT.bongin, arts: all4(1), ...B }], { troops: [100] })] }); go(r, 30); for (const o of r.offs) full(o); r.command(1, { t: 'stop' }); for (const k of [0, 1]) r.command(0, { t: 'stop' }, k); return { r, o: r.off[0][0], m: r.off[0][1], q: r.off[1][0], slot: HOME[id] }; };
    { const { r, o, m, slot } = two('maesil'), s = o.sk[slot]; m.fill.fill(.1); assert.ok(r.cast(0, slot, o.x, o.z, 0)); const L = go(r, 10); assert.equal(of(L, 'haste').length, 2); assert.ok(near(m.fill[0], .1 + s.haste, .04) && m.fill[0] === m.fill[2], `짝 ${m.fill[0].toFixed(2)}`); assert.ok(o.fill[0] < .5 && o.fill[0] > .2, `저 ${o.fill[0].toFixed(2)}`); assert.ok(m.fill[3] < .2, 'R까지 참'); }
    { const { r, o, m, q, slot } = two('gyeoldan'), s = o.sk[slot]; m.sealT = m.slowT = r.tick + 300; m.slowV = .5; const j = foesOf(r, 0)[0]; r.haltT[j] = r.tick + 300; assert.ok(r.cast(0, slot, o.x, o.z, 0)); const L = go(r, 10); assert.ok(of(L, 'cleanse').length === 1 && m.sealT <= r.tick && m.slowT <= r.tick && r.haltT[j] <= r.tick); assert.ok(r.magic.steelT[0] > r.tick && near((r.magic.steelT[0] - r.tick) / 30, s.steel, .4)); put(m, 0); put(q, 20); assert.ok(r.cast(1, 2, m.x, m.z)); go(r, 60); assert.ok(m.sealT <= r.tick, '막는 동안 봉인됨'); go(r, s.steel * 30); full(q); put(m, 0); put(q, 20); r.cast(1, 2, m.x, m.z); go(r, 30); assert.ok(m.sealT > r.tick, '때가 지나도 막음'); }
  });
  test('우리 병사 돕기: 함께 싸우는 장수와 그 병사도 같이 받고, 장수를 잃은 병사는 남은 장수를 따른다', () => {
    let n = 0; for (const id of LIVE) for (const h of [SKILLS[id].shape.k === 'aid' ? SKILLS[id].shape : SKILLS[id].aid].filter(h => h?.dur && (h.atk || h.def))) {
      const man = (n, m) => ({ id: n, skills: m, arts: all4(1), lv: 30 }), r = new Round({ seed: 7, zone: { terrain: 'plain' }, sides: [side([man('a', KIT[id]), man('b', KITS.blade.skills)], { troops: [100, 100] }), side([{ id: 'c', skills: [], arts: all4(0) }], { troops: [100] })] }); go(r, 30); const [o, m] = r.off[0], slot = HOME[id]; full(o); r.command(1, { t: 'stop' });
      assert.ok(r.cast(0, slot, o.x, o.z, 0), id); hush(r, o); go(r, 12); for (const k of [0, 1]) { const b = r.buff(0, k); assert.ok(near(b.atk, h.atk || 1) && near(b.def, h.def || 1) && near(b.speed, h.speed || 1), `${id} ${k}번 장수의 병사 ${JSON.stringify(b)}`); } assert.equal(r.buff(1, 0).atk, 1); m.hp = 0; go(r, 3); assert.ok(m.out && near(r.buff(0, 1).atk, h.atk || 1), `${id} 장수를 잃은 병사`); go(r, h.dur * 30 + 5); assert.ok(near(r.buff(0, 0).atk, 1) && near(r.buff(0, 1).def, 1), `${id} 끝난 뒤`); n++;
    } assert.ok(n >= 4, `${n}개`);
  });
  test('컴퓨터는 적을 묶고 늦추는 무장기를 우리 병사가 그 틈을 쓸 수 있을 때 쓴다: 앞줄이 멀리 떨어져 있으면 아낀다', () => {
    for (const id of ['hyeonhok', 'dokmu', 'hotong', 'museong']) { const { r, slot, front } = crowd(id, 1, { gap: 14 }), worth = () => r.sense.bestAim(0, slot, undefined, 5)?.aid ?? 0, far = worth(); const near2 = r.squads[0].filter(S => S.n > 0); for (const S of near2) S.gap = 6; const close = worth(); assert.ok(far > 0 && close > far * 2, `${id} 멀 때 ${far.toFixed(2)}, 닿을 때 ${close.toFixed(2)}`); void front; }
  });
  test('팔백 결사대: 가까운 병사 몇 명만 정한 시간 동안 쓰러지지 않는다', () => {
    for (const stage of [1, 2]) { const { r, o, slot, s } = pair('palbaek', 60, {}, {}, stage); r.cast(0, slot, o.x, o.z); const E = of(go(r, 10), 'band')[0]; assert.ok(E && E.men.length === s.few && near((E.t1 - E.t0) / 30, s.undying, .1)); const out = foesOf(r, 0).filter(i => !E.men.includes(i)), far = i => Math.hypot(r.x[i] - o.x, r.z[i] - o.z); assert.ok(Math.max(...E.men.map(far)) < Math.min(...out.map(far)) + 2.5); r.hurt(E.men[0], 800, 0, -1); r.hurt(out[0], 800, 0, -1); go(r, 2); assert.ok(r.hp[E.men[0]] > 0 && !(r.hp[out[0]] > 0)); while (r.tick <= E.t1) go(r, 1); r.hurt(E.men[0], 800, 0, -1); go(r, 2); assert.ok(!(r.hp[E.men[0]] > 0)); }
  });
  test('제 몸을 바꾸는 기술: 가시는 되돌려 주고, 질주는 다치지 않게 튕겨 내고, 노익장은 멀리 꿰뚫고, 갑옷을 벗으면 다칠수록 세진다', () => {
    { const { r, o, q, slot, s } = pair('balsi', 3, {}, { hp: 900, hpMax: 900 }); r.cast(0, slot, o.x, o.z); go(r, 10); const d = 10 * o.bear(1); o.harm(10, 1, .3, 0, 0, q); const E = of(go(r, 1), 'thorn')[0]; assert.ok(E && E.foe === 0 && E.skill === 'balsi' && near(E.dmg, d * s.thorn, 1e-6), JSON.stringify(E)); while (r.tick <= o.thornT) go(r, 1); const n = q.from[1]; o.harm(10, 1, .3, 0, 0, q); assert.equal(q.from[1], n); }
    { const { r, o, slot } = crowd('balsi', 1, { gap: 0 }); r.order(1, 'charge'); r.cast(0, slot, o.x, o.z); const E = of(go(r, 200, () => { o.hp = o.hpMax; o.cd = r.tick + 9; }), 'thorn').filter(e => e.man !== undefined); assert.ok(E.length > 3 && E.every(e => !(r.hp[e.man] > 0)), `가시에 쓰러진 병사 ${E.length}명`); }
    { const run = cast => { const { r, o, slot } = crowd('bijang', 1, { gap: 3 }), x = o.x, n = r.men(1); if (cast) r.cast(0, slot, o.x + 30, 0); go(r, 9); r.command(0, { t: 'move', x: o.x + 40, z: 0 }); const L = go(r, 85, () => { o.hp = o.hpMax; o.cd = r.tick + 9; }); return [o.x - x, n - r.men(1), L]; }, [a] = run(false), [b, dead] = run(true); assert.ok(b > a + 12, `그냥 ${a.toFixed(1)}m, 질주 ${b.toFixed(1)}m`); assert.ok(dead <= 2, `튕겨 난 적병 ${dead}명이 쓰러짐`); }
    { const { r, o, q, slot, s } = pair('noik', 40, {}, { hp: 9000, hpMax: 9000 }, 1, { troop: 'bow', id: 'huangzhong', skills: KITS.huangzhong.skills }), R = o.range; r.cast(0, slot, o.x, o.z); go(r, 10); assert.ok(near(o.range, R * s.reach, .01) && o.own.bore === s.bore); r.command(0, { t: 'attack', o: 0 }); const S = of(go(r, 120), 'shot').filter(e => e.o === 0 && e.team === 0); assert.ok(S.length > 1 && S.every(e => e.long === 1)); while (o.own.bore) go(r, 1); assert.ok(near(o.range, R, .01)); void q; }
    { const { r, o, slot, s } = pair('naui', 60); r.cast(0, slot, o.x, o.z); go(r, 10); const a = o.own.atk; o.hp = o.hpMax * .3; go(r, 2); assert.ok(near(a, s.shape.atk, .03) && near(o.own.atk, s.shape.atk * (1 + s.frenzy * .7), .03), `${a} ${o.own.atk}`); }
  });

  test('아무 순간에 끊겨도 깨지지 않는다: 준비 중, 달려드는 중, 치는 중, 뜬 동안에 쓰러지거나 판이 끝난다', () => {
    const BODILY = LIVE.filter(id => ['foe', 'leap', 'zig', 'spin', 'dash', 'self', 'barrage', 'blink', 'taunt', 'decoy', 'call', 'wall', 'part', 'charm'].includes(SKILLS[id].shape.k)); let n = 0;
    for (const id of BODILY) for (const at of [0, 4, 9, 13, 19, 27, 40]) for (const how of ['foe', 'me', 'over', 'stun', 'both']) {
      const { r, o, q, slot } = pair(id, BODY.includes(id) ? FACE : 14, { seed: 3 + at, men: 40 }, {}, 1 + (at & 1)); if (!r.cast(0, slot, q.x, q.z)) assert.fail(id); go(r, at); n++;
      if (how === 'foe' || how === 'both') q.hp = 0; if (how === 'me' || how === 'both') o.hp = 0; if (how === 'over') r.finish?.(1, 'withdraw'); if (how === 'stun') { o.stun = r.tick + 30; r.magic.halt?.(o); }
      go(r, 170); clean(r, `${id} ${at} ${how}`); assert.ok(o.h === 0 && q.h === 0, `${id} ${at} ${how}: 떠 있는 채로 남음`); if (!r.over && !o.out && how !== 'stun') assert.ok(!o.busy, `${id} ${at} ${how}: 묶여 있음`);
    }
    assert.ok(n > 1500, `${n}번`);
  });

  test('모든 무장기를 아무렇게나 써도 숫자가 깨지지 않고, 체력이 늘지 않고, 같은 씨앗이면 똑같다', () => {
    const one = seed => {
      const R = i => rand(seed, 5, i, 701), any = (L, i) => L[Math.floor(R(i) * L.length)], per = seed % 3 ? 2 : 1, land = LANDS[seed % LANDS.length], man = (t, k) => ({ id: `o${t}${k}`, str: 50 + 50 * R(20 + t * 9 + k), int: 90, troop: any(['sword', 'spear', 'bow', 'cav'], 40 + t * 9 + k), lv: 1 + Math.floor(R(60 + t * 9 + k) * 30), arts: [0, 1, 2, 3].map(i => 1 + Math.floor(R(300 + t * 40 + k * 10 + i) * 2)), skills: [0, 1, 2, 3].map(i => any(IDS, 80 + t * 40 + k * 10 + i)) });
      const r = new Round({ seed, zone: { terrain: land, up: land === 'hill' ? 0 : null, home: 1 }, sides: [0, 1].map(t => side(Array.from({ length: per }, (_, k) => man(t, k)), { ai: null })), limit: 45 }); if (seed % 2) r.brain[1] = new Commander(null, 1, 1); const h = createHash('md5'), top = r.offs.map(o => o.hp);
      while (!r.over && r.tick < 1500) {
        if (r.tick % 7 === 0) { const t = r.tick % 14 ? 1 : 0, k = Math.floor(rand(seed, r.tick, 1, 702) * per), o = r.off[t][k], u = i => rand(seed, r.tick, i, 703); if (u(9) < .5) { o.fill.fill(1); o.spent.fill(0); o.ult = false; } if (u(8) < .5) o.mp = o.mpMax; if (!r.brain[t]) { r.cast(t, Math.floor(u(1) * 4), o.x + (u(2) - .4) * 120 * o.dir, (u(3) - .5) * 80, k); if (u(4) < .3) r.command(t, any([null, { t: 'stop' }, { t: 'move', x: (u(5) - .5) * 160, z: (u(6) - .5) * 70 }, { t: 'dash', x: (u(5) - .5) * 160, z: 0 }, { t: 'attack', o: 0 }], r.tick), k); } if (u(7) < .05) r.order(t, any(['charge', 'advance', 'hold', 'gather', 'scatter', 'retreat'], r.tick + 1)); }
        r.step(); r.ev.length = 0; if (r.tick % 5 === 0) { clean(r, `씨앗 ${seed}`); r.offs.forEach((o, i) => { assert.ok(o.hp <= top[i] + 1e-6, '체력이 늘었음'); top[i] = o.hp; assert.ok(o.x >= r.ground.xmin - 4 && o.x <= r.ground.xmax + 4 && Math.abs(o.z) <= r.ground.zmax + 1, `씨앗 ${seed} 전장 밖 ${o.x.toFixed(1)}, ${o.z.toFixed(1)}`); }); }
        if (r.tick % 30 === 0) { for (let i = 0; i < r.n; i++) assert.ok(Number.isFinite(r.x[i] + r.z[i] + r.vx[i] + r.vz[i] + r.hp[i]), `씨앗 ${seed} 병사 ${i}`); for (const t of [0, 1]) { let left = 0; for (let i = 0; i < r.n; i++) if (r.team[i] === t && !r.guest[i] && r.hp[i] > 0 && r.st[i] === ST.GONE) left++; assert.equal(r.men(t) + left, r.men0[t] - r.dead[t], `씨앗 ${seed} ${t}편의 수`); } for (const k of ['x', 'z', 'hp']) h.update(r[k].slice(0, r.n)); }
      } return h.digest('hex');
    }; for (let seed = 1; seed <= 36; seed++) { const a = one(seed); if (seed % 4 === 0) assert.equal(a, one(seed), `씨앗 ${seed}`); }
  });

  test('컴퓨터 장수는 모든 무장기를 쓸 곳에 쓴다: 적이 없는 데서 헛되이 쓰지 않고, 닿지 않는 적장에게 쓰지 않는다', t => {
    const slots = [0, 0, 0, 0], use = {}; let idle = 0, selfs = 0, far = 0, foes = 0; const L = Object.keys(KITS);
    for (let q = 0; q < 42; q++) { const K4 = [0, 1, 2, 3].map(i => L[(q * 5 + i * 9) % L.length]), man = k => ({ id: 'k' + k, skills: KITS[k].skills, arts: all4(1 + (q & 1)), troop: ['sword', 'spear', 'bow', 'cav'][q % 4], hp: 240, hpMax: 240 }), r = new Round({ seed: 40 + q, zone: { terrain: LANDS[q % 5], up: 0 }, sides: [side([man(K4[0]), man(K4[1])], { troops: [150, 150] }), side([man(K4[2]), man(K4[3])], { troops: [150, 150] })] }); r.brain[0] = new Commander(null, 0, 1); r.brain[1] = new Commander(null, 1, 1);
      while (!r.over && r.tick < 3600) { const was = r.offs.map(o => ({ x: o.x, z: o.z })); r.step(); if (r.tick % 900 === 0) for (const o of r.offs) { o.spent.fill(0); o.mp = o.mpMax; } for (const e of r.ev) if (e.t === 'cast') { const o = r.off[e.team][e.o], P = r.off[1 - e.team].filter(p => !p.out || p.outT === r.tick), h = SKILLS[e.skill].shape; slots[e.slot]++; (use[e.skill] ||= [0, 0])[0]++; if (h.k === 'self') { selfs++; if (r.sense.count(1 - e.team, o.x, o.z, 12) < 3 && P.every(p => dist(o, p) > 40)) idle++; } if (h.k === 'foe') { foes++; if (P.every(p => Math.min(dist(o, p), dist(was[o.idx], was[p.idx])) > artOf(e.skill, e.stage).shape.range + 1)) far++; } } r.ev.length = 0; } for (const e of r.skillLog) { use[e.id] ||= [1, 0]; if (e.m > 0 || e.n > 0) use[e.id][1]++; } }
    const none = LIVE.filter(id => !use[id]); t.diagnostic(`자리마다 ${slots}번, 힘 돋우기 ${selfs}번 가운데 헛되이 ${idle}번, 적장 노리기 ${foes}번, 한 번도 쓰지 않은 것 ${none.join(' ') || '없음'}`);
    assert.ok(slots.every(n => n >= 40), `자리마다 쓴 횟수 ${slots}`); assert.ok(selfs > 10 && idle <= selfs * .1, `힘 돋우기 ${selfs}번 가운데 헛되이 ${idle}번`); assert.ok(foes > 20 && far === 0, `적장 노리기 ${foes}번 가운데 멀리서 ${far}번`); assert.ok(none.length <= 3, `쓰지 않은 것: ${none}`);
  });
});
