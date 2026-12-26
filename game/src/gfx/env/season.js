// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 계절: 봄, 여름, 가을, 겨울. 땅의 물감, 풀과 잎의 색, 물빛, 하늘빛을 여기 한곳에서 정한다. three.js를 쓰지 않는다.
// 고르는 차례: Battlefield.create의 season → 주소의 ?season=winter (시험할 때) → 가을
import { SKY } from '../paint.js';

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const asked = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('season');
export const seasonOf = s => SEASONS.includes(s) ? s : SEASONS.includes(asked) ? asked : 'autumn';

// 땅거죽의 종류. 차례는 땅 무늬(assets/tex/g-*.webp)와 섞임 지도의 칸 차례다
export const SOIL = ['grass', 'lush', 'dirt', 'mud', 'snow', 'sand', 'rock', 'forest', 'paved', 'crop'];
// 종류마다 계절의 물감. 무늬 그림에서는 결만 쓰고 색은 이 물감으로 칠한다. white는 눈 덮인 풀밭과 흙의 색
const PAL = {
  spring: ['#b2a96c', '#99a25e', '#a98460', '#6f5d4e', '#e9eef4', '#d6b678', '#8f8981', '#8f8558', '#a99b86', '#7d9150'],
  summer: ['#b0a762', '#969a52', '#a57e58', '#6a5a4b', '#e9eef4', '#cbae78', '#8b867e', '#837a4c', '#a69884', '#647f42'],
  autumn: ['#baab6c', '#a5a35f', '#ab8c67', '#6f5b48', '#e9eef4', '#d2b074', '#92887c', '#9a9062', '#a89680', '#b58c40'],
  winter: ['#b3a283', '#9c9780', '#937a62', '#6f645b', '#c6cfdc', '#cdb990', '#8a8c94', '#75796b', '#a09a94', '#a8977a'],
};
// 풀 포기의 밑동, 끝, 마른 것, 그리고 땅의 촉촉한 풀밭이 차지하는 몫과 흙이 드러나는 몫
const GRASS = {
  spring: { base: '#566a30', tip: '#b0b95e', dry: '#c0b172', lush: .62, bare: .34, more: 1.1, flower: ['#fbf4e6', '#f0c33c', '#e07f8c', '#a99bdc'], crop: ['#6f8a34', '#b6c860'] },
  summer: { base: '#4c622b', tip: '#a1aa54', dry: '#b3ab60', lush: .70, bare: .26, more: 1.15, flower: ['#f7f1dc', '#eab42c', '#d9604a', '#8f86cc'], crop: ['#4c6f2c', '#93a94c'] },
  autumn: { base: '#86733c', tip: '#d6b868', dry: '#c49f5a', lush: .30, bare: .42, more: 1, flower: ['#efe0b8', '#e2a12a', '#c8553a', '#b58ab0'], crop: ['#7d5a24', '#c9983f'] },
  winter: { base: '#6f6048', tip: '#bfae88', dry: '#b09870', lush: .25, bare: .40, more: .55, flower: ['#d8d2c4', '#c8b48a', '#b09a80', '#b8b4bc'], crop: ['#8d7a56', '#c9b688'] },
};
// 물빛: 깊은 곳, 얕은 곳, 흰 붓질, 여울의 가운데
const WATER = { spring: ['#28486c', '#87a3a0', '#d9dfe6', '#4d8b98'], summer: ['#22426a', '#7c9c98', '#d6dfe4', '#437f90'], autumn: ['#29456a', '#97968e', '#cfc9dc', '#3b6284'], winter: ['#2c4364', '#93a5b8', '#dde4ec', '#5c86a2'] };
// 잎 물들이기: 그림마다 [어두운 잎, 가운데, 밝은 잎]. 없으면 그림 그대로
const LEAF = {
  spring: { oak: ['#2f4a22', '#688a35', '#b8cb63'], shrub: ['#38531f', '#6f9038', '#bccf66'], poplar: ['#35531f', '#78993a', '#c2d068'], willow: ['#45602a', '#8aa63f', '#d0d874'], bamboo: ['#33552a', '#6f9a3f', '#b9cf6c'], t1: ['#3c5a24', '#7b9a3c', '#c0d06a'], t2: ['#3f5c26', '#809c40', '#c6d272'], t5: ['#34562a', '#6b9440', '#b4cc6c'], t6: ['#3c5a24', '#7b9a3c', '#c0d06a'], t8: ['#365826', '#72943c', '#b9ca64'] },
  summer: { oak: ['#20401f', '#4a742f', '#93b14c'], shrub: ['#27471f', '#517a30', '#9ab651'], poplar: ['#23421e', '#4a712d', '#86a246'], willow: ['#304e28', '#5f8036', '#98ac50'], bamboo: ['#254a27', '#54863a', '#a0bf5c'], t1: ['#2c4a20', '#5f8234', '#a6b856'], t2: ['#304e22', '#668838', '#acba5a'], t5: ['#264822', '#527c34', '#98b254'], t6: ['#2c4a20', '#5f8234', '#a6b856'], t8: ['#284a22', '#587c32', '#9cb050'] },
  autumn: { oak: ['#7a3414', '#cf6d1c', '#f3b43e'], poplar: ['#86571a', '#d79a24', '#f7d364'], willow: ['#3f3c12', '#7d7220', '#b8a03a'], shrub: ['#6a4a1c', '#b58230', '#e6bd5c'], bamboo: ['#48551f', '#8d9438', '#ccc565'], t1: ['#5f5420', '#a08436', '#dcbc62'], t2: ['#575422', '#928638', '#d2ba60'], t8: ['#5c4a1c', '#a07432', '#d8a852'] },
  winter: { bamboo: ['#33503a', '#6b8a5c', '#a9ba8a'], shrub: ['#5a4a36', '#8f7a58', '#c2ae86'], fir: ['#22382e', '#46614c', '#7f9478'], willow: ['#6a5c3c', '#a08d5e', '#cdbd8c'] },
};
// 심는 이름 → 그림. 여러 개면 자리마다 골라 쓴다
const PLANT = {
  spring: { broad: ['oak', 'peach', 'oak', 'poplar'], round: ['peach', 'oak', 'peach'], pine: ['pine', 'fir', 'pine'], tall: ['pine', 'fir', 'oak'], willow: ['willow'], bamboo: ['bamboo'], bush: ['shrub'], poplar: ['poplar'], fir: ['fir'], bloom: ['peach'] },
  summer: { broad: ['oak', 'oak', 'poplar'], round: ['oak', 'poplar', 'oak'], pine: ['pine', 'fir', 'pine'], tall: ['pine', 'fir', 'oak'], willow: ['willow'], bamboo: ['bamboo'], bush: ['shrub'], poplar: ['poplar'], fir: ['fir'], bloom: ['oak'] },
  autumn: { broad: ['maple', 'oak', 'ginkgo', 'oak'], round: ['ginkgo', 'maple', 'oak'], pine: ['pine', 'fir', 'pine'], tall: ['pine', 'oak', 'maple', 'ginkgo'], willow: ['willow'], bamboo: ['bamboo'], bush: ['shrub'], poplar: ['poplar', 'ginkgo'], fir: ['fir'], bloom: ['maple'], lane: ['pine', 'ginkgo', 'fir', 'poplar', 'ginkgo', 'oak'] },
  winter: { broad: ['bare', 'bare', 'snowpine'], round: ['bare'], pine: ['snowpine', 'fir', 'snowpine'], tall: ['snowpine', 'fir', 'bare'], willow: ['bare', 'willow'], bamboo: ['bamboo'], bush: ['shrub'], poplar: ['bare'], fir: ['fir'], bloom: ['bare'] },
};
// 큰 풀의 이름 → 그림(cards.js의 WEED): weed 들판, marsh 물가, under 숲 밑, plume 억새밭
const HERB = {
  spring: { weed: ['t1', 't2', 't6', 't1', 't5', 't6'], marsh: ['t7', 't2', 't1'], under: ['t8', 't5', 't1'], plume: ['t2', 't1'] },
  summer: { weed: ['t1', 't2', 't1', 't5', 't2', 't6'], marsh: ['t7', 't2', 't7'], under: ['t8', 't5', 't8', 't2'], plume: ['t2', 't4'] },
  autumn: { weed: ['t3', 't1', 't3', 't2', 't3', 't4'], marsh: ['t7', 't4', 't3'], under: ['t8', 't3', 't8'], plume: ['t4'] },
  winter: { weed: ['t3', 't3', 't4'], marsh: ['t7', 't4'], under: ['t3'], plume: ['t4'] },
};
for (const k in HERB) Object.assign(PLANT[k], HERB[k]);
// 바람에 날리는 것
const DRIFT = { spring: ['#ffd4e2', '#fff2f4', '#f6b9cb'], summer: ['#8fb85a', '#5f8a3c', '#c9cf6a'], autumn: ['#e88a2c', '#c0392b', '#e9bd45'], winter: ['#ffffff', '#dfe8f2', '#b4c8de'] };

const RIM = { spring: '#aebf62', summer: '#8aa84c' };

const cache = {};
export function seasonSet(name) {
  return cache[name] ||= { name, snow: name === 'winter', bloom: name === 'spring', soil: PAL[name], grass: GRASS[name], water: WATER[name], leaf: LEAF[name], rim: RIM[name], plant: PLANT[name], drift: DRIFT[name] };
}
// 심는 이름과 자리로 그림 이름을 고른다. 같은 자리는 언제나 같은 나무다
export const plantArt = (S, k, r) => { const l = S.plant[k] || S.plant.broad; return l[Math.min(l.length - 1, Math.floor(r * l.length))]; };

// 때와 날씨(noon, late, overcast, dusk)와 계절 → 빛(paint.js의 SKY와 같은 모양). side: 성이 있으면 1(오른쪽)이나 -1, 성벽 앞면이 볕을 받게 해를 반대쪽에 둔다
const COLD = {
  noon: { ...SKY.day, sun: [-.5, .7, -.5], col: [.96, .89, .80], top: [.42, .48, .60], bot: [.37, .39, .43], shadow: .6, fog: [1.4, .0028, .04], fogCol: [.76, .78, .82], grade: SKY.snow.grade },
  late: { ...SKY.late, col: [1.14, .86, .62], top: [.42, .46, .60], bot: [.37, .35, .38], fogCol: [.80, .70, .62] },
  dawn: { ...SKY.dawn, col: [1.24, .93, .70], top: [.44, .47, .60], bot: [.40, .37, .41], fogCol: [.85, .75, .70] },
  overcast: SKY.snow, dusk: { ...SKY.dusk, col: [1.34, .82, .54], top: [.40, .39, .56], bot: [.36, .29, .38], fogCol: [.78, .56, .50] },
};
const DUSK = { ...SKY.dusk, col: [1.36, .91, .60], top: [.40, .375, .50], bot: [.37, .29, .32] };   // 전장의 저녁: 땅이 온통 주황이면 붉은 군대가 묻힌다
export function skyOf(mood, S, side = 0) {
  const m = { ...(S.snow ? COLD[mood] : { noon: SKY.day, late: SKY.late, overcast: SKY.overcast, dusk: DUSK, dawn: SKY.dawn }[mood]) }; if (side) m.sun = [-side * Math.abs(m.sun[0]), m.sun[1], m.sun[2]]; return m;
}
// 때와 날씨 → 먼 산 그림의 이름
export const farOf = (mood, S) => S.snow && mood !== 'dusk' ? 'snow' : { dawn: 'dawn', noon: 'day', late: 'dawn', overcast: S.snow ? 'snow' : 'day', dusk: 'dusk' }[mood];
