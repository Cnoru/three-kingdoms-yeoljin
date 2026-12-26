// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 녹음 원본 목록과 자르는 값. 모두 CC0(누구나 자유롭게 써도 됨)이다. 원본 파일은 게임에 넣지 않는다(rec.mjs 참고).
const fs = (id, title, by) => ({ file: `fs/${id}/${id}.mp3`, title, by, at: `https://freesound.org/s/${id}/`, from: 'Freesound' });
const lib = (id, title, by) => ({ file: `lib/fs${id}.mp3`, title, by, at: `https://freesound.org/s/${id}/`, from: 'Freesound' });
const ken = (pack, f) => ({ file: `kenney/${pack}/${f}.ogg`, title: f, by: 'Kenney', at: `https://kenney.nl/assets/${pack}`, from: 'Kenney' });
// 악기 녹음 두 묶음(음악에도 쓴다). 원본은 music/raw 아래에 musicraw.mjs가 받아 둔 것을 함께 쓴다
const vs = (repo, dir, f) => ({ file: `../music/raw/${repo}/${dir}/${f}.wav`, title: f, by: 'Versilian Studios', at: `https://github.com/sgossner/${repo === 'VSCO' ? 'VSCO-2-CE' : 'VCSL'}`, from: repo }), ID = 'Idiophones/Struck Idiophones/', MB = 'Membranophones/Struck Membranophones/', GD = 'VSCO 1 Percussion/drums/other/ethnic/giant/', DT = 'Chordophones/Zithers/Dan Tranh/';
// 카드 팩의 같은 소리 다섯 벌을 앞이름-0 … 앞이름-4로 한꺼번에 적는다
const five = (name, f, make) => Object.fromEntries([0, 1, 2, 3, 4].map(i => [`${name}-${i}`, make(`${f}_00${i}`, i)]));
export const SRC = {
  // 전투
  clash: fs(568790, 'sword against sword.wav', 'Fenodyrie'), viking: fs(376646, 'Vikings in battle (swords crossing, shields bashing, men yelling)', 'DeadVDI'), bodyfall: fs(504626, 'BODY FALL - V HVY - DIRT', 'leonelmail'),
  riot: fs(438414, 'G29-54-Men Yell Riot.wav', 'craigsmith'), cheer: fs(479969, 'R29-46-Men Yell and Cheer at Sporting Event.wav', 'craigsmith'), panic: fs(491405, 'Crowd in panic', 'IENBA'),
  herd: fs(479808, 'R24-11-Horses Approaching From Distance.wav', 'craigsmith'), march: fs(480656, 'R16-15-Army Marching.wav', 'craigsmith'), puddle: fs(531566, 'puddle footsteps.wav', 'patchytherat'),
  arrowwood: fs(534956, 'ARROW_WOOD_IMPACT_SINGLE_ARCHERY_01', 'JoeDinesSound'), loose: fs(394180, 'Arrow Loose and Flyby', 'saturdaysoundguy'), gong: fs(585920, '22 in. Asian Gong .wav', 'tec_studio'),
  tree: fs(139952, 'A Tree Falling Down.wav', 'ecfike'), bricks: fs(567249, 'Bricks/Stones/Rocks/Gravel Falling', 'iwanPlays'), crate: fs(66780, 'Crate Break 4.wav', 'kevinkace'),
  firewhoosh: lib(244926, 'fire-whoosh.wav', 'hnhnh'), flame: lib(592572, 'Flame Burst', 'magnuswaker'), crackle: lib(483311, 'R09-67-Small Crackling Fire.wav', 'craigsmith'),
  // 날씨와 철
  thunder: fs(446753, 'Heavy Thunder Strike - no Rain - QUADRO.wav', 'BlueDelta'), rain: fs(167034, 'Light Rain', 'soundrecorder7'), arctic: fs(117136, 'Wind__Artic__Cold.wav', 'cobratronik'), steppe: fs(167684, 'Strong wind blowing in the plain in Anatolia (Turkey)', 'felix.blume'),
  stream: fs(433589, 'Stream River Water Up Close', 'jackthemurray'), birds: fs(385280, 'sfx_amb_forest_spring_afternoon-01.wav', 'bajko'), crickets: fs(175020, 'AMBIENCE NIGHT FIELD CRICKET 01.wav', 'sengjinn'),
  ...five('plate', 'impactPlate_light', f => ken('impact-sounds', f)), ...five('plateheavy', 'impactPlate_heavy', f => ken('impact-sounds', f)), ...five('woodheavy', 'impactWood_heavy', f => ken('impact-sounds', f)), ...five('punch', 'impactPunch_medium', f => ken('impact-sounds', f)), ...five('mining', 'impactMining', f => ken('impact-sounds', f)), ...five('softmed', 'impactSoft_medium', f => ken('impact-sounds', f)), ...five('grass', 'footstep_grass', f => ken('impact-sounds', f)),
  knife: ken('rpg-audio', 'knifeSlice2'), leather: ken('rpg-audio', 'dropLeather'),
  // 장수의 칼과 무장기
  tubes: fs(263595, 'swoosh.wav', 'PorkMuncher'),
  airs: fs(611766, 'Sword Swings.mp3', 'Sam300Productions'),
  airone: fs(471097, 'Knife/sword swing', 'spycrah'),
  combat: fs(535359, 'Combat Whooshes', 'EminYILDIRIM'),
  lows: fs(507470, 'Several low fast swooshes.aiff', 'Danjocross'),
  staff: fs(60010, 'Multi-Swing Bamboo Staff Weapon Attack', 'qubodup'),
  bamboo: fs(855844, 'Whoosh - Long Bamboo stick - OS ST 13', 'Sadiquecat'),
  deep: fs(475135, 'FX - Swoosh - Low Pitch', 'bolkmar'),
  heavywind: fs(730959, 'Heavy Whoosh', 'SoundBiterSFX'),
  stabs: fs(259542, 'stabs.wav', 'nicktermer'),
  melon: fs(207806, 'Impact_Melon_with_target.wav', 'DaleT92'),
  swede: fs(385966, 'Large Swede Stab with Whoosh.wav', 'minituffy'),
  gore: fs(323525, 'Bloody Blade.wav', 'Kreastricon62'),
  whiz: fs(789222, 'Fly-by whiz SFX (subsonic)', 'modusmogulus'),
  twang: fs(394186, 'Slingshot Fly by 2.wav', 'saturdaysoundguy'),
  gallop: fs(564628, 'Single Horse Galopp', 'D4XX'),
  gallop2: fs(675421, 'S01-03_Foley horse gallops in with bridle jingle; dirt.wav', 'craigsmith'),
  // 짐승과 하늘과 땅
  bolt: fs(840628, 'Closeup Thunder Strike 01', 'loganzsound'),
  bolt2: fs(434359, 'Close lightning strike 2018 07 07', 'csengeri'),
  tiger: fs(263115, 'Tiger Roar', 'lauramellis'),
  lions: fs(69571, 'Lions two.mp3', 'Bidone'),
  lion: fs(69572, 'Lion roaring.mp3', 'Bidone'),
  drake: fs(85568, 'DRAGON_ROAR.wav', 'JoelAudio'),
  dino: fs(320345, 'Dino Hiss Dragon Roar', '999999990'),
  gust: fs(683096, 'Woosh', 'florianreichelt'),
  surf: fs(376801, 'Crashing Waves into Rocks 2', 'amholma'),
  plunge: fs(320330, 'jump into water splash sound.wav', 'NIkhill Kumar'),
  temple: fs(668647, 'temple_bell_002.wav', 'tec_studio'),
  daitoku: fs(131348, 'Bell at Daitokuji temple,kyoto.wav', 'nahmandub'),
  chains: fs(734608, 'Chains - heavy', 'Vrymaa'),
  tinybell: fs(323731, 'tiny bell3.wav', 'Reitanna'),
  flag: fs(448975, 'flag.wav', 'GeorgeHopkins'),
  fabric: fs(701647, 'Fabric Flapping', 'IENBA'),
  bonfire: fs(186374, 'Bonfire Being Lit', 'samararaine'),
  grind: fs(95007, 'stonegrind1.mp3', 'j1987'),
  quake: fs(222521, 'Cracking Earthquake (cracking soil, cracking stone)', 'uagadugu'),
  flames: fs(395038, 'Flamethrower_Weapon_Short_Medium_Bursts.wav', 'AslakHostaker'),
  warcry1: fs(521830, 'Middle Ages War Cry.wav', 'joelcarrsound'),
  warcry2: fs(521832, 'Middle Ages War Cry 2.wav', 'joelcarrsound'),
  howl: fs(265554, 'Studio roar', 'AugustSandberg'),
  paper: fs(428338, 'Underlining Stroke on Paper', 'zembacraftworks'),
  brushwhisk: fs(391442, 'Paint Brush Whoosh.wav', 'saturdaysoundguy'),
  heavygallop: fs(479722, 'R13-50-Horse Heavy Gallop.wav', 'craigsmith'),
  // 북, 징, 거문고(악기 녹음)
  'giant-1': vs('VSCO', GD + 'mallet', 'EthnicLargeMallet_hit_ff_1'), 'giant-2': vs('VSCO', GD + 'mallet', 'EthnicLargeMallet_hit_ff_2'), 'giant-3': vs('VSCO', GD + 'sticks', 'EthnicLargeSticks_hit_fff_1'), 'giant-4': vs('VSCO', GD + 'mallet', 'EthnicLargeMallet_hit_f_1'), 'giant-5': vs('VSCO', GD + 'sticks', 'EthnicLargeSticks_hit_f_1'), 'giant-6': vs('VSCO', GD + 'sticks', 'EthnicLargeSticks_hit_f_2'),
  'bass-1': vs('VCSL', MB + 'Bass Drum 3 - Legacy', 'bdrum_fff_rr1'), 'bass-2': vs('VCSL', MB + 'Bass Drum 3 - Legacy', 'bdrum_fff_rr2'), 'hand-1': vs('VCSL', MB + 'Frame Drum', 'HDrumL_Hit_v3_rr1_Sum'), 'hand-2': vs('VCSL', MB + 'Frame Drum', 'HDrumL_Hit_v3_rr2_Sum'),
  'tamtam-3': vs('VCSL', ID + 'Gong 1', 'gong_fff'), 'tamtam-2': vs('VCSL', ID + 'Gong 1', 'gong_f'), 'tamtam-1': vs('VCSL', ID + 'Gong 1', 'gong_p'), 'crash-1': vs('VCSL', ID + 'Clash Cymbals 1', 'cymbal_crash1_ff2'), 'crash-2': vs('VCSL', ID + 'Clash Cymbals 1', 'cymbal_crash1_short1'), 'swell': vs('VCSL', ID + 'Suspended Cymbal 1', 'susCymb1_cresc_2s'), 'anvil-1': vs('VCSL', ID + 'Anvil', 'Anvil_Hit1_v3_rr1_Mid'), 'anvil-2': vs('VCSL', ID + 'Anvil', 'Anvil_Hit2_v3_rr1_Mid'),
  ...Object.fromEntries(['B1_ff_1', 'C#2_ff_1', 'D#2_ff_1', 'F#2_ff_1', 'G#2_ff_1', 'B2_ff_1', 'C#3_ff_1', 'D#3_ff_1', 'F#3_ff_1', 'G#3_ff_1', 'B3_ff_1', 'C#4_ff_1'].map(n => [`tranh-${n.split('_')[0]}`, vs('VCSL', DT + 'Normal', n)])), ...Object.fromEntries(['B1', 'C#2', 'D#2', 'F#2', 'G#2', 'B2', 'C#3', 'D#3', 'F#3', 'G#3', 'B3'].map(n => [`tranhv-${n}`, vs('VCSL', DT + 'Vibrato', n + '_vib_mf_1')])),
  // 어깨에 메는 북(mid), 톰의 테를 친 것(rim), 아주 낮은 큰북(boom), 작은 손북(small), 손종(chime), 한 음씩 분 호른과 트롬본과 튜바
  ...Object.fromEntries(['fff_rr1', 'fff_rr2', 'ff_rr1', 'ff_rr2', 'ff_rr3'].map((f, i) => [`mid-${i + 1}`, vs('VCSL', MB + 'Legacy Toms/tenor_higher', 'tenorH_' + f)])), 'rim-1': vs('VCSL', MB + 'Tom 1', 'TomH_rimS_v4_rr1_Mid'), 'rim-2': vs('VCSL', MB + 'Tom 2', 'TomL_rimS_v4_rr1_Mid'), 'rim-3': vs('VCSL', MB + 'Tom 1', 'TomH_rimS_v4_rr2_Mid'), 'rim-4': vs('VCSL', MB + 'Tom 2', 'TomL_rimS_v4_rr2_Mid'),
  'boom-1': vs('VCSL', MB + 'Bass Drum 1', 'BDrumNew_hit_v7_rr1_Sum'), 'boom-2': vs('VCSL', MB + 'Bass Drum 1', 'BDrumNew_hit_v7_rr2_Sum'), 'small': vs('VCSL', MB + 'Frame Drum', 'HDrumS_Hit_v3_rr1_Sum'), 'chime-D': vs('VCSL', ID + 'Hand Chimes', 'sus_D5_r01_main'), 'chime-E': vs('VCSL', ID + 'Hand Chimes', 'sus_E5_r01_main'), 'chime-A': vs('VCSL', ID + 'Hand Chimes', 'sus_A#5_r01_main'), 'chime-C': vs('VCSL', ID + 'Hand Chimes', 'sus_C6_r01_main'),
  'fhorn-D': vs('VSCO', 'Brass/F Horn/sus', 'MOHorn_sus_D2_v3_1'), 'fhorn-A': vs('VSCO', 'Brass/F Horn/sus', 'MOHorn_sus_A2_v3_1'), 'fhorn-C': vs('VSCO', 'Brass/F Horn/sus', 'MOHorn_sus_C3_v3_1'), 'bone-A#': vs('VSCO', 'Brass/Tenor Trombone/sus', 'tenortbn_sus_A#1_v3_1'), 'bone-D': vs('VSCO', 'Brass/Tenor Trombone/sus', 'tenortbn_sus_D2_v3_1'), 'tuba-D#': vs('VSCO', 'Brass/Tuba/sus', 'Tuba3_sus_D#1_v3_rr1_Mid'),
  'tranh-F#4': vs('VCSL', DT + 'Normal', 'F#4_ff_1'), 'tranh-B4': vs('VCSL', DT + 'Normal', 'B4_ff_1'),
  // 화면
  stone: fs(588317, 'GoStoneSounds.ogg', 'billhails2'), nail: fs(406662, 'Tapping nails off table_more spread out.wav', 'tlcolbe'), block: fs(676457, 'Wooden Blocks', 'NearTheAtmoshphere'),
  woodclick: fs(321083, 'Wooden Click', 'BenjaminNelan'), fishdrum: fs(607215, 'Mokugyo.wav', 'jonopodmore'), stamp: fs(470710, 'traditional stamp.wav', 'I.fekry'), bell8: fs(531031, 'bell8.wav', 'creeeeak'), trunk: fs(271378, 'Opening Antique Trunk - Latches and Opening.wav', 'OverlookHotelRecords'),
  scroll: fs(202107, 'Unrolling Scroll.wav', 'spookymodem'), unfurl: fs(522185, 'Unfurling Paper.m4a', 'ForgetfulGardener'), draw: fs(581594, 'Sword draw unsheathe', 'SamsterBirdies'), furin: fs(501168, 'Furin japanese wind chime.wav', 'ayustat2001'),
  bow: fs(490556, 'Bow Drawn', 'Paveroux'), bowload: fs(536067, 'Bow Loading', 'EminYILDIRIM'), warhorn: fs(539956, 'war horn.wav', 'adharca'), shofar: fs(479310, 'shofar blast medium length two tone.m4a', 'Sonicsheep'),
  knight1: fs(384901, 'Knight Left Footstep Forest/Grass 5 (With Chainmail)', 'Ali_6868'), knight2: fs(384890, 'Knight Right Footstep on Gravel 5 (With Chainmail)', 'Ali_6868'),
  bigdrum: fs(139506, 'Drum Hit 2.wav', 'robertmcdonald'), hooves: fs(571312, 'clatter of hooves 2.wav', 'maciejadach'), whinny: fs(347036, "horse's whinny", 'Kubuzz'), snort: fs(538697, 'horse snort.wav', 'bruno.auzet'), slide: fs(471148, 'Sword slide 2.wav', 'AuDRoger'),
  heavypage: lib(856497, 'Turning page (heavy paper)', 'xkeril'),
  latch: ken('rpg-audio', 'metalLatch'), bookclose: ken('rpg-audio', 'bookClose'), flip2: ken('rpg-audio', 'bookFlip2'), flip3: ken('rpg-audio', 'bookFlip3'), coins1: ken('rpg-audio', 'handleCoins'), coins2: ken('rpg-audio', 'handleCoins2'), cloth1: ken('rpg-audio', 'cloth1'), cloth4: ken('rpg-audio', 'cloth4'),
  plank: ken('impact-sounds', 'impactWood_medium_000'), plank2: ken('impact-sounds', 'impactWood_medium_002'), carpet: ken('impact-sounds', 'footstep_carpet_001'),
};
// 토막: src 원본, at 시작(초), d 길이(초), rate 높이, hp/lp 이보다 낮은/높은 곳을 자름(Hz), dn 바탕 잡음 줄이기(dB), fi/fo 앞뒤를 여닫는 시간(초)
export const CUT = {
  // ── 전투 ── clash 칼과 칼(한 번만 부딪힌 자리), great 길게 우는 큰 부딪힘, knock 방패를 치는 소리(싸움 녹음에서 사람 목소리를 지움), body 흙바닥에 쓰러짐
  ...Object.fromEntries([[18.8789, .55], [24.4945, .57], [41.1119, .74], [48.7345, .73], [53.3784, .74], [41.9558, .7], [59.6594, .57], [54.2775, .68], [35.5541, .5], [36.9511, .59]].map(([at, d], i) => [`clash-${i + 1}`, { src: 'clash', at, d, hp: 320, fo: .3 }])),
  ...Object.fromEntries([[30.941, .8, .45], [69.9174, .77, .45], [63.8831, .92, .5], [62.1615, 1.1, .55]].map(([at, d, fo], i) => [`great-${i + 1}`, { src: 'clash', at, d, hp: 320, fo }])),
  ...Object.fromEntries([[26.584, .17], [27.2732, .2], [37.1372, .14], [48.926, .22], [200.1213, .2], [148.077, .15], [20.535, .24]].map(([at, d], i) => [`knock-${i + 1}`, { src: 'viking', at, d, hp: 90, hit: {}, fo: .08 }])),
  'body-1': { src: 'bodyfall', at: .37, d: .5, hp: 45, fo: .16 }, 'body-2': { src: 'bodyfall', at: .549, d: .33, hp: 45, fo: .12 }, 'body-3': { src: 'bodyfall', at: 1.13, d: .4, hp: 45, fo: .16 },
  'arrow-in': { src: 'arrowwood', at: .1127, d: .45, hp: 50, fo: .2 }, 'loose': { src: 'loose', at: .0494, d: .26, hp: 170, fo: .1 }, 'stab': { src: 'knife', at: .0189, d: .2, hp: 700, fo: .08 }, 'leather': { src: 'leather', d: .3, hp: 70, fo: .1 },
  ...Object.fromEntries([[2.0425, .33], [2.6945, .42], [5.4645, .24], [6.515, .3], [7.312, .34], [8.044, .4], [9.321, .28]].map(([at, d], i) => [`splash-${i + 1}`, { src: 'puddle', at, d, hp: 130, fo: .12 }])),
  'crate': { src: 'crate', at: .0095, d: 1, hp: 40, fo: .3 }, 'crack': { src: 'tree', at: .356, d: .49, hp: 90, fo: .06 }, 'treefall': { src: 'tree', at: .844, d: 3.4, hp: 40, fo: 1.3 }, 'bricks-1': { src: 'bricks', at: .016, d: 1.25, hp: 45, fo: .45 }, 'bricks-2': { src: 'bricks', at: 1.2781, d: 1.3, hp: 45, fo: .45 }, 'bricks-3': { src: 'bricks', at: 1.9868, d: 1.6, hp: 45, fo: .5 },
  'flame': { src: 'flame', d: 1.7, hp: 36, fo: .5 }, 'whoosh': { src: 'firewhoosh', at: .24, d: 2.4, hp: 60, fi: .02, fo: .9 },
  // 무리: 앞의 사람 말(녹음 번호를 읽는 소리)과 한 사람씩 또렷이 들리는 곳을 피해, 여럿이 겹친 자리만 쓴다
  // 사람 무리의 녹음은 거꾸로 돌려 쓴다(rev). 외국 말이 섞였을 수 있는데, 거꾸로 돌리면 말이 되지 않고 빽빽한 함성은 그대로 함성으로 들린다
  'riot-1': { src: 'riot', rev: 1, at: 21.35, d: 3.1, hp: 180, fi: .02, fo: .3 }, 'riot-2': { src: 'riot', rev: 1, at: 24.45, d: 3.1, hp: 180, fi: .02, fo: .3 }, 'riot-3': { src: 'riot', rev: 1, at: 27.6, d: 3.1, hp: 180, fi: .02, fo: .3 },
  'cheer-1': { src: 'cheer', rev: 1, at: 15.42, d: 4.1, hp: 220, fi: .01, fo: .4 }, 'cheer-2': { src: 'cheer', rev: 1, at: 23.2, d: 4.1, hp: 220, fi: .01, fo: .4 }, 'cheer-3': { src: 'cheer', rev: 1, at: 19.3, d: 4.1, hp: 220, fi: .01, fo: .4 },
  'panic-1': { src: 'panic', rev: 1, at: .6, d: 3.4, hp: 260, fi: .02, fo: .5 }, 'panic-2': { src: 'panic', rev: 1, at: 13.7, d: 3.4, hp: 260, fi: .02, fo: .5 }, 'panic-3': { src: 'panic', rev: 1, at: 25.2, d: 3.4, hp: 260, fi: .02, fo: .5 },
  // 말
  'neigh': { src: 'whinny', at: 1.32, d: 1.93, hp: 260, fi: .012, fo: .16 }, 'neigh-blow': { src: 'whinny', at: 3.35, d: .33, hp: 160, fi: .02, fo: .1 },
  'snort-1': { src: 'snort', at: .13, d: .62, hp: 70, fi: .012, fo: .14 }, 'snort-2': { src: 'snort', at: 5.12, d: .4, hp: 70, fi: .012, fo: .1 }, 'snort-3': { src: 'snort', at: 7.79, d: .6, hp: 70, fi: .012, fo: .14 }, 'snort-4': { src: 'snort', at: 9.4, d: .4, hp: 70, fi: .012, fo: .1 },
  // 발굽 하나: 앞뒤가 조용하게 떨어진 것만. hoof 흙길을 달리는 한 필, tread 무겁게 달리는 말. herd 말 떼가 다가오는 곳(울음이나 외침이 없는 자리)
  ...Object.fromEntries([[3.4507, .145], [6.2882, .134], [3.8463, .11], [3.0233, .109], [2.9005, .114], [1.4035, .19], [7.0236, .18], [9.8464, .17], [10.6235, .19], [9.0278, .19]].map(([at, d], i) => [`hoof-${i + 1}`, { src: 'gallop', at, d, hp: 55, fo: .05 }])), ...Object.fromEntries([[1.4404, .22], [11.4147, .22], [13.9207, .22], [14.3586, .22], [7.2465, .22]].map(([at, d], i) => [`tread-${i + 1}`, { src: 'heavygallop', at, d, hp: 55, fo: .07 }])),
  'herd-1': { src: 'herd', at: 10.45, d: 2.5, hp: 75, fi: .01, fo: .3 }, 'herd-2': { src: 'herd', at: 13.1, d: 2.6, hp: 75, fi: .01, fo: .3 },
  // 칼 뽑기, 뿔나팔, 징, 천둥
  'draw-long': { src: 'draw', at: .245, d: 1.5, hp: 380, fi: .006, fo: .6 }, 'slide': { src: 'slide', at: .012, d: 1.25, hp: 900, fi: .004, fo: .55 },
  'horn-dawn': { src: 'shofar', at: 1.768, d: 1.42, hp: 150, fi: .004, fo: .16 }, 'horn-war': { src: 'warhorn', at: .09, d: 2.4, hp: 150, fi: .01, fo: .3 }, 'horn-low': { src: 'warhorn', at: 1.62, d: 1.18, hp: 200, fi: .05, fo: .22 }, 'gong-low': { src: 'gong', at: 0, d: 4.6, hp: 45, fo: 1.6 },
  'thunder-1': { src: 'thunder', at: 8.2, d: 6, hp: 34, fi: .12, fo: 2.6 }, 'thunder-2': { src: 'thunder', at: 3.3, d: 5.4, hp: 34, fi: .5, fo: 2.6 }, 'thunder-3': { src: 'thunder', at: 14.3, d: 6, hp: 34, fi: .3, fo: 2.4 },
  ...five('plate', '', (_, i) => ({ src: `plate-${i}`, d: .4, hp: 70, fo: .15 })), ...five('plateheavy', '', (_, i) => ({ src: `plateheavy-${i}`, d: .45, hp: 60, fo: .2 })), ...five('woodheavy', '', (_, i) => ({ src: `woodheavy-${i}`, d: .22, hp: 45, fo: .08 })), ...five('punch', '', (_, i) => ({ src: `punch-${i}`, at: [.0046, .0045, .0102, .0071, .0095][i], d: .2, hp: 60, fo: .08 })), ...five('mining', '', (_, i) => ({ src: `mining-${i}`, d: .6, hp: 38, fo: .25 })), ...five('softmed', '', (_, i) => ({ src: `softmed-${i}`, d: .1, hp: 45, fo: .04 })), ...five('grass', '', (_, i) => ({ src: `grass-${i}`, d: .14, hp: 60, fo: .05 })),
  // ── 장수의 칼과 무장기 ── 휘두르는 토막은 봉우리에 맞춰 얹는다(blows.mjs의 sw). tube 굵은 바람, air 날 선 바람, low 낮은 후웅, staff 장대, heavy 길고 큰 바람 | thrust 찌르기, flesh 살과 갑옷에 박힘(젖은 소리)
  ...Object.fromEntries([[0, .25], [.48, .29], [1, .3], [1.49, .33]].map(([at, d], i) => [`tube-${i + 1}`, { src: 'tubes', at, d, hp: 110, fi: .004, fo: .03 }])),
  ...Object.fromEntries([[.04, .28], [.5, .34], [1.13, .24], [1.64, .32], [2.16, .21]].map(([at, d], i) => [`air-${i + 1}`, { src: 'airs', at, d, hp: 260, fi: .004, fo: .03 }])), 'air-6': { src: 'airone', at: 1.755, d: .42, hp: 160, dn: 12, fi: .004, fo: .1 },
  ...Object.fromEntries([1.025, 2.215, 2.97, 3.565, 4.75, 5.425, 6.265, 6.915].map((p, i) => [`low-${i + 1}`, { src: 'lows', at: p - .055, d: .5, hp: 55, fi: .006, fo: .2 }])),
  ...Object.fromEntries([1.276, 2.05, 2.443, 3.022, 3.611, 4.045, 1.46, 1.185, 2.902, 2.171].map((p, i) => [`staff-${i + 1}`, { src: 'staff', at: p - .068, d: .14, hp: 100, fi: .025, fo: .03 }])), 'staffs-1': { src: 'staff', at: 1.08, d: 1.05, hp: 90, fi: .03, fo: .08 }, 'staffs-2': { src: 'staff', at: 1.99, d: 1.05, hp: 90, fi: .03, fo: .08 }, 'staffs-3': { src: 'staff', at: 2.84, d: 1.25, hp: 90, fi: .03, fo: .08 },
  ...Object.fromEntries([[.295, .1], [1.429, .1], [2.249, .1], [2.724, .16], [3.272, .12], [3.789, .12], [4.064, .12]].map(([p, d], i) => [`shing-${i + 1}`, { src: 'combat', at: p - .06, d: .06 + d, hp: 420, fi: .008, fo: .05 }])), 'swirl-1': { src: 'combat', at: 4.3, d: .56, hp: 360, fi: .01, fo: .08 }, 'swirl-2': { src: 'combat', at: 5.16, d: .76, hp: 360, fi: .01, fo: .1 },
  'bamboo': { src: 'bamboo', at: .03, d: .5, hp: 90, fi: .004, fo: .15 }, 'deep': { src: 'deep', at: .06, d: 1, hp: 50, fi: .01, fo: .3 }, ...Object.fromEntries([[1.05, 2.4], [6.8, 1.9], [12.1, 2.8], [17.2, 3]].map(([at, d], i) => [`heavy-${i + 1}`, { src: 'heavywind', at, d, hp: 60, fi: .01, fo: .5 }])),
  ...Object.fromEntries([.1875, 1.5264, 2.7509, 4.0061, 5.1847, 6.287, 7.394, 8.4147].map((at, i) => [`thrust-${i + 1}`, { src: 'stabs', at: at - .0012, d: .19, hp: 45, fo: .08 }])), 'chop': { src: 'swede', at: .2432, d: .3, hp: 45, fo: .12 }, 'gore': { src: 'gore', at: .098, d: .46, hp: 120, fi: .004, fo: .2 },
  ...Object.fromEntries([.1905, 1.1827, 2.1883, 3.1856, 4.1925, 6.0555, 7.2439, 9.2192, 12.2149].map((at, i) => [`flesh-${i + 1}`, { src: 'melon', at: at - .001, d: .3, hp: 60, fo: .14 }])),
  'whiz': { src: 'whiz', at: .065, d: .75, hp: 180, fi: .003, fo: .3 }, 'twang': { src: 'twang', at: .024, d: .17, hp: 90, fo: .07 },
  'gallop': { src: 'gallop', at: 0, d: 11.6, hp: 70, fi: .004, fo: .05 }, 'gallop-jingle': { src: 'gallop2', at: .8, d: 10, hp: 110, fi: .004, fo: .05 },
  // ── 짐승과 하늘과 땅 ── lion 사자의 울음(뒤로 갈수록 짧다), snarl 으르렁, moan 낮은 울음, drake 와 dino 큰 짐승, surf 바위에 부서지는 파도, plunge 물이 솟구침, jerk 쇠사슬이 확 당겨짐
  'bolt-1': { src: 'bolt', at: .6295, d: 2.6, hp: 38, fo: 1.2 }, 'bolt-2': { src: 'bolt2', at: 3.128, d: 2.5, hp: 38, fo: 1.2 }, 'bolt-3': { src: 'bolt', at: .831, d: 2.3, hp: 38, fo: 1.1 }, 'bolt-4': { src: 'bolt2', at: 2.043, d: 2.4, hp: 38, fo: 1.1 },
  'tiger': { src: 'tiger', at: 1.02, d: 1.3, hp: 110, dn: 16, fi: .03, fo: .3 }, 'lion-1': { src: 'lion', at: 13.55, d: 1.65, hp: 60, dn: 12, fi: .05, fo: .2 }, 'lion-2': { src: 'lion', at: 10.95, d: 1.75, hp: 60, dn: 12, fi: .05, fo: .2 }, 'lion-3': { src: 'lion', at: 16.2, d: 1.2, hp: 60, dn: 12, fi: .04, fo: .2 }, 'lion-4': { src: 'lion', at: 18.08, d: 1.15, hp: 60, dn: 12, fi: .04, fo: .2 },
  'snarl': { src: 'lions', at: 12.566, d: .75, hp: 70, dn: 10, fi: .002, fo: .3 }, 'moan-1': { src: 'lions', at: 7.45, d: 1.15, hp: 60, dn: 16, fi: .05, fo: .25 }, 'moan-2': { src: 'lions', at: 16.55, d: .98, hp: 60, dn: 16, fi: .05, fo: .25 }, 'moan-3': { src: 'lions', at: 4.8, d: .95, hp: 60, dn: 16, fi: .05, fo: .25 }, 'drake': { src: 'drake', at: .02, d: 2, hp: 34, fi: .04, fo: .6 }, 'dino': { src: 'dino', at: 2.97, d: 2.5, hp: 45, fi: .004, fo: .9 },
  'gust': { src: 'gust', at: .1, d: 1.35, hp: 34, fi: .03, fo: .3 }, ...Object.fromEntries([[24.95, 3.3], [36.93, 3.3], [21.05, 3.1], [41.1, 3.6]].map(([at, d], i) => [`surf-${i + 1}`, { src: 'surf', at, d, hp: 40, fi: .02, fo: 1.2 }])), 'plunge': { src: 'plunge', at: 2.42, d: 2.6, hp: 90, fi: .003, fo: 1.1 },
  'temple': { src: 'temple', at: 0, d: 7, hp: 80, fi: .002, fo: 3 }, 'daitoku': { src: 'daitoku', at: .074, d: 4, hp: 600, dn: 12, fo: 2 }, ...Object.fromEntries([[6.31, .75], [7.715, .6], [9.045, .64], [.59, .85]].map(([at, d], i) => [`links-${i + 1}`, { src: 'chains', at, d, hp: 300, fi: .003, fo: .15 }])), 'jerk-1': { src: 'chains', at: 15.012, d: .8, hp: 60, fo: .4 }, 'jerk-2': { src: 'chains', at: 16.351, d: .8, hp: 60, fo: .4 },
  'tiny-1': { src: 'tinybell', at: 1.1, d: 1.05, hp: 1500, fi: .003, fo: .2 }, 'tiny-2': { src: 'tinybell', at: 2.15, d: .8, hp: 1500, fi: .003, fo: .2 }, 'tiny-3': { src: 'tinybell', at: .24, d: .55, hp: 1500, fi: .003, fo: .15 },
  ...Object.fromEntries([10.844, 14.829, 17.386, 18.666, 17.141, 15.639].map((p, i) => [`flap-${i + 1}`, { src: 'flag', at: p - .1, d: .34, hp: 55, fi: .02, fo: .14 }])), ...Object.fromEntries([9.988, 8.421, 12.678, 11.162, 1.53].map((p, i) => [`cloth-${i + 1}`, { src: 'fabric', at: p - .1, d: .36, hp: 90, fi: .02, fo: .14 }])),
  'whump': { src: 'bonfire', at: 1.34, d: .6, hp: 34, fi: .01, fo: .25 }, ...Object.fromEntries([[2.2, 1.7], [5.84, 1.3], [9.93, 3], [15.08, 3]].map(([at, d], i) => [`blaze-${i + 1}`, { src: 'flames', at, d, hp: 40, lp: 9000, fi: .003, fo: .7 }])),
  'grind-1': { src: 'grind', at: 13.95, d: 1.5, hp: 60, lp: 3800, fi: .01, fo: .4 }, 'grind-2': { src: 'grind', at: 23.35, d: .75, hp: 60, lp: 3800, fi: .01, fo: .2 }, 'grind-3': { src: 'grind', at: .25, d: .5, hp: 60, lp: 3800, fi: .01, fo: .15 }, 'quake-1': { src: 'quake', at: 1.9, d: 3, hp: 32, fi: .01, fo: 1.2 }, 'quake-2': { src: 'quake', at: 4.4, d: 3, hp: 32, fi: .01, fo: 1.2 }, 'quake-3': { src: 'quake', at: 7.6, d: 3, hp: 32, fi: .01, fo: 1.2 },
  'cry-1': { src: 'warcry1', at: .07, d: 1.15, hp: 110, fi: .008, fo: .2 }, 'cry-2': { src: 'warcry2', at: .1, d: .85, hp: 110, fi: .008, fo: .3 }, 'howl': { src: 'howl', at: .04, d: 2.6, hp: 90, fi: .008, fo: .8 },
  'stroke-1': { src: 'paper', at: .215, d: .24, hp: 420, fi: .012, fo: .05 }, 'stroke-2': { src: 'paper', at: 1.375, d: .24, hp: 420, fi: .012, fo: .05 }, ...Object.fromEntries([.635, 2.4, 4.2, 5.985, 7.97, 9.845].map((p, i) => [`whisk-${i + 1}`, { src: 'brushwhisk', at: p - .07, d: .22, hp: 420, dn: 10, fi: .015, fo: .07 }])),
  // ── 북, 징, 거문고 ── giant 사람 키만 한 북, bass 큰북, tamtam 큰 징, crash 부딪는 바라, swell 차오르는 바라, tranh 거문고처럼 뜯는 줄, tranhv 줄을 흔들어 떠는 소리
  ...Object.fromEntries([.0195, .0155, .0158, .0066, .0098, .0172].map((at, i) => [`giant-${i + 1}`, { src: `giant-${i + 1}`, at, d: 1.4, hp: 32, fo: .5 }])), 'bass-1': { src: 'bass-1', at: .0806, d: 2.6, hp: 30, fo: .9 }, 'bass-2': { src: 'bass-2', at: .0839, d: 2, hp: 30, fo: .8 }, 'hand-1': { src: 'hand-1', at: .001, d: 2.2, hp: 32, fo: .8 }, 'hand-2': { src: 'hand-2', at: .002, d: 2.2, hp: 32, fo: .8 },
  'tamtam-1': { src: 'tamtam-1', at: .004, d: 7.9, hp: 40, fo: 3 }, 'tamtam-2': { src: 'tamtam-2', at: .03, d: 7.9, hp: 40, fo: 3 }, 'tamtam-3': { src: 'tamtam-3', at: .022, d: 7.9, hp: 40, fo: 3 }, 'crash-1': { src: 'crash-1', at: 0, d: 4.4, hp: 160, fo: 2 }, 'crash-2': { src: 'crash-2', at: .006, d: 2.3, hp: 160, fo: .8 }, 'swell': { src: 'swell', at: .1, d: 4.3, hp: 160, fi: .02, fo: 1.2 }, 'anvil-1': { src: 'anvil-1', at: .009, d: 2.2, hp: 300, fo: .9 }, 'anvil-2': { src: 'anvil-2', at: .009, d: 1.9, hp: 300, fo: .8 },
  ...Object.fromEntries(['B1', 'C#2', 'D#2', 'F#2', 'G#2', 'B2', 'C#3', 'D#3', 'F#3', 'G#3', 'B3', 'C#4'].flatMap(n => [[`tranh-${n}`, { src: `tranh-${n}`, d: 4.7, hp: 70, fo: 1.6 }], ...(n === 'C#4' ? [] : [[`tranhv-${n}`, { src: `tranhv-${n}`, d: 3.7, hp: 70, fo: 1.4 }]])])),
  ...Object.fromEntries([.0128, .0165, .0196, .0134, .0128].map((at, i) => [`mid-${i + 1}`, { src: `mid-${i + 1}`, at, d: 1.2, hp: 45, fo: .5 }])), ...Object.fromEntries([1, 2, 3, 4].map(k => [`rim-${k}`, { src: `rim-${k}`, at: .0094, d: .35, hp: 120, fo: .15 }])), 'boom-1': { src: 'boom-1', d: 2, hp: 28, fo: .9 }, 'boom-2': { src: 'boom-2', d: 2, hp: 28, fo: .9 }, 'small': { src: 'small', at: .0006, d: 1.6, hp: 80, fo: .8 },
  'chime-D': { src: 'chime-D', at: .0062, d: 2.9, hp: 400, fo: 1.2 }, 'chime-E': { src: 'chime-E', at: .0023, d: 2.9, hp: 400, fo: 1.2 }, 'chime-A': { src: 'chime-A', at: .0065, d: 2.9, hp: 400, fo: 1.2 }, 'chime-C': { src: 'chime-C', at: .0004, d: 2.9, hp: 400, fo: 1.2 }, ...Object.fromEntries(['fhorn-D', 'fhorn-A', 'fhorn-C', 'bone-A#', 'bone-D', 'tuba-D#'].map(n => [n, { src: n, d: 3.4, hp: 60, fi: .02, fo: .3 }])),
  'tranh-F#4': { src: 'tranh-F#4', d: 3.9, hp: 70, fo: 1.4 }, 'tranh-B4': { src: 'tranh-B4', d: 2.2, hp: 70, fo: .9 },
  // ── 화면 ──
  'nail-1': { src: 'nail', at: 1.8206, d: .036, hp: 650, fo: .016 }, 'nail-2': { src: 'nail', at: 1.9419, d: .036, hp: 650, fo: .016 }, 'nail-3': { src: 'nail', at: .7953, d: .036, hp: 650, fo: .016 }, 'nail-4': { src: 'nail', at: 2.9176, d: .036, hp: 650, fo: .016 },
  'wood-click': { src: 'woodclick', at: .0183, d: .05, hp: 250, fo: .02 },
  'block-1': { src: 'block', at: .0617, d: .058, hp: 90, fo: .02 }, 'block-2': { src: 'block', at: .1227, d: .038, hp: 170, fo: .012 },
  'stone-1': { src: 'stone', at: .1381, d: .26, hp: 150, fo: .08 }, 'stone-2': { src: 'stone', at: 1.4155, d: .26, hp: 150, fo: .08 }, 'stone-3': { src: 'stone', at: 2.7589, d: .26, hp: 150, fo: .08 }, 'stone-4': { src: 'stone', at: 5.0577, d: .26, hp: 150, fo: .08 }, 'stone-5': { src: 'stone', at: 6.2047, d: .26, hp: 150, fo: .08 },
  'latch-1': { src: 'latch', at: .039, d: .16, hp: 500, lp: 10500 }, 'latch-2': { src: 'trunk', at: 1.0081, d: .12, hp: 400, lp: 10500 }, 'latch-3': { src: 'trunk', at: 2.2457, d: .056, hp: 400, lp: 10500 }, 'latch-4': { src: 'trunk', at: 2.305, d: .078, hp: 400, lp: 10500 },
  'sheet': { src: 'heavypage', at: .4125, d: .085, hp: 130, fo: .045 }, 'flop': { src: 'heavypage', at: .5385, d: .125, hp: 130, fi: .012, fo: .05 }, 'flip-2': { src: 'flip2', at: .0371, d: .175, hp: 500, fo: .05 }, 'flip-3': { src: 'flip3', at: .0328, d: .19, hp: 500, fo: .05 }, 'flip-2b': { src: 'flip2', at: .218, d: .17, hp: 500, fo: .05 },
  'scroll-a': { src: 'scroll', at: 1.46, d: .42, hp: 420, dn: 14, fi: .004, fo: .05 }, 'scroll-b': { src: 'scroll', at: 2.72, d: .42, hp: 420, dn: 14, fi: .004, fo: .05 }, 'scroll-c': { src: 'scroll', at: 1.745, d: .15, hp: 420, dn: 14, fi: .003, fo: .06 }, 'unfurl-a': { src: 'unfurl', at: .4585, d: .3, hp: 350, dn: 12, fo: .06 }, 'unfurl-b': { src: 'unfurl', at: 3.878, d: .3, hp: 350, dn: 12, fo: .06 },
  'bookclose': { src: 'bookclose', at: .0691, d: .162, hp: 60, fo: .05 },
  'stamp': { src: 'stamp', at: .4983, d: .42, hp: 45, dn: 12, fo: .16 }, 'stamp-off': { src: 'stamp', at: .955, d: .13, hp: 160, dn: 12, fi: .008, fo: .06 },
  'moktak': { src: 'fishdrum', at: .0004, d: .2, hp: 300, fo: .06 },
  'draw': { src: 'draw', at: .335, d: 1.5, hp: 500, fo: .5 }, 'draw-ring': { src: 'draw', at: .62, d: 1.6, hp: 1500, fi: .02, fo: .6 },
  'bell': { src: 'bell8', at: .1101, d: 1.12, hp: 800, dn: 12, fo: .4 }, 'bigdrum': { src: 'bigdrum', at: .5002, d: 1.2, hp: 40, fo: .5 },
  'clop-1': { src: 'hooves', at: 3.4747, d: .2, hp: 260, dn: 14, fo: .1 }, 'clop-2': { src: 'hooves', at: 4.2364, d: .2, hp: 260, dn: 14, fo: .1 }, 'clop-3': { src: 'hooves', at: 3.7197, d: .2, hp: 260, dn: 14, fo: .1 }, 'clop-4': { src: 'hooves', at: 5.263, d: .2, hp: 260, dn: 14, fo: .1 }, 'clop-5': { src: 'hooves', at: 2.4487, d: .2, hp: 260, dn: 14, fo: .1 },
  'furin': { src: 'furin', at: .4401, d: 2.3, hp: 2200, dn: 20, fo: .9 },
  'bow-creak': { src: 'bow', at: .02, d: .62, hp: 260, dn: 12, fo: .08 }, 'bow-load': { src: 'bowload', at: .2, d: .28, hp: 200, lp: 9000, fi: .01 },
  'mail-1': { src: 'knight1', at: .2442, d: .22, hp: 900, lp: 11000, fo: .06 }, 'mail-2': { src: 'knight1', at: .38, d: .16, hp: 900, lp: 11000, fo: .05 }, 'mail-3': { src: 'knight2', at: .2041, d: .14, hp: 500, lp: 11000, fo: .05 },
  'horn-two': { src: 'shofar', at: 1.768, d: 2.25, hp: 150, fi: .004, fo: .25 }, 'horn-deep': { src: 'warhorn', at: .12, d: 2.6, hp: 150, fi: .006, fo: .5 },
  'coins-1': { src: 'coins1', at: .1301, d: .32, hp: 900, fo: .1 }, 'coins-2': { src: 'coins2', at: .1121, d: .2, hp: 900, fo: .06 }, 'coins-3': { src: 'coins1', at: .2401, d: .38, hp: 900, fo: .12 },
  'silk-1': { src: 'cloth4', at: .069, d: .3, hp: 350, fo: .12 }, 'silk-2': { src: 'cloth1', at: .383, d: .27, hp: 350, fo: .1 },
  'plank-1': { src: 'plank', at: .0004, d: .16, hp: 70, fo: .06 }, 'plank-2': { src: 'plank2', at: .0004, d: .16, hp: 70, fo: .06 }, 'carpet': { src: 'carpet', at: .0008, d: .12, hp: 60, fo: .05 },
};
