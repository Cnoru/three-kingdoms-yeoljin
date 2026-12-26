// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 지력으로 싸우는 장수에게 더하는 힘(quick.js의 Q.MIND)만 think2의 진짜 전투에 맞춘다. 전투에서 그런 장수의 무장기만 바뀌었을 때 모두를 다시 맞추는 대신 쓴다
//   node mind.mjs <game> <real 이름> [write]      write를 붙이면 그 게임의 quick.js에 적는다. 그 뒤 think.mjs cmp로 think와 견준다(맞추는 데 쓰지 않은 짝)
// 싸움마다 빠른 계산이 말한 가망과 진짜 승패로 가능도를 세고, 가장 그럴듯한 [10레벨의 몫, 레벨이 10 오를 때마다 더해지는 몫]을 찾는다. 씨앗을 늘 같게 두어서 값만 바뀐다
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { sets, avg, f3, nll, solveLin, clamp } from './lib.mjs';
const [, , G, name, write = ''] = process.argv, F = path.resolve(G, 'src/world/quick.js'), { Q, quickBattle } = await import(pathToFileURL(F).href), S = sets('think2'), RUNS = 40, R = fs.readFileSync(new URL(`./real-${name}.jsonl`, import.meta.url), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)).filter(r => r.w >= 0);
const need = [...new Set(R.map(r => r.i))], Y = R.map(r => (r.w === 0 ? 1 : 0)), setups = new Map(need.map(i => [i, { ...S[i].s, difficulty: 1, sides: S[i].s.sides.map(x => ({ ...x, human: false, mine: false })) }]));
const lossAt = v => { Q.MIND = v; const P = new Map(need.map(i => { const s = setups.get(i); let w = 0; for (let k = 0; k < RUNS; k++) { const x = quickBattle({ ...s, seed: ((s.seed ?? 1) + Math.imul(k + 1, 2654435761)) >>> 0 }); w += x.winner === 0 ? 1 : x.winner < 0 ? .5 : 0; } return [i, clamp((w + .5) / (RUNS + 1), .01, .99)]; })); return nll(R.map(r => P.get(r.i)), Y); };
// 둘레의 아홉 점에 이차식을 대어 가장 낮은 곳으로 옮기기를 되풀이한다
let c = [0, 0], step = .16; for (let k = 0; k < 4; k++) {
  const pts = [-1, 0, 1].flatMap(a => [-1, 0, 1].map(b => [a, b])), L = pts.map(([a, b]) => lossAt([c[0] + a * step, c[1] + b * step])), X = pts.map(([a, b]) => [1, a, b, a * a, b * b, a * b]), M = X[0].map((_, i) => [...X[0].map((_, j) => X.reduce((s, x) => s + x[i] * x[j], 0) + (i === j ? 1e-9 : 0)), X.reduce((s, x, n) => s + x[i] * L[n], 0)]), q = solveLin(M), det = 4 * q[3] * q[4] - q[5] ** 2;
  const best = pts[L.indexOf(Math.min(...L))], d = q[3] > 0 && det > 0 ? [(-2 * q[4] * q[1] + q[5] * q[2]) / det, (-2 * q[3] * q[2] + q[5] * q[1]) / det].map(v => clamp(v, -1.5, 1.5)) : best; c = [c[0] + d[0] * step, c[1] + d[1] * step]; console.log(`  ${k + 1}번째: ${c.map(f3).join(', ')} (놀람 ${f3(lossAt(c))})`); step *= .7;
}
console.log(`MIND: [${c.map(f3).join(', ')}] | 놀람 ${f3(lossAt([0, 0]))} → ${f3(lossAt(c))}, 싸움 ${R.length}번`);
if (write === 'write') { const n = v => String(Math.round(v * 1000) / 1000).replace(/^(-?)0\./, '$1.'), s = fs.readFileSync(F, 'utf8'); if (!/MIND: \[[^\]]*\]/.test(s)) throw new Error('quick.js에 MIND가 없음'); fs.writeFileSync(F, s.replace(/MIND: \[[^\]]*\]/, `MIND: [${c.map(n).join(', ')}]`)); console.log('적음', F); }
