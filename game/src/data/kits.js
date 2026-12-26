// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 장수마다 무장기 네 개(Q W E R). 누가 무엇을 쓰는지만 여기서 정하고, 무장기 하나하나는 arts.js에 있다.
//   갈래를 바꾸려면          아래 IN에서 그 장수의 이름을 옮길 갈래의 줄에 적는다
//   갈래의 무장기를 바꾸려면  KITS[갈래].skills의 네 이름을 바꾼다
//   고유 무장기를 주려면      KITS에 장수의 이름(id)으로 한 줄을 더한다. 그러면 갈래보다 이것이 앞선다
// 자리의 뜻: Q 적병을 쓰러뜨리는 공격 · W 유틸(강해지기, 멈추게 하기, 꾀어내기, 병사 불러내기, 길 열고 막기) · E 장수마다 다른 것(적장 상대 기술이나 두 번째 유틸) · R 큰 기술(한 전쟁에 한 번)
// 언제 배우는지는 growth.js(포인트를 찍어서 배운다)

// 갈래와 고유 무장기. skills의 차례가 Q W E R이다. own이면 그 장수만의 것
export const KITS = {
  blade:  { name: '칼 장수', desc: '벨수록 세지는 칼잡이', skills: ['banwol', 'tuji', 'yeonhwancham', 'samo'] },
  spear:  { name: '창 장수', desc: '적을 불러 모아 꿰뚫음', skills: ['iljeom', 'dobal', 'tuchang', 'changrim'] },
  guard:  { name: '방패 장수', desc: '막고 밀어내며 버팀', skills: ['bangpae', 'cheolbyeok', 'mokchaek', 'geumswae'] },
  brute:  { name: '힘 장수', desc: '길을 내고 붙잡아 메침', skills: ['hoecheon', 'gilyeolgi', 'mechigi', 'cheonbung'] },
  rider:  { name: '기마 장수', desc: '적장을 에워싸고 끝까지 쫓음', skills: ['mabal', 'gareugi', 'chugyeok', 'cheolgi'] },
  archer: { name: '활 장수', desc: '멀리서 쏘아 맞힘', skills: ['pacheon', 'yeonsa', 'nakil', 'bulhwasal'] },
  sage:   { name: '책사', desc: '벼락을 부르고 병사를 숨김', skills: ['nakroe', 'maebok', 'bongin', 'yuseong'] },
  schemer:{ name: '모사', desc: '홀리고 묶어 무너뜨림', skills: ['eophwa', 'hyeonhok', 'yakjeom', 'yeonhwan'] },
  civil:  { name: '문관', desc: '병사를 북돋우고 다시 일으킴', skills: ['hwasalbi', 'gomu', 'cheongnang', 'gyeokryu'] },
  beauty: { name: '가인', desc: '적의 마음을 빼앗음', skills: ['kkotbaram', 'maehok', 'nungil', 'wolhamu'] },
  mystic: { name: '도사', desc: '모습을 감추고 바람을 부림', skills: ['bujeok', 'bunsin', 'chukji', 'dungap'] },
  nanman: { name: '남만', desc: '독과 맹수를 부림', skills: ['dokki', 'dokmu', 'bido', 'maengsu'] },

  liubei:        { own: 1, name: '인덕의 군주', desc: '병사를 지키고 다시 일으킴', skills: ['ssanggeom', 'uiui', 'dangye', 'indeok'] },
  guanyu:        { own: 1, name: '무성', desc: '한 번 한 번이 묵직함', skills: ['eonwol', 'museong', 'mangun', 'cheongryong'] },
  zhangfei:      { own: 1, name: '만인의 적', desc: '고함치고 뛰어들어 휘저음', skills: ['jangpal', 'hotong', 'baekhap', 'manin'] },
  zhaoyun:       { own: 1, name: '백마의 창', desc: '빠르게 꿰뚫고 드나듦', skills: ['eunchang', 'dangi', 'yongdam', 'chiljin'] },
  zhugeliang:    { own: 1, name: '누운 용', desc: '쇠뇌를 세우고 적을 가둠', skills: ['jegalno', 'gongseong', 'paljin', 'dongnam'] },
  huangzhong:    { own: 1, name: '백발의 명궁', desc: '어디서든 적장을 노림', skills: ['samyeon', 'noik', 'jeonggun', 'baekbo'] },
  machao:        { own: 1, name: '금사자', desc: '기병과 함께 몰아침', skills: ['geumchang', 'seoryang', 'geumsaja', 'cheolgap'] },
  lvbu:          { own: 1, name: '비장', desc: '누구와 붙어도 밀리지 않음', skills: ['banghwa', 'bijang', 'wonmun', 'cheonha'] },
  caocao:        { own: 1, name: '난세의 영웅', desc: '병사를 몰아 밀어붙임', skills: ['uicheon', 'maesil', 'hopyo', 'paewang'] },
  xiahoudun:     { own: 1, name: '외눈의 맹장', desc: '버티면서 끝없이 벰', skills: ['dokan', 'balsi', 'nodo', 'maenghahu'] },
  zhangliao:     { own: 1, name: '합비의 번개', desc: '스치듯 베고 달아날 길을 끊음', skills: ['beongae', 'palbaek', 'soyo', 'yorae'] },
  xuchu:         { own: 1, name: '호치', desc: '바위를 던지고 적장을 끌어당겨 메침', skills: ['maengho', 'naui', 'sokkeul', 'hochi'] },
  sunquan:       { own: 1, name: '강동의 범', desc: '뜻을 굳혀 물결처럼 밀어냄', skills: ['gangdong', 'gyeoldan', 'saho', 'jangang'] },
  zhouyu:        { own: 1, name: '불의 지휘자', desc: '홀려 묶고 불로 태움', skills: ['hwajeon', 'tangeum', 'hwaryong', 'jeokbyeok'] },
  ganning:       { own: 1, name: '비단 돛', desc: '숨어들어 쇠사슬로 붙잡음', skills: ['geumbeom', 'bangul', 'swaesaseul', 'baekgi'] },
  sunshangxiang: { own: 1, name: '활 쏘는 제비', desc: '날렵하게 움직이며 쏨', skills: ['jebi', 'jebidolgi', 'kkotsal', 'kkotbi'] },
};

// 장수의 갈래. 여기 없는 장수는 칼 장수로 친다. 190년 판에 새로 온 장수는 officers190.js의 KIT190에 있다
import { KIT190 } from './officers190.js';
const IN = {
  blade: 'guanping yuejin zangba zhoutai lvmeng lingtong dingfeng chenwu panzhang weiyan zhangwei yongkai',
  spear: 'zhanghe lidian chengpu gaoshun jinxuan yangang yujin yangren',
  guard: 'caoren wenpin wangwei huojun liyan yanyan huangquan lvqian caimao huangzu hanxuan',
  brute: 'zhoucang xuhuang huanggai xingdaorong dianwei',
  rider: 'caohong caopi caozhen tianyu handang lengbao mengda wuyi madai pangde mateng hansui yanxing chenggongying maxiu',
  archer: 'xiahouyuan caoxiu yanrou caozhang taishici xusheng jiangqin zhangren',
  sage: 'xushu luxun fazheng masu liuye huangyueying kanze',
  schemer: 'xunyu guojia simayi jiaxu chengyu xunyou manchong kuaiyue zhangsong chengong pangtong',
  civil: 'mizhu jianyong sunqian chenqun zhongyao lusu zhugejin zhangzhao liubiao yiji liuqi zhaofan liuzhang lihui caiyan huatuo maliang',
  beauty: 'diaochan daqiao xiaoqiao',
  mystic: 'zuoci zhanglu yanpu',
  nanman: 'menghuo zhurong shamoke',
};
export const KIT_OF = Object.fromEntries([...Object.entries(IN), ...Object.entries(KIT190)].flatMap(([k, v]) => v.split(' ').map(id => [id, k])));
// 장수 id의 갈래(고유 무장기가 있으면 그것). { name, desc, skills:[Q,W,E,R], own }
export const kitOf = id => KITS[id]?.own ? KITS[id] : KITS[KIT_OF[id]] || KITS.blade;
// 장수가 싸움을 시작하는 자리. 활을 쏘거나 꾀를 쓰는 장수는 병사들 뒤('rear'), 나머지는 앞('front')
const BEHIND = new Set(['sage', 'schemer', 'civil', 'beauty', 'mystic', 'archer', 'zhugeliang', 'zhouyu', 'huangzhong', 'sunshangxiang']);
export const postOf = id => (BEHIND.has(id) || BEHIND.has(KIT_OF[id]) ? 'rear' : 'front');
// 이 장수(Off)가 설 자리. 골라 둔 것이 있으면 그대로, 없으면 사람의 장수(mine)는 갈래대로 선다. 컴퓨터의 장수는 원한이 있거나 돌격형과 사냥형이면 앞에, 활을 거느리거나 꾀가 많으면 뒤에,
// 힘이 세면 앞에 선다(천하의 stand.js가 고르는 것과 같다). b: 레벨로 자라지 않은 처음 능력(data/officers.js의 OFFICER[id]. kits.js는 그 파일보다 먼저 읽혀서 부르는 쪽이 건넨다)
export const postFor = (o, mine, b = o) => {
  if (o.post === 'front' || o.post === 'rear') return o.post; if (mine) return postOf(o.id); if (o.target || o.habit === 'charge' || o.habit === 'hunt') return 'front';
  if (o.troop === 'bow' || o.habit === 'trick' || (b.int >= 80 && b.str < 80)) return 'rear'; return b.str >= 85 ? 'front' : o.habit === 'hold' ? 'rear' : postOf(o.id);
};
// 화면에 보이는 묶음의 이름('창 장수', 자기만의 것이면 '고유 · 무성')과 한 줄 설명
export const kitName = id => (kitOf(id).own ? '고유 · ' : '') + kitOf(id).name, kitSay = id => kitOf(id).desc;
