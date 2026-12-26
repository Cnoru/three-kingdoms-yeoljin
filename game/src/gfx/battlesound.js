// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 전투에서 일어난 일을 소리로 바꾼다. 소리 이름은 audio/manifest.js의 것이다.
//   const bs = new BattleSound(sound, { pan: x => -1~1, wood: 숲인지 });
//   bs.event(e, x, info)   전투 계산이 알려 준 일 하나.  bs.swing(x)  bs.gate()  bs.cast(skill)  bs.release(skill)
import { artOf } from '../data/skills.js';
import { SND, SND_AT } from './fx/kits.js';
import { ART } from './stateview.js';
import { READY, RELEASE, BUMP, DROP, MOVES } from '../audio/skills.js';

const pick = a => a[(Math.random() * a.length) | 0];
// 병종마다 부딪힐 때 섞이는 소리(칼과 방패, 창, 활, 말)
const CLASH = [['sword', 'sword', 'shield', 'armor'], ['spear', 'spear', 'shield', 'armor'], ['sword', 'armor'], ['sword', 'spear', 'armor', 'hoof']];
// 명령 소리(order-*)는 화면 무리라서 싸움 소리에 묻히거나 느린 시간에 늘어지지 않는다. 화면이 같은 이름을 함께 불러도 한 번만 난다
const ORDER = { hold: [['order-hold', 1]], advance: [['order-advance', 1]], charge: [['order-charge', 1], ['crowd-charge', .8, .25]], retreat: [['order-retreat', 1]], withdraw: [['order-retreat', 1], ['horn', .5, .5]] };
// 군사기가 나타날 때
const TACTIC = { hwagong: [['fire-burst', 1], ['crowd-panic', .7, .5], ['fire-burst', .7, .35]], yeonno: [['arrow-rain', .9, .1]], gyeokmun: [['drum-buff', .8]], heobo: [['gong', .5]], bangye: [['gong', .6], ['drum-rim', .8, .2]] };
const START = new Set(['rush', 'hunt', 'leap', 'zig', 'self', 'taunt', 'part', 'wall', 'call', 'charm', 'decoy', 'blink', 'storm', 'device', 'barrage', 'zone', 'shield', 'undying', 'hide', 'push', 'gust', 'cross', 'lanes', 'snake', 'curve', 'converge', 'star', 'slit', 'belt', 'orbit', 'dance', 'beasts', 'ward', 'flood', 'rake']), GAP = { bolt: .09, shoot: .07, wave: .1, gone: .3, storm: .2, flit: .1, thorn: .12, link: .1, jerk: .12, beasts: 9, venom: .3 }, CUTS = new Set(['blade', 'wind', 'lightning']);      // START: 터지는 순간과 겹치는 사건(SND가 있으면 바탕 소리를 덧붙이지 않는다). CUTS: 맞으면 베이는 갈래
const BEAST = { cheongryong: ['dragon', 1], hochi: ['tiger', 1], maengsu: ['tiger', 1], gangdong: ['tiger', 1] };      // 짐승이 그림에 나오는 무장기: [무엇, 몇 단계부터]
const TWICE = .07;      // 초
const ROARS = L => L?.some(v => v[0] === 'tiger' || v[0] === 'dragon');

export class BattleSound {
  constructor(sound, { pan = () => 0, wood = () => false } = {}) { this.s = sound; this.pan = pan; this.wood = wood; this.at = {}; }
  // 같은 소리가 거의 한순간에 두 번 나면 울림만 지저분해지므로 하나만 낸다. 뒤의 것이 뚜렷이 크면 그것도 낸다
  play(name, o) { const t = performance.now() / 1000 + (o?.delay || 0), g = o?.gain ?? 1, q = (this.near ||= {})[name]; if (q && Math.abs(t - q[0]) < TWICE && g < q[1] * 1.3) return; this.near[name] = [t, g]; this.s?.play(name, o); }
  // 맞은 순간의 소리: 줄을 세우지 않고 바로 그 프레임에 낸다. 같은 소리가 잇달아 나면 높낮이와 크기를 조금씩 바꾼다(k 바꾸는 폭)
  now(name, o = {}, k = .10) { const w = this.wob = ((this.wob || 0) + .382) % 1; this.play(name, { ...o, rate: (o.rate || 1) * (1 + (w * 2 - 1) * k), gain: (o.gain ?? 1) * (.88 + .24 * ((w * 7) % 1)), delay: Math.max(.001, o.delay || 0) }); }
  // 같은 무리의 소리가 한꺼번에 몰리지 않게 사이를 띄운다(초)
  every(key, gap) { const n = performance.now() / 1000; if (n - (this.at[key] ?? -9) < gap) return false; this.at[key] = n; return true; }
  event(e, x, info = {}) {
    const pan = x === undefined ? 0 : this.pan(x); if (e.skill && ART.has(e.t)) { for (const [n, g = 1, d = 0] of SND_AT[e.t]?.[e.skill] || (SND[e.skill] && START.has(e.t) ? [] : MOVES[e.t]) || []) if (!GAP[e.t] || this.every('st-' + e.t + n, GAP[e.t])) this.play(n, { gain: g, pan, delay: d }); return; }
    switch (e.t) {
      case 'clash': this.types = info.types; this.din = Math.min(40, (this.din || 0) + e.n); this.dinX = pan; break;      // 난전의 소리는 화면 한 장마다 melee에서 한꺼번에 낸다
      case 'volley': this.play('volley', { gain: Math.min(1, .5 + e.n * .02), pan }); this.play('arrow-fly', { gain: .7, pan, delay: .18 }); break;
      case 'shot': this.now('bow-shot', { gain: e.team ? .85 : 1, pan }, .06); break;      // 활 든 장수의 센 활
      case 'shothit': if (e.n) { this.now(e.p > .55 ? 'pierce-hit' : 'arrow-shield', { gain: 1, pan }); if (e.p > .55) this.now('cleave-low', { gain: .34 + .06 * Math.min(4, e.kill || 0), rate: .9, pan, delay: .03 }); } break;
      case 'arrowhit': if (this.every('arrow', .05)) this.play(this.wood(x) && Math.random() < .5 ? 'arrow-wood' : pick(['arrow-ground', 'arrow-shield', 'arrow-ground']), { gain: Math.min(1, .35 + e.n * .07), pan }); break;
      case 'charge': if (!this.every(e.cav ? 'ram-horse' : 'ram', .1)) break; if (e.cav) { this.now('cav-impact', { gain: 1, pan }, .05); this.now('slam', { gain: .7, rate: .72, pan, delay: .03 }); this.neigh(pan, .6, .15); } else { this.now('shield', { gain: 1, pan }); this.now('slam', { gain: .5, rate: .85, pan, delay: .03 }); } if (this.every('shout', 1)) this.play('crowd-charge', { gain: .5, pan, delay: .08 }); break;
      case 'swing': if (e.n) this.cleave(e.n, e.kill || 0, e.team ? .85 : 1, pan); break;
      case 'duel': if (e.dmg !== undefined && e.dmg < 1) break; this.now('officer-clash', { gain: 1, pan }, .07); this.now('cleave-low', { gain: .5, rate: .9, pan, delay: .03 }); break;
      case 'dash': this.play('dash', { gain: 1, pan }); if (this.every('draw', 1.2)) this.play('sword-draw', { gain: .6, pan }); break;
      case 'hit': this.hit(e, pan); break;
      case 'echo': break;      // battleview의 onEcho가 release로 부른다
      case 'taunt': case 'part': case 'wall': case 'bar': case 'call': case 'gone': case 'charm': case 'decoy': case 'hide': case 'seen': case 'blink': case 'bolt': case 'storm': case 'device': case 'shoot': case 'barrage': case 'wave': case 'zone': case 'seal': case 'mark': case 'burst': case 'vuln': case 'hook': case 'back': case 'shield': case 'undying': if (e.t === 'seen' && e.team || GAP[e.t] && !this.every('st-' + e.t, GAP[e.t])) break;      // 잇달아 오는 것은 사이를 띄운다
      // eslint-disable-next-line no-fallthrough
      case 'rush': case 'hunt': case 'strike': case 'leap': case 'land': case 'zig': case 'turn': case 'self': { const last = e.t === 'strike' && e.i === e.n - 1, L = e.t === 'turn' && !e.i ? [] : last && SND_AT.last[e.skill] || SND_AT[e.t]?.[e.skill] || (SND[e.skill] && START.has(e.t) ? [] : MOVES[last ? 'last' : e.t === 'wall' && e.burn ? 'fire' : e.t]); for (const [n, g = 1, d = 0] of L || []) this.play(n, { gain: g, pan, delay: d }); break; }
      case 'warn': this.told(e, pan); break;
      case 'warnoff': this.hum?.[e.skill]?.stop?.(.09); if (this.every('off' + e.team, .3)) this.now(e.team ? 'armor' : 'ui-deny', { gain: e.team ? .8 : .9, pan }); break;      // 벼르던 것이 끊겼다
      case 'order': if (e.team === 0 && e.kept) { this.play('drum-rim', { gain: .42 }); break; } if (e.team === 0) for (const [n, g, d] of ORDER[e.cmd] || [['drum-rim', .9]]) this.play(n, { gain: g, delay: d || 0 }); break;
      case 'tactic': this.tactic(e, pan); break;
      case 'fall': this.play('officer-fall', { gain: 1, pan }); this.neigh(pan, .7, .3); this.play(e.run && e.team === 1 ? 'crowd-cheer' : 'crowd-panic', { gain: .8, pan, delay: e.run ? .3 : .5 }); break;      // 달아나던 적장을 잡으면 함성
      case 'through': this.broke = performance.now(); this.play('gallop-by', { gain: 1, pan }); break;      // 막힌 길을 뚫으러 달린다: 말 한 필. 곧바로 이어지는 flee는 발굽을 또 내지 않는다
      case 'flee': this.play('gong', { gain: .8, pan: pan * .5 }); if (performance.now() - (this.broke || -9e3) > 600) this.play('gallop-by', { gain: .8, pan, delay: .2 }); this.neigh(pan, .7, .1); break;      // 물러나는 징과 급히 돌아서는 말
      case 'rally': this.play('drum-rim', { gain: .9, pan }); this.neigh(pan, .7); break;
    }
  }
  // 큰 무장기를 알린다: 적의 것은 낮게 차오르는 나팔 한 음, 우리 것은 칼이 솟는 짧은 쇳소리. 둘이 함께 알리면 하나만 울린다. 내리치는 준비 동작(cast)이 오면 나팔은 그친다: 빨리 감아도 떨어지는 소리와 겹치지 않는다
  told(e, pan) { const foe = e.team ? 1 : 0; if (this.every('tell' + foe, .35)) (this.hum ||= {})[e.skill] = this.s?.play(foe ? 'tell-foe' : 'tell-mine', { gain: 1, pan: pan * (foe ? .5 : .7) }); }
  // 이름난 말이 십면매복의 거마를 들이받고 깃발을 찢는다
  breach(x) { const pan = this.pan(x); this.play('cav-impact', { gain: .8, pan }); this.play('banner', { gain: .9, pan, delay: .05 }); }
  // 말 울음은 가끔만: 잦으면 우스워진다
  neigh(pan, gain, delay = 0) { if (this.every('neigh', 3)) this.play('horse-neigh', { gain, pan, delay }); }
  // 무장기에 맞는 순간(돕는 무장기는 터질 때의 소리가 전부다). 쓰러진 수만큼 무거운 칼 소리를 얹는다
  hit(e, pan) {
    const s = artOf(e.skill, e.stage || 1); if (!s || s.role === 'aid') return; const n = e.n || 0, k = s.shape.k, rain = k === 'rain', B = k !== 'foe' && k !== 'leap' && k !== 'device' && k !== 'barrage' && k !== 'bounce' && (rain ? DROP : BUMP)[s.el];      // 달려들고 뛰어내리는 것은 칠 때와 내려앉을 때의 소리가 따로 있다
    if (B && this.every('bump', B[2])) this.play(Array.isArray(B[0]) ? pick(B[0]) : B[0], { gain: B[1], pan }); if (s.el === 'lightning' && this.every('thunder', 2)) this.play('thunder-far', { gain: .8, pan: pan * .5, delay: .3 });
    if (!n || s.el === 'spirit' || !this.every('cut', rain ? .2 : k === 'beasts' ? .3 : .1)) return; if (k === 'beasts') this.now(pick(['fall', 'cleave', 'cleave-low']), { gain: .6, pan }, .2); else if (CUTS.has(s.el) && !rain || k === 'foe') this.play(n >= 5 ? 'cleave-big' : n >= 3 ? 'cleave-mid' : 'cleave', { gain: .7, pan }); else this.play('fall', { gain: Math.min(1, .6 + n * .08), pan });
  }
  tactic(e, pan) { const T = TACTIC[e.id]; if (T) for (const [n, g, d] of T) this.play(n, { gain: g, pan: pan * .6, delay: d || 0 }); }
  // 장수의 칼은 세 겹이다. 첫째, 바람을 가르는 소리: 휘두르기 시작할 때 불리고, until초 뒤 칼이 닿는 순간에 가장 세지게 늦춰 낸다(녹음은 시작하고 .055~.11초에 가장 세다). n은 세 가지 동작
  swing(x, n = 1, until = .2, team = 0) { const big = n === 3, light = n === 2; this.now(big ? 'swing-big' : light ? 'swing-light' : 'swing', { gain: (big ? .8 : .85) * (team ? .8 : 1), pan: this.pan(x), delay: until - (big ? .165 : light ? .055 : .09) }, .08); }
  // 병사들의 난전. men 이번 장에서 칼에 맞은 병사 수, cut 장수의 칼에 맞은 수, x 자리. 맞은 수와 막은 수에 따라 살아 움직이되, 한꺼번에 두 소리, 1초에 스물두 번까지만 낸다
  melee(men, cut, arrows, x, t) {
    const n = men + (this.din || 0) * .5; this.din = 0; const T = performance.now() / 1000; this.pot = Math.min(4, (this.pot ?? 4) + (T - (this.potT ?? T)) * 22); this.potT = T; if (n < 1 || this.pot < 1) return;
    const pan = this.pan(x), k = Math.min(1, .30 + .13 * Math.sqrt(n)), set = pick(this.types || [CLASH[0]]); this.pot--; this.now(pick(set), { gain: k, pan }, .13); if (n > 5 && this.pot > 1.5) { this.pot--; this.now(pick(pick(this.types || [CLASH[0]])), { gain: k * .7, pan: pan * .5, delay: .03 }, .15); } if (n > 2 && this.every('body', .16)) this.now('fall', { gain: .34 + .04 * Math.min(8, n), pan, delay: .06 }, .14);
  }
  // 칼이 닿음: 쓰러뜨린 사람이 많을수록 무겁다(하나둘, 서넛, 다섯 넘게). 쓰러진 사람이 없으면 갑옷에 부딪히는 소리가 앞선다
  // 둘째 겹은 박히는 소리(맞은 바로 그 프레임), 셋째 겹은 낮은 울림. 쓰러뜨린 수가 많을수록 울림이 크고 낮다
  cleave(n, kill, g, pan) {
    this.now('cleave-low', { gain: Math.min(1, (kill ? .45 : .25) + .12 * kill) * g, rate: Math.max(.7, 1.02 - .06 * kill), pan, delay: .012 }, .05);
    if (!kill) { this.now(pick(['armor', 'sword']), { gain: Math.min(1, .75 + n * .06) * g, pan }); if (n > 1) this.now('cleave', { gain: .5 * g, pan }); return; }
    this.now(kill >= 5 ? 'cleave-big' : kill >= 3 ? 'cleave-mid' : 'cleave', { gain: (kill === 1 ? .82 : 1) * g, pan }, .07); if (kill > 1 && kill < 5) this.now('fall', { gain: .7, pan, delay: .26 });
  }
  splash(x) { if (this.every('splash', .12)) this.play('splash', { gain: .5, pan: this.pan(x) }); }
  hoof(x) { if (this.every('hoof', .1)) this.play('hoof', { gain: .5, pan: this.pan(x) }); if (this.every('snort', this.breath || 0)) { this.breath = 9 + Math.random() * 9; this.play('horse-snort', { gain: .55, pan: this.pan(x) }); } }
  // 준비 동작: 바람이 차오르고, 무엇을 쓰는지 짧게 알린다. 용과 호랑이는 그림에 나오는 무장기에서만 낮게 울고(터질 때 제가 우는 것은 여기서 울지 않는다), 다른 큰 무장기는 북을 친다
  cast(id, slot = 0, pan = 0, stage = 1) {
    const s = artOf(id, 1); if (!s) return; pan *= .6; this.hum?.[id]?.stop?.(.12); (this.winds ||= {})[id] = this.s?.play('skill-wind', { gain: .9, pan }); for (const [n, g = 1, d = 0] of READY[id] || READY[s.el] || []) this.play(n, { gain: g, pan, delay: d });
    const own = ROARS(SND[id] || RELEASE[id]) || Object.values(SND_AT).some(o => ROARS(o[id])), B = BEAST[id], roar = B && stage >= B[1]; if (!own && (roar || slot === 3)) (this.roars ||= {})[id] = this.s?.play(roar ? B[0] : 'drum-big', { gain: slot === 3 ? .65 : .4, pan, delay: .08 });
  }
  // 터지는 순간: 차오르던 바람을 끊어서 한 박자 비우고 터뜨린다. 큰 무장기는 밑에 땅을 울리는 소리를 깐다
  // echo: 강화한 무장기가 이어서 치는 몇 번째인가. 뒤로 갈수록 조금 낮고 크게, 첫소리만 낸다
  release(id, slot = 0, pan = 0, echo = 0) { this.winds?.[id]?.stop?.(.05); if (slot !== 3) this.roars?.[id]?.stop?.(2); pan *= .6; const L = SND[id] || RELEASE[id], s = artOf(id, 1); for (const [n, g = 1, d = 0] of (echo ? L?.slice(0, 2) : L) || []) this.play(n, { gain: g, pan, delay: d, ...(echo ? { rate: 1 - .06 * echo } : null) }); if (slot === 3 && s && s.role !== 'aid' && !/foe|leap|self|call|taunt|zone/.test(s.shape.k)) this.play('skill-release', { gain: .5, pan, delay: .02 }); }
  door(x) { if (this.every('door', 2)) this.play('chain', { gain: .34, rate: .8, pan: this.pan(x) }); }      // 지키는 편이 드나들게 성문을 안에서 연다
  gate(open) { if (open) this.play('chain', { gain: .6, rate: .8 }); else this.play('gate-break', { gain: 1 }); this.play('crowd-cheer', { gain: .8, delay: .5 }); }
  enter() { this.play('horn', { gain: .9 }); this.play('drum-big', { gain: .7, delay: .7 }); this.play('sword-draw', { gain: .5, delay: 1.7 }); }
  over(win) { this.play(win === 0 ? 'crowd-cheer' : 'gong', { gain: .9, delay: .35 }); }
}
// 두 편이 데려온 병종에 맞는 부딪힘 소리 묶음
export const clashTypes = r => { const L = new Set(r.type.slice(0, r.n)); for (let i = 0; i < r.n; i++) if (r.mount?.[i]) { L.add(3); break; } return [...L].map(t => CLASH[t] || CLASH[0]); };
