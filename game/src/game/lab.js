// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 전투 실험장: 화면(ui/lab.js)에서 고른 차림 v를 전투(setup)로 바꾸고, 결과를 한 줄로 적고, 글로 옮긴다. 싸움의 계산은 battle/lab.js
//   v = { map 어느 해의 자리와 보물로(data/world.js의 STARTS), land, up 언덕 위에 선 편, limit 초, level 난이도, runs, stay, free [우리, 적], safe [..], still [..], sides: [편, 편] }
//   편 = { kind: 'off' 장수 | 'mob' 병사들만, off: [장수 1~2], mob: [{ troop, n, act }] 1~2무리, mobLv, plan 설 진(battle/plan.js), tactic, atk, def }
//   장수 = { id, lv, men, troop, post 'front'|'rear', skills [4], arts [4], str, lead, int, hp, items, area [4], duel, cool, cost }     null이거나 없는 것은 그 장수의 그 레벨 값
import { OFFICER, TROOP } from '../data/officers.js';
import { ITEMS, SIEGE_ZONES, TERRAIN, FACTIONS, STARTS, useWorld } from '../data/world.js';
import { places } from '../world/small.js';
import { SKILLS, TACTICS } from '../data/skills.js';
import { cleanPlan, zoneOf } from '../battle/plan.js';
import { LV_MAX, menAt } from '../data/growth.js';
import { makeOff } from '../world/people.js';
import { T } from '../world/const.js';

export const MEN_MAX = 200, LIMIT = { min: 30, max: 300, fair: 125 }, RUNS = [10, 30, 100], ACT = { fight: '다가와 싸움', hold: '제자리에서 버팀', still: '서 있기만 함' };
export const LAND = { ...Object.fromEntries(['plain', 'hill', 'ford', 'forest', 'bridge'].map(t => [t, TERRAIN[t].name])), siege: '성 치기', hold: '성 지키기' };
export const LEVEL_NAME = ['쉬움', '보통', '어려움'], KEY = ['Q', 'W', 'E', 'R'], STEP = ['안 배움', '배움', '강화'];
const num = (x, a, b, d) => { const n = Number(x); return x !== null && x !== '' && x !== undefined && Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; }, int = (x, a, b, d) => { const n = num(x, a, b, d); return n == null ? n : Math.round(n); };

// ── 장수 하나
export const ownItems = id => places().filter(i => i.at === id).map(i => i.id);
export const freshOff = (id, lv = 20) => ({ id, lv });
// 아무것도 고치지 않았을 때의 값(레벨, 보물까지 셈한 Off)
export function plainOff(w) {
  const lv = int(w.lv, 1, LV_MAX, 20), s = { player: 'liu', officers: { [w.id]: { f: OFFICER[w.id].f || null, lv, xp: 0, loyal: 100, items: w.items ?? ownItems(w.id), marks: [] } } };
  return { ...makeOff(s, w.id), men: menAt(lv) };
}
// 전투에 나설 Off. 고친 값을 얹는다. 무력을 고치면 체력도 그만큼 따라간다(체력을 따로 적었으면 적은 대로)
export function offOf(w) {
  const o = plainOff(w), n = { ...o }; delete n.men;
  if (w.post) n.post = w.post; if (w.troop) { n.troop = w.troop; if (w.troop === 'bow') n.weapon ||= undefined; }
  n.skills = o.skills.map((k, i) => w.skills?.[i] || k); n.arts = o.arts.map((a, i) => w.arts?.[i] ?? a);
  for (const k of ['str', 'lead', 'int']) if (w[k] != null) n[k] = w[k];
  n.hpMax = w.hp != null ? w.hp : Math.max(1, Math.round(o.hpMax + (n.str - o.str) * T.HP_STR)); n.hp = n.hpMax;
  n.areaK = [0, 1, 2, 3].map(i => w.area?.[i] ?? 1); n.duelK = Array(4).fill(w.duel ?? 1); n.coolK = Array(4).fill(w.cool ?? 1); n.costK = Array(4).fill(w.cost ?? 1); return n;
}
export const menOf = w => w.men ?? menAt(w.lv);

// ── 차림을 다듬는다. 저장해 둔 것이나 붙여 넣은 글에서 온 것은 무엇이 들어 있을지 모른다
const flag2 = a => [!!a?.[0], !!a?.[1]], KIND = k => Object.keys(TROOP).includes(k);      // 예전에 적어 둔 기병은 그 장수의 병종으로, 기병 무리는 창병으로 읽는다
function tidyOff(w) {
  if (!w || !OFFICER[w.id]) return null; const o = { id: w.id, lv: int(w.lv, 1, LV_MAX, 20) }, put = (k, x) => { if (x != null) o[k] = x; };
  put('men', int(w.men, 0, MEN_MAX, null)); if (KIND(w.troop)) o.troop = w.troop; if (w.post === 'front' || w.post === 'rear') o.post = w.post; if (Array.isArray(w.skills) && w.skills.some(k => SKILLS[k])) o.skills = [0, 1, 2, 3].map(i => (SKILLS[w.skills[i]] ? w.skills[i] : null)); if (Array.isArray(w.arts) && w.arts.some(a => a != null)) o.arts = [0, 1, 2, 3].map(i => int(w.arts[i], 0, 2, null));
  put('str', int(w.str, 1, 150, null)); put('lead', int(w.lead, 1, 150, null)); put('int', int(w.int, 1, 150, null)); put('hp', int(w.hp, 1, 9999, null)); if (Array.isArray(w.items)) o.items = [...new Set(w.items)].filter(k => ITEMS.some(i => i.id === k)).slice(0, 3);
  if (Array.isArray(w.area) && w.area.some(a => num(a, .1, 9, 1) !== 1)) o.area = [0, 1, 2, 3].map(i => num(w.area[i], .1, 9, 1)); for (const [k, a, b] of [['duel', 0, 9], ['cool', .05, 9], ['cost', 0, 9]]) if (num(w[k], a, b, 1) !== 1) o[k] = num(w[k], a, b, 1); return o;
}
function tidySide(s, t) {
  const seen = new Set(), off = (Array.isArray(s?.off) ? s.off : []).map(tidyOff).filter(o => o && !seen.has(o.id) && seen.add(o.id)).slice(0, 2), mob = (Array.isArray(s?.mob) ? s.mob : []).filter(m => TROOP[m?.troop]).slice(0, 2).map(m => ({ troop: KIND(m.troop) ? m.troop : 'spear', n: int(m.n, 1, MEN_MAX, 100), act: ACT[m.act] ? m.act : 'fight' }));
  return { kind: s?.kind === 'mob' ? 'mob' : 'off', off: off.length ? off : [freshOff(t ? 'guanyu' : 'lvbu')], mob: mob.length ? mob : [{ troop: 'spear', n: 100, act: 'fight' }], mobLv: int(s?.mobLv, 1, LV_MAX, 10), plan: cleanPlan(s?.plan) || { style: 'base' }, tactic: TACTICS[s?.tactic] ? s.tactic : null, atk: num(s?.atk, 0, 9, 1), def: num(s?.def, .1, 9, 1) };
}
export function tidy(v) {
  const o = { land: LAND[v?.land] ? v.land : 'plain', map: STARTS.some(x => x.map === v?.map) ? v.map : (STARTS.find(x => x.map === 'wide') || STARTS[0]).map, up: v?.up === 1 ? 1 : 0, limit: int(v?.limit, LIMIT.min, LIMIT.max, LIMIT.fair), level: int(v?.level, 0, 2, 1), runs: RUNS.includes(v?.runs) ? v.runs : 30, stay: !!v?.stay, free: flag2(v?.free), safe: flag2(v?.safe), still: flag2(v?.still), sides: [0, 1].map(t => tidySide(v?.sides?.[t], t)) };
  const mine = new Set(o.sides[0].off.map(w => w.id)); o.sides[1].off = o.sides[1].off.filter(w => !mine.has(w.id)); if (!o.sides[1].off.length) o.sides[1].off = [freshOff(['guanyu', 'zhaoyun', 'lvbu'].find(id => !mine.has(id)))]; return o;      // 한 장수가 두 편에 서지 않는다
}
export const FIRST = () => tidy({ map: STARTS[0].map, sides: [{ kind: 'off', off: [freshOff('lvbu')] }, { kind: 'mob', mob: [{ troop: 'spear', n: 100, act: 'fight' }] }] });
export const copyOf = v => JSON.parse(JSON.stringify(v));
// 직접 싸우거나 지켜볼 수 있나. 화면에는 우리 장수가 한 명은 있어야 한다. 병사끼리의 싸움은 자동으로만 돌린다
export const playable = v => v.sides[0].kind === 'off';

// ── 전투로 ── 진을 그리는 데 드는 것: 싸울 땅, 그 편이 설 자리의 크기, 앞에서부터 이끄는 사람(장수나 무리)
export const placeOf = (v, t) => { const siege = v.land === 'siege' || v.land === 'hold', land = siege ? 'gate' : v.land, keep = siege && (v.land === 'hold') === !t; return { land, keep, zone: zoneOf(land, keep) }; };
export const whoOf = s => (s.kind === 'mob' ? s.mob.map((m, i) => ({ id: null, name: s.mob.length > 1 ? ['첫째 무리', '둘째 무리'][i] : '병사들', troop: m.troop, men: m.n })) : s.off.map(w => { const o = offOf(w); return { id: w.id, troop: o.troop, men: menOf(w), post: o.post }; }));
export function labSetup(v, seed = 1) {
  if (v.map) useWorld(v.map); const siege = v.land === 'siege' || v.land === 'hold', hold = v.land === 'hold', z = (terrain, up = null) => ({ terrain, up }), side = v.land === 'plain' ? 'hill' : 'plain';
  const zones = siege ? (hold ? [...SIEGE_ZONES].reverse() : SIEGE_ZONES).map(t => z(t)) : [z('plain'), side === 'hill' ? z('hill', 0) : z(side), v.land === 'hill' ? z('hill', v.up) : z(v.land), side === 'hill' ? z('hill', 1) : z(side), z('plain')];
  const f0 = force(v.sides[0]) || 'liu', f1 = (f => (f && f !== f0 ? f : f0 === 'cao' ? 'liu' : 'cao'))(force(v.sides[1]));
  const sides = v.sides.map((s, t) => { const off = s.kind === 'off' ? s.off : [], officers = off.map(offOf); return { faction: t ? f1 : f0, human: !t, mine: !t, officers, troops: off.map(menOf), mobs: s.kind === 'mob' ? s.mob.map(m => ({ ...m, lv: s.mobLv })) : null, plan: s.plan, tactic: s.tactic, wit: Math.max(50, ...officers.map(o => o.int)) }; });
  return { seed, kind: siege ? 'siege' : 'field', zones, attacker: hold ? 1 : 0, wall: 40, per: Math.max(1, ...v.sides.map(s => (s.kind === 'off' ? s.off : s.mob).length)), lv: sides[0].officers[0]?.lv || 1, difficulty: v.level, cap: 1, name: '전투 실험장', sides,
    lab: { limit: v.limit, stay: v.stay, free: [...v.free], safe: [...v.safe], still: v.still.map((x, t) => x || (v.sides[t].kind === 'mob' && v.sides[t].mob.every(m => m.act === 'still'))), men: v.sides.map(s => ({ atk: s.atk, def: s.def })) } };
}
const force = s => { const f = s.kind === 'off' && OFFICER[s.off[0].id].f; return FACTIONS[f] ? f : null; };

// ── 글로
const x2 = n => (Math.round(n * 100) / 100).toString(), pct = n => Math.round(n * 100) + '%';
export const nameOff = w => `${OFFICER[w.id].name} ${w.lv}`;
export const sideName = s => (s.kind === 'mob' ? s.mob.map(m => `${TROOP[m.troop].short} ${m.n}명`).join(' + ') : s.off.map(w => `${nameOff(w)}(${menOf(w)}명)`).join(' + '));
export const title = v => `${sideName(v.sides[0])} 대 ${sideName(v.sides[1])}`;
// 여느 때와 다르게 해 둔 것만 짧게
export function tweaks(v) {
  const L = [], who = ['우리', '적']; if (v.limit !== LIMIT.fair) L.push(`${v.limit}초`); if (v.stay) L.push('달아나지 않음');
  for (const t of [0, 1]) { const s = v.sides[t], p = who[t]; if (v.free[t]) L.push(p + ' 기다림 없음'); if (v.safe[t]) L.push(p + ' 체력 그대로'); if (v.still[t]) L.push(p + ' 멈춤'); if (s.atk !== 1) L.push(`${p} 병사 공격 ×${x2(s.atk)}`); if (s.def !== 1) L.push(`${p} 병사 수비 ×${x2(s.def)}`); if (s.kind === 'mob') { for (const m of s.mob) if (m.act !== 'fight') L.push(`${TROOP[m.troop].short} ${ACT[m.act]}`); } else for (const w of s.off) L.push(...tweakOff(w)); } return L;
}
export function tweakOff(w) {
  const n = OFFICER[w.id].name, o = plainOff(w), L = []; if (w.troop && w.troop !== o.troop) L.push(`${n} ${TROOP[w.troop].short}`); (w.skills || []).forEach((k, i) => { if (k && k !== o.skills[i]) L.push(`${n} ${KEY[i]} ${SKILLS[k].name}`); }); (w.arts || []).forEach((a, i) => { if (a != null && a !== o.arts[i]) L.push(`${n} ${KEY[i]} ${STEP[a]}`); });
  for (const [k, t] of [['str', '무력'], ['lead', '통솔'], ['int', '지력']]) if (w[k] != null && w[k] !== o[k]) L.push(`${n} ${t} ${w[k]}`); if (w.hp != null && w.hp !== o.hpMax) L.push(`${n} 체력 ${w.hp}`); if (w.items) L.push(`${n} ${w.items.length ? w.items.map(k => ITEMS.find(i => i.id === k).name).join(', ') : '보물 없음'}`);
  (w.area || []).forEach((a, i) => { if (a !== 1) L.push(`${n} ${KEY[i]} 범위 ×${x2(a)}`); }); if ((w.duel ?? 1) !== 1) L.push(`${n} 적장 피해 ×${x2(w.duel)}`); if ((w.cool ?? 1) !== 1) L.push(`${n} 쉬는 시간 ×${x2(w.cool)}`); if ((w.cost ?? 1) !== 1) L.push(`${n} 기력 ×${x2(w.cost)}`); return L;
}
const HOW = { rout: '장수가 달아남', fall: '장수가 쓰러짐', time: '시간이 다 됨', men: '병사가 모두 쓰러짐', withdraw: '물러남' };
export const howSay = how => HOW[how] || '';
// 결과 한 묶음(battle/lab.js의 sumTales)을 글로. 사람이 읽을 줄들 뒤에, 같은 싸움을 다시 만들 수 있는 차림이 한 줄 붙는다
export function report(v, S, seed) {
  const L = [`[전투 실험장] ${title(v)} · ${LAND[v.land]} · ${LEVEL_NAME[v.level]}`], tw = tweaks(v); if (tw.length) L.push('바꾼 것: ' + tw.join(', '));
  if (S) {
    L.push(`${S.n}판: 우리가 이김 ${pct(S.win[0])}, 짐 ${pct(S.win[1])}${S.draw ? `, 비김 ${pct(S.draw)}` : ''}. 한 판 ${Math.round(S.sec)}초(${Math.round(S.secs[0])}~${Math.round(S.secs[1])}초)`); L.push(`남은 병사: 우리 ${Math.round(S.left[0])}/${S.men0[0]}, 적 ${Math.round(S.left[1])}/${S.men0[1]}`);
    S.off.forEach((T2, t) => T2.forEach(o => L.push(`${t ? '적 ' : ''}${OFFICER[o.id].name}: 남은 체력 ${pct(o.hp)}, 쓰러짐 ${pct(o.fell)}, 쓰러뜨린 병사 ${o.kills.toFixed(1)}명`)));
    for (const s of S.skills) L.push(`${s.team ? '적 ' : ''}${OFFICER[S.off[s.team][s.o].id].name} ${KEY[s.slot]} ${SKILLS[s.id].name}: 한 판에 ${s.uses.toFixed(1)}번, 한 번에 ${s.fell.toFixed(1)}명${s.hit >= .5 ? `, 적장 피해 ${Math.round(s.hit)}` : ''}`);
  }
  L.push(MARK + JSON.stringify({ ...slim(v), ...(seed != null && { seed }) })); return L.join('\n');
}
const MARK = '구성: ', slim = v => { const o = copyOf(v); for (const s of o.sides) if (s.kind === 'off') delete s.mob, delete s.mobLv; else delete s.off; return o; };
// 위의 글을 붙여 넣으면 차림을 되살린다. 글이 아니면 null
export function parse(text) { const i = String(text || '').lastIndexOf('{"land"'); if (i < 0) return null; const s = String(text).slice(i), end = s.lastIndexOf('}'); try { return tidy(JSON.parse(s.slice(0, end + 1))); } catch { return null; } }
