// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 먼 산과 하늘. 카메라를 낮출 때만 보인다(성문이 부서질 때, 이긴 뒤, 다리를 비출 때). 맨 뒤에 마지막으로 그린다.
// assets/field/bd-<day|dawn|dusk|storm|snow>.webp(2560x1100)가 있으면 그 그림을 쓰고, 없으면 잡음으로 산줄기를 겹쳐 그린다
import * as THREE from 'three';
import { paintMaterial } from '../paint.js';
import { loadTex, once } from './util.js';
import { Z0 } from './land.js';
import { ASSETS } from '../../root.js';

const TOP = { day: '#7fa6c0', dawn: '#a9b0bd', dusk: '#6f6488', storm: '#5f6c74', snow: '#a9b9c9' }, HILL = { day: '#4f7480', dawn: '#7c7486', dusk: '#5b4668', storm: '#4a585e', snow: '#8497aa' }, pics = {};
const picture = k => pics[k] ||= fetch(`${ASSETS}field/bd-${k}.webp`, { method: 'HEAD' }).then(r => r.ok ? loadTex(`${ASSETS}field/bd-${k}.webp`, { srgb: true, aniso: 4 }) : null).then(t => { if (t) { t.wrapS = THREE.MirroredRepeatWrapping; t.userData = { keep: true }; } return t; }).catch(() => null);

export class Far {
  constructor() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const u = { uBd: { value: null }, uHas: { value: 0 }, uTop: { value: new THREE.Color() }, uHill: { value: new THREE.Color() }, uBase: { value: 0 }, uInv: { value: new THREE.Matrix4() } };
    const m = once('먼 산', () => paintMaterial({ uniforms: u, depthWrite: false, vertex: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=vec4(position.xy,.99999,1.); }', fragment: /* glsl */`uniform sampler2D uBd; uniform vec3 uTop,uHill; uniform float uHas,uBase; uniform mat4 uInv; varying vec2 vP;
      float ridge(float a,float f,float o){ return textureLod(uNoise,vec2(a*f+o,o*.37),0.).r*.62+textureLod(uNoise,vec2(a*f*2.9+o*1.7,.21+o),0.).g*.28+textureLod(uNoise,vec2(a*f*9.+o,.63),0.).g*.10; }
      void main(){ vec4 q=uInv*vec4(vP,1.,1.); vec3 d=normalize(q.xyz/q.w-cameraPosition); float e=asin(clamp(d.y,-1.,1.)), a=atan(d.x,-d.z), v=(e-uBase)/.576; vec3 c=uFogCol;
        if(v>0.){ float n=textureLod(uNoise,vec2(a*.4+uAir*.0016,v*.8),1.).r-.5; vec3 p;
          if(uHas>.5) p=texture2D(uBd,vec2(.5+a/1.36136+n*.006*smoothstep(.1,.6,v),1.-min(v,.995))).rgb;
          else { float cl=textureLod(uNoise,vec2(a*.30+uAir*.0012,v*1.5),0.).r*.6+textureLod(uNoise,vec2(a*.9-uAir*.001,v*3.6+.3),0.).g*.4; p=mix(uFogCol*1.02,uTop,smoothstep(.06,.75,v)); p=mix(p,mix(uFogCol,vec3(1.),.35),smoothstep(.50,.66,cl)*smoothstep(.1,.4,v)*.7); float sa=max(0.,dot(normalize(vec3(uSunDir.x,.12,uSunDir.z)),d)); p+=uSunCol*pow(sa,24.)*.14;
            for(int i=0;i<4;i++){ float k=float(i), h=.30-k*.062+(ridge(a,.32+k*.16,k*.23+.11)-.5)*(.42-k*.05); float w=fwidth(v)*1.4; float on=smoothstep(h+w,h-w,v); vec3 hc=mix(uFogCol,uHill,.24+k*.17); hc*=.90+.24*textureLod(uNoise,vec2(a*1.6+k,v*3.),0.).g; hc=mix(hc,uFogCol,smoothstep(h,h-.24,v)*.72); p=mix(p,hc,on); } }
          c=mix(uFogCol,p,smoothstep(0.,.1,v)); c=mix(c,uFogCol,smoothstep(.56,.3,v+n*.3)*smoothstep(.02,.1,v)*.22); }
        gl_FragColor=vec4(moonlit(c,vec3(1.)),1.); }` })); this.u = m.uniforms;
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 8; this.mesh.name = '먼 산';
  }
  // k: season.js의 farOf
  mood(k) { this.k = k; this.u.uTop.value.set(TOP[k] || TOP.day); this.u.uHill.value.set(HILL[k] || HILL.day); this.u.uHas.value = 0; return picture(k).then(t => { if (t && this.k === k) { this.u.uBd.value = t; this.u.uHas.value = 1; } }); }
  update(cam) { this.u.uBase.value = -Math.atan2(cam.position.y, Math.max(60, cam.position.z - Z0 - 6)) - .004; this.u.uInv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); }
}
