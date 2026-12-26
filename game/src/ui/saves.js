// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 저장과 불러오기 창. 왼쪽은 저절로 남은 것, 오른쪽은 직접 저장하는 여섯 칸.
//   params.mode: 'load'면 불러오기만. done({slot})은 '이 저장을 불러 주세요', done(null)은 그냥 닫기. 실제로 불러오는 일은 부른 쪽이 한다.
import { h, button, flag, han, head, win, feel } from './kit.js';
import { screen, pic, lock, once, ago, places, savedBy, toast, ask } from './menuparts.js';

const HAND = [1, 2, 3, 4, 5, 6], ORDER = ['battle', 'auto-1', 'auto-2', 'auto-3'], NUM = '一二三四五六', ALL = 30;       // 성의 수를 적지 않은 예전 저장이 성을 모두 가졌는지 보는 값(207년의 천하). 예전의 작은 천하는 성이 열 곳뿐이라 여기서는 가리지 않는다
const when = s => (s.year ? `${s.year}년 ${s.month}월${s.day ? ` ${s.day}일` : ''}` : ''), NOTE = { '1월': '성을 돌보기 전', '1월을 마치고': '성을 돌본 뒤', '전투를 마치고': '전투를 마친 뒤', '싸우는 중': '싸우던 중', '나가기 전': '처음 화면으로 나가기 전', '전투 직전': '' };
// 그때의 형편 한 줄
const state = x => (x.castles === 0 ? '마지막 성을 잃은 뒤' : x.castles >= (x.all || ALL) ? '천하를 통일한 뒤' : [x.castles != null ? places(x.castles) : '', NOTE[x.note] ?? x.note ?? '', x.slot === 'battle' ? '전투 직전' : ''].filter(Boolean).join(' · '));

export function open(host, ctx, params = {}) {
  const done = once(v => params.done?.(v)), can = !!ctx.world && params.mode !== 'load', auto = h('div.list', { 'data-nav': '' }), hand = h('div.list', { 'data-nav': '' }); let busy = false;
  const s = screen(host, 'saves', { over: true, label: can ? '저장과 불러오기' : '불러오기', back: () => done(null) });

  async function load(x) {
    if (busy) return; if (ctx.world && !await ask(ctx, { title: '이 저장으로 돌아가기', text: '저장하지 않은 일은 사라짐', yes: '돌아가기', no: '그대로 있기', danger: true })) return;
    const w = ctx.world; done({ slot: x.slot });
    if (w) setTimeout(() => { if (ctx.world === w) toast(ctx, '여기서는 바로 불러오지 못함. 처음 화면의 불러오기에서 가능', 'bad'); }, 5000);   // 부른 쪽이 불러오지 않았을 때만
  }
  async function write(slot, old) {
    if (busy) return; if (old && !await ask(ctx, { title: '이 칸에 덮어쓰기', text: `${savedBy(old).name} ${when(old)} 저장이 사라지고, 지금 천하가 남음`, yes: '덮어쓰기', no: '그만두기', danger: true })) return;
    busy = true; let ok = false; try { ok = await ctx.saves.save(slot) !== false; } catch (e) { console.warn(e); } busy = false; if (s.dead) return;
    if (ok) await fill(slot); else toast(ctx, '저장하지 못함. 잠시 뒤 다시 누르기', 'bad');
  }
  const mark = x => (x.slot.startsWith('slot-') ? han(NUM[x.slot.slice(5) - 1]) : han(x.slot === 'battle' ? '戰' : '自'));
  const card = x => h('button.m-save', { type: 'button', 'data-slot': x.slot, 'data-feel': 'confirm', onclick: () => load(x) }, h('span.no', mark(x)), pic(savedBy(x).lord, { w: '4.4rem', name: false, color: savedBy(x).color }),
    h('span.what', h('b', flag(x.lord, { w: '1.5rem', map: x.map || 'wide' }), savedBy(x).name, h('i', when(x))), h('span', state(x)), h('span.ago', ago(x.when))), h('span.go', '불러오기'));
  function row(n, x) {
    if (x) return h('div.slotrow', card(x), can ? button('덮어쓰기', () => write('slot-' + n, x), { kind: 'ghost', slim: true, feel: 'open' }) : null);
    const b = h('button.m-save.blank', { type: 'button', 'data-feel': 'confirm', onclick: () => write('slot-' + n) }, h('span.no', han(NUM[n - 1])), h('span.what', h('b', '빈자리')), can ? h('span.go', '여기에 저장') : null);
    if (!can) { lock(b, ctx.world ? '여기에는 저장한 것이 없음' : '아직 저장한 것이 없음'); b.tabIndex = -1; } return h('div.slotrow', b);
  }

  async function fill(fresh) {
    let all = []; try { all = await ctx.saves.list() || []; } catch (e) { console.warn(e); toast(ctx, '저장한 것을 읽지 못함', 'bad'); } if (s.dead) return;
    const A = all.filter(x => ORDER.includes(x.slot)).sort((a, b) => b.when - a.when), got = n => all.find(x => x.slot === 'slot-' + n), any = HAND.some(got);
    auto.replaceChildren(...(A.length ? A.map(card) : [h('p.none', '아직 없음. 전투 앞뒤와 1월마다 저절로 남음')]));
    hand.replaceChildren(...(can || any ? HAND.map(n => row(n, got(n))) : [h('p.none', '아직 없음. 천하 지도에서 저장을 누르면 여기에 남음')]));
    s.el.querySelector('.m-keep')?.classList.toggle('bare', !can && !any && !A.length);      // 저장이 하나도 없으면 창을 작게
    if (!s.top()) return; const f = fresh ? hand.querySelector(`[data-slot="${fresh}"]`) : can ? hand.querySelector('button.blank') || hand.querySelector('.slotrow > .btn') : s.el.querySelector('button.m-save:not([aria-disabled="true"])'); (f || s.el.querySelector('.win-x'))?.focus({ preventScroll: true }); if (fresh && f) feel.stamp(f, '記');
  }
  auto.append(h('p.none', '저장한 것을 찾는 중')); s.el.append(win(can ? '저장과 불러오기' : '불러오기', { han: '記錄', veil: false, cls: 'm-keep', onclose: () => done(null) }, h('p.sub', can ? '지금 천하를 저장하거나, 저장한 때로 돌아가기' : '돌아갈 때 고르기'),
    h('div.halves', h('section', head('자동 저장', '저절로 남겨 둔 것'), auto), h('section', head('직접 저장', can ? '빈자리를 누르면 지금 천하를 저장함' : null), hand))));
  fill(); return { el: s.el, close: s.close };
}
