// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 전투 실험장의 규칙과, 장수가 없는 병사들(mobs)을 이끄는 법. setup.lab이 있거나 한쪽에 장수가 없을 때만 쓰이고, 보통의 전투에는 아무 일도 하지 않는다.
//
//   setup.lab = { limit 한 판의 시간(초), stay 아무도 달아나지 않는다,
//                 free [우리, 적] 무장기를 기다림 없이 쓴다(다시 차는 시간, 기력, R 한 번을 따지지 않는다),
//                 safe [우리, 적] 장수의 체력이 줄지 않는다,  still [우리, 적] 서 있기만 한다(과녁),
//                 men [{ atk, def }, { atk, def }] 병사의 공격과 수비에 곱하는 수 }
//   setup.sides[t].mobs = [{ troop, n, lead, lv, act }]  장수가 없는 병사들. act: 'fight' 다가와 싸운다, 'hold' 서서 지킨다, 'still' 서 있기만 한다
//   장수(Off)마다 areaK, duelK, coolK, costK = [Q, W, E, R]에 곱하는 수(officers.js와 cast.js가 읽는다)
import { BasicBrain } from './brain.js';

const STOP = Object.freeze({ t: 'stop' }), num = (v, a, b, d = 1) => (Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : d);
// 장수가 없는 병사들이 Round에 들고 나서는 이름표. 장수의 자리만 채우고, 전장에는 보이지 않는다
export const mobOff = m => ({ none: true, id: null, name: '병사들', troop: m.troop || 'sword', str: 75, lead: num(m.lead, 1, 120, 75), int: 50, lv: num(m.lv, 1, 30, 10), hp: 0, hpMax: 1, mp: 0, skills: [], arts: [0, 0, 0, 0], items: [] });

// 맞선 편에 장수가 없을 때의 지휘. 적장을 보고 정하는 부장(ai.js) 대신 병사만 보고 이끈다. act가 있으면 그대로만 한다
export class Plain extends BasicBrain {
  constructor(level = 1, act = 'fight') { super(level); this.act = act; this.mute = null; }
  think(r, t) { if (this.act === 'fight') { super.think(r, t); return; } if (this.cmd !== 'hold' && r.tick >= 2) { this.cmd = 'hold'; r.order(t, 'hold'); } }
  skill(r, t, k) { if (!this.mute?.(k)) super.skill(r, t, k); }
  resume(r, cmd) { this.cmd = cmd; this.next = 0; }              // 사람이 이끌다가 놓았을 때(fight.js)
}

// 판을 시작한 바로 뒤에 한 번. 병사의 세기를 고치고, 이끌 사람을 정하고, 매 tick 할 일을 걸어 둔다.
// free, safe, still, stay는 싸우는 동안 고쳐도 바로 듣는다(화면의 실험장 판이 b.lab을 고친다)
export function labOn(b, r) {
  const L = b.lab || {}, on = (k, t) => !!L[k]?.[t], kept = [null, null], plain = !r.off[0].length || !r.off[1].length;
  for (const t of [0, 1]) {
    const m = L.men?.[t] || {}, mobs = b.sides[t].mobs || [], act = mobs[0]?.act || 'fight';
    for (const q of r.powers(t)) { q.atk *= num(m.atk, 0, 10); q.def /= num(m.def, .1, 10); }          // def는 받는 피해에 곱하는 수라 작을수록 튼튼하다
    if (!r.off[t].length) r.brain[t] = new Plain(b.levelOf(t), act === 'still' ? 'fight' : act);
    else if (plain && !b.sides[t].human) { const was = r.brain[t], p = new Plain(b.levelOf(t)); r.brain[t] = { cap: null, trick: was?.trick || null, think(R, T) { this.trick?.step(R); p.think(R, T); } }; }
  }
  // 멈춰 세운 편: 이끄는 사람을 재워 두고 병사는 때리지 않는다. 풀면 하던 대로 돌아간다
  const stand = (R, t) => {
    const now = on('still', t); if (now === !!kept[t]) return;
    if (now) { kept[t] = { brain: R.brain[t], atk: R.powers(t).map(q => q.atk) }; R.brain[t] = new Plain(1, 'still'); for (const q of R.powers(t)) q.atk = 0; }
    else { R.brain[t] = kept[t].brain; R.powers(t).forEach((q, i) => { q.atk = kept[t].atk[i]; }); kept[t] = null; for (const o of R.off[t]) if (!o.driven && o.cmd === STOP) o.cmd = null; }
  };
  r.hook = R => {
    for (const t of [0, 1]) stand(R, t); R.stay = !!L.stay || on('still', 0) || on('still', 1);
    for (const o of R.offs) {
      if (o.absent || o.out) continue; const t = o.team;
      if (on('free', t)) { for (let i = 0; i < 4; i++) if (o.arts[i]) { o.fill[i] = 1; o.spent[i] = 0; } o.mp = o.mpMax; o.ult = false; }
      if (on('safe', t)) o.hp = o.hpMax;
      if (on('still', t) && !o.driven) { o.cmd = STOP; o.cd = R.tick + 9; }                                                       // 닿는 적도 치지 않는다
      else if (R.sides[t].ai && R.tick % 10 === 0) o.stance = far(R, o);
    }
  };
  r.hook(r);
}

// 병사 없이 혼자 나선 장수는 스스로 멀리 있는 적을 찾아 나서지 않는다. 적이 멀면 가장 가까운 적의 대로 보낸다
function far(r, o) {
  if (r.squads[o.team].some(S => S.n > 0 && !S.exit)) return null; let b = null, bd = 1e9; for (const S of r.squads[1 - o.team]) if (S.n > 0) { const d = Math.hypot(S.cx - o.x, S.cz - o.z); if (d < bd) { bd = d; b = S; } }
  return b && bd > 24 && !r.off[1 - o.team].some(q => !q.out && Math.hypot(q.x - o.x, q.z - o.z) < bd) ? { x: b.cx, z: b.cz } : null;
}

// 한 판의 결과를 표에 쓸 숫자로 줄인다. 직접 싸운 판과 자동으로 돌린 판이 같은 모양을 쓴다
//   off[t][k] { id, hp 남은 체력(0~1), why 쓰러지거나 벗어난 까닭, kills 쓰러뜨린 병사, hurt [병사, 적장, 무장기, 화살]에게 받은 피해, casts }
//   skills [{ team, o, slot, id, stage, n 쓴 횟수, fell 쓰러뜨린 병사, met 범위에 든 병사, hit 적장에게 준 피해 }]
export function tale(r) {
  const V = r.over || {}, S = new Map(), cut = v => Math.max(0, Math.min(1, v));
  for (const q of r.skillLog) { const k = q.team * 100 + q.o * 10 + q.slot, s = S.get(k) || { team: q.team, o: q.o, slot: q.slot, id: q.id, stage: q.stage, n: 0, fell: 0, met: 0, hit: 0 }; s.n++; s.fell += q.n; s.met += q.m; s.hit += q.d || 0; S.set(k, s); }
  return {
    winner: V.winner ?? -1, how: V.how || '', sec: Math.round((V.sec ?? r.tick / 30) * 10) / 10, men0: [...r.men0], left: [...(V.left || [0, 1].map(t => r.men(t)))].map(n => Math.max(0, n)),
    off: r.off.map(L => L.map(o => ({ id: o.id, hp: Math.round(cut(o.hp / o.hpMax) * 1000) / 1000, why: o.out ? o.why : null, kills: o.kills, hurt: o.from.map(Math.round), casts: o.casts }))),
    by: r.stats.map(s => ({ ...s })), skills: [...S.values()].sort((a, b) => a.team - b.team || a.o - b.o || a.slot - b.slot),
  };
}

// 여러 판을 하나로 모은다. 모든 수는 한 판의 평균이고, fell met hit은 한 번 쓸 때의 평균이다
export function sumTales(L) {
  const n = L.length; if (!n) return null; const av = f => L.reduce((a, x) => a + f(x), 0) / n, S = new Map(), secs = L.map(x => x.sec).sort((a, b) => a - b), at = q => secs[Math.round(q * (n - 1))];
  for (const x of L) for (const q of x.skills) { const k = q.team * 100 + q.o * 10 + q.slot, s = S.get(k) || { ...q, n: 0, fell: 0, met: 0, hit: 0 }; for (const f of ['n', 'fell', 'met', 'hit']) s[f] += q[f]; S.set(k, s); }
  const how = {}; for (const x of L) how[x.how] = (how[x.how] || 0) + 1;
  return {
    n, win: [0, 1].map(t => L.filter(x => x.winner === t).length / n), draw: L.filter(x => x.winner < 0).length / n, how, sec: av(x => x.sec), secs: [at(.1), at(.9)], men0: L[0].men0, left: [0, 1].map(t => av(x => x.left[t])),
    off: L[0].off.map((T, t) => T.map((o, k) => ({ id: o.id, hp: av(x => x.off[t][k].hp), fell: L.filter(x => x.off[t][k].why === 'fall').length / n, fled: L.filter(x => x.off[t][k].why === 'rout').length / n, kills: av(x => x.off[t][k].kills), hurt: [0, 1, 2, 3].map(i => av(x => x.off[t][k].hurt[i])) }))),
    by: [0, 1].map(t => Object.fromEntries(Object.keys(L[0].by[t]).map(k => [k, av(x => x.by[t][k])]))),
    skills: [...S.values()].map(s => ({ ...s, uses: s.n / n, fell: s.fell / s.n, met: s.met / s.n, hit: s.hit / s.n })).sort((a, b) => a.team - b.team || a.o - b.o || a.slot - b.slot),
  };
}
