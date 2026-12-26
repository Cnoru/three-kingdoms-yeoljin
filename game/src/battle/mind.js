// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 화면이 도는 동안 앞을 내다보는 적장의 머리(ahead.js)를 일꾼들에게 맡긴다. 화면은 멈추지 않는다.
//   const m = new Mind(round, 1, { level: 2 })   그 편(여기서는 1)의 장수들이 앞을 내다본다. level은 난이도(0이면 아무것도 하지 않는다)
//   new Mind(round, 0, { mate: k => ({ cast: true }) })   사람 편에서 스스로 싸우는 장수. 사람이 몰고 있지 않을 때만, 병사에게 명령하지 않고 제 몸과 무장기만. null을 돌려주면 그 장수는 건너뛴다
//   m.step()                                     매 프레임 부른다: 때가 된 전장을 싸서 보내고, 돌아온 답을 둔다
//   m.stop()                                     판이 끝나거나 화면을 떠날 때
// 화면에 알리는 일(r.ev에 넣는다): { t:'mind', team, o, kind, foe? }   gang 두 장수가 한 장수를 함께 노린다 · wait 찬 무장기를 아낀다 · ripe 아끼던 것을 이제 쓴다 · back 크게 다쳐 병사들 뒤로 물러난다
// 두 가지를 셈한다. 가까운 것(장수마다 무장기와 몸놀림, 3초 앞)과 큰 그림(두 장수의 병사를 함께, 12초 앞).
// 셈하는 동안에도 싸움은 흐르므로, 답이 오면 그 순간의 전장에 다시 맞춰서(refit) 두고, 너무 늦은 답은 버린다. 일꾼이 없거나 멈추면 제 머리(ai.js)로만 싸운다.
import { snapshot, apply, refit } from './ahead.js';

const node = typeof window === 'undefined' && typeof process !== 'undefined', cores = node ? 8 : navigator.hardwareConcurrency || 4;
// near, big: every 이만큼(tick)마다 한 번, far 이만큼 앞까지, gain 이만큼은 나아야 둔다, late 이보다 늦은 답은 버린다
export const MIND = [null,
  { near: { every: 120, far: 75, gain: .03, late: 45 }, big: { every: 300, far: 270, gain: .04, late: 90 } },
  { near: { every: 60, far: 90, gain: .012, late: 45 }, big: { every: 210, far: 300, gain: .015, late: 90 } }];
// 사람 편의 장수는 난이도와 상관없이 늘 같은 솜씨다
export const MATE = { near: { every: 60, far: 90, gain: .012, late: 45 }, big: null };
const SIZE = Math.max(1, Math.min(4, Math.floor(cores / 2) - 1));

const crew = []; let hiring = null, dead = false;
async function hire() {
  const url = new URL('./ahead-worker.js', import.meta.url), w = { free: true, job: null }, got = m => { w.free = true; const j = w.job; w.job = null; j?.(m); }, lost = () => { dead = true; const j = w.job; w.job = null; j?.({ err: 1 }); };
  if (node) { const { Worker } = await import('node:worker_threads'); w.w = new Worker(url); w.w.on('message', got); w.w.on('error', lost); w.w.unref?.(); } else { w.w = new Worker(url, { type: 'module' }); w.w.onmessage = e => got(e.data); w.w.onerror = lost; }
  crew.push(w); return w;
}
// 게임이 켜질 때 미리 불러 두면 첫 판부터 바로 쓴다
export const warmMind = () => (hiring ||= Promise.all(Array.from({ length: SIZE }, hire)).catch(() => { dead = true; }));
export const closeMind = () => { for (const w of crew.splice(0)) w.w.terminate(); hiring = null; };

export class Mind {
  constructor(r, team = 1, { level = 2, mate = null, log = null } = {}) { this.r = r; this.t = team; this.mate = mate; this.opt = mate ? MATE : MIND[level]; this.next = r.off[team].map((_, k) => 45 + k * 17); this.nextB = 80; this.jobs = { near: null, big: null }; this.queue = []; this.told = {}; this.held = []; this.log = log; this.off = !this.opt; if (!this.off) { warmMind(); this.pack(); } }
  // 전장을 싼다. 처음 한 번은 표를 모으느라 조금 걸려서, 판이 열릴 때 미리 한 번 해 둔다. 싸지 못하면 제 머리로만 싸운다
  pack() { try { return snapshot(this.r); } catch (e) { this.off = true; this.err = e; return null; } }
  stop() { this.off = true; this.jobs.near = this.jobs.big = null; this.queue.length = 0; }
  // 같은 일을 자꾸 알리지 않는다. key마다 sec초에 한 번
  tell(kind, o, key, sec, foe) { if (this.mate) return; const T = this.r.tick; if (T < (this.told[key] ?? -1)) return; this.told[key] = T + sec * 30; this.r.ev.push({ t: 'mind', team: this.t, o: o.k, kind, ...(foe === undefined ? {} : { foe }) }); }
  gang() {
    const T = this.r.tick, L = this.r.off[this.t].filter(o => !o.out && o.flight < 0), [a, b] = L.map(o => (o.cmd?.t === 'attack' ? o.cmd.o : o.aimAt?.o)); if (L.length < 2 || a === undefined || a !== b) { this.pair = -1; return; }
    if (this.pair !== a) { this.pair = a; this.pairT = T; } else if (T - this.pairT >= 15) this.tell('gang', L[0], 'gang' + a, 10, a);
  }
  step() {
    const { r, t, opt } = this, T = r.tick; if (this.mate) for (const o of r.off[t]) if (o.led && o.ledT && T >= o.ledT) { o.ledT = 0; r.command(t, null, o.k, true); }      // 적장은 제 부장(ai.js)이 풀어 주지만, 우리 부장은 사람이 명령하는 동안 쉬고 있다
    if (this.off || dead || r.over || !crew.length) return; if (T !== this.seen && !this.mate) { this.seen = T; this.gang(); } if (this.queue.length) { this.send(); return; }          // 일꾼에게 한 프레임에 하나씩 나눠 보낸다(한 번 베끼는 데 1ms 남짓)
    const idle = crew.filter(w => w.free); if (!idle.length) return;
    if (opt.big && !this.jobs.big && T >= this.nextB) { this.nextB = T + opt.big.every; if (r.off[t].some(o => !o.out && o.flight < 0)) this.start('big', 0, idle.slice(0, Math.max(1, crew.length >> 1))); return; }
    if (this.jobs.near) return; let k = -1; for (const o of r.off[t]) if (!o.out && !o.absent && o.flight < 0 && T >= this.next[o.k] && (!this.mate || (!o.driven && this.mate(o.k))) && (k < 0 || this.next[o.k] < this.next[k])) k = o.k; if (k < 0) return;
    this.next[k] = T + (r.sense.state(t, k).gap < 90 ? opt.near.every : opt.near.every * 2); this.start('near', k, idle);
  }
  start(kind, k, team) { const { r, t } = this, p = this.pack(), mate = this.mate?.(k) || null; if (!p) return; const job = { kind, k, tick: r.tick, left: team.length, got: [], t0: performance.now() }; this.jobs[kind] = job; this.queue = team.map((w, i) => { w.free = false; return { w, job, m: { p, t, k, far: this.opt[kind].far, i, n: team.length, salt: r.tick, big: kind === 'big', mate } }; }); this.send(); }
  send() { const { w, job, m } = this.queue.shift(); w.job = a => { if (this.jobs[job.kind] !== job) return; if (a.ok) job.got.push(...a.ok); if (--job.left === 0) { this.jobs[job.kind] = null; this.settle(job); } }; w.w.postMessage(m); }
  // 답이 다 모였다
  settle(job) {
    const { r, t } = this, opt = this.opt[job.kind], o = r.off[t][job.k], big = job.kind === 'big'; if (this.off || r.over || (!big && (!o || o.out || o.flight >= 0 || (this.mate && (o.driven || !this.mate(o.k))))) || r.tick - job.tick > opt.late || !job.got.length) return;
    const base = job.got.find(x => x.act.a === 'base')?.v ?? 0, b = job.got.reduce((a, x) => (x.v > a.v ? x : a)); this.log?.({ tick: r.tick, late: r.tick - job.tick, ms: performance.now() - job.t0, k: big ? 9 : job.k, act: b.act, gain: b.v - base, v: base, n: job.got.length });
    if (b.act.a === 'base' || b.v - base < opt.gain) return; const act = refit(r, t, job.k, b.act); if (!act) return;
    if (act.a === 'quiet' && o.fill[0] >= 1 && [0, 1, 2].some(i => o.owns(i) && o.mp >= o.costs[i])) { this.held[o.k] = r.tick; this.tell('wait', o, 'wait', 12); }
    if (act.a === 'cast' && r.tick - (this.held[o.k] ?? -999) < 180) { this.held[o.k] = -999; this.tell('ripe', o, 'ripe', 4); }
    if (((act.a === 'go' && act.c.t === 'move') || (act.a === 'stance' && act.v === 'rear')) && o.hp < o.hpMax * .35) this.tell('back', o, 'back' + o.k, 15);
    apply(r, t, job.k, act);
  }
}
