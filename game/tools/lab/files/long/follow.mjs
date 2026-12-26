// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 장수를 직접 몰 때, 앞장선 장수를 병사들이 따라붙게 하면 얼마나 나아지나. 비슷한 상대, 여섯 땅, 편을 바꿔서
//   node long/follow.mjs dir=long/fsfin how=none,hand2,hand2F,hand3,hand3F n=96 th=6 sec=60 level=1
import { SP, pc, er, med, args } from '../prules/pool.mjs'; import { load, pickN, rng, setup } from '../prules/j.mjs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { fileURLToPath } from 'node:url';
const A = isMainThread ? args() : workerData, dir = A.dir || 'long/fsfin', g = await load(SP + dir), LANDS = ['plain', 'hill', 'ford', 'forest', 'bridge', 'siege'];
const V = w => w < 0 ? .5 : w === 0 ? 1 : 0;
function mash(r, o) { if (r.tick < 60) return; const c = r.sense.densest(1, 10), q = r.off[1].find(x => !x.out); for (let i = o.skills.length - 1; i >= 0; i--) { if (!r.canCast(0, i, 0)) continue; const h = g.SKILLS[o.skills[i]].shape, R = h.k === 'aid' || h.k === 'self' ? 99 : (h.range || h.L || h.r || 15); if (h.k === 'foe') { if (q && Math.hypot(q.x - o.x, q.z - o.z) < h.range) { r.cast(0, i, q.x, q.z, 0); return; } continue; } if (h.k === 'aid' || h.k === 'self') { if (o.near > 2) { r.cast(0, i, o.x, o.z, 0); return; } continue; } if (Math.hypot(c.x - o.x, c.z - o.z) < R * .9) { r.cast(0, i, c.x, c.z, 0); return; } } }
const front = r => { let f = -999; for (const S of r.squads[0]) if (S.n > 0) f = Math.max(f, S.cx); return f; }, foeFront = r => { let f = 999; for (const S of r.squads[1]) if (S.n > 0) f = Math.min(f, S.cx); return f; };
function go({ mine, foe, seed, land, how, level = 1, lv }) {
  const S = setup(g, { mine, foe, seed, land, who: 'me', men: 200, level, lv }), b = new g.Battle(S); for (let t = b.turn(); t !== null; t = b.turn()) { if (t === 0) b.choose(0, 0); else b.autoChoose(t); }
  const F = how.endsWith('F') ? 1 : how.endsWith('G') ? 2 : how.endsWith('H') ? 3 : 0, hand = how.replace(/[FGH]$/, ''), r = b.begin(), old = r.brain[0], C = new g.Commander(b, 0, 1); C.plain = true; let drove = false, lastF = -999, ahead = 0, ticks = 0; C.mute = k => hand !== 'none';
  r.brain[0] = { cap: null, think: (R, T) => {
    old?.think(R, T); if (R.tick < 60) return; const o = R.off[0][0], e = foeFront(R), f = front(R);
    // 앞장선 장수를 따라붙는다
    if (F && drove && !o.out && o.flight < 0 && f > -900 && e < 900) {
      const lead = o.x - f, gap = e - f, s = R.sense.state(0, 0);
      if (lead > (F === 3 ? 0 : 5) && e - o.x < 30 && gap > 4) { const cap = C.caps?.[0]; if (cap) { const want = s.stamina > (F === 2 ? 45 : 25) ? 'charge' : 'advance'; cap.go(R, want, 1.5); cap.lock = T + 45; } }
    }
    C.think(R, T);
  } };
  while (!r.over && r.tick < 5000) {
    const o = r.off[0][0];
    if (hand !== 'none' && r.tick % 45 === 0 && r.tick > 20 && !o.out && o.flight < 0) { if (!drove) { drove = true; r.order(0, 'advance'); } const near = hand === 'hand3' ? front(r) : 1e9, q = r.off[1].find(x => !x.out), c = r.sense.densest(1, 10); if (hand === 'duel') { if (q) r.command(0, { t: 'attack', o: q.k }); } else if (hand === 'hand3' && o.x > near + 14) r.command(0, { t: 'move', x: near, z: o.z }); else if (q && Math.hypot(q.x - o.x, q.z - o.z) < 25) r.command(0, { t: 'attack', o: q.k }); else r.command(0, { t: 'amove', x: Math.min(c.x, near + 12), z: c.z }); }
    if (hand !== 'none' && r.tick % 15 === 0 && !o.out) mash(r, o);
    if (r.tick % 15 === 0 && !o.out && foeFront(r) - o.x < 30) { ticks++; if (o.x - front(r) > 15) ahead++; }
    r.step(); r.ev.length = 0;
  }
  return { w: r.over?.winner ?? -1, sec: r.tick / 30, ahead: ahead / Math.max(1, ticks), men: r.men(0) | 0, fell: r.off[0][0].out ? 1 : 0 };
}
if (!isMainThread) { const out = [], T0 = Date.now(); for (let q = workerData.k; q < workerData.n; q += workerData.th) { if (Date.now() - T0 > workerData.sec * 1000) break; const p = pickN(g, rng((q >> 1) * 77 + 21 + (+workerData.s || 0) * 1009), 2), m = q & 1; for (const how of workerData.how.split(',')) out.push({ how, land: LANDS[(q >> 1) % 6], ...go({ mine: [p[m]], foe: [p[1 - m]], seed: q * 17 + 5, land: LANDS[(q >> 1) % 6], how, level: +(workerData.level ?? 1) }) }); } parentPort.postMessage(out); }
else {
  const th = +(A.th || 4), n = +(A.n || 96), how0 = A.how || 'none,hand2,hand2F,hand3,hand3F', R = (await Promise.all(Array.from({ length: th }, (_, k) => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { ...A, k, th, n, sec: +(A.sec || 60), how: how0 } }); w.on('message', ok); w.on('error', no); })))).flat();
  for (const how of how0.split(',')) { const L = R.filter(q => q.how === how), w = L.reduce((a, q) => a + V(q.w), 0); console.log(how.padEnd(6), '난이도', A.level ?? 1, '이김', pc(w, L.length) + '±' + er(w, L.length), `(${L.length})`, '길이', med(L.map(q => q.sec)).toFixed(0) + '초', '혼자 앞선 때', (100 * L.reduce((a, q) => a + q.ahead, 0) / L.length).toFixed(0) + '%', '장수 쓰러짐', pc(L.filter(q => q.fell).length, L.length), '| 땅', LANDS.map(l => { const M = L.filter(q => q.land === l); return l + ' ' + pc(M.reduce((a, q) => a + V(q.w), 0), M.length); }).join(' ')); }
  process.exit(0);
}
