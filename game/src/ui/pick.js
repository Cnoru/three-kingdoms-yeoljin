// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 판 사이: 다음에 나설 장수 고르기. 전장 위에 금테 두른 창 하나가 뜬다. 왼쪽에 우리 장수와 진, 가운데에 견주기와 까닭, 오른쪽에 적장.
//   open(host, ctx, { battle, last, ctl, lead, seats, done }) → { el, close(), pick }      done({ i, j, plan })   i는 첫째 장수, j는 둘째 장수(두 명씩 나설 때만). 번호는 전투에서 그 장수를 고르는 키이고 카드 위에 보인다. post: { 순번: 'front'|'rear' }에는 자리를 바꾼 장수만      철수하면 done({ withdraw: true })
//   lead: 지난 판이 끝날 때 고르고 있던 장수. 다른 장수를 넣을 때 그를 남겨 둔다   seats: 지난 판에 선 장수들(번호 차례). 또 나서면 제 번호를 그대로 쓴다
// 누가 좋은지, 어느 진이 좋은지, 이길 가망은 쉬움에서만 말한다. 그 밖에서는 싸우던 장수와 전투 전에 정한 차례대로 골라 두고, 병사와 체력만 견주어 보여 준다.
// 키: ← → 장수, ↑ ↓ 진, F 진 짜기, Enter 나서기, Esc 메뉴. 두 명씩 나설 때는 스페이스로 고르거나 뺀다.
import { h, button, win, head, face, flag, bar, keycap, keyName, tip, hideTip, ask, josa, seal, comma, phrase, feel } from './kit.js';
import { OFFICER, HABIT, TROOP, START_MARKS } from '../data/officers.js';
import { SKILLS, SLOT, costOf } from '../data/skills.js';
import { zoneOf, STYLES } from '../battle/plan.js';
import { kitName } from '../data/kits.js';
import { FACTIONS, TERRAIN } from '../data/world.js';
import { T as RULES } from '../world/const.js';
import { planTip } from '../world/stand.js';
import * as P from './hud-parts.js';
import { ZoneStrip, zoneTip, endsOf, doorFight } from './hud-zones.js';
import { pauseMenu } from './hud-menu.js';
import { dot } from './fightparts.js';
import { postTag, postIs } from './ranks.js';
import { menText } from './arts.js';
import { Row, thumb, kindsSay, planName, sameAs } from './plancards.js';
import { warm as warmNames } from './versus.js';
import { seatsOf } from '../game/hands.js';
import { ASSETS } from '../root.js';

const ONE = ['', '한', '두', '세', '네', '다섯'], GO = RULES.VIGOR_GO ?? .6, DAY = RULES.VIGOR_DAY ?? 1 / 150;
const nameOf = o => o?.name || OFFICER[o?.id]?.name || '장수', low = (v, a, b) => Math.max(a, Math.min(b, v)), lower = s => josa(s, '이/가'), full = c => c.full || c.troops || 1, life = c => low(c.hp / (c.off.hpMax || 200), 0, 1), pct = v => Math.max(1, Math.round(v * 100)) + '%', set = (e, c, on) => e.classList.toggle(c, !!on), mean = v => v.reduce((a, x) => a + x, 0) / v.length;
const shorts = L => L.map(x => TROOP[x].short).join(', '), match = t => `${shorts(TROOP[t].beats)}에게 강하고 ${shorts(TROOP[t].weak)}에게 약함${t === 'bow' ? '. 멀리서 무섭고 붙으면 약함' : ''}`;

// ── 무장기의 단계 ── 안 배운 것은 흐리게, 강화한 것은 금테로, 이번 전투에서 이미 쓴 R은 빗금으로, 남은 기력으로 쓸 수 없는 것은 잿빛으로
// 판과 판 사이에 고르는 것(b.choices)의 기력: 남은 것과 온 양
const tank = c => ({ ...c.off, mp: c.mp ?? c.off.mp, mpMax: c.mpMax || c.off.mpMax });
const spent = (o, i) => i === 3 && !!o.ult && P.stageOf(o, i) > 0, dry = (o, i) => P.stageOf(o, i) > 0 && !spent(o, i) && (o.mp ?? 999) < costOf(o.skills[i], i), word = (o, i) => (!P.stageOf(o, i) ? '안 배움' : spent(o, i) ? '이미 씀' : dry(o, i) ? '기력 부족' : P.stageOf(o, i) > 1 ? '강화' : '배움'), mood = (o, i) => (P.stageOf(o, i) ? '' : '.no') + (P.stageOf(o, i) > 1 ? '.up' : '') + (spent(o, i) ? '.used' : dry(o, i) ? '.dry' : '');
const artTip = (o, i) => { const s = P.skillOf(o, i) || SKILLS[o.skills[i]], n = P.stageOf(o, i); return `<b>${SLOT.key[i]} ${s.name}</b>${P.roleOf(o, i)} · ${word(o, i)}<br>${P.tellOf(o, i)}${!n ? '' : `<br>${spent(o, i) ? '앞 판에서 이미 써서 이 전투에서는 더 쓸 수 없음' : dry(o, i) ? `기력 ${costOf(o.skills[i], i)} 필요. 남은 기력이 모자라 이 전투에서는 더 쓸 수 없음` : `기력 ${costOf(o.skills[i], i)} · ${i === 3 ? '한 전투에 한 번' : P.trioSay()}`}`}`; };
const art = (o, i, w) => h('span.pk-a' + mood(o, i), { tip: () => artTip(o, i) }, P.pic('skill-' + o.skills[i], w, SKILLS[o.skills[i]]?.role)), arts = (o, w) => (o.skills || []).slice(0, 4).map((s, i) => art(o, i, w));
const about = (o, foe) => { const d = OFFICER[o.id] || {}, T = TROOP[o.troop]; return `<b>${nameOf(o)}</b>${d.zi ? ' ' + d.zi : ''} · 레벨 ${o.lv || d.lv || 1}<br>무력 ${o.str} · 통솔 ${o.lead} · 지력 ${o.int}<br>${T.name}: ${match(o.troop)}${foe ? `<br>병사들 ${postIs(o) === 'front' ? '앞' : '뒤'}에 섬` : ''}<br>무장기(${kitName(o.id)}): ${(o.skills || []).map((s, i) => `${SLOT.key[i]}\u00a0${SKILLS[s]?.name}\u2060(${word(o, i).replace(' ', '\u00a0')})`).join(', ')}`; };

// 적장과 '맡기기'가 쓰는 판단(battle/choose.js)을 쉬움의 추천과 가망에도 함께 쓴다. 못 불러오면 아래의 간단한 셈으로 고른다.
const AI = await import('../battle/choose.js').catch(e => { console.warn(e); return null; });
// 두 장수의 줄을 합친다. 둘에게 똑같은 일이면 이름을 두 번 적지 않고 한 줄로 묶는다
const both = rows => { const M = new Map(); for (const [k, t, own] of rows) { const old = M.get(own || t); if (!old) M.set(own || t, [k, t]); else if (own) old[1] = '둘 다 ' + own; } return [...M.values()]; };

class Pick {
  constructor(host, ctx, p) {
    Object.assign(this, { ctx, b: p.battle, last: p.last, ctl: p.ctl || {}, lead: p.lead, done: p.done, over: false, menu: null, busy: false, byKey: false }); const b = this.b, S = b.sides[0];
    this.easy = (this.ctl.practice ? null : ctx?.world?.advice?.()) ?? (b.difficulty ?? 1) === 0;
    this.per = b.per || 1; this.C = b.choices(0); this.zone = b.zones?.[b.front] || { terrain: 'plain' }; this.keep = b.kind === 'siege' && b.attacker === 1; this.Z = zoneOf(this.zone.terrain, this.keep); this.far = zoneOf(this.zone.terrain, b.kind === 'siege' && !this.keep); this.plan = S.plan || { style: 'base' }; this.fac = [0, 1].map(t => b.sides[t].faction); this.turns = b.order?.(); this.blind = b.order ? !this.turns : this.last?.winner === -1 && S.tactic !== 'heobo';
    this.post = {}; this.foe = this.known(); this.foePlan = (this.foe.length && b.planOf?.(1)) || null; this.wasPlan = this.foePlan ? null : b.shown?.[1] || null; this.can = this.C.filter(c => c.state !== 'out'); this.need = Math.min(this.per, this.can.length); this.best = this.easy ? this.suggest() : []; this.late = this.front(this.easy ? this.best : this.plain()).map(c => c.i); this.sel = seatsOf(this.late, (p.seats || []).map(id => this.C.find(c => c.off.id === id)?.i)); this.cur = this.sel[0] ?? this.C[0]?.i ?? 0;
    if (this.easy) this.advise();
    this.el = h('div.pk', { style: { '--mine': FACTIONS[this.fac[0]]?.color, '--foe': FACTIONS[this.fac[1]]?.color }, oncontextmenu: e => e.preventDefault() }, this.build()); P.whenStyled(this.el, 'hud.css', 'pick.css', 'planpage.css'); host.append(this.el);
    this.key = this.key.bind(this); addEventListener('keydown', this.key, true); P.css('planpage.css'); this.refresh(); this.go.focus({ preventScroll: true });
  }
  // 적이 이미 정한 장수(보여도 되는 때에만). 남은 장수가 나설 수만큼이면 누가 나올지 뻔하다
  known() { const b = this.b, p = this.blind ? null : b.seen ? b.seen(0) : b.chosen?.[1], L = b.choices(1), told = [p ?? []].flat().map(i => L.find(c => c.i === i)).filter(Boolean); this.rest = L.filter(c => c.state !== 'out'); this.told = told.length > 0; this.only = this.rest.length > 0 && this.rest.length <= this.per; this.first = !this.blind && !this.told && !this.only; return this.told ? told : this.only ? this.rest : []; }
  // 미리 골라 두는 장수(추천이 아니다): 싸우고 있던 장수, 아직 안 나선 장수, 쉬는 장수. 같으면 전투 전에 정한 차례대로. 체력 막대가 붉은(다시 출진하지 못할 만큼 지친) 장수는 나설 사람이 모자랄 때만
  plain() { const R = { stay: 0, fresh: 1, rested: 2 }, worn = c => +(life(c) < GO - 1e-9); return [...this.can].sort((a, b) => worn(a) - worn(b) || R[a.state] - R[b.state] || a.i - b.i).slice(0, this.need); }
  // late: 고른 차례. 쥐고 있던 장수를 맨 앞에 두어서, 다른 장수를 넣을 때 그가 말없이 빠지지 않게 한다. sel: 번호 차례(빈자리는 null)
  front(L) { const k = L.findIndex(c => c.off.id === this.lead); return k > 0 ? [L[k], ...L.filter((c, i) => i !== k)] : L; }

  // ── 누가 좋을까(쉬움) ──
  score(c, foe) { const o = c.off, T = TROOP[o.troop], z = this.zone; let s = c.troops / full(c) * 46 + life(c) * 26 + P.mpOf(tank(c)) * 12 + ((o.str + o.lead) / 2 - 80) * .4; for (const f of foe) { const n = foe.length; if (T.beats.includes(f.off.troop)) s += 18 / n; if (T.weak.includes(f.off.troop)) s -= 18 / n; } if (TERRAIN[z.terrain]?.good === o.troop) s += 8; if (c.state === 'stay') s += 9; return s; }
  // 이 장수(들)의 가망. 두 명씩 싸울 때는 마주 서는 적끼리, 적을 모를 때는 나올 수 있는 적 모두와 견준다. 진은 지금 화면에서 고른 것으로 본다
  chances(L) {
    const b = this.b, S = b.sides[0], was = S.plan, F = this.foe, E = F.length ? F : this.rest; if (!AI?.chance || !S.state || !L.length || !E.length) return null;
    try { S.plan = this.plan; return L.map((c, k) => (F.length > 1 && L.length > 1 ? [F[k]] : E).map(e => AI.chance(b, 0, c, e))); } catch (e) { console.warn(e); return null; } finally { S.plan = was; }
  }
  // 우리가 먼저 고르면 적은 우리를 보고 가장 까다로운 장수를 내보낸다. 그 장수(들)와 그때의 가망
  hardest(V) {
    const R = this.rest; let best = null; if (V.length < 2 || R.length < 2) { for (const [i, c] of R.entries()) { const p = V.reduce((a, v) => a + v[i], 0) / V.length; if (!best || p < best.p) best = { p, who: [c] }; } return best; }
    for (const [i, c] of R.entries()) for (const [j, e] of R.entries()) if (i !== j) { const p = (V[0][i] + V[1][j]) / 2; if (!best || p < best.p) best = { p, who: [c, e] }; } return best;
  }
  // 먼저 고를 때는 가장 까다로운 상대로, 서로 모를 때는 가장 힘든 상대도 절반쯤 헤아려 셈하고, 체력이 낮거나 병사가 적은 장수는 되도록 아낀다
  worth(L) {
    const V = this.chances(L), spare = c => (life(c) < .35 ? .1 : 0) + (c.troops < full(c) * .35 ? .06 : 0);
    if (V && this.first) return this.hardest(V).p * V.length + .1 * V.reduce((s, v) => s + mean(v), 0) - L.reduce((s, c) => s + spare(c), 0);
    return V && V.reduce((s, v, k) => s + (this.foe.length ? mean(v) : .55 * Math.min(...v) + .45 * mean(v)) - spare(L[k]), 0);
  }
  suggest() {
    const sets = this.need > 1 ? this.can.flatMap(a => this.can.filter(c => c !== a).map(c => [a, c])) : this.can.map(c => [c]); let best = null, top = -9; for (const L of sets) { const v = this.worth(L); if (v === null) break; if (v > top + 1e-6) { top = v; best = L; } } if (best) return best;
    return [...this.can].sort((a, b) => this.score(b, this.foe) - this.score(a, this.foe)).slice(0, this.need);
  }
  // 쉬움: 나설 장수들의 병종과 땅에 맞는 밑그림. 손수 짠 진이거나 이 전투에서 한 번이라도 직접 골랐으면 표시만 하고 바꾸지 않는다
  advise() { const W = this.who(); this.rec = W.length ? planTip({ who: W, land: this.zone.terrain, keep: this.keep }) : null; if (this.rec?.style && !this.plan.lanes && !P.memo.hand) this.plan = { style: this.rec.style }; }
  // 쉬움: 이길 가망을 세 마디로 { k, word, text, p, who }. 우리가 먼저 고를 때는 적이 내보낼 가장 까다로운 장수를 이름까지 대서 말한다
  odds(L) {
    const V = this.easy ? this.chances(L) : null; if (!V) return null; const m = this.foe.length || Math.min(this.per, this.rest.length), side = p => (m > L.length ? p * L.length / m : m && m < L.length ? 1 - (1 - p) * m / L.length : p), say = (q, hi, lo, good, even, bad, who = [], p = side(q)) => (p >= hi ? { k: 'good', word: '유리', text: good, p, who } : p <= lo ? { k: 'bad', word: '불리', text: bad, p, who } : { k: 'even', word: '팽팽', text: even, p, who });
    if (this.first) { const { p, who } = this.hardest(V), nm = who.map(c => (who.length > 1 ? '' : TROOP[c.off.troop].short + ' ') + nameOf(c.off)), all = nm.length > 1 ? `${josa(nm[0], '과/와')} ${lower(nm[1])} 함께` : lower(nm[0]); return say(p, .6, .4, '누가 나와도 이길 가망이 큼', `${all} 나와도 해 볼 만함`, `${all} 나오면 힘든 싸움`, who); }
    return say(V.reduce((s, v) => s + mean(v), 0) / V.length, .62, .38, '이길 가망이 커 보임', '해 볼 만한 싸움', '힘든 싸움이 될 듯함');
  }
  // 고른 장수의 줄. 상성처럼 유리와 불리를 헤아려 주는 말(judge)은 쉬움에서만 한다. 기력, 지침, 원한처럼 이미 벌어진 일(fact)은 어디서나 적되, 쉬움이 아니면 좋고 나쁨을 가리지 않는다. 둘이 나서면 누구의 일인지 이름을 붙인다
  hints(c, hard = []) {
    const o = c.off, T = TROOP[o.troop], z = this.zone, G = TERRAIN[z.terrain], out = [], judge = (k, t) => { if (this.easy) out.push([k, t]); }, who = this.need > 1 ? nameOf(o) + ': ' : '', fact = (k, t, all) => out.push([this.easy ? k : 'tip', (all ? '' : who) + t, all || !who ? null : t]);
    for (const f of this.foe.length ? this.foe : hard) { const q = f.off, F = TROOP[q.troop]; if (T.beats.includes(q.troop)) judge('good', `${josa(T.short, '은/는')} 적의 ${F.short}에게 강함`); else if (T.weak.includes(q.troop)) judge('bad', `${josa(T.short, '은/는')} 적의 ${F.short}에게 약함`); }
    if (G?.good === o.troop) judge('good', `${josa(G.name, '은/는')} ${lower(T.short)} 싸우기 좋음`); if (z.up === 0) fact('good', '우리가 높은 쪽', true); if (z.up === 1) fact('bad', '적이 높은 쪽', true);
    if (c.state === 'stay') fact('good', '이어 싸우는 기세로 사기가 덜 떨어짐'); const cheap = Math.min(99, ...(o.skills || []).map((s, i) => (P.stageOf(o, i) && !spent(o, i) ? costOf(s, i) : 99))); if (cheap === 99) fact('bad', '쓸 수 있는 무장기 없음'); else if (c.mp < cheap) fact('bad', '기력이 모자라 무장기를 쓰지 못함'); if (c.tired > 1) fact('bad', '여러 판 이어 싸워 병사들이 지침');
    for (const f of this.foe) { const q = f.off, m = this.mark(q, o); if (m === 'grudge') fact('bad', `${lower(nameOf(q))} ${josa(nameOf(o), '을/를')} 노리고 달려듦`, true); if (m === 'favor' && out.length < 3) fact('tip', `${josa(nameOf(q), '은/는')} ${nameOf(o)}에게 은혜를 입음`, true); }
    const f = this.easy && this.foe[0]?.off, H = f && HABIT[f.habit], L = out.slice(0, 4), bow = f?.habit === 'hold' && this.can.some(x => x.off.troop === 'bow'); if (H) L.splice(3, 9, ['tip', `${josa(nameOf(f), '은/는')} ${H.name}. ${dot(bow ? '궁병의 화살을 맞으면 참지 못하고 먼저 움직임' : H.gap)}`]); return L;
  }
  // 판 수가 다 되어 갈 때: 언제 끝나고, 그때 무엇을 보고 이긴 쪽을 가르는지. 마지막 판에서는 이 판의 결과가 어떻게 되는지까지 말한다
  closing() {
    const b = this.b, n = (b.no || 0) + 1, cap = b.cap || 0, att = b.kind === 'siege' && b.attacker === 0, def = b.kind === 'siege' && b.attacker === 1, f = b.front ?? 2, good = x => x > 2 || (def && x === 2), [spot, inside] = doorFight(b) ? ['관문', '관문 안'] : ['성', '성안'], won = att ? spot + '을 얻음' : def ? spot + '을 지킴' : '전투에서 이김'; if (!cap || n < cap - 1) return null;
    if (n < cap) return `${P.ORDINAL[cap]} 판이 마지막. ${att ? `그때 ${inside}에 서 있어야 ${spot}을 얻음.` : def ? `그때까지 적을 ${inside}에 들이지 않으면 ${spot}을 지킴.` : '그때 가운데를 넘어 서 있는 쪽이 전투에서 이김.'}`;
    return `이번 판이 마지막. ${good(f - 1) ? '지더라도 ' + won : good(f) ? '비기기만 해도 ' + won : good(f + 1) ? '이겨야 ' + won : att ? `이겨도 ${inside}에는 닿지 못함` : def ? `이겨도 ${spot}은 되찾지 못함` : '이겨도 전투에서 이기지는 못함'}.`;
  }
  mark(q, o) { if (q.target === o.id) return 'grudge'; const M = this.ctx?.world?.s?.officers?.[q.id]?.marks || START_MARKS.filter(m => m.who === q.id); return M.find(m => m.to === o.id)?.kind || null; }

  // ── 지난 판이 바꾼 것 ── 병사와 체력은 판 사이에 돌아오지 않는다
  news() {
    const L = this.last; if (!L) return ['전투 이어서 하기', '전선과 남은 병사는 그대로']; const m = P.memo.last || {}, me = m.mine, foe = m.foe, w = L.winner, z = TERRAIN[this.zone.terrain]?.name || '들판'; let a;
    if (me && foe && m.held && w >= 0) a = w ? `${lower(me)} 성문을 부수지 못함` : `${lower(me)} 성문을 지켜 냄`; else if (me && foe) { a = L.how === 'fall' && w >= 0 ? (w ? `${lower(foe)} ${josa(me, '을/를')} 쓰러뜨림` : `${lower(me)} ${josa(foe, '을/를')} 쓰러뜨림`) : w === 0 ? `${lower(me)} ${josa(foe, '을/를')} 물리침` : w === 1 ? `${lower(me)} ${foe}에게 밀려남` : `${josa(me, '과/와')} ${lower(foe)} 비김`; } else a = w === 0 ? '지난 판 이김' : w === 1 ? '지난 판 짐' : '지난 판 비김';
    const moved = L.to !== undefined && L.from !== undefined && L.to !== L.from, line = L.gate ? `${w === 0 ? '성문을 부수고' : '성문이 부서져'} ${z}에서 싸움` : moved ? `전선이 한 구역 ${L.to > L.from ? '나아가' : '밀려나'} ${z}에서 싸움` : `전선은 그대로 ${z}`;
    const lost = Array.isArray(L.lost) ? L.lost[0] || 0 : 0, sub = []; if (lost > 0) sub.push(`병사 ${comma(lost)}명 잃음`); if (!this.C.some(x => x.state === 'stay')) sub.push(`나설 수 있는 장수 ${ONE[this.can.length] || this.can.length} 명`); const two = (m.both || []).map(id => OFFICER[id]?.name).filter(Boolean).join(', '); return [a, line, sub.join(' · '), two && `${josa(two, '은/는')} 적장 둘에게 함께 맞아 쓰러짐`];
  }
  order() {
    const b = this.b, trick = t => (b.use ? b.use[t] : b.sides[t].tactic) === 'heobo', mine = trick(0) && !trick(1), theirs = trick(1) && !trick(0), left = `적에게 남은 장수는 ${ONE[this.rest.length] || this.rest.length} 명뿐`; if (this.blind) return ['서로 모르게', this.only ? `비긴 뒤에는 서로 모르게 고름. ${left}` : this.last ? '비긴 뒤에는 서로 모르게 고름' : '첫 판은 서로 모르게 고름'];
    if (this.told) return ['적이 먼저', b.turned?.[0]?.back && mine ? '적의 허보를 되돌려서 적을 보고 고름' : mine ? '허보 덕분에 적이 누구를 낼지 보고 고름' : '이긴 쪽이 먼저 정함. 적을 보고 고를 수 있음'];
    return ['우리가 먼저', `${theirs ? '적의 허보 때문에 먼저 고름' : '이긴 쪽이 먼저 정함'}. ${this.only ? left : '적은 우리를 보고 고름'}`];
  }

  // ── 만들기 ──
  build() {
    const [a, line, sub, two] = this.news(), [who, why] = this.order(), n = (this.b.no || 0) + 1, T = TERRAIN[this.zone.terrain] || TERRAIN.plain, ks = (t, ...c) => h('span.pk-ks', c.map(k => keycap(k)), t); this.cards = new Map(); const K = this.ctx?.seat?.()?.keys || {}; this.stampN = this.need > 1 ? [K.first || 'Digit1', K.second || 'Digit2'] : null; this.plans = new Row({ settings: this.ctx?.settings || {}, w: 6.9, slim: 5.75, pick: p => this.usePlan(p), open: () => this.draft(), peek: c => { this.peek = c; this.sayPlan(); } });
    this.strip = new ZoneStrip(this.b.zones || [], i => zoneTip(this.b, i, this.easy)); this.strip.set(this.b.front, this.b.gateBroken); this.hintEl = h('div.pk-hints'); this.oddEl = h('div.pk-odds'); this.skEl = h('div.pk-sk');
    const row = h('div.pk-mine.n' + this.C.length, { role: 'listbox', 'aria-label': '나설 장수', 'aria-multiselectable': this.per > 1 }, this.C.map(c => this.card(c)));
    this.go = button('이대로 나서기', () => this.finish(), { kind: 'main', big: true, key: 'Enter', han: '戰', feel: 'grand' }); this.menuB = button('메뉴', () => this.openMenu(), { key: 'Escape' });
    return this.box = win(`${P.ORDINAL[n] || n + '번째'} 판`, { han: '出戰', cls: 'pk-win', veil: false, label: '다음에 나설 장수 고르기' },
      h('header.pk-top', h('div.pk-news', h('b', a), two ? h('span.two', two) : null, h('span', line), sub ? h('small', sub) : null), h('div.pk-front', this.strip.el, h('div.ends', endsOf(this.b).map(t => h('span', t)))), h('div.pk-turn' + (who === '적이 먼저' ? '.foe' : who === '서로 모르게' ? '.blind' : ''), h('b', who), h('p', phrase(why)))),
      h('section.pk-left', h('div.pk-hd', head('나설 장수', this.need > 1 ? '두 명이 함께 나섬. 숫자는 전투에서 그 장수를 고르는 키' : null), ks(this.per > 1 ? '옮기기' : '장수', 'ArrowLeft', 'ArrowRight'), this.per > 1 ? ks('고르기', 'Space') : null), row, h('div.pk-hd', head('진'), ks('고르기', 'ArrowUp', 'ArrowDown'), button('진 짜기', () => this.draft(), { key: 'KeyF', feel: 'open', slim: true, tip: '부대마다 자리와 대열과 병종을 정함' })), this.plans.el, this.fdEl = h('p.pk-fd')),
      h('section.pk-mid', this.oddEl, h('div.pk-land', { style: { backgroundImage: `linear-gradient(90deg, rgba(14, 9, 6, .92) 8%, rgba(14, 9, 6, .5) 62%, rgba(14, 9, 6, .28)), url("${ASSETS}icons/terrain-${this.zone.terrain}.webp")` } }, h('b', T.name), h('small', phrase(dot(T.desc)))), this.hintEl, this.skEl), this.enemy(), h('footer.pk-act', this.menuB, this.go));
  }
  // ── 진 ── 나서는 장수와 병사는 지금 고른 대로
  who() { return this.sel.map(i => this.C.find(c => c.i === i)).filter(Boolean).map(c => ({ id: c.off.id, troop: c.off.troop, men: c.troops, post: this.post[c.i] || postIs(c.off), form: c.off.form })); }
  usePlan(p) { this.plan = p; P.memo.hand = true; this.refresh(); }
  sayPlan() { const p = this.peek?.plan || this.plan, W = this.who(), why = this.easy && this.rec?.style && p.style === this.rec.style ? this.rec.why : null; this.fdEl.replaceChildren(...phrase([`${p.style ? STYLES[p.style]?.say || '' : ''}`, W.length ? kindsSay(p, W) : ''].filter(Boolean).join('. ') + '.'), ...(why ? [' ', h('b', `추천: ${why}`)] : [])); }
  async draft() {
    if (this.over || this.busy || this.menu) return; const W = this.who(); if (W.length < this.need) return feel.deny(this.go, this.go.dataset.why); this.busy = true; hideTip(); const known = this.foe.length > 0, f = known ? this.foe : this.wasPlan ? this.rest.slice(0, this.per) : null;
    let r = null; try { r = await this.ctx.open('planpage', { who: W, faction: this.fac[0], color: FACTIONS[this.fac[0]]?.color, land: this.zone.terrain, keep: this.keep, note: `${P.ORDINAL[(this.b.no || 0) + 1] || ''} 판`, plan: this.plan, foe: f ? { faction: this.fac[1], who: f.map(c => ({ id: c.off.id, troop: c.off.troop, men: c.troops, post: postIs(c.off) })), plan: this.foePlan || this.wasPlan, was: !this.foePlan, dark: !known } : null, advice: this.easy ? this.rec : null }); } catch (e) { console.warn(e); }
    this.busy = false; if (this.over) return; if (r) { for (const c of this.C) if (r.post[c.off.id] && r.post[c.off.id] !== (this.post[c.i] || postIs(c.off))) { this.post[c.i] = r.post[c.off.id]; this.cards.get(c.i)?.post?.turn(this.post[c.i]); } if (!sameAs(r.plan, this.plan)) P.memo.hand = true; this.plan = r.plan; } this.refresh(); this.go.focus({ preventScroll: true });
  }
  // 적의 진: 이 판의 것을 알면 그대로, 모르면 지난 판에 선 모습
  foePic() { const p = this.foePlan || this.wasPlan; if (!p) return null; const known = this.foe.length > 0, L = (known ? this.foe : this.rest.slice(0, this.per)).map(c => ({ id: c.off.id, troop: c.off.troop, men: c.troops, post: postIs(c.off) })); return h('div.pk-ff', { tip: `<b>${planName(p)}</b>${p.style ? `<br>${STYLES[p.style].say}` : ''}` }, thumb({ plan: p, who: L, zone: this.far, color: FACTIONS[this.fac[1]]?.color, foe: true, w: 12.4, h: 6.2, off: known }), h('span', h('small', this.foePlan ? '적의 진' : '지난 판에 선 진'), h('b', planName(p)))); }
  // 병사, 체력, 기력. 체력이 낮으면 막대가 붉고, 전투가 끝난 뒤 며칠을 쉬어야 하는지 적는다
  stats(c, foe) {
    const o = c.off, hp = life(c), weak = hp < GO - 1e-9, days = Math.max(1, Math.ceil((GO - hp) / DAY - 1e-6)), world = !foe && !this.ctl.practice && !!this.ctx?.world, line = (k, el, v, cls = '', t) => h('div.st' + cls, { tip: t }, h('span', k), el, h('b.num', v));
    return [line('병사', bar(low(c.troops / full(c), 0, 1), foe ? 'var(--foe)' : 'var(--mine)'), comma(c.troops), '', () => `<b>남은 병사 ${comma(c.troops)}명</b>${c.troops > 100 ? `<br>${menText({ troop: o.troop, men: c.troops, horse: c.troops - 100 })}` : ''}<br>처음에는 ${comma(full(c))}명. 전투 안에서는 다시 늘지 않음`),
      line('체력', bar(hp, weak ? 'var(--bad)' : '#79a854'), pct(hp), weak ? '.low' : '', `<b>체력 ${Math.round(c.hp)} / ${Math.round(o.hpMax || 200)}</b><br>전투 안에서는 다시 차지 않음${weak && world ? `<br>이 체력으로 전투가 끝나면 ${days}일을 쉬어야 다시 출진함. 이번 전투에서는 계속 싸울 수 있음` : ''}`),
      line('기력', this.gauge(tank(c)), Math.round(c.mp), '.mp', () => P.mpTip(tank(c))), world && weak ? h('div.pk-worn', `지침 · ${days}일 뒤 출진`) : null];
  }
  // 기력 막대: 저마다의 온 양에 견준 몫. 눈금 한 칸이 무장기 한 번쯤(적장의 것도 싸우는 동안 보이던 그대로)
  gauge(o) { const e = bar(P.mpOf(o), '#5f9ccc'), k = h('u.nch'); P.notch(k, o); e.append(k); return e; }
  // 장수가 설 자리. 마우스로 눌렀으면 초점을 나서기 단추로 돌려준다: 이어서 Enter를 치면 나서게
  tag(c) { const e = postTag({ ...c.off, post: this.post[c.i] || postIs(c.off) }, (v, x) => { this.post[c.i] = v; e.turn(v); this.unhand(c.off.id); if (x?.detail) this.go.focus({ preventScroll: true }); }); return e; }
  // 앞이나 뒤를 누르면 진에서 손으로 옮겨 둔 그의 자리는 거둔다
  unhand(id) { const p = this.plan; if (p.lanes?.some(L => L?.off?.id === id)) this.plan = { lanes: p.lanes.map(L => (L?.off?.id === id ? { ...L, off: null } : L)) }; this.refresh(); }
  portrait(c, w, foe, ...more) { const o = c.off, d = OFFICER[o.id] || {}, T = TROOP[o.troop]; return h('div.pt', face(o.id, { w, flip: foe, color: FACTIONS[this.fac[foe ? 1 : 0]]?.color, name: false, out: c.state === 'out' }), more, c.state === 'out' ? null : h('div.sks', arts(o, '1.9rem')), h('div.nm', h('span.lv', `레벨 ${o.lv || d.lv || 1}`, foe || c.state === 'out' ? null : this.tag(c)), h('b', nameOf(o)), P.arm(o.troop), h('small', T.short))); }
  card(c) {
    const o = c.off, out = c.state === 'out', S = { stay: ['싸우는 중', '.stay', '이어 싸우면 기세가 붙어 병사들의 사기가 덜 떨어짐. 대신 판마다 병사들이 조금씩 지침'], rested: ['쉬는 중', '.rest', '이기고 쉬는 중. 쉬는 동안 병사들이 숨을 돌림. 체력, 기력, 병사는 그대로'], fresh: ['첫 출전', '.fresh', '이번 전투에서 아직 싸우지 않음'], out: ['못 나옴', '.gone', c.why || '진 장수는 이 전투에 다시 나오지 못함'] }[c.state] || ['', '', ''];
    const seals = P.sealsOf(o, this.ctx, this.b.sides[1].officers.map(q => q.id)), mk = h('span.mk'), pt = this.portrait(c, 'var(--pw)', false, S[0] ? h('span.sta' + S[1], { tip: `<b>${S[0]}</b><br>${S[2]}` }, S[0]) : null, seals.length ? h('div.sl', seals.map(s => seal(s.k, { tip: s.tip }))) : null, mk);
    const e = h('div.pk-card.pick' + (out ? '.gone' : ''), { role: 'option', tabIndex: -1, 'data-id': o.id, 'aria-disabled': out ? 'true' : null, 'data-why': out ? c.why || '이 전투에는 더 나오지 못함' : null, onclick: () => this.choose(c.i), ondblclick: () => { if (!out && this.per === 1) this.go.click(); } }, pt, h('div.bd', out ? h('div.why', c.why || '이 전투에는 더 나오지 못함') : this.stats(c)));
    if (!out) tip(pt, () => about(o)); this.cards.set(c.i, { e, c, mk, on: false }); return e;
  }
  enemy() {
    // 버릇의 빈틈은 어떻게 싸울지 알려 주는 말이라 쉬움에서만
    const col = FACTIONS[this.fac[1]] || {}, box = h('section.pk-foe'), gap = H => (this.easy ? `<br><b>맞서는 법</b> ${H.gap}` : ''), sealOf = o => P.sealsOf(o, this.ctx, this.b.sides[0].officers.map(q => q.id)).map(s => seal(s.k, { tip: s.tip })), habit = o => { const H = HABIT[o.habit]; return H ? h('span.hb', { tip: `<b>${H.name}</b><br>${dot(H.desc)}${gap(H)}` }, H.name) : null; };
    if (this.foe.length) {
      const two = this.foe.length > 1; box.append(h('div.pk-hd', head(this.only ? (two ? '적의 마지막 장수들' : '적의 마지막 장수') : two ? '적의 다음 장수들' : this.foe[0].state === 'stay' ? '적은 그대로 싸움' : '적의 다음 장수'), flag(this.fac[1], { w: '1.8rem' })), h('div.pk-foes' + (two ? '.two' : ''), this.foe.map(c => { const o = c.off, pt = this.portrait(c, two ? '9.3rem' : '12.4rem', true); tip(pt, () => about(o, true)); return h('div.fc', pt, h('div.bd', this.stats(c, true), h('div.tg', habit(o), sealOf(o)))); })));
      const f = this.foePic(); if (f) box.append(f); return box;
    }
    // 아직 모를 때: 나올 수 있는 적장을 모두 보여 준다
    const R = this.rest, f = this.foePic(); box.append(h('div.pk-hd', head('적장', `이 가운데 ${ONE[Math.min(this.per, R.length)]} 명이 나옴`)), h('div.pk-may', R.map(c => {
      const o = c.off, H = HABIT[o.habit], T = TROOP[o.troop], hp = life(c); return h('div.mr', { tip: () => `${about(o, true)}<br>병사 ${comma(c.troops)}명 · 체력 ${pct(hp)} · 기력 ${Math.round(c.mp)}${H ? `<br><b>${H.name}</b> ${dot(H.desc)}${gap(H)}` : ''}` }, face(o.id, { w: '3.7rem', flip: true, color: col.color, name: false }), h('div.tx', h('div.a', h('b', nameOf(o)), h('span.ct.l', `레벨 ${o.lv || 1}`), P.arm(o.troop), h('span.ct', T.short), h('span.num', comma(c.troops))), h('div.hp' + (hp < GO ? '.low' : ''), h('small', '체력'), bar(hp, hp < GO ? 'var(--bad)' : '#79a854')), h('div.tg', habit(o), sealOf(o))));
    }))); if (f) box.append(f); return box;
  }

  // ── 고르기 ── 누른 소리와 번쩍임, 고를 수 없는 장수의 까닭은 feel.js가 낸다
  choose(i) { const c = this.C.find(x => x.i === i); if (!c) return; this.cur = i; if (c.state === 'out') return; const k = this.sel.indexOf(i); if (this.need < 2) this.sel = [i]; else if (k >= 0) { this.sel[k] = null; this.late = this.late.filter(x => x !== i); } else { let q = this.sel.findIndex(x => x == null); if (q < 0) q = this.sel.indexOf(this.late.pop()); this.sel[q] = i; this.late.push(i); } this.refresh(); }
  refresh() {
    if (this.easy) this.advise();
    for (const [i, q] of this.cards) { const k = this.sel.indexOf(i), on = k >= 0, t = on ? (this.stampN ? keyName(this.stampN[k]) : '나섬') : this.best.includes(q.c) ? '추천' : ''; set(q.e, 'on', on); set(q.e, 'cur', this.per > 1 && this.byKey && i === this.cur); q.e.setAttribute('aria-selected', on); q.e.dataset.feel = on ? (this.need > 1 ? 'unpick' : 'again') : 'pick'; if (q.mk.textContent !== t) q.mk.textContent = t; q.mk.className = 'mk' + (on ? ' on' + (this.stampN ? ' num' : '') : t ? ' rec' : ''); if (on && !q.on && this.shown) P.anim(q.mk, [{ scale: 1.8, opacity: 0 }, { scale: .94, opacity: 1, offset: .7 }, { scale: 1, opacity: 1 }], { duration: 190 }); q.on = on; }
    const W = this.who(); if (W.length) this.plans.set({ who: W, zone: this.Z, color: FACTIONS[this.fac[0]]?.color || '#c9a45c', plan: this.plan, rec: this.easy ? this.rec?.style : null }); this.sayPlan();
    const L = this.sel.map(i => this.C.find(c => c.i === i)).filter(Boolean), ok = L.length === this.need && L.length > 0; this.shown = true;
    this.go.disabled = !ok; this.go.dataset.why = `장수 ${ONE[Math.max(1, this.need - L.length)]} 명을 더 골라야 함`; if (this.easy) this.showOdds(ok ? this.odds(L) : null, ok); else this.showBoth(L, ok);
    const hard = this.oddV?.who || [], last = this.closing(), H = L.length > 1 ? both(L.flatMap((c, k) => this.hints(c, hard[k] ? [hard[k]] : hard).slice(0, 3))).slice(0, 4) : L.length ? this.hints(L[0], hard) : [], rows = !ok ? [] : H.length || this.oddV || !this.easy ? H : [['tip', '크게 유리하지도 불리하지도 않음']]; if (last) rows.splice(0, rows.length, ['last', last], ...rows.slice(0, 3));
    this.hintEl.replaceChildren(...rows.map(([k, t]) => h('div.k-' + k, h('i', { good: '유리', bad: '불리', last: '마지막' }[k] || '참고'), h('span', phrase(t))))); this.showSkills(L.length ? L : this.can.filter(c => c.i === this.cur));
  }
  // 쉬움의 가망: 붓글씨 한 마디와 색 띠 위의 금 표지
  showOdds(o, ok) {
    this.oddV = o; const e = this.oddEl; if (!o) { e.className = 'pk-odds none'; e.replaceChildren(h('p', ok ? '누가 이길지 가늠하기 어려움' : this.go.dataset.why)); this.oddM = null; return; }
    if (!this.oddM) e.replaceChildren(this.oddW = h('b.wd'), this.oddT = h('p'), h('div.gauge', this.oddM = h('i'))); e.className = 'pk-odds ' + o.k; if (this.oddW.textContent !== o.word) { this.oddW.textContent = o.word; P.anim(this.oddW, [{ opacity: 0, scale: 1.25 }, { opacity: 1, scale: 1 }], { duration: 180 }); } this.oddT.textContent = o.text; this.oddM.style.transform = `translateX(${(low(o.p, .03, .97) * 100).toFixed(1)}%)`;
  }
  // 쉬움이 아닐 때: 이길지는 말하지 않고 양쪽의 병사와 체력만 나란히 둔다. 적을 아직 모르면 남은 적장의 수를 적는다
  showBoth(L, ok) {
    const e = this.oddEl, F = this.foe, men = A => A.reduce((s, c) => s + c.troops, 0), hp = A => A.reduce((s, c) => s + c.hp, 0) / Math.max(1, A.reduce((s, c) => s + (c.off.hpMax || 200), 0)); if (!ok) { e.className = 'pk-odds none'; e.replaceChildren(h('p', this.go.dataset.why)); this.duel = null; return; }
    if (!this.duel) e.replaceChildren(h('div', h('span', '우리'), this.nUs = h('b.num'), this.kUs = h('small')), h('div.r', h('span', '적'), this.nFoe = h('b.num'), this.kFoe = h('small')), h('div.duel' + (F.length ? '' : '.dark'), { 'aria-hidden': 'true' }, this.duel = h('i')));
    e.className = 'pk-odds plain'; const a = men(L), b = men(F); this.nUs.textContent = comma(a) + '명'; this.kUs.textContent = '체력 ' + pct(hp(L)); this.nFoe.textContent = F.length ? comma(b) + '명' : '모름'; this.kFoe.textContent = F.length ? '체력 ' + pct(hp(F)) : `남은 장수 ${ONE[this.rest.length] || this.rest.length} 명`; this.duel.style.transform = `scaleX(${(F.length ? a / Math.max(1, a + b) : 1).toFixed(3)})`;
  }
  // 고른 장수의 무장기: 한 명이면 이름까지, 두 명이면 그림만 한 줄씩
  showSkills(who) {
    const key = who.map(c => c.off.id).join(), S = who.filter(c => c.off.skills?.length); if (this.skId === key) return; this.skId = key; set(this.skEl, 'two', S.length > 1);
    this.skEl.replaceChildren(...(S.length > 1 ? [head('무장기', `${josa(P.trioKeys(), '은/는')} 저마다 한 판에 한 번`), ...S.map(c => h('div.rw', h('b', nameOf(c.off)), c.off.skills.slice(0, 4).map((s, i) => h('span.sl4', art(c.off, i, '2.7rem'), h('i', SLOT.key[i])))))] : S.flatMap(c => [head(`${nameOf(c.off)}의 무장기`, kitName(c.off.id)), h('div.li', c.off.skills.slice(0, 4).map((s, i) => h('div' + mood(c.off, i), { tip: () => artTip(c.off, i) }, art(c.off, i, '2.7rem'), h('span', h('b', SKILLS[s].name), h('small', `${SLOT.key[i]} · ${P.stageOf(c.off, i) && !spent(c.off, i) && !dry(c.off, i) ? '기력 ' + costOf(s, i) : word(c.off, i)}`)))))])));
  }
  async finish() {
    if (this.over || this.busy || this.go.disabled) return; this.over = true; warmNames([...this.sel.map(i => this.C.find(c => c.i === i)), ...this.foe].map(c => c.off.id), this.per > 1); hideTip(); removeEventListener('keydown', this.key, true); this.el.inert = true;
    const v = { i: this.sel[0], j: this.need > 1 ? this.sel[1] : undefined, plan: this.plan, post: this.post }, a = P.anim(this.el, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: .975 }], { duration: 190, delay: 130, easing: 'ease-in' }); let told = false; const end = () => { if (!told) { told = true; this.done?.(v); } }; a.onfinish = end; setTimeout(end, 480);
  }
  openMenu() {
    if (this.menu || this.over) return; const shut = quiet => { this.menu?.close(quiet === true); this.menu = null; this.go.focus({ preventScroll: true }); }, other = async (n, p = {}) => { shut(true); this.busy = true; try { await this.ctx.open(n, p); } catch (e) { console.warn(e); } this.busy = false; };
    this.menu = pauseMenu(this.el, [{ text: '이어서 고르기', sub: 'Esc', fn: shut }, { text: '설정', sub: '소리, 화면, 키', icon: 'ui-settings', alt: 'eye', fn: () => other('settings') }, { text: '도움말', sub: '싸우는 법과 상성', icon: 'ui-help', alt: 'attack', fn: () => other('help', { page: 'fight' }) }, this.ctl.sure ? { text: '전군 철수', sub: '이 전투에서 짐', icon: 'ui-troops', alt: 'retreat', red: true, fn: () => { shut(); this.giveUp(); } } : null, this.ctl.quit ? { text: '처음 화면으로', sub: this.ctl.practice ? '연습 전투 그만두기' : '여기까지 저장되어 있음', icon: 'ui-exit', alt: 'pennon', fn: () => this.leave() } : null], shut); this.shut = shut;
  }
  async giveUp() { if (this.busy || this.over) return; this.busy = true; const yes = await this.ctl.sure(); this.busy = false; if (!yes || this.over) { if (!this.over) this.go.focus({ preventScroll: true }); return; } this.over = true; hideTip(); removeEventListener('keydown', this.key, true); this.done?.({ withdraw: true }); }
  async leave() { const pr = this.ctl.practice, y = await ask({ title: '처음 화면으로 나가기', text: pr ? '이 연습 전투는 여기서 끝남.' : '지금까지 싸운 판은 저장되어 있음. 나중에 이어서 할 수 있음.', yes: '나가기', no: '더 고르기', danger: true }); if (y) this.ctl.quit(); }
  key(e) {
    if (this.over || this.busy || document.querySelector('.veil')) return; const c = e.code; if (!this.menu && /^(Enter|NumpadEnter|Space)$/.test(c) && document.activeElement?.matches?.('.rk-post')) return; const eat = () => { e.preventDefault(); e.stopPropagation(); }; if (this.menu) { if (c === 'Escape') { eat(); if (!e.repeat) this.shut(); } else if (this.menu.key(e)) eat(); return; }
    if (c === 'Escape') { eat(); if (!e.repeat) this.openMenu(); }
    else if (c === 'ArrowLeft' || c === 'ArrowRight') { eat(); const d = c === 'ArrowLeft' ? -1 : 1, L = this.can.map(x => x.i), k = L.indexOf(this.cur); if (!L.length) return; this.cur = L[k < 0 ? 0 : (k + d + L.length) % L.length]; this.byKey = true; if (this.need < 2) { const was = this.sel[0]; this.choose(this.cur); if (was !== this.cur) feel.hit(this.cards.get(this.cur).e, 'pick'); } else { this.refresh(); feel.hover(this.cards.get(this.cur).e); } }
    else if (c === 'ArrowUp' || c === 'ArrowDown') { eat(); const e = this.plans.step(c === 'ArrowUp' ? -1 : 1); if (e) feel.hit(e, 'pick'); }
    else if (c === 'KeyF') { eat(); if (!e.repeat) { feel.say('ui-open'); this.draft(); } }
    else if (c === 'Space' && this.need > 1) { eat(); if (!e.repeat) this.cards.get(this.cur)?.e.click(); } else if ((c === 'Enter' || c === 'NumpadEnter') && !e.repeat) { const f = document.activeElement; if (f && f !== this.go && f.matches?.('.pk-win .btn')) return; eat(); if (this.go.disabled) feel.deny(this.go); else this.go.click(); }
  }
  close() { if (this.closed) return; this.closed = this.over = true; removeEventListener('keydown', this.key, true); this.menu?.close(true); hideTip(); this.el.getAnimations?.({ subtree: true }).forEach(a => a.cancel()); this.el.remove(); }
}
export function open(host, ctx, params = {}) { const p = new Pick(host, ctx, params); return { el: p.el, close: () => p.close(), pick: p }; }
