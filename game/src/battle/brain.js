// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 기본 지휘: 한 판이 저절로 굴러가게만 하는 간단한 판단. 진짜 적 지휘는 ai.js가 맡는다(round.brain[team]을 바꿔 끼운다).
// 무장기를 언제 무엇을 쓸지(best, worth)는 둘이 함께 쓴다.
import { rand } from './rand.js';
import { strikes, LAST } from './sense.js';
import { WIND } from './cast.js';
import { heeds, witOf } from './officers.js';
import { areaOf } from './area.js';
import { mindOf } from '../data/skills.js';

export class BasicBrain {
  constructor(level = 1) { this.level = level; this.next = 0; this.charged = -9999; this.full = {}; this.cmd = null; }
  // 매 tick 불린다. r.order, r.cast, r.sense만 쓴다
  think(r, t) {
    const T = r.tick; if (T < this.next) return; this.next = T + 12;
    if (this.t0 === undefined) this.t0 = 10 + rand(r.seed, 0, t, 70) * 30;
    if (T < this.t0) return;
    for (let k = 0; k < r.off[t].length; k++) this.skill(r, t, k);
    const go = c => { if (c !== this.cmd) { this.cmd = c; r.order(t, c); } }, s = r.sense.state(t), type = s.type;
    if (type === 2 && r.ground.kind === 'gate' && r.ground.def !== t && T > 360) { go('advance'); return; }                           // 성문을 치는 궁병은 강 건너에서 쏘고만 있지 않는다
    if (type === 2) { if (s.engaged < .1 && s.shooting < .5) go('advance'); else if (s.shooting >= .6 || s.engaged > .1) go('hold'); return; }   // 궁병은 닿는 데까지 가서 서서 쏜다
    if (this.cmd === 'charge') { if (s.stamina < 30 || T - this.charged > 210) go('advance'); return; }
    const bows = r.sense.state(1 - t).type === 2;                                                     // 궁병에게는 멀리서부터 달려들어 화살을 덜 맞는다
    if (s.gap < (type === 3 ? 44 : bows ? 36 : 19) && s.gap > 5 && s.stamina > 60 && T - this.charged > 900) { this.charged = T; go('charge'); return; }
    go('advance');
  }
  // 찬 무장기 가운데 가장 값진 것을 쓴다. 오래 기다릴수록 눈높이를 낮춘다
  skill(r, t, k) {
    const o = r.off[t][k], W = this.full[k] ||= [0, 0, 0, 0]; if (o.out || hushed(r, o) || foil(r, o)) return;
    const b = best(r, o, W, .06); if (b && b.v > 1) r.cast(t, b.i, b.a.ax, b.a.az, k, true);
  }
}

// 스스로는 무장기를 쓰지 않는 동안: 사람이 몰고 있거나, 앞을 내다보는 머리가 이때(quietT)까지 참으라고 했다
export const hushed = (r, o) => o.driven || r.tick < o.quietT;
// 적장이 R을 알리는 동안 붙잡아 끊는다: 몸에 닿거나 멈추게 하는 것 가운데, 떨어지기 전에 닿을 것만. 썼으면 참
const grips = s => (s.shape.k === 'foe' ? !['shot', 'leash', 'hunt'].includes(s.shape.by) : false) || (s.foeStun || 0) >= .4;
export function foil(r, o) {
  for (const q of r.magic.signs) {
    if (q.team === o.team || q.o.warn !== q.w || !heeds(r, o, q)) continue; const F = q.o, d = Math.hypot(F.x - o.x, F.z - o.z);
    for (let i = 0; i < 3; i++) { const s = o.sk[i]; if (!s || !grips(s) || !r.canCast(o.team, i, o.k)) continue; const h = s.shape; if (h.k === 'foe' ? d > h.range : !areaOf(h, o.x, o.z, F.x, F.z, o.dir).has(F.x, F.z, .5)) continue; if (r.tick + WIND + (h.v ? d / h.v * 30 : 3) + 2 < q.t1 && r.cast(o.team, i, F.x, F.z, o.k, true)) return true; }
  } return false;
}
// 여느 때 범위에 드는 수(sk[i].kills)의 이만큼이 안에 서 있으면 아깝지 않다. 장수의 둘레만 치는 것은 좋은 때가 드물어서 눈높이를 낮춘다
const FAIR = [.86, .8, .72, .64], EASE = { ring: .84, spin: .8, arc: .92, leap: .9, dash: .9, orbit: .84, quake: .84, star: .84, dance: .84 };
// Q는 여느 때만큼 모였을 때 쓴다. 적이 그보다 적게 남았으면 그 사람들을 거의 다(share) 한 번에 쓸어버릴 수 있을 때, few명도 남지 않았으면 적장까지 맞을 때만 쓴다. 모자라면 값을 less로 깎아 더 기다린다
const FULL = { share: .88, few: 8, less: .25 };
// ── 기력 나눠 쓰기 ── 기력은 전쟁이 끝날 때까지 다시 차지 않는다
// cast 무장기 하나에 드는 기력의 어림, keep 앞으로 남은 판마다 남겨 두려는 횟수, late 마지막 판에서 이때(초)가 지나면 R을 기다리지 않는다, less 아낄 때 값을 깎는 몫, wise 지력으로 싸우는 장수는 기력이 넉넉하고 무장기 말고는 할 일이 적으므로 이만큼까지 덜 참는다
export const SAVE = { cast: 15.7, keep: 1.5, late: 80, less: .35, wise: .6 };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// 자리 i를 지금 쓰는 것을 얼마나 참아야 하나(0 참지 않는다 ~ 1 아주 좋은 때만). 앞으로 싸울 판에 견줘 남는 횟수가 적을수록 참는다. 마지막 판 같거나 밀리고 있으면 참지 않고(지면 그 장수는 더 싸우지 못한다), 다 이긴 판에서는 더 참는다
export function thrift(r, o, i) {
  if (!(o.more > 0)) return 0; const R = i !== 3 && o.owns(3) && o.mp >= o.costs[3] ? o.costs[3] : 0, left = (o.mp - o.costs[i] - R) / SAVE.cast, h = r.sense.hope(o.team);
  return clamp(Math.max((o.more * SAVE.keep - left) / SAVE.keep, (h - .86) / .1), 0, 1) * clamp((h - .35) / .25, 0, 1) * (1 - SAVE.wise * mindOf(o));
}
// 이것을 쓰면 R을 쓸 기력이 모자라지나. 모자라면 약한 것을 참는다. 마지막 판에서 R을 쓸 때가 오지 않을 것 같으면(적이 얼마 없거나 다 끝나 간다) 남기지 않는다
function hoard(r, o, i) { if (i === 3 || !o.owns(3) || o.mp < o.costs[3] || o.mp - o.costs[i] >= o.costs[3]) return 1; return o.more > 0 || (r.men(1 - o.team) >= 25 * r.thin && r.tick < SAVE.late * 30) ? .3 : 1; }
// Q W E는 함께 비므로 하나를 쓰면 나머지 둘을 버리는 셈이다. 그래서 차례(turn)를 정해 두고, 그 차례의 때가 오면 바로 쓴다(눈높이도 ease배로 낮다). 다른 것이 먼저 쓸 만해지면 wait초까지만 차례를 기다려 보고, 그래도 때가 오지 않으면 그것을 쓴다
// 놓치기 아까운 때(rare를 넘는 값: 달아나는 적장, 쓰러뜨릴 수 있는 적장)에는 차례를 따지지 않는다. foe는 적장 체력의 온 몫을 다치게 하는 것의 값, hunt는 우리 병사의 이만큼이 함께 몰려가면 아깝지 않다
// use: Q W E가 함께 비므로 한 번 쓰면 때리는 것 하나를 버리는 셈이다. 그만한 값을 못 하는 것들은 차례의 몫을 이만큼으로 줄이고(적지 않은 것은 1), 때리는 것이 지금 더 값지면 그것을 먼저 쓴다. 이런 것의 차례를 기다리느라 때릴 때를 놓치지도 않는다
export const PICK = { share: [.4, .3, .3], wait: 4, ease: .8, rare: 2, foe: 4.4, hunt: .5, use: { gareugi: .35, hyeonhok: .35, maebok: .4, gongseong: .4, bijang: .4, tangeum: .4, hopyo: .4, gilyeolgi: .3, mokchaek: .3, dokmu: .5, noik: .5, naui: .5, gomu: .5, maehok: .5, jebidolgi: .5, gyeoldan: .6, cheongnang: .5, bunsin: .5, chukji: .5 } };
const soft = id => PICK.use[id] !== undefined;
// 이제 쓸 차례인 자리: 바라는 비율(share)에 견줘 지금까지 가장 덜 쓴 것. 처음의 차례는 판과 장수마다 다르다
function turn(r, o) { const own = k => PICK.share[k] * (PICK.use[o.skills[k]] ?? 1); let n = 1, all = 0, b = -1, v = -1e9; for (let k = 0; k < 3; k++) if (o.owns(k)) { n += o.used[k]; all += own(k); } for (let k = 0; k < 3; k++) if (o.owns(k)) { const d = own(k) / all * n - o.used[k] + .3 * rand(r.seed, n * 8 + k, o.idx, 157); if (d > v) { v = d; b = k; } } return b; }
// 찬 자리 가운데 지금 가장 값진 것 { i 자리, a 겨눔(sense.bestAim), v 값 }. W는 자리마다 다 찬 때를 적어 두는 곳, more는 1초 기다릴 때마다 더해 주는 값, bar는 이만큼은 되어야 쓴다는 눈높이(모두 못 미치면 가장 나은 것을 그 값 그대로 돌려준다)
export function best(r, o, W, more, duel = 5, bar = 1) {
  const T = r.tick, L = [], own = o.turn = turn(r, o); let b = null; for (let i = 0; i < 4; i++) if (o.fill[i] < 1) W[i] = 0; else W[i] ||= T;
  for (let i = 0; i < 4; i++) {
    if (!r.canCast(o.team, i, o.k)) continue; const a = r.sense.bestAim(o.team, i, o.k, duel), t = thrift(r, o, i); if (!a || r.sense.scant(o, i, a, t)) continue;
    let v = worth(r, o, a, i, duel); if (v <= 0) continue; if (v < 2 || o.sk[i].shape.k !== 'foe') v *= hoard(r, o, i) * (1 - SAVE.less * t); v += (T - W[i]) / 30 * more * (i === 3 ? .3 : 1) * (1 - t) * Math.min(1, v * 1.3); if (i === own) v /= PICK.ease; const c = { i, a, v }; L.push(c); if (!b || v > b.v) b = c;
  }
  let mine = L.find(c => c.i === own && c.v >= bar); if (soft(o.skills[own])) { const hit = L.filter(c => c.i < 3 && c.v >= bar && !soft(o.skills[c.i])).sort((p, q) => q.v - p.v)[0]; if (hit && (!mine || hit.v >= mine.v)) mine = hit; } const any = L.some(c => c.i < 3 && c.v >= bar); if (!any || mine) W.hold = 0; else W.hold ||= T;                    // hold: 차례가 아닌 것이 먼저 쓸 만해진 때
  if (b && b.i < 3 && b.v >= bar) { const rare = L.find(c => c.i < 3 && c.v >= PICK.rare && (!strikes(o.sk[c.i]) || o.sk[c.i].shape.k === 'foe')); if (mine || rare) b = rare || mine; else if (T - W.hold < PICK.wait * 30) return L.find(c => c.i === 3 && c.v >= bar) || null; }
  // 큰 것을 쓰려는데 묶거나 끌어모으는 것도 차 있으면 먼저 쓴다(기력이 둘 다 될 때만). 다음 생각에서 큰 것이 이어진다
  if (b && b.i === 3 && strikes(o.sk[3])) { const p = L.find(c => c !== b && (o.sk[c.i].pull || (o.sk[c.i].stun >= 2 && !o.sk[c.i].kills)) && c.a.m >= 8 && c.v > .45 && o.mp >= o.costs[c.i] + o.costs[3]); if (p) return { ...p, v: b.v }; }
  return b;
}
// 에워싼 사람들을 한 번에 치우는 것
const RIDS = new Set(['ring', 'spin', 'arc', 'combo', 'smash', 'push', 'orbit', 'quake', 'star', 'dance', 'leap', 'dash', 'zig']);
// 멀리서 거는 것(장수는 제자리에 있다)
const FARS = new Set(['shot', 'hook', 'leash', 'hunt']);
// 곧게 날아가는 것은 맞을 만한 정도(sense.chance)가 이만큼은 되어야 쏜다(솜씨마다)
const LIKELY = [.4, .55, .65];
// 두 장수가 한 적장에게 큰 것을 잇달아 쓸 때 띄우는 사이(tick)
const SPLIT = 130;
// 지금 쓸 값: 1이면 아깝지 않다. 0이면 쓰지 않는다(적이 없거나 닿지 않는다). a는 sense.bestAim이 돌려준 겨눔, duel은 적장 하나를 병사 몇 명으로 치나
export function worth(r, o, a, i, duel = 5) {
  const s = o.sk[i], h = s.shape, T = r.tick, hp = o.hp / o.hpMax;
  if (h.k === 'foe') {                                                                // 적장 노리기: 닿을 때만. 달아나는 적장과 쓰러뜨릴 수 있는 적장에게는 아끼지 않는다
    const q = a.q; if (!q || !a.foe) return 0; const run = q.flight >= 0, d = r.magic.bite(o, i, q), left = q.hp - q.dmgIn, weak = 1 - left / q.hpMax, far = FARS.has(h.by), p = a.p * (1 - .04 * a.far); if (a.p < 1 && a.p < LIKELY[witOf(r, o.team)]) return 0;
    if (h.by === 'hunt') { const near = r.sense.count(o.team, q.x, q.z, 24); return run ? near > 5 ? 2.2 : 0 : Math.min(1.4, a.m / Math.max(1, r.men(o.team) * PICK.hunt) * (near > 5 ? 1 : .7) * (1 + .6 * weak)); }                                      // 몰이사냥은 둘레의 우리 병사가 많을수록
    if (run) return 3 * p; if (d >= left) return 2.6 * p; if (q.aimBy !== o && T - q.aimT < SPLIT) return 0;                 // 짝이 방금 같은 적장에게 큰 것을 썼으면 숨을 돌리고 쓴다(한순간에 반이 깎이지 않게)
    let v = i === 3 ? 1.2 + .5 * weak : Math.min(1.5, PICK.foe * d / q.hpMax) * (1 + .7 * weak);
    if (s.seal) v += q.owns(3) && q.fill[3] > .8 ? .5 : .25; if (s.vuln) v += .35; if (s.foeStun) v += .12 * s.foeStun; if ((s.walk || h.by === 'toss' || h.by === 'hook') && o.pals > 3) v += .3; if ((s.bind || s.pin || h.by === 'leash') && weak > .45) v += .3;
    if (far) { if (T - q.dashT < 18 || T < q.riding) v *= .5; } else v *= (1 - .8 * r.sense.danger(o, q.x, q.z)) * (hp < .3 ? .4 : 1); return v * p;
  }
  if (!strikes(s)) return a.aid;
  const all = r.men(1 - o.team), most = s.kills * r.sense.crowd(1 - o.team, i, o.arts[i]), men = Math.min(most, Math.max(3, all * .42)), base = men * FAIR[i] * (EASE[h.k] || 1);                 // 적이 적게 남았으면 적게 쓰러뜨려도 아깝지 않다
  let v = (a.n + a.foe * duel * Math.min(1.5, s.duel * o.powers[i] / 30) + a.m * (s.stun || 0) * .08) / base; const p = r.sense.peril(o, i); if (p) v /= 1 - LAST.ease * p; else if (i === 3 && a.n < men * .5 && all > 20) v *= .55; if (i === 0 && all && (all < FULL.few ? !a.foe : a.n < Math.min(most * .97, all * FULL.share))) v *= FULL.less;                    // R은 한 전쟁에 한 번이다
  if (h.k === 'leap' || h.k === 'zig' || h.k === 'dash') v *= (1 - .75 * r.sense.danger(o, h.k === 'leap' ? a.ax : o.x + o.dir * 14, h.k === 'leap' ? a.az : o.z)) * (hp < .3 ? .3 : 1);         // 홀로 뛰어들었다가 살아 나올 수 있을 때
  if (o.boxed > .6 && RIDS.has(h.k)) v *= 1.3; if (h.k === 'barrage' && o.near > 3) v *= .6; if (T - o.pullT < 100 && a.n > 0) v *= 1.4;                                         // 방금 끌어모았으면 큰 것을 이어 쓴다
  return v;
}
