// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 적장이 꾀를 쓴다는 것을 알리는 규칙(src/ui/hud-foe.js): 언제 말하고 언제 말하지 않나. 화면 없이 가짜 안내판으로 돈다.   node --test test/hudfoe.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Foes } from '../src/ui/hud-foe.js';

const man = (id, name, k, x = 0) => ({ id, name, k, x, z: 0, hp: 200, hpMax: 200, out: false, flight: -1 });
// 띠(say)는 진짜 안내판처럼 ok를 물어보고 띄운다. busy이면 앞의 말이 끝나기를 기다리는 것처럼 미뤄 둔다
function table({ mine = 2, foes = 2, busy = false } = {}) {
  const r = { tick: 0, over: null, off: [['유비', '관우'].slice(0, mine).map((n, k) => man('m' + k, n, k)), ['여포', '화웅'].slice(0, foes).map((n, k) => man('f' + k, n, k, 50 + k * 30))], squads: [[], []] }, out = [], wait = [];
  const H = { t: 10, tFight: 0, live: 'fight', easy: false, bubbles: [], lastAt: new Map(), k: 0, lead: () => r.off[0][H.k], say(text, kind, o) { if (H.t - (H.lastAt.get(o.key) ?? -99) < o.gap) return; H.lastAt.set(o.key, H.t); if (H.busy) wait.push([text, o]); else if (!o.ok || o.ok()) out.push(['띠', text, H.t]); }, note: text => out.push(['쪽지', text, H.t]), bark: (t, key, gap, k) => out.push(['말', key, gap, k]) };
  H.busy = busy; const F = new Foes(H); F.enter(r); let id = 0; const S = (k, n, order, mod = null) => { const q = { id: id++, k, n, order, mod, exit: false }; r.squads[1].push(q); return q; };
  const run = sec => { for (let i = 0; i < Math.round(sec * 10); i++) { H.t += .1; r.tick += 3; F.slow(r); } }, free = () => { H.busy = false; for (const [text, o] of wait.splice(0)) if (!o.ok || o.ok()) out.push(['띠', text, H.t]); };
  return { r, H, F, S, run, free, bands: () => out.filter(x => x[0] === '띠').map(x => x[1]), notes: () => out.filter(x => x[0] === '쪽지').map(x => x[1]), barks: () => out.filter(x => x[0] === '말').map(x => x.slice(1)) };
}

test('실험장의 난이도는 적의 것이다: 지켜보거나 자동으로 돌려도 우리 편은 보통 솜씨로 싸운다(난이도 풀이의 글)', async () => {
  const L = await import('../src/game/lab.js'), { Battle } = await import('../src/battle/battle.js'); for (const level of [0, 1, 2]) { const b = new Battle(L.labSetup(L.tidy({ level }), 3)); b.sides[0].human = false; assert.deepEqual([b.levelOf(0), b.levelOf(1)], [1, level]); }
});
test('물러남과 흩어짐은 1.5초를 이어져야 뜬다. 그 전에 바꾸면 말하지 않는다', () => {
  for (const [order, mod, say] of [['retreat', null, '적이 물러남'], ['advance', 'scatter', '적이 넓게 흩어짐']]) {
    const T = table(), L = [T.S(0, 50, order, mod), T.S(1, 50, order, mod)], set = (o, m = null) => { for (const q of L) { q.order = o; q.mod = m; } }; T.run(1.3); assert.deepEqual(T.bands(), []); set('hold'); T.run(3); assert.deepEqual(T.bands(), []);
    set(order, mod); T.run(1.8); assert.deepEqual(T.bands(), [say]); T.run(9); assert.equal(T.bands().length, 1, '이어지는 명령은 한 번만');
  }
});
test('돌격은 곧바로 뜨고, 거의 함께 달려들면 한 번에 말한다', () => {
  const T = table(), a = T.S(0, 50, 'charge'), b = T.S(1, 50, 'hold'); T.run(.2); b.order = 'charge'; T.run(.4); assert.deepEqual(T.bands(), ['적이 돌격해 옴']); T.run(9); assert.equal(T.bands().length, 1); assert.ok(a);
});
test('돌격과 물러남은 6초 안에 잇달아 뜨지 않는다. 6초 뒤에도 그대로면 그때 뜬다', () => {
  const T = table(), L = [T.S(0, 50, 'retreat'), T.S(1, 50, 'retreat')]; T.run(1.8); assert.deepEqual(T.bands(), ['적이 물러남']); for (const q of L) q.order = 'charge'; T.run(5.5); assert.equal(T.bands().length, 1); T.run(1); assert.deepEqual(T.bands(), ['적이 물러남', '적이 돌격해 옴']);
});
test('한 장수의 병사들만 움직이면 그의 이름으로 말한다. 병사의 일부만 따르면 말하지 않는다', () => {
  const T = table(); T.S(0, 60, 'hold'); const b = T.S(1, 20, 'charge'), c = T.S(1, 40, 'hold'); T.run(3); assert.deepEqual(T.bands(), []); c.order = 'charge'; T.run(2); assert.deepEqual(T.bands(), ['화웅의 병사들이 돌격해 옴']); assert.deepEqual(T.barks(), [['charge', 9, 1]], '그가 외친다'); assert.ok(b);
});
test('띠가 앞의 말을 기다리는 동안 틀린 말이 되면 뜨지 않고, 다시 참이 되면 새로 뜬다', () => {
  const T = table({ busy: true }), a = T.S(0, 90, 'retreat'); T.run(2); a.order = 'hold'; T.run(.3); T.free(); assert.deepEqual(T.bands(), []); a.order = 'retreat'; T.run(2); assert.deepEqual(T.bands(), ['적이 물러남']);
});
test('둘이 한 장수를 노리면: 움직이는 장수는 띠, 다른 장수는 쪽지와 4초 동안 붉은 카드. 더 먼 쪽이 외친다', () => {
  const T = table(); T.F.mind({ t: 'mind', team: 1, o: 0, kind: 'gang', foe: 0 }); assert.deepEqual(T.bands(), ['여포와 화웅이 유비를 함께 노림']); assert.deepEqual(T.notes(), []); assert.deepEqual(T.barks(), [['hunt', 12, 1]]);
  T.F.mind({ t: 'mind', team: 1, o: 0, kind: 'gang', foe: 1 }); assert.deepEqual(T.notes(), ['여포와 화웅이 관우를 함께 노림']); assert.equal(T.F.hot(1), true); T.run(4.2); assert.equal(T.F.hot(1), false);
});
test('우리 장수나 적장이 한 명뿐이면 함께 노린다고 하지 않는다', () => {
  for (const o of [{ mine: 1 }, { foes: 1 }]) { const T = table(o); T.F.mind({ t: 'mind', team: 1, o: 0, kind: 'gang', foe: 0 }); assert.deepEqual([...T.bands(), ...T.notes()], []); }
  const T = table(); T.r.off[1][1].out = true; T.F.mind({ t: 'mind', team: 1, o: 0, kind: 'gang', foe: 0 }); assert.deepEqual(T.bands(), []);
});
test('아끼는 말은 12초, 물러나는 말은 5초를 띄운다. 쓰러졌거나 달아나는 장수는 말하지 않는다', () => {
  const T = table(); T.F.mind({ t: 'mind', team: 1, o: 1, kind: 'wait' }); T.F.mind({ t: 'mind', team: 1, o: 0, kind: 'back' }); assert.deepEqual(T.barks(), [['keep', 12, 1], ['yield', 5, 0]]); T.r.off[1][0].flight = 3; T.r.off[1][1].out = true; for (const o of [0, 1]) T.F.mind({ t: 'mind', team: 1, o, kind: 'back' }); assert.equal(T.barks().length, 2);
});
test('다른 말을 하는 중이면 끝나기를 기다렸다가 하고, 너무 늦었거나 이미 써 버렸으면 하지 않는다', () => {
  const go = (kind, sec, act) => { const T = table(); T.H.bubbles.push({ team: 1, k: 0 }); T.F.mind({ t: 'mind', team: 1, o: 0, kind }); T.run(.5); assert.deepEqual(T.barks(), []); act?.(T); T.run(sec); T.H.bubbles.length = 0; T.run(.3); return T.barks(); };
  assert.deepEqual(go('back', 2), [['yield', 5, 0]]); assert.deepEqual(go('back', 5), []); assert.deepEqual(go('wait', 1), [['keep', 12, 0]]); assert.deepEqual(go('wait', 1, T => T.F.cast({ team: 1, o: 0, skill: 'a' })), [], '아끼던 것을 썼다'); assert.deepEqual(go('back', 1, T => T.F.mind({ t: 'mind', team: 1, o: 1, kind: 'wait' })), [['yield', 5, 0]], '물러난다는 말이 앞선다');
});
test('아꼈다가 쓴 바로 그 무장기에만, 여덟 명부터 글이 붙는다', () => {
  const T = table(), ripe = () => T.F.mind({ t: 'mind', team: 1, o: 0, kind: 'ripe' }), kept = (k, s, n) => T.F.kept(1, k, s, n); T.F.cast({ team: 1, o: 0, skill: 'a' }); assert.equal(kept(0, 'a', 20), null, '아끼지 않았다');
  ripe(); T.F.cast({ team: 1, o: 1, skill: 'b' }); assert.equal(kept(1, 'b', 20), null, '다른 장수'); T.F.cast({ team: 1, o: 0, skill: 'a' }); assert.equal(kept(0, 'c', 20), null, '다른 무장기'); assert.equal(kept(0, 'a', 5), null); assert.match(kept(0, 'a', 4), /기다렸다가/, '나누어 쓰러뜨려도 더한다'); assert.equal(T.F.kept(0, 0, 'a', 20), null, '우리 편');
  T.F.cast({ team: 1, o: 0, skill: 'a' }); assert.equal(kept(0, 'a', 20), null, '그다음 것에는 붙지 않는다'); ripe(); T.run(4); T.F.cast({ team: 1, o: 0, skill: 'a' }); assert.equal(kept(0, 'a', 20), null, '한참 뒤에 쓴 것');
});
test('쓰러지기 전 4초 동안 적장 둘이 저마다 제 몫을 깎았어야 함께 맞아 쓰러진 것이다', () => {
  const down = (hits, late = 0) => { const T = table(); T.run(1); const o = T.r.off[0][0]; for (const [k, d] of hits) { T.F.blow({ t: 'duel', team: 1, o: k, foe: 0, dmg: d }); o.hp -= d; } T.run(late); o.hp = 0; T.F.fall({ team: 0, o: 0 }); return T.F.both; };
  assert.deepEqual(down([[0, 90], [1, 60]]), ['m0']); assert.deepEqual(down([[0, 150]]), [], '혼자 때림'); assert.deepEqual(down([[0, 150], [1, 5]]), [], '한 번 스친 것'); assert.deepEqual(down([[0, 12], [1, 12]]), [], '거의 병사들이 쓰러뜨림'); assert.deepEqual(down([[0, 90], [1, 60]], 6), [], '오래전에 맞은 것');
  const T = table(); T.F.blow({ t: 'duel', team: 1, dmg: 90 }); T.F.blow({ t: 'duel', team: 0, o: 0, foe: 0, dmg: 90 }); T.F.fall({ team: 1, o: 0 }); assert.deepEqual(T.F.both, [], '누가 때렸는지 모르는 옛 사건과 적장이 쓰러진 것');
});

test('말풍선은 전투 실험장의 판을 덮지 않는다: 판 뒤에 선 장수의 말은 판의 왼쪽으로 비켜선다', async () => {
  await import('./dom.mjs'); const P = await import('../src/ui/hud-parts.js'), R = 16, bar = [1598, 150, 1902, 415, 5]; let beside = 0;
  for (let x = 1400; x < 1920; x += 20) for (let y = 120; y < 620; y += 20) for (const [half, high] of [[110, 62], [150, 62], [150, 90]]) {
    const q = { ox: x, top: y, half, high, at: -1, hops: 0 }; P.seatBubbles([q], [bar], 1920, 1080, R, bar); const [X, Y] = P.bubbleSpot(q, q.at, 1920, 1080, R, bar), where = `이름표 ${x},${y} 말풍선 ${X},${Y}`; if (x > 1700 && X + half <= bar[0]) beside++;
    assert.ok(X + half <= bar[0] || Y <= bar[1] || Y - high >= bar[3], where); assert.ok(X >= half && X + half <= 1920, where);
  }
  assert.ok(beside > 0);
  // 한번 비켜선 말풍선은 판을 확실히 벗어난 뒤에야 돌아온다(경계에서 왔다 갔다 하지 않는다)
  const q = { ox: 1750, top: 415 + 62 + 6, half: 130, high: 62 }, at = shy => P.bubbleSpot({ ...q, shy }, 0, 1920, 1080, R, bar)[0]; assert.equal(at(false), 1750); assert.ok(at(true) < bar[0]);
});
