// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 싸움 앞뒤의 작은 조각: 장수가 설 자리(앞, 뒤)와 군사기의 그림. 전투 준비, 판 사이, 연습 전투, 전투 실험장, 도움말이 함께 쓴다. 모습은 ranks.css(.rk-)
//   postIs(off)  'front'나 'rear'. 정한 적이 없으면 그 장수의 버릇대로
//   postTag(off, fn)  '앞'이나 '뒤' 조각. fn이 있으면 누를 때마다 바뀐다. tag.turn(post)로 글자를 고친다
//   tacticPic('hwagong', '3rem')  군사기의 그림
import { h, han, josa, tip } from './kit.js';
import { OFFICER } from '../data/officers.js';
import { postOf } from '../data/kits.js';
import * as P from './hud-parts.js';

await P.css('ranks.css');      // 도움말과 연습 전투는 hud.css보다 먼저 뜰 수 있다: 모습이 실린 뒤에 그리게 기다린다
const nameOf = id => OFFICER[id]?.name || '장수';
export const postIs = off => off?.post || postOf(off?.id);
const POST = { front: ['앞', '먼저 부딪침'], rear: ['뒤', '적이 닿기 어려움'] };

const postTip = (off, p, can) => `<b>${josa(nameOf(off.id), '은/는')} 병사들 ${POST[p][0]}에 섬</b><br>${p === 'front' ? '앞줄보다 먼저 적과 부딪침' : '적장이 다가오기 어려움. 병사가 많이 줄면 앞으로 나섬'}${can ? `<br>누르면 ${p === 'front' ? '뒤로' : '앞으로'}` : ''}`;
export function postTag(off, fn) {
  let p = postIs(off); const e = h(fn ? 'button.rk-post' : 'span.rk-post', fn ? { type: 'button', tabIndex: 0, 'data-feel': 'step', onclick: x => { x.stopPropagation(); fn(p === 'front' ? 'rear' : 'front', x); } } : {});
  e.turn = v => { p = v; e.textContent = POST[p][0]; e.classList.toggle('back', p === 'rear'); e.setAttribute('aria-label', `${nameOf(off.id)}의 자리: ${POST[p][0]}`); }; e.turn(p); tip(e, () => postTip(off, p, !!fn)); return e;
}

// 그림이 아직 없는 군사기는 한자 한 글자로 대신한다
const SIGN = { igan: '離', simmyeon: '伏' };
export const tacticPic = (k, w) => P.pic('tactic-' + k, w, () => h('span.rk-sign', han(SIGN[k] || '計')));
