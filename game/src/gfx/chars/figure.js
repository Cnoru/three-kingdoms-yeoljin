// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 그림판 하나를 쓰는 사람들을 한꺼번에 그린다: 세워 둔 네모(몸), 땅에 눕힌 그림자, 발밑 원반. 그림자와 원반은 gfx.mask에 그려 땅이 읽는다.
//   const b = new Batch(gfx, sheet, 최대 인원, team); b.n = 0; 사람마다 b.put(...); b.flush();
import * as THREE from 'three';
import { paintMaterial as pm } from '../paint.js';

const paintMaterial = o => pm({ defines: {}, ...o });
const HEAD = /* glsl */`attribute vec4 iPos,iTrs,iTint,iGlow,iMisc,iSel; uniform vec4 uRect[24]; varying vec3 vUv; varying vec2 vLeg;
// iPos.w는 칸 번호이고, 소수점 아래는 다리를 모은 정도다(달릴 때 다리가 몸 아래로 모였다가 벌어진다)
vec2 quad(){ float cell=floor(iPos.w+.001); int L=int(cell)*2; vec4 q=uRect[L],r=uRect[L+1]; vUv=vec3(mix(r.xy,r.zw,position.xy),cell); vec2 l=mix(q.xy,q.zw,position.xy); vLeg=vec2(l.y,(iPos.w-cell)*1.12); return l; }
vec2 turned(vec2 l){ l*=iTrs.xy; float c=cos(iTrs.z),s=sin(iTrs.z); return vec2(l.x*c-l.y*s,l.x*s+l.y*c); }
`;
const BODY_V = HEAD + /* glsl */`uniform vec3 uRight; uniform float uStretch; uniform vec2 uRim;
varying vec3 vLit; varying vec2 vRim; varying float vFog,vUp; flat varying vec4 vTint,vGlow,vMisc;
vec4 at(vec3 p){ return projectionMatrix*viewMatrix*vec4(p,1.); }
void main(){ vec2 l=quad(); vUp=l.y; l=turned(l); vec3 w=iPos.xyz+uRight*l.x+vec3(0.,l.y*uStretch,0.); gl_Position=at(w);
#ifdef OFFICER
  vec3 p=w+normalize(cameraPosition-w)*.9;                                                   // 장수는 바로 앞에 붙은 병사에게 가리지 않는다
#else
  vec3 p=w+normalize(cameraPosition-w)*.16;                                                  // 울퉁불퉁한 땅에 발끝이 묻히지 않게 조금 앞으로
  if(abs(iPos.w-LIE)<.5){ float up=w.y-iTrs.w, h=up-(up>.15?.3:.09); p=w+(w-cameraPosition)*h/max(cameraPosition.y-w.y,1.); }   // 누운 몸은 땅에 깔린 것으로 쳐서 그 뒤에 선 사람을 가리지 않는다
#endif
  vec4 q=at(p); gl_Position.z=q.z/q.w*gl_Position.w;
  float up=smoothstep(-.02,.62,vUp), cl=cloudLit(iPos.xz);                                   // 발치는 어둡고 어깨는 밝다
  vLit=mix(uAmbBot*.84,uAmbTop*.98+uAmbBot*.14,up)+uSunCol*.74*cl*mix(.56,1.,up)+fireLit(iPos.xyz+vec3(0.,1.,0.))*(1.1-.35*up);
  vRim=vec2(sign(iTrs.x)*dot(uSunDir,uRight),-uSunDir.y*.75); vRim=vRim/max(length(vRim),.01)*uRim; vFog=fogAmt(iPos.xyz,max(0.,l.y)); vTint=iTint; vGlow=iGlow; vMisc=iMisc; }`;
const LEGS = /* glsl */`varying vec2 vLeg; vec3 legs(vec3 uv){ float q=vLeg.y*smoothstep(HIP,HIP*.25,vLeg.x); return vec3(.5+(uv.x-.5)/(1.-.62*q),uv.yz); }
`;
const BODY_F = LEGS + /* glsl */`uniform sampler2DArray uMap; uniform vec3 uTeamCol[2]; uniform float uDye; uniform vec3 uCoat; varying vec3 vUv,vLit; varying vec2 vRim; varying float vFog,vUp; flat varying vec4 vTint,vGlow,vMisc;
void main(){ vec3 uv=legs(vUv); vec4 t=texture(uMap,uv,-.7); float a=clamp((t.a-.42)/max(fwidth(t.a),.004)+.5,0.,1.), body=a, gk=vGlow.a;
#ifdef OFFICER
  vec2 px=dFdx(uv.xy)*uRes.y/1080., py=dFdy(uv.xy)*uRes.y/1080.; if(gk>.01&&a<.99&&vMisc.y>.6){ float e=0.; for(int i=0;i<12;i++){ float q=float(i)*.5236; e=max(e,texture(uMap,vec3(clamp(uv.xy+(px*cos(q)+py*sin(q))*(2.3+2.4*smoothstep(.3,.9,gk)),0.,1.),uv.z),.7).a); } a=max(a,smoothstep(.22,.5,e)*(1.-smoothstep(.4,.66,texture(uMap,uv,4.).a))); }   // 싸우는 장수를 두르는 가는 선. 다리 사이나 갈기 틈처럼 몸 안쪽의 빈 곳은 두르지 않는다
  gk=max(0.,gk-.3)*1.43;
#endif
  if(vMisc.y<.985) a*=clamp(vMisc.y+(dither8(gl_FragCoord.xy)-.5)*.25,0.,1.); if(a<.03) discard;
  vec3 c=t.rgb/max(t.a,.02);
  // 붉은 천만 고른다: 색상(도)에 채도가 모자란 만큼을 더한 값이 천은 12 아래, 말과 가죽과 살빛은 16 위에 모여 있다(그림판 스물넷을 재어 보았다)
  vec3 s=sqrt(max(c,vec3(0.))); float lo0=min(s.g,s.b), d0=max(s.r-lo0,1e-3), S=d0/max(s.r,1e-3), k=(s.g-s.b)/d0*60.+max(0.,.78-S)*30., m=smoothstep(16.5,12.,k)*smoothstep(-30.,-18.,k)*smoothstep(.3,.44,S)*smoothstep(.003,.014,c.r)*step(max(s.g,s.b),s.r);
  vec3 team=vMisc.w<.5?uTeamCol[0]:uTeamCol[1]; float v=c.r*uDye; c=mix(c,team*(v<1.?pow(v,1.45):1.+.35*(v-1.))*.64+(team*.3+.03)*smoothstep(.95,1.8,v),m);   // 접힌 곳은 깊게, 볕을 받은 곳은 밝게
  float hi=max(max(c.r,c.g),c.b),lo=min(min(c.r,c.g),c.b),l0=dot(c,vec3(.3,.55,.15)); c*=1.+.85*exp(-l0*9.);
#ifdef WASH
  vec3 th=team/max(max(max(team.r,team.g),team.b),.01); c=mix(c,(l0*1.5+.012)*mix(vec3(.62),th,.75),(1.-m)*.34*smoothstep(.72,.3,(hi-lo)/max(hi,.001))*smoothstep(.42,.16,l0));   // 어두운 쇠와 가죽에 세력 색을 옅게
#endif
#ifdef OFFICER
  if(vTint.a>.01){ float g=smoothstep(.36,.2,S), b=(1.-g)*smoothstep(uCoat.z,uCoat.z-.14,s.r); c=mix(c,vTint.rgb*3.*dot(c,vec3(.3,.55,.15)),(1.-m)*(g*uCoat.x+b*uCoat.y)); }   // 같은 그림을 나눠 쓰는 장수는 말과 도포와 갑옷의 빛깔이 다르다. 살빛은 건드리지 않는다
#endif
  c*=.82+.42*vMisc.x; float lum=dot(c,vec3(.3,.55,.15));
#ifndef OFFICER
  c=mix(c,vTint.rgb*(lum*1.7+.1),vTint.a);
#endif
  vec3 col=moonlit(c,vLit);
  float rim=clamp((t.a-texture(uMap,vec3(uv.xy+vRim,uv.z),-.4).a)*1.3,0.,1.)*smoothstep(.1,.5,vUp); col+=uSunCol*rim*(.16+c*.9)*RIM;
  if(gk>.01){ float e=1.-texture(uMap,uv,3.2).a; col+=vGlow.rgb*gk*(e*e*EDGE+.05+lum*.6); }                                              // 테두리를 따라 빛난다
  col=mix(col,col*2.2+vec3(1.20,1.10,.92)*(.03+.27*smoothstep(.012,.13,lum)),min(vMisc.z,.92)); col=mix(col,uFogCol,vFog*.9);   // 맞은 순간의 번쩍임: 제 빛깔 그대로 밝아진다(하얀 그림자처럼 되지 않게)
#ifdef OFFICER
  col=mix(vGlow.rgb*1.5,col,body);                                                  // 노을빛 속에서도 또렷하게
#endif
  gl_FragColor=vec4(col,a); }`;
const SHADE_V = HEAD + /* glsl */`uniform vec3 uRight; varying float vA;
void main(){ vec2 l=turned(quad()); float h=max(0.,l.y+iPos.y-iTrs.w); vec2 g=iPos.xz+uRight.xz*l.x+uShadow*h; vA=iMisc.y; gl_Position=projectionMatrix*viewMatrix*vec4(g.x,iTrs.w+.02,g.y,1.); }`;
const SHADE_F = LEGS + /* glsl */`uniform sampler2DArray uMap; varying vec3 vUv; varying float vA; void main(){ float a=texture(uMap,legs(vUv),.3).a; if(a<.12) discard; gl_FragColor=vec4(smoothstep(.2,.75,a)*vA,0.,0.,0.); }`;
// 표시는 발밑에서 2.4m까지 번져서 듬성듬성 선 부대도 사이가 메워지고 바깥 테두리 한 줄만 남는다
const DISC_V = /* glsl */`attribute vec4 iPos,iTrs,iSel; varying vec2 vC; varying float vK,vR; varying vec3 vS;
void main(){ vC=position.xy*2.-1.; vS=iSel.xyz; float w=iSel.w*4.,rad=max(w,iSel.x+iSel.y>.01?w+2.4:0.); vK=rad/max(w,.01); vR=rad*.54; vec2 g=iPos.xz+vC*rad+uShadow*.12; gl_Position=projectionMatrix*viewMatrix*vec4(g.x,iTrs.w+.02,g.y,1.); }`;
const DISC_F = /* glsl */`varying vec2 vC; varying float vK,vR; varying vec3 vS; void main(){ float d=length(vC),q=min(1.,(1.-d)*vR); if(d>1.) discard; float c=1.-smoothstep(.25,1.,length(vC*vec2(1.,1.35))*vK); gl_FragColor=vec4(0.,c*vS.z,q*vS.x,q*vS.y); }`;
const MAX = { transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendEquationAlpha: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false, side: THREE.DoubleSide };
export { MAX as MASK };

const c8 = v => v <= 0 ? 0 : v >= 1 ? 255 : v * 255 + .5 | 0;
export class Batch {
  // officer: 장수면 [잿빛, 갈색, 살빛] 값(who.js의 ride). 쇠에 세력 색을 입히지 않고 가장자리 빛을 더 준다. glow의 세기가 .3까지는 둘레의 가는 선만, 그보다 세면 선이 굵어지고 몸도 조금 밝아진다(먹선은 남긴다)
  constructor(gfx, sheet, cap, team, officer = false) {
    this.gfx = gfx; this.sheet = sheet; this.officer = !!officer; this.cap = cap; this.n = 0; const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.F = new Float32Array(cap * 8); this.B = new Uint8Array(cap * 16); this.fb = new THREE.InstancedInterleavedBuffer(this.F, 8, 1); this.bb = new THREE.InstancedInterleavedBuffer(this.B, 16, 1); for (const b of [this.fb, this.bb]) b.setUsage(THREE.DynamicDrawUsage);
    ['iPos', 'iTrs'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.fb, 4, i * 4))); ['iTint', 'iGlow', 'iMisc', 'iSel'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.bb, 4, i * 4, true))); g.instanceCount = 0;
    const HIP = sheet.kind === 'horse' ? '.34' : '.44', u = { uMap: { value: sheet.map }, uDye: { value: sheet.dye }, uRect: { value: sheet.rect }, uTeamCol: { value: team }, uCoat: { value: new THREE.Vector3(...(officer || [0, 0, 1])) }, uRim: { value: new THREE.Vector2(5.5 / sheet.cw, 5.5 / sheet.ch) } };
    const body = paintMaterial({ uniforms: u, vertex: BODY_V, fragment: BODY_F, defines: officer ? { HIP, OFFICER: '', RIM: '.9', EDGE: '.55' } : { HIP, WASH: '', RIM: '.62', EDGE: '1.7', LIE: sheet.kind === 'horse' ? '7.' : '10.' }, side: THREE.DoubleSide, alphaToCoverage: true });
    const mk = (m, scene, order, name) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.matrixAutoUpdate = false; q.renderOrder = order; q.visible = false; q.name = name; scene.add(q); return q; };
    this.mesh = [mk(body, gfx.scene, 0, sheet.name), mk(paintMaterial({ uniforms: u, vertex: SHADE_V, fragment: SHADE_F, defines: { HIP }, ...MAX }), gfx.mask, 1, sheet.name + ' 그림자'), mk(paintMaterial({ vertex: DISC_V, fragment: DISC_F, ...MAX }), gfx.mask, 0, sheet.name + ' 원반')];
  }
  // 한 사람. cell의 소수점 아래(0~.9)는 다리를 모은 정도, gy는 발밑 땅의 높이, tint와 glow는 [r, g, b](0~1), sel은 [우리 쪽 표시, 적 표시], foot은 발밑 그늘의 반지름(m)
  put(x, y, z, cell, sx, sy, lean, gy, tint, tk, glow, gk, bright, fade, flash, team, mine, foe, contact, foot) {
    const i = this.n; if (i >= this.cap) return -1; this.n++; const F = this.F, B = this.B, a = i * 8, b = i * 16; F[a] = x; F[a + 1] = y; F[a + 2] = z; F[a + 3] = cell; F[a + 4] = sx; F[a + 5] = sy; F[a + 6] = lean; F[a + 7] = gy;
    if (tk > 0) { B[b] = c8(tint[0]); B[b + 1] = c8(tint[1]); B[b + 2] = c8(tint[2]); B[b + 3] = c8(tk); } else B[b + 3] = 0; if (gk > 0) { B[b + 4] = c8(glow[0]); B[b + 5] = c8(glow[1]); B[b + 6] = c8(glow[2]); B[b + 7] = c8(gk); } else B[b + 7] = 0;
    B[b + 8] = c8(bright); B[b + 9] = c8(fade); B[b + 10] = c8(flash); B[b + 11] = team ? 255 : 0; B[b + 12] = c8(mine); B[b + 13] = c8(foe); B[b + 14] = c8(contact * fade); B[b + 15] = c8(foot / 4); return i;
  }
  flush() {
    const n = this.n, on = n > 0; this.geo.instanceCount = n; for (const m of this.mesh) m.visible = on; if (!on) return;
    for (const [b, w] of [[this.fb, 8], [this.bb, 16]]) { b.clearUpdateRanges(); b.addUpdateRange(0, n * w); b.needsUpdate = true; }
  }
  dispose() { for (const m of this.mesh) { m.removeFromParent(); m.material.dispose(); } this.geo.dispose(); }
}
