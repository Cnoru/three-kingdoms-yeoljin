// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 군주의 이름: 가장 먼 눈에서 그의 땅 위에 붓글씨로 눕혀 쓴다. 먼 데서 깃발을 세우면 이웃 성을 덮어 버려서, 이름이 깃발을 대신한다. 누가 어디를 차지했는지 한눈에 보인다.
// 다가가면 옅어지고 그 자리에 깃발이 올라온다. 땅이 좁아 이름이 들어가지 않는 군주는 성 옆에 작게 쓴다. 작은 이름은 붓글씨로 쓰면 뭉개져 읽을 수 없어서 획이 고른 글씨로 쓴다.
//   await brush(글자들)                                 붓글씨 글꼴을 부른다
//   const n = new Names(land); n.mesh
//   n.set({ 성id: 세력id }, 우리 세력, () => 피할 자리 [[x0, z0, x1, z1, 얼마나 0~1] …], 바로, { 세력id: 군주의 성id })      주인이 바뀐 때에만 자리를 다시 찾는다. 몇 프레임에 나눠 찾고, 옛 이름이 걷히면서 새 이름이 떠오른다
//   n.step(dt, 보이는 정도 0~1, 밝힌 세력 | null)
//   lay(판, 군주들, 피할 자리) → { 세력id: { L: [[x, z] 글자마다], s 크기, a 기울기 } }     자리를 찾는 셈만 따로(그림 없이도 돌려 볼 수 있다)
import * as THREE from 'three';
import { FACTIONS } from '../../data/world.js';
import { worldMaterial } from './air.js';
import { PREMUL, Swarm, canvas, lin, near, CPU } from './layer.js';
import { DOM, SITES } from './geo.js';
import { ASSETS } from '../../root.js';

const FACE = [['', "'East Sea Dokdo', 'Song Myung', 'Batang', serif"], ['700 ', "'Gowun Batang', 'Batang', serif"]];                      // 크게 쓰는 붓글씨와, 작게 써도 읽히는 글씨
export const nameOf = f => (FACTIONS[f]?.name || '').replace(/군$/, '');
export async function brush(text) {
  if (![...document.fonts].some(f => /East Sea Dokdo/.test(f.family))) document.fonts.add(new FontFace('East Sea Dokdo', `url(${ASSETS}fonts/east-sea-dokdo-korean-400.woff2) format('woff2')`, { display: 'swap' }));
  await Promise.race([document.fonts.load("96px 'East Sea Dokdo'", text).catch(() => null), new Promise(r => setTimeout(r, 4000))]);
}

// ── 자리 찾기 ──
// 땅을 .8 단위의 칸으로 나누고, 칸마다 누구 땅인지와 얼마나 피해야 하는지를 적은 뒤 네모의 합을 한 번에 얻는 표(누적합)로 만든다. 글자 하나가 네모 하나다
const Q = .8, X0 = -94, X1 = 96, Z0 = -88, Z1 = 80, W = Math.round((X1 - X0) / Q), H = Math.round((Z1 - Z0) / Q), WIDE = .84, TALL = 1.12;     // 글자 하나의 폭과 높이(크기의 몇 배)
const SIZES = [14, 12.4, 10.8, 9.4, 8.2, 7.2, 6.4, 5.7, 5.1], GAPS = [2.1, 1.7, 1.4, 1.15, 1], TURN = [0, -.1, .1, -.22, .22, -.36, .36], STAND = [0, -.16, .16];      // 크기, 글자 사이, 가로로 쓸 때의 기울기, 세로로 쓸 때의 기울기
const sums = f => { const s = new Float32Array((W + 1) * (H + 1)); for (let j = 0; j < H; j++) { let r = 0; for (let i = 0; i < W; i++) { r += f(i, j); s[(j + 1) * (W + 1) + i + 1] = s[j * (W + 1) + i + 1] + r; } } return s; };
const mean = (s, x, z, w, h) => { const i0 = Math.max(0, Math.round((x - w / 2 - X0) / Q)), i1 = Math.min(W, Math.round((x + w / 2 - X0) / Q)), j0 = Math.max(0, Math.round((z - h / 2 - Z0) / Q)), j1 = Math.min(H, Math.round((z + h / 2 - Z0) / Q)), n = Math.max(1, Math.round(w / Q)) * Math.max(1, Math.round(h / Q)); return i1 <= i0 || j1 <= j0 ? 0 : (s[j1 * (W + 1) + i1] - s[j0 * (W + 1) + i1] - s[j1 * (W + 1) + i0] + s[j0 * (W + 1) + i0]) / n; };
export function* lay(owner, lords, block, home) {
  // owner(x, z) → 세력id | null(바다와 구름 속도 null), lords [{ f, n 글자 수 }], home { 세력id: [[x, z] 성마다. 첫째가 군주의 성] }
  const own = new Array(W * H), mass = {}; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const f = owner(X0 + (i + .5) * Q, Z0 + (j + .5) * Q); own[j * W + i] = f; if (f) { const m = mass[f] ||= { n: 0, x: 0, z: 0 }; m.n++; m.x += X0 + (i + .5) * Q; m.z += Z0 + (j + .5) * Q; } } yield;
  const bad = new Float32Array(W * H), stamp = ([x0, z0, x1, z1, v = 1]) => { for (let j = Math.max(0, Math.floor((z0 - Z0) / Q)); j < Math.min(H, Math.ceil((z1 - Z0) / Q)); j++) for (let i = Math.max(0, Math.floor((x0 - X0) / Q)); i < Math.min(W, Math.ceil((x1 - X0) / Q)); i++) bad[j * W + i] = Math.max(bad[j * W + i], v); };
  for (const b of block) stamp(b); let hit = sums((i, j) => bad[j * W + i]); const out = {}, held = sums((i, j) => (own[j * W + i] ? 1 : 0)); yield;
  for (const { f, n, mine: me } of [...lords].sort((a, b) => !!b.mine - !!a.mine || (mass[a.f]?.n || 0) - (mass[b.f]?.n || 0))) {                                                              // 우리 이름을 먼저, 그다음은 좁은 땅부터. 넓은 땅은 비켜 쓸 데가 많다
    const m = mass[f]; if (!m) continue; const T = home[f] || [[m.x / m.n, m.z / m.n]], cx = m.x / m.n * .6 + T.reduce((v, p) => v + p[0], 0) / T.length * .4, cz = m.z / m.n * .6 + T.reduce((v, p) => v + p[1], 0) / T.length * .4, R = Math.sqrt(m.n) * Q, mine = sums((i, j) => (own[j * W + i] === f ? 1 : 0)), top = Math.min(14, Math.max(5.1, R * .33)); let best = null, bv = -1e9;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let j = 0; j < H; j += 2) for (let i = 0; i < W; i += 2) if (own[j * W + i] === f) { const x = X0 + i * Q, z = Z0 + j * Q; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    // 한 줄(가로 또는 세로)의 한가운데를 옮겨 가며 본다. 획이 고른 작은 글씨는 칸에 꽉 차서 세로로 쓸 때 조금 더 띄운다. 제 땅에 들어앉은 몫, 성과 길을 덮은 몫, 남의 땅에 걸친 몫(주인 없는 땅이 낫다), 땅의 한가운데에서 벗어난 거리로 고른다
    const look = function* (s, need, least, most, wide, tx, tz) { const w = s * WIDE, h = s * TALL, go = (gap, a, up) => { const d = s * (up ? Math.max(gap, s >= SMALL ? 1 : me ? 1.46 : 1.32) * 1.02 : gap * .9), ux = up ? Math.sin(a) : Math.cos(a), uz = up ? Math.cos(a) : Math.sin(a), step = s > 7 ? 2.4 : 1.6; for (let z = z0 - wide; z <= z1 + wide; z += step) for (let x = x0 - wide; x <= x1 + wide; x += step) { let c = 0, o = 0, t2 = 0, k = 0; for (; k < n; k++) { const t = (k - (n - 1) / 2) * d, px = x + ux * t, pz = z + uz * t, v = mean(mine, px, pz, w, h), b = mean(hit, px, pz, w, h); if (v < least || b > most || px - w / 2 < X0 || px + w / 2 > X1 || pz - h / 2 < Z0 || pz + h / 2 > Z1) break; c += v; o += b; if (v < .99) t2 += mean(held, px, pz, w, h) - v; } if (k < n || c / n < need) continue; const v = s / top + Math.min(.16, (gap - 1) * .2) - Math.hypot(x - tx, (z - tz) * 1.1) / Math.max(9, R) * .62 - Math.abs(a) * .12 - (up ? .1 : 0) - o / n * 1.6 - (1 - c / n) * .9 - t2 / n * (me ? .7 : 1.3); if (v > bv) { bv = v; best = { s, a, up, L: Array.from({ length: n }, (_, k) => { const t = (k - (n - 1) / 2) * d; return [x + ux * t, z + uz * t]; }) }; } } }; for (const g of GAPS) { for (const a of TURN) go(g, a, false); yield; for (const a of STAND) go(Math.min(g, 1.4), a, true); yield; } };
    for (const s of SIZES) { if (s > Math.max(top, me ? 6.4 : 0) * 1.12) continue; if (me && s < 6.4) break; yield* look(s, .93, .82, .04, 0, cx, cz); if (best && s < best.s * .72) break; }                      // 큰 글자부터. 훨씬 작아진 뒤에는 더 볼 것이 없다
    if (!best) { const [hx, hz] = T[0]; for (const [s, need, least, most] of me ? [[7.2, .6, .3, .05], [6.4, .5, .2, .06], [6.4, .25, 0, .08], [6.4, 0, 0, .12], [5.6, 0, 0, .3]] : [[5.1, .7, .4, .05], [5.1, .4, 0, .06], [4.8, .15, 0, .1], [4.6, 0, 0, .3]]) { yield* look(s, need, least, most, 7, hx, hz); if (best) { best.small = true; break; } } }      // 들어갈 데가 없으면 군주의 성 옆에 작게. 우리 이름은 땅 밖으로 조금 나가더라도 알아볼 크기로 쓴다
    if (!best) continue; out[f] = best; const g = best.s * (me ? 1.22 : 1); for (const [x, z] of best.L) stamp([x - g * .5, z - g * .62, x + g * .5, z + g * .62]); hit = sums((i, j) => bad[j * W + i]); yield;
  }
  return out;
}

const CELL = 128, SMALL = 7.6, MAX = 160, GOLD = lin('#ffc95e'), CREAM = lin('#fff3d8'), DARK = lin('#2c2620');
export class Names {
  constructor(land) {
    this.land = land; this.live = []; this.job = null; this.key = ''; const N = this.paint();
    // aP 자리 크기 기울기, aC 색과 진하기, aK 글자 칸, 바탕 높이, 붓이 마른 정도, 둘레(1 밝게: 흰 땅에는 먹으로 쓴다, -1 짙은 테: 우리 이름)
    this.set1 = new Swarm(worldMaterial({ uniforms: { uL: { value: this.tex } }, ...PREMUL, transparent: false, depthTest: false, vertex: `in vec4 aP, aC, aK; out vec2 vUv, vW; out vec4 vC; flat out vec2 vK;
      void main(){ vec2 q = vec2(position.x, .5 - position.y) * aP.z * 1.5; float c = cos(aP.w), s = sin(aP.w); vec3 p = vec3(aP.x + q.x * c - q.y * s, aK.y, aP.y + (q.x * s + q.y * c) * ${TALL.toFixed(2)}); vUv = (vec2(mod(aK.x, ${N}.), ${N - 1}. - floor(aK.x / ${N}.)) + vec2(position.x + .5, position.y)) / ${N}.; vC = aC; vK = aK.zw; vW = p.xz; gl_Position = aC.a < .004 ? vec4(2.) : projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragment: `uniform sampler2D uL; in vec2 vUv, vW; in vec4 vC; flat in vec2 vK; void main(){ vec2 t = texture(uL, vUv).rg; float dry = smoothstep(.16, .52, texture(uNoise, vW * .09 + .2).a * .35 + texture(uNoise, vW * .031).g * .75), ink = smoothstep(.30, .70, t.r) * mix(1., mix(.80, 1., dry), vK.x), mine = step(vK.y, -.5), rim = mix(t.g * .66, smoothstep(.10, .42, t.g) * .96, mine) * (1. - ink); // 붓이 마른 자리는 조금 비친다
        outColor = vec4(vC.rgb * ink + mix(vec3(.035, .022, .013), vec3(.95, .92, .84), max(vK.y, 0.)) * rim, ink + rim) * vC.a; }` }), MAX, { aP: 4, aC: 4, aK: 4 }, 6.5); this.mesh = this.set1.mesh;
  }
  // 글자판: R 글자, G 글자 둘레의 번진 먹. 글자마다 두 칸: 붓글씨, 획이 고른 글씨. 한 줄의 칸 수를 돌려준다
  paint() {
    const all = [...new Set(Object.keys(FACTIONS).map(nameOf).join(''))], N = Math.ceil(Math.sqrt(all.length * 2)), cv = canvas(N * CELL, N * CELL), g = cv.getContext('2d', CPU); this.at = {}; g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.lineJoin = g.lineCap = 'round';
    all.forEach((t, n) => { this.at[t] = n * 2; FACE.forEach(([bold, fam], k) => {
      const i = n * 2 + k, X = i % N * CELL, Y = Math.floor(i / N) * CELL, font = v => { g.font = `${bold}${v}px ${fam}`; }; font(100); const m = g.measureText(t), w = m.actualBoundingBoxRight + m.actualBoundingBoxLeft, h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, F = k ? CELL * .74 : Math.min(CELL * 66 / h, CELL * 66 / w); font(F);      // 붓글씨는 글자마다 몸집이 달라 먹이 닿은 네모를 재어 같은 크기로 맞춘다
      const x = X + CELL / 2 - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2 * F / 100, y = Y + CELL / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 * F / 100;
      g.save(); g.beginPath(); g.rect(X + 2, Y + 2, CELL - 4, CELL - 4); g.clip(); g.globalCompositeOperation = 'lighter'; for (const [lw, a] of [[25, .16], [19, .22], [13, .32], [8, .5]]) { g.strokeStyle = `rgba(0,255,0,${a})`; g.lineWidth = lw; g.strokeText(t, x, y); } g.fillStyle = g.strokeStyle = '#f00'; g.lineWidth = k ? 4 : 3.4; g.fillText(t, x, y); g.strokeText(t, x, y); g.restore();
    }); });
    this.tex = new THREE.CanvasTexture(cv); this.tex.colorSpace = THREE.NoColorSpace; this.tex.generateMipmaps = true; this.tex.minFilter = THREE.LinearMipmapLinearFilter; this.tex.anisotropy = 4; return N;
  }
  set(own, me, busy, cut = false, seats = {}) {
    const key = JSON.stringify([own, me]); if (key === this.key) return; this.key = key; const L = this.land, D = L.d, S = L.S || SITES, near = L.near, home = {}; for (const [id, f] of Object.entries(own).sort((a, b) => (seats[b[1]] === b[0]) - (seats[a[1]] === a[0]))) if (f) { const s = S.find(v => v.id === id && !v.gate); if (s) (home[f] ||= []).push([s.x, s.z]); }
    const owner = (x, z) => { const s = S[D.region[Math.floor((z - DOM.z) * 5) * D.wx + Math.floor((x - DOM.x) * 5)]]; return !s || s.gate || L.low(D.flow, x, z, 3) / 255 * 8 > 1.2 ? null : own[near[s.id]] || null; };
    this.job = { it: lay(owner, Object.keys(home).map(f => ({ f, n: [...nameOf(f)].length, mine: f === me })).filter(l => l.n), busy(), home), me, cut };
  }
  // 자리 찾기를 이어 한다. 한 프레임에 ms만큼만. 다 찾으면 옛 이름은 걷히고 새 이름이 떠오른다
  work(ms) {
    const j = this.job, t0 = performance.now(); let r; do { r = j.it.next(); if (!r.done && performance.now() - t0 > ms) return; } while (!r.done); this.job = null;
    if (j.cut) this.live = []; for (const o of this.live) o.want = 0; for (const [f, b] of Object.entries(r.value).sort((p, q) => (p[0] === j.me) - (q[0] === j.me))) { const mine = f === j.me, pale = f === 'gong' && !mine, small = b.s < SMALL, big = Math.min(1, Math.max(0, (b.s - 6) / 6)); [...nameOf(f)].forEach((t, i) => { const [x, z] = b.L[i]; this.live.push({ f, x, z, y: Math.max(0, this.land.heightAt(x, z)), s: b.s * (small ? 1.08 : 1) * (mine ? 1.08 : 1), a: b.up ? 0 : b.a, c: mine ? GOLD : pale ? DARK : CREAM, k: (this.at[t] ?? 0) + (small ? 1 : 0), dry: small ? 0 : 1, pale: mine ? -1 : pale ? 1 : 0, o: mine ? 1 : .95 - big * .2, v: j.cut ? 1 : 0, want: 1 }); }); }
  }
  step(dt, show, solo = null) {
    if (this.job) this.work(2.5); this.mesh.visible = show > .003 && this.live.length > 0; if (!this.mesh.visible) return; const S = this.set1; let n = 0; this.live = this.live.filter(o => { o.v = near(o.v, o.want, 5, dt); return o.want || o.v > .01; });
    for (const o of this.live) { if (n >= MAX) break; S.put(n, 'aP', o.x, o.z, o.s, o.a); S.put(n, 'aC', o.c.r, o.c.g, o.c.b, show * o.v * o.o * (solo && solo !== o.f ? .3 : 1)); S.put(n, 'aK', o.k, o.y, o.dry, o.pale); n++; } S.show(n, ...S.all());
  }
  dispose() { this.set1.dispose(); this.tex.dispose(); }
}
