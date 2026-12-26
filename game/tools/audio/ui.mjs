// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 화면과 지도와 명령의 소리. 모두 진짜 녹음(rec.mjs)에서 딴 토막을 겹쳐서 만든다. 함수마다 (난수, 몇 번째 변형) → 모노 버퍼.
// 눈을 감고도 구별되게 하는 법: 이름마다 재료, 두드린 횟수, 높이, 여운 가운데 적어도 둘을 다르게 둔다.
//   톡(손톱) · 딸깍(나무) · 딱(바둑돌, 맑은 여운) · 스윽톡(돌을 듦) · 찰칵(놋쇠) · 펄럭(종이) · 스르륵탁(두루마리) · 쿵(도장) · 둥채앵(큰북과 칼) · 톡톡 낮아짐(물림) · 툭툭(안 됨)
import * as D from './dsp.mjs'; import { cut } from './rec.mjs';
import { S, P, sum, wet, FIELD, VALLEY } from './sfx.mjs';
const { sec } = D, at = (l, i) => l[i % l.length], of = (name, n, i) => `${name}-${i % n + 1}`;

// ── 재료 ──
// 목탁 소리를 원하는 높이로(원래 1846 Hz)
const tock = (f, d = .12, o = {}) => cut('moktak', { rate: f / 1846, d: d * f / 1846, fo: d * .4, ...o });
// 작은 놋종의 첫소리(원래 1964 Hz)에 손종(핸드차임)의 맑은 여운을 잇는다. 손종은 레 미 라# 도를 한 음씩 친 녹음이라, 높이는 가장 가까운 것에서 옮긴다
const CHIME = [['chime-D', 1174], ['chime-E', 1321], ['chime-A', 1868], ['chime-C', 2091]];
const bell = (f, { t = 1, g = 1 } = {}) => { const o = new Float32Array(sec(t * 1.3 + .1)), x = cut('bell', { rate: f / 1964, d: .8 * f / 1964, fo: .3 }), [n, h] = CHIME.reduce((a, b) => Math.abs(Math.log(b[1] / f)) < Math.abs(Math.log(a[1] / f)) ? b : a), y = cut(n, { rate: f / h, d: Math.min(2.9, (t * 1.3 + .1) * f / h) }); D.map(x, (v, u) => v * (.35 + .65 * Math.exp(-u / .08))); D.map(y, (v, u) => v * Math.exp(-u / t)); D.add(o, x, 0, .75); D.add(o, y, 0, .5); return D.mul(D.fade(o, 0, .25), g); };
const paper = (name, o) => cut(name, o);

// ── 가리키고 누르고 고르기 ──
S['ui-hover'] = (r, i) => sum(.05, [cut(at(['nail-1', 'nail-2', 'nail-3', 'nail-4'], i), { lp: 7000 }), 0, .8], [tock(1180, .03), 0, .14]);
S['ui-press'] = (r, i) => sum(.085, [cut('block-1', { rate: at([1, 1.07, .94], i), hp: 150 }), 0, 1], [cut('wood-click', { rate: at([1, .95, 1.06], i) }), 0, .45]);
S['ui-pick'] = (r, i) => { const n = at(['stone-1', 'stone-5', 'stone-2'], i), x = cut(n, { d: .24, fo: .13 }); return D.fade(sum(.25, [x, 0, 1], [cut('block-1', { rate: at([.8, .77, .83], i) }), 0, .3], [cut('bell', { rate: 1.196, d: .28, fo: .2 }), .0004, .12]), 0, .06); };
// 놓는 소리를 거꾸로: 여운이 차오르다 톡 하고 손끝에 들린다. 밑에 옷깃 스치는 소리
S['ui-unpick'] = (r, i) => { const q = at([1.12, 1.06], i), x = cut('stone-1', { at: .1391, d: .062 * q, rate: q, hp: 500, fo: .02 }).reverse(), n = x.length, z = cut(at(['silk-1', 'silk-2'], i), { rate: 1.5, d: n / 48000 * 1.5, fo: .01, hp: 700 }); for (let k = 0; k < n; k++) x[k] = (x[k] * 1.5 + (z[k] || 0) * .4) * (.66 + .34 * (k / n) ** 1.4); D.fade(x, .001, .004); return sum(.12, [x, 0, .62], [cut('stone-4', { rate: q * 1.05, d: .05, fo: .035, hp: 700, lp: 6500 }), n / D.SR - .004, .55]); };
S['ui-toggle'] = (r, i) => { const t = at([.047, .051], i); return sum(.24, [cut(at(['latch-4', 'latch-3'], i), { rate: at([.96, .9], i), d: .046, fo: .022, hp: 1100 }), 0, .5], [cut('latch-1', { rate: at([.82, .87], i), d: .12, fo: .07, hp: 1000 }), t - .001, 1], [cut('bell', { rate: at([1.39, 1.34], i), d: .26, fo: .18 }), t, .2]); };
S['ui-tab'] = (r, i) => { const q = at([1, 1.1, .92], i); return sum(.24, [paper('sheet', { rate: q }), 0, .62], [paper('flop', { rate: q }), .045 / q, 1], [paper(at(['flip-3', 'flip-2', 'flip-3'], i), { rate: .74 * q, d: .13, fo: .08 }), 0, .3]); };

// ── 창을 열고 닫기 ──
S['ui-open'] = (r, i) => { const d = at([.27, .285], i), x = paper(at(['scroll-a', 'scroll-b'], i)); D.mul(x, .16 / D.rms(x, 0, sec(d))); D.mul(x, D.env(x.length, [[0, .5], [d * .75, 1, 's'], [d - .01, .5], [d + .06, 0, 's']])); return sum(.46, [x, 0, .8], [paper('unfurl-a', { rate: at([1, .92], i), d: .1, fo: .07 }), 0, .4], [cut('plank-1', { rate: at([1.7, 1.8], i), hp: 160 }), d, 1.05], [cut('block-1', { rate: at([.8, .84], i), d: .05, hp: 160 }), d, .85]); };
S['ui-close'] = (r, i) => { const q = at([1, .94], i), x = paper('scroll-c', { rate: q, d: .13, fo: .08 }), t = .064 / q; D.mul(x, .15 / D.rms(x, 0, sec(.06))); return sum(.36, [x, 0, .8], [paper('flip-3', { rate: .7 * q, d: .06, fo: .04 }), 0, .3], [cut('bookclose', { rate: q, hp: 90 }), t, .95], [cut('plank-2', { rate: 1.25 * q, d: .16, fo: .09, hp: 100 }), t, .4]); };

// ── 정하고 물리기 ── 정함은 도장과 작은 손북, 큰 결정은 사람 키만 한 북과 칼 뽑는 소리와 징
S['ui-confirm'] = (r, i) => sum(.62, [cut('stamp', { rate: at([1, .96], i), hp: 70 }), 0, .7], [cut('small', { rate: at([.93, .89], i), d: .5, fo: .32 }), .003, 1], [cut('mid-1', { rate: at([1.9, 1.82], i), d: .5, fo: .3 }), .003, .4], [cut('plank-1', { rate: 1.45, d: .1 }), 0, .4], [cut('block-1', { rate: .72, d: .06, hp: 200 }), 0, .4]);
S['ui-grand'] = (r, i) => { const o = new Float32Array(sec(1.25)), b = cut('bigdrum', { rate: at([1.2, 1.14], i), d: .75, fo: .5 }); D.map(b, (v, u) => v * Math.exp(-u / .16)); D.add(o, cut(of('giant', 6, i), { rate: at([1.02, .97], i), d: 1.1, fo: .6 }), 0, 1); D.add(o, cut('boom-1', { rate: 1.1, d: .8, fo: .5 }), 0, .4); D.add(o, b, 0, .5); D.add(o, cut('draw', { rate: at([1, .95], i), d: 1.1, fo: .6, at: .36 }), .004, .72); D.add(o, cut('draw-ring', { rate: at([1, .95], i), d: 1.1, fo: .7 }), .1, .14); D.add(o, cut('tamtam-2', { rate: 1.36, d: 1.6, fo: .9 }), 0, .3); D.fade(o, 0, .45); return wet(o, VALLEY, .06, .1); };
S['ui-cancel'] = (r, i) => sum(.26, [tock(at([830, 860], i), .1), 0, .8], [cut('block-1', { rate: .82, d: .03, hp: 250 }), 0, .25], [tock(at([560, 580], i), .13), at([.088, .092], i), .95], [cut('block-1', { rate: .62, d: .03, hp: 200 }), at([.088, .092], i), .3]);
S['ui-deny'] = (r, i) => { const k = () => sum(.09, [cut('plank-1', { rate: at([1.32, 1.24], i), d: .09, fo: .06, hp: 110, lp: 1500 }), 0, 1], [cut('carpet', { rate: 1.3, d: .06, hp: 120, lp: 1800 }), 0, .5]); return sum(.2, [k(), 0, .85], [k(), at([.084, .088], i), 1]); };
S['ui-step'] = (r, i) => sum(.06, [tock(at([1700, 1735, 1668], i), .045), 0, .8], [cut('wood-click', { rate: 1.5, d: .02, hp: 900 }), 0, .2]);

// ── 지도 ── 성은 북 테두리와 종, 군대는 갑옷과 말 두 걸음, 특별한 곳은 풍경, 길을 떠남은 뿔나팔과 말
S['map-city'] = (r, i) => sum(1.1, [cut(at(['rim-1', 'rim-3'], i), { rate: at([1, .96], i) }), 0, 1], [cut('block-1', { d: .05, hp: 200 }), 0, .3], [bell(at([1976, 1864], i), { t: .75 }), .006, .42]);
S['map-army'] = (r, i) => { const h = at([.235, .25], i); return sum(.62, [cut('mail-1', { rate: at([1, .93], i) }), 0, 1.5], [cut('mail-2', { rate: at([.95, 1.04], i) }), .13, .9], [D.norm(P('hoof', r, i)), .085, .7], [cut(at(['clop-1', 'clop-3'], i), { rate: .8 }), .085, .32], [D.norm(P('hoof', r, i + 1)), h, .8], [cut(at(['clop-2', 'clop-5'], i), { rate: .74 }), h, .36], [cut('mail-3', { rate: 1.05 }), h + .005, .25]); };
S['map-place'] = (r, i) => { const o = new Float32Array(sec(2.3)), f = at([.52, .48], i), x = cut('furin', { rate: f }); D.add(o, x, 0, .55); D.add(o, cut('furin', { rate: f * 1.122, d: 1.2, fo: .7 }), .16, .3); D.add(o, cut('furin', { rate: f * .89, d: 1.1, fo: .7 }), .39, .16); D.add(o, bell(4254 * f, { t: .8 }), 0, .16); return wet(D.fade(o.subarray(0, sec(1.55)), 0, .8), FIELD, .15, .15); };
S['map-go'] = (r) => { const o = new Float32Array(sec(1.18)), h = cut('horn-deep', { d: .78, fo: .3 }); D.add(o, h, 0, .7); for (const [t, g] of [[.48, .5], [.58, .55], [.69, .75], [.82, .65], [.91, .6], [1, .45]]) D.add(o, D.norm(P('hoof', r)), t, g * .7); return D.fade(o, 0, .1); };

// ── 전투의 명령 ── 버티기는 방패 셋이 땅에 찧음, 나아가기는 북 두 번, 돌격은 뿔나팔과 점점 빨라지는 북, 물러나기는 징
S['order-hold'] = (r) => { const sh = () => D.norm(P('shield', r)); return wet(sum(.7, [sh(), 0, 1], [sh(), .018, .7], [sh(), .041, .5], [cut('plank-1', { rate: .82 }), 0, .7], [cut('woodheavy-1', { rate: .58 }), 0, .9], [cut('woodheavy-3', { rate: .64 }), .02, .5], [cut('giant-3', { rate: .86, d: .6, fo: .4, lp: 700 }), 0, .8], [D.norm(P('armor', r)), .05, .4]), FIELD, .14, .3); };
S['order-advance'] = (r) => { const o = new Float32Array(sec(1.05)); [[0, .85], [.3, 1]].forEach(([t, g], k) => { D.add(o, cut(of('mid', 5, k), { rate: 1.3 }), t, g); D.add(o, cut(of('mid', 5, k + 3), { rate: 1.24 }), t + .004, .5 * g); D.add(o, cut('bigdrum', { rate: 1.5, d: .6, fo: .3 }), t, .5 * g); D.add(o, cut('plank-1', { rate: 1.1, d: .1 }), t, .3 * g); }); return D.fade(o, 0, .25); };
S['order-charge'] = (r) => { const o = new Float32Array(sec(1)); D.add(o, cut('horn-two', { rate: 1.06, d: .82, fo: .25 }), 0, .62); let t = .04; for (let k = 0; k < 9; k++) { D.add(o, cut(of('mid', 5, k), { rate: 1.36 + .01 * k, d: .4, fo: .25 }), t, .3 + .06 * k); t += D.lerp(.102, .06, k / 8); } D.add(o, cut('giant-1', { rate: 1, d: .6, fo: .35 }), t, .9); return D.fade(o, 0, .12); };
S['order-retreat'] = (r) => { const o = new Float32Array(sec(1)); D.add(o, cut('tamtam-3', { rate: 1.38, d: 1.4, fo: .7 }), 0, .8); D.add(o, cut('gong-low', { rate: 1.39 }), 0, .6); D.add(o, cut('mid-2', { rate: 1.7, d: .2, fo: .12 }), 0, .16); return D.fade(o, 0, .5); };
S['aim-on'] = (r) => sum(.62, [cut('bow-creak', { d: .54, rate: 1.06 }), 0, 1], [cut('bow-load'), .1, .35], [cut('block-2', { rate: .85 }), 0, .16]);
S['aim-no'] = (r) => sum(.09, [cut('carpet', { rate: 1.55, d: .08, hp: 150, lp: 2400 }), 0, 1], [cut('plank-2', { rate: 1.9, d: .07, fo: .05, hp: 200, lp: 1700 }), 0, .55]);

// ── 얻은 것과 소식 ── 보물은 비단과 종 셋(레 라 레), 성은 큰북 두 번과 함성, 능력은 거문고 셋(레 라 레), 좋은 소식은 종 둘(미 시)
S['got-item'] = (r) => { const o = new Float32Array(sec(1.9)); D.add(o, cut('silk-1', { rate: 1.1 }), 0, .4); D.add(o, cut('silk-2', { rate: 1.2 }), .09, .25); for (const [f, t, g] of [[1174.7, .012, .8], [1760, .085, .7], [2349.3, .17, .9]]) D.add(o, bell(f, { t: 1.25 }), t, g * .5); return wet(o, FIELD, .22, .4); };
S['got-castle'] = (r) => { const o = new Float32Array(sec(2.3)); [[0, .9], [.19, 1]].forEach(([t, g], k) => { D.add(o, cut(of('giant', 6, k), { rate: .95 }), t, 1.5 * g); D.add(o, cut('boom-2', { rate: 1, d: 1, fo: .6 }), t, .7 * g); D.add(o, cut('bigdrum'), t, .5 * g); }); const c = P('crowd-cheer', r, 0); D.add(o, D.fade(D.copy(c.subarray(sec(.74), sec(2.7))), .03, .9), .18, .7 / D.peak(c)); return o; };
const UP = 1.1892; // 거문고 녹음(시 파# 시)을 게임 음악의 음(레 라 레)으로 올리는 배율. 뒤의 수는 줄마다 어긋난 만큼(센트)
S['level-up'] = (r) => { const o = new Float32Array(sec(1.9)); for (const [n, c, t, g] of [['B3', -27, 0, .8], ['F#4', -13, .115, .85], ['B4', -20, .23, 1]]) D.add(o, cut('tranh-' + n, { rate: UP * 2 ** (-c / 1200), d: 1.9, fo: .8 }), t, g * .7); D.add(o, bell(2349.3, { t: .9 }), .232, .14); return wet(o, FIELD, .25, .4); };
S['news-good'] = (r) => { const o = new Float32Array(sec(1.5)); D.add(o, bell(1318.5, { t: .8 }), 0, .8); D.add(o, bell(1975.5, { t: 1 }), .15, .9); D.add(o, cut('block-1', { d: .04, hp: 300 }), 0, .12); return wet(o, FIELD, .15, .3); };

// ── 도장과 돈 ── (hover, click, confirm, cancel, page는 새 소리를 함께 쓴다. list.mjs의 as)
S.seal = (r, i) => sum(.6, [cut('stamp', { rate: at([.86, .82], i) }), 0, 1], [cut('stamp-off'), at([.2, .215], i), .32], [paper('flip-3', { rate: .8, d: .1, fo: .06 }), at([.21, .225], i), .3], [cut('plank-2', { rate: .95, d: .12, fo: .08 }), .0005, .25]);
S.coin = (r, i) => sum(.45, [cut(at(['coins-1', 'coins-2', 'coins-3'], i), { rate: at([.8, .84, .8], i) }), 0, 1]);
