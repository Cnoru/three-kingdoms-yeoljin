// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 고른 싸움을 진짜 엔진으로 끝까지 돌려 판마다의 앞뒤를 적는다(둘씩 싸우는 판도). 이어서 돌리면 한 것은 건너뛴다
// node real.mjs <엔진> <pick> <낼 이름> <초=50> [번째 0-3] [scale=1] [난이도: -이면 양쪽 모두 보통 솜씨, 0~2면 0번 편이 플레이어] [일꾼 4]
// 여러 가지를 한 번에: pick 자리에 "pick:낼 이름:번째:난이도;…"를 적고 낼 이름은 -로 둔다. 일꾼들이 고르게 섞어 맡아서, 중간에 멈춰도 저마다 같은 몫만큼 되어 있다
// GATE=<gate()가 든 파일>: 일을 나눠 주기 전마다 기다려도 되는지 물어본다(게임을 하는 동안 멈추는 데 쓴다)
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import fs from 'node:fs'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { sets as fights } from './lib.mjs';
const here = new URL('./', import.meta.url);
if (isMainThread) {
  const [, , eng = 'a', pick = 'a', name = 'a', sec = '50', reps = '0', scale = '1', hard = '-', N = '4'] = process.argv, { gate } = process.env.GATE ? await import(pathToFileURL(process.env.GATE).href) : { gate: async () => {} };
  const LIST = (pick.includes(':') ? pick.split(';').map(x => { const [p, n, r = '0', h = '-'] = x.split(':'); return { pick: p, name: n, reps: r, hard: h }; }) : [{ pick, name, reps, hard }]).map(x => ({ ...x, file: new URL(`./real-${x.name}.jsonl`, here), buf: [], n: 0, ms: 0, ticks: 0 }));
  const jobs = LIST.flatMap((x, q) => {
    const all = fights(x.pick).length, done = new Set(fs.existsSync(x.file) ? fs.readFileSync(x.file, 'utf8').split('\n').filter(Boolean).map(l => { const r = JSON.parse(l); return r.i + ':' + r.k; }) : []), [a, b = a] = x.reps.split('-').map(Number), L = []; x.had = done.size;
    for (let k = a; k <= b; k++) for (let i = 0; i < all; i++) if (!done.has(i + ':' + k)) L.push({ q, pick: x.pick, hard: x.hard, i, k }); x.left = L.length; return L.map((j, n) => ({ ...j, at: (n + .5) / L.length }));
  }).sort((a, b) => a.at - b.at || a.q - b.q);
  const t0 = Date.now(), flush = x => { if (x.buf.length) fs.appendFileSync(x.file, x.buf.join('')); x.buf = []; }; let q = 0, alive = +N, n = 0, told = t0;
  const end = () => { for (const x of LIST) { flush(x); console.log(`${x.name}: ${x.n}번 돌림(남은 일 ${x.left - x.n}), 모두 ${x.had + x.n}, ${((Date.now() - t0) / 1000).toFixed(0)}초, 한 걸음 ${(x.ms / Math.max(1, x.ticks)).toFixed(3)}ms, 한 번 ${(x.ms / Math.max(1, x.n) / 1000).toFixed(2)}초`); } process.exit(0); };
  for (let t = 0; t < +N; t++) {
    const W = new Worker(fileURLToPath(import.meta.url), { workerData: { eng, scale: +scale } });
    const give = async () => { await gate(); if (q < jobs.length && Date.now() - t0 < +sec * 1000) W.postMessage(jobs[q++]); else { W.terminate(); if (!--alive) end(); } };
    W.on('message', m => {
      if (m.err) console.log(m.err.slice(0, 700)); else { const x = LIST[m.q]; n++; x.n++; x.ticks += m.r.ticks; x.ms += m.r.ms; x.buf.push(JSON.stringify(m.r) + '\n'); if (x.buf.length > 20) flush(x); }
      if (Date.now() - told > 60000) { told = Date.now(); const s = (told - t0) / 1000; console.log(`  ${s.toFixed(0)}초: ${n}/${jobs.length}번, 앞으로 ${(s / n * (jobs.length - n) / 60).toFixed(1)}분쯤`); }
      give();
    }); W.on('error', e => { console.log(e.stack); process.exit(1); }); give();
  }
} else {
  const { Battle } = await import(new URL(`./eng-${workerData.eng}/src/battle/battle.js`, here).href), box = {}, MIN = 36;
  const shrink = (s, k) => { const least = Math.min(...s.sides.flatMap(x => x.troops)); k = Math.min(1, Math.max(k, MIN / Math.max(1, least))); return k < 1 ? { ...s, thin: k, sides: s.sides.map(x => ({ ...x, troops: x.troops.map(n => Math.max(Math.min(n, MIN), Math.round(n * k))) })) } : s; };
  parentPort.on('message', j => {
    try {
      const hard = j.hard, vs = hard !== '-', S0 = (box[j.pick] ||= fights(j.pick))[j.i].s, S = shrink({ ...S0, seed: ((S0.seed ?? 1) + Math.imul(j.k + 1, 2654435761)) >>> 0 }, workerData.scale), t0 = performance.now(), L = []; let ticks = 0;
      const b = new Battle({ ...S, auto: true, difficulty: vs ? +hard : 1, sides: S.sides.map((s, t) => ({ ...s, human: false, mine: vs && t === 0, level: vs && t === 1 ? +hard : 1 })) });
      while (!b.result) {
        for (let t = b.turn(); t !== null; t = b.turn()) b.autoChoose(t); const P = b.picks.map(p => [...p]), won = b.won, z = b.front, gb = b.gateBroken, share = (t, i) => +(b.sides[t].state[i].hp / (b.sides[t].officers[i].hpMax || 200)).toFixed(3);
        const pre = [0, 1].map(t => P[t].map(i => { const q = b.sides[t].state[i]; return [i, b.sides[t].troops[i], share(t, i), Math.round(q.mp), q.tired, q.stay ? 1 : 0, q.ult ? 1 : 0]; })), r = b.begin(), casts = [0, 0];
        while (!r.over) { r.step(); if (r.ev.length) { for (const e of r.ev) if (e.t === 'cast') casts[e.team]++; r.ev.length = 0; } } ticks += r.tick; const f = b.finish();
        L.push({ z, won, gb: gb ? 1 : 0, a: pre[0], b: pre[1], w: f.winner, how: f.how, sec: Math.round(r.tick / 30), men: [0, 1].map(t => P[t].map(i => b.sides[t].troops[i])), hp: [0, 1].map(t => P[t].map(i => share(t, i))), why: [0, 1].map(t => P[t].map(i => b.sides[t].state[i].why)), casts, mp: [0, 1].map(t => P[t].map(i => Math.round(b.sides[t].state[i].mp))), used: [0, 1].map(t => P[t].map((_, k) => [...(r.off[t][k]?.used || [0, 0, 0, 0])])), plan: [0, 1].map(t => b.shown?.[t]?.style || 'hand') });
      }
      const R = b.result; parentPort.postMessage({ q: j.q, r: { i: j.i, k: j.k, w: R.winner, how: R.how, n: R.rounds, front: R.front, gate: R.gate ? 1 : 0, fallen: R.fallen.map(x => x.length), troops: R.troops.map(o => Object.values(o)), hp: R.hp.map(o => Object.values(o)), L, ticks, ms: Math.round(performance.now() - t0), thin: S.thin || 1, use: [...b.use] } });
    } catch (e) { parentPort.postMessage({ err: `${j.pick} ${j.i} ${e.stack}` }); }
  });
}
