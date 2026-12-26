// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 장수첩과 보물을 주는 창에 세우는 말 탄 모습 한 장을 3D 모델로 그린다. 전투와 같은 몸, 같은 무기, 같은 말이라 전장에서 보는 모습 그대로다.
//   const c = await still(B, id, { weapon, horse } 또는 null, '#2a8f3e')      B는 CharSystem의 body(body/index.js의 Bodies)
//   반환: 둘레의 빈자리를 잘라 낸 캔버스. c.foot 말이 선 자리의 x, c.k 촘촘함(그림판의 100점이 1em, 여기서는 100k점이 1em). 제 모델이 없는 장수는 null, 뒤에 온 부탁이 더 급해 건너뛴 것은 undefined
// 싸움이나 지도가 쓰던 카메라, 빛, 편의 색은 그리고 나서 그대로 되돌린다. 기다리는 일(부품 읽기)이 끝난 뒤의 그리기는 한 번에 끝나므로 화면에 섞이지 않는다.
import * as THREE from 'three';
import { GU, SKY, frame } from '../paint.js';

const KEY = '~still', K = 1.7, UNIT = 62.5 * K, W = 1040, H = 704, FOOT = 80, AT = 470, D = Math.PI / 180, DIST = 150, PITCH = 13 * D, TURN = -.42;      // UNIT 세계 1단위의 점(선 키 4단위가 250K점), FOOT 바닥이 아래에서 몇 점, AT 말이 선 자리의 x
let line = Promise.resolve(), last = 0, turn = 0, rt = null, stage = null, cam = null, half = null;
const copy = v => Array.isArray(v) ? v.map(copy) : v?.clone && !v.isTexture ? v.clone() : v, back = (u, s) => { const v = u.value; if (Array.isArray(v)) v.forEach((x, i) => x?.copy ? x.copy(s[i]) : v[i] = s[i]); else if (v?.copy && !v.isTexture) v.copy(s); else u.value = s; };

// 게임을 켤 때 가림막 뒤에서 한 번 그려 둔다. 장수첩을 처음 펼 때 멈칫하지 않는다
export const warm = B => still(B, 'zhaoyun', null, '#2f9a4f');
export function still(B, id, gear, color) { const my = ++last, job = line.then(() => my < last - 1 ? undefined : draw(B, id, gear, color)); line = job.catch(() => {}); return job; }

async function draw(B, id, gear, color) {
  const L = B.look, cs = B.cs; if (!L.officers[id] || !B.on) return null; L.officers[KEY] = L.officers[id]; delete B.hero[KEY]; B.hold.add(KEY); let h;
  try { h = await B.dress(KEY, gear); } finally { B.hold.delete(KEY); } if (!h?.body) { delete B.hero[KEY]; return null; }
  const parts = [h.horse, h.body, h.head, h.weapon].filter(Boolean), mesh = parts.flatMap(p => p.lods.flatMap(q => q.mesh.slice(0, 3))); stage ||= Object.assign(new THREE.Scene(), { matrixWorldAutoUpdate: false }); cam ||= new THREE.PerspectiveCamera(); rt ||= new THREE.WebGLRenderTarget(W, H, { samples: 4, depthBuffer: true, type: THREE.HalfFloatType });
  // 처음 쓰는 셰이더는 따로 다 만들어진 뒤에 그린다(그리면서 만들면 화면이 1초쯤 멈칫한다). 그사이 다른 일이 이 몸을 치웠으면 그만둔다
  { const r = B.gfx.renderer, was = r.getRenderTarget(), home = mesh.map(m => m.parent), seen = mesh.map(m => m.visible); let ready; B.hold.add(KEY); try { try { for (const m of mesh) { stage.add(m); m.visible = true; } r.setRenderTarget(rt); ready = r.compileAsync(stage, cam); } finally { mesh.forEach((m, i) => { home[i].add(m); m.visible = seen[i]; }); r.setRenderTarget(was); } await Promise.race([ready, new Promise(ok => setTimeout(ok, 4000))]); } finally { B.hold.delete(KEY); } } if (B.hero[KEY] !== h || mesh.some(m => !m.parent)) return undefined;
  const g = B.gfx, r = g.renderer, C = B.C, GL = Object.entries(GU).map(([, u]) => [u, copy(u.value)]), own = ['uPlume', 'uSteel'].map(k => [C.U[k], copy(C.U[k].value)]), was = { cam: g.camera, clock: cs.clock, vdt: cs.vdt, aim: cs.aim, who: cs.who, col: cs.team[0].clone(), rt: r.getRenderTarget(), clear: r.getClearColor(new THREE.Color()), alpha: r.getClearAlpha(), wide: B.wide, auto: r.autoClear, M: B.M?.slice() };
  const home = mesh.map(m => m.parent); let out = null; half ||= Float32Array.from({ length: 65536 }, (_, i) => { const v = THREE.DataUtils.fromHalfFloat(i); return Number.isFinite(v) ? v : 0; });
  try {
    const m = SKY.day; GU.uSunDir.value.set(...m.sun).normalize(); GU.uSunCol.value.set(...m.col); GU.uAmbTop.value.set(...m.top); GU.uAmbBot.value.set(...m.bot); GU.uShadowAmt.value = m.shadow; GU.uCloud.value.z = 0; GU.uDim.value = 0; GU.uWade.value.w = 0; for (const v of GU.uLitC.value) v.set(0, 0, 0);
    const up = (H / 2 - FOOT) / UNIT / Math.cos(PITCH), side = (W / 2 - AT) / UNIT; cam.fov = 2 * Math.atan(H / UNIT / 2 / DIST) / D; cam.aspect = W / H; cam.near = DIST - 40; cam.far = DIST + 40; cam.position.set(side, up + Math.sin(PITCH) * DIST, Math.cos(PITCH) * DIST); cam.lookAt(side, up, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    g.camera = cam; frame(cam, DIST, GU.uTime.value, 0); GU.uFog.value.set(1e6, 0, 0, 0); GU.uRes.value.set(W / 1.9, H / 1.9); cs.team[0].set(color); C.U.uPlume.value[0] = 0; C.U.uSteel.value[0].set(1, 1, 1);
    const clip = cs.clip('o:' + id, 'idle'); cs.clock = 1e6 + ++turn * 50; for (let n = 0; n < 2; n++) { cs.vdt = 0; B.wide = 3; B.begin(); cs.aim = TURN; cs.who = undefined; B.officer(h, KEY, 0, 0, 0, TURN, 1, clip.i, .4, 0, 0, 0, 'idle', .4, 'idle', 0, 0, 0, 1); C.end(); }
    for (const q of mesh) stage.add(q); r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(true, true, true); r.autoClear = false; r.render(stage, cam); const px = new Uint16Array(W * H * 4); r.readRenderTargetPixels(rt, 0, 0, W, H, px); out = trim(px);
  } finally {
    mesh.forEach((q, i) => home[i].add(q)); g.camera = was.cam; for (const [u, s] of [...GL, ...own]) back(u, s); cs.team[0].copy(was.col); r.autoClear = was.auto; r.setClearColor(was.clear, was.alpha);
    B.begin(); C.end(); Object.assign(cs, { clock: was.clock, vdt: was.vdt, aim: was.aim, who: was.who }); B.wide = was.wide; if (was.M) B.M.set(was.M); r.setRenderTarget(was.rt); const i = B.at.length - 96 + h.i; B.at[i] = -9; B.phase[i] = -1; B.gait.delete(i); if (!B.hold.size) B.sweep();
  }
  return out;
}

// 그린 빛을 화면의 빛깔로 옮기고(gfx.js의 마무리와 같은 맛), 빈 둘레를 잘라 낸다
function trim(px) {
  let x0 = W, x1 = 0, y0 = H, y1 = 0; const im = new ImageData(W, H), d = im.data; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = ((H - 1 - y) * W + x) * 4, a = Math.min(1, half[px[i + 3]]); if (a < .004) continue; const j = (y * W + x) * 4, R = tone(half[px[i]] / a), G = tone(half[px[i + 1]] / a), L = tone(half[px[i + 2]] / a), l = R * .3 + G * .57 + L * .13; d[j] = 255 * (l + (R - l) * 1.04); d[j + 1] = 255 * (l + (G - l) * 1.04); d[j + 2] = 255 * (l + (L - l) * 1.04); d[j + 3] = a * 255; if (a > .06) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 <= x0) return null; const c = document.createElement('canvas'), p = 3; c.width = x1 - x0 + 1 + p * 2; c.height = Math.min(H, H - FOOT + 26) - y0 + p; c.getContext('2d').putImageData(im, p - x0, p - y0); c.foot = AT - x0 + p; c.k = K; return c;
}
const tone = v => 1.07 * Math.pow(Math.max(0, v), 1.24 / 2.2);
