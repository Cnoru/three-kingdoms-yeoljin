// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 플레이어가 전투 한 번을 얼마나 자주 지나, 난이도마다. 견본 seen0, seen1, seen2(조심스러운 플레이어를 저절로 굴린 판에서 정말로 만난 싸움을 제비로 뽑은 것)를 컴퓨터가 두 편 모두 이끌어 진짜 엔진으로 싸운 결과다
// node lost.mjs <quick.js가 든 game 폴더> <refit의 이름> [빠른 계산을 돌리는 번=40]      치러 감과 막음을 나누어, 진 몫 ± 오차(빠른 계산이 어림한 몫)
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { avg, sum, sets as fights } from './lib.mjs';
const [, , dir, name, runs = '40'] = process.argv, Qm = await import(pathToFileURL(path.resolve(dir, 'src/world/quick.js')).href), pct = v => (Number.isFinite(v) ? (100 * v).toFixed(0) : '-');
const KINDS = [['성을 치러 감', x => x.kind === 'siege' && x.s.attacker === 0], ['성을 지킴', x => x.kind === 'siege' && x.s.attacker === 1], ['길에서, 우리가 먼저 나섬', x => x.kind === 'field' && x.hunt === undefined && x.s.attacker === 0], ['길에서, 적이 먼저 나섬', x => x.kind === 'field' && x.hunt === undefined && x.s.attacker === 1], ['달아나는 적을 쫓음', x => x.hunt === 0], ['달아나다 붙잡힘', x => x.hunt === 1], ['모두', () => true]];
console.log('\n══ 플레이어가 전투 한 번에 지는 몫(주인 없는 성은 뺌. 비긴 싸움은 절반으로 셈)');
for (const d of [0, 1, 2]) {
  const f = new URL(`./real-${name}-seen${d}.jsonl`, import.meta.url); if (!fs.existsSync(f)) continue; const S = fights('seen' + d), R = fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)).map(r => ({ x: S[r.i], lost: r.w === 1 ? 1 : r.w < 0 ? .5 : 0 }));
  const guess = x => { let n = 0; for (let k = 0; k < +runs; k++) { const r = Qm.quickBattle({ ...x.s, difficulty: d, sides: x.s.sides.map((q, t) => ({ ...q, human: false, mine: t === 0 })), seed: ((x.s.seed ?? 1) + Math.imul(k + 1, 2654435761)) >>> 0 }); n += r.winner === 1 ? 1 : r.winner < 0 ? .5 : 0; } return n / +runs; };
  for (const r of R) r.q = guess(r.x);
  console.log(`${['쉬움', '보통', '어려움'][d]} (${R.length}번): ` + KINDS.map(([n, k]) => { const L = R.filter(r => k(r.x)), p = avg(L.map(r => r.lost)); return L.length ? `${n} ${pct(p)}±${pct(Math.sqrt(p * (1 - p) / L.length))}% (어림 ${pct(avg(L.map(r => r.q)))}%, ${L.length}번)` : ''; }).filter(Boolean).join(' | '));
}
