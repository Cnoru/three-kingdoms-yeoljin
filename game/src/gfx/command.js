// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 장수를 모는 손이 전장과 만나는 곳: 커서가 무엇을 가리키는지 알아내고, 찍은 자리와 가리킨 적과 닿는 거리를 보여 준다.
//   view.cmd = new CommandView(view)          battleview.js가 전장을 열 때 한 번 만든다(여기서 데워서 처음 찍을 때 멈칫하지 않는다)
//   cmd.pick(sx, sy) → { x, z, o, s, tx, tz }  x z 땅의 자리(구역 안의 엔진 좌표), o 적장의 k 또는 null, s 적 부대의 id 또는 null, tx tz 그 적이 선 자리(세계 좌표)
//   cmd.aimed(sx, sy, up) → { x, z, o }       무장기를 겨눈 자리: 적장의 몸을 가리키면 그 발밑, 아니면 땅(up이 있으면 그만큼 높은 곳)
//   cmd.look(x, z, d, dt)    손으로 옮긴 카메라가 볼 곳(battleview의 camera). 화면을 미는 view.slide(dx, dz)와 view.lookAt(x, z), 고른 장수에게 돌아가는 view.follow()도 여기 것이다
//   cmd.show('go' | 'sweep' | 'officer' | 'squad', hit, soft)   땅은 금빛, 치며 가기와 적은 붉은 네 화살촉이 안으로 모이며 0.4초
//   cmd.hover = hit | null    가리킨 적이 붉게 밝아진다(적장은 몸 둘레와 발밑, 부대는 병사들 발밑)
//   cmd.reach = m | 0         맡은 장수 둘레에 닿는 거리의 원. cmd.gold가 참이면 금빛(땅을 겨누는 무장기), 아니면 붉은빛(A, 적장을 노리는 무장기)
//   cmd.kick(a, x, z)         명령한 순간 장수가 그쪽으로 몸을 던진다(셈이 다음 tick에 따라올 때까지 화면에서만)
import * as THREE from 'three';
import { TICK, ST, TYPE, W, GEO } from '../battle/const.js';
import { TALLNESS } from './chars/index.js';
import { hidden, rides } from './stateview.js';
import { material } from './fx/core.js';
import { VH, FH } from './fx/glsl.js';

const NEAR = .6, N = 10, LIFE = .42, KIND = { go: 0, sweep: 1, officer: 1, squad: 1 };
const GONE = new Set([ST.DEAD, ST.GONE]), HURRY = .5;     // 장수에게 돌아가거나 다른 장수를 고르면 이만큼(초) 동안 휙 옮겨 간다
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, part = (p, q, a, b) => q > 0 ? Math.max(0, Math.min(q, b - p)) : Math.min(0, Math.max(q, a - p));      // part: p에서 q만큼 가되 a와 b를 넘지 않게

const MARKV = VH + /* glsl */`
attribute vec4 i0,i1; uniform float uNow; uniform vec2 uTurn; varying vec2 vP; varying float vT,vK,vA,vFog;
void main(){ vT=(uNow-i0.w)/i1.w; vK=i1.x; vA=i1.y; vP=position.xy*1.2; vec2 q=vec2(vP.x*uTurn.x+vP.y*uTurn.y,-vP.x*uTurn.y+vP.y*uTurn.x),w=i0.xy+q*i0.z; vec3 p=vec3(w.x,gy(w)+.07,w.y); vFog=fogAmt(p,0.); gl_Position=vT<0.||vT>1.?NOWHERE:proj(p,.6); }`;
// 화살촉 넷: 끝이 가운데를 보고, 짙은 테 안에 밝은 면과 어두운 면
const MARKF = /* glsl */`
uniform float uA; varying vec2 vP; varying float vT,vK,vA,vFog;
void main(){
  vec2 q=abs(vP.x)>abs(vP.y)?vec2(abs(vP.x),vP.y*sign(vP.x)):vec2(abs(vP.y),-vP.x*sign(vP.y)); float in1=1.-pow(1.-sat(vT/.62),3.),R=mix(.90,.50,in1),L=.285,px=fwidth(vP.x)+fwidth(vP.y);
  vec2 p=vec2((R-q.x)/L,q.y/L); float s=p.y; p.y=abs(p.y); float d=max(dot(p-vec2(1.,0.),vec2(.3715,.9287)),dot(p-vec2(-.2,0.),vec2(-.8828,-.4699)))*L;
  float rim=.075,on=smoothstep(px*.5,-px*.5,d-rim),core=smoothstep(px*.5,-px*.5,d); if(on<.01) discard;
  vec3 hot=vK<.5?vec3(1.,.90,.55):vec3(1.,.36,.22),deep=vK<.5?vec3(.86,.47,.07):vec3(.66,.035,.02); float up=smoothstep(-.12,.12,s); vec3 c=mix(mix(deep,hot,up),vec3(1.,.97,.86),smoothstep(-.05,-.005,d)*.35*up);
  float a=(1.-smoothstep(.52,1.,vT))*vA; lay(INK,on*.92); lay(c,core); show(a*uA,vFog*.5); }`;

const RINGV = VH + /* glsl */`
uniform vec4 uC; varying float vR,vG,vFog; varying vec2 vW;
void main(){ float a=position.x*6.2831853,r=uC.z+mix(-uC.w*9.,uC.w*2.6,position.y); vR=(r-uC.z)/uC.w; vG=a; vec2 w=uC.xy+vec2(cos(a),sin(a))*r; vW=w; vec3 p=vec3(w.x,gy(w)+.06,w.y); vFog=fogAmt(p,0.); gl_Position=proj(p,.5); }`;
const RINGF = /* glsl */`
uniform vec3 uCol; uniform float uA; varying float vR,vG,vFog; varying vec2 vW;
void main(){ float w=fwidth(vR),n=texture(uNoise,vW*.09).a,l=smoothstep(1.+w,1.-w,abs(vR)),k=smoothstep(2.1+w,2.1-w,abs(vR)); lay(INK,k*.62); lay(uCol*.8,smoothstep(-9.,0.,vR)*step(vR,0.)*.20*(.7+.6*n)); lay(mix(uCol,vec3(1.,.92,.8),.35),l*(.8+.2*n)); show(uA,vFog*.5); }`;

export class CommandView {
  constructor(view) {
    this.v = view; const g = this.gfx = view.gfx; this.hit = { x: 0, z: 0, o: null, s: null, tx: 0, tz: 0, i: -1 }; this.spot = { ...this.hit }; this.hover = null; this.reach = 0; this.gold = false; this.ra = 0; this.head = 0; this.t0 = performance.now(); this.end = -1; this.follow = new Array(N).fill(null); this.sx = this.sy = 0; this.k = 1;
    // 손으로 옮긴 카메라. free 장수를 놓고 x, z를 d만큼 떨어져서 본다, fast 이만큼(초) 더 휙 옮겨 간다
    this.eye = { free: false, x: 0, z: 0, d: 0, fast: 0, out: { x: 0, z: 0, d: 0, k: 0 } }; if (!view.slide) { view.slide = (dx, dz) => this.slide(dx, dz); view.lookAt = (x, z) => this.lookAt(x, z); view.follow = () => this.come(); }
    // 찍은 자리의 표시: 열 개까지 한꺼번에
    const quad = new THREE.PlaneGeometry(2, 2, 10, 10), geo = this.geo = new THREE.InstancedBufferGeometry(); geo.index = quad.index; geo.setAttribute('position', quad.attributes.position); this.a0 = new THREE.InstancedBufferAttribute(new Float32Array(N * 4).fill(-99), 4); this.a1 = new THREE.InstancedBufferAttribute(new Float32Array(N * 4).fill(1), 4); this.a0.setUsage(THREE.DynamicDrawUsage); this.a1.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('i0', this.a0); geo.setAttribute('i1', this.a1); geo.instanceCount = N;
    this.u = { uNow: { value: 0 }, uTurn: { value: new THREE.Vector2(1, 0) } }; const mk = (geo, vert, frag, uniforms, over, order) => { const m = new THREE.Mesh(geo, material({ uniforms, vert, frag: FH + frag, depthTest: !over })); m.frustumCulled = false; m.renderOrder = order; m.matrixAutoUpdate = false; return m; };
    // 땅에 한 장, 사람들 위로 비치는 한 장
    this.marks = mk(geo, MARKV, MARKF, { ...this.u, uA: { value: 1 } }, false, 16); this.marks.add(mk(geo, MARKV, MARKF, { ...this.u, uA: { value: .86 } }, true, 53));
    // 닿는 거리의 원: 땅을 따라 도는 띠 한 줄
    const S = 160, P = [], I = []; for (let i = 0; i <= S; i++) { P.push(i / S, 0, 0, i / S, 1, 0); if (i < S) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); } const rg = this.rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); rg.setIndex(I);
    this.ru = { uC: { value: new THREE.Vector4(0, 0, 3, .1) }, uCol: { value: new THREE.Color('#ff5a3a') } }; this.rA = { value: 0 }; this.rB = { value: 0 }; this.ring = mk(rg, RINGV, RINGF, { ...this.ru, uA: this.rA }, false, 14); this.ring.add(mk(rg, RINGV, RINGF, { ...this.ru, uA: this.rB }, true, 51));
    g.scene.add(this.marks, this.ring); this.warm(); this.marks.visible = this.ring.visible = false;
  }
  warm() { const { renderer: r, rt, camera } = this.gfx; if (!rt) return; const back = r.getRenderTarget(), clear = r.autoClear; r.autoClear = false; r.setRenderTarget(rt); this.rA.value = this.rB.value = .01; for (const m of [this.marks, this.ring]) { m.visible = true; r.render(m, camera); } r.setRenderTarget(back); r.autoClear = clear; }

  // ── 무엇을 가리키나. 사람은 세워 둔 그림이라, 땅의 자리가 아니라 보이는 몸으로 찾는다
  // 발밑 (x, y, z)의 화면 자리와 그 거리에서 1m가 차지하는 점 수(CSS 픽셀)
  at(x, y, z) { const c = this.gfx.camera, E = c.matrixWorldInverse.elements, P = c.projectionMatrix.elements, W = this.gfx.w / this.gfx.dpr, H = this.gfx.h / this.gfx.dpr, d = -(E[2] * x + E[6] * y + E[10] * z + E[14]) || 1e-3; this.sx = ((E[0] * x + E[4] * y + E[8] * z + E[12]) * P[0] / d * .5 + .5) * W; this.sy = (.5 - (E[1] * x + E[5] * y + E[9] * z + E[13]) * P[5] / d * .5) * H; this.k = P[5] * .5 * H / d; return d; }
  // 몸에서 벗어난 거리(m). 몸 안이면 0
  miss(mx, my, H, half) { const dx = Math.max(0, Math.abs(mx - this.sx) / this.k - half), up = (this.sy - my) / this.k, dy = up < 0 ? -up : up > H ? up - H : 0; return Math.hypot(dx, dy); }
  // 커서가 적장의 몸 위에 있나(.6m까지는 빗나가도 된다)
  officer(mx, my, h) { const v = this.v; let best = NEAR; for (const o of v.r.off[1]) { if (o.out || o.hp <= 0 || hidden(v, o)) continue; const a = v.oa.get(o.id); if (a?.x == null || a.fallen || a.gone) continue; this.at(a.x, a.y, a.z); let d = this.miss(mx, my, TALLNESS.off, TALLNESS.off * .44); if (o.flight >= 0) d = Math.hypot((h.x + v.x0 - a.x) * o.dir - 2.5, (h.z - a.z) * 1.05) < 8 ? 0 : d * .25;      // 달아나는 적장은 빨라서, 붉은 고리 둘레나 방금 지나온 자리를 눌러도 잡힌다
    if (d < best) { best = d; h.o = o.k; h.tx = a.x; h.tz = a.z; } } return h.o != null; }
  pick(mx, my) {
    const v = this.v, r = v.r, g = v.point(mx, my), h = this.hit; h.x = g.x - v.x0; h.z = g.z; h.o = h.s = null; h.i = -1; if (!r) return h; this.gfx.camera.updateMatrixWorld();
    // 병사가 엉킨 데서도 적장이 먼저 잡힌다
    if (this.officer(mx, my, h)) return h;
    const t = v.mode === 'fight' ? Math.min(1, v.acc / TICK) : 1; const C = this.gfx.camera.position, lean = Math.hypot(g.x - C.x, g.z - C.z) / Math.max(1, C.y - v.env.heightAt(g.x, g.z)), lim = (TALLNESS.cav * lean + 2) ** 2; let low = 1e9; for (let i = 0; i < r.n; i++) {
      if (r.team[i] !== 1 || r.hp[i] <= 0 || GONE.has(r.st[i])) continue; const x = r.px[i] + (r.x[i] - r.px[i]) * t + v.dx[i] + v.x0, z = r.pz[i] + (r.z[i] - r.pz[i]) * t + v.dz[i], ux = x - g.x, uz = z - g.z; if (ux * ux + uz * uz > lim) continue; const run = !!r.sqs[r.sq[i]].exit;
      const D = this.at(x, v.env.heightAt(x, z) + r.y[i], z), cav = rides(r, i), H = cav ? TALLNESS.cav : TALLNESS.foot, d = this.miss(mx, my, H, H * (cav ? .3 : .2)); if (d >= NEAR || run && d > 0) continue; const q = d > 0 ? 1e4 * (1 + d) : run ? D + 5e3 : D; if (q < low) { low = q; h.i = i; h.tx = x; h.tz = z; }      // 몸 안에 든 사람 가운데 가장 앞에 선 사람, 없으면 가장 덜 빗나간 사람
    }
    if (h.i >= 0) h.s = r.sqs[r.sq[h.i]].id; return h;
  }
  ground(mx, my) { const v = this.v, g = v.point(mx, my); return { x: g.x - v.x0, z: g.z }; }
  // 무장기나 돌진을 겨눈 자리. 몸은 서 있는 그림이고 카메라가 낮아서, 커서 아래의 땅은 가리킨 사람보다 몇 m 뒤다. 그래서 적장의 몸을 가리키면 그 발밑을 겨눈 것으로 치고,
  // up이 있으면(앞으로 뻗는 무장기) 땅이 아니라 그만큼 높은 곳을 가리킨 것으로 친다: 옆에 선 병사의 가슴을 가리키면 똑바로 그 병사 쪽으로 나간다
  aimed(mx, my, up = 0) { const v = this.v, h = this.spot; let g = v.point(mx, my); if (up) for (let i = 0; i < 2; i++) g = this.gfx.toGround(mx, my, v.env.heightAt(g.x, g.z) + up); h.x = g.x - v.x0; h.z = g.z; h.o = h.s = null; if (!v.r) return h; this.gfx.camera.updateMatrixWorld(); if (this.officer(mx, my, h)) { const o = v.r.off[1][h.o]; h.x = o.x; h.z = o.z; } return h; }
  // 그 자리에서 가장 가까운, 아직 싸우는 적장의 k(적장 한 명을 노리는 무장기). 없으면 null
  nearest(x, z) { let k = null, s = 1e9; for (const o of this.v.r?.off[1] || []) { if (o.out || o.absent || o.hp <= 0 || hidden(this.v, o)) continue; const d = Math.hypot(o.x - x, o.z - z); if (d < s) { s = d; k = o.k; } } return k; }

  // ── 둘러보기: 화면 끝, 화살표, 가운데 단추 끌기, 작은 전장 그림. 화면을 밀면 카메라가 장수를 놓는다(view.lock이 거짓). 1과 2나 Y를 누르면 follow()로 돌아간다
  // 싸우는 동안과 군대가 들어와 서는 동안에 볼 수 있다. 첫 판에 전장을 훑어 보이는 동안은 빼고
  can() { const v = this.v; return !!v.r && (v.mode === 'fight' || v.mode === 'enter' && !v.tour); }
  leave() { const v = this.v, E = this.eye, c = v.cam; v.lock = false; if (E.free) return; E.free = true; E.x = c.x; E.z = c.z; E.d = c.d / v.zoom; }
  // 세계 좌표로 (dx, dz)m 옮긴다. 카메라를 곧바로 함께 옮겨서 늦게 따라오지 않는다. 전장의 끝에서 더 밀면 아무 일도 없다(장수도 놓지 않는다)
  slide(dx, dz) { if (!this.can()) return; const v = this.v, E = this.eye, c = v.cam, x = part(c.x, dx, v.x0 - W / 2, v.x0 + W / 2), z = part(c.z, dz, -GEO.edgeZ, GEO.edgeZ); if (!x && !z) return; this.leave(); c.x += x; c.z += z; E.x += x; E.z += z; }
  // 그곳을 본다(구역 안의 좌표)
  lookAt(x, z) { if (!this.can()) return; const v = this.v, E = this.eye; this.leave(); E.x = v.x0 + clamp(x, -W / 2, W / 2); E.z = clamp(z, -GEO.edgeZ, GEO.edgeZ); E.fast = .35; }
  // 고른 장수에게 돌아가 다시 따라간다. 고른 장수가 바뀌었을 때도 이것으로 옮겨 간다
  come() { const E = this.eye; this.v.lock = true; E.free = false; E.fast = HURRY; }
  // 장수가 화면 밖에 있어도 되는가: 손으로 둘러보는 중이거나, 그에게 옮겨 가는 중이다
  away() { return this.v.lock === false || this.eye.free || this.eye.fast > 0; }
  // battleview의 camera가 제가 보려던 곳(x, z)과 거리(d)를 물어본다. 손대지 않았으면 그대로 돌려준다
  look(x, z, d, dt) {
    const v = this.v, E = this.eye, o = E.out; if (!v.r || v.mode !== 'fight' && !(v.mode === 'enter' && (E.free || E.fast > 0))) { E.free = false; E.fast = 0; return null; }
    if (v.lock === false) { this.leave(); o.x = E.x; o.z = E.z; o.d = E.d; } else { E.free = false; o.x = x; o.z = z; o.d = d; } E.fast = Math.max(0, E.fast - dt); o.k = E.fast > 0 ? 14 : 0; return o;
  }

  // ── 찍은 자리의 표시. 카메라가 멀어도 화면에서 같은 크기로 보인다
  now() { return (performance.now() - this.t0) / 1000; }
  size() { return Math.max(1.1, this.v.cam.d * .027); }
  show(kind, h, soft) {
    const i = this.head, A = this.a0.array, B = this.a1.array, foe = kind === 'officer' || kind === 'squad', T = this.now(), off = kind === 'officer' ? 1.5 : kind === 'squad' ? .85 : 1; this.head = (i + 1) % N; if (h.o != null && h.tx === undefined) { const a = this.v.oa.get(this.v.r?.off[1][h.o]?.id); h.tx = a?.x ?? h.x + this.v.x0; h.tz = a?.z ?? h.z; }
    A[i * 4] = foe ? h.tx : h.x + this.v.x0; A[i * 4 + 1] = foe ? h.tz : h.z; A[i * 4 + 2] = this.size() * off * (soft ? .72 : 1); A[i * 4 + 3] = T; B[i * 4] = KIND[kind]; B[i * 4 + 1] = soft ? .6 : 1; B[i * 4 + 3] = LIFE; this.a0.needsUpdate = this.a1.needsUpdate = true; this.end = T + LIFE; this.marks.visible = true;
    this.follow[i] = kind === 'officer' ? { o: h.o } : kind === 'squad' ? { i: h.i } : null; if (foe) { const S = h.s != null ? this.v.r?.sqs.findIndex(s => s.id === h.s) : -1; this.hitNow = { o: h.o, s: S, t: T }; }
  }
  // 명령한 순간의 몸짓: 맡은 장수를 그쪽으로 조금 먼저 내보낸다. 무장기를 쓰거나 비틀거리거나 돌진하는 중이면 그 일이 끝나고 움직이므로 하지 않는다
  kick(o, x, z) { const a = o && this.v.oa.get(o.id); const T = this.v.r?.tick; if (!a || a.x == null || (o.flight >= 0 ? T < o.stun : o.busy) || T < o.riding) return; const dx = x + this.v.x0 - a.x, dz = z - a.z, d = Math.hypot(dx, dz); if (d < .8) return; a.kx = dx / d; a.kz = dz / d; a.kt = .13; }

  // 그 몸짓을 얹는다(battleview의 officers에서): 말머리를 곧바로 돌리고 걸음을 달리기로 바꾸고 0.3m쯤 앞서 나간다. 셈이 따라오면 스르르 풀린다
  lead(a, sp, dt) {
    const on = a.kt > 0, k = 1 - Math.exp(-dt * (on ? 26 : 7)); if (on) { a.kt -= dt; const w = Math.atan2(-a.kz, a.kx) - a.yaw; a.yaw += (w - Math.PI * 2 * Math.round(w / Math.PI / 2)) * (1 - Math.exp(-dt * 34)); sp = Math.max(sp, 6.5); }
    a.lx = (a.lx || 0) + ((on ? a.kx * .3 : 0) - (a.lx || 0)) * k; a.lz = (a.lz || 0) + ((on ? a.kz * .3 : 0) - (a.lz || 0)) * k; return sp;
  }

  // ── 매 프레임(battleview의 marks 다음에). dt는 진짜로 흐른 시간
  // 우리가 모는 장수가 적이 알린 땅(o.warn)에 서 있으면 발밑의 고리가 붉어진다. ui/hud-tell.js가 0.1초마다 알려 준다. 그리는 것은 battleview의 marks
  alarm(on) { this.warm_ = !!on; if (on) this.hot = 1; }
  update(dt) {
    if (this.hot > 0 && !this.warm_) this.hot = Math.max(0, this.hot - dt / .18); if (this.v.mode !== 'fight') this.hot = 0;
    const v = this.v, r = v.r, T = this.now(), me = v.lead(0), on = !!r && (v.mode === 'fight' || v.mode === 'enter'); this.u.uNow.value = T; const y = v.cam.yaw * Math.PI / 180; this.u.uTurn.value.set(Math.cos(y), Math.sin(y));
    if (this.marks.visible) {
      if (T > this.end) { this.marks.visible = false; this.follow.fill(null); } else { const A = this.a0.array; for (let i = 0; i < N; i++) { const f = this.follow[i]; if (!f || !r) continue; if (f.o != null) { const a = v.oa.get(r.off[1][f.o]?.id); if (a?.x != null) { A[i * 4] = a.x; A[i * 4 + 1] = a.z; } } else if (r.st[f.i] !== ST.DEAD) { A[i * 4] = r.x[f.i] + v.dx[f.i] + v.x0; A[i * 4 + 1] = r.z[f.i] + v.dz[f.i]; } } this.a0.needsUpdate = true; }
    }
    // 가리킨 적과 막 찍은 적이 밝아진다
    const L = v.lit, h = on ? this.hover : null, q = this.hitNow, hot = q && T - q.t < .5 ? q : null, sq = h && h.s != null && r ? r.sqs.findIndex(s => s.id === h.s) : -1, up = 1 - Math.exp(-dt * 26), down = 1 - Math.exp(-dt * 12);
    for (let i = 0; i < L.length; i++) { const to = i === sq || hot && i === hot.s ? 1 : 0; L[i] += (to - L[i]) * (to > L[i] ? up : down); if (L[i] < .02 && !to) L[i] = 0; }
    if (r) for (const o of r.off[1]) { const a = v.oa.get(o.id); if (!a) continue; const to = h && h.o === o.k || hot && hot.o === o.k ? 1 : 0, was = a.lit || 0; a.lit = was + (to - was) * (to > was ? up : down); if (a.lit < .02 && !to) a.lit = 0; }
    // 닿는 거리의 원
    const want = on && this.reach > 0 && me && me.hp > 0 ? 1 : 0; this.ra += (want - this.ra) * Math.min(1, dt * 20); this.ring.visible = this.ra > .02; if (this.ring.visible && me) { const a = v.oa.get(me.id); if (a?.x != null) this.ru.uC.value.set(a.x, a.z, this.reach > 0 ? this.last = this.reach : this.last || 3, Math.max(.05, v.cam.d * .0014)); if (this.reach > 0) this.ru.uCol.value.set(this.gold ? '#f0c95a' : '#ff5a3a'); this.rA.value = this.ra * .95; this.rB.value = this.ra * .5; }
  }
  dispose() { for (const m of [this.marks, this.ring]) { this.gfx.scene.remove(m); m.material.dispose(); m.children[0].material.dispose(); } this.geo.dispose(); this.rg.dispose(); }
}
