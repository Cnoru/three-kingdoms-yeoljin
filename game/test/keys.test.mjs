// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 글쇠는 맨 위의 화면만 받는다. 진짜 연습 전투와 실험장 위에 진짜 진 짜기를 띄우고 글쇠를 누른다(브라우저 없이, test/dom.mjs).   node --test test/keys.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { host, press, tick } from './dom.mjs';

const pages = { practice: await import('../src/ui/practice.js'), lab: await import('../src/ui/lab.js'), planpage: await import('../src/ui/planpage.js') };
// main.js의 app.open처럼: 화면을 열고, done을 부르면 닫는다
const settings = {}, ctx = { settings, saveSettings() {}, toast() {}, seat: () => ({ difficulty: 1 }), open: (name, p = {}) => new Promise(ok => { let hd = null; hd = pages[name].open(host, ctx, { ...p, done: v => queueMicrotask(async () => { (await hd)?.close?.(); ok(v); }) }); }) };
const plans = () => host.querySelectorAll('.pl.screen').length, first = E => { E.pick([E.placed.squads[0].k * 8 + E.placed.squads[0].slot]); window.__plan.board.picked?.(); }, spot = E => JSON.stringify(E.placed.squads[0]);

for (const [name, cls, open] of [['practice', '.m-practice', () => press('KeyF')], ['lab', '.m-lab', () => host.querySelector('.m-lab .pl-card.on').click()]]) test(`${name} 위의 진 짜기: 글쇠는 진 짜기만 받는다`, async () => {
  let left = 0; ctx.open(name).then(() => left++); await tick(); const here = () => !!host.querySelector(cls); assert.ok(here(), '화면이 열림');
  open(); await tick(); assert.equal(plans(), 1, '진 짜기가 열림'); const E = window.__plan.edit; first(E); const was = spot(E); for (const k of ['ArrowUp', 'ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowDown']) press(k); assert.notEqual(spot(E), was, '화살표가 부대를 옮김');
  press('KeyF'); await tick(); assert.equal(plans(), 1, 'F가 하나 더 열지 않음'); press('Escape'); await tick(); assert.deepEqual([here(), plans(), E.sel.size, left], [true, 1, 0, 0], 'Esc는 먼저 고른 것을 놓음');
  press('Enter'); await tick(); assert.deepEqual([here(), plans(), left], [true, 0, 0], 'Enter는 진만 정하고 돌아옴'); open(); await tick(); assert.equal(plans(), 1, '다시 열림'); press('Escape'); await tick(); assert.deepEqual([here(), plans(), left], [true, 0, 0], 'Esc로 진 짜기만 닫힘');
  press('Escape'); await tick(); assert.deepEqual([here(), left], [false, 1], '돌아온 화면은 다시 글쇠를 받음');
});
