// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 입체 몸의 자료를 읽는다: 뼈대와 동작(assets/body/man, horse, moves-*), 옷(fig-*), 색 그림(webp).
//   const L = await loadRigs(['man-foot', 'man-ride', 'horse-ride'])   → { man, horse, uClips(동작을 모두 담은 그림), more(묶음들) }   more는 그 싸움에 나오는 무기의 동작을 나중에 더 읽는다
//   const f = await loadFig(gfx, ['spear', 'raw-spear'], ['body', 'weapon'])   앞의 이름부터 찾아 있는 것을 쓴다 → { name, map(겹 그림), dye, height, lods: [기하 …] }
// 동작은 파일에 모형 전체 자리로 적혀 있다. 뼈마다 세 칸으로 담는다: 회전, 자리, 부모 뼈에 견준 자리. 다리는 앞의 자리로 섞어야 디딘 발이 미끄러지지 않고, 팔과 머리는 뒤의 것으로 이어야 짧아지지 않는다.
import * as THREE from 'three';
import { Layers, picture } from '../chars/sheets.js';
import { cloth } from '../chars/gear.js';
import { CLIP } from '../chars/motion.js';
import { ASSETS } from '../../root.js';

const DIR = ASSETS + 'body/', TA = { Float32Array, Uint8Array, Uint32Array, Uint16Array }, FPS = 30; export const BONES = 51, W = BONES * 3, DEEP = 14, TALL = 4096, POLE = 44;       // POLE: 무기를 알아보는 값(aHang.w). 금빛 테의 굵기이고, 그림자도 옅게 한다. 선을 두르지 않는 작은 조각은 1
const get = async f => { const r = await fetch(DIR + f, { cache: 'no-cache' }); if (!r.ok) throw new Error(f + ' ' + r.status); return r; };
export async function unbin(name) { const [j, b] = await Promise.all([get(name + '.json').then(r => r.json()), get(name + '.bin').then(r => r.arrayBuffer())]), go = o => { if (o && typeof o === 'object') { if (typeof o.off === 'number' && TA[o.t]) return new TA[o.t](b, o.off, o.n); for (const k in o) o[k] = go(o[k]); } return o; }; return go(j); }
export const readJson = name => get(name + '.json').then(r => r.json());

// ── 셈(쿼터니언은 [x, y, z, w])
export const qmul = (a, b, o = [0, 0, 0, 0]) => { const [ax, ay, az, aw] = a, [bx, by, bz, bw] = b; o[0] = aw * bx + ax * bw + ay * bz - az * by; o[1] = aw * by - ax * bz + ay * bw + az * bx; o[2] = aw * bz + ax * by - ay * bx + az * bw; o[3] = aw * bw - ax * bx - ay * by - az * bz; return o; };
export const qrot = (q, v, o = [0, 0, 0]) => { const [a, b, c, w] = q, [x, y, z] = v, tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); o[0] = x + w * tx + b * tz - c * ty; o[1] = y + w * ty + c * tx - a * tz; o[2] = z + w * tz + a * ty - b * tx; return o; };
export const qaxis = (x, y, z, a) => { const l = Math.hypot(x, y, z) || 1, s = Math.sin(a / 2) / l; return [x * s, y * s, z * s, Math.cos(a / 2)]; };

// 아직 새 동작이 없을 때 대신 쓰는 무료 동작
const STAND = {
  man: { 'spear:idle': 'ready', 'spear:ready': 'ready', 'spear:brace': 'ready', 'spear:walk': 'walk', 'spear:run': 'run', 'spear:flee': 'run', 'spear:attack1': 'attack1', 'spear:attack2': 'attack2', 'spear:hit': 'ready', 'spear:thrown': 'die1', 'spear:down': 'die1', 'spear:rise': 'ready', 'spear:die1': 'die1', 'spear:die2': 'die2', 'spear:die3': 'die1', 'spear:cheer': 'ready',
    'off:idle': 'rideIdle', 'off:walk': 'ridePace', 'off:gallop': 'rideGallop', 'off:flee': 'rideGallop', 'off:attack1': 'rideAttack1', 'off:attack2': 'rideAttack2', 'off:attack3': 'rideAttack1', 'off:cast': 'rideAttack2', 'off:dash': 'rideGallop', 'off:hit': 'rideIdle', 'off:fall': 'rideIdle', 'off:cheer': 'rideIdle', 'off:rush': 'rideGallop', 'off:leap': 'rideGallop', 'off:land': 'rideAttack1', 'off:blow1': 'rideAttack1', 'off:blow2': 'rideAttack2', 'off:blow3': 'rideAttack1', 'off:blowx': 'rideAttack2', 'off:lift': 'rideIdle', 'off:held': 'rideIdle', 'off:slam': 'rideIdle', 'off:shoot': 'rideAttack1' },
  horse: { 'off:idle': 'idle', 'off:walk': 'pace', 'off:gallop': 'gallop', 'off:flee': 'gallop' },
};
// 윗몸을 돌리거나 꺾을 때 뼈마다의 몫(BRIEF의 "몸 돌리기의 약속")
const manW = n => /^(head|helmet)$/.test(n) ? 1 : /^neck/.test(n) ? .9 : n === 'spine' ? .25 : n === 'spine1' ? .5 : /^(chest|shoulder|arm|forearm|hand_|finger|weapon|projectile|shield|ammo|cape)/.test(n) ? .75 : 0, horseW = n => ({ Horse_Neck: .35, Horse_Neck_1: .6, Horse_Neck_2: .85 })[n] ?? (/Head|ear/.test(n) ? 1 : 0);

// 무기 갈래마다 따로 만든 동작은 길이와 맞는 순간이 off:(장수)나 spear:(병사)와 같다
const BARE = new Set([2, 10, 30, 31]);                                       // 목, 머리, 투구, 목가리개 뼈
const KIN = { one: 'off', two: 'off', obow: 'off', fan: 'off', bear: 'off', archer: 'bow', cross: 'bow' };
let HEAD = new Set();                                                       // 머리와 투구 뼈의 번호
export class Rig {
  constructor(name, raw, more) { this.name = name; this.names = raw.names; this.parent = raw.parent; this.pos = raw.pos; this.spot = raw.spot; this.n = raw.names.length; this.id = Object.fromEntries(raw.names.map((n, i) => [n, i])); this.src = { ...raw.clips }; for (const m of more) if (m) Object.assign(this.src, m.clips); this.clips = {}; }
  // 이름의 동작. 없으면 무료 동작을 표의 길이로 늘이거나 줄여 쓴다
  source(name) { const [set, one] = name.split(':'), want = one && (CLIP[set] || CLIP[KIN[set]])?.[one]; if (this.src[name]) return { ...this.src[name], own: true, hit: this.src[name].hit ?? want?.hit }; const alt = this.src[STAND[this.name][name]]; return alt ? { ...alt, dur: want?.dur || alt.dur, loop: want ? want.loop : alt.loop, own: false } : null; }
  // 한 뼈가 그때 놓인 자리(모형 전체 자리). 무기 끝이나 몸 가운데를 셈할 때 쓴다. out은 [회전 넷, 자리 셋]
  at(c, t, b, out) {
    const s = c.src, u = c.loop ? ((t % c.dur) + c.dur) % c.dur : Math.max(0, Math.min(t, c.dur)), f = u / c.dur * (s.n - 1), a = Math.floor(f), k = f - a, n = Math.min(s.n - 1, a + 1), d = s.data, A = (a * this.n + b) * 7, B = (n * this.n + b) * 7; let q = 0, l = 0; for (let i = 0; i < 4; i++) q += d[A + i] * d[B + i]; q = q < 0 ? -1 : 1;
    for (let i = 0; i < 4; i++) { const v = out[i] = d[A + i] + (d[B + i] * q - d[A + i]) * k; l += v * v; } l = 1 / Math.sqrt(l || 1); for (let i = 0; i < 4; i++) out[i] *= l; for (let i = 4; i < 7; i++) out[i] = d[A + i] + (d[B + i] - d[A + i]) * k; return out;
  }
}

// 동작을 모두 담은 그림. 한 줄이 1/30초의 한 장이고 뼈마다 세 칸(회전, 자리, 부모에 견준 자리)이다. 그래픽 카드의 그림은 세로가 16384까지라, TALL줄이 차면 옆 기둥(W칸)에 이어 담는다. 동작 하나는 한 기둥 안에 다 들어간다
class Reel {
  constructor() { this.at = this.cols = 0; this.D = null; this.uClips = { value: null }; }
  add(list) {
    for (const c of list) { if (this.at % TALL + c.N + 1 > TALL) this.at = (Math.floor(this.at / TALL) + 1) * TALL; c.start = this.at; this.at += c.N + 1; }
    const cols = Math.max(1, Math.ceil(this.at / TALL)), was = this.cols; if (cols > was) { const D = new Float32Array(W * cols * TALL * 4); if (this.D) for (let y = 0; y < TALL; y++) D.set(this.D.subarray(y * W * was * 4, (y + 1) * W * was * 4), y * W * cols * 4); this.D = D; this.cols = cols; this.uClips.value?.dispose(); const t = this.uClips.value = new THREE.DataTexture(D, W * cols, TALL, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; }
    const D = this.D, wide = W * this.cols, g = new Float32Array(7), buf = new Float32Array(BONES * 7);
    for (const { R, src: s, N, start } of list) for (let i = 0; i <= N; i++) {
      const same = s.n === N + 1, r = start + i, base = r % TALL * wide + Math.floor(r / TALL) * W; for (let b = 0; b < R.n; b++) { if (same) { const a = (i * R.n + b) * 7; for (let k = 0; k < 7; k++) buf[b * 7 + k] = s.data[a + k]; } else { R.at({ src: s, dur: 1, loop: false }, i / N, b, g); buf.set(g, b * 7); } }
      for (let b = 0; b < R.n; b++) { const p = R.parent[b], o = (base + b * 3) * 4, x = buf.subarray(b * 7 + 4, b * 7 + 7); D.set(buf.subarray(b * 7, b * 7 + 4), o); D.set(x, o + 4); if (p < 0) { D.set(x, o + 8); continue; } const P = buf.subarray(p * 7, p * 7 + 7); D.set(qrot([-P[0], -P[1], -P[2], P[3]], [x[0] - P[4], x[1] - P[5], x[2] - P[6]]), o + 8); }
    }
    this.uClips.value.needsUpdate = true;
  }
}
export async function loadRigs(groups) {
  const [m, h, G] = await Promise.all([unbin('man'), unbin('horse'), read(groups)]), man = new Rig('man', m, []), horse = new Rig('horse', h, []), reel = new Reel(), had = new Set(groups); HEAD = new Set(man.names.flatMap((n, i) => /^(head|helmet)$/.test(n) ? [i] : []));
  const film = (R, names) => names.flatMap(name => { const s = R.source(name); if (!s) return []; const N = Math.max(1, Math.round(s.dur * FPS)); return [R.clips[name] = { R, name, start: 0, N, dur: s.dur, loop: !!s.loop, hit: s.hit, own: s.own, src: s }]; }), join = L => { const seen = [[man, new Set()], [horse, new Set()]]; for (const [g, clips] of L) { const [R, S] = seen[g.startsWith('horse') ? 1 : 0]; for (let [n, c] of Object.entries(clips)) { if (g === 'man-bow' && n.startsWith('bow:')) n = 'o' + n; R.src[n] = c; S.add(n); } } return seen; };      // 말 탄 장수의 활은 궁병의 활(bow:)과 이름이 겹치지 않게 obow:로 부른다
  join(G); reel.add([man, horse].flatMap(R => film(R, [...new Set([...Object.keys(R.src).filter(n => n.includes(':')), ...Object.keys(STAND[R.name])])])));
  // 뼈대 그림: 줄 0 쉴 때 자리와 깊이, 줄 1 [몫, 팔인가], 줄 2~5 뿌리에서 그 뼈까지의 뼈들
  const T = new Float32Array(BONES * 2 * 6 * 4); [man, horse].forEach((R, r) => { for (let b = 0; b < R.n; b++) { const x = r * BONES + b, L = []; for (let p = b; p >= 0; p = R.parent[p]) L.unshift(p); T.set([...R.pos[b], L.length], x * 4); T.set([(r ? horseW : manW)(R.names[b]), !r && /^(arm|forearm|hand_|finger|weapon|projectile|shield|ammo)/.test(R.names[b]) ? 1 : 0, 0, 0], (BONES * 2 + x) * 4); L.forEach((p, i) => { T[(BONES * 2 * (2 + (i >> 2)) + x) * 4 + (i & 3)] = p; }); } });
  const rig = new THREE.DataTexture(T, BONES * 2, 6, THREE.RGBAFormat, THREE.FloatType); rig.minFilter = rig.magFilter = THREE.NearestFilter; rig.needsUpdate = true;
  // 그 싸움에 나오는 무기의 동작을 더 읽는다. 이미 읽은 묶음은 건너뛴다. 반환: 더해진 이름의 수
  let line = Promise.resolve(); const more = groups => line = line.then(async () => { const want = groups.filter(g => !had.has(g)); if (!want.length) return 0; want.forEach(g => had.add(g)); const add = join(await read(want)).flatMap(([R, S]) => film(R, [...S])); if (add.length) reel.add(add); return add.length; });
  return { man, horse, uClips: reel.uClips, rig, reel, more };
}
const read = groups => Promise.all(groups.map(g => unbin('moves-' + g).then(m => [g, m.clips], () => [g, {}])));

// ── 옷 한 벌
// p.v 다 읽은 것, p.n 그 그림을 쓰는 옷의 수(loadFig가 부탁한 그때부터 센다)
const once = new Map(), keep = (k, f) => { let p = once.get(k); if (!p) { once.set(k, p = f()); p.n = 0; p.then(v => { p.v = v; }, () => { if (once.get(k) === p) once.delete(k); }); } return p; };
export const fileOf = name => keep('fig ' + name, () => unbin('fig-' + name));
const bitmap = async file => createImageBitmap(await (await get(file)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
const LIN = new Float32Array(256); for (let i = 0; i < 256; i++) { const v = i / 255; LIN[i] = v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }
// 붉은 천의 볕 받은 밝기(밝은 쪽에서 다섯째쯤). 칠한 이마다 밝기가 달라도 편의 색이 고르게 나온다. 그림판의 red보다 높게 잡는다: 입체는 볕 받는 면이 더 많이 보여, 같은 값이면 천이 그림판보다 갑절 밝다
// 물들일 두 천의 밝기: [붉은 천의 붉은 값, 짙은 파랑 천의 푸른 값] 밝은 쪽에서 다섯째 몫. 파랑을 고르는 셈은 shade.js의 azure와 같아야 한다
const azure = (r, g, b) => { const R = Math.sqrt(r), G = Math.sqrt(g), B = Math.sqrt(b), d = B - Math.min(R, G), k = (G - R) / d * 60; return B > R && B > G && d / B > .41 && k < 35 && k > -31 && b > .008; };
function tones(im) { const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = 256; c.height = Math.max(1, Math.round(256 * im.height / im.width)); g.drawImage(im, 0, 0, c.width, c.height); const d = g.getImageData(0, 0, c.width, c.height).data, L = [], M = []; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 200) continue; const r = LIN[d[i]], g = LIN[d[i + 1]], b = LIN[d[i + 2]]; if (cloth(r, g, b) > .5) L.push(r); else if (azure(r, g, b)) M.push(b); } return [L, M].map(L => L.length > 40 ? L.sort((a, b) => a - b)[L.length * .8 | 0] : .4); }
// files: 겹마다의 그림 파일(첫 장은 옷 파일이 정한 것). 못 읽은 겹은 첫 장을 쓴다
export const loadMap = (gfx, files) => keep('map ' + files.join(), async () => {
  const L = await Promise.all(files.map(f => bitmap(f).catch(() => null))), a = L[0]; if (!a) throw new Error('그림이 없어요: ' + files[0]); const T = new Layers(gfx.renderer, a.width, a.height, L.length, 8);
  L.forEach((im, i) => { let q = im || a; if (q.width !== a.width || q.height !== a.height) { const c = new OffscreenCanvas(a.width, a.height), g = c.getContext('2d'); g.drawImage(q, 0, 0, a.width, a.height); q = c.transferToImageBitmap(); } const t = picture(q); T.draw(t, i, 0, 0, i === L.length - 1); t.dispose(); }); const out = { map: T.map, layers: T, has: L.map(Boolean), tones: tones(a), w: a.width, h: a.height }; for (const im of L) im?.close?.(); return out;
});
// 아무도 쓰지 않는 그림과 옷 파일을 내린다. 옷을 치운 이가 먼저 fig.drop()을 부른다. 기다리는 일 없이 한 번에 끝내야 한다: 그 틈에 같은 그림을 부탁한 이가 있으면 받은 그림이 곧 버려진다
export function release() { for (const [k, p] of [...once]) if (p.v && !p.n) { once.delete(k); p.v.layers?.dispose(); } }

// 옷 파일의 부분들을 한 덩어리로 묶어 그래픽 카드에 올릴 모양으로 바꾼다. most: 한 점이 따르는 뼈의 수(먼 몸은 둘이면 되고, 그만큼 빨리 그린다)
// turn(옷 파일에 적힌 것): { top 투구 꼭지의 x, grip 창을 쥔 곳, along 창의 방향, wide 날의 넓은 쪽, from 날이 시작하는 곳(쥔 곳에서 m) }. 날에 -2를 적어 두면 shade.js의 face()가 창대를 축으로 돌린다
export function build(parts, most = 4, names = [], turn = null) {
  const n = parts.reduce((s, p) => s + p.pos.length / 3, 0), m = parts.reduce((s, p) => s + p.idx.length, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 4), B = new Uint8Array(n * 4), G = new Uint8Array(n * 4), S = new Float32Array(n * 4), E = new Float32Array(n), I = new Uint32Array(m); let v = 0, o = 0;
  for (const p of parts) {
    const k = p.pos.length / 3; P.set(p.pos, v * 3); N.set(p.nor, v * 3); for (let i = 0; i < p.idx.length; i++) I[o++] = p.idx[i] + v;
    for (let i = 0; i < k; i++) { const j = v + i; U[j * 4] = p.uvA[i * 2]; U[j * 4 + 1] = p.uvA[i * 2 + 1]; U[j * 4 + 2] = (p.uvB || p.uvA)[i * 2]; U[j * 4 + 3] = (p.uvB || p.uvA)[i * 2 + 1]; S[j * 4] = p.mix ? p.mix[i] : 0; S[j * 4 + 1] = p.sway ? p.sway[i] : 0; S[j * 4 + 3] = p.white ? p.white[i] : 0; if (p.white === undefined && (names[parts.indexOf(p)] === 'weapon' || HEAD.has(p.bone[i * 4]))) S[j * 4 + 3] = -1; E[j] = p.edge ? p.edge[i] : 1;
      const w = [0, 1, 2, 3].map(q => [p.wt[i * 4 + q], p.bone[i * 4 + q]]).sort((a, b) => b[0] - a[0]).map((q, i) => i < most ? q : [0, 0]), t = w.reduce((s, q) => s + q[0], 0) || 1; let left = 255; for (let q = 3; q > 0; q--) { const z = Math.round(w[q][0] / t * 255); G[j * 4 + q] = z; left -= z; B[j * 4 + q] = w[q][1]; } G[j * 4] = left; B[j * 4] = w[0][1]; }
    v += k;
  }
  // 같은 자리의 점을 하나로 본다. 둘레 선은 이 고른 결을 따라 부풀리므로 이음매에서 갈라지지 않는다
  const key = new Map(), id = new Int32Array(n); for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 5e3)},${Math.round(P[i * 3 + 1] * 5e3)},${Math.round(P[i * 3 + 2] * 5e3)}`; let q = key.get(k); if (q === undefined) key.set(k, q = key.size); id[i] = q; } const M = key.size, A = new Float32Array(M * 3), O = new Float32Array(M * 3), edges = new Map(), up = Int32Array.from({ length: M }, (_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  const sub = (a, b) => [P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  for (let i = 0; i < m; i += 3) { const t = [I[i], I[i + 1], I[i + 2]], f = cr(sub(t[1], t[0]), sub(t[2], t[0])), l = Math.hypot(...f) || 1; for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], c = t[(k + 2) % 3], e1 = sub(b, a), e2 = sub(c, a), an = Math.acos(Math.max(-1, Math.min(1, (e1[0] * e2[0] + e1[1] * e2[1] + e1[2] * e2[2]) / ((Math.hypot(...e1) * Math.hypot(...e2)) || 1)))); for (let q = 0; q < 3; q++) A[id[a] * 3 + q] += f[q] / l * an; const x = id[a], y = id[b]; if (x === y) continue; up[root(x)] = root(y); const h = x < y ? x * M + y : y * M + x, e = edges.get(h); if (e) e.n++; else edges.set(h, { n: 1, a, b, f: f.map(q => q / l) }); } }
  for (const e of edges.values()) if (e.n === 1) { const d = sub(e.b, e.a), l = Math.hypot(...d) || 1, w = cr(d.map(q => q / l), e.f); for (const x of [id[e.a], id[e.b]]) for (let q = 0; q < 3; q++) O[x * 3 + q] += w[q]; }      // 홑겹 천의 가장자리는 바깥으로 넓힌다
  const nor = new Int8Array(n * 4), smo = new Int8Array(n * 4), i8 = q => Math.max(-127, Math.min(127, Math.round(q * 127)));
  for (let i = 0; i < n; i++) { const x = id[i] * 3; let s = [A[x], A[x + 1], A[x + 2]], l = Math.hypot(...s), w = [O[x], O[x + 1], O[x + 2]], k = Math.hypot(...w); s = l > .05 ? s.map(q => q / l) : [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]; if (k > .1) s = s.map((q, j) => q * .35 + w[j] / k); l = Math.hypot(...s) || 1; for (let q = 0; q < 3; q++) { nor[i * 4 + q] = i8(N[i * 3 + q]); smo[i * 4 + q] = i8(s[q] / l); } smo[i * 4 + 3] = i8(Math.min(1, E[i] / 2)); }
  // 흔들리는 천: 이어진 덩어리마다 붙은 자리에서 끝까지의 길이와 늘어진 쪽을 재어, 망토는 길게 술은 짧게 끌린다
  const comp = new Map(), H = new Int8Array(n * 4); { let v = 0; parts.forEach((p, k) => { const m = p.pos.length / 3, w = names[k] === 'weapon' ? POLE : 127; for (let i = 0; i < m; i++) H[(v + i) * 4 + 3] = w; v += m; }); }      // 넷째 값은 금빛 테의 굵기: 가는 자루에 굵은 테를 두르면 자루가 온통 금빛이 된다
  for (let i = 0; i < n; i++) if (S[i * 4 + 1] > .02) { const r = root(id[i]); let c = comp.get(r); if (!c) comp.set(r, c = { v: [], lo: 9, hi: 0, w: 0 }); c.v.push(i); c.lo = Math.min(c.lo, S[i * 4 + 1]); c.hi = Math.max(c.hi, S[i * 4 + 1]); if (S[i * 4 + 3] < 0) c.w++; else if (S[i * 4 + 3] > 0) c.own = true; }
  for (let i = 0; i < n; i++) if (S[i * 4 + 3] < 0) { const c = comp.get(root(id[i])); S[i * 4 + 3] = c && c.w > c.v.length * .6 ? 1 : 0; }      // 머리와 무기에 달려 흔들리는 것은 술이다
  if (turn) { const T = new Set(), at = i => turn.along.reduce((s, a, q) => s + a * (P[i * 3 + q] - turn.grip[q]), 0); for (let i = 0; i < n; i++) if (H[i * 4 + 3] === POLE && at(i) > turn.from + .1) T.add(root(id[i])); for (let i = 0; i < n; i++) if (T.has(root(id[i]))) S[i * 4 + 3] = -2; }
  const first = names.includes('tack') ? parts.slice(0, names.indexOf('tack')).reduce((s, p) => s + p.pos.length / 3, 0) : 0;      // 마구가 시작하는 점
  // 가는 털 가닥(갈기, 꼬리, 수염, 투구 술)에는 선도 테도 두르지 않는다: 한 점보다 가는 끝에서 선이 점선처럼 끊긴다
  const hair = c => names.includes('tack') || c.v.filter(i => HEAD.has(B[i * 4])).length > c.v.length * .5;      // 말의 갈기와 꼬리, 사람의 수염과 머리끈
  for (const c of comp.values()) { const mid = f => { const b = [0, 0, 0]; let k = 0; for (const i of c.v) if (f(S[i * 4 + 1])) { for (let q = 0; q < 3; q++) b[q] += P[i * 3 + q]; k++; } return b.map(q => q / (k || 1)); }, b = mid(v => v < c.lo + .08), e = mid(v => v > c.hi - .15).map((q, j) => q - b[j]), l = Math.hypot(...e) || 1; let L = 0; for (const i of c.v) L = Math.max(L, Math.hypot(P[i * 3] - b[0], P[i * 3 + 1] - b[1], P[i * 3 + 2] - b[2])); const wide = Math.max(...c.v.map(i => { const w = [0, 1, 2].map(q => P[i * 3 + q] - b[q]), t = (w[0] * e[0] + w[1] * e[1] + w[2] * e[2]) / l; return Math.hypot(...w.map((q, j) => q - e[j] / l * t)); })), lock = names.includes('tack') ? !c.v.some(i => i >= first) : !c.own && (c.v.length <= 12 || hair(c) && wide < l * .15), thin = !c.w && !c.own && hair(c) ? 46 : 0; for (const i of c.v) { if (lock || thin) H[i * 4 + 3] = lock ? H[i * 4 + 3] === POLE ? 1 : 0 : thin; S[i * 4 + 2] = S[i * 4 + 1] * L; for (let q = 0; q < 3; q++) H[i * 4 + q] = i8(e[q] / l); } }
  const at = (a, k, z) => new THREE.BufferAttribute(a, k, z); return { A: { position: at(P, 3), normal: at(nor, 4, true), aSm: at(smo, 4, true), aUv: at(U, 4), aSoft: at(S, 4), aHang: at(H, 4, true), aBone: at(B, 4, true), aWt: at(G, 4, true) }, idx: at(I, 1), tris: m / 3, n, P, B, G };
}
// 기수를 k배로 키운 만큼 등자와 그 끈(마구 가운데 배 옆에 따로 달린 작은 조각들)도 기수의 골반 자리를 가운데로 키워 장화 밑에 놓는다
function stirrup(m, k) { const n = m.pos.length / 3, up = Int32Array.from({ length: n }, (_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, hip = [.123, 1.618, 0], box = new Map(), pos = m.pos.slice(); for (let i = 0; i < m.idx.length; i += 3) { up[root(m.idx[i])] = root(m.idx[i + 1]); up[root(m.idx[i + 1])] = root(m.idx[i + 2]); } for (let i = 0; i < n; i++) { const [x, y, z] = pos.subarray(i * 3, i * 3 + 3), r = root(i); if (x < .05 || x > .2 || y > 1.5 || Math.abs(z) < .25) box.set(r, false); else if (!box.has(r)) box.set(r, true); } for (let i = 0; i < n; i++) if (box.get(root(i))) for (let j = 0; j < 3; j++) pos[i * 3 + j] = hip[j] + (pos[i * 3 + j] - hip[j]) * k; return { ...m, pos }; }
// 머리가 붙은 옛 몸(guanyu, rider)에서 머리를 떼어 낸다. 새 머리(h-)를 얹어 보거나, 제 몸이 아직 없는 장수에게 빌려 줄 때 쓴다
function behead(m, cut) { const own = i => { let b = 0; for (let q = 1; q < 4; q++) if (m.wt[i * 4 + q] > m.wt[i * 4 + b]) b = q; return m.bone[i * 4 + b]; }, idx = []; for (let i = 0; i < m.idx.length; i += 3) { const t = [m.idx[i], m.idx[i + 1], m.idx[i + 2]]; if (!t.every(v => cut.has(own(v)) || m.pos[v * 3 + 1] > 1.5 && Math.hypot(m.pos[v * 3], m.pos[v * 3 + 2]) < .11)) idx.push(...t); } return { ...m, idx: new Uint32Array(idx) }; }
// names 가운데 먼저 있는 옷을 읽는다. want는 가져올 부분(없으면 모두), coats는 겹마다 더 얹을 그림(옷 파일의 coats도 함께), rider는 기수를 키운 배수, o { tex 옷 파일이 정한 것 대신 쓸 그림, bare 머리를 뗀다 }
export async function loadFig(gfx, names, want, coats = [], rider = 1, o = {}) {
  for (const name of names) { let f; try { f = await fileOf(name); } catch { continue; } const keys = Object.keys(f.parts).filter(k => !want || want.includes(k)), parts = keys.map(k => k === 'tack' && rider !== 1 ? f.parts[k].lods.map(m => stirrup(m, rider)) : k === 'body' && o.bare ? f.parts[k].lods.map(m => behead(m, BARE)) : f.parts[k].lods); if (!parts.length) continue; const p = loadMap(gfx, [o.tex || f.tex, ...coats, ...(f.coats || [])]); p.n++; let M; try { M = await p; } catch (e) { p.n--; throw e; } const n = Math.max(...parts.map(l => l.length)); return { name, rig: f.rig, height: f.height, ...M, dye: 1 / M.tones[0], dye2: 1 / M.tones[1], lods: Array.from({ length: n }, (_, i) => build(parts.map(l => l[Math.min(i, l.length - 1)]), i ? f.bones || 2 : 4, keys, f.turn)), turn: f.turn, drop: () => { p.n--; } }; }
  throw new Error('옷이 없어요: ' + names.join());
}
