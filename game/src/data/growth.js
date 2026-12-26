// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 장수의 성장: 숨은 등급, 레벨마다의 능력치, 이끄는 병사, 무장기 포인트. 셈만 있고 상태는 없다. 싸움, 천하, 화면이 모두 이 파일을 읽는다.
//
// 모든 장수는 1레벨에서 시작해 30레벨까지 오른다. 등급이 높을수록 능력치가 자주 오른다: S 레벨마다, A 두 번에, B 세 번에, C 네 번에, D 다섯 번에 한 번 +1.
// officers.js에 적힌 능력치는 30레벨의 모습이고, 1레벨은 그동안 오르는 만큼 낮다(관우 무력 87에서 97).
// 등급은 플레이어에게 절대 보여 주지 않는다. 화면, 도움말, 문서, 소식 어디에도 쓰지 않는다. 능력치가 오르는 것만 보인다.
import { OFFICER } from './officers.js';
import { KITS, KIT_OF } from './kits.js';
import { RANK190, SEEN190 } from './officers190.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const LV_MAX = 30;
const STEP = { S: 1, A: 2, B: 3, C: 4, D: 5 };
const IN = {
  S: 'guanyu zhangfei zhaoyun machao lvbu zhugeliang caocao simayi zhouyu luxun huojun',
  A: 'liubei sunquan zhangliao huangzhong ganning xiahoudun xiahouyuan xuchu dianwei taishici pangde zhanghe xuhuang weiyan lvmeng guojia pangtong jiaxu xushu fazheng xunyu caoren gaoshun tianyu chenggongying dingfeng lihui zuoci',
  B: 'zhoutai xusheng zhangren yanyan caozhang sunshangxiang lusu chengpu huanggai wenpin madai mateng yanxing liyan yuejin lidian yujin caozhen caoxiu xunyou chengyu chengong manchong lingtong huangyueying hansui maliang menghuo zhurong huatuo caopi diaochan wangwei yanrou',
  C: 'guanping zhoucang caohong lvqian zangba handang jiangqin chenwu panzhang wuyi mengda huangquan liuye kuaiyue kanze lengbao yangren maxiu shamoke xingdaorong zhugejin zhangzhao chenqun zhongyao zhangsong yanpu mizhu sunqian caimao huangzu zhanglu xiaoqiao daqiao caiyan',
};
const RANK = Object.fromEntries([...Object.entries(IN), ...Object.entries(RANK190)].flatMap(([r, v]) => v.split(' ').map(id => [id, r])));
// 겉으로는 평범해 보이는 숨은 인재: 이 등급의 장수처럼 시작하지만 진짜 등급으로 자라서 officers.js의 능력치를 넘어선다
const SEEN = { huojun: 'C', tianyu: 'C', chenggongying: 'D', dingfeng: 'C', lihui: 'D', gaoshun: 'B', wangwei: 'D', yanrou: 'D', ...SEEN190 };
const rankOf = id => RANK[id] || 'D';
// 오르는 능력치 둘. 책사는 지력과 통솔, 문관은 지력과 정치, 나머지는 무력과 통솔(높은 것부터)
export function mainOf(id) {
  const o = OFFICER[id], k = KITS[id]?.own ? null : KIT_OF[id], p = k === 'civil' || k === 'beauty' ? ['int', 'pol'] : k === 'sage' || k === 'schemer' || k === 'mystic' || id === 'zhugeliang' || id === 'zhouyu' ? ['int', 'lead'] : id === 'caocao' || id === 'sunquan' ? ['lead', 'int'] : ['str', 'lead'];
  return o && o[p[1]] > o[p[0]] ? [p[1], p[0]] : p;
}
// 오르는 능력치: 주된 둘. S는 그다음으로 높은 하나까지 셋이라, 주된 능력치가 1레벨부터 앞서고 갈수록 더 벌어진다
const risesOf = (id, rank) => { const m = mainOf(id), o = OFFICER[id]; return rank !== 'S' ? m : [...m, ['str', 'lead', 'int', 'pol'].filter(k => !m.includes(k)).sort((a, b) => o[b] - o[a])[0]]; };
// n점을 k가지에 번갈아 나눌 때 i번째가 받는 몫
const share = (n, k, i) => Math.floor((n + k - 1 - i) / k);
// 레벨 lv의 능력치(보물의 덕은 빼고). { str, lead, int, pol }. 적힌 능력치에서 겉으로 보이는 등급만큼 빼고, 진짜 등급만큼 더한다
export function statsAt(id, lv) {
  const o = OFFICER[id], real = rankOf(id), seen = SEEN[id] || real, v = { str: o.str, lead: o.lead, int: o.int, pol: o.pol };
  const all = Math.floor((LV_MAX - 1) / STEP[seen]), got = Math.floor((clamp(lv, 1, LV_MAX) - 1) / STEP[real]);
  risesOf(id, seen).forEach((k, i, L) => { v[k] -= share(all, L.length, i); }); risesOf(id, real).forEach((k, i, L) => { v[k] += share(got, L.length, i); });
  for (const k in v) v[k] = clamp(v[k], 1, 100); return v;
}

// 타고난 솜씨: 무장기가 덮는 넓이(area)와 적장에게 주는 피해(duel)에 곱하는 수. 병사는 범위 안에 든 만큼 쓰러지므로 넓이가 곧 세기다.
// 숨은 인재는 겉으로 보이는 솜씨에서 시작해 30레벨까지 진짜 솜씨로 옮아간다. 이것도 화면에 적지 않는다(범위가 넓은 것만 보인다)
const GIFT = { S: [1.85, 1.3], A: [1.55, 1.2], B: [1.3, 1.1], C: [1.15, 1.05], D: [1, 1] };
export function giftOf(id, lv = 1) {
  const real = GIFT[rankOf(id)], seen = GIFT[SEEN[id]] || real, k = (clamp(lv, 1, LV_MAX) - 1) / (LV_MAX - 1), at = i => Math.round((seen[i] + (real[i] - seen[i]) * k) * 1000) / 1000;
  return { area: at(0), duel: at(1) };
}

// 이끄는 병사: 1레벨 55명, 레벨마다 5명씩, 30레벨 200명. 100명까지는 보병이고 그 위로는 같은 무기를 들고 말을 탄다
export const FOOT = 100;
export const menAt = lv => 50 + 5 * clamp(lv, 1, LV_MAX);

// 무장기 포인트: 1레벨에 하나, 그 뒤 3레벨마다 하나(4, 7, …, 28). 네 자리마다 두 단계가 있고(1 배움, 2 강화), R은 19레벨부터 배우고 22레벨부터 강화한다
export const STAGES = 2, ULT = [19, 22];
export const pointsAt = lv => 1 + Math.floor((clamp(lv, 1, LV_MAX) - 1) / 3);
export const spentOf = arts => arts.reduce((a, b) => a + b, 0);
export const pointsLeft = (arts, lv) => Math.max(0, pointsAt(lv) - spentOf(arts));
// 자리 i에 지금 한 점을 찍을 수 있나. 못 찍는 까닭: 'full' 다 찍음 · 'level' R의 레벨이 모자람 · 'point' 포인트 없음 · null 찍을 수 있음
export const whyNot = (arts, i, lv) => arts[i] >= STAGES ? 'full' : i === 3 && lv < ULT[arts[3]] ? 'level' : pointsLeft(arts, lv) < 1 ? 'point' : null;
export const canLearn = (arts, i, lv) => whyNot(arts, i, lv) === null;
// 쓸 곳이 있는 포인트가 남았나(28레벨처럼 다 찍고 남은 점은 세지 않는다)
export const canSpend = (arts, lv) => [0, 1, 2, 3].some(i => canLearn(arts, i, lv));
// 스스로 찍는 차례(컴퓨터 군주의 장수, 연습 전투, '알아서 찍기'). 문관과 책사는 유틸을 먼저 강화한다
const ORDER = { civil: 'QWEWQE', sage: 'QWEQWE', schemer: 'QWEWQE', beauty: 'QWEWQE', mystic: 'QWEQWE' };
export function autoArts(id, lv, from = [0, 0, 0, 0]) {
  const a = [...from]; let left = pointsLeft(a, lv); const put = i => { if (left > 0 && whyNot(a, i, lv) === null) { a[i]++; left--; return true; } return false; };
  while (put(3)); const L = (KITS[id]?.own ? KITS[id].order : ORDER[KIT_OF[id]]) || 'QWEQEW', want = [0, 0, 0, 0];
  for (const c of L) { const i = 'QWER'.indexOf(c); want[i]++; if (a[i] < want[i]) put(i); } for (let i = 0; i < 3; i++) while (put(i)); return a;
}
