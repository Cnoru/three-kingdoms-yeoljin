// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 싸움의 앞뒤 화면(전투 준비, 전투 결과, 포로)이 함께 쓰는 부품. 모습은 fightparts.css(.ft-)에 있다. hud-parts.js의 그림 조각(span.gl, span.pic)은 hud.css가 모습을 정하므로 함께 기다린다.
//   stage(host, 'pb', ['prebattle.css'], 자식…)  화면을 세운다. 스타일이 모두 실린 다음에 보인다
//   hero(id, { f, w, foe, tag, sub })  세력 색 테를 두른 큰 초상과 검은 문패      stat('병사', .8, '245', 색)  이름, 막대, 숫자 한 줄
//   life(world.vigorOf의 값)  체력 한 줄      act('戰', '직접 싸우기', '설명', fn, { key, kind })  한자 조각이 붙은 큰 결정 단추
//   stamp('勝', 'red')  화면에 남는 큰 도장      warns([{ who:[id], text, mark }])  물음창 안의 걱정거리 목록
//   dot(글)  마침표가 없으면 붙인다(개조식 글을 이어 적을 때)
import { h, button, bar, face, flag, han, initKit } from './kit.js';
import { css as worldCss, nameOf, vigorTip, FACTIONS } from './worldparts.js';
import * as P from './hud-parts.js';

export function stage(host, cls, sheets, ...kids) {
  const el = h('div.screen.wd.' + cls, { style: { visibility: 'hidden' } }, ...kids); let on = false;
  const go = () => { if (on) return; on = true; el.style.visibility = ''; el.classList.add('in'); };
  Promise.all([worldCss(), initKit(), P.css('hud.css'), P.css('fightparts.css'), ...sheets.map(P.css)]).then(go); setTimeout(go, 1500); host.append(el); return el;
}

// 세력의 깃발. 주인 없는 성에는 세력의 글자가 없다. 빈 네모는 그림이 빠진 것처럼 보여, 그 성을 지키는 성 사람의 뜻으로 民을 적는다
export const banner = (f, o) => { const e = flag(f, o); if (f === null) e.textContent = '民'; return e; };
export const colorOf = f => FACTIONS[f]?.color || '#7a6547';
export const pct = k => Math.max(k > 0 ? 1 : 0, Math.round(k * 100)) + '%';
export const LIFE = '#79a854';
export const dot = t => !t || /[.!?…]$/.test(t) ? t || '' : t + '.';

export const hero = (id, { f, w = '15rem', foe = false, tag, sub, seals, tip } = {}) => h('div.ft-hero' + (foe ? '.foe' : ''), { 'data-id': id, tip, style: { '--fc': colorOf(f), '--w': w } },
  face(id, { w, f, flip: foe, name: false, seals }), tag ? h('span.tg', tag) : null, h('div.pl', flag(f, { w: '2.5rem' }), h('div', h('b', nameOf(id)), h('small', sub || FACTIONS[f]?.name || ''))));

export const stat = (name, v, text, color, o = {}) => h('div.ft-st' + (o.low ? '.low' : '') + (o.cls ? '.' + o.cls : ''), { tip: o.tip }, h('span', name), bar(v, color, { rev: o.rev, h: o.h }), h('b', text));
// 체력. 60%가 안 되면 붉다: 성을 지키는 싸움에는 나설 수 있지만 치러 나가지는 못한다
export const life = (v, o = {}) => stat(o.word || '체력', v.k, pct(v.k), v.ready ? LIFE : 'var(--bad)', { low: !v.ready, tip: () => vigorTip(v), ...o });

export function act(ch, title, desc, fn, o = {}) { const b = button(h('span.tx', h('b', title), h('small', desc)), fn, { ...o, han: ch }); b.classList.add('ft-act'); return b; }

export const stamp = (ch, tone = 'red') => h('div.ft-stamp.' + tone, { 'aria-hidden': 'true' }, han(ch));

export const warns = list => h('div.ft-warns', list.map(x => h('div' + (x.tone ? '.' + x.tone : ''), x.who?.length ? h('span.fs', x.who.slice(0, 5).map(id => face(id, { w: '3.2rem', name: false, f: x.f }))) : null, h('p', x.text), x.mark || null)));
