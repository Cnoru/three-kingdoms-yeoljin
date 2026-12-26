// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 자치 지침: 지침을 내린 성은 1월에 장수들이 스스로 일을 나누어 맡는다. 무엇이 좋다고 권하는 말이 아니라 맡겨 두는 것이라 어느 난이도에나 있다.
// s.castles[id].pol 에 data/world.js의 POLICY 열쇠를 적는다. 적힌 것이 없으면 플레이어가 직접 정하는 성이다. 일을 나누는 셈은 january.js의 suggestFor에 있다
import { POLICY } from '../data/world.js';
import { CASTLE, castlesOf, isFront, reach } from './map.js';
import { suggestFor } from './january.js';

export { POLICY };
export const policyOf = (s, id) => (s.castles[id] && s.castles[id].f === s.player ? s.castles[id].pol || null : null);
// 그 성의 장수들에게 지침대로 일을 맡긴다. 손으로 바꿔 둔 일도 다시 정한다
export const govern = (w, id) => { for (const x of suggestFor(w, id)) w.s.officers[x.officer].job = { job: x.job, target: x.target }; };
// 지침을 내리거나 거둔다(null). 1월이면 곧바로 일을 나눈다. 같은 지침을 다시 내려도 처음부터 다시 나눈다. 거둘 때는 맡은 일을 그대로 둔다
export function setPolicy(w, id, key) {
  const s = w.s, c = s.castles[id], no = why => ({ ok: false, why }); if (!c || c.f !== s.player) return no('우리 성이 아님');
  if (CASTLE[id].gate) return no('관문에는 맡길 일이 없음'); if (key && !Object.hasOwn(POLICY, key)) return no('없는 지침');
  if (key) c.pol = key; else delete c.pol; if (key && s.phase === 'january') govern(w, id); return { ok: true, why: '' };
}
// 적과 맞닿지 않은 우리 성 모두에 같은 지침을 → [바뀐 성]
export function policyAll(w, key) {
  const s = w.s, out = []; for (const id of castlesOf(s, s.player)) { if (CASTLE[id].gate || isFront(s, id)) continue; const was = s.castles[id].pol || null; if (setPolicy(w, id, key).ok && was !== (key || null)) out.push(id); } return out;
}
// 새로 얻은 성은 가장 가까운 우리 성의 지침을 따른다
export function inherit(s, id) { const c = s.castles[id], x = c.f === s.player && !CASTLE[id].gate ? reach(id).find(x => x.id !== id && s.castles[x.id].f === s.player && !CASTLE[x.id].gate) : null, key = x && s.castles[x.id].pol; if (key) c.pol = key; else delete c.pol; }
