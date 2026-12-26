// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 천하(World)를 화면이 쓰기 좋은 모양으로 읽는다. 화면은 world.s를 직접 뒤지지 않고 되도록 여기를 거친다.
import { OFFICER, TROOP, HABIT } from '../data/officers.js';
import { FOOT } from '../data/growth.js';
import { kitName } from '../data/kits.js';
import { FACTIONS, CASTLE, CASTLES, ROADS, TERRAIN } from '../data/world.js';
import { SKILLS } from '../data/skills.js';
import { BOOK, bookTitle, troopOf as kindOf } from '../data/books.js';
import { ITEM, LORD, isLord, isSworn, badgesOf, nextSkill, statsOf, menCap as capOf, favorOf, grudgeOf } from '../world/people.js';
import { NEAR, roadZones, siegeZones, castlesOf, gatesOf, isFront, tieOf as pactOf } from '../world/map.js';
import { JOBS, restless, growOf } from '../world/january.js';
import { fieldOdds } from '../world/judge.js';
import { outlook } from '../world/advice.js';
import { grateful } from '../world/war.js';
import { quality, typeMul } from '../world/quick.js';
import { T } from '../world/const.js';
import { estRecruit } from '../world/lines.js';
import { josa, comma } from './kit.js';
import { growthOf, menText } from './arts.js';
export { growthOf };
import { LINES, sayOf } from './worldparts.js';

export { FOOT, JOBS, roadZones, isFront, isLord, favorOf, grudgeOf, nextSkill };
export const ESCORT = T.ESCORT, PARTY = T.PARTY, MEN_MIN = T.MEN_MIN;
const n = id => OFFICER[id].name, c = id => CASTLE[id].name;

// ── 성과 장수 ──
export const mine = (w, id) => w.s.castles[id]?.f === w.s.player;
export const officer = (w, id) => w.s.officers[id], OURS = ['ok', 'march', 'envoy'];      // 군주를 섬기는 장수가 있을 수 있는 곳: 성, 군대, 사신 길
export const menCap = (w, id) => capOf(w.s.officers[id]), stats = (w, id) => statsOf(w.s, id);
export function totals(w) {
  const s = w.s, r = { castles: 0, gold: 0, men: 0, officers: 0 };
  for (const [id, x] of Object.entries(s.castles)) if (x.f === s.player) { if (!isGate(id)) r.castles++; r.gold += x.gold; r.men += x.troops; }
  for (const a of s.armies) if (a.f === s.player) { r.men += a.troops; r.gold += a.gold || 0; }
  for (const o of Object.values(s.officers)) if (o.f === s.player && OURS.includes(o.state)) r.officers++;
  return r;
}
export const power = (w, id) => { const o = OFFICER[id]; return Math.max(o.str, o.int) + o.lead * .6 + (o.famous ? 30 : 0) + (w.s.officers[id]?.lv || 0) + (isLord(id) ? 200 : 0); };
export const here = (w, id) => w.s.castles[id].officers.filter(x => w.s.officers[x]?.state === 'ok').sort((a, b) => power(w, b) - power(w, a));
export const held = (w, id) => w.s.castles[id].jailed || [];
export const jailedMine = (w, id) => mine(w, id) ? [] : held(w, id).filter(x => w.s.officers[x]?.f === w.s.player);
export const near = (w, id) => NEAR[id].map(x => ({ ...x, mine: mine(w, x.id) })).sort((a, b) => a.mine - b.mine || a.days - b.days);
// ── 사는 사람, 주인 없는 성, 관문, 이웃과의 사이 ── 규칙(world)이 주지 않는 판이면 예전과 같은 답을 낸다
export const isGate = id => !!CASTLE[id]?.gate, towns = () => CASTLES.filter(x => !x.gate);      // 관문에는 사람도 금도 없고, 천하통일에도 세지 않는다
export const folkOf = (w, id) => (isGate(id) ? null : w.popOf?.(id) || null), sizeOf = (w, id) => folkOf(w, id)?.size ?? (CASTLE[id]?.big ? 2 : 0), sizeName = (w, id) => (isGate(id) ? '관문' : folkOf(w, id)?.name || (CASTLE[id]?.big ? '큰 성' : '작은 성'));
// 주인 없는 성을 장수 없이 지키는 성 사람의 수. openTo는 지키는 사람이 아무도 없어 닿기만 하면 얻는 곳인지, attackOf는 거기서 할 일의 이름
export const townOf = (w, id) => { const v = w.s.castles[id]; return v.f == null && !isGate(id) ? v.troops : 0; }, openTo = (w, id) => !here(w, id).length && !townOf(w, id), attackOf = (w, id) => (isGate(id) && openTo(w, id) ? '차지' : '공격');
// 그곳이 누구의 무엇인지 한마디: 우리 성, 유표군, 주인 없는 성, 동탁군의 관문, 빈 관문
export const whose = (w, id) => { const f = w.s.castles[id].f, g = isGate(id); return f === w.s.player ? (g ? '우리 관문' : '우리 성') : FACTIONS[f] ? FACTIONS[f].name + (g ? '의 관문' : '') : g ? '빈 관문' : '주인 없는 성'; };
// 그 군주와 우리 사이(world.lord). 우리 자신이거나 주인이 없거나 외교가 없는 판이면 null
export const lordOf = (w, f) => (f && f !== w.s.player && w.lord ? w.lord(f) || null : null);
// 길 위의 우리 사신들. homeOf는 떠난 성
export const envoys = w => w.envoys?.() || [], homeOf = e => (e.stage === 'go' ? e.path?.[0] : e.path?.at(-1));
export const force = (w, id) => here(w, id).slice(0, 5).reduce((k, x) => k + power(w, x), 0) + Math.min(1200, w.s.castles[id].troops) * .3;
// 성마다 저절로 느는 병사는 한 명도 안 되는 달이 있어서, 앞으로 열두 달을 더해 금과 같이 한 해의 수로 보여 준다
const yearMen = (w, id) => { let n = 0; for (let k = 0; k < 12; k++) n += growOf({ ...w.s, day: w.s.day + 30 * k }, id); return n; };
export const income = (w, id) => ({ gold: w.incomeOf(id), men: yearMen(w, id) });
// 이 성에서 떠날 수 있는지. how 'attack'은 치러 나가기(모두 지쳐 있으면 안 된다), 'move'는 우리 성으로 옮기기, 빼면 어느 쪽이든
export function canLeave(w, id, how) {
  if (!here(w, id).length) return { ok: false, why: '성에 장수 없음' }; const l = goalsFrom(w, id).filter(r => !how || r.kind === how);
  return l.find(r => r.ok) || l[0] || { ok: false, why: how === 'move' ? '옮겨 갈 다른 우리 성 없음' : '갈 수 있는 성 없음' };
}
// 장수의 체력 { k 0~1, hp, hpMax, ready 치러 나설 수 있는지, days 나설 수 있을 때까지, full 가득 찰 때까지 }
const WELL = { k: 1, ready: true, days: 0, full: 0 }; export const vigorOf = (w, id) => { try { return w.vigorOf?.(id) || WELL; } catch { return WELL; } };
// 나설 수는 있어도 이만큼 지쳤으면 눈에 띄게 약하다(비슷한 적장과 붙으면 체력 80%는 열에 네다섯, 70%는 셋, 60%는 둘이 이긴다)
export const WORN = .8;
// 지금 치러 나설 수 있는 장수와 쉬어야 하는 장수(먼저 나을 사람부터)
export const ready = (w, id) => here(w, id).filter(x => vigorOf(w, x).ready), weary = (w, id) => here(w, id).filter(x => !vigorOf(w, x).ready).sort((a, b) => vigorOf(w, a).days - vigorOf(w, b).days);
// 내 성들. 군주가 있는 성부터, 장수가 많은 차례로
export const myCastles = w => castlesOf(w.s, w.s.player).sort((a, b) => { const v = x => { const l = w.s.castles[x].officers; return (l.includes(LORD[w.s.player]) ? 100 : 0) + l.length; }; return v(b) - v(a); });
const STATE = { ok: '성에 있음', march: '길 위에 있음', envoy: '사신으로 떠남', captive: '갇혀 있음', dead: '세상을 떠남', free: '떠돌이', hidden: '아직 만나지 못함' };
export const stateOf = (w, id) => { const o = w.s.officers[id]; return { key: o.state, name: STATE[o.state] || '' }; };
export const favSeats = (w, id) => [0, 1].filter(k => w.s.fav?.[k]?.includes(id));
// few: 작은 얼굴에는 하나만. 우리 편끼리의 의형제는 늘 같은 말이라 뺀다
export function seals(w, id, few) { const b = badgesOf(w.s, id).map(x => x.kind), o = b.filter(k => k !== 'sworn'); if (favSeats(w, id).length) o.push('fav'); else if (w.s.wish?.includes(id)) o.push('wish'); if (b.includes('sworn') && !(few && w.s.officers[id].f === w.s.player)) o.push('sworn'); return [...new Set(o)].slice(0, few ? 1 : 2); }
export const itemPower = it => [it.str && `무력 +${it.str}`, it.lead && `통솔 +${it.lead}`, it.int && `지력 +${it.int}`, it.skill && `무장기 넓이 +${Math.round((it.skill - 1) * 100)}%`, it.hp && `체력 +${Math.round((it.hp - 1) * 100)}%`, it.speed && `빠르기 +${Math.round((it.speed - 1) * 100)}%`].filter(Boolean).join(', ');
const STEP = ['안 배움', '', '강화'];
// 이끄는 병사의 종류. 병부를 받은 장수는 처음과 다르다
export const troopOf = (w, id) => kindOf(id, w?.s?.officers?.[id]);
export function personTip(w, id) {
  const d = OFFICER[id], o = w.s.officers[id], v = stats(w, id), hb = HABIT[d.habit], foe = o.f !== w.s.player, vg = OURS.includes(o.state) ? vigorOf(w, id) : null, g = growthOf(w, id);
  return `<b>${d.name}</b>${d.zi ? ` ${d.zi}` : ''}, 레벨 ${o.lv}<br>무력 ${v.str}, 통솔 ${v.lead}, 지력 ${v.int}, 정치 ${v.pol}<br>이끌 수 있는 병사: ${menText(g)}${vg ? `<br>체력 ${Math.max(1, Math.round(vg.k * 100))}%${vg.ready ? '' : `, 지침. ${vg.days}일 뒤 출진 가능`}` : ''}<br>무장기(${kitName(id)}): ${g.skills.map((k, i) => SKILLS[k].name + (g.free || !STEP[g.arts[i]] ? '' : `(${STEP[g.arts[i]].replace(' ', '\u00a0')})`)).join(', ')}${o.book ? `<br>읽은 책: ${bookTitle(o.book.id)}` : ''}${g.mine && g.can ? `<br>찍을 무장기 포인트 ${g.points}개` : ''}${(o.items || []).length ? `<br>보물: ${o.items.map(k => ITEM[k].name).join(', ')}` : ''}${hb && foe ? `<br>${hb.name}: ${hb.desc}` : ''}${(o.marks || []).filter(m => m.me).map(m => `<br>${m.kind === 'favor' ? '은혜' : '원한'}: ${m.year}년, ${m.why}`).join('')}`;
}
export const feel = (w, id) => w.feeling(id);
// 두 사람 사이를 한마디로
export const tieOf = (s, id, x) => (isSworn(id, x) ? '의형제' : LORD[s.officers[id].f] === x ? '주군' : LORD[s.officers[x].f] === id ? '신하' : '가까운 사이');
// 이 성에 머무는 떠돌이 장수(이름이 이미 알려진 사람만, 숨은 인재는 빼고). 이름난 사람부터
export const roaming = (w, id) => Object.keys(w.s.officers).filter(x => w.s.officers[x].state === 'free' && w.s.officers[x].at === id).sort((a, b) => power(w, b) - power(w, a));
// 이번 1월에 들려온 큰 소문: 떠돌이가 된 장수, 원한을 품은 장수. 이름난 사람부터 셋까지 [{ id, text, here }]. here는 그 장수가 머무는 우리 성
export const rumors = w => { try { return w.rumors() || []; } catch (e) { console.warn(e); return []; } };
// 충성이 낮아 1월에 떠날지도 모르는 우리 장수(절개가 굳은 사람과 의형제는 떠나지 않는다. 규칙과 편지가 같은 것을 부른다)
export const leaving = (w, id) => restless(w.s).includes(id);

// ── 갈 길 ──
// 권하는 말(누구를, 어디로, 어떻게)은 쉬움에서만 한다. 쳐들어오는 적의 소식은 언제나 알린다
export const advice = w => (w.advice ? !!w.advice() : w.difficulty === 0);
const daysOf = (a, b) => NEAR[a]?.find(x => x.id === b)?.days || 0;
// 군대가 가는 마지막 성과 거기 닿는 날. a.to와 a.day1은 지금 걷는 길의 끝이라 지나가는 성일 수 있다
export const goalOf = a => a.path?.at(-1) ?? a.to;
export const dayEnd = a => { let d = a.day1; const p = a.path || []; for (let k = (a.leg || 0) + 1; k < p.length - 1; k++) d += daysOf(p[k], p[k + 1]); return d; };
// 지금 등지고 걷는 성부터 마지막 성까지
export const pathOf = a => (a.path?.length > 1 ? a.path.slice(a.leg || 0) : [a.from, a.to]);
// from(우리 성)이나 army(우리 군대)에서 to까지: { ok, why, path, legs 길마다 날수, days, kind 'move'|'attack', stop 먼저 얻어야 하는 성, full to까지의 온 길, tie, back 군대가 돌아서는지 }
export function routeTo(w, q) { const r = w.routeTo(q); return { ...r, legs: r.legs || r.path.slice(1).map((c, i) => daysOf(r.path[i], c)) }; }
// 길 위의 성마다 닿는 날수 { 성id: 날수 }
export const milesOf = r => { let d = 0; return Object.fromEntries(r.path.slice(1).map((c, i) => [c, d += r.legs[i]])); };
// 길 위의 군대가 지금부터 갈 길. routeTo와 같은 모양
export function routeOf(w, a) { const path = pathOf(a), legs = path.slice(1).map((c, i) => (i ? daysOf(path[i], c) : Math.max(0, a.day1 - w.s.day))); return { ok: true, why: '', path, legs, days: Math.max(0, dayEnd(a) - w.s.day), kind: mine(w, path.at(-1)) ? 'move' : 'attack', stop: null, back: false }; }
// 이 성(id 또는 { from })이나 군대({ army })에서 곧장 갈 수 있는 모든 성(남의 성을 먼저 얻지 않아도 되는 곳) [{ id, days, kind, path, … }], 가까운 차례
export const goalsFrom = (w, q) => { const o = typeof q === 'string' ? { from: q } : q; return CASTLES.filter(x => x.id !== o.from).map(x => ({ id: x.id, ...routeTo(w, { ...o, to: x.id }) })).filter(r => r.path.length > 1 && !r.stop).sort((a, b) => a.days - b.days); };
// 우리 장수가 머무는 곳: 성, 그리고 우리 관문
const seats = w => [...castlesOf(w.s, w.s.player), ...gatesOf(w.s, w.s.player)];
// 우리 성마다 이 성으로 오는 길 [{ …routeTo, from }]: 곧장 갈 수 있고, 나설 장수가 있고, 가까운 차례. 관문에서도 나설 수 있지만 문이 비므로 성 다음에 둔다. wayFrom은 그 첫째
export const waysTo = (w, to) => seats(w).filter(c => c !== to).map(from => ({ ...routeTo(w, { from, to }), from })).filter(r => r.path.length > 1).sort((a, b) => !!a.stop - !!b.stop || b.ok - a.ok || isGate(a.from) - isGate(b.from) || a.days - b.days), wayFrom = (w, to) => waysTo(w, to)[0] || null;

// ── 물러나는 적 쫓기 ──
// from(우리 성)이나 army(우리 군대)에서 물러나는 적 prey를 따라잡는 길. routeTo와 같은 모양에 meet { x, b, t: x에서 b까지의 어디쯤 }, who 나설 수 있는 장수. 따라잡지 못하면 meet이 없다. 쫓는 규칙이 없는 판이면 null
export function chaseTo(w, q) { let r = null; try { r = w.routeTo(q); } catch { return null; } if (!r?.meet && !/따라잡/.test(r?.why || '')) return null; const m = r.meet; return { ...r, path: !m ? [] : r.path?.length > 1 ? r.path : [m.x, m.b], legs: r.legs || [], kind: 'attack', prey: q.prey }; }
export const beaten = w => w.s.armies.filter(a => a.kind === 'retreat' && a.f !== w.s.player), preyOf = (w, a) => (a?.prey ? w.s.armies.find(x => x.id === a.prey) || null : null);
// 그 군대를 쫓을 수 있는 우리 성과 관문 [{ …chaseTo, from }]. 빨리 따라잡는 차례
export const huntersOf = (w, prey) => seats(w).map(from => ({ ...chaseTo(w, { from, prey }), from })).filter(r => r.prey).sort((a, b) => !!b.meet - !!a.meet || b.ok - a.ok || a.days - b.days);
// 쫓는 군대가 물러나는 군대를 따라잡는 날 | 0 모름. 우리를 쫓는 적은 같은 길에 들어선 뒤에만 안다
export function grabOf(w, a) {
  const p = preyOf(w, a), s = w.s; if (!p) return 0; if (a.f === s.player) { const r = chaseTo(w, { army: a.id, prey: a.prey }); return r?.meet ? s.day + r.days : 0; }
  if (a.road !== p.road || a.from !== p.from) return 0; const at = (x, t) => (t - x.day0) / Math.max(1, x.day1 - x.day0); for (let t = s.day; t <= Math.min(a.day1, p.day1); t++) if (at(a, t) >= at(p, t)) return t; return 0;
}
// 우리 군대를 쫓아오는 적
export const hunting = w => w.s.armies.filter(a => a.f !== w.s.player && preyOf(w, a)?.f === w.s.player);
// 쫓을 사람: 센 차례로 늘려 가다가 이길 만해지면 멈춘다
export function adviseChase(w, ids, from, foe) { const have = w.s.castles[from].troops; let best = null; for (let n = 1; n <= Math.min(PARTY, ids.length); n++) { const L = ids.slice(0, n), m = {}; let left = have; for (const id of L) { m[id] = Math.min(menCap(w, id), left); left -= m[id]; } if (L.some(id => m[id] < MEN_MIN)) break; best = { officers: L, troops: have - left }; if ((fieldView(w, L, m, foe).level ?? 0) >= 3) break; } return best; }
// 글 여러 토막을 한 단락으로. 마침표가 없는 토막에는 붙인다
export const dots = l => l.filter(Boolean).map(t => (/[.!?…]["'”’)]?$/.test(t) ? t : t + '.')).join(' ');
// 싸우지 않기로 한 군주를 치기 전에 한 번 더 묻는 말
export const tieAsk = tie => ({ title: tie.confirm[0], text: dots(tie.confirm.slice(1)) });
// 적장의 버릇. 버릇의 빈틈은 도움말이라 쉬움에서만 알려 준다
export const habitTip = (w, id) => { const k = HABIT[OFFICER[id].habit]; return k ? `<b>${k.name}</b> ${k.desc}` + (advice(w) ? `<br>맞서는 법: ${k.gap}` : '') : ''; };
// 병사 m명을 이끌면: '창병 130명 (말 탄 병사 30명)'. 앞의 100명은 걷고 그 위는 같은 무기를 들고 말을 탄다. 좁은 칸에는 말 탄 수만 riders로 적는다
export const riders = m => Math.max(0, m - FOOT), splitText = (id, m, w) => menText({ troop: troopOf(w, id), men: m, horse: riders(m) });

// ── 군대와 위협 ──
// 우리와 싸우지 않기로 한 군주의 군대는 위협이 아니다
export const threatens = (w, a) => a.f !== w.s.player && a.kind === 'attack' && !a.meet && !a.prey && mine(w, goalOf(a)) && !pactOf(w.s, w.s.player, a.f);
export const threats = w => w.s.armies.filter(a => threatens(w, a)).sort((a, b) => dayEnd(a) - dayEnd(b));
export const gathering = w => (w.invasions ? w.invasions() : w.threats()).filter(t => !t.army);
// 마중 나가면 만나는 날: 남은 길을 양쪽이 함께 줄인다
// 같은 길을 마주 오는 적이 있으면 { foe, day }: 누구와 언제 만나는지
export function meetOf(w, a) {
  let r = null; if (a.road < 0 || a.kind === 'retreat') return r; const A = Math.max(1, a.day1 - a.day0);
  for (const b of w.s.armies) { if (b.f === a.f || b.road !== a.road || b.from !== a.to || b.kind === 'retreat' || pactOf(w.s, a.f, b.f)) continue; const B = Math.max(1, b.day1 - b.day0), day = Math.max(w.s.day, Math.ceil((1 + a.day0 / A + b.day0 / B) / (1 / A + 1 / B) - 1e-6)); if (day <= Math.min(a.day1, b.day1) && (!r || day < r.day)) r = { foe: b, day }; }
  return r;
}
// 컴퓨터 군주가 우리 길을 막으려고 내보낸 부대(kind 'block')인지. 우리 성을 노리는 것이 아니다
export const blocksUs = (w, a) => a.kind === 'block' && w.s.armies.some(b => b.f === w.s.player && b.road === a.road && b.from === a.to && b.kind !== 'retreat');
export const meetDay = (w, a) => w.s.day + Math.max(1, Math.ceil((a.day1 - w.s.day) / 2));
export function warnings(w, ids, foes) {
  const o = [];
  for (const id of foes) for (const m of w.s.officers[id].marks || []) if (m.kind === 'grudge' && (m.me || ids.includes(m.to))) o.push({ kind: 'grudge', id, text: ids.includes(m.to) ? `${n(id)}, ${n(m.to)}에게 원한을 품음. 싸움이 시작되면 곧장 ${josa(n(m.to), '을/를')} 노림` : `${n(id)}, 우리에게 원한을 품어 더 사납게 싸움` });
  const kind = grateful(w.s, foes)[0]; if (kind) o.push({ kind: 'favor', id: kind, text: `${n(kind)}, 입은 은혜가 있어 이번 한 번은 비켜 줌` });      // 한 싸움에 한 명만 비켜 준다
  for (const id of ids) { const k = favSeats(w, id); if (k.length) o.push({ kind: 'fav', id, text: `아끼는 장수 ${n(id)} 함께 감. 쓰러지면 사로잡힐 수 있음` }); }
  return o;
}
// 길에서 마주 싸울 때의 어림. 이길 가망은 쉬움에서만 말한다. m은 { 장수: 병사 }나 병사 수
export const fieldView = (w, ids, m, a) => (advice(w) ? outlook(w.s, fieldOdds(w.s, { ids, men: m }, { ids: a.officers, men: a.men || a.troops })) : { p: null, level: null, text: '' });
// 장수를 옮길 때의 추천(쉬움에서만 부른다): 보낼 장수의 목록. 곁에 troops(데려갈 병사)나, 보내지 않는 편이 좋으면 그 까닭(reason)이 붙는다.
// 전선의 성에는 셋을, 뒤쪽 성에는 하나를 남긴다. 적이 오고 있으면 아무도 빼지 않고, 전선에서 뒤쪽 성으로는 지친 장수만 쉬러 보낸다
export function adviseMove(w, from, to) {
  const all = here(w, from), l = all.filter(x => !isLord(x)).concat(all.filter(isLord)), front = isFront(w.s, from), room = Math.min(4, l.length - (front ? 3 : 1)), no = reason => Object.assign([], { reason });
  if (threats(w).some(a => goalOf(a) === from)) return no(`적이 이 ${isGate(from) ? '관문' : '성'}으로 오는 중. 모두 남아 지키는 편이 나음`);
  if (room < 1) return no(front ? `${josa(c(from), '은/는')} 적과 맞닿아 지킬 장수가 모자람. 옮기지 않는 편이 나음` : `이 ${isGate(from) ? '관문' : '성'}을 맡을 장수 한 명은 남아야 함`);
  if (front && to && !isFront(w.s, to)) { const tired = weary(w, from).filter(x => !isLord(x)).reverse().slice(0, room); return tired.length ? Object.assign(tired, { troops: 0 }) : no('앞을 지키는 장수를 뒤로 뺄 까닭이 없음'); }
  const go = l.slice(0, room); return Object.assign(go, { troops: Math.max(0, Math.min(go.reduce((k, x) => k + menCap(w, x), 0), w.s.castles[from].troops - (front ? 600 : 100))) });
}

// ── 지금 할 만한 일 ──
// { text, go: 단추 글, act } act는 world.hints()의 것 그대로
const GO = { march: '출진 준비', move: '장수 옮기기', help: '도우러 보내기', meet: '마중 나가기', gift: '장수첩 열기', wait: '성 보기', recall: '군대 보기', visit: '융중 보기' };
export function hint(w) { let x = null; if (advice(w)) try { x = w.hints(); } catch (e) { console.warn(e); } if (!x?.text) return null; const a = x.act; return { text: x.text, act: a && (a.kind !== 'wait' || a.castle) ? a : null, go: a ? GO[a.kind] || '보기' : '' }; }

// ── 일어난 일을 편지로: { level:'stop'|'note', title, text, more, who, castle, army, stamp, tone, sound, done, yes, must, answers } ──
export function eventView(w, ev) {
  const s = w.s, F = f => FACTIONS[f]?.name || '떠돌이', lead = a => a?.officers?.[0];
  switch (ev.t) {
    case 'january': return { level: 'stop', title: `${s.year}년 새해`, text: LINES?.januaryOf?.(s.year) || '장수마다 올해 할 일을 맡길 때.', more: [ev.income ? `새해 수입 ${comma(ev.income)}냥` : null, ...(ev.lines || [])], who: [LORD[s.player]], sound: 'gong', done: { t: 'january' }, yes: '올해 할 일 맡기기', must: true };
    case 'warn': {
      const a = ev.army && s.armies.find(x => x.id === ev.army), who = lead(ev) || lead(a) || LORD[ev.f], ans = w.answers(ev).filter(x => ev.stage !== 'meet' || x.kind === 'recall');   // 길이 막혔으면 되돌리거나, 그대로 나아가거나
      return { level: 'stop', tone: 'bad', who: [who], castle: /meet|hunt/.test(ev.stage) ? null : ev.to, army: a?.id, text: ev.text, title: ev.stage === 'muster' ? `${F(ev.f)}, ${josa(c(ev.to), '을/를')} 노림` : ev.stage === 'meet' ? `${F(ev.f)}, 우리 길을 막으러 나옴` : ev.stage === 'hunt' ? `${n(who)}, 물러나는 우리 군대를 쫓아옴` : `${n(who)}, ${josa(c(ev.to), '으로/로')} 쳐들어옴`, answers: ans, yes: ev.stage === 'meet' ? '그대로 나아가기' : null, resume: true };
    }
    case 'battle': return { level: 'stop', title: ev.name, text: battleText(w, ev), more: ev.favor ? [ev.favor.text] : [], who: battleLeads(w, ev), versus: true, castle: ev.castle, tone: 'bad', sound: 'drum-big', done: { t: 'battle', ev }, yes: '싸움 준비하기', must: true, first: ['battle', ...(ev.kind === 'siege' ? [isGate(ev.castle) ? (ev.attacker ? 'keep' : 'pass') : ev.attacker ? 'defend' : townOf(w, ev.castle) ? 'town' : 'siege'] : [])] };
    case 'favor': return { level: 'stop', title: ev.how === 'open' ? `${n(ev.id)}, 성문을 엶` : `${n(ev.id)}, 군대를 돌림`, text: ev.text, who: [ev.id, ev.to], say: sayOf(ev.id, 'favor'), stamp: '은혜', tone: 'good', sound: 'seal', resume: true };
    case 'take': return { level: 'stop', title: `${c(ev.castle)} 점령`, text: ev.text, more: freedText(ev), castle: ev.castle, tone: 'good', sound: 'crowd-cheer', scene: 'castlefall', first: [isGate(ev.castle) ? 'gate' : 'castle'] };
    case 'lose': return { level: 'stop', title: `${josa(c(ev.castle), '을/를')} 빼앗김`, text: ev.text, castle: ev.castle, tone: 'bad', sound: 'lose', scene: 'defeat' };
    case 'fall': return { level: 'stop', title: `${F(ev.f)} 멸망`, text: ev.by === s.player ? `${n(LORD[ev.f])}의 마지막 성에 우리 깃발이 오름` : `${josa(F(ev.by), '이/가')} ${n(LORD[ev.f])}의 마지막 성을 빼앗음`, say: sayOf(LORD[ev.f], 'lose'), more: ['남은 장수들은 뿔뿔이 흩어짐. 1월에 수색을 맡기면 우리 성에서 만날 수 있음'], who: [LORD[ev.f]], castle: ev.castle, tone: ev.by === s.player ? 'good' : null, sound: 'gong', resume: true };
    case 'won': case 'lost': return { level: 'stop', title: ev.t === 'won' ? '천하통일' : '마지막 성을 잃음', text: ev.t === 'won' ? `성 ${towns().length}곳에 모두 ${n(LORD[s.player]) + '의'} 깃발이 오름` : '마지막 깃발이 내려옴. 여기까지 온 길은 남음', say: sayOf(LORD[s.player], ev.t === 'won' ? 'win' : 'lose'), who: [LORD[s.player]], sound: ev.t === 'won' ? 'crowd-cheer' : 'lose', tone: ev.t === 'won' ? 'good' : 'bad', done: { t: 'end' }, yes: ev.t === 'won' ? '이야기의 끝 보기' : '돌아보기', must: true };
    // 가는 사이에 앞길의 성을 남이 차지하면 우리 군대는 그 앞 성에서 멈춘다(halt). 어디로 갈지 새로 정해야 하므로 시간을 멈추고 알린다
    case 'arrive': case 'back': return ev.halt ? { level: 'stop', title: `${n(ev.officers[0])}의 군대, ${c(ev.castle)}에서 멈춤`, text: ev.text, who: [ev.officers[0]], castle: ev.castle, resume: true } : { level: 'note', text: ev.text, tone: ev.t === 'arrive' ? 'good' : '' };
    // 길에서 이겼지만 모두 지친 우리 군대. 쉬움에서는 되돌리는 편이 나을 때만 편지로 묻고, 다른 난이도에서는 어림 없이 늘 묻는다
    case 'weary': return !advice(w) || ev.p < .5 ? { level: 'stop', title: `${n(ev.officers[0])}의 군대, 지침`, text: ev.text, who: [ev.officers[0]], army: ev.army, answers: w.answers(ev).filter(x => x.kind === 'recall'), yes: '그대로 나아가기', resume: true } : { level: 'note', text: ev.text, tone: '' };
    case 'grown': case 'gift': return { level: 'note', text: ev.text, tone: 'good' };      // gift 다른 군주가 금을 보내옴
    case 'help': case 'calm': case 'rumor': case 'lore': case 'missed': return { level: 'note', text: ev.text, tone: '' };
  }
  return null;
}
const freedText = ev => (ev.freed || []).map(id => `갇혀 있던 ${josa(n(id), '을/를')} 구해 냄`);
// 군대를 부르는 이름. 우리 군대와 싸우러 가는 군대는 이끄는 장수를, 물러나거나 옮겨 가는 무리는 군주나 가장 이름난 장수를 앞에 세우고 몇 명인지 적는다
export const headOf = (w, a) => (a.kind === 'attack' || a.meet || a.f === w.s.player ? a.officers[0] : [...a.officers].sort((x, y) => power(w, y) - power(w, x))[0]);
export const partyName = (w, a) => n(headOf(w, a)) + (a.kind === 'attack' || a.meet || a.officers.length < 2 ? '' : ` 외 ${a.officers.length - 1}명`);
// 나서는 적장들. 군대를 이끄는 사람이 나서면 맨 앞에, 아니면 가장 이름난 사람을 맨 앞에 세운다. 편지, 제목, 첫 얼굴이 모두 이 사람을 부른다
export function foeLine(w, ev, set = w.battleSetup(ev)) { const head = w.s.armies.find(x => x.id === ev.armies[1])?.officers[0]; return set.sides[1].officers.map(o => o.id).sort((a, b) => (b === head) - (a === head) || power(w, b) - power(w, a)); }
export function battleText(w, ev, set) { const head = w.s.armies.find(x => x.id === ev.armies[1])?.officers[0], cap = foeLine(w, ev, set)[0]; return head && cap && head !== cap ? ev.text.replace(`${josa(n(head), '이/가')} 이끄는`, `${josa(n(cap), '이/가')} 이끄는`) : ev.text; }
// 싸움에 나온 두 쪽의 대장
export function battleLeads(w, ev) { const s = w.s, a = s.armies.find(x => x.id === ev.armies[0]); let foe = null; try { foe = foeLine(w, ev)[0]; } catch (e) { console.warn(e); } return [a ? a.officers[0] : ev.castle ? here(w, ev.castle)[0] : null, foe || s.armies.find(x => x.id === ev.armies[1])?.officers[0] || (ev.castle ? here(w, ev.castle)[0] : null)].filter(Boolean); }

// ── 싸우기 전 ──
// 결과 화면도 같은 땅을 그릴 수 있게 회의에서 본 구역을 기억해 둔다. 없으면 길에서 다시 읽는다
const seenZones = { id: null, zones: null }; export const keepZones = (ev, zones) => { seenZones.id = ev.id; seenZones.zones = zones; };
export function zonesFor(w, ev) { if (seenZones.zones && seenZones.id === ev.id) return seenZones.zones; const z = w.zones?.(ev); if (z) return z; if (ev.kind === 'siege') return siegeZones(ev.attacker); const a = w.s.armies.find(x => x.id === ev.armies[0]); return roadZones(ev.road, a ? (a.kind === 'attack' ? a.from : a.to) : ROADS[ev.road].a); }
export const oddsOf = (w, p) => outlook(w.s, p);
// 이길 가망의 까닭. 전투 계산이 까닭을 함께 주지 않을 때 쓴다. 무게가 큰 것부터 셋까지
export function reasonsOf(set) {
  const [a, b] = set.sides, o = [], add = (v, t) => { if (Math.abs(v) > .05) o.push([Math.abs(v), t, v > 0]); }, crowd = !b.officers.length && b.mobs?.length ? b.mobs.reduce((x, y) => x + y.n, 0) : 0, sum = s => s.troops.reduce((x, y) => x + y, 0) + (s.reserve || 0), avg = l => l.reduce((x, y) => x + y, 0) / (l.length || 1), z = set.zones[2], g = TERRAIN[z.terrain], at = g.name + (z.terrain === 'gate' ? ' 앞 다리에서는' : '에서는');
  if (crowd) add(1.6, '성을 지키는 장수가 없음'); const m = Math.log(Math.max(1, sum(a)) / Math.max(1, sum(b) + crowd)); if (Math.abs(m) > .18) add(m * 1.2, m > 0 ? '병사가 적보다 많음' : '병사가 적보다 모자람');
  const q = crowd ? 0 : Math.log(avg(a.officers.map(quality)) / avg(b.officers.map(quality))); if (Math.abs(q) > .06) add(q * 2, q > 0 ? '우리 장수들이 더 뛰어남' : '적장들이 더 뛰어남');
  const more = crowd ? 0 : a.officers.length - b.officers.length; if (more) add(more * .5, more > 0 ? '나설 장수가 적보다 많음' : '나설 장수가 적보다 적음');
  const kind = avg(a.officers.map(x => avg(b.officers.map(y => Math.log(typeMul(x.troop, y.troop)))))), best = [...a.officers].sort((x, y) => avg(b.officers.map(k => typeMul(y.troop, k.troop))) - avg(b.officers.map(k => typeMul(x.troop, k.troop))))[kind > 0 ? 0 : a.officers.length - 1]; if (Math.abs(kind) > .025 && best) add(kind * 4, kind > 0 ? `${n(best.id)}의 ${TROOP[best.troop].name}에게 약한 적이 많음` : `${n(best.id)}의 ${TROOP[best.troop].name}에게 강한 적이 많음`);
  if (g.good) { const c = l => l.filter(x => x.troop === g.good).length, d = c(a.officers) - c(b.officers); if (d) add(d * .16, `${at} ${josa(TROOP[g.good].name, '이/가')} 유리한데 ${d > 0 ? '우리 쪽이' : '적이'} 더 많음`); }
  if (z.terrain === 'ford' && a.troops[0] > FOOT) add(-.3 * riders(a.troops[0]) / a.troops[0], '여울에서 말 탄 병사가 느려짐'); if (z.up != null) add(z.up ? -.22 : .22, z.up ? '적이 언덕 위에서 기다림' : '우리가 언덕 위에 섬');
  if (set.kind === 'siege') add(set.attacker ? .28 : -.28, set.attacker ? '성벽에서 화살을 쏘아 도움' : '성벽 위에서 화살이 날아옴');
  for (const x of b.officers) if (x.target) { add(-.2, `${josa(n(x.id), '이/가')} ${josa(n(x.target), '을/를')} 노리고 달려듦`); break; } return o.sort((x, y) => y[0] - x[0]).slice(0, 3).map(x => ({ text: x[1], good: x[2] }));
}
// 까닭 한 줄이 우리에게 좋은 것인지. 계산이 good을 함께 알려 주면 그대로 쓰고, 글만 오면 글에서 읽는다
export const helps = x => typeof x === 'object' && x.good != null ? !!x.good : (t => /적의? .*(느려|막혀|막힘)|적이 .*약/.test(t) || !/^적|모자라|적(어요|음)|우리 .*(느려|막혀|막힘|약해)|노려요|노림|노리고|달려|화살이 (와|날아)/.test(t))(typeof x === 'string' ? x : x.text);

// ── 1월 ──
// 병사가 가득 차서 못 모으는 때는 규칙이 까닭을 비워 둔다
export const jobsAt = (w, id) => { const j = w.jobs(id); for (const x of j.list) if (!x.open && !x.why) x.why = x.id === 'recruit' ? '이 성에는 병사를 더 둘 수 없음' : '지금은 맡길 수 없음'; return j; }, assignJob = (w, id, job, castle, target) => w.assign(id, job, castle, target);
// 추천대로 맡긴다. 아직 일을 기다리는 장수가 있으면 그 사람들만 채우고, 손수 맡긴 일은 그대로 둔다. 모두 일이 있을 때만 전부 다시 나눈다. 돌려주는 값: 일이 바뀐 장수 수
// all은 성마다 읽어 둔 jobsAt이고, 끝나면 새로 읽은 것이 들어 있다. 한 성을 읽는 데 천분의 이 초쯤 걸려서 스무 성을 네 번씩 읽으면 화면이 멈칫한다
export function adviseJobs(w, list, all = {}) {
  const key = o => `${o.job}:${o.target || ''}`, was = {}, wait = []; let n = 0; for (const c of list) for (const o of (all[c] ||= jobsAt(w, c)).officers) { was[o.id] = key(o); if (!o.job) wait.push([c, o]); }
  if (!wait.length) for (const c of list) w.applySuggest(c); else for (const [c, o] of wait) if (!assignJob(w, o.id, o.suggest, c, o.suggestTarget).ok) assignJob(w, o.id, 'train', c);
  for (const c of list) { all[c] = jobsAt(w, c); for (const o of all[c].officers) if (was[o.id] !== key(o)) n++; } return n;
}
const nums = t => (String(t || '').match(/\d[\d,]*/g) || []).map(x => +x.replace(/,/g, ''));
// 이름패에 적을 짧은 기대
export function estShort(job, est) {
  const k = nums(est); switch (job) {
    case 'farm': return k.length ? `금 ${comma(k[0])}냥` : est; case 'recruit': return k.length ? `병사 ${comma(k[0])}명` : est; case 'train': return k.length ? `경험 ${comma(k[0])}` : est; case 'wall': return k.length ? `성벽 +${k[0]}` : '그대로';
    case 'search': return /책/.test(est) ? '책 찾기' : /인재/.test(est) ? '인재 찾기' : /보물/.test(est) ? '보물 찾기' : '금 구하기'; default: return '설득하기';
  }
}
// 한 성에서 같은 일을 맡은 사람들이 함께 내는 결과
export function estSum(w, castle, job, who) {
  if (!who.length) return ''; const st = w.s.castles[castle], k = who.map(o => nums(o.est[job])), sum = i => k.reduce((a, x) => a + (x[i] || 0), 0); if (who.length === 1) return who[0].est[job];
  if (job === 'farm') return `올해 금 ${comma(sum(0))}냥${sum(1) ? `, 내년부터 해마다 ${comma(sum(1))}냥 더` : ''}`;
  if (job === 'recruit') { // 설득에 쓸 선물을 빼고 셈하고, 금이 빠듯하면 어림으로 말한다(world/january.js의 expect와 같은 셈)
    const gifts = Object.values(w.s.officers).filter(o => o.at === castle && o.f === w.s.player && o.job?.job === 'persuade').length * T.GIFT_GOLD, want = Math.max(0, Math.min(sum(0), w.castle(castle).cap - st.troops)), purse = Math.floor(Math.max(0, st.gold - gifts) / T.PRICE), m = Math.min(want, purse); return m > 0 ? estRecruit(m, Math.round(m * T.PRICE), purse < want * 1.15) : who[0].est[job]; }
  if (job === 'wall') return sum(0) ? `성벽 +${Math.min(sum(0), 100 - Math.round(st.wall))}쯤` : who[0].est[job]; if (job === 'train') return '저마다 경험을 쌓고, 같은 성의 장수들도 조금 배움'; return who[0].est[job];
}
export const snapJan = w => ({ store: [...w.s.store], head: [...w.s.news].reverse().find(x => x.kind === 'year' && x.year === w.s.year)?.text || '' });
export function finishJan(w) { w.finishJanuary(); return w.s.report || []; }
// 1월의 결과를 크게 보여 줄 일과 짧게 적을 일로 나눈다. 레벨과 포인트는 january.js가 한 판에 모아 보여 준다
export function readJan(w, rep, was) {
  const fresh = [...w.s.store]; for (const x of was.store) { const i = fresh.indexOf(x); if (i >= 0) fresh.splice(i, 1); } const big = [];
  for (const r of rep) {
    const [a, b] = r.officers, base = { castle: r.castle, by: a, text: r.text };
    if (r.lore) big.push({ ...base, lore: r.lore, title: BOOK[r.lore] ? '비법서 발견' : '병부 발견' }); else if (r.job === 'search' && b && r.big) big.push({ ...base, who: b, title: '새 인재 발견' }); else if (r.job === 'search' && r.big) { const it = ITEM[fresh.shift()]; big.push(it ? { ...base, item: it, title: '보물 발견', note: `${it.name}: ${itemPower(it) || it.desc}` } : { ...base, who: a, title: '귀한 것 발견' }); }
    else if (r.job === 'persuade' && r.big) big.push({ ...base, who: b, title: '마음을 엶' }); else if (r.job === 'leave') big.push({ ...base, by: null, who: a, sad: true, title: '장수가 떠남' });
  }
  const groups = []; for (const r of rep) { let g = groups.find(x => x.castle === r.castle); if (!g) groups.push(g = { castle: r.castle, lines: [] }); g.lines.push(r); } return { big, groups, head: was.head };
}
