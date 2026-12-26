// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 군사기 다섯 가지의 그림과, 명령을 내렸을 때 땅에 퍼지는 표시 네 가지.
//   tactic(fx, e)                      계산이 알려 주는 'tactic' 사건 그대로 { id, team, back, x, z }. x는 구역의 x를 더한 값
//   order(fx, kind, x, z, w, dir)      kind: hold advance charge retreat. (x, z) 우리 편 앞줄 가운데, w 줄의 폭(m), dir 적이 있는 쪽(1 오른쪽, -1 왼쪽)
//                                      싸움 중이면 앞줄을 줄마다 스스로 다시 찾는다(x는 병사를 못 찾을 때만 쓴다)
import { R, rnd, rr, rs } from './core.js';
import { CELL, like } from './bits.js';
import { G } from './matter.js';

const paper = like(G.petal, { cell: CELL.rag, vary: 2, row: R.pale, lit: 1, v0: .92, s0: 1.3, s1: 1.1, life: 2.2, grav: 1.4, drag: .7, turb: 1, wind: .6, spin: 5 }), purple = like(G.puff, { row: R.poison, lit: 0, v0: .74, v1: .34, alpha: .46, life: 1.6 }), rumour = like(G.dizzy, { row: R.poison, v0: 1.1, s0: 1.7, s1: 2.1, life: 1.4 });
const fly = like(G.dash, { row: R.steel, s0: .5, s1: .14, life: .55, stretch: .12, add: .1 }), gold = like(G.star, { row: R.gold, s0: 5, s1: 1.6, life: .3 });

const PLOY = {
  // 화공: 불길은 field가 그린다. 여기서는 불이 붙을 자리마다(e.at: [[x, z, 늦음(초)], …]) 불덩이가 날아든다
  hwagong(fx, x, z, t, at) { const d = t ? 1 : -1, L = at?.length ? at : [[x, z - 5, 0], [x, z, .3], [x, z + 5, .6]]; for (const [X, Z, w = 0] of L) for (let i = 0; i < 3; i++) { const U = X + (i ? rs(3.4) : 0), V = Z + (i ? rs(3) : 0); fx.lob(w + i * .10, U + d * rr(20, 25), fx.h(U, V) + rr(9, 13), V + rs(2), U, V, i ? .44 : .36); } },
  // 연노: 화살은 계산이 쏜 것을 그대로 그린다. 쏘는 쪽에서 바람 줄기만
  yeonno(fx, x, z, t) { const d = t ? -1 : 1, X = fx.middle(t).x; for (let i = 0; i < 40; i++) { const Z = rs(13); fx.glow.put(fly, rnd() * .5, X + rs(3), fx.h(X, Z) + rr(2, 7), Z, d * rr(24, 36), rr(6, 12), rs(1), rr(.7, 1.2)); } },
  // 격문: 글 쓴 종이가 우리 군사 위로 흩날린다
  gyeokmun(fx, x, z, t) { ring(fx, x, z, 15, t ? R.blood : R.gold); fx.low.put(G.hoop, 0, x, 0, z, 0, 0, 0, 2); for (let i = 0; i < 46; i++) fx.soft.put(paper, rnd() * .6, x + rs(11), fx.h(x, z) + rr(5, 11), z + rs(9), rs(2.4), rr(-.4, 2), rs(1.6), rr(.7, 1.1)); fx.glow.put(gold, 0, x, fx.h(x, z) + 4, z, 0, 0, 0, 1.6); },
  // 허보: 적진에 보랏빛 연기와 소문이 적힌 종이
  heobo(fx, x, z) { ring(fx, x, z, 13, R.poison); fx.soft.puff(16, purple, 0, x, fx.h(x, z) + 1, z, 7, 6, .5, 2.2, 1.1); for (let i = 0; i < 26; i++) fx.soft.put(paper, rnd() * .5, x + rs(9), fx.h(x, z) + rr(4, 9), z + rs(8), rs(2), rr(0, 2), rs(1.4), rr(.6, 1)); for (let i = 0; i < 16; i++) { const X = x + rs(9), Z = z + rs(8); fx.glow.put(rumour, rr(.2, .9), X, fx.h(X, Z) + 3.4, Z, 0, .2, 0, 1); } },
  // 반계: 방패 문양이 돌며 되받아친다
  bangye(fx, x, z) { ring(fx, x, z, 14, R.gold); ring(fx, x, z, 10.5, R.pale); fx.stamp('emblem', x, z, 1, 0, { box: [0, 0, 8.4, 8.4], P: [7.4, 7, R.gold, .5], Q: [.35, .84, 1], life: 2.2 }); fx.glow.put(gold, .1, x, fx.h(x, z) + 4, z, 0, 0, 0, 2); },
};
const ring = (fx, x, z, r, row) => { for (let i = 0; i < 2; i++) fx.stamp('ring', x, z, 1, 0, { box: [0, 0, r * 1.08, r * 1.08], P: [r, 1.1, row, 0], Q: [.15, 1.8, .8], life: 1.0, wait: i * .28 }); };
// 자리가 없는 군사기(격문, 허보, 반계)는 그 편 군사의 한가운데에 그린다
export function tactic(fx, e) {
  const f = PLOY[e.id]; if (!f) return; const t = e.team ? 1 : 0; let { x, z } = e; if (!x && !z || e.id === 'gyeokmun' || e.id === 'bangye' || e.id === 'heobo') { const m = fx.middle(e.id === 'heobo' ? 1 - t : t); x = m.x; z = m.z; } f(fx, x, z, t, e.at);
}

// 명령 표시. 진짜 시계로 흐른다(시간을 멈추거나 늦춘 동안에도 바로 보인다)
const KIND = { hold: [0, R.steel, 1.0], advance: [1, R.gold, .95], charge: [2, R.blood, .85], retreat: [3, R.ice, 1.05] };
// 표시의 가운데가 앞줄에서 얼마나 앞에 놓이나(m). 우리 병사에게 가리지 않고 빈 땅으로 뻗는다
const LEAD = { hold: 2.9, advance: 4.2, charge: 4.4, retreat: 2.6 };
// 옆으로 나눈 n줄마다 가장 앞선 병사들의 x. 병사가 없는 줄은 이웃을 따른다
function fronts(fx, x, z, H, n, dir) {
  const r = fx.round, t = dir < 0 ? 1 : 0, cw = 2 * H / n, F = []; if (!r?.st) return null;
  for (let j = 0; j < n; j++) { const c = z + dir * (cw * (j + .5) - H), L = []; for (let i = 0; i < r.n; i++) if (r.team[i] === t && r.st[i] < 6 && Math.abs(r.z[i] - c) < cw / 2) L.push(r.x[i] * dir); L.sort((a, b) => b - a); F.push(L.length > 3 ? L[1 + (L.length * .06 | 0)] * dir + fx.ox : NaN); }
  const ok = F.filter(v => v === v); if (!ok.length) return null; const m = ok.reduce((a, b) => a + b, 0) / ok.length; return { x: m, off: F.map(v => v === v ? Math.max(-8, Math.min(8, (v - m) * dir)) : 0) };
}
export function order(fx, kind, x, z, w = 24, dir = 1) {   // 땅에만 그린다. 병사 위에 겹치지 않는다
  const k = KIND[kind]; if (!k) return; const n = Math.max(1, Math.min(4, Math.round(w / 7.5))), H = Math.max(3.2, w / 2), d = dir < 0 ? -1 : 1, f = fronts(fx, x, z, H, n, d), Q = [0, 0, 0, 0]; if (f) { x = f.x + d * LEAD[kind]; f.off.forEach((v, i) => { Q[i] = v; }); }
  const o = { box: [0, 0, 9.5 + Math.max(...Q.map(Math.abs)), H + 1], P: [k[0], H, n, k[1]], Q, life: k[2], clock: 1, seed: rnd() }; fx.stamp('order', x, z, dir < 0 ? -1 : 1, 0, o);
}
export { PLOY };
