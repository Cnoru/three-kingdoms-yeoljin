// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 연습 전투 고르기. 위에는 마주 선 두 편과 싸움터, 가운데에는 싸우는 법, 아래에서 얼굴을 눌러 채운다.
//   장수의 자리는 시작하는 해마다 달라서 탭 옆에서 해를 고른다(starts.js). 이미 세워 둔 장수는 해를 바꿔도 그대로 선다.
//   done({map, mine, foe, terrain, defend, per, lv, difficulty, plan, post, tactic, mood}) 또는 done(null). lv는 양쪽 장수의 레벨(1, 10, 20, 30)이고, 무장기는 그 레벨에 배우는 만큼 배워 둔다. 성은 terrain:'siege'이고, 우리가 지키면 defend:true.
//   마지막 차림은 settings.practice에 적어 두었다가 다음에 그대로 편다. 어느 세력에도 없는 장수(여포, 제갈량, 초선 …)는 장수첩처럼 '떠돌이' 탭에 모여 있다.
import { h, button, head, flag, feel } from './kit.js';
import { KEYS } from '../game/store.js';
import { LEVELS, LV } from '../game/practice.js';
import { screen, top, pic, painting, choice, lock, once, count, ico, skillKey, habitIcon, pack, scenery, landSay, byForce, brushy, lordName, warmAll, kitName, kitSay, LEVEL, STAT } from './menuparts.js';
import { OFFICER, OFFICERS, TROOP, HABIT } from '../data/officers.js';
import { TACTICS, SKILLS, ROLE_NAME, costOf } from '../data/skills.js';
import { zoneOf, cleanPlan, STYLES } from '../battle/plan.js';
import { Row, kindsSay, planName } from './plancards.js';
import { tacticPic, postIs } from './ranks.js';
import { TERRAIN, FACTIONS, useWorld } from '../data/world.js';
import { years, startOf, folded } from './starts.js';
import { autoArts, menAt, statsAt, FOOT } from '../data/growth.js';
import * as P from './hud-parts.js';

P.css('planpage.css'); P.css('practice.css');

const FIRST = { mine: ['zhaoyun', 'guanyu', 'zhangfei'], foe: ['xiahoudun', 'zhangliao', 'xuchu'], terrain: 'plain', per: 2, lv: LV, plan: { style: 'base' }, post: {}, tactic: 'hwagong' };      // 처음 켠 사람이 해 볼 만한 싸움
const LAND = {
  ...Object.fromEntries(['plain', 'hill', 'ford', 'forest', 'bridge'].map(t => [t, { name: TERRAIN[t].name, desc: landSay(t), where: TERRAIN[t].name + '에서', art: t }])),
  siege: { name: '성 치기', desc: '우리가 쳐들어감. 성문을 지나 관청까지 밀고 들어가면 이김', where: '성을 치며', art: 'gate' },
  hold: { name: '성 지키기', desc: '우리가 지킴. 적이 관청까지 오지 못하게 막으면 이김', where: '성을 지키며', art: 'hall' },
};
// 난이도가 연습 전투에서 바꾸는 것(battle/ai.js의 SKILL, round.js의 HARD). 천하의 일(쳐들어옴, 칠 곳)은 여기 없으니 메뉴의 말을 쓰지 않는다
const FOE = ['적이 약하고 느긋함. 나설 장수와 진을 추천해 줌', '적도 제때 움직이고 잘 맞힘. 추천 없이 스스로 정함', '적이 더 세고 영리함. 무장기를 보면 병사를 흩음'];
const TRICKS = Object.keys(TACTICS).filter(t => t !== 'igan');      // 이간계는 싸움이 끝난 뒤의 충성을 건드린다. 천하가 없는 연습 전투에서는 쓸 데가 없다
const PER = { 1: '판마다 양쪽에서 한 명씩 나섬', 2: '판마다 양쪽에서 두 명씩 나섬. 1과 2로 골라 움직임' }, MOODS = ['spring', 'summer', 'autumn', 'winter'], MAX = 5, SIDE = { mine: '우리 편', foe: '적' };
const LEARN = { 1: 'Q만 배움', 10: 'Q W E 배움', 20: 'Q W E 강화, R 배움', 30: '모두 강화' }, grown = lv => `병사 ${menAt(lv)}명${menAt(lv) > FOOT ? `(${menAt(lv) - FOOT}명은 말을 탐)` : ''}. 무장기 ${LEARN[lv]}`;      // 레벨에 따라 달라지는 것
const any = list => list[Math.floor(Math.random() * list.length)], some = (list, n) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };

export function open(host, ctx, params = {}) {
  const old = ctx.settings?.practice, map0 = startOf(old?.map).map; useWorld(map0); const was = (l, not = []) => (Array.isArray(l) ? [...new Set(l)].filter(id => OFFICER[id] && !not.includes(id)).slice(0, MAX) : []), mine0 = was(old?.mine), foe0 = was(old?.foe, mine0), v = { ...FIRST, ...(mine0.length && foe0.length ? { ...old, mine: mine0, foe: foe0 } : {}), difficulty: ctx.seat?.()?.difficulty ?? 1 };
  v.map = map0; v.mine = [...v.mine]; v.foe = [...v.foe]; if (!LAND[v.terrain]) v.terrain = FIRST.terrain; v.plan = cleanPlan(v.plan) || FIRST.plan; v.post = { ...(typeof v.post === 'object' && v.post) }; delete v.formation; if (!TRICKS.includes(v.tactic)) v.tactic = null; if (!PER[v.per]) v.per = FIRST.per; if (!LEVELS.includes(v.lv)) v.lv = LV;
  let side = 'mine', force = OFFICER[v.mine[0]].f; const done = once(x => params.done?.(x)), s = screen(host, 'practice', { label: '연습 전투', back: () => done(null), key: e => e.code === 'KeyF' && !(e.ctrlKey || e.altKey || e.metaKey) && (e.repeat || draftB.click(), true) }), men = {}, team = {}, sel = {}, tabs = {};

  // ── 마주 선 두 편. 금테를 두른 편이 지금 채우는 편이다
  const make = k => {
    const n = h('b.num'), hint = h('span.muted'), slots = h('div.slots', { 'data-nav': '' }), clear = button('비우기', () => { v[k] = []; turn(k); draw(); }, { kind: 'ghost', slim: true, feel: 'cancel' });
    const who = h('button.tab', { type: 'button', role: 'tab', onclick: () => turn(k) }, SIDE[k]), e = h('section.m-team.' + k, { onclick: () => turn(k) }, h('header', who, n, hint, h('span.grow'), clear), slots); team[k] = { e, who, n, hint, slots, clear }; return e;
  };
  const turn = k => { side = k; for (const x of ['mine', 'foe']) { const t = team[x], on = x === k; t.e.classList.toggle('on', on); t.who.classList.toggle('on', on); t.who.setAttribute('aria-selected', on); t.hint.textContent = on ? '아래에서 얼굴을 누르면 여기에 섬' : '누르면 이쪽을 채움'; } full(); };
  function slot(k, i, fresh) {
    const id = v[k][i], o = OFFICER[id]; if (!id) return h('button.m-slot.none' + (i === v[k].length ? '.next' : ''), { type: 'button', tabIndex: -1, 'data-feel': 'tab', 'aria-label': '빈자리' }, i === v[k].length ? '+' : '');
    return h('button.m-slot.pick' + (id === fresh ? '.fresh' : ''), { type: 'button', style: { '--i': i }, 'data-id': id, 'data-feel': 'unpick', 'aria-label': `${o.name} 빼기`, tip: '누르면 빠짐', onmouseenter: () => about(id), onfocus: () => about(id), onclick: () => put(id) }, pic(id, { w: '8rem', name: false, flip: k === 'foe' }), h('b', o.name), h('span', ico('troop-' + o.troop, '1.7rem'), TROOP[o.troop].short));
  }
  const field = h('div.m-field'), where = h('p.where');

  // ── 우리 진 ── 첫 판에 나서는 장수들이 그 레벨의 병사를 이끌고 선 모습. 성에서는 첫 판이 성문에서 벌어진다
  const landOf = () => (v.terrain === 'siege' || v.terrain === 'hold' ? 'gate' : v.terrain), who = k => v[k].slice(0, v.per).map(id => ({ id, troop: OFFICER[id].troop, men: menAt(v.lv), post: (k === 'mine' && v.post[id]) || postIs({ id }) })), flagOf = k => { const n = {}; for (const id of v[k]) { const f = OFFICER[id].f; if (FACTIONS[f]) n[f] = (n[f] || 0) + 1; } return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] || 'liu'; };
  let peek = null; const planD = h('p.d'), plans = new Row({ settings: ctx.settings || {}, w: innerWidth < innerHeight * 1.73 ? 4.1 : 4.5, h: 3.7, pick: p => { v.plan = p; draw(); }, open: () => draft(), peek: c => { peek = c; planSay(); } });
  const planSay = () => { const p = peek?.plan || v.plan, W = who('mine'); planD.textContent = `${peek?.name_ || planName(v.plan, ctx.settings)}. ${[p.style ? STYLES[p.style].say : '', W.length ? kindsSay(p, W) : ''].filter(Boolean).join('. ')}`; };
  const draftB = button('진 짜기', () => draft(), { key: 'KeyF', slim: true, feel: 'open', tip: '부대마다 자리와 대열과 병종을 정함' });
  async function draft() {
    if (!v.mine.length) return feel.deny(plans.el, '우리 편을 먼저 골라야 함'); const f = flagOf('mine'); let g = flagOf('foe'); if (g === f) g = f === 'cao' ? 'liu' : 'cao';
    const r = await ctx.open('planpage', { who: who('mine'), faction: f, land: landOf(), keep: v.terrain === 'hold', note: '연습 전투', plan: v.plan, foe: v.foe.length ? { faction: g, who: who('foe'), plan: null } : null }); if (s.dead || !r) return; v.plan = r.plan; Object.assign(v.post, r.post); draw(); start.focus({ preventScroll: true });
  }

  // ── 싸움터와 싸우는 법
  const row = (key, title, items, o) => { const d = h('p.d'), c = choice(items, v[key], x => { v[key] = x; draw(); }, { label: title, ...o }); sel[key] = { c, d }; return h('section.' + key, head(title), c, d); };
  const opts = h('div.m-opts',
    row('terrain', '전장', Object.entries(LAND).map(([t, L]) => ({ v: t, t: L.name, icon: scenery(L.art) })), { cls: 'tiles' }),
    h('section.plan', h('div.pr-hd', head('우리 진'), draftB), plans.el, planD),
    row('tactic', '우리 군사기', [{ v: null, t: '없음', icon: h('span.m-ic.nil', { style: { '--w': '3.6rem' } }) }, ...TRICKS.map(t => ({ v: t, t: TACTICS[t].name, icon: tacticPic(t, '3.6rem') }))], { cls: 'tiles' }));
  const start = button('싸움 시작', () => { keep(); const hold = v.terrain === 'hold'; done({ ...v, mine: [...v.mine], foe: [...v.foe], terrain: hold ? 'siege' : v.terrain, defend: hold }); }, { kind: 'main', big: true, feel: 'grand', key: 'Enter' }); start.dataset.main = '';
  const last = h('div.m-last', row('lv', '양쪽 레벨', LEVELS.map(n => ({ v: n, t: String(n) }))), row('per', '한 번에', [{ v: 1, t: '한 명씩' }, { v: 2, t: '두 명씩' }]), row('difficulty', '난이도', LEVEL.map(([t], i) => ({ v: i, t }))), where, start);

  // ── 장수 고르기
  const put = id => {
    for (const k of ['mine', 'foe']) if (v[k].includes(id)) { v[k] = v[k].filter(x => x !== id); return draw(); }
    if (v[side].length < MAX) { v[side] = [...v[side], id]; draw(id); }
  };
  let FS = []; const mark = f => { const e = flag(f, { w: '1.6rem' }); if (f === 'free') e.textContent = '野'; return e; }, wall = h('div.m-wall', { role: 'tabpanel', 'data-nav': '' });
  const tabBar = h('div.m-tabs', { role: 'tablist', 'aria-label': '세력' }), slips = () => { FS = [...Object.keys(FACTIONS), 'free'].filter(f => byForce(f).length); if (!FS.includes(force)) force = FS[0]; for (const k of Object.keys(tabs)) delete tabs[k]; folded(tabBar, FS.length).replaceChildren(...FS.map(f => tabs[f] = h('button.tab', { type: 'button', role: 'tab', onclick: () => { if (force !== f) { force = f; fill(); feel.turn(wall, 1); } } }, mark(f), f === 'free' ? '떠돌이' : lordName(f), h('i.num')))); }; slips();
  const yearBar = years(v.map, m => { v.map = m; useWorld(m); force = null; slips(); fill(); draw(); feel.turn(wall, 1); });
  // 커서를 올린 장수가 어떤 사람인지 아래 칸에 적는다. 얼굴이 적어 자리가 남으면 무장기의 뜻까지 편다. 좁으면 무장기에 커서를 올려 본다
  const whois = h('div.m-whois'), K = { ...KEYS, ...ctx.settings?.seats?.[ctx.settings?.seat || 0]?.keys }; let seen = null, soon = 0, seenLv = 0;
  const snug = () => { whois.classList.remove('snug'); if (whois.scrollHeight > whois.clientHeight + 1) whois.classList.add('snug'); };
  const about = id => {
    clearTimeout(soon); if (id === seen && v.lv === seenLv) return; seen = id; seenLv = v.lv; const o = OFFICER[id], T = TROOP[o.troop], H = HABIT[o.habit], now = statsAt(id, v.lv), art = autoArts(id, v.lv), bit = (icon, t, d) => h('span', { tip: d }, icon, t);
    whois.replaceChildren(h('div.nm', h('p', h('b', o.name), h('span', o.zi || '')), h('em', { tip: kitSay(id) }, kitName(id))),
      h('div.bits', bit(ico('troop-' + o.troop, '2rem'), T.short, `${T.beats.map(x => TROOP[x].short).join(', ')}에게 강하고 ${T.weak.map(x => TROOP[x].short).join(', ')}에게 약함`), H ? bit(habitIcon(o.habit, '2rem'), H.name, () => H.desc + (v.difficulty === 0 ? `<br>맞서는 법: ${H.gap}` : '')) : null),
      h('div.nums', Object.entries(STAT).map(([k, t]) => h('span', t, h('b.num', now[k])))),
      h('div.its', o.skills.map((k, i) => { const S = SKILLS[k], kind = i === 3 && !art[i] ? '' : ROLE_NAME[S.role], text = P.sayOf(k, art[i], i), up = art[i] > 1 ? P.moreOf(k, art[i], i) : '', use = `기력 ${costOf(k, i)} · ${i === 3 ? '한 전투에 한 번. 판이 바뀌어도 다시 쓸 수 없음' : P.trioSay(K)}`; return h('div.it' + (art[i] ? '' : '.pr-no'), { tip: () => (whois.classList.contains('tall') ? use : `<b>${S.name}</b>${kind && ' · ' + kind}<br>${text}${up && `<br><b>강화</b> ${up}`}<br>${use}`) }, skillKey(k, '2.9rem', K['skill' + (i + 1)]), h('p', h('b', S.name, art[i] > 1 ? h('i.pr-up', '강화') : art[i] ? null : h('i.pr-up.no', '안 배움')), h('em', kind), h('span', text))); }))); snug();
  };
  const cell = o => { const e = h('button.m-cell.pick', { type: 'button', 'data-id': o.id, onmouseenter: () => { clearTimeout(soon); soon = setTimeout(() => about(o.id), 60); }, onmouseleave: () => clearTimeout(soon), onfocus: () => about(o.id), onclick: () => { about(o.id); put(o.id); } }, pic(o.id, { w: 'var(--cw)', name: false }), h('p', o.name), h('i.side')); return men[o.id] = e; };
  const faces = h('div.faces', yearBar ? h('div.m-tabline', yearBar, tabBar) : tabBar, h('div.wallbox', wall), whois);
  function fill() { for (const f of FS) { tabs[f].classList.toggle('on', f === force); tabs[f].setAttribute('aria-selected', f === force); } for (const k of Object.keys(men)) delete men[k]; wall.replaceChildren(...byForce(force).map(cell)); about(byForce(force)[0].id); size(); full(); }
  // 얼굴이 적은 세력은 크게 놓고, 그래도 남는 높이는 아래 칸이 쓴다
  const size = () => {
    const n = byForce(force).length; whois.style.height = ''; whois.classList.remove('tall', 'snug'); pack(wall, n, { max: tabBar.classList.contains('two') ? 6 : 7.1, min: 4.4, gap: .8, foot: 2 });
    const R = parseFloat(getComputedStyle(document.documentElement).fontSize), w = parseFloat(wall.style.getPropertyValue('--cw')), k = +wall.style.getPropertyValue('--cols'); wall.style.columnGap = (n <= k && n > 7 ? Math.max(.8, Math.min(1.7, (wall.clientWidth / R - 1.3 - n * w) / (n - 1))) : .8) + 'rem';
    const free = wall.getBoundingClientRect().bottom - wall.lastElementChild.getBoundingClientRect().bottom - .5 * R; if (free > 5 * R) { whois.style.height = whois.offsetHeight + free + 'px'; whois.classList.add('tall'); } snug();
  };
  // 누가 어느 편인지, 지금 채우는 편이 꽉 찼는지
  function full() {
    const no = v[side].length >= MAX ? '한 편에 다섯 명까지. 먼저 다른 장수를 빼야 함' : null;
    for (const [id, e] of Object.entries(men)) { const k = v.mine.includes(id) ? 'mine' : v.foe.includes(id) ? 'foe' : ''; e.dataset.side = k; e.setAttribute('aria-pressed', !!k); e.lastChild.textContent = k === 'mine' ? '우리' : k ? '적' : ''; lock(e, k ? null : no); }
    for (const f of FS) { const n = [...v.mine, ...v.foe].filter(id => OFFICER[id].f === f).length; tabs[f].lastChild.textContent = n || ''; }
  }

  function draw(fresh) {
    const at = document.activeElement?.closest?.('.m-slot'), was = at && [...at.parentNode.children].indexOf(at), box = at?.parentNode;
    for (const k of ['mine', 'foe']) { const t = team[k]; t.n.textContent = v[k].length ? count(v[k].length, '명') : ''; t.clear.style.visibility = v[k].length ? '' : 'hidden'; t.slots.replaceChildren(...Array.from({ length: MAX }, (_, i) => slot(k, i, fresh))); }
    if (at) (box.children[Math.max(0, Math.min(was, box.querySelectorAll('.pick').length - 1))] || start).focus({ preventScroll: true });
    const two = v.mine.length > 1 && v.foe.length > 1, L = LAND[v.terrain]; if (!two) v.per = 1; lock(sel.per.c.opt(2), two ? null : '양쪽에 두 명 이상 있어야 함'); if (seen && seenLv !== v.lv) about(seen); for (const k of Object.keys(sel)) sel[k].c.set(v[k]);
    { const W = who('mine'); if (W.length) plans.set({ who: W, zone: zoneOf(landOf(), v.terrain === 'hold'), color: FACTIONS[flagOf('mine')]?.color || '#c9a45c', plan: v.plan }); planSay(); }
    sel.terrain.d.textContent = L.desc; sel.tactic.d.textContent = v.tactic ? TACTICS[v.tactic].desc : '군사기 없이 싸움'; sel.per.d.textContent = PER[v.per]; sel.lv.d.textContent = grown(v.lv); sel.difficulty.d.textContent = FOE[v.difficulty];
    if (field.dataset.land !== v.terrain) { field.dataset.land = v.terrain; field.replaceChildren(scenery(L.art), h('div.dusk'), h('b.vs', '대'), h('h2', brushy(L.name))); }
    where.textContent = `${L.where} ${v.per === 2 ? '두 명씩' : '한 명씩'} 겨룸`; full();
    lock(draftB, v.mine.length ? null : '우리 편을 한 명 이상 골라야 함'); lock(start, !v.mine.length ? '우리 편을 한 명 이상 골라야 함' : !v.foe.length ? '적을 한 명 이상 골라야 함' : null); if (fresh) feel.hit(s.el.querySelector('.m-slot.fresh'), 'pick', { sound: false });
  }
  const shuffle = () => {
    const n = 2 + Math.floor(Math.random() * 4), all = some(OFFICERS.map(o => o.id), n * 2); v.mine = all.slice(0, n); v.foe = all.slice(n);
    v.terrain = any(Object.keys(LAND)); v.plan = { style: any(Object.keys(STYLES)) }; v.tactic = any([null, ...TRICKS]); v.per = 2; v.lv = any(LEVELS); v.mood = any(MOODS); draw(); s.el.classList.remove('dealt'); void s.el.offsetWidth; s.el.classList.add('dealt'); start.focus({ preventScroll: true });
  };
  const keep = () => { if (ctx.settings) { const { map, mine, foe, terrain, per, lv, plan, post, tactic } = v; ctx.settings.practice = { map, mine, foe, terrain, per, lv, plan, post, tactic }; ctx.saveSettings?.(); } };

  s.el.append(painting('events/march', 'far'), top('연습 전투', '演武', { back: () => done(null), label: '처음 화면으로', sub: '이기든 지든 천하는 그대로임', right: button('무작위로 고르기', shuffle, { feel: 'confirm' }) }),
    h('div.m-yard', h('div.stage', make('mine'), field, make('foe')), opts, h('div.m-pool', faces, last)));
  turn('mine'); fill(); draw(); start.focus({ preventScroll: true }); warmAll(); const eye = new ResizeObserver(() => (s.dead ? eye.disconnect() : size())); eye.observe(faces);
  return { el: s.el, close: s.close };
}
