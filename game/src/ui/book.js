// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 장수첩. 왼쪽은 얼굴 벽, 오른쪽은 고른 장수의 큰 초상과 이야기다. 아직 만나지 못한 장수는 어둡고, 숨은 인재는 얼굴도 이름도 가려진다.
//   params.id로 그 장수를 펴서 연다. 천하가 없을 때(처음 화면)는 자료만으로 보여 주고, 표시는 설정에 적어 둔다.
//   천하가 있으면 찾은 보물을 우리 장수에게 내리거나 거둘 수 있다(보물함).
//   carryMarks(ctx): 처음 화면에서 해 둔 표시를 새 천하로 옮긴다. 책을 처음 펼 때도 저절로 옮긴다.
import { h, button, bar, seal, flag, head, han, josa, comma, feel } from './kit.js';
import { screen, top, painting, pic, choice, lock, once, count, ask, toast, ico, skillKey, itemIcon, habitIcon, forceName, lordName, itemsOf, stat, vigor, brushy, STAT, LINES, calm, warmAll } from './menuparts.js';
import { growthOf, menText, stageMark, openArts, artSay, artTip, artUps, secret, veil } from './arts.js';
import { bookTitle, waitingOf } from './bookparts.js';
import { FORMS, lostBy } from '../data/books.js';
import { OFFICERS, OFFICER, HABIT, TROOP, START_MARKS, HAN } from '../data/officers.js';
import { statsAt } from '../data/growth.js';
import { KEYS } from '../game/store.js';
import { SKILLS, ROLE_NAME } from '../data/skills.js';
import { kitName, kitSay } from '../data/kits.js';
import { CASTLE, FACTIONS, ITEMS, START_YEAR, WORLD, useWorld } from '../data/world.js';
import { sealed } from '../world/quest.js';
import { dayFor } from '../world/start190.js';
import { years, startOf, folded } from './starts.js';
import { swornOf, friendsOf, rosterOf, serves } from '../world/people.js';
import { eul, eun } from '../world/text.js';

const kin = await import('../world/lines.js').then(m => m.relation).catch(() => null);
const ITEM = Object.fromEntries(ITEMS.map(x => [x.id, x]));

// ── 표시: 천하가 있으면 천하에, 없으면 설정에 적는다 ──
const memo = ctx => { const S = ctx.settings; S.wish ||= []; S.fav ||= { 0: [], 1: [] }; S.fav[0] ||= []; S.fav[1] ||= []; return S; };
const flip = (list, id) => { const i = list.indexOf(id); if (i < 0) list.push(id); else list.splice(i, 1); return i < 0; };
const moved = new WeakSet();
export function carryMarks(ctx) {
  const w = ctx.world, s = w?.s; if (!w?.toggleFav || moved.has(w)) return; moved.add(w); const m = memo(ctx);
  if (s.day > 60 || s.wish.length || s.fav[0].length || s.fav[1].length) return;
  for (const k of [0, 1]) for (const id of m.fav[k]) if (s.officers[id] && s.officers[id].state !== 'hidden') w.toggleFav(k, id);
  for (const id of m.wish) if (s.officers[id] && s.officers[id].f !== s.player && s.officers[id].state !== 'hidden') w.toggleWish(id);
}
// 장수 한 명의 지금 모습. 천하가 없으면 처음 시작할 때(1레벨)의 모습으로 같은 모양을 만든다. known: 만난 적이 있는지(천하가 없으면 모두 안다)
// base는 지금 레벨의 능력치다. 그래서 막대 끝의 +n은 보물 덕만 센다. grow는 레벨, 경험, 병사, 무장기 단계(arts.js)
function look(ctx, id) {
  if (ctx.world?.officer) {
    const v = ctx.world.officer(id), o = ctx.world.s.officers[id]; v.hidden = v.state === 'hidden'; v.dead = v.state === 'dead'; v.grow = growthOf(ctx.world, id); v.base = statsAt(id, v.grow.lv);
    v.known = !v.hidden && (v.mine || v.met > 0 || v.state === 'free' || o.held === ctx.world.s.player || v.marks.some(m => m.me)); return v;
  }
  const o = OFFICER[id], m = memo(ctx), hidden = o.f === 'free', at1 = statsAt(id, 1);
  return { id, name: o.name, zi: o.zi, f: o.f, at: o.at, hidden, known: !hidden, dead: false, state: hidden ? 'hidden' : 'ok', where: `${START_YEAR}년 ${CASTLE[o.at]?.name}에 있음`, lv: 1, stats: at1, base: at1, grow: growthOf(null, id), troop: o.troop, habit: o.habit, items: itemsOf(id), loyal: null, mine: false, feel: null, vigor: null, lord: Object.values(FACTIONS).some(f => f.lord === id),
    marks: START_MARKS.filter(x => x.who === id).map(x => ({ ...x, line: x.why })), sworn: swornOf(id), friends: friendsOf(id).filter(x => !swornOf(id).includes(x)), fav: [m.fav[0].includes(id), m.fav[1].includes(id)], wish: m.wish.includes(id), wins: 0, losses: 0, met: 0 };
}
// 이야기와 별명: 글 자료가 오기 전에는 겉모습 설명으로 대신한다
const tale = id => { const b = LINES.BIO?.[id] ?? LINES.BIOS?.[id] ?? LINES.STORIES?.[id]; return typeof b === 'string' ? b : b?.text || b?.bio || (OFFICER[id].look?.note ? `${OFFICER[id].look.note}.` : ''); };
const nick = id => { const n = LINES.NICK?.[id] ?? LINES.NICKS?.[id] ?? LINES.BIO?.[id]?.nick; return typeof n === 'string' ? n : ''; };
export const itemEffect = it => [it.str && `무력 +${it.str}`, it.lead && `통솔 +${it.lead}`, it.int && `지력 +${it.int}`, it.skill && `무장기 넓이 +${Math.round((it.skill - 1) * 100)}%`, it.hp && `체력 +${Math.round((it.hp - 1) * 100)}%`, it.speed && `빠르기 +${Math.round((it.speed - 1) * 100)}%`].filter(Boolean).join(', ');
// 이름 찾기: 글자를 낱소리로 풀어 견준다. 다 치지 않아도(조우 → 조운) 찾아지고, 첫소리만 쳐도(ㅈㅇ) 찾아진다
const TAIL = 'ᄀ ᄁ ᄀᄉ ᄂ ᄂᄌ ᄂᄒ ᄃ ᄅ ᄅᄀ ᄅᄆ ᄅᄇ ᄅᄉ ᄅᄐ ᄅᄑ ᄅᄒ ᄆ ᄇ ᄇᄉ ᄉ ᄊ ᄋ ᄌ ᄎ ᄏ ᄐ ᄑ ᄒ'.split(' '), sounds = t => t.normalize('NFKD').replace(/[\u11a8-\u11c2]/g, c => TAIL[c.charCodeAt(0) - 0x11a8]).replace(/\s/g, ''), heads = t => [...t].map(c => c.normalize('NFKD')[0]).join('');
const finds = (x, q) => { const s = sounds(q); return !s || [x.name, x.zi || ''].some(n => sounds(n).includes(s) || (/^[ㄱ-ㅎ]+$/.test(q) && heads(n).includes(s))); };

const ABOUT = { free: '어느 군주도 섬기지 않는 인재', wish: '얻고 싶다고 표시한 장수', fav: '아낀다고 표시한 장수', mark: '은혜나 원한을 품은 장수' };
const SORT = [['f', '세력'], ['name', '이름'], ['str', '무력'], ['lead', '통솔'], ['int', '지력']];
const NONE = { free: '아직 만난 떠돌이 인재 없음. 1월에 수색을 맡기면 만날 수 있음', wish: '얻고 싶은 장수를 표시해 두면 여기에 모임', fav: '아끼는 장수를 표시해 두면 여기에 모임', mark: '은혜나 원한을 품은 장수가 아직 없음' };
let last = { filter: 'all', sort: 'f', id: null, met: false, map: null };
// 190년 판에서 아직 제 해가 되지 않은 사람은 소문도 없으므로 책에 싣지 않는다
const known = W => (WORLD !== 'y190' ? (W ? rosterOf(W.s) : OFFICERS.map(o => o.id)) : W ? rosterOf(W.s).filter(id => !sealed(W.s, id)) : OFFICERS.map(o => o.id).filter(id => !dayFor(id)));

// 천하가 없으면 어느 해의 장수를 볼지 고를 수 있다. 해를 바꾸면 그해의 책을 새로 편다. 부른 쪽에는 한 책으로 보인다
export function open(host, ctx, params = {}) {
  if (ctx.world?.s) return album(host, ctx, params);
  let now = null; const turn = map => { useWorld(last.map = startOf(map).map); now?.close(); now = album(host, ctx, { ...params, turn }); }; turn(last.map);
  return { get el() { return now.el; }, close: () => now.close() };
}
function album(host, ctx, params) {
  if (ctx.world?.s) void ctx.world.s;
  carryMarks(ctx); warmAll(); const done = once(() => params.done?.()), me = ctx.settings?.seat || 0, W = ctx.world?.officer ? ctx.world : null, keys = { ...KEYS, ...ctx.settings?.seats?.[me]?.keys };
  const views = new Map(), v = id => views.get(id) || (views.set(id, look(ctx, id)), views.get(id)), cells = new Map(), made = new Map(), slips = {}, ids = known(W);
  let held = false, { filter, sort, met } = last, find = '', id = params.id && ids.includes(params.id) ? params.id : last.id; if (params.id) { filter = 'all'; met = false; } if (!ids.includes(id)) id = W ? FACTIONS[W.s.player].lord : 'zhaoyun';
  const FS = Object.keys(FACTIONS).filter(f => ids.some(k => v(k).f === f && !v(k).hidden)).sort((a, b) => (W ? (b === W.s.player) - (a === W.s.player) : 0));
  const s = screen(host, 'book', { label: '장수첩', back: () => done(), key: (e, { typing }) => { held = e.repeat; if (!typing || e.code !== 'ArrowDown') return false; const c = [...cells.values()][0]; if (c) { c.focus({ preventScroll: true }); c.scrollIntoView({ block: 'nearest' }); } return true; } });

  // ── 얼굴 벽 ──
  const list = h('div.m-wall.scroll', { 'data-nav': '' }), many = h('b.num'), store = h('span.store'), tally = h('div.tally');
  const order = choice(SORT.map(([a, b]) => ({ v: a, t: b })), sort, x => { sort = x; fill(); list.scrollTop = 0; }, { label: '늘어놓는 차례' });
  const query = h('input.field', { type: 'text', placeholder: '이름 찾기', 'aria-label': '이름 찾기', spellcheck: false, autocomplete: 'off', oninput: () => { find = query.value.trim(); fill(); list.scrollTop = 0; } });
  const only = W ? h('button.chip', { type: 'button', tip: '우리 장수, 싸움에서 마주친 장수, 수색으로 찾은 장수만 보임', onclick: () => { met = !met; fill(); list.scrollTop = 0; } }, '만난 장수만') : null;
  const has = { all: () => true, free: x => x.f === 'free', wish: x => x.wish, fav: x => x.fav[0] || x.fav[1], mark: x => x.marks.length, ...Object.fromEntries(FS.map(f => [f, x => x.f === f && !x.hidden])) }; if (!has[filter]) filter = 'all';
  const group = x => (x.hidden ? 99 : x.dead ? 98 : FS.includes(x.f) ? FS.indexOf(x.f) : 50), GROUP = { 98: '세상을 떠난 장수', 99: '아직 만나지 못한 인재' };
  // 얼굴 한 칸. 한 번 만든 칸은 차례를 바꾸거나 걸러도 다시 쓴다
  function cell(x) {
    let e = made.get(x.id); if (!e) {
      const go = { type: null, role: 'button', tabIndex: 0, 'data-id': x.id, onclick: () => pick(x.id), onfocus: () => { if (!e.matches(':focus-visible') || x.id === id && shown === id) return; pick(x.id); feel.hit(e, 'pick', { gain: held ? .45 : .9 }); } };
      if (x.hidden) e = h('div.m-cell.pick.unknown', { ...go, 'aria-label': '아직 만나지 못한 인재' }, h('div.face.bare', { style: { '--w': 'var(--cw)', '--fc': '#4b4137' } }, h('span.q', '?')), h('p', '숨은 인재'));
      else e = h('div.m-cell.pick' + (x.known ? '' : '.unmet'), { ...go, 'aria-label': x.name + (x.known ? '' : ', 아직 만나지 못함') }, pic(x.id, { w: 'var(--cw)', f: x.dead ? 'free' : x.f, out: x.dead, name: false }), h('p', x.name), x.mine && x.vigor ? bar(x.vigor.k, x.vigor.ready ? 'var(--good)' : 'var(--bad)', { h: '.3rem' }) : null);
      made.set(x.id, e);
    }
    marksOn(e, x); e.querySelector('.val')?.remove(); if (STAT[sort] && !x.hidden) e.firstChild.append(h('span.val', x.stats[sort])); return e;
  }
  function marksOn(e, x) { e.querySelector('.marks')?.remove(); if (x.hidden) return; const own = [...new Set(x.marks.filter(m => !W || m.me).map(m => m.kind))].map(k => seal(k)), k = [...(filter === 'mark' ? own : []), x.wish ? seal('wish') : null, x.fav[0] || x.fav[1] ? seal('fav') : null, ...(filter === 'mark' ? [] : own)].filter(Boolean).slice(0, 2); if (k.length) e.append(h('span.marks', k)); }
  function fill() {
    const all = ids.map(v).filter(x => has[filter](x) && (!met || x.known) && (!find || (!x.hidden && finds(x, find)))), A = STAT[sort] ? all.sort((a, b) => a.hidden - b.hidden || b.stats[sort] - a.stats[sort]) : sort === 'name' ? all.sort((a, b) => a.hidden - b.hidden || a.name.localeCompare(b.name, 'ko')) : all.sort((a, b) => group(a) - group(b) || b.known - a.known);
    cells.clear(); const kids = [], split = sort === 'f' && new Set(A.map(group)).size > 1; let g = -1;
    for (const x of A) { if (split && group(x) !== g) { g = group(x); const n = A.filter(y => group(y) === g).length; kids.push(h('div.gname', g < 50 ? flag(x.f, { w: '1.55rem' }) : null, h('b', GROUP[g] || forceName(x.f)), h('span', `${n}명`))); } const e = cell(x); cells.set(x.id, e); kids.push(e); }
    list.replaceChildren(...(kids.length ? kids : [h('p.none', find ? `‘${find}’에 맞는 장수 없음` : NONE[filter] || '여기에 드는 장수 없음')])); many.textContent = `${A.length}명`;
    for (const [k, b] of Object.entries(slips)) { b.classList.toggle('on', k === filter); b.setAttribute(b.getAttribute('role') === 'tab' ? 'aria-selected' : 'aria-pressed', k === filter); } only?.setAttribute('aria-pressed', met); only?.classList.toggle('on', met);
    if (A.length && !cells.has(id)) id = A.find(x => !x.hidden)?.id || A[0].id; mark(); show();
  }
  const mark = () => { for (const [k, e] of cells) { e.classList.toggle('on', k === id); e.setAttribute('aria-pressed', k === id); } };
  const near = k => cells.get(k)?.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
  function pick(k) { if (k === id && shown === k) return; id = k; mark(); show(true); near(k); }
  function jump(k) { if (!cells.has(k)) { filter = 'all'; find = query.value = ''; met = false; id = k; fill(); } else pick(k); near(k); cells.get(k)?.focus({ preventScroll: true }); }

  // ── 고른 장수 한 쪽 ──
  const page = h('div.in.scroll'), paper = h('section.m-page.panel', { 'aria-live': 'polite' }, page); let shown = null;
  function show(slide) {
    if (shown === id) return; shown = id; last = { ...last, filter, sort, id, met }; const x = v(id);
    page.replaceChildren(...(x.hidden ? secret(x) : spread(x)).filter(Boolean)); page.scrollTop = 0; if (slide) feel.turn(page, 1);
    settle();
  }
  // 글이 많은 장수는 조금씩 좁혀 한 쪽에 담는다. 보물은 두 기둥 가운데 짧은 쪽에 놓고, 무장기의 뜻은 맨 나중에야 감춘다(올려 보면 나온다)
  function settle() {
    const [L, R] = page.querySelector('.p2')?.children || [], goods = page.querySelector('.goods'), low = e => (e ? e.getBoundingClientRect().bottom : 0), steps = ['snug', 'tight', 'slim', 'terse'];
    page.classList.remove(...steps);
    for (const s of ['', ...steps]) {
      if (s) page.classList.add(s);
      if (goods?.firstChild) { goods.remove(); (low(R.lastElementChild) < low(L.lastElementChild) - 24 ? R : L).append(goods); }
      if (page.scrollHeight <= page.clientHeight + 2) break;
    }
  }
  const kids = (...a) => a.flat().filter(Boolean);
  function secret(x) {
    const o = OFFICER[x.id], hint = o.look?.note, c = CASTLE[x.at]?.name, best = Object.keys(STAT).reduce((a, k) => (o[k] > o[a] ? k : a), 'str'), who = hint ? `‘${josa(hint, '이/가').slice(0, -1)}’${josa(hint, '이/가').slice(-1)} ` : '빼어난 인재가 ';
    const step = (n, t) => h('li', h('b.num', n), h('span', t));
    return [h('div.p1.secret', h('div.port.dark', h('div.shade'), h('span.q', { 'aria-hidden': 'true' }, '?')), h('div.who', h('h2', brushy('이름 모를 인재')), h('p.bio.parch', `${who}숨어 산다는 소문. 특히 ${josa(STAT[best], '이/가')} 뛰어나다고 함`), h('div.howto', head('만나는 방법'), h('ol', step(1, c ? `소문이 들려온 곳은 ${c} 쪽. 먼저 그 성을 차지해야 함` : '소문이 들려온 성을 먼저 차지해야 함'), step(2, '1월에 그 성의 장수에게 수색을 맡김. 지력이 높을수록 잘 찾음'), step(3, '만나면 이름을 알게 되고, 함께하자고 말할 수 있음')))))];
  }
  function spread(x) {
    const T = TROOP[x.troop], H = HABIT[x.habit], own = x.mine && !x.dead, names = l => l.map(k => TROOP[k].short).join(', '), marks = h('div.stamps');
    const face = h('div.port', pic(x.id, { w: '21rem', f: x.dead ? 'free' : x.f, out: x.dead, name: false }), HAN[x.id] ? h('div.plate', han(HAN[x.id]), x.zi ? h('span', x.zi) : null) : null, marks);
    // 점찍음(얻고 싶은 장수), 아낌 표시
    const stamps = fresh => { marks.replaceChildren(...kids(x.wish && h('span.seal.wish' + (fresh === 'wish' ? '.fresh' : ''), '점찍음'), (x.fav[0] || x.fav[1]) && h('span.seal.fav' + (fresh === 'fav' ? '.fresh' : ''), '아낌'))); };
    const wish = h('button.chip', { type: 'button', onclick: () => { x.wish = W ? W.toggleWish(x.id) : flip(memo(ctx).wish, x.id); after('wish', x.wish); }, tip: () => (wish._why ? '' : x.wish ? '한 번 더 누르면 표시를 지움' : '얻고 싶은 장수로 표시. 싸움에 나오거나 사로잡으면 알림') }), fav = h('button.chip', { type: 'button', onclick: () => { x.fav[me] = W ? W.toggleFav(me, x.id) : flip(memo(ctx).fav[me], x.id); after('fav', x.fav[me]); }, tip: () => (x.fav[me] ? '한 번 더 누르면 표시를 지움' : '아끼는 장수로 표시. 싸움을 맡기거나 베려고 하면 한 번 더 알림') });
    const label = () => { for (const [b, k, on, t] of [[wish, 'wish', !!x.wish, '얻고 싶은'], [fav, 'fav', !!x.fav[me], '아끼는']]) { b.replaceChildren(seal(k, { tip: false }), h('span', '표시', h('span.rest', on ? '함' : '하기'))); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', `${t} 장수로 표시`); } };
    const after = (kind, on) => { if (!W) ctx.saveSettings?.(); label(); stamps(on ? kind : null); const c = made.get(x.id); if (c) marksOn(c, x); };
    label(); stamps(); if (!x.wish && (x.mine || x.dead || x.lord)) lock(wish, x.dead ? '이미 세상을 떠남' : x.mine ? '이미 우리 장수' : '군주는 남을 섬기지 않음');
    const G = x.grow, men = x.wins + x.losses ? `지금까지 ${x.wins}승 ${x.losses}패` : '', loyal = x.mine && !x.lord && x.loyal != null;
    // 레벨과 경험, 이끄는 병사. 적장의 경험은 알 수 없다
    const grow = h('div.grow', h('p.lvl', '레벨', h('b.num', G.lv)), h('div', own && G.need ? h('p.xp', bar(G.xp / G.need, '#d9b26a', { h: '.62rem' }), h('span', `경험 ${comma(G.xp)} / ${comma(G.need)}`)) : own ? h('p.xp', h('span', '가장 높은 레벨')) : null, h('p.sol', { tip: '100명까지는 걸어서 싸우고, 그 위로는 같은 무기를 들고 말을 탐. 레벨이 오르면 5명씩 늘어남' }, h('span', '이끄는 병사'), h('b', menText(G)))));
    const who = h('div.who',
      h('div.name', h('h2', brushy(x.name)), h('p', nick(x.id) ? h('b', nick(x.id)) : null, x.zi ? h('span', `자 ${x.zi}`) : null)),
      h('p.where', x.dead ? null : flag(x.f), h('b', x.dead ? '세상을 떠난 장수' : forceName(x.f)), h('span', x.dead ? men : x.where)), men && !x.dead ? h('p.men', men) : null,
      h('p.bio.parch', tale(x.id)), grow, h('div.stats', Object.keys(STAT).map(k => stat(k, x.stats[k], x.base[k]))),
      h('div.both' + (loyal && x.vigor?.ready ? '.row2' : ''), x.vigor && (own || x.vigor.k < .995) ? vigor(x.vigor, { h: '.62rem' }) : null, loyal ? h('div.m-vig' + (x.loyal < 50 ? '.low' : ''), h('span.k', '충성'), bar(x.loyal / 100, x.loyal < 50 ? 'var(--bad)' : '#c9a45c', { h: '.62rem' }), h('span.v', `${x.loyal}`), h('span.w', x.loyal >= 90 ? '굳게 믿고 따름' : x.loyal >= 70 ? '믿고 따름' : x.loyal >= 50 ? '조금 흔들림' : '마음이 떠나는 중')) : null),
      x.feel ? h('p.feel', h('b', '우리를 보는 마음'), x.feel.text) : null,
      x.marks.map(m => h('p.mark', seal(m.kind, { tip: false }), h('span', h('b', `${OFFICER[m.to].name}에게 `), m.year ? h('em', `${m.year}년 `) : null, m.why))));
    const row = (icon, name, ...more) => h('div.line', icon, h('p', h('b', name), ...more)), give = canGive(x);
    const arts = h('section', h('div.withbtn', head('무장기 · ' + kitName(x.id), own ? null : kitSay(x.id)), own ? learnButton(x) : null), G.skills.map((k, i) => { const S = SKILLS[k], n = G.arts[i]; return h('div.line.skill' + (own && !n && i < 3 ? '.shut' : ''), { tip: artTip(G, i) }, h('div' + veil(G, i), skillKey(k, '3.4rem', keys['skill' + (i + 1)])), h('p', h('b', S.name), secret(G, i) ? null : h('em', ROLE_NAME[S.role]), stageMark(G, i), G.tome?.slot === i ? twin(x, G) : null, h('span' + (secret(G, i) ? '.ar-secret' : ''), artSay(G, i)), n > 1 ? h('span.more.ar-ups', artUps(G, i)) : null)); }));
    const formed = own ? W?.s.officers[x.id]?.form : null, F = FORMS[formed];      // 진법서로 익힌 진법. 우리 장수의 것만 적는다
    const ways = h('section', head('병사와 버릇'), row(ico('troop-' + x.troop, '3.1rem'), T.short, x.troop !== OFFICER[x.id].troop ? h('em', `병부를 받기 전에는 ${TROOP[OFFICER[x.id].troop].short}`) : null, h('span', `${names(T.beats)}에게 강하고 ${names(T.weak)}에게 약함`)), H ? row(habitIcon(x.habit, '3.1rem'), H.name, h('span', H.desc), !W || W.advice?.() ? h('span.gap', '맞서는 법: ' + H.gap) : null) : null, F ? row(ico('form-' + formed, '3.1rem'), F.name, h('em', '진법서로 익힘'), h('span', `부대가 ${F.gain}`)) : null);   // 빈틈은 어떻게 할지 알려 주는 말이라, 천하가 열려 있으면 쉬움에서만
    const goods = x.items.length || give ? h('section', h('div.withbtn', head('가진 보물'), own ? readButton(x) : null, give ? giveButton(x) : null), x.items.length ? x.items.map(it => h('div.line.item' + (it.id === fresh ? '.fresh' : ''), { tip: it.desc }, itemIcon(it, '3.1rem'), h('p', h('b', it.name), h('span', itemEffect(it))), own ? button('거두기', () => takeBack(x, it), { kind: 'ghost', slim: true, tip: x.lord ? '보물함으로 되돌림' : '보물함으로 되돌림. 충성 떨어짐' }) : null)) : h('p.nogoods', '아직 가진 보물 없음')) : null;
    const ties = [...x.sworn, ...x.friends].filter(k => ids.includes(k)), near_ = ties.length ? h('section', head('가까운 사람'), h('div.kin', ties.map(k => { const y = v(k), rel = x.sworn.includes(k) ? '의형제' : kin?.(x.id, k) || '동료'; if (y.hidden) return h('div', h('div.face.bare.unknown', { style: { '--w': '4.5rem', '--fc': '#4b4137' }, tip: '아직 만나지 못한 사람' }, h('span.q', '?')), h('span', rel)); return h('div', pic(k, { w: '4.5rem', f: y.dead ? 'free' : y.f, out: y.dead, onclick: jump, tip: `${y.name} 보기` }), h('span', y.dead ? '세상을 떠남' : rel)); }))) : null;
    return [h('div.p1', h('div.left', face, h('div.marking', wish, fav)), who), h('div.p2', h('div', arts, h('div.goods', goods)), h('div', ways, near_))];
  }

  // 무장기 포인트 화면으로. 남은 포인트가 있으면 금빛으로 부른다
  function learnButton(x) { const go = async () => { const r = await openArts(ctx, x.id); if (!s.dead && r?.changed?.length) renew(id); else if (!s.dead) page.querySelector('.ar-badge, .learn')?.focus({ preventScroll: true }); }; return x.grow.can ? h('button.ar-badge', { type: 'button', 'data-feel': 'open', tip: '포인트로 무장기를 배우거나 강화함', onclick: go }, h('i.ar-medal'), h('span', '찍을 포인트'), h('b.num', x.grow.points)) : button('자세히', go, { slim: true, kind: 'ghost.learn', feel: 'open', tip: '무장기 넷의 모습과 두 단계 보기' }); }

  // 읽은 책의 표시. 책의 무장기가 섰으면 '책'만, 쉬고 있으면 그 이름까지 적는다
  const twin = (x, G) => { const b = bookTitle(G.tome.id), own = SKILLS[OFFICER[x.id].skills[G.tome.slot]].name; return h('span.bk-mark', { tip: G.on ? `지금은 책에서 배운 무장기를 씀. 제 무장기 ${eun(own)} 쉬는 중` : `비법서 ${eul(b)} 읽음. 두 무장기는 무장기 화면에서 바꿈` }, h('i', '책'), G.on ? null : h('b', b), G.on ? null : h('small', G.lost || (G.all[4] ? '쉬는 중' : '안 배움'))); };
  // 이 장수가 읽을 수 있는 책이 있으면
  function readButton(x) { return (W?.s.books || []).some(k => W.takers(k).some(q => q.id === x.id && !q.key)) ? button('비법서 읽히기', () => relics({ tab: 'book', who: x.id }), { slim: true, feel: 'open', tip: '찾은 책 가운데 하나를 읽힘' }) : null; }

  // ── 보물과 책(relics.js): 찾은 보물을 우리 장수에게(옥에 가둔 장수에게도) 내린다 ──
  let fresh = null; async function relics(p) { const r = await ctx.open('relics', p); if (s.dead) return; if (r?.changed?.length) { fresh = p.who && ITEM[r.gave] ? r.gave : null; renew(r.changed.includes(id) || !has[filter](v(r.changed.at(-1))) ? id : r.changed.at(-1)); } else { counts(); page.querySelector('.goods .btn, .learn')?.focus({ preventScroll: true }); } }
  function canGive(x) { const o = W?.s.officers[x.id]; return !!o && ((x.mine && serves(x)) || (x.state === 'captive' && o.held === W.s.player && !W.s.captives.includes(x.id))); }
  function chest() { return (W?.s.store || []).map(k => ITEM[k]).filter(Boolean); }
  function giveButton(x) { const n = chest().length, b = button('보물 내리기', () => relics({ tab: 'item', who: x.id }), { slim: true, feel: 'open', kind: n && x.loyal != null && x.loyal < 50 ? 'main' : '' }); return n ? b : lock(b, '지금은 내릴 보물 없음. 1월에 수색을 맡기면 찾을 수 있음'); }
  function counts() {
    const q = W ? waitingOf(W) : null, n = W ? chest().length + q.books + q.scrolls : 0; store.replaceChildren(...(W?.books ? [button(n ? ['보물과 책 ', h('b.num', String(n))] : '보물과 책', () => relics({}), { slim: true, feel: 'open', tip: n ? '찾은 보물과 책을 장수에게 내림' : '장수들이 지닌 보물과 읽은 책, 들은 소문' })] : []));
    if (!W) return tally.replaceChildren(h('p', h('span', '모두 '), h('b.num', ids.length), '명')); const own = ids.filter(k => v(k).mine && !v(k).dead).length, seen = ids.filter(k => v(k).known).length;
    tally.replaceChildren(h('p', h('span', '우리 장수 '), h('b.num', own), h('span', '만난 장수 '), h('b.num', seen), h('span', ` / ${ids.length}명`)), bar(seen / ids.length, '#d9b26a', { h: '.32rem' }));
  }
  function renew(k) { views.clear(); made.clear(); id = k; shown = null; if (!has[filter](v(k)) || (met && !v(k).known)) { filter = 'all'; met = false; } if (find && !finds(v(k), find)) find = query.value = ''; fill(); counts(); cells.get(k)?.focus({ preventScroll: true }); cells.get(k)?.scrollIntoView({ block: 'nearest' }); const e = fresh && page.querySelector('.item.fresh'); if (e) { e.scrollIntoView({ block: 'nearest' }); s.after(180, () => feel.hit(e, 'got')); } fresh = null; }
  async function takeBack(x, it) {
    const o = W.s.officers[x.id], lose = lostBy(x.id, o, { items: (o.items || []).filter(k => k !== it.id) });
    if (!await ask(ctx, { title: `${it.name} 거두기`, text: (x.lord ? '보물함으로 돌아옴. 다른 장수에게 내릴 수 있음' : `${x.name}의 충성이 떨어짐. 보물은 보물함으로 돌아옴`) + (lose ? `. 책의 무장기 ${josa(lose, '은/는')} 쓸 수 없게 됨` : ''), yes: '거두기', no: '그대로 두기' })) return;
    const r = W.takeBack(it.id, x.id); if (!r.ok) return toast(ctx, r.why, 'bad'); toast(ctx, r.line); renew(x.id);
  }
  // ── 탭과 거르개 ──
  const go = k => () => { if (filter === k) return; filter = k; find = query.value = ''; fill(); list.scrollTop = 0; };
  const tab = (k, t, mk, color) => slips[k] = h('button.tab', { type: 'button', role: 'tab', 'data-f': k, tip: ABOUT[k] || (FACTIONS[k] ? forceName(k) : null), style: { '--tc': color }, onclick: go(k) }, han(mk), h('span', t));
  const chip = k => slips[k] = h('button.chip', { type: 'button', 'data-f': k, tip: ABOUT[k], 'data-feel': 'tab', onclick: () => { if (filter === k) go('all')(); else go(k)(); } }, { wish: '점찍음', fav: '아낌', mark: '사연' }[k]);
  const tabs = h('div.m-tabs', { role: 'tablist', 'aria-label': '세력' }, tab('all', '모두', '全', '#f0d295'), FS.map(f => tab(f, lordName(f), FACTIONS[f].flag, FACTIONS[f].light || FACTIONS[f].color)), tab('free', '떠돌이', '野', '#c0ae8e')); folded(tabs, tabs.children.length);
  // 보물과 책을 내리는 화면은 relics.js에 따로 있다
  s.el.append(painting('events/council', 'far'), top('장수첩', '將帥帖', { back: () => done(), right: h('div.row', params.turn ? years(WORLD, params.turn) : null, store, tally) }),
    h('div.m-album', h('div.faces', tabs, h('div.tools', h('span.muted', '차례'), order, h('span.sep'), chip('wish'), chip('fav'), chip('mark'), only, h('span.grow'), query, many), h('div.wallbox', list)), paper));
  counts(); fill(); const at = cells.get(id); at?.scrollIntoView({ block: 'center' }); at?.focus({ preventScroll: true });
  return { el: s.el, close: s.close };
}
