// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 무장기를 읽는 문. 무장기 하나하나는 arts.js, 누가 쓰는지는 kits.js, 언제 배우는지는 growth.js
import { ARTS } from './arts.js';

export const SKILLS = ARTS;                                    // 1단계의 값. 강화까지 셈하려면 artOf를 쓴다
// 강화 단계(1 또는 2)까지 합친 무장기 한 줄. up의 shape, aid, call, after는 그 안의 값만 바뀐다. 한 번 만든 것은 다시 쓴다.
// size: 덮는 넓이에 곱하는 수(타고난 솜씨 × 레벨). 싸우는 장수의 것은 officer.sk[i]에 이미 이 넓이로 들어 있고, 무장기를 말하는 사건에도 size가 실린다. 계산과 그림이 늘 같은 넓이를 쓴다
const MEMO = {};
export function artOf(id, stage = 1, size = 1) {
  const s = ARTS[id]; if (!s) return null; const st = stage > 1 ? 2 : 1, z = Math.max(.05, Math.round((size || 1) * 100) / 100), key = id + st + '/' + z; if (MEMO[key]) return MEMO[key];
  const o = { ...s, id, stage: st, size: z, shape: { ...s.shape }, kills: s.men ? s.men[st - 1] * Math.pow(z, crowdOf(s)) : 0 };                  // kills: 여느 때 범위 안에 드는 적병의 수. 병사는 얇은 줄로 서 있어서 넓이가 두 배여도 두 배가 들지는 않는다(crowdOf)
  if (st > 1) for (const [k, v] of Object.entries(s.up || {})) o[k] = v && typeof v === 'object' && !Array.isArray(v) ? { ...(s[k] || {}), ...v } : v;
  if (z !== 1) o.shape = widen(o.shape, z); return (MEMO[key] = Object.freeze(o));
}
// 넓이가 z배가 되게 모양을 늘린다: 반지름과 길이와 폭, 줄 사이와 휘는 폭은 제곱근만큼. 옮겨 다니는 벼락은 떨어지는 횟수가, 스스로 쏘는 쇠뇌는 쏘는 빠르기가 z배가 되고, 맹수는 더 빨리 달린다. 닿는 거리(range), 초, 몇 번·몇 발·몇 명처럼 설명에 적힌 수는 그대로다
const GROW = ['r', 'L', 'w', 'W', 'amp', 'bow', 'at'], SPREAD = new Set(['cross', 'lanes']);
export function widen(shape, z) {
  const q = { ...shape }, k = Math.sqrt(z), g = v => Math.round(v * k * 100) / 100; if (q.k === 'bounce') { q.n = Math.max(1, Math.round(q.n * z)); return q; } if (q.k === 'device') { q.every = Math.round(q.every / z * 1000) / 1000; return q; }
  for (const p of GROW) if (Array.isArray(q[p])) q[p] = q[p].map(g); else if (typeof q[p] === 'number' && q[p]) q[p] = g(q[p]);
  if (SPREAD.has(q.k)) q.gap = g(q.gap); if (q.k === 'beasts') q.v = g(q.v); if (q.k === 'foe' && q.R) q.R = g(q.R); return q;                                  // 나란한 줄과 엇갈린 줄은 사이도 벌어진다. 몰이사냥은 부르는 둘레가, 날아가는 것은 맞는 폭이 넓어진다
}
// 플레이어에게 보이는 설명. R(자리 3)은 배우기 전까지 이름만 보인다
export const sayOf = (id, stage = 1, slot = 0) => (!ARTS[id] ? '' : slot === 3 && !stage ? '배우면 알게 됨' : ARTS[id].desc);
export const moreOf = (id, stage = 1, slot = 0) => (!ARTS[id] || (slot === 3 && !stage) ? '' : ARTS[id].more || '');
// 무장기 자리 넷(Q W E R). cool 다시 차는 시간(초), first 판이 시작되고 처음 쓸 수 있을 때까지(초), cost 기력, up 레벨이 1 높을 때마다 더 세지는 몫, joint 함께 차는 자리, bout 한 판에 한 번, once 한 전쟁에 한 번, gift 타고난 넓이를 몇 제곱으로 받나, crew arts.js의 men을 잰 때의 적병 수(1단계, 강화).
// Q W E는 저마다 한 판에 한 번 쓴다. 셋은 한 몸으로 쉰다: 판이 시작될 때 비어 있고, 하나를 쓰면 함께 비었다가 함께 찬다. R은 한 전쟁에 한 번 쓰면 그 전쟁이 끝날 때까지 잠긴다(battle.js가 판과 판 사이에 이어 준다)
// 기력은 전쟁 하나를 통틀어 쓰는 힘이다. 싸우는 동안에도 판과 판 사이에도 차지 않고, 레벨이 오를수록, 지력이 높을수록 많아진다(energyOf): 지력이 65까지인 장수는 1레벨에 세 번, 30레벨에 R까지 일곱 번, 지력이 95를 넘는 장수는 다섯 번에서 아홉 번쯤 쓴다
export const SLOT = { key: ['Q', 'W', 'E', 'R'], cool: [18, 18, 18, 9999], first: [18, 18, 18, 24], cost: [14, 16, 17, 28], up: .01, gift: [1, 1, 1, .7], crew: [[110, 200], [110, 200], [110, 200], [300, 340]], once: [false, false, false, true], bout: [true, true, true, false], joint: [true, true, true, false] };
// 레벨 lv의 장수가 쓰는 세기(1레벨이 1). 적장 피해와 사기에 곱한다. 초로 적힌 값과 덮는 넓이에는 곱하지 않는다
export const powerOf = (slot, lv = 10) => 1 + SLOT.up * (Math.max(1, lv) - 1);
// 타고난 솜씨(growth.js의 giftOf().area)가 정하는 넓이의 배수. artOf의 size로 준다. W와 E, 그리고 병사를 직접 쓰러뜨리지 않는 R(연환계, 인덕의 깃발)이 이것을 쓴다. 병사를 쓰러뜨리는 Q와 R은 아래 PACK이 정한다
// 레벨로는 넓어지지 않는다: 레벨이 오르면 서로 병사가 많아져 같은 넓이에도 더 많이 든다(20레벨에 1레벨의 갑절쯤). 숨은 인재만 레벨을 따라 솜씨가 드러나며 넓어진다
export const sizeOf = (area = 1, slot = 0) => Math.pow(area, SLOT.gift[slot] ?? 1);
// 지력으로 싸우는 정도: 0 힘으로 싸우는 장수 ~ 1 제갈량. 무장기가 거의 전부인 장수들이라, 병사를 쓰러뜨리는 무장기에 그만큼 더 많이 들도록 넓게 덮고, 적장에게도 더 아프고(cast.js의 DUEL.hurt), 기력도 많다(energyOf)
// quick: Q W E가 그만큼 빨리 찬다(지금은 모두 같다)
export const MIND = { gap: 45, quick: 0 };
export const mindOf = o => Math.min(1, Math.max(0, ((o.int || 60) - o.str) / MIND.gap));
// ── 병사를 쓰러뜨리는 Q와 R의 세기 ── 한 번에 쓰러뜨리는 병사의 수를 랭크에 맞춘다. R은 제 Q의 두 배쯤이다
//   가장 평범한 장수(D)의 Q가 1레벨 10명, 5레벨 12명, 10레벨 20명, 20레벨 23명, 30레벨 26명쯤이고, 랭크가 오르면 그만큼 더 든다: C 1.16, B 1.33, A 1.61, S 1.94배. 지력으로 싸우는 장수는 거기에 많게는 mind만큼 더 든다
//   arts.js의 모양은 D의 것이고, 다른 장수는 그 수만큼 들 때까지 넓힌다. 새 무장기를 만들면 쓰러뜨리는 수를 재고 모양을 고친다(tools/lab)
// crowd: 넓이가 z배일 때 드는 병사는 z의 crowd제곱으로 는다(병사는 얇은 줄로 서 있다. 옮겨 다니며 사람을 찾는 것은 arts.js에 저마다 적는다). gift: 솜씨(area)를 몇 제곱으로 받나. mind: 지력으로 싸우는 장수가 더 쓰러뜨리는 몫
export const PACK = { crowd: .65, gift: 1.08, mind: .45 };
const crowdOf = s => s.crowd ?? PACK.crowd;
// 붙잡거나 길을 막는 것이 값인 무장기(팔진도, 화룡진)는 넓을수록 온 군대를 세워 두고, 적장 노리기는 넓을수록 피할 수 없다: 지력으로는 넓히지 않는다
const binds = s => s.role === 'hold' || s.role === 'way' || !!s.cage || (s.stun || 0) >= 2 || s.shape.k === 'foe';
// 장수 o의 자리 i 무장기가 덮는 넓이의 배수(artOf의 size). area 타고난 넓이(giftOf().area), k 보물과 실험장의 배수
export function spreadOf(o, id, i, area = 1, k = 1) {
  const s = ARTS[id]; if (!s?.men || (i !== 0 && i !== 3)) return sizeOf(area, i) * k;
  return Math.pow(Math.pow(area, PACK.gift) * (1 + (binds(s) ? 0 : PACK.mind * mindOf(o))), 1 / crowdOf(s)) * k;
}
// Q W E가 처음 차는 초와 쓴 뒤 다시 차는 초(셋이 함께 찬다)
export const waitOf = o => [SLOT.first[0], SLOT.cool[0]].map(v => v * (1 - MIND.quick * mindOf(o)));
// 레벨 lv, 지력 int(보물을 더한 값)의 장수가 전쟁 하나에 쓰는 기력
export const energyOf = (lv = 10, int = 65) => Math.round(48 + 2.6 * (Math.max(1, lv) - 1) + Math.min(30, Math.max(0, int - 65)));
// 그 자리에서 쓸 때 드는 기력
export const costOf = (id, slot = 0) => Math.round((ARTS[id]?.cost ?? 20) / 20 * SLOT.cost[slot]);
export const ROLE_NAME = { pierce: '꿰뚫기', sweep: '쓸어버리기', drop: '떨어뜨리기', aid: '아군 돕기', foe: '적장 노리기', self: '힘 돋우기', leap: '뛰어들기', hold: '발 묶기', lure: '꾀어내기', call: '불러내기', way: '길 열고 막기' };

// 군사기 일곱 가지. 싸우기 전에 하나만 고른다. 세기는 나선 다섯 명 가운데 가장 높은 지력으로 정한다.
export const TACTICS = {
  hwagong:  { name: '화공', desc: '첫 판이 시작될 때 적 뒷줄에 불을 지름', detail: '적 병사가 줄고 사기가 떨어짐. 여울에서는 덜 탐', el: 'fire' },
  yeonno:   { name: '연노', desc: '판마다 적이 다가오면 화살비를 한 번 쏟음', detail: '한 번에 적 병사 여럿이 쓰러짐. 숲에서는 덜 맞음', el: 'arrow' },
  gyeokmun: { name: '격문', desc: '전투 내내 우리 병사의 사기를 지킴', detail: '전투가 끝날 때까지 사기가 덜 떨어짐', el: 'drum' },
  heobo:    { name: '허보', desc: '적이 누구를 낼지 먼저 보고 고름', detail: '거짓 소문을 퍼뜨려 판마다 적이 먼저 장수를 정하게 함', el: 'spirit' },
  bangye:   { name: '반계', desc: '적의 군사기를 막음', detail: '우리 책사의 지력이 더 높으면 적의 군사기를 그대로 되돌려 줌', el: 'shield' },
  igan:     { name: '이간계', desc: '싸우고 돌아간 적장의 충성을 떨어뜨림', detail: '충성이 낮은 장수는 우리 편이 되기 쉬움. 군주에게는 통하지 않음', el: 'spirit' },
  simmyeon: { name: '십면매복', desc: '전투 내내 적장이 달아날 길을 막음', detail: '이름난 말을 탄 장수만 길을 뚫고 나감', el: 'drum' },
};
