// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 구운 땅이 지금의 성, 관문, 길과 맞는지 본다. 성이나 길의 자리를 옮긴 뒤에 돌린다(1초). 어긋나면 무엇이 어긋났는지 적고 끝값 1: 그 땅을 bake.mjs로 다시 굽는다
//   node tools/map/check.mjs [게임 폴더]
// 보는 것: 땅을 구울 때의 성과 관문이 지금과 같은 자리에 있는지, 길마다 구워 둔 선이 있고 두 끝이 성에 닿는지, land*.bin의 땅 번호가 성의 차례와 같고 성이 제 땅 위에 서 있는지
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const GAME = path.resolve(process.argv[2] || path.join(import.meta.dirname, '../..')), load = f => import(pathToFileURL(path.join(GAME, f)).href);
const W = await load('src/data/world.js'), { unpack } = await load('src/gfx/world/landload.js'); globalThis.fetch = async u => new Response(fs.readFileSync(path.join(GAME, u)));
let bad = 0; const no = t => { bad++; console.log('  어긋남', t); }, xz = ([lon, lat]) => [(lon - 111.7) * 8.4, (32.85 - lat) * 10], far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
for (const [world, tag] of [['wide', ''], ['small', ''], ['y190', '-190']]) {
  W.useWorld(world); if (W.WORLD !== world) { no(`${world} 판이 없음`); continue; }
  const { SITES, LINES, DOM } = await load(`src/gfx/world/roads${tag}.js`), at = Object.fromEntries(SITES.map((s, i) => [s.id, { ...s, i }])), whole = world !== 'small'; console.log(`${world}: 성 ${W.CASTLES.filter(c => !c.gate).length}, 관문 ${W.CASTLES.filter(c => c.gate).length}, 길 ${W.ROADS.length}, 땅 land${tag}.bin`);
  for (const c of W.CASTLES) { const s = at[c.id], p = xz(c.ll); if (!s) { no(`${c.name}의 자리가 없음`); continue; } if (far([s.x, s.z], p) > .02) no(`${c.name}: 구울 때의 자리에서 ${far([s.x, s.z], p).toFixed(2)} 옮겨짐`); if (!!s.gate !== !!c.gate) no(`${c.name}: 관문인지가 다름`); if (whole && !!s.big !== !!c.big) no(`${c.name}: 크기가 다름`); }
  if (whole) { const have = new Set(W.CASTLES.map(c => c.id)); for (const s of SITES) if (!have.has(s.id)) no(`${s.id}: 땅에는 있고 지금은 없음`); }
  // 작은 판의 길은 큰 판의 길을 이어 붙여 쓴다(geo.js). 나머지는 길마다 제 선이 있어야 한다
  const used = new Set(); if (whole) for (const r of W.ROADS) { const k = LINES[r.a + '-' + r.b] ? r.a + '-' + r.b : r.b + '-' + r.a, l = LINES[k]; if (!l) { no(`${W.CASTLE[r.a].name}에서 ${W.CASTLE[r.b].name}까지의 길이 구워지지 않음`); continue; } used.add(k); const [a, b] = k.split('-'), e = Math.max(far(l.slice(0, 2), [at[a].x, at[a].z]), far(l.slice(-2), [at[b].x, at[b].z])); if (e > .3) no(`${k}: 길의 끝이 성에서 ${e.toFixed(2)} 떨어짐`); }
  if (whole) for (const k of Object.keys(LINES)) if (!used.has(k)) no(`${k}: 구워 두었으나 지금은 없는 길`);
  if (!whole) continue; const d = await unpack({ url: `assets/world/land${tag}.bin`, land: tag }), n = new DataView((await new Response((await fetch(`assets/world/land${tag}.bin`)).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())), head = JSON.parse(new TextDecoder().decode(new Uint8Array(n.buffer, 4, n.getUint32(0, true))));
  if (head.sites.join() !== SITES.map(s => s.id).join()) no(`land${tag}.bin과 roads${tag}.js가 다른 때에 구워짐`);
  for (const c of W.CASTLES) { const s = at[c.id]; if (!s) continue; const i = Math.floor((s.x - DOM.x) / DOM.w * d.wx), j = Math.floor((s.z - DOM.z) / DOM.h * d.wz), r = d.region[j * d.wx + i]; if (c.gate ? r === s.i : r !== s.i) no(`${c.name}: ${c.gate ? '관문인데 제 땅이 있음' : `선 곳의 땅이 ${SITES[r]?.id ?? '없음'}`}`); }
}
console.log(bad ? `어긋난 것 ${bad}: 다시 구울 것` : '모두 맞음'); process.exitCode = bad ? 1 : 0;
