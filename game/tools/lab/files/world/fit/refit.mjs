// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 전투의 숫자가 바뀐 뒤 천하의 빠른 계산(world/quick.js의 Q와 AFTER, world/judge.js의 FIT, test/quick-real.json)을 진짜 전투에 다시 맞춘다. 게임 폴더에서 돌린다.
//   node tools/lab/run.mjs new world/fit/refit.mjs <이름> check      지금 값이 아직 맞는지만 본다(고치지 않는다)
//   node tools/lab/run.mjs new world/fit/refit.mjs <이름> hard       난이도의 힘(battle/const.js의 HARD)만 바뀌었을 때: Q.HARD만 맞춘다
//   node tools/lab/run.mjs new world/fit/refit.mjs <이름> mind       지력으로 싸우는 장수의 무장기만 바뀌었을 때: Q.MIND만 맞춘다(전투 3,300번쯤). check가 레벨마다 어긋났다고 할 때 쓴다
//   node tools/lab/run.mjs new world/fit/refit.mjs <이름>            모두 다시 맞춘다. 아래 셋을 차례로 한다
//       fights  진짜 전투만 돌린다(오래 걸린다. 멈춰도 같은 이름으로 이어서 한다)
//       fit     돌려 둔 전투에 값을 맞추고, 맞추는 데 쓰지 않은 싸움과 견준다(셈만, 3분쯤). 여기까지 하면 값을 가져와도 된다
//       levels  레벨 1, 10, 20, 30에서도 맞는지 본다. fit과 함께 돌려도 된다(그때는 fit이 끝난 뒤 한 번 더 돌리면 새 값으로 견준다)
//   node tools/lab/run.mjs take                                      맞춘 값을 이 게임으로 가져온다. 그 뒤 test/quick, world, wide를 돌린다
// 맨 뒤에 일꾼 수를 적을 수 있다(기본 4). sec=20을 붙이면 재는 일마다 20초에서 멈춘다(차례가 끝까지 도는지만 볼 때). lv=12를 붙이면 보통과 어려움만 맞춘다. 같은 이름으로 다시 돌리면 끝난 싸움은 건너뛰고 이어서 한다(전투를 고쳤으면 새 이름으로).
// 견본 싸움(fights.json)은 collect.mjs가 두 천하를 굴려 모은 것이다. 장수나 무장기의 이름, 천하의 규칙이 크게 바뀌면 다시 모은다
import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const here = import.meta.dirname, args = process.argv.slice(2), name = args[0], how = ['check', 'hard', 'mind', 'all', 'fights', 'fit', 'levels'].includes(args[1]) ? args[1] : 'all', N = args.slice(1).find(x => /^\d+$/.test(x)) || '4', SEC = args.find(x => /^sec=\d+$/.test(x))?.slice(4) || '3000', G = path.resolve(here, '../../dev/game'), t0 = Date.now(), is = (...l) => l.includes(how), LEVELS = (args.find(x => /^lv=[012]+$/.test(x))?.slice(3) || '012').split('');
if (!name) { console.log('이름을 적어 주세요: refit.mjs <이름> [check | hard | mind | all | fights | fit | levels] [일꾼 수]'); process.exit(1); }
const run = (args, env = {}) => { const t = Date.now(); console.log(`\n── ${args.slice(0, 6).join(' ').slice(0, 200)}`); const r = spawnSync(process.execPath, args, { cwd: here, stdio: 'inherit', env: { ...process.env, ...env } }); if (r.status) { console.log('멈춤', r.status); process.exit(r.status); } console.log(`   ${((Date.now() - t) / 1000).toFixed(0)}초`); };
const real = list => run(['real.mjs', name, list.join(';'), '-', SEC, '-', '1', '-', N]), eng = path.join(here, 'eng-' + name);
if (!fs.existsSync(eng)) { fs.cpSync(path.join(G, 'src'), path.join(eng, 'src'), { recursive: true }); fs.writeFileSync(path.join(eng, 'package.json'), '{"type":"module"}'); console.log('지금 게임을 떠 둠', eng); }
// 견본:낼 이름:몇 번:난이도(-는 컴퓨터끼리). human과 seen은 0번 편이 플레이어. 어려움은 두 번씩 싸워 더 또렷하게 잰다. duo도 손으로 짠 진을 판마다 지키는 것은 플레이어뿐이라 보통 난이도의 플레이어로 둔다
const MAIN = [`main:${name}:0-2:-`, `level:${name}-level:0-1:-`, `weary:${name}-weary:0-2:-`, `place:${name}-place:0-1:-`, `arts:${name}-arts:0-2:-`, `wit:${name}-wit:0-1:-`, `long:${name}-long:0:-`], HUMAN = LEVELS.map(d => `human:${name}-hard${d}:${d === '2' ? '0-1' : '0'}:${d}`), THINK = [`think:${name}-think:0-1:-`, `think2:${name}-think2:0-1:-`], CHECK = [`check:${name}-check:0-2:-`, THINK[0], ...(LEVELS.includes('1') ? [`duo:${name}-duo:0-2:1`] : []), ...LEVELS.map(d => `seen${d}:${name}-seen${d}:0:${d}`)];
if (is('all', 'fights')) real([...MAIN, ...HUMAN, ...CHECK, THINK[1]]); if (is('mind')) real([CHECK[0], ...THINK]);
if (is('hard', 'check')) real([...HUMAN, ...CHECK]);
if (is('all', 'fit')) { run(['fit.mjs', name, `main:${name};level:${name}-level;weary:${name}-weary;place:${name}-place;arts:${name}-arts;wit:${name}-wit;long:${name}-long`, name], { OWN: '15,25,35,50' }); run(['fill.mjs', name, G]); }
if (is('all', 'fit', 'mind')) run(['mind.mjs', G, `${name}-think2`, 'write']);      // 다른 값을 맞춘 뒤에. 이 몫은 다른 값이 바뀌면 함께 바뀐다
if (is('all', 'fit', 'hard')) {
  run(['hardfit.mjs', G, 'human', ...['0', '1', '2'].map(d => (LEVELS.includes(d) ? `${name}-hard${d}` : '-')), '60']); const f = path.join(G, 'src/world/quick.js'), hard = JSON.parse(fs.readFileSync(path.join(here, 'hard.json'), 'utf8')), s = fs.readFileSync(f, 'utf8'); if (!/HARD: \[[^\]]*\]/.test(s)) throw new Error('quick.js에 HARD가 없음');
  fs.writeFileSync(f, s.replace(/HARD: \[[^\]]*\]/, `HARD: [${hard.map(v => String(v).replace(/^0\./, '.')).join(', ')}]`));
}
if (is('all', 'fit')) { run(['odds.mjs', G, 'odds', '1700', '16']); run(['fill.mjs', name, G, 'hard.json', 'odds-fit.txt']); }
if (!is('fights', 'levels')) {
  console.log('\n══ 맞추는 데 쓰지 않은 싸움과 견줌(빠른 계산/진짜 전투)'); run(['cmp.mjs', G, `check:${name}-check`, '80']); console.log(''); run(['think.mjs', G, 'cmp', `${name}-think`]); if (LEVELS.includes('1') && !is('mind')) { console.log('\n플레이어가 부대마다 병종을 섞은 싸움(맞추는 데 쓰지 않음)'); run(['cmp.mjs', G, `duo:${name}-duo`, '80', '1']); }
  if (!is('mind')) for (const d of LEVELS) { console.log(`\n난이도 ${['쉬움', '보통', '어려움'][d]}: 비슷한 두 편의 싸움(난이도의 힘을 맞춘 것), 정말로 만나는 대로 뽑은 싸움(맞추는 데 쓰지 않음)`); run(['cmp.mjs', G, `human:${name}-hard${d}`, '60', d]); run(['cmp.mjs', G, `seen${d}:${name}-seen${d}`, '60', d]); }
  if (LEVELS.length > 2 && !is('mind')) run(['lost.mjs', G, name]);
}
if (is('all', 'fit', 'mind')) run(['mkreal.mjs', `check:${name}-check`, '999', `${new Date().toLocaleDateString('sv')}의 엔진, 맞추는 데 쓰지 않은 싸움`, SEC === '3000' ? '3' : '1']);
if (is('all', 'levels')) run(['levels.mjs', name, 'check', G, SEC, N]);
console.log(`\n끝, ${((Date.now() - t0) / 60000).toFixed(1)}분. ${{ check: '맞힘이 기대와 .03 넘게 다르거나 이긴 몫이 .05 넘게 다르면 다시 맞춘다. 지력으로 싸우는 둘만 레벨마다 .06 넘게 다르면 mind로 충분할 수 있다', fights: `이어서: refit.mjs ${name} fit`, levels: '' }[how] ?? '값을 가져오려면: node tools/lab/run.mjs take'}`);
