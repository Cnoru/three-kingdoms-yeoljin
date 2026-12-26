// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 길 위의 군대: 앞에 말 탄 장수와 깃발, 뒤에 병사들이 길을 따라 줄지어 걷는다.
//   const a = await Armies.create(heightAt, puffs, flags); a.group
//   a.set(world.s.armies)                          목록이 바뀔 때. kind 'envoy'(envoys.js)는 병사 없이 작은 말 한 필로 그린다
//   a.step(dt, { day: 날+하루 안의 몫, ppu, cam, front(x,z) → 앞으로 당길 거리, hot, pick, snow })
//   a.at(id) → { x, y, z, dx, dz, s(길 위의 자리), line, g(크기 배율), ppu, h(장수 키), top(깃발 끝까지의 높이) } | null
// 그림판은 assets/sprites(sheets.json)에서 읽는다: 병사 u-sword u-spear u-bow u-cavalry, 장수는 chars/who.js가 고른 그림판(o-<장수id> 또는 g-*). 없으면 코드로 그린 임시 그림판을 쓴다
// 3D 모델에서 구운 것(assets/world/march, tools/bake-march.mjs)이 있으면 그것을 먼저 쓴다: 다섯 방향(오른쪽, 오른쪽 위, 위, 오른쪽 아래, 아래)의 걸음 여섯 칸과 선 모습 한 줄. 왼쪽은 뒤집는다
import * as THREE from 'three';
import { OFFICER } from '../../data/officers.js';
import { FACTIONS } from '../../data/world.js';
import { worldMaterial } from './air.js';
import { UI, Swarm, DYE_GLSL, canvas, readJson, shrunk, near, clamp, lin } from './layer.js';
import { roadLine } from './geo.js';
import { who, soldier as rank } from '../chars/who.js';
import { KIND as CITY, kindOf } from './cities.js';
import { ASSETS } from '../../root.js';

const DIR = ASSETS + 'sprites/', MARCH = ASSETS + 'world/march/', ROW = (dx, dz) => { const e = Math.atan2(-dz, Math.abs(dx)); return e > 1.18 ? 2 : e > .39 ? 1 : e < -1.18 ? 4 : e < -.39 ? 3 : 0; }, FOOT = .66, HORSE = .86, LEAD = 1.14, FAR = 7.5, NEARER = 14;             // 키(지도 단위), 병사가 보이기 시작하는 거리와 모두 보이는 거리(1만큼의 화소)
const KIND = { sword: 'sword', spear: 'spear', bow: 'bow', cav: 'cavalry' };
const DUST = lin('#d6bd92'), SNOW = lin('#eef1f2');
export class Armies {
  static async create(heightAt, puffs, flags) { const a = new Armies(heightAt, puffs, flags); [a.list, a.march] = (await Promise.all([readJson(DIR + 'sheets.json'), readJson(MARCH + 'march.json')])).map(v => v || {}); await Promise.all(Object.values(KIND).map(k => a.sheet('u-' + k))); return a; }
  constructor(heightAt, puffs, flags) { this.h = heightAt; this.puffs = puffs; this.flags = flags; this.group = new THREE.Group(); this.sheets = new Map(); this.army = new Map(); this.t = 0;
    this.shade = new Swarm(worldMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertex: 'in vec4 aP; in vec2 aF; out vec2 vQ; out float vA; void main(){ vQ = vec2(position.x, position.y - .5) * 2.; vA = aF.x; vec4 v = viewMatrix * vec4(aP.xyz + vec3(vQ.x * aP.w * .55 + aP.w * .12, .03, vQ.y * aP.w * .26), 1.); gl_Position = projectionMatrix * v; v.z += .25 + aF.y; vec4 k = projectionMatrix * v; gl_Position.z = k.z / k.w * gl_Position.w; }', fragment: 'in vec2 vQ; in float vA; void main(){ outColor = vec4(.05, .045, .035, (1. - smoothstep(.3, 1., length(vQ))) * .5 * vA); }' }), 900, { aP: 4, aF: 2 }, 6); this.group.add(this.shade.mesh); }
  // 그림판 하나를 절반 크기로 줄여 읽는다(지도에서는 그만큼이면 넉넉하다)
  sheet(name) {
    const had = this.sheets.get(name); if (had) return had.ready; const S = { n: 0, name }; this.sheets.set(name, S); const mount = !/^u-(sword|spear|bow)/.test(name);
    return S.ready = (async () => {
      const b = this.march?.[name]; let m = b || this.list?.[name], src = null; if (b) { src = await shrunk(`${MARCH}${name}.webp`, m.cols * m.cw, m.rows * m.ch); S.turn = !!src; if (!src) m = this.list?.[name]; } if (!src && m) src = await shrunk(`${DIR}${name}.webp`, m.cols * m.cw / 2, m.rows * m.ch / 2);
      if (!src) { src = mount ? rider(name.startsWith('u-')) : soldier(name); m = mount ? { cols: 3, rows: 1, cw: 256, ch: 170, ax: 128, ay: 167, body: 125 } : { cols: 4, rows: 1, cw: 192, ch: 170, ax: 96, ay: 167, body: 100 }; }
      const tex = new THREE.Texture(src); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 4; tex.flipY = !(src instanceof ImageBitmap); tex.needsUpdate = true;   // 이미 읽은 그림(ImageBitmap)은 뒤집히지 않으므로 셰이더에서 뒤집는다
      const turn = S.turn; S.m = m; S.mount = mount; S.set = new Swarm(worldMaterial({ uniforms: { uT2: { value: tex }, uM: { value: new THREE.Vector4(m.cols, m.rows, m.cw / m.ch, m.ch * (!turn && this.list?.[name] ? .5 : 1)) }, uK: { value: new THREE.Vector4(m.ax / m.cw, 1 - m.ay / m.ch, m.body / m.ch * (turn ? 1.1 : 1), src instanceof ImageBitmap ? 1 : 0) } }, alphaToCoverage: true, side: THREE.DoubleSide, vertex: `in vec4 aP, aC, aF; in vec2 aD; uniform vec4 uM, uK; out vec2 vUv; out vec4 vC; out vec3 vP; flat out float vL, vSh; out float vUp; // aP 발밑+키, aC 세력 색+빛, aF 칸 좌우 보임 기울기, aD 앞으로 당길 거리
        void main(){ float H = aP.w / uK.z, W = H * uM.z, fx = position.x + .5; vec2 q = vec2((fx - uK.x) * W * aF.y, (position.y - uK.y) * H) * aF.z; float c = cos(aF.w), s = sin(aF.w); q = mat2(c, s, -s, c) * q; vec2 cell = vec2(mod(aF.x, uM.x), uM.y - 1. - floor(aF.x / uM.x)); vUv = (cell + vec2(clamp(fx, .006, .994), clamp(position.y, .006, .994))) / uM.xy; if (uK.w > .5) vUv.y = 1. - vUv.y;
          vC = aC; vUp = position.y; vP = aP.xyz; vL = clamp(log2(uM.w / max(1., H * ppuAt(aP.xyz))) - .5, 0., 4.); vSh = 1. - .5 * cloudShade(aP.xz); gl_Position = aF.z < .02 ? vec4(2.) : standUp(aP.xyz, q, 1.35 + aP.w * .5 + aD.x); }`,
      fragment: `uniform sampler2D uT2; in vec2 vUv; in vec4 vC; in vec3 vP; flat in float vL, vSh; in float vUp; ${DYE_GLSL}
        void main(){ vec4 t = textureLod(uT2, vUv, vL); float a = t.a * (1. + vL * .16); a = clamp((a - .5) / max(fwidth(a), .0001) + .5, 0., 1.); if (a < .3) discard; vec3 c = dyeCloth(t.rgb, vC.rgb); c *= vec3(1.24, 1.17, 1.06) * uSunCol * vSh * mix(.84, 1.06, vUp) * (1. + vC.a * .4); outColor = vec4(mix(c, uMistCol, mistAt(vP) * .6), a); }` }), mount && !name.startsWith('u-') ? 24 : 420, { aP: 4, aC: 4, aF: 4, aD: 2 }, 9);
      S.set.show(0); this.group.add(S.set.mesh); return S;
    })();
  }
  set(armies) {
    const live = new Set(); for (const a of armies) {
      live.add(a.id); const o = OFFICER[a.officers?.[0]], old = this.army.get(a.id), g = old || { id: a.id, a: 0, seed: (this.army.size * 2.7 + a.day0) % 6.28, x: null, walk: 0, face: 1, step: 0 };
      const has = n => !!(this.march?.[n] || this.list?.[n]), id = 'o-' + a.officers?.[0], lead = this.march?.[id] ? id : who(a.officers?.[0], has).sheet, men = rank(KIND[o?.troop] || 'spear', a.f, has), horse = o?.troop === 'cav', line = roadLine(a.from, a.to); if (g.line !== line) { g.line = line; g.s = null; }
      Object.assign(g, { src: a, fac: a.f, lead, men, horse, kind: a.kind, count: a.troops > 0 ? clamp(Math.round(2 + a.troops / (horse ? 65 : 45)), 4, horse ? 14 : 24) : 0, gone: false, col: lin(FACTIONS[a.f]?.color || '#8d8270') }); this.ends(g); this.army.set(a.id, g); this.sheet(lead); this.sheet(men);
    }
    for (const g of this.army.values()) if (!live.has(g.id)) g.gone = true;
  }
  // 길의 양 끝에서는 성문 앞에 선다. 성 그림이 가리는 만큼(북쪽으로 난 길은 더 멀리) 비켜 선다
  edge(id, dx, dz) { const w = CITY[kindOf(id, this.sizes?.(id))].w, a = w * .5 + .5, b = dz < 0 ? w * .62 : w * .42; return 1 / Math.hypot(dx / a, dz / b); }
  ends(g) { const p = {}, L = g.line.len; g.line.at(Math.min(.5, 2 / L), p); const x = p.x, z = p.z; g.line.at(0, p); let r0 = this.edge(g.src.from, x - p.x || 1e-3, z - p.z) * 1; const d0 = Math.hypot(x - p.x, z - p.z) || 1; r0 *= d0; g.line.at(1, p); const X = p.x, Z = p.z; g.line.at(Math.max(.5, 1 - 2 / L), p); const d1 = Math.hypot(p.x - X, p.z - Z) || 1; let r1 = this.edge(g.src.to, p.x - X || 1e-3, p.z - Z) * d1; const k = Math.min(1, L * .74 / (r0 + r1)); g.r0 = r0 * k; g.r1 = r1 * k; }
  spot(g, day) { const a = g.src, t = clamp((day - a.day0) / Math.max(1, a.day1 - a.day0), 0, 1), L = g.line.len; return g.r0 + .35 + (L - g.r0 - g.r1 - .85) * t; }
  step(dt, { day, ppu, front, hot = null, pick = null, snow = 0, still }) {
    this.t += dt; for (const S of this.sheets.values()) S.n = 0; let sh = 0; const p = {}, q = {}, all = [...this.army.values()];
    for (const g of all) {
      g.a = near(g.a, g.gone ? 0 : 1, g.gone ? 5 : 4, dt); if (g.gone && g.a < .03) { this.army.delete(g.id); continue; } const want = this.spot(g, day); g.s = g.s == null || Math.abs(want - g.s) > 8 ? want : near(g.s, want, 14, dt); g.line.at(g.s / g.line.len, p); g.walk = near(g.walk, Math.abs(want - (g.last ?? want)) > 1e-5 ? 1 : 0, 9, dt); g.last = want;
      if (g.x != null && Math.hypot(p.x - g.x, p.z - g.z) < 6) { const k = 1 - Math.exp(-16 * dt); g.x += (p.x - g.x) * k; g.z += (p.z - g.z) * k; } else { g.x = p.x; g.z = p.z; } g.dx = p.dx; g.dz = p.dz;
    }
    for (const g of all) for (const o of all) if (o !== g && o.id < g.id && !o.gone && !g.gone) { const d = Math.hypot(o.x - g.x, o.z - g.z); if (d < 2.6) { const k = (2.6 - d) / 2.6; g.off = near(g.off || 0, .95 * k, 5, dt); o.off = near(o.off || 0, -.95 * k, 5, dt); g.met = o.met = this.t; } }
    for (const g of all) { if (g.met !== this.t && g.off) g.off = near(g.off, 0, 3, dt);
      const y = g.y = Math.max(0, this.h(g.x, g.z)), u = g.ppu = ppu(g.x, y, g.z), one = g.kind === 'envoy', S = g.g = clamp((one ? 25 : 34) * UI.uUi.value / (LEAD * u), one ? .85 : 1, 4.6), rider = g.horse, on = clamp((u - FAR) / (NEARER - FAR), 0, 1), fs = Math.max(1, S * .92); if (Math.abs(g.dx) > .12) g.face = g.dx > 0 ? 1 : -1;
      g.turn = near(g.turn ?? g.face, g.face, 12, dt); const flip = g.turn < 0 ? -1 : 1, thin = Math.max(.25, Math.abs(g.turn)), light = (g.id === hot ? .5 : 0) + (g.id === pick ? .22 : 0), wide = g.off || 0; g.step += dt * 7.5 * g.walk; g.h = LEAD * S; const far = (S - 1) * 7, fr = front(g.x, g.z) + far, walk = g.walk > .35;
      const put = (sheet, x, z, h, cell, dim, bob, fr, dx, dz, beat) => { const T = this.sheets.get(sheet); if (!T?.set || T.n >= T.set.cap) return; const i = T.n++, yy = Math.max(0, this.h(x, z)); let side = flip; if (T.turn) { const r = ROW(dx, dz), n = T.m.cols; side = dx < 0 ? -1 : 1; bob = 0; cell = walk ? r * n + Math.floor(beat) % n : (T.m.rows - 1) * n + r; } T.set.put(i, 'aP', x, yy + bob, z, h); T.set.put(i, 'aC', g.col.r, g.col.g, g.col.b, light); T.set.put(i, 'aF', cell, side, dim, 0); T.set.put(i, 'aD', fr, 0); if (sh < 900) { this.shade.put(sh, 'aP', x, yy, z, h); this.shade.put(sh++, 'aF', dim, fr * .9); } };
      const c = Math.floor(g.step * .62), gx = g.x - g.dz * wide, gz = g.z + g.dx * wide, whole = v => this.sheets.get(v)?.turn, lt = whole(g.lead) ? 1 : Math.min(1, thin + .2), mt = whole(g.men) ? 1 : thin; put(g.lead, gx, gz, LEAD * S * lt, walk ? 1 + c % 2 : 0, g.a, walk ? Math.abs(Math.sin(g.step * 1.9)) * .04 * S : 0, fr, g.dx, g.dz, g.step * .86);
      // 뒤따르는 병사들: 길의 굽이를 그대로 따라온다. 성문에서 아직 나오지 않은 줄은 보이지 않는다
      const files = 2, fx = (rider ? .66 : .6) * fs, fz = (rider ? 1.06 : .66) * fs, n = Math.round(g.count * on), frames = rider ? [1, 2] : [1, 2, 3, 2];
      g.end = null; for (let i = 0; i < n; i++) { const row = Math.floor(i / files), col = i % files - (files - 1) / 2, s = g.s - (1.02 * S + (row + (rider ? 0 : col > 0 ? .5 : 0)) * fz), k = clamp((s - g.r0 + .3) / .5, 0, 1); if (k <= .05) break; g.line.at(s / g.line.len, q); const j = Math.sin(i * 12.9 + g.seed) * .06 * fs, w = wide + col * fx + j, mx = q.x - q.dz * w, mz = q.z + q.dx * w; g.end = [mx, mz]; put(g.men, mx, mz, (rider ? HORSE : FOOT) * fs, walk ? frames[(Math.floor(g.step + i * .37)) % frames.length] : 0, g.a * (.78 + .22 * k) * mt, walk ? Math.abs(Math.sin(g.step * 1.57 + i)) * .025 * fs : 0, front(mx, mz) + far, q.dx, q.dz, g.step * .86 + i * 1.7); }
      // 흙먼지
      if (walk && u > 12 && !still) { g.air = (g.air || 0) + dt * 5; while (g.air > 1) { g.air -= 1; const s = Math.max(g.r0, g.s - Math.random() * (1 + n / files * fz)); g.line.at(s / g.line.len, q); this.puffs.dust(q.x - q.dz * wide, Math.max(0, this.h(q.x, q.z)), q.z + q.dx * wide, .8 * fs, snow > .4 ? SNOW : DUST, .34, fr); } }
      const fl = 1.02 * S; g.top = one ? 1.47 * S : LEAD * S * 1.02 + fl * .98; this.flags.flag(g.cloth = { x: gx - g.dx * .30 * S, y, z: gz - g.dz * .30 * S, up: LEAD * S * .16, size: (one ? .6 : 1) * S, min: one ? 13 : 24, max: one ? 40 : 74, pole: 1.10, fac: g.fac, t: g.seed, a: g.a, front: 1.6 + fr + LEAD * S * .3 });
    }
    for (const S of this.sheets.values()) S.set?.show(S.n, 'aP', 'aC', 'aF', 'aD'); this.shade.show(sh, 'aP', 'aF');
  }
  at(id) { const g = this.army.get(id); return g && !g.gone && g.x != null ? { x: g.x, y: g.y, z: g.z, dx: g.dx, dz: g.dz, s: g.s, line: g.line, g: g.g, ppu: g.ppu, h: g.h, top: g.top, fac: g.fac, cloth: g.cloth, end: g.end } : null; }
  dispose() { this.shade.dispose(); for (const S of this.sheets.values()) if (S.set) { S.set.mesh.material.uniforms.uT2.value.dispose(); S.set.dispose(); } }
}

// ── 그림판이 오기 전의 임시 그림 ──
const INK = '#20150e', RED = '#d01818', SKIN = '#d9a77c', IRON = '#6d6a66', WOOD = '#6b4a2c';
const limb = (g, w, c, ...p) => { g.lineCap = g.lineJoin = 'round'; for (const [ww, cc] of [[w + 5, INK], [w, c]]) { g.lineWidth = ww; g.strokeStyle = cc; g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.stroke(); } };
const blob = (g, c, ...p) => { g.lineJoin = 'round'; g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); };
function man(g, x, y, k, arm, kind) { g.save(); g.translate(x, y);
  if (kind === 'spear' || kind === 'any') limb(g, 3, WOOD, [arm + 12, 8], [arm + 20, -118]); if (kind === 'spear' || kind === 'any') blob(g, '#c9c6bd', [arm + 16, -116], [arm + 21, -134], [arm + 25, -116]);
  blob(g, RED, [-14, -62], [12, -63], [17, -30], [-19, -28]); blob(g, IRON, [-13, -64], [12, -65], [13, -42], [-14, -41]); g.beginPath(); g.arc(1, -74, 11, 0, 7); g.fillStyle = SKIN; g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); blob(g, '#4c4844', [-13, -74], [-10, -89], [1, -97], [12, -89], [14, -75], [2, -80]); limb(g, 3, RED, [1, -96], [-3, -106]); limb(g, 7, RED, [2, -56], [12, -46], [arm + 14, -48]);
  if (kind === 'sword') { limb(g, 4, '#cfcbc0', [arm + 14, -50], [arm + 30, -84]); blob(g, '#8a2f22', [-24, -56], [-6, -58], [-5, -30], [-23, -28]); } if (kind === 'bow') { g.lineWidth = 6; g.strokeStyle = INK; g.beginPath(); g.arc(arm + 4, -50, 30, -1.1, 1.1); g.stroke(); g.lineWidth = 3; g.strokeStyle = WOOD; g.stroke(); } g.restore(); void k; }
function soldier(name) { const c = canvas(768, 170), g = c.getContext('2d'), kind = name.slice(2); [[-5, 5], [-13, 13], [-2, 3], [12, -12]].forEach(([a, b], i) => { const x = i * 192 + 96, y = 167; limb(g, 8, '#4a3a30', [x - 5, y - 32], [x + a, y - 4]); limb(g, 8, '#5a473a', [x + 6, y - 32], [x + b, y - 4]); man(g, x, y, 1, [0, 3, 0, -3][i], ['sword', 'spear', 'bow'].includes(kind) ? kind : 'spear'); }); return c; }
function rider(plain) { const c = canvas(768, 170), g = c.getContext('2d'); [0, 1, 2].forEach(i => { const x = i * 256 + 124, y = 167, L = [[[-34, -34], [-22, -22], [28, 28], [40, 40]], [[-34, -10], [-22, 6], [28, 8], [40, 26]], [[-34, -62], [-22, -50], [28, 56], [40, 74]]][i], coat = plain ? '#6a4a33' : '#59392a', h = i === 1 ? 5 : 0; for (const [a, b] of L) limb(g, 8, coat, [x + a, y - 48 - h], [x + (a + b) / 2 + 3, y - 26 - h], [x + b, y - 4 - (i ? 6 : 0)]);
  g.beginPath(); g.ellipse(x + 2, y - 60 - h, 52, 21, 0, 0, 7); g.fillStyle = coat; g.fill(); g.lineWidth = 3.5; g.strokeStyle = INK; g.stroke(); blob(g, coat, [x + 34, y - 74 - h], [x + 58, y - 112 - h], [x + 70, y - 114 - h], [x + 88, y - 98 - h], [x + 84, y - 90 - h], [x + 66, y - 94 - h], [x + 50, y - 58 - h]); limb(g, 5, '#2a1c14', [x - 48, y - 66 - h], [x - 66, y - 52 - h], [x - 70, y - 30 - h]); limb(g, 5, '#2a1c14', [x + 38, y - 80 - h], [x + 58, y - 113 - h]); blob(g, RED, [x - 24, y - 82 - h], [x + 16, y - 82 - h], [x + 20, y - 56 - h], [x - 26, y - 54 - h]); g.save(); g.translate(0, -30 - h); g.scale(1, 1); man(g, x - 4, y - 4, 1, 4, plain ? 'spear' : 'any'); g.restore(); if (!plain) blob(g, RED, [x - 16, y - 98 - h], [x - 44, y - 62 - h], [x - 30, y - 52 - h], [x - 8, y - 72 - h]); }); return c; }
