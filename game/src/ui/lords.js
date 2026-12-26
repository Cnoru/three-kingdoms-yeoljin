// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 외교: 살아 있는 모든 군주와 우리의 사이를 한눈에 보고 사신을 보낸다. 지도의 '외교' 패나 G로 연다(지도는 제 openTop으로 열어 시간을 멈춘다). 모습은 lords.css, 이름은 모두 ld-로 시작한다.
//   ctx.open('lords', { f: 먼저 보일 세력, go: 'gift'|'pact'|'renew'|'end' 그 일로 사신 차림까지 바로 열고 보내면 바로 닫힘, look: 사신이 온 장면에서 살펴보러 옴 }) → { sent: [보낸 사신의 id] }
// 왼쪽은 군주들(붉으면 전쟁, 푸르면 동맹, 호박색으로 숨 쉬면 곧 끝나는 동맹), 오른쪽은 고른 군주. '동맹 제의' 같은 단추를 누르면 오른쪽이 사신 차림으로 바뀐다. 보내기 전에는 무엇이든 되돌릴 수 있다.
import { h, button, face, flag, head, han, comma, josa, feel, phrase, restTip } from './kit.js';
import { screen, top, painting, once, lock, ico, itemIcon, choice, calm, toast } from './menuparts.js';
import { mic } from './mapicons.js';
import { OFFICER, HAN } from '../data/officers.js';
import { FACTIONS, CASTLE, ITEMS } from '../data/world.js';
import { rmark, stateChip, bondBar, faithBar, strength, payLine, envoyLine, envoyText, ending } from './realmparts.js';

await new Promise(ok => { const href = new URL('./lords.css', import.meta.url).href; if (document.querySelector(`link[href="${href}"]`)) return ok(); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = l.onerror = ok; document.head.append(l); });

const SAY = { gift: ['선물 보내기', 'gold'], pact: ['동맹 제의', 'knot'], renew: ['동맹 연장', 'knot'], end: ['파기 통고', 'split'] }, SHARE = [0, .1, .2, .3];
const town = id => CASTLE[id]?.name || '', nameOf = id => OFFICER[id]?.name || '', places = n => `성 ${comma(n)}곳`;
// 급한 사이가 앞에 온다: 전쟁, 곧 끝나는 동맹, 동맹, 평온. 같으면 world가 준 차례 그대로
const rank = l => (l.state.k === 'war' ? 0 : ending(l) ? 1 : l.state.k === 'pact' ? 2 : 3), urgent = L => [...L].sort((a, b) => rank(a) - rank(b));

export function open(host, ctx, params = {}) {
  const w = ctx.world, me = w.s.player, sent = [], done = once(() => params.done?.({ sent })); let list = [], cur = null, desk = null;
  const s = screen(host, 'envoys', { label: '외교', back: () => (desk ? fold() : done()), key: e => { if (e.code === 'KeyG' && !e.ctrlKey && !e.altKey && !e.metaKey) { if (!e.repeat) { feel.say('ui-back'); done(); } return true; } } });
  const hall = h('div.ld-hall.scroll'), side = h('aside.ld-side.panel', { 'aria-live': 'polite' }), cards = new Map(), at = f => list.find(l => l.f === f);
  s.el.append(painting('events/council', 'far'), top('외교', '外交', { back: () => s.back(), sub: '다른 군주들과의 사이' }), h('div.ld-body', hall, side));

  // ── 왼쪽: 우리와 모든 군주 ──
  function ours() {
    const u = list.find(l => l.us), O = list.filter(l => !l.us), n = k => O.filter(l => l.state.k === k).length, soon = O.filter(ending).length, go = (w.envoys?.() || []).length;
    const c = (cls, mark, t, k) => (k ? h('span.ld-n.' + cls, mark ? rmark(mark) : null, t, h('b', String(k))) : null);
    return h('section.ld-us', { style: { '--fc': FACTIONS[me].color } }, face(u.lord, { w: '4.5rem', f: me, name: false }), flag(me, { w: '2rem' }), h('div.nm', h('b', u.force), h('span', places(u.castles))), faithBar(w.faith(), { mine: true }), h('div.ld-sum', c('war', 'swords', '전쟁 중', n('war')), c('pact', 'knot', '동맹', n('pact')), c('soon', 'split', '곧 끝남', soon), c('calm', null, '평온', n('calm')), c('go', 'staff', '길 위의 사신', go)));
  }
  function card(l) {
    const soon = ending(l), near = l.near, c = h('button.ld-card.' + l.state.k + (soon ? '.soon' : '') + (near ? '' : '.far'), { type: 'button', 'data-f': l.f, 'data-feel': 'tab', 'aria-pressed': 'false', 'aria-label': `${l.name}, ${l.state.text}, 친밀도 ${l.bond.word}, ${l.strong}`, style: { '--fc': FACTIONS[l.f]?.color }, onclick: () => pick(l.f) },
      h('i.wm', { 'aria-hidden': 'true' }, l.state.k === 'war' ? han('戰') : l.state.k === 'pact' ? han('盟') : null), face(l.lord, { w: near ? '6.3rem' : '4.1rem', f: l.f, name: false }), h('div.tx',
        h('p.t', h('b', l.name), near ? strength(l) : stateChip(l, { icon: true })), near ? stateChip(l) : null,
        h('p.d', near ? h('span', `${town(l.seat)}, ${places(l.castles)}`) : h('span', places(l.castles)), near ? null : strength(l)), bondBar(l.bond, { name: near }), near ? payLine(l, { short: true }) || envoyLine(l) : null));
    if (l.envoy && (l.pay || !near)) c.append(h('span.ld-go', { tip: envoyText(l.envoy) }, rmark('staff')));
    cards.set(l.f, c); return c;
  }
  function draw() {
    list = w.lords(); cards.clear(); const O = list.filter(l => !l.us), near = urgent(O.filter(l => l.near)), far = urgent(O.filter(l => !l.near)), plea = params.look ? null : w.plea?.();
    hall.replaceChildren(...[ours(),
      plea ? h('section.ld-wait', rmark('staff'), h('p', `${josa(at(plea.f)?.name || '', '이/가')} 보낸 사신이 대답을 기다림`), button('만나 보기', async () => { await ctx.open('envoyscene', { ev: plea }); if (!s.dead) { draw(); pick(cur, true); } }, { slim: true, feel: 'open' })) : null,
      head('국경을 맞댄 군주', near.length ? '강함과 약함은 우리와 견준 힘' : '지금은 없음'), near.length ? h('div.ld-near' + (near.length > 12 ? '.many' : O.length < 5 ? '.few' : ''), { 'data-nav': '' }, near.map(card)) : null,
      ...(far.length ? [head('먼 군주'), h('div.ld-far', { 'data-nav': '' }, far.map(card))] : [])].filter(Boolean));
    mark();
  }
  const mark = () => { for (const [f, c] of cards) { const on = f === cur; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); } };

  // ── 오른쪽: 고른 군주 ──
  function pick(f, still) {
    if (!f || !at(f)) return; if (f === cur && !desk && !still) { side.querySelector('[data-main]')?.focus({ preventScroll: true }); return; } const dir = cur && [...cards.keys()].indexOf(f) < [...cards.keys()].indexOf(cur) ? -1 : 1; cur = f; desk = null; mark(); show(); if (!still) feel.turn(side, dir); cards.get(f)?.scrollIntoView({ block: 'nearest' });
  }
  // 벗과 적: 얼굴을 누르면 그 군주로 넘어간다
  const folk = (t, ids, cls) => h('div.ld-folk.' + cls, h('span.k', t), ids.length ? ids.slice(0, 5).map(f => { const l = at(f); return l && face(l.lord, { w: '3.3rem', f, label: l.name, onclick: () => pick(f), tip: `<b>${l.name}</b> ${cls === 'foe' ? '서로 싸우는 사이' : '동맹'}` }); }) : h('span.no', '없음'), ids.length > 5 ? h('span.no', { tip: ids.slice(5).map(f => at(f)?.name).join(', ') }, `외 ${ids.length - 5}`) : null);
  function show() {
    side.className = 'ld-side panel'; if (!cur) { side.replaceChildren(h('p.ld-empty', '남은 군주 없음')); return; }
    const l = w.lord(cur), F = FACTIONS[cur], O = w.offers(cur), get = k => O.find(x => x.key === k), pact = l.state.k === 'pact', keys = pact ? ['renew', 'end', 'gift'] : ['pact', 'gift'], main = keys.filter(k => k !== 'end').find(k => get(k)?.ok), env = l.envoy, mail = env && (w.envoys?.() || []).find(e => e.to === cur);
    const act = keys.map(k => { const b = button([rmark(SAY[k][1]), SAY[k][0]], () => table(k), { kind: k === main ? 'main' : k === 'end' ? 'ghost' : '', feel: 'open' }), g = get(k); if (k === main) b.dataset.main = ''; return lock(b, g?.ok ? null : g?.why || '지금은 보낼 수 없음'); });
    side.replaceChildren(
      h('header.ld-who', { style: { '--fc': F?.color } }, face(l.lord, { w: '14.2rem', f: cur, name: false }), h('div', h('h2', l.name, HAN[l.lord] ? han(HAN[l.lord]) : null), h('p.d', flag(cur, { w: '1.7rem' }), `${l.force}, ${town(l.seat)}`), h('p.d', places(l.castles), h('i'), strength(l)), stateChip(l), bondBar(l.bond, { name: true }), faithBar(l.faith))),
      h('blockquote.ld-say.parch', h('p', `“${l.says}”`)),
      h('div.ld-ties', folk('벗', l.friends.filter(f => f !== me), 'pal'), folk('적', l.foes.filter(f => f !== me), 'foe')),
      h('div.ld-mid', payLine(l), env ? h('div.ld-road', face(env.officer, { w: '3.1rem', f: me, name: false }), h('p', envoyText(env)), mail && env.stage === 'go' ? button('불러들이기', () => recall(mail, l), { slim: true, kind: 'ghost', feel: 'cancel' }) : null) : null,
        head('우리와 있었던 일'), l.tale.length ? h('ol.ld-tale', [...l.tale].reverse().map(t => h('li', h('span', `${t.year}년 ${t.month}월`), h('p', t.text)))) : h('div.ld-none', ico('ui-envoy', '11rem', '使'), h('b', '아직 얽힌 일 없음'), h('p', '사신이 오가면 여기에 적힘'))),
      h('footer.ld-act', { 'data-nav': '' }, act));
  }
  function recall(m, l) { const r = w.recallEnvoy(m.id); if (!r.ok) return feel.deny(side.querySelector('.ld-road .btn'), r.why); toast(ctx, `${nameOf(m.officer)} 불러들임`); draw(); show(); s.focus(side.querySelector('[data-main]') || cards.get(cur)); }

  // ── 사신 차림: 전할 말, 선물, 갈 사람을 한 자리에서 고른다. 고를 때마다 아래의 예상이 바뀐다 ──
  function table(kind) {
    const l = w.lord(cur), O = w.offers(cur), pact = l.state.k === 'pact', G = w.gifts(cur), M = w.envoysOf(cur), o = desk = { kind, gift: null, years: 1, share: 0, who: M[0]?.id || null }, keyOf = g => (g.item ? 'i' + g.item : 'g' + g.gold), giftOf = () => G.find(g => keyOf(g) === o.gift) || null; restTip();
    // 전할 말
    const kinds = choice([['gift', '선물만'], ...(pact ? [['renew', '동맹 연장'], ['end', '파기 통고']] : [['pact', '동맹 제의']])].map(([v, t]) => { const x = O.find(q => q.key === v); return { v, t: h('span.kd', rmark(SAY[v][1]), t), off: x?.ok ? null : x?.why || '지금은 보낼 수 없음' }; }), kind, v => { o.kind = v; if (v === 'gift' && !o.gift) pickGift(first()); see(); }, { label: '전할 말', cls: 'ld-kinds' });
    const years = choice([[1, '1년'], [2, '2년']].map(([v, t]) => ({ v, t })), 1, v => { o.years = v; see(); }, { label: '동맹 기간' }), pays = choice(SHARE.map(v => ({ v, t: v ? `${Math.round(v * 100)}%` : '없음', tip: v ? `1월에 들어오는 금의 ${Math.round(v * 100)}%를 해마다 바침` : '조공 없이 맺음' })), 0, v => { o.share = v; see(); }, { label: '해마다 바칠 조공' }), cost = h('span.ld-cost');
    const terms = h('div.ld-terms', h('div', h('span.k', '기간'), years), h('div', h('span.k', '조공'), pays, cost)), after = h('p.ld-after', '석 달 더 이어진 뒤 끝남. 그때까지는 서로 치지 않음');
    // 선물: 금 세 가지와 창고의 보물. 얼마나 반길지는 말로만
    const first = () => { const g = G.find(x => x.ok); return g ? keyOf(g) : null; }, B = new Map(), gifts = h('div.ld-gifts.scroll', { role: 'radiogroup', 'aria-label': '선물', 'data-nav': '' });
    const gift = (k, ...kids) => { const b = h('button.ld-gift', { type: 'button', role: 'radio', onclick: () => { if (b.getAttribute('aria-disabled') === 'true' || o.gift === k) return; pickGift(k); if (!k && o.kind === 'gift') { o.gift = null; } see(); } }, ...kids); B.set(k, b); return b; }, pickGift = k => { o.gift = k; };
    gifts.append(gift(null, h('i.none', { 'aria-hidden': 'true' }), h('b', '없음')), ...G.map(g => { const it = g.item && ITEMS.find(x => x.id === g.item), b = gift(keyOf(g), it ? itemIcon(it, '2.7rem') : h('span.coins.c' + (g.gold >= 600 ? 3 : g.gold >= 300 ? 2 : 1), mic('gold'), g.gold >= 300 ? mic('gold') : null, g.gold >= 600 ? mic('gold') : null), h('b' + ((it ? (g.name || it.name).length : 0) > 4 ? '.long' : ''), it ? g.name || it.name : `금 ${comma(g.gold)}`), h('small', `${g.worth} 반김`)); return lock(b, g.ok ? null : g.why || '금 부족'); }));
    // 갈 사람: 잘 맞는 차례로. 정치가 좋을수록 선물과 말이 잘 통한다
    const C = new Map(), men = h('div.ld-men.scroll', { role: 'radiogroup', 'aria-label': '사신으로 갈 장수', 'data-nav': '' }, M.map(m => { const b = h('button.ld-man', { type: 'button', role: 'radio', tip: `<b>${nameOf(m.id)}</b> ${town(m.at)}<br>가는 데 ${m.days}일, 돌아오는 데 ${m.back}일${m.note ? `<br>${m.note}` : ''}`, onclick: () => { if (o.who === m.id) return; o.who = m.id; see(); } }, face(m.id, { w: '3.2rem', f: me, name: false }), m.note ? h('i.jan', { 'aria-hidden': 'true' }, /^1월/.test(m.note) ? '1월' : '빈 성') : null, h('span', h('b', nameOf(m.id)), h('small', `정치 ${m.pol}`), h('small.day', `왕복 ${m.days + m.back}일`))); C.set(m.id, b); return b; }));
    // 예상되는 대답과 보내기
    const lamps = h('div.ld-mood', { 'aria-hidden': 'true' }, [0, 1, 2, 3, 4].map(() => h('i'))), word = h('b'), why = h('ul'), guess = h('section.ld-guess', { 'data-clear': '' }, h('span.k', '예상'), lamps, word, why), road = h('p.ld-road2'), send = button('사신 보내기', go, { kind: 'main', big: true, key: 'Enter', feel: 'confirm' }); send.dataset.main = ''; send.dataset.clear = '';
    if (kind === 'gift') o.gift = first(); let was = null;
    function see() {
      const talk = o.kind === 'pact' || o.kind === 'renew', end = o.kind === 'end', g = end ? null : giftOf(), m = M.find(x => x.id === o.who); if (end) o.gift = null; if (o.kind === 'gift' && !g) o.gift = null;
      terms.hidden = !talk; after.hidden = !end; giftBox.hidden = end; side.classList.toggle('quit', end); B.get(null).hidden = o.kind === 'gift'; for (const [k, b] of B) { const on = (o.gift ?? null) === k; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); } for (const [k, b] of C) { const on = k === o.who; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); }
      const inc = o.share && !w.tributeOf && w.incomeOf ? Object.keys(w.s.castles).filter(c => w.s.castles[c].f === me).reduce((n, c) => n + w.incomeOf(c), 0) : 0; cost.textContent = o.share ? `해마다 금 ${comma(Math.max(1, Math.round(w.tributeOf ? w.tributeOf(o.share) : inc * o.share)))}쯤` : '';
      const e = talk ? w.weigh(cur, { kind: o.kind, years: o.years, share: o.share, ...(g ? { gift: g.item ? { item: g.item } : { gold: g.gold } } : {}) }) : end ? { mood: null, word: '그대로 받아들임', reasons: ['약속을 어기는 일은 아님'] } : g ? { mood: null, word: `${g.worth} 반길 듯`, reasons: [g.item ? '보물은 큰 선물로 여김' : '한 해에 거듭 보내면 덜 반김'] } : { mood: null, word: '', reasons: ['가져갈 선물을 골라야 함'] };
      guess.classList.toggle('plain', e.mood == null); guess.dataset.m = e.mood ?? ''; [...lamps.children].forEach((x, i) => x.classList.toggle('on', i === e.mood)); word.textContent = e.word || ''; word.hidden = !e.word; why.replaceChildren(...(e.reasons || []).filter(Boolean).slice(0, 2).map(t => h('li', t)));
      if (was != null && e.mood != null && was !== e.mood && !calm()) { const x = lamps.children[e.mood]; x.animate({ scale: ['.4', '1.5', '1'] }, { duration: 300, easing: 'cubic-bezier(.2, .8, .3, 1)' }); word.animate({ opacity: [0, 1], translate: [`${e.mood > was ? '' : '-'}.8rem 0`, '0 0'] }, { duration: 200, easing: 'ease-out' }); } was = e.mood;
      road.replaceChildren(...(m ? [h('b', nameOf(m.id)), ` ${m.days}일 뒤 닿고 ${m.days + m.back}일 뒤 돌아옴`, m.note ? h('em', m.note) : null] : ['성에 머무는 장수만 갈 수 있음']).filter(Boolean));
      lock(send, !m ? '보낼 장수가 성에 없음' : o.kind === 'gift' && !g ? '가져갈 선물을 골라야 함' : null);
    }
    const giftBox = h('section', head('선물', '함께 보내면 말이 잘 통함'), gifts);
    side.className = 'ld-side panel desk'; side.replaceChildren(h('header.ld-to', { style: { '--fc': FACTIONS[cur]?.color } }, face(l.lord, { w: '5.2rem', f: cur, name: false }), h('div', h('h2', `${l.name}에게 보내는 사신`), h('p', stateChip(l), bondBar(l.bond, { name: true }))), button('그만두기', fold, { slim: true, kind: 'ghost', feel: 'cancel' })), h('section', head('전할 말'), kinds, terms, after), giftBox, h('section.grow', head('갈 장수', M.length ? h('em', '정치가 좋을수록 말이 잘 통함') : null), M.length ? men : h('p.ld-empty', '성에 머무는 장수 없음')), h('footer.ld-send', guess, h('div', ico('ui-envoy', '3.4rem', '使'), road, send)));
    see(); feel.turn(side, 1); s.focus(send);
    async function go() {
      const g = o.kind === 'end' ? null : giftOf(), r = w.sendEnvoy({ officer: o.who, to: cur, ...(g ? { gift: g.item ? { item: g.item } : { gold: g.gold } } : {}), ...(o.kind === 'gift' ? {} : { offer: o.kind === 'end' ? { kind: 'end' } : { kind: o.kind, years: o.years, share: o.share } }) });
      if (!r.ok) return feel.deny(send, r.why || '지금은 보낼 수 없음'); sent.push(r.id); const who = o.who, name = l.name, from = C.get(who)?.querySelector('.face'); side.inert = true; await feel.stamp(side, '使', { hold: 300, size: 9 }); if (s.dead) return; await feel.fly(from, cards.get(cur)); if (s.dead) return; toast(ctx, `${josa(nameOf(who), '이/가')} ${name}에게 떠남. ${r.days + r.back}일 뒤 돌아옴`, 'good'); if (params.go) return done();      // 그 일 하나만 하러 온 것이면 바로 돌아간다
      side.inert = false; desk = null; draw(); show(); feel.hit(cards.get(cur), 'tab', { sound: false }); s.focus(cards.get(cur));
    }
  }
  function fold() { if (!desk) return; desk = null; show(); feel.turn(side, -1); s.focus(side.querySelector('[data-main]') || cards.get(cur)); }

  draw(); const O = list.filter(l => !l.us); pick((params.f && at(params.f) && params.f !== me && params.f) || urgent(O.filter(l => l.near))[0]?.f || urgent(O)[0]?.f, true); if (!cur) show(); if (params.go && cur && w.offers(cur).find(x => x.key === params.go)?.ok) table(params.go); else s.focus(cards.get(cur));
  return { el: s.el, close: s.close };
}
