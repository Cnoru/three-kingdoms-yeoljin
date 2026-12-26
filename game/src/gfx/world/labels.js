// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 이름표: 검은 옻칠 판에 세력의 도장(색과 한자), 이름, 병사 수, 붉은/푸른 딱지. 먼 데서는 세력 색 판에 이름만. 작은 그림판에 글자를 그려 마무리한 화면 위에 그대로 얹는다(또렷한 글자).
//   const l = new Labels(); l.size(가로, 세로 CSS px, 배율, 1rem의 CSS px)
//   매 프레임: l.begin(); l.put(열쇠, { kind: 'city'|'army'|'place', name, sub, tags: [[글, 'bad'|'info'|'good']], color, seal: 세력의 한자, ink: 그 글씨 색, side: 'mine'|'foe' 우리에게 오는 적|'' 나머지, big, hot, far, pr, r, … }, x, y) …; l.end(dt); l.draw(renderer)
//     (x, y) 이름표가 붙을 자리(CSS px). city는 그 아래, army는 그 위에 놓인다. pr 높은 것이 자리를 먼저 잡고, 겹치면 옆자리를 찾고, 그래도 없으면 흐려진다. far 먼 데서는 이름만
//     none 주인 없는 성: 물들이지 않은 조용한 판   gate 관문: 글씨가 조금 작다   short 자리가 없으면 이름만 남겨도 된다(190년 판). 거리가 바뀌면 다시 다 적어 보게 l.zoom에 배율을 적는다   glow 이름표 둘레에 도는 금빛 0~1
//     남의 관문은 제자리를 창에 빼앗겨도 땅 위에 쓴 군주의 이름 위로는 옮겨 앉지 않는다. 차라리 이름을 감춘다
//     l.named 땅 위에 군주의 이름이 쓰여 있는 동안 참. 그 이름들은 성 바로 아래를 비워 두고 앉으므로 이름표는 웬만하면 거기 선다
//     mute 보이기만 하고 고를 수는 없는 이름표   one 홀로 가는 작은 말(사신)이라 옆자리를 두 곳 더 본다
//     그림의 크기도 알려 준다: r 반너비, city와 place는 mid(그림의 발에서 붙는 점까지), city는 up(붙는 점에서 그림 위 끝까지), army는 drop(붙는 점에서 발까지)
//   l.block(x, y, w, h, 열쇠, 무엇)     비켜 서면 좋은 자리. 무엇: 'flag' 깃발과 군대(정하지 않으면 이것) | 'pic' 남의 성의 그림 | 'mine' 우리 성의 깃발 | 'home' 우리 성의 그림. 우리 것은 남의 이름표가 거의 덮지 않는다. begin과 end 사이에 부른다
//   l.scan(ask(x, y) → 참이면 창이 덮은 자리 | null, 위에 다른 화면이 떠 있는지)   매 프레임. 창 밑으로 반쯤 들어간 이름표가 없게 한다
//   l.ptr = { x, y } | null           마우스 자리. 마우스가 얹힌 이름표는 커져도 제자리를 지킨다
//   l.hit(x, y, only) → 열쇠 | null. only 'castle'이면 성의 이름표만       l.box(열쇠) → { x, y, w, h, a } | null
// 글자는 1080p에서 15px 아래로 내려가지 않는다(한글 한 자의 높이가 13px쯤)
import * as THREE from 'three';
import { canvas, near, CPU } from './layer.js';
import { NAME, BODY, HANJA } from './flags.js';

const FILL = ['#2a1d14', '#120b07'], HOT = ['#4b3524', '#26180f'], FOE = ['#3b1510', '#170806'];
const TAG = { bad: ['#c23c2c', '#8f2419'], info: ['#39698a', '#254a64'], good: ['#3f7d4c', '#275433'], gold: ['#b98a35', '#7c581c'] };
const GX = 80, GY = 60;                                                 // 창이 덮은 자리를 기억하는 성긴 그물
export class Labels {
  constructor() {
    this.m = new Map(); this.w = 1600; this.h = 900; this.pr = 1; this.rem = 13.3; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(0, 1, 0, 1, -1, 1); this.geo = new THREE.PlaneGeometry(1, 1).translate(.5, .5, 0); this.tick = 0; this.net = { a: new Uint8Array(GX * GY), b: new Uint8Array(GX * GY), i: 0, j: 0, rush: GX * GY };
    this.mat = () => new THREE.ShaderMaterial({ uniforms: { t: { value: null }, uA: { value: 0 }, uFlash: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelMatrix * vec4(position, 1.); }', fragmentShader: 'uniform sampler2D t; uniform float uA, uFlash; varying vec2 vUv; void main(){ vec4 c = texture2D(t, vUv); c.rgb += vec3(1., .86, .56) * uFlash * c.a; gl_FragColor = c * uA; if (gl_FragColor.a < .003) discard; }', transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  }
  size(w, h, pr, rem) { if (w === this.w && h === this.h && pr === this.pr && rem === this.rem) return; this.w = w; this.h = h; this.pr = pr; this.rem = rem; for (const it of this.m.values()) it.key = ''; this.cam.right = w * pr; this.cam.bottom = h * pr; this.cam.updateProjectionMatrix(); }
  begin() { this.tick++; this.flags = []; }
  block(x, y, w, h, id, what = 'flag') { this.flags.push([x, y, w, h, id, what]); }
  // 한 프레임에 조금씩 다시 물어보고, 달라진 곳이 보이면(창이 열리거나 닫히면) 서둘러 모두 다시 본다
  // 다른 화면이 위에 떠 있는 동안에는 한 바퀴를 따로 적어 보고, 온 화면이 덮였다고 하면(그 화면 때문이다) 버리고 보던 대로 둔다
  scan(ask, under = false) {
    const S = this.net, N = GX * GY; if (!ask) { S.a.fill(0); S.rush = N; return; }
    if (under) { for (let n = 160; n > 0; n--) { S.b[S.j] = ask((S.j % GX + .5) / GX * this.w, (Math.floor(S.j / GX) + .5) / GY * this.h) ? 1 : 0; if (++S.j < N) continue; S.j = 0; let s = 0; for (const v of S.b) s += v; if (s < N * .7) S.a.set(S.b); } return; } S.j = 0;
    for (let n = S.rush > 0 ? 130 : 24; n > 0; n--) { S.i = (S.i + 1) % N; const i = S.i * 997 % N, v = ask((i % GX + .5) / GX * this.w, (Math.floor(i / GX) + .5) / GY * this.h) ? 1 : 0; if (S.rush > 0) S.rush--; if (v !== S.a[i]) { S.a[i] = v; S.rush = N; } }
  }
  // 네모에서 창이 덮었거나 화면 밖인 몫(0~1). 그물눈의 가운데만 물어봤으므로, 창의 가장자리를 놓치지 않게 눈의 8할만큼 넓혀서 본다
  veil(x, y, w, h) {
    const cx = this.w / GX, cy = this.h / GY, a = this.net.a, E = .8, i0 = Math.max(0, Math.ceil(x / cx - E - .5)), i1 = Math.min(GX - 1, Math.floor((x + w) / cx + E - .5)), j0 = Math.max(0, Math.ceil(y / cy - E - .5)), j1 = Math.min(GY - 1, Math.floor((y + h) / cy + E - .5)); let n = 0, s = 0; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { n++; s += a[j * GX + i]; }
    const out = 1 - Math.max(0, Math.min(x + w, this.w) - Math.max(x, 0)) * Math.max(0, Math.min(y + h, this.h) - Math.max(y, 0)) / (w * h); return Math.min(1, (n ? s / n : 1) + out);
  }
  put(id, L, x, y) {
    let it = this.m.get(id); if (!it) { const cv = canvas(4, 4), tex = new THREE.CanvasTexture(cv), mesh = new THREE.Mesh(this.geo, this.mat()); tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = false; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.premultiplyAlpha = true; tex.flipY = false; mesh.material.uniforms.t.value = tex; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.visible = false; this.scene.add(mesh); it = { id, cv, tex, mesh, key: '', a: 0, s: 1, spot: 0, dx: 0, dy: 0, w: 0, hh: 0, flash: 0, age: 0 }; this.m.set(id, it); }
    it.tick = this.tick; it.L = L; it.x = x; it.y = y;
  }
  // 이름표가 설 수 있는 자리들(붙는 점에서 비켜난 거리). 앞의 것일수록 좋다. 창에 덮인 성은 그림에서 네 쪽으로 조금씩 더 멀리까지 찾는다
  places(it) {
    const { w, hh: h, L: q } = it, r = q.r || 0; if (q.kind === 'army') return [[0, 0], [0, -h - 3], [w * .5 + 10, h * .4], [-w * .5 - 10, h * .4], ...(q.one ? [[w * .5 + r + 4, h * .5 + q.drop * .85], [-w * .5 - r - 4, h * .5 + q.drop * .85]] : []), [w * .5 + r + 8, h * .5 + q.drop * .45], [-w * .5 - r - 8, h * .5 + q.drop * .45], [0, q.drop + h + 4], [w * .5 + 6, -h * .55], [-w * .5 - 6, -h * .55]];
    const P = [[0, 0], [w * .5 + r * .72, -q.mid - h * .3], [-w * .5 - r * .72, -q.mid - h * .3], [0, h * .9 + 3], [w * .5 + r * .66, -q.mid - h * 1.05], [-w * .5 - r * .66, -q.mid - h * 1.05]];
    if (it.under) for (let i = 0; i < 4; i++) { const d = i * 1.7 * this.rem, y = -(q.up + h) * .5; P.push([0, 4 + d], [0, -q.up - h - 4 - d], [-(r + w * .5 + 6 + d), y], [r + w * .5 + 6 + d, y]); } return P;
  }
  // 제 성보다 다른 성에 가까운 자리인지. 거기 서면 그 성의 이름으로 읽힌다
  stray(x, y, w, h, it) { const gap = (a, b, c, d) => Math.hypot(Math.max(0, a - x - w, x - a - c), Math.max(0, b - y - h, y - b - d)), q = it.L, own = gap(it.x - q.r, it.y - q.up, q.r * 2, q.up) + 4; for (const f of this.flags) if ((f[5] === 'pic' || f[5] === 'home') && f[4] !== it.id && gap(f[0], f[1], f[2], f[3]) < own) return true; return false; }
  // 네모가 깃발과 군대와 성(s), 그 가운데 남의 성(c), 우리 성(m), 남의 성의 그림(g)을 얼마나 덮는지. self는 제 깃발을 덮는 것을 얼마로 칠지(군대의 옆자리에서만 본다)
  over(x, y, w, h, id, self = 0) { let s = 0, c = 0, m = 0, g = 0, n = 0; for (const f of this.flags) { const a = Math.min(x + w, f[0] + f[2]) - Math.max(x, f[0]), b = Math.min(y + h, f[1] + f[3]) - Math.max(y, f[1]); if (a <= 2 || b <= 2) continue; const v = a * b / (f[2] * f[3]); if (f[4] !== id && (f[5] === 'pic' || f[5] === 'home')) g += v; if (f[4] === id) s += v * self; else if (f[5] === 'mine') m += v; else if (f[5] === 'home') m += v * .35; else { s += f[5] === 'pic' ? v * .7 : v; if (f[4].startsWith('castle')) c += v; if (f[4] === 'name') n += v; } } const o = this.o ||= {}; o.s = s; o.c = c; o.m = m; o.g = g; o.n = n; return o; }
  flash(id) { const it = this.m.get(id); if (it) it.flash = 1; }
  say(q) { return (q.tags || []).join('|') + '@' + this.zoom; }           // 이름만 남긴 이름표가 언제 다시 다 적어 볼지: 딱지나 거리가 달라졌을 때
  end(dt) {
    this.time = ((this.time || 0) + dt) % 1000;
    const L = []; let left = 6;                                          // 새로 그리는 것은 한 프레임에 여섯까지. 화면 밖의 것은 들어올 때 그린다
    for (const it of this.m.values()) { if (it.tick !== this.tick) { it.gone = (it.gone || 0) + dt; if (it.gone > 1) { this.drop(it); continue; } it.want = 0; } else { it.gone = 0; L.push(it); } }
    // 시계나 팻말, 창이 그림을 덮은 성은 이름표만이 그 성이 있다는 것을 알려 준다. 군대보다 먼저, 창 밖의 가장 가까운 곳에 자리를 잡는다
    for (const it of L) { const q = it.L, y = it.y - q.up * .5, v = q.kind === 'city' && it.w > 0 && it.x > 0 && it.x < this.w && y > 5 * this.rem && y < this.h ? this.veil(it.x - q.r, it.y - q.up, q.r * 2, q.up) : 0; it.under = v > .5; it.pr = q.pr + (q.pr < 980 ? Math.min(40, v * 80) : 0); if (it.plain && it.plain !== this.say(q)) it.plain = ''; if (it.plain) it.L = { ...q, far: true, tags: [] }; }
    L.sort((a, b) => b.pr - a.pr || (a.id < b.id ? -1 : 1));
    for (const it of L) { const q = it.L, key = `${q.kind}|${q.none ? 0 : 1}|${q.name}|${q.far ? '' : q.sub}|${q.far ? '' : (q.tags || []).join(';')}|${q.color}|${q.seal || ''}|${q.side}|${q.big ? 1 : 0}${q.hot ? 1 : 0}${q.far ? 1 : 0}|${this.pr}|${this.rem}`; it.out = it.x < -80 || it.y < -60 || it.x > this.w + 80 || it.y > this.h + 60; if (key !== it.key && left > 0 && !it.out) { left--; const w0 = it.w; this.paint(it, q); it.key = key; if (w0 && it.a > .1) it.s = Math.max(.82, Math.min(1.2, (it.was || it.hh) / it.hh)); } it.was = it.hh; }
    // 자리 잡기: 중요한 것부터. 이름표 둘레에는 비치는 가장자리가 4px씩 있어서 3px까지는 겹쳐도 판끼리는 떨어져 보인다. 전에 섰던 자리가 비었으면 그대로 두어 왔다 갔다 하지 않는다
    const box = [], pad = -3, free = (x, y, w, h) => { for (const b of box) if (x < b[0] + b[2] + pad && x + w + pad > b[0] && y < b[1] + b[3] + pad && y + h + pad > b[1]) return false; return true; };
    // 앞에 나선 이름표(가리킨 것, 고른 것, 가는 길)는 남의 자리도 밀어내지만 다른 성의 그림은 되도록 덮지 않는다. 마우스가 얹힌 이름표는 커져도 제자리를 지킨다: 옮겨 앉으면 마우스 밑에서 달아나 불빛이 깜박인다
    for (const it of L) {
      if (it.out || !it.w) { it.want = 0; it.a = near(it.a, 0, 20, dt); continue; }
      const w = it.w, h = it.hh, q = it.L, army = q.kind === 'army', bx = it.x - w / 2, by = army ? it.y - h : it.y, first = q.pr >= 980, P = this.places(it), t = this.ptr, held = first && t && it.spot != null && it.a > .3 && t.x > it.bx - 2 && t.y > it.by - 2 && t.x < it.bx + it.bw + 2 && t.y < it.by + it.bh + 2, shy = q.gate && q.side !== 'mine' && !first; let got = null, spot = it.spot, low = 1e9, c1 = 0, m1 = 0;
      for (let k = 0; k < P.length; k++) {
        const p = P[k]; if (it.x > 0 && it.x < this.w) p[0] = Math.min(Math.max(p[0], 5 - bx), this.w - 5 - w - bx); const x = bx + p[0], y = by + p[1]; if (!first && (!free(x, y, w, h) || k && q.kind === 'city' && this.stray(x, y, w, h, it))) continue; const dark = this.veil(x, y, w, h); if (dark >= (first ? .7 : .01)) continue;
        const o = this.over(x, y, w, h, it.id, army && k > 1 ? .35 : 0); if (shy && k && o.n > .12) continue; const v = first ? (held && k === it.spot ? -9 : 0) + dark * 2 + Math.min(2.4, o.g * 1.6) + (free(x, y, w, h) ? 0 : .7) + (k === it.spot ? 0 : .1 + k * .02) : Math.min(1.7, o.s * 2.6) + Math.min(4, o.m * 9) + (army ? Math.min(3, o.c * 5) : 0) + (army || k < 6 ? k * (army ? .12 : .16) : .3 + Math.floor((k - 6) / 4) * .2 + (k - 6) % 4 * .03) + (k && this.named && q.far ? .22 : 0) - (k === it.spot ? .14 : 0); if (v < low) { low = v; got = p; spot = k; c1 = o.c; m1 = o.m; }
      }
      if (got && !first && (m1 > .3 || (army ? c1 > .55 : low > 1.45 && c1 > .4))) got = null;      // 남은 자리가 다른 성의 그림이나 깃발 위뿐이면 쓰지 않는다. 그 성의 이름처럼 보인다. 우리 깃발은 누구도 덮지 않는다
      if (!got && !first && q.short) { if (!q.far) it.plain = this.say(q); else { let least = this.named ? .34 : .04; for (let k = 0; k < P.length; k++) { const x = bx + P[k][0], y = by + P[k][1]; if (this.veil(x, y, w, h) > .01 || it.under && k && this.stray(x, y, w, h, it) || shy && k && this.over(x, y, w, h, it.id).n > .12) continue; let v = k * .012; for (const b of box) v += Math.max(0, Math.min(x + w, b[0] + b[2]) - Math.max(x, b[0]) - 6) * Math.max(0, Math.min(y + h, b[1] + b[3]) - Math.max(y, b[1]) - 6) / (w * h); if (v < least) { least = v; got = P[k]; spot = k; } } } }      // 자리가 없으면 이름만 남긴다. 가장 먼 눈에서는 그래도 없으면 조금 겹치더라도 쓴다: 이름 없는 성이 있어서는 안 된다. 가까이서는 지평선에서 반쯤 덮인 이름보다 없는 편이 낫다
      if (got) { it.spot = spot; box.push([bx + got[0], by + got[1], w, h]); it.want = 1; it.tx = got[0]; it.ty = got[1]; } else it.want = 0;
    }
    for (const it of this.m.values()) {
      it.a = near(it.a, it.want ? 1 : 0, 12, dt); if (it.want && it.a > .985) it.a = 1; if (!it.want && it.a < .02) it.a = 0; it.s = near(it.s, 1, 14, dt); if (Math.abs(it.s - 1) < .004) it.s = 1; it.dx = near(it.dx, it.tx || 0, 14, dt); it.dy = near(it.dy, it.ty || 0, 14, dt); it.flash = Math.max(0, it.flash - dt * 3.4);
      const m = it.mesh, on = it.a > 0 && it.w > 0; m.visible = on; if (!on) { if (it.line) it.line.visible = false; if (it.ring) it.ring.visible = false; continue; } const pr = this.pr, army = it.L.kind === 'army', w = it.w * it.s, h = it.hh * it.s; let x = it.x + it.dx - w / 2, y = (army ? it.y - h : it.y) + it.dy; it.bx = x; it.by = y; it.bw = w; it.bh = h; x *= pr; y *= pr; if (it.s === 1) { x = Math.round(x); y = Math.round(y); }
      m.matrix.makeScale(w * pr, h * pr, 1).setPosition(x, y, 0); m.matrixWorld.copy(m.matrix); m.renderOrder = it.L.pr; m.material.uniforms.uA.value = it.a; m.material.uniforms.uFlash.value = it.flash * .5;
      if (army) this.tail(it, pr); this.halo(it, pr, x, y, w * pr, h * pr);
    }
  }
  // 가장 먼 눈에서 우리 성의 이름표에 은은히 도는 금빛. 땅이 좁을 때 우리 자리를 바로 찾게 한다
  halo(it, pr, x, y, w, h) {
    const k = (it.L.glow || 0) * it.a; if (k < .02) { if (it.ring) it.ring.visible = false; return; } const R = this.rem * 1.5 * pr;
    if (!it.ring) { const m = it.ring = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({ uniforms: { uS: { value: new THREE.Vector3() }, uA: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 uS; uniform float uA; varying vec2 vUv; void main(){ vec2 p = abs(vUv * 2. - 1.) * uS.xy, q = max(p - (uS.xy - uS.z), 0.); float d = length(q) / uS.z, a = uA * pow(max(0., 1. - d), 2.2); gl_FragColor = vec4(vec3(1., .80, .38) * a, a * .30); }', transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); m.frustumCulled = false; m.matrixAutoUpdate = false; this.scene.add(m); }
    const m = it.ring, W = w + R * 2 - 6 * pr, H = h + R * 2 - 6 * pr; m.visible = true; m.renderOrder = it.L.pr - .4; m.matrix.makeScale(W, H, 1).setPosition(x - R + 3 * pr, y - R + 3 * pr, 0); m.matrixWorld.copy(m.matrix); m.material.uniforms.uS.value.set(W / 2, H / 2, R); m.material.uniforms.uA.value = k * (this.still ? .8 : .72 + .22 * Math.sin(this.time * 2.3));
  }
  // 자리가 없어 군대에서 떨어져 선 이름표는 가는 줄로 제 군대를 가리킨다. 붙어 있으면 줄이 없다
  tail(it, pr) {
    const x1 = Math.min(Math.max(it.x, it.bx + 5), it.bx + it.bw - 5), y1 = Math.min(Math.max(it.y, it.by + 5), it.by + it.bh - 5), dx = it.x - x1, dy = it.y + 5 - y1, d = Math.hypot(dx, dy), on = d > 12 && (it.spot === 1 || it.spot > (it.L.one ? 7 : 5)); if (!on) { if (it.line) it.line.visible = false; return; }
    if (!it.line) { const l = it.line = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color() }, uA: { value: 0 } }, vertexShader: 'varying float w; void main(){ w = uv.y; gl_Position = projectionMatrix * modelMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 uC; uniform float uA; varying float w; void main(){ float v = abs(w - .5) * 2., a = uA * (1. - smoothstep(.8, 1., v)); gl_FragColor = vec4(mix(uC, vec3(.07, .04, .02), smoothstep(.42, .62, v)) * a, a); }', transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); l.frustumCulled = false; l.matrixAutoUpdate = false; this.scene.add(l); }
    const l = it.line, t = Math.max(4, this.rem * .34), nx = dx / d, ny = dy / d; l.visible = true; const quiet = !it.L.side && !it.L.hot; l.material.uniforms.uC.value.set(it.L.side === 'mine' ? '#ffe39a' : it.L.side === 'foe' ? '#ff7a5e' : '#d8c7a0'); l.material.uniforms.uA.value = it.a * (quiet ? .62 : 1); l.renderOrder = it.L.pr - .5;
    l.matrix.set(dx * pr, -ny * t * pr, 0, (x1 + ny * t * .5) * pr, dy * pr, nx * t * pr, 0, (y1 - nx * t * .5) * pr, 0, 0, 1, 0, 0, 0, 0, 1); l.matrixWorld.copy(l.matrix);
  }
  draw(r) { r.render(this.scene, this.cam); }
  hit(x, y, only) { let best = null, pr = -1; for (const it of this.m.values()) if (it.want && !it.L.mute && (!only || it.id.startsWith(only)) && it.a > .3 && it.L.pr > pr && x > it.bx - 2 && y > it.by - 2 && x < it.bx + it.bw + 2 && y < it.by + it.bh + 2) { best = it.id; pr = it.L.pr; } return best; }
  box(id) { const it = this.m.get(id); return it && it.want ? { x: it.bx, y: it.by, w: it.bw, h: it.bh, a: it.a } : null; }
  paint(it, L) {
    const k = L.hot ? 1.13 : 1, pr = this.pr, R = v => v * this.rem * k, g = it.cv.getContext('2d', CPU), least = 15 * Math.min(1, this.rem / 16) * k, F = (rem, min, fam, wt = '') => `${wt}${Math.max(min, R(rem))}px ${fam}`, wide = (f, t) => { g.font = f; return g.measureText(t).width; };
    const size = (w, h) => { const W = Math.ceil(w * pr), H = Math.ceil(h * pr); if (it.cv.width !== W || it.cv.height !== H) { it.cv.width = W; it.cv.height = H; it.tex.dispose(); } else { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); } it.w = W / pr; it.hh = H / pr; g.setTransform(pr, 0, 0, pr, 0, 0); g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.lineJoin = 'round'; };
    const army = L.kind === 'army', f1 = Math.max(least, R(L.far ? (L.big ? 1.04 : L.gate ? .8 : L.none ? .9 : .96) : L.big ? 1.2 : L.gate ? 1 : 1.1)), F1 = `${f1}px ${NAME}`, mine = L.side === 'mine', foe = L.side === 'foe';
    const c = L.color || '#8d8270', ink = L.ink || '#fff6e2';
    if (L.far && (L.none || L.gate && !mine)) {                           // 주인 없는 성과 남의 관문: 어둡게 비치는 판에 바랜 글씨. 관문은 밑줄로만 주인의 색을 보인다
      const w = wide(F1, L.name), px = f1 * .3, H = Math.round(f1 * 1.34), o = 3; size(w + px * 2 + o * 2, H + o * 2); g.translate(o, o); const W = Math.round(w + px * 2); g.fillStyle = 'rgba(34,27,19,.62)'; g.fillRect(0, 0, W, H); if (!L.none) { g.fillStyle = c; g.fillRect(0, H - Math.max(2, f1 * .16), W, Math.max(2, f1 * .16)); } g.font = F1; const y = Math.round(H / 2 + f1 * .355); g.strokeStyle = 'rgba(12,8,5,.55)'; g.lineWidth = Math.max(2, f1 * .15); g.strokeText(L.name, px, y); g.fillStyle = '#d8ccb2'; g.fillText(L.name, px, y); it.tex.needsUpdate = true; return;
    }
    if (L.far) {                                                          // 먼 데서는 이름만. 판이 통째로 세력 색이라 누구 성인지 한눈에 보인다
      const w = wide(F1, L.name), px = f1 * .34, H = Math.round(f1 * 1.42), o = 3; size(w + px * 2 + o * 2, H + o * 2); g.translate(o, o); const W = Math.round(w + px * 2); g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = 3 * pr; g.shadowOffsetY = 1 * pr; g.fillStyle = c; g.fillRect(0, 0, W, H); g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
      const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, 'rgba(255,248,226,.16)'); q.addColorStop(.5, 'rgba(0,0,0,.06)'); q.addColorStop(1, 'rgba(0,0,0,.34)'); g.fillStyle = q; g.fillRect(0, 0, W, H); g.strokeStyle = mine ? '#ffe9b0' : 'rgba(14,9,6,.9)'; g.lineWidth = mine ? 1.6 : 1.2; g.strokeRect(.5, .5, W - 1, H - 1);
      const y = Math.round(H / 2 + f1 * .355); g.font = F1; if (!L.ink) { g.strokeStyle = 'rgba(12,8,5,.62)'; g.lineWidth = Math.max(2, f1 * .17); g.strokeText(L.name, px, y); } g.fillStyle = L.ink ? ink : '#fffaf0'; g.fillText(L.name, px, y); it.tex.needsUpdate = true; return;
    }
    const f2 = Math.max(least * .94, R(army ? .9 : .94)), F2 = `700 ${f2}px ${BODY}`, f3 = Math.max(least * .92, R(.86)), F3 = `700 ${f3}px ${BODY}`, px = R(.52), gap = L.sub ? R(.5) : 0, h = Math.round(f1 * 1.66), band = L.seal ? h : Math.max(5, R(.38)), w1 = wide(F1, L.name), w2 = L.sub ? wide(F2, L.sub) : 0, tags = (L.tags || []).map(([t, c]) => ({ t, c: TAG[c] || TAG.bad, w: wide(F3, t) + R(.66) })), wt = tags.reduce((s, t) => s + t.w, 0), W = Math.round(band + px + w1 + gap + w2 + px + wt), o = 4;
    size(W + o * 2, h + o * 2); g.translate(o, o); const tone = L.hot ? HOT : foe && army ? FOE : FILL, bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, tone[0]); bg.addColorStop(1, tone[1]);
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 4 * pr; g.shadowOffsetY = 1 * pr; g.globalAlpha = L.hot ? .97 : .90; g.fillStyle = bg; g.fillRect(0, 0, W, h); g.globalAlpha = 1; g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
    // 세력의 도장: 색 네모에 군주의 한자. 색을 가리기 어려운 사람도 글자로 안다
    const bn = L.seal ? g.createLinearGradient(0, 0, 0, h) : g.createLinearGradient(0, 0, band, 0); g.fillStyle = c; g.fillRect(0, 0, band, h); bn.addColorStop(0, L.seal ? 'rgba(255,245,220,.20)' : 'rgba(255,245,220,.38)'); bn.addColorStop(.35, 'rgba(255,245,220,.04)'); bn.addColorStop(1, 'rgba(0,0,0,.30)'); g.fillStyle = bn; g.fillRect(0, 0, band, h);
    if (L.seal) { const fs = Math.round(h * .82); g.font = `${fs}px ${HANJA}`; g.textAlign = 'center'; const m = g.measureText(L.seal), sy = h / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2; if (!L.ink) { g.fillStyle = 'rgba(0,0,0,.4)'; g.fillText(L.seal, band / 2, sy + 1); } g.fillStyle = ink; g.fillText(L.seal, band / 2, sy); g.textAlign = 'left'; g.fillStyle = 'rgba(12,8,5,.7)'; g.fillRect(band - 1, 0, 1, h); }
    let x = W; for (const t of [...tags].reverse()) { x -= t.w; const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, t.c[0]); q.addColorStop(1, t.c[1]); g.fillStyle = q; g.fillRect(x, 0, t.w, h); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, 0, 1, h); g.font = F3; g.fillStyle = '#fff2df'; g.fillText(t.t, x + R(.33), Math.round(h / 2 + f3 * .36)); }
    const edge = L.hot ? '#ffe9b0' : army ? (mine ? '#e9c777' : foe ? '#d8513f' : '#a58a58') : mine ? '#dcb765' : foe ? '#b2614a' : 'rgba(201,164,92,.55)'; g.strokeStyle = edge; g.lineWidth = L.hot ? 1.6 : 1; g.strokeRect(.5, .5, W - 1, h - 1); if (L.hot || mine) { g.strokeStyle = 'rgba(255,226,160,.16)'; g.lineWidth = 1; g.strokeRect(2.5, 2.5, W - 5, h - 5); }
    const y = Math.round(h / 2 + f1 * .36); g.font = F1; g.fillStyle = 'rgba(0,0,0,.6)'; g.fillText(L.name, band + px, y + 1); g.fillStyle = army ? '#fff1d6' : mine ? '#ffe9b4' : '#f4ead4'; g.fillText(L.name, band + px, y); if (L.sub) { g.font = F2; g.fillStyle = army ? (mine ? '#f0d894' : foe ? '#ffb9a6' : '#dccaa2') : mine ? '#ecd28f' : '#d8c08c'; g.fillText(L.sub, band + px + w1 + gap, Math.round(h / 2 + f2 * .35)); }
    it.tex.needsUpdate = true;
  }
  drop(it) { if (it.ring) { this.scene.remove(it.ring); it.ring.material.dispose(); } if (it.line) { this.scene.remove(it.line); it.line.material.dispose(); } this.scene.remove(it.mesh); it.mesh.material.dispose(); it.tex.dispose(); this.m.delete(it.id); }
  dispose() { for (const it of [...this.m.values()]) this.drop(it); this.geo.dispose(); }
}
