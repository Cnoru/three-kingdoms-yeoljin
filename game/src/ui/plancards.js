// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 진의 작은 그림과 카드: 밑그림 일곱과 내 진. 진 짜기 화면, 전투 준비, 판 사이, 연습 전투, 전투 실험장이 함께 쓴다. 모습은 planpage.css(.pl-card)
//   thumb({ plan, who, zone, color, w: 7, h: 5, foe })     그 진으로 선 모습의 작은 그림(rem). t.draw(plan, who, zone)로 다시 그린다
//   const R = new Row({ settings, w, h, slim, pick(plan), open(), peek(card | null) });   R.set({ who, zone, color, plan, rec });   R.step(1)     카드 한 줄: 손수 짠 진(간직하지 않은 것), 내 진, 밑그림. 한 번 누르면 고르고, 고른 것을 또 누르면 open(진 짜기). slim은 내 진이 하나라도 있을 때의 너비: 여덟 장이 한 줄에 다 보인다. 더 있으면 바퀴와 화살표로 넘긴다(glide)
//   const D = facing({ land, farLand, zone, far, color, foeColor, w, h, onclick });   D.draw({ plan, who, name }, { plan, who, name })     진짜 땅 위에 마주 선 두 진
//   kindsSay(plan, who)  '칼방패병 50명 · 궁병 35명'      planName(plan, settings)  '양 날개', '내 진 1', '손수 짠 진'
//   sameAs(a, b)  같은 진인가      plansOf(settings)  간직한 진 목록(없으면 만든다)      freeName(plans)  '내 진 3'
import { h, tip, han, comma } from './kit.js';
import { seatAll, cleanPlan, kindsOf, KINDS, STYLES } from '../battle/plan.js';
import { mini, ground } from './planart.js';
import { KIND } from './planboard.js';

export const MOST = 12, key = p => JSON.stringify(cleanPlan(p) || { style: 'base' }), sameAs = (a, b) => key(a) === key(b);
export const plansOf = set => (Array.isArray(set.plans) ? set.plans : (set.plans = []));
export const freeName = plans => { for (let i = 1; ; i++) if (!plans.some(p => p.name === '내 진 ' + i)) return '내 진 ' + i; };
const rem = () => Math.min(innerHeight / 67.5, innerWidth / 112);

export function thumb({ plan, who, zone, color, foe = false, w = 7, h: hh = 5, off = true }) {
  const e = h('canvas.pl-mini', { 'aria-hidden': 'true', style: { width: w + 'rem', height: hh + 'rem' } }), k = rem() * Math.min(2, devicePixelRatio || 1); e.width = Math.round(w * k); e.height = Math.round(hh * k);
  e.draw = (plan, who, zone, c = color) => { const L = who.filter(Boolean); color = c; mini(e, L.length ? seatAll(plan || { style: 'base' }, L, zone) : null, zone, { color, foe, off }); return e; }; return e.draw(plan, who, zone);
}
// 카드 한 장. 그림과 이름. 고른 것은 금테(theme.css의 .on)
export function card({ name, say, plan, who, zone, color, w = 7, h: hh = 5, rec = false, onclick, cls = '' }) {
  const c = h('button.pl-card' + (cls ? '.' + cls : ''), { type: 'button', role: 'radio', 'aria-checked': 'false', 'aria-label': name, 'data-feel': 'none', onclick: e => onclick?.(e, c) }, thumb({ plan, who, zone, color, w, h: hh }), h('b', name), rec ? h('i.rec', '추천') : null); if (say) tip(c, say); c.plan = plan; c.name_ = name; return c;
}
export const styleCards = o => Object.entries(STYLES).map(([k, s]) => Object.assign(card({ ...o, name: s.name, say: `<b>${s.name}</b><br>${s.say}`, plan: { style: k }, rec: o.rec === k }), { style_: k }));
export const light = (cards, plan) => { const k = key(plan); let any = null; for (const c of cards) { const on = !any && key(c.plan) === k; if (on) any = c; c.classList.toggle('on', on); c.setAttribute('aria-checked', on); } return any; };

// ── 말 ──
export const kindsSay = (plan, who) => { const n = {}, L = who.filter(Boolean); kindsOf(plan, L).forEach((a, k) => a.forEach(([x, s]) => { n[x] = (n[x] || 0) + s * L[k].men; })); return KINDS.filter(k => Math.round(n[k] || 0)).map(k => `${KIND[k]} ${comma(Math.round(n[k]))}명`).join(' · '); };
export const planName = (plan, set) => (plan?.style ? STYLES[plan.style]?.name : plan ? plansOf(set || {}).find(p => sameAs(p.plan, plan))?.name || '손수 짠 진' : '');

// ── 옆으로 긴 줄 ── 바퀴나 양 끝의 화살표로 넘긴다. 더 있는 쪽 끝이 흐려지고, 넘길 것이 없으면 화살표도 없다. 돌려주는 것은 그 줄을 담은 상자(box.edge()는 안의 카드가 바뀐 뒤에 부른다)
export function glide(row) {
  const go = d => row.scrollBy({ left: d * row.clientWidth, behavior: 'smooth' }), long = () => row.scrollWidth > row.clientWidth + 2, arrow = d => h('button.pl-slide.' + (d < 0 ? 'l' : 'r'), { type: 'button', tabIndex: -1, 'aria-label': d < 0 ? '왼쪽 카드 보기' : '오른쪽 카드 보기', 'data-feel': 'step', onclick: () => go(d * .6), html: `<svg viewBox="0 0 24 24"><path d="${d < 0 ? 'M15 4 7 12l8 8' : 'M9 4l8 8-8 8'}"/></svg>` });
  const box = h('div.pl-glide', row, arrow(-1), arrow(1)); box.edge = () => { const more = long(); for (const e of [row, box]) { e.classList.toggle('l', more && row.scrollLeft > 4); e.classList.toggle('r', more && row.scrollLeft < row.scrollWidth - row.clientWidth - 4); } };
  row.addEventListener('wheel', e => { if (!long()) return; e.preventDefault(); go(Math.sign(e.deltaY || e.deltaX) * .45); }, { passive: false }); row.addEventListener('scroll', box.edge); new ResizeObserver(box.edge).observe(row); return box;
}

// ── 카드 한 줄 ── 이끄는 병사나 장수가 바뀌면 그림만 한 장씩 나누어 다시 그린다: 막대를 끄는 동안에도 끊기지 않게
export class Row {
  constructor(o) { this.o = o; this.cards = []; this.loose = null; this.sig = this.sigW = ''; this.row = h('div.pl-row', { role: 'radiogroup', 'aria-label': '진' }); this.el = glide(this.row); }
  set(v) {
    const { settings = {}, h: hh = 4.9 } = this.o, plans = plansOf(settings), known = p => !p?.lanes || plans.some(m => sameAs(m.plan, p)); this.v = v; if (!known(v.plan)) this.loose = v.plan; else if (this.loose && known(this.loose)) this.loose = null;
    const w = (plans.length || this.loose ? this.o.slim : 0) || this.o.w || 5.7;
    const sig = JSON.stringify([this.loose, plans, v.rec]), who = JSON.stringify([v.who, v.zone, v.color]), o = { who: v.who, zone: v.zone, color: v.color, w, h: hh };
    if (sig !== this.sig) {
      this.sig = sig; this.sigW = who; const mine = [...(this.loose ? [{ name: '손수 짠 진', plan: this.loose, say: '마지막으로 짠 진. 간직하면 다른 싸움에서도 쓸 수 있음' }] : []), ...plans].map(m => Object.assign(card({ ...o, name: m.name, plan: m.plan }), { say: m.say || '' })), S = styleCards({ ...o, rec: v.rec });
      this.cards = [...mine, ...S]; for (const c of this.cards) { c.onclick = () => (c.classList.contains('on') ? this.o.open() : this.o.pick(c.plan)); c.onpointerenter = c.onfocus = () => this.o.peek?.(c); c.onpointerleave = c.onblur = () => this.o.peek?.(null); tip(c, () => `<b>${c.name_}</b><br>${[c.style_ ? STYLES[c.style_].say : c.say, kindsSay(c.plan, this.v.who)].filter(Boolean).join('<br>')}<br>${c.classList.contains('on') ? '누르면 진 짜기' : '한 번 더 누르면 진 짜기'}`); }
      this.row.replaceChildren(...mine, ...(mine.length ? [h('i.sep')] : []), ...S); requestAnimationFrame(() => this.el.edge());
    } else if (who !== this.sigW) { this.sigW = who; this.stale = [...this.cards].sort((a, b) => b.classList.contains('on') - a.classList.contains('on')); if (!this.raf) this.raf = requestAnimationFrame(() => this.paint()); }
    const on = light(this.cards, v.plan); for (const c of this.cards) c.dataset.feel = c === on ? 'open' : 'pick'; if (on !== this.on) { const first = !this.on; this.on = on; if (on) this.show(on, first); } return on;
  }
  paint() { this.raf = 0; const t = performance.now(); while (this.stale?.length && performance.now() - t < 3) { const c = this.stale.shift(); c.firstChild.draw(c.plan, this.v.who, this.v.zone, this.v.color); } if (this.stale?.length && this.el.isConnected) this.raf = requestAnimationFrame(() => this.paint()); }
  show(c, now) { requestAnimationFrame(() => { const e = this.row, l = c.offsetLeft - e.offsetLeft, r = l + c.offsetWidth; if (e.scrollWidth <= e.clientWidth + 2) return; if (l < e.scrollLeft + 10 || r > e.scrollLeft + e.clientWidth - 10) e.scrollTo({ left: l - (e.clientWidth - c.offsetWidth) / 2, behavior: now ? 'auto' : 'smooth' }); }); }
  step(d) { const L = this.cards, k = L.indexOf(this.on), c = L[k < 0 ? 0 : (k + d + L.length) % L.length]; if (c && c !== this.on) this.o.pick(c.plan); return this.on; }
}

// ── 마주 선 두 진 ── 왼쪽은 우리, 오른쪽은 적. 적의 진을 아직 모르면 땅만 그린다
export function facing({ land, farLand, zone, far, color, foeColor, w = 25, h: hh = 9, onclick }) {
  const k = rem() * Math.min(2, devicePixelRatio || 1), cv = () => { const e = h('canvas', { 'aria-hidden': 'true' }); e.width = Math.round(w / 2 * k); e.height = Math.round(hh * k); return e; }, a = cv(), b = cv(), na = h('b'), nb = h('b'), L = [null, null]; let P = null;
  const el = h('button.pl-duel', { type: 'button', 'data-feel': 'open', style: { width: w + 'rem', height: hh + 'rem' }, onclick }, a, b, h('i.vs', { 'aria-hidden': 'true' }, han('對')), h('span.l', h('small', '우리 진'), na), h('span.r', h('small', '적의 진'), nb));
  const one = (c, q, z, col, foe) => { const W = q?.who?.filter(Boolean) || [], known = q?.plan && W.some(o => o.men > 0); mini(c, known ? seatAll(q.plan, W, z) : null, z, { color: col, foe, off: W.some(o => o.id), land: L[foe ? 1 : 0], near: 18, foot: Math.round(1.5 * k) }); };
  const paint = () => { if (!P) return; one(a, P[0], zone, color, false); one(b, P[1], far, foeColor, true); na.textContent = P[0].name || ''; nb.textContent = P[1]?.plan ? P[1].name || '' : '아직 모름'; el.setAttribute('aria-label', `진 짜기. 우리 진 ${na.textContent}, 적의 진 ${nb.textContent}`); };
  let raf = 0; el.draw = (mine, foe) => { P = [mine, foe]; if (!raf) raf = requestAnimationFrame(() => { raf = 0; paint(); }); return el; };
  Promise.all([ground(land, color), ground(farLand, foeColor)]).then(([x, y]) => { L[0] = x; L[1] = y; paint(); }, e => console.warn(e)); return el;
}
