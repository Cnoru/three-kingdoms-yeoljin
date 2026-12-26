// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 땅을 칠하는 셰이더. land.js만 쓴다.
//   차례: 들판 → 논밭 → 메마른 땅 → 산(발치 황토, 허리 석록, 머리 석청) → 숲 → 바위와 눈 → 성 마당 → 햇빛 → 붓결과 능선의 먹 → 세력의 물감과 경계 → 길 → 물과 다리 → 안개, 지도 밖의 구름바다
//   길은 빛과 물감 위에 긋는다. 산그늘에서도 눈 위에서도 멀리서도 한 줄로 이어져 보여야 어디로 가는 길인지 안다
import * as THREE from 'three';
import { worldMaterial } from './air.js';
import { DOM } from './roads.js';
import { ROAD_REACH, FIELD_SPAN, EDGE_REACH, RW, RH } from './landprep.js';
import { UI } from './layer.js';

export const CHUNK = 16, TURNS = 4, FAC = 32;
// 계절마다의 물감: 봄, 여름, 가을, 겨울
const PAL = {
  uPlain: ['#b2bb6c', '#8fa557', '#d8b070', '#cfb890'], uSouth: ['#96bc62', '#65964a', '#cba45c', '#b3a87b'], uFarm: ['#a3bf60', '#78a248', '#e0af60', '#c6ae80'], uCrop: ['#c5c55c', '#558d52', '#c98f45', '#a58f6e'],
  uFoot: ['#a1ab5b', '#7e9a4c', '#bd9b62', '#b9a684'], uMid: ['#5fa277', '#418760', '#6a866c', '#84978c'], uTop: ['#32818c', '#246d78', '#3d6f7f', '#587c8e'], uWood: ['#74a04a', '#35703a', '#7c7838', '#667059'],
};
const lin = h => { const c = new THREE.Color(h); return new THREE.Vector3(c.r, c.g, c.b); }, PL = Object.fromEntries(Object.entries(PAL).map(([k, v]) => [k, v.map(lin)]));
export const paints = () => Object.fromEntries(Object.keys(PAL).map(k => [k, { value: new THREE.Vector3() }]));
export function mixPaints(u, s) { const w = [s.x, s.y, s.z, s.w]; for (const k in PL) { const v = u[k].value.set(0, 0, 0); for (let i = 0; i < 4; i++) v.addScaledVector(PL[k][i], w[i]); } }

// 지도 밖을 덮은 구름바다: 왼쪽 위에서 빛을 받는 솜구름이 겹겹이 놓인다
const SEA_GLSL = /* glsl */`
float bump(vec2 q, float l){ return min(1., abs(textureLod(uNoise, q, l).r * 2. - 1.) * 2.); }
float puffAt(vec2 p){ vec2 d = uT * vec2(.0008, .0003); float a = textureLod(uNoise, p * .0036 + d, 3.6).r, b = bump(p * .0082 - d * 1.5 + a * .22, 3.8), c = bump(p * .0193 + d + b * .05, 3.4); return a * .55 + b * .46 + c * .22 + bump(p * .046 - d * 2. + c * .03, 2.8) * .10; }
vec3 hazed(vec3 c, float d){ return mix(c, uMistCol, 1. - exp(-max(0., d - uMist.w) * uMist.z * 1.5)); }
vec3 cloudSea(vec2 p){ p.y *= 1.3; float h = puffAt(p), l = clamp(.5 + (h - puffAt(p + vec2(-4.6, 3.2))) * 1.7, 0., 1.), k = smoothstep(.30, .86, h); vec3 lo = mix(uMistCol, vec3(.50, .66, .78), .60) * .74, hi = mix(uMistCol, vec3(1., .985, .95), .55) * 1.07; return mix(lo, hi, smoothstep(0., 1., clamp(k * .62 + l * .52 - .04, 0., 1.))); }
`;
const VERT = /* glsl */`
in vec3 aAt; uniform sampler2D uHW; uniform vec4 uDom; out vec3 vP;                       // aAt 조각의 모서리 x, z와 읽을 밉맵
void main(){ vec2 p = aAt.xy + position.xy * ${CHUNK}., e = min(p - uDom.xy, uDom.xy + uDom.zw - p); float h = textureLod(uHW, (p - uDom.xy) / uDom.zw, aAt.z).r * smoothstep(0., 10., min(e.x, e.y)); vP = vec3(p.x, h, p.y); gl_Position = projectionMatrix * viewMatrix * vec4(p.x, h - position.z * .9, p.y, 1.); }`;

const FRAG = /* glsl */`
precision highp sampler2DArray;
in vec3 vP; uniform vec4 uDom; uniform sampler2D uHW, uShape, uInk, uSoil, uFlow, uWay, uField, uRealm, uRealm0, uFoc0, uFoc1; uniform sampler2DArray uDab;
uniform vec3 uPlain, uSouth, uFarm, uCrop, uFoot, uMid, uTop, uWood, uFac[${FAC}], uWash[${FAC}]; uniform vec4 uTint, uTurn[${TURNS}]; uniform int uTurns, uMe; uniform float uUi, uSolo;
${SEA_GLSL}
float sat(float x){ return clamp(x, 0., 1.); }
vec4 dab(float layer, vec2 q){ return texture(uDab, vec3(q, layer)); }
vec3 warm(vec3 c, float k){ return c * mix(vec3(.80, 1.01, 1.18), vec3(1.20, .99, .80), k); }                 // k .5가 그대로
// 물감이 번진 얼룩: x 밝기와 y 빛깔(0이 가운데), z 얼룩 가장자리에 몰려 앉은 물감 0~1
vec3 blot(vec2 q){ vec2 a = texture(uNoise, q * .155).gr, b = texture(uNoise, q * .47 + .31).rg; float t = a.x * .50 + b.x * .30 + texture(uNoise, q * 1.31 + .67).g * .20, k = t * 7., f = fract(k); return vec3((mix(t, (floor(k) + smoothstep(.30, .70, f)) / 7., .75) - .5) * 2., (a.y + b.y - 1.) * 1.1, 1. - smoothstep(.03, .20, abs(f - .36))); }
// 네 칸의 (주인, 경계까지 거리)를 이어 이 점의 주인과, 그 땅 안쪽으로 잰 거리와, 경계가 강 위면 먼 쪽 물가까지의 거리(wet)를 얻는다
int realmAt(sampler2D t, vec2 uv, out float bd, out float wet){
  vec2 g = uv * vec2(${RW}., ${RH}.) - .5, f = fract(g); ivec2 c = ivec2(floor(g)), m = ivec2(${RW - 1}, ${RH - 1}), z = ivec2(0); vec2 a = texelFetch(t, clamp(c, z, m), 0).rg, b = texelFetch(t, clamp(c + ivec2(1, 0), z, m), 0).rg, d = texelFetch(t, clamp(c + ivec2(0, 1), z, m), 0).rg, e = texelFetch(t, clamp(c + ivec2(1, 1), z, m), 0).rg;
  vec4 o = vec4(a.x, b.x, d.x, e.x), q = vec4((1. - f.x) * (1. - f.y), f.x * (1. - f.y), (1. - f.x) * f.y, f.x * f.y), s = vec4(a.y, b.y, d.y, e.y) * q; float best = -9., who = 0.;
  for (int i = 0; i < 4; i++) { float v = dot(s, sign(.5 - abs(o - o[i]))); if (v > best) { best = v; who = o[i]; } } bd = max(best, 0.) * ${EDGE_REACH}.; q *= step(abs(o - who), vec4(.5)); wet = clamp((dot(q, o - floor(who)) / max(q.x + q.y + q.z + q.w, 1e-4) - .05) * 8., 0., 3.2); return int(who); }
// 부채꼴이 겹겹이 놓인 물결 무늬
float scales(vec2 g, float aa){ float n0 = floor((g.y - .5) / .25) + 1.; for (int i = 0; i < 4; i++) { float n = n0 + float(i), d = length(vec2(fract(g.x + .5 * mod(n, 2.)) - .5, g.y - n * .25)); if (d < .5) { float k = (.5 - d) / .14, r = min(floor(k + .5), 2.); return 1. - smoothstep(.016, .016 + aa, abs(k - r) * .14); } } return 0.; }

// 물 한 점의 색. w 물가까지의 거리(물속이 음수), sea 뭍에서 떨어진 거리의 제곱근
vec3 waterAt(vec2 p, float w, float sea, vec2 flow, float silt, float lat, float near, float mid, float ppu, vec4 n1, vec4 n2){
  float deep = max(0., -w), off = sea * sea, run = length(flow), isSea = smoothstep(.02, .32, sea) * (1. - smoothstep(.1, .9, run)), lake = (1. - smoothstep(.12, .5, run)) * (1. - isSea), fine = smoothstep(7., 17., ppu); flow = lake > .5 ? vec2(.8, .6) : flow / max(run, 1e-3);
  vec3 c = mix(vec3(.120, .345, .360), vec3(.250, .285, .185), silt); c = mix(c, mix(vec3(.260, .520, .500), vec3(.420, .440, .300), silt), (1. - smoothstep(.02, .30, deep)) * .7); c = mix(c, mix(vec3(.170, .400, .375), vec3(.060, .225, .280), smoothstep(.1, 2., deep)), lake);
  vec3 s = mix(mix(vec3(.230, .450, .400), vec3(.095, .290, .310), smoothstep(0., 3.4, off)), vec3(.042, .160, .215), smoothstep(2.6, 21., off)); s = mix(s, mix(s, vec3(.50, .36, .17), .8), silt * .8); c = mix(c, s, isSea);
  // 물살: 강은 물가를 따라 길게, 바다와 호수는 넓은 너울
  float along = dot(p, flow), st = texture(uNoise, vec2(w * .62 + n2.r * .5 + p.x * .011, along * .046 - uT * .021)).g, st2 = texture(uNoise, vec2(w * 1.9 + n2.g * .4 - p.y * .017, along * .12 - uT * .05)).r;
  c *= 1. + ((smoothstep(.40, .72, st) - .42) * .30 + (smoothstep(.46, .70, st2) - .4) * .20 * mid) * (1. - isSea) * (1. - lake) * smoothstep(.02, .16, deep);
  float t = uT * .05, a = fract(t), b = fract(t + .5), k = abs(a * 2. - 1.); vec2 q = p * .041, r1 = texture(uNoise, q + a * .06).rg, r2 = texture(uNoise, q.yx + .37 - b * .06).rg, sw = mix(r1, r2, k) - .5; vec2 q2 = p * .36 + sw * 1.4; vec2 rp = sw * mix(.8, .4, fine) + (mix(texture(uNoise, q2 + a * .3).rg, texture(uNoise, q2.yx * .87 - b * .3).rg, k) - .5) * fine * .9;
  vec3 nn = normalize(vec3(rp.x, 1., rp.y)), v = normalize(cameraPosition - vP); float fr = pow(1. - max(0., dot(nn, v)), 4.); c = mix(c, uMistCol * vec3(.78, .92, .96), fr * mix(.20, .55, max(isSea, lake))); c *= .80 + .34 * dot(nn, uSun);
  float gl = max(0., dot(nn, normalize(v + uSun))); c += uSunCol * (pow(gl, 80.) * 1.1 + pow(gl, 18.) * .16) * (.3 + .7 * near) * (1. - silt * .5);
  // 붓으로 그은 물결: 먼바다의 비늘 물결, 물가로 밀려오는 흰 줄
  vec2 g = vec2(p.x, -p.y * 1.3) * .42 + (n1.rg - .5) * .9 + vec2(uT * .009, 0.); float aa = 1.1 / ppu, dry = smoothstep(.32, .64, texture(uNoise, p * .27).g), some = smoothstep(.45, .62, texture(uNoise, p * .0125 + uT * .0004).r) * smoothstep(1.2, 5., off);
  c = mix(c, c * 1.5 + vec3(.05, .075, .07), scales(g, aa) * (.25 + .75 * dry) * some * .85 * isSea * smoothstep(6., 15., ppu));
  float wob = texture(uNoise, p * mix(.047, .15, fine) + uT * .004).r, shore = max(deep, off * isSea), wv = fract(deep * .92 + uT * .08 + wob * 1.3), foam = smoothstep(.80, .96, wv) * (1. - smoothstep(.2, 1.5, shore)) * smoothstep(.36, .62, wob + .12) * max(isSea, lake * .45);
  foam = max(foam, (1. - smoothstep(0., mix(.035, .16, isSea) + mix(.03, .13, isSea) * wob, deep)) * mix(.16 + .16 * near, .85, isSea)); c = mix(c, vec3(.82, .85, .78), foam * .74 * (1. - .5 * silt));
  c = mix(c, vec3(lumaOf(c)) * vec3(.88, 1.04, 1.14), uSeason.w * .40);
  float cold = uSeason.w * smoothstep(33.6, 38.6, lat + (n2.r - .5) * 1.6) * uSnow, ice = cold * smoothstep(.12, -.1, deep - cold * mix(.66, .0, isSea) - .24 * (texture(uNoise, p * .5).g - .5)), crack = smoothstep(.84, .96, texture(uNoise, p * .5).b); return mix(c, mix(vec3(.70, .79, .83), vec3(.40, .54, .62), crack * .7), ice * .9);
}

void main(){
  vec2 p = vP.xz, uv = (p - uDom.xy) / uDom.zw; float h = vP.y, dist = distance(vP, cameraPosition), ppu = uPpu / dist, near = smoothstep(14., 44., ppu), mid = smoothstep(5., 17., ppu), far = 1. - mid, lat = latOf(p.y), live = edgeLife(p);
  float ease = 1.1 * (1. - smoothstep(4., 9.5, ppu)); vec4 A = texture(uShape, uv, ease), B = texture(uInk, uv, ease * .7), M = texture(uSoil, uv), F = texture(uFlow, uv), n1 = texture(uNoise, p * .0173), n2 = texture(uNoise, p * .071 + .37), n3 = texture(uNoise, p * .37 + .11);
  float w = texture(uHW, uv).g - max(0., 1.35 / ppu - .11); vec2 nn = A.rg * 2. - 1.; vec3 N = vec3(nn.x, sqrt(max(.02, 1. - dot(nn, nn))), nn.y); float ao = A.b, rel = A.a, steep = 1. - N.y;
  float mt = smoothstep(.09, .50, B.a + (n3.r - .5) * .05) * smoothstep(.10, .55, h + rel - .36), wood = M.r, farm = M.g, dry = M.b, wet = M.a;
  // 붓자국: 들판에 눕는 것과 비탈을 타고 내리는 것
  vec2 wp = p + (textureLod(uNoise, p * .0131 + .7, 4.6).rg - .5) * 7.; vec4 g1 = dab(0., wp * .072), g2 = dab(0., wp.yx * .030 + .31), e1 = dab(1., wp * .060 + .2); vec3 wa = blot(wp * .92);
  float ax = smoothstep(.36, .64, abs(N.x) / (abs(N.x) + abs(N.z) + 1e-4)), hh = h * 1.25 + n2.r * .7; vec4 r1 = mix(dab(2., vec2(p.x, hh) * .135), dab(2., vec2(p.y, hh) * .135 + .4), ax), r2 = mix(dab(2., vec2(p.x, hh) * .058 + .2), dab(2., vec2(p.y, hh) * .058 + .7), ax);

  float grain = texture(uNoise, p * 1.35).g, petal = mix(.8, smoothstep(.42, .60, grain), near) * uSeason.x;

  // ── 들판
  float south = smoothstep(35.4, 29.8, lat + (n1.r - .5) * 3.); vec3 c = mix(uPlain, uSouth, south); c *= 1. + (n1.g - .5) * .30 + (n2.r - .5) * .22; c = mix(c, c * vec3(1.18, 1.03, .78), smoothstep(.44, .76, n2.g) * (.5 - .24 * uSeason.x - .28 * uSeason.w));
  c *= 1. + (g1.r - .5) * mix(.42, .40, near) + (g2.r - .5) * .30 + wa.x * .14 - wa.z * .045 * mid; c = warm(c, .5 + (g1.g - .5) * .5 + (g2.g - .5) * .3 + wa.y * .22);
  float sw = p.y * 3.3 + 1.6 * sin(p.x * .42 + 1.3 * sin(p.y * .31 + n1.r * 4.)) + 2.4 * sin(p.x * .13 - p.y * .21) + n2.r * 2.4, sf = fwidth(sw), curl = smoothstep(.70 - sf * 1.4, .70 + sf * 1.4, abs(fract(sw) - .5) * 2.) * (1. - smoothstep(.22, .60, sf)) * smoothstep(.47, .60, n1.g * .55 + n2.b * .45); c *= 1. - curl * .10 * near;   // 가늘게 돌려 그은 땅결
  float bloom = smoothstep(.56, .70, n2.b * .45 + n3.g * .55 + (g1.r - .5) * .2) * petal * smoothstep(23., 27., lat) * smoothstep(41.5, 37.5, lat); c = mix(c, vec3(.88, .40, .45), bloom * mix(.14, .50, mid) * (1. - dry));
  // 논밭
  vec2 fp = p / ${FIELD_SPAN}.; vec4 fd = texture(uField, fp); float tone = fd.r; vec3 fc = mix(uFarm, uCrop, smoothstep(.54, .82, tone) * (1. - .28 * uSeason.x)) * mix(.92 + .16 * fract(tone * 7.3), .86 + .30 * fract(tone * 7.3), near); fc = warm(fc, .5 + (fract(tone * 13.1) - .5) * .5);
  float paddy = smoothstep(.27, .15, tone) * south * (uSeason.x + uSeason.y * .55); fc = mix(fc, mix(vec3(.12, .33, .31), uSkyCol * .62, .32) * (.92 + .2 * n3.r), paddy * .62); fc *= 1. + (fd.b - .5) * .14 * near * (1. - paddy) + (g1.r - .5) * .30; fc = mix(fc, uFarm * vec3(.46, .53, .42), fd.g * mix(.20, .46, near)); fc = mix(fc, uWood * .72, fd.a * (.30 + .42 * g1.r) * mix(.75, 1., near));
  float fk = smoothstep(.34, .58, farm + (n2.r - .5) * .56 + (n3.g - .5) * .14 + (g1.r - .5) * .16); c = mix(c, fc, fk * .88);
  // 메마른 땅: 황토와 모래
  vec3 loess = warm(vec3(.610, .425, .225) * (1. + (n2.r - .5) * .28 + (e1.r - .5) * .55), .5 + (e1.g - .5) * .6), sand = vec3(.770, .600, .345) * (1. + (n1.r - .5) * .22 + (e1.r - .5) * .34), dc = mix(loess, sand, smoothstep(.55, .85, dry + (n2.g - .5) * .3)); c = mix(c, dc, smoothstep(.22, .62, dry + (n1.g - .5) * .35 + (g1.r - .5) * .16)); c = mix(c, c * vec3(.72, .93, .82), wet * .45 * (1. - uSeason.w));

  float tiny = smoothstep(20., 56., ppu); vec4 s1 = dab(1., wp * .190 + .6); c *= 1. + (s1.r - .5) * tiny * .34; c = warm(c, .5 + (s1.g - .5) * tiny * .26);

  // ── 산
  float up = sat((rel - .5) * 1.55 + smoothstep(.4, 4.8, h) * .74 + (n2.r - .5) * .20 + (r2.r - .5) * .24), sl = smoothstep(.06, .26, steep); vec3 foot = mix(uFoot, loess, dry * .7), body = mix(uMid, vec3(.45, .33, .19) * mix(1., .82, uSeason.w), smoothstep(.08, .55, dry) * .80), m = mix(foot, body, smoothstep(.02, .32, up)); m = mix(m, uTop, smoothstep(.36, .86, up));
  m = warm(m, .5 + (r2.g - .5) * .95 * sl + (g2.g - .5) * .5); m = mix(m, mix(m, vec3(.47, .29, .15), .55), smoothstep(.60, .82, r1.g + (r2.g - .5) * .4) * sl * (1. - up * .6) * (.36 - .22 * uSeason.y - .12 * uSeason.x));   // 바위에 배어 나온 황토빛
  m *= 1. + ((g1.r - .5) * .5) * (1. - sl);
  vec3 rk = mix(vec3(.245, .208, .152), vec3(.158, .205, .128), smoothstep(-.05, .45, wa.y)); rk = mix(rk, vec3(.345, .182, .102), smoothstep(-.08, -.52, wa.y) * .8); rk = mix(rk, vec3(.170, .200, .228), smoothstep(.10, .60, wa.x * .8 + up - .45) * .62); rk = mix(rk, uMid * .70, .16 + .26 * uSeason.x + .34 * uSeason.y);   // 비탈의 바위: 흙빛 바탕에 이끼와 쇳녹과 잿빛이 번진다
  m = mix(m, rk * (1. + wa.x * .34 + (r1.r - .5) * .30), smoothstep(.09, .32, steep + wa.x * .05) * mix(.34, .60, mid)); m *= 1. + (wa.x * .16 - wa.z * .10) * mid; c = mix(c, m, mt);

  // ── 숲
  vec4 lf = dab(3., wp * .085); float wk = smoothstep(.34, .60, wood + (n2.g - .5) * .5 + (n3.r - .5) * .2 + (lf.r - .5) * .25) * (1. - smoothstep(4.6, 6.4, h)); vec3 wc = uWood; float red = smoothstep(.44, .62, n3.g * .5 + n2.b * .5 + (lf.g - .5) * .5);
  wc = mix(wc, mix(vec3(.470, .100, .030), vec3(.640, .310, .050), sat(n3.r + (lf.g - .5))), red * uSeason.z * smoothstep(23., 28., lat) * .84); wc = mix(wc, vec3(.880, .390, .440), smoothstep(.58, .68, n3.g * .8 + n2.g * .2 + (lf.r - .5) * .2) * petal * mix(.22, .74, mid) * smoothstep(23., 26., lat) * (1. - mt * .5)); wc *= 1. + (lf.r - .5) * mix(.5, 1.05, mid); wc = warm(wc, .5 + (lf.g - .5) * .5); c = mix(c, wc, wk * mix(.80 - .46 * uSeason.w, .56, mt));

  // ── 바위와 눈
  c = mix(c, warm(vec3(.262, .262, .245), .5 + (r1.g - .5) * .8) * (1. + (r1.r - .5) * .6), smoothstep(.28, .52, steep + (r1.r - .5) * .22) * .24 * mt);
  float snow = max(snowAt(p.y, h, n2.r * .60 + n3.g * .34 + wa.x * .30 + (g1.r - .5) * .12 + .03), smoothstep(5., 6.6, h + (n2.r - .5) * 1.6 + (r1.r - .5) * .9 + (lat - 32.) * .07 + uSeason.w * 1.2 - uSeason.y * .5)); snow *= smoothstep(mix(.55, .90, uSeason.w), mix(.20, .46, uSeason.w), steep + (r1.r - .5) * mix(.42, .22, uSeason.w)) * (1. - wk * .30);
  // 들판의 눈은 동서로 길게 흐르는 붓자국으로 쌓인다. 옅게 덮인 데, 두툼하게 쌓인 데, 그 가장자리의 가는 그늘. 논두렁은 눈 밑에서도 비친다
  vec2 sp = p + (n2.rg - .5) * 4.; float sk = (lat + h * 1.1 - mix(46., 33.9, uSnow)) * .60 + (texture(uNoise, sp * vec2(.0115, .0290) + .53).r * .82 + texture(uNoise, sp * vec2(.043, .104) + .19).g * .18 - .5) * 7. + (g1.r - .5) * .42 + (n3.g - .5) * .24, lip = smoothstep(-.46, -.10, sk) * (1. - smoothstep(-.10, .14, sk)) * (1. - mt) * smoothstep(0., .3, uSnow);
  snow = mix(max(smoothstep(-1.6, .6, sk) * .28, smoothstep(-.42, .62, sk) * mix(.58, .92, smoothstep(.1, 2.6, sk))) * smoothstep(0., .12, uSnow) * (1. - fd.g * .22 * near), snow, mt); c *= 1. - lip * .07;
  c = mix(c, vec3(.46, .27, .17), smoothstep(.55, .72, n2.b * .4 + n3.g * .6 + (g1.r - .5) * .25) * uSeason.w * (1. - mt) * .22);   // 겨울 들판의 마른 풀
  c = mix(c, mix(vec3(.780, .790, .780), vec3(.800, .825, .825), mt) * (1. + (g1.r - .5) * .10 + wa.x * .06 + (s1.r - .5) * .12 * tiny + (r1.r - .5) * .06 * sl), snow * .93);

  // ── 성 마당
  vec2 R = texture(uWay, uv).rg; float rub = n3.r * .5 + g1.r * .5;
  float pd = (R.g - .5) * ${2 * ROAD_REACH} + (rub - .5) * .62 + (n2.g - .5) * .5; c = mix(c, mix(mix(c * vec3(1.02, .84, .62), warm(vec3(.500, .385, .225), .5 + (e1.g - .5) * .5), .5) * (.80 + .4 * e1.r), vec3(.66, .70, .72), snow * .7), (1. - smoothstep(-1.1, .55, pd)) * .72);

  // ── 햇빛: 물감을 켜켜이 얹듯 단이 진다
  // 들판의 낮은 언덕: 땅은 평평하지만, 얼룩무늬가 햇빛 쪽으로 기울었는지에 따라 볕과 그늘을 준다
  vec2 sd = uSun.xz / max(.2, length(uSun.xz)); float roll = ((texture(uNoise, (p - sd * .62) * .0173).r - n1.r) * 3.0 + (texture(uNoise, (p - sd * .30) * .043 + .21).r - texture(uNoise, p * .043 + .21).r) * 1.5) * (1. - mt) * mix(.55, 1.15, M.b) * (1. - M.g * .45) * smoothstep(0., .12, w) * mid;
  float cs = cloudShade(p), sh = mix(B.b, 1., .10) * (1. - .55 * cs), nl = dot(N, uSun), lit = smoothstep(.10, .92, nl + roll + (mix(g1.r, r1.r, sl) - .5) * mix(.16, .07, near) + wa.x * .05) * sh, band = mix(lit, smoothstep(.28, .60, lit), .5 * mt);
  vec3 shade = mix(vec3(.50, .56, .64), mix(vec3(.255, .365, .445), vec3(.42, .57, .64), far), mt), bright = mix(vec3(1.03, 1., .95), mix(vec3(1.28, 1.18, 1.00), vec3(1.42, 1.32, 1.10), far), mt); shade = mix(shade, mix(vec3(.52, .62, .76), vec3(.37, .47, .61), mt), snow * .85); c *= mix(shade, mix(bright * uSunCol, vec3(1.02, 1., .97), snow * .78), band) * mix(1., ao * ao * 1.12, .78 - .25 * far);
  c += mix(vec3(.36, .215, .075), vec3(.225, .245, .080), sat(uSeason.x * .55 + uSeason.y)) * smoothstep(.56, .84, rel) * mt * (1. - snow * .8) * smoothstep(.45, .9, band) * .58 * (1. - uSeason.w * .55);                    // 능선에 걸린 금빛
  vec3 day = mix(shade, bright, band);

  // ── 비탈의 붓결과 능선의 먹
  float slope = smoothstep(.08, .30, steep) * mt; c *= 1. + ((B.g - .5) * mix(.72, .10, near) * (1.2 - band * .5) + (r2.r - .5) * mix(.24, .28, mid) + (r1.r - .5) * mix(.1, .34, near)) * slope * (1. - snow * .62);
  c = mix(c, c * vec3(.46, .50, .56), smoothstep(.40, .24, r1.r) * slope * near * mix(.28, .15, band) * (1. - snow * .5)); c = mix(c, c * vec3(1.32, 1.24, 1.08) + .01, smoothstep(.62, .80, r1.r) * slope * near * band * .36);
  float moss = smoothstep(.69, .78, grain) * smoothstep(.35, .6, n3.g) * (1. - snow) * near * mt; c = mix(c, mix(vec3(.055, .105, .055), vec3(.34, .155, .05), uSeason.z), moss * .24 * (1. - uSeason.w * .6));
  float line = B.r * smoothstep(.05, .3, mt) * (.55 + .65 * n3.g) * mix(1., smoothstep(.12, .62, B.r + (r1.b - .5) * .9), near); c = mix(c, vec3(.026, .038, .045), sat(line * mix(mix(.95, .62, far), .78, near) * (1.12 - band * .36)));

  // ── 세력의 물감
  float land = smoothstep(0., .12, w) * (1. - smoothstep(.06, .28, F.a)), bd, wb; vec2 ev = uv + (n3.rg - .5) * .16 * near / uDom.zw; int who = realmAt(uRealm, ev, bd, wb); float wetEdge = 0.;
  if (uTurns > 0) { float b0, w0; int was = realmAt(uRealm0, ev, b0, w0); bool old = false; for (int i = 0; i < uTurns; i++) { vec4 T = uTurn[i]; float d = length(p - T.xy) * (1. + .55 * (n1.r - .5) + .30 * (n2.g - .5)), q = d - T.z; if (q > 0. && d < T.w * 1.5) old = true; wetEdge = max(wetEdge, q < 0. ? exp(q * .8) : exp(-q * 4.5)); } wetEdge *= float(was != who) * uTint.w; if (old) { who = was; bd = b0; wb = w0; } }
  bd = mix(bd, max(w, 0.), step(.08, wb) * smoothstep(wb + .8, wb + .3, bd - max(w, 0.)));                                         // 강이 경계면 띠가 강가를 따라간다
  float own = who > 0 ? 1. : 0.; vec3 fcol = uFac[clamp(who, 0, ${FAC - 1})]; float inner = exp(-bd * mix(.40, .85, near)), k = own * uTint.x * mix(.35, 1., land) * (1. - snow * .22), fo = mix(texture(uFoc1, uv).r, texture(uFoc0, uv).r, uTint.z);
  c = mix(c, c * vec3(1.20, 1.18, 1.10) + vec3(.012, .011, .006), fo * mix(.35, 1., land)); c = mix(c, mix(vec3(lumaOf(c)), c, .45) * .50, uSolo * (1. - fo)); c += vec3(1., .72, .28) * smoothstep(.04, .42, fo) * smoothstep(.80, .42, fo) * .20 * land;
  float g0 = lumaOf(c); vec3 dye = mix(fcol, vec3(lumaOf(fcol)), .06) * (g0 * 2.1 + .05), wash = uWash[clamp(who, 0, ${FAC - 1})]; float hi = max(c.r, max(c.g, c.b)), lush = smoothstep(.30, .62, (hi - min(c.r, min(c.g, c.b))) / max(hi, .02)) * (1. - near); vec3 glaze = mix(vec3(g0), c, mix(.18, .46, mid) * (1. - .68 * lush)) * wash;
  // 여름의 짙은 풀빛(lush)은 물감을 삼켜 주황이 올리브빛이 된다. 그런 땅은 제 빛깔을 덜 남기고 물감을 조금 더 얹는다
  // 먼저 땅의 빛깔에 물감을 비쳐 얹고(밝기는 그대로), 그 위에 물감을 한 겹 더한다. 섞기만 하면 누런 들의 파랑이 분홍으로 뜬다. 물감은 고르지 않게 번지고 얼룩의 가장자리에 더 앉는다
  float hue = sat(k * (mix(mix(.58, .34, mid), .11, near) + mix(mix(.24, .40, mid), .36, near) * inner + (n2.g - .5) * mix(.24, .12, near) + wa.z * .07 * mid) * (1. + .42 * lush)); c = mix(c, glaze * (g0 + .004) / max(lumaOf(glaze), .004), sat(hue * 1.15) * .72); c = mix(c, wash * (g0 + .012), hue * mix(.66, .56, mid));
  float me = uMe > 0 && who == uMe ? 1. : 0., slim = mix(1., clamp(N.y * N.y * 1.6, .56, 1.), mt * smoothstep(9., 30., ppu)), lw = max(.110, 2.5 / ppu) * (1. + .75 * (n3.g - .5)) * slim * (1. + .45 * me), lp = lw * 1.35, db = texture(uNoise, p * .9).g * .55 + texture(uNoise, p * 3.1).r * .45, off = abs(bd - lp) / lw, ln = mix((1. - smoothstep(.55, 1.05, off)) * smoothstep(.24, .52, db + .22), exp(-off * off * .9) * (.50 + .62 * db), near);
  vec3 lc = fcol * clamp(.24 / max(lumaOf(fcol), .02), 1., 1.85) * 1.05 + .035; float same = 1. - smoothstep(.10, .30, length(lc - c)); lc = mix(lc, lc * 1.6 + vec3(.10, .10, .03), same); lc = mix(lc, vec3(1.15, .80, .26), me * .85); lc = mix(lc, mix(vec3(lumaOf(lc)), lc, .74) * clamp(g0 * 5. + .25, .5, 1.35), .8 * near); float ow = own * uTint.y * land;
  c *= 1. - mix(.34, .74, same) * exp(-abs(bd - lp) / (lw * mix(2.1, 1.7, same))) * ow * (1. - .45 * near); c = mix(c, lc, sat(ln * ow * mix(.94, .82, near))); c = mix(c, c * .42, (1. - smoothstep(0., lp * .55, bd)) * ow * .55); c += lc * exp(-abs(bd - lp) / (lw * mix(2.4, 4., near))) * ow * .24; c = mix(c, mix(dye * 1.7, fcol * 1.35 + .04, .35 + .3 * n3.r), sat(wetEdge * 1.1) * .8);

  // ── 길: 밝은 흙길 하나와 그 양쪽의 짙은 테. 테가 있어 누런 들에서도 흰 눈에서도 묻히지 않는다. 가까이에서는 수레바퀴 자국이 보인다
  float rd = R.r * ${ROAD_REACH} + (rub - .5) * .07 * near, rw = max(.125, 1.7 * uUi / ppu), rc = rw + max(.045, 1.5 * uUi / ppu), ra = max(.012, .75 / ppu), way = 1. - smoothstep(rw - ra, rw + ra, rd), rim_ = 1. - smoothstep(rc - ra, rc + ra, rd), wayL = mix(1., clamp(lumaOf(day), .45, 1.15), .62);
  vec3 dirt = mix(vec3(.840, .690, .430), vec3(.700, .545, .345), snow) * (.84 + .32 * rub) * (1. - .22 * near * (1. - smoothstep(0., .034, abs(rd - rw * .46)))) * wayL, rimC = mix(vec3(.150, .090, .045), vec3(.185, .120, .070), snow) * wayL;
  c = mix(c, c * .80, (1. - smoothstep(rc, rc + .10 + 3. * uUi / ppu, rd)) * .55); c = mix(c, rimC, rim_ * .86); c = mix(c, dirt, way * .95);

  // ── 물
  float aw = max(.02, fwidth(w));
  if (w < .30) {
    float bankSand = smoothstep(.30, .03, w + (g1.r - .5) * .22) * (1. - smoothstep(.12, .4, steep)); c = mix(c, mix(vec3(.66, .54, .33), vec3(.70, .73, .74), snow) * (.8 + .4 * g1.r) * mix(shade, vec3(1.), .4 + .6 * band), bankSand * mix(.26, .5, smoothstep(.02, .3, F.a)) * (1. - M.a * .3));
    vec3 wt = waterAt(p, w, F.a * 8., F.xy * 2. - 1., F.b, lat, near, mid, ppu, n1, n2) * (1. - .30 * cs); wt = mix(wt, wt * .6 + fcol * lumaOf(wt) * .9, own * (1. - smoothstep(.1, .45, F.a)) * uTint.x * (.06 + .22 * inner));
    float bank = 1. - smoothstep(0., (.045 + .05 * n3.g) + aw * .9, abs(w - .02)); c = mix(c, wt, smoothstep(aw * .5 + .012, -aw * .5 - .012, w)); c = mix(c, vec3(.030, .046, .052), bank * mix(.44, .60, near) * (1. - uSnow * .45) * (.6 + .6 * n2.g));
    float over_ = smoothstep(.06, -.02, w) * (1. - smoothstep(.0, .4, F.a)); c = mix(c, vec3(.120, .080, .050), rim_ * over_ * .80); c = mix(c, vec3(.560, .430, .270) * (.8 + .4 * rub), way * over_ * .92);      // 길이 강을 건너는 자리는 다리로 잇는다
  }
  c = misty(c, vP); vec2 rim = abs(p) - vec2(88., 80.); if (max(rim.x, rim.y) > 0.) c *= mix(vec3(.50, .58, .70), vec3(1.), mix(1., edgeLife(p + vec2(-2.6, 1.9)), .85)); if (live < .999) c = mix(hazed(cloudSea(p), dist), c, live); outColor = vec4(c, live);
}`;

export function landMaterial(u) { return worldMaterial({ uniforms: { ...u, ...UI, uDom: { value: new THREE.Vector4(DOM.x, DOM.z, DOM.w, DOM.h) } }, vertex: VERT, fragment: FRAG }); }
// 지도 둘레를 멀리까지 덮는 구름바다 한 장
export const outerMaterial = () => worldMaterial({ vertex: 'out vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragment: `in vec3 vP; ${SEA_GLSL} void main(){ outColor = vec4(hazed(cloudSea(vP.xz), distance(vP, cameraPosition)), 0.); }` });

// 강물 위를 흐르는 흰 물결의 셰이더
export const marksMaterial = () => worldMaterial({ uniforms: { uLen: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertex: `in vec3 aD; in vec4 aS; out vec4 vS; out vec3 vP; out float vU, vW, vOn; void main(){ float ppu = ppuAt(position); vU = ppu; vW = max(.05, aS.w * .80); vOn = aD.z * smoothstep(2., 4.5, vW * ppu); vec3 p = position + vec3(-aD.y, 0., aD.x) * aS.y * vW; vS = aS; vP = p; vec4 v = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; v.z = min(v.z + .5, -1.2); vec4 d = projectionMatrix * v; gl_Position.z = d.z / d.w * gl_Position.w; }`,
    fragment: `in vec4 vS; in vec3 vP; in float vU, vW, vOn; uniform float uLen;
float wave(float L){ float q = vS.x / L - uT * .05, n = floor(q), f = fract(q), t = f / .60, ph = t * 9.4248, A = min(L * .066, vW * .52), y = vS.y * vW, k = A * 9.4248 / (.60 * L) * cos(ph), e = abs(y - A * sin(ph)) / sqrt(1. + k * k), aa = fwidth(y) + .002, th = min(L * .026, vW * .22) * sqrt(max(0., sin(3.1416 * clamp(t, 0., 1.)))); return (1. - smoothstep(th, th + aa * 1.3, e)) * step(t, 1.) * smoothstep(.0, .35, sin(3.1416 * clamp(t, 0., 1.))) * step(.44, texture(uNoise, vec2(n * .137 + vS.z * .013, vS.z * .031)).r); }
void main(){ float i = floor(uLen), a = mix(wave(exp2(i)), wave(exp2(i + 1.)), smoothstep(.35, .65, uLen - i)); a *= smoothstep(1.2, 2.4, min(vS.x, vS.z - vS.x)) * (.62 + .38 * smoothstep(.3, .6, texture(uNoise, vP.xz * .3).r)) * vOn * mix(.55, .80, smoothstep(5., 14., vU)) * (1. - uSnow * uSeason.w * smoothstep(33.6, 36., latOf(vP.z))); if (a < .02) discard; outColor = vec4(misty(vec3(.95, .95, .87), vP), a); }` });
// 강물 위를 흐르는 흰 물결 표시: 강 가운데를 따라 놓인 띠. aD 앞쪽(x, z)과 물 위인지, aS 흐른 거리, 옆(-1~1), 강의 길이, 반폭
export function marksMesh(rivers, heightAt, seaAt, mat) {
  const P = [], D = [], S = [], I = []; let v = 0;
  for (const r of rivers) { const q = r.pts, n = q.length / 3; let s = 0; const cum = [0]; for (let i = 1; i < n; i++) cum.push(s += Math.hypot(q[i * 3] - q[i * 3 - 3], q[i * 3 + 1] - q[i * 3 - 2])); if (Math.max(...Array.from({ length: n }, (_, i) => q[i * 3 + 2])) < .13) continue;
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3, dx = q[b] - q[a], dz = q[b + 1] - q[a + 1], l = Math.hypot(dx, dz) || 1, x = q[i * 3], z = q[i * 3 + 1], on = (1 - Math.min(1, seaAt(x, z) / .5)) * Math.min(1, Math.max(0, (q[i * 3 + 2] - .1) / .08)); for (const o of [-1, 1]) { P.push(x, heightAt(x, z) + .015, z); D.push(dx / l, dz / l, on); S.push(cum[i], o, s, q[i * 3 + 2]); } if (i) I.push(v - 2, v - 1, v, v - 1, v + 1, v); v += 2; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aD', new THREE.BufferAttribute(new Float32Array(D), 3)); g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(S), 4)); g.setIndex(I);
  const mesh = new THREE.Mesh(g, mat); mesh.renderOrder = 3; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; return mesh;
}
