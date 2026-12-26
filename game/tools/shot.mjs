// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 실제 그래픽카드로 게임 화면을 띄워 찍고 조작해 보는 도구. 설치가 필요 없다.
// 환경 변수 SAMGUKJI_SOFT=1이면 그래픽카드를 쓰지 않는다. 아주 느리지만 모양과 주소는 똑같이 확인할 수 있다
// 예: node tools/shot.mjs --url /dev/units.html --out a.png --wait "window.__ready" --w 1600 --h 900
// 여러 단계: --steps steps.json  (배열: {do:'wait',ms} {do:'until',js,timeout} {do:'eval',js} {do:'shot',out}
//   {do:'key',code:'KeyW',type:'down'|'up'|'press',hold:ms} {do:'mouse',type:'move'|'down'|'up'|'click',x,y,button:'left'|'right'} {do:'fps',ms})
// 출력: 콘솔 오류, eval 결과, 초당 화면 수. 전체 제한 시간은 --limit(초, 기본 90).
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve.mjs';

const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const KEYS = { Space: [' ', 32], Enter: ['Enter', 13], Escape: ['Escape', 27], Tab: ['Tab', 9], ShiftLeft: ['Shift', 16], ControlLeft: ['Control', 17], ArrowLeft: ['ArrowLeft', 37], ArrowUp: ['ArrowUp', 38], ArrowRight: ['ArrowRight', 39], ArrowDown: ['ArrowDown', 40] };
const keyInfo = c => KEYS[c] || (c.startsWith('Key') ? [c.slice(3).toLowerCase(), c.charCodeAt(3)] : c.startsWith('Digit') ? [c.slice(5), c.charCodeAt(5)] : /^F\d+$/.test(c) ? [c, 111 + +c.slice(1)] : [c, 0]);

// 한꺼번에 뜨는 브라우저의 수를 묶는다(처음 셋, <임시 폴더>/tk-slots/max 파일의 수로 바꾼다). 자리가 날 때까지 온 차례대로 기다리고, 죽은 시험의 자리는 스스로 치운다
const SLOTS = path.join(os.tmpdir(), 'tk-slots'), alive = f => { try { if (Date.now() - fs.statSync(f).mtimeMs > 180000) return false; process.kill(+fs.readFileSync(f, 'utf8'), 0); return true; } catch (e) { return e.code === 'EPERM'; } };
async function takeSlot() {
  fs.mkdirSync(SLOTS, { recursive: true }); const t0 = Date.now(), me = String(process.pid), ticket = path.join(SLOTS, `w${t0}-${me}-${Math.random().toString(36).slice(2, 6)}`), beat = f => { const t = setInterval(() => { try { const n = new Date(); fs.utimesSync(f, n, n); } catch {} }, 15000); t.unref(); return t; }; let told = false;
  fs.writeFileSync(ticket, me); const tb = beat(ticket), leave = () => { clearInterval(tb); try { fs.rmSync(ticket, { force: true }); } catch {} };
  try {
    for (;;) {
      let max = 3; try { max = +fs.readFileSync(path.join(SLOTS, 'max'), 'utf8') || 3; } catch {}
      const first = fs.readdirSync(SLOTS).filter(n => n[0] === 'w').sort().find(n => { const f = path.join(SLOTS, n); if (f === ticket || alive(f)) return true; try { fs.rmSync(f, { force: true }); } catch {} return false; });
      if (first && path.join(SLOTS, first) === ticket || Date.now() - t0 > 600000) for (let i = 0; i < max; i++) {
        const f = path.join(SLOTS, i + '.lock'); if (fs.existsSync(f) && !alive(f)) try { fs.rmSync(f, { force: true }); } catch {}
        try { fs.writeFileSync(f, me, { flag: 'wx' }); } catch { continue; }
        const b = beat(f), free = () => { clearInterval(b); process.off('exit', free); try { fs.rmSync(f, { force: true }); } catch {} }; process.on('exit', free); if (told) console.log(`[${((Date.now() - t0) / 1000).toFixed(0)}초 기다린 뒤 시작]`); free.slot = i; return free;
      }
      if (!told && Date.now() - t0 > 2500) { told = true; console.log('다른 화면 시험이 끝나기를 기다리는 중'); }
      await sleep(250);
    }
  } finally { leave(); }
}
// 자리마다 창 폴더(<임시 폴더>/tk-profile-자리)를 남겨 다시 쓴다. 그래픽카드용 셰이더가 남아 있어 전투가 빨리 켜진다. 앞 시험이 저장한 것은 지우고, 앞 시험이 닫지 못하고 죽은 브라우저는 닫는다
const GPU_STORE = ['--gpu-program-cache-size-kb=524288', '--gpu-disk-cache-size-kb=1048576', '--disk-cache-size=50000000', '--hide-crash-restore-bubble'];
async function windowDir(slot) {
  const dir = path.join(os.tmpdir(), 'tk-profile-' + slot); fs.mkdirSync(dir, { recursive: true });
  try { const [port, tail] = fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').trim().split(/\r?\n/), url = (await (await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(1500) })).json()).webSocketDebuggerUrl; if (url.endsWith(tail)) { const s = new WebSocket(url); await new Promise((ok, no) => { s.onopen = ok; s.onerror = no; }); s.send(JSON.stringify({ id: 1, method: 'Browser.close' })); await sleep(1500); } } catch {}
  for (let i = 0; i < 60 && fs.existsSync(path.join(dir, 'lockfile')); i++) await sleep(150);   // 앞 브라우저가 다 닫힐 때까지(폴더를 쥐고 있는 동안 lockfile이 있다)
  if (fs.existsSync(path.join(dir, 'lockfile'))) return fs.mkdtempSync(path.join(os.tmpdir(), 'tk-shot-'));
  for (let i = 0; ; i++) try { for (const n of ['DevToolsActivePort', 'Default/Local Storage', 'Default/Session Storage', 'Default/IndexedDB', 'Default/Service Worker', 'Default/Sessions']) fs.rmSync(path.join(dir, n), { recursive: true, force: true }); return dir; } catch { if (i > 12) return fs.mkdtempSync(path.join(os.tmpdir(), 'tk-shot-')); await sleep(200); }
}
export async function openPage(url, { w = 1600, h = 900, dpr = 1, gpu = true } = {}) {
  const free = await takeSlot(), dir = await windowDir(free.slot), keep = dir.includes('tk-profile-');
  const child = spawn(EDGE, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', ...GPU_STORE, '--disable-extensions', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', `--window-size=${w},${h}`, ...(process.env.SAMGUKJI_SOFT ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : gpu ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--disable-gpu']), 'about:blank'], { stdio: 'ignore', cwd: dir });
  const close = async () => { try { if (ws?.readyState === 1) { ws.onmessage = null; ws.send(JSON.stringify({ id: 1e9, method: 'Browser.close' })); for (let i = 0; i < 40 && fs.existsSync(path.join(dir, 'lockfile')); i++) await sleep(100); } } catch {} try { ws?.close(); } catch {} try { execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' }); } catch {} if (!keep) for (let i = 0; i < 10; i++) { try { fs.rmSync(dir, { recursive: true, force: true }); break; } catch { await sleep(150); } } free(); };
  let ws;
  try {
    let port; for (let i = 0; i < 150 && !port; i++) { try { port = +fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { await sleep(100); } }
    if (!port) throw new Error('Edge가 시작되지 않았어요');
    let tab; for (let i = 0; i < 50 && !tab; i++) { try { tab = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page'); } catch {} if (!tab) await sleep(100); }
    ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    let id = 0; const wait = new Map(), logs = [], ears = new Map();
    ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { const p = wait.get(d.id); wait.delete(d.id); d.error ? p[1](new Error(d.error.message)) : p[0](d.result); return; }
      ears.get(d.method)?.(d.params);
      if (d.method === 'Runtime.consoleAPICalled') logs.push([d.params.type, d.params.args.map(a => a.value ?? a.description ?? a.type).join(' ')]);
      if (d.method === 'Runtime.exceptionThrown') logs.push(['exception', d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text]);
      if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') logs.push(['error', d.params.entry.text + ' ' + (d.params.entry.url || '')]); };
    const cdp = (method, params = {}) => new Promise((ok, no) => { wait.set(++id, [ok, no]); ws.send(JSON.stringify({ id, method, params })); });
    await cdp('Page.enable'); await cdp('Runtime.enable'); await cdp('Log.enable');
    await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: false });
    await cdp('Page.navigate', { url });
    const page = {
      logs, cdp, close, waitEvent: m => new Promise(ok => ears.set(m, p => { ears.delete(m); ok(p); })),
      async eval(js) { const r = await cdp('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
      async until(js, timeout = 30000) { const t = Date.now(); for (;;) { let v = false; try { v = await page.eval(`!!(${js})`); } catch {} if (v) return true; if (Date.now() - t > timeout) return false; await sleep(100); } },
      async shot(out, { quality } = {}) { const jpg = /\.jpe?g$/i.test(out); const r = await cdp('Page.captureScreenshot', { format: jpg ? 'jpeg' : 'png', ...(jpg ? { quality: quality || 88 } : {}) }); fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); fs.writeFileSync(out, Buffer.from(r.data, 'base64')); return out; },
      async key(code, type = 'press', hold = 60) { const [key, vk] = keyInfo(code); const ev = t => cdp('Input.dispatchKeyEvent', { type: t, code, key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, ...(t === 'keyDown' && (key.length === 1 || key === 'Enter') ? { text: key === 'Enter' ? '\r' : key } : {}) }); if (type !== 'up') await ev('keyDown'); if (type === 'press') { await sleep(hold); } if (type !== 'down') await ev('keyUp'); },
      async mouse(type, x, y, button = 'left') { const b = { left: 1, right: 2, middle: 4 }[button]; const ev = (t, o = {}) => cdp('Input.dispatchMouseEvent', { type: t, x, y, button: t === 'mouseMoved' ? 'none' : button, buttons: t === 'mousePressed' ? b : 0, clickCount: t === 'mouseMoved' ? 0 : 1, ...o }); if (type === 'move') return ev('mouseMoved'); if (type === 'down' || type === 'click') { await ev('mouseMoved'); await ev('mousePressed'); } if (type === 'click') await sleep(40); if (type === 'up' || type === 'click') await ev('mouseReleased'); },
      fps: (ms = 2000) => page.eval(`new Promise(r=>{const d=[];let l=performance.now();const s=l;const f=n=>{d.push(n-l);l=n;if(n-s<${ms})requestAnimationFrame(f);else{d.shift();d.sort((a,b)=>a-b);r({fps:Math.round(1000/(d.reduce((a,b)=>a+b,0)/d.length)),median:+d[d.length>>1].toFixed(1),worst1pct:+d[Math.floor(d.length*.99)].toFixed(1),frames:d.length})}};requestAnimationFrame(f)})`),
    };
    return page;
  } catch (e) { await close(); throw e; }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = {}; for (let i = 2; i < process.argv.length; i += 2) a[process.argv[i].slice(2)] = process.argv[i + 1];
  const limit = setTimeout(() => { console.log('제한 시간을 넘겨 멈췄어요'); page?.close().finally(() => process.exit(2)); if (!page) process.exit(2); }, (+a.limit || 90) * 1000);
  const saves = a.saves || fs.mkdtempSync(path.join(os.tmpdir(), 'tk-save-')); // 시험 저장이 진짜 저장 폴더(game/saves)에 섞이지 않게 한다
  const srv = await startServer(0, { saves }); let page, code = 0;
  try {
    // Git Bash는 /로 시작하는 주소를 C:/Program Files/Git/… 으로 바꾸므로 되돌린다.
    const rel = String(a.url || '').replace(/^[A-Za-z]:\/Program Files\/Git\//, '/').replace(/^\/*/, '/');
    page = await openPage(/^https?:/.test(a.url) ? a.url : srv.url + rel, { w: +a.w || 1600, h: +a.h || 900, dpr: +a.dpr || 1, gpu: a.gpu !== 'off' });
    if (a.wait && !(await page.until(a.wait, (+a.waitMax || 30) * 1000))) { console.log('기다린 조건이 참이 되지 않았어요:', a.wait); code = 1; }
    if (a.delay) await sleep(+a.delay);
    if (a.eval) console.log('eval:', JSON.stringify(await page.eval(a.eval)));
    for (const s of a.steps ? JSON.parse(fs.readFileSync(a.steps, 'utf8')) : []) {
      if (s.do === 'wait') await sleep(s.ms); else if (s.do === 'until') { const ok = await page.until(s.js, s.timeout); if (!ok) { console.log('until 실패:', s.js); code = 1; } }
      else if (s.do === 'eval') console.log('eval:', JSON.stringify(await page.eval(s.js))); else if (s.do === 'shot') console.log('shot:', await page.shot(s.out));
      else if (s.do === 'key') await page.key(s.code, s.type, s.hold); else if (s.do === 'mouse') await page.mouse(s.type, s.x, s.y, s.button); else if (s.do === 'fps') console.log('fps:', JSON.stringify(await page.fps(s.ms)));
    }
    if (a.fps) console.log('fps:', JSON.stringify(await page.fps(+a.fps)));
    if (a.out) console.log('shot:', await page.shot(a.out));
    const bad = page.logs.filter(l => ['error', 'exception', 'warning', 'assert'].includes(l[0])); console.log(bad.length ? '콘솔 문제:\n' + bad.slice(0, 25).map(l => l[0] + ': ' + String(l[1]).slice(0, 600)).join('\n') : '콘솔 문제 없음');
    if (a.logs) console.log(page.logs.filter(l => !bad.includes(l)).slice(-40).map(l => l.join(': ')).join('\n'));
    if (bad.some(l => l[0] !== 'warning')) code = code || 1;
  } catch (e) { console.log('실패:', e.message); code = 1; }
  clearTimeout(limit); await page?.close(); srv.close(); if (!a.saves) fs.rmSync(saves, { recursive: true, force: true }); process.exit(code);
}
