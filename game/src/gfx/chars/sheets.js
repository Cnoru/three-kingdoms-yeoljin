// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 그림판(assets/sprites/<이름>.webp와 sheets.json)을 읽어 그래픽 장치에 올린다. 칸 하나가 겹 하나다.
//   const S = new Sheets(gfx); await S.open(); S.has('o-guanyu'); const sheet = await S.load('u-spear');
//   sheet { name, kind 'foot'|'horse', n 칸 수, map 겹 그림, rect 칸마다 vec4 둘(네모, 그림 자리), low 칸마다 그림이 바닥에서 뜬 높이, mid 칸마다 몸 가운데, hand 내지른 무기 끝, dye 붉은 천의 밝기를 고르게 맞추는 값 }
//   길이는 모두 선 키(body)를 1로 센다. 그림은 createImageBitmap이 따로 풀어 주고, 여기서는 칸을 몇 개씩 나누어 올려 화면이 멈칫하지 않는다.
import * as THREE from 'three';
import { ASSETS } from '../../root.js';

const wait = () => new Promise(ok => setTimeout(ok, 0));
// 겹 그림. 알파를 빛의 세기(선형)로 미리 곱해 둔다. 그래야 작게 줄어들 때 가장자리가 하얗거나 검게 뜨지 않는다
export class Layers {
  constructor(renderer, w, h, n, aniso = 4) {
    this.r = renderer; this.n = n; this.w = w; this.h = h;
    this.rt = new THREE.WebGLArrayRenderTarget(w, h, n, { depthBuffer: false, colorSpace: THREE.SRGBColorSpace, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, anisotropy: aniso }); this.map = this.rt.texture;
  }
  // 그림 src의 (sx, sy)부터를 layer 겹에 옮긴다. mips가 참이면 끝에 작은 그림들까지 만든다
  draw(src, layer, sx, sy, mips) {
    const P = Layers.pass ||= (() => { const m = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, s: { value: new THREE.Vector4() } }, depthTest: false, depthWrite: false, vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D t; uniform vec4 s; void main(){ ivec2 p=ivec2(gl_FragCoord.xy)+ivec2(s.xy); vec4 c=p.x<int(s.z)&&p.y<int(s.w)?texelFetch(t,p,0):vec4(0.); gl_FragColor=vec4(c.rgb*c.a,c.a); }' }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), s = new THREE.Scene(); q.frustumCulled = false; s.add(q); return { m, s, c: new THREE.Camera() }; })();
    const r = this.r, back = r.getRenderTarget(), u = P.m.uniforms; u.t.value = src; u.s.value.set(sx, sy, src.image.width, src.image.height); this.map.generateMipmaps = !!mips; r.setRenderTarget(this.rt, layer); r.render(P.s, P.c); this.map.generateMipmaps = false; u.t.value = null; r.setRenderTarget(back);
  }
  dispose() { this.rt.dispose(); }
}
export const picture = im => { const t = im.data ? new THREE.DataTexture(im.data, im.width, im.height) : new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = false; t.premultiplyAlpha = false; t.needsUpdate = true; return t; };

export class Sheets {
  constructor(gfx) { this.r = gfx.renderer; this.table = {}; this.map = new Map(); }
  async open() { try { const q = await fetch(ASSETS + 'sprites/sheets.json', { cache: 'no-cache' }); if (q.ok) this.table = await q.json(); } catch { /* 아래에서 알린다 */ } if (!Object.keys(this.table).length) console.warn('그림판이 없어요: assets/sprites/sheets.json'); return this; }
  has(name) { return !!this.table[name]; }
  // 여러 번 불러도 한 번만 읽는다
  load(name, kind = 'foot') { let p = this.map.get(name); if (!p) this.map.set(name, p = this.read(name, kind).then(s => p.sheet = s)); return p; }
  async read(name, kind) {
    const J = this.table[name]; let im = null; if (J?.sewn) { im = J.sewn; J.sewn = true; } else if (J) try { const q = await fetch(`${ASSETS}sprites/${name}.webp`, { cache: 'no-cache' }); if (!q.ok) throw new Error(q.status); im = await createImageBitmap(await q.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch (e) { console.warn('그림판을 못 읽었어요: ' + name, e.message); }
    const D = im ? J : stand(kind); if (!im) im = D.pic; const { cols, rows, cw, ch, ax, ay, body } = D, n = cols * rows, src = picture(im), L = new Layers(this.r, cw, ch, n), spare = D.kind === 'horse' ? 3 : 6, from = Array.from({ length: n }, (_, i) => !D.cut?.includes(i) ? i : D.cut.includes(spare) ? 0 : spare);   // 원본에서 무기가 잘린 칸은 무기를 든 다른 칸으로 바꾼다
    for (let i = 0; i < n; i++) { L.draw(src, i, from[i] % cols * cw, (from[i] / cols | 0) * ch, i === n - 1); if (i % 4 === 3) await wait(); } src.dispose(); im.close?.();
    // pad: 그림 둘레의 빈자리. 몸을 두르는 선이 들어갈 만큼 잡는다
    const k = 1 / body, pad = name[0] === 'u' ? 6 : 7, rect = [], low = [], mid = []; for (let i = 0; i < n; i++) {
      const j = from[i], [a, b, c, d] = D.box[j], x0 = Math.max(0, a - pad), y0 = Math.max(0, b - pad), x1 = Math.min(cw, c + 1 + pad), y1 = Math.min(ch, d + 1 + pad), o = ax + (D.off?.[j] || 0);
      rect.push(new THREE.Vector4((x0 - o) * k, (ay - y1) * k, (x1 - o) * k, (ay - y0) * k), new THREE.Vector4(x0 / cw, y1 / ch, x1 / cw, y0 / ch)); low.push(Math.max(0, (ay - d) * k)); mid.push([((a + c) / 2 - o) * k, (ay - (b + d) / 2) * k]);
    }
    while (rect.length < 24) rect.push(new THREE.Vector4()); return { name, kind: D.kind, n, map: L.map, layers: L, cw, ch, rect, low, mid, hand: D.hand ? [(D.hand[0] - ax) * k, (ay - D.hand[1]) * k] : [.9, .8], dye: 1 / (D.red || .34) };
  }
  drop(name) { const p = this.map.get(name); if (!p) return; this.map.delete(name); if (this.table[name]?.sewn) delete this.table[name]; p.then(s => s.layers.dispose()); }
}

// 그림이 아직 없을 때 대신 세우는 사람. 종이를 오린 듯한 단순한 그림이라 화면은 깨지지 않는다
function stand(kind) {
  const foot = kind !== 'horse', cols = foot ? 4 : 3, rows = 3, cw = foot ? 384 : 512, ch = 340, ax = cw / 2, ay = 334, c = document.createElement('canvas'), g = c.getContext('2d'), box = []; c.width = cw * cols; c.height = ch * rows; g.lineJoin = g.lineCap = 'round';
  const blob = (col, f) => { g.beginPath(); f(); g.lineWidth = 9; g.strokeStyle = '#1a120d'; g.stroke(); g.fillStyle = col; g.fill(); };
  for (let i = 0; i < cols * rows; i++) {
    g.save(); g.beginPath(); g.rect(i % cols * cw, (i / cols | 0) * ch, cw, ch); g.clip(); g.translate(i % cols * cw + ax, (i / cols | 0) * ch + ay); const lie = foot ? i === 10 : i === 7, air = foot && i === 9, act = foot ? i === 7 : i === 4 || i === 5, up = foot ? i === 6 || i === 11 : i === 3 || i === 8, y = foot ? 0 : -66;
    if (!foot) { const s = i === 2 || i === 4 ? 26 : i === 1 ? -14 : 0; for (const [a, b] of [[-52, -s], [-36, -s / 2], [40, s], [56, s / 2]]) blob('#4a3324', () => g.rect(a + b - 7, -58, 14, 54)); blob('#6d4a31', () => g.ellipse(0, -84, 82, 34, 0, 0, 7)); blob('#6d4a31', () => { g.moveTo(52, -96); g.lineTo(88, -156); g.lineTo(122, -128); g.lineTo(84, -78); }); }
    if (lie || air) { g.translate(-40, lie ? -26 : -130); g.rotate(lie ? -1.5 : -.8); g.translate(0, 60); }
    if (foot) for (const s of [-1, 1]) blob('#4a4038', () => g.rect(s * (i % 3 ? 22 : 12) - 9, y - 50, 18, 46)); blob('#d01818', () => { g.moveTo(-34, y - 44); g.lineTo(-22, y - 132); g.lineTo(24, y - 132); g.lineTo(36, y - 44); g.closePath(); }); blob('#7b7f86', () => g.roundRect(-22, y - 126, 46, 44, 10)); blob('#c9976b', () => g.arc(4, y - 154, 22, 0, 7)); blob('#7b7f86', () => { g.arc(2, y - 160, 25, Math.PI, 0); g.closePath(); });
    g.lineWidth = 11; g.strokeStyle = '#1a120d'; const w = act ? [-60, y - 96, 150, y - 84] : up ? [-30, y - 60, -70, y - 212] : [34, y - 20, 46, y - 216]; g.beginPath(); g.moveTo(w[0], w[1]); g.lineTo(w[2], w[3]); g.stroke(); g.lineWidth = 5; g.strokeStyle = '#9a6f43'; g.stroke(); g.restore(); box.push([20, 4, cw - 20, 338]);
  }
  return { kind: foot ? 'foot' : 'horse', cols, rows, cw, ch, ax, ay, body: foot ? 180 : 276, box, pic: c };
}
