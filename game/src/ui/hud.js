// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 전투 화면 위의 안내판. 싸움은 가운데에 두고 모든 것을 가장자리에 붙인다.
//   위 가운데: 두 장수(얼굴, 체력, 기력, 남은 병사)와 둥근 시계, 그 아래 다섯 구역의 땅 띠. 왼쪽 위 소식, 오른쪽 위 빠르기와 멈춤
//   아래: 왼쪽 작은 전장 그림(hud-map.js), 오른쪽 군사기 카드, 가운데 안내판 하나에 병사 명령, 우리 장수 카드(hud-pair.js), 고른 장수의 체력과 기력과 무장기 넷(Q W E R)
//   open(host, ctx, { battle, ctl, versus:true }) → { el, update(dt), event(e), deny(slot, 까닭, 남은 초), close() }
//   event(e)는 Round의 사건(flee, rally, escape, fall{run}도)에 더해 enter{round,no}, begin, over{winner,how,...}, finish{from,to,...}, choose{k,now,back}, idle, take, auto{on}, lock{on}, nodash{sec}, needslow{n 0~4}, along을 받는다.
// 글자와 막대는 값이 바뀔 때만 고친다. 손에 닿는 것(무장기, 체력, 바꾸기)은 매 프레임, 나머지는 0.1초마다 본다. 움직이는 것은 transform과 opacity뿐이다.
// 화면의 글은 개조식(~함, ~음, 명사)으로 쓴다. 등급은 어디에도 쓰지 않는다. 이렇게 하면 좋다는 말은 '쉬움'에서만 한다(this.easy).
import { h, sfx, keycap, keyName, seal, tip, hideTip, ask, josa, iconUrl, flag, han, hj, feel } from './kit.js';
import { OFFICER, HABIT, TROOP } from '../data/officers.js';
import { SKILLS, SLOT, TACTICS, costOf } from '../data/skills.js';
import { FACTIONS, TERRAIN } from '../data/world.js';
import { NOBODY } from '../data/world190.js';
import { ST, TYPE, TYPE_KEY, GEO } from '../battle/const.js';
import { ULT } from '../data/growth.js';
import { aimOf } from '../game/control.js';
import { SLOW_KEYS } from '../game/store.js';
import * as P from './hud-parts.js';
import { ZoneStrip, zoneName, zoneTip, doorFight } from './hud-zones.js';
import { MiniMap } from './hud-map.js';
import { open as openVersus, warm as warmNames } from './versus.js';
import { Pair } from './hud-pair.js';
import { Tell } from './hud-tell.js';
import { Foes } from './hud-foe.js';
import { pauseMenu } from './hud-menu.js';

P.css('hud.css'); P.css('hud-tell.css'); P.css('pick.css');

const ORDERS = ['hold', 'advance', 'charge', 'retreat'], EXTRA = ['scatter', 'gather', 'open', 'front', 'withdraw'], KEYQ = ['skill1', 'skill2', 'skill3', 'skill4'];
const ORDER_TIP = { hold: '제자리를 지키며 버팀. 창병은 달려드는 말을 잘 받아 냄', advance: '짜 놓은 진을 지키며 함께 나아가 싸움. 궁병은 화살이 닿는 데서 멈춰 쏨', charge: '저마다 힘껏 달려가 부딪침. 세지만 병사가 빨리 지침', retreat: '싸움을 피해 진영 앞까지 물러남. 쫓아오는 적을 끌어들일 수도 있음' };
const RUN_TIP = '<br>물러나는 동안 한 번 더 누르면 진영 끝까지 달아남. 이 판은 지지만 남은 병사와 체력을 지킴', BACK_TIP = '<b>달아나는 중</b><br>장수가 진영 끝에 닿으면 이 판에서 빠져나감<br>끝에 닿기 전에 버티기, 전진, 돌격을 고르면 돌아서서 다시 싸움', QUIT_TIP = '<b>전군 철수</b><br>모두 진영 끝으로 달리는 중. 되돌릴 수 없음';
const EXTRA_TIP = { scatter: '간격을 넓힘. 무장기와 화살에 덜 당하지만 밀리기 쉬움', gather: '촘촘히 모임. 힘은 세지지만 무장기에 크게 당함', open: '가운데를 비워 길을 냄. 장수가 그 길로 달려 나가기 좋음', front: '앞줄만 나아가고 뒷줄은 제자리를 지킴', withdraw: '모두 돌아서서 진영 끝까지 달림. 이 전투는 짐. 고르면 한 번 더 물어봄' };
const EXTRA_DO = { scatter: '병사가 흩어져 덜 쓰러짐', gather: '병사가 촘촘히 모임', open: '병사가 가운데 길을 엶', front: '앞줄만 나아감', withdraw: '전투를 그만두고 물러남' };
const MOD_NAME = { scatter: '흩어진 채로', gather: '모인 채로', open: '길을 연 채로', front: '앞줄만' };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, cls = (e, c, on) => { if (e.classList.contains(c) !== !!on) e.classList.toggle(c, !!on); };
const nameOf = o => o?.name || OFFICER[o?.id]?.name || '장수', jo = (w, p) => josa(String(w), p).slice(String(w).length), bare = s => s.replace(/ /g, '').length;
// 무장기 자리가 이름 대신 보여 주는 말. 이름보다 급한 형편일 때만 바뀐다
const SAY = { locked: '안 배움', spent: '이번 전투에서 이미 씀', dry: '기력 부족', bound: '봉인됨', live: '효과 남음', nofoe: '적장 없음', armed: '겨누는 중', go: '다가가는 중', wall: '병사에 막힘' };
// 형편(P.fateOf)마다 그 자리의 모습. 나머지(ready, spent, used, dry)는 이름이 같다
const LOOK = { none: 'locked', seal: 'bound', cool: 'fill', foe: 'nofoe', busy: 'wait' }, GONE = new Set(['locked', 'spent', 'used', 'dry']);
const BELT = { used: '이번 판에서 다 씀', dry: '기력 부족' };      // 셋을 가로지르는 띠가 초 대신 하는 말
// 부대 칸이 보여 주는 것은 사기의 높고 낮음뿐이다: 0 보통, 1 높음, 2 낮음. 그 밖에 3 모두 쓰러짐, 4 물러나는 중, 5 가까운 부대와 합침. 병사는 쓰러질 때까지 싸우고, 사기는 힘으로만 남는다(battle/squads.js의 spirit)
const MOOD = ['보통', '높음', '낮음'], HIGH = 76, LOW = 40;
const kindOf = s => TYPE_KEY[s.type] || 'sword', KIND = k => TROOP[k]?.short || '병사';      // 부대가 든 무기. 말을 탔는지는 s.mv가 따로 안다

// 땅에서 받는 이로움과 불리함: [이름, 풀이, 그림, 불리한가, 우리 편일 때 쪽지]. 값은 battle/const.js의 hillA, liftR, liftP, wetShot, wallR, wallK
const EDGE = {
  high: ['언덕 위', '적보다 높은 곳에 섬. 활은 더 멀리 나가고, 칼과 창도 조금 더 세짐', 'terrain-hill', false, '언덕 위에 섬. 활은 멀리 나가고, 칼과 창도 조금 세짐'],
  low: ['언덕 아래', '적보다 낮은 곳에 섬. 활은 덜 나가고 약해짐. 오르막이라 걸음도 느림', 'terrain-hill', true, '적이 언덕 위에 있음. 올라가는 쪽은 활도 돌격도 약함'],
  water: ['물에 든 적', '맞선 적이 물에 듦. 방패를 들지 못해서 화살에 더 많이 쓰러짐', 'terrain-ford', false, '적이 물에 듦. 물속에서는 화살에 더 많이 쓰러짐'],
  wet: ['물속', '물에 들어가 있음. 방패를 들지 못해서 화살에 더 많이 쓰러짐', 'terrain-ford', true, '우리 병사가 물에 듦. 물속에서는 화살에 더 많이 쓰러짐'],
  wall: ['성벽 앞', '성벽을 등지고 지킴. 활은 조금 더 멀리 나가고, 성벽 위에서도 함께 쏨', 'terrain-gate', false, null],
};

// ── 장수 판: 비스듬한 얼굴, 세력 깃발과 이름, 체력 막대, 가는 기력 줄, 남은 병사 ──
class Plate {
  constructor(hud, team, k, o, duo) {
    const d = OFFICER[o.id] || {}, T = TROOP[o.troop] || TROOP.sword, right = team === 1, habit = HABIT[o.habit ?? d.habit]; Object.assign(this, { hud, team, k, o, duo, v: {}, hurtSum: 0, hurtT: -9, bumpT: -9 });
    const seals = P.sealsOf(o, hud.ctx, hud.b?.sides?.[1 - team]?.officers?.map(x => x.id) || []).map(s => { const e = seal(s.k, { tip: s.tip }); e.classList.add('nohit'); return e; }), ki = hud.r?.sides?.[team]?.spirit, crowd = seals.length + !!ki + (habit && right ? 1 : 0);
    this.hpB = h('b'); this.hpI = h('i'); this.hpS = h('s'); this.hpN = h('span.n.num'); this.hpU = h('u'); this.mpI = h('i'); this.mpK = h('u.nch'); P.notch(this.mpK, o);
    this.hp = h('div.h-hp.nohit', { tip: () => P.lifeTip(this.o, this.hud.r) }, h('div.tr', this.hpB, this.hpI, this.hpS), this.hpN, h('em', '위험'), this.hpU);
    this.mp = h('div.h-mp.nohit', { tip: () => P.mpTip(this.o, this.hud.nolimit(this.team)) }, this.mpI, this.mpK);
    // 걷는 병사(0)와 말 탄 병사(1): 남은 수의 합과, 부대마다 막대 하나(높이는 남은 병사, 빛깔은 사기). 막대는 병종끼리 모인다. 장수의 제 병종이 먼저 서고(이름 옆에 적혀 있다), 다른 병종의 부대는 도장을 앞세우고 뒤에 선다. 불려 나온 병사는 맨 끝에 막대만 늘고 합에는 넣지 않는다
    this.sq = new Map(); this.men = [0, 1].map(ride => { const n = h('b.num'), bars = h('span.bars'); return { n, bars, kinds: {}, v: -1, e: h('span.h-men.nohit', { hidden: true, tip: () => this.menTip(ride) }, P.glyph(ride ? 'horse' : 'pennon', duo ? '1.15rem' : '1.3rem'), n, bars) }; });
    // 적장의 무장기 형편: 배운 것마다 보석 하나. 함께 쉬는 Q W E는 한 테로 묶고 그 아래 줄이 차오른다. R은 따로 크다. 우리 장수의 것은 아래 안내판에 있다
    this.dots = right ? [0, 1, 2, 3].filter(i => o.skills?.[i] && P.stageOf(o, i)).map(i => ({ e: h('span.h-dot.nohit' + (i === 3 ? '.big' : ''), { tip: () => this.dotTip(i) }), i, st: '', base: 'h-dot nohit' + (i === 3 ? ' big' : '') })) : []; const three = this.dots.filter(x => x.i < 3); this.tri = three.length ? h('span.h-tri', this.triU = h('u'), three.map(x => x.e)) : null;
    this.port = P.mug(o.id, { flip: right, w: duo ? '4.4rem' : '5.6rem', color: FACTIONS[hud.fac[team]]?.color, el: duo && !right ? 'button' : 'div' }); if (duo && !right) { Object.assign(this.port, { type: 'button', tabIndex: -1 }); this.port.dataset.mark = 'none'; this.port.dataset.feel = 'pick'; this.port.onclick = () => hud.pair.take(k); tip(this.port, () => hud.pair.tipOf(hud.pair.cards[k])); this.port.append(this.whoEl = h('span.h-who'), h('span.h-self', P.glyph('auto', '1rem'), '알아서')); }
    const dots = this.dots.length ? h('span.h-dots', this.tri, this.dots.filter(x => x.i > 2).map(x => x.e)) : null; if (duo && dots) this.port.append(dots); this.fx = h('div.h-fx'); this.chips = new P.Chips(this.fx, right); this.sqs = h('div.h-sqs', this.men.map(x => x.e));
    this.el = h('div.h-plate' + (right ? '.r' : '') + (duo ? '.duo.k' + k : ''), { style: { '--fc': FACTIONS[hud.fac[team]]?.color || '#6b5f50' } }, this.port, h('div.h-col',
      h('div.h-name', duo ? null : flag(hud.fac[team], { w: '1.65rem' }), h('b', nameOf(o)), d.zi && !duo && crowd < 3 ? h('span.zi', d.zi) : null, P.arm(o.troop, { tip: `<b>${T.name}</b><br>${T.beats.map(x => TROOP[x].short).join(', ')}에게 강하고 ${T.weak.map(x => TROOP[x].short).join(', ')}에게 약함${o.troop === 'bow' ? '<br>멀리서 무섭고 붙으면 약함' : ''}`, class: 'nohit' }), duo ? null : h('span.tr2', T.short), habit && right ? h('span.h-habit.nohit', { tip: `<b>${habit.name}</b><br>${habit.desc}${hud.easy ? `<br><b>맞서는 법</b> ${habit.gap}` : ''}` }, duo ? habit.name.replace('형', '') : habit.name) : null, ki ? h('span.h-habit.ki.nohit', { tip: '<b>기세</b><br>이기고 이어 싸우는 중. 병사의 사기가 덜 떨어짐' }, '기세') : null, duo ? seals.slice(0, 1) : seals, h('span.gap'), !duo ? dots : null),
      this.hp, this.mp, h('div.h-low', this.sqs)), this.fx);
    this.update(hud.r, true, true);
  }
  // 얼굴의 숫자는 그 장수를 고르는 키다. 고른 장수는 금빛 테를 두르고, 알아서 싸우는 장수의 얼굴 아래에는 '알아서'가 붙는다
  mine(on, key, self) { const out = this.o.out, now = out ? 'out' : [on, key, self].join(); if (!this.whoEl || this.mineV === now) return; this.mineV = now; cls(this.el, 'mine', on && !out); cls(this.el, 'self', self && !out); this.whoEl.replaceChildren(...(out || !key ? [] : [keycap(key)])); }
  menTip(ride) {
    const L = [...this.sq.values()].filter(x => x.ride === ride && x.s.n > 0), sum = F => L.filter(F).reduce((a, x) => a + x.s.n, 0), n = F => L.filter(F).length, call = sum(x => x.s.guest), hi = n(x => x.st === 1), lo = n(x => x.st === 2), weary = n(x => x.s.stamina < 35), back = n(x => x.st === 4);
    const all = sum(x => !x.s.guest), K = Object.keys(TROOP).map(k => [KIND(k), sum(x => !x.s.guest && kindOf(x.s) === k)]).filter(x => x[1]);
    return [K.length === 1 ? `<b>${ride ? '말 탄 ' : ''}${K[0][0]} ${all}명</b>` : `<b>${ride ? '말 탄 병사' : '걷는 병사'} ${all}명</b>`, K.length > 1 && K.map(([k, v]) => `${k} ${v}명`).join(' · '), '막대 하나가 한 부대. 높이는 남은 병사, 빛깔은 사기', hi && `사기 높은 부대 ${hi}개: 세게 치고 잘 버팀`, lo && `사기 낮은 부대 ${lo}개: 힘이 약함. 장수가 곁에서 싸우면 빨리 오름`, weary && `지친 부대 ${weary}개: 버티면 기운이 돌아옴`, back && `물러나는 부대 ${back}개`, call && `불려 나온 병사 ${call}명이 함께 싸움`].filter(Boolean).join('<br>');
  }
  // 부대 s의 막대. 처음 보는 부대면 만든다(불려 나온 병사와 넘어온 적병은 그때 생긴다)
  bar(s) {
    let e = this.sq.get(s); if (e || !(s.ids ? s.n > 0 : s.n0 > 0)) return e; const ride = s.mv === TYPE.CAV ? 1 : 0, kind = kindOf(s), u = h('u'), g = this.men[ride], base = 'h-sq' + (s.guest ? ' guest' : ''), other = !s.guest && kind !== (TROOP[this.o.troop] ? this.o.troop : 'sword'), key = s.guest ? 'call' : kind;
    e = { s, ride, u, base, e: h('i'), st: 0, c: -1 }; e.e.className = base; e.e.append(u); if (!g.kinds[key]) { g.bars.append(g.kinds[key] = h('span.kd.' + key + (other ? '.other' : ''), other ? P.arm(kind) : null)); if (other) { this.signs = (this.signs || 0) + 1; this.sqs.classList.add('mix'); cls(this.sqs, 'many', this.signs > 2); } } g.kinds[key].append(e.e); g.e.hidden = false; this.sq.set(s, e); return e;
  }
  dotTip(i) { const s = P.skillOf(this.o, i); if (!s) return ''; const q = P.slotOf(this.hud.r, this.o, i); return `<b>${s.name}</b>${P.roleOf(this.o, i)}<br>${P.tellOf(this.o, i)}<br>${{ none: '아직 안 배움', ready: '언제든 쓸 수 있음', busy: '언제든 쓸 수 있음', foe: '언제든 쓸 수 있음', spent: '이번 전투에서 이미 씀', used: '이번 판에서 이미 씀', dry: '기력이 모자라 이번 전투에서는 더 쓸 수 없음', seal: '봉인됨' }[P.fateOf(this.o, q)] || (q.left > 0 ? `${Math.ceil(q.left)}초 뒤에 쓸 수 있음` : '차오르는 중')}`; }
  update(r, slow, first) {
    const o = r.off[this.team][this.k]; if (!o) return; this.o = o; const v = this.v, hp = clamp(o.hp / (o.hpMax || 1), 0, 1), sp = P.shieldOf(o, r), sh = Math.min(1, sp / (o.hpMax || 1));
    if (v.sh !== sh || (sh && v.hp !== hp)) { P.shieldBar(this.hpS, hp, v.sh = sh, this.team === 1); }
    if (v.hp === undefined || v.hpT === undefined || Math.abs(v.hp - hp) > .0015 || (hp === 0 && v.hp !== 0)) {
      const t = `scaleX(${hp.toFixed(4)})`, was = v.hp; this.hpI.style.transform = t; this.hpB.style.transform = t; v.hp = hp; const n = String(Math.ceil(Math.max(0, o.hp))); if (v.hpT !== n) this.hpN.textContent = v.hpT = n; const low = hp > 0 && hp < .28; if (v.low !== low) { v.low = low; cls(this.el, 'low', low); }
      if (!first && was > hp) { const now = this.hud.t; this.hurtSum = (now - this.hurtT < .3 ? this.hurtSum : 0) + was - hp; this.hurtT = now; if (this.hurtSum > .05 && now - this.bumpT > .45) { this.bumpT = now; this.hurtSum = 0; this.bump(); } }
    }
    const mp = P.mpOf(o); if (v.mp !== mp) { v.mp = mp; this.mpI.style.transform = `scaleX(${mp.toFixed(3)})`; }
    if (o.out && !v.out && !o.absent) { v.out = true; sfx('seal', { gain: .8 }); this.el.classList.add('gone'); const e = h('span.h-stamp', o.why === 'fall' || o.hp <= 0 ? '쓰러짐' : '물러남'); this.port.append(e); if (this.whoEl) this.mine(false); P.anim(e, [{ rotate: '-9deg', scale: 2, opacity: 0 }, { rotate: '-9deg', scale: 1, opacity: 1 }], { duration: 220 }); }
    if (!slow) return; const q = r.squads[this.team], sum = [0, 0];
    for (const s of q) {
      const e = s.k === this.k && this.bar(s); if (!e) continue; if (!s.guest && s.n > 0) sum[e.ride] += s.n; if (s.n !== e.c) { if (e.c > 0 && s.n < e.c - 5) this.flick(e.e); e.c = s.n; e.u.style.transform = `scaleY(${clamp(s.n / (s.n0 || 1), 0, 1).toFixed(3)})`; }
      const st = s.exit ? 4 : !s.n ? (e.st === 3 || e.st === 5 ? e.st : merged(r, s) ? 5 : 3) : s.morale >= (e.st === 1 ? HIGH - 6 : HIGH) ? 1 : s.morale < (e.st === 2 ? LOW + 6 : LOW) ? 2 : 0; if (st === e.st) continue;
      e.st = st; e.e.className = e.base + ['', ' high', ' weak', ' none', ' back', ' joined'][st]; if (first) continue; if (st === 3) { if (!s.guest && q.some(x => x.k === this.k && x.n > 0)) this.torn(e); } else if (st === 2) { this.flick(e.e); if (this.hud.t - (this.weakT ?? -99) > 20) { this.weakT = this.hud.t; this.word(e.e, '힘이 약해짐'); } }
    }
    this.men.forEach((g, i) => { if (g.v !== sum[i]) { g.n.textContent = g.v = sum[i]; cls(g.e, 'zero', !sum[i]); } }); if (!first) this.hud.thin(this, q);
    for (const x of this.dots) { const s = P.slotOf(r, o, x.i), l = P.fateOf(o, s), st = o.out ? '' : o.warn?.slot === x.i ? ' on tell' : l === 'ready' || l === 'busy' || l === 'foe' ? ' on' : l === 'spent' || l === 'used' ? ' used' : l === 'dry' ? ' dry' : l === 'seal' ? ' sealed' : s.fill > .85 && l === 'cool' ? ' near' : ''; if (st !== x.st) x.e.className = x.base + (x.st = st); }
    if (this.tri) { const q = P.trioOf(r, o), rest = q.st === 'rest', f = rest ? Math.round(q.fill * 40) / 40 : 0; if (f !== v.tri) this.triU.style.transform = `scaleX(${v.tri = f})`; if (rest !== v.rest) cls(this.tri, 'rest', v.rest = rest); const out = q.st === 'dry' && !this.dots.some(x => P.openOf(r, o, x.i)); if (out !== v.dry) { cls(this.el, 'dry', v.dry = out); if (out && !first) this.hud.once('dry' + o.id, () => this.hud.note(`${nameOf(o)}의 기력이 바닥남. 무장기를 더 쓰지 못함`, 'good', () => !o.out)); } }
    this.effects(o, r); this.land(o, r);
  }
  // 지금 선 땅의 이로움(battle/squads.js의 edgeOf). 남은 부대 다섯에 둘이 같은 자리에 서고 0.6초 이어지면 알린다. 물은 활이 있을 때만 말한다
  land(o, r) {
    const L = r.over || o.out ? [] : r.squads[this.team].filter(s => s.k === this.k && s.n > 0 && !s.exit), need = Math.max(1, Math.ceil(L.length * .4)), n = f => L.length > 0 && L.filter(f).length >= need, foeBow = r.off[1 - this.team].some(f => !f.out && f.troop === 'bow');
    const k = !L.length ? null : ['high', 'low', 'wall'].find(q => n(s => s.edge === q)) || (o.troop === 'bow' && n(s => s.edge === 'water') ? 'water' : foeBow && r.ground?.wet && n(s => r.ground.wet(s.cx, s.cz)) ? 'wet' : null), t = this.hud.t;
    if (k === this.landK) { this.landN = k; return; } if (k !== this.landN) { this.landN = k; this.landT = t; return; } if (t - this.landT < .6) return;
    this.landK = k; this.landEl?.remove(); this.landEl = null; if (!k) return; const [name, desc, art, bad, say] = EDGE[k]; this.landEl = h('div.h-buff.land.nohit' + (bad ? '.bad' : ''), { tip: `<b>${name}</b><br>${desc}` }, P.pic(art, '1.4rem'), h('span', name)); this.fx.append(this.landEl); P.anim(this.landEl, [{ opacity: 0, translate: '0 -.3rem' }, { opacity: 1, translate: '0 0' }], { duration: 220 });
    const told = this.hud.said.land ||= {}; if (!this.team && say && !told[k]) { told[k] = 1; this.hud.note(say, bad ? 'bad' : 'good'); }
  }
  // 크게 맞은 순간: 막대가 한 번 떨리고, 우리 장수면 둘레가 붉게 번쩍한다
  bump() { const S = this.hud.ctx?.settings || {}; if (S.shake !== false && !P.reduced()) this.hp.animate({ translate: ['0 0', '-.3rem .06rem', '.26rem -.05rem', '-.14rem 0', '0 0'] }, { duration: 250, easing: 'ease-out' }); if (!this.team) this.hpU.animate({ opacity: [0, S.flash === false ? .4 : 1, 0], offset: [0, .16, 1] }, { duration: 480 }); }
  // 한 부대가 모두 쓰러진 순간: 그 막대가 크게 한 번 번쩍인다. 어느 부대인지 눈이 따라가게 한다
  torn({ e, ride }) { this.word(e, (ride && this.o.troop !== 'cav' ? '말 탄 부대' : '한 부대') + ' 쓰러짐', true); if (P.reduced()) return; e.animate({ scale: ['1', '1.8', '1.4', '1'], opacity: [1, 1, 1, .4], offset: [0, .14, .5, 1] }, { duration: 1100, easing: 'cubic-bezier(.3,.7,.3,1)' }); }
  flick(e) { if (!P.reduced()) e.animate({ translate: ['0 0', '-.2rem 0', '.2rem 0', '-.12rem 0', '0 0'] }, 340); }
  // 숫자를 덮지 않게 병사 줄의 끝에 띄운다. 두 명씩 싸울 때는 줄이 꽉 차서 그 막대 바로 아래에 띄운다. 막대에 달지 않는 까닭: 막대가 흔들리거나 커지는 동안 말도 함께 커지고 구역 띠 뒤로 숨는다
  word(e, text, bad) { this.wordEl?.remove(); const w = this.wordEl = h('span.h-pop' + (bad ? '.bad' : ''), text), at = this.duo ? '-50% 0' : '0 -50%'; if (this.duo) { const a = e.getBoundingClientRect(), b = this.sqs.getBoundingClientRect(), R = this.hud.rem || 16; w.style.left = ((a.left + a.right) / 2 - b.left) / R + 'rem'; w.style.top = (a.bottom - b.top) / R + .2 + 'rem'; } this.sqs.append(w); w.animate({ opacity: [0, 1, 1, 0], translate: [this.duo ? '-50% -.3rem' : '0 -20%', at, at, at], offset: [0, .06, .95, 1] }, { duration: 1300, fill: 'both' }).onfinish = () => w.remove(); }
  // 걸려 있는 것과 남은 시간. 움직이는 장수의 것은 아래 안내판 위에 크게 뜨므로 여기서는 뺀다
  effects(o, r) {
    const run = !o.out && o.flight >= 0 && !r.over;      // 달아나는 장수: 진영 끝까지 남은 길
    if (run !== !!this.runEl) { this.runEl?.remove(); this.runEl = run ? h('div.h-buff.run', P.glyph('retreat', '1.3rem'), h('span', '달아나는 중'), this.runN = h('span.num')) : null; if (run) this.fx.prepend(this.runEl); this.runV = null; } if (run && o.away != null) { const m = Math.ceil(o.away) + 'm'; if (m !== this.runV) this.runN.textContent = this.runV = m; }
    this.chips.set(this.team === 0 && o.id === this.hud.leadId ? [] : P.statesOf(o, r)); const n = this.fx.childElementCount; if (n !== this.fxN) { this.fxN = n; this.hud.fresh ||= 2; }      // 알림 띠가 비켜 설 자리를 다시 잰다
  }
}

// ── 장수 없이 병사만 선 편(전투 실험장)의 판: 병종 그림과 이름, 남은 병사 막대, 부대마다 작은 막대 ──
class Crowd {
  constructor(hud, team, k, m, duo) {
    const T = TROOP[m.troop] || TROOP.sword, right = team === 1 ? '.r' : ''; Object.assign(this, { hud, team, k, o: { id: null, out: true }, n0: 0, nV: -1, sq: new Map() }); this.fx = h('div.h-fx');
    this.hpB = h('b'); this.hpI = h('i'); this.hpN = h('span.n.num'); this.bars = h('span.bars'); const col = FACTIONS[hud.fac[team]]?.color || '#6b5f50';
    this.el = h('div.h-plate.crowd' + right + (duo ? '.duo.k' + k : ''), { style: { '--fc': col } }, h('div.h-mug' + right, { 'aria-hidden': 'true', style: { '--fc': col } }, h('div.in'), h('div.face', P.pic('troop-' + m.troop, duo ? '3.1rem' : '3.9rem'))), h('div.h-col', h('div.h-name', duo ? null : flag(hud.fac[team], { w: '1.65rem' }), h('b', T.short), h('span.tr2', hud.fac[team] === null ? '성 사람' : team ? '적 병사' : '우리 병사'), h('span.gap')),
      h('div.h-hp.nohit', { tip: () => `<b>${T.name} ${Math.max(0, this.nV)}명</b><br>처음에 ${this.n0}명` }, h('div.tr', this.hpB, this.hpI), this.hpN), h('div.h-low', h('div.h-sqs', h('span.h-men.nohit', { tip: '막대 하나가 한 부대. 높이는 남은 병사' }, this.bars)))), this.fx); this.update(hud.r, true);
  }
  mine() {}
  update(r, slow) {
    if (!slow) return; let n = 0, n0 = 0; for (const s of r.squads[this.team]) { if (s.k !== this.k || s.guest) continue; n += Math.max(0, s.n); n0 += s.n0; let e = this.sq.get(s); if (!e) { const u = h('u'); e = { u, el: h('i.h-sq', u), n: -1 }; this.sq.set(s, e); this.bars.append(e.el); } if (e.n !== s.n) { e.n = s.n; e.u.style.transform = `scaleY(${clamp(s.n / (s.n0 || 1), 0, 1).toFixed(3)})`; cls(e.el, 'none', s.n <= 0); } }
    this.n0 = n0; if (n === this.nV) return; this.nV = n; this.hpN.textContent = `${n}명`; this.hpI.style.transform = this.hpB.style.transform = `scaleX(${(n / (n0 || 1)).toFixed(4)})`; cls(this.el, 'gone', n <= 0);
  }
}

class Hud {
  constructor(host, ctx, b, ctl, done, opt) {
    Object.assign(this, { host, ctx, b, ctl, done, opt, r: null, t: 0, acc: 0, plates: [], sk: [], live: 'none', cmd: 'hold', mod: null, queue: [], lastAt: new Map(), said: {}, bubbles: [], sub: false, closed: false });
    Object.assign(P.memo, { last: null, met: new Set(), mad: new Set(), hand: false }); this.fac = [0, 1].map(t => (b.sides?.[t]?.faction === null ? null : b.sides?.[t]?.faction || OFFICER[b.sides?.[t]?.officers?.[0]?.id]?.f || (t ? 'cao' : 'liu'))); this.pair = new Pair(this); this.tell = new Tell(this); this.foes = new Foes(this);
    const F = this.fac.map(f => FACTIONS[f] || NOBODY), root = this.el = h('div.hud', { style: { pointerEvents: 'none', '--mine': F[0].color, '--foe': F[1].color }, oncontextmenu: e => e.preventDefault(), onmousedown: e => { if (!e.target.closest('.h-pause')) e.preventDefault(); } });
    this.map = new MiniMap(ctl, ctx, { mine: F[0].color, foe: F[1].color });
    root.addEventListener('pointerdown', () => { this.btnAt = performance.now(); }, true); root.append(h('div.h-shade.t'), h('div.h-shade.b'), h('div.h-dim'), this.pair.field, this.tell.field, this.buildTop(), this.ann = h('div.h-ann', { role: 'status' }), this.bubs = h('div.h-bubs'), this.log = h('div.h-log'), this.map.el, this.buildBottom(), this.buildTactic(), this.buildSlow(), this.aimEl = h('div.h-line.aim'), this.hintEl = h('div.h-line'), this.buildCtl(), this.layer = h('div.h-layer')); this.speed();
    P.whenStyled(root, 'hud.css', 'hud-tell.css'); host.append(root); this.onKey = e => this.key(e); addEventListener('keydown', this.onKey, true); this.onSize = () => { clearTimeout(this.sizeT); this.sizeT = setTimeout(() => { this.fresh = 2; this.map.fit(); }, 120); }; addEventListener('resize', this.onSize);
    const ids = b.sides?.flatMap(s => s.officers.map(o => o.id)) || []; P.preload(ids); for (const t of new Set((b.zones || []).map(z => z.terrain))) P.loadImg(iconUrl('terrain-' + t)); for (const s of new Set(b.sides?.flatMap(s => s.officers.flatMap(o => o.skills || [])) || [])) P.loadImg(iconUrl('skill-' + s));
    warmNames(b.sides?.flatMap(s => s.officers.slice(0, b.per || 1).map(o => o.id)) || [], b.per > 1); setTimeout(() => { if (!this.closed) warmNames(ids, b.per > 1); }, 2500); requestAnimationFrame(() => { if (!this.closed) { this.paint(); this.waiting(); } }); if (b.round && !b.round.over) this.enter(b.round, false);
  }

  // ── 만들기 ──
  buildTop() {
    this.strip = new ZoneStrip(this.b.zones || [], i => zoneTip(this.b, i, this.easy)); this.sides = [h('div.h-side'), h('div.h-side.r')]; this.wl = h('div.h-wait', { 'data-empty': '남은 장수 없음' }); this.wr = h('div.h-wait.r', { 'data-empty': '남은 장수 없음' }); this.noEl = h('span.h-no'); this.tmB = h('b.num'); this.tmR = P.ring('gold');
    this.clock = h('div.h-clock.nohit', { tip: '<b>남은 시간</b><br>시간이 다 되면 병사와 장수 체력이 더 많이 남은 쪽이 이김' }, this.tmR, h('span.in', this.tmB, h('small', '초')));
    return this.top = h('div.h-top.away', h('div.h-band'), ...this.sides, this.clock, this.noEl, this.wl, this.strip.el, this.wr);
  }
  // 왼쪽 묶음은 키보드에 놓인 차례 그대로다: 윗줄 A S F는 장수의 손, 아랫줄 Z X C V는 병사 명령. 가운데는 우리 장수 카드, 오른쪽은 움직이는 장수의 체력, 기력, Q W E R, 돌진
  buildBottom() {
    const kc = () => h('span.kc'), B = (sel, p, ...k) => h('button.' + sel, { type: 'button', tabIndex: -1, 'data-mark': 'none', ...p }, ...k); this.cmds = {};
    const cmds = h('div.h-cmds', { role: 'group', 'aria-label': '병사 명령' }, ORDERS.map(c => this.cmds[c] = B('h-cmd', { 'data-feel': 'pick', 'data-sound': 'order-' + c, tip: () => c === 'retreat' && this.runS === 3 ? QUIT_TIP : c === 'retreat' && this.runS === 2 ? BACK_TIP : `<b>${P.ORDER_NAME[c]}</b><br>${this.alone && c !== 'retreat' ? '병사가 모두 쓰러져서 명령을 들을 이가 없음. 장수가 혼자 싸움' : this.alone ? '병사가 없어서 장수가 곧바로 진영 끝까지 달아남. 이 판은 지지만 남은 체력을 지킴' : ORDER_TIP[c]}${c === 'retreat' && this.r?.shut?.[0] ? this.tell.shutTip : c === 'retreat' && this.r?.backT && !this.alone ? RUN_TIP : ''}`, onclick: () => this.order(c) }, kc(), P.glyph(c, '1.75rem'), h('b', P.ORDER_NAME[c]), c === 'retreat' ? h('span.h-more', '한 번 더: 달아나기') : null)), this.cmds.scatter = this.tell.wide); this.tell.dress(this.cmds);
    this.autoEl = B('h-mini.auto', { 'data-feel': 'toggle', tip: () => this.ctl.watched ? '<b>지켜보는 중</b><br>두 편 모두 스스로 싸움. 명령은 듣지 않음' : this.auto() ? `<b>알아서 싸우기 켜짐</b><br>${josa(nameOf(this.lead()), '이/가')} 스스로 움직이고 무장기도 씀<br>이동, 공격, 멈춤을 시키면 꺼짐. 무장기와 돌진은 직접 눌러도 이어짐` : `<b>알아서 싸우기 꺼짐</b><br>${josa(nameOf(this.lead()), '은/는')} 시킨 일만 하고, 서 있을 때는 닿는 적만 침<br>누르면 스스로 움직이고 무장기도 씀${this.r?.off[0].length > 1 ? '. 장수마다 따로 켬' : ''}`, onclick: () => this.ctl.press?.('auto') }, kc(), P.glyph('auto', '1.25rem'), h('b', '알아서'));
    const mini = (a, g, t, d) => this[a + 'El'] = B('h-mini', { 'data-feel': 'step', tip: `<b>${t}</b><br>${d}`, onclick: () => this.ctl.press?.(a) }, kc(), P.glyph(g, '1.15rem'), h('b', t));
    this.acts = h('div.h-acts', mini('attack', 'attack', '공격', '누른 다음 전장을 왼쪽 클릭하면 그리로 가면서 만나는 적을 침'), mini('stop', 'stop', '멈춤', '멈춰 서서 닿는 적만 침'), this.autoEl); this.modEl = h('div.h-mod', { hidden: true });
    this.lfB = h('b'); this.lfI = h('i'); this.lfS = h('s'); this.lfN = h('span.n.num'); this.lfW = h('span.w'); this.life = h('div.h-life.nohit', { tip: () => this.r ? P.lifeTip(this.lead(), this.r) : '' }, h('div.tr', this.lfB, this.lfI, this.lfS), this.lfW, this.lfN);
    this.mpC = h('b'); this.mpF = h('i'); this.mpN = h('span.n.num'); this.mpK = h('u.nch'); this.force = h('div.h-force.nohit', { tip: () => (this.r ? P.mpTip(this.lead(), this.nolimit()) : '') }, h('div.tr', this.mpF, this.mpC, this.mpK), h('span.w', '기력'), this.mpN);
    this.skEl = h('div.h-skills'); this.dashR = P.ring('blue'); this.dashN = h('span.t.num'); this.dashEl = B('h-sk.dash', { 'data-feel': 'none', tip: () => '<b>돌진</b><br>커서 쪽으로 빠르게 뛰어듦. 적 사이를 뚫거나 위험한 자리를 벗어날 때 씀', onmouseenter: () => feel.hover(this.dashEl), onclick: () => this.ctl.press?.('dash') }, h('span.orb', this.dashR, h('span.ic', P.glyph('dash', '1.9rem')), this.dashN), kc(), h('span.nm', '돌진'));
    this.own = new P.Chips(this.ownEl = h('div.h-own')); return this.bot = h('div.h-bot.panel.away', h('div.h-hand', this.acts, cmds, this.modEl), h('div.h-sep'), this.pair.el, h('div.h-skw', this.life, this.force, h('div.h-row', this.skEl, this.dashEl), this.ownEl));
  }
  // 우리가 고른 군사기. 언제 듣는지, 이미 썼는지, 막혔는지를 한 줄로 보여 준다
  buildTactic() { const id = this.b.sides?.[0]?.tactic, T = TACTICS[id]; if (!T) return this.tac = h('div.h-tac', { hidden: true }); this.tacS = h('small'); this.tac = h('div.h-tac.parch.nohit.away', { tip: `<b>군사기 · ${T.name}</b><br>${P.tacticSay(T)}` }, h('span.ic', P.pic('tactic-' + id, '3.5rem')), h('b', T.name), this.tacS); this.tacId = id; this.tactic(); return this.tac; }
  tactic() {
    const id = this.tacId; if (!id) return; const b = this.b, mine = b.turned?.[0], foe = b.turned?.[1], first = (b.no || 1) <= 1 && this.live !== 'over'; let s = { hwagong: this.fired || !first ? '이미 씀' : '곧 불을 지름', yeonno: '판마다 쏨', gyeokmun: '내내 이어짐', heobo: '내내 이어짐', bangye: mine ? (mine.back ? '되돌려 줌' : '막아 냄') : '적은 안 씀' }[id] || ''; if (foe) s = foe.back ? '되돌아옴' : '적이 막음'; if (s !== this.tacV) this.tacS.textContent = this.tacV = s; cls(this.tac, 'spent', !!foe || (id === 'hwagong' && (this.fired || !first)) || (id === 'bangye' && !mine));
  }
  buildSlow() { this.ex = {}; return h('div.h-slowbox', h('div.h-slowtag', '느려진 동안 병사 명령 고르기'), h('div.h-slow', EXTRA.map((c, i) => this.ex[c] = h('button.h-ex' + (c === 'withdraw' ? '.warn' : ''), { type: 'button', tabIndex: -1, 'data-feel': c === 'withdraw' ? 'open' : 'pick', 'data-mark': 'none', tip: `<b>${P.ORDER_NAME[c]}</b><br>${EXTRA_TIP[c]}`, onclick: () => this.order(c) }, keycap(SLOW_KEYS[i]), P.orderArt(c), h('b', P.ORDER_NAME[c]))))); }
  buildCtl() { this.spd = {}; return this.ctlEl = h('div.h-ctl', [1, 2, 4].map(n => this.spd[n] = h('button.h-tool', { type: 'button', tabIndex: -1, 'data-feel': 'toggle', 'data-mark': 'none', tip: `${n}배 빠르기로 보기`, onclick: () => this.ctl.setSpeed(n) }, n + '배')), h('button.h-tool.stop', { type: 'button', tabIndex: -1, 'data-feel': 'open', 'data-mark': 'none', tip: '싸움을 멈추고 메뉴 열기', onclick: () => this.ctl.togglePause() }, P.glyph('pause', '1.15rem'), '메뉴', this.stopK = h('span.kc')), this.spdK = h('span.kc.sp')); }
  // 키 이름은 바꿀 수 있으니 판이 시작될 때마다 다시 쓴다
  keys() {
    const K = this.ctx?.seat?.()?.keys || {}, put = (e, k) => e?.querySelector('.kc')?.replaceChildren(k ? keycap(k) : ''); for (const c in this.cmds) put(this.cmds[c], K[c]); put(this.autoEl, K.auto); put(this.attackEl, K.attack); put(this.stopEl, K.stop); put(this.dashEl, K.dash); this.spdK.replaceChildren(...(K.speed ? [keycap(K.speed), '빠르기'] : [])); this.stopK.replaceChildren(K.pause ? keycap(K.pause) : ''); this.map.keys(K); const on = !!this.ctl.press; this.acts.hidden = !on; this.dashEl.hidden = !on; return this.K = K;
  }
  auto() { return this.ctl.auto ?? !this.ctl.driving; }
  // 첫째 장수(0)와 둘째 장수(1)를 고르는 키
  pick(k) { return this.K?.[k ? 'second' : 'first'] || ''; }
  // 누가 알아서 싸우나: F 단추, 아래 카드, 위쪽 얼굴, 이름표가 함께 바뀐다
  selves() {
    if (!this.r) return; const C = this.ctl, me = this.lead(), on = k => !C.watched && !!C.autoOf?.(k), au = this.auto(); if (au !== this.auV) { this.auV = au; cls(this.autoEl, 'on', au); this.autoEl.setAttribute('aria-pressed', au); }
    if (this.r.off[0].length > 1) for (const p of this.plates) if (p.team === 0) p.mine(p.o === me, this.pick(p.k), on(p.k)); this.pair.selves(on);
  }
  // 이렇게 하면 좋다는 말은 난이도 '쉬움'에서만 한다
  get easy() { if (this.ctl.watched) return false; const w = !this.ctl.practice && this.ctx?.world; return w?.advice ? !!w.advice() : (this.b.difficulty ?? 1) === 0; }
  // 움직이는 장수의 무장기 자리 넷(Q W E R). 배우지 않은 것도 어두운 자리로 보여 준다. now: 방금 바꿨다
  skills(now) {
    const o = this.lead(), K = this.K || this.keys(); this.leadId = o.id; this.mpV = this.hpV = this.shV = -1; this.lfW.textContent = nameOf(o); P.notch(this.mpK, o); this.whoMarks(o, now);
    this.sk = (o.skills || []).slice(0, 4).map((id, i) => {
      if (!SKILLS[id]) return null; const x = { id, i, s: P.skillOf(o, i), st: '', n: '', c: -1, g: -1, top: 0, ring: P.ring('blue'), t: h('span.t.num'), co: h('span.co.num'), nm: h('span.nm'), pip: [h('i'), h('i')] };
      x.e = h('button.h-sk', { type: 'button', tabIndex: -1, 'data-feel': 'none', 'data-mark': 'none', tip: () => this.skillTip(x), onclick: () => { if (x.st === 'locked') return this.deny(i, 'none'); this.ctl.cast(i); if (this.ctl.armed === i) feel.hit(x.e, 'pick', { sound: 'aim-on' }); }, onmouseenter: () => { if (x.st !== 'locked' && x.st !== 'spent' && x.st !== 'used') { feel.hover(x.e); this.need(this.cost(x)); } }, onmouseleave: () => this.need(0) },
        h('span.orb', x.ring, h('span.ic', P.pic('skill-' + id, '100%', x.s.role)), h('span.shut', h('b', '이미 씀'), han('封')), x.t, h('span.pips', x.pip)), K[KEYQ[i]] ? h('span.kc', keycap(K[KEYQ[i]])) : null, i === 3 ? h('span.one', '1회') : null, x.co, x.nm); return x;
    }).filter(Boolean); const bar = h('i'), num = h('b.num'), belt = h('span.h-belt', { 'aria-hidden': 'true' }, h('span', bar), num), ray = h('i', { style: { opacity: 0 } }), glow = h('span.h-full.gl', { 'aria-hidden': 'true' }), T = this.trio = { st: '', n: '', v: -1, top: 0, due: false, bar, num, belt, e: h('div.h-trio', { role: 'group' }, this.sk.filter(x => x.i < 3).map(x => x.e), belt, glow, h('span.h-full', { 'aria-hidden': 'true', style: { opacity: 1 } }, ray)), glow, ray };
    this.skEl.replaceChildren(T.e, ...this.sk.filter(x => x.i > 2).map(x => x.e)); this.fresh = 2; if (this.r) { this.trioState(o, this.r, true); for (const x of this.sk) this.skillState(x, o, this.r, true); this.vital(o, this.r); }
  }
  at(i) { return this.sk?.find(x => x.i === i); }
  slot(i) { const q = this.ctl.slot?.(i); return q || P.slotOf(this.r, this.lead(), i); }
  cost(x) { return (this.r && this.slot(x.i).cost) || costOf(x.id, x.i); }
  // 실험장의 '기다림 없음': 기다리는 시간, 한 판에 한 번, 한 전투에 한 번, 기력을 따지지 않는다. 싸우는 동안에도 켜고 끌 수 있다
  nolimit(team = 0) { return !!this.b?.lab?.free?.[team]; }
  skillTip(x) {
    const o = this.r && this.lead(), g = o ? P.stageOf(o, x.i) : 1, s = o ? P.skillOf(o, x.i) : x.s, q = this.r ? this.slot(x.i) : null, c = this.cost(x), sec = v => Math.max(1, Math.ceil(v || 0));
    const now = !q ? '' : { ready: '지금 쓸 수 있음', armed: '겨누는 중', cast: '쓰는 중', go: '적장에게 다가가는 중. 붙으면 저절로 나감. 다른 명령을 내리면 그만둠', wall: '병사가 적장 앞을 가로막음. 베어 내고 붙으면 저절로 나감. 다른 명령을 내리면 그만둠', dry: '기력 부족. 이번 전투에서는 더 쓸 수 없음', used: '이번 판에서 이미 씀. 다음 판에 다시 쓸 수 있음', nofoe: '노릴 적장 없음', live: `효과가 ${sec(P.lastsFor(o, x.i, this.r))}초 더 이어짐`, bound: `적의 무장기에 봉인됨. ${sec(((o.sealT || 0) - this.r.tick) / 30)}초 남음`, spent: '이번 전투에서 이미 씀. 판이 바뀌어도 다시 쓸 수 없음', fill: q.left > 0 ? `${sec(q.left)}초 뒤에 쓸 수 있음` : '차오르는 중', wait: '잠시 뒤에 쓸 수 있음', locked: x.i === 3 && (o.lv || 1) < ULT[0] ? `레벨 ${ULT[0]}부터 배울 수 있음` : '아직 안 배움. 무장기 포인트로 배움' }[x.st] || '';
    return `<b>${s.name}</b>${o ? P.roleOf(o, x.i) : ''}${g > 1 ? ' · 강화' : ''}<br>${o ? P.tellOf(o, x.i) : P.sayOf(x.id, 1, x.i)}<br>${this.nolimit() ? '실험장의 기다림 없음 · 몇 번이든 씀' : `기력 ${c} · ${SLOT.once?.[x.i] ? '한 전투에 한 번' : P.trioSay(this.K)}`}<br>${now}`;
  }
  lead() { const L = this.r.off[0], q = L[this.ctl.who ?? 0]; return q && !q.out ? q : L.find(o => !o.out) || L[0]; }
  whoMarks(o, now) { this.pair.mark(this.r.off[0].indexOf(o), now); this.selves(); }
  mine() { return this.plates.find(p => p.team === 0 && p.o.id === this.leadId); }
  // 무장기에 커서를 올리면 기력 막대에서 쓰게 될 몫이 밝아진다
  need(cost) { const o = this.r && this.lead(), mp = o ? o.mp : 0, all = P.fullOf(o), a = Math.max(0, mp - cost) / all; cls(this.force, 'need', cost > 0); cls(this.force, 'short', cost > mp); if (cost > 0) this.mpC.style.transform = `translateX(${(a * 100).toFixed(1)}%) scaleX(${Math.max(0, mp / all - a).toFixed(3)})`; }
  // 움직이는 장수의 체력, 보호막, 기력
  vital(o, r) {
    const hp = clamp(o.hp / (o.hpMax || 1), 0, 1), sp = P.shieldOf(o, r), sh = Math.min(1, sp / (o.hpMax || 1)), mp = P.mpOf(o); if (hp !== this.hpV) { const t = `scaleX(${hp.toFixed(4)})`; this.lfI.style.transform = this.lfB.style.transform = t; cls(this.life, 'low', hp > 0 && hp < .28); }
    if (sh !== this.shV || (sh && hp !== this.hpV)) P.shieldBar(this.lfS, hp, this.shV = sh); this.hpV = hp; const n = `${Math.ceil(Math.max(0, o.hp))} / ${Math.round(o.hpMax || 0)}${sp > 0 ? ` +${Math.ceil(sp)}` : ''}`; if (n !== this.lfT) this.lfN.textContent = this.lfT = n; if (mp !== this.mpV) { this.mpV = mp; this.mpF.style.transform = `scaleX(${mp.toFixed(3)})`; this.mpN.textContent = Math.round(Math.max(0, o.mp)); }
  }

  // ── 다섯 구역 ──
  paint() { this.strip.set(this.b.front, this.b.gateBroken); }
  waiting() {
    const b = this.b, on = new Set((this.r?.off || []).flat().map(o => o.id)); [this.wl, this.wr].forEach((box, t) => {
      const C = b.choices?.(t) || (b.sides?.[t]?.officers || []).map((off, i) => ({ i, off, troops: b.sides[t].troops?.[i], state: 'fresh' })), list = C.filter(c => !on.has((c.off || c).id)); if (!t) list.reverse(); box.classList.toggle('bare', C.length <= (b.per || 1)); const key = list.map(c => (c.off || c).id + c.state).join(); if (box._k === key) return; box._k = key;
      box.replaceChildren(...list.slice(0, 7).map(c => { const o = c.off || c, out = c.state === 'out', T = TROOP[o.troop], hp = Math.round(100 * clamp((c.hp ?? o.hp ?? 1) / (o.hpMax || c.hp || 1), 0, 1)); return P.mug(o.id, { w: '2rem', flip: t === 1, color: FACTIONS[this.fac[t]]?.color, cls: out ? 'nohit.out' : 'nohit', tip: `<b>${nameOf(o)}</b> · ${T?.short || ''}${c.troops != null ? ' ' + c.troops + '명' : ''} · 체력 ${hp}%<br>${out ? (c.why || '이 전투에는 더 못 나옴') : c.state === 'rested' ? '이기고 쉬는 중' : '차례를 기다리는 중'}` }); }));
    });
  }

  // ── 판이 시작되고 끝날 때 ──
  enter(r, intro = true) {
    if (!r || this.r === r) return; this.leaveNow(); this.r = r; this.live = 'enter'; this.gave = false; this.overDone = false; this.said = {}; this.keys(); this.order0(); const duo = this.duo = r.off[0].length > 1 || r.off[1].length > 1; cls(this.el, 'two', duo);
    this.own.set([]); this.pair.enter(r); this.tell.enter(r); this.foes.enter(r); this.plates = [0, 1].flatMap(t => { const M = this.b.sides?.[t]?.mobs || [], n = r.off[t].length; return [...r.off[t].map((o, k) => new Plate(this, t, k, o, duo)), ...M.map((m, i) => new Crowd(this, t, n + i, m, duo || M.length + n > 1))]; }); for (const t of [0, 1]) { this.sides[t].classList.add('away'); this.sides[t].replaceChildren(...this.plates.filter(p => p.team === t).map(p => p.el)); }
    this.skills(); this.waiting(); this.paint(); this.tactic(); const no = this.b.no || 1; this.noEl.textContent = this.ctl.lab ? '전투 실험장' : `${P.ORDINAL[no] || no + '번째'} 판${this.b.cap && no >= this.b.cap ? ' · 마지막' : ''}`; this.tmV = null; cls(this.clock, 'late', false); for (const x of [this.top, this.log, this.ctlEl]) x.classList.remove('away'); this.map.round(r, this.b.zones?.[this.b.front], zoneName(this.b.zones?.[this.b.front])); this.tenth(r);
    if (intro && this.opt.versus !== false) { this.vs?.close(); this.vs = openVersus(this.layer, this.ctx, { battle: this.b, round: r, speed: this.ctl.speed, practice: this.ctl.practice, done: () => { this.vs?.close(); this.vs = null; this.showPlates(); } }); } else this.showPlates();
  }
  showPlates() { requestAnimationFrame(() => { for (const s of this.sides) s.classList.remove('away'); }); }
  save() { try { this.ctx.saveSettings?.(); } catch { /* 저장을 못 해도 게임은 이어진다 */ } }
  seen() { const s = this.ctx?.seat?.(); return s && (s.hints ||= {}); }
  begin() {
    if (this.live === 'fight') return; this.live = 'fight'; if ((this.ctl.speed || 1) > 1) this.vs?.leave(); else this.vs?.el.classList.add('late'); for (const e of [this.bot, this.map.el, this.tac]) e.classList.remove('away'); this.map.fit(); if (!this.vs) this.showPlates(); this.tFight = this.t; this.tell.begin(); if ((this.b.no || 1) === 1) for (const t of [0, 1]) { const q = this.b.turned?.[t], T = TACTICS[q?.id]; if (T && !q.back) this.say(t ? `적이 반계로 우리 ${josa(T.name, '을/를')} 막음` : `반계로 적의 ${josa(T.name, '을/를')} 막음`, t ? 'bad' : 'good', { key: 'turn' + t, pri: 6 }); }
    // 처음 몇 판에는 무엇을 해야 이기는지부터 말해 준다
    const H = this.seen(); if (H && !(H.goal >= 2)) { H.goal = (H.goal || 0) + 1; this.save(); this.say('이기는 법', '', { key: 'goal', pri: 5, sub: !this.r.off[1].length ? (this.fac[1] === null ? '성 사람들을 꺾고 성문 열기' : '적 병사를 모두 쓰러뜨리기') : this.r.off[1].length > 1 ? '적의 두 장수를 모두 쓰러뜨리거나 쫓아내기' : '적장을 쓰러뜨리거나 진영 끝까지 쫓아내기' }); }
    const z = this.b.zones?.[this.b.front], T = TERRAIN[z?.terrain]; if (T && z.terrain !== 'plain' && z.up == null) { const D = this.b.attacker === 1, camp = z.terrain === 'camp', say = { gate: D ? '우리 성벽에서 화살을 쏨. 해자에 든 적은 느려지고 화살에 더 많이 쓰러짐' : '성벽에서 화살이 날아옴. 해자에 들면 느려지고 더 많이 쓰러짐', ford: '말 탄 병사의 돌격이 약해지고, 물에 든 병사는 화살에 더 많이 쓰러짐', bridge: '다리 위는 빠름. 강물에 들면 느려지고 화살에 더 많이 쓰러짐', camp: D ? '여기서 이기면 적이 물러감' : '여기서 지면 물러나야 함', hall: D ? '여기서 지면 성을 잃음' : '여기서 이기면 성을 얻음' }[z.terrain] || T.desc; this.note(`${camp ? (D ? '적의 ' : '우리 ') : ''}${T.name}: ${say}`); }
    // 병종의 상성을 짚어 주는 말도 쉬움에서만. 양쪽에서 병사의 셋에 둘이 같은 무기를 들었을 때
    if (!this.easy) return; const [m, f] = [0, 1].map(t => { const n = {}; let all = 0; for (const s of this.r.squads[t]) if (!s.guest && s.n > 0) { n[kindOf(s)] = (n[kindOf(s)] || 0) + s.n; all += s.n; } return Object.keys(n).find(k => n[k] >= all * .66); }), M = TROOP[m], F = TROOP[f]; if (M?.weak.includes(f)) this.note(`적의 ${josa(F.short, '이/가')} 우리 ${M.short}에게 강함`, 'bad'); else if (M?.beats.includes(f)) this.note(`우리 ${josa(M.short, '이/가')} 적의 ${F.short}에게 강함`, 'good');
  }
  finishRound(o) {
    if (this.overDone || !o) return; this.overDone = true; this.live = 'over'; this.vs?.leave(); for (const e of [this.bot, this.map.el, this.tac]) e.classList.add('away'); this.hint(null); this.aim(null); this.queue.length = 0; this.annNow?.remove(); this.annNow = null; const w = o.winner, mine = this.r.off[0], foe = this.r.off[1], b = this.b;
    const [word, ch, c] = w === 0 ? ['승리', '勝', 'won'] : w === 1 ? ['패배', '敗', 'lost'] : ['무승부', '和', 'even'], folk = w === 0 && this.fac[1] === null, left = this.r.squads[0].reduce((n, q) => n + (q.guest ? 0 : q.n), 0), [s, more] = folk ? ['성 사람들이 성문을 엶'] : verdict(o, this.r);      // folk: 주인 없는 성. 성문이 열리면 성도 얻으므로 장수의 말도 성을 얻었을 때의 것으로
    const [go, key] = o.how === 'withdraw' ? [null, w ? 'withdraw' : 'win'] : folk ? [left ? `남은 병사 ${left}명이 성안으로 들어감` : '성안으로 들어감', 'taken'] : moved(b, w, o.held), sub = [more, this.ctl.lab ? null : go].filter(Boolean).join(' '), own = w === 1 && (key === 'gate' ? 'gateLost' : key === 'taken' ? 'castleLost' : null), sp = w < 0 ? null : key === 'withdraw' || own ? mine[0] : (L => L.find(x => !x.out) || L[0])(w ? foe : mine), tx = sp && P.officerLine(sp.id, own || key); this.clearBubbles();
    const t = [0, 1].find(i => this.r.off[i].includes(sp)), k = t == null ? -1 : this.r.off[t].indexOf(sp), stands = k >= 0 && !sp.out && sp.hp > 0, qt = tx && !stands ? h('div.qt', h('b', nameOf(sp)), h('p', `\u201c${tx}\u201d`)) : null;
    const W = h('div.wd', han(ch), h('b', word)), sb = h('div.sb', s, sub ? h('small', sub) : null), bd = h('div.bd'), ln = h('div.ln', W, h('i'), sb), box = this.overEl = h('div.h-over.' + c, h('div.row', bd, ln), qt), r = this.r; this.layer.append(box); sfx('drum-big', { gain: .9, delay: .1 });
    P.anim(bd, [{ opacity: 0, scale: '.5 1' }, { opacity: 1, scale: '1 1' }], { duration: 240 }); P.anim(W, [{ opacity: 0, scale: 1.7 }, { opacity: 1, scale: .97, offset: .7 }, { opacity: 1, scale: 1 }], { duration: 280, delay: 90 }); P.anim(sb, [{ opacity: 0, translate: '-1rem 0' }, { opacity: 1, translate: '0 0' }], { duration: 260, delay: 260 }); if (qt) P.anim(qt, [{ opacity: 0, translate: '0 .6rem' }, { opacity: 1, translate: '0 0' }], { duration: 260, delay: 480 });
    if (tx && stands) setTimeout(() => { if (this.r === r && this.live === 'over') this.speak(t, k, tx, 9); }, 620);
  }
  finish(e) {
    const names = t => (this.r?.off[t] || []).filter(o => !o.absent).map(nameOf).join(', '); if (this.r) P.memo.last = { mine: names(0), foe: names(1), ids: this.r.off.map(L => L.map(o => o.id)), winner: this.r.over?.winner, held: !!this.r.over?.held, both: this.foes.both }; this.overEl && this.fadeOut(this.overEl); this.overEl = null; this.annNow?.remove(); this.annNow = null; this.live = 'none'; for (const x of [this.top, this.log, this.ctlEl]) x.classList.add('away'); this.r = null; this.plates = []; this.sk = []; this.leadId = null; this.pair.leave(); this.tell.leave(); this.foes.enter(null); this.map.clear(); this.paint(); this.waiting(); this.clearBubbles(); void e;
  }
  leaveNow() { this.plates = []; this.clearBubbles(); this.overEl?.remove(); this.overEl = null; this.log.replaceChildren(); }
  fadeOut(e, ms = 260) { const a = P.anim(e, [{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease-in' }); a.onfinish = () => e.remove(); }

  // ── 명령 ──
  order0() { this.cmd = 'hold'; this.mod = null; this.alone = false; this.runS = -1; this.marks(); }
  order(c) { if (this.live !== 'fight') return; this.byKey = true; this.byHand = this.askAt = this.t; this.ctl.order(c); }
  marks() { for (const c of ORDERS) { cls(this.cmds[c], 'idle', this.alone && c !== 'retreat'); cls(this.cmds[c], 'on', c === this.cmd); this.cmds[c].setAttribute('aria-pressed', c === this.cmd); } for (const c of EXTRA) cls(this.ex[c], 'on', c === this.mod); if (this.mod && this.mod !== 'scatter') { this.modEl.replaceChildren(h('b', MOD_NAME[this.mod]), ' 싸움'); this.modEl.hidden = false; } else this.modEl.hidden = true; }
  // 물러나기 단추의 네 모습: 0 보통, 1 물러나는 중(한 번 더 고르면 달아난다), 2 달아나는 중(다른 명령을 고르면 돌아선다), 3 전군 철수
  runState(r) {
    const run = r.off[0].some(o => !o.out && o.flight >= 0), at = r.backT?.[0] ?? -1, v = r.quit?.[0] ? 3 : run ? 2 : this.cmd === 'retreat' && at >= 0 && r.tick - at >= 10 && !r.shut?.[0] ? 1 : 0; if (v === this.runS) return; this.runS = v; const e = this.cmds.retreat; cls(e, 'again', v === 1); cls(e, 'run', v > 1); e.querySelector('b').textContent = v > 1 ? '달아나기' : P.ORDER_NAME.retreat; for (const c of ORDERS) cls(this.cmds[c], 'turn', v === 2 && c !== 'retreat');
  }
  // 병사들이 실제로 따르고 있는 명령을 읽는다(전령이 도착하는 데 잠깐 걸린다)
  readOrder() { const L = this.r.squads[0], n = {}, m = {}; let q = 0; for (const s of L) if (!s.exit && s.n > 0) { q++; n[s.order] = (n[s.order] || 0) + 1; if (s.mod) m[s.mod] = (m[s.mod] || 0) + 1; } const none = !q && !L.some(s => s.n > 0); if (none !== !!this.alone) { this.alone = none; if (none) { this.cmd = this.mod = null; this.hint(null, 'order'); } this.marks(); } this.ran = this.lead().flight >= 0; if (!q) return; const top = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0]; const mod = top(m), c = mod?.[0] === 'front' ? this.cmd : top(n)?.[0], md = mod && mod[1] * 2 >= q ? mod[0] : null; if (this.pendT > this.t) return; if ((c && c !== this.cmd) || md !== this.mod) { if (c in ORDER_TIP) this.cmd = c; this.mod = md; this.marks(); } }
  // 무장기를 아직 못 쓴다. 까닭을 그 자리 바로 위에 말해 준다
  deny(slot, why, left) {
    this.usedAt = this.t; this.aimOff = 0; const x = this.at(slot); if (!x || !this.r) return; const o = this.lead(), q = this.slot(slot), k = P.fateOf(o, q) === 'dry' ? 'mp' : why || q.lack || 'busy', sec = Math.ceil(left || q.left || 0), c = this.cost(x), seal = Math.ceil(((o.sealT || 0) - this.r.tick) / 30), root = Math.ceil(((o.rootT || 0) - this.r.tick) / 30);
    if (k === 'mp') { this.need(c); setTimeout(() => this.need(0), 900); }
    feel.deny(x.e, { none: slot === 3 && (o.lv || 1) < ULT[0] ? `레벨 ${ULT[0]}부터 배울 수 있음` : '아직 안 배운 무장기', mp: '기력 부족. 이번 전투에서는 더 쓸 수 없음', used: '이번 판에서 이미 씀', cool: sec > 0 ? `${sec}초 뒤에 쓸 수 있음` : '아직 덜 차오름', foe: '노릴 적장 없음', far: '적장을 따라잡지 못함', seal: seal > 0 ? `봉인됨 · ${seal}초 남음` : '봉인됨', spent: '이번 전투에서 이미 씀', busy: (o.walkT || 0) > this.r.tick ? '홀려서 쓸 수 없음' : (o.stun || 0) > this.r.tick ? '비틀거려서 쓸 수 없음' : root > 0 ? `발이 묶임 · ${root}초 남음` : null }[k] || '지금은 쓸 수 없음');
  }

  // ── 매 프레임 ──
  update(dt) {
    if (this.closed) return; if (this.fresh && !--this.fresh) this.measure(); this.t += dt; this.acc += dt; const b = this.b, r = this.r, ctl = this.ctl; if (b.round && b.round !== r && !b.round.over && !ctl.held && this.live === 'none' && this.doneRound !== b.round) this.enter(b.round);
    const slow = this.acc >= .1; if (slow) this.acc = 0;
    if (r) { if (this.live !== 'over' && this.lead().id !== this.leadId) this.swap(r); for (const p of this.plates) p.update(r, slow); if (this.live === 'enter' && (ctl.fighting === true || (ctl.fighting === undefined && r.tick > 0))) this.begin(); if (r.over && !this.overDone) { this.doneRound = r; this.finishRound(r.over); } if (this.live === 'fight') { const o = this.lead(); this.vital(o, r); for (const x of this.sk) this.skillState(x, o, r); this.trioState(o, r); this.dashState(o, r); } this.pair.step(); this.tell.step(); }
    const sl = !!ctl.slow && this.live === 'fight' && !ctl.paused; if (sl !== this.sl) { if (sl || this.sl) sfx(sl ? 'slow-in' : 'slow-out'); this.sl = sl; cls(this.el, 'slow', sl); if (!sl) hideTip(); else this.hint(null, 'slow'); }
    if (slow) { if (r) { cls(this.el, 'freed', this.nolimit()); this.tenth(r); const a = this.annNow; if (a && a._dx != null) { if (this.overTags(this.tagsAt(), a, innerWidth / 2 + a._dx, a._dy) > 60) this.seatAnn(a, innerWidth, this.rem); else cls(this.ann, 'thin', false); } } this.speed(); const pz = !!ctl.paused && !this.sub && !document.querySelector('.veil'); if (pz !== !!this.pz) pz ? this.openPause() : this.closePause(); }
    if (this.bubbles.length) this.moveBubbles(dt); this.annStep(); if (this.hintT && this.t > this.hintT) this.hint(null);
  }
  // 화면의 단추를 직접 눌렀으면 그 단추가 이미 답했다(느낌은 한 번만)
  touched() { return performance.now() - (this.btnAt || 0) < 300; }
  echo(el, kind, sound = false) { if (el && !el.hidden && !this.touched()) feel.hit(el, kind, { sound }); }
  speed() { const sp = this.ctl.speed || 1; if (sp === this.spN) return; if (this.spN) this.echo(this.spd[sp], 'toggle'); this.spN = sp; for (const n of [1, 2, 4]) { cls(this.spd[n], 'on', n === sp); this.spd[n].setAttribute('aria-pressed', n === sp); } }
  // 움직이는 장수가 바뀌었다(키, 카드, 얼굴을 눌렀거나 움직이던 장수가 쓰러졌다). 누른 그 프레임에 바꾼다
  swap(r) {
    const o = this.lead(), was = r.off[0].find(q => q.id === this.leadId), by = !was?.out; this.skills(true); this.map.draw(o); this.own.set(P.statesOf(o, r)); this.pair.slow(r); if (this.live !== 'fight') return;
    if (by) this.switched(); else this.say(`이제 ${josa(nameOf(o), '을/를')} 움직임`, '', { pri: 7, key: 'swap', ok: () => this.lead() === o });
  }
  tenth(r) {
    const all = r.limit || 90, sec = Math.max(0, all - r.tick / 30), left = Math.ceil(sec); this.tmR.set(sec / all); if (left !== this.tmV) { this.tmV = left; this.tmB.textContent = left; if (left <= 10) { cls(this.clock, 'late', true); if (this.live === 'fight' && !P.reduced()) this.clock.animate({ scale: ['1.12', '1'] }, { duration: 420, easing: 'ease-out' }); } if (this.live === 'fight' && (left === 30 || left === 10)) this.say(`${left}초 남음`, '', { key: 'time', pri: 1, ok: () => this.tmV > left - 3 }); }
    if (this.live !== 'over') { this.map.draw(this.lead()); this.pair.slow(r); } if (this.live !== 'fight') return; const o = this.lead(); this.own.set(P.statesOf(o, r)); this.readOrder(); this.runState(r); this.tell.slow(r); this.foes.slow(r);
    this.selves(); this.sight(); const aim = this.ctl.armed != null ? this.ctl.armed : this.ctl.aiming || null; if (aim !== this.aimV) { const was = this.aimV; this.aimV = aim; this.armed = this.ctl.armed; this.aim(aim); this.aimFeel(aim, was); } if (this.aimOff && this.t > this.aimOff) { this.aimOff = 0; sfx('ui-unpick', { gain: .6 }); }
    // 위험한 장수: 고른 장수든 다른 장수든 한 번씩 알린다. 다른 장수면 그를 고르는 키를 함께 말한다
    for (const [i, q] of r.off[0].entries()) if (!q.out && !(q.flight >= 0) && q.hp / q.hpMax < .28) this.once('low' + q.id, () => { const k = q !== o && keyName(this.pick(i)); this.say(`${nameOf(q)} 위험`, 'bad', { key: 'low' + q.id, pri: 3, snd: 'warn', sub: k && !this.ctl.watched ? `${k}: ${nameOf(q)} 고르기` : this.easy ? '뒤로 물러나거나 무장기로 길을 내면 좋음' : null, ok: () => !q.out && !(q.flight >= 0) && (q !== this.lead()) === (q !== o) }); });
    const far = this.ahead(r, o); if (o.near >= 9) { this.ringT = (this.ringT || 0) + .1; if (this.ringT > 1.2) { this.ringT = -14; this.say('적에게 에워싸임', 'bad', { key: 'ring', pri: 2, snd: 'warn', sub: far > 6 && this.easy ? '병사들 곁으로 물러나면 함께 싸울 수 있음' : null, ok: () => !o.out && this.lead() === o && o.near >= 5 }); } } else if (!(this.ringT < 0)) this.ringT = 0; else this.ringT += .1; this.alongside(o, far); this.hints(o); this.chatter(r);
    // 적장의 R이 곧 차면 한 판에 한 번 알려 준다. Q W E는 위 안내판의 보석으로만 보여 준다
    for (const q of r.off[1]) { if (q.out || q.flight >= 0 || this.said['g' + q.id] || !P.stageOf(q, 3)) continue; const s = P.slotOf(r, q, 3); if (s.lack === 'spent' || s.lack === 'none' || s.fill <= .88 || q.mp < s.cost) continue; this.said['g' + q.id] = 1; this.say(`${josa(nameOf(q), '이/가')} 곧 ${josa(P.skillOf(q, 3).name, '을/를')} 쓸 수 있음`, 'bad', { key: 'foeg', gap: 6, pri: 2, snd: 'warn', sub: this.easy && this.mod !== 'scatter' && !this.alone && (this.seen()?.hand ?? 9) >= 2 && this.warned++ < 4 ? this.how('흩어져 덜 쓰러짐') : null, ok: () => !q.out && !(q.flight >= 0) && P.slotOf(r, q, 3).lack !== 'spent' && !q.warn }); }
  }
  warned = 0; air = {};      // air: 지금 날아가는 무장기(편/장수) → { n 몇 발, hit 하나라도 맞았나 }
  // 내 장수가 우리 앞줄보다 몇 m 앞에 있나. 병사가 없거나 달아나는 중이면 0. 달아나는 적장이 있으면 쫓아가는 것이 옳으니 그때도 0(battle/officers.js의 farT와 같다)
  ahead(r, o) { if (this.alone || o.out || o.flight >= 0 || r.off[1].some(q => !q.out && q.flight >= 0)) return 0; let f = -1e9; for (const q of r.squads[0]) if (!q.exit && q.n > 0) f = Math.max(f, q.cx + (q.ex || 0)); return f > -1e9 ? o.x - f : 0; }
  // 카메라가 장수를 놓았거나 다시 따라간다. 화면을 밀다가 놓은 것이면 처음 몇 번은 돌아가는 키를 알려 준다(Y로 놓았을 때는 쪽지가 말한다)
  sight() {
    const on = this.ctl.locked !== false; if (on === this.seeV) return; const was = this.seeV; this.seeV = on; if (on) return void this.hint(null, 'back'); const H = this.seen(), i = this.r.off[0].indexOf(this.lead()), key = this.pick(i);
    if (was && key && H && !(H.back >= 4) && !(this.t - (this.lockAt ?? -9) < .5)) { H.back = (H.back || 0) + 1; this.save(); this.hint([keycap(key), this.ctl.watched ? `${josa(nameOf(this.lead()), '을/를')} 다시 따라보기` : `${nameOf(this.lead())}에게 돌아가기`], 'back', 6); }
  }
  // 직접 움직이는 장수가 병사들보다 한참 앞에서 적과 붙으면 알려 준다. 한 판에 한 번, 모두 여섯 번까지만 말한다
  alongside(o, far) {
    if (!this.easy || this.auto() || far <= 15 || !(o.near >= 2)) { this.soloT = 0; return; } const H = this.seen(); if (this.said.solo || H?.solo >= 6 || (this.soloT = (this.soloT || 0) + .1) < .5) return; this.said.solo = 1;
    this.say('병사들이 뒤에 있음', '', { key: 'solo', gap: 20, pri: 2, sub: '함께 가면 더 잘 싸움', ok: () => !o.out && this.lead() === o }); if (H) { H.solo = (H.solo || 0) + 1; this.save(); }
  }
  // 병사를 흩는 법을 그 자리의 진짜 키 이름으로
  how(end) { const k = keyName(this.K?.scatter); return k ? `${josa(k, '을/를')} 누르면 병사가 ${end}` : '병사를 흩으면 덜 쓰러짐'; }
  // 함께 쉬는 Q W E. 하나를 쓰면 세 그림이 함께 어두워지고, 셋을 가로지르는 띠 하나가 차면서 남은 초를 크게 말한다. 다 차면 테와 세 그림이 한꺼번에 밝아지고 소리도 한 번만 난다
  // 이번 판에서 다 썼거나 기력이 바닥나면 같은 띠가 초 대신 그렇다고 말한다(BELT)
  trioState(o, r, first) {
    const T = this.trio, q = P.trioOf(r, o), st = q.st; if (!T) return; if (BELT[st] && T.n !== BELT[st]) { T.num.textContent = T.n = BELT[st]; T.bar.style.transform = `scaleX(${T.v = 0})`; }
    if (st === 'rest' || st === 'seal') { if (st !== T.st || q.left > T.top) T.top = q.left; const f = Math.round((st === 'seal' ? q.left / (T.top || 1) : q.fill) * 240) / 240, n = String(Math.max(1, Math.ceil(q.left))); if (f !== T.v) T.bar.style.transform = `scaleX(${T.v = f})`; if (n !== T.n) T.num.textContent = T.n = n; }
    if (st === T.st) return; T.st = st; T.e.className = 'h-trio ' + st; const due = T.due; T.due = st === 'rest' || st === 'seal'; if (!first && (st === 'used' || st === 'dry') && !P.reduced()) T.belt.animate({ scale: ['1 1.6', '1 1'], opacity: [0, 1] }, { duration: 200, easing: 'ease-out' }); if (first || st !== 'ready' || !due) return;
    sfx('ready', { gain: .85 }); T.glow.animate({ opacity: [0, 1, 0], offset: [0, .16, 1] }, { duration: 760, easing: 'ease-out' }); if (!P.reduced()) { T.ray.animate({ translate: ['-110% 0', '320% 0'], opacity: [1, 1] }, { duration: 460, easing: 'cubic-bezier(.3,.2,.4,1)' }); for (const x of this.sk) if (x.i < 3 && P.openOf(r, o, x.i)) this.lift(x); } if (!this.ctl.watched) this.once('full', () => this.note(`${this.opens(o, r)} 쓸 수 있음`, 'good', () => this.trio?.st === 'ready'));
  }
  // 지금 쓸 수 있는 Q W E의 키 이름
  opens(o, r) { return P.TRIO.filter(i => P.openOf(r, o, i)).map(i => keyName(this.K?.[KEYQ[i]]) || SLOT.key[i]).join(' '); }
  lift(x) { x.e.firstChild.animate({ scale: ['1', '1.13', '1'], offset: [0, .35, 1] }, { duration: 480, easing: 'cubic-bezier(.2,.8,.25,1)' }); }
  // 무장기 자리의 모습. st: locked 안 배움 · cast 쓰는 중 · armed 겨누는 중 · go 붙어야 쓰는 것을 쓰러 달려가는 중 · wall 그러다 적병에게 막힘 · live 효과가 이어지는 중 · bound 봉인(seal은 관계 도장의 이름이라 쓰지 않는다) · spent 이번 전투에서 이미 씀 · used 이번 판에서 이미 씀 · dry 기력이 모자라 이번 전투에서는 끝 · ready · nofoe 적장 없음 · fill 차는 중 · wait 잠깐 못 씀
  skillState(x, o, r, first) {
    const q = this.slot(x.i), l = q.lack, three = x.i < 3, up = v => String(Math.ceil(v)), g = P.stageOf(o, x.i), cost = q.cost || costOf(x.id, x.i), live = g ? P.lastsFor(o, x.i, r) : 0, sealed = l === 'seal' ? Math.max(0, ((o.sealT || 0) - r.tick) / 30) : 0;
    const f = P.fateOf(o, q), st = !g || f === 'none' ? 'locked' : o.st === 'cast' && (o.cast_?.id === x.id || this.lastCast?.skill === x.id) ? 'cast' : this.ctl.armed === x.i ? 'armed' : o.cmd?.t === 'skill' && o.cmd.slot === x.i ? (P.wayOf(r, o)?.wall ? 'wall' : 'go') : live > .05 ? 'live' : LOOK[f] || f;
    if (st === 'live' || st === 'bound') { const v = st === 'live' ? live : sealed; if (st !== x.st || v > x.top) x.top = v; x.ring.set(v / (x.top || 1)); } else x.ring.set(GONE.has(st) || (three && st === 'fill') ? 0 : q.fill);
    // 셋이 함께 쉬는 동안의 초는 띠가 말한다. 그림 위에는 R의 것만 뜬다
    const n = three ? '' : st === 'fill' && q.left > 0 ? up(q.left) : st === 'live' ? up(live) : st === 'bound' && sealed > 0 ? up(sealed) : ''; if (n !== x.n) x.t.textContent = x.n = n; if (cost !== x.c) x.co.textContent = x.c = cost;
    if (g !== x.g) { x.g = g; x.pip.forEach((e, i) => cls(e, 'on', i < g)); } const name = three && st === 'live' ? `효과 ${up(live)}초` : (st === 'dry' && three && this.trio.st === 'dry' ? '' : SAY[st]) || x.s.name; if (name !== x.name) x.nm.textContent = x.name = name; if (st === x.st) return; const was = x.st; x.st = st; x.e.className = `h-sk s${x.i} ${st}${GONE.has(st) ? ' gone' : ''}${st === 'spent' ? ' two' : bare(name) > 5 ? ' long' : ''}`; if (first) return;
    if (st === 'ready' && ['fill', 'live', 'bound'].includes(was)) { if (!three) { sfx('ready', { gain: .8 }); feel.hit(x.e, 'toggle', { sound: false }); this.once('ult', () => this.note(`${josa(x.s.name, '을/를')} 쓸 수 있음`, 'good', () => this.sk.includes(x) && (x.st === 'ready' || x.st === 'armed'))); } if (!P.reduced() && !(three && this.trio.due)) this.lift(x); }
    if ((st === 'spent' || st === 'used') && !P.reduced()) x.e.querySelector('.shut')?.animate({ scale: ['1.8', '.94', '1'], opacity: [0, 1, 1], offset: [0, .7, 1] }, { duration: 260, easing: 'cubic-bezier(.2,.8,.25,1)' });
  }
  dashState(o, r) { if (this.dashEl.hidden) return; const q = this.ctl.dash || { fill: r.tick >= (o.dashCd || 0) ? 1 : 0, left: Math.max(0, ((o.dashCd || 0) - r.tick) / 30), ready: r.tick >= (o.dashCd || 0) }, on = this.ctl.aiming === 'dash', st = on ? 'armed' : q.ready ? 'ready' : 'fill', n = q.ready || !(q.left > 0) ? '' : String(Math.ceil(q.left)); this.dashR.set(q.fill); if (n !== this.dashV) this.dashN.textContent = this.dashV = n; if (st !== this.dashS) { this.dashS = st; this.dashEl.className = 'h-sk dash ' + st; } }
  // 키를 누른 채 겨누기 시작하면(0.1초마다 보므로 톡 치고 바로 쓴 것에는 답하지 않는다) 그 카드가 번쩍이고 시위 당기는 소리가 난다. 쓰지 않고 그만두면 작게 내려놓는 소리
  aimFeel(v, was) {
    this.aimOff = 0; if (v != null) return this.echo(v === 'attack' ? this.attackEl : v === 'dash' ? this.dashEl : this.at(v)?.e, 'pick', 'aim-on'); if (typeof was === 'number' && !(this.usedAt > this.t - .3)) this.aimOff = this.t + .22;
  }
  // 겨누는 동안 무엇을 하면 되는지 한 줄로
  aim(v) {
    const e = this.aimEl; cls(this.attackEl, 'on', v === 'attack'); if (v == null) { cls(e, 'on', false); return; } const stop = ' · 오른쪽 클릭: 그만두기', at = t => h('span', h('b', '왼쪽 클릭'), ': ' + t); if (v === 'attack') e.replaceChildren(at('그리로 가면서 만나는 적 치기'), stop); else if (v === 'dash') e.replaceChildren(at('그쪽으로 돌진'), stop);
    else { const x = this.at(v); if (!x) { cls(e, 'on', false); return; } const how = aimOf(P.skillOf(this.lead(), v)?.shape), near = how === 'self', nm = h('b', x.s.name); e.replaceChildren(...(this.ctl.byMouse ? [h('span', h('b', '왼쪽 클릭'), near ? ': ' : how === 'foe' ? '한 적장에게 ' : how === 'ahead' ? '한 쪽으로 ' : '한 곳에 '), nm, ' 쓰기'] : [near ? '' : how === 'foe' ? '적장을 가리키고' : '마우스로 겨누고', keycap(this.K[KEYQ[v]]), '떼면', nm]), stop); } cls(e, 'on', true); this.hint(null);
  }

  // ── 알림: 한 번에 하나, 급한 것이 먼저 ──
  once(k, f) { if (this.said[k]) return; this.said[k] = 1; f(); }
  // grp이 같은 말은 새 말이 옛 말을 바로 갈아 치운다(남은 병사 수처럼 금세 달라지는 말)
  say(text, kind = '', { key = text, gap = 6, pri = 1, sub = null, pre = null, big = null, snd = null, grp = null, life = 99, glue = false, ok = null } = {}) {
    if (this.live !== 'fight' && pri < 9) return; const last = this.lastAt.get(key) ?? -99; if (this.t - last < gap) return; this.lastAt.set(key, this.t); const q = { text, kind, pri, sub, pre, big, snd, grp, life, glue, ok, at: this.t };
    if (grp) { this.queue = this.queue.filter(x => x.grp !== grp); if (this.annNow && this.annGrp === grp) this.annT = -1; } if (this.queue.length > 2) { const i = this.queue.findIndex(x => x.pri < pri); if (i < 0) return; this.queue.splice(i, 1); } this.queue.push(q); this.queue.sort((a, b) => b.pri - a.pri || a.at - b.at);
  }
  annStep() {
    if (this.annNow && this.queue[0]?.pri >= 7 && this.queue[0].pri > this.annPri) { this.fadeOut(this.annNow, 90); this.annNow = null; this.annGap = 0; }      // 달아남, 쓰러짐, 몸이 묶임처럼 급한 말은 떠 있는 말을 바로 갈아 치운다. life: 이보다 오래(초) 떠 있지 않는다(묶인 것이 풀리면 말도 사라지게)
    if (this.annNow && this.annOk && this.r && !this.annOk()) this.annT = -1;      // ok: 아직도 참인가. 쓰러진 장수의 위험, 이미 쓴 무장기처럼 더는 참이 아닌 말은 떠 있던 것도 기다리던 것도 거둔다
    if (this.annNow && this.t > this.annT) { const e = this.annNow; this.annNow = null; this.annGap = this.t + .22; this.fadeOut(e, 200); } if (this.annNow && this.queue.length) this.annT = Math.min(this.annT, this.annT0 + this.annMin);
    if (this.annNow || !this.queue.length || this.t < (this.annGap || 0) || this.vs) return; let q; do { q = this.queue.shift(); } while (q && (this.t - q.at > 4 || q.ok && this.r && !q.ok())); if (!q) return; this.annGrp = q.grp; this.annPri = q.pri; this.annOk = q.ok;
    const e = this.annNow = h('div' + (q.kind ? '.' + q.kind : ''), h('p', q.pre ? h('span.h-pre', q.pre) : null, q.big ? h(q.glue ? 'em.glue' : 'em', q.big) : null, q.text), q.sub ? h('small', q.sub) : null); if (q.snd) sfx(q.snd, { gain: .7 }); this.annT0 = this.t; this.annMin = q.sub ? 1.9 : .95; this.annT = this.t + Math.min(q.life, 1.5 + (q.sub ? .5 + q.sub.length * .045 : 0) + q.text.length * .03); this.ann.append(e); this.fresh = 2; P.anim(e, [{ opacity: 0, translate: '0 -.7rem', scale: 1.05 }, { opacity: 1, translate: '0 0', scale: 1 }], { duration: 200 });
  }
  // 왼쪽 위의 쪽지. 한꺼번에 둘까지만 보인다. 셋째부터는 앞의 것을 읽을 틈(2.4초)을 두고 올린다. ok: 기다리는 동안 틀린 말이 되었으면 올리지 않는다
  note(text, kind = '', ok = null, soon = false) {      // soon: 앞의 쪽지를 기다리지 않는다
    const L = this.log, r = this.r, now = performance.now(), wait = soon || L.children.length < 2 ? 0 : Math.max(0, (L.firstChild._at || 0) + 2400 - now, (this.noteAt || 0) + 1200 - now); if (wait > 0) { this.noteAt = now + wait; setTimeout(() => { if (!this.closed && this.r === r && r && (!ok || ok())) this.put(text, kind); }, wait); return; }
    this.put(text, kind);
  }
  put(text, kind) { const L = this.log, e = h('div' + (kind ? '.' + kind : ''), text); e._at = performance.now(); L.append(e); while (L.children.length > 2) L.firstChild.remove(); setTimeout(() => { e.classList.add('bye'); setTimeout(() => e.remove(), 620); }, 5200 + text.length * 40); }

  // ── 말풍선: 말하는 장수의 이름표 위에 뜨는 양피지 쪽지. 무장기를 쓸 때는 맨 위에 그 이름이 작게 붙는다 ──
  speak(team, k, text, pri = 1, skill = null) {
    if ((!text && !skill) || this.live === 'none') return; const i = this.bubbles.findIndex(b => b.team === team && b.k === k); if (i >= 0) { if (this.bubbles[i].pri > pri) return; this.bubbles[i].el.remove(); this.bubbles.splice(i, 1); } const s = SKILLS[skill], tag = s && h('div.sk', P.pic('skill-' + skill, '1.5rem', s.role), s.name);
    const el = h('div.h-bub', { style: { opacity: 0, '--fc': FACTIONS[this.fac[team]]?.color } }, h('div', tag || null, text ? h('p.parch', P.fold(text)) : null)); this.bubs.append(el); this.bubbles.push({ team, k, el, pri, skill, tag, t: 1.7 + (text?.length || 0) * .06, x: -9999, y: -9999, half: 0, at: -1, hops: 0, off: true, born: true, dx: 0, dy: 0, tail: 0, lean: '' }); this.fresh = 2;
  }
  // 무장기가 쓰러뜨린 수를 그 장수 머리 위의 무장기 이름 뒤에 바로 붙인다. 이름이 이미 사라졌으면 다시 띄운다. 이름 하나에 여러 번 오면 더한다
  // why: 그 이름 위에 잠깐 붙는 작은 글
  tally(team, k, skill, n, why = null) {
    const mine = q => q.team === team && q.k === k && q.skill === skill; let b = this.bubbles.find(mine); if (!b) { this.speak(team, k, null, 2, skill); b = this.bubbles.find(mine); } if (!b?.tag) return;
    if (!b.cnt) b.tag.append(b.cnt = h('b.num')); b.cnt.textContent = `${b.sum = (b.sum || 0) + n}명`; b.t = Math.max(b.t, why ? 2.4 : 1.5); this.fresh = 2; if (why && !b.why) b.tag.before(b.why = h('small.wy', why)); if (!P.reduced()) b.cnt.animate({ scale: ['1.7', '1'] }, { duration: 180, easing: 'ease-out' });
  }
  // 곧게 날아간 무장기가 아무도 맞히지 못했다: 그 이름 위에 그렇게 적는다. 여러 발이면 마지막 것까지 보고 한 번
  missed(team, k, skill) { const mine = q => q.team === team && q.k === k && q.skill === skill; let b = this.bubbles.find(mine); if (!b) { this.speak(team, k, null, 2, skill); b = this.bubbles.find(mine); } if (!b?.tag || b.why) return; b.tag.before(b.why = h('small.wy', '빗나감')); b.t = Math.max(b.t, 1.8); this.fresh = 2; }
  // 명령에 답하거나 병사를 다잡는 말. 같은 편은 gap초에 한 번만
  bark(team, key, gap = 6, k = null) { const n = 'bk' + team; if (this.live !== 'fight' || this.t - (this.lastAt.get(n) ?? -99) < gap) return; const L = this.r.off[team], o = k != null ? L[k] : team ? L.find(q => !q.out) : this.lead(); if (!o || o.out) return; this.lastAt.set(n, this.t); this.speak(team, L.indexOf(o), P.officerLine(o.id, key), 0); }
  // 병사가 크게 줄었다고 알리는 말은 한 장수에 한 번뿐이다: 첫 부대가 몇 명 남지 않았을 때. 그다음에는 한 명도 남지 않아 장수가 혼자 싸우게 된 때에만 한 번 더 말한다
  thin(p, q) {
    const { team: t, k, o } = p, r = this.r; if (this.live !== 'fight' || r.over || o.out || o.flight >= 0) return; const L = q.filter(s => s.k === k && !s.ids), was = p.n0 ||= L.map(s => s.n0), i = L.findIndex((s, j) => was[j] > 4 && s.n <= Math.max(4, was[j] * .2)), st = !L.some(s => s.n > 0) ? 2 : i >= 0 ? 1 : 0; if (!(st > (p.few || 0))) return; p.few = st;
    const duo = r.off[t].filter(x => !x.absent).length > 1, who = josa(nameOf(o), '이/가'), of = duo ? nameOf(o) + '의' : t ? '적의' : '우리', kind = t ? 'good' : 'bad', opt = { key: 'few' + t + k + st, grp: 'few' + t + k, pri: t ? 3 : 4, ok: () => !o.out };
    if (st === 2) return this.say(`${of} 병사가 한 명도 남지 않음`, kind, { ...opt, sub: `이제 ${who} 혼자 싸움` }); this.bark(t, 'few', 8, k);
    const s = L[i], cav = s.mv === TYPE.CAV, d = s.cz - L.reduce((a, s) => a + s.cz, 0) / L.length; this.say(`${of} ${cav ? '말 탄' : d < -4.5 ? '위쪽' : d > 4.5 ? '아래쪽' : '가운데'} ${KIND(kindOf(s))} 부대가 몇 명 남지 않음`, kind, opt);
  }
  // 새로 뜬 말풍선과 알림, 안내판의 크기는 한 프레임 지나서 잰다. 그때는 브라우저가 배치를 이미 끝내 두어서 따로 일을 시키지 않는다
  measure() {
    this.seatT = 0; const R = this.rem = parseFloat(getComputedStyle(document.documentElement).fontSize), a = this.annNow; const q = this.bot.getBoundingClientRect(); this.botBox = [q.left - R, q.top - R, q.right + R, innerHeight, 3];
    for (const b of this.bubbles) { const box = b.el.firstChild; b.half = box.offsetWidth / 2; b.high = box.offsetHeight + R; }
    this.fxBox = this.plates.flatMap(p => [...p.fx.children].map(e => { const w = e.getBoundingClientRect(); return [w.left, w.right, w.bottom]; }));      // 위쪽 판 아래에 붙은 표시(비틀거림, 달아나는 중 …)의 [왼쪽, 오른쪽, 아래]
    if (a) { a._half = a.offsetWidth / 2; a._high = a.offsetHeight; if (a._dx == null || this.sink(a, innerWidth / 2 + a._dx) > a._dy + 1) this.seatAnn(a, innerWidth, R); }
  }
  // 이름표가 화면의 어디에 있는지
  head(t, k, o) { if (t && (o.hideT | 0) > (this.r?.tick ?? 0)) return null; const R = this.rem, g = globalThis.app?.view?.tags, q = g?.on && g.map?.get(o.id); return q && !q.off && q.y != null ? { x: q.x + (q.sx || 0), y: q.y - (o.flight >= 0 ? 5.6 : 4.15) * R, tag: 1 } : this.ctl.officerAt?.(t, k) || this.ctl.toScreen(o.x, 3.7, o.z); }
  // 알림 띠의 자리: 가운데가 먼저이고, 장수의 이름표를 덮게 되면 옆으로 비킨다. 뜬 뒤에 이름표가 들어오면 가까운 빈자리로 미끄러지고, 빈자리가 없을 때만 비치게 한다.
  // 위쪽 판 아래의 표시와 겹치면 그 아래로 내려선다. 떠 있는 동안에는 내려서기만 한다(표시가 생겼다 사라질 때마다 오르내리지 않게)
  tagsAt() { const r = this.r, R = this.rem, L = []; if (r) for (const t of [0, 1]) r.off[t].forEach((o, k) => { const p = o.out || o.absent ? null : this.head(t, k, o); if (p && p.front !== false) L.push([p.x - 4.4 * R, p.y - .3 * R, p.x + 4.4 * R, p.y + 3.6 * R]); }); return L; }
  sink(a, x) { const R = this.rem, half = a._half - 2.6 * R; return (this.fxBox || []).reduce((d, [l, r, b]) => (l < x + half && r > x - half ? Math.max(d, b - 9.25 * R) : d), 0); }
  overTags(L, a, x, y) { const R = this.rem, half = a._half - 2.6 * R, top = 9.6 * R + y; return L.reduce((n, w) => n + Math.max(0, Math.min(x + half, w[2]) - Math.max(x - half, w[0])) * Math.max(0, Math.min(top + a._high, w[3]) - Math.max(top, w[1])), 0); }
  seatAnn(a, W, R) {
    const L = this.tagsAt(), room = Math.max(0, W / 2 - a._half - .5 * R), was = a._dx || 0, had = a._dy || 0, at = d => { const y = Math.max(had, this.sink(a, W / 2 + d)); return { d, y, bad: this.overTags(L, a, W / 2 + d, y) }; }; let best = at(was);
    for (const s of [0, 10, -10, 18, -18, 26, -26, 34, -34, 44, -44].sort((p, q) => Math.abs(p * R - was) - Math.abs(q * R - was))) { if (!best.bad) break; const q = at(clamp(s * R, -room, room)); if (q.bad < best.bad - 1) best = q; }
    if (a._dx != null) a.style.transition = 'transform .16s ease-out'; if (best.d !== was || best.y !== had) a.style.transform = `translate(${Math.round(best.d)}px,${Math.round(best.y)}px)`; a._dx = best.d; a._dy = best.y; cls(this.ann, 'thin', best.bad > 60);
  }
  // 말풍선은 장수를 따라다니고, 어느 자리에 띄울지는 1초에 열 번쯤 다시 고른다. 꼬리는 늘 말하는 장수를 가리킨다
  moveBubbles(dt) {
    const r = this.r, W = innerWidth, H = innerHeight, L = this.bubbles, R = this.rem, soft = Math.min(1, dt * 16), a = this.annNow, head = (t, k, o) => this.head(t, k, o); let again = (this.seatT -= dt) <= 0 || a !== this.seatA;
    for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; q.t -= dt; if (q.t > 0 && r?.off[q.team]?.[q.k]) continue; q.el.classList.add('bye'); setTimeout(() => q.el.remove(), 260); L.splice(i, 1); again = true; }
    for (const q of L) { if (!q.half) continue; const p = head(q.team, q.k, r.off[q.team][q.k]), off = !p || p.front === false; if (off !== q.off) { q.off = off; q.el.style.opacity = off ? 0 : 1; q.born = again = true; } if (!off) { q.ox = p.x; q.top = p.y; } }
    const S = L.filter(q => q.half && !q.off); if (!S.length) return;
    if (again) { // 가리면 안 되는 곳: 왼쪽, 위, 오른쪽, 아래, 무게. 위 안내판, 소식, 빠르기, 아래 명령 줄, 작은 전장 그림, 군사기 카드
      const n = this.ctl.lab && document.querySelector('.lb-hud')?.getBoundingClientRect(); this.labBox = n ? [n.left, n.top, n.right, n.bottom, 5] : null;      // 실험장의 판은 접고 펼 수 있고 줄도 늘어나서 그때그때 잰다
      this.seatT = .1; this.seatA = a;      // 둘이 맞붙으면 이름표가 0.2초 만에 옆으로 비킨다. 늦게 따라가면 그동안 남의 이름을 덮는다
      const wall = [[W / 2 - 40 * R, 0, W / 2 + 40 * R, 8.9 * R, 5.5], [0, 0, 18 * R, 8 * R, 1], [W - 18 * R, 0, W, 4.4 * R, 2], [0, H - 9.4 * R, 22 * R, H, 2], [W - 8 * R, H - 9 * R, W, H, 2]]; if (this.botBox) wall.push(this.botBox); if (this.labBox) wall.push(this.labBox); if (a?._half) wall.push([W / 2 + (a._dx || 0) - a._half, 9.6 * R + (a._dy || 0), W / 2 + (a._dx || 0) + a._half, 9.6 * R + (a._dy || 0) + a._high, 4]); if (this.sl) wall.push([W / 2 - 32 * R, H - 15.8 * R, W / 2 + 32 * R, H, 3]); for (const [l, x, b] of this.fxBox || []) wall.push([l, b - 1.6 * R, x, b, 9]);      // 위쪽 판 아래의 작은 표시(성벽 앞, 느려짐 …)도 가리지 않는다. 작아서 무겁게 친다
      for (const f of [this.pair.far, this.pair.own]) if (f.on) wall.push([f.el._x - 3.4 * R, f.el._y - 3 * R, f.el._x + 3.4 * R, f.el._y + 3.4 * R, 9]);      // 화면 밖 장수의 얼굴
      for (const t of [0, 1]) for (const [k, q] of r.off[t].entries()) { const p = q.out || q.absent ? null : head(t, k, q); if (!p || p.front === false) continue; const y = p.y, z = y + (p.tag ? 3.1 : 2) * R; wall.push([p.x - 4 * R, y, p.x + 4 * R, z, t ? 6 : 10], [p.x - 3 * R, z, p.x + 3 * R, z + 7 * R, 1]); }
      P.seatBubbles(S, wall, W, H, R, this.labBox);
    }
    for (const q of S) {
      const [X, Y] = P.bubbleSpot(q, q.at, W, H, R, this.labBox), ex = X - q.ox, ey = Y - q.top; q.shy = !!this.labBox && X + q.half < this.labBox[0]; if (q.born) { q.born = false; q.dx = ex; q.dy = ey; } else { q.dx += (ex - q.dx) * soft; q.dy += (ey - q.dy) * soft; }
      const lim = q.half + .5 * R, x = Math.round(clamp(q.ox + q.dx, lim, W - lim)), y = Math.round(q.top + q.dy), room = q.half - 1.6 * R, tail = Math.round(clamp(q.ox - x, -room, room)); if (tail !== q.tail) q.el.style.setProperty('--s', (q.tail = tail) + 'px'); if (x !== q.x || y !== q.y) { q.x = x; q.y = y; q.el.style.transform = `translate3d(${x}px,${y}px,0)`; }
    }
  }
  // 둘 가운데 한 장수가 먼저 물러날 때 남기는 말
  lastWord(e) { const o = this.r?.off[e.team]?.[e.o || 0]; if (o && this.live === 'fight') this.once('lw' + o.id, () => this.speak(e.team, e.o || 0, P.officerLine(o.id, 'lose'), 3)); }
  clearBubbles() { for (const b of this.bubbles) b.el.remove(); this.bubbles.length = 0; }

  // 서로 노려보기만 할 때와 병사가 지쳤을 때 한 판에 한 번씩 하는 말
  chatter(r) {
    const t = this.t - this.tFight, S = this.said; if (!S.quiet && t > 7) { const gap = Math.min(99, ...r.squads[0].filter(q => !q.exit && q.n > 0).map(q => q.gap ?? 99)); if (gap < 9) S.quiet = 1; else if (t > 9) { S.quiet = 1; const e = r.off[1].find(q => !q.out); this.bark(1, e?.habit === 'hold' ? 'wait' : 'taunt', 3); } }
    if (!S.tired && t > 20) { const L = r.squads[0].filter(q => !q.exit && q.n > 0), st = L.reduce((a, q) => a + q.stamina, 0) / (L.length || 1); if (L.length && st < 20) { S.tired = 1; this.bark(0, 'tired', 3); } }
  }

  // ── 조작 안내: 처음 몇 판만 조용히(연습 전투에서는 두 판 더). 키를 알려 줄 뿐 무엇을 하라고 권하지는 않는다. 한 번에 하나씩, 앞의 것이 걷힌 다음에 ──
  // 무장기는 판이 시작되고 한참 뒤에야 찬다(SLOT.first). 그동안 장수를 움직이는 법과 병사에게 명령하는 법을 알려 주고, 다 차면 무장기를 쓰는 법을, 쓰고 나면 한 판에 한 번이라는 것과 기력이 다시 차지 않는다는 것을 알려 준다
  hints(o) {
    const H = this.seen(); if (!H || this.live !== 'fight') return; const t = this.t - this.tFight, K = this.K, S = this.said, C = this.ctl, sp = () => h('span.sp'), key = (...a) => a.filter(k => K[k]).map(k => keycap(K[k]));
    if (C.watched) { if (t > 1.2 && !S.hv && !(H.watch >= 3)) { S.hv = 1; H.watch = (H.watch || 0) + 1; this.save(); this.only(6); } return; }
    // 안내 k를 sec초 동안 보인다. 한 판에 한 번, 모두 n판까지. kids()가 null이면 이번 판에는 할 말이 없는 것이다
    const say = (k, n, sec, kids) => { if (S['h.' + k] || (H[k] || 0) >= n + (C.practice ? 2 : 0)) return false; S['h.' + k] = 1; const L = kids(); if (!L) return false; H[k] = (H[k] || 0) + 1; this.save(); this.hint(L, k, sec); return true; };
    cls(this.cmds.advance, 'call', this.hintK === 'order'); cls(this.force, 'call', this.hintK === 'mp'); const ask = ['hand', 'pick'].includes(this.hintK); this.pair.call(k => ask && !!C.waits?.(k)); if (this.aimV != null) return;      // 전진 단추, 기력 막대, 기다리는 장수의 카드는 저를 말하는 안내가 떠 있는 동안 빛난다
    // 그 자리에서 해야 뜻이 있는 것은 떠 있던 안내를 밀어낸다: 적의 무장기가 날아올 때, 붙어야 쓰는 무장기를 쓰러 갈 때, 하나를 쓰자 나머지가 함께 어두워진 때
    if (this.t - (this.shotT ?? -9) < 1.2 && say('dodge', 3, 6, () => ['날아오는 무장기는 옆으로 비켜서면 빗나감'])) return;
    if (o.cmd?.t === 'skill' && say('near', 2, 5, () => ['바짝 붙으면 저절로 나감', sp(), '다른 명령을 내리면 그만둠'])) return;
    if (o.cmd?.t === 'skill' && P.wayOf(this.r, o)?.wall && say('wall', 2, 6, () => ['사이에 병사가 서 있으면 쓸 수 없음', sp(), '베어 내고 붙으면 저절로 나감'])) return;
    const free = this.nolimit();
    if (this.tellT && this.t > this.tellT) { this.tellT = 0; S.cast = 1; if (!free && say('trio', 2, 7, () => ['무장기는 저마다 한 판에 한 번', ...(P.TRIO.some(i => P.openOf(this.r, o, i)) ? [sp(), `나머지는 ${SLOT.cool[0]}초 뒤에 다시 참`] : [])])) return; }
    const two = this.r.off[0].filter(q => !q.out).length > 1, W = two ? this.unsent(H, o) : null; if (this.hintK === 'pick') { if (!W) this.hint(null); else if (W.k !== this.waitK) this.hint(W.kids, 'pick', 99); this.waitK = W?.k; }
    if (this.hintT && !(this.hintK === 'pick' && this.t > S.wait) && !(this.hintK === 'idle' && this.trio?.st === 'ready' && !S.cast && !S['h.skill'])) return;      // 무장기를 쓰는 법은 할 일 없이 서 있다는 말보다 먼저다
    // 장수를 고르고 움직이는 법이 먼저다. 두 장수 모두 시킬 때까지 서 있기 때문이다. 병사는 명령하지 않아도 스스로 싸운다
    if (t > .8 && C.press && say('hand', 3, 9, () => [...(two && K.first && K.second ? [...key('first', 'second'), '번갈아 골라 두 장수 모두 보내기', sp()] : []), h('b', '오른쪽 클릭'), '이동', sp(), ...key('attack'), '공격', sp(), ...key('dash'), '돌진', sp(), ...key('auto'), '알아서 싸우기'])) return;
    if (W && !S.wait && S['h.hand']) { S.wait = this.t + 8; H.pick = (H.pick || 0) + 1; this.save(); this.waitK = W.k; return void this.hint(W.kids, 'pick', 99); }
    if (t > 1.2 && !this.byKey && !this.alone && say('order', 3, 7, () => { const b = this.b, keep = b.kind === 'siege' && b.attacker === 1 && b.zones?.[b.front]?.terrain === 'gate' && !b.gateBroken; return [keep ? '병사들은 성문 앞을 지키는 중' : '병사에게 명령하기', sp(), ...key('advance'), '전진', sp(), ...key('charge'), '돌격', sp(), ...key('hold'), '버티기']; })) return;
    if (this.trio?.st === 'ready' && !S.cast && say('skill', 3, 8, () => [...P.TRIO.filter(i => P.openOf(this.r, o, i)).flatMap(i => key(KEYQ[i])), '무장기', sp(), '누르고 있으면 닿는 곳이 보이고, 떼면 나감'])) return;
    if (S.cast && !free && say('mp', 2, 7, () => ['기력은 전투가 끝날 때까지 다시 차지 않음', sp(), '눈금 한 칸이 무장기 한 번쯤'])) return;
    if (t > 34 && say('slow', 3, 6, () => [...key('slow'), '누르고 있으면 싸움이 느려짐'])) return;
    if (W && S.wait && this.hintK !== 'pick') { this.waitK = W.k; this.hint(W.kids, 'pick', 99); }      // 다른 할 말이 없는 동안에는 그가 명령을 받을 때까지 떠 있는다
  }
  // 두 장수가 나섰는데 아직 아무 명령도 받지 못하고 서 있는 장수가 있나: { k 누가 남았나, kids 안내 }. 병사들은 스스로 나아가도 장수는 시켜야 움직인다는 것을 모를 수 있다
  // 두 장수를 모두 한 번씩 보내 본 다음부터는 말하지 않는다
  unsent(H, o) {
    const C = this.ctl, L = this.r.off[0], K = this.K; if (!C.waits || H.pick >= 9) return null; const N = L.filter((q, k) => C.waits(k)); if (!N.length) { H.pick = 9; this.save(); return null; } if (!this.said.wait && (H.pick || 0) >= 3 + (C.practice ? 2 : 0)) return null;
    if (N.length > 1) return { k: 'both', kids: K.first && K.second ? [keycap(K.first), keycap(K.second), '번갈아 골라 두 장수 모두 보내기'] : ['두 장수 모두 보내기'] }; const q = N[0], n = `${josa(nameOf(q), '은/는')} 명령을 기다리는 중`, key = this.pick(L.indexOf(q));
    return q === o ? { k: q.id + '!', kids: [n, h('span.sp'), h('b', '오른쪽 클릭'), '이동', ...(K.attack ? [h('span.sp'), keycap(K.attack), '공격'] : [])] } : { k: q.id, kids: [...(key ? [keycap(key)] : []), n] };
  }
  // 다른 장수를 스스로 골랐으면 앞의 장수를 두고 하던 말은 걷는다. 누구에게나 맞는 안내는 읽을 때까지 둔다
  switched() { if (['idle', 'near', 'wall', 'back'].includes(this.hintK)) this.hint(null); }
  hint(kids, key, sec) { if (!kids) { if (!key || key === this.hintK) { cls(this.hintEl, 'on', false); this.hintT = 0; this.hintK = null; } return; } if (this.aimV != null || this.ctl.watched && key !== 'watch') return; this.hintEl.replaceChildren(...kids); cls(this.hintEl, 'on', true); this.hintK = key; this.hintT = this.t + sec; }
  // 실험장에서 지켜보기만 할 때는 손으로 할 수 있는 일을 알려 주지 않는다. 이 한 줄만 보인다
  only(sec) { this.hint(['지켜보는 중', h('span.sp'), '두 편 모두 스스로 싸움'], 'watch', sec); }

  // ── 사건 ──
  event(e) { ON[e.t]?.call(this, e); }

  // ── 멈춤 메뉴 ──
  openPause() {
    if (this.pz) return; const K = this.ctx?.seat?.()?.keys || {}, go = () => { if (this.ctl.paused) this.ctl.togglePause(); }, at = this.pzAt || 0, other = async (n, i, p = {}) => { this.pzAt = i; this.sub = true; this.closePause(true); try { await this.ctx.open(n, p); } catch (e) { console.warn(e); } this.sub = false; if (this.r) { this.keys(); this.skills(); } };
    this.pz = pauseMenu(this.el, [{ text: '이어하기', sub: keyName(K.pause || 'Escape'), fn: go }, { text: '설정', sub: '소리, 화면, 키', icon: 'ui-settings', alt: 'eye', fn: () => other('settings', 1) }, { text: '도움말', sub: '싸우는 법과 상성', icon: 'ui-help', alt: 'attack', fn: () => other('help', 2, { page: 'fight' }) }, this.ctl.lab ? { text: '처음부터 다시', sub: '같은 구성으로', alt: 'attack', fn: () => { this.closePause(true); this.ctl.lab.again(); } } : this.live === 'fight' ? { text: '전군 철수', sub: '이 전투는 짐', icon: 'ui-troops', alt: 'retreat', red: true, fn: () => this.ctl.order('withdraw') } : null, this.ctl.lab ? { text: '실험장으로', sub: '구성을 고치러 돌아가기', icon: 'ui-exit', alt: 'pennon', fn: () => { this.closePause(true); this.ctl.lab.back(); } } : { text: '처음 화면으로', sub: this.ctl.practice ? '연습 전투 그만두기' : '판 사이마다 저장됨', icon: 'ui-exit', alt: 'pennon', fn: () => this.leave() }], go, at); this.pzAt = 0;
  }
  closePause(quiet) { this.pz?.close(quiet); this.pz = null; }
  async leave() { const pr = this.ctl.practice, y = await ask({ title: '처음 화면으로 나가기', text: pr ? '이 연습 전투는 여기서 끝남.' : '이번 판은 처음부터 다시 싸우게 됨. 앞의 판까지는 저장됨.', yes: '나가기', no: '계속 싸우기', danger: true }); if (!y) return; this.closePause(true); if (this.ctl.quit) this.ctl.quit(); else this.done?.({ do: 'title' }); }
  key(e) {
    // 물음창이 떴을 때, 누르고 있던 느린 시간 키가 단추를 눌러 버리지 않게 막는다
    if (e.repeat && (e.code === 'Space' || e.code === 'Enter') && document.querySelector('.veil')) { e.preventDefault(); return; }
    // 사람이 내린 명령인지 알아 둔다(명령하지 않은 병사는 스스로 움직인다)
    if (!e.repeat && this.live === 'fight' && !this.ctl.paused && this.K && (ORDERS.some(c => this.K[c] === e.code) || this.K.scatter === e.code || (this.sl && SLOW_KEYS.includes(e.code)))) { this.byKey = true; this.askAt = this.t; }
    // 멈춤(S)은 눈에 보이는 일이 적어서 단추가 눌리는 것으로 답한다
    if (!this.pz && !e.repeat && e.code === this.K?.stop && this.live === 'fight' && !this.ctl.paused && !e.ctrlKey && !e.altKey && !e.metaKey && !document.querySelector('.veil, input:focus')) this.echo(this.stopEl, 'step', 'ui-press');
    if (!this.pz || document.querySelector('.veil')) return; if (this.pz.key(e)) { e.preventDefault(); e.stopPropagation(); return; }
    if (e.code === 'Escape' && (this.K?.pause || 'Escape') !== 'Escape') { e.preventDefault(); e.stopPropagation(); if (!e.repeat && this.ctl.paused) this.ctl.togglePause(); }
  }
  close() { if (this.closed) return; this.closed = true; removeEventListener('keydown', this.onKey, true); removeEventListener('resize', this.onSize); clearTimeout(this.sizeT); this.vs?.close(); hideTip(); this.el.getAnimations?.({ subtree: true }).forEach(a => a.cancel()); this.el.remove(); this.plates = []; this.bubbles = []; this.r = null; }
}
// 빈 부대의 병사가 다른 부대에 들어가 싸우고 있는지(round.js의 join). 아니면 모두 쓰러진 것이다
const merged = (r, s) => { for (let i = 0; i < r.n; i++) if (r.home[i] === s.idx && r.sq[i] !== s.idx && r.hp[i] > 0 && r.st[i] !== ST.GONE) return true; return false; };
// 판이 왜 끝났는지 [큰 글, 덧붙일 말]
function verdict(o, r) {
  const w = o.winner, how = o.how, [mine, foe] = r.off.map(L => L.filter(q => !q.absent)), n = r.squads.map(L => L.reduce((a, s) => a + s.n, 0)), lost = L => L.find(q => q.why === 'fall' || q.hp <= 0);
  if (how === 'withdraw') { const q = lost(w ? mine : foe); return [w === 0 ? '적이 모두 물러남' : '전군이 물러남', q ? `${josa(nameOf(q), '은/는')} 달아나다 쓰러짐` : null]; }
  if (how === 'time') {
    if (o.held) return w === 1 ? ['시간이 다 됨. 성문을 부수지 못함'] : ['시간이 다 됨. 성문을 지켜 냄'];
    const men = n[0] + n[1] ? `남은 병사는 우리 ${n[0]}명, 적 ${n[1]}명` : '양쪽 병사가 모두 쓰러짐'; if (w < 0) return ['시간이 다 됨. 힘이 비슷해서 비김', men]; return ['시간이 다 됨. ' + men, n[w] <= n[1 - w] ? `병사와 장수 체력을 함께 보면 ${w ? '적이' : '우리가'} 앞섬` : null];
  }
  if (!(w < 0) && !(w ? mine : foe).length) return [w ? '우리 병사가 모두 쓰러짐' : '적 병사를 모두 쓰러뜨림', `남은 병사는 ${w ? '적' : '우리'} ${n[w]}명`];
  if (w < 0) return lost(mine) && lost(foe) ? [mine.length > 1 ? '양쪽 장수가 모두 쓰러짐' : '두 장수가 함께 쓰러짐'] : ['두 장수가 모두 전장을 떠남'];
  const L = w ? mine : foe; if (L.length > 1) return [w ? '우리 두 장수가 모두 밀려남' : '적의 두 장수를 모두 물리침']; const q = lost(L) || L[0], nm = nameOf(q); if (how === 'fall') return [q.flight < 0 || q.flight == null ? `${josa(nm, '이/가')} 쓰러짐` : w ? `${josa(nm, '이/가')} 달아나다 쓰러짐` : `달아나던 ${josa(nm, '을/를')} 잡음`];
  return [`${josa(nm, '이/가')} 진영 끝으로 ${w ? '빠져나옴' : '달아남'}`, w && (o.left?.[0] ?? n[0]) > 0 ? '남은 병사와 체력을 지킴' : null];
}
// 판이 끝난 뒤 [전선이 어떻게 되는지, 이긴 장수가 할 말의 열쇠]. 공성에서는 성문과 관청이 따로 있다.
function moved(b, w, held) {
  if (w < 0) return ['전선은 그대로', null]; const f = b.front ?? 2, at = b.zones?.[f]?.terrain, took = b.kind === 'siege' && w === (b.attacker ?? 0), door = doorFight(b); void held;
  if (door && took && at === 'gate' && !b.gateBroken) return [w ? '성문이 부서지고 적이 관문 안으로 들어옴' : '성문을 부수고 관문 안으로 들어감', 'win'];      // 거리와 관청을 두고 하는 말은 관문에 맞지 않는다
  if (took && at === 'gate' && !b.gateBroken) return [w ? '성문이 부서지고 적이 성안으로 들어옴' : '성문을 부수고 성안으로 들어감', 'gate'];
  if (door && took && (w ? f <= 0 : f >= 4)) return [w ? '관문을 빼앗김' : '관문을 빼앗음', 'win'];
  if (b.hunt != null && (w ? f <= 0 : f >= 4)) return [w ? '끝까지 밀려남' : '적을 끝까지 몰아냄', 'win'];      // 길 위에서 쫓고 쫓기는 싸움에는 본진이 없다
  if (w ? f <= 0 : f >= 4) return at === 'hall' ? [w ? '관청을 빼앗김' : '관청을 빼앗음', took ? 'taken' : 'win'] : [w ? '본진을 빼앗김' : '적 본진을 빼앗음', 'win'];
  return [w ? '전선이 한 구역 밀려남' : '전선이 한 구역 나아감', 'win'];
}
// 군사기(출진 전에 고른 책략)가 듣는 순간. 불과 화살은 크게, 나머지는 왼쪽 위 소식으로만 알린다
const TRICK = {
  hwagong: ['이 적 뒷줄을 덮침', '이 우리 뒷줄을 덮침'], yeonno: ['가 적에게 화살비를 쏟음', '가 우리에게 화살비를 쏟음'],
  gyeokmun: ['격문 덕분에 우리 병사의 사기가 덜 떨어짐', '적이 격문을 써서 적 병사의 사기가 덜 떨어짐'],
  heobo: ['허보 덕분에 적이 누구를 낼지 보고 고름', '적이 허보를 써서 우리를 보고 고름'], bangye: ['적이 군사기를 쓰지 않아 반계는 쓸 곳이 없었음', '적이 반계를 준비했지만 막을 것이 없었음'],
};
// 적장의 버릇이 나온 순간. line은 대신 쓸 대사, text는 무슨 일인지 알리는 말
const MOMENT = {
  trick: {}, poked: { big: true, kind: 'good', text: n => `${josa(n, '이/가')} 참지 못하고 나섬`, sub: '버티던 자리를 벗어남' },
  hunt: { kind: 'bad', text: n => `${josa(n, '이/가')} 우리 장수를 노리고 옴` }, again: { kind: 'bad', text: () => '세 번 잇달아 같은 명령으로 시작해서 적이 대비함' },
};
// 적의 무장기로 몸이 말을 듣지 않게 된 까닭. 지금 움직이는 장수면 크게 알린다(모르면 조작이 고장 난 것으로 보인다). 다른 장수와 적장이면 쪽지로. [큰 글, 작은 글(초), 쪽지(이름, 초)]
const CAUGHT = {
  walk: ['홀림', n => `${n}초 동안 싸우지 못하고 이끌려 감`, (o, n) => `${josa(o, '이/가')} ${n}초 동안 홀림`], root: ['발이 묶임', n => `${n}초 동안 걷지도 달리지도 못함`, (o, n) => `${o}의 발이 ${n}초 동안 묶임`],
  leash: ['쇠사슬에 묶임', n => `${n}초 동안 멀리 벗어나지 못함`, (o, n) => `${josa(o, '이/가')} ${n}초 동안 쇠사슬에 묶임`], pin: ['돌진할 수 없음', n => `${n}초 동안 느려지고 돌진이 막힘`, (o, n) => `${josa(o, '이/가')} ${n}초 동안 돌진하지 못함`],
};
function caught(e) {
  const t = 1 - e.team, o = this.r?.off[t]?.[e.foe ?? 0]; if (!o || e.off || this.live !== 'fight') return; const n = Math.max(1, Math.round(((e.t1 ?? 0) - this.r.tick) / 30)), [big, sub, note] = CAUGHT[e.t];
  if (!t && o.id === this.leadId) this.say(big, 'bad', { key: e.t, gap: 2, pri: 7, snd: 'warn', sub: sub(n), life: Math.max(1.4, n), ok: () => !o.out && o.id === this.leadId }); else this.note(note(nameOf(o), n), t ? 'good' : 'bad', () => !o.out);
}
const ON = {
  tactic(e) {
    const T = TACTICS[e.id], L = TRICK[e.id]; if (!T || !L) return; const foe = e.team === 1 ? 1 : 0, kind = foe ? 'bad' : 'good', big = e.id === 'hwagong' || e.id === 'yeonno', name = (foe ? '적의 ' : '') + T.name; if (!foe && big && !this.tac.hidden) { if (e.id === 'hwagong') this.fired = true; feel.hit(this.tac, 'got', { sound: false }); this.tactic(); }
    if (!big) { if (e.id !== 'bangye' || !this.b.turned?.[foe]) this.note(L[foe], e.id === 'bangye' ? '' : kind); return; }
    if (e.first === false) this.note(name + L[foe], kind); else this.say(L[foe], kind, { key: 'tac' + foe, pri: 7, big: name, glue: true, sub: e.back ? (foe ? '적이 반계로 우리 군사기를 되돌림' : '반계로 적의 군사기를 되돌림') : null });
  },
  enter(e) { this.enter(e.round || this.b.round); }, begin() { this.begin(); }, over(e) { if (this.r) this.finishRound(this.r.over || e); }, finish(e) { this.finish(e); },
  // 지켜보기만 하는 싸움에서 명령을 골랐다. 이미 그렇게 적혀 있으면 되풀이하지 않는다
  watching() { if (this.live !== 'fight' || this.hintK === 'watch' && this.hintT - this.t > 2.5) return; sfx('ui-deny'); this.only(4); },
  // 느린 시간 키를 누르지 않고 3~7을 눌렀다: 무엇을 함께 눌러야 하는지 알려 준다
  needslow(e) { const K = this.K, d = SLOW_KEYS[e.n]; if (this.live !== 'fight' || !K?.slow || !d) return; sfx('ui-deny'); this.hint([keycap(K.slow), '누른 채', keycap(d), `${jo(+keyName(d), '을/를')} 누르면 ${EXTRA_DO[EXTRA[e.n]]}`], 'need', 4); },
  // 돌진할 숨이 아직 차지 않았다. 발밑의 고리는 그림 쪽에서 깜박인다
  noorder(e) { if (this.live === 'fight') feel.deny(this.cmds[e.cmd] || (this.sl ? this.ex[e.cmd] : this.cmds.advance), e.quit ? '모두 물러나는 중' : e.flee ? '전진을 고르면 돌아서서 싸움' : '지금은 고를 수 없음'); },
  nodash(e) { if (this.live !== 'fight') return; const t = `${Math.max(1, Math.ceil(e.sec || 0))}초 뒤에 다시 돌진할 수 있음`; if (!this.dashEl.hidden) return void feel.deny(this.dashEl, t); if (this.t - (this.lastAt.get('nodash') ?? -99) < 4) return; this.lastAt.set('nodash', this.t); this.note(t); },
  // 명령을 내리기 전에 장수를 움직이기 시작하면 병사들도 전진한다. 한 번만 말해 준다
  along() { const H = this.seen(); if (!H || H.along) return; H.along = 1; this.save(); this.hint(['장수가 앞장서면 병사들도 함께 나아감'], 'along', 7); },
  // 버티라고 한 지 25초가 지났다(전투마다 한 번, 처음 세 전투에서만). 버티기는 다음 명령까지 이어지므로 잊지 않게 알려 준다
  still() { const H = this.seen(); if (!H || H.still >= 3 || this.live !== 'fight' || this.alone || !this.K?.advance) return; H.still = (H.still || 0) + 1; this.save(); this.hint(['병사들은 계속 버티는 중', h('span.sp'), keycap(this.K.advance), '전진'], 'still', 6); },
  // 고른 장수가 할 일 없이 오래 서 있다(전투마다 한 번, 처음 세 전투에서만)
  idle() { const H = this.seen(); if (this.live !== 'fight' || !this.K?.auto || this.hintT || !H || H.idle >= 3) return; H.idle = (H.idle || 0) + 1; this.save(); this.hint([`${josa(nameOf(this.lead()), '은/는')} 명령을 기다리는 중`, h('span.sp'), h('b', '오른쪽 클릭'), '이동', h('span.sp'), keycap(this.K.auto), '알아서 싸우기'], 'idle', 7); },
  // 장수를 골랐다. 다른 장수로 바뀐 것은 update가 바로 다음 그림에서 옮긴다(swap). 같은 장수를 다시 골랐어도 그의 카드와 화살표가 한 번 튄다
  choose(e) { if (!this.r) return; if (!e.now) this.pair.mark(e.k, true); if (e.back) this.hint(null, 'back'); },
  // 알아서 싸우기를 켜고 껐다(auto). 알아서 싸우던 장수에게 일을 시켜서 저절로 꺼졌다(take)
  take() { this.selves(); this.note(`${nameOf(this.lead())}의 알아서 싸우기 꺼짐`); },
  auto(e) { this.selves(); this.echo(this.autoEl, 'toggle'); this.note(e.on ? `${josa(nameOf(this.lead()), '이/가')} 알아서 싸움` : `${josa(nameOf(this.lead()), '이/가')} 멈춰 서서 명령을 기다림`); if (this.hintK === 'idle') this.hint(null); },
  lock(e) { this.lockAt = this.t; if (this.live !== 'fight') return; this.echo(this.map.follow, 'toggle'); const k = keyName(this.K?.lock); this.note(e.on ? '카메라가 장수를 따라감' : `카메라를 놓음${k ? `. ${josa(k, '을/를')} 누르면 다시 따라감` : ''}`); },
  gate() { this.queue.length = 0; this.annGap = 0; this.say(this.fac[1] === null ? '성문이 열림' : '성문이 부서짐', this.b.attacker === 1 ? 'bad' : 'good', { key: 'gatedown', gap: 0, pri: 9 }); },
  // 적과 우리의 큰 무장기가 예고될 때, 그 예고가 끊길 때, 달아날 길이 막혔을 때
  warn(e) { this.tell.warn(e); }, warnoff(e) { this.tell.off(e); }, shut(e) { if (!e.team) this.tell.shut(e); }, quiet(e) { this.tell.quiet(e); }, through(e) { this.tell.through(e); },
  order(e) {
    if (e.team === 0) { if (this.tell.order(e) || e.cmd === 'withdraw') return; if (this.alone && e.cmd !== 'retreat' && !this.ran) return void (this.t - (this.lastAt.get('noone') ?? -99) > 1.2 && (this.lastAt.set('noone', this.t), feel.deny(this.cmds[e.cmd] || (this.sl ? this.ex[e.cmd] : this.cmds.advance), '명령을 들을 병사가 없음'))); if (ORDERS.includes(e.cmd)) { this.cmd = e.cmd; this.mod = null; } else this.mod = e.cmd; const own = this.t - (this.askAt ?? -9) < .6; if (own) { this.hint(null, 'order'); this.hint(null, 'still'); } this.pendT = this.t + 1.6; this.marks(); if (own && this.t - (this.byHand ?? -9) > .3) feel.hit(this.cmds[e.cmd] || (this.sl ? this.ex[e.cmd] : null), 'pick', { sound: false }); this.bark(0, e.cmd, 5); }      // 적의 명령은 hud-foe.js가 병사들이 따르는 것을 보고 알린다
  },
  hunt(e) { if (e.dx === undefined) return; const k = e.team + '/' + (e.o || 0); if (!e.i) this.air[k] = { n: e.n || 1, hit: false }; if (e.team === 1 && !e.i) this.shotT = this.t; },
  huntend(e) { const q = this.air[e.team + '/' + (e.o || 0)]; if (!q || this.live !== 'fight') return; if (e.foe != null) q.hit = true; else if (e.i >= q.n - 1 && !q.hit) this.missed(e.team, e.o || 0, e.skill); },
  mind(e) { this.foes.mind(e); }, duel(e) { this.foes.blow(e); }, strike(e) { this.foes.blow(e); },
  charge(e) { this.tell.shock(e); if (e.cav && this.r?.men(1 - e.team) > 0 && this.t - (this.lastAt.get('cv' + e.team) ?? -99) > 9) { this.lastAt.set('cv' + e.team, this.t); this.note(e.team ? '적의 말 탄 병사가 우리 줄을 들이받음' : '우리 말 탄 병사가 적의 줄을 들이받음', e.team ? 'bad' : 'good'); } },
  // 무장기는 바로 나간다. 그 자리가 번쩍이고, 쓴 장수의 이름표 위에 무장기 이름이 작게 뜬다. 외치는 말은 R일 때와 한동안 아무도 외치지 않았을 때만 붙인다(넷이 번갈아 쓰면 말풍선이 끊이지 않는다). 화면을 덮는 것은 없다
  cast(e) {
    this.lastCast = e; this.foes.cast(e); if (e.team === 0) { this.usedAt = this.t; this.aimOff = 0; } this.vs?.leave(); const k = e.o || 0, o = this.r?.off[e.team]?.[k], s = SKILLS[e.skill]; if (!o || !s) return; const i = (o.skills || []).indexOf(e.skill), x = e.team === 0 && o.id === this.leadId && this.at(i); if (this.tell.heard(e)) return; if (x) feel.hit(x.e, 'confirm', { sound: false }); if (x && i < 3) this.tellT = this.t + .35;
    const loud = i === 3 || this.t - (this.shoutAt ?? -99) > 5; if (loud) this.shoutAt = this.t; this.speak(e.team, k, loud ? P.shout(o.id, e.skill) : null, i === 3 ? 4 : 3, e.skill); if (i === 3) this.note(`${nameOf(o)}의 ${s.name}`, e.team ? 'bad' : 'good');
  },
  skillend(e) {
    const s = SKILLS[e.skill]; if (!s) return; const team = e.team ?? this.lastCast?.team ?? 0, k = e.o ?? this.lastCast?.o ?? 0, big = (this.r?.off[team]?.[k]?.skills || []).indexOf(e.skill) === 3; if (s.role === 'aid') { if (s.shape.revive && e.n > 0) this.say('다시 일어남', team ? 'bad' : 'good', { key: 'se' + this.t, pri: 6, pre: team ? '적' : '우리 병사', big: e.n + '명' }); return; }
    if (!(e.n > 0)) return; const why = this.foes.kept(team, k, e.skill, e.n), wide = big && e.n >= 12; this.tally(team, k, e.skill, e.n, wide ? null : why); if (wide) this.say(team ? '쓰러짐' : '쓰러뜨림', team ? 'bad' : 'good', { key: 'se' + this.t, pri: 6, pre: team ? '우리 병사' : '적', big: e.n + '명', sub: why });
  },
  // 봉인: 걸린 장수가 지금 움직이는 장수면 크게, 아니면 쪽지로
  seal(e) { const t = 1 - e.team, o = this.r?.off[t]?.[e.foe ?? 0]; if (!o || this.live !== 'fight') return; const n = Math.max(1, Math.round(((e.t1 ?? o.sealT ?? 0) - this.r.tick) / 30)); if (!t && o.id === this.leadId) this.say('무장기 봉인됨', 'bad', { key: 'seal', gap: 2, pri: 7, snd: 'warn', sub: `${n}초 동안 무장기를 쓸 수 없음`, life: Math.max(1.4, n), ok: () => !o.out && o.id === this.leadId }); else this.note(`${nameOf(o)}의 무장기 ${n}초 봉인`, t ? 'good' : 'bad', () => !o.out); },
  walk(e) { caught.call(this, e); }, root(e) { caught.call(this, e); }, leash(e) { caught.call(this, e); }, pin(e) { caught.call(this, e); },
  undying(e) { const o = this.r?.off[e.team]?.[e.o || 0]; if (o && this.live === 'fight') this.note(`${josa(nameOf(o), '이/가')} ${Math.max(1, Math.round(((e.t1 ?? o.undyT ?? 0) - this.r.tick) / 30))}초 동안 쓰러지지 않음`, e.team ? 'bad' : 'good'); },
  say(e) {
    const o = this.r?.off[e.team]?.[e.o || 0], H = MOMENT[e.key]; if (!o || (e.key === 'grudge' && P.memo.mad.has(o.id)) || (e.key === 'ahead' && !this.easy)) return;      // '너무 앞서 나왔구나'는 어떻게 하라는 말이라 쉬움에서만
    this.speak(e.team, e.o || 0, e.text || P.officerLine(o.id, H?.line || e.key), 2);
    if (H?.text && e.team === 1) { const t = H.text(nameOf(o)); if (H.big) this.say(t, H.kind, { key: 'mo' + e.key, gap: 20, pri: 4, sub: H.sub }); else this.note(t, H.kind); }
  },
  fall(e) { const o = this.r?.off[e.team]?.[e.o || 0]; if (!o) return; this.foes.fall(e); const n = nameOf(o), foe = e.team === 1, kind = foe ? 'good' : 'bad', t = !e.run ? `${josa(n, '이/가')} 쓰러짐` : foe ? `달아나던 ${josa(n, '을/를')} 잡음` : `${josa(n, '이/가')} 달아나다 쓰러짐`; this.note(t, kind); if (!foe && this.hintK === 'pick') this.hint(null); if (this.r.off[e.team].length > 1) this.say(t, kind, { pri: 8 }); this.lastWord(e); },
  // 달아나기로 한 장수는 진영 끝까지 달린다. 벗어나기 전에 쓰러지면 붙잡힐 수 있다
  flee(e) { const o = this.r?.off[e.team]?.[e.o || 0]; if (!o) return; const n = nameOf(o), foe = e.team === 1, all = e.why === 'withdraw', kind = foe ? 'good' : 'bad'; this.note(`${josa(n, '이/가')} 달아남`, kind); if (!o.out && !(all && this.said['quit' + e.team])) { if (all) this.said['quit' + e.team] = 1; this.say(all ? (foe ? '적이 모두 물러남' : '모두 물러남') : `${josa(n, '이/가')} 달아남`, kind, { key: 'flee' + o.id, gap: 3, pri: 8, sub: foe ? '진영 끝에 닿으면 놓침' : '진영 끝에 닿으면 빠져나감' }); } if (foe) this.lastWord(e); },
  rally(e) { const o = this.r?.off[e.team]?.[e.o || 0]; if (!o) return; delete this.said['lw' + o.id]; const t = `${josa(nameOf(o), '이/가')} 돌아서서 다시 싸움`; this.note(t, e.team ? 'bad' : 'good'); this.say(t, e.team ? 'bad' : 'good', { key: 'rally' + o.id, gap: 3, pri: 6 }); },
  escape(e) { const o = this.r?.off[e.team]?.[e.o || 0]; if (!o) return; const foe = e.team === 1, t = foe ? `${josa(nameOf(o), '을/를')} 놓침` : `${josa(nameOf(o), '이/가')} 무사히 빠져나옴`; this.note(t, foe ? '' : 'good'); if (this.r.off[e.team].length > 1) this.say(t, foe ? '' : 'good', { key: 'esc' + o.id, pri: 7, sub: foe ? '진영 끝으로 벗어남' : null }); },
  volley(e) { const k = 'sh' + e.team; if (!this.said || this.said[k]) return; const g = this.r.ground, S = e.squad >= 0 ? this.r.squads[e.team].find(q => q.i === e.squad) : null, wall = !S && g.def === e.team && Math.abs(e.x - g.ds * GEO.wall) < 1; this.said[k] = 1; this.bark(e.team, wall ? 'wall' : 'shoot', 4, S && !this.r.off[e.team][S.k]?.out ? S.k : null); },      // 쏘는 부대의 장수가 말한다. 성벽의 화살이면 성벽 위에 내리는 명령(연노도 squad가 -1이다)
  home(e) { if (this.r?.men(e.team) > 0) this.note(this.b.hunt != null ? (e.team ? '끝에 몰린 적이 더 굳세게 버팀' : '끝에 몰린 우리 병사들이 더 굳세게 버팀') : e.team ? '적의 본진이 가까워서 적이 더 굳세게 버팀' : '본진이 가까워서 우리 병사들이 더 굳세게 버팀', e.team ? 'bad' : 'good'); },
  surround(e) { this.say(e.team ? '적을 에워쌈' : '적에게 에워싸임', e.team ? 'good' : 'bad', { key: 'ring', gap: 14, pri: 3 }); },
};

export function open(host, ctx, params = {}) { return new Hud(host, ctx, params.battle, params.ctl, params.done, params); }
