// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 새 그림체의 공통 바탕: 빛, 구름 그늘, 안개, 그림자판. 땅과 나무와 사람과 효과가 모두 같은 값을 나눠 쓴다.
//   import { GU, PAINT, MARKS, paintMaterial, loadPaint, sky } from './paint.js';
//   GU           모두가 함께 쓰는 셰이더 값(객체를 그대로 재질에 넣으면 함께 바뀐다). gfx.U도 같은 것이다
//   PAINT        GLSL 조각(꼭짓점과 조각 셰이더 어디에나). cloudLit, fogAmt, lit, fireLit(불빛), duskPale, dither8, steps
//   MARKS        GLSL 조각(조각 셰이더). 그림자판을 읽어 그림자, 발밑 그늘, 고른 부대의 금빛 물결 테를 그린다. 땅과 다리와 성 마당에 쓴다
//   paintMaterial({ uniforms, vertex, fragment, ... })   세 가지를 이어 붙인 ShaderMaterial
// 색은 모두 선형(linear) 값이다. 마지막에 gfx.js가 화면색으로 바꾼다. x 오른쪽, y 위, z 보는 사람 쪽. 단위는 m
import * as THREE from 'three';
import { ASSETS } from '../root.js';

const v2 = (x, y) => new THREE.Vector2(x, y), v3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const GU = {
  uTime: { value: 0 }, uAir: { value: 0 }, uRes: { value: v2(1920, 1080) },
  uRight: { value: v3(1, 0, 0) }, uStretch: { value: 1 },                    // 세워 둔 그림이 보는 사람을 향하는 방향과, 내려다볼 때 납작해지는 것을 되돌리는 배율
  uSunDir: { value: v3(-.5, .76, -.46).normalize() }, uSunCol: { value: v3(.98, .84, .62) }, uAmbTop: { value: v3(.38, .44, .52) }, uAmbBot: { value: v3(.33, .32, .27) },
  uShadow: { value: v2(.66, .61) }, uShadowAmt: { value: .68 },              // 높이 1m가 그림자로 뻗는 x, z와 그림자의 짙기
  uCloud: { value: new THREE.Vector4(0, 0, .4, .0052) },                     // 흐른 거리 x, z, 짙기, 크기
  uFog: { value: new THREE.Vector4(100, .0024, 0, 0) }, uFogCol: { value: v3(.72, .66, .5) },   // 시작 거리, 짙기, 낮게 깔린 안개
  uDim: { value: 0 }, uNoise: { value: null }, uMask: { value: null },       // 밤(0~1), 잡음 그림, 그림자판
  uLitP: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, .01)) }, uLitC: { value: [0, 1, 2].map(() => new THREE.Vector3()) },   // 불과 번개의 빛 세 개: 자리와 닿는 거리, 색(glow.js가 채운다). GLSL의 fireLit
  uWade: { value: new THREE.Vector4(0, 0, -99, 0) },                         // 카메라가 보는 곳의 강: 가운데 x, 반 폭, 물 높이, 켜짐(battlefield.js가 채운다)
  uSelCol: { value: new THREE.Color('#ffc65a') }, uSelPulse: { value: .5 }, uHovCol: { value: v3(1.5, .26, .14) },
};
// 때와 날씨마다의 빛. sky('dusk')처럼 부르면 GU가 바뀐다. len 그림자 길이, exp 마지막 밝기. grade는 gfx.js의 마무리 색: con 대비, sat 진하기, low 어두운 쪽과 high 밝은 쪽의 물들임, vig 가장자리, bloom 빛 번짐
const G = (con, sat, low, high, vig, bloom, moon = 0) => ({ con, sat, low, high, vig, bloom, moon });
export const SKY = {
  day:   { sun: [-.5, .76, -.46], col: [.98, .84, .62], top: [.38, .44, .52], bot: [.33, .32, .27], shadow: .68, len: 1, cloud: .4, fog: [1.45, .0024, 0], fogCol: [.70, .66, .52], dim: 0, exp: 1, grade: G(1.07, 1.1, [.95, .99, 1.07], [1.04, 1.01, .95], .30, .42) },
  dawn:  { sun: [-.72, .46, -.5], col: [1.42, 1, .6], top: [.44, .43, .52], bot: [.42, .33, .3], shadow: .72, len: 1.15, cloud: .34, fog: [1.35, .0032, .18], fogCol: [.86, .64, .46], dim: 0, exp: 1, grade: G(1.06, 1.06, [.95, .96, 1.08], [1.06, 1, .92], .34, .55) },
  late:  { sun: [-.64, .56, -.5], col: [1.2, .88, .56], top: [.39, .41, .52], bot: [.34, .29, .28], shadow: .72, len: 1.1, cloud: .35, fog: [1.42, .0026, 0], fogCol: [.78, .60, .42], dim: 0, exp: 1, grade: G(1.07, 1.07, [.95, .97, 1.08], [1.05, 1, .93], .33, .48) },
  dusk:  { sun: [.68, .42, -.54], col: [1.46, .84, .46], top: [.38, .345, .5], bot: [.36, .25, .3], shadow: .76, len: 1.2, cloud: .34, fog: [1.4, .003, .08], fogCol: [.80, .48, .34], dim: 0, exp: 1.02, grade: G(1.09, 1, [.96, .93, 1.15], [1.07, .985, .89], .40, .62) },
  overcast: { sun: [-.45, .8, -.45], col: [.60, .565, .49], top: [.47, .50, .54], bot: [.35, .35, .33], shadow: .46, len: .95, cloud: .24, fog: [1.35, .0032, .1], fogCol: [.62, .62, .58], dim: 0, exp: 1.03, grade: G(1.07, 1.05, [.95, .99, 1.06], [1.02, 1.01, .97], .32, .40) },
  storm: { sun: [-.4, .8, -.45], col: [.44, .46, .48], top: [.42, .46, .52], bot: [.3, .31, .31], shadow: .4, len: .9, cloud: .5, fog: [1.2, .0046, .25], fogCol: [.42, .46, .48], dim: .12, exp: 1.04, grade: G(1.08, .96, [.93, .98, 1.1], [1, 1.01, .99], .40, .50) },
  snow:  { sun: [-.5, .7, -.5], col: [.9, .88, .86], top: [.46, .52, .62], bot: [.42, .45, .5], shadow: .55, len: 1.1, cloud: .3, fog: [1.3, .0034, .12], fogCol: [.80, .83, .88], dim: 0, exp: .98, grade: G(1.06, 1.05, [.94, .98, 1.08], [1.02, 1.01, .97], .28, .42) },
  night: { sun: [.46, .74, -.5], col: [.2, .3, .46], top: [.095, .14, .25], bot: [.08, .095, .155], shadow: .6, len: 1, cloud: .3, fog: [1.3, .003, .15], fogCol: [.06, .09, .15], dim: .84, exp: 1.18, grade: G(1.1, 1.04, [.86, .98, 1.18], [1.05, 1, .94], .46, .90, .62) },
};
export let fogStart = 1.45, exposure = 1, grade = SKY.day.grade;
export function sky(name) {
  const m = typeof name === 'string' ? SKY[name] || SKY.day : name; GU.uSunDir.value.set(...m.sun).normalize(); GU.uSunCol.value.set(...m.col); GU.uAmbTop.value.set(...m.top); GU.uAmbBot.value.set(...m.bot); GU.uShadowAmt.value = m.shadow; GU.uCloud.value.z = m.cloud;
  const d = GU.uSunDir.value, y = Math.max(.3, d.y); GU.uShadow.value.set(-d.x / y * m.len, -d.z / y * m.len); fogStart = m.fog[0]; GU.uFog.value.y = m.fog[1]; GU.uFog.value.z = m.fog[2]; GU.uFogCol.value.set(...m.fogCol); GU.uDim.value = m.dim; exposure = m.exp; grade = m.grade || SKY.day.grade; return m;
}
// 매 프레임 한 번(gfx.js가 부른다): 카메라에 맞는 값과 구름의 흐름
export function frame(camera, dist, time, dt) {
  const e = camera.matrixWorld.elements, rl = Math.hypot(e[0], e[2]) || 1, p = Math.asin(Math.min(.95, Math.max(0, e[9])));
  GU.uTime.value = time; GU.uRight.value.set(e[0] / rl, 0, e[2] / rl); GU.uStretch.value = 1 + (1 / Math.cos(p) - 1) * .86; GU.uFog.value.x = fogStart * Math.max(48, dist); GU.uCloud.value.x += dt * .0042; GU.uCloud.value.y += dt * .0015; GU.uSelPulse.value = .5 + .5 * Math.sin(time * 3.2);
}

export const PAINT = /* glsl */`
#ifndef PAINT_GLSL
#define PAINT_GLSL
uniform sampler2D uNoise; uniform float uTime, uAir, uDim;      // uAir: 풍경의 시계(강물, 바람, 낙엽). 느린 시간에는 함께 느려진다. battlefield.js의 update가 나아가게 한다
 uniform vec2 uRes, uShadow; uniform vec3 uSunDir, uSunCol, uAmbTop, uAmbBot, uFogCol; uniform vec4 uCloud, uFog, uWade, uLitP[3]; uniform vec3 uLitC[3];
// 불과 번개가 둘레를 비추는 빛. 색에 곱해서 더한다: c += 바탕색 * fireLit(w)
vec3 fireLit(vec3 w){ vec3 s=vec3(0.); for(int i=0;i<3;i++){ float a=max(0.,1.-length((w-uLitP[i].xyz)*vec3(1.,.6,1.))/uLitP[i].w); s+=uLitC[i]*a*a; } return s; }
// 해가 낮고 붉을 때 잿빛 돌과 눈이 분홍이나 보라로 물드는 것을 되돌린다. k는 최소한 이만큼
vec3 duskPale(vec3 c,float k){ float low=clamp((uSunCol.r-uSunCol.b-.5)*2.2,0.,1.), m=max(max(c.r,c.g),.01); return c*mix(vec3(1.),vec3(1.05,1.1,.74),low*max(k,1.-clamp((m-c.b)/m*1.7,0.,1.))); }
float cloudLit(vec2 p){ float n=textureLod(uNoise,p*uCloud.w+uCloud.xy,1.).r*.68+textureLod(uNoise,p*uCloud.w*2.7+uCloud.xy*1.6,0.).g*.32; return 1.-uCloud.z*smoothstep(.47,.62,n); }
float fogAmt(vec3 w,float above){ float a=1.-exp(-max(0.,distance(w,cameraPosition)-uFog.x)*uFog.y);
  if(uFog.z>0.){ float m=textureLod(uNoise,w.xz*.0061+uTime*vec2(.0042,.0011),1.5).r+.5*textureLod(uNoise,w.xz*.015-uTime*vec2(.0051,-.002),1.5).g; a=a+uFog.z*smoothstep(.3,1.3,m)*exp(-max(0.,w.y-1.5)*.16-above*.5); }
  return clamp(a,0.,.94); }
vec3 moonlit(vec3 c,vec3 light){ if(uDim<.01) return c*light; float warm=smoothstep(-.05,.32,(c.r-c.g)/max(max(c.r,c.g),.01)); return mix(c,dot(c,vec3(.22,.6,.18))*vec3(.82,1.,1.02),uDim*mix(.2,.52,warm))*(1.-vec3(.5,.34,.3)*uDim*warm)*light; }
// up 0 옆이나 아래를 보는 면, 1 하늘을 보는 면. sun 햇빛을 받는 양(0~1, 그림자와 구름 그늘까지 곱한 값)
vec3 lit(vec3 c,float up,float sun){ return moonlit(c,mix(uAmbBot,uAmbTop,up)+uSunCol*sun); }
vec3 fogged(vec3 c,vec3 w,float above,float k){ return mix(c,uFogCol,fogAmt(w,above)*k); }
float dither8(vec2 p){ return fract(52.9829189*fract(dot(floor(p),vec2(.06711056,.00583715)))); }
float steps(float x,float n,float soft){ float s=x*n,f=floor(s); return (f+smoothstep(.5-soft*.5,.5+soft*.5,s-f))/n; }
#endif
`;
export const MARKS = /* glsl */`
uniform sampler2D uMask; uniform vec3 uSelCol,uHovCol; uniform float uSelPulse,uShadowAmt;
vec4 maskAt(){ return texture2D(uMask,gl_FragCoord.xy/uRes); }
float maskSun(vec4 mk){ return (1.-mk.r*uShadowAmt)*(1.-.28*mk.g); }   // 햇빛에 곱한다. 발밑은 몸이 볕을 가려 그림자 바깥도 조금 어둡다
float maskAmb(vec4 mk){ return 1.-.55*mk.g; }                          // 하늘빛에 곱한다
vec3 maskMarks(vec3 c,vec4 mk){                                 // 빛을 다 계산한 다음에: 고른 부대의 금빛 물결 테
  float hv=smoothstep(.19,.25,mk.a)-smoothstep(.32,.42,mk.a), sb=smoothstep(.19,.25,mk.b)-smoothstep(.32,.42,mk.b);
  c=mix(c,uHovCol,clamp(hv*.75+smoothstep(.2,.6,mk.a)*.08,0.,1.)); c=mix(c,uSelCol,clamp(sb*.92+smoothstep(.2,.7,mk.b)*.1,0.,1.));
  return c+uSelCol*sb*(.35+.3*uSelPulse)+uHovCol*hv*.16; }
`;
export function paintMaterial({ uniforms = {}, vertex, fragment, marks = false, defines, ...o }) {
  return new THREE.ShaderMaterial({ uniforms: { ...GU, ...uniforms }, ...(defines ? { defines } : {}), vertexShader: PAINT + vertex, fragmentShader: PAINT + (marks ? MARKS : '') + fragment, ...o });
}
// 잡음 그림을 읽는다. 다른 재질을 만들기 전에 한 번 기다린다(main.js의 불러오기 단계)
let wait; export const loadPaint = () => wait ||= fetch(ASSETS + 'tex/noise.bin').then(r => { if (!r.ok) throw new Error('noise.bin'); return r.arrayBuffer(); }).catch(() => { console.warn('그림을 못 읽었어요: noise.bin'); return new Uint8Array(256 * 256 * 4).fill(128).buffer; }).then(b => {
  const t = new THREE.DataTexture(new Uint8Array(b), 256, 256, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; GU.uNoise.value = t; return t; });
