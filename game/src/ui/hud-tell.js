// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 전투 화면의 새 표시: 벼르는 큰 무장기 · 돌격 뒤에 미뤄 둔 명령 · 흩어지기 단추(B) · 막힌 길
//   const q = new Tell(hud);  q.field 전장 위의 표시  q.wide 흩어지기 단추  q.dress(cmds) 명령 단추에 띠와 조각을 붙인다
//   q.enter(r)  q.begin()  q.slow(r) 0.1초마다  q.step() 매 프레임  q.leave()  q.state(on) 흩어졌는지를 단추에
//   q.warn(e) q.off(e) q.shut(e) q.quiet(e) q.shock(e) q.through(e) q.order(e)  엔진의 사건(order는 여기서 끝난 것이면 참)  q.heard(e) 벼를 때 이미 알린 무장기인가
// 싸움을 가리는 글은 없다. 무엇이 오는지는 적장 이름표 옆의 둥근 그림이, 언제 떨어지는지는 그 테가, 어디에 떨어지는지는 땅이, 어떻게 하는지는 붉게 뛰는 단추가 말한다.
import { h, sfx, keycap, tip, feel, josa } from './kit.js';
import { SKILLS } from '../data/skills.js';
import { OFFICER } from '../data/officers.js';
import { ITEMS } from '../data/world.js';
import { ST } from '../battle/const.js';
import { boundOf } from '../battle/area.js';
import * as P from './hud-parts.js';

let LN = null; P.linesReady.then(m => { LN = m; }); const words = () => LN?.TRICK2 || {};      // 말은 data/lines-fight.js에 있다. 없어도 화면은 돌아간다
const MEN = 4;      // 떨어질 땅에 우리 병사가 이만큼 서 있으면 흩어지기 단추가 붉게 뛴다
const EDGE = { x: 4.2, top: 12.8, low: 13.4 };      // 화면 밖 적장의 표시가 멈추는 자리(rem): 옆, 위 안내판 아래, 아래 안내판 위
const cls = (e, c, on) => { if (e && e.classList.contains(c) !== !!on) e.classList.toggle(c, !!on); }, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), nameOf = o => o?.name || OFFICER[o?.id]?.name || '장수';

// 적장 하나의 표시. 이름표 오른쪽에 붙고, 화면 밖이면 가장자리에서 그쪽을 가리킨다. 테는 떨어질 때까지 차오른다
class Mark {
  constructor() { this.w = null; this.out = false; this.el = h('div.h-tell', this.ar = h('span.ar', h('i')), this.bd = h('span.bd', this.ic = h('span.ic'), this.ring = P.ring('red'))); }
  show(o, u, p, R) {
    const w = p && o?.warn || null; if (w !== this.w) { this.w = w; cls(this.el, 'on', !!w); if (w) { const s = o.sk[w.slot]; this.ic.replaceChildren(P.pic('skill-' + s.id, '100%', s.role)); if (!P.reduced()) this.bd.animate({ scale: ['.4', '1.18', '1'], opacity: [0, 1, 1] }, { duration: 180, easing: 'ease-out' }); } } if (!w) return;
    const W = innerWidth, V = innerHeight, by = p.y + 5 * R, pad = this.out ? 2.5 : -1, out = p.x < pad * R || p.x > W - pad * R || by < (8.6 + pad) * R || by > V - (9 + pad) * R, x = out ? clamp(p.x, EDGE.x * R, W - EDGE.x * R) : p.x + (p.x > W - 10 * R ? -6.3 : 6.3) * R, y = out ? clamp(by, EDGE.top * R, V - EDGE.low * R) : p.y + 1.5 * R;
    if (out !== this.out) cls(this.el, 'out', this.out = out); if (out) this.ar.style.rotate = Math.round(Math.atan2(by - y, p.x - x) * 180 / Math.PI) + 'deg'; this.ring.set(u); this.el.style.transform = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`;
  }
}

export class Tell {
  constructor(hud) {
    this.hud = hud; this.r = null; this.marks = [new Mark(), new Mark()]; this.field = h('div.h-tells', this.marks.map(m => m.el)); this.said = {}; this.zones = new WeakMap(); this.on = false; this.u = 0; this.next = null; this.hot = false;
    this.wide = h('button.h-cmd.wide', { type: 'button', tabIndex: -1, 'data-mark': 'none', 'data-feel': 'pick', 'aria-pressed': 'false', onclick: () => hud.order('scatter') }, h('span.kc'), P.glyph('scatter', '1.75rem'), this.nm = h('b', P.ORDER_NAME.scatter));
    tip(this.wide, () => `<b>${P.ORDER_NAME.scatter}</b>${this.on ? ' · 켜짐' : ''}<br>병사 사이를 넓힘. 무장기와 화살에 덜 쓰러지지만 밀리기 쉬움<br>${this.on ? '누르면 다시 모임' : '한 번 더 누르거나 돌격하면 다시 모임'}`);
  }
  dress(cmds) { cmds.charge.append(h('span.h-rush', this.strip = h('i'))); for (const c in cmds) cmds[c].append(h('span.h-nx', '다음')); cmds.retreat.append(h('span.h-lk', P.glyph('lock', '1.3rem'))); }
  enter(r) { this.r = r; this.said = {}; this.ask = 0; this.state(false); }
  leave() { this.r = null; this.step(); this.heat(false); }
  // 이간계와 십면매복은 싸우는 동안 눈에 띄는 일이 없다. 첫 판에 왼쪽 위 소식으로 한 줄 알리고, 갇혀 있으면 판마다 다시 알린다. 반계에 걸렸으면 어떻게 되었는지를 대신 알린다
  begin() {
    const H = this.hud, b = H.b, T = words(), first = (b.no || 1) < 2; if (!first) { if (this.r?.shut?.[0]) H.note(T.simmyeon?.[1] || '적의 십면매복. 우리가 달아날 길이 막힘', 'bad'); return; }
    for (const t of [0, 1]) { const id = b.sides?.[t]?.tactic, q = b.turned?.[1 - t], L = id === 'igan' || id === 'simmyeon' ? T[id] : null; if (L) H.note(!q ? L[t] : id === 'simmyeon' || q.back ? T.turned[id][t] : t ? '반계로 적의 이간계를 막음' : '적이 반계로 이간계를 막음', !t === !q ? 'good' : 'bad'); }
  }
  // 장수의 짧은 말. 우리 편은 지금 움직이는 장수가(쓰러졌으면 다른 장수가) 한다
  talk(key, pri = 3, team = 0, k = null, text = null) { const H = this.hud, L = this.r?.off[team] || [], o = k !== null ? L[k] : team ? L.find(q => !q.out) : [H.lead(), ...L].find(q => q && !q.out); if (o && !o.out) H.speak(team, L.indexOf(o), text || P.officerLine(o.id, key), pri); }
  state(on) { if (on === this.on) return; this.on = on; cls(this.wide, 'on', on); this.wide.setAttribute('aria-pressed', on); this.nm.textContent = on ? '흩어짐' : P.ORDER_NAME.scatter; if (on) this.hud.hint(null, 'tell'); }

  // ── 어디에 떨어지나 ── 땅의 참값은 battle/area.js의 boundOf 하나뿐이다: 되돌아 뛰거나 한 번 더 치는 무장기까지 모두 든 테두리
  zone(o) { const w = o.warn; let z = this.zones.get(w); if (!z) this.zones.set(w, z = boundOf(o.sk[w.slot].shape, w.x, w.z, w.ax, w.az, o.dir, o.sk[w.slot].echo)); return z; }
  menIn(r, Z) { let n = 0; if (Z.length) for (let i = 0; i < r.n && n < MEN; i++) if (r.team[i] === 0 && r.hp[i] > 0 && r.st[i] !== ST.GONE && Z.some(z => z.has(r.x[i], r.z[i], 0))) n++; return n >= MEN; }
  heat(on) { if (on === this.hot) return; this.hot = on; cls(this.hud.life, 'blow', on); globalThis.app?.view?.cmd?.alarm?.(on); }
  slow(r) {
    const H = this.hud, Z = r.off[1].filter(o => o.warn && !o.out).map(o => this.zone(o)), hit = q => !q.out && Z.some(z => z.has(q.x, q.z, .5)); this.state(H.ctl.wide ?? H.mod === 'scatter'); cls(H.cmds.retreat, 'shut', !!r.shut?.[0]); this.under = Z.length && !H.ctl.watched ? r.off[0].map(hit) : null; this.heat(Z.length > 0 && hit(H.lead()));      // under: 떨어질 땅에 선 우리 장수. 고르지 않은 장수는 스스로 비키지 않으니 카드가 붉게 뛴다
    for (const p of H.plates) if (p.team === 0 && p.o.id) cls(p.el, 'blow', Z.length > 0 && hit(p.o)); const blow = !this.on && !H.alone && !H.ctl.watched && this.menIn(r, Z); cls(this.wide, 'blow', blow); cls(this.wide, 'idle', !!H.alone);
    if (this.ask && H.t >= this.ask) { this.ask = 0; const S = H.seen(); if (blow && S) { S.tell = (S.tell || 0) + 1; H.save(); H.hint([keycap(H.K.scatter), '흩어지기', h('span.sp'), '붉은 땅에 선 병사가 덜 쓰러짐'], 'tell', 6); } }
  }
  step() {
    const H = this.hud, r = this.r, live = !!r && H.live === 'fight' && !r.over, q = live ? r.rush?.[0] : null, u = q ? clamp((q.t1 - r.tick) / Math.max(1, q.t1 - q.t0), 0, 1) : 0, next = u > 0 && q.next || null;
    if (u !== this.u) { cls(H.cmds.charge, 'rush', u > 0); this.u = u; this.strip.style.transform = `scaleX(${u.toFixed(3)})`; } if (next !== this.next) { cls(H.cmds[this.next], 'next', false); cls(H.cmds[this.next = next], 'next', true); } cls(this.wide, 'next', u > 0 && H.ctl.soon);
    this.marks.forEach((m, k) => { const o = live ? r.off[1][k] : null, w = o && !o.out && o.warn; m.show(w ? o : null, w ? (r.tick - w.t0) / Math.max(1, w.t1 - w.t0) : 0, w ? H.head(1, k, o) : null, H.rem || 13); });
  }

  // ── 사건 ──
  warn(e) {
    const H = this.hud, k = e.o || 0, o = this.r?.off[e.team]?.[k], s = SKILLS[e.skill]; if (!o || !s) return; this.said[e.team + '/' + k] = e.skill; H.lastCast = e; H.vs?.leave();
    if (!e.team) { H.usedAt = H.t; H.aimOff = 0; const x = o.id === H.leadId && H.at(e.slot ?? 3); if (x) feel.hit(x.e, 'confirm', { sound: false }); }
    H.shoutAt = H.t; H.speak(e.team, k, P.shout(o.id, e.skill), 4, e.skill); H.note(`${nameOf(o)}의 ${s.name}`, e.team ? 'bad' : 'good'); if (!e.team) return;
    const Z = o.warn ? [this.zone(o)] : [], q = H.lead(), men = this.menIn(this.r, Z), S = H.seen(), key = H.K?.scatter, on = [q, ...this.r.off[0]].find(x => x && !x.out && Z.some(z => z.has(x.x, x.z, .5))); if (men || on) this.talk('alarm', 3, 0, on ? this.r.off[0].indexOf(on) : null);      // 떨어질 땅에 우리가 서 있을 때만, 그 땅에 선 장수가 외친다
    this.ask = men && S && !(S.tell >= 3) && key ? H.t + .3 : 0;      // 병사들이 알아서 흩어지기도 하니 조금 뒤에도 그대로면 키를 알려 준다
  }
  heard(e) { const k = e.team + '/' + (e.o || 0); if (this.said[k] !== e.skill) return false; delete this.said[k]; return true; }
  off(e) {
    const H = this.hud, k = e.o || 0, o = this.r?.off[e.team]?.[k], s = SKILLS[e.skill]; delete this.said[e.team + '/' + k]; if (!o || !s || o.out || H.live !== 'fight') return;
    const t = `${nameOf(o)}의 ${josa(s.name, '이/가')} 끊김`; H.note(t, e.team ? 'good' : 'bad'); H.say(t, e.team ? 'good' : 'bad', { key: 'cut' + o.id, gap: 2, pri: 7, sub: e.team ? null : '아직 한 번 남아 있음' }); if (e.team) this.talk('broke'); else this.talk('broken', 4, 0, k);
  }
  // 갇힌 채로 달아나라고 했다: 단추가 고개를 젓고 까닭이 그 위에 뜬다. 장수의 말은 한 판에 한 번
  shut() { if (this.hud.live !== 'fight') return; sfx('ui-deny'); feel.deny(this.hud.cmds.retreat, words().shut?.label || '달아날 길이 막힘'); if (!this.said.shut) { this.said.shut = 1; this.talk('shut', 2); } }
  get shutTip() { const s = words().shut; return `<br><b>${s?.label || '달아날 길이 막힘'}</b><br>${s?.tip || '적의 십면매복에 갇혀 전장을 벗어날 수 없음'}`; }
  // 이름난 말을 탄 장수가 막힌 길을 뚫고 나갔다 { team, o, horse: 보물 id }
  through(e) { const H = this.hud, k = e.o || 0, o = this.r?.off[e.team]?.[k], I = ITEMS.find(i => i.id === e.horse), T = words().burst; if (!o) return; this.talk('burst', 4, e.team, k, LN?.burstOf?.(o.id, e.horse)); if (I && T) H.note(T[e.team](nameOf(o), josa(I.name, '을/를')), e.team ? 'bad' : 'good'); }
  // 돌격한 부대가 처음 부딪히는 순간. 한 판에 편마다 한 번
  shock(e) { const S = this.r?.squads[e.team]?.[e.squad]; if (!S || S.order !== 'charge' || this.said['hit' + e.team]) return; this.said['hit' + e.team] = 1; this.talk('shock', 1, e.team, S.k); }
  quiet(e) { const H = this.hud; H.mod = e.cmd === 'scatter' ? 'scatter' : null; H.pendT = H.t + 1.6; H.marks(); }      // 새 명령 뒤에 말없이 다시 붙인 흩어지기, 저절로 모이기
  // 우리 편의 명령 가운데 여기서 끝나는 것: 돌격 뒤로 미뤄 둔 명령, 흩어지기 풀기
  order(e) {
    const H = this.hud, own = H.t - (H.askAt ?? -9) < .6, tap = (c, how) => { if (own && H.t - (H.byHand ?? -9) > .3) feel.hit(H.cmds[c], how, { sound: false }); };
    if (e.kept) { if (own) H.hint(null, 'order'); tap(e.cmd === 'close' ? 'scatter' : e.cmd, 'pick'); return true; }
    if (e.cmd !== 'close') return false; this.quiet(e); tap('scatter', 'step'); H.bark(0, 'gather', 5); return true;
  }
}
