// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 일꾼이 하는 일. g는 엔진 모음, c는 일감
const LANDS = ['plain', 'hill', 'ford', 'forest', 'plain'];
export const rng = s => () => (s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff;
export async function load(dir) {
  const G = 'file:///' + dir + '/', get = f => import(G + f);
  const [of2, ro, co, ai, br, ba, au, sk, of, pr, fl, cm, gr] = await Promise.all(['battle/officers.js', 'battle/round.js', 'battle/const.js', 'battle/ai.js', 'battle/brain.js', 'battle/battle.js', 'battle/auto.js', 'data/skills.js', 'data/officers.js', 'game/practice.js', 'battle/flight.js', 'battle/command.js', 'data/growth.js'].map(get));
  return { Round: ro.Round, C: co, K: co.K, GEO: co.GEO, W: co.W, ST: co.ST, OFF: of2.OFF, FL: fl.FL, Commander: ai.Commander, BasicBrain: br.BasicBrain, best: br.best, Battle: ba.Battle, RULE: ba.RULE, runBattle: au.runBattle, SKILLS: sk.SKILLS, SLOT: sk.SLOT, OFFICERS: of.OFFICERS, OFFICER: of.OFFICER, autoArts: gr.autoArts, practiceSetup: pr.practiceSetup };
}
export function pickN(g, R, n, f = o => o.str + o.lead > 145) { const L = g.OFFICERS.filter(f), out = []; while (out.length < n) { const o = L[Math.floor(R() * L.length)].id; if (!out.includes(o)) out.push(o); } return out; }
export function setup(g, c) {
  const S = g.practiceSetup({ mine: c.mine, foe: c.foe, terrain: c.land || 'plain', defend: c.def, per: c.per || 1, plan: { style: 'base' }, tactic: null }, { seed: c.seed ?? 1, difficulty: c.level ?? 1 });
  for (const t of [0, 1]) {
    const s = S.sides[t]; s.human = !!c.who && c.who !== 'ai' && t === 0; s.plan = { style: c.form?.[t] || (c.land === 'siege' ? 'deep' : 'base') }; s.tactic = c.tactic?.[t] || null; if (c.wit) s.wit = c.wit[t]; if (c.men) s.troops = s.troops.map((_, i) => Array.isArray(c.men) ? c.men[t] : c.men);
    s.officers.forEach((o, i) => { if (c.habit) o.habit = c.habit[t]; if (c.troop?.[t]) o.troop = c.troop[t][i % c.troop[t].length]; if (c.lv) { o.lv = c.lv; o.arts = g.autoArts(o.id, c.lv); } if (c.nosk) o.skills = []; if (c.hp) o.hp = Math.max(1, Math.round(o.hpMax * [c.hp[t]].flat()[i % [c.hp[t]].flat().length])); if (c.str?.[t] !== undefined) o.str = c.str[t]; });
  }
  return S;
}
const near = (r, t, x, z, R) => { let m = 0; for (let i = 0; i < r.n; i++) if (r.team[i] === t && r.hp[i] > 0 && r.st[i] < 9 && (r.x[i] - x) ** 2 + (r.z[i] - z) ** 2 < R * R) m++; return m; };
function line(r, z, w = 9) { let f = -999; for (let i = 0; i < r.n; i++) if (r.team[i] === 0 && r.hp[i] > 0 && r.st[i] < 9 && Math.abs(r.z[i] - z) < w && r.x[i] > f) f = r.x[i]; return f; }
function closest(r, o) { let b = 1e9, j = -1; for (let i = 0; i < r.n; i++) if (r.team[i] === 1 && r.hp[i] > 0) { const d = (r.x[i] - o.x) ** 2 + (r.z[i] - o.z) ** 2; if (d < b) { b = d; j = i; } } return { d: Math.sqrt(b), j }; }
const foeOf = r => r.off[1].find(q => !q.out);
// 무장기를 차는 대로 아무 데나(가장 빽빽한 곳, 적장)
function mash(g, r, o, k = 0) {
  if (o.out || r.tick < 60) return; const c = r.sense.densest(1, 10), q = foeOf(r);
  for (let i = o.skills.length - 1; i >= 0; i--) { if (!r.canCast(0, i, k)) continue; const h = g.SKILLS[o.skills[i]].shape, R = h.k === 'aid' || h.k === 'self' ? 99 : (h.range || h.L || h.r || 15); if (h.k === 'foe') { if (q && Math.hypot(q.x - o.x, q.z - o.z) < h.range) { r.cast(0, i, q.x, q.z, k); return; } continue; } if (h.k === 'aid' || h.k === 'self') { if (o.near > 2) { r.cast(0, i, o.x, o.z, k); return; } continue; } if (Math.hypot(c.x - o.x, c.z - o.z) < R * .9) { r.cast(0, i, c.x, c.z, k); return; } }
}
// 잘 모는 사람(off/bots.mjs의 smart를 옮김)
function smart(g, r, o, m) {
  if (r.tick < 20 || r.tick % 6) return; const foe = foeOf(r), hp = o.hp / o.hpMax, fd = foe ? Math.hypot(foe.x - o.x, foe.z - o.z) : 999, go = (t, x, z) => r.command(0, { t, x, z });
  if (foe && foe.flight >= 0) { r.command(0, { t: 'attack', o: foe.k }); return; }
  if (o.bow) {
    const c = closest(r, o), f = line(r, o.z, 14); if (c.d < 11 || (fd < 13 && foe && !foe.bow)) m.back = r.tick + 24; if (r.tick < (m.back || 0) || hp < .3) { go('move', Math.min(f - 10, o.x - 4), o.z + (o.z > 24 ? -4 : o.z < -24 ? 4 : 0)); return; }
    if (foe && fd < o.range - 2 && foe.hp < foe.hpMax * .35 && near(r, 1, foe.x - 3, foe.z, 4) < 3) { r.command(0, { t: 'attack', o: foe.k }); return; }
    if (c.d < o.range - 1) { r.command(0, { t: 'stop' }); return; } const lim = f + 14; if (c.j >= 0) go('amove', Math.min(lim, r.x[c.j]), r.z[c.j]); return;
  }
  const f0 = line(r, o.z), alone = near(r, 0, o.x, o.z, 8) < 4, c0 = closest(r, o); if (c0.d > 40) { go('move', f0 < -900 ? o.x + 10 : f0 + 1, o.z * .9); return; }
  const cell = new Map(); for (let i = 0; i < r.n; i++) if (r.team[i] === 1 && r.hp[i] > 0 && r.st[i] < 9) { const k = Math.floor((r.x[i] + 162) / 6) * 100 + Math.floor((r.z[i] + 42) / 6); cell.set(k, (cell.get(k) || 0) + 1); }
  let best = null; for (const [k, n] of cell) { const x = Math.floor(k / 100) * 6 - 159, z = (k % 100) * 6 - 39, f = line(r, z), d = Math.hypot(x - o.x, z - o.z), deep = x - f; if (f < -900 || deep > 9) continue; const v = n - d * .12 - Math.max(0, deep - 4) * .6; if (!best || v > best.v) best = { v, x, z, n, f, d }; }
  if (hp < .35) { go('move', Math.min(o.x, f0 - 16), o.z); return; } if (alone && o.near > 5) { go('move', f0 - 3, o.z); return; }
  if (foe && fd < 14 && (foe.hp / foe.hpMax < hp + (o.str - foe.str) * .02 - .02) && foe.x - f0 < 9) { r.command(0, { t: 'attack', o: foe.k }); if (fd > 5 && fd < 13 && r.tick >= o.dashCd) go('dash', foe.x, foe.z); return; }
  if (foe && fd < 9 && foe.hp / foe.hpMax > hp + .25) { go('move', f0 - 9, o.z + (o.z > foe.z ? 6 : -6)); return; }
  if (!best) { go('amove', f0 < -900 ? o.x + 10 : f0 + 1, o.z); return; }
  if (best.n >= 5 && best.d > 5 && best.d < 14 && r.tick >= o.dashCd && hp > .5) { go('dash', best.x, best.z); return; }
  const tx = Math.min(best.f + 1, best.x - 2.6); if (Math.hypot(tx - o.x, best.z - o.z) < 3.2) r.command(0, { t: 'stop' }); else if (o.near < 2) go('move', tx, best.z); else go('amove', tx, best.z);
}
const front = (r, t) => { let f = -1e9; for (const S of r.squads[t]) if (S.n > 0) f = Math.max(f, S.ax * S.dir); return f; };
// 사람 흉내. (g, r, o, m) m은 판마다 새 기억
export const PLAY = {
  // 아무것도 하지 않는다. 병사는 버티고 장수는 스스로 싸운다. 무장기도 쓰지 않는다
  noop() {},
  // F(알아서)로 두고 무장기도 눌러 주지 않지만 전진만 한 번 누른다
  adv(g, r) { if (r.tick === 15) r.order(0, 'advance'); },
  // 병사 명령 없이 F, 무장기만 차는 대로
  fskill(g, r, o, m) { if (r.tick === 15) r.order(0, 'advance'); if (r.tick % 12 === 0) (m.b ||= new g.BasicBrain(1)).skill(r, 0, 0); },
  charge(g, r, o, m) { if (r.tick % 60 === 10) r.order(0, 'charge'); if (r.tick % 12 === 0) (m.b ||= new g.BasicBrain(1)).skill(r, 0, 0); },
  sane(g, r, o, m) { (m.b ||= new g.BasicBrain(1)).think(r, 0); },
  // 장수를 잘 몰고 알맞게 명령하고 무장기도 제때
  good(g, r, o, m) { (m.b ||= new g.BasicBrain(1)).think(r, 0); if (!o.out && o.flight < 0) smart(g, r, o, m); if (r.tick % 12 === 0 && !o.out && r.tick > 40) { const d = o.driven; o.driven = false; m.b.skill(r, 0, 0); o.driven = d; } },
  // 아이처럼: 뭉친 적에게 공격하며 가고, 차는 대로 무장기, 전진과 돌격을 가끔
  child(g, r, o, m) { if (o.out) return; if (r.tick === 30) r.order(0, 'advance'); if (r.tick > 300 && r.tick % 450 === 0) r.order(0, 'charge'); if (r.tick % 45 === 0 && o.flight < 0) { const q = foeOf(r), c = r.sense.densest(1, 10); if (q && Math.hypot(q.x - o.x, q.z - o.z) < 25) r.command(0, { t: 'attack', o: q.k }); else r.command(0, { t: 'amove', x: c.x, z: c.z }); } if (r.tick % 15 === 0) mash(g, r, o); },
  // 아무렇게나: 1초마다 아무 데나 누르고, 4초마다 아무 명령, 무장기는 아무 데나
  random(g, r, o, m) {
    m.R ||= rng(r.seed ^ 77); if (o.out) return; if (r.tick % 30 === 0) { const a = m.R() * 6.283, d = 5 + 30 * m.R(); r.command(0, m.R() < .5 ? { t: 'move', x: o.x + Math.cos(a) * d + 6, z: o.z + Math.sin(a) * d } : { t: 'amove', x: o.x + Math.cos(a) * d + 6, z: o.z + Math.sin(a) * d }); }
    if (r.tick % 120 === 30) r.order(0, ['hold', 'advance', 'charge', 'scatter', 'gather', 'advance', 'charge'][Math.floor(m.R() * 7)]); if (r.tick % 30 === 15) { const i = Math.floor(m.R() * 4), c = r.sense.densest(1, 10); if (r.canCast(0, i)) r.cast(0, i, c.x + (m.R() - .5) * 40, c.z + (m.R() - .5) * 30); }
  },
  // 장수 혼자 곧장 적장에게 달려가 끝까지 친다(병사는 전진)
  duel(g, r, o, m) { if (o.out) return; if (r.tick === 15) r.order(0, 'charge'); const q = foeOf(r); if (q && r.tick % 10 === 0 && o.flight < 0) { r.command(0, { t: 'attack', o: q.k }); const d = Math.hypot(q.x - o.x, q.z - o.z); if (d > 6 && d < 16 && r.tick >= o.dashCd) r.command(0, { t: 'dash', x: q.x, z: q.z }); } if (r.tick % 15 === 0) mash(g, r, o); },
  // 장수는 맨 뒤 구석에 숨고 병사만 돌격
  hide(g, r, o, m) { if (o.out) return; if (r.tick % 60 === 10) r.order(0, 'charge'); if (r.tick === 5) r.command(0, { t: 'move', x: -g.W / 2 + 6, z: 30 }); },
  // 장수는 뒤에서 멀리 닿는 무장기만 쓰고 병사는 버티기
  sniper(g, r, o, m) { if (o.out) return; if (r.tick === 5) r.order(0, 'hold'); if (r.tick % 10 === 0 && o.flight < 0) { const c = closest(r, o); if (c.d < 24) r.command(0, { t: 'move', x: Math.max(-g.W / 2 + 4, o.x - 12), z: o.z }); else if (c.d > 60) r.command(0, { t: 'stop' }); } if (r.tick % 12 === 0) mash(g, r, o); },
  // 활 장수 뒷걸음: 병사는 물러나기, 장수는 거리를 두고 쏜다
  kite(g, r, o, m) { if (o.out) return; if (r.tick === 5) r.order(0, 'hold'); if (r.tick % 5 === 0 && o.flight < 0) { const c = closest(r, o); if (c.d < o.range * .62) { m.run = r.tick + 20; } if (r.tick < (m.run || 0)) { const wall = o.x < -g.W / 2 + 12; r.command(0, wall ? { t: 'move', x: o.x + 4, z: o.z > 0 ? -34 : 34 } : { t: 'move', x: o.x - 14, z: o.z }); } else r.command(0, { t: 'stop' }); } if (r.tick % 12 === 0) mash(g, r, o); },
  // 버티기만
  hold(g, r, o, m) { if (r.tick === 5) r.order(0, 'hold'); if (r.tick % 12 === 0) (m.b ||= new g.BasicBrain(1)).skill(r, 0, 0); },
  // 달아났다 돌아서기를 되풀이한다
  bait(g, r, o, m) { if (o.out) return; const T = r.tick; m.s ||= 0; if (T % 12 === 0) (m.b ||= new g.BasicBrain(1)).skill(r, 0, 0); if (T < 300) { if (T === 15) r.order(0, 'advance'); return; } const c = closest(r, o); if (m.s === 0 && c.d < 12) { r.order(0, 'retreat'); m.s = 1; m.t = T; } else if (m.s === 1 && T > m.t + 12) { r.order(0, 'retreat'); m.s = 2; m.t = T; } else if (m.s === 2 && (T > m.t + 120 || o.away < 25)) { r.order(0, 'charge'); m.s = 3; m.t = T; } else if (m.s === 3 && T > m.t + 180) m.s = 0; },
  // 옆으로 돌아 적의 뒤를 치는 장수
  flank(g, r, o, m) { if (o.out) return; if (r.tick === 15) r.order(0, 'advance'); if (r.tick % 10 === 0 && o.flight < 0) { const f = front(r, 1), z = 34; if (!m.in) { if (o.x < -f - 12) r.command(0, { t: 'move', x: -f + 30 > 150 ? 150 : -f + 34, z }); if (o.x > -f + 24) m.in = 1; } else { const c = r.sense.densest(1, 10); r.command(0, { t: 'amove', x: c.x, z: c.z }); } } if (r.tick % 15 === 0) mash(g, r, o); },
  // 제자리에서 시간만 끈다: 장수가 구석을 빙빙 돈다
  stall(g, r, o, m) { if (o.out) return; if (r.tick === 5) r.order(0, 'hold'); if (r.tick % 15 === 0 && o.flight < 0) { const c = closest(r, o); if (c.d < 22) { m.a = (m.a || 0) + 1; const P = [[-150, -33], [-150, 33], [-60, 33], [-60, -33]][m.a >> 2 & 3]; r.command(0, { t: 'move', x: P[0], z: P[1] }); } } },
  // 장수도 병사도 모두 돌격하면서 무장기를 차는 대로 마구
  mash(g, r, o, m) { if (o.out) return; if (r.tick % 60 === 10) r.order(0, 'charge'); if (r.tick % 10 === 0) mash(g, r, o); },
  // 맞붙고 8초 뒤에 V를 두 번 눌러 달아난다. 그 뒤로는 그대로 둔다
  vv(g, r, o, m) { if (o.out) return; PLAY.sane(g, r, o, m); if (!m.c && r.sqs.some(s => s.engF > .1)) m.c = r.tick; if (m.c && r.tick === m.c + 240) { m.hp = o.hp / o.hpMax; m.aw = o.x + g.GEO.exit; r.order(0, 'retreat'); } if (m.c && r.tick === m.c + 255) { r.order(0, 'retreat'); r.mine = { hp: m.hp, away: m.aw, fl: o.flight }; } },
  // 전군 철수(물러난다는 창의 단추)
  wd(g, r, o, m) { if (o.out) return; PLAY.sane(g, r, o, m); if (!m.c && r.sqs.some(s => s.engF > .1)) m.c = r.tick; if (m.c && r.tick === m.c + 240) { r.mine = { hp: o.hp / o.hpMax, away: o.x + g.GEO.exit }; r.order(0, 'withdraw'); } },
  // Q만
  qonly(g, r, o, m) { if (o.out) return; if (r.tick === 15) r.order(0, 'advance'); if (r.tick % 10 === 0 && r.canCast(0, 0)) { const c = r.sense.densest(1, 10); r.cast(0, 0, c.x, c.z); } },
};
// 전투를 끝까지(one이면 첫 판만). 지켜야 할 것을 함께 본다
export function fight(g, c) {
  const S = setup(g, c), b = new g.Battle(S), bad = [], L = [], RISE = Object.keys(g.SKILLS).filter(k => g.SKILLS[k].shape.revive || g.SKILLS[k].aid?.revive), chk = !!c.check; let ticks = 0;
  while (!b.result) {
    for (let t = b.turn(); t !== null; t = b.turn()) b.autoChoose(t); const pre = b.sides.map(s => s.troops.slice()), preHp = b.sides.map(s => s.state.map(q => q.hp)), P = b.picks.map(p => [...p]); const r = b.begin(), m = {}, o = r.off[0][0];
    if (c.edge) c.edge(r);
    const q = { land: r.ground.kind, up: r.ground.up, def: r.ground.def, met: 0, pre: null, cast: [[0, 0, 0, 0], [0, 0, 0, 0]], sk: [0, 0], flee: [-1, -1], why: ['', ''], rose: 0, says: {}, away0: [0, 0], arrow: null };
    let men = [r.men(0), r.men(1)], hp = r.off.map(l => l.map(x => x.hp)), rose = [false, false];
    for (const t of [0, 1]) P[t].forEach((i, k) => { let n = 0; for (let j = 0; j < r.n; j++) if (r.team[j] === t && r.sqs[r.sq[j]].k === k && r.hp[j] > 0) n++; if (n > pre[t][i]) bad.push(`판 시작 병사 ${pre[t][i]}→${n}`); if (r.off[t][k].hp > preHp[t][i] + 1e-6) bad.push('판 시작 체력 늘어남'); });
    const lim = (r.limit + 30) * 30;
    while (!r.over && r.tick < lim) {
      if (c.who && c.who !== 'ai') PLAY[c.who](g, r, o, m); if (c.who2 && c.who2 !== 'ai') { /* 자리 비움 */ }
      r.step(); for (const e of r.ev) { if (e.t === 'cast') q.cast[e.team][e.slot]++; else if (e.t === 'skillend') q.sk[e.team] += e.n; else if (e.t === 'flee') { if (q.flee[e.team] < 0) { q.flee[e.team] = r.tick / 30; q.why[e.team] = e.why; q.away0[e.team] = e.left; } } else if (e.t === 'say') q.says[e.key + e.team] = 1; else if (e.t === 'hit' && RISE.includes(e.skill) && e.n > 0) { rose[e.team] = true; q.rose += e.n; } } r.ev.length = 0;
      if (!q.met) { if (r.sqs.some(s => s.engF > .1)) { q.met = r.tick / 30; q.pre = [r.dead[0], r.dead[1]]; q.arrow = [r.stats[0].arrow, r.stats[1].arrow]; } }
      if (chk) { const now = [0, 0]; for (let j = 0; j < r.n; j++) if (r.hp[j] > 0) { now[r.team[j]]++; if (!(Math.abs(r.x[j]) < g.W / 2 + 6) || !(Math.abs(r.z[j]) < 45)) { if (bad.length < 9) bad.push(`병사 자리 밖 x${r.x[j].toFixed(1)} z${r.z[j].toFixed(1)} st${r.st[j]} ${r.ground.kind} T${r.tick}`); } } for (const t of [0, 1]) { if (now[t] > men[t] && !rose[t]) bad.push(`병사 늘어남 ${t}편 ${men[t]}→${now[t]} T${r.tick}`); men[t] = now[t]; r.off[t].forEach((x, k) => { if (x.hp > hp[t][k] + 1e-6) bad.push(`장수 체력 늘어남 ${x.id} ${hp[t][k].toFixed(1)}→${x.hp.toFixed(1)}`); if (!(x.x === x.x) || !(x.hp === x.hp)) bad.push('NaN 장수'); hp[t][k] = x.hp; }); } rose = [false, false]; }
    }
    if (!r.over) { bad.push(`끝나지 않음 ${r.tick / 30}초`); break; }
    ticks += r.tick; const T = r.tick / 30, w = r.over.winner, lo = w >= 0 ? r.off[1 - w][0] : null;
    L.push({ w, how: r.over.how, held: r.over.held, sec: T, ...q, left: r.over.left, n0: r.men0.slice(), hp: r.off.map(l => +(l[0].hp / l[0].hpMax).toFixed(2)), ty: r.off.map(l => l[0].troop), id: r.off.map(l => l[0].id), hab: r.off.map(l => l[0].habit), str: r.off.map(l => l[0].str), kills: r.off.map(l => l[0].kills), stats: r.stats.map(s => ({ ...s })), mine: r.mine, fell: r.off.map(l => l.some(x => x.why === 'fall')), loser: lo ? { why: lo.why, flew: lo.flight >= 0 } : null, log: (r.skillLog || []).map(x => [x.slot, x.n, x.team, x.id]), bow: r.off.map(l => l[0].bow) });
    b.finish(); if (c.one) break; if (b.no > 12) { bad.push('판이 열둘을 넘음'); break; }
  }
  return { win: b.result ? b.result.winner : L[0].w, how: b.result?.how, rounds: b.no, L, bad: bad.slice(0, 6), front: b.front, ticks, troops: b.result?.troops, hpEnd: b.result?.hp };
}
// 이어 하기: 판마다 저장했다 불러온 것과 그대로 이어간 것이 같은가
export function resume(g, c) {
  const go = (b, stop) => { while (!b.result && b.no < stop) { for (let t = b.turn(); t !== null; t = b.turn()) b.autoChoose(t); const r = b.begin(); while (!r.over) { r.step(); r.ev.length = 0; } b.finish(); } return b; };
  const full = go(new g.Battle(setup(g, c)), 99), out = [], A = JSON.stringify(full.result); for (let k = 0; k < full.no; k++) { const b = go(new g.Battle(setup(g, c)), k), j = JSON.parse(JSON.stringify(b.save())), x = go(g.Battle.load(j), 99); out.push(JSON.stringify(x.result) === A); } return { ok: out, rounds: full.no, how: full.result.how };
}
const off = o => ({ id: 'x', name: '장수', str: 85, lead: 80, int: 60, troop: 'sword', habit: null, lv: 10, skills: [], hp: 200, hpMax: 200, mp: 100, items: [], target: null, ...o });
// 같은 장수끼리 진, 병종, 땅만 다르게. sk이면 무장기 네 개
export function bout(g, j) {
  const mk = t => { const o = off({ id: 'o' + t, troop: (t ? j.c : j.a) || 'sword', weapon: 'glaive', ...(j.off || {}), ...((t ? j.oc : j.oa) || {}) }); if (j.kit) o.skills = g.OFFICER[j.kit].skills.slice(0, 4); return { officers: [o], troops: [j.men || 200], full: [j.men || 200], plan: { style: (t ? j.fb : j.fa) || 'base' }, tactic: null, ai: { level: 1 }, spirit: 0, edge: 0 }; };
  const siege = ['gate', 'street', 'hall'].includes(j.land), r = new g.Round({ seed: j.seed, zone: { terrain: j.land || 'plain', up: j.up ?? null, home: j.home ?? (siege ? 1 : null), wall: 60, broken: !!j.broken, thin: 1 }, sides: [mk(0), mk(1)], limit: g.RULE.limit });
  r.brain[0] = new g.Commander(null, 0, 1); r.brain[1] = new g.Commander(null, 1, 1); let met = 0, pre = [0, 0]; const cast = [[0, 0, 0, 0], [0, 0, 0, 0]];
  while (!r.over && r.tick < 5000) { r.step(); for (const e of r.ev) if (e.t === 'cast') cast[e.team][e.slot]++; r.ev.length = 0; if (!met && r.sqs.some(s => s.engF > .1)) { met = r.tick / 30; pre = [r.dead[0], r.dead[1]]; } }
  return { w: r.over?.winner ?? -9, how: r.over?.how, sec: r.tick / 30, met, pre, left: r.over?.left, st: r.stats.map(s => ({ ...s })), cast };
}
// 장수 혼자 대 병사 men명 (tmp-arena/jobs.mjs의 one과 같다)
export function one(g, j) {
  const hp = Math.round(120 + .5 * j.str + 4 * j.lv), mix = j.mix || ['sword', 'spear'], m = j.men || 100, tr = mix.map((_, k) => Math.floor(m / mix.length) + (k < m % mix.length ? 1 : 0)), S = (officers, troops) => ({ officers, troops, full: troops, plan: { style: 'base' }, tactic: null, ai: null, spirit: 0, edge: 0 });
  const r = new g.Round({ seed: j.seed, zone: { terrain: 'plain' }, sides: [S([off({ id: 'a', str: j.str, lv: j.lv, hp, hpMax: hp, weapon: j.weapon || 'glaive' })], [1]), S(mix.map((t, k) => off({ id: 'f' + k, troop: t, lead: 75, lv: j.lv })), tr)], limit: 9999 }), o = r.off[0][0];
  for (let i = 0; i < r.n; i++) if (r.team[i] === 0) r.hurt(i, 999, 1); for (const q of r.off[1]) { q.out = true; q.absent = true; } r.judge = () => { if (r.tick % 15 === 0) { r.ringed(); r.join(); } };
  let from = 0, hit = 0, kill = 0; r.order(1, 'charge'); while (o.hp > 0 && r.men(1) > 0 && r.tick < 4200) { if (r.tick === 15) r.command(0, { t: 'amove', x: 60, z: 0 }); r.step(); if (!from && o.near >= 3) from = r.tick; for (const e of r.ev) if (e.t === 'swing' && e.team === 0 && e.n) { hit += e.n; kill += e.kill; } r.ev.length = 0; }
  return { kills: o.kills, hp: Math.max(0, o.hp), sec: (r.tick - (from || 0)) / 30, hit, kill, left: r.men(1) };
}
// 활 든 장수가 정말 쏘나. mode: auto 스스로, attack 사람이 적장을 골라 공격, amove 사람이 땅을 눌러 공격하며 가기
export function bowoff(g, j) {
  const S = setup(g, { mine: [j.id], foe: [j.foe || 'xuhuang'], seed: j.seed, land: 'plain', who: j.mode === 'auto' ? null : 'noop', nosk: true, men: 200 }), b = new g.Battle(S); for (let t = b.turn(); t !== null; t = b.turn()) b.autoChoose(t); const r = b.begin(), o = r.off[0][0], c = {}, d = []; let hits = 0;
  while (!r.over && r.tick < 3000) { if (j.mode !== 'auto') { if (r.tick === 15) r.order(0, 'advance'); if (r.tick % 30 === 20) { const q = r.off[1][0]; r.command(0, j.mode === 'attack' ? { t: 'attack', o: q.k } : { t: 'amove', x: Math.min(140, o.x + 30), z: o.z }); } }
    r.step(); for (const e of r.ev) if (e.team === 0 && ['shot', 'swing', 'shothit'].includes(e.t)) { c[e.t] = (c[e.t] || 0) + 1; if (e.t === 'shot') { let m = 1e9; for (let i = 0; i < r.n; i++) if (r.team[i] === 1 && r.hp[i] > 0) m = Math.min(m, Math.hypot(r.x[i] - o.x, r.z[i] - o.z)); d.push(m); } } r.ev.length = 0; }
  d.sort((a, b2) => a - b2); return { id: o.id, bow: o.bow, range: o.range, c, d: d.length ? [d[Math.floor(d.length * .1)], d[d.length >> 1], d[Math.floor(d.length * .9)]].map(x => +x.toFixed(0)) : null, kills: o.kills, hp: +(o.hp / o.hpMax).toFixed(2), w: r.over?.winner, sec: r.tick / 30 };
}
