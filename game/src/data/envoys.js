// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 사신이 오갈 때의 말을 부르는 곳. 말은 모두 lines-realm.js에 있고, 여기서는 규칙(world/pact.js)이 쓰는 자리 이름을 그쪽 이름으로 옮기기만 한다.
//   x = { us 우리 군주의 자, me 우리 군주의 이름, him 그 군주의 이름, who 말하는 장수의 이름표, foe 함께 맞설 적의 이름, pick 몇 번째 줄 }. who를 넘기면 그 사람의 성격대로 말하고, 없으면 점잖게 말한다
import { OFFICERS } from './officers.js';
import { FACTIONS } from './world.js';
import { TEMPER } from './lines.js';
import * as R from './lines-realm.js';

// 자리의 이름: yes 동맹을 받아들임, paid 조공을 받고 받아들임, renew 늘림, gift 선물만 받음(['gift', 'small'|'good'|'great'|'more'|'foe']로 얼마나 반기는지까지), end 우리가 그만두겠다고 알림, broke 그 군주가 어김, hurt 우리가 어김, over 약속한 날이 다 됨, quit 그 군주가 알림, owe 우리가 조공을 못 바침, poor 그 군주가 조공을 못 바침, stop 동맹을 늘리지 않겠다 함. 여기 없는 이름은 lines-realm.js의 DEEDS 그대로 쓴다(three 석 달 남음, glad와 sad 우리 대답을 들은 뒤, ask again tribute plea 먼저 청하는 편지)
//   ['no', 까닭]: strong king bond faith war coming going full plan later   ['says', 사이나 친밀도]: pact payer payee war, foe cold plain warm close
const AT = { yes: 'yes', paid: 'pay', renew: 'renew', gift: 'good', end: 'end', broke: 'betray', hurt: 'betrayed', over: 'day', quit: 'quit', owe: 'unpaid', poor: 'poor', stop: 'stop' }, NO = { strong: 'weak', king: 'bare', bond: 'cold', faith: 'broke', war: 'war', coming: 'coming', going: 'going', full: 'full', plan: 'plan', later: 'later' }, STEP = ['foe', 'cold', 'plain', 'warm', 'close'];
const idOf = name => OFFICERS.find(o => o.name === name)?.id, leads = x => ({ me: idOf(x.me), foe: x.foe, n: x.pick || 0 }), by = x => ({ temper: TEMPER[x.who], lord: x.him, foe: x.foe, me: idOf(x.me), n: x.pick || 0 });
export function lordSays(f, at, x = {}) {
  const lord = FACTIONS[f]?.lord, [a, b] = [].concat(at);
  if (a === 'says') return R.STATES.includes(b) ? R.aboutUs(lord, 2, idOf(x.me), { state: b, n: 0 }) : R.aboutUs(lord, Math.max(0, STEP.indexOf(b)), idOf(x.me));
  return R.lordSays(lord, a === 'no' ? NO[b] || 'cold' : a === 'gift' && b ? b : AT[a] || a, leads(x));
}
const home = deed => [x => R.homeSays(x.who, deed, by(x))], guest = deed => [x => R.guestSays(deed, by(x))];
export const RETURN = { yes: home('yes'), paid: home('pay'), renew: home('renew'), gift: home('gift'), great: home('great'), end: home('end'), gone: home('gone'), no: { ...Object.fromEntries(Object.entries(NO).map(([k, d]) => [k, home(d)])), ours: home('ours') } };
export const PLEA = { pact: guest('ask'), foe: guest('pact'), renew: guest('renew'), tribute: guest('tribute'), gold: guest('gold') }, PLEA_YES = guest('yes'), PLEA_NO = guest('no');
export const ANGRY = [x => R.oursSay(x.who, 'him', by(x))], ANGRY_OWN = { zhangfei: R.OURS.zhangfei.him[0], guanyu: R.OURS.guanyu.him[0] };      // 두 아우의 말은 유비가 군주일 때만 쓴다
const say = (l, x) => { const v = l[(x.pick || 0) % l.length]; return typeof v === 'function' ? v(x) : v; };
export const spoken = (l, x = {}) => say([].concat(l), x);
