// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 빠른 전투 계산. 컴퓨터 군주끼리의 싸움과 대륙 시험에 쓴다.
// 받는 값은 Battle과 같은 setup, 돌려주는 값은 battle.result와 같은 모양이다.
// 규칙은 진짜 전투와 같다: 다섯 구역, 가운데에서 시작, 진 장수는 다시 못 나오고 이긴 장수는 남은 병사와 체력 그대로 이어 싸운다. 한 전투 안에서는 병사도 체력도 늘지 않는다.
// setup.per가 2면 둘씩 함께 나선다. 한 명만 남은 쪽은 혼자 나선다. 진 쪽의 두 장수는 모두 물러나고, 이긴 쪽에서도 쓰러진 장수는 다시 나오지 못한다.
// 누구를 내보낼지는 진짜 전투의 choose.js가 그대로 정한다. 여기서 어림하는 것은 판 하나의 승패와, 그 판이 끝났을 때 남는 병사와 체력뿐이다.
import { KITS, KIT_OF } from '../data/kits.js';
import { ITEMS } from '../data/world.js';
import { costOf, energyOf, mindOf } from '../data/skills.js';
import { giftOf } from '../data/growth.js';
import { pickOne, pickTwo, mixOf } from '../battle/choose.js';
import { Rng, clamp } from './rand.js';

// 진짜 전투(src/battle)를 끝까지 싸우게 해서, 판 하나하나의 승패와 남은 수로 맞춘 값이다. 엔진의 숫자가 바뀌면 다시 맞춘다.
// 힘은 곱으로 쌓는다. 두 장수의 힘의 비가 r이면 이길 가망은 r^K / (1 + r^K)다.
export const Q = {
  K: 3.95, K2: 5.53,       // 힘의 차이가 승패로 드러나는 정도(한 명씩, 둘씩). 작을수록 뜻밖의 일이 잦다
  HARD: [.777, 1.032, 1.169],   // 플레이어와 싸우는 적의 힘에 곱하는 수(난이도마다). 진짜 전투를 난이도마다 260번 저절로 싸우게 한 결과와 이기는 몫이 같게 맞춘다
  MASS: 1, NARROW: .81, OWN: 15, // 병사 수의 무게: 넓은 땅, 다리와 성문. 장수 자신은 병사 OWN명과 맞먹는다
  STR: .039, LEAD: .051, INT: .026, LV: .031, HPMAX: -.065, // 능력 20점마다, 레벨 1마다, 체력 끝이 e배일 때 더해지는 힘(자연로그)
  MIND: [-.034, -.076],       // 지력으로 싸우는 장수(data/skills.js의 mindOf가 1)에게 더해지는 힘: 10레벨까지, 그 뒤로 레벨이 10 오를 때마다. 무장기가 더 많이 쓰러뜨리지만 레벨이 오를수록 힘으로 싸우는 장수의 칼이 따라잡는다
  GIFT: .646,                  // 타고난 솜씨(data/growth.js의 giftOf가 주는 넓이의 자연로그)마다. 솜씨가 좋은 장수일수록 무장기에 병사가 더 든다
  ARTS: [[0, .128, .185], [0, .111, .175], [0, .069, .05], [0, .251, .27]], ITEM: [.38, .07], // 무장기 자리(Q W E R)마다 [못 배움, 배움, 강화], 보물이 올려 주는 무장기의 힘과 빠르기
  USE: [.9, .5, .63, .96], // 낼 수 있는 무장기를 한 판에 쓰는 몫(Q W E R). 그만큼 기력이 준다. 기력은 전쟁이 끝날 때까지 차지 않는다
  WEARY: .37, WEARY1: -.02,  // 지친 장수: 체력이 k면 힘은 e^(-WEARY(1-k))배다. 한 명씩 맞붙은 판에서는 WEARY1이 더해져 더 무겁다
  TYPE: { sword_spear: 1.044, sword_bow: 1.053, spear_bow: .937 }, // 병종 상성: 앞의 병종이 뒤의 병종을 마주할 때의 힘(거꾸로면 나눈다)
  OTHER: .9, CALL: 1.029, DEPTH: .027, FRESH: 1.001, // 제 병종이 아닌 부대(전투의 규칙과 같은 수), 격문, 본진에 한 구역 가까울 때마다, 앞판을 진 쪽에서 새로 나선 장수
  OUT: .988, GATE: 1.013, WALL: .178, RUSH: .153, // 성 밖 벌판에서 치러 온 쪽, 성문을 지키는 쪽(바탕, 성벽 100마다, 치러 온 장수의 병사가 적을수록). 성벽의 화살은 큰 부대일수록 덜 아프다
  FIRE: .184, VOLLEY: .036,    // 화공(첫 판)과 연노가 더하는 힘
  ALONE: .715,               // 혼자서 둘을 맞는 장수(둘의 힘은 그냥 더한다)
  REAR: .979,                // 병사들 뒤에 선 장수(Off.post 'rear')
  DRAW: .002,             // 비길 가망
  // 스스로 싸울 때의 솜씨: 버릇과 무장기 갈래(data/kits.js)마다. 사람이 몰면 달라지므로 장수의 실력(quality)에는 넣지 않는다
  HABIT: { charge: 1.01, hold: .94, trick: 1.01, hunt: .95 },
  KIT: {
    blade: 1.05, spear: 1.05, guard: 1.11, brute: 1.08, rider: .87, archer: .94, sage: 1.16, schemer: 1.01, civil: 1.06, beauty: .97, mystic: .94, nanman: 1,
    caocao: .92, ganning: 1.02, guanyu: 1.05, huangzhong: .96, liubei: .92, lvbu: 1.1, machao: 1.07, sunquan: 1.05,
    sunshangxiang: 1.06, xiahoudun: .96, xuchu: .93, zhangfei: 1.01, zhangliao: .83, zhaoyun: .88, zhouyu: 1.02, zhugeliang: 1.06,
  },
  // 땅과 병종. gateA 성문을 치는 쪽, gateD 지키는 쪽, hillU 언덕 위, hillL 언덕 아래
  LAND: {
    bridge: { bow: .97, spear: .99, sword: 1.04 },
    camp: { bow: .98, spear: 1.01, sword: 1.01 },
    ford: { bow: .98, spear: 1.14, sword: .89 },
    forest: { bow: .95, spear: 1, sword: 1.05 },
    gateA: { bow: .97, spear: .92, sword: 1.12 },
    gateD: { bow: 1.07, spear: .95, sword: .99 },
    hall: { bow: 1.03, spear: .98, sword: .99 },
    hillL: { bow: .96, spear: .93, sword: 1 },
    hillU: { bow: 1.13, spear: 1.01, sword: .98 },
    plain: { bow: 1.03, spear: 1.03, sword: .94 },
    street: { bow: .96, spear: 1.03, sword: 1.01 },
  },
};
// 판이 끝난 뒤에 남는 몫. 모두 더해서 로지스틱에 넣는다.
// base 바탕, z 이긴 쪽이 앞선 정도, won 이긴 장수가 지친 만큼, lost 진 장수가 지친 만큼, ratio 이긴 쪽 병사가 많은 만큼, two 둘씩 싸운 판, more 둘이 혼자인 적을 이긴 판, lone 혼자서 둘을 이긴 판, size 두 편의 병사가 많은 만큼(한 장수에 200명이면 0), habit 진 장수의 버릇, foe 진 쪽의 병종, mine 이긴 쪽의 병종, rear 그 장수가 병사들 뒤에 섰을 때, luck 흔들림
export const AFTER = {
  men:  { base: -1.51, z: .43, won: .23, lost: .49, ratio: .54, two: -.39, size: .21, more: 1.01, lone: -.2, rear: -.03, habit: { charge: -.31, hunt: -.42, trick: -.12 }, foe: { bow: -.49, spear: -.09 }, mine: { bow: .49, spear: -.25 }, luck: 1.46 },   // 이긴 쪽 병사
  hp:   { base: .07, z: .33, won: .04, lost: .41, ratio: .35, two: -.31, size: -.27, more: .57, lone: -.02, rear: .51, habit: { charge: -.36, hunt: -.42, hold: .12, trick: .27 }, foe: {}, mine: { bow: .96, spear: -.1 }, luck: 1.38 },                         // 이긴 장수의 체력
  lose: { base: -4.65, z: .18, won: .83, lost: .74, ratio: -1.28, two: -1.78, size: 1.4, more: .75, lone: .93, rear: -1, habit: { charge: -.11, hunt: .58, hold: .34, trick: .34 }, foe: { bow: -.3, spear: -.22 }, mine: { bow: -1.51, spear: -.53 }, luck: 3.09 },    // 진 쪽 병사
  run:  { base: -1.97, z: -.05, won: .86, lost: .94, ratio: .83, two: .36, size: -.46, more: .23, lone: -.13, rear: .07, habit: { charge: -.13, hold: .18, trick: .1 }, foe: { bow: .12 }, mine: { bow: .7, spear: -.14 }, luck: 1.49 },                                               // 달아나 벗어난 장수의 체력
  hurt: { base: -1.85, z: -.42, won: 1, size: -.1, more: .1, rear: -.4, men: .18 },   // 둘씩 싸운 판에서 이긴 쪽의 한 장수가 쓰러질 가망. men 쓰러진 장수의 병사는 이만큼만 남는다
  fall: { base: .02, z: .14, won: -1.03, lost: -.53, ratio: -.56, two: .39, size: -.07, more: -.03, lone: -.21, rear: .06, habit: { charge: 1.79, hold: -.51, trick: -.35, hunt: 1.62 }, foe: { bow: .41 }, mine: { bow: -.65 }, int: -.11, str: .08, corner: 4.97, cage: 3.5 },  // 진 장수가 쓰러질 가망. int 진 장수의 지력 20점마다, str 이긴 장수의 무력 20점마다, corner 성문을 등지고 싸울 때(달아나지 않는다), cage 십면매복에 걸려 달아날 길이 막혔을 때
  same: .46,              // 흔들림이 함께 움직이는 정도: 판이 일찍 끝나면 모두 많이 남는다
};
const rear = f => (f.off.post === 'rear' ? 1 : 0), HORSES = new Set(ITEMS.filter(i => i.kind === 'horse').map(i => i.id));
const share = o => (o.hpMax ? clamp((o.hp ?? o.hpMax) / o.hpMax, 0, 1) : 1), vigorMul = (k, solo) => Math.exp(-(Q.WEARY + (solo ? Q.WEARY1 : 0)) * (1 - clamp(k, 0, 1))), sig = v => 1 / (1 + Math.exp(-v));
// 장수의 체력에 따른 힘. 가득 차 있으면 1이다. solo는 한 명씩 맞붙은 판
export const vim = (o, solo = false) => vigorMul(share(o), solo);

// 무장기의 힘. 한 판에 Q W E를 저마다 한 번씩 쓸 수 있어 많이 배운 장수가 더 여러 번, 강화한 장수가 더 세게 쓴다. arts가 없으면 10레벨 장수처럼 넷을 찍은 것으로 본다
const USUAL = [2, 1, 1, 0], arms = arts => arts.reduce((a, k, i) => a + (Q.ARTS[i][k] || 0), 0);
// 전쟁을 시작할 때의 기력. 레벨과 지력이 정하고, 밖에서 받은 100은 가득 찬 것이다(battle.js와 같은 규칙)
const fresh = o => { const m = energyOf(o.lv ?? 10, o.int ?? 65); return o.mp >= 100 ? m : Math.min(o.mp ?? m, m); };
// 판이 시작될 때: can 기력으로 낼 수 있는 자리(싼 것부터), dry 배웠지만 이번 판에 쓰지 못하는 무장기만큼 빠지는 힘. R은 한 전쟁에 한 번뿐이다
const load = f => { const o = f.off; let m = f.mp, v = 0; f.can = []; (o.arts || USUAL).forEach((k, i) => { if (!k) return; const c = costOf(o.skills?.[i], i); if (m >= c && !(i === 3 && o.ult)) { m -= c; f.can.push([i, c]); } else v += Q.ARTS[i][k] || 0; }); f.dry = Math.exp(-v); };
// 판이 끝나면 쓴 만큼 기력이 줄고, R은 쓴 것이 된다(거의 언제나 처음 쓸 수 있는 판에 쓴다)
const pay = f => { for (const [i, c] of f.can) { f.mp -= c * Q.USE[i]; if (i === 3) f.off.ult = true; } };
// 장수의 실력을 숫자 하나로. 솜씨가 평범한 장수가 무력 80, 통솔 80, 지력 70, 레벨 10이면 1이다
export const quality = o => Math.exp(Q.STR * (o.str - 80) / 20 + Q.LEAD * (o.lead - 80) / 20 + Q.INT * (o.int - 70) / 20 + Q.LV * (o.lv - 10) + Q.HPMAX * Math.log((o.hpMax || 200) / 200) + (Q.MIND[0] + Q.MIND[1] * Math.max(0, o.lv - 10) / 10) * mindOf(o) + Q.GIFT * Math.log(giftOf(o.id, o.lv).area)
  + Q.ITEM[0] * ((o.skill || 1) - 1) + Q.ITEM[1] * ((o.speed || 1) - 1) + arms(o.arts || USUAL) - arms(USUAL));
// 스스로 싸울 때의 솜씨. 진짜 전투의 컴퓨터 장수가 그 버릇과 무장기로 얼마나 잘 싸우나
export const knack = o => (Q.HABIT[o.habit] || 1) * (Q.KIT[KITS[o.id]?.own ? o.id : KIT_OF[o.id] || 'blade'] || 1);
export const typeMul = (a, b) => (a === b ? 1 : Q.TYPE[a + '_' + b] || 1 / Q.TYPE[b + '_' + a]);
export function landMul(troop, zone, team, wall, defender) {
  const t = zone.terrain, gate = t === 'gate', m = Q.LAND[gate ? (defender ? 'gateD' : 'gateA') : t === 'hill' ? (zone.up === team ? 'hillU' : 'hillL') : t]?.[troop] || 1;
  return gate && defender ? m * (Q.GATE + wall / 100 * Q.WALL) : m;
}

// 진(plan)이 제 병종이 아닌 부대를 섞을 때 그 장수가 이끄는 병종과 몫 [[병종, 몫], …]. 섞지 않았으면 null. 세는 것은 전투와 같은 battle/choose.js의 mixOf다. 밑그림 가운데 병종을 섞는 것은 '활 뒤로'뿐이다
const blend = (o, plan, men, two) => { const L = mixOf(o, plan, men, two); return L.length > 1 || L[0][0] !== o.troop ? L : null; };

// 장수 없이 지키는 성 사람들(sides[t].mobs)과의 싸움. 한 판을 지면 성문을 열므로 판이 하나뿐이다(battle.js의 crowd와 같은 규칙). 진짜 전투 135판으로 맞췄다: 장수가 나서면 거의 언제나 이기고, 잃는 병사만 성 사람의 수에 따라 다르다.
// lone 혼자, pair 둘이 나설 때 [바탕, 성 사람이 우리 병사의 e배일 때 더해지는 것, 흔들림](로지스틱에 넣으면 잃는 몫), troop 이끄는 장수의 병종마다, hp 남는 체력, left 성문을 열 때 남는 성 사람의 몫, late 활 든 장수 혼자서는 성 사람 50명을 넘는 40명마다 이만큼 시간이 모자란다
export const TOWN = { lone: [.32, 1.55, 1.3], pair: [-.26, 1.83, .76], troop: { sword: -.6, spear: .4, bow: 0 }, hp: [.91, .98], left: .14, late: .3 };
export const townOdds = (troops, n) => (troops.length > 1 ? .99 : troops[0] === 'bow' ? clamp(1 - TOWN.late * (n - 50) / 40, .5, .98) : .98);
function townBattle(setup, t) {
  const rng = new Rng(setup.seed ?? 1), w = 1 - t, A = setup.sides[w], n = setup.sides[t].mobs.reduce((a, m) => a + m.n, 0), two = (setup.per || 1) > 1, go = A.officers.slice(0, two ? 2 : 1), pair = go.length > 1, sent = go.reduce((a, _, i) => a + A.troops[i], 0), won = rng.next() < townOdds(go.map(o => o.troop), n);
  const [base, by, luck] = pair ? TOWN.pair : TOWN.lone, loss = sig(base + by * Math.log(n / Math.max(1, sent)) + go.reduce((a, o) => a + TOWN.troop[o.troop], 0) / go.length + luck * 3 * rng.bell()), left = A.troops.map((m, i) => (i < go.length ? Math.max(won ? 1 : 0, Math.round(m * (1 - loss))) : m));
  const hp = A.officers.map((o, i) => share(o) * (i < go.length ? 1 - 2 * (1 - TOWN.hp[+pair]) * rng.next() : 1)), town = Math.round(n * (won ? TOWN.left : .3 + .4 * rng.next())), at = (mine, foe) => (w ? [foe, mine] : [mine, foe]), of = f => Object.fromEntries(A.officers.map((o, i) => [o.id, f(i)]));
  return {
    winner: won ? w : t, how: 'empty', rounds: 1, front: 2 + ((won ? w : t) ? -1 : 1), gate: won && setup.kind === 'siege', fallen: [[], []], fought: at(go.map(o => o.id), []), igan: [null, null], troops: at(of(i => left[i]), {}), full: at(of(i => A.troops[i]), {}), hp: at(of(i => Math.round(hp[i] * 1000) / 1000), {}), mobs: at(0, town),
    log: [{ no: 1, zone: 2, off: at(two ? go.map(o => o.id) : go[0].id, []), winner: won ? w : t, how: won ? 'men' : 'time', fallen: two ? [] : null, lost: at(A.troops.reduce((a, m) => a + m, 0) - left.reduce((a, m) => a + m, 0), n - town) }],
  };
}
// opt.edge: [왼쪽, 오른쪽] 힘에 곱하는 수. 사람이 직접 싸울 때의 솜씨를 흉내 낼 때 쓴다.
export function quickBattle(setup, opt = {}) {
  const town = setup.sides.findIndex(s => !s.officers.length && s.mobs?.length); if (town >= 0 && setup.sides[1 - town].officers.length) return townBattle(setup, town);
  const rng = new Rng(setup.seed ?? 1), siege = setup.kind === 'siege', att = setup.attacker ?? 0, wall = setup.wall || 0, zones = setup.zones, cap = setup.cap || 7, deep = setup.sides.some(s => s.officers.length > 3) ? .5 : 1, two = (setup.per || 1) > 1, led = setup.sides.some(s => s.human || s.mine);
  const S = setup.sides.map((s, t) => ({
    human: s.human, keep: !!(s.human || s.mine), plan: s.plan || null, tactic: s.tactic || null, wit: s.wit || 60, edge: ((opt.edge && opt.edge[t]) || 1) * (led && !(s.human || s.mine) ? Q.HARD[setup.difficulty ?? 1] : 1),
    fs: s.officers.map((o, i) => ({ i, off: { ...o, ult: !!o.ult }, mix: blend(o, s.plan, s.troops[i], two), horse: (o.items || []).some(x => HORSES.has(x?.id || x)), q: quality(o) * knack(o), troops: Math.max(1, Math.round(s.troops[i])), full: Math.max(1, Math.round(s.troops[i])), hp: o.hp ?? o.hpMax ?? 200, max: o.hpMax || 200, mp: fresh(o), can: [], dry: 1, tired: 0, state: 'fresh' })),
  }));
  // 반계: 적의 군사기를 막는다. 책사의 지력이 더 높으면 그대로 되돌려 준다. 십면매복은 풀기만 한다(battle.js와 같은 규칙)
  const T = S.map(s => s.tactic), back = [false, false]; for (const t of [0, 1]) if (T[t] === 'bangye') { const foe = T[1 - t]; S[t].tactic = null; if (foe && foe !== 'bangye') { S[1 - t].tactic = null; if (foe !== 'simmyeon' && S[t].wit > S[1 - t].wit) { S[t].tactic = foe; back[t] = true; } } }
  const shut = [0, 1].map(t => S[1 - t].tactic === 'simmyeon');                         // 십면매복에 걸린 편: 이름난 말을 탄 장수만 달아난다
  const able = t => S[t].fs.filter(f => f.state !== 'out'), peek = [0, 1].map(t => S[t].tactic === 'heobo'), log = [];
  let front = 2, no = 0, last = -1, winner = null, how = '', gate = false;

  // 장수 f가 foes를 마주할 때의 힘. 둘씩 싸우면 두 적에 대한 평균이다
  // 섞인 병종은 몫대로 고르게 셈한다. 거의 모든 장수는 제 병종만 이끈다
  const over = (f, k) => (f.mix ? f.mix.reduce((n, [x, p]) => n + p * k(x), 0) : k(f.off.troop)), firm = f => (f.mix ? 1 - (1 - Q.OTHER) * f.mix.reduce((n, [x, p]) => n + (x === f.off.troop ? 0 : p), 0) : 1);
  const power = (t, f, foes, z) => {
    const zone = zones[z], narrow = zone.terrain === 'bridge' || zone.terrain === 'gate', depth = (t ? Math.max(0, z - 2) : Math.max(0, 2 - z)) * deep, s = S[t];
    let p = Math.pow((f.troops * firm(f) + Q.OWN) / (200 + Q.OWN), narrow ? Q.NARROW : Q.MASS) * f.q * f.dry * s.edge * vigorMul(f.hp / f.max, cur[t].length < 2 && foes.length < 2) * (1 + Q.DEPTH * depth);
    p *= foes.reduce((n, e) => n + over(f, x => over(e, y => typeMul(x, y))), 0) / foes.length * over(f, x => landMul(x, zone, t, wall, siege && t !== att));
    if (cur[t].length < foes.length) p *= Q.ALONE; if (rear(f)) p *= Q.REAR; if (last === 1 - t) p *= Q.FRESH; if (s.tactic === 'gyeokmun') p *= Q.CALL; if (siege && t === att && zone.terrain === 'plain') p *= Q.OUT; if (siege && t !== att && zone.terrain === 'gate') p *= Math.pow((foes.reduce((n, e) => n + e.troops, 0) / foes.length + 25) / 100, -Q.RUSH);
    if (s.tactic === 'hwagong' && !no) p *= 1 + Q.FIRE * (zone.terrain === 'ford' ? .5 : 1); if (s.tactic === 'yeonno') p *= 1 + Q.VOLLEY * (zone.terrain === 'forest' ? .5 : 1);
    return foes.some(e => f.off.target === e.off.id) ? p * 1.02 : p;
  };
  const team = (t, z) => cur[t].reduce((n, f) => n + power(t, f, cur[1 - t], z), 0), mean = (l, f) => l.reduce((n, x) => n + f(x), 0) / l.length, many = l => l.reduce((n, f) => n + f.troops, 0);
  // 누구를 내보낼까(battle/choose.js가 보는 것만 넘겨준다). 진 쪽이나 허보를 쓴 쪽은 상대를 보고 고른다
  const cur = [null, null], see = [null, null], table = { seed: (setup.seed ?? 1) >>> 0, zones, siege, defender: siege ? 1 - att : -1, per: two ? 2 : 1, sides: S, front, no, seen: t => see[t], choices: t => S[t].fs, levelOf: () => 1 };
  const send = t => { const mine = !no && S[t].human && !(t === 0 && peek[0] && !peek[1]), pair = two && able(t).length > 1; table.front = front; table.no = no; cur[t] = (mine ? (pair ? [0, 1] : [0]) : pair ? pickTwo(table, t) : [pickOne(table, t)]).map(i => S[t].fs[i]); };   // 첫 판은 사람이 정해 둔 차례대로

  while (winner === null) {
    const a0 = able(0).length, a1 = able(1).length;
    if (!a0 || !a1) { winner = a0 ? 0 : a1 ? 1 : -1; how = 'empty'; break; }
    if (no >= cap) { winner = front > 2 ? 0 : front < 2 ? 1 : -1; how = 'cap'; break; }
    const first = peek[0] !== peek[1] ? (peek[0] ? 1 : 0) : last; see[0] = see[1] = null;
    if (first < 0) { send(0); send(1); } else { send(first); see[1 - first] = cur[first].map(f => f.i); send(1 - first); }
    for (const t of [0, 1]) for (const f of S[t].fs) if (!cur[t].includes(f) && f.state !== 'out') { if (f.state !== 'fresh') { f.state = 'rested'; f.tired = Math.max(0, f.tired - 1); } }   // 쉰 장수는 기세가 사라지고 병사들의 숨이 돌아온다
    cur.flat().forEach(load); const z = front, up = (cur[0].length + cur[1].length > 2 ? Q.K2 : Q.K) * Math.log(team(0, z) / team(1, z)), p = sig(up), was = cur.map(many), fell = [];
    const win = rng.next() < Q.DRAW ? -1 : rng.next() < p ? 0 : 1; let way = 'time';
    if (win < 0) for (const f of cur.flat()) { f.troops = Math.round(f.troops * (.2 + .15 * rng.next())); f.hp *= .4; f.state = 'out'; }
    else {
      // 이긴 쪽의 한 장수는 진 쪽의 평균을, 진 쪽의 한 장수는 이긴 쪽의 평균을 마주한 것으로 센다
      const W = cur[win], L = cur[1 - win], corner = siege && win === att && zones[z].terrain === 'gate', same = 3 * rng.bell(), own = Math.sqrt(1 - AFTER.same ** 2), ratio = clamp(Math.log((many(W) / W.length + 15) / (many(L) / L.length + 15)), -2.5, 2.5), size = Math.log((many(W) / W.length + many(L) / L.length + 30) / 230), more = W.length > L.length ? 1 : 0, lone = W.length < L.length ? 1 : 0, pair = cur[0].length + cur[1].length > 2 ? 1 : 0, gone = l => 1 - mean(l, f => f.hp / f.max), wonBy = clamp(win ? -up : up, -3, 5), tiredW = gone(W), tiredL = gone(L), str = mean(W, f => f.off.str);
      const sum = (c, w, l, f, luck = true) => (rear(f) && c.rear || 0) + c.base + c.z * wonBy + c.won * gone(w) + c.lost * gone(l) + c.ratio * ratio + c.two * pair + c.size * size + c.more * more + c.lone * lone + mean(l, f => (c.habit[f.off.habit] || 0) + (c.foe[f.off.troop] || 0)) + mean(w, f => c.mine[f.off.troop] || 0) + (luck ? c.luck * (AFTER.same * same + own * 3 * rng.bell()) : 0);
      const ends = [...W.map(f => { const m = sig(sum(AFTER.men, [f], L, f)), h = sig(sum(AFTER.hp, [f], L, f)); return () => { const hit = two && W.length > 1 && rng.next() < sig(AFTER.hurt.base + AFTER.hurt.z * wonBy + AFTER.hurt.won * (1 - f.hp / f.max) + AFTER.hurt.size * size + AFTER.hurt.more * more + (rear(f) && AFTER.hurt.rear || 0)), out = hit && !W.some(x => fell.includes(x.off.id)); f.troops = Math.max(out ? 0 : 1, Math.round(f.troops * m * (out ? AFTER.hurt.men : 1))); f.tired++; if (out) { fell.push(f.off.id); f.hp = 0; f.state = 'out'; } else { f.hp *= h; f.state = 'stay'; } }; }),
        ...L.map(f => { const l = sig(sum(AFTER.lose, W, [f], f)), r = sig(sum(AFTER.run, W, [f], f)), down = sig(sum(AFTER.fall, W, [f], f, false) + AFTER.fall.int * ((f.off.int || 70) - 70) / 20 + AFTER.fall.str * (str - 80) / 20 + (corner ? AFTER.fall.corner : 0) + (shut[1 - win] && !f.horse ? AFTER.fall.cage : 0)); return () => { if (rng.next() < down) { way = 'fall'; fell.push(f.off.id); f.hp = 0; } else { if (way !== 'fall') way = 'rout'; f.hp *= r; } f.troops = Math.round(f.troops * l); f.state = 'out'; }; })];
      for (const f of ends) f();
    }
    cur.flat().forEach(pay);
    const ids = t => (two ? cur[t].map(f => f.off.id) : cur[t][0].off.id);
    no++; log.push({ no, zone: z, off: [ids(0), ids(1)], winner: win, how: way, fallen: two ? fell : fell[0] || null, lost: [was[0] - many(cur[0]), was[1] - many(cur[1])] });
    if (no < 2) for (const s of S) if (!s.keep) for (const f of s.fs) f.mix = null;      // 컴퓨터 편은 미리 정한 진에 첫 판만 선다. 그 뒤에는 판마다 다시 고른다(battle.js와 같은 규칙)
    last = win; if (win < 0) continue;
    if (siege && zones[z].terrain === 'gate' && win === att) gate = true;
    const next = front + (win === 0 ? 1 : -1); if (next < 0 || next > 4) { winner = win; how = 'home'; break; } front = next;
  }
  const fallen = [0, 1].map(t => S[t].fs.map(f => f.off.id).filter(id => log.some(l => l.fallen === id || (Array.isArray(l.fallen) && l.fallen.includes(id))))), each = f => S.map(s => Object.fromEntries(s.fs.map(q => [q.off.id, f(q)])));
  return { winner, how, rounds: no, front, gate, fallen, log, fought: S.map(s => s.fs.filter(q => q.state !== 'fresh').map(q => q.off.id)), igan: S.map((s, t) => (s.tactic === 'igan' ? { back: back[t], wit: s.wit } : null)), troops: each(f => f.troops), full: setup.sides.map(s => Object.fromEntries(s.officers.map((o, i) => [o.id, s.troops[i]]))), hp: each(f => Math.round(clamp(f.hp / f.max, 0, 1) * 1000) / 1000) };
}

// 같은 싸움을 여러 번 돌려 이길 가망과 잃을 병사의 범위를 어림한다. 범위는 battle/auto.js의 sum과 같은 뜻이다: 열 번에 여덟 번은 이 안
export function quickPredict(setup, runs = 40, opt) {
  let win = 0, draw = 0; const loss = [];
  const total = setup.sides[0].troops.reduce((a, b) => a + b, 0), own = 1 - Math.min(1, (setup.sides[0].folk || 0) / Math.max(1, total));   // 함께 선 성 사람은 빼고 센다
  for (let k = 0; k < runs; k++) {
    const r = quickBattle({ ...setup, seed: ((setup.seed ?? 1) + Math.imul(k + 1, 2654435761)) >>> 0 }, opt);
    if (r.winner === 0) win++; else if (r.winner < 0) draw++;
    loss.push(Math.round(own * (total - Object.values(r.troops[0]).reduce((a, b) => a + b, 0))));
  }
  loss.sort((a, b) => a - b); const at = q => loss[Math.round(q * (runs - 1))];
  return { win: win / runs, draw: draw / runs, loss: [at(.1), at(.9)] };
}
