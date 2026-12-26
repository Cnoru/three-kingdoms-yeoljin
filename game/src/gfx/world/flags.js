// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 세력 깃발: 바람에 너울거리는 천과 깃대, 한자 한 글자. 성과 군대가 함께 쓴다.
//   await fonts(글자들)                       지도에 쓰는 글꼴을 부른다(theme.css에 있으면 그것을, 없으면 assets/fonts에서)
//   const f = new Flags(); f.group; f.begin(); f.flag({ x, y, z, up, size, min, max, pole, fac, t, k, a, front }) …; f.end()
//     x,y,z 꽂힌 땅   up 거기서 화면 위쪽으로 얼마나 올라가 꽂혔는지   size 천의 높이(지도 단위)   min, max 화소(16px 글자 기준)   pole 깃대 길이(천 높이의 몇 배)   fac 세력 id   t 흔들림의 엇갈림   k 천이 올라간 정도 0~1   a 진하기   front 앞으로 당길 거리
import * as THREE from 'three';
import { FACTIONS } from '../../data/world.js';
import { worldMaterial } from './air.js';
import { UI, VEIL, Swarm, canvas, clamp, lin, CPU } from './layer.js';
import { ASSETS } from '../../root.js';

export const HANJA = "'Yuji Boku', 'Gungsuh', 'Batang', serif", NAME = "'Song Myung', 'Gowun Batang', 'Batang', serif", BODY = "'Gowun Batang', 'Malgun Gothic', serif";
const FILES = [['Song Myung', '400', ['song-myung-korean-400', 'song-myung-latin-400']], ['Gowun Batang', '700', ['gowun-batang-korean-700', 'gowun-batang-latin-700']], ['Yuji Boku', '400', ['yuji-boku-japanese-400']]];
const LATIN = 'U+0000-00FF, U+2000-206F, U+20AC';
export async function fonts(name, body, han) {
  const have = new Set([...document.fonts].map(f => f.family.replace(/['"]/g, '')));
  for (const [fam, weight, files] of FILES) if (!have.has(fam)) for (const f of files) document.fonts.add(new FontFace(fam, `url(${ASSETS}fonts/${f}.woff2) format("woff2")`, { weight, display: 'swap', ...(files.length > 1 && f.includes('latin') ? { unicodeRange: LATIN } : files.length > 1 ? { unicodeRange: 'U+0100-1FFF, U+2070-20AB, U+20AD-FFFF' } : {}) }));
  await Promise.race([Promise.all([document.fonts.load("20px 'Song Myung'", name), document.fonts.load("700 20px 'Gowun Batang'", body), document.fonts.load("96px 'Yuji Boku'", han)]).catch(() => null), new Promise(r => setTimeout(r, 4000))]);
}
const N = 6, CELL = 128, BARE = N * N - 1;                                // 글자판 6x6칸. 마지막 칸은 비워 둔다: 주인 없는 성의 물들이지 않은 깃발
const lum = c => c.r * .2126 + c.g * .7152 + c.b * .0722;
export class Flags {
  constructor(cap = 160) {
    this.n = 0; this.cv = canvas(N * CELL, N * CELL); this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.NoColorSpace; this.tex.generateMipmaps = true; this.tex.minFilter = THREE.LinearMipmapLinearFilter; this.tex.anisotropy = 4;
    this.ids = Object.keys(FACTIONS); this.look = Object.fromEntries(this.ids.map((id, i) => { const f = FACTIONS[id], c = lin(f.color), k = lin(f.ink || (lum(c) > .42 ? '#2a1f18' : '#fff3d6')); return [id, { i, c, k }]; })); this.grey = { i: BARE, c: lin('#a99c82'), k: lin('#2a1f18') }; this.paint();
    const attrs = { aP: 4, aS: 4, aC: 4, aD: 4, aK: 3 }, head = `in vec4 aP, aS, aC, aD; in vec3 aK; uniform float uUi; // aP 꽂힌 자리+올림, aS 크기 최소 최대 깃대, aC 색+진하기, aD 글자 칸, 앞으로, 엇갈림, 올라간 정도
      float sizeOf(){ float u = ppuAt(aP.xyz); return clamp(aS.x * u, aS.y * uUi, aS.z * uUi) / u; }\n`;
    const pole = new Swarm(worldMaterial({ uniforms: UI, ...VEIL, vertex: head + `out vec2 vQ; out float vA; void main(){ float s = sizeOf(), px = 1. / ppuAt(aP.xyz), w = max(s * .058, 1.7 * px), top = s * (aS.w + 1.) + s * .10; vQ = position.xy; vA = aC.a; gl_Position = aC.a < .01 ? vec4(2.) : standUp(aP.xyz, vec2(position.x * w, aP.w + position.y * top), aD.y); }`,
      fragment: `in vec2 vQ; in float vA; void main(){ vec3 c = mix(vec3(.05, .035, .025), vec3(.36, .23, .13), smoothstep(-.5, .2, -vQ.x)); c = mix(c, vec3(.95, .70, .28), step(.955, vQ.y)); outColor = vec4(c, vA); }` }), cap, attrs, 16);
    const strip = new THREE.PlaneGeometry(1, 1, 14, 5); strip.translate(.5, .5, 0);
    const cloth = new Swarm(worldMaterial({ uniforms: { ...UI, uGlyph: { value: this.tex } }, side: THREE.DoubleSide, ...VEIL, vertex: head + `out vec2 vUv; out vec4 vC; out vec3 vInk, vP; flat out vec2 vCell; out float vSh;
      void main(){ float s = sizeOf(), t = uT * 5.2 + aD.z, u = position.x, v = position.y, amp = u * (.10 + .05 * sin(uT * .7 + aD.z)), a = u * 5.4 - t + v * .9, b = u * 9.3 - t * 1.7;
        vec2 q = vec2(u * 1.10 - amp * .35 * (1. - cos(a)) * .5, v + amp * sin(a) + amp * .35 * sin(b) - u * u * .07); vSh = cos(a) * .75 + cos(b) * .3; vUv = position.xy; vC = aC; vInk = aK; vCell = vec2(mod(aD.x, ${N}.), floor(aD.x / ${N}.)); vP = aP.xyz;
        gl_Position = aC.a < .01 || aD.w < .02 ? vec4(2.) : standUp(aP.xyz, vec2(q.x * s, aP.w + s * aS.w * mix(.12, 1., aD.w) + q.y * s), aD.y + .02); }`,
      fragment: `uniform sampler2D uGlyph; in vec2 vUv; in vec4 vC; in vec3 vInk, vP; flat in vec2 vCell; in float vSh;
      void main(){ vec2 p = vUv; float tail = .955 - .23 * (1. - abs(p.y * 2. - 1.)), aa = fwidth(p.x - tail) + .001, al = 1. - smoothstep(tail - aa, tail + aa, p.x); if (al < .02) discard; // 제비 꼬리
        float sh = .84 + .30 * vSh * smoothstep(0., .3, p.x) + .10 * (texture(uNoise, p * vec2(.35, 1.1) + vCell * .13).a - .5); vec3 c = vC.rgb * 1.22 * sh; float e = min(min(p.y, 1. - p.y), (tail - p.x) * .9), px = fwidth(p.y) + .0005;
        float bare = step(${BARE - .5}, vCell.x + vCell.y * ${N}.); vec3 trim = mix(mix(vC.rgb * .34, vec3(.95, .74, .36), .55), vC.rgb * .62, bare); c *= 1. - bare * .10 * smoothstep(.45, .62, texture(uNoise, p * vec2(.5, .9)).r); // 물들이지 않은 천: 금빛 가두리가 없고 군데군데 바랬다
        c = mix(c, trim * sh, 1. - smoothstep(.052, .052 + px * 1.4, e)); c = mix(vec3(.055, .038, .028), c, smoothstep(px * .5, px * 1.9, e)); // 금빛 가두리와 바깥의 먹선
        vec2 g = (p - vec2(.395, .5)) / .76 + .5; float k = 0.; if (g.x > 0. && g.x < 1. && g.y > 0. && g.y < 1.) k = texture(uGlyph, vec2((vCell.x + g.x) / ${N}., 1. - (vCell.y + 1. - g.y) / ${N}.)).r;
        c = mix(c, vInk * (.82 + .22 * sh), k); c *= .86 + .14 * dot(uSunCol, vec3(.333)); outColor = vec4(mix(c, uMistCol, min(.35, mistAt(vP) * .6)), al * vC.a); }` }), cap, attrs, 17, strip);
    this.pole = pole; this.cloth = cloth; this.group = new THREE.Group(); this.group.add(pole.mesh, cloth.mesh); this.cap = cap;
  }
  paint() { const g = this.cv.getContext('2d', CPU); g.fillStyle = '#000'; g.fillRect(0, 0, N * CELL, N * CELL); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = 2.4; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `${CELL * .84}px ${HANJA}`; this.ids.forEach((id, i) => { const t = FACTIONS[id].flag, m = g.measureText(t), x = (i % N + .5) * CELL, y = (Math.floor(i / N) + .5) * CELL + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2; g.fillText(t, x, y); g.strokeText(t, x, y); }); this.tex.needsUpdate = true; }
  begin() { this.n = 0; }
  flag({ x, y, z, up = 0, size = 1, min = 25, max = 62, pole = 1, fac, t = 0, k = 1, a = 1, front = 1 }) {
    if (this.n >= this.cap) return; const i = this.n++, L = this.look[fac] || this.grey;
    for (const S of [this.pole, this.cloth]) { S.put(i, 'aP', x, y, z, up); S.put(i, 'aS', size, min, max, pole); S.put(i, 'aC', L.c.r, L.c.g, L.c.b, a); S.put(i, 'aD', L.i, front, t, k); S.put(i, 'aK', L.k.r, L.k.g, L.k.b); }
  }
  // 화면에서 천이 차지하는 자리(지도에서의 크기 배율 u = 1만큼의 화소). 이름표가 비켜 설 때 본다
  rect(f, u) { const s = clamp(f.size * u, f.min * UI.uUi.value, f.max * UI.uUi.value); return { x: 0, y: -(f.up * u + s * (f.pole + 1.02)), w: s * 1.12, h: s * 1.06 }; }
  end() { for (const S of [this.pole, this.cloth]) S.show(this.n, ...S.all()); }
  dispose() { this.pole.dispose(); this.cloth.dispose(); this.tex.dispose(); }
}
