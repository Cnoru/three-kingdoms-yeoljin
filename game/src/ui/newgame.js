// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 새 천하. 세 군주의 큰 초상 가운데 하나를 고르면 그 카드가 넓어지며 떠오르고, 깃발이 펼쳐지고, 소개와 작은 지도가 나온다. 아래에서 난이도를 정하고 붉은 단추로 시작한다.
//   맨 위에서 시작하는 해를 고른다(data/world.js의 STARTS). 해마다 군주와 성이 달라 카드를 새로 놓는다.
//   done({map, lord, difficulty, seats:[{name}, {name, off:true}]}) 또는 done(null). 혼자 하는 게임이라 둘째 자리는 언제나 비워 둔다.
//   params.lord: 먼저 골라 둘 군주. 고를 수 없는 세력(FACTIONS에 play가 없는 곳)은 지도와 소개에만 나온다.
import { h, han, flag, head, josa, button, feel } from './kit.js';
import { screen, top, tale, sentences, pic, painting, choice, once, places, byForce, castlesOf, lordName, have, calm, warmAll, LINES } from './menuparts.js';
import { OFFICER, TROOP } from '../data/officers.js';
import { FACTIONS, CASTLE, START_YEAR, STARTS, WORLD, useWorld } from '../data/world.js';
import { reach } from '../world/map.js';
import { flatMap, warmFlat } from './worldflat.js';
import { years, startOf, sidesSay } from './starts.js';
import { ASSETS } from '../root.js';

// 고를 수 있는 군주와 나머지. 해를 고를 때마다 다시 채운다
let LORDS = [], OTHERS = []; const deal = map => { useWorld(map); LORDS = startOf(map).lords; OTHERS = Object.keys(FACTIONS).filter(f => !LORDS.includes(f)); };
const HARD = [['쉬움', '易', '적이 가끔만 쳐들어옴. 칠 곳과 나설 장수를 추천해 줌'], ['보통', '常', '적이 틈을 보면 쳐들어옴. 추천 없이 스스로 정함'], ['어려움', '難', '적이 작은 틈도 놓치지 않고, 싸울 때도 더 세고 영리함']];

// 작은 천하 지도(worldflat.js). f의 땅만 환하게, names면 모든 성에 이름. 도움말도 이것을 부른다.
export const miniMap = (f, { names = false } = {}) => flatMap({ f, names });
export const warm = () => (WORLD === STARTS[0].map ? warmFlat([...STARTS[0].lords, null]) : null);      // main.js가 처음 화면을 띄운 뒤 한가할 때 부른다

export function open(host, ctx, params = {}) {
  const done = once(v => params.done?.(v)), cards = {}; let map = STARTS[0].map, lord = params.lord || null, hard = ctx.seat?.()?.difficulty ?? 1, opening = null;
  const key = e => {
    if (opening) { if (e.code !== 'Space') return false; if (!e.repeat) opening.step(); return true; }
    if (!Object.values(cards).includes(document.activeElement)) return false;                                         // 카드에 서 있을 때는 좌우로 군주를 옮기고, Enter로 바로 시작한다
    if (/^(Enter|NumpadEnter)$/.test(e.code)) { if (!e.repeat) go.click(); return true; } if (!/^Arrow(Left|Right)$/.test(e.code)) return false;
    const f = LORDS[(LORDS.indexOf(lord) + (e.code === 'ArrowRight' ? 1 : LORDS.length - 1)) % LORDS.length]; choose(f); cards[f].focus({ preventScroll: true }); feel.hit(null, 'pick'); return true;
  };
  const s = screen(host, 'newgame', { label: '새 천하', back: () => (opening ? unstory() : done(null)), key });

  // 군주 카드. 고르지 않은 카드에는 어두운 초상과 이름만 보인다
  function card(f) {
    const F = FACTIONS[f], L = OFFICER[F.lord], n = castlesOf(f).length, men = byForce(f).filter(o => o.id !== F.lord).sort((a, b) => !!b.famous - !!a.famous || b.str + b.lead + b.int - a.str - a.lead - a.int), art = h('div.art'); have(`${ASSETS}portraits/${F.lord}.webp`).then(im => { if (im) art.style.backgroundImage = `url("${im.src}")`; });
    const fact = (k, v) => h('div', h('span', k), h('b', v)), many = OTHERS.length > 6, way = reach(L.at), far = k => way.findIndex(x => CASTLE[x.id].f === k);      // 군주가 많으면 가까운 차례로 깃발과 이름만 적고, 어떤 군주인지는 말풍선으로
    const near = (many ? [...OTHERS].sort((a, b) => far(a) - far(b)) : OTHERS).map(k => h('p', { tip: many ? `<b>${FACTIONS[k].name}</b><br>${FACTIONS[k].desc}` : null }, flag(k, { w: '1.5rem' }), h('b', lordName(k)), many ? null : h('span', FACTIONS[k].desc)));
    return h('div.m-lord.pick', { role: 'radio', tabIndex: -1, 'data-f': f, 'data-fx': 'none', 'aria-label': `${L.name}. ${F.desc}`, style: { '--fc': F.color, '--fd': F.dark }, onclick: () => choose(f) }, h('div.in',
      art, h('div.dusk'), h('div.cloth', { 'aria-hidden': 'true' }, h('i', han(F.flag))),
      h('div.nm', { 'aria-hidden': 'true' }, h('b', L.name), h('span', `${F.name} · ${places(n)}`)),
      h('div.men', h('span', '함께하는 장수'), h('div.row', men.slice(0, 6).map(o => pic(o.id, { w: '4.7rem', tip: `<b>${o.name}</b> ${o.zi}<br>${LINES.NICK?.[o.id] ? LINES.NICK[o.id] + ' · ' : ''}${TROOP[o.troop].short}` })))),
      h('div.side', h('p.when', `${START_YEAR}년 1월, ${CASTLE[L.at]?.name || ''}`), h('div.who', h('h2', L.name), h('span', `자 ${L.zi}`)), h('p.motto', F.motto), h('p.desc', F.desc),
        h('div.facts', fact('다스리는 성', `${n}곳`), fact('따르는 장수', `${byForce(f).length}명`), fact('이 군주로 하면', F.level)), h('div.near' + (many ? '.many' : ''), head('함께 겨루는 다른 세력', many ? '가까운 차례' : null), near), miniMap(f))));
  }
  const wall = h('div.m-lords', { role: 'radiogroup', 'aria-label': '군주' });
  // 고른 해의 군주로 카드를 새로 놓는다. 그해에도 있는 군주는 그대로 골라 두고, 없으면 같은 자리의 군주를 고른다
  function deck(m) { const was = lord, i = Math.max(0, LORDS.indexOf(was)); deal(map = m); for (const k of Object.keys(cards)) delete cards[k]; lord = null; wall.replaceChildren(...LORDS.map(f => cards[f] = card(f))); choose(LORDS.includes(was) ? was : LORDS[Math.min(i, LORDS.length - 1)]); }
  function choose(f) {
    if (lord === f) return; const was = lord && !calm() ? LORDS.map(k => cards[k].getBoundingClientRect().left) : null; lord = f;
    for (const k of LORDS) { const on = k === f, c = cards[k]; c.classList.toggle('on', on); c.setAttribute('aria-checked', on); c.tabIndex = on ? 0 : -1; }
    go.firstChild.textContent = `${josa(lordName(f), '으로/로')} 시작하기`;
    // 새 자리로 미끄러져 와서 착 붙는 순간에 번쩍인다. 누를 때의 번쩍임은 옛 자리에 남으므로(data-fx) 여기서 그린다
    if (was) { const to = LORDS.map(k => cards[k].getBoundingClientRect()), r = to[LORDS.indexOf(f)]; LORDS.forEach((k, i) => { const dx = was[i] - to[i].left; if (Math.abs(dx) > 1) cards[k].animate({ transform: [`translateX(${dx}px)`, `translateX(${-dx * .012}px)`, 'none'], offset: [0, .72, 1] }, { duration: 280, easing: 'cubic-bezier(.3, .7, .3, 1)' }); }); s.after(150, () => lord === f && feel.hit(null, 'pick', { sound: false, rect: { x: r.left, y: r.top, w: r.width, h: r.height } })); }
  }

  // 난이도와 시작
  const go = button(h('span'), () => start(), { kind: 'main', big: true, key: 'Enter', feel: 'grand' }); go.dataset.main = '';
  const level = choice(HARD.map(([t, c, d], v) => ({ v, t, d, icon: han(c) })), hard, v => { hard = v; }, { card: true, label: '난이도', cls: 'hard' });
  const bar = h('div.m-foot', h('section', head('난이도', '설정에서 언제든 바꿀 수 있음'), level), h('div.go', go));
  const bg = painting('title/key', 'far'), line = top('새 천하', '新天下', { back: () => done(null), label: '처음 화면으로', sub: '함께 천하를 다툴 군주 고르기', right: years(map, m => { deck(m); feel.turn(wall, m === STARTS[0].map ? -1 : 1); }, { card: true }) || h('p.sub', `${sidesSay(STARTS[0].sides)}이 성 ${STARTS[0].castles}곳을 두고 겨룸`) }), page = on => { line.inert = wall.inert = bar.inert = !on; };
  s.el.append(bg, line, wall, bar);

  function unstory() { opening.el.remove(); opening = null; page(true); go.focus({ preventScroll: true }); }
  function start() {
    const v = { map, lord, difficulty: hard, seats: [{ name: '나' }, { name: '나', off: true }] }, text = sentences(LINES.STORY?.opening?.[lord]).filter(x => !/^\d+년 \d+월(이에요|이다)?\.$/.test(x.trim())); if (!text.length) return done(v);      // 날짜는 제목 위에 따로 적는다
    page(false); opening = tale(s, { file: 'events/council', title: `${lordName(lord)}의 천하`, when: `${START_YEAR}년 1월`, text, label: '첫해 시작하기', next: () => done(v) }); s.el.append(opening.el); opening.focus();
  }
  deck(map); cards[lord].focus({ preventScroll: true }); warmAll();
  return { el: s.el, close: s.close };
}
