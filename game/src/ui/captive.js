// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 사로잡은 장수를 어떻게 할지 정한다. 네 가지 처분마다 좋은 점과 뒤탈, 마음이 바뀔 사람의 얼굴이 처음부터 모두 보인다. 고르면 이 화면이 world.decideCaptive를 부른다.
// params { id }. done({ choice }) 옥에 있는 장수를 보기만 하고 돌아가면 choice는 null
import { h, button, josa, comma, sfx, seal, face, flag, han, bar, keycap, hideTip, phrase, hush, feel, ask as kitAsk, toast as kitToast } from './kit.js';
import { ico } from './worldink.js';
import { scope, isTop, typing, arrows, enter, calm, scene, nameOf, names, label, menuBar, rays, dateText, sayOf, linesReady, firstNote, vigorTip, LINES, OFFICER, CASTLE, SKILLS, ITEM, FACTIONS } from './worldparts.js';
import * as R from './worldread.js';
import * as P from './hud-parts.js';
import { stage, stamp, warns, colorOf, pct, LIFE } from './fightparts.js';
import { kitName } from '../data/kits.js';
import { growthOf, menText, artTip, secret, veil } from './arts.js';
import { bookMark } from './bookparts.js';
import { pointsAt } from '../data/growth.js';
import { ROLE_NAME } from '../data/skills.js';

P.css('fightparts.css'); P.css('captive.css');

const CH = { recruit: '登', release: '放', jail: '囚', execute: '斬' }, SHORT = { recruit: '우리 장수로 맞이함', release: '돌려보내고 은혜를 남김', jail: '옥에 두고 마음을 돌림', execute: '다시는 볼 수 없음' }, MARK = { recruit: ['得', 'gold'], release: ['放', 'jade'], jail: ['囚', 'steel'], execute: ['斬', 'ash'] };
const LADY = new Set(['sunshangxiang', 'huangyueying', 'diaochan', 'daqiao', 'xiaoqiao', 'caiyan', 'zhurong']), MOOD = { recruit: 'joined', release: 'freed', jail: 'jailed', execute: 'dead' }, WILL = ['거의 가망 없음', '어려워 보임', '반반', '따를 것 같음', '기꺼이 따름'];

export function open(host, ctx, params = {}) {
  const sc = scope(), w = ctx.world, s = w.s, id = params.id, me = s.player, o = s.officers[id] || {}, d = OFFICER[id], ask = ctx.ask || kitAsk, toast = ctx.toast || kitToast, fresh = s.captives.includes(id), born = performance.now();
  let view = w.captiveView(id), refused = '', busy = false, over = false, ended = null, still = born + 400; const el0 = { el: null };
  const V = k => view.find(x => x.choice === k), quit = v => { if (over) return; over = true; hideTip(); if (el0.el) { el0.el.classList.add('go'); el0.el.inert = true; } sc.later(() => params.done?.({ choice: v }), calm() || !el0.el ? 0 : 200); };
  if (!d || !view.length) { sc.later(() => quit(null), 0); return { el: null, close() { sc.end(); } }; }

  // ── 처음 하는 말 ──
  function first() {
    if (view[0]?.waited && view[0].voice) return view[0].voice; const said = sayOf(id, fresh ? 'captured' : 'jail'); if (said) return said; const g = R.grudgeOf(s, id), f = R.favorOf(s, id), v = R.feel(w, id).level; if (!fresh) return LADY.has(id) ? (v >= 3 ? '긴 세월이었습니다. 말씀해 보십시오.' : '무슨 일로 오셨습니까. 제 마음은 그대로입니다.') : v >= 3 ? '긴 세월이었소. 할 말이 있으면 들어 보겠소.' : '무슨 일로 찾아왔소? 내 마음은 변함이 없소.';
    if (LADY.has(id)) return g ? '지난 일은 잊지 않았습니다. 뜻대로 하십시오.' : v >= 3 ? '이렇게 뵙게 될 줄은 몰랐습니다.' : '분하지만 오늘은 제가 졌습니다.';
    return R.isLord(id) ? '하늘이 나를 버리는가. 뜻대로 하시오.' : g ? '지난 일을 잊지 않았다. 어서 끝내라.' : f ? '또 그대의 손에 잡혔구려.' : v >= 3 ? '패한 장수가 무슨 말을 하겠소. 뜻대로 하시오.' : v >= 2 ? '분하지만 오늘은 내가 졌소.' : '두 주인을 섬길 생각은 없소. 어서 베시오.';
  }

  // ── 누구인가, 무엇을 데려오나 ──
  const waited = view[0]?.waited, by = o.by && s.officers[o.by] ? nameOf(o.by) : null, where = waited ? view[0].title : fresh ? `${o.place ? o.place + '에서 ' : ''}${by && o.by !== id ? josa(by, '이/가') + ' ' : ''}사로잡음` : `${CASTLE[o.at]?.name || ''} 옥에 갇혀 있음. ${dateText(o.since, s.day)}부터`;
  const rib = h('p.rib', where), names_ = h('div.nm', h('h1', d.name), d.zi ? h('span.zi', `자는 ${d.zi}`) : null, h('span.sl', R.seals(w, id).map(k => seal(k)))), quote = h('div.cp-say.parch', { 'aria-live': 'polite' });
  const say = t => { quote.classList.remove('in'); void quote.offsetWidth; quote.replaceChildren(h('p', t)); quote.classList.add('in'); };
  function bio() { const t = waited ? view[0].story : LINES?.LINES?.[id]?.bio || ''; const L = t.split(/(?<=[.!?])\s+/); let out = ''; for (const x of L) { if (out && out.length + x.length > 104) break; out += (out ? ' ' : '') + x; } return out; }
  function about() {
    const st = R.stats(w, id), v = R.vigorOf(w, id), f = R.feel(w, id), its = o.items.map(k => ITEM[k]).filter(Boolean), g = growthOf(w, id), nick = P.nick(id);
    return [h('p.ds', h('span', `레벨 ${o.lv}`), h('span', { tip: '우리 장수가 되면 이끌 수 있는 병사. 따르던 병사는 데려오지 않음' }, P.arm(g.troop), h('b', menText(g))), h('span.hp' + (v.ready ? '' : '.low'), { tip: () => vigorTip(v) }, '체력', bar(v.k, v.ready ? LIFE : 'var(--bad)'), h('b', pct(v.k))), nick ? h('span.nick', nick) : null), h('p.bio', phrase(bio())), quote,
      h('div.cp-info', h('div.st', [['무력', st.str], ['통솔', st.lead], ['지력', st.int], ['정치', st.pol]].map(([k, n]) => h('div' + (n >= 90 ? '.hi' : n < 50 ? '.lo' : ''), h('small', k), h('b', String(n))))),
        h('div.mind', h('small', '지금 마음'), h('div.steps', { 'data-level': f.level, 'aria-hidden': 'true' }, [0, 1, 2, 3, 4].map(k => h('i' + (k <= f.level ? '.on' : '')))), h('p', f.text))),
      h('div.cp-has', h('span.kit', h('small', '무장기'), h('b', kitName(id)), bookMark(o)), g.skills.map((k, i) => { return h('div', { tip: artTip(g, i) }, h('span.ic' + veil(g, i), ico('skill-' + k, '2.9rem', 'star'), h('i', 'QWER'[i])), h('span', h('small' + (secret(g, i) ? '.ar-secret' : ''), secret(g, i) ? '배우면 알게 됨' : ROLE_NAME[SKILLS[k].role] || '무장기'), h('b', SKILLS[k].name))); }), its.map(i => h('div.item', { tip: i.desc }, ico('item-' + i.id, '2.9rem', 'item-' + i.kind), h('span', h('small', R.itemPower(i) || '보물'), h('b', i.name)))))];
  }

  // ── 네 가지 처분: 왼쪽에 이름, 가운데에 좋은 점과 뒤탈, 오른쪽에 마음이 바뀌는 사람 ──
  const tie = x => R.tieOf(s, id, x), SAYS = { favor: '은혜', grudge: '원한' }, rows = h('div.cp-rows', { role: 'group', 'aria-label': '어떻게 할지 정하기' }), area = h('div.cp-area', label('어떻게 할지 정하기', h('span.r', '얼굴은 마음이 바뀌는 사람')), rows);
  const person = (x, kind, note) => h('span.pp' + (kind ? '.' + kind : '.sad'), { 'data-who': x, tip: `<b>${nameOf(x)}</b> ${x === id ? '' : tie(x) + '. '}${note}` }, face(x, { w: '3.1rem', name: false }), h('em', kind ? SAYS[kind] : '마음 상함'));
  const folk = v => [...v.reacts.map(r => person(r.id, r.kind, r.kind === 'favor' ? '은혜를 마음에 새김' : r.later ? '두 해가 지나면 원한을 품음' : '원한을 품음')), ...(v.upset || []).map(x => person(x, null, '우리 편이지만 마음이 크게 상함'))];
  function choices() {
    const said = !!refused; rows.replaceChildren(...view.map((v, i) => {
      const no = said && v.choice === 'recruit', off = v.locked || no, safe = /^원한을 품을 사람(은|이)? ?없(어요|음)\.?$/.test(v.cost), F = folk(v), why = no ? '이미 거절함. 다른 것을 골라야 함' : v.why || '지금은 고를 수 없음', gain = v.choice === 'recruit' && v.gain ? `${v.gain.replace(/[^.!?]$/, '$&.')} 무장기 포인트 ${pointsAt(o.lv)}개를 새로 찍음` : v.gain;
      return h('button.cp-row.k-' + v.choice + (no ? '.no' : ''), { type: 'button', 'data-k': v.choice, 'data-feel': v.choice === 'execute' ? 'open' : 'grand', 'data-maybe': v.choice === 'recruit' || null, 'aria-disabled': off ? 'true' : null, 'data-why': off ? why : null, onclick: () => pick(v.choice) },
        han(CH[v.choice], 'ht'), h('span.ti', h('b', v.name, keycap('Digit' + (i + 1))), h('small', SHORT[v.choice])),
        h('span.tx', no ? [h('span.minus', h('span', phrase(refused))), h('span.none', '옥에 가두면 다음 1월에 다시 설득할 수 있음')] : v.locked ? h('span.none', h('span', phrase(v.why))) : [h('span.plus', h('i', '얻는 것'), h('span', phrase(gain))), h(safe ? 'span.none' : 'span.minus', h('i', '조심할 점'), h('span', phrase(v.cost)))]),
        off ? null : v.choice === 'recruit' ? h('span.will', h('small', '따를 마음'), h('b', { 'data-level': v.feel?.level ?? 0 }, WILL[v.feel?.level ?? 0])) : F.length ? h('span.fs' + (F.length > 4 ? '.many' : ''), F.slice(0, 5), F.length > 5 ? h('i', `+${F.length - 5}`) : null) : null);
    }));
  }
  const rowOf = k => rows.querySelector(`[data-k="${k}"]`), firstOpen = () => [...rows.children].find(x => x.getAttribute('aria-disabled') !== 'true') || rows.firstElementChild;

  // ── 고르기 ──
  async function pick(k) {
    if (busy || ended || over || performance.now() < still) return; const v = V(k); if (!v) return; if (v.locked || k === 'recruit' && refused) { feel.deny(rowOf(k), rowOf(k)?.dataset.why); return; } busy = true; hideTip();
    if (k === 'execute') {
      const up = v.upset || [], fav = R.favSeats(w, id), g = v.reacts.map(r => r.id); const ok = await ask({ title: `${josa(d.name, '을/를')} 정말 베기`, text: '한번 베면 되돌릴 수 없음', danger: true, feel: 'grand', yes: '베기', no: '다시 생각하기', body: warns([...fav.map(() => ({ who: [id], text: '내가 아끼는 장수', mark: seal('fav') })), ...(s.wish.includes(id) ? [{ who: [id], text: '점찍어 둔 장수', mark: seal('wish') }] : []), ...(g.length ? [{ who: g, text: `${josa(names(g, 4), '이/가')} 원한을 품음`, mark: seal('grudge') }] : []), ...(up.length ? [{ who: up, text: `우리 편 ${names(up, 4)}의 마음이 크게 상함` }] : [])]) });
      if (!ok || sc.dead) { busy = false; rowOf(k)?.focus({ preventScroll: true }); return; }
    }
    const its = [...o.items], r = w.decideCaptive(id, k); if (k === 'recruit' && !r.ok) return refuse(r); if (!r.ok) { busy = false; toast(r.line || '지금은 고를 수 없음', 'bad'); view = w.captiveView(id); choices(); return; } finish(k, v, r, its);
  }
  const quoted = t => /“(.+)”/.exec(t)?.[1], plain = t => t.replace(/\s*“.*”\s*/, ' ').trim();
  // 거절: 고개를 젓고, 등용 줄이 잠긴다. 줄의 자리와 번호, 초점은 그대로 두고 0.4초 동안 아무것도 받지 않아서, 급히 두 번 눌러도 다른 처분(되돌릴 수 없다)으로 넘어가지 않는다
  function refuse(r) {
    sfx('ui-deny'); pic.classList.remove('shake'); void pic.offsetWidth; pic.classList.add('shake'); say(quoted(r.line) || sayOf(id, 'refuse') || '…'); refused = plain(r.line) || '거절함'; view = w.captiveView(id); choices(); busy = false; still = performance.now() + 400; rowOf('recruit')?.focus({ preventScroll: true });
  }
  // 정해진 뒤: 도장이 찍히고, 장수가 한마디 하고, 마음이 바뀐 사람의 얼굴이 하나씩 나타난다
  function finish(k, v, r, its) {
    ended = k; busy = false; const line = quoted(r.line) || sayOf(id, { recruit: 'join', release: 'freed', jail: 'jailed', execute: 'last' }[k]), re = r.reacts || [], up = k === 'execute' ? v.upset || [] : [], next = s.captives.length, T = plain(r.line).split(/(?<=[.!?])\s+/).filter(Boolean).slice(1), title = { recruit: `${josa(d.name, '이/가')} 우리 장수가 됨`, release: `${josa(d.name, '을/를')} 풀어 줌`, jail: `${josa(d.name, '을/를')} ${CASTLE[o.at]?.name || ''} 옥에 가둠`, execute: `${josa(d.name, '을/를')} 벰` }[k];
    el.classList.add('done', MOOD[k]); if (k !== 'jail') el.querySelector('.mind')?.classList.add('off'); if (k === 'recruit') { el.style.setProperty('--fc', colorOf(me)); cloth.querySelector('.han').replaceWith(han(FACTIONS[me].flag)); el.querySelector('.cp-rays').append(rays(24)); rib.textContent = '밧줄을 풀고 우리 깃발 아래에 섬'; }
    if (line) say(line); else quote.classList.add('quiet'); const mark = stamp(...MARK[k]); pic.append(mark); sfx(k === 'recruit' ? 'recruit' : k === 'execute' ? 'slow-out' : k === 'jail' ? 'gate-break' : 'horn'); sc.later(() => { sfx('seal'); if (k === 'recruit') feel.hit(mark, 'got', { sound: false }); }, calm() ? 0 : 330);
    const P2 = [...re.map(x => person(x.id, x.kind, x.kind === 'grudge' ? '원한을 품음' : '은혜를 마음에 새김')), ...up.map(x => person(x, null, '충성이 떨어짐'))], tell = [T.join(' '), k === 'recruit' ? `${its.length ? `${its.map(x => ITEM[x].name).join(', ')}도 함께 옴. ` : ''}따르던 병사는 데려오지 않음. 아직은 서먹하지만, 함께 이기고 보물을 내리면 마음이 깊어짐` : '', k === 'jail' && !R.isLord(id) ? '1월마다 설득을 맡길 수 있음. 정치가 높은 장수가 잘함' : '', k === 'execute' && its.length ? `${josa(its.map(x => ITEM[x].name).join(', '), '을/를')} 거둠` : ''].filter(Boolean);
    // 우리 장수가 되면 포인트를 모두 새로 찍는다. 그 자리에서 찍을 수 있다
    const pts = h('div.pts'), points = () => { const g = k === 'recruit' ? growthOf(w, id) : null; pts.replaceChildren(...(g?.can ? [h('button.ar-badge', { type: 'button', 'data-feel': 'open', tip: '무장기를 배우거나 강화할 포인트', onclick: async () => { await openTop('arts', { id }); if (sc.dead) return; points(); go.focus({ preventScroll: true }); } }, h('i.ar-medal'), h('span', '찍을 포인트'), h('b.num', String(g.points)), keycap('KeyP')), h('span', '무장기를 처음부터 새로 고를 수 있음')] : [])); };
    P2.forEach((p, i) => { p.querySelector('em').textContent = `${p.classList.contains('sad') ? '충성 떨어짐' : p.classList.contains('grudge') ? (re.find(x => x.id === p.dataset.who)?.later ? '두 해 뒤 원한' : '원한') : '은혜'}`; p.append(h('small', nameOf(p.dataset.who))); if (calm()) return; p.classList.add('wait'); sc.later(() => { p.classList.remove('wait'); feel.hit(p, p.classList.contains('favor') ? 'got' : 'pick', { sound: 'seal' }); }, 900 + i * 360); });
    const go = button(next ? '다음 장수 만나기' : '계속하기', () => quit(k), { kind: 'main', big: true, key: 'Enter', feel: 'confirm' }), note = re.some(x => x.kind === 'grudge') ? firstNote(ctx, 'grudge') : re.some(x => x.kind === 'favor') ? firstNote(ctx, 'favor') : null;
    area.replaceChildren(h('div.cp-fin', h('h2', title), tell.map(t => h('p', phrase(t))), pts, P2.length ? h('div.who', label('마음이 바뀐 사람'), h('div.fs', P2)) : null, note, h('div.go', go))); points(); guide?.remove(); back?.remove(); go.focus({ preventScroll: true });
  }

  // ── 뼈대 ──
  const pic = h('div.cp-pic', face(id, { w: 'var(--pw)', f: o.f, name: false }), fresh ? null : h('div.bars', { 'aria-hidden': 'true' })), cloth = h('div.cp-flag', { 'aria-hidden': 'true' }, han(FACTIONS[o.f]?.flag || '空'));
  const rest = s.captives.filter(x => x !== id), guide = fresh ? firstNote(ctx, 'captive') : null, back = fresh ? null : h('div.cp-back', button('돌아가기', () => quit(null), { kind: 'ghost', key: 'Escape', feel: 'cancel' })), side = h('div.cp-side', rib, names_, about(), area, guide, back);
  hush(); const el = el0.el = stage(host, 'cp', ['captive.css'], scene('captive', { gone: () => sc.dead }), h('div.cp-veil'), h('div.cp-in', h('div.cp-rays', { 'aria-hidden': 'true' }), cloth, pic, rest.length ? h('div.cp-wait', h('small', '기다리는 장수'), rest.slice(0, 6).map(x => face(x, { w: '4.4rem', name: false, tip: () => R.personTip(w, x) })), rest.length > 6 ? h('small', `${rest.length - 6}명 더`) : null) : null, side), h('div.cp-menu', menuBar(ctx, openTop, ['book', 'save', 'settings', 'help', 'exit'])));
  el.style.setProperty('--fc', colorOf(o.f)); el.classList.toggle('visit', !fresh);
  async function openTop(name, p) { if (busy) return; busy = true; hideTip(); try { await ctx.open?.(name, p); } finally { busy = false; if (!sc.dead && !ended) { view = w.captiveView(id); if (view.length) choices(); } } }

  sc.on(window, 'keydown', e => {
    if (over || busy || !isTop(el) || typing() || e.ctrlKey || e.altKey || e.metaKey) return; if (ended) { const b = area.querySelector('.go .btn'); if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); feel.hit(b, 'confirm'); quit(ended); } else if (e.code === 'KeyP') { e.preventDefault(); if (!e.repeat) area.querySelector('.ar-badge')?.click(); } else enter(e, el, () => { feel.hit(b, 'confirm'); quit(ended); }); return; }
    const L = [...rows.children]; if (/^(Digit|Numpad)[1-4]$/.test(e.code)) { e.preventDefault(); if (e.repeat) return; const b = L[+e.code.slice(-1) - 1]; if (b && performance.now() >= still) { b.focus({ preventScroll: true }); b.click(); } }
    else if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); if (!fresh) { feel.hit(back.firstElementChild, 'cancel'); quit(null); } else { feel.deny(rows, '어떻게 할지 먼저 정해야 함'); } } else if (/^Arrow/.test(e.code)) arrows(e, [...L, ...el.querySelectorAll('.w-menu button, .cp-back .btn')]);
    else if (/Enter$/.test(e.code) && performance.now() < still) { e.preventDefault(); e.stopPropagation(); } else enter(e, el, () => firstOpen()?.focus({ preventScroll: true }));      // 고른 것이 없을 때의 Enter는 첫 줄에 초점만 옮긴다
  });
  choices(); linesReady.then(() => { if (!sc.dead && !ended && !refused) say(first()); }); if (!P.nick(id)) P.linesReady.then(() => { const n = P.nick(id), p = el.querySelector('.ds'); if (n && p && !p.querySelector('.nick')) p.append(h('span.nick', n)); });
  sfx('drum-mid'); sc.later(() => { if (!el.contains(document.activeElement)) firstOpen()?.focus({ preventScroll: true }); }, 380); if (guide) sc.later(() => { guide.hidden = side.scrollHeight > side.clientHeight + 2; }, 500);
  return { el, close() { sc.end(); el.remove(); } };
}
