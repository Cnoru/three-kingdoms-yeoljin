// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 장수 자료. 능력치는 이 게임에 맞춰 새로 매긴 값이고, 30레벨까지 자란 모습이다. 1레벨에서 시작하는 지금의 능력치는 growth.js의 statsAt(id, 레벨)이 셈한다.
// row: [id, 이름, 자, 세력, 성, 무력, 통솔, 지력, 정치, 병종, 무기, 버릇, 예전 시작 레벨(이제 쓰지 않는다. 모두 1레벨에서 시작한다), 이름난 장수, 겉모습]
// 세력과 성은 207년 1월의 자리다. 무장기 네 개는 kits.js(갈래 KIT_OF, 고유 KITS), 언제 배우는지는 growth.js가 정한다.
// 버릇: charge 돌격형, hold 버티기형, trick 꾀보형, hunt 사냥형, null 보통
// 겉모습: [몸, 머리, 수염, 살빛, 주색, 장식색, 망토색(없으면 null), 말, 덧붙임]
//   몸 plate|lamellar|robe|light, 머리 helm|plume|crown|scholar|cloth|topknot|bare|phoenix|wing|fan-hat, 수염 none|goatee|short|long|wild|white
import { kitOf } from './kits.js';
import { MEN190, SEATS190, FRIENDS190, MARKS190, HAN190 } from './officers190.js';
import { WORLD, onWorld } from './world.js';
const R = [
  // 유비군
  ['liubei', '유비', '현덕', 'liu', 'sinya', 74, 82, 76, 82, 'sword', 'twin', null, 11, 1, ['lamellar', 'crown', 'goatee', 'normal', '#4f7d5a', '#d9b45a', '#6f9a63', 'white', '귀가 크고 온화한 얼굴']],
  ['guanyu', '관우', '운장', 'liu', 'sinya', 97, 95, 75, 62, 'sword', 'glaive', 'hold', 14, 1, ['lamellar', 'cloth', 'long', 'red', '#2f6b4a', '#c9a04a', '#2f6b4a', 'brown', '붉은 얼굴, 가슴까지 내려오는 긴 수염, 녹색 두건']],
  ['zhangfei', '장비', '익덕', 'liu', 'sinya', 98, 86, 38, 26, 'spear', 'snake', 'charge', 14, 1, ['plate', 'topknot', 'wild', 'dark', '#2b2f36', '#a8482f', '#3a3f48', 'black', '고리눈과 사방으로 뻗친 수염']],
  ['zhaoyun', '조운', '자룡', 'liu', 'sinya', 96, 91, 76, 66, 'spear', 'spear', null, 13, 1, ['plate', 'plume', 'none', 'normal', '#dfe4ea', '#5f86a8', '#f0efe8', 'white', '은빛 갑옷을 입은 젊은 장수']],
  ['guanping', '관평', '', 'liu', 'sinya', 82, 77, 68, 60, 'sword', 'glaive', null, 7, 0, ['lamellar', 'helm', 'none', 'normal', '#3f7a58', '#c7a55a', '#4a8463', 'brown', '관우를 닮고 싶어 하는 젊은 장수']],
  ['zhoucang', '주창', '', 'liu', 'sinya', 84, 62, 36, 28, 'spear', 'saber', 'charge', 7, 0, ['light', 'cloth', 'wild', 'dark', '#4d5a3a', '#8c6a3a', null, 'black', '검은 얼굴과 덥수룩한 수염, 우람한 몸']],
  ['mizhu', '미축', '자중', 'liu', 'sinya', 30, 34, 66, 88, 'bow', 'sword', null, 5, 0, ['robe', 'scholar', 'short', 'normal', '#7d8a5c', '#c9a862', null, 'dun', '넉넉한 풍채의 부유한 문관']],
  ['jianyong', '간옹', '헌화', 'liu', 'sinya', 32, 33, 70, 78, 'sword', 'sword', null, 4, 0, ['robe', 'scholar', 'short', 'normal', '#8a7a5c', '#5c7a68', null, 'dun', '느긋하게 기대앉기를 좋아하는 유비의 오랜 친구']],
  ['xushu', '서서', '원직', 'free', 'sinya', 66, 84, 93, 80, 'sword', 'sword', 'trick', 9, 0, ['robe', 'cloth', 'goatee', 'normal', '#5a7066', '#b8a878', null, 'brown', '칼을 차고 다니는 떠돌이 책사']],
  ['sunqian', '손건', '공우', 'liu', 'sinya', 34, 42, 72, 84, 'bow', 'sword', null, 5, 0, ['robe', 'scholar', 'goatee', 'normal', '#6f8a66', '#cdb47a', null, 'dun', '말씨가 부드러운 유비의 사자']],
  // 조조군
  ['caocao', '조조', '맹덕', 'cao', 'heochang', 74, 97, 92, 95, 'sword', 'sword', null, 14, 1, ['plate', 'crown', 'goatee', 'normal', '#3a4370', '#c9a24a', '#7a2f3a', 'black', '가늘게 뜬 눈, 야심이 가득한 군주']],
  ['xiahoudun', '하후돈', '원양', 'cao', 'wan', 92, 89, 58, 62, 'spear', 'glaive', 'charge', 13, 1, ['plate', 'helm', 'short', 'normal', '#3f4c80', '#a5a9b5', '#2f3a66', 'black', '왼쪽 눈에 검은 안대']],
  ['xuchu', '허저', '중강', 'cao', 'heochang', 96, 66, 34, 22, 'sword', 'saber', 'hunt', 12, 1, ['light', 'topknot', 'short', 'normal', '#6a5040', '#c49a52', null, 'brown', '윗옷을 풀어헤친 거구의 호위장']],
  ['xunyu', '순욱', '문약', 'cao', 'heochang', 28, 66, 95, 99, 'bow', 'fan', 'hold', 9, 0, ['robe', 'scholar', 'goatee', 'pale', '#4b5a86', '#c7b27a', null, 'white', '단정하고 기품 있는 문관']],
  ['guojia', '곽가', '봉효', 'cao', 'heochang', 30, 74, 98, 82, 'bow', 'fan', 'trick', 10, 1, ['robe', 'topknot', 'none', 'pale', '#5a6a9a', '#cfc5a5', null, 'grey', '병약하지만 웃음을 띤 천재 책사']],
  ['simayi', '사마의', '중달', 'cao', 'nakyang', 63, 96, 97, 93, 'bow', 'fan', 'hold', 12, 1, ['robe', 'scholar', 'goatee', 'pale', '#3b3f5c', '#8f7fb0', '#2c2f48', 'black', '뒤를 돌아보는 이리 같은 눈매']],
  ['caoren', '조인', '자효', 'cao', 'wan', 87, 91, 62, 52, 'sword', 'spear', 'hold', 11, 0, ['plate', 'helm', 'short', 'normal', '#46548a', '#b7a06a', '#3a4676', 'brown', '성문처럼 든든한 장수']],
  ['xuhuang', '서황', '공명', 'cao', 'wan', 91, 88, 73, 54, 'sword', 'axe', null, 11, 0, ['lamellar', 'helm', 'short', 'normal', '#50659a', '#c0b48a', null, 'grey', '큰 도끼를 든 엄격한 장수']],
  ['yujin', '우금', '문칙', 'cao', 'bukhae', 79, 84, 68, 52, 'spear', 'spear', 'hold', 9, 0, ['lamellar', 'helm', 'goatee', 'normal', '#4a5578', '#9c8f70', null, 'brown', '군율에 엄한 장수']],
  ['caohong', '조홍', '자렴', 'cao', 'eop', 80, 76, 46, 38, 'sword', 'saber', 'charge', 8, 0, ['plate', 'helm', 'wild', 'normal', '#55618f', '#c39a4c', '#48527c', 'dun', '욕심도 많고 의리도 깊은 장수']],
  ['xiahouyuan', '하후연', '묘재', 'cao', 'jangan', 92, 87, 55, 42, 'bow', 'bow', 'charge', 12, 1, ['plate', 'helm', 'short', 'normal', '#435a94', '#b08a4a', '#364a7c', 'brown', '바람처럼 달리는 기병장']],
  ['zhanghe', '장합', '준예', 'cao', 'jinyang', 91, 90, 72, 58, 'spear', 'spear', null, 11, 0, ['plate', 'plume', 'none', 'normal', '#4a5fa0', '#d2c08a', '#5a6fb0', 'white', '말끔한 차림의 노련한 장수']],
  ['jiaxu', '가후', '문화', 'cao', 'jangan', 44, 80, 97, 85, 'bow', 'fan', 'trick', 11, 1, ['robe', 'scholar', 'goatee', 'normal', '#4d4a5e', '#8a7a4a', null, 'black', '속을 알 수 없는 늙은 책사']],
  ['zhangliao', '장료', '문원', 'cao', 'hapbi', 94, 94, 78, 60, 'spear', 'glaive', 'charge', 13, 1, ['plate', 'plume', 'goatee', 'normal', '#3d5590', '#c8a45a', '#2f4478', 'grey', '물러섬이 없는 냉철한 맹장']],
  ['yuejin', '악진', '문겸', 'cao', 'hapbi', 85, 80, 54, 46, 'sword', 'saber', 'charge', 9, 0, ['lamellar', 'helm', 'short', 'normal', '#54689c', '#9fa4ae', null, 'brown', '작은 몸집에 늘 맨 앞에 서는 장수']],
  ['chengyu', '정욱', '중덕', 'cao', 'nakyang', 46, 77, 90, 82, 'bow', 'sword', 'trick', 9, 0, ['robe', 'scholar', 'long', 'normal', '#3f4c7c', '#c4ae72', null, 'black', '키가 크고 수염이 아름다운 대담한 책사']],
  ['xunyou', '순유', '공달', 'cao', 'eop', 34, 77, 93, 84, 'bow', 'fan', 'trick', 9, 0, ['robe', 'scholar', 'goatee', 'pale', '#46588c', '#d2bf88', null, 'grey', '겉은 어수룩해 보이지만 계책이 열둘인 책사']],
  ['caopi', '조비', '자환', 'cao', 'eop', 71, 73, 79, 83, 'sword', 'sword', null, 7, 0, ['plate', 'crown', 'none', 'pale', '#35468a', '#d6b860', '#2a3770', 'black', '글과 칼을 모두 익힌 차가운 후계자']],
  ['chenqun', '진군', '장문', 'cao', 'eop', 26, 48, 79, 94, 'bow', 'fan', null, 6, 0, ['robe', 'scholar', 'short', 'pale', '#52629a', '#cfc093', null, 'white', '사람을 아홉 갈래로 나누어 쓰는 깐깐한 문관']],
  ['caoxiu', '조휴', '문열', 'cao', 'heochang', 81, 79, 64, 54, 'bow', 'bow', 'hunt', 8, 0, ['plate', 'plume', 'none', 'normal', '#4059a2', '#c9b274', null, 'white', '천 리를 달려온 조씨 집안의 준마']],
  ['zhongyao', '종요', '원상', 'cao', 'jangan', 26, 58, 79, 92, 'bow', 'fan', null, 7, 0, ['robe', 'scholar', 'white', 'normal', '#4a5680', '#d8c89a', null, 'dun', '글씨를 잘 쓰는 장안의 어진 관리']],
  ['lidian', '이전', '만성', 'cao', 'hapbi', 79, 81, 79, 66, 'spear', 'spear', null, 9, 0, ['lamellar', 'helm', 'goatee', 'normal', '#465890', '#b5a67c', null, 'brown', '공을 다투지 않는 학자 같은 장수']],
  ['liuye', '유엽', '자양', 'cao', 'hapbi', 34, 64, 88, 78, 'bow', 'fan', null, 7, 0, ['robe', 'scholar', 'goatee', 'pale', '#5a6a98', '#c9b98a', null, 'grey', '돌을 날리는 수레를 만든 책사']],
  ['manchong', '만총', '백녕', 'cao', 'habi', 66, 83, 83, 83, 'bow', 'sword', 'hold', 8, 0, ['lamellar', 'scholar', 'short', 'normal', '#415081', '#b9a56a', null, 'brown', '법에는 누구도 봐주지 않는 곧은 관리']],
  ['zangba', '장패', '선고', 'cao', 'habi', 83, 79, 56, 48, 'spear', 'saber', null, 9, 0, ['light', 'cloth', 'wild', 'dark', '#4c5a86', '#a8783e', null, 'black', '태산의 산길을 주름잡던 호걸']],
  ['lvqian', '여건', '자각', 'cao', 'bukhae', 81, 75, 58, 56, 'spear', 'saber', 'hold', 7, 0, ['lamellar', 'helm', 'short', 'normal', '#50608c', '#b29a5e', null, 'brown', '아끼던 보검을 알맞은 사람에게 건넨 장수']],
  ['caozhen', '조진', '자단', 'cao', 'jinyang', 81, 85, 66, 63, 'spear', 'spear', null, 8, 0, ['plate', 'helm', 'short', 'normal', '#3c5296', '#c4a85c', '#2f417a', 'brown', '풍채 좋고 병사와 고생을 나누는 장수']],
  ['tianyu', '전예', '국양', 'cao', 'bukpyeong', 75, 81, 77, 73, 'spear', 'spear', 'hold', 8, 0, ['lamellar', 'helm', 'goatee', 'normal', '#4f6494', '#c0b080', null, 'grey', '북쪽 초원의 기병을 손바닥처럼 읽는 장수']],
  ['yanrou', '염유', '', 'cao', 'bukpyeong', 75, 71, 62, 52, 'bow', 'bow', null, 7, 0, ['light', 'cloth', 'short', 'dark', '#5a6a90', '#a8874c', null, 'dun', '초원 사람들과 함께 자란 길잡이 장수']],
  ['caozhang', '조창', '자문', 'cao', 'bukpyeong', 90, 79, 40, 32, 'bow', 'bow', 'charge', 8, 1, ['light', 'bare', 'wild', 'normal', '#45599a', '#d8a83c', null, 'black', '맨손으로 호랑이를 잡는 노란 수염의 왕자']],
  // 손권군
  ['sunquan', '손권', '중모', 'sun', 'geoneop', 70, 80, 81, 89, 'sword', 'sword', null, 11, 1, ['plate', 'crown', 'goatee', 'normal', '#a33a2c', '#d9b45a', '#c24b34', 'brown', '푸른 눈과 자줏빛 수염의 젊은 군주']],
  ['zhouyu', '주유', '공근', 'sun', 'sisang', 76, 97, 96, 86, 'bow', 'sword', 'trick', 13, 1, ['lamellar', 'plume', 'none', 'pale', '#b8452f', '#f0dfae', '#d9583a', 'white', '빼어나게 잘생긴 대도독']],
  ['lusu', '노숙', '자경', 'sun', 'geoneop', 54, 82, 92, 93, 'bow', 'sword', 'hold', 9, 0, ['robe', 'scholar', 'short', 'normal', '#9a5a40', '#d0b070', null, 'dun', '너그럽고 속이 깊은 문관']],
  ['zhoutai', '주태', '유평', 'sun', 'geoneop', 93, 76, 44, 34, 'sword', 'saber', 'hold', 11, 0, ['light', 'cloth', 'short', 'dark', '#7c3a30', '#4a4a4a', null, 'black', '온몸이 흉터투성이인 호위장']],
  ['ganning', '감녕', '흥패', 'sun', 'sisang', 94, 86, 76, 22, 'sword', 'saber', 'hunt', 12, 1, ['light', 'cloth', 'short', 'dark', '#b03a30', '#e0a63c', '#8a2c28', 'black', '방울을 단 옛 수적 두목']],
  ['sunshangxiang', '손상향', '', 'sun', 'geoneop', 85, 72, 68, 60, 'bow', 'bow', null, 9, 1, ['light', 'plume', 'none', 'pale', '#c24a3c', '#f0c86a', '#d46a50', 'red', '활을 든 씩씩한 공주']],
  ['zhugejin', '제갈근', '자유', 'sun', 'ogun', 38, 70, 81, 90, 'bow', 'fan', null, 6, 0, ['robe', 'scholar', 'long', 'normal', '#8f5a4a', '#c8b48a', null, 'dun', '얼굴이 긴 온화한 문관, 제갈량의 형']],
  ['lvmeng', '여몽', '자명', 'sun', 'sisang', 83, 92, 90, 78, 'sword', 'saber', 'trick', 11, 0, ['lamellar', 'helm', 'short', 'normal', '#a84634', '#c0a060', '#8c382a', 'brown', '늘 책을 읽는 무장']],
  ['luxun', '육손', '백언', 'sun', 'ogun', 71, 95, 95, 88, 'bow', 'sword', 'hold', 10, 1, ['lamellar', 'scholar', 'none', 'pale', '#c05a40', '#efe2bd', null, 'white', '앳된 얼굴의 침착한 전략가']],
  ['huanggai', '황개', '공복', 'sun', 'sisang', 85, 81, 68, 58, 'spear', 'club', 'charge', 10, 0, ['plate', 'helm', 'white', 'dark', '#8a3a2c', '#8f8470', '#6e2e24', 'grey', '철편을 든 백전노장']],
  ['taishici', '태사자', '자의', 'sun', 'sisang', 95, 83, 66, 56, 'bow', 'bow', 'hunt', 12, 1, ['plate', 'plume', 'goatee', 'normal', '#a0412f', '#d6b65c', '#7f3224', 'black', '활과 쌍창에 모두 뛰어난 의리의 장수']],
  ['lingtong', '능통', '공적', 'sun', 'sisang', 89, 79, 56, 42, 'sword', 'twin', 'charge', 9, 0, ['light', 'topknot', 'none', 'normal', '#b54e3a', '#d8c088', null, 'brown', '피가 뜨거운 젊은 장수']],
  ['chengpu', '정보', '덕모', 'sun', 'geoneop', 82, 86, 73, 66, 'spear', 'snake', 'hold', 9, 0, ['lamellar', 'helm', 'white', 'normal', '#83402f', '#b8a272', '#6a3426', 'dun', '손가를 삼대째 섬긴 노장']],
  ['handang', '한당', '의공', 'sun', 'ogun', 81, 77, 54, 46, 'sword', 'saber', null, 8, 0, ['lamellar', 'helm', 'white', 'normal', '#944a36', '#a59a7c', null, 'brown', '말과 활에 능한 노장']],
  ['xusheng', '서성', '문향', 'sun', 'hoegye', 85, 84, 75, 52, 'bow', 'bow', 'hold', 9, 0, ['lamellar', 'helm', 'short', 'normal', '#9d4836', '#c9b47c', '#80392a', 'grey', '강가를 지키는 꼼꼼한 장수']],
  ['dingfeng', '정봉', '승연', 'sun', 'hoegye', 83, 78, 64, 46, 'spear', 'saber', 'charge', 8, 0, ['light', 'cloth', 'short', 'normal', '#a95640', '#7a6a58', null, 'black', '눈 속에서도 갑옷을 벗고 돌격한 장수']],
  ['zhangzhao', '장소', '자포', 'sun', 'geoneop', 22, 50, 82, 96, 'bow', 'fan', 'hold', 7, 0, ['robe', 'scholar', 'white', 'normal', '#8c4434', '#d8c290', null, 'dun', '젊은 주군에게도 호통치는 늙은 스승']],
  ['daqiao', '대교', '', 'sun', 'geoneop', 24, 38, 74, 80, 'bow', 'fan', null, 4, 0, ['robe', 'topknot', 'none', 'pale', '#c86a5a', '#f0dcae', null, 'white', '강동에서 이름난 두 자매의 언니']],
  ['jiangqin', '장흠', '공혁', 'sun', 'ogun', 83, 77, 53, 46, 'bow', 'bow', null, 8, 0, ['light', 'cloth', 'short', 'dark', '#9a4634', '#b89a5e', null, 'brown', '뒤늦게 글을 배운 물길 싸움의 명수']],
  ['chenwu', '진무', '자열', 'sun', 'ogun', 85, 73, 44, 38, 'sword', 'saber', 'charge', 8, 0, ['light', 'bare', 'wild', 'dark', '#a84a30', '#c9a458', null, 'red', '누런 얼굴에 붉은 눈의 우람한 장수']],
  ['panzhang', '반장', '문규', 'sun', 'hoegye', 83, 75, 46, 24, 'sword', 'glaive', 'charge', 8, 0, ['lamellar', 'helm', 'short', 'normal', '#8f3e2c', '#c2a050', null, 'black', '욕심 많고 겁 없는 강동의 장수']],
  ['kanze', '감택', '덕윤', 'sun', 'hoegye', 36, 50, 83, 80, 'bow', 'sword', null, 6, 0, ['robe', 'scholar', 'goatee', 'normal', '#a05842', '#dcc894', null, 'dun', '책을 베껴 쓰며 공부한 배짱 좋은 선비']],
  ['xiaoqiao', '소교', '', 'sun', 'sisang', 26, 40, 77, 75, 'bow', 'fan', null, 4, 0, ['robe', 'topknot', 'none', 'pale', '#d67a5e', '#f4e2b4', null, 'white', '주유의 거문고를 가장 먼저 듣는 사람']],
  // 유표군
  ['huangzhong', '황충', '한승', 'biao', 'jangsa', 93, 86, 60, 52, 'bow', 'bow', null, 13, 1, ['lamellar', 'helm', 'white', 'normal', '#a8803a', '#5b4a2c', '#8a6a38', 'dun', '흰 수염을 휘날리는 노장']],
  ['weiyan', '위연', '문장', 'biao', 'jangsa', 92, 85, 68, 48, 'sword', 'glaive', 'charge', 11, 0, ['plate', 'helm', 'short', 'red', '#8c4a34', '#3c3430', '#6e3a2c', 'red', '대춧빛 얼굴에 눈매가 사나운 장수']],
  ['liubiao', '유표', '경승', 'biao', 'yangyang', 50, 64, 74, 86, 'bow', 'sword', 'hold', 9, 1, ['robe', 'crown', 'long', 'normal', '#2f7f88', '#d8c48a', '#3a8f98', 'white', '여덟 준걸로 이름난 점잖은 형주의 주인']],
  ['caimao', '채모', '덕규', 'biao', 'yangyang', 74, 77, 66, 64, 'bow', 'saber', null, 9, 0, ['lamellar', 'helm', 'goatee', 'normal', '#2a6f7c', '#b9a05a', '#235c68', 'brown', '눈이 가늘고 욕심 많은 형주 수군의 대장']],
  ['kuaiyue', '괴월', '이도', 'biao', 'yangyang', 36, 70, 86, 86, 'bow', 'fan', 'trick', 8, 0, ['robe', 'scholar', 'goatee', 'normal', '#3f7480', '#c9b88a', null, 'dun', '형주를 손바닥처럼 아는 노련한 책사']],
  ['wenpin', '문빙', '중업', 'biao', 'yangyang', 86, 84, 63, 56, 'spear', 'spear', 'hold', 10, 0, ['plate', 'helm', 'short', 'normal', '#2c6a76', '#a8a48c', null, 'grey', '맡은 땅을 눈물로 지키는 굳센 장수']],
  ['wangwei', '왕위', '', 'biao', 'gangneung', 73, 72, 72, 58, 'spear', 'spear', 'hold', 7, 0, ['lamellar', 'helm', 'short', 'normal', '#35717a', '#b39a62', null, 'brown', '곧은 말을 아끼지 않는 형주의 무장']],
  ['yiji', '이적', '기백', 'biao', 'gangneung', 28, 38, 75, 83, 'bow', 'fan', null, 5, 0, ['robe', 'scholar', 'short', 'pale', '#4d8088', '#d6c79c', null, 'white', '재치 있게 받아넘기는 말솜씨의 문관']],
  ['huangzu', '황조', '', 'biao', 'gangha', 75, 70, 50, 38, 'bow', 'saber', 'hold', 8, 0, ['lamellar', 'helm', 'wild', 'normal', '#28606c', '#9a7d46', null, 'black', '성미 급한 강하의 늙은 태수']],
  ['liuqi', '유기', '', 'biao', 'gangha', 34, 46, 62, 68, 'bow', 'sword', null, 5, 0, ['robe', 'crown', 'none', 'pale', '#4a8a92', '#e0d2a0', null, 'white', '몸이 약하고 마음이 여린 유표의 맏아들']],
  ['hanxuan', '한현', '', 'biao', 'jangsa', 54, 48, 40, 42, 'sword', 'saber', null, 5, 0, ['lamellar', 'helm', 'short', 'normal', '#3a6d70', '#a08a5a', null, 'dun', '의심 많고 성을 잘 내는 장사 태수']],
  ['jinxuan', '김선', '원기', 'biao', 'muryeong', 60, 54, 46, 50, 'spear', 'spear', null, 6, 0, ['lamellar', 'helm', 'goatee', 'normal', '#3b6f66', '#b09a64', null, 'brown', '고을을 지키려 애쓰는 무릉 태수']],
  ['huojun', '곽준', '중막', 'biao', 'muryeong', 77, 81, 64, 54, 'spear', 'spear', 'hold', 7, 0, ['plate', 'helm', 'none', 'normal', '#2f6c70', '#c2ad78', null, 'brown', '적은 병사로도 성을 지켜 내는 젊은 장수']],
  ['zhaofan', '조범', '', 'biao', 'gyeyang', 46, 52, 57, 62, 'sword', 'sword', null, 5, 0, ['robe', 'scholar', 'goatee', 'normal', '#46787a', '#c8b684', null, 'dun', '눈치 빠르고 잔치를 좋아하는 계양 태수']],
  ['xingdaorong', '형도영', '', 'biao', 'gyeyang', 80, 58, 26, 18, 'sword', 'axe', 'charge', 6, 0, ['light', 'helm', 'wild', 'dark', '#355a5c', '#b5623a', null, 'black', '큰 도끼를 들고 큰소리부터 치는 거한']],
  // 유장군
  ['fazheng', '법정', '효직', 'zhang', 'seongdo', 40, 79, 94, 78, 'bow', 'fan', 'trick', 8, 0, ['robe', 'scholar', 'goatee', 'pale', '#5a6f8a', '#b9a46c', null, 'grey', '차갑게 웃는 전략가']],
  ['yanyan', '엄안', '', 'zhang', 'gangju', 83, 79, 69, 60, 'bow', 'saber', 'hold', 9, 0, ['lamellar', 'helm', 'white', 'normal', '#6d6a4c', '#a7884a', '#5d5a40', 'dun', '굽힐 줄 모르는 파촉의 노장']],
  ['liuzhang', '유장', '계옥', 'zhang', 'seongdo', 36, 44, 46, 64, 'bow', 'sword', null, 6, 0, ['robe', 'crown', 'short', 'pale', '#b8741f', '#ecd9a0', '#c98a34', 'white', '마음이 무르고 싸움을 싫어하는 익주의 주인']],
  ['zhangren', '장임', '', 'zhang', 'seongdo', 89, 87, 73, 52, 'bow', 'bow', 'trick', 11, 1, ['plate', 'helm', 'short', 'normal', '#8a5218', '#c9a050', '#6e4214', 'brown', '숨어서 때를 기다릴 줄 아는 촉의 명장']],
  ['zhangsong', '장송', '영년', 'zhang', 'seongdo', 24, 34, 90, 84, 'bow', 'fan', null, 6, 0, ['robe', 'scholar', 'none', 'normal', '#a67228', '#e2cc90', null, 'dun', '작고 못생겼지만 한 번 본 글은 잊지 않는 문관']],
  ['huangquan', '황권', '공형', 'zhang', 'jadong', 60, 79, 81, 78, 'spear', 'sword', 'hold', 8, 0, ['lamellar', 'scholar', 'goatee', 'normal', '#96621e', '#d5bd80', null, 'grey', '옳은 말이라면 옷자락을 물고라도 하는 충신']],
  ['lengbao', '냉포', '', 'zhang', 'jadong', 81, 74, 54, 36, 'spear', 'spear', 'charge', 8, 0, ['plate', 'helm', 'short', 'dark', '#7c4a1a', '#a88a50', null, 'black', '산길 싸움에 익숙한 촉의 장수']],
  ['liyan', '이엄', '정방', 'zhang', 'gangju', 83, 83, 79, 80, 'spear', 'spear', null, 9, 0, ['plate', 'helm', 'goatee', 'normal', '#9c5f1c', '#dcc27c', '#7d4c18', 'brown', '무예와 살림에 모두 밝은 장수']],
  ['mengda', '맹달', '자도', 'zhang', 'yeongan', 73, 75, 75, 62, 'spear', 'spear', 'trick', 8, 0, ['lamellar', 'plume', 'none', 'pale', '#b0702a', '#e6d098', null, 'white', '멋을 알지만 속마음을 잘 바꾸는 장수']],
  ['wuyi', '오의', '자원', 'zhang', 'yeongan', 79, 79, 66, 62, 'sword', 'saber', 'hold', 8, 0, ['plate', 'helm', 'short', 'normal', '#8e561c', '#c2a666', null, 'brown', '믿음직하고 말수가 적은 촉의 장수']],
  ['lihui', '이회', '덕앙', 'zhang', 'geonnyeong', 52, 68, 79, 80, 'bow', 'sword', null, 7, 0, ['robe', 'cloth', 'goatee', 'dark', '#a0692a', '#d8c48c', null, 'dun', '남쪽 땅을 잘 아는 말솜씨 좋은 문관']],
  ['yongkai', '옹개', '', 'zhang', 'geonnyeong', 69, 64, 48, 40, 'sword', 'saber', 'charge', 7, 0, ['light', 'cloth', 'wild', 'dark', '#7a4f24', '#b48a4a', null, 'black', '남중의 세력 큰 호족']],
  // 장로군
  ['zhanglu', '장로', '공기', 'lu', 'hanjung', 44, 62, 73, 80, 'bow', 'sword', 'hold', 8, 1, ['robe', 'crown', 'long', 'normal', '#6a3f96', '#e0c878', '#7d4fae', 'white', '다섯 말의 쌀로 백성을 모은 한중의 스승']],
  ['zhangwei', '장위', '공칙', 'lu', 'hanjung', 79, 70, 44, 36, 'sword', 'saber', 'charge', 8, 0, ['plate', 'helm', 'short', 'normal', '#553078', '#b89a58', null, 'black', '형 장로를 지키려는 성급한 아우']],
  ['yangren', '양임', '', 'lu', 'hanjung', 83, 77, 56, 38, 'spear', 'spear', 'hold', 8, 0, ['lamellar', 'helm', 'short', 'normal', '#5d3a84', '#a8945c', null, 'brown', '양평관을 지키는 우직한 장수']],
  ['yangang', '양앙', '', 'lu', 'hanjung', 74, 70, 42, 34, 'spear', 'spear', null, 6, 0, ['lamellar', 'helm', 'wild', 'dark', '#4f3470', '#9a8654', null, 'dun', '산채를 지키는 한중의 장수']],
  ['yanpu', '염포', '', 'lu', 'hanjung', 30, 50, 81, 82, 'bow', 'fan', null, 6, 0, ['robe', 'scholar', 'goatee', 'pale', '#7250a0', '#dccb94', null, 'grey', '때를 기다리라고 말리는 신중한 책사']],
  // 마등군
  ['machao', '마초', '맹기', 'teng', 'muwi', 97, 88, 44, 26, 'spear', 'spear', 'charge', 13, 1, ['plate', 'plume', 'none', 'pale', '#cfd6dc', '#b8862f', '#e9e4d6', 'white', '사자 장식 투구를 쓴 서량의 젊은 맹장']],
  ['madai', '마대', '', 'teng', 'cheonsu', 82, 77, 62, 46, 'sword', 'saber', null, 8, 0, ['lamellar', 'helm', 'short', 'normal', '#8b8f78', '#b8935a', '#7c8068', 'brown', '마초의 사촌, 침착한 기병장']],
  ['pangde', '방덕', '영명', 'teng', 'muwi', 94, 80, 66, 42, 'sword', 'saber', 'charge', 11, 0, ['plate', 'cloth', 'short', 'normal', '#5c6378', '#e6e2d6', null, 'white', '흰말을 타고 관을 지고 다닌다는 장수']],
  ['mateng', '마등', '수성', 'teng', 'muwi', 83, 85, 56, 58, 'spear', 'spear', 'charge', 11, 1, ['plate', 'helm', 'white', 'normal', '#8a8f96', '#c7a45a', '#6f747c', 'white', '서량의 바람을 맞고 자란 흰 수염의 호걸']],
  ['hansui', '한수', '문약', 'teng', 'cheonsu', 73, 83, 81, 62, 'sword', 'saber', 'trick', 10, 0, ['lamellar', 'cloth', 'goatee', 'normal', '#7c8288', '#b5965c', null, 'black', '속을 쉽게 보이지 않는 서량의 늙은 여우']],
  ['yanxing', '염행', '언명', 'teng', 'cheonsu', 87, 73, 46, 34, 'spear', 'spear', 'charge', 9, 0, ['plate', 'helm', 'short', 'dark', '#73787f', '#a67c48', null, 'black', '젊은 마초를 창으로 눌렀다는 장수']],
  ['chenggongying', '성공영', '', 'teng', 'anjeong', 64, 73, 73, 66, 'sword', 'sword', 'hold', 7, 0, ['lamellar', 'helm', 'goatee', 'normal', '#868b90', '#bfa872', null, 'brown', '끝까지 곁을 지키는 한수의 심복']],
  ['maxiu', '마휴', '', 'teng', 'anjeong', 75, 67, 42, 36, 'spear', 'spear', null, 6, 0, ['lamellar', 'helm', 'none', 'normal', '#9297a0', '#c9b27a', null, 'white', '형 마초를 닮고 싶은 마등의 둘째']],
  // 아직 어디에도 속하지 않은 인재. 수색으로 찾는다. 제갈량은 유비가 융중을 세 번 찾아가야 만난다.
  ['zhugeliang', '제갈량', '공명', 'free', 'yangyang', 36, 92, 100, 96, 'bow', 'fan', 'trick', 12, 1, ['robe', 'fan-hat', 'goatee', 'pale', '#ece7da', '#3c5a63', null, 'white', '윤건을 쓰고 깃털 부채를 든 책사']],
  ['pangtong', '방통', '사원', 'free', 'gangha', 34, 80, 97, 84, 'bow', 'fan', 'trick', 10, 0, ['robe', 'scholar', 'wild', 'dark', '#6b5a7a', '#a89a6a', null, 'black', '못생겼지만 눈빛이 날카로운 책사']],
  ['dianwei', '전위', '', 'free', 'wan', 96, 60, 34, 26, 'sword', 'twinji', 'hold', 12, 1, ['light', 'bare', 'short', 'dark', '#4a3b38', '#b5623a', null, 'black', '쌍철극을 든 험상궂은 거한']],
  ['lvbu', '여포', '봉선', 'free', 'jinyang', 100, 86, 28, 14, 'spear', 'halberd', 'hunt', 16, 1, ['plate', 'phoenix', 'none', 'normal', '#7a2433', '#d8ab45', '#a02c34', 'red', '꿩 깃 두 개를 꽂은 금관, 방천화극']],
  ['gaoshun', '고순', '', 'free', 'habi', 87, 88, 60, 46, 'spear', 'spear', 'hold', 10, 0, ['plate', 'helm', 'none', 'normal', '#3e4148', '#a34a3a', '#33363c', 'black', '함진영을 이끄는 말 없는 장수']],
  ['chengong', '진궁', '공대', 'free', 'eop', 46, 76, 90, 82, 'bow', 'sword', 'trick', 8, 0, ['robe', 'scholar', 'goatee', 'normal', '#6a5560', '#b39a6a', null, 'brown', '굽히지 않는 여포의 책사']],
  ['huangyueying', '황월영', '', 'free', 'yangyang', 40, 66, 93, 84, 'bow', 'fan', null, 7, 0, ['robe', 'topknot', 'none', 'normal', '#7a6a3c', '#c96f3c', null, 'dun', '연노와 기계를 만드는 발명가']],
  ['diaochan', '초선', '', 'free', 'nakyang', 32, 44, 82, 76, 'sword', 'fan', null, 5, 0, ['robe', 'topknot', 'none', 'pale', '#b86a86', '#e8d2a0', null, 'white', '달도 숨는다는 춤꾼']],
  ['maliang', '마량', '계상', 'free', 'yangyang', 32, 56, 84, 90, 'bow', 'fan', null, 6, 0, ['robe', 'scholar', 'goatee', 'pale', '#6f7f78', '#e8e2d0', null, 'white', '눈썹이 희어 백미라 불리는 선비']],
  ['masu', '마속', '유상', 'free', 'yangyang', 64, 69, 85, 70, 'bow', 'sword', 'trick', 6, 0, ['robe', 'scholar', 'none', 'pale', '#7a8a80', '#cdbb88', null, 'brown', '병법 이야기를 좋아하는 재주 많은 아우']],
  ['menghuo', '맹획', '', 'free', 'geonnyeong', 89, 79, 40, 30, 'sword', 'club', 'charge', 10, 1, ['light', 'bare', 'wild', 'dark', '#8a4a2a', '#d8b04a', '#6a3a22', 'black', '일곱 번 잡혀도 다시 일어나는 남쪽의 왕']],
  ['zhurong', '축융', '', 'free', 'geonnyeong', 85, 71, 42, 36, 'spear', 'saber', 'hunt', 9, 1, ['light', 'topknot', 'none', 'dark', '#a8402c', '#e8b84c', null, 'red', '단도를 날리는 불의 신의 후손']],
  ['shamoke', '사마가', '', 'free', 'muryeong', 86, 60, 24, 14, 'sword', 'club', 'charge', 8, 0, ['light', 'bare', 'wild', 'red', '#5a4a30', '#a85a34', null, 'black', '쇠가시 몽둥이를 든 무릉 골짜기의 왕']],
  ['huatuo', '화타', '원화', 'free', 'habi', 30, 30, 89, 82, 'bow', 'fan', null, 8, 1, ['robe', 'cloth', 'white', 'normal', '#7a8a68', '#e0d6b4', null, 'dun', '약주머니를 메고 떠도는 이름난 의원']],
  ['caiyan', '채염', '문희', 'free', 'jinyang', 20, 40, 85, 86, 'bow', 'fan', null, 5, 0, ['robe', 'topknot', 'none', 'pale', '#7c6a92', '#e6d6ae', null, 'white', '초원에서 열두 해 고향을 그린 시인']],
  ['zuoci', '좌자', '원방', 'free', 'hapbi', 42, 50, 97, 40, 'bow', 'fan', 'trick', 11, 1, ['robe', 'cloth', 'white', 'normal', '#5f6f62', '#cfc29a', null, 'white', '한쪽 눈을 감고 웃는 도술 부리는 노인']],
];
const LK = ['body', 'hat', 'beard', 'skin', 'main', 'trim', 'cape', 'horse', 'note'];
const manOf = r => ({ id: r[0], name: r[1], zi: r[2], f: r[3], at: r[4], str: r[5], lead: r[6], int: r[7], pol: r[8], troop: r[9], weapon: r[10], habit: r[11], lv: 1, skills: kitOf(r[0]).skills, famous: !!r[13], look: Object.fromEntries(LK.map((k, i) => [k, r[14][i]])) });
// 판마다 처음 자리(세력 f와 성 at)가 다르다. 207년 판은 위의 줄에, 190년 판은 officers190.js의 SEATS190에 있다. 예전 저장의 자리는 world/small.js가 안다
const MEN207 = R.map(manOf), NEW190 = MEN190.map(manOf), SEAT190 = Object.fromEntries(SEATS190.flatMap(([f, at, , ids]) => ids.split(' ').map(id => [id, { f, at }]))), ALL190 = [...MEN207, ...NEW190].map(o => ({ ...o, ...SEAT190[o.id] }));
const mapOf = l => Object.fromEntries(l.map(o => [o.id, o])), MAP190 = mapOf(ALL190), MAP207 = { ...MAP190, ...mapOf(MEN207) };
// OFFICERS: 지금 판에 나오는 장수(190년 판은 백예순아홉 명, 다른 판은 백열아홉 명). OFFICER: 이름(id)으로 찾는 모든 장수. 판을 바꾸면 함께 바뀐다(맨 아래 onWorld)
export let OFFICERS = MEN207, OFFICER = MAP207;

export const HABIT = {
  charge: { name: '돌격형', desc: '물러나는 적을 끝까지 쫓음', gap: '불리한 땅으로 끌어들이기' },
  hold:   { name: '버티기형', desc: '상대가 지칠 때까지 기다림', gap: '궁병이나 연노로 먼저 움직이게 하기' },
  trick:  { name: '꾀보형', desc: '상대의 무장기가 차면 병사를 흩고, 가끔 물러나는 척함', gap: '병사를 흩은 틈에 돌격하기' },
  hunt:   { name: '사냥형', desc: '병사를 두고 상대 장수에게 곧장 달려듦', gap: '병사로 에워싸기' },
};
// 병종은 셋이다. 장수가 이끄는 병사는 100명까지 걷고, 넘는 병사는 같은 무기를 들고 말을 탄다(growth.js의 FOOT)
export const TROOP = {
  sword: { name: '칼방패병', short: '칼방패병', beats: ['bow'], weak: ['spear'] },
  spear: { name: '창병', short: '창병', beats: ['sword'], weak: ['bow'] },
  bow:   { name: '궁병', short: '궁병', beats: ['spear'], weak: ['sword'] },
};
// 호표기처럼 무장기로 부르는 말 탄 병사와 전투 실험장의 무리를 가리키는 말. 고를 수 있는 병종이 아니라서 늘어놓을 때(Object.keys)는 나오지 않는다
Object.defineProperty(TROOP, 'cav', { value: { name: '말 탄 병사', short: '말 탄 병사', beats: ['bow'], weak: ['spear'] } });

// 의형제와 가까운 동료. 의형제는 서로, 동료는 왼쪽 장수가 오른쪽 장수를 아끼는 사이.
export const SWORN = [['liubei', 'guanyu', 'zhangfei']];
const FRIENDS207 = {
  guanyu: ['guanping'], zhaoyun: ['zhangfei', 'liubei'], zhugeliang: ['huangyueying', 'pangtong', 'zhugejin'], guanping: ['guanyu', 'zhoucang'], zhoucang: ['guanyu', 'guanping'], mizhu: ['liubei'], jianyong: ['liubei'],
  machao: ['mateng', 'madai', 'pangde'], madai: ['machao'], huangzhong: ['weiyan', 'yanyan'], weiyan: ['huangzhong'], pangtong: ['zhugeliang', 'xushu'], fazheng: ['pangtong'], yanyan: ['zhangfei', 'huangzhong'],
  caocao: ['xiahoudun', 'guojia'], xiahoudun: ['xiahouyuan', 'caocao'], xuchu: ['dianwei', 'caocao'], dianwei: ['caocao', 'xuchu'], xunyu: ['guojia'], guojia: ['xunyu', 'caocao'], simayi: ['jiaxu'], jiaxu: ['simayi'],
  caoren: ['caohong', 'caocao'], caohong: ['caoren', 'caocao'], xuhuang: ['guanyu', 'zhangliao'], yujin: ['yuejin'], yuejin: ['yujin'], xiahouyuan: ['xiahoudun', 'zhanghe'], zhanghe: ['xiahouyuan'], pangde: ['machao', 'madai'],
  lvbu: ['zhangliao', 'diaochan'], zhangliao: ['guanyu', 'gaoshun'], gaoshun: ['lvbu', 'zhangliao'], chengong: ['lvbu'],
  sunquan: ['sunshangxiang', 'zhoutai'], zhouyu: ['lusu', 'xiaoqiao'], lusu: ['zhouyu', 'lvmeng'], zhoutai: ['sunquan'], ganning: ['lvmeng'], sunshangxiang: ['sunquan', 'liubei'], zhugejin: ['zhugeliang', 'lusu'],
  lvmeng: ['lusu', 'ganning'], luxun: ['lvmeng'], huanggai: ['chengpu', 'handang'], taishici: ['huanggai'], lingtong: ['lvmeng'], chengpu: ['huanggai', 'handang'], handang: ['huanggai', 'chengpu'], xusheng: ['dingfeng'], dingfeng: ['xusheng'],
  xushu: ['zhugeliang', 'pangtong'], huangyueying: ['zhugeliang'], diaochan: ['lvbu'],
  sunqian: ['liubei', 'jianyong'], liubiao: ['liuqi', 'caimao'], caimao: ['liubiao'], kuaiyue: ['liubiao'], wenpin: ['liubiao'], wangwei: ['liubiao'], yiji: ['liubei', 'liubiao'], huangzu: ['liubiao'], liuqi: ['liubiao', 'zhugeliang'], huojun: ['liubiao'], zhaofan: ['zhaoyun'], liuzhang: ['zhangren', 'huangquan'], zhangren: ['yanyan', 'liuzhang'], zhangsong: ['fazheng', 'mengda'], huangquan: ['liuzhang'], lengbao: ['zhangren'], liyan: ['huangquan'], mengda: ['fazheng', 'zhangsong'], wuyi: ['zhangren'], lihui: ['machao'], yongkai: ['menghuo'], zhanglu: ['zhangwei', 'yanpu'], zhangwei: ['zhanglu'], yangren: ['yangang', 'zhangwei'], yangang: ['yangren'], yanpu: ['zhanglu'], mateng: ['machao', 'madai', 'maxiu', 'hansui'], hansui: ['mateng', 'chenggongying'], yanxing: ['hansui'], chenggongying: ['hansui'], maxiu: ['machao', 'mateng'], chengyu: ['caocao', 'guojia'], xunyou: ['xunyu', 'caocao'], caopi: ['caozhen', 'caocao'], chenqun: ['xunyu', 'caopi'], caoxiu: ['caozhen', 'caocao'], zhongyao: ['xunyu'], lidian: ['yuejin', 'zhangliao'], liuye: ['manchong'], manchong: ['caocao'], zangba: ['caocao'], lvqian: ['caocao'], caozhen: ['caoxiu', 'caopi'], tianyu: ['liubei'], yanrou: ['tianyu'], caozhang: ['caopi', 'caocao'], zhangzhao: ['sunquan'], daqiao: ['xiaoqiao'], xiaoqiao: ['daqiao', 'zhouyu'], jiangqin: ['zhoutai'], chenwu: ['sunquan'], panzhang: ['sunquan'], kanze: ['huanggai'], maliang: ['zhugeliang', 'masu'], masu: ['maliang', 'zhugeliang'], menghuo: ['zhurong'], zhurong: ['menghuo'], huatuo: ['guanyu'], caiyan: ['caocao'],
};
export let FRIENDS = FRIENDS207; const FRIENDS_190 = { ...FRIENDS207, ...FRIENDS190 };
// 시작할 때부터 있는 은혜와 원한. who가 to(장수)와 그 세력에게 품은 마음.
const MARKS207 = [
  { who: 'lvbu', kind: 'grudge', to: 'liubei', why: '하비에서 붙잡혔을 때 유비가 살려 두지 말라고 함' },
  { who: 'guanyu', kind: 'favor', to: 'caocao', why: '떠돌던 시절에 조조가 귀하게 대접하고 보내 줌' },
  { who: 'sunquan', kind: 'grudge', to: 'huangzu', why: '아버지 손견이 황조와 싸우다 세상을 떠남' },
  { who: 'lingtong', kind: 'grudge', to: 'ganning', why: '감녕이 아직 황조의 장수였을 때 아버지 능조가 그와 싸우다 쓰러짐' },
  { who: 'zhangliao', kind: 'favor', to: 'guanyu', why: '하비에서 관우가 목숨을 살려 달라고 청해 줌' },
];
export let START_MARKS = MARKS207;
// 판이 바뀔 때마다 나오는 장수, 자리, 사이, 처음 마음을 함께 바꾼다
onWorld(() => { const n = WORLD === 'y190'; OFFICERS = n ? ALL190 : MEN207; OFFICER = n ? MAP190 : MAP207; FRIENDS = n ? FRIENDS_190 : FRIENDS207; START_MARKS = n ? MARKS190 : MARKS207; });
// 깃발에 쓰는 성씨 한자
export const HAN = { liubei: '劉', guanyu: '關', zhangfei: '張', zhaoyun: '趙', zhugeliang: '諸葛', guanping: '關', zhoucang: '周', mizhu: '糜', machao: '馬', huangzhong: '黃', weiyan: '魏', madai: '馬', pangtong: '龐', fazheng: '法', yanyan: '嚴', jianyong: '簡', caocao: '曹', xiahoudun: '夏侯', xuchu: '許', dianwei: '典', xunyu: '荀', guojia: '郭', simayi: '司馬', caoren: '曹', xuhuang: '徐', yujin: '于', caohong: '曹', xiahouyuan: '夏侯', zhanghe: '張', pangde: '龐', jiaxu: '賈', lvbu: '呂', zhangliao: '張', gaoshun: '高', chengong: '陳', yuejin: '樂', sunquan: '孫', zhouyu: '周', lusu: '魯', zhoutai: '周', ganning: '甘', sunshangxiang: '孫', zhugejin: '諸葛', lvmeng: '呂', luxun: '陸', huanggai: '黃', taishici: '太史', lingtong: '凌', chengpu: '程', handang: '韓', xusheng: '徐', dingfeng: '丁', xushu: '徐', huangyueying: '黃', diaochan: '貂', sunqian: '孫', liubiao: '劉', caimao: '蔡', kuaiyue: '蒯', wenpin: '文', wangwei: '王', yiji: '伊', huangzu: '黃', liuqi: '劉', hanxuan: '韓', jinxuan: '金', huojun: '霍', zhaofan: '趙', xingdaorong: '邢', liuzhang: '劉', zhangren: '張', zhangsong: '張', huangquan: '黃', lengbao: '冷', liyan: '李', mengda: '孟', wuyi: '吳', lihui: '李', yongkai: '雍', zhanglu: '張', zhangwei: '張', yangren: '楊', yangang: '楊', yanpu: '閻', mateng: '馬', hansui: '韓', yanxing: '閻', chenggongying: '成公', maxiu: '馬', chengyu: '程', xunyou: '荀', caopi: '曹', chenqun: '陳', caoxiu: '曹', zhongyao: '鍾', lidian: '李', liuye: '劉', manchong: '滿', zangba: '臧', lvqian: '呂', caozhen: '曹', tianyu: '田', yanrou: '閻', caozhang: '曹', zhangzhao: '張', daqiao: '喬', jiangqin: '蔣', chenwu: '陳', panzhang: '潘', kanze: '闞', xiaoqiao: '喬', maliang: '馬', masu: '馬', menghuo: '孟', zhurong: '祝融', shamoke: '沙', huatuo: '華', caiyan: '蔡', zuoci: '左', ...HAN190 };
