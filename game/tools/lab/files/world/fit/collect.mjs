// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 견본 싸움(fights.json)을 새로 모은다: 두 천하(190년과 207년)를 굴려 정말로 벌어진 싸움에서 고른다. 장수, 무장기, 천하의 규칙이 크게 바뀌었을 때만 다시 모은다.
//   node tools/lab/run.mjs new world/fit/collect.mjs [초=120] [일꾼=4] [처음 씨앗=1000]
// 작업실의 fights.json이 새것으로 바뀐다. 게임에 남기려면 그 파일을 tools/lab/files/world/fit/에 옮겨 둔다
//   main 맞추는 데 쓰는 것 480 · level 레벨 1 10 20 30으로 옮긴 것 240 · weary 체력을 제비로 정한 짧은 싸움 300 · place 장수의 자리(앞, 뒤)를 제비로 정한 것 240
//   human 플레이어가 낀 것(난이도) 260 · check 맞추는 데 쓰지 않고 견주기만 하는 것 160 · duo 0번 편이 부대마다 병종을 섞은 진을 짠 것(견주기만) 120 · seen0~2 난이도마다 조심스러운 플레이어가 만난 싸움을 고르지 않고 제비로 240 · odds 어림(judge.js의 FIT) 1700
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { mover } from './lib.mjs';
const here = import.meta.dirname, G = path.resolve(here, '../../dev/game'), ENG = path.join(here, 'eng-collect'), at = p => import(pathToFileURL(path.join(ENG, 'src', p)).href);
const dice = seed => { let a = (seed * 7919 + 13) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const sum = l => l.reduce((x, y) => x + y, 0), avg = l => sum(l) / Math.max(1, l.length), pickOf = (r, l) => l[Math.floor(r() * l.length)], KEEP = 40;      // KEEP 한 판에서 남기는, 컴퓨터끼리의 싸움

if (!isMainThread) {
  const { World } = await at('world/world.js'), { playGame } = await at('world/autoplay.js');
  parentPort.on('message', j => {
    if (!j) process.exit(0);
    try {
      const r = dice(j.seed), map = r() < .67 ? 'y190' : 'wide', lord = pickOf(r, map === 'y190' ? ['liu', 'cao', 'jian'] : ['liu', 'cao', 'sun']), style = pickOf(r, ['normal', 'normal', 'passive', 'aggressive']), years = pickOf(r, [6, 12, 18, 24]), difficulty = Math.floor(r() * 3), w = World.create({ map, lord, seed: j.seed, difficulty }), mine = [], other = []; let seen = 0;
      // 화면에만 쓰는 것은 버리고, 편은 모두 컴퓨터로 적어 둔다(재는 쪽이 사람의 편을 정한다)
      const add = (ev, set, human) => {
        if (set.sides.some(q => !q.officers.length)) return; let k = -1; if (!human) { seen++; if (other.length >= KEEP && (k = Math.floor(r() * seen)) >= KEEP) return; }
        const s = JSON.parse(JSON.stringify(set)); delete s.name; for (const q of s.sides) { for (const x of ['bench', 'advice', 'limit', 'total', 'rest', 'crowd', 'own', 'folks', 'formation', 'plain', 'mine']) delete q[x]; q.human = false; }
        const x = { g: j.seed, map, lord, day: w.s.day, human, ...(human && { d: difficulty, style }), kind: ev.kind, castle: ev.castle || null, ...(ev.hunt !== undefined && { hunt: ev.hunt }), n: s.n, s }; if (human) mine.push(x); else if (k >= 0) other[k] = x; else other.push(x);
      };
      globalThis.__tap = (ev, set) => add(ev, set, 0); const f = w.quickBattle.bind(w); w.quickBattle = (ev, pick, opt) => { add(ev, w.battleSetup(ev, pick), 1); return f(ev, pick, opt); };
      playGame(w, style, { years }); parentPort.postMessage({ L: [...mine, ...other], map });
    } catch (e) { parentPort.postMessage({ err: e.stack }); }
  });
  parentPort.postMessage(null);
} else {
  const [, , sec = '120', N = '4', seed0 = '1000'] = process.argv, all = [], t0 = Date.now(), { gate } = process.env.GATE ? await import(pathToFileURL(process.env.GATE).href) : { gate: async () => {} }; let k = 0, games = 0;
  fs.rmSync(ENG, { recursive: true, force: true }); fs.cpSync(path.join(G, 'src'), path.join(ENG, 'src'), { recursive: true }); fs.writeFileSync(path.join(ENG, 'package.json'), '{"type":"module"}');
  { const f = path.join(ENG, 'src/world/war.js'), t = fs.readFileSync(f, 'utf8'), a = 'const set = setupOf(w, ev); applyOf(w, ev, quickBattle(set), set);'; if (t.split(a).length !== 2) throw new Error('war.js의 begin이 바뀌었다'); fs.writeFileSync(f, t.replace(a, () => 'const set = setupOf(w, ev); globalThis.__tap?.(ev, set); applyOf(w, ev, quickBattle(set), set);')); }
  await Promise.all(Array.from({ length: +N }, () => new Promise((ok, bad) => { const W = new Worker(fileURLToPath(import.meta.url)); W.on('message', async m => { if (m?.err) console.log(m.err.slice(0, 600)); else if (m) { games++; all.push(...m.L); } await gate(); W.postMessage(Date.now() - t0 < +sec * 1000 ? { seed: +seed0 + k++ } : null); }); W.on('error', bad); W.on('exit', ok); })));
  all.sort((a, b) => a.g - b.g || a.day - b.day); const count = f => { const h = {}; for (const x of all) { const q = f(x); h[q] = (h[q] || 0) + 1; } return Object.entries(h).sort((a, b) => b[1] - a[1]).map(([q, n]) => `${q} ${(100 * n / all.length).toFixed(1)}%`).join(' '); };
  const lv = x => avg(x.s.sides.flatMap(s => s.officers).map(o => o.lv)); console.log(`판 ${games}, 싸움 ${all.length}(플레이어 ${all.filter(x => x.human).length}), ${((Date.now() - t0) / 1000).toFixed(0)}초`); console.log('천하', count(x => x.map), '| 갈래', count(x => (x.s.gate ? '관문' : x.kind === 'siege' ? '성' : x.hunt !== undefined ? '추격' : '길')), '| 나란히', count(x => x.s.per), '| 수', count(x => x.s.sides.map(s => s.officers.length).sort().join(':'))); console.log('레벨', count(x => 5 * Math.floor(lv(x) / 5))); console.log('군사기', count(x => x.s.sides[1].tactic || '없음'));
  // 고르기: 나오는 비율대로 일부, 꼭 보아야 할 것 나머지. 레벨이 고르게 섞이게 한다
  const rnd = dice(+seed0 + 7), used = new Set(), mix = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }, order = mix(all.map((_, i) => i)), tag = {
    worn: x => x.s.sides.some(s => avg(s.officers.map(o => o.hp / o.hpMax)) < .7), solo: x => x.s.per < 2, big: x => x.n === 5 && x.s.sides.every(s => s.officers.length > 3), field: x => x.kind === 'field', siege: x => x.kind === 'siege', gate: x => !!x.s.gate, hunt: x => x.hunt !== undefined, few: x => x.s.sides[0].officers.length !== x.s.sides[1].officers.length,
    lv1: x => lv(x) < 4, lv5: x => lv(x) >= 4 && lv(x) < 9, lv10: x => lv(x) >= 9 && lv(x) < 15, lv15: x => lv(x) >= 15 && lv(x) < 22, lv22: x => lv(x) >= 22, trap: x => x.s.sides.some(s => s.tactic === 'simmyeon'),
    even: x => { const [a, b] = x.s.sides.map(s => sum(s.troops.map((n, i) => (n + 30) * (s.officers[i].str + s.officers[i].lead)))), r = a / b; return r > .7 && r < 1.43; },
  };
  const choose = (n, human) => {
    const out = [], take = (f, m) => { let c = 0; for (const i of order) { if (c >= m) break; if (used.has(i) || (human && !all[i].human) || !f(all[i])) continue; used.add(i); out.push(all[i]); c++; } };
    take(x => tag.even(x) || rnd() < .4, Math.round(n * .3)); for (const [q, w] of [['lv1', .12], ['lv5', .08], ['lv10', .1], ['lv15', .1], ['lv22', .1], ['big', .05], ['solo', .04], ['field', .04], ['worn', .03], ['trap', .04]]) take(x => tag[q](x) && (tag.even(x) || rnd() < .25), Math.round(n * w)); take(x => tag.even(x) || rnd() < .4, n - out.length);
    return mix(out).map(x => ({ ...x, tags: Object.keys(tag).filter(q => tag[q](x)) }));
  };
  const { menAt } = await at('data/growth.js'), move = await mover(at), main = choose(480), check = choose(160), human = choose(260, true), more = choose(360);
  // 레벨을 옮긴다: 능력과 무장기도 그 레벨의 것으로
  const LV = [1, 10, 20, 30], level = main.slice(0, 240).map((x, i) => { const L = LV[i % 4]; return { ...x, L, tags: [...x.tags.filter(t => !/^lv/.test(t)), 'L' + L], s: move(x.s, L) }; });
  // 체력을 제비로 정한 짧은 싸움: 판이 벌어진 싸움에서는 지친 장수가 대개 방금 이긴 센 장수라서, 지친 탓에 얼마나 약해지는지가 가려진다
  const weary = []; for (const x of [...main, ...more]) {
    if (weary.length >= 300) break; const n = weary.length % 3 === 2 ? 2 : 1, s = x.s; if (s.sides.some(q => q.officers.length < n)) continue; const from = s.sides.map(q => { const j = Math.floor(rnd() * (q.officers.length - n + 1)); return Array.from({ length: n }, (_, i) => j + i); }), men = Math.min(...s.sides.flatMap((q, t) => from[t].map(j => menAt(q.officers[j].lv)))) * (.6 + .4 * rnd());
    weary.push({ ...x, tags: ['weary' + n], s: { ...s, per: n, sides: s.sides.map((q, t) => ({ ...q, officers: from[t].map(j => ({ ...q.officers[j], hp: Math.max(1, Math.round(q.officers[j].hpMax * (.3 + .7 * rnd()))), ult: false })), troops: from[t].map(() => Math.max(1, Math.round(men * (.9 + .2 * rnd())))) })) } });
  }
  const place = more.slice(0, 240).map(x => ({ ...x, tags: [...x.tags, 'place'], s: { ...x.s, sides: x.s.sides.map(q => ({ ...q, officers: q.officers.map(o => ({ ...o, post: rnd() < .5 ? 'front' : 'rear' })) })) } }));
  // 손으로 짠 진: 두 겹으로 선 자리에서 부대의 절반쯤을 다른 병종으로 바꾼다. 첫째와 둘째 장수의 것을 그대로 셋째 자리(혼자)에도 쓴다
  const { seatAll, toPlan, zoneOf, KINDS } = await at('battle/plan.js'), blend = q => { const who = q.officers.slice(0, 2).map((o, i) => ({ id: o.id, troop: o.troop, men: 200, post: o.post })), P = toPlan(seatAll({ style: 'base' }, who.length > 1 ? who : [who[0], who[0]], zoneOf()), who.length > 1 ? who : [who[0], who[0]]); for (const L of P.lanes) if (L) { L.off = null; L.seats = L.seats.map(z => (z ? { ...z, kind: rnd() < .5 ? pickOf(rnd, KINDS) : null } : null)); } P.lanes[2] = P.lanes[0]; return P; };
  const duo = more.slice(240, 360).map(x => ({ ...x, tags: [...x.tags, 'duo'], s: { ...x.s, sides: x.s.sides.map((q, t) => (t ? q : { ...q, plan: blend(q) })) } }));
  const met = d => mix(all.filter(x => x.human && x.d === d && x.style === 'normal')).slice(0, 240).map(x => ({ kind: x.kind, ...(x.hunt !== undefined && { hunt: x.hunt }), map: x.map, lord: x.lord, day: x.day, tags: Object.keys(tag).filter(q => tag[q](x)), s: x.s }));
  const big = x => Math.max(...x.s.sides.map(q => q.officers.length)) > 3, few = (l, n) => l.filter((_, i) => i % Math.max(1, Math.floor(l.length / n)) === 0).slice(0, n), rest = order.filter(i => !used.has(i)).map(i => all[i]), odds = [...few(rest.filter(x => !big(x)), 1200), ...few(rest.filter(big), 500)].map(x => ({ s: x.s }));
  const sets = { main, level, weary, place, human, check, duo, seen0: met(0), seen1: met(1), seen2: met(2), odds }, box = Object.fromEntries(Object.entries(sets).map(([q, v]) => [q, zlib.gzipSync(JSON.stringify(v), { level: 9 }).toString('base64')]));
  fs.writeFileSync(path.join(here, 'fights.json'), JSON.stringify(box, null, 1) + '\n'); console.log(Object.entries(sets).map(([q, v]) => `${q} ${v.length}`).join(', '), '| fights.json', (fs.statSync(path.join(here, 'fights.json')).size / 1024).toFixed(0) + 'KB');
  for (const q of ['main', 'check', 'human']) { const c = {}; for (const x of sets[q]) for (const t of x.tags) c[t] = (c[t] || 0) + 1; console.log(q, JSON.stringify(c)); }
  process.exit(0);
}
