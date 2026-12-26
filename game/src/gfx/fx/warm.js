// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 무장기 그림의 셰이더 150여 가지를 첫 화면 앞에서 다 기다리지 않는다. 첫 화면이 열린 뒤에 뒤에서 몇 가지씩 만들고, 그 전에 싸움을 열면 남은 것을 한꺼번에 만든다.
//   fx = await FX.create(gfx, { heightAt, warm: false }).then(begin)      불러오기 화면에서. 알갱이, 화살, 번개처럼 늘 쓰는 것만 다 만들고 돌아온다
//   const hot = fx.hot(); ... await hot                                   싸움을 여는 동안. 이미 끝났으면 바로 지나간다
// 한 가지에 드는 시간: 넘기기 5~7ms(이 창), 만들기 0.1~0.3초(브라우저의 일꾼), 처음 그리기 25ms(길면 0.4초). 처음 그릴 때 드는 것은 그래픽 카드 드라이버가 마저 만드는 일이라, 다 만들고 8초를 둔 뒤에 그린다. 그러면 대개 2~16ms로 주는데, 30~60ms가 자주 나온 판도 있었다(까닭은 모름). 그래서 오래 걸린 다음에는 잠깐 쉰다. fx.heat { all, left }가 남은 가짓수를 알려 준다.
// 불러오기 화면 뒤에서 미리 넘겨 보았더니 그사이 파일 읽기가 1초에 100개에서 25개로 느려져 첫 화면이 3초 늦었다. 그래서 첫 화면이 열릴 때까지는 아무것도 하지 않는다.
import * as THREE from 'three';

const nap = ms => new Promise(ok => setTimeout(ok, ms)), frame = () => new Promise(ok => { const t = setTimeout(go, 100), id = requestAnimationFrame(go); function go() { clearTimeout(t); cancelAnimationFrame(id); ok(); } });      // 창이 가려져 프레임이 돌지 않아도 이어진다
const open = () => { const b = document.getElementById('boot'); return !b || b.classList.contains('off'); }, cores = navigator.hardwareConcurrency || 8;
let hand = 0; for (const n of ['pointermove', 'pointerdown', 'wheel', 'keydown']) addEventListener(n, () => { hand = performance.now(); }, { capture: true, passive: true });      // 사람이 마지막으로 손을 움직인 때

// side: 첫 화면 뒤에서 함께 만들게 둘 가짓수(많으면 느린 PC에서 화면이 무거워진다), after: 첫 화면이 열리고 이만큼(ms) 뒤에 시작한다(여는 연출이 끝난 다음)
export async function begin(fx, { side = Math.max(1, Math.min(3, cores / 5 | 0)), after = 3000 } = {}) {
  const { gfx, P } = fx, r = gfx.renderer, list = P.list, todo = [...P.kinds.values()], wait = [], S = fx.heat = { all: todo.length, left: todo.length, at: {} };
  if (!r.extensions.has('KHR_parallel_shader_compile')) { await fx.warm(); fx.clear(); S.left = 0; fx.hot = async () => {}; return fx; }      // 뒤에서 만들 수 없는 그래픽 장치에서는 예전처럼 여기서 다 만든다
  // 그릴 판은 전장과 같은 꼴(빛의 깊이, 겹)로 작게 하나 둔다. 꼴이 다르면 드라이버가 전장에서 다시 만든다
  const cam = new THREE.PerspectiveCamera(27, 16 / 9, 1, 900), rt = new THREE.WebGLRenderTarget(64, 36, { type: THREE.HalfFloatType, samples: gfx.rt.samples, depthBuffer: true }), on = f => { const was = r.getRenderTarget(); r.setRenderTarget(rt); try { f(); } catch (e) { console.warn(e); } finally { r.setRenderTarget(was); } };
  cam.position.set(0, 24, 40); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  const give = () => { const L = todo.shift(); on(() => { for (const q of L) r.compile(q.mesh, cam); }); wait.push({ L, t: 0 }); }, ripe = w => w.t ||= (r.properties.get(w.L[0].mesh.material).currentProgram?.isReady() ?? true) ? performance.now() : 0;      // t: 다 만들어진 때
  // 같은 셰이더를 쓰는 벌은 하나만 그려 보면 된다. 그림이 빈 것에는 아무 그림이나 물려 둔다
  const draw = i => { const [{ L }] = wait.splice(i, 1); S.left--; on(() => { for (const { name, u } of L) if (u.uMap && !u.uMap.value) u.uMap.value = name === 'banner' ? fx.glyph : fx.pic.dragon[0]?.t || fx.glyph; const q = L[0]; if (q.busy) return; q.at(0, 0, 1, 0, 0, 0, 1, 1).P(1, 1, 1, 1).Q(1, 1, 1, 1).t(.1); q.mesh.visible = true; try { r.render(q.mesh, cam); } finally { q.mesh.visible = false; q.t(0); } }); };
  let hurry = false, wake = () => {}, done, last = 0; const all = new Promise(ok => { done = ok; }), rest = ms => Promise.race([nap(ms), new Promise(ok => { wake = ok; })]); fx.hot = () => { hurry = true; wake(); return S.left ? Promise.race([all, nap(30000).then(() => { hurry = false; })]) : all; };      // 드라이버가 끝내 답하지 않아도 싸움은 열린다. 그때 남은 것은 싸움이 끝난 뒤에 한다
  (async () => {
    while (S.left) {
      const t = performance.now(), more = () => performance.now() - t < 10;
      if (hurry) { const room = () => todo.length && wait.length < cores + 2; while (room() && more()) give(); for (let i = 0; i < wait.length && more();) if (ripe(wait[i])) draw(i); else i++; await nap(room() ? 0 : 6); continue; }      // 싸움을 기다리는 중. 기다림을 알리는 글이 멈추지 않게 조금씩 쉰다
      if (!open()) { await rest(200); continue; } if (!S.at.open) { S.at.open = t; await rest(after); continue; } if (globalThis.app?.view) { await rest(500); continue; }      // 불러오는 동안, 첫 화면의 여는 연출과 싸우는 동안에는 쉰다
      const i = wait.findIndex(w => ripe(w) && t - w.t > 8000), calm = t - hand > 350 || t - last > 250;      // 사람이 손을 움직이는 동안에는 드물게 그린다
      if (i >= 0 && calm) { draw(i); last = t; await frame(); if (performance.now() - t > 30) await rest(400); } else { if (todo.length && wait.filter(w => !w.t).length < side) give(); await frame(); }      // 화면이 기다렸으면 드라이버가 아직 바쁜 것이니 조금 쉰다
    }
    S.at.end = performance.now(); rt.dispose(); done();
  })().catch(e => { console.warn(e); done(); });
  for (const q of list) gfx.scene.remove(q.mesh); P.list = []; try { await fx.warm(); } finally { P.list = list; for (const q of list) gfx.scene.add(q.mesh); } fx.clear(); return fx;
}
