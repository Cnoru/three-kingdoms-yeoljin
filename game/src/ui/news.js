// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 천하 소식: 그동안 있었던 일을 새 것부터 적은 연대기. 우리 일만 골라 볼 수도 있다. 우리와 맞닿지 않은 먼 곳의 일은 해마다 접어 둔다.
// params {}. done()
import { h, button, win, seal, hideTip, phrase, hush, feel } from './kit.js';
import { mic, newsIcon } from './mapicons.js';
import { shell, scope, isTop, typing, calm, man, below, cnt, seasonOf, OFFICER } from './worldparts.js';
import * as R from './worldread.js';

const BAD = new Set(['jailed', 'turned', 'killed', 'leave', 'warn', 'lost']), GOOD = new Set(['castle', 'recruit', 'freed', 'favor', 'gift', 'join', 'level', 'won', 'search', 'persuade', 'grown']);
let last = 'all', seen = null; const open_ = new Set();   // 마지막에 보던 쪽, 지난번에 읽은 곳, 펼쳐 둔 먼 소식을 기억한다

export function open(host, ctx, params = {}) {
  const sc = scope(), s = ctx.world.s, me = s.player; let tab = last, over = false; hush();
  const list = h('div.n-list.scroll', { tabIndex: -1 }), rail = h('nav.n-rail.scroll', { 'aria-label': '해' }), tabs = h('div.tabs', { role: 'tablist' }), close = () => { if (over) return; over = true; hideTip(); el.classList.remove('in'); sc.later(() => params.done?.(), calm() ? 0 : 160); };
  const ours = n => !n.far && n.kind !== 'war' && n.kind !== 'rumor' && !(n.kind === 'fall' && !n.big), key = n => n.day * 1000 + (n._i || 0);
  const items = () => { const l = s.news.map((n, i) => ({ n, i })).filter(x => x.n.text && (tab === 'all' || ours(x.n))); return l.sort((a, b) => b.n.day - a.n.day || b.i - a.i).map(x => x.n); };
  const was = seen?.world === ctx.world ? seen.day : null, top = s.news.reduce((d, n) => Math.max(d, n.day), -1), fresh = n => was != null && n.day > was; seen = { world: ctx.world, day: top };
  function row(n) {
    const who = (n.who || []).filter(id => OFFICER[id] && s.officers[id]?.state !== 'hidden').slice(0, 3), foe = n.kind === 'war' || n.kind === 'rumor' || n.far;
    return h('div.n-row' + (n.big && !foe ? '.big' : '') + (BAD.has(n.kind) ? '.bad' : '') + (foe ? '.other' : ''), h('span.d', `${n.month}월 ${n.date}일`), h('span.g', n.kind === 'mark' ? seal(/원한|설욕|벼[르름]/.test(n.text) ? 'grudge' : 'favor') : newsIcon(n)), h('span.fs', who.map(id => man(id, { w: '2.5rem', name: false, f: s.officers[id]?.f, tip: () => R.personTip(ctx.world, id) }))), h('p', phrase(n.text)), fresh(n) && !n.far ? h('em', '새 소식') : null);
  }
  // 먼 곳의 일: 누르면 그 자리에서 펼친다
  function afar(y, l) {
    const box = h('div.n-far'), b = h('button.n-more', { type: 'button', 'data-feel': 'toggle', onclick: () => { open_.has(y) ? open_.delete(y) : open_.add(y); draw(); } }), draw = () => { const on = open_.has(y); b.setAttribute('aria-expanded', on); b.classList.toggle('open', on); b.replaceChildren(mic('down'), h('span', on ? '먼 곳의 소식 접기' : `먼 곳의 소식 ${cnt(l.length, '가지')} 더 보기`)); box.replaceChildren(...(on ? l.map(row) : [])); sc.later(() => below(sc, list), 0); }; draw(); return [b, box];
  }
  function render() {
    const l = items(), years = [...new Set(l.map(n => n.year))]; tabs.replaceChildren(...[['all', '천하의 모든 일'], ['ours', '우리 일만']].map(([k, t]) => h('button.tab' + (k === tab ? '.on' : ''), { type: 'button', role: 'tab', 'aria-selected': String(k === tab), onclick: () => go(k) }, t)));
    list.replaceChildren(...(l.length ? years.map(y => { const its = l.filter(n => n.year === y), near = its.filter(n => !n.far), far = its.filter(n => n.far); return h('section', { 'data-y': y }, h('h3', h('b', `${y}년`), h('span', `${cnt(its.length, '가지')} 일`), h('u')), near.map(row), !near.length && far.length ? h('p.w-empty', '우리 가까이에서는 조용했던 해') : null, far.length ? afar(y, far) : null); }) : [h('p.w-empty', tab === 'ours' ? '아직 우리에게 일어난 일 없음. 성을 치거나 1월에 일을 맡기면 여기에 적힘' : '아직 전할 만한 소식 없음')]));
    rail.replaceChildren(...years.map(y => h('button', { type: 'button', 'data-y': y, 'data-feel': 'tab', 'data-mark': 'none', onclick: () => list.querySelector(`section[data-y="${y}"]`)?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' }) }, h('b', String(y)), h('small', '년')))); list.scrollTop = 0; mark(); below(sc, list);
  }
  function go(k) { if (k === tab) return; const d = k === 'ours' ? 1 : -1; tab = last = k; render(); feel.turn(list, d); tabs.querySelector('.on')?.focus({ preventScroll: true }); }
  const mark = () => { let y = null; for (const e of list.querySelectorAll('section')) if (e.offsetTop - list.offsetTop <= list.scrollTop + 24) y = e.dataset.y; for (const b of rail.children) { const on = b.dataset.y === y; b.classList.toggle('on', on); if (on && b.offsetTop + b.offsetHeight > rail.scrollTop + rail.clientHeight || on && b.offsetTop < rail.scrollTop) rail.scrollTop = b.offsetTop - rail.clientHeight / 2; } };
  const box = win('천하 소식', { han: '天下', cls: 'n-win', veil: false, onclose: close }, h('header', h('p', `지금은 ${s.year}년 ${s.month}월 ${s.date}일, ${seasonOf(s.month)}`), tabs), rail, list, h('footer', button('지도로 돌아가기', close, { key: 'Escape', feel: 'cancel' })));
  const el = shell(host, 'w-news', box);
  sc.on(list, 'scroll', mark, { passive: true }); sc.on(el, 'pointerdown', e => { if (e.target === el) { feel.say('ui-close'); close(); } });
  sc.on(window, 'keydown', e => { if (over || !isTop(el) || typing() || e.ctrlKey || e.altKey || e.metaKey) return; const v = { ArrowDown: 90, ArrowUp: -90, PageDown: list.clientHeight * .85, PageUp: -list.clientHeight * .85, Home: -1e6, End: 1e6 }[e.code];
    if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); feel.say('ui-close'); close(); } else if (v) { e.preventDefault(); list.scrollBy({ top: v, behavior: calm() || e.repeat ? 'auto' : 'smooth' }); } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { e.preventDefault(); feel.say('ui-tab'); go(tab === 'all' ? 'ours' : 'all'); } });
  render(); sc.later(() => tabs.querySelector('.on')?.focus({ preventScroll: true }), 60);
  // 지난번 뒤로 우리에게 좋은 일이 있었으면 그 줄이 금빛으로 한 번 빛난다
  sc.later(() => { const n = items().find(x => fresh(x) && x.big && !x.far && GOOD.has(x.kind)), e = n && [...list.querySelectorAll('.n-row.big')].find(x => x.textContent.includes(n.text)); if (e) feel.hit(e, 'tab', { sound: 'news-good' }); }, 420);
  return { el, close() { sc.end(); el.remove(); } };
}
