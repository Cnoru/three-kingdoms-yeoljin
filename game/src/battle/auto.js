// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 화면 없이 끝까지 싸우기: '맡기기'와 예상 손실. 직접 싸울 때와 같은 계산을 쓴다.
import { Battle } from './battle.js';
import { reasons } from './why.js';
import { tale } from './lab.js';

const MIN = 36, LOST = -.16; // 줄여 셀 때 한 장수가 거느리는 가장 적은 병사, 줄여 세면 더 잃는 만큼 손실을 덜어 주는 폭(잰 값: 0.4배에서 손실이 10% 많았다). 이보다 작아질 부대가 있으면 덜 줄인다
// 전투 한 번. opt.scale(0~1)은 병사를 줄여서 빨리 셀 때 쓴다(예상에만). 결과는 battle.result와 같은 모양
export function runBattle(setup, opt = {}) {
  const least = Math.min(...setup.sides.flatMap(s => s.troops)), k = Math.min(1, Math.max(opt.scale || 1, MIN / Math.max(1, least))), S = k < 1 ? shrink(setup, k) : setup, led = setup.sides.map(s => s.human), D = opt.difficulty ?? setup.difficulty ?? 1;
  // 맡긴 전투도 난이도를 따른다: 우리 편(mine)은 보통 솜씨, 맞선 편은 난이도의 솜씨. 병사의 힘은 Round.rate가 난이도에 맞춘다
  const b = new Battle({ ...S, auto: true, difficulty: D, sides: S.sides.map((s, t) => ({ ...s, human: false, mine: s.mine ?? !!s.human, level: opt.level ?? (led[1 - t] && !led[t] ? D : 1) })) }); let ticks = 0;
  while (!b.result) {
    for (let t = b.turn(); t !== null; t = b.turn()) { if (!b.no && led[t] && b.order0 !== false) b.choose(t, 0, b.per > 1 ? 1 : undefined); else b.autoChoose(t); }     // 첫 판은 사람이 정해 둔 차례대로
    const r = b.begin(); while (!r.over) { r.step(); if (r.ev.length > 200) r.ev.length = 0; } ticks += r.tick; b.finish();
  }
  const out = b.result; out.ticks = ticks; if (k < 1) { grow(out, setup, k); out.scale = k; } return out;
}
function shrink(setup, k) { return { ...setup, thin: k, sides: setup.sides.map(s => ({ ...s, troops: s.troops.map(n => Math.max(Math.min(n, MIN), Math.round(n * k))), ...(s.mobs && { mobs: s.mobs.map(m => ({ ...m, n: Math.max(1, Math.round(m.n * k)) })) }) })) }; }
function grow(out, setup, k) { if (out.mobs) out.mobs = out.mobs.map((n, t) => Math.min((setup.sides[t].mobs || []).reduce((a, m) => a + m.n, 0), Math.round(n / k))); out.troops = out.troops.map((o, t) => Object.fromEntries(Object.entries(o).map(([id, n]) => { const i = setup.sides[t].officers.findIndex(x => x.id === id); return [id, Math.min(setup.sides[t].troops[i], Math.round(n / k))]; }))); out.full = setup.sides.map(s => Object.fromEntries(s.officers.map((x, i) => [x.id, s.troops[i]]))); }

export const seedOf = (setup, i) => ((setup.seed ?? 1) + Math.imul(i + 1, 2654435761)) >>> 0;
// 한 번의 결과를 예상에 쓸 숫자로 줄인다: 우리가 이겼나, 우리가 잃은 병사(함께 선 성 사람은 뺀다. world/war.js의 tidy와 같은 셈법)
export function gist(setup, out) { const S = setup.sides[0], had = S.troops.reduce((a, b) => a + b, 0), left = Object.values(out.troops[0]).reduce((a, b) => a + b, 0), own = 1 - Math.min(1, (S.folk || 0) / Math.max(1, had)); return { win: out.winner, loss: own * Math.min(had, Math.max(0, had - left) * (1 + LOST * (1 - (out.scale ?? 1)))), fell: out.fallen[0].length }; }
// 여러 번의 결과를 한 줄로: 이길 가망, 잃을 병사의 범위(열 번에 여덟 번은 이 안), 까닭 셋까지
export function sum(setup, L) {
  const n = L.length || 1, loss = L.map(x => x.loss).sort((a, b) => a - b), at = q => loss[Math.max(0, Math.min(loss.length - 1, Math.round(q * (loss.length - 1))))] || 0;
  return { win: L.filter(x => x.win === 0).length / n, draw: L.filter(x => x.win < 0).length / n, loss: [Math.round(at(.1)), Math.round(at(.9))], fell: L.reduce((a, x) => a + x.fell, 0) / n, runs: L.length, reasons: reasons(setup) };
}
// 전투 실험장: 두 편을 모두 컴퓨터가 맡아 한 판만 싸운다. 한 판의 결과(lab.js의 tale)를 돌려준다
export function runLab(setup) {
  const b = new Battle({ ...setup, auto: true, sides: setup.sides.map(s => ({ ...s, human: false, mine: s.mine ?? !!s.human })) }); for (const t of [0, 1]) if (b.sides[t].officers.length) b.choose(t, 0, 1);
  const r = b.begin(); while (!r.over) { r.step(); if (r.ev.length > 200) r.ev.length = 0; } return tale(r);
}
export const FAST = .4, SMALL = 300;      // 예상에 쓰는 병사 비율. 싸움터에 선 사람이 이보다 적으면 줄이지 않는다(적은 병사를 더 줄이면 잃을 병사를 너무 적게 본다)
export const thinFor = setup => (setup.sides.reduce((a, s) => a + s.troops.reduce((x, y) => x + y, 0), 0) > SMALL ? FAST : 1);
export function predict(setup, runs = 24, opt = {}) { const L = []; for (let i = 0; i < runs; i++) L.push(gist(setup, runBattle({ ...setup, seed: seedOf(setup, i) }, { scale: opt.scale ?? thinFor(setup) }))); return sum(setup, L); }
