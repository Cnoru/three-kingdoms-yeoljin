// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 멈춤 메뉴. 싸우는 중(hud)과 판 사이(pick)가 함께 쓴다. 모습은 hud.css의 .h-pause.
// 전투를 이끄는 쪽이 .veil을 보면 Esc를 넘겨받지 않으므로 여기서는 .veil을 쓰지 않는다.
//   items: [{ text, sub, icon 'ui-settings'처럼 적은 놋쇠 그림 이름, alt 그림이 없을 때의 기호, fn, red }]   back: 바깥을 누르거나 뒤로 갈 때   at: 처음 고를 줄
import { h, plaque, hideTip, feel } from './kit.js';
import { glyph } from './hud-parts.js';
import { glyph as brass, hasGlyph } from './worldink.js';
import { mic } from './mapicons.js';

// 지도의 차림 단추와 같은 놋쇠 그림. 없는 이름이면 싸움 화면의 기호로 그린다
const mark = x => (x.icon === 'ui-troops' ? mic('boot', '2rem') : x.icon && hasGlyph(x.icon.slice(3)) ? brass(x.icon.slice(3), '2rem') : glyph(x.alt || 'play', '2rem'));

export function pauseMenu(host, items, back, at = 0) {
  hideTip(); const born = performance.now(), list = items.filter(Boolean).map((x, i) => h('button.it' + (x.red ? '.red' : ''), { type: 'button', style: { '--i': i }, 'data-feel': x.red ? 'open' : i ? 'open' : 'confirm', onclick: () => x.fn(), onmousemove: e => { if (!(e.movementX || e.movementY) || performance.now() - born < 160) return; el.classList.remove('still'); if (document.activeElement !== e.currentTarget) e.currentTarget.focus({ preventScroll: true }); } }, mark(x), h('b', x.text), x.sub ? h('small', x.sub) : null));
  const el = h('div.h-pause.nohit.still', { onclick: e => { if (e.target === el) back?.(); }, onmousedown: e => { if (e.target === el || !e.target.closest('button')) e.preventDefault(); } }, h('section.win', { role: 'dialog', 'aria-modal': 'true', 'aria-label': '잠시 멈춤' }, plaque('잠시 멈춤', '暫停'), list));
  host.append(el); (list[at] || list[0]).focus({ preventScroll: true }); feel.say('ui-open');
  const go = i => { list[i].focus({ preventScroll: true }); feel.hover(list[i]); };
  let shut = false; return {
    // 싸움으로 돌아갈 때는 닫히는 소리와 함께 살짝 줄며 사라진다. quiet: 곧바로 다른 화면으로 넘어갈 때(그 화면이 제 소리를 낸다)
    el, close(quiet) { if (shut) return; shut = true; hideTip(); if (quiet) return el.remove(); feel.say('ui-close'); el.inert = true; el.classList.add('bye'); setTimeout(() => el.remove(), 130); },
    // 위아래 키로 옮겨 다닌다. 처리했으면 true
    key(e) { const i = list.indexOf(document.activeElement), d = e.code === 'ArrowDown' || (e.code === 'Tab' && !e.shiftKey) ? 1 : e.code === 'ArrowUp' || e.code === 'Tab' ? -1 : 0; if (d) { go(i < 0 ? 0 : (i + d + list.length) % list.length); return true; } if (e.code === 'Enter' || e.code === 'NumpadEnter') { if (!e.repeat) list[Math.max(0, i)].click(); return true; } return false; },
  };
}
