// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 사람이 손을 거의 대지 않는 전투를 화면 없이 돌린다. fight.js의 lead와 mates를 그대로 흉내 낸다
// node long/lone.mjs none|advance|charge|both [씨 수] [처음 씨]
import fs from 'node:fs';
const S = '../dev/game/src/';
const { Battle } = await import(S + 'battle/battle.js'), { World } = await import(S + 'world/world.js'), { Commander } = await import(S + 'battle/ai.js'), { best } = await import(S + 'battle/brain.js');
const how = process.argv[2] || 'none', N = +(process.argv[3] || 5), from = +(process.argv[4] || 0);
const j = JSON.parse(fs.readFileSync('saves/auto-1.json', 'utf8')), w = World.load(j.world); let ev = null;
for (let i = 0; i < 40 && !ev; i++) for (const e of w.advance(1)) if (e.t === 'battle') ev = e;
const set = w.battleSetup(ev); let win = 0, cast = 0, time = 0, rounds = 0;
for (let s = from; s < from + N; s++) {
  const b = new Battle({ ...set, seed: (set.seed || 1) + s * 7919, sides: set.sides.map((x, i) => ({ ...x, human: i === 0 })) }), L = []; let led = false;
  for (let no = 0; no < 9 && !b.result; no++) {
    for (let t = b.turn(); t !== null; t = b.turn()) { if (!b.no && t === 0 && b.order0 !== false) b.choose(t, 0, b.per > 1 ? 1 : undefined); else b.autoChoose(t); }
    const r = b.begin(), z = b.zones?.[b.front]?.terrain, old = r.brain[0], C = new Commander(b, 0, 1); C.plain = true; C.mute = k => k !== 0; let full = [0, 0, 0, 0], n = 0;
    r.brain[0] = { cap: null, think: (R, T) => { old?.think(R, T); if (!led && R.tick >= 60) C.think(R, T); } };
    while (!r.over) {
      if (how !== 'none' && r.tick === 90) { led = true; r.off[0][0].stance = null; r.order(0, how === 'both' ? 'advance' : how); } if (how === 'both' && r.tick === 540) r.order(0, 'charge');
      if (led && r.tick % 12 === 0) { const o = r.off[0][0]; if (!o.out) { const c = best(r, o, full, .06); if (c && c.v > 1 && r.tick - full[c.i] >= 120) r.cast(0, c.i, c.a.ax, c.a.az, 0); } }
      const e0 = r.ev.length; r.step(); for (const e of r.ev) if (e.t === 'cast' && e.team === 0 && !e.seen) { e.seen = 1; n++; } if (r.ev.length > 300) r.ev.length = 0;
    }
    b.finish(); cast += n; time += r.tick / 30; rounds++; L.push(`${z} ${(r.tick / 30).toFixed(0)}초 ${r.men(0) | 0}:${r.men(1) | 0} 무장기 ${n}`);
  }
  if (b.result.winner === 0) win++; console.log(how, '씨', s, b.result.winner === 0 ? '이김' : '짐', b.result.how, '쓰러진 우리 장수', b.result.fallen[0].join(',') || '없음', '|', L.join(' / '));
}
console.log(`== ${how}: ${win}/${N} 이김, 한 판에 무장기 ${(cast / rounds).toFixed(1)}번, 한 판 ${(time / rounds).toFixed(0)}초`);
