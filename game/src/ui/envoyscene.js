// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 사신이 오가는 장면 하나: 군주의 대답(envoy), 우리를 찾아온 사신(plea), 동맹의 끝(term), 어긴 약속(broke). world.advance가 내놓은 사건을 작은 창으로 보인다. 지도는 뒤에 그대로 보이고, 움직임이 끝나기를 기다리지 않는다.
//   ctx.open('envoyscene', { ev })   지도는 제 openTop으로 열어 시간을 멈춘다. 닫힐 때 { yes: true|false }(plea), { sent: [사신] }(동맹 연장을 보내고 옴), {}
// plea의 대답은 여기서 world.answerPlea로 전하고, 돌아온 말을 한 번 더 보인다. 모습은 envoyscene.css, 이름은 모두 es-로 시작한다.
import { h, button, face, flag, plaque, keycap, feel, phrase, sfx, restTip } from './kit.js';
import { screen, once, lock } from './menuparts.js';
import { mic } from './mapicons.js';
import { OFFICER } from '../data/officers.js';
import { FACTIONS, ITEMS } from '../data/world.js';
import { T } from '../world/const.js';
import { rmark, stateChip, bondBar } from './realmparts.js';

await new Promise(ok => { const href = new URL('./envoyscene.css', import.meta.url).href; if (document.querySelector(`link[href="${href}"]`)) return ok(); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = l.onerror = ok; document.head.append(l); });

const nameOf = id => OFFICER[id]?.name || '', STILL = 350;       // 방금 누르던 글쇠가 대답이 되지 않게 잠깐(천분의 일 초) 듣지 않는다
// 일마다 [도장, 빛깔, 소리]
const LOOK = ev => (ev.t === 'plea' ? ['사신', 'warm', 'news'] : ev.t === 'term' ? ['기한', 'warn', 'news'] : ev.t === 'broke' ? ['배신', 'bad', 'news-bad'] : ev.offer?.kind === 'end' ? ['통고', 'warn', 'news'] : ev.ok === false ? ['거절', 'bad', 'news-bad'] : ev.offer ? ['동맹', 'good', 'news-good'] : ['선물', 'good', 'news-good']);
// 바뀐 것 한 줄마다 알맞은 표시
const markOf = t => (/친밀도|사이가/.test(t) ? (/낮아|나빠|내려|식음/.test(t) ? mic('heart') : rmark('bond')) : /신의|믿/.test(t) ? mic('seal') : /(^|[^조])금( |\d|을|은|도)|조공/.test(t) ? mic('gold') : /끝|깨|파기|거절/.test(t) ? rmark('split') : /동맹|치지 않/.test(t) ? rmark('knot') : /전쟁|칠 수/.test(t) ? mic('swords') : h('i.dot'));
const items = l => h('ul.es-news', (l || []).filter(Boolean).map(t => h('li', markOf(t), h('span', t)))), share = v => `${Math.round(v * 100)}%`;
// 오간 것: '금 300 · 동맹 1년 제의 · 조공 10%'
function brought(ev) {
  const o = ev.offer, g = ev.gift, L = [], y = o?.years ? ` ${o.years}년` : ''; if (g?.gold) L.push(`금 ${g.gold}`); if (g?.item) L.push(ITEMS.find(x => x.id === g.item)?.name || '보물'); if (o?.gold) L.push(`금 ${o.gold}`);
  if (o?.kind === 'pact' || o?.kind === 'tribute') L.push(`동맹${y}`); if (o?.kind === 'renew') L.push(`동맹${y} 연장`); if (o?.kind === 'end') L.push('동맹 파기 통고'); if (o?.share) L.push(`조공 ${share(o.share)}`); return L;
}

export function open(host, ctx, { ev, done: over } = {}) {
  const w = ctx.world, done = once(v => over?.(v || {})), t0 = performance.now(), read = () => { try { return w.lord?.(ev.f) || null; } catch { return null; } }, lord = FACTIONS[ev.f]?.lord, two = ev.t === 'plea', small = !two && !ev.lines?.length, [seal, tone, sound] = LOOK(ev); let L = read(), answered = false, out = {};
  const s = screen(host, 'envoyscene', { over: true, label: ev.title, back: () => { if (two && !answered) return feel.deny(box.querySelector('.es-two'), '대답을 정해야 함'); done(out); }, key: e => { if (!two || answered) return; if (e.code === 'Escape') { if (!e.repeat) s.back(); return true; } if (!/^(Digit|Numpad)[12]$/.test(e.code)) return; if (!e.repeat && performance.now() - t0 > STILL) { const b = box.querySelectorAll('.es-ans')[+e.code.slice(-1) - 1]; if (b?.dataset.why) feel.deny(b, b.dataset.why); else b?.click(); } return true; } });
  const box = h('section.win.es-box.t-' + tone + (small ? '.small' : ''), { role: 'dialog', 'aria-modal': 'true', 'aria-label': ev.title }); s.el.classList.add('es'); s.el.append(box); restTip();
  // 왼쪽에 말하는 사람, 오른쪽에 그 말. 우리 사신이나 우리 장수의 말은 아래에 작은 얼굴로
  const who = () => (two ? ev.who : null) || ev.lines?.[0]?.who || lord;
  function person(id) { const own = id !== lord, F = own && !two && w.s.officers[id]?.f === w.s.player ? w.s.player : ev.f; return h('div.es-who', { style: { '--fc': FACTIONS[F]?.color } }, face(id, { w: small ? '10.4rem' : '14rem', f: F, name: false }), h('div.nm', flag(F, { w: '1.7rem' }), h('b', nameOf(id)), own && F === ev.f ? h('small', `${nameOf(lord)}의 사신`) : null), L ? h('div.st', stateChip(L), bondBar(L.bond)) : null); }
  function talk(lines, text, big) {
    const own = (lines || []).filter(x => x.who === big), rest = (lines || []).filter(x => x.who !== big);
    return h('div.es-talk.parch', own.length ? h('div.main', own.map(x => h('p', phrase(`“${x.text}”`)))) : null, text ? h('p.txt' + (own.length ? '' : '.lone'), phrase(text)) : null, rest.map(x => h('div.also', face(x.who, { w: '2.9rem', name: false, f: w.s.officers[x.who]?.f || ev.f }), h('p', h('b', nameOf(x.who)), phrase(`“${x.text}”`)))));
  }
  const fill = (id, lines, text, ...rest) => box.replaceChildren(plaque(ev.title), person(id), h('span.es-seal', { 'aria-hidden': 'true' }, seal), h('div.es-say', talk(lines, text, id), ...rest.filter(Boolean)));
  const ok = (label, fn, kind = 'main') => { const b = button(label, fn, { kind, key: kind === 'main' ? 'Enter' : 'Escape', feel: kind === 'main' ? 'confirm' : 'cancel' }); if (kind === 'main') b.dataset.main = ''; return b; };

  if (two) {
    // 사신이 기다리는 사이에 다른 동맹을 맺어 자리가 없으면 받아들일 수 없다
    const full = ev.offer?.kind !== 'renew' && (w.lords?.() || []).filter(l => !l.us && l.state.k === 'pact').length >= T.PACTS ? '우리 동맹이 이미 둘이라 더 맺을 수 없음' : null;
    const L2 = brought(ev), ans = (yes, t, list, why) => lock(h('button.es-ans.' + (yes ? 'yes' : 'no'), { type: 'button', 'data-feel': 'confirm', onclick: () => answer(yes) }, h('b', t, keycap(yes ? 'Digit1' : 'Digit2')), items(why ? [why] : list)), why);
    fill(who(), ev.lines, ev.text, L2.length ? h('p.es-brought', h('span', '가져온 말'), L2.map(t => h('b', t))) : null, h('div.es-two', { 'data-nav': '' }, ans(true, ev.offer?.kind === 'renew' ? '연장하기' : '받아들이기', ev.yes, full), ans(false, '돌려보내기', ev.no)), h('div.row', button(`${nameOf(lord)} 살펴보기`, () => ctx.open('lords', { f: ev.f, look: true }), { kind: 'ghost', slim: true, feel: 'open' })));
  } else if (ev.t === 'term' && ev.left === 'three' && ev.renew?.ok) {
    fill(who(), ev.lines, ev.text, ev.news?.length ? items(ev.news) : null, h('div.row', ok('나중에', () => done(out), 'ghost'), ok('동맹 연장하기', async () => { const r = await ctx.open('lords', { f: ev.f, go: 'renew' }); done(r || out); })));
  } else {
    const L2 = ev.t === 'envoy' ? brought(ev) : [];
    fill(who(), ev.lines, ev.text, L2.length ? h('p.es-brought', h('span', '우리가 보낸 것'), L2.map(t => h('b', t))) : null, ev.news?.length ? items(ev.news) : null, ev.renew && !ev.renew.ok && ev.renew.why && ev.left === 'three' ? h('p.es-why', `연장할 수 없음. ${ev.renew.why}`) : null, h('div.row', ok('확인', () => done(out))));
  }
  function answer(yes) {
    if (answered || performance.now() - t0 < STILL) return; answered = true; out = { yes }; const r = w.answerPlea(yes) || {}, made = yes && r.ok !== false; L = read(); sfx(made ? 'seal' : 'ui-close'); box.className = `win es-box t-${made ? 'good' : 'plain'}`;
    fill(r.lines?.[0]?.who || ev.who || lord, r.lines, r.text, r.news?.length ? items(r.news) : null, h('div.row', ok('확인', () => done(out)))); box.querySelector('.es-seal').textContent = made ? '맺음' : '거절'; feel.turn(box.querySelector('.es-say'), 1); s.focus(box.querySelector('[data-main]'));
  }
  sfx(sound); s.focus(box.querySelector('[data-main]')); return { el: s.el, close: s.close };
}
