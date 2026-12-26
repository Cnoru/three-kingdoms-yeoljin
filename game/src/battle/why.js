// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 예상의 까닭: 이 싸움에서 가장 크게 작용할 것을 셋까지 짧은 말로 알려 준다.
import { TROOP, OFFICER, HABIT } from '../data/officers.js';
import { TERRAIN } from '../data/world.js';
import { quality, mixOf } from './choose.js';

const has = w => { const c = String(w).charCodeAt(String(w).length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 > 0; };
const i = w => w + (has(w) ? '이' : '가'), eul = w => w + (has(w) ? '을' : '를'), eun = w => w + (has(w) ? '은' : '는'), n = o => o.name || OFFICER[o.id]?.name || '장수';

export function reasons(setup, max = 3) {
  const [A, B] = setup.sides, out = [], add = (w, text, good) => out.push({ w: Math.abs(w), text, good }), mid = setup.zones[2] || {}, siege = setup.kind === 'siege', sum = L => L.reduce((a, b) => a + b, 0);
  const kinds = S => { const c = {}; S.officers.forEach((o, k) => { for (const [x, p] of mixOf(o, S.plan, S.troops[k], S.officers.length > 1)) if (p > 0) c[x] = (c[x] || 0) + p; }); return c; },      // 진에서 부대마다 고른 병종까지 그 몫만큼
    a = kinds(A), b = kinds(B);
  // 병종
  let top = null; for (const x in a) for (const y in b) { const v = TROOP[x].beats.includes(y) ? 1 : TROOP[x].weak.includes(y) ? -1 : 0; if (!v) continue; const w = a[x] * b[y] / A.officers.length / B.officers.length; if (!top || w > top.w) top = { x, y, v, w }; }
  if (top) add(top.w * 1.3, top.v > 0 ? `우리 ${i(TROOP[top.x].short)} 적의 ${TROOP[top.y].short}에게 강함` : `적의 ${i(TROOP[top.y].short)} 우리 ${TROOP[top.x].short}에게 강함`, top.v > 0);
  // 병사 수
  const crowd = !B.officers.length && B.mobs?.length ? B.mobs.reduce((n, m) => n + m.n, 0) : 0; if (crowd) add(1.6, '성을 지키는 장수가 없음', true);
  const na = sum(A.troops), nb = crowd || sum(B.troops), q = na / Math.max(1, nb); if (q > 1.15 || q < .87) add(Math.log(q) * 2.4, q > 1 ? '우리 병사가 더 많음' : '적의 병사가 더 많음', q > 1);
  if (!crowd && A.officers.length !== B.officers.length) add((A.officers.length - B.officers.length) * .55, A.officers.length > B.officers.length ? '나설 장수가 우리 쪽에 더 많음' : '나설 장수가 적보다 적음', A.officers.length > B.officers.length);
  // 장수의 힘
  const qa = sum(A.officers.map(quality)) / A.officers.length, qb = sum(B.officers.map(quality)) / B.officers.length, d = Math.log(qa / qb); const star = [...B.officers].sort((x, y) => quality(y) - quality(x))[0], ours = [...A.officers].sort((x, y) => quality(y) - quality(x))[0];
  if (d < -.06) add(d * 4.5, `적의 ${i(n(star))} 강함`, false); else if (d > .06) add(d * 4.5, `우리 ${i(n(ours))} 적장보다 강함`, true);
  // 지친 장수
  const worn = S => S.officers.filter(o => o.hpMax && (o.hp ?? o.hpMax) < o.hpMax * .6), wa = worn(A), wb = worn(B); if (wa.length) add(.5 + .35 * wa.length, `우리 ${wa.length > 1 ? '장수들이' : i(n(wa[0]))} 지쳐 있음`, false); if (wb.length) add(.5 + .35 * wb.length, `${wb.length > 1 ? '적장들이' : `적의 ${i(n(wb[0]))}`} 지쳐 있음`, true);
  // 땅
  if (siege) { const def = setup.attacker === 1; add(.42 + (setup.wall || 0) * .003, def ? '성문 앞 다리를 지키기 좋음' : '성문 앞 다리가 좁고 성벽에서 화살이 날아옴', def); }
  else if (mid.terrain === 'ford') { if (a.spear) add(.25 * a.spear, '여울은 창병이 싸우기 좋음', true); }
  else if (mid.terrain === 'forest') { if (a.bow) add(.4 * a.bow, '숲에서는 우리 화살이 나무에 막힘', false); if (b.bow) add(.4 * b.bow, '숲에서는 적의 화살이 나무에 막힘', true); if (a.sword) add(.25 * a.sword, '숲은 칼방패병이 싸우기 좋음', true); }
  else if (mid.terrain === 'hill') { if (mid.up === 0) add(.45 + .2 * (a.bow || 0), '우리가 언덕 위에서 싸움', true); else if (mid.up === 1) add(.45 + .2 * (b.bow || 0), '적이 언덕 위에 있음', false); }
  else if (mid.terrain === 'bridge') { if (a.sword) add(.3 * a.sword, '다리는 칼방패병이 버티기 좋음', true); if (q < .87) add(.35, '다리에서는 적은 병사로도 버틸 수 있음', true); }
  // 원한과 버릇
  for (const o of B.officers) { const t = o.target && A.officers.find(x => x.id === o.target); if (t) add(.6, `${i(n(o))} ${eul(n(t))} 노림`, false); } const hunter = B.officers.find(o => o.habit === 'hunt'); if (hunter && !hunter.target) add(.38, `${eun(n(hunter))} 우리 장수에게 곧장 달려옴`, false);
  return out.sort((x, y) => y.w - x.w).slice(0, max).map(({ text, good }) => ({ text, good }));
}
export { TERRAIN, HABIT };
