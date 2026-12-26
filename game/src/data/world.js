// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 천하의 성과 길, 세력, 보물.
// 천하는 셋이다: 넓은 천하 'wide'(성 30곳, 세력 7곳, 207년 시작), 190년 판 'y190'(성 45곳, 세력 19곳. 자료는 world190.js), 예전 저장이 이어지는 작은 천하 'small'(성 열 곳, 208년 시작). useWorld가 하나를 고른다.
// play: 우리가 고를 수 있는 군주. ink: 깃발 글씨 색(없으면 밝은 색)
import { FACTIONS190, YEAR190, TIES190, NOBODY, withGates } from './world190.js';
const FACTIONS207 = {
  liu: { name: '유비군', lord: 'liubei', play: true, color: '#2f9a4f', dark: '#1a5a2f', light: '#9bd9ab', flag: '劉', motto: '한나라를 다시 일으키자', desc: '성은 하나뿐이지만 장수가 누구보다 뛰어남. 와룡이라 불리는 선비의 소문이 도는 땅', level: '보통' },
  cao: { name: '조조군', lord: 'caocao', play: true, color: '#2f57c9', dark: '#1a327c', light: '#a5b8f3', flag: '曹', motto: '천하를 내 손으로 바로잡겠다', desc: '성과 병사가 가장 많음. 대신 사방에서 적을 맞음', level: '보통' },
  sun: { name: '손권군', lord: 'sunquan', play: true, color: '#c8382a', dark: '#7a1b13', light: '#f1aa9d', flag: '孫', motto: '강동을 지키고 중원으로 나아가자', desc: '강을 낀 땅이라 지키기 좋음. 불을 쓰는 책사가 많음', level: '쉬움' },
  biao: { name: '유표군', lord: 'liubiao', color: '#1f9098', dark: '#0f5358', light: '#92d2d4', flag: '表', motto: '형주를 고요히 지키자', desc: '형주의 여섯 성을 다스리지만 먼저 나서기를 꺼림' },
  zhang: { name: '유장군', lord: 'liuzhang', color: '#dc8420', dark: '#87500f', light: '#f2c78d', flag: '璋', motto: '험한 산이 우리를 지킨다', desc: '산으로 둘러싸인 익주의 주인' },
  lu: { name: '장로군', lord: 'zhanglu', color: '#8b53c6', dark: '#532e7d', light: '#cbb0e2', flag: '魯', motto: '쌀 다섯 말로 백성을 모으자', desc: '한중 골짜기에서 백성을 가르침' },
  teng: { name: '마등군', lord: 'mateng', color: '#a9b4c0', dark: '#59636e', light: '#dfe5ec', flag: '馬', ink: '#20262c', motto: '서쪽 바람처럼 달려라', desc: '서량의 빠른 기병을 거느림' },
};
// 지금 천하의 세력(useWorld가 바꾼다). 주인 없는 성은 f가 null이고, 화면은 lookOf(f)로 이름과 색을 얻는다
export let FACTIONS = FACTIONS207;
export const lookOf = f => FACTIONS[f] || NOBODY;
// 시작할 때 서로 치지 않는 사이. 왼쪽이 먼저 치면 깨진다.
const TIES207 = [{ a: 'liu', b: 'biao', why: '유표가 갈 곳 없는 유비를 손님으로 받아 줌' }];
export let TIES = TIES207;
// 성이 아닌 특별한 자리
// 자치 지침(world/policy.js): 고루 형편대로, 개발 농사와 성벽부터, 징병 병사와 훈련부터, 수색 숨은 장수와 보물부터
export const POLICY = { even: '고루', farm: '개발', men: '징병', find: '수색' };
export const PLACES = [{ id: 'yungjung', name: '융중', han: '隆中', near: 'yangyang', from: ['sinya', 'yangyang'], ll: [110.9, 32.45], who: 'zhugeliang' }];
// 지도의 범위(동경, 북위). pos는 이 범위를 0~1로 옮긴 자리다(왼쪽 위가 0,0).
export const BOUNDS = { w: 100.6, e: 122.8, n: 41.3, s: 24.4 };
export const posOf = ([lon, lat]) => [+((lon - BOUNDS.w) / (BOUNDS.e - BOUNDS.w)).toFixed(4), +((BOUNDS.n - lat) / (BOUNDS.n - BOUNDS.s)).toFixed(4)];

// pop 처음에 사는 사람. 성의 크기(작은 성, 중간 성, 큰 성)와 벌이가 여기서 나온다(world/folk.js). big은 옛 저장을 고칠 때만 본다
const WIDE_CASTLES = [
  { id: 'bukpyeong', name: '북평', han: '北平', f: 'cao', pop: 90000, big: false, gold: 70, troops: 130, farm: 29, wall: 50, ll: [117, 39.7], desc: '북쪽 초원을 마주 보는 성' },
  { id: 'jinyang', name: '진양', han: '晉陽', f: 'cao', pop: 120000, big: false, gold: 70, troops: 120, farm: 31, wall: 58, ll: [112.5, 37.8], desc: '산으로 둘러싸인 병주의 요새' },
  { id: 'eop', name: '업성', han: '鄴', f: 'cao', pop: 460000, big: true, gold: 120, troops: 240, farm: 47, wall: 64, ll: [114.6, 36.4], desc: '하북에서 가장 넉넉한 도읍' },
  { id: 'bukhae', name: '북해', han: '北海', f: 'cao', pop: 180000, big: false, gold: 80, troops: 120, farm: 36, wall: 48, ll: [118.9, 36.6], desc: '바닷바람이 부는 청주의 성' },
  { id: 'nakyang', name: '낙양', han: '洛陽', f: 'cao', pop: 330000, big: true, gold: 100, troops: 240, farm: 40, wall: 62, ll: [112.3, 34.75], desc: '불탔다가 다시 일어선 옛 도읍' },
  { id: 'heochang', name: '허창', han: '許昌', f: 'cao', pop: 420000, big: true, gold: 130, troops: 340, farm: 48, wall: 64, ll: [114.1, 34.05], desc: '천자가 머무는 들판의 도읍' },
  { id: 'jangan', name: '장안', han: '長安', f: 'cao', pop: 310000, big: true, gold: 100, troops: 140, farm: 39, wall: 66, ll: [108.9, 34.25], desc: '옛 서쪽 도읍' },
  { id: 'wan', name: '완성', han: '宛', f: 'cao', pop: 250000, big: false, gold: 80, troops: 240, farm: 35, wall: 52, ll: [112.3, 33.45], desc: '남양의 너른 들을 지키는 성' },
  { id: 'habi', name: '하비', han: '下邳', f: 'cao', pop: 240000, big: false, gold: 110, troops: 160, farm: 34, wall: 52, ll: [118, 34.2], desc: '강물이 감싸고 흐르는 성' },
  { id: 'hapbi', name: '합비', han: '合肥', f: 'cao', pop: 110000, big: false, gold: 110, troops: 240, farm: 34, wall: 58, ll: [117.2, 31.95], desc: '강동을 내려다보는 물가의 요새' },
  { id: 'sinya', name: '신야', han: '新野', f: 'liu', pop: 150000, big: false, gold: 750, troops: 600, farm: 52, wall: 46, ll: [112.9, 32.65], desc: '형주의 문턱을 지키는 성' },
  { id: 'yangyang', name: '양양', han: '襄陽', f: 'biao', pop: 380000, big: true, gold: 500, troops: 400, farm: 66, wall: 68, ll: [111.8, 31.9], desc: '한수가 해자처럼 두른 형주의 심장' },
  { id: 'gangneung', name: '강릉', han: '江陵', f: 'biao', pop: 240000, big: false, gold: 400, troops: 210, farm: 62, wall: 54, ll: [112.1, 30.35], desc: '큰 강을 낀 형주의 길목' },
  { id: 'gangha', name: '강하', han: '江夏', f: 'biao', pop: 140000, big: false, gold: 340, troops: 220, farm: 50, wall: 54, ll: [114.4, 30.6], desc: '강물이 만나는 수군의 성' },
  { id: 'jangsa', name: '장사', han: '長沙', f: 'biao', pop: 200000, big: false, gold: 340, troops: 200, farm: 56, wall: 48, ll: [113, 28.2], desc: '상강이 흐르는 기름진 고을' },
  { id: 'muryeong', name: '무릉', han: '武陵', f: 'biao', pop: 90000, big: false, gold: 260, troops: 140, farm: 44, wall: 44, ll: [111.2, 28.85], desc: '복숭아꽃 물길이 숨은 고을' },
  { id: 'gyeyang', name: '계양', han: '桂陽', f: 'biao', pop: 90000, big: false, gold: 240, troops: 140, farm: 42, wall: 42, ll: [112.9, 25.9], desc: '남쪽 고개 아래의 고을' },
  { id: 'geoneop', name: '건업', han: '建業', f: 'sun', pop: 320000, big: true, gold: 350, troops: 220, farm: 34, wall: 60, ll: [118.8, 32.05], desc: '강동의 중심' },
  { id: 'ogun', name: '오군', han: '吳', f: 'sun', pop: 200000, big: false, gold: 260, troops: 170, farm: 32, wall: 50, ll: [120.5, 31.1], desc: '비단과 쌀이 넉넉한 고을' },
  { id: 'hoegye', name: '회계', han: '會稽', f: 'sun', pop: 150000, big: false, gold: 220, troops: 160, farm: 27, wall: 48, ll: [120.7, 29.7], desc: '바다를 바라보는 남쪽 성' },
  { id: 'sisang', name: '시상', han: '柴桑', f: 'sun', pop: 110000, big: false, gold: 240, troops: 200, farm: 27, wall: 54, ll: [116.1, 29.6], desc: '큰 호수를 낀 수군의 땅' },
  { id: 'seongdo', name: '성도', han: '成都', f: 'zhang', pop: 430000, big: true, gold: 520, troops: 270, farm: 70, wall: 62, ll: [104.1, 30.7], desc: '산으로 둘러싸인 기름진 들판' },
  { id: 'jadong', name: '자동', han: '梓潼', f: 'zhang', pop: 110000, big: false, gold: 300, troops: 200, farm: 48, wall: 56, ll: [105.3, 31.9], desc: '검각으로 이어지는 산골 성' },
  { id: 'gangju', name: '강주', han: '江州', f: 'zhang', pop: 180000, big: false, gold: 320, troops: 200, farm: 50, wall: 54, ll: [106.6, 29.55], desc: '두 강이 만나는 파촉의 나루' },
  { id: 'yeongan', name: '영안', han: '永安', f: 'zhang', pop: 60000, big: false, gold: 260, troops: 180, farm: 40, wall: 62, ll: [109.6, 31], desc: '삼협 어귀의 벼랑 위 성' },
  { id: 'geonnyeong', name: '건녕', han: '建寧', f: 'zhang', pop: 60000, big: false, gold: 240, troops: 150, farm: 42, wall: 40, ll: [103.6, 25.9], desc: '남쪽 밀림으로 가는 고을' },
  { id: 'hanjung', name: '한중', han: '漢中', f: 'lu', pop: 160000, big: false, gold: 480, troops: 390, farm: 56, wall: 66, ll: [107, 33.05], desc: '파촉과 중원을 잇는 산골 요새' },
  { id: 'muwi', name: '무위', han: '武威', f: 'teng', pop: 60000, big: false, gold: 360, troops: 270, farm: 42, wall: 48, ll: [102.9, 37.7], desc: '말이 잘 자라는 서쪽 초원' },
  { id: 'cheonsu', name: '천수', han: '天水', f: 'teng', pop: 80000, big: false, gold: 340, troops: 260, farm: 46, wall: 52, ll: [105.8, 34.6], desc: '기산 아래 서량의 관문' },
  { id: 'anjeong', name: '안정', han: '安定', f: 'teng', pop: 50000, big: false, gold: 280, troops: 210, farm: 42, wall: 48, ll: [107.3, 35.8], desc: '황토 언덕 위의 성' },
].map(c => ({ ...c, pos: posOf(c.ll) }));
// 길. days는 행군 날수, zones는 a에서 b로 갈 때 만나는 다섯 구역(가운데에서 싸움이 시작된다).
// 땅: plain 들판, hill 언덕(up은 높은 쪽: b면 b가 위), ford 여울, forest 숲, bridge 다리
const WIDE_ROADS = [
  { a: 'bukpyeong', b: 'eop', days: 40, zones: ['plain', 'plain', 'ford', 'plain', 'plain'], name: '역수 물가' },
  { a: 'bukpyeong', b: 'jinyang', days: 40, zones: ['plain', 'hill:b', 'plain', 'forest', 'plain'], name: '안문 산길' },
  { a: 'bukpyeong', b: 'bukhae', days: 40, zones: ['plain', 'plain', 'ford', 'forest', 'plain'], name: '발해 바닷길' },
  { a: 'jinyang', b: 'eop', days: 30, zones: ['plain', 'hill:a', 'forest', 'plain', 'plain'], name: '태항 산길' },
  { a: 'jinyang', b: 'nakyang', days: 30, zones: ['plain', 'hill:a', 'plain', 'ford', 'plain'], name: '맹진 나루' },
  { a: 'jinyang', b: 'anjeong', days: 40, zones: ['plain', 'hill:a', 'ford', 'plain', 'plain'], name: '서하 길' },
  { a: 'eop', b: 'heochang', days: 25, zones: ['plain', 'plain', 'ford', 'plain', 'plain'], name: '관도 들길' },
  { a: 'eop', b: 'bukhae', days: 30, zones: ['plain', 'plain', 'plain', 'ford', 'plain'], name: '제수 물가' },
  { a: 'bukhae', b: 'habi', days: 30, zones: ['plain', 'forest', 'hill:a', 'plain', 'plain'], name: '태산 고갯길' },
  { a: 'habi', b: 'heochang', days: 35, zones: ['plain', 'plain', 'ford', 'plain', 'plain'], name: '사수 물가' },
  { a: 'habi', b: 'hapbi', days: 30, zones: ['plain', 'plain', 'bridge', 'plain', 'plain'], name: '회수 다리' },
  { a: 'habi', b: 'geoneop', days: 35, zones: ['plain', 'plain', 'ford', 'plain', 'plain'], name: '광릉 나루' },
  { a: 'hapbi', b: 'geoneop', days: 20, zones: ['plain', 'plain', 'bridge', 'forest', 'plain'], name: '소요진 다리' },
  { a: 'hapbi', b: 'heochang', days: 35, zones: ['plain', 'forest', 'plain', 'plain', 'plain'], name: '여남 들길' },
  { a: 'hapbi', b: 'sisang', days: 30, zones: ['plain', 'hill:a', 'forest', 'plain', 'plain'], name: '환성 산길' },
  { a: 'heochang', b: 'nakyang', days: 20, zones: ['plain', 'plain', 'hill:b', 'plain', 'plain'], name: '호로관 길' },
  { a: 'heochang', b: 'wan', days: 20, zones: ['plain', 'plain', 'forest', 'plain', 'plain'], name: '박망파 숲길' },
  { a: 'nakyang', b: 'jangan', days: 35, zones: ['plain', 'plain', 'hill:b', 'plain', 'plain'], name: '동관 길' },
  { a: 'nakyang', b: 'wan', days: 20, zones: ['plain', 'hill:a', 'plain', 'forest', 'plain'], name: '노양 고갯길' },
  { a: 'wan', b: 'sinya', days: 12, zones: ['plain', 'plain', 'ford', 'plain', 'plain'], name: '육수 물가' },
  { a: 'wan', b: 'jangan', days: 40, zones: ['plain', 'forest', 'hill:b', 'plain', 'plain'], name: '무관 산길' },
  { a: 'sinya', b: 'yangyang', days: 12, zones: ['plain', 'plain', 'bridge', 'plain', 'plain'], name: '번성 다리' },
  { a: 'sinya', b: 'gangha', days: 30, zones: ['plain', 'forest', 'plain', 'plain', 'plain'], name: '수현 들길' },
  { a: 'yangyang', b: 'gangneung', days: 20, zones: ['plain', 'plain', 'bridge', 'plain', 'plain'], name: '장판 길' },
  { a: 'yangyang', b: 'gangha', days: 25, zones: ['plain', 'ford', 'plain', 'forest', 'plain'], name: '한수 물길' },
  { a: 'yangyang', b: 'hanjung', days: 45, zones: ['plain', 'forest', 'hill:b', 'forest', 'plain'], name: '상용 산길' },
  { a: 'gangneung', b: 'yeongan', days: 30, zones: ['plain', 'forest', 'forest', 'hill:b', 'plain'], name: '이릉 숲길' },
  { a: 'gangneung', b: 'muryeong', days: 15, zones: ['plain', 'plain', 'ford', 'plain', 'plain'], name: '공안 나루' },
  { a: 'gangneung', b: 'gangha', days: 25, zones: ['plain', 'plain', 'ford', 'forest', 'plain'], name: '적벽 물길' },
  { a: 'gangha', b: 'sisang', days: 20, zones: ['plain', 'plain', 'ford', 'plain', 'plain'], name: '하구 물길' },
  { a: 'gangha', b: 'jangsa', days: 25, zones: ['plain', 'forest', 'plain', 'ford', 'plain'], name: '파구 호숫길' },
  { a: 'muryeong', b: 'jangsa', days: 15, zones: ['plain', 'plain', 'forest', 'plain', 'plain'], name: '도원 숲길' },
  { a: 'jangsa', b: 'gyeyang', days: 20, zones: ['plain', 'plain', 'hill:b', 'plain', 'plain'], name: '형산 길' },
  { a: 'jangsa', b: 'sisang', days: 30, zones: ['plain', 'hill:a', 'plain', 'forest', 'plain'], name: '예장 산길' },
  { a: 'sisang', b: 'geoneop', days: 30, zones: ['plain', 'forest', 'plain', 'ford', 'plain'], name: '강남 물길' },
  { a: 'sisang', b: 'hoegye', days: 40, zones: ['plain', 'hill:b', 'plain', 'forest', 'plain'], name: '월산 산길' },
  { a: 'geoneop', b: 'ogun', days: 15, zones: ['plain', 'plain', 'bridge', 'plain', 'plain'], name: '곡아 다리' },
  { a: 'ogun', b: 'hoegye', days: 15, zones: ['plain', 'plain', 'ford', 'plain', 'plain'], name: '전당 나루' },
  { a: 'yeongan', b: 'gangju', days: 25, zones: ['plain', 'hill:a', 'ford', 'plain', 'plain'], name: '삼협 물길' },
  { a: 'gangju', b: 'seongdo', days: 25, zones: ['plain', 'plain', 'forest', 'plain', 'plain'], name: '파군 숲길' },
  { a: 'gangju', b: 'jadong', days: 25, zones: ['plain', 'hill:b', 'plain', 'plain', 'plain'], name: '가릉강 길' },
  { a: 'seongdo', b: 'jadong', days: 15, zones: ['plain', 'plain', 'forest', 'hill:b', 'plain'], name: '낙봉파 고갯길' },
  { a: 'seongdo', b: 'geonnyeong', days: 40, zones: ['plain', 'forest', 'ford', 'forest', 'plain'], name: '노수 밀림길' },
  { a: 'gangju', b: 'geonnyeong', days: 40, zones: ['plain', 'hill:b', 'forest', 'plain', 'plain'], name: '남중 산길' },
  { a: 'jadong', b: 'hanjung', days: 25, zones: ['plain', 'plain', 'hill:a', 'forest', 'plain'], name: '검각 벼랑길' },
  { a: 'hanjung', b: 'jangan', days: 35, zones: ['plain', 'hill:a', 'forest', 'plain', 'plain'], name: '진령 고갯길' },
  { a: 'hanjung', b: 'cheonsu', days: 30, zones: ['plain', 'plain', 'hill:b', 'plain', 'plain'], name: '기산 길' },
  { a: 'cheonsu', b: 'jangan', days: 30, zones: ['plain', 'plain', 'hill:a', 'plain', 'plain'], name: '가정 고갯길' },
  { a: 'cheonsu', b: 'anjeong', days: 15, zones: ['plain', 'hill:b', 'plain', 'plain', 'plain'], name: '농산 길' },
  { a: 'anjeong', b: 'jangan', days: 25, zones: ['plain', 'plain', 'plain', 'hill:a', 'plain'], name: '경수 들길' },
  { a: 'anjeong', b: 'muwi', days: 35, zones: ['plain', 'plain', 'ford', 'plain', 'plain'], name: '황하 나루' },
  { a: 'cheonsu', b: 'muwi', days: 35, zones: ['plain', 'plain', 'plain', 'hill:b', 'plain'], name: '서량 초원길' },
];

// 예전 저장이 쓰는 작은 천하(성 열 곳)
const SMALL_CASTLES = [
  { id: 'seongdo',   name: '성도', f: 'liu', pop: 430000, big: true,  gold: 900,  troops: 1300, farm: 62, wall: 60, desc: '산으로 둘러싸인 기름진 들판' },
  { id: 'hanjung',   name: '한중', f: 'liu', pop: 160000, big: false, gold: 700,  troops: 1500, farm: 46, wall: 58, desc: '파촉과 중원을 잇는 산골 요새' },
  { id: 'gangneung', name: '강릉', f: 'liu', pop: 240000, big: false, gold: 900,  troops: 1900, farm: 54, wall: 50, desc: '큰 강을 낀 형주의 길목' },
  { id: 'jangan',    name: '장안', f: 'cao', pop: 310000, big: true,  gold: 900,  troops: 1700, farm: 56, wall: 66, desc: '옛 서쪽 도읍' },
  { id: 'nakyang',   name: '낙양', f: 'cao', pop: 330000, big: true,  gold: 1100, troops: 1700, farm: 66, wall: 62, desc: '불탔다가 다시 일어선 옛 도읍' },
  { id: 'heochang',  name: '허창', f: 'cao', pop: 420000, big: true,  gold: 1300, troops: 2200, farm: 72, wall: 64, desc: '천자가 머무는 들판의 도읍' },
  { id: 'habi',      name: '하비', f: 'cao', pop: 240000, big: false, gold: 700,  troops: 1600, farm: 48, wall: 52, desc: '강물이 감싸고 흐르는 성' },
  { id: 'geoneop',   name: '건업', f: 'sun', pop: 320000, big: true,  gold: 1200, troops: 2000, farm: 68, wall: 60, desc: '강동의 중심' },
  { id: 'sisang',    name: '시상', f: 'sun', pop: 160000, big: false, gold: 800,  troops: 1700, farm: 52, wall: 52, desc: '큰 호수를 낀 수군의 땅' },
  { id: 'hoegye',    name: '회계', f: 'sun', pop: 150000, big: false, gold: 700,  troops: 1300, farm: 50, wall: 48, desc: '바다를 바라보는 남쪽 성' },
].map(c => { const v = WIDE_CASTLES.find(x => x.id === c.id); return { ...c, han: v.han, ll: v.ll, pos: v.pos }; });
const SMALL_ROADS = [
  { a: 'seongdo', b: 'hanjung', days: 40, zones: ['plain', 'forest', 'plain', 'hill:b', 'plain'], name: '검각 산길' },
  { a: 'seongdo', b: 'gangneung', days: 50, zones: ['plain', 'hill:a', 'plain', 'ford', 'plain'], name: '삼협 물길' },
  { a: 'hanjung', b: 'jangan', days: 45, zones: ['plain', 'hill:a', 'forest', 'plain', 'plain'], name: '진령 고갯길' },
  { a: 'jangan', b: 'nakyang', days: 35, zones: ['plain', 'plain', 'hill:a', 'plain', 'plain'], name: '동관 길' },
  { a: 'nakyang', b: 'heochang', days: 25, zones: ['plain', 'forest', 'plain', 'plain', 'plain'], name: '중원 큰길' },
  { a: 'heochang', b: 'habi', days: 35, zones: ['plain', 'plain', 'ford', 'plain', 'plain'], name: '사수 물가' },
  { a: 'gangneung', b: 'heochang', days: 45, zones: ['plain', 'bridge', 'plain', 'plain', 'plain'], name: '장판 길' },
  { a: 'gangneung', b: 'sisang', days: 35, zones: ['plain', 'plain', 'ford', 'forest', 'plain'], name: '장강 물길' },
  { a: 'sisang', b: 'geoneop', days: 35, zones: ['plain', 'forest', 'plain', 'plain', 'plain'], name: '강남 길' },
  { a: 'habi', b: 'geoneop', days: 35, zones: ['plain', 'plain', 'bridge', 'plain', 'plain'], name: '광릉 나루' },
  { a: 'geoneop', b: 'hoegye', days: 30, zones: ['plain', 'plain', 'plain', 'ford', 'plain'], name: '바닷가 길' },
  { a: 'sisang', b: 'hoegye', days: 40, zones: ['plain', 'hill:b', 'plain', 'forest', 'plain'], name: '월산 산길' },
];

// ── 지금 쓰는 천하 ──
// 다른 파일은 CASTLES, CASTLE, ROADS를 그대로 가져다 쓰면 된다. useWorld를 부르면 값이 함께 바뀐다(가져다 쓰는 쪽에서 미리 계산해 두면 안 된다. 계산해 둘 것이 있으면 onWorld에 맡긴다).
// 190년 판에는 관문(GATES190)이 gate: true인 성으로 함께 들어 있다. 성만 돌 때는 world/map.js의 TOWNS를 쓴다
const WORLDS = { wide: { castles: WIDE_CASTLES, roads: WIDE_ROADS, year: 207 }, small: { castles: SMALL_CASTLES, roads: SMALL_ROADS, year: 208 }, y190: (v => ({ castles: v.castles.map(c => ({ ...c, pos: posOf(c.ll) })), roads: v.roads, year: YEAR190, factions: FACTIONS190, ties: TIES190 }))(withGates()) };
export let CASTLES = WIDE_CASTLES, ROADS = WIDE_ROADS, CASTLE = Object.fromEntries(WIDE_CASTLES.map(c => [c.id, c])), WORLD = 'wide', START_YEAR = 207;
const ears = [];
export const onWorld = fn => { ears.push(fn); fn(); };
export function useWorld(kind = 'wide') { const v = WORLDS[kind] || WORLDS.wide, k = WORLDS[kind] ? kind : 'wide'; if (k === WORLD) return; CASTLES = v.castles; ROADS = v.roads; CASTLE = Object.fromEntries(v.castles.map(c => [c.id, c])); WORLD = k; START_YEAR = v.year; FACTIONS = v.factions || FACTIONS207; TIES = v.ties || TIES207; for (const fn of ears) fn(); }
// 새 천하에서 고를 수 있는 시작. 맨 앞의 것이 처음부터 골라져 있고, 장수첩과 연습 전투의 고르개도 이 차례다. 하나만 남기면 고르개가 모두 사라진다
//   { map 판, year 해, say 어떤 때인지, lords 고를 수 있는 군주, sides 겨루는 세력의 수, castles 성의 수(관문은 세지 않는다) }
const sidesOf = map => WORLDS[map]?.factions || FACTIONS207;
export const STARTS = [['y190', '동탁에 맞서 군주들이 들고일어난 해'], ['wide', '조조가 북쪽을 거의 다 차지한 해']].map(([map, say]) => { const { year, castles } = WORLDS[map], F = sidesOf(map); return { map, year, say, lords: Object.keys(F).filter(f => F[f].play), sides: Object.keys(F).filter(f => castles.some(c => c.f === f)).length, castles: castles.filter(c => !c.gate).length }; });
// 다른 판의 세력을 지금 판을 바꾸지 않고 본다(저장 목록에는 여러 판의 저장이 섞여 있다). 그 판에 없는 세력이면 undefined
export const factionOf = (f, map) => sidesOf(map)[f];
export const TERRAIN = {
  plain:  { name: '들판', good: null, desc: '막힘없는 땅' },
  hill:   { name: '언덕', good: 'bow', desc: '위에서 쏜 화살은 멀리 감. 아래쪽은 활이 약해지고 돌격도 느려짐' },
  ford:   { name: '여울', good: 'spear', desc: '말 탄 병사의 돌격이 약해짐. 물에 든 병사는 화살에 더 많이 쓰러짐' },
  forest: { name: '숲', good: 'sword', desc: '화살이 나무에 막힘. 말 탄 병사가 줄을 맞추기 어려움' },
  bridge: { name: '다리', good: 'sword', desc: '다리 위는 빠름. 강물에 들면 느려지고 화살에 더 많이 쓰러짐' },
  camp:   { name: '진영', good: null, desc: '공격군의 진영' },
  gate:   { name: '성문', good: 'sword', desc: '성벽에서 화살이 날아옴. 해자에 들면 느려지고 더 많이 쓰러짐' },
  street: { name: '성안 거리', good: 'sword', desc: '집 사이로 난 길. 넓게 벌려 서기 어려움' },
  hall:   { name: '관청', good: null, desc: '성의 마지막 구역' },
};
export const SIEGE_ZONES = ['camp', 'plain', 'gate', 'street', 'hall'];

// 보물. str/lead/int 더하기, skill 무장기 피해 배수, hp 체력 배수, speed 이동 배수
export const ITEMS = [
  { id: 'bangcheon', name: '방천화극', kind: 'weapon', at: 'lvbu', str: 6, skill: 1.12, desc: '초승달 날이 달린 창' },
  { id: 'jeokto', name: '적토마', kind: 'horse', at: 'guanyu', speed: 1.25, hp: 1.1, desc: '하루에 천 리를 간다는 붉은 말' },
  { id: 'cheongryongdo', name: '청룡언월도', kind: 'weapon', at: 'guanyu', str: 5, skill: 1.12, desc: '용이 새겨진 여든두 근짜리 큰 칼' },
  { id: 'samo', name: '장팔사모', kind: 'weapon', at: 'zhangfei', str: 5, skill: 1.1, desc: '뱀처럼 구불거리는 긴 창' },
  { id: 'cheonggang', name: '청강검', kind: 'weapon', at: 'zhaoyun', str: 4, skill: 1.1, desc: '쇠를 진흙처럼 베는 검' },
  { id: 'ssanggo', name: '쌍고검', kind: 'weapon', at: 'liubei', str: 4, lead: 2, desc: '한 쌍으로 벼린 검' },
  { id: 'uicheon', name: '의천검', kind: 'weapon', at: 'caocao', str: 4, lead: 3, desc: '하늘에 기댄다는 이름의 검' },
  { id: 'jeolyeong', name: '절영', kind: 'horse', at: 'caocao', speed: 1.2, desc: '그림자도 못 따라올 만큼 빠른 말' },
  { id: 'baekuseon', name: '백우선', kind: 'charm', at: 'zhugeliang', int: 4, skill: 1.12, desc: '흰 깃털로 만든 부채' },
  { id: 'godong', name: '고정도', kind: 'weapon', at: 'sunquan', str: 4, lead: 2, desc: '강동에 전해 오는 옛 칼' },
  { id: 'jeokro', name: '적로', kind: 'horse', at: 'liubei', speed: 1.18, desc: '유비를 태우고 넓은 시냇물을 뛰어넘은 말' },
  { id: 'sonja', name: '손자병법', kind: 'book', at: null, find: 'ogun', lead: 5, desc: '싸우지 않고 이기는 법을 적은 책' },
  { id: 'maengdeok', name: '맹덕신서', kind: 'book', at: null, find: 'heochang', lead: 4, int: 2, desc: '조조가 직접 쓴 병법서' },
  { id: 'cheongnangseo', name: '청낭서', kind: 'book', at: 'huatuo', int: 3, hp: 1.15, desc: '명의 화타의 의술책' },
  { id: 'taepyeong', name: '태평요술', kind: 'book', at: null, find: 'eop', int: 5, skill: 1.08, desc: '바람과 비를 부른다는 책' },
  { id: 'oksae', name: '전국옥새', kind: 'charm', at: null, find: 'nakyang', lead: 4, int: 4, desc: '우물에서 나왔다는 황제의 도장' },
  { id: 'johwang', name: '조황비전', kind: 'horse', at: 'caohong', speed: 1.2, desc: '발굽이 땅에 닿지 않는 듯 달리는 말' },
  { id: 'chilseong', name: '칠성보도', kind: 'weapon', at: null, find: 'jangan', str: 5, skill: 1.06, desc: '일곱 보석을 박은 짧은 칼' },
  { id: 'jihyeongdo', name: '서촉지형도', kind: 'charm', at: 'zhangsong', lead: 4, desc: '촉의 산과 물길을 빠짐없이 그린 지도' },
  { id: 'dungap', name: '둔갑천서', kind: 'book', at: 'zuoci', int: 4, skill: 1.1, desc: '구름 속에서 얻었다는 도술책' },
  { id: 'manseok', name: '만석궁', kind: 'weapon', at: 'huangzhong', str: 4, skill: 1.1, desc: '두 사람이 매달려도 당기기 힘든 활' },
  { id: 'daewan', name: '대완마', kind: 'horse', at: null, find: 'muwi', speed: 1.2, hp: 1.05, desc: '피처럼 붉은 땀을 흘린다는 서쪽의 말' },
];
