// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// (낸 것의 이름은 levels-<엔진>-<pick>.jsonl)
// 레벨 1, 10, 20, 30에서 빠른 계산이 진짜 전투와 맞는지. 맞추는 데 쓰지 않은 싸움(pick)의 장수를 모두 그 레벨로 바꾸고 병사도 한도에 맞춰 늘이고 줄인다
// node levels.mjs <엔진> <pick> <quick.js가 든 game 폴더> [초=170] [일꾼=4] [레벨=1,10,20,30]      낸 것: levels-<pick>.jsonl (이어서 돌리면 한 것은 건너뛴다)
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { mover, sets as fights } from './lib.mjs';
const here = import.meta.dirname, avg = l => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length), sum = l => l.reduce((a, b) => a + b, 0), f2 = v => (Number.isFinite(v) ? v.toFixed(2) : '-');
const [, , eng = 'a', pick = 'a', game = '../../dev/game', sec = '170', N = '4', lvs = '1,10,20,30'] = process.argv;
// 한 싸움을 레벨 L로 옮긴다
const relevel = async eng => { const move = await mover(p => import(pathToFileURL(path.join(here, `eng-${eng}`, 'src', p)).href)); return (s, L) => { const m = move(s, L); return { ...m, sides: m.sides.map(x => ({ ...x, human: false, mine: false })) }; }; };
if (isMainThread) {
  const { gate } = process.env.GATE ? await import(pathToFileURL(process.env.GATE).href) : { gate: async () => {} };      // real.mjs와 같다
  const sets = fights(pick), file = path.join(here, `levels-${eng}-${pick}.jsonl`), old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : [], done = new Set(old.map(r => r.i + ':' + r.L)), jobs = [];
  for (let i = 0; i < sets.length; i++) for (const L of lvs.split(',').map(Number)) if (!done.has(i + ':' + L)) jobs.push({ i, L }); const t0 = Date.now(); let q = 0;
  await Promise.all(Array.from({ length: +N }, () => new Promise(ok => { const W = new Worker(fileURLToPath(import.meta.url), { workerData: { eng, pick }, argv: process.argv.slice(2) }); W.on('message', async m => { if (m?.err) console.log(m.err.slice(0, 500)); else if (m) { old.push(m); fs.appendFileSync(file, JSON.stringify(m) + '\n'); } await gate(); W.postMessage(q < jobs.length && Date.now() - t0 < +sec * 1000 ? jobs[q++] : null); }); W.on('error', e => { console.log(e.stack); ok(); }); W.on('exit', ok); })));
  const Qm = await import(pathToFileURL(path.resolve(game, 'src/world/quick.js')).href), move = await relevel(eng), RUNS = 60;
  console.log(`진짜 전투 ${old.length}번, 남은 일 ${jobs.length - q}`);
  for (const L of lvs.split(',').map(Number)) { const G = old.filter(r => r.L === L).map(r => { const s = move(sets[r.i].s, L), q = { w: 0, m: [0, 0], h: [0, 0], f: [0, 0], n: 0 }; for (let k = 0; k < RUNS; k++) { const x = Qm.quickBattle({ ...s, difficulty: 1, seed: ((s.seed ?? 1) + Math.imul(k + 1, 2654435761)) >>> 0 }); q.w += x.winner === s.attacker ? 1 : x.winner < 0 ? .5 : 0; for (const t of [0, 1]) { const T = Math.max(1, sum(s.sides[t].troops)); q.m[t] += Math.min(1, sum(Object.values(x.troops[t])) / T); q.h[t] += avg(Object.values(x.hp[t])); q.f[t] += x.fallen[t].length / s.sides[t].officers.length; } q.n += x.rounds; }
    const u = v => v / RUNS; return { r, s, q: { w: u(q.w), m: q.m.map(u), h: q.h.map(u), f: q.f.map(u), n: u(q.n) } }; });
    const real = f => avg(G.map(f)), a = x => x.s.attacker, pair = (qf, rf) => `${f2(real(x => qf(x)))}/${f2(real(x => rf(x)))}`, won = x => (x.r.w === a(x) ? 1 : x.r.w < 0 ? .5 : 0), se = Math.sqrt(real(won) * (1 - real(won)) / Math.max(1, G.length));
    console.log(`레벨 ${L} (${G.length}번) 어림/진짜 | 공격 쪽이 이김 ${pair(x => x.q.w, won)}±${f2(se)} | 이길 쪽을 맞힘 ${f2(real(x => (x.r.w < 0 ? .5 : (x.q.w > .5) === (won(x) === 1) ? 1 : 0)))} | 남은 병사 공격 ${pair(x => x.q.m[a(x)], x => x.r.m[a(x)])} 수비 ${pair(x => x.q.m[1 - a(x)], x => x.r.m[1 - a(x)])} | 남은 체력 ${pair(x => x.q.h[a(x)], x => x.r.h[a(x)])} ${pair(x => x.q.h[1 - a(x)], x => x.r.h[1 - a(x)])} | 쓰러진 장수 ${pair(x => x.q.f[a(x)], x => x.r.f[a(x)])} ${pair(x => x.q.f[1 - a(x)], x => x.r.f[1 - a(x)])} | 판 ${pair(x => x.q.n, x => x.r.n)}`); }
} else {
  const { Battle } = await import(pathToFileURL(path.join(here, `eng-${workerData.eng}`, 'src/battle/battle.js')).href), sets = fights(workerData.pick), move = await relevel(workerData.eng);
  parentPort.on('message', j => { if (!j) process.exit(0); try {
    const s = move(sets[j.i].s, j.L), b = new Battle({ ...s, auto: true, difficulty: 1, seed: ((s.seed ?? 1) + j.L * 7919) >>> 0 }); while (!b.result) { for (let t = b.turn(); t !== null; t = b.turn()) b.autoChoose(t); const r = b.begin(); while (!r.over) { r.step(); r.ev.length = 0; } b.finish(); }
    const R = b.result, m = [0, 1].map(t => Math.min(1, sum(Object.values(R.troops[t])) / Math.max(1, sum(s.sides[t].troops)))), h = [0, 1].map(t => avg(s.sides[t].officers.map((o, i) => (Object.values(R.hp[t])[i] ?? 0)))), hx = [0, 1].map(t => avg(s.sides[t].officers.map(o => { const v = R.hp[t][o.id] ?? 0; return v > 1.0001 ? v / o.hpMax : v; })));
    parentPort.postMessage({ ...j, w: R.winner ?? -1, m, h: hx, f: [0, 1].map(t => (R.fallen[t].length ?? 0) / s.sides[t].officers.length), n: R.rounds ?? b.rounds?.length ?? 0 }); } catch (e) { parentPort.postMessage({ err: `${j.i} ${j.L} ${e.stack}` }); } });
  parentPort.postMessage(null);
}
