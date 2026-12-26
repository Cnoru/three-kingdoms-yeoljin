// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 음악 굽기. 실행: node musicbake.mjs <작업 폴더> [곡 이름...] [--out 폴더]
// 목록(src/audio/manifest.js)의 길이와 반복 자리를 그대로 지킨다. 그래서 음악만 다시 구울 때는 목록을 고치지 않아도 된다.
// 새 길이로 바꾸고 싶으면 build.mjs로 굽고 목록을 다시 만든다.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process';
import * as D from './dsp.mjs'; import { render } from './music.mjs'; import { decode } from './pic.mjs'; import { MUSIC } from '../../src/audio/manifest.js';
const { SR } = D, HERE = path.dirname(fileURLToPath(import.meta.url)), a = process.argv.slice(2), k = a.indexOf('--out'), OUT = k >= 0 ? a.splice(k, 2)[1] : path.resolve(HERE, '../../assets/audio/music'), work = a.shift(), TOP = 10 ** (-1.15 / 20), TRY = 5;
if (!work) { console.log('node musicbake.mjs <작업 폴더> [곡 이름...] [--out 폴더]'); process.exit(1); }
const read = f => { const d = decode(f, 2); return Array.isArray(d) ? d : d.ch; };
// 반복해 이어 붙인 1ms가 앞뒤 60ms보다 얼마나 솟는지(dB). 귀에 걸리는 높은 쪽만 보고, 들리지 않을 만큼 작은 것은 세지 않는다
function knock(c, A, B) {
  let worst = -99; for (const x of c) for (const [hz, floor] of [[2500, -68], [9000, -84]]) { const H = 4800, j = new Float32Array(H * 2); j.set(x.subarray(B - H, B)); j.set(x.subarray(A, A + H), H); D.hp4(j, hz); const e = []; for (let i = -60; i < 60; i++) e.push(D.toDb(D.rms(j, H + i * 48 - 24, H + i * 48 + 24))); const mid = e.filter((_, i) => Math.abs(i - 60) > 2).sort((p, q) => p - q)[58]; worst = Math.max(worst, Math.max(e[60], floor) - Math.max(mid, floor)); }
  return worst;
}
fs.mkdirSync(work, { recursive: true }); fs.mkdirSync(OUT, { recursive: true });
for (const name of a.length ? a : Object.keys(MUSIC)) {
  const t = Date.now(), M = MUSIC[name], o = render(name), n = Math.round(M.dur * SR), wav = path.join(work, name + '.wav'), tmp = path.join(work, name + '.ogg'); let note = '';
  if (M.loop) { const N = Math.round((M.loop[1] - M.loop[0]) * SR), N2 = Math.round((o.loop[1] - o.loop[0]) * SR); if (N !== N2 || M.loop[0] < o.loop[0] - 1e-6) throw new Error(`${name}: 한 바퀴가 목록과 다름 (${N2} / ${N}). 악보의 빠르기나 마디 수를 바꿨다면 build.mjs로 굽고 목록을 다시 만든다`); }
  // 길이를 목록에 맞춘다. 반복하지 않는 곡은 남는 울림을 부드럽게 줄인다
  const fit = st => st.map(c => { const y = new Float32Array(n); y.set(c.subarray(0, Math.min(n, c.length))); if (!M.loop && c.length > n) D.fade(y, 0, .4); return y; });
  let g = 1; const pack = st => { for (let i = 0; i < 4; i++) { D.writeWav(wav, g === 1 ? st : st.map(c => c.map(v => v * g))); execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', wav, '-c:a', 'libvorbis', '-q:a', '5', '-ar', String(SR), '-map_metadata', '-1', tmp]); const c = read(tmp), p = Math.max(...c.map(x => D.truePeak(x))), v = p > 3 ? 10 ** (p / 20) : p; if (v <= TOP) return c; g *= TOP / v * .985; } throw new Error(name + ': 봉우리가 줄지 않음'); };
  if (!M.loop) pack(fit(o.st)); else {
    const A = Math.round(M.loop[0] * SR), B = Math.round(M.loop[1] * SR); let best = null; // ogg의 오차로 이어 붙인 자리에 생기는 작은 층은, 반복이 끝나는 앞뒤 10ms에 그만큼을 완만하게 보태 없앤다
    const R = 480, mend = (st, c) => st.forEach((x, i) => { const d = c[i][A] - c[i][B]; for (let k = -R; k < R; k++) if (B + k < n) x[B + k] += d / g * (.5 + .5 * Math.cos(Math.PI * k / R)); });
    all: for (const s of o.score.slips.slice(0, TRY)) { const st = fit(o.score.cut(s)); for (let k = 0; k < 4; k++) { const c = pack(st), q = knock(c, A, B); if (!best || q < best.q) { best = { s, q }; fs.copyFileSync(tmp, tmp + '.best'); fs.copyFileSync(wav, wav + '.best'); } if (q < 2.5) break all; mend(st, c); } }
    fs.renameSync(tmp + '.best', tmp); fs.renameSync(wav + '.best', wav); note = `늦춤 ${(best.s / SR * 1000).toFixed(1)}ms 이음매 ${best.q.toFixed(1)}dB `;
  }
  if (path.resolve(work) !== path.resolve(OUT)) fs.copyFileSync(tmp, path.join(OUT, name + '.ogg')); console.log(`${name.padEnd(12)} ${((Date.now() - t) / 1000).toFixed(0)}초 ${(fs.statSync(tmp).size / 1e6).toFixed(2)}MB ${note}| ${o.info}`);
}
