// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 넓은 천하 시험: 207년 1월, 성 서른 곳, 세력 일곱, 장수 119명. 규칙 하나하나는 world.test.mjs(작은 천하)가 보고, 여기서는 넓어져서 새로 생긴 것만 본다.
// 실행: node --test game/test/wide.test.mjs   (또는 node game/test/wide.test.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, T } from '../src/world/world.js';
import { OFFICERS, OFFICER } from '../src/data/officers.js';
import { CASTLES, ROADS, FACTIONS, WORLD, START_YEAR, PLACES, TIES, useWorld } from '../src/data/world.js';
import * as TALKS from '../src/data/lines.js';
import { SKILLS, TACTICS } from '../src/data/skills.js';
import { rosterOf, friendsOf, isSworn } from '../src/world/people.js';
import { VIRTUE, VERSION } from '../src/world/const.js';
import { castlesOf, countOf, foesNear, preyNear, tieOf, afar, reach, NEAR } from '../src/world/map.js';
import { readyIn } from '../src/world/march.js';
import { breakPact } from '../src/world/pact.js';
import { takeCastle } from '../src/world/war.js';
import { rumorAt, restless } from '../src/world/january.js';
import { sealed, SCRIPTS } from '../src/world/quest.js';
import { relation } from '../src/world/lines.js';
import { yearOf } from '../src/world/text.js';
import { playGame } from '../src/world/autoplay.js';
import fs from 'node:fs';
import { ruleOf } from '../src/world/const.js';
import { shareOf } from '../src/world/january.js';
import { menAt, autoArts, spentOf } from '../src/data/growth.js';
import { menCap, makeOff } from '../src/world/people.js';
import { send, sumMen, setMen } from '../src/world/march.js';
import { goalOf, dayEnd, roadOf } from '../src/world/map.js';
import { answersOf, hintOf, ideas } from '../src/world/advice.js';

// ── 도우미 ──
const LORDS = ['liu', 'cao', 'sun'], ALL = ['liu', 'cao', 'sun', 'biao', 'zhang', 'lu', 'teng'];
const make = (lord = 'liu', seed = 1, more = {}) => World.create({ lord, seed, ...more });
// 컴퓨터 군주를 재운 천하. 권하는 말은 쉬움에서만 나오므로 쉬움으로 둔다
const still = (lord = 'liu', seed = 1, more = { difficulty: 0 }) => { const w = make(lord, seed, more); w.s.ai = {}; w.finishJanuary(); return w; };
const put = (w, id, castle, f) => { const o = w.s.officers[id]; for (const c of Object.values(w.s.castles)) { c.officers = c.officers.filter(x => x !== id); c.jailed = c.jailed.filter(x => x !== id); } if (f) o.f = f; o.state = 'ok'; o.at = castle; o.army = null; o.held = null; w.s.castles[castle].officers.push(id); };
const own = (w, castle, f) => { const c = w.s.castles[castle]; c.f = f; for (const id of [...c.officers]) if (w.s.officers[id].f !== f) { const home = Object.keys(w.s.castles).find(x => x !== castle && w.s.castles[x].f === w.s.officers[id].f); if (home) put(w, id, home); else { c.officers = c.officers.filter(x => x !== id); Object.assign(w.s.officers[id], { f: 'free', state: 'free', at: null }); } } };
const until = (w, ok, max = 720) => { for (let k = 0; k < max; k++) { const e = w.advance(1).find(ok); if (e) return e; if (w.s.phase !== 'flow') { if (w.s.phase !== 'january') return null; w.applySuggest(); w.finishJanuary(); } } return null; };
const later = (w, days) => { for (let k = 0; k < days; k++) { w.advance(1); if (w.s.phase === 'january') { w.applySuggest(); w.finishJanuary(); } } };
// 화면에 나갈 글로 쓸 만한지
const clean = (t, where = '') => { assert.equal(typeof t, 'string', `${where} ${t}`); assert.match(t, /[가-힣]/, `${where} ${t}`); assert.doesNotMatch(t, /[A-Za-z]|—|–|~|～|[을를은는이가와과]\/|\(으\)/, `${where} ${t}`); return t; };
const lineOk = (l, where) => { clean(l.text, where); assert.ok(l.who === null || OFFICER[l.who], where); assert.equal(typeof l.name, 'string'); if (l.name) clean(l.name, where); if (l.who) assert.ok(l.name, where); };

// ── 시작과 저장 ──
test('207년 1월, 성 서른 곳과 세력 일곱, 장수 119명으로 시작한다', () => {
  const w = make('liu', 3), s = w.s; assert.equal(WORLD, 'wide'); assert.equal(START_YEAR, 207); assert.deepEqual([s.v, s.map, s.year, s.month, s.date, s.day, s.phase], [VERSION, 'wide', 207, 1, 1, 0, 'january']);
  assert.equal(Object.keys(s.castles).length, 30); assert.equal(ROADS.length, 52); assert.equal(Object.keys(s.officers).length, 119); assert.equal(rosterOf(s).length, 119);
  assert.deepEqual(new Set(Object.values(s.castles).map(c => c.f)), new Set(ALL)); assert.deepEqual(castlesOf(s, 'liu'), ['sinya']);
  for (const c of CASTLES) { const x = s.castles[c.id]; assert.deepEqual([x.f, x.gold, x.troops], [c.f, c.gold, c.troops], `${c.name}의 돈과 병사는 자료에 적힌 그대로`); assert.ok(x.officers.length > 0, c.name); }
  for (const o of OFFICERS) { const x = s.officers[o.id]; assert.equal(x.state, o.f === 'free' ? 'hidden' : 'ok', o.name); if (o.f !== 'free') assert.ok(s.castles[x.at].officers.includes(o.id) && s.castles[x.at].f === o.f, `${o.name}은 제 세력의 성에 있다`); assert.deepEqual([x.lv, x.xp, menCap(x)], [1, 0, menAt(1)], '누구나 1레벨에 병사 55명에서 시작한다'); assert.deepEqual(x.arts, ['liu', 'free'].includes(o.f) ? [0, 0, 0, 0] : autoArts(o.id, 1), '우리 장수의 포인트는 플레이어가 쓴다'); }
  assert.match(s.news[0].text, /207년 1월, 일곱 군주/); w.s.ai = {}; w.finishJanuary(); const e = until(w, x => x.t === 'january'); assert.equal(e.year, 208); assert.equal(yearOf(0), 207);
});
test('같은 씨앗이면 같은 천하다', () => { const run = () => { const w = make('sun', 11); playGame(w, 'normal', { years: 3 }); return JSON.stringify(w.save()); }; assert.equal(run(), run()); });
test('저장했다가 읽어도 똑같이 이어진다', () => {
  for (const lord of LORDS) { const w = make(lord, 5); playGame(w, 'normal', { years: 1.6 }); const x = World.load(JSON.stringify(w.save())); assert.deepEqual(x.save(), w.save()); playGame(w, 'normal', { years: 2.6 }); playGame(x, 'normal', { years: 2.6 }); assert.deepEqual(x.save(), w.save()); }
});
test('예전(1판) 저장은 성 열 곳, 장수 쉰다섯 명의 천하로 이어진다', () => {
  const old = World.create({ map: 'small', lord: 'liu', seed: 4 }); playGame(old, 'normal', { years: 1.4 }); const json = old.save(); json.v = 1; for (const k of ['map', 'quest', 'pacts', 'bonds', 'faith', 'envoys', 'plea', 'lastPlea', 'mail']) delete json[k];
  useWorld('wide'); const w = World.load(JSON.stringify(json)), s = w.s; assert.deepEqual([s.v, s.map, WORLD, START_YEAR, CASTLES.length, ROADS.length, rosterOf(s).length], [VERSION, 'small', 'small', 208, 10, 12, 55]); assert.equal(s.year, 209);
  assert.equal(w.quest(), null); assert.equal(w.visit().ok, false); assert.equal(s.officers.zhugeliang.f, 'liu'); assert.deepEqual(s.pacts, []); assert.ok(!('ties' in s));
  for (const id of rosterOf(s)) { w.officer(id); for (const f of friendsOf(id, s)) assert.ok(s.officers[f], `${id} ${f}`); } for (const c of CASTLES) { clean(w.castle(c.id).name); assert.notEqual(rumorAt(s, c.id), 'near'); } w.hints(); w.status(); w.rumors();
  playGame(w, 'normal', { years: 4 }); assert.equal(Object.keys(w.s.officers).length, 55); assert.deepEqual(World.load(w.save()).save(), w.save());
});
test('성이 떨어질 때: 싸우지 않은 예비병만 이긴 쪽에 들어오고, 달아난 장수는 저를 따르던 병사를 데려간다. 마음은 넓은 천하에서 더 크게 떠난다', () => {
  // 넓은 천하에서는 성이 많은 세력일수록 성 하나를 잃은 충격이 작다(SHOCK곳까지는 그대로). 그 성에서 달아난 장수는 그만큼 더 떠난다
  for (const [map, keep, fall, fled] of [['wide', 10, -20 * T.SHOCK / 10, -20 * T.SHOCK / 10 - 25], ['wide', T.SHOCK, -20, -45], ['small', 99, -7, -16]]) {
    const w = World.create({ map, lord: 'liu', seed: 3 }), s = w.s, o = s.officers; s.ai = {}; w.finishJanuary(); for (const z of castlesOf(s, 'cao').filter(z => z !== 'heochang').slice(keep - 1)) own(w, z, 'biao'); const id = 'heochang', c = s.castles[id], [x] = c.officers.filter(y => y !== 'caocao'), away = Object.keys(o).find(y => o[y].f === 'cao' && o[y].state === 'ok' && o[y].at !== id && y !== 'caocao'); assert.ok(x && away, map);
    for (const y of [...c.officers]) if (y !== x) put(w, y, castlesOf(s, 'cao').find(z => z !== id)); o[x].loyal = o[away].loyal = 80; c.troops = 700; c.gold = 100; const a = { id: 'a900', f: 'liu', kind: 'attack', from: id, to: id, road: 0, officers: ['guanyu'], men: { guanyu: 50 }, troops: 50, gold: 0, day0: s.day, day1: s.day, meet: false }; put(w, 'guanyu', id); c.officers = c.officers.filter(y => y !== 'guanyu'); Object.assign(o.guanyu, { state: 'march', at: null, army: 'a900' }); s.armies.push(a);
    const r = takeCastle(w, id, a, undefined, [], { [x]: 32 }), run = s.armies.find(y => y.kind === 'retreat' && y.officers.includes(x)); assert.equal(r.men, 700, map); assert.equal(c.f, 'liu'); assert.equal(c.troops, 750, '예비병 700명과 우리 군대 50명'); assert.deepEqual([run.troops, run.men], [32, { [x]: 32 }], map); assert.equal(o[away].loyal, 80 + fall, map + keep); assert.equal(o[x].loyal, 80 + fled, map + keep);
  }
});
test('우리가 성을 잃으면 우리 장수의 마음은 덜 흔들리고 해마다 조금씩 돌아온다. 절개가 가장 높은 장수는 마음이 식어도 떠나지 않는다', () => {
  const w = World.create({ lord: 'sun', seed: 3 }), s = w.s, o = s.officers; s.ai = {}; w.finishJanuary(); const id = castlesOf(s, 'sun').find(z => !s.castles[z].officers.includes('sunquan') && s.castles[z].officers.length), c = s.castles[id], x = c.officers[0], away = Object.keys(o).find(y => o[y].f === 'sun' && o[y].state === 'ok' && o[y].at !== id && y !== 'sunquan');
  o[x].loyal = o[away].loyal = 80; const by = s.castles.heochang.officers[0], a = { id: 'a901', f: 'cao', kind: 'attack', from: id, to: id, road: 0, officers: [by], men: { [by]: 50 }, troops: 50, gold: 0, day0: s.day, day1: s.day, meet: false }; s.castles.heochang.officers = s.castles.heochang.officers.filter(y => y !== by); Object.assign(o[by], { state: 'march', at: null, army: 'a901' }); s.armies.push(a); takeCastle(w, id, a);
  assert.equal(c.f, 'cao'); assert.equal(o[away].loyal, 80 + T.LOYAL_FALL); assert.equal(o[x].loyal, 80 + T.LOYAL_FLED); assert.ok(T.LOYAL_FALL > T.LOYAL_FOE[1] && T.LOYAL_FLED > T.LOYAL_FOE[2] && T.LOYAL_YEAR > T.LOYAL_FOE[0]);
  const all = Object.keys(o).filter(y => o[y].f === 'sun' && ['ok', 'march'].includes(o[y].state) && y !== 'sunquan'); for (const y of all) o[y].loyal = 5; const shaky = restless(s); assert.ok(shaky.length && all.length > shaky.length); for (const y of all) assert.equal(shaky.includes(y), VIRTUE[y] < 6 && !isSworn(y, 'sunquan'), y);
});
test('들어오는 돈과 병사는 농사를 잘 지은 성에서 더 많다. 성이 많을수록 성마다 들어오는 몫은 준다', () => {
  const got = {}; for (const map of ['wide', 'small']) { const w = World.create({ map, lord: 'cao', seed: 2 }), c = w.s.castles.heochang, look = farm => { c.farm = farm; return [w.incomeOf('heochang'), w.growOf('heochang')]; }; c.troops = 500; got[map] = [look(60), look(95)]; const n = Math.min(countOf(w.s, 'cao'), T.SPREAD_TO), part = n ** -ruleOf(w.s, 'SPREAD'); assert.ok(n > 3 && Math.abs(shareOf(w.s, 'cao') - part) < 1e-9); assert.equal(got[map][0][0], Math.round(60 * ruleOf(w.s, 'INCOME') * part), map); assert.ok(got[map][1][0] > got[map][0][0], map);
    // 달마다 느는 병사는 끝자리가 이어진다: 열두 달을 더하면 한 해의 몫과 같다
    c.farm = 60; let sum = 0; const year = 12 * (ruleOf(w.s, 'GROW') + 60 * ruleOf(w.s, 'GROW_FARM')) * part; for (let k = 0; k < 12; k++) { sum += w.growOf('heochang'); w.s.day += 30; } assert.ok(Math.abs(sum - year) < 1 + 1e-9, `${sum} ${year}`); }
  // 어느 만큼 넓어지면 성마다의 몫이 더 줄지 않는다
  { const w = still('liu', 1), shares = []; for (const c of Object.keys(w.s.castles)) { own(w, c, 'liu'); shares[countOf(w.s, 'liu')] = shareOf(w.s, 'liu'); } assert.ok(shares[T.SPREAD_TO - 1] > shares[T.SPREAD_TO]); assert.equal(shares[T.SPREAD_TO], shares[30]); }
  // 땅이 넓어지면 성마다 들어오는 몫은 줄지만 모두 합친 수입은 는다
  const w = still('liu', 1), all = () => castlesOf(w.s, 'liu').reduce((n, c) => n + w.incomeOf(c), 0), one = w.incomeOf('sinya'); let was = all(); for (const c of ['wan', 'gangneung', 'gangha', 'jangsa', 'muryeong']) { own(w, c, 'liu'); w.s.castles[c].farm = w.s.castles.sinya.farm; const now = all(); assert.ok(now > was, `${c} ${was}→${now}`); was = now; } assert.ok(w.incomeOf('sinya') < one * .5);
});
test('두 천하를 번갈아 열어도 서로 섞이지 않는다', () => {
  const alone = (map, lord) => { const w = World.create({ map, lord, seed: 8 }); w.applySuggest(); w.finishJanuary(); later(w, 200); return JSON.stringify(w.save()); }, a = alone('wide', 'cao'), b = alone('small', 'sun');
  const x = World.create({ map: 'wide', lord: 'cao', seed: 8 }), y = World.create({ map: 'small', lord: 'sun', seed: 8 }); for (const w of [x, y]) { w.applySuggest(); w.finishJanuary(); } for (let k = 0; k < 200; k++) { later(x, 1); later(y, 1); }
  assert.equal(JSON.stringify(x.save()), a); assert.equal(JSON.stringify(y.save()), b);
});

// ── 세력 일곱 ──
// 손 놓고 지켜본 판을 한 번씩만 돌려 여러 시험이 함께 쓴다
const watched = {};
function watch(lord, seed, years = 8) {
  const key = `${lord}${seed}`; if (watched[key]) return watched[key]; const w = make(lord, seed), s = w.s, R = { w, sent: [], stops: 0, near: 0, far: [], top: {}, broke: null, texts: [], falls: [] }; let seen = 0;
  const adv = w.advance.bind(w), tell = w.tell.bind(w);
  w.tell = (kind, text, more = {}) => { if (text) { R.texts.push(text); if (more.far) R.far.push({ kind, castle: more.castle, ok: !more.castle || afar(s, more.castle) }); else R.near++; } return tell(kind, text, more); };
  w.advance = d => {
    const had = !!tieOf(s, 'liu', 'biao'), one = Object.fromEntries(ALL.map(f => [f, countOf(s, f)])), l = adv(d); R.stops += l.filter(e => e.stop).length; for (const e of l) { if (e.text) R.texts.push(e.text); if (e.t === 'fall') R.falls.push(e); }
    for (const a of s.armies) { const k = +a.id.slice(1); if (k > seen && a.kind === 'attack' && !a.prey) R.sent.push({ f: a.f, to: s.castles[a.to].f, day: a.day0, left: one[s.castles[a.to].f] }); } seen = s.count; if (had && R.broke === null && !tieOf(s, 'liu', 'biao')) R.broke = s.day; return l;
  };
  R.end = playGame(w, 'passive', { years, onYear: () => { R.top[Math.round(s.day / 360)] = Math.max(...ALL.map(f => countOf(s, f))); } }); R.years = R.end.years; return (watched[key] = R);
}
const games = () => LORDS.flatMap(l => [1, 2, 3, 4].map(k => watch(l, k)));

test('첫 세 해 안에 어느 세력도 천하의 절반을 차지하지 못한다', () => { for (const g of games()) for (const y of [1, 2, 3]) if (g.top[y]) assert.ok(g.top[y] <= 15, `${y}년째 ${g.top[y]}곳`); });
test('유표, 유장, 장로는 드물게 나서고 조조, 손권, 마등은 자주 나선다', () => {
  const n = Object.fromEntries(ALL.map(f => [f, 0])), y = { ...n }; for (const g of games()) { for (const a of g.sent) if (a.f !== g.w.s.player) n[a.f]++; for (const f of ALL) if (f !== g.w.s.player) y[f] += (g.w.s.fallen[f] ? g.w.s.fallen[f].day / 360 : g.years); }
  const per = f => n[f] / y[f], calm = ['biao', 'zhang', 'lu'].map(per), bold = ['cao', 'sun', 'teng'].map(per), mean = l => l.reduce((a, b) => a + b, 0) / l.length, quiet = Math.max(...calm); assert.ok(mean(calm) * 1.5 < mean(bold) && quiet < Math.min(per('cao'), per('sun')) && per('teng') > .2, ALL.map(f => `${f} ${per(f).toFixed(2)}`).join(' '));     // 마등은 땅이 유표의 셋에 하나이고 성을 잃고 나면 나설 힘이 없어서, 셋의 평균으로만 본다. 마흔두 판을 세면 한 해 0.60번(오차 .09)이고 여기 열두 판으로는 .13쯤 흔들려서 한도를 .2에 둔다
  assert.ok(quiet > .1, '아주 가만히 있지는 않는다');
});
test('하나 남은 성은 한동안 치지 않는다: 다른 군주는 세 해, 플레이어는 한 해', () => { let n = 0; for (const g of games()) for (const a of g.sent) if (a.f !== g.w.s.player && a.left === 1) { n++; const limit = T.MERCY[a.to === g.w.s.player ? 1 : 0]; assert.ok(a.day >= limit, `${a.f} → ${a.to} ${a.day}일`); } assert.ok(n > 0, '그 뒤에는 친다'); });
test('멈추는 일은 작은 천하보다 그리 잦지 않고, 가까운 소식은 한 해에 스무 번 남짓이다', () => {
  let small = 0, years = 0; for (const lord of LORDS) for (const seed of [1, 2, 3, 4]) { const w = World.create({ map: 'small', lord, seed }), adv = w.advance.bind(w); w.advance = d => { const l = adv(d); small += l.filter(e => e.stop).length; return l; }; years += playGame(w, 'passive', { years: 8 }).years; }
  const G = games(), total = G.reduce((a, g) => a + g.years, 0), stops = G.reduce((a, g) => a + g.stops, 0) / total, near = G.reduce((a, g) => a + g.near, 0) / total;
  // 넓은 천하에는 이웃이 많아 사신(한 해 0.4번)과 동맹의 편지(0.2번)가 더 온다. 그것까지 4.25번과 3.30번이다(열두 판씩). 가까운 소식 23.8번 가운데 이웃한 군주들의 싸움이 2.7번이다
  assert.ok(stops <= small / years * 1.45 && stops < 5.2, `멈춤 넓은 ${stops.toFixed(2)} 작은 ${(small / years).toFixed(2)}`); assert.ok(near <= 25, `가까운 소식 한 해 ${near.toFixed(1)}`);
});
test('우리와 먼 곳의 일은 기록에만 남는다', () => { let n = 0; for (const g of games()) { n += g.far.length; assert.ok(g.far.filter(x => x.castle).every(x => x.ok), '맞닿은 성의 일은 멀다고 하지 않는다'); for (const x of g.w.s.news) if (x.far) assert.equal(x.big, false); } assert.ok(n > 100); });
test('알리는 글은 모두 우리말이고 조사가 맞는다', () => { for (const g of games()) for (const t of g.texts) clean(t); });
test('무너진 세력의 장수는 가까운 성으로 흩어진다', () => {
  const w = make('cao', 2), s = w.s; w.s.ai = {}; w.finishJanuary(); own(w, 'hanjung', 'cao'); assert.equal(countOf(s, 'lu'), 0);
  const x = make('cao', 2); x.s.ai = {}; x.finishJanuary(); const near = new Set(reach('sinya').slice(0, T.WANDER).map(r => r.id)); x.s.castles.sinya.troops = 0; for (const id of ['liubei', 'guanyu', 'zhangfei', 'zhaoyun']) put(x, id, 'sinya');
  const went = Object.keys(x.s.officers).filter(id => x.s.officers[id].f === 'liu'); x.march({ from: 'wan', to: 'sinya', officers: readyIn(x.s, 'wan') }); for (let k = 0; k < 40 && x.s.phase === 'flow'; k++) x.advance(1);
  assert.equal(x.s.phase, 'battle'); const ev = x.s.pending, set = x.battleSetup(ev), foes = set.sides[1].officers.map(o => o.id); x.applyBattle(ev, { winner: 0, how: 'empty', rounds: 3, fallen: [[], foes], troops: [Object.fromEntries(set.sides[0].officers.map((o, k) => [o.id, set.sides[0].troops[k]])), Object.fromEntries(foes.map(id => [id, 0]))], log: [] });
  const free = went.filter(id => x.s.officers[id].state === 'free' && x.s.officers[id].at); assert.ok(free.length > 0); for (const id of free) assert.ok(near.has(x.s.officers[id].at), `${id} ${x.s.officers[id].at}`);
});
test('천하의 모든 성을 얻어야 통일이다', () => {
  // 한 판의 운에 기대지 않는다: 통일한 판이 나올 때까지 여섯 판까지 해 본다
  let ten = false, won = null; for (let seed = 1; seed <= 6 && !won; seed++) { const w = make('cao', seed), r = playGame(w, 'normal', { years: 40, onYear: x => { if (x.countOf() >= 10 && x.countOf() < 30) { ten = true; assert.notEqual(x.s.phase, 'won'); } } }); if (r.end === 'won') won = w; }
  assert.ok(ten); assert.ok(won, '여섯 판에 한 번은 통일한다'); assert.equal(won.countOf(), 30); assert.match(won.s.news.at(-1).text, /천하의 모든 성/);
});

// ── 유비와 유표 ──
test('유비와 유표는 두 해짜리 동맹으로 시작한다', () => {
  assert.deepEqual(make().s.pacts.map(t => [t.a, t.b, t.from, t.until]), TIES.map(t => [t.a, t.b, 0, 720])); const w = make('cao'); assert.ok(!foesNear(w.s, 'yangyang').some(n => n.id === 'sinya')); assert.ok(!foesNear(w.s, 'sinya').some(n => w.s.castles[n.id].f === 'biao'));
  for (const g of games()) for (const a of g.sent) if ((a.f === 'liu' && a.to === 'biao') || (a.f === 'biao' && a.to === 'liu')) assert.ok(g.broke !== null && a.day >= Math.min(g.broke, a.day) && a.day >= T.TIE_DAYS, `${a.f} ${a.day}일`);
});
test('유표를 치려고 하면 미리 알려 주고, 군대를 보내면 동맹이 깨진다', () => {
  const w = still('liu', 2), can = w.canMarch('sinya', 'gangha'); assert.ok(can.ok); assert.equal(can.kind, 'attack'); assert.equal(can.tie.f, 'biao'); clean(can.tie.text); assert.equal(can.tie.confirm.length, 3); can.tie.confirm.forEach(t => clean(t));
  assert.equal(w.canMarch('sinya', 'wan').tie, undefined, '조조를 칠 때는 묻지 않는다'); const view = w.marchView({ from: 'sinya', to: 'gangha', officers: ['guanyu'] }); assert.equal(view.tie.text, can.tie.text); assert.equal(view.notes[0], can.tie.text);
  const r = w.march({ from: 'sinya', to: 'gangha', officers: ['guanyu', 'zhangfei', 'zhaoyun'], troops: 9 }); assert.equal(r.ok, false, '떠나지 못했으면'); assert.ok(tieOf(w.s, 'liu', 'biao'), '사이도 그대로');
  assert.ok(w.march({ from: 'sinya', to: 'gangha', officers: ['guanyu', 'zhangfei', 'zhaoyun'] }).ok); assert.equal(tieOf(w.s, 'liu', 'biao'), null); const n = w.s.news.at(-1); assert.ok(n.big); assert.match(clean(n.text), /유표/); assert.equal(w.canMarch('sinya', 'yangyang').tie, undefined); assert.ok(foesNear(w.s, 'yangyang').some(x => x.id === 'sinya'), '이제 유표도 우리를 칠 수 있다');
});
test('다른 군주 사이가 깨지면 소식으로 들린다', () => {
  const w = still('cao', 2), text = breakPact(w, 'liu', 'biao', 'yangyang'); clean(text); assert.match(text, /유비/); assert.ok(w.s.news.some(n => n.text === text && n.big)); assert.equal(breakPact(w, 'liu', 'biao', 'yangyang'), '', '두 번 깨지지는 않는다');
  // 완성이 굳건해서 신야에 갇혀 지낸 컴퓨터 유비는 약속한 두 해가 지나면 형주를 넘보기도 한다
  let broke = null; for (let seed = 1; seed <= 14 && broke === null; seed++) { const g = make('cao', seed); for (const f of Object.keys(g.s.ai)) if (f !== 'liu') delete g.s.ai[f]; for (const id of castlesOf(g.s, 'cao').flatMap(c => g.s.castles[c].officers)) g.s.officers[id].lv = 20; playGame(g, 'passive', { years: 7, onEvent: () => { g.s.castles.wan.troops = 1000; if (broke === null && g.s.armies.some(a => a.f === 'liu' && a.kind === 'attack' && g.s.castles[goalOf(a)].f === 'biao')) broke = g.s.day; } }); if (broke !== null) assert.ok(broke >= 720, '약속한 두 해 동안은 치지 않는다'); } assert.ok(broke !== null, '갇혀 지낸 컴퓨터 유비는 형주를 넘보기도 한다');
});
test('동맹이 먼저 얻은 성에는 쳐들어가지 않고 돌아온다', () => {
  const w = still('liu', 2); assert.ok(w.march({ from: 'sinya', to: 'wan', officers: ['guanyu', 'zhangfei', 'zhaoyun'] }).ok); own(w, 'wan', 'biao'); let back = null; for (let k = 0; k < 60 && !back; k++) back = w.advance(1).find(e => e.t === 'back' || e.t === 'battle' || e.t === 'take');
  assert.equal(back.t, 'back'); clean(back.text); assert.equal(w.s.castles.wan.f, 'biao'); assert.ok(tieOf(w.s, 'liu', 'biao'));
});

// ── 삼고초려 ──
const SCENES = ['samgo1', 'samgo2', 'samgo3'];
// 편지가 오는 형편: 양양을 낀 성 다섯 곳이 우리 땅이고 서서가 우리 장수다
const JING = ['yangyang', 'gangneung', 'gangha', 'jangsa'];
const open = (seed = 1) => { const w = still('liu', seed); for (const c of JING) own(w, c, 'liu'); put(w, 'xushu', 'sinya', 'liu'); const e = w.advance(1).find(x => x.t === 'letter'); assert.ok(e, '조건이 모두 갖추어지면 편지가 온다'); return [w, e]; };
const wait = w => { while (w.s.day < w.s.quest.next) { later(w, 1); } };
test('와룡 선생의 소문만 돌다가, 성 다섯 곳과 양양과 서서가 모두 갖추어진 날에야 서서의 편지가 온다', () => {
  const v = still('liu', 1), r = v.advance(1).find(x => x.t === 'rumor'); assert.match(clean(r.text), /와룡/); assert.match(r.text, /서서/); assert.doesNotMatch(r.text, /제갈량|공명/); assert.ok(!r.stop); assert.equal(v.quest(), null, '아직은 찾아갈 수 없다'); assert.equal(v.visit().ok, false);
  const quiet = w => { for (let k = 0; k < 40; k++) assert.ok(!w.advance(1).some(e => e.t === 'letter')); assert.equal(w.quest(), null); assert.ok(sealed(w.s, 'zhugeliang')); };
  for (const lack of ['성', '양양', '서서']) { const w = still('liu', 2); for (const c of lack === '성' ? JING.slice(0, 3) : lack === '양양' ? [...JING.slice(1), 'muryeong', 'gyeyang'] : JING) own(w, c, 'liu'); if (lack !== '서서') put(w, 'xushu', 'sinya', 'liu'); else { put(w, 'xushu', 'sinya', 'free'); w.s.castles.sinya.officers.pop(); Object.assign(w.s.officers.xushu, { state: 'hidden', at: 'sinya' }); } quiet(w); }
  // 서서가 세상을 떠났으면 세 해 뒤에 다른 사람이 길을 알려 준다
  const d = still('liu', 4); for (const c of JING) own(d, c, 'liu'); const x = d.s.officers.xushu; Object.assign(x, { state: 'dead', at: null, diedAt: d.s.day }); quiet(d); x.diedAt = d.s.day - T.DRAGON_WAIT; const old = d.advance(1).find(e => e.t === 'letter'); assert.ok(old && old.from === null); old.lines.forEach(l => lineOk(l, '노인')); assert.ok(d.quest().can);
  const [w, e] = open(); assert.equal(e.stop, true); assert.equal(e.from, 'xushu'); assert.equal(e.key, 'samgo0'); clean(e.title); clean(e.text); e.lines.forEach(l => lineOk(l, '편지')); assert.ok(!e.lines.some(l => /제갈량|공명/.test(l.text)), '이름은 아직 모른다');
  const q = w.quest(); assert.deepEqual([q.id, q.visits, q.place, q.name, q.can, q.why, q.days], ['samgo', 0, PLACES[0].id, '융중', true, '', T.VISIT_DAYS]); clean(q.text); assert.equal(w.hints().act.kind, 'visit'); clean(w.hints().text); w.status().forEach(t => clean(t));
});
test('세 번 찾아가면 제갈량이 함께하고, 석 달 뒤에 황월영이 온다', () => {
  const [w] = open(3), s = w.s;
  for (let k = 0; k < 3; k++) {
    const day = s.day, r = w.visit(); assert.ok(r.ok, r.why); assert.equal(s.day - day, T.VISIT_DAYS); assert.equal(r.days, T.VISIT_DAYS); assert.ok(Array.isArray(r.events)); const c = r.scene; assert.equal(c.key, SCENES[k]); clean(c.title); assert.ok(c.lines.length >= 7 && c.lines.length <= 12, `${c.key} ${c.lines.length}줄`); c.lines.forEach(l => lineOk(l, c.key));
    if (k < 2) { assert.deepEqual(c.joined, []); assert.equal(s.officers.zhugeliang.state, 'hidden'); const q = w.quest(); assert.equal(q.can, false); clean(q.why); assert.equal(q.nextDay, s.day + T.VISIT_GAP); assert.equal(w.visit().ok, false); assert.equal(s.quest.visits, k + 1); wait(w); assert.ok(w.quest().can); } else assert.deepEqual(c.joined, ['zhugeliang']);
  }
  const o = s.officers.zhugeliang; assert.deepEqual([o.f, o.state, o.loyal, o.at], ['liu', 'ok', 100, s.officers.liubei.at]); assert.ok(o.items.includes('baekuseon'), '백우선을 들고 온다'); assert.ok(s.castles[o.at].officers.includes('zhugeliang')); assert.equal(w.quest(), null); assert.ok(s.news.some(n => n.big && /제갈량/.test(n.text)));
  const day = s.day, e = until(w, x => x.t === 'letter', 200); assert.equal(e.from, 'huangyueying'); assert.equal(e.key, 'samgo4'); assert.deepEqual(e.joined, ['huangyueying']); e.lines.forEach(l => lineOk(l, '황월영')); assert.ok(Math.abs(s.day - day - T.WIFE_DAYS) <= 1, `${s.day - day}일`); assert.equal(s.officers.huangyueying.f, 'liu'); assert.equal(s.quest.step, 'done');
});
test('관우와 장비가 곁에 없으면 그 자리의 말이 바뀐다', () => {
  for (const [z, g] of [[1, 1], [1, 0], [0, 1], [0, 0]]) for (const key of ['first', 'second', 'third']) for (const month of [1, 3, 5, 7, 10, 12]) {
    const w = still(); if (!z) put(w, 'zhangfei', 'wan', 'liu'); if (!g) { const o = w.s.officers.guanyu; w.s.castles.sinya.officers = w.s.castles.sinya.officers.filter(x => x !== 'guanyu'); Object.assign(o, { state: 'captive', held: 'cao', at: 'wan' }); } w.s.month = month;
    const c = SCRIPTS[key](w.s), who = c.lines.map(l => l.who); assert.equal(who.includes('zhangfei'), !!z, `${key} 장비`); assert.equal(who.includes('guanyu'), !!g && !(key === 'third' && 0), `${key} 관우`); assert.ok(c.lines.length >= 7 && c.lines.length <= 12); c.lines.forEach(l => lineOk(l, key)); if (month > 3 && month < 9) assert.ok(!c.lines.some(l => /눈보라|눈이|고드름/.test(l.text)), '여름에는 눈이 오지 않는다');
  }
});
test('유비가 군대와 나가 있거나, 1월이거나, 해가 끝나 갈 때는 찾아갈 수 없다', () => {
  const [w] = open(2), s = w.s; assert.ok(w.march({ from: 'sinya', to: 'wan', officers: ['liubei', 'guanyu', 'zhangfei'] }).ok); let q = w.quest(); assert.equal(q.can, false); clean(q.why); assert.equal(w.visit().days, 0);
  const [x] = open(2); x.s.day = 356; x.s.month = 12; x.s.date = 27; q = x.quest(); assert.equal(q.can, false); assert.match(clean(q.why), /새해/); later(x, 4); const y = make('liu', 2); y.s.quest.step = 'open'; q = y.quest(); assert.equal(q.can, false); assert.match(clean(q.why), /1월/); assert.equal(s.quest.visits, 0);
});
test('유비가 멀리 있거나 신야를 잃어도, 길의 날수만큼 더 걸려 찾아갈 수 있다', () => {
  const [w] = open(4), s = w.s; own(w, 'wan', 'liu'); put(w, 'liubei', 'wan'); assert.equal(w.quest().days, T.VISIT_DAYS + NEAR.sinya.find(n => n.id === 'wan').days); own(w, 'gangneung', 'liu'); put(w, 'liubei', 'gangneung'); assert.equal(w.quest().days, T.VISIT_DAYS + NEAR.yangyang.find(n => n.id === 'gangneung').days);
  own(w, 'seongdo', 'liu'); put(w, 'liubei', 'seongdo'); for (const id of [...s.castles.sinya.officers]) put(w, id, 'seongdo'); s.castles.sinya.f = 'cao'; const q = w.quest(), day = s.day; assert.ok(q.can, q.why); assert.ok(q.days > 60); const r = w.visit(); assert.ok(r.ok); assert.equal(s.day - day, q.days);
});
test('찾아가는 사이에 적이 오면 멈춘다. 이미 닿은 뒤면 만나고 온 것으로 친다', () => {
  for (const [left, met] of [[2, false], [5, true]]) {
    const [w] = open(6), s = w.s, b = send(w, { f: 'cao', from: 'wan', to: 'sinya', officers: readyIn(s, 'wan').slice(0, 5), troops: 140, kind: 'attack' }); b.day0 = s.day - 7; b.day1 = s.day + left;
    const r = w.visit(); assert.equal(s.phase, 'battle'); assert.equal(r.days, left); assert.ok(r.events.some(e => e.t === 'battle' && e.stop)); assert.equal(r.ok, met); assert.equal(!!r.scene, met); assert.equal(s.quest.visits, met ? 1 : 0); if (!met) clean(r.why);
  }
});
test('제갈량은 이 길로만 온다: 유비가 아무리 수색해도, 양양을 얻어도 만나지 못한다', () => {
  for (let seed = 1; seed <= 25; seed++) { const w = make('liu', seed), s = w.s; own(w, 'yangyang', 'liu'); for (const id of ['xushu', 'sunqian', 'jianyong']) put(w, id, 'yangyang', 'liu'); for (const c of ['sinya', 'yangyang']) for (const id of s.castles[c].officers) w.assign(id, 'search', c); s.ai = {}; w.finishJanuary(); assert.equal(s.officers.zhugeliang.state, 'hidden'); assert.equal(s.officers.huangyueying.state, 'hidden'); assert.ok(sealed(s, 'zhugeliang')); }
  // 시험용 플레이어도 땅을 넓힌 뒤에야 세 번 찾아가 데려온다. 양양을 노리고 움직이지 않는데도 14해 안에 셋에 둘쯤 데려온다(48판에서 32판, 가운데 값 213년). 여섯 판에 두 판도 안 되면 길이 막힌 것이다
  let got = 0; for (const seed of [1, 2, 3, 4, 5, 6]) { const w = make('liu', seed), s = w.s; playGame(w, 'normal', { years: 14, onEvent: (_, e) => { if (e.t !== 'letter' || e.key !== 'samgo0') return; assert.ok(countOf(s, 'liu') >= T.DRAGON_CASTLES && s.castles.yangyang.f === 'liu', `${countOf(s, 'liu')}곳`); assert.ok(e.from === null || s.officers.xushu.f === 'liu'); } }); if (['joined', 'done'].includes(s.quest.step)) got++; } assert.ok(got >= 2, `${got}/6`);
});
test('찾아가는 중에 저장해도 그대로 이어진다', () => { const [w] = open(7); w.visit(); const x = World.load(JSON.stringify(w.save())); assert.deepEqual(x.quest(), w.quest()); wait(x); assert.ok(x.visit().ok); assert.equal(x.s.quest.visits, 2); });
test('조조나 손권으로 하면 208년 봄에 제갈량이 유비에게 갔다는 소문이 들린다', () => {
  for (const lord of ['cao', 'sun']) {
    const w = still(lord, 3), s = w.s; assert.equal(w.quest(), null); const e = until(w, x => x.t === 'rumor', 500); assert.equal(e.id, 'zhugeliang'); assert.ok(!e.stop); assert.match(clean(e.text), /제갈량/); assert.equal(s.day, T.WAIT_SPRING); assert.deepEqual([s.year, s.month], [208, 3]); assert.equal(s.officers.zhugeliang.f, 'liu'); assert.equal(s.officers.zhugeliang.loyal, 100); assert.ok(s.castles[e.castle].officers.includes('zhugeliang'));
    const f = until(w, x => x.t === 'rumor', 200); assert.equal(f.id, 'huangyueying'); clean(f.text); assert.equal(s.officers.huangyueying.f, 'liu'); assert.equal(s.quest.step, 'done');
  }
});
test('그 전에 유비가 형주를 떠났으면 제갈량은 융중에 남고, 양양의 주인만 드물게 만난다', () => {
  const w = still('cao', 3), s = w.s; own(w, 'seongdo', 'liu'); for (const id of Object.keys(s.officers)) if (s.officers[id].f === 'liu') put(w, id, 'seongdo'); own(w, 'sinya', 'cao'); later(w, T.WAIT_SPRING); assert.equal(s.quest.step, 'loose'); assert.equal(s.officers.zhugeliang.state, 'hidden');
  assert.equal(sealed(s, 'zhugeliang'), false); assert.equal(sealed(s, 'zhugeliang', 'sinya'), true, '이웃 성에서 수색해서는 못 만난다'); assert.equal(sealed(s, 'huangyueying'), true);
  let met = 0, runs = 160; for (let seed = 1; seed <= runs; seed++) { const x = make('cao', seed), t = x.s; own(x, 'yangyang', 'cao'); t.quest.step = 'loose'; for (const id of ['maliang', 'masu']) Object.assign(t.officers[id], { state: 'dead', at: null }); put(x, 'guojia', 'yangyang'); t.ai = {}; x.assign('guojia', 'search', 'yangyang'); x.finishJanuary(); if (t.officers.zhugeliang.f === 'cao') met++; } assert.ok(met > 0 && met < runs * .2, `${met}/${runs}`);
});

// ── 떠도는 장수 ──
const GHOST = ['lvbu', 'dianwei', 'gaoshun', 'chengong', 'diaochan'];
test('이름난 사람이 첫해부터 거저 들어오지 않는다: 죽은 줄 알았던 장수는 208년부터, 방통은 209년부터 찾을 수 있다', () => {
  for (const lord of LORDS) for (let seed = 1; seed <= 12; seed++) { const w = make(lord, seed), s = w.s, had = new Set(rosterOf(s).filter(id => s.officers[id].f !== 'free')); for (const c of Object.keys(s.castles)) for (const id of s.castles[c].officers) if (s.castles[c].f === lord) w.assign(id, 'search', c); w.finishJanuary(); for (const id of ['pangtong', 'zhugeliang', 'huangyueying', ...GHOST]) assert.equal(s.officers[id].state, 'hidden', `${lord} ${seed} ${id}`); assert.ok(rosterOf(s).every(id => had.has(id) || s.officers[id].f === 'free' || ['xushu', 'maliang', 'masu', 'menghuo', 'zhurong', 'shamoke', 'huatuo', 'caiyan', 'zuoci'].includes(id))); }
  const w = still('sun', 3), s = w.s; assert.ok([...GHOST, 'pangtong'].every(id => sealed(s, id))); later(w, 360); assert.ok(GHOST.every(id => !sealed(s, id)) && sealed(s, 'pangtong')); later(w, 360); assert.equal(s.year, 209); assert.equal(sealed(s, 'pangtong'), false);
});
test('이미 세상을 떠난 줄 알았던 장수를 찾으면 그런 말이 나온다', () => {
  const ghost = GHOST, seen = new Set(); let other = 0;
  for (let seed = 1; seed <= 30; seed++) { const w = still('cao', seed), s = w.s; assert.equal(until(w, x => x.t === 'january').year, 208); for (const c of castlesOf(s, 'cao')) for (const id of s.castles[c].officers) w.assign(id, 'search', c); for (const t of w.finishJanuary()) for (const o of OFFICERS) if (o.f === 'free' && new RegExp(`${o.name}[을를] (찾아냄|만남|만났)`).test(t)) { clean(t); if (ghost.includes(o.id)) { seen.add(o.id); assert.match(t, /죽은 줄 알았던/); } else { other++; assert.doesNotMatch(t, /죽은 줄 알았던/); } } }
  assert.ok(seen.size >= 4, [...seen].join()); assert.ok(other > 0);
});
test('우리 성에 아무도 없으면 이웃 고을까지 찾아다닌다', () => {
  let met = 0; for (let seed = 1; seed <= 30; seed++) { const w = make('liu', seed), s = w.s; assert.equal(rumorAt(s, 'sinya'), 'man', '신야에는 서서가 숨어 있다'); put(w, 'xushu', 'sinya', 'liu'); assert.equal(rumorAt(s, 'sinya'), 'near'); clean(w.castle('sinya').rumorText); s.ai = {}; w.assign('xushu', 'search', 'sinya'); const l = w.finishJanuary(); if (['maliang', 'masu'].some(id => s.officers[id].f === 'liu')) { met++; assert.ok(l.some(t => /양양에서/.test(t)), l.join('\n')); } } assert.ok(met >= 6 && met <= 24, `${met}/30`);
});
test('떠도는 인재를 처음 세 해 안에 넉넉히 만난다', () => { let all = 0; for (const lord of LORDS) { let n = 0; for (const seed of [21, 22, 23, 24]) { const w = make(lord, seed); playGame(w, 'normal', { years: 3 }); n += w.s.tally.found; } assert.ok(n / 4 >= 1, `${lord} ${n / 4}명`); all += n / 12; } assert.ok(all >= 2, `모두 ${all.toFixed(1)}명`); });      // 마흔 판씩 세면 유비 2.1, 조조 4.0, 손권 1.6명(새 전투에 어림을 맞추기 전에는 2.6, 4.7, 2.0명)

// ── 도움말 ──
test('성이 많아져도 도움말과 추천이 바르고 빠르다', () => {
  const w = make('cao', 2, { difficulty: 0 }), adv = w.advance.bind(w), took = [], day = []; let k = 0, big = 0;
  w.advance = d => { const a = performance.now(), l = adv(d); day.push(performance.now() - a); if (w.s.phase === 'flow' && ++k % 17 === 0) { const b = performance.now(), h = w.hints(), st = w.status(); took.push(performance.now() - b); if (w.countOf() >= 15) big++; clean(h.text); st.forEach(t => clean(t)); assert.equal(st.length, 3); w.threats(); const a = h.act; if (a?.kind === 'march') { const can = w.canMarch(a.from, a.to); assert.ok(can.ok && can.kind === 'attack' && !can.tie); assert.ok(a.officers.every(id => w.s.castles[a.from].officers.includes(id))); } if (a?.kind === 'move') assert.equal(w.canMarch(a.from, a.to).kind, 'move'); } return l; };
  playGame(w, 'normal', { years: 10, onYear: x => { if (x.s.phase !== 'january') return; const l = x.suggest(), ids = l.map(y => y.officer); assert.equal(new Set(ids).size, ids.length); assert.deepEqual(new Set(ids), new Set(castlesOf(x.s, 'cao').flatMap(c => readyIn(x.s, c)))); l.forEach(y => { if (y.text) clean(y.text); }); } });
  assert.ok(big > 5, `성 열다섯 곳 넘게 가진 날 ${big}`); const mid = v => v.sort((a, b) => a - b)[v.length >> 1]; assert.ok(mid(took) < 40, `도움말 ${mid(took).toFixed(1)}ms`);      // 한가한 컴퓨터에서 도움말과 형편을 함께 4~5ms, 다른 프로그램이 바쁘면 다섯 배까지 늘어난다. 크게 느려진 것만 잡는다
  assert.ok(mid(day) < 2, `하루 ${mid(day).toFixed(2)}ms`);
});
test('갇힌 유비에게도 동맹을 치라고는 권하지 않고, 이웃이 모두 동맹이면 그렇다고 말한다', () => {
  let n = 0; for (let seed = 1; seed <= 12; seed++) { const w = still('liu', seed), s = w.s; s.quest.step = 'done'; for (const id of ['xiahoudun', 'zhangliao', 'xuhuang', 'caoren', 'xuchu']) { put(w, id, 'wan'); s.officers[id].lv = 12; } s.castles.wan.troops = 1000; const see = () => [1, 2, 3, 4, 5, 6].map(m => { s.month = m; const h = w.hints(); clean(h.text); assert.ok(!['march'].includes(h.act?.kind) || !tieOf(s, 'liu', s.castles[h.act.to].f), h.text); return h.text; }).join(' '); assert.doesNotMatch(see(), /이웃한 땅은 모두 동맹/); own(w, 'wan', 'biao'); if (/이웃한 땅은 모두 동맹의 것/.test(see())) n++; } assert.equal(n, 12);
});
// 도움말을 한 번도 따르지 않는 사람 앞에서도: 할 일이 있으면 기다리라고만 하지 않고, 한 가지 말이 다른 할 일을 몇 달씩 가리지 않는다
test('와룡 선생을 기다리는 동안에도, 따르지 않는 사람에게도, 할 만한 다른 일을 돌아가며 말한다', () => {
  const real = h => !!h.act && h.act.kind !== 'wait', plain = h => h.text.replace(/\d+/g, ''), all = w => { const r = [], it = ideas(w); for (;;) { const x = it.next(); if (x.value) r.push(x.value); if (x.done) return r; } };
  for (const [lord, seed] of [['liu', 1], ['liu', 2], ['liu', 3], ['sun', 1]]) {
    const w = make(lord, seed, { difficulty: 0 }), s = w.s, adv = w.advance.bind(w); let days = 0, acts = 0, run = 0, last = '', long = 0; if (lord === 'liu') assert.equal(s.quest.step, 'letter');
    const look = () => { const h = w.hints(), l = all(w).filter(real), more = l.some(x => plain(x) !== plain(h)); clean(h.text); if (l.length) assert.ok(real(h), `${s.day}일째: 할 일이 있는데 “${h.text}”`); if (s.day <= 200) { days++; if (real(h)) acts++; } run = plain(h) === last && more ? run + 1 : 1; last = plain(h); if (more) long = Math.max(long, run); };
    w.advance = d => { const r = []; for (let k = 0; k < d && s.phase === 'flow' && !r.some(e => e.stop); k++) { r.push(...adv(1)); if (s.phase === 'flow') look(); } return r; };
    playGame(w, 'passive', { years: 1 }); if (lord === 'liu') assert.ok(acts >= days / 2, `${days}일 가운데 ${acts}일`); assert.ok(long <= 2 * T.HINT_TURN, `같은 말이 ${long}일 이어짐`);
  }
  // 정말 할 일이 없을 때는 와룡 선생의 이야기를 넉 달에 한 달쯤만, 들은 만큼만 말한다
  const w = still('liu', 5), s = w.s; for (const c of Object.values(s.castles)) c.troops = c.f === 'liu' ? 60 : 2600; let told = 0; for (let k = 0; k < 330 && s.phase === 'flow'; k++) { w.advance(1); if (s.phase !== 'flow') break; const h = w.hints(); if (/와룡|서서/.test(h.text)) { told++; assert.equal(h.act.kind, 'wait'); assert.doesNotMatch(h.text, /양양|다섯/, '아직 듣지 못한 조건'); } } assert.ok(told > 0 && told <= 130, `${told}일`);
  s.quest.told = 2; s.day = 120; s.month = 4; assert.match(clean(w.hints().text), /양양을 얻고 성이 다섯 곳/); s.month = 5; assert.doesNotMatch(w.hints().text, /와룡/);
});

// ── 여러 성을 지나는 길 ──
// 손권의 땅에서 재운 천하: 회계에서 오군, 건업을 지나 합비로 간다
const east = () => { const w = still('sun', 3), s = w.s; for (const c of ['hoegye', 'ogun', 'geoneop', 'sisang']) s.castles[c].troops = 400; return { w, s, from: 'hoegye', two: readyIn(s, 'hoegye').slice(0, 2) }; };
test('지도의 어느 성이든 보낼 수 있다. 우리 성은 지나가고, 길에 남의 성이 있으면 그 성을 먼저 얻어야 한다', () => {
  const { w, s, from, two } = east(), r = w.routeTo({ from, to: 'hapbi' }); assert.ok(r.ok, r.why); assert.deepEqual([r.path, r.kind, r.stop], [['hoegye', 'ogun', 'geoneop', 'hapbi'], 'attack', null]); assert.equal(r.days, r.legs.reduce((a, b) => a + b, 0)); assert.equal(r.roads.length, 3);
  const far = w.routeTo({ from, to: 'heochang' }); assert.ok(far.ok); assert.equal(far.stop, 'hapbi', '허창으로 가려면 합비를 먼저 얻어야 한다'); assert.equal(far.path.at(-1), 'hapbi'); assert.equal(far.full.path.at(-1), 'heochang'); assert.ok(far.full.days > far.days);
  const own_ = w.routeTo({ from, to: 'geoneop' }); assert.deepEqual([own_.kind, own_.path], ['move', ['hoegye', 'ogun', 'geoneop']]); for (const c of CASTLES) if (c.id !== from) assert.ok(w.routeTo({ from, to: c.id }).ok, c.id); assert.equal(w.routeTo({ from, to: from }).ok, false);
  // 떠난 군대는 우리 성에서 멈추지 않고 지나가 적의 성에 닿는다
  const go = w.march({ from, to: 'hapbi', officers: two, men: { [two[0]]: 50, [two[1]]: 40 } }); assert.ok(go.ok, go.why); assert.deepEqual([go.path, go.dayEnd], [r.path, s.day + r.days]); const a = w.army(go.army); assert.deepEqual([a.men, a.troops, goalOf(a), a.to, dayEnd(a)], [{ [two[0]]: 50, [two[1]]: 40 }, 90, 'hapbi', 'ogun', s.day + r.days]); clean(s.news.at(-1).text); assert.match(s.news.at(-1).text, /합비/);
  const seen = []; for (let k = 0; k < r.days; k++) { const l = w.advance(1), v = w.armies().find(x => x.id === go.army); if (v) { if (seen.at(-1) !== v.next) seen.push(v.next); assert.ok(v.at >= 0 && v.at <= 1 && v.mine && v.goal === 'hapbi'); assert.equal(v.days, dayEnd(a) - s.day); } if (l.some(e => e.t === 'battle')) break; assert.ok(!l.some(e => e.t === 'arrive'), '지나가는 성에서는 멈추지 않는다'); }
  assert.deepEqual(seen, ['ogun', 'geoneop', 'hapbi']); assert.equal(s.phase, 'battle'); assert.deepEqual([s.pending.kind, s.pending.castle], ['siege', 'hapbi']); assert.equal(s.castles.ogun.troops > 0, true);
});
test('가는 길에 목적지를 바꿀 수 있다. 되돌아가는 편이 가까우면 돌아선다', () => {
  const { w, s, from, two } = east(), id = w.march({ from, to: 'hapbi', officers: two, men: { [two[0]]: 50, [two[1]]: 40 } }).army, a = w.army(id); for (let k = 0; k < 5; k++) w.advance(1);
  const same = w.routeTo({ army: id, to: 'hapbi' }); assert.equal(same.ok, false); clean(same.why); const home = w.routeTo({ army: id, to: 'hoegye' }); assert.ok(home.ok); assert.deepEqual([home.back, home.days, home.kind], [true, 5, 'move']);
  const on = w.routeTo({ army: id, to: 'habi' }); assert.deepEqual([on.ok, on.back, on.path, on.kind], [true, false, ['hoegye', 'ogun', 'geoneop', 'habi'], 'attack']); const r = w.retarget(id, 'habi'); assert.ok(r.ok); assert.deepEqual([goalOf(a), a.kind, a.day0], ['habi', 'attack', s.day - 5], '걷던 길은 그대로다'); clean(s.news.at(-1).text);
  const back = w.retarget(id, 'hoegye'); assert.ok(back.ok); assert.deepEqual([a.from, a.to, a.kind, a.day1 - s.day], ['ogun', 'hoegye', 'move', 5]); for (let k = 0; k < 5; k++) w.advance(1); assert.equal(s.officers[two[0]].at, 'hoegye'); assert.ok(!w.army(id));
});
test('여러 성을 지나는 군대도 어느 길에서나 적과 마주치면 싸운다', () => {
  const { w, s, from, two } = east(), id = w.march({ from, to: 'hapbi', officers: two, men: { [two[0]]: 55, [two[1]]: 55 } }).army, a = w.army(id), foes = readyIn(s, 'hapbi').slice(0, 2); s.castles.hapbi.troops = 400; const last = roadOf('geoneop', 'hapbi'), lead = dayEnd(a) - last.days - s.day;
  for (let k = 0; k < lead - 4; k++) assert.ok(!w.advance(1).some(e => e.t === 'battle')); assert.equal(a.to, 'geoneop'); const b = send(w, { f: 'cao', from: 'hapbi', to: 'geoneop', officers: foes, troops: 110, kind: 'attack' }); let ev = null; for (let k = 0; k < 40 && !ev; k++) ev = w.advance(1).find(e => e.t === 'battle'); assert.ok(ev); assert.deepEqual([ev.kind, ev.road], ['field', last.road]); assert.ok(ev.armies.includes(id) && ev.armies.includes(b.id));
});
test('지나던 길이 끊기면 우리 땅으로 돌아가는 길을 찾고, 그런 길이 없으면 마지막 우리 성에 머무르고 알려 준다. 목적지가 이미 우리 성이 됐으면 들어간다', () => {
  const run = then => { const { w, s, from, two } = east(), id = w.march({ from, to: 'hapbi', officers: two, men: { [two[0]]: 50, [two[1]]: 40 } }).army; then(w, s); let e = null; for (let k = 0; k < 80 && !e; k++) e = w.advance(1).find(x => ['arrive', 'battle', 'take'].includes(x.t)); return { w, s, id, e, two }; };
  const round = run((w, s) => { own(w, 'geoneop', 'cao'); for (let k = 0; k < 16; k++) w.advance(1); }), a = round.w.army(round.id); assert.equal(round.e, undefined, '도중에 멈추지 않는다'); assert.deepEqual(a.path.slice(a.leg), ['sisang', 'hapbi'], '건업을 잃었으면 시상으로 돌아서 간다');
  const cut = run((w, s) => { own(w, 'geoneop', 'cao'); own(w, 'sisang', 'cao'); for (const id of s.castles.ogun.officers.slice(3)) put(w, id, 'hoegye'); }); assert.equal(cut.e.t, 'arrive'); assert.equal(cut.e.halt, true); assert.equal(cut.e.stop, true); assert.equal(cut.e.castle, 'ogun'); clean(cut.e.text); assert.equal(cut.s.officers[cut.two[0]].at, 'ogun');
  const ours = run((w, s) => { own(w, 'hapbi', 'sun'); }); assert.equal(ours.e.t, 'arrive'); assert.equal(ours.e.castle, 'hapbi'); assert.ok(!ours.e.halt);
});

// ── 난이도: 권하는 말은 쉬움에서만 ──
test('추천과 어림은 쉬움에서만 나온다. 쳐들어온다는 소식과 사실은 어느 난이도에서나 나온다', () => {
  for (const difficulty of [0, 1, 2]) {
    const w = still('liu', 5, { difficulty }), s = w.s, easy = difficulty === 0; assert.equal(w.advice(), easy); const h = w.hints(); assert.equal(!!h.text, easy); if (!easy) assert.equal(h.act, null); const five = readyIn(s, 'sinya').slice(0, 3), go = { from: 'sinya', to: 'wan', officers: five };
    assert.equal(w.suggestMarch('sinya', 'wan') !== null, easy); const v = w.marchView(go); assert.equal(v.level !== null, easy); assert.equal(!!v.text, easy); assert.equal('p' in v, easy); assert.equal(v.troops, sumMen(v.men)); assert.equal(w.castle('sinya').danger !== null, easy);
    const st = w.status(); assert.equal(st.length, 3); st.forEach(t => clean(t)); if (!easy) assert.match(st[2], /^성 1곳, 장수 \d+명, 예비병 [\d,]+명$/);
    const b = send(w, { f: 'cao', from: 'wan', to: 'sinya', officers: readyIn(s, 'wan').slice(0, 2), troops: 90, kind: 'attack' }), [x] = w.invasions(); assert.deepEqual([x.army, x.to, x.stage, x.days], [b.id, 'sinya', 'march', b.day1 - s.day]); clean(x.text); assert.match(x.text, /신야/); const ans = w.answers(w.threats()[0]); assert.equal(ans.length > 0, easy);
    b.day1 = s.day + 1; const ev = w.advance(1).find(e => e.t === 'battle'); assert.ok(ev); const set = w.battleSetup(ev); assert.equal(set.sides[0].advice !== null, easy); assert.equal(set.difficulty, difficulty); assert.ok(set.sides[0].officers.length > 0 && set.sides.every(x => x.plan?.style));
  }
});

// ── 저장: 예전(2판) 저장 ──
test('예전(2판) 저장은 레벨과 성이 그대로 이어지고, 병사는 새 한도에 맞게 줄며, 우리 장수의 무장기 포인트는 모두 새로 쓸 수 있다', () => {
  const box = JSON.parse(fs.readFileSync(new URL('./saves-v2.json', import.meta.url), 'utf8'));
  for (const map of ['wide', 'small']) {
    const old = box[map]; assert.equal(old.v, 2); const w = World.load(JSON.stringify(old)), s = w.s; assert.deepEqual([s.v, s.map, s.day, s.player, s.phase], [VERSION, map, old.day, old.player, old.phase]); assert.equal(old.v, 2, '원래 저장은 건드리지 않는다');
    for (const c of CASTLES) { const a = s.castles[c.id], b = old.castles[c.id]; assert.equal(a.f, b.f); assert.equal(a.gold, b.gold); assert.deepEqual(a.officers, b.officers); assert.ok(a.troops <= (c.big ? T.CAP_BIG : T.CAP) && a.troops <= b.troops && (a.troops > 0) === (b.troops > 0), `${c.name} ${b.troops}→${a.troops}`); }
    for (const id of rosterOf(s)) { const a = s.officers[id], b = old.officers[id]; assert.equal(a.lv, Math.min(30, Math.max(1, b.lv)), id); assert.ok(a.xp >= 0); assert.deepEqual([a.f, a.state, a.at, a.loyal], [b.f, b.state, b.at, b.loyal]); if (a.f === s.player) assert.equal(spentOf(a.arts), 0, id); else if (a.f !== 'free') assert.deepEqual(a.arts, autoArts(id, a.lv), id); }
    assert.ok(s.armies.length > 0); for (const a of s.armies) { const b = old.armies.find(x => x.id === a.id); assert.deepEqual([a.f, a.from, a.to, a.day0, a.day1, a.kind], [b.f, b.from, b.to, b.day0, b.day1, b.kind]); assert.deepEqual(a.path, [a.from, a.to]); assert.equal(a.leg, 0); assert.equal(a.troops, sumMen(a.men)); for (const id of a.officers) assert.ok(a.men[id] <= menCap(s.officers[id]), `${id} ${a.men[id]}`); assert.ok(a.troops <= b.troops); }
    assert.ok(w.spenders().length > 0, '쓸 포인트가 있다'); assert.deepEqual(World.load(w.save()).save(), w.save()); const r = playGame(w, 'normal', { years: s.day / 360 + 3 }); assert.ok(r); assert.equal(Object.keys(w.s.castles).length, map === 'wide' ? 30 : 10);
  }
});

// ── 글 ──
test('장수의 숨은 자질은 화면의 어떤 글에도 나오지 않는다', () => {
  const never = /등급|랭크|최상급|상급 장수|하급|[SABCD]급/, seen = [], look = (t, at) => { if (typeof t === 'string' && never.test(t)) seen.push(`${at}: ${t.slice(0, 80)}`); };
  for (const g of games()) for (const t of g.texts) look(t, '소식'); const walk = (v, at) => { if (typeof v === 'string') look(v, at); else if (v && typeof v === 'object') for (const k in v) walk(v[k], `${at}.${k}`); }; for (const k of Object.keys(TALKS)) if (typeof TALKS[k] === 'object') walk(TALKS[k], k); walk(SKILLS, 'SKILLS');
  // 화면 파일의 글(따옴표 안)도 본다. 주석은 뺀다
  const dir = new URL('../src/', import.meta.url); for (const sub of ['ui/', 'game/', 'world/']) for (const f of fs.readdirSync(new URL(sub, dir)).filter(x => x.endsWith('.js'))) for (const m of fs.readFileSync(new URL(sub + f, dir), 'utf8').replace(/^\s*\/\/.*$/gm, '').matchAll(/'[^'\n]*'|`[^`]*`/g)) look(m[0], sub + f);
  assert.deepEqual(seen, []); const w = make('liu', 1); for (const id of rosterOf(w.s)) { const v = JSON.stringify(w.officer(id)); assert.doesNotMatch(v, /rank|grade|tier|등급/i, id); }
});
test('모든 장수에게 제 말과 성격이 있고, 상황마다 할 말이 있다', () => {
  const none = OFFICERS.filter(o => !TALKS.LINES[o.id]).map(o => o.name); assert.deepEqual(none, [], '말이 없는 장수'); assert.deepEqual(OFFICERS.filter(o => !TALKS.TALK.by[TALKS.TEMPER[o.id]]).map(o => o.name), [], '성격이 없는 장수');
  for (const [id, l] of Object.entries(TALKS.LINES)) { assert.ok(OFFICER[id], id); for (const k of ['epithet', 'bio', 'enter', 'lose', 'caught', 'captured', 'join', 'refuse', 'freed', 'favor', 'grudge', 'jail', 'jailed', 'last', 'home', 'start', 'win', 'hurt', 'chase', 'wait', 'taken']) for (const t of [l[k]].flat()) clean(t, `${id}.${k}`); for (const k of OFFICER[id].skills) for (let n = 0; n < 4; n++) clean(TALKS.shoutOf(id, k, n), `${id} ${k}`); }
  for (const [k, v] of Object.entries(TALKS.PAIR)) { assert.equal(v.length, 2, k); v.forEach(t => clean(t, k)); for (const id of k.split('|')) assert.ok(OFFICER[id] || (id[0] === '@' && (FACTIONS[id.slice(1)] || id === '@free')), k); } for (const [id, v] of Object.entries(TALKS.SHOUT)) for (const k of Object.keys(v)) assert.ok(SKILLS[k] && OFFICER[id].skills.includes(k), `${id} ${k}`);
});
test('식구 사이를 제대로 부른다', () => { useWorld('wide'); assert.equal(relation('machao', 'mateng'), '아버지'); assert.equal(relation('caocao', 'caopi'), '아들'); assert.equal(relation('zhugeliang', 'huangyueying'), '아내'); assert.equal(relation('liubei', 'guanyu'), '의형제'); assert.equal(relation('wenpin', 'liubiao'), '주군'); for (const [a, v] of Object.entries(TALKS.KIN)) for (const [b, t] of Object.entries(v)) { assert.ok(OFFICER[a] && OFFICER[b], `${a} ${b}`); clean(t); } });
test('도움말마다 이름과 글이 있고 어느 쪽에든 실려 있다. 키를 바꾼 사람에게는 지금 키로 읽어 준다', () => {
  const H = TALKS.HELP, flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (['name', 'pages'].includes(k) ? [] : typeof v === 'string' ? [p + k] : flat(v, p + k + '.'))), keys = flat(H), shown = H.pages.flatMap(p => p.keys); assert.deepEqual([...shown].sort(), [...keys].sort()); assert.equal(new Set(shown).size, shown.length);
  for (const k of keys) { const h = TALKS.helpOf(k); clean(h.name, k); assert.match(h.text, /요\.$/, k); assert.ok(h.text.length <= 110, `${k} ${h.text.length}자`); assert.doesNotMatch(h.text, /W A S D|게이지|—|–/, k); }
  assert.match(TALKS.helpOf('vigor').text, /한 달에 20%.*60%/); assert.match(TALKS.helpOf('troop.bow').text, /멀리.*붙으면 약해요/); assert.match(TALKS.helpOf('terrain.ford').text, /걸어서 건널 수/);
  const as = (k, map) => TALKS.withKeys(TALKS.helpOf(k).text, map, c => c.replace(/^Key/, '')); assert.equal(TALKS.withKeys(TALKS.helpOf('dash').text), TALKS.helpOf('dash').text); assert.match(as('dash', { dash: 'KeyF', auto: 'KeyD' }), /^F 키를/); assert.match(as('self', { dash: 'KeyF', auto: 'KeyD' }), /D 키를/); assert.match(as('skill', { skill1: 'KeyU', skill4: 'KeyP' }), /U W E P 키에/); assert.match(as('slow', { slow: 'KeyG' }), /^G 키를/);
});
test('다친 병사, 돌아오는 병사, 구호, 예비 병사 같은 말은 어디에도 없다', () => {
  const bad = /부상|다친 (?:병사|사람|이들|이를|이에게|장수)|구호|예비 병사|(?:병사|병사들)[^.]{0,12}(?:돌아왔|회복)|회복/, seen = [], walk = (v, at) => { if (typeof v === 'string') { if (bad.test(v)) seen.push(`${at}: ${v}`); } else if (v && typeof v === 'object') for (const k in v) walk(v[k], `${at}.${k}`); };
  for (const k of ['LINES', 'PAIR', 'TALK', 'SHOUT', 'STORY', 'HELP', 'KIN']) walk(TALKS[k], k); walk(SKILLS, 'SKILLS'); walk(TACTICS, 'TACTICS'); for (const g of games()) for (const t of g.texts) walk(t, '소식'); assert.deepEqual(seen, []); assert.equal(TACTICS.guho, undefined);
});
test('이야기 글이 새 천하에 맞는다', () => {
  for (const f of LORDS) { assert.match(clean(TALKS.STORY.opening[f]), /207년 1월/); assert.match(clean(TALKS.STORY.union[f]), /천하의 모든 성/); clean(TALKS.STORY.defeat[f]); } for (let y = 200; y < 240; y++) clean(TALKS.januaryOf(y)); for (const [kind, first] of [['small', 208], ['wide', 207]]) { useWorld(kind); assert.equal(TALKS.januaryOf(first), TALKS.STORY.january[0], `${kind}의 첫 1월`); }
  const all = JSON.stringify([TALKS.STORY, TALKS.HELP]); assert.doesNotMatch(all, /성 열 곳에|세 세력|천하가 셋|208년/); for (const k of ['tie', 'visit']) { clean(TALKS.helpOf(k).name); clean(TALKS.helpOf(k).text); }
});
