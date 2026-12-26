// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 1월: 수입, 장수마다 한 가지 일, 추천, 떠나는 장수, 새해 소식.
import { T, ruleOf, VIRTUE } from './const.js';
import { CASTLE, TOWNS, NEXT, castlesOf, isFront, toFront, linked, afar, gatesOf, isGate } from './map.js';
import { LORD, isLord, isSworn, statsOf, gainXp, gainOf, addLoyal, byRank, rosterOf, renowned, unitOf, ITEM, serves } from './people.js';
import { clamp, frac, hash } from './rand.js';
import { heart, agrees, joinForce, jailYear, persuade } from './captives.js';
import { readyIn, wander, setMen, sumMen } from './march.js';
import { sizeOf, capMen, folkMul, landOf, popMonth, comers, draft, draftMax, budding, unseat } from './folk.js';
import { aiJanuary, drawNear, weakRumors } from './ai.js';
import { sealed, elusive } from './quest.js';
import { seekLore, loreJanuary, loreText, loreWit, layAt, estLore } from './books.js';
import { kinYear } from './kin190.js';
import { pactYear } from './pact.js';
import { govern } from './policy.js';
import { gatesMonth } from './gates.js';
import * as L from './lines.js';

// 시키는 일 여섯 가지. stat이 높을수록 결과가 좋다.
export const JOBS = [
  { id: 'farm', name: '농사', stat: 'pol', statName: '정치', desc: '논밭을 일굼. 해마다 들어오는 금이 늘고, 살기 좋다는 소문에 사람이 모임' },
  { id: 'recruit', name: '징병', stat: 'lead', statName: '통솔', desc: '금으로 병사를 모음. 식구까지 데려가므로 사는 사람이 줄어듦' },
  { id: 'train', name: '훈련', stat: 'str', statName: '무력', desc: '무예를 닦아 경험을 쌓음. 레벨이 낮을수록 빨리 늘고, 같은 성의 장수들도 조금 배움' },
  { id: 'search', name: '수색', stat: 'int', statName: '지력', desc: '숨은 인재와 보물을 찾음. 빈손이면 금이라도 구해 옴' },
  { id: 'wall', name: '성벽', stat: 'lead', statName: '통솔', desc: '성벽을 고침. 지킬 때 돕는 백성과 성벽 화살이 늘어남' },
  { id: 'persuade', name: '설득', stat: 'pol', statName: '정치', desc: '옥에 가둔 장수의 마음을 돌림' },
];
const JOB = Object.fromEntries(JOBS.map(j => [j.id, j]));

// 땅이 넓을수록 다스리는 데 드는 것도 많아서, 성마다 들어오는 금과 저절로 느는 병사가 준다(보통 성 하나일 때가 1). 성을 얻으면 모두 합친 수입은 언제나 는다
export const shareOf = (s, f) => clamp(landOf(s, f), 1, T.SPREAD_TO) ** -ruleOf(s, 'SPREAD');
// 해가 갈수록 장수가 이끄는 병사가 늘고 한 번 싸울 때 잃는 병사도 늘어서, 들어오는 금과 저절로 느는 병사도 함께 는다. 이것이 없으면 뒤로 갈수록 싸움이 드물어져 판이 끝나지 않는다
export const ageOf = s => 1 + Math.min(T.AGE_TO, Math.floor(s.day / 360)) * ruleOf(s, 'AGE');
export const incomeOf = (s, id) => Math.round(s.castles[id].farm * ruleOf(s, 'INCOME') * folkMul(s, id) * shareOf(s, s.castles[id].f) * ageOf(s));
// 달마다 저절로 느는 병사는 한 명이 안 될 때도 있어서, k번째 달까지 모인 수의 차이로 센다. growOf는 다음 달에 늘 수
const growAt = (s, id, k) => { const x = (ruleOf(s, 'GROW') + s.castles[id].farm * ruleOf(s, 'GROW_FARM')) * folkMul(s, id) * shareOf(s, s.castles[id].f) * ageOf(s); return s.castles[id].troops >= capMen(s, id) ? 0 : Math.floor(x * k) - Math.floor(x * (k - 1)); };
export const growOf = (s, id) => growAt(s, id, Math.floor(s.day / 30) + 1);
// 그 성에 숨어 있거나 떠도는 사람. 이야기가 끝나기 전의 제갈량과 황월영은 뺀다. from은 수색을 나선 성
const folkAt = (s, id, from = id) => rosterOf(s).filter(x => ['hidden', 'free'].includes(s.officers[x].state) && s.officers[x].at === id && !sealed(s, x, from));
// 넓은 천하에서는 수색을 나가면 우리 땅이 아닌 이웃 고을까지 찾아다닌다. 그곳에 있는 사람들
const folkNear = (s, id) => (s.map !== 'small' ? NEXT[id].filter(n => s.castles[n.id].f !== s.castles[id].f).flatMap(n => folkAt(s, n.id, id)) : []);
// 그 성에서 찾을 것이 있는지: 'man' 인재, 'item' 보물, 'near' 이웃 고을의 인재(플레이어만), null 없음
export const rumorAt = (s, id) => (folkAt(s, id).length ? 'man' : (s.finds[id] || []).length || layAt(s, id) ? 'item' : s.castles[id].f === s.player && folkNear(s, id).length ? 'near' : null);

// 이름을 아는 떠돌이가 그 성에 있으면 그 사람들(이름난 장수부터). 아무도 모르는 숨은 인재는 넣지 않는다
export const roamersAt = (s, id) => byRank(s, rosterOf(s).filter(x => s.officers[x].state === 'free' && s.officers[x].at === id));

// 농사가 1 오르면 해마다 더 들어오는 금
const farmPrice = (s, id) => ruleOf(s, 'INCOME') * folkMul(s, id) * shareOf(s, s.castles[id].f) * ageOf(s);
const farmGain = (s, id, pol, c = s.castles[id]) => ({ gold: Math.round(pol * T.FARM_GOLD * folkMul(s, id) * shareOf(s, c.f)), up: c.farm >= T.FARM_MAX ? 0 : Math.max(1, Math.round((pol - 20) * T.FARM_POL * (1 - c.farm / 130))) });
const recruitMax = lead => Math.round(T.REC_BASE + lead * T.REC_LEAD);
// 돈이 넉넉할 때 그 성에서 1월에 모을 수 있는 병사
export const canRecruit = (s, c) => Math.max(0, Math.min(capMen(s, c) - s.castles[c].troops, draftMax(s, c), readyIn(s, c).reduce((n, id) => n + recruitMax(statsOf(s, id).lead), 0)));
const wallGain = (c, lead) => (c.wall >= T.WALL_MAX ? 0 : Math.max(1, Math.round((lead - 20) * T.WALL_LEAD * (1 - c.wall / 140))));
const trainXp = (s, id) => Math.round((T.XP_TRAIN + statsOf(s, id).str * T.XP_TRAIN_STR) * clamp(1 - (s.officers[id].lv - T.TRAIN_LV) * T.TRAIN_FADE, T.TRAIN_MIN, 1));
// 플레이어가 설득할 수 있는 포로(쉬운 사람부터). 컴퓨터 군주의 옥은 captives.js의 jailYear가 맡는다.
const captivesFor = (s, id) => (s.castles[id].f !== s.player ? [] : s.castles[id].jailed).filter(x => !isLord(x) && s.officers[x].no !== s.year).sort((a, b) => heart(s, b).v - heart(s, a).v);

// 그 장수가 그 일을 하면 얻는 것을 짧게 적는다
export function expect(s, id, job, castle, target) {
  const c = s.castles[castle], v = statsOf(s, id);
  switch (job) {
    case 'farm': { const g = farmGain(s, castle, v.pol); return L.estFarm(g.gold, Math.round(g.up * farmPrice(s, castle)), comers(s, castle, v.pol)); }
    case 'recruit': { const gifts = readyIn(s, castle).filter(x => x !== id && (s.officers[x].job || {}).job === 'persuade').length * T.GIFT_GOLD, purse = Math.floor(Math.max(0, c.gold - gifts) / T.PRICE), most = Math.min(recruitMax(v.lead), Math.max(0, capMen(s, castle) - c.troops), draftMax(s, castle)), n = Math.min(most, purse); return n > 0 ? L.estRecruit(n, n * T.PRICE, n * T.POP_MAN, purse < most * 1.15) : purse < 20 ? L.noGold() : draftMax(s, castle) < 1 ? L.noFolk() : L.fullMen(); }
    case 'train': return L.estTrain(trainXp(s, id));
    case 'search': return estLore(s, castle, rumorAt(s, castle)) || L.estSearch(rumorAt(s, castle));
    case 'wall': return L.estWall(wallGain(c, v.lead));
    case 'persuade': { const t = target || captivesFor(s, castle)[0]; return t ? L.estPersuade(t, c.gold >= T.GIFT_GOLD) : L.noCaptive(); }
  }
  return '';
}

// 1월 화면에 쓸 한 성의 정보
export function jobsOf(w, castle) {
  const s = w.s, c = s.castles[castle], sug = Object.fromEntries(suggestFor(w, castle).map(x => [x.officer, x])), caps = captivesFor(s, castle);
  return {
    castle, name: CASTLE[castle].name, gold: c.gold, troops: c.troops, farm: c.farm, wall: c.wall, income: incomeOf(s, castle), rumor: rumorAt(s, castle), rumorText: L.rumorText(rumorAt(s, castle), roamersAt(s, castle)), lore: loreText(s, castle), captives: caps,
    list: isGate(castle) ? [] : JOBS.map(j => ({ ...j, open: j.id === 'persuade' ? caps.length > 0 : j.id === 'recruit' ? c.gold >= T.PRICE * 20 && c.troops < capMen(s, castle) : true, why: j.id === 'persuade' && !caps.length ? L.noCaptive() : j.id === 'recruit' && c.gold < T.PRICE * 20 ? L.noGold() : '' })),
    officers: (isGate(castle) ? [] : readyIn(s, castle)).map(id => {
      const v = statsOf(s, id), o = s.officers[id];
      return { id, job: o.job ? o.job.job : null, target: o.job ? o.job.target : null, suggest: sug[id].job, suggestTarget: sug[id].target, stats: { str: v.str, lead: v.lead, int: v.int, pol: v.pol }, est: Object.fromEntries(JOBS.map(j => [j.id, expect(s, id, j.id, castle)])) };
    }),
  };
}

export function assignJob(w, id, job, castle, target = null) {
  const s = w.s, o = s.officers[id], no = why => ({ ok: false, why });
  if (s.phase !== 'january') return no('1월에만 일을 맡길 수 있음');
  castle = castle || (o && o.at);
  if (!o || o.f !== s.player || o.state !== 'ok' || o.at !== castle) return no('이 성에 있는 장수가 아님');
  if (isGate(castle)) return no('관문에는 맡을 일이 없음');
  if (!job) { o.job = null; return { ok: true, why: '' }; }
  if (!JOB[job]) return no('없는 일');
  if (job === 'persuade') {
    const caps = captivesFor(s, castle); if (!caps.length) return no(L.noCaptive());
    // 같은 포로를 두 사람이 설득하지 않게 고른다
    const taken = readyIn(s, castle).filter(x => x !== id && s.officers[x].job && s.officers[x].job.job === 'persuade').map(x => s.officers[x].job.target);
    target = caps.includes(target) ? target : caps.find(x => !taken.includes(x)) || caps[0];
    if (taken.includes(target)) return no(L.sameCaptive(target));
  } else target = null;
  o.job = { job, target };
  return { ok: true, why: '', text: expect(s, id, job, castle, target) };
}

// 형편을 보고 일을 나눠 준다. 플레이어의 추천과 자치 지침, 컴퓨터 군주가 함께 쓴다. 지침이 있으면 그 일부터 채우고, 남은 사람은 형편대로 나눈다.
export function suggestFor(w, castle) {
  const s = w.s, c = s.castles[castle], front = isFront(s, castle), pol = c.f === s.player ? c.pol || null : null, out = [];
  let left = readyIn(s, castle).map(id => ({ id, v: statsOf(s, id), lv: s.officers[id].lv }));
  const take = (job, stat, n, min, target = null) => {
    left.sort((a, b) => b.v[stat] - a.v[stat] || (a.id < b.id ? -1 : 1));
    const got = left.filter(x => x.v[stat] >= min).slice(0, n);
    for (const x of got) out.push({ officer: x.id, job, target, text: expect(s, x.id, job, castle, target) });
    left = left.filter(x => !got.includes(x)); return got.length;
  };
  const want = Math.min(capMen(s, castle) - c.troops, draftMax(s, castle), Math.floor(c.gold / T.PRICE)), hands = most => (want < 20 ? 0 : clamp(Math.round(want / recruitMax(75)), 1, Math.max(1, most)));
  if (pol === 'farm') { if (left.length) take('farm', 'pol', left.length > 5 ? 3 : left.length > 2 ? 2 : 1, 55) || take('farm', 'pol', 1, 0); if (left.length && c.wall < (front ? T.WALL_MAX : T.POLICY_WALL)) take('wall', 'lead', 1, 0); }
  if (pol === 'men') { const k = hands(left.length); if (k && left.length) take('recruit', 'lead', k, 0); }
  if (pol === 'find' && left.length) take('search', 'int', Math.min(3, Math.ceil(left.length / 2)), 0);
  const caps = captivesFor(s, castle).filter(x => heart(s, x).v > 26).slice(0, left.length > 4 ? 2 : 1);
  for (const x of caps) if (left.length > 1) take('persuade', 'pol', 1, 0, x);
  if (pol === 'men') { for (const x of left) out.push({ officer: x.id, job: 'train', target: null, text: expect(s, x.id, 'train', castle) }); return out; }
  // 이름을 아는 떠돌이가 있으면 혼자 있는 장수에게도 수색을 맡긴다. 우리 성에 둘 이상 숨어 있으면 두 사람이 나선다
  const r = rumorAt(s, castle), named = roamersAt(s, castle).length; if (pol !== 'find' && r && (left.length > (r === 'near' ? 2 : 1) || named)) take('search', 'int', c.f === s.player && named > 1 && left.length > 3 ? 2 : 1, named ? 40 : 55);
  // 쉬움: 책이 있다고 들은 우리 성에서는 그것을 알아볼 만한 장수 한 명에게 수색을 권한다
  const wit = w.advice?.() ? loreWit(s, castle) : 0; if (wit && left.length > 1 && !out.some(x => x.job === 'search' && statsOf(s, x.officer).int >= wit)) take('search', 'int', 1, wit);
  const k = hands(left.length - 1); if (k && left.length) take('recruit', 'lead', k, 0);
  if (pol !== 'farm' && front && c.wall < 50 && left.length > 2) take('wall', 'lead', 1, 60);
  if (pol !== 'farm' && (c.farm < 92 || budding(s, castle)) && left.length) take('farm', 'pol', left.length > 3 ? 2 : 1, 55);
  for (const x of left) out.push({ officer: x.id, job: 'train', target: null, text: expect(s, x.id, 'train', castle) });
  return out;
}

// ── 1월 1일 ──
export function beginJanuary(w) {
  const s = w.s, me = s.player; let income = 0, moved = 0;
  s.phase = 'january'; s.report = [];
  for (const c of TOWNS) { if (!s.castles[c.id].f) continue; const g = incomeOf(s, c.id); s.castles[c.id].gold += g; if (s.castles[c.id].f === me) income += g; }      // 주인 없는 성에는 들어오는 금이 없다
  const dues = pactYear(w);                                                        // 조공은 들어온 금에서 먼저 나간다
  // 후방의 돈과 전선에서 쓰고 남을 돈은 이어진 전선 가운데 돈이 가장 모자란 성으로 간다(병사를 모을 자리와 모을 장수에 견주어)
  const lack = c => canRecruit(s, c) * T.PRICE - s.castles[c].gold;
  for (const c of TOWNS) {
    if (!s.castles[c.id].f) continue; const st = s.castles[c.id], spare = isFront(s, c.id) ? Math.floor(Math.min(-lack(c.id), st.gold)) - T.SUPPLY_GOLD : st.gold - T.SUPPLY_GOLD; if (spare <= 0) continue;
    const to = linked(s, c.id).filter(x => isFront(s, x)).sort((a, b) => lack(b) - lack(a) || (a < b ? -1 : 1))[0]; if (!to || (isFront(s, c.id) && lack(to) <= 0)) continue;
    st.gold -= spare; s.castles[to].gold += spare; if (st.f === me) moved += spare;
  }
  const cold = {};
  for (const id of rosterOf(s)) {
    const x = s.officers[id]; x.job = null; if (!serves(x)) continue;
    const k = (cold[x.f] ??= crowded(s, x.f)); if (k) addLoyal(s, id, -k); else if (x.loyal < T.LOYAL_YEAR_TOP) addLoyal(s, id, Math.min(x.f === me ? ruleOf(s, 'LOYAL_YEAR') : ruleOf(s, 'LOYAL_FOE')[0], T.LOYAL_YEAR_TOP - x.loyal));
  }
  const came = kinYear(w), jail = jailYear(w), sad = byRank(s, restless(s)), leave = [...(crowded(s, me) ? [L.crowded()] : []), ...(sad.length ? [L.mayLeave(sad, false, w.difficulty === 0)] : [])], text = L.newYear(s, income, moved >= 100);
  for (const c of castlesOf(s, me)) if (s.castles[c].pol) govern(w, c);           // 지침을 내린 성은 장수들이 이미 일을 나누어 맡았다. 손으로 바꿀 수 있다
  w.tell('year', text, { big: true });
  w.emit({ t: 'january', stop: true, year: s.year, income, text, lines: [...dues, ...came, ...jail, ...leave, ...loreJanuary(w)] });
}
// 성에 비해 장수가 너무 많으면 녹봉이 모자라 마음이 식는다. 해마다 식는 만큼(0이면 넉넉하다)
export function crowded(s, f) {
  const l = castlesOf(s, f), k = rosterOf(s).filter(x => s.officers[x].f === f && serves(s.officers[x])).length;
  return l.length ? Math.min(T.LOYAL_CROWD_MAX, Math.round(Math.max(0, k - l.reduce((n, c) => n + T.ROOM[sizeOf(s, c)], 0)) * T.LOYAL_CROWD)) : 0;
}
// 충성이 30보다 낮아 떠날지도 모르는 장수(빼면 우리 장수). 절개가 가장 높은 사람(6)은 마음이 식어도 주군을 떠나지 않는다
export const restless = (s, f = s.player) => rosterOf(s).filter(id => { const o = s.officers[id]; return o.f === f && serves(o) && !isLord(id) && !isSworn(id, LORD[f]) && VIRTUE[id] < 6 && o.loyal < T.LEAVE; });

// 한 세력의 1월 일을 모두 한다. 결과는 { castle, job, officers, text, big }
export function workAll(w, f) {
  const s = w.s, out = [], first = s.map !== 'small' && s.day < 30; let gems = 0;     // 시작하자마자 보물이 쏟아지지 않게, 첫 1월에는 한 군주가 하나까지만 찾는다
  for (const cid of castlesOf(s, f)) {
    const c = s.castles[cid], ids = readyIn(s, cid), by = {}; if (!ids.length) continue;
    for (const id of ids) { const j = s.officers[id].job || { job: 'train' }; (by[j.job] ||= []).push(id); }
    const put = (job, officers, text, big = false) => { if (text) out.push({ castle: cid, job, officers, text, big }); };
    for (const id of by.persuade || []) { const t = s.officers[id].job.target; if (!c.jailed.includes(t)) continue; const r = persuade(w, id, statsOf(s, id).pol, t, cid); put('persuade', [id, t], r.text, r.ok); }
    for (const id of by.search || []) { const r = seek(w, f, id, cid, first && gems > 0); if (r.item) gems++; put('search', [id, ...(r.who ? [r.who] : [])], r.text, r.big); if (r.lore) out.at(-1).lore = r.lore; if (r.say) out.at(-1).say = r.say; }
    if (by.recruit) {
      let n = 0; const did = []; by.recruit.sort((a, b) => statsOf(s, b).lead - statsOf(s, a).lead);
      for (const id of by.recruit) { const k = Math.min(recruitMax(statsOf(s, id).lead), Math.floor(c.gold / T.PRICE), Math.max(0, capMen(s, cid) - c.troops), draftMax(s, cid)); if (k <= 0) continue; c.gold -= k * T.PRICE; c.troops += k; draft(s, cid, k); n += k; did.push(id); }
      put('recruit', by.recruit, n ? L.didRecruit(cid, did, n, n * T.POP_MAN) : L.noRecruit(cid, by.recruit, c.gold < T.PRICE * 20));
    }
    if (by.farm) { let g = 0, up = 0, come = 0; const price = farmPrice(s, cid); by.farm.sort((a, b) => statsOf(s, b).pol - statsOf(s, a).pol); for (const [k, id] of by.farm.entries()) { const r = farmGain(s, cid, statsOf(s, id).pol); come += comers(s, cid, statsOf(s, id).pol, k); g += r.gold; const was = c.farm; c.farm = Math.min(T.FARM_MAX, c.farm + r.up); up += c.farm - was; } c.gold += g; c.pop += come; put('farm', by.farm, L.didFarm(cid, by.farm, g, Math.round(up * price), come)); }
    if (by.wall) { const was = c.wall; for (const id of by.wall) c.wall = Math.min(T.WALL_MAX, c.wall + wallGain(c, statsOf(s, id).lead)); put('wall', by.wall, L.didWall(cid, by.wall, was, c.wall)); }
    if (by.train) {
      const ups = [];
      for (const id of by.train) { const u = gainXp(s, id, trainXp(s, id)); if (u) ups.push(u); }
      for (const id of ids) { const n = by.train.filter(x => x !== id).length; if (n) { const u = gainXp(s, id, T.XP_MATE * Math.min(3, n)); if (u) { const k = ups.findIndex(x => x.id === id); if (k >= 0) ups[k] = gainOf(id, ups[k].from, u.to); else ups.push(u); } } }
      put('train', by.train, L.didTrain(cid, by.train, ups), ups.some(u => u.points));
    }
    for (const id of ids) s.officers[id].job = null;
  }
  return out;
}

// 수색 한 번. 씨앗과 해, 성, 장수로 미리 정해져 있어서 다시 불러와도 같다.
function seek(w, f, by, cid, enough = false) {
  const s = w.s, c = s.castles[cid], int = statsOf(s, by).int, roll = frac(s.seed, 'seek', s.year, cid, by), mine = f === s.player;
  // 플레이어에게는 봤다는 소문이 들려온다. 소문이 부른 사람부터 찾고, 소문을 따라가니 조금 더 잘 찾는다
  const pick = l => l.sort((a, b) => hash(s.seed, a, s.year) - hash(s.seed, b, s.year))[0], seen = mine ? roamersAt(s, cid)[0] : null, here = seen || pick(folkAt(s, cid)), man = here || (mine ? pick(folkNear(s, cid)) : null);
  // 이웃 고을의 사람은 덜 만나진다. 넓은 천하의 컴퓨터 군주는 사람 찾는 일에 게을러서, 떠도는 인재는 거의 우리 차지다
  if (man && roll < (T.FIND_MAN + int * T.FIND_MAN_INT + (seen ? T.FIND_SEEN : 0)) * (here ? elusive(s, man) : T.FIND_NEAR) * (mine || s.map === 'small' || s.officers[man].state === 'free' ? 1 : T.FIND_AI)) {
    const at = s.officers[man].at, known = s.officers[man].state === 'free';
    if (agrees(s, man, f, 14)) { const more = joinForce(w, man, f, cid, 62 + Math.round(frac(s.seed, man) * 14)); if (mine) s.tally.found++; return { who: man, big: true, text: L.foundMan(at, by, man, known) + more }; }
    s.officers[man].state = 'free'; return { who: man, big: false, text: L.metMan(at, by, man, known) };
  }
  // 책과 병부는 우리 장수에게만 보인다. 못 읽은 옛 글이나 책의 자취는 빈손으로 돌아온 글 뒤에 붙는다
  const lore = mine ? seekLore(w, by, cid) : null; if (lore && lore.text) return { big: true, text: lore.text, lore: lore.book || lore.scroll };
  const items = s.finds[cid] || [];
  if (items.length && !enough && frac(s.seed, 'item', s.year, cid, by) < T.FIND_ITEM + int * T.FIND_ITEM_INT) {
    const it = items.shift(); if (mine) { s.store.push(it); s.tally.treasures++; } else giveTo(s, f, cid, it);
    return { big: true, item: it, text: L.foundItem(cid, by, ITEM[it], mine && w.difficulty === 0) };
  }
  const g = Math.round(T.FIND_GOLD + int * T.FIND_GOLD_INT * frac(s.seed, 'gold', s.year, cid, by)); c.gold += g;
  return { big: false, text: L.foundGold(cid, by, g, here ? 'man' : items.length || layAt(s, cid) ? 'item' : man ? 'near' : null, roamersAt(s, cid)) + (lore && lore.hint ? `. ${lore.hint}` : ''), say: lore && lore.say };
}
// 컴퓨터 군주는 찾은 보물을 그 자리에서 어울리는 장수에게 준다
function giveTo(s, f, cid, it) {
  const d = ITEM[it], want = d.int ? 'int' : d.lead ? 'lead' : 'str', ids = readyIn(s, cid).filter(x => !s.officers[x].items.some(k => ITEM[k].kind === d.kind));
  const to = (ids.length ? ids : readyIn(s, cid)).sort((a, b) => statsOf(s, b)[want] - statsOf(s, a)[want])[0];
  s.officers[to].items.push(it); addLoyal(s, to, T.LOYAL_ITEM);
}

// 마음이 떠난 장수들이 정말로 떠난다 → [[장수, 있던 성]]. 떠날지는 해마다 미리 정해져 있다.
function leaving(s, f) {
  const out = [];
  for (const id of restless(s, f)) {
    const o = s.officers[id]; if (o.state === 'envoy' || frac(s.seed, 'leave', id, s.year) >= .4 + (T.LEAVE - o.loyal) * .02) continue;
    if (o.state === 'march') { const a = s.armies.find(x => x.id === o.army); if (!a || a.officers.length < 2) continue; const { [id]: _, ...men } = a.men; a.officers = a.officers.filter(x => x !== id); setMen(a, men); } else unseat(s, id);
    out.push([id, o.at]); wander(s, id, o.at || (s.armies.find(x => x.id === o.army) || {}).from);
  }
  return out;
}
// 1월을 마친다. 일을 맡기지 않은 장수는 지침대로, 지침이 없으면 형편대로 한다.
export function finishJan(w) {
  const s = w.s, me = s.player; if (s.phase !== 'january') return [];
  for (const cid of castlesOf(s, me)) for (const x of suggestFor(w, cid)) { const o = s.officers[x.officer]; if (!o.job) o.job = { job: x.job, target: x.target }; }
  // 추천으로 같은 포로가 겹치면 뒤의 사람은 훈련한다
  for (const cid of castlesOf(s, me)) { const seen = new Set(); for (const id of readyIn(s, cid)) { const j = s.officers[id].job; if (j && j.job === 'persuade') { if (seen.has(j.target)) s.officers[id].job = { job: 'train', target: null }; seen.add(j.target); } } }
  const rep = workAll(w, me);
  // 마음이 떠난 장수
  for (const [id, at] of leaving(s, me)) { s.tally.left++; rep.push({ castle: at, job: 'leave', officers: [id], text: L.left(id), big: true }); }
  rep.sort((a, b) => (b.big ? 1 : 0) - (a.big ? 1 : 0));
  for (const r of rep) if (r.big) w.tell(r.job, r.text, { who: r.officers, castle: r.castle, big: true });
  // 다른 군주를 떠난 장수는 세력마다 한 줄로 묶어 전한다. 이름난 사람이나 가까운 곳의 사람이 한 명이라도 있으면 먼 소식으로 치지 않는다
  for (const f of Object.keys(s.ai)) {
    const ids = byRank(s, leaving(s, f).map(x => x[0])); if (ids.length) w.tell('rumor', L.leftFoe(ids, f), { who: ids, gone: f, big: true, far: ids.every(id => !renowned(s, id) && (!s.officers[id].at || afar(s, s.officers[id].at))) });
    aiJanuary(w, f);
  }
  // 떠돌이와 숨은 인재, 옥에 갇힌 장수, 일이 없는 관문의 장수도 저마다 배운다
  for (const id of rosterOf(s)) if (['hidden', 'free', 'captive'].includes(s.officers[id].state)) gainXp(s, id, T.XP_ALONE);
  for (const f of [me, ...Object.keys(s.ai)]) for (const g of gatesOf(s, f)) for (const id of readyIn(s, g)) gainXp(s, id, T.XP_ALONE);
  drawNear(w); weakRumors(w);
  s.report = rep; s.phase = 'flow';
  return rep.map(r => r.text);
}
// 달마다: 예비병이 늘고, 후방의 예비병은 가까운 전선으로 간다. 후방에도 장수 한 명이 이끌 만큼은 남긴다
export function monthly(w) {
  const s = w.s, unit = {}, keep = (st, id) => Math.max(Math.round((sizeOf(s, id) === 2 ? T.STAY_FRONT : T.SUPPLY_KEEP) * (unit[st.f] ??= unitOf(s, st.f))), st.guard ? sumMen(st.guard) : 0);
  // 주인 없는 성에서는 싸움으로 줄어든 성 사람들만 처음 수까지 천천히 다시 모인다
  for (const c of TOWNS) { const st = s.castles[c.id]; st.troops = Math.max(st.troops, st.f ? Math.min(capMen(s, c.id), st.troops + growAt(s, c.id, Math.floor(s.day / 30))) : Math.min(c.troops, st.troops + T.GUARD_GROW)); }
  for (const c of TOWNS) {
    const st = s.castles[c.id]; if (!st.f || isFront(s, c.id) || st.troops <= keep(st, c.id)) continue;
    const to = toFront(s, c.id, x => s.castles[x].troops < capMen(s, x)); if (!to) continue;
    const n = Math.min(T.SUPPLY_MEN, st.troops - keep(st, c.id), Math.max(0, capMen(s, to.id) - s.castles[to.id].troops)); st.troops -= n; s.castles[to.id].troops += n;
  }
  popMonth(w); gatesMonth(s, keep);
  if (s.month === 12) { const sad = byRank(s, restless(s)); if (sad.length) w.tell('leave', L.mayLeave(sad, true, w.difficulty === 0), { who: sad, big: true }); }
}
