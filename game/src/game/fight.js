// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 전투 한 번을 처음부터 끝까지 이끈다: 장수 고르기 → 한 판 → 결과 → 다음 장수 … 그리고 키보드와 마우스.
// 장수를 모는 규칙(롤의 조작)은 control.js에, 찍은 자리를 찾고 보여 주는 일은 gfx/command.js에 있다. 여기는 진짜 키와 마우스를 이어 준다.
import { BattleView } from '../gfx/battleview.js';
import { ask, sfx, toast, portraitUrl } from '../ui/kit.js';
import { loadImg } from '../ui/hud-parts.js';
import { BasicBrain } from '../battle/brain.js';
import { Mind } from '../battle/mind.js';
import { Commander } from '../battle/ai.js';
import { Plain } from '../battle/lab.js';
import { TALLNESS } from '../gfx/chars/index.js';
import { GU } from '../gfx/paint.js';
import { TICK } from '../battle/const.js';
import { OFFICER } from '../data/officers.js';
import { CASTLE } from '../data/world.js';
import { SKILLS, artOf } from '../data/skills.js';
import { Control, aimOf, panOf, rimOf, exitOf } from './control.js';
import { Hands } from './hands.js';
import { SLOW_KEYS, saveSettings } from './store.js';

const ORDER_KEYS = ['hold', 'advance', 'charge', 'retreat', 'scatter'], SLOW_CMDS = ['scatter', 'gather', 'open', 'front', 'withdraw'], PICKS = { first: 0, second: 1 }, LOOKS = ['first', 'second', 'lock', 'slow', 'speed'], ARROWS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
const BUTTONS = 'button, a, label, input, select, textarea, [role=button], .panel, .win, .nohit, .card', NOSLOT = { id: null, fill: 0, left: 0, cost: 0, ready: false, lack: 'none' };
const REAL = 'button, a, label, input, select, textarea, [role=button], .card, .h-map';      // 화면 끝에 붙은 단추 위에 커서가 쉬는 동안에는 화면을 밀지 않는다
const LED = { hold: Infinity, retreat: 20 }, LEND = 10;    // 병사에게 내린 명령은 이만큼(초) 지켜진다. 그 뒤로 새 명령이 없으면 부장이 다시 이끈다. 버티라고 했으면 다음 명령까지 그 자리를 지킨다(시키지 않았는데 뛰쳐나가지 않는다). 물러나라는 명령은 조금 더 오래 지킨다
const AFTER = 30;  // 큰 무장기를 벼르는 것을 보고 흩어졌으면, 떨어지고 이만큼(tick) 뒤에 저절로 다시 모인다
// 병사들이 흩어져 있나. 아직 전해지지 않은 명령까지 셈에 넣는다: 누른 순간 단추가 바뀌고, 곧바로 한 번 더 누르면 되돌아가게
const wideOf = r => !!r && r.squads[0].some(S => { if (!(S.n > 0) || S.exit) return false; const p = S.pend.filter(q => q.cmd === 'scatter' || q.cmd === 'close' || q.cmd === 'charge').pop(); return p ? p.cmd === 'scatter' : S.mod === 'scatter'; });
const HAND = 3;    // 알아서 싸우던 장수라도 내가 누른 무장기는 이만큼(초) 커서를 따라간다
const RIM = 5, DWELL = .07;  // 화면 끝에서 이만큼(px) 안에 커서가 이만큼(초) 머물면 그쪽을 본다. 창 밖으로 넘어간 커서도 똑같이 친다. 스쳐 지나갈 때 장수를 놓치지 않게 잠깐 기다린다
const GRAZE = .18, PACE = .85;  // 따라보는 동안 이만큼(초)도 밀지 않고 커서가 끝을 떠나면 스친 것으로 치고 장수에게 돌아간다. 미는 빠르기(카메라 거리의 배, 1초에): 화면의 가로가 거리의 .853배이니 1초에 화면 하나
// 전투 중에 브라우저가 가로채면 곤란한 키. 롤에서는 F1~F5와 Alt와 Ctrl+Q W E R을 자주 누르는데, 브라우저에서는 새로 고침, 창 닫기, 도움말이 된다
const GUARD = /^(F([1-9]|10)|Alt(Left|Right)|Browser\w+)$/;

// 전군 철수를 한 번 더 묻는 글
const inDoor = F => !!CASTLE[F.opt.ev?.castle]?.gate;      // 관문을 지키는 싸움. 관문은 성의 수에 들지 않는다
const lastCastle = F => { const s = F.opt.ev && F.app.world?.s; return !!s && !inDoor(F) && Object.entries(s.castles).filter(([id, c]) => c.f === s.player && !CASTLE[id].gate).length < 2; };
const giveUpAsk = F => ({ title: '전군 철수', text: F.b.kind !== 'siege' || F.b.attacker !== 1 ? '전투에서 짐. 싸우던 장수와 병사는 진영 끝까지 달려야 빠져나감. 쫓기다 쓰러질 수도 있음.' : lastCastle(F) ? '마지막 성. 내주면 이야기가 여기서 끝남.' : `전투에서 지고 ${inDoor(F) ? '관문을' : '성을'} 내줌. 싸우던 장수는 진영 끝까지 달려야 빠져나가고, 병사는 많이 흩어짐.`, yes: '전군 철수', no: '계속 싸우기', danger: true });

export class Fight {
  // opt: { ev, mood, resume, onSave(battleJson), onSkill({who, skill, n}) 내가 쓴 무장기가 쓰러뜨린 수 }
  constructor(app, battle, opt = {}) { this.app = app; this.b = battle; this.opt = opt; if (opt.ev) battle.hunt = opt.ev.hunt; this.quit = null; this.last = null; this.mouse = { x: innerWidth / 2, y: innerHeight / 2, field: false, inside: false, out: null, ui: false, moved: false }; this.pan = { up: 0, down: 0, left: 0, right: 0, x: 0, y: 0 }; this.k = 0; this.mate = new BasicBrain(1); this.led = false; this.hands = new Hands(); this.sent = []; this.gaze = []; this.rimT = this.pushT = 0; this.loose = false; this.said = { cmd: null, at: 0 }; this.hand = new Control(this.makeIo()); this.makeCtl(); }
  // 두 명이 함께 싸울 때 지금 고른 장수. 고른 장수가 쓰러지면 남은 장수가 저절로 골라진다
  me() { const L = this.view?.r?.off?.[0]; if (!L) return null; if (!L[this.k] || L[this.k].out) { const j = L.findIndex(o => !o.out); if (j >= 0 && j !== this.k) this.who(j); } return L[this.k] || L[0]; }
  // 고르는 손만 옮긴다. 앞의 장수는 시킨 일을 마저 하고(hands.js), 둘러보던 화면은 그대로 둔다
  who(k) { const v = this.view, o = v?.r?.off?.[0]?.[k]; if (!o || o.out || o.absent) return false; this.k = v.k = k; this.hand.turn(); if (v.lock !== false) v.follow?.(); return true; }
  // 1과 2, 얼굴, 화면 끝의 표시: 그 장수를 고르고 카메라도 그에게 돌아간다. 이미 고른 장수면 카메라만 돌아간다. 없거나 쓰러진 장수의 키는 아무 일도 하지 않는다
  take(k) { const v = this.view, o = v?.r?.off?.[0]?.[k], now = k !== this.k, back = v?.lock === false; if (now ? !this.who(k) : !o || o.out) return false; this.loose = false; if (back) this.back(); if (now || back) sfx('ui-toggle'); this.hud?.event?.({ t: 'choose', k, now, back }); return true; }
  // 장수 하나의 알아서 싸우기를 켜고 끈다. 켜면 하던 일을 놓고 스스로 싸우고, 끄면 그 자리에 선다(막 시킨 일이 있으면 그 일을 한다)
  self(o, on) { const r = this.view?.r; if (!r || !this.hands.set(o, on)) return false; this.sent[o.k] = null; this.hands.told.add(o.id); if (on) r.command(0, null, o.k); else if (!o.driven) r.command(0, { t: 'stop' }, o.k); return true; }

  // 실험장의 '지켜보기'인가. 두 편 모두 스스로 싸우고 손으로 하는 것은 보는 일(LOOKS)뿐이다. 명령을 고르면 그렇다고 답한다
  get watched() { return this.b.sides[0].human === false; }
  only() { this.hud?.event?.({ t: 'watching' }); }

  async run() {
    const { app, b, opt } = this; app.battle = b;
    this.view = await BattleView.create(app.gfx, app.stage, b, { mood: opt.mood, shake: app.settings.shake, flash: app.settings.flash, dist: app.settings.dist, hooks: { busy: () => !!this.hud?.vs, event: e => this.onEvent(e), after: () => this.onAfter?.(), begin: () => this.hud?.event?.({ t: 'begin' }), gate: () => this.hud?.event?.({ t: 'gate' }) } });
    if (this.quit) { this.view.dispose(); return { result: null, quit: this.quit }; } app.view = this.view; this.hud = await app.mount('hud', { battle: b, ctl: this.ctl }); if (opt.lab) this.bar = await app.mount('labbar', { battle: b, ...this.ctl.lab }); this.bind(); app.sound?.music(tune(b), { fade: 1.5 });
    try {
      while (!b.result && !this.quit) { if (b.phase === 'pick') { await this.choose(); if (this.quit || b.result) break; if (!opt.practice) b.difficulty = app.seat().difficulty; b.begin(); } await this.bout(); if (!this.quit && !b.result) await opt.onSave?.(b.save()); }      // 끝난 전투는 결과를 천하에 적은 다음에 저장한다
    } finally { this.unbind(); }
    if (b.result) b.result.post = Object.fromEntries(b.sides[0].officers.map(o => [o.id, o.post]));      // 다음 전투에서도 그 자리에 선다(world/stand.js)
    return { result: b.result, quit: this.quit };
  }
  // 가림막은 첫 판의 군대가 다 놓이고 화면이 고르게 그려진 뒤에 걷는다(main.js의 ready와 show). 그동안 군대는 제자리에서 기다린다
  // held는 이 동안에만 참이다: 참이면 군대가 들어오지 않고(tick) 아래 줄도 나오지 않는다(hud.js)
  async ripe() { if (this.open) return; this.open = true; this.held = true; await this.opt.ready?.(); this.held = false; }
  // 첫 판에 나서는 장수들의 초상을 가림막을 걷기 전에 풀어 둔다: 맞붙기 화면에 빈 액자가 뜨지 않게. 1.5초를 넘게 기다리지는 않는다
  faces() { const b = this.b, ids = b.sides.flatMap((s, t) => (b.round?.off[t] || s.officers.slice(0, b.per || 1)).map(o => o.id)); return Promise.race([Promise.all(ids.flatMap(id => [18, 5.6].map(w => loadImg(portraitUrl(id, w))))), new Promise(ok => setTimeout(ok, 1500))]); }
  close() { this.unbind(); this.bar?.close(); this.hud?.close(); this.view?.dispose(); if (this.app.view === this.view) this.app.view = null; this.app.battle = null; }

  // 나설 장수 고르기. 이긴 쪽이 먼저 정한다(차례는 Battle이 알려 준다)
  async choose() {
    const b = this.b; let guard = 0; if (this.gaveUp && !b.result) { b.end(1, 'withdraw'); return; }
    for (let t = b.turn(); t !== null && t !== undefined && !this.quit && guard++ < 6; t = b.turn()) {
      if (t === 1 || !b.sides[0].human || this.ctl.autoplay) { b.autoChoose(t); continue; }
      if (!b.no && b.order0 !== false && !this.last) { b.choose(0, 0, b.per > 1 ? 1 : undefined); continue; }        // 첫 판은 전투 전에 정한 차례대로
      if (!this.open) { await this.ripe(); await this.opt.show?.(); if (this.quit) return; } this.ctl.togglePause(false); const v = await this.app.open('pick', { battle: b, last: this.last, ctl: this.ctl, lead: this.lastLed, seats: this.seats }); if (this.quit) return; if (v?.withdraw) { b.end(1, 'withdraw'); return; } if (v?.plan) b.setPlan?.(0, v.plan); for (const i in v?.post || {}) b.setPost?.(0, +i, v.post[i]); if (v && v.i != null) b.choose(0, v.i, v.j); else b.autoChoose(0);
    }
  }
  async bout() {
    const { view, b, hud } = this; this.k = view.k = Math.max(0, b.round.off[0].findIndex(o => o.id === this.lastLed)); this.sent = []; this.gaze = []; this.hands.told.clear(); view.lock = !this.loose; this.lead(b.round); this.heads(b); view.enter(b.round); this.hold(b.round); const first = !this.open; if (first) { await this.ripe(); if (this.quit) return; } hud?.event?.({ t: 'enter', round: b.round, no: b.no }); if (first) { await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))); this.opt.show?.(); } this.hand.reset(); this.gave = this.wide = this.soon = false; this.closeAt = 0; this.mouse.moved = false; this.mouse.out = null;      // 커서를 한 번 움직인 다음부터 화면 끝을 듣는다: 창 밖이나 끝에 쉬던 커서가 시작하자마자 화면을 밀지 않는다
    await new Promise(ok => { this.onAfter = ok; }); this.onAfter = null; view.aim = null; if (this.quit) return;
    this.lastLed = b.round?.off?.[0]?.[this.k]?.id; this.seats = b.round?.off?.[0]?.map(o => o.id); this.last = b.finish(); hud?.event?.({ t: 'finish', ...this.last }); view.leave(); await new Promise(ok => setTimeout(ok, view.gateT > 0 ? view.gateT * 1000 - 50 : b.result ? 500 : 250));
  }
  // 첫 tick부터 두 장수를 붙들어 둔다. 알아서 싸우기를 켠 장수와, 실험장에서 서 있기만 하라고 한 장수는 두고
  hold(r) { if (!this.watched) this.hands.hold(r, this.k, !!this.b.lab?.still?.[0]); }
  stop(why) { this.heads(null); this.quit = why; this.onAfter?.(); for (const s of [...this.app.stack].reverse()) if (s.name === 'pick') s.end(null); }

  // ── 모는 손(control.js)이 부르는 것
  makeIo() {
    const F = this, V = () => F.view, me = () => F.me(), r = () => F.view?.r;
    return {
      me, now: () => performance.now(), sec: () => (r()?.tick || 0) * TICK, sound: n => sfx(n),
      state: () => { const v = V(); return !v?.r || v.paused || v.r.over || F.b.sides[0].human === false || F.modal() ? null : v.mode === 'fight' || v.mode === 'enter' ? v.mode : null; },
      pick: (x, y) => V().cmd.pick(x, y), ground: (x, y) => V().cmd.ground(x, y), aim: (x, y, i) => F.aimed(x, y, i), auto: () => F.watched || F.hands.on(me()), self: on => F.self(me(), on),
      command: (c, quiet, o = me()) => { if (!F.send(c, quiet, o)) return false; F.hands.told.add(o.id); if (c.t === 'stop') return true; if (c.t !== 'dash') { F.hands.gave(o); F.along(); } const t = c.t === 'attack' ? (c.o != null ? r().off[1][c.o] : r().sqs.find(s => s.id === c.s)) : c; if (t && V().mode === 'fight' && !(c.t === 'attack' && o.aimAt)) V().cmd.kick(o, t.x ?? t.cx, t.z ?? t.cz); return true; },
      cast: (i, x, z, o = me()) => { if (!o || !r().cast(0, i, x, z, o.k)) return false; F.hands.told.add(o.id); F.gaze[o.k] = { x, z, t: r().tick + HAND / TICK }; if (o.cmd?.t === 'skill') { F.sent[o.k] = o.cmd; const q = r().off[1][o.cmd.o]; if (q) V().cmd.kick(o, q.x, q.z); } return true; }, slot: (i, o) => F.slot(i, o), dash: o => F.dashSlot(o),
      mark: (kind, h, soft) => { const c = me()?.cmd; if (h.o == null && h.s == null && c?.x != null) { h.x = c.x; h.z = c.z; } V().cmd.show(kind, h, soft); if (!soft) F.tick1(kind === 'go' ? 'ui-step' : 'ui-press', kind === 'go' ? .55 : .8); },
      there: k => { const q = r()?.off[1][k]; return !!q && !q.out && !(r().tick < q.hideT); },
      deny: (i, q) => { if (i === 'dash') { sfx('ui-deny'); V().noDash = 1; F.hud?.event?.({ t: 'nodash', sec: Math.max(1, Math.ceil(q.left)) }); return; } sfx('ui-deny'); F.hud?.deny?.(i, q?.lack || (q?.ready ? 'far' : 'none'), q?.left || 0); },
      event: e => F.hud?.event?.(e),
    };
  }
  // 롤을 하는 손은 1초에 네댓 번 찍는다. 잇달아 찍을 때는 소리가 점점 작아져서 귀찮지 않게
  tick1(name, gain) { const t = performance.now(), d = t - (this.sndT || 0); if (d < 90) return; this.sndT = t; this.sndK = d < 450 ? Math.max(.35, (this.sndK ?? 1) * .75) : 1; sfx(name, { gain: gain * this.sndK }); }
  // 엔진에 명령한다. 받아들였으면 참. 알아서 싸우던 장수의 돌진만은 그의 머리가 한 것처럼 보낸다: 돌진한 다음 하던 대로 스스로 싸운다
  send(c, quiet, o = this.me()) { const r = this.view?.r; if (!r || r.over || !o) return false; if (r.command(0, c, o.k, c.t === 'dash' && this.hands.on(o))) return true; const t = performance.now(); if (!quiet && c.t !== 'dash' && t - (this.noAt || 0) > 700) { this.noAt = t; if (o.flight >= 0) this.hud?.event?.({ t: 'noorder', cmd: 'retreat', quit: !!r.quit?.[0], flee: true }); else sfx('ui-deny'); } return false; }      // 들을 수 없는 명령이면 낮은 소리로 알린다

  // 무장기 자리와 돌진 자리
  shape(i) { const o = this.me(); return (o?.arts?.[i] && o.sk?.[i]?.shape) || artOf(o?.skills?.[i], Math.max(1, o?.arts?.[i] || 1))?.shape; }      // 엔진이 판을 열며 재어 둔 것(o.sk)이 실제로 맞는 넓이다. 아직 안 배웠으면 자료의 값
  // 장수가 지금 보는 곳. 한 발씩 잇달아 나가는 무장기는 나갈 때마다 엔진이 이 자리를 다시 읽는다(o.look). 고른 장수는 커서 아래의 땅을 보고, 다른 장수를 고르면 마지막으로 겨눈 곳을 그대로 본다
  // 알아서 싸우는 장수에게는 비워 두어 엔진이 고르게 하되, 내가 누른 무장기를 쓰는 동안(HAND)은 커서를 따라간다
  eyes(r, me) {
    for (const o of r.off[0]) { const g = this.gaze[o.k], on = !!g && !o.out && (!this.hands.on(o) || r.tick < g.t); if (on && o === me && this.mouse.field) { const p = this.view.cmd.aimed(this.mouse.x, this.mouse.y, 1.1); g.x = p.x; g.z = p.z; } o.look = on ? g : null; }
  }
  aimed(x, y, i) { return this.view.cmd.aimed(x, y, i != null && aimOf(this.shape(i)) === 'ahead' ? 1.1 : 0); }
  slot(i, o = this.me()) { const q = o?.slot(i); if (!q) return NOSLOT; q.short = q.cost - o.mp; return q; }
  dashSlot(o = this.me()) { const r = this.view?.r, s = this._ds ||= { fill: 1, left: 0, ready: true }; if (!o || !r) return null; const n = Math.max(0, o.dashCd - r.tick), all = Math.max(1, o.dashCd - o.dashT); s.left = n * TICK; s.fill = Math.max(0, 1 - n / all); s.ready = n <= 0; s.busy = o.busy; return s; }

  // 화면(HUD)과 키보드가 함께 쓰는 손잡이
  makeCtl() {
    const F = this, H = this.hand, v = () => F.view, r = () => F.view?.mode === 'fight' ? F.view.r : null;
    this.ctl = {
      autoplay: false, get speed() { return v()?.speed ?? 1; }, get paused() { return !!v()?.paused; }, get held() { return !!F.held || !F.open; }, get slow() { return !!v()?.slow; }, get fighting() { return !!r(); }, get practice() { return !!F.opt.practice; }, lab: F.opt.lab ? { again: () => F.stop('again'), back: () => F.stop('lab') } : null, get who() { return F.k; }, get watched() { return F.watched; }, get wide() { return F.soon ? F.wide : wideOf(r()); }, get soon() { return F.soon; }, setWho: k => F.take(k), autoOf: k => F.watched || F.hands.on(v()?.r?.off?.[0]?.[k]), setAuto: (k, on) => F.self(v()?.r?.off?.[0]?.[k], on), waits: k => !F.watched && F.hands.waits(v()?.r?.off?.[0]?.[k]),
      get armed() { return H.armed; }, get aiming() { return H.aiming; }, get byMouse() { return H.aim?.t === 'skill' ? !H.aim.key : H.aim?.t === 'dash'; }, get auto() { return H.auto; }, get driving() { return !H.auto; }, slot: i => F.slot(i), get dash() { return F.dashSlot(); },
      press: a => { if (a in PICKS) F.take(PICKS[a]); else if (a === 'lock') F.lock(); else if (ORDER_KEYS.includes(a)) F.ctl.order(a); else if (a === 'pause') F.ctl.togglePause(); else if (F.watched) F.only(); else if (!v()?.paused) H.press(a); }, cast: i => F.ctl.press('skill' + (i + 1)),
      get locked() { return v()?.lock !== false || F.pushT > 0; }, lookAt: (x, z) => v()?.lookAt?.(x, z), go: F.watched ? null : (x, z) => H.send({ t: 'move', x, z }, { x, z, o: null, s: null }),
      order: async c => { if (F.watched) return F.only(); if (c === 'withdraw') return F.withdraw(); const R = r(); if (!R || v().paused) return; if (c !== 'retreat' && F.bare(R)) F.hud?.event?.({ t: 'order', team: 0, cmd: c }); else if (!(c === 'scatter' ? F.spread(R) : F.give(R, c)) && !R.shut?.[0]) F.hud?.event?.({ t: 'noorder', cmd: c, quit: !!R.quit?.[0] }); },      // 명령의 소리와 표시는 엔진이 돌려주는 order 사건이 맡는다. 들을 병사가 없으면 까닭만 말한다
      setSpeed: n => { if (v()) v().speed = n; }, setSlow: on => { if (v() && !!on !== v().slow) { v().slow = !!on && !!r() && !v().paused; } },
      togglePause: on => { if (!v()) return; v().paused = on ?? !v().paused; if (v().paused) { v().slow = false; H.drop(); } },
      toScreen: (x, y, z) => F.app.gfx.toScreen(x + (v()?.r ? v().x0 : 0), y, z, {}), withdraw: () => F.withdraw(), sure: () => ask(giveUpAsk(F)), quit: () => F.stop('title'),
      officerAt: (t, k = 0) => { const o = F.view?.r?.off?.[t]?.[k], a = o && F.view.oa.get(o.id); return a && a.y != null ? F.app.gfx.toScreen(a.x, a.y + (TALLNESS.off + .55) * GU.uStretch.value, a.z, {}) : null; },
    };
  }
  // 명령 하나를 보낸다. 흩어지라고 해 두었으면 새 명령 뒤에 흩어지기를 다시 붙인다: 버티든 나아가든 흩어진 채 싸운다. 돌격하면 끝난다(뭉쳐서 부딪쳐야 세다)
  give(R, c) { const rush = R.rush?.[0]; if (!R.order(0, c)) return false; if (c === 'charge') this.wide = this.soon = false; else if (this.wide && !rush) this.hush(R, 'scatter'); return true; }
  hush(R, c) { const n = R.ev.length; R.order(0, c); for (let i = n; i < R.ev.length; i++) if (R.ev[i].t === 'order') R.ev[i].t = 'quiet'; }      // 말도 소리도 없이 전하는 명령. 사건의 이름을 바꿔 두어 소리와 그림은 모르고 지나간다
  // 흩어지기는 켜고 끄는 단추다. 적이 큰 무장기를 벼르는 동안 켰으면 떨어진 다음 저절로 모이고, 그 밖에는 다시 누르거나 돌격할 때까지 이어진다. 돌격한 직후에는 여기서 들고 있다가(soon) 돌격이 풀릴 때 전한다: 미뤄 둔 다른 명령을 지우지 않게
  // 아직 명령을 내리지 않았으면 병사들이 알아서 먼저 흩어지기도 한다. 벼르는 동안의 B는 언제나 '흩어져라'다: 이미 흩어졌으면 그대로 두고 손에 넘겨받는다
  spread(R) {
    const rush = R.rush?.[0], on = rush ? this.wide : wideOf(R), c = on ? 'close' : 'scatter', due = this.told(R); if (on && !this.wide && due) { this.wide = true; this.closeAt = due; R.ev.push({ t: 'order', team: 0, cmd: 'scatter', kept: true }); return true; } if (rush && !R.over) { this.soon = true; R.ev.push({ t: 'order', team: 0, cmd: c, kept: true }); } else if (!R.order(0, c)) return false; this.wide = !on; this.closeAt = on ? 0 : this.told(R); return true;
  }
  told(R) { let t = 0; for (const o of R.off[1]) if (o.warn && !o.out) t = Math.max(t, o.warn.t1 + AFTER); return t; }
  spreads(R) { if (this.soon && !R.rush?.[0]) { this.soon = false; if (this.wide) this.hush(R, 'scatter'); } if (!this.closeAt) return; this.closeAt = Math.max(this.closeAt, this.told(R)); if (R.tick < this.closeAt) return; this.closeAt = 0; if (this.wide) { this.wide = false; this.hush(R, 'close'); } }
  async withdraw() {
    const v = this.view, was = v.paused; if (!v.r || v.mode !== 'fight') return; if (v.r.shut?.[0]) return void this.hud?.event?.({ t: 'shut', team: 0 }); v.paused = true; v.slow = false; this.hand.drop();
    const yes = await ask(giveUpAsk(this)); v.paused = was && !yes; if (yes && !(v.r && !v.r.over && v.r.order(0, 'withdraw'))) this.gaveUp = true;      // 이미 승부가 갈린 판이면 다음 장수를 고르기 전에 물러난다
  }
  onEvent(e) {
    if (e.t === 'skillend' && e.team === 0 && e.n > 0 && SKILLS[e.skill]?.role !== 'aid') { const o = this.view.r?.off[0][e.o || 0]; if (o) this.opt.onSkill?.({ who: o.id, skill: e.skill, n: e.n }); }
    if (e.t === 'order' && e.team === 0 && e.cmd !== 'scatter' && e.cmd !== 'close') { this.gave = true; const r = this.view.r; if (!e.self) { this.said = { cmd: e.cmd, at: r?.tick || 0 }; if (!this.led) { this.led = true; for (const o of r?.off[0] || []) o.stance = null; } } } this.hud?.event?.(e);
  }
  // 명령을 들을 병사도, 달아나다 돌아설 장수도 없나
  bare(r) { return !r.squads[0].some(s => s.n > 0 && !s.exit) && !r.off[0].some(o => !o.out && o.flight >= 0); }
  // 내가 누른, 바짝 붙어야 쓰는 무장기를 쓰러 가는 동안: 노린 적장의 둘레에 붉은 화살촉이 되풀이해 모인다. 쓰거나 다른 명령을 내리면 그친다
  going(r) { for (const o of r.off[0]) { const c = o.cmd, q = c?.t === 'skill' && c === this.sent[o.k] && !o.out && r.off[1][c.o]; if (!q) { this.goT[o.k] = 0; continue; } const T = performance.now(); if (!this.goT[o.k]) this.goT[o.k] = T + 700; else if (T > this.goT[o.k]) { this.goT[o.k] = T + 800; this.view.cmd.show('officer', { x: q.x, z: q.z, o: c.o, s: null }, true); } } }
  // 카메라를 장수에게 붙이고 뗀다(Y). 이렇게 놓은 카메라는 다음 판에도 놓여 있다. 화면 끝이나 화살표로 둘러보느라 놓은 것은 그 판에서만이다
  lock(on = this.view?.lock === false) { const v = this.view; if (!v?.r) return; if (on) this.back(); else v.lock = false; this.loose = !on; sfx('ui-toggle'); this.hud?.event?.({ t: 'lock', on }); }

  // ── 키보드와 마우스. 누른 순간에 움직인다: 떼는 것이나 click을 기다리지 않는다
  bind() {
    const on = (t, f, o) => { addEventListener(t, f, o); this.off.push(() => removeEventListener(t, f, o)); }, M = this.mouse; this.off = []; this.root = document.documentElement;
    on('keydown', e => this.key(e, true)); on('keyup', e => this.key(e, false)); on('contextmenu', e => e.preventDefault());
    on('mousemove', e => { M.x = e.clientX; M.y = e.clientY; M.inside = M.moved = true; M.out = null; M.field = this.field(e.target); M.ui = !!e.target?.closest?.(REAL); this.hand.move(M.x, M.y); if (this.hand.drag && !(e.buttons & 2)) this.hand.rightUp(); if (!(e.buttons & 4)) this.grab = null; });
    on('mousedown', e => this.press(e)); on('mouseup', e => { if (e.button === 2) this.hand.rightUp(); if (e.button === 1) this.grab = null; if (e.button > 2) e.preventDefault(); }); document.documentElement.addEventListener('mouseleave', this.left = e => { M.inside = false; M.out = exitOf(M, { x: e.clientX, y: e.clientY }, { W: innerWidth, H: innerHeight }); }); on('auxclick', e => { if (e.button === 1) e.preventDefault(); });
    on('wheel', e => { if (e.ctrlKey) { e.preventDefault(); return; } if (this.modal() || e.target.closest?.('.scroll')) return; const v = this.view, S = this.app.settings; v.wheel(e.deltaY); if (v.own && v.own !== S.dist) { S.dist = v.own; saveSettings(S); } }, { passive: false });      // 휠로 정한 거리는 다음 판에도, 다음 전투에도 그대로다
    on('blur', () => { this.hand.drop(); this.grab = null; M.inside = false; M.out = null; this.pan = { up: 0, down: 0, left: 0, right: 0, x: 0, y: 0 }; if (this.view) this.view.slow = false; }); document.addEventListener('visibilitychange', this.hide = () => { if (document.hidden && this.view?.mode === 'fight') this.ctl.togglePause(true); });
  }
  unbind() { this.off?.forEach(f => f()); this.off = []; document.removeEventListener('visibilitychange', this.hide); document.documentElement.removeEventListener('mouseleave', this.left); this.cur(''); }
  modal() { return this.app.stack.some(s => s.name !== 'hud' && s.name !== 'labbar') || !!document.querySelector('.veil'); }
  // 전장을 누른 것인가. 화면의 단추, 카드, 창 위에서 누른 것은 땅으로 새지 않는다
  // 판이 이미 시작됐는데 아직 걷히는 중인 맞붙기 화면(versus.js의 .vscene)은 전장으로 친다: 시작하자마자 찍은 것을 잃지 않는다
  field(t) { return t === this.app.gfx.canvas || !!t?.closest && (t.closest('.vscene') ? this.view?.mode === 'fight' : !t.closest(BUTTONS)); }
  action(code) { const K = this.app.seat().keys; for (const k in K) if (K[k] === code) return k; return null; }
  key(e, down) {
    const v = this.view, a = this.action(e.code), way = ARROWS[e.code], H = this.hand; if (way) this.pan[way] = down ? 1 : 0; if (!v) return; if (e.target?.tagName === 'INPUT' && down) return; if (down && (e.ctrlKey || e.metaKey || GUARD.test(e.code))) { e.preventDefault(); return; }
    if (!down) { if (a === 'slow') this.ctl.setSlow(false); else if (a?.startsWith('skill')) H.act(a, false); return; }
    if (this.modal()) { if (e.repeat && ['Space', 'Enter', 'NumpadEnter'].includes(e.code)) e.preventDefault(); return; }
    const n = SLOW_KEYS.indexOf(e.code); if (a || way || n >= 0) e.preventDefault(); if (e.repeat) return;
    if (a === 'pause') { if (!H.cancel()) this.ctl.togglePause(); return; } if (v.paused) return;
    if (this.watched && (n >= 0 || a && !LOOKS.includes(a))) return void this.only();
    if (n >= 0) { if (v.slow) this.ctl.order(SLOW_CMDS[n]); else if (v.mode === 'fight') this.hud?.event?.({ t: 'needslow', n }); return; } if (!a || H.act(a, true)) return;
    if (ORDER_KEYS.includes(a)) this.ctl.order(a); else if (a === 'slow') this.ctl.setSlow(true); else if (a === 'speed') { this.ctl.setSpeed(v.speed >= 4 ? 1 : v.speed * 2); sfx('ui-click'); } else if (a in PICKS) this.take(PICKS[a]); else if (a === 'lock') this.lock();
  }
  press(e) {
    const M = this.mouse; M.x = e.clientX; M.y = e.clientY; M.inside = true; if (e.button === 1 || e.button > 2) e.preventDefault(); if (this.modal() || !this.view || this.view.paused || !(M.field = this.field(e.target))) return;
    if (e.button === 2) { if (this.watched) this.only(); else this.hand.right(M.x, M.y); } else if (e.button === 0) this.hand.left(M.x, M.y); else if (e.button === 1) { const p = this.view.point(M.x, M.y); this.grab = { x: p.x, z: p.z }; }
  }
  // 이번 판에 아직 병사 명령을 내리지 않았는데 장수를 움직이기 시작하면, 병사들에게도 한 번 전진을 내려 함께 나아가게 한다. 닫힌 성문을 지킬 때는 그대로 버티게 둔다
  along() {
    const v = this.view, r = v?.r, b = this.b; if (this.gave || !r || r.over) return; if (v.mode !== 'fight' || r.tick < 3) { this.later = true; return; } this.gave = true; this.later = false;
    if (this.guarding()) return; const n = r.ev.length; r.order(0, 'advance'); for (let i = n; i < r.ev.length; i++) if (r.ev[i].t === 'order') r.ev[i].self = true; this.hud?.event?.({ t: 'along' });
  }
  // 판마다, 사람이 병사에게 첫 명령을 내리기 전까지는 우리 병사도 스스로 싸운다(적과 같은 부장, 솜씨는 보통. 두 장수가 따로 놀지 않게 장수의 버릇은 넣지 않는다). 명령을 내리면 그때부터 사람이 이끌고, 한참(LED, LEND) 새 명령이 없으면 부장이 하던 일을 이어받는다. 전진을 한 번 누르고 잊어도 병사가 그것만 되풀이하지 않게.
  // 부장은 병사만 이끈다. 장수의 무장기는 사람이 누르거나, 알아서 싸우는 장수가 스스로 쓴다(mates, heads)
  lead(r) {
    const b = this.b, old = r?.brain?.[0]; this.led = false; if (!r || !b.sides[0].human || old?.cap) return; const C = !r.off[1].length ? new Plain(1) : new Commander(b, 0, 1); C.plain = true; C.mute = () => true;
    r.brain[0] = { cap: null, trick: old?.trick || null, think: (R, T) => { old?.think(R, T); if (this.led && R.tick - this.said.at >= (LED[this.said.cmd] || LEND) / TICK) { this.led = false; C.resume(R, this.said.cmd, this.said.at); } if (this.led || R.tick < 60) return; const n = R.ev.length; C.think(R, T); let fresh = false; for (let i = n; i < R.ev.length; i++) if (R.ev[i].t === 'order') { R.ev[i].self = true; if (R.ev[i].cmd === 'charge') this.wide = this.soon = false; else fresh = true; } if (fresh && this.wide) this.hush(R, 'scatter'); } };
  }
  // 앞을 내다보는 머리(mind.js)를 판마다 새로 붙인다: 적장들과, 우리 편에서 알아서 싸우는 장수
  minds = []; goT = [0, 0];      // goT: 다음에 붉은 화살촉을 보일 때(going)
  heads(b) {
    for (const m of this.minds) m.stop(); this.minds = []; const r = b?.round; if (!r) return; if (r.brain[1]?.cap) this.minds.push(new Mind(r, 1, { level: b.levelOf(1) }));
    if (b.sides[0].human) this.minds.push(new Mind(r, 0, { mate: k => (this.own(r.off[0][k]) ? { cast: true } : null) })); else if (r.brain[0]?.cap) this.minds.push(new Mind(r, 0, { level: b.levelOf(0) }));      // 실험장에서 지켜볼 때는 두 편이 똑같이 앞을 내다본다
  }
  // 닫힌 성문을 지키는 중인가
  guarding() { const b = this.b; return b.kind === 'siege' && b.attacker === 1 && b.zones[b.front]?.terrain === 'gate' && !b.gateBroken; }
  // 지금 제 머리로 싸우고 있는 장수인가. 알아서 싸우기를 켰어도, 내가 무장기를 겨누고 있거나 내가 누른 무장기를 쓰러 달려가는 동안은 손대지 않는다
  own(o) { return !!o && !o.out && this.hands.on(o) && !(o.cmd && o.cmd === this.sent[o.k]) && !(o.k === this.k && this.hand.armed != null); }
  // 알아서 싸우는 장수는 무장기도 스스로 쓴다
  mates(r) { if (this.watched || r.tick < (this.mateT || 0) && r.tick > 12) return; this.mateT = r.tick + 12; for (const o of r.off[0]) if (this.own(o) && !r.over) this.mate.skill(r, 0, o.k); }

  // ── 카메라: 화살표, 화면 끝, 가운데 단추로 끌기. 화면을 밀면 장수를 놓고(command.js), 1과 2나 Y를 누르면 돌아간다
  // 화면 끝의 커서가 미는 방향. 창 밖으로 넘어간 커서는 창이 앞에 있는 동안 그쪽으로 계속 민다. 단추 위에 쉬는 커서와, 오른쪽 단추로 장수를 끌고 가는 커서(따라보는 동안)는 밀지 않는다
  rim(dt) {
    const v = this.view, M = this.mouse, q = !M.moved || this.grab || !document.hasFocus() || this.modal() || this.hand.drag?.live && v.lock !== false ? null : M.out || (M.inside && !M.ui ? rimOf(M, { W: innerWidth, H: innerHeight, rim: RIM }) : null);
    if (!q || !q.x && !q.y) { this.rimT = 0; this.shy = false; return null; } return !this.shy && (this.rimT += dt) > DWELL ? q : null;
  }
  // 고른 장수에게 돌아간다. 밀던 힘은 남기지 않고, 커서가 아직 화면 끝에 있으면 한 번 떠났다가 다시 댈 때까지 밀지 않는다(shy)
  back() { this.pan.x = this.pan.y = this.pushT = 0; this.shy = true; this.view.follow?.(); }
  scroll(dt) {
    const v = this.view, P = this.pan, side = this.rim(dt), [x, y] = panOf(P, side); this.graze(side, dt);
    // 0.06초 만에 제 빠르기가 되고 그만큼 부드럽게 선다
    const s = Math.hypot(x, y) || 1, k = 1 - Math.exp(-dt * 26); P.x += (x / s - P.x) * k; P.y += (y / s - P.y) * k; if (Math.abs(P.x) + Math.abs(P.y) < .02) { P.x = P.y = 0; return; }
    const d = dt * v.cam.d * PACE, q = v.cam.yaw * Math.PI / 180, c = Math.cos(q), n = Math.sin(q); v.slide?.((P.x * c + P.y * n) * d, (P.y * c - P.x * n) * d);
  }
  // pushT: 따라보다가 화면 끝을 밀기 시작한 지 얼마나 됐나. GRAZE를 넘으면 정말로 둘러보는 것이고(0으로 돌아간다), 그 전에 커서가 떠났으면 스친 것이다. 화살표는 스치는 일이 없으니 곧바로 놓는다
  graze(side, dt) {
    const v = this.view, P = this.pan, key = P.up || P.down || P.left || P.right; if (side && (v.lock !== false || this.pushT > 0) && !key) { if ((this.pushT += dt) > GRAZE) this.pushT = 0; return; }
    if (this.pushT > 0 && !key && v.lock === false) this.back(); this.pushT = 0;
  }
  // 커서의 모양. 화면의 단추 위에서는 cursor.css가 손 모양으로 바꾼다
  cur(n) { if (this._cur === n || !this.root) return; this._cur = n; if (n) this.root.dataset.cur = n; else delete this.root.dataset.cur; }

  // 매 프레임 화면을 그리기 전에 부른다
  tick(dt) {
    const v = this.view; if (!v?.cmd) return; if (this.held && v.mode === 'enter') v.enterT = 2.5; const o = this.me(), H = this.hand, M = this.mouse, G = this.grab, r = v.r, st = H.io.state(), at0 = v.point(M.x, M.y); if (G && !v.paused) v.slide?.(G.x - at0.x, G.z - at0.z); H.tick(dt); v.aim = H.armed;      // 가운데 단추로 잡은 땅은 커서를 따라온다
    if (r && !v.paused && (v.mode === 'fight' || v.mode === 'enter')) { this.hold(r); this.scroll(dt); }
    if (r && v.mode === 'fight' && !v.paused) { for (const m of this.minds) m.step(); if (this.later) this.along(); this.spreads(r); if (this.led && this.said.cmd === 'hold' && !this.still && r.tick - this.said.at > 25 / TICK) { this.still = true; if (!this.guarding()) this.hud?.event?.({ t: 'still' }); } this.mates(r); this.eyes(r, o); this.going(r); }
    // 가리킨 적: 무장기를 겨누거나 끌고 다니는 동안에는 밝히지 않는다
    const at = st && M.field && M.inside && !G && !H.drag?.live && H.aiming !== 'skill' && H.aiming !== 'dash' ? v.cmd.pick(M.x, M.y) : null, foe = at && (at.o != null || at.s != null); v.cmd.hover = foe ? at : null;
    // 겨누는 중: 보이는 범위와 나가는 자리가 같다. 적장의 몸을 가리키면 그 발밑이고, 적장 한 명을 노리는 무장기면 맞을 적장이 밝아진다
    const S = st && o && H.armed != null ? this.shape(H.armed) : null; if (S) { const p = this.aimed(M.x, M.y, H.armed); v.mouse.x = p.x + v.x0; v.mouse.z = p.z; if (aimOf(S) === 'foe') p.o = v.cmd.nearest(p.x, p.z); if (p.o != null && aimOf(S) !== 'self') v.cmd.hover = p; }
    v.cmd.reach = H.aiming === 'attack' ? o?.range || 3 : S?.range || 0; v.cmd.gold = !!S && aimOf(S) !== 'foe';
    this.cur(!st ? '' : G ? 'grabbing' : H.aiming === 'attack' ? 'target' : H.aiming ? 'aim' : foe ? 'attack' : st === 'fight' ? 'arrow' : '');
  }
}
// 싸움에 맞는 음악. 원한을 품고 온 적장이나 손꼽히는 맹장이 있으면 따로 튼다
const tune = b => b.kind === 'siege' ? 'siege' : b.sides[1].officers.some(o => o.target || (o.str ?? OFFICER[o.id]?.str ?? 0) >= 96) ? 'battle-boss' : 'battle';
export const note = toast;
