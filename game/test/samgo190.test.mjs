// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 190년 판의 자료(성, 길, 군주, 장수)와 삼고초려 시험. 자료를 고치거나 더했으면 맨 위의 시험만 돌려도 된다(1초 안쪽). 빠지거나 어긋난 것을 모두 적어 준다: node --test --test-name-pattern=자료 test/samgo190.test.mjs
// 삼고초려: 이야기의 차례와 대본은 207년과 같으므로(wide.test.mjs) 여기서는 다른 것만 본다: 198년까지 잠들어 있고, 서서가 남의 장수일 수 있고, 천하의 형편이 판마다 다르다
// 실행: node --test game/test/samgo190.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { World, T } from '../src/world/world.js';
import { useWorld } from '../src/data/world.js';
import { castlesOf, countOf } from '../src/world/map.js';
import { sealed, SCRIPTS } from '../src/world/quest.js';
import { dayFor } from '../src/world/start190.js';
import { joinForce } from '../src/world/captives.js';
import { forget } from '../src/world/pact.js';
import * as D from '../src/data/world190.js';
import * as M from '../src/data/officers190.js';
import { OFFICERS } from '../src/data/officers.js';
import { KIT_OF } from '../src/data/kits.js';

const DAY = dayFor('zhugeliang'), JING = ['yangyang', 'gangneung', 'gangha', 'jangsa', 'sinya'];
const still = (lord = 'liu', seed = 1, difficulty = 0) => { const w = World.create({ map: 'y190', lord, seed, difficulty }); w.s.ai = {}; w.finishJanuary(); return w; };
const pass = (w, ok = () => false, max = DAY + 900) => { for (let k = 0; k < max; k++) { const e = w.advance(1).find(ok); if (w.s.phase === 'january') { w.applySuggest(); w.finishJanuary(); } if (e) return e; } return null; };
const till = (w, day) => { while (w.s.day < day) { w.advance(1); if (w.s.phase === 'january') { w.applySuggest(); w.finishJanuary(); } } return w; };
// 성 하나를 f의 땅으로. 있던 사람들은 떠돌이가 된다
const own = (w, id, f) => { const s = w.s, c = s.castles[id]; for (const x of [...c.officers, ...(c.guests || [])]) if (s.officers[x].f !== f) Object.assign(s.officers[x], { f: 'free', state: 'free', at: null }); c.officers = c.officers.filter(x => s.officers[x].f === f); c.guests = []; c.f = f; };
const line = (l, where) => { assert.match(l.text, /[가-힣]/, where); assert.doesNotMatch(l.text, /[A-Za-z]|—|–|undefined|[을를은는이가와과]\/|  /, `${where} ${l.text}`); assert.ok(l.text.length <= 80, l.text); };

test('자료: 성과 길이 이어지고, 장수는 저마다 한 자리에 있고, 새 장수에게 빠진 것이 없고, 이웃한 군주의 색이 다르다', () => {
  useWorld('y190'); const bad = [], ok = (c, t) => { if (!c) bad.push(t); return c; }, C = D.CASTLES190, R = D.ROADS190, F = D.FACTIONS190, at = Object.fromEntries(C.map(c => [c.id, c])), near = Object.fromEntries(C.map(c => [c.id, []]));
  // 성과 길. 지도에서 위도 1도에 가까운 거리(.94)보다 붙으면 이름표가 겹친다
  const xy = c => [(c.ll[0] - 111.7) * .84, 32.85 - c.ll[1]], lie = z => z.length === 5 && z[0] === 'plain' && z[4] === 'plain' && z.every(x => /^(plain|ford|forest|bridge|hill:[ab])$/.test(x)); ok(new Set([...C, ...D.GATES190].flatMap(c => [c.id, c.name])).size === 2 * (C.length + D.GATES190.length), '성이나 관문의 이름이 겹침');
  for (const r of R) if (ok(at[r.a] && at[r.b], `모르는 성으로 가는 길 ${r.name}`)) { near[r.a].push(r.b); near[r.b].push(r.a); ok(r.days >= 12 && r.days <= 45 && lie(r.zones), `${r.name}: 날수나 구역`); if (r.gate) { const g = D.GATES190.find(x => x.id === r.gate); ok(g && g.arms[r.a]?.days + g.arms[r.b]?.days === r.days && lie(g.arms[r.a].zones) && lie(g.arms[r.b].zones), `${r.name}: 관문의 두 토막이 길과 다름`); } }
  const seen = new Set(['nakyang']), q = [...seen]; while (q.length) for (const n of near[q.pop()]) if (!seen.has(n)) { seen.add(n); q.push(n); }
  for (const c of C) { ok(seen.has(c.id), `${c.name}: 길이 끊김`); ok(near[c.id].length >= 2 && near[c.id].length <= 5, `${c.name}: 길 ${near[c.id].length}개`); ok(c.f === null ? c.troops >= 40 && c.troops <= 90 : F[c.f], `${c.name}: 주인이나 지키는 사람`); ok(c.big === c.pop >= 3e5, `${c.name}: big과 pop`); for (const x of C) if (x.id < c.id) ok(Math.hypot(xy(c)[0] - xy(x)[0], xy(c)[1] - xy(x)[1]) >= .94, `${c.name}, ${x.name}: 너무 가까움`); }
  // 장수의 자리
  const ids = new Set(OFFICERS.map(o => o.id)), seat = {}; for (const [f, c, year, l] of M.SEATS190) for (const id of l.split(' ')) { ok(!seat[id], `${id}: 자리가 둘`); seat[id] = { f, c, year }; ok(ids.has(id) && at[c] && year >= 190 && (f === 'free' || (at[c].f === f && year === 190)), `${id}: 모르는 장수, 남의 성, 또는 맞지 않는 해`); }
  for (const o of OFFICERS) ok(seat[o.id], `${o.name}: SEATS190에 없음`); for (const c of C) if (c.f) ok(Object.values(seat).some(x => x.c === c.id && x.f === c.f), `${c.name}: 섬기는 장수가 없음`);
  for (const [f, v] of Object.entries(F)) ok(seat[v.lord]?.f === f && v.flag.length === 1 && v.motto && v.desc, `${v.name}: 군주의 자리나 빠진 칸`); for (const [id, l] of Object.entries(M.KIN190)) ok(seat[id]?.f === 'free' && l.every(x => seat[x]), `${id}: 찾아갈 식구`);
  for (const [a, l] of Object.entries(M.FRIENDS190)) for (const b of [a, ...l]) ok(ids.has(b), `FRIENDS190: ${b}`); for (const m of M.MARKS190) ok(ids.has(m.who) && ids.has(m.to), `MARKS190: ${m.who} ${m.to}`); for (const [k, x] of Object.entries(M.ITEMS190)) ok(x.at ? seat[x.at] && seat[x.at].f !== 'free' : at[x.find], `ITEMS190: ${k}`);
  // 새 장수에게 있어야 하는 것: 갈래, 절개, 성씨, 그림, 움직이는 몸, 지도의 말 탄 모습
  const has = f => fs.existsSync(new URL('../assets/' + f, import.meta.url)), look = JSON.parse(fs.readFileSync(new URL('../assets/body/look.json', import.meta.url), 'utf8')).officers;
  for (const [id, name, , f, c] of M.MEN190) { ok(M.KIN190[id] || (seat[id]?.f === f && seat[id].c === c), `${name}: 줄과 SEATS190의 자리가 다름`); for (const [what, there] of Object.entries({ KIT190: KIT_OF[id], VIRTUE190: M.VIRTUE190[id], HAN190: M.HAN190[id], 'look.json': look[id], 초상: ['', 'm/', 's/'].every(d => has(`portraits/${d}${id}.webp`)), '지도의 말 탄 모습': has(`world/march/o-${id}.webp`) })) ok(there, `${name}: ${what}이 없음`); }
  // 이웃한 군주의 색: CIE Lab에서 30보다 떨어져야 한눈에 가려진다
  const lab = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)), k = t => (t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), y = k(.2126 * r + .7152 * g + .0722 * b); return [116 * y - 16, 500 * (k((.4124 * r + .3576 * g + .1805 * b) / .95047) - y), 200 * (y - k((.0193 * r + .1192 * g + .9505 * b) / 1.08883))]; }, own = c => (at[c].f ? F[at[c].f] : D.NOBODY);
  for (const r of R) { const a = own(r.a), b = own(r.b); if (a !== b) { const p = lab(a.color), o = lab(b.color), d = Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]); ok(d >= 30, `${a.name}과 ${b.name}의 색이 비슷함(${d.toFixed(0)})`); } }
  assert.deepEqual([...new Set(bad)], []);
});
test('제갈량이 세상에 나오는 198년까지는 소문도 없고, 그날이 되면 와룡의 소문이 들린다', () => {
  const w = still(), s = w.s; assert.equal(DAY, 2880); assert.equal(s.quest.step, 'letter'); for (const c of JING) own(w, c, 'liu'); assert.ok(countOf(s, 'liu') >= T.DRAGON_CASTLES); const heard = []; let day = -1;
  while (s.day < DAY - 1) { for (const e of w.advance(1)) if (/와룡|융중|제갈/.test(e.text || '') || e.t === 'letter') heard.push(e.text); if (s.phase === 'january') { w.applySuggest(); w.finishJanuary(); } assert.equal(w.quest(), null); }
  assert.deepEqual(heard, []); assert.ok(sealed(s, 'zhugeliang') && sealed(s, 'huangyueying')); assert.equal(s.quest.told, undefined); const x = s.officers.xushu; if (x.f !== 'liu') { Object.assign(x, { state: 'hidden', f: 'free', at: null }); }
  const e = pass(w, e => { if (e.t === 'rumor' && /와룡/.test(e.text)) { day = s.day; return true; } return e.t === 'letter'; }, 5); assert.ok(e, '소문이나 편지가 온다'); assert.ok(s.day <= DAY + 1 && s.year === 198, `${s.year} ${day}`);
});
test('성 다섯 곳과 양양과 서서가 갖추어지면 편지가 오고, 세 번 찾아가면 함께한다. 말은 그때의 천하를 따른다', () => {
  const w = till(still('liu', 2), DAY + 10), s = w.s; for (const c of JING) own(w, c, 'liu'); if (s.officers.xushu.f !== 'liu') { for (const c of Object.values(s.castles)) for (const k of ['officers', 'jailed', 'guests']) c[k] = (c[k] || []).filter(x => x !== 'xushu'); s.officers.xushu.held = null; joinForce(w, 'xushu', 'liu', 'sinya', 90, true); }
  const e = pass(w, e => e.t === 'letter', 3); assert.ok(e); assert.equal(e.key, 'samgo0'); e.lines.forEach(l => line(l, '편지')); assert.ok(w.quest().can !== undefined); const seen = [];
  for (let k = 0; k < 3; k++) { let q = w.quest(); for (let n = 0; n < 400 && !q.can; n++) { pass(w, () => false, 1); q = w.quest(); } assert.ok(q.can, q.why); const r = w.visit(); assert.ok(r.ok, r.why); r.scene.lines.forEach(l => line(l, r.scene.key)); seen.push(r.scene); }
  const said = k => seen[k].lines.filter(l => l.who === 'liubei' || l.who === 'zhugeliang').map(l => l.text).join(' '); assert.match(said(0), /황실의 후손/); assert.doesNotMatch(said(0), /좌장군|황숙/); assert.doesNotMatch(said(2), /손권/); assert.equal(s.officers.zhugeliang.f, 'liu'); assert.ok(pass(w, x => x.t === 'letter' && x.from === 'huangyueying', 120)); assert.equal(s.quest.step, 'done');
});
test('세 번째 방문에서 말하는 두 군주는 그때 살아 있는 이들이다. 우리가 가장 세면 다른 말을 한다', () => {
  const w = still('liu', 3), s = w.s, say = () => SCRIPTS.third(s).lines.filter(l => l.who === 'zhugeliang')[1].text; assert.match(say(), /군사가 많으니 아직 다투지 마십시오\. .+ 벗으로 두십시오\./); line({ text: say() }, '셋째'); assert.doesNotMatch(say(), /손권|유비/);
  for (const [f] of Object.entries(s.faith)) if (f !== 'liu') for (const id of castlesOf(s, f)) own(w, id, 'liu'); assert.equal(say(), '천하는 아직 흩어져 있습니다. 서두르지 말고 뿌리부터 내리십시오.');
});
test('다른 군주로 하면: 유비가 형주에 있으면 그에게 가고, 유비가 사라졌거나 다섯 해를 기다려도 오지 않으면 융중에 남는다', () => {
  const a = still('cao', 4); own(a, 'sinya', 'liu'); const e = pass(a, x => x.t === 'rumor' && x.id === 'zhugeliang'); assert.ok(e); assert.equal(a.s.day, DAY + T.WAIT_SPRING); line(e, '소문'); assert.equal(a.s.officers.zhugeliang.f, 'liu');
  const b = still('cao', 5); for (const c of castlesOf(b.s, 'liu')) own(b, c, 'cao'); forget(b.s, 'liu'); till(b, DAY + T.WAIT_SPRING - 1); assert.equal(b.s.quest.step, 'wait'); till(b, DAY + T.WAIT_SPRING); assert.equal(b.s.quest.step, 'loose'); assert.equal(sealed(b.s, 'zhugeliang', 'yangyang'), false); assert.equal(sealed(b.s, 'zhugeliang', 'sinya'), true);
  const c = still('cao', 6); for (const x of ['sinya', ...JING, 'muryeong', 'gyeyang']) if (c.s.castles[x].f === 'liu') own(c, x, null); assert.ok(countOf(c.s, 'liu')); till(c, DAY + T.WAIT_SPRING + T.WAIT_LAST - 1); assert.equal(c.s.quest.step, 'wait'); till(c, DAY + T.WAIT_SPRING + T.WAIT_LAST); assert.equal(c.s.quest.step, 'loose');
});
test('예전 저장(작은 천하)에는 이야기가 없고, 저장하고 다시 읽어도 그대로다', () => {
  const w = World.create({ map: 'small', lord: 'liu', seed: 4 }); assert.equal(w.s.quest, null); assert.equal(sealed(w.s, 'xushu'), false); const v = till(still('liu', 7), DAY + 3), x = World.load(JSON.stringify(v.save())); assert.deepEqual(x.s.quest, v.s.quest); assert.equal(v.s.quest.told, 1); useWorld('wide');
});
