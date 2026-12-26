// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 비법서와 병부의 그림과 작은 조각들. 규칙은 world/books.js, 자료는 data/books.js, 모습은 bookparts.css(이름은 모두 bk-로 시작한다).
//   cover(책이나 병부, 너비)      비법서와 진법서는 실로 꿰맨 책(표지에 그 무장기나 진법의 그림), 병부는 호랑이 부절 한 쌍과 어느 병사인지 알리는 둥근 패
//   bookMark(장수의 상태)         읽은 책을 알리는 작은 표시 '책 ‹낙뢰›'. 읽은 책이 없으면 null
//   pair({ key, a, b, … })       한 칸에 선 두 무장기를 바꾸는 짝. 무장기 화면과 '보물과 책'이 함께 쓴다
//   unroll(안에 그릴 것들)         두루마리가 오른쪽에서 왼쪽으로 펼쳐진다. 1초 남짓이고, done()을 부르면 곧바로 다 펼친 모습이 된다
//   booksBadge(ctx, { onclose })  아직 주지 않은 책과 병부가 있으면 누르는 단추, 없으면 null
//   wordOf(장수, 칸, 씨앗)        책에 얽힌 장수의 한마디(data/lines-book.js의 칸). 말이 아직 없으면 null
//   foundWord(판의 상태, 찾은 것, 찾은 장수)  찾아낸 장수의 한마디. 책과 진법서는 bookFound, 병부는 tallyFound
import { h, han, icon, keycap } from './kit.js';
import { skillIcon, ico, LINES } from './menuparts.js';
import { SKILLS } from '../data/skills.js';
import { TROOP } from '../data/officers.js';
import { BOOK, SCROLL, FORMS, bookName, bookTitle } from '../data/books.js';
import { hash } from '../world/rand.js';

await new Promise(ok => { const href = new URL('./bookparts.css', import.meta.url).href; if (document.querySelector(`link[href="${href}"]`)) return ok(); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = l.onerror = ok; document.head.append(l); });

// 갈래마다 표지의 비단 빛깔
const CLOTH = { blade: '#6f2a20', spear: '#2b4a66', guard: '#5d4a2a', brute: '#6a3a1c', rider: '#4b3f2c', archer: '#3b5531', sage: '#2f4f5e', schemer: '#523058', civil: '#61552c', beauty: '#74324c', mystic: '#2d5145', nanman: '#5a4119' }, FORM = '#3a3f58', RARE = '#8a6a1f';
// 실로 꿰맨 등: 옛 책은 오른쪽을 꿰맨다. 안에 든 그림의 너비는 --bkw로 셈한다(그림 조각이 제 --w를 따로 쓴다)
const STITCH = `<svg viewBox="0 0 30 40" preserveAspectRatio="none"><path d="M25.600 0V40M25.600 4H30M25.600 13.300H30M25.600 26.700H30M25.600 36H30" fill="none" stroke="#e9d9b0" stroke-width=".55"/></svg>`;
export function cover(id, w = '8rem', cls = '') {
  const b = BOOK[id], x = SCROLL[id], C = cls ? '.' + cls : ''; if (x?.kind === 'tally') return h('span.bk-tally' + C, { 'aria-hidden': 'true', style: { '--w': w } }, ico('ui-tally', 'var(--bkw)', '符'), h('i', icon('troop-' + x.troop, 'calc(var(--bkw) * .42)')));
  const name = b ? SKILLS[b.skill].name : FORMS[x.form].name; return h('span.bk-cover' + (b?.rare ? '.rare' : '') + C, { 'aria-hidden': 'true', style: { '--w': w, '--cl': b?.rare ? RARE : b ? CLOTH[b.kit] || FORM : FORM } }, h('i.st', { html: STITCH }), h('b' + (name.length > 5 ? '.long' : ''), name), h('i.em', b ? skillIcon(b.skill, 'calc(var(--bkw) * .44)') : ico('form-' + x.form, 'calc(var(--bkw) * .44)')));
}
// 같은 일에는 늘 같은 말을 고른다: 화면을 다시 그려도 말이 바뀌지 않는다
export const wordOf = (id, key, seed = '') => { const l = LINES?.LINES?.[id]?.[key] || LINES?.COMMON?.[key]; return Array.isArray(l) ? l[hash(id, key, seed) % l.length] || null : l || null; };
// 제 말은 목록의 맨 앞에 있다: 처음 찾았을 때는 제 말을 하고, 다음에 또 찾으면 다른 말을 한다
export const foundWord = (s, id, by) => { const kin = x => !!SCROLL[x]?.troop === !!SCROLL[id]?.troop, n = s.lore.found.filter(f => f.by === by && kin(f.id)).findIndex(f => f.id === id); return LINES?.speak?.(by, SCROLL[id]?.troop ? 'tallyFound' : 'bookFound', Math.max(0, n)) || null; };
export const bookMark = (o, cls = '') => (o?.book && BOOK[o.book.id] ? h('span.bk-mark' + (cls ? '.' + cls : ''), { tip: `<b>${bookName(o.book.id)}</b> ${o.book.year}년에 읽음` }, h('i', '책'), h('b', bookTitle(o.book.id))) : null);

// ── 한 칸의 두 무장기 ── 왼쪽이 제 것, 오른쪽이 책의 것(책갈피가 달려 있다). 글쇠는 지금 쓰는 쪽에 걸려 있고, 다른 쪽을 누르면 글쇠가 그리로 건너간다.
// 말로 가르치지 않아도 보이게 한다: 쓰는 쪽은 크고 환하고, 쉬는 쪽은 작고 어둡다. set(책의 것이 섰는지, 지금 보는 쪽, [{ n 단계, why 쓸 수 없는 까닭 }, …])
const TURN = '<svg viewBox="0 0 40 28"><path d="M4 9H31M25 3l7 6-7 6M36 19H9M15 13l-7 6 7 6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export function pair({ key, a, b, w = '6.6rem', onpick = null, live = true }) {
  const one = [a, b].map((k, i) => { const cap = h('span.cap'), e = h((onpick ? 'button' : 'div') + '.bk-one', onpick ? { type: 'button', 'data-feel': 'none', 'data-side': i, onclick: ev => { ev.stopPropagation(); onpick(i === 1); } } : {}, h('span.pc', skillIcon(k, w), h('span.lit', skillIcon(k, w)), i ? h('i.slip', { 'aria-hidden': 'true' }, '책') : null), cap); return { e, cap, k }; });
  const box = h('div.bk-pair', { role: 'group', 'aria-label': '한 칸의 두 무장기', style: { '--pw': w } }, one[0].e, h('i.turn', { 'aria-hidden': 'true', html: TURN }), one[1].e, h('i.at', { 'aria-hidden': 'true' }, keycap(key)));
  box.pic = i => one[i].e.querySelector('.pc'); box.side = i => one[i].e;
  box.set = (lit, see, st, caps) => {
    box.classList.toggle('r', !!lit); one.forEach(({ e, cap, k }, i) => {
      const on = !!lit === (i === 1), { n, why } = st[i]; e.classList.toggle('on', on && n > 0); e.classList.toggle('see', !!see === (i === 1)); e.classList.toggle('no', !n); e.classList.toggle('lost', !!why); const can = live && !on && n > 0 && !why; e.classList.toggle('can', can);
      cap.textContent = caps ? caps[i] : on && n ? '쓰는 중' : why || (!n ? '안 배움' : live ? '바꾸기' : '쉬는 중'); if (onpick) { e.setAttribute('aria-pressed', String(on && n > 0)); e.setAttribute('aria-label', `${SKILLS[k].name}, ${cap.textContent}`); }
    }); return box;
  };
  return box;
}

// ── 두루마리 ── 창(win)과 종이(sheet)를 거꾸로 밀어, 종이는 제자리에 있고 드러나는 만큼만 넓어지게 한다
export function unroll(kids, cls = '') { const e = h('div.bk-roll' + (cls ? '.' + cls : ''), h('div.bk-win', h('div.sheet.parch', kids)), h('i.rod.r', { 'aria-hidden': 'true' }), h('i.rod.l', { 'aria-hidden': 'true' })); e.done = () => e.classList.add('now'); return e; }

// 아직 주지 않은 것이 있다고 알리는 단추. 모습은 '찍을 포인트'와 같다
export const waitingOf = w => { const s = w?.s; return s ? { books: (s.books || []).length, scrolls: (s.scrolls || []).length } : { books: 0, scrolls: 0 }; };
export function booksBadge(ctx, { onclose } = {}) {
  // 지도 위에서는 '찍을 포인트'와 나란히 서므로 이름은 짧게 한다. 책이 있으면 책만 세고, 병부는 설명에 적는다
  const { books: b, scrolls: x } = waitingOf(ctx.world); if (!b && !x) return null; const form = (ctx.world.s.scrolls || []).filter(k => SCROLL[k]?.form).length, n = b + form, tally = x - form, all = [b && `비법서 ${b}권`, form && `진법서 ${form}권`, tally && `병부 ${tally}개`].filter(Boolean).join(', ');
  return h('button.ar-badge.bk-badge', { type: 'button', 'data-feel': 'open', tip: `${all}. 받을 장수 고르기`, 'aria-label': `${all}, 받을 장수 고르기`, onclick: async () => { const r = await ctx.open('relics', { tab: b ? 'book' : 'tally' }); onclose?.(r); } }, ico(n ? 'ui-book' : 'ui-tally', '2.1rem', n ? '書' : '符'), h('span', n ? '새 책' : '새 병부'), h('b.num', String(n || tally)));
}
export { bookName, bookTitle };
// 소문이 적힌 줄을 가리키면 나오는 말: 처음 듣는 사람에게 비법서가 무엇인지
export const TOME_TIP = '<b>비법서</b> 장수에게 무장기 하나를 더 가르치는 책. 숨은 성이 우리 것이면 1월에 수색으로 찾을 수도 있음';
export const troopName = k => TROOP[k]?.short || '', seal = c => h('i.bk-seal', { 'aria-hidden': 'true' }, han(c));
