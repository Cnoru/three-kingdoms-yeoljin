// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 도움말의 두 쪽: '성 키우기'(인구와 자치)와 '외교'. help.js가 제 부품을 넘겨주며 부른다. 도움말이므로 해요체로 쓴다. 모습은 realmparts.css의 .p-folk, .p-lords 줄.
//   const REALM = realmPages({ list, foot })  → { folk: [이름, 그림, 한 줄, 내용 만들기], lords: [...] }      realmOn(world)  인구와 외교의 규칙이 있는 판인지
// 크기가 바뀌는 인구와 머무는 장수의 수는 world.popOf에서 읽는다. 규칙의 숫자가 바뀌어도 도움말이 어긋나지 않는다
import { h, head, keycap, phrase } from './kit.js';
import { stateChip, bondColor, manText, POLICIES, policyName, policyHow, policyMark } from './realmparts.js';
import * as W from '../data/world.js';
import { ASSETS } from '../root.js';

export const realmOn = w => typeof w?.lords === 'function' || !!W.POLICY;

// 성의 크기 셋: [이름, 그림, 몇 명부터, 머무는 장수]
function sizes(w) {
  const S = [['작은 성', 'small', 0, 5], ['중간 성', 'mid', 1e5, 10], ['큰 성', 'capital', 3e5, 15]];
  if (w?.popOf) for (const c of Object.keys(w.s.castles)) { const p = w.popOf(c); if (!p || W.CASTLE[c]?.gate) continue; const x = S[p.size]; if (!x) continue; x[0] = p.name; if (p.at) x[2] = p.at[0]; if (p.room?.max) x[3] = p.room.max; if (p.next && S[p.size + 1]) S[p.size + 1][2] = p.next.at; }
  return S;
}
const pol = k => h('div.box', policyMark(k), h('p', h('b', policyName(k)), h('span', { even: '모든 일을 고르게 나눠 맡아요.', farm: '농사와 성벽을 먼저 돌봐요.', men: '징병과 훈련을 먼저 해요.', find: '숨은 장수와 보물을 먼저 찾아요.' }[k] || policyHow(k))));

export const realmPages = ({ list, foot }) => ({
  folk: ['성 키우기', 'ui-castle', '성은 사는 사람이 많아질수록 커져요. 사람이 많고 농사가 잘되면 금과 병사가 더 들어와요.', p => {
    const S = sizes(p.ctx.world);
    return [h('div.fk-sizes', S.map(([t, pic, at, n], i) => h('div.box', h('div.pic', { style: { backgroundImage: `url(${ASSETS}world/city-${pic}.webp)` } }), h('p', h('b', t), h('span', i ? `인구 ${manText(at)}부터예요.` : `인구가 ${manText(S[1][2])}이 안 돼요.`), h('span', `장수가 ${n}명까지 머물러요.`))))),
      h('div.three', list('사람이 느는 때', '농사가 좋고 싸움이 없으면 해마다 저절로 늘어요.', '1월에 농사를 맡기면 새로 살러 오는 사람도 있어요.', '적에게서 먼 성이 더 빨리 커져요.'), list('사람이 주는 때', '적에게 에워싸이면 떠나고, 성을 빼앗기면 더 많이 떠나요.', '1월에 병사를 모으면 그 식구까지 함께 떠나요.'), list('사람이 많으면', '1월에 들어오는 금과 달마다 느는 예비병이 많아져요.', '장수가 더 많이 머물러요. 자리가 없으면 새 장수는 가까운 다른 성으로 가요.')),
      head('자치 지침', '1월의 일을 성이 스스로 정해요'), h('div.fk-pols', Object.keys(POLICIES).map(pol)),
      foot('성이 많아지면 성마다 지침을 정해 두세요. 1월 화면이나 성을 눌렀을 때 정할 수 있어요. 적과 맞닿지 않은 성은 한꺼번에 정할 수도 있어요. 지침이 있는 성도 1월에 직접 바꿀 수 있고, 찾아낸 장수와 보물은 빠짐없이 알려 줘요.')];
  }],
  lords: ['외교', 'ui-gift', '군주마다 우리와 얼마나 가까운지가 달라요. 사신을 보내서 사이를 바꿔 보세요.', () => {
    const st = (s, text) => h('div.box', stateChip({ state: s }), h('p', phrase(text))), W5 = ['원수', '냉랭함', '보통', '가까움', '막역함'];
    return [h('div.fk-open', h('span', '지도에서'), keycap('KeyG'), h('span', '키나 오른쪽 위의 외교를 누르면 열려요.')),
      h('div.fk-states', st({ k: 'war', text: '전쟁 중' }, '한 해 안에 서로 싸운 사이예요.'), st({ k: 'pact', text: '동맹' }, '서로 치지 않고, 서로의 성을 지나갈 수 있어요. 끝나는 달이 정해져 있어요.'), st({ k: 'calm', text: '평온' }, '한 해 동안 싸우지 않았어요. 그래도 언제든 서로 칠 수 있어요.')),
      head('친밀도', '우리를 얼마나 가깝게 여기는지'), h('div.fk-bond', h('ol', W5.map(word => h('li', { style: { '--bc': bondColor({ word }) } }, word))), h('div', h('p.dn', h('b', '내려가요'), h('span', '성을 치거나 빼앗을 때, 그쪽 장수를 처형할 때, 약속을 어길 때')), h('p.up', h('b', '올라가요'), h('span', '선물을 보낼 때, 같은 적과 싸울 때, 잡은 장수를 돌려보낼 때, 동맹을 끝까지 지킬 때')))),
      h('div.three', list('사신 보내기', '성에 있는 장수 한 명을 보내요. 정치가 좋을수록 말이 잘 통해요.', '먼 군주일수록 오래 걸려요. 1월에 길 위에 있으면 그해 일을 못 해요.', '한 해에 선물을 거듭 보내면 덜 반가워해요.'),
        list('동맹과 조공', '1년이나 2년 동안 맺어요. 끝나기 석 달 전부터 늘릴 수 있어요.', '강한 군주는 조공을 바라요. 1월에 들어온 금에서 해마다 저절로 나가요.', '약한 이웃이 먼저 조공을 바치겠다고 할 때도 있어요.'),
        list('신의', '약속을 지키면 조금씩 오르고, 어기면 크게 떨어져요. 낮으면 아무도 우리 말을 믿지 않아요.', '그만두려면 미리 알리세요. 석 달 뒤에 끝나고, 약속을 어긴 것이 아니에요.', '동맹을 갑자기 치면 천하의 모든 군주가 우리를 멀리해요.'))];
  }],
});
