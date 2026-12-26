// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 비법서와 병부의 말: 모든 장수가 일곱 칸을 말하는지, 종이 띠에 들어가는 길이인지, 신하는 다나까로 하고 우리 군주는 제 말투로 하는지, 성마다 책이 숨을 자리가 둘인지, 가망이나 필요한 지력을 흘리지 않는지
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as T from '../src/data/lines.js'; import * as K from '../src/data/lines-book.js'; import * as O from '../src/data/officers.js'; import * as W from '../src/data/world.js';
const KEYS = ['bookFound', 'tallyFound', 'bookOdd', 'bookNear', 'bookRead', 'tallyGot', 'formGot'], ONLY = ['gaoshun', 'xuchu', 'sunshangxiang', 'xurong', 'liru', 'sunce'], worlds = ['wide', 'y190'].filter(k => { W.useWorld(k); const ok = W.WORLD === k; W.useWorld('wide'); return ok; });
const polite = t => /(니다|니까|시오|니다그려)[.!?…]/.test(t), lordly = id => !!K.LORD[id] && Object.values(W.FACTIONS).some(f => f.lord === id);
const wrong = t => (t.length > 30 ? `${t.length}자` : /요[.!?…]|요$/.test(t) ? '해요체' : /\||[A-Za-z0-9]|—|–/.test(t) ? '쓰지 않는 글자' : /지력|가망|확률|등급|\d권/.test(t) ? '흘리면 안 되는 말' : null);

for (const kind of worlds) test(`모든 장수가 책과 병부를 두고 할 말이 있다. 신하는 다나까로, 우리 군주는 제 말투로 (${kind})`, () => {
  W.useWorld(kind); const bad = []; let n = 0; assert.ok(Object.keys(K.LORD).filter(lordly).length >= 3);
  for (const id of Object.keys(T.LINES).filter(id => O.OFFICER[id])) for (const k of KEYS) {
    const v = T.LINES[id][k], own = K.OWN[id]?.[k]; if (!Array.isArray(v) || v.length < (lordly(id) || (own && K.ONCE.includes(k)) ? 1 : 2)) { bad.push(`${id}.${k}: 말이 모자람`); continue; } n += v.length;
    for (const t of v) { const w = wrong(t); if (w) bad.push(`${id}.${k}: ${w}: ${t}`); if (id !== 'sunshangxiang' && polite(t) === lordly(id)) bad.push(`${id}.${k}: ${lordly(id) ? '군주가 신하처럼' : '신하가 군주처럼'} 말함: ${t}`); }
    if (lordly(id)) assert.deepEqual(v, K.LORD[id][k]); else if (ONLY.includes(id) || (own && K.ONCE.includes(k))) assert.deepEqual(v, own, `${id}.${k}: 제 말만 쓴다`); else if (own) assert.equal(T.speak(id, k, 0), own[0], `${id}.${k}: 제 말이 먼저`);
  }
  W.useWorld('wide'); assert.deepEqual(bad, []); assert.ok(n > 1500, String(n)); for (const k of KEYS) { assert.ok(T.COMMON[k]?.length, k); T.COMMON[k].forEach(t => assert.ok(!wrong(t) && polite(t), t)); assert.ok(T.speak('nobody', k), k); }
});
test('손권은 207년에는 군주로, 190년에는 신하로 말한다. 판을 오가도 섞이지 않는다', { skip: !worlds.includes('y190') }, () => {
  for (let k = 0; k < 2; k++) { W.useWorld('y190'); for (const key of KEYS) assert.ok(T.LINES.sunquan[key].every(polite), key); W.useWorld('wide'); for (const key of KEYS) assert.deepEqual(T.LINES.sunquan[key], K.LORD.sunquan[key]); }
});
test('성마다 책이 숨을 자리가 둘이고, 고장마다 소문을 전하는 사람이 있다', async () => {
  const seen = new Set(), all = new Set(); for (const kind of ['wide', 'y190', 'small']) { W.useWorld(kind); for (const c of W.CASTLES) { if (c.gate) { assert.equal(K.SPOT[c.id], undefined, c.name); continue; } all.add(c.id); const v = K.SPOT[c.id]; assert.equal(v?.length, 2, c.name); for (const t of v) { assert.ok(t.length <= 12 && /^[가-힣]+( [가-힣]+)*$/.test(t), t); assert.ok(!t.includes(c.name) && !/의 /.test(t), `${c.name}의 ${t}`); seen.add(t); } } } W.useWorld('wide');
  assert.equal(seen.size, all.size * 2, '같은 자리가 두 성에 있음'); assert.deepEqual(Object.keys(K.SPOT).filter(id => !all.has(id) && worlds.includes('y190')), []); for (const v of Object.values(K.TELLER)) { assert.equal(v.length, 2); v.forEach(t => assert.ok(t.length <= 10 && /^[가-힣 ]+$/.test(t), t)); }
  if (fs.existsSync(new URL('../src/data/books.js', import.meta.url))) { const { regionOf } = await import('../src/data/books.js'), lands = new Set([...all].map(regionOf)); for (const l of lands) assert.ok(K.TELLER[l], `${l}에 소문을 전할 사람이 없음`); if (worlds.includes('y190')) assert.deepEqual(Object.keys(K.TELLER).filter(l => l !== 'any' && !lands.has(l)), []); }
});
test('도움말과 처음 겪는 일의 글이 있고, 지력을 말하는 글은 하나뿐이다', () => {
  const firsts = ['book', 'tally', 'form'].map(k => T.STORY.first[k]), helps = ['tome', 'tally', 'forms'].map(k => T.helpOf(k).text); for (const t of [...firsts, ...helps]) { assert.match(t || '', /요\.$/); assert.ok(t.length <= 130, `${t.length}자`); assert.doesNotMatch(t, /가망|확률|\d|등급|—|–/); }
  assert.equal([...firsts, ...helps].filter(t => /지력/.test(t)).length, 1); assert.match(T.helpOf('tome').text, /지력이 아주 높은 장수라야 알아봐요/); assert.match(T.helpOf('job.search').text, /책을 찾아다녀요/); for (const k of ['board', 'ready', 'row', 'gap', 'wedge', 'ring', 'bows', 'ride']) assert.ok(T.helpOf('plan.' + k).text, `진 짜기 ${k}의 도움말`); assert.ok(!T.helpOf('formation.bangjin')?.text, '진형의 도움말이 남음');
});
