// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 포로: 섬길 마음, 네 가지 선택과 뒤탈, 컴퓨터 군주의 처분, 옥에서 보내는 세월.
import { T, VIRTUE } from './const.js';
import { countOf, nearest, afar, isGate } from './map.js';
import { LORD, isLord, isSworn, friendsOf, fansOf, swornOf, addMark, addLoyal, favorOf, grudgeOf, renowned, holdVigor, dealArts, serves } from './people.js';
import { HAN } from '../data/officers.js';
import { homeOf } from './small.js';
import { clamp, frac, sway } from './rand.js';
import { wander } from './march.js';
import { after } from './war.js';
import { lodge } from './folk.js';
import { fateOf } from './pact.js';
import * as L from './lines.js';
import { greeting } from './voices.js';

const alive = (s, x) => { const o = s.officers[x]; return !!o && o.state !== 'dead' && o.state !== 'hidden'; };
const lives = (s, f) => f !== 'free' && countOf(s, f) > 0;

// ── 섬길 마음 ──
// 충성, 절개, 은혜와 원한, 우리 편에 있는 동료, 그의 주군, 전쟁의 형편, 옥에서 보낸 세월을 더한다. 따를 가망은 아래 chance가 정한다.
export function heart(s, id, f = s.player) {
  const o = s.officers[id], home = o.f, lord = LORD[home], up = [], down = [];
  const add = (n, key) => { if (n > 0) up.push([n, key]); else if (n < 0) down.push([n, key]); return n; };
  let v = 50 - (VIRTUE[id] - 3) * 3;
  if (home !== 'free') v += add(-(o.loyal - 50) * .7, 'loyal');
  if (f === s.player) { const a = favorOf(s, id), b = grudgeOf(s, id); if (a) v += add(T.HEART_FAVOR, 'favor'); if (b) v += add(b.heavy ? T.HEART_HEAVY : T.HEART_GRUDGE, 'grudge'); }
  if (o.stay && o.state === 'captive' && o.held === f) v += add(T.HEART_STAY, 'stay');
  let pals = 0; for (const x of friendsOf(id, s)) if (s.officers[x].f === f && serves(s.officers[x])) { if (isSworn(id, x)) pals += 50; else pals += 11; }
  if (pals) v += add(Math.min(50, pals), 'friend');
  if (lives(s, home)) {
    if (isSworn(id, lord)) v += add(-90, 'sworn'); else if (friendsOf(id).includes(lord)) v += add(-14, 'lord');
    v += add(clamp((countOf(s, f) - countOf(s, home)) * 4, -20, 24), 'war');
  } else v += add(home === 'free' ? 22 : 32, 'home');
  if (o.state === 'captive' && o.held === f) { const y = Math.min(T.JAIL_MAX, Math.floor((s.day - o.since) / 360) * T.JAIL_YEAR); if (y) v += add(y, 'time'); if (o.soft) v += add(o.soft, 'soft'); }
  up.sort((a, b) => b[0] - a[0]); down.sort((a, b) => a[0] - b[0]);
  return { v, up: up.length ? up[0][1] : null, down: down.length ? down[0][1] : null };
}
// 은혜를 갚으려고 싸우지 않고 스스로 남은 장수인지. 그해에 이미 거절했더라도 언제든 다시 권할 수 있다
export const waitedFor = (s, id) => { const o = s.officers[id]; return !!o.stay && o.state === 'captive' && o.held === s.player && s.captives.includes(id); };
// 우리가 권할 때 따를 가망(0~1). 화면의 다섯 칸이 뜻 그대로가 되게 한다: 네 칸부터는 열에 아홉이 넘게, 세 칸은 열에 여섯, 두 칸은 넷에 하나, 한 칸은 아주 드물게
export function chance(v) {
  const l = T.WILL; if (v <= l[0][0]) return 0; const k = l.findIndex(x => v < x[0]); if (k < 0) return 1;
  const [a, b] = [l[k - 1], l[k]]; return a[1] + (b[1] - a[1]) * (v - a[0]) / (b[0] - a[0]);
}
// 살아 있는 제 군주의 일가(마등의 마초, 조조의 조인). 다른 군주가 권해도 넘어가지 않는다
const kin = (s, id) => { const f = s.officers[id].f, l = LORD[f]; return !!l && lives(s, f) && homeOf(id) === f && HAN[id] === HAN[l]; };
// 따를지는 해마다 씨앗으로 미리 정해진다. 다시 불러와도 바뀌지 않는다. 컴퓨터 군주가 권할 때는 마음이 크게 기운 장수만 따른다.
export function agrees(s, id, f = s.player, bonus = 0) {
  if (isLord(id) || (f !== s.player && kin(s, id))) return false; const v = heart(s, id, f).v + bonus, luck = () => sway(s.seed, 'heart', id, f, s.year);
  return f !== s.player ? v + luck() * T.NOISE >= T.AGREE : waitedFor(s, id) ? v >= T.AGREE : (1 - luck()) / 2 < chance(v);
}
// 숫자 대신 말로만 보여 주는 마음. level 0(닫힘)~4(기울었음)
export function feelingOf(s, id) {
  if (isLord(id)) return { level: 0, text: L.feelLord(id) };
  const h = heart(s, id), level = h.v >= 72 ? 4 : h.v >= 57 ? 3 : h.v >= 42 ? 2 : h.v >= 24 ? 1 : 0;
  return { level, text: L.feel(s, id, level, h) };
}

// ── 뒤탈 미리보기: 실제로 일어나는 일과 같은 함수를 쓴다 ──
export function reactsOf(s, id, choice) {
  const me = s.player, others = list => list.filter(x => alive(s, x) && s.officers[x].f !== me);
  if (choice === 'execute') return others(fansOf(id, s)).map(x => ({ id: x, kind: 'grudge' }));
  if (choice === 'release') return [...(isLord(id) && !lives(s, s.officers[id].f) ? [] : [{ id, kind: 'favor' }]), ...others(swornOf(id)).map(x => ({ id: x, kind: 'favor' }))];
  if (choice === 'jail') { const x = others(fansOf(id, s))[0]; return x ? [{ id: x, kind: 'grudge', later: true }] : []; }
  return [];
}
// 베면 마음이 상할 우리 장수
export const upsetBy = (s, id) => fansOf(id, s).filter(x => s.officers[x].f === s.player && serves(s.officers[x]));

export function viewOf(w, id) {
  const s = w.s, o = s.officers[id];
  if (!o || o.state !== 'captive' || o.held !== s.player) return [];
  const fresh = s.captives.includes(id), lord = isLord(id), home = lives(s, o.f), feel = feelingOf(s, id), sad = upsetBy(s, id);
  const waited = waitedFor(s, id), why = lord ? L.lordNever(id) : o.no === s.year && !waited ? L.refusedYear() : !fresh ? L.jailOnlyJanuary() : '';
  const own = waited ? { waited, title: L.waitedTitle(), story: L.waitedStory(id, w.difficulty === 0), voice: greeting(id) } : { waited };   // 화면이 머리글과 이야기를 바꿔 쓸 수 있게 네 가지 모두에 넣는다
  return [
    { choice: 'recruit', name: '등용', gain: L.gainRecruit(s, id), cost: L.costRecruit(), reacts: [], locked: !!why, why, feel },
    { choice: 'release', name: '석방', gain: L.gainRelease(s, id, home), cost: L.costRelease(s, id, home), reacts: reactsOf(s, id, 'release'), locked: false, why: '' },
    { choice: 'jail', name: '가두기', gain: L.gainJail(s, id), cost: L.costJail(s, id, reactsOf(s, id, 'jail')[0]), reacts: reactsOf(s, id, 'jail'), locked: !fresh, why: fresh ? '' : L.alreadyJailed(o.at) },
    { choice: 'execute', name: '처형', gain: L.gainExecute(s, id), cost: L.costExecute(s, id, reactsOf(s, id, 'execute'), sad), reacts: reactsOf(s, id, 'execute'), upset: sad, locked: false, why: '', confirm: L.confirmExecute(s, id, reactsOf(s, id, 'execute'), sad) },
  ].map(x => ({ ...x, ...own }));
}

// ── 정하기 ──
export function decide(w, id, choice) {
  const s = w.s, o = s.officers[id], v = viewOf(w, id).find(x => x.choice === choice);
  if (!v) return { ok: false, line: '', reacts: [] };
  if (v.locked) return { ok: false, line: v.why, reacts: [] };
  const at = o.at; let line, reacts = [], ok = true;
  if (choice === 'recruit') {
    if (!agrees(s, id)) { const text = L.refuses(s, id, heart(s, id), !o.no); o.no = s.year; o.stay = false; s.tally.refused++; return { ok: false, line: text, reacts: [] }; }
    const h = heart(s, id); line = L.joins(s, id, h); line += joinForce(w, id, s.player, at, clamp(Math.round(T.JOIN_LO + (h.v - 45) * .5), T.JOIN_LO, T.JOIN_HI)); s.tally.recruited++;
  } else if (choice === 'release') {
    line = L.released(s, id, lives(s, o.f)); reacts = thanks(w, id); fateOf(s, id, s.player, o.f, false); sendHome(w, id); s.tally.released++;
  } else if (choice === 'jail') { s.castles[at].jailed.push(id); line = L.jailed(id, at); s.tally.jailed++; } else { line = L.executed(s, id); reacts = execute(w, id); fateOf(s, id, s.player, o.f, true); }
  s.captives = s.captives.filter(x => x !== id);
  if (choice !== 'jail') for (const c of Object.values(s.castles)) c.jailed = c.jailed.filter(x => x !== id);
  w.tell(choice, line, { who: [id], castle: at, big: choice !== 'jail' });
  for (const r of reacts) if (r.id !== id) w.tell('mark', L.newMark(s, { id: r.id, kind: r.kind, to: r.to }), { who: [r.id, id] });
  after(w);
  return { ok, line, reacts };
}
// 풀어 준 은혜: 본인과 의형제
function thanks(w, id) {
  const s = w.s, by = doer(s, id), place = s.officers[id].place;
  return reactsOf(s, id, 'release').map(r => { addMark(s, r.id, 'favor', by, r.id === id ? L.whyFreed(by, place) : L.whySwornFreed(r.id, id, by), s.day); return { ...r, to: by }; });
}
// 처형: 다시 나오지 않는다. 아끼던 사람은 원한을 품고, 우리 편 동료는 충성이 떨어진다.
export function execute(w, id) {
  const s = w.s, o = s.officers[id], by = doer(s, id), reacts = reactsOf(s, id, 'execute').map(r => ({ ...r, to: by })), sad = upsetBy(s, id);
  for (const r of reacts) addMark(s, r.id, 'grudge', by, L.whyKilled(r.id, id, by), s.day, true);
  for (const x of sad) addLoyal(s, x, isSworn(x, id) ? T.LOYAL_KILL_SWORN : T.LOYAL_KILL);
  s.store.push(...o.items); s.tally.executed++; bury(s, id);
  return reacts;
}
function bury(s, id) { const o = s.officers[id]; o.state = 'dead'; o.items = []; o.at = null; o.army = null; o.held = null; o.job = null; o.marks = []; delete o.vigor; o.diedAt = s.day; for (const k of [0, 1]) s.fav[k] = s.fav[k].filter(x => x !== id); s.wish = s.wish.filter(x => x !== id); }
// 그 일을 한 우리 장수. 이제 우리 편이 아니면 군주가 한 일이 된다.
function doer(s, id) { const by = s.officers[id].by; return by && s.officers[by] && s.officers[by].f === s.player && s.officers[by].state !== 'dead' ? by : LORD[s.player]; }

// f의 장수가 되어 그 성에 들어간다. 성에 자리가 없으면 다른 성으로 가거나 손님으로 머물고, 그 일을 뒤에 붙일 글로 돌려준다. over는 자리를 보지 않을 때(이야기로 찾아온 사람, 방금 빼앗은 성에서 풀려난 사람)
export function joinForce(w, id, f, castle, loyal, over = false) {
  const s = w.s, o = s.officers[id];
  if (f === s.player) o.marks = o.marks.filter(m => !m.me); else if (o.f === s.player) o.marks = [];
  if (loyal !== null && loyal !== undefined && o.f !== f) o.loyal = loyal;
  holdVigor(s, id);                                                                // 옥에서 나온 날부터 다시 찬다
  dealArts(s, id, f); o.f = f; o.state = 'ok'; o.at = castle; o.held = null; o.army = null; o.job = null; o.soft = 0; o.since = 0; o.long = false; o.stay = false; o.beat = {};
  const text = lodge(w, [id], castle, { over, quiet: true }); return text && `. ${text}`;
}
// 자기 편으로 돌아간다. 돌아갈 성이 없으면 재야로 떠난다.
export function sendHome(w, id) {
  const s = w.s, o = s.officers[id], f = o.f;
  if (!lives(s, f)) { wander(s, id); return null; }
  const to = nearest(o.at || Object.keys(s.castles)[0], c => s.castles[c].f === f && !isGate(c)), castle = to ? to.id : o.at;
  dealArts(s, id, f); holdVigor(s, id); o.state = 'ok'; o.at = castle; o.held = null; o.army = null; o.job = null; o.soft = 0; o.long = false; o.stay = false; lodge(w, [id], castle);
  return castle;
}

// ── 컴퓨터 군주가 잡은 장수 ──
// 플레이어 장수는 대개 가두고, 가끔 풀어 주거나 등용한다. 베는 일은 무거운 원한이 있을 때 드물게, 첫해에는 없다.
export function aiFate(w, id, f, castle) {
  const s = w.s, o = s.officers[id], ours = o.f === s.player, roll = frac(s.seed, 'fate', id, s.day);
  const line = (kind, text) => { w.tell(ours ? kind : 'war', text, { who: [id], castle, big: ours, far: !ours && afar(s, castle) && !renowned(s, id) }); return text; };
  if (ours) {
    const hater = Object.keys(s.officers).find(x => s.officers[x].f === f && s.officers[x].state !== 'captive' && (grudgeOf(s, x) || {}).heavy);
    if (hater && s.day >= 360 && s.day - s.lastKill >= T.KILL_REST && !isSworn(id, LORD[s.player]) && roll < T.KILL) { s.lastKill = s.day; const t = L.aiKills(s, id, f, hater); s.store.push(...o.items); bury(s, id); fateOf(s, id, f, o.f, true); return line('killed', t); }
    if (o.loyal < 45 && agrees(s, id, f)) { const t = L.aiRecruits(id, f); joinForce(w, id, f, castle, 45); return line('turned', t); }
    const dear = o.marks.some(m => m.kind === 'favor' && m.to === LORD[f]);  // 조조가 아끼는 관우처럼
    if (roll > (dear ? .3 : .82)) { const t = L.aiFrees(id, f, dear); fateOf(s, id, f, o.f, false); sendHome(w, id); return line('freed', t); }
    s.castles[castle].jailed.push(id); return line('jailed', L.aiJails(id, f, castle));
  }
  if (isLord(id)) { const t = L.lordGone(id); wander(s, id); return line('war', t); }
  if (agrees(s, id, f, 6)) { const t = L.aiRecruits(id, f); joinForce(w, id, f, castle, 50); return line('war', t); }
  if (roll < .5) { s.castles[castle].jailed.push(id); return ''; }
  sendHome(w, id); return '';
}

// ── 1월마다 옥에서 일어나는 일 ──
export function jailYear(w) {
  const s = w.s, me = s.player, lines = [];
  for (const cid of Object.keys(s.castles)) for (const id of [...s.castles[cid].jailed]) {
    const c = s.castles[cid], o = s.officers[id], long = s.day - o.since, out = () => { c.jailed = c.jailed.filter(x => x !== id); }, roll = frac(s.seed, 'jail', id, s.year);
    if (c.f === me) {
      // 두 해가 지나면 의형제나 가까운 동료가 원한을 품는다
      if (long >= T.JAIL_GRUDGE_DAYS && !o.long) {
        const r = reactsOf(s, id, 'jail')[0]; o.long = true;
        if (r) { const by = LORD[me]; addMark(s, r.id, 'grudge', by, L.whyJailed(r.id, id), s.day); const t = L.jailGrudge(s, r.id, id); lines.push(t); w.tell('mark', t, { who: [r.id, id], big: true }); }
      }
    } else if (o.f === me) {
      addLoyal(s, id, -5);
      if (o.loyal < 45 && agrees(s, id, c.f)) { const t = L.aiTurns(id, c.f); out(); joinForce(w, id, c.f, cid, 48); lines.push(t); w.tell('turned', t, { who: [id], big: true }); }
      else if (roll < .18) { out(); const to = sendHome(w, id), t = L.escapes(id, cid, to); lines.push(t); w.tell('freed', t, { who: [id], castle: to, big: true }); }
    } else if (long >= 300) {
      if (agrees(s, id, c.f, 8)) { out(); joinForce(w, id, c.f, cid, 50); w.tell('war', L.aiRecruits(id, c.f), { who: [id], castle: cid, far: afar(s, cid) && !renowned(s, id) }); }
      else if (roll < .5) { out(); sendHome(w, id); }
    }
  }
  return lines;
}
// 1월에 옥의 장수를 설득한다. 돈이 있으면 예물을 마련한다.
export function persuade(w, by, pol, id, castle) {
  const s = w.s, o = s.officers[id], c = s.castles[castle], gift = c.gold >= T.GIFT_GOLD;
  if (gift) c.gold -= T.GIFT_GOLD;
  o.soft = Math.min(40, o.soft + T.SOFT + pol * T.SOFT_POL + (gift ? T.SOFT_GIFT : 0));
  if (agrees(s, id)) {
    const h = heart(s, id), text = L.persuaded(s, by, id);
    c.jailed = c.jailed.filter(x => x !== id); const more = joinForce(w, id, s.player, castle, clamp(Math.round(T.JOIN_LO + (h.v - 45) * .5), T.JOIN_LO, T.JOIN_HI)); s.tally.recruited++;
    return { ok: true, text: text + more };
  }
  o.no = s.year;
  return { ok: false, text: L.notPersuaded(s, by, id, feelingOf(s, id)) };
}
