// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 적장의 판단. 한 편을 한 Commander가 맡고, 장수마다 Captain 하나가 명령을 내리고 무장기를 쓴다.
// 병사와 장수의 움직임은 Round가 하고, 여기서는 r.order, r.cast, o.stance만 쓴다. 전장은 r.sense로 읽는다.
// 버릇: charge 돌격형(물러나는 적을 끝까지 쫓는다) · hold 버티기형(먼저 움직이지 않는다) · trick 꾀보형(흩어지고, 물러나는 척한다) · hunt 사냥형(장수 혼자 적장을 쫓는다)
import { GEO, K } from './const.js';
import { rand } from './rand.js';
import { best, foil, hushed } from './brain.js';
import { heeds } from './officers.js';

const SWORD = 0, SPEAR = 1, BOW = 2, CAV = 3;
// 솜씨 세 단계: 돌격이 맞붙은 뒤 이만큼(초) 몰아치고 걸음을 늦춘다(burst), 앞서 달려들 확률(dash), 판단하는 간격(tick), 무장기를 아끼는 정도, 겨눔이 빗나가는 폭(m), 맞붙은 동안 병사를 모아 밀 확률, 장수가 맨 앞에 설 확률
const SKILL = [{ burst: 8, dash: .7, react: 36, save: .55, miss: 5.4, pack: 0, lead: .3 }, { burst: 3.6, dash: .85, react: 15, save: .95, miss: .8, pack: .15, lead: .75 }, { burst: 3, dash: 1, react: 11, save: 1.08, miss: 0, pack: 1, lead: 1 }];

const MATE = 25;                                  // 버티기형은 짝의 병사들이 이만큼(m) 앞서 가면 따라나선다
const FULLT = [46, 56];                            // 이만큼(초) 지나면 버티거나 물러나 숨을 고르지 않고 맞붙는다: 여느 병사, 궁병(그때까지는 멀리서 쏜다)

export class Commander {
  constructor(b, t, level = 1) {
    this.t = t; this.level = Math.max(0, Math.min(2, level | 0)); this.caps = null; this.saw = null;
    // 상대가 세 번 이어서 같은 방식으로 시작했으면 이번에는 대비한다
    const L = b?.opens?.[1 - t] || [], a = L.slice(-3); this.read = b?.sides?.[1 - t]?.human && a.length === 3 && a.every(x => x === a[0]) && a[0] !== 'hold' ? a[0] : null;
  }
  think(r, t) {
    this.caps ||= r.off[t].map((o, k) => new Captain(this, r, t, k)); this.watch(r); for (const c of this.caps) c.think(r);
  }
  // 사람이 이끌던 병사를 이어받는다. cmd는 사람이 마지막으로 내린 명령, at은 그때(tick). 지금 하고 있는 일에서부터 생각을 이어 간다
  resume(r, cmd, at) {
    this.caps ||= r.off[this.t].map((o, k) => new Captain(this, r, this.t, k));
    for (const c of this.caps) { c.cmd = cmd === 'hold' || cmd === 'advance' || cmd === 'charge' || cmd === 'retreat' ? cmd : ''; c.lock = 0; c.packed = false; c.next = r.tick; if (cmd === 'charge') { c.chargedT = at; c.hitAt = 0; } if (cmd === 'retreat') c.backT = at; }
  }
  // 상대가 8초 안에 처음 내린 명령을 적어 둔다. 버티기만 내렸으면 'stand'다(아무 명령도 없던 'hold'와 다르다)
  watch(r) {
    if (this.saw || r.tick > 240 || r.tick % 6) return; for (const S of r.squads[1 - this.t]) if (S.n0 && S.order !== 'hold') { this.saw = S.order; return; }
    if (r.tick === 240 && r.first[1 - this.t] === 'hold') this.saw = 'stand';
  }
}

export class Captain {
  constructor(C, r, t, k) {
    const o = r.off[t][k]; this.C = C; this.t = t; this.k = k; this.L = SKILL[C.level]; this.level = C.level; this.habit = C.plain ? null : o.habit || null; this.next = Math.round(6 + rand(r.seed, 3, t * 2 + k, 401) * 26); this.told = null; this.loose = 0;
    this.cmd = 'hold'; this.lock = 0; this.quiet = 0; this.chargedT = -9999; this.fullT = [0, 0, 0, 0]; this.dodgeT = -9999; this.foeN = 0; this.dodged = false; this.feints = 0; this.last = { arrow: 0, T: 0 }; this.poked = 0; this.said = {}; this.backT = -9999; this.metT = -1; this.huntT = -1; this.waitT = 0; this.hitAt = 0;
    const R = i => rand(r.seed, 5, t * 2 + k, 410 + i); this.nerve = R(0); this.r2 = R(1); this.packs = this.habit !== 'hunt' && (R(2) < this.L.pack || (this.habit === 'trick' && C.level > 0)); this.rageT = -1; this.shot0 = 0; this.leads = R(3) < this.L.lead; this.packed = false; this.packT = 0; this.roused = 0;
  }
  say(r, key) { if (this.said[key]) return; this.said[key] = 1; r.ev.push({ t: 'say', team: this.t, o: this.k, key }); }
  go(r, cmd, lock = 0) { if (cmd !== this.cmd) { this.cmd = cmd; this.packed = false; r.order(this.t, cmd, this.k); if (cmd === 'charge') { this.chargedT = r.tick; this.hitAt = 0; } if (cmd === 'retreat') this.backT = r.tick; } if (lock) this.lock = r.tick + Math.round(lock * 30); return true; }

  think(r) {
    const { t, k } = this, T = r.tick, o = r.off[t][k]; if (!o || o.out || o.flight >= 0 || r.over) return; if (o.ledT && T >= o.ledT) { o.ledT = 0; if (!o.driven) r.command(t, null, k, true); } if (this.loose || r.magic.signs.length) this.answer(r, o, T); if (T < this.next) return; this.next = T + this.L.react + Math.round(rand(r.seed, T, t * 2 + k, 402) * 6);
    const foe = r.off[1 - t][k] && !r.off[1 - t][k].out ? r.off[1 - t][k] : r.off[1 - t].find(q => !q.out); if (!foe) return; if (foe.flight >= 0) this.next = Math.min(this.next, T + 8); const s = r.sense.state(t, k), e = r.sense.state(1 - t, foe.k); if (s.engaged > .1 && this.metT < 0) this.metT = T;
    this.arrows(r, T); this.stand(r, o, foe, s, e); if (!this.C.mute?.(k)) this.cast(r, o, foe, s, e, T); if (T >= this.lock && !this.loose) this.command(r, o, foe, s, e, T); if (this.packs && !this.loose) this.pack(r, foe, s, T);
  }
  // 적이 R을 알렸다: 알아차렸으면 붙잡아 끊어 보고, 그 땅에 우리 병사가 서 있으면 흩었다가 떨어진 뒤에 다시 모은다
  answer(r, o, T) {
    if (this.loose) { if (T >= this.loose) { this.loose = 0; r.order(this.t, 'close', this.k); } return; }
    for (const q of r.magic.signs) {
      if (q.team === this.t || q === this.told || !heeds(r, o, q)) continue; if (!o.driven && !this.C.mute?.(this.k)) foil(r, o); this.told = q; let m = 0; for (const S of r.squads[this.t]) if (S.k === this.k && S.n > 0) for (const L of S.files) for (const i of L) if (r.hp[i] > 0 && q.A.has(r.x[i], r.z[i])) m++;
      if (m > 2) { r.order(this.t, 'scatter', this.k); this.loose = q.t1 + 24; return; }
    }
  }
  // 맞붙은 동안 적의 무장기가 아직 멀었으면 어깨를 붙여 밀고, 찰 때쯤이면 풀어 준다(모인 병사는 무장기에 크게 당한다)
  pack(r, foe, s, T) {
    const far = foe.threat(.74) < .7, on = far && s.engaged > .15 && (this.cmd === 'advance' || this.cmd === 'hold');
    if (on === this.packed || (on && T < (this.packT || 0))) return; this.packed = on; this.packT = T + 150; r.order(this.t, on ? 'gather' : this.cmd || 'advance', this.k);
  }
  // 요즘 6초 동안 화살에 얼마나 잃었나
  arrows(r, T) { if (T - this.last.T < 90) return; const n = r.stats[1 - this.t].arrow; this.poked = this.poked * .5 + (n - this.last.arrow); this.last = { arrow: n, T }; }

  // ── 장수가 설 자리
  stand(r, o, foe, s, e) {
    const hp = o.hp / o.hpMax; if (r.tick < this.forceT) { o.stance = this.force; return; }                  // 앞을 내다보는 머리가 정해 준 자리
    if (this.habit === 'hunt') { const on = hp > .16 && (s.gap < 58 || r.tick > 240) && r.tick > 60; if (on && o.stance !== 'hunt') this.say(r, 'hunt'); o.stance = on ? 'hunt' : hp > .16 ? null : 'rear'; return; }          // 나서기 전에는 병사들과 함께 걷는다
    if (o.target === foe.id && hp > .3) { o.stance = s.gap < 44 ? 'hunt' : null; return; }
    o.stance = hp < .2 || (this.shut(r, o, s, e) && hp < .5) ? 'rear' : o.post === 'rear' ? null : this.habit === 'charge' ? (r.tick < this.huntT ? 'hunt' : s.gap < 41 ? 'front' : null) : this.leads && hp > .3 && s.type !== BOW && s.gap < 41 ? 'front' : null;
  }

  // 십면매복에 걸려 달아나지 못하는데 크게 밀린다: 장수는 뒤에 서고 병사는 버티며, 무장기를 아끼지 않는다
  shut(r, o, s, e) { return r.shut[this.t] && !o.horse && (s.men < e.men * .5 || o.hp < o.hpMax * .35); }

  // ── 무장기: 많이 쓰러질 때를 기다리되, 오래 기다릴수록 눈높이를 낮춘다
  cast(r, o, foe, s, e, T) {
    if (hushed(r, o) || o.cmd?.t === 'skill') return; const bar = Math.max(.3, this.L.save - (!o.more && o.mp >= o.costs.reduce((n, c, i) => n + (o.owns(i) ? c : 0), 0) ? .1 : 0) - (s.morale < 35 ? .2 : 0) - (this.shut(r, o, s, e) ? .25 : 0)), b = best(r, o, this.fullT, T > 60 * 30 ? .1 : .055, foe.hp < foe.hpMax * .4 ? 10 : 5, bar); if (!b || b.v < bar) return;                               // 자리마다 찬 뒤로 얼마나 기다렸나
    let m = b.a.q ? 0 : this.L.miss; const u = (rand(r.seed, T, this.t, 403) - .5) * 2, v = (rand(r.seed, T, this.t, 404) - .5) * 2, off = () => { const ax = b.a.ax + u * m, az = b.a.az + v * m, n = r.sense.expect(o, b.i, ax, az); return r.sense.scant(o, b.i, { ax, az, n, m: r.sense.hitN, foe: r.sense.foe }); };
    while (m > .4 && !b.a.aid && off()) m = m > 1 ? m / 2 : 0;                                   // 서툴러도 빈 땅에 쓰지는 않는다: 빗나가는 폭을 줄여 가며 다시 겨눈다
    r.cast(this.t, b.i, b.a.ax + u * m, b.a.az + v * m, this.k, true);
  }

  // ── 병사에게 내리는 명령
  command(r, o, foe, s, e, T) {
    const h = this.habit, read = this.C.read, wise = () => { if (!this.said.again && T > 24) this.say(r, 'again'); };
    if (!e.men && s.men) return this.go(r, s.type === BOW && s.stamina < 30 ? 'advance' : 'charge');        // 적병이 모두 쓰러졌다: 남은 병사는 적장에게 몰려간다
    if (s.type !== BOW && s.stamina > 15 && e.men < s.men * .25) return this.go(r, 'charge');               // 넷에 하나도 남지 않은 적에게는 모두 달려들어 끝낸다
    if (this.shut(r, o, s, e)) return this.go(r, 'hold');
    if (T > (s.type === BOW ? FULLT[1] : FULLT[0]) * 30) return this.go(r, s.stamina > 25 && s.engaged < .3 ? 'charge' : 'advance');              // 오래 끌었다: 쉬지도 기다리지도 않고 끝을 본다
    if (this.dodge(r, foe, s, e, T)) return;
    if (read && read === 'retreat' && h === 'charge') { if (e.order === 'retreat') wise(); } else if (read && this.counter(r, s, e, T, read)) { wise(); return; }
    if (this.cross(r, s, e, T)) return; if (h === 'charge' && this.chase(r, s, e, T, read)) return; if (h === 'hold' && this.wait(r, s, e, T)) return; if (h === 'trick' && this.feint(r, s, e, T)) return;
    this.basic(r, s, e, T);
  }

  // 꾀보형은 적의 무장기가 찬 것만 보아도 미리 병사를 흩는다. 흩은 동안에는 돌격에 약하다
  dodge(r, foe, s, e, T) {
    if (this.habit !== 'trick') return false; const near = Math.abs(foe.x - r.off[this.t][this.k].x) < 58;
    if (this.cmd === 'scatter') { const spent = foe.casts !== this.foeN; if (spent || T - this.dodgeT > 9 * 30) { this.dodged = !spent; this.cmd = ''; return false; } return true; }
    if (!(foe.threat(.86) > 0)) { this.dodged = false; return false; } if (!near || T - this.dodgeT < (this.dodged ? 16 : 12) * 30) return false;
    this.dodged = true; this.dodgeT = T; this.foeN = foe.casts; this.go(r, 'scatter'); this.say(r, 'trick'); return true;
  }
  // 닫힌 성문을 치는 쪽은 물가에서 12초 넘게 서성이지 않는다. 다리 건너에 발을 붙일 때까지 밀고 나간다. 다리에서는 25초까지 기다려 본다
  cross(r, s, e, T) {
    const g = r.ground; if (!g.river || r.zone.broken || g.def === this.t || T < (g.kind === 'gate' ? 12 : 25) * 30) return false; if (this.cmd === 'charge') { if (s.stamina > 30 && T - this.chargedT < 210) return true; return this.go(r, 'advance', 1); }
    if (g.kind !== 'gate' && (s.engaged > .1 || e.engaged > .1)) return false; if (this.level && s.type !== BOW && s.engaged < .1 && s.gap < 20 && s.stamina > 62 && T - this.chargedT > 600) return this.go(r, 'charge'); return this.go(r, 'advance');
  }
  // 돌격형: 틈만 나면 달려들고, 물러나는 적은 끝까지 쫓는다
  chase(r, s, e, T, read) {
    const flee = e.order === 'retreat' && read !== 'retreat';
    if (flee && s.stamina > 8) { if (T - this.chargedT > 30) this.say(r, 'chase'); this.huntT = T + 100; return this.go(r, 'charge', 1.2); }
    if (r.ground.kind === 'gate' && r.ground.def === this.t) { this.basic(r, s, e, T); return true; }                                     // 성을 지킬 때는 적이 물러나야 뛰쳐나간다
    if (this.cmd === 'charge') { if (s.stamina < 30 || (T >= this.huntT && T - this.chargedT > (s.engaged > .12 ? 200 : 260))) return this.go(r, 'advance', 3); return true; }
    if (s.type === BOW) { this.basic(r, s, e, T); return true; } if (s.gap < (s.type === CAV ? 51 : 29) && s.stamina > (s.engaged > .15 ? 72 : 58) && T - this.chargedT > (s.engaged > .15 ? 900 : 420)) return this.go(r, 'charge'); return this.go(r, 'advance');
  }
  // 버티기형: 버티고 서서 적이 지치기를 기다린다. 화살을 맞거나 적이 지치면 그때 나선다
  wait(r, s, e, T) {
    const shot = r.stats[1 - this.t].arrow - this.shot0 > s.men0 * [.09, .06, .045][this.level], tired = e.stamina < 46 || e.morale < 42, bored = this.metT < 0 && T > 42 * 30;
    if (s.type === BOW && s.shooting < .4 && s.engaged < .1 && T > 90 && s.gap > K.range * .85) return this.go(r, 'advance', 1.5);
    if (T < this.rageT) { if (this.cmd === 'charge' ? s.stamina > 18 : s.stamina > 45) return this.go(r, 'charge'); return this.go(r, 'advance'); }
    if (this.roused) { if (s.engaged < .05 && s.gap > 20 && T > this.roused + 300 && !shot) { this.roused = 0; return this.go(r, 'hold'); } return false; }
    if (this.mate(r)) { this.roused = T; return false; }
    if (!this.waitT) this.waitT = T; if (T - this.waitT > 200 && s.engaged < .1 && s.gap > 10) this.say(r, 'wait'); if (shot || tired || bored) { this.roused = T; if (shot) { this.shot0 = r.stats[1 - this.t].arrow + s.men0; this.say(r, 'poked'); if (s.type !== BOW) { this.rageT = T + [22, 16, 9][this.level] * 30; return this.go(r, 'charge'); } } return false; } return this.go(r, 'hold');
  }
  // 짝의 병사들이 벌써 맞붙었거나 MATE m 앞서 갔다: 혼자 서서 구경하지 않고 함께 간다
  mate(r) { if (r.off[this.t].length < 2) return false; const j = 1 - this.k, F = k => Math.max(-1e9, ...r.squads[this.t].filter(S => S.k === k && S.n > 0 && !S.exit).map(S => S.ax * S.dir)); return r.sense.state(this.t, j).engaged > .1 || F(j) - F(this.k) > MATE; }
  // 꾀보형: 맞붙기 직전에 겁먹은 척 물러나고, 따라오면 되돌아서 달려든다. 싸우다가도 이따금 한 번 더 한다
  feint(r, s, e, T) {
    const on = e.order === 'charge' || e.order === 'advance';
    if (this.cmd === 'retreat') { if (T - this.backT < 72 + 36 * this.nerve) return true; return this.go(r, on && s.gap < 37 && s.type !== BOW && s.stamina > 25 ? 'charge' : 'hold', 2.2); }
    if (r.ground.river || this.feints > 1 || !this.room(r)) return false;
    const early = !this.feints && this.metT < 0 && on && s.gap > 13.6 && s.gap < 32 && this.r2 < .8, late = s.engaged > .25 && s.engaged < .9 && this.nerve < .3 && T - this.metT > 30 * (9 + 9 * this.r2) && s.stamina > 45 && s.morale > 50 && T < 60 * 30;
    if (early || late) { this.feints = late ? 2 : 1; this.said.feint = 0; this.say(r, 'feint'); return this.go(r, 'retreat', 1); } return false;
  }
  // 같은 시작을 세 번 본 뒤의 대비
  counter(r, s, e, T, read) {
    // 버티고 선 줄에는 달려들지 않는다. 기다리지도 않고 걸어가서, 맞붙으면 어깨를 붙여 밀어낸다(모인 틈에 무장기를 맞으면 크게 당한다)
    if (read === 'stand') { if (s.type === BOW || e.order !== 'hold' || T > 30 * 30 || s.engaged > .12 || this.cmd === 'charge') return false; this.packs = true; return this.go(r, 'advance'); }
    if (T > 20 * 30 || s.engaged > .2 || this.cmd === 'charge') return false;
    if (read === 'charge') { if (s.type === CAV) return false; if (e.order === 'charge' && s.gap < 44) return this.go(r, 'hold', 3); return this.go(r, s.type === BOW && s.gap > K.range * .9 ? 'advance' : 'hold'); }
    if (read === 'advance' && s.type !== BOW && s.gap < 25 && s.stamina > 60) return this.go(r, 'charge', 2.5);
    if (read === 'retreat') return this.go(r, s.gap > 41 ? 'advance' : 'hold', 1); return false;
  }

  // ── 버릇이 없는 장수의 싸움. 병종과 땅에 맞춘다
  basic(r, s, e, T) {
    const { ground: g } = r, my = s.type, his = e.type, eng = s.engaged > .12, up = g.up === null ? 0 : g.up === this.t ? 1 : -1, guard = g.kind === 'gate' && g.def === this.t, sure = this.level > 0;
    if (this.cmd === 'retreat' && my !== BOW) { if (T - this.backT < 100 && s.gap < 41) return; this.cmd = ''; }
    // 끝내기: 적이 크게 줄었으면 몰아친다
    if (sure && my !== BOW && eng && e.men < s.men * .55 && s.stamina > 40 && T - this.chargedT > 240) return this.go(r, 'charge', 2);
    if (this.cmd === 'charge') { if (eng) this.hitAt ||= T; if (s.stamina < (my === CAV ? 34 : 30) || (eng && T - this.hitAt > this.L.burst * 30)) return this.go(r, 'advance'); return; }   // 첫 충돌이 가장 세다. 부딪힌 뒤에는 걸음을 늦춰 숨을 아낀다
    if (my === BOW) return this.bows(r, s, e, T, eng, guard);
    if (sure && s.stamina < 26 && s.press > -.1 && e.order !== 'charge') return this.go(r, 'hold', 4);
    if (guard && e.share > .4 && !(his === BOW && this.poked > s.men0 * .02)) return this.go(r, 'hold');   // 성문 앞에서는 다리 끝을 지킨다. 해자 건너에서 화살만 쏘면 뛰쳐나간다
    // 적이 온통 달려들면 보병은 멈춰 서서 받아 낸다. 먼 길을 달려온 적이 먼저 지친다
    if (sure && my !== CAV && e.order === 'charge' && T > 60 && (eng ? T - this.metT < 150 : s.gap < 60)) return this.go(r, 'hold');
    if (!eng) {
      if (my === SPEAR && his === CAV) return this.go(r, s.gap < 46 && e.order !== 'hold' && e.order !== 'retreat' ? 'hold' : 'advance');   // 달려오는 말에는 창을 세운다
      if (my === SWORD && his === CAV && sure && e.order === 'charge' && s.gap < 34) return this.go(r, 'hold', 2);
      if (g.water && sure && his !== BOW && this.shore(r, s, e, T)) return this.go(r, 'hold');                                 // 강과 여울에서는 적이 물에 들어오기를 기다린다
      if (up > 0 && sure && his !== BOW && T < 26 * 30) { if (s.gap < 25 && s.stamina > 60) return this.go(r, 'charge'); if (s.gap < 58) return this.go(r, 'hold'); }
      const reach = his === BOW ? (my === CAV ? 60 : 50) : my === CAV ? 44 : 25, fit = up < 0 ? .7 : 1, brace = my === CAV && his === SPEAR && e.order === 'hold' && e.engaged < .1;
      if (brace && sure && T < 34 * 30) return this.go(r, s.gap < 51 ? 'hold' : 'advance');                                             // 세워 둔 창에는 바로 달려들지 않는다
      if (s.gap < reach * fit && s.gap > 5 && s.stamina > 58 && T - this.chargedT > 600 && (my === CAV || his === BOW || this.nerve < this.L.dash)) return this.go(r, 'charge');
      return this.go(r, 'advance');
    }
    if (e.mod === 'scatter' && s.stamina > 45 && T - this.chargedT > 260 && this.nerve < [0, .5, 1][this.level]) return this.go(r, 'charge'); return this.go(r, 'advance');
  }
  bows(r, s, e, T, eng, guard) {
    if (eng) return this.go(r, e.type === BOW ? 'advance' : 'hold'); if (guard) return this.go(r, 'hold');
    if (s.shooting >= .5 || this.cmd === 'retreat') { if (this.level && s.gap < (this.cmd === 'retreat' ? 24 : 18) && s.gap > 8 && this.room(r)) return this.go(r, 'retreat'); return this.go(r, 'hold'); }   // 다가오면 자리가 있는 만큼 뒷걸음치며 쏜다
    // 언덕 위와 물 앞에서는 서두르지 않는다: 적이 다가오면 자리를 지키며 쏘고, 적도 서 있으면 얼마쯤 기다렸다가 나선다
    const g = r.ground, good = g.up === this.t || (g.water && e.type !== BOW), still = e.order === 'hold' || e.order === 'retreat'; if (good && T < (still ? 11 + 7 * this.nerve : 45) * 30) return this.go(r, 'hold');
    return this.go(r, 'advance');
  }
  // 물가에서 기다릴 만한가: 아직 물에 들어가지 않았고 적도 건너오지 않았을 때, 인내심만큼
  shore(r, s, e, T) { const S = r.squads[this.t].filter(q => q.k === this.k && q.n > 0), f = Math.max(...S.map(q => q.ax * q.dir)); if (f < -r.ground.water - 8 || f > -r.ground.water + 2.5) return false; if (e.order === 'hold' && T > (9 + 9 * this.nerve) * 30) return false; return s.gap > 13.6 && T < (20 + 14 * this.nerve) * 30; }
  // 뒤로 물러날 자리가 남았나
  room(r) { const S = r.squads[this.t].filter(q => q.k === this.k && q.n > 0); return S.length > 0 && Math.min(...S.map(q => q.ax * q.dir)) > -GEO.retreat + 18; }
}
