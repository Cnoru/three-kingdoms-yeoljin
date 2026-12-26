// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 무장기를 재는 일감. off/lab.mjs의 load와 같은 g를 받는다
const off = o => ({ id: 'x', name: '장수', str: 85, lead: 80, int: 80, troop: 'sword', habit: null, lv: 10, skills: [], hp: 200, hpMax: 200, mp: 100, items: [], target: null, ...o });
const side = (o, s) => ({ officers: (Array.isArray(o) ? o : [o]).map(off), troops: (Array.isArray(o) ? o : [o]).map(() => 200), plan: { style: 'base' }, tactic: null, ai: null, spirit: 0, edge: 0, ...s });


const siege = new Set(['gate', 'street', 'hall']);
// 가만히 선 200명(칼 병사, 방진)에게 무장기를 제 자리에서 한 번. cmd: hold 보통 / gather 모임 / scatter 흩어짐. 적장은 무리 속에 있고 다치지 않게 체력이 아주 많다
export function blast(g, j) {
  const skills = [...j.skills], r = new g.Round({ seed: j.q * 13 + 5, zone: { terrain: j.land || 'plain' }, sides: [side({ skills, str: j.str || 85, lead: 85, int: 85, lv: j.lv, hp: 1e6, hpMax: 1e6 }), side({ troop: j.c || 'sword', hp: 1e6, hpMax: 1e6 }, { plan: { style: j.fb || 'base' } })], limit: 999 });
  const o = r.off[0][0], h = g.SKILLS[j.id].shape, k0 = h.k, near = k0 === 'ring' || k0 === 'spin', go = n => { for (let q = 0; q < n; q++) { r.step(); r.ev.length = 0; } };
  r.order(1, 'hold'); if (j.cmd !== 'hold') r.order(1, j.cmd); go(180); const front = Math.min(...r.squads[1].filter(S => Math.abs(S.az) < 15).map(S => S.ax));
  o.x = o.px = near ? front + 4.2 : k0 === 'leap' ? front - 14 : front - 2.7; o.z = o.pz = 0; r.command(0, { t: 'stop' }); go(1); o.fill.fill(1); o.mp = 100;
  const foe = r.off[1][0], h0 = foe.hp, mor = () => r.squads[1].reduce((s, S) => s + S.morale, 0) / 5, m0 = mor(); let a = r.sense.bestAim(0, j.slot);
  if (k0 === 'leap') { const c = r.sense.densest(1, h.r); a = { ax: c.x, az: c.z, n: r.sense.expect(o, j.id, c.x, c.z) }; }
  const did = r.cast(0, j.slot, a.ax, a.az); let n = null, end = 0, hits = 0, first = 0; const T = r.tick, seen = new Set(), live = r.hp.slice(), touched = new Set();
  for (let q = 0; q < 500 && n === null; q++) { r.step(); for (const e of r.ev) { seen.add(e.t); if (e.t === 'hit') { hits++; first ||= r.tick - T; } if (e.t === 'skillend') { n = e.n; end = r.tick - T; } } r.ev.length = 0; for (let i = 0; i < r.n; i++) if (r.team[i] === 1 && r.hp[i] < live[i]) touched.add(i); }
  return { did, n, guess: a.n, touched: touched.size, duel: h0 - foe.hp, mor: m0 - mor(), hits, first, end, seen: [...seen].join() };
}
// 적장 한 명에게 한 번(제 자리, 배운 레벨). run: 달아나는 적장에게
export function single(g, j) {
  const r = new g.Round({ seed: j.q * 31 + 7, zone: { terrain: 'plain' }, sides: [side({ skills: j.skills, str: 85, lead: 85, int: 85, lv: j.lv }, { troops: [40] }), side({ hp: 1000, hpMax: 1000, str: 85, lead: 85, int: 70 }, { troops: [40] })], limit: 999 }), o = r.off[0][0], q = r.off[1][0];
  for (let i = 0; i < 60; i++) { r.step(); r.ev.length = 0; } const h = g.SKILLS[j.id].shape, near = h.k === 'ring' || h.k === 'spin' || h.k === 'arc' || h.k === 'zig'; o.x = -40; o.z = q.z = 0; q.x = o.x + (near ? 6 : h.k === 'foe' ? Math.min(20, h.range - 2) : 14); r.command(0, { t: 'stop' }); r.command(1, { t: 'stop' }); r.step(); r.ev.length = 0; o.fill.fill(1); o.mp = 100;
  const h0 = q.hp, x0 = q.x, did = r.cast(0, j.slot, q.x, q.z), T = r.tick; let end = 0; for (let i = 0; i < 400 && !end; i++) { r.command(0, { t: 'stop' }); r.command(1, { t: 'stop' }); r.step(); for (const e of r.ev) if (e.t === 'skillend') end = r.tick - T; r.ev.length = 0; } for (let i = 0; i < 3; i++) r.step();
  return { did, d: q.from[2], end, stun: Math.max(0, q.stun - r.tick) / 30, slid: Math.hypot(q.x - x0, q.z) };
}
const CASTS = new Set(['cast']);
// 컴퓨터끼리 한 판. a, b: { id, ... } 장수 한 줄. 무장기마다 쓴 횟수, 쓰러뜨린 수, 적장 피해를 센다
export function fight(g, j) {
  const r = new g.Round({ seed: j.seed, zone: { terrain: j.land || 'plain', up: j.land === 'hill' ? j.seed & 1 : null, home: siege.has(j.land) ? 1 : null }, sides: [side(j.a, j.sa), side(j.b, j.sb)], limit: j.limit || 110 });
  for (let t = 0; t < 2; t++) r.brain[t] = new g.Commander(null, t, j.lv ?? 1); if (j.mute) r.off[j.mute[0]][0].fill[j.mute[1]] = -1e6;
  const use = [{}, {}], odd = { dive: 0, dives: 0, empty: 0, selfs: 0, idle: 0, pulls: 0, follow: 0, foes: 0, hit: 0, runs: 0, runhit: 0, voids: 0 }, watch = [], sum = [[0, 0, 0, 0], [0, 0, 0, 0]], S = g.SKILLS;
  while (!r.over && r.tick < 4500) {
    r.step(); const T = r.tick;
    for (const e of r.ev) {
      if (e.t === 'cast') {
        const o = r.off[e.team][e.o || 0], h = S[e.skill].shape, u = use[e.team][e.skill] ||= [0, 0]; u[0]++; const q = r.off[1 - e.team].find(p => !p.out), d = q ? Math.hypot(q.x - o.x, q.z - o.z) : 99;
        if (h.k === 'leap' || h.k === 'zig' || h.k === 'dash') { odd.dives++; watch.push({ k: 'dive', o, T, hp: o.hp }); }
        if (h.k === 'self') { odd.selfs++; const near = r.sense ? r.sense.count(1 - e.team, o.x, o.z, 9) : 0; if (near < 3 && d > 34 && !(o.bow && T - o.stT < 90)) odd.idle++; watch.push({ k: 'self', o, T, n: o.swings || 0, kills: o.kills, q, was: q ? q.dmgIn + 200 - q.hp : 0 }); }
        if (S[e.skill].pull) { odd.pulls++; const can = o.skills.some((id, i) => id !== e.skill && S[id].pow > .3 && S[id].shape.k !== 'foe' && o.fill[i] >= .93 && o.mp >= g.S.costOf(id, i)); if (can) odd.could = (odd.could || 0) + 1; watch.push({ k: 'pull', o, T, team: e.team, can }); }
        if (h.k === 'foe') { odd.foes++; if (q && q.flight >= 0) odd.runs++; watch.push({ k: 'foe', o, T, team: e.team, run: q && q.flight >= 0 }); }
        for (const w of watch) if (w.k === 'pull' && w.o === o && T > w.T && T - w.T < 120 && !w.ok && S[e.skill].pow > .3 && h.k !== 'foe') { w.ok = 1; if (w.can) odd.follow++; }
      }
      if (e.t === 'strike') { const u = use[e.team][e.skill]; if (u) u[1] += e.dmg || 0; for (const w of watch) if (w.k === 'foe' && w.team === e.team && T - w.T < 90 && !w.ok) { w.ok = 1; odd.hit++; if (w.run) odd.runhit++; } }
    }
    r.ev.length = 0;
    for (const w of watch) if (w.k === 'dive' && !w.done) { if (w.o.hp <= 0 && T - w.T < 150) { odd.dive++; w.done = 1; } else if (T - w.T >= 150) w.done = 1; }
  }
  const s = r.stats; r.off.forEach((L, t) => L.forEach(o => o.from.forEach((v, i) => { sum[t][i] += v; })));
  return { w: r.over?.winner ?? -1, how: r.over?.how, sec: r.over?.sec ?? r.tick / 30, dead: [...r.dead], kills: s.map(q => [q.soldiers, q.officer, q.skill, q.arrow, q.dash]), hp: r.off.map(L => Math.max(0, L[0].hp)), fell: r.off.map(L => (L[0].hp <= 0 ? 1 : 0)), casts: r.off.map(L => L[0].casts), use, log: r.skillLog.map(q => [q.id, q.n, q.team]), odd, from: sum };
}
// 사람 흉내(0편)와 컴퓨터(1편). who: charge 돌격만, sane 알맞은 명령, 끝에 Q가 붙으면 무장기도 쓴다
export async function versus(g, j) {
  const r = new g.Round({ seed: j.seed, zone: { terrain: j.land, up: j.land === 'hill' ? j.seed & 1 : null }, sides: [side(j.a, { troops: [j.men] }), side({ ...j.b, skills: j.plain ? [] : j.b.skills }, { troops: [j.men], ai: { level: 1 } })], limit: 110 });
  const sane = new g.BasicBrain(1), q = j.who.endsWith('Q'), charge = j.who.startsWith('charge'); if (!q) sane.skill = () => {}; r.brain[1] = new g.Commander(null, 1, 1);
  r.brain[0] = charge ? { think(r) { if (r.tick % 60 === 10) r.order(0, 'charge'); if (q && r.tick % 12 === 0) sane.skill(r, 0, 0); } } : sane;
  while (!r.over && r.tick < 4500) { r.step(); r.ev.length = 0; } return { w: r.over?.winner ?? -1, how: r.over?.how, sec: r.over?.sec ?? 150, casts: r.off.map(L => L[0].casts), kills: r.stats.map(x => [x.soldiers, x.officer, x.skill]) };
}
// 전투 하나를 끝까지(test/battle.test.mjs의 fight와 같다). 판마다의 결과를 적는다
export async function battle(g, j) {
  const { practiceSetup } = await import('file:///@LAB@/' + j.dir + '/game/practice.js').catch(() => import('file:///@LAB@/dev/game/src/game/practice.js'));
  const S = practiceSetup({ mine: j.mine, foe: j.foe, terrain: j.land, per: 1, plan: { style: 'base' }, tactic: null }, { seed: j.seed, difficulty: j.level }); for (const t of [0, 1]) { const s = S.sides[t]; s.human = j.who !== 'ai' && t === 0; s.plan = { style: 'base' }; s.tactic = null; s.troops = s.troops.map(() => j.men); }
  const b = new g.Battle(S), bouts = []; while (!b.result) {
    for (let t = b.turn(); t !== null; t = b.turn()) b.autoChoose(t); const r = b.begin(), men = [0, 1].map(t => r.squads[t].reduce((a, q) => a + q.n, 0)), o = r.off[1][0], me = r.off[0][0], hp = [me.hp / me.hpMax, o.hp / o.hpMax]; let sk = null;
    while (!r.over) { if (j.who !== 'ai') { sk ||= new g.BasicBrain(1); if (j.who === 'sane') sk.think(r, 0); else { if (r.tick % 60 === 10) r.order(0, 'charge'); if (r.tick % 12 === 0) sk.skill(r, 0, 0); } } r.step(); r.ev.length = 0; if (r.tick > 5000) break; }
    bouts.push({ no: b.no, w: r.over?.winner ?? -1, how: r.over?.how, sec: r.tick / 30, habit: o.habit || '없음', bow: o.bow ? '활' : '칼과 창', mybow: me.bow ? '활' : '칼과 창', land: r.ground.kind, troop: o.troop, men, hp }); b.finish();
  } return { win: b.result.winner, bouts };
}
// 찬 무장기를 아끼지 않고 바로 쓰는 사람(0편)과 컴퓨터(1편). 자리마다 쓴 횟수와 R을 처음 쓴 때
export function spam(g, j) {
  const r = new g.Round({ seed: j.seed, zone: { terrain: j.land, up: null }, sides: [side(j.a, { troops: [200] }), side(j.b, { troops: [200], ai: { level: 1 } })], limit: 110 }), n = [[0, 0, 0, 0], [0, 0, 0, 0]], first = [0, 0]; let o = r.off[0][0]; r.brain[1] = new g.Commander(null, 1, 1);
  r.brain[0] = { think(r) { if (r.tick === 20) r.order(0, 'advance'); if (r.tick % 10) return; for (let i = 0; i < 4; i++) if (r.canCast(0, i, 0)) { const a = r.sense.bestAim(0, i, 0, 5); if (a && (a.n > 1 || a.foe || a.aid > .2 || a.m > 5)) { r.cast(0, i, a.ax, a.az, 0); break; } } } };
  while (!r.over && r.tick < 4500) { r.step(); for (const e of r.ev) if (e.t === 'cast') { n[e.team][e.slot]++; if (e.slot === 3 && !first[e.team]) first[e.team] = r.tick / 30; } r.ev.length = 0; } return { w: r.over?.winner ?? -1, sec: r.over?.sec ?? 150, n, first, mp: r.off.map(L => L[0].mp) };
}
