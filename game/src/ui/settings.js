// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 설정 창. 두 쪽이다: 난이도와 키, 소리와 화면. 바꾸면 바로 저장된다.
//   params.tab: 'both'면 소리와 화면부터, 그 밖에는 난이도와 키부터. done()에는 아무것도 넘기지 않는다.
//   키의 이름과 묶음은 game/store.js(KEY_NAME, KEY_GROUPS, FIXED)에 있다. 오른쪽 클릭과 화살표는 장수와 카메라가 쓰므로 고를 수 없다.
import { h, button, head, win, sfx, feel, josa } from './kit.js';
import { screen, choice, onoff, slider, lock, once, keyName, LEVEL } from './menuparts.js';
import { KEYS, KEY_NAME, KEY_GROUPS, FIXED } from '../game/store.js';

const OK = /^(Key[A-Z]|Digit[01289]|Space|Shift(Left|Right)|Tab|Backquote|Minus|Equal|Comma|Period|Slash)$/;
const no = c => (/^Digit[3-7]$/.test(c) ? '3부터 7까지는 느려진 동안 명령을 고르는 키' : /^Arrow/.test(c) ? '화살표는 카메라를 옮길 때 쓰는 키' : /^(Control|Alt|Meta)/.test(c) ? '윈도우가 함께 쓰는 키라 고를 수 없음' : /^F\d+$/.test(c) ? '맨 윗줄 키는 브라우저가 쓰는 키' : /^(Enter|Backspace|Escape)/.test(c) ? '화면을 고르고 닫을 때 쓰는 키' : '쓸 수 없는 키. 글자나 스페이스만 가능');
const QUALITY = [['high', '높음', '병사와 그림자, 풀까지 모두 또렷함'], ['mid', '보통', '조금 덜 또렷한 대신 더 부드럽게 움직임'], ['low', '낮음', '화면이 끊길 때 알맞음']];
const CURSOR = [['m', '보통'], ['l', '크게'], ['xl', '아주 크게']];

export function open(host, ctx, params = {}) {
  const done = once(() => params.done?.()), S = ctx.settings, tabs = {}, page = h('div.page', { role: 'tabpanel' }), save = () => ctx.saveSettings?.(); let cur = null, wait = null;
  const s = screen(host, 'settings', { over: true, label: '설정', back: () => done(), key: e => { if (!wait) return false; if (!e.repeat) wait(e.code); return true; } });
  // 새 키를 기다리는 동안 다른 곳을 누르면 그만둔다. 오른쪽 단추는 까닭을 알려 준다
  s.on(s.el, 'mousedown', e => { if (!wait) return; if (e.button === 2) { e.preventDefault(); e.stopPropagation(); wait('MouseRight'); } else if (e.button === 0 && !e.target.closest('.m-key.wait')) wait(null); }, true);

  // ── 난이도와 키
  function seatPage() {
    const i = S.seat ?? 0, st = S.seats[i], dd = h('p.d'), how = v => { dd.textContent = LEVEL[v][1] + (ctx.battle && ctx.world ? '. 다음 판부터 달라짐' : ''); };
    const lv = choice(LEVEL.map(([t], v) => ({ v, t })), st.difficulty, v => { st.difficulty = v; ctx.world?.setDifficulty?.(v, i); how(v); save(); }, { label: '난이도' }); how(st.difficulty);
    const msg = h('p.msg', { role: 'status' }), caps = {}, say = (t, bad) => { msg.textContent = t; msg.classList.toggle('bad', !!bad); }, HINT = '바꿀 칸을 누른 다음 새 키 누르기';
    const show = () => { for (const [a, b] of Object.entries(caps)) b.k.textContent = keyName(st.keys[a]); lock(reset, Object.keys(KEYS).every(a => st.keys[a] === KEYS[a]) ? '이미 처음 키 그대로임' : null);
      first.lastChild.replaceChildren(...[[`${keyName(st.keys.first)} ${keyName(st.keys.second)}`, '장수 고르기'], ['오른쪽 클릭', '이동'], [keyName(st.keys.attack), '공격'], [keyName(st.keys.skill1), '무장기'], [keyName(st.keys.dash), '돌진'], [keyName(st.keys.auto), '알아서 싸우기']].map(([k, t]) => h('span', h('i.key', k), t))); };
    function listen(a) {
      wait?.(null); const e = caps[a]; e.el.classList.add('wait'); e.k.textContent = '새 키 누르기'; say(`‘${KEY_NAME[a]}’에 쓸 키 누르기. 다른 곳을 누르면 그만둠`);
      wait = code => {
        const end = () => { wait = null; e.el.classList.remove('wait'); show(); };
        if (code == null || (code === 'Escape' && a !== 'pause')) { end(); say(HINT); if (code) sfx('ui-cancel'); return; }
        if (!OK.test(code) && !(code === 'Escape' && a === 'pause')) { const why = code === 'MouseRight' ? '오른쪽 클릭은 장수를 움직일 때 쓰는 단추' : no(code); say(why, true); feel.deny(e.el, why); return; }
        const old = st.keys[a], other = Object.keys(caps).find(b => b !== a && st.keys[b] === code);
        if (other === 'pause' && code === 'Escape') return end();
        if (other) { st.keys[other] = old; say(`${josa(keyName(code), '은/는')} ${KEY_NAME[other]} 키였음. 서로 바꿔서 ${josa(KEY_NAME[other], '은/는')} 이제 ${keyName(old)}`); } else say(`${josa(KEY_NAME[a], '은/는')} 이제 ${keyName(code)}`);
        st.keys[a] = code; end(); feel.hit(e.el, 'confirm'); if (other) feel.hit(caps[other].el, 'tab', { sound: false }); save();
      };
    }
    const reset = button('처음 키로 되돌리기', () => { st.keys = { ...st.keys, ...KEYS }; show(); for (const b of Object.values(caps)) feel.hit(b.el, 'tab', { sound: false }); say('모든 키를 처음대로 되돌림'); save(); }, { kind: 'ghost', slim: true, feel: 'confirm' });
    const key = a => { const k = h('span.key'), el = h('button.m-key', { type: 'button', 'data-feel': 'open', onclick: () => listen(a) }, h('span', KEY_NAME[a]), k); caps[a] = { el, k }; return el; };
    const first = h('div.first.parch', h('b', '처음이라면 이것만'), h('p'));
    const groups = KEY_GROUPS.map(([title, acts]) => h('section', head(title), h('div.keys', acts.map(key)))), fixed = h('section.fixed', head('늘 같은 조작', '바꿀 수 없음'), h('div.keys', FIXED.map(([t, k]) => h('div.m-key', h('span', t), h('b', k)))), first);
    show(); say(HINT);
    return [h('div.lead', h('h3', '난이도'), lv, dd), h('hr'), h('div.lead', h('h3', '키'), msg, h('span.grow'), reset), h('div.groups', groups, fixed)];
  }

  // ── 소리와 화면
  function bothPage() {
    const V = S.volume, on = (k, t) => slider(t, V[k], v => { V[k] = v; ctx.sound?.volume?.(V); }, () => { save(); if (k !== 'music') sfx('drum-mid'); });
    const test = button('북소리 들어 보기', () => { sfx('drum-big'); s.after(520, () => sfx('officer-clash')); s.after(900, () => sfx('drum-big')); }, { kind: 'ghost', sound: 'none' }); if (!ctx.sound) lock(test, '이 컴퓨터에서 소리를 켜지 못함');
    const row = (t, d, ...ctl) => h('div.opt', h('h3', t), h('div', ctl), d), note = (list, v) => { const p = h('p.d'); p.set = x => { p.textContent = list.find(q => q[0] === x)?.[2] || ''; }; p.set(v); return p; };
    const qd = note(QUALITY, S.quality), quality = choice(QUALITY.map(([v, t]) => ({ v, t })), S.quality, v => { S.quality = v; qd.set(v); save(); }, { label: '그림 품질' });
    const cursor = choice(CURSOR.map(([v, t]) => ({ v, t })), S.cursor || 'm', v => { S.cursor = v; save(); }, { label: '커서 크기' });
    const flip = (k, t, d) => row(t, h('p.d', d), onoff(S[k] !== false, v => { S[k] = v; save(); }, { label: t }));
    let full = null; if (ctx.fullscreen) { full = onoff(!!ctx.full, v => ctx.fullscreen(v), { label: '전체 화면' }); s.on(document, 'fullscreenchange', () => full.set(!!document.fullscreenElement)); }
    return [h('div.halves', h('div', h('section', head('소리'), on('master', '전체'), on('music', '음악'), on('effect', '효과음'), h('div.test', test)), h('section', head('화면'), full ? row('전체 화면', h('p.d', '화면을 꽉 채움'), full) : null, row('그림 품질', qd, quality))),
      h('section', head('눈이 편하게'), row('커서 크기', h('p.d', '화살표가 잘 안 보일 때 크게'), cursor), flip('shake', '흔들림', '무장기가 떨어지거나 말이 부딪힐 때 화면이 떨림'), flip('flash', '번쩍임', '번개와 불꽃이 화면을 밝힘. 눈이 부시면 끄기')))];
  }

  function go(k) { wait?.(null); const first = cur === null, dir = k === 'both' ? 1 : -1; cur = k; for (const [t, b] of Object.entries(tabs)) { b.classList.toggle('on', t === k); b.setAttribute('aria-selected', t === k); } page.replaceChildren(...(k === 'both' ? bothPage() : seatPage()).filter(Boolean)); if (!first) feel.turn(page, dir); }
  const tab = (k, text) => tabs[k] = h('button.tab', { type: 'button', role: 'tab', onclick: () => { if (cur !== k) go(k); } }, text);
  s.el.append(win('설정', { han: '設定', veil: false, cls: 'm-set', onclose: () => done() }, h('div.tabs', { role: 'tablist', 'data-nav': '' }, tab('seat', '난이도와 키'), tab('both', '소리와 화면')), page));
  go(params.tab === 'both' ? 'both' : 'seat'); tabs[cur].focus({ preventScroll: true });
  return { el: s.el, close: s.close };
}
