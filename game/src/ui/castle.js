// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 지도 오른쪽에 펼치는 판. 성을 누르면 그 성을, 군대를 누르면 그 군대를 보여 준다.
//   openCastle(지도 el, api, 성 id)  또는  openCastle(지도 el, api, null, 군대 id)  → { el, close(), tick(), modal }
//   보내는 일은 모두 지도로 넘긴다: api.aim({ from }) 갈 성 고르기, api.aim({ army }) 목적지 바꾸기, api.march({ from, to }) 갈 곳을 이미 아는 출진, api.light(길|null) 가리킨 길 켜기
import { h, hj, button, bar, josa, comma, feel, phrase } from './kit.js';
import { ico, cityPic } from './worldink.js';
import { mic } from './mapicons.js';
import { scope, isTop, typing, arrows, man, nameOf, men, gold, about, names, dateText, daysLeft, label, strip, below, flagOf, OFFICER, FACTIONS, CASTLE, ITEM, HABIT, ROADS, TERRAIN } from './worldparts.js';
import { artsBadge } from './arts.js';
import { TOME_TIP } from './bookparts.js';
import { popBar, policyChooser, stateChip, bondBar } from './realmparts.js';
import { lookOf } from '../data/world.js';
import * as R from './worldread.js';
import { ASSETS } from '../root.js';

// 장수 한 사람: 얼굴과 체력 막대, 레벨. 지쳤으면 나설 수 있을 때까지의 날수, 적장이면 버릇, 길 위의 우리 장수면 이끄는 병사(men). arts를 주면 찍을 포인트가 구슬로 보인다
export function person(w, id, o = {}) {
  const v = w.s.officers[id], st = R.stateOf(w, id), hb = HABIT[OFFICER[id].habit], W = o.w || '5.5rem', vg = o.vigor === false || !R.OURS.includes(v.state) ? null : R.vigorOf(w, id), pearl = o.arts ? artsBadge(o.arts, id) : null;
  const f = man(id, { w: W, f: v.f, seals: R.seals(w, id, true), troop: R.troopOf(w, id), vigor: vg, onclick: o.onclick, tip: o.tip || (() => R.personTip(w, id)) }); if (o.onclick) f.dataset.feel = 'open';
  return h('div.w-person' + (st.key === 'ok' || o.road ? '' : '.away'), { style: { '--w': W } }, f, pearl, h('div.sub', o.men != null ? h('span.led', { tip: R.splitText(id, o.men, w) }, o.men ? men(o.men) : '병사 없음') : vg && !vg.ready ? h('span.rest', `${vg.days}일 뒤`) : h('span', `레벨 ${v.lv}`), o.foe && hb ? h('span.habit', { tip: R.habitTip(w, id) }, hb.name) : st.key !== 'ok' && !o.road ? h('span.st', st.name) : null, !o.foe && R.leaving(w, id) ? h('span.gone', { tip: `<b>${nameOf(id)}</b>의 마음이 떠나는 중. 1월에 떠날 수 있음. 장수첩에서 보물을 내리면 붙잡을 수 있음` }, '마음이 떠남') : null));
}

export function openCastle(host, api, id, armyId) {
  const w = api.world, sc = scope(), el = h('aside.w-sheet', { 'aria-label': '자세히 보기' }), from = document.activeElement?.matches?.('.w-cas:focus-visible') ? document.activeElement : null, self = { el, modal: false, close() { api.light(null); const a = document.activeElement, back = from?.isConnected && (el.contains(a) || a === document.body); sc.end(); el.inert = true; el.classList.add('out'); if (back) from.focus({ preventScroll: true }); const t = setTimeout(() => el.remove(), 220); self.close = () => { clearTimeout(t); el.remove(); }; } };
  const book = x => api.openTop('book', { id: x }), shut = h('button.win-x', { type: 'button', 'aria-label': '닫기', tip: '닫기 (Esc)', onclick: () => api.close() });
  const spots = () => [...el.querySelectorAll('button, [role=button]')].filter(x => !x.disabled && x.tabIndex >= 0);
  // 시간이 흐르는 동안에도 남은 날수는 그때그때 바뀌고, 사람이나 병사가 바뀌면 그 자리에서 새로 그린다
  const days = [], day = d => { const e = h('span', daysLeft(d - w.s.day)); days.push(() => { const v = daysLeft(d - w.s.day); if (e.textContent !== v) e.textContent = v; }); return e; };
  const rest = c => R.here(w, c).map(x => { const v = R.vigorOf(w, x); return v.ready ? (v.full ? Math.round(v.k * 20) : 'f') : v.days; }).join('.'), spend = L => L.map(x => (w.s.officers[x].f === w.s.player ? (w.s.officers[x].arts || []).join('') : '')).join();
  const sign = () => { if (armyId) { const a = w.s.armies.find(x => x.id === armyId); return a ? [a.kind, a.to, R.goalOf(a), a.prey, a.troops, R.meetOf(w, a)?.day, spend(a.officers)].join() : ''; } const v = w.s.castles[id]; return [v.f, v.troops, v.gold, v.farm, v.wall, folkSign(), R.lordOf(w, v.f)?.state.text, R.here(w, id), rest(id), spend(v.officers), R.envoys(w).filter(e => R.homeOf(e) === id).map(e => e.officer), R.held(w, id), w.s.armies.filter(a => a.from === id || R.goalOf(a) === id).map(a => a.id + a.kind + R.goalOf(a)), v.f === w.s.player ? '' : R.myCastles(w)].join('|'); };
  // 사는 사람은 달마다 조금씩 바뀐다. 천 명 자리까지만 본다(화면에 그만큼 적는다)
  const folkSign = () => { const p = R.folkOf(w, id); return p ? `${p.text}/${p.size}/${p.room?.n}/${w.castle(id).guests?.length || 0}/${w.policyOf?.(id) || ''}` : ''; };
  let was = sign(); self.tick = () => { const now = sign(); if (now === was) return days.forEach(f => f()); was = now; if (armyId && !now) return api.close(); const y = el.querySelector('.body')?.scrollTop || 0, at = spots().indexOf(document.activeElement); days.length = 0; el.replaceChildren(); draw(); const b = el.querySelector('.body'); if (b) b.scrollTop = y; if (at >= 0) (spots()[at] || shut).focus({ preventScroll: true }); };
  const draw = () => { if (armyId) army(); else castle(); below(sc, el.querySelector('.body')); }; draw(); host.append(el);
  // 키보드: 지도에서 화살표와 Enter로 고른 성이면 할 일 단추에 초점을 둔다. 판이 열려 있는 동안 화살표는 판 안의 단추를 오간다
  const todo = () => (el.querySelector('.foot .btn.main:not(:disabled, [aria-disabled=true])') || el.querySelector('.foot .btn:not(:disabled, [aria-disabled=true])') || shut).focus({ preventScroll: true }); if (from) todo();
  sc.on(window, 'keydown', e => { if (!/^Arrow/.test(e.code) || el.inert || typing() || !isTop(host) || host.classList.contains('quiet') || e.ctrlKey || e.altKey || e.metaKey) return; const a = document.activeElement; if (el.contains(a)) arrows(e, spots()); else if (!a || a === document.body || a.matches('.w-cas')) { e.preventDefault(); todo(); } });
  return self;

  // 그림이 있는 머리: 하늘과 산 앞의 성, 다스리는 세력, 이름과 한자
  function top(f, kind, title, hanja, pic, cls = '') { return h('header' + cls, { style: { '--fc': lookOf(f).color } }, pic, h('span.own', flagOf(f), kind), h('div.who', h('h2', title), hanja ? h('i.han', { 'aria-hidden': 'true' }, hj(hanja)) : null), shut); }
  // 찍을 무장기 포인트가 있는 사람이 이 목록에 있으면 제목 곁에 단추를 둔다
  function points(ids) { const L = ids.filter(x => { const g = R.growthOf(w, x); return g.mine && g.can; }); return L.length ? button(`찍을 포인트 ${L.length}명`, async () => { await api.openTop('arts', { id: L[0] }); if (el.isConnected) self.tick(); }, { slim: true, feel: 'open', tip: '무장기를 배우거나 강화할 수 있는 장수가 있음' }) : null; }

  // 이 성이나 군대의 군주와 우리 사이. 외교 화면에서 그 군주를 바로 연다
  function lordly(f, key) { const l = R.lordOf(w, f); return l ? h('div.w-lordly', stateChip(l), l.bond ? bondBar(l.bond, { name: true }) : null, button('외교', () => api.openTop('lords', { f }), { slim: true, key, feel: 'open', tip: `${nameOf(FACTIONS[f].lord)}에게 사신을 보내거나 사이를 살펴봄` })) : ''; }
  function castle() {
    const c = CASTLE[id], v = w.s.castles[id], mine = v.f === w.s.player, F = FACTIONS[v.f], who = R.here(w, id), jail = R.held(w, id), near = R.near(w, id), view = w.castle(id), thr = R.threats(w).filter(a => R.goalOf(a) === id), soon = mine ? R.gathering(w).filter(g => g.to === id) : [], inc = R.income(w, id), size = R.sizeName(w, id), gate = R.isGate(id), town = R.townOf(w, id), pop = R.folkOf(w, id), spot = gate ? '이 관문' : '이 성';
    el.append(top(v.f, mine ? (gate ? '우리 관문' : `우리 성, ${size}`) : `${F ? F.name + '의' : gate ? '비어 있는' : '주인 없는'} ${size}`, c.name, c.han, cityPic(id)));
    const body = h('div.body.scroll', h('p.desc', c.desc)); el.append(body);
    body.append(lordly(v.f, 'KeyG'));
    if (thr.length) body.append(...thr.map(a => h('button.w-alarm', { type: 'button', 'data-feel': 'open', onclick: () => api.pickArmy(a.id) }, mic('flame'), h('span', h('b', `${nameOf(a.officers[0])}의 군대, 쳐들어오는 중`), h('small', day(R.dayEnd(a)), ` 도착 · 병사 ${about(a.troops)}`)), mic('go'))));
    if (soon.length) body.append(...soon.map(g => h('div.w-guard.g2', mic('flame'), h('div', h('p', h('b', `${FACTIONS[g.f].name}, ${CASTLE[g.from].name}에 군대 모으는 중`)), h('p.d', `${spot}을 노림`)))));
    if (mine) {
      const share = '성을 얻을수록 성 하나에 들어오는 금과 병사는 줄지만, 모두 합치면 늘어남';
      if (gate) body.append(h('div.w-big', big('men', men(v.troops), '지키는 병사', '여기 머무는 장수들이 이끄는 병사. 모자란 만큼은 달마다 가장 가까운 우리 성에서 예비병이 와서 채움'), big('castle', String(Math.round(v.wall)), '성벽', '성벽이 높을수록 지킬 때 성벽 화살이 많음. 무너진 곳은 달마다 조금씩 고쳐짐')), h('p.dim', '이 길을 지나려는 적은 먼저 관문을 얻어야 함. 장수 5명까지 머묾')); else body.append(h('div.w-big', big('men', h('span', comma(v.troops), h('em', ` / ${comma(view.cap)}명`)), v.troops >= view.cap ? '예비병 · 가득 참' : inc.men ? `예비병 · 해마다 약 ${comma(inc.men)}명` : '예비병', `성에 남아 있는 병사. 출진할 때 장수들에게 나누어 줌. 이 성에는 ${men(view.cap)}까지 둘 수 있음.<br>${share}`), big('gold', gold(v.gold), `해마다 ${gold(inc.gold)}`, `해마다 1월 수입 ${gold(inc.gold)}.<br>${share}`)),
        h('div.w-two', gauge('job-farm', '농사', v.farm, '#c69a3c', `농사가 잘될수록 1월 수입이 많음. 지금은 해마다 ${gold(inc.gold)}`), gauge('job-wall', '성벽', v.wall, '#8fa0a8', '성벽이 높을수록 지킬 때 돕는 백성과 성벽 화살이 많음')));
      if (pop) body.append(popBar(pop, { guests: view.guests?.length }));
      // 지키는 힘: 나설 수 있는 장수와 쉬는 장수, 적이 오면 성문에 설 사람. 이길 가망은 쉬움에서만 안다
      const dg = view.danger, seen = R.roaming(w, id), tired = R.weary(w, id), able = who.length - tired.length, first = tired[0], gd = view.guard;
      body.append(h('div.w-guard.g' + (dg ? dg.level : 0), { tip: gd?.officers.length ? `<b>적이 오면 성문에 설 장수</b><br>${gd.officers.map(x => `${nameOf(x)} ${men(gd.men[x] || 0)}`).join('<br>')}` : null }, mic(dg?.level >= 2 ? 'flame' : 'castle'), h('div', h('p', dg ? h('span', '적이 지금 온다면 ') : null, h('b', dg ? dg.text : `적과 맞닿${view.front ? '은' : '지 않은'} ${gate ? '관문' : '성'}`)), who.length ? h('p.d', tired.length ? `나설 수 있는 장수 ${able}명 · 쉬는 장수 ${tired.length}명 (${nameOf(first)} ${R.vigorOf(w, first).days}일 뒤)` : `장수 ${who.length}명 모두 출진 가능`) : null)));
      if (seen.length || view.rumorText) body.append(h('div.w-guard.rumor', mic('lamp'), h('div', h('p', phrase(`${R.dots([seen.length ? `이 성에서 ${josa(names(seen, 2), '을/를')} 봤다는 소문` : view.rumorText])} 1월에 수색 가능`)))));
      if (view.lore) body.append(h('div.w-guard.rumor', { tip: TOME_TIP }, mic('scroll'), h('div', h('p', phrase(seen.length || view.rumorText ? view.lore : `${R.dots([view.lore])} 1월에 수색 가능`)))));
      const out = w.s.armies.filter(a => a.f === v.f && (a.base || a.from) === id && a.kind !== 'retreat').flatMap(a => a.officers), sent = R.envoys(w).filter(e => R.homeOf(e) === id).map(e => e.officer), come = w.s.armies.filter(a => a.f === v.f && R.goalOf(a) === id).flatMap(a => a.officers);
      body.append(h('div.mr-bar', label(`${gate ? '관문' : '성'}에 있는 장수`, h('span.r.dim', who.length ? `${who.length}명` : '')), points(who)), who.length ? folk(who, { onclick: book, arts: api.ctx }) : h('p.w-empty', gate ? '지키는 장수 없음. 먼저 닿는 쪽이 차지' : '지키는 장수 없음. 적이 오면 싸우지 못하고 성을 내줌'));
      if (out.length) body.append(h('p.dim', `${spot}을 떠나 길 위에 있는 장수: ${names(out)}`)); if (sent.length) body.append(h('p.dim', `사신으로 떠난 장수: ${names(sent)}`)); if (come.length) body.append(h('p.dim', `${spot}으로 오는 장수: ${names(come)}`)); if (view.guests?.length) body.append(h('p.dim', `손님으로 머무는 장수: ${names(view.guests)}`));
      if (jail.length) body.append(label('가두어 둔 장수', h('span.r.dim', `${jail.length}명`)), h('div.w-jail', jail.map(x => h('button', { type: 'button', 'data-feel': 'open', tip: '누르면 풀어 주거나 달리 정할 수 있음', onclick: () => { api.openTop('captive', { id: x }).then(() => { if (self.el.isConnected) self.tick(); }); } }, man(x, { w: '4rem', name: false, f: w.s.officers[x].f }), h('span', h('b', nameOf(x)), h('small', R.feel(w, x).text)), mic('go')))), h('p.dim', '1월에 사람을 보내 설득 가능'));
      if (!gate && w.policyOf) body.append(label('자치 지침'), policyChooser(w, id, () => { was = sign(); api.refresh(); }, { all: true }));
      body.append(label('이어진 길'), h('div.w-ways', near.map(n => way(n))));
      const mv = R.canLeave(w, id, 'move'), can = R.canLeave(w, id, 'attack');
      el.append(!can.ok ? h('p.w-no', phrase(can.why || '지금은 출진 불가')) : '', h('div.foot', button('장수 옮기기', () => api.aim({ from: id, only: 'move' }), { off: !mv.ok, feel: 'open', tip: !mv.ok ? mv.why : gate ? '우리 성으로 장수와 병사를 보냄. 지친 장수도 이동 가능. 모두 떠나면 문이 비어 누구나 지나감' : '다른 우리 성으로 장수, 병사, 금을 보냄. 지친 장수도 이동 가능' }), button('출진하기', () => api.aim({ from: id }), { kind: 'main', big: true, han: '戰', feel: 'confirm', off: !can.ok, tip: can.ok ? '지도에서 갈 성을 고름. 어느 성이든 가능' : can.why })));
    } else {
      const ways = R.waysTo(w, id), best = ways[0], loot = who.flatMap(x => (w.s.officers[x].items || []).map(k => [ITEM[k], x])).filter(x => x[0]), tired = R.weary(w, id).length, goal = best?.path.at(-1);
      if (gate && !F) body.append(h('p.dim', '지키는 이 없음. 먼저 닿는 쪽이 차지하고, 뒤에 오는 군대는 관문부터 얻어야 지나감')); else body.append(h('div.w-big', big('men', gate && !v.troops ? '없음' : about(v.troops), town ? '지키는 성 사람' : '어림한 병사', '멀리서 살펴본 수라 조금 다를 수 있음'), big('castle', v.wall >= 66 ? '아주 높음' : v.wall >= 56 ? '높음' : v.wall >= 44 ? '보통' : '낮음', '성벽', '성벽이 높으면 돕는 백성과 성벽 화살이 많음')));
      if (pop) body.append(popBar(pop, { room: false }));
      if (best?.tie && !best.stop) body.append(h('div.w-guard.tie', mic('cup'), h('div', h('p', phrase(best.tie.text)))));
      if (view.lore) body.append(h('div.w-guard.rumor', { tip: TOME_TIP }, mic('scroll'), h('div', h('p', phrase(`${R.dots([view.lore])} 이 성을 얻으면 찾아볼 수 있음`)))));
      if (tired && tired * 2 >= who.length) body.append(h('div.w-guard.good', mic('tired'), h('div', h('p', '지키는 장수들이 지침'))));
      if (!gate || F) body.append(label(gate ? '관문에 보이는 장수' : '성에 보이는 장수', h('span.r.dim', who.length ? `${who.length}명` : '')), who.length ? folk(who, { onclick: book, foe: true }) : h('p.w-empty', town ? '장수 없이 성 사람들이 지킴. 먼저 쳐들어오지 않음' : '지키는 장수가 보이지 않음. 지금 가면 싸우지 않고 얻을 수 있음'));
      const cage = R.jailedMine(w, id); if (cage.length) body.append(label('갇혀 있는 우리 장수'), h('div.w-folk', cage.map(x => h('div.w-person.caged', { style: { '--w': '5.5rem' } }, man(x, { w: '5.5rem', f: w.s.officers[x].f, onclick: book })))), h('p.dim', '이 성을 얻으면 바로 돌아옴'));
      if (loot.length) body.append(label('보물'), h('div.w-loot', loot.slice(0, 5).map(([it, x]) => h('div', { tip: `<b>${it.name}</b> ${it.desc}<br>${R.itemPower(it)}` }, ico('item-' + it.id, '3.2rem', 'item-' + it.kind), h('span', h('b', it.name), h('small', `${nameOf(x)} · ${R.itemPower(it)}`))))));
      // 우리 성에서 오는 길. 가리키면 지도에 그 길이 켜지고, 누르면 그 성에서 출진한다
      if (best) body.append(label('우리 성에서 오는 길'), h('div.w-ways', ways.slice(0, 4).map(r => h('button.w-way.come', { type: 'button', 'data-feel': 'open', disabled: !r.ok, style: { '--fc': FACTIONS[w.s.player].color }, tip: r.ok ? null : r.why, onpointerenter: () => api.light(r), onpointerleave: () => api.light(null), onfocus: () => api.light(r), onclick: () => api.march({ from: r.from, to: r.path.at(-1), past: r.stop ? id : null }) }, flagOf(w.s.player), h('span', h('b', CASTLE[r.from].name), h('small', r.stop ? `${CASTLE[r.stop].name} 먼저` : `장수 ${R.ready(w, r.from).length}명 · 예비병 ${comma(w.s.castles[r.from].troops)}`)), h('span.lands'), h('span.days', `${r.days}일`)))));
      if (best) { const rd = best.roads.at(-1); body.append(label(gate ? '관문 앞의 길' : '성 앞의 길', h('span.r.dim', ROADS[rd].name)), strip(R.roadZones(rd, best.path.at(-2)), { sides: ['우리', '적'] }), h('p.dim', gate && !F ? '적이 막아서면 이 땅에서 싸움' : `적이 막아서면 이 땅에서, ${gate ? '관문' : '성'}에 닿으면 성문부터 싸움`)); } body.append(label('이어진 길'), h('div.w-ways', near.map(n => way(n))));
      const no = !best ? '길이 이어진 우리 성 없음' : !best.ok ? best.why : best.stop ? `${josa(CASTLE[best.stop].name, '을/를')} 먼저 얻어야 길이 열림` : '';
      el.append(no ? h('p.w-no', phrase(no)) : '', h('div.foot.one', best ? button(best.stop ? `${CASTLE[goal].name}부터 치러 가기` : `${CASTLE[best.from].name}에서 출진하기`, () => api.march({ from: best.from, to: goal, past: best.stop ? id : null }), { kind: 'main', big: true, han: '戰', feel: 'confirm', off: !best.ok, tip: best.ok ? `${CASTLE[best.from].name}에서 ${best.days}일` : best.why }) : button('출진하기', null, { big: true, off: true, tip: no })));
    }
  }
  // 사람이 많으면 조금 작게 여섯 줄로
  function folk(ids, o) { const many = ids.length > 10; return h('div.w-folk' + (many ? '.many' : ''), ids.map(x => person(w, x, { ...o, ...(many ? { w: '4.5rem' } : {}), ...(o.led ? { men: o.led[x] || 0 } : {}) }))); }
  function big(g, v, sub, t) { return h('div', { tip: t }, mic(g), h('div', h('b', v), h('small', sub))); }
  function gauge(g, k, v, c, t) { return h('div.w-gauge', { tip: t }, ico(g, '2.1rem'), h('div', h('p', h('span', k), h('b', String(Math.round(v))), h('small', '/100')), bar(v / 100, c, { h: '.5rem' }))); }
  function way(n) { const f = w.s.castles[n.id].f, z = ROADS[n.road].zones.map(x => x.split(':')[0]).filter((x, i, a) => x !== 'plain' && a.indexOf(x) === i); return h('button.w-way', { type: 'button', 'data-feel': 'open', style: { '--fc': lookOf(f).color }, onclick: () => api.pick(n.id) }, flagOf(f), h('span', h('b', CASTLE[n.id].name), h('small', R.whose(w, n.id))), h('span.lands', z.map(x => h('i', { tip: `<b>${TERRAIN[x].name}</b> ${TERRAIN[x].desc}`, style: { backgroundImage: `url("${ASSETS}icons/terrain-${x}.webp")` } }))), h('span.days', `${n.days}일`)); }

  function army() {
    const a = w.s.armies.find(x => x.id === armyId); if (!a) return; const lead = R.headOf(w, a), mine = a.f === w.s.player, F = FACTIONS[a.f], goal = R.goalOf(a), path = R.pathOf(a), via = path.slice(1, -1), name = x => CASTLE[x].name, aim = !mine && a.kind === 'attack' && !a.meet && w.s.castles[goal].f === w.s.player, z = a.road >= 0 ? R.roadZones(a.road, a.from) : null, bar_ = R.blocksUs(w, a), mt = mine || aim || bar_ ? R.meetOf(w, a) : null, hits = mine && a.kind !== 'retreat' && !a.meet && !a.prey && w.s.castles[goal].f !== w.s.player, prey = R.preyOf(w, a), H = !mine && a.kind === 'retreat' ? R.huntersOf(w, a.id) : [], hunt = H[0]?.meet ? H[0] : null, grab = R.grabOf(w, a);   // grab: 쫓는 적을 따라잡는 날   bar_: 성을 치러 오는 것이 아니라 우리 길만 막으러 나온 부대
    el.append(top(a.f, mine ? '우리 군대' : F.name, a.kind === 'attack' || a.meet ? `${nameOf(lead)}의 군대` : R.partyName(w, a), '', h('div.lead', man(lead, { w: '7rem', name: false, f: a.f })), '.host'));
    // 마지막으로 지나온 성에서 목적지까지 얼마나 왔는지
    const legs = R.routeOf(w, a).legs, whole = Math.max(1, grab ? grab - a.day0 : a.day1 - a.day0 + legs.slice(1).reduce((n, x) => n + x, 0)), gone = () => Math.max(.03, Math.min(1, (w.s.day - a.day0) / whole)), trip = h('div', { style: { '--v': gone() } }, h('i'), h('em', flagOf(a.f))); days.push(() => trip.style.setProperty('--v', gone()));
    const end = R.dayEnd(a), body = h('div.body.scroll', h('p.desc', a.kind === 'retreat' ? `${josa(name(goal), '으로/로')} 물러나는 중` : prey ? `물러나는 ${nameOf(prey.officers[0])}의 군대를 쫓는 중` : bar_ ? '우리 길을 막으러 나옴. 싸움이 끝나면 돌아감' : mine && a.meet ? '오는 적을 길에서 막으러 나감. 싸움이 끝나면 돌아옴' : a.kind === 'block' ? '길을 막으러 나옴. 싸움이 끝나면 돌아감' : `${josa(name(goal), '으로/로')} ${hits ? '치러 가는 중' : aim ? '쳐들어오는 중' : '가는 중'}${via.length ? `. ${josa(via.map(name).join(', '), '을/를')} 지남` : ''}`), lordly(a.f),
      h('div.w-big', big('men', mine ? men(a.troops) : about(a.troops), mine ? '함께 가는 병사' : '어림한 병사', mine ? '장수마다 이끄는 병사는 얼굴 아래에' : '멀리서 살펴본 수라 조금 다를 수 있음'), mt ? big('swords', day(mt.day), `${josa(nameOf(mt.foe.officers[0]), '과/와')} 마주침`, dateText(mt.day, w.s.day)) : grab ? big('swords', day(grab), mine ? '따라잡음' : '우리 군대가 따라잡힘', dateText(grab, w.s.day)) : prey ? big('boot', '뒤쫓는 중', '우리 군대를 쫓음') : big('boot', day(end), a.kind === 'retreat' ? (mine ? '돌아옴' : '돌아감') : hits ? `도착해 ${R.attackOf(w, goal)}` : aim ? '도착해 공격' : '도착', dateText(end, w.s.day))),
      h('div.w-trip', { style: { '--fc': F.color } }, h('span', name(path[0])), trip, h('span', prey ? nameOf(prey.officers[0]) : name(goal))), h('div.mr-bar', label('함께 가는 장수', h('span.r.dim', `${a.officers.length}명`)), mine ? points(a.officers) : null), folk([lead, ...a.officers.filter(x => x !== lead)], { onclick: book, foe: !mine, road: true, led: mine ? a.men || {} : null, arts: mine ? api.ctx : null }));
    if (a.gold) body.append(h('p.dim', `함께 옮기는 금 ${gold(a.gold)}`));
    if (z && bar_) body.append(label('싸우게 될 땅', h('span.r.dim', ROADS[a.road].name)), strip(z, { sides: ['적', '우리'] }), h('p.dim', '이대로 나아가면 이 땅에서 만나 싸움'));
    if (z && a.kind === 'attack') body.append(label('지금 지나는 길', h('span.r.dim', ROADS[a.road].name)), strip(z, { sides: mine ? ['우리', '적'] : aim ? ['적', '우리'] : null }), h('p.dim', mine ? '길에서 적과 마주치면 이 땅에서 싸움' : aim && a.to === goal ? '마중 나가면 이 땅에서, 성에서 기다리면 성문 앞에서 싸움' : '이 땅을 지나는 중')); el.append(body);
    // 돌아설 때 걸리는 날은 이 길에서 지금까지 걸은 날과 같다. 등 뒤의 성을 빼앗겼으면 가까운 우리 성으로 간다
    const turnText = a => { const n = Math.max(0, Math.min(a.day1, w.s.day) - a.day0); return w.s.castles[a.from].f !== a.f ? `${josa(name(a.from), '을/를')} 빼앗겨 가까운 우리 성으로 감.` : `${josa(name(a.from), '으로/로')} 되돌아감. ${n ? `${n}일 걸림.` : '아직 하루도 안 걸은 곳이라 바로 닿음.'}`; };
    if (mine) el.append(h('div.foot', button('되돌아오기', async () => { if (!await api.ask({ title: `${nameOf(lead)}의 군대를 되돌림`, text: turnText(a), yes: '되돌리기', no: '그대로 가기' })) return; const r = w.recall(a.id); if (r.ok) { api.toast(`${nameOf(lead)}의 군대, ${josa(name(r.to || R.goalOf(a)), '으로/로')} 되돌아감`); api.refresh(); api.close(); } else feel.deny(el.querySelector('.foot .btn'), r.why); }, { feel: 'confirm', off: a.kind === 'retreat', tip: a.kind === 'retreat' ? '이미 돌아오는 길' : turnText(a) }), button('목적지 바꾸기', () => api.aim({ army: a.id }), { kind: 'main', big: true, feel: 'confirm', tip: '지도에서 새로 갈 성을 고름. 성을 바로 오른쪽 클릭해도 됨' })));
    else if (aim) { const here = a.to === goal, can = here ? w.canMarch(goal, a.from) : null, n = R.here(w, goal).length, no = !here ? `아직 먼 길. ${josa(name(a.to), '을/를')} 지나면 마중 가능` : !n ? '성에 장수 없음' : can.ok ? '' : can.why || '지금은 출진 불가'; el.append(no ? h('p.w-no', phrase(no)) : '', h('div.foot', button(`${name(goal)} 보기`, () => api.pick(goal), { feel: 'open' }), button('마중 나가 싸우기', () => api.march({ from: goal, to: a.from, meet: a.id }), { kind: 'main', big: true, feel: 'confirm', off: !!no, tip: no || '길에서 만나 싸우고, 싸움이 끝나면 성으로 돌아옴' }))); }
    else if (bar_ && mt) el.append(h('div.foot', button('닫기', () => api.close(), { feel: 'cancel' }), button('우리 군대 보기', () => api.pickArmy(mt.foe.id), { kind: 'main', feel: 'open' })));
    else if (H.length) el.append(h('p.w-no' + (hunt?.ok ? '.good' : ''), phrase(!hunt ? '따라잡지 못함' : hunt.ok ? `${CASTLE[hunt.from].name}에서 나서면 ${hunt.days}일 뒤 따라잡음` : hunt.why)), h('div.foot', button('닫기', () => api.close(), { feel: 'cancel' }), button('쫓아가 치기', () => api.march({ from: hunt.from, prey: a.id }), { kind: 'main', big: true, feel: 'confirm', off: !hunt?.ok, tip: hunt ? '길에서 따라잡아 싸우고, 싸움이 끝나면 성으로 돌아옴' : '물러나는 군대가 먼저 성에 닿음' })));
    else el.append(h('div.foot.one', button('닫기', () => api.close(), { feel: 'cancel' })));
  }
}
