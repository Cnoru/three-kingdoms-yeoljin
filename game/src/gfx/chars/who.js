// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 장수마다 어느 그림판으로 그릴지 고른다. o-<id>가 sheets.json에 있으면 그것, 없으면 무기와 겉모습(data/officers.js의 look)으로 g-* 가운데 하나.
// 같은 그림판을 나눠 쓰는 장수는 말 빛깔(look.horse)과 옷 빛깔(look.main)로 구별한다. 새 그림판이 들어오면 코드를 고치지 않아도 바뀐다.
import { OFFICER } from '../../data/officers.js';

const LADY = new Set(['sunshangxiang', 'huangyueying', 'diaochan', 'daqiao', 'xiaoqiao', 'caiyan', 'zhurong']), TRIBE = new Set(['menghuo', 'shamoke', 'yongkai', 'jinxuan', 'xingdaorong']);
export function stock(id) {
  const o = OFFICER[id], L = o?.look || {}, w = o?.weapon; if (!o) return 'g-blade';
  if (LADY.has(id)) return 'g-lady'; if (TRIBE.has(id)) return 'g-tribal'; if (w === 'bow') return 'g-archer'; if (w === 'fan' || L.body === 'robe') return 'g-sage';
  if (w === 'axe' || L.body === 'light' && L.beard === 'wild') return 'g-axe'; if (w === 'halberd' || w === 'twinji' || w === 'club') return 'g-heavy';
  if (w === 'spear' || w === 'snake') return L.body === 'plate' && L.hat === 'helm' && o.habit === 'hold' ? 'g-heavy' : 'g-spear';
  return L.body === 'plate' && L.hat === 'helm' && o.habit === 'hold' ? 'g-heavy' : 'g-blade';
}
// 말 빛깔: 색조(밝기 1로 고른 값)와 밝기
const COAT = { white: [1, .97, .9, .55], grey: [.93, .98, 1.08, .17], dun: [1.34, .97, .5, .3], brown: [1.85, .74, .34, .14], red: [2.15, .6, .3, .11], black: [1.02, .98, 1, .04] };
// 그림판마다: 그려진 말의 빛깔, 잿빛 자리(흰말, 도포, 쇠)를 바꾸는 정도, 갈색 자리(밤색 말, 가죽)를 바꾸는 정도, 이보다 밝은 갈색은 살빛으로 보고 두는 밝기
const RIDE = { 'g-blade': ['brown', .3, .92, .74], 'g-axe': ['brown', .25, .92, .7], 'g-spear': ['grey', .8, .5, .74], 'g-archer': ['dun', .3, .8, .86], 'g-heavy': ['black', .6, .3, .74], 'g-tribal': ['black', .7, .2, .66], 'g-sage': ['white', .9, .2, .7], 'g-lady': ['white', .85, 0, .7] };
export const ride = sheet => RIDE[sheet]?.slice(1) || [.3, .5, .72];
// 입힐 색(선형, 3으로 나눈 값). 원래 그림의 밝기에 곱한다
function coat(sheet, L) {
  const a = COAT[L?.horse] || COAT.brown, b = COAT[RIDE[sheet]?.[0]] || COAT.brown, gain = Math.min(2.4, Math.max(.17, a[3] / b[3])) ** .85, m = [1, 3, 5].map(i => (parseInt((L?.main || '#808080').slice(i, i + 2), 16) / 255) ** 2.2), l = m[0] * .3 + m[1] * .55 + m[2] * .15 || 1;
  return m.map((v, i) => Math.min(1, (a[i] * .83 + Math.min(1.9, v / l) * .17) * gain / 3));
}
// { sheet 이름, tint 입힐 색(제 그림이 있으면 null) }
export function who(id, has) {
  if (has('o-' + id)) return { sheet: 'o-' + id, tint: null }; const s = stock(id), g = has(s) ? s : has('g-blade') ? 'g-blade' : s; return { sheet: g, tint: coat(g, OFFICER[id]?.look) };
}
// 병사: 세력마다 다른 그림판이 있으면 그것(u-spear-cao), 없으면 기본(u-spear)
const HOUSE = { jian: 'sun', yan: 'zhang' };      // 같은 집안의 병사 그림을 함께 쓰는 세력: 손견은 손권의, 유언은 유장의 것
export const soldier = (kind, faction, has) => { const n = 'u-' + kind, f = HOUSE[faction] || faction; return f && has(`${n}-${f}`) ? `${n}-${f}` : n; };
