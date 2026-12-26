// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 보물과 책: 찾은 것을 장수에게 주는 화면. 왼쪽 선반에서 고르고, 가운데에 펴 보고, 오른쪽에서 받을 장수를 누른다.
//   ctx.open('relics', { tab: 'item' | 'book' | 'tally', it 그것부터 펴 둠, who 이 장수에게 주러 옴 }) → { changed: [달라진 장수], gave: 마지막에 준 것 }
//   보물은 누르면 바로 내린다(장수첩에서 거둘 수 있다). 비법서와 병부는 되돌릴 수 없어서 한 번 더 묻는다. 얼굴을 가리키면 그 장수의 무엇이 달라지는지 가운데 아래에 보인다.
//   규칙은 world/books.js. 숨은 책이 어디에 몇 권 남았는지는 어디에도 적지 않는다: 들은 소문과 찾은 것만 보인다.
import { h, button, head, icon, keycap, josa, feel } from './kit.js';
import { screen, top, painting, pic, once, ask, toast, itemIcon, ico, brushy, count, STAT, LINES, calm } from './menuparts.js';
import { artPic, openArts, growthOf, menText, gainsOf, sign } from './arts.js';
import { cover, pair, bookName, bookTitle, troopName, seal, wordOf } from './bookparts.js';
import { itemEffect } from './book.js';
import * as SK from '../data/skills.js';
import { OFFICER, TROOP } from '../data/officers.js';
import { ITEMS, CASTLE, FACTIONS } from '../data/world.js';
import { BOOK, SCROLL, FORMS, troopOf, lostBy } from '../data/books.js';
import { placeOf, nearly, seenHere } from '../world/booklines.js';
import { eul } from '../world/text.js';
import { serves } from '../world/people.js';
import { KEYS } from '../game/store.js';
import { rider } from '../gfx/chars/gear.js';

const ITEM = Object.fromEntries(ITEMS.map(x => [x.id, x])), KIND = { weapon: '무기', horse: '말', book: '병법서', charm: '귀한 물건' }, name = id => OFFICER[id].name, long = t => (t.length > 5 ? '.long' : '');
const against = k => { const l = x => TROOP[k][x].map(y => TROOP[y].short).join(', '); return `${l('beats')}에게 강하고 ${l('weak')}에게 약함`; };

export function open(host, ctx, params = {}) {
  const w = ctx.world, S = w.s, changed = new Set(), done = once(() => params.done?.({ changed: [...changed], gave })), keys = { ...KEYS, ...ctx.settings?.seats?.[ctx.settings?.seat || 0]?.keys }, me = S.player;
  const TABS = [['item', '보물', '보물'], ['book', '비법서', '책'], ['tally', '병부와 진법서', '병부']], have = { item: () => (S.store || []).filter(k => ITEM[k]), book: () => S.books || [], tally: () => S.scrolls || [] }, tabOf = id => (BOOK[id] ? 'book' : SCROLL[id] ? 'tally' : 'item');
  let gave = null, tab = params.it ? tabOf(params.it) : params.tab || TABS.find(([k]) => have[k]().length)?.[0] || 'item', it = params.it || null, who = null, busy = false, main = null;
  const s = screen(host, 'relics', { label: '보물과 책', back: () => done(), key: (e, { typing }) => { const n = /^(?:Digit|Numpad)([1-3])$/.exec(e.code)?.[1]; if (!n || typing || e.ctrlKey || e.altKey) return false; if (!e.repeat) { feel.say('ui-tab'); go(TABS[n - 1][0]); } return true; } });
  const tabs = h('div.m-tabs.rl-tabs', { role: 'tablist', 'aria-label': '보물과 책' }), shelf = h('div.rl-shelf.scroll', { 'data-nav': '' }), page = h('section.rl-page.panel'), folk = h('section.rl-who.panel', { 'data-nav': '' }), body = h('div.rl-body', tabs, shelf, page, folk), wide = on => body.classList.toggle('wide', on);
  const rec = id => S.officers[id], mine = () => Object.keys(S.officers).filter(id => rec(id).f === me && serves(rec(id))), wear = (id, x) => [...(rec(id).items || []).map(k => ITEM[k]).filter(k => k && k.kind !== x?.kind), ...(x ? [x] : [])];

  // ── 받을 수 있는 장수. 받을 수 없는 장수는 까닭(why)과 함께 뒤에 ──
  function takers() {
    if (tab !== 'item') { const l = w.takers(it).map(x => ({ ...x, lv: rec(x.id).lv })); return l.sort((a, b) => (b.id === params.who) - (a.id === params.who) || !!a.key - !!b.key || b.lv - a.lv); }
    const jail = Object.keys(S.officers).filter(id => rec(id).state === 'captive' && rec(id).held === me && !S.captives.includes(id));
    return [...mine().sort((a, b) => (b === params.who) - (a === params.who) || (a === FACTIONS[me].lord) - (b === FACTIONS[me].lord) || (rec(a).loyal ?? 0) - (rec(b).loyal ?? 0)), ...jail.sort((a, b) => (b === params.who) - (a === params.who))].map(id => ({ id, key: null, why: '', jail: rec(id).state === 'captive' }));
  }

  // ── 왼쪽: 선반 ──
  const thing = (id, icon_, t, sub) => h('button.rl-it' + (id === it ? '.on' : ''), { type: 'button', 'data-feel': 'open', 'data-id': id, 'aria-pressed': String(id === it), onclick: () => pick(id) }, icon_, h('b', t), sub ? h('small', sub) : null);
  const slotOf = b => `${'QWE'[b.slot]} · ${SK.ROLE_NAME[SK.SKILLS[b.skill].role]}`;
  function fillShelf() {
    const L = have[tab](), out = [];
    if (tab === 'item') {
      out.push(head('아직 내리지 않은 보물', L.length ? count(L.length, '개') : null), L.length ? h('div.rl-row', L.map(k => thing(k, itemIcon(ITEM[k], '5.2rem'), ITEM[k].name, itemEffect(ITEM[k])))) : h('p.none', '없음'));
      const worn = mine().flatMap(id => (rec(id).items || []).filter(k => ITEM[k]).map(k => [id, ITEM[k]])); if (worn.length) out.push(head('장수들이 지닌 보물', count(worn.length, '개')), ...worn.map(([id, x]) => h('div.rl-line', { tip: x.desc }, itemIcon(x, '2.6rem'), h('p', h('b', x.name), ' ', h('span', itemEffect(x))), pic(id, { w: '2.8rem', name: false, f: me, tip: name(id) }))));
    }
    if (tab === 'book') {
      const v = w.books(); out.push(head('아직 읽지 않은 책', v.found ? `찾은 책 모두 ${v.found}권` : null), L.length ? h('div.rl-row', L.map(k => thing(k, cover(k, '6.6rem'), bookTitle(k), slotOf(BOOK[k])))) : h('p.none', v.found ? '모두 장수들이 읽음' : '없음'));
      if (v.heard.length) out.push(head('들은 소문'), ...v.heard.map(rumor));
      if (v.read.length) out.push(head('장수들이 읽은 책'), ...v.read.map(b => h('button.rl-line', { type: 'button', 'data-feel': 'open', 'data-mark': 'none', tip: `${name(b.who)}의 무장기 보기`, onclick: () => arts(b.who) }, cover(b.id, '1.9rem', 'sm'), h('p', h('b', bookTitle(b.id)), h('span', ` ${name(b.who)}, ${b.year}년`)), pic(b.who, { w: '2.8rem', name: false, f: me, tip: false }))));
    }
    if (tab === 'tally') {
      out.push(head(`아직 쓰지 않은 ${TABS[2][1]}`), L.length ? h('div.rl-row', L.map((k, i) => { const e = thing(k, cover(k, SCROLL[k].troop ? '6.8rem' : '5.6rem'), bookName(k).replace(' ‹', '\n‹'), null); if (L.indexOf(k) !== i) e.classList.remove('on'); return e; })) : h('p.none', '없음'));
      const M = mine().filter(id => rec(id).troop); if (M.length) out.push(head('병사를 바꾼 장수'), ...M.map(id => h('div.rl-line', icon('troop-' + rec(id).troop, '2.6rem'), h('p', h('b', name(id)), h('span', ` ${troopName(OFFICER[id].troop)}에서 ${josa(troopName(rec(id).troop), '으로/로')}`)), pic(id, { w: '2.8rem', name: false, f: me, tip: false }))));
      const Q = mine().filter(id => FORMS[rec(id).form]); if (Q.length) out.push(head('진법을 익힌 장수'), ...Q.map(id => h('div.rl-line', { tip: `<b>${FORMS[rec(id).form].name}</b> ${name(id)}의 부대가 ${FORMS[rec(id).form].gain}` }, ico('form-' + rec(id).form, '2.6rem'), h('p', h('b', name(id)), h('span', ` ${FORMS[rec(id).form].name}`)), pic(id, { w: '2.8rem', name: false, f: me, tip: false }))));
    }
    shelf.replaceChildren(...out);
  }
  // 들은 소문 한 줄. 고장만 들었으면 고장, 어느 성인지 알면 그 성. 우리 성이면 1월에 찾아볼 수 있다
  const rumor = x => h('div.rl-line' + (x.mine && x.castle ? '.mine' : ''), ico(x.about ? 'ui-book' : 'ui-slips', '2.5rem', '書'), h('p', h('b', x.castle ? CASTLE[x.castle].name : x.land), ' ', !x.about ? seenHere() : x.castle ? `${placeOf(S, x.castle)}에 ${eul(x.about)} 적은 책` : `어딘가에 ${eul(x.about)} 적은 책`, x.close ? h('span', { style: { display: 'block' } }, nearly(x.close)) : null), h('em', x.mine && x.castle ? '1월에 수색 가능' : x.castle ? (S.castles[x.castle].f ? `${FACTIONS[S.castles[x.castle].f].name}의 성` : '주인 없는 성') : x.year ? `${x.year}년에 들음` : ''));

  // ── 가운데: 펴 놓은 것 ──
  const from = id => { const f = [...S.lore.found].reverse().find(x => x.id === id); return f ? `${josa(name(f.by), '이/가')} ${f.year}년 ${CASTLE[f.castle].name}에서 찾음` : ''; };
  // 줄 것이 없을 때: 가운데와 오른쪽을 한 판으로 잇고, 무엇을 어디에서 얻고 어디에 쓰는지 그림과 함께 적는다
  const BARE = {
    item: () => ['ui-chest', '寶', '지금은 내릴 보물 없음', '1월에 수색을 맡기면 찾을 수도 있음', '보물을 내리면 충성이 오르고, 지닌 모습이 싸움터에서도 보임'],
    book: () => ['ui-book', '書', w.books().found ? '지금은 읽을 책 없음' : '아직 찾은 책 없음', '책이 숨은 성을 차지하고 1월에 수색을 맡기면 찾을 수도 있음', '장수에게 무장기 하나를 더 가르치는 책. 한 장수는 평생 한 권만 읽음'],
    tally: () => ['ui-tally', '符', `지금은 쓸 ${TABS[2][1]} 없음`, '1월에 수색을 맡기면 찾을 수도 있음', '병부는 장수 한 명의 병사를 바꾸고, 진법서는 그의 부대에 싸우는 법을 가르침. 한 번 쓰면 없어짐'],
  };
  const bare = () => { const [k, mark, t, ...l] = BARE[tab](); return h('div.rl-empty', h('div.im', ico(k, '19rem', mark)), h('b', t), l.map(x => h('p', x))); };
  let now = null, art = null, fig = null, wait_ = 0;
  function fillPage() {
    art = fig = main = null; now = h('div.rl-now.text'); clearTimeout(wait_); wide(!it); if (!it) return page.replaceChildren(bare());
    if (tab === 'book') {
      const b = BOOK[it], k = b.skill, A = SK.SKILLS[k], ups = gainsOf(k, b.slot); const box = h('div.pic');
      page.replaceChildren(h('div.rl-top', cover(it, '7.4rem'), h('div', h('h2' + long(A.name), brushy(A.name)), h('p.k', keycap(keys['skill' + (b.slot + 1)]), SK.ROLE_NAME[A.role]), h('p', from(it)))),
        h('div.rl-paper.parch', box, h('ul', h('li', h('span.seal', '배움'), h('p', SK.sayOf(k, 1, b.slot))), h('li', h('span.seal', '강화'), h('p.ups', ups.map(([a, t]) => h('span', sign(a), t)))))), now);
      art = id => { const c = artPic(k, id, id ? rec(id).lv : 1); box.replaceChildren(c); return c; }; const c = art(null); s.after(calm() ? 0 : 200, () => c.isConnected && c.play(1));
    } else if (tab === 'tally') {
      const x = SCROLL[it], F = FORMS[x.form]; page.replaceChildren(h('div.rl-top', cover(it, x.troop ? '7.8rem' : '6.6rem'), h('div', h('h2' + long(bookName(it)), brushy(bookName(it))), h('p', from(it)))),
        x.kind === 'tally' ? h('div.rl-paper.parch.say', fig = h('div.rl-swap'), h('p', `장수 한 명이 이끄는 병사를 ${josa(TROOP[x.troop].short, '으로/로')} 바꿈. 장수의 무기와 무장기는 그대로`)) : h('div.rl-paper.parch.say', ico('form-' + x.form, '11rem'), h('p', F.desc), h('p', '익힌 장수의 부대에만 통함', h('br'), F.how)), now);
    } else {
      const x = ITEM[it]; fig = rider(null); page.replaceChildren(h('div.rl-top', itemIcon(x, '6.4rem'), h('div', h('h2' + long(x.name), brushy(x.name)), h('p.k', KIND[x.kind], h('span', itemEffect(x))))), h('div.rl-paper.parch.doll', fig, h('p', x.desc)), now);
    }
  }
  const rests = t => h('span.old', `책의 무장기 ${josa(t, '은/는')} 쓸 수 없게 됨`);
  // 가리킨 장수에게 주면 무엇이 달라지는지
  function point(id) {
    if (busy || !it) return; const T = takers(), x = T.find(q => q.id === id && !q.key); if (!x) return; who = id; for (const e of folk.querySelectorAll('.face')) e.classList.toggle('now', e.dataset.id === id); const g = growthOf(w, id);
    if (tab === 'book') {
      const b = BOOK[it], own = OFFICER[id].skills[b.slot], p = pair({ key: keys['skill' + (b.slot + 1)], a: own, b: b.skill, w: '5.2rem', live: false }).set(false, true, [{ n: g.all[b.slot] }, { n: 0 }], ['제 무장기', '새 무장기']); p.classList.add('show');
      now.className = 'rl-now'; now.replaceChildren(p, h('p', h('b', name(id)), h('br'), `둘 가운데 하나를 골라 ${'QWE'[b.slot]}에 둠. 싸움이 없을 때는 언제든 바꿀 수 있음`)); clearTimeout(wait_); wait_ = setTimeout(() => { if (!s.dead && who === id && art) art(id).draw(1, true); }, 140);
    } else if (tab === 'tally') {
      const t = SCROLL[it].troop, was = troopOf(id, rec(id)); if (!t) { now.className = 'rl-now text'; return now.replaceChildren(h('p', h('b', name(id)), h('br'), `부대가 ${FORMS[SCROLL[it].form].gain}`)); }
      fig.replaceChildren(icon('troop-' + was, '6.6rem'), h('i', { html: '<svg viewBox="0 0 40 24"><path d="M3 12H34M25 4l9 8-9 8" fill="none" stroke="currentColor" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/></svg>' }), icon('troop-' + t, '8rem'));
      now.className = 'rl-now text'; now.replaceChildren(h('p', h('b', name(id)), h('br'), `병사 ${g.men}명이 ${troopName(was)}에서 ${josa(troopName(t), '으로/로')}`, h('br'), against(t)));
    } else {
      const y = ITEM[it], old = (rec(id).items || []).map(k => ITEM[k]).find(k => k && k.kind === y.kind), lose = lostBy(id, rec(id), { items: [...(rec(id).items || []).filter(k => k !== old?.id), it] }), st = w.officer(id).stats, L = ['str', 'lead', 'int'].filter(k => y[k]).map(k => `${STAT[k]} ${st[k]} → ${st[k] - (old?.[k] || 0) + y[k]}`); fig.wear(wear(id, y).map(k => k.id ?? k), id, FACTIONS[rec(id).f]?.color || '#8f7d5c');
      now.className = 'rl-now text'; main = params.who === id ? button(`${name(id)}에게 내리기`, () => give(id), { kind: 'main', big: true, key: 'Enter', feel: 'confirm' }) : null; if (main) main.dataset.main = '';
      now.replaceChildren(h('p', h('b', name(id)), h('br'), L.join(', ') || itemEffect(y), old ? [h('br'), h('span.old', `지금 가진 ${josa(old.name, '은/는')} 보물함으로 돌아감`)] : null, lose ? [h('br'), rests(lose)] : null), ...(main ? [main] : []));
    }
  }

  // ── 오른쪽: 받을 장수 ──
  function fillFolk() {
    if (!it) return folk.replaceChildren();
    const L = takers(), yes = L.filter(x => !x.key), no = new Map(); now.hidden = !yes.length; for (const x of L) if (x.key) no.set(x.why.startsWith('이미 ‹') ? '이미 다른 책을 읽음' : x.why, [...(no.get(x.why.startsWith('이미 ‹') ? '이미 다른 책을 읽음' : x.why) || []), x]);
    const cap = x => { const o = rec(x.id); if (tab === 'item') { const old = (o.items || []).map(k => ITEM[k]).find(k => k && k.kind === ITEM[it].kind); return old ? h('span.old', `${old.name} 있음`) : h('span', x.jail ? '옥에 갇힘' : x.id === FACTIONS[me].lord ? '우리 군주' : `충성 ${o.loyal}`); } return h('span', tab === 'tally' && SCROLL[it].troop ? troopName(troopOf(x.id, o)) : `레벨 ${o.lv}`); };
    const f = (x, W, off) => { const e = pic(x.id, { w: W, f: rec(x.id).f, name: !off, tip: off ? `<b>${name(x.id)}</b> ${x.why}` : null, onclick: off ? null : () => give(x.id) }); e.dataset.id = x.id; if (!off) { e.dataset.feel = 'none'; for (const n of ['mouseenter', 'focus']) e.addEventListener(n, () => point(x.id)); } return e; };
    folk.replaceChildren(head(tab === 'book' ? '읽을 장수' : '받을 장수', tab === 'book' ? '평생 한 권만 읽음' : tab === 'item' ? '누르면 바로 내림' : SCROLL[it].form ? '한 장수가 하나만 익힘' : null), h('div.rl-list.scroll', yes.length ? h('div.rl-folk', yes.map(x => h('div', f(x, '6.2rem'), cap(x)))) : h('p.none', tab === 'book' ? '지금은 이 책을 읽을 수 있는 장수가 없음. 읽을 수 있는 장수가 올 때까지 둘 수 있음' : '지금은 받을 장수가 없음'), [...no].map(([why, l]) => h('div.rl-no', h('span', why), h('div', l.map(x => f(x, '3.2rem', true)))))));
    const first = yes.find(x => x.id === who) || yes[0]; who = null; if (first) point(first.id);
  }
  function fillTabs() { tabs.replaceChildren(...TABS.map(([k, t], i) => { const n = have[k]().length; return h('button.tab' + (k === tab ? '.on' : ''), { type: 'button', role: 'tab', 'aria-selected': String(k === tab), 'data-feel': 'tab', tip: `${i + 1} 키`, onclick: () => go(k) }, ico(BARE[k]()[0], '2.1rem', BARE[k]()[1]), t, h('b.num' + (n ? '' : '.none'), String(n))); })); }

  function pick(id) { if (busy) return; it = id; for (const e of shelf.querySelectorAll('.rl-it')) { const on = e.dataset.id === id; e.classList.toggle('on', on); e.setAttribute('aria-pressed', String(on)); } fillPage(); fillFolk(); feel.turn(page, 1); if (main) s.focus(main); }
  function go(k) { if (busy || k === tab) return; tab = k; it = have[k]()[0] || null; fill(); tabs.children[TABS.findIndex(x => x[0] === k)]?.focus({ preventScroll: true }); feel.turn(shelf, 1); }
  function fill() { if (it && !have[tab]().includes(it)) it = have[tab]()[0] || null; fillTabs(); fillShelf(); fillPage(); fillFolk(); }
  async function arts(id, book) { if (busy) return; busy = true; const r = await openArts(ctx, id, book ? { book } : null); busy = false; if (s.dead) return; for (const x of r?.changed || []) changed.add(x); }

  // ── 주기 ──
  const faceOf = id => folk.querySelector(`.rl-folk .face[data-id="${id}"]`), warn = {
    book: id => ({ title: `${name(id)}에게 ${bookTitle(it)} 읽히기`, text: '한 장수는 평생 한 권만 읽음. 읽고 나면 되돌릴 수 없음', yes: '읽히기', no: '다시 고르기' }),
    tally: id => { const x = SCROLL[it]; return { title: `${name(id)}에게 ${eul(bookName(it))} 내리기`, text: x.troop ? `이끄는 병사가 ${troopName(troopOf(id, rec(id)))}에서 ${josa(troopName(x.troop), '으로/로')} 바뀜. 한 번 쓴 병부는 없어짐` : '한 번 읽은 진법서는 없어짐', yes: '내리기', no: '다시 고르기' }; },
  };
  async function give(id) {
    if (busy || !it) return; point(id); if (tab !== 'item') { busy = true; const yes = await ask(ctx, warn[tab](id)); busy = false; if (s.dead) return; if (!yes) return faceOf(id)?.focus({ preventScroll: true }); }
    const k = it, r = tab === 'item' ? w.gift(k, id) : tab === 'book' ? w.readBook(k, id) : w.useScroll(k, id); if (!r.ok) { feel.deny(faceOf(id), r.why); return; }
    changed.add(id); gave = k; busy = true; await feel.fly(page.querySelector('.rl-top > *'), faceOf(id)); if (s.dead) return; const f = faceOf(id); if (f) { feel.hit(f, 'got', { sound: false }); if (tab !== 'item') await feel.stamp(f, tab === 'book' ? '讀' : '得', { hold: 260 }); else feel.say('got-item'); } busy = false; if (s.dead) return;
    if (tab === 'item') { if (params.who) return done(); toast(ctx, r.line, 'good'); it = null; fill(); return shelf.querySelector('.rl-it')?.focus({ preventScroll: true }); }
    const t = tab, line = wordOf(id, t === 'book' ? 'bookRead' : SCROLL[k].troop ? 'tallyGot' : 'formGot', k) || (t === 'book' ? LINES.shoutOf?.(id, BOOK[k].skill, 0) : null); it = null; fillTabs(); fillShelf(); finished(id, k, t, r.line, line);
  }
  // 다 준 뒤: 무엇이 되었는지, 이어서 할 일(무장기 찍기)
  function finished(id, k, t, line, word) {
    const g = growthOf(w, id), more = have[t]().length, learn = t === 'book' ? button(g.can ? '무장기 찍기' : '무장기 보기', async () => { await arts(id, true); if (!s.dead) { it = have[tab]()[0] || null; fill(); s.focus(); } }, { kind: 'main', big: true, key: 'Enter', feel: 'open' }) : null, next = button(more ? (t === 'book' ? '다른 책 보기' : SCROLL[have[t]()[0]].troop ? '다른 병부 보기' : '다른 진법서 보기') : '돌아가기', () => { if (!more) return done(); it = have[t]()[0]; fill(); s.focus(shelf.querySelector('.rl-it')); }, { kind: learn ? 'ghost' : 'main', big: !learn, feel: 'cancel' }); (learn || next).dataset.main = '';
    wide(true); page.replaceChildren(h('div.rl-done', h('div.two', pic(id, { w: '13rem', f: me }), h('div', { style: { position: 'relative' } }, cover(k, SCROLL[k]?.troop ? '11rem' : '9rem'), h('span', { style: { position: 'absolute', right: '-3.2rem', [SCROLL[k]?.troop ? 'top' : 'bottom']: '-1.5rem' } }, seal(t === 'book' ? '讀' : '得')))), h('p', line.split('. ')[0]), h('small', t === 'book' ? (g.can ? '무장기 포인트로 바로 배울 수 있음' : g.next ? `레벨 ${g.next}에 받는 포인트로 배울 수 있음` : '되돌린 포인트로 배울 수 있음') : SCROLL[k].troop ? `이제 ${menText(g)}` : FORMS[SCROLL[k].form].how), word ? h('p.parch', word) : null, h('div.row', next, learn)));
    it = null; fillFolk(); s.focus(learn || next); feel.turn(page, 1);
  }

  s.el.append(painting('events/council', 'far'), top('보물과 책', '寶庫', { back: () => done(), sub: params.who ? `${name(params.who)}에게 줄 것 고르기` : '찾은 것을 장수에게 내림' }), body);
  it ||= have[tab]()[0] || null; fill(); s.focus(main || shelf.querySelector('.rl-it.on') || tabs.querySelector('.on'));
  return { el: s.el, close() { clearTimeout(wait_); done(); s.close(); } };
}
