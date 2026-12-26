// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 누구를 내보낼까: 병종, 땅, 남은 병사, 체력과 기력, 원한을 보고 고른다. 적장과 '맡기기'가 함께 쓴다.
import { TROOP } from '../data/officers.js';
import { SKILLS, costOf } from '../data/skills.js';
import { KIT_OF } from '../data/kits.js';
import { autoArts } from '../data/growth.js';
import { kindsOf } from './plan.js';
import { K as RULES } from './const.js';
import { rand } from './rand.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), K = 4, DRY = .08;            // DRY: 기력이 바닥난 장수가 약해지는 몫
// 찍은 무장기 단계의 합(0~8)
export const learned = o => (o.arts || (o.id ? autoArts(o.id, o.lv || 10) : [1, 1, 1, 1])).reduce((a, b) => a + b, 0);
// 장수의 실력을 숫자 하나로. 무력 80, 통솔 80, 레벨 10이면 1쯤이다
export const quality = o => Math.exp(.009 * (o.str - 80) + .002 * (o.lead - 80) + .002 * ((o.int || 60) - 70) + .02 * ((o.lv || 10) - 10) + .03 * (learned(o) - 4));
export function landOf(troop, z, t, def) {
  switch (z.terrain) {
    case 'hill': return z.up === t ? (troop === 'bow' ? 1.16 : 1.06) : z.up === 1 - t ? (troop === 'bow' ? .91 : .96) : 1;       // 활은 높은 데서 멀리 닿고 낮은 데서 짧게 닿는다
    case 'ford': return troop === 'spear' ? 1.06 : troop === 'bow' ? 1.05 : 1;                    // 강을 앞에 두고 물에 든 적을 쏜다
    case 'forest': return troop === 'sword' ? 1.07 : troop === 'bow' ? .88 : 1;
    case 'bridge': return troop === 'sword' ? 1.07 : 1;
    case 'gate': return (troop === 'sword' ? 1.06 : troop === 'bow' && def ? 1.12 : 1) * (def ? 1.04 : 1);
    case 'street': return troop === 'sword' ? 1.05 : 1;
    default: return 1;
  }
}
export const typeOf = (a, b) => (TROOP[a].beats.includes(b) ? 1.07 : TROOP[a].weak.includes(b) ? 1 / 1.07 : 1);
// 그 장수가 이끄는 병종과 그 몫 [[병종, 몫], …](합은 1, 제 병종이 먼저). 진(plan)에서 부대마다 고른 병종을 센다. two 두 명씩 나서는 싸움인가
export const mixOf = (o, plan, men = 100, two = true) => { const who = { id: o.id, troop: o.troop, men }; return kindsOf(plan, two ? [who, null] : [who])[0]; };
const over = (A, f) => A.reduce((n, [k, p]) => n + p * f(k), 0), meet = (A, B, f) => over(A, a => over(B, b => f(a, b)));      // 몫대로 고르게 섞은 값
const firm = (o, A) => 1 - (1 - RULES.second) * A.reduce((n, [k, p]) => n + (k === o.troop ? 0 : p), 0);                         // 제 병종이 아닌 부대는 조금 약하다

// 다음 판에 쓸 수 있는 무장기의 몫(0 하나도 못 쓴다 ~ 1 배운 것을 모두). 기력은 전쟁이 끝날 때까지 다시 차지 않고, Q W E는 판마다, R은 전쟁마다 한 번이다. 싼 것부터 센다
export const fuel = (o, mp) => { const L = (o.skills || []).map((s, i) => (SKILLS[s] && (o.arts?.[i] ?? 1) && !(i === 3 && o.ult) ? costOf(s, i) : 0)).filter(Boolean).sort((a, b) => a - b); let n = 0; for (const c of L) if (mp >= c) { mp -= c; n++; } return L.length ? n / L.length : 1; };
// c와 e는 choices()의 한 칸
function power(b, t, c, e) {
  const o = c.off, z = b.zones[b.front], narrow = z.terrain === 'bridge' || z.terrain === 'gate', depth = t ? Math.max(0, b.front - 2) : Math.max(0, 2 - b.front), A = mixOf(o, b.sides[t].plan, c.troops, b.per > 1), B = mixOf(e.off, b.sides[1 - t].plan, e.troops, b.per > 1);
  return Math.pow(Math.max(1, c.troops) * firm(o, A) / 200, narrow ? .75 : 1.1) * quality(o) * meet(A, B, typeOf) * over(A, k => landOf(k, z, t, b.siege && t === b.defender)) * (1 + .06 * depth) * Math.pow(clamp(c.hp / (o.hpMax || 200), .05, 1), .7) * (c.state === 'stay' ? 1.05 : 1) * (1 - .035 * Math.min(3, c.tired || 0)) * (1 - DRY * (1 - fuel(o, c.mp)));
}
const plain = (b, t, c, e) => 1 / (1 + Math.pow(power(b, 1 - t, e, c) / power(b, t, c, e), K));
// 고르는 화면이 사람에게 말하는 가망. 진짜 판 5000번(레벨 1~30, 들판 언덕 여울 숲 다리, 한 명씩과 두 명씩)에 맞춘 식이다. 이긴 쪽을 맞힌 몫은 한 명씩 77%, 두 명씩 78%이고, 말한 가망과 진짜로 이긴 몫은 5% 안에서 같다. 모두 로짓에 더하는 값이다
// men과 land와 hp는 로그에, str lead int lv는 1마다, arts는 익힌 단계 하나마다. 컴퓨터가 고르는 것(worth)과 천하의 빠른 계산에는 닿지 않는다
const ODDS = { men: 2.8, str: .037, lead: .032, int: .006, lv: .07, arts: .32, type: .39, land: 4.2, hp: 1.6, home: .23, stay: .2, tired: .14, dry: .33 };
// 장수마다의 솜씨(제 무장기를 가진 장수의 값, 없으면 갈래의 값). 넷을 다 강화했을 때의 값이고, 덜 배웠으면 절반까지 줄인다
const KNACK = {
  blade: -.4, spear: -.1, guard: -.2, brute: -.2, rider: -.1, archer: 0, sage: -.2, schemer: -.3, civil: .5, beauty: .1, mystic: -.2, nanman: -.4,
  xuchu: 1, zhugeliang: 1, lvbu: .7, machao: .5, guanyu: .3, zhaoyun: .3, sunquan: .2, sunshangxiang: .2, zhangliao: .1, ganning: 0, caocao: 0, huangzhong: -.1, zhangfei: -.2, liubei: -.4, xiahoudun: -.5, zhouyu: -.5,
}, HABIT = { charge: .54, hunt: .58, trick: -.29, hold: -.54 }, FOE = [-1.5, -.5, .2];      // 컴퓨터가 버릇대로 싸울 때, 난이도(쉬움 보통 어려움)마다 사람 편과 맞서는 적
function odds(b, t, c, e) {
  const o = c.off, S = b.sides, z = b.zones[b.front], narrow = z.terrain === 'bridge' || z.terrain === 'gate', depth = t ? Math.max(0, b.front - 2) : Math.max(0, 2 - b.front), n = learned(o), W = ODDS, A = mixOf(o, S[t].plan, c.troops, b.per > 1), B = mixOf(e.off, S[1 - t].plan, e.troops, b.per > 1);
  return W.men * (narrow ? .7 : 1) * Math.log(Math.max(1, c.troops) * firm(o, A)) + W.str * o.str + W.lead * o.lead + W.int * (o.int || 60) + W.lv * (o.lv || 10) + W.arts * n + W.type * meet(A, B, (x, y) => (TROOP[x].beats.includes(y) ? 1 : 0)) + W.land * Math.log(over(A, k => landOf(k, z, t, b.siege && t === b.defender))) + W.home * depth
    + W.hp * Math.log(clamp(c.hp / (o.hpMax || 200), .05, 1)) + (c.state === 'stay' ? W.stay : 0) - W.tired * Math.min(3, c.tired || 0) - W.dry * (1 - fuel(o, c.mp))
    + (KNACK[o.id] ?? KNACK[KIT_OF[o.id]] ?? KNACK.blade) * (.5 + n / 16) + (S[t].human ? 0 : HABIT[o.habit] || 0) + (S[1 - t].mine && !S[t].mine ? FOE[b.difficulty] ?? 0 : 0);
}
export const chance = (b, t, c, e) => 1 / (1 + Math.exp(odds(b, 1 - t, e, c) - odds(b, t, c, e)));

// 고를 만한 정도: 이길 가망에, 원한이 있는 상대인지, 다쳐서 붙잡힐 위험이 큰지를 더한다
function worth(b, t, c, foes, sure) {
  const v = foes.map(e => plain(b, t, c, e)), avg = v.reduce((a, x) => a + x, 0) / v.length, low = Math.min(...v); let s = sure ? avg : .55 * low + .45 * avg;
  if (c.off.target && foes.some(e => e.off.id === c.off.target)) s += sure ? .12 : .05; const hp = c.hp / (c.off.hpMax || 200); if (hp < .35) s -= .25; if (c.troops < c.full * .35) s -= .06; return s;
}
const noise = (b, t, i) => (rand(b.seed, b.no + 1, i + t * 8, 301) - .5) * [.22, .08, .03][b.levelOf ? b.levelOf(t) : 1];
function table(b, t) { const see = b.seen(t), C = b.choices(1 - t), foes = see ? see.map(i => C.find(c => c.i === i)) : C.filter(c => c.state !== 'out'); return { sure: !!see, foes, mine: b.choices(t).filter(c => c.state !== 'out') }; }

export function pickOne(b, t) { const { sure, foes, mine } = table(b, t); return mine.map(c => [worth(b, t, c, foes, sure) + noise(b, t, c.i), c.i]).sort((x, y) => y[0] - x[0] || x[1] - y[1])[0][1]; }
// 두 명이 함께 나설 때: 위쪽은 상대의 위쪽과, 아래쪽은 아래쪽과 마주 선다
export function pickTwo(b, t) {
  const { sure, foes, mine } = table(b, t); let best = null, bv = -9;
  for (const p of mine) for (const q of mine) {
    if (p === q) continue; const v = sure && foes.length > 1 ? worth(b, t, p, [foes[0]], true) + worth(b, t, q, [foes[1]], true) : worth(b, t, p, foes, sure) + worth(b, t, q, foes, sure) - (p.i > q.i ? .001 : 0), w = v + noise(b, t, p.i) + noise(b, t, q.i + 5);
    if (w > bv) { bv = w; best = [p.i, q.i]; }
  }
  return best || [mine[0].i];
}

// ── 컴퓨터가 세우는 진 ──
// me, foe 나서는 장수들 [{ id, troop, men }] · land 땅 · up 높은 데 섰나(1 우리, -1 적, 0 아무도) · keep 성문을 지키나 · level 솜씨(0 쉬움, 1 보통, 2 어려움) · last 상대가 바로 앞에 세운 진 · seed, no(몇째 판), t(어느 편)는 조금씩 달라지게
// 돌려주는 값은 { style }. 쉬움은 거의 두 겹으로만 서고, 보통은 병종과 땅과 병사의 수에 맞추고, 어려움은 상대가 앞서 세운 진까지 본다. 천하는 첫 판의 것을 미리 정해 setup에 적고(전투 준비 화면에 보인다), 그 뒤에는 판마다 battle.js가 부른다
export function styleFor({ me = [], foe = [], land = 'plain', up = 0, keep = false, level = 1, last = null, seed = 1, no = 0, t = 1 } = {}) {
  const sum = L => L.reduce((n, o) => n + (o.men || 0), 0), part = (L, k) => L.reduce((n, o) => n + (o.troop === k ? o.men || 0 : 0), 0) / Math.max(1, sum(L)), narrow = land === 'bridge' || land === 'gate' || land === 'street', more = foe.length ? sum(me) / Math.max(1, sum(foe)) : 1, bow = part(me, 'bow'), foes = part(foe, 'bow');
  const w = { base: 1, bows: bow > .4 ? 1.35 : .8, wings: narrow ? .1 : more > 1.12 ? 1.3 : .8, wedge: (more < .9 ? 1.1 : .7) + .4 * foes - .4 * bow, line: narrow ? .05 : .35 + .5 * bow, flank: narrow ? .2 : .7, deep: narrow ? 1.7 : .3 };
  if (up > 0) { w.bows *= 1 + .3 * bow; w.line *= 1 + .4 * bow; } if (keep) { w.deep *= .7; w.base *= 1.4; } if (level < 1) { for (const k in w) w[k] *= .22; w.base = 1; }
  if (level > 1 && last?.style) for (const k in w) w[k] *= ANSWER[last.style]?.[k] ?? 1;
  let all = 0; for (const k in w) all += w[k] = Math.pow(Math.max(.02, w[k]), level > 1 ? 2.2 : 1.4); let u = rand(seed, no + 1, t, 311) * all; for (const k in w) if ((u -= w[k]) <= 0) return { style: k }; return { style: 'base' };
}
// 상대가 앞서 세운 모양에 맞서 더 자주 고르는 모양(곱하는 수)
const ANSWER = { line: { wedge: 1.7, deep: 1.3 }, deep: { wings: 1.7, line: 1.3 }, wedge: { base: 1.4, wings: 1.3 }, wings: { wedge: 1.5, flank: 1.2 }, bows: { wedge: 1.4, flank: 1.3 }, flank: { base: 1.3, wings: 1.2 }, base: { wings: 1.3, bows: 1.2 } };
export { clamp };
