// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 비법서와 병부의 시험. 규칙은 src/world/books.js, 자료는 src/data/books.js에 있다.
// 실행: node --test game/test/books.test.mjs
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { World, makeOff } from '../src/world/world.js';
import { KITS, KIT_OF } from '../src/data/kits.js';
import { SKILLS } from '../src/data/skills.js';
import { OFFICER, OFFICERS, TROOP } from '../src/data/officers.js';
import * as MAP from '../src/data/world.js';
import { autoArts, pointsAt, spentOf } from '../src/data/growth.js';
import { BOOKS, BOOK, SCROLLS, SCROLL, FORMS, bookName, bookTitle, regionOf, standing, skillsOf, stagesOf, troopOf, lostBy } from '../src/data/books.js';
import { B, openLore, seekLore, loreDay, loreJanuary, loreText, heardOf } from '../src/world/books.js';
import { NOT, didUse, foundScroll } from '../src/world/booklines.js';
import { statsOf, splitMen, artsView, dealArts } from '../src/world/people.js';
import { joinForce } from '../src/world/captives.js';
import { wander } from '../src/world/march.js';
import { suggestFor, workAll } from '../src/world/january.js';
import { reach } from '../src/world/map.js';
import { josa, eul } from '../src/world/text.js';
import { playGame } from '../src/world/autoplay.js';

beforeEach(() => MAP.useWorld('wide'));
const make = (lord = 'liu', seed = 1, more = {}) => World.create({ lord, seed, ...more });
const MAPS = ['wide', 'small', 'y190'].filter(m => { MAP.useWorld(m); return MAP.WORLD === m; });
const lordOf = m => { MAP.useWorld(m); return MAP.CASTLES.some(c => c.f === 'liu') ? 'liu' : MAP.CASTLES.find(c => c.f).f; };
// 장수를 그 성에 우리 장수로 앉힌다
const seat = (w, id, castle, lv = 30) => { const s = w.s, o = s.officers[id]; for (const c of Object.values(s.castles)) { c.officers = c.officers.filter(x => x !== id); c.jailed = c.jailed.filter(x => x !== id); } Object.assign(o, { f: s.player, state: 'ok', at: castle, army: null, held: null, lv, job: null }); s.castles[castle].officers.push(id); return o; };
const own = (w, castle) => { const c = w.s.castles[castle]; for (const id of [...c.officers]) wander(w.s, id, castle); c.officers = []; c.f = w.s.player; };
const give = (w, id, book) => { w.s.books.push(book); const r = w.readBook(book, id); assert.ok(r.ok, r.why); return r; };
const nowhere = l => assert.doesNotMatch(l, /[0-9%A-Za-z—–]|지력|가망|확률|등급/, l);

test('책은 갈래가 나눠 쓰는 Q W E에만 있고, 이름난 장수의 무장기와 R에는 없다', () => {
  assert.equal(BOOKS.filter(b => !b.rare).length, 36); assert.equal(new Set(BOOKS.map(b => b.skill)).size, BOOKS.length);
  const shared = Object.values(KITS).filter(k => !k.own), owned = new Set(Object.values(KITS).filter(k => k.own).flatMap(k => k.skills));
  for (const b of BOOKS) { assert.ok(SKILLS[b.skill], b.id); assert.ok([0, 1, 2].includes(b.slot)); if (b.rare) continue; assert.ok(!owned.has(b.skill), b.id); assert.ok(shared.some(k => k.skills[b.slot] === b.skill), b.id); assert.ok(b.about); }
  assert.deepEqual(BOOKS.filter(b => b.need).map(b => [b.skill, b.need]), KITS.archer.skills.slice(0, 3).map(k => [k, 'bow']), '활이 있어야 읽는 책은 있어도 말이 있어야 읽는 책은 없다');
  assert.equal(bookName('book-nakil'), '비법서 ‹관일시›'); assert.equal(eul(bookName('book-nakil')), '비법서 ‹관일시›를'); assert.equal(eul(bookName('book-banwol')), '비법서 ‹풍운참›을'); assert.equal(eul(bookName('book-tuji')), '비법서 ‹투지›를'); assert.equal(josa('방진', '은/는'), '방진은');
  assert.deepEqual(SCROLLS.map(x => x.id), ['tally-sword', 'tally-spear', 'tally-bow', 'form-wonjin', 'form-bongsi', 'form-guhaeng']); assert.deepEqual(['tally-sword', 'form-bongsi'].map(bookName), [TROOP.sword.short + ' 병부', '진법서 ‹봉시진›']);
  for (const m of MAPS) { MAP.useWorld(m); for (const c of MAP.CASTLES) if (!c.gate) assert.notEqual(regionOf(c.id), '천하', `${m} ${c.name}`); }      // 관문에는 책이 숨지 않아서 고장을 적지 않는다
});

test('책은 씨앗으로 숨고, 한 성에 두 권이 없으며, 처음부터 우리 성인 곳에는 없다', () => {
  for (const map of MAPS) for (const lord of [...new Set([lordOf(map), 'cao', 'sun'])].filter(f => { MAP.useWorld(map); return MAP.CASTLES.some(c => c.f === f); })) for (let seed = 1; seed <= 12; seed++) {
    const w = make(lord, seed, { map }), s = w.s, l = s.lore, mine = MAP.CASTLES.filter(c => c.f === lord).map(c => c.id), L = Object.entries(l.at), n = B.MANY[map];
    assert.equal(L.length, n, `${map} ${lord} ${seed}`); assert.equal(new Set(L.map(x => x[1])).size, n); for (const [c] of [...L, ...Object.entries(l.lay)]) assert.ok(!mine.includes(c) && !MAP.CASTLE[c].gate, `${lord} ${c}`);
    assert.equal(Object.keys(l.lay).filter(c => SCROLL[l.lay[c]].kind === 'tally').length, B.TALLY); for (const c in l.lay) assert.ok(!l.at[c], '책과 병부는 다른 성에 있다');
    for (const k of [0, 1, 2]) assert.ok(L.filter(x => BOOK[x[1]].slot === k).length <= Math.ceil(n / 3)); assert.ok(L.filter(x => BOOK[x[1]].need).length <= Math.max(1, Math.floor(n / 4))); assert.ok(Math.max(...Object.values(Object.groupBy(L, x => BOOK[x[1]].kit)).map(g => g.length)) <= Math.ceil(n / 12));
    // 가장 가까운 두 권은 누구나 읽을 수 있다
    const far = c => Math.min(...mine.map(m => reach(m).find(x => x.id === c).days)); const near = L.sort((a, b) => far(a[0]) - far(b[0])).slice(0, 2); assert.ok(near.every(x => !BOOK[x[1]].need), `${map} ${lord} ${seed}`);
    assert.deepEqual(make(lord, seed, { map }).s.lore, l, '같은 씨앗이면 같은 자리');
  }
  const all = Array.from({ length: 40 }, (_, k) => Object.entries(make('liu', k + 1).s.lore.at)); assert.ok(new Set(all.flat().map(x => x[1])).size > 33, '여러 판을 하면 거의 모든 책을 만난다'); assert.ok(new Set(all.flat().map(x => x[0])).size > 24, '숨는 성도 판마다 다르다');
});

test('예전 저장은 읽을 때 같은 씨앗으로 숨기고, 없어진 책은 버린다', () => {
  const w = make('sun', 7), fresh = JSON.parse(JSON.stringify(w.s.lore)), old = w.save(); delete old.lore; delete old.books; delete old.scrolls; old.day = 2000; old.castles.hapbi.f = 'sun';
  const v = World.load(old); assert.deepEqual(v.s.lore.at, fresh.at, '이미 차지한 성에도 그대로 숨어 있다'); assert.deepEqual(v.s.books, []); assert.deepEqual(World.load(v.save()).save(), v.save(), '다시 읽어도 달라지지 않는다');
  const s = v.save(); s.books = ['book-none', 'book-nakil']; s.lore.at.eop = 'book-gone'; s.officers.zhouyu.book = { id: 'book-gone', n: 1, on: true }; const x = World.load(s); assert.deepEqual(x.s.books, ['book-nakil']); assert.equal(x.s.lore.at.eop, undefined); assert.equal(x.s.officers.zhouyu.book, undefined); assert.ok(makeOff(x.s, 'zhouyu').skills.length === 4);
});

test('소문은 한 해에 하나, 가까운 책부터: 길손은 고장을, 이듬해 1월에는 성을 전한다', () => {
  const w = make('liu', 3), s = w.s, l = s.lore; w.finishJanuary(); s.ai = {}; const seen = [], order = Object.entries(l.at).map(([c, id]) => ({ c, id, d: reach('sinya').find(x => x.id === c).days })).sort((a, b) => a.d - b.d || (a.c < b.c ? -1 : 1)), next = new Set(['wan', 'yangyang']);
  for (let y = 0; y < 5; y++) {
    const year = s.year; let n = 0; for (let k = 0; k < 400 && s.year === year; k++) { for (const e of w.advance(1)) { if (e.t === 'lore' && s.news.some(m => m.kind === 'book' && m.text === e.text)) { n++; seen.push(e); } } if (s.phase !== 'flow' && s.phase !== 'january') assert.fail(s.phase); }
    assert.equal(n, 1, `${year}년`); const jan = w.out.find(e => e.t === 'january'), x = order[y]; nowhere(seen[y].text);
    if (NEARS(x.c)) { assert.equal(seen[y].castle, x.c); assert.equal(l.told[x.id], 2); } else { assert.equal(seen[y].castle, null); assert.match(seen[y].text, new RegExp(regionOf(x.c))); assert.ok(jan.lines.some(t => t.includes(MAP.CASTLE[x.c].name) && t.includes(BOOK[x.id].about)), jan.lines.join(' / ')); jan.lines.forEach(nowhere); }
    assert.ok(s.news.some(m => m.kind === 'book' && m.text === seen[y].text)); assert.ok(loreText(s, x.c)); w.finishJanuary();
  }
  function NEARS(c) { return next.has(c) || c === 'sinya'; }
  const h = heardOf(s); assert.equal(h.length, 5); for (const x of h) { assert.ok(x.about); assert.equal('id' in x, false, '책의 이름은 찾기 전에는 모른다'); } assert.equal(l.told[order[5].id], undefined);
  // 고장만 들었을 때에는 성을 말하지 않는다
  const v = make('liu', 3); v.s.lore.told[order[4].id] = 1; v.s.lore.since[order[4].id] = v.s.year; assert.equal(heardOf(v.s)[0].castle, null); assert.equal(loreText(v.s, order[4].c), '');
});

test('못 읽는 장수는 옛 글만 보고 오고, 알아보는 장수는 헛걸음할수록 가까워진다', () => {
  let first = 0, sum = 0, n = 0; const waits = [];
  for (let seed = 1; seed <= 300; seed++) {
    const w = make('liu', seed), s = w.s, c = Object.keys(s.lore.at)[0], id = s.lore.at[c]; own(w, c); seat(w, 'zhangfei', c); seat(w, 'zhugeliang', c); delete s.lore.lay[c]; assert.ok(statsOf(s, 'zhangfei').int < B.INT && statsOf(s, 'zhugeliang').int >= B.INT);
    const dull = seekLore(w, 'zhangfei', c); assert.equal(dull.book, undefined); assert.match(dull.hint, /읽지 못할/); nowhere(dull.hint); if (seed < 9) { assert.match(loreText(s, c), /읽지 못할/); assert.deepEqual(heardOf(s).map(x => [x.about, x.castle]), [[null, c]]); }
    let k = 0; const hints = new Set(); for (; k < 20; k++) { const r = seekLore(w, 'zhugeliang', c); if (r.book) { assert.equal(r.book, id); assert.match(r.text, /제갈량이 .*비법서 ‹.+›[을를] 찾음/); break; } assert.ok(r.hint); nowhere(r.hint); hints.add(r.hint); assert.equal(seekLore(w, 'zhugeliang', c).hint, '', '같은 해에 두 번 헛걸음해도 한 번으로 친다'); s.year++; }
    assert.ok(k < 12, '아무리 늦어도 찾는다'); assert.deepEqual(s.books, [id]); assert.equal(s.lore.at[c], undefined); assert.equal(loreText(s, c), ''); assert.deepEqual(s.lore.found[0], { id, by: 'zhugeliang', castle: c, year: s.year }); waits.push(k + 1); if (!k) first++; sum += k + 1; n++;
  }
  assert.ok(first / n > .07 && first / n < .18, `첫해에 찾는 일은 드물다: ${first / n}`); assert.ok(sum / n > 2.7 && sum / n < 3.9, `한 권에 세 해쯤: ${sum / n}`);
});

test('다른 군주는 책을 가져가지 않고, 수색의 글에 자취가 붙는다', () => {
  const w = make('liu', 5), s = w.s, before = { ...s.lore.at }; for (let y = 0; y < 6; y++) { for (const f of Object.keys(s.ai)) { for (const id of Object.keys(s.officers)) if (s.officers[id].f === f && s.officers[id].state === 'ok') s.officers[id].job = { job: 'search', target: null }; workAll(w, f); } s.year++; }
  assert.deepEqual(s.lore.at, before); assert.deepEqual(s.books, []); assert.deepEqual(s.lore.tries, {});
  const c = Object.keys(s.lore.at)[2]; own(w, c); s.finds[c] = []; delete s.lore.lay[c]; for (const id of Object.keys(s.officers)) if (['hidden', 'free'].includes(s.officers[id].state)) s.officers[id].state = 'dead'; seat(w, 'zhangfei', c).job = { job: 'search' };
  const r = workAll(w, 'liu').find(x => x.castle === c); assert.match(r.text, /장비가 .*구해 옴\. 읽지 못할 옛 글/); assert.equal(r.big, false);
  let got = null; for (let y = 0; y < 12 && !got; y++) { s.year++; seat(w, 'zhugeliang', c).job = { job: 'search' }; s.officers.zhangfei.job = { job: 'train' }; got = workAll(w, 'liu').find(x => x.job === 'search' && x.big); } assert.match(got.text, /비법서/); assert.equal(s.books.length, 1);
});

test('한 장수는 한 권만 읽는다. 제 무장기와 활 없는 활 책은 읽지 못하고, 말 책은 누구나 읽는다', () => {
  const w = make('liu', 2), s = w.s; s.books = ['book-nakil', 'book-mabal', 'book-banwol', 'book-nakroe', 'book-hoecheon'];
  const why = (id, b) => w.takers(b).find(x => x.id === id); assert.equal(why('guanyu', 'book-nakil').key, 'bow'); assert.match(why('guanyu', 'book-nakil').why, /활/); for (const id of ['guanyu', 'zhangfei', 'zhaoyun', 'mizhu']) assert.equal(why(id, 'book-mabal').key, null, id); assert.equal(why('guanping', 'book-banwol').key, 'own'); assert.equal(why('zhoucang', 'book-hoecheon').key, 'own'); assert.equal(why('guanyu', 'book-nakroe').key, null);
  assert.equal(w.readBook('book-tuji', 'guanyu').ok, false, '없는 책'); assert.equal(w.readBook('book-nakroe', 'caocao').ok, false, '남의 장수'); assert.equal(w.readBook('book-nakil', 'guanyu').ok, false); assert.equal(s.books.length, 5);
  const r = w.readBook('book-nakroe', 'guanyu'); assert.ok(r.ok); assert.match(r.line, /관우가 비법서 ‹낙뢰›를 읽음/); assert.deepEqual(s.books, ['book-nakil', 'book-mabal', 'book-banwol', 'book-hoecheon']); assert.equal(why('guanyu', 'book-hoecheon').key, 'read'); assert.match(why('guanyu', 'book-hoecheon').why, /‹낙뢰›를 읽음/); assert.equal(w.readBook('book-hoecheon', 'guanyu').ok, false);
  s.officers.zhangfei.items.push('manseok'); assert.equal(why('zhangfei', 'book-nakil').key, null, '만석궁을 들면 활 책을 읽는다'); s.officers.zhaoyun.state = 'captive'; assert.equal(w.readBook('book-hoecheon', 'zhaoyun').ok, false, '갇힌 장수');
  const v = w.books(); assert.equal(v.books.length, 4); assert.deepEqual(v.read.map(x => [x.who, x.skill]), [['guanyu', 'nakroe']]); assert.equal(w.takers('book-hoecheon')[0].key, null, '읽을 수 있는 사람이 먼저');
});

test('책의 무장기는 같은 칸의 둘째가 되고, 처음 찍으면 칸에 서며, 언제든 바꿔 세운다', () => {
  const w = make('liu', 2), s = w.s, o = s.officers.guanyu, Q = OFFICER.guanyu.skills[0]; o.lv = 7; const off = () => makeOff(s, 'guanyu'); assert.equal(pointsAt(7), 3); w.learn('guanyu', 0); give(w, 'guanyu', 'book-nakroe');
  assert.equal(off().skills[0], Q, '읽기만 해서는 칸이 바뀌지 않는다'); assert.equal(w.light('guanyu', true).key, 'none'); assert.equal(w.light('guanyu', false).ok, true);
  let v = w.officer('guanyu').skills[0]; assert.equal(v.id, Q); assert.deepEqual(v.two.map(x => [x.id, x.i, x.stage, x.on]), [[Q, 0, 1, true], ['nakroe', 4, 0, false]]); assert.equal(w.officer('guanyu').skills[1].two, undefined);
  const r = w.learn('guanyu', 4); assert.deepEqual([r.ok, r.slot, r.skill, r.stage, r.points], [true, 0, 'nakroe', 1, 1]); assert.deepEqual([off().skills[0], off().arts[0]], ['nakroe', 1]); assert.deepEqual(o.arts, [1, 0, 0, 0]); v = w.officer('guanyu').skills[0]; assert.deepEqual([v.id, v.i, v.two[1].on], ['nakroe', 4, true]);
  w.learn('guanyu', 4); assert.deepEqual([off().skills[0], off().arts[0]], ['nakroe', 2]); assert.equal(w.learn('guanyu', 0).key, 'point', '책에 쓴 포인트도 센다'); assert.equal(w.learn('guanyu', 4).key, 'full'); assert.equal(w.officer('guanyu').points, 0);
  assert.ok(w.light('guanyu', false).ok); assert.deepEqual([off().skills[0], off().arts[0]], [Q, 1]); assert.equal(o.book.n, 2, '포인트는 그대로'); assert.ok(w.light('guanyu', true).ok); assert.equal(off().skills[0], 'nakroe');
  w.unlearn('guanyu', 4); w.unlearn('guanyu', 4); assert.deepEqual([o.book.n, o.book.on, off().skills[0], w.officer('guanyu').points], [0, false, Q, 2]); assert.equal(w.unlearn('guanyu', 4).ok, false);
  // 제 무장기를 배우지 않았으면 책의 것이 저절로 선다
  w.unlearn('guanyu', 0); w.learn('guanyu', 4); o.book.on = false; assert.equal(off().skills[0], 'nakroe'); assert.equal(w.light('guanyu', false).key, 'none', '배우지 않은 제 무장기는 세울 수 없다'); assert.equal(w.learn('zhangfei', 4).ok, false, '책이 없으면 넷뿐');
  assert.deepEqual(World.load(w.save()).save(), w.save()); assert.equal(makeOff(World.load(w.save()).s, 'guanyu').skills[0], 'nakroe');
});

test('마지막 두 포인트가 책으로 간다: 30레벨이면 넷과 책을 모두 끝까지 익힌다', () => {
  const w = make('liu', 2), s = w.s, o = s.officers.zhaoyun; o.lv = 30; give(w, 'zhaoyun', 'book-dobal'); assert.equal(pointsAt(30), 10); w.autoLearn('zhaoyun'); assert.deepEqual([o.arts, o.book.n, w.officer('zhaoyun').points, w.officer('zhaoyun').canSpend], [[2, 2, 2, 2], 2, 0, false]);
  assert.deepEqual(skillsOf('zhaoyun', o), OFFICER.zhaoyun.skills, "'알아서 찍기'는 선 무장기를 바꾸지 않는다"); o.lv = 28; o.arts = [2, 2, 2, 2]; o.book.n = 1; assert.equal(w.officer('zhaoyun').canSpend, true); assert.ok(w.spenders().includes('zhaoyun')); assert.ok(w.learn('zhaoyun', 4).ok);
  // 책의 무장기를 세워 두었으면 알아서 찍기도 그것부터 찍는다
  const x = s.officers.guanping; x.lv = 7; give(w, 'guanping', 'book-iljeom'); w.learn('guanping', 4); assert.equal(skillsOf('guanping', x)[0], 'iljeom'); w.autoLearn('guanping'); assert.equal(skillsOf('guanping', x)[0], 'iljeom'); assert.deepEqual(stagesOf('guanping', x), autoArts('guanping', 7)); assert.equal(spentOf(x.arts) + x.book.n, 3);
});

test('쓸 수 없게 되면 제 무장기가 돌아오고, 되찾으면 다시 선다', () => {
  const w = make('liu', 2), s = w.s, o = s.officers.zhangfei; o.lv = 10; o.items.push('manseok'); give(w, 'zhangfei', 'book-nakil'); w.learn('zhangfei', 2); w.learn('zhangfei', 4); const E = () => makeOff(s, 'zhangfei').skills[2]; assert.equal(E(), 'nakil');
  // 바꾸기 전에 무엇을 잃는지 화면이 물어볼 수 있다
  assert.equal(lostBy('zhangfei', o, { items: o.items.filter(k => k !== 'manseok') }), '관일시'); assert.equal(lostBy('zhangfei', o, { troop: 'sword' }), null, '활 책은 병사가 바뀌어도 쓴다'); assert.equal(lostBy('guanyu', s.officers.guanyu, { items: [] }), null, '책을 읽지 않은 장수');
  assert.ok(w.takeBack('manseok', 'zhangfei').ok); assert.equal(E(), OFFICER.zhangfei.skills[2]); assert.equal(standing('zhangfei', o), false); assert.equal(w.learn('zhangfei', 4).key, 'bow'); assert.match(w.learn('zhangfei', 4).why, /활/); assert.equal(w.light('zhangfei', true).key, 'lost'); const v = w.officer('zhangfei').skills[2].two[1]; assert.deepEqual([v.lost, v.why, v.stage], ['bow', 'bow', 1]);
  assert.ok(w.gift('manseok', 'zhangfei').ok); assert.equal(E(), 'nakil'); o.lv = 30; w.takeBack('manseok', 'zhangfei'); w.autoLearn('zhangfei'); assert.equal(o.book.n, 1, '쓸 수 없는 책에는 알아서 찍지 않는다'); assert.deepEqual(o.arts, [2, 2, 2, 2]);
});

test('사로잡히거나 떠난 장수는 읽은 책을 가지고 간다', () => {
  const w = make('liu', 2), s = w.s, o = s.officers.guanping; o.lv = 28; give(w, 'guanping', 'book-iljeom'); w.learn('guanping', 4); w.finishJanuary();
  joinForce(w, 'guanping', 'cao', 'heochang', 60); assert.equal(o.book.id, 'book-iljeom'); assert.equal(spentOf(o.arts) + o.book.n, pointsAt(28), '새 주군 밑에서는 스스로 모두 찍는다'); assert.deepEqual(makeOff(s, 'guanping').skills, OFFICER.guanping.skills); assert.equal(w.learn('guanping', 4).key, 'owner'); assert.equal(w.light('guanping', true).ok, false);
  dealArts(s, 'guanping', 'liu'); o.f = 'liu'; assert.deepEqual([o.arts, o.book.n, o.book.on], [[0, 0, 0, 0], 0, false], '돌아오면 포인트를 모두 돌려받는다'); assert.equal(w.officer('guanping').points, pointsAt(28)); w.learn('guanping', 4); wander(s, 'guanping', 'sinya'); assert.deepEqual([o.arts, o.book.n, o.book.id], [[0, 0, 0, 0], 0, 'book-iljeom']);
  s.books.push('book-tuji'); assert.equal(w.books().read.length, 0); assert.equal(w.takers('book-tuji').some(x => x.id === 'guanping'), false);
});

test('병부는 장수 한 명의 병사를 바꾼다. 읽은 책과 제 무장기는 그대로다', () => {
  const w = make('liu', 2), s = w.s, id = Object.keys(s.officers).find(x => s.officers[x].f === 'liu' && OFFICER[x].troop === 'spear' && !OFFICER[x].skills.includes('mabal')), o = s.officers[id]; s.scrolls.push('tally-sword', 'tally-spear'); s.books.push('book-mabal');
  assert.ok(w.readBook('book-mabal', id).ok); o.lv = 4; w.learn(id, 4); assert.equal(makeOff(s, id).skills[0], 'mabal'); assert.equal(w.useScroll('tally-spear', id).ok, false, '이미 이끄는 병사'); assert.equal(w.useScroll('tally-bow', id).ok, false, '없는 병부');
  const r = w.useScroll('tally-sword', id); assert.ok(r.ok); assert.ok(r.line.includes(`${TROOP.sword.short} 병부를 받음. 이제 ${eul(TROOP.sword.short)} 이끎`), r.line); assert.deepEqual(s.scrolls, ['tally-spear']); assert.deepEqual([troopOf(id, o), makeOff(s, id).troop, w.officer(id).troop], ['sword', 'sword', 'sword']); assert.equal(OFFICER[id].troop, 'spear'); assert.equal(makeOff(s, id).skills[0], 'mabal');
  assert.deepEqual(splitMen(id, 150, o), { foot: 100, horse: 50 }, '백 명을 넘는 병사가 말을 탄다'); assert.deepEqual(World.load(w.save()).save(), w.save()); assert.ok(w.useScroll('tally-spear', id).ok); assert.equal(o.troop, undefined); assert.equal(makeOff(s, id).skills[0], 'mabal'); assert.deepEqual(World.load(w.save()).save(), w.save());
});

test('병사가 네 갈래이던 때의 저장: 기병 병부는 없던 병부가 되고, 헛일이 된 병부는 돌아온다', () => {
  const kinds = ['tally-bow', 'tally-spear', 'tally-sword'], own_ = Object.keys(TROOP).filter(k => k !== 'cav'), tallies = s => [...s.scrolls, ...Object.values(s.lore.lay)].filter(x => x.startsWith('tally')).sort();
  for (const gone of kinds) {
    // 숨어 있던 것: 넷 가운데 셋만 숨었으므로 하나가 비어 있고, 기병 병부가 그 자리를 채운다
    const a = make('liu', 5).save(), c = Object.keys(a.lore.lay).find(k => a.lore.lay[k] === gone); a.lore.lay[c] = 'tally-cav'; const x = World.load(a); assert.equal(x.s.lore.lay[c], gone); assert.deepEqual(tallies(x.s), kinds); assert.deepEqual(World.load(x.save()).save(), x.save());
    // 찾아 두고 쓰지 않은 것: 찾은 이야기도 함께 바뀐다
    const b = make('liu', 5).save(); delete b.lore.lay[c]; b.scrolls.push('tally-cav'); b.lore.found.push({ id: 'tally-cav', by: 'zhangfei', castle: c, year: 209 }); const y = World.load(b); assert.deepEqual(y.s.scrolls, [gone]); assert.equal(y.books().scrolls[0].from.by, 'zhangfei'); assert.deepEqual(tallies(y.s), kinds);
  }
  // 이미 쓴 것: 기병이 되었던 장수와, 받은 병사가 이제 제 병사인 장수. 남에게 가 있거나 세상을 떠난 장수의 것은 돌아오지 않는다
  const s = make('liu', 5).save(), [p, q, r] = Object.keys(s.officers).filter(id => s.officers[id].f === 'liu'), foe = Object.keys(s.officers).find(id => s.officers[id].f === 'cao'), c = Object.keys(s.lore.lay).find(k => s.lore.lay[k] === 'tally-sword'); delete s.lore.lay[c];
  s.lore.found.push({ id: 'tally-cav', by: p, castle: c, year: 208 }); s.officers[p].troop = 'cav'; s.officers[foe].troop = 'cav'; s.officers[r].troop = 'cav'; s.officers[r].state = 'dead'; const w = World.load(s); for (const id of [p, r, foe]) { assert.equal(w.s.officers[id].troop, undefined); assert.equal(troopOf(id, w.s.officers[id]), OFFICER[id].troop); }
  assert.deepEqual(w.s.scrolls, ['tally-sword']); assert.equal(w.s.lore.found[0].id, 'tally-sword'); const t = w.save(); t.scrolls = []; t.officers[q].troop = OFFICER[q].troop; t.officers[p].troop = own_.find(k => k !== OFFICER[p].troop); const v = World.load(t); assert.equal(v.s.officers[q].troop, undefined); assert.ok(v.s.officers[p].troop, '뜻이 있는 병부는 그대로'); assert.deepEqual(v.s.scrolls, ['tally-' + OFFICER[q].troop]); assert.deepEqual(World.load(v.save()).save(), v.save());
});

test('진법서는 셋이고, 무엇이 나아지는지 숫자 없이 말한다. 없어진 이름은 어디에도 없다', () => {
  assert.deepEqual(Object.keys(FORMS), ['wonjin', 'bongsi', 'guhaeng']); const w = make('liu', 2), s = w.s, clean = t => { assert.ok(t); nowhere(t); assert.doesNotMatch(t, /진형|기병|판에서|[.]$|요$/, t); };
  for (const f of Object.values(FORMS)) [f.name, f.desc, f.gain, f.how].forEach(clean); for (const x of SCROLLS) [bookName(x.id), didUse('guanyu', x.id), foundScroll('sinya', 'zhangfei', x.id, true)].forEach(clean); [...Object.values(NOT).filter(x => typeof x === 'string'), ...Object.values(NOT.lost)].forEach(clean);
  s.scrolls.push('form-wonjin', 'form-bongsi'); assert.match(w.useScroll('form-wonjin', 'zhaoyun').line, /조운이 진법서 ‹원진›을 익힘\. 이제 그의 부대는 둥글게/); assert.equal(s.officers.zhaoyun.form, 'wonjin'); assert.equal(makeOff(s, 'zhaoyun').form, 'wonjin'); assert.equal(w.useScroll('form-bongsi', 'zhaoyun').why, NOT.form); assert.deepEqual(s.scrolls, ['form-bongsi']); assert.deepEqual(World.load(w.save()).save(), w.save());
});

test('병부는 보물처럼 아무나 찾고, 소문도 보물의 소문이다', () => {
  let got = 0; for (let seed = 1; seed <= 60; seed++) { const w = make('liu', seed), s = w.s, c = Object.keys(s.lore.lay)[0], id = s.lore.lay[c]; own(w, c); s.finds[c] = []; for (const x of Object.keys(s.officers)) if (['hidden', 'free'].includes(s.officers[x].state)) s.officers[x].state = 'dead'; seat(w, 'zhangfei', c); if (seed === 1) { assert.equal(w.jobs(c).rumor, 'item'); assert.match(w.jobs(c).rumorText, /보물/); }
    for (let y = 0; y < 5; y++) { const r = seekLore(w, 'zhangfei', c); if (r.scroll) { assert.equal(r.scroll, id); assert.match(r.text, /장비가 .*에서 .*병부를 찾음/); assert.deepEqual(s.scrolls, [id]); assert.equal(s.lore.lay[c], undefined); got++; break; } s.year++; } }
  assert.ok(got > 12 && got < 55, `다섯 해 안에 찾은 판 ${got}`);
});

test('희귀한 책은 따로 세어 숨고, 지력이 더 높아야 알아본다. 진법서는 한 장수가 하나', () => {
  const rare = { id: 'book-uicheon', kind: 'book', skill: 'uicheon', slot: 0, rare: true, need: null, kit: null, about: '아무도 읽지 못한 옛 비법' }; BOOKS.push(rare); BOOK[rare.id] = rare;
  try {
    const w = make('liu', 4), s = w.s, l = s.lore; assert.equal(Object.values(l.at).filter(x => !BOOK[x].rare).length, B.MANY.wide, '보통 책의 자리를 빼앗지 않는다'); const c = Object.keys(l.at).find(x => l.at[x] === rare.id); assert.ok(c); for (const f in FORMS) assert.equal(Object.values(l.lay).filter(x => x === 'form-' + f).length, 1, '진법서는 있는 대로 하나씩 숨는다');
    own(w, c); seat(w, 'xushu', c); s.officers.xushu.items = []; const int = statsOf(s, 'xushu').int; assert.ok(int >= B.INT); s.year++; const r = seekLore(w, 'xushu', c); if (int < B.INT_RARE) assert.match(r.hint, /읽지 못할/); seat(w, 'zhugeliang', c); let got; for (let k = 0; k < 15 && !got; k++, s.year++) got = seekLore(w, 'zhugeliang', c).book; assert.equal(got, rare.id);
    s.scrolls.push('form-guhaeng', 'form-guhaeng'); assert.ok(w.useScroll('form-guhaeng', 'guanyu').ok); assert.equal(w.useScroll('form-guhaeng', 'guanyu').ok, false); assert.equal(s.scrolls.filter(x => x === 'form-guhaeng').length, 1);
    // 책이 생기기 전의 저장: 나중에 더해진 희귀한 책만 새로 숨는다
    const old = make('liu', 4).save(), at = {}; for (const [k, v] of Object.entries(old.lore.at)) if (v !== rare.id) at[k] = v; old.lore.at = at; delete old.lore.done.rare; assert.equal(Object.values(World.load(old).s.lore.at).filter(x => x === rare.id).length, 1);
  } finally { BOOKS.pop(); delete BOOK[rare.id]; }
});

test('쉬움에서만 책이 있는 성에 알아볼 장수를 권한다', () => {
  for (const d of [0, 1, 2]) {
    const w = make('liu', 6, { difficulty: d }), s = w.s, c = Object.keys(s.lore.at)[0], id = s.lore.at[c]; own(w, c); s.finds[c] = []; delete s.lore.lay[c]; for (const x of Object.keys(s.officers)) if (['hidden', 'free'].includes(s.officers[x].state)) s.officers[x].state = 'dead';
    seat(w, 'zhangfei', c); seat(w, 'guanping', c); seat(w, 'zhugeliang', c); const who = () => suggestFor(w, c).filter(x => x.job === 'search').map(x => x.officer); assert.deepEqual(who(), []); s.lore.told[id] = 1; assert.deepEqual(who(), []); s.lore.told[id] = 2; assert.deepEqual(who(), d ? [] : ['zhugeliang']); s.officers.zhugeliang.state = 'march'; assert.deepEqual(who(), [], '알아볼 사람이 없으면 권하지 않는다');
  }
});

test('책을 읽은 장수와 병부를 쓴 장수로도 한 판이 끝까지 돌아간다', () => {
  const w = make('liu', 11, { difficulty: 1 }), r = playGame(w, 'normal', { years: 12 }), s = w.s; assert.ok(['won', 'lost', 'time'].includes(r.end)); assert.deepEqual(World.load(w.save()).save(), w.save());
  for (const o of OFFICERS) if (s.officers[o.id].state !== 'dead') { const f = makeOff(s, o.id); assert.equal(f.skills.length, 4); assert.ok(f.skills.every(k => SKILLS[k])); assert.ok(TROOP[f.troop]); assert.equal(artsView(s, o.id).length, 4); }
});
