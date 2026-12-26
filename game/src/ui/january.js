// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 새해 첫 달의 회의. 장수마다 하고 싶은 일을 카드에 적어 들고 온다. 붉은 단추를 누르면 카드에 도장이 찍히고, 그 장수는 한 해 동안 그 일을 한다.
// 다른 일을 맡기려면 카드의 작은 그림을 누르거나, 카드를 누르고 위의 일을 누르거나(숫자 1~6), 카드를 끌어다 일에 놓는다. done(): 결과까지 다 본 뒤
import { h, hj, han, button, win, bar, josa, comma, keycap, hideTip, phrase, hush, feel, toast as kitToast } from './kit.js';
import { glyph, ico, cityPic, svg } from './worldink.js';
import { mic } from './mapicons.js';
import { ico as pict } from './menuparts.js';
import { openArts, artsBadge, artPic, growthOf, artTip, veil } from './arts.js';
import { booksBadge, cover, unroll, bookName, bookTitle, wordOf, foundWord } from './bookparts.js';
import { BOOK, SCROLL } from '../data/books.js';
import { eul } from '../world/text.js';
import { ULT, pointsAt } from '../data/growth.js';
import { foesNear } from '../world/map.js';
import { popBar, policyChooser, policyName, policyHow, policyMark } from './realmparts.js';
import { css, shell, scope, isTop, typing, arrows, enter, calm, scene, man, figure, nameOf, men, gold, about, cnt, names, dateOf, label, firstNote, sayOf, below, flagOf, menuBar, dragger, LINES, OFFICER, FACTIONS, CASTLE, SKILLS } from './worldparts.js';
import * as R from './worldread.js';
import { kitName, kitSay } from '../data/kits.js';

// 새해를 알리는 매화 두 송이
const BLOOM = () => { const f = (x, y, r, t) => `<g transform="translate(${x} ${y}) rotate(${t}) scale(${r})">${[0, 72, 144, 216, 288].map(a => `<path transform="rotate(${a})" d="M0-1.500C-4-4-5-9 0-12 5-9 4-4 0-1.500Z" fill="#f2b3ad" stroke="#4a1c1c" stroke-width="1.100"/><path transform="rotate(${a})" d="M0-4C-1.800-6-1.800-9 0-10.500 1.800-9 1.800-6 0-4Z" fill="#fff0ea" opacity=".8"/>`).join('')}${[20, 92, 164, 236, 308].map(a => `<path transform="rotate(${a})" d="M0-1V-5.500" stroke="#b03a2c" stroke-width=".8"/><circle transform="rotate(${a})" cy="-6" r="1" fill="#f3cf6a"/>`).join('')}<circle r="1.900" fill="#d9503c"/></g>`; return svg(`<path d="M2 34C10 30 16 25 21 19S33 9 45 6M22 18C27 21 33 23 41 23" fill="none" stroke="#2b160e" stroke-width="3.400" stroke-linecap="round"/><path d="M2 34C10 30 16 25 21 19S33 9 45 6M22 18C27 21 33 23 41 23" fill="none" stroke="#8a5a3c" stroke-width="1.500" stroke-linecap="round"/>${f(18, 17, 1, -14)}${f(37, 23, .72, 30)}<circle cx="41" cy="7.500" r="2.800" fill="#e88f88" stroke="#4a1c1c"/>`, '0 0 48 38', 'bloom'); };
const ST = { str: '무력', lead: '통솔', int: '지력', pol: '정치' }, FIT = v => v >= 85 ? ['아주 잘함', 3] : v >= 70 ? ['잘함', 2] : v >= 50 ? ['보통', 1] : ['서투름', 0];
// 일마다 띠의 색과 카드에 적는 이름
const WORK = { farm: ['#2f6f5e', '논밭 일구기'], recruit: ['#a5342a', '병사 모으기'], train: ['#8f4a1c', '무예 닦기'], search: ['#8f6a16', '사람 찾기'], wall: ['#35608f', '성벽 고치기'], persuade: ['#5c4a78', '마음 돌리기'] };
// 장수들이 카드에 적어 온 말. 장수는 다나까로, 군주(lord)는 하게체로 말한다. 성격(lines.js의 TEMPER)마다 둘씩. N은 설득할 장수의 이름
const SAY = {
  farm: { mild: ['겨울에 둑을 고쳐 두면 봄에 물 걱정이 없습니다.', '굶는 집이 없도록 곳간부터 살피겠습니다.'], firm: ['논밭을 버려두면 성도 오래 못 갑니다. 제가 맡겠습니다.', '곡식 한 톨까지 세어 장부에 적겠습니다.'], hot: ['괭이질도 힘으로 하면 됩니다! 밭은 제게 맡기십시오!', '가만있느니 땅이라도 갈겠습니다! 소보다 낫습니다!'], calm: ['물길 하나만 돌리면 마른 논이 모두 살아납니다.', '올해 심으면 내년이 편합니다. 서두르지 않겠습니다.'], wily: ['빈 땅을 나눠 주면 사람은 절로 모입니다.', '곡식값이 싼 곳과 비싼 곳을 모두 알아 두었습니다.'], bright: ['새로 만든 물레방아를 돌려 보고 싶습니다!', '들에 나가면 기운이 납니다. 제가 다녀오겠습니다!'], lord: ['나도 논에 나가겠네. 흙을 알아야 백성을 알지 않겠나.', '올해 농사는 내가 직접 둘러보겠네.'] },
  recruit: { mild: ['억지로 끌고 오지 않겠습니다. 뜻있는 이들만 모으겠습니다.', '젊은이들의 집안 사정부터 묻고 뽑겠습니다.'], firm: ['빈자리를 채워야 합니다. 쓸 만한 이들로 뽑겠습니다.', '깃발 아래 줄부터 세우겠습니다. 맡겨 주십시오.'], hot: ['제 이름만 걸어 두십시오! 장사들이 몰려올 겁니다!', '팔씨름으로 뽑겠습니다! 저를 버티면 합격입니다!'], calm: ['금이 있을 때 모아 두어야 급할 때 씁니다.', '몇 명이 모자란지 벌써 세어 두었습니다.'], wily: ['이웃 고을의 떠돌이들이 일자리를 찾고 있습니다.', '밥을 든든히 준다고 소문내면 그만입니다.'], bright: ['북 치고 깃발 흔들며 마을을 돌아보겠습니다!', '저를 보고 따라올 사람도 많을 겁니다!'], lord: ['내가 직접 젊은이들의 손을 잡고 청해 보겠네.', '함께할 사람을 내 눈으로 보고 뽑겠네.'] },
  train: { mild: ['무리하지 않게, 그러나 게을리하지 않게 가르치겠습니다.', '젊은 장수들과 함께 땀을 흘리겠습니다.'], firm: ['기본이 흔들리면 싸움에서 집니다. 처음부터 다시 하겠습니다.', '하루도 거르지 않겠습니다. 저부터 무기를 들겠습니다.'], hot: ['몸이 근질근질합니다! 실컷 뛰게 해 주십시오!', '저와 겨뤄 볼 사람, 누구든 나오라고 하십시오!'], calm: ['약한 곳을 알아야 강해집니다. 거기부터 닦겠습니다.', '싸움이 없는 달이야말로 칼을 갈 때입니다.'], wily: ['적의 수를 흉내 내 보게 하면 빨리 늡니다.', '지는 연습도 해 두어야 덜 당합니다.'], bright: ['새 재주를 익히고 있습니다. 조금만 더 하면 됩니다!', '활쏘기 내기를 하면 다들 열심히 할 겁니다!'], lord: ['나부터 칼을 다시 잡겠네. 함께 땀을 흘리세.', '윗사람이 게으르면 아무도 따르지 않는 법일세.'] },
  search: { mild: ['시골에 묻힌 이들을 예를 갖추어 찾아보겠습니다.', '마을 어른들께 여쭈면 길이 보일 겁니다.'], firm: ['소문이 난 곳부터 하나씩 찾아가 보겠습니다.', '허탕을 치더라도 빈손으로 오지는 않겠습니다.'], hot: ['산이고 골짜기고 다 뒤져 보겠습니다!', '발로 뛰는 일이라면 자신 있습니다!'], calm: ['뛰어난 사람은 조용한 곳에 숨어 있는 법입니다.', '별일 없어 보이는 곳일수록 살펴볼 만합니다.'], wily: ['술집에 반나절만 앉아 있으면 다 들립니다.', '입이 가벼운 장사꾼 몇을 알아 두었습니다.'], bright: ['모르는 길을 걷는 건 언제나 즐겁습니다!', '좋은 분을 만날 것 같은 예감이 듭니다!'], lord: ['뛰어난 사람이 있다면 몇 번이라도 찾아가겠네.', '인재를 얻는 일을 남에게만 맡길 수는 없네.'] },
  wall: { mild: ['돌 하나가 사람 하나를 살립니다. 꼼꼼히 쌓겠습니다.', '백성들이 마음 놓고 자도록 성벽을 살피겠습니다.'], firm: ['금 간 곳을 모두 찾아 두었습니다. 메우기만 하면 됩니다.', '적이 넘볼 생각도 못 하게 높이겠습니다.'], hot: ['돌 나르는 일쯤이야! 제가 두 사람 몫을 하겠습니다!', '두드려서 무너지면 다시 쌓겠습니다! 끄떡없게 하겠습니다!'], calm: ['성문 옆이 얇습니다. 거기부터 손보겠습니다.', '막을 준비를 해 두면 쳐들어올 마음도 줄어듭니다.'], wily: ['제가 적이라면 북쪽 모퉁이를 노립니다. 거기를 막겠습니다.', '화살 구멍의 자리를 바꾸면 적이 깜짝 놀랄 겁니다.'], bright: ['벽돌을 엇갈려 쌓으면 훨씬 튼튼합니다. 해 보겠습니다!', '높은 곳에 올라가 일하면 속이 다 시원합니다!'], lord: ['성벽은 내가 둘러보겠네. 돌 하나도 허투루 놓지 마세.', '백성이 기댈 벽일세. 내 손으로도 쌓겠네.'] },
  persuade: { mild: ['적이기 전에 사람입니다. N의 이야기를 들어 보겠습니다.', '따뜻한 밥 한 끼를 나누면 마음을 열 겁니다.'], firm: ['N에게는 솔직한 말이 통할 겁니다.', '뜻을 꺾지 않고 함께 갈 길을 찾아보겠습니다.'], hot: ['N하고는 술 한잔이면 됩니다! 맡겨 주십시오!', '답답한 건 저나 그 사람이나 같을 겁니다! 가 보겠습니다!'], calm: ['서두르면 입을 닫습니다. 천천히 듣겠습니다.', 'N에게 무엇을 바라는지부터 묻겠습니다.'], wily: ['사람은 이치보다 체면으로 움직입니다. 방법이 있습니다.', 'N의 고향 이야기를 꺼내 볼 생각입니다.'], bright: ['제가 가면 문을 열어 줄지도 모릅니다!', '재미있는 이야기를 잔뜩 준비했습니다!'], lord: ['내가 직접 만나 보겠네. 마음은 마음으로 여는 법일세.', 'N 같은 사람을 옥에 두는 것은 아까운 일일세.'] },
};
// 기쁜 일을 알리는 큰 그림은 처음 보이는 순간 그래픽카드가 빛줄기와 깃발을 그리는 방식을 준비하느라 0.2초쯤 멈칫한다. 불러오기 화면이 덮고 있는 동안 main.js가 한 번 그려 본다
export async function rehearse(box) { try { await (await import('./arts.js')).rehearse(); } catch (e) { console.warn(e); } await css(); box.append(h('div.screen.wd.w-jan.in', h('div.j-stage', h('div.j-joy', { style: { '--fc': FACTIONS.liu.color } }, h('i.beam'), h('div.cloth', h('i', hj('劉'))), h('div.fr', figure('guanyu', { f: 'liu' })), h('i.mark', hj('得')), h('div.tx', h('span.lab', '가'), h('h1', '가'), h('p.word.parch', '가')))))); }
// 글 속의 수를 굵게. 얻는 것은 푸르게, 드는 것은 붉게
const rich = t => String(t || '').split(/(?<=[.!?])\s+/).flatMap((s, i) => { const c = /냥(이|을)? ?(들어요|듦|써요|씀|소모|필요|사용)|비용|선물|줄어/.test(s) ? 'down' : 'up', e = h('span.sn', s.split(/(\d[\d,]*(?:만|천|백)?(?: \d+(?:천|백))*(?: ?(?:냥|명|점|%|칸))?)/).map((x, k) => (k % 2 ? h('b.' + c, x) : x))); return i ? [' ', e] : [e]; });

export function open(host, ctx, params = {}) {
  const sc = scope(), w = ctx.world, toast = ctx.toast || kitToast, me = w.s.player, F = FACTIONS[me], year = dateOf(w.s.day).y;
  const polOf = c => w.policyOf?.(c) || null, mine = R.myCastles(w).sort((a, b) => !!polOf(a) - !!polOf(b)), ALL = {}, byHand = () => mine.filter(c => !polOf(c)), self = () => mine.filter(polOf); let unfold = false, at = mine[0], J = null, held = null, hov = null, stage = 'plan', over = false, busy = false, skip = null, hurry = null;
  const finishScreen = () => { if (over) return; over = true; params.done?.(); };

  // ── 뼈대 ──
  const list_ = { later: (f, t) => sc.later(f, t) }, res = h('div.j-res'), tell = h('div.j-tell.parch'), tags = h('div.j-tags'), rows = h('div.j-rows.scroll', { role: 'tablist', 'aria-label': '우리 성' }), facts = h('div.j-facts'), works = h('div.j-works'), cards = h('div.j-cards.scroll'), foot = h('footer.j-foot'), stageEl = h('div.j-stage');
  const sum = h('p'), acts = h('div.acts'), many = mine.length > 1, pts = h('div.j-pts');
  const plan = h('div.j-plan', h('header.j-head', flagOf(me), h('div', h('h1', h('span.gilt', `${year}년 1월`), BLOOM()), h('p', `${nameOf(F.lord)}의 새해 회의`, han('新年'))), res), tell, tags,
    h('aside.j-side', h('div.w-label', h('i'), h('span.j-cnt', many ? `우리 성 ${mine.length}곳` : '우리 성'), h('u'), many ? h('span.r', button('', () => step(-1), { slim: true, feel: 'tab', tip: '앞의 성 (Page Up)' }), button('', () => step(1), { slim: true, feel: 'tab', tip: '다음 성 (Page Down)' })) : null), rows, facts),
    h('section.j-frame', works, cards), foot);
  if (many) plan.querySelectorAll('.j-side .w-label .btn').forEach((b, i) => { b.append(glyph(i ? 'right' : 'left')); b.setAttribute('aria-label', i ? '다음 성' : '앞의 성'); });
  foot.append(menuBar(ctx, openTop, ['book', 'save', 'settings', 'help', 'exit']), pts, sum, acts);
  const el = shell(host, 'w-jan', scene('january', { gone: () => sc.dead }), h('div.j-shade'), plan, stageEl);
  async function openTop(name, p) { if (busy) return; busy = true; hideTip(); try { await ctx.open?.(name, p); } finally { busy = false; if (!sc.dead && stage === 'plan') { for (const c of mine) ALL[c] = R.jobsAt(w, c); J = ALL[at]; render(); } } }
  // 무장기 포인트: 아래의 단추는 포인트가 남은 첫 장수를, 얼굴의 구슬은 그 장수를 연다. 다녀오면 표시만 새로 붙인다
  const spend = async id => { if (busy) return null; busy = true; hideTip(); try { return await openArts(ctx, id); } finally { busy = false; marks(); } };
  function marks() { if (sc.dead) return; pts.replaceChildren(...[artsBadge(ctx, null, { onclose: marks }), booksBadge({ world: w, open: openTop }, { onclose: marks })].filter(Boolean)); for (const c of C.values()) c.mark(); }

  const O = id => J.officers.find(x => x.id === id), job = id => J.list.find(x => x.id === id), waiting = (j = J) => j.officers.filter(o => !o.job), C = new Map();

  // ── 여섯 가지 일. 여기에 놓거나, 장수를 고른 뒤 누르면 그 일을 맡는다 ──
  const tiles = {}; R.JOBS.forEach((j, i) => {
    const line = h('span.tx'), sug = h('i.sg', '추천'), caps = j.id === 'persuade' ? h('div.caps') : null;
    const hd = h('button.hd', { type: 'button', 'data-feel': 'confirm', 'data-maybe': true, tip: () => held ? null : tileTip(j), onclick: () => { if (!job(j.id).open) return; if (held) put(held, j.id, null, hd); else feel.deny(hd, '맡길 장수를 먼저 골라야 함'); } }, ico('job-' + j.id, '3.1rem'), h('span.nm', h('b', j.name), keycap('Digit' + (i + 1)), sug), line);
    tiles[j.id] = { el: h('section.j-work', { 'data-job': j.id, style: { '--jc': WORK[j.id][0] } }, hd, caps), hd, line, sug, caps, j }; works.append(tiles[j.id].el);
  });
  const doing = id => J.officers.filter(o => o.job === id), brief = (id, t) => id === 'train' && !/\d/.test(t) ? '경험 쌓기' : R.estShort(id, t);
  function tileTip(j) { const x = job(j.id), who = doing(j.id); return `<b>${j.name}</b> ${j.desc}<br>${josa(j.statName, '이/가')} 중요함${!x.open ? `<br>${x.why || '지금은 맡길 수 없음'}` : who.length ? `<br>${josa(names(who.map(o => o.id), 4), '이/가')} 맡음. ${R.estSum(w, at, j.id, who)}` : j.id === 'search' && told(J).length ? told(J).map(t => `<br>${t}`).join('') : '<br>맡은 장수 없음'}`; }
  // 이 성에 들려온 소문: 숨은 사람과 보물, 그리고 책
  const told = j => [j.rumorText, j.lore].filter(Boolean);
  // 가리키거나 고른 장수가 그 일을 하면 어떻게 되는지 칸마다 보여 준다. 아무도 고르지 않았으면 맡은 사람과 함께 내는 결과
  function peek() {
    const o = (hov || held) && O(hov || held);
    for (const x of J.list) {
      const t = tiles[x.id], who = doing(x.id); t.el.classList.toggle('off', !x.open && !who.length); t.hd.setAttribute('aria-disabled', !x.open); t.hd.dataset.why = x.open ? '' : x.why || '지금은 맡길 수 없음'; t.el.classList.toggle('sel', !!held && x.open); t.el.classList.toggle('has', who.length > 0); t.sug.classList.toggle('show', !!o && o.suggest === x.id && x.open && !!w.advice?.());
      if (o && x.open) { const v = o.stats[x.stat]; t.el.dataset.fit = FIT(v)[1]; t.line.replaceChildren(...(x.id === 'persuade' ? [h('b', `${ST[x.stat]} ${v}`)] : [`${ST[x.stat]} ${v}`, h('b', brief(x.id, o.est[x.id]))])); }
      else { delete t.el.dataset.fit; t.line.replaceChildren(...(who.length ? [cnt(who.length), x.id === 'persuade' ? '' : h('b', brief(x.id, R.estSum(w, at, x.id, who)))] : [x.open ? (x.id === 'persuade' ? `${cnt(J.captives.length)} 갇힘` : x.id === 'search' && (J.rumor || J.lore) ? '소문 있음' : `${josa(x.statName, '이/가')} 중요함`) : x.id === 'persuade' ? '갇힌 장수 없음' : '맡길 수 없음'])); }
    }
  }
  function captives() { const t = tiles.persuade; t.caps.replaceChildren(...J.captives.map(x => { const o = J.officers.find(q => q.job === 'persuade' && q.target === x), f = R.feel(w, x); return h('button' + (o ? '.got' : ''), { type: 'button', 'data-cap': x, 'data-feel': 'confirm', 'data-maybe': true, 'aria-label': `${nameOf(x)} 설득`, tip: () => `${R.personTip(w, x)}<br>${f.text}<br>${o ? `${josa(nameOf(o.id), '이/가')} 설득하러 감` : '설득하러 갈 장수를 여기에 놓기'}`, onclick: e => { if (held) put(held, 'persuade', x, e.currentTarget); else feel.deny(e.currentTarget, '설득하러 갈 장수를 먼저 골라야 함'); } }, man(x, { w: '2.6rem', name: false, f: w.s.officers[x].f })); })); t.el.classList.toggle('jail', J.captives.length > 0); t.el.style.setProperty('--n', Math.min(3, J.captives.length)); }

  // ── 장수의 카드 ──
  const said = new Map(), quote = (id, jb, target) => {
    const k = `${at}|${id}|${jb}`; let t = said.get(k); if (!t) { const T = SAY[jb], m = id === F.lord ? 'lord' : LINES?.TEMPER?.[id] || 'firm', used = new Set([...said].filter(([q]) => q.split('|')[1] !== id).map(x => x[1])), s = [...id].reduce((a, c) => a + c.charCodeAt(0), year), own = T[m] || T.firm, all = [own[s % 2], own[(s + 1) % 2], ...(m === 'lord' ? [] : ['firm', 'calm', 'mild'].flatMap(q => T[q]))]; t = all.find(x => !used.has(x)) || all[0]; said.set(k, t); }
    return t.replace(/N/g, target ? nameOf(target) : '그 사람');
  };
  function make(o, i) {
    const id = o.id, rib = h('span.rib'), sub = h('small'), say = h('p.say'), deed = h('div.deed'), est = h('p.est'), fit = h('div.fit'), go_ = h('div.go'), seal_ = h('i.ok', { 'aria-hidden': 'true' }, hj('可'));
    const ics = R.JOBS.map(j => h('button.ji', { type: 'button', 'data-j': j.id, 'data-mark': 'none', 'aria-label': j.name, onclick: e => { e.stopPropagation(); const x = O(id); if (job(j.id).open || x.job === j.id) put(id, x.job === j.id ? null : j.id, null, e.currentTarget); }, onpointerenter: () => show(j.id, true), onpointerleave: () => show(null), onfocus: e => { if (e.currentTarget.matches(':focus-visible')) show(j.id, true); }, onblur: () => show(null) }, ico('job-' + j.id, '100%')));
    const away = R.leaving(w, id) ? h('button.sad', { type: 'button', 'data-feel': 'open', tip: `<b>${nameOf(id)}</b>의 마음이 떠나는 중. 장수첩에서 보물을 내리면 붙잡을 수 있음`, onclick: e => { e.stopPropagation(); openTop('book', { id }); } }, glyph('heart'), h('span', '마음이 떠남')) : null, pt = h('button.j-pt', { type: 'button', 'data-feel': 'open', 'data-mark': 'none', tip: () => `<b>${nameOf(id)}</b> 찍을 무장기 포인트 ${growthOf(w, id).points}개`, onclick: e => { e.stopPropagation(); spend(id); } });
    const card = h('article.j-card.pick.parch', { role: 'button', tabindex: 0, 'data-o': id, 'aria-pressed': 'false', 'aria-label': nameOf(id), style: { '--i': i }, onclick: () => hold(id), onpointerenter: () => { hov = id; peek(); }, onpointerleave: () => { if (hov === id) { hov = null; peek(); } }, onfocus: e => { if (e.target === card && card.matches(':focus-visible')) { hov = id; peek(); } }, onblur: () => { if (hov === id) { hov = null; peek(); } } },
      h('i.bg'), h('div.j-pic', man(id, { w: 'var(--pw)', f: me, name: false, seals: R.seals(w, id, J.officers.length > 7), vigor: R.vigorOf(w, id), tip: () => R.personTip(w, id) }), rib, away, seal_, pt), h('div.plate', h('b', nameOf(id)), sub), say, deed, est, fit, h('div.js', ics), go_);
    // 카드에 적힌 일을 바꿔 보여 준다. pv는 가리키기만 한 것
    function show(jb, pv) {
      const x = O(id); if (!x) return; const k = jb || x.job || x.suggest, J_ = job(k), tg = k === 'persuade' ? (x.job === k ? x.target : x.suggest === k ? x.suggestTarget : null) || J.captives.find(c => !J.officers.some(q => q.target === c)) || J.captives[0] : null, v = x.stats[J_.stat], f = FIT(v), value = k === 'persuade' ? (tg ? `${nameOf(tg)} 설득` : '설득') : brief(k, x.est[k]);
      card.style.setProperty('--jc', WORK[k][0]); card.classList.toggle('pv', !!pv && k !== (x.job || x.suggest)); rib.textContent = J_.name; sub.textContent = `레벨 ${w.s.officers[id].lv}`; say.textContent = J_.open || x.job === k ? `“${quote(id, k, tg)}”` : J_.why || '지금은 맡을 수 없음';
      deed.replaceChildren(tg ? h('span.tg', { tip: () => R.personTip(w, tg) }, man(tg, { w: '2.6rem', name: false, f: w.s.officers[tg].f })) : ico('job-' + k, '3rem'), h('div', h('b', value === '책 찾기' ? '소문 따라가기' : WORK[k][1], k === x.suggest && w.advice?.() ? h('em', '추천') : null), h('strong', value))); est.replaceChildren(...rich(tg ? J.captives.reduce((t, c) => t.replace(nameOf(c), nameOf(tg)), x.est[k]) : x.est[k])); fit.dataset.fit = f[1]; fit.replaceChildren(h('span', ST[J_.stat]), h('b', String(v)), bar(v / 105, null, { h: '.5rem' }), h('em', f[0]));
    }
    function update() {
      const x = O(id), k = x.job; card.classList.toggle('done', !!k); card.classList.toggle('on', held === id); card.setAttribute('aria-pressed', held === id);
      for (const b of ics) { const j = b.dataset.j, op = job(j).open; b.classList.toggle('on', k === j); b.setAttribute('aria-pressed', k === j); b.classList.toggle('sg', x.suggest === j && !!w.advice?.()); b.setAttribute('aria-disabled', !op && k !== j); b.dataset.why = op ? '' : job(j).why || '지금은 맡길 수 없음'; b.dataset.feel = k === j ? 'unpick' : 'confirm'; b._tip = null; }
      if (go_.dataset.k !== (k || '-')) { go_.dataset.k = k || '-'; go_.replaceChildren(k ? button('거두기', e => { e.stopPropagation(); put(id, null); }, { slim: true, kind: 'ghost', feel: 'unpick' }) : h('button.yes', { type: 'button', 'data-feel': 'confirm', onclick: e => { e.stopPropagation(); const y = O(id); put(id, y.suggest, y.suggestTarget, e.currentTarget); } }, '맡기기')); } show(null);
    }
    const mark = () => { const m = artsBadge(ctx, id); pt.hidden = !m; pt.replaceChildren(...(m ? [m.textContent] : [])); pt.setAttribute('aria-label', `${nameOf(id)} 찍을 무장기 포인트 ${pt.textContent}개`); };
    const c = { id, el: card, update, show, mark, seal: seal_ }; mark(); C.set(id, c); return c;
  }
  // 도장이 쾅 찍히고 카드가 눌린다
  function stamp(c, delay = 0, loud = true) { c.el.classList.remove('hit'); void c.el.offsetWidth; c.el.style.setProperty('--sd', delay + 'ms'); c.el.classList.add('hit'); if (loud) sc.later(() => feel.say('seal'), delay + (calm() ? 0 : 110)); }

  // ── 왼쪽: 성 목록과 고른 성의 형편 ──
  const DG = {}, danger = c => (DG[c] ??= (() => { try { return w.castle(c).danger || 0; } catch (e) { console.warn(e); return 0; } })()), R_ = {};
  // 지침이 있는 성들의 한 줄: 몇 곳인지, 저희끼리 무슨 일을 하는지. 누르면 펼친다
  function fold() {
    const S = self(), n = {}; for (const c of S) for (const o of ALL[c].officers) if (o.job) n[o.job] = (n[o.job] || 0) + 1; const jobs = R.JOBS.filter(j => n[j.id]);
    return h('button.j-fold' + (unfold ? '.open' : ''), { type: 'button', 'data-feel': 'toggle', 'aria-expanded': String(unfold), tip: `<b>스스로 정하는 성</b> 지침대로 일을 나누어 맡음${S.slice(0, 8).map(c => `<br>${CASTLE[c].name}: ${policyName(polOf(c))}`).join('')}${S.length > 8 ? `<br>그 밖에 ${S.length - 8}곳` : ''}`, onclick: () => { unfold = !unfold; showRows(unfold); rows.querySelector('.j-fold')?.focus({ preventScroll: true }); } },
      h('b', '스스로 정하는 성'), h('em', `${S.length}곳`), h('i.cv', { 'aria-hidden': 'true' }), h('span.js', jobs.length ? jobs.map(j => h('span', glyph('job-' + j.id), String(n[j.id]))) : '일을 맡을 장수 없음'));
  }
  // 접은 줄은 목록 아래에 늘 붙어 있다(realmparts.css). 막 펼쳤으면 스스로 정하는 성들이 보이는 데까지 올린다
  function showRows(open) {
    const S = self(), H = byHand().map(row), f = S.length ? fold() : null, was = rows.scrollTop; rows.replaceChildren(...H, ...(f ? [f, ...S.filter(c => unfold || c === at).map(row)] : [])); rows.style.setProperty('--fh', (f?.offsetHeight || 0) + 'px'); if (many) below(list_, rows);
    rows.scrollTop = open === true && H.length ? H.at(-1).offsetTop - rows.offsetTop : was;
  }
  // 정할 성이 몇 곳 남았는지
  function tally() { const e = plan.querySelector('.j-cnt'), k = mine.filter(c => waiting(ALL[c]).length).length; if (!e || !many) return; e.replaceChildren(...(k ? ['정할 성 ', h('b', String(k)), '곳'] : ['모두 정함'])); }
  // 지침이 바뀐 뒤: 성마다 맡은 일을 다시 읽고, 누르던 자리에 초점을 돌려준다
  function ruled(again) { for (const c of mine) ALL[c] = R.jobsAt(w, c); J = ALL[at]; held = hov = null; render(); (again === true ? main : facts.querySelector('.rp-pol.on'))?.focus({ preventScroll: true }); if (R_[at]) feel.hit(R_[at], 'tab', { sound: false }); }
  function row(c) {
    const l = ALL[c], n = l.officers.length, k = waiting(l).length, d = danger(c), hot = d && d.level >= 2, pol = polOf(c);
    const e = h('button.j-row' + (c === at ? '.on' : '') + (pol ? '.self' : '') + (hot ? `.g${d.level}` : ''), { type: 'button', role: 'tab', 'data-c': c, 'aria-selected': String(c === at), tip: `<b>${CASTLE[c].name}</b> ${!n ? '일을 맡길 장수 없음' : k ? `${cnt(k)}이 일을 기다림` : '모두 일을 맡음'}${pol ? `<br>지침 ${policyName(pol)}. ${policyHow(pol)}` : ''}${told(l).map(t => `<br>${t}`).join('')}${l.captives.length ? `<br>${josa(names(l.captives), '이/가')} 옥에 갇혀 있음` : ''}`, onclick: () => go(c) },
      h('b', CASTLE[c].name), h('span.mk', l.rumor === 'man' || l.rumor === 'item' ? mic('lamp') : null, l.lore ? mic('scroll') : null, l.captives.length ? mic('cage') : null), h('span.n', mic('men'), comma(l.troops)), !n ? h('span.k.no', '장수 없음') : k ? h('span.k', String(k)) : pol ? h('span.k.pol', policyMark(pol)) : h('span.k.ok', glyph('check')), hot ? h('small', d.text) : null);
    R_[c]?.replaceWith(e); R_[c] = e; return e;
  }
  function side() {
    const g = (icon, k, v, t) => h('p', { tip: t }, mic(icon), h('span', k), h('b', v)), b = (k, v, c, t) => h('div', { tip: t }, h('p', h('span', k), h('b', String(Math.round(v)))), bar(v / 100, c, { h: '.5rem' }));
    facts.replaceChildren(h('div.top', cityPic(at), h('h3', CASTLE[at].name, CASTLE[at].han ? han(CASTLE[at].han) : null)), h('div.two', g('gold', '금', gold(J.gold), `${CASTLE[at].name}에 있는 금. 병사를 모으는 데 씀`), g('men', '예비병', men(J.troops), `${CASTLE[at].name}에 있는 병사. 출진할 때 장수들이 나누어 이끎`)), h('div.two', b('농사', J.farm, '#c69a3c', `농사가 잘될수록 1월에 들어오는 금이 많음. 지금은 해마다 ${gold(J.income)}`), b('성벽', J.wall, '#8fa0a8', '성벽이 높을수록 지킬 때 돕는 성 사람과 성벽 화살이 많음')), ...(w.popOf ? [popBar(w.popOf(at), { guests: w.castle(at).guests?.length })] : []),
      ...(w.policyOf && (many || polOf(at)) ? [h('div.w-label', h('i'), h('span', '자치 지침'), h('u')), policyChooser(w, at, ruled, { all: many })] : []), ...(mine.length > 4 ? [] : around())); trim();
  }
  // 왼쪽 판이 넘치면 이웃한 곳을 뒤에서부터 덜고(몇 곳을 덜었는지는 적는다), 그래도 넘치면 맞닿은 적까지 뺀다. 성 목록이 먼저다. 성이 많으면 성 그림도 낮춘다
  function trim() {
    const box = facts.parentElement, nb = facts.querySelector('.nb'), over = () => box.scrollHeight - box.clientHeight > 1, short = () => rows.scrollHeight - rows.clientHeight > 1; facts.classList.remove('low'); if (!box.clientHeight) return;
    if (nb) { while (nb.lastChild && (over() || short())) nb.lastChild.remove(); const k = nb.dataset.all - nb.childElementCount; if (!nb.lastChild) { nb.previousElementSibling.remove(); nb.remove(); } else if (k) nb.previousElementSibling.append(h('span.r', `외 ${k}곳`)); if (over()) facts.querySelector('.dg')?.remove(); }
    if (short()) facts.classList.add('low'); tall = facts.offsetHeight;
  }
  // 글꼴이나 스타일이 늦게 오거나 창의 크기가 바뀌면 높이가 달라진다: 그때 다시 잰다
  let tall = 0; const eye = new ResizeObserver(() => { if (Math.abs(facts.offsetHeight - tall) > 1) sc.later(side, 0); }); eye.observe(facts);
  // 성이 네 곳까지면 자리가 남는다: 맞닿은 적과 이웃한 곳을 함께 보여 주어 징병과 성벽을 정하기 쉽게 한다. 얼마나 위험한지는 쉬움에서만 말한다(다른 난이도에서는 danger가 비어 있다)
  function around() {
    const d = danger(at), n = R.near(w, at), foes = [...new Set(foesNear(w.s, at).map(x => FACTIONS[w.s.castles[x.id].f]?.name).filter(Boolean))]; return [h('p.dg.g' + (d ? d.level : foes.length ? 1 : 0), mic(d?.level >= 2 ? 'flame' : 'castle'), h('span', d ? '적이 지금 쳐들어온다면' : '맞닿은 적', h('b', d ? d.text : foes.join(', ') || '없음'))),
      h('div.w-label', h('i'), h('span', '이웃한 곳'), h('u')), h('div.nb', { 'data-all': n.length }, n.slice(0, many && w.policyOf ? 3 : 6).map(x => { const c = w.s.castles[x.id], f = FACTIONS[c.f]; return h('p', { style: { '--fc': f?.color || '#6f6656' }, tip: `<b>${CASTLE[x.id].name}</b> ${x.mine ? '우리 성' : f ? `${f.name}의 성, 예비병 ${about(c.troops)}` : `주인 없는 성, 지키는 성 사람 ${about(w.castle(x.id).guard ?? c.troops)}`}<br>${x.days}일 거리` }, h('b', CASTLE[x.id].name), h('span', x.mine ? '우리 성' : f?.name || '주인 없는 성'), h('em', `${x.days}일`)); }))];
  }
  // 위 가운데: 가장 슬기로운 장수의 말(다나까)과 그 아래 한 줄(사실이나 방법). 군주는 플레이어라서 혼자 있을 때만 나온다. 어떻게 하라고 권하는 말은 쉬움에서만 한다
  function advice() {
    const l = J.officers, n = waiting().length, int = o => o.stats.int, wise = [l, mine.flatMap(c => ALL[c].officers)].map(q => q.filter(o => o.id !== F.lord && o.id !== held).sort((a, b) => int(b) - int(a))[0]?.id).find(Boolean) || F.lord, sad = l.find(o => R.leaving(w, o.id)), d = danger(at); let t, x;
    if (held) { t = [`${nameOf(held)}에게 어떤 일을 맡기시겠습니까?`, `${nameOf(held)}에게 맡길 일 고르기`]; x = '위의 일을 누르거나 숫자 1~6. 카드를 끌어다 놓아도 됨'; }
    else if (!l.length) { t = ['이 성에는 장수가 없습니다.', '장수가 없는 성']; x = '다른 성에서 장수를 옮겨 오면 내년 1월에 일을 맡길 수 있음'; }
    else if (!n) { t = ['이 성의 장수는 모두 일을 맡았습니다.', '이 성의 장수는 모두 일을 맡음']; x = '카드의 작은 그림을 누르면 일이 바뀜'; }
    else if (sad) { t = [`${nameOf(sad.id)}의 마음이 떠나고 있습니다.`, `${nameOf(sad.id)}의 마음이 떠나는 중`]; x = '장수첩에서 보물을 내리면 마음을 붙잡을 수 있음'; }
    else if (d && d.level >= 2) { t = ['적이 지금 쳐들어오면 위험합니다.', '적이 지금 쳐들어오면 위험함']; x = `${d.text} 징병과 성벽을 먼저 맡길 만함`; }
    else if (J.captives.length) { t = [`옥에 ${josa(names(J.captives), '이/가')} 갇혀 있습니다.`, `옥에 ${josa(names(J.captives), '이/가')} 갇혀 있음`]; x = '설득을 맡기면 마음이 움직일 수도 있음'; }
    else { t = ['올해 할 일을 맡겨 주십시오.', '올해 할 일을 맡길 차례']; x = J.lore || J.rumorText ? (w.advice?.() && l.some(o => o.suggest === 'search') ? `${R.dots([J.lore || J.rumorText])} 수색을 맡길 만함` : J.lore || J.rumorText) : '붉은 단추를 누르면 카드에 적힌 일을 맡음. 작은 그림을 누르면 다른 일을 맡길 수 있음'; }
    tell.replaceChildren(man(wise, { w: '4.9rem', name: false, f: me }), h('div', h('em', wise === F.lord ? '새해 회의' : nameOf(wise)), h('b', wise === F.lord ? t[1] : `“${t[0]}”`), h('p', phrase(x))));
  }
  // 오른쪽 위: 일을 기다리는 장수만큼 걸린 붉은 패
  const plate = () => h('i.tg', { html: '<svg viewBox="0 0 40 92" aria-hidden="true"><path d="M20 0V9" stroke="#c99a45" stroke-width="2"/><path d="M4 18 20 7 36 18V62L20 71 4 62Z" fill="#7a1c14" stroke="#1a0806" stroke-width="2.4" stroke-linejoin="round"/><path d="M7 20 20 11 33 20V60L20 67.500 7 60Z" fill="#b13324" stroke="#e8bf74" stroke-width="1.300" stroke-linejoin="round"/><path d="M7 20 20 11 33 20V27C24 22 16 22 7 27Z" fill="#d8573f" opacity=".75"/><circle cx="20" cy="73" r="3" fill="#e2b04c" stroke="#3a200c"/><path d="M16.500 76H23.500L25 91 22.500 88 20 92 17.500 88 15 91Z" fill="#a82a1e" stroke="#3a0c06" stroke-width=".8"/></svg>' }, h('b', { 'aria-hidden': 'true' }, hj('令')));
  function hang(fresh) {
    const n = waiting().length, left = mine.reduce((a, c) => a + waiting(ALL[c]).length, 0), next = nextOf(), box = tags.querySelector('.ts');
    if (n && !fresh && box) { tags.querySelector('.no').textContent = String(n); const live = [...box.children].filter(x => !x.classList.contains('go')), want = Math.min(6, n); for (const x of live.slice(want)) { x.classList.add('go'); setTimeout(() => x.remove(), 320); } for (let i = live.length; i < want; i++) box.append(plate()); return; }
    tags.replaceChildren(...(n ? [h('div', h('span', many ? '이 성에서 기다리는 장수' : '일을 기다리는 장수'), h('b.no', String(n))), h('div.ts', Array.from({ length: Math.min(6, n) }, plate))] : [h('div.all', h('span', J.officers.length ? (polOf(at) ? '지침대로 스스로 정함' : '이 성은 모두 정함') : '장수가 없는 성'), left ? h('small', `다른 성에서 ${josa(cnt(left), '이/가')} 기다림`) : null), next ? button(CASTLE[next].name, () => go(next), { key: 'KeyN', feel: 'tab', tip: `${CASTLE[next].name}의 장수들이 일을 기다림` }) : null].filter(Boolean)));
  }
  const nextOf = () => { const i = mine.indexOf(at); return [...mine.slice(i + 1), ...mine.slice(0, i)].find(c => waiting(ALL[c]).length) || null; }, step = d => { if (many) go(mine[(mine.indexOf(at) + d + mine.length) % mine.length]); };

  function render() {
    const l = J.officers, n = l.length, first = !rows.children.length, T = R.totals(w); C.clear(); held = held && O(held) ? held : null; hov = null;
    res.replaceChildren(...[['gold', gold(T.gold), '우리 세력의 금을 모두 더한 수'], ['men', men(T.men), '우리 병사를 모두 더한 수'], ['flag', `장수 ${cnt(T.officers)}`, '함께하는 장수']].map(([g, v, t]) => h('span', { tip: t }, mic(g), v)));
    showRows(); tally(); if (!first) R_[at].scrollIntoView({ block: 'nearest' });
    // 여섯까지는 큰 카드 한 줄, 열까지는 넓은 카드 두 줄, 더 많으면 작은 카드로
    cards.className = 'j-cards scroll ' + (!n ? 'none' : n <= 7 ? 'big' : n <= 10 ? 'wide' : 'tight'); cards.style.setProperty('--n', n <= 7 ? Math.max(5, n) : n <= 10 ? Math.ceil(n / 2) : 7); cards.style.setProperty('--pw', n <= 5 ? '12.4rem' : n === 6 ? '11.6rem' : n === 7 ? '10.2rem' : ''); cards.scrollTop = 0;
    cards.replaceChildren(...(n ? l.map((o, i) => make(o, i).el) : [h('p.w-empty', '장수가 없는 성. 다른 성에서 장수를 옮겨 오면 내년 1월에 일을 맡길 수 있음')])); for (const c of C.values()) c.update(); side(); captives(); peek(); hang(true); advice(); footer(); marks(); if (n > 14) below(sc, cards, cards.parentElement); else cards._b?.a.remove();
  }
  // 일이 바뀐 뒤: 카드는 그대로 두고 글과 수만 고친다
  function refresh() { for (const c of C.values()) c.update(); if (!J.officers.some(o => o.id === hov)) hov = null; captives(); peek(); row(at); tally(); side(); hang(); advice(); footer(); }
  let main = null, allBtn = null, hereBtn = null; function footer() {
    const left = mine.reduce((a, c) => a + waiting(ALL[c]).length, 0), here = waiting().length, some = mine.some(c => ALL[c].officers.length), next = left > here && nextOf();
    // 다른 성에도 기다리는 장수가 있으면 모두 몇 명인지 말하고, 누르면 그 성으로 간다
    if (next) sum.replaceChildren(h('button.j-left', { type: 'button', 'data-feel': 'tab', tip: `누르면 ${josa(CASTLE[next].name, '으로/로')} 넘어감`, onclick: () => go(nextOf() || next) }, `다른 성까지 모두 ${josa(cnt(left), '이/가')} 일을 기다림.`), ' ', h('span.sn', '그대로 시작하면 저마다 알아서 일함'));
    else sum.replaceChildren(...phrase(left ? `아직 ${josa(cnt(left), '이/가')} 일을 기다림. 그대로 시작하면 저마다 알아서 일함` : some ? '모두 일을 맡음. 새해를 시작할 차례' : '일을 맡길 장수 없음'));
    const key = [left > 0, here > 0, some, J.officers.length > 0].join(); if (acts.dataset.k === key + !!polOf(at) + byHand().length) return; const f = acts.contains(document.activeElement) ? [...acts.children].indexOf(document.activeElement) : -1; acts.dataset.k = key + !!polOf(at) + byHand().length;
    acts.replaceChildren(...[hereBtn = many ? button(polOf(at) ? '지침대로 다시' : here ? '이 성만 알아서' : '이 성만 다시', () => advise([at]), { kind: 'ghost', key: 'KeyR', feel: 'confirm', off: !J.officers.length, tip: polOf(at) ? '이 성의 일을 지침대로 처음부터 다시 나눔. 직접 맡긴 일도 바뀜' : here ? '이 성에서 아직 일을 기다리는 장수에게만 일을 맡김. 직접 맡긴 일은 그대로 둠' : '이 성의 일을 처음부터 다시 나눔. 직접 맡긴 일도 바뀜' }) : null,
      allBtn = button(many ? (left ? '모든 성 알아서 맡기기' : '모든 성 다시 맡기기') : left ? '알아서 맡기기' : '알아서 다시 맡기기', () => advise(byHand()), { kind: left ? 'main' : 'ghost', key: 'KeyA', feel: 'confirm', off: !some || !byHand().length, tip: left ? '아직 일을 기다리는 장수에게만 일을 맡김. 직접 맡긴 일은 그대로 둠' : '모두의 일을 처음부터 다시 나눔. 직접 맡긴 일도 바뀜' }), main = button('새해 시작하기', start, { kind: left ? '' : 'main', big: true, key: 'Enter', han: '始', feel: 'grand' })].filter(Boolean)); for (const b of [hereBtn, allBtn]) b?.setAttribute('data-maybe', ''); if (f >= 0) [...acts.children][Math.min(f, acts.children.length - 1)]?.focus({ preventScroll: true });
  }

  function hold(id) { if (drag.moved) return; held = held === id ? null : id; for (const c of C.values()) { c.el.classList.toggle('on', c.id === held); c.el.setAttribute('aria-pressed', c.id === held); } peek(); advice(); }
  function go(c) { if (c === at) return; const d = mine.indexOf(c) > mine.indexOf(at) ? 1 : -1; at = c; held = hov = null; J = ALL[at] = R.jobsAt(w, at); render(); feel.turn(facts, d); }
  function put(id, jb, target, from) {
    const c = C.get(id), l = waiting(), last = !!jb && l.length === 1 && l[0].id === id, r = R.assignJob(w, id, jb, at, target || undefined); if (!r.ok) { feel.deny(from || c?.el, r.why || '지금은 맡길 수 없음'); return false; }
    held = null; J = ALL[at] = R.jobsAt(w, at); const all = !waiting().length; refresh(); if (jb && c) { stamp(c); if (all && jb) sc.later(() => { if (R_[at]) feel.hit(R_[at], 'tab', { sound: false }); }, 260); } if (last) onward(); return true;
  }
  // 이 성의 마지막 장수까지 손으로 맡겼으면, 도장이 찍힌 것을 보인 뒤 아직 기다리는 성으로 저절로 넘어간다. 그사이에 다른 것을 골랐거나 일을 거두었으면 그대로 둔다. 글쇠를 누르면 기다리지 않고 넘어간다
  function onward() {
    if (!nextOf()) return; const c = at, hop = () => { if (hurry === hop) hurry = null; else return; if (at !== c || stage !== 'plan' || held || !isTop(el) || waiting().length) return; const n = nextOf(); if (!n) return; feel.say('ui-tab'); go(n); C.get(waiting()[0]?.id)?.el.focus({ preventScroll: true }); }; hurry = hop; sc.later(hop, calm() ? 250 : 700);
  }
  function advise(list) {
    if (list.length === 1 && polOf(list[0])) { w.setPolicy(list[0], polOf(list[0])); return ruled(true); } const was = new Map(J.officers.map(o => [o.id, `${o.job}:${o.target || ''}`])), n = R.adviseJobs(w, list, ALL); if (!n) feel.deny(list.length !== 1 || !hereBtn ? allBtn : hereBtn, '이미 모두 알맞은 일을 맡음'); held = hov = null; J = ALL[at]; for (const c of list) if (c !== at) row(c); refresh();
    const fresh = J.officers.filter(o => o.job && was.get(o.id) !== `${o.job}:${o.target || ''}`); fresh.forEach((o, i) => { const c = C.get(o.id); if (c) stamp(c, i * 70, i === 0 || i === fresh.length - 1 || i % 3 === 0); }); main?.focus({ preventScroll: true });
  }

  // ── 끌어다 놓기 ──
  const under = (x, y) => { const t = document.elementFromPoint(x, y); if (!t || !el.contains(t)) return null; const cap = t.closest('[data-cap]'), c = t.closest('.j-work'), p = t.closest('.j-cards'); return cap ? { e: cap, job: 'persuade', target: cap.dataset.cap } : c ? { e: c, job: c.dataset.job } : p ? { e: p, job: null } : null; };
  const drag = dragger(sc, el, { from: e => stage === 'plan' && !e.target.closest?.('button') ? e.target.closest?.('[data-o]')?.dataset.o : null, start: id => { held = id; hov = null; peek(); C.get(id)?.el.classList.add('gone'); return man(id, { w: '6.2rem', f: me }); }, over: under,
    drop(id, u) { held = null; C.get(id)?.el.classList.remove('gone'); const cur = O(id); if (!u || !cur || (cur.job || null) === u.job && (!u.target || cur.target === u.target) || !put(id, u.job, u.target, u.e)) { peek(); advice(); } } });

  // ── 새해 시작: 결과 보여 주기 ──
  async function start() {
    if (stage !== 'plan' || busy) return; stage = 'show'; hideTip(); hush(); held = null; const T0 = R.totals(w), was = R.snapJan(w), lv0 = ours(), rep = R.finishJan(w), news = R.readJan(w, rep, was), T1 = R.totals(w), big = news.big.filter(x => !x.skill && !x.points), kind = new Map(rep.filter(r => r.big && r.officers[1]).map(r => [r.officers[1], r.job])); feel.say('gong'); el.classList.add('show'); plan.inert = true; await sc.wait(calm() ? 30 : 420); if (sc.dead) return; plan.remove();
    for (let i = 0; i < big.length; i++) { const all = await joy({ ...big[i], kind: big[i].sad ? 'left' : big[i].lore ? SCROLL[big[i].lore]?.kind || 'book' : big[i].item ? 'item' : kind.get(big[i].who) || 'gem' }, big.length - i - 1); if (sc.dead) return; if (all) break; } summary(news, T0, T1, gained(lv0));
  }
  // 우리 장수들의 레벨. 1월 앞뒤를 견주면 포인트를 새로 받은 사람이 나온다(새로 온 장수는 가진 포인트가 모두 새것)
  const ours = () => new Map(Object.entries(w.s.officers).filter(([, o]) => o.f === me && R.OURS.includes(o.state)).map(([id, o]) => [id, o.lv]));
  const gained = lv0 => [...ours()].map(([id, to]) => { const from = lv0.get(id), n = from == null ? growthOf(w, id).points : pointsAt(to) - pointsAt(from); return { id, from, to, n, ult: from == null ? '' : from < ULT[0] && to >= ULT[0] ? 'R 배움 가능' : from < ULT[1] && to >= ULT[1] ? 'R 강화 가능' : '' }; }).filter(x => x.n > 0).sort((a, b) => !!b.ult - !!a.ult || R.power(w, b.id) - R.power(w, a.id));
  // 큰 그림의 제목, 애쓴 사람 곁에 적는 일, 아래의 한 줄
  const TOLD = { search: ['새 인재 합류', '수색'], persuade: ['마음을 연 장수', '설득'], item: ['보물 발견', '수색'], gem: ['귀한 물건 발견', '수색'], book: ['비법서 발견', '수색'], tally: ['병부 발견', '수색'], form: ['진법서 발견', '수색'], left: ['떠난 장수', ''] };
  // 기쁜 일 하나를 크게: 우리 깃발 앞에 금테를 두른 그림, 오른쪽에 이름과 말
  function joy(x, more) { return new Promise(ok => {
    const d = x.who && OFFICER[x.who], o = x.who && w.s.officers[x.who], v = d && R.stats(w, x.who), fresh = d && !x.sad, say = fresh ? sayOf(x.who, 'join') : null, [title, deed] = TOLD[x.kind], book = BOOK[x.lore], thing = x.lore || x.item, pts = h('div.pt'), points = () => { const g = fresh && growthOf(w, x.who); pts.replaceChildren(...(g && g.can ? [h('button.ar-badge', { type: 'button', 'data-feel': 'open', tip: '무장기를 배우거나 강화할 포인트', onclick: async () => { await spend(x.who); points(); } }, h('i.ar-medal'), h('span', '찍을 포인트'), h('b.num', String(g.points)), keycap('KeyP'))] : [])); };
    // 비법서는 두루마리가 펼쳐지며 무장기의 그림이 드러난다. 병부는 금테 안에 놓인다. 받을 장수는 여기서 바로 고를 수도, 나중에 고를 수도 있다
    const scroll = book ? unroll(h('div.bk-spread', artPic(book.skill, x.by), h('div.nm', h('b' + (SKILLS[book.skill].name.length > 5 ? '.long' : ''), SKILLS[book.skill].name), h('span', '비법서')))) : null, whom = h('div.bk-give');
    const choose = () => {
      if (!x.lore) return; const left = (book ? w.s.books : w.s.scrolls).includes(x.lore), who = book && Object.keys(w.s.officers).find(id => w.s.officers[id].book?.id === x.lore);
      whom.replaceChildren(...(left ? [button(book ? '읽을 장수 고르기' : '받을 장수 고르기', async () => { await openTop('relics', { tab: book ? 'book' : 'tally', it: x.lore }); if (box.isConnected) { choose(); box.querySelector('footer .btn.main').focus({ preventScroll: true }); } }, { key: 'KeyP', feel: 'open' }), h('span.dim', '나중에 골라도 됨')] : who ? [man(who, { w: '3.7rem', name: false, f: me }), h('span', `${josa(nameOf(who), '이/가')} 읽음`)] : [h('span', '장수에게 내림')]));
    };
    const frame = scroll ? h('div.bk-find', scroll) : h('div.fr', x.lore ? h('div.gem', cover(x.lore, SCROLL[x.lore]?.troop ? '20rem' : '17rem')) : x.item ? h('div.gem', ico('item-' + x.item.id, '17rem', 'item-' + x.item.kind)) : figure(x.who, { f: x.sad ? null : me })), first = firstNote(ctx, { left: 'left', item: 'treasure', search: 'talent', book: 'book', tally: 'tally', form: 'form' }[x.kind] || ''), end = v_ => { hideTip(); skip = null; box.classList.add('out'); setTimeout(() => { box.remove(); ok(v_); }, calm() ? 0 : 180); };
    const box = h('div.j-joy' + (x.sad ? '.sad' : ''), { role: 'dialog', 'aria-label': title, style: { '--fc': F.color } }, x.sad ? null : h('i.beam', { 'aria-hidden': 'true' }), h('div.cloth', h('i', hj(F.flag))), frame, h('i.mark', { 'aria-hidden': 'true' }, hj(x.sad ? '去' : '得')),
      h('div.tx', h('span.lab', title), h('h1', x.lore ? (book ? bookTitle(x.lore) : bookName(x.lore)) : x.item ? x.item.name : nameOf(x.who), d?.zi ? h('small', d.zi) : null), h('p.what', phrase(x.text)), d && LINES?.BIO?.[x.who] ? h('p.bio', LINES.BIO[x.who]) : null, say ? h('p.word.parch', say) : null,
        v && !x.sad ? h('div.st', [['무력', v.str], ['통솔', v.lead], ['지력', v.int], ['정치', v.pol]].map(([k, n]) => h('span' + (n >= 85 ? '.hi' : ''), h('small', k), h('b', String(n)))), h('div.kt', h('b', kitName(x.who)), h('small', kitSay(x.who)))) : null,
        fresh ? h('div.j-kit', growthOf(w, x.who).skills.map((k, i) => h('div', { tip: () => artTip(growthOf(w, x.who), i) }, h('span' + veil(growthOf(w, x.who), i), ico('skill-' + k, '3.7rem', 'star')), h('b', SKILLS[k].name))), pts) : null,
        x.note ? h('p.note', phrase(x.note)) : null, x.lore ? whom : null, x.by ? h('div.by', man(x.by, { w: '4.2rem', name: false, f: me }), h('p', h('b', nameOf(x.by)), h('small', [CASTLE[x.castle]?.name, deed].filter(Boolean).join(' '))), x.lore && foundWord(w.s, x.lore, x.by) ? h('p.parch', foundWord(w.s, x.lore, x.by)) : null) : null, first),
      h('footer', h('p.now', flagOf(me), x.lore ? `${eul(bookName(x.lore))} 얻음` : x.item ? `보물 ${josa(x.item.name, '을/를')} 얻음` : x.sad ? `${josa(nameOf(x.who), '이/가')} 떠남` : h('span', `${josa(nameOf(x.who), '이/가')} 합류함. 함께하는 장수 `, h('b', cnt(R.totals(w).officers)))), more ? h('span.dim', `남은 소식 ${cnt(more, '가지')}`) : null, more ? button('모두 넘기기', () => end(true), { kind: 'ghost', key: 'Escape', feel: 'cancel' }) : null, button('다음', () => end(false), { kind: 'main', big: true, key: 'Enter', feel: 'confirm' })));
    skip = () => end(true); points(); choose(); stageEl.replaceChildren(box); if (scroll) { hurry = () => { hurry = null; scroll.done(); box.classList.add('now'); }; box.addEventListener('pointerdown', () => hurry?.(), true); const c = scroll.querySelector('.ar-pic'); sc.later(() => { hurry = null; if (c.isConnected && !calm()) c.play?.(1); }, calm() ? 0 : 1050); } feel.say(x.sad ? 'lose' : thing ? 'got-item' : 'recruit'); if (!x.sad) sc.later(() => { if (frame.isConnected && !scroll) feel.hit(frame, 'got', { sound: false }); }, calm() ? 0 : 160); sc.later(() => { if (box.isConnected && !x.sad) feel.say('seal'); }, calm() ? 0 : scroll ? 1080 : 620); box.querySelector('.btn.main').focus({ preventScroll: true });
  }); }
  // 새로 받은 무장기 포인트: 누가 받았는지 얼굴로 보이고, 그 자리에서 찍으러 간다. 다녀오면 다 쓴 사람에게 표시가 붙는다
  function tray(L, most) {
    if (!L.length) return null; const top = Math.min(L.length, most), row = h('div.who'), act = h('div.do'), e = h('section.j-gain', h('i.ar-medal'), h('div.t', h('b', '새 무장기 포인트'), h('small', `장수 ${cnt(L.length)}`)), row, act);
    const see = () => {
      const left = L.filter(x => growthOf(w, x.id).can); row.replaceChildren(...L.slice(0, top).map((x, i) => { const done = !left.includes(x); return h('button' + (done ? '.done' : ''), { type: 'button', 'data-feel': 'open', 'data-mark': 'none', style: { '--i': i }, tip: () => R.personTip(w, x.id), onclick: () => go(x.id) }, man(x.id, { w: '3.7rem', name: false, f: me, tip: false }), h('i.n', done ? glyph('check') : `+${x.n}`), h('span', x.from == null || x.from === x.to ? `레벨 ${x.to}` : `레벨 ${x.from} → ${x.to}`), x.ult && !done ? h('em', x.ult) : null); }), ...(L.length > top ? [h('span.dim', `외 ${L.length - top}명`)] : []));
      act.replaceChildren(left.length ? button('무장기 찍기', () => go(left[0].id), { key: 'KeyP', feel: 'open' }) : h('span.ok', glyph('check'), '모두 찍음'));
    }, go = async id => { await spend(id); if (!sc.dead && e.isConnected) { see(); stageEl.querySelector('.j-sum footer .btn')?.focus({ preventScroll: true }); } }; see(); return e;
  }
  function summary(n, a, b, got) {
    let k = 0; const wait = () => ({ style: { animationDelay: calm() ? '0s' : `${Math.min(1.2, .1 + k++ * .045)}s` } }), inn = h('div.in' + (n.groups.length > 2 ? '.two' : '')), body = h('div.list.scroll', inn);
    for (const g of n.groups) { const cn = CASTLE[g.castle]?.name; inn.append(h('section', label(cn || '우리 장수'), g.lines.map(l => h('div.ln' + (l.big ? '.big' : '') + (l.job === 'leave' ? '.sad' : ''), wait(), l.say ? pict('ui-slips', '2.5rem', '書') : ico(l.job === 'leave' ? 'heart' : 'job-' + l.job, '2.4rem'), h('span.fs', l.officers.slice(0, l.officers.length > 6 ? 5 : 6).map(id => man(id, { w: '2.4rem', name: false, f: w.s.officers[id]?.f, tip: () => R.personTip(w, id) })), l.officers.length > 6 ? h('span.dim', `외 ${l.officers.length - 5}명`) : null), h('p', phrase(cn ? l.text.replace(`${cn}에서 `, '').replace(l.lore ? `${cn}의 ` : '', '') : l.text), l.say && wordOf(l.officers[0], l.say, year + g.castle) ? h('q', wordOf(l.officers[0], l.say, year + g.castle)) : null))))); }
    if (!n.groups.length) inn.append(h('p.w-empty', '조용한 1월. 일을 맡은 장수 없음'));
    // 떠돌이가 된 장수들의 소문은 얼굴과 함께: 모으는 사람에게는 한 해의 가장 반가운 소식이다
    const talk = R.rumors(w); if (talk.length) inn.append(h('section.talk', label('천하의 소문'), talk.map(x => h('div.ln' + (x.here ? '.big' : ''), wait(), mic('lamp'), h('span.fs', man(x.id, { w: '3.7rem', name: false, f: w.s.officers[x.id]?.f, tip: () => R.personTip(w, x.id) })), h('p', phrase(x.text))))));
    const df = (g, t, x, unit) => { const d = b[x] - a[x]; return d ? h('span', mic(g), t, h('b' + (d < 0 ? '.down' : '.up'), `${d > 0 ? '+' : '−'}${comma(Math.abs(d))}${unit}`)) : null; }, sums = [df('gold', '금', 'gold', '냥'), df('men', '병사', 'men', '명'), df('flag', '장수', 'officers', '명')].filter(Boolean);
    const box = win(`${year}년 1월에 한 일`, { han: '正月', cls: 'j-sum' + (n.groups.length + (talk.length ? 1 : 0) > 2 ? '' : '.one'), veil: false }, n.head || sums.length ? h('header', n.head ? h('p', phrase(n.head)) : h('i'), h('div.df', sums)) : null, tray(got, n.groups.length + (talk.length ? 1 : 0) > 2 ? 9 : 5), body, h('footer', button('지도로 가기', finishScreen, { kind: 'main', big: true, key: 'Enter', feel: 'confirm' })));
    stageEl.replaceChildren(h('div.j-sum_', box)); below(sc, body); stage = 'sum'; feel.say('news'); if (got.length) sc.later(() => { const g = stageEl.querySelector('.j-gain'); if (g) { feel.say('level-up'); feel.hit(g, 'got', { sound: false }); } }, calm() ? 0 : 620); box.querySelector('footer .btn').focus({ preventScroll: true });
  }

  // ── 키보드 ──
  sc.on(window, 'keydown', e => {
    if (over || busy || !isTop(el) || typing() || e.ctrlKey || e.altKey || e.metaKey) return; const f = document.activeElement;
    if (e.code === 'KeyP') { const b = stage === 'plan' ? pts.querySelector('.ar-badge') : stageEl.querySelector('.ar-badge, .j-gain .do .btn, .bk-give .btn'); if (b) { e.preventDefault(); if (!e.repeat) b.click(); } return; }
    if (hurry && !/^(Shift|Control|Alt|Meta)/.test(e.code)) { e.preventDefault(); e.stopPropagation(); return hurry(); }        // 두루마리가 펼쳐지는 동안에는 무슨 글쇠든 곧바로 다 펼친다
    if (stage !== 'plan') { if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); if (skip) { feel.say('ui-cancel'); skip(); } else if (stage === 'sum') finishScreen(); } else if (stage === 'sum' && /^(Arrow(Up|Down)|Page(Up|Down))$/.test(e.code)) { e.preventDefault(); const b = stageEl.querySelector('.list'); b?.scrollBy({ top: (/Up$/.test(e.code) ? -1 : 1) * (/^Page/.test(e.code) ? b.clientHeight * .85 : 90), behavior: calm() || e.repeat ? 'auto' : 'smooth' }); } else enter(e, stageEl, () => stageEl.querySelector('.btn.main')?.click()); return; }
    const card = f?.closest?.('[data-o]'), id = card?.dataset.o || held;
    if (/^(Digit|Numpad)[1-6]$/.test(e.code)) { e.preventDefault(); const j = R.JOBS[+e.code.slice(-1) - 1].id, t = tiles[j].hd, i = waiting().findIndex(o => o.id === id); if (!id) { feel.deny(t, '맡길 장수를 먼저 골라야 함'); return; } if (!job(j).open) { feel.deny(t, job(j).why || '지금은 맡길 수 없음'); return; } if (put(id, j, null, t)) { feel.hit(t, 'tab', { sound: false }); const l = waiting(), nx = l[Math.min(Math.max(0, i), l.length - 1)]; (nx ? C.get(nx.id)?.el : hurry ? C.get(id)?.el : main)?.focus({ preventScroll: true }); } }
    else if (e.code === 'KeyA' || e.code === 'KeyR' && many || e.code === 'KeyN') { const b = e.code === 'KeyA' ? allBtn : e.code === 'KeyR' ? hereBtn : tags.querySelector('.btn'); if (!b) return; e.preventDefault(); if (e.repeat) return; if (b.disabled) feel.deny(b, '이 성에는 일을 맡길 장수 없음'); else b.click(); }
    else if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); if (held) { feel.say('ui-unpick'); hold(held); } else if (!e.repeat) openTop('home', {}); } else if ((e.code === 'Delete' || e.code === 'Backspace') && f === card && O(card.dataset.o)?.job) { e.preventDefault(); feel.say('ui-unpick'); put(card.dataset.o, null); }
    else if (e.code === 'PageUp' || e.code === 'PageDown') { e.preventDefault(); if (many) { feel.say('ui-tab'); step(e.code === 'PageUp' ? -1 : 1); } }
    else if (/^Arrow/.test(e.code)) arrows(e, f && card && f !== card && /Left|Right/.test(e.code) ? [...card.querySelectorAll('.ji')] : [...el.querySelectorAll('.j-row, .j-fold, .rp-pol, .rp-all, [data-o], .j-work .hd, .j-foot .btn, .j-tags .btn')]); else if (e.code === 'Space' && f === card && card) { e.preventDefault(); feel.hit(card, held === card.dataset.o ? 'unpick' : 'pick'); hold(card.dataset.o); }
    // 카드 위의 Enter는 그 카드의 단추다: 기다리는 장수면 적힌 일을 맡기고, 이미 맡았으면 고른다
    else if (/^(Numpad)?Enter$/.test(e.code) && card && f === card && !e.repeat && waiting().some(o => o.id === card.dataset.o)) { e.preventDefault(); e.stopPropagation(); const o = O(card.dataset.o), i = waiting().findIndex(q => q.id === o.id); if (put(o.id, o.suggest, o.suggestTarget)) { const l = waiting(), nx = l[Math.min(i, l.length - 1)]; (nx ? C.get(nx.id)?.el : hurry ? card : main)?.focus({ preventScroll: true }); } }
    else enter(e, plan, held ? () => hold(held) : start);
  });

  if (!mine.length || w.s.phase !== 'january') { sc.later(finishScreen, 0); return { el, close }; }
  for (const c of mine) ALL[c] = R.jobsAt(w, c); J = ALL[at]; render(); sc.on(window, 'resize', side); sc.later(() => { if (el.contains(document.activeElement)) return; main?.focus({ preventScroll: true }); }, 350);
  function close() { eye.disconnect(); sc.end(); el.remove(); }
  return { el, close };
}
