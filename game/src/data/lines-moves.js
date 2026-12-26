// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 무장기를 쓰며 외치는 말. lines.js가 읽어 shoutOf(장수, 무장기, n)로 꺼내 쓴다.
//   무장기의 이름과 하는 일은 말하지 않는다. 짧고 힘 있게, 네 자에서 열네 자쯤으로 적는다. 한 줄이면 '…', 여러 줄을 번갈아 쓰게 하려면 ['…', '…'].
//   누구에게 하는 말인지에 따라 말투가 다르다. 적에게는 해라체나 하오체(책사와 문관은 합니다), 우리 병사에게는 해라체(나이 든 문관은 하게체). '요'로 끝나는 말은 쓰지 않는다.
//   SHOUT[장수][무장기]  그 장수만 하는 말. 장수마다 네 무장기에 모두 있다
//   MARK[무장기]          장수 소개에 함께 적힌 대표 말(LINES의 skill 한 줄과 TALK.cry)이 이 무장기의 말인 장수들
//   MOVE[무장기][말투]    같은 갈래의 장수들이 함께 쓰는 말. 말투는 hot 불같은, firm 묵직한, mild 점잖은, wily 능청스러운, calm 차분한, bright 밝은
//   YELL[말투]            위에 아무 말도 없을 때
// 지금 그 장수가 가지지 않은 무장기의 말은 적어 두어도 나오지 않는다. 갈래를 바꾸면 새 무장기에 할 말을 여기에 적는다.

export const SHOUT = {
  // ── 자기만의 무장기를 가진 열여섯
  liubei: {
    ssanggeom: ['두 자루 칼도 장식은 아니라오!', '백성을 위해 뽑은 칼이오!'],
    uiui: ['모두 내 형제일세! 함께 버티세!', '내가 곁에 있네! 깃발을 보게!'],
    dangye: ['말아, 한 번만 더 뛰어 다오!', '깊은 물도 뛰어넘은 몸이오!'],
  },
  guanyu: {
    eonwol: ['이 칼의 무게를 견뎌 보아라!', '네가 선 땅째로 쪼개 주마!'],
    museong: ['나와 눈을 마주칠 수 있겠느냐?', '물러설 기회는 지금뿐이다.'],
    mangun: ['이 술이 식기 전에 끝내마!', '네가 대장이냐? 잘되었다!'],
  },
  zhangfei: {
    jangpal: ['이걸 어디로 피할 테냐!', '찌른다! 옆으로도 못 비킨다!'],
    hotong: ['연 땅의 장익덕이 여기 있다!', '내가 장비다! 덤빌 자 있느냐!'],
    baekhap: ['걸렸다! 저 뒤로 날아가라!', '너 하나쯤은 번쩍 들어 던진다!'],
    manin: ['만 명이 와도 내가 다 맡는다!', '위를 봐라! 이 몸이 떨어진다!'],
  },
  zhaoyun: {
    eunchang: ['하나로 보여도 하나가 아니오!', '은빛만 보일 것이오. 받으시오!'],
    dangi: ['혼자라도 두렵지 않소!', '말 한 필이면 넉넉하오!'],
    chiljin: ['몇 번이고 들어갔다 나오겠소!', '적진 한가운데가 곧 내 길이오!'],
  },
  zhugeliang: {
    jegalno: ['한 번 당기면 다섯 대입니다.', '이 쇠뇌는 쉬는 법을 모릅니다.'],
    gongseong: ['문은 열려 있습니다. 드십시오.', '거문고 소리가 좋지 않습니까?'],
    paljin: ['나가는 길은 저만 압니다.', '돌 몇 개를 놓아 두었습니다.'],
    dongnam: ['동남쪽에서 바람을 빌렸습니다!', '기다리던 바람입니다!'],
  },
  huangzhong: {
    samyeon: ['한 대, 또 한 대! 잘 세어 보아라!', '한 대도 허투루 쏘지 않는다!'],
    noik: ['늙었다고 얕보았느냐!', '이제야 어깨가 풀리는구나!'],
    jeonggun: ['활만 쏘는 줄 알았느냐! 간다!', '산을 달려 내려가듯 간다! 받아라!', '꾸물거리면 단칼에 끝난다!'],
  },
  machao: {
    geumchang: ['번쩍하면 벌써 네 코앞이다!', '사자가 뛰어든다! 흩어져라!'],
    seoryang: ['서량의 용사들아, 땅을 울려라!', '서량의 말은 이제야 몸이 풀렸다!'],
    geumsaja: ['한번 물면 안 놓는다!', '눈으로 좇을 수나 있겠느냐!'],
    cheolgap: ['사방에서 온다! 어디를 막겠느냐!', '들판째로 밟고 지나간다!'],
  },
  lvbu: {
    banghwa: ['귀찮다! 이리 와서 맞아라!', '몇 놈이든 한 번이면 된다!'],
    bijang: ['내 말 앞을 누가 막겠느냐!', '서 있는 놈은 다 튕겨 나간다!'],
    wonmun: ['멀다고 마음 놓았느냐!', '저 창끝도 맞힌 내 활이다!', '백오십 걸음? 코앞이구나!'],
  },
  caocao: {
    uicheon: ['내가 그은 선을 넘지 마라!', '내 뜻은 이 칼끝에 있다!'],
    maesil: ['매실을 먼저 딸 자 누구냐!', '고개만 넘으면 매실 숲이다!'],
    hopyo: ['호랑이와 표범을 풀어라!', '나의 기병은 어디 있느냐!'],
    paewang: ['천하여, 내 목소리를 들어라!', '뜻은 아직도 천 리를 달린다!'],
  },
  xiahoudun: {
    dokan: '한쪽 눈이면 겨누기에 딱 좋다!',
    balsi: ['이까짓 화살, 간지럽지도 않다!', '뽑으면 그만이다! 더 쏴 봐라!', '때린 놈 손이 더 아플 거다!'],
    nodo: ['비켜라! 부딪치면 네 손해다!', '꾸물거릴 틈이 없다! 뒤따라 뛰어라!'],
    maenghahu: ['멈추면 하후돈이 아니다!', '걸리는 대로 다 베어 주마!'],
  },
  zhangliao: {
    beongae: ['눈 깜빡할 새에 지나가마!', '쓰러진 뒤에야 알게 될 것이다!'],
    palbaek: ['수는 적어도 겁은 없다!', '내 곁에 바짝 붙어라! 함께 간다!'],
    soyo: ['돌아갈 길은 내가 끊었다!', '어디를 보느냐. 뒤다!'],
    yorae: ['내가 장료다! 우는 아이도 그친다!', '앞에도 뒤에도 장료가 있다!', '내 이름을 듣고도 서 있느냐!'],
  },
  xuchu: {
    maengho: '쿵! 놀랐지?',
    naui: ['무거운 거 벗는다! 덥다!', '맞으니까 더 힘난다!'],
    sokkeul: ['소보다 가볍다! 이리 와라!', '꼬리가 없네. 팔 잡는다!'],
    hochi: ['너, 나랑 놀자! 안 놔준다!', '잡았다! 하나, 둘, 셋!'],
  },
  sunquan: {
    gangdong: ['강동의 범이 덮친다! 비켜라!', '삼대가 지킨 땅이다! 물러가라!'],
    gyeoldan: ['책상 모서리는 이미 베었다!', '마음은 정했다! 모두 싸워라!'],
    saho: ['호랑이도 이 창에 쓰러졌다!', '사냥감을 찾았다! 저 장수다!'],
    jangang: ['저 큰 강을 누가 막겠느냐!', '강물아, 모조리 쓸어 내라!'],
  },
  zhouyu: {
    hwajeon: ['첫 음은 가볍게, 불씨 하나로!', '이 한 대가 불을 켤 것이오!'],
    tangeum: ['한 곡 듣고 푹 주무시오.', '하품이 나오면 참지 마시오.'],
    hwaryong: ['불길도 박자를 타는구려!', '이번에는 불길이 춤추겠소!'],
  },
  ganning: {
    bangul: ['방울을 뗐다. 들리느냐?', '딸랑! 들리면 벌써 옆이다!'],
    swaesaseul: ['닻을 걸었다! 어딜 가느냐!', '큰 배도 이걸로 붙들어 맨다!'],
    baekgi: ['흰 깃을 꽂아라! 밤손님이다!', '백 명이면 된다! 들이쳐라!'],
  },
  sunshangxiang: {
    jebi: ['앞만 보면 안 될걸? 옆이야!', '날아라! 빙 돌아서 콕!'],
    jebidolgi: ['여기 있었는데, 없지?', '나 잡아 봐!'],
    kkotbi: ['꽃구경할 사람? 고개 들어 봐!', '꽃비야! 우산은 챙겨 왔어?'],
  },

  // ── 칼 장수
  guanping: { tuji: '아버지 앞에서는 지칠 수 없소!', yeonhwancham: '아버지께 배운 그대로 가오!', samo: '큰 칼은 바람도 크게 일으키오!' },
  yuejin: { tuji: '벨수록 키가 크는 것 같다!', yeonhwancham: '적장도 내가 첫째로 만난다!', samo: '바람까지 작을 줄 알았느냐!' },
  zangba: { tuji: '산바람이 등을 떠민다!', yeonhwancham: '산적 두목부터 잡는 법이다!', samo: '태산에서 부는 바람이다!' },
  zhoutai: { banwol: '내 흉터부터 세어 보아라!', tuji: '맞을수록 팔이 가벼워진다!', yeonhwancham: '맷집만 좋은 줄 알았느냐!' },
  lvmeng: { banwol: ['글도 칼도 갈고닦았다!', '글 모르던 여몽은 이제 없다!'], tuji: '읽은 만큼 칼이 가벼워진다!', yeonhwancham: '사흘 만에 얼마나 늘었나 보아라!' },
  lingtong: { tuji: '피가 끓으면 더 안 멈춘다!', yeonhwancham: '너와는 갚을 것이 있다!', samo: '쌍칼이다! 앞뒤가 어디 있느냐!' },
  dingfeng: { banwol: '눈밭에서도 이 칼은 뜨겁다!', tuji: '갑옷 벗었다! 이제 시작이다!', yeonhwancham: '짧은 칼은 가까이서 맵다!' },
  chenwu: { banwol: '붉은 눈이 먼저 길을 낸다!', tuji: '눈도 뜨겁고 피도 뜨겁다!', samo: '눈 감고 휘둘러도 다 맞는다!' },
  panzhang: { tuji: '술기운이 이제 오른다!', yeonhwancham: '너를 잡아 외상을 갚겠다!', samo: '사방에 깔린 외상값을 받는다!' },
  weiyan: { tuji: '내 공이 하나씩 늘어난다!', yeonhwancham: '저 장수는 내 공이다!', samo: '뒤통수에도 눈이 있다! 덤벼라!' },
  yongkai: { tuji: '이 힘, 온 남쪽에 소문내라!', yeonhwancham: '네가 졌다는 소문부터 낸다!', samo: '남쪽 폭풍은 소문보다 세다!' },
  zhangwei: { tuji: '형님 몰래 실컷 싸운다!', yeonhwancham: '셋은 안 센다! 벌써 간다!', samo: '사슴이든 호랑이든 다 덤벼라!' },

  // ── 창 장수
  yujin: { iljeom: '명령은 하나다. 뚫어라!', dobal: '군율을 어긴 자는 앞으로!', tuchang: '벌은 장수부터 받는다!' },
  zhanghe: { iljeom: '진이 바뀌었소! 창끝이오!', dobal: '이쪽 진이 허술해 보이시오?', tuchang: '앞만 보았다면 진 것이오!' },
  lidian: { iljeom: '공은 나누고 길은 함께 뚫자!', dobal: '공을 세우려거든 이리 오시오!', tuchang: '이 창은 책갈피가 아니오!' },
  chengpu: { iljeom: '이 뱀은 곧게도 문다네!', dobal: '젊은이, 어른이 부르지 않나!', tuchang: '이 뱀은 멀리서도 문다네!' },
  jinxuan: { iljeom: '꽃가지보다 곧은 창이오!', dobal: '더 크게 외쳐 보시오! 안 놀라오!', tuchang: '봄소식 대신 창이 가오!' },
  yangren: { iljeom: '관문도 하나, 창도 하나다!', dobal: '쫓지 않는다. 네가 와라!', tuchang: '달아나는 척해도 맞는다!' },
  yangang: { iljeom: '안개째로 꿰뚫어 주마!', tuchang: '안개 속에서도 다 보인다!', changrim: '울타리는 이번에 창으로 쳤다!' },
  gaoshun: { dobal: '오라. 모두.', tuchang: '거기. 너다.', changrim: '거기까지다.' },

  // ── 방패 장수
  caoren: { bangpae: '벽이 걸어간다! 비켜라!', mokchaek: '벽 앞에 벽을 하나 더 세워라!', geumswae: '물에 잠긴 성보다 나가기 힘들다!' },
  lvqian: { bangpae: '허락 없이 온 자는 밀어낸다!', mokchaek: '산길마다 문을 달아 두었다!', geumswae: '산채째로 가두던 솜씨다!' },
  caimao: { bangpae: '뱃머리로 밀어 드리리다!', cheolbyeok: '이 배는 물이 새지 않소!', geumswae: '그물을 당겨라! 한가득이다!' },
  wenpin: { cheolbyeok: '내가 서 있으면 성벽이다!', mokchaek: '여기가 강둑이다. 못 넘는다!', geumswae: '한번 닫히면 못 여는 문이다!' },
  wangwei: { bangpae: '비켜라. 옳은 쪽이 지나간다!', mokchaek: '험한 길목은 내가 먼저 잡았다!', geumswae: '이번 길목은 놓치지 않는다!' },
  huangzu: { bangpae: '내 강가에서 썩 꺼져라!', mokchaek: '강하에는 발도 못 들인다!', geumswae: '이번에는 안 놓친다, 이놈들!' },
  hanxuan: { cheolbyeok: '앞뒤로 다 막아라! 뒤도 봐라!', mokchaek: '울타리 밖은 모두 적이다!', geumswae: '첩자까지 한꺼번에 가뒀다!' },
  huojun: { bangpae: '문 앞에서 물러서라!', mokchaek: '빗장을 하나 더 걸어 둬라!', geumswae: '들어왔으니 문은 닫는다!' },
  yanyan: { bangpae: '늙은이가 미는 힘을 보아라!', mokchaek: '파촉의 고갯길은 여기서 끝이다!', geumswae: '관문은 들어올 때만 열린다!' },
  huangquan: { bangpae: '안 되는 건 안 되오! 물러가시오!', cheolbyeok: '옳은 자리다! 밀리지 마라!', mokchaek: '이 길로는 못 가오!' },
  liyan: { cheolbyeok: '곳간보다 단단히 잠가라!', mokchaek: '목재도 넉넉히 셈해 두었다!', geumswae: '문을 잠가라! 셈은 끝났다!' },

  // ── 힘 장수
  zhoucang: { hoecheon: '무거울수록 잘 돈다!', gilyeolgi: '장군님 지나가신다! 비켜라!', mechigi: '바위보다 가볍구나!' },
  xuhuang: { hoecheon: '크게 한 바퀴 돈다! 물러서라!', gilyeolgi: '겹겹의 울타리를 찍어 낸다!', mechigi: '장작보다 가볍구나!' },
  huanggai: { hoecheon: '늙은 뼈가 더 단단하다!', gilyeolgi: '불배가 지나간다! 길 비켜라!', mechigi: '매를 맞아도 멀쩡할 몸이다! 덤벼라!' },
  xingdaorong: { gilyeolgi: '산도 비키는 형도영이다!', mechigi: '높지? 나도 겁나니 떨어져라!', cheonbung: '봤느냐! 산도 쪼개는 도끼다!' },
  dianwei: { hoecheon: '쌍철극 앞에는 앞뒤가 없다!', gilyeolgi: '문이 걸어 나간다. 비켜라!', mechigi: '주군의 문은 내가 지킨다!', cheonbung: '여든 근 쇳덩이가 떨어진다!' },

  // ── 기마 장수
  caohong: { mabal: '말값은 네가 물어라!', gareugi: '저놈이 빚쟁이다! 에워싸라!', cheolgi: '돈 들인 기병이다! 맛봐라!' },
  caopi: { mabal: '길을 쓸어 두지 않았구나!', gareugi: '저자를 놓치면 흥이 깨진다!', cheolgi: '네 이름 위를 지나간다!' },
  caozhen: { gareugi: '저 장수다! 상은 내가 내마!', chugyeok: '쫓기던 말머리를 돌렸소!', cheolgi: '한솥밥 식구들아, 함께 가자!' },
  tianyu: { mabal: '북쪽 말이다. 밟히기 전에 비켜라!', gareugi: '늑대처럼 빙 둘러서 조여라!', chugyeok: '먼지를 따라가면 네가 있다!' },
  handang: { mabal: '젊은 것들이 길을 막는구나!', gareugi: '서두르지 마라. 먼저 뒤를 막아라.', cheolgi: '고삐를 맞춰라. 함께 달린다!' },
  lengbao: { gareugi: '저놈이다! 골짜기마다 막아라!', chugyeok: '샛길로 앞질러 주마!', cheolgi: '산사태다! 이건 참말이다!' },
  mengda: { mabal: '망토 밟지 말고 비키시오!', gareugi: '그대 편은 다 어디 갔소?', chugyeok: '벌써 마음이 바뀌셨소?' },
  wuyi: { mabal: '기둥도 달리면 무섭다!', chugyeok: '서라. 두 번 말 안 한다.', cheolgi: '간다. 그거면 된다!' },
  madai: { mabal: '조용히 지나가겠다. 비켜라!', gareugi: '소리 없이 에워싸라. 저자다.', chugyeok: '형님보다 조용히 쫓는다!', cheolgi: '발굽의 천을 풀어라! 지금이다!' },
  pangde: { mabal: '백마가 간다! 길을 비워라!', gareugi: '저 장수 하나만 보고 달려라!', chugyeok: '관을 내려놓으니 손이 가볍다!' },
  mateng: { mabal: '나무꾼 지나간다! 비켜라!', gareugi: '큰 나무다! 모두 둘러서라!', chugyeok: '밑동을 찍으면 넘어간다!' },
  hansui: { gareugi: '뒤를 보시오. 앞도 보시고!', chugyeok: '굴까지 배웅해 드리리다!', cheolgi: '꼬리 아홉이 한꺼번에 가오!' },
  yanxing: { mabal: '창보다 말이 먼저 닿는다!', gareugi: '저놈을 빙 둘러라! 내가 찌른다!', chugyeok: '마초도 놀라게 한 창이다!' },
  chenggongying: { mabal: '끝까지 이 길로 가겠소!', chugyeok: '끝까지 남는 건 나라오!', cheolgi: '함께 남은 이들아, 달리자!' },
  maxiu: { mabal: '형님보다 한 걸음 빠르다!', gareugi: '저놈은 마휴가 잡는다! 둘러싸라!', chugyeok: '마초 아니다! 마휴다!' },

  // ── 활 장수
  xiahouyuan: { yeonsa: '빠른 걸로는 날 못 이긴다!', nakil: '저 산 너머까지 단숨에 간다!', bulhwasal: '불도 내 걸음은 못 따라온다!' },
  caoxiu: { yeonsa: '말발굽보다 시위가 빠르다!', nakil: '저 투구까지 한달음이다!', bulhwasal: '천리마가 불을 물고 왔다!' },
  yanrou: { yeonsa: '달리는 말 위에서도 안 쉰다!', nakil: '하늘의 매도 떨어뜨렸다!', bulhwasal: '초원의 들불은 빠르다!' },
  caozhang: { yeonsa: '호랑이 잡던 팔로 당긴다!', nakil: '저 녀석이 제일 세 보인다!', bulhwasal: '책은 저기다 다 태워라!' },
  taishici: { yeonsa: '약속한 만큼 다 쏘겠소!', nakil: '한 번 정한 곳은 꼭 맞히오!', bulhwasal: '밤이라도 낮처럼 밝히겠소!' },
  xusheng: { pacheon: '갈래마다 빠짐없이 셈했소!', yeonsa: '화살 수도 다 세어 두었소!', nakil: '열 번 살피고 한 번 쏘오!' },
  jiangqin: { pacheon: '그물 던지듯 쏘겠소!', yeonsa: '노 젓던 팔이라 안 지치오!', nakil: '글은 서툴러도 활은 아니오!' },
  zhangren: { pacheon: '이 가운데 하나는 네 것이다!', yeonsa: '오늘은 한 발로 안 끝낸다!', bulhwasal: '숨겨 둔 활은 하나가 아니다!' },

  // ── 책사
  xushu: { maebok: '벗들이 뒤에서 기다리오!', bongin: '그 칼은 잠시 넣어 두시오!', yuseong: '떠돌던 별이 여기로 지는구려!' },
  liuye: { nakroe: '이번에는 진짜 벼락입니다!', maebok: '셈에 넣어 둔 병사들입니다.', bongin: '수레바퀴에 쐐기를 박았습니다!' },
  luxun: { nakroe: '기다리던 벼락이 왔습니다!', maebok: '지칠 때까지 기다렸습니다!', bongin: '조금만 더 참아 보십시오.' },
  kanze: { nakroe: '하하하! 하늘도 따라 웃는구려!', bongin: '이 책장은 붙여 두겠소!', yuseong: '마지막 장은 불타는 별이오!' },
  fazheng: { nakroe: '그 빚은 하늘이 받아 간다오!', maebok: '받을 사람이 뒤에도 있소!', bongin: '그 재주는 담보로 맡아 두겠소!' },
  huangyueying: { nakroe: '쇠막대를 세워 두었습니다!', maebok: '나무 병사가 아니라 진짜입니다!', bongin: '톱니를 하나 빼 두었습니다!' },
  masu: { nakroe: '병법 서른 번째 줄, 벼락이오!', maebok: '이럴 줄 알고 숨겨 두었소!', yuseong: '높은 곳은 이렇게 쓰는 것이오!' },

  // ── 모사
  xunyu: { hyeonhok: '향기를 따라오면 길을 잃소!', yakjeom: '사람 보는 눈은 틀린 적 없소!', yeonhwan: '예를 어긴 분은 묶어 두겠소!' },
  guojia: { eophwa: '콜록… 불씨가 살아났구려.', yakjeom: '망설이는 순간이 보이는구려!', yeonhwan: '옆 사람 손을 꼭 잡으시구려!' },
  simayi: { hyeonhok: '돌아보지 마라. 뒤에 내가 있다.', yakjeom: '이리는 절뚝이는 쪽을 문다.', yeonhwan: '서두르는 발부터 묶인다!' },
  jiaxu: { eophwa: '그러게 오지 마시라 했습니다.', yakjeom: '거기를 내놓고 다니셨습니까?', yeonhwan: '함께 묶이면 덜 외로우실 겁니다.' },
  chengyu: { hyeonhok: '우리가 몇인지 세어 보시오!', yakjeom: '겁먹은 데가 훤히 보이오!', yeonhwan: '칠백 명이면 넉넉히 묶소!' },
  xunyou: { eophwa: '아, 불이 켜져 있었습니까?', yakjeom: '셋째 꾀는 거기를 봅니다.', yeonhwan: '꾀 열두 개를 한 줄에 꿰었습니다!' },
  manchong: { eophwa: '죄지은 자리를 태워 없앤다!', hyeonhok: '발뺌해도 소용없다. 길은 없다!', yakjeom: '네 잘못은 다 적혀 있다!' },
  kuaiyue: { eophwa: '갈대밭에 불씨 하나면 되오!', yakjeom: '자물쇠 구멍이 보이는구려!', yeonhwan: '한 상에 묶어 앉혀 드리리다!' },
  zhangsong: { eophwa: '이 자리는 지도에서 지우겠소!', yakjeom: '그대 약한 곳도 다 외웠소!', yeonhwan: '한 줄에 꿰어 외워 두겠소!' },
  pangtong: { hyeonhok: '이제 취한 쪽은 그대들이오!', yakjeom: '졸면서도 다 보았소!', yeonhwan: '배도 묶고 사람도 묶는다오!' },
  chengong: { eophwa: '쓴소리보다 매운 불이오!', yakjeom: '그대의 흠을 말해 주리다!', yeonhwan: '이번에는 놓아주지 않겠소!' },

  // ── 문관
  mizhu: { hwasalbi: '화살값은 제가 내겠습니다!', gomu: '이기면 온 장터에 잔치를 열겠네!', gyeokryu: '샘이 터졌습니다! 공짜입니다!' },
  jianyong: { hwasalbi: '누워서 보면 별처럼 곱다오!', gomu: '내 농담에 웃은 사람부터 가세!', gyeokryu: '앉은 자리가 젖을 텐데, 저런!' },
  sunqian: { hwasalbi: '답장을 한꺼번에 보내 드립니다!', gomu: '좋은 소식이 오네! 힘을 내게!', gyeokryu: '발보다 물이 먼저 왔습니다!' },
  chenqun: { hwasalbi: '아홉 칸에 빠짐없이 맞습니다!', gomu: '모두 첫째 칸에 올리겠네!', gyeokryu: '아랫물이 윗자리로 솟습니다!' },
  zhongyao: { hwasalbi: '점 하나하나가 다 화살이오!', cheongnang: '이불 걷고 일어나게, 어서!', gyeokryu: '붓을 찍으니 샘이 솟는구려!' },
  lusu: { hwasalbi: '화살 십만 대쯤은 금방이오!', cheongnang: '밥 냄새가 나네! 어서 일어나게!', gyeokryu: '우물도 하나 내어 드리리다!' },
  zhugejin: { hwasalbi: '아우 대신 쏘겠습니다!', gomu: '좋은 북은 천천히 울리는 법일세!', gyeokryu: '물에는 공과 사가 없습니다!' },
  zhangzhao: { hwasalbi: '회초리 맛이 어떠냐!', cheongnang: '수업 안 끝났다! 일어나라!', gyeokryu: '졸음이 확 달아날 것이다!' },
  liubiao: { hwasalbi: '내 뜰을 밟은 값이오!', cheongnang: '선비도 병사도 모두 일어나게!', gyeokryu: '이 집 마당에는 샘도 있다오!' },
  yiji: { hwasalbi: '하늘을 보십시오. 귀띔했습니다!', gomu: '귀띔하겠네. 우리가 이기네!', gyeokryu: '발이 젖으실 거라 했습니다!' },
  liuqi: { hwasalbi: '눈을 감고 쏩니다! 피하십시오!', cheongnang: '내 약을 나눠 주마. 일어나라!', gyeokryu: '사다리를 치웠습니다. 물입니다!' },
  zhaofan: { hwasalbi: '안주가 하늘에서 떨어집니다!', cheongnang: '해장 한 잔이면 벌떡 일어나네!', gyeokryu: '잔이 넘쳤습니다! 비키십시오!' },
  liuzhang: { hwasalbi: '다, 다 같이 쏘게!', gomu: '익주 사람들아, 힘을 내게!', gyeokryu: '샘아, 한 번만 솟아 다오!' },
  lihui: { hwasalbi: '제 말보다 화살이 빠릅니다!', cheongnang: '할 말이 남았네. 일어나게!', gyeokryu: '물길은 말로 못 돌립니다!' },
  maliang: { hwasalbi: '붓끝 대신 화살입니다!', cheongnang: '일어나라. 함께 돌아가야지!', gyeokryu: '먹물처럼 번져 나갑니다!' },
  huatuo: { hwasalbi: '큰 침이 쏟아지오! 따끔하오!', gomu: '범처럼 뛰고 곰처럼 버티게!', gyeokryu: '탕약이 끓어 넘쳤소! 비키시오!' },
  caiyan: { hwasalbi: '하늘이 피리 소리를 냅니다!', gomu: '고향 노래입니다! 함께 부릅시다!', gyeokryu: '땅이 참았던 눈물입니다!' },

  // ── 가인
  daqiao: { kkotbaram: '꽃이 지는 밤입니다. 비키십시오!', nungil: '발밑을 살피며 오십시오.', wolhamu: '달도 등불도 춤을 춥니다.' },
  xiaoqiao: { kkotbaram: '꽃잎이 박자를 탑니다! 휘릭!', nungil: '한 걸음, 두 걸음. 잘 오십니다!', wolhamu: '더 가까이서 보셔도 됩니다!' },
  diaochan: { kkotbaram: '꽃잎에 베인다는 말, 아십니까?', nungil: ['달도 이 눈을 피했습니다.', '칼은 내려놓고 오십시오.'], wolhamu: '달빛을 조금 빌리겠습니다.' },

  // ── 도사
  zhanglu: { bunsin: '스승이 하나뿐이겠습니까?', chukji: '백 걸음 길도 한 걸음입니다.', dungap: '세 번의 용서는 끝났습니다!' },
  yanpu: { bujeok: '가까이 오실 때가 아닙니다!', bunsin: '지금은 숨을 때입니다.', chukji: '조금 이르게 도착했습니다.' },
  zuoci: { bujeok: '종이 새들이 춤을 추는구려! 펑!', chukji: '지팡이 한 번이면 천 리라오!', dungap: '양 떼구름이 몰려오는구려!' },

  // ── 남만
  menghuo: { dokki: '던져도 던져도 또 돌아온다!', dokmu: '남쪽 더위 맛 좀 봐라!', bido: '스치기만 해도 네가 진 거다!', maengsu: '마음껏 뛰어놀아라! 사냥이다!' },
  zhurong: { dokki: '돌아온다. 뒤통수 조심해라!', dokmu: '숨 들이쉬지 마라. 뜨겁다!', maengsu: '식구들아, 실컷 쫓아다녀라!' },
  shamoke: { dokki: '쇠가시 맛을 보고 가라!', dokmu: '골짜기 안개는 목이 따갑다!', bido: '골짜기 뱀이 문 것 같을 거다!' },
};

// 대표 말이 어느 무장기의 말인지. 지금 가지고 있지 않으면 쓰지 않는다
export const MARK = {
  banwol: 'guanping yuejin zangba lingtong panzhang weiyan yongkai zhangwei',
  yeonhwancham: 'chenwu',
  samo: 'zhoutai lvmeng dingfeng',
  iljeom: 'gaoshun',
  dobal: 'yangang',
  changrim: 'yujin zhanghe lidian chengpu jinxuan yangren',
  bangpae: 'wenpin hanxuan liyan',
  cheolbyeok: 'caoren lvqian wangwei huangzu huojun yanyan',
  mokchaek: 'caimao',
  geumswae: 'huangquan',
  hoecheon: 'xingdaorong dianwei',
  cheonbung: 'zhoucang xuhuang huanggai',
  mabal: 'caozhen lengbao madai hansui',
  gareugi: 'wuyi chenggongying',
  chugyeok: 'caohong caopi handang',
  cheolgi: 'tianyu mengda pangde mateng yanxing maxiu',
  pacheon: 'xiahouyuan caoxiu yanrou caozhang taishici',
  nakil: 'zhangren',
  bulhwasal: 'xusheng jiangqin',
  nakroe: 'xushu',
  maebok: 'kanze',
  bongin: 'masu',
  yuseong: 'liuye luxun fazheng huangyueying',
  eophwa: 'xunyu simayi chengyu pangtong',
  hyeonhok: 'guojia jiaxu xunyou kuaiyue zhangsong chengong',
  yeonhwan: 'manchong',
  gomu: 'zhongyao lusu zhangzhao liubiao liuqi zhaofan lihui maliang',
  cheongnang: 'mizhu jianyong sunqian chenqun zhugejin yiji liuzhang huatuo caiyan',
  maehok: 'daqiao xiaoqiao diaochan',
  bujeok: 'zhanglu',
  bunsin: 'zuoci',
  dungap: 'yanpu',
  bido: 'zhurong',
  maengsu: 'menghuo shamoke',
  indeok: 'liubei',
  cheongryong: 'guanyu',
  manin: 'zhangfei',
  yongdam: 'zhaoyun',
  dongnam: 'zhugeliang',
  baekbo: 'huangzhong',
  cheolgap: 'machao',
  cheonha: 'lvbu',
  maesil: 'caocao',
  dokan: 'xiahoudun',
  palbaek: 'zhangliao',
  maengho: 'xuchu',
  gyeoldan: 'sunquan',
  jeokbyeok: 'zhouyu',
  geumbeom: 'ganning',
  kkotsal: 'sunshangxiang',
};

// 같은 갈래의 장수들이 함께 쓰는 말
export const MOVE = {
  // 칼 장수
  banwol: {
    hot: ['고개 숙여라! 칼이 지나간다!', '앞줄부터 비워 주마!'], firm: ['앞줄부터 걷어 낸다!', '한 걸음도 더 오지 마라!'], mild: ['이 칼이 먼저 닿을 것이오!', '앞줄은 비켜서시오!'],
  },
  tuji: {
    hot: ['피가 끓는다! 다 덤벼라!', '벨수록 신이 나는구나!'], firm: ['이제부터가 진짜다!', '칼이 이제야 깨어났다!'], mild: ['이제 물러서지 않겠소!', '온 힘을 다하겠소!'],
  },
  yeonhwancham: {
    hot: ['너 하나만 노린다! 받아라!', '막아 봐라! 또 간다! 또!'], firm: ['거기 장수, 나와 겨루자!', '한 칼로는 안 끝난다!'], mild: ['장수끼리 겨룹시다! 가오!', '이 칼을 모두 막아 보시오!'],
  },
  samo: {
    hot: ['모두 떨어져라! 날아간다!', '앞뒤 없다! 사방으로 간다!'], firm: ['사방이 적이라 좋구나!', '어디에 서 있든 베인다!'], mild: ['둘러싸여도 겁나지 않소!', '바람이 셀 것이오! 비키시오!'],
  },
  // 창 장수
  iljeom: {
    hot: ['한 줄로 서 있구나! 뚫는다!', '이 창끝을 막아 봐라!'], firm: ['창끝 하나면 길이 난다!', '한 점만 본다. 뚫어라!'], mild: ['이 창끝에 다 걸었소!', '곧게 가겠소! 비키시오!'], wily: ['좁은 틈이 하나 보이는구려!', '한 줄로 서 주니 고맙소!'],
  },
  dobal: {
    hot: ['여기다! 나한테 다 덤벼라!', '겁쟁이만 남고 다 와라!'], firm: ['상대는 나다. 이리 와라!', '한꺼번에 와도 좋다!'], mild: ['나부터 넘어 보시오!', '병사 말고 나에게 오시오!'], wily: ['무서워서 못 오시는구려?', '내 목에 상금이 크다오!'],
  },
  tuchang: {
    hot: ['거기 너! 이거나 받아라!', '멀면 안 맞을 줄 알았나!'], firm: ['장수는 나와라! 창이 간다!', '저 투구를 맞힌다!'], mild: ['거기 장수, 조심하시오!', '이 창이 대신 인사하오!'], wily: ['창은 나중에 돌려주시오!', '멀면 괜찮을 줄 아셨소?'],
  },
  changrim: {
    hot: ['발밑을 봐라! 솟아난다!', '발 디딜 데가 없을 거다!'], firm: ['한 걸음만 더 와 보아라!', '이 앞은 모두 창끝이다!'], mild: ['발밑을 조심하시오!', '그 앞은 가시밭이오!'], wily: ['거기 서면 따가울 텐데!', '발밑은 보고 다니시오?'],
  },
  // 방패 장수
  bangpae: {
    hot: ['저리 비켜라! 날려 주마!', '방패 맛도 매울 거다!'], firm: ['물러서라. 밀어낸다!', '앞줄째 밀어붙인다!'], mild: ['조금 물러나 주시오!', '이대로 밀고 가겠소!'], wily: ['문 앞이 붐비는구려!', '인사는 방패로 하겠소!'],
  },
  cheolbyeok: {
    hot: ['밀어 봐라! 꿈쩍도 안 한다!', '방패를 겹쳐라! 버텨라!'], firm: ['아무도 못 지나간다!', '한 발도 물러서지 마라!'], mild: ['내 뒤로 서라! 내가 막으마!', '어깨를 맞대라! 견딜 수 있다!'], wily: ['두드려 보시오. 소리만 크오!', '문은 닫았소. 돌아가시오!'],
  },
  mokchaek: {
    hot: ['말뚝을 박아라! 못 지나간다!', '어디 한번 넘어와 봐라!'], firm: ['길을 끊어라! 여기까지다!', '울타리를 세워라! 어서!'], mild: ['여기서부터는 못 지나가오!', '울타리를 세워라! 함께 막자!'], wily: ['이 길은 막혔소. 돌아가시오!', '공짜로는 못 지나가오!'],
  },
  geumswae: {
    hot: ['가뒀다! 이제 다 내 거다!', '문 닫아라! 한 놈도 못 나간다!'], firm: ['문을 닫아라! 끝이다!', '들어온 문은 사라졌다!'], mild: ['이제 나갈 문이 없소!', '문을 닫겠소! 그만합시다!'], wily: ['들어올 때는 쉬웠소?', '손님, 문을 잠갔소!'],
  },
  // 힘 장수
  hoecheon: {
    hot: ['돌고 돌아 바람이 된다!', '바람 맞고 싶으면 와라!'], firm: ['다가오지 마라! 날아간다!', '한 바퀴면 넉넉하다!'],
  },
  gilyeolgi: {
    hot: ['비켜라! 길 내는 중이다!', '밀어라! 다 밀어 버려라!'], firm: ['길을 열겠다. 따라와라!', '좌우로 갈라져라!'],
  },
  mechigi: {
    hot: ['이리 와! 하늘 구경시켜 주마!', '가볍구나! 밥은 먹었느냐!'], firm: ['잡았다! 이제 못 빠져나간다!', '발이 땅에서 떨어질 거다!'],
  },
  cheonbung: {
    hot: ['땅이 뒤집힌다! 꽉 잡아라!', '한 방에 다 엎어져라!'], firm: ['땅이 먼저 무릎을 꿇는다!', '딛고 선 땅부터 무너뜨린다!'],
  },
  // 기마 장수
  mabal: {
    hot: ['비켜라! 말은 눈이 없다!', '밟히기 싫으면 길을 터라!'], firm: ['길을 열어라! 말이 간다!', '앞을 막으면 밟고 간다!'], mild: ['비키시오! 말이 놀라오!', '지나가겠소! 길을 트시오!'], wily: ['내 말이 성질이 급하다오!', '길 한가운데는 위험하오!'],
  },
  gareugi: {
    hot: ['저놈이다! 모두 달려들어라!', '빠져나갈 구멍을 막아라!'], firm: ['저 장수를 에워싸라!', '사방에서 조여라! 놓치지 마라!'], mild: ['저 장수를 둘러싸라! 어서!', '거기 장수, 이제 혼자시구려!'], wily: ['저 장수다. 빙 둘러서라!', '혼자 계시니 벗을 보내 드리리다!'],
  },
  chugyeok: {
    hot: ['어딜 달아나! 거기 서라!', '도망쳐도 내 말이 빠르다!'], firm: ['등을 보였구나. 놓치지 않는다!', '어디까지 가나 보자!'], mild: ['거기 서시오! 할 말이 있소!', '끝까지 따라가겠소!'], wily: ['벌써 가시오? 배웅하리다!', '그 길은 내가 더 잘 아오!'],
  },
  cheolgi: {
    hot: ['모두 달려라! 쓸어버려라!', '말발굽 소리가 들리느냐!'], firm: ['들판을 통째로 밟아라!', '열을 맞춰라! 한 번에 뚫는다!'], mild: ['모두 함께 달리자!', '말머리를 나란히! 가자!'], wily: ['손님이 한꺼번에 가오!', '혼자 온 줄 알았소?'],
  },
  // 활 장수
  pacheon: {
    hot: ['골라서 맞아라!', '왼쪽이든 오른쪽이든 맞는다!'], firm: ['하나를 피하면 또 하나다!', '어디로 피해도 화살이다!'], mild: ['잘 피해 보시오!', '하나쯤은 맞을 것이오!'],
  },
  yeonsa: {
    hot: ['손이 안 보일 거다!', '화살통이 빌 때까지 쏜다!'], firm: ['쉴 틈은 주지 않는다!', '시위가 식을 새가 없다!'], mild: ['이제부터 쉬지 않고 쏘겠소!', '손이 이제야 풀렸소!'],
  },
  nakil: {
    hot: ['저 장수는 내 거다!', '투구 한가운데를 맞혀 주마!'], firm: ['해도 꿰뚫는 화살이다!', '숨을 곳은 없다. 너다!'], mild: ['거기 장수, 이 활을 보시오!', '멀어도 이 활은 닿소!'],
  },
  bulhwasal: {
    hot: ['뜨거운 비다! 다 맞아라!', '하늘까지 태워 버려라!'], firm: ['하늘에서 불이 떨어진다!', '불을 붙여라! 쏘아라!'], mild: ['뜨거운 비가 가오! 피하시오!', '모두 불을 붙여라! 쏘아라!'],
  },
  // 책사
  nakroe: {
    wily: ['맑은 날인데 운이 없구려!', '하늘이 그대를 부르오!'], calm: ['하늘을 보십시오. 늦었습니다.', '구름을 잠시 빌리겠습니다.'], bright: ['우르릉! 귀를 막으십시오!', '하늘이 제 편이랍니다!'], mild: ['하늘이 먼저 노했소!', '머리 위를 보시오!'], firm: ['하늘을 보아라! 늦었다!', '구름이 내 말을 들었구나!'],
  },
  maebok: {
    wily: ['뒤는 안 보셨소?', '이제 나와도 좋다!'], calm: ['뒤를 돌아보십시오.', '이제 일어나라. 때가 됐다.'], bright: ['뒤에도 우리가 있답니다!', '이제 나와도 됩니다!'], mild: ['숨은 이들은 나와라! 지금이다!'], firm: ['일어나라! 뒤를 쳐라!'],
  },
  bongin: {
    wily: ['재주는 잠시 맡아 두겠소!', '오늘은 아무것도 못 쓰오!'], calm: ['그 재주는 봉해 두겠습니다.', '잠시 얌전히 계십시오.'], bright: ['딱 붙었습니다! 못 뗍니다!', '이마에 잘 어울립니다!'],
  },
  yuseong: {
    wily: ['별이 몇 개 떨어질 모양이오!', '우산으로는 못 막소!'], calm: ['별이 떨어질 시간입니다.', '하늘의 셈은 틀리지 않습니다.'], bright: ['별똥별입니다! 소원 비셨습니까?', '반짝이는 것이 떨어집니다!'], mild: ['별이 떨어지오! 피하시오!'], firm: ['별도 내 편이 되어 주는구나!', '하늘이 땅으로 내려온다!'],
  },
  // 모사
  eophwa: {
    wily: ['불씨 하나면 넉넉하오!', '조금 따뜻하게 해 드리리다!'], calm: ['작은 불씨가 크게 번집니다.', '바람이 알맞다. 불을 놓아라.'], mild: ['뜨거우니 물러나시오!', '바람이 좋다! 불을 놓아라!'], firm: ['불씨 하나면 넉넉하다!', '바람이 좋구나. 타올라라!'], bright: ['불입니다! 물러서십시오!'],
  },
  hyeonhok: {
    wily: ['어느 쪽이 진짜일 것 같소?', '길을 잃으셨소? 그럴 것이오.'], calm: ['안개가 짙습니다. 조심하십시오.', '보이는 것을 믿지 마십시오.'], mild: ['안개 속에서 쉬다 가시오!', '서두르면 길을 잃을 것이오!'], firm: ['보이는 것을 믿지 마라!', '누가 적인지 모를 것이다!'], bright: ['저를 한번 찾아보십시오!'],
  },
  yakjeom: {
    wily: ['거기가 비었구려!', '감추어도 다 보이오!'], calm: ['왼쪽이 비었습니다.', '약한 곳은 거기입니다.'], mild: ['거기가 약한 곳이오!', '이제 그대가 보이오!'], firm: ['네 빈틈은 다 보았다!', '거기다. 거기를 쳐라!'],
  },
  yeonhwan: {
    wily: ['사이좋게 묶어 드리리다!', '하나가 넘어지면 다 넘어지오!'], calm: ['쇠사슬은 풀리지 않습니다.', '서로 묶여 계십시오.'], mild: ['이제 함께 묶였소!', '움직일수록 조여드오!'], firm: ['모두 묶어라! 놓치지 마라!', '사슬을 당겨라!'],
  },
  // 문관
  hwasalbi: {
    calm: ['저는 못 쏘아도 이들은 쏩니다!', '모두 쏘아라! 아낄 것 없다!'], mild: ['소나기가 지나갈 것이오!', '활 든 사람은 모두 쏘아라!'], firm: ['하늘을 가려라! 쏘아라!', '저것은 구름이 아니다!'], bright: ['하나, 둘, 셋! 모두 쏘십시오!', '따가운 비가 옵니다!'], hot: ['모조리 퍼부어라!'],
  },
  gomu: {
    calm: ['힘을 내라! 거의 다 왔다!', '너희가 있어 든든하다!'], mild: ['둥둥! 소리에 발을 맞춰라!', '기운 내자! 조금만 더!'], firm: ['더 세게 쳐라! 끝까지 간다!', '들리느냐! 아직 안 지쳤다!'], bright: ['둥둥둥! 힘내십시오!', '다 같이 외칩시다! 이긴다!'], hot: ['더 세게 쳐라! 땅이 울리게!'],
  },
  cheongnang: {
    calm: ['일어나라. 아직 할 수 있다.', '천천히 숨을 쉬어라. 괜찮다.'], mild: ['자, 내 손을 잡고 일어나라!', '아직 누울 때가 아니다!'], firm: ['일어나라! 깃발이 기다린다!', '눈을 떠라! 아직 안 끝났다!'], bright: ['일어나십시오! 함께 갑시다!', '제 손을 잡으십시오!'], hot: ['벌떡 일어나라! 아직이다!'],
  },
  gyeokryu: {
    calm: ['발밑에서 물이 솟습니다.', '둑이 터졌습니다. 비키십시오!'], mild: ['물이 솟소! 높은 데로 가시오!', '땅도 우리를 돕는구려!'], firm: ['물이 온다! 발밑을 보아라!', '모두 쓸려 가거라!'], bright: ['첨벙! 떠내려갑니다!', '큰물입니다! 비키십시오!'], hot: ['물이 터졌다! 다 떠내려가라!'],
  },
  // 가인
  kkotbaram: {
    bright: ['봄바람이 제법 맵습니다!', '꽃잎에도 날이 있답니다!'],
  },
  maehok: {
    bright: ['이쪽이 더 따뜻하답니다.', '이리 오십시오. 어서.'],
  },
  nungil: {
    bright: ['이리 천천히 걸어오십시오.', '잠시만 저를 보십시오.'],
  },
  wolhamu: {
    bright: ['달이 밝으니 한번 추겠습니다.', '이 춤이 끝나면 꽃이 집니다.'],
  },
  // 도사
  bujeok: {
    wily: ['종이라고 얕보지 마시오!', '붙으면 터진다오!'], calm: ['스치기만 해도 터집니다.', '소매 속이 가벼워졌습니다.'],
  },
  bunsin: {
    wily: ['나를 찾아보시오!', '어느 쪽이 나일 것 같소?'], calm: ['저는 거기 없습니다.', '어느 쪽이든 저입니다.'],
  },
  chukji: {
    wily: ['눈 깜빡하셨소?', '땅이 좁아 한 걸음이오!'], calm: ['한 걸음이면 됩니다.', '땅을 조금 접었습니다.'],
  },
  dungap: {
    wily: ['바람을 조금 불렀소!', '모자를 꼭 잡으시오!'], calm: ['바람이 책장을 넘깁니다.', '바람을 따라 떠나십시오.'],
  },
  // 남만
  dokki: {
    hot: ['돌아올 때도 조심해라!', '도끼 간다! 목 움츠려라!'],
  },
  dokmu: {
    hot: ['깊이 마셔 봐라!', '남쪽 안개는 맵다!'],
  },
  bido: {
    hot: ['단도부터 받아라!', '따끔할 거다! 오래갈 거다!'],
  },
  maengsu: {
    hot: ['풀어 줘라! 배고픈 녀석들이다!', '쫓기기 싫으면 달아나라!'],
  },
  // 한 사람만 쓰는 무장기. 다른 장수에게 줄 때 쓰인다
  yongdam: {
    hot: ['막아서지 마라! 못 멈춘다!'], firm: ['한 줄기 빛처럼 지나간다!'],
  },
  baekbo: {
    hot: ['한 줄로 서 주니 고맙구나!'], firm: ['저 끝에 선 자까지 닿는다!'],
  },
  hwaryong: {
    hot: ['불길아, 저 끝까지 달려라!'], firm: ['불의 벽이다. 넘어와 보아라!'],
  },
  cheongryong: {
    hot: ['용이다! 물리기 싫으면 비켜라!'], firm: ['지나간 자리에는 아무도 없다!'],
  },
  cheonha: {
    hot: ['보았느냐! 이것이 으뜸이다!'], firm: ['무릎 꿇을 시간은 주마!'],
  },
  maengho: {
    hot: ['바위다! 깔리기 전에 비켜라!'], firm: ['머리 위를 보아라! 돌이 간다!'],
  },
  hotong: {
    hot: ['누가 감히 앞으로 나오겠느냐!'], firm: ['귀를 막아도 소용없다!'],
  },
  indeok: {
    hot: ['깃발이 여기 있다! 다시 서자!'], firm: ['쓰러진 사람의 손을 잡아라!'],
  },
};

// 말투마다 누구나 하는 말. 새 무장기를 만들고 말을 아직 적지 않았을 때 나온다
export const YELL = {
  hot: ['받아라! 이번엔 제대로다!', '비켜라! 내가 간다!', '어디 한번 막아 봐라!'],
  firm: ['이것으로 끝낸다!', '물러서라!', '똑똑히 보아라!'],
  mild: ['이번에는 내가 가겠소!', '어디 한번 받아 보시오!', '물러서는 것이 좋겠소!'],
  wily: ['이런 수도 있다오!', '놀라기에는 아직 이르오!', '자, 잘 보시오!'],
  calm: ['지금입니다!', '이제 시작하겠습니다.', '비켜 주시면 고맙겠습니다.'],
  bright: ['이번에는 제 차례입니다!', '조심하십시오, 갑니다!', '잘 보아 주십시오!'],
};
