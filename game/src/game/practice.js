// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 연습 전투의 준비: 고른 장수와 땅과 레벨로 Battle에 넘길 값을 만든다. 양쪽 모두 같은 레벨이고, 병사와 능력치와 무장기는 그 레벨의 것이다.
//   v { map 어느 해의 자리와 보물로(없으면 지금 판), mine, foe, terrain, defend, per, lv, difficulty, plan 우리가 설 진(battle/plan.js), post { 장수: 'front'|'rear' }, tactic, items, arm, calm }      lv를 적지 않으면 LV. 무장기는 그 레벨의 포인트를 스스로 찍어 둔다(growth.js의 autoArts를 makeOff가 부른다)
import { OFFICER } from '../data/officers.js';
import { FACTIONS, SIEGE_ZONES, useWorld } from '../data/world.js';
import { places } from '../world/small.js';
import { LV_MAX, menAt } from '../data/growth.js';
import { cleanPlan } from '../battle/plan.js';
import { makeOff } from '../world/people.js';

export const LEVELS = [1, 10, 20, 30], LV = 20;      // 화면에서 고르는 레벨과 처음 값. 20이면 R까지 배우고 100명을 넘는 병사는 말을 탄다
export function practiceSetup(v, { seed = 1, difficulty = 1 } = {}) {
  if (v.map) useWorld(v.map); const lv = Math.max(1, Math.min(LV_MAX, Math.round(+v.lv || LV))), ids = [...v.mine, ...v.foe], s = { player: 'liu', officers: {} };
  for (const id of ids) s.officers[id] = { f: OFFICER[id].f || null, lv, xp: 0, loyal: 100, items: v.items?.[id] || places().filter(i => i.at === id).map(i => i.id), marks: [] };
  const side = (list, f, more) => { const officers = list.map(id => ({ ...makeOff(s, id), ...(v.arm && { troop: v.arm }), ...(more.human && v.post?.[id] && { post: v.post[id] }) })); return { faction: f, officers, troops: list.map(() => menAt(lv)), tactic: null, wit: Math.max(...officers.map(o => o.int)), ...more }; };
  const most = list => { const n = {}; for (const id of list) { const f = OFFICER[id].f; if (FACTIONS[f]) n[f] = (n[f] || 0) + 1; } return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] || 'liu'; };
  const f0 = most(v.mine); let f1 = most(v.foe); if (f1 === f0) f1 = f0 === 'cao' ? 'liu' : 'cao';
  const siege = v.terrain === 'siege', z = (terrain, up = null) => ({ terrain, up }), T = v.terrain || 'plain', near = { ford: 'plain', hill: 'plain', forest: 'plain', bridge: 'plain', plain: 'hill' }[T];
  const def = siege && !!v.defend, zones = siege ? (def ? [...SIEGE_ZONES].reverse() : SIEGE_ZONES).map(t => z(t)) : [z('plain'), near === 'hill' ? z('hill', 0) : z(near), T === 'hill' ? z('hill', seed & 1) : z(T), near === 'hill' ? z('hill', 1) : z(near), z('plain')];
  const tacs = ['hwagong', 'yeonno', 'gyeokmun'];
  return { seed, kind: siege ? 'siege' : 'field', zones, attacker: def ? 1 : 0, wall: 40, per: v.per || 1, lv, difficulty: v.difficulty ?? difficulty, cap: 7,
    sides: [side(v.mine, f0, { human: true, plan: cleanPlan(v.plan) || { style: 'base' }, tactic: v.tactic ?? null }), side(v.foe, f1, { human: false, tactic: v.calm ? null : tacs[(seed >>> 6) % 3] })] };
}
