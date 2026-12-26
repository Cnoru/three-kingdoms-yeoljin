// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 190년 판의 장수: 새로 온 쉰 명과, 모든 장수 백예순아홉 명이 처음에 있는 자리.
// 이 파일은 아무것도 가져오지 않는다. officers.js, growth.js, kits.js, world/const.js가 저마다 제 몫을 가져다 붙인다.
// 207년 판과 예전 저장에는 새 장수가 나오지 않는다(world/start190.js와 world/small.js가 판마다 나올 사람을 정한다).

// ── 새 장수 ── 줄의 형식은 officers.js와 같다: [id, 이름, 자, 세력, 성, 무력, 통솔, 지력, 정치, 병종, 무기, 버릇, 1, 이름난 장수, 겉모습]
// 능력치는 30레벨의 모습이다. 겉으로 평범해 보이는 숨은 인재(아래 SEEN190)는 겉으로 보이는 만큼만 적는다
export const MEN190 = [
  // 군주
  ['dongzhuo', '동탁', '중영', 'dong', 'nakyang', 88, 82, 68, 30, 'sword', 'saber', 'charge', 1, 1, ['plate', 'helm', 'short', 'normal', '#6a2a34', '#c79a3f', '#5e1821', 'black', '검은 갑옷을 두른 몸집이 거대한 폭군']],
  ['yuanshao', '원소', '본초', 'shao', 'nampi', 72, 84, 70, 72, 'bow', 'bow', 'hold', 1, 1, ['plate', 'helm', 'goatee', 'normal', '#b98f2c', '#f0dc9a', '#e0b32e', 'white', '금빛 갑옷에 노란 망토를 두른 귀족']],
  ['yuanshu', '원술', '공로', 'yuan', 'wan', 64, 68, 74, 44, 'sword', 'sword', 'trick', 1, 1, ['lamellar', 'crown', 'goatee', 'pale', '#7a3a82', '#d9c27a', '#7d2a78', 'white', '자줏빛 비단을 두른 허영 많은 귀족']],
  ['gongsunzan', '공손찬', '백규', 'gong', 'bukpyeong', 86, 84, 64, 50, 'spear', 'spear', 'charge', 1, 1, ['plate', 'plume', 'short', 'normal', '#cfd3cc', '#8fa0ae', '#f4f4ee', 'white', '흰 갑옷에 흰 말을 탄 북쪽의 장수']],
  ['taoqian', '도겸', '공조', 'tao', 'habi', 32, 48, 64, 78, 'sword', 'fan', 'hold', 1, 0, ['robe', 'scholar', 'white', 'normal', '#857a66', '#b89a62', null, 'dun', '검은 관을 쓴 눈가가 처진 인자한 노인']],
  ['kongrong', '공융', '문거', 'rong', 'bukhae', 28, 46, 80, 88, 'bow', 'fan', null, 1, 0, ['robe', 'scholar', 'goatee', 'normal', '#7fa6c4', '#e6e0c8', null, 'white', '하늘빛 옷을 입은 눈이 반짝이는 선비']],
  ['kongzhou', '공주', '공서', 'zhou', 'heochang', 26, 38, 66, 68, 'sword', 'fan', null, 1, 0, ['robe', 'scholar', 'none', 'normal', '#7d8a76', '#c9c3a4', null, 'grey', '목이 길고 얼굴이 흰 이야기꾼']],
  ['wanglang', '왕랑', '경흥', 'lang', 'hoegye', 34, 46, 72, 80, 'sword', 'sword', 'hold', 1, 0, ['robe', 'scholar', 'short', 'normal', '#3c4c80', '#c2ad78', null, 'brown', '네모난 얼굴의 근엄한 태수']],
  ['liuyao', '유요', '정례', 'yao', 'geoneop', 56, 60, 60, 66, 'bow', 'sword', 'hold', 1, 0, ['lamellar', 'helm', 'short', 'normal', '#8aa67e', '#c9b678', '#b6cbaa', 'grey', '늘 이마를 찌푸린 조심스러운 자사']],
  ['liuyan', '유언', '군랑', 'yan', 'seongdo', 42, 68, 80, 80, 'spear', 'fan', 'trick', 1, 0, ['robe', 'crown', 'white', 'normal', '#a85c2a', '#e6cf96', '#8c4417', 'white', '눈을 반쯤 감은 흰 수염의 노인']],
  ['hanfu', '한복', '문절', 'han', 'eop', 30, 42, 54, 70, 'bow', 'fan', 'hold', 1, 0, ['robe', 'scholar', 'goatee', 'normal', '#b09868', '#7a6648', null, 'dun', '늘 땀을 닦는 겁 많은 관리']],
  ['sunjian', '손견', '문대', 'jian', 'jangsa', 92, 92, 74, 68, 'sword', 'saber', 'charge', 1, 1, ['plate', 'cloth', 'short', 'normal', '#8a4a30', '#d0a24a', '#b8322a', 'brown', '붉은 두건을 두르고 범의 눈을 한 장수']],
  ['yanbaihu', '엄백호', '', 'bai', 'ogun', 78, 69, 42, 30, 'sword', 'saber', 'charge', 1, 0, ['light', 'bare', 'wild', 'dark', '#a08c64', '#e8e2d2', null, 'black', '흰 범 가죽을 걸친 산적 두목']],
  ['qiaomao', '교모', '원위', 'mao', 'bokyang', 58, 60, 66, 62, 'spear', 'spear', 'trick', 1, 0, ['lamellar', 'helm', 'short', 'normal', '#5f6f85', '#b9ab86', null, 'dun', '푸른 잿빛 갑옷의 눈치 빠른 태수']],
  // 동탁군
  ['liru', '이유', '문우', 'dong', 'nakyang', 28, 70, 91, 74, 'sword', 'fan', 'trick', 1, 0, ['robe', 'scholar', 'goatee', 'pale', '#3a4540', '#3f6b4c', null, 'black', '볼이 꺼지고 차갑게 웃는 책사']],
  ['huaxiong', '화웅', '', 'dong', 'nakyang', 92, 80, 48, 28, 'spear', 'glaive', 'charge', 1, 1, ['plate', 'plume', 'short', 'dark', '#7a2c26', '#2a2422', '#3a1a18', 'black', '검은 깃 투구를 쓴 거인 장수']],
  ['lijue', '이각', '치연', 'dong', 'jangan', 80, 75, 44, 26, 'sword', 'saber', 'charge', 1, 0, ['lamellar', 'cloth', 'goatee', 'dark', '#6b4f36', '#8d8678', null, 'brown', '늑대 털깃을 두른 눈이 가는 장수']],
  ['guosi', '곽사', '', 'dong', 'jangan', 81, 71, 34, 22, 'sword', 'saber', 'charge', 1, 0, ['light', 'cloth', 'short', 'dark', '#6a5c4c', '#9a7a4a', null, 'dun', '밧줄을 어깨에 걸친 말 도둑 출신 장수']],
  ['xurong', '서영', '', 'dong', 'nakyang', 78, 72, 54, 40, 'spear', 'spear', 'hold', 1, 0, ['plate', 'helm', 'short', 'normal', '#575c62', '#8a8478', null, 'grey', '쇠빛 갑옷을 입은 말 없는 장군']],
  ['zhangji', '장제', '', 'dong', 'anjeong', 70, 66, 48, 36, 'sword', 'saber', null, 1, 0, ['lamellar', 'helm', 'white', 'normal', '#8f7a4a', '#6a5a3c', null, 'dun', '먼지 앉은 갑옷에 지친 웃음을 띤 노장']],
  ['zhangxiu', '장수', '', 'dong', 'anjeong', 84, 78, 58, 44, 'spear', 'spear', null, 1, 0, ['plate', 'helm', 'none', 'normal', '#40434d', '#b9bec6', null, 'black', '검은 갑옷을 입은 눈썹 짙은 젊은 장수']],
  // 원소군
  ['yanliang', '안량', '', 'shao', 'nampi', 94, 84, 44, 30, 'spear', 'glaive', 'charge', 1, 1, ['plate', 'helm', 'wild', 'normal', '#9a6f2c', '#e0c070', '#a8772a', 'brown', '눈썹이 굵고 큰 칼을 든 하북의 맹장']],
  ['wenchou', '문추', '', 'shao', 'nampi', 94, 83, 42, 28, 'spear', 'spear', 'charge', 1, 1, ['plate', 'helm', 'wild', 'dark', '#6a4a2c', '#b8893c', null, 'black', '검은 얼굴에 입이 큰 하북의 맹장']],
  ['xuyou', '허유', '자원', 'shao', 'nampi', 34, 58, 82, 62, 'sword', 'fan', 'trick', 1, 0, ['robe', 'scholar', 'goatee', 'normal', '#b08a2f', '#7a5a2a', null, 'dun', '옷깃을 풀어 헤치고 웃는 책사']],
  ['chunyuqiong', '순우경', '중간', 'shao', 'nampi', 70, 68, 48, 40, 'spear', 'spear', 'hold', 1, 0, ['lamellar', 'helm', 'goatee', 'red', '#5f6b4c', '#a08c58', null, 'brown', '코가 붉고 배가 나온 술 좋아하는 장수']],
  ['gaolan', '고람', '', 'shao', 'nampi', 79, 76, 56, 44, 'spear', 'spear', null, 1, 0, ['lamellar', 'helm', 'goatee', 'normal', '#5c7590', '#b84a3a', null, 'grey', '붉은 술 달린 창을 든 단정한 장수']],
  // 한복군
  ['tianfeng', '전풍', '원호', 'han', 'eop', 32, 70, 93, 84, 'bow', 'sword', 'hold', 1, 0, ['robe', 'cloth', 'goatee', 'normal', '#3f614c', '#a8a07c', null, 'dun', '지팡이로 땅을 치는 고집 센 선비']],
  ['jushou', '저수', '', 'han', 'eop', 36, 74, 86, 78, 'spear', 'fan', 'hold', 1, 0, ['robe', 'scholar', 'long', 'normal', '#3a4d7c', '#b8a878', null, 'brown', '이마가 넓고 차분한 선비']],
  ['shenpei', '심배', '정남', 'han', 'eop', 72, 78, 70, 64, 'bow', 'bow', 'hold', 1, 0, ['plate', 'helm', 'goatee', 'normal', '#54402e', '#a88a50', null, 'black', '광대뼈가 날카롭고 수염이 꼿꼿한 장수']],
  ['panfeng', '반봉', '', 'han', 'eop', 76, 60, 28, 22, 'sword', 'axe', 'charge', 1, 0, ['plate', 'helm', 'short', 'normal', '#c49a36', '#f0dc9a', '#8a5a2a', 'white', '금빛 갑옷에 큰 도끼를 멘 장수']],
  // 공손찬군
  ['gongsunyue', '공손월', '', 'gong', 'bukpyeong', 68, 60, 50, 44, 'bow', 'bow', 'charge', 1, 0, ['lamellar', 'plume', 'none', 'pale', '#b9c0c0', '#8fa0ae', '#f0f0ea', 'white', '흰 망토를 두른 앳된 얼굴의 장수']],
  ['tiankai', '전해', '', 'gong', 'bukpyeong', 67, 66, 56, 52, 'spear', 'spear', 'hold', 1, 0, ['lamellar', 'helm', 'short', 'normal', '#a5793a', '#6a5030', null, 'brown', '네모난 방패를 든 수수한 장수']],
  // 도겸군
  ['caobao', '조표', '', 'tao', 'sopae', 66, 61, 34, 32, 'sword', 'saber', 'hold', 1, 0, ['lamellar', 'helm', 'short', 'normal', '#8f4430', '#b08a5a', null, 'brown', '입술이 두껍고 늘 뚱한 장수']],
  ['chendeng', '진등', '원룡', 'tao', 'habi', 58, 76, 88, 82, 'bow', 'sword', 'trick', 1, 0, ['robe', 'topknot', 'none', 'normal', '#4a9c94', '#e0d8b0', null, 'grey', '소매를 걷어붙인 눈빛 빠른 관리']],
  // 공융군
  ['wuanguo', '무안국', '', 'rong', 'bukhae', 77, 54, 30, 26, 'sword', 'club', 'charge', 1, 0, ['light', 'topknot', 'none', 'normal', '#7a5a3a', '#4a4a4e', null, 'dun', '둥근 얼굴에 쇠망치를 든 거인']],
  // 공주군
  ['xushao', '허소', '자장', 'zhou', 'heochang', 22, 36, 80, 74, 'sword', 'fan', null, 1, 0, ['robe', 'scholar', 'long', 'normal', '#c6c6be', '#2a2a2c', null, 'white', '사람을 꿰뚫어 보는 흰 옷의 선비']],
  // 교모군
  ['baoxin', '포신', '', 'mao', 'bokyang', 76, 79, 68, 62, 'sword', 'saber', 'hold', 1, 0, ['lamellar', 'helm', 'short', 'normal', '#5e6a3a', '#b09a5a', null, 'brown', '찢어진 깃발을 든 믿음직한 장수']],
  // 손견군
  ['sunce', '손책', '백부', 'jian', 'jangsa', 94, 92, 70, 66, 'spear', 'spear', 'charge', 1, 1, ['plate', 'topknot', 'none', 'normal', '#b8402c', '#e0b04a', '#a82a20', 'white', '머리를 높이 묶고 환하게 웃는 젊은 장수']],
  ['zumao', '조무', '대영', 'jian', 'jangsa', 73, 63, 48, 42, 'sword', 'twin', null, 1, 0, ['lamellar', 'cloth', 'short', 'dark', '#7a4f34', '#c0392b', null, 'brown', '짧은 칼 두 자루를 찬 충직한 장수']],
  // 유요군, 엄백호군, 왕랑군
  ['zhangying', '장영', '', 'yao', 'yeogang', 64, 63, 46, 40, 'bow', 'saber', 'hold', 1, 0, ['lamellar', 'helm', 'goatee', 'normal', '#5a927f', '#a89a70', null, 'dun', '닻줄을 쥔 안절부절못하는 장수']],
  ['yanyu', '엄여', '', 'bai', 'ogun', 71, 54, 32, 24, 'spear', 'club', 'charge', 1, 0, ['light', 'bare', 'wild', 'normal', '#9a7a3c', '#3a2c20', null, 'brown', '범 꼬리 허리띠를 두른 큰소리꾼']],
  ['yufan', '우번', '중상', 'lang', 'hoegye', 46, 58, 83, 78, 'sword', 'fan', 'trick', 1, 0, ['robe', 'scholar', 'none', 'normal', '#a58a5e', '#e0d2a8', null, 'dun', '점치는 풀대를 쥔 턱이 뾰족한 선비']],
  ['heqi', '하제', '공묘', 'lang', 'hoegye', 76, 73, 62, 56, 'bow', 'bow', 'hunt', 1, 0, ['lamellar', 'plume', 'none', 'normal', '#2f8f8a', '#e6c04a', '#1f6f86', 'white', '물총새 깃으로 갑옷을 꾸민 멋쟁이']],
  // 원술군
  ['jiling', '기령', '', 'yuan', 'wan', 84, 74, 42, 32, 'spear', 'glaive', null, 1, 0, ['plate', 'helm', 'short', 'dark', '#54305e', '#9a8a5a', null, 'black', '세 갈래 큰 칼을 든 황소 같은 장수']],
  ['zhangxun', '장훈', '', 'yuan', 'sinya', 65, 69, 58, 54, 'spear', 'spear', 'hold', 1, 0, ['lamellar', 'helm', 'white', 'normal', '#6e3f58', '#c0aa78', null, 'grey', '흰 콧수염을 기른 점잖은 노장']],
  // 왕윤과 주인 없는 사람들
  ['wangyun', '왕윤', '자사', 'dong', 'nakyang', 26, 58, 82, 88, 'sword', 'sword', 'trick', 1, 0, ['robe', 'scholar', 'white', 'normal', '#7a2a26', '#1f1c1e', null, 'white', '상아 판을 쥔 눈가가 젖은 늙은 대신']],
  ['huangfusong', '황보숭', '의진', 'free', 'anjeong', 80, 92, 78, 70, 'bow', 'sword', 'hold', 1, 0, ['plate', 'helm', 'white', 'normal', '#7f6a3c', '#5a4a2c', null, 'brown', '횃불을 든 허리 곧은 백발 장군']],
  ['luzhi', '노식', '자간', 'free', 'bukpyeong', 62, 84, 86, 82, 'spear', 'sword', 'hold', 1, 0, ['robe', 'scholar', 'white', 'normal', '#4a6a50', '#b0a478', null, 'white', '키가 아주 큰 흰 수염의 선비 장군']],
  ['guanhai', '관해', '', 'free', 'bukhae', 85, 68, 32, 24, 'spear', 'saber', 'charge', 1, 0, ['light', 'cloth', 'wild', 'dark', '#9a8034', '#d8b23a', null, 'brown', '노란 두건에 팔을 드러낸 거인']],
  ['zhangyan', '장연', '', 'free', 'sangdang', 84, 82, 64, 48, 'sword', 'twin', 'hunt', 1, 0, ['light', 'cloth', 'goatee', 'dark', '#4a3c36', '#1f1c22', null, 'black', '머리에 제비 깃을 꽂은 날랜 두목']],
];

// ── 무장기 갈래(kits.js의 IN에 붙는다) ──
export const KIT190 = {
  blade: 'sunjian baoxin zumao zhangyan', spear: 'xurong zhangxiu wenchou gaolan sunce', guard: 'liuyao qiaomao chunyuqiong shenpei tiankai caobao zhangying zhangxun huangfusong', brute: 'dongzhuo huaxiong guosi yanliang panfeng wuanguo jiling guanhai',
  rider: 'gongsunzan lijue zhangji gongsunyue', archer: 'yuanshao heqi', sage: 'tianfeng jushou chendeng luzhi', schemer: 'yuanshu liuyan liru xuyou wangyun', civil: 'taoqian kongrong kongzhou wanglang hanfu', mystic: 'xushao yufan', nanman: 'yanbaihu yanyu',
};
// ── 성장(growth.js의 IN과 SEEN에 붙는다. 화면에 절대 나오지 않는다. 적지 않은 사람은 D) ──
export const RANK190 = {
  A: 'sunjian yanliang wenchou jushou sunce huangfusong',
  B: 'dongzhuo yuanshao gongsunzan liru huaxiong xurong zhangxiu tianfeng chendeng heqi luzhi zhangyan',
  C: 'yuanshu kongrong liuyan yanbaihu lijue guosi xuyou gaolan shenpei baoxin yufan jiling wangyun guanhai',
};
export const SEEN190 = { xurong: 'D', heqi: 'D', jushou: 'C' };

// ── 절개(world/const.js의 VIRTUE에 붙는다) ──
export const VIRTUE190 = {
  dongzhuo: 6, yuanshao: 6, yuanshu: 6, gongsunzan: 6, taoqian: 5, kongrong: 5, kongzhou: 3, wanglang: 3, liuyao: 5, liuyan: 6, hanfu: 1, sunjian: 6, yanbaihu: 3, qiaomao: 4,
  liru: 5, huaxiong: 4, lijue: 3, guosi: 3, xurong: 3, zhangji: 3, zhangxiu: 3, yanliang: 5, wenchou: 5, xuyou: 1, chunyuqiong: 4, gaolan: 3, tianfeng: 6, jushou: 6, shenpei: 6, panfeng: 4,
  gongsunyue: 6, tiankai: 5, caobao: 2, chendeng: 3, wuanguo: 4, xushao: 3, baoxin: 5, sunce: 6, zumao: 6, zhangying: 4, yanyu: 5, yufan: 4, heqi: 4, jiling: 5, zhangxun: 4,
  wangyun: 6, huangfusong: 5, luzhi: 6, guanhai: 2, zhangyan: 2,
};
// 시작할 때의 충성을 절개로 셈하지 않고 여기 적은 값으로 하는 사람
export const LOYAL190 = { wangyun: 33 };

// ── 깃발과 도장에 쓰는 성씨 ──
export const HAN190 = {
  dongzhuo: '董', yuanshao: '袁', yuanshu: '袁', gongsunzan: '公孫', taoqian: '陶', kongrong: '孔', kongzhou: '孔', wanglang: '王', liuyao: '劉', liuyan: '劉', hanfu: '韓', sunjian: '孫', yanbaihu: '嚴', qiaomao: '橋', liru: '李', huaxiong: '華', lijue: '李', guosi: '郭', xurong: '徐', zhangji: '張', zhangxiu: '張',
  yanliang: '顔', wenchou: '文', xuyou: '許', chunyuqiong: '淳于', gaolan: '高', tianfeng: '田', jushou: '沮', shenpei: '審', panfeng: '潘', gongsunyue: '公孫', tiankai: '田', caobao: '曹', chendeng: '陳', wuanguo: '武', xushao: '許', baoxin: '鮑', sunce: '孫', zumao: '祖', zhangying: '張', yanyu: '嚴', yufan: '虞', heqi: '賀',
  jiling: '紀', zhangxun: '張', wangyun: '王', huangfusong: '皇甫', luzhi: '盧', guanhai: '管', zhangyan: '張',
};

// ── 가까운 사이 ── 왼쪽이 오른쪽을 아낀다. 190년 판에서만 쓰고, 여기 있는 사람은 officers.js의 FRIENDS 대신 이 줄을 쓴다
export const FRIENDS190 = {
  dongzhuo: ['lvbu', 'liru'], liru: ['dongzhuo'], huaxiong: ['dongzhuo'], lijue: ['guosi', 'dongzhuo'], guosi: ['lijue'], xurong: ['dongzhuo'], zhangji: ['zhangxiu', 'lijue'], zhangxiu: ['zhangji', 'jiaxu'], jiaxu: ['zhangxiu', 'simayi'], wangyun: ['diaochan'], diaochan: ['wangyun', 'lvbu'],
  yuanshao: ['yanliang', 'wenchou'], yanliang: ['wenchou', 'yuanshao'], wenchou: ['yanliang', 'yuanshao'], xuyou: ['caocao', 'yuanshao'], chunyuqiong: ['yuanshao'], gaolan: ['zhanghe'], zhanghe: ['gaolan', 'xiahouyuan'], tianfeng: ['jushou'], jushou: ['tianfeng'], shenpei: ['tianfeng'], panfeng: ['hanfu'],
  gongsunzan: ['liubei', 'gongsunyue', 'luzhi'], gongsunyue: ['gongsunzan'], tiankai: ['gongsunzan', 'liubei'], liubei: ['gongsunzan', 'luzhi'], luzhi: ['liubei', 'gongsunzan'], huangfusong: ['luzhi'], zhangyan: ['gongsunzan'],
  taoqian: ['chendeng', 'mizhu'], caobao: ['taoqian'], chendeng: ['liubei', 'taoqian'], mizhu: ['liubei', 'taoqian'], zangba: ['taoqian'], kongrong: ['taishici', 'liubei'], taishici: ['kongrong', 'sunce'], wuanguo: ['kongrong'], xushao: ['liuyao'], baoxin: ['caocao', 'yujin'], yujin: ['baoxin', 'yuejin'],
  caocao: ['xiahoudun', 'guojia', 'baoxin', 'xuyou'], sunjian: ['huanggai', 'chengpu'], sunce: ['zhouyu', 'taishici', 'sunquan'], sunquan: ['sunce', 'sunshangxiang', 'zhoutai'], sunshangxiang: ['sunce', 'sunquan'], zhouyu: ['sunce', 'lusu', 'xiaoqiao'], daqiao: ['sunce', 'xiaoqiao'], zumao: ['sunjian'], chengpu: ['sunjian', 'huanggai', 'handang'], huanggai: ['sunjian', 'chengpu', 'handang'], handang: ['sunjian', 'huanggai', 'chengpu'],
  liuyao: ['xushao'], zhangying: ['liuyao'], yanbaihu: ['yanyu'], yanyu: ['yanbaihu'], wanglang: ['yufan'], yufan: ['wanglang'], jiling: ['yuanshu'], zhangxun: ['yuanshu', 'sunce'], liuyan: ['liuzhang'], liuzhang: ['liuyan', 'zhangren', 'huangquan'],
};
// ── 처음부터 품은 마음 ── 190년까지 있었던 일만. year는 그 일이 있던 해
export const MARKS190 = [
  { who: 'zhaoyun', kind: 'favor', to: 'liubei', year: 189, why: '북쪽에서 만난 유비의 됨됨이를 마음에 새겨 둠' },
  { who: 'chengong', kind: 'grudge', to: 'caocao', year: 189, why: '조조가 재워 준 은인 여백사의 식구를 벤 일을 잊지 못함' },
  { who: 'dongzhuo', kind: 'grudge', to: 'caocao', year: 189, why: '조조가 칼을 바치는 척하며 목숨을 노림' },
  { who: 'dongzhuo', kind: 'grudge', to: 'sunjian', year: 186, why: '손견이 군령을 어긴 동탁을 베어야 한다고 청한 적이 있음' },
  { who: 'baoxin', kind: 'favor', to: 'caocao', year: 189, why: '어지러운 세상을 바로잡을 사람은 조조라고 믿음' },
  { who: 'caocao', kind: 'favor', to: 'xushao', year: 184, why: '허소의 한마디로 이름이 널리 알려짐' },
  { who: 'luzhi', kind: 'grudge', to: 'dongzhuo', year: 189, why: '천자를 바꾸려는 동탁에게 홀로 맞섰다가 목숨을 잃을 뻔함' },
  { who: 'huangfusong', kind: 'grudge', to: 'dongzhuo', year: 189, why: '진창 싸움에서 뜻이 갈린 뒤로 동탁과 사이가 나쁨' },
  { who: 'wangyun', kind: 'grudge', to: 'dongzhuo', year: 189, why: '동탁이 천자를 제멋대로 갈아 치운 일을 용서하지 못함' },
  { who: 'yuanshu', kind: 'grudge', to: 'yuanshao', year: 189, why: '집안사람 원소만 떠받들어지는 것을 참지 못함' },
  { who: 'yuanshao', kind: 'grudge', to: 'dongzhuo', year: 189, why: '동탁과 칼을 뽑아 들고 맞선 뒤 낙양을 떠남' },
];

// ── 모두의 자리 ── [세력, 성, 해, 장수들]. 세력이 'free'면 그 성에서 찾아야 하는 사람이고, 해는 세상에 처음 나오는 해다
export const SEATS190 = [
  ['liu', 'pyeongwon', 190, 'liubei guanyu zhangfei jianyong'],
  ['cao', 'jinryu', 190, 'caocao xiahoudun xiahouyuan caoren caohong lidian yuejin'],
  ['jian', 'jangsa', 190, 'sunjian chengpu huanggai handang zumao'],
  ['dong', 'nakyang', 190, 'dongzhuo lvbu liru huaxiong xurong wangyun'],
  ['dong', 'jangan', 190, 'lijue guosi'],
  ['dong', 'anjeong', 190, 'zhangji zhangxiu'],
  ['dong', 'cheonsu', 190, 'jiaxu'],
  ['dong', 'jinyang', 190, 'zhangliao gaoshun'],
  ['shao', 'nampi', 190, 'yuanshao yanliang wenchou xuyou chunyuqiong gaolan'],
  ['han', 'eop', 190, 'hanfu zhanghe tianfeng jushou shenpei panfeng'],
  ['gong', 'bukpyeong', 190, 'gongsunzan zhaoyun gongsunyue tiankai'],
  ['rong', 'bukhae', 190, 'kongrong wuanguo'],
  ['mao', 'bokyang', 190, 'qiaomao baoxin'],
  ['zhou', 'heochang', 190, 'kongzhou xushao'],
  ['yuan', 'wan', 190, 'yuanshu jiling'],
  ['yuan', 'sinya', 190, 'zhangxun'],
  ['tao', 'habi', 190, 'taoqian mizhu chendeng'],
  ['tao', 'sopae', 190, 'zangba caobao'],
  ['biao', 'yangyang', 190, 'liubiao kuaiyue caimao'],
  ['biao', 'gangneung', 190, 'wenpin'],
  ['biao', 'gangha', 190, 'huangzu'],
  ['yao', 'geoneop', 190, 'liuyao'],
  ['yao', 'yeogang', 190, 'zhangying'],
  ['bai', 'ogun', 190, 'yanbaihu yanyu'],
  ['lang', 'hoegye', 190, 'wanglang yufan heqi'],
  ['yan', 'seongdo', 190, 'liuyan liuzhang zhangren huangquan'],
  ['yan', 'jadong', 190, 'wuyi lengbao'],
  ['yan', 'gangju', 190, 'yanyan'],
  ['lu', 'hanjung', 190, 'zhanglu zhangwei yangren yangang yanpu'],
  ['teng', 'muwi', 190, 'mateng pangde'],
  ['teng', 'geumseong', 190, 'hansui chenggongying'],
  // 찾아야 하는 사람
  ['free', 'bukhae', 190, 'taishici guanhai'], ['free', 'jangsa', 190, 'huangzhong'], ['free', 'bokyang', 190, 'chengong'], ['free', 'sopae', 190, 'huatuo'], ['free', 'muryeong', 190, 'jinxuan'], ['free', 'gyeyang', 190, 'zhaofan'], ['free', 'yeongneung', 190, 'xingdaorong'],
  ['free', 'geonnyeong', 190, 'yongkai'], ['free', 'yangyang', 190, 'wangwei yiji'], ['free', 'anjeong', 190, 'huangfusong'], ['free', 'bukpyeong', 190, 'luzhi'], ['free', 'sangdang', 190, 'zhangyan'],
  ['free', 'jinryu', 191, 'dianwei'], ['free', 'heochang', 191, 'xunyu'],
  ['free', 'heochang', 192, 'xunyou zhongyao'], ['free', 'bokyang', 192, 'chengyu'], ['free', 'sopae', 192, 'yujin'], ['free', 'gangju', 192, 'ganning'], ['free', 'bukhae', 192, 'sunqian'], ['free', 'habi', 192, 'zhangzhao'], ['free', 'bukpyeong', 192, 'tianyu'], ['free', 'nakyang', 192, 'diaochan'],
  ['free', 'yeonam', 193, 'xuchu'], ['free', 'bokyang', 193, 'manchong lvqian'], ['free', 'yeogang', 193, 'zhouyu'], ['free', 'bukpyeong', 193, 'yanrou'], ['free', 'geumseong', 193, 'yanxing'],
  ['free', 'heochang', 194, 'guojia'], ['free', 'sisang', 194, 'zhoutai jiangqin'], ['free', 'yeogang', 194, 'chenwu'], ['free', 'jangsa', 194, 'hanxuan'], ['free', 'jinryu', 194, 'caiyan'],
  ['free', 'suchun', 195, 'liuye lusu'], ['free', 'seongdo', 195, 'zhangsong'], ['free', 'muryeong', 195, 'shamoke'], ['free', 'yeonam', 195, 'zhoucang'], ['free', 'yeogang', 195, 'zuoci'], ['free', 'nakyang', 195, 'xuhuang'],
  ['free', 'sinya', 196, 'xushu weiyan'], ['free', 'yangyang', 196, 'huojun'], ['free', 'heochang', 196, 'chenqun'], ['free', 'jangan', 196, 'fazheng mengda'], ['free', 'yeogang', 196, 'daqiao xiaoqiao'],
  ['free', 'yeonam', 197, 'lvmeng'], ['free', 'wan', 197, 'liyan'], ['free', 'bokyang', 197, 'panzhang'],
  ['free', 'nakyang', 198, 'simayi'], ['free', 'yangyang', 198, 'pangtong zhugeliang huangyueying'], ['free', 'habi', 198, 'zhugejin xusheng'], ['free', 'hoegye', 198, 'kanze'], ['free', 'unnam', 198, 'menghuo zhurong'],
  ['free', 'ogun', 200, 'luxun lingtong'], ['free', 'yangyang', 200, 'maliang'], ['free', 'geonnyeong', 200, 'lihui'], ['free', 'yeogang', 201, 'dingfeng'], ['free', 'yangyang', 202, 'masu'],
  // 식구를 찾아오는 사람. 성은 식구에게 성이 하나도 없을 때 떠도는 고향이다
  ['free', 'ogun', 191, 'sunce'], ['free', 'geumseong', 193, 'machao'], ['free', 'geumseong', 195, 'madai'], ['free', 'sopae', 195, 'caoxiu caozhen'], ['free', 'gangha', 195, 'liuqi'], ['free', 'geumseong', 196, 'maxiu'], ['free', 'ogun', 197, 'sunquan'], ['free', 'eop', 198, 'guanping'], ['free', 'ogun', 199, 'sunshangxiang'],
  ['free', 'sopae', 200, 'caopi'], ['free', 'sopae', 202, 'caozhang'],
];
// 식구: 제 해가 되면 앞에 적힌 사람부터 보아, 성이 있는 세력에서 일하는 식구에게 스스로 간다
export const KIN190 = {
  sunce: ['sunjian'], sunquan: ['sunjian', 'sunce'], sunshangxiang: ['sunjian', 'sunce', 'sunquan'], machao: ['mateng'], madai: ['mateng', 'machao'], maxiu: ['mateng', 'machao'],
  caoxiu: ['caocao', 'caohong', 'caoren'], caozhen: ['caocao', 'caoren', 'caohong'], caopi: ['caocao', 'caozhen', 'caoxiu'], caozhang: ['caocao', 'caopi'], guanping: ['guanyu'], liuqi: ['liubiao'],
};
// 보물. at 지닌 장수, find 숨어 있는 성. 여기 없는 것은 world.js의 자리 그대로다
export const ITEMS190 = {
  jeokto: { at: 'lvbu' }, cheonggang: { find: 'nakyang' }, godong: { at: 'sunjian' }, jeokro: { find: 'gangha' }, chilseong: { at: 'dongzhuo' }, maengdeok: { find: 'jinryu' },
};
