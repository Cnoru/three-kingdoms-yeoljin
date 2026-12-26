// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 전투 실험장에서 싸우는 동안 오른쪽에 뜨는 작은 판. 규칙을 싸우면서 켜고 끄고(b.lab을 바로 고친다), 우리 무장기가 몇 번 나가 몇 명을 쓰러뜨렸는지 보여 준다.
//   open(host, ctx, { battle, again, back }) → { el, update(dt), close() }   again 처음부터 다시, back 실험장으로
import { h, button, tip } from './kit.js';
import { onoff, skillIcon } from './menuparts.js';
import { SKILLS } from '../data/skills.js';
import * as P from './hud-parts.js';

P.css('lab.css');
let folded = false;                                               // 접어 두면 다음 판에도 접힌 채로 있다

export function open(host, ctx, { battle: b, again, back }) {
  const L = b.lab, rows = [], rule = (k, name, about, both = true) => { const e = h('div.r', { tip: about }, h('span', name), [0, 1].map(t => (both || t ? onoff(L[k][t], on => { L[k][t] = on; }, { label: `${t ? '적' : '우리'} ${name}` }) : h('i')))); return e; };
  const cnt = h('div.cnt'), arrow = h('span', folded ? '펼치기' : '접기'), el = h('aside.lb-hud.nohit' + (folded ? '.shut' : ''), { 'aria-label': '전투 실험장', onmousedown: e => e.preventDefault() },
    h('header', h('b', '전투 실험장'), h('button', { type: 'button', tabIndex: -1, 'data-feel': 'toggle', onclick: () => { folded = el.classList.toggle('shut'); arrow.textContent = folded ? '펼치기' : '접기'; } }, arrow)),
    h('div.r.hd', h('span'), h('span', '우리'), h('span', '적')), rule('free', '기다림 없음', '무장기를 쉬는 시간과 기력 없이 몇 번이든 씀'), rule('safe', '체력 그대로', '장수의 체력이 줄지 않음'), rule('still', '가만히 서 있기', '움직이지도 때리지도 않음'), cnt,
    h('div.act', button('처음부터', () => again?.(), { slim: true, feel: 'confirm', tip: '같은 구성으로 처음부터 다시 싸움' }), button('실험장으로', () => back?.(), { slim: true, kind: 'ghost', feel: 'cancel', tip: '구성을 고치러 돌아감' })));
  for (const x of el.querySelectorAll('button')) x.tabIndex = -1; host.append(el);

  // 우리 무장기의 성적: 마지막으로 쓴 것 몇 명, 한 번에 평균 몇 명. 새로 나간 줄은 잠깐 밝아진다
  let round = null, seen = -1, T = 0; const line = new Map();
  function count() {
    const r = b.round; if (!r) return; if (r !== round) { round = r; seen = -1; line.clear(); cnt.replaceChildren(h('p.none', '무장기를 쓰면 여기에 쓰러뜨린 수가 나옴')); } let sum = 0; for (const q of r.skillLog) sum += 1 + q.n * 7 + (q.d || 0); if (sum === seen) return; seen = sum;
    const S = new Map(); for (const q of r.skillLog) if (q.team === 0) { const k = q.o * 10 + q.slot, s = S.get(k) || { k, id: q.id, uses: 0, fell: 0, last: 0, hit: 0 }; s.uses++; s.fell += q.n; s.last = q.n; s.hit += q.d || 0; S.set(k, s); }
    for (const s of [...S.values()].sort((x, y) => x.k - y.k)) {
      let e = line.get(s.k); if (!e) { cnt.querySelector('.none')?.remove(); e = { n: h('span.n'), a: h('span.a') }; e.el = h('p', skillIcon(s.id, '1.6rem'), h('b', SKILLS[s.id].name), e.n, e.a); tip(e.el, () => e.tip); line.set(s.k, e); cnt.append(e.el); }
      e.tip = `<b>${SKILLS[s.id].name}</b><br>${s.uses}번 써서 모두 ${s.fell}명${s.hit >= 1 ? `<br>적장에게 준 피해 ${Math.round(s.hit)}` : ''}`; e.n.textContent = `${s.last}명`; e.a.textContent = s.uses > 1 ? `평균 ${(s.fell / s.uses).toFixed(1)}` : ''; if (e.uses !== s.uses) { e.uses = s.uses; e.el.classList.remove('hit'); void e.el.offsetWidth; e.el.classList.add('hit'); setTimeout(() => e.el.classList.remove('hit'), 900); }
    }
  }
  return { el, update(dt) { if ((T += dt) < .15) return; T = 0; count(); }, close() { el.remove(); } };
}
