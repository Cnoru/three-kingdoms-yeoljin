// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 비법서와 병부, 진법서의 규칙: 어디에 숨는지, 소문, 수색, 읽기, 칸에 세우기. 자료는 data/books.js, 글은 booklines.js.
// 다른 군주는 책을 찾지 않는다(수색을 보내도 이쪽 것은 그대로 남는다).
//
// 상태
//   s.lore = { at 성: 숨은 책 · lay 성: 숨은 병부나 진법서 · told 책: 1 고장까지, 2 성까지 들음 · since 책: 고장을 들은 해 · seen 성: 못 읽을 옛 글이 나옴
//              tries 성: { n 알아보는 장수가 헛걸음한 해의 수, year 그 마지막 해 } · last 길손의 소문을 들은 해 · found [{ id, by, castle, year }] · done 숨기기를 마친 것 }
//   s.books 찾았지만 아직 읽지 않은 책 [id] · s.scrolls 아직 쓰지 않은 병부와 진법서 [id] · 장수마다 o.book, o.troop, o.form(data/books.js)
// 숨은 자리(at, lay)는 화면에 절대 보여 주지 않는다. 화면은 들은 것(heardOf)과 찾은 것만 읽는다.
import { T } from './const.js';
import { CASTLES, CASTLE, NEXT, castlesOf, reach } from './map.js';
import { hash, frac } from './rand.js';
import { statsOf, addLoyal, byRank, rosterOf, serves } from './people.js';
import { OFFICER } from '../data/officers.js';
import { BOOKS, BOOK, SCROLLS, SCROLL, regionOf, whyRead, standing, tomeOf, fits, troopOf } from '../data/books.js';
import * as L from './booklines.js';

// 고칠 만한 숫자는 여기에 모아 둔다
export const B = {
  MANY: { small: 3, wide: 9, y190: 10 }, RARE: { small: 1, wide: 3, y190: 3 }, TALLY: 3,      // 천하마다 숨는 책, 따로 세는 희귀한 책, 병부의 수. 진법서는 있는 대로 하나씩
  INT: 80, INT_RARE: 90,                  // 이만한 지력이라야 책을 알아본다
  FIND: .12, FIND_UP: .12, FIND_TOP: .9,  // 처음 찾는 해의 가망과, 헛걸음한 해마다 느는 몫. 한 권에 세 해쯤 걸린다
  DAY: [60, 270],                         // 길손의 소문이 들리는 때(그해의 며칠째부터 며칠째 사이)
};

// ── 숨기기 ──
const mix = (s, key, l, id = x => x) => [...l].sort((a, b) => hash(s.seed, key, id(a)) - hash(s.seed, key, id(b)) || (id(a) < id(b) ? -1 : 1));
// 자리와 갈래가 고루 섞이게 n권을 뽑는다. 활이 있어야 읽는 책은 넷에 하나까지고, 앞의 두 권에는 두지 않는다: 가까운 곳에서 처음 찾은 책을 읽을 사람이 없으면 맥이 빠진다
function draw(s, list, n) {
  const slot = [0, 0, 0], kit = {}, out = [], top = Math.ceil(n / 3), same = Math.ceil(n / 12), few = Math.max(1, Math.floor(n / 4)); let need = 0;
  for (const b of mix(s, 'draw', list, x => x.id)) { const k = b.kit || b.id; if (out.length >= n) break; if (slot[b.slot] >= top || (kit[k] || 0) >= same || (b.need && need >= few)) continue; slot[b.slot]++; if (b.need) need++; kit[k] = (kit[k] || 0) + 1; out.push(b); }
  const free = out.filter(b => !b.need).slice(0, 2); return [...free, ...out.filter(b => !free.includes(b))];
}
// 처음 우리 성에서 가까운 차례로 늘어놓고 고르게 나눠 한 토막에 하나씩 숨긴다. 처음부터 우리 것인 성과 관문에는 숨기지 않는다. 같은 씨앗이면 언제나 같은 자리다
function lay(s, things, into, free) {
  const open = free(), n = things.length; things.forEach((x, k) => { const part = open.slice(Math.floor(k * open.length / n), Math.floor((k + 1) * open.length / n)); if (part.length) into[mix(s, 'lay' + x.kind + (x.rare ? '!' : '') + k, part)[0]] = x.id; });
}
// 병사가 네 갈래이던 때의 저장: 기병 병부는 이 천하에 없던 병부로 바뀐다(넷 가운데 셋만 숨었으므로 꼭 하나가 남아 있다).
// 기병이 되었던 장수와, 받은 병사가 이제 제 병사와 같은 장수는 제 병사로 돌아가고 병부도 돌아온다: 써 버린 것이 헛일이 되지 않게
function oldTallies(s, l) {
  const had = new Set([...s.scrolls, ...Object.values(l.lay), ...l.found.map(x => x.id)]), to = SCROLLS.find(x => x.kind === 'tally' && !had.has(x.id))?.id || 'tally-spear', turn = x => (x === 'tally-cav' ? to : x);
  s.scrolls = s.scrolls.map(turn); for (const c in l.lay) l.lay[c] = turn(l.lay[c]); for (const x of l.found) x.id = turn(x.id);
  for (const id in s.officers) { const o = s.officers[id]; if (!o.troop || (o.troop !== 'cav' && o.troop !== OFFICER[id]?.troop)) continue; if (o.f === s.player && o.state !== 'dead') s.scrolls.push(turn('tally-' + o.troop)); delete o.troop; }
}
// 판을 만들 때와 저장을 읽을 때 부른다. 예전 저장이나 나중에 더해진 것(희귀한 책, 진법서)도 여기서 한 번 숨긴다
export function openLore(s) {
  s.books ||= []; s.scrolls ||= []; const l = (s.lore ||= {}); for (const k of ['at', 'lay', 'told', 'since', 'seen', 'tries', 'done']) l[k] ||= {}; l.found ||= []; l.last ||= 0;
  oldTallies(s, l);
  // 없어진 책은 버린다. 그 책을 읽은 장수는 포인트를 돌려받는다
  for (const [k, known] of [['at', BOOK], ['lay', SCROLL]]) for (const c in l[k]) if (!known[l[k][c]] || !CASTLE[c]) delete l[k][c];
  s.books = s.books.filter(b => BOOK[b]); s.scrolls = s.scrolls.filter(x => SCROLL[x]); for (const id in s.officers) { const o = s.officers[id]; if (o.book && !BOOK[o.book.id]) delete o.book; if (o.form && !SCROLL['form-' + o.form]) delete o.form; }
  const first = c => (s.day ? c.f : s.castles[c.id].f) === s.player, own = CASTLES.filter(first).map(c => c.id), far = {}; for (const c of own.length ? own : [CASTLES[0].id]) for (const x of reach(c)) far[x.id] = Math.min(far[x.id] ?? 1e9, x.days);
  const open = CASTLES.filter(c => !first(c) && !c.gate).map(c => c.id).sort((a, b) => (far[a] ?? 1e9) - (far[b] ?? 1e9) || (a < b ? -1 : 1)), size = o => o[s.map] ?? o.wide;
  const bare = () => open.filter(c => !l.at[c]), empty = () => { const e = bare().filter(c => !l.lay[c]), none = e.filter(c => !(s.finds[c] || []).length); return none.length >= 6 ? none : e; };
  const once = (key, things, into, free) => { if (l.done[key] || !things.length) return; lay(s, things, into, free); l.done[key] = 1; };
  once('books', draw(s, BOOKS.filter(b => !b.rare), size(B.MANY)), l.at, bare); once('rare', draw(s, BOOKS.filter(b => b.rare), size(B.RARE)), l.at, bare);
  once('tally', mix(s, 'tally', SCROLLS.filter(x => x.kind === 'tally'), x => x.id).slice(0, B.TALLY), l.lay, empty); once('form', mix(s, 'form', SCROLLS.filter(x => x.kind === 'form'), x => x.id), l.lay, empty);
}

// ── 소문 ──
// 관문 너머의 성도 이웃으로 친다
const isNear = (s, c) => s.castles[c].f === s.player || NEXT[c].some(x => s.castles[x.id].f === s.player);
// 아직 찾지 못한 책을 지금 우리 땅에서 가까운 차례로 [{ c 성, id }]
function hidden(s) {
  const l = s.lore, far = {}; for (const c of castlesOf(s, s.player)) for (const x of reach(c)) far[x.id] = Math.min(far[x.id] ?? 1e9, x.days);
  return Object.entries(l.at).map(([c, id]) => ({ c, id })).sort((a, b) => (far[a.c] ?? 1e9) - (far[b.c] ?? 1e9) || (a.c < b.c ? -1 : 1));
}
// 길손의 소문: 한 해에 한 번, 가장 가까운 책부터. 먼 곳이면 고장만, 우리 땅이거나 바로 이웃이면 성까지
export function loreDay(w) {
  const s = w.s, l = s.lore; if (l.last === s.year || s.day % 360 !== B.DAY[0] + hash(s.seed, 'talk', s.year) % (B.DAY[1] - B.DAY[0])) return;
  const x = hidden(s).find(x => !l.told[x.id]); if (!x) return; const near = isNear(s, x.c), text = near ? L.heardCastle(s, x.c, x.id, false) : L.heardLand(s, x.c, x.id);
  l.last = s.year; l.told[x.id] = near ? 2 : 1; l.since[x.id] = s.year; w.tell('book', text, { castle: near ? x.c : null, big: true }); w.emit({ t: 'lore', castle: near ? x.c : null, text });
}
// 1월: 고장만 알던 책 가운데 하나가 어느 성인지 들린다. 돌려주는 글은 새해 편지에 적힌다(소식에는 따로 남기지 않는다. 들은 소문은 '보물과 책'에 모여 있다)
export function loreJanuary(w) {
  const s = w.s, l = s.lore, x = hidden(s).find(x => l.told[x.id] === 1 && (l.since[x.id] < s.year || isNear(s, x.c))); if (!x) return [];
  l.told[x.id] = 2; return [L.heardCastle(s, x.c, x.id, true)];
}
// 그 성에 대해 들은 말. 없으면 ''. 우리 성이 아니어도 소문은 소문이다
export function loreText(s, castle) {
  const l = s.lore, id = l.at[castle]; if (!id) return ''; const k = l.tries[castle]?.n || 0; return k ? L.nearly(k) : l.told[id] === 2 ? L.atCastle(s, castle, id) : l.seen[castle] ? L.seenHere() : '';
}
export const estLore = (s, castle, r) => (loreText(s, castle) ? L.estSeek(r) : '');
// 들은 소문을 모두, 우리 땅에서 가까운 차례로 [{ about 무엇을 적은 책인지|null 모름, castle 성까지 알면 그 성|null, land 고장, year 들은 해, close 헛걸음한 해의 수, mine 우리 성인지 }].
// 책의 이름은 찾기 전에는 아무도 모른다. 못 읽을 옛 글만 나온 성은 about이 없다
export function heardOf(s) {
  const l = s.lore; return hidden(s).flatMap(({ c, id }) => { const known = l.told[id] === 2, v = { land: regionOf(c), year: l.since[id] || null, close: l.tries[c]?.n || 0, mine: s.castles[c].f === s.player };
    return [...(l.told[id] ? [{ ...v, about: BOOK[id].about, castle: known ? c : null, mine: known && v.mine }] : []), ...(l.seen[c] && !known ? [{ ...v, about: null, castle: c, year: null }] : [])]; });
}

// ── 수색 ──
const wit = b => (b.rare ? B.INT_RARE : B.INT);
// 쉬움의 추천이 쓴다: 우리 성에 책이 있다고 들었으면 그것을 알아볼 지력, 아니면 0
export const loreWit = (s, castle) => { const l = s.lore, id = l.at[castle]; return id && s.castles[castle].f === s.player && (l.told[id] === 2 || l.tries[castle]) ? wit(BOOK[id]) : 0; };
// 우리 장수가 그 성에 숨은 병부나 진법서가 있다는 소문을 듣는지. 보물의 소문과 같은 말로 들린다
export const layAt = (s, castle) => s.castles[castle].f === s.player && !!s.lore?.lay[castle];
// 우리 장수 id가 수색하러 간 성에서 겪는 일. { book, text } 책을 찾음 · { scroll, text } 병부나 진법서를 찾음 · { hint, say } 빈손이면 덧붙일 글과 그때 할 말(data/lines-book.js의 칸)
export function seekLore(w, id, castle) {
  const s = w.s, l = s.lore, k = l.at[castle], int = statsOf(s, id).int, tip = w.difficulty === 0; let hint = '', say = null;
  if (k && int >= wit(BOOK[k])) {
    const t = l.tries[castle], again = t && t.year === s.year, was = t ? t.n - (again ? 1 : 0) : 0;
    if (frac(s.seed, 'book', s.year, castle, id) < Math.min(B.FIND_TOP, B.FIND + B.FIND_UP * was)) {
      delete l.at[castle]; delete l.tries[castle]; delete l.seen[castle]; s.books.push(k); l.found.push({ id: k, by: id, castle, year: s.year }); return { book: k, text: L.foundBook(s, castle, id, k, tip) };
    }
    if (!again) { l.tries[castle] = { n: was + 1, year: s.year }; hint = L.trace(was + 1); say = 'bookNear'; if (!l.told[k]) l.since[k] = s.year; l.told[k] = 2; }      // 자취를 찾았으면 어느 성인지 안 것이다
  } else if (k) { hint = L.unread(); say = 'bookOdd'; if (l.told[k] !== 2) l.seen[castle] = 1; }
  const x = l.lay[castle];
  if (x && frac(s.seed, 'scroll', s.year, castle, id) < T.FIND_ITEM + int * T.FIND_ITEM_INT) { delete l.lay[castle]; s.scrolls.push(x); l.found.push({ id: x, by: id, castle, year: s.year }); return { scroll: x, text: L.foundScroll(castle, id, x, tip) }; }
  return { hint, say };
}

// ── 읽기, 병부와 진법서 쓰기 ──
const able = (s, id) => { const o = s.officers[id]; return serves(o) && o.f === s.player; };
export const whyNotRead = (s, id, book) => { const o = s.officers[id], k = !able(s, id) ? 'away' : whyRead(id, o, BOOK[book]); return k ? { key: k, why: k === 'read' ? L.hasRead(o.book.id) : L.NOT[k] } : { key: null, why: '' }; };
export const whyNotUse = (s, id, it) => { const o = s.officers[id], x = SCROLL[it], k = !able(s, id) ? 'away' : x.kind === 'tally' ? (troopOf(id, o) === x.troop ? 'same' : null) : o.form ? 'form' : null; return { key: k, why: k ? L.NOT[k] : '' }; };
// 책이나 병부를 받을 수 있는 차례로 우리 장수 모두 [{ id, key, why }]. 받을 수 있는 사람이 먼저고, 그 안에서는 이름난 차례
export function takersOf(s, it) {
  const f = BOOK[it] ? whyNotRead : whyNotUse, ids = byRank(s, rosterOf(s).filter(id => able(s, id))).map(id => ({ id, ...f(s, id, it) })); return [...ids.filter(x => !x.key), ...ids.filter(x => x.key)];
}
// 한 장수는 평생 한 권만 읽는다. 읽은 것은 되돌릴 수 없다
export function readBook(w, book, id) {
  const s = w.s, no = why => ({ ok: false, why, line: '' }); if (!BOOK[book] || !s.books.includes(book)) return no(L.NOT.gone); if (!s.officers[id]) return no(L.NOT.away);
  const x = whyNotRead(s, id, book); if (x.key) return no(x.why); s.books = s.books.filter(b => b !== book); s.officers[id].book = { id: book, n: 0, on: false, year: s.year };
  addLoyal(s, id, T.LOYAL_ITEM); const line = L.didRead(id, book); w.tell('gift', line, { who: [id] }); return { ok: true, why: '', line };
}
export function useScroll(w, it, id) {
  const s = w.s, no = why => ({ ok: false, why, line: '' }), k = s.scrolls.indexOf(it); if (!SCROLL[it] || k < 0) return no(L.NOT.gone); if (!s.officers[id]) return no(L.NOT.away);
  const x = whyNotUse(s, id, it); if (x.key) return no(x.why); s.scrolls.splice(k, 1); const o = s.officers[id], d = SCROLL[it];
  if (d.kind === 'tally') { if (d.troop === OFFICER[id].troop) delete o.troop; else o.troop = d.troop; } else o.form = d.form;
  const line = L.didUse(id, it); w.tell('gift', line, { who: [id] }); return { ok: true, why: '', line };
}

// ── 칸에 세우기 ──
// 같은 칸의 두 무장기 가운데 하나를 고른다. on이 true면 책의 무장기. 배운 것만 세울 수 있고, 싸우는 동안이 아니면 언제든 바꾼다
export function lightBook(s, id, on) {
  const o = s.officers[id], b = o && tomeOf(o), no = (key, why) => ({ ok: false, key, why }); if (!o || o.f !== s.player || o.state === 'dead' || !b) return no('gone', L.NOT.gone);
  if (on ? !(o.book.n > 0) : !((o.arts || [])[b.slot] > 0)) return no('none', L.NOT.none); if (on && !fits(id, o, b)) return no('lost', L.NOT.lost[b.need]);
  o.book.on = !!on; return { ok: true, key: null, why: '', id, slot: b.slot, on: standing(id, o) };
}
// 화면이 한꺼번에 읽는 것: 찾은 책과 병부, 누가 무엇을 읽었는지, 들은 소문
export function loreView(s) {
  const f = Object.fromEntries(s.lore.found.map(x => [x.id, x]));
  return {
    books: s.books.map(id => ({ ...BOOK[id], from: f[id] || null })), scrolls: s.scrolls.map(id => ({ ...SCROLL[id], from: f[id] || null })), found: s.lore.found.filter(x => BOOK[x.id]).length,
    read: rosterOf(s).filter(id => s.officers[id].book && s.officers[id].f === s.player && s.officers[id].state !== 'dead').map(id => ({ who: id, ...BOOK[s.officers[id].book.id], year: s.officers[id].book.year, from: f[s.officers[id].book.id] || null })), heard: heardOf(s),
  };
}
