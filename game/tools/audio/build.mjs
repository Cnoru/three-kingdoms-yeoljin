// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 소리 만들기. 실행: node build.mjs <작업 폴더> 이름...   (이름: 효과음, 이어지는 소리, 음악 이름 또는 sfx, loops, music, all)
//             node build.mjs <작업 폴더> manifest       (src/audio/manifest.js 다시 쓰기)
//             node build.mjs <작업 폴더> credits        (docs/credits.md의 소리 부분 다시 쓰기)
// 작업 폴더에 WAV와 정보(json)를 두고, 완성된 ogg는 assets/audio/에 넣는다.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath, pathToFileURL } from 'node:url';
import * as D from './dsp.mjs'; import { S, L as LP, applyWet } from './sfx.mjs'; import './battle.mjs'; import './ui.mjs'; import './blows.mjs'; import { begin, used } from './rec.mjs'; import { SRC } from './rawlist.mjs'; import { SFX, LOOPS, MUSIC, GROUPS } from './list.mjs'; import { decode } from './pic.mjs';
const { SR, sec, db } = D, HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..'), OUT = path.join(ROOT, 'assets/audio'), MAN = path.join(ROOT, 'src/audio/manifest.js');
export const encode = (wav, ogg, q) => { fs.mkdirSync(path.dirname(ogg), { recursive: true }); execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', wav, '-map_metadata', '-1', '-c:a', 'libvorbis', '-q:a', String(q), '-ar', '48000', ogg]); };
// 압축하면 봉우리가 조금 솟는다. 다시 풀어서 재고, 천장을 넘으면 그만큼 낮춰서 다시 묶는다.
export function pack(x, wav, ogg, q, ceil = -1.8) { const cs = Array.isArray(x) ? x : [x]; for (let k = 0; ; k++) { D.writeWav(wav, x); encode(wav, ogg, q); const p = D.toDb(D.truePeak(decode(ogg, cs.length))); if (p <= ceil || k > 4) return p; for (const c of cs) D.mul(c, db(ceil - p - .04)); } }
// 여럿을 한꺼번에: 묶고 풀어 재는 일을 ffmpeg 한 번씩으로 한다. list는 { x, wav, ogg, q } 의 줄
export function packAll(list, ceil = -1.8) {
  let todo = list.map(o => ({ ...o, cs: Array.isArray(o.x) ? o.x : [o.x] })); for (let k = 0; k < 6 && todo.length; k++) { for (const o of todo) { fs.mkdirSync(path.dirname(o.ogg), { recursive: true }); D.writeWav(o.wav, o.x); }
    for (let a = 0; a < todo.length; a += 24) { const p = todo.slice(a, a + 24), run = v => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...v]); run([...p.flatMap(o => ['-i', o.wav]), ...p.flatMap((o, i) => ['-map', i + ':a', '-map_metadata', '-1', '-c:a', 'libvorbis', '-q:a', String(o.q), '-ar', '48000', o.ogg])]); run([...p.flatMap(o => ['-i', o.ogg]), ...p.flatMap((o, i) => ['-map', i + ':a', '-ar', '48000', '-f', 'f32le', o.wav + '.f32'])]); }
    todo = todo.filter(o => { const b = fs.readFileSync(o.wav + '.f32'), y = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), n = o.cs.length, m = y.length / n, c = Array.from({ length: n }, (_, j) => Float32Array.from({ length: m }, (_, i) => y[i * n + j])); fs.unlinkSync(o.wav + '.f32'); const p = D.toDb(D.truePeak(c)); if (p <= ceil) return false; for (const z of o.cs) D.mul(z, db(ceil - p - .04)); return true; }); }
  if (todo.length) console.log('천장을 넘은 채로 남음', todo.map(o => o.ogg)); return list.length;
}
export const PRE = .15; // 반복 소리의 앞뒤 여분: 압축 때문에 이음매가 튀지 않게 한다

// 효과음 다듬기: 낮은 찌꺼기 자르기, 앞뒤 빈 곳 자르기, 음량 맞추기, 봉우리 누르기
// 봉우리를 둥글게 깎는다: 반쯤 넘는 곳부터 부드럽게 눕힌다
const knee = (x, c) => { const t = c * .5; return D.shape(x, v => { const a = Math.abs(v); return a <= t ? v : Math.sign(v) * (t + (c - t) * Math.tanh((a - t) / (c - t))); }); };
export function finish(x, { L, ceil = -1.8, bal, eq: eqMax = 8 }) {
  const w = x.ir && x; let eq = null; if (bal) { eq = D.balance(x, bal, eqMax); x = eq.x; } if (w) x = applyWet(x, w); D.hp(x, 34); const pk = D.peak(x); let a = 0; while (a < x.length && Math.abs(x[a]) < pk * .004) a++; a = Math.max(0, a - 24);
  let b = x.length; const h = 240; while (b > a + h * 2 && D.rms(x, b - h, b) < pk * .0011) b -= h; x = x.slice(a, Math.min(x.length, b + h)); D.fade(x, .0003, Math.min(.03, x.length / SR * .15));
  let g = 0; for (let i = 0; i < 4; i++) { const y = knee(D.mul(D.copy(x), db(g || 0)), db(ceil)); g += L - D.loud(y, .1); if (i === 3) { const z = D.limit(knee(D.mul(x, db(g)), db(ceil)), db(ceil), .001, .03); return { x: z, cut: g + D.toDb(pk) - ceil, eq }; } }
}
function loopFile(st, L) { const n = st[0].length, p = sec(PRE), g = db(L - D.lufs(st.map(c => { const y = new Float32Array(n * 2); y.set(c); y.set(c, n); return y; }))); const o = st.map(c => { const y = new Float32Array(n + p * 2); for (let i = 0; i < y.length; i++) y[i] = c[((i - p) % n + n) % n] * g; return y; }); D.limit(o, db(-1.8), .004, .12); return o; }

// 네 마디마다의 시각: 떠났다 돌아온 곡을 대목의 처음부터 다시 틀 때 쓴다
const marksOf = s => Array.from({ length: Math.floor(s.bars / 4) }, (_, i) => +s.T(i * 4 * s.bar).toFixed(3));
const jobs = []; // 묶을 것을 모았다가 끝에 한꺼번에 한다
async function make(name, work) {
  const s = SFX.find(q => q.name === name), l = LOOPS.find(q => q.name === name), m = MUSIC.find(q => q.name === name), t = Date.now();
  if (s?.as) return console.log(name.padEnd(15), s.as + '의 파일을 함께 쓴다'); begin();
  if (s) { const durs = [], cuts = []; for (let i = 0; i < s.n; i++) { const r = D.rng(`${name}/${i}/1`), f = finish(S[name](r, i), s), id = `${name}-${i + 1}`; jobs.push({ x: f.x, wav: path.join(work, id + '.wav'), ogg: path.join(OUT, 'sfx', id + '.ogg'), q: 6 }); durs.push(+(f.x.length / SR).toFixed(3)); cuts.push(f.cut.toFixed(1) + (f.eq ? `(${f.eq.gain.join(',')}|${f.eq.err.toFixed(1)})` : '')); } fs.writeFileSync(path.join(work, name + '.json'), JSON.stringify({ kind: 'sfx', name, durs, rec: used() })); console.log(name.padEnd(15), `${Date.now() - t} ms`, '길이', durs.join(' '), '눌림 dB', cuts.join(' ')); }
  else if (l) { const st = LP[name](D.rng(name + '/1')).map(c => { const y = new Float32Array(c.length * 2); y.set(c); y.set(c, c.length); D.hp(y, 30); return y.slice(c.length); }); const n = st[0].length, o = loopFile(st, l.L); jobs.push({ x: o, wav: path.join(work, name + '.wav'), ogg: path.join(OUT, 'loop', name + '.ogg'), q: 5 }); fs.writeFileSync(path.join(work, name + '.json'), JSON.stringify({ kind: 'loop', name, loop: [PRE, +(PRE + n / SR).toFixed(6)], rec: used() })); console.log(name.padEnd(15), `${Date.now() - t} ms`, '반복', (n / SR).toFixed(3)); }
  else if (m) { const { render } = await import(pathToFileURL(path.join(HERE, 'music.mjs'))); const o = render(name); D.writeWav(path.join(work, name + '.wav'), o.st); encode(path.join(work, name + '.wav'), path.join(OUT, 'music', name + '.ogg'), 5); fs.writeFileSync(path.join(work, name + '.json'), JSON.stringify({ kind: 'music', name, dur: +(o.st[0].length / SR).toFixed(3), loop: o.loop, bpm: o.bpm, once: o.once, marks: marksOf(o.score) })); console.log(name.padEnd(15), `${Date.now() - t} ms`, o.info || ''); }
  else throw new Error('모르는 이름: ' + name);
}
// 압축한 파일에서 앞뒤가 가장 잘 맞는 곳으로 이음매를 옮긴다(뒤쪽 여분 0.3초 안에서)
function seam(file, [a, b], from, to) {
  const x = decode(file, 2), at = i => x[0].length > i ? [x[0][i], x[1][i]] : [0, 0], N = Math.round((b - a) * SR), i0 = Math.round(from * SR), i1 = Math.round(to * SR), M = 96, d = new Float64Array(i1 - i0 + M * 2 + 1), d2 = new Float64Array(d.length); for (let k = 0; k < d.length; k++) { const p = at(i0 - M + k), q = at(i0 - M + k + N), u = p[0] - q[0], v = p[1] - q[1]; d[k] = Math.hypot(u, v); d2[k] = u * u + v * v; }
  let sum = 0, best = 1e9, j = i0; for (let k = 0; k < M * 2; k++) sum += d2[k]; for (let k = 0; k + M * 2 < d.length; k++) { const c = Math.sqrt(sum / (M * 2)) + d[k + M] + d[k + M - 1]; if (c < best) { best = c; j = i0 + k; } sum += d2[k + M * 2] - d2[k]; } return [+(j / SR).toFixed(7), +((j + N) / SR).toFixed(7)];
}
async function manifest(work) {
  let old = { SOUNDS: {}, LOOPS: {}, MUSIC: {} }; if (fs.existsSync(MAN)) try { old = await import(pathToFileURL(MAN)); } catch { /* 처음 만들 때 */ }
  const meta = n => { const f = path.join(work, n + '.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; }, g = v => +db(v).toFixed(3), so = {}, lo = {}, mu = {};
  for (const s of SFX) { const from = s.as || s.name, m = meta(from), was = old.SOUNDS[from], files = Array.from({ length: s.n }, (_, i) => `sfx/${from}-${i + 1}.ogg`).filter(f => fs.existsSync(path.join(OUT, f))); if (!files.length) continue; const durs = m?.durs || was?.durs || [], rec = m?.rec || was?.rec || []; so[s.name] = { files, durs, group: s.group, gain: g(s.gain), vary: s.vary ?? .04, ...(s.duck ? { duck: s.duck } : {}), ...(s.dry ? { dry: 1 } : {}), ...(rec.length ? { rec } : {}), kr: s.kr, ...(s.use ? { use: s.use } : {}) }; }
  for (const l of LOOPS) { const m = meta(l.name) || old.LOOPS[l.name] && { loop: [PRE, PRE + old.LOOPS[l.name].loop[1] - old.LOOPS[l.name].loop[0]] }; if (!m || !fs.existsSync(path.join(OUT, 'loop', l.name + '.ogg'))) continue; const rec = m.rec || old.LOOPS[l.name]?.rec || []; lo[l.name] = { file: `loop/${l.name}.ogg`, loop: seam(path.join(OUT, 'loop', l.name + '.ogg'), m.loop, .03, .27), gain: g(l.gain), ...(rec.length ? { rec } : {}), kr: l.kr, ...(l.use ? { use: l.use } : {}) }; }
  for (const u of MUSIC) { const w = meta(u.name), o = old.MUSIC[u.name], m = w || o; if (!w && o) { mu[u.name] = { ...o, kr: u.kr }; continue; } if (!m || !fs.existsSync(path.join(OUT, 'music', u.name + '.ogg'))) continue; mu[u.name] = { file: `music/${u.name}.ogg`, dur: m.dur, loop: m.loop ? seam(path.join(OUT, 'music', u.name + '.ogg'), m.loop, w ? m.loop[0] : m.loop[0], w ? m.loop[0] + .27 : m.loop[0] + .0001) : null, bpm: m.bpm, ...(m.marks && u.name === 'map' ? { marks: m.marks } : {}), kr: u.kr }; }
  const obj = (o, k) => `export const ${k} = {\n${Object.entries(o).map(([n, v]) => `  ${JSON.stringify(n)}: ${JSON.stringify(v)},`).join('\n')}\n};\n`;
  fs.mkdirSync(path.dirname(MAN), { recursive: true }); fs.writeFileSync(MAN, '// 소리 목록. tools/audio/build.mjs가 만든다. 세기와 무리를 바꾸려면 tools/audio/list.mjs를 고치고 manifest를 다시 만든다.\n// files 변형 파일, durs 길이(초), group 동시에 나는 수를 묶는 무리, gain 배율, vary 높이를 흔드는 폭, duck 음악을 잠깐 줄이는 dB, dry 느린 시간에도 그대로 들림, loop [시작, 끝]초, rec 쓴 녹음(tools/audio/rawlist.mjs), use 언제 나는지\n' + obj(GROUPS, 'GROUPS') + obj(so, 'SOUNDS') + obj(lo, 'LOOPS') + obj(mu, 'MUSIC')); console.log('manifest', Object.keys(so).length, '효과음', Object.keys(lo).length, '반복', Object.keys(mu).length, '음악');
}
// docs/credits.md의 소리 부분만 다시 쓴다. 다른 부분은 건드리지 않는다.
async function credits() {
  const M = await import(pathToFileURL(MAN) + '?' + Date.now()), f = path.resolve(ROOT, '../docs/credits.md'), used = new Set([...Object.values(M.SOUNDS), ...Object.values(M.LOOPS)].flatMap(d => d.rec || [])), L = Object.entries(SRC).filter(([id]) => used.has(id)).map(([, s]) => s), a = '<!-- 소리 시작 -->', b = '<!-- 소리 끝 -->';
  const by = {}; for (const s of L) if (s.from === 'Freesound') (by[s.by] ??= []).push(s.at); const people = Object.keys(by).sort((x, y) => x.toLowerCase() < y.toLowerCase() ? -1 : 1).map(n => by[n].length < 2 ? `[${n}](${by[n][0]})` : `${n} ${by[n].map((u, i) => `[${i + 1}](${u})`).join(' ')}`), packs = [...new Set(L.filter(s => s.from === 'Kenney').map(s => s.at))].map(u => `[${u.split('/').pop()}](${u})`);
  const text = `${a}\n## 효과음\n\n모두 CC0 녹음을 자르고 겹쳐서 제작. 북과 징 소리에는 ‘음악’에 적은 악기 녹음도 사용. 원본 녹음은 저장소에 없음.\n\n- [Kenney](https://kenney.nl): ${packs.join(', ')}\n- [Freesound](https://freesound.org) ${people.length}명: ${people.join(', ')}\n\n소리를 다시 만들 때: 위 주소에서 원본(Freesound는 미리듣기 mp3)을 내려받아 \`game/tools/audio/rawlist.mjs\`에 적힌 이름으로 한 폴더에 두고, 그 폴더를 환경 변수 \`AUDIO_RAW\`에 입력.\n${b}`;
  let t = fs.existsSync(f) ? fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n') : '# 출처\n\n'; const i = t.indexOf(a), j = t.indexOf(b); t = i >= 0 && j > i ? t.slice(0, i) + text + t.slice(j + b.length) : t.replace(/\n*$/, '\n\n') + text + '\n'; fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); console.log('credits', L.length, '녹음', f);
}
if (process.argv[1]?.endsWith('build.mjs')) { const [work, ...names] = process.argv.slice(2); fs.mkdirSync(work, { recursive: true }); const all = names.flatMap(n => n === 'sfx' ? SFX.map(s => s.name) : n === 'loops' ? LOOPS.map(s => s.name) : n === 'music' ? MUSIC.map(s => s.name) : n === 'all' ? [...SFX, ...LOOPS, ...MUSIC].map(s => s.name) : [n]); for (const n of all) n === 'pack' ? packAll(jobs.splice(0)) : n === 'manifest' ? (packAll(jobs.splice(0)), await manifest(work)) : n === 'credits' ? await credits() : await make(n, work); packAll(jobs.splice(0)); if (names.includes('all')) await manifest(work); }
