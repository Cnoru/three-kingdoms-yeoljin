// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 작은 전장 그림: 지금 구역의 땅, 우리와 적 부대의 자리(세력 색 화살촉), 장수(큰 점), 지금 화면이 보는 범위의 흰 테. 왼쪽으로 누르거나 끌면 카메라가 그리로 가서 머물고, 오른쪽으로 누르면 고른 장수가 그리로 간다.
// 양 끝의 세력 색 줄이 진영 끝이다. 달아나는 장수는 깜박이고 끝까지의 길이 점선으로 보인다
//   const m = new MiniMap(ctl, ctx, { mine, foe });  m.el;  m.round(r, zone, 이름);  m.draw(맡은 장수);  m.keys(K);  m.clear()
// 땅은 판이 시작될 때 한 번만 그려 두고, 점과 테만 1초에 열 번쯤 다시 그린다. 치수는 엔진의 W, D, GEO에서 읽는다
import { h, tip, keycap, feel } from './kit.js';
import { W, D, GEO } from '../battle/const.js';
import { glyph } from './hud-parts.js';

const LAND = { plain: ['#bcb283', '#a0966a'], hill: ['#b9ae7c', '#938a5c'], ford: ['#bab185', '#9c946a'], forest: ['#939a66', '#727b4c'], bridge: ['#b6ad7e', '#968d62'], camp: ['#a4956a', '#85774f'], gate: ['#a39468', '#80734f'], street: ['#a08f6c', '#7d6d51'], hall: ['#a38f69', '#80704f'] };
const SEA = '#46799a', SHOAL = '#7ba0a4', WOOD = '#7a5433', WALL = '#574c40', TILE = '#5b5147', TREE = '#4d5b31';
// 정해진 흩뿌림: 같은 판이면 같은 그림이 나온다
const roll = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
// 어두운 세력 색은 땅 위에서 보이도록 조금 밝힌다
const light = c => { const m = /^#(..)(..)(..)/.exec(c || '#888888') || [0, '88', '88', '88'], q = m.slice(1).map(v => parseInt(v, 16)), y = (q[0] * .3 + q[1] * .59 + q[2] * .11) / 255, a = Math.max(0, Math.min(.42, (.42 - y) * 1.1)); return `rgb(${q.map(v => Math.round(v + (255 - v) * a)).join()})`; };

export class MiniMap {
  constructor(ctl, ctx, { mine, foe }) {
    this.ctl = ctl; this.ctx = ctx; this.col = [mine, foe]; this.r = null; this.name = h('span.nm', ''); this.fr = h('span.kc');
    this.follow = h('button.h-fol', { type: 'button', tabIndex: -1, 'data-feel': 'toggle', 'data-mark': 'none', tip: () => ctl.locked ? '<b>따라보기 켜짐</b><br>카메라가 고른 장수를 따라감. 커서를 화면 끝에 대거나 화살표를 누르면 카메라를 놓고 그쪽을 봄<br>누르면 이 자리에 머무름' : '<b>따라보기 꺼짐</b><br>커서를 화면 끝에 대거나 화살표로 어디든 둘러봄<br>누르거나 장수를 고르면 다시 따라감', onclick: () => ctl.press?.('lock') }, glyph('eye', '1.25rem'), this.ft = h('span', '따라보기 켜짐'), this.fr);
    this.land = h('canvas'); this.dots = h('canvas'); this.box = h('div.h-field.nohit', this.land, this.dots); this.el = h('div.h-map.away', h('div.hd', this.name, this.follow), this.box); tip(this.box, () => this.drag ? '' : `왼쪽 클릭: 카메라가 그리로 감. 누른 채 끌면 따라 움직임${ctl.go ? '<br>오른쪽 클릭: 고른 장수가 그리로 감' : ''}<br>화살촉은 부대, 큰 점은 장수, 금테를 두른 점은 고른 장수. 양 끝의 줄은 진영 끝`);
    const at = (e, f) => { const q = this.box.getBoundingClientRect(); f?.(Math.max(-W / 2, Math.min(W / 2, (e.clientX - q.left - q.width / 2) / this.k)), Math.max(-D / 2, Math.min(D / 2, (e.clientY - q.top - q.height / 2) / this.k))); }, look = e => at(e, this.ctl.lookAt);
    this.box.addEventListener('pointerdown', e => { if (e.button === 2 && this.r && this.ctl.go) { e.preventDefault(); at(e, this.ctl.go); feel.ring(e.clientX, e.clientY, 'pick', { size: 3.6, gain: .5 }); return; } if (e.button || !this.r || !this.ctl.lookAt) return; e.preventDefault(); this.drag = true; this.box.setPointerCapture?.(e.pointerId); look(e); feel.ring(e.clientX, e.clientY, 'pick', { size: 4.4, gain: .7 }); });
    this.box.addEventListener('pointermove', e => { if (this.drag) look(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) this.box.addEventListener(n, () => { this.drag = false; });
  }
  keys(K) { this.fr.replaceChildren(K.lock ? keycap(K.lock) : ''); this.follow.hidden = !this.ctl.press; }
  size() { const q = this.box.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); if (!q.width) return false; this.w = q.width; this.h = q.height; this.d = d; this.k = q.width / W; for (const c of [this.land, this.dots]) { c.width = Math.round(q.width * d); c.height = Math.round(q.height * d); } return true; }
  round(r, zone, name) { this.r = r; this.zone = zone || {}; this.name.textContent = name; this.was = new Map(); this.fit(); }
  fit() { if (this.r && this.size()) { this.ground(); this.last = ''; } }
  clear() { this.r = null; this.el.classList.add('away'); }

  // 땅 그림: 바탕의 붓결, 물, 다리, 성벽, 집, 나무
  ground() {
    const { r, w, h: H, k, d } = this, g = this.land.getContext('2d'), t = this.zone.terrain || 'plain', c = LAND[t] || LAND.plain, rnd = roll((r.seed || 7) + 11), X = x => w / 2 + x * k, Z = z => H / 2 + z * k, G = r.ground, u = w / 164; g.setTransform(d, 0, 0, d, 0, 0);
    const base = g.createLinearGradient(0, 0, 0, H); base.addColorStop(0, c[1]); base.addColorStop(.45, c[0]); base.addColorStop(1, c[1]); g.fillStyle = base; g.fillRect(0, 0, w, H);
    for (let i = 0; i < 150; i++) { const x = rnd() * w, y = rnd() * H, a = 6 + rnd() * 22; g.globalAlpha = .05 + rnd() * .1; g.fillStyle = rnd() < .5 ? '#d8cc92' : '#5b532f'; g.beginPath(); g.ellipse(x, y, a * u, (1 + rnd() * 3) * u, (rnd() - .5) * .5, 0, 7); g.fill(); } g.globalAlpha = 1;
    if (this.zone.up != null) { const s = this.zone.up ? 1 : -1, q = g.createLinearGradient(X(-s * W / 2), 0, X(s * W / 2), 0); q.addColorStop(.3, 'rgba(70,60,28,.4)'); q.addColorStop(1, 'rgba(240,226,160,.5)'); g.fillStyle = q; g.fillRect(0, 0, w, H); g.strokeStyle = 'rgba(66,54,26,.55)'; g.lineWidth = u; for (let i = 0; i < 4; i++) { const x = X(s * W * (.06 + i * .11)); g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + s * 9 * u, H * .35, x + s * 9 * u, H * .65, x, H); g.stroke(); } }
    // 물: 엔진이 알려 주는 대로(1 얕은 여울, 2 깊은 물). 알려 주지 않으면 띠로 그린다
    const river = t === 'bridge' ? GEO.river : t === 'gate' ? GEO.moat : 0, ford = t === 'ford' ? GEO.ford : 0, edge = (n, x0) => { g.beginPath(); g.moveTo(X(-x0), 0); for (let y = 0; y <= H; y += 5 * u) g.lineTo(X(-x0) + Math.sin(y * .11 / u + n) * 2 * u, y); for (let y = H; y >= 0; y -= 5 * u) g.lineTo(X(x0) + Math.sin(y * .13 / u + n * 2) * 2 * u, y); g.closePath(); };
    if (ford || river) { const x0 = ford || river, q = g.createLinearGradient(X(-x0), 0, X(x0), 0), [a, b] = ford ? [SHOAL, '#5f8f9f'] : ['#5b8ba4', SEA]; q.addColorStop(0, a); q.addColorStop(.5, b); q.addColorStop(1, a); edge(1, x0); g.fillStyle = q; g.fill(); g.strokeStyle = 'rgba(232,240,226,.6)'; g.lineWidth = u; g.stroke(); g.strokeStyle = 'rgba(226,240,240,.3)'; for (let i = 0; i < 9; i++) { const x = X((rnd() - .5) * x0 * 1.5), y = rnd() * H; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 2 * u, y + 5 * u, x, y + 11 * u); g.stroke(); } }
    if (river) { const b = GEO.bridge; g.fillStyle = WOOD; g.fillRect(X(-river) - 2 * u, Z(-b), river * 2 * k + 4 * u, b * 2 * k); g.strokeStyle = 'rgba(30,18,8,.6)'; g.lineWidth = .8 * u; for (let x = X(-river); x < X(river); x += 3 * u) { g.beginPath(); g.moveTo(x, Z(-b)); g.lineTo(x, Z(b)); g.stroke(); } g.strokeStyle = '#c79a62'; g.strokeRect(X(-river) - 2 * u, Z(-b), river * 2 * k + 4 * u, b * 2 * k); }
    const side = G?.ds || (this.zone.home === 0 ? -1 : 1);
    if (t === 'gate') { const x = X(side * GEO.wall), q = 5 * u, gt = GEO.gate * k; g.fillStyle = WALL; g.fillRect(x - (side < 0 ? q : 0), 0, q, Z(-GEO.gate)); g.fillRect(x - (side < 0 ? q : 0), Z(GEO.gate), q, H); g.fillStyle = 'rgba(40,30,24,.45)'; g.fillRect(side > 0 ? x + q : 0, 0, side > 0 ? w - x - q : x - q, H); g.fillStyle = '#d3b273'; for (const s of [-1, 1]) g.fillRect(x - q * .7, Z(0) + s * gt - 1.6 * u, q * 1.6, 3.2 * u); }
    if (t === 'street' || t === 'hall') { const z0 = t === 'street' ? GEO.street : D * .38; for (const s of [-1, 1]) for (let x = 0; x < w; x += (11 + rnd() * 7) * u) { const a = (8 + rnd() * 6) * u, y = s < 0 ? 0 : Z(z0) + 1.5 * u, b = (s < 0 ? Z(-z0) - 1.5 * u : H - y); if (b < 2) continue; g.fillStyle = TILE; g.fillRect(x, y, a, b); g.fillStyle = 'rgba(214,196,160,.3)'; g.fillRect(x, y + b * .42, a, 1 * u); } }
    if (t === 'hall') { const a = 13 * u, x = side > 0 ? w - a - 3 * u : 3 * u; g.fillStyle = '#7c2d20'; g.fillRect(x, Z(0) - 11 * u, a, 22 * u); g.fillStyle = '#c79a4e'; g.fillRect(x + (side > 0 ? 0 : a - 2 * u), Z(0) - 11 * u, 2 * u, 22 * u); }
    const T = r.trees || G?.trees || []; for (const q of T) this.tree(g, X(q.x), Z(q.z), Math.max(2.4 * u, (q.r || .5) * k * 3.4), rnd);
    if (t !== 'street' && t !== 'hall') for (let i = 0; i < (t === 'forest' ? 34 : 15); i++) { const s = rnd() < .5 ? 0 : 1, y = s ? H - rnd() ** 2 * 6 * u : rnd() ** 2 * 6 * u, x = rnd() * w; if ((ford || river) && Math.abs(x - w / 2) < (ford || river) * k + 4 * u) continue; this.tree(g, x, y, (2 + rnd() * 2.2) * u, rnd); }
    // 진영의 끝: 달아나는 장수는 이 줄에 닿아야 벗어난다. 성문을 지키는 쪽은 성벽 안쪽이다
    this.end = [0, 1].map(e => (e ? 1 : -1) * (t === 'gate' && G?.def === e ? GEO.wall - 3 : GEO.exit ?? W / 2 - 3)); for (const e of [0, 1]) { const x = X(this.end[e]), q = 9 * u; if (t === 'gate' && G?.def === e) continue; g.lineWidth = 3.4 * u; g.strokeStyle = 'rgba(16,10,6,.6)'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H / 2 - q); g.moveTo(x, H / 2 + q); g.lineTo(x, H); g.stroke(); g.lineWidth = 1.8 * u; g.strokeStyle = light(this.col[e]); g.stroke(); }
    const v = g.createRadialGradient(w / 2, H / 2, H * .4, w / 2, H / 2, w * .62); v.addColorStop(0, 'rgba(20,12,6,0)'); v.addColorStop(1, 'rgba(20,12,6,.5)'); g.fillStyle = v; g.fillRect(0, 0, w, H);
  }
  tree(g, x, y, a, rnd) { g.fillStyle = 'rgba(30,26,12,.35)'; g.beginPath(); g.ellipse(x + a * .3, y + a * .4, a * 1.05, a * .8, 0, 0, 7); g.fill(); g.fillStyle = TREE; g.beginPath(); g.arc(x, y, a, 0, 7); g.fill(); g.fillStyle = 'rgba(150,164,88,.6)'; g.beginPath(); g.arc(x - a * .28, y - a * .3, a * (.45 + rnd() * .15), 0, 7); g.fill(); }

  // 지금 화면이 보는 네 귀퉁이를 구역 안의 좌표로. 볼 수 없으면 null
  frame() {
    const f = this.ctl.frame?.(); if (f) return f; const G = this.ctx?.gfx, v = globalThis.app?.view; if (!G?.toGround || !v?.r) return null; const x0 = v.x0 || 0, a = this.fq ||= [{}, {}, {}, {}], w = innerWidth, H = innerHeight;
    [[0, 0], [w, 0], [w, H], [0, H]].forEach(([x, y], i) => { G.toGround(x, y, 0, a[i]); a[i].x -= x0; }); return a.every(p => Number.isFinite(p.x) && Math.abs(p.x) < W * 3) ? a : null;
  }
  draw(lead) {
    const { r, k, d, w, h: H } = this; if (!r || !k) return; const on = this.ctl.locked; if (on !== this.on) { this.on = on; this.follow.classList.toggle('on', !!on); this.follow.classList.toggle('off', !on); this.follow.setAttribute('aria-pressed', !!on); this.ft.textContent = on ? '따라보기 켜짐' : '따라보기 꺼짐'; }
    const F = this.frame(), key = F ? F.map(p => (p.x * k | 0) + ',' + (p.z * k | 0)).join() + r.tick : '' + r.tick; if (key === this.last) return; this.last = key;
    const g = this.dots.getContext('2d'), X = x => w / 2 + x * k, Z = z => H / 2 + z * k, u = w / 164; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, H);
    if (F) { g.beginPath(); F.forEach((p, i) => { const x = Math.max(-w, Math.min(w * 2, X(p.x))), y = Math.max(-H * 2, Math.min(H * 3, Z(p.z))); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.fillStyle = 'rgba(255,250,232,.13)'; g.fill(); g.lineWidth = 1.7 * u; g.strokeStyle = 'rgba(20,12,6,.5)'; g.stroke(); g.lineWidth = 1.1 * u; g.strokeStyle = 'rgba(255,252,240,.95)'; g.stroke(); }
    for (let t = 0; t < 2; t++) for (const s of r.squads[t]) {
      if (!(s.n > 0)) continue; const x = X(s.cx), y = Z(s.cz), id = s, p = this.was.get(id) || { x: s.cx, z: s.cz, a: t ? Math.PI : 0 }, dx = s.cx - p.x, dz = s.cz - p.z; if (dx * dx + dz * dz > .5) { p.a = Math.atan2(dz, dx); p.x = s.cx; p.z = s.cz; } this.was.set(id, p);
      const a = (3 + 1.7 * Math.sqrt(s.n / Math.max(1, s.n0 || s.n))) * u; g.save(); g.translate(x, y); g.rotate(p.a); g.beginPath(); g.moveTo(a * 1.25, 0); g.lineTo(-a * .85, -a * .88); g.lineTo(-a * .35, 0); g.lineTo(-a * .85, a * .88); g.closePath(); g.lineWidth = 1.5 * u; g.strokeStyle = 'rgba(16,10,6,.9)'; g.stroke(); if (s.exit) g.globalAlpha = .6; g.fillStyle = light(this.col[t]); g.fill(); g.restore();
    }
    for (let t = 1; t >= 0; t--) for (const o of r.off[t]) { if (o.out || o.absent || (t && (o.hideT | 0) > r.tick)) continue; const x = X(o.x), y = Z(o.z), a = 4.4 * u, me = o === lead; if (o.flight >= 0) { const ex = X(this.end?.[t] ?? 0); g.setLineDash([2.4 * u, 2.4 * u]); g.lineWidth = 1.3 * u; g.strokeStyle = 'rgba(255,236,190,.85)'; g.beginPath(); g.moveTo(x, y); g.lineTo(ex, y); g.stroke(); g.setLineDash([]); if (r.tick % 12 < 7) { g.beginPath(); g.arc(x, y, a + 4.4 * u, 0, 7); g.fillStyle = t ? 'rgba(255,92,60,.7)' : 'rgba(255,214,110,.7)'; g.fill(); } } g.beginPath(); g.arc(x, y, a, 0, 7); g.fillStyle = light(this.col[t]); g.fill(); g.lineWidth = 3 * u; g.strokeStyle = 'rgba(16,10,6,.9)'; g.stroke(); g.lineWidth = 1.5 * u; g.strokeStyle = me ? '#ffe08e' : '#fff4dc'; g.stroke(); if (me) { g.beginPath(); g.arc(x, y, a + 2.6 * u, 0, 7); g.lineWidth = 1.1 * u; g.strokeStyle = 'rgba(255,224,142,.9)'; g.stroke(); } }
  }
}
