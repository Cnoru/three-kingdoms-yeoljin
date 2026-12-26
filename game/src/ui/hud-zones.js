// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 다섯 구역의 땅 띠: 왼쪽 끝이 우리 본진, 오른쪽 끝이 적 본진이다. 우리가 지나온 땅은 우리 색, 남은 땅은 적의 색으로 물들고 지금 싸우는 구역에 금테가 놓인다.
//   const s = new ZoneStrip(zones, i => '도움말');  s.el;  s.set(지금 구역, 성문이 부서졌나)
import { h, iconUrl, josa } from './kit.js';
import { TROOP } from '../data/officers.js';
import { TERRAIN } from '../data/world.js';
import { glyph } from './hud-parts.js';

// 관문에서 싸우나. 관문에는 성안 거리도 관청도 없고, 문 너머로 길이 이어진다
export const doorFight = b => b?.kind === 'siege' && !(b.zones || []).some(z => z?.terrain === 'hall');
// 땅 띠의 두 끝에 적는 이름 [우리 쪽, 적 쪽]. folk는 주인 없는 성
//   hunt 물러나는 군대를 따라잡은 싸움: 0 우리가 쫓음, 1 적이 쫓음. 길 위라 본진이 없다
export const endsOf = (b, folk) => (b.hunt === 0 ? ['우리가 온 길', '적의 퇴로'] : b.hunt === 1 ? ['우리 퇴로', '적이 온 길'] : b.kind !== 'siege' ? ['우리 본진', '적의 본진'] : b.attacker === 1 ? [doorFight(b) ? '관문 안쪽' : '우리 관청', '적의 진영'] : ['우리 진영', doorFight(b) ? '관문 너머' : folk ? '성의 관청' : '적의 관청']);
export const zoneName = z => (z?.terrain === 'street' ? '성안' : TERRAIN[z?.terrain]?.name || '들판');
// i번째 구역의 도움말. b는 전투, easy면 어느 병종에 좋은 땅인지까지 말해 준다
export function zoneTip(b, i, easy) {
  const z = b.zones?.[i], T = TERRAIN[z?.terrain] || TERRAIN.plain, f = b.front, E = endsOf(b), L = [`<b>${T.name}</b>${i === f ? ' · 지금 싸우는 곳' : i === 0 || i === 4 ? ` · ${E[i / 4]}` : ''}`, T.desc]; if (z?.up === 0) L.push('우리가 높은 쪽'); if (z?.up === 1) L.push('적이 높은 쪽'); if (easy && T.good) L.push(`${josa(TROOP[T.good].short, '이/가')} 싸우기 좋음`);
  if (i === 4 && i !== f) L.push('여기까지 밀고 가서 이기면 전투에서 이김'); if (i === 0 && i !== f) L.push('여기까지 밀려서 지면 전투에서 짐'); return L.join('<br>');
}
export class ZoneStrip {
  constructor(zones = [], tip) {
    this.key = ''; this.cells = [0, 1, 2, 3, 4].map(i => h('div.h-zone.nohit', { tip: () => tip(i) }, h('i', { style: { backgroundImage: `url("${iconUrl('terrain-' + (zones[i]?.terrain || 'plain'))}")` } }), h('span', zoneName(zones[i]))));
    this.gate = zones.findIndex(z => z?.terrain === 'gate'); this.mark = h('div.h-mark', h('u')); this.el = h('div.h-strip', this.cells, this.mark, h('span.h-camp', glyph('pennon', '1rem')), h('span.h-camp.r', glyph('pennon', '1rem')));
  }
  set(front, broken) {
    const f = Math.max(0, Math.min(4, front ?? 2)), key = f + '|' + !!broken; if (key === this.key) return; const moved = this.key && f !== this.f; this.key = key; this.f = f;
    this.cells.forEach((c, i) => { c.classList.toggle('mine', i < f); c.classList.toggle('foe', i > f); c.classList.toggle('now', i === f); c.classList.toggle('open', !!broken && i === this.gate); }); this.mark.style.transform = `translateX(${f * 100}%)`; this.el.classList.toggle('moved', !!moved);
  }
}
