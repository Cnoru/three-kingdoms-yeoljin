// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 맞붙기 전: 두 장수의 초상이 양쪽에서 미끄러져 들어와 한마디씩 주고받고 약 2초 뒤에 사라진다. 가운데는 비워서 다가오는 군대가 보인다.
//   open(host, ctx, { battle, round, done, speed, practice }) → { el, leave(), close() }   누르거나 아무 키나 누르면 바로 넘어간다.
//   warm(ids)는 다음에 나올 초상을 미리 풀어 둔다
import { h, sfx, seal, face, flag, han } from './kit.js';
import { OFFICER, TROOP, START_MARKS } from '../data/officers.js';
import { FACTIONS } from '../data/world.js';
import * as P from './hud-parts.js';

export const warm = ids => P.preload(ids, [18]);
const quote = s => '\u201c' + s.replace(/^[\u201c"']|[\u201d"']$/g, '') + '\u201d';

// 누가 무슨 말을 할까: 이번 천하에서 맺힌 원한 → 정해 둔 짝의 말 → 본래 이야기의 원한 → 이어 싸우는 말이나 출전의 말.
// 같은 두 장수가 한 전투에서 다시 만나면 앞에 한 말을 되풀이하지 않는다.
function lines(teams, ctx) {
  const M = P.memo, plain = (o, t) => P.officerLine(o.id, M.last?.winner === t && M.last.ids?.[t]?.includes(o.id) ? 'stay' : 'start');
  const all = teams[0].flatMap(a => teams[1].map(b => [a, b])).filter(w => !M.met.has(w[0].id + w[1].id)), mad = w => w.findIndex((o, t) => o.target && o.target === w[1 - t].id), old = w => { const o = w[mad(w)]; return START_MARKS.some(m => m.kind === 'grudge' && m.who === o.id && m.to === o.target); };
  const rage = w => { const t = mad(w), tip = P.sealsOf(w[t], ctx, teams[1 - t].map(o => o.id)).find(x => x.k === 'grudge')?.tip; M.mad.add(w[t].id); return { who: w, say: w.map((o, i) => i === t ? P.officerLine(o.id, 'grudge') : plain(o, i)), why: w.map((o, i) => i === t ? tip : null), talk: true }; };
  const angry = all.filter(w => mad(w) >= 0), fresh = angry.find(w => !old(w)); let r = fresh ? rage(fresh) : null;
  if (!r) for (const w of all) { const p = P.pairLines(w[0].id, w[1].id); if (p) { r = { who: w, say: [...p], why: [], talk: true }; break; } }
  if (!r) r = angry[0] ? rage(angry[0]) : { who: teams.map(L => L[0]), say: teams.map((L, t) => plain(L[0], t)), why: [], talk: false };
  for (let i = 0; i < 6 && r.say[0] && r.say[0] === r.say[1]; i++) r.say[1] = P.officerLine(r.who[1].id, 'start'); if (r.say[0] === r.say[1]) r.say[1] = null;
  M.met.add(r.who[0].id + r.who[1].id); return r;
}

export function open(host, ctx, params = {}) {
  const b = params.battle || ctx?.battle, r = params.round || b?.round, k = 1 / Math.max(1, (params.speed || 1) * .6), ms = t => t * k; let over = false, gone = false, T = 0;
  const teams = [0, 1].map(t => (r?.off?.[t] || b?.sides?.[t]?.officers?.slice(0, 1) || []).filter(o => !o.absent));
  // .vscene: 걷히는 동안 그 위에서 누른 것은 전장으로 새게 한다(game/fight.js의 field)
  const el = h('div.vs.vscene.nohit', { role: 'dialog', 'aria-label': teams.map(L => L.map(o => o.name).join(', ')).join(' 대 ') }), [A, B] = teams.map(L => L[0]); if (!A || !B) { queueMicrotask(() => params.done?.()); return { el, leave() {}, close() {} }; }
  const { who, say, why, talk } = lines(teams, ctx);
  const side = t => {
    const L = teams[t], duo = L.length > 1, o = L[0], d = OFFICER[o.id] || {}, tr = TROOP[o.troop || d.troop], fid = b?.sides?.[t]?.faction || o.f || d.f, fac = FACTIONS[fid] || {};
    const pics = h('div.vs-pics', L.map((q, i) => h('div.vs-pic.k' + i, face(q.id, { w: duo ? '14.5rem' : '18rem', flip: t === 1, color: fac.color, name: false })))), nk = !duo && P.nick(o.id);
    const nm = h('div.vs-name', flag(fid, { w: '3rem' }), h('div', h('b', L.map(q => q.name || OFFICER[q.id]?.name).join(' · ')), h('small', (duo ? [params.practice ? null : fac.name, ...new Set(L.map(q => TROOP[q.troop]?.short))] : [d.zi, nk, nk ? null : tr?.short]).filter(Boolean).join(' · '))));
    const ln = say[t] ? h('div.vs-line.parch', h('p', P.fold(quote(say[t]), 15.6)), duo ? h('small', who[t].name) : null, why[t] ? h('div.why', seal('grudge', { tip: false }), h('span', why[t])) : null) : null;
    return { e: h('div.vs-side' + (t ? '.r' : '') + (duo ? '.duo' : ''), { style: { '--fc': fac.color || '#6b5f50' } }, pics, nm, ln), pics, nm, ln };
  };
  const S = [side(0), side(1)], mid = h('div.vs-mid', han('對'), h('b', '대')), skip = h('div.vs-skip', '아무 키나 누르면 넘어감'); el.append(h('div.vs-dim'), S[0].e, S[1].e, mid, skip);
  P.whenStyled(el, 'hud.css', 'versus.css'); host.append(el);
  const fx = (e, f, o) => e && P.anim(e, f, { ...o, duration: ms(o.duration), delay: ms(o.delay || 0) });
  fx(el.firstChild, [{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
  S.forEach((s, t) => {
    const X = v => `${(t ? 1 : -1) * v}rem 0`;
    fx(s.pics, [{ translate: X(46), opacity: 0 }, { translate: X(-1.2), opacity: 1, offset: .32 }, { translate: X(-2.4), opacity: 1 }], { duration: 1700, delay: t * 60, easing: 'cubic-bezier(.1,.8,.25,1)' });
    fx(s.nm, [{ translate: X(9), opacity: 0 }, { translate: X(-2.4), opacity: 1 }], { duration: 340, delay: 220 + t * 60 }); fx(s.ln, [{ opacity: 0, translate: `${(t ? 1 : -1) * -2.4}rem 1rem` }, { opacity: 1, translate: X(-2.4) }], { duration: 260, delay: 400 + t * 300 });
  });
  fx(mid, [{ opacity: 0, scale: 2.3, rotate: '7deg' }, { opacity: 1, scale: .93, rotate: '0deg', offset: .72 }, { opacity: 1, scale: 1, rotate: '0deg' }], { duration: 290, delay: 360 }); fx(skip, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 700 }); sfx('sword-draw', { gain: .7, delay: ms(80) / 1000 }); sfx('drum-big', { delay: ms(420) / 1000 });
  const off = () => { clearTimeout(T); removeEventListener('keydown', onKey, true); el.removeEventListener('pointerdown', leave); };
  function leave() {
    if (over) return; over = true; off(); S.forEach((s, t) => { P.anim(s.e, [{ translate: '0 0', opacity: 1 }, { translate: `${t ? 30 : -30}rem 0`, opacity: 0 }], { duration: 220, easing: 'cubic-bezier(.5,0,.85,.4)' }); }); P.anim(mid, [{ opacity: 1 }, { opacity: 0 }], { duration: 130 }); skip.remove();
    let told = false; const end = () => { if (told) return; told = true; params.done?.(); }, a = P.anim(el, [{ opacity: 1 }, { opacity: 0 }], { duration: 230, easing: 'ease-in' }); a.onfinish = end; setTimeout(end, 420);
  }
  function onKey(e) { if (e.repeat || ['Tab', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'AltLeft'].includes(e.code) || document.querySelector('.veil')) return; leave(); }
  el.addEventListener('pointerdown', leave); addEventListener('keydown', onKey, true); T = setTimeout(leave, ms(talk ? 3100 : 2500));
  return { el, leave, close() { if (gone) return; gone = over = true; off(); el.getAnimations?.({ subtree: true }).forEach(a => a.cancel()); el.remove(); } };
}
