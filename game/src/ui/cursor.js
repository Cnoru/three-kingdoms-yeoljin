// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 우리 커서를 게임의 모든 화면에 입힌다. 모습과 규칙은 cursor.css에 있다.
//   initCursor(설정의 크기)   한 번만 부른다(main.js의 준비 단계)      cursorSize('m' | 'l' | 'xl')   설정에서 크기를 바꿀 때
// cursor.css는 모든 요소의 커서를 물려받게 하므로, 다른 파일에 적힌 cursor: pointer 같은 줄은 그대로는 듣지 않는다.
// 그래서 스타일시트를 읽어 그 줄마다 같은 요소에 우리 그림을 입히는 줄을 만든다. 나중에 읽히는 파일(화면마다 따로 연다)도 지켜보다가 더한다.
const KIND = { pointer: 'hand', help: 'hand', grab: 'grab', move: 'grab', 'all-scroll': 'grab', grabbing: 'grabbing', 'not-allowed': 'no', 'no-drop': 'no', default: 'arrow', auto: 'arrow', text: 'text', crosshair: 'aim' };
const NAMES = ['arrow', 'hand', 'attack', 'target', 'aim', 'no', 'grab', 'grabbing', 'text'], seen = new WeakSet();
let out = null;

// 규칙 하나하나에서 커서를 정한 줄을 찾아 [자리, 우리 이름]으로 모은다. @media와 @supports 안도 본다
export function collect(rules, wrap = '', to = []) {
  for (const r of rules) {
    const c = r.style?.cursor; if (c && r.selectorText) { const k = KIND[c.trim()]; if (k) to.push([wrap, r.selectorText, k]); }
    if (r.cssRules?.length && !r.selectorText && !/keyframes/i.test(r.constructor?.name || '')) collect(r.cssRules, r.conditionText ? `${wrap}@${r.constructor.name.includes('Media') ? 'media' : 'supports'} ${r.conditionText}{` : wrap, to);
  }
  return to;
}
export const line = ([wrap, sel, k]) => `${wrap}${sel}{cursor:var(--c-${k})!important}${'}'.repeat((wrap.match(/\{/g) || []).length)}`;

function scan() {
  let add = ''; for (const s of document.styleSheets) {
    if (seen.has(s) || s.ownerNode === out || s.href?.endsWith('/cursor.css')) continue; let rules; try { rules = s.cssRules; } catch { continue; } if (!rules?.length) continue;
    seen.add(s); add += collect(rules).map(line).join('\n') + '\n';
  }
  if (add.trim()) out.textContent += add;
}
export function cursorSize(n) { const e = document.documentElement; if (n === 'l' || n === 'xl') e.dataset.cursize = n; else delete e.dataset.cursize; }
export function initCursor(size) {
  cursorSize(size); if (out) return; out = document.createElement('style'); out.id = 'curauto'; document.head.append(out);
  const w = document.createElement('div'); w.id = 'curwarm'; w.setAttribute('aria-hidden', 'true'); for (const n of NAMES) { const i = document.createElement('i'); i.dataset.c = n; w.append(i); } document.body.append(w); scan();
  // 새로 붙는 스타일시트: 다 읽히면(load) 한 번 더 본다
  const later = n => { if (n.tagName === 'LINK' && n.rel === 'stylesheet') n.addEventListener('load', scan, { once: true }); else if (n.tagName === 'STYLE' && n !== out) scan(); };
  document.querySelectorAll('link[rel=stylesheet]').forEach(n => { if (!n.sheet) later(n); }); new MutationObserver(L => { for (const m of L) m.addedNodes.forEach(n => { if (n !== out && n.parentNode !== out) later(n); }); scan(); }).observe(document.head, { childList: true });
}
