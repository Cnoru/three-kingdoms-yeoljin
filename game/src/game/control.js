// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 장수를 모는 손(롤의 조작): 누르고 떼는 일을 엔진의 명령(r.command, r.cast)으로 바꾼다.
// 문서도 그림도 모른다. fight.js가 진짜 키와 마우스를 여기에 이어 주고, 시험(test/controls.test.mjs)은 가짜 io로 그대로 돌린다.
//   const c = new Control(io);  c.right(x, y)  c.rightUp()  c.left(x, y)  c.act('skill1', true)  c.tick(dt)  c.cancel()  c.drop()
// io — 자리는 모두 구역 안의 엔진 좌표(m), x y는 화면의 점
//   state()  'fight' 명령을 받는다 | 'enter' 달려 나오는 중(이동과 공격은 미리 받아 두고, 판이 시작되면 엔진이 그대로 따른다. 무장기와 돌진은 받지 않는다) | null 받지 않는다(멈춤, 다른 창, 판 사이)
//   me() 고른 장수    now() 진짜 시계(ms)    sec() 싸움 시계(초)    pick(x, y) → { x, z, o?: 적장의 k, s?: 적 부대의 id }    ground(x, y) → { x, z }    aim(x, y, i) → { x, z } 무장기 i를(없으면 돌진을) 겨눈 자리(없으면 ground)
//   auto() 고른 장수가 알아서 싸우는 중인가    self(on) 고른 장수의 알아서를 켜고 끈다
//   command(cmd, 조용히, 장수) cast(i, x, z, 장수) → 받아들였나    slot(i, 장수) → { ready, lack, left, short 모자란 기력(0 이하면 넉넉하다) }    dash(장수) → { ready, left, busy }    (장수가 없으면 고른 장수)
//   there(k) 적장 k가 아직 싸우고 있나    mark(kind, hit, soft)    sound(name)    deny(i, slot)    event(e)
import { FLIES } from '../battle/moves.js';

const PRE = .4;              // 이만큼(초) 안에 찰 무장기와 돌진은 미리 누른 것으로 치고, 차자마자 저절로 나간다
const HOLD = 1.3;            // 비틀거리거나 막 돌진한 참이라 못 쓸 뿐이면 붙들어 두었다가 쓴다. 이만큼(초)까지는 누른 자리로, 그보다 오래 기다렸으면 지금 커서가 있는 곳으로
const LONG = 3.4;            // 붙들어 두는 가장 긴 때. 제 무장기가 길게 이어지거나(돌며 베기 3.2초) 적장에게 붙잡혀도(2.6초) 누른 것을 잃지 않는다
const TAP = 120, EVERY = 60, STEP = .6;      // 오른쪽 단추를 누른 채 끌기: 이만큼(ms) 누르고 있으면 따라가기 시작하고, 이 사이(ms)마다, 이만큼(m) 달라졌을 때 새 자리로 간다

const soon = q => !!q && !(q.short > 0) && (q.ready || q.lack === 'busy' || q.lack === 'cool' && q.left <= PRE);      // 기력은 전투가 끝날 때까지 다시 차지 않으므로, 모자라면 기다리지 않는다

// 무장기를 어떻게 겨누나. 모양의 이름(data/arts.js의 shape.k)마다 하나로 정해 둔다. range가 있는지로 짐작하지 않는다: 그 값은 둘레로 퍼지는 것에도 붙을 수 있다
//   self 장수 둘레라 겨눌 것이 없음 · ahead 앞으로 뻗어서 쪽만 봄 · spot 땅의 한 자리(range까지 닿는다) · foe 적장 한 명
const AIM = {
  self: 'aid call decoy ring self spin taunt zone ward orbit star quake dance',
  ahead: 'arc barrage dash fan line part storm zig push gust cross smash snake lanes salvo lunge combo curve beasts',
  spot: 'blink bounce charm device field leap rain wall slit lob belt stars flood converge flit',
  foe: 'foe',      // 바짝 붙어야 쓰는 것. 멀리 있는 적장을 노리면 그에게 달려가서 쓴다. 곧게 날아가는 것(FLIES)은 적장을 찍는 것이 아니라 쪽만 보고 쏜다
}, HOW = new Map(Object.entries(AIM).flatMap(([how, ks]) => ks.split(' ').map(k => [k, how])));
export const aimOf = s => (s?.k === 'foe' && FLIES[s.by] ? 'ahead' : s && HOW.get(s.k)) || (s?.range ? 'spot' : 'self');      // 표에 아직 없는 모양만 range로 짐작한다

// ── 둘러보기 ── 방향은 모두 { x, y }이고 왼쪽과 위가 -1, 오른쪽과 아래가 1이다
// 창 안의 커서가 닿은 끝. rim은 끝에서 이만큼(px)
export const rimOf = (m, { W, H, rim }) => ({ x: m.x < rim ? -1 : m.x >= W - rim ? 1 : 0, y: m.y < rim ? -1 : m.y >= H - rim ? 1 : 0 });
// 창을 벗어난 커서가 넘어간 끝. at은 벗어난 순간의 자리, was는 그 앞의 자리다. 빠르게 벗어나면 브라우저가 아직 창 안의 자리를 알려 주기도 해서, 그때는 움직이던 쪽으로 이어 가장 먼저 만나는 끝으로 친다
export function exitOf(was, at, { W, H }) {
  const q = rimOf(at, { W, H, rim: 1 }); if (q.x || q.y) return q; const dx = at.x - was.x, dy = at.y - was.y, tx = dx > 0 ? (W - at.x) / dx : dx < 0 ? -at.x / dx : Infinity, ty = dy > 0 ? (H - at.y) / dy : dy < 0 ? -at.y / dy : Infinity;
  if (tx < ty) return { x: Math.sign(dx), y: 0 }; if (ty < Infinity) return { x: 0, y: Math.sign(dy) };
  const d = [at.x, W - at.x, at.y, H - at.y], i = d.indexOf(Math.min(...d)); return { x: i === 0 ? -1 : i === 1 ? 1 : 0, y: i === 2 ? -1 : i === 3 ? 1 : 0 };
}
// 화살표(pan)와 화면 끝(side, 없으면 null)을 합친 방향 [x, y]. 겹쳐도 두 배로 빨라지지 않는다
export const panOf = (pan, side) => [pan.right - pan.left + (side?.x || 0), pan.down - pan.up + (side?.y || 0)].map(v => Math.max(-1, Math.min(1, v)));

export class Control {
  constructor(io) { this.io = io; this.x = this.y = 0; this.reset(); this.idleTold = false; }
  // 새 판. wish와 run은 미리 누른 무장기와 돌진이다. 장수마다 하나씩 기억해서, Q를 누르고 곧바로 다른 장수를 골라도 앞의 장수가 그 무장기를 쓴다
  reset() { this.wish = new Map(); this.run = new Map(); this.turn(); }
  // 고른 장수가 바뀌었다: 겨누던 것과 끌던 것은 앞의 장수에게 하던 일이니 그만둔다
  turn() { this.aim = null; this.drag = null; this.still = 0; this.hunt = null; }
  // 겨누는 중인 것: { t:'skill', i 자리, key 키를 누르고 있나 } | { t:'attack' } A를 누른 뒤 | { t:'dash' } 돌진 자리를 마우스로 누른 뒤 | null
  get aiming() { return this.aim?.t ?? null; }
  get armed() { return this.aim?.t === 'skill' ? this.aim.i : null; }
  get auto() { return !!this.io.auto(); }

  // ── 명령 하나를 보낸다. soft: 끌고 다니는 중이라 소리 없이. 이동, 공격, 멈춤을 시키면 그 장수의 알아서는 꺼진다
  send(cmd, hit, soft, quiet) {
    const io = this.io, st = io.state(); if (!st || !io.me() || !io.command(cmd, quiet)) return false; this.still = 0;
    if (hit) io.mark(cmd.t === 'move' ? 'go' : hit.o != null ? 'officer' : hit.s != null ? 'squad' : 'sweep', hit, !!soft); if (this.auto) { io.self(false); io.event({ t: 'take' }); } return true;
  }
  // 적을 가리켰으면 친다. 적이 없거나 칠 수 없으면 거짓(엔진이 받지 않아도 소리는 내지 않는다: 그 자리로 가는 것으로 바뀐다)
  strike(h) { return (h.o != null || h.s != null) && this.send(h.o != null ? { t: 'attack', o: h.o } : { t: 'attack', s: h.s }, h, false, true); }
  // 땅으로 간다. t는 'move' 또는 'amove'
  go(t, h) { return this.send({ t, x: h.x, z: h.z }, { ...h, o: null, s: null }); }

  // ── 오른쪽 단추: 땅이면 가고 적이면 친다. 누른 채 끌면 커서를 따라간다
  right(x, y) {
    const io = this.io; this.x = x; this.y = y; if (!io.state()) return;
    const a = this.aim; this.aim = null; if (a?.t === 'skill' && this.auto) return;      // 겨누던 것을 그만두고 롤처럼 그 자리로 간다. 장수가 스스로 싸우는 중에 무장기를 겨누다 말면 그만두기만 한다
    const h = io.pick(x, y), foe = this.strike(h); if (!foe) this.go('move', h);
    const t = io.now(); this.drag = { x, y, t, at: t, foe, gx: h.x, gz: h.z, shown: t, live: false };
  }
  rightUp() { this.drag = null; }
  move(x, y) { this.x = x; this.y = y; }
  follow() {
    const d = this.drag, io = this.io; if (!d) return; if (!io.state()) { this.drag = null; return; } const t = io.now(), far = Math.hypot(this.x - d.x, this.y - d.y);
    if (d.foe) { if (far < 40 || t - d.t < 170) return; const h = io.pick(this.x, this.y); if (h.o != null || h.s != null) return; d.foe = false; d.live = true; }     // 적을 찍은 손이 조금 미끄러진 것으로는 쫓기를 그만두지 않는다
    else if (!d.live) { if (t - d.t < TAP && far < 10) return; d.live = true; }
    if (t - d.at < EVERY) return; const g = io.ground(this.x, this.y); if (Math.hypot(g.x - d.gx, g.z - d.gz) < STEP) return; d.at = t; d.gx = g.x; d.gz = g.z; const show = t - d.shown > 300; if (show) d.shown = t; this.send({ t: 'move', x: g.x, z: g.z }, show ? g : null, true);
  }

  // ── 왼쪽 단추: A를 누른 뒤면 그 자리까지 치며 가거나 그 적을 친다(오른쪽 단추를 누른 채였으면 끌기는 끝난다). 무장기를 겨누는 중이면 쓴다
  left(x, y) {
    const io = this.io, a = this.aim; this.x = x; this.y = y; if (!a || !io.state()) return false; this.aim = null;
    if (a.t === 'skill') { this.fire(a.i); return true; } if (a.t === 'dash') { this.dash(); return true; } this.drag = null; const h = io.pick(x, y); if (!this.strike(h)) this.go('amove', h); return true;
  }

  // ── 무장기. 누르면 범위가 보이고 떼면 나간다. key가 거짓이면 카드를 눌러 든 것(왼쪽 클릭으로 쓴다)
  ready(i, key) { const io = this.io, q = io.slot(i); if (io.state() !== 'fight') return false; if (!soon(q)) { io.deny(i, q); return false; } this.aim = { t: 'skill', i, key: !!key }; this.wish.delete(io.me()); return true; }
  fire(i) {
    const io = this.io; if (io.state() !== 'fight') return; const g = (io.aim || io.ground)(this.x, this.y, i); if (this.cast(i, g.x, g.z)) return;
    const q = io.slot(i); if (soon(q)) this.wish.set(io.me(), { i, x: g.x, z: g.z, t: io.sec() }); else io.deny(i, q);
  }
  // 받아들였으면 참. 노린 적장이 멀어서 달려가는 것이면(o.cmd가 skill) 누구에게 가는지 보여 준다
  cast(i, x, z, who = this.io.me()) { const io = this.io; if (!io.cast(i, x, z, who)) return false; const c = who?.cmd; if (c?.t === 'skill') { if (who === io.me()) this.drag = null; io.mark('officer', { x, z, o: c.o, s: null }, false); } return true; }
  card(i) { if (this.armed === i) this.aim = null; else this.ready(i, false); }
  // 화면의 자리를 마우스로 눌렀을 때. 공격, 돌진, 무장기는 다음 왼쪽 클릭으로 자리를 정한다
  press(a) { const i = /^skill[1-4]$/.test(a) ? +a[5] - 1 : -1; if (i >= 0) this.card(i); else if (a === 'dash') { const io = this.io, q = io.dash(); if (this.aim?.t === 'dash') this.aim = null; else if (io.state() === 'fight' && q) { if (q.ready || q.left <= PRE) this.aim = { t: 'dash' }; else io.deny('dash', q); } } else this.act(a, true); }
  // 돌진은 커서 쪽으로 곧바로. 하던 명령은 이어지고, 알아서 싸우던 장수는 돌진한 다음 하던 대로 알아서 싸운다
  dash() { const io = this.io, q = io.dash(); if (io.state() !== 'fight' || !q) return; if (!q.ready && q.left > PRE) { io.deny('dash', q); return; } const g = (io.aim || io.ground)(this.x, this.y); if (!this.leap(g.x, g.z)) this.run.set(io.me(), { x: g.x, z: g.z, t: io.sec() }); }
  leap(x, z, who = this.io.me()) { if (this.io.state() !== 'fight' || !who || !this.io.command({ t: 'dash', x, z }, false, who)) return false; this.still = 0; return true; }
  // 미리 누른 것을 몸을 가누자마자 내보낸다. 오래 기다렸으면 지금 커서가 있는 곳으로 고쳐 겨누지만, 그새 다른 장수를 골랐으면 커서는 그 장수의 것이니 누른 자리 그대로 간다
  retry() {
    const io = this.io, T = io.sec(), me = io.me(), at = (o, p, i, n) => o === me && T - p.t > n ? (io.aim || io.ground)(this.x, this.y, i) : p;
    for (const [o, w] of this.wish) { const p = at(o, w, w.i, HOLD); if (o.out || this.cast(w.i, p.x, p.z, o)) { this.wish.delete(o); continue; } const q = io.slot(w.i, o); if (!soon(q) || T - w.t > (q.lack === 'busy' ? LONG : HOLD)) { this.wish.delete(o); if (o === me) io.deny(w.i, q); } }
    for (const [o, d] of this.run) { const p = at(o, d, undefined, PRE + .2); if (o.out || this.leap(p.x, p.z, o) || T - d.t > (io.dash(o)?.busy ? LONG : PRE + .2)) this.run.delete(o); }
  }

  // 알아서 싸우던 장수가 내가 누른 무장기를 쓰러 달려갔다가 끝내 못 따라붙어 그만두면 까닭을 알린다(그 적장이 쓰러졌거나 물러났으면 말할 것도 없다)
  chasing(o, c) { const h = this.hunt; if (c?.t === 'skill') { if (h?.c !== c) this.hunt = { c, who: o, i: c.slot }; return; } this.hunt = null; if (h && !c && h.who === o && this.io.slot(h.i)?.ready && this.io.there?.(h.c.o) !== false) this.io.deny(h.i, { lack: 'far', left: 0 }); }

  // ── 키 하나. a는 store.js의 행동 이름. 여기서 맡은 것이면 참
  act(a, down) {
    const io = this.io, i = /^skill[1-4]$/.test(a) ? +a[5] - 1 : -1;
    if (i >= 0) { if (down) this.ready(i, true); else if (this.aim?.t === 'skill' && this.aim.key && this.aim.i === i) { this.aim = null; this.fire(i); } return true; }
    if (!['attack', 'stop', 'dash', 'auto'].includes(a)) return false; if (!down || !io.state() || !io.me()) return true;
    if (a === 'attack') this.aim = { t: 'attack' }; else if (a === 'dash') this.dash(); else if (a === 'stop') { this.clear(); this.send({ t: 'stop' }); } else this.toggle(); return true;
  }
  // 고른 장수에게 하려던 것을 모두 그만둔다
  clear() { const me = this.io.me(); this.aim = this.drag = null; this.run.delete(me); this.wish.delete(me); }
  // 고른 장수의 알아서 싸우기를 켜고 끈다. 끄면 그 자리에 선다
  toggle(on = !this.auto) { const io = this.io; this.clear(); this.still = 0; io.self(on); io.event({ t: 'auto', on }); io.sound('ui-toggle'); }

  // ── 매 프레임. dt는 진짜로 흐른 시간(초)
  tick(dt) {
    const io = this.io, st = io.state(); if (!st) { this.drag = null; return; }
    this.follow(); if (st !== 'fight') return; this.retry(); const o = io.me(), c = o?.cmd; this.chasing(o, c);
    // 고른 장수가 할 일 없이 오래 서 있으면 전투에 한 번 알려 준다
    if (!this.idleTold && o?.driven && (c?.t === 'idle' || c?.t === 'stop') && !o.aimAt && !this.aim) { if ((this.still += dt) > 6) { this.idleTold = true; io.event({ t: 'idle' }); } } else this.still = 0;
  }
  // 겨누던 것을 그만둔다(Esc). 그만둘 것이 있었으면 참
  cancel() { const had = !!this.aim; this.aim = null; return had; }
  // 창을 벗어났다: 누르고 있던 것을 모두 놓은 것으로 친다. 무장기는 나가지 않는다
  drop() { this.aim = this.drag = null; }
}
