// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 입체로 된 것: 바위와 솟는 바위 이빨, 부서진 방패와 투구와 창대, 화살.
// 병사와 같은 빛(paint.js의 lit)을 몇 단으로 끊어 칠하고, 둘레에는 뒤집은 껍질로 짙은 테를 두른다. 움직임은 모두 그래픽카드가 셈한다.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { F, MAN, Pool, material, rnd, rr, wetAt } from './core.js';
import { VH, FH } from './glsl.js';

const UP = MAN / 1.7;                                      // 아래의 모양들은 키 1.7m인 병사에 맞춰 깎았다
// 같은 자리에 모인 면들의 법선을 고르게 해서 테두리 껍질이 찢어지지 않게 한다
function smoothNormals(g) { const p = g.attributes.position, n = g.attributes.normal, m = new Map(), key = i => Math.round(p.getX(i) * 500) + ',' + Math.round(p.getY(i) * 500) + ',' + Math.round(p.getZ(i) * 500); for (let i = 0; i < p.count; i++) { const k = key(i), v = m.get(k) || m.set(k, [0, 0, 0]).get(k); v[0] += n.getX(i); v[1] += n.getY(i); v[2] += n.getZ(i); } const a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const v = m.get(key(i)), l = Math.hypot(...v) || 1; a[i * 3] = v[0] / l; a[i * 3 + 1] = v[1] / l; a[i * 3 + 2] = v[2] / l; } g.setAttribute('aHull', new THREE.BufferAttribute(a, 3)); return g; }

// ── 모양 만들기
const tint = (g, c) => { g = g.index ? g.toNonIndexed() : g; const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = k.r; a[i * 3 + 1] = k.g; a[i * 3 + 2] = k.b; } g.setAttribute('aCol', new THREE.BufferAttribute(a, 3)); for (const n2 in g.attributes) if (!['position', 'normal', 'aCol'].includes(n2)) g.deleteAttribute(n2); return g; };
const kinds = list => mergeGeometries(list.map((parts, k) => { const g = smoothNormals(mergeGeometries(parts)), n = g.attributes.position.count; g.setAttribute('aKind', new THREE.BufferAttribute(new Float32Array(n).fill(k), 1)); return g; }));
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// 각진 바위: 공을 여러 평면으로 깎는다
function rock(seed, detail, sx, sy, sz, cuts = 13, c = '#9a9488') {
  const r = rng(seed), g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, P = Array.from({ length: cuts }, () => { const z = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - z * z); return [Math.cos(a) * s, z, Math.sin(a) * s, .62 + r() * .3]; });
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); for (const [a, b, d, h] of P) { const q = x * a + y * b + z * d; if (q > h) { const k = h - q; x += a * k; y += b * k; z += d * k; } } p.setXYZ(i, x * sx, y * sy, z * sz); }
  g.deleteAttribute('normal'); g.deleteAttribute('uv'); const f = g.index ? g.toNonIndexed() : g; f.computeVertexNormals(); return paintRock(tint(f, c), r);
}
// 뾰족하게 휜 바위 이빨. 밑동은 땅속에 묻힌다
function fang(seed, r, h, bend, c) {
  const R = rng(seed), g0 = new THREE.CylinderGeometry(.02, 1, 1, 6, 5), p = g0.attributes.position, tw = R() * 6; for (let i = 0; i < p.count; i++) { const v = p.getY(i) + .5, x = p.getX(i), z = p.getZ(i), q = r * (Math.pow(1 - v, .72) + .02) / Math.max(1e-3, 1 - v * .98), k = .86 + .28 * Math.abs(Math.sin(Math.atan2(z, x) * 3 + v * 5 + tw)); p.setXYZ(i, x * q * k + bend * v * v * h * .4, (v - .12) * h, z * q * k); }
  const g = tint(nouv(g0), c); g.computeVertexNormals(); return paintRock(g, R);
}
const paintRock = (g, r) => { const c = g.attributes.aCol; for (let i = 0; i < c.count; i += 3) { const k = .86 + r() * .24; for (let j = 0; j < 3; j++) c.setXYZ(i + j, c.getX(i + j) * k, c.getY(i + j) * k, c.getZ(i + j) * k); } return g; };
const nouv = g => { g.deleteAttribute('uv'); return g; };
const box = (x, y, z, w, h, d, c) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
const half = (sx) => { const s = new THREE.Shape(); s.absarc(0, 0, .5, -Math.PI / 2, Math.PI / 2, false); s.lineTo(-.07, .2); s.lineTo(.09, .05); s.lineTo(-.05, -.14); s.lineTo(0, -.5); return new THREE.ExtrudeGeometry(s, { depth: .07, bevelEnabled: false, curveSegments: 7 }).rotateX(-Math.PI / 2).scale(sx, 1, 1); };

// ── 칠하기
const SOLIDV = (pars, move) => VH + /* glsl */`
attribute vec3 aCol,aHull; uniform float uHull; varying vec3 vN,vC,vW,vO; varying float vF; ${pars}
mat3 rotA(vec3 a,float t){ float c=cos(t),s=sin(t),d=1.-c; return mat3(c+a.x*a.x*d,a.x*a.y*d+a.z*s,a.x*a.z*d-a.y*s, a.x*a.y*d-a.z*s,c+a.y*a.y*d,a.y*a.z*d+a.x*s, a.x*a.z*d+a.y*s,a.y*a.z*d-a.x*s,c+a.z*a.z*d); }
float outBack(float x){ x=clamp(x,0.,1.)-1.; return 1.+2.6*x*x*x+1.6*x*x; }
void main(){ vec3 p=position,n=normal,h=aHull; vC=aCol; vO=position; float lift=0.; ${move} if(uHull>0.) p+=normalize(h)*uHull*(.6+.011*distance(p,cameraPosition)); vN=n; vW=p; vF=fogAmt(p,0.); gl_Position=proj(p,lift); }`;
const SOLIDF = (pars = '', body = '', after = '') => FH + /* glsl */`
uniform float uHull; varying vec3 vN,vC,vW,vO; varying float vF; ${pars}
void main(){ vec3 N=normalize(vN),al=vC; float n=texture(uNoise,vO.xy*.31+vO.z*.23).g*.6+texture(uNoise,vO.zy*.9+vO.x*.4).a*.4; ${body} float see=1.-SEE*veil(vW); if(see<.03) discard; if(uHull>0.){ gl_FragColor=vec4(mix(INK,uFogCol,vF),see); return; }
  vec3 K=normalize(vec3(0.,.70,0.)+uSunDir*.25-uCamF*.22-uCamR*.95); float s=steps(sat(dot(N,K)*.82+.30+(n-.5)*.30),4.,.26); vec3 c=lit(al*(.78+.46*n),N.y*.5+.5,s)+al*fireLit(vW)*1.2; ${after} gl_FragColor=vec4(mix(c,uFogCol,vF),see); }`;
// 장수 앞을 가린 자리에서는 네 점 가운데 하나만 찍어(alphaToCoverage) 비쳐 보이게 한다. 깊이도 그만큼만 적으므로 뒤의 장수와 그 둘레 빛이 남은 자리에 그려진다. SEE는 옅어지는 정도(작은 조각은 0)
const SOLID = { transparent: false, depthWrite: true, blending: THREE.NoBlending, alphaToCoverage: true };
function solidPool(scene, geo, cap, v4, { pars = '', move = '', fpars, fbody, after, hull = .02, uniforms = {}, order = 0, see = .80 }) {
  const pool = new Pool(cap, v4, geo), mk = (h, side) => material({ vert: SOLIDV(pars, move), frag: SOLIDF(fpars, fbody, after), uniforms: { uHull: { value: h }, ...uniforms }, defines: { SEE: see.toFixed(2) }, ...SOLID, side }); pool.attach(mk(0, THREE.DoubleSide), order, scene);
  if (hull) { const l = new THREE.Mesh(pool.geo, mk(hull, THREE.BackSide)); l.frustumCulled = false; l.matrixAutoUpdate = false; pool.mesh.add(l); } return pool;
}

// ── 조각과 바위의 움직임
const MOVEP = /* glsl */`attribute float aKind; attribute vec4 i0,i1,i2,i3,i4,i5;`;
const MOVEV = /* glsl */`{
  float t=uT-i0.w,life=i1.w,mode=i3.w; vC=aCol.r<0.?i5.rgb:aKind>5.5?aCol:aCol*i5.rgb; vec3 P=vec3(0.,-60.,0.); mat3 R=mat3(1.); float s=0.;
  if(t>=0.&&t<life&&abs(aKind-i4.z)<.5){ s=1.; float end=clamp((t-life+.35)/.35,0.,1.);
    if(mode<.5){ // 0 던져짐: 두 번 튀고 눕는다. 물에 닿으면 가라앉는다
      float g=18.,q=t,vy=i1.y,ts=0.,T,T1=(vy+sqrt(vy*vy+2.*g*max(i0.y-i4.x,0.)))/g; vec2 vh=i1.xz; P=i0.xyz; bool done=false;
      for(int i=0;i<3;i++){ float hh=max(P.y-i4.x,0.); T=(vy+sqrt(vy*vy+2.*g*hh))/g; ts+=T; if(!done){ if(q<T){ P.xz+=vh*q; P.y+=vy*q-.5*g*q*q; done=true; } else { P.xz+=vh*T; P.y=i4.x; q-=T; } } vy=(g*T-vy)*.36; vh*=.45; }
      R=rotA(vec3(0.,1.,0.),i4.y)*rotA(normalize(i2.xyz),i2.w*max(0.,ts-t)); P.y-=end*end*.5*i3.y; s=1.-end*.7; if(t>T1&&wet(i0.xz+i1.xz*T1)>.5){ P.y=i4.x-min((t-T1)*2.6,2.); P.xz=i0.xz+i1.xz*(T1+min(t-T1,.4)*.3); } }
    else if(mode<1.5){ // 1 떨어지는 바위: i4.w초 뒤에 i0.xyz에 닿고, 조금 튀며 구른다
      float T=i4.w,a=t-T; vec3 dir=vec3(i1.x,0.,i1.z); float hl=length(dir)+.001; if(a<0.) P=i0.xyz+vec3(i1.x*a,i1.y*a,i1.z*a); else { float roll=(1.-exp(-2.6*a))*i5.w; P=i0.xyz+dir/hl*roll; float b=fract(min(a/.42,1.9999)); P.y+=1.05*4.*b*(1.-b)*step(a,.42)+gy(P.xz)-gy(i0.xz); }
      R=rotA(normalize(vec3(i1.z,0.,-i1.x)+vec3(.001,0.,0.)),(a<0.?a*7.:(1.-exp(-2.6*a))*i5.w/max(i3.x,.3))+i4.y); s=1.-smoothstep(0.,1.,(t-life+.10)/.10); }
    else if(mode<2.5){ // 2 땅에서 솟는 바위: i2는 기울기
      float u=outBack(t/.16); P=i0.xyz; P.y-=(1.-u)*i3.y*1.9+end*end*i3.y*2.1; R=rotA(normalize(i2.xyz),i2.w)*rotA(vec3(0.,1.,0.),i4.y); }
    else { // 3 바람에 휘말려 도는 조각
      float k=t/life,r=mix(i1.x,i1.y,k),a=i4.y+i2.w*t; P=i0.xyz+vec3(cos(a)*r,i1.z*pow(k,.8),sin(a)*r); R=rotA(normalize(i2.xyz),t*9.); s=1.-end; } }
  p=R*(p*i3.xyz*s)+P; n=normalize(R*(n/i3.xyz)); h=R*(h/i3.xyz); }`;

export const TIMBER = { STAKE: 0, BEAM: 1, GATE: 2, PIKE: 3 };      // 땅에 세우는 것: 뾰족한 말뚝, 가로대, 쇠창살 문, 사슬을 매는 쇠못
export const PIECE = { STONE: 0, SHIELD: 1, HALF: 2, HELM: 3, STICK: 4, STONE2: 5, CAP: 6 }, BIG = { BOULDER: 0, BOULDER2: 1, SPIKE: 2, SLAB: 3 };
const WHITE = [1, 1, 1];
// 입체 병사가 떨군 투구(3D 모델을 보일 때만): 옆으로 누운 갈색 쇠 투구, 목가리개, 꼭지에서 뒤로 말린 깃. 깃의 색(aCol이 음수)은 던질 때 준 편의 색
function cap() {
  const T = THREE, V = L => L.map(([x, y]) => new T.Vector2(x, y)), lay = g => nouv(g.rotateZ(1.32).translate(.02, .165, 0)), mark = g => { g.attributes.aCol.array.fill(-1); return g; };
  return [tint(lay(new T.LatheGeometry(V([[.168, 0], [.160, .062], [.132, .122], [.082, .168], [.026, .190], [.012, .222], [0, .226]]), 12)), '#8b7a66'), tint(lay(new T.LatheGeometry(V([[.166, -.026], [.186, -.020], [.186, .012], [.166, .016]]), 12)), '#b39c78'),
    tint(lay(new T.LatheGeometry(V([[.160, -.02], [.182, -.085], [.206, -.150]]), 9, -.35, 3.85)), '#5a4a3b'), mark(tint(lay(new T.TorusGeometry(.098, .046, 5, 8, 2.5).scale(1, 1, .72).rotateZ(.35).translate(-.085, .222, 0)), '#ffffff'))];
}
// 땅에 세우는 것들. 키를 1로 깎고 쓸 때 늘인다
function timber() {
  const T = THREE, W = '#8f6237', D = '#5c3d24', L = '#c79a5e', I = '#59616e', K = '#3c4049', RD = '#8e2f22', G = '#c9a24a', cyl = (r0, r1, h, y, c, n = 7) => nouv(tint(new T.CylinderGeometry(r0, r1, h, n).translate(0, y, 0), c)), bar = (x0, y0, x1, y1, r, c, z = 0) => nouv(tint(new T.CylinderGeometry(r, r, Math.hypot(x1 - x0, y1 - y0), 6).rotateZ(-Math.atan2(x1 - x0, y1 - y0)).translate((x0 + x1) / 2, (y0 + y1) / 2, z), c));
  const gate = [box(-.45, .42, 0, .10, 1.04, .12, RD), box(.45, .42, 0, .10, 1.04, .12, RD), box(-.45, .02, 0, .15, .16, .18, '#8d8574'), box(.45, .02, 0, .15, .16, .18, '#8d8574'), box(0, .73, 0, 1.06, .07, .10, D), box(0, .86, 0, 1.16, .07, .10, D), box(0, .795, .035, .24, .085, .05, G),
    nouv(tint(new T.CylinderGeometry(.03, .20, .12, 4, 1).rotateY(Math.PI / 4).scale(3.9, 1, .95).translate(0, .955, 0), K)), box(0, 1.022, 0, .86, .035, .05, '#2b2f36'), box(-.58, .945, 0, .10, .045, .07, G).rotateZ(-.12), box(.58, .945, 0, .10, .045, .07, G).rotateZ(.12)];
  for (let i = 0; i < 6; i++) { const x = -.325 + i * .13; gate.push(nouv(tint(new T.CylinderGeometry(.017, .017, .74, 5).translate(x, .35, 0), I)), nouv(tint(new T.ConeGeometry(.030, .09, 5).rotateX(Math.PI).translate(x, -.02, 0), I))); } for (const y of [.20, .52]) gate.push(box(0, y, 0, .80, .035, .035, K));
  return kinds([[cyl(.15, .19, .86, .35, W), nouv(tint(new T.ConeGeometry(.15, .24, 7).translate(0, .90, 0), L)), cyl(.185, .19, .05, .50, L, 8), cyl(.185, .19, .05, .44, D, 8)].map(g => paintRock(g, rng(4))), [nouv(tint(new T.CylinderGeometry(.5, .5, 1, 7).rotateZ(Math.PI / 2), D))].map(g => paintRock(g, rng(6))), gate, [cyl(.05, .13, 1, .38, K, 6), cyl(.10, .10, .08, .80, I, 6), nouv(tint(new T.TorusGeometry(.13, .04, 5, 9).translate(0, .98, 0), I))]]);
}
// 하나씩 부리는 것: 쇠뇌틀과 도끼. 앞은 +x
function crossbow() {
  const T = THREE, W = '#9a6a3a', D = '#5c3d24', I = '#59616e', RD = '#a83a26', G = '#c9a24a', leg = (x0, y0, z0, x1, y1, z1, r, c) => { const a = new T.Vector3(x0, y0, z0), b = new T.Vector3(x1, y1, z1), g = new T.CylinderGeometry(r, r * 1.15, a.distanceTo(b), 6); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), a.clone().sub(b).normalize())); return nouv(tint(g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), c)); };
  const limb = new T.TubeGeometry(new T.CatmullRomCurve3([[.42, 0, -2.0], [.92, .02, -1.45], [1.22, .03, -.7], [1.30, .03, 0], [1.22, .03, .7], [.92, .02, 1.45], [.42, 0, 2.0]].map(p => new T.Vector3(...p))), 18, .085, 6).scale(1, 1.5, 1).translate(0, 1.52, 0);
  return kinds([[box(0, 1.46, 0, 3.0, .24, .36, W), box(1.2, 1.46, 0, .34, .40, .52, I), box(-.15, 1.86, 0, 1.35, .52, .34, D), box(-.15, 2.15, 0, 1.45, .10, .42, RD), box(-.15, 1.86, 0, .16, .54, .38, G), box(-1.35, 1.72, 0, .16, .60, .16, D), nouv(tint(limb, '#6d2a1c')), leg(.42, 1.54, -2.0, -.55, 1.60, 0, .022, '#efe6cc'), leg(.42, 1.54, 2.0, -.55, 1.60, 0, .022, '#efe6cc'),
    leg(.55, 1.4, 0, 1.15, 0, .85, .09, D), leg(.55, 1.4, 0, 1.15, 0, -.85, .09, D), leg(-.7, 1.4, 0, -1.25, 0, .8, .09, D), leg(-.7, 1.4, 0, -1.25, 0, -.8, .09, D), box(0, .62, 0, 1.9, .10, .14, D), ...[-.13, 0, .13].map(z => nouv(tint(new T.ConeGeometry(.055, .30, 5).rotateZ(-Math.PI / 2).translate(1.72, 1.60, z), '#d6d9dd')))]]);
}
function axe() {
  const T = THREE, s = new T.Shape(); s.moveTo(-.16, -.34); s.quadraticCurveTo(-.05, 0, -.16, .34); s.quadraticCurveTo(.34, .46, .62, .86); s.quadraticCurveTo(1.02, 0, .62, -.86); s.quadraticCurveTo(.34, -.46, -.16, -.34); const e = new T.Shape(); e.moveTo(.56, .86); e.quadraticCurveTo(1.18, 0, .56, -.86); e.quadraticCurveTo(.90, 0, .56, .86);
  const flat = (q, d, c) => nouv(tint(new T.ExtrudeGeometry(q, { depth: d, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -d / 2).rotateX(-Math.PI / 2), c));      // 날은 땅과 나란한 판에 눕는다. 자루는 z를 따라 놓인다
  return kinds([[flat(s, .22, '#6b7079').translate(.08, 0, 1.05), flat(e, .11, '#eef2f4').translate(.08, 0, 1.05), flat(s, .22, '#6b7079').scale(.62, 1, .70).rotateY(Math.PI).translate(-.08, 0, 1.05), nouv(tint(new T.CylinderGeometry(.075, .095, 3.4, 7).rotateX(Math.PI / 2).translate(0, 0, -.05), '#8f6237')), nouv(tint(new T.CylinderGeometry(.14, .14, .5, 7).rotateX(Math.PI / 2).translate(0, 0, 1.05), '#c79a5e')), nouv(tint(new T.CylinderGeometry(.12, .12, .34, 7).rotateX(Math.PI / 2).translate(0, 0, -1.5), '#a83a26'))]]);
}
// 바위의 결: 위는 밝고, 금이 가고, 볕이 드는 모서리가 튄다
const ROCKF = `float u=vO.x*.9+vO.z*.75,g=texture(uNoise,vec2(u*.40,vO.y*.36+vO.z*.21)).a*.62+texture(uNoise,vO.xz*.95+vO.y*.41).g*.38,k=texture(uNoise,vec2(u*.27+.3,vO.y*.30+vO.x*.12)).b; c*=.62+.52*smoothstep(-.9,1.1,vO.y); c*=.90+.24*smoothstep(.36,.64,g); c=mix(c,INK*2.2,smoothstep(.055,.020,abs(k-.50))*.62); c=mix(c,al*(uAmbTop+uSunCol)*1.22,smoothstep(.70,.95,s)*smoothstep(.40,.60,g)*.8);`;
// 하나씩 부리는 것의 움직임: uAt=(x, y, z, 보는 쪽) uGo=(솟은 정도 0~1, 뒤로 밀림 m, 크기, 옆으로 기울기)
const PROPP = 'uniform vec4 uAt,uGo;', PROPV = /* glsl */`{ float u=outBack(uGo.x),s=uGo.z; mat3 R=rotA(vec3(0.,1.,0.),uAt.w)*rotA(vec3(1.,0.,0.),uGo.w); p.x-=uGo.y; p=R*(p*vec3(s,s*max(u,.02),s))+uAt.xyz; n=normalize(R*n); h=R*h; }`;
class Prop { constructor(mesh, u) { this.mesh = mesh; this.u = u; this.busy = false; this.born = 0; this.show = null; mesh.visible = false; } at(x, y, z, yaw) { this.u.uAt.value.set(x, y, z, yaw); return this; } go(rise, kick = 0, size = 1, roll = 0) { this.u.uGo.value.set(rise, kick, size, roll); return this; } t() { return this; } }
export class Solids {
  constructor(scene) {
    const T = THREE, wood = '#8f6237', woodD = '#5f4026', iron = '#565e6b', red = '#a83a26', up = (list, k) => { list.forEach(l => l.forEach(g => g.scale(k, k, k))); return kinds(list); };
    const small = up([
      [rock(3, 0, 1, .8, .9, 5)],
      [nouv(tint(new T.CylinderGeometry(.5, .5, .06, 14).translate(0, .05, 0), wood)), nouv(tint(new T.CylinderGeometry(.52, .52, .035, 14, 1, true).translate(0, .05, 0), woodD)), nouv(tint(new T.SphereGeometry(.15, 8, 4, 0, 6.3, 0, 1.57).translate(0, .08, 0), iron))],
      [nouv(tint(half(1), wood))],
      [nouv(tint(new T.SphereGeometry(.24, 10, 6, 0, 6.3, 0, 1.75).rotateZ(1.2).translate(0, .16, 0), iron)), nouv(tint(new T.ConeGeometry(.07, .4, 6).rotateZ(-1.1).translate(-.3, .22, 0), red))],
      [nouv(tint(new T.CylinderGeometry(.035, .035, 1.25, 6).rotateZ(Math.PI / 2).translate(0, .05, 0), woodD)), nouv(tint(new T.ConeGeometry(.08, .3, 5).rotateZ(-Math.PI / 2).translate(.74, .05, 0), '#c9ccd0'))],
      [rock(8, 0, 1, .55, .8, 6, '#8d8574')],
      cap(),
    ], UP);
    const big = kinds([[rock(21, 2, 1, .9, .96, 15, '#a99679')], [rock(34, 2, 1.06, .82, .9, 17, '#9f8d72')],
      [fang(5, .52, 2.5, .34, '#a88f6b'), fang(6, .34, 1.5, .5, '#b59d79').rotateY(2.2).translate(.42, 0, .1), fang(9, .28, 1.15, .6, '#917a5b').rotateY(4.3).translate(-.36, 0, -.12)],
      [rock(12, 1, .95, .42, .8, 10, '#8f7c62')]]);
    this.wood = solidPool(scene, timber(), 260, 6, { pars: MOVEP, move: MOVEV, hull: .030 }); this.turn = 0; this.props = {}; for (const [k, geo, n, hull] of [['bow', crossbow(), 4, .034], ['axe', axe(), 3, .040], ['rock', kinds([[rock(47, 2, 1, .92, .98, 16, '#a3917a')]]), 3, .030]]) this.props[k] = Array.from({ length: n }, () => {
      const u = { uAt: { value: new THREE.Vector4() }, uGo: { value: new THREE.Vector4(0, 0, 1, 0) } }, mk = (h, side) => new THREE.Mesh(geo, material({ vert: SOLIDV(PROPP, PROPV), frag: SOLIDF('', undefined, k === 'rock' ? ROCKF : undefined), uniforms: { uHull: { value: h }, ...u }, defines: { SEE: '.80' }, ...SOLID, side })), m = mk(0, THREE.DoubleSide), l = mk(hull, THREE.BackSide); for (const q of [m, l]) { q.frustumCulled = false; q.matrixAutoUpdate = false; } m.add(l); scene.add(m); return new Prop(m, u); });
    this.small = solidPool(scene, small, 240, 6, { pars: MOVEP, move: MOVEV, hull: .022, see: 0 }); this.big = solidPool(scene, big, 150, 6, { pars: MOVEP, move: MOVEV, hull: .045, after: ROCKF });
  }
  // 땅에 세운다: 말뚝, 가로대, 문, 쇠못. rot 돌린 각, (tx, tz) 쪽으로 tilt만큼 기운다. 끝나면 가라앉는다
  plant(kind, t, x, y, z, w, h, d, rot, tx, tz, tilt, life) { const s = life; this._put(this.wood, kind, t, x, y, z, 0, 0, 0, s, tz, .001, -tx, -tilt, w, h, d, 2, 0, rot, 0, WHITE, 0); }
  // 하나씩 부리는 것(bow 쇠뇌틀, axe 도끼). fx.run에 조각과 함께 넣으면 끝날 때 저절로 돌려준다
  prop(name) { const L = this.props[name]; let p = L[0]; for (const q of L) { if (!q.busy) { p = q; break; } if (q.born < p.born) p = q; } if (p.busy) p.show?.drop(p); p.busy = true; p.born = ++this.turn; p.show = null; p.mesh.visible = true; return p; }
  _put(P, kind, t, x, y, z, vx, vy, vz, life, ax, ay, az, spin, sx, sy, sz, mode, gy, rot, p, c, q) {
    const now = F.uT.value, i = P.next(now + t + life, 0), a = P.a; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = now + t; a[i + 4] = vx; a[i + 5] = vy; a[i + 6] = vz; a[i + 7] = life; a[i + 8] = ax; a[i + 9] = ay; a[i + 10] = az; a[i + 11] = spin; a[i + 12] = sx; a[i + 13] = sy; a[i + 14] = sz; a[i + 15] = mode;
    a[i + 16] = gy; a[i + 17] = rot; a[i + 18] = kind; a[i + 19] = p; a[i + 20] = c[0]; a[i + 21] = c[1]; a[i + 22] = c[2]; a[i + 23] = q;
  }
  // 날아가 튀고 눕는 작은 조각
  // gear(3D일 때): 병사의 옷에서 떼어 낸 투구, 방패, 무기를 대신 던진다(body/loose.js). man 맞은 병사의 번호(모르면 없음)
  toss(kind, t, x, y, z, vx, vy, vz, size, gy, life = 3.5, c = WHITE) { if (this.gear && kind >= PIECE.SHIELD && kind <= PIECE.STICK && this.gear(kind === PIECE.HELM ? 0 : kind === PIECE.STICK ? 2 : 1, x, y, z, vx, vy, vz, life, this.man, t)) return; if (kind === PIECE.HELM && this.caps) { kind = PIECE.CAP; c = this.caps[this.side ?? (rnd() < .5 ? 0 : 1)]; } else if (this.caps && this.shields === false && (kind === PIECE.SHIELD || kind === PIECE.HALF)) { kind = PIECE.STICK; } const l = Math.hypot(vx, vz) || 1; this._put(this.small, kind, t, x, y, z, vx, vy, vz, life * rr(.8, 1.2), -vz / l + rr(-.4, .4), rr(-.2, .2), vx / l + rr(-.4, .4), rr(5, 12) * (rnd() < .5 ? -1 : 1), size, size, size, 0, gy, rnd() * 6.283, 0, c, 0); }
  // T초 뒤에 (x,y,z)에 닿는 큰 바위. v는 떨어지는 속도, roll은 닿은 뒤 구르는 거리
  fall(kind, t, T, x, y, z, vx, vy, vz, size, roll, stay = .9) { this._put(this.big, kind, t, x, y, z, vx, vy, vz, T + stay, 0, 1, 0, 0, size, size, size, 1, 0, rnd() * 6.283, T, WHITE, roll); }
  // 튀어 올랐다가 떨어져 구르는 큰 바위(강화한 무장기)
  hurl(kind, t, x, y, z, vx, vy, vz, size, gy, life = 2.4) { const l = Math.hypot(vx, vz) || 1; this._put(this.big, kind, t, x, y, z, vx, vy, vz, life * rr(.85, 1.15), -vz / l, rr(-.2, .2), vx / l, rr(3, 7), size, size, size, 0, gy, rnd() * 6.283, 0, WHITE, 0); }
  // 땅에서 솟는 바위. (tx,tz) 쪽으로 기운다
  rise(kind, t, x, y, z, w, h, tx, tz, tilt, life = 1.6) { this._put(this.big, kind, t, x, y, z, 0, 0, 0, life * rr(.85, 1.15), tz, .001, -tx, -tilt, w, h, w, 2, 0, rnd() * 6.283, 0, WHITE, 0); }
  whirl(kind, t, x, y, z, r0, r1, h, a0, w, size, life) { this._put(this.small, kind, t, x, y, z, r0, r1, h, life, rr(-1, 1), rr(-1, 1), rr(-1, 1), w, size, size, size, 3, 0, a0, 0, WHITE, 0); }
}

// ───────── 화살: 날아가는 쪽을 보는 띠에 살대와 깃과 촉을 그린다. 날아가는 동안에는 옅은 꼬리가 따른다. 떨어지면 일부가 땅에 꽂혀 남는다. 시각은 틱
const LEN = .62 * MAN;                                     // 화살 한 대의 길이(m)
const ARROWV = VH + /* glsl */`
attribute vec4 i0,i1,i2; uniform float uTk; varying vec2 vQ; varying vec4 vA; varying float vF;
vec3 along(float k){ return vec3(mix(i0.x,i1.x,k),mix(i0.y,i1.y,k)+i2.x*4.*k*(1.-k),mix(i0.z,i1.z,k)); }
void main(){ float T=i1.w-i0.w,t=uTk-i0.w,aft=t-T,u=position.x*.5+.5; vQ=vec2(u,position.y*.5+.5); vA=vec4(0.); vF=0.; if(t<0.||aft>max(i2.y,2.)){ gl_Position=NOWHERE; return; }
  float L=i2.z*${LEN.toFixed(3)},w; vec3 p,d; if(aft<=0.){ float l=max(distance(i0.xyz,i1.xyz),1.),tl=min(l/T*4.2,3.8)*smoothstep(0.,4.,t),k=t/T-(1.-u)*(L+tl)/l; if(k<0.) k=0.; p=along(k); d=along(min(k+.02,1.02))-along(k-.02); vA=vec4(L/(L+tl),smoothstep(0.,1.5,t),0.,0.); w=L*.125; }
  else { d=normalize(along(1.)-along(.97)); vec2 hq=fract(i1.xz*vec2(.731,.917))-.5; d=normalize(vec3(d.x*.8+hq.x*.55,min(d.y,-.62),d.z*.8+hq.y*.55)); d=normalize(d+vec3(0.,exp(-aft*.35)*sin(aft*2.6)*.16,0.)); float e=sat((aft-i2.y+18.)/18.); p=i1.xyz+d*(.32-(1.-u))*L; p.y-=e*e*L; vA=vec4(1.,1.-smoothstep(.7,1.,e),1.,0.); w=L*.125; }
  float dist=distance(p,cameraPosition); w=max(w,.00095*dist); vec3 c=cross(normalize(d),normalize(p-cameraPosition)); float q=length(c); p+=(q>1e-3?c/q:uCamU)*position.y*w; vA.w=i2.w; vF=fogAmt(p,1.); gl_Position=proj(p,aft<=0.?.5:.12); }`;
const ARROWF = FH + /* glsl */`varying vec2 vQ; varying vec4 vA; varying float vF;
void main(){ float k=1.-(1.-vQ.x)/vA.x,y=vQ.y*2.-1.,Y=abs(y),px=length(vec2(dFdx(y),dFdy(y)));
  // 살대, 깃, 촉. 둘레에는 가는 먹 줄
  if(k>=0.){ float fl=.40*smoothstep(0.,.05,k)*(1.-smoothstep(.17,.26,k)),hd=k>.80?(1.-k)*3.1:0.,sh=max(.12,px*.55),R=max(sh*step(k,.86),max(fl,hd)),in1=smoothstep(R+px*.5,R-px*.5,Y),out1=smoothstep(R+px*1.9,R+px*.8,Y); if(out1<.02) discard;
    vec3 c=ramp(11.,.66); if(k<.26&&Y>sh*.8) c=vA.w>.5?vec3(.50,.13,.09):vec3(.90,.85,.72); if(k>.80&&hd>sh*.7) c=ramp(13.,y>0.?.92:.62); c=mix(vec3(.035,.027,.022),c,in1); put(c*mix(vec3(1.),day(),vA.z*.8+.1),out1*vA.y,0.,vF); return; }
  // 날아온 길: 뒤로 갈수록 가늘고 옅다
  float q=sat(1.+k*vA.x/max(1.-vA.x,.01)),R=.05+.24*q,n=texture(uNoise,vec2(vQ.y*.2,vQ.x*.7)).a,e=smoothstep(R+px,R*.35,Y); put(ramp(12.,.93),e*q*(.25+.50*q)*(.55+.45*n)*vA.y,.04,vF); }`;
export class ArrowSet {
  constructor(scene, cap = 1500) {
    this.tk = { value: 0 }; const g = new THREE.PlaneGeometry(2, 2, 6, 1); this.pool = new Pool(cap, 3, g).attach(material({ vert: ARROWV, frag: ARROWF, uniforms: { uTk: this.tk } }), 31, scene);
    this.seen = new Int32Array(4096).fill(-9999); this.round = null; this.last = 0; this.landQ = new Float32Array(128 * 3); this.landN = 0;   // 물에 떨어질 화살: x, z, 몇 초 뒤
  }
  // 계산(Round)의 화살 가운데 새로 생긴 것만 옮겨 적는다. ox는 구역이 놓인 자리
  // bow(r, k): 3D일 때 그 화살을 쏜 병사의 활이 있는 자리(세계). 없으면 규칙이 적은 자리에서 나간다
  sync(r, tick, ox, heightAt, bow) {
    const A = r.arrows; if (r !== this.round || tick < this.last - 5) { this.round = r; this.seen.fill(-9999); this.pool.clear(); this.landN = 0; } this.last = tick; this.tk.value = tick; const P = this.pool, n = Math.min(A.n, 4096);
    for (let k = 0; k < n; k++) { const t0 = A.t0[k]; if (t0 === this.seen[k]) continue; this.seen[k] = t0; if (A.t1[k] < tick) continue; const i = P.next(1e9, 0), a = P.a, x0 = A.x0[k] + ox, z0 = A.z0[k], x1 = A.x1[k] + ox, z1 = A.z1[k], T = (A.t1[k] - t0) / 30, d = Math.hypot(x1 - x0, z1 - z0), h = ((k * 2654435761) >>> 0) / 4294967296, wet = wetAt(x1, z1);
      if (wet && h < .6 && this.landN < 128) { const j = this.landN++ * 3; this.landQ[j] = x1; this.landQ[j + 1] = z1; this.landQ[j + 2] = (A.t1[k] - tick) / 30; }
      a[i] = x0; a[i + 1] = heightAt(x0, z0) + A.y0[k] * (A.y0[k] < 4 ? UP : 1); a[i + 2] = z0; a[i + 3] = t0; a[i + 4] = x1; a[i + 5] = heightAt(x1, z1) + .04; a[i + 6] = z1; a[i + 7] = A.t1[k]; { const q = bow?.(r, k); if (q) { a[i] = q[0]; a[i + 1] = q[1]; a[i + 2] = q[2]; } } a[i + 8] = Math.max(1.35 * T * T, d * .07) * 1.25; a[i + 9] = wet || h < .62 ? 0 : 70 + h * 170; a[i + 10] = .92 + h * .2; a[i + 11] = A.team[k]; }
    this.trim(tick);
  }
  // 뒤쪽의 다 끝난 자리는 그리지 않는다
  trim(tick) { const P = this.pool, a = P.a; let j = P.top - 1; while (j >= 0 && a[j * P.st + 7] + a[j * P.st + 9] <= tick - 5) j--; if (j + 1 < P.top) { P.top = j + 1; if (P.head > P.top) P.head = P.top; } }
  // 효과가 스스로 쏘는 화살(화살비 따위)도 같은 그림을 쓴다. 시각은 틱 단위
  shoot(x0, y0, z0, t0, x1, y1, z1, t1, apex, stay, size, team = 0) { const P = this.pool, i = P.next(1e9, 0), a = P.a; a[i] = x0; a[i + 1] = y0; a[i + 2] = z0; a[i + 3] = t0; a[i + 4] = x1; a[i + 5] = y1; a[i + 6] = z1; a[i + 7] = t1; a[i + 8] = apex; a[i + 9] = stay; a[i + 10] = size; a[i + 11] = team; }
  flush() { this.pool.flush(); }
  clear() { this.pool.clear(); this.seen.fill(-9999); this.round = null; }
}
