// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 190년 정월의 천하: 성 마흔다섯 곳, 군주 열아홉, 주인 없는 성 열네 곳, 관문 일곱.
// 이 파일은 아무것도 가져오지 않는다(data/world.js가 가져다 쓴다. 서로 가져오면 읽는 차례가 꼬인다).
// 서른 곳은 207년 판과 자리(ll)가 같다. 그래서 한 번 구운 땅을 두 판이 함께 쓸 수 있다. 새로 더한 열다섯 곳은 다른 성과 지도에서 위도 1도(10단위) 넘게 떨어지도록 진짜 자리에서 조금씩 옮겼다.

// ── 군주 ──
// 형식은 data/world.js의 FACTIONS와 같다. 이웃한 군주는 색조뿐 아니라 밝기도 다르게 해서, 색을 가려 보기 어려운 사람도 알아본다.
export const FACTIONS190 = {
  liu: { name: '유비군', lord: 'liubei', play: true, color: '#2f9a4f', dark: '#1a5a2f', light: '#9bd9ab', flag: '劉', motto: '한나라를 다시 일으키자', desc: '성은 하나뿐이지만 관우와 장비가 함께함. 둘레에 힘이 약한 군주가 많음', level: '할 만함' },
  cao: { name: '조조군', lord: 'caocao', play: true, color: '#2f57c9', dark: '#1a327c', light: '#a5b8f3', flag: '曹', motto: '천하를 내 손으로 바로잡겠다', desc: '재산을 털어 군사를 일으킴. 사방이 트인 들판이라 먹잇감도 적도 많음', level: '할 만함' },
  jian: { name: '손견군', lord: 'sunjian', play: true, color: '#c8382a', dark: '#7a1b13', light: '#f1aa9d', flag: '孫', motto: '역적을 베고 낙양으로 가자', desc: '강동의 범이라 불리는 장수가 앞장섬. 둘레에 주인 없는 성이 가장 많음', level: '수월함' },
  dong: { name: '동탁군', lord: 'dongzhuo', color: '#2c2831', dark: '#131116', light: '#9a94a3', flag: '董', ink: '#f0c56a', motto: '천자가 내 손안에 있다', desc: '천자를 끼고 낙양을 차지함. 여포와 서량 기병을 거느린 가장 큰 세력' },
  shao: { name: '원소군', lord: 'yuanshao', color: '#e9bd2f', dark: '#8a6a0e', light: '#f8e39b', flag: '袁', ink: '#2a1f18', motto: '네 대를 이어 온 이름을 보여 주마', desc: '높은 벼슬을 이어 온 집안의 주인. 안량과 문추가 따름' },
  han: { name: '한복군', lord: 'hanfu', color: '#f4a9c4', dark: '#96506d', light: '#fbdce7', flag: '韓', ink: '#2a1f18', motto: '곳간이 넉넉하니 서두르지 말자', desc: '기주의 넉넉한 곳간을 쥐었지만 겁이 많음' },
  gong: { name: '공손찬군', lord: 'gongsunzan', color: '#eef0ea', dark: '#8b9088', light: '#ffffff', flag: '公', ink: '#20262c', motto: '흰 말이 달리면 변방이 조용하다', desc: '흰 말만 타는 기병을 이끌고 북쪽 변방을 지킴' },
  rong: { name: '공융군', lord: 'kongrong', color: '#62b9ea', dark: '#235f85', light: '#bfe3f8', flag: '融', ink: '#1a2a36', motto: '글과 예로 백성을 지키자', desc: '공자의 먼 후손. 황건의 남은 무리에게 시달림' },
  mao: { name: '교모군', lord: 'qiaomao', color: '#5f3512', dark: '#331a05', light: '#c9a27a', flag: '橋', motto: '편지 한 장이 군사를 모은다', desc: '거짓 편지로 군주들을 불러 모은 태수. 병사는 적음' },
  zhou: { name: '공주군', lord: 'kongzhou', color: '#93ab2b', dark: '#4c5a0f', light: '#d5e293', flag: '孔', ink: '#1f240c', motto: '말로 풀지 못할 일은 없다', desc: '이야기는 누구보다 잘하지만 군사는 서툶' },
  yuan: { name: '원술군', lord: 'yuanshu', color: '#7d2a78', dark: '#451242', light: '#d59ad0', flag: '術', motto: '원씨의 이름은 내가 잇는다', desc: '원소와 사이가 나쁜 집안사람. 남양의 넉넉한 들을 쥠' },
  tao: { name: '도겸군', lord: 'taoqian', color: '#ee9468', dark: '#91441e', light: '#fad0ba', flag: '陶', ink: '#2a1f18', motto: '서주의 백성을 편히 쉬게 하자', desc: '늙고 순한 서주의 주인. 땅은 기름지지만 병사가 약함' },
  biao: { name: '유표군', lord: 'liubiao', color: '#1f9098', dark: '#0f5358', light: '#92d2d4', flag: '表', motto: '형주를 고요히 지키자', desc: '형주의 북쪽 세 성을 다스리지만 먼저 나서기를 꺼림' },
  yao: { name: '유요군', lord: 'liuyao', color: '#93dcac', dark: '#2f7a4d', light: '#d3f3de', flag: '揚', ink: '#1d3326', motto: '강을 방패로 삼자', desc: '한나라 황실의 핏줄. 장강에 기대어 버티려 함' },
  bai: { name: '엄백호군', lord: 'yanbaihu', color: '#8a2438', dark: '#4d0f1c', light: '#e2a0ab', flag: '嚴', motto: '법보다 칼이 가깝다', desc: '스스로 동오의 덕왕이라 부르는 산적 두목' },
  lang: { name: '왕랑군', lord: 'wanglang', color: '#2b3f7d', dark: '#141f45', light: '#a3b0dc', flag: '王', motto: '책 속에 길이 있다', desc: '글 읽는 태수. 바닷가 회계를 조용히 다스림' },
  yan: { name: '유언군', lord: 'liuyan', color: '#dc8420', dark: '#87500f', light: '#f2c78d', flag: '益', motto: '길을 끊고 때를 기다리자', desc: '익주로 들어와 홀로 서려 함. 산이 높아 치기 어려움' },
  lu: { name: '장로군', lord: 'zhanglu', color: '#9d66d6', dark: '#5c3489', light: '#d6bdee', flag: '魯', motto: '쌀 다섯 말로 백성을 모으자', desc: '한중 골짜기에서 백성을 가르침' },
  teng: { name: '마등군', lord: 'mateng', color: '#a9b4c0', dark: '#59636e', light: '#dfe5ec', flag: '馬', ink: '#20262c', motto: '서쪽 바람처럼 달려라', desc: '서량의 빠른 기병을 거느림' },
};
// 주인 없는 성의 모습. 깃발에 글자가 없다. 세력 표에는 넣지 않는다(성의 f는 null이다. data/world.js의 lookOf(f)가 이것을 돌려준다)
export const NOBODY = { name: '주인 없는 성', lord: null, color: '#7c7463', dark: '#453f33', light: '#c4bcaa', flag: '', none: true, desc: '성 사람들끼리 지키는 성. 먼저 쳐들어오지 않음' };

// 시작할 때 서로 치지 않는 사이. 왼쪽이 먼저 치면 깨진다
export const TIES190 = [{ a: 'liu', b: 'gong', why: '어린 시절 노식에게 함께 글을 배운 벗' }];

// 첫 친밀도(0~100). 여기 없는 짝은 50이다. 동탁을 치려고 일어선 군주끼리는 따로 적지 않으면 52
const ROSE = ['liu', 'cao', 'jian', 'shao', 'han', 'gong', 'rong', 'mao', 'zhou', 'yuan', 'tao', 'teng'];
const BOND = {
  dong: { cao: 5, shao: 5, jian: 8, mao: 8, yuan: 12, rong: 12, liu: 15, gong: 15, tao: 15, teng: 15, zhou: 18, han: 20 },
  liu: { gong: 80, rong: 58, tao: 58 }, cao: { shao: 60, tao: 45, yuan: 45, jian: 55 }, shao: { yuan: 30, han: 45, gong: 45 }, yuan: { jian: 60, liu: 45 }, han: { gong: 45 }, tao: { gong: 56 },
  jian: { biao: 15 }, yan: { lu: 62, biao: 40 }, bai: { yao: 38, lang: 45 }, yao: { lang: 55 },
};
export const bond190 = (a, b) => (a === b ? 100 : BOND[a]?.[b] ?? BOND[b]?.[a] ?? (ROSE.includes(a) && ROSE.includes(b) ? 52 : 50));

// ── 성 ──
// 형식은 207년 판과 같고 pop(사는 사람)이 더 있다: 10만 아래 작은 성, 30만 아래 중간 성, 그 위 큰 성(big). f가 null이면 주인 없는 성이고, 그때 troops는 성을 지키는 사람(장수 없는 병사)이다
export const CASTLES190 = [
  { id: 'bukpyeong', name: '북평', han: '北平', f: 'gong', big: false, gold: 340, troops: 300, farm: 40, wall: 50, pop: 80000, ll: [117, 39.7], desc: '북쪽 초원을 마주 보는 성' },
  { id: 'jinyang', name: '진양', han: '晉陽', f: 'dong', big: false, gold: 160, troops: 200, farm: 36, wall: 58, pop: 95000, ll: [112.5, 37.8], desc: '산으로 둘러싸인 병주의 요새' },
  { id: 'nampi', name: '남피', han: '南皮', f: 'shao', big: false, gold: 420, troops: 380, farm: 52, wall: 54, pop: 190000, ll: [116.8, 38.3], desc: '너른 하북 들판에 선 발해의 성' },
  { id: 'pyeongwon', name: '평원', han: '平原', f: 'liu', big: false, gold: 700, troops: 520, farm: 50, wall: 46, pop: 160000, ll: [116.5, 37.05], desc: '이름 그대로 사방이 들판인 성' },
  { id: 'eop', name: '업성', han: '鄴', f: 'han', big: true, gold: 900, troops: 270, farm: 72, wall: 64, pop: 420000, ll: [114.6, 36.4], desc: '하북에서 가장 넉넉한 성' },
  { id: 'bukhae', name: '북해', han: '北海', f: 'rong', big: false, gold: 260, troops: 200, farm: 44, wall: 48, pop: 170000, ll: [118.9, 36.6], desc: '바닷바람이 부는 청주의 성' },
  { id: 'sangdang', name: '상당', han: '上黨', f: null, big: false, gold: 60, troops: 80, farm: 34, wall: 58, pop: 70000, ll: [113.1, 36.2], desc: '태항산 등마루의 요새' },
  { id: 'bokyang', name: '복양', han: '濮陽', f: 'mao', big: false, gold: 240, troops: 220, farm: 44, wall: 48, pop: 140000, ll: [115.5, 35.7], desc: '황하 나루를 지키는 동군의 성' },
  { id: 'jinryu', name: '진류', han: '陳留', f: 'cao', big: false, gold: 700, troops: 520, farm: 54, wall: 46, pop: 210000, ll: [115.05, 34.7], desc: '중원 한복판 들판의 성' },
  { id: 'nakyang', name: '낙양', han: '洛陽', f: 'dong', big: true, gold: 500, troops: 360, farm: 60, wall: 66, pop: 620000, ll: [112.3, 34.75], desc: '천자가 머무는 한나라의 도읍' },
  { id: 'heochang', name: '허창', han: '許昌', f: 'zhou', big: false, gold: 240, troops: 230, farm: 50, wall: 50, pop: 220000, ll: [114.1, 34.05], desc: '영천의 기름진 들판에 선 성' },
  { id: 'jangan', name: '장안', han: '長安', f: 'dong', big: true, gold: 360, troops: 280, farm: 52, wall: 68, pop: 480000, ll: [108.9, 34.25], desc: '옛 서쪽 도읍' },
  { id: 'wan', name: '완성', han: '宛', f: 'yuan', big: true, gold: 460, troops: 320, farm: 58, wall: 54, pop: 330000, ll: [112.3, 33.45], desc: '남양의 너른 들을 지키는 성' },
  { id: 'sinya', name: '신야', han: '新野', f: 'yuan', big: false, gold: 140, troops: 150, farm: 40, wall: 44, pop: 60000, ll: [112.9, 32.65], desc: '형주의 문턱에 선 작은 성' },
  { id: 'yeonam', name: '여남', han: '汝南', f: null, big: false, gold: 60, troops: 90, farm: 52, wall: 44, pop: 240000, ll: [114.7, 33], desc: '원씨 집안의 고향 고을' },
  { id: 'sopae', name: '소패', han: '小沛', f: 'tao', big: false, gold: 160, troops: 160, farm: 38, wall: 42, pop: 90000, ll: [116.8, 34.8], desc: '사수 물가의 작은 성' },
  { id: 'habi', name: '하비', han: '下邳', f: 'tao', big: false, gold: 420, troops: 230, farm: 56, wall: 52, pop: 240000, ll: [118, 34.2], desc: '강물이 감싸고 흐르는 성' },
  { id: 'suchun', name: '수춘', han: '壽春', f: null, big: false, gold: 60, troops: 90, farm: 46, wall: 50, pop: 200000, ll: [116.4, 32.8], desc: '회수 남쪽의 이름난 고을' },
  { id: 'hapbi', name: '합비', han: '合肥', f: null, big: false, gold: 40, troops: 60, farm: 34, wall: 46, pop: 50000, ll: [117.2, 31.95], desc: '강과 호수 사이에 놓인 작은 성' },
  { id: 'yeogang', name: '여강', han: '廬江', f: 'yao', big: false, gold: 140, troops: 130, farm: 40, wall: 44, pop: 110000, ll: [116.8, 30.85], desc: '장강 북쪽 기슭의 성' },
  { id: 'geoneop', name: '건업', han: '建業', f: 'yao', big: false, gold: 320, troops: 220, farm: 48, wall: 52, pop: 150000, ll: [118.8, 32.05], desc: '장강을 해자로 두른 강동의 문' },
  { id: 'ogun', name: '오군', han: '吳', f: 'bai', big: false, gold: 240, troops: 210, farm: 48, wall: 46, pop: 180000, ll: [120.5, 31.1], desc: '비단과 쌀이 넉넉한 고을' },
  { id: 'hoegye', name: '회계', han: '會稽', f: 'lang', big: false, gold: 260, troops: 200, farm: 44, wall: 48, pop: 140000, ll: [120.7, 29.7], desc: '바다를 바라보는 남쪽 성' },
  { id: 'geonan', name: '건안', han: '建安', f: null, big: false, gold: 30, troops: 40, farm: 24, wall: 36, pop: 30000, ll: [118.3, 27], desc: '첩첩산중의 외진 고을' },
  { id: 'yejang', name: '예장', han: '豫章', f: null, big: false, gold: 60, troops: 70, farm: 46, wall: 44, pop: 150000, ll: [115.8, 28.5], desc: '파양호 남쪽의 넉넉한 고을' },
  { id: 'sisang', name: '시상', han: '柴桑', f: null, big: false, gold: 50, troops: 60, farm: 36, wall: 46, pop: 60000, ll: [116.1, 29.6], desc: '큰 호수를 낀 수군의 땅' },
  { id: 'gangha', name: '강하', han: '江夏', f: 'biao', big: false, gold: 240, troops: 210, farm: 46, wall: 54, pop: 120000, ll: [114.4, 30.6], desc: '강물이 만나는 수군의 성' },
  { id: 'yangyang', name: '양양', han: '襄陽', f: 'biao', big: true, gold: 420, troops: 330, farm: 64, wall: 66, pop: 360000, ll: [111.8, 31.9], desc: '한수가 해자처럼 두른 형주의 심장' },
  { id: 'gangneung', name: '강릉', han: '江陵', f: 'biao', big: false, gold: 260, troops: 190, farm: 58, wall: 54, pop: 220000, ll: [112.1, 30.35], desc: '큰 강을 낀 형주의 길목' },
  { id: 'jangsa', name: '장사', han: '長沙', f: 'jian', big: false, gold: 650, troops: 480, farm: 54, wall: 46, pop: 180000, ll: [113, 28.2], desc: '상강이 흐르는 기름진 고을' },
  { id: 'muryeong', name: '무릉', han: '武陵', f: null, big: false, gold: 50, troops: 60, farm: 40, wall: 42, pop: 70000, ll: [111.2, 28.85], desc: '복숭아꽃 물길이 숨은 고을' },
  { id: 'yeongneung', name: '영릉', han: '零陵', f: null, big: false, gold: 50, troops: 60, farm: 42, wall: 40, pop: 110000, ll: [111.6, 26.4], desc: '상강이 시작되는 남쪽 고을' },
  { id: 'gyeyang', name: '계양', han: '桂陽', f: null, big: false, gold: 50, troops: 50, farm: 38, wall: 40, pop: 80000, ll: [112.9, 25.9], desc: '남쪽 고개 아래의 작은 성' },
  { id: 'sangyong', name: '상용', han: '上庸', f: null, big: false, gold: 40, troops: 50, farm: 28, wall: 52, pop: 40000, ll: [109.9, 32.45], desc: '한수 상류의 산골 성' },
  { id: 'yeongan', name: '영안', han: '永安', f: null, big: false, gold: 40, troops: 60, farm: 34, wall: 58, pop: 40000, ll: [109.6, 31], desc: '삼협 어귀의 벼랑 위 성' },
  { id: 'gangju', name: '강주', han: '江州', f: 'yan', big: false, gold: 220, troops: 190, farm: 50, wall: 54, pop: 170000, ll: [106.6, 29.55], desc: '두 강이 만나는 파촉의 나루' },
  { id: 'seongdo', name: '성도', han: '成都', f: 'yan', big: true, gold: 460, troops: 300, farm: 70, wall: 60, pop: 410000, ll: [104.1, 30.7], desc: '산으로 둘러싸인 기름진 들판' },
  { id: 'jadong', name: '자동', han: '梓潼', f: 'yan', big: false, gold: 200, troops: 190, farm: 46, wall: 56, pop: 90000, ll: [105.3, 31.9], desc: '검각으로 이어지는 산골 성' },
  { id: 'geonnyeong', name: '건녕', han: '建寧', f: null, big: false, gold: 40, troops: 50, farm: 36, wall: 38, pop: 50000, ll: [103.6, 25.9], desc: '남쪽 밀림으로 가는 고을' },
  { id: 'unnam', name: '운남', han: '雲南', f: null, big: false, gold: 40, troops: 50, farm: 28, wall: 36, pop: 40000, ll: [101.5, 25.5], desc: '밀림 너머 남쪽 끝의 고을' },
  { id: 'hanjung', name: '한중', han: '漢中', f: 'lu', big: false, gold: 420, troops: 340, farm: 54, wall: 64, pop: 150000, ll: [107, 33.05], desc: '파촉과 중원을 잇는 산골 요새' },
  { id: 'cheonsu', name: '천수', han: '天水', f: 'dong', big: false, gold: 160, troops: 190, farm: 42, wall: 52, pop: 70000, ll: [105.8, 34.6], desc: '기산 아래 서량의 관문' },
  { id: 'anjeong', name: '안정', han: '安定', f: 'dong', big: false, gold: 160, troops: 200, farm: 36, wall: 48, pop: 45000, ll: [107.3, 35.8], desc: '황토 언덕 위의 성' },
  { id: 'geumseong', name: '금성', han: '金城', f: 'teng', big: false, gold: 180, troops: 190, farm: 34, wall: 48, pop: 40000, ll: [103.7, 36.1], desc: '황하 상류를 낀 서쪽 변방의 성' },
  { id: 'muwi', name: '무위', han: '武威', f: 'teng', big: false, gold: 260, troops: 260, farm: 40, wall: 48, pop: 50000, ll: [102.9, 37.7], desc: '말이 잘 자라는 서쪽 초원' },
];

// ── 길 ──
// 형식은 207년 판과 같다. gate가 있으면 그 관문을 지나는 길이다(관문 규칙이 없을 때는 그냥 한 길로 쓰면 되고, 있으면 withGates가 두 토막으로 나눈다)
export const ROADS190 = [
  { a: 'bukpyeong', b: 'nampi', days: 18, zones: ['plain', 'plain', 'ford', 'plain', 'plain'], name: '역수 물가' },
  { a: 'bukpyeong', b: 'jinyang', days: 40, zones: ['plain', 'hill:b', 'plain', 'forest', 'plain'], name: '안문 산길', gate: 'anmun' },
  { a: 'nampi', b: 'pyeongwon', days: 14, zones: ['plain', 'plain', 'bridge', 'plain', 'plain'], name: '반하 다리' },
  { a: 'nampi', b: 'bukhae', days: 26, zones: ['plain', 'plain', 'ford', 'forest', 'plain'], name: '발해 바닷길' },
  { a: 'nampi', b: 'eop', days: 28, zones: ['plain', 'plain', 'bridge', 'plain', 'plain'], name: '계교 다리' },
  { a: 'pyeongwon', b: 'eop', days: 18, zones: ['plain', 'forest', 'plain', 'plain', 'plain'], name: '청하 들길' },
  { a: 'pyeongwon', b: 'bukhae', days: 24, zones: ['plain', 'plain', 'ford', 'plain', 'plain'], name: '제수 물가' },
  { a: 'pyeongwon', b: 'bokyang', days: 18, zones: ['plain', 'plain', 'ford', 'forest', 'plain'], name: '창정 나루' },
  { a: 'jinyang', b: 'sangdang', days: 20, zones: ['plain', 'forest', 'plain', 'hill:b', 'plain'], name: '병주 고갯길' },
  { a: 'jinyang', b: 'anjeong', days: 40, zones: ['plain', 'hill:a', 'ford', 'plain', 'plain'], name: '서하 길' },
  { a: 'sangdang', b: 'eop', days: 16, zones: ['plain', 'hill:a', 'forest', 'plain', 'plain'], name: '태항 산길' },
  { a: 'sangdang', b: 'nakyang', days: 20, zones: ['plain', 'hill:a', 'plain', 'ford', 'plain'], name: '맹진 나루' },
  { a: 'eop', b: 'bokyang', days: 14, zones: ['plain', 'plain', 'ford', 'plain', 'plain'], name: '백마 나루' },
  { a: 'bokyang', b: 'jinryu', days: 13, zones: ['plain', 'plain', 'plain', 'forest', 'plain'], name: '산조 들길' },
  { a: 'jinryu', b: 'nakyang', days: 26, zones: ['plain', 'plain', 'ford', 'hill:b', 'plain'], name: '호로관 길', gate: 'horo' },
  { a: 'jinryu', b: 'heochang', days: 14, zones: ['plain', 'plain', 'ford', 'plain', 'plain'], name: '관도 들길' },
  { a: 'jinryu', b: 'sopae', days: 18, zones: ['plain', 'plain', 'forest', 'plain', 'plain'], name: '정도 숲길' },
  { a: 'sopae', b: 'habi', days: 14, zones: ['plain', 'plain', 'ford', 'plain', 'plain'], name: '사수 물가' },
  { a: 'bukhae', b: 'habi', days: 30, zones: ['plain', 'forest', 'hill:a', 'plain', 'plain'], name: '태산 고갯길' },
  { a: 'heochang', b: 'nakyang', days: 22, zones: ['plain', 'forest', 'plain', 'hill:b', 'plain'], name: '형양 고갯길', gate: 'horo' },
  { a: 'heochang', b: 'wan', days: 20, zones: ['plain', 'plain', 'forest', 'plain', 'plain'], name: '박망파 숲길' },
  { a: 'heochang', b: 'yeonam', days: 14, zones: ['plain', 'plain', 'ford', 'plain', 'plain'], name: '영수 물가' },
  { a: 'nakyang', b: 'jangan', days: 35, zones: ['plain', 'plain', 'hill:b', 'plain', 'plain'], name: '동관 길', gate: 'donggwan' },
  { a: 'nakyang', b: 'wan', days: 20, zones: ['plain', 'hill:a', 'plain', 'forest', 'plain'], name: '노양 고갯길' },
  { a: 'wan', b: 'jangan', days: 40, zones: ['plain', 'forest', 'hill:b', 'plain', 'plain'], name: '무관 산길', gate: 'mugwan' },
  { a: 'wan', b: 'sinya', days: 12, zones: ['plain', 'plain', 'ford', 'plain', 'plain'], name: '육수 물가' },
  { a: 'yeonam', b: 'sinya', days: 18, zones: ['plain', 'forest', 'hill:a', 'plain', 'plain'], name: '동백산 고갯길' },
  { a: 'yeonam', b: 'suchun', days: 17, zones: ['plain', 'forest', 'plain', 'plain', 'plain'], name: '여남 들길' },
  { a: 'suchun', b: 'habi', days: 22, zones: ['plain', 'plain', 'bridge', 'plain', 'plain'], name: '회수 다리' },
  { a: 'suchun', b: 'hapbi', days: 12, zones: ['plain', 'plain', 'ford', 'plain', 'plain'], name: '비수 물가' },
  { a: 'habi', b: 'geoneop', days: 35, zones: ['plain', 'plain', 'ford', 'plain', 'plain'], name: '광릉 나루' },
  { a: 'hapbi', b: 'geoneop', days: 20, zones: ['plain', 'plain', 'bridge', 'forest', 'plain'], name: '소요진 다리' },
  { a: 'hapbi', b: 'yeogang', days: 14, zones: ['plain', 'plain', 'forest', 'hill:b', 'plain'], name: '석정 숲길' },
  { a: 'yeogang', b: 'geoneop', days: 26, zones: ['plain', 'forest', 'plain', 'ford', 'plain'], name: '우저 나루' },
  { a: 'yeogang', b: 'sisang', days: 16, zones: ['plain', 'hill:a', 'forest', 'plain', 'plain'], name: '환성 산길' },
  { a: 'geoneop', b: 'ogun', days: 15, zones: ['plain', 'plain', 'bridge', 'plain', 'plain'], name: '곡아 다리' },
  { a: 'ogun', b: 'hoegye', days: 15, zones: ['plain', 'plain', 'ford', 'plain', 'plain'], name: '전당 나루' },
  { a: 'hoegye', b: 'geonan', days: 36, zones: ['plain', 'hill:b', 'plain', 'forest', 'plain'], name: '월산 산길' },
  { a: 'geonan', b: 'yejang', days: 30, zones: ['plain', 'forest', 'hill:a', 'plain', 'plain'], name: '무이산 고갯길' },
  { a: 'sisang', b: 'yejang', days: 13, zones: ['plain', 'plain', 'ford', 'plain', 'plain'], name: '파양 호숫길' },
  { a: 'jangsa', b: 'yejang', days: 26, zones: ['plain', 'hill:a', 'plain', 'forest', 'plain'], name: '예장 산길' },
  { a: 'gangha', b: 'sisang', days: 20, zones: ['plain', 'plain', 'ford', 'plain', 'plain'], name: '하구 물길' },
  { a: 'gangha', b: 'jangsa', days: 25, zones: ['plain', 'forest', 'plain', 'ford', 'plain'], name: '파구 호숫길' },
  { a: 'sinya', b: 'yangyang', days: 12, zones: ['plain', 'plain', 'bridge', 'plain', 'plain'], name: '번성 다리' },
  { a: 'sinya', b: 'gangha', days: 30, zones: ['plain', 'forest', 'plain', 'plain', 'plain'], name: '수현 들길' },
  { a: 'yangyang', b: 'gangneung', days: 20, zones: ['plain', 'plain', 'bridge', 'plain', 'plain'], name: '장판 길' },
  { a: 'yangyang', b: 'gangha', days: 25, zones: ['plain', 'ford', 'plain', 'forest', 'plain'], name: '한수 물길' },
  { a: 'yangyang', b: 'sangyong', days: 20, zones: ['plain', 'forest', 'plain', 'hill:b', 'plain'], name: '방릉 산길' },
  { a: 'sangyong', b: 'hanjung', days: 28, zones: ['plain', 'forest', 'hill:b', 'forest', 'plain'], name: '상용 산길' },
  { a: 'gangneung', b: 'yeongan', days: 30, zones: ['plain', 'forest', 'forest', 'hill:b', 'plain'], name: '이릉 숲길' },
  { a: 'gangneung', b: 'muryeong', days: 15, zones: ['plain', 'plain', 'ford', 'plain', 'plain'], name: '공안 나루' },
  { a: 'gangneung', b: 'gangha', days: 25, zones: ['plain', 'plain', 'ford', 'forest', 'plain'], name: '적벽 물길' },
  { a: 'muryeong', b: 'jangsa', days: 15, zones: ['plain', 'plain', 'forest', 'plain', 'plain'], name: '도원 숲길' },
  { a: 'jangsa', b: 'yeongneung', days: 22, zones: ['plain', 'plain', 'ford', 'plain', 'plain'], name: '상강 물길' },
  { a: 'jangsa', b: 'gyeyang', days: 20, zones: ['plain', 'plain', 'hill:b', 'plain', 'plain'], name: '형산 길' },
  { a: 'yeongneung', b: 'gyeyang', days: 14, zones: ['plain', 'hill:b', 'forest', 'plain', 'plain'], name: '남령 고갯길' },
  { a: 'yeongan', b: 'gangju', days: 25, zones: ['plain', 'hill:a', 'ford', 'plain', 'plain'], name: '삼협 물길' },
  { a: 'gangju', b: 'seongdo', days: 25, zones: ['plain', 'plain', 'forest', 'plain', 'plain'], name: '파군 숲길' },
  { a: 'gangju', b: 'jadong', days: 25, zones: ['plain', 'hill:b', 'plain', 'plain', 'plain'], name: '가릉강 길' },
  { a: 'seongdo', b: 'jadong', days: 15, zones: ['plain', 'plain', 'forest', 'hill:b', 'plain'], name: '낙봉파 고갯길' },
  { a: 'seongdo', b: 'geonnyeong', days: 40, zones: ['plain', 'forest', 'ford', 'forest', 'plain'], name: '노수 밀림길' },
  { a: 'gangju', b: 'geonnyeong', days: 40, zones: ['plain', 'hill:b', 'forest', 'plain', 'plain'], name: '남중 산길' },
  { a: 'geonnyeong', b: 'unnam', days: 20, zones: ['plain', 'forest', 'plain', 'forest', 'plain'], name: '남만 밀림길' },
  { a: 'seongdo', b: 'unnam', days: 45, zones: ['plain', 'hill:b', 'forest', 'ford', 'plain'], name: '월수 벼랑길' },
  { a: 'jadong', b: 'hanjung', days: 25, zones: ['plain', 'plain', 'hill:a', 'forest', 'plain'], name: '검각 벼랑길', gate: 'geomgak' },
  { a: 'hanjung', b: 'jangan', days: 35, zones: ['plain', 'hill:a', 'forest', 'plain', 'plain'], name: '진령 고갯길', gate: 'sangwan' },
  { a: 'hanjung', b: 'cheonsu', days: 30, zones: ['plain', 'plain', 'hill:b', 'plain', 'plain'], name: '기산 길', gate: 'yangpyeong' },
  { a: 'cheonsu', b: 'jangan', days: 30, zones: ['plain', 'plain', 'hill:a', 'plain', 'plain'], name: '가정 고갯길' },
  { a: 'cheonsu', b: 'anjeong', days: 15, zones: ['plain', 'hill:b', 'plain', 'plain', 'plain'], name: '농산 길' },
  { a: 'anjeong', b: 'jangan', days: 25, zones: ['plain', 'plain', 'plain', 'hill:a', 'plain'], name: '경수 들길' },
  { a: 'anjeong', b: 'muwi', days: 35, zones: ['plain', 'plain', 'ford', 'plain', 'plain'], name: '황하 나루' },
  { a: 'cheonsu', b: 'geumseong', days: 24, zones: ['plain', 'plain', 'hill:a', 'plain', 'plain'], name: '농서 길' },
  { a: 'geumseong', b: 'muwi', days: 18, zones: ['plain', 'plain', 'plain', 'hill:b', 'plain'], name: '서량 초원길' },
];

// ── 관문 ──
// 길 위의 자리. 사람도 돈도 없고, 천하통일을 셀 때 넣지 않는다. f는 처음에 지키는 세력(null이면 빈 관문이라 먼저 온 쪽이 들어선다).
// arms: 성마다 관문까지의 길. zones는 성에서 관문으로 갈 때 만나는 다섯 구역이고, 두 토막의 days를 더하면 그 길의 days와 같다
export const GATES190 = [
  { id: 'horo', name: '호로관', han: '虎牢關', f: 'dong', wall: 78, ll: [113.3, 34.85], desc: '낙양으로 들어가는 동쪽 문', arms: {
    nakyang: { days: 10, zones: ['plain', 'plain', 'forest', 'hill:b', 'plain'], name: '낙수 들길' }, jinryu: { days: 16, zones: ['plain', 'plain', 'ford', 'hill:b', 'plain'], name: '변수 들길' }, heochang: { days: 12, zones: ['plain', 'forest', 'plain', 'hill:b', 'plain'], name: '형양 고갯길' } } },
  { id: 'donggwan', name: '동관', han: '潼關', f: 'dong', wall: 84, ll: [110.3, 34.55], desc: '황하가 꺾이는 자리의 좁은 문', arms: {
    nakyang: { days: 20, zones: ['plain', 'forest', 'plain', 'hill:b', 'plain'], name: '함곡 골짜기' }, jangan: { days: 15, zones: ['plain', 'plain', 'ford', 'hill:b', 'plain'], name: '위수 들길' } } },
  { id: 'mugwan', name: '무관', han: '武關', f: 'dong', wall: 70, ll: [110.75, 33.6], desc: '남양에서 장안으로 넘어가는 산속의 문', arms: {
    wan: { days: 19, zones: ['plain', 'forest', 'plain', 'hill:b', 'plain'], name: '단수 골짜기' }, jangan: { days: 21, zones: ['plain', 'plain', 'forest', 'hill:b', 'plain'], name: '남전 산길' } } },
  { id: 'geomgak', name: '검각', han: '劍閣', f: 'yan', wall: 88, ll: [105.95, 32.5], desc: '칼처럼 솟은 벼랑 사이의 문', arms: {
    jadong: { days: 11, zones: ['plain', 'plain', 'forest', 'hill:b', 'plain'], name: '검문 벼랑길' }, hanjung: { days: 14, zones: ['plain', 'forest', 'plain', 'hill:b', 'plain'], name: '금우 벼랑길' } } },
  { id: 'yangpyeong', name: '양평관', han: '陽平關', f: 'lu', wall: 76, ll: [106.2, 33.6], desc: '한중의 서쪽을 막아선 문', arms: {
    hanjung: { days: 12, zones: ['plain', 'plain', 'ford', 'hill:b', 'plain'], name: '면수 물가' }, cheonsu: { days: 18, zones: ['plain', 'hill:a', 'plain', 'hill:b', 'plain'], name: '기산 길' } } },
  { id: 'sangwan', name: '산관', han: '散關', f: null, wall: 66, ll: [107.75, 33.85], desc: '진령의 험한 고개를 지키는 문', arms: {
    hanjung: { days: 18, zones: ['plain', 'forest', 'plain', 'hill:b', 'plain'], name: '포사 골짜기' }, jangan: { days: 17, zones: ['plain', 'plain', 'forest', 'hill:b', 'plain'], name: '진창 길' } } },
  { id: 'anmun', name: '안문관', han: '雁門關', f: null, wall: 68, ll: [113.6, 38.9], desc: '기러기도 쉬어 넘는 북쪽 고개의 문', arms: {
    jinyang: { days: 15, zones: ['plain', 'plain', 'forest', 'hill:b', 'plain'], name: '안문 산길' }, bukpyeong: { days: 25, zones: ['plain', 'plain', 'ford', 'hill:b', 'plain'], name: '대군 들길' } } },
];
// 관문까지 넣은 성과 길. 관문은 gate: true인 성처럼 생겼고, 관문을 지나던 길은 성에서 관문까지의 토막들로 바뀐다
export function withGates(castles = CASTLES190, roads = ROADS190, gates = GATES190) {
  const used = new Set(roads.map(r => r.gate).filter(Boolean)), G = gates.filter(g => used.has(g.id));
  return {
    castles: [...castles, ...G.map(({ arms, ...g }) => ({ ...g, gate: true, big: false, gold: 0, troops: 0, farm: 0, pop: 0 }))],
    roads: [...roads.filter(r => !r.gate), ...G.flatMap(g => Object.entries(g.arms).map(([a, r]) => ({ a, b: g.id, ...r })))],
  };
}

export const YEAR190 = 190;
