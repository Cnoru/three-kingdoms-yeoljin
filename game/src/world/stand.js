// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 전투에서 장수가 설 자리(post: 'front' 병사들 앞 | 'rear' 뒤)와 우리 편의 진(plan. 모양은 battle/plan.js 머리말).
//   둘 다 없어도 된다. 자리가 없으면 갈래대로(data/kits.js의 postOf), 진이 없으면 밑그림 '두 겹'으로 선다. 그래서 아무것도 고르지 않아도 되고, 두 값이 없는 옛 저장도 그대로 읽힌다.
//   고르는 동안에는 기다리는 전투(pending.pick)에만 있다. 전투를 치르고 나면 자리는 장수에게(s.officers[id].post), 진은 판에(s.plan) 적어 다음 전투 준비에서 먼저 골라 둔다
import { cleanPlan } from '../battle/plan.js';
import { OFFICER } from '../data/officers.js';
import { postOf, postFor } from '../data/kits.js';
import { FOOT } from '../data/growth.js';
import { PLAN_WHY } from './lines.js';
const POST = ['front', 'rear'];

// 컴퓨터의 장수가 설 자리: 활을 쏘거나 꾀를 쓰는 장수는 뒤, 힘센 장수는 앞. 원한이 있거나 돌격형과 사냥형이면 언제나 앞이다. 규칙은 data/kits.js의 postFor 하나뿐이고, 레벨에 따라 바뀌지 않게 타고난 능력으로 본다
export const sideFor = o => postFor({ ...o, post: null }, false, OFFICER[o.id] || o);
// 전투에 넘길 장수(makeOff)에 자리를 더한다. mine 사람의 편, pick 지금 고르고 있는 것. 우리에게 있던 때 고른 자리는 적이 된 장수에게 쓰지 않는다
export function stand(s, o, mine, pick) {
  if (!mine) return { ...o, post: sideFor(o) };
  const post = pick?.post?.[o.id] ?? s.officers[o.id].post; return { ...o, post: POST.includes(post) ? post : postOf(o.id) };
}
// 우리 편이 설 진: 지금 고른 것, 없으면 마지막에 쓴 것, 그것도 없으면 두 겹
export const planFor = (s, pick) => cleanPlan(pick?.plan) || cleanPlan(s.plan) || { style: 'base' };
// 권하는 진(쉬움에서만 보인다. 묻는 쪽이 w.advice()를 먼저 본다): 미리 짜 둔 밑그림 하나와 까닭 한마디 { style, why }. 전투 준비(war.js)와 판과 판 사이의 고르기 화면(ui/pick.js)이 함께 쓴다
// who [{ troop, men }] 나서는 장수들, land 싸울 땅, keep 성문을 지키는 쪽인가. 땅과 병사만 본다. 어디서나 그럴듯한 기본이고, 더 나은 것을 찾는 재미는 플레이어에게 남긴다
const TIGHT = ['gate', 'street', 'hall'];      // 넓게 벌려 서지 못하는 땅. 성문을 지키는 자리는 얕고, 성안은 집 사이라 좁다
export function planTip({ who, land, keep = false }) {
  const k = (land === 'gate' && !keep) || land === 'bridge' ? 'deep' : who.length && who.filter(x => x.troop === 'bow').length * 2 >= who.length ? 'bows' : who.some(x => x.men > FOOT) && !TIGHT.includes(land) ? 'wings' : 'base'; return { style: k, why: PLAN_WHY[k] };
}
// 치른 전투의 진을 적어 둔다. 앞의 것부터 보고 읽을 수 있는 첫 번째 것
export function keepPlan(s, ...plans) { for (const x of plans) { const p = cleanPlan(x); if (p) { s.plan = p; return; } } }
// 치른 전투에서 고른 자리를 장수에게 적어 둔다. 기본과 같으면 지운다. last { 장수: 자리 }는 판과 판 사이에 바꾼 것까지 든 마지막 자리(result.post)
export function keepStand(s, pick, last) {
  for (const [id, v] of Object.entries({ ...pick?.post, ...last })) { const o = s.officers[id]; if (!o || !POST.includes(v)) continue; if (v === postOf(id)) delete o.post; else o.post = v; }
}
// 저장을 읽을 때: 옛 진형(s.form, s.form1)과 둘째 병종(o.second)은 버리고, 적힌 진은 믿을 수 있는 모양으로 고친다
export function openPlan(s) {
  delete s.form; delete s.form1; for (const id in s.officers) delete s.officers[id].second;
  const p = s.pending?.pick; if (p) { delete p.formation; delete p.second; } for (const x of [s, p]) if (x && 'plan' in x) { const q = cleanPlan(x.plan); if (q) x.plan = q; else delete x.plan; }
}
