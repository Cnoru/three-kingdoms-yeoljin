// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 난이도의 힘(Q.HARD)을 진짜 전투의 이긴 비율에 맞춘다. 0번 편이 플레이어인 싸움을 난이도 0, 1, 2로 돌린 결과를 쓴다(보통에도 기울기가 있다)
// node hardfit.mjs <quick.js가 든 game 폴더> <pick> <쉬움 real> <보통 real> <어려움 real> [번=60]   → hard.json. 이름 대신 -를 적은 난이도는 지금 값을 그대로 둔다
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { avg, f2, sum, sets as fights } from './lib.mjs';
const [, , dir, pick, easy, mid_, tough, runs = '60'] = process.argv, Qm = await import(pathToFileURL(path.resolve(dir, 'src/world/quick.js')).href), sets = fights(pick), HARD = [...Qm.Q.HARD];
const read = n => { const by = new Map(); for (const l of fs.readFileSync(new URL(`./real-${n}.jsonl`, import.meta.url), 'utf8').split('\n').filter(Boolean)) { const r = JSON.parse(l); if (!by.has(r.i)) by.set(r.i, []); by.get(r.i).push(r); } return [...by]; };
for (const [d, name] of [[0, easy], [1, mid_], [2, tough]]) {
  if (!name || name === '-') continue; const L = read(name), real = avg(L.map(([, l]) => avg(l.map(r => (r.w === 0 ? 1 : r.w < 0 ? .5 : 0))))), left = t => avg(L.map(([i, l]) => avg(l.map(r => Math.min(1, sum(Object.values(r.troops[t])) / r.thin / Math.max(1, sum(sets[i].s.sides[t].troops)))))));
  const play = h => { Qm.Q.HARD = HARD.map((x, k) => (k === d ? h : x)); let w = 0; const m = [0, 0]; for (const [i] of L) { const s = { ...sets[i].s, difficulty: d, sides: sets[i].s.sides.map((x, t) => ({ ...x, human: false, mine: t === 0 })) }; for (let k = 0; k < +runs; k++) { const r = Qm.quickBattle({ ...s, seed: ((s.seed ?? 1) + Math.imul(k + 1, 2654435761)) >>> 0 }); w += r.winner === 0 ? 1 : r.winner < 0 ? .5 : 0; for (const t of [0, 1]) m[t] += Math.min(1, sum(Object.values(r.troops[t])) / Math.max(1, sum(s.sides[t].troops))); } } return { w: w / L.length / +runs, m: m.map(x => x / L.length / +runs) }; };
  let lo = .4, hi = 1.8; const base = play(1); for (let k = 0; k < 11; k++) { const mid = Math.sqrt(lo * hi); if (play(mid).w > real) lo = mid; else hi = mid; } const h = Math.sqrt(lo * hi), q = play(h), n = sum(L.map(([, l]) => l.length)), se = Math.sqrt(real * (1 - real) / n); HARD[d] = Math.round(h * 1000) / 1000;
  console.log(`난이도 ${d}: 차림 ${L.length}, 전투 ${n} | 플레이어가 이김 진짜 ${f2(real)}±${f2(se)}, 어림 ${f2(q.w)} (난이도 없이 ${f2(base.w)}) | 남은 병사 우리 ${f2(left(0))}/${f2(q.m[0])} 적 ${f2(left(1))}/${f2(q.m[1])} → ${HARD[d]}`);
}
fs.writeFileSync(new URL('./hard.json', import.meta.url), JSON.stringify(HARD)); console.log(JSON.stringify(HARD));
