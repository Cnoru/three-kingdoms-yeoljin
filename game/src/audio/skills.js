// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 무장기의 소리표. 한 줄은 [소리 이름, 크기, 늦춤(초)]이고 이름은 manifest.js의 것이다.
// 무장기마다의 제 소리는 gfx/fx/kits.js의 SND(터질 때)와 SND_AT(달려들고, 치고, 내려앉을 때)에 있다. 여기에는 거기에 없는 처음 스물네 가지와, 모두가 함께 쓰는 준비와 맞는 순간의 소리가 있다.
// 지키는 것: 한 순간에 셋을 넘지 않고 하나만 크게(1), 나머지는 .8 아래로. 서로 .04초보다 가깝게 붙이거나 .1초 넘게 띄운다.

// 준비 동작(.27초): 바람이 차오르는 소리에 얹어서 무엇을 쓰는지 먼저 귀로 알린다
// 던지는 창과 불붙인 화살은 갈래(el)와 준비가 달라서 따로 적는다
export const READY = { tuchang: [['armor', .8]], saho: [['armor', .8]], hwajeon: [['bow-draw', 1]], bulhwasal: [['bow-draw', 1]], arrow: [['bow-draw', 1]], blade: [['sword-draw', .5]], cavalry: [['horse-snort', .8]], rock: [['armor', .6]], shield: [['armor', .8]], drum: [['drum-rim', .7]], water: [['splash', .5]] };

// 터지는 순간
export const RELEASE = {
  // 꿰뚫는 것
  yongdam: [['gallop-by', 1], ['wind-slash', .8, .04], ['spear', .6, .12]], baekbo: [['arrow-great', 1], ['strike-last', .5, .04]], cheolgi: [['cav-rush', 1], ['gallop-by', .6, .04], ['crowd-charge', .5, .15]], hwaryong: [['fire-wave', 1], ['dragon', .7, .04]], gyeokryu: [['water-wave', 1], ['gallop-by', .5, .04]], pacheon: [['arrow-great', 1], ['arrow-great', .6, .11], ['arrow-shield', .7, .22]],
  // 쓸어버리는 것
  cheongryong: [['blade-sweep', 1], ['dragon', .8, .04]], samo: [['whirl', 1], ['wind-slash', .5, .3]], cheonha: [['blade-sweep', 1], ['roar-wave', .7, .04]], maengho: [['slam', 1], ['tiger', .8, .04]], banwol: [['swing-big', 1], ['swing', .7, .12]], hoecheon: [['wind-slash', 1], ['whirl', .7, .04]], hotong: [['roar-wave', 1], ['thunder-far', .6, .2]],
  // 하늘에서 떨어지는 것: 떨어질 때마다의 소리는 아래 DROP
  nakroe: [['thunder-far', .9], ['whirl', .5, .05]], eophwa: [['fire-burst', 1], ['fire-wave', .7, .12], ['crowd-panic', .5, .5]], hwasalbi: [['volley', 1], ['arrow-rain', .9, .15]], nakseok: [['rock', .8], ['thunder-far', .7, .05]], yuseong: [['meteor', 1], ['fire-wave', .5, .15]], hyeonhok: [['spirit', 1], ['wind-slash', .3, .04]],
  // 돕는 것
  indeok: [['heal', 1], ['banner', .7, .04], ['crowd-cheer', .6, .5]], gomu: [['drum-buff', 1], ['crowd-charge', .5, .7]], cheolbyeok: [['shield-up', 1], ['shield', .7, .12]], jilpung: [['wind-slash', .8], ['gallop-by', .7, .04], ['horse-snort', .7, .25]], cheongnang: [['heal', 1], ['bells', .5, .12]],
};

// 맞는 순간: 터지는 소리가 이미 크게 났으므로 짧게 부딪히는 소리만 낸다. 물결과 돌진은 .1초마다 알려 오므로 셋째 수(초)만큼 사이를 둔다
export const BUMP = { fire: ['fire-burst', .5, .32], water: ['splash', .9, .13], cavalry: ['cav-impact', .8, .2], rock: ['rock', .5, .22], arrow: ['pierce-hit', .8, .1], roar: ['fall', .8, .12], spirit: ['fall', .5, .4] };
// 하늘에서 떨어지는 것이 땅에 닿을 때마다. 여럿이면 돌아가며
export const DROP = { lightning: ['lightning', 1, .1], rock: ['rock', 1, .1], meteor: ['meteor', .95, .14], arrow: [['arrow-ground', 'arrow-shield'], .85, .07], fire: [['arrow-ground', 'arrow-shield', 'arrow-ground', 'fire-burst'], .7, .08] };

// 새 모양의 무장기가 알려 주는 사건의 바탕 소리. 무장기마다의 소리(SND_AT)가 있으면 그것이 먼저다. last는 잇달아 치는 기술의 마지막 한 방
export const MOVES = { rush: [['gallop-by', 1]], hunt: [['arrow-great', 1]], strike: [['strike', 1]], last: [['strike-last', 1]], leap: [['leap-up', 1]], land: [['leap-land', 1]], zig: [['gallop-by', .8], ['wind-slash', .7, .04]], turn: [['swing-big', .9]], self: [['shield-up', .8], ['drum-buff', .7, .05]],
  // 상태와 땅에 남는 것(gfx/fx/states.js의 바탕 그림과 짝)
  taunt: [['roar-wave', 1], ['drum-mid', .7, .06]], part: [['wind-slash', 1], ['crowd-charge', .5, .08]], wall: [['earth-crack', 1], ['rock', .7, .06]], fire: [['fire-wave', 1], ['fire-burst', .7, .06]], bar: [['spear', .8]], call: [['drum-rim', .8], ['crowd-charge', .8, .08]], gone: [['wind-slash', .3]], charm: [['spirit', 1], ['bells', .7, .05]],
  decoy: [['spirit', .9]], hide: [['wind-slash', .6], ['spirit', .5, .04]], seen: [['spirit', .4]], blink: [['wind-slash', 1], ['spirit', .6, .05]], bolt: [['lightning', 1]], storm: [['whirl', 1], ['wind-slash', .6, .05]], device: [['shield', .8], ['armor', .7, .06]], shoot: [['bow-shot', .55]], barrage: [['bow-draw', .9]], wave: [['volley', .7]], zone: [['banner', 1], ['drum-rim', .8, .06]],
  seal: [['gong', .5], ['spirit', .7, .04]], mark: [['pierce-hit', .7], ['drum-rim', .7, .05]], burst: [['strike-last', 1], ['cleave-low', .8, .04]], vuln: [['gong', .4], ['armor', .7, .04]], hook: [['chain', 1], ['whirl', .5, .06]], back: [['gallop-by', .8]], shield: [['shield-up', 1]], undying: [['drum-big', 1], ['roar-wave', .7, .05]],
  // 새 모양의 바탕(제 소리가 없을 때만)
  push: [['cav-rush', .8], ['shield', .8, .08]], shot: [['arrow-great', 1]], gust: [['wind-slash', 1], ['whirl', .6, .05]], swing: [['swing-big', 1], ['cleave-low', .7, .04]], smash: [['slam', 1], ['earth-crack', .7, .04]], lob: [['whirl', .7]], cross: [['blade-sweep', 1], ['wind-slash', .6, .06]], lanes: [['spear', 1], ['wind-slash', .7, .05]], snake: [['whirl', .9]], curve: [['volley', .9]], slit: [['earth-crack', .9], ['blade-sweep', .8, .06]], orbit: [['spirit', .8]], star1: [['meteor', 1]], flood: [['water-wave', 1]], flit: [['blade-sweep', .8]],
  quake: [['earth-crack', 1], ['slam', .8, .04]], star: [['wind-slash', 1], ['cleave-big', .6, .06]], belt: [['earth-crack', 1], ['spear', .8, .08]], dance: [['bells', .7]], beasts: [], converge: [['cav-rush', 1], ['cav-impact', .8, .4]], link: [['chain', .8]], jerk: [['chain', .5]], ward: [['spirit', .8]], leash: [['chain', .9]], toss: [['swing-big', .9], ['slam', .8, .5]], thorn: [['pierce-hit', .5]], rake: [['whirl', .7]], prey: [['drum-rim', .6]], root: [['earth-crack', .6]], pin: [['pierce-hit', .8]], walk: [['spirit', .5]], venom: [['pierce-hit', .5]], haste: [['drum-buff', .7]], band: [['drum-buff', .8]], cleanse: [['bells', .6]], sleep: [['zither', .8]] };
