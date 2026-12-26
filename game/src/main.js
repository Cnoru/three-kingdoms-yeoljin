// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 게임의 뼈대: 준비 → 첫 화면 → 천하(지도, 1월, 전투, 포로) → 끝. 화면은 src/ui, 계산은 src/battle과 src/world.
import './game/net.js';
import { initKit, warmParts, useSound, toast, ask, hideTip, restTip } from './ui/kit.js';
import { initFeel, steady } from './ui/feel.js';
import { loadSettings, saveSettings, writeSave, autoSave, readSave, listSaves, files, onDisk, SLOTS, fresh as newAuto, lastWords } from './game/store.js';
import { initCursor, cursorSize } from './ui/cursor.js';
import { cover, uncover, warm as warmWipe } from './game/wipe.js';
import { alone, watchServer, watchGfx } from './game/guard.js';
import { Fight } from './game/fight.js';
import { Gfx } from './gfx/gfx.js';
import { FACTIONS, CASTLES } from './data/world.js';
import { ASSETS, LOCAL } from './root.js';
// 화면을 처음 여는 순간의 멈칫(0.2~0.5초)은 그래픽카드가 그 화면의 그리는 방식을 준비하는 시간이다. 불러오기 화면이 덮고 있는 동안 처음 화면에서 갈 수 있는 곳을 보이지 않게(0.004) 한 번씩 열어 둔다
async function dress() {
  const box = document.createElement('div'); box.setAttribute('aria-hidden', 'true'); box.style.cssText = 'position:fixed;inset:0;z-index:100;opacity:.004;overflow:hidden;contain:strict;pointer-events:none'; document.body.append(box);
  for (const [n, ms] of [['newgame', 420], ['practice', 200], ['lab', 200], ['book', 200], ['help', 200]]) try { const s = (await load(n)).open(box, ctx, { done() {} }); await steady(ms, 1200); s.close(); for (const e of document.querySelectorAll('body > .m-out')) e.remove(); } catch (e) { console.warn(e); }
  try { await (await load('january')).rehearse(box); await steady(200, 1200); } catch (e) { console.warn(e); }
  box.remove();
}
// 큰 그림은 첫 화면 전에 미리 읽고 풀어 둔다. 화면을 여는 순간에 하면 그만큼 멈춘다
const warmMap = async () => { const { have } = await import('./ui/worldink.js'); await Promise.all(['events/january', 'events/council', 'events/captive', 'events/march'].map(k => have(`${ASSETS}${k}.webp`).then(im => im?.decode?.()).catch(() => 0))); };
import { OFFICER } from './data/officers.js';

const Q = new URLSearchParams(location.search), host = document.getElementById('ui'), canvas = document.getElementById('game');
const app = window.app = { stack: [], view: null, battle: null, world: null, sound: null, settings: null, gfx: null, stage: null, fight: null };
app.seat = () => app.settings.seats[app.settings.seat];

// ── 화면 열고 닫기
// 하던 천하를 접고 다른 저장으로 갈 때, 기다리던 화면은 모두 JUMP로 끝난다. 화면이 연 화면(inner)은 그냥 닫힌 것으로 끝난다
const JUMP = Symbol('jump'), jump = slot => { app.jump = slot; for (const s of [...app.stack]) s.end(JUMP); };
const mods = {}; const load = name => mods[name] ||= import(`./ui/${name}.js`);
// 불러오기 화면이 덮고 있는 동안에는 정하는 글쇠가 뒤에서 열리는 화면에 닿지 않는다
addEventListener('keydown', e => { if (/^(Enter|NumpadEnter|Space|Escape)$/.test(e.code) && !document.getElementById('boot').classList.contains('off')) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
// 무엇 하나가 끝나지 않아도 ms만큼만 기다리고 넘어간다
const within = (p, ms) => Promise.race([p, new Promise(ok => setTimeout(ok, ms))]);
// 기다리게 할 때 한 줄로 알려 준다. 금방 끝나는 일에는 아무것도 띄우지 않는다
let waitT; const wait = msg => { clearTimeout(waitT); const b = document.getElementById('boot'); if (!msg) { b.classList.add('off'); return; } waitT = setTimeout(() => { document.getElementById('bootmsg').textContent = msg; b.classList.add('dark'); b.classList.remove('off'); }, 380); };
// 다음 화면을 먼저 열어 놓고, 그 화면이 고르게 그려지면 어둠을 걷는다
async function reveal(name, params = {}) { const p = app.open(name, params); p.catch(() => {}); await load(name); document.getElementById('boot').classList.add('thin'); await steady(); wait(''); await uncover(); return p; }
// 하던 천하를 저장해 두고 처음 화면으로 나간다
async function home() { if (!app.world || app.fight) return null; if (!await ask({ title: '처음 화면으로 나가기', text: '지금까지 한 것은 저장됨.', yes: '나가기', no: '그대로 있기', danger: true })) return null; await auto('나가기 전'); jump(null); return null; }
app.mount = async (name, params = {}) => { const m = await load(name); restTip(); const hd = await m.open(host, ctx, params), s = { name, hd, close() { const i = app.stack.indexOf(s); if (i >= 0) { app.stack.splice(i, 1); hideTip(); hd.close(); } }, end() {} }; app.stack.push(s); return new Proxy(hd, { get: (o, k) => k === 'close' ? s.close : typeof o[k] === 'function' ? o[k].bind(o) : o[k] }); };
// params.dark(고른 것)이 참이면 어둠이 이 화면을 다 덮은 다음에 치운다
app.open = async (name, params = {}, inner = false) => {
  const m = await load(name); restTip(); return new Promise((ok, no) => {
    let over = false, hd = null; const s = { name, hd: null }; const end = v => { if (over) return; over = true; queueMicrotask(async () => { hd = await hd; if (v !== JUMP && params.dark?.(v)) await cover(); const i = app.stack.indexOf(s); if (i >= 0) app.stack.splice(i, 1); restTip(); try { hd?.close(); } catch (e) { console.error(e); } if (v === JUMP) return inner ? ok(null) : no(JUMP); if (name === 'saves' && v?.slot && app.world && !app.fight) jump(v.slot); ok(v); }); }; s.end = end; app.stack.push(s);
    try { hd = m.open(host, ctx, { ...params, done: end }); Promise.resolve(hd).then(x => { s.hd = x; }, no); } catch (e) { app.stack.splice(app.stack.indexOf(s), 1); no(e); }
  });
};
const ctx = app.ctx = {
  get world() { return app.world; }, get battle() { return app.battle; }, get sound() { return app.sound; }, get settings() { return app.settings; }, get gfx() { return app.gfx; }, seat: () => app.seat(), toast, ask, open: (n, p) => n === 'home' ? home() : app.open(n, p, true),
  // 전체 화면. Esc는 게임이 쓰므로 붙잡아 둔다(길게 누르면 빠져나온다)
  get full() { return !!document.fullscreenElement; }, async fullscreen(on = !document.fullscreenElement) { try { if (on) { await document.documentElement.requestFullscreen(); await navigator.keyboard?.lock?.(['Escape', 'Tab']); } else if (document.fullscreenElement) await document.exitFullscreen(); } catch { toast('전체 화면으로 바꾸지 못함. F11 키로도 바꿀 수 있음', 'bad'); } return !!document.fullscreenElement; },
  saveSettings() { saveSettings(app.settings); applySettings(); }, saves: { list: listSaves, save: slot => writeSave(slot, snapshot()), load: readSave, lost: lostSaves },
};
function applySettings() { const s = app.settings; cursorSize(s.cursor); app.sound?.volume(s.volume); if (app.gfx && app._q !== s.quality) { app._q = s.quality; app.gfx.setQuality(s.quality); app.gfx.resize(true); } if (app.view) { app.view.opt.shake = s.shake; app.view.opt.flash = s.flash; } }

// ── 저장
function head(note) { const w = app.world, s = w.s; return { id: s.seed, lord: s.player, lordName: FACTIONS[s.player]?.lord ? OFFICER[FACTIONS[s.player].lord]?.name : '', year: s.year, month: s.month, day: s.day == null ? 0 : s.day % 30 + 1, castles: CASTLES.filter(c => !c.gate && s.castles[c.id]?.f === s.player).length, map: s.map, all: CASTLES.filter(c => !c.gate).length, note }; }
// 파일은 있는데 읽지 못해 목록(list)에서 빠진 저장의 수. 처음 화면이 한 줄로 알려 준다
async function lostSaves(list) { return [...await files()].filter(n => SLOTS.includes(n) && !list.some(x => x.slot === n)).length; }
const snapshot = (note = '') => ({ head: head(note), world: app.world.save(), battle: app.inBattle || null });
async function auto(note) { if (!app.world || app.gone) return; let ok = false; try { ok = await autoSave(snapshot(note)); } catch (e) { console.warn(e); } if (!ok && !app._noFile) { app._noFile = true; toast(onDisk() ? '저장 파일을 쓰지 못함. 게임을 껐다가 다시 켜야 함' : '브라우저에 저장하지 못함. 비밀 창이거나 저장할 자리가 모자람', 'bad'); } if (ok) app._noFile = false; }
// 창을 그냥 닫아도 지도에서 한 일이 남는다
const last = () => { const w = app.world; if (w && !app.gone && !app.fight && !['won', 'lost'].includes(w.s.phase)) try { lastWords(snapshot('창을 닫을 때')); } catch (e) { console.warn(e); } }; addEventListener('pagehide', last);
// 이 창에서 더 하지 않을 때: 저장하고 멈춘다. 뒤에 다른 창이 쓴 저장을 덮지 않는다
const leave = () => { last(); app.gone = true; app.sound?.music(null, { fade: .2 }); app.sound?.volume({ master: 0 }); };
// 다른 창으로 가면 싸움을 멈춰 둔다
addEventListener('blur', () => { if (app.view?.r && !app.fight?.modal()) app.fight?.ctl.togglePause(true); });

// ── 전투를 화면으로
async function stage() {                                              // 병사와 장수 모형, 효과는 처음 한 번만 만든다. 효과는 병사와 나란히 만들고, 무장기마다의 셰이더는 첫 화면이 열린 뒤에 마친다(gfx/fx/warm.js)
  return app._stage ||= (async () => { await (await import('./gfx/paint.js')).loadPaint(); const [{ CharSystem }, { FX }, { Battlefield }] = await Promise.all([import('./gfx/chars/index.js'), import('./gfx/fx/index.js'), import('./gfx/env/index.js')]); const fxs = app._fx ||= FX.create(app.gfx, { heightAt: () => 0, warm: false }).then(async f => (await import('./gfx/fx/warm.js')).begin(f)); fxs.catch(() => { app._fx = null; }); const solid = Q.get('body') !== '0', flat = await CharSystem.create(app.gfx, { lazy: solid }), chars = !solid ? flat : await import('./gfx/body/index.js').then(m => m.withBodies(flat, app.gfx)).catch(async e => { console.warn('3D 모델을 열지 못해 그림판으로 그려요: ' + e.message); await flat.fill(); return flat; }), fx = await fxs; await Battlefield.preload?.(); return app.stage = { chars, fx, get sound() { return app.sound; } }; })().catch(e => { app._stage = null; throw e; });
}
// 장수첩과 보물 창의 말 탄 모습도 3D 모델로 그린다
if (Q.get('body') !== '0') import('./gfx/chars/gear.js').then(m => m.useModel(async (id, look, color) => { const B = (await stage()).chars.body; return B ? (await import('./gfx/body/still.js')).still(B, id, look, color) : null; }));
// 전장에 놓인 것은 아직 숨은 것까지 셰이더를 다 만든 뒤에 가림막을 걷는다. 그러지 않으면 장수 발밑의 고리처럼 나중에 나타나는 것이 처음 보일 때 화면이 멈칫한다
async function ripen() { const g = app.gfx, r = g.renderer, back = r.getRenderTarget(); try { r.setRenderTarget(g.rt); const all = [g.scene, g.overlay].map(s => r.compileAsync(s, g.camera)); r.setRenderTarget(g.maskRT); all.push(r.compileAsync(g.mask, g.camera)); r.setRenderTarget(back); await within(Promise.all(all), 2500);
  // 만들어 두는 것만으로는 모자라다. 숨은 것과 아직 하나도 없는 것까지 한 점에 진짜로 한 번 그려 두어야 처음 나타날 때 멈칫하지 않는다
  for (const [s, t] of [[g.scene, g.rt], [g.overlay, g.rt], [g.mask, g.maskRT]]) { const was = []; s.traverse(m => { const q = m.geometry; was.push([m, m.visible, m.frustumCulled, q?.instanceCount, m.isInstancedMesh ? m.count : null]); m.visible = true; m.frustumCulled = false; if (q?.isInstancedBufferGeometry && !q.instanceCount) q.instanceCount = 1; if (m.isInstancedMesh && !m.count) m.count = 1; }); t.scissorTest = true; t.scissor.set(0, 0, 1, 1); r.setRenderTarget(t); try { r.render(s, g.camera); } finally { t.scissorTest = false; t.scissor.set(0, 0, t.width, t.height); for (const [m, v, c, n, k] of was.reverse()) { m.visible = v; m.frustumCulled = c; if (n !== undefined) m.geometry.instanceCount = n; if (k !== null) m.count = k; } } } r.setRenderTarget(back); } catch (e) { r.setRenderTarget(back); console.warn(e); } }
async function fight(battle, opt) {
  await cover(); wait('전장을 펼치는 중'); const hot = (await stage()).fx.hot?.(); for (const s of [...app.stack]) s.hd?.close?.(), app.stack.splice(app.stack.indexOf(s), 1);
  // 3분이 지나도 전장이 열리지 않으면 어두운 화면에 갇히지 않게 처음 화면으로 돌아간다. 바쁜 PC에서 시험할 때는 ?patience=초 로 늘린다
  let late = 0; const stuck = new Promise((_, no) => { late = setTimeout(() => { f.quit = 'title'; no(new Error('전장을 여는 데 너무 오래 걸림')); }, (+Q.get('patience') || 180) * 1000); }), f = app.fight = new Fight(app, battle, { ...opt, ready: async () => { await hot; await Promise.all([ripen(), f.faces()]); await steady(60, 1200); clearTimeout(late); wait(''); }, show: () => uncover() });
  let out; try { out = await Promise.race([f.run(), stuck]); if (Q.has('auto')) window.__result = out; await cover(); } finally { clearTimeout(late); f.close(); app.fight = null; } return out;
}
const mood = w => w.season();

// ── 시험 전투
async function practice(given) {
  const [{ Battle }, { practiceSetup }] = await Promise.all([import('./battle/battle.js'), import('./game/practice.js')]); const some = { dark: x => !!x }; let v = given || await app.open('practice', some);
  while (v) {
    const setup = practiceSetup(v, { seed: Q.has('seed') ? +Q.get('seed') : (Math.random() * 2 ** 31) | 0, difficulty: v.difficulty ?? app.seat().difficulty }), b = new Battle(setup); if (Q.has('auto')) b.sides[0].human = false;
    const { result, quit } = await fight(b, { practice: true, mood: v.mood || 'spring' }); if (quit || !result) return; if (result.plan) { v = { ...v, plan: result.plan, post: { ...v.post, ...result.post } }; if (app.settings.practice && !given) { Object.assign(app.settings.practice, { plan: v.plan, post: v.post }); ctx.saveSettings(); } }      // 판 사이에 고친 진도 다음 연습에 그대로
    app.sound?.music(result.winner === 0 ? 'victory' : 'defeat', { fade: .5 }); const next = await reveal('practiceend', { result, setup, dark: x => x === 'same' }); app.sound?.music('title', { fade: 1.5 }); if (next === 'change') v = await app.open('practice', some); else if (next !== 'same') return;
  }
}

// ── 전투 실험장: 레벨, 무장기, 병사를 마음대로 정해 겨룬다. 차림과 지난 결과는 settings.lab에 남는다(ui/lab.js). bare: 불러오기 화면에서 바로 열 때
async function lab(bare) {
  const [{ Battle }, L] = await Promise.all([import('./battle/battle.js'), import('./game/lab.js')]); let news = null;
  for (;;) {
    const x = await (bare || news ? reveal : app.open)('lab', { news, dark: y => !!y }); bare = false; if (!x) return; const { v, how } = x;
    for (news = null; !news;) { const b = new Battle(L.labSetup(v, Q.has('seed') ? +Q.get('seed') : (Math.random() * 2 ** 31) | 0)); if (how === 'watch' || Q.has('auto')) b.sides[0].human = false; const { quit } = await fight(b, { practice: true, lab: true, mood: v.mood || 'spring' }); if (quit === 'title') return; if (quit !== 'again') news = { v, how, tale: quit ? null : b.tale }; }
    app.sound?.music('title', { fade: 1.5 });
  }
}

// ── 천하
async function campaign(resume) {
  const w = app.world; let pending = resume; app.sound?.music('map', { fade: 2 });
  for (;;) {
    if (pending) { const p = pending; pending = null; if (await battleEvent(p.ev, p.save) === 'title') return; continue; }
    const ph = w.s.phase; if (ph === 'won' || ph === 'lost') { if (ph === 'won' && !app.loaded) await auto('통일'); app.sound?.music(ph === 'won' ? 'unify' : 'defeat', { fade: 2 }); await reveal('ending', { won: ph === 'won', lord: w.s.player, stats: w.s.tally }); return; }
    if (ph === 'captives') { await captives(w.s.captives || []); app.loaded = false; app.sound?.music('map', { fade: 2 }); continue; }
    if (ph === 'january') { if (!app.loaded) await auto('1월'); app.loaded = false; app.sound?.music('january', { fade: 1.5 }); await reveal('january', {}); app.sound?.music('map', { fade: 2 }); await auto('1월을 마치고'); continue; }
    app.loaded = false; const v = await reveal('map', {}); if (!v || v.t === 'title') { await auto('나가기 전'); return; } if (v.t === 'battle' && await battleEvent(v.ev) === 'title') return;
  }
}
async function battleEvent(ev, saved) {
  const w = app.world, onSkill = x => { const t = w.s.tally; if (!(t.best?.n >= x.n)) t.best = x; }, { Battle } = await import('./battle/battle.js'); let result, setup;
  if (saved) { let b; try { b = Battle.load(saved); } catch (e) { console.warn(e); app.inBattle = null; toast('싸우던 판을 읽지 못함. 전투 직전부터 다시 시작', 'bad'); return; } setup = { zones: b.zones }; const o = await fight(b, { ev, mood: mood(w), onSkill, onSave: j => keep(ev, j) }); if (o.quit) return 'title'; result = o.result; }
  else {
    setup = w.battleSetup(ev); await writeSave('battle', snapshot('전투 직전')); app.sound?.music('council', { fade: 1 }); const pre = await reveal('prebattle', { ev, setup, dark: x => !!x && x.mode !== 'leave' }); if (!pre || pre.mode === 'leave') { w.leaveBattle?.(ev); return; }
    const pick = { officers: pre.order, men: pre.men, plan: pre.plan, tactic: pre.tactic, post: pre.post }; setup = w.battleSetup(ev, pick); setup.difficulty = app.seat().difficulty; const S = setup.sides[0];      // 플레이어가 정한 것. 마지막으로 부른 battleSetup이 그 전투의 것이 된다
    if (pre.mode === 'auto') { await cover(); wait('장수들이 싸우는 중'); try { const { runBattleAsync } = await import('./battle/pool.js'); result = await runBattleAsync(setup); } catch (e) { console.warn(e); result = w.quickBattle(ev, pick); } } else { S.human = true; const o = await fight(new Battle(setup), { ev, mood: mood(w), onSkill, onSave: j => keep(ev, j) }); if (o.quit) { app.inBattle = null; return 'title'; } result = o.result; }
  }
  // 싸우기 전의 레벨과 경험. 결과 화면이 이번에 얻은 경험을 셈한다
  const before = Object.fromEntries(Object.entries(w.s.officers).filter(([, o]) => o.f === w.s.player).map(([id, o]) => [id, { lv: o.lv, xp: o.xp || 0 }]));
  app.inBattle = null; const out = w.applyBattle(ev, result); app.sound?.music(result.winner === 0 ? 'victory' : 'defeat', { fade: .5 }); await auto('전투를 마치고'); await reveal('result', { ev, setup, result, news: out, before }); await captives(out.captives || []); await auto('전투를 마치고'); app.sound?.music('map', { fade: 2 });
}
async function keep(ev, json) { app.inBattle = json ? { ev, save: json } : null; await auto('싸우는 중'); }
async function captives(ids) { let n = 0; for (const id of ids) { if (app.world.captiveView && !app.world.captiveView(id)?.length) continue; if (!n++) app.sound?.music('captive', { fade: 1.5 }); await reveal('captive', { id }); } }

// ── 첫 화면
async function restore(slot) { const d = await readSave(slot); if (!d?.world) { toast('저장을 읽지 못함', 'bad'); return null; } const { World } = await import('./world/world.js'); app.world = World.load(d.world); app.settings.seats.forEach((x, i) => app.world.setDifficulty(x.difficulty, i)); app.world.takeSeat(app.settings.seat); await newAuto(app.world.s.seed); app.inBattle = d.battle || null; app.loaded = true; return { resume: d.battle || null }; }
async function start() { for (;;) try { await round(); } catch (e) { if (e !== JUMP) await rescue(e); } }
// 뜻밖의 문제가 생기면 멈춰 서지 않고 처음 화면으로 돌아온다
async function rescue(e) {
  console.error(e); for (const s of [...app.stack]) { try { (await s.hd)?.close?.(); } catch { /* 이미 닫힘 */ } } app.stack.length = 0; try { app.fight?.close(); } catch { /* 이미 닫힘 */ } app.fight = null; app.view = null; app.battle = null; wait(''); await uncover(); toast('문제가 생겨 처음 화면으로 돌아옴. 저장한 내용은 그대로 있음', 'bad'); await new Promise(ok => setTimeout(ok, 600));
}
async function round() {
  {
    const to = app.jump; app.jump = null; app.world = null; app.inBattle = null; let load = null, fresh = null, v = { do: 'continue', slot: to }; if (!to) { app.sound?.music('title', { fade: 1.5 }); v = await reveal('title', { dark: x => x?.do === 'continue' }) || {}; }
    if (v.do === 'continue') load = v.slot || (await listSaves())[0]?.slot; else if (v.do === 'load') load = (await app.open('saves', { mode: 'load', dark: x => !!x?.slot }))?.slot; else if (v.do === 'new') fresh = await app.open('newgame', { dark: x => !!x }); else if (v.do === 'practice') await practice(); else if (v.do === 'lab') await lab();
    else if (v.do === 'quit') { window.close(); setTimeout(() => toast('창을 닫으면 끝남. 저장은 되어 있음'), 400); } else if (v.do) await app.open(v.do, {});
    if (fresh) {
      const { World } = await import('./world/world.js'); app.settings.seats[app.settings.seat].difficulty = fresh.difficulty ?? app.seat().difficulty; saveSettings(app.settings);
      await cover(); await newAuto(); app.loaded = false; app.world = World.create({ map: fresh.map, lord: fresh.lord, difficulty: fresh.difficulty, seats: fresh.seats, seed: (Math.random() * 2 ** 31) | 0 }); app.settings.seats.forEach((x, i) => app.world.setDifficulty(x.difficulty, i)); app.world.takeSeat(app.settings.seat); await campaign();
    } else if (load) { await cover(); const r = await restore(load); if (r) await campaign(r.resume); }
  }
}

// ── 시험용 주소. 예: ?fight=zhaoyun,guanyu:xiahoudun,xuchu&land=ford&per=2&lv=10&diff=2&auto&speed=4 / ?world=liu / ?lab
async function direct() {
  if (Q.has('lab')) { await lab(true); return; }
  if (Q.has('fight')) { const [mine = [], foe = []] = Q.get('fight').split(':').map(x => x.split(',').filter(Boolean)), all = [...mine, ...foe]; if (!mine.length || !foe.length || new Set(all).size < all.length || all.some(id => !OFFICER[id])) { toast('주소에 적힌 장수를 찾지 못해 처음 화면을 엶', 'bad'); return; } await practice({ map: Q.get('map') || undefined, mine, foe, terrain: ['hill', 'ford', 'forest', 'bridge', 'siege'].includes(Q.get('land')) ? Q.get('land') : 'plain', defend: Q.has('def'), per: +(Q.get('per') || 1), lv: +Q.get('lv') || undefined, difficulty: Q.has('diff') ? +Q.get('diff') : undefined, plan: Q.get('plan') ? { style: Q.get('plan') } : undefined, tactic: Q.get('tactic') || null, mood: Q.get('mood') || undefined, arm: Q.get('arm') || undefined, calm: Q.has('calm'), items: Q.has('items') ? Object.fromEntries(Q.get('items').split(',').map(x => x.split(':')).map(([id, l = '']) => [id, l.split('.').filter(Boolean)])) : undefined }); }
  if (Q.has('world') && (Q.has('map') || FACTIONS[Q.get('world') || 'liu']?.lord)) { const { World } = await import('./world/world.js'); app.world = World.create({ lord: Q.get('world') || 'liu', map: Q.get('map') || undefined, difficulty: +(Q.get('diff') || 1), seats: app.settings.seats.map(s => ({ name: s.name })), seed: +(Q.get('seed') || 7) }); await campaign(); }
}

// 웹에서는 처음 한 번 그림과 소리를 내려받느라 오래 걸린다. 멈춘 것으로 보이지 않게 받은 양을 알려 준다. 이미 받아 둔 것은 세지 않으므로 다음부터는 뜨지 않는다
const FIRST = 90;   // 첫 전투까지 모두 받으면 이만큼(MB)
function tellLoad(say) { let got = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) got += e.transferSize; }).observe({ type: 'resource', buffered: true }); return setInterval(() => { if (got > 3e6) say(`처음 한 번만 내려받는 중 · ${Math.min(FIRST, Math.round(got / 1e6))}MB / 약 ${FIRST}MB`); }, 300); }

// ── 준비와 매 프레임
async function boot() {
  app.settings = await loadSettings(); initCursor(app.settings.cursor); const kit = initKit(); /* 가림막 뒤에서 미리 열어 볼 창들도 여기서 한꺼번에 부른다. 하나씩 부르면 첫 화면이 5초 넘게 늦다 */ for (const n of ['title', 'newgame', 'practice', 'lab', 'book', 'help', 'january']) load(n).catch(() => { delete mods[n]; }); initFeel(host, null, app.settings); app.gfx = new Gfx(canvas, { quality: app.settings.quality }); app._q = app.settings.quality;
  try { const { Sound } = await import('./audio/sound.js'); app.sound = await Sound.create(); useSound(app.sound); app.sound.volume(app.settings.volume); const wake = () => { app.sound.resume(); removeEventListener('pointerdown', wake, true); removeEventListener('keydown', wake, true); }; addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true); app.sound.resume(); } catch (e) { console.warn('소리 없이 시작해요', e); }
  let was = performance.now(), bad = 0; const loop = now => { requestAnimationFrame(loop); if (app.gone) return; const dt = Math.min(.1, (now - was) / 1000); was = now; try { const v = app.view; if (v) { app.fight?.tick(dt); v.update(dt); app.gfx.render(dt); } for (const s of app.stack) s.hd?.update?.(dt); bad = 0; } catch (e) { if (app._err !== e.message) { app._err = e.message; console.error(e); } if (++bad === 90 && app.fight) { app.fight.stop('title'); toast('문제가 생겨 처음 화면으로 돌아옴. 저장한 내용은 그대로 있음', 'bad'); } } }; requestAnimationFrame(loop);
  watchServer(() => { if (app.view?.r) app.fight?.ctl.togglePause(true); }); watchGfx(canvas, () => { leave(); wait('화면을 다시 켜는 중'); });
  // 병사와 말을 만드는 일은 오래 걸린다. 지도가 움직이는 동안 하면 화면이 끊기므로 첫 화면을 열기 전에 다 해 둔다
  const say = t => { const m = document.getElementById('bootmsg'); if (m) m.textContent = t; }; say('병사들을 불러 모으는 중'); const told = LOCAL ? 0 : tellLoad(say); await new Promise(ok => requestAnimationFrame(() => setTimeout(ok, 0))); warmWipe(); await within(kit, 12000); const parts = warmParts().then(() => (Q.has('fight') || Q.has('world') || Q.has('lab') ? 0 : dress())).catch(e => console.warn(e)); await within(warmMap().catch(() => 0), 10000); await within(stage().then(s => s.chars.body && import('./gfx/body/still.js').then(m => m.warm(s.chars.body))).catch(e => console.warn(e)), 40000); await within(parts, 10000); clearInterval(told); say(''); try { sessionStorage.removeItem('again'); } catch { /* 비밀 창 */ }
  // 불러오기 화면은 첫 화면이 다 그려진 뒤에 reveal이 걷는다. 다른 창이 열려 있어 물어볼 때는 먼저 걷는다
  window.__booted = 1; const late = setTimeout(() => wait(''), 900); setTimeout(() => { (1234).toLocaleString('ko-KR'); const map = () => (app.fight ? setTimeout(map, 1000) : load('map').catch(() => { delete mods.map; })); map(); for (const n of ['january', 'prebattle', 'planpage', 'arts', 'pick', 'hud', 'result', 'captive', 'ending', 'saves', 'settings', 'help', 'book', 'news', 'march', 'castle']) load(n).catch(() => { delete mods[n]; }); load('newgame').then(m => m.warm?.()).catch(e => console.warn(e)); }, 1500); if (!await alone(leave)) return; clearTimeout(late); if (Q.has('fight') || Q.has('world') || Q.has('lab')) await direct().catch(e => e === JUMP ? 0 : rescue(e)); await start();
}
if (Q.has('compare')) import('./game/compare.js').then(m => m.compare(app));      // 시험판에만: F2로 지금 그림과 3D 모델을 번갈아 본다
addEventListener('contextmenu', e => e.preventDefault()); addEventListener('dragstart', e => e.preventDefault());
boot().catch(e => { console.error(e); const m = document.getElementById('bootmsg'); if (m) m.textContent = app.gfx ? '시작하지 못함. 창을 닫고 게임을 다시 켜야 함' : '그래픽 장치를 쓸 수 없어 시작하지 못함. 컴퓨터를 다시 켠 뒤 한 번 더 시도'; });
export { app };
