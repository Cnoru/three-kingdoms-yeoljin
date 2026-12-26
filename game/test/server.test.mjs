// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 게임을 여는 두 서버가 같은 물음에 같은 답을 하는지 견준다: 윈도우 기능만 쓰는 server.cs(게임 시작.cmd가 켠다)와 Node.js로 도는 serve.mjs(시험과 도구가 쓴다). 5초쯤 걸린다
// 실행: node --test game/test/server.test.mjs      윈도우가 아니면 건너뛴다
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import http from 'node:http'; import net from 'node:net'; import os from 'node:os'; import path from 'node:path';
import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { startServer } from '../tools/serve.mjs';

const TOOLS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../tools'), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'tk-server 시험-')), root = path.join(TMP, 'game'), big = Buffer.alloc(3e6, 7);
const put = (f, b) => { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), b); };
let node = null, win = null, child = null;
// 주소를 다듬지 않고 그대로 보낸다(fetch는 ..을 미리 없앤다)
const ask = (port, [method, at, headers = {}, body = null]) => new Promise((ok, no) => {
  const q = http.request({ host: '127.0.0.1', port, method, path: at, headers: { host: 'localhost:' + port, ...headers, ...(body ? { 'content-length': Buffer.byteLength(body) } : {}) } }, r => { const L = []; r.on('data', c => L.push(c)); r.on('end', () => ok({ status: r.statusCode, body: Buffer.concat(L), ...Object.fromEntries(['content-type', 'etag', 'cache-control'].map(k => [k, r.headers[k]])) })); r.on('error', no); });
  q.on('error', no); q.setTimeout(8000, () => q.destroy(new Error('답이 없음 ' + at))); q.end(body);
});
const both = async (...q) => { const [a, b] = await Promise.all([ask(node.port, q), ask(win, q)]); assert.deepEqual({ ...b, body: b.body.toString('latin1').slice(0, 200), size: b.body.length }, { ...a, body: a.body.toString('latin1').slice(0, 200), size: a.body.length }, q.slice(0, 2).join(' ')); assert.ok(a.body.equals(b.body)); return b; };

describe('게임을 여는 서버', { skip: process.platform !== 'win32' && '윈도우에서만 돈다' }, () => {
  before(async () => {
    for (const f of ['start.ps1', 'server.cs']) put('tools/' + f, fs.readFileSync(path.join(TOOLS, f)));
    put('index.html', '<title>시험</title>'); put('src/a.js', 'export const a = 1;\n'); put('assets/그림 1.png', big.subarray(0, 5000)); put('assets/big.bin', big); put('assets/빈 것.json', ''); put('.window/비밀.txt', '비밀'); fs.writeFileSync(path.join(TMP, '밖.txt'), '밖');
    for (const d of ['저장 a', '저장 b']) { fs.mkdirSync(path.join(TMP, d)); fs.writeFileSync(path.join(TMP, d, 'slot-1.json'), '{"해":190}'); fs.writeFileSync(path.join(TMP, d, '옛 저장.json'), '{}'); fs.writeFileSync(path.join(TMP, d, '메모.txt'), ''); }
    node = await startServer(0, { root, saves: path.join(TMP, '저장 a') });
    child = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(root, 'tools/start.ps1'), '-ServerOnly'], { env: { ...process.env, SAMGUKJI_PORT: String(20000 + process.pid % 20000), SAMGUKJI_SAVES: path.join(TMP, '저장 b') }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    win = await new Promise((ok, no) => { let t = ''; child.stdout.on('data', d => { t += d; const m = /localhost:(\d+)\//.exec(t); if (m) ok(+m[1]); }); child.stderr.on('data', d => { t += d; }); child.on('exit', () => no(new Error('서버가 켜지지 않음: ' + t))); });
  }, { timeout: 40000 });
  after(() => { child?.kill(); node?.close(); for (let i = 0; i < 20; i++) try { fs.rmSync(TMP, { recursive: true, force: true }); break; } catch { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100); } });

  test('첫 쪽, 코드, 한글 이름의 그림, 큰 파일과 빈 파일을 똑같이 보낸다', async () => {
    for (const p of ['/', '/index.html', '/src/a.js', '/src/a.js?v=1', '/assets/' + encodeURIComponent('그림 1.png'), '/assets/big.bin', '/assets/' + encodeURIComponent('빈 것.json')]) assert.equal((await both('GET', p)).status, 200, p);
  });
  test('바뀌지 않은 파일은 다시 보내지 않는다', async () => { const a = await both('GET', '/assets/big.bin'), b = await both('GET', '/assets/big.bin', { 'if-none-match': a.etag }); assert.equal(b.status, 304); assert.equal((await both('HEAD', '/src/a.js')).body.length, 0); });
  test('없는 파일, 폴더, 깨진 주소를 똑같이 거절한다', async () => { for (const [p, s] of [['/none.png', 404], ['/assets/', 404], ['/assets', 404], ['/%zz', 400]]) assert.equal((await both('GET', p)).status, s, p); });
  test('게임 폴더 밖과 창의 개인 기록은 보여 주지 않는다', async () => { for (const p of ['/..%2f' + encodeURIComponent('밖.txt'), '/assets/..%2f..%2f' + encodeURIComponent('밖.txt'), '/..%5c' + encodeURIComponent('밖.txt'), '/.window/' + encodeURIComponent('비밀.txt'), '/src/..%2f.window%2f' + encodeURIComponent('비밀.txt')]) assert.ok([403, 404].includes((await both('GET', p)).status), p); });
  test('다른 이름으로 찾아온 것은 받지 않는다', async () => { for (const host of ['example.com', 'localhost.example.com:5210']) assert.equal((await both('GET', '/save/slot-1', { host })).status, 403); assert.equal((await both('GET', '/', { host: '127.0.0.1:5210' })).status, 200); });
  test('저장을 쓰고, 읽고, 지운다', async () => {
    const list = async () => JSON.parse((await both('GET', '/save/')).body).sort(); assert.deepEqual(await list(), ['slot-1', '옛 저장']); assert.equal(JSON.parse((await both('GET', '/save/slot-1')).body).해, 190);
    const data = JSON.stringify({ 이름: '유비 "玄德"\n\\', 깊이: [[[[1.5e-7, null, true]]]], 긴글: '가'.repeat(400000) });
    for (const d of [data, '{"해":191}']) { assert.equal((await both('PUT', '/save/slot-1', {}, d)).status, 204); assert.equal((await both('GET', '/save/slot-1')).body.toString(), d); }
    assert.equal((await both('PUT', '/save/auto-1', {}, '[1]')).status, 204); assert.deepEqual(await list(), ['auto-1', 'slot-1', '옛 저장']);
    assert.equal((await both('DELETE', '/save/auto-1')).status, 204); assert.equal((await both('DELETE', '/save/auto-1')).status, 204); assert.equal((await both('GET', '/save/auto-1')).status, 404); assert.deepEqual(await list(), ['slot-1', '옛 저장']);
    for (const d of ['저장 a', '저장 b']) assert.deepEqual(fs.readdirSync(path.join(TMP, d)).filter(f => f.endsWith('.tmp')), []);
  });
  test('깨진 저장과 이상한 이름은 받지 않고, 앞의 저장은 그대로 둔다', async () => {
    const was = (await both('GET', '/save/slot-1')).body.toString(); for (const d of ['{"해":', '{"해":190}}', 'undefined', '{"해":190,}', '[1 2]', '{해:1}', "{'해':1}", '"줄\n바꿈"', '"\\x"', '01', '1.', '[1]x', ' ', '\ufeff{}', 'nul', '{"a":1 "b":2}']) assert.equal((await both('PUT', '/save/slot-1', {}, d)).status, 400, d);
    for (const d of [' {"a" : [ ] , "b":{ } }\n', '"\\u00e9\\n\\\\"', '-0.5E+3', '[[],[{}],0,-1,true,false,null,""]']) { assert.equal((await both('PUT', '/save/slot-2', {}, d)).status, 204, d); assert.equal((await both('GET', '/save/slot-2')).body.toString(), d); }
    for (const n of ['a%2fb', '..%2fx', 'a.b', encodeURIComponent('저장'), 'a'.repeat(41), 'a%0a']) assert.equal((await both('PUT', '/save/' + n, {}, '{}')).status, 400, n);
    assert.equal((await both('POST', '/save/slot-1', {}, '{}')).status, 405); for (const p of [node.port, win]) await assert.rejects(ask(p, ['PUT', '/save/slot-1', {}, '"' + 'x'.repeat(20000001) + '"'])); assert.equal((await both('GET', '/save/slot-1')).body.toString(), was);
  });
  test('이 폴더의 게임이 켜져 있는지 알려 준다', async () => { assert.equal((await both('GET', '/here?' + encodeURIComponent(root))).status, 204); assert.equal((await both('GET', '/here?' + encodeURIComponent(root.toUpperCase()))).status, 204); assert.equal((await both('GET', '/here?' + encodeURIComponent(TMP))).status, 404); });
  test('한꺼번에 300번 물어도 모두 온전히 답한다', async () => {
    const agent = new http.Agent({ keepAlive: true, maxSockets: 6 }), one = i => new Promise((ok, no) => { http.get({ host: '127.0.0.1', port: win, path: i % 3 ? '/src/a.js' : '/assets/big.bin', headers: { host: 'localhost' }, agent }, r => { let n = 0; r.on('data', c => { n += c.length; }); r.on('end', () => ok(n === (i % 3 ? 20 : 3e6))); r.on('error', no); }).on('error', no); });
    assert.ok((await Promise.all(Array.from({ length: 300 }, (_, i) => one(i)))).every(Boolean)); agent.destroy();
  });
  test('창이 이어지면 줄을 열어 두고, 반쪽짜리 물음이 와도 꺼지지 않는다', async () => {
    const s = net.connect(win, '127.0.0.1'); s.write('GET /live HTTP/1.1\r\nHost: localhost\r\n\r\n'); let t = ''; s.on('data', d => { t += d; }); for (let i = 0; i < 100 && !t.includes('retry: 2000'); i++) await new Promise(ok => setTimeout(ok, 20)); assert.match(t, /200 OK[^]*text\/event-stream[^]*retry: 2000\n\n/); s.destroy();
    for (const junk of ['\r\n\r\n', 'GET\r\n\r\n', 'PUT /save/x HTTP/1.1\r\nContent-Length: abc\r\n\r\n', 'GET / HTTP/1.1\r\nHost: local']) await new Promise(ok => { const c = net.connect(win, '127.0.0.1', () => { c.write(junk); setTimeout(() => { c.destroy(); ok(); }, 40); }); c.on('error', () => {}); });
    assert.equal((await both('GET', '/')).status, 200);
  });
});
