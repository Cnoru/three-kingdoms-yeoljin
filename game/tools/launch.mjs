// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 게임을 연다: 작은 서버를 켜고 Edge 창을 하나 띄운다. 창을 닫으면 서버도 곧 꺼진다. ‘게임 시작.cmd’는 Node.js 없이 같은 일을 하는 start.ps1을 쓴다
// 시험할 때는 환경 변수로 자리를 옮긴다: SAMGUKJI_PORT(포트), SAMGUKJI_WINDOW(창 폴더), SAMGUKJI_SAVES(저장 폴더), SAMGUKJI_WAIT(창이 닫힌 뒤 기다리는 초), SAMGUKJI_ARGS(창을 띄우지 않는 시험에서 더할 Edge의 옵션)
import { spawn } from 'node:child_process';
process.title = '삼국열진 (게임하는 동안 닫지 마세요)';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { startServer, ROOT } from './serve.mjs';

const E = process.env, PORT = +E.SAMGUKJI_PORT || 5210, WAIT = (+E.SAMGUKJI_WAIT || 30) * 1000, saves = E.SAMGUKJI_SAVES || path.join(ROOT, 'saves');
const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', path.join(os.homedir(), 'AppData/Local/Google/Chrome/Application/chrome.exe')].find(p => fs.existsSync(p));
// 이 창은 작업 표시줄에 작게 숨어 있으므로, 게임을 열지 못하면 눈에 보이는 창으로 알린다
const fail = text => new Promise(ok => { console.log(text); const p = spawn('powershell', ['-NoProfile', '-Command', "Add-Type -AssemblyName System.Windows.Forms; [void][System.Windows.Forms.MessageBox]::Show($env:SAMGUKJI_TEXT, '삼국열진')"], { stdio: 'ignore', windowsHide: true, env: { ...E, SAMGUKJI_TEXT: text } }); p.on('exit', ok); p.on('error', ok); });
const say = async text => { await fail(text); process.exit(1); };

let srv = null, url = '', bye = null, seen = false;
// 게임 창이 모두 닫히고 30초가 지나면 스스로 꺼진다(새로고침이나 절전 뒤에는 다시 이어진다)
const stop = () => { srv?.close(); process.exit(0); }, onLive = n => { clearTimeout(bye); if (n) seen = true; else if (seen) bye = setTimeout(stop, WAIT); };
// 늘 쓰던 자리를 다른 프로그램이나 윈도우가 차지하고 있으면 다음 자리로 간다
for (const port of [PORT, PORT + 1, PORT + 2, PORT + 1000, PORT + 20000, 0]) {
  try { srv = await startServer(port, { onLive, saves }); url = srv.url + '/'; break; } catch (e) {
    if (!['EADDRINUSE', 'EACCES'].includes(e.code)) await say('게임을 준비하지 못했어요. 컴퓨터를 다시 켠 뒤에 한 번 더 해 보세요.\n\n' + e.message);
    const at = `http://localhost:${port}/`, mine = e.code === 'EADDRINUSE' && await fetch(at + 'here?' + encodeURIComponent(ROOT), { signal: AbortSignal.timeout(3000) }).then(r => r.status === 204).catch(() => false);
    if (mine) { url = at; fetch(at + 'live').catch(() => {}); break; }   // 이 폴더의 게임이 이미 켜져 있으면 창만 하나 더 연다. 곧 꺼지려던 서버라면 새 창이 이어질 때까지 붙잡아 둔다
  }
}
if (!url) await say('게임을 열 자리를 찾지 못했어요. 컴퓨터를 다시 켠 뒤에 한 번 더 해 보세요.');
if (!exe) await say('Edge나 Chrome을 찾지 못해서 게임을 열 수 없어요.');
const dir = E.SAMGUKJI_WINDOW || path.join(ROOT, '.window'); fs.mkdirSync(dir, { recursive: true }); // 게임 전용 창의 크기와 위치를 기억하는 곳
// 그래픽카드용 셰이더를 넉넉히 남겨 두게 한다(gpu-…-cache-size). 그러지 않으면 게임을 켤 때마다 다시 만드느라 첫 전투가 네 배쯤 늦게 열린다
const w = spawn(exe, [`--app=${url}`, `--user-data-dir=${dir}`, '--start-maximized', '--no-first-run', '--no-default-browser-check', '--hide-crash-restore-bubble', '--disable-extensions', '--disable-sync', '--gpu-program-cache-size-kb=524288', '--gpu-disk-cache-size-kb=1048576', '--autoplay-policy=no-user-gesture-required', '--disable-features=Translate,msEdgeMouseGestureSupported,msEdgeMouseGestureDefaultEnabled,msEdgeSuperDragDropSupported', ...(E.SAMGUKJI_ARGS || '').split(' ').filter(Boolean)], { stdio: 'ignore', cwd: dir });
w.on('exit', () => { if (!seen) setTimeout(() => { if (!seen) stop(); }, 20000); }); w.on('error', e => say('게임 창을 열지 못했어요.\n\n' + e.message));
