// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 전투와 천하의 숫자를 재고 맞추는 도구들. 게임은 건드리지 않고, 임시 폴더(tk-lab)에 게임을 베껴 놓고 돌린다.
//   node tools/lab/run.mjs new world/fit/refit.mjs 봄 all 6     전투의 숫자가 바뀐 뒤 천하의 빠른 계산을 다시 맞춘다(일꾼 여섯으로 15분쯤). all 대신 hard는 난이도의 힘만(4분쯤), check는 견주기만(3분쯤)
//   node tools/lab/run.mjs take                                  베낀 게임의 world/quick.js와 judge.js를 이 게임으로 가져온다(앞 파일은 .before로 남긴다)
//   node tools/lab/run.mjs long/unify.mjs dev/game liu 8 32 1    조언대로 하는 사람이 몇 해 만에 통일하는지(군주, 씨 수, 해, 난이도)
//   node tools/lab/run.mjs long/roads.mjs dev/game 5 6           길, 공성, 수성의 몫
//   node tools/lab/run.mjs long/plans.mjs what=styles lv=1,10,20 n=12   진의 밑그림끼리의 승률표(what=kinds 병종, sense 말이 되는 진, hand 손으로 짠 진, diff 난이도)
//   node tools/lab/run.mjs kits/table.mjs n=2                    무장기 묶음끼리의 승률표
//   node tools/lab/run.mjs long/lone.mjs none 6                  첫 전투를 손대지 않고 둘 때
//   node tools/lab/run.mjs long/follow.mjs dir=dev/game/src how=none,hand2,hand3,duel n=96 th=6 sec=60   장수를 직접 몰 때와 맡겨 둘 때의 승률
//   node tools/lab/run.mjs long/join.mjs liu                     사로잡은 장수가 등용을 받아들일 가망
//   node tools/lab/run.mjs tests.mjs dev/game 6 160              모든 시험을 나란히
// 게임을 고친 뒤에는 new를 앞에 붙여 새로 베낀다: node tools/lab/run.mjs new long/unify.mjs …
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.resolve(HERE, '../..'), LAB = path.join(os.tmpdir(), 'tk-lab').replace(/\\/g, '/'), args = process.argv.slice(2), fresh = args[0] === 'new' && args.shift();
if (!args.length) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).join('\n')); process.exit(0); }
if (args[0] === 'take') { for (const f of ['quick.js', 'judge.js']) { const a = LAB + '/dev/game/src/world/' + f, b = path.join(GAME, 'src/world', f); if (!fs.existsSync(a)) { console.log('먼저 맞춘 값을 넣어 주세요(refit.mjs)'); process.exit(1); } fs.copyFileSync(b, b + '.before'); fs.copyFileSync(a, b); console.log('가져옴', f); } const q = LAB + '/dev/game/test/quick-real.json', z = path.join(GAME, 'test/quick-real.json'); if (fs.existsSync(q) && !fs.readFileSync(q).equals(fs.readFileSync(z))) { fs.copyFileSync(q, z); console.log('가져옴 quick-real.json'); } process.exit(0); }
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
for (const f of walk(path.join(HERE, 'files'))) { const to = path.join(LAB, path.relative(path.join(HERE, 'files'), f)); if (/\.json$/.test(f) && fs.existsSync(to)) continue; fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, fs.readFileSync(f, 'utf8').replaceAll('@LAB@', LAB)); }
if (fresh || !fs.existsSync(LAB + '/dev/game/src')) { fs.rmSync(LAB + '/dev/game', { recursive: true, force: true }); for (const d of ['src', 'test', 'package.json']) if (fs.existsSync(path.join(GAME, d))) fs.cpSync(path.join(GAME, d), LAB + '/dev/game/' + d, { recursive: true }); console.log('게임을 베꼈어요', LAB); }
else { const old = walk(path.join(GAME, 'src')).filter(f => f.endsWith('.js') && !/[\\/](quick|judge)\.js$/.test(f)).filter(f => { const to = LAB + '/dev/game/src/' + path.relative(path.join(GAME, 'src'), f); return !fs.existsSync(to) || !fs.readFileSync(to).equals(fs.readFileSync(f)); }); if (old.length) console.log(`알림: 베낀 뒤에 게임이 바뀌었어요(${old.length}개, ${path.basename(old[0])} 등). 옛 게임으로 재고 있어요. 새로 베끼려면 앞에 new를 붙여 주세요.`); }
fs.mkdirSync(LAB + '/out', { recursive: true }); const r = spawnSync(process.execPath, args, { cwd: LAB, stdio: 'inherit' }); process.exit(r.status ?? 1);
