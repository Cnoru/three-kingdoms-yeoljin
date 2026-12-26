// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 살아 있는 것들: 낮게 나는 새 떼, 떨어지는 잎(봄에는 꽃잎), 숲에 비껴드는 햇살, 여름의 잠자리, 겨울의 눈송이. 모두 셰이더 안에서 움직인다(CPU는 하는 일이 없다).
import * as THREE from 'three';
import { paintMaterial } from '../paint.js';
import { WIND } from './cards.js';
import { rng, lin, once } from './util.js';
import { W, EZ, HALF, X1, zx } from './land.js';

export const LIFE = { uShaft: { value: 1 }, uBaseY: { value: 0 } };       // 햇살의 세기, 카메라가 보는 곳의 땅 높이
const inst = (base, idx, attrs, n) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(base), 3)); g.setIndex(idx); for (const k in attrs) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(attrs[k][0]), attrs[k][1])); g.instanceCount = n; return g; };
const show = (g, m, order) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; return o; };

export class Life {
  constructor(bf) { this.bf = bf; this.L = bf.land; this.R = rng(bf.seed + 303); this.group = new THREE.Group(); this.group.name = 'life'; this.S = bf.S; this.birds(); this.leaves(); this.shafts(); const s = this.S.name; if (s === 'summer') this.flies(); if (s === 'winter') this.motes(1100, 260); }
  add(o, zone = null) { (zone === null ? this.group : this.bf.zones[zone + 1]).add(o); (this.all ||= []).push(o); }
  // 새 떼: 화면 위쪽 띠, 나무와 안개 사이를 가로지른다
  birds() {
    const { R, L } = this, A = [], B = [], SP = X1 * 2 / 36, top = Array.from({ length: 37 }, (_, i) => { const x = -X1 + i * SP; let h = -9; for (const z of [-30, -42, -54, -66]) for (const d of [-17, 0, 17]) h = Math.max(h, L.landAt(x + d, z)); return Math.max(h, L.level(Math.max(-HALF + 1, Math.min(HALF - 1, x)))) + (L.dir ? L.cityAt(x) * 9 : 0); });      // 날아가는 길의 땅 높이
    for (let f = 0; f < 9; f++) { const x0 = -X1 + 20 + f * X1 * .22 + R() * 90, y = 6 + R() * 4, z = -30 - R() * 34, dir = R() < .5 ? 1 : -1, n = 4 + R.i(5), white = R() < .4 ? 1 : 0, v = dir * (3.4 + R() * 1.4); for (let i = 0; i < n; i++) { const k = i ? (i % 2 ? 1 : -1) * Math.ceil(i / 2) : 0; A.push(x0 - dir * Math.abs(k) * (1.5 + R() * .4), y + R.s() * .5 + Math.abs(k) * .12, z + k * 1.5 + R.s() * .5, v); B.push(R() * 6.28, .85 + R() * .3, white, 0); } }
    // 몸(가운데), 날개 안쪽과 바깥쪽. position: 옆으로(날개), 앞뒤, 날개 번호
    const P = [0, .34, 0, .10, 0, 0, -.10, 0, 0, 0, -.46, 0, .5, .10, 1, .42, -.12, 1, 1.05, -.16, 2, -.5, .10, 1, -.42, -.12, 1, -1.05, -.16, 2], I = [0, 2, 1, 2, 3, 1, 0, 4, 5, 0, 5, 3, 4, 6, 5, 0, 8, 7, 0, 3, 8, 7, 8, 9];
    const m = once('새', () => paintMaterial({ side: THREE.DoubleSide, uniforms: { uTop: { value: top } }, vertex: `attribute vec4 iA, iB; varying vec3 vW; varying float vK, vF; uniform float uTop[37]; float land(float x){ float f=clamp((x+${X1}.)/${SP.toFixed(3)},0.,35.99); int i=int(f); f=fract(f); return mix(uTop[i],uTop[i+1],f*f*(3.-2.*f)); } void main(){ float t=uAir, f=sin(t*(4.6+iB.y)+iB.x), glide=smoothstep(-.35,.25,sin(t*.33+iB.x*.7)); f*=glide; float side=sign(position.x), a=position.z<.5?0.:position.z<1.5?.5:1.; vec3 p; float d=sign(iA.w); float lift=a>.75?f*.62+.10-.22*cos(t*(4.6+iB.y)+iB.x)*glide:a>.25?f*.27+.10:0.; { vec2 b=vec2(position.y,position.x*(1.-abs(f)*.12*a)); float yw=.95+.25*sin(iB.x*3.); p=vec3((b.x*cos(yw)+b.y*sin(yw))*d,lift,-b.x*sin(yw)+b.y*cos(yw))*iB.y; } float x=iA.x+iA.w*t; x=mod(x+${X1}.,${X1 * 2}.)-${X1}.; vec4 w=vec4(x+p.x,iA.y+land(x)+p.y+sin(t*.42+iB.x)*.35,iA.z+p.z+sin(t*.13+iA.x)*2.,1.); vW=w.xyz; vK=iB.z; vF=a; gl_Position=projectionMatrix*viewMatrix*w; }`, fragment: `varying vec3 vW; varying float vK, vF; void main(){ vec3 c=mix(vec3(.085,.080,.080),mix(vec3(.78,.75,.68),vec3(.10,.09,.09),smoothstep(.62,.80,vF)),vK); gl_FragColor=vec4(fogged(c*(uAmbTop+uSunCol*.7),vW,0.,1.),1.); }` }));
    m.uniforms.uTop.value = top; this.add(show(inst(P, I, { iA: [A, 4], iB: [B, 4] }, A.length / 4), m, 4));
  }
  // 떨어지는 잎: 숲에는 많이, 나무가 선 들판에는 조금
  leaves() {
    const s = this.S.name, petal = s === 'spring'; if (s === 'winter') return;
    const { R, L } = this, col = (petal ? ['#ffc9da', '#ffe9ec', '#f6a9c0', '#ffd9e0'] : s === 'summer' ? ['#8fb85a', '#5f8a3c', '#c9cf6a'] : ['#e88a2c', '#c0392b', '#e9bd45', '#d3601f', '#f0a83a']).map(lin); L.zones.forEach((z, i) => { const n = Math.round((petal ? (z.terrain === 'forest' ? 330 : 190) : s === 'summer' ? (z.terrain === 'forest' ? 90 : 0) : z.terrain === 'forest' ? 520 : z.terrain === 'plain' || z.terrain === 'hill' ? 110 : 0) * W / 200); if (!n) return; const cx = zx(i), A = [], B = []; for (let k = 0; k < n; k++) { const x = cx + R.s() * W * .52, zz = -62 + R() * 112, c = R.pick(col); A.push(x, L.landAt(x, Math.min(EZ, Math.max(-EZ, zz))), zz, R()); B.push(...c, petal ? .07 + R() * .04 : .095 + R() * .065); }
      const m = once('잎' + petal, () => paintMaterial({ side: THREE.DoubleSide, defines: petal ? { PETAL: 1 } : {}, uniforms: { ...WIND }, vertex: `attribute vec4 iA, iB; varying vec2 vQ; varying vec3 vW, vC, vN; varying float vR; uniform vec3 uWind; void main(){ vR=fract(iA.w*91.7); float s=iA.w*61.7, v=.75+fract(s)*.55, H=11.5; float y=H-mod(uAir*v+iA.w*H*7.,H); float k=smoothstep(0.,.25,y)*smoothstep(H,H-1.5,y); vec3 c=vec3(iA.x+(H-y)*.42*uWind.x*1.2+sin(uAir*1.3+s)*.7,iA.y+y+.04,iA.z+cos(uAir*1.05+s*1.7)*.55); float a=uAir*(1.6+fract(s*3.1)*1.8)+s, b=sin(uAir*1.9+s)*.9; vec2 q=position.xy*iB.w*k; vec3 u=vec3(cos(a),sin(b)*.5,sin(a)), w2=vec3(-sin(a)*sin(b),cos(b),cos(a)*sin(b)); vec4 w=vec4(c+u*q.x*.62+w2*q.y,1.); vN=normalize(cross(u,w2)); vQ=position.xy; vW=w.xyz; vC=iB.rgb; gl_Position=projectionMatrix*viewMatrix*w; }`, fragment: `varying vec2 vQ; varying vec3 vW, vC, vN; varying float vR; void main(){ float d=abs(vQ.x)-(1.-vQ.y*vQ.y)*.95;
        #ifndef PETAL
        // 잎의 모양 셋: 갸름한 잎, 가장자리가 들쭉날쭉한 잎, 다섯 갈래 단풍잎
        if(vR>.62){ float r=length(vQ-vec2(0.,-.08)), th=atan(vQ.x,vQ.y+.08); d=r-(.40+.56*pow(abs(cos(th*2.5)),.8)*mix(1.,.62,smoothstep(1.6,3.1,abs(th)))); d=min(d,max(abs(vQ.x)-.05,abs(vQ.y+.62)-.36)); } else if(vR>.34) d+=.10*abs(sin(vQ.y*13.))*smoothstep(1.,.2,abs(vQ.y));
        #endif
        if(d>0.) discard;
        #ifdef PETAL
        vec3 al=vC*mix(.80,1.06,smoothstep(.9,-.5,vQ.y))*(1.-smoothstep(-.22,-.04,d)*.38);
        #else
        float ax=abs(vQ.x), u=vQ.y*.5+.5; vec3 al=mix(vC,vC*(fract(vR*7.3)>.5?vec3(1.22,1.10,.62):vec3(.78,.50,.44)),smoothstep(.20,.95,u+ax*.3));      // 끝으로 갈수록 다른 빛깔
        al*=mix(1.14,.80,smoothstep(-.05,.05,vQ.x*(fract(vR*3.7)>.5?1.:-1.)));      // 가운데가 접혀 한쪽은 밝고 한쪽은 그늘
        al*=1.-.42*(1.-smoothstep(.03,.10,ax))-.18*(1.-smoothstep(.06,.16,abs(fract((vQ.y+ax*.9)*2.4)-.5)))*step(.10,ax); al=mix(al,al*vec3(.52,.36,.30),smoothstep(-.20,-.03,d)*.6);
        #endif
        vec3 N=normalize(vN); if(N.y<0.) N=-N; gl_FragColor=vec4(fogged(lit(al,.5+.5*N.y,.45+.55*abs(dot(N,uSunDir))),vW,0.,1.),1.); }` }));
      const o = show(inst([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], [0, 1, 2, 0, 2, 3], { iA: [A, 4], iB: [B, 4] }, n), m, 4); o.frustumCulled = true; o.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, L.level(cx) + 5, -6), W * .62); this.add(o, i); });
  }
  // 눈송이. 카메라가 보는 곳 둘레의 상자 안을 끝없이 돈다. far 보는 곳 둘레, near 카메라와 보는 곳 사이
  motes(far, near) {
    const { R } = this, A = [], B = []; for (let i = 0; i < far + near; i++) { A.push(R(), R(), R(), R()); B.push(i < far ? 0 : 1, R() * 6.28); }
    const m = once('눈송이', () => paintMaterial({ transparent: true, depthWrite: false, uniforms: { ...WIND, uBaseY: LIFE.uBaseY }, vertex: `attribute vec4 iA; attribute vec2 iB; varying vec2 vQ; varying float vA; uniform vec3 uWind; uniform float uBaseY;
      void main(){ bool nr=iB.x>.5; vec3 f=-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]); float d=(cameraPosition.y-uBaseY-1.5)/max(.10,-f.y); vec3 c=cameraPosition+f*d*(nr?.52:1.), S=nr?vec3(34.,16.,30.):vec3(94.,24.,74.); float gr=max(1.,d/70.); S*=vec3(gr,sqrt(gr),gr); if(!nr){ c.z-=9.*gr; c.y=uBaseY+S.y*.5-1.; }
      vec3 p=iA.xyz*S+vec3(uAir*(.45+.30*uWind.x)+sin(uAir*.75+iB.y)*.65,-uAir*(1.05+iA.w*.75),cos(uAir*.6+iB.y*1.7)*.5); float r=(nr?.017+.020*iA.w:.034+.042*iA.w*iA.w)*mix(1.,gr,.7); p=mod(p-c+S*.5,S)-S*.5+c; vec4 v=viewMatrix*vec4(p,1.); float D=-v.z, top=(p.y-c.y)/S.y+.5; vA=smoothstep(5.,11.,D)*smoothstep(0.,.05,top)*smoothstep(1.,.9,top)*(nr?.72:.95); v.xy+=position.xy*max(r,D*.0011); vQ=position.xy; gl_Position=projectionMatrix*v; }`, fragment: `varying vec2 vQ; varying float vA; void main(){ float r=length(vQ); if(r>1.) discard; vec3 c=mix(uAmbTop*1.1,vec3(.95,.97,1.),smoothstep(.98,.45,r))*(.55+.6*uAmbTop+uSunCol*.25); float a=smoothstep(1.,.62,r); gl_FragColor=vec4(c,a*vA); }` }));
    this.add(show(inst([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], [0, 1, 2, 0, 2, 3], { iA: [A, 4], iB: [B, 2] }, far + near), m, 13));
  }
  // 잠자리: 물가와 풀밭 가장자리에서 멈췄다가 휙 난다. 싸움터 가운데로는 들어오지 않는다
  flies() {
    const { R, L } = this, A = [], B = [], col = ['#b8442c', '#b8442c', '#3f6f86', '#8a7a34'].map(lin); L.zones.forEach((z, i) => { const cx = zx(i), r = L.riverAt(cx), n = r ? 40 : z.terrain === 'street' || z.terrain === 'hall' ? 8 : 26; for (let k = 0; k < n; k++) { const zz = R() < .6 ? -EZ + 6 - R() * 18 : EZ - 6 + R() * 10, x = r ? r.x + (R() < .5 ? -1 : 1) * (r.half + R.s() * 4) : cx + R.s() * W * .46; const w = L.waterAt(x, zz), y = Math.max(L.landAt(x, zz), w === null || w === -Infinity ? -99 : w) + 1.1 + R() * 1.3; A.push(x, y, zz, R()); B.push(...R.pick(col), .42 + R() * .12); } });
    // 몸 한 줄과 날개 네 장. position: x 앞뒤, y 날개면 1, z 옆
    const P = [], I = [], quad = (a, b, c, d) => { const o = P.length / 3; P.push(...a, ...b, ...c, ...d); I.push(o, o + 1, o + 2, o, o + 2, o + 3); }; quad([-.62, 0, -.028], [.42, 0, -.055], [.42, 0, .055], [-.62, 0, .028]); for (const s of [-1, 1]) for (const [x, k, l] of [[.22, .16, .66], [.04, -.12, .60]]) quad([x, 1, s * .04], [x + k * .5 + .10, 1, s * l], [x + k * .5 - .08, 1, s * l], [x - .10, 1, s * .04]);
    const m = once('잠자리', () => paintMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: { ...WIND }, vertex: `attribute vec4 iA, iB; varying vec3 vC, vW; varying float vK; float hh(float n){ return fract(sin(n*127.1)*43758.5453); } vec3 at(float i,float s){ return (vec3(hh(i+s*91.),hh(i*1.7+s*37.),hh(i*2.3+s*53.))-.5)*vec3(10.,1.3,5.); }
      void main(){ float s=iA.w, t=uAir/(2.4+s*2.4)+s*17., i=floor(t), f=fract(t); vec3 o=at(i-1.,s), a=at(i,s), b=at(i+1.,s), p=mix(a,b,smoothstep(.62,.95,f))+vec3(sin(uAir*2.1+s*40.),sin(uAir*2.7+s*20.),cos(uAir*1.7+s*30.))*.07; vec2 d=normalize(mix(normalize(a.xz-o.xz+1e-3),normalize(b.xz-a.xz+1e-3),smoothstep(.46,.60,f))+1e-3); float wy=position.y*abs(position.z)*(.12+.42*sin(uAir*47.+s*60.)); vec4 w=vec4(iA.xyz+p+(vec3(d.x,0.,d.y)*position.x+vec3(-d.y,0.,d.x)*position.z+vec3(0.,wy,0.))*iB.w,1.); vK=position.y; vC=iB.rgb; vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`, fragment: `varying vec3 vC, vW; varying float vK; void main(){ vec3 c=vK>.5?vec3(.80,.80,.72):vC*.95; gl_FragColor=vec4(fogged(c*(uAmbTop+uSunCol*.8),vW,0.,1.),vK>.5?.42:1.); }` }));
    this.add(show(inst(P, I, { iA: [A, 4], iB: [B, 4] }, A.length / 4), m, 5));
  }
  // 나뭇잎 사이로 비껴드는 햇살
  shafts() {
    const { R, L } = this; L.zones.forEach((z, i) => { if (z.terrain !== 'forest') return; const cx = zx(i), A = [], B = []; const n = Math.round(24 * W / 200); for (let k = 0; k < n; k++) { const x = cx - W * .46 + k * W * .92 / (n - 1) + R.s() * 4, zz = k % 3 ? -EZ - 13 + R() * 13 : -EZ * .8 + R() * EZ * .9; A.push(x, L.landAt(x, zz), zz, 3.6 + R() * 4.4); B.push(R(), .5 + R() * .5, 0, 0); }
      const m = once('햇살', () => paintMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uShaft: LIFE.uShaft }, vertex: `attribute vec4 iA, iB; varying vec2 vQ; varying vec2 vB; varying vec3 vW; void main(){ vec3 d=uSunDir/max(uSunDir.y,.35); vec3 c=iA.xyz+d*position.y*17.; vec3 v=normalize(cameraPosition-c), s=normalize(cross(d,v)); vec4 w=vec4(c+s*position.x*iA.w*(.75+.5*position.y),1.); vQ=position.xy; vB=iB.xy; vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`, fragment: `varying vec2 vQ; varying vec2 vB; varying vec3 vW; uniform float uShaft; void main(){ float x=abs(vQ.x)*2.; float st=texture(uNoise,vec2(vQ.x*.42+vB.x*7.,vB.x*3.+uAir*.006)).r, br=texture(uNoise,vec2(vQ.x*.13+vB.x*5.-uAir*.004,vQ.y*.10+vB.x)).r; float e=1.-smoothstep(0.,1.,x), a=e*e*(.55+.9*smoothstep(.30,.66,st))*(.40+.9*br)*smoothstep(.02,.55,vQ.y)*smoothstep(1.,.50,vQ.y); gl_FragColor=vec4(uSunCol*vec3(1.,.95,.80),a*vB.y*.17*uShaft); }` }));
      const o = show(inst([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], [0, 1, 2, 0, 2, 3], { iA: [A, 4], iB: [B, 4] }, n), m, 12); o.frustumCulled = true; o.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, L.level(cx) + 6, -12), W * .6); this.add(o, i); });
  }
}
