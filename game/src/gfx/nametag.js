// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 싸우는 장수의 머리 위 이름표: 거느린 병종의 도장, 이름, 고르는 키, 체력 줄, 기력 줄. 지금 고른 장수는 금빛 테를 두른다. 모습은 plates.css에 있다.
//   const t = new NameTags(gfx);  t.begin(보일지);  t.put(id, 이름, 편, 고른 장수인가, 직접 움직이는 중인가, x, y, z, 체력 0~1, 기력 0~1, 병종 0~3, 달아날 길, 몇째 장수, 기력 줄의 눈금 한 칸 0~1);  t.end();  t.dispose();
//   t.marks = [{ key '1', self 알아서 싸우나, art() 그 그림 }, …] | null   우리 장수 둘의 이름표에 붙일 것. ui/hud-pair.js가 적는다
import { h } from '../ui/kit.js';
import { ROOT } from '../root.js';

const SEAL = ['刀', '槍', '弓', '騎'];
// 겹친 두 이름표를 벌릴 때 b가 설 쪽(1이면 a의 오른쪽). 장수들이 선 차례대로 서고, 거의 같은 곳이면 우리 장수가 왼쪽이다
const wide = (name, key, self) => Math.max(7.4, 2.74 + name.length * 1.32 + (key ? 1.76 : 0) + (self ? 1.42 : 0));      // 이름표의 너비(rem). 재지 않고 셈한다
const side = (a, b, rem) => { const dx = b.x - a.x; return Math.abs(dx) > 1.4 * rem ? Math.sign(dx) : a.team !== b.team ? (a.team ? -1 : 1) : dx < 0 ? -1 : 1; };
export class NameTags {
  constructor(gfx) {
    if (!document.querySelector('link[href$="/gfx/plates.css"]')) document.head.append(h('link', { rel: 'stylesheet', href: ROOT + 'src/gfx/plates.css' }));
    this.gfx = gfx; this.el = h('div.ntags'); gfx.renderer.domElement.after(this.el); this.map = new Map(); this.p = {}; this.on = false; this.n = 0; this.live = [];
  }
  begin(on) { if (on !== this.on) { this.on = on; this.el.classList.toggle('on', on); } this.n++; this.live.length = 0; }
  put(id, name, team, mine, driven, x, y, z, hp, mp = 1, arm = 0, way = -1, seat = -1, cell = 0) {
    let t = this.map.get(id); if (!t) { const seal = h('i.nt-seal'), bar = h('i'), ghost = h('b.nt-was'), en = h('i'), cells = h('u'), key = h('b.nt-key'), el = h('div.ntag', h('div.nt-top', seal, h('div.nt-name', name), key), h('div.nt-hp', ghost, bar), h('div.nt-mp', en, cells)); this.el.append(el); this.map.set(id, t = { el, seal, key, mk: '', w: wide(name), bar, ghost, en, cells, cell: 0, k: '', was: 100, wt: 0, big: 0, arm: -1, hp: -1, mp: -1, sx: 0, way: -1 }); }
    t.n = this.n; t.body = this.gfx.toScreen(x, y - 4.4, z, this.q ||= {}).y; const p = this.gfx.toScreen(x, y, z, this.p), low = hp < .28, k = `ntag t${team}${mine ? ' me' : ''}${driven ? ' drive' : ''}${low ? ' low' : ''}${way >= 0 ? ' run' : ''}`; if (way >= 0 || t.way >= 0) this.way(t, way); if (t.k !== k) t.el.className = t.k = k; if (t.arm !== arm) t.seal.textContent = SEAL[t.arm = arm] || SEAL[0];
    const M = team || seat < 0 ? null : this.marks?.[seat], mk = M ? M.key + (M.self ? '+' : '') : ''; if (mk !== t.mk) { t.mk = mk; t.w = wide(name, M?.key, M?.self); t.key.replaceChildren(...(M?.self ? [M.art()] : []), ...(M?.key ? [h('i', M.key)] : [])); }
    const a = Math.round(Math.max(0, hp) * 100), b = Math.round(Math.min(1, Math.max(0, mp)) * 50) * 2; if (a !== t.hp) this.lose(t, t.hp < 0 ? a : t.hp, a, team); if (t.was > t.hp) this.fade(t); if (b !== t.mp) t.en.style.transform = `scaleX(${(t.mp = b) / 100})`; if (cell !== t.cell) { t.cell = cell; const L = []; if (cell > .02) for (let v = cell; v < .965; v += cell) L.push(h('b', { style: { left: (v * 100).toFixed(2) + '%' } })); t.cells.replaceChildren(...L); } t.x = p.x; t.y = p.y; t.body = Math.max(0, t.body - p.y); t.team = team; t.to = 0; if (t.off) { t.off = false; t.sx = 0; t.el.style.display = ''; } this.live.push(t);
  }
  // 체력 막대: 줄은 바로 줄고, 잃은 만큼 하얀 자국이 남았다가 0.4초에 걸쳐 따라 줄어든다. 크게 맞으면(한 번에 5% 넘게) 막대가 한 번 떨리고, 우리 장수면 둘레가 붉게 번쩍한다
  lose(t, from, to, team) {
    t.bar.style.transform = `scaleX(${(t.hp = to) / 100})`; if (to >= from) { t.was = to; t.ghost.style.transform = `scaleX(${to / 100})`; return; } const now = performance.now(); if (t.was <= from) { t.was = from; t.big = 0; } t.from = t.was; t.wt = now; t.big += from - to;
    if (t.big >= 5) { t.big = -4; t.hpEl ||= t.bar.parentNode; if (this.opt?.shake !== false) t.hpEl.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-3px,1px)' }, { transform: 'translate(3px,-1px)' }, { transform: 'translate(-2px,0)' }, { transform: 'translate(1px,0)' }, { transform: 'translate(0,0)' }], { duration: 230 }); if (!team && this.opt?.flash !== false) { t.red ||= t.hpEl.parentNode.appendChild(h('b.nt-red')); t.red.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' }); } }
  }
  fade(t) { const u = (performance.now() - t.wt - 90) / 400; if (u < 0) return; const k = Math.min(1, u), v = t.from + (t.hp - t.from) * k * k * (3 - 2 * k); if (k >= 1) { t.was = t.hp; t.big = 0; } else t.was = Math.max(t.hp + .01, v); t.ghost.style.transform = `scaleX(${t.was / 100})`; }
  // 달아나는 장수: 이름표 아래에 진영 끝까지 남은 길이 줄어드는 짧은 막대
  way(t, w) { if (!t.run) { t.end = h('i'); t.el.append(t.run = h('div.nt-run', h('b', '달아나는 중'), h('div.nt-way', t.end))); } const v = Math.round(w * 100); if (v !== t.way) { t.way = v < 0 ? -1 : v; t.end.style.transform = `scaleX(${Math.max(0, v) / 100})`; } }
  // 맞붙어 겹치면 서로 옆으로 비킨다
  end() {
    const L = this.live, rem = Math.min(innerHeight / 67.5, innerWidth / 112), H = 3.4 * rem, wd = (a, b) => ((a.w + b.w) / 2 + 1.2) * rem; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j], dx = b.x - a.x, dy = Math.abs(b.y - a.y), W = wd(a, b); if (dy > H || Math.abs(dx) > W) continue; const s = side(a, b, rem), need = (W - s * dx) / 2; a.to -= s * need; b.to += s * need; }
    // 이름표가 다른 장수의 몸 위에 놓이면 옆으로 비켜 준다
    for (const a of L) for (const b of L) { if (a === b || a.y <= b.y || a.y - H > b.y + b.body) continue; const dx = a.x + a.to - b.x, W = (a.w + 1.2) * rem, q = W * .5 + Math.min(W * .5, b.body * .42) - Math.abs(dx); if (q > 0) a.to += (Math.abs(dx) > 8 ? Math.sign(dx) : a.team ? 1 : -1) * q; }
    // 셋 넷이 엉키면 몸에서 비킨 이름표가 이웃의 이름표를 다시 덮는다. 다 떨어질 때까지 몇 번 더 벌린다
    for (let u = 0, more = L.length > 2; more && u < 4; u++) { more = false; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j], W = wd(a, b); if (Math.abs(b.y - a.y) > H) continue; const s = side(a, b, rem), need = (W - s * (b.x + b.to - a.x - a.to)) / 2; if (need < .3) continue; more = true; a.to -= s * need; b.to += s * need; } }
    // 비키는 빠르기는 시간으로 잰다. 프레임마다 같은 몫만 옮기면 느린 화면에서는 겹친 채로 오래 보인다
    const now = performance.now(), k = 1 - Math.exp(((this.at || 0) - now) / 40); this.at = now; for (const t of L) { t.sx += (t.to - t.sx) * k; t.el.style.transform = `translate(${(t.x + t.sx).toFixed(1)}px,${t.y.toFixed(1)}px) translate(-50%,-100%)`; }
    for (const t of this.map.values()) if (t.n !== this.n && !t.off) { t.off = true; t.el.style.display = 'none'; }
  }
  dispose() { this.el.remove(); this.map.clear(); }
}
