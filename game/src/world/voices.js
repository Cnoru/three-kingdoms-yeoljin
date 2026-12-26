// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 사로잡힌 장수가 하는 말. 제 말은 data/lines.js의 장수별 대사(join, refuse, freed, home)를 그대로 쓰고,
// 까닭을 알려 주어야 할 때(원한, 은혜 갚기, 거듭된 거절)만 여기 있는 말을 말투에 맞춰 쓴다.
// 돌려주는 글은 큰따옴표(“ ”) 한 쌍으로 싼다. 포로 화면이 그 자리를 잘라 말풍선으로 보여 준다.
import * as TALKS from '../data/lines.js';
import { homeOf } from './small.js';
import { hash } from './rand.js';

const say = t => `“${t}”`;
// 대사 파일의 이름이 바뀌어도 천하 계산은 멈추지 않는다
const own = (id, key, n = 0) => { const l = TALKS.LINES && TALKS.LINES[id], v = l && l[key]; return (Array.isArray(v) ? v[n % v.length] : v) || ''; };

// grudge 원한이 있어서, heavy 동료를 벤 원한, again 이미 한 번 거절했을 때, favor 은혜를 갚으려고, bitter 원한을 안고 풀려날 때
const TONE = {
  hot: {
    grudge: ['그날 일을 잊었을 줄 아느냐!', '너에게 갚을 것은 원한뿐이다!'], heavy: ['내 사람을 벤 손으로 나를 부르느냐!', '그 사람을 살려 내라. 그러면 들어주마!'],
    again: ['몇 번을 물어도 싫다!', '귀가 아프구나. 대답은 같다!'], favor: ['빚지고는 못 사오! 이 팔로 갚겠소!', '그날 살려 준 목숨, 여기서 쓰겠소!'], bitter: ['살려 준다고 끝난 게 아니다. 똑똑히 기억해 둬라!'],
  },
  firm: {
    grudge: ['그날의 일을 하루도 잊은 적이 없소.', '그대에게 갚을 것은 원한뿐이오.'], heavy: ['내 사람을 벤 자와 한 하늘을 이고 살 수는 없소.', '먼저 간 사람을 무슨 낯으로 보겠소.'],
    again: ['대답은 지난번과 같소.', '다시 물어도 내 깃발은 하나뿐이오.'], favor: ['그날의 은혜를 이제 갚겠소.', '살려 준 목숨이니 그대를 위해 쓰겠소.'], bitter: ['살려 보낸다고 원한까지 사라지지는 않소.'],
  },
  mild: {
    grudge: ['지난 일이 아직 가슴에 남아 있소.', '용서하려 애썼으나 아직은 어렵소.'], heavy: ['먼저 간 사람의 얼굴이 떠올라 그리할 수 없소.', '그 사람을 묻고 온 손이오. 그대의 손은 잡지 못하오.'],
    again: ['여러 번 찾아 준 뜻은 고마우나 아직은 아니오.', '미안하오. 마음이 움직이지 않소.'], favor: ['그날의 은혜를 잊은 적이 없소. 이제 갚게 해 주시오.', '살려 주신 목숨이오. 좋은 일에 써 주시오.'], bitter: ['고맙소. 그러나 먼저 간 사람을 잊지는 못하오.'],
  },
  wily: {
    grudge: ['기억력이 좋은 것이 흠이라, 그날 일이 아직 생생하오.', '지난 일을 잊었으리라 보았소? 잘못 보았구려.'], heavy: ['그대는 내게 사람 하나를 빚졌소. 그 빚부터 갚으시오.', '그 사람의 자리가 비었는데 내가 어디에 앉겠소.'],
    again: ['서두르지 마시오. 판은 아직 끝나지 않았소.', '몇 번을 찾아와도 답은 정해져 있소.'], favor: ['빚은 이자가 붙기 전에 갚는 편이 낫소.', '그날 나를 놓아준 한 수가 여기서 돌아왔구려.'], bitter: ['나를 살려 보낸 일이 그대의 실수가 될지도 모르오.'],
  },
  calm: {
    grudge: ['그날의 일을 아직 잊지 못했습니다.', '마음에 맺힌 것이 있어 따를 수 없습니다.'], heavy: ['먼저 간 사람을 두고 그럴 수는 없습니다.', '그 사람을 돌려주신다면 생각해 보겠습니다.'],
    again: ['지난번과 같은 말씀을 드릴 수밖에 없습니다.', '아직 때가 아닌 듯합니다.'], favor: ['그날의 은혜를 이제 갚겠습니다.', '살려 주신 목숨이니 뜻있게 쓰겠습니다.'], bitter: ['고맙습니다만 맺힌 것까지 풀리지는 않습니다.'],
  },
  bright: {
    grudge: ['그 일을 벌써 잊으셨습니까?', '저는 아직 잊지 못했습니다.'], heavy: ['그 사람을 돌려주실 수 있습니까?'],
    again: ['또 오셨습니까? 제 대답도 또 그대로입니다.', '조금만 더 지켜보겠습니다.'], favor: ['그날 일은 잊지 않았습니다. 이제 제가 갚을 차례입니다!'], bitter: ['살려 보내 주셔도, 그 사람은 돌아오지 않습니다.'],
  },
  // 말투가 남다른 세 사람
  sunshangxiang: { grudge: ['그날 일, 아직 안 잊었어.'], heavy: ['그 사람을 돌려줘. 그럼 생각해 볼게.'], again: ['또 왔어? 대답은 똑같아.'], favor: ['그때는 고마웠어. 이번엔 내가 도울게.'], bitter: ['보내 준다고 다 잊는 건 아니야.'] },
  gaoshun: { grudge: ['……잊지 않았소.'], heavy: ['……그 사람을 잊지 않았소.'], again: ['……대답은 같소.'], favor: ['……은혜를 갚겠습니다.'], bitter: ['……끝난 것이 아니오.'] },
  xuchu: { grudge: ['안 잊었다. 싫다.'], heavy: ['그 사람부터 돌려줘라. 그 전엔 안 된다.'], again: ['또 왔나. 안 된다.'], favor: ['빚졌다. 갚는다.'], bitter: ['고맙다. 그래도 안 잊는다.'] },
};
// 마대는 사로잡혀서도 높임말을, 나이 든 정보는 하게체를 쓴다. 사마의는 포로가 되면 꾀 많은 말을 한다
TONE.madai = TONE.calm; TONE.simayi = TONE.wily;
TONE.chengpu = { grudge: ['그날 일을 아직 잊지 않았네. 물러가게.'], heavy: ['먼저 간 사람을 두고 그럴 수는 없네.'], again: ['또 왔는가. 대답은 그대로일세.'], favor: ['늙은 몸에 빚이 남았습니다. 이제 갚겠습니다.'], bitter: ['고맙네만, 맺힌 것까지 풀리지는 않네.'] };
const tone = (s, id, key) => { const l = (TONE[id] || TONE[(TALKS.TEMPER || {})[id]] || TONE.firm)[key]; return l[hash(s.seed, 'voice', id, key, s.year) % l.length]; };
// 마지막 성을 잃고 떠나는 군주의 말
const LAST = { liubei: '백성을 부탁하오. 그것이면 되었소.', caocao: '천하를 다투어 보았으니 아쉬울 것이 없네.', sunquan: '강동 사람들을 아껴 주시오. 부탁은 그것뿐이오.',
  liubiao: '형주의 서당 문만은 닫지 말아 주시오. 글 읽는 소리가 좋았소.', liuzhang: '익주 백성이 더 다치지 않는다면, 나는 그것으로 되었소.', zhanglu: '창고는 그대로 잠가 두었습니다. 백성에게 나누어 주십시오.', mateng: '서량의 말들을 잘 먹여 주시오. 나는 걸어서 고향으로 가겠소.' };

// 등용을 거절하는 말. key는 heart()의 down(원한이 무거우면 'heavy'), first는 처음 권했는지.
export function refusal(s, id, key, first) {
  return say(key === 'grudge' || key === 'heavy' ? tone(s, id, key) : (first && own(id, 'refuse')) || tone(s, id, 'again'));
}
// 등용에 응하는 말. key는 heart()의 up. 본래 우리 편이던 장수는 돌아온 말을 한다.
export function consent(s, id, key) {
  const back = homeOf(id) === s.player ? own(id, 'home', hash(s.seed, 'home', id, s.year)) : '';
  return say(back || (key !== 'favor' && key !== 'stay' && own(id, 'join')) || tone(s, id, 'favor'));
}
// 은혜를 갚으려고 싸우지 않고 기다린 장수가 우리를 맞으며 하는 말(따옴표 없이)
const WAIT = {
  hot: '빚진 사람에게 칼을 겨눌 수는 없었소! 그래서 여기서 기다렸소!', firm: '그날의 은혜가 있어 그대와는 싸울 수 없었소.', mild: '은혜를 입은 분께 칼을 겨눌 수 없어 여기서 기다렸소.',
  wily: '달아날 까닭이 없었소. 그대라면 나를 반겨 줄 테니.', calm: '은혜를 입은 분과 싸울 수 없어 기다리고 있었습니다.', bright: '그날 일이 고마워서, 여기서 기다리고 있었습니다!',
  sunshangxiang: '그때는 고마웠어. 그래서 안 싸우고 기다렸지.', gaoshun: '……기다리고 있었소.', xuchu: '안 싸웠다. 고마워서 기다렸다.', chengpu: '그날 진 빚이 있어, 싸우지 않고 기다렸네.',
};
WAIT.madai = WAIT.calm; WAIT.simayi = WAIT.wily;
export const greeting = id => WAIT[id] || WAIT[(TALKS.TEMPER || {})[id]] || WAIT.firm;
// 풀려나는 말. home은 돌아갈 세력이 있는지, heavy는 동료를 벤 원한이 있는지.
export function farewell(s, id, home, heavy) {
  return say((!home && (LAST[id] || TALKS.LAST?.[id])) || (!heavy && own(id, 'freed')) || tone(s, id, 'bitter'));
}
