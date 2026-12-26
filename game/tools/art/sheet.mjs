// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 병사와 장수의 그림판을 게임에서 쓰는 모양으로 다듬는다. 초록 바탕을 걷어 내고, 칸마다 발밑과 몸통을 맞춰 다시 놓는다.
// node sheet.mjs <원본.png> <이름> <foot|horse> [--cols 4 --rows 3] [--out 폴더] [--check 확인그림.png] [--flip 칸,칸] [--body 200] [--scale 0.9]
//   foot  = 4x3칸, 칸 384x340, 선 사람 200px     0 서기 1~3 걷기 4~5 달리기 6 뒤로 당김 7 내지름 8 맞음 9 날아감 10 쓰러짐 11 함성
//   horse = 3x3칸, 칸 512x340, 말 탄 사람 250px  0 서기 1 모은 발 2 뻗은 발 3 당김(장수: 무기를 뒤로) 4 내지름 5 둘째 공격(기병: 맞음) 6 맞음(기병: 굴러떨어짐) 7 쓰러짐 8 함성
//   --dry 아무것도 쓰지 않고, 맞닿은 칸과 원본에서 잘린 무기만 알린다
//   --flip 왼쪽을 보게 그려진 칸을 뒤집는다(예: --flip 3,8). 모두 뒤집으려면 --flip all
// node sheet.mjs --measure <폴더>     폴더에 있는 그림판을 다시 읽어 sheets.json의 red와 hand만 고쳐 적는다
// 결과: <out>/<이름>.webp 와 <out>/sheets.json 의 한 줄
//   { kind, cols, rows, cw, ch, ax, ay, body 선 키(px), box:[칸마다 x0,y0,x1,y1], off:[칸마다 몸통이 ax에서 밀린 px], tip:[칸마다 무기 끝 x,y],
//     red 붉은 천의 보통 밝기(선형 빛의 빨강), hand:[x,y] 앞으로 내지른 칸에서 가장 앞으로 나간 무기 끝, cut:[원본에서 무기가 잘려 쓰지 않는 칸] }
//   확인 그림은 위가 바랜 풀빛, 아래가 어두운 바탕이다. 초록 테나 잘린 무기가 없는지, 노란 세로줄에 몸통이 서 있는지 본다.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const A = process.argv.slice(2), opt = (k, d) => { const i = A.indexOf('--' + k); return i < 0 ? d : A[i + 1]; };
const [src, name, kind = 'foot'] = A, FOOT = kind === 'foot', cols = +opt('cols', FOOT ? 4 : 3), rows = +opt('rows', 3), NC = cols * rows, CW = FOOT ? 384 : 512, CH = 340, BODY = +opt('body', FOOT ? 200 : 250), out = opt('out', '.'), AX = CW / 2, AY = CH - 6;
if (A[0] !== '--measure' && (!src || !name || !fs.existsSync(src))) { console.log('쓰는 법: node sheet.mjs <원본.png> <이름> <foot|horse> [--out 폴더] [--check 그림.png] [--flip 칸,칸]'); process.exit(1); }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, LIN = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
// 다 놓은 그림(rgba)에서 잰다. 붉은 천을 고르는 셈은 src/gfx/chars/figure.js의 셰이더와 같다
function measure(o, { cols, cw, ch, rows, kind }) {
  const red = [], W = cols * cw; for (let i = 0; i < W * rows * ch; i += 3) { if (o[i * 4 + 3] < 230) continue; const R = LIN[o[i * 4]], r = Math.sqrt(R), g = Math.sqrt(LIN[o[i * 4 + 1]]), b = Math.sqrt(LIN[o[i * 4 + 2]]), lo = Math.min(g, b), S = (r - lo) / r; if (R < .03 || r < g || r < b || S < .4) continue; if ((g - b) / (r - lo) * 60 + Math.max(0, .78 - S) * 30 < 12) red.push(R); }
  red.sort((a, b) => a - b); const k = kind === 'horse' ? 4 : 7, X = k % cols * cw, Y = (k / cols | 0) * ch; let hand = [cw / 2, ch / 3];   // 말발굽이나 앞발에 속지 않게 등보다 높은 곳만 본다
  find: for (let x = cw - 1; x > cw / 2; x--) for (let y = 0; y < ch * (kind === 'horse' ? .66 : .74); y++) if (o[((Y + y) * W + X + x) * 4 + 3] > 150) { hand = [x, y]; break find; }
  return { red: red.length > 300 ? +clamp(red[red.length >> 1], .16, .5).toFixed(3) : .34, hand };
}
const save = (file, all) => fs.writeFileSync(file, '{\n' + Object.keys(all).sort().map(k => JSON.stringify(k) + ': ' + JSON.stringify(all[k])).join(',\n') + '\n}\n');
if (A[0] === '--measure') { const J = path.join(A[1] || '.', 'sheets.json'), old = JSON.parse(fs.readFileSync(J, 'utf8')), M = {}; for (const [n, s] of Object.entries(old)) try { const r = spawnSync('ffmpeg', ['-v', 'error', '-i', path.join(A[1] || '.', n + '.webp'), '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1 << 28 }); if (r.status) throw new Error(String(r.stderr)); M[n] = measure(r.stdout, s); console.log(n.padEnd(14), '천', M[n].red, '무기 끝', M[n].hand.join(',')); } catch (e) { console.log(n, '못 읽음', String(e.message).slice(0, 80)); }
  const now = JSON.parse(fs.readFileSync(J, 'utf8')); for (const n of Object.keys(M)) if (now[n]) Object.assign(now[n], M[n]); save(J, now); process.exit(0); }
const ff = (a, input) => { const r = spawnSync('ffmpeg', ['-v', 'error', ...a], { input, maxBuffer: 1 << 28 }); if (r.status) throw new Error(String(r.stderr)); return r.stdout; };
const [W, H] = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', src], { encoding: 'utf8' }).stdout.trim().split(',').map(Number), px = new Uint8Array(ff(['-i', src, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'])), N = W * H;

// 1. 초록 걷어 내기: 바탕색을 가장자리에서 재고, 가장자리 화소에서 초록을 빼 본디 색을 되찾는다
const al = new Float32Array(N), col = new Float32Array(N * 3); let key = [0, 0, 0], kn = 0;
for (let x = 0; x < W; x += 3) for (const y of [2, H - 3]) { const i = (y * W + x) * 4; if (px[i + 1] - Math.max(px[i], px[i + 2]) > 90) { key[0] += px[i]; key[1] += px[i + 1]; key[2] += px[i + 2]; kn++; } } key = kn ? key.map(v => v / kn) : [0, 255, 0];
let had = false; for (let i = 3; i < px.length; i += 4) if (px[i] < 250) { had = true; break; } const K = Math.max(60, key[1] - Math.max(key[0], key[2]));
for (let i = 0; i < N; i++) { const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2]; let a = had ? px[i * 4 + 3] / 255 : 1 - clamp((g - Math.max(r, b) - 14) / (K * .72 - 14), 0, 1); if (a < .06) a = 0;
  al[i] = a; const q = a > .02 ? a : 1; let R = (r - (1 - a) * key[0]) / q, G = (g - (1 - a) * key[1]) / q, B = (b - (1 - a) * key[2]) / q; if (had) { R = r; G = g; B = b; } G = Math.min(G, Math.max(R, B) + 6); col[i * 3] = clamp(R, 0, 255); col[i * 3 + 1] = clamp(G, 0, 255); col[i * 3 + 2] = clamp(B, 0, 255); }

// 2. 덩어리 찾기(2px 네모로 거칠게). 덩어리의 무게중심으로 칸을 정한다
const cw = W / cols, ch = H / rows, S = 2, w = Math.ceil(W / S), h = Math.ceil(H / S), lo = new Uint8Array(w * h); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (al[y * W + x] > .35) lo[(y / S | 0) * w + (x / S | 0)] = 1;
const lab = new Int32Array(w * h).fill(-1), blobs = [], D8 = [-1, 0, 1].flatMap(y => [-1, 0, 1].map(x => [x, y])).filter(d => d[0] || d[1]);
const near = (q, f) => { const x = q % w, y = q / w | 0; for (const [dx, dy] of D8) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h) f(Y * w + X); } }, sum = id => { let n = 0, sx = 0, sy = 0; for (const q of blobs[id].px) { n++; sx += q % w; sy += q / w | 0; } Object.assign(blobs[id], { n, x: (sx / n + .5) * S, y: (sy / n + .5) * S }); };
for (let s = 0; s < w * h; s++) { if (!lo[s] || lab[s] >= 0) continue; const id = blobs.length, st = [s], list = []; lab[s] = id; while (st.length) { const q = st.pop(); list.push(q); near(q, t => { if (lo[t] && lab[t] < 0) { lab[t] = id; st.push(t); } }); } blobs.push({ px: list }); sum(id); }
// 옆 칸 사람과 맞닿아 한 덩어리가 된 것을 가른다: 칸 가운데마다 씨를 놓고 두꺼운 곳부터 차례로 번지게 한다. 칼끝이 옆 사람의 발굽에 스친 것처럼 가장 가늘게 이어진 곳에서 갈린다
const thick = new Uint16Array(w * h).fill(0); for (let q = 0; q < w * h; q++) { const x = q % w, y = q / w | 0; if (al[Math.min(H - 1, y * S) * W + Math.min(W - 1, x * S)] > .5) thick[q] = x && y ? Math.min(thick[q - 1] + 2, thick[q - w] + 2, thick[q - w - 1] + 3, x < w - 1 ? thick[q - w + 1] + 3 : 999) : 1; } for (let q = w * h - 1; q >= 0; q--) { const x = q % w, y = q / w | 0; if (thick[q]) thick[q] = x < w - 1 && y < h - 1 ? Math.min(thick[q], thick[q + 1] + 2, thick[q + w] + 2, thick[q + w + 1] + 3, x ? thick[q + w - 1] + 3 : 999) : 1; }
const cellOf = q => Math.min(rows - 1, ((q / w | 0) + .5) * S / ch | 0) * cols + Math.min(cols - 1, (q % w + .5) * S / cw | 0), inCore = q => { const u = ((q % w + .5) * S / cw) % 1, v = (((q / w | 0) + .5) * S / ch) % 1; return u > .27 && u < .73 && v > .2 && v < .92; };
const areas = blobs.map(b => b.n).sort((a, b) => b - a), typical = areas[Math.min(areas.length - 1, NC >> 1)] || 1, warn = [];
for (let id = 0, n0 = blobs.length; id < n0; id++) { const b = blobs[id], core = {}; for (const q of b.px) if (inCore(q)) { const k = cellOf(q); (core[k] ||= []).push(q); } const ks = Object.keys(core).filter(k => core[k].length > typical * .22); if (ks.length < 2) continue; warn.push(`칸 ${ks.join('·')}이 맞닿아 갈랐음`);
  const who = new Map(), Q = []; let top = 0; const add = (q, k, v) => { (Q[v] ||= []).push([q, k]); if (v > top) top = v; }; ks.forEach(k => { for (const q of core[k]) if (cellOf(q) === +k) who.set(q, +k); for (const q of core[k]) near(q, t => { if (lab[t] === id && !who.has(t)) add(t, +k, thick[t]); }); });
  for (; top >= 0; top--) { const L = Q[top] || []; for (let i = 0; i < L.length; i++) { const [q, k] = L[i]; if (who.has(q)) continue; who.set(q, k); near(q, t => { if (lab[t] === id && !who.has(t)) add(t, k, Math.min(top, thick[t])); }); } }
  const parts = {}; for (const q of b.px) (parts[who.get(q) ?? ks[0]] ||= []).push(q); b.px = []; b.n = 0; for (const k of Object.keys(parts)) { const id2 = blobs.length; for (const q of parts[k]) lab[q] = id2; blobs.push({ px: parts[k], fix: +k }); sum(id2); } }
for (const b of blobs) { if (!b.n) { b.k = -1; continue; } b.k = b.fix ?? Math.min(rows - 1, b.y / ch | 0) * cols + Math.min(cols - 1, b.x / cw | 0); }
const main = []; for (const b of blobs) if (b.k >= 0 && (!main[b.k] || b.n > main[b.k].n)) main[b.k] = b;
// 떨어진 조각(놓친 칼, 깃털)은 가장 가까운 사람의 것으로 한다. 아주 작은 티끌은 버린다
for (const b of blobs) { if (b.k < 0 || b === main[b.k]) continue; if (b.n < Math.max(10, typical * .003)) { b.k = -1; continue; } let best = 1e9; const x = b.x, y = b.y; for (const m of main) { if (!m || m.n < typical * .2) continue; let d = 1e9; for (let i = 0; i < m.px.length; i += 7) { const q = m.px[i], e = Math.hypot((q % w + .5) * S - x, ((q / w | 0) + .5) * S - y); if (e < d) d = e; } if (d < best) { best = d; b.k = m.k; } } if (best > cw * .4) b.k = -1; }

// 3. 칸마다 실제 크기와 몸통(가는 무기를 뺀 것)을 잰다. 기준 길이는 선 사람의 넓이에서 얻는다
const ref = Math.sqrt((main[0]?.n || typical) * S * S), T = ref * (FOOT ? .19 : .13), thin = ref * (FOOT ? .10 : .075), cells = [];
for (let k = 0; k < NC; k++) { let x0 = W, y0 = H, x1 = -1, y1 = -1; const own = (x, y) => { const L = lab[(y / S | 0) * w + (x / S | 0)]; return L >= 0 && blobs[L].k === k; }, r0 = clamp(((k / cols | 0) - .5) * ch | 0, 0, H), r1 = clamp(((k / cols | 0) + 1.5) * ch | 0, 0, H), c0 = clamp((k % cols - .6) * cw | 0, 0, W), c1 = clamp((k % cols + 1.6) * cw | 0, 0, W);
  for (let y = r0; y < r1; y++) for (let x = c0; x < c1; x++) if (al[y * W + x] > .35 && own(x, y)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  let by0 = y1, sx = 0, sn = 0; for (let y = y0; y <= y1; y++) { let run = 0; for (let x = x0; x <= x1 + 1; x++) { const on = x <= x1 && al[y * W + x] > .5 && own(x, y); if (on) run++; else { if (run >= T) { if (y < by0) by0 = y; sx += (x - run / 2) * run; sn += run; } run = 0; } } }
  const cx = sn ? sx / sn : (x0 + x1) / 2; let foot = y1; for (let y = y1; y > y0; y--) { let n = 0; for (let x = Math.max(x0, cx - ref * .62 | 0); x <= Math.min(x1, cx + ref * .62); x++) if (al[y * W + x] > .5 && own(x, y)) n++; if (n >= thin) { foot = y; break; } }   // 발끝: 몸 가까이에 어느 만큼 넓게 그려진 가장 낮은 줄. 늘어진 무기 끝에 속지 않는다
  cells.push({ x0, y0, x1, y1, by0, foot, cx, own, ok: x1 > x0 }); }
// 원본에서 끝이 잘려 뭉툭해진 칼을 뾰족하게 다듬는다. 그린 끝에는 언제나 먹선이 있지만, 잘린 끝은 맨 윗줄부터 맨 쇠(밝은 잿빛)가 드러나고 폭이 그대로 이어진다.
// 칼이 아닌 것(창날, 도끼, 활)이 잘렸으면 cut에 적고 알린다. 게임은 그 칸을 쓰지 않는다. 그린 끝은 몇 점에서 시작해 점점 넓어지지만, 칸이 나뉘는 줄에서 잘린 끝은 첫 줄부터 제 폭이다
const cut = [];
cells.forEach((c, k) => {
  if (!c.ok) return; const lum = i => px[i] * .3 + px[i + 1] * .59 + px[i + 2] * .11, grey = i => { const v = Math.max(px[i], px[i + 1], px[i + 2]); return v - Math.min(px[i], px[i + 1], px[i + 2]) < v * .3; };
  const runs = y => { const L = []; for (let x = c.x0, from = -1; x <= c.x1 + 1; x++) { const on = x <= c.x1 && al[y * W + x] > .5 && c.own(x, y); if (on && from < 0) from = x; if (!on && from >= 0) { L.push([from, x]); from = -1; } } return L; }, near = (y, m) => runs(y).reduce((p, q) => !p || Math.abs(q[0] + q[1] - 2 * m) < Math.abs(p[0] + p[1] - 2 * m) ? q : p, null);
  const y0 = c.y0 + 1, top = runs(y0).sort((p, q) => q[1] - q[0] - (p[1] - p[0]))[0]; if (!top) return; const wide = top[1] - top[0], m0 = (top[0] + top[1]) / 2; let steel = 0; for (let x = top[0]; x < top[1]; x++) { const i = (y0 * W + x) * 4; if (lum(i) > 72 && grey(i)) steel++; }
  let same = wide >= 12 && wide <= 34 && steel >= wide * .5; for (let d = 1, m = m0; same && d <= 10; d++) { const r = near(y0 + d, m); same = !!r && Math.abs(r[1] - r[0] - wide) <= wide * .2; if (r) m = (r[0] + r[1]) / 2; }
  if (!same) { const low = Math.max(0, ...runs(y0 + 7).map(r => r[1] - r[0])); if (Math.abs(c.y0 - Math.floor(k / cols) * ch) <= 4 && wide >= 10 && wide >= low * .8) cut.push(k), warn.push(`칸 ${k}의 위쪽이 원본에서 잘렸음(다시 그려야 함)`); return; }
  for (let d = 0, len = Math.round(wide * 2.1), m = m0; d < len; d++) {
    const y = c.y0 + d, r = near(y, m); if (!r) continue; m = (r[0] + r[1]) / 2; const half = wide * .5 * (d / len) ** .62, lean = wide * .22 * (1 - d / len);
    for (let x = r[0]; x < r[1]; x++) { const e = half - Math.abs(x + .5 - m - lean); if (e < 0) al[y * W + x] = clamp(1 + e, 0, 1); if (e < 2.4) { const q = clamp((2.4 - e) / 1.4, 0, 1), i = (y * W + x) * 3; col[i] += (30 - col[i]) * q; col[i + 1] += (21 - col[i + 1]) * q; col[i + 2] += (17 - col[i + 2]) * q; } }
  }
  warn.push(`칸 ${k}의 무기 끝이 원본에서 잘려 뾰족하게 다듬었음`);
});
const empty = cells.map((c, i) => c.ok ? -1 : i).filter(i => i >= 0); if (empty.length) warn.push('빈 칸 ' + empty.join(','));
if (A.includes('--dry')) { console.log(name, warn.length ? '| ' + warn.join(' | ') : '괜찮음'); process.exit(0); }
const base = []; for (let r = 0; r < rows; r++) { const L = cells.slice(r * cols, r * cols + cols).filter(c => c.ok).map(c => c.foot).sort((a, b) => a - b); base[r] = L[L.length >> 1]; }
const flip = opt('flip', ''), flips = new Set(flip === 'all' ? cells.map((_, i) => i) : flip.split(',').filter(Boolean).map(Number));
const idle = cells.find(c => c.ok), tall = idle.foot - idle.by0, scale = +opt('scale', 0) || Math.min(BODY / tall, ...cells.filter(c => c.ok).map(c => Math.min((CH - 10) / (c.y1 - c.y0 + 1), (CW - 8) / (c.x1 - c.x0 + 1), (CW / 2 - 4) / Math.max(c.cx - c.x0, c.x1 - c.cx) * 1.3)));

// 4. 다시 놓기: 미리 곱한 색으로 줄여야 가장자리가 하얗게 뜨지 않는다. 발밑은 줄마다 같은 바닥에 맞추고, 뜬 칸은 뜬 만큼 둔다
const oW = CW * cols, oH = CH * rows, res = new Float32Array(oW * oH * 4), box = [], off = [], tip = [], lanc = (t, a = 2) => { t = Math.abs(t); if (t < 1e-6) return 1; if (t >= a) return 0; const p = Math.PI * t; return a * Math.sin(p) * Math.sin(p / a) / (p * p); };
for (let k = 0; k < NC; k++) { const c = cells[k]; if (!c.ok) { box.push([0, 0, 0, 0]); off.push(0); tip.push([AX, AY - BODY]); continue; } const r = k / cols | 0, foot = c.foot >= base[r] - ch * .07 ? c.foot : base[r], m = flips.has(k);
  const L = m ? c.cx - c.x1 : c.x0 - c.cx, Rr = m ? c.cx - c.x0 : c.x1 - c.cx; let dx = 0; if (AX + L * scale < 3) dx = 3 - (AX + L * scale); if (AX + dx + Rr * scale > CW - 3) dx = CW - 3 - Rr * scale - AX; let oy = AY - foot * scale; oy -= Math.max(0, oy + c.y1 * scale - (CH - 2)); oy += Math.max(0, 2 - (oy + c.y0 * scale));   // 몸통을 가운데(AX)에 세우고, 긴 무기가 칸을 넘으면 넘는 만큼 옆으로 민다(민 만큼 off에 적는다)
  const sxOf = x => { const u = (x + .5 - AX - dx) / scale; return (m ? c.cx - u : c.cx + u) - .5; }, X0 = Math.max(0, Math.floor(AX + dx + L * scale) - 2), X1 = Math.min(CW - 1, Math.ceil(AX + dx + Rr * scale) + 2), Y0 = Math.max(0, Math.floor(oy + c.y0 * scale) - 2), Y1 = Math.min(CH - 1, Math.ceil(oy + c.y1 * scale) + 2), sup = Math.max(1, 1 / scale), R = 2 * sup;
  let bx0 = CW, by0 = CH, bx1 = 0, by1 = 0, far = 0, tp = [AX + dx, AY - BODY]; const hy = AY - (foot - (c.y0 + c.foot) / 2) * scale, mid = Math.min(hy, AY - tall * scale * .5);
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const fx = sxOf(x), fy = (y + .5 - oy) / scale - .5; let a = 0, rr = 0, gg = 0, bb = 0, wt = 0; for (let j = Math.ceil(fy - R); j <= fy + R; j++) { if (j < 0 || j >= H) continue; const wy = lanc((j - fy) / sup); if (!wy) continue; for (let i = Math.ceil(fx - R); i <= fx + R; i++) { if (i < 0 || i >= W) continue; const q = wy * lanc((i - fx) / sup), s = j * W + i; wt += q; if (al[s] > 0 && c.own(i, j)) { const g = q * al[s]; a += g; rr += g * col[s * 3]; gg += g * col[s * 3 + 1]; bb += g * col[s * 3 + 2]; } } }
    if (a / wt > .012) { const d = ((r * CH + y) * oW + (k % cols) * CW + x) * 4, aa = Math.min(1, a / wt); res[d] = clamp(rr / a, 0, 255); res[d + 1] = clamp(gg / a, 0, 255); res[d + 2] = clamp(bb / a, 0, 255); res[d + 3] = aa * 255; if (aa > .08) { if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; } if (aa > .6) { const e = Math.hypot(x - AX - dx, (y - mid) * 1.1); if (e > far) { far = e; tp = [x, y]; } } } }
  box.push([bx0, by0, bx1, by1]); off.push(+dx.toFixed(1)); tip.push(tp); }

// 5. 투명한 곳에도 가까운 색을 번지게 둔다(줄여 저장할 때 가장자리가 어두워지거나 초록이 배지 않게). 칸 하나씩, 여덟 겹
const o8 = new Uint8Array(oW * oH * 4), N2 = oW * oH; for (let i = 0; i < res.length; i++) o8[i] = clamp(Math.round(res[i]), 0, 255);
{ let done = new Uint8Array(N2); for (let i = 0; i < N2; i++) done[i] = o8[i * 4 + 3] > 40 ? 1 : 0; for (let pass = 0; pass < 8; pass++) { const nx = done.slice(); for (let y = 1; y < oH - 1; y++) for (let x = 1; x < oW - 1; x++) { const i = y * oW + x; if (done[i]) continue; let n = 0, r = 0, g = 0, b = 0; for (const [dx, dy] of D8) { const j = i + dy * oW + dx; if (done[j]) { n++; r += o8[j * 4]; g += o8[j * 4 + 1]; b += o8[j * 4 + 2]; } } if (n) { o8[i * 4] = r / n; o8[i * 4 + 1] = g / n; o8[i * 4 + 2] = b / n; nx[i] = 1; } } done = nx; } }
fs.mkdirSync(out, { recursive: true }); const raw = ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${oW}x${oH}`, '-i', '-'], buf = Buffer.from(o8.buffer), file = path.join(out, name + '.webp');
ff(['-y', ...raw, '-c:v', 'libwebp', '-quality', opt('quality', '92'), '-compression_level', '6', '-pix_fmt', 'bgra', file], buf);
const J = path.join(out, 'sheets.json'), all = fs.existsSync(J) ? JSON.parse(fs.readFileSync(J, 'utf8')) : {}; all[name] = { kind, cols, rows, cw: CW, ch: CH, ax: AX, ay: AY, body: +(tall * scale).toFixed(1), box, off, tip, ...(cut.length ? { cut } : {}), ...measure(o8, { cols, rows, cw: CW, ch: CH, kind }) }; save(J, all);
// 6. 확인 그림: 저장한 webp를 다시 읽어 두 바탕에 얹고, 몸통 자리와 무기 끝을 표시한다
const chk = opt('check'); if (chk) { const back = new Uint8Array(ff(['-i', file, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'])), pic = new Uint8Array(oW * oH * 2 * 3), bg = [[138, 143, 120], [38, 34, 40]]; for (let q = 0; q < 2; q++) for (let i = 0; i < N2; i++) { const a = back[i * 4 + 3] / 255, d = (q * N2 + i) * 3, x = i % oW % CW, y = (i / oW | 0) % CH, k = ((i / oW | 0) / CH | 0) * cols + (i % oW / CW | 0), line = !x || !y; for (let c = 0; c < 3; c++) pic[d + c] = line ? 0 : bg[q][c] * (1 - a) + back[i * 4 + c] * a; const [tx, ty] = tip[k]; if (!q && (Math.abs(x - AX - off[k]) < .6 && y > AY || Math.hypot(x - tx, y - ty) < 4)) { pic[d] = 255; pic[d + 1] = 230; pic[d + 2] = 0; } if (!q && y === AY) { pic[d] = 255; pic[d + 1] = 230; pic[d + 2] = 0; } }
  ff(['-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${oW}x${oH * 2}`, '-i', '-', '-frames:v', '1', chk], Buffer.from(pic.buffer)); }
console.log(name, `${W}x${H}`, '축소', scale.toFixed(3), '선 키', all[name].body, '칸', cells.filter(c => c.ok).length + '/' + NC, (fs.statSync(file).size / 1024 | 0) + 'KB', off.some(Boolean) ? '민 칸 ' + off.map((v, i) => v ? `${i}:${v | 0}` : '').filter(Boolean).join(' ') : '', warn.length ? '| ' + warn.join(' | ') : '');
