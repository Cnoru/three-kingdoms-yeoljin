// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 초상 그림을 작게 쓸 때의 그림을 만든다. 큰 그림(480x640)을 브라우저가 한 번에 많이 줄이면 점처럼 거칠어지기 때문이다.
// node tools/art/faces.mjs   assets/portraits/<id>.webp → assets/portraits/s/<id>.webp(96x128), assets/portraits/m/<id>.webp(204x272)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { spawnSync } from 'node:child_process';
const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../assets/portraits'); let n = 0;
for (const [k, w, h, sharp] of [['s', 96, 128, .55], ['m', 204, 272, .35]]) {
  fs.mkdirSync(path.join(dir, k), { recursive: true });
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.webp'))) {
    const src = path.join(dir, f), out = path.join(dir, k, f); if (fs.existsSync(out) && fs.statSync(out).mtimeMs > fs.statSync(src).mtimeMs) continue;
    const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', src, '-vf', `scale=${w}:${h}:flags=lanczos+accurate_rnd+full_chroma_int,unsharp=3:3:${sharp}:3:3:0`, '-c:v', 'libwebp', '-quality', '90', '-compression_level', '6', out], { encoding: 'utf8' }); if (r.status) { console.error(f, r.stderr); process.exitCode = 1; } else n++;
  }
}
console.log(n + '장 만들었어요');
