// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 무기가 지나간 자리: 끝이 가늘어지는 흰 물감 띠. 날 끝 쪽은 희고 안쪽은 성기며, 사라질 때는 붓결로 헤진다.
// trail()을 휘두르는 동안 매 프레임 부른다. 자리는 미리 잡아 두어 부를 때마다 새로 만들지 않는다.
import * as THREE from 'three';
import { F, material } from './core.js';
import { VH, FH } from './glsl.js';

const SLOTS = 28, K = 34, SUB = 3, NV = 3, ROWS = SLOTS * ((K - 1) * SUB + 3), ST = 12, P = new Float64Array(6);
const VERT = VH + /* glsl */`attribute vec4 a0,a1,a2; varying vec2 vQ; varying vec4 vT; varying vec3 vC; void main(){ vQ=vec2(a1.x,a1.y); vT=vec4(a0.w,a1.z,a1.w,fogAmt(a0.xyz,1.)); vC=a2.rgb; gl_Position=proj(a0.xyz,1.2); }`;
const FRAG = FH + /* glsl */`varying vec2 vQ; varying vec4 vT; varying vec3 vC;
void main(){ if(vT.z>1.5) discard; float v=vQ.y*.5+.5,x=vT.x*.30,h=texture(uNoise,vec2(x*.55+v*.05,v*1.15+.3)).b,s=brush(1.,x,.06+v*.88),q=brush(4.,x*1.6+.4,.04+v*.92),m=s*.55+h*.25+q*.35,r=v*1.05+(m-.55)*1.05,a=smoothstep(.22,.44,r)*smoothstep(1.,.975,v)*fray(sat(m),sat(vT.z));
  // 안쪽은 마른 붓처럼 갈라지고, 날 끝으로 갈수록 희다. 바깥 테두리에는 가는 먹 줄
  float t=steps(sat(.18+v*.56+(m-.5)*.75),5.,.4); vec3 c=mix(vec3(.10,.075,.062),vC*vec3(.62,.53,.44),smoothstep(.10,.40,t)); c=mix(c,vC*vec3(.98,.93,.84),smoothstep(.42,.62,t)); c=mix(c,vec3(1.12,1.09,1.02),smoothstep(.70,.90,t)); c=mix(c,vec3(.06,.045,.038),smoothstep(.935,.955,v)*.85); put(c,a*.95,.05*t,vT.w); }`;
export class Trails {
  constructor(scene) {
    this.v = new Float32Array(ROWS * NV * ST); this.buf = new THREE.InterleavedBuffer(this.v, ST); this.buf.setUsage(THREE.DynamicDrawUsage); const g = this.geo = new THREE.BufferGeometry(); for (let i = 0; i < 3; i++) g.setAttribute('a' + i, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4));
    const ix = new Uint16Array((ROWS - 1) * (NV - 1) * 6); for (let i = 0, k = 0; i < ROWS - 1; i++) for (let j = 0; j < NV - 1; j++) { const a = i * NV + j, b = a + NV; ix[k++] = a; ix[k++] = b; ix[k++] = a + 1; ix[k++] = b; ix[k++] = b + 1; ix[k++] = a + 1; } g.setIndex(new THREE.BufferAttribute(ix, 1)); g.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(g, material({ vert: VERT, frag: FRAG })); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 40; this.mesh.visible = false; scene.add(this.mesh); this.range = { start: 0, count: 0 };
    this.s = Array.from({ length: SLOTS }, () => ({ id: null, n: 0, last: -9, w: 1, life: .4, r: 1, g: 1, b: 1, seed: 0, d: new Float32Array(K * 8) })); // 한 점: 손잡이 xyz, 끝 xyz, 시각, 길이
  }
  add(id, gx, gy, gz, tx, ty, tz, c, w, life, back = 0) {      // back: 몇 초 전의 자리인지. 프레임 사이를 채워 찍을 때 쓴다
    const now = F.uT.value - back; let s = null, old = null; for (const q of this.s) { if (q.id === id && now - q.last < .14) { s = q; break; } if (!old || q.last < old.last) old = q; }
    if (!s) { s = old; s.id = id; s.n = 0; s.seed = (s.seed + 3.7) % 40; } const d = s.d; s.last = now; s.w = w; s.life = life; s.r = c[0]; s.g = c[1]; s.b = c[2];
    let i = s.n - 1, len = 0; if (i >= 0) { const o = i * 8, m = Math.hypot(tx - d[o + 3], ty - d[o + 4], tz - d[o + 5]); if (i > 0 && (m < .16 || now - d[o - 2] < .007)) i--; const q = Math.max(0, i) * 8; len = d[q + 7] + Math.hypot(tx - d[q + 3], ty - d[q + 4], tz - d[q + 5]); }
    i++; if (i >= K) { d.copyWithin(0, 8, K * 8); i = K - 1; } const o = i * 8; d[o] = gx; d[o + 1] = gy; d[o + 2] = gz; d[o + 3] = tx; d[o + 4] = ty; d[o + 5] = tz; d[o + 6] = now; d[o + 7] = len; s.n = i + 1;
  }
  flush() {
    const now = F.uT.value, V = this.v; let row = 0;
    for (const s of this.s) {
      if (s.n < 2) continue; if (now - s.last > s.life) { s.n = 0; continue; } const d = s.d, n = s.n, first = row, L = s.life, all = d[n * 8 - 1];
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < SUB + (i === n - 2 ? 1 : 0); j++) {
        const f = j / SUB, a = Math.max(0, i - 1) * 8, b = i * 8, c = (i + 1) * 8, e = Math.min(n - 1, i + 2) * 8, f2 = f * f, f3 = f2 * f, h0 = -.5 * f3 + f2 - .5 * f, h1 = 1.5 * f3 - 2.5 * f2 + 1, h2 = -1.5 * f3 + 2 * f2 + .5 * f, h3 = .5 * f3 - .5 * f2;
        const age = now - (d[b + 6] + (d[c + 6] - d[b + 6]) * f); if (age > L) continue; for (let k = 0; k < 6; k++) P[k] = d[a + k] * h0 + d[b + k] * h1 + d[c + k] * h2 + d[e + k] * h3;
        const tx = P[3], ty = P[4], tz = P[5]; let gx = P[0] - tx, gy = P[1] - ty, gz = P[2] - tz; const gl = Math.hypot(gx, gy, gz) || 1, q = 1 - age / L, end = Math.min(1, (now - s.last) / L * 1.3), u = d[b + 7] + (d[c + 7] - d[b + 7]) * f, hd = Math.min(1, (all - u) / 1.5), w = Math.min(s.w, gl * .92) * Math.pow(q, .62) * (.10 + .90 * hd * (2 - hd)) * (1 - .45 * end) * Math.min(1, .3 + u / 1.6) / gl, er = Math.max(0, Math.min(1, (age / L - .34) / .66 + end * .35));
        this._row(row++, tx, ty, tz, gx * w, gy * w, gz * w, u / (s.w * 5) + s.seed, q, er, age, s);
      }
      if (row > first) { this._copy(row, row - 1, 9); row++; this._copy(row, row - 1, 9); row++; if (first > 1) { this._copy(first - 1, first, 9); } }
    }
    this.mesh.visible = row > 0; if (row) { const r = this.range; r.start = 0; r.count = row * NV * ST; this.buf.updateRanges.length = 0; this.buf.updateRanges.push(r); this.buf.needsUpdate = true; } this.geo.setDrawRange(0, Math.max(0, row - 1) * (NV - 1) * 6);
  }
  _row(r, x, y, z, wx, wy, wz, ut, q, er, age, s) { const V = this.v; for (let j = 0; j < NV; j++) { const f = 1 - j / (NV - 1), o = (r * NV + j) * ST; V[o] = x + wx * f; V[o + 1] = y + wy * f; V[o + 2] = z + wz * f; V[o + 3] = ut; V[o + 4] = q; V[o + 5] = 1 - f * 2; V[o + 6] = age; V[o + 7] = er; V[o + 8] = s.r; V[o + 9] = s.g; V[o + 10] = s.b; V[o + 11] = 0; } }
  _copy(r, from, er) { const V = this.v, a = from * NV * ST, b = r * NV * ST; V.copyWithin(b, a, a + NV * ST); for (let j = 0; j < NV; j++) V[b + j * ST + 7] = er; }
  clear() { for (const s of this.s) { s.n = 0; s.id = null; s.last = -9; } this.mesh.visible = false; }
}
