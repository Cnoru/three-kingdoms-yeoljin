// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 이야기 장면: 삼고초려의 대본과 이야기 편지를 한마디씩 보여 주고, 새 장수가 오면 크게 기뻐한다. 모습은 samgo.css
//   ctx.open('samgo', { scene: { key, title, lines:[{ who 장수 id|null, name, text }], joined:[장수 id] } })   다 보면 done()
//   그림은 assets/events/<key>.webp이고, 없으면 뒤에 펼쳐진 지도의 초가집이 그대로 비친다
//   다음: 아무 곳이나 누르기, Enter, 스페이스, →    앞의 말: ←    건너뛰기: Esc
import { h, button, plaque, han, hj, face, flag, icon, keycap, sfx, hush, hideTip, josa, phrase, portraitUrl } from './kit.js';
import { shell, scope, isTop, calm, typing, nameOf, OFFICER, FACTIONS, SKILLS, LINES } from './worldparts.js';
import { have } from './worldink.js';
import { statsAt } from '../data/growth.js';
import { kitName, kitSay } from '../data/kits.js';
import { growthOf, menText, artSay, secret, veil } from './arts.js';
import { ASSETS } from '../root.js';

const cssP = new Promise(ok => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.onload = l.onerror = () => ok(); setTimeout(ok, 4000); l.href = new URL('samgo.css', import.meta.url).href; document.head.append(l); });
const ASLEEP = { samgo3: 'samgo3a' }, VISIT = { samgo1: 0, samgo2: 1, samgo3: 2 };      // 세 번째 방문은 잠든 제갈량을 기다리는 그림으로 열고, 그가 처음 말할 때 깨어난 그림으로 바꾼다
const KID = { 동자: '童', 제갈균: '均', '수경 선생': '水' };                                                                  // 얼굴 그림이 없는 사람은 한자 한 글자
// 기뻐하는 장면의 글: 어떻게 왔는지, 이름 한자, 첫마디, 누가 무어라 기뻐하는지
const JOY = {
  zhugeliang: { how: '세 번 찾아간 끝에, 누운 용이 일어남', han: '諸葛亮', say: '부채 하나 들고 왔습니다. 바람은 때가 되면 빌려 오겠습니다.', glad: ['liubei', '선생을 얻으니, 물고기가 물을 만난 것 같소!'] },
  huangyueying: { how: '나무로 만든 소를 타고 찾아옴', han: '黃月英', glad: ['zhugeliang', '든든합니다. 이제 제 부채도 고쳐 주시겠습니까?'] },
};
// 등 뒤에서 퍼지는 빛살. 한 번만 그려 두고 천천히 돌린다
const rays = () => { const c = h('canvas.sg-rays', { width: 800, height: 800 }), g = c.getContext('2d'); g.translate(400, 400); const f = g.createRadialGradient(0, 0, 30, 0, 0, 400); for (const [t, a] of [[0, .3], [.3, .17], [.62, .08], [1, 0]]) f.addColorStop(t, `rgba(255,216,142,${a})`); g.fillStyle = f; for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, d = .055 + (k % 3) * .022; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - d) * 420, Math.sin(a - d) * 420); g.lineTo(Math.cos(a + d) * 420, Math.sin(a + d) * 420); g.fill(); } const o = g.createRadialGradient(0, 0, 0, 0, 0, 230); o.addColorStop(0, 'rgba(255,224,158,.34)'); o.addColorStop(1, 'rgba(255,200,110,0)'); g.fillStyle = o; g.fillRect(-400, -400, 800, 800); return c; };
const words = t => { let n = 0; return String(t).split(' ').flatMap((w, i) => [i ? ' ' : null, h('i', { style: { '--i': n++ } }, w)]); };

export function open(host, ctx, params = {}) {
  const sc = scope(), s = ctx.world?.s, S = params.scene || {}, lines = S.lines || [], joined = (S.joined || []).filter(id => OFFICER[id]), step = VISIT[S.key], lively = () => !calm(), set = ctx.settings || {};
  let i = -1, over = false, at = 0, gala = null;

  // ── 뼈대 ──
  const pic = h('div.sg-pic', { 'aria-hidden': 'true' }), L = h('div.sg-seat.l'), R = h('div.sg-seat.r'), text = h('div.sg-text', { 'aria-live': 'polite' }), dots = h('div.sg-dots', { 'aria-hidden': 'true' }, lines.map(() => h('i')));
  const go = button('다음', () => next(), { kind: 'main', key: 'Enter', feel: 'step' }), box = h('section.sg-box.panel', text, h('div.sg-go', go, dots)), skip = button('건너뛰기', () => leap(), { kind: 'ghost', slim: true, key: 'Escape', feel: 'cancel' });
  const el = shell(host, 'w-samgo', pic, h('div.sg-shade'), h('header.sg-top', plaque(S.title || '이야기', step == null ? null : '三顧草廬', { flat: true }), step == null ? null : h('div.sg-steps', { 'aria-hidden': 'true' }, [0, 1, 2].map(k => h('i' + (k < step ? '.did' : k === step ? '.now' : ''))))), h('div.sg-skip', skip), h('div.sg-stage', L, box, R));
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', S.title || '이야기'); el.style.display = 'none'; cssP.then(() => { el.style.display = ''; });
  const load = f => have(`${ASSETS}events/${f}.webp`).then(async im => { if (!im || sc.dead) return null; await im.decode?.().catch(() => 0); const n = im.cloneNode(); n.alt = ''; n.draggable = false; return n; });
  const t0 = performance.now(), woken = ASLEEP[S.key] ? load(S.key) : null; let awake = false; hush(); hideTip(); (S.art === false ? Promise.resolve(null) : load(ASLEEP[S.key] || S.key)).then(n => { if (sc.dead) return; if (n) pic.prepend(n); else el.classList.add('bare'); });
  const wake = () => { if (awake || !woken) return; awake = true; woken.then(n => { if (!n || sc.dead) return; n.className = 'wake'; n.style.animationDelay = `0s, -${((performance.now() - t0) / 1000).toFixed(2)}s`; el.classList.remove('bare'); pic.append(n); }); };      // 천천히 다가가던 자리 그대로 이어 바뀐다

  // ── 말하는 사람 ── 유비는 늘 왼쪽, 찾아온 사람과 만난 사람은 오른쪽. 황월영이 올 때는 제갈량이 왼쪽에 선다
  const left = l => l.who === 'liubei' || l.who === 'zhugeliang' && joined.includes('huangyueying'), key = l => l && (l.who || l.name), faces = {};
  const person = l => faces[key(l)] ||= l.who ? face(l.who, { w: '14.6rem', name: false, f: s?.officers[l.who]?.f }) : h('div.face.none.bare', { style: { '--w': '14.6rem', '--fc': '#7a6547' } }, h('span.sur', hj(KID[l.name] || '人')));
  function seat(box, l, on) {
    if (box._k !== key(l)) { box._k = key(l); box.replaceChildren(...(l ? [person(l), h('b', l.name || nameOf(l.who))] : [])); if (l && lively()) box.animate({ opacity: [0, 1], translate: [box === L ? '-2rem .6rem' : '2rem .6rem', '0 0'] }, { duration: 320, easing: 'cubic-bezier(.2,.8,.25,1)' }); }
    if (l && box.lastChild.tagName === 'B') box.lastChild.textContent = l.name || nameOf(l.who); box.classList.toggle('on', on);
  }
  function show(n) {
    const l = lines[n]; if (!l) return; if (l.who === 'zhugeliang') wake(); i = n; at = performance.now(); let a = null, b = null; for (let j = 0; j <= n; j++) { const x = lines[j]; if (key(x)) left(x) ? a = x : b = x; }
    const tell = !key(l), who = l.name || (l.who ? nameOf(l.who) : ''); seat(L, a, !tell && left(l)); seat(R, b, !tell && !left(l));
    box.className = 'sg-box panel ' + (tell ? 'tell' : 'paper ' + (left(l) ? 'l' : 'r')); text.replaceChildren(tell ? '' : h('small', who), h('p', words(l.text))); [...dots.children].forEach((d, k) => { d.className = k < n ? 'did' : k === n ? 'now' : ''; }); sfx('page', { gain: tell ? .6 : 1 });
  }
  function next() { if (over || gala) return; if (i + 1 < lines.length) show(i + 1); else leap(); }
  function leap() { if (over || gala) return; if (joined.length) joy(joined.shift()); else end(); }
  function end() { if (over) return; over = true; params.done?.(); }

  // ── 새 장수가 왔다 ── 깃발이 내려오고, 그림이 걸리고, 도장이 찍힌다
  function joy(id) {
    const d = OFFICER[id], J = JOY[id] || {}, W = LINES?.LINES?.[id] || {}, o = s?.officers[id] || {}, me = s?.player || d.f, F = FACTIONS[me], G = J.glad && s?.officers[J.glad[0]]?.f === me && s.officers[J.glad[0]].state === 'ok' ? J.glad : null, st = statsAt(id, o.lv || 1), one = x => Array.isArray(x) ? x[0] : x;
    const stamp = h('div.sg-seal', h('span', '得')), flash = h('div.sg-flash'), yes = button('계속하기', () => done(), { kind: 'main', big: true, key: 'Enter', feel: 'grand' }), R0 = k => { const v = Math.sin(k * 91.7 + 3.1) * 43758.5; return v - Math.floor(v); };
    // 새로 온 장수의 포인트는 모두 비어 있다. 이 자리에서 바로 찍을 수 있다
    const kit = h('div.sk'), skills = () => { const g = growthOf(ctx.world, id); kit.replaceChildren(...d.skills.map((k, i) => h('div', h('div' + veil(g, i), icon('skill-' + k, '3.1rem')), h('div', h('b', SKILLS[k].name), h('span' + (secret(g, i) ? '.ar-secret' : ''), artSay(g, i)))))); };
    const more = h('div.pts'), points = () => { skills(); const g = o.f === me ? growthOf(ctx.world, id) : null; more.replaceChildren(...(g ? [h('span', '레벨 ', h('b', g.lv)), h('span', icon('troop-' + g.troop, '1.9rem'), h('b', menText(g))), g.can ? h('button.ar-badge', { type: 'button', 'data-feel': 'open', tip: '무장기를 배우거나 강화할 포인트', onclick: () => spend() }, h('i.ar-medal'), h('span', '찍을 포인트'), h('b.num', String(g.points)), keycap('KeyP')) : null].filter(Boolean) : [])); };
    async function spend() { if (over || !more.querySelector('.ar-badge')) return; hideTip(); await ctx.open?.('arts', { id }); if (sc.dead) return; points(); at = performance.now(); yes.focus({ preventScroll: true }); }
    const view = h('div.sg-joy', { style: { '--fc': F.color, '--fd': F.dark || F.color } }, rays(), h('div.sg-cloth', h('div', han(F.flag))), h('div.sg-por', h('div.img', { style: { backgroundImage: `url("${portraitUrl(id)}")` } }), stamp),
      h('div.sg-txt', h('p.how', J.how || `${josa(d.name, '이/가')} 우리 깃발 아래에 섬`), h('h2', d.name, J.han ? han(J.han) : null), h('p.bio', phrase(one(W.bio) || d.look.note)), h('blockquote.panel.paper', J.say || one(W.join) || '오늘부터 함께하겠습니다.'),
        h('div.st', [['무력', st.str], ['통솔', st.lead], ['지력', st.int], ['정치', st.pol]].map(([k, v]) => h('div' + (v >= 90 ? '.hi' : ''), h('small', k), h('b', String(v)))), h('p.kt', h('b', kitName(id)), h('span', kitSay(id)))), more,
        kit,
        G ? h('div.glad', face(G[0], { w: '5.8rem', name: false, f: me }), h('p', h('small', nameOf(G[0])), `“${G[1]}”`)) : null),
      h('div.sg-dust', { 'aria-hidden': 'true' }, Array.from({ length: 30 }, (_, k) => h('i', { style: { left: R0(k) * 100 + '%', '--d': (4.5 + R0(k + 50) * 5).toFixed(2) + 's', '--w': (-R0(k + 90) * 9).toFixed(2) + 's', '--s': (.22 + R0(k + 130) * .3).toFixed(2) + 'rem', '--x': (R0(k + 170) * 8 - 4).toFixed(1) + 'rem' } }))),
      h('footer.sg-end', flag(me, { w: '2.6rem' }), h('b', `${josa(d.name, '이/가')} 합류함`), yes), flash);
    points(); gala = { view, done, spend }; at = performance.now(); el.classList.add('gala'); el.append(view); sfx('drum-mid'); yes.focus({ preventScroll: true });
    // 도장이 닿는 순간에 북, 빛, 흔들림이 한꺼번에 온다
    sc.later(() => { stamp.classList.add('in'); sfx('seal'); sfx('drum-big'); if (!lively()) return; if (set.flash !== false) flash.animate({ opacity: [0, .5, 0] }, { duration: 420, easing: 'ease-out' }); if (set.shake !== false) view.animate({ translate: ['0 0', '.3rem .4rem', '-.22rem -.16rem', '.1rem .06rem', '0 0'] }, { duration: 300 }); }, lively() ? 820 : 0);
    sc.later(() => sfx('recruit'), 980); sc.later(() => sfx('crowd-cheer', { gain: .55 }), 1250);
    function done() { if (over || !gala || performance.now() - at < 700) return; if (joined.length) { const old = view; gala = null; joy(joined.shift()); old.remove(); } else end(); }
  }

  // ── 누르기와 글쇠 ──
  const press = () => { if (performance.now() - at < 160) return; gala ? gala.done() : next(); };
  el.addEventListener('click', e => { if (!e.target.closest('button, .sk, .st')) press(); });
  sc.on(window, 'keydown', e => {
    if (over || !isTop(el) || typing() || e.ctrlKey || e.altKey || e.metaKey) return; const c = e.code; if (!/^(Enter|NumpadEnter|Space|Escape|ArrowLeft|ArrowRight|ArrowUp|ArrowDown|KeyP)$/.test(c)) return; e.preventDefault(); e.stopPropagation(); if (e.repeat) return;
    if (c === 'KeyP') { gala?.spend(); } else if (gala) { if (!/^Arrow/.test(c)) gala.done(); } else if (c === 'Escape') { sfx('cancel'); leap(); } else if (c === 'ArrowLeft' || c === 'ArrowUp') { if (i > 0) show(i - 1); } else press();
  }, true);
  if (lines.length) { sfx(step == null ? 'news' : 'map-place'); show(0); go.focus({ preventScroll: true }); } else sc.later(leap, 0);
  return { el, close() { sc.end(); el.remove(); } };
}
