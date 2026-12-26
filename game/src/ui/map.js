// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 천하 지도 화면. 지도 그림은 gfx/world/view.js(WorldView)가 #game 캔버스에 그리고, 여기서는 시간의 흐름, 소식, 고르기, 창 열기, 군대 보내기, 융중을 맡는다.
// done: {t:'battle',ev} | {t:'january'} | {t:'end'}. 처음 화면으로는 ctx.open('home')이 저장하고 나간다. params: { focus: 성 id, events: 앞에서 일어난 일 }
//   warm(gfx)    지도 그림을 미리 준비한다. 첫 화면이 떠 있는 동안 한 번 부르면 지도가 바로 열린다(이 파일을 읽을 때 app.gfx가 있으면 저절로 부른다)
import { h, button, sfx, flag, han, plaque, josa, keyName, hideTip, phrase, hush, ask as kitAsk, toast as kitToast } from './kit.js';
import { steady, feel } from './feel.js';
import { mic, newsIcon } from './mapicons.js';
import { mapBar } from './mapbar.js';
import { shell, scope, scene, firstNote, linesReady, isTop, typing, arrows, enter, man, nameOf, men, about, cnt, names, daysLeft, dateText, FACTIONS, CASTLE, CASTLES, ROADS, TERRAIN, OFFICER } from './worldparts.js';
import { PLACES, lookOf } from '../data/world.js';
import { castleXZ, roadLine, LAND } from '../gfx/world/geo.js';
import { stateChip, envoyText } from './realmparts.js';
import * as R from './worldread.js';
import { openCastle } from './castle.js';
import { openMarch } from './march.js';
import { ASSETS } from '../root.js';

const TWICE = 450, PACE = [0, 3, 9, 22];                      // 1초에 흐르는 날수: 멈춤, 보통, 빠르게, 아주 빠르게
const castle = id => ({ kind: 'castle', id }), army = id => ({ kind: 'army', id }), place = id => ({ kind: 'place', id }), same = (a, b) => a === b || !!a && !!b && a.kind === b.kind && a.id === b.id;
let styled = false; const cssP = new Promise(ok => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.onload = l.onerror = () => { styled = true; ok(); }; setTimeout(l.onload, 4000); l.href = new URL('worldmap.css', import.meta.url).href; document.head.append(l); });

// ── 지도 그림: 게임 내내 하나만 쓴다. 지도가 닫혀 있는 동안에는 큰 판을 놓아 전투가 넉넉히 쓰게 한다 ──
const BLANK = { taken: () => [], seen: () => false, preview: () => [], middle: () => ({ x: 0, z: 0, k: .5 }), setState() {}, frame() {}, attach() {}, detach() {}, hover() {}, select() {}, focus() {}, center() {}, project: () => ({ x: 0, y: 0, on: false }), trail() {}, sample: () => [], zoom: () => .5, highlight() {}, note() {}, pulse() {}, suspend() {}, resume() {} };
// 판마다 땅이 다르다(LAND). 다른 판의 저장을 열면 앞의 그림을 버리고 새 땅으로 다시 준비한다
let viewP = null, V = null, shown = 0, kind = null, onStep = null, land = null; const turnLand = () => { if (viewP && land !== LAND) viewP = V = null; }; export function warm(gfx) {
  if (!gfx) return Promise.resolve(null); turnLand(); if (viewP) return viewP; land = LAND; const P = viewP = import('../gfx/world/view.js').then(m => { kind = m.WorldView; return kind.ready(gfx, v => onStep?.(v), { hurry: shown > 0 }); }).then(v => { if (viewP !== P) return warm(gfx); V = v; if (!shown) v.suspend?.(); return v; }).catch(e => { if (viewP !== P) return warm(gfx); console.warn('지도 그림 준비 실패', e); viewP = null; return null; }); return P;
}
if (globalThis.app?.gfx) warm(globalThis.app.gfx);
const PICS = ['beam', 'dial', 'tag', 'season-spring', 'season-summer', 'season-autumn', 'season-winter'].map(n => { const i = new Image(); i.src = `${ASSETS}ui/map-${n}.webp`; i.decode?.().catch(() => 0); return i; }); let primed = false;      // 미리 풀어 둔 그림, 이번에 지도를 한 번이라도 그려 보았는지
const AIR = { spring: { birds: .5 }, summer: { birds: .5 }, autumn: { insects: .35 }, winter: { snow: .4 } };      // 계절의 소리: 새, 풀벌레, 눈바람. 비가 내리면 빗소리를 더한다. 지도를 떠나면 그친다
let memo = null, newsShut = false;               // 지난번에 본 판(전투나 1월 뒤에 다시 열 때 바뀐 성을 알아본다), 소식 칸을 접었는지

export function open(host, ctx, params = {}) {
  void ctx.world.s; turnLand(); const sc = scope(), w = ctx.world, air = { k: null, wet: 0, set(k) { if (air.k === k) return; air.k = k; air.wet = 0; ctx.sound?.battle?.({ birds: 0, insects: 0, snow: 0, rain: 0, ...AIR[k] }); }, rain(v) { if (!air.k || Math.abs(v - air.wet) < .06 && (v > .01) === (air.wet > 0)) return; air.wet = v > .01 ? v : 0; ctx.sound?.battle?.({ rain: air.wet * .5, birds: (AIR[air.k]?.birds || 0) * (1 - air.wet * .8) }); } }; sc.add(() => air.set(null));
  const ask = ctx.ask || kitAsk, toast = ctx.toast || kitToast, me = () => w.s.player;
  let speed = 0, last = 1, frac = 0, sel = null, picked = null, hov = null, busy = 0, over = false, side = null, letter = null, note = null, queue = [], view = BLANK, rem = 16;
  let sideW = 35.8; const wide = () => side ? sideW * rem : 0;      // 오른쪽에 열린 창이 가린 너비(rem). 덮은 네모를 적을 때 다시 잰다
  const size = () => { rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; }; sc.on(window, 'resize', size); size(); shown++; sc.add(() => { shown--; });

  // ── 뼈대 ──
  const marks = h('div.w-marks'), moves = h('div.w-moves'), foot = h('div.w-foot'), lines = h('div.wm-lines');
  const news = h('div.wm-news' + (newsShut ? '.shut' : ''), h('button', { type: 'button', 'data-feel': 'toggle', 'aria-expanded': String(!newsShut), onclick: () => { newsShut = !newsShut; news.classList.toggle('shut', newsShut); news.firstChild.setAttribute('aria-expanded', String(!newsShut)); } }, '천하 소식', mic('down')), lines);
  const top = mapBar({ w, openTop, onSpeed: n => turn(n ?? last ?? 1), onHome: () => goHome(), onRealm: () => goRealm(), onLord: f => view.lord?.(f), onSeek: f => goLord(f) }), el = shell(host, 'w-map', marks, h('div.wm-left', moves, news), foot, ...top.els); if (!styled) { el.style.display = 'none'; cssP.then(() => { el.style.display = ''; }); }
  document.body.classList.add('on-map'); sc.add(() => document.body.classList.remove('on-map'));

  // ── 성마다 숨은 단추 하나: 글쇠로 옮겨 다니고, 화면을 읽어 주는 프로그램이 읽는다 ──
  const cap = Object.keys(w.s.castles).find(c => w.s.castles[c].officers.includes(FACTIONS[me()].lord)) || CASTLES.find(c => w.s.castles[c.id].f === me())?.id || CASTLES[0].id;
  const cas = {}, [cx, cz] = castleXZ(cap), far = c => { const [x, z] = castleXZ(c.id); return Math.hypot(x - cx, z - cz); }; for (const c of [...CASTLES].sort((a, b) => far(a) - far(b))) {      // Tab으로는 우리 성에서 가까운 차례로 옮겨 간다
    const b = h('button.w-cas', { type: 'button', 'data-id': c.id, 'data-feel': 'none', 'data-mark': 'none', onclick: () => pick(c.id), onfocus: () => { if (!b.matches(':focus-visible')) return; sfx('ui-hover'); point(castle(c.id)); go(castle(c.id)); }, onblur: () => { if (same(hov, castle(c.id))) point(null); } }); marks.append(b); cas[c.id] = b; }

  // ── 지도 그림을 잇는다 ──
  // 창이 덮은 자리인지. 이름표가 창을 비키려고 한 프레임에 백 번 넘게 물어보므로, 덮는 것들의 네모를 가끔 적어 두고 답한다. 마우스가 있는 곳만 정확히 본다
  const COVER = '.w-top, .w-lord, .w-date, .w-map:not(.sheeted) .wm-tag, .w-map:not(.sheeted) .wm-legend, .wm-when, .w-map:not(.run) > .wm-hold, .w-moves > *, .wm-news, .w-hint, .w-hint .face, .w-aim, .wm-back:not(.off), .w-sheet, .wm-place > div'; let nets = [], netT = -1e9, mx = -1, my = -1, hitT = 0, hit = false, moved = 0, heard = null, heardT = 0;
  for (const n of ['pointermove', 'pointerdown', 'pointerup', 'wheel']) sc.on(window, n, e => { mx = e.clientX; my = e.clientY; hitT = 0; if (n === 'pointermove') moved = performance.now(); }, { capture: true, passive: true });
  // 두 번 누르기는 한 번으로 친다. 첫 번째에 창이 열리고 지도가 움직이므로, 잇달아 온 두 번째가 방금 연 창을 닫거나 그 자리로 온 다른 것을 누르지 않게 삼킨다
  let tapT = -1e9, tapX = 0, tapY = 0, twice = false; sc.on(window, 'pointerdown', e => { const n = performance.now(); twice = e.button === 0 && n - tapT < TWICE && Math.hypot(e.clientX - tapX, e.clientY - tapY) < 10; if (twice) { tapT = n; e.preventDefault(); e.stopImmediatePropagation(); } }, true); sc.on(window, 'click', e => { if (twice && e.detail) { twice = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  const touch = (x, y) => { const e = document.elementFromPoint(x, y); return !!e && host.contains(e) && e !== host && e !== el && e !== marks || !!e?.closest?.('.veil'); };
  function solid(x, y) {
    const now = performance.now(); if (x === mx && y === my) { if (now - hitT > 90) { hitT = now; hit = touch(x, y); } return hit; }
    if (now - netT > 120) { netT = now; nets = [...el.querySelectorAll(COVER)].map(e => e.getBoundingClientRect()).filter(b => b.width > 0); if (side?.el?.isConnected) sideW = side.el.offsetWidth / rem + 1.8; } for (const b of nets) if (x >= b.left && x <= b.right && y >= b.top && y <= b.bottom) return true; return false;
  }
  const active = () => !over && !veiled && !letter && !busy && isTop(el), keyed = () => document.activeElement?.matches?.('.w-cas:focus-visible') ? document.activeElement.dataset.id : null;
  const aim = x => { const n = performance.now(); if (x && !same(x, hov) && n - moved < 160) { if (!same(x, heard) || n - heardT > 700) sfx('ui-hover'); heard = x; heardT = n; } point(x); };
  function bind(v) {
    if (sc.dead || !v) return; view = v; v.resume?.(); opts(); v.setState(w, frac);
    v.attach({ active, covered: solid, onHover: x => { if (!x && active()) { const k = keyed(); if (k) { v.hover(castle(k)); return point(castle(k)); } } aim(x); }, onSend: x => { if (active()) order(x); }, onPick: (x, px, py) => { if (!active()) return; tapT = performance.now(); tapX = px; tapY = py; if (aiming) { if (x?.kind === 'castle') decide(x.id); else if (x?.kind === 'army') chase(x.id); } else if (!x) { shutNote(true); if (side && !side.modal) closeSide(); } else if (x.kind === 'castle') pick(x.id); else if (x.kind === 'army') pickArmy(x.id); else if (x.kind === 'envoy') { const e = rider(x); if (e) openTop('lords', { f: e.to }); } else pickPlace(x.id); } });
    // 처음 여는 판이면 우리 땅이 가운데에 오고, 전투나 1월을 마치고 돌아왔으면 보던 자리에서 잇는다. 성을 얻거나 잃었으면 그 성을 보여 준다
    const key = w.s.seed + ':' + me(), own = Object.fromEntries(CASTLES.map(c => [c.id, w.s.castles[c.id].f])), was = memo?.key === key ? memo.own : null; memo = { key, own };
    if (!was) { v.center({ cut: true, pad: frame() }); fresh = !(letter && aimed) && !picked; } else { const ch = CASTLES.filter(c => was[c.id] && was[c.id] !== own[c.id]), hot = ch.find(c => own[c.id] === me()) || ch.find(c => was[c.id] === me()); if (hot) { go(castle(hot.id), { cut: true }); if (own[hot.id] === me()) sc.later(() => sfx('got-castle'), 350); } } if (letter && aimed) go(aimed[0], { ...aimed[1], cut: true }); if (picked) { v.select(picked); go(picked, { cut: true }); } if (sel) reach();
  }
  const HOME = { k: .5, ms: 1600 }, frame = () => ({ t: 12 * rem, b: 7 * rem, r: wide() }); let fresh = false;
  // 시계와 팻말, 소식, 귀띔이 성을 덮지 않는 자리. 배율과 자리를 조금씩 바꿔 보며 덮인 몫을 재고, 우리 성과 그 이웃, 큰 성 차례로 귀하게 친다
  function uncover(x, k, one) {      // one: 방금 누른 우리 성. 그 성과 이웃만 보고, 보던 배율은 거의 그대로 둔다
    if (view === BLANK) return { k, pad: frame() }; netT = -1e9; solid(-9, -9); const s = w.s, own = one ? [one] : CASTLES.filter(c => s.castles[c.id].f === me()).map(c => c.id), by = new Set(own.flatMap(id => R.near(w, id).map(n => n.id ?? n))), W = innerWidth - wide(), H = innerHeight, q = quest(), B = nets.map(b => [b.left, b.top, b.right, b.bottom]);
    const worth = id => { const [kind, n] = id.split(':'); return kind === 'place' ? (q?.place === n ? 2 : 0) : own.includes(n) ? 6 : by.has(n) ? 2 : one ? 0 : R.sizeOf(w, n) > 1 ? 1 : .6; }; const far = !x && own.length > 1 ? 9 : 6; let best = { k, pad: frame() }, low = 1e9;
    for (const dk of one ? [0, -.03, -.06, -.09, -.12].filter(d => !d || (k < .6 && k + d > .39)) : [0, -.03, -.06, -.09, -.12, .03]) {
      const at = k + dk, L = view.preview(x, { k: at, pad: frame() }).map(c => ({ ...c, v: worth(c.id) })).filter(c => c.v && c.x > -300 && c.x < W + 300);
      for (let i = -far; i <= far; i++) for (let j = -5; j <= 5; j++) {
        const dx = i * 2.5 * rem, dy = j * 2 * rem; let c = Math.abs(dk) * 4 + Math.abs(i) * .05 + Math.abs(j) * .05;
        for (const p of L) { const l = p.x - p.r + dx, r = p.x + p.r + dx, t = p.top + dy, b = p.bottom + dy, area = (r - l) * (b - t), inn = Math.max(0, Math.min(r, W) - Math.max(l, 0)) * Math.max(0, Math.min(b, H) - Math.max(t, 0)) / area; let hid = 0; if (inn > .02) for (const n of B) hid += Math.max(0, Math.min(r, n[2]) - Math.max(l, n[0])) * Math.max(0, Math.min(b, n[3]) - Math.max(t, n[1])); c += p.v * (Math.min(1, hid / area * 2) + (p.v >= 2 ? 1 - inn : 0)); if (c >= low) break; }
        if (c < low) { low = c; const f = frame(); best = { k: at, pad: { l: Math.max(0, dx * 2), r: f.r + Math.max(0, -dx * 2), t: f.t + dy, b: f.b - dy } }; }
      }
    }
    return best;
  }
  const settleIn = () => { if (!fresh || sc.dead) return; fresh = false; view.center({ cut: true, ...uncover(null, view.middle().k) }); };      // 처음 여는 판은 창들이 다 놓인 뒤에 한 번 더 자리를 고른다
  const homeTo = (x, ms = HOME.ms) => go(x, { ...uncover(x, HOME.k), ms });
  const opts = () => { view.opt = { flash: ctx.settings?.flash !== false, shake: ctx.settings?.shake !== false }; };
  // 처음 열 때는 그림을 마저 준비하고 첫 장을 그리느라 멈칫한다. 고르게 그려질 때까지 어둠으로 덮어 두었다가 걷는다
  const lift = () => Promise.resolve(dress).then(() => steady(80, 900)).then(() => { veiled = false; opened = performance.now(); if (sc.dead) return; primed = true; wait.classList.add('off'); sc.later(() => wait.remove(), 420); }), wait = V && primed ? null : h('div.wm-wait'), dress = wait && Promise.resolve().then(rehearse).catch(() => 0); let veiled = !!wait; if (wait) el.append(wait);
  // 성 창과 가리킴 판은 처음 그릴 때 0.1초쯤 멈칫한다. 어둠이 덮고 있는 동안 보이지 않게(0.004) 한 번 그려 둔다
  async function rehearse() {
    const foe = CASTLES.find(c => w.s.castles[c.id].f !== me())?.id, box = h('div.w-map', { inert: true, 'aria-hidden': 'true', style: { opacity: .004, zIndex: -1, contain: 'strict' } }), S = [cap, foe].filter(Boolean).map(id => openCastle(box, api, id)); box.append(h('div.wm-peek', peekOf(castle(cap)))); host.append(box);
    try { await Promise.race([Promise.all([...box.querySelectorAll('img')].map(i => i.decode?.().catch(() => 0))), new Promise(ok => setTimeout(ok, 500))]); await steady(60, 500); } finally { for (const x of S) x.close(); box.remove(); }
  }
  if (V) { bind(V); if (wait) lift(); } else {
    const bar = h('i'); kind?.hurry?.(); onStep = v => { bar.style.transform = `scaleX(${v.toFixed(3)})`; }; sc.add(() => { onStep = null; }); sc.later(() => { if (!V) wait.append(h('p', '지도를 펼치는 중'), h('div', bar)); }, 260); sc.later(() => { if (!V) wait.append(h('small', '컴퓨터가 바빠 조금 더 걸림')); }, 12000);
    warm(ctx.gfx).then(v => v || warm(ctx.gfx)).then(v => { bind(v); if (!sc.dead && v) { refresh(); settleIn(); } lift(); });
  }
  // 카메라를 옮긴다. 창이 가린 자리는 빼고 남은 곳의 가운데에 놓는다
  function go(x, o = {}) { view.focus(x, { ...o, pad: { t: 4.5 * rem, r: wide(), ...o.pad } }); }

  // ── 가리킴: 이름표보다 자세한 작은 판 ──
  let peek = null; function point(x) {
    if (same(x, hov)) return; hov = x; view.hover(x); peek?.e.remove(); peek = null; showWay(); if (!x || letter || note || same(x, picked)) return; const e = h('div.wm-peek', peekOf(x)); peek = { e, x }; marks.append(e); float();
  }
  const rider = x => R.envoys(w).find(e => 'env:' + e.id === x.id);
  function peekOf(x) {
    const s = w.s, S = s.day; if (x.kind === 'place') { const p = PLACES.find(k => k.id === x.id), q = quest(); return h('div', h('h3', mic('hut'), p.name, han(p.han)), h('p', `${nameOf(p.who)}의 초가집`), q ? h('p.d', phrase(q.can ? `${NTH[q.visits] || '다시'} 방문 가능` : q.why || '아직 방문 불가')) : null); }
    if (x.kind === 'envoy') { const e = rider(x); if (!e) return h('div'); const F = FACTIONS[e.to]; return h('div', { style: { '--fc': F?.color } }, h('h3', flag(e.to, { w: '1.9rem' }), `${nameOf(F.lord)}에게 보낸 사신`), h('div.fs', man(e.officer, { w: '3.3rem', name: false, f: me() })), h('p', phrase(envoyText(e)))); }
    if (x.kind === 'army') { const a = s.armies.find(k => k.id === x.id); if (!a) return h('div'); const mine = a.f === me(), tie = R.lordOf(w, a.f); return h('div', { style: { '--fc': FACTIONS[a.f]?.color } }, h('h3', flag(a.f, { w: '1.9rem' }), `${R.partyName(w, a)}의 군대`, tie ? stateChip(tie) : null), wayLines(wayTo(x)), h('p', `${FACTIONS[a.f].name} · `, a.troops > 0 ? h('b', `병사 ${mine ? men(a.troops) : about(a.troops)}`) : '병사 없이 장수만 이동'), h('p' + (threat(a) ? '.hot' : '.d'), armyLine(a))); }
    const c = CASTLE[x.id], v = s.castles[x.id], mine = v.f === me(), F = FACTIONS[v.f], come = R.threats(w).filter(a => R.goalOf(a) === x.id), jail = R.jailedMine(w, x.id), held = mine ? R.held(w, x.id) : [], fam = mine ? [] : R.here(w, x.id), FEW = 5, town = R.townOf(w, x.id), folk = R.folkOf(w, x.id), tie = R.lordOf(w, v.f), bare = c.gate && !v.f;          // 출진 창과 성 창이 보여 주는 장수들과 같은 사람, 같은 차례
    return h('div', { style: { '--fc': lookOf(v.f).color } }, h('h3', flag(v.f, { w: '1.9rem' }), c.name, han(c.han), tie ? stateChip(tie) : null), wayLines(wayTo(x)), h('p', R.whose(w, x.id), bare ? null : [' · ', h('b', `${mine ? (c.gate ? '병사' : '예비병') : town ? '성 사람' : '병사'} ${mine ? men(v.troops) : about(v.troops)}`)], mine || !fam.length ? '' : ` · 장수 ${fam.length}명`), folk ? h('p.d', `${folk.name} · 인구 ${folk.text}`) : null, mine ? h('p.d', `장수 ${R.here(w, x.id).length}명${c.gate ? '' : ` · 금 ${v.gold.toLocaleString('ko-KR')}냥`}`) : null, mine ? force(x.id) : tiredFoe(x.id), fam.length ? h('div.fs', fam.slice(0, FEW).map(id => man(id, { w: '3.3rem', name: false, f: v.f }))) : null, mine ? null : h('p.d', !fam.length ? (town ? '장수 없이 성 사람들이 지킴' : bare ? '먼저 닿는 쪽이 차지' : '지키는 장수 없음') : fam.length > FEW ? `${fam.slice(0, FEW).map(nameOf).join(', ')} 외 ${fam.length - FEW}명` : names(fam, FEW)),
      come.slice(0, 2).map(a => h('p.i.hot', mic('flame'), `${daysLeft(R.dayEnd(a) - S)} ${nameOf(a.officers[0])}의 군대 도착`)), jail.length ? h('p.i', mic('cage'), h('span', `${names(jail)} 갇힘. 성을 얻으면 돌아옴`)) : null, held.length ? h('p.i', mic('cage'), h('span', `가두어 둔 장수 ${names(held)}`)) : null);
  }

  // ── 갈 길: 우리 성이나 우리 군대를 고른 채 다른 성을 가리키면 온 길이 켜지고, 날수와 거기서 할 일이 뜬다 ──
  // aiming 목적지를 고르는 중 { from | army, keep: 출진 창에 그대로 돌려줄 것 }. flash 잠깐 켜 둔 길: 방금 보낸 군대 { id } 또는 창이 켠 길
  let aiming = null, flash = null, lit = false, trace = null; const ownArmy = id => { const a = w.s.armies.find(x => x.id === id); return a?.f === me() ? a : null; };
  const source = () => (aiming ? aiming.army ? { army: aiming.army } : { from: aiming.from } : letter || note || over ? null : sel ? (R.mine(w, sel) ? { from: sel } : null) : picked?.kind === 'army' && ownArmy(picked.id) ? { army: picked.id } : null);
  const wayTo = x => { const q = x?.kind === 'castle' || x?.kind === 'army' && view.prey?.has(x.id) ? source() : null; if (!q || q.from === x.id) return null; if (x.kind === 'army') { const r = R.chaseTo(w, { ...q, prey: x.id }); return r && { ...r, ...q }; } const r = R.routeTo(w, { ...q, to: x.id }); return r.path.length > 1 ? { ...r, ...q, to: x.id } : null; };
  // 남의 성을 고르면 가장 가까운 우리 성에서 가는 길을 켜 둔다
  let calm = null; const calmWay = () => { if (!sel || R.mine(w, sel) || letter || note) return null; const k = sel + ':' + w.s.day; if (calm?.k !== k) { const r = R.wayFrom(w, sel); calm = { k, r: r && { ...r, to: sel } }; } return calm.r; };
  // 쫓아가 칠 수 있는 물러나는 적들. 고른 성이나 군대가 바뀌거나 날이 가면 다시 본다
  const hunt = () => { const L = aiming?.only === 'move' ? [] : R.beaten(w), q = L.length && source(); view.prey = q ? new Set(L.filter(a => R.chaseTo(w, { ...q, prey: a.id })).map(a => a.id)) : null; }, lead = id => nameOf(w.s.armies.find(a => a.id === id)?.officers[0]);
  const goalOf = r => r.path.at(-1), doing = r => (r.kind === 'attack' ? R.attackOf(w, goalOf(r)) : '이동');
  function trailOf(r) {
    if (!r) return null; if (r.prey) { let d = 0; return r.meet && { path: r.path, kind: 'attack', army: r.army, meet: { t: r.meet.t, text: `${r.days}일` }, tags: Object.fromEntries(r.path.slice(1, -1).map((c, i) => [c, [`${d += r.legs[i] || 0}일`, 'gold']])) }; } const miles = R.milesOf(r), goal = goalOf(r), tags = Object.fromEntries(Object.entries(miles).map(([c, d]) => [c, c === goal ? [`${doing(r)} ${d}일`, doing(r) === '공격' ? 'bad' : 'gold'] : [`${d}일`, 'gold']])); if (r.stop && r.to !== goal) tags[r.to] = [`${CASTLE[goal].name} 먼저`, 'info'];
    return { path: r.path, kind: r.kind, army: r.army, more: r.stop && r.full ? r.full.path.slice(r.full.path.indexOf(r.stop)) : null, tags };
  }
  // 방금 보낸 군대의 길은 켜 둔 동안에도 날이 가므로 남은 날수를 다시 센다. 닿았거나 돌아섰거나 편지가 열리면 끈다
  const glow = () => { if (!flash?.id) return flash; const a = letter ? null : ownArmy(flash.id); return a?.prey ? trailOf({ ...R.chaseTo(w, { army: a.id, prey: a.prey }), army: a.id }) || (flash = null) : a && a.kind !== 'retreat' && R.dayEnd(a) > w.s.day ? trailOf({ ...R.routeOf(w, a), army: a.id, to: R.goalOf(a) }) : (flash = null); };
  function showWay() { const r = wayTo(hov), t = r ? trailOf(r) : glow() || trailOf(calmWay()); el.classList.toggle('waying', !!t); view.trail(t); trace = t ? view.sample(t.path, 22, t.meet) : null; if (aiming) drawAim(r); }
  // 가리킨 판의 맨 위 줄: 무엇을 하러 며칠 가는지, 먼저 얻어야 하는 성, 갈 수 없는 까닭
  const wayLines = r => !r ? null : r.prey ? [h('p.way.attack', mic('swords'), h('b', r.meet ? `추격 ${r.days}일` : '따라잡지 못함'), r.meet ? h('span', `${dateText(w.s.day + r.days, w.s.day)} 따라잡음`) : null), r.ok || !r.meet ? null : h('p.i.weak', mic('tired'), h('span', phrase(r.why)))] : [h('p.way.' + (doing(r) === '차지' ? 'take' : r.kind), mic(doing(r) === '차지' ? 'flag' : r.kind === 'attack' ? 'swords' : 'swap'), h('b', `${r.stop ? CASTLE[goalOf(r)].name + ' 먼저 ' : ''}${doing(r)} ${r.days}일`), h('span', `${dateText(w.s.day + r.days, w.s.day)} 도착`)), r.stop ? h('p.d', `${CASTLE[goalOf(r)].name}${josa(CASTLE[goalOf(r)].name, '을/를').slice(-1)} 얻어야 ${josa(CASTLE[r.to].name, '으로/로')} 가는 길이 열림`) : null, r.tie ? h('p.i.tie', mic('cup'), h('span', '우리와 싸우지 않기로 한 사이. 치면 서로 적이 됨')) : null, r.ok ? null : h('p.i.weak', mic('tired'), h('span', phrase(r.why)))];

  // 목적지 고르기: 창을 접고 지도에서 성을 누른다. 가리키면 길이 켜지고, 아래 띠가 며칠 걸려 무엇을 하는지 알린다
  function aim_(q) {
    if (letter || over || busy) return; hideTip(); shutNote(); setSpeed(0); const src = q.army ? army(q.army) : castle(q.from); side?.close(); side = null; el.classList.remove('sheeted'); foot.style.setProperty('--sheet', '0rem'); netT = -1e9; hush();
    aiming = q; view.only = 'castle'; sel = q.from || null; choose(src); el.classList.add('aiming'); foot.replaceChildren(band); point(null); drawAim(null); reach(); go(src, { k: Math.min(view.zoom(), .44), ms: 650, pad: { b: 8 * rem } }); refresh();
  }
  function aimEnd() { aiming = null; view.only = null; hintKey = null; el.classList.remove('aiming'); foot.replaceChildren(back); showWay(); reach(); }
  function aimStop() { const q = aiming; if (!q) return; sfx('ui-cancel'); aimEnd(); if (q.keep) return march({ ...q.keep, from: q.from }); if (q.army) { picked = null; pickArmy(q.army); } else pick(q.from); }
  const band = h('div.w-aim'), aimBody = h('div'), aimNo = button('취소', () => aimStop(), { key: 'Escape', feel: 'cancel' }); band.append(aimBody, aimNo);
  function drawAim(r) {
    const a = aiming.army && ownArmy(aiming.army); if (aiming.army && !a) return aimEnd(); const goal = r && goalOf(r), key = [aiming.from, aiming.army, r?.to, r?.prey, r?.days, r?.ok].join(); if (band._k === key) return; band._k = key; band.dataset.kind = r ? (r.ok ? r.kind : 'no') : '';
    aimBody.replaceChildren(a ? man(R.headOf(w, a), { w: '3.6rem', name: false, f: me() }) : flag(me(), { w: '3rem' }), h('p', h('small', a ? `${R.partyName(w, a)}의 군대` : `${CASTLE[aiming.from].name}에서 출진`), r?.prey ? h('b', `${lead(r.prey)}의 군대 추격`, r.meet ? h('em', `${r.days}일`) : null, h('span', r.ok ? `${dateText(w.s.day + r.days, w.s.day)} 길에서 따라잡음` : r.why)) : r ? h('b', `${josa(CASTLE[goal].name, doing(r) === '차지' ? '을/를' : '으로/로')} ${doing(r)}`, h('em', `${r.days}일`), h('span', r.ok ? `${dateText(w.s.day + r.days, w.s.day)} 도착${r.stop ? ` · ${CASTLE[r.to].name} 가는 길의 첫 성` : ''}` : r.why)) : h('b', aiming.only ? '옮겨 갈 우리 성 선택' : '갈 성 선택', h('span', aiming.only ? '성을 가리키면 가는 길과 날수가 보임' : '붉은 고리는 공격, 푸른 고리는 우리 성으로 이동'))));
  }
  function decide(to) {
    const q = aiming; if (to === q.from) return aimStop(); const r = R.routeTo(w, { ...source(), to }); if (!r.ok) { sfx('ui-deny'); feel.ring(mx, my, 'no', { sound: false }); return toast(r.why, 'bad'); }
    aimEnd(); view.pulse(castle(goalOf(r)), 'grand'); if (q.army) return send(q.army, to); sfx('ui-confirm'); march({ ...q.keep, from: q.from, to: goalOf(r), past: r.stop ? to : null });
  }
  // 물러나는 적을 쫓는다: 성에서는 출진 창을 열고, 길 위의 군대는 바로 돌린다
  function chase(id) {
    const q = source(), r = q && R.chaseTo(w, { ...q, prey: id }); if (!r) return; if (!r.ok) { sfx('ui-deny'); feel.ring(mx, my, 'no', { sound: false }); return toast(r.why || '따라잡지 못함', 'bad'); }
    const keep = aiming?.keep; if (aiming) aimEnd(); view.pulse(army(id), 'grand'); if (q.army) return send(q.army, null, id); sfx('ui-confirm'); march({ ...keep, from: q.from, to: null, prey: id });
  }
  // 오른쪽 단추: 고른 성이나 군대를 그 성으로 보낸다. 물러나는 적이면 쫓아간다
  function order(x) { if (x?.kind === 'army') return chase(x.id); if (x?.kind !== 'castle') return; if (aiming) return decide(x.id); const q = source(); if (!q || q.from === x.id) return; if (q.army) return send(q.army, x.id); const r = R.routeTo(w, { ...q, to: x.id }); if (!r.ok) { sfx('ui-deny'); feel.ring(mx, my, 'no', { sound: false }); return toast(r.why, 'bad'); } view.pulse(castle(goalOf(r)), 'pick'); march({ from: q.from, to: goalOf(r), past: r.stop ? x.id : null }); }
  // 길 위의 우리 군대를 다른 성으로 돌린다. 서로 치지 않기로 한 군주의 성이면 한 번 더 묻는다
  async function send(id, to, prey = null) {
    const a = ownArmy(id), r = a && (prey ? R.chaseTo(w, { army: id, prey }) : R.routeTo(w, { army: id, to })), no = t => { sfx('ui-deny'); feel.ring(mx, my, 'no', { sound: false }); toast(t, 'bad'); }; if (!r) return; if (!r.ok) return no(r.why);
    if (r.tie) { const was = speed; setSpeed(0); const yes = await ask({ ...R.tieAsk(r.tie), yes: '그래도 치러 가기', no: '다시 생각하기', danger: true, feel: 'grand' }); if (sc.dead) return; if (was) setSpeed(was); if (!yes) return; }
    const d = prey ? w.retarget(id, null, { prey }) : w.retarget(id, to); if (!d.ok) return no(d.why); const goal = prey ? null : goalOf(d), who = nameOf(R.headOf(w, a)); sfx('map-go'); view.pulse(prey ? army(prey) : castle(goal), 'grand'); lightUp(id); toast(prey ? `${who}의 군대, ${lead(prey)}의 군대를 쫓음. ${d.days}일 뒤 따라잡음` : `${who}의 군대, ${josa(CASTLE[goal].name, '으로/로')} ${doing(d) === '공격' ? '공격' : '이동'}. ${d.days}일 걸림`, 'good'); if (picked?.kind !== 'army' || picked.id !== id || !side) { picked = null; pickArmy(id); } refresh();
  }
  function lightUp(id, ms = 2600) { const t = flash = { id }; showWay(); sc.later(() => { if (flash === t) { flash = null; showWay(); } }, ms); }

  // 전투를 치른 장수는 성에서 쉬어야 다시 나설 수 있다. 지금 적이 오면 어떨지도 함께 알려 준다
  const worn = id => w.vigorOf ? w.s.castles[id].officers.filter(x => w.s.officers[x]?.state === 'ok' && w.s.officers[x].vigor && !w.vigorOf(x).ready) : [];
  function force(id) {
    const t = worn(id).map(x => [x, w.vigorOf(x).days]).sort((a, b) => a[1] - b[1]), d = w.castle?.(id)?.danger, soon = t[0];
    return [t.length ? h('p.i.weak', mic('tired'), h('span', phrase(`지친 장수 ${t.length}명 · ${nameOf(soon[0])} ${soon[1]}일 뒤 출진 가능`))) : null, d ? h('p.i' + (d.level > 1 ? '.hot' : ''), mic('castle'), h('span', h('b', '수비'), ' ', d.text.replace(/^장수들이 지쳐 있음\. /, ''))) : null];
  }
  const tiredFoe = id => { const n = R.here(w, id).length, t = worn(id).length; return t && t * 2 >= n ? h('p.i.good', mic('tired'), h('span', '지키는 장수들이 지침')) : null; };
  const threat = a => R.threatens(w, a);
  function armyLine(a) { const s = w.s, mt = a.f === me() ? R.meetOf(w, a) : null, goal = CASTLE[R.goalOf(a)].name, n = R.dayEnd(a) - s.day, prey = R.preyOf(w, a), g = R.grabOf(w, a); return prey ? `${nameOf(prey.officers[0])}의 군대를 ${a.f === me() ? '쫓음' : '쫓아옴'}${g ? ` · ${daysLeft(g - s.day)} ${a.f === me() ? '따라잡음' : '따라잡힘'}` : ''}` : mt ? `${daysLeft(mt.day - s.day)} ${josa(nameOf(mt.foe.officers[0]), '과/와')} 마주침` : a.kind === 'retreat' ? `${josa(goal, '으로/로')} 물러남 · ${daysLeft(n)} 도착` : a.kind === 'block' ? (R.blocksUs(w, a) ? '우리 길을 막음' : '길을 막으러 감') : n > 0 ? `${goal}까지 ${n}일` : `오늘 ${goal} 도착`; }

  // 단추를 누르고 있는 동안에는 단추가 든 판을 새로 그리지 않는다. 눌렀다 떼는 사이에 단추가 새것으로 바뀌면 누른 것이 사라지기 때문이다(빠른 시간에서는 하루가 0.1초도 안 된다). 손을 떼면 바로 그린다
  let press = 0, owed = false; const held = () => press > 0 && performance.now() - press < 1500, letGo = () => setTimeout(() => { press = 0; if (owed && !sc.dead) refresh(); });
  sc.on(window, 'pointerdown', e => { press = e.button === 0 && e.target.closest?.('button, [role=button]') ? performance.now() : 0; }, true); sc.on(window, 'click', () => { press = 0; }, true); for (const n of ['pointerup', 'pointercancel']) sc.on(window, n, letGo, true); sc.on(window, 'blur', e => { if (e.target === window) letGo(); });
  // ── 다시 읽기: 날이 바뀌거나 무엇을 시켰을 때 ──
  function refresh() {
    if (sc.dead) return; const s = w.s, thr = R.threats(w); top.refresh(R.totals(w)); view.setState(w, frac); hunt();
    for (const c of CASTLES) {
      const v = s.castles[c.id], mine = v.f === me(), b = cas[c.id], jail = R.jailedMine(w, c.id), weak = mine ? worn(c.id).length : 0, come = thr.some(a => R.goalOf(a) === c.id), text = `${c.name}, ${R.whose(w, c.id)}, ${c.gate && !v.troops ? '지키는 이 없음' : `병사 ${mine ? men(v.troops) : about(v.troops)}`}${come ? ', 적이 오는 중' : ''}${weak ? `, 지친 장수 ${weak}명` : ''}${jail.length ? `, ${names(jail)} 갇힘` : ''}`; if (b._t !== text) { b._t = text; b.setAttribute('aria-label', text); } b.classList.toggle('on', sel === c.id);
      const tag = jail.length && !mine ? [[jail.length > 1 ? `우리 장수 ${jail.length}명 갇힘` : `${nameOf(jail[0])} 갇힘`, 'info']] : weak ? [[`지친 장수 ${weak}명`, come ? 'bad' : 'info']] : null, k = tag ? tag[0].join() : ''; if (b._j !== k) { b._j = k; view.note(castle(c.id), tag); }
      if (memo?.own && memo.own[c.id] !== v.f) { memo.own[c.id] = v.f; if (mine && view !== BLANK) sfx('got-castle'); }      // 빛은 지도 그림이 스스로 낸다
    }
    if (picked?.kind === 'army' && !s.armies.some(a => a.id === picked.id)) { picked = null; view.select(null); } if (peek) { if (peek.x.kind === 'army' && !s.armies.some(a => a.id === peek.x.id) || peek.x.kind === 'envoy' && !rider(peek.x)) point(null); else { const n = peekOf(peek.x); if (!peek.e.firstChild?.isEqualNode(n)) { peek.e.classList.add('still'); peek.e.replaceChildren(n); } } }      // 날마다 새로 나타나며 깜박이지 않게, 글이 달라졌을 때만 바꾸고 다시 피어오르지 않는다
    showWay(); owed = held(); if (!owed) { drawMoves(thr); drawNews(); side?.tick?.(); if (note) drawNote(); hint(); } drawRoads(); air.set(w.season?.()); float();
  }
  // 왼쪽 목록: 몰려오는 적과 길 위의 우리 군대
  function drawMoves(thr) {
    const s = w.s, D = a => R.dayEnd(a) - s.day, to = a => CASTLE[R.goalOf(a)].name, mineA = s.armies.filter(a => a.f === me()), gath = R.gathering(w), sent = R.envoys(w), key = sent.map(e => e.id + e.stage + e.days).join() + '/' + [...(thr = [...R.hunting(w), ...thr]), ...mineA].map(a => a.id + a.kind + (a.prey || '') + R.goalOf(a) + D(a) + (R.meetOf(w, a)?.day || '')).join() + gath.map(g => g.f + g.to + (g.day1 - s.day)).join() + '/' + (picked?.id || ''); if (moves._k === key) return; moves._k = key;
    const row = (a, foe) => {
      const pr = R.preyOf(w, a), gr = R.grabOf(w, a), mt = pr ? null : R.meetOf(w, a), old = moves.querySelector(`[data-a="${a.id}"]`), b = h('button.w-move' + (foe ? '.foe' : '') + (picked?.kind === 'army' && picked.id === a.id ? '.on' : ''), { type: 'button', 'data-a': a.id, 'data-mark': 'none', 'aria-label': `${R.partyName(w, a)}의 군대 보기`, tip: () => { const n = b.querySelector('b'); return n.scrollWidth > n.clientWidth ? `<b>${n.textContent}</b><br>${b.querySelector('div span').textContent}` : ''; }, style: { '--fc': FACTIONS[a.f]?.color, ...(old ? { animation: 'none' } : {}) }, onclick: () => (aiming ? null : pickArmy(a.id)) }, man(R.headOf(w, a), { w: '2.9rem', name: false, f: a.f }),
        h('div', h('b', `${R.partyName(w, a)} → ${pr ? nameOf(pr.officers[0]) : mt && !foe ? nameOf(mt.foe.officers[0]) : to(a)}`), h('span' + (foe ? '.due' : ''), pr ? (gr ? `${daysLeft(gr - s.day)} ${foe ? '우리 군대가 따라잡힘' : '따라잡음'}` : foe ? '물러나는 우리 군대를 쫓아옴' : '물러나는 적을 쫓음') : mt ? `${daysLeft(mt.day - s.day)} ${foe ? josa(nameOf(mt.foe.officers[0]), '과/와') : '길에서'} 마주침` : `${daysLeft(D(a))} ${a.kind === 'retreat' ? '돌아옴' : foe ? '쳐들어옴' : a.kind === 'attack' ? `도착해 ${R.attackOf(w, R.goalOf(a))}` : '도착'}`))); return b;
    };
    const near = g => h('button.w-move.foe.soon', { type: 'button', style: { '--fc': FACTIONS[g.f]?.color, animation: moves.childElementCount ? 'none' : '' }, tip: '아직 떠나지 않음. 수비를 보고 그만둘 수도 있음', onclick: () => (aiming ? null : pick(g.to)) }, man(FACTIONS[g.f].lord, { w: '2.9rem', name: false, f: g.f }), h('div', h('b', `${FACTIONS[g.f].name} → ${CASTLE[g.to].name}`), h('span', `${CASTLE[g.from].name}에 군대 모으는 중`)));
    const walk = e => h('button.w-move.sent', { type: 'button', 'data-e': e.id, 'data-mark': 'none', style: { '--fc': FACTIONS[me()]?.color, ...(moves.querySelector(`[data-e="${e.id}"]`) ? { animation: 'none' } : {}) }, tip: envoyText(e), onclick: () => { if (!aiming) go({ kind: 'envoy', id: 'env:' + e.id }); } }, man(e.officer, { w: '2.9rem', name: false, f: me() }), h('div', h('b', `${nameOf(e.officer)} → ${e.stage === 'go' ? nameOf(FACTIONS[e.to].lord) : CASTLE[R.homeOf(e)]?.name || '우리 성'}`), h('span', `${daysLeft(e.days)} ${e.stage === 'go' ? '닿음' : '돌아옴'}`)));
    const head = (icon, t) => h('div.w-label', mic(icon), t);
    const rest = thr.slice(4), room = Math.max(2, 8 - Math.min(4, thr.length) - Math.min(2, gath.length) - Math.min(2, sent.length)), one = (a, t) => `${nameOf(R.headOf(w, a))} → ${to(a)}, ${daysLeft(D(a))} ${t}`, tail = mineA.sort((a, b) => D(a) - D(b)).slice(Math.min(4, room));
    moves.replaceChildren(...[thr.length || gath.length ? head('flame', '몰려오는 적') : null, ...thr.slice(0, 4).map(a => row(a, true)), rest.length ? h('span.w-more.foe', { tip: rest.map(a => one(a, '쳐들어옴')).join('<br>') }, `적 군대 ${rest.length}개 더 오는 중`) : null, ...gath.slice(0, 2).map(near), mineA.length ? head('flag', '길 위의 우리 군대') : null, ...mineA.slice(0, mineA.length - tail.length).map(a => row(a, false)), tail.length ? h('span.w-more', { tip: tail.map(a => one(a, a.kind === 'retreat' ? '돌아옴' : '도착')).join('<br>') }, `우리 군대 ${tail.length}개 더 있음`) : null, sent.length ? head('cup', '길 위의 사신') : null, ...sent.slice(0, 2).map(walk), sent.length > 2 ? h('span.w-more', { tip: sent.slice(2).map(envoyText).join('<br>') }, `사신 ${sent.length - 2}명 더 있음`) : null].filter(Boolean));
  }
  // 천하 소식: 새 일이 아래에 붙는다. 누르면 그 성을 보여 준다
  let newest = null; function drawNews() {
    const l = w.s.news, z = l.at(-1); if (lines._z === z && lines._n === l.length && lines.firstChild) return; lines._z = z; lines._n = l.length; const all = l.filter(n => n.text).slice(-7), at = all.indexOf(newest), BAD = /jailed|turned|killed|leave|warn|lost/;
    lines.replaceChildren(...(all.length ? all.map((n, i) => { const c = n.castle && CASTLE[n.castle], cls = (n.kind !== 'war' && n.kind !== 'rumor' ? '.mine' : '') + (BAD.test(n.kind) ? '.bad' : '') + (newest && at >= 0 && i > at ? '.new' : ''); return h((c ? 'button' : 'div') + '.wm-line' + cls, c ? { type: 'button', onclick: () => { if (!letter && !busy) go(castle(c.id)); view.pulse(castle(c.id), 'news'); } } : {}, newsIcon(n), h('span', n.text)); }) : [h('div.wm-line.none', '아직 소식 없음')])); newest = all.at(-1) || null;
  }
  // 아래 귀띔: 가장 슬기로운 우리 장수가 지금 할 만한 일을 알려 준다. 권하는 말이라 쉬움에서만 뜬다
  const wise = () => { const lord = FACTIONS[me()].lord; let b = lord, v = -1; for (const [id, o] of Object.entries(w.s.officers)) if (id !== lord && o.f === me() && o.state === 'ok' && OFFICER[id].int > v) { v = OFFICER[id].int; b = id; } return b; };
  // 시간이 빨리 흐르면 두 귀띔이 0.5초마다 번갈아 나와 읽을 수도 누를 수도 없다. 급하지 않은 귀띔끼리는 5초 동안 그대로 둔다
  const CALM = /^(march|visit|gift)$/, stays = a => CALM.test(a?.kind) && !(a.to && w.s.castles[a.to]?.f === me()) && !(a.kind === 'visit' && !quest()); let hintKey = null, hintT = 0, hintAt = -1e9, hintAct = null; function hint() {
    if (aiming) return; const now = performance.now(); if (speed && now - hintT < 500) return; hintT = now; const x = w.s.phase === 'flow' && R.advice(w) ? R.hint(w) : null, who = x && wise(), k = x ? who + x.text : ''; if (k === hintKey || speed && now - hintAt < 5000 && stays(hintAct) && CALM.test(x?.act?.kind)) return; hintKey = k; hintAt = now; hintAct = x?.act || null; if (!x) { foot.replaceChildren(back); return; }
    const old = foot.querySelector('.w-hint'), e = h('button.w-hint', { type: 'button', disabled: !x.act, 'data-feel': x.act ? 'confirm' : 'none', style: old ? { animation: 'none' } : {}, onclick: () => follow(x.act) }, man(who, { w: '6rem', name: false, f: me() }), h('span', h('small', `${nameOf(who)}의 귀띔`), h('span.tx', phrase(x.text))), x.act ? h('span.go', x.act.kind === 'visit' ? '융중 보기' : x.go, mic('go')) : h('i')); foot.replaceChildren(back, e);
  }
  // 도움말이나 편지의 답을 그대로 준비해 준다. 마지막 결정은 출진 화면에서 플레이어가 한다.
  function follow(a) {
    if (!a) return; if (a.kind === 'march') api.march({ from: a.from, to: a.to, pick: a.officers, troops: a.troops }); else if (a.kind === 'move') api.march({ from: a.from, to: a.to, mode: 'move', pick: a.officers?.length ? a.officers : R.adviseMove(w, a.from, a.to), troops: a.troops }); else if (a.kind === 'help') api.march({ from: a.from, to: a.to, mode: 'move', pick: a.officers, troops: a.troops });
    else if (a.kind === 'meet') { const f = R.threats(w).find(x => R.goalOf(x) === a.from && x.from === a.to); if (f) api.march({ from: a.from, to: a.to, meet: f.id, pick: a.officers, troops: a.troops }); } else if (a.kind === 'gift') openTop('relics', { tab: 'item', who: a.officer }); else if (a.kind === 'recall') pickArmy(a.army); else if (a.kind === 'visit') pickPlace(quest()?.place, true); else if (a.castle) { if (sel !== a.castle) pick(a.castle); }
  }
  // 편지에서 '되돌려요'를 고르면 바로 되돌린다
  function turnBack(id) { const a = w.s.armies.find(x => x.id === id), who = a && nameOf(R.headOf(w, a)), r = w.recall(id); if (!r.ok) return toast(r.why, 'bad'); toast(`${who}의 군대, ${josa(CASTLE[r.to || a.to].name, '으로/로')} 되돌아감`); refresh(); }

  // ── 시간 ──
  // byHand: 플레이어가 손수 멈춘 시간. 그동안은 군대를 보내도 저절로 흐르지 않아 여러 군대를 이어서 보낼 수 있다
  let byHand = false; const turn = n => { setSpeed(n); byHand = !speed; };
  function setSpeed(n) { if (over) return; if (n && blocked()) n = 0; if (note) { note.was = 0; if (n) shutNote(); } if (!n && speed) { hintT = 0; speed = 0; hint(); } speed = n; if (n) last = n; top.speed(n); el.classList.toggle('run', !!n); }
  const blocked = () => !!letter || !!aiming || busy > 0 || w.s.phase !== 'flow';
  function flow(dt) {
    if (!speed || blocked() || side?.modal) return; frac += dt * PACE[speed]; let n = 0;
    while (frac >= 1 && n < 4) { frac--; n++; const ev = w.advance(1) || []; if (ev.length || w.s.phase !== 'flow') { refresh(); take(ev); break; } }
    if (frac > 1) frac = 1; if (n) refresh();
  }

  // ── 소식: 중요한 일이면 멈추고 편지로 알린다 ──
  // 우리 성이 새 크기로 자랐다: 그 자리에서 망치 소리와 함께 새 성벽이 선다. 아무것도 멈추거나 가리지 않는다
  const built = id => { view.pulse(castle(id), 'grown'); [0, 170, 340, 600, 770, 940].forEach((t, i) => sc.later(() => sfx(i % 3 === 2 ? 'arrow-shield' : 'arrow-wood', { gain: .55 }), t)); sc.later(() => sfx('crowd-cheer', { gain: .3 }), 1150); };
  function line(evs, say = toast) {
    for (const ev of evs) { if (ev.t === 'grown') built(ev.castle); if (ev.t === 'letter') { queue.push({ script: ev, resume: true }); continue; } if (ev.stop && /^(envoy|plea|term|broke)$/.test(ev.t)) { queue.push({ envoy: ev }); continue; } const v = R.eventView(w, ev) || (ev.text && !ev.stop ? { level: 'note', text: ev.text, tone: '' } : null); if (!v) continue; v.t = ev.t; if (v.level === 'stop') queue.push(v); else say(v.text, v.tone); }
    queue.sort((a, b) => !!a.done - !!b.done);
  }
  const take = evs => { line(evs); next(); };
  const GLOW = { take: 'got', lose: 'lost', fall: 'grand', favor: 'grand', warn: 'news', battle: 'fight' };
  let opened = 0, aimed = null; const more_ = () => queue.length || w.s.phase !== 'flow';
  function next() {
    if (letter || over || busy) return; hintT = 0; const v = queue.shift(); if (!v) return standstill(); const was = speed; setSpeed(0); hush(); shutNote(); point(null); frac = 0; if (v.script) return story(v.script, was || (v.resume ? last : 0)); if (v.envoy) return openTop('envoyscene', { ev: v.envoy }, was || last);
    if (v.sound) sfx(v.sound); else sfx(v.tone === 'bad' ? 'news-bad' : v.tone === 'good' ? 'news-good' : 'news');
    const a = v.army && w.s.armies.find(x => x.id === v.army), aim = v.castle ? castle(v.castle) : a ? army(a.id) : null; aimed = aim ? [aim, { pad: { t: 13 * rem, r: 0, b: 29 * rem } }] : v.t === 'won' ? [{ x: 4, z: 0 }, { k: .03, ms: 2600, pad: { t: 0, r: 0, b: 22 * rem } }] : null; if (aimed) go(...aimed); if (aim && GLOW[v.t]) view.pulse(aim, GLOW[v.t]);      // 천하를 통일하면 멀리 물러나 온 천하를 한눈에 보여 준다
    const shut = (fn, resume) => () => { hideTip(); letter?.remove(); letter = null; el.classList.remove('quiet'); if (sc.dead || over) return; showWay(); fn?.(); if (over || busy) return; if (queue.length || w.s.phase !== 'flow') next(); else if (resume) setSpeed(last); };
    opened = performance.now(); const ans = w.s.phase === 'flow' ? (v.answers || []).filter(a => a.kind !== 'wait') : [],      // 바로 뒤에 싸움이 기다리면 군대를 움직일 수 없으니 답도 내놓지 않는다
      hold = (v.answers || []).find(a => a.kind === 'wait'), more = v.more?.filter(Boolean) || [];
    const main = v.done ? button(v.yes || '가기', shut(() => finish(v.done)), { kind: 'main', big: true, key: 'Enter', feel: 'grand' }) : button(v.yes || (hold ? '성에서 기다리기' : '계속하기'), shut(v.act, v.resume), { kind: 'main', key: 'Enter', feel: 'confirm' });
    const see = !v.done && (v.castle || v.army) && w.s.phase === 'flow' ? button(v.army ? (a?.f === me() ? '우리 군대 보기' : '적군 보기') : `${CASTLE[v.castle].name} 보기`, shut(() => { v.army && w.s.armies.some(a => a.id === v.army) ? pickArmy(v.army) : pick(v.castle); }), { kind: 'ghost' }) : null;
    const first = (v.first || []).reduce((n, k) => n || firstNote(ctx, k), null); if (v.done?.t === 'battle') import('../battle/pool.js').then(m => m.warm?.()).catch(() => {});
    const body = [v.text ? h('p', phrase(v.text)) : null, v.say ? h('p.say', `“${v.say}”`) : null, first, more.length ? h('div.also', more.map(x => h('span', x))) : null, v.keys ? h('div.keys', v.keys.map(([k, t]) => h('div', k ? h('span.key', keyName(k)) : h('i'), h('span', t)))) : null, hold ? h('p.hold', mic('castle'), h('span', hold.text)) : null].filter(Boolean);
    const who = (v.who || []).slice(0, 2), two = v.versus || who.length > 1; letter = h('div.w-letter' + (v.scene ? '.pic' : '') + (who.length ? '' : '.noface') + (two ? '.two' : '') + (v.tone ? '.t-' + v.tone : '') + (aimed ? '.low' : ''), { role: 'dialog', 'aria-modal': 'true', 'aria-label': v.title }, h('section.win.box', plaque(v.title), v.scene ? h('div.banner', scene(v.scene, { gone: () => sc.dead })) : null,
      who.map((id, i) => h('div.who' + (i ? '.r' : ''), man(id, { w: '12.4rem', f: w.s.officers[id]?.f, flip: i === 1, seals: R.seals(w, id).filter(k => k !== 'sworn') }))), v.stamp ? h('span.stampy' + (v.stamp === '은혜' ? '.ok' : ''), v.stamp) : null, body.length ? h('div.panel.paper.note' + (body.length < 2 ? '.one' : ''), body) : null,
      ans.length ? h('div.ans', ans.slice(0, 3).map(a => h('button.w-ans', { type: 'button', 'data-feel': 'confirm', onclick: a.kind === 'recall' ? shut(() => turnBack(a.army), v.resume) : shut(() => follow(a)) }, mic(a.kind === 'help' ? 'men' : a.kind === 'recall' ? 'boot' : 'swords'), h('span', a.text), mic('go')))) : null, h('div.row', see, main)));
    el.classList.add('quiet'); el.append(letter); showWay(); main.focus({ preventScroll: true });
  }
  // 지도에 있지만 시간이 흐를 수 없는 때: 1월, 싸움, 포로, 끝
  let tried = false; async function standstill() {
    const p = w.s.phase, add = ev => { const v = R.eventView(w, ev); if (v) { v.t = ev.t; queue.push(v); } }; if (over || letter || busy || p === 'flow') return; if (p === 'january') add({ t: 'january' }); else if (p === 'battle') add(w.s.pending); else if (p === 'won' || p === 'lost') add({ t: p });
    else if (p === 'captives') { if (tried) { queue.push({ level: 'stop', title: '사로잡은 장수가 기다림', text: '이 장수들을 어떻게 할지 정해야 시간이 흐름.', who: w.s.captives.slice(0, 2), yes: '만나 보기', act: () => { tried = false; standstill(); } }); tried = false; return next(); } tried = true; busy++; try { for (const id of [...w.s.captives]) { if (sc.dead) return; if (w.s.captives.includes(id)) await ctx.open?.('captive', { id }); } } finally { busy--; } if (sc.dead) return; refresh(); if (w.s.phase === 'captives') return standstill(); tried = false; return next(); } next();
  }

  // ── 고르기 ──
  function choose(x) { picked = x; view.select(x); if (x) view.pulse(x, 'pick'); }
  function pick(id) { if (letter || over || !CASTLE[id]) return; if (aiming) return decide(id); hideTip(); shutNote(true); if (sel === id && side) return again(); point(null); sel = id; sfx('map-city'); choose(castle(id)); showSide(openCastle(el, api, id)); reach(); look(id); refresh(); }
  function pickArmy(id) { if (letter || over || aiming) return; const a = w.s.armies.find(x => x.id === id); if (!a) return; hideTip(); shutNote(true); point(null); if (picked?.kind === 'army' && picked.id === id && side) return again(); sel = null; sfx('map-army'); choose(army(id)); view.highlight(null); showSide(openCastle(el, api, null, id)); go(army(id)); refresh(); }
  // 고른 우리 성에서 쳐들어갈 수 있는 성에 붉은 고리를 깐다. 목적지를 고르는 동안에는 옮겨 갈 수 있는 우리 성에도 푸른 고리를 깐다
  function reach() { hunt(); const q = source(), L = q ? R.goalsFrom(w, q).filter(r => r.ok) : [], of = k => L.filter(r => r.kind === k).map(r => r.id); view.highlight(q && (aiming || q.from) ? { attack: aiming?.only === 'move' ? [] : of('attack'), march: aiming ? of('move') : [] } : null); }
  let sideT = 0; const again = () => { if (performance.now() - sideT > TWICE) closeSide(); };
  function showSide(x) { side?.close(); side = x; sideT = performance.now(); hush(); el.classList.toggle('sheeted', !!x); foot.style.setProperty('--sheet', x ? sideW.toFixed(1) + 'rem' : '0rem'); netT = -1e9; }
  function closeSide() { if (side) sfx('ui-close'); side?.close(); side = null; el.classList.remove('sheeted'); netT = -1e9; sel = null; if (picked?.kind !== 'place') choose(null); view.highlight(null); foot.style.setProperty('--sheet', '0rem'); refresh(); }
  function look(id) { go(castle(id), w.s.castles[id].f === me() ? uncover(castle(id), view.zoom?.() ?? HOME.k, id) : {}); }      // 우리 성이면 쳐들어갈 이웃까지 창에 덮이지 않는 자리로

  // ── 우리 성으로 돌아가기: 군주가 있는 성이나 관문이나 군대로, 군주가 없으면 장수가 가장 많은 우리 성으로 ──
  const seat = () => { const s = w.s, L = FACTIONS[me()].lord, a = s.armies.find(a => a.f === me() && a.officers.includes(L)), at = s.officers[L]?.state === 'ok' ? s.officers[L].at : null, c = a ? null : s.castles[at]?.f === me() ? at : R.myCastles(w)[0]; return a ? army(a.id) : c ? castle(c) : null; }, nameAt = x => x.kind === 'army' ? `${nameOf(FACTIONS[me()].lord)}의 군대` : CASTLE[x.id].name;
  const leaveFar = () => { hideTip(); shutNote(); if (side && !side.modal && !(sel && w.s.castles[sel].f === me())) closeSide(); };
  function goHome() { const x = seat(); if (!x || letter || over || busy) return; leaveFar(); homeTo(x); sc.later(() => view.pulse(x, 'news'), 900); }
  function goRealm() { if (letter || over || busy) return; leaveFar(); view.center({ ms: 1300, ...uncover(null, view.middle().k) }); }
  function goLord(f) { if (f === me()) return goRealm(); if (letter || over || busy) return; leaveFar(); view.center({ f, ms: 1300, pad: { t: 12 * rem, b: 9 * rem, r: 14 * rem } }); }
  // 우리 성과 군대의 이름표가 하나도 보이지 않으면 아래 가운데에 돌아가는 단추를 띄운다. 멀리 갔다가 길을 잃지 않게
  const back = h('button.wm-back.off', { type: 'button', tabindex: '-1', 'data-feel': 'go', onclick: () => goHome() }, mic('castle'), h('span'), mic('go')); let lostT = 0;
  function lost(dt) {
    const s = w.s, on = !letter && !note && !busy && !over && !veiled && w.s.phase === 'flow' && view !== BLANK && !CASTLES.some(c => s.castles[c.id].f === me() && view.seen(castle(c.id))) && !s.armies.some(a => a.f === me() && view.seen(army(a.id))), x = on && seat();
    lostT = x ? lostT + dt : 0; const show = !!x && lostT > .7; if (x) { const t = `${josa(nameAt(x), '으로/로')} 돌아가기`; if (back.children[1].textContent !== t) back.children[1].textContent = t; } if (back.classList.contains('off') === show) { back.classList.toggle('off', !show); back.tabIndex = show ? 0 : -1; netT = -1e9; }
  }

  // ── 융중: 유비만 찾아갈 수 있는 초가집 ──
  const NTH = ['처음으로', '두 번째로', '세 번째로'], quest = () => { try { return w.quest?.() || null; } catch (e) { console.warn(e); return null; } };
  function pickPlace(id, again, home) { const q = quest(); if (letter || over || !id) return; hideTip(); if (note) { if (!again) shutNote(true); return; } if (!q) return; const was = speed; if (was) setSpeed(0); point(null); if (side) closeSide(); sfx('map-place'); choose(place(id)); go(place(id), home ? { k: .56, ms: 1300, pad: { r: 20 * rem, b: 8 * rem } } : { pad: { b: 8 * rem } }); note = { id, was, home, e: h('div.wm-place', { role: 'dialog', 'aria-label': '융중' }) }; drawNote(); if (!note) return; marks.append(note.e); note.e.querySelector('.btn.main:not(:disabled), .btn')?.focus({ preventScroll: true }); float(); }
  function shutNote(on) { if (!note) return; const was = note.was; note.e.remove(); note = null; if (picked?.kind === 'place') choose(null); if (on && was && !speed) setSpeed(was); }      // on이 참이면 쪽지를 열기 전의 빠르기로 다시 흐른다
  const later = () => { const c = note?.home; shutNote(true); if (c) homeTo(castle(c)); };      // 이야기 끝에 저절로 열린 쪽지(home)를 접으면 우리 성을 보여 준다
  function drawNote() {
    const q = quest(); if (!q) return shutNote(); const p = PLACES.find(x => x.id === note.id), k = [q.visits, q.can, q.why, q.days].join(); if (note.k === k) return; const had = note.e.contains(document.activeElement); note.k = k;
    const yes = button('찾아가기', () => visit(), { kind: 'main', big: true, off: !q.can, feel: 'grand' }), no = button('나중에', later, { kind: 'ghost', feel: 'cancel' });
    note.e.replaceChildren(h('div.panel.paper', h('h3', mic('hut'), p.name, han(p.han)), h('p', phrase(q.text || `${josa(nameOf(p.who), '이/가')} 사는 초가집`)),
      h('div.wm-steps', { role: 'list' }, ['첫 번째', '두 번째', '세 번째'].map((n, i) => h('span' + (i < q.visits ? '.did' : i === q.visits ? '.now' : ''), { role: 'listitem' }, h('b', n), i < q.visits ? '다녀옴' : i === q.visits ? '이번 방문' : '다음에'))), q.days ? h('p', phrase(`다녀오는 데 ${q.days}일쯤 걸림`)) : null, q.can ? null : h('p.why', phrase(q.why || '지금은 갈 수 없음')), h('div.row', no, yes)));
    if (had) note.e.querySelector('.btn.main:not(:disabled), .btn')?.focus({ preventScroll: true });
  }
  // 다녀오는 동안 날이 실제로 흐른다. 적이 움직이면 도중에 돌아온다. 그동안 생긴 일은 장면을 다 본 뒤에 알린다
  const hut = id => view.focus(place(id), { k: .92, ms: 1100, pad: { t: 7 * rem, b: 20 * rem } });
  async function visit() {
    const q = quest(), r = w.visit?.() || { ok: false, why: '지금은 갈 수 없음' }, late = []; if (!r.ok && !r.days) return toast(r.why, 'bad'); shutNote(); sfx('map-go'); frac = 0; line(r.events || [], (...a) => late.push(a));
    if (r.scene) { await tell(q.place, r.scene, 0); if (!sc.dead && w.s.phase === 'flow') homeTo(castle(q.from)); } if (sc.dead) return; toast(r.ok ? `융중에 다녀오는 동안 ${r.days}일 지남` : r.why, r.ok ? '' : 'bad'); for (const a of late) toast(...a); refresh(); if (!letter) next();
  }
  // 이야기 편지(서서, 황월영)는 장면으로 보여 준다. 서서의 편지를 읽고 나면 융중이 어디인지 바로 짚어 준다
  async function tell(at, scene, after) { if (at) hut(at); tale = true; el.classList.add('story'); await openTop('samgo', { scene }, after); tale = false; el.classList.remove('story'); }
  async function story(x, after) { const q = x.key === 'samgo0' ? quest() : null; await tell(q?.place, x, q ? 0 : after); if (!q || sc.dead || w.s.phase !== 'flow') return; if (!letter && !busy && !queue.length) pickPlace(q.place, true, q.from); else if (!letter || !aimed) homeTo(castle(q.from)); }

  // 다른 화면을 위에 연다. 그동안 시간은 멈춘다.
  async function openTop(name, p, after) { if (over) return; const was = after ?? speed, seat = ctx.settings?.seat; setSpeed(0); busy++; hideTip(); point(null); try { await ctx.open?.(name, p); } finally { busy--; shutT = performance.now(); if (!sc.dead) { opts(); refresh(); if (!letter && more_()) next(); else if (was && ctx.settings?.seat === seat) setSpeed(was); } } }      // 자리를 바꾸면 새로 앉은 사람이 형편을 볼 때까지 날을 세워 둔다
  function finish(v) { if (over) return; over = true; speed = 0; params.done?.(v); }
  // 안 되는 까닭을 알리는 말풍선은 누른 단추 위에 뜬다. 창 맨 위의 단추(추천대로)에서는 창의 제목을 덮으므로 그때만 단추 아래로 내린다
  function untitle(win) {
    const box = q => win.querySelector(q)?.getBoundingClientRect(), eye = new MutationObserver(L => { for (const b of L.flatMap(x => [...x.addedNodes])) { const t = box('.plaque'), k = box('.mr-bar'), r = b.className === 'fx-why' && t && k && b.getBoundingClientRect(); if (r && r.left < t.right && r.right > t.left && r.top < t.bottom && r.bottom > t.top) b.style.translate = `${b.style.translate.split(' ')[0]} ${k.bottom + .6 * rem}px`; } });
    const at = document.getElementById('feel'); if (at) eye.observe(at, { childList: true }); return () => eye.disconnect();
  }
  // 군대를 보낸다. 떠나면 가는 길이 잠깐 환하게 켜진다. 출진 창에서 '지도에서 고르기'를 누르면 고른 것을 그대로 들고 지도로 돌아온다
  function march(o) {
    const m = openMarch(el, api, o); setSpeed(0); busy++; point(null); shutNote(); const clear = untitle(m.el); m.done.then(r => {
      clear(); busy--; if (sc.dead) return; if (r?.again) return aim_({ from: r.again.from, keep: r.again });
      if (r) { closeSide(); refresh(); const a = w.s.armies.find(x => x.id === (r.army?.id ?? r.army)); if (a) { const p = R.pathOf(a), [x0, z0] = castleXZ(p[0]), [x1, z1] = castleXZ(p.at(-1)); sfx('map-go'); go({ x: (x0 + x1) / 2, z: (z0 + z1) / 2 }, { ms: 900 }); view.pulse(castle(p[0]), 'grand'); const foe = a.prey ? R.preyOf(w, a) : a.meet && R.meetOf(w, a)?.foe; if (foe) view.pulse({ kind: 'army', id: foe.id }, 'grand'); else lightUp(a.id); } }   // 마중은 길에서 만나므로 적의 성까지의 날수를 켜지 않는다
      if (!r && !side && !letter && !more_() && R.mine(w, o.from) && isTop(el)) { sel = null; pick(o.from); }
      if (!letter && more_()) next(); else if (r && !byHand) setSpeed(1);
    });
  }
  const api = { world: w, ctx, el, ask, toast, refresh, close: closeSide, pick, pickArmy, look, openTop, march, aim: aim_, light(r) { const t = r ? trailOf({ ...r, to: r.full?.path.at(-1) || r.path.at(-1) }) : null; if (!t && !lit) return; lit = !!t; flash = t; showWay(); }, setSpeed, get speed() { return speed; } };

  // ── 고른 성의 길: 날수와 지나는 땅. 성과 이름표를 비켜 길 위에 놓는다 ──
  let roads = []; function drawRoads() {
    if (roads.id === sel) return; for (const r of roads) r.e.remove(); roads = []; roads.id = sel; if (!sel) return;
    for (const r of ROADS) { if (r.a !== sel && r.b !== sel) continue; const to = r.a === sel ? r.b : r.a, z = r.zones.map(k => k.split(':')[0]), way = [...new Set(r.a === sel ? z : [...z].reverse())].filter(k => k !== 'plain'); const e = h('div.wm-road', h('div', h('b', { tip: `<b>${r.name || CASTLE[to].name}</b><br>${CASTLE[to].name}까지 ${r.days}일` }, CASTLE[to].name, h('em', `${r.days}일`)), way.map(k => h('i', { tip: `<b>${TERRAIN[k].name}</b> ${TERRAIN[k].desc}`, style: { backgroundImage: `url(${ASSETS}icons/terrain-${k}.webp)` } })))); marks.append(e); roads.push({ e, line: roadLine(sel, to), u: .5, want: .5, o: 0, lean: 0, w: 0, off: true }); }
    roads.t = 0;
  }
  // 길 표를 놓을 자리: 성, 이름표, 군대, 다른 표, 화면의 창과 겹치지 않는 곳. 창 밑에 깔리거나 이름표를 덮을 자리밖에 없으면 감춘다(날수는 출진 창에도 있다)
  const SPOT = [.5, .42, .58, .34, .66, .27, .73, .2, .8], spot = (r, u, o) => { const q = r.line.at(u), p = view.project({ x: q.x, z: q.z }), dz = q.dz * .75, l = Math.hypot(q.dx, dz) || 1; const x = p.x - dz / l * o * 5.4 * rem, y = p.y + q.dx / l * o * 2.6 * rem, W = innerWidth - wide(); return { x: p.on && r.hw ? Math.min(Math.max(x, r.hw + .5 * rem), W - r.hw - .5 * rem) : x, y: p.on && r.hh ? Math.min(y, innerHeight - r.hh - .5 * rem) : y, on: p.on && p.x < W }; };
  function settle() {
    // box의 끝은 글자가 있는 판이거나 성의 그림인지, 그리고 얼마까지는 걸쳐도 되는지. 글자 위에는 놓지 않고, 성의 그림은 여덟에 하나까지만 가린다: 더 덮으면 성을 가리키고 누르는 것을 가로챈다
    const box = [], over = (p, r, b) => { const x = Math.min(p.x + r.hw, b[2]) - Math.max(p.x - r.hw, b[0]), y = Math.min(p.y + r.hh, b[3]) - Math.max(p.y - r.hh, b[1]); return x > 0 && y > 0 ? x * y : 0; };
    for (const c of CASTLES) { const p = view.project(castle(c.id)); if (p.on && p.r) box.push([p.x - p.r * .9, p.top, p.x + p.r * .9, p.bottom, 5, true, p.r * 1.8 * (p.bottom - p.top) / 8]); } for (const [a, b, c, d, word] of view.taken()) box.push([a, b, c, d, word ? 6 : 2, word]);
    solid(-9, -9); for (const b of nets) box.push([b.left, b.top, b.right, b.bottom, 3]); for (const r of roads) if (!r.w) { const e = r.e.firstChild; r.w = e.offsetWidth / rem; r.h = e.offsetHeight / rem; }
    for (const r of roads) {
      let best = 1e9; const u0 = r.want, o0 = r.lean, was = r.off; r.hw = r.w * rem / 2; r.hh = r.h * rem / 2; for (const o of [0, 1, -1]) for (const u of SPOT) { const p = spot(r, u, o), v = box.reduce((s, b) => s + over(p, r, b) * b[4], 0) / (rem * rem) + Math.abs(u - .5) * 7 + Math.abs(o) * 2.4 + (u === u0 && o === o0 && !was ? -.8 : 0) + (p.on ? 0 : 4); if (v < best) { best = v; r.want = u; r.lean = o; r.p = p; } }
      r.off = nets.reduce((v, b) => v + over(r.p, r, [b.left, b.top, b.right, b.bottom]), 0) > r.hw * r.hh * 1.2 || box.some(b => b[5] && over(r.p, r, b) > (b[6] ?? .25 * rem * rem)); if (r.off) continue; if (was) { r.u = r.want; r.o = r.lean; } box.push([r.p.x - r.hw, r.p.y - r.hh, r.p.x + r.hw, r.p.y + r.hh, 6, true]);
    }
  }
  // 지도 위에 띄운 것들을 제자리로. 매 프레임 지도를 그린 바로 뒤에 부른다
  // 가만히 있을 때는 점 하나에 딱 맞춰 글자가 또렷하다
  const put = (e, x, y, on = true) => { const rest = Math.abs(x - e._x) + Math.abs(y - e._y) < .06, k = on ? rest ? `translate(${Math.round(x)}px,${Math.round(y)}px)` : `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)` : 'translate(-200vw,0)'; e._x = x; e._y = y; if (e._k !== k) { e._k = k; e.style.transform = k; } };
  // 판을 놓을 자리: 오른쪽, 왼쪽, 길을 켰을 때는 성의 위와 아래도(화면 끝의 성은 옆에 자리가 없다). 창에 걸리는 자리는 그 창의 위아래와 양옆으로 비킨 자리도 본다
  // 창에 걸치지 않고(창이 판의 글을 덮는다), 켜 둔 길(trace)과 그 길의 이름표(tags)와 가리킨 성을 가장 덜 덮는 곳에 놓는다
  function beside(p, g, W, H, y) {
    solid(-9, -9); const end = innerWidth - wide() - 8, gap = .5 * rem, walls = nets.map(b => [b.left, b.top, b.right, b.bottom]), tags = view.ahead?.() || [], home = [p.x - (p.r || 0) * .9, p.top ?? p.y, p.x + (p.r || 0) * .9, p.bottom ?? p.y], on = trace ? trace.map(q => view.project({ x: q[0], z: q[1] })) : [];
    const cut = (x, y, b) => Math.max(0, Math.min(x + W, b[2]) - Math.max(x, b[0])) * Math.max(0, Math.min(y + H, b[3]) - Math.max(y, b[1])), fit = x => Math.max(8, Math.min(x, end - W)), past = (x, dir) => { const x0 = x; for (let n = 0; n < 5; n++) { const b = tags.find(b => cut(x, y, b) > 0); if (!b) break; x = dir > 0 ? b[2] + .6 * rem : b[0] - .6 * rem - W; } return Math.abs(x - x0) < 16 * rem ? x : x0; };
    const hid = (x, y) => on.reduce((n, q) => n + (q.x > x - 14 && q.x < x + W + 14 && q.y > y - 14 && q.y < y + H + 14 ? .9 / on.length : 0), 0) + walls.reduce((s, b) => { const c = cut(x, y, b) / (W * H || 1); return s + (c > .003 ? .2 + c * 2 : 0); }, 0) + tags.reduce((s, b) => s + cut(x, y, b) / ((b[2] - b[0]) * (b[3] - b[1]) || 1) * .5, 0) + (cut(x, y, home) > 0 ? .8 : 0) + (x < 8 || x + W > end || y < 8 || y + H > innerHeight - 7 ? 2 : 0);
    // [가로, 세로, 덜 좋은 만큼, 자리의 번호]. 앞서 앉은 자리는 조금 더 쳐 준다: 비슷한 두 자리를 오가며 떨지 않게
    const L = [past(p.x + g, 1), past(p.x - g - W, -1)].map((x, i) => [x, y, i * .06]); if (trace) for (const x of [fit(p.x + 2 * rem), fit(p.x - W - 2 * rem), fit(p.x - W / 2)]) L.push([x, home[1] - H - 1.4 * rem, .1], [x, home[3] + 4.2 * rem, .12]);
    let best = [fit(p.x + g), y], low = 1e9, now = 0; const see = (x, v, less, id) => { const c = hid(x, v) + less - (peek.at === id ? .05 : 0); if (c < low) { low = c; now = id; if (c < 1.5) best = [x, v]; } };
    L.forEach(([x, v, less], i) => { see(x, v, less, i * 1000); walls.forEach((b, n) => { if (cut(x, v, b) > 0) [[x, b[1] - H - gap], [x, b[3] + gap], [b[2] + gap, v], [b[0] - W - gap, v]].forEach(([X, Y], k) => see(X, Y, less + .04 + Math.hypot(X - x, Y - v) / innerHeight, i * 1000 + n * 4 + k + 1)); }); }); peek.at = now; return best;
  }
  let casT = 0; function float(dt = 0) {
    casT -= dt; const f = document.activeElement?.closest?.('.w-cas'), mid = p => ((p.top ?? p.y) + (p.bottom ?? p.y)) / 2; if (casT <= 0) { lost(.4); casT = .4; for (const c of CASTLES) { const p = view.project(castle(c.id)); put(cas[c.id], p.x, mid(p)); } } else if (f) { const p = view.project(castle(f.dataset.id)); put(f, p.x, mid(p)); }
    if (roads.length) { roads.t -= dt; if (roads.t <= 0) { roads.t = .35; settle(); } for (const r of roads) { const k = dt ? Math.min(1, dt * 7) : 1; r.u += (r.want - r.u) * k; r.o += (r.lean - r.o) * k; const p = spot(r, r.u, r.o); put(r.e, p.x, p.y, p.on && !r.off && !el.classList.contains('waying')); } }
    if (peek) { const p = view.project(peek.x), W = peek.e.firstChild?.offsetWidth || 0, H = peek.e.firstChild?.offsetHeight || 0, g = Math.max(p.r || 0, (peek.x.kind === 'castle' && (cas[peek.x.id]._j || peek.e.querySelector('.way')) ? 9 : 4.8) * rem) + rem, [x, y] = beside(p, g, W, H, Math.max(5 * rem, Math.min(innerHeight - H - 8, mid(p) - H * .5))); put(peek.e, x, y, p.on); }
    if (note) { const p = view.project(place(note.id)), W = note.e.firstChild?.offsetWidth || 0, H = note.e.firstChild?.offsetHeight || 0; const gap = (p.r || 0) + 2.6 * rem, l = p.x - gap - W; put(note.e, l > rem ? l : Math.max(rem, Math.min(innerWidth - W - rem, p.x + gap)), Math.max(12.4 * rem, Math.min(innerHeight - H - rem, mid(p) - H * .5))); }
  }

  // ── 매 프레임 ── 다른 화면이 위를 덮고 있으면 지도는 세 번에 한 번만 그린다(이야기 장면이 지도를 비쳐 보일 때는 그대로 그린다)
  let skip = 0, lag = 0, tale = false; function step(dt) { flow(dt); lag += dt; if (busy && !isTop(el) && !(tale && document.querySelector('.w-samgo.bare')) && ++skip % 3) return; const d = Math.min(.1, lag); lag = 0; view.frame(d, frac); float(d); air.rain(view.clouds?.kind?.y || 0); }

  // ── 키보드 ──
  let shutT = -1e9;                              // 무언가를 마지막으로 접은 때. 바로 뒤의 Esc는 급히 한 번 더 누른 것이다
  // 스페이스는 초점이 얼굴이나 단추에 있어도 늘 시간을 멈추고 흐르게 한다
  sc.on(window, 'keydown', e => { if (e.code !== 'Space' || over || letter || busy || veiled || !isTop(el) || typing() || e.ctrlKey || e.altKey || e.metaKey) return; e.preventDefault(); e.stopPropagation(); if (e.repeat) return; turn(speed ? 0 : last || 1); sfx('ui-toggle'); }, true);
  sc.on(window, 'keydown', e => {
    if (over || veiled || !isTop(el) || busy || typing() || e.ctrlKey || e.altKey || e.metaKey) return; if (letter) { if (e.code === 'Space' || /Enter$/.test(e.code) && performance.now() - opened < 400) { e.preventDefault(); e.stopPropagation(); return; }      // 막 열린 편지가 읽기도 전에 닫히지 않게
      if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); const b = letter.querySelector('.btn.ghost') || letter.querySelector('.btn'); shutT = performance.now(); b?.click(); } else if (/^Arrow/.test(e.code)) arrows(e, [...letter.querySelectorAll('.btn, .w-ans')]); else enter(e, letter, () => letter.querySelector('.btn.main')?.click()); return; }
    if (enter(e, el)) return; if (/^(Digit|Numpad)[123]$/.test(e.code)) { turn(+e.code.slice(-1)); sfx('ui-toggle'); }
    else if (e.code === 'KeyG' && !aiming) { if (!e.repeat && w.lords) { sfx('ui-open'); top.envoys?.(sel && w.s.castles[sel]?.f); } }      // 외교. 성을 고른 채면 그 성의 군주부터
    else if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); const n = performance.now(); if (aiming) { aimStop(); shutT = n; } else if (note) { sfx('ui-cancel'); later(); shutT = n; } else if (side) { closeSide(); shutT = n; } else if (!e.repeat && n - shutT > 500) openTop('home', {}); }
    else if (/^Arrow/.test(e.code) && !side) { if (note) return arrows(e, [...note.e.querySelectorAll('.btn:not(:disabled)')]); e.preventDefault(); const f = document.activeElement?.closest?.('.w-cas'); cas[f ? toward(f.dataset.id, e.code) : cap].focus({ preventScroll: true }); }
  });
  // 그쪽에 있는 가장 가까운 성
  function toward(id, code) { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[code], [x, z] = castleXZ(id); let best = id, bv = 1e9; for (const c of CASTLES) { if (c.id === id) continue; const [a, b] = castleXZ(c.id), f = (a - x) * d[0] + (b - z) * d[1], s = Math.abs((a - x) * d[1]) + Math.abs((b - z) * d[0]); if (f < 1 || s > f * 2.4 + 2) continue; const v = f + s * 2.2; if (v < bv) { bv = v; best = c.id; } } return best; }
  // 바깥에서 update를 불러 주지 않으면 스스로 돈다
  let fed = 0, prev = performance.now(), raf = 0; const loop = n => { const dt = Math.min(.05, (n - prev) / 1000); prev = n; if (n - fed > 400) step(dt); raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); sc.add(() => cancelAnimationFrame(raf));

  refresh(); setSpeed(0); settleIn(); if (params.focus) pick(params.focus);
  // 처음 하는 사람에게 한 번만
  if (ctx.settings && !ctx.settings.seen?.map && w.s.phase === 'flow') { (ctx.settings.seen ||= {}).map = true; ctx.saveSettings?.(); queue.push({ level: 'stop', title: `${josa(nameOf(FACTIONS[me()].lord), '과/와')} 함께 천하를 하나로`, text: `성 ${R.towns().length}곳을 모두 차지하면 승리. 시간은 하루하루 흐름.`, who: [FACTIONS[me()].lord], keys: [['Space', '시간 멈춤과 흐름. 멈춘 동안에도 명령 가능'], ['', '우리 성을 누른 뒤 다른 성을 가리키면 가는 길과 날수가 보임'], ['', '그대로 오른쪽 클릭하면 그 성으로 출진'], ['', '지도를 끌면 이동, 휠을 굴리면 확대'], ...(R.advice(w) ? [['', '아래쪽 쪽지는 지금 할 만한 일']] : [])], yes: '시작하기', sound: 'horn' }); }
  linesReady.then(() => { if (sc.dead) return; if (params.events) take(params.events); else next(); });
  return { el, update(dt) { fed = performance.now(); step(Math.min(.05, dt)); }, close() { sc.end(); side?.close(); el.remove(); view.detach(); view.hover(null); view.select(null); view.highlight(null); view.trail(null); if (!shown) view.suspend?.(); view = BLANK; } };
}
