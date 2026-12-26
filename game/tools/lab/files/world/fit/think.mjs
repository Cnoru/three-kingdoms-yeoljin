// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 지력으로 싸우는 두 사람과 힘으로 싸우는 두 사람이 들판에서 만나는 견본(fights.json의 think와 think2). 지력으로 싸우는 장수의 무장기만 따로 바뀌면 모두를 섞은 견본에서는 묻혀 버려서 따로 본다
//   node think.mjs <game> make                       두 견본을 다시 만든다. 무장기의 이름이나 배우는 차례가 바뀌었을 때만
//   node think.mjs <game> cmp <real 이름> [think]    빠른 계산과 진짜 전투를 지력으로 싸우는 쪽에서 견준다
// think는 견주기만 하고, 값을 맞출 때는 think2를 쓴다(겹치는 네 사람이 없다). 네 사람 백 묶음이 저마다 모든 레벨에서 싸운다: 레벨마다 다른 짝을 뽑으면 어떤 짝이 뽑혔나에 따라 .06쯤씩 흔들려 레벨끼리 견줄 수 없다
// 능력과 무장기와 병사는 그 레벨의 것, 보물과 계책은 없음. 병사가 같으면 거의 언제나 힘으로 싸우는 둘이 이겨서 그쪽 병사를 반까지 줄여 가며 뽑고, 10레벨에서 빠른 계산이 열에 둘에서 넷, 넷에서 여섯, 여섯에서 여덟로 보는 묶음을 고루 남긴다
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { pathToFileURL } from 'node:url'; import { sets, avg, sd, f2 } from './lib.mjs';
const [, , G, how = 'cmp', name = '', set = 'think'] = process.argv, at = p => import(pathToFileURL(path.resolve(G, 'src', p)).href), { quickBattle } = await at('world/quick.js');
const MAKE = { think: { seed: 29, n: 100, lv: [1, 10, 19, 30] }, think2: { seed: 83, n: 100, lv: [1, 5, 10, 14, 18, 19, 24, 30] } }, BIN = [.2, .4, .6, .8];
const shareOf = (s, t, n) => avg(Array.from({ length: n }, (_, k) => { const r = quickBattle({ ...s, difficulty: 1, sides: s.sides.map(x => ({ ...x, human: false, mine: false })), seed: ((s.seed ?? 1) + Math.imul(k + 1, 2654435761)) >>> 0 }); return r.winner === t ? 1 : r.winner < 0 ? .5 : 0; }));
if (how === 'make') {
  const { World } = await at('world/world.js'), { makeOff } = await at('world/people.js'), { autoArts, menAt } = await at('data/growth.js'), W = ['wide', 'y190'].map(map => World.create({ map, lord: 'liu', seed: 1 }));
  let h = 1; const r = () => (h = Math.imul(h ^ (h >>> 15), 2246822519) + 374761393 >>> 0) / 4294967296, pick = l => l[Math.floor(r() * l.length)], two = l => { const a = pick(l); let b = pick(l); while (b === a) b = pick(l); return [a, b]; };
  const off = (id, L) => { const w = W.find(x => x.s.officers[id]), o = w.s.officers[id]; o.lv = L; o.arts = [...autoArts(id, L)]; o.items = []; o.marks = []; const n = makeOff(w.s, id); return { ...n, hp: n.hpMax, mp: 100, ult: false, post: 'front' }; };
  const base = [...new Set(W.flatMap(w => Object.keys(w.s.officers)))].map(id => off(id, 10)), gap = o => o.int - o.str, WIT = base.filter(o => gap(o) >= 32 && o.int >= 70).map(o => o.id), ARM = base.filter(o => gap(o) <= 0 && o.str >= 70).map(o => o.id);
  const FIELD = sets('check').filter(x => x.s.kind === 'field'), f = new URL('./fights.json', import.meta.url), box = JSON.parse(fs.readFileSync(f, 'utf8')), used = new Set();
  for (const [name, { seed, n, lv }] of Object.entries(MAKE)) {
    const out = [], got = [0, 0, 0]; h = seed; let pair = 0;
    for (let tries = 0; pair < n && tries < 20000; tries++) {
      const wit = two(WIT), arm = two(ARM), key = [...wit, ...arm].sort().join(), t = pair % 2, B = pick(FIELD).s, few = .5 + r() * .5, s0 = Math.floor(r() * 4294967296), attacker = (pair >> 1) % 2; if (used.has(key)) continue;
      const make = L => ({ ...B, seed: (s0 + L * 7919) >>> 0, kind: 'field', wall: 0, per: 2, attacker, sides: (t ? [arm, wit] : [wit, arm]).map((l, k) => { const officers = l.map(id => off(id, L)); return { faction: B.sides[k].faction, human: false, officers, troops: officers.map(() => Math.round(menAt(L) * (k === t ? 1 : few))), folk: 0, plan: null, tactic: null, wit: Math.max(...officers.map(o => o.int)) }; }) });
      const p = shareOf(make(10), t, 60), b = p < BIN[0] || p > BIN[3] ? -1 : p < BIN[1] ? 0 : p < BIN[2] ? 1 : 2; if (b < 0 || got[b] >= Math.ceil(n / 3)) continue;
      got[b]++; used.add(key); for (const L of lv) out.push({ s: make(L), tags: ['lv' + L, 'field'], think: t, lv: L, pair }); pair++;
    }
    box[name] = zlib.gzipSync(JSON.stringify(out), { level: 9 }).toString('base64'); console.log(`${name}: 지력으로 싸우는 장수 ${WIT.length}명, 힘으로 싸우는 장수 ${ARM.length}명에서 ${pair}묶음(${got.join(' ')}) x 레벨 ${lv.join(' ')} = ${out.length}차림, 나온 사람 ${new Set(out.flatMap(x => x.s.sides.flatMap(q => q.officers.map(o => o.id)))).size}명`);
  }
  fs.writeFileSync(f, JSON.stringify(box));
} else {
  const S = sets(set), by = new Map(); for (const l of fs.readFileSync(new URL(`./real-${name}.jsonl`, import.meta.url), 'utf8').split('\n').filter(Boolean)) { const x = JSON.parse(l); if (!by.has(x.i)) by.set(x.i, []); by.get(x.i).push(x.w === S[x.i].think ? 1 : x.w < 0 ? .5 : 0); }
  const L = [...by].map(([i, y]) => ({ lv: S[i].lv, pair: S[i].pair, n: y.length, y: avg(y), q: shareOf(S[i].s, S[i].think, 200) }));
  // 오차는 묶음끼리 흩어진 정도로 센다. 싸움의 운만 세면 반쯤으로 작게 나온다
  const row = (say, l) => { const d = [...new Set(l.map(x => x.pair))].map(p => avg(l.filter(x => x.pair === p).map(x => x.q - x.y))), m = avg(d), e = sd(d) / Math.sqrt(d.length - 1); console.log(`${say.padEnd(8)} ${String(d.length).padStart(3)}묶음 ${String(l.reduce((a, x) => a + x.n, 0)).padStart(4)}번 | 지력으로 싸우는 둘이 이김 ${f2(avg(l.map(x => x.q)))}/${f2(avg(l.map(x => x.y)))} | 어긋남 ${m >= 0 ? '+' : ''}${f2(m)} ±${f2(e)}`); return Math.abs(m) > .06 && Math.abs(m) > 2 * e ? [say] : []; };
  console.log('지력으로 싸우는 둘 대 힘으로 싸우는 둘(빠른 계산/진짜)'); const bad = [...row('모두', L), ...[...new Set(S.map(x => x.lv))].flatMap(v => (L.some(x => x.lv === v) ? row('레벨 ' + v, L.filter(x => x.lv === v)) : []))];
  console.log(bad.length ? `→ .06보다도 오차의 두 배보다도 많이 어긋남: ${bad.join(', ')}` : '→ 레벨마다 .06 안이거나 오차 안');
}
