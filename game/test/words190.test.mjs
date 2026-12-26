// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 190년 판의 말: 빠진 칸, 긴 말, 쓰지 않는 말, 이름 뒤의 조사, 판을 바꿔도 207년 판의 말이 그대로인지, 이웃 군주의 말이 모두 있는지
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as A from '../src/data/lines-190a.js'; import * as B from '../src/data/lines-190b.js'; import * as C from '../src/data/lines-190c.js';
import * as X from '../src/data/lines-190.js'; import * as R from '../src/data/lines-realm.js';
import * as T from '../src/data/lines.js'; import * as O from '../src/data/officers.js'; import * as W from '../src/data/world.js';
import { SKILLS } from '../src/data/skills.js'; import { kitOf } from '../src/data/kits.js';

const NEW = [A, B, C], KEYS = 'epithet bio enter win lose hurt skill caught join refuse freed favor grudge jail'.split(' '), FOUR = ['first', 'won', 'fate', 'back'], TALKS = Object.keys(T.TALK.by.firm);
const LORD = fs.existsSync(new URL('../src/data/lines-book.js', import.meta.url)) ? (await import('../src/data/lines-book.js')).LORD : {};      // 4단계: 우리 군주가 책을 두고 하는 말은 따로 있다(words4.test.mjs가 한 글자까지 맞춰 본다)
const LIM = { epithet: 8, bio: 120, enter: 29, win: 31, lose: 28, hurt: 28, skill: 24, caught: 29, join: 30, refuse: 29, freed: 28, favor: 28, grudge: 31, jail: 28, first: 34, won: 31, fate: 34, back: 33, taunt: 29, wait: 29 };
const BAD = /부상|다친 (?:병사|사람|이들|이를|이에게|장수)|구호|예비 병사|회복|직접 몰|등급|게이지|스킬|레벨업|일기토|[A-Za-z]|—|–|~|～|몫|노릇/, YO = /요[.!?…”"]|요$|요,/, names = [...new Set([...Object.values(O.OFFICER), ...W.CASTLES].map(x => x.name))].filter(x => x.length > 1);
const bat = c => (c.charCodeAt(0) - 0xac00) % 28, NEED = { 은: 1, 는: 0, 이: 1, 가: 0, 을: 1, 를: 0, 과: 1, 와: 0, 아: 1, 야: 0 };
// 이름 바로 뒤에 붙은 조사가 틀렸으면 그 자리
function wrong(t) {
  for (const m of names) for (let i = t.indexOf(m); i >= 0; i = t.indexOf(m, i + 1)) { const b = bat(m.at(-1)), p = /^(으로|로|은|는|이|가|을|를|과|와|아|야)(?=[\s.!?,…])/.exec(t.slice(i + m.length))?.[1]; if (p && (p === '으로' ? !b || b === 8 : p === '로' ? b && b !== 8 : NEED[p] !== (b ? 1 : 0))) return m + p; }
  return '';
}
function faults(t, max) {
  if (typeof t !== 'string' || !t.trim()) return '비었음'; const s = t.replace(/\{[^}]*\}/g, '가나'), w = wrong(s);
  return s.length > max ? `길다(${s.length} > ${max})` : YO.test(s) ? '요로 끝남' : BAD.test(s) ? `쓰지 않는 말 ${BAD.exec(s)[0]}` : w ? `조사 ${w}` : / {2}|^ | $/.test(s) ? '빈칸' : '';
}
const check = (list) => { const l = list.map(([at, t, max]) => [at, faults(t, max), t]).filter(x => x[1]); assert.deepEqual(l, []); };
const syl = t => (t.match(/[가-힣]/g) || []).length, set = w => { W.useWorld(w); return W.WORLD === w; };

test('새 장수 쉰 명에게 빠진 말이 없고 길이와 말씨가 맞음', async () => {
  const ids = NEW.flatMap(m => Object.keys(m.LINES)), list = []; assert.equal(ids.length, 50); assert.equal(new Set(ids).size, 50);
  if (fs.existsSync(new URL('../src/data/officers190.js', import.meta.url))) { const { MEN190 } = await import('../src/data/officers190.js'); assert.deepEqual([...ids].sort(), MEN190.map(r => r[0]).sort()); }
  for (const m of NEW) for (const [id, l] of Object.entries(m.LINES)) {
    assert.deepEqual(Object.keys(l).sort(), [...KEYS].sort(), id); for (const k of KEYS) list.push([`${id}.${k}`, l[k], LIM[k]]); assert.ok(T.TALK.by[m.TEMPER[id]], `${id} 성격`);
    const o = m.MORE[id]; for (const k of FOUR) assert.ok(o[k], `${id}.${k}`); for (const k of ['first', 'won', 'fate']) assert.equal(o[k].length, 2, `${id}.${k}`); for (const [k, v] of Object.entries(o)) { assert.ok(FOUR.includes(k) || TALKS.includes(k), `${id}.${k}`); for (const t of [v].flat()) list.push([`${id}.${k}`, t, LIM[k] ?? 33]); }
    for (const [k, v] of Object.entries(m.SHOUT[id])) for (const t of [v].flat()) { list.push([`${id}.${k}`, t, 24]); assert.ok(syl(t) >= 4 && syl(t) <= 14, `${id}.${k} ${t}`); }
  }
  for (const m of NEW) { for (const [k, v] of Object.entries(m.PAIR)) { assert.equal(v.length, 2, k); for (const id of k.split('|')) assert.ok(id[0] === '@' || O.OFFICER[id] || ids.includes(id), k); for (const t of v) list.push([k, t, 31]); } for (const o of Object.values(m.KIN)) for (const t of Object.values(o)) list.push(['식구', t, 9]); }
  for (const [k, o] of Object.entries(A.BY)) { assert.deepEqual(Object.keys({ ...T.TALK.by[k], ...o }).sort(), [...TALKS].sort(), k); for (const v of Object.values(o)) for (const s of v) for (const t of s.split('|')) list.push([`BY.${k}`, t, 33]); }
  for (const [id, t] of Object.entries(A.LAST)) list.push([`LAST.${id}`, t, 40]); check(list);
});

test('오늘 장수의 190년 말은 아는 칸만 바꾸고, 아직 일어나지 않은 일을 말하지 않음', () => {
  const list = [], late = /황숙|도독|승상|적벽|장판|박망|관도|정군산|위나라|촉나라|오나라|호로관|돌아가신/;
  for (const [id, o] of Object.entries(X.OVER)) for (const [k, v] of Object.entries(o)) { assert.ok(KEYS.includes(k) || FOUR.includes(k) || TALKS.includes(k), `${id}.${k}`); for (const t of [v].flat()) { list.push([`${id}.${k}`, t, LIM[k] ?? 33]); const m = late.exec(t); assert.ok(!m || (k === 'bio' && /본래 이야기|소설에서/.test(t.slice(0, m.index))), `${id}.${k} ${t}`); } }
  for (const [k, v] of Object.entries(X.PAIR190)) for (const t of v || []) { list.push([k, t, 31]); assert.ok(!late.test(t), `${k} ${t}`); }
  for (const [id, t] of Object.entries(X.NOTE190)) { list.push([`생김새.${id}`, t, 34]); assert.ok(!t.includes(O.OFFICER[id].name), id); }
  for (const t of Object.values(X.ITEM190)) list.push(['보물', t, 24]); for (const [k, o] of Object.entries(X.STORY190)) for (const [f, t] of Object.entries(o)) list.push([`${k}.${f}`, t, 300]); check(list);
});

test('이웃 군주의 말: 말투마다 모든 일, 군주마다 다섯 마디, 사신과 우리 장수, 화면의 글', () => {
  const list = [], put = (at, o, max) => { for (const [k, v] of Object.entries(o)) { assert.ok(v.length, `${at}.${k}`); for (const t of v) list.push([`${at}.${k}`, t, max]); } }, TEMPERS = [...new Set(Object.values(T.TEMPER))];
  for (const [k, o] of Object.entries(R.ANSWER)) { assert.deepEqual(Object.keys(o).sort(), [...R.DEEDS].sort(), k); put(k, o, 56); }
  for (const [id, o] of Object.entries(R.OWN)) { assert.ok(R.ANSWER[R.TONE[id]], id); for (const k of Object.keys(o)) assert.ok(R.DEEDS.includes(k), `${id}.${k}`); put(id, o, 56); }
  for (const id of 'dongzhuo yuanshao yuanshu caocao liubei sunjian lvbu zhanglu kongzhou'.split(' ')) assert.deepEqual(Object.keys(R.OWN[id]).sort(), [...R.DEEDS].sort(), id);      // 이 아홉은 말투가 섞이면 다른 사람이 된다
  for (const [k, l] of Object.entries(R.ABOUT)) { assert.equal(l.length, 5, k); for (const t of l) list.push([k, t, 44]); } for (const id of Object.keys(R.TONE)) assert.ok(R.ABOUT[id], id);
  for (const [k, o] of Object.entries(R.STANCE)) { assert.ok(R.ANSWER[k] || R.TONE[k], k); for (const [x, t] of Object.entries(o)) { assert.ok(R.STATES.includes(x), `${k}.${x}`); list.push([`${k}.${x}`, t, 44]); } } for (const k of Object.keys(R.ANSWER)) assert.deepEqual(Object.keys(R.STANCE[k]).sort(), [...R.STATES].sort(), k);
  for (const w of ['wide', 'y190']) if (set(w)) for (const f of Object.values(W.FACTIONS)) assert.ok(R.TONE[f.lord] && R.ABOUT[f.lord], f.lord); W.useWorld('wide');
  for (const k of TEMPERS) { assert.ok(R.HOME[k] && R.OURS[k], k); assert.deepEqual(Object.keys(R.GUEST[k]).sort(), [...R.GUESTS].sort(), k); put(k, R.GUEST[k], 56); } for (const [k, o] of Object.entries(R.HOME)) { assert.deepEqual(Object.keys(o).sort(), [...R.ERRAND].sort(), k); put(k, o, 44); } for (const [k, o] of Object.entries(R.OURS)) { assert.deepEqual(Object.keys(o).sort(), ['him', 'us'], k); put(k, o, 44); }
  check(list); const known = /^\{(?:zi|name|foe|lord)(?::(?:이\/가|은\/는|을\/를|과\/와|으로\/로))?\}$/; for (const [at, t] of list) for (const p of t.match(/\{[^}]*\}/g) || []) assert.match(p, known, at); for (const [at, t] of list) assert.doesNotMatch(t, /\}(?:은|는|이|가|을|를|와|과|로|으로)(?=[\s.!?,])(?<!\{zi:과\/와\}는)/, at);
  assert.equal(R.lordSays('yuanshao', 'plea', { me: 'caocao', foe: '조조' }), '조조가 예법을 모르오. 원씨와 함께 꾸짖을 영광을 그대에게 주겠소.'); assert.equal(R.aboutUs('kongzhou', 4, 'caocao').slice(0, 4), '맹덕과는'); assert.match(R.guestSays('pact', { temper: 'firm' }), /약속을 맺고자/);
  // 어느 군주가 어느 사이에서 누구에게 말해도 빈 말이나 채우지 못한 자리가 없다(표에 없는 사람이 군주가 되어도)
  for (const lord of [...Object.keys(R.TONE), 'sunce']) for (const me of ['liubei', 'caocao', 'sunjian', 'sunquan']) { const all = [0, 1, 2, 3, 4].flatMap(step => [undefined, ...R.STATES].flatMap(state => [0, 1].map(n => R.aboutUs(lord, step, me, { state, n })))).concat(R.DEEDS.flatMap(d => [0, 1].map(n => R.lordSays(lord, d, { me, foe: '손책', n })))); for (const x of all) { assert.ok(x && !/[{}]|undefined/.test(x), `${lord} ${me} ${x}`); assert.equal(wrong(x), '', x); } }
  assert.equal(R.aboutUs('lvbu', 4, 'caocao', { state: 'war', n: 1 }), R.STANCE.lvbu.war); assert.match(R.oursSay('zhangfei', 'him', { temper: 'hot', me: 'liubei' }), /^형님/); assert.doesNotMatch(R.oursSay('zhangfei', 'him', { temper: 'hot', me: 'caocao' }), /형님/);
  const V = { lord: '유표', force: '유표군', castle: '장사', foe: '조조', name: '장비', item: '적토마', gold: 120, years: 2, until: '191년 5월', month: 5, from: '보통', to: '가까움', a: '유표', b: '원술' }, go = (o, at) => { for (const [k, v] of Object.entries(o)) if (typeof v === 'string') { if (!v) continue; const t = R.fill(v, V); assert.doesNotMatch(t, /[{}]|undefined|다\.|요\.|니다/, at + k); assert.equal(wrong(t), '', t); assert.ok(t.length <= 40, t); } else go(v, at + k + '.'); }; go(R.WORDS, '');
  assert.equal(R.word('news.pay', { gold: 300 }), '해마다 1월에 금 300을 바침'); assert.equal(R.word('tale.raid', { lord: '손견', castle: '장사' }), '손견이 장사로 쳐들어옴');
});

// 지금 판의 표에서 lines-190.js가 바꾸는 자리마다 [어디, 지금 있는 것, 190년의 것]. 두 줄 가운데 하나만 바꾼 자리도 있어 칸을 통째로 견준다
const lineAt = (id, k) => (FOUR.includes(k) ? T.TALK[k][id] : KEYS.includes(k) ? [T.LINES[id][k]].flat()[0] : T.TALK.own[id]?.[k]), places = () => [
  ...Object.entries(X.OVER).flatMap(([id, o]) => Object.entries(o).map(([k, v]) => [`${id}.${k}`, k === 'skill' ? kitOf(id).skills.map((_, i) => T.LINES[id]['skill' + (i ? i + 1 : '')]).flat().find(x => x === v) : lineAt(id, k), v])),
  ...Object.entries(X.PAIR190).map(([k, v]) => [k, T.PAIR[k], v || undefined]), ...Object.entries(X.KIN190).flatMap(([a, o]) => Object.entries(o).map(([b, v]) => [`${a}.${b}`, T.KIN[a]?.[b], v || undefined])),
  ...Object.entries(X.NOTE190).map(([id, v]) => [`생김새.${id}`, O.OFFICER[id].look.note, v]), ...Object.entries(X.ITEM190).map(([id, v]) => [`보물.${id}`, W.ITEMS.find(x => x.id === id).desc, v]), ...Object.entries(X.STORY190).flatMap(([k, o]) => Object.entries(o).map(([f, v]) => [`${k}.${f}`, T.STORY[k][f], v])),
].map(([at, now, want]) => [at, JSON.stringify([now].flat()), JSON.stringify([want].flat())]);

test('190년 판에서는 모두 제 말을 하고, 판을 되돌리면 207년 판의 말이 한 글자도 다르지 않음', t => {
  const shot = () => JSON.stringify([T.LINES, T.PAIR, T.KIN, T.SHOUT, T.TALK, T.STORY, T.BIO, T.NICK, W.ITEMS.map(x => x.desc), O.OFFICERS.map(o => o.look?.note)]); W.useWorld('wide'); const before = shot(); assert.deepEqual(places().filter(x => x[1] === x[2]), [], '190년 말이 207년 판에 나옴(또는 오늘 말과 똑같아 쓸모없음)'); if (!set('y190')) return t.skip('190년 판이 아직 없음');
  assert.deepEqual(places().filter(x => x[1] !== x[2]), [], '190년 말이 190년 판에 나오지 않음');
  assert.equal(O.OFFICERS.length, 169); const nick = new Set();
  for (const { id } of O.OFFICERS) {
    const l = T.LINES[id]; for (const k of ['start', 'win', 'hurt', ...TALKS]) { assert.ok(Array.isArray(l[k]) && l[k].length && l[k].every(x => typeof x === 'string' && x && !x.includes('|')), `${id}.${k}`); } for (const k of ['captured', 'join', 'refuse', 'freed', 'jailed', 'last', 'home', 'favor', 'grudge', 'jail']) assert.ok(typeof l[k] === 'string' && l[k], `${id}.${k}`);
    kitOf(id).skills.forEach((k, i) => { const v = l['skill' + (i ? i + 1 : '')]; assert.ok(v?.length, `${id} ${k}`); for (const s of v) assert.ok(!s.replace(/ /g, '').includes(SKILLS[k].name.replace(/ /g, '')), `${id} ${s}`); }); assert.equal(T.BIO[id], l.bio); assert.ok(T.BIO[id].length <= 120, id); nick.add(T.NICK[id]);
  }
  // 새 장수는 제 외침을 쓰고, 싸움 중의 말은 제 것이거나 제 말투의 것이다
  const tones = Object.assign({}, ...NEW.map(m => m.TONE)), alone = NEW.flatMap(m => m.ALONE || []);
  for (const m of NEW) for (const id of Object.keys(m.LINES)) {
    kitOf(id).skills.forEach((k, i) => { for (const s of [m.SHOUT[id][k] || []].flat()) assert.ok(T.LINES[id]['skill' + (i ? i + 1 : '')].includes(s), `${id} ${k} ${s}`); });
    const mark = Object.entries(m.MARK).find(([, v]) => v.split(' ').includes(id))?.[0], i = kitOf(id).skills.indexOf(mark); assert.ok(i >= 0, `${id} 대표 무장기`); assert.equal(T.LINES[id]['skill' + (i ? i + 1 : '')][0], m.LINES[id].skill, `${id} 대표 말`);      // 장수 소개의 대표 말은 대표 무장기의 첫 외침이다
    const by = { ...T.TALK.by[m.TEMPER[id]], ...T.TALK.by[tones[id]], ...A.BY[tones[id]] }; for (const k of TALKS) if (k !== 'hurt' && !LORD[id]?.[k]) { const own = [T.TALK.own[id]?.[k] || []].flat(); assert.ok([m.MORE[id][k] || []].flat().every(x => own.includes(x)), `${id}.${k}`); const rest = T.LINES[id][k].filter(x => !own.includes(x)), all = by[k].flatMap(x => x.split('|')); assert.ok(rest.every(x => all.includes(x)), `${id}.${k} ${rest}`); assert.ok(!own.length || !alone.includes(id) || !rest.length, `${id}.${k}`); }
  }
  assert.equal(nick.size, 169, '별명이 겹침'); assert.equal(T.LINES.liubei.epithet, X.OVER.liubei.epithet); assert.deepEqual(T.pairOf('dongzhuo', 'lvbu'), A.PAIR['dongzhuo|lvbu'] || [...A.PAIR['lvbu|dongzhuo']].reverse()); for (const [k, v] of Object.entries(X.PAIR190)) assert.deepEqual(T.PAIR[k], v || undefined, k);
  for (const f of ['liu', 'cao', 'jian']) for (const k of ['opening', 'union', 'defeat']) assert.ok(T.STORY[k][f], `${k}.${f}`); assert.match(T.STORY.opening.jian, /^190년 1월/); assert.equal(T.januaryOf(190), T.STORY.january[0]);
  W.useWorld('small'); W.useWorld('wide'); assert.equal(shot(), before);
});
