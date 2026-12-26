// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 달아나기와 쫓기. 달아나는 것은 장수가 그러기로 정했을 때뿐이다(병사의 수나 사기와는 관계가 없다). 벗어나는 곳은 제 진영의 끝(GEO.exit) 하나뿐이라, 깊이 들어간 만큼 돌아가는 길이 멀다.
//   o.flight   달아나기 시작한 tick. 달아나지 않으면 -1
//   o.fleeWhy  'order' 물러나기를 한 번 더 골랐다 · 'withdraw' 전군 철수 · 'hurt' 크게 다치고 판도 기울었다 · 'alone' 병사를 거의 다 잃고 홀로 남았다
//   o.away     진영 끝까지 남은 길(m), o.away0 달아나기 시작한 때의 길 · o.lurch 이 tick까지 휘청거린다(FL.lurchV배로 느리다)
//   r.quit[편] 전군 철수를 골랐다(되돌리지 못한다)
//   r.shut[편] 십면매복에 걸렸다: 길이 막혀 달아나지 못한다. 이름난 말(o.horse)을 탄 장수만 뚫고 나간다
// 사건  { t:'shut', team } 길이 막혀 물러나지 못한다 · { t:'through', team, o, horse 보물 id } 이름난 말을 타고 막힌 길을 뚫는다(바로 flee가 이어진다)
//       { t:'flee', team, o, why, x, z, left } 달아나기 시작했다 · { t:'rally', team, o } 돌아서서 다시 싸운다 · { t:'escape', team, o, x, z } 진영 끝에 닿아 벗어났다
//       { t:'fall', …, run: 1 } 달아나다 쓰러졌다(잡혔다)
import { TYPE, GEO } from './const.js';
import { rand } from './rand.js';
import { OFF, dashTo } from './officers.js';
import { free, steer } from './command.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, CAV = TYPE.CAV;

export const FL = {
  run: .95, worn: .95, tire: 9,              // 달아나는 장수의 빠르기(제 달리기에 곱한다). 쫓는 장수는 1이라 언제나 5%씩 따라붙는다. worn: tire초에 걸쳐 지쳤을 때의 빠르기(지금은 지치지 않는다)
  lurchV: .6, lurchT: 18, lurchN: 36,        // 맞고 휘청거리는 동안의 빠르기와 길이(tick), 그 뒤 다시 휘청거리지 않는 시간(tick)
  most: .066, mostMan: .044, menK: 1.3, slip: 45, slipK: .35, skill: .07, held: .4,           // 달아나는 장수가 칼이나 화살 한 대에 잃는 체력의 끝(다 찬 체력에 견준 몫). 두세 번은 맞아야 쓰러진다. 사람이 달아나기를 고른 장수는 mostMan이라 힘센 적장에게서도 이따금 벗어난다. 병사의 칼에는 제 등을 menK배로 다친다. 막 뿌리치고 나온 slip tick 동안은 그 slipK배다. 무장기 하나에는 모두 합쳐 skill까지만 잃고, 묶이는 시간도 held배다
  way: 160, wayP: 2,                         // 적진 깊은 곳(길이 way m보다 멀 때)에서 달아나면 더 오래 쫓기는 만큼 한 대가 덜 아프다: (way / 길)의 wayP제곱
  spur: 1,                                   // 스스로 달아나는 장수가 돌진으로 떨치는 횟수. 그 뒤로는 말이 지쳐 내달리지 못한다
  push: .55, jam: .02,                       // 적병이 빽빽한 데서도 제 빠르기의 이만큼은 헤치고 나간다. 몸이 부딪혀 밀리는 것도 한 tick에 jam m까지다(갇히지 않게)
  back: .5,                                  // 달아나는 장수를 적진 쪽으로 되미는 힘이 tick마다 이만큼으로 준다
  turn: 8, turnAi: 11, acc: 14,              // 말머리를 돌리는 동안(tick. 컴퓨터 장수는 turnAi), 컴퓨터 장수가 달리기 시작할 때 빨라지는 정도(m/s²)
  extra: 25,                                 // 시간이 다 되어도 달아나는 장수가 있으면 더 이어지는 시간(초)
  calm: 3, far: 50, horse: 30,               // 뒤쫓는 이가 없는 채로 이만큼(초) 지나면 벗어난 것으로 친다. 적장이 far m, 기병이 horse m 안에 없으면 뒤쫓기지 않는 것이다
  again: 10,                                 // 물러나기를 고른 뒤 이만큼(tick)은 지나야 한 번 더 고른 것으로 친다
  low: { hold: .6, trick: .6, none: .57, charge: .38, hunt: .35 }, sway: .7,        // 컴퓨터 장수가 전장 한가운데에서 달아날 마음을 먹는 체력의 몫(버릇마다), 판마다 다른 겁(nerve)이 흔드는 폭. 실제로는 가운데값 30%쯤에서 달아난다
  dare: { hold: 0, trick: 0, none: .12, charge: .8, hunt: .8 },                      // 다쳐도 끝까지 싸우는 장수의 몫
  lone: { hold: .9, trick: .9, none: .6, charge: .1, hunt: .15 },                    // 병사를 거의 다 잃고 홀로 남았을 때 달아나는 장수의 몫
  deep: [.45, .6, .6, 1.4], deepL: 176, near: 34,       // 돌아갈 길이 멀수록 일찍 마음을 먹고, 제 진영 가까이에서는 더 버틴다: 체력의 몫에 곱하는 수 = 첫째 + 둘째 * 길/진영 끝(셋째와 넷째 사이). deepL: 홀로 남은 장수가 이 길(m)보다 가까우면 그만큼 덜 달아난다. near: 진영 끝까지 이만큼도 안 남았으면 몰린 것이라 끝까지 싸운다
  half: .66, hpW: 1, few: .06, weary: .75,                        // 남은 힘이 상대의 이만큼도 안 되면 판이 기운 것이다, 병사가 처음의 이만큼도 안 남으면 홀로 남은 것이다. weary: 다친 채 나선 장수는 판을 시작할 때의 체력에 견줘 마음을 정한다(잃은 체력 1마다 문턱이 이만큼 낮다)
  top: .42,                                  // 판이 아무리 기울어도 제 체력이 이만큼은 깎여야 달아난다(짝이 크게 다쳤다고 멀쩡한 장수가 나가지는 않는다)
  hit: .75, lead: 3,                         // 등을 보이고 달리는 장수는 칼을 막기 어렵다(맞힐 확률). 스스로 쫓는 장수가 나란히 달릴 때 내다보는 거리(m)
  bow: 1.3, bowK: 1.7,                       // 활 든 장수는 달아나는 등을 이만큼 더 멀리서 쏘고, 이만큼 더 아프게 맞힌다(멀다고 약해지지 않는다)
  dash: [5, 44], dashB: 36,                  // 스스로 쫓는 장수가 내달리는 거리(m), 활 든 장수는 이보다 멀 때만
  idle: 60,                                  // 사람이 맡은 장수도 할 일이 없으면 이만큼(m) 안에서 달아나는 적장을 쫓기 시작한다
  keep: .35,                                 // 쫓는 장수의 체력이 이보다 적으면 끝까지 쫓지 않는다
  foot: 25,                                  // 보병이 달아나는 적을 쫓는 길이(m). 그 뒤에는 서서 함성을 지른다
};

// ── 진영의 끝 ──
const inGate = (g, t) => g.kind === 'gate' && g.def === t;
// 벗어나는 선의 |x|. 성문을 지키는 편은 성문 안쪽이다
export const exitX = (g, t) => inGate(g, t) ? GEO.wall - 3 : GEO.exit;
// 끝까지 남은 길(m)
export function wayLeft(r, o) { const g = r.ground, x = exitX(g, o.team) + o.x * o.dir; return inGate(g, o.team) ? Math.max(0, x, Math.abs(o.z) - GEO.gate + 1) : Math.max(0, x); }

// ── 시작과 멈춤 ──
export const barred = (r, o) => !!r.shut[o.team] && !o.horse;
export const pace = (r, o) => FL.run + (FL.worn - FL.run) * Math.min(1, (r.tick - o.flight) / (FL.tire * 30));
export function startFlight(r, o, why = 'order') {
  if (o.out || o.absent || o.flight >= 0 || r.over || barred(r, o)) return false; const T = r.tick; r.magic.undo(o); if (r.shut[o.team]) r.ev.push({ t: 'through', team: o.team, o: o.k, horse: o.horse });
  o.flight = T; o.fleeWhy = why; o.lurch = 0; o.calm = 0; o.side = 0; o.spurs = 0; { const hand = o.driven; free(o); o.driven = hand; } o.castT = -1; o.riding = o.air = o.spin = 0; o.cutT = o.looseT = -1; o.shun = null; o.stun = Math.max(o.stun, T + (r.sides[o.team].ai ? FL.turnAi : FL.turn)); o.away = o.away0 = wayLeft(r, o); o.runK = Math.min(1, Math.pow(FL.way / Math.max(1, o.away0), FL.wayP));
  r.ev.push({ t: 'flee', team: o.team, o: o.k, why, x: o.x, z: o.z, left: o.away });
  // 사람이 달아나기를 고르면 병사도 모두 함께 달린다. 컴퓨터 장수가 달아나면 적과 맞붙어 있는 병사는 그 자리에서 끝까지 싸워 뒤를 막는다
  const all = !r.sides[o.team].ai; for (const S of r.squads[o.team]) if (S.k === o.k && S.n > 0 && !S.exit) { S.pend.length = 0; S.mod = null; if (all || S.engF < (S.mv === CAV ? .4 : .1)) { S.order = 'retreat'; S.exit = S.ran = true; } else S.order = 'hold'; }
  return true;
}
// 돌아서서 다시 싸운다. 함께 달리던 병사도 그 자리에서 돌아선다. 사람이 직접 몰던 장수는 그 자리에 서서 다음 명령을 기다린다(가까운 적은 스스로 벤다)
export function turnBack(r, o) {
  if (o.flight < 0 || o.out || r.over || r.quit?.[o.team]) return false;
  const hand = o.driven; o.flight = -1; o.fleeWhy = null; o.lurch = 0; free(o); if (hand) { o.driven = true; o.cmd = { t: 'idle', x: o.x, z: o.z }; } for (const S of r.squads[o.team]) if (S.k === o.k && S.ran) { S.ran = S.exit = false; S.order = 'hold'; }
  r.ev.push({ t: 'rally', team: o.team, o: o.k }); return true;
}

// 함께 달린 병사는 장수가 정말 벗어날 때까지 진영 끝에 줄지어 서서 기다린다. 돌아서면 한 사람도 빠짐없이 함께 돌아선다
export const waits = (r, S) => { if (!S.ran || r.over) return false; const o = r.off[S.team][S.k]; return !!o && !o.out && o.flight >= 0; };

// 달아나던 장수가 쓰러졌다: 함께 달리던 병사는 나가지 않고 돌아서서 남은 장수를 따른다. 전군 철수라면 그대로 나간다
export function orphan(r, o) { if (o.flight < 0 || r.quit?.[o.team] || r.off[o.team].every(q => q.out || q.absent)) return; for (const S of r.squads[o.team]) if (S.k === o.k && S.ran) { S.ran = S.exit = false; S.order = 'hold'; } }

// 물러나기를 고른 채 한 번 더 고르면 달아난다. 물러설 병사가 하나도 없으면 한 번에 달아난다.
// 명령이 달아나기와 얽히는 곳. 여기서 다 했으면 참(거짓이면 명령을 보통대로 내린다), 받지 않으면 null
const TURN = new Set(['hold', 'advance', 'charge', 'front']);
export function flightOrder(r, team, cmd, k) {
  const L = r.off[team].filter(o => !o.out && !o.absent && (k === undefined || o.k === k)); if (!L.length) return false;
  const wall = () => { r.ev.push({ t: 'shut', team }); return null; }; if (cmd === 'withdraw') { if (r.shut[team]) return wall(); r.quit[team] = true; for (const o of L) if (!startFlight(r, o, 'withdraw')) o.fleeWhy = 'withdraw'; return true; }
  if (r.quit[team]) return null; if (r.sides[team].ai) return false;                   // 전군 철수를 고른 뒤에는 되돌리지 못한다. 컴퓨터 장수의 물러나기(거짓 물러나기도)는 달아나기가 되지 않는다
  if (cmd === 'retreat') {
    const was = r.backT[team], bare = !r.squads[team].some(S => S.n > 0 && !S.exit && L.some(o => o.k === S.k)); if (L.every(o => o.flight >= 0)) return true; if (was < 0 && !bare) { r.backT[team] = r.tick; return false; }
    if (bare || r.tick - was >= FL.again) { if (L.every(o => o.flight < 0 && barred(r, o))) return wall(); for (const o of L) startFlight(r, o, 'order'); } return true;
  }
  if (TURN.has(cmd)) { r.backT[team] = -1; for (const o of L) turnBack(r, o); } return false;
}

// 벗어났나. 진영 끝에 닿으면 벗어난다. 컴퓨터 장수는 아무도 뒤쫓지 않은 채 3초가 지나도 벗어난 것으로 친다(지루하지 않게). 사람의 장수는 언제나 끝까지 달린다
export function escaped(r, o) {
  const T = r.tick; o.away = wayLeft(r, o); if (o.away <= 0 || T >= (r.limit + FL.extra) * 30) return true; if (!r.sides[o.team].ai) return false;
  if ((T + o.idx) % 5 === 0) o.calm = hunted(r, o) ? 0 : (o.calm || 0) + 5; return o.calm >= FL.calm * 30;
}
// 뒤쫓기고 있나: 가까운 적장, 곧 닿을 무장기를 쓸 수 있는 적장, 가까운 기병
function hunted(r, o) {
  for (const q of r.offs) {
    if (q.team === o.team || q.out || q.absent) continue; const d = Math.hypot(q.x - o.x, q.z - o.z); if (d < (q.bow ? Math.max(FL.far, q.range * FL.bow) : FL.far) || (q.driven && (q.cmd?.o === o.k || d < FL.far * 1.6))) return true;
    for (let i = 0; i < 4; i++) { const h = q.sk[i]?.shape; if (h?.k === 'foe' && q.owns(i) && q.fill[i] > .97 && q.mp >= q.costs[i] && d < h.range + 8) return true; }
  }
  for (const S of r.squads[1 - o.team]) if (S.mv === CAV && S.n > 0 && !S.exit && Math.hypot(S.cx - o.x, S.cz - o.z) < FL.horse + S.ex) return true; return false;
}

// ── 달리는 길 ──
// 앞길에 적이 뭉쳐 있으면 덜 빽빽한 쪽으로 비켜 간다. (gx, gz)로 가는 길에 다음에 들를 곳을 돌려준다
const WP = { x: 0, z: 0 }, SIDE = [0, 5, -5, 10, -10, 16, -16, 23, -23];
export function weave(r, o, gx, gz) {
  const g = r.ground, e = 1 - o.team, q = r.sense, dx = gx - o.x, dz = gz - o.z, d = Math.hypot(dx, dz) + 1e-6, ux = dx / d, uz = dz / d, L = Math.min(d, 16); WP.x = gx; WP.z = gz;
  if (d < 8 || (g.river && Math.min(Math.abs(o.x), Math.abs(o.x + ux * L)) < g.river + 3)) return WP;
  if ((r.tick + o.idx) % 4 === 0 || o.side === undefined) {
    const ahead = q.count(e, o.x + ux * 6, o.z + uz * 6, 4.5) + q.count(e, o.x + ux * 13, o.z + uz * 13, 4.5) + inWay(r, o, ux, uz); let best = 1e9, bs = 0;
    if (ahead > 2 || o.side) for (const s of SIDE) {
      const px = o.x + ux * L - uz * s, pz = o.z + uz * L + ux * s; if (Math.abs(pz) > g.zmax - 1.5) continue; const m = Math.hypot(px - o.x, pz - o.z), vx = (px - o.x) / m, vz = (pz - o.z) / m;
      const c = q.count(e, o.x + vx * 6, o.z + vz * 6, 4) + q.count(e, o.x + vx * 12, o.z + vz * 12, 4) + .7 * q.count(e, px + ux * 7, pz + uz * 7, 5) + inWay(r, o, vx, vz) + Math.abs(s) * .16 - (s === o.side ? 1.5 : 0); if (c < best) { best = c; bs = s; }
    }
    o.side = bs;
  }
  if (o.side) { WP.x = o.x + ux * L - uz * o.side; WP.z = clamp(o.z + uz * L + ux * o.side, 1.5 - g.zmax, g.zmax - 1.5); } return WP;
}
// 가려는 쪽 앞을 막아선 적장(달아나는 이는 뺀다)
function inWay(r, o, ux, uz) { let c = 0; for (const f of r.offs) { if (f.team === o.team || f.out || f.absent || f.flight >= 0) continue; const ax = f.x - o.x, az = f.z - o.z, a = ax * ux + az * uz; if (a > 1 && a < 22 && Math.abs(ax * -uz + az * ux) < 5.5) c += 7; } return c; }

// 스스로 달아나는 장수가 갈 곳(o.gx, o.gz). 뒤가 급하면 돌진으로 떨친다(사람의 장수는 D를 아껴 둔다)
export function runGoal(r, o) {
  const g = r.ground, T = r.tick, X = -o.dir * (inGate(g, o.team) ? GEO.wall - 1.6 : GEO.exit + 1.8), Z = inGate(g, o.team) ? clamp(o.z, 2 - GEO.gate, GEO.gate - 2) : o.z * .96, p = weave(r, o, X, Z); o.shun = null; o.gx = p.x; o.gz = p.z;
  if (!r.sides[o.team].ai || o.spurs >= FL.spur || T < o.dashCd || T < o.stun || T < o.flight + FL.turn) return;
  let near = 99; for (const q of r.offs) if (q.team !== o.team && !q.out && !q.absent) near = Math.min(near, Math.hypot(q.x - o.x, q.z - o.z)); if (near < 7.5 || o.near > 2) { o.spurs++; dashTo(r, o, o.gx - o.x, o.gz - o.z); }
}
// 달아나는 적장을 쫓는 길: 멀면 조금 앞을 보고, 붙으면 옆에 나란히 달린다. 멈추지 않는다. 갈 곳을 WP에 넣어 돌려준다
export function chaseGoal(r, o, q, man) {
  const dx = q.x - o.x, dz = q.z - o.z, d = Math.hypot(dx, dz) + 1e-6, v = Math.hypot(q.vx, q.vz);
  if (d > 9) { const t = Math.min(1.1, d / 22); return weave(r, o, q.x + q.vx * t, clamp(q.z + q.vz * t, 1 - r.ground.zmax, r.ground.zmax - 1)); }
  o.side = 0; const ux = v > 2 ? q.vx / v : -q.dir, uz = v > 2 ? q.vz / v : 0, l = -dx * -uz - dz * ux, s = l >= 0 ? 1 : -1, lead = man ? 1 : FL.lead, X = GEO.exit - 1.5; WP.x = clamp(q.x + ux * lead - uz * s * 2.6, Math.min(-X, o.x), Math.max(X, o.x)); WP.z = clamp(q.z + uz * lead + ux * s * 2.6, 1 - r.ground.zmax, r.ground.zmax - 1); return WP;
}
// 스스로 싸우는 장수가 달아나는 적장을 쫓는다. 크게 다쳤거나 홀로 오래 싸였으면 그만둔다. 쫓으면 참
export function pursue(r, o, q, d, hp) {
  const T = r.tick; if (r.over || hp < FL.keep || (o.lone > 2.6 && hp < .55)) return false; o.hot = T; o.shun = null;
  if (o.bow && d < OFF.bow * .8 && d > 9 && T >= o.cd - 2) { const p = chaseGoal(r, o, q, false); o.gx = p.x; o.gz = p.z; return true; }                  // 달리다가 시위를 당기는 동안만 선다(officers.js의 fight)
  const p = chaseGoal(r, o, q, false); o.gx = p.x; o.gz = p.z;
  if ((o.bow ? d > FL.dashB : d > FL.dash[0]) && d < FL.dash[1] && T >= o.dashCd && T >= o.stun && o.castT < 0 && T >= o.riding) { const t = d / 34; dashTo(r, o, q.x + q.vx * t - o.x, q.z + q.vz * t - o.z); }
  return true;
}
// 사람이 노린 적장이 달아난다: 닿는 데서 멈추지 않고 옆에 붙어 달리며 벤다. 활 든 장수는 시위를 메길 때마다 잠깐 서서 쏜다
export function pursueBy(r, o, q) {
  const d = Math.hypot(q.x - o.x, q.z - o.z); if (o.bow && d < o.range * FL.bow * .9 && r.tick >= o.cd - 3 && d > 6) { o.gait = 0; return; }
  o.gait = 1; const p = chaseGoal(r, o, q, true); steer(r, o, p.x, p.z); if (d > 6) o.left += 9;
}

// ── 병사의 쫓기 ──
// 달아나는 적장을 병사들이 하나의 대처럼 겨눌 수 있게, 그의 자리와 빠르기를 표적(o.mark)에 적는다
export function mark(o) { const M = o.mark, v = Math.hypot(o.vx, o.vz); M.cx = M.ax = o.x; M.cz = M.az = o.z; M.vf = v; if (v > 1) { M.ux = o.vx / v; M.uz = o.vz / v; } return M; }
const runner = (r, Q) => { if (!Q) return false; if (!Q.mk) return Q.exit; const o = r.off[Q.team][Q.k]; return !o.out && o.flight >= 0; };
// 맡은 적이 등을 돌려 나가는 중인가. S.hunt에 적는다: 0 아니다 · 1 뛰어서 쫓는다 · 2 다 쫓고 서서 함성을 지른다. 기병은 전장 끝까지, 보병은 FL.foot m까지 쫓는다
export function menChase(r, S) {
  if (r.over || S.exit || S.type === TYPE.BOW || S.order === 'retreat' || !runner(r, S.tgt)) { S.hunt = 0; return; }
  if (!S.hunt) { S.hunt = 1; S.huntX = S.ax; S.huntZ = S.az; }
  if (S.hunt === 1 && S.mv !== CAV && Math.hypot(S.ax - S.huntX, S.az - S.huntZ) > FL.foot) S.hunt = 2;
}
// 궁병이 쏠 달아나는 적장: 닿는 데 있으면 먼저 쏜다
export const shootRun = (r, S, range) => r.off[1 - S.team].find(o => !o.out && !o.absent && o.flight >= 0 && Math.hypot(o.x - S.cx, o.z - S.cz) < range);

// ── 맞기 ──
// 달아나다 맞았다: 휘청거린다. 한 번 휘청거린 뒤에는 잠깐 다시 휘청거리지 않는다(한 번 붙었다고 끝까지 묶여 죽지는 않게)
export function lurch(r, q) { if (q.flight >= 0 && r.tick > (q.lurch || 0) + FL.lurchN) q.lurch = r.tick + FL.lurchT; }
// 달아나는 장수가 한 대에 잃는 체력의 끝
export const grazed = (q, d, part = 1) => q.flight >= 0 ? Math.min(d, q.hpMax * FL.skill * part) : d;      // 무장기에 맞을 때(part는 그 무장기에서 이번 한 방의 몫)
export const capped = (q, d) => q.flight >= 0 ? Math.min(d, q.hpMax * (q.round.sides[q.team].ai ? FL.most : FL.mostMan) * (q.round.tick - q.flight < FL.slip ? FL.slipK : 1)) : d;

// ── 컴퓨터 장수가 달아날까 ──
// 남은 힘: 살아 있는 병사(처음에 많던 쪽의 병사 수에 견준 몫) + 장수의 체력(판을 시작할 때에 견준 몫)
function strength(r, t) { let m = 0, h = 0, c = 0; for (const S of r.squads[t]) if (!S.guest) m += S.n; for (const o of r.off[t]) if (!o.absent) { c++; if (!o.out) h += Math.max(0, o.hp) / o.hpMax / o.hp0; } return m / Math.max(1, r.men0[0], r.men0[1]) + FL.hpW * h / Math.max(1, c); }
export function wantsOut(r, o) {
  const T = r.tick, t = o.team, g = r.ground; if (!r.sides[t].ai || barred(r, o) || o.flight >= 0 || r.over || !r.homed || T < 240 || T > r.limit * 30 - 120 || (T + o.idx * 2) % 5 || inGate(g, t)) return null;
  const foes = r.off[1 - t].filter(q => !q.out && !q.absent); if (!foes.length || foes.every(q => q.flight >= 0)) return null;
  const h = o.habit && o.habit in FL.low ? o.habit : 'none', hp = o.hp / o.hpMax, me = strength(r, t), it = strength(r, 1 - t), men = r.squads[t].reduce((a, S) => a + (S.k === o.k ? S.n : 0), 0), u = rand(r.seed, 7, o.idx, 87);
  let foe = foes[0]; for (const q of foes) if (Math.hypot(q.x - o.x, q.z - o.z) < Math.hypot(foe.x - o.x, foe.z - o.z)) foe = q; const his = foe.hp / foe.hpMax, way = wayLeft(r, o), [a, b, lo, hi] = FL.deep; if (way < FL.near) return null;
  if (me < it * FL.half && hp < Math.min(FL.top, (FL.low[h] + (o.nerve - .2) * FL.sway) * clamp(a + b * way / GEO.exit, lo, hi)) * (1 - FL.weary * (1 - o.hp0)) && his > hp * .8 && u >= FL.dare[h]) return 'hurt';
  if (men <= Math.max(3, r.men0[t] / r.off[t].length * FL.few) && me < it * .72 && u < FL.lone[h] * clamp(way / FL.deepL, .25, 1.1)) return 'alone'; return null;
}
