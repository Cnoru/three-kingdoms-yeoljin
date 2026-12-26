// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 마지막 이야기. 천하를 통일했거나 마지막 성을 잃었을 때. 큰 그림 위에 글 → 지나온 길을 적은 기록 → 처음 화면.
//   params: { won, lord, stats?(world.s.tally와 같은 모양. best:{who,skill,n}이 있으면 '가장 큰 무장기'도 적는다) }
import { h, button, flag, head, win, feel, josa, tip, comma, portraitUrl } from './kit.js';
import { screen, tale, pic, pack, once, count, castlesOf, have, skillIcon, forceName, lordName, LINES, resumable, byForce } from './menuparts.js';
import { OFFICER } from '../data/officers.js';
import { FACTIONS, START_YEAR } from '../data/world.js';
import { SKILLS } from '../data/skills.js';

const nameOf = id => OFFICER[id]?.name || id;

// ── 글 ──
const SAY = {
  liu: { won: ['돗자리를 짜던 사람이 천하를 하나로 모았다.', '복숭아밭에서 맺은 맹세를 잊지 않은 덕분이다.', '이제 창을 내려놓고 밭을 갈 때다.'], lost: ['마지막 성에도 남의 깃발이 올랐다.', '하지만 함께 싸운 이름은 사라지지 않는다.', '뜻이 있는 사람은 다시 일어선다.'] },
  cao: { won: ['어지러운 세상을 끝내겠다던 말을 지켰다.', '인재를 아끼는 사람에게 천하가 모였다.', '이제 술잔을 들고 노래할 때다.'], lost: ['북쪽 들판에서 깃발이 모두 내려졌다.', '천하를 품었던 꿈은 노래로만 남았다.', '이긴 날도 진 날도 모두 조조의 이야기다.'] },
  sun: { won: ['강동의 깃발이 장강을 건너 천하를 덮었다.', '아버지와 형이 못다 이룬 꿈이었다.', '이제 배를 묶고 집으로 돌아갈 때다.'], lost: ['장강을 메웠던 배들이 모두 흩어졌다.', '강물은 아무 일도 없었다는 듯 흘러간다.', '하지만 강동 사람들은 그 깃발을 기억한다.'] },
};
const story = (won, lord) => LINES.STORY?.[won ? 'union' : 'defeat']?.[lord] || (SAY[lord] || SAY.liu)[won ? 'won' : 'lost'];

// ── 지나온 길: 큰 소식 가운데 뜻깊은 것만 고른다 ──
// 소식의 첫 문장만. 마침표는 떼고, 따옴표 안에서는 끊지 않는다
const firstSentence = t => { const m = /^[^“”.!]*[.!](?=\s|$)/.exec(t || ''); return (m ? m[0] : t || '').trim().replace(/\.$/, ''); };
// 우리가 얻은 성인지. 소식에는 글뿐이라 글로 가린다(world/lines.js의 castleFell, tookEmpty, tookOpened, tookLeft, gaveUp): 빼앗기거나 내준 말이 없고, '이제 우리 성'이거나 남이 차지하지 않은 '얻음, 차지함'
const gained = (t, lord) => !/빼앗(겼|김)|내주|내줌/.test(t) && (/우리 성/.test(t) || (/얻|차지/.test(t) && !Object.keys(FACTIONS).some(k => k !== lord && new RegExp(FACTIONS[k].name + '군?이 [^.]*차지').test(t))));
function road(s, lord, won) {
  const own = castlesOf(lord).length, born = new Set(castlesOf(lord).map(c => c.id)), had = new Set(born), all = [];
  for (const n of s?.news || []) {
    const id = (/^(search|persuade)$/.test(n.kind) && n.who?.[1]) || n.who?.[0], big = OFFICER[id]?.famous || s.wish?.includes(id) || s.fav?.[0]?.includes(id) || s.fav?.[1]?.includes(id); let v = 0, f = null, face = id;
    if (n.kind === 'castle') { face = null; if (gained(n.text, lord)) { v = had.has(n.castle) ? 22 : had.size === born.size ? 80 : 62; had.add(n.castle); f = lord; } else { v = born.has(n.castle) ? 44 : 24; f = Object.keys(FACTIONS).find(k => k !== lord && n.text.includes(FACTIONS[k].name)) || lord; } }
    else if (n.kind === 'fall') { face = null; f = Object.keys(FACTIONS).find(k => n.text.includes(FACTIONS[k].name)); v = !f || f === lord ? 0 : 84 + Math.min(11, castlesOf(f).length); }
    else if (n.kind === 'favor') v = 72; else if (n.kind === 'recruit') v = id === 'zhugeliang' ? 92 : big ? 66 : 34; else if (n.kind === 'search') v = /보물/.test(n.text) ? 40 : id ? (big ? 60 : 38) : 0; else if (n.kind === 'persuade') v = OFFICER[id] && s.officers?.[id]?.f === lord ? (big ? 60 : 32) : 0;
    else if (n.kind === 'turned') v = 46; else if (n.kind === 'execute') v = 48; else if (n.kind === 'freed') v = 30; else if (n.kind === 'leave' && id) v = 26;
    const t = firstSentence(id === 'zhugeliang' ? n.text.split(/[.!] /).find(x => x.includes('제갈량')) || n.text : n.text).replace(/이번 싸움에는? 나서지 않(아요|음)$/, '싸움에 나서지 않음').replace(/^(\S+군이) (\S+[을를]) 버리고 달아(남|났어요)$/, (m, a, b) => f === lord ? `${a} 버린 ${b} 차지함` : m); if (v && t && t.length < 44 && !all.some(e => e.t === t)) all.push({ day: n.day, y: n.year, m: n.month, t, v, f, id: face, k: n.kind });
  }
  // 한 해에도, 한 가지 일에도 몰리지 않게 고른다. 무너뜨린 세력만 줄줄이 적히면 이야기가 되지 않는다
  const take = [], per = {}, same = {}; while (take.length < 7 && all.length) { let b = 0, bv = -1; all.forEach((e, i) => { const x = e.v - (per[e.y] || 0) * 20 - (same[e.k] || 0) * 14; if (x > bv) { bv = x; b = i; } }); if (bv < 12 && take.length > 3) break; const [e] = all.splice(b, 1); per[e.y] = (per[e.y] || 0) + 1; same[e.k] = (same[e.k] || 0) + 1; take.push(e); }
  take.sort((a, b) => a.day - b.day);
  const last = { y: s?.year ?? '', m: s?.month, f: lord, big: true, t: won ? `${josa(lordName(lord), '이/가')} 천하를 통일함` : '마지막 성을 잃음' };
  return [{ y: START_YEAR, m: 1, f: lord, big: true, t: `${josa(lordName(lord), '이/가')} 성 ${count(own, '곳')}에서 일어섬` }, ...take, last];
}

// ── 숫자 ──
// 이기고 지고 비긴 횟수를 한 마디로. 비긴 싸움까지 더해야 전체와 맞는다
function score(t) {
  const L = [[t.wins, '이기고', '이김'], [t.losses, '지고', '짐'], [t.draws, '비기고', '비김']].filter(x => x[0]); if (!L.length) return '';
  if (!t.wins) return '한 번도 이기지 못함'; if (L.length === 1) return '모두 이김'; return L.map(([n, a, z], i) => `${n}번 ${i < L.length - 1 ? a : z}`).join(' ');
}
function sums(t, s, won) {
  const r = !won && s?.year ? [['버틴 시간', span(s, '한 달이 채 안 됨'), '']] : [], add = (n, unit, name, note) => { if (n > 0) r.push([name, `${comma(n)}${unit}`, note]); }, got = (t.recruited || 0) + (t.found || 0);
  add(t.battles, '번', '전투', score(t));
  add(t.taken, '번', '성 점령', t.lost ? `빼앗긴 것은 ${t.lost}번` : '한 번도 성을 빼앗기지 않음');
  add(got, '명', '새로 얻은 장수', [t.recruited && `사로잡아 설득 ${t.recruited}명`, t.found && `찾아낸 인재 ${t.found}명`].filter(Boolean).join(', '));
  add(t.favors, '번', '돌려받은 은혜', '살려 준 적장이 잊지 않음');
  if (t.best?.skill && SKILLS[t.best.skill]) r.push(['가장 큰 무장기', SKILLS[t.best.skill].name, `${nameOf(t.best.who)}${t.best.n ? `, 한 번에 ${comma(t.best.n)}명` : ''}`, skillIcon(t.best.skill, '3rem')]);
  else if (t.executed) add(t.executed, '명', '벤 적장', '그 형제들은 아직 원한을 품고 있음'); else add(t.released, '명', '풀어 준 적장', '은혜는 언젠가 돌아옴');
  if (r.length < 4) add(t.defends, '번', '지키는 전투', ''); return r.slice(0, 5);
}
function span(s, short = '한 달도 안 걸림') { const n = (s.year - START_YEAR) * 12 + (s.month || 1) - 1, y = Math.floor(n / 12), m = n % 12; return [y && `${y}년`, m && `${m}개월`].filter(Boolean).join(' ') || short; }

export function open(host, ctx, params = {}) {
  const done = once(() => params.done?.()), S = ctx.world?.s, won = params.won != null ? !!params.won : S?.phase === 'won', lord = params.lord || S?.player || 'liu', T = { ...S?.tally, ...params.stats }, chief = FACTIONS[lord].lord;
  let step = 0; const s = screen(host, 'ending', { label: won ? '천하통일' : '마지막 이야기', back: () => (step ? done() : t.step()), key: e => { if (e.code !== 'Space' || step) return false; if (!e.repeat) t.step(); return true; } });
  const t = tale(s, { file: won ? 'events/unify' : 'events/defeat', title: won ? '천하통일' : '마지막 성이 무너지다', mark: won ? '統一' : '', when: S?.year ? `${S.year}년 ${S.month}월, ${lordName(lord)}` : '', text: story(won, lord), label: '지나온 길 보기', next: () => chronicle(), grand: won, dark: !won });
  s.el.append(t.el); ctx.sound?.music?.(won ? 'unify' : 'defeat', won ? { fade: 1.5 } : { fade: 1.5, then: 'captive' });   // 처음 화면의 곡은 부른 쪽이 다시 튼다

  // ── 기록 ──
  // 졌을 때: 돌아갈 저장이 있으면 어디서부터 다시 할 수 있는지 알려 준다. 처음 화면의 이어하기가 바로 그 저장을 연다
  const again = h('p.again'); if (!won) Promise.resolve().then(() => ctx.saves?.list?.()).then(l => resumable(ctx, l)).then(x => { if (x) again.textContent = `처음 화면에서 ‘이어하기’를 누르면 ${x.slot === 'battle' ? '마지막 전투 직전' : `${x.year}년 ${x.month}월`}부터 다시 할 수 있음`; }).catch(() => {});
  function chronicle() {
    step = 1; t.dim();
    const O = S?.officers || {}, now = Object.keys(O).filter(id => O[id].f === lord && O[id].state !== 'dead'), crew = (won && now.length ? now : [...new Set([...byForce(lord).map(o => o.id), ...now])]).filter(id => OFFICER[id]);
    const wins = id => O[id]?.wins || 0, rank = id => wins(id) * (OFFICER[id].f === lord ? 1 : .6) + (O[id]?.lv || 1) * .01, order = [...crew].sort((a, b) => (b === chief) - (a === chief) || rank(b) - rank(a)), gone = new Set((S?.news || []).filter(n => n.kind === 'turned').map(n => n.who?.[0])), best = crew.filter(id => id !== chief && !gone.has(id)).sort((a, b) => rank(b) - rank(a))[0];
    const R = road(S, lord, won), N = sums(T, S, won), loved = (S?.fav?.[0] || []).filter(id => OFFICER[id]).slice(0, 5);
    const face = id => { const e = pic(id, { w: 'var(--cw)', name: false, out: O[id]?.state === 'dead' }); return tip(e, () => h('div', h('b', nameOf(id)), h('p', O[id]?.state === 'dead' ? '이 싸움 끝에 세상을 떠남' : `레벨 ${O[id]?.lv || 1}${wins(id) ? `. 싸움에서 ${count(wins(id), '번')} 이김` : ''}`), O[id] && O[id].state !== 'dead' && O[id].f !== lord ? h('p', FACTIONS[O[id].f] ? `지금은 ${forceName(O[id].f)}에 있음` : '지금은 떠도는 중') : null)); };
    const end = button('처음 화면으로', () => done(), { kind: 'main', big: true, key: 'Enter', feel: 'confirm' }), wall = h('div.fs', order.map(face)); end.dataset.main = '';
    const left = h('div.road.parch', h('h3', '지나온 길'), S?.year ? h('p.span', `${START_YEAR}년 1월부터 ${S.year}년 ${S.month}월까지, ${span(S)}`) : null, h('ol', R.map((e, i) => h('li' + (e.big ? '.big' : ''), { style: { '--i': i } }, h('time', !e.y || i && R[i - 1].y === e.y ? null : h('b', `${e.y}년`), e.m ? h('span', `${e.m}월`) : null), h('i'), e.id && OFFICER[e.id] ? pic(e.id, { w: '2.9rem', name: false }) : e.f ? flag(e.f, { w: '2.3rem' }) : h('span'), h('p', e.t)))));
    const right = h('div.deeds', h('div.first', best ? h('div.trust', pic(best, { w: '13rem', name: false }), h('div', h('span', '가장 믿은 장수'), h('b', nameOf(best)), h('p', `레벨 ${O[best]?.lv || 1}`), h('p', wins(best) ? `싸움에서 ${count(wins(best), '번')} 이김` : '마지막까지 함께 싸움'))) : null,
        N.length ? h('dl.sums', N.map(([a, b, c, ic]) => h('div', h('dt', a), h('dd', ic || null, h('b', b), c ? h('small', c) : null)))) : h('p.muted', '아직 남길 만한 싸움이 없음')),
      loved.length ? h('section.loved', head('내가 아낀 장수'), h('div.fs', loved.map(face))) : null, order.length ? h('section.crew', head(won ? '함께한 장수' : '함께 싸운 장수', count(order.length, '명')), wall) : null, h('div.foot', won ? null : again, end));
    s.el.append(win(won ? `${lordName(lord)}의 천하통일` : `${lordName(lord)}의 기록`, { han: won ? '一統天下' : '史記', veil: false, cls: 'm-saga' + (won ? '' : '.lost') }, left, right)); if (order.length) pack(wall, order.length); s.focus(end); if (won) s.after(700, () => feel.hit(s.el.querySelector('.trust .face'), 'got', { sound: false }));
  }
  t.focus(); if (S) for (const id of Object.keys(S.officers)) if (S.officers[id].f === lord || OFFICER[id]?.f === lord) have(portraitUrl(id, 5)); // 기록에 나올 얼굴을 미리 읽어 둔다
  return { el: s.el, close: s.close };
}
