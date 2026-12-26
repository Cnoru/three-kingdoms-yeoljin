// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 효과음의 바탕: 소리를 모으는 곳(S 효과음, L 이어지는 소리)과 울림. 소리 하나하나는 battle.mjs(전투), ui.mjs(화면), blows.mjs(장수와 무장기)가 진짜 녹음으로 만든다.
// 함수마다 (난수, 몇 번째 변형) → 모노 버퍼. 음량 맞추기와 다듬기는 build.mjs가 한다.
import * as D from './dsp.mjs';
import { BAL } from './list.mjs';
const { sec } = D;
export const S = {}, L = {};

// 울림(계산해서 만든 메아리). 첫 반사가 드물고 높은 소리가 빨리 사라진다: 들판, 골짜기, 멀리 있는 무리
export const FIELD = D.room({ t60: [[125, 1.5], [500, 1.3], [2000, .85], [6000, .35]], pre: .02, size: .09, er: .4, seed: 21, width: .8 });
export const VALLEY = D.room({ t60: [[125, 3], [500, 2.6], [2000, 1.6], [6000, .6]], pre: .03, size: .12, er: .3, seed: 22, width: .9 });
const FAR = { t60: [[125, 1.8], [500, 1.7], [2000, 1.1], [6000, .4]], pre: .025, size: .1, er: .3, seed: 31, width: .9 }; let farIR; export const far = () => farIR ??= D.room(FAR);
// 모노로 울림 붙이기
export function wet(x, ir, g, tail = 1.2) { x.ir = ir; x.g = g; x.tail = tail; return x; }
export function applyWet(x, dryInfo) { const { ir, g, tail } = dryInfo, n = x.length + sec(tail), [a, b] = D.convolve(x, ir, n), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = (x[i] || 0) + (a[i] + b[i]) * .7071 * g; return D.fade(o, 0, Math.min(tail * .5, .4)); }
// 겹치기: [소리, 시각(초), 세기]를 늘어놓는다
export const sum = (d, ...p) => { const o = new Float32Array(sec(d)); for (const [x, at = 0, g = 1] of p) D.add(o, x, at, g); return o; };
// 다른 소리의 재료로 쓸 때도 대역을 맞춘 것을 쓴다
export const P = (name, r, i = r.int(0, 59)) => D.balance(S[name](r, i), BAL[name], 8, 4).x;
