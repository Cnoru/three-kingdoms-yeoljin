// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 땅 위에 그리는 표시: 무장기를 겨누는 자리, 내 장수 발밑의 고리.
// 무장기의 shape(data/skills.js)를 그대로 받아 붓으로 그은 두 줄 테와 옅은 그늘, 앞으로 흐르는 무늬로 보여 준다.
// 땅에 한 장, 병사들 위로 비치는 옅은 한 장을 함께 그린다. 싸움이 멈춘 동안에도 살아 움직인다(진짜 시계).
import * as THREE from 'three';
import { material } from './fx/core.js';
import { VH, FH, ZONE } from './fx/glsl.js';
import { areaOf, boxOf, shoots, pathW } from './fx/skills.js';
import { areaOf as truth } from '../battle/area.js';

const VERT = VH + /* glsl */`
uniform vec4 uAt,uArea; varying vec2 vP; varying float vFog; void main(){ vP=uArea.xy+position.xy*uArea.zw; vec2 g=uAt.xy+vec2(vP.x*uAt.z-vP.y*uAt.w,vP.x*uAt.w+vP.y*uAt.z); vec3 w=vec3(g.x,position.z+.05,g.y); vFog=fogAmt(w,0.); gl_Position=proj(w,.45); }`;
const FRAG = over => FH + ZONE + /* glsl */`
uniform vec4 uS; uniform int uK; uniform vec3 uCol; uniform float uA,uFill,uIn; varying vec2 vP; varying float vFog;
void main(){
  float al,pe,sd,d=zone(uK,vP,uS,al,pe,sd),T=uTime,px=.7*length(fwidth(vP)),big=uK==0?sat(uS.x/6.):1.,on=1.; vec4 n=texture(uNoise,vP*.083+.31); d+=(n.r-.5)*.34*big; if(d>1.6) discard;
  float hw=max(mix(.13,.23,big),px*1.5),h2=max(.07,px*.8),run=.82+.18*sin(pe*.8-T*5.); vec3 hi=mix(uCol,vec3(1.,.97,.86),.55),dk=mix(INK,uCol*.05,.3);
  if(uK==0&&uS.y>0.) on=step(fract(atan(vP.x,-vP.y)/TAU+1.),uS.y);                    // 고리가 차오른 만큼만 또렷하게
  float core=smoothstep(hw,hw*.45,abs(d)),line=max(brush(1.,pe*.085+.3,.5+.5*d/hw),core*.62)*run,under=max(brush(0.,pe*.07,.5+.5*(d+.03)/(hw*2.5)),smoothstep(hw*1.9,hw*1.1,abs(d+.03))*.85)*.78,thin=smoothstep(h2+px,h2*.4,abs(d+mix(.30,.62,big)))*smoothstep(.12,.42,n.a+.12);
  float ins=step(d,0.),mv=0.;
  if(uK==1||uK==3) mv=fract((al+sd*1.05-T*6.5)/3.6); else if(uK==2) mv=fract((al+sin(pe*.6)*.25-T*5.)/3.8); else mv=fract((al+T*2.2)/3.4+atan(vP.y,vP.x)/TAU);
  float ch=smoothstep(0.,.10,mv)*smoothstep(.40,.26,mv)*smoothstep(-.35-uIn,-1.1-uIn,d)*smoothstep(uK==0?.5:1.,uK==0?2.5:5.,al)*(.45+.55*smoothstep(.2,.5,n.a+.1))*step(.001,uFill);
  ${over ? '' : `lay(dk,ins*(.20+.26*exp(d*.55))*smoothstep(0.,.12,uFill)*(.7+.5*n.g)); lay(uCol*.55,ins*uFill*.38); lay(dk,under*(.35+.65*on)); lay(uCol,smoothstep(.5,.0,abs(d+.3))*.10);`}
  lay(uCol,ch*uFill*1.5); lay(uCol,line*mix(.22,1.,on)); lay(hi,brush(1.,pe*.11+.6,.5+.5*(d+hw*.2)/(hw*.55))*run*on*.9); lay(hi,thin*.80*on); L+=uCol*(line*.16+exp(-abs(d)*1.6)*.05)*on; show(uA,vFog*.6); }`;

export class GroundMark {
  // through: 병사들 위로 비치는 정도
  constructor(gfx, heightAt, { size = 40, seg = 28, through = .42 } = {}) {
    this.gfx = gfx; this.heightAt = heightAt; this.size = size; this.through = through; const g = this.g = new THREE.PlaneGeometry(2, 2, seg, seg), v = (x = 0, y = 0, z = 0, w = 0) => ({ value: new THREE.Vector4(x, y, z, w) }); this.base = g.attributes.position.array.slice(); this.key = '';
    this.u = { uAt: v(0, 0, 1, 0), uArea: v(0, 0, 1, 1), uS: v(), uK: { value: 0 }, uCol: { value: new THREE.Color('#f0c95a') }, uA: { value: 1 }, uFill: { value: .22 }, uIn: { value: 0 } }; this.over = { value: 0 };
    const mk = (uniforms, over, order) => { const m = new THREE.Mesh(g, material({ uniforms, vert: VERT, frag: FRAG(over), depthTest: !over })); m.frustumCulled = false; m.renderOrder = order; m.matrixAutoUpdate = false; return m; };
    this.mesh = mk(this.u, false, 15); this.mesh.add(mk({ ...this.u, uA: this.over }, true, 52)); gfx.scene.add(this.mesh); this.warm(); this.mesh.visible = false;
  }
  // 처음 겨눌 때 멈칫하지 않도록 싸움을 준비하는 동안 한 번 그려 둔다(화면에는 나오지 않는다)
  warm() { const { renderer: r, rt, camera } = this.gfx; if (!rt) return; const back = r.getRenderTarget(), clear = r.autoClear; r.autoClear = false; r.setRenderTarget(rt); this.show(0, 0, 0, 1, 0, [1]); r.render(this.mesh, camera); r.setRenderTarget(back); r.autoClear = clear; }
  // kind 0 원, 1 길, 2 부채꼴, 3 갈래. (x,z)에서 (dx,dz) 쪽으로. 원의 s[1]은 고리가 차오른 만큼(0~1, 없으면 온전한 고리)
  show(kind, x, z, dx, dz, s, { color = '#f0c95a', fill = .22, alpha = 1, core = 0 } = {}) {
    const l = Math.hypot(dx, dz) || 1, u = this.u, [a = 0, b = 0, c = 0, d = 0] = s; dx /= l; dz /= l; const box = boxOf({ c: { x: kind }, b: { x: a, y: b, z: c, w: d } });
    u.uK.value = kind; u.uAt.value.set(x, z, dx, dz); u.uArea.value.fromArray(box); u.uS.value.set(a, b, c, d); u.uCol.value.set(color); u.uFill.value = fill; u.uIn.value = core; u.uA.value = alpha; this.over.value = alpha * this.through; this.mesh.visible = true;
    const key = `${kind},${x.toFixed(2)},${z.toFixed(2)},${dx.toFixed(3)},${dz.toFixed(3)},${box[2].toFixed(2)},${box[3].toFixed(2)}`; if (key === this.key) return; this.key = key;      // 움직이지 않았으면 땅 높이를 다시 재지 않는다
    const p = this.g.attributes.position, A = p.array, B = this.base; for (let i = 0; i < A.length; i += 3) { const f = box[0] + B[i] * box[2], q = box[1] + B[i + 1] * box[3]; A[i + 2] = this.heightAt(x + dx * f - dz * q, z + dz * f + dx * q); } p.needsUpdate = true;
  }
  hide() { this.mesh.visible = false; }
  dispose() { this.gfx.scene.remove(this.mesh); this.g.dispose(); this.mesh.material.dispose(); this.mesh.children[0].material.dispose(); }
}
// 무장기가 떨어질 자리를 보여 준다. 넓이는 때리는 순간의 테, 그림의 울타리와 똑같은 것(fx/skills.js의 areaOf) 하나다: 그 안에 선 적병은 모두 쓰러진다.
// o: 장수 자리, a: 겨눈 곳. 돌려주는 값은 실제로 떨어질 자리(사거리 안으로 줄임)와 울타리 f.  two: 두 번째 표시(뛰는 길).  foe: 노리는 적장(쏘는 것은 그 길에서 처음 맞을 적장)이 선 자리 { x, z }, 없으면 null
const SELF = new Set(['ring', 'spin', 'taunt', 'decoy', 'orbit', 'quake', 'dance', 'star', 'ward']), AIDS = { zone: 0, aid: 6, self: 4.2, call: 5 }, DULL = '#8b8378', JADE = '#57c9a0';
export function showSkill(mark, skill, ox, oz, ax, az, opt = {}, two = null, foe = null) {
  const s = skill.shape, dull = opt.color === DULL; let dx = ax - ox, dz = az - oz, d = Math.hypot(dx, dz); if (d < .5) { dx = 1; dz = 0; d = 1; } dx /= d; dz /= d; two?.hide();
  if (shoots(s)) { mark.show(1, ox, oz, dx, dz, [s.range, pathW(s)], { ...opt, fill: dull ? .1 : .2 }); if (foe && two) two.show(0, foe.x, foe.z, 1, 0, [3.4], { ...opt, color: dull ? opt.color : '#ff4b2b', fill: dull ? .08 : .3 }); return { x: ox + dx * s.range, z: oz + dz * s.range }; }      // 쏘고 던지는 것: 커서 쪽으로 닿는 끝까지의 길. 그 길에서 처음 맞을 적장의 발밑에 붉은 고리
  if (s.k === 'foe') { if (!foe) { mark.hide(); return { x: ax, z: az }; } const near = opt.near ?? Math.hypot(foe.x - ox, foe.z - oz) <= s.range; mark.show(0, foe.x, foe.z, 1, 0, [3.4], { ...opt, color: dull ? opt.color : near ? '#ff4b2b' : '#b9634c', fill: dull ? .1 : near ? .34 : .14 }); const to = s.by === 'toss' ? truth(s, ox, oz, foe.x, foe.z) || foe : foe; if (s.r > 0 && two) two.show(0, to.x, to.z, 1, 0, [s.r], { ...opt, color: dull ? opt.color : near ? '#ff7a4a' : '#b9634c', fill: dull ? .04 : .1, alpha: .85 }); return { x: foe.x, z: foe.z }; }      // 적장 한 명: 발밑의 붉은 고리, 던지는 것은 떨어질 자리에 둘째 고리. 닿는 거리의 원은 command.js가 그린다
  if (s.k in AIDS) { mark.show(0, ox, oz, 1, 0, [AIDS[s.k] || s.r], { ...opt, color: dull ? opt.color : JADE }); return { x: ox, z: oz }; }
  if (SELF.has(s.k)) { ax = ox; az = oz; } else if (s.range) { const q = Math.min(1, s.range / d); ax = ox + (ax - ox) * q; az = oz + (az - oz) * q; }      // 사방으로 뻗는 것은 쪽을 가리지 않는다
  const f = areaOf(s, ox, oz, dx, dz, ax, az); if (!f) { mark.hide(); return { x: ax, z: az }; } mark.show(f.c.x, f.a.x, f.a.y, f.a.z, f.a.w, [f.b.x, f.c.x ? f.b.y : 0, f.b.z, f.b.w], opt);
  if (two) {
    if (s.k === 'device') two.show(0, ax, az, 1, 0, [2.4], opt);                                                                                  // 쇠뇌가 설 자리(큰 원은 쏘는 둘레)
    else if (s.k === 'leap' || s.k === 'lob') { const L = Math.min(s.range, d) - s.r; if (L > 1.5 && s.k === 'leap') two.show(1, ox, oz, dx, dz, [L, 2.2], { ...opt, alpha: .8 }); }
    else if (s.k === 'lunge') two.show(0, ox + dx * s.L, oz + dz * s.L, 1, 0, [s.r], opt);                                                         // 멈춘 자리에서 둘레까지
    else if (s.k === 'combo') two.show(2, ox, oz, dx, dz, [s.r[0], s.a * Math.PI / 360], { ...opt, fill: .05, alpha: .7 });                          // 첫 칼이 닿는 데
    else if (s.k === 'zig') two.show(0, ox + dx * s.L * .55, oz + dz * s.L * .55, 1, 0, [s.L * .95], { ...opt, fill: 0, alpha: .5 });               // 첫 길을 꿰뚫은 뒤 이 둘레 안을 오가며 더 벤다
  }
  return { x: ax, z: az, f };
}
