// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 함께 싸우는 우리 장수 둘. 지금 누구를 골랐는지, 다른 장수는 어디에 있고 무슨 키로 고르는지, 누가 알아서 싸우는지를 어디서나 같은 숫자와 금빛으로 보여 준다.
//   아래 안내판의 얼굴 카드(누르면 고른다) · 전장의 표시(고른 장수 머리 위 금빛 화살표, 두 이름표에 고르는 키) · 화면 밖에 있으면 가장자리에 뜨는 얼굴(누르면 그를 고르고 카메라도 그에게 간다)
//   const p = new Pair(hud);  p.el 카드  p.field 전장 표시  p.enter(r)  p.slow(r) 0.1초마다  p.step() 매 프레임  p.mark(k, 방금 골랐나)  p.selves(k => 알아서 싸우나)  p.take(k) 고른다  p.leave()
// 장수가 하나면 카드도 하나이고 전장의 화살표와 숫자는 없다. 모습은 hud.css의 '우리 장수 카드'에 있다.
import { h, face, keycap, keyName, tip, josa } from './kit.js';
import { OFFICER } from '../data/officers.js';
import { FACTIONS } from '../data/world.js';
import * as P from './hud-parts.js';

const cls = (e, c, on) => { if (e.classList.contains(c) !== !!on) e.classList.toggle(c, !!on); }, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const nameOf = o => o?.name || OFFICER[o?.id]?.name || '장수';
const EDGE = { x: 4.5, top: 11.6, low: 13.8 };      // 화면 밖 얼굴이 멈추는 자리(rem): 옆, 위 안내판 아래, 아래 안내판 위
const move = (e, x, y) => { x = Math.round(x); y = Math.round(y); if (e._x !== x || e._y !== y) { e._x = x; e._y = y; e.style.transform = `translate3d(${x}px,${y}px,0)`; } };

// 화면 밖에 있는 장수의 얼굴. 가장자리에서 그쪽을 가리킨다
class Far {
  constructor(kind, onclick, text) { this.on = false; this.el = h('button.h-far' + kind, { type: 'button', tabIndex: -1, 'data-mark': 'none', 'data-feel': 'pick', onclick }, h('span.bd', this.ar = h('span.ar', h('i')), this.fc = h('span.fc'), this.kk = h('span.kk'), h('span.hp', this.hp = h('i')))); tip(this.el, text); }
  who(o, color, key) { if (this.id !== o.id) { this.id = o.id; this.fc.replaceChildren(face(o.id, { w: '4rem', color, name: false })); } if (this.key !== key) this.kk.replaceChildren((this.key = key) ? keycap(key) : ''); }
  life(hp, hot) { if (this.v !== hp) this.hp.style.transform = `scaleX(${(this.v = hp).toFixed(3)})`; cls(this.el, 'hot', hot); }
  // b는 머리의 자리. 화면 밖이면 가장자리의 자리를 돌려준다. 나갈 때와 들어올 때의 금을 달리해서 끝에서 깜박이지 않게 한다
  spot(b, R) { const W = innerWidth, V = innerHeight, pad = this.on ? 2.5 : -1, bx = b.x, by = b.y + 5 * R; if (!(bx < pad * R || bx > W - pad * R || by < (8.6 + pad) * R || by > V - (9 + pad) * R)) return null; const x = clamp(bx, EDGE.x * R, W - EDGE.x * R), y = clamp(by, EDGE.top * R, V - EDGE.low * R); return { x, y, g: Math.round(Math.atan2(by - y, bx - x) * 180 / Math.PI) }; }
  show(q) { if (q) { move(this.el, q.x, q.y); if (q.g !== this.g) this.ar.style.rotate = (this.g = q.g) + 'deg'; } if (this.on === !!q) return; cls(this.el, 'on', this.on = !!q); if (q && !P.reduced()) this.el.firstChild.animate({ scale: ['.4', '1.12', '1'], opacity: [0, 1, 1] }, { duration: 260, easing: 'ease-out' }); }
}

export class Pair {
  constructor(hud) {
    this.hud = hud; this.cards = []; this.r = null; this.k = -1; this.el = h('div.h-pair', { role: 'group', 'aria-label': '우리 장수' });
    this.meEl = h('div.h-spot.me', h('span', h('i'))); this.far = new Far('', () => this.take(1 - this.k), () => this.tipOf(this.cards[1 - this.k])); this.own = new Far('.own', () => this.take(this.k), () => this.tipOf(this.cards[this.k]));
    this.field = h('div.h-spots', this.meEl, this.far.el, this.own.el);
  }
  // 이미 고른 장수를 다시 골라도 뜻이 있다: 다른 곳을 보던 카메라가 돌아온다
  take(k) { const o = this.r?.off[0][k]; if (o && !o.out) this.hud.ctl.setWho?.(k); }

  enter(r) { this.r = r; this.k = -1; this.duo = r.off[0].length > 1; cls(this.el, 'one', !this.duo); this.cards = r.off[0].map((o, k) => this.card(o, k)); this.el.replaceChildren(...this.cards.map(c => c.e)); this.show(false); }
  leave() { this.r = null; this.cards = []; this.show(false); }
  card(o, k) {
    // 무장기의 형편: 함께 쉬는 Q W E는 세 칸짜리 막대 하나, R은 따로 네모 하나
    const sign = (cl, ...kids) => { const f = h('u'); return { e: h('i.' + cl, f, kids), f, st: '', v: -1 }; }, tri = sign('tri', P.TRIO.map(i => h('i' + (P.stageOf(o, i) ? '' : '.no')))), ult = sign('m'), c = { k, o, tri, ult, hp: h('i'), sh: h('u'), mp: h('i'), mk: h('u.nch'), lit: h('span.lit'), key: h('span.kk'), v: {} }; P.notch(c.mk, o);
    c.e = h('button.h-card', { type: 'button', tabIndex: -1, 'data-mark': 'none', 'data-feel': 'pick', style: { '--fc': FACTIONS[this.hud.fac[0]]?.color || '#6b5f50' }, onclick: () => this.take(k) }, h('span.in', face(o.id, { w: '6.4rem', color: FACTIONS[this.hud.fac[0]]?.color, name: false })), c.lit, o.lv ? h('span.lv.num', String(o.lv)) : null, c.key, h('span.sf', P.glyph('auto', '1.1rem'), '알아서'), h('span.ft', h('b.nm', nameOf(o)), h('span.hp', c.hp, c.sh), h('span.mp', c.mp, c.mk), h('span.ms', tri.e, ult.e)));
    tip(c.e, () => this.tipOf(c)); return c;
  }
  tipOf(c) {
    if (!c) return ''; const o = this.r?.off[0][c.k] || c.o, n = nameOf(o), C = this.hud.ctl, on = c.k === this.k, key = keyName(this.hud.pick(c.k)), by = key ? `${key} 또는 클릭: ` : '클릭: ', head = `<b>${n}${o.lv ? ` · 레벨 ${o.lv}` : ''}</b> · 체력 ${Math.ceil(Math.max(0, o.hp))} · 기력 ${Math.round(Math.max(0, o.mp || 0))}<br>`; if (o.out) return head + (o.hp <= 0 || o.why === 'fall' ? '쓰러져서 이 판에서 빠짐' : '이 판에서 물러남');
    if (C.watched) return head + (on ? '카메라가 따라가는 장수' : `${by}${josa(n, '을/를')} 따라보기`);
    return head + `${on && this.duo ? '지금 고른 장수<br>' : ''}${C.autoOf?.(c.k) ? '알아서 싸우는 중. 스스로 움직이고 무장기도 씀' : on ? '시킨 일만 함. 서 있을 때는 가까운 적만 침' : '마지막으로 시킨 일을 마치면 그 자리에 서서 닿는 적만 침. 무장기는 쓰지 않음'}<br>${on ? `${by}카메라가 돌아와 따라감` : `${by}${josa(n, '을/를')} 고르기`}`;
  }
  // 고른 장수가 정해지거나 바뀌었다. now면 방금 고른 것이니 카드와 머리 위 화살표가 크게 한 번 튄다
  mark(k, now) {
    const H = this.hud, keys = H.pick(0) + '/' + H.pick(1); if (k === this.k && !now && this.keyV === keys) return; this.k = k; this.keyV = keys; for (const c of this.cards) { const on = c.k === k, key = H.pick(c.k); cls(c.e, 'on', on); c.e.setAttribute('aria-pressed', on); if (c.kc !== key) c.key.replaceChildren((c.kc = key) ? keycap(key) : ''); }
    const L = this.r?.off[0] || [], tone = FACTIONS[H.fac[0]]?.color; if (L[1 - k]) this.far.who(L[1 - k], tone, H.pick(1 - k)); if (L[k]) this.own.who(L[k], tone, H.pick(k));
    if (!now || P.reduced()) return; const c = this.cards.find(x => x.k === k); c?.e.animate({ scale: ['.86', '1.06', '1'], offset: [0, .5, 1] }, { duration: 240, easing: 'ease-out' }); this.meEl.firstChild.animate({ scale: ['3.4', '1'], opacity: [0, 1] }, { duration: 300, easing: 'cubic-bezier(.2,.8,.25,1)' });
  }
  // 알아서 싸우는 장수: 카드 머리에 금빛 꼬리표가 서고, 전장의 이름표에도 같은 그림이 붙는다(gfx/nametag.js가 marks를 읽는다)
  selves(on) {
    const T = globalThis.app?.view?.tags; if (T) T.marks = this.duo ? this.cards.map(c => ({ key: keyName(this.hud.pick(c.k)), self: on(c.k), art: () => P.glyph('auto', '1.15rem') })) : null;
    for (const c of this.cards) { const v = on(c.k); if (c.self === v) continue; const had = c.self !== undefined; c.self = v; cls(c.e, 'self', v); if (v && had && !P.reduced()) c.e.querySelector('.sf').animate({ translate: ['-50% 60%', '-50% -8%', '-50% 0'], opacity: [0, 1, 1] }, { duration: 240, easing: 'ease-out' }); }
  }
  // 아직 명령을 받지 못하고 서 있는 장수의 카드. 그를 보내라는 안내가 떠 있는 동안 테두리가 천천히 숨 쉰다. on(k)
  call(on) { for (const c of this.cards) { const v = c.k !== this.k && on(c.k); if (!!c.call !== v) cls(c.e, 'call', c.call = v); } }
  // 체력, 보호막, 기력, 무장기 네 개의 형편. 고르지 않은 장수의 무장기도 플레이어가 쓰므로, 다 차면 그의 카드가 소리 없이 한 번 빛난다(알아서 싸우는 장수는 스스로 쓰니 조용히 둔다)
  slow(r) {
    for (const c of this.cards) {
      const o = r.off[0][c.k], v = c.v; if (!o) continue; const hp = clamp(o.hp / (o.hpMax || 1), 0, 1), sh = o.shield > 0 && !(o.shieldT <= r.tick) ? clamp(o.shield / (o.hpMax || 1), 0, 1) : 0; if (v.hp !== hp) c.hp.style.transform = `scaleX(${(v.hp = hp).toFixed(3)})`; if (v.sh !== sh || sh) { v.sh = sh; P.shieldBar(c.sh, hp, sh); } const mp = P.mpOf(o); if (v.mp !== mp) c.mp.style.transform = `scaleX(${(v.mp = mp).toFixed(3)})`;
      const low = hp > 0 && hp < .28, hot = !o.out && c.k !== this.k && (low || o.near >= 9 || this.hud.foes.hot(c.k) || !!this.hud.tell.under?.[c.k]); if (v.low !== low) cls(c.e, 'low', v.low = low); if (v.hot !== hot) cls(c.e, 'hot', v.hot = hot); if (o.out && !v.out) { v.out = true; c.e.classList.add('gone'); c.e.append(h('span.h-stamp', o.why === 'fall' || o.hp <= 0 ? '쓰러짐' : '물러남')); }
      const t = P.trioOf(r, o), ts = t.st, tv = ts === 'rest' ? Math.round(t.fill * 40) / 40 : 1, m = c.ult, q = P.slotOf(r, o, 3), l = P.fateOf(o, q), st = o.out || l === 'none' ? 'no' : l === 'spent' ? 'used' : l === 'dry' ? 'dry' : l === 'seal' ? 'sealed' : l === 'cool' || q.fill < 1 ? 'fill' : 'on', f = st === 'fill' ? Math.round(q.fill * 20) : 20;
      if (c.k !== this.k && !c.self && !o.out && this.hud.live === 'fight' && ((ts === 'ready' && ['rest', 'seal'].includes(c.tri.st)) || (st === 'on' && m.st === 'fill'))) c.lit.animate({ opacity: [0, 1, .5, 1, 0], offset: [0, .12, .4, .55, 1] }, { duration: 1300, easing: 'ease-out' });
      if (ts !== c.tri.st) c.tri.e.className = 'tri ' + (c.tri.st = ts); if (tv !== c.tri.v) c.tri.f.style.transform = `scaleX(${c.tri.v = tv})`; if (st !== m.st) m.e.className = 'm ' + (m.st = st); if (f !== m.v) m.f.style.transform = `scaleY(${(m.v = f) / 20})`;
    }
    const life = o => clamp(o.hp / (o.hpMax || 1), 0, 1), me = r.off[0][this.k], o = r.off[0][1 - this.k]; if (o) this.far.life(life(o), !!this.cards[1 - this.k]?.v.hot); if (me) this.own.life(life(me), !!this.cards[this.k]?.v.low);
  }
  show(me, far = null, own = null) { if (this.on0 !== me) cls(this.meEl, 'on', this.on0 = me); this.far.show(far); this.own.show(own); }
  // 전장의 표시는 장수를 따라 매 프레임 옮긴다
  step() {
    const H = this.hud, r = this.r, L = r?.off[0], k = this.k; if (!L?.[k] || H.live !== 'fight' || r.over) return this.show(false);
    const R = H.rem || 13, me = L[k], o = L[1 - k], a = me.out ? null : H.head(0, k, me), b = !o || o.out || o.absent ? null : H.head(0, 1 - k, o); if (a) move(this.meEl, a.x, a.y - .15 * R);
    // 고른 장수의 얼굴은 카메라를 놓았을 때만 뜬다: 따라보는 동안에는 화면 밖에 있을 일이 없다
    const far = b && this.far.spot(b, R), own = a && !H.ctl.locked ? this.own.spot(a, R) : null; if (far && own && Math.abs(far.x - own.x) < 6 * R && Math.abs(far.y - own.y) < 6.4 * R) far.y = own.y + (own.y > innerHeight / 2 ? -6.4 : 6.4) * R;
    this.show(this.duo && !!a && !H.bubbles.some(q => q.team === 0 && q.k === k), far, own);
  }
}
