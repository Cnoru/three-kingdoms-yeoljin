// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 시험을 모두 나란히 돌리고 짧게 알린다: node tests.mjs [폴더=dev/game] [한꺼번에=4] [한 파일의 시간 제한(초)=420] [이름에 든 글자]
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const [, , root = 'dev/game', many = '4', lim = '420', only = ''] = process.argv, R = path.resolve(root), D = R + '/test', files = fs.readdirSync(D).filter(f => f.endsWith('.test.mjs') && f.includes(only)), t0 = Date.now(), res = {};
const one = f => new Promise(ok => {
  const s = Date.now(), p = spawn(process.execPath, ['--no-warnings', '--test', '--test-reporter=tap', D + '/' + f], { cwd: path.dirname(R), windowsHide: true }); let out = ''; p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d);
  const k = setTimeout(() => { p.kill(); out += '\n시간이 넘어 멈춤'; }, +lim * 1000);
  p.on('close', c => { clearTimeout(k); const n = w => +(out.match(new RegExp(`^# ${w} (\\d+)`, 'm')) || [0, 0])[1]; const bad = [...out.matchAll(/^\s*not ok \d+ - (.+)$/gm)].map(m => m[1]).filter(x => !x.endsWith('.mjs')), why = [...out.matchAll(/^\s*error: (.+)$/gm)].map(m => m[1]).slice(0, 6); res[f] = { pass: n('pass'), fail: n('fail'), bad, why, code: c, sec: ((Date.now() - s) / 1000).toFixed(0), cut: out.includes('시간이 넘어') }; console.log(`${f}: 통과 ${n('pass')}, 실패 ${n('fail')} (${res[f].sec}초)${res[f].cut ? ' 시간이 넘어 멈춤' : ''}${bad.length ? '\n   ' + bad.join('\n   ') + '\n   까닭: ' + why.join(' / ').slice(0, 500) : ''}`); ok(); });
});
const Q = [...files]; await Promise.all(Array.from({ length: +many }, async () => { while (Q.length) await one(Q.shift()); }));
const f = Object.values(res).reduce((a, r) => a + r.fail + (r.cut ? 1 : 0), 0); console.log(`== 파일 ${files.length}개, 통과 ${Object.values(res).reduce((a, r) => a + r.pass, 0)}, 실패 ${f}, ${((Date.now() - t0) / 1000).toFixed(0)}초`); process.exit(f ? 1 : 0);
