// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 천하 지도의 공기: 계절, 눈, 햇빛, 골안개와 먼 안개, 구름 그늘. 땅과 성과 나무와 군대가 모두 같은 값을 나눠 쓴다.
//   import { AIR, AIR_GLSL, STAND_GLSL, worldMaterial, seasonAt } from './air.js';
//   AIR           셰이더 값(객체를 그대로 재질에 넣으면 함께 바뀐다). land.update(dt, camera, 그릴 그림의 높이px, 초점까지의 거리)가 매 프레임 채운다
//   AIR_GLSL      GLSL(꼭짓점과 조각 셰이더 어디에나): latOf snowAt cloudShade mistAt misty lumaOf edgeLife ppuAt
//   STAND_GLSL    GLSL(꼭짓점 셰이더에만): standUp(발밑, 화면 쪽으로 벌린 크기, 앞으로 당길 거리) 세워 둔 그림의 자리
//   worldMaterial({ uniforms, vertex, fragment, ... })   세 가지를 이어 붙인 ShaderMaterial(GLSL3). 조각 셰이더의 출력은 outColor
// 색은 모두 선형(linear) 값으로 내보낸다. 마지막 화면색은 마무리에서 바꾼다. 해는 서쪽(왼쪽)에서 조금 남쪽(앞쪽)으로 비친다: 그늘은 오른쪽 위로 진다
import * as THREE from 'three';
import { GU } from '../paint.js';

const lin = c => { const k = new THREE.Color(c); return new THREE.Vector3(k.r, k.g, k.b); };
export const AIR = {
  uNoise: GU.uNoise, uT: { value: 0 },                                                           // 잡음 그림(R 부드러움, G 조금 잔 것, B 능선처럼 뾰족함, A 흰 잡음), 흐른 초
  uSeason: { value: new THREE.Vector4(0, 0, 0, 1) }, uSnow: { value: 1 },                        // 봄 여름 가을 겨울의 몫(합 1), 눈이 내려온 정도 0~1
  uSun: { value: new THREE.Vector3(-.8, .66, .34).normalize() }, uSunCol: { value: new THREE.Vector3(1, .9, .7) }, uSkyCol: { value: lin('#b9cbd2') },
  uMistCol: { value: lin('#dfe4e6') }, uMist: { value: new THREE.Vector4(.03, .95, .0017, 130) }, // 골안개 짙기, 높이에 따라 옅어지는 정도, 먼 안개 짙기, 먼 안개가 시작되는 거리
  uPpu: { value: 900 },                                                                          // 거리 1에서 지도 한 단위가 차지하는 화소
  uClouds: { value: null }, uCloudP: { value: new THREE.Vector4(0, 0, 160, 0) },                 // 위에서 본 구름 그림(R)과 그 가운데 x, z, 반폭, 짙기(0이면 그늘 없음). 구름 담당이 채운다
};
// 계절의 몫. day 0~359(0이 1월 1일). 겨울 12~2월, 봄 3~5월, 여름 6~8월, 가을 9~11월이고 경계의 앞뒤 14일 동안 섞인다. snow는 눈이 내려온 정도
const soft = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function seasonAt(day, out = { w: [0, 0, 0, 0], snow: 0 }) {
  const d = ((day % 360) + 360) % 360, K = 14, up = m => soft(m - K, m + K, d), sp = up(60), su = up(150), au = up(240), wi = up(330);
  out.w[0] = sp * (1 - su); out.w[1] = su * (1 - au); out.w[2] = au * (1 - wi); out.w[3] = wi + (1 - sp);
  out.snow = d > 180 ? soft(300, 330, d) * .34 + soft(328, 358, d) * .43 : .77 + .13 * soft(4, 30, d) - .45 * soft(38, 62, d) - .45 * soft(58, 86, d); return out;
}
const MISTS = ['#e9e1c4', '#dde5cd', '#efd6a4', '#dfe4e6'].map(lin), W = { w: [0, 0, 0, 0], snow: 0 };
export function airSeason(day) { const { w, snow } = seasonAt(day, W), m = AIR.uMistCol.value.set(0, 0, 0); AIR.uSeason.value.set(...w); AIR.uSnow.value = Math.max(0, snow); for (let i = 0; i < 4; i++) m.addScaledVector(MISTS[i], w[i]); }
// 매 프레임: 시간, 카메라에 맞는 값. heightPx는 지금 그리는 그림의 세로 화소 수, dist는 카메라에서 보는 자리까지의 거리
export function airFrame(dt, camera, heightPx, dist) {
  AIR.uT.value += dt; const wi = AIR.uSeason.value.w, d = Math.sin(AIR.uT.value / 240 * Math.PI * 2); AIR.uSunCol.value.set(1 + .03 * d - .05 * wi, .9 - .035 * d - .005 * wi, .7 - .07 * d + .1 * wi);
  if (!camera) return; const e = camera.matrixWorld.elements, s = Math.max(.2, e[9]); dist ||= Math.max(4, camera.position.y / s);
  if (heightPx) AIR.uPpu.value = camera.projectionMatrix.elements[5] * heightPx * .5; AIR.uMist.value.set(.03, .95, .17 / dist, dist * 1.3 + 3);
}

export const AIR_GLSL = /* glsl */`
#ifndef AIR_GLSL
#define AIR_GLSL
uniform sampler2D uNoise, uClouds; uniform float uT, uSnow, uPpu; uniform vec3 uSun, uSunCol, uSkyCol, uMistCol; uniform vec4 uMist, uSeason, uCloudP;
float lumaOf(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
float latOf(float z){ return 32.85 - z * .1; }                                       // 북위(도)
// 눈이 덮인 정도 0~1. 겨울이 깊어질수록 남쪽으로 내려온다. h 높이, n 잡음 0~1
float snowAt(float z, float h, float n){ float line = mix(46., 32.6, uSnow); return smoothstep(-1.1, 1.6, latOf(z) + h * 1.1 - line + (n - .5) * 4.6) * smoothstep(0., .12, uSnow); }
// 구름이 땅에 드리운 그늘 0~1
float cloudShade(vec2 p){ vec2 u = (p - uCloudP.xy) / uCloudP.z * .5 + .5; if (uCloudP.w <= 0. || u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) return 0.; return textureLod(uClouds, u, 0.).r * uCloudP.w; }
// 골안개와 먼 안개 0~1. 높은 데는 옅어서 산머리만 떠오른다
float mistAt(vec3 p){
  vec3 v = p - cameraPosition; float d = length(v), b = uMist.y, a0 = max(cameraPosition.y, 0.), a1 = max(p.y, 0.), dy = a0 - a1;
  float thin = abs(dy) < .01 ? exp(-b * a1) : (exp(-b * a1) - exp(-b * a0)) / (b * dy);
  float n = textureLod(uNoise, p.xz * .011 + uT * vec2(.0011, .0004), 0.).r + .6 * textureLod(uNoise, p.xz * .031 - uT * vec2(.0016, 0.), 0.).g - .55;
  float low = max(0., uMist.x * d * thin * (.35 + 1.5 * n)), far = uMist.z * max(0., d - uMist.w) * (.55 + .45 * exp(-.22 * a1));
  return 1. - exp(-low - far * far - far * .35); }
vec3 misty(vec3 c, vec3 p){ return mix(c, uMistCol, mistAt(p)); }
// 놀이 영역 1, 바깥의 구름바다로 갈수록 0
float edgeLife(vec2 p){ vec2 q = abs(p) - vec2(85., 77.); float e = 40. - length(max(q, 0.)) - min(max(q.x, q.y), 0.); if (e > 44.) return 1.;
  float n = textureLod(uNoise, p * .0061, 0.).r + .5 * textureLod(uNoise, p * .021 + .3, 0.).g - .75, m = abs(textureLod(uNoise, p * .0143 + .6, 2.6).r * 2. - 1.) + .5 * abs(textureLod(uNoise, p * .041, 1.6).r * 2. - 1.); return smoothstep(3., 15., e + n * 30. - 6. + (m - .34) * 24.) * smoothstep(0., 7., e); }
#endif
`;
export const STAND_GLSL = /* glsl */`
float ppuAt(vec3 p){ return uPpu / max(1., -(viewMatrix * vec4(p, 1.)).z); }         // 그 자리에서 지도 한 단위가 몇 화소인지
vec4 standUp(vec3 base, vec2 off, float bias){ vec4 v = viewMatrix * vec4(base, 1.); v.xy += off; vec4 c = projectionMatrix * v; v.z = min(v.z + bias, -1.2); vec4 k = projectionMatrix * v; c.z = k.z / k.w * c.w; return c; }
`;
export function worldMaterial({ uniforms = {}, vertex, fragment, ...o }) {
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...AIR, ...uniforms }, vertexShader: AIR_GLSL + STAND_GLSL + vertex, fragmentShader: AIR_GLSL + 'out vec4 outColor;\n' + fragment, ...o });
}
