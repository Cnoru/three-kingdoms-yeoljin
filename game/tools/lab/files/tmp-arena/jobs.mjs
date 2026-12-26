// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 일꾼이 하는 일들. g는 load()가 준 것, j는 일감
const off = o => ({ id: 'x', name: '장수', str: 85, lead: 80, int: 60, troop: 'sword', habit: null, lv: 10, skills: [], hp: 200, hpMax: 200, mp: 100, items: [], target: null, ...o });
// j: { a, c 병종, fa, fb 진의 밑그림(plan.js의 STYLES), land, up, home, men, seed, ai: 'cmd'|'basic'|null, ca, cb 한 가지 명령만, skills, habit, sa, sb, lv }
export function mk(g, j) {
  const m = Array.isArray(j.men) ? j.men : [j.men || 200, j.men || 200], sides = [0, 1].map(t => ({ officers: [off({ id: 'o' + t, troop: (t ? j.c : j.a) || 'sword', str: (t ? j.sb : j.sa) ?? 85, skills: j.skills?.[t] || (j.sk ? [j.sk] : []), habit: j.habit?.[t] ?? null })], troops: [m[t]], full: [m[t]], plan: { style: (t ? j.fb : j.fa) || 'base' }, tactic: null, ai: null, spirit: 0, edge: 0 }));
  const siege = j.land === 'gate' || j.land === 'street' || j.land === 'hall';
  const r = new g.Round({ seed: j.seed, zone: { terrain: j.land || 'plain', up: j.up ?? null, home: j.home ?? (siege ? 1 : null), wall: j.wall ?? 60, broken: !!j.broken, thin: 1 }, sides, limit: j.limit || g.RULE?.limit || 110 });
  // 컴퓨터 장수만 스스로 달아난다: 두 편을 모두 컴퓨터로 친다(난이도의 유불리는 두 편이 같으면 없다). noquit이면 끝까지 싸운다
  if (!j.noquit) for (const s of sides) s.ai = { level: j.lv ?? 1 };
  const brain = (t, c) => { if (c === 'burst') { let met = 0, cmd = ''; const go = (R, T, x) => { if (x !== cmd) R.order(T, cmd = x); }; return { think(R, T) { if (R.tick < 15 || R.tick % 10) return; const q = R.sense.state(T); if (q.engaged > .1 && !met) met = R.tick; if (!met) go(R, T, q.gap < (q.type === 3 ? 42 : 24) ? 'charge' : 'advance'); else if (R.tick - met > 90) go(R, T, 'advance'); } }; } if (c) return { think(R, T) { if (R.tick === 15) R.order(T, c); if (j.sk && R.tick % 12 === 0) (this.b ||= new g.BasicBrain(1)).skill(R, T, 0); } }; if (j.ai === null) return null; return j.ai === 'basic' ? new g.BasicBrain(1) : new g.Commander(null, t, j.lv ?? 1); };
  r.brain[0] = brain(0, j.ca); r.brain[1] = brain(1, j.cb); return r;
}
const near2 = (r, S, H) => { // 살아서 선 사람마다 둘레 H 안에 몇이 있나
  const up = [], n = r.n; for (let i = 0; i < n; i++) if (r.hp[i] > 0 && (r.st[i] < S.AIR || r.st[i] === S.RISE || r.st[i] === S.FLEE || r.st[i] >= S.CHEER)) up.push(i); up.sort((a, b) => r.x[a] - r.x[b]); const out = [], h2 = H * H;
  for (let p = 0; p < up.length; p++) { const i = up[p]; let c = 0; for (let q = p + 1; q < up.length && r.x[up[q]] - r.x[i] < H; q++) if ((r.x[up[q]] - r.x[i]) ** 2 + (r.z[up[q]] - r.z[i]) ** 2 < h2) c++; for (let q = p - 1; q >= 0 && r.x[i] - r.x[up[q]] < H; q--) if ((r.x[up[q]] - r.x[i]) ** 2 + (r.z[up[q]] - r.z[i]) ** 2 < h2) c++; out.push(c); }
  return out;
};
// 한 판을 끝까지. more: 빽빽함까지 잰다
export function bout(g, j) {
  const r = mk(g, j), S = g.ST, hist = new Array(60).fill(0); let met = 0, pre = [0, 0], gang = 0, gangN = 0, spots = 0, spotN = 0, hot = 0;
  while (!r.over && r.tick < 4600) {
    r.step(); for (const e of r.ev) if (e.t === 'charge' && e.hard) hot++; r.ev.length = 0;
    if (!met) { pre = [r.dead[0], r.dead[1]]; if (r.sqs.some(q => q.engF > .1)) met = r.tick; }
    if (j.more && met && r.tick % 30 === 0 && r.tick > met + 60) {
      for (const c of near2(r, S, g.tall * 1.2)) hist[Math.min(59, c)]++;
      for (let i = 0; i < r.n; i++) if (r.hp[i] > 0 && r.crowd[i] > 0) { gangN++; if (r.crowd[i] > 3) gang++; }
      spots += r.sqs.filter(q => q.engF > .1).length; spotN++;
    }
  }
  const s = r.stats; return { w: r.over?.winner ?? -9, how: r.over?.how, sec: r.tick / 30, met: met / 30, left: r.over?.left, pre, hist: j.more ? hist : undefined, gang, gangN, spots: spots / Math.max(1, spotN), kills: s.map(q => [q.soldiers, q.officer, q.skill, q.arrow, q.dash]), hp: r.off.map(L => Math.round(L[0].hp)), fell: r.off.map(L => (L[0].hp <= 0 ? 1 : 0)) };
}
// 계산 시간: tick마다 ms
export function speed(g, j) { const r = mk(g, j), L = [], first = []; while (!r.over && r.tick < (j.ticks || 2400)) { const a = performance.now(); r.step(); const d = performance.now() - a; if (r.tick <= 60) first.push(d); else L.push(d); r.ev.length = 0; } L.sort((a, b) => a - b); return { mean: L.reduce((a, b) => a + b, 0) / L.length, p99: L[Math.floor(L.length * .99)], max: L.at(-1), first: Math.max(...first), n: r.n }; }
// 막힘: stuck.mjs와 같은 셈. 한쪽(team)은 돌격(또는 전진)만, 상대는 foe 명령
export function stuck(g, j) {
  const { team, foe } = j, k17 = g.C.W > 150 ? 1.7 : 1, r = mk(g, { ...j, ai: null }), S0 = g.ST, H = [], o = { sec: 0, sq: 0, wait: 0, menN: 0, men: 0, worst: 0, off: 0, why: {}, spots: [], line: 0 }; r.order(team, j.cmd || 'charge'); if (foe) r.order(1 - team, foe);
  while (!r.over && r.tick < 110 * 30) {
    r.step(); r.ev.length = 0; if (r.tick % 30) continue; o.sec++;
    H.push({ x: Float32Array.from(r.x), z: Float32Array.from(r.z), c: r.squads[team].map(S => [S.cx, S.cz]), o: [r.off[team][0].x, r.off[team][0].z] }); if (H.length > 4) H.shift(); if (H.length < 4) continue; const P = H[0];
    for (const S of r.squads[team]) {
      if (S.broken || S.n <= 0) continue; o.sq++; const mv = Math.hypot(S.cx - P.c[S.i][0], S.cz - P.c[S.i][1]);
      if (S.engF < .1 && mv < .8 * k17) { const shoot = S.type === 2 && S.shooting; if (shoot) { o.line++; continue; } o.wait++; const w = S.cap - S.ax * S.dir < 2.5 * k17 ? '앞 부대 뒤에서 기다림' : S.mode === 'stand' ? '제자리' : '까닭 모름'; o.why[w] = (o.why[w] || 0) + 1; }
    }
    for (let i = 0; i < r.n; i++) {
      if (r.team[i] !== team || r.hp[i] <= 0 || r.st[i] === S0.GONE) continue; const S = r.sqs[r.sq[i]]; if (S.broken) continue; o.menN++;
      if (Math.hypot(r.x[i] - P.x[i], r.z[i] - P.z[i]) > .5 * k17) continue; let near = false; for (let q = 0; q < r.n && !near; q++) if (r.team[q] !== team && r.hp[q] > 0 && r.st[q] !== S0.GONE && (r.x[q] - r.x[i]) ** 2 + (r.z[q] - r.z[i]) ** 2 < 12 * k17 * k17) near = true;
      if (near) continue; const f = r.file[i], rk = r.rank[i], L = (f - (S.F - 1) / 2) * S.fs, al = -rk * S.rs, gx = S.ax + S.ux * al - S.uz * L, gz = S.az + S.uz * al + S.ux * L, away = Math.hypot(gx - r.x[i], gz - r.z[i]);
      if (away > 4 * k17) { o.men++; o.worst = Math.max(o.worst, away); if (o.spots.length < 30) o.spots.push([+r.x[i].toFixed(1), +r.z[i].toFixed(1), +away.toFixed(1), r.tick / 30, r.st[i], S.mode, S.i]); }
    }
    const O = r.off[team][0]; if (!O.out && !O.near && Math.hypot(O.gx - O.x, O.gz - O.z) > 3 * k17 && Math.hypot(O.x - P.o[0], O.z - P.o[1]) < .8 * k17) o.off++;
  }
  o.w = r.over ? (r.over.winner === team ? 0 : r.over.winner < 0 ? 1 : 2) : 1; o.how = r.over?.how; return o;
}
// 가만히 선 200명에게 무장기를 한 번(시험의 blast와 같다)
export function blast(g, j) {
  const k17 = g.C.W > 150 ? 1.7 : 1, S = { officers: [off({ skills: [j.id], str: 90, troop: j.a || 'sword' })], troops: [200], plan: { style: 'base' }, tactic: null, ai: null, spirit: 0, edge: 0 }, E = { ...S, officers: [off({ troop: j.c || 'sword' })], plan: { style: j.fb || 'base' } }, r = new g.Round({ seed: j.q * 13 + 5, zone: { terrain: 'plain' }, sides: [S, E] }), o = r.off[0][0], ring = g.SKILLS[j.id].shape.k === 'ring', go = n => { for (let k = 0; k < n; k++) { r.step(); r.ev.length = 0; } };
  r.order(1, 'hold'); if (j.cmd !== 'hold') r.order(1, j.cmd); go(180); const front = Math.min(...r.squads[1].filter(S => Math.abs(S.az) < 9 * k17).map(S => S.ax));
  o.x = o.px = ring ? front + 2.5 * k17 : front - 1.6 * k17; o.z = o.pz = 0; r.command ? r.command(0, { t: 'stop' }) : r.drive(0, { mx: 0, mz: 0 }); go(1); o.gauge = 100; o.mp = 100;
  const a = r.sense.bestAim(0, 0), did = r.cast(0, 0, a.ax, a.az); let n = null; for (let k = 0; k < 400 && n === null; k++) { r.step(); for (const e of r.ev) if (e.t === 'skillend') n = e.n; r.ev.length = 0; } return { did, n, guess: a.n };
}
// 가만히 두고 찍은 자리: 그림 그릴 때 쓴다
export function film(g, j) {
  const r = mk(g, j), out = [], want = j.at || [0, 5, 10, 20, 30, 40]; const snap = () => { const L = []; for (let i = 0; i < r.n; i++) if (r.st[i] !== g.ST.GONE) L.push([+r.x[i].toFixed(2), +r.z[i].toFixed(2), r.team[i], r.type[i], r.hp[i] > 0 ? (r.sqs[r.sq[i]].broken ? 2 : 1) : 0, r.st[i], r.squad[i]]); out.push({ t: r.tick / 30, men: L, off: r.offs.filter(o => !o.absent).map(o => [+o.x.toFixed(2), +o.z.toFixed(2), o.team, o.out ? 0 : 1]), sq: r.sqs.map(S => [S.ax, S.az, S.half, S.n, S.broken ? 1 : 0, S.team, S.order, S.mode, S.engF, S.ux, S.uz]), over: r.over?.winner ?? null, trees: r.trees }); };
  if (j.order) j.order.forEach((c, t) => c && r.order(t, c)); if (want[0] === 0) snap(); while (r.tick < want.at(-1) * 30 + 1) { r.step(); r.ev.length = 0; if (want.some(w => w && Math.round(w * 30) === r.tick)) snap(); } return out;
}

// 끝까지 싸우는 규칙의 한 판: why는 fall, rout(달아나 벗어남), time. boltT는 달아나기 시작한 때(초)
export function bout2(g, j) {
  const r = mk(g, j); let met = 0, boltT = 0, nan = false, pre = [0, 0]; const line = [];
  while (!r.over && r.tick < 5000) {
    r.step(); for (const e of r.ev) if (e.t === 'flee' && !boltT) boltT = r.tick / 30; r.ev.length = 0; if (!met) { pre = [r.dead[0], r.dead[1]]; if (r.sqs.some(q => q.engF > .1)) met = r.tick; }
    if (r.tick % 150 === 0) { line.push([r.squads[0].reduce((a, S) => a + S.n, 0), r.squads[1].reduce((a, S) => a + S.n, 0), Math.round(r.off[0][0].hp), Math.round(r.off[1][0].hp)]); for (let i = 0; i < r.n; i++) if (!(r.x[i] === r.x[i]) || !(r.hp[i] === r.hp[i])) nan = true; }
  }
  const L = r.over ? r.off[1 - Math.max(0, r.over.winner)] : null; return { w: r.over?.winner ?? -9, why: r.over ? (r.over.how === 'time' ? 'time' : r.over.winner < 0 ? 'draw' : L[0].why) : 'none', sec: r.tick / 30, met: met / 30, left: r.over?.left || [0, 0], hp: r.off.map(o => Math.round(o[0].hp)), boltT, nan, line, pre, ofk: r.stats.map(q => q.officer), all: [r.dead[1], r.dead[0]], ark: r.stats.map(q => q.arrow), from: r.off.map(o => o[0].from.map(Math.round)), dead: [r.dead[0], r.dead[1]] };
}

// 장수 혼자(무장기, 돌진, 제 병사, 적장 없음) 대 병사 men명. how: 'amove' 공격하며 가기 한 번 · 'self' 스스로. mix: 적병의 병종(둘까지)
export function one(g, j) {
  const hp = Math.round(120 + .5 * j.str + 4 * j.lv), mix = j.mix || ['sword', 'spear'], m = j.men || 100, tr = mix.map((_, k) => Math.floor(m / mix.length) + (k < m % mix.length ? 1 : 0)), S = (officers, troops, style) => ({ officers, troops, full: troops, plan: { style }, tactic: null, ai: null, spirit: 0, edge: 0 });
  const r = new g.Round({ seed: j.seed, zone: { terrain: j.land || 'plain' }, sides: [S([off({ id: 'a', str: j.str, lv: j.lv, hp, hpMax: hp, weapon: j.weapon || 'glaive', habit: j.habit || null })], [1], 'base'), S(mix.map((t, k) => off({ id: 'f' + k, troop: t, lead: 75, lv: j.lv })), tr, j.fb || 'base')], limit: 9999 }), o = r.off[0][0];
  for (let i = 0; i < r.n; i++) if (r.team[i] === 0) r.hurt(i, 999, 1); for (const q of r.off[1]) { q.out = true; q.absent = true; } r.judge = () => { if (r.tick % 15 === 0) { r.ringed(); r.join(); } };
  let from = 0, N = 0, hit = 0, kill = 0, rN = 0, rh = 0, rk = 0, near = 0, crowd = 0, nT = 0, top = 0; const line = [];
  r.order(1, j.foe || 'charge'); while (o.hp > 0 && r.men(1) > 0 && r.tick < 3600) {
    if (r.tick === 15 && j.how !== 'self') r.command(0, { t: 'amove', x: 45, z: 0 });
    r.step(); if (!from && o.near >= 3) from = r.tick; if (from) { nT++; near += o.near; crowd += r.crowd[r.n + o.idx]; }
    for (const e of r.ev) if ((e.t === 'swing' || e.t === 'shothit') && e.team === 0 && e.n) { if (e.p <= .64 && e.kill === 0 || e.run) { rN++; rh += e.n; rk += e.kill; } N++; hit += e.n; kill += e.kill; top = Math.max(top, e.kill); } r.ev.length = 0;
    if (r.tick % 150 === 0) line.push([o.kills, Math.round(o.hp)]);
  }
  return { kills: o.kills, hp: Math.max(0, o.hp), max: hp, sec: (r.tick - (from || 0)) / 30, from: from / 30, N, hit, kill, top, near: near / Math.max(1, nT), crowd: crowd / Math.max(1, nT), line, left: r.men(1) };
}

// j: { A, B 장수(str, lead, int, lv, troop, skills, habit, hp), men, land, fa, fb, ca, cb, seed, never: 달아나지 않는 편 }
export function duo(g, j) {
  const mkO = (o, t) => { const hp = o.hp || Math.round(120 + .5 * (o.str ?? 85) + 4 * (o.lv ?? 10)); return off({ id: "o" + t, ...o, hp: hp * (o.hf || 1), hpMax: hp }); }, m = Array.isArray(j.men) ? j.men : [j.men || 200, j.men || 200];
  const sides = [j.A, j.B].map((o, t) => ({ officers: [mkO(o, t)], troops: [m[t]], full: [m[t]], plan: { style: (t ? j.fb : j.fa) || 'base' }, tactic: null, ai: j.never === t ? null : { level: j.lv ?? 1 }, spirit: 0, edge: 0 })), siege = j.land === 'gate' || j.land === 'street' || j.land === 'hall';
  const r = new g.Round({ seed: j.seed, zone: { terrain: j.land || 'plain', up: j.up ?? null, home: j.home ?? (siege ? 1 : null), wall: 60, broken: false, thin: 1 }, sides, limit: g.RULE?.limit || 110 });
  const brain = (t, c) => c === 'sane' ? new g.BasicBrain(1) : c ? { think(R, T) { if (R.tick % 60 === 10) R.order(T, c); if (R.tick % 12 === 0) (this.b ||= new g.BasicBrain(1)).skill(R, T, 0); } } : new g.Commander(null, t, j.lv ?? 1); r.brain[0] = brain(0, j.ca); r.brain[1] = brain(1, j.cb);
  const sk = [0, 0], cast = [0, 0]; let fled = -1; while (!r.over && r.tick < 5400) { r.step(); for (const e of r.ev) { if (e.t === 'skillend') sk[e.team] += e.n; if (e.t === 'cast') cast[e.team]++; if (e.t === 'flee' && fled < 0) fled = e.team; } r.ev.length = 0; }
  const L = r.over && r.over.winner >= 0 ? r.off[1 - r.over.winner][0] : null; return { w: r.over?.winner ?? -9, why: r.over ? (r.over.how === 'time' ? 'time' : L ? L.why : 'draw') : 'none', sec: r.tick / 30, left: r.over?.left || [0, 0], hp: r.off.map(o => +(o[0].hp / o[0].hpMax).toFixed(2)), sk, cast, fled, cut: r.stats.map(q => q.officer), all: [r.dead[1], r.dead[0]], from: r.off.map(o => o[0].from.map(Math.round)) };
}

// 온전한 전투 한 번(war.mjs가 쓴다)
export function war3(g, j) {
    const S = g.practiceSetup({ mine: j.mine, foe: j.foe, terrain: j.land, defend: j.def, per: j.per || 1, plan: { style: 'base' }, tactic: null }, { seed: j.seed, difficulty: j.lv }); if (j.men) for (const s of S.sides) s.troops = s.troops.map(() => j.men);
    for (const s of S.sides) { s.plan = { style: j.form || 'base' }; s.tactic = null; } S.sides[0].human = j.who !== 'ai';
    const b = new g.Battle(S), secs = [], hows = [], why = [], win = []; let casts = [0, 0];
    while (!b.result) {
      for (let t = b.turn(); t !== null; t = b.turn()) b.autoChoose(t); const r = b.begin(), m = {}; let last = '';
      const order = c => { if (c !== last) { r.order(0, c); last = c; } };
      if (j.who !== 'ai') { r.brain[0] = null; }
      while (!r.over && r.tick < 6000) {
        if (j.who === 'charge') { if (r.tick % 60 === 10) r.order(0, 'charge'); } else if (j.who === 'hold') { if (r.tick === 10) order('hold'); } else if (j.who === 'adv') { if (r.tick === 10) order('advance'); } else if (j.who === 'sane') (m.b ||= new g.BasicBrain(1)).think(r, 0);
        if (j.who !== 'ai' && j.who !== 'sane' && r.tick % 12 === 0) { m.b ||= new g.BasicBrain(1); for (let k = 0; k < r.off[0].length; k++) m.b.skill(r, 0, k); }
        r.step(); for (const e of r.ev) if (e.t === 'cast') casts[e.team]++; r.ev.length = 0;
      }
      const L = r.over && r.over.winner >= 0 ? r.off[1 - r.over.winner].find(o => o.out) : null; secs.push(r.tick / 30); hows.push(r.over?.how || 'none'); win.push(r.over?.winner ?? -9); why.push(L ? (L.why || '') : ''); b.finish(); if (j.one) break;
    }
    return { w: b.result ? b.result.winner : win[0], secs, hows, win, casts };
}

// 사람이 달아난다(flee.mjs가 쓴다): 맞붙고 wait초 싸우다가(deep이면 적진으로 더 들어갔다가) 물러나기를 두 번 누르거나 전군 철수를 고르고 손을 뗀다
export function flee1(g, j) {
  const S = g.practiceSetup({ mine: j.mine, foe: j.foe, terrain: j.land || 'plain', per: 1, plan: { style: 'base' }, tactic: null }, { seed: j.seed, difficulty: 1 }); for (const s of S.sides) { s.plan = { style: 'base' }; s.tactic = null; } S.sides[0].human = true;
  const b = new g.Battle(S); for (let t = b.turn(); t !== null; t = b.turn()) b.autoChoose(t); const r = b.begin(), o = r.off[0][0], B = new g.BasicBrain(1); r.brain[0] = null; let met = 0, at = 0, hp0 = 0, way = 0, foeHp = 0, hits = 0, last = 0, gone = 0;
  while (!r.over && r.tick < 6000) {
    if (!gone) B.think(r, 0); if (!met && r.sqs.some(q => q.engF > .1)) met = r.tick;
    if (met && !gone && r.tick >= met + j.wait * 30) { gone = r.tick; if (j.deep) r.command(0, { t: 'move', x: o.x + j.deep, z: o.z }); }
    if (at === -1) at = 0; if (gone && !at && (!j.deep || !o.cmd || o.cmd.t !== 'move' || r.tick > gone + 240)) { at = r.tick; hp0 = o.hp / o.hpMax; foeHp = r.off[1][0].hp / r.off[1][0].hpMax; r.order(0, j.how || 'retreat'); last = o.hp; r.f0 = o.from ? [...o.from] : []; }
    if (at && j.how !== 'withdraw' && r.tick === at + 12) r.order(0, 'retreat'); if (at && !way && o.flight >= 0) way = o.away0;
    r.step(); r.ev.length = 0; if (at && o.hp < last - .01) { hits++; last = o.hp; }
  }
  return { from: o.from ? o.from.map((v, i) => v - (r.f0?.[i] || 0)) : [], met: met / 30, fled: at > 0 && way > 0, hp0, foeHp, way, caught: o.hp <= 0, how: r.over?.how, w: r.over?.winner ?? -9, sec: at ? ((o.outT > 0 ? o.outT : r.tick) - at) / 30 : 0, hits, left: o.hp / o.hpMax, bow: !!r.off[1][0].bow };
}
