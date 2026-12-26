// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 천하에서 길 위의 싸움이 얼마나 일어나는지 센다: node long/roads.mjs <game 폴더> <씨 수> <해> [SORTIE_EDGE] [SORTIE_SAFE]
import { pathToFileURL } from 'node:url'; import path from 'node:path';
const [, , root = 'dev/game', n = '6', years = '6', edge = '', safe = ''] = process.argv, at = f => pathToFileURL(path.resolve(root, 'src', f)).href;
const { World } = await import(at('world/world.js')), { playGame } = await import(at('world/autoplay.js')), { T } = await import(at('world/const.js')); if (edge) T.SORTIE_EDGE = +edge; if (safe) T.SORTIE_SAFE = +safe;
const sum = {}, by = {}; let meets = 0, end = {}, castles = 0, g = 0, yrs = 0;
for (let k = 0; k < +n; k++) for (const lord of ['liu', 'cao', 'sun']) { const w = World.create({ lord, difficulty: 1, seats: [{ name: '나' }], seed: 500 + k }); const r = playGame(w, 'normal', { years: +years, onEvent: (_, e) => { if (e.t === 'warn' && e.stage === 'meet') meets++; } }), t = w.s.tally; g++; for (const x of ['battles', 'wins', 'losses', 'fields', 'attacks', 'defends', 'taken', 'lost']) { sum[x] = (sum[x] || 0) + t[x]; (by[lord] ||= {})[x] = ((by[lord] ||= {})[x] || 0) + t[x]; } end[r.end || '-'] = (end[r.end || '-'] || 0) + 1; castles += Object.values(w.s.castles).filter(c => c.f === lord).length; yrs += w.s.day / 360; }
const pc = (a, b) => (100 * a / Math.max(1, b)).toFixed(0) + '%'; console.log(root, edge ? 'EDGE ' + edge : '', safe ? 'SAFE ' + safe : '', `천하 ${g}번, 한 해에 싸움 ${(sum.battles / yrs).toFixed(1)}번`, `길 ${pc(sum.fields, sum.battles)} 공성 ${pc(sum.attacks, sum.battles)} 수성 ${pc(sum.defends, sum.battles)}`, `이김 ${pc(sum.wins, sum.battles)}`, `얻은 성 ${(sum.taken / g).toFixed(1)} 잃은 성 ${(sum.lost / g).toFixed(1)}`, `막으러 온 소식 ${meets}`, JSON.stringify(end), Object.entries(by).map(([l, x]) => `${l} 길 ${pc(x.fields, x.battles)}`).join(' '));
