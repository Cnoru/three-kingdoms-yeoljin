// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 큰 그림: 땅에 눕는 판(decal)과 식으로 휘는 곡면(surf). 종류마다 몇 벌을 미리 만들어 두고 빌려 쓴다. 모두 나갔으면 가장 오래된 것을 거둬 쓴다.
//   P.decal('ring', 조각식, { order, seg, n, pull });  P.surf('comet', 꼭짓점식, 조각식, { inst, order, see, … })   see: 장수 앞을 가릴 때 그 둘레가 옅어지는 정도(0~1)
//   const p = P.take('ring'); p.at(x, z, dx, dz, 앞 치우침, 옆 치우침, 앞 반길이, 옆 반폭); p.u.uP.value.set(…); P.give(p)
// 셰이더가 읽는 값: uAge 지난 시간, uLife 수명, uOut 사라짐(0~1), uAlpha, uSeed, uP와 uQ(모양마다 뜻이 다르다), uCol과 uCol2
import * as THREE from 'three';
import { material, V4, rnd, pen } from './core.js';
import { DECALV, DECALF, surfV, SURFF, ZONE } from './glsl.js';

// 키가 커서 뒤에 선 장수를 가릴 수 있는 그림과, 그 장수의 둘레에서 옅어지는 정도
const SEE = { beast: .68, azure: .50, 'u-blaze': .75, gale: .78, 'e-twist': .74, 'c-bloom': .62, kbGrove: .70, 'c-curl': .55, 'c-maelstrom': .75, 'c-sail': .85, 'c-sun': .85, 'e-moon': .90, surge: .70, kbTide: .75, 'd-fire': .72, kbFlags: .75, 'd-shout': .72, banner: .80, 'u-ban': .80, helix: .70, roar: .75, kaPillar: .72, kaSpear: .62, shields: .72, kbShock: .62, 'c-swallow': .70, 'f-blades': .70, 'f-shields': .28, 'f-mane': .62, 'f-beast': .55, 'f-breeze': .60, 'f-ink': .45, 'f-spears': .62, 'f-fount': .74, 'f-wall': .78, 'f-heave': .5, 'f-beam': .5 };
// 울타리(core.js의 Fence)에 갇히지 않는 그림: 하늘을 지나는 짐승, 장수의 몸에 두른 기운, 명령과 예고
const FREE = new Set(['beast', 'azure', 'f-arm', 'f-viper', 'aura', 'order', 'orderUp', 'zone', 'edge', 'wake', 'dart', 'shade', 'orb', 'tell', 'tellUp', 'path', 'pathUp']), FEN = ZONE + `uniform vec4 uFenA,uFenB,uFenC;\n`;
const grids = new Map();
function grid(x, y, inst) {
  const k = x + ' ' + y + ' ' + inst; let g = grids.get(k); if (g) return g; const p = new THREE.PlaneGeometry(2, 2, x, y);
  if (inst > 1) { g = new THREE.InstancedBufferGeometry(); g.setIndex(p.index); g.setAttribute('position', p.attributes.position); g.instanceCount = inst; } else g = p; grids.set(k, g); return g;
}
class Piece {
  constructor(name, mesh, u) { this.name = name; this.mesh = mesh; this.u = u; this.busy = false; this.born = 0; this.show = null; }
  at(x, z, dx = 1, dz = 0, ox = 0, oz = 0, hx = 1, hz = 1) { this.u.uPlace.value.set(x, z, dx, dz); this.u.uBox.value.set(ox, oz, hx, hz); return this; }
  P(a, b = 0, c = 0, d = 0) { this.u.uP.value.set(a, b, c, d); return this; }
  Q(a, b = 0, c = 0, d = 0) { this.u.uQ.value.set(a, b, c, d); return this; }
  t(age, out = 0) { this.u.uAge.value = age; this.u.uOut.value = out; return this; }
}
export class Pieces {
  constructor(scene) { this.scene = scene; this.kinds = new Map(); this.list = []; this.turn = 0; }
  make(name, vert, frag, { order = 40, seg = [24, 4], inst = 1, n = 2, over = false, uniforms, flat = false } = {}) {
    const all = []; for (let i = 0; i < n; i++) {
      const u = { uPlace: { value: V4(0, 0, 1, 0) }, uBox: { value: V4(0, 0, 1, 1) }, uP: { value: V4() }, uQ: { value: V4() }, uAge: { value: 0 }, uOut: { value: 0 }, uLife: { value: 1 }, uSeed: { value: 0 }, uAlpha: { value: 1 }, uLift: { value: .02 }, uCol: { value: new THREE.Color(1, 1, 1) }, uCol2: { value: new THREE.Color(1, 1, 1) }, uFenA: { value: V4() }, uFenB: { value: V4() }, uFenC: { value: V4(-1) }, ...uniforms?.() };
      const m = new THREE.Mesh(grid(seg[0], seg[1], inst), material({ vert, frag, uniforms: u, depthTest: !over, ...(flat ? { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 } : {}) }));
      m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = order; m.visible = false; this.scene.add(m); const p = new Piece(name, m, u); all.push(p); this.list.push(p);
    }
    this.kinds.set(name, all);
  }
  decal(name, body, o = {}) { this.make(name, DECALV(o.pull ?? .3), DECALF + (FREE.has(name) ? body : FEN + body.replace('void main()', 'void painted()') + `\nvoid main(){ painted(); gl_FragColor*=smoothstep(.16,-.22,fenced(vXZ,uFenA,uFenB,uFenC)+(texture(uNoise,vXZ*.19).r-.5)*.5); }`), { order: 12, seg: [20, 20], flat: true, ...o }); }
  surf(name, body, frag, o = {}) { const see = o.see ?? SEE[name]; this.make(name, surfV(body, o.pull ?? 0), SURFF + (FREE.has(name) && !see ? frag : (FREE.has(name) ? '' : FEN) + frag.replace('void main()', 'void painted()') + `\nvoid main(){ painted(); ${see ? `gl_FragColor*=1.-${see.toFixed(2)}*veil(vW);` : ''} ${FREE.has(name) ? '' : 'gl_FragColor*=mix(smoothstep(.2,-.35,fenced(vW.xz,uFenA,uFenB,uFenC)),1.,smoothstep(3.6,6.2,vH));'} }`), o); }
  take(name) {
    const L = this.kinds.get(name); if (!L) throw new Error('모르는 그림: ' + name); let p = L[0]; for (const q of L) { if (!q.busy) { p = q; break; } if (q.born < p.born) p = q; }
    if (p.busy) p.show?.drop(p); p.busy = true; p.born = ++this.turn; p.show = null; p.mesh.visible = true; const u = p.u; u.uSeed.value = rnd(); u.uAge.value = u.uOut.value = 0; u.uAlpha.value = 1; u.uLift.value = .02; const f = pen.now; if (f && !FREE.has(name)) { u.uFenA.value.copy(f.a); u.uFenB.value.copy(f.b); u.uFenC.value.copy(f.c); } else u.uFenC.value.x = -1; return p;
  }
  give(p) { p.busy = false; p.show = null; p.mesh.visible = false; }
  clear() { for (const p of this.list) this.give(p); }
}
