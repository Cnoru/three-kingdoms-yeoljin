// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 게임 폴더를 내 컴퓨터 안에서만 보여 주는 작은 서버. 저장 파일도 여기서 읽고 쓴다. 시험과 도구가 쓴다
// 실행: node tools/serve.mjs [포트]
// ‘게임 시작.cmd’는 Node.js 없이도 열리도록 같은 일을 하는 server.cs를 쓴다. 한쪽을 고치면 다른 쪽도 고친다(test/server.test.mjs가 견준다)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.bin': 'application/octet-stream', '.woff2': 'font/woff2', '.md': 'text/plain; charset=utf-8', '.ico': 'image/x-icon' };
const okName = n => /^[0-9A-Za-z_-]{1,40}$/.test(n);
// 백신이나 백업 프로그램이 파일을 잠깐 붙잡고 있으면 조금 뒤에 다시 해 본다
const nap = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
function replace(tmp, file) { for (let i = 0; ; i++) try { return fs.renameSync(tmp, file); } catch (e) { if (i > 7) throw e; nap(25); } }

export function startServer(port = 0, { root = ROOT, saves = path.join(ROOT, 'saves'), quiet = true, onLive = null } = {}) {
  const live = new Set();                                             // 열려 있는 게임 창. 모두 닫히면 onLive(0)으로 알린다
  // 한 요청이 잘못되어도 서버는 계속 켜져 있어야 한다: 꺼지면 하던 게임이 저장되지 않는다
  const server = http.createServer((req, res) => { try { answer(req, res); } catch (e) { if (!quiet) console.log('문제', req.url, e.message); if (!res.headersSent) res.writeHead(e instanceof URIError || e.code === 'ERR_INVALID_URL' ? 400 : 500); res.end(); } });
  const answer = (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const p = decodeURIComponent(url.pathname);
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '')) { res.writeHead(403); return res.end(); }   // 다른 이름으로 찾아온 것은 이 컴퓨터의 게임 창이 아니다
    if (p === '/here') { res.writeHead(decodeURIComponent(url.search.slice(1)).toLowerCase() === root.toLowerCase() ? 204 : 404); return res.end(); }   // 이 폴더의 게임이 켜져 있는지 묻는 말
    if (p === '/live') { res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' }); res.write('retry: 2000\n\n'); live.add(res); onLive?.(live.size); req.on('close', () => { live.delete(res); onLive?.(live.size); }); return; }
    // 저장 파일: GET /save/ (목록), GET|PUT|DELETE /save/이름
    if (p === '/save/' && req.method === 'GET') {
      const list = fs.existsSync(saves) ? fs.readdirSync(saves).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)) : [];
      res.writeHead(200, { 'content-type': MIME['.json'], 'cache-control': 'no-store' }); return res.end(JSON.stringify(list));
    }
    if (p.startsWith('/save/')) {
      const name = p.slice(6); if (!okName(name)) { res.writeHead(400); return res.end(); }
      const file = path.join(saves, name + '.json');
      if (req.method === 'GET') { if (!fs.existsSync(file)) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME['.json'], 'cache-control': 'no-store' }); return res.end(fs.readFileSync(file)); }
      if (req.method === 'PUT') { const parts = []; let size = 0; req.on('data', c => { size += c.length; if (size > 2e7) req.destroy(); else parts.push(c); }); req.on('end', () => { const body = Buffer.concat(parts); try { JSON.parse(body.toString('utf8')); } catch { res.writeHead(400); return res.end(); } try { fs.mkdirSync(saves, { recursive: true }); fs.writeFileSync(file + '.tmp', body); replace(file + '.tmp', file); res.writeHead(204); } catch (e) { console.log('저장하지 못했어요:', name, e.message); res.writeHead(500); } res.end(); }); return; }
      if (req.method === 'DELETE') { try { fs.unlinkSync(file); } catch {} res.writeHead(204); return res.end(); }
      res.writeHead(405); return res.end();
    }
    const file = path.normalize(path.join(root, p.endsWith('/') ? p + 'index.html' : p));
    if (!file.startsWith(root + path.sep) && file !== root) { res.writeHead(403); return res.end(); }
    fs.stat(file, (e, st) => {
      if (e || !st.isFile() || file.includes(path.sep + '.', root.length)) { if (!quiet) console.log('404', p); res.writeHead(404); return res.end('not found'); }
      // 바뀐 파일만 다시 보낸다: 그림과 소리를 화면마다 새로 받지 않아서 빨리 뜬다
      const tag = '"' + st.size.toString(36) + '-' + Math.round(st.mtimeMs).toString(36) + '"'; if (req.headers['if-none-match'] === tag) { res.writeHead(304, { etag: tag, 'cache-control': 'no-cache' }); return res.end(); }
      res.writeHead(200, { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'content-length': st.size, etag: tag, 'cache-control': 'no-cache' });
      if (req.method === 'HEAD') return res.end(); fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
    });
  };
  return new Promise((ok, no) => { server.on('error', no); server.listen(port, '127.0.0.1', () => ok({ server, port: server.address().port, url: `http://localhost:${server.address().port}`, close: () => { server.closeAllConnections?.(); server.close(); } })); });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const s = await startServer(+process.argv[2] || 5210, { quiet: false }); console.log(s.url);
}
