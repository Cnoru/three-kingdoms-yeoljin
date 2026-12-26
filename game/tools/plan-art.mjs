// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 진 짜기 화면(src/ui/planboard.js)의 그림을 만든다. 게임의 3D 전장과 3D 병사를 위에서 내려다본 그대로 찍어 두므로, 싸움을 열지 않고도 곧바로 진짜 땅과 진짜 병사가 보인다.
//   node tools/plan-art.mjs land [이름 …]    땅      → land-<이름>.webp 와 land.json. 우리 편 깃발은 자홍색으로 찍어 두고(dye가 그 자리) 화면이 세력의 색으로 물들인다
//   node tools/plan-art.mjs men  [옷 …]      병사    → men-<옷>.webp 와 men.json
//   node tools/plan-art.mjs help            도움말  → help.webp. 진 짜기 화면을 열고 궁병 한 부대를 끄는 도중에 판의 한쪽을 찍는다
// 어디에 쓰나: assets/ui/plan/ (OUT=<폴더>로 바꾼다). 병사의 모형이나 옷, 전장의 색이 바뀌면 다시 돌린다.
// 땅과 병사는 같은 각도(PITCH)로, 멀리서 아주 좁게 본다: 어디서나 1m가 같은 길이라 화면에서 끌어 옮긴 거리가 전장의 거리와 똑같다.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { openPage } from './shot.mjs'; import { startServer, ROOT } from './serve.mjs';

export const PITCH = 55, LAND = { s: 15, back: 100, ahead: 52, z: 50 }, MEN = 18.9;      // s, MEN 1m에 몇 점(18.9는 1440 화면의 판과 똑같은 크기). back·ahead 앞 선에서 뒤와 앞으로 몇 m, z 위아래로 몇 m
const OUT = path.resolve(process.env.OUT || path.join(ROOT, 'assets/ui/plan')), [, , job, ...only] = process.argv;

// ── 땅. i 다섯 구역 가운데 어디, front 우리 앞 선(가운데에서 몇 m), us 우리가 치는 쪽(0)인가 지키는 쪽(1)인가
const F = t => ['plain', 'plain', t, 'plain', 'plain'].map(terrain => ({ terrain, up: null })), S = ['camp', 'plain', 'gate', 'street', 'hall'], ATT = S.map(terrain => ({ terrain, up: terrain === 'gate' ? 1 : null })), DEF = [...S].reverse().map(terrain => ({ terrain, up: terrain === 'gate' ? 0 : null }));
const field = (t, up = null) => ({ kind: 'field', zones: F(t).map((z, i) => (i === 2 ? { ...z, up } : z)), i: 2, front: 75 });
const LANDS = {
  plain: field('plain'), hill: field('hill', 0), ford: field('ford'), forest: field('forest'), bridge: field('bridge'),
  gate: { kind: 'siege', zones: ATT, i: 2, front: 94 }, hold: { kind: 'siege', zones: DEF, i: 2, front: 19, attacker: 1 },
  street: { kind: 'siege', zones: ATT, i: 3, front: 75 }, hall: { kind: 'siege', zones: ATT, i: 4, front: 75 }, camp: { kind: 'siege', zones: ATT, i: 0, front: 75 },
  'street-hold': { kind: 'siege', zones: DEF, i: 1, front: 75, attacker: 1 }, 'hall-hold': { kind: 'siege', zones: DEF, i: 0, front: 75, attacker: 1 }, 'camp-foe': { kind: 'siege', zones: DEF, i: 4, front: 75, attacker: 1 },
};
async function landPage({ L, V, P, season, mood, seed }) {
  const { Battlefield } = await import('/src/gfx/env/battlefield.js'), { W } = await import('/src/battle/const.js'), g = app.gfx, sin = Math.sin(P * Math.PI / 180); app.gone = true; app.stack.forEach(s => s.hd?.close?.()); document.querySelectorAll('#ui, #boot').forEach(e => { e.style.display = 'none'; });
  g.setQuality({ scale: 1, msaa: 4, bloom: 6, tilt: 0 }); g.resize(true); Object.assign(g.post, { vignette: 0, slow: 0, dark: 0, hurt: 0, wipe: 0, blur: 0, flash: 0 });
  const bf = await Battlefield.create(g, { zones: L.zones, kind: L.kind, attacker: L.attacker || 0, mood, season, seed, colors: ['#ff00ff', '#8c3a2e'] }), x0 = (L.i - 2) * W, X = x0 - L.front + (V.ahead - V.back) / 2, tall = V.z * 2 * sin, D = 3000; g.camera.fov = 2 * Math.atan(tall / 2 / D) * 180 / Math.PI; g.camera.near = D - 260; g.camera.far = D + 260; g.camera.updateProjectionMatrix();
  for (let n = 0; n < 40; n++) { g.look(X, 0, 0, D, P, 0); g.camera.updateMatrixWorld(); bf.update(.05, g.camera); if (n < 3 || n > 36) g.render(.05); else await new Promise(ok => setTimeout(ok, 4)); }
  g.render(.016); const cv = document.createElement('canvas'); cv.width = g.w; cv.height = g.h; const cx = cv.getContext('2d'); cx.drawImage(g.canvas, 0, 0); const d = cx.getImageData(0, 0, g.w, g.h).data; let l = 1e9, r = -1, u = 1e9, v = -1, n = 0; for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const i = (y * g.w + x) * 4; if (Math.min(d[i], d[i + 2]) - d[i + 1] > 60) { n++; l = Math.min(l, x); r = Math.max(r, x); u = Math.min(u, y); v = Math.max(v, y); } }
  return { url: cv.toDataURL('image/webp', V.q), w: g.w, h: g.h, dye: n > 40 ? [l - 2, u - 2, r - l + 5, v - u + 5] : null };
}

// ── 병사. 옷마다 한 장: 위쪽 절반은 편의 색을 뺀 그림, 아래쪽 절반은 편의 색이 드는 정도. 둘 다 빛의 세기를 (v / 1.6)^(1/2.2)로 적는다. 화면이 여기에 세력의 색을 넣고 톤을 입힌다
const WEAR = {
  sword: ['sword', 'cao'], 'sword-sun': ['sword', 'sun'], 'sword-zhang': ['sword', 'zhang'], 'sword-liu': ['sword', 'liu'],
  spear: ['spear', 'cao'], 'spear-lu': ['spear', 'lu'], 'spear-liu': ['spear', 'liu'], bow: ['bow', 'sun'], 'bow-cao': ['bow', 'cao'], 'bow-liu': ['bow', 'liu'],
};
// 자세: 다섯 방향(앞, 위로 비스듬히, 위, 아래로 비스듬히, 아래)과 그 거울로 여덟 방향. 앞을 보고 선 모습은 여러 벌이라 줄지어 서도 판박이로 보이지 않는다
const DIRS = [0, 45, 90, -45, -90], STAND = [6, 2, 2, 2, 2], STEPS = 8;
async function menPage({ kind, faction, s, P, DIRS, STAND, STEPS, q }) {
  const THREE = await import('three'), { GU, SKY, frame } = await import('/src/gfx/paint.js'), { FAR } = await import('/src/gfx/body/index.js'), { FACTIONS } = await import('/src/data/world.js'), g = app.gfx, r = g.renderer, cs = app.stage.chars, B = cs.body, C = B.C; app.gone = true;
  await cs.muster(0, { ...FACTIONS[faction], faction, officers: [], gear: {} }); const K = cs.kinds, foot = K[kind], up = K['r' + kind], T = B.kit[0][foot], R = B.kit[0][up]; if (!T || !R) throw new Error('몸이 없음: ' + kind + ' ' + faction); FAR[0] = FAR[1] = 0; if (B.horde) B.horde.far[0] = B.horde.far[1] = 0;
  const sin = Math.sin(P * Math.PI / 180), clip = (k, n) => cs.clip(k, n)?.i ?? 0, list = [];
  for (const ride of [0, 1]) DIRS.forEach((a, d) => { for (let i = 0; i < STAND[d]; i++) list.push({ ride, d, a, run: 0, i }); for (let i = 0; i < STEPS; i++) list.push({ ride, d, a, run: 1, i }); });
  // 1440 화면에서 보는 굵기의 선이 나오게, 세로 1440점의 두 배인 판에 두 배로 그려 반으로 줄인다
  const S2 = s * 2, CW = [200, 256], CH = [150, 236], W = 2048, H = 2880, per = CW.map(w => Math.floor(W / w)), rows = [0, 1].map(o => Math.ceil(list.filter(c => c.ride === o).length / per[o])), n = [0, 0]; for (const c of list) { const o = c.ride, k = n[o]++; c.cx = (k % per[o] + .5) * CW[o]; c.cy = (o ? rows[0] * CH[0] : 0) + (Math.floor(k / per[o]) + .66) * CH[o]; c.W = CW[o]; c.H = CH[o]; } if (rows[0] * CH[0] + rows[1] * CH[1] > H) throw new Error('판이 모자람');
  const groups = [T.G, R.G, R.H, R.G.arms].filter(Boolean), mesh = groups.flatMap(p => p.lods.flatMap(l => l.mesh.slice(0, 3))), stage = Object.assign(new THREE.Scene(), { matrixWorldAutoUpdate: false }), cam = new THREE.PerspectiveCamera(), D = 3000, rt = new THREE.WebGLRenderTarget(W, H, { samples: 4, depthBuffer: true, type: THREE.HalfFloatType });
  cam.fov = 2 * Math.atan(H / S2 / 2 / D) * 180 / Math.PI; cam.aspect = W / H; cam.near = D - 200; cam.far = D + 200; const p = P * Math.PI / 180; cam.position.set(0, Math.sin(p) * D, Math.cos(p) * D); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  const m = SKY.day; GU.uSunDir.value.set(...m.sun).normalize(); GU.uSunCol.value.set(...m.col); GU.uAmbTop.value.set(...m.top); GU.uAmbBot.value.set(...m.bot); GU.uShadowAmt.value = m.shadow; GU.uCloud.value.z = 0; GU.uDim.value = 0; GU.uWade.value.w = 0; for (const v of GU.uLitC.value) v.set(0, 0, 0);
  g.camera = cam; frame(cam, D, 1, 0); GU.uFog.value.set(1e6, 0, 0, 0); r.setRenderTarget(g.maskRT); r.setClearColor(0, 0); r.clear(true, false, false); GU.uRes.value.set(W, H); for (const q of mesh) { stage.add(q); q.visible = true; } r.setRenderTarget(rt); await r.compileAsync(stage, cam);
  const half = Float32Array.from({ length: 65536 }, (_, i) => { const v = THREE.DataUtils.fromHalfFloat(i); return Number.isFinite(v) ? v : 0; }), shoot = grey => {
    cs.team[0].setRGB(grey, grey, grey); for (let n = 0; n < 2; n++) { cs.vdt = 0; B.wide = 3; B.begin(); for (const c of list) {
      const x = (c.cx - W / 2) / S2, z = (c.cy - H / 2) / S2 / sin, yaw = c.a * Math.PI / 180, seed = c.run ? .37 : .11 + c.i * .163 + c.d * .031;
      if (c.ride) { const h = clip('horse', c.run ? 'gallop' : 'idle'), dur = c.run ? .76 : 4, t = c.run ? c.i / STEPS * dur : (c.i * .37 % 1) * dur, a = clip(up, c.run ? 'gallop' : 'idle'); cs.putMounted(up, K.horse, x, 0, z, yaw, 1, a, t, 0, 0, 0, h, t, 0, 0, 1, seed, 0, 0, 0); }
      else { const nm = c.run ? 'run' : 'idle', q = B.foe(T, nm, seed), t = c.run ? c.i / STEPS * q.dur : c.i * .9 + .2; cs.put(foot, x, 0, z, yaw, 1, clip(foot, nm), t, 0, 0, 0, 0, 0, 1, seed); }
    } C.end(); }
    for (const q of mesh) stage.add(q); r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(true, true, true); const auto = r.autoClear; r.autoClear = false; r.render(stage, cam); r.autoClear = auto; const px = new Uint16Array(W * H * 4); r.readRenderTargetPixels(rt, 0, 0, W, H, px); return px;
  }, MID = .22, A = shoot(0), Z = shoot(MID), w2 = W / 2, h2 = H / 2, enc = v => 255 * Math.pow(Math.min(1, Math.max(0, v) / 1.6), 1 / 2.2);
  // 네 점을 한 점으로. 바탕색은 A, 편의 색이 드는 정도는 Z와 A의 차이
  const F = new Float32Array(w2 * h2 * 5); for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) { const o = (y * w2 + x) * 5; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const k = ((H - 1 - y * 2 - j) * W + x * 2 + i) * 4, a = Math.min(1, half[A[k + 3]]); for (let n = 0; n < 3; n++) { F[o + n] += half[A[k + n]] / 4; F[o + 3] += Math.max(0, half[Z[k + n]] - half[A[k + n]]) / MID / 12; } F[o + 4] += a / 4; } }
  // 칸마다 빈 둘레를 잘라 내고 빈틈없이 담는다. 마지막 두 값은 발이 디딘 자리
  for (const c of list) { c.cx /= 2; c.cy /= 2; let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; for (let y = Math.max(0, Math.round(c.cy - c.H * .33)); y < Math.min(h2, c.cy + c.H * .17); y++) for (let x = Math.max(0, Math.round(c.cx - c.W / 4)); x < Math.min(w2, c.cx + c.W / 4); x++) if (F[(y * w2 + x) * 5 + 4] > .03) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } Object.assign(c, { x: x0 - 1, y: y0 - 1, w: x1 - x0 + 3, h: y1 - y0 + 3 }); }
  const AW = 768, order = [...list].sort((a, b) => b.h - a.h); let px = 0, py = 0, rh = 0; for (const c of order) { if (px + c.w > AW) { px = 0; py += rh; rh = 0; } c.ax = px; c.ay = py; px += c.w; rh = Math.max(rh, c.h); } const AH = py + rh, cv = document.createElement('canvas'); cv.width = AW; cv.height = AH * 2; const cx = cv.getContext('2d'), im = cx.createImageData(AW, AH * 2), d = im.data;
  for (let i = AW * AH * 4 + 3; i < d.length; i += 4) d[i] = 255; for (const c of list) for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) { const X = c.x + x, Y = c.y + y; if (X < 0 || Y < 0 || X >= w2 || Y >= h2) continue; const i = (Y * w2 + X) * 5, a = F[i + 4]; if (a < .01) continue; const j = ((c.ay + y) * AW + c.ax + x) * 4, k = j + AH * AW * 4; for (let n = 0; n < 3; n++) d[j + n] = enc(F[i + n] / a); d[k] = d[k + 1] = d[k + 2] = enc(F[i + 3] / a); d[j + 3] = a * 255; }
  cx.putImageData(im, 0, 0); return { url: cv.toDataURL('image/webp', q), w: AW, h: AH, pace: [B.foe(T, 'run', .37).dur, .76], cells: list.map(c => [c.ride, c.d, c.run, c.i, c.ax, c.ay, c.w, c.h, Math.round((c.cx - c.x) * 10) / 10, Math.round((c.cy - c.y) * 10) / 10]) };
}

// ── 도움말의 그림 ── HELP: who 누구의 병사를, seats 어디에 세우고, pick 무엇을, by 얼마나(앞으로, 아래로 m) 끄나. at 판의 어디를(앞 선에서 뒤로 몇 m, 가운데에서 아래로 몇 m가 그림의 한가운데), size 그림의 크기(rem), say 부대 위에 뜨는 말의 크기(rem): 도움말에서는 그림이 4분의 3으로 줄어든다
const HELP = {
  who: [['guanyu', 125]], pick: 3, by: [-2.4, 3.4], at: [22, 1], size: [58, 22.5], say: 1.18,
  seats: [['sword', 0, -5.4, 5], ['sword', 0, 5.4, 5], ['bow', -13, 0, 9], ['bow', -21, 0, 9], ['sword', -34, 0, 7]],
};
async function helpPage(srv) {
  const p = await openPage(srv.url + '/', { w: 1920, h: 1080, dpr: 2 }), M = (type, x, y, held) => p.cdp('Input.dispatchMouseEvent', { type: 'mouse' + type, x, y, button: type === 'Moved' && !held ? 'none' : 'left', buttons: held ? 1 : 0, clickCount: type === 'Moved' ? 0 : 1 });
  if (!await p.until('window.__booted', 120000)) throw new Error('게임이 뜨지 않음'); await p.until(`!document.querySelector('#boot') || document.querySelector('#boot').classList.contains('off')`, 20000);
  await p.eval(`(async () => { const H = ${JSON.stringify(HELP)}, { OFFICER } = await import('/src/data/officers.js'); for (const x of [...app.stack]) (await x.hd)?.close?.(); app.stack.length = 0; const seat = s => s && { f: s[1], l: s[2], kind: s[0], row: s[3], gap: 1, shape: 'rows' }, lane = L => ({ off: null, seats: [0, 1, 2, 3].map(i => seat(L[i]) || null).concat(seat(L[4]) || null, null, null, null) });
    app.open('planpage', { who: H.who.map(([id, men], k) => ({ id, troop: OFFICER[id].troop, men, post: k ? 'rear' : 'front' })), faction: 'liu', land: 'plain', note: '첫 판', plan: { lanes: [null, null, lane(H.seats)] } }); for (let i = 0; i < 400 && !window.__plan?.board?.men?.K?.bow; i++) await new Promise(ok => setTimeout(ok, 25)); await new Promise(ok => setTimeout(ok, 1500)); })()`);
  await p.eval(`(() => { const s = document.createElement('style'); s.textContent = '.pl-say { font-size: ${HELP.say}rem; } .pl-say b, .pl-off > b { font-size: ${HELP.say + .04}rem; } .pl-dist { display: none; }'; document.head.append(s); })()`);
  const q = await p.eval(`(() => { const B = __plan.board, q = B.E.by.get(${HELP.pick}), r = B.rect(q), o = B.el.getBoundingClientRect(); return { x: o.left + (r.l + r.r) / 2, y: o.top + (r.t + r.b) / 2, s: B.s, S: B.S, cx: o.left + B.X(B.shift + ${HELP.at[0]}), cy: o.top + B.Y(${HELP.at[1]}) }; })()`), [dx, dy] = [HELP.by[0] * q.s, HELP.by[1] * q.S];
  await M('Moved', q.x, q.y); await M('Pressed', q.x, q.y, true); for (let i = 1; i <= 16; i++) { await M('Moved', q.x + dx * i / 16, q.y + dy * i / 16, true); await new Promise(ok => setTimeout(ok, 20)); } await new Promise(ok => setTimeout(ok, 500));
  await p.eval(`(async () => { const i = new Image(); i.src = '/assets/ui/cursor/grabbing-144.png'; await i.decode(); i.style.cssText = 'position: fixed; z-index: 99; width: 4.2rem; translate: -50% -50%; left: ${q.x + dx}px; top: ${q.y + dy}px;'; document.body.append(i); })()`);      // 사진에는 커서가 찍히지 않아서 그려 넣는다
  const [w, h] = HELP.size.map(v => v * 16), r = await p.cdp('Page.captureScreenshot', { format: 'webp', quality: +(process.env.Q || .8) * 100, clip: { x: Math.round(q.cx - w / 2), y: Math.round(q.cy - h / 2), width: w, height: h, scale: 1 } }); await M('Released', q.x + dx, q.y + dy); save('help.webp', ',' + r.data); return p;
}

const save = (name, url) => { fs.mkdirSync(OUT, { recursive: true }); const b = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'), f = path.join(OUT, name); fs.writeFileSync(f, b); console.log(f, Math.round(b.length / 1024) + 'KB'); };
if (!['land', 'men', 'help'].includes(job)) { console.log('node tools/plan-art.mjs land|men [이름 …] | help'); process.exit(2); }
const saves = fs.mkdtempSync(path.join(os.tmpdir(), 'tk-save-')), srv = await startServer(0, { saves }), V = { ...LAND, q: +(process.env.Q || .6) }, w = Math.round((V.back + V.ahead) * V.s), h = Math.round(V.z * 2 * V.s * Math.sin(PITCH * Math.PI / 180)); let page, code = 0;
const late = setTimeout(async () => { console.log('제한 시간을 넘겨 멈춤'); await page?.close(); process.exit(2); }, (+process.env.LIMIT || 420) * 1000);
if (job === 'help') { try { page = await helpPage(srv); const bad = page.logs.filter(l => ['error', 'exception', 'warning'].includes(l[0])); if (bad.length) console.log('콘솔:', JSON.stringify(bad.slice(0, 6)).slice(0, 1500)); } catch (e) { console.log('실패:', e.stack || e.message); code = 1; } }
else try {
  const names = only.length ? only : Object.keys(job === 'land' ? LANDS : WEAR), all = {}, look = () => { const bad = page?.logs.filter(l => ['error', 'exception', 'warning'].includes(l[0])) || []; if (bad.length) console.log('콘솔:\n' + bad.slice(0, 12).map(l => l[0] + ': ' + String(l[1]).slice(0, 400)).join('\n')); };
  const list = path.join(OUT, job + '.json'); try { const was = JSON.parse(fs.readFileSync(list, 'utf8')); Object.assign(all, job === 'men' ? was.wear : was.lands); } catch { /* 처음 */ }
  for (const n of names) {
    page ||= await openPage(srv.url + '/', job === 'land' ? { w, h } : { w: 1280, h: 720 }); if (!await page.until('window.__booted', 120000)) throw new Error('게임이 뜨지 않음');
    if (job === 'land') { const r = await page.eval(`(${landPage})(${JSON.stringify({ L: LANDS[n], V, P: PITCH, season: process.env.SEASON || 'summer', mood: process.env.MOOD || 'noon', seed: +(process.env.SEED || 5) })})`); save(`land-${n}.webp`, r.url); all[n] = { w: r.w, h: r.h, dye: r.dye }; console.log(n, r.w + 'x' + r.h, r.dye); look(); await page.close(); page = null; }      // 땅마다 새로 연다: 앞 전장이 남긴 것이 섞이지 않는다
    else { const [kind, faction] = WEAR[n], r = await page.eval(`(${menPage})(${JSON.stringify({ kind, faction, s: MEN, P: PITCH, DIRS, STAND, STEPS, q: +(process.env.Q || .86) })})`); save(`men-${n}.webp`, r.url); all[n] = { w: r.w, h: r.h, pace: r.pace, cells: r.cells }; console.log(n, r.w + 'x' + r.h); }
  }
  look(); fs.writeFileSync(list, JSON.stringify(job === 'men' ? { s: MEN, pitch: PITCH, dirs: DIRS, steps: STEPS, wear: all } : { ...LAND, pitch: PITCH, lands: all })); console.log(list, Math.round(fs.statSync(list).size / 1024) + 'KB');
} catch (e) { console.log('실패:', e.stack || e.message); code = 1; }
clearTimeout(late); await page?.close(); srv.close(); fs.rmSync(saves, { recursive: true, force: true }); process.exit(code);
