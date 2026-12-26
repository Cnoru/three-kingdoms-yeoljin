// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 전투 실험장. 왼쪽 우리 편, 오른쪽 적. 장수의 레벨, 병사, 무장기 넷, 능력, 보물을 마음대로 고치고, 가운데에서 땅과 규칙을 정해 직접 싸우거나 지켜보거나 여러 판을 한꺼번에 돌려 본다.
//   done({ v, how: 'play' | 'watch' }) 또는 done(null). 자동으로 돌리는 것은 이 화면 안에서 끝난다. v와 결과의 모양은 game/lab.js와 battle/lab.js의 sumTales
//   params.news { v, tale, how }: 싸우고 돌아왔을 때 그 한 판의 결과. 결과 목록의 맨 위에 붙는다
//   차림과 지난 결과는 settings.lab에 적어 둔다
import { h, button, head, win, tip, feel, sfx } from './kit.js';
import { screen, top, pic, painting, choice, onoff, lock, once, skillKey, skillIcon, itemIcon, ico, pack, scenery, byForce, lordName, warmAll, count, STAT } from './menuparts.js';
import { years, folded, tabFlag } from './starts.js';
import { OFFICER, TROOP } from '../data/officers.js';
import { SKILLS, TACTICS, ROLE_NAME } from '../data/skills.js';
import { FACTIONS, ITEMS, useWorld } from '../data/world.js';
import { KITS } from '../data/kits.js';
import { LV_MAX } from '../data/growth.js';
import { labAsync } from '../battle/pool.js';
import { sumTales } from '../battle/lab.js';
import * as P from './hud-parts.js';
import * as L from '../game/lab.js';
import { Row, planName } from './plancards.js';
import { postIs } from './ranks.js';

P.css('planpage.css'); P.css('lab.css');

const WHO = ['우리 편', '적'], KEY = ['Q', 'W', 'E', 'R'], KEEP = 20, clamp = (n, a, b) => Math.min(b, Math.max(a, n)), pct = n => Math.round(n * 100) + '%', x2 = n => '×' + (+n).toFixed(2).replace(/0$/, '');
const BY_SLOT = [0, 1, 2, 3].map(i => [...new Set(Object.values(KITS).map(k => k.skills?.[i]).filter(k => SKILLS[k]))]);

export function open(host, ctx, params = {}) {
  const old = ctx.settings?.lab, v = L.tidy(params.news?.v || old?.v || L.FIRST()), log = Array.isArray(old?.log) ? old.log.filter(x => x?.S && x.v).slice(0, KEEP) : [], at = [0, 0]; useWorld(v.map); let job = null, shown = null, veil = null;
  const keep = () => { if (ctx.settings) { ctx.settings.lab = { v: L.copyOf(v), log: log.slice(0, KEEP) }; ctx.saveSettings?.(); } };
  const done = once(x => { job?.stop(); keep(); params.done?.(x); }), s = screen(host, 'lab', { label: '전투 실험장', back: () => done(null), key: e => (veil && e.code === 'Escape' ? (veil.shut(), true) : false) });

  // ── 숫자 하나: − 와 + 로 조금씩(누르고 있으면 계속), 눌러서 바로 적기. 여느 때와 다른 값은 금빛이고 ↺로 되돌린다
  function step(label, { min, max, by = 1, dp = 0, show = x => x, about }, read, put) {
    let val = 0, base = 0, T = 0; const fix = n => +clamp(Math.round(n / by) * by, min, max).toFixed(dp), out = h('input.lb-n', { type: 'text', inputMode: 'decimal', 'aria-label': label, onfocus: () => out.select(), onblur: () => { const n = parseFloat(out.value.replace(/[^\d.]/g, '')); if (Number.isFinite(n)) put(+clamp(n, min, max).toFixed(Math.max(dp, 2))); sync(); } });
    const bump = d => { put(fix(val + d * by)); sync(); }, stop = () => { clearTimeout(T); T = 0; }, hold = d => e => { if (e.button) return; bump(d); const again = () => { bump(d); T = setTimeout(again, 55); }; T = setTimeout(again, 380); };
    const B = (t, d, name) => h('button.lb-b', { type: 'button', tabIndex: -1, 'data-feel': 'tick', 'aria-label': `${label} ${name}`, onpointerdown: hold(d), onpointerup: stop, onpointerleave: stop, onpointercancel: stop }, t), name = h('button.t', { type: 'button', tabIndex: -1, 'data-feel': 'none', tip: () => (about || '') + (el.classList.contains('odd') ? `${about ? '<br>' : ''}누르면 원래 값으로 돌아감` : ''), onclick: () => { if (!el.classList.contains('odd')) return; sfx('ui-toggle'); put(null); sync(); } }, label);
    const el = h('div.lb-step', name, B('−', -1, '줄이기'), out, B('+', 1, '늘리기'));
    const sync = () => { [val, base] = read(); if (document.activeElement !== out) out.value = show(val); el.classList.toggle('odd', Math.abs(val - base) > 1e-6); }; return { el, sync };
  }
  // 밀대: 레벨과 병사 수
  function slide(label, { min, max, by = 1, unit = '' }, read, put) {
    const r = h('input.range', { type: 'range', min, max, step: by, 'aria-label': label, oninput: () => { put(+r.value); all(); } }), out = h('input.lb-n', { type: 'text', inputMode: 'numeric', 'aria-label': label + ' 적기', onfocus: () => out.select(), onblur: () => { const n = parseInt(out.value.replace(/\D/g, ''), 10); if (Number.isFinite(n)) put(clamp(n, min, max)); all(); } }), back = h('button.lb-r', { type: 'button', tabIndex: -1, tip: '원래 값으로', 'aria-label': label + ' 되돌리기', onclick: () => { put(null); all(); } }, '↺');
    const el = h('div.lb-slide', h('span.t', label), r, out, h('span.u', unit), back), sync = () => { const [val, base] = read(); r.value = val; r.style.setProperty('--v', (val - min) / (max - min)); if (document.activeElement !== out) out.value = val; el.classList.toggle('odd', base != null && val !== base); el.classList.toggle('free', base == null); }; return { el, sync };
  }

  // ── 한 편
  const boxes = [], syncs = [[], []], all = () => { for (const t of [0, 1]) for (const f of syncs[t]) f(); mid(); }, side = t => v.sides[t], who = t => side(t).off[at[t]] || side(t).off[0];
  const set = (t, k, x, base) => { const w = who(t); if (x == null || x === base) delete w[k]; else w[k] = x; };
  const four = (w, k, i, x, d) => { const a = w[k] ? [...w[k]] : Array(4).fill(d); a[i] = x ?? d; if (a.every(q => q === d)) delete w[k]; else w[k] = a; };
  const troops = (read, put) => { const c = choice(Object.entries(TROOP).map(([k, T]) => ({ v: k, t: T.short, icon: ico('troop-' + k, '1.7rem') })), read(), x => { put(x); all(); }, { label: '병종', cls: 'lb-troops' }); return { el: c, sync: () => c.set(read()) }; };

  function seat(t, k) {
    const w = side(t).off[k]; if (!w) return h('button.lb-seat.add', { type: 'button', 'data-feel': 'open', onclick: () => pickOfficer(t, k) }, h('b', '+'), h('span', '한 명 더'));
    const on = at[t] === k, nm = h('b'), ln = h('span'), e = h('div.lb-seat.pick' + (on ? '.on' : ''), { tabIndex: 0, role: 'button', 'aria-pressed': on, 'aria-label': OFFICER[w.id].name, onclick: () => { if (at[t] !== k) { at[t] = k; build(t); } }, onkeydown: q => { if (q.target === e && q.code === 'Space') { q.preventDefault(); e.click(); } } }, pic(w.id, { w: '5.1rem', name: false, flip: !!t }), h('div', nm, ln, h('div.row', button('바꾸기', q => { q.stopPropagation(); at[t] = k; pickOfficer(t, k); }, { slim: true, kind: 'ghost', feel: 'open' }), side(t).off.length > 1 ? button('빼기', q => { q.stopPropagation(); side(t).off.splice(k, 1); at[t] = 0; build(t); mid(); }, { slim: true, kind: 'ghost', feel: 'cancel' }) : null)));
    syncs[t].push(() => { const q = side(t).off[k]; if (!q) return; nm.textContent = OFFICER[q.id].name; ln.textContent = `레벨 ${q.lv} · ${L.menOf(q) ? `병사 ${L.menOf(q)}명` : '병사 없이'}`; }); return e;
  }
  // 무장기 한 줄: 그림과 이름(누르면 바꾼다), 익힌 단계, 범위
  function art(t, i) {
    const ic = h('span.ic'), nm = h('b'), ro = h('em'), pickB = h('button.lb-art', { type: 'button', 'data-feel': 'open', onclick: () => pickSkill(t, i) }, ic, h('span', nm, ro)), st = choice([0, 1, 2].map(n => ({ v: n, t: ['안 배움', '배움', '강화'][n] })), 0, n => { const w = who(t), b = L.plainOff(w).arts, a = w.arts ? [...w.arts] : [null, null, null, null]; a[i] = n === b[i] ? null : n; if (a.every(x => x == null)) delete w.arts; else w.arts = a; all(); }, { label: `${KEY[i]} 단계` });
    const ar = step('범위', { min: .2, max: 9, by: .1, dp: 1, show: x2, about: '무장기가 덮는 넓이에 곱하는 수' }, () => [who(t).area?.[i] ?? 1, 1], x => { four(who(t), 'area', i, x, 1); mid(); }), row = h('div.lb-row', pickB, st, ar.el); let had = null;
    tip(pickB, () => { const o = L.offOf(who(t)), id = o.skills[i], n = Math.max(1, o.arts[i]); return `<b>${SKILLS[id].name}</b> · ${ROLE_NAME[SKILLS[id].role]}<br>${P.sayOf(id, n, i)}${n > 1 && P.moreOf(id, n, i) ? `<br><b>강화</b> ${P.moreOf(id, n, i)}` : ''}`; });
    return { el: row, sync() { const w = who(t), o = L.offOf(w), id = o.skills[i]; if (had !== id) { had = id; ic.replaceChildren(skillKey(id, '2.7rem', 'Key' + KEY[i])); nm.textContent = SKILLS[id].name; ro.textContent = ROLE_NAME[SKILLS[id].role]; } st.set(o.arts[i]); row.classList.toggle('no', !o.arts[i]); pickB.classList.toggle('odd', !!w.skills?.[i]); ar.sync(); } };
  }
  function items(t) { const box = h('div.lb-items'); return { el: box, sync() { const w = who(t), L0 = w.items ?? L.ownItems(w.id); box.classList.toggle('odd', !!w.items); box.replaceChildren(...[h('span.t', '보물'), ...L0.map(k => { const it = ITEMS.find(x => x.id === k); return h('span.it', { tip: `<b>${it.name}</b><br>${it.desc}` }, itemIcon(it, '1.9rem'), it.name); }), L0.length ? null : h('span.muted', '없음'), h('span.grow'), button('고르기', () => pickItems(t), { slim: true, kind: 'ghost', feel: 'open' })].filter(Boolean)); } }; }
  const small = (items2, read, put, label) => { const c = choice(items2, read(), x => { put(x); mid(); }, { label, cls: 'lb-mini' }); return { el: c, sync: () => c.set(read()) }; };

  // ── 진 ── 밑그림과 내 진은 카드로 고르고, 단추나 고른 카드를 또 누르면 진 짜기가 열린다. 병사들만 나설 때도 진을 짤 수 있다
  const crew = t => L.whoOf(side(t)).map(o => ({ ...o, post: o.post || (o.id ? postIs(o) : 'front') })), flagOf = t => { const f = side(t).kind === 'off' && OFFICER[side(t).off[0].id].f; return FACTIONS[f] ? f : t ? 'cao' : 'liu'; };
  function plan(t) {
    const S = side(t), nm = h('b'), row = new Row({ settings: ctx.settings || {}, w: 3.1, slim: 2.6, h: 2.5, pick: p => { S.plan = p; sync(); }, open: () => draft(t) }), go = button('진 짜기', () => draft(t), { slim: true, feel: 'open', tip: '부대마다 자리와 대열과 병종을 정함' });
    const sync = () => { const { zone } = L.placeOf(v, t); row.set({ who: crew(t), zone, color: t ? '#b0392b' : '#4f9a5c', plan: S.plan }); nm.textContent = planName(S.plan, ctx.settings); }; return { el: h('div.lb-plan', row.el, h('div', nm, go)), sync };
  }
  async function draft(t) {
    const S = side(t), O = side(1 - t), { land, keep } = L.placeOf(v, t), r = await ctx.open('planpage', { who: crew(t), faction: flagOf(t), color: t ? '#b0392b' : '#4f9a5c', land, keep, note: t ? '적의 군대' : '우리 편', title: t ? { foe: '우리 진', army: '적의 군대' } : null, plan: S.plan, foe: { faction: flagOf(1 - t), who: crew(1 - t), plan: O.plan } }); if (s.dead || !r) return;
    S.plan = r.plan; for (const w of S.kind === 'off' ? S.off : []) if (r.post[w.id]) { if (r.post[w.id] === postIs({ id: w.id })) delete w.post; else w.post = r.post[w.id]; } all(); s.focus(play);
  }

  function build(t) {
    const S = side(t), use = []; syncs[t] = []; const add = p => { use.push(p); return p.el; }, X = (k, lbl, o, base = 1) => add(step(lbl, o, () => [S[k], base], x => { S[k] = x ?? base; mid(); }));
    const kind = choice([{ v: 'off', t: '장수' }, { v: 'mob', t: '병사들만' }], S.kind, k => { S.kind = k; build(t); mid(); }, { label: '무엇과 싸울지' });
    const common = [h('div.lb-forms', h('span.t', '진'), add(plan(t)), h('span.t', '군사기'), add(small([{ v: null, t: '', icon: h('i.nil'), tip: '군사기 없이 싸움' }, ...Object.entries(TACTICS).map(([k, x]) => ({ v: k, t: '', icon: ico('tactic-' + k, '2rem'), tip: `<b>${x.name}</b><br>${x.desc}` }))], () => S.tactic, k => { S.tactic = k; }, '군사기'))),
      h('div.lb-nums.two', X('atk', '병사 공격', { min: 0, max: 9, by: .1, dp: 1, show: x2, about: '이 편 병사가 주는 피해에 곱하는 수' }), X('def', '병사 수비', { min: .1, max: 9, by: .1, dp: 1, show: x2, about: '클수록 이 편 병사가 받는 피해가 줄어듦' }))]; let body;
    if (S.kind === 'off') {
      const N = (k, lbl, max) => add(step(lbl, { min: 1, max }, () => { const w = who(t), o = L.plainOff(w); return k === 'hp' ? [L.offOf(w).hpMax, L.offOf({ ...w, hp: undefined }).hpMax] : [w[k] ?? o[k], o[k]]; }, x => { set(t, k, x, k === 'hp' ? null : L.plainOff(who(t))[k]); all(); })), M = (k, lbl, about, max = 9) => add(step(lbl, { min: k === 'cool' ? .1 : 0, max, by: .1, dp: 1, show: x2, about }, () => [who(t)[k] ?? 1, 1], x => { set(t, k, x, 1); mid(); }));
      body = [h('div.lb-seats', seat(t, 0), seat(t, 1)),
        h('div.lb-main', add(slide('레벨', { min: 1, max: LV_MAX }, () => [who(t).lv, null], x => { if (x != null) who(t).lv = x; })), add(slide('병사', { min: 0, max: L.MEN_MAX, by: 5, unit: '명' }, () => [L.menOf(who(t)), L.plainOff(who(t)).men], x => set(t, 'men', x, L.plainOff(who(t)).men))), h('div.lb-line', h('span.t', '병종'), add(troops(() => L.offOf(who(t)).troop, x => set(t, 'troop', x, OFFICER[who(t).id].troop))))),
        h('div.lb-arts', [0, 1, 2, 3].map(i => add(art(t, i)))),
        h('div.lb-nums.four', N('str', STAT.str, 150), N('lead', STAT.lead, 150), N('int', STAT.int, 150), N('hp', '체력', 9999)), h('div.lb-nums.three', M('duel', '적장 피해', '무장기가 적장에게 주는 피해에 곱하는 수'), M('cool', '쉬는 시간', '무장기가 차는 시간에 곱하는 수. 작을수록 빨리 참'), M('cost', '기력 소모', '무장기가 쓰는 기력에 곱하는 수')), add(items(t)), ...common];
    } else body = [h('div.lb-mobs', S.mob.map((m, i) => group(t, i, add)), S.mob.length < 2 ? h('button.lb-seat.add', { type: 'button', 'data-feel': 'open', onclick: () => { S.mob.push({ troop: S.mob[0].troop === 'bow' ? 'spear' : 'bow', n: 100, act: 'fight' }); build(t); mid(); } }, h('b', '+'), h('span', '한 무리 더')) : null), h('div.lb-main', add(slide('솜씨', { min: 1, max: LV_MAX }, () => [S.mobLv, null], x => { if (x != null) S.mobLv = x; }))), ...common];
    const box = h('section.lb-side.' + (t ? 'foe' : 'mine'), h('header', h('h2', WHO[t]), kind, h('span.grow'), S.kind === 'off' ? button('원래대로', () => { const w = who(t); side(t).off[at[t]] = L.freshOff(w.id, w.lv); build(t); mid(); }, { slim: true, kind: 'ghost', feel: 'cancel', tip: '이 장수를 고치기 전으로 되돌림. 레벨은 그대로 둠' }) : null), body); syncs[t].push(...use.map(p => p.sync)); boxes[t]?.replaceWith(box); boxes[t] = box; for (const f of syncs[t]) f(); return box;
  }
  function group(t, i, add) {
    const S = side(t), m = S.mob[i]; return h('div.lb-mob', h('div.lb-line', h('b', S.mob.length > 1 ? (i ? '둘째 무리' : '첫째 무리') : '병사들'), h('span.grow'), S.mob.length > 1 ? button('빼기', () => { S.mob.splice(i, 1); build(t); mid(); }, { slim: true, kind: 'ghost', feel: 'cancel' }) : null), add(troops(() => m.troop, x => { m.troop = x; })), add(slide('병사', { min: 5, max: L.MEN_MAX, by: 5, unit: '명' }, () => [m.n, null], x => { if (x != null) m.n = x; })), add(small(Object.entries(L.ACT).map(([k, d]) => ({ v: k, t: d })), () => m.act, x => { m.act = x; }, '병사들이 하는 일')));
  }

  // ── 고르는 창
  const shut = () => { veil?.remove(); veil = null; }, show = (title, han, cls, ...kids) => { shut(); s.el.append(veil = win(title, { han, cls: 'lb-win.' + cls, onclose: shut }, ...kids)); return veil; };
  function pickOfficer(t, k) {
    const FS = [...Object.keys(FACTIONS), 'free'].filter(f => byForce(f).length), now = side(t).off[k]?.id, used = new Set([...side(t).off.filter((_, i) => i !== k), ...(side(1 - t).kind === 'off' ? side(1 - t).off : [])].map(w => w.id)); let f0 = OFFICER[now]?.f || FS[0]; if (!FS.includes(f0)) f0 = 'free';
    // 어느 해의 자리로 볼지. 해가 바뀌면 처음부터 지닌 보물과 깃발 색도 그해의 것이 된다
    const year = years(v.map, m => { v.map = m; useWorld(m); build(0); build(1); mid(); draw(); pickOfficer(t, k); }), wall = h('div.m-wall'), tabs = {}, bar = folded(h('div.m-tabs', { role: 'tablist' }, FS.map(f => tabs[f] = h('button.tab', { type: 'button', role: 'tab', onclick: () => fill(f) }, tabFlag(f), f === 'free' ? '떠돌이' : lordName(f)))), FS.length);
    const put = id => { const o = side(t).off[k], lv = o?.lv ?? side(t).off[0]?.lv ?? 20; side(t).off[k] = L.freshOff(id, lv); at[t] = k; shut(); build(t); mid(); feel.hit(boxes[t].querySelector('.lb-seat.on'), 'pick', { sound: false }); };
    const fill = f => { for (const x of FS) { tabs[x].classList.toggle('on', x === f); tabs[x].setAttribute('aria-selected', x === f); } wall.replaceChildren(...byForce(f).map(o => { const e = h('button.m-cell.pick' + (o.id === now ? '.on' : ''), { type: 'button', 'data-id': o.id, onclick: () => put(o.id) }, pic(o.id, { w: 'var(--cw)', name: false }), h('p', o.name)); if (used.has(o.id)) lock(e, '이미 나와 있는 장수'); return e; })); pack(wall, byForce(f).length, { max: 8, min: 4.6, gap: .9, foot: 2 }); };
    show(k in side(t).off ? '장수 바꾸기' : '장수 더하기', '選將', 'who', year ? h('div.m-tabline', year, bar) : bar, h('div.wallbox', wall)); fill(f0);
  }
  function pickSkill(t, i) {
    const w = who(t), o = L.offOf(w), own = L.plainOff(w).skills, box = h('div.lb-skills'), tabs = KEY.map((q, j) => h('button.tab', { type: 'button', role: 'tab', onclick: () => fill(j) }, q)); let j0 = Math.max(0, BY_SLOT.findIndex(l => l.includes(o.skills[i])));
    const put = id => { const a = w.skills ? [...w.skills] : [null, null, null, null], j = o.skills.indexOf(id); if (j >= 0 && j !== i) a[j] = o.skills[i] === own[j] ? null : o.skills[i]; a[i] = id === own[i] ? null : id; if (a.every(x => !x)) delete w.skills; else w.skills = a; shut(); all(); };      // 같은 무장기를 두 자리에 두지 않는다: 자리를 맞바꾼다
    const fill = j => { tabs.forEach((x, n) => { x.classList.toggle('on', n === j); x.setAttribute('aria-selected', n === j); }); box.replaceChildren(...BY_SLOT[j].map(id => h('button.lb-sk.pick' + (o.skills[i] === id ? '.on' : ''), { type: 'button', onclick: () => put(id) }, skillIcon(id, '3.1rem'), h('span', h('b', SKILLS[id].name, h('em', ROLE_NAME[SKILLS[id].role])), h('span', SKILLS[id].desc))))); box.scrollTop = 0; };
    show(`${OFFICER[w.id].name}의 ${KEY[i]}`, '武將技', 'arts', h('div.lb-bar', h('div.m-tabs', { role: 'tablist' }, tabs), h('span.grow'), own[i] !== o.skills[i] ? button(`원래 무장기(${SKILLS[own[i]].name})로`, () => put(own[i]), { slim: true, kind: 'ghost', feel: 'cancel' }) : null), box); fill(j0);
  }
  function pickItems(t) {
    const w = who(t), own = L.ownItems(w.id), now = new Set(w.items ?? own), box = h('div.lb-skills.its'), put = () => { const a = [...now]; if (a.length === own.length && a.every(k => own.includes(k))) delete w.items; else w.items = a; all(); draw(); };
    const draw = () => box.replaceChildren(...ITEMS.map(it => { const on = now.has(it.id), e = h('button.lb-sk.pick' + (on ? '.on' : ''), { type: 'button', 'aria-pressed': on, onclick: () => { if (on) now.delete(it.id); else now.add(it.id); put(); } }, itemIcon(it, '3.1rem'), h('span', h('b', it.name), h('span', gives(it)))); if (!on && now.size >= 3) lock(e, '세 개까지'); return e; }));
    show(`${OFFICER[w.id].name}의 보물`, '寶物', 'items', box); draw();
  }
  const gives = it => [...['str', 'lead', 'int'].filter(k => it[k]).map(k => `${STAT[k]} +${it[k]}`), it.hp ? `체력 ×${it.hp}` : '', it.speed ? `빠르기 ×${it.speed}` : '', it.skill ? `무장기 ×${it.skill}` : ''].filter(Boolean).join(', ') || it.desc;

  // ── 가운데: 땅, 규칙, 단추, 결과
  const land = choice(Object.entries(L.LAND).map(([k, t]) => ({ v: k, t, icon: scenery({ siege: 'gate', hold: 'hall' }[k] || k) })), v.land, k => { v.land = k; all(); }, { label: '전장', cls: 'tiles' }), up = choice([{ v: 0, t: '우리가 위' }, { v: 1, t: '적이 위' }], v.up, k => { v.up = k; }, { label: '언덕 위에 선 편' }), upRow = h('div.lb-line.up', h('span.t', '언덕'), up);
  const level = choice(L.LEVEL_NAME.map((t, i) => ({ v: i, t })), v.level, k => { v.level = k; }, { label: '난이도' }), limit = step('시간', { min: L.LIMIT.min, max: L.LIMIT.max, by: 5, show: n => n + '초', about: '한 판의 시간. 여느 전투는 125초' }, () => [v.limit, L.LIMIT.fair], x => { v.limit = Math.round(x ?? L.LIMIT.fair); });
  const sw = [], rule = (k, t, d) => h('div.r', { tip: d }, h('span', t), [0, 1].map(i => { const b = onoff(v[k][i], x => { v[k][i] = x; mid(); }, { label: `${WHO[i]} ${t}` }); sw.push(() => b.set(v[k][i])); return b; })), stay = onoff(v.stay, x => { v.stay = x; }, { label: '달아나지 않음' }); sw.push(() => stay.set(v.stay));
  const rules = h('div.lb-rules', h('div.r.hd', h('span'), h('i', '우리'), h('i', '적')), rule('free', '무장기 기다림 없음', '무장기를 쉬는 시간과 기력 없이 몇 번이든 씀. 한 판에 한 번, 한 전투에 한 번이라는 제한도 없음'), rule('safe', '장수 체력 그대로', '맞아도 장수의 체력이 줄지 않음'), rule('still', '가만히 서 있기', '움직이지도 때리지도 않음. 무장기의 범위를 재 볼 때 좋음'), h('div.r.one', { tip: '장수의 체력이 바닥나거나 병사를 다 잃어도 달아나지 않고 끝까지 싸움' }, h('span', '아무도 달아나지 않음'), stay));
  const play = button('직접 싸우기', () => done({ v: L.copyOf(v), how: 'play' }), { kind: 'main', big: true, key: 'Enter', feel: 'grand' }), watch = button('지켜보기', () => done({ v: L.copyOf(v), how: 'watch' }), { feel: 'confirm' }); play.dataset.main = '';
  const runs = choice(L.RUNS.map(n => ({ v: n, t: n + '판' })), v.runs, n => { v.runs = n; }, { label: '자동으로 돌릴 판 수' }), auto = button('자동으로 싸우기', () => (job ? stopJob() : run()), { feel: 'confirm' }), prog = h('div.lb-prog', h('i'));
  const res = h('div.lb-res'), list = h('div.lb-log.scroll'), lands = h('div.lb-land', head('전장'), land, upRow);
  const mid = () => { const why = L.playable(v) ? null : '우리 편에 장수가 있어야 직접 싸우거나 지켜볼 수 있음'; lock(play, why); lock(watch, why); upRow.hidden = v.land !== 'hill'; limit.sync(); };
  const middle = h('section.lb-mid', lands, h('div.lb-line.two', h('span.t', { tip: '<b>난이도</b><br>적이 얼마나 세고 영리한지 정함<br>지켜보기와 자동에도 그대로 들어감<br>똑같은 두 편이라도 쉬움은 우리가 유리하고<br>어려움은 적이 유리함. 보통은 엇비슷함' }, '난이도'), level, limit.el), rules, h('div.lb-go', play, watch, h('div.lb-auto', auto, runs, prog)), res, list);

  // 여러 판을 일꾼들에게 나눠 맡긴다. 끝나는 대로 결과가 채워진다
  function run() {
    const w = L.copyOf(v), seed = (Math.random() * 2 ** 31) | 0, n = v.runs, t0 = performance.now(); auto.firstChild.textContent = '그만두기'; prog.classList.add('on'); prog.firstChild.style.width = '0%';
    const j = job = labAsync(L.labSetup(w, seed), n, got => { if (job !== j || s.dead) return; prog.firstChild.style.width = got.length / n * 100 + '%'; const S = sumTales(got); shown = { v: w, S, seed, how: 'auto', live: true }; draw(); });
    j.done.then(got => { if (job !== j || s.dead) return; finish(got); }).catch(e => { console.error(e); if (job === j) { finish([]); ctx.toast?.('싸움을 계산하지 못함', 'bad'); } });
    j.end = got => got.length && add({ v: w, S: sumTales(got), seed, how: 'auto', ms: Math.round(performance.now() - t0) }); j.w = w;
  }
  const finish = got => { const j = job; job = null; auto.firstChild.textContent = '자동으로 싸우기'; prog.classList.remove('on'); j?.end(got); }, stopJob = () => { const j = job, S = shown?.live ? shown.S : null; j.stop(); job = null; auto.firstChild.textContent = '자동으로 싸우기'; prog.classList.remove('on'); if (S) add({ v: j.w, S, seed: shown.seed, how: 'auto' }); };
  const add = e => { log.unshift(e); log.length = Math.min(log.length, KEEP); shown = e; draw(); keep(); if (e.how === 'auto') feel.hit(res, 'confirm'); };
  const HOW = { auto: n => n + '판', play: () => '직접', watch: () => '지켜봄' };
  function draw() {
    const e = shown; if (!e) { res.replaceChildren(h('p.none', '자동으로 싸우기를 누르면 여기에 이긴 비율과 무장기마다 쓰러뜨린 수가 나옴')); list.replaceChildren(); return; } const S = e.S, one = S.n === 1, w0 = S.win[0], w1 = S.win[1];
    const big = one ? h('b.word' + (w0 ? '.gain' : w1 ? '.loss' : ''), w0 ? '이김' : w1 ? '짐' : '비김') : h('div.lb-win', h('b', pct(w0)), h('div.bar2', h('i.a', { style: { width: w0 * 100 + '%' } }), h('i.b', { style: { width: w1 * 100 + '%' } })), h('b', pct(w1)));
    const how = Object.entries(S.how).sort((a, b) => b[1] - a[1])[0]?.[0], off = (t, o) => h('div.o', pic(o.id, { w: '2.6rem', name: false, flip: !!t }), h('p', h('b', OFFICER[o.id].name), h('span', `체력 ${pct(o.hp)} · 병사 ${Math.round(o.kills)}명 쓰러뜨림`)));
    const line = q => h('div.k', { tip: `<b>${SKILLS[q.id].name}</b><br>한 판에 ${q.uses.toFixed(1)}번. 한 번에 ${q.fell.toFixed(1)}명 쓰러뜨림${q.met > q.fell + .5 ? `, 범위에 든 병사는 ${q.met.toFixed(1)}명` : ''}${q.hit >= .5 ? `<br>적장에게 준 피해 ${Math.round(q.hit)}` : ''}` }, skillIcon(q.id, '1.75rem'), h('b', SKILLS[q.id].name), h('span', q.uses.toFixed(1) + '번'), h('span.n', q.fell >= .05 ? q.fell.toFixed(1) + '명' : q.hit >= .5 ? '피해 ' + Math.round(q.hit) : ''));
    const half = t => h('div.half' + (t ? '.r' : ''), h('p.men', h('span', '남은 병사'), h('b', Math.round(S.left[t])), h('i', '/ ' + S.men0[t])), S.off[t].map(o => off(t, o)), S.skills.filter(q => q.team === t).map(line));
    res.replaceChildren(...[h('header', h('p.tt', L.title(e.v)), big, h('p.mm', [L.LAND[e.v.land], L.LEVEL_NAME[e.v.level], HOW[e.how]?.(S.n) || '', `${one ? '' : '평균 '}${Math.round(S.sec)}초`, L.howSay(how)].filter(Boolean).join(' · ')), tweak(e.v)), h('div.halves', half(0), half(1)), h('div.act', button('글로 복사', () => copy(e), { slim: true, kind: 'ghost', tip: '결과와 구성을 글로 복사함. 붙여 넣으면 같은 구성이 되살아남' }), same(e.v) ? null : button('이 구성으로', () => load(e.v), { slim: true, feel: 'confirm' }))].filter(Boolean));
    list.replaceChildren(...log.map(x => h('button.lb-lg' + (x === e ? '.on' : ''), { type: 'button', 'data-feel': 'tab', onclick: () => { if (job) return; shown = x; draw(); } }, h('b' + (x.S.win[0] > x.S.win[1] ? '.gain' : x.S.win[0] < x.S.win[1] ? '.loss' : ''), x.S.n === 1 ? (x.S.win[0] ? '이김' : x.S.win[1] ? '짐' : '비김') : pct(x.S.win[0])), h('span', L.title(x.v)), h('i', HOW[x.how]?.(x.S.n) || ''))));
  }
  const tweak = w => { const q = L.tweaks(w); return q.length ? h('p.tw', { tip: q.join('<br>') }, q.join(', ')) : null; }, same = w => JSON.stringify(L.tidy(w)) === JSON.stringify(L.tidy(v));
  const load = w => { const n = L.tidy(w); for (const k of Object.keys(v)) delete v[k]; Object.assign(v, n); useWorld(v.map); at[0] = at[1] = 0; land.set(v.land); up.set(v.up); level.set(v.level); runs.set(v.runs); for (const f of sw) f(); build(0); build(1); mid(); draw(); };
  async function copy(e) { const t = L.report(e.v, e.S, e.seed); try { await navigator.clipboard.writeText(t); ctx.toast?.('결과를 복사함. 채팅에 붙여 넣을 수 있음', 'good'); } catch { paste(t); } }
  function paste(text = '') { const box = h('textarea.lb-paste.scroll', { spellcheck: false, value: text, placeholder: '복사해 둔 글을 여기에 붙여 넣기' }), go = button('불러오기', () => { const w = L.parse(box.value); if (!w) { ctx.toast?.('구성이 적힌 글이 아님', 'bad'); return; } shut(); load(w); ctx.toast?.('구성을 불러옴', 'good'); }, { kind: 'main' }); show('구성 불러오기', '記錄', 'paste', box, h('div.act', go)); box.focus(); box.addEventListener('keydown', e => { e.stopPropagation(); if (e.code === 'Escape') { e.preventDefault(); veil?.shut(); } }); }

  s.el.append(painting('events/march', 'far'), top('전투 실험장', '試合', { back: () => done(null), label: '처음 화면으로', sub: '레벨과 무장기를 마음대로 바꿔 겨뤄 보기. 이기든 지든 천하는 그대로임', right: h('div.lb-tools', button('글로 불러오기', () => paste(), { slim: true, kind: 'ghost' }), button('편 바꾸기', () => { v.sides.reverse(); for (const k of ['free', 'safe', 'still']) v[k].reverse(); load(L.copyOf(v)); }, { slim: true, feel: 'confirm', tip: '우리 편과 적을 맞바꿈' })) }),
    h('div.lb-yard', build(0), middle, build(1)));
  if (params.news?.tale) add({ v: L.copyOf(v), S: sumTales([params.news.tale]), how: params.news.how }); else { shown = log[0] || null; draw(); } mid(); s.focus(play); warmAll();
  return { el: s.el, close: s.close };
}
