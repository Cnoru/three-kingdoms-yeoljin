// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 진(陣): 한 편의 병사를 25명쯤의 부대로 나누어 어디에 어떤 대열로 세울지. 셈만 있고 상태는 없다.
// 싸움(round.js), 천하, 화면이 모두 이 파일을 읽는다. 진을 짜는 화면의 그림과 전장에 선 모습이 어긋나지 않게.
//
// 진 plan    { style: 'base' }                 미리 짜 둔 모양(STYLES). 병사의 수가 바뀌면 그때그때 다시 짠다
//         또는 { lanes: [묶음, 묶음, 묶음] }       손으로 짠 것. [0] 첫째 장수(위쪽), [1] 둘째 장수(아래쪽), [2] 혼자 나설 때(없으면 [0]이나 [1]을 가운데에 세운다)
// 묶음 lane   { off: null | { f, l, id }, seats: [자리|null × 8] }
//    off     손으로 옮긴 장수의 자리. id가 다른 장수가 나서면 쓰지 않고 그 장수의 post('front' 앞, 'rear' 뒤)를 따른다
//    seats   0~3은 걷는 부대, 4~7은 말 탄 부대(100명이 넘는 병사). null은 아직 정하지 않은 부대: 알아서 빈자리에 선다
// 자리 seat   { f, l, kind, row, gap, shape }
//    f       앞줄이 앞 선에서 얼마나 물러섰나(m). 0이 앞 선이고 -20이면 20m 뒤
//    l       그 장수가 맡은 폭의 가운데에서 바깥쪽으로 얼마나 벗어났나(m). 첫째 장수는 위쪽이, 둘째 장수는 아래쪽이 바깥이다: 자리를 바꿔 나서도 날개가 날개로 남는다
//    kind    'sword' | 'spear' | 'bow' | null(그 장수의 병종)
//    row     한 줄에 서는 사람의 수. 0이면 알아서. 25면 한 줄로 길게, 1이면 한 줄로 깊게
//    gap     0 촘촘히 · 1 보통 · 2 넓게
//    shape   'rows' 줄지어 · 'wedge' 쐐기 · 'ring' 둥글게
//
// 화면이 쓰는 차례: zoneOf(땅, 성문을 지키나) → seatAll(진, 나서는 장수들, zone) → 부대마다의 자리와 한 사람 한 사람의 자리. 끌어 옮길 때는 freeSpot, 고친 뒤에는 toPlan으로 적는다.
import { TYPE, TYPE_KEY, U, GEO, K, W } from './const.js';
import { FOOT } from '../data/growth.js';
import { rand } from './rand.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), r1 = v => Math.round(v * 10) / 10 || 0;
export const SQUAD = 25, SLOTS = 4;                       // 한 부대의 사람 수, 한 장수가 거느리는 걷는 부대와 말 탄 부대의 끝
export const KINDS = ['sword', 'spear', 'bow'], SHAPES = ['rows', 'wedge', 'ring'], GAPS = [.86, 1, 1.6];
const APART = { l: 2.4, f: 2.8, ride: 1.2 };              // 부대와 부대 사이에 두는 틈(m): 옆, 앞뒤, 말 탄 부대가 끼면 더하는 폭
const SEAT = { f: 0, l: 0, kind: null, row: 0, gap: 1, shape: 'rows' };

// ── 부대로 나누기 ── 55명이면 28과 27, 100명이면 25씩 넷. 100명이 넘는 병사는 말을 타고 따로 부대를 짠다. unit은 한 부대의 사람 수(병사를 줄여 셀 때는 그만큼 작다)
const cut = (n, unit) => { const c = clamp(Math.round(n / unit), 1, SLOTS); return Array.from({ length: c }, (_, i) => Math.floor(n / c) + (i < n % c ? 1 : 0)); };
export function squadsOf(men, foot = FOOT, unit = SQUAD) {
  const n = Math.max(0, Math.round(men)), walk = Math.min(n, foot), up = n - walk;
  return [...(walk ? cut(walk, unit).map((n, i) => ({ slot: i, n, ride: false })) : []), ...(up ? cut(up, unit).map((n, i) => ({ slot: SLOTS + i, n, ride: true })) : [])].filter(q => q.n > 0);
}

// ── 진을 짤 수 있는 땅 ── front 앞 선의 |x|, back 가장 뒤의 |x|, half 폭의 절반, lead 자리가 모자랄 때 앞 선을 내어 줄 수 있는 끝, ahead 장수가 앞 선보다 나설 수 있는 거리. keep: 성문을 지키는 편(성벽과 해자 사이가 좁다)
export function zoneOf(terrain = 'plain', keep = false) {
  const gate = terrain === 'gate', river = gate ? GEO.moat : terrain === 'bridge' ? GEO.river : 0, half = terrain === 'street' || terrain === 'hall' ? GEO.street - .75 : GEO.edgeZ, held = gate && keep, front = gate ? river + (keep ? 10 : 85) : GEO.front;
  return { terrain, keep: held, front, back: (held ? GEO.wall : W / 2) - 2, half, lead: held ? river + 2.5 : front - 15, ahead: Math.min(6, front - river - 1.5) };
}

// ── 한 부대의 모양 ── n명이 자리 q대로 설 때. mv 걷는 병종(0~2)이거나 말(3), wide 설 수 있는 폭의 절반. half 가운데 줄에서 끝줄까지, depth 앞사람에서 마지막 사람까지(m)
// men [앞줄에서 뒤로, 옆으로, …] 한 사람씩의 자리, file과 rank 엔진이 쓰는 줄과 차례, F 줄의 수
export const autoRow = (n, mv) => clamp(Math.round(Math.sqrt(n * (mv === TYPE.CAV ? 1.3 : 1.9))), 2, 12);
export const widest = (n, mv, gap = 1, wide = GEO.edgeZ) => clamp(Math.floor(2 * wide / (U.file[mv] * GAPS[gap]) + 1e-6) + 1, 1, n);
export function blockOf(n, mv, q = SEAT, wide = GEO.edgeZ, tight = 1) {
  const g = GAPS[q.gap] ?? 1, fs = U.file[mv] * g, rs = U.rank[mv] * g * tight, men = new Float32Array(n * 2), file = new Int16Array(n), rank = new Int16Array(n);
  if (q.shape === 'ring' && n >= 8) {                                                      // 두 겹의 원. 저마다 바깥을 본다. 줄(file)은 옆자리 차례로 나눈다
    const out = Math.round(n * .62), inn = n - out, R = Math.max(fs * out / (2 * Math.PI), rs * 1.6), r2 = Math.max(rs * .7, R - rs * 1.05), F = Math.min(n, 9), col = Math.ceil(n / F);
    if (R <= wide) {
      for (let i = 0; i < n; i++) { const o = i < out, a = o ? 2 * Math.PI * i / out : 2 * Math.PI * (i - out + .5) / inn, r = o ? R : r2; men[i * 2] = R - Math.cos(a) * r; men[i * 2 + 1] = Math.sin(a) * r; }
      const by = [...Array(n).keys()].sort((a, b) => men[a * 2 + 1] - men[b * 2 + 1] || a - b); by.forEach((i, k) => { file[i] = Math.min(F - 1, Math.floor(k / col)); });
      for (let f = 0; f < F; f++) by.filter(i => file[i] === f).sort((a, b) => men[a * 2] - men[b * 2] || a - b).forEach((i, k) => { rank[i] = k; });
      return { shape: 'ring', F, ranks: col, fs, rs, half: R, depth: 2 * R, men, file, rank, out };
    }
  }
  if (q.shape === 'wedge' && n >= 4) {                                                     // 1, 3, 5, 7, 9명씩 뒤로 갈수록 넓게
    const k = Math.ceil(Math.sqrt(n)), F = 2 * k - 1, mid = k - 1, last = n - (k - 1) ** 2, half = Math.max((k - 2) * fs, Math.floor(last / 2) * fs);
    if (half <= wide) { for (let b = 0, i = 0; b < k && i < n; b++) for (let c = 0, m = Math.min(2 * b + 1, n - i); c < m; c++, i++) { const at = c % 2 ? (c + 1) / 2 : -c / 2; men[i * 2] = b * rs; men[i * 2 + 1] = at * fs; file[i] = mid + at; rank[i] = b - Math.abs(at); } return { shape: 'wedge', F, ranks: k, fs, rs, half, depth: (k - 1) * rs, men, file, rank }; }
  }
  const F = clamp(q.row || autoRow(n, mv), 1, widest(n, mv, GAPS[q.gap] ? q.gap : 1, wide)), ranks = Math.ceil(n / F), off = (F - (n - (ranks - 1) * F)) >> 1;
  for (let i = 0; i < n; i++) { const b = Math.floor(i / F), f = i % F + (b === ranks - 1 ? off : 0); men[i * 2] = b * rs; men[i * 2 + 1] = (f - (F - 1) / 2) * fs; file[i] = f; rank[i] = b; }      // 모자란 마지막 줄은 가운데로 모인다
  return { shape: 'rows', F, ranks, fs, rs, half: (F - 1) / 2 * fs, depth: (ranks - 1) * rs, men, file, rank };
}

// ── 겹치지 않는 자리 ── 사각형 { f 앞줄, d 깊이, z 가운데, h 폭의 절반, ride 말 }
const seedOf = id => { let h = 7; for (const c of String(id || '')) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return h >>> 0; };      // 같은 장수는 화면에서도 전장에서도 같은 모양으로 선다
const near = (a, b, tight) => { const r = a.ride || b.ride ? APART.ride : 0, L = APART.l + r, F = (APART.f + r) * tight; return Math.abs(a.z - b.z) < a.h + b.h + L - .15 && a.f + F - .15 > b.f - b.d && b.f + F - .15 > a.f - a.d; };
export const boxOf = q => ({ f: q.f, d: q.depth, z: q.z, h: q.half, ride: q.ride });
// q가 others와 겹치지 않는 가장 가까운 자리. 없으면 null. 땅(zone)의 끝을 넘지 않는다. front는 지금의 앞 선, top은 앞 선보다 나설 수 있는 거리(장수만)
export function freeSpot(q, others, zone, { front = zone.front, tight = 1, top = 0 } = {}) {
  const lo = q.d - (zone.back - front), side = Math.max(0, zone.half - q.h), fit = (f, z) => ({ ...q, f: clamp(f, Math.min(top, lo), top), z: clamp(z, -side, side) }), first = fit(q.f, q.z); if (lo > top + .1) return null; if (!others.some(b => near(first, b, tight))) return first;
  const fs = [first.f], zs = [first.z]; for (const b of others) { const r = q.ride || b.ride ? APART.ride : 0, L = b.h + q.h + APART.l + r, F = (APART.f + r) * tight; fs.push(b.f - b.d - F, b.f + F + q.d); zs.push(b.z - L, b.z + L); }
  let best = null, bs = 1e9; for (const f of fs) for (const z of zs) { const p = fit(f, z), s = Math.hypot(p.f - first.f, (p.z - first.z) * 1.05) + (p.f > first.f + .1 ? .8 : 0); if (s < bs && !others.some(b => near(p, b, tight))) { bs = s; best = p; } }      // 앞으로 나서기보다 뒤로 물러서는 쪽을 조금 먼저 고른다
  return best;
}

// ── 한 편이 서는 자리 ──
// who = [{ id, troop, men, post, seed?, ride? 모두 말을 탔나(실험장) } | null, …] 나서는 장수 한 명이나 두 명. 두 명이면 위아래로 폭을 반씩 맡고, 혼자면 가운데에 선다
// 돌려주는 값 { squads: [{ k 장수, slot, n, kind, ride, type, mv, f, l, z, zc, sg, seat, fresh, …blockOf }], offs: [{ k, f, l, z, own } | null], front, tight, fits }
//   앞 선의 |x|는 front, 앞줄의 |x|는 front - f다. 땅이 얕아서 다 들어가지 못하면 앞 선을 내고(front), 그래도 모자라면 앞뒤를 좁힌다(tight). fits가 거짓이면 그러고도 겹친 데가 있다
export function seatAll(plan, who, zone, opt = {}) {
  let front = zone.front, tight = 1, got = null;
  for (let i = 0; i < 12; i++) { got = put(plan, who, zone, opt, front, tight); if (got.fits) break; if (front > zone.lead + .05) front = Math.max(zone.lead, front - Math.max(3.5, got.over)); else if (tight > .46) tight = Math.max(.45, tight * .88); else break; }
  return got;
}
function put(plan, who, zone, { thin = 1, foot = FOOT } = {}, front, tight) {
  const duo = who.length > 1, H = duo ? zone.half / 2 : zone.half, list = [], offs = [], A = plan?.lanes, room = zone.back - front, Z = { front, tight };
  who.forEach((o, k) => {
    if (!o) { offs.push(null); return; }
    const zc = duo ? (k ? H : -H) : 0, sg = k ? 1 : -1, L = squadsOf(o.men, o.ride ? 0 : Math.max(1, Math.round(foot * thin)), SQUAD * thin), own = KINDS.includes(o.troop) ? o.troop : 'spear';
    const hand = A ? (duo ? A[k] || A[1 - k] || A[2] : A[2] || A[k] || A[0] || A[1]) : null, made = styleSeats(hand ? 'base' : plan?.style, L, own, { half: H, duo, zone, seed: o.seed ?? seedOf(o.id) });
    for (const q of L) {
      const s = hand?.seats?.[q.slot] || made[q.slot], kind = KINDS.includes(s.kind) ? s.kind : own, type = TYPE_KEY.indexOf(kind), mv = q.ride ? TYPE.CAV : type, row = s.row && thin < 1 ? Math.max(2, Math.round(s.row * Math.sqrt(thin))) : s.row;
      list.push({ k, ...q, kind, type, mv, seat: s, fresh: !!hand && !hand.seats?.[q.slot], f: s.f * tight, z: zc + sg * s.l, zc, sg, ...blockOf(q.n, mv, { ...s, row }, zone.half, tight) });
    }
    const at = hand?.off && hand.off.id === o.id ? hand.off : null; offs.push({ k, zc, sg, own: !!at, post: o.post === 'rear' ? 'rear' : 'front', f: at ? at.f * tight : 0, z: at ? zc + sg * at.l : zc });
  });
  let fits = true, over = Math.max(0, ...list.map(q => q.depth - q.f - room)); const done = [];
  for (const q of [...list].sort((a, b) => a.fresh - b.fresh || b.f - a.f || a.k - b.k || a.slot - b.slot)) {      // 손으로 놓은 부대가 먼저, 앞에 선 부대가 먼저 자리를 잡는다
    const p = freeSpot(boxOf(q), done, zone, Z); if (p) { q.f = p.f; q.z = p.z; } else { fits = false; const side = Math.max(0, zone.half - q.half); q.f = clamp(q.f, Math.min(0, q.depth - room), 0); q.z = clamp(q.z, -side, side); } done.push(boxOf(q)); q.l = (q.z - q.zc) * q.sg;
  }
  for (const o of offs) if (o) {
    const L = list.filter(q => q.k === o.k); if (!o.own && L.length) o.f = o.post === 'rear' ? Math.min(...L.map(q => q.f - q.depth - (q.ride ? U.rank[TYPE.CAV] / 2 : 0) * tight)) - K.post[1] * tight : Math.max(...L.map(q => q.f)) + K.post[0];
    const me = { f: o.f, d: 0, z: o.z, h: .6, ride: false }, p = freeSpot(me, done, zone, { ...Z, top: Math.min(zone.ahead, front - zone.front + zone.ahead) }); if (p) { o.f = p.f; o.z = p.z; } else o.f = clamp(o.f, -room, 0); o.l = (o.z - o.zc) * o.sg; done.push({ f: o.f, d: 0, z: o.z, h: .6, ride: false });
  }
  return { squads: list, offs, front, tight, fits, over };
}
// 장수마다 이끄는 병종과 몫 [[병종, 몫], …](합은 1, 제 병종이 먼저). who는 seatAll과 같다
export function kindsOf(plan, who) {
  const duo = who.length > 1, A = plan?.lanes, bows = !A && plan?.style === 'bows';
  return who.map((o, k) => {
    if (!o) return []; const own = KINDS.includes(o.troop) ? o.troop : 'spear'; if (!A && !bows) return [[own, 1]];
    const L = squadsOf(o.men), hand = A ? (duo ? A[k] || A[1 - k] || A[2] : A[2] || A[k] || A[0] || A[1]) : null, made = bows ? styleSeats('bows', L, own, { duo, seed: o.seed ?? seedOf(o.id) }) : [], n = { [own]: 0 }; let all = 0;
    for (const q of L) { const s = (hand ? hand.seats?.[q.slot] : made[q.slot]) || {}, kind = KINDS.includes(s.kind) ? s.kind : own; n[kind] = (n[kind] || 0) + q.n; all += q.n; }
    return all ? Object.entries(n).filter(([, v]) => v > 0).map(([x, v]) => [x, v / all]) : [[own, 1]];
  });
}
// 장수가 제 병사들 앞에 섰나 뒤에 섰나
export function postAt(placed, k) { const o = placed.offs[k], L = placed.squads.filter(q => q.k === k); if (!o || !L.length) return o?.post || 'front'; const n = L.reduce((a, q) => a + q.n, 0); return o.f >= L.reduce((a, q) => a + (q.f - q.depth / 2) * q.n, 0) / n ? 'front' : 'rear'; }

// ── 적어 두기 ── 전장의 자리(f와 z)를 진에 적는 자리로
export const toSeat = q => ({ f: r1(q.f), l: r1((q.z - q.zc) * q.sg), kind: q.seat?.kind ?? null, row: q.seat?.row || 0, gap: q.seat?.gap ?? 1, shape: SHAPES.includes(q.seat?.shape) ? q.seat.shape : 'rows' });
// 지금 서 있는 그대로를 손으로 짠 진으로 적는다. who는 나선 장수들(id를 적는다). was는 고치기 전의 진: 이번에 나서지 않은 묶음과 아직 없는 부대의 자리는 그대로 둔다
export function toPlan(placed, who, was = null) {
  const lanes = [0, 1, 2].map(i => { const L = was?.lanes?.[i]; return L ? { off: L.off ? { ...L.off } : null, seats: L.seats.map(s => (s ? { ...s } : null)) } : null; }), duo = placed.offs.length > 1, S = placed.tight || 1;
  placed.offs.forEach((o, k) => { if (!o) return; const i = duo ? k : 2, L = lanes[i] ||= { off: null, seats: Array(SLOTS * 2).fill(null) }; if (o.own) L.off = { f: r1(o.f / S), l: r1(o.l), id: who[k].id }; else if (L.off?.id === who[k].id) L.off = null; for (const q of placed.squads) if (q.k === k) { L.seats[q.slot] = toSeat(q); L.seats[q.slot].f = r1(q.f / S); } });
  return { lanes };
}
// 위아래를 뒤집는다. 혼자 나설 때의 묶음은 가운데를 두고 뒤집는다
export function flip(plan) { if (!plan?.lanes) return plan; const turn = L => (L ? { off: L.off ? { ...L.off, l: -L.off.l || 0 } : null, seats: L.seats.map(s => (s ? { ...s, l: -s.l || 0 } : null)) } : null), [a, b, c] = plan.lanes; return { lanes: [b, a, turn(c)] }; }
// 한 장수의 대열을 다른 장수에게도 똑같이(위아래가 마주 보게)
export function twin(plan, from) { if (!plan?.lanes?.[from]) return plan; const lanes = [...plan.lanes]; lanes[1 - from] = { off: null, seats: plan.lanes[from].seats.map(s => (s ? { ...s } : null)) }; return { lanes }; }
// 저장에서 읽은 진을 믿을 수 있는 모양으로. 읽을 수 없으면 null
export function cleanPlan(p) {
  if (!p || typeof p !== 'object') return null; if (Object.hasOwn(STYLES, p.style)) return { style: p.style }; if (!Array.isArray(p.lanes)) return null;
  const num = (v, a, b) => (Number.isFinite(+v) ? r1(clamp(+v, a, b)) : 0), seat = s => (s && typeof s === 'object' ? { f: num(s.f, -220, 0), l: num(s.l, -72, 72), kind: KINDS.includes(s.kind) ? s.kind : null, row: Math.round(num(s.row, 0, 40)), gap: [0, 1, 2].includes(s.gap) ? s.gap : 1, shape: SHAPES.includes(s.shape) ? s.shape : 'rows' } : null);
  const lanes = [0, 1, 2].map(i => { const L = p.lanes[i]; if (!L || !Array.isArray(L.seats)) return null; const o = L.off; return { off: o && typeof o === 'object' && typeof o.id === 'string' ? { f: num(o.f, -220, 6), l: num(o.l, -72, 72), id: o.id } : null, seats: Array.from({ length: SLOTS * 2 }, (_, k) => seat(L.seats[k])) }; }); return lanes.some(Boolean) ? { lanes } : null;
}

// ── 미리 짜 둔 모양 ── 부대가 몇이든 그럴듯하게 선다. 컴퓨터의 군대가 쓰고, 사람에게는 고쳐 짜기 시작할 밑그림이 된다
export const STYLES = {
  base:   { name: '두 겹', say: '두 줄로 겹쳐 서서 뒤에서 받침' },
  bows:   { name: '활 뒤로', say: '앞에서 막고 뒤에서 쏨' },
  wings:  { name: '양 날개', say: '양쪽이 먼저 나가 에워쌈' },
  wedge:  { name: '쐐기', say: '한가운데를 뚫음' },
  line:   { name: '긴 줄', say: '옆으로 길게 늘어서서 겹겹이' },
  flank:  { name: '한쪽으로', say: '바깥쪽에 힘을 모음' },
  deep:   { name: '깊게', say: '좁은 곳에서 뒤가 계속 받침' },
};
// L 부대들(squadsOf), own 장수의 병종, half 그 장수가 맡은 폭의 절반. 돌려주는 값은 자리 여덟(없는 부대는 null)
export function styleSeats(style, L, own, { half = GEO.edgeZ / 2, duo = true, zone = zoneOf(), seed = 0 } = {}) {
  const seats = Array(SLOTS * 2).fill(null), foot = L.filter(q => !q.ride), ride = L.filter(q => q.ride), at = (q, f, l, more = {}) => { const s = seats[q.slot] = { ...SEAT, f, l, ...more }; return blockOf(q.n, q.ride ? TYPE.CAV : TYPE_KEY.indexOf(more.kind || own), s, half); };
  const GL = APART.l + .2, GF = APART.f + .2, wide = half > 20, me = TYPE_KEY.indexOf(own);
  // 부대들을 옆으로 나란히 세운다. f 앞줄의 자리, row 한 줄의 사람 수(0이면 폭에 맞춰서), most 한 겹에 서는 부대의 수, step 부대마다 앞줄을 옮기는 값. 가장 뒤의 끝을 돌려준다
  const rack = (Q, f, { row = 0, kind = null, mid = 0, span = half, most = 4, shape = 'rows', step = null } = {}) => {
    let back = f, top = f; for (let a = 0; a < Q.length; a += most) {
      const P = Q.slice(a, a + most), cav = P[0].ride, mv = cav ? TYPE.CAV : TYPE_KEY.indexOf(kind || own), gap = GL + (cav ? APART.ride : 0), fs = U.file[mv], n = Math.max(...P.map(q => q.n)), cap = Math.floor((2 * span - 1.4 - (P.length - 1) * gap) / P.length / fs) + 1, F = clamp(Math.min(row || autoRow(n, mv), cap), 2, n);
      const w = (F - 1) * fs, all = P.length * w + (P.length - 1) * gap; if (a) top = back - GF - (cav ? APART.ride : 0); back = top; P.forEach((q, i) => { const g = top + (step ? step(i, P.length) : 0), b = at(q, g, mid - all / 2 + w / 2 + i * (w + gap), { row: F, kind, shape }); back = Math.min(back, g - b.depth); });
    } return back;
  };
  // 말 탄 부대: 폭이 넓으면 양 끝에, 좁으면 맨 뒤에
  const riders = (f, wing) => {
    if (!ride.length) return; if (!wing || !wide) { rack(ride, f - GF - APART.ride, { most: 2 }); return; }
    let b = -4; for (let i = 0; i < ride.length; i += 2) { let e = b; for (let j = i; j < Math.min(i + 2, ride.length); j++) { const s = j % 2 ? 1 : -1, p = at(ride[j], b, s * (half - 1.5 * U.file[TYPE.CAV] - .8), { row: 4 }); e = Math.min(e, b - p.depth); } b = e - GF - APART.ride; }
  };
  switch (style) {
    case 'bows': {                                                                          // 앞은 막는 병종, 뒤는 활. 부대가 하나뿐이면 나눌 수 없다
      const c = foot.length < 2 ? foot.length : Math.ceil(foot.length / 2), guard = own === 'bow' ? (foot.length > 1 ? (rand(seed, 1, 1, 5) < .5 ? 'spear' : 'sword') : null) : null; let e = rack(foot.slice(0, c), 0, { kind: guard, most: wide ? 4 : 2, row: c < 2 ? 10 : 0 });
      for (const q of foot.slice(c)) e = rack([q], e - GF, { kind: 'bow', row: Math.ceil(q.n / 2), most: 1 }); riders(e, true); break;
    }
    case 'wings': riders(rack(foot, 0, { most: wide ? 4 : 2, step: wide || foot.length === 2 ? (i, n) => (n > 2 ? (i > 0 && i < n - 1 ? -9 : 0) : n > 1 && !i ? -8 : 0) : null }), true); if (!wide && foot.length > 2) for (const q of foot.slice(0, 2)) if (seats[q.slot].l < 0) seats[q.slot].f = -8; break;      // 폭이 좁으면 바깥 부대만 앞서 나간다
    case 'wedge': {
      const [a, ...b] = foot; if (!a) break; const p = at(a, 0, 0, a.n >= 12 && half > 14 ? { shape: 'wedge' } : { row: 6 }); let e = -p.depth;
      if (b.length === 1) e = rack(b, e - GF, { row: 9 }); else if (b.length) { const F = clamp(Math.floor((half - 2.2) / U.file[me]) + 1, 3, 6), h = (F - 1) / 2 * U.file[me], z = Math.max(h + GL / 2, Math.min(half - h - .6, p.half * .5 + h)); const top = e - GF; for (const [i, q] of b.slice(0, 2).entries()) { const g = at(q, top, i ? z : -z, { row: F }); e = Math.min(e, top - g.depth); } if (b[2]) e = rack([b[2]], e - GF, { row: 9 }); }
      riders(e); break;
    }
    case 'line': { let e = GF; for (const q of foot) e = rack([q], e - GF, { row: 99 }); riders(e); break; }
    case 'flank': {                                                                         // 바깥쪽에 겹겹이, 안쪽은 한 부대가 물러서서
      const c = foot.length; if (c < 3) { riders(rack(foot, 0, { most: 2, step: (i, n) => (n > 1 && !i ? -9 : 0) })); break; }
      let e = GF; for (const q of foot.slice(0, c - 1)) { const p = at(q, e - GF, half * .45, { row: Math.min(7, Math.floor(half * 1.05 / U.file[me])) }); e = e - GF - p.depth; } const p = at(foot[c - 1], -11, -half * .5, { row: Math.min(6, Math.floor(half * .95 / U.file[me])) }); riders(Math.min(e, -11 - p.depth)); break;
    }
    case 'deep': riders(rack(foot, 0, { most: half > 14 ? 2 : 1, row: 6 })); break;
    default: riders(rack(foot, 0, { most: duo ? 2 : 4 }), true);
  }
  const top = Math.max(...L.map(q => seats[q.slot].f)); for (const s of seats) if (s) { s.f = r1(s.f - top); s.l = r1(s.l); } return seats;
}
