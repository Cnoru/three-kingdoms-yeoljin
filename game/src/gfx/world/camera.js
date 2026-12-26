// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 천하 지도의 카메라. 늘 북쪽을 보고, 멀리서는 위에서 내려다보고 가까이 갈수록 눕는다.
//   const c = new WorldCam(높이(x, z)); c.cam(THREE 카메라) c.k(0 천하가 한눈에 ~ 1 성문 앞) c.dist(보는 자리까지의 거리)
//   c.size(가로, 세로 CSS px)  c.step(dt, still)          매 프레임 한 번. still이 참이면 흔들림과 긴 비행을 줄인다
//   c.wheel(deltaY, x, y)  c.zoomTo(k)                      휠. (x, y)가 가리키는 땅이 그 자리에 머문다
//   c.grab(x, y)  c.pull(x, y)  c.drop()                    끌기. 잡은 땅이 손을 그대로 따라오고, 놓으면 조금 미끄러진다
//   c.push(dx, dz)                                         WASD와 화면 가장자리: 매 프레임 가고 싶은 쪽(-1~1)
//   c.fly(x, z, { k, dist, ms, pad: { l, r, t, b } })       날아가기. pad(CSS px)는 창이 가린 만큼. 남은 자리의 가운데에 놓는다
//   c.ground(x, y) → { x, z } | null                       화면 자리가 가리키는 땅          c.stop() 가던 것을 멈춘다
//   c.mid = 0                                              가장 먼 눈이 보는 자리의 x. 땅마다 창에 덮이는 성이 달라 view.js가 정한다
//   c.keep() → 지금 모습   c.back(그것)                      잠깐 다른 자리에 놓아 보고 되돌릴 때
import * as THREE from 'three';
import { clamp, near, soft, mix } from './layer.js';

const FAR = 340, NEAR = 16.5, HOME = .46, NORTH = -4.4;                                 // 가장 먼 거리와 가까운 거리, 처음 배율
const ease3 = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const distOf = k => FAR * Math.pow(NEAR / FAR, k), kOf = d => clamp(Math.log(d / FAR) / Math.log(NEAR / FAR), 0, 1);
const pitchOf = k => (63 - 37.5 * Math.pow(soft((k - .06) / .94), .92)) * Math.PI / 180;

const KEEP = ['x', 'z', 'y', 'k', 'want', 'lift', 'vx', 'vz', 'px', 'pz', 'trip', 'held', 'pin', 'mark', 'shake'];

export class WorldCam {
  constructor(heightAt) {
    this.cam = new THREE.PerspectiveCamera(34, 16 / 9, 1, 900); this.h = heightAt; this.x = 0; this.z = 4; this.y = 0; this.k = this.want = HOME; this.lift = 0; this.vx = this.vz = 0; this.px = this.pz = 0; this.w = 1600; this.hh = 900;
    this.trip = null; this.held = null; this.mark = []; this.pin = null; this.shake = 0; this.t = 0; this.mid = 0; this._v = new THREE.Vector3(); this._e = new THREE.Vector3(); this.moved = 0; this.place();
  }
  get dist() { return distOf(this.k); }
  size(w, h) { if (w === this.w && h === this.hh) return; this.w = w; this.hh = h; this.cam.aspect = w / h; this.place(); }
  // 볼 수 있는 자리의 끝: 멀리서는 거의 움직이지 않고, 가까이 갈수록 넓어진다. 가장 먼 눈은 조금 북쪽을 본다: 진양이 시계 밑에서 나오고 계양은 아래 띠 위에 남는다
  bound() { const f = soft(this.k / .34), m = this.mid * (1 - f); return { x0: m - 86 * f, x1: m + 90 * f, z0: NORTH - (72 + NORTH) * f, z1: NORTH + (84 - NORTH) * f }; }
  place() {
    const c = this.cam, d = this.dist, e = soft(this.k), p = Math.min(1.45, pitchOf(this.k) + this.lift); c.fov = 30 + 11 * e; c.aspect = this.w / this.hh;
    const s = this.shake * this.shake * d * .016, sx = Math.sin(this.t * 65) * s * .5, sy = Math.sin(this.t * 85) * s;
    c.position.set(this.x + sx, this.y + Math.sin(p) * d + sy, this.z + Math.cos(p) * d); c.position.y = Math.max(c.position.y, this.h(c.position.x, c.position.z) + 1.4);
    c.near = Math.max(.5, d * .05); c.far = d * 2.2 + 420; c.lookAt(this.x + sx, this.y + .2 + d * .045 * e + sy, this.z); c.updateProjectionMatrix(); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
  }
  // 앞산이 보는 자리를 가리면 그만큼 고개를 든다
  need() { const p = pitchOf(this.k), d = this.dist; let n = p; for (let i = 1; i <= 12; i++) { const t = i / 12, z = this.z + Math.cos(p) * d * t; for (const o of [-.12, .12]) n = Math.max(n, Math.atan2(this.h(this.x + o * d * (1 - t * .7), z) + .5 + t * 1.2 - this.y, Math.cos(p) * d * t)); } return clamp(n - p, 0, .62); }
  // 화면 자리에서 나간 눈길이 높이 y의 판과 만나는 곳
  plane(x, y, h) { const c = this.cam, v = this._v.set(x / this.w * 2 - 1, 1 - y / this.hh * 2, .5).unproject(c).sub(c.position), t = (h - c.position.y) / Math.min(v.y, -1e-4); return { x: c.position.x + v.x * t, z: c.position.z + v.z * t }; }
  ground(x, y) {
    const c = this.cam, v = this._v.set(x / this.w * 2 - 1, 1 - y / this.hh * 2, .5).unproject(c).sub(c.position).normalize(); if (v.y > -.02) return null; const o = c.position; let a = Math.max(0, (o.y - 9) / -v.y), b = o.y / -v.y, n = 40, t = a, last = a;
    for (let i = 0; i <= n; i++) { t = a + (b - a) * i / n; if (o.y + v.y * t <= this.h(o.x + v.x * t, o.z + v.z * t)) { let lo = last, hi = t; for (let j = 0; j < 8; j++) { const m = (lo + hi) / 2; if (o.y + v.y * m <= this.h(o.x + v.x * m, o.z + v.z * m)) hi = m; else lo = m; } t = hi; break; } last = t; }
    return { x: o.x + v.x * t, z: o.z + v.z * t };
  }
  keep() { const o = {}; for (const k of KEEP) o[k] = this[k]; return o; }
  back(o) { for (const k of KEEP) this[k] = o[k]; this.place(); }
  stop() { this.trip = null; this.vx = this.vz = 0; }
  wheel(dy, x, y) { this.trip = null; this.want = clamp(this.want - clamp(dy, -240, 240) * .00085, 0, 1); this.pin = { x, y }; }
  zoomTo(k) { this.trip = null; this.want = clamp(k, 0, 1); this.pin = null; }
  grab(x, y) { this.stop(); this.held = this.plane(x, y, this.y); this.mark = [[performance.now(), this.x, this.z]]; }
  pull(x, y) {
    if (!this.held) return; const g = this.plane(x, y, this.y); this.x += clamp(this.held.x - g.x, -60, 60); this.z += clamp(this.held.z - g.z, -60, 60); this.fence(0); this.place(); const n = performance.now(); this.mark.push([n, this.x, this.z]); while (this.mark.length > 2 && n - this.mark[0][0] > 90) this.mark.shift();
  }
  drop() { if (!this.held) return; this.held = null; const n = performance.now(), a = this.mark[0], dt = (n - a[0]) / 1e3; if (this.mark.length > 1 && dt > .015 && n - this.mark.at(-1)[0] < 60) { this.vx = (this.x - a[1]) / dt * .8; this.vz = (this.z - a[2]) / dt * .8; } }
  push(dx, dz) { this.px = dx; this.pz = dz; }
  fence(dt) { const b = this.bound(), k = dt ? 1 - Math.exp(-10 * dt) : 1; for (const [a, lo, hi] of [['x', b.x0, b.x1], ['z', b.z0, b.z1]]) { const v = clamp(this[a], lo, hi); if (v !== this[a]) { this[a] += (v - this[a]) * k; if (dt) this['v' + a] *= .8; } } }
  fly(x, z, { k, dist, ms, pad, cut } = {}) {
    k = clamp(k ?? (dist ? kOf(dist) : Math.max(this.k, .56)), 0, 1); this.vx = this.vz = 0; this.held = null; this.pin = null;
    if (pad) {                                                             // 도착한 뒤의 카메라를 미리 놓아 보고, 남은 자리의 가운데가 가리키는 땅만큼 비켜 앉는다
      const keep = [this.x, this.z, this.y, this.k, this.lift, this.shake]; this.x = x; this.z = z; this.y = this.h(x, z); this.k = k; this.shake = 0; this.lift = this.need(); this.place(); const cx = (this.w + (pad.l || 0) - (pad.r || 0)) / 2, cy = (this.hh + (pad.t || 0) - (pad.b || 0)) / 2, g = this.plane(cx, cy, this.y), m = this.plane(this.w / 2, this.hh / 2, this.y);
      [this.x, this.z, this.y, this.k, this.lift, this.shake] = keep; this.place(); x -= g.x - m.x; z -= g.z - m.z;
    }
    const keep = this.k; this.k = k; const b = this.bound(); this.k = keep; x = clamp(x, b.x0, b.x1); z = clamp(z, b.z0, b.z1);
    const span = Math.hypot(x - this.x, z - this.z) / Math.max(20, this.dist), s = ms != null ? ms / 1e3 : clamp(.55 + span * .42 + Math.abs(k - this.k) * .9, .5, 2);
    if (cut || s < .02) { this.x = x; this.z = z; this.k = this.want = k; this.y = this.h(x, z); this.lift = this.need(); this.trip = null; this.place(); return; }
    this.trip = { x0: this.x, z0: this.z, k0: this.k, x, z, k, t: 0, s, rise: clamp((span - 1.2) * .07, 0, .2) }; this.want = k;
  }
  step(dt, still) {
    this.t += dt; const x0 = this.x, z0 = this.z, k0 = this.k; this.shake = still ? 0 : Math.max(0, this.shake - dt * 1.5);
    if (this.trip) { const f = this.trip; f.t += dt; const t = Math.min(1, f.t / f.s), e = ease3(t); this.x = mix(f.x0, f.x, e); this.z = mix(f.z0, f.z, e); this.k = clamp(mix(f.k0, f.k, e) - (still ? 0 : f.rise * Math.sin(Math.PI * t)), 0, 1); if (t >= 1) { this.trip = null; this.want = this.k; } }
    else {
      if (Math.abs(this.want - this.k) > 1e-4) { const p = this.pin, g = p && this.plane(p.x, p.y, this.y); this.k = near(this.k, this.want, 9, dt); if (g) { this.place(); const q = this.plane(p.x, p.y, this.y); if (!this.held) { this.x += clamp(g.x - q.x, -40, 40); this.z += clamp(g.z - q.z, -40, 40); } } } else { this.k = this.want; this.pin = null; }
      const v = this.dist * .95; if (this.px || this.pz) { this.vx = near(this.vx, this.px * v, 9, dt); this.vz = near(this.vz, this.pz * v, 9, dt); } else { const d = Math.exp(-5.5 * dt); this.vx *= d; this.vz *= d; }
      if (!this.held) { if (Math.abs(this.vx) + Math.abs(this.vz) > .01) { this.x += this.vx * dt; this.z += this.vz * dt; } this.fence(dt); }
    }
    this.y = near(this.y, this.h(this.x, this.z), 5, dt); this.lift = near(this.lift, this.need(), 4, dt); this.place(); this.moved = Math.abs(this.x - x0) + Math.abs(this.z - z0) + Math.abs(this.k - k0) * 50;
  }
}
