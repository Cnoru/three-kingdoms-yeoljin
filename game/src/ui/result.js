// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 전투 결과: 이겼는지, 싸움이 어떻게 흘렀는지, 장수마다 잃은 병사와 남은 체력과 얻은 경험, 얻은 것. 얻은 것은 하나씩 금빛으로 나타난다.
//   무장기 포인트를 얻은 장수의 카드는 단추다. 누르면 그 자리에서 찍는 화면(arts.js)이 열리고, 찍고 돌아오면 카드가 '찍음'으로 바뀐다
// params { ev, setup, result: 전투의 결과, news: world.applyBattle의 값, before: { 장수: { lv, xp } } 싸우기 전의 레벨과 경험 }. done()
import { h, button, josa, comma, sfx, face, flag, icon, hideTip, phrase, hush, feel } from './kit.js';
import { cityPic } from './worldink.js';
import { scope, isTop, typing, enter, calm, scene, firstNote, LINES, land, nameOf, men, cnt, names, label, vigorTip, OFFICER, TROOP, CASTLE, TERRAIN } from './worldparts.js';
import { xpNeed } from '../world/people.js';
import { LV_MAX } from '../data/growth.js';
import { openArts, artsBadge, growthOf } from './arts.js';
import * as R from './worldread.js';
import * as P from './hud-parts.js';
import { stage, stamp, colorOf, banner, pct, LIFE, dot } from './fightparts.js';
import { countOf, gatesOf } from '../world/map.js';

P.css('fightparts.css'); P.css('result.css');

const HOW = { fall: '쓰러뜨림', rout: '진영 끝까지 쫓아냄', withdraw: '물러나게 함' }, WORD = { 0: ['승리', '勝', 'red'], 1: ['패배', '敗', 'ash'], '-1': ['무승부', '和', 'steel'] }, STAT = { str: '무력', lead: '통솔', int: '지력', pol: '정치' };
const ids = v => [v].flat(2).map(x => (x && typeof x === 'object' ? x.id : x)).filter(id => OFFICER[id]), left = v => Math.round(typeof v === 'object' ? v?.left ?? 0 : v ?? 0);
// 전투 기록을 그리기 좋은 모양으로. 둘씩 나선 판이면 a와 b에 두 명씩 들어 있다
const bouts = r => (r.log || []).map((l, i) => { const off = l.off || l.ids || l.officers || l.who || [], a = ids(off[0]), b = ids(off[1]); return a.length || b.length ? { no: l.no ?? i + 1, zone: Math.max(0, Math.min(4, l.zone ?? 2)), a, b, winner: l.winner === 0 || l.winner === 1 ? l.winner : -1, how: l.how, fell: ids(l.fallen ?? []) } : null; }).filter(Boolean);

export function open(host, ctx, params = {}) {
  const sc = scope(), w = ctx.world, s = w.s, ev = params.ev, res = params.result || {}, out = params.news || {}, me = s.player, foe = ev.fs[1], win = out.winner ?? res.winner ?? -1, siege = ev.kind === 'siege', door = siege && !!CASTLE[ev.castle]?.gate, L = bouts(res), Z = zones(), born = performance.now();
  const texts = out.news || [], line = [0, 1].map(t => Object.keys((res.troops || [])[t] || {})), wins = (id, t) => L.filter(b => b.winner === t && (t ? b.b : b.a).includes(id)).length, fell = new Set(ids(res.fallen || [])), [word, mark, tone] = WORD[win] || WORD[-1]; let over = false, busy = false;
  function zones() { if (params.setup?.zones) return params.setup.zones; try { return (siege && w.zones?.(ev)) || R.zonesFor(w, ev); } catch { return [0, 1, 2, 3, 4].map(() => ({ terrain: 'plain' })); } }
  // 주인 없는 성을 장수 없이 지킨 성 사람의 수(쓰러진 사람과 남은 사람). 적장이 있었으면 0
  const crowd = line[1].length ? 0 : Math.round(((out.folk || [])[1] || 0) + ((res.mobs || [])[1] || 0)), folks = v => names(v) || '성 사람들';
  const mine = id => s.officers[id].f === me && !['captive', 'dead'].includes(s.officers[id].state);
  // 일등 공신: 이긴 판 10, 적장이 쓰러졌으면 5를 더하고, 늦은 판일수록 조금 더 친다
  const score = (id, t) => L.reduce((v, b, i) => v + (b.winner === t && (t ? b.b : b.a).includes(id) ? 10 + (b.fell.some(x => (t ? b.a : b.b).includes(x)) ? 5 : 0) + i * .1 : 0), 0), top = win < 0 ? null : line[win].includes(out.hero) ? out.hero : [...line[win]].sort((a, b) => score(b, win) - score(a, win) || (b === out.hero) - (a === out.hero))[0], hero = top && wins(top, win) ? top : null;

  // ── 맨 위: 도장, 싸움 이름과 한마디, 판마다 어떻게 됐는지 ──
  const extra = texts.slice(1).filter(t => /성이 (됐|됨)|빼앗(겼|김)|달아(났|남)|빠져나(왔|옴)|무너(졌|짐)/.test(t)).slice(0, 2), after = texts.slice(1).filter(t => /^물러나(는 길에|던 적병)/.test(t)).slice(0, 2);
  const all = t => { if (t && crowd) return '성 사람들이 성문을 엶'; const k = line[t].length, who = t ? '나선 적장' : '나선 장수'; return k > 1 ? `${who} ${cnt(k)} 모두 짐` : `${josa(who, '이/가')} 짐`; };
  const why = win === 0 ? (res.how === 'empty' ? all(1) : res.how === 'home' ? (siege ? (ev.attacker ? '적의 진영까지 밀고 나감' : door ? '관문 너머까지 밀고 나감' : '관청까지 밀고 들어감') : ev.hunt === 0 ? '달아나는 적을 끝까지 몰아붙임' : ev.hunt === 1 ? '쫓아온 적을 끝까지 밀어냄' : '적의 본진까지 밀고 들어감') : '마지막 판까지 우리가 앞섬') : win === 1 ? (res.how === 'withdraw' ? '전군 철수' : res.how === 'empty' ? all(0) : res.how === 'home' ? (siege && ev.attacker ? (door ? '관문 안쪽까지 밀림' : '관청까지 밀림') : ev.hunt == null ? '우리 본진까지 밀림' : '끝까지 밀림') : '마지막 판까지 적이 앞섬') : res.how === 'empty' ? '양쪽 모두 나설 장수가 남지 않음' : '마지막 판까지 승부가 나지 않음';
  const head = h('header.rs-head', stamp(mark, tone), h('div.tt', h('p.at', h('span.rib', word), ev.name), h('h1', phrase(texts[0] || (win === 0 ? '싸움에서 이김' : win === 1 ? '싸움에서 짐' : '승부를 내지 못함'))), h('p', phrase([why, ...extra, ...after].map(dot).join(' ')))), flow());
  function flow() {
    const pic = (list, f, t, b) => h('span.fs', !list.length ? h('div.face.folk' + (b.winner >= 0 && b.winner !== t ? '.lost' : ''), { style: { '--w': '2.8rem', '--fc': colorOf(f) } }, P.pic('troop-spear', '2.5rem')) : list.map(id => { const e = face(id, { w: list.length > 1 ? '1.75rem' : '2.8rem', f, flip: !!t, name: false }); if (b.winner >= 0 && b.winner !== t) e.classList.add('lost'); if (b.fell.includes(id)) e.append(h('i.x')); return e; }));
    const card = (b, i) => { const t = TERRAIN[Z[b.zone]?.terrain] || TERRAIN.plain, x = b.winner === 0 ? b.a : b.winner === 1 ? b.b : null, y = x === b.a ? b.b : b.a, X = x && folks(x), Y = folks(y), tx = !x ? `${josa(folks(b.a), '과/와')} ${folks(b.b)}, 승부가 나지 않음` : b.how === 'time' ? `${josa(X, '이/가')} ${Y}보다 힘이 더 남아 이김` : `${josa(X, '이/가')} ${josa(Y, '을/를')} ${y.length && x.length ? HOW[b.how] || HOW.fall : x.length ? '꺾음' : '물리침'}`;
      return h('div.rs-bout' + (b.winner === 0 ? '.won' : b.winner === 1 ? '.down' : '') + (b.a.length > 1 || b.b.length > 1 ? '.two' : ''), { style: { '--i': i }, tip: `<b>${b.no}번째 판, ${t.name}</b><br>${tx}` }, h('div.lnd', land(Z[b.zone]?.terrain || 'plain'), h('b', `${b.no}판`), h('span', t.name)), h('div.vs', pic(b.a, me, 0, b), pic(b.b, foe, 1, b)), h('b', b.winner === 0 ? '우리 승' : b.winner === 1 ? '적 승' : '무승부'), h('div.z', { 'aria-hidden': 'true' }, [0, 1, 2, 3, 4].map(z => h('i' + (z === b.zone ? '.on' : ''))))); };
    return L.length ? h('div.rs-flow', { 'aria-label': '싸움의 흐름' }, label('싸움의 흐름', L.some(b => b.winner >= 0 && (b.winner ? b.a : b.b).length) ? h('span.r', '흐린 얼굴은 진 장수', L.some(b => b.fell.length) ? [', ', h('i.x', { 'aria-hidden': 'true' }), h('span.sn', '표시는 쓰러진 장수')] : null) : null), h('div.in' + (L.length > 5 ? '.lot' : ''), L.map(card))) : h('div');
  }

  // ── 가운데: 양쪽 장수. 잃은 만큼은 빗금으로 남는다 ──
  // 병사 없이 나선 장수(지고 물러나던 군대에 흔하다)에게도 엔진은 한 명을 세운다. 그 한 명은 세지 않는다
  const none = (t, id) => { const S = params.setup?.sides?.[t], k = S?.officers?.findIndex(o => o.id === id) ?? -1; return k >= 0 && S.troops?.[k] === 0; };
  const N = [0, 1].map(t => line[t].map(id => { let l = left(res.troops[t][id]), f = res.full?.[t]?.[id]; if (none(t, id)) { f = 0; l = l > 1 ? l : 0; } return { id, left: l, full: Math.max(l, Number.isFinite(f) ? Math.round(f) : l) }; })), most = Math.max(1, ...N.flat().map(x => x.full)), up = Object.fromEntries((out.levels || []).map(u => [u.id, u])), bars = [];
  const cut = (v0, v1, color) => { const e = h('div.rs-bar', { style: { '--c': color, '--v0': v0.toFixed(3), '--v': v0.toFixed(3) } }, h('u'), h('i')); bars.push(() => e.style.setProperty('--v', v1.toFixed(3))); return e; };
  const cell = (cls, name, a, b, meter, foot, tip) => h('div.c' + cls, { tip }, h('p', h('span', name), a === b || a == null ? null : h('s', a), a === b || a == null ? null : h('em', { 'aria-hidden': 'true' }), h('b', b)), meter, foot);
  function row(x, t, k) {
    const { id } = x, o = s.officers[id], f = t ? foe : me, u = !t && up[id], n = wins(id, t), bouts = L.filter(b => (t ? b.b : b.a).includes(id)), beat = bouts.filter(b => b.winner === 1 - t).length, v = out.vigor?.[t]?.[id], was = v ? v.was ?? v.k : null, dead = o.state === 'dead', caught = o.state === 'captive' || dead, away = !caught && o.f !== f, gone = caught || away;
    const state = dead ? ['목숨을 잃음', 'bad'] : t && (out.captives || []).includes(id) ? ['사로잡음', 'got'] : caught ? ['잡혀감', 'bad'] : away ? (o.f && o.f !== 'free' ? ['적에게 넘어감', 'bad'] : ['떠돌이가 됨', 'dim']) : fell.has(id) ? ['쓰러짐', 'bad'] : v && !v.ready ? ['지침', 'bad'] : null;
    return h('div.rs-row' + (!t && state?.[1] === 'bad' ? '.hurt' : ''), { style: { '--k': k } }, face(id, { w: '3.9rem', f, flip: !!t, name: false, out: fell.has(id) || caught, tip: () => R.personTip(w, id) }),
      h('div.who', h('p', h('b', nameOf(id)), id === hero ? h('span.top', t ? '으뜸' : '일등 공신') : null), h('small', P.arm(R.troopOf(w, id)), TROOP[R.troopOf(w, id)].short + ' ·', h('span', n ? `${cnt(n, '판')} 이김` : beat ? `${cnt(beat, '판')} 짐` : bouts.length ? '비김' : '나서지 않음')), state ? h('small.st.' + state[1], state[0]) : null),
      cell('.men', '병사', comma(x.full), comma(x.left), cut(x.full / most, x.left / most, 'var(--fc)'), h('small' + (x.full - x.left ? '' : '.no'), x.full - x.left ? `${men(x.full - x.left)} 잃음` : x.full ? '하나도 잃지 않음' : '이끈 병사 없음')),
      v ? cell('.hp' + (v.ready ? '' : '.low'), '체력', was - v.k > .005 ? pct(was) : null, pct(v.k), cut(was, v.k, v.ready ? LIFE : 'var(--bad)'), h('small', caught ? '옥에서는 회복 안 됨' : gone ? '' : v.ready ? (t ? '아직 싸울 수 있음' : '또 나설 수 있음') : t ? `${v.days}일은 쉬어야 함` : `${v.days}일 뒤 다시 출진`), () => vigorTip(v)) : dead ? h('div.c.hp') : cell('.hp', '체력', null, '모름', null, null),
      t ? null : gone ? h('div.c.lv') : level(id, o, u));
  }
  // 이번 싸움에서 얻은 경험: 오른 레벨을 채운 만큼까지 더한다. 싸우기 전의 값을 모르면 적지 않는다
  const gained = (id, o) => { const b = params.before?.[id]; if (!b) return 0; let n = (o.xp || 0) - b.xp; for (let l = b.lv; l < o.lv; l++) n += xpNeed(l); return Math.max(0, Math.round(n)); };
  function level(id, o, u) {
    const b = params.before?.[id], max = o.lv >= LV_MAX, need = xpNeed(o.lv), now = max ? 1 : Math.min(1, (o.xp || 0) / need), n = gained(id, o), old = u || !b || max ? 0 : Math.min(now, b.xp / need), e = h('div.rs-xp', h('i', { style: { transform: `scaleX(${old.toFixed(3)})` } }), h('u', { style: { transform: `scaleX(${old.toFixed(3)})` } }));
    bars.push(() => { e.firstChild.style.transform = `scaleX(${now.toFixed(3)})`; });      // 밝은 금빛이 이번에 얻은 만큼이다
    return h('div.c.lv' + (u ? '.up' : ''), { tip: max ? '가장 높은 레벨' : `레벨 ${o.lv + 1}까지 경험 ${comma(Math.max(0, need - (o.xp || 0)))}` }, h('p', h('span', '레벨'), u ? h('s', String(u.from)) : null, u ? h('em', { 'aria-hidden': 'true' }) : null, h('b', String(o.lv))), e, h('small', max ? '가장 높은 레벨' : n ? ['경험 ', h('b', `+${comma(n)}`)] : `다음까지 ${comma(Math.max(0, need - (o.xp || 0)))}`));
  }
  function army(t) {
    const town = t ? crowd : 0, f = t ? foe : me, lost = (out.men || [0, 0])[t], folk = !siege || door ? 0 : (out.folk || [0, 0])[t] || 0, total = N[t].reduce((a, x) => a + x.full, 0);
    return h('section.rs-army' + (t ? '.foe' : ''), { style: { '--fc': colorOf(f) } }, h('header', banner(f, { w: '2.2rem' }), h('b', town ? '성 사람들' : t ? '적군' : '우리 군'), h('p', ...(town || total ? [town ? '쓰러진 사람 ' : '잃은 병사 ', h('strong', men(town ? folk : lost)), h('span', ` / ${men(town || total)}`)] : [h('span', '이끈 병사 없음')])), folk >= 1 && !town ? h('small', { tip: '성을 지키러 나온 성 사람들. 성의 병사 수에는 들어 있지 않음' }, `성 사람 ${folk}명도 쓰러짐`) : null), h('div.rows', N[t].length ? N[t].map((x, k) => row(x, t, k)) : h('p.none', !town ? '싸움에 나선 장수 없음' : win === 0 ? '장수 없이 성문을 지키다가 문을 엶' : '장수 없이 성문을 지켜 냄')));
  }

  // ── 얻은 것과 잃은 것: 카드가 하나씩 나타난다 ──
  const medal = () => { const e = icon('ui-arts', '4.1rem'); e.classList.add('ico'); return e; };
  const spend = [];                                                       // 포인트를 찍을 수 있는 카드 { id(장수나 장수들), tag, e }
  function gains() {
    const G = [], caught = out.captives || [], took = out.jailed || [], freed = out.freed || [], marks = (out.marks || []).filter(m => m.kind === 'grudge'), pics = (L, o = {}) => h('span.fs', L.slice(0, 4).map(id => { const e = face(id, { w: '3.5rem', name: false, tip: () => R.personTip(w, id), ...o }); if (o.cage && s.officers[id].state === 'captive') e.classList.add('w-man', 'caged'); return e; }));
    const add = (cls, sound, pic, title, text, tip, go) => { const e = h((go ? 'button' : 'div') + '.rs-got.' + cls, { tip, ...(go ? { type: 'button', 'data-feel': 'open', onclick: go } : {}) }, pic, h('div', h('b', title), h('small', text))); G.push({ sound, e }); return e; };
    if (out.taken) add('gold', 'got-castle', cityPic(out.taken, '5.4rem'), `${josa(CASTLE[out.taken].name, '을/를')} 얻음`, door ? `우리 관문 ${cnt(gatesOf(s, me).length, '곳')}` : `우리 성 ${cnt(countOf(s, me), '곳')}`);
    if (out.lost) add('dark', 'news-bad', cityPic(out.lost, '5.4rem'), `${josa(CASTLE[out.lost].name, '을/를')} 잃음`, countOf(s, me) ? '장수들은 가까운 성으로 물러남' : '이제 남은 성이 없음');
    if (caught.length) { const rest = caught.filter(id => !line[1].includes(id)); add('gold', 'recruit', pics(caught, { flip: true }), '사로잡은 장수', names(caught, 4) + (rest.length && rest.length < caught.length && caught.length < 4 ? ` (${names(rest, 2)}: ${siege ? '성안에' : '뒤에'} 있던 장수)` : '')); }      // 표에는 싸움에 나선 장수만 있다. 나서지 않고 잡힌 장수가 있으면 단추의 수와 달라 보이므로 한마디 붙인다
    if (freed.length) add('gold', 'recruit', pics(freed, { f: me }), '옥에서 구해 낸 장수', names(freed, 4));
    // 이간계: 싸우고 돌아간 적장의 마음이 흔들린다. 적이 반계로 되돌렸으면 우리 장수가 흔들린다. 얼마나 떨어졌는지는 말하지 않는다
    const SW = LINES?.TRICK2?.sway || {}, sway = out.sway || [], theirs = sway.filter(id => !mine(id)), ours = sway.filter(mine);
    if (theirs.length) add('gold', 'news-good', pics(theirs, { flip: true }), SW.foe?.[0] || '마음이 흔들린 적장', names(theirs, 3), SW.foe?.[1] || '충성이 떨어짐. 사로잡으면 우리 편이 되기 쉬움');
    if (ours.length) add('dark', 'news-bad', pics(ours, { f: me }), SW.ours?.[0] || '마음이 흔들린 우리 장수', names(ours, 3), SW[out.swayBack ? 'back' : 'ours']?.[1] || '충성이 떨어짐. 보물을 내리면 다시 오름');
    // 싸움 뒤에도 우리 장수인 사람만. 적에게 넘어갔거나 옥에 갇힌 장수의 레벨은 우리가 얻은 것이 아니다
    const ups = (out.levels || []).filter(u => mine(u.id)), grew = u => [...Object.keys(STAT).map(k => u.up?.[k] ? `${STAT[k]} +${u.up[k]}` : ''), u.men ? `병사 +${u.men}명` : '', u.hp ? `체력 +${u.hp}` : ''].filter(Boolean), more = u => [u.points ? `무장기 포인트 +${u.points}` : '', ...grew(u)].filter(Boolean).join(', '), big = u => u.ult === 1 ? 'R 배울 수 있음' : u.ult === 2 ? 'R 강화할 수 있음' : '';
    // 포인트를 얻은 장수부터. 카드를 누르면 바로 찍을 수 있다
    const pt = ups.filter(u => u.points), plain = ups.filter(u => !u.points), apart = pt.length > 4 ? pt.slice(0, 3) : pt, lump = pt.slice(apart.length), tagged = (e, id) => { const tag = h('i.tag', '찍기'); e.append(tag); spend.push({ id, tag, e }); };
    for (const u of apart) tagged(add('gold.star', 'level-up', h('span.sk', medal(), face(u.id, { w: '2.1rem', f: me, name: false })), `${nameOf(u.id)} 레벨 ${u.to}`, [h('b.pt', `무장기 포인트 +${u.points}`), h('span.ex', big(u) || grew(u).slice(0, 2).join(', '))], `<b>${nameOf(u.id)} 레벨 ${u.to}</b><br>${more(u)}${big(u) ? `<br>${big(u)}` : ''}<br>누르면 무장기 포인트를 찍는 화면이 열림`, () => arts(u.id)), u.id);
    if (lump.length) tagged(add('gold.star', 'level-up', pics(lump.map(u => u.id), { f: me }), `${cnt(lump.length)} 더 포인트 얻음`, names(lump.map(u => u.id), 2), lump.map(u => `<b>${nameOf(u.id)} 레벨 ${u.to}</b> ${more(u)}`).join('<br>'), () => arts(lump.find(u => growthOf(w, u.id).can)?.id || lump[0].id)), lump.map(u => u.id));
    const room = Math.max(1, 7 - G.length - (took.length ? 1 : 0) - (marks.length ? 1 : 0)), solo = plain.length <= room ? plain : plain.slice(0, room - 1), rest = plain.slice(solo.length);
    for (const u of solo) add('gold', 'level-up', pics([u.id], { f: me }), `${nameOf(u.id)} 레벨 ${u.to}`, more(u) || '더 강해짐');
    if (rest.length) add('gold', 'level-up', pics(rest.map(u => u.id), { f: me }), `${cnt(rest.length)} 더 레벨이 오름`, names(rest.map(u => u.id), 2), rest.map(u => `<b>${nameOf(u.id)} 레벨 ${u.to}</b> ${more(u)}`).join('<br>'));
    if (took.length) { const back = took.filter(mine), fate = id => { const o = s.officers[id]; return o.state === 'dead' ? '목숨을 잃음' : o.state === 'captive' ? `${CASTLE[o.at]?.name || '적의 성'} 옥에 갇힘` : o.f !== me ? '적에게 넘어감' : '풀려나 돌아옴'; }; add('dark', 'news-bad', pics(took, { f: me, cage: true }), took.length > 1 ? '사로잡힌 우리 장수' : `사로잡힌 ${nameOf(took[0])}`, took.length > 1 ? back.length === took.length ? '모두 풀려나 돌아옴' : back.length ? names(took.filter(id => !back.includes(id)), 2) + '만 돌아오지 못함' : names(took, 3) : fate(took[0]), took.map(id => `<b>${nameOf(id)}</b> ${texts.find(t => t.includes(nameOf(id)) && !/레벨|경험/.test(t) && t !== texts[0]) || fate(id)}`).join('<br>')); }
    if (marks.length) add('dark', 'news-bad', pics(marks.map(m => m.id), { flip: true }), '원한을 품은 적장', marks.length > 1 ? names(marks.map(m => m.id), 3) : marks[0].to ? `${josa(nameOf(marks[0].id), '이/가')} ${nameOf(marks[0].to)}에게` : `${josa(nameOf(marks[0].id), '이/가')} 우리에게`, marks.map(m => `<b>${nameOf(m.id)}</b> ${m.to ? `${nameOf(m.to)}에게` : '우리에게'} 원한을 품음`).join('<br>'));
    return G;
  }
  const G = gains(), note = (out.jailed || []).some(id => s.officers[id]?.state === 'captive') ? firstNote(ctx, 'fallen') : out.taken ? firstNote(ctx, door ? 'gate' : 'castle') : null, words = (LINES?.STORY?.lostBattle || []).filter(x => w.advice?.() || !/ 것\.|어야 한다/.test(x)), comfort = win === 1 && !note && words.length ? h('p.rs-word.parch', phrase(words[(s.day + ev.n) % words.length])) : null;      // 어떻게 하라는 말(…할 것, …어야 한다)은 쉬움에서만
  const next = (out.captives || []).length, goB = button(next ? (next > 1 ? `사로잡은 장수 ${cnt(next)} 만나기` : `사로잡은 ${nameOf(out.captives[0])} 만나기`) : s.phase === 'won' || s.phase === 'lost' ? '계속하기' : '지도로 돌아가기', finish, { kind: 'main', big: true, key: 'Enter', feel: 'confirm' });
  const pic = win === 0 ? (siege && !ev.attacker ? 'castlefall' : 'march') : win === 1 ? 'defeat' : 'march', points = h('div.nt.r');
  hush(); const el = stage(host, 'rs', ['result.css'], scene(pic, { gone: () => sc.dead }), h('div.rs-veil'), h('section.win.rs-win.' + (win === 0 ? 'won' : win === 1 ? 'lost' : 'draw'), { 'aria-label': `전투 결과: ${word}` }, head, h('div.rs-armies', army(0), army(1)), G.length ? h('div.rs-gain', label(win === 0 ? '이 싸움으로 얻은 것' : '이 싸움이 남긴 것'), h('div.in' + (G.length > 5 ? '.many' : ''), G.map(x => x.e))) : null, h('footer.rs-foot', h('div.nt', note || comfort), goB, points)));
  // 찍을 포인트가 남은 장수를 센다. 찍는 화면에서 돌아올 때마다 다시 맞춘다
  function tally() { points.replaceChildren(...[artsBadge(ctx, null, { onclose: tally })].filter(Boolean)); for (const { id, tag, e } of spend) { const open_ = [id].flat().some(x => growthOf(w, x).can); tag.textContent = open_ ? '찍기' : '찍음'; e.classList.toggle('done', !open_); } }
  async function arts(id) { if (over || busy) return; busy = true; hideTip(); try { await openArts(ctx, id); } finally { busy = false; if (!sc.dead) { tally(); goB.focus({ preventScroll: true }); } } }
  tally();
  function finish() { if (over || busy) return; over = true; hideTip(); el.inert = true; el.classList.add('go'); sc.later(() => params.done?.(), calm() ? 0 : 200); }
  sc.on(window, 'keydown', e => { if (over || busy || !isTop(el) || typing() || e.ctrlKey || e.altKey || e.metaKey) return; if (/Enter$/.test(e.code) && performance.now() - born < 500) { e.preventDefault(); return; } if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); feel.hit(goB, 'confirm'); finish(); } else enter(e, el, () => { feel.hit(goB, 'confirm'); finish(); }); });

  // ── 나타나는 차례: 도장, 줄어드는 막대, 그다음 얻은 것 하나씩 ──
  sfx(win === 0 ? 'crowd-cheer' : win === 1 ? 'lose' : 'gong'); if (win === 0) sfx('gong', { delay: .12 }); sc.later(() => sfx('seal'), calm() ? 0 : 330);
  sc.later(() => bars.forEach(f => f()), calm() ? 0 : 480); G.forEach((x, i) => sc.later(() => { x.e.classList.add('here'); if (calm() && i) return; feel.hit(x.e, 'got', { sound: x.sound }); }, calm() ? 0 : 1150 + i * 330));
  sc.later(() => { if (!el.contains(document.activeElement)) goB.focus({ preventScroll: true }); }, 420);
  return { el, close() { sc.end(); el.remove(); } };
}
