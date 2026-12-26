// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 천하 지도의 위쪽 옻칠 띠: 우리 군주, 금과 병사와 성, 둥근 시계와 빠르기, 찍을 무장기 포인트(있을 때만), 천하의 판도, 매단 목패. 그 아래 오른쪽의 세력 표.
//   const b = mapBar({ w, openTop, onSpeed(0~3 | null), onHome(), onRealm(), onLord(세력 | null), onSeek(세력) })   onHome 군주가 있는 곳으로, onRealm 우리 땅을 한눈에, onLord 세력 표에서 가리킨 세력, onSeek 누른 세력   b.els 지도에 붙일 것들   b.refresh(합계)   b.speed(0~3)
import { h, flag, josa } from './kit.js';
import { mic } from './mapicons.js';
import { artsBadge, spendersOf } from './arts.js';
import { booksBadge, waitingOf } from './bookparts.js';
import { envoyTag, stateChip } from './realmparts.js';
import { man, nameOf, men, gold, seasonOf, FACTIONS, CASTLES, CASTLE } from './worldparts.js';
import { towns } from './worldread.js';

const SPEEDS = [['pause', '멈춤', ''], ['play', '보통', '1'], ['fast', '빠르게', '2'], ['faster', '아주 빠르게', '3']], SEASON = ['봄', '여름', '가을', '겨울'], NS = 'http://www.w3.org/2000/svg';
const TAGS = [['book', '장수첩', '우리 장수와 적장 모두 보기', {}], ['news', '소식', '그동안 천하에서 있었던 일', {}], ['help', '도움말', '게임 방법 짧게 읽기', {}], ['settings', '설정', '소리, 화면, 조작 바꾸기', {}], ['saves', '저장', '지금까지 한 것을 저장하거나 불러오기', { mode: 'save' }], ['home', '처음 화면', '저장하고 처음 화면으로 나가기', {}]];
export const holdsOf = s => { const n = {}; for (const c of towns()) { const f = s.castles[c.id].f; if (f) n[f] = (n[f] || 0) + 1; } return n; };

let folded = false;                              // 세력 표를 접었는지
export function mapBar({ w, openTop, onSpeed, onHome, onRealm, onLord, onSeek }) {
  const me = w.s.player, F = FACTIONS[me], b = () => h('b'), day = b(), when = b(), left = h('span'), rGold = b(), rMen = b(), rCas = b(), who = h('button.wm-at', { type: 'button', 'data-feel': 'go', tip: '누르면 그곳을 보여 줌', onclick: () => onHome?.() }, h('span'), mic('go')), far = b(), share = h('div.wm-share', { role: 'img' }), pts = h('div.wm-pts'), sky = SEASON.map(() => h('i'));
  const lord = h('button.w-lord', { type: 'button', 'aria-label': '우리 군주', 'data-feel': 'open', tip: () => `<b>${F.name}</b> ${F.motto}`, onclick: () => openTop('book', { id: F.lord }) }, man(F.lord, { w: '6.5rem', f: me, name: false }), flag(me, { w: '2.3rem' }));
  const spd = SPEEDS.map(([g, name, key], i) => h('button', { type: 'button', 'aria-pressed': 'false', 'aria-label': name, 'data-feel': 'toggle', 'data-mark': 'none', tip: i ? `<b>${name}</b> 하루하루가 ${['', '천천히', '빠르게', '아주 빠르게'][i]} 흐름` : '<b>멈춤</b> 시간을 멈춤. 멈춘 동안에도 명령 가능', onclick: () => onSpeed(i) }, mic(g), key ? h('kbd', key) : null));
  const arc = document.createElementNS(NS, 'svg'); arc.setAttribute('viewBox', '0 0 100 100'); arc.setAttribute('class', 'wm-arc'); arc.innerHTML = '<circle cx="50" cy="50" r="42.4" pathLength="360" stroke-dasharray="0 360"/>'; const ring = arc.firstChild;
  const stat = (icon, val, sub, tip, go) => h(go ? 'button.wm-stat' : 'div.wm-stat', go ? { tip, type: 'button', 'data-feel': 'go', onclick: () => go() } : { tip }, mic(icon), h('div', val, h('small', sub, go ? mic('go') : null)));
  const top = h('div.w-top', lord,
    h('div.wm-side.l', h('div.wm-who', h('b', nameOf(F.lord)), who), h('div.w-res', stat('gold', rGold, '금', '모든 성의 금을 더한 값. 1월에 농사가 잘된 만큼 들어옴'), stat('men', rMen, '병사', '모든 성과 길 위의 병사를 더한 수. 달마다 조금씩 늘어남'), stat('castle', rCas, '우리 성', `우리가 가진 성. ${towns().length}곳을 모두 차지하면 천하통일<br>누르면 우리 땅을 한눈에 보여 줌`, () => onRealm?.()))),
    h('div.w-speed', { role: 'group', 'aria-label': '시간의 빠르기' }, spd), h('div.w-date', h('div.wm-sky', sky), h('div.wm-rim'), arc, day), h('div.wm-side.r', pts, h('div.wm-realm', h('p', far), share)),
    h('div.wm-tags', { role: 'group', 'aria-label': '메뉴' }, TAGS.map(([to, name, tip, p]) => h('button.wm-tag' + (name.length > 3 ? '.long' : ''), { type: 'button', 'aria-label': name, 'data-feel': 'open', tip, onclick: () => openTop(to, { ...p }) }, h('span', name)))));
  const envoy = envoyTag(w, openTop); if (envoy) top.querySelector('.wm-tag')?.after(envoy.el);      // 장수첩 옆의 '외교'
  const plate = h('div.wm-when', when, left), hold = h('button.wm-hold', { type: 'button', 'data-feel': 'toggle', 'aria-label': '시간 멈춤. 누르면 다시 흐름', onclick: () => onSpeed(null) }, mic('pause'), '시간 멈춤', h('span.key', '스페이스'));
  // 세력 표: 군주마다 깃발과 이름과 성의 수. 가리키면 그 땅만 밝아지고, 누르면 그 땅을 한눈에 보여 준다
  const rows = h('div.wm-lords'), fold = h('button', { type: 'button', 'data-feel': 'toggle', 'aria-expanded': String(!folded), onclick: () => { folded = !folded; onLord?.(null); legend.classList.toggle('shut', folded); fold.setAttribute('aria-expanded', String(!folded)); } }, '천하 세력', mic('down')), legend = h('div.wm-legend' + (folded ? '.shut' : ''), { role: 'group', 'aria-label': '천하 세력' }, fold, rows);
  const lordRow = (f, n) => h('button.wm-lord' + (f === me ? '.me' : ''), { type: 'button', 'data-f': f, 'data-feel': 'go', 'aria-label': `${nameOf(FACTIONS[f].lord)}, 성 ${n}곳${ties[f] ? ', ' + ties[f].state.text : ''}`, style: { '--fc': FACTIONS[f].color }, onpointerenter: () => onLord?.(f), onpointerleave: () => onLord?.(null), onfocus: e => { if (e.target.matches(':focus-visible')) onLord?.(f); }, onblur: () => onLord?.(null), onclick: () => onSeek?.(f) }, flag(f, { w: '1.7rem' }), h('span', nameOf(FACTIONS[f].lord), ties[f] && ties[f].state.k !== 'calm' ? stateChip(ties[f], { icon: true }) : null), h('b', String(n)), h('small', '곳'));      // 싸우는 군주에게는 칼, 손잡은 군주에게는 고리
  // 값이 바뀌면 잠깐 밝아진다
  const put = (e, t) => { if (e.textContent === t) return; const was = e.textContent; e.textContent = t; if (was) e.animate?.([{ color: '#fff' }, {}], { duration: 700, easing: 'ease-out' }); };
  let season = null, own = '', spare = '0', ties = {}, tieDay = null; for (const x of sky) x.animate?.({ opacity: [.04, .04] }, { duration: 260 });      // 철이 바뀌며 그림이 겹치는 것을 미리 한 번 그려 둔다. 처음 바뀌는 날 멈칫하지 않게
  return {
    els: [top, plate, hold, legend], top, envoys: f => envoy?.open(f),
    speed(n) { spd.forEach((x, i) => { x.classList.toggle('on', i === n); x.setAttribute('aria-pressed', String(i === n)); }); },
    refresh(tot) {
      envoy?.see();
      // 찍을 포인트 N명과 새 비법서 N: 누르면 그 화면이 열린다. 달라질 때만 새로 만든다(가리키거나 누르는 동안 바뀌지 않게)
      const L = spendersOf(w), q = waitingOf(w), now = L.length || q.books || q.scrolls ? [L.length, L[0], q.books, q.scrolls].join(' ') : '0'; if (now !== spare) { spare = now; const c = { world: w, open: openTop }; pts.replaceChildren(...[artsBadge(c), booksBadge(c)].filter(Boolean)); }
      const s = w.s, sn = seasonOf(s.month), d = s.day % 360; day.textContent = `${s.month}월 ${s.date}일`; when.textContent = `${s.year}년 ${sn}`; left.textContent = `새해까지 ${360 - d}일`; ring.setAttribute('stroke-dasharray', `${d} ${360 - d}`); ring.style.opacity = d ? 1 : 0;
      if (season !== sn) { season = sn; sky.forEach((x, i) => x.classList.toggle('on', SEASON[i] === sn)); } put(rGold, gold(tot.gold)); put(rMen, men(tot.men)); put(rCas, `${tot.castles}곳`);
      const at = Object.keys(s.castles).find(c => s.castles[c].officers.includes(F.lord)); const where = at ? `${CASTLE[at].name}에 있음` : ({ march: '군대를 이끄는 중', captive: '적에게 붙잡힘' })[s.officers[F.lord]?.state] || F.name; if (who.firstChild.textContent !== where) who.firstChild.textContent = where;
      // 군주들과의 사이는 닷새에 한 번만 읽는다(같은 날에 또 불리면 무엇을 시킨 뒤이므로 바로). 성의 수가 같은 군주는 맞닿은 쪽을 위에 둔다
      if (w.lords && (tieDay === null || s.day === tieDay || s.day % 5 === 0)) ties = Object.fromEntries(w.lords().filter(l => !l.us).map(l => [l.f, l])); tieDay = s.day;
      const n = holdsOf(s), list = Object.keys(n).sort((x, y) => (y === me) - (x === me) || n[y] - n[x] || !!ties[y]?.near - !!ties[x]?.near), k = list.map(f => f + n[f] + (ties[f]?.state.text || '')).join(); if (k === own) return; const was = own; own = k; const all = towns().length, rest = all - (n[me] || 0), free = all - list.reduce((a, f) => a + n[f], 0); legend.classList.toggle('many', list.length > 10);
      far.parentNode.replaceChildren(...(rest ? ['천하통일까지 ', far] : [far])); far.textContent = rest ? `${rest}곳` : '천하통일!';
      share.setAttribute('aria-label', '천하의 판도: ' + list.map(f => `${FACTIONS[f].name} ${n[f]}곳`).join(', ') + (free ? `, 주인 없는 성 ${free}곳` : '')); share.replaceChildren(...list.map(f => h('i' + (f === me ? '.me' : ''), { style: { '--n': n[f], '--fc': FACTIONS[f].color }, tip: `<b>${FACTIONS[f].name}</b> 성 ${n[f]}곳` })), ...(free ? [h('i.none', { style: { '--n': free, '--fc': '#4b443a' }, tip: `<b>주인 없는 성</b> ${free}곳` })] : []));
      // 성의 수가 달라진 줄은 잠깐 밝아진다. 가리키고 있던 줄이 새로 그려지면 pointerleave가 오지 않으므로 먼저 끈다
      const old = Object.fromEntries([...rows.children].map(e => [e.dataset.f, e.querySelector('b').textContent])); onLord?.(null); rows.replaceChildren(...list.map(f => lordRow(f, n[f]))); if (was) for (const e of rows.children) if (old[e.dataset.f] !== e.querySelector('b').textContent) e.animate?.([{ background: 'rgba(255, 232, 170, .75)' }, {}], { duration: 1600, easing: 'ease-out' });
    },
  };
}
