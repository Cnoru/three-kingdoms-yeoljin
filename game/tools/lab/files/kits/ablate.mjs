// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 무장기 하나하나의 값: 네 개를 다 가진 장수와 하나를 못 쓰는 같은 장수가 싸운다. 50%면 있으나 마나, 낮으면 오히려 해롭다
// node kits/ablate.mjs dir=kits/t3/src kits=liubei,xuchu n=12 [w=4] [out=ablate] [over={...}]
import { writeFileSync } from 'node:fs';
import { run, load, args, avg, parse, SP } from './lab.mjs';
const A = args(), dir = A.dir || 'dev/game/src', g = await load(dir), { KITS } = await import('file:///' + SP + dir + '/data/kits.js'), S = g.SKILLS, N = +(A.n || 12), over = parse(A.over), keys = A.kits ? A.kits.split(',') : Object.keys(KITS);
const TR = ['sword', 'spear', 'bow'], LD = ['plain', 'hill', 'ford', 'forest', 'plain', 'bridge'], man = (k, troop) => ({ id: k, name: k, str: 85, lead: 80, int: 80, lv: 10, troop, weapon: A.wpn || 'sword', habit: null, skills: KITS[k].skills }), jobs = [];
for (const k of keys) for (let i = 0; i < 4; i++) for (let q = 0; q < N; q++) { const sw = q & 1, troop = TR[(q >> 1) % 4]; jobs.push({ fn: 'fight', dir, over, seed: 5000 + (q >> 1) * 13 + i, land: LD[(q >> 1) % 6], a: man(k, troop), b: man(k, troop), sa: { ai: { level: 1 } }, sb: { ai: { level: 1 } }, mute: [sw, i], k, i }); }
const T0 = Date.now(), L = await run(jobs, 1e9, +(A.w || 4)), out = [];
for (const k of keys) { const row = []; for (let i = 0; i < 4; i++) { const M = L.filter(v => v.job.k === k && v.job.i === i), w = avg(M.map(({ job, out: v }) => (v.w === -1 ? .5 : v.w !== job.mute[0] ? 1 : 0))), id = KITS[k].skills[i], u = avg(M.map(({ job, out: v }) => v.use[1 - job.mute[0]][id]?.[0] || 0)); row.push(`${S[id].name} ${(w * 100).toFixed(0)}% (${u.toFixed(1)}회)`); } out.push(k.padEnd(14) + row.join(' | ')); }
writeFileSync(SP + `kits/${A.out || 'ablate'}.txt`, out.join('\n') + '\n'); console.log(out.join('\n')); console.log(((Date.now() - T0) / 1000).toFixed(0) + '초', L.length, '판');
