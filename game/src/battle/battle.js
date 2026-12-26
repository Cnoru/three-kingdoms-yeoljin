// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 전투: 다섯 구역을 오가며 장수가 한 명씩(또는 두 명씩) 이어 싸운다. 병사의 싸움은 Round가, 여기서는 그 앞뒤를 맡는다.
// 여기에 있는 규칙: 이기고 지는 법, 판의 차례, 공성, 군사기
//
// new Battle(setup)  setup = { seed, kind:'field'|'siege', zones:[{terrain,up}×5], attacker, wall, per, difficulty, cap,
//                              sides:[{ faction, human, mine, officers:[Off], troops:[..], plan, tactic, wit, level }] }   Off.hp가 있으면 그 체력으로 시작한다. mine은 사람의 편(맡겨도 그대로), Off.ult는 R을 이미 썼나
//                              Off.post 'front'|'rear' 병사들 앞에 서나 뒤에 서나(없으면 갈래와 버릇대로)
//                              plan 진(plan.js 머리말). 사람의 편은 짠 그대로 판마다 선다. 컴퓨터의 편은 적혀 있으면 첫 판만 그대로 서고, 그 뒤와 적혀 있지 않을 때는 판마다 스스로 고른다(choose.js의 styleFor)
//                              auto는 화면 없이 끝까지 싸우는 판이라는 표시다(auto.js가 붙인다): 난이도의 힘을 HARD.lean 대신 HARD.auto에서 읽는다
//                              lab은 전투 실험장만 쓴다. sides[t].mobs는 장수가 없는 병사들이다: 실험장, 그리고 주인 없는 성을 지키는 성 사람들(lab.js)
// b.turn() 지금 골라야 하는 편(0, 1, null) · b.choices(t) · b.choose(t, i, j) · b.autoChoose(t) · b.setPost(t, i, post), b.setPlan(t, plan) 판과 판 사이에 장수의 자리와 진 바꾸기 · b.planOf(t) 그 편이 이번 판에 설 진 · b.begin() · b.finish()
// b.result { winner, how:'home'|'empty'|'cap'|'withdraw', rounds, front, gate, fallen:[[id],[id]], troops:[{id: 남은 병사}], full:[{id: 처음 병사}], hp:[{id: 남은 체력 0~1}], ult:[{id: R을 썼나}], mobs:[남은 수, 남은 수](장수 없는 편이 있을 때만), log }
//            또 fought [[싸운 장수 id], [..]], plan 우리 편이 마지막에 쓴 진, igan [우리, 적] 이간계의 덕을 보는 편이면 { back 상대의 이간계를 반계로 되돌린 것인가, wit 그 편 책사의 지력 }, 아니면 null
//
// 한 전투 안에서는 장수의 체력이 늘지 않고, 쉬어도 그대로다. 병사는 판 안에서 무장기로 다시 일으키거나 적병을 홀렸을 때만 는다(그 장수가 이끌 수 있는 수까지). R은 전쟁에 한 번이라 판이 바뀌어도 쓴 것으로 남는다. 기력(무장기를 쓰는 힘)만 판 사이에 찬다.
// b.save() / Battle.load(json) 는 판과 판 사이에서만
import { Round } from './round.js';
import { Commander } from './ai.js';
import { Trick } from './trick.js';
import { pickOne, pickTwo, styleFor } from './choose.js';
import { cleanPlan } from './plan.js';
import { mixSeed } from './rand.js';
import { labOn, mobOff, tale } from './lab.js';
import { SKILLS, TACTICS, energyOf } from '../data/skills.js';
import { OFFICER } from '../data/officers.js';
import { kitOf, postFor } from '../data/kits.js';
import { autoArts, menAt } from '../data/growth.js';

export const RULE = {
  edge: .06, edgeBig: .03, // 본진에 한 구역 가까울 때마다 받는 도움. 넷 이상 나선 전투에서는 작게 해서 밀고 밀리다 판수만 채우지 않게 한다
  mpStay: 0, mpRest: 0, // 판 사이에 차는 기력(무장기를 쓰는 힘): 이어 싸울 때, 쉴 때. 차지 않는다: 처음 가진 것으로 전쟁이 끝날 때까지 싸운다
  tire: 12,             // 이어 싸울 때마다 낮아지는 병사들의 처음 기력
  limit: 125,           // 한 판의 시간(초)
};
const WHY = { fall: '쓰러져서 더 싸울 수 없음', rout: '진영 끝으로 달아남', time: '밀려서 물러남', draw: '비겨서 함께 물러남', withdraw: '물러남' };
const clone = x => JSON.parse(JSON.stringify(x));
const known = id => (id && TACTICS[id] ? id : null);                                  // 이제 없는 군사기(예전 저장의 구호)는 고르지 않은 것으로 읽는다
// 장수가 설 자리를 채운다. 이제 없는 병종(예전 저장의 기병)은 그 장수의 병종으로 읽는다
const POST = ['front', 'rear'], BASE = { style: 'base' };
const placed = ({ second, ...x }, mine) => ({ ...x, troop: x.troop === 'cav' ? OFFICER[x.id]?.troop || 'spear' : x.troop, post: postFor(x, mine, OFFICER[x.id]) });
const full = o => energyOf(o.lv ?? 10, o.int ?? 65), mpOf = (o, v = o.mp) => Math.min(v ?? 999, full(o));                          // 그 장수의 온 기력, 밖에서 준 기력을 그 안으로 줄인 값. 전투를 시작할 때 넘겨받는 100은 가득 찬 것이다
const share = (q, o) => Math.round(1000 * Math.max(0, Math.min(1, q.hp / (o.hpMax || 200)))) / 1000;

export class Battle {
  constructor(o) {
    this.seed = (o.seed ?? 1) >>> 0; this.kind = o.kind || 'field'; this.zones = clone(o.zones); this.attacker = o.attacker ?? 0; this.wall = o.wall || 0; this.per = o.per || 1; this.difficulty = o.difficulty ?? 1; this.cap = o.cap || 7; this.thin = o.thin ?? 1; this.name = o.name || ''; this.lab = o.lab || null; this.auto = !!o.auto;
    const men = s => s.troops.map(n => Math.max(this.lab ? 0 : 1, Math.round(n)));      // 한 명은 있어야 싸울 수 있다(실험장에서는 장수 혼자서도 나선다)
    this.sides = o.sides.map(s => ({
      faction: s.faction, human: !!s.human, mine: !!(s.mine ?? s.human), level: s.level, officers: s.officers.map(x => placed(x, s.mine ?? s.human)), troops: men(s), full: men(s),
      mobs: s.mobs?.length ? s.mobs.map(m => ({ ...m })) : null, plan: cleanPlan(s.plan), tactic: known(s.tactic), wit: s.wit || Math.max(50, ...s.officers.map(x => x.int || 0)),
      state: s.officers.map(x => ({ hp: x.hp ?? x.hpMax ?? 200, mp: x.mp >= 100 ? full(x) : mpOf(x), tired: 0, fought: 0, stay: false, out: false, fell: false, why: null, ult: !!x.ult })),
    }));
    // 반계는 적의 군사기를 막고, 책사가 더 뛰어나면 그대로 되돌려 준다(십면매복은 풀기만 한다: 두 편 모두 길이 열린다). use는 실제로 듣는 군사기
    if (this.lab) for (const s of this.sides) if (s.tactic === 'igan') s.tactic = null;                          // 실험장과 연습에는 충성이 떨어질 천하가 없다
    const T = this.sides.map(s => s.tactic); this.use = [...T]; this.turned = [null, null];
    for (const t of [0, 1]) if (T[t] === 'bangye' && T[1 - t] && T[1 - t] !== 'bangye') { this.use[1 - t] = null; const back = T[1 - t] !== 'simmyeon' && this.sides[t].wit > this.sides[1 - t].wit; this.use[t] = back ? T[1 - t] : null; this.turned[t] = { id: T[1 - t], back }; }
    this.shown = [null, null]; this.phase = 'pick'; this.front = 2; this.no = 0; this.won = -1; this.picks = [null, null]; this.round = null; this.gateBroken = false; this.result = null; this.log = []; this.opens = [[], []];
    for (const t of [0, 1]) if (!this.sides[t].officers.length) this.picks[t] = [];      // 병사들만 있는 편은 고를 장수가 없다
    if (this.use[0] === 'heobo' && this.use[1] !== 'heobo') this.order0 = false;      // 허보를 쓰면 첫 판부터 적을 보고 고른다
    this.check();
  }

  get siege() { return this.kind === 'siege'; }
  get defender() { return this.siege ? 1 - this.attacker : -1; }

  // ── 누가 나설까
  // 이번 판에 고르는 차례 [먼저, 나중]. 서로 모르게 고를 때는 null
  order() { const h = [0, 1].map(t => this.use[t] === 'heobo'); if (h[0] !== h[1]) return h[0] ? [1, 0] : [0, 1]; return this.won >= 0 ? [this.won, 1 - this.won] : null; }
  turn() { if (this.phase !== 'pick') return null; for (const t of this.order() || [0, 1]) if (!this.picks[t]) return t; return null; }
  // t가 볼 수 있는 상대의 선택. 볼 수 없으면 null
  seen(t) { const o = this.order(); return o && o[1] === t ? this.picks[1 - t] : null; }
  // 장수 없이 병사들만 있는 편인가. 한 판을 지면(gone) 더 싸우지 않는다
  crowd(t) { const s = this.sides[t]; return !s.officers.length && !!s.mobs && !s.gone && s.mobs.some(m => m.n > 0); }
  able(t) { return this.sides[t].state.map((q, i) => (q.out ? -1 : i)).filter(i => i >= 0); }
  choices(t) {
    const s = this.sides[t];
    return s.officers.map((off, i) => { const q = s.state[i]; return { i, off: { ...off, hp: q.hp, mp: q.mp, ult: q.ult }, troops: s.troops[i], full: s.full[i], hp: q.hp, mp: q.mp, mpMax: full(off), tired: q.tired, ult: q.ult, state: q.out ? 'out' : q.stay ? 'stay' : q.fought ? 'rested' : 'fresh', why: q.out ? WHY[q.why] || '' : '' }; });
  }
  choose(t, i, j) {
    if (this.phase !== 'pick') return false; const L = this.able(t); if (!L.includes(i)) return false; const p = [i];
    if (this.per > 1 && L.length > 1) p.push(j !== i && L.includes(j) ? j : L.filter(k => k !== i).sort((a, b) => this.sides[t].troops[b] - this.sides[t].troops[a])[0]);
    this.picks[t] = p; return true;
  }
  // 장수가 설 자리: 판과 판 사이에서만 바꾼다. 받아들였으면 true
  setPost(t, i, post) { const o = this.sides[t]?.officers[i]; if (this.phase !== 'pick' || !o || !POST.includes(post)) return false; o.post = post; return true; }
  // 진: 판과 판 사이에서만 바꾼다. 받아들였으면 true
  setPlan(t, plan) { const p = cleanPlan(plan); if (this.phase !== 'pick' || !this.sides[t] || !p) return false; this.sides[t].plan = p; return true; }
  // t 편이 이번 판에 설 진. 컴퓨터가 고르는 편은 나설 장수를 정해야 알 수 있다(그 전에는 null). shown은 두 편이 바로 앞 판에 선 진
  planOf(t) {
    const s = this.sides[t], P = this.picks[t]; if (s.mine || s.human || this.lab || (!this.no && s.plan)) return s.plan || BASE; if (!P) return null; const z = this.zones[this.front], who = (q, L) => L.map(i => ({ id: q.officers[i].id, troop: q.officers[i].troop, men: q.troops[i], str: q.officers[i].str }));
    return styleFor({ me: who(s, P), foe: this.picks[1 - t] ? who(this.sides[1 - t], this.picks[1 - t]) : [], land: z.terrain, up: z.up == null ? 0 : z.up === t ? 1 : -1, keep: z.terrain === 'gate' && this.defender === t, level: this.levelOf(t), last: this.shown[1 - t], seed: this.seed, no: this.no, t });
  }
  autoChoose(t) { const v = this.per > 1 && this.able(t).length > 1 ? pickTwo(this, t) : [pickOne(this, t)]; return this.choose(t, v[0], v[1]); }

  // ── 한 판 시작
  begin() {
    if (this.phase !== 'pick') return null; for (let t = this.turn(); t !== null; t = this.turn()) this.autoChoose(t); const plans = [0, 1].map(t => this.planOf(t)); this.no++;      // 진은 이번 판을 세기 전에 정한다: 고르는 화면이 미리 물은 것과 같아야 한다
    const f = this.front, siege = this.siege, z = this.zones[f], D = this.defender, gate = z.terrain === 'gate', edge = this.sides.some(s => s.officers.length > 3) ? RULE.edgeBig : RULE.edge;
    const zone = { ...z, home: gate ? D : f < 2 ? 0 : f > 2 ? 1 : null, wall: this.wall, broken: gate && this.gateBroken, thin: this.thin };
    const sides = this.sides.map((s, t) => {
      const P = this.picks[t]; let stay = 0; s.plan = plans[t];
      s.state.forEach((q, i) => {                                                    // 쉬는 장수의 병사는 숨을 돌리고, 이어 싸우는 장수에게는 기세가 붙는다. 체력과 기력과 병사는 그대로다
        if (q.out) return; if (P.includes(i)) { if (q.stay) { stay = 1; q.mp = mpOf(s.officers[i], q.mp + RULE.mpStay); } return; }
        if (q.fought) { q.mp = mpOf(s.officers[i], q.mp + RULE.mpRest); q.tired = Math.max(0, q.tired - 1); } q.stay = false;
      });
      return { faction: s.faction, human: s.human, mine: s.mine, officers: P.map(i => ({ ...s.officers[i], hp: s.state[i].hp, mp: s.state[i].mp, ult: s.state[i].ult, more: this.ahead(t), gauge: 0 })), troops: P.map(i => s.troops[i]), full: P.map(i => s.full[i]), plan: s.plan, ...(s.mobs && mobs(s, P)), tactic: this.use[t], ai: s.human ? null : { level: this.levelOf(t) }, spirit: stay, edge: edge * (t ? Math.max(0, f - 2) : Math.max(0, 2 - f)) };
    });
    const r = this.round = new Round({ seed: mixSeed(this.seed + this.no * 7919), zone, sides, limit: this.lab?.limit || RULE.limit, difficulty: this.difficulty, lab: !!this.lab, auto: this.auto }); r.no = this.no; this.shown = plans;
    for (const t of [0, 1]) {
      this.picks[t].forEach((i, k) => { const q = this.sides[t].state[i]; q.fought++; for (const S of r.squads[t]) if (S.k === k) S.stamina = Math.max(55, 100 - RULE.tire * q.tired); });
      const cap = this.sides[t].human ? null : new Commander(this, t, sides[t].ai.level), trick = Trick.of(this, t, r); r.brain[t] = cap || trick ? { cap, trick, think(R, T) { this.trick?.step(R); this.cap?.think(R, T); } } : null;
    }
    if (this.lab || r.off.some(L => !L.length)) labOn(this, r); this.men = sides.map(s => s.troops); this.phase = 'round'; return r;
    function mobs(s, P) { const n = P.map(i => s.troops[i]).concat(s.mobs.map(m => Math.round(m.n))); return { officers: P.map(i => ({ ...s.officers[i], hp: s.state[i].hp, mp: s.state[i].mp, ult: s.state[i].ult, gauge: 0 })).concat(s.mobs.map(mobOff)), troops: n, full: n }; }
  }
  // 이번 판을 이기면 나선 장수가 몇 판을 더 싸워야 할까(어림): 남는 적장의 수와, 적의 끝 구역까지 남은 걸음 가운데 적은 쪽. 쉬는 짝이 있으면 나눠 맡는다. 기력을 나눠 쓰는 데 본다(brain.js의 thrift)
  ahead(t) {
    if (this.lab) return 0; const n = Math.max(1, this.picks[t].length), foes = this.able(1 - t).length - this.picks[1 - t].length, way = t ? this.front : this.zones.length - 1 - this.front, mates = this.able(t).length - this.picks[t].length;
    return Math.max(0, Math.min(Math.ceil(foes / this.per), way)) / (1 + .5 * mates / n);
  }
  // 컴퓨터의 솜씨: 사람과 맞선 편은 난이도를 따르고(맡겼을 때도), 나머지는 보통이다
  levelOf(t) { return this.sides[t].level ?? (this.sides[1 - t].mine && !this.sides[t].mine ? this.difficulty : 1); }

  // ── 한 판이 끝난 뒤
  finish() {
    const r = this.round; if (!r?.over || this.phase !== 'round') return null; if (this.lab) this.tale = tale(r); const w = r.over.winner, how = r.over.how, from = this.front, fell = [[], []], lost = [0, 0], P = this.picks;
    for (const t of [0, 1]) {
      const s = this.sides[t], live = P[t].map(() => 0); for (let i = 0; i < r.n; i++) if (r.team[i] === t && r.hp[i] > 0 && !r.guest[i] && r.sqs[r.sq[i]].k < live.length) live[r.sqs[r.sq[i]].k]++;
      const sum = live.reduce((a, b) => a + b, 0) || 1, all = r.over.left[t];
      P[t].forEach((i, k) => {
        const o = r.off[t][k], q = s.state[i], men = this.men[t][k], left = Math.min(Math.max(men, menAt(s.officers[i].lv || 1)), P[t].length > 1 ? Math.round(all * live[k] / sum) : all), down = men - left, stands = w === t && !o.out;
        s.troops[i] = stands ? Math.max(1, left) : left; lost[t] += down;
        q.hp = Math.min(q.hp, Math.max(stands ? 1 : 0, Math.round(o.hp))); q.mp = Math.round(o.mp); q.ult = !!o.ult; q.stay = stands; q.tired = stands ? q.tired + 1 : q.tired;
        if (!stands) { q.out = true; q.fell = o.why === 'fall' || o.hp <= 0; q.why = q.fell ? 'fall' : w < 0 ? 'draw' : o.why === 'rout' ? 'rout' : how === 'withdraw' ? 'withdraw' : 'time'; if (q.fell) fell[t].push(s.officers[i].id); }
      });
      if (!s.officers.length && s.mobs && !this.lab) {                                // 장수 없는 편: 무리마다 남은 수가 다음 판으로 이어진다
        const all = Math.max(0, Math.round(r.over.left[t])), had = s.mobs.reduce((a, m) => a + m.n, 0), k = had ? Math.min(1, all / had) : 0; let left = Math.min(had, all); lost[t] = had - left;
        s.mobs.forEach((m, i) => { m.n = i < s.mobs.length - 1 ? Math.min(left, Math.round(m.n * k)) : left; left -= m.n; }); if (w !== t) s.gone = true;
      }
      const c = r.brain[1 - t]?.cap; this.opens[t].push(c?.saw || 'hold');
    }
    const ids = t => { const L = P[t].map(i => this.sides[t].officers[i].id); return this.per > 1 || !L.length ? L : L[0]; }, gate = this.siege && this.zones[from].terrain === 'gate' && w === this.attacker && !this.gateBroken; if (gate) this.gateBroken = true;
    if (w >= 0) this.front += w ? -1 : 1; this.won = w;
    this.log.push({ no: this.no, zone: from, off: [ids(0), ids(1)], winner: w, how, fallen: this.per > 1 ? fell.flat() : fell.flat()[0] || null, lost, sec: Math.round(r.over.sec ?? r.tick / 30), held: !!r.over.held });
    this.picks = this.sides.map(s => (s.officers.length ? null : [])); this.round = null; this.phase = 'pick'; const to = Math.max(0, Math.min(4, this.front)), off = to !== this.front; this.front = to;
    if (how === 'withdraw') this.end(w, 'withdraw'); else if (off) this.end(w, 'home'); else this.check();
    return { no: this.no, winner: w, how, from, to, lost, fallen: fell.flat()[0] || null, fell, gate, held: !!r.over.held, result: this.result };
  }
  // 나설 장수가 없거나 판을 다 쓰면 끝난다
  check() {
    if (this.lab) { if (this.no) this.end(this.won, 'cap'); return; }                     // 실험장은 한 판으로 끝난다
    const a = this.able(0).length || +this.crowd(0), b = this.able(1).length || +this.crowd(1);
    if (!a || !b) this.end(a ? 0 : b ? 1 : -1, 'empty'); else if (this.no >= this.cap) this.end(this.front > 2 ? 0 : this.front < 2 ? 1 : -1, 'cap');
  }
  end(winner, how) {
    this.phase = 'over'; const id = (t, i) => this.sides[t].officers[i].id;
    this.result = { winner, how, rounds: this.no, front: this.front, gate: this.gateBroken, fallen: [0, 1].map(t => this.sides[t].state.flatMap((q, i) => (q.fell ? [id(t, i)] : []))), fought: [0, 1].map(t => this.sides[t].state.flatMap((q, i) => (q.fought ? [id(t, i)] : []))), plan: this.sides[0].plan || BASE, igan: this.igan(), troops: this.sides.map((s, t) => Object.fromEntries(s.troops.map((n, i) => [id(t, i), Math.max(0, Math.round(n))]))), full: this.sides.map((s, t) => Object.fromEntries(s.full.map((n, i) => [id(t, i), n]))), hp: this.sides.map((s, t) => Object.fromEntries(s.state.map((q, i) => [id(t, i), share(q, s.officers[i])]))), ult: this.sides.map((s, t) => Object.fromEntries(s.state.map((q, i) => [id(t, i), !!q.ult]))), ...(this.sides.some(s => s.mobs) && { mobs: this.sides.map(s => (s.officers.length ? 0 : (s.mobs || []).reduce((n, m) => n + Math.round(m.n), 0))) }), log: this.log };
  }

  // 편마다 이간계의 덕을 보나(상대 편에서 싸운 장수들의 충성이 떨어진다). 막혔거나 쓰지 않았으면 null. 충성을 떨어뜨리는 일은 천하(world)가 한다
  igan() { return this.use.map((id, t) => (id === 'igan' ? { back: !!this.turned[t]?.back, wit: this.sides[t].wit } : null)); }

  // ── 저장. 한 판이 도는 동안에는 저장하지 않는다
  save() {
    if (this.phase === 'round') return null; const { seed, kind, zones, attacker, wall, per, difficulty, cap, name, sides, use, turned, phase, front, no, won, gateBroken, result, log, opens, order0, shown, auto } = this;
    return clone({ v: 1, seed, kind, zones, attacker, wall, per, difficulty, cap, name, sides, use, turned, phase, front, no, won, gateBroken, result, log, opens, order0, shown, ...(auto && { auto }) });
  }
  // 예전 저장에 있던 예비 병사와 구호, 진형, 둘째 병종, 기병은 없는 것으로 읽는다(진은 두 겹, 병종은 그 장수의 것). 남은 병사와 체력, R을 썼는지는 저장한 그대로다.
  // 무장기는 저장된 그대로 쓴다(비법서로 익힌 것도 있다). 이제 없는 무장기만 그 자리의 갈래 무장기로 바꾸고, 찍은 단계(arts)가 없는 예전 저장은 레벨에 맞게 채운다. 그래서 무장기가 바뀌어도 하다 만 전투가 이어진다
  static load(j) {
    j = clone(j); j.shown ??= [null, null]; for (const s of j.sides) { delete s.reserve; delete s.formation; delete s.plain; s.plan = cleanPlan(s.plan) || (s.mine ?? s.human ? { style: 'base' } : null); s.tactic = known(s.tactic); s.troops = s.troops.map((n, i) => (s.state[i].out ? n : Math.max(1, Math.round(n)))); } j.use = j.use.map(known); j.turned = (j.turned || [null, null]).map(q => (q && known(q.id) ? q : null));
    for (const s of j.sides) for (const o of s.officers) if (OFFICER[o.id]) { o.skills = kitOf(o.id).skills.map((id, i) => (SKILLS[o.skills?.[i]] ? o.skills[i] : id)); o.arts ??= autoArts(o.id, o.lv || 1); }
    for (const s of j.sides) { s.mine ??= !!s.human; s.officers = s.officers.map(o => placed(o, s.mine)); s.state.forEach((q, i) => { q.ult = !!q.ult; q.mp = mpOf(s.officers[i], q.mp); }); }
    const b = new Battle({ ...j, sides: j.sides.map(s => ({ ...s, troops: s.full })) }); Object.assign(b, j, { picks: j.sides.map(s => (s.officers.length ? null : [])), round: null }); return b;
  }
}
