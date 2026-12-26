// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 조언대로 하는 사람이 천하를 끝까지 하면 몇 해가 걸리는지: node long/unify.mjs <game 폴더> <군주> <씨 수> <해> [난이도] [EDGE] [SAFE]
import { pathToFileURL } from 'node:url'; import path from 'node:path';
const [, , root = 'dev/game', lord = 'liu', n = '4', years = '30', diff = '1', edge = '', safe = ''] = process.argv, at = f => pathToFileURL(path.resolve(root, 'src', f)).href;
const { World } = await import(at('world/world.js')), { playGame } = await import(at('world/autoplay.js')), { T } = await import(at('world/const.js')); if (edge) T.SORTIE_EDGE = +edge; if (safe) T.SORTIE_SAFE = +safe;
const Y = []; for (let k = 0; k < +n; k++) { const t0 = Date.now(), w = World.create({ lord, difficulty: +diff, seats: [{ name: '나' }], seed: 700 + k }), r = playGame(w, 'normal', { years: +years }), t = w.s.tally, y = w.s.day / 360; Y.push(r.end === 'won' ? y : 99); console.log(lord, 700 + k, r.end, y.toFixed(1) + '해', '싸움', t.battles, '이김', t.wins, '길', t.fields, '지킴', t.defends, '얻음', t.taken, '잃음', t.lost, '성', Object.values(w.s.castles).filter(c => c.f === lord).length, '등용', t.recruited, '거절', t.refused, ((Date.now() - t0) / 1000).toFixed(0) + '초'); }
Y.sort((a, b) => a - b); console.log('==', lord, '난이도', diff, '가운데', Y[Y.length >> 1].toFixed(1), '통일', Y.filter(y => y < 99).length + '/' + n);
