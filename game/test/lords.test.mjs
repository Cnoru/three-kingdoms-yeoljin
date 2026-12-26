// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 컴퓨터 군주의 머리(ai.js) 시험. 앞은 한 장면씩, 뒤는 여러 판을 지켜보며 센다.
// 실행: node --test game/test/lords.test.mjs
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world/world.js';
import { TOWNS, castlesOf, goalOf, raids, against, headOf, dayEnd, isGate } from '../src/world/map.js';
import { setVigor } from '../src/world/people.js';
import { siegeOdds, garrison } from '../src/world/judge.js';
import { send, readyIn } from '../src/world/march.js';
import { useWorld } from '../src/data/world.js';
import { seats } from '../src/world/small.js';
import { playGame } from '../src/world/autoplay.js';

beforeEach(() => useWorld('small'));
const asleep = () => ({ next: 1e9, plan: null, aim: null, seen: [] }), put = (w, id, castle, f) => { const o = w.s.officers[id]; for (const c of Object.values(w.s.castles)) { c.officers = c.officers.filter(x => x !== id); c.jailed = c.jailed.filter(x => x !== id); } if (f) o.f = f; o.state = 'ok'; o.at = castle; o.army = null; o.held = null; o.marks = []; w.s.castles[castle].officers.push(id); };
// 작은 천하의 조조만 깨어 있다. lots = { 성: { ids, men } }로 정한 장수 말고는 모두 rest에 있다
const scene = (difficulty, lots, more = {}, rest = 'jangan') => {
  const w = World.create({ map: 'small', lord: 'liu', seed: 3, difficulty }), s = w.s; s.ai = {}; w.finishJanuary(); s.armies = []; for (const x of seats()) if (s.officers[x.id].state === 'march') put(w, x.id, x.at);
  for (const c of castlesOf(s, 'cao')) for (const id of [...s.castles[c].officers]) put(w, id, rest); for (const [c, x] of Object.entries(lots)) { for (const id of x.ids) put(w, id, c); s.castles[c].troops = x.men; } s.ai = { cao: { ...asleep(), ...more } }; return w;
};
// f의 군대가 from에서 to로 떠난다. 닿기 전날까지 흐른다 → { w, 그동안의 알림, 군대 }
const march = (w, officers, troops, to = 'heochang', from = 'gangneung', f = 'liu') => { w.s.castles[from].troops = 2000; for (const id of officers) put(w, id, from); const a = send(w, { f, from, to, officers, troops, kind: 'attack' }), out = []; while (w.s.day < dayEnd(a) - 1 && w.s.armies.includes(a)) out.push(...w.advance(1)); return { w, s: w.s, out, a }; };
const FIVE = ['guanyu', 'zhangfei', 'zhaoyun', 'machao', 'huangzhong'];

const EAST = ['taishici', 'ganning', 'lvmeng', 'zhoutai', 'huanggai'], tired = (w, ids) => { for (const id of ids) setVigor(w.s, id, 0); return w; }, news = s => s.news.map(n => n.text).join(' / ');
test('막을 가망이 없는 성에서는 아까운 장수를 살리러 물러난다. 쉬움에서는 끝까지 지킨다', () => {
  const run = lv => march(tired(scene(lv, { habi: { ids: ['xuhuang', 'xuchu'], men: 60 }, heochang: { ids: ['yujin'], men: 100 } }), ['xuhuang', 'xuchu']), EAST, 600, 'habi', 'geoneop', 'sun'), easy = run(0);
  for (const { w, s, out } of [run(2), run(1)]) {
    assert.deepEqual(readyIn(s, 'habi'), []); assert.ok(['xuhuang', 'xuchu'].every(id => s.officers[id].at === 'heochang' || s.officers[id].state === 'march')); assert.ok(!out.some(e => e.t === 'calm'), '플레이어의 군대 앞에서가 아니면 물러난 일을 따로 알리지 않는다');
    while (s.castles.habi.f === 'cao') w.advance(1); assert.match(news(s), /조조군이 비우고 물러난 하비를 손권군이 차지함/); assert.doesNotMatch(news(s), /비어 있던 하비/); assert.equal(s.castles.habi.quit, undefined, '새 주인이 들어오면 잊는다');
  }
  assert.deepEqual(readyIn(easy.s, 'habi').sort(), ['xuchu', 'xuhuang']);
});
test('정말로 비어 있던 성은 비어 있었다고 전한다', () => {
  const { w, s } = march(scene(2, { heochang: { ids: ['yujin'], men: 100 } }, {}, 'heochang'), EAST, 600, 'habi', 'geoneop', 'sun'); s.ai = {}; while (s.castles.habi.f === 'cao') { s.castles.habi.officers = []; w.advance(1); } assert.match(news(s), /손권군이 비어 있던 하비를 차지함/);
});
test('플레이어 앞에서는 처음부터 제 성이던 곳과 큰 성을 내주지 않는다. 빼앗은 작은 성에서는 아까운 사람이 여럿이면 물러난다', () => {
  const own = march(tired(scene(2, { heochang: { ids: ['xuhuang', 'xuchu', 'zhanghe', 'dianwei'], men: 60 }, nakyang: { ids: ['yujin'], men: 100 } }), ['xuhuang', 'xuchu', 'zhanghe', 'dianwei']), FIVE, 900);
  assert.deepEqual(readyIn(own.s, 'heochang').sort(), ['dianwei', 'xuchu', 'xuhuang', 'zhanghe']); assert.ok(!own.out.some(e => e.t === 'calm'));
  const take = ids => { const w = scene(2, { jangan: { ids: ['yujin'], men: 100 } }, {}, 'nakyang'); w.s.castles.hanjung.f = 'cao'; for (const id of [...w.s.castles.hanjung.officers]) put(w, id, 'seongdo'); for (const id of ids) put(w, id, 'hanjung'); w.s.castles.hanjung.troops = 60; return march(tired(w, ids), FIVE, 900, 'hanjung', 'seongdo'); };
  const four = take(['xuhuang', 'xuchu', 'zhanghe', 'dianwei']); assert.deepEqual(readyIn(four.s, 'hanjung'), []); assert.ok(four.out.some(e => e.t === 'calm' && /조조군이 한중을 비우고 장안으로 물러남/.test(e.text)));
  while (four.s.castles.hanjung.f === 'cao') four.w.advance(1); assert.match(news(four.s), /조조군이 비우고 물러난 한중을 싸우지 않고 얻음/);
  assert.deepEqual(readyIn(take(['caocao']).s, 'hanjung'), ['caocao'], '붙잡히지 않는 군주는 혼자라면 남아 싸운다');
});
test('이웃 성의 센 장수들이 적보다 먼저 닿아 함께 지킨다', () => {
  const near = ['caocao', 'xiahoudun', 'xuchu', 'dianwei', 'zhangliao'], who = ['guanyu', 'zhangfei', 'jianyong'], w = scene(2, { heochang: { ids: ['caoren', 'xunyu'], men: 200 }, nakyang: { ids: near, men: 900 } }), p0 = siegeOdds(w.s, who, 330, 'heochang'), { s, out, a } = march(w, who, 330), help = out.filter(e => e.t === 'help'), p1 = siegeOdds(s, who, 330, 'heochang');
  assert.ok(help.length && help.every(e => e.to === 'heochang'), out.map(e => e.text).join(' / ')); assert.ok(near.some(id => readyIn(s, 'heochang').includes(id)), readyIn(s, 'heochang').join()); assert.ok(p0 > .55 && p1 < .35, `둘이 지키면 위태롭던 성이(${p0.toFixed(2)}) 함께 지키면 버틸 만해진다(${p1.toFixed(2)})`); assert.ok(readyIn(s, 'nakyang').length >= 1, '떠난 성에도 한 사람은 남는다'); assert.ok(a.officers.length === 3);
});
test('모아도 가망이 없으면 하나씩 보내지 않는다', () => {
  const { out } = march(scene(2, { heochang: { ids: ['chengong'], men: 60 }, nakyang: { ids: ['yujin', 'guojia'], men: 150 } }), FIVE, 700); assert.equal(out.filter(e => e.t === 'help').length, 0);
});
test('흩어진 센 장수를 국경에 모아 함께 치러 간다', () => {
  const w = scene(2, { habi: { ids: ['yujin', 'caohong'], men: 250 }, heochang: { ids: ['caoren', 'xunyu'], men: 300 }, jangan: { ids: ['chengong'], men: 200 } }, { next: 0 }, 'nakyang'), s = w.s, came = new Set(); s.castles.nakyang.troops = 900; let go = null;
  for (let k = 0; k < 200 && !go && s.phase === 'flow'; k++) { w.advance(1); for (const a of s.armies) if (a.f === 'cao' && a.kind === 'move' && a.from === 'nakyang') for (const id of a.officers) came.add(id); go = s.armies.find(a => a.f === 'cao' && raids(a)); }
  assert.ok(go, '치러 나선다'); assert.ok(go.officers.length >= 3, go.officers.join()); assert.ok(go.officers.filter(id => came.has(id)).length >= 2, `불러 모은 장수가 함께 간다: ${go.officers.join()} | ${[...came].join()}`); assert.ok(readyIn(s, go.from).length >= 1, '떠난 성에도 한 사람은 남는다');
});
test('떠나기로 한 날이 되면 열흘째를 기다리지 않고 떠난다', () => {
  for (const wait of [11, 13, 18]) { const w = scene(2, { habi: { ids: ['lvbu', 'zhangliao', 'gaoshun', 'yujin'], men: 700 } }), s = w.s; for (const id of [...s.castles.geoneop.officers]) put(w, id, 'hoegye'); put(w, 'lusu', 'geoneop'); s.castles.geoneop.troops = 80; const day = s.day + wait; s.ai.cao.plan = { from: 'habi', to: 'geoneop', go: day }; while (s.day < day && !s.armies.some(raids)) w.advance(1); assert.equal(s.day, day); assert.ok(s.armies.some(a => raids(a) && a.from === 'habi' && a.day0 === day), `${wait}일`); }
});

// ── 여러 판을 지켜본다 ──
const seen = {};
// 군주들의 모든 출병과 이동을 적는다. 떠날 때 그 성에 남은 장수, 나선 수, 지키는 수, 이길 어림
function watch(map, difficulty) {
  const key = `${map}${difficulty}`; if (seen[key]) return seen[key]; useWorld(map); const R = { years: 0, raids: [], quits: 0, bare: [], plans: 0, gone: 0 };
  for (const seed of [11, 12, 13]) {
    const w = World.create({ map, lord: 'liu', seed, difficulty }), s = w.s, met = new Set(), adv = w.advance.bind(w), plans = new Map();
    w.advance = n => {
      const was = Object.fromEntries(TOWNS.map(x => [x.id, s.castles[x.id].f])), r = adv(n);
      for (const [f, A] of Object.entries(s.ai)) { const P = A.plan, q = plans.get(f); if (q && (!P || P.go !== q.go)) { if (q.far && was[q.to] !== s.player && s.castles[q.from].f === f) { R.plans++; if (s.armies.some(a => a.f === f && raids(a) && a.from === q.from && s.day - a.day0 <= 1)) R.gone++; } plans.delete(f); } if (P && !plans.has(f)) plans.set(f, { ...P, far: P.go - s.day > 11 }); }
      for (const a of s.armies) { if (met.has(a.id)) continue; met.add(a.id); if (!s.ai[a.f] || a.day0 !== s.day || a.prey || isGate(a.from) || s.castles[a.from].f !== a.f) continue; const left = readyIn(s, a.from).length, pressed = s.castles[a.from].quit === s.day || s.armies.some(x => against(s, x, a.f) && headOf(s, x) === a.from);
        if (!left) { if (pressed && a.kind === 'move') R.quits++; else if (!a.meet) R.bare.push(`${s.day}일 ${a.f} ${a.from} ${a.kind}`); } const to = goalOf(a), foe = s.castles[to].f; if (raids(a) && foe && foe !== s.player) R.raids.push({ n: a.officers.length, held: garrison(s, to).ids.length, p: siegeOdds(s, a.officers, a.men, to, [], dayEnd(a)) }); }
      return r;
    };
    R.years += playGame(w, 'normal', { years: 5 }).years;
  }
  return (seen[key] = R);
}
const MAPS = ['y190', 'wide'], per = R => R.raids.length / R.years, share = (l, f) => l.filter(f).length / Math.max(1, l.length);
test('난이도가 높을수록 군주들이 부지런하다', () => { const n = [0, 1, 2].map(d => MAPS.map(m => per(watch(m, d)))), [a, b, c] = n.map(l => l[0] + l[1]); assert.ok(a * 1.5 < b && b < c, `해마다 나선 횟수 ${n.map(l => l.map(x => x.toFixed(1)).join('+')).join(', ')}`); });
test('보통과 어려움의 군주는 뻔히 질 싸움을 걸지 않고, 한두 명으로 큰 성을 치지 않는다', () => { for (const d of [1, 2]) { const l = MAPS.flatMap(m => watch(m, d).raids); assert.ok(l.length > 60, `${l.length}번`); assert.ok(share(l, x => x.p < .4) < .08, `질 싸움 ${share(l, x => x.p < .4).toFixed(2)}`); assert.ok(share(l, x => x.n <= 2 && x.held >= 4) < .05, `한두 명 ${share(l, x => x.n <= 2 && x.held >= 4).toFixed(2)}`); } });
test('치러 가거나 옮기느라 성을 비우지 않는다. 비우는 것은 적이 올 때뿐이고, 쉬움에서는 그러지 않는다', () => { for (const map of MAPS) for (const d of [0, 1, 2]) { const R = watch(map, d); assert.deepEqual(R.bare, [], `${map} ${d}`); if (!d) assert.equal(R.quits, 0); } assert.ok(watch('y190', 2).quits > 3); });
test('장수를 불러 모은 출병은 대개 헛걸음이 되지 않는다', () => { const l = MAPS.map(m => watch(m, 2)), n = l.reduce((a, R) => a + R.plans, 0), k = l.reduce((a, R) => a + R.gone, 0); assert.ok(n > 10, `${n}번`); assert.ok(k / n > .55, `${k}/${n}`); });
