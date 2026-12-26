// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 도움말. 그림으로 보는 짧은 안내서다. 왼쪽에서 쪽을 고르면 오른쪽에 펼쳐진다. 어느 화면에서나 열 수 있다. 여기의 글은 해요체로 쓴다.
//   params.page: world fight order troop plan land skill grow arts vigor habit mark captive year folk lords. done()에는 아무것도 넘기지 않는다.
//   글은 되도록 data/lines.js의 HELP에서 가져온다(say). 숫자는 자료(SLOT, growth.js)에서 읽어서, 자료가 바뀌어도 어긋나지 않는다
import { KEYS, SLOW_KEYS } from '../game/store.js';
import { h, button, seal, flag, keycap, head, han, win, feel, josa, phrase } from './kit.js';
import { screen, choice, once, ico, habitIcon, skillIcon, scenery, landSay, vigor, pic, have, brushy, places, LINES } from './menuparts.js';
import { miniMap } from './newgame.js';
import { realmPages, realmOn } from './helprealm.js';
import { cover } from './bookparts.js';
import { OFFICERS, OFFICER, HABIT, TROOP } from '../data/officers.js';
import { ROLE_NAME, SLOT, TACTICS, artOf, costOf } from '../data/skills.js';
import { FORMS } from '../data/books.js';
import { STYLES, zoneOf } from '../battle/plan.js';
import { KITS, KIT_OF, kitOf } from '../data/kits.js';
import { sayOf, moreOf, trioKeys, css } from './hud-parts.js';
import { ART } from './planart.js';
import { thumb } from './plancards.js';
import { tacticPic } from './ranks.js';
import { LV_MAX, FOOT, ULT, menAt, pointsAt } from '../data/growth.js';
import { TERRAIN, FACTIONS, CASTLES, START_YEAR, STARTS, WORLD, lookOf, useWorld } from '../data/world.js';
import { sidesSay } from './starts.js';
import { T } from '../world/const.js';
import { ASSETS } from '../root.js';

await new Promise(ok => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./help.css', import.meta.url).href; l.onload = l.onerror = ok; document.head.append(l); }); await css('planpage.css');      // 밑그림의 작은 그림(.pl-mini)
const JOBS = await import('../world/january.js').then(m => m.JOBS).catch(() => []), artPic = await import('./arts.js').then(m => m.artPic).catch(() => null);

// ── 작은 부품 ──
const say = (key, alt = '') => LINES.helpOf?.(key)?.text || alt, first = t => String(t).split(/(?<=[.!?])\s+/)[0];
const note = (art, title, ...text) => h('div.note', art, h('p', h('b', title), text.map(t => (typeof t === 'string' ? h('span', phrase(t)) : t))));
const list = (title, ...items) => h('section.list', head(title), h('ul', items.filter(Boolean).map(t => h('li', phrase(t)))));
const foot = t => h('p.foot.parch', phrase(t));
// 이야기 그림은 파일이 있을 때만 자리를 차지한다
const banner = file => { const e = h('div.banner'); have(`${ASSETS}events/${file}.webp`).then(im => { if (im) { e.style.backgroundImage = `url("${im.src}")`; e.classList.add('on'); } }); return e; };
const troops = l => l.map(k => TROOP[k].short).join(', ');
const keysOf = p => ({ ...KEYS, ...p.ctx.settings?.seats?.[p.ctx.settings?.seat || 0]?.keys });
// 아직 만나지 못한 사람은 얼굴과 무장기를 감춘다. 천하가 없으면 처음에 어디에도 속하지 않은 사람이다
const unseen = (p, id) => { const W = p.ctx.world?.s; return W ? W.officers[id]?.state === 'hidden' : OFFICER[id].f === 'free'; };
// 이 갈래(k)의 i번째 무장기를 풀이해도 되는가. R은 지금 천하에서 우리 장수 하나라도 배운 것만 알려 준다
const opened = (p, k, i) => { if (i < 3) return true; const W = p.ctx.world?.s; return !!W && OFFICERS.some(o => { const q = W.officers[o.id]; return q?.f === W.player && q.state !== 'hidden' && (KITS[o.id]?.own ? o.id : KIT_OF[o.id] || 'blade') === k && (q.arts?.[3] || 0) > 0; }); };
// 금빛 화살: 곧은 줄 끝에 촉
const arrow = (x1, y1, x2, y2, cls = '') => { const a = Math.atan2(y2 - y1, x2 - x1), c = Math.cos(a), s = Math.sin(a), P = (f, r) => `${(x2 + c * f - s * r).toFixed(1)} ${(y2 + s * f + c * r).toFixed(1)}`; return `<g class="${cls}"><path class="ln" d="M${x1} ${y1}L${(x2 - c * 12).toFixed(1)} ${(y2 - s * 12).toFixed(1)}"/><path class="tp" d="M${P(4, 0)}L${P(-18, 11)}L${P(-11, 0)}L${P(-18, -11)}Z"/></g>`; };
const svg = (inner, box, cls) => h('div.' + cls, { 'aria-hidden': 'true', html: `<svg viewBox="${box}">${inner}</svg>` });
const cap = t => h('span.key.word', t);
// 느려진 동안의 명령 다섯 가지. 점은 병사들이고 움직일 쪽으로 오간다
const men = l => l.map(([x, y, dx = 0, dy = 0]) => `<g class="mv${dx || dy ? '' : ' dim'}" style="--dx:${dx}px;--dy:${dy}px"><circle cx="${x}" cy="${y}" r="3.700"/></g>`).join(''), way = (x, to) => `<path class="ln" d="M${x} 26H${to - Math.sign(to - x) * 5}"/><path class="tp" d="M${to} 26l${-Math.sign(to - x) * 9} -5.500v11Z"/>`;
const ORDER = {
  scatter: men([[27, 19, -13, -8], [40, 15, 0, -9], [53, 19, 13, -8], [27, 33, -13, 8], [40, 37, 0, 9], [53, 33, 13, 8], [40, 26]]),
  gather: men([[14, 10, 15, 9], [40, 6, 0, 11], [66, 10, -15, 9], [14, 42, 15, -9], [40, 46, 0, -11], [66, 42, -15, -9], [40, 26]]),
  open: men([[16, 20, 0, -8], [29, 20, 0, -8], [42, 20, 0, -8], [16, 32, 0, 8], [29, 32, 0, 8], [42, 32, 0, 8]]) + way(10, 72),
  front: men([[14, 12], [14, 26], [14, 40], [26, 12], [26, 26], [26, 40], [38, 12, 13, 0], [38, 26, 13, 0], [38, 40, 13, 0]]) + way(60, 75),
  withdraw: men([[42, 12, -11, 0], [42, 26, -11, 0], [42, 40, -11, 0], [55, 12, -11, 0], [55, 26, -11, 0], [55, 40, -11, 0]]) + way(22, 5),
};

// 네 자리가 맡은 일, 무장기의 종류마다 본보기 그림
const DUTY = ['병사 쓰러뜨리기', '싸움 돕기', '장수마다 다름', '가장 센 한 방'];
const ROLES = { pierce: 'yongdam', sweep: 'eonwol', drop: 'nakroe', leap: 'dangye', self: 'bijang', aid: 'gomu', foe: 'nakil', hold: 'hotong', lure: 'dobal', call: 'maebok', way: 'mokchaek' };
const sides = () => Object.keys(FACTIONS).filter(f => CASTLES.some(c => c.f === f));
// 부대마다 정하는 대열과, 미리 짜 둔 밑그림이 하는 일. 이름은 진 짜기 화면과 같다
const SHAPE = { rows: ['줄지어', '옆으로 늘어서서 넓게 막아요.'], box: ['네모', '앞뒤와 양옆이 고르게 두꺼워요.'], wedge: ['쐐기', '처음 부딪칠 때 힘껏 밀고 들어가요. 옆은 약해요.'], ring: ['둥글게', '옆과 뒤에서 와도 굳게 버텨요. 걸음은 느려요.'] };
const DRAFT = { base: '두 줄로 겹쳐 서서 뒤가 받쳐 줘요.', bows: '앞이 막는 동안 뒤에서 활을 쏴요.', wings: '양쪽이 먼저 나가 에워싸요.', wedge: '한가운데를 뚫고 들어가요.', line: '옆으로 길게 서서 겹겹이 막아요.', flank: '바깥쪽에 힘을 모아 몰아붙여요.', deep: '좁은 곳에서 뒤가 계속 받쳐 줘요.' };
// 진법서를 익힌 우리 장수가 있으면 누가 무엇을 익혔는지 셋까지. 없으면 빈 글
const learned = p => { const W = p.ctx.world?.s, L = W ? Object.entries(W.officers).filter(([, o]) => o.f === W.player && FORMS[o.form]).slice(0, 3).map(([id, o], i, all) => `${josa(OFFICER[id].name, '은/는')} ${i === all.length - 1 ? josa(FORMS[o.form].name, '을/를') : FORMS[o.form].name}`) : []; return L.length ? [['진법', `${L.join(', ')} 익혔어요. 그 진법대로 싸우면 그 장수의 병사들이 더 세요.`]] : []; };
const vs = (good, bad) => h('span.vs', good ? [h('i.good', '강해요'), h('u', good)] : null, bad ? [h('i.bad', '약해요'), h('u', bad)] : null);
// 레벨을 따라 느는 병사와 무장기 포인트. 막대는 병사(아래가 걷는 병사, 위가 말 탄 병사), 마름모는 포인트를 받는 레벨
function ladder() {
  const W = 1180, base = 196, unit = .8, step = (W - 70) / LV_MAX, x = l => 40 + (l - 1) * step; let s = '';
  for (let l = 1; l <= LV_MAX; l++) {
    const n = menAt(l), f = Math.min(FOOT, n), top = base - n * unit, X = x(l).toFixed(1), big = [1, 10, 20, 30].includes(l), at = (x(l) + step * .36).toFixed(1), ult = ULT.indexOf(l);
    s += `<rect class="ft" x="${X}" y="${(base - f * unit).toFixed(1)}" width="${(step * .72).toFixed(1)}" height="${(f * unit).toFixed(1)}"/>`; if (n > f) s += `<rect class="hs" x="${X}" y="${top.toFixed(1)}" width="${(step * .72).toFixed(1)}" height="${((n - f) * unit).toFixed(1)}"/>`;
    if (big) s += `<text class="n" x="${at}" y="${(top - 9).toFixed(1)}">${n}명</text>`; if (pointsAt(l) > pointsAt(l - 1 || 0) || l === 1) s += `<path class="pt" d="M${at} ${base + 9}l9.500 9.500-9.500 9.500-9.500-9.500z"/><text class="l" x="${at}" y="${base + 47}">${l}</text>`;
    if (ult >= 0) s += `<path class="ul" d="M${at} ${base + 53}v11"/><text class="r" x="${at}" y="${base + 81}">R ${ult ? '강화' : '배움'}</text>`;
  }
  return h('div.ladder', { role: 'img', 'aria-label': `1레벨 ${menAt(1)}명에서 ${LV_MAX}레벨 ${menAt(LV_MAX)}명까지`, html: `<svg viewBox="0 0 ${W} ${base + 90}">${s}</svg>` });
}
// 무장기 한 장: 이름, 위에서 내려다본 움직이는 그림, 배움과 강화. 아직 아무도 배우지 않은 R은 이름과 그림만 보이고, 닿는 곳을 그린 그림도 감춘다
function artCard(p, id, i, who, k) {
  const A = artOf(id, 1), open = opened(p, k, i), pict = open ? artPic?.(id, who) : null, line = (t, cls, text, n) => h('p.gr' + cls, { onmouseenter: () => pict?.play(n, true), onmouseleave: () => pict?.play(1, true) }, h('i', t), h('span', text));
  const e = h('div.box.art' + (i === 3 ? '.ult' : ''), h('div.hd', skillIcon(id, '4.6rem'), h('p', h('b', A.name), h('span', keycap(keysOf(p)['skill' + (i + 1)]), open ? ROLE_NAME[A.role] : null))), open ? pict ? h('div.sight.parch', pict) : null : h('div.sight.parch.shut', h('span.q', '?')), open ? line('배움', '', sayOf(id, 1, i), 1) : h('p.gr.shut', sayOf(id, 0, i)), open ? line('강화', '.up', moreOf(id, 1, i), 2) : h('p.gr'), h('small', `기력 ${costOf(id, i)}${SLOT.once[i] ? ' · 한 전투에 한 번' : ''}`));
  e.addEventListener('mouseenter', () => pict?.play(1, true)); e.addEventListener('mouseleave', () => pict?.draw(1, true)); e.show = () => { if (pict?.isConnected) { pict.draw(1, true); setTimeout(() => pict.isConnected && !e.matches(':hover') && pict.play(1), 260 + i * 300); } }; return e;
}

// ── 쪽 ── [이름, 그림, 한 줄 설명(글 또는 함수), 그림과 글]
const PAGES = {
  world: ['천하', 'ui-crown', () => { const n = CASTLES.filter(c => !c.gate).length; return `성 ${{ 10: '열 곳', 30: '서른 곳', 45: '마흔다섯 곳' }[n] || n + '곳'}을 모두 차지하면 천하통일이에요.`; }, () => [h('div.two.world', h('div.map', miniMap(null, { names: true }), head(`${START_YEAR}년 1월`, `${sidesSay(sides().length)}이 겨뤄요`), h('p.sides' + (sides().length > 9 ? '.many' : ''), sides().map(f => h('span', flag(f, { w: '1.7rem' }), h('b', FACTIONS[f].name), places(CASTLES.filter(c => c.f === f && !c.gate).length)))), foot(WORLD === 'y190' ? '주인 없는 성은 장수 없이 성 사람들이 지켜요. 싸워 이기면 우리 성이 돼요. 길목을 막은 관문은 먼저 빼앗아야 그 너머로 갈 수 있어요.' : say('visit'))), h('div.notes',
    note(ico('ui-castle', '3.6rem'), '성을 눌러 보세요', '지키는 장수와 병사가 보이고, 할 수 있는 일을 고를 수 있어요.'),
    note(ico('ui-date', '3.6rem'), '날이 저절로 흘러요', '언제든 멈출 수 있어요. 멈춘 동안에도 명령할 수 있어요.'),
    note(ico('ui-morale', '3.6rem'), '어느 성으로든 군대를 보내요', '성을 가리키면 가는 길과 걸리는 날이 보여요. 떠날 때 장수마다 병사를 몇 명씩 줄지 정해요.'),
    note(ico('ui-exit', '3.6rem'), '빈 성은 싸우지 않고 빼앗겨요', '떠나기 전에 지킬 장수를 한 명은 꼭 남겨 두세요. 보통과 어려움의 이웃은 장수가 적거나 지쳤거나 떠난 성부터 노려요. 저쪽도 지키지 못할 성은 비우고 물러나요.'),
    note(ico('ui-sound', '3.6rem'), '적이 오면 먼저 알려 줘요', '기다려 지키거나, 도우러 보내거나, 마중 나가 막을 수 있어요.'),
    T.HUNT_PACE ? note(ico('troop-cav', '3.6rem'), '물러나는 적은 뒤쫓을 수 있어요', '싸움에 진 군대는 며칠 동안 길 위에 있어요. 이긴 날 바로 떠나면 대개 따라잡아요. 우리 군대가 졌을 때도 똑같이 쫓겨요.') : null,
    note(ico('ui-letter', '3.6rem'), '추천은 쉬움에서만 해 줘요', '보통과 어려움에서는 어디를 치고 누구를 보낼지 스스로 정해요.'),
    note(ico('ui-gift', '3.6rem'), '서로 치지 않는 이웃도 있어요', '우리가 먼저 그 성을 치면 약속이 깨지고, 저쪽도 우리를 칠 수 있어요.'),
    note(ico('ui-save', '3.6rem'), '저절로 저장돼요', '전투 앞뒤와 판 사이마다 저장돼요. 진 전투는 직전부터 다시 할 수 있어요.')))]],
  fight: ['전투', 'ui-attack', '다섯 구역을 두고 밀고 당겨요. 한 판을 이길 때마다 한 구역 나아가요.', p => {
    const mine = p.ctx.world?.s.player || 'liu', foe = mine === 'cao' ? 'liu' : 'cao', box = h('div.zones'), goal = h('div.goal'), draw = siege => {
      const Z = siege ? [['camp', '우리 진영'], ['plain', '들판'], ['gate', '다리와 성문'], ['street', '성안 거리'], ['hall', '관청']] : [['camp', '우리 본진'], ['hill', '언덕'], ['ford', '여울'], ['forest', '숲'], ['camp', '적 본진']];
      box.replaceChildren(h('div.strip', Z.map(([k, t], i) => h('div.zone' + (i === 2 ? '.start' : ''), scenery(k), h('b', i === 0 ? flag(mine, { w: '1.5rem' }) : i === 4 ? flag(foe, { w: '1.5rem' }) : null, t), i === 2 ? h('em', '여기서 시작해요') : null))), h('div.pushes', h('span', '지면 밀려나요'), svg(arrow(396, 14, 20, 14, 'dim') + arrow(504, 14, 880, 14), '0 0 900 28', 'push'), h('span', '이기면 나아가요')));
      goal.replaceChildren(list('전투에서 이기려면', siege ? '관청까지 밀고 들어가 이기면 성을 얻어요.' : '적 본진까지 밀고 들어가 이겨요.', '적에게 나설 장수가 없으면 이겨요.', siege ? '일곱 판이 끝났을 때 성안에 있으면 성을 얻어요. 아니면 물러나야 해요.' : '일곱 판까지 가면 더 나아간 쪽이 이겨요.', siege ? '성벽에서 화살이 날아와요. 해자는 느려도 걸어서 건널 수 있고, 시간 안에 넘지 못하면 져요.' : null, '밀리는 쪽 병사들이 더 굳세게 버텨요. 밀려도 뒤집을 수 있어요.'));
    };
    const kind = choice([{ v: 0, t: '들판에서' }, { v: 1, t: '성에서' }], p.siege || 0, v => { p.siege = v; draw(v); }, { label: '전투' }); draw(p.siege);
    return [kind, box, h('div.three', list('한 판을 이기려면', '적장을 모두 쓰러뜨리거나, 적의 진영 끝까지 쫓아내요.', '병사는 쓰러질 때까지 싸워요. 병사를 모두 잃어도 장수가 서 있으면 판은 이어져요.', '시간이 다 되면 병사와 장수의 체력이 더 남은 쪽이 이겨요. 비슷하면 비겨요.'), goal, list('다음 장수 고르기', '한 판에 장수 두 명이 함께 나서요. 한 명만 남았으면 혼자 나서요.', '지거나 비기거나 쓰러진 장수는 그 전투에 다시 나오지 못해요.', '이긴 장수가 남아서 이어 싸우면 기세가 붙어요. 쉬게 하면 병사들이 숨을 돌려요. 체력과 기력은 그대로예요.', '쓰러뜨린 적장은 전투에서 이기면 사로잡아요. 달아나는 적장도 벗어나기 전에 쓰러뜨리면 돼요.')),
      h('section.list.duel', head('적장을 상대하려면', '보통과 어려움에서는 적장도 앞일을 내다보며 싸워요'), h('ul', ['적장 둘이 약해진 장수 하나를 함께 노리기도 해요. 화면에 그렇게 나오면 우리 병사 곁으로 물러나거나 다른 장수를 데려오세요.', '무장기를 막 쓴 적장을 치세요. 한동안 다시 쓰지 못해요.'].map(t => h('li', phrase(t))))),
      foot(say('auto', '뻔한 싸움은 맡겨 두어도 돼요.'))];
  }],
  order: ['조작', 'ui-morale', '장수는 둘 다 내가 시킨 대로 움직여요. 병사는 스스로 싸우다가, 명령을 누르면 그때부터 그 명령을 따라요.', p => {
    const { ctx } = p, i = ctx.settings?.seat || 0, K = keysOf(p), row = (keys, name, text) => h('div.ord', h('span.k', keys), h('p', h('b', name), text ? h('span', phrase(text)) : null));
    return [h('div.two.keysheet', h('div',
      h('div.withbtn', head('장수 움직이기'), button('키 바꾸기', async () => { await ctx.open?.('settings', { tab: i }); p.again(); }, { slim: true, feel: 'open' })),
      row([keycap(K.first), keycap(K.second)], '장수 고르기', '화면 위나 아래의 얼굴을 눌러도 돼요. 고르지 않은 장수는 시킨 일을 마치면 그 자리에 서서 닿는 적만 쳐요. 무장기는 쓰지 않아요.'),
      row(cap('오른쪽 클릭'), '달려가기', '그 자리로 달려가요. 누른 채 끌면 커서를 따라가고, 적을 찍으면 쫓아가서 쳐요. 적 병사가 빽빽하면 길이 막히니 돌아가거나 무장기로 뚫으세요.'), row([keycap(K.attack), cap('왼쪽 클릭')], '공격하며 가기', '가다가 만나는 적을 쳐요.'), row(keycap(K.stop), '멈춤', '멈춰 서서 닿는 적만 쳐요.'),
      row(SLOT.key.map((_, n) => keycap(K['skill' + (n + 1)])), '무장기', '누르고 있으면 닿는 곳이 보이고, 떼면 커서 쪽으로 나가요. 누른 채 오른쪽 클릭하면 그만둬요.'), row(keycap(K.dash), '돌진', '커서 쪽으로 돌진해요. 빽빽한 병사 앞에서는 막혀요.'),
      row(keycap(K.auto), '알아서 싸우기', '고른 장수가 앞일을 내다보며 스스로 싸우고 무장기도 써요. 장수마다 따로 켜요. 오른쪽 클릭하면 꺼져요.'), row([cap('화면 끝'), cap('화살표')], '둘러보기', '전장 어디든 볼 수 있어요. 장수의 숫자 키를 누르면 그에게 돌아가요.'), row(keycap(K.lock), '따라보기 켜고 끄기', '끄면 화면이 그 자리에 머물러요.')),
    h('div', head('병사에게 내리는 명령'), h('div.pairs', row(keycap(K.hold), '버티기', '제자리에서 막아요. 창병은 달려드는 말을 잘 막아요.'), row(keycap(K.advance), '전진', '짜 놓은 진을 지키며 함께 나아가요. 오래 버텨요.'), row(keycap(K.charge), '돌격', '저마다 힘껏 달려가 부딪쳐요. 세지만 빨리 지쳐요. 새 명령은 잠깐 뒤에 따라요.'), row(keycap(K.retreat), '물러나기', '뒤로 물러나 적을 끌어들여요. 한 번 더 누르면 달아나요.'), h('div.wide', row(keycap(K.scatter), '흩어지기', say('order.scatter', '사이를 넓게 벌려 무장기에 덜 쓰러져요. 대신 맞붙어 싸우는 힘은 약해져요. 한 번 더 누르면 다시 모여요.')))),
      h('div.slowhead', keycap(K.slow), h('span', '누르고 있으면 싸움이 느려져요. 그동안 숫자를 눌러요.')), h('div.slows', [['scatter', '흩어지기', '무장기에 덜 쓰러져요'], ['gather', '모이기', '힘이 세져요'], ['open', '길 비우기', '가운데를 비워요'], ['front', '앞줄만 전진', '뒷줄은 남아요'], ['withdraw', '전군 철수', '이 전투는 져요']].map(([k, t, d], n) => h('div', { tip: say('order.' + k) || null }, keycap(SLOW_KEYS[n]), svg(ORDER[k], '0 0 80 52', 'm-order'), h('b', t), h('span', d)))),
      h('div.pairs.small_', h('div', head('그 밖에'), row(keycap(K.speed), '빠르기 바꾸기', '두 배, 네 배로 빨라져요.'), row(keycap(K.pause), '메뉴', '싸움을 멈추고 메뉴를 열어요.'), row(cap('휠'), '당기고 밀기', '가까이, 멀리 봐요.')), h('div', head('지도에서'), row(keycap('Space'), '멈추기와 흐르기'), realmOn(ctx.world) ? row(keycap('KeyG'), '외교') : null, row([1, 2, 3].map(n => keycap('Digit' + n)), '날이 흐르는 빠르기'), row(cap('화살표'), '이웃 성으로 옮겨 보기'))))) ];
  }],
  troop: ['병사', 'ui-troops', '화살이 가리키는 쪽에 강해요. 그 병사들을 이끄는 장수도 마찬가지예요. 적의 병종을 보고, 거기에 강한 부대를 맞세우세요.', () => {
    const N = { sword: [230, 66], bow: [392, 318], spear: [68, 318] }, A = arrow(284, 148, 344, 240) + arrow(318, 336, 142, 336) + arrow(116, 240, 176, 148);
    // 전투 화면 위쪽의 병사 줄을 그대로 본뜬 본보기
    const bar = (v, c = '') => h('i' + c, h('u', { style: { transform: `scaleY(${v})` } })), force = h('div.force', { 'aria-hidden': 'true' }, h('b', '84'), h('span', bar(1, '.hi'), bar(.9), bar(1), bar(.45, '.lo')), h('small', '걷는 병사'), h('b', '41'), h('span', bar(.95), bar(.7, '.lo')), h('small', '말 탄 병사'));
    return [h('div.two.wheel', h('div.ringy', svg(A, '0 0 460 410', 'arrows'), Object.entries(N).map(([k, [x, y]]) => h('div.node', { style: { left: `${x / 460 * 100}%`, top: `${y / 410 * 100}%` } }, ico('troop-' + k, '6.2rem'), h('b', TROOP[k].short)))),
      h('div.notes', Object.keys(N).map(k => note(ico('troop-' + k, '4.2rem'), TROOP[k].short, say('troop.' + k), vs(troops(TROOP[k].beats), troops(TROOP[k].weak)))), note(ico('troop-cav', '4.2rem'), '말 탄 병사', say('rider')))),
      h('div.three', list('부대', '병사 스물다섯 명쯤이 한 부대예요. 병사가 많은 장수는 여덟 부대까지 이끌어요.', '모두 쓰러질 때까지 싸워요. 몇 명 남지 않으면 가까운 부대와 함께 싸워요.', '옆과 뒤가 약해요. 적의 옆으로 돌아가 치고, 우리 옆은 비워 두지 마세요.'), list('사기와 기운', '사기는 병사들의 용기예요. 높으면 세게 치고, 낮으면 약해져요. 장수가 곁에서 싸우면 빨리 올라요.', '기운은 병사들에게 남은 힘이에요. 돌격하면 빨리 줄고, 버티거나 물러나 쉬면 돌아와요.'),
        h('section.list', head('전투 화면의 병사 줄'), force, h('ul', h('li', phrase('숫자는 남은 병사, 막대 하나는 한 부대예요.')), h('li', phrase('금빛은 사기가 높은 부대, 주황빛은 사기가 낮은 부대예요.')))),
        list('병종 바꾸기', '진 짜기에서 부대마다 병종을 바꿀 수 있어요. 앞에서 칼방패병이 막고 뒤에서 궁병이 쏘게 해 보세요.', '장수의 제 병종이 아닌 부대는 조금 약해요. 그래도 적과 땅에 맞으면 더 잘 싸워요.'), list('장수가 설 자리', ...say('post', '앞에 서면 먼저 부딪치고, 뒤에 서면 적장이 다가오기 어려워요.').split(/(?<=[.])\s+/), '싸우기 전과 판 사이에 바꿀 수 있어요. 진 짜기에서는 끌어다 놓아요.'))];
  }],
  plan: ['진과 군사기', 'form-bangjin', '싸우기 전과 판 사이에 부대마다 설 자리와 대열을 정해요. 싸우는 동안에는 바꿀 수 없어요.', p => {
    const color = lookOf(p.ctx.world?.s.player || 'liu')?.color || '#2f9a4f', who = [{ id: 'guanyu', troop: 'sword', men: 125 }, { id: 'zhangfei', troop: 'spear', men: 125 }], zone = zoneOf('plain');
    return [h('div.draft', h('figure', h('div.pic', { role: 'img', 'aria-label': '진 짜기 화면에서 궁병 부대를 끌어 옮기는 모습' }), h('figcaption', phrase(`부대를 끌면 옮겨지고, 다른 부대 위에 놓으면 둘이 자리를 바꿔요. 고른 부대의 위아래 손잡이를 끌면 넓어져요. 빈 땅에서 끌면 여러 부대를 함께 골라요. 고른 뒤 오른쪽 버튼으로 땅에 줄을 그으면 그 줄에 늘어서요.`))),
      h('div', head('부대마다 정하는 것'), h('div.shapes', Object.entries(SHAPE).map(([k, [t, d]]) => note(h('i.dots', { html: ART[k] }), t, d))), h('dl.ways', [['병종', '한 부대는 모두 같은 무기를 들어요. 장수의 제 병종이 아닌 부대는 조금 약해요.'], ['간격', '촘촘히 서면 붙어서 잘 버티지만, 화살과 무장기에 더 많이 쓰러져요. 넓게 서면 그 반대예요.'], ...learned(p)].flatMap(([t, d]) => [h('dt', t), h('dd', phrase(d))])))),
    head('밑그림', '그대로 골라 쓰거나, 여기서부터 고쳐 나가요. 다 짠 진은 간직해 두고 다른 싸움에서도 써요'), h('div.drafts', Object.entries(STYLES).map(([k, s]) => h('div.box', thumb({ plan: { style: k }, who, zone, color, w: 11.4, h: 6.8 }), h('b', s.name), h('p', phrase(DRAFT[k]))))),
    head('군사기', '하나만 골라요. 지력이 높은 장수를 한 명 데려가면 화공과 연노, 이간계, 반계가 더 잘 통해요'), h('div.tacts', Object.entries(TACTICS).map(([k, t]) => h('div.box', h('span', tacticPic(k, '2.4rem'), h('b', t.name)), h('p', say('tactic.' + k, `${t.desc}.`)))))];
  }],
  land: ['땅', 'ui-map', '땅마다 유리한 병종이 달라요. 지도에서 싸울 곳의 땅을 미리 볼 수 있어요.', () => [h('div.lands', ['hill', 'ford', 'forest', 'bridge', 'gate', 'street'].map(k => { const T = TERRAIN[k]; return h('div.box', scenery(k), h('div', h('b', T.name), h('p', phrase(say('terrain.' + k, landSay(k)))), h('span.fit', ico('troop-' + T.good, '2rem'), `${TROOP[T.good].short}에게 좋아요`))); }))]],
  skill: ['무장기', 'skill-cheongryong', '장수마다 네 개씩 있는 큰 기술이에요. 쓸 때마다 기력이 들고, 기력은 전투가 끝날 때까지 다시 차지 않아요.', p => {
    const K = keysOf(p), lead = p.ctx.world?.s ? { liu: 'guanyu', cao: 'zhangliao', sun: 'zhouyu' }[p.ctx.world.s.player] || 'guanyu' : 'guanyu', S = kitOf(lead).skills;
    // 함께 쉬는 셋은 전투 화면처럼 한 테 안에, R은 떨어져서
    const box = (t, i) => h('div.box' + (i === 3 ? '.ult' : ''), keycap(K['skill' + (i + 1)]), skillIcon(S[i], '5.4rem'), h('p', h('b', t), i === 3 ? [h('span', SLOT.first[3] ? `판이 시작되고 ${SLOT.first[3]}초 뒤부터` : '판이 시작되면 바로'), h('span', '한 전투에 한 번만')] : null));
    return [h('div.four.duty', h('div.joint', DUTY.slice(0, 3).map(box), h('p.say', `${josa(trioKeys(K), '은/는')} 저마다 한 판에 한 번 써요. 판이 시작되고 ${SLOT.first[0]}초 뒤부터 쓸 수 있고, 하나를 쓰면 나머지는 ${SLOT.cool[0]}초를 다시 기다려요.`)), box(DUTY[3], 3)),
      head('무장기의 종류', `위의 그림은 ${josa(OFFICER[lead].name, '이/가')} 쓰는 무장기예요`), h('div.roles', Object.entries(ROLES).map(([r, id]) => note(skillIcon(id, '3.4rem'), ROLE_NAME[r], say('role.' + r)))),
      h('div.two.wise', list('무장기를 잘 쓰려면', '뭉친 적에게 쓰세요. 흩어진 적에게 쓸 때보다 훨씬 많이 쓰러져요.', '하나를 쓰면 나머지도 한동안 쉬어요. 지금 가장 알맞은 하나를 고르세요.', '기력 막대의 한 칸이 무장기 한 번쯤이에요. 여러 판 싸울 장수라면 아껴 두세요.', '적장 앞을 병사가 막아서면 그 병사부터 베어 내세요.'), list('적의 무장기를 막으려면', '화면 위 적장의 보석이 빛나면 무장기를 쓸 수 있다는 뜻이에요.', say('omen', '적장의 큰 무장기는 떨어질 땅이 먼저 붉게 빛나요. 얼른 벗어나세요. 그사이 적장을 비틀거리게 하면 끊겨요.'), '곧게 날아오는 것은 옆으로 비켜서면 빗나가요.', '붙어서 쓰는 것이 두려우면 병사들 사이로 물러나세요. 병사가 막아서면 쓰지 못해요.', '적장도 하나를 쓰고 나면 한동안 쉬어요. 그때 밀어붙이세요.'))];
  }],
  grow: ['레벨과 포인트', 'ui-arts', `장수는 싸움과 훈련으로 ${LV_MAX}레벨까지 올라요. 병사가 늘고 무장기 포인트가 생겨요.`, () => [
    h('div.box.steps', ladder(), h('p.legend', h('span', h('i.ft'), '걷는 병사'), h('span', h('i.hs'), `말 탄 병사 (${FOOT}명이 넘으면 나머지는 말을 타요)`), h('span', h('i.pt'), '무장기 포인트를 받는 레벨'))),
    h('div.three', list('레벨이 오르면', '이끄는 병사가 5명씩 늘어요. 스물다섯 명이 늘 때마다 부대도 하나 늘어요.', '무력, 통솔, 지력, 정치가 차츰 오르고 기력도 늘어요.'), list('무장기 포인트', '한 번 찍으면 무장기를 배우고, 한 번 더 찍으면 강화해요.', 'Q W E 키의 무장기는 레벨에 상관없이 원하는 것부터 찍어요.', `R 키의 무장기는 ${ULT[0]}레벨부터 배우고 ${ULT[1]}레벨부터 강화해요.`), list('찍는 곳', '성을 눌렀을 때, 장수첩, 1월 화면, 싸우기 전과 뒤의 화면에서 찍을 수 있어요.', '화면을 닫기 전에는 되돌릴 수 있어요.', '새로 등용한 장수의 포인트는 처음부터 다시 찍어요.')),
    head('장수의 네 가지 힘'), h('div.stats', [['str', '무력'], ['lead', '통솔'], ['int', '지력'], ['pol', '정치']].map(([k, t]) => h('div.box', h('b', t), h('p', phrase(say('stat.' + k))))))]],
  arts: ['무장기 모음', 'skill-uiui', '이름난 장수는 저마다 자기만의 무장기를 써요. 다른 장수는 갈래가 같으면 무장기도 같아요.', p => {
    const own = Object.keys(KITS).filter(k => KITS[k].own && OFFICER[k]).sort((a, b) => unseen(p, a) - unseen(p, b)), kits = Object.keys(KITS).filter(k => !KITS[k].own), four = h('div.four'), about = h('div.about'), B = {};
    const show = k => {
      p.kit = k; for (const [x, e] of Object.entries(B)) { e.classList.toggle('on', x === k); e.setAttribute('aria-pressed', x === k); }
      const kit = KITS[k], who = kit.own ? [] : OFFICERS.filter(o => KIT_OF[o.id] === k && !unseen(p, o.id)), cards = kit.skills.map((id, i) => artCard(p, id, i, kit.own ? k : null, k));
      about.replaceChildren(h('b', kit.own ? `${OFFICER[k].name} · ${kit.name}` : kit.name), h('span', kit.desc), who.length ? h('span.fs', who.slice(0, 12).map(o => pic(o.id, { w: '2.9rem', name: false, f: o.f, tip: o.name })), who.length > 12 ? h('small', `외 ${who.length - 12}명`) : null) : h('span.fs')); four.replaceChildren(...cards); requestAnimationFrame(() => cards.forEach(c => c.show()));
    };
    const pick = (k, e) => { e.addEventListener('click', () => { if (p.kit !== k) { show(k); feel.hit(e, 'pick'); } }); B[k] = e; return e; };
    const el = [h('div.shelf', h('div.kinds', { role: 'group', 'aria-label': '갈래' }, kits.map(k => pick(k, h('button.tab', { type: 'button' }, KITS[k].name)))), h('div.owns', { role: 'group', 'aria-label': '이름난 장수' }, own.map(k => unseen(p, k) ? h('div.face.bare.unknown', { style: { '--w': '4.3rem', '--fc': '#4b4137' }, tip: '아직 만나지 못한 사람이에요.' }, h('span.q', '?')) : pick(k, pic(k, { w: '4.3rem', name: false, f: OFFICER[k].f, tip: OFFICER[k].name, onclick: () => {} }))))), about, four, h('p.ar-key', h('i.foe'), '적병', h('i.hit'), '맞은 적병', h('i.dead'), '쓰러진 적병', h('i.ours'), '우리 병사', h('i.more'), '강화하면 넓어지는 곳')];
    show(B[p.kit] ? p.kit : own.find(k => B[k]) || kits[0]); return el;
  }],
  vigor: ['체력', 'ui-heal', '싸우고 난 장수는 쉬어야 해요. 얼굴 아래 막대가 체력이에요.', () => {
    const ex = (id, k, t) => { const days = Math.max(0, Math.ceil((.6 - k) * 150 - 1e-6)); return h('div.box', pic(id, { w: '11rem', f: OFFICER[id].f }), vigor({ k, ready: !days, days }), h('p', t)); };
    return [h('div.shape', ex('zhaoyun', 1, '체력이 가득해요.'), ex('guanyu', .78, '아직 나설 수 있어요.'), ex('zhangfei', .32, '지쳐서 출진할 수 없어요.')), h('div.three', list('줄어들고 차는 법', '전투에서 줄어든 체력은 끝난 뒤에도 그대로예요. 싸우는 동안에는 차오르지 않아요.', '성에 있으면 한 달에 20%씩 차요. 길 위에서는 차지 않아요.', '쓰러졌던 장수는 5%에서 다시 시작해요.'),
      list('지친 장수는', '60%가 안 되면 성을 치러 가거나 길을 막으러 나설 수 없어요.', '성을 지키는 싸움에는 지친 채로도 서요. 그만큼 약해요.', '우리 성끼리 옮기기와 1월의 일은 할 수 있어요. 뒤쪽 성으로 보내 쉬게 하세요.', '적도 똑같아요. 큰 싸움을 막 마친 성을 노려 보세요.'), list('병사는', '쓰러진 병사는 돌아오지 않아요.', '성에 남아 있는 예비병이 달마다 조금씩 늘어요. 1월에 징병을 맡기면 더 모여요.', '출진할 때 예비병을 장수마다 나눠 줘요. 레벨이 높을수록 많이 이끌어요.')), foot('지친 장수의 얼굴 아래에는 며칠 뒤에 나설 수 있는지 붉은 글씨로 적혀요. 큰 싸움 뒤에는 다른 장수를 내보내세요.')];
  }],
  habit: ['버릇', 'ui-officers', '적장에게는 버릇이 있어요. 얼굴 옆 표시를 보고 알맞게 맞서 보세요.', () => [h('div.habits', Object.entries(HABIT).map(([k, H]) => { const [a, b] = say('habit.' + k, `${H.desc}. ${H.gap}`).split(/(?<=[.])\s+/); return h('div.box', h('div.t', habitIcon(k, '4.2rem'), h('p', h('b', H.name), h('span', a))), h('p.gap', h('i', '맞서는 법'), b), h('div.who', OFFICERS.filter(o => o.habit === k && o.f !== 'free').sort((x, y) => (y.famous ? 1 : 0) - (x.famous ? 1 : 0) || y.str + y.int - x.str - x.int).slice(0, 6).map(o => pic(o.id, { w: '5.6rem', f: o.f })))); })), foot(say('again', '똑같은 방법으로 세 번 시작하면 적도 알아채고 대비해요.'))]],
  mark: ['은혜와 원한', 'ui-letter', '장수는 겪은 일을 잊지 않아요. 얼굴 옆 표시로 알 수 있어요.', () => {
    const who = (id, kind) => pic(id, { w: '5.2rem', f: OFFICER[id].f, seals: kind ? [kind] : null });
    return [h('div.marks', [['favor', '목숨을 살려 주거나 풀어 주면 생겨요.', '한 번은 길을 비켜 주기도 하고, 쉽게 우리 편이 돼요.', ['zhangliao', 'guanyu'], '목숨을 구해 준 은혜'], ['grudge', '의형제나 가까운 동료를 베거나 오래 가두면 생겨요. 같은 장수에게 두 번 져도 생겨요.', '그 일을 한 장수를 찾아 달려들어요.', ['lingtong', 'ganning'], '아버지를 잃은 원한'], ['sworn', '형제가 되기로 맹세한 사이예요.', '한 사람을 베거나 오래 가두면 다른 형제가 원한을 품어요.', ['liubei', 'guanyu', 'zhangfei'], '복숭아밭에서 맺은 형제'], ['wish', '장수첩에서 얻고 싶은 장수에게 찍어요.', '그 장수가 싸움에 나오거나 사로잡히면 알려 줘요.', ['machao']], ['fav', '장수첩에서 아끼는 장수에게 찍어요.', '싸움을 맡기거나 베려고 하면 한 번 더 물어봐요.', ['zhaoyun']]].map(([k, a, b, ids, why]) => h('div.box', seal(k, { tip: false }), h('p', h('b', phrase(a)), h('span', phrase(b))), h('div.case', ids.map((id, i) => [i && k !== 'sworn' ? svg(arrow(4, 20, 50, 20, k === 'grudge' ? 'red' : ''), '0 0 56 40', 'to') : null, who(id, k === 'wish' || k === 'fav' ? k : null)])), h('em', why || '')))), foot('한 장수에게 은혜와 원한은 합쳐서 두 개까지 남아요. 장수첩에서 언제 무슨 일이 있었는지 볼 수 있어요.')];
  }],
  captive: ['사로잡은 적장', 'job-persuade', '전투에서 이기면 쓰러뜨린 적장을 어떻게 할지 골라요.', () => [banner('captive'), h('div.fates', [['등용', '登', '바로 우리 장수가 돼요. 무장기 포인트도 처음부터 다시 찍어요.', '처음에는 충성이 낮아요. 거절하면 나머지 가운데 골라요.'], ['석방', '放.k-release', '은혜가 남아요.', '머지않아 다시 적으로 만나요.'], ['가두기', '囚.k-jail', '적이 쓰지 못해요. 1월마다 설득해 볼 수 있어요.', '오래 가두면 의형제나 가까운 동료가 원한을 품어요.'], ['처형', '斬.k-execute', '적의 힘이 바로 줄어요.', '다시는 만날 수 없고, 의형제와 동료가 원한을 품어요.']].map(([t, g, good, bad]) => h('div.box', han(g[0], 'ht' + g.slice(1)), h('b', t), h('dl', h('dt', '얻는 것'), h('dd', phrase(good)), h('dt.bad', '조심할 점'), h('dd', phrase(bad)))))), foot('고르기 전에 누가 고마워하고 누가 원한을 품을지 얼굴로 보여 줘요. 저장한 곳에서 다시 골라도 대답은 같아요.')]],
  year: ['1월', 'ui-winter', '해마다 1월에 장수들에게 한 해 동안 할 일을 맡겨요. 능력이 맞는 장수일수록 잘해요.', () => [banner('january'), h('div.jobs', JOBS.map(j => h('div.box', ico('job-' + j.id, '5.2rem'), h('p', h('b', j.name), h('em', `${josa(j.statName, '이/가')} 높은 장수`), h('span', phrase(first(say('job.' + j.id, j.desc)))))))), foot('충성이 낮은 장수는 1월에 떠날 수 있어요. 이기는 싸움에 데려가고, 장수첩에서 보물을 내려 마음을 붙잡으세요.'), h('div.notes.tomes', [['tome', ico('ui-book', '4.2rem', '書')], ['tally', cover('tally-bow', '4rem')], ['forms', ico('form-bangjin', '3.8rem')]].map(([k, x]) => note(x, LINES.HELP?.name[k] || { tome: '비법서', tally: '병부', forms: '진법서' }[k], say(k))))]],
};

const REALM = realmPages({ list, foot }); Object.assign(PAGES, REALM);      // 성 키우기, 외교
// 왼쪽 차례. 처음 하는 사람은 맨 위의 셋만 보아도 시작할 수 있다. 나머지는 궁금할 때 찾아보는 쪽이라 무엇에 대한 것인지로 묶는다. 여기 없는 쪽은 맨 끝에 붙는다
const GROUPS = [['먼저 볼 것', 'world', 'fight', 'order'], ['싸움', 'troop', 'plan', 'land', 'skill', 'habit'], ['장수', 'grow', 'arts', 'vigor', 'mark', 'captive'], ['나라', 'year', 'folk', 'lords']];
GROUPS.at(-1).push(...Object.keys(PAGES).filter(k => !GROUPS.some(g => g.includes(k, 1))));

let last = 'world';
export function open(host, ctx, params = {}) {
  if (!ctx.world?.s) useWorld(STARTS[0].map);
  const done = once(() => params.done?.()), names = GROUPS.flatMap(g => g.slice(1)).filter(k => PAGES[k] && (!REALM[k] || realmOn(ctx.world))), slips = {}, page = h('div.page.scroll', { role: 'tabpanel' }), p = { ctx, siege: 0, again: () => { if (!s.dead) { go(cur, true); page.querySelector('.withbtn > .btn')?.focus({ preventScroll: true }); } } }; let cur = null;
  const turn = d => { const i = names.indexOf(cur) + d; if (names[i]) { feel.hit(slips[names[i]], 'tab'); go(names[i]); slips[names[i]].focus({ preventScroll: true }); } };
  const s = screen(host, 'help', { over: true, label: '도움말', back: () => done(), key: e => { if (!/^Page(Up|Down)$/.test(e.code)) return false; turn(e.code === 'PageDown' ? 1 : -1); return true; } });
  function go(k, force) {
    if (k === cur && !force) return; const from = names.indexOf(cur), dir = names.indexOf(k) < from ? -1 : 1; cur = last = k; const [t, , d, make] = PAGES[k];
    for (const [n, b] of Object.entries(slips)) { b.classList.toggle('on', n === k); b.setAttribute('aria-selected', n === k); }
    page.className = 'page scroll p-' + k; page.replaceChildren(h('header', h('h2', brushy(t)), h('p', typeof d === 'function' ? d() : d)), ...make(p)); page.scrollTop = 0; if (from >= 0 && !force) feel.turn(page, dir);
  }
  for (const k of names) slips[k] = h('button.tab', { type: 'button', role: 'tab', 'data-k': k, onfocus: () => { if (slips[k].matches(':focus-visible')) go(k); }, onclick: () => go(k) }, ico(PAGES[k][1], '2.2rem'), PAGES[k][0]);
  s.el.append(win('도움말', { han: '指南', veil: false, cls: 'm-guide', onclose: () => done() }, h('div.index', { role: 'tablist', 'aria-label': '차례', 'data-nav': '' }, GROUPS.flatMap(([cap, ...ks]) => { const L = ks.filter(k => slips[k]).map(k => slips[k]); return L.length ? [h('span.cap', { 'aria-hidden': 'true' }, cap), ...L] : []; })), page));
  go(PAGES[params.page] ? params.page : last); slips[cur].focus({ preventScroll: true });
  return { el: s.el, close: s.close };
}
