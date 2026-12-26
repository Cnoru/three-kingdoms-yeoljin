// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 진 짜기: 싸우기 전에 병사들을 25명쯤의 부대로 나누어 어디에 어떤 대열로 세울지 정한다. 전투 준비, 판 사이, 연습 전투, 전투 실험장에서 연다.
//   const r = await ctx.open('planpage', { who: [{ id, troop, men, post, form 익힌 진법 }, …], faction, land: 'ford', keep: false, note: '첫 판', plan, solo, at: 부대를 골라 둘 장수(0, 1), foe: { faction, who, plan, rough: 병사의 수를 어림으로, was: 지난 판의 진, dark: 누가 나올지 모름 } | null, advice: { style, why } | null })
//   who에 id 없이 { name, troop, men }만 있으면 장수 없는 무리다(실험장의 병사들). title: 오른쪽 칸들의 이름 { foe: '적의 진', army: '우리 군대' }
//   r = { plan, post: { 장수: 'front' | 'rear' } } 또는 null(그만둠). 진의 모양과 규칙은 battle/plan.js, 판은 planboard.js, 고치는 셈은 planedit.js.
// 간직한 진(내 진)은 천하와 따로 설정에 남는다(settings.plans = [{ name, plan }], 열둘까지).
import { h, button, keycap, han, face, ask, tip, josa, flag, iconUrl, comma } from './kit.js';
import { feel } from './feel.js';
import { shell, scope, isTop, typing, enter, about } from './worldparts.js';
import { OFFICER, TROOP } from '../data/officers.js';
import { FACTIONS, TERRAIN, lookOf } from '../data/world.js';
import { FORMS } from '../data/books.js';
import { zoneOf, KINDS, STYLES } from '../battle/plan.js';
import * as C from '../battle/const.js';
import { Edit, keyOf, OFF, ownOf, shapeOf } from './planedit.js';
import { Board, signOf, rowText, kindName, KIND, COUNT as N } from './planboard.js';
import { landName, ART } from './planart.js';
import { MOST, card, styleCards, light, plansOf, freeName, sameAs, thumb, glide } from './plancards.js';
import * as P from './hud-parts.js';

const nameOf = o => o?.name || OFFICER[o?.id]?.name || '병사들', ofMen = o => (o.id ? nameOf(o) + '의 병사들' : nameOf(o)), short = k => KIND[k], both = L => L.map(short).reduce((a, x) => (a ? `${josa(a, '과/와')} ${x}` : x), '');
const MASTER = C.MASTER || { wonjin: ['ring'], bongsi: ['wedge'], guhaeng: ['all'] }, giftOf = o => (FORMS[o?.form] && MASTER[o.form] ? { shape: MASTER[o.form][0], ...FORMS[o.form] } : null), gifted = (o, shape) => { const g = giftOf(o); return g && (g.shape === 'all' || g.shape === shape) ? g : null; };
// ── 고르는 것들이 하는 일. 엔진이 셈하는 사실만 적는다 ──
const SHAPE = { rows: ['줄지어', '옆으로 늘어서 넓게 막음'], box: ['네모', '앞뒤와 양옆이 고르게 두꺼움'], wedge: ['쐐기', '처음 부딪칠 때 힘껏 밀고 들어감. 옆이 약함'], ring: ['둥글게', '옆과 뒤에서 와도 굳게 버팀. 걸음이 느림'] };
const GAP = [['촘촘히', '붙으면 잘 버팀. 화살과 무장기에는 더 많이 쓰러짐'], ['보통', '어느 쪽으로도 치우치지 않음'], ['넓게', '화살과 무장기에 덜 쓰러짐. 붙으면 덜 버팀']];
const LAND = {      // 이 땅에서 달라지는 점. [성을 칠 때, 지킬 때]
  bow: { forest: '숲에서는 화살이 나무에 많이 걸림', ford: '물에 든 적은 화살에 더 많이 쓰러짐', bridge: '강물에 든 적은 화살에 더 많이 쓰러짐', gate: ['성문에서는 활이 조금 약함', '해자에 든 적은 화살에 더 많이 쓰러짐'], street: '좁은 거리에서는 활이 조금 약함' },
  sword: { forest: '숲에서 더 잘 싸움', bridge: '다리에서 더 잘 싸움', gate: '성문에서 더 잘 싸움', street: '좁은 거리에서 더 잘 싸움' },
  spear: { ford: '여울에서 더 잘 싸움', forest: '숲에서는 긴 창이 나무에 걸림', bridge: '다리에서는 조금 약함', gate: '성문에서는 조금 약함' },
};
const G = { undo: '<path d="M15 8 6 17l9 9M7 17h20a11 11 0 0 1 0 22H16" />', redo: '<path d="M33 8l9 9-9 9M41 17H21a11 11 0 0 0 0 22h11" />', flip: '<path d="M16 41V8M8 16l8-9 8 9M33 7v33M25 32l8 9 8-9" />', twin: '<path d="M4 24h40" stroke-dasharray="4 4"/><path d="M14 17V5M8 11l6-6 6 6M34 17V5M28 11l6-6 6 6M14 31v12M8 37l6 6 6-6M34 31v12M28 37l6 6 6-6" />', home: '<path d="M6 24 24 8l18 16M12 20v20h24V20" />', save: '<path d="M24 7v24M14 22l10 10 10-10M7 33v8h34v-8" />', x: '<path d="M12 12l24 24M36 12 12 36" />' };
const ico = k => h('i.pl-ic', { 'aria-hidden': 'true', html: `<svg viewBox="0 0 48 48">${G[k]}</svg>` });

export async function open(host, ctx, p) {
  await P.css('planpage.css'); const sc = scope(), S = ctx.settings || {}, plans = plansOf(S), color = p.color || lookOf(p.faction)?.color || FACTIONS[p.faction]?.color || '#c9a45c', keep = !!p.keep, land = p.land || 'plain', zone = zoneOf(land, keep), far = zoneOf(land, land === 'gate' && !keep), E = new Edit({ who: p.who, zone, plan: p.plan, solo: p.solo }); let over = false, namer = null;
  const board = new Board({ edit: E, faction: p.faction, color, land: landName(land, keep), gap: zone.front + far.front, master: q => { const g = gifted(E.who[q.k], q.shape); return g && g.shape !== 'all' ? g.name : null; }, room: () => { const r = parseFloat(getComputedStyle(document.documentElement).fontSize); return [4.1 * r, 25 * r, 10.1 * r, 0]; }, on: { pick: () => panel(), change: () => fresh(), wish: () => panel(), row: (keys, by, q) => row(keys, by, q) } });

  // ── 고친 뒤 ── what은 판에서 낼 느낌
  const fresh = what => { board.sync(); if (what) board.act(what, what === 'style' ? E.keys() : undefined); panel(); lightUp(); };
  const did = (r, what, el) => { if (r === null) { el ? feel.deny(el, '자리가 모자람') : board.no('자리가 모자람', E.squads[0]); return false; } if (!r) return false; fresh(what); return true; };
  const chosen = () => new Set(E.squads.map(keyOf)), need = el => { if (E.squads.length) return true; feel.deny(el || null, '부대를 먼저 고름'); if (!el) board.no('부대를 먼저 고름'); return false; };
  const kind = (k, el) => { if (!need(el)) return; const r = E.setKind(chosen(), k); if (r === false) { feel.say('ui-press'); return; } did(r, 'kind', el); };
  const shape = (s, el) => { if (!need(el)) return; const r = E.setShape(chosen(), s); if (r === false) { feel.say('ui-press'); return; } did(r, 'shape', el); };
  const gap = (g, el) => { if (!need(el)) return; const r = E.setGap(chosen(), g); if (r === false) { feel.say('ui-press'); return; } if (did(r, 'row', el)) feel.say('ui-toggle'); };
  function row(keys, by, q, el) { const L = E.placed.squads.filter(x => keys.has(keyOf(x))); if (!L.some(x => x.shape === 'rows')) { board.no('쐐기와 둥근 대열은 폭이 정해져 있음', q || L[0]); return; } const r = E.setRow(keys, by, 'row' + [...keys].join()); if (r === false) { feel.say('ui-deny', { gain: .5 }); return; } if (r === null) { el ? feel.deny(el, '자리가 모자람') : board.no('자리가 모자람', q || L[0]); return; } board.sync(); board.act('row', keys); feel.say('ui-step', { gain: .8, rate: by > 0 ? 1.12 : .92 }); panel(); lightUp(); }
  const nudge = (df, dz) => { const r = E.move(chosen(), df, dz, 'move'); if (r === null) board.no('자리가 모자람', E.squads[0]); else if (r) { board.sync(); feel.say('ui-step', { gain: .4 }); panel(); lightUp(); } };
  const auto = () => { if (!E.sel.size) return need(); if (did(E.auto([...E.sel]), 'shape')) return; };
  const undo = () => { if (E.undo()) { feel.say('ui-tab', { rate: .92 }); fresh(); } else feel.deny(bUndo, '되돌릴 것이 없음'); }, redo = () => { if (E.redo()) { feel.say('ui-tab', { rate: 1.08 }); fresh(); } else feel.deny(bRedo, '다시 할 것이 없음'); };
  const view = solo => { if (E.solo === solo) return; E.solo = solo; E.sel.clear(); E.look(); board.sync(); feel.say('ui-tab'); tabs(); cards(); panel(); lightUp(); };

  // ── 위 ──
  const act = (g, name, fn, tipText, k) => tip(h('button.pl-act', { type: 'button', 'aria-label': name, 'data-feel': 'none', onclick: () => fn() }, ico(g), h('span', name)), `<b>${name}</b>${tipText ? '<br>' + tipText : ''}${k ? `<br>${k}` : ''}`);
  const bUndo = act('undo', '되돌리기', undo, '', 'Ctrl + Z'), bRedo = act('redo', '다시', redo, '', 'Ctrl + Y'), bFlip = act('flip', '위아래 뒤집기', () => did(E.flip(), 'style'), '위쪽과 아래쪽을 맞바꿈');
  const from = () => { const s = [...E.sel][0]; return s === undefined ? 0 : s >= OFF ? s - OFF : s >> 3; }, bTwin = E.duo ? act('twin', '마주 보게 똑같이', () => { const k = from(); if (E.solo) return feel.deny(bTwin, '둘이 함께 나설 때의 일'); did(E.twin(k), 'style', bTwin); }) : null; if (bTwin) tip(bTwin, () => `<b>마주 보게 똑같이</b><br>${josa(nameOf(E.all[from()]), '이/가')} 선 모양을 ${nameOf(E.all[1 - from()])}에게도`);
  const bHome = act('home', '처음으로', () => { if (!did(E.reset(), 'style')) feel.deny(bHome, '아직 고친 것이 없음'); }, '이 화면을 열었을 때의 진으로');
  const tabBox = h('div.tabs.pl-tabs', { role: 'tablist' }), tabs = () => { if (!E.duo) return; tabBox.replaceChildren(...[[false, '둘이 함께'], [true, '혼자 남았을 때']].map(([v, t]) => h('button.tab' + (E.solo === v ? '.on' : ''), { type: 'button', role: 'tab', 'aria-selected': E.solo === v, 'data-feel': 'none', tip: v ? '함께 나선 장수가 물러나 한 명만 싸울 때의 진' : '두 장수가 함께 싸울 때의 진', onclick: () => view(v) }, t))); };
  const shut = h('button.win-x.pl-x', { type: 'button', 'aria-label': '닫기', 'data-feel': 'none', tip: '고치지 않고 돌아가기 (Esc)', onclick: () => leave() });
  const top = h('header.pl-top', h('h1', '진 짜기'), h('span.pl-where', h('i', { style: { backgroundImage: `url("${iconUrl('terrain-' + land)}")` } }), h('b', TERRAIN[land]?.name || ''), p.note ? h('small', p.note) : null), tabBox, h('div.pl-acts', bUndo, bRedo, bFlip, bTwin, bHome));

  // ── 오른쪽: 적의 진, 고른 것, 이대로 ──
  const foe = p.foe ? h('section.pl-foe', h('div.head', h('span', p.title?.foe || (p.foe.was && p.foe.plan ? '적이 지난 판에 선 진' : '적의 진'))), h('div.pic' + (p.foe.plan ? '' : '.none'), p.foe.plan ? thumb({ plan: p.foe.plan, who: p.foe.who, zone: far, color: lookOf(p.foe.faction)?.color, foe: true, w: 22.6, h: 9, off: !p.foe.dark && p.foe.who.some(o => o?.id) }) : h('p.pl-none', '아직 모름')), p.foe.dark ? null : h('div.ls', p.foe.who.filter(Boolean).map(o => h('p', h('b', nameOf(o)), h('span', `${short(ownOf(o))} ${p.foe.rough ? about(o.men) : comma(o.men) + '명'}`))))) : null;
  const pan = h('section.pl-pan'), go = button('이대로 세우기', () => finish(), { kind: 'main', big: true, key: 'Enter', feel: 'confirm' }), side = h('aside.pl-side', foe, pan, h('div.pl-go', go));
  const opt = (on, cls, fn, kids, tx) => { const e = h('button.pl-o' + (cls ? '.' + cls : '') + (on ? '.on' : ''), { type: 'button', role: 'radio', 'aria-checked': on, 'data-feel': 'none', onclick: () => fn(e) }, kids); if (tx) e.onmouseenter = e.onfocus = () => { note.textContent = tx; }, e.onmouseleave = e.onblur = () => { note.textContent = say0; }; return e; }; let say0 = '', shown = '';
  const note = h('p.pl-note'), how = L => h('ul.pl-how', L.map(([a, b]) => h('li', h('b', a), h('span', b))));
  function panel() {
    const L = E.squads, offs = [...E.sel].filter(k => k >= OFF).map(k => k - OFF), sig = JSON.stringify([L.map(q => [keyOf(q), q.kind, q.n, q.F, q.shape, q.seat.gap]), offs, offs.length ? E.all.map(o => o.post) : 0, offs.length ? E.placed.offs.map(o => o?.own) : 0, E.solo, L.length || offs.length ? 0 : E.count()]); if (sig === shown) return; shown = sig;
    const had = pan.contains(document.activeElement) ? [...pan.querySelectorAll('button')].indexOf(document.activeElement) : -1; pan.replaceChildren(...(L.length ? squadPanel(L) : offs.length ? offPanel(offs[0]) : armyPanel()).filter(Boolean)); if (had >= 0) pan.querySelectorAll('button')[had]?.focus({ preventScroll: true });
  }
  function squadPanel(L) {
    const n = L.reduce((a, q) => a + q.n, 0), one = L.length === 1 ? L[0] : null, kinds = new Set(L.map(q => q.kind)), sh = new Set(L.map(shapeOf)), gaps = new Set(L.map(q => q.seat.gap ?? 1)), own = new Set(L.map(q => ownOf(E.who[q.k]))), ks = [...new Set(L.map(q => q.k))], rows = L.filter(q => q.shape === 'rows'), Fs = new Set(rows.map(q => q.F)), k1 = kinds.size === 1 ? [...kinds][0] : null, ride = L.every(q => q.ride);
    const G = ks.length === 1 ? giftOf(E.who[ks[0]]) : null, inUse = G && L.some(q => gifted(E.who[q.k], q.shape));
    const here = k => { const v = LAND[k]?.[land]; return Array.isArray(v) ? v[keep ? 1 : 0] : v; }, kindSay = k => `${both(TROOP[k].beats.filter(x => KINDS.includes(x)))}에게 강함.${here(k) ? ' ' + here(k) + '.' : ''}${own.size === 1 && own.has(k) ? '' : ' 제 병종이 아니면 조금 약함.'}`; say0 = k1 ? kindSay(k1) : '여러 병종이 섞여 있음.'; note.textContent = say0;
    const count = h('b.n', rows.length ? (Fs.size === 1 ? `${rows[0].F}명` : '저마다') : '정해짐'), step = (by, t) => { const b = h('button.pl-st', { type: 'button', 'aria-label': by < 0 ? '한 줄에 한 명 적게' : '한 줄에 한 명 많게', 'data-feel': 'none', onclick: () => row(chosen(), by, null, b) }, t); if (!rows.length) { b.setAttribute('aria-disabled', 'true'); b.dataset.why = '쐐기와 둥근 대열은 폭이 정해져 있음'; b.onclick = () => feel.deny(b); } return b; };
    return [h('header', one ? signOf(one.kind, one.ride, '3.1rem') : h('i.pl-many', String(L.length)), h('div', h('h3', one ? `${kindName(one.kind, one.ride)} ${one.n}명` : `부대 ${N[L.length] || L.length} · ${n}명`), h('p', `${ks.length > 1 && ks.every(k => E.who[k].id) ? ks.map(k => nameOf(E.who[k])).join(', ') + '의 병사들' : ks.map(k => ofMen(E.who[k])).join(', ')}${one ? ' · ' + rowText(one) : ride ? ' · 말 탄 부대' : ''}`))),
      h('div.pl-f', h('span', '병종'), h('div.pl-os.k', { role: 'radiogroup', 'aria-label': '병종' }, KINDS.map((k, i) => opt(kinds.size === 1 && kinds.has(k), 'kd', el => kind(k, el), [h('em', String(i + 1)), P.pic('troop-' + k, '2.9rem', () => P.arm(k)), h('b', short(k)), h('small', own.has(k) ? '제 병종' : '')], kindSay(k))))), note,
      h('div.pl-f', h('span', '대열'), h('div.pl-os.s', { role: 'radiogroup', 'aria-label': '대열' }, Object.entries(SHAPE).map(([k, [t, d]]) => opt(sh.size === 1 && sh.has(k), 'sh', el => shape(k, el), [h('i.art', { html: ART[k] }), h('b', t), G?.shape === k ? h('i.gift') : null], d + '.' + (G?.shape === k ? `<br>${josa(nameOf(E.who[ks[0]]), '이/가')} 익힌 ${G.name}: 부대가 ${G.gain}.` : ''))))), G ? h('p.pl-gift' + (inUse ? '.on' : ''), h('b', `${josa(nameOf(E.who[ks[0]]), '이/가')} 익힌 ${G.name}`), h('span', `부대가 ${G.gain}`)) : null,
      h('div.pl-f', h('span', '간격'), h('div.pl-os.g', { role: 'radiogroup', 'aria-label': '간격' }, GAP.map(([t, d], i) => opt(gaps.size === 1 && gaps.has(i), 'gp', el => gap(i, el), [h('i.art', { html: ART['g' + i] }), h('b', t)], d + '.')))),
      h('div.pl-f.row', h('span', '한 줄에'), step(-1, '−'), count, step(1, '+'), tip(h('button.pl-auto', { type: 'button', 'data-feel': 'none', onclick: () => auto() }, '알아서 서기'), '알맞은 빈자리를 찾아 섬<br>Delete')), how([['오른쪽 버튼을 끌면', '땅에 그은 줄에 맞추어 섬'], ['오른쪽 버튼을 누르면', '그 자리로 감']])];
  }
  function offPanel(k) {
    const o = E.who[k], at = E.placed.offs[k]; say0 = o.post === 'front' ? '앞줄보다 먼저 적과 부딪침.' : '적장이 다가오기 어려움. 병사가 많이 줄면 앞으로 나섬.'; note.textContent = at.own ? '손으로 정한 자리에 섬.' : say0; const mine = E.keys(q => q.k === k), set = (v, el) => { if (o.post === v && !at.own) { feel.say('ui-press'); return; } if (did(E.post(k, v), null, el)) feel.say('ui-pick'); };
    return [h('header', face(o.id, { w: '3.6rem', name: false, f: p.faction }), h('div', h('h3', nameOf(o)), h('p', `${short(ownOf(o))} ${o.men}명 · 부대 ${N[mine.size]}`))), h('div.pl-f', h('span', '서는 자리'), h('div.pl-os.p', { role: 'radiogroup' }, [['front', '병사들 앞'], ['rear', '병사들 뒤']].map(([v, t]) => opt(!at.own && o.post === v, 'ps', el => set(v, el), [h('b', t)])))), note,
      h('div.pl-f.row', button('그의 부대 모두 고르기', () => { E.pick(mine); board.picked(); }, { slim: true, feel: 'none' }))];
  }
  function armyPanel() {
    const rec = p.advice?.style && STYLES[p.advice.style] ? p.advice : null, all = E.who.reduce((a, o) => a + o.men, 0); return [h('div.head', h('span', p.title?.army || '우리 군대'), h('span.muted', all ? `${comma(all)}명` : '')), ...E.who.map((o, k) => { const c = E.count(k); return h('button.pl-man', { type: 'button', 'data-feel': 'none', tip: o.id ? '누르면 그의 부대를 모두 고름' : '누르면 이 무리의 부대를 모두 고름', onclick: () => { E.pick(E.keys(q => q.k === k)); board.picked(); } }, o.id ? face(o.id, { w: '3.2rem', name: false, f: p.faction }) : h('i.pl-crowd', P.pic('troop-' + ownOf(o), '2.7rem', () => P.arm(ownOf(o)))), h('div', h('b', nameOf(o)), h('span', KINDS.filter(x => c[x]).map(x => `${short(x)} ${c[x]}명`).join(' · ') || '병사 없음'), c.ride ? h('small', `그 가운데 말 탄 병사 ${c.ride}명`) : null, giftOf(o) ? h('small.gift', `${josa(giftOf(o).name, '을/를')} 익힘`) : null)); }),
      rec ? h('div.pl-rec', h('p', h('b', `추천: ${STYLES[rec.style].name}`), h('span', rec.why)), button('이 모양으로', () => { if (!did(E.style(rec.style), 'style')) feel.say('ui-press'); }, { slim: true, feel: 'none' })) : null,
      how([['부대를 끌면', '그 자리로 옮김'], ['다른 부대에 놓으면', '둘이 자리를 맞바꿈'], ['빈 땅에서 끌면', '여러 부대를 함께 고름'], ['두 번 누르면', '같은 병종을 모두 고름'], ['위아래 손잡이', '한 줄에 서는 사람 수'], ['부대 위에서 굴리면', '한 명씩 넓히고 좁힘'], ['오른쪽 버튼을 끌면', '고른 부대가 그 줄에 섬']])];
  }

  // ── 아래: 밑그림과 내 진 ──
  const styBox = h('div.pl-cards', { role: 'radiogroup', 'aria-label': '밑그림' }), myBox = h('div.pl-cards.mine', { role: 'radiogroup', 'aria-label': '내 진' }), low = h('footer.pl-low', h('section', h('div.head', h('span', '밑그림')), styBox), h('section.my', h('div.head', h('span', '내 진'), h('span.muted', '')), h('div.pl-keep'))); let C1 = [], C2 = [];
  const size = { w: 6.6, h: 5.1 }, keepB = tip(h('button.pl-card.new', { type: 'button', 'data-feel': 'none', onclick: () => save() }, h('span.pl-mini', ico('save')), h('b', '간직하기')), '지금 진에 이름을 붙여 간직함. 다른 싸움에서도 쓸 수 있음'), slide = glide(myBox); low.querySelector('.pl-keep').append(keepB, slide);
  const use = (plan, c, r) => { if (did(r, 'style', c)) return; feel.say('ui-press'); };
  function cards() {
    C1 = styleCards({ who: E.who, zone, color, ...size, rec: p.advice?.style, onclick: (_, c) => use(c.plan, c, E.style(c.style_)) }); styBox.replaceChildren(...C1);
    C2 = plans.map((m, i) => { const c = card({ name: m.name, plan: m.plan, who: E.who, zone, color, ...size, onclick: (e, c) => { if (e.target.closest('.pl-more')) return; use(m.plan, c, E.use(m.plan)); } }); c.classList.add('my'); c.append(tip(h('span.pl-more', { role: 'button', 'aria-label': `${m.name} 고치기`, 'data-feel': 'none', onclick: e => { e.stopPropagation(); menu(c, i); } }, '⋯'), '이름, 바꾸기, 지우기')); return c; }); myBox.replaceChildren(...C2); requestAnimationFrame(slide.edge); low.querySelector('.my .muted').textContent = plans.length ? `${plans.length}개` : '';
  }
  const lightUp = () => { light([...C1, ...C2], E.plan); bUndo.classList.toggle('dim', !E.back.length); bRedo.classList.toggle('dim', !E.fore.length); bHome.classList.toggle('dim', E.fresh); };
  const store = () => { ctx.saveSettings?.(); cards(); lightUp(); };
  // 이름을 적는 칸은 그 카드 위에 뜬다. Enter로 정하고 Esc로 그만둔다
  function naming(at, name, fn) { namer?.remove(); const f = h('input.field', { type: 'text', value: name, maxLength: 12, 'aria-label': '진의 이름', spellcheck: false }), end = ok => { if (!namer) return; const v = f.value.trim(); namer.remove(); namer = null; if (ok) fn(v || name); else feel.say('ui-cancel'); }; namer = h('div.pl-name', f, button('정하기', () => end(true), { slim: true, kind: 'main', feel: 'confirm' })); f.onkeydown = e => { e.stopPropagation(); if (e.code === 'Enter' || e.code === 'NumpadEnter') end(true); else if (e.code === 'Escape') { e.preventDefault(); end(false); } }; float(namer, at); f.focus(); f.select(); }
  const float = (e, at) => { el.append(e); const r = at.getBoundingClientRect(), b = e.getBoundingClientRect(), o = el.getBoundingClientRect(); e.style.left = Math.max(8, Math.min(o.width - b.width - 8, r.left - o.left + r.width / 2 - b.width / 2)) + 'px'; e.style.top = r.top - o.top - b.height - 10 + 'px'; };
  function save() { if (plans.length >= MOST) { feel.deny(keepB, '열두 개까지 간직함. 하나를 지우면 자리가 남'); return; } feel.say('ui-open'); naming(keepB, freeName(plans), name => { plans.unshift({ name, plan: E.keep() }); store(); myBox.scrollLeft = 0; feel.say('ui-confirm'); feel.hit(C2[0], 'got'); }); }
  function menu(c, i) {
    namer?.remove(); feel.say('ui-open'); const m = plans[i], off = () => { namer?.remove(); namer = null; }, b = (t, fn, o = {}) => button(t, () => { off(); fn(); }, { slim: true, feel: 'none', ...o });
    namer = h('div.pl-name.menu', b('지금 진으로 바꾸기', () => { m.plan = E.keep(); store(); feel.say('ui-confirm'); feel.hit(C2[i], 'got'); }), b('이름 고치기', () => naming(c, m.name, name => { m.name = name; store(); feel.say('ui-confirm'); })), b('지우기', async () => { if (!await ask({ title: '간직한 진 지우기', text: `${josa(`'${m.name}'`, '을/를')} 지움. 되돌릴 수 없음.`, yes: '지우기', no: '그대로 두기', danger: true })) return; plans.splice(plans.indexOf(m), 1); store(); feel.say('ui-close'); })); float(namer, c);
  }

  // ── 열고 닫기 ── 아래에 깔린 화면은 잠시 누를 수 없다. 초점이 거기 남아 있으면 스페이스가 아래의 단추를 누른다
  const below = [...host.children].filter(c => !c.inert); for (const c of below) c.inert = true; sc.add(() => { for (const c of below) c.inert = false; });
  const el = shell(host, 'pl', board.el, top, low, side, shut), finish = () => { if (over) return; over = true; feel.say('order-hold'); p.done?.({ plan: E.plan, post: Object.fromEntries(E.all.filter(o => o.id).map(o => [o.id, o.post])) }); };
  async function leave() { if (over) return; if (!E.fresh && !await ask({ title: '고친 진 버리기', text: '이 화면에서 고친 것은 사라짐.', yes: '버리고 돌아가기', no: '더 고치기', danger: true })) return; if (over) return; over = true; feel.say('ui-close'); p.done?.(null); }
  const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  sc.on(window, 'keydown', e => {
    if (over || !isTop(el) || typing()) return; const c = e.code, ctrl = e.ctrlKey || e.metaKey; if (namer && c === 'Escape') { e.preventDefault(); namer.remove(); namer = null; feel.say('ui-cancel'); return; }
    if (ctrl) { if (c === 'KeyZ' && !e.shiftKey) undo(); else if (c === 'KeyY' || (c === 'KeyZ' && e.shiftKey)) redo(); else if (c === 'KeyA') { E.pick(E.keys()); board.picked(); } else return; e.preventDefault(); return; }
    if (board.grab) { if (c === 'Escape') { e.preventDefault(); board.drop(true); board.sync(); feel.say('ui-cancel'); } return; }
    if (move[c] && E.squads.length && !low.contains(document.activeElement)) { e.preventDefault(); const k = e.shiftKey ? 2 : .5; nudge(move[c][0] * k, move[c][1] * k); return; } if (e.repeat && !['BracketLeft', 'BracketRight'].includes(c)) return;
    const n = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[c]; if (n !== undefined) { kind(KINDS[n]); return; } if (c === 'BracketLeft' || c === 'BracketRight') { if (need()) row(chosen(), c === 'BracketLeft' ? -1 : 1); return; } if (c === 'Delete' || c === 'Backspace') { e.preventDefault(); auto(); return; }
    if (c === 'Escape') { e.preventDefault(); if (E.sel.size) { E.pick([]); board.picked(); } else leave(); return; } enter(e, el, finish);
  });
  sc.on(el, 'pointerdown', e => { if (namer && !namer.contains(e.target)) { namer.remove(); namer = null; } }, true);
  sc.add(() => board.close()); if (E.who[p.at]) E.pick(E.keys(q => q.k === p.at)); tabs(); cards(); panel(); lightUp(); el.board = board; el.edit = E; window.__plan = el;
  return { close() { sc.end(); if (window.__plan === el) window.__plan = null; el.remove(); }, update: dt => board.update(dt) };
}
export { sameAs };
