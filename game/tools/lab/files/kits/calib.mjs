// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 무장기마다 제 자리, 배운 레벨에서 쓰러뜨리는 수를 재고 q를 맞춘다: node kits/calib.mjs it=4 n=4 [ids=a,b] [last=1 이면 재기만] → kits/q.json, kits/calib.txt
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { run, load, args, avg, SP } from './lab.mjs';
const A = args(), dir = A.dir || 'dev/game/src', g = await load(dir), { KITS, UNLOCK } = await import('file:///' + SP + dir + '/data/kits.js'), S = g.SKILLS, N = +(A.n || 4), IT = A.last ? 0 : +(A.it || 4), W = +(A.w || 3);
const HOME = {}; for (const k of Object.values(KITS)) k.skills.forEach((id, i) => { HOME[id] ??= { slot: i, skills: k.skills }; });
export const FREE = new Set(['museong', 'hotong', 'gongseong', 'tangeum', 'hyeonhok']), OWN = { yorae: 30, jebidolgi: 17, hwajeon: 19, eunchang: 18.5, swaesaseul: 18.5, nakroe: 16, changrim: 62, jegalno: 16.5, cheolgi: 57, eophwa: 33, yuseong: 59, hwaryong: 35, jeokbyeok: 66, geumchang: 18.5, dokan: 18.5, maenghahu: 70, iljeom: 17.5, kkotbi: 57, samyeon: 14.5 };        // 묶는 것으로 값을 하는 것
const BAND = [[14, 20], [18, 26], [28, 38], [55, 75]];      // 자리마다의 목표와 그 사이의 둘
// 진짜 싸움에서 겨누기 쉬운 것(떨어지는 것, 물결)은 띠의 아래쪽, 장수의 둘레만 치는 것은 위쪽을 겨눈다
const AIM = { rain: .22, field: .26, line: .24, dash: .28, fan: .26, arc: .5, zig: .4, leap: .5, ring: .7, spin: .7 };
// 덧붙는 값이 클수록 띠의 아래쪽을 겨눈다
const ctl = s => Math.min(1, (s.stun || 0) * .45 + (s.slow ? (1 - s.slow[0]) * s.slow[1] * .16 : 0) + (s.pull || 0) * .05 + (s.aid ? .6 : 0));
const goal = id => { if (OWN[id]) return OWN[id]; const s = S[id], [a, b] = BAND[HOME[id].slot]; return a + (b - a) * AIM[s.shape.k] * (1 - .6 * ctl(s)); };
let ids = Object.keys(S).filter(id => HOME[id] && !['aid', 'self'].includes(S[id].shape.k)); if (A.ids) ids = A.ids.split(',');
const wide = ids.filter(id => S[id].shape.k !== 'foe'), tune = wide.filter(id => !FREE.has(id));
const file = SP + 'kits/q.json', was = existsSync(file) && !A.fresh ? JSON.parse(readFileSync(file, 'utf8')) : {}, q = {}; for (const id of Object.keys(HOME)) q[id] = was[id] ?? g.C.SKILL[id]?.q ?? 1;
const over = () => { const o = { 'SKILL.bulhwasal.blast': 2, 'SKILL.kkotbi.blast': 1.8 }; for (const id of Object.keys(q)) o['SKILL.' + id + '.q'] = q[id]; return o; };
const job = (id, cmd, k, fn = 'blast') => ({ fn, dir, over: over(), id, slot: HOME[id].slot, skills: HOME[id].skills, lv: UNLOCK[HOME[id].slot], cmd, q: k });
const mean = (L, id, cmd, key) => avg(L.filter(v => v.job.id === id && v.job.cmd === cmd).map(v => v.out[key]));
let M = {}; const T0 = Date.now();
for (let it = 0; it < IT; it++) {
  const L = await run(tune.flatMap(id => Array.from({ length: N }, (_, k) => job(id, 'hold', k + it * 7))), 1e9, W); let off = 0;
  for (const id of tune) { const n = Math.max(.5, mean(L, id, 'hold', 'n')), t = goal(id), r = Math.min(2.2, Math.max(.45, t / n)); off += Math.abs(n / t - 1); q[id] = +Math.min(9, Math.max(.05, q[id] * r ** (it ? .9 : 1.1))).toFixed(3); }
  writeFileSync(file, JSON.stringify(q)); console.log('돌림', it + 1, '평균 어긋남', (off / tune.length * 100).toFixed(1) + '%', ((Date.now() - T0) / 1000).toFixed(0) + 's');
}
const L = await run(wide.flatMap(id => ['hold', 'gather', 'scatter'].flatMap(cmd => Array.from({ length: Math.max(2, N) }, (_, k) => job(id, cmd, k + 50)))), 1e9, W), D = await run(ids.flatMap(id => [0, 1].map(k => job(id, 'one', k, 'single'))), 1e9, W), out = [];
for (const [key, K] of Object.entries(KITS)) for (let i = 0; i < 4; i++) {
  const id = K.skills[i], s = S[id]; if (!ids.includes(id)) continue; const w = s.shape.k !== 'foe', f = c => (w ? mean(L, id, c, 'n').toFixed(1) : '-').padStart(6), d = avg(D.filter(v => v.job.id === id).map(v => v.out.d)), b = BAND[i], n = w ? mean(L, id, 'hold', 'n') : 0, no = L.filter(v => v.job.id === id && !v.out.did).length + D.filter(v => v.job.id === id && !v.out.did).length;
  out.push(`${'QWER'[i]} ${key.padEnd(13)} ${id.padEnd(12)} ${s.shape.k.padEnd(5)} 보통${f('hold')} 모임${f('gather')} 흩어짐${f('scatter')} 어림${(w ? mean(L, id, 'hold', 'guess').toFixed(0) : '-').padStart(4)} 맞음${(w ? mean(L, id, 'hold', 'touched').toFixed(0) : '-').padStart(4)} 사기${(w ? mean(L, id, 'hold', 'mor').toFixed(0) : '-').padStart(4)} 적장${d.toFixed(1).padStart(6)} q ${String(q[id]).padEnd(6)}${w && !FREE.has(id) && (n < b[0] - .5 || n > b[1] + .5) ? ' <- 띠 밖' : ''}${no ? ' 못 쓴 판 ' + no : ''}`);
}
writeFileSync(SP + 'kits/calib.txt', out.join('\n') + '\n'); console.log('끝', ((Date.now() - T0) / 1000).toFixed(0) + 's');
