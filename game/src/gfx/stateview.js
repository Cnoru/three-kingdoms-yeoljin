// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 무장기가 바꾸어 놓은 것을 장수와 병사의 몸에 옮긴다: 숨기, 분신, 옮겨 가기, 끌려오기, 불러낸 병사, 홀린 병사, 묶이고 지친 병사의 빛깔. 땅과 하늘의 그림은 fx/states.js와 fx/kits-*.js다. battleview.js가 부른다.
//   onState(v, e, r)             사건 하나: 그림(fx.move), 흔들림, 빛, 장수의 몸짓
//   hidden(v, o)                 숨어서 화면에 없는 적장인가. 이름표와 고리와 커서가 이것을 물어본다
//   veil(v, a, o, dt)            장수가 보이는 정도 1 ~ 0. 숨은 우리 장수는 절반쯤 비치고, 숨은 적장은 보이지 않는다
//   twins(v, a, o, tm, dt)       분신. 진짜보다 먼저 그려야 칼끝의 자리(cs.tip)가 진짜의 것으로 남는다
//   sunk(v, i)                   불러낸 병사가 아직 땅에 잠긴 깊이(m)
//   stain(v, r, i, tk)           병사의 상태 빛깔
import { ST, TYPE } from '../battle/const.js';
import { artOf } from '../data/skills.js';
import { TALLNESS } from './chars/index.js';
import { glows } from './glow.js';
import { rowOfId, tintOf } from './fx/moves.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = t => t * t * (3 - 2 * t);
export const STATE = new Set(['taunt', 'part', 'wall', 'bar', 'call', 'gone', 'charm', 'decoy', 'hide', 'seen', 'blink', 'bolt', 'storm', 'device', 'shoot', 'barrage', 'wave', 'zone', 'seal', 'mark', 'burst', 'vuln', 'hook', 'back', 'shield', 'undying', 'push', 'shot', 'gust', 'swing', 'smash', 'lob', 'star1', 'flood', 'flit', 'quake', 'cross', 'lanes', 'snake', 'curve', 'converge', 'star', 'slit', 'belt', 'orbit', 'dance', 'beasts', 'ward', 'leash', 'toss', 'weave', 'link', 'thorn', 'rake', 'jerk', 'prey', 'root', 'pin', 'walk', 'venom', 'haste', 'band', 'cleanse', 'sleep']);
export const ART = new Set(['push', 'shot', 'gust', 'swing', 'smash', 'lob', 'star1', 'flood', 'flit', 'quake', 'cross', 'lanes', 'snake', 'curve', 'converge', 'star', 'slit', 'belt', 'orbit', 'dance', 'beasts', 'ward', 'leash', 'toss', 'weave', 'link', 'thorn', 'rake', 'jerk', 'prey', 'root', 'pin', 'walk', 'venom', 'haste', 'band', 'cleanse', 'sleep']);      // 새 모양들이 알리는 것. swing과 shot은 여느 칼질과 화살도 쓰는 이름이라 skill이 적힌 것만 여기로 온다
// 사건마다 화면이 흔들리는 정도와 둘레를 비추는 빛 [넓이, 세기, 초]
const JOLT = { taunt: .22, part: .26, wall: .30, bar: .18, call: .16, storm: .2, device: .14, blink: .18, burst: .5, hook: .28, undying: .25, decoy: .1, push: .3, shot: .22, gust: .2, swing: .28, smash: .62, rake: .24, lob: .12, star1: .55, flood: .4, flit: .16, quake: .5, cross: .26, lanes: .28, snake: .24, curve: .16, converge: .3, star: .4, slit: .24, belt: .35, toss: .4 }, LIGHT = { charm: [15, .8, .9], wall: [20, .9, 1.4], storm: [18, .6, 1.2], seal: [12, .7, .7], undying: [16, .9, 1], zone: [22, .6, 1.2], bolt: [18, 1.1, .3], burst: [15, 1, .6], decoy: [12, .5, .6], star1: [24, 1.3, .7], gust: [22, .8, 1], slit: [18, .8, .5], flit: [12, .8, .25], dance: [20, .5, 3] };
// 불러낸 병사가 나타나는 모양: 땅에서 솟는 깊이(m)와 물들임. 매복은 풀빛, 호표기와 백기는 밤빛
const COME = { maebok: { deep: 1.5, tint: [.30, .74, .56, .20] }, hopyo: { deep: 0, tint: [.10, .12, .20, .46] }, baekgi: { deep: 0, tint: [.10, .12, .20, .46] } }, PLAIN = { deep: .8, tint: [.8, .8, .7, .12] };
const HALT = [.58, .64, .80, .30], WEAK = [.50, .34, .66, .30], VULN = [.42, .62, 1, .26], PINK = [1, .46, .74, 0], PALE = [.66, .88, .84, .42];
const RISE = .42;                                          // 불러낸 병사가 다 나타나는 데 걸리는 시간(초)

export const hidden = (v, o) => o.team === 1 && (o.hideT | 0) > (v.r?.tick ?? 0);
export function veil(v, a, o, dt) { const on = v.r && v.mode === 'fight' && (o.hideT | 0) > v.r.tick && !a.fallen, to = on ? o.team ? 0 : .45 : 1, was = a.vl ?? 1; return a.vl = Math.abs(to - was) < .012 ? to : was + (to - was) * (1 - Math.exp(-(dt || 0) * (on ? 13 : 18))); }

export function onState(v, e, r) {
  const me = r.off[e.team]?.[e.o || 0], foe = e.foe == null ? null : r.off[1 - e.team]?.[e.foe], a = me && v.off(me.id, e.team); if (a && e.t === 'hide') a.hid = e.skill; if (e.t === 'seen' && !e.skill) e = { ...e, skill: a?.hid || 'bunsin', stage: 1 };      // 드러나는 사건에는 무장기가 적혀 있지 않다
  const k = artOf(e.skill, e.stage || 1, e.size); if (!k) return; const X = v.x0, w = { ...e }, b = foe && v.off(foe.id, 1 - e.team), c = tintOf(rowOfId(e.skill)); if (w.x === undefined && me) { w.x = me.x; w.z = me.z; } for (const q of ['x', 'tx', 'x0', 'ax']) if (w[q] !== undefined) w[q] += X;
  if (e.spots) w.spots = e.spots.map(p => ({ x: p.x + X, z: p.z })); if (e.men) w.at_ = Array.from(e.men, i => [r.x[i] + X, r.z[i]]);
  switch (e.t) {
    case 'call': come(v, r, e); break;
    case 'gone': leave(v, r, e); break;
    case 'charm': for (const i of e.men) { v.turnT[i] = v.time; if (v.fk[i]) { v.fk[i] = 0; const q = v.bear[v.bi[i]]; if (q) q.i = -1; } } break;
    case 'decoy': if (a) a.tw = { L: e.spots || [], t0: r.tick, t1: e.t1, f: 0, S: (e.spots || []).map((_, i) => ({ t: i * .21, n: i })) }; break;
    case 'blink': if (a) { a.mv = { id: e.skill, c, go: 'dash', end: r.tick + 7 }; a.tr = []; a.tc = null; a.vl = 0; a.yaw = Math.atan2(-(e.tz - e.z), e.tx - e.x); } break;      // 두 자리 사이에 잔상을 남기지 않는다
    case 'back': if (a && !k.shape.ret) a.mv = { id: e.skill, c, go: 'rush', end: (e.t1 ?? r.tick) + 3 }; break;
    case 'hook': if (b && !b.fallen) { v.play(b, b.c.held, .05); b.flash = Math.max(b.flash, .6); } if (a) v.play(a, a.c.lift || a.c.cast, .06); break;
    case 'seal': case 'mark': case 'vuln': if (b && !b.fallen) { b.flash = Math.max(b.flash, .55); if (e.t === 'seal') v.play(b, b.c.hit, .04); } break;
    case 'burst': if (b && !b.fallen) { b.flash = .9; v.play(b, b.c.hit, .03); b.hop = { t: 0, T: .36, h: 1 }; } break;
    case 'wave': if (a && !a.fallen) { const q = a.c.shoot?.name === 'shoot' ? a.c.shoot : a.c.attack2; if (a.cur !== q || a.t > .22) { v.play(a, q, .05); a.t = q.hit || 0; } } break;
    // 새 모양: 쓴 장수의 몸짓
    case 'push': case 'snake': case 'lanes': case 'cross': if (a && e.t === 'push') a.mv = { id: e.skill, c, go: 'rush', end: e.t1 + 4 }; break;
    case 'rake': if (a && !a.fallen) { v.play(a, a.c.attack1, .1); a.cc = a.cur; a.cut = e.t1 + 1; a.mv = { id: e.skill, c, go: 'rush', end: e.t1 + 9 }; } break;      // 끌어모으는 동안 무기를 뒤로 당겼다가 끝나는 때에 휘두른다
    case 'smash': if (a) a.mv = { id: e.skill, c, go: 'rush', end: r.tick + 6 }; break;
    case 'shot': if (a && !a.fallen) { const q = a.c.shoot?.name === 'shoot' ? a.c.shoot : a.c.attack2; v.play(a, q, .04); a.t = q.hit || 0; } break;
    case 'swing': if (a && !a.fallen) { const q = a.c[['blow1', 'blow2', 'blow3', 'blowx'][e.i === (e.of ?? e.n) - 1 ? 3 : e.i % 3]]; v.play(a, q, .04); a.mv = { id: e.skill, c, go: 'rush', end: r.tick + 8 }; } break;
    case 'flit': if (a) { a.mv = { id: e.skill, c, go: 'dash', end: r.tick + 5 }; a.tr = []; a.vl = .35; if (!a.fallen) v.play(a, a.c[['blow1', 'blow2', 'blow3'][e.i % 3]], .02); } break;
    case 'dance': if (a) { a.buf = { c, end: e.t1 }; a.dance = e.t1; } break;
    case 'taunt': case 'undying': if (a) a.buf = { c, end: e.t1 ?? r.tick + 90 }; break;
  }
  v.fx.move?.(w); if (JOLT[e.t]) v.bump(JOLT[e.t] * (e.i ? .5 : 1)); const L = LIGHT[e.t];
  if (L && (glows(k.el) || e.burn || e.t === 'zone' || e.t === 'undying' || e.t === 'burst')) { const p = foe && b?.x != null ? b : w; v.glow.add(e.burn ? 'fire' : k.el, p.x, v.env.heightAt(p.x, p.z) + 2.6, p.z, { r: L[0], k: L[1], dur: L[2] }); }
}

// 불러낸 병사: 처음 보이는 사람으로 자리를 새로 잡고, 먼지 속에서 올라오게 한다
function come(v, r, e) {
  e.men.forEach((i, n) => { v.last[i] = 255; v.lastAt[i] = -1; v.mix[i] = v.wt[i] = v.hm[i] = v.flash[i] = v.dx[i] = v.dz[i] = v.dieT[i] = v.fk[i] = v.fade[i] = v.turnT[i] = 0; v.hc[i] = -1; v.yaw[i] = r.face[i]; v.flip[i] = r.team[i] ? -1 : 1; v.lastHp[i] = r.hp[i]; v.bornT[i] = v.time + n % 4 * .03; v.come[i] = COME[e.skill] || PLAIN; });
}
// 돌아가는 병사: 싸움의 자리는 비었으므로 남은 병사(battleview의 rem)로 옮겨 먼지 속에 옅어지게 한다
function leave(v, r, e) {
  if (!v.clips) return; for (const i of e.men) {
    if (v.fade[i] <= .05 || v.last[i] === 255 || v.rem.length > 700) continue; const id = 1600 + v.rem.length, tm = r.team[i]; v.cs.adopt?.(id, i);
    v.rem.push({ id, ty: lookOf(r, i), fl: 0, arm: -1, tm, dir: tm ? -1 : 1, run: false, gone: 1, x: r.x[i] + v.dx[i] + v.x0, z: r.z[i] + v.dz[i], yaw: v.yaw[i], f: v.flip[i], c: v.cA[i], t: v.tA[i], c0: 0, t0: 0, m: 0, va: r.va[i] / 255, col: 0, row: 0, wide: 9, fade: v.fade[i], wait: 9, ht: i * .13, tint: v.come[i]?.tint });
  }
}
export function sunk(v, i) { const t = v.bornT[i]; if (!t) return 0; const u = clamp((v.time - t) / RISE, 0, 1); v.fade[i] = Math.max(.02, u); if (u >= 1) v.bornT[i] = 0; return (1 - ease(u)) * (v.come[i]?.deep || 0); }
export function stain(v, r, i, tk) {
  const cs = v.cs; if (v.turnT[i]) { const q = (v.time - v.turnT[i]) / 1.2; if (q < 1) { PINK[3] = .85 * (1 - q); cs.tint = PINK; return; } v.turnT[i] = 0; }
  if (r.haltT?.[i] > tk) cs.tint = HALT; else if (r.weakT?.[i] > tk) cs.tint = WEAK; else if (r.vulnT?.[i] > tk) cs.tint = VULN; else if (r.guest?.[i] && v.come[i]) cs.tint = v.come[i].tint;
}

// 분신: 저마다 가까운 적을 보고 칼을 휘두른다. 옅은 옥빛이라 진짜와 헷갈리지 않는다(적의 눈에는 똑같다)
export function twins(v, a, o, tm, dt) {
  const T = a.tw; if (!T) return; const r = v.r, cs = v.cs, over = !r || v.mode !== 'fight' || r.tick >= T.t1 || r.tick > T.t0 + 4 && Array.isArray(o.spots) && !o.spots.length || a.fallen;
  if (over && !T.end) { T.end = 1; for (const p of T.L) v.fx.puffAway?.(p.x + v.x0, p.z); } T.f = clamp(T.f + (over ? -dt / .22 : dt / .16), 0, 1); if (over && T.f <= 0) { a.tw = null; return; }
  const L = !over && o.spots?.length === T.L.length ? o.spots : T.L; T.L = L.map(p => ({ x: p.x, z: p.z })); let n = 0;
  for (const p of T.L) {
    const s = T.S[n] ||= { t: 0, n }; if (s.yaw === undefined || (s.wait = (s.wait || 0) - dt) < 0) { s.wait = .4; let d = 26 * 26, fx = p.x + (tm ? -9 : 9), fz = p.z; if (r) for (let i = n; i < r.n; i += 3) { if (r.team[i] === tm || r.st[i] >= ST.DEAD || r.hp[i] <= 0) continue; const q = (r.x[i] - p.x) ** 2 + (r.z[i] - p.z) ** 2; if (q < d) { d = q; fx = r.x[i]; fz = r.z[i]; } } s.to = Math.atan2(-(fz - p.z), fx - p.x); s.yaw ??= s.to; s.near = d < 49; }
    let w = s.to - s.yaw; w -= Math.PI * 2 * Math.round(w / Math.PI / 2); s.yaw += w * Math.min(1, dt * 8); s.t += dt; s.pt = (s.pt || 0) + dt; s.m = Math.max(0, (s.m || 0) - dt / .14); s.c ||= a.c.idle;
    if (s.t >= (s.c.loop ? .35 + .3 * (n % 3) : s.c.dur || .8)) { s.p = s.c; s.pt = s.t; s.m = 1; s.t = 0; s.c = s.c.loop && s.near ? a.c['attack' + (1 + (s.k = (s.k || n) + 1) % 3)] : a.c.idle; }
    const x = p.x + v.x0, y = v.stand(x, p.z, TALLNESS.off * .44, 1.15); cs.who = (tm * 2 + (o.k & 1)) * 5 + n; cs.aim = s.yaw; cs.tint = PALE; s.flip = v.turn(s.flip ?? (tm ? -1 : 1), s.yaw, dt); cs.putOfficer(o.id, x, y, p.z, s.yaw, 1, s.c.i, s.t, (s.p || s.c).i, s.pt, ease(s.m), 'idle', v.time + n * .7, 'idle', 0, tm, 0, .74 * T.f, 0, s.flip); n++;
  }
}
// 말을 탄 병사인가. 100명이 넘는 병사는 칼과 창과 활을 든 채 말을 탄다.  lookOf 그림의 번호: 0 칼 1 창 2 활(걷는다) 3 기병 4 말 탄 칼 5 말 탄 창 6 말 탄 활
export const rides = (r, i) => r.type[i] === TYPE.CAV || !!r.mount?.[i], lookOf = (r, i) => r.type[i] === TYPE.CAV || !r.mount?.[i] ? r.type[i] : 4 + r.type[i];
