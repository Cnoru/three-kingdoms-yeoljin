// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 연습 전투가 끝난 뒤: 큰 그림 위에 누가 이겼는지, 오른쪽 판에 판마다 어땠는지 보여 주고 바로 한 번 더 할 수 있게 한다.
// params { result: 전투의 결과, setup: 전투를 만든 자료 }. done('same' 같은 장수로 다시 | 'change' 장수 바꾸기 | 'title' 처음 화면으로)
import { h, button, bar, han, head, sfx, feel, comma } from './kit.js';
import { screen, painting, pic, scenery, brushy, once, count, LEVEL } from './menuparts.js';
import { OFFICER } from '../data/officers.js';
import { TERRAIN } from '../data/world.js';

const name = id => OFFICER[id]?.name || '장수', all = v => (Array.isArray(v) ? v : [v]).map(x => (x && typeof x === 'object' ? x.id : x)).filter(id => OFFICER[id]);
const HOW = { fall: '적장을 쓰러뜨림', rout: '적을 끝까지 쫓아냄', withdraw: '적이 물러남', time: '남은 힘에서 앞섬' }, LOST = { fall: '우리가 쓰러짐', rout: '우리가 쫓겨남', withdraw: '우리가 물러남', time: '남은 힘에서 밀림' };      // 이 글은 적장의 얼굴 옆에 놓이므로 누구의 일인지 함께 적는다

export function open(host, ctx, params = {}) {
  const res = params.result || {}, set = params.setup || {}, win = res.winner ?? -1, Z = set.zones || [], siege = Z.some(z => z.terrain === 'gate'), S = set.sides || [];
  const done = once(v => params.done?.(v)), s = screen(host, 'practiceend', { label: '연습 전투 결과', back: () => done('title') });
  const L = (res.log || []).map((l, i) => { const o = l.off || l.ids || l.officers || l.who || []; return { no: l.no ?? i + 1, who: [all(o[0]), all(o[1])], winner: l.winner === 0 || l.winner === 1 ? l.winner : -1, how: l.how, zone: Z[l.zone ?? 2]?.terrain || 'plain', down: all(l.fallen ?? []) }; }).filter(l => l.who[0].length && l.who[1].length);
  const lost = t => { const had = (S[t]?.troops || []).reduce((a, b) => a + b, 0), q = S[t]?.reserve || 0, left = Object.values((res.troops || [])[t] || {}).reduce((a, b) => a + b, 0); return Math.max(0, Math.round(had + q - left - (res.reserve?.[t] ?? q))); };
  const why = win < 0 ? (res.how === 'empty' ? '양쪽 모두 나설 장수가 남지 않음' : '마지막 판까지 승부가 나지 않음') : win && res.how === 'withdraw' ? '전군 철수' : res.how === 'home' ? (win ? (siege && set.attacker === 1 ? '관청까지 밀림' : '우리 본진까지 밀림') : siege ? (set.attacker === 1 ? '적의 진영까지 밀고 나감' : '관청까지 밀고 들어감') : '적의 본진까지 밀고 들어감') : res.how === 'empty' ? (win ? '우리에게 나설 장수가 남지 않음' : '적에게 나설 장수가 남지 않음') : win ? '마지막 판까지 적이 앞섬' : '마지막 판까지 우리가 앞섬';
  const wins = id => L.filter(l => l.winner >= 0 && l.who[l.winner].includes(id)).length, ours = [...new Set(L.flatMap(l => l.who[0]))].sort((p, q) => wins(q) - wins(p)), top = ours[0] && wins(ours[0]) ? ours[0] : null;
  // 한 판 한 줄: 진 쪽은 어두워지고, 쓰러진 장수에는 이름표가 붙는다
  const men = (l, t) => h('div.men.s' + t + (l.winner < 0 ? '' : l.winner === t ? '.won' : '.down'), l.who[t].map(id => { const fell = l.down.length ? l.down.includes(id) : l.winner === 1 - t && l.how === 'fall'; return h('div', pic(id, { w: '3.7rem', name: false, flip: !!t }), h('p', h('b', name(id)), fell ? h('span', '쓰러짐') : null)); }));
  const bout = (l, i) => h('li', { style: { '--i': i } }, h('div.no', scenery(l.zone), h('b', `${l.no}판`), h('span', TERRAIN[l.zone]?.name || '')), men(l, 0), h('i.vs', '대'), men(l, 1), h('div.how' + (l.winner < 0 ? '' : l.winner ? '.lost' : '.won'), h('b', l.winner < 0 ? '비김' : l.winner ? '짐' : '이김'), l.winner < 0 ? null : h('span', (l.winner ? LOST : HOW)[l.how] || '')));
  const word = win === 0 ? '승리' : win === 1 ? '패배' : '무승부', again = button('같은 장수로 다시', () => done('same'), { kind: 'main', big: true, key: 'Enter', feel: 'grand' }); again.dataset.main = '';
  const max = Math.max(lost(0), lost(1), 1), loss = (k, t, c) => h('div', h('span', k), bar(lost(t) / max, c, { h: '.8rem' }), h('b.num', `${comma(lost(t))}명`)), best = top ? h('div.best', pic(top, { w: '5.4rem', name: false }), h('p', h('i.seal', '일등 공신'), h('b', name(top)), h('span', `${count(wins(top), '판')} 이김`))) : null;
  s.el.append(painting(win === 1 ? 'events/defeat' : 'events/march'), h('div.dusk'),
    h('div.cry' + (win === 1 ? '.lost' : win === 0 ? '.won' : ''), h('div.band', han(win === 1 ? '敗' : win === 0 ? '勝' : '和'), h('h1', { 'aria-label': word }, [...word].map((c, i) => h('span', { 'aria-hidden': 'true', style: { '--t': `${160 + i * 90}ms` } }, brushy(c))))), h('p.why', why), h('p.where', `연습 전투 · ${siege ? '성' : TERRAIN[Z[2]?.terrain]?.name || '들판'}에서 ${set.per > 1 ? '두' : '한'} 명씩 · 레벨 ${set.lv || S[0]?.officers?.[0]?.lv || 1} · ${LEVEL[set.difficulty ?? 1]?.[0] || '보통'}`)),
    h('div.sheet', h('div.panel', L.length ? [head('판마다', '왼쪽이 우리 편'), h('ol.bouts' + (set.per > 1 ? '.two' : ''), L.map(bout))] : null, h('div.sum', best, h('div.loss', head('잃은 병사'), loss('우리', 0, 'var(--red)'), loss('적', 1, '#c9a45c')))),
      h('div.act', button('처음 화면으로', () => done('title'), { kind: 'ghost', key: 'Escape', feel: 'cancel' }), button('장수 바꾸기', () => done('change'), { feel: 'open' }), again)));
  sfx(win === 0 ? 'crowd-cheer' : win === 1 ? 'lose' : 'gong'); s.after(300, () => s.focus(again)); if (best) s.after(900, () => feel.hit(best, 'got', { sound: false }));
  return { el: s.el, close: s.close };
}
