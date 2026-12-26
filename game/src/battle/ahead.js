// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 앞을 내다보는 적장. 제 머리(Commander)로 싸우다가, 걸린 것이 있을 때마다 전장을 베껴 여러 수를 몇 초 앞까지 싸워 보고 가장 나은 수를 고른다.
// 반칙은 하지 않는다: 베낀 전장은 씨앗을 바꿔서 앞날의 주사위를 모르고, 상대는 제 머리로 싸운다고만 본다.
//   feats(r, t)            t편에서 본 형편 [병사, 장수 체력, 병사가 적을 때의 체력, 남은 장수, 아껴 둔 R, 찬 무장기, 기운, 장수의 능력, 적병 속에 홀로 있는 정도, 체력이 4할 아래인 정도]
//   value(r, t)            이길 확률(0~1)
//   options(r, t, k, mate) 이 장수가 지금 해 볼 만한 수들. mate가 있으면 사람 편의 장수라서 병사에게 명령하지 않고 R도 넣지 않는다({ cast } 무장기를 스스로 써도 되나)
//   look(r, t, k, o)       저마다 싸워 보고 값을 매긴다. [{ act, v }] 가장 좋은 것부터
//   apply(r, t, k, act)    그 수를 실제로 둔다
//   snapshot(r) · restore(p)   일꾼에게 보낼 전장(mind.js)과 받은 쪽에서 다시 세우기 · refit(r, t, k, act) 셈하는 동안 흐른 만큼 다시 맞춘 수
import { cloner, gather, pack, unpack, indexOf } from './clone.js';
import { areaOf, boundOf } from './area.js';
import { Commander, Captain } from './ai.js';
import { BasicBrain, thrift } from './brain.js';
import { Round } from './round.js';
import { Ground } from './ground.js';
import { Grid } from './grid.js';
import { Squad } from './squads.js';
import { Officer } from './officers.js';
import { Arrows } from './arrows.js';
import { Magic } from './cast.js';
import { Bars } from './shapes.js';
import { Sense } from './sense.js';
import { Rings } from './ring.js';
import { Trick } from './trick.js';
import { FOE } from './command.js';
import * as C from './const.js';
import * as S from '../data/skills.js';
import * as A from '../data/arts.js';
import * as KT from '../data/kits.js';
import * as O from '../data/officers.js';
import * as G from '../data/growth.js';

export const AHEAD = { w: [4.51, 1.5, 4.33, .41, .3, .1, 0, 1.2, .81, 1.2], far: 120, gain: .012, ult: .05, save: .05, cut: .5, keep: .5, show: .015, step: .015, turn: .015 };
let share = null;
export const PROTOS = Object.fromEntries([Round, Ground, Grid, Squad, Officer, Arrows, Magic, Bars, Sense, Rings, Trick, Commander, Captain, BasicBrain].map(c => [c.name, c.prototype]));
export const SHARE = () => (share ||= gather([...[C, S, A, KT, O, G].flatMap(m => Object.values(m)), FOE]));

// ── 형편을 재는 저울 ──
function side(r, t) {
  let m = 0;
  for (let i = 0; i < r.n; i++) if (r.team[i] === t && r.hp[i] > 0 && !r.guest[i]) m += .4 + .6 * Math.min(1, r.hp[i] / C.U.hp[r.type[i]]);
  let h = 0, up = 0, ult = 0, fill = 0, str = 0, wind = 0, n = 0, lone = 0, low = 0; for (const S of r.squads[t]) if (S.n > 0) { wind += S.n * S.stamina / 100; n += S.n; }
  for (const o of r.off[t]) {
    if (o.out || o.absent) continue;
    const q = o.hp / o.hpMax; h += q; up++; lone += Math.min(1, o.near / 9) * Math.max(0, 1 - o.pals / 6); low += Math.max(0, .4 - q) / .4; str += (o.str + o.lead + (o.lv || 1) * 2) / 100; if (o.owns(3)) ult += (.5 + .5 * Math.min(1, o.fill[3])) * (o.mp >= o.costs[3] ? 1 : .2); if ([0, 1, 2].some(i => o.owns(i) && o.mp >= o.costs[i])) fill += Math.min(1, o.fill[0]);
  }
  return { m, h, up, ult, fill, str, wind: n ? wind / n : 0, few: 1 / (1 + m / 20), lone, low };
}
export function feats(r, t) {
  const a = side(r, t), b = side(r, 1 - t);
  return [Math.log((a.m + 5) / (b.m + 5)), a.h - b.h, a.h * a.few - b.h * b.few, a.up - b.up, a.ult - b.ult, a.fill - b.fill, a.wind - b.wind, a.str - b.str, b.lone - a.lone, b.low - a.low].map(x => +x.toFixed(4));
}
export function value(r, t) {
  if (r.over) return r.over.winner === t ? 1 : r.over.winner === 1 - t ? 0 : .5;
  const f = feats(r, t); let s = 0; for (let i = 0; i < f.length; i++) s += AHEAD.w[i] * f[i]; return 1 / (1 + Math.exp(-s));
}

// ── 베끼기 ── 상대와 나는 모두 제 머리로만 싸운다. 씨앗을 바꿔 앞날의 주사위를 모르게 한다
export function copy(r, salt = 1) {
  const brain = r.brain, hook = r.hook; let c;
  r.brain = brain.map(b => (b?.plain ? b.plain() : b instanceof Commander ? b : null)); r.hook = null;
  try { c = cloner(SHARE())(r); } finally { r.brain = brain; r.hook = hook; }
  c.seed = (Math.imul(r.seed ^ Math.imul(salt, 2654435761), 1597334677) >>> 0) || 1; c.ev = [];
  for (let t = 0; t < 2; t++) if (!c.brain[t]) { c.brain[t] = new Commander(null, t, 1); c.brain[t].resume(c, 'advance', r.tick); }
  return c;
}
const capOf = (r, t, k) => { const B = r.brain[t], L = B?.cap?.caps || B?.caps || B?.base?.caps; return L?.[k] || null; };

// ── 일꾼에게 보내기 ── 사람이 이끄는 편의 머리는 보낼 수 없다. 받은 쪽에서, 마지막 명령을 이어받아 스스로 싸우는 부장으로 본다. 사람이 몰던 장수는 하던 일을 1.5초쯤 더 하고 제 머리로 싸운다. 멈춰 세워 둔 장수(stop: 지금 고르지 않은 장수)는 그 자리에서 닿는 적만 친다
class Lead { constructor(cap, trick) { this.cap = cap; this.trick = trick; } plain() { return this; } think(r, t) { this.trick?.step(r); this.cap.think(r, t); } }
let index = null, list = null; const area = (...a) => (a.length > 6 ? boundOf(...a) : areaOf(...a));
export const snapshot = r => structuredClone(pack(r, index ||= indexOf(SHARE())));
export function restore(p) {
  const r = unpack(p, list ||= [...SHARE()], PROTOS, area); r.hook = null; r.ev = [];
  for (const t of [0, 1]) {
    const b = r.brain[t]; let cap = b?.cap || (b instanceof Commander ? b : null);
    if (!cap) { cap = new Commander(null, t, 1); cap.plain = true; const n = {}; for (const S of r.squads[t]) if (S.n > 0) n[S.order] = (n[S.order] || 0) + S.n; cap.resume(r, Object.keys(n).sort((x, y) => n[y] - n[x])[0] || 'advance', r.tick); }
    r.brain[t] = new Lead(cap, b?.trick || null); for (const o of r.off[t]) if (o.driven && o.cmd?.t !== 'stop') { o.driven = false; o.hand = o.led = true; if (o.cmd && o.cmd.t !== 'idle') o.ledT = r.tick + 45; else o.cmd = null; }
  } return r;
}
export function refit(r, t, k, act) {
  if (act.a === 'cast') { if (!r.canCast(t, act.i, k)) return null; const p = r.sense.bestAim(t, act.i, k, act.duel); return p && (p.n + p.m + p.foe > 0 || p.aid > 0) && !r.sense.scant(r.off[t][k], act.i, p, thrift(r, r.off[t][k], act.i)) ? { ...act, x: p.ax, z: p.az } : null; }
  if (act.gang !== undefined) { const q = r.off[1 - t][act.gang]; return q && !q.out && r.tick >= q.hideT ? act : null; }
  if (act.a === 'go' && act.c.t === 'attack') { const q = r.off[1 - t][act.c.o]; return q && !q.out && r.tick >= q.hideT ? act : null; } return act;
}

// ── 수 ──
const ORDERS = ['hold', 'advance', 'charge', 'retreat', 'scatter', 'gather'];
export function options(r, t, k, mate = null) {
  const o = r.off[t][k], L = [{ a: 'base' }]; if (!o || o.out || o.flight >= 0) return L;
  const T = r.tick, foes = r.off[1 - t].filter(q => !q.out && !q.absent && T >= q.hideT), my = r.squads[t].filter(q => q.k === k && q.n > 0), men = my.reduce((n, q) => n + q.n, 0), cmd = capOf(r, t, k)?.cmd;
  let near = 1e9; for (const q of foes) near = Math.min(near, Math.hypot(q.x - o.x, q.z - o.z));
  const gap = Math.min(r.sense.state(t, k).gap, near), met = gap < 60; let hot = false;
  if (!mate || mate.cast) for (let i = 0; i < (mate ? 3 : 4); i++) {
    if (!r.canCast(t, i, k) || o.cmd?.t === 'skill') continue; const seen = [];
    for (const duel of [5, 16]) {
      const p = r.sense.bestAim(t, i, k, duel); if (!p || seen.some(q => Math.hypot(q[0] - p.ax, q[1] - p.az) < 3)) continue; seen.push([p.ax, p.az]);
      if ((p.n + p.m + p.foe > 0 || p.aid > 0) && !r.sense.scant(o, i, p, thrift(r, o, i))) { L.push({ a: 'cast', i, x: p.ax, z: p.az, duel }); hot = true; }
    }
  }
  if (hot) L.push({ a: 'quiet', sec: 2.5 });
  if (men && !mate) for (const c of ORDERS) { if (c === cmd || (!met && c !== 'hold' && c !== 'advance')) continue; L.push({ a: 'order', c, sec: 2.5 }); }
  if (met) {
    if (!mate || o.post !== 'rear') for (const q of foes) if (Math.hypot(q.x - o.x, q.z - o.z) < (mate ? 34 : 48)) L.push({ a: 'go', c: { t: 'attack', o: q.k }, sec: 3 });
    let fx = 0, fz = 0, n = 0; for (const q of my) { fx += q.cx * q.n; fz += q.cz * q.n; n += q.n; }
    // 성한 몸으로 병사들이 있을 때는 줄 뒤에 머무는 것으로 물러선다. 두 걸음 갔다가 되돌아오지 않는다. 크게 다쳤거나 병사가 없으면 곧장 뺀다
    const hurt = o.hp < o.hpMax * .45; if (!n || hurt) L.push({ a: 'go', c: n ? { t: 'move', x: fx / n - o.dir * 7, z: fz / n } : { t: 'move', x: o.x - o.dir * 22, z: o.z }, sec: 2.5 }); if (n && !mate) L.push({ a: 'stance', v: 'front', sec: 4 }); if (n && (!mate || hurt)) L.push({ a: 'stance', v: 'rear', sec: 5 });
  }
  return L;
}
// 큰 그림: 두 장수의 병사를 함께 어떻게 움직일까. 더 길게 내다보고 드물게 고른다. 한쪽이 싸우는데 다른 쪽이 멀찍이 서 있는 일을 없앤다
export function plans(r, t) {
  const L = [{ a: 'base' }], on = r.off[t].filter(o => !o.out && o.flight < 0 && r.squads[t].some(S => S.k === o.k && S.n > 0)); if (!on.length || r.over) return L;
  const gap = Math.min(...on.map(o => r.sense.state(t, o.k).gap)), W = gap < 60 ? ['hold', 'advance', 'charge', 'retreat'] : ['hold', 'advance'];
  for (const a of W) if (on.length < 2) L.push({ a: 'plan', c: { [on[0].k]: a }, sec: 5 }); else for (const b of W) L.push({ a: 'plan', c: { [on[0].k]: a, [on[1].k]: b }, sec: 5 });
  // 둘이 한 장수를 함께 친다: 두 장수 모두 가까이 있을 때만
  if (on.length > 1) for (const q of r.off[1 - t]) if (!q.out && !q.absent && r.tick >= q.hideT && on.every(o => Math.hypot(q.x - o.x, q.z - o.z) < 45)) L.push({ a: 'plan', c: {}, gang: q.k, sec: 4 }); return L;
}
export function apply(r, t, k, act) {
  if (act.a === 'plan') { for (const o of r.off[t]) o.planT = r.tick + act.sec * 30; for (const q in act.c) { const cap = capOf(r, t, +q); if (cap) cap.go(r, act.c[q], act.sec); else r.order(t, act.c[q], +q); } if (act.gang === undefined) return true; let n = 0; for (const o of r.off[t]) if (!o.out && !o.absent && o.flight < 0 && r.command(t, { t: 'attack', o: act.gang }, o.k, true)) { o.ledT = r.tick + act.sec * 30; n++; } return n > 0; }
  const o = r.off[t][k], cap = capOf(r, t, k), till = r.tick + Math.round((act.sec || 0) * 30); if (act.a !== 'cast' && act.a !== 'quiet') o.planT = till;
  switch (act.a) {
    case 'cast': return r.cast(t, act.i, act.x, act.z, k, true);
    case 'quiet': o.quietT = till; return true;
    case 'order': if (cap) cap.go(r, act.c, act.sec); else r.order(t, act.c, k); return true;
    case 'stance': if (cap) { cap.force = act.v; cap.forceT = till; } o.stance = act.v; return true;
    case 'go': { const ok = r.command(t, act.c, k, true); if (ok) o.ledT = till; return ok; }
  }
  return true;
}

// ── 싸워 보기 ──
const RUN = (c, n) => { for (let i = 0; i < n && !c.over; i++) { c.step(); if (c.ev.length > 200) c.ev.length = 0; } };
// 수마다 매기는 값: 그냥 두는 것이 가장 싸고, R은 비싸다. 기력을 아껴야 할 때의 무장기도 비싸다. 성한 몸으로 물러서는 수는 조금 비싸고, 성한 장수가 싸우는 동안 적을 치면 조금 싸다(같은 값이면 보기에 답답하지 않은 쪽)
const back = act => (act.a === 'go' && act.c.t === 'move') || (act.a === 'stance' && act.v === 'rear');
const price = (r, t, k, act) => (act.a === 'base' ? 0 : AHEAD.gain) + (act.a === 'cast' ? (act.i === 3 ? AHEAD.ult : 0) + AHEAD.save * thrift(r, r.off[t][k], act.i) : 0);
// 하던 수(planT까지)가 끝나기 전에 다른 수로 갈아타는 값
const turn = (r, t, k, act) => (['go', 'order', 'stance', 'plan'].includes(act.a) && (act.a === 'plan' ? r.off[t] : [r.off[t][k]]).some(o => o && !o.out && r.tick < (o.planT || 0) - 15) ? AHEAD.turn : 0);
function manner(r, c, t, k, act) {
  let v = 0; for (const o of r.off[t]) {
    if (o.out || o.absent || o.flight >= 0 || o.hp < o.hpMax * .5 || (act.a !== 'plan' && act.a !== 'base' && o.k !== k)) continue; const q = c.off[t][o.k];
    if (!q.out && r.squads[t].some(S => S.k === o.k && S.n > 0 && S.engF > .1)) v += AHEAD.show * Math.min(1, (q.atkN - o.atkN + (q.casts - o.casts) * 2) / 3); if (back(act) && o.near < 8) v -= AHEAD.step;
  } return v;
}
// 수마다 전장을 하나씩 베껴 far tick 앞까지 싸워 본다. 절반쯤(cut)에서 못한 수는 버리고 나은 것(keep)만 끝까지 본다. 제 머리(base)는 늘 끝까지 본다
export function trials(r, t, k, L, far = AHEAD.far, salt = r.tick) {
  const S = L.map(act => { const c = copy(r, salt); return act.a !== 'base' && (act.go ? act.go(c) : apply(c, t, k, act)) === false ? { act, v: -1 } : { act, c, v: 0 }; }), live = S.filter(q => q.c), mid = Math.round(far * AHEAD.cut);
  const go = (Q, n) => { for (const q of Q) { RUN(q.c, n); q.v = value(q.c, t) - price(r, t, k, q.act) - turn(r, t, k, q.act) + manner(r, q.c, t, k, q.act); } };
  if (live.length < 4) go(live, far); else { go(live, mid); const O = live.filter(q => q.act.a !== 'base').sort((a, b) => b.v - a.v), n = Math.ceil(live.length * AHEAD.keep); O.forEach((q, i) => { if (i >= n) { q.v = -1; q.c = null; } }); go(live.filter(q => q.c), far - mid); }
  return S.map(({ act, v }) => ({ act, v }));
}
export function look(r, t, k, { far = AHEAD.far, mate = null, L = options(r, t, k, mate), salt = r.tick } = {}) { return trials(r, t, k, L, far, salt).sort((a, b) => b.v - a.v); }

// 제 머리(base)로 싸우다가 때때로 앞을 내다보는 대장. 재는 도구와 시험이 쓴다(그 자리에서 셈한다). 게임에서는 일꾼이 셈한다
export class Ahead {
  constructor(b, t, level = 2, opt = {}) { this.base = new Commander(b, t, level); this.t = t; this.every = opt.every ?? 45; this.opt = opt; this.next = [40, 55]; this.nextP = 90; this.log = []; }
  plain() { return this.base; }
  get caps() { return this.base.caps; }
  think(r, t) {
    this.base.think(r, t); if (r.over) return;
    if (this.opt.plan && r.tick >= this.nextP) { this.nextP = r.tick + this.opt.plan; const R = look(r, t, 0, { far: this.opt.planFar || 360, L: plans(r, t) }), b = R[0], d = b.v - R.find(x => x.act.a === 'base').v; if (this.opt.log) this.log.push([r.tick, 9, b.act, +d.toFixed(3)]); if (b.act.a !== 'base' && d > (this.opt.planGain ?? .01)) apply(r, t, 0, b.act); }
    if (!this.every) return;
    for (const o of r.off[t]) {
      const k = o.k; if (r.tick < this.next[k] || o.out || o.flight >= 0 || (this.opt.mate && (o.driven || this.opt.who?.(k) === false))) continue; this.next[k] = r.tick + (r.sense.state(t, k).gap > 90 ? this.every * 2 : this.every);
      const R = look(r, t, k, this.opt), b = R[0], d = b.v - R.find(x => x.act.a === 'base').v; if (this.opt.log) this.log.push([r.tick, k, b.act, +d.toFixed(3)]);
      if (b.act.a !== 'base' && d >= (this.opt.gain ?? 0)) apply(r, t, k, b.act);
    }
  }
}
