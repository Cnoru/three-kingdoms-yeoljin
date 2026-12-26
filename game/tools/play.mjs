// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 게임을 실제로 눌러 보는 시험 도구. 화면 없는 Edge에서 진짜 그래픽카드로 돌린다.
//   import { start, sleep } from '../game/tools/play.mjs';
//   const g = await start('?world=liu', { out: '찍은 화면을 둘 폴더', name: 'a' });
//   await g.on('map');            그 화면(src/ui의 이름)이 열릴 때까지 기다린다
//   await g.tap('출진하기');       글자가 든 단추를 진짜 마우스로 누른다
//   await g.fight();              전투가 시작될 때까지 기다리고, 두 장수 모두 알아서 싸우게 한다. await g.fight({ auto: false }) 켜지 않는다
//   await g.key('KeyC');  await g.mouse('move', 900, 500);  await g.shot('이름');  await g.eval('app.world.s.year');
//   console.log(await g.names(), await g.fps(1500), await g.text());  await g.end();   콘솔 문제를 모두 알려 주고 닫는다
// 저장은 잠깐 쓰는 폴더에 한다(진짜 저장 폴더 game/saves를 건드리지 않는다). 저장을 이어 쓰려면 saves: 폴더.
// 웹에 올린 게임을 눌러 보려면 환경 변수 SAMGUKJI_AT에 그 주소를 적는다(https://이름.github.io/저장소/game/). 그때는 서버를 띄우지 않는다
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { openPage } from './shot.mjs';
import { startServer } from './serve.mjs';

export const sleep = ms => new Promise(r => setTimeout(r, ms));
const FIND = `(t,exact)=>{const all=[...document.querySelectorAll('button,[role=button],.pick,.tab,[tabindex="0"],a,input[type=checkbox],label')].filter(e=>e.getClientRects().length&&!e.closest('[inert]')); const f=e=>(e.innerText||e.value||e.getAttribute('aria-label')||'').replace(/\\s+/g,' ').trim(); return all.find(e=>f(e)===t)||(!exact&&all.find(e=>f(e).includes(t)))||null}`;

export async function start(q = '', { w = 1920, h = 1080, name = 'p', out, saves, limit = 170, root } = {}) {
  const dir = saves || fs.mkdtempSync(path.join(os.tmpdir(), 'tk-play-')), at = process.env.SAMGUKJI_AT, srv = at ? { url: at.replace(/\/$/, ''), close() {} } : await startServer(0, { saves: dir, ...(root ? { root: path.resolve(root) } : {}) }), page = await openPage(srv.url + '/' + q, { w, h });
  const folder = path.join(out || path.join(os.tmpdir(), 'tk-shots'), name), t0 = Date.now(); let n = 0, ended = false; fs.mkdirSync(folder, { recursive: true });
  const g = {
    page, srv, dir, sleep, eval: js => page.eval(js), until: (js, ms = 20000) => page.until(js, ms), key: (c, t, hold) => page.key(c, t, hold), mouse: (...a) => page.mouse(...a), fps: ms => page.fps(ms),
    async shot(label) { const f = path.join(folder, `${String(++n).padStart(2, '0')}-${label}.jpg`).replace(/\\/g, '/'); await page.shot(f, { quality: 86 }); console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}초] ${f}`); return f; },
    async tap(t, { exact = false, wait = 8000 } = {}) {
      const ok = await page.until(`(${FIND})(${JSON.stringify(t)},${exact})`, wait); if (!ok) { console.log('못 찾음:', t, '| 지금 화면:', await g.names()); await g.shot('missing'); throw new Error('단추 없음: ' + t); }
      const r = await page.eval(`(()=>{const e=(${FIND})(${JSON.stringify(t)},${exact}); e.scrollIntoView({block:'nearest'}); const b=e.getBoundingClientRect(); return {x:b.left+b.width/2,y:b.top+b.height/2,off:!!e.disabled}})()`);
      await page.mouse('click', r.x, r.y); console.log('누름:', t, r.off ? '(막혀 있음)' : ''); return r;
    },
    // 전투가 시작될 때까지 기다린다. 오류로 처음 화면에 돌아가면 바로 멈춘다. 우리 장수 둘은 시킬 때까지 서 있으므로, 스스로 싸우게 두는 시험이면 알아서 싸우기를 켠다(손으로 모는 시험은 g.fight({ auto: false }))
    async fight({ ms = 40000, auto = true } = {}) { const bad = `document.body.innerText.includes('문제가 생겨')`; await page.until(`window.app?.view?.mode==='fight'||${bad}`, ms); if (!(await page.eval(`window.app?.view?.mode==='fight'`))) throw new Error('전투가 시작되지 않았어요'); if (auto) await g.auto(true); },
    auto: on => page.eval(`[0,1].map(k=>!!app.fight?.ctl.setAuto?.(k,${!!on}))`),
    names: () => page.eval(`(window.app?.stack||[]).map(s=>s.name).join('>')+' | '+[...document.querySelectorAll('button')].filter(e=>e.getClientRects().length).map(e=>e.innerText.replace(/\\s+/g,' ').trim()).slice(0,60).join(' / ')`),
    on: (name, ms = 20000) => page.until(`window.app&&app.stack.some(s=>s.name===${JSON.stringify(name)})`, ms), text: (max = 4000) => page.eval(`document.body.innerText.slice(0,${max})`),
    bad: () => page.logs.filter(l => ['error', 'exception', 'warning', 'assert'].includes(l[0])).map(l => l[0] + ': ' + String(l[1]).slice(0, 500)),
    async end(code = 0) { if (ended) return; ended = true; clearTimeout(kill); const b = g.bad(); console.log(b.length ? `콘솔 문제 ${b.length}개:\n` + [...new Set(b)].slice(0, 25).join('\n') : '콘솔 문제 없음'); await page.close(); srv.close(); if (!saves) fs.rmSync(dir, { recursive: true, force: true }); process.exit(code); },
  };
  const kill = setTimeout(async () => { console.log('제한 시간이 지났어요'); try { await g.shot('limit'); } catch { /* 찍지 못함 */ } await g.end(2); }, limit * 1000);
  for (const ev of ['uncaughtException', 'unhandledRejection']) process.once(ev, async e => { console.log('실패:', String(e?.message || e).slice(0, 500)); try { await g.shot('error'); console.log(await g.names()); } catch { /* 찍지 못함 */ } await g.end(1); });
  return g;
}
