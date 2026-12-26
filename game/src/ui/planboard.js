// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 진을 짜는 판. 위에서 내려다본 진짜 땅 위에 병사가 한 사람씩 제자리에 서 있고, 부대를 끌어 옮기거나 옆 손잡이로 넓힌다. 고치는 셈은 planedit.js, 그림은 planart.js.
//   const B = new Board({ edit, faction, color, land: 'ford', foe: 적의 이름, room: () => [위, 오른쪽, 아래, 왼쪽](px), on: { pick, change, wish } }); host.append(B.el); await B.ready
//   B.sync()  진이나 고른 것이 바뀐 뒤에 부른다(병사가 새 자리로 달려간다)      B.act('kind')  고친 느낌을 낸다      B.update(dt)  화면마다      B.close()
// 왼쪽 버튼: 부대와 장수를 끌어 옮기고, 빈 땅에서 끌어 여럿을 고른다. 오른쪽 버튼: 땅에 줄을 그으면 고른 부대가 그 줄에 서고, 한 번 누르면 그리로 간다
//   on.pick()  고른 것이 바뀜      on.change(무엇)  마우스로 진을 고쳤음      on.no(글)  할 수 없는 까닭
// 자리는 모두 m로 센다. a 앞 선(땅에 정해진 것)에서 뒤로 몇 m, z 가운데에서 아래로 몇 m. 우리 편은 오른쪽을 본다.
import { h, josa, tip, hideTip, portraitUrl } from './kit.js';
import { feel } from './feel.js';
import { OFFICER, TROOP } from '../data/officers.js';
import { freeSpot, boxOf, SLOTS } from '../battle/plan.js';
import { keyOf, OFF } from './planedit.js';
import { ground, Men, canvas, wedge } from './planart.js';
import * as P from './hud-parts.js';

const SIN = Math.sin(55 * Math.PI / 180), WIDE = 36, PAD = 1.35, NEAR = 9, BIG = 1.25;      // 내려다보는 각도, 화면에 담는 폭의 절반(m), 부대 둘레의 여유(m), 이만큼(px) 가까우면 다른 부대의 끝이나 가운데에 붙는다, 병사는 알아보기 쉽게 진짜보다 조금 크게 그린다
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), still = matchMedia('(prefers-reduced-motion: reduce)'), nameOf = id => OFFICER[id]?.name || '장수', whoKey = (o, k) => o.id || 'm' + k;
export const KIND = Object.fromEntries(Object.keys(TROOP).map(k => [k, TROOP[k].short])), kindName = (kind, ride) => (ride ? '말 탄 ' : '') + KIND[kind];
export const COUNT = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열하나', '열둘', '열셋', '열넷', '열다섯', '열여섯'];
export const rowText = q => (q.shape === 'wedge' ? '쐐기' : q.shape === 'ring' ? '둥글게' : q.ranks === 1 ? `${q.F}명 한 줄` : q.F === 1 ? '뒤로 길게 한 줄' : `${q.F}명씩 ${q.ranks}줄`);
const SHOUT = { sword: ['shield', .8], spear: ['spear', .8], bow: ['bow-draw', .9] };

export class Board {
  constructor(o) {
    this.o = o; this.E = o.edit; this.on = o.on || {}; this.units = new Map(); this.offs = new Map(); this.hot = null; this.grab = null; this.guides = []; this.puffs = []; this.echo = []; this.dirty = true; this.dead = false; this.beat = 0; this.first = true;
    this.back = h('canvas.pl-land'); this.front = h('canvas.pl-men'); this.cx = this.front.getContext('2d'); this.frame = h('i.pl-frame', { hidden: true }); this.spot = h('i.pl-spot'); this.say = h('div.pl-say'); this.dist = h('div.pl-dist', { 'aria-hidden': 'true' }); this.grips = [-1, 1].map(s => h('i.pl-grip', { 'data-cur': 'grab', 'data-side': s, hidden: true }, h('i')));
    this.over = h('div.pl-over', { 'data-feel': 'none' }, this.dist, this.spot, this.grips, this.frame, this.say); this.el = h('div.pl-board', { role: 'application', 'aria-label': '진을 짜는 판' }, this.back, this.front, this.over);
    const v = this.over; v.addEventListener('pointerdown', e => this.down(e)); v.addEventListener('pointermove', e => this.moved(e)); v.addEventListener('pointerup', e => this.up(e)); v.addEventListener('pointercancel', () => this.drop(true)); v.addEventListener('lostpointercapture', e => { if (this.grab?.id === e.pointerId) this.drop(true); }); v.addEventListener('pointerleave', () => { if (!this.grab) this.hover(null); }); v.addEventListener('wheel', e => this.wheel(e), { passive: false }); v.addEventListener('contextmenu', e => e.preventDefault());
    this.eye = new ResizeObserver(() => this.size()); this.eye.observe(this.el); this.ready = ground(o.land, o.color).then(async g => { this.land = g; this.size(); await this.men?.ready; this.sync(); this.dirty = true; return this; });
  }
  close() { this.dead = true; this.eye.disconnect(); this.el.remove(); }
  async setLand(name) { this.o.land = name; this.land = await ground(name, this.o.color); this.size(); }

  // ── 자리와 크기 ──
  size() {
    const W = this.el.clientWidth, H = this.el.clientHeight; if (!W || !H || !this.land) return; const [t, r, b, l] = this.o.room?.() || [0, 0, 0, 0], d = Math.min(2, devicePixelRatio || 1), Z = this.E.zone, s = (H - t - b) / (WIDE * 2 * SIN + 4.6), see = (W - r - l) / s, ahead = clamp(see - (Z.back - Z.front) - 5, 15, 48);
    Object.assign(this, { W, H, d, s, S: s * SIN, x0: W - r - ahead * s, y0: t + (H - t - b) / 2 + .55 * s, rem: parseFloat(getComputedStyle(document.documentElement).fontSize) }); for (const c of [this.back, this.front]) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
    if (this.men?.s !== s * d * BIG) { const m = new Men(this.o.faction, this.o.color, s * d * BIG); this.men ||= m; m.ready.then(() => { if (!this.dead) { this.men = m; this.dirty = true; } }).catch(e => console.error(e)); if (!this.men.K.bow) this.men = m; } this.floor(); this.dirty = true; if (!this.units.size) this.sync();
  }
  X(a) { return this.x0 - a * this.s; } Y(z) { return this.y0 + z * this.S; }
  at(e) { const r = this.el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  get shift() { return this.E.placed.front - this.E.zone.front; }                     // 땅이 모자라 앞 선을 내었으면 그만큼(음수)
  // 바뀌지 않는 바닥: 땅, 쓸 수 없는 데의 그늘, 10m 눈금, 앞 선
  floor() {
    const g = this.back.getContext('2d'), { land: L, d, W, H, s, S } = this, Z = this.E.zone, sh = this.shift, k = s / L.s; this.was = sh; g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#1a1209'; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high'; const lx = this.X(L.back), ly = this.Y(-L.z), lw = L.w * k, lh = L.h * k; g.drawImage(L.img, lx, ly, lw, lh); g.fillStyle = 'rgba(30, 20, 8, .16)'; g.fillRect(0, 0, W, H);      // 병사가 돋보이게 땅은 조금 가라앉힌다
    const fade = (x0, y0, x1, y1) => { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, '#1a1209'); q.addColorStop(1, 'rgba(26, 18, 9, 0)'); g.fillStyle = q; g.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0) || W, Math.abs(y1 - y0) || H); }; if (lx > 0) fade(lx, 0, lx + 9 * s, 0); if (lx + lw < W) fade(lx + lw, 0, lx + lw - 9 * s, 0); if (ly > 0) fade(0, ly, 0, ly + 5 * S); if (ly + lh < H) fade(0, ly + lh, 0, ly + lh - 5 * S);
    const l = this.X(Z.back - Z.front), r = this.X(sh), t = this.Y(-Z.half) - .5 * s, b = this.Y(Z.half) + .5 * s, soft = 2.6 * s;      // 쓸 수 있는 땅만 밝게
    g.fillStyle = 'rgba(12, 7, 3, .46)'; g.beginPath(); g.rect(0, 0, W, H); g.rect(l, t, r - l, b - t); g.fill('evenodd'); for (const [x0, y0, x1, y1] of [[l, 0, l + soft, 0], [0, t, 0, t + soft], [0, b, 0, b - soft]]) { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, 'rgba(12, 7, 3, .3)'); q.addColorStop(1, 'rgba(12, 7, 3, 0)'); g.fillStyle = q; x0 === x1 ? g.fillRect(l, Math.min(y0, y1), r - l, soft) : g.fillRect(x0, t, soft, b - t); }
    g.lineWidth = 1; for (let a = 10; a < Z.back - Z.front - .5; a += 10) { g.strokeStyle = a % 50 ? 'rgba(255, 248, 224, .17)' : 'rgba(255, 248, 224, .34)'; const x = Math.round(this.X(a)) + .5; if (x < l + 2) break; g.beginPath(); g.moveTo(x, t); g.lineTo(x, b); g.stroke(); } g.strokeStyle = 'rgba(255, 248, 224, .15)'; for (let z = -30; z <= 30; z += 10) if (Math.abs(z) < Z.half - 1) { const y = Math.round(this.Y(z)) + .5; g.beginPath(); g.moveTo(l, y); g.lineTo(r, y); g.stroke(); }
    g.setLineDash([.55 * s, .4 * s]); g.strokeStyle = 'rgba(255, 238, 196, .42)'; g.lineWidth = Math.max(1, .09 * s); g.beginPath(); g.moveTo(r, t); g.lineTo(l, t); g.lineTo(l, b); g.lineTo(r, b); g.stroke(); g.setLineDash([]);
    const q = g.createLinearGradient(r - 1.4 * s, 0, r, 0); q.addColorStop(0, 'rgba(255, 214, 120, 0)'); q.addColorStop(1, 'rgba(255, 214, 120, .34)'); g.fillStyle = q; g.fillRect(r - 1.4 * s, t, 1.4 * s, b - t); g.fillStyle = '#2a1606'; g.fillRect(r - 1, t - .3 * s, .3 * s + 2, b - t + .6 * s); g.fillStyle = '#ffdc8c'; g.fillRect(r, t - .3 * s, .3 * s, b - t + .6 * s);
    g.lineJoin = 'round'; for (let z = -Z.half + 6; z < Z.half - 3; z += 12) { const y = this.Y(z), w = .62 * s; g.beginPath(); g.moveTo(r + 1.05 * s, y - w); g.lineTo(r + 1.05 * s + w, y); g.lineTo(r + 1.05 * s, y + w); g.closePath(); g.strokeStyle = 'rgba(30, 14, 4, .85)'; g.lineWidth = Math.max(2, .18 * s); g.stroke(); g.fillStyle = '#ffdc8c'; g.fill(); }      // 적이 있는 쪽을 가리키는 촉
    this.dist.style.transform = `translate(${(r + 2.1 * s).toFixed(1)}px, ${t.toFixed(1)}px)`; this.dist.replaceChildren(h('b', '앞 선'), h('span', this.o.gap ? `적의 앞줄까지 ${Math.round(this.o.gap + sh)}m` : ''));
  }

  // ── 병사 ── 진이 바뀌면 저마다 새 자리를 받고 거기까지 달려간다. 대열이 달라지면 가장 가까운 사람이 그 자리를 맡는다
  sync() {
    if (!this.land || !this.s) return; const { E } = this, D = E.placed, sh = this.shift, seen = new Set(), oseen = new Set(); if (this.was !== sh) this.floor();
    for (const q of D.squads) {
      const key = keyOf(q), id = whoKey(E.who[q.k], q.k) + '/' + q.slot; seen.add(id); let u = this.units.get(id); const a0 = sh - q.f, sig = [q.shape, q.F, q.fs, q.rs, q.n].join();
      if (!u) { const in_ = this.first ? 9 + (a0 % 7) : 3; u = { id, men: Array.from({ length: q.n }, (_, i) => { const r = Math.random(); return { i, a: a0 + q.men[i * 2] + in_ + r * 3, z: q.z + q.men[i * 2 + 1], v: 0, k: 7.5 + r * 5, seed: r * 60 | 0, dir: 0, face: 0, ph: r * 5, run: false, al: 0, hop: 0 }; }), sign: this.sign(), a: a0 + in_, z: q.z, v: 0, sig, flash: 0, warm: 0, fade: 0 }; this.units.set(id, u); }
      else if (u.sig !== sig || u.men.length !== q.n) {      // 옛 자리와 새 자리를 저마다의 가운데에 맞춰 놓고 가까운 것끼리 잇는다
        const M = u.men, ca = M.reduce((s, m) => s + m.a, 0) / M.length, cz = M.reduce((s, m) => s + m.z, 0) / M.length; let na = 0, nz = 0; for (let i = 0; i < q.n; i++) { na += q.men[i * 2] / q.n; nz += q.men[i * 2 + 1] / q.n; } const free = new Set(M); for (let i = 0; i < q.n; i++) { let best = null, bd = 1e9; for (const m of free) { const d = (m.a - ca - q.men[i * 2] + na) ** 2 + (m.z - cz - q.men[i * 2 + 1] + nz) ** 2; if (d < bd) { bd = d; best = m; } } if (!best) break; free.delete(best); best.i = i; } u.sig = sig;
      }
      const other = E.duo && !E.solo && q.k === 1; if (u.kind !== q.kind || u.ride !== q.ride) { u.kind = q.kind; u.ride = q.ride; u.sign.firstChild.replaceChildren(P.pic('troop-' + q.kind, '100%', () => P.arm(q.kind)), q.ride ? P.glyph('horse', '100%', 'hs') : ''); } u.key = key; u.q = q; u.two = other; u.gone = false;
      for (const m of u.men) { m.ta = a0 + q.men[m.i * 2]; m.tz = q.z + q.men[m.i * 2 + 1]; const fw = q.half - q.men[m.i * 2], sd = q.men[m.i * 2 + 1]; m.face = q.shape === 'ring' ? Math.round(Math.atan2(-sd, fw) / (Math.PI / 4)) & 7 : 0; }
    }
    for (const u of this.units.values()) if (!seen.has(u.id)) u.gone = true;
    D.offs.forEach((o, k) => { if (!o || !E.who[k].id) return; const id = E.who[k].id; oseen.add(id); let c = this.offs.get(id); if (!c) { c = { id, el: h('div.pl-off', { 'data-off': k, 'data-cur': 'grab' }, h('i', { style: { backgroundImage: `url("${portraitUrl(id, 4)}")` } }), h('b', nameOf(id))), a: sh - o.f + 6, z: o.z }; c.el.style.setProperty('--fc', this.o.color); this.over.insertBefore(c.el, this.frame); this.offs.set(id, c); } c.k = k; c.el.dataset.off = k; c.ta = sh - o.f; c.tz = o.z; c.o = o; c.gone = false; });
    for (const c of this.offs.values()) if (!oseen.has(c.id)) c.gone = true; this.first = false; this.mark(); this.dirty = true;
  }
  sign() { const e = h('i.pl-sign', { 'aria-hidden': 'true' }, h('span')); this.over.insertBefore(e, this.frame); return e; }
  // 고른 것의 표시: 손잡이는 줄지어 선 부대 하나만 골랐을 때
  mark() { const sel = this.E.sel, L = this.E.squads, one = L.length === 1 && L[0].shape === 'rows' && !this.lift ? L[0] : null; this.one = one ? keyOf(one) : null; for (const g of this.grips) g.hidden = !one; for (const c of this.offs.values()) c.el.classList.toggle('on', sel.has(OFF + c.k)); this.dirty = true; }
  unit(key) { for (const u of this.units.values()) if (u.key === key && !u.gone) return u; return null; }
  rect(q, f = q.f, z = q.z) { const a = this.shift - f; return { l: this.X(a + q.depth + PAD), r: this.X(a - PAD), t: this.Y(z - q.half - PAD) - .5 * this.s, b: this.Y(z + q.half + PAD) }; }
  put(q) { const r = this.rect(q), e = this.spot.style; e.transform = `translate(${r.l}px, ${r.t}px)`; e.width = r.r - r.l + 'px'; e.height = r.b - r.t + 'px'; return this.spot; }
  no(text, q) { let e = null; if (q) e = this.put(q); else if (this.pt) { const r = 2 * this.rem, s = (e = this.spot).style; s.transform = `translate(${this.pt.x - r}px, ${this.pt.y - r}px)`; s.width = s.height = 2 * r + 'px'; } feel.deny(e, text); this.on.no?.(text); }

  // 고친 느낌. kind 병종, shape 대열, gap 간격, row 한 줄, drop 내려놓음, style 밑그림
  act(what, keys = this.E.sel) {
    const L = [...this.units.values()].filter(u => !u.gone && keys.has(u.key)); for (const u of L) { u.flash = what === 'row' ? .5 : 1; if (what === 'kind' || what === 'shape' || what === 'style') u.men.forEach(m => { m.hop = 1 + (m.i % 9) * .11; }); if (what === 'drop') for (let i = 0; i < 16; i++) { const q = u.q, m = u.men[i * 7 % u.men.length]; this.puffs.push({ a: m.ta + Math.random() - .5, z: m.tz + (Math.random() - .5), t: -.1 - Math.random() * .16, r: q.ride ? 1.5 : 1.05 }); } }
    if (what === 'kind') { const [n, gain] = SHOUT[L[0]?.kind] || ['drum-rim', 1]; feel.say(n, { gain }); } else if (what === 'drop') { feel.say('drum-mid', { gain: .5 }); feel.say(L.some(u => u.ride) ? 'horse-snort' : 'armor', { gain: .55 }); } else if (what === 'style') { feel.say('drum-mid'); feel.say('armor', { gain: .5 }); } else if (what === 'shape') { feel.say('drum-rim'); feel.say('armor', { gain: .45 }); } this.dirty = true;
  }

  // ── 마우스 ──
  hit(x, y) { let best = null, bd = 1e9; for (const q of this.E.placed.squads) { const r = this.rect(q); if (x < r.l || x > r.r || y < r.t || y > r.b) continue; const d = Math.hypot(x - (r.l + r.r) / 2, y - (r.t + r.b) / 2); if (d < bd) { bd = d; best = q; } } return best; }
  down(e) {
    if (e.button === 2) { this.right(e); return; } if (e.button !== 0 || this.grab) return; hideTip(); const { x, y } = this.at(e), E = this.E, t = e.target.closest?.('.pl-grip, .pl-off'), add = e.shiftKey || e.ctrlKey; this.over.setPointerCapture(e.pointerId); const G = this.grab = { x, y, id: e.pointerId, at: performance.now(), on: false }, twice = this.last && G.at - this.last.at < 340 && Math.hypot(x - this.last.x, y - this.last.y) < 8 ? this.last : null; this.last = null;
    if (t?.classList.contains('pl-grip')) { const q = E.by.get(this.one); if (!q) { this.grab = null; return; } Object.assign(G, { do: 'wide', side: +t.dataset.side, key: this.one, half: q.half, F: q.F, q }); E.hold(); this.over.dataset.cur = 'grabbing'; t.classList.add('on'); feel.say('ui-press'); this.tell(q); return; }
    if (t) { const k = +t.dataset.off, key = OFF + k; if (twice?.key === key) { this.pick(E.keys(q => q.k === k), add); this.grab = null; return; } if (add) { E.toggle(key); this.picked(); } else if (!E.sel.has(key) || E.sel.size > 1) this.pick([key]); const o = E.placed.offs[k]; Object.assign(G, { do: 'off', k, key, f: o.f, z: o.z }); this.last = { ...G }; return; }
    const q = this.hit(x, y); if (!q) { Object.assign(G, { do: 'frame', add, was: new Set(E.sel) }); return; } const key = keyOf(q); if (twice?.key === key) { this.pick(E.alike(q), add); this.grab = null; return; }
    if (add) { E.toggle(key); this.picked(q); if (!E.sel.has(key)) { this.grab = null; return; } } else if (!E.sel.has(key)) this.pick([key]); else G.alone = E.sel.size > 1; Object.assign(G, { do: 'move', key, q }); this.last = { ...G };
  }
  pick(keys, add = false) { if (this.E.pick(keys, add)) this.picked(); }
  picked() { feel.say(this.E.sel.size ? 'ui-pick' : 'ui-unpick', { gain: .8 }); for (const u of this.units.values()) if (this.E.sel.has(u.key)) u.flash = Math.max(u.flash, .55); this.mark(); this.on.pick?.(); }
  moved(e) {
    const p = this.at(e), G = this.grab; this.pt = p; if (!G) { const t = e.target.closest?.('.pl-grip, .pl-off'), q = t ? null : this.hit(p.x, p.y); this.over.dataset.cur = t || q ? 'grab' : 'arrow'; this.hover(q ? keyOf(q) : t?.dataset.off !== undefined ? OFF + +t.dataset.off : null); return; }
    if (!G.on) { if (Math.hypot(p.x - G.x, p.y - G.y) < 5) return; G.on = true; this.last = null; if (G.do === 'move' || G.do === 'off') this.raise(G); if (G.do === 'line') { this.over.dataset.cur = 'arrow'; feel.say('ui-press'); } else if (G.do !== 'frame') this.over.dataset.cur = 'grabbing'; } G.p = p; this.dirty = true;
  }
  // 부대를 들어 올린다. 붙을 만한 줄(다른 부대의 끝과 가운데, 바로 옆과 바로 뒤, 한가운데, 맞은편의 같은 자리)을 미리 셈해 둔다
  raise(G) {
    const E = this.E, D = E.placed; feel.say('armor', { gain: .32 }); if (G.do === 'off') { this.lift = { off: G.k, df: 0, dz: 0 }; this.mark(); return; }
    const keys = new Set(E.squads.map(keyOf)), q = E.by.get(G.key), opt = E.opt, Z = E.zone, zs = [[0, null]], fs = [[0, null]]; this.lift = { keys, df: 0, dz: 0 }; G.keys = keys; G.q = q; if (E.duo && !E.solo) zs.push([-Z.half / 2, null], [Z.half / 2, null]);
    for (const o of D.squads) if (!keys.has(keyOf(o))) {
      const B = boxOf(o), b = boxOf(q); zs.push([o.z, o], [o.z - o.half + q.half, o], [o.z + o.half - q.half, o]); if (E.duo && !E.solo && o.k !== q.k) zs.push([-o.z, o]); fs.push([o.f, o], [o.f - o.depth + q.depth, o]);
      for (const s of [-1, 1]) { const p = freeSpot({ ...b, f: Math.min(o.f, 0), z: o.z + s * (o.half + q.half) }, [B], Z, opt); if (p && Math.abs(p.f - o.f) < .1) zs.push([p.z, o, true]); } const p = freeSpot({ ...b, f: o.f - o.depth, z: o.z }, [B], Z, opt); if (p && Math.abs(p.z - o.z) < .1) fs.push([p.f, o, true]); if (o.f + q.depth < -2) { const n = freeSpot({ ...b, f: o.f + q.depth, z: o.z }, [B], Z, opt); if (n && Math.abs(n.z - o.z) < .1) fs.push([n.f, o, true]); }
    } G.zs = zs; G.fs = fs; const box = E.squads.map(w => [w.f, w.f - w.depth, w.z - w.half, w.z + w.half]); G.can = [Z.front - Z.back - Math.min(...box.map(b => b[1])), -Math.max(...box.map(b => b[0])), -Z.half - Math.min(...box.map(b => b[2])), Z.half - Math.max(...box.map(b => b[3]))]; this.mark();      // can: 고른 것이 땅을 벗어나지 않고 움직일 수 있는 끝(뒤, 앞, 위, 아래)
  }
  // 끄는 동안 화면마다 한 번: 붙을 줄을 찾고, 내려놓으면 설 자리(그림자)를 셈한다
  drag() {
    const G = this.grab, E = this.E, p = G?.p; if (!p) return; G.p = null; const s = this.s, S = this.S;
    if (G.do === 'frame') { const l = Math.min(p.x, G.x), t = Math.min(p.y, G.y), w = Math.abs(p.x - G.x), hh = Math.abs(p.y - G.y); this.frame.hidden = false; Object.assign(this.frame.style, { transform: `translate(${l}px, ${t}px)`, width: w + 'px', height: hh + 'px' }); const keys = new Set(G.add ? G.was : []); for (const q of E.placed.squads) { const r = this.rect(q); if (r.l < l + w && r.r > l && r.t < t + hh && r.b > t) keys.add(keyOf(q)); } if (E.pick(keys)) { feel.say('ui-hover'); this.mark(); this.on.pick?.(); } return; }
    if (G.do === 'wide') { const w = Math.max(0, G.half * 2 + G.side * (p.y - G.y) / S), F = clamp(Math.round(w / G.q.fs) + 1, 1, E.most(G.q)); if (F !== G.F) { const up = F > G.F; if (E.widen(G.key, G.side, F) === null) { if (G.bad !== F) { G.bad = F; this.no('자리가 모자람', E.by.get(G.key)); } return; } G.F = F; feel.say('ui-step', { gain: .7, rate: up ? 1.12 : .92 }); this.sync(); this.on.wish?.(); } this.tell(E.by.get(G.key)); return; }
    if (G.do === 'line') { this.trail(G, p); return; }
    let df = (p.x - G.x) / s, dz = (p.y - G.y) / S; const L = this.lift; this.guides = [];
    if (G.do === 'off') { L.df = df; L.dz = dz; const q = E.offAt(G.k, G.f + df, G.z + dz); L.rest = q && Math.hypot(q.f - G.f - df, q.z - G.z - dz) > .3 ? q : null; this.tell(null, `${nameOf(E.who[G.k].id)} · ${this.far(G.f + df)}`, this.over_(G.f + df, G.z + dz)); return; }
    const C = G.can; df = clamp(df, Math.min(0, C[0]), Math.max(0, C[1])); dz = clamp(dz, Math.min(0, C[2]), Math.max(0, C[3])); const mate = G.keys.size === 1 ? this.mate(p, G.q, G.q.f + df, G.q.z + dz) : null, now = performance.now(); L.swap = L.got = null; G.wait = 0;
    if (!mate) G.mate = null; else {      // 다른 부대 위: 스쳐 지나가는 동안에는 가만히 있고, 잠깐 머물거나 놓으면 둘이 자리를 맞바꾼다
      const key = keyOf(mate); if (G.mate !== key) { G.mate = key; G.since = now; G.swap = undefined; } if (!G.end && now - G.since < 90) { G.wait = now + 90; G.last = p; } else {
        if (G.swap === undefined) { G.swap = E.ahead(() => E.swap(G.key, key)); if (G.swap) feel.say('ui-step', { gain: .7, rate: 1.2 }); }
        if (G.swap) { const P = G.swap, w = P.squads.find(o => keyOf(o) === G.key); L.df = this.shift - G.q.f - P.front + E.zone.front + w.f; L.dz = w.z - G.q.z; L.rest = L.off = null; L.swap = key; L.got = P; L.who = new Set([G.key, key]); L.moves = this.moves(P); G.snap = ''; this.over.dataset.cur = 'grabbing'; this.tell(null, `${josa(kindName(mate.kind, mate.ride), '과/와')} 자리를 맞바꿈`, null, this.rect(G.q, G.q.f + L.df, G.q.z + L.dz)); return; }
      }
    }
    const q = G.q, tol = NEAR / s, near = (L, v, t) => { let b = null, bd = t; for (const c of L) { const d = Math.abs(c[0] - v) + (c[2] ? .02 : 0); if (d < bd) { bd = d; b = c; } } return b; }, f = q.f + df, z = q.z + dz, zc = near(G.zs, z, tol / SIN), fc = near(G.fs, f, tol); if (zc) dz = zc[0] - q.z; if (fc) df = fc[0] - q.f;
    const id = (zc ? zc[0].toFixed(1) : '') + '|' + (fc ? fc[0].toFixed(1) : ''); if (id !== G.snap && ((zc && zc[0].toFixed(1) !== G.snap?.split('|')[0]) || (fc && fc[0].toFixed(1) !== G.snap?.split('|')[1]))) feel.say('ui-step', { gain: .4, rate: 1.2 }); G.snap = id; if (zc) this.guide('z', q, q.f + df, q.z + dz, zc); if (fc) this.guide('f', q, q.f + df, q.z + dz, fc);
    L.df = df; L.dz = dz; L.rest = E.rest(G.keys, df, dz); L.off = null; if (L.rest) for (const [k, r] of L.rest) { const w = E.by.get(k); if (Math.hypot(r.f - w.f - df, r.z - w.z - dz) > .3) L.off = true; } this.over.dataset.cur = L.rest ? 'grabbing' : 'no'; this.tell(null, this.far(q.f + df) + (!L.rest ? ' · 자리가 모자람' : G.mate !== null && G.swap === null && L.off ? ' · 맞바꾸기에는 자리가 좁음' : ''), null, this.rect(q, q.f + df, q.z + dz));
  }
  // 끌고 온 부대와 자리를 맞바꿀 부대: 마우스나 끌고 온 부대의 가운데가 그 부대의 가운데쯤에 있을 때
  mate(p, q, f, z) { const m = this.spotAt(p), c = f - q.depth / 2, far = (o, f, z) => Math.max(Math.abs(z - o.z) / Math.max(1.8, (o.half + PAD) * .66), Math.abs(f - o.f + o.depth / 2) / Math.max(1.8, (o.depth / 2 + PAD) * .66)); let best = null, bd = 1; for (const o of this.E.placed.squads) { if (o === q) continue; const d = Math.min(far(o, c, z), far(o, m.f, m.z)); if (d < bd) { bd = d; best = o; } } return best; }
  // 지금과 다른 자리나 다른 모습으로 서게 되는 부대들
  moves(P) { const { E } = this, sh = P.front - E.zone.front; return new Set(P.squads.filter(q => { const o = E.by.get(keyOf(q)); return o.F !== q.F || o.shape !== q.shape || Math.hypot(sh - q.f - this.shift + o.f, q.z - o.z) > .3; }).map(keyOf)); }
  over_(f, z) { return { x: this.X(this.shift - f), y: this.Y(z) - 1.9 * this.rem }; }
  far(f) { const m = Math.round(-f); return m > 0 ? `앞 선에서 ${m}m 뒤` : m < 0 ? `앞 선보다 ${-m}m 앞` : '앞 선'; }
  // 맞춰진 줄을 금빛 가는 선으로. 맞은편(o)까지 잇는다
  guide(axis, q, f, z, [v, o, beside]) {
    const sh = this.shift, A = [sh - f, sh - f + q.depth], B = o ? [sh - o.f, sh - o.f + o.depth] : [sh, this.E.zone.back - this.E.zone.front]; if (axis === 'z') { const line = beside ? null : !o ? z : Math.abs(o.z - v) < .06 || Math.abs(o.z + v) < .06 ? z : Math.abs(o.z - o.half + q.half - v) < .06 ? z - q.half - PAD : z + q.half + PAD; if (line !== null) this.guides.push([Math.min(A[0], B[0]) - 3, line, Math.max(A[1], B[1]) + 3, line]); if (o && Math.abs(o.z + v) < .06 && Math.abs(o.z) > 1) this.guides.push([Math.min(A[0], B[0]) - 3, o.z, Math.max(A[1], B[1]) + 3, o.z]); }
    else { const a = beside ? null : !o || Math.abs(o.f - v) < .06 ? sh - f - PAD : sh - f + q.depth + PAD; if (a !== null) this.guides.push([a, Math.min(z - q.half, o ? o.z - o.half : z) - 3, a, Math.max(z + q.half, o ? o.z + o.half : z) + 3]); }
  }
  up() {
    const G = this.grab, E = this.E; if (!G) return; G.end = true; if (G.wait && !G.p) G.p = G.last; if (G.p) this.drag(); if (G.do === 'line') { this.drawn(G); return; } if (G.do === 'frame' && !G.on && !G.add && E.sel.size) this.pick([]); if (G.do === 'move' && !G.on && G.alone) this.pick([G.key]);
    if (G.on && G.do === 'move' && this.lift.got) { const { swap, who } = this.lift, did = E.swap(G.key, swap); this.drop(); if (did) { this.sync(); this.act('drop', who); this.on.change?.('move'); } return; }
    if (G.on && G.do === 'move') { const r = this.lift.rest; if (!r) { this.drop(true); this.no('자리가 모자람', E.by.get(G.key)); return; } const keys = G.keys, did = E.place(r); this.drop(); if (did) { this.sync(); this.act('drop', keys); this.on.change?.('move'); } else if (did === null) this.no('자리가 모자람', E.by.get(G.key)); return; }
    if (G.on && G.do === 'off') { const { df, dz } = this.lift, did = E.moveOff(G.k, G.f + df, G.z + dz); this.drop(); if (did) { this.sync(); feel.say('horse-snort', { gain: .5 }); feel.say('drum-mid', { gain: .4 }); this.on.change?.('off'); } else if (did === null) this.no('설 자리가 없음'); return; }
    this.drop();
  }
  drop(back = false) { const G = this.grab; this.grab = null; this.lift = null; this.guides = []; this.frame.hidden = true; for (const g of this.grips) g.classList.remove('on'); if (G?.do === 'wide') { if (back) { this.E.load(this.E.held); this.E.held = null; this.sync(); } else if (this.E.release()) { this.act('row'); this.on.change?.('row'); } } this.tell(null); this.over.dataset.cur = 'arrow'; try { this.over.releasePointerCapture(G.id); } catch { /* 이미 놓음 */ } this.mark(); if (this.pt) { const q = this.hit(this.pt.x, this.pt.y); this.hover(q ? keyOf(q) : null); } }
  get busy() { return !!this.grab?.on; }

  // ── 오른쪽 버튼 ── 끌면 땅에 줄을 긋는다. 고른 부대가 그 줄에 서고, 놓기 전에 한 사람 한 사람의 자리가 보인다. 끌지 않고 누르면 그리로 간다. 고른 것이 없으면 누른 부대부터 고른다
  spotAt(p) { return { f: this.shift - (this.x0 - p.x) / this.s, z: (p.y - this.y0) / this.S }; }
  right(e) {
    if (this.grab) return; hideTip(); const p = this.pt = this.at(e), E = this.E, fresh = !E.sel.size; if (fresh) { const o = e.target.closest?.('.pl-off'), q = o ? null : this.hit(p.x, p.y); if (!o && !q) { this.no('부대를 먼저 고름'); return; } this.pick([o ? OFF + +o.dataset.off : keyOf(q)]); }
    const L = E.squads; this.over.setPointerCapture(e.pointerId); this.last = null; this.grab = { ...p, id: e.pointerId, at: performance.now(), on: false, do: 'line', fresh, a: this.spotAt(p), keys: new Set(L.map(keyOf)), k: L.length ? null : [...E.sel][0] - OFF };
  }
  trail(G, p) {
    if (!this.lift) { this.lift = {}; this.mark(); } const E = this.E, Z = E.zone, lim = q => ({ f: clamp(q.f, E.placed.front - Z.back, 0), z: clamp(q.z, -Z.half, Z.half) }), to = this.spotAt(p); if (G.k !== null) { const r = E.offAt(G.k, to.f, to.z); this.lift = { rest: r, to }; this.over.dataset.cur = r ? 'arrow' : 'no'; this.tell(null, `${nameOf(E.who[G.k].id)} · ${this.far(r ? r.f : to.f)}`, { x: p.x, y: p.y }); return; }
    // 줄에서 떨어진 데밖에 자리가 없으면 그렇다고 말하고, 한 걸음도 못 옮기면 자리가 모자란 것이다
    const a = lim(G.a), b = lim(to), see = E.ahead(() => E.line(G.keys, a, b)), P = see || E.placed, moves = this.moves(P), len = Math.max(.01, (b.f - a.f) ** 2 + (b.z - a.z) ** 2), off = Math.min(...P.squads.filter(q => G.keys.has(keyOf(q))).map(q => { const k = clamp(((q.f - a.f) * (b.f - a.f) + (q.z - a.z) * (b.z - a.z)) / len, 0, 1); return Math.hypot(q.f - a.f - (b.f - a.f) * k, q.z - a.z - (b.z - a.z) * k); })) > 2.5, got = off && ![...G.keys].some(k => moves.has(k)) ? null : see, L = got ? got.squads.filter(q => G.keys.has(keyOf(q))) : [], q = L[0], sig = L.map(q => q.F).join(), sum = L.reduce((n, q) => n + q.F, 0); if (sig !== G.sig) { if (G.sig !== undefined) feel.say(got ? 'ui-step' : 'ui-deny', { gain: got ? .6 : .4, rate: sum >= (G.sum || 0) ? 1.12 : .92 }); G.sig = sig; G.sum = sum; }
    this.lift = { line: [a, b], got, who: G.keys, moves }; this.over.dataset.cur = got ? 'arrow' : 'no'; const same = q && L.every(o => o.F === q.F && o.ranks === q.ranks && o.shape === q.shape); this.tell(null, !got ? '자리가 모자람' : (L.length > 1 ? `부대 ${COUNT[L.length] || L.length}` : `${kindName(q.kind, q.ride)} ${q.n}명`) + (off ? ' · 가까운 빈자리로' : same ? ' · ' + rowText(q) : ''), { x: p.x, y: p.y, under: b.z > a.z });
  }
  drawn(G) {
    const E = this.E, L = this.lift; this.drop(); if (!G.on) { if (!G.fresh) this.go(G); return; } if (G.k !== null) { this.sent(E.moveOff(G.k, L.to.f, L.to.z), G); return; }
    const did = L.got ? E.line(G.keys, ...L.line) : null; if (did) this.echo.push({ a: L.line[0], b: L.line[1], t: 0 }); this.sent(did, G);
  }
  // 한 번 누른 데로: 여럿이면 서로의 모양을 지킨 채 그 가운데가 간다
  go(G) {
    const E = this.E, { a } = G, L = E.squads; let did; if (G.k !== null) did = E.moveOff(G.k, a.f, a.z);
    else { const t = L.length === 1 ? this.hit(G.x, G.y) : null; if (t && t === L[0]) return; if (t) { const did = E.swap(keyOf(L[0]), keyOf(t)); if (did) { this.echo.push({ a, t: 0 }); this.sent(did, { ...G, keys: new Set([keyOf(L[0]), keyOf(t)]) }); return; } } const mid = (hi, lo) => (Math.max(...L.map(hi)) + Math.min(...L.map(lo))) / 2; did = E.move(G.keys, a.f - mid(q => q.f, q => q.f - q.depth), a.z - mid(q => q.z + q.half, q => q.z - q.half)); }
    if (did) this.echo.push({ a, t: 0 }); this.sent(did, G);
  }
  sent(did, G) { if (did) { this.sync(); if (G.k === null) this.act('drop', G.keys); else { feel.say('horse-snort', { gain: .5 }); feel.say('drum-mid', { gain: .4 }); } this.on.change?.('line'); } else if (did === null) this.no(G.k === null ? '자리가 모자람' : '설 자리가 없음'); else feel.say('ui-press', { gain: .6 }); }
  hover(key) { if (key === this.hot) return; this.hot = key; if (key !== null) feel.say('ui-hover'); const q = key === null || key >= OFF ? null : this.E.by.get(key); for (const c of this.offs.values()) c.el.classList.toggle('hot', key === OFF + c.k || (q && q.k === c.k)); if (q) this.tell(q); else if (key >= OFF) { const k = key - OFF, o = this.E.placed.offs[k]; if (o) this.tell(null, `${nameOf(this.E.who[k].id)} · 끌어서 옮김`, this.over_(o.f, o.z)); } else this.tell(null); this.dirty = true; }
  wheel(e) { e.preventDefault(); if (this.grab || !e.deltaY) return; const { x, y } = this.at(e), q = this.hit(x, y); if (!q) return; this.on.row?.(this.E.sel.has(keyOf(q)) ? new Set(this.E.squads.map(keyOf)) : new Set([keyOf(q)]), e.deltaY < 0 ? 1 : -1, q); const p = this.E.by.get(keyOf(q)); if (p) this.tell(p); }
  // 부대 위에 뜨는 짧은 말. q가 있으면 그 부대의 병종과 줄, 아니면 글과 자리
  tell(q, text, at, box) {
    const e = this.say; if (!q && !text) { e.classList.remove('on'); this.told = null; return; } this.told = q ? keyOf(q) : null; if (q) { const master = this.o.master?.(q); e.replaceChildren(h('b', `${kindName(q.kind, q.ride)} ${q.n}명`), h('span', rowText(q)), master ? h('em', master) : ''); } else e.replaceChildren(h('b', text)); e.classList.add('on');
    const w = e.offsetWidth, hh = e.offsetHeight, r = q ? this.rect(q) : box, x = r ? (r.l + r.r) / 2 : at.x, y = r ? r.t : at.under ? at.y + 2.2 * this.rem + hh + 6 : at.y - 1.6 * this.rem; e.style.transform = `translate(${Math.round(clamp(x - w / 2, 6, this.W - w - 6))}px, ${Math.round(y - hh - 6 < this.rem * 4.2 && r ? r.b + 8 : y - hh - 6)}px)`;
  }

  // ── 화면마다 ──
  update(dt) {
    if (this.dead || !this.land || !this.men?.K.bow) return; if (this.grab?.wait && !this.grab.p && performance.now() > this.grab.wait) this.grab.p = this.grab.last; if (this.grab?.p) this.drag(); this.beat += dt; if (this.beat > .3) { this.beat = 0; for (const u of this.units.values()) for (let n = 0; n < 1; n++) if (Math.random() < .3) { u.men[Math.random() * u.men.length | 0].seed = Math.random() * 60 | 0; this.dirty = true; } }      // 가만히 서 있어도 가끔 고쳐 선다
    if (this.step(Math.min(.05, dt)) || this.dirty) { this.dirty = false; this.draw(); }
  }
  step(dt) {
    let busy = false; const calm = still.matches, L = this.lift; const go = (m, ta, tz, k) => { const ea = ta - m.a, ez = tz - m.z, d = Math.hypot(ea, ez); if (d < .015 || calm) { m.a = ta; m.z = tz; m.v = 0; return 0; } const st = Math.min(d, Math.max(d * (1 - Math.exp(-k * dt)), 4.5 * dt)); m.a += ea / d * st; m.z += ez / d * st; m.v = st / dt; m.ea = ea; m.ez = ez; busy = true; return m.v; };
    for (const u of this.units.values()) {
      const up = L?.keys?.has(u.key), oa = up ? -L.df : 0, oz = up ? L.dz : 0; if (u.flash > 0) { u.flash = Math.max(0, u.flash - dt * 3.2); busy = true; } const hot = up || this.hot === u.key || (this.hot >= OFF && u.q.k === this.hot - OFF) ? 1 : 0; if (u.warm !== hot) { u.warm = clamp(u.warm + (hot ? 9 : -7) * dt, 0, 1); busy = true; } const dim = !L?.got || up ? 0 : L.who.has(u.key) ? (L.keys ? .7 : 1) : L.moves.has(u.key) ? .5 : 0; if (u.fade !== dim) { u.fade += clamp(dim - u.fade, -8 * dt, 8 * dt); busy = true; } go(u, this.shift - u.q.f + oa, u.q.z + oz, up ? 60 : 13);
      for (const m of u.men) {
        const v = go(m, m.ta + oa, m.tz + oz, up ? 24 : m.k); if (v > 1.6) { m.run = true; m.rest = 0; if (v > 2.6) m.dir = Math.round(Math.atan2(-m.ez, -m.ea) / (Math.PI / 4)) & 7; m.ph += dt * clamp(v / 7, .8, 2.1); } else if (m.run) { m.rest += dt; busy = true; if (m.rest > .07) { m.run = false; m.dir = m.face; } } else if (m.dir !== m.face) { m.dir = m.face; busy = true; }
        if (m.hop > 0) { m.hop = Math.max(0, m.hop - dt * 5); busy = true; } const al = u.gone ? 0 : 1; if (m.al !== al) { m.al = clamp(m.al + (al ? 5 : -6) * dt, 0, 1); busy = true; }
      } if (u.gone && u.men[0].al <= 0) { u.sign.remove(); this.units.delete(u.id); }
    }
    for (const c of this.offs.values()) { const up = L?.off === c.k && L.off !== undefined && L.off !== null && !L.keys; go(c, c.ta + (up ? -L.df : 0), c.tz + (up ? L.dz : 0), up ? 60 : 10); c.el.classList.toggle('lift', !!up); if (c.gone) { c.el.remove(); this.offs.delete(c.id); } }
    for (const p of this.puffs) p.t += dt; if (this.puffs.length) { this.puffs = this.puffs.filter(p => p.t < .5); busy = true; } for (const e of this.echo) e.t += dt; if (this.echo.length) { this.echo = this.echo.filter(e => e.t < .42); busy = true; } if (busy && L?.keys) this.dash = (this.dash || 0) + dt; return busy;
  }
  // 부대의 둘레: 줄지어 선 것은 네모, 쐐기는 세모, 둥근 것은 동그라미
  trace(g, q, a, z, pad = PAD) {
    const { s, S } = this, x1 = this.X(a - pad), x0 = this.X(a + q.depth + pad), y0 = this.Y(z - q.half - pad), y1 = this.Y(z + q.half + pad), r = .75 * s; g.beginPath(); if (q.shape === 'ring') { g.ellipse((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, 0, 0, 7); return; }
    if (q.shape === 'wedge') { const P = wedge(q, pad).map(([d, w]) => [this.X(a + d), this.Y(z + w)]), N = P.length; P.forEach((p, i) => { const n = P[(i + 1) % N], b = P[(i + N - 1) % N]; if (!i) g.moveTo((b[0] + p[0]) / 2, (b[1] + p[1]) / 2); g.arcTo(p[0], p[1], (p[0] + n[0]) / 2, (p[1] + n[1]) / 2, r * .6); }); g.closePath(); return; } g.roundRect(x0, y0, x1 - x0, y1 - y0, r);
  }
  draw() {
    const g = this.cx, { d, s, S, W, H, men: K } = this, E = this.E, L = this.lift, sh = this.shift; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    // 부대의 자리
    for (const u of this.units.values()) {
      if (u.gone) continue; g.globalAlpha = 1 - .62 * u.fade; const q = u.q, on = E.sel.has(u.key), w = u.warm, tone = u.two ? '206, 230, 255' : '255, 238, 200'; this.trace(g, q, u.a, u.z); g.fillStyle = on ? `rgba(255, 206, 104, ${.27 + w * .08})` : `rgba(${tone}, ${.09 + w * .15})`; g.fill(); if (u.flash > 0) { g.fillStyle = `rgba(255, 240, 200, ${u.flash * .55})`; g.fill(); }
      g.lineWidth = Math.max(2.5, .27 * s) + (on ? 1.5 : 0); g.strokeStyle = `rgba(24, 12, 4, ${on ? .75 : .34 + w * .3})`; g.stroke(); g.lineWidth = on ? Math.max(2, .17 * s) : Math.max(1, .09 * s); g.strokeStyle = on ? '#ffd674' : `rgba(${tone}, ${.55 + w * .45})`; g.stroke(); if (u.flash > .02) { this.trace(g, q, u.a, u.z, PAD + (1 - u.flash) * 1.5); g.lineWidth = Math.max(1.5, .14 * s); g.strokeStyle = `rgba(255, 230, 160, ${u.flash * .9})`; g.stroke(); }
    } g.globalAlpha = 1;
    if (L?.off === true && L.rest) for (const [k, r] of L.rest) { const q = E.by.get(k), a = sh - r.f; this.trace(g, q, a, r.z); g.fillStyle = 'rgba(255, 246, 214, .2)'; g.fill(); g.setLineDash([.7 * s, .45 * s]); g.lineDashOffset = -(this.dash || 0) * 2.4 * s; g.lineWidth = Math.max(1.6, .14 * s); g.strokeStyle = '#fff0c0'; g.stroke(); g.setLineDash([]); g.fillStyle = 'rgba(255, 244, 208, .8)'; for (let i = 0; i < q.n; i++) { g.beginPath(); g.ellipse(this.X(a + q.men[i * 2]), this.Y(r.z + q.men[i * 2 + 1]), .34 * s, .28 * s, 0, 0, 7); g.fill(); } }      // 내려놓으면 설 자리
    if (L && L.keys && !L.rest && !L.got) for (const u of this.units.values()) if (L.keys.has(u.key)) { this.trace(g, u.q, u.a, u.z); g.fillStyle = 'rgba(214, 60, 36, .3)'; g.fill(); }
    if (L?.rest && !L.keys) { const x = this.X(sh - L.rest.f), y = this.Y(L.rest.z); g.setLineDash([.6 * s, .4 * s]); g.lineWidth = Math.max(1.6, .14 * s); g.strokeStyle = '#fff0c0'; g.beginPath(); g.arc(x, y, 1.55 * this.rem, 0, 7); g.stroke(); g.setLineDash([]); }
    // 병사: 그림자를 모두 깔고, 멀리 있는(위쪽) 사람부터
    const list = []; for (const u of this.units.values()) for (const m of u.men) { m.u = u; list.push(m); } list.sort((a, b) => a.z - b.z); g.setTransform(1, 0, 0, 1, 0, 0); for (const m of list) { g.globalAlpha = .36 * m.al * (1 - .62 * m.u.fade); K.shadow(g, m.u.ride, this.X(m.a) * d, this.Y(m.z) * d); }
    if (this.puffs.length) { const p = this.puff(); for (const q of this.puffs) if (q.t > 0) { const k = q.t / .5, r = q.r * (.5 + k * .9) * s * d; g.globalAlpha = .55 * (1 - k); g.drawImage(p, this.X(q.a) * d - r, this.Y(q.z) * d - r * .8, r * 2, r * 1.5); } }
    for (const m of list) { const hop = m.hop > 0 && m.hop < 1 ? Math.sin(m.hop * Math.PI) * .55 * s * d : 0, dur = K.K[m.u.kind].pace[m.u.ride ? 1 : 0]; g.globalAlpha = m.al * (1 - .62 * m.u.fade); K.put(g, m.u.kind, m.u.ride, m.dir, m.run ? m.ph / dur * 8 | 0 : -1, this.X(m.a) * d, this.Y(m.z) * d - hop, m.seed); } g.globalAlpha = 1; g.setTransform(d, 0, 0, d, 0, 0);
    if (this.guides.length) { for (const [w, c] of [[3.6, 'rgba(40, 20, 4, .55)'], [1.5, '#ffe08a']]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); for (const [a0, z0, a1, z1] of this.guides) { g.moveTo(this.X(a0), this.Y(z0)); g.lineTo(this.X(a1), this.Y(z1)); } g.stroke(); } }
    if (L?.got) this.ghosts(g, L); if (L?.line) this.stroke(g, ...L.line, 1, !L.got); for (const e of this.echo) { const k = 1 - e.t / .42; if (e.b) { this.stroke(g, e.a, e.b, k); continue; } const r = (.5 + 2.3 * k) * s, x = this.X(sh - e.a.f), y = this.Y(e.a.z); for (const [w, c] of [[4.4, `rgba(40, 20, 4, ${.6 * k})`], [2.2, `rgba(255, 224, 138, ${k})`]]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.ellipse(x, y, r, r * SIN, 0, 0, 7); g.stroke(); } }
    this.place();
  }
  // 줄을 놓으면 설 자리: 그 줄에 서는 부대는 금빛, 비켜서는 부대는 흐린 빛. 앞줄에 선 사람이 더 밝다
  ghosts(g, { got: P, who, moves, keys }) {
    const { s, E } = this, sh = P.front - E.zone.front, was = this.shift, dash = [.7 * s, .45 * s]; for (const q of P.squads) {
      const k = keyOf(q), mine = who.has(k), a = sh - q.f; if (!mine && !moves.has(k)) continue; this.trace(g, q, a, q.z); if (keys?.has(k)) { g.setLineDash(dash); g.lineWidth = Math.max(1.6, .14 * s); g.strokeStyle = '#ffdf8e'; g.stroke(); g.setLineDash([]); continue; } g.fillStyle = mine ? 'rgba(255, 214, 120, .26)' : 'rgba(255, 246, 214, .13)'; g.fill(); g.setLineDash(dash); g.lineWidth = Math.max(1.6, .14 * s); g.strokeStyle = mine ? '#ffdf8e' : 'rgba(255, 246, 214, .72)'; g.stroke(); g.setLineDash([]);
      for (let i = 0; i < q.n; i++) { const lead = mine && (q.shape === 'rows' ? q.rank[i] === 0 : q.men[i * 2] < .1), x = this.X(a + q.men[i * 2]), y = this.Y(q.z + q.men[i * 2 + 1]), r = (lead ? .52 : .4) * s; g.fillStyle = 'rgba(38, 20, 6, .5)'; g.beginPath(); g.ellipse(x, y + .1 * s, r * 1.25, r * 1.02, 0, 0, 7); g.fill(); g.fillStyle = lead ? '#fff3c4' : mine ? '#ffdc84' : 'rgba(255, 244, 208, .62)'; g.beginPath(); g.ellipse(x, y, r, r * SIN, 0, 0, 7); g.fill(); }
    }
    g.setLineDash([.6 * s, .4 * s]); g.lineWidth = Math.max(1.6, .14 * s); g.strokeStyle = '#fff0c0'; P.offs.forEach((o, k) => { const w = E.placed.offs[k]; if (!o || !w || !E.who[k].id || Math.hypot(sh - o.f - was + w.f, o.z - w.z) < .6) return; g.beginPath(); g.arc(this.X(sh - o.f), this.Y(o.z), 1.5 * this.rem, 0, 7); g.stroke(); }); g.setLineDash([]);
  }
  // 그은 줄과 두 끝의 마름모
  stroke(g, a, b, k = 1, bad = false) {
    const { s } = this, sh = this.shift, x0 = this.X(sh - a.f), y0 = this.Y(a.z), x1 = this.X(sh - b.f), y1 = this.Y(b.z), r = Math.max(5, .5 * s), gem = (x, y) => { g.moveTo(x - r, y); g.lineTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.closePath(); }; g.globalAlpha = k; g.lineCap = g.lineJoin = 'round';
    for (const [w, c] of [[Math.max(6, .5 * s), 'rgba(40, 20, 4, .72)'], [Math.max(2.6, .2 * s), bad ? '#ff9478' : '#ffe08a']]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); } g.beginPath(); gem(x0, y0); gem(x1, y1); g.lineWidth = Math.max(3, .22 * s); g.strokeStyle = 'rgba(40, 20, 4, .8)'; g.stroke(); g.fillStyle = bad ? '#ff9478' : '#ffe08a'; g.fill(); g.globalAlpha = 1; g.lineCap = 'butt';
  }
  puff() { if (this._puff) return this._puff; const c = canvas(48, 48), g = c.getContext('2d'), q = g.createRadialGradient(24, 24, 2, 24, 24, 23); q.addColorStop(0, 'rgba(214, 186, 138, .95)'); q.addColorStop(.55, 'rgba(196, 164, 116, .5)'); q.addColorStop(1, 'rgba(186, 150, 104, 0)'); g.fillStyle = q; g.fillRect(0, 0, 48, 48); return (this._puff = c); }
  // 그림 위의 작은 것들: 병종의 표시(부대의 뒤쪽 위 모서리. 모자란 마지막 줄은 가운데로 모여 그 자리가 대개 비어 있고, 가운데에 서는 장수와도 겹치지 않는다), 장수, 손잡이
  place() {
    const px = v => v.toFixed(1) + 'px'; for (const u of this.units.values()) { const q = u.q, k = q.shape === 'ring' ? .72 : 1, x = this.X(u.a + q.depth / 2 + (q.depth / 2 + PAD) * k) + .3 * this.rem, y = this.Y(u.z - (q.shape === 'wedge' ? wedge(q)[1][1] : q.half + PAD) * k) + .3 * this.rem; u.sign.style.transform = `translate(${px(x)}, ${px(y)})`; u.sign.className = 'pl-sign' + (this.E.sel.has(u.key) ? ' on' : '') + (u.warm > .5 ? ' hot' : '') + (u.gone ? ' gone' : '') + (u.two ? ' two' : '') + (u.fade > .5 ? ' dim' : ''); }
    for (const c of this.offs.values()) c.el.style.transform = `translate(${px(this.X(c.a))}, ${px(this.Y(c.z))})`; if (this.one !== null) { const u = this.unit(this.one); if (u) this.grips.forEach((g, i) => { g.style.transform = `translate(${px(this.X(u.a + u.q.depth / 2))}, ${px(this.Y(u.z + (i ? 1 : -1) * (u.q.half + PAD)))})`; }); }
  }
}
export const signOf = (kind, ride, w = '2rem') => h('i.pl-kind', { style: { width: w, height: w }, 'aria-hidden': 'true' }, P.pic('troop-' + kind, '100%', () => P.arm(kind)), ride ? P.glyph('horse', '100%', 'hs') : null);
export { SLOTS, josa, tip };
