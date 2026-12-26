// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 2단계 전투의 말: 모든 장수가 여덟 칸을 말할 수 있는지, 말풍선에 들어가는 길이인지, 시키지 않은 일을 시키지는 않는지, 이름난 말마다 할 말이 있는지, 화면의 글이 짧은지
import test from 'node:test'; import assert from 'node:assert/strict';
import * as T from '../src/data/lines.js'; import * as F from '../src/data/lines-fight.js'; import * as O from '../src/data/officers.js'; import * as W from '../src/data/world.js';
const LIM = { alarm: 13, shock: 13, broken: 20, broke: 20, shut: 29, burst: 29, yield: 29, keep: 24 }, KEYS = Object.keys(LIM), ONLY = ['gaoshun', 'xuchu', 'sunshangxiang', 'xurong', 'liru', 'sunce'], worlds = ['wide', 'y190'].filter(k => { W.useWorld(k); const ok = W.WORLD === k; W.useWorld('wide'); return ok; });
const wrong = (key, t) => (t.length > LIM[key] ? `${t.length}자` : /요[.!?…]|요$/.test(t) ? '해요체' : /\||[A-Za-z0-9]|—|–/.test(t) ? '쓰지 않는 글자' : key === 'alarm' && /흩어지|흩어져|비켜|피해라|벌려라|달아나/.test(t) ? '병사에게 시키는 말' : key === 'yield' && /부상|다쳤|다친|상처|아프|피가|달아나|도망가자/.test(t) ? '하지 않는 말' : null);

for (const kind of worlds) test(`모든 장수가 새 여덟 칸을 말하고, 말풍선 한 줄에 들어간다 (${kind})`, () => {
  W.useWorld(kind); const bad = []; let n = 0;
  for (const id of Object.keys(T.LINES).filter(id => O.OFFICER[id])) for (const k of KEYS) {
    const v = T.LINES[id][k]; if (!Array.isArray(v) || v.length < 2) { bad.push(`${id}.${k}: 말이 모자람`); continue; }
    for (const t of v) { n++; const w = wrong(k, t); if (w) bad.push(`${id}.${k}: ${w}: ${t}`); } assert.equal(typeof T.speak(id, k, 5), 'string'); if (F.OWN[id]?.[k]) assert.equal(v[0], F.OWN[id][k][0], `${id}.${k}: 제 말이 먼저`); if (ONLY.includes(id)) assert.deepEqual(v, F.OWN[id][k], `${id}는 제 말만 쓴다`);
  }
  for (const [at, m] of [...Object.entries(F.BY), ...Object.entries(F.OWN)]) for (const v of Object.values(m)) for (const t of v) if (t.split('|').length > (F.BY[at] ? 2 : 1)) bad.push(`${at}: 꼴이 너무 많음: ${t}`);
  W.useWorld('wide'); assert.deepEqual(bad, []); assert.ok(n > 1000); for (const k of KEYS) { assert.ok(T.COMMON[k]?.length, k); T.COMMON[k].forEach(t => assert.equal(wrong(k, t), null, t)); assert.ok(T.speak('nobody', k), k); }
});
test('백성을 아낄 줄 모르는 장수와 겁 많은 장수는 제 말투로 한다', { skip: !worlds.includes('y190') }, async () => {
  const L = await import('../src/data/lines-190a.js'), M = await import('../src/data/lines-190b.js'), N = await import('../src/data/lines-190c.js'), TONE = { ...L.TONE, ...M.TONE, ...N.TONE }; W.useWorld('y190');
  for (const tone of ['rough', 'timid']) { const ids = Object.keys(TONE).filter(id => TONE[id] === tone && O.OFFICER[id]); assert.ok(ids.length, tone); for (const id of ids) for (const k of KEYS) { const own = F.OWN[id]?.[k] || [], all = F.BY[tone][k].flatMap(t => t.split('|')); for (const t of T.LINES[id][k]) assert.ok(own.includes(t) || all.includes(t), `${id}.${k}: ${t}`); } } W.useWorld('wide');
});
test('이름난 말마다 뚫고 나가는 말이 있고, 임자는 제 말을 한다', () => {
  for (const x of W.ITEMS.filter(x => x.kind === 'horse')) { const any = F.HORSE[x.id]?.any; assert.ok(any, x.name); assert.equal(T.burstOf('nobody', x.id), any); if (x.at && x.at !== null && F.HORSE[x.id][x.at]) assert.notEqual(T.burstOf(x.at, x.id), any); for (const t of Object.values(F.HORSE[x.id])) assert.equal(wrong('burst', t), null, t); }
  assert.equal(T.burstOf('guanyu', null), null); assert.equal(T.burstOf('guanyu', 'none'), null);
});
test('화면의 글은 개조식이고 정한 길이를 넘지 않는다. 숫자와 확률은 없다', () => {
  const Q = T.TRICK2, ok = (t, max, tight) => { assert.ok((tight ? t.replace(/\s/g, '') : t).length <= max, t); assert.doesNotMatch(t, /요[.!?…]|요$|[.]$|[0-9%]|—|–/, t); };
  for (const k of ['simmyeon', 'igan']) for (const v of [Q[k], Q.turned[k]]) { assert.equal(v.length, 2); v.forEach(t => ok(t, 34)); } for (const f of Q.burst) { const t = f('손상향', '조황비전'); assert.match(t, /손상향, 조황비전/); ok(t, 34); }
  ok(Q.shut.label, 12, true); ok(Q.shut.tip, 40); for (const k of ['foe', 'ours', 'back']) { ok(Q.sway[k][0], 12, true); ok(Q.sway[k][1], 40); }
  for (const k of ['order.charge', 'order.scatter', 'second', 'post', 'omen']) assert.ok(T.helpOf(k).text.length <= 70, `${k} ${T.helpOf(k).text.length}자`);
});
