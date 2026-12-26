// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 천하(대륙) 계산. 화면도 우연도 시계도 쓰지 않는다. 같은 씨앗에 같은 명령이면 같은 결과가 나온다.
// 레벨, 능력치, 이끄는 병사, 무장기 포인트의 셈은 모두 data/growth.js에 있다. 거기 숨은 셈은 화면의 어떤 글에도 나오면 안 된다.
//
// 파일: map 길과 이웃 | people 장수, 레벨, 표시 | january 1월의 일과 달마다 느는 병사 | march 부대 | war 전투 열기와 결과 옮기기 | captives 포로와 마음 | ai 컴퓨터 군주
//       gates 관문 | hunt 물러나는 적 쫓기 | folk 사는 사람과 성의 크기, 머물 자리 | pact 이웃과의 사이(친밀도, 동맹, 조공, 사신)와 pactlines 그 글
//       quest 삼고초려 | advice 도움말, 경고, 어림한 글 | judge 이길 가망 어림 | quick 빠른 전투 계산 | lines 알리는 글 | voices 포로가 하는 말 | small 작은 천하의 장수 자리 | autoplay 시험용 플레이어 | const 고칠 수 있는 값
//
// ─── 천하는 셋 ────────────────────────────────────────────────────────────
// 'wide'  지금 판. 207년 1월, 성 30곳, 세력 7곳, 장수 119명.   'small' 예전(1판) 저장이 이어지는 판. 208년 1월, 성 10곳, 세력 3곳, 장수 55명.
// 'y190'  190년 1월, 성 45곳과 관문 7곳, 세력 19곳, 장수 169명(누가 언제 어디에 나오는지는 data/officers190.js). 주인 없는 성이 열네 곳 있다: s.castles[id].f가 null이고 troops가 그 성을 지키는 성 사람의 수다.
//         관문(CASTLE[id].gate)은 CASTLES와 s.castles에 함께 들어 있지만 성으로 세지 않는다. 성만 돌려면 map.js의 TOWNS, castlesOf, countOf를, 관문은 GATES, gatesOf, isGate를 쓴다. 다른 두 천하에는 없다.
//         제 해가 되면 식구를 찾아오는 사람은 kin190.js, 그해가 되기 전에는 수색으로도 만날 수 없다(quest.js의 sealed). 삼고초려(s.quest)는 제갈량이 세상에 나오는 198년부터 시작한다.
// data/world.js의 CASTLES, CASTLE, ROADS, FACTIONS, TIES, START_YEAR와 data/officers.js의 OFFICERS, OFFICER, FRIENDS, START_MARKS, people.js의 LORD는 useWorld('wide'|'y190'|'small')로 바뀌는 값이다. world.s를 꺼낼 때마다 그 저장의 천하로 저절로 맞춰진다.
//   저장 없이 그 값을 쓰는 화면(처음 화면, 새로 시작하기)은 먼저 useWorld('wide')를 부른다.
// 작은 천하의 s.officers에는 새 장수 64명이 없다. OFFICERS를 그대로 돌지 말고 people.js의 rosterOf(s) → [id], friendsOf(id, s), fansOf(id, s)를 쓴다.
//
// ─── 시작과 저장 ──────────────────────────────────────────────────────────
// World.create({ lord:'liu'|'cao'|'sun', seed, difficulty:0|1|2, seats:[{name, difficulty?},{name, difficulty?}], map = 'wide' })
//   난이도는 컴퓨터 군주가 얼마나 영리한지(const.js의 MIND)와 플레이어를 얼마나 자주, 얼마나 불리해도 치는지를 바꾼다. 전투의 적 솜씨는 battleSetup의 difficulty가 정한다.
//   권하는 말(진, 나설 장수, 어디를 칠지, 어떻게 막을지, 이길 가망)은 쉬움(0)에서만 한다: world.advice() → true. 다른 난이도에서는 사실만 알린다.
// world.save() → 그냥 JSON 객체(v: 판 번호, 지금 4). World.load(객체 또는 문자열). 옛 판은 MIGRATE로 고쳐 읽는다.
//
// ─── 상태 world.s (읽기 전용으로 쓰세요. 바꿀 때는 아래 함수로. 여기 없는 값은 안에서만 쓴다) ──────────────
// map 'wide'|'y190'|'small', day 시작한 해(207년, 190년, 작은 천하는 208년) 1월 1일부터 센 날수(0부터), year, month 1-12, date 1-30
// phase 'january' 1월 일 나누기 | 'flow' 시간이 흐름 | 'battle' pending 전투를 기다림 | 'captives' 포로를 정해야 함 | 'won' | 'lost'
// player 'liu'|'cao'|'sun', difficulty, seats:[{name,difficulty?}], seat 0|1, fought 마지막으로 싸운 날, plan? 마지막에 쓴 우리 진(battle/plan.js)
// castles { id: { f 세력 | null 주인 없음, gold, troops 예비병(아직 어느 장수도 따르지 않는 병사), farm 0-100, wall 0-100, pop 사는 사람, top 지금까지 가장 컸던 크기 0~2, officers:[ids], guests? [자리가 없어 손님으로 머무는 장수], jailed:[ids], guard? { 장수: 병사 } 플레이어가 정해 둔 지킬 사람, pol? 자치 지침(data/world.js의 POLICY) } }
// officers { id: { f 'liu'|'cao'|'sun'|'biao'|'zhang'|'lu'|'teng'|'free', at 성|null, lv 1~30, xp, arts [Q, W, E, R 저마다 0 안 배움, 1 배움, 2 강화], loyal 0-100, items:[보물 ids], state, marks, army 부대 id|null, job, wins, losses, met, post? 플레이어가 고른 자리(stand.js), sown? 이간계에 마음이 흔들린 해 … } }
//   state 'ok' 성에 있음(손님도) | 'march' 부대에 있음 | 'envoy' 사신으로 나가 있음(at과 army는 null. 우리 사람이고 봉급도 받는다) | 'captive' 잡혀 있음(held 잡은 세력, at 옥이 있는 성) | 'free' 재야를 떠돎 | 'hidden' 숨은 인재(이름을 보여 주지 마세요) | 'dead'
//   marks [{ kind:'favor'|'grudge', to 장수, why 까닭(해는 빼고 적음), year, me 플레이어를 향한 마음, heavy 동료를 벤 원한 }] 많아야 두 개
// armies [{ id, f, kind:'attack'|'block'|'move'|'retreat', path:[성 … 목적지], leg 지금 걷는 길이 path의 몇 번째인지, from, to 지금 걷는 길의 두 끝, road ROADS 번호(-1이면 길 없이 달아나는 중), officers:[첫째가 대장], men:{ 장수: 이끄는 병사 }, troops men의 합, gold, day0 그 길에 든 날, day1 to에 닿는 날, meet 길만 막고 돌아올 부대, prey 쫓는 부대의 id, beat 싸움에 지고 달아나는 중 }]
//   목적지는 path의 마지막 성이다. to는 지나가는 성일 수 있다. 화면은 world.armies()를 쓰면 편하다
//   'block'은 컴퓨터 군주가 제 성으로 오는 적을 길에서 막으려고 내보낸 부대다. to가 우리 성이어도 그 성을 노리는 것이 아니다. 우리가 막으러 나간 부대는 'attack'에 meet:true다.
// bonds, pacts, faith, envoys, plea, lastPlea, mail 이웃과의 사이(pact.js 첫머리에 모양이 있다. 화면은 아래 '이웃과의 사이'의 함수를 쓴다).  quest 삼고초려의 형편 | null (화면은 world.quest()를 쓴다)
// news [{ day, year, month, date, kind, text, who:[ids], castle, big, far? }] 오래된 것부터 300개까지. 넘치면 먼 곳의 일과 작은 일부터 지우고, 성과 사람을 얻고 잃은 일은 끝까지 남긴다(stale). far:true는 우리와 맞닿지 않은 남의 일이라 기록에만 남긴 것(big은 언제나 false). '소식' 화면에서는 따로 묶거나 접어 둔다
//   kind year|march|move|battle|castle|captive|recruit|release|jail|execute|persuade|search|mark|favor|freed|jailed|turned|killed|level|leave|warn|rumor|book(비법서의 소문)|grown(성이 커짐)|pact(동맹, 조공, 선물, 사신)|war(남의 싸움)|fall|won|lost
// pending 기다리는 전투 ev | null, captives 정해야 할 포로 [ids], store 아직 주지 않은 보물 [ids], report 지난 1월의 결과 [{castle, job, officers, text, big}]
// fav { 0:[ids], 1:[ids] } 자리마다 아끼는 장수, wish [ids] 탐나는 장수
// tally { battles, wins, losses, draws, attacks, defends, fields, taken, lost, recruited, refused, released, jailed, executed, found, treasures, favors, met, left }
//
// ─── 시간 ────────────────────────────────────────────────────────────────
// world.advance(days = 1) → 그동안 생긴 일 [ev]. stop:true인 일이 생기면 그날에서 멈춘다. 'flow'가 아닐 때 부르면 기다리는 일을 다시 알려 준다(그때는 { t:'captives' }도 나온다).
//   { t:'january', stop, year, income, text, lines }           → 1월 화면을 열고 finishJanuary()로 끝낸다. lines는 옥의 원한, 녹봉이 모자란 일, 떠날지 모르는 장수
//   { t:'warn', stage:'muster'|'march', stop, f, from, to, day1, days, army?, officers?, troops?, text } 적이 우리 성을 노려 모이는 중 | 떠남
//   { t:'warn', stage:'hunt', stop, f, from, to 물러나는 우리 군대가 가는 성, army 쫓는 적, prey 쫓기는 우리 군대, officers, troops, days, day1 따라잡힐 날, text } 물러나는 우리 군대를 적이 쫓아옴. 고를 답은 없다(answers는 [])
//   { t:'warn', stage:'meet', stop, f, from 적이 나온 성, to, army 막아선 부대, officers, troops, mine 길이 막힌 우리 부대, text } 우리가 치러 가는 성에서 적이 나와 길을 막아섬(되돌리려면 recall(ev.mine))
//     'march'는 우리가 막 얻은 성으로 이미 오고 있던 군대에도 나온다
//   { t:'weary', army, to, officers, p 쉬움에서만, text }        길에서 이겼지만 장수들이 모두 지친 우리 군대. 다음 날 한 번 나온다(stop 없음. answers(ev)로 되돌릴 수 있다)
//   { t:'battle', stop, id, kind:'field'|'siege', road, castle|null, attacker 0|1(0이 플레이어), fs:[세력,세력], armies:[id|null,id|null], n 나서는 수, name, text, favor?, hunt? 물러나던 군대를 따라잡은 싸움이면 쫓은 쪽 0|1 } = s.pending
//   { t:'favor', stop, id, to, how:'turn'|'open', text }        은혜를 갚으려고 군사를 돌리거나(turn) 성문을 엶(open)
//   { t:'take'|'lose', stop, castle, captives, freed, text, gate? }    싸우지 않고 얻거나 잃은 성(길에서 진 적이 버리고 달아난 성도 take). gate:true는 빈 관문에 들어섬
//   { t:'missed', army, castle, officers, text } 쫓던 적을 놓쳐 우리 군대가 돌아옴 (stop 없음)
//   { t:'fall', stop, f, text } 세력이 사라짐, { t:'won'|'lost', stop, text }
//   { t:'letter', stop, id:'samgo', key, from 보낸 장수|null, castle, title, text, lines, joined } 이야기 편지. 아래 삼고초려를 본다
//   { t:'rumor', id 장수|null, castle, text } 이름난 소문(와룡이라는 선비, 제갈량이 유비에게 갔다는 일). 멈추지 않는다
//   { t:'lore', castle 성|null, text } 비법서가 어느 고장이나 성에 있다는 소문(books.js). 멈추지 않는다
//   { t:'arrive'|'back', castle, officers, text } 우리 부대가 닿음(동맹이 먼저 얻은 성이면 싸우지 않고 back으로 돌아온다. 만나지 못하고 돌아온 사신도 back이다). 지나가는 우리 성에서는 나오지 않는다. 가던 길이 막혀 지나던 성에 머물렀으면 arrive에 halt:true, goal 가려던 성, stop:true가 붙는다
//   { t:'help', f, from, to, officers, text } 적이 도우러 옴, { t:'calm', f, from, to, text } 적이 군사를 거둠(동맹을 맺어서일 때도) (stop 없음)
//   { t:'grown', castle, size 1|2, name, gain, text } 우리 성이 처음으로 그 크기가 됨 (stop 없음)
//   { t:'envoy', stop, f, officer, ok true|false|null 선물만 보냄, gift, offer, title, lines:[{ who, text }], news:[글] } 사신이 대답을 가지고 돌아옴
//   { t:'plea', stop, f, who, offer:{ kind:'pact'|'renew'|'tribute', years, share, gold }, title, lines, yes:[글], no:[글] } 다른 군주의 사신이 옴. answerPlea(yes)로 답한다. 서른 날 안에 답하지 않으면 돌아간다
//   { t:'term', stop, f, left:'three'|'day', until, title, text, lines, renew:{ ok, why } } 동맹이 석 달 남음(그쪽이 그만두겠다고 알려 올 때도) | 오늘 끝남
//   { t:'broke', stop, f, by 약속을 어긴 세력, castle|null, title, text, lines } 동맹이 깨짐(쳐들어감, 조공을 바치지 못함), { t:'gift', f, gold, text } 다른 군주가 금을 보내옴 (stop 없음)
// world.armyPos(army) → 지금 걷는 길 위의 자리 0(from)~1(to). road가 -1이면 두 성 사이를 곧게 이으면 된다.
// world.armies() → 모든 부대 [{ ...부대, mine 우리 부대, at 그 자리 0~1, next 다음에 닿을 성, goal 목적지, dayEnd 거기 닿는 날, days 남은 날 }]
// world.invasions() → 우리 성을 노리는 적의 소식(어느 난이도에서나) [{ f, force '조조군', from, to 우리 성, stage 'muster' 모이는 중|'march' 오는 중, army|null, day1 닿는 날, days 남은 날, officers?, troops?, text 한 줄 소식 }]
//
// ─── 1월 (phase 'january') ───────────────────────────────────────────────
// JOBS [{ id, name, stat, statName, desc }] 농사 farm, 징병 recruit, 훈련 train, 수색 search, 성벽 wall, 설득 persuade
// world.jobs(castle) → { castle, name, gold, troops, farm, wall, income, rumor 'man'|'item'|'near'(이웃 고을에 인재가 있음)|null, rumorText, captives:[설득할 수 있는 포로], list:[{...JOBS, open, why}],
//                        officers:[{ id, job, target, suggest, suggestTarget, stats, est:{farm:'…', …} }] }
// world.assign(officer, job|null, castle, target?) → { ok, why, text }   target은 설득할 포로(빼면 가장 쉬운 포로)
// world.suggest(castle?) → [{ officer, job, target, text }]   castle을 빼면 모든 성.  world.applySuggest(castle?) 추천대로 맡긴다
// world.finishJanuary() → 결과 글 [문자열]. 일을 맡기지 않은 장수는 추천대로 한다. 자세한 것은 s.report. phase는 'flow'가 된다.
// world.january() → 우리 성마다 jobs(castle)의 값. 자치 지침이 없는 성(직접 정할 성)이 앞에 온다
// 자치 지침(policy.js): world.policyOf(castle) → 'even'|'farm'|'men'|'find'|null, world.setPolicy(castle, key|null) → { ok, why }, world.policyAll(key|null) → [바뀐 성]. 이름은 data/world.js의 POLICY.
//   지침을 내린 성은 1월이 되면 장수들이 이미 일을 맡고 있다(손으로 바꿀 수 있다). 1월에 내리면 곧바로 나누고, 같은 지침을 다시 내리면 처음부터 다시 나눈다. 거두면 맡은 일은 그대로다.
//   policyAll은 적과 맞닿지 않은 우리 성 모두에 내린다. 새로 얻은 성은 가장 가까운 우리 성의 지침을 따르고, 빼앗긴 성의 지침은 사라진다. 어느 난이도에나 있다
//
// ─── 레벨과 무장기 포인트 ────────────────────────────────────────────────────
// 모든 장수는 1레벨에서 시작해 30레벨까지 오른다. 이끄는 병사는 1레벨 55명, 한 레벨에 5명씩, 30레벨 200명(100명까지 걷고, 넘는 만큼 말을 탄다).
// 포인트는 1레벨에 하나, 그 뒤 세 레벨마다 하나(4, 7, … 28). 무장기마다 배움과 강화 두 단계. Q W E는 언제든, R은 19레벨에 배움, 22레벨에 강화. 남의 장수가 우리에게 오면 포인트를 모두 돌려받는다.
// world.spenders() → 포인트를 쓸 수 있는 우리 장수 [ids]
// world.learn(id, slot 0~3) → { ok, why, key null|'full'|'level'|'point'|'owner', id, slot, skill, stage, points 남은 포인트 }   world.unlearn(id, slot) 한 단계 도로 물린다(화면이 열려 있는 동안 고르기를 되돌릴 때)
// world.autoLearn(id) → { ok, why, arts, points } 남은 포인트를 알맞게 모두 쓴다.   world.officer(id)에 arts, points, canSpend, skills:[{ id, slot, key 'Q'.., name, stage 0~2, max, open, why, text 못 찍는 까닭, at 열리는 레벨 }], men, foot, horse가 있다
//
// ─── 군사 (phase 'flow') ─────────────────────────────────────────────────
// 지도의 어느 성이든 갈 수 있다. 우리 성은 그냥 지나가고, 길에 남의 성이 있으면 그 성(stop)을 먼저 얻어야 하므로 거기가 목적지가 된다.
// world.routeTo({ from 성 | army 부대 id, to }) → { ok, why, kind:'attack'|'move', path:[성 …], roads:[길 번호 …], legs:[길마다 날수], days, stop 먼저 얻어야 하는 성|null, full:{ path, roads, days } to까지의 온 길, tie?, via 지나가는 동맹의 성 [성 …], wait?, back? 길 위에서 돌아서는지 }
//   path의 마지막이 이번에 갈 곳이다. 군대를 넣으면 path의 첫 성은 지금 등지고 걷는 성이고, days와 legs[0]은 앞으로 남은 날이다
// world.retarget(army, to) → routeTo와 같은 값 + day1, dayEnd. 길 위의 우리 군대를 다른 성으로 돌린다
// world.canMarch(from, to) → routeTo({ from, to })와 같다.   wait는 장수들이 모두 지쳐서 못 갈 때(ok:false) 가장 먼저 기운을 차리는 장수까지 남은 날. tie:{ f, text, confirm:[글 셋] }는 동맹의 성을 치려 할 때만 있다. text를 보여 주고, 보내기 전에 confirm으로 한 번 더 묻는다. march()가 되면 동맹이 깨지고 모든 군주가 멀어진다
// world.march({ from, to, officers, men?:{ 장수: 병사 }, troops?, gold?, meet? }) → { ok, why, army, day1, dayEnd, … }  성을 칠 때는 다섯 명까지, 저마다 10명 이상. men은 한 명씩 나눠 준 병사(한도 menCap까지), 빼면 troops명(그것도 빼면 되는 만큼)을 힘센 장수부터 채운다. to가 우리 성이면 옮기기(move)다.
//   지친 장수(체력 60%가 안 됨)가 끼어 있으면 { ok:false, why, who 그 장수, wait 남은 날 }. 막으러 나갈 때(meet)도 같다. 우리 성끼리 옮기는 것은 지쳐도 된다.
//   meet:true면 그 길로 오는 적만 막고 돌아온다. 막을 적이 그 길에 없으면 ok:false이고, 가는 길에 적이 사라지면 스스로 돌아온다.
// world.move(officers, from, to, { men?, troops?, gold? }?) → 같음. 우리 성끼리(사이가 우리 땅으로 이어졌으면 멀어도 된다). 옮기는 병사는 닿은 성의 예비병이 된다.
// world.guard(castle) → 지금 적이 오면 누가 얼마로 지키나 { set 직접 정했는지, officers, men:{}, folk:{ 함께 설 성 사람 }, limit:{ 장수: 한도 }, troops 예비병, rest 나서지 않는 예비병, crowd 모이는 성 사람 }
// world.setGuard(castle, { 장수: 병사 } | null) → { ok, why }  다섯 명까지. null이면 정한 것을 지운다(힘센 장수부터 저절로 채운다). 정한 장수가 성을 떠나면 그만큼 빠진다
// 물러나는 적 쫓기(hunt.js): 물러나는 군대(armies의 kind가 'retreat')는 쫓아가 칠 수 있다. 싸움에 진 군대(beat)는 이틀쯤 앞서 달아나고 걸음이 조금 빠르며, 쫓는 군대(prey 쫓는 부대의 id)는 더 빠르다. 이긴 날 곧바로 나서면 대개 따라잡는다
//   world.routeTo({ from | army, prey 부대 id }) → routeTo와 같은 모양(kind는 'attack', days는 따라잡을 때까지) + meet:{ x, b, t } 만나는 길과 그 길의 어디쯤(0~1), who 나설 수 있는 장수(방금 그 군대를 이긴 장수는 지쳤어도 된다). path의 마지막 둘이 x와 b다. 닿을 수 없으면 meet이 없고 why가 '따라잡지 못함'
//   world.march({ from, prey, officers, men? | troops? }) → march와 같다.   world.retarget(army, null, { prey }) 길 위의 군대로 쫓는다. 놓치면 { t:'missed', army, castle, officers, text }가 나오고 스스로 돌아온다
//   길에서 만나면 { t:'battle', kind:'field', hunt 쫓은 쪽 0|1, … }. 성 사람은 끼지 않는다. 우리 군대도 쫓긴다: { t:'warn', stage:'hunt', stop, f, from, to 우리 군대가 가는 성, army 쫓는 적, prey 쫓기는 우리 군대, officers, troops, days, day1, text }
// world.recall(armyId) → { ok, why, day1, to },  world.army(armyId) → 부대 | null
// world.marchView({ from, to, officers, men? | troops? }) → { tie?, kind, path, roads, stop, goal 이번에 갈 성, days, arrive, max 데려갈 수 있는 병사, men:{ 장수: 병사 }, limit:{ 장수: 한도 }, split:{ 장수: { foot, horse } }, troops, left:{officers, troops}, notes:[글], vigor:{ 떠나는 성의 장수: vigorOf의 값 }, level 0-4|null, text '유리함' 같은 어림 }  level과 text, 적이 도우러 오거나 막아설 수 있다는 귀띔은 쉬움에서만 있다
// world.suggestMarch(from, to) → { officers, troops, level, text, reason?, wait? } | null   쉬움에서만. 지친 장수는 고르지 않는다. wait가 있으면 그만큼(날) 쉰 뒤에는 칠 만하다는 뜻이다. 누구를 보내도 많이 불리하면 officers는 []이고 reason에 까닭과 할 일이 적혀 있다(그 글을 보여 주고 아무도 고르지 마세요)
// world.threats() → 우리 성으로 오는 적 [{ f, from, to, army|null, day1, officers?, troops? }],  world.answers(threat 또는 warn ev) → 쉬움에서만(다른 난이도에서는 []) [{ kind:'wait'|'help'|'meet', p 성을 지킬 가망, road? 길에서 이길 가망(meet), level, text, from, to, officers, troops, days }]
//   우리 길을 막아선 적을 알리는 ev(stage 'meet')나 지친 우리 군대를 알리는 ev(t 'weary')를 넣으면 어느 난이도에서나 [{ kind:'go' 그대로 나아가기 | 'recall' 되돌리기, p 길에서(weary면 성에서) 이길 가망(쉬움에서만), level, text, army }]
// world.answer(답) → 그 답을 실제로 한다(help는 move, meet은 march, recall은 recall)
//
// ─── 이웃과의 사이 ───────────────────────────────────────────────────────
// world.lords() → 우리, 이웃(센 군주부터), 나머지 차례로 [{ f, lord, name, force, seat, castles, near, us, strong 우리에 견준 힘의 낱말, state:{ k:'war'|'pact'|'calm', text, until, soon, ending }, bond:{ v, word }, pay|null, envoy|null }]
// world.lord(f) → 위의 것 + { faith:{ v, word }, friends:[f], foes:[f], tale:[{ year, month, text }], says } | null.   world.faith(f?) → { v, word } 신의(빼면 우리)
// world.offers(f) → [{ key:'gift'|'pact'|'renew'|'end', ok, why }],  world.gifts(f) → [{ gold | item, name?, ok, why, worth }],  world.tributeOf(share) → 해마다 바칠 금
// world.weigh(f, { kind, years, share, gift }) → { mood 0~4|null, word, reasons:[글 둘까지] } 예상되는 대답. 어려움에서는 까닭만 있다
// world.envoysOf(f) → [{ id, at, days, back, pol, note|null }],  world.sendEnvoy({ officer, to, gift, offer:{ kind, years, share }|null }) → { ok, why, id, days, back },  world.envoys(),  world.recallEnvoy(id) → { ok, why }
// world.plea() → 기다리는 남의 사신(사건 plea와 같은 모양) | null,  world.answerPlea(true|false) → { ok, lines, news }
// 동맹은 군주마다(우리도) 둘까지. 동맹의 성은 칠 수 없고 지나갈 수는 있다. 값은 const.js의 '이웃과의 사이', 셈은 pact.js
//
// ─── 사는 사람 ────────────────────────────────────────────────────────────
// world.popOf(castle) → { pop, text, size 0~2, name, at, next, grow, why, room:{ n, max }, … },  world.castle(id)에도 pop, size, cap 둘 수 있는 예비병, guests가 있다. data/world.js의 CASTLE[id].big은 처음 크기일 뿐이다(folk.js)
//
// ─── 관문(190년 판) ───────────────────────────────────────────────────────
// 험한 길목 일곱 곳. 장수가 머물러야 관문이고, 아무도 없으면 누구나 그냥 지나간다. 사는 사람도 금도 옥도 1월의 일도 없다. 장수가 다섯까지 머물며, 그들이 이끌 병사가 달마다 가장 가까운 제 성에서 온다.
// world.castle(관문) → { gate:true, empty 비었는지, pop:null, cap:null, room:{ n, max:5 }, force 주인 이름 또는 '지키는 이 없음', … }
// 빈 관문으로 가면 kind는 'attack'이지만 싸우지 않고 들어선다(사건 take에 gate:true). 우리 장수를 관문에서 다른 성으로 옮기면 마지막 사람이 떠날 때 관문이 빈다. 적의 관문은 길을 막는다: 너머의 성으로 가려 하면 그 관문이 stop이다.
// 관문의 싸움은 성문에서 시작한다. 거리와 관청이 없어 성문이 뚫리면 그 너머 길에서 끝나고, 성 사람은 끼지 않는다. world.zones(ev) → 그 싸움의 땅 다섯 [{ terrain, up }](battleSetup을 부르지 않고 땅만 볼 때)
//
// ─── 장수의 체력 ──────────────────────────────────────────────────────────
// 전투를 마친 체력이 그대로 이어진다. 성에 있을 때만 하루에 1/150(한 달에 20%)씩 찬다. 길 위와 옥에서는 차지 않고, 쓰러졌던 장수는 5%에서 시작한다.
// world.books() → { books [찾았지만 아직 읽지 않은 책], scrolls [아직 쓰지 않은 병부와 진법서], found 찾은 책의 수, read [{ who, …읽은 책 }], heard [들은 소문] }(books.js의 loreView)
// world.takers(책이나 병부) → 우리 장수 모두 [{ id, key, why 못 받는 까닭 }], 받을 수 있는 사람이 먼저.   world.readBook(책, 장수), world.useScroll(병부, 장수) → { ok, why, line }. 한 장수는 책을 한 권만 읽고, 되돌릴 수 없다
// world.light(장수, on) 같은 칸의 두 무장기 가운데 책의 것(true)이나 제 것(false)을 칸에 세운다.   책의 무장기에 찍기는 world.learn(id, 4), world.unlearn(id, 4)
// world.vigorOf(id) → { k 0~1, hp 지금 체력, hpMax, ready 나설 수 있는지, days 나설 수 있을 때까지 쉴 날, full 다 찰 때까지 쉴 날 }   길 위에 있으면 days와 full에 성에 닿을 때까지의 날도 들어 있다
//   60%가 되어야(ready) 성을 치러 가거나 길을 막으러 나선다. 성을 지키는 싸움에는 지친 장수도 지금 체력 그대로 선다. 컴퓨터 군주도 똑같다.
//   저장에는 officers[id].vigor = { k, day }로만 적고 지금 값은 날수로 셈한다. 없으면 100%다(예전 저장도). 화면은 반드시 vigorOf로 읽는다.
// 쓰러진 병사는 돌아오지 않는다. 예비병은 달마다 저절로 조금씩(growOf), 그리고 1월의 징병으로만 는다.
//
// ─── 삼고초려(유비로 할 때) ──────────────────────────────────────────────────────
// world.quest() → null 또는 { id:'samgo', visits 다녀온 횟수, place:'yungjung', name:'융중', from 유비가 있는 성|null, can, why 못 가는 까닭, days 걸릴 날, nextDay 이날부터 갈 수 있음, text 권하는 글 }
// world.visit() → { ok, why, days 흐른 날, scene|null, events }   날이 실제로 흐른다. 장면(scene)을 먼저 보여 주고, events는 advance가 돌려준 것처럼 다룬다. 적이 움직여 되돌아오면 ok:false, scene:null이고 events에 그 일이 있다
//   scene { key:'samgo1'|'samgo2'|'samgo3', title, joined:[새로 온 장수], lines:[{ who 장수 id|null, name 말하는 사람(빈 글이면 이야기꾼의 글), text }] }   who가 null인데 name이 있으면 그림이 없는 사람(동자, 제갈균)이다
//   처음에는 소문(t:'rumor')뿐이고 quest()는 null이다. 성 다섯, 서서가 우리 장수, 양양이 우리 성이면 서서의 편지('samgo0')가 오고 그때부터 찾아갈 수 있다. 서서가 세상을 떠났으면 세 해 뒤에 그가 남긴 편지가 온다
//   사건 t:'letter'의 key: 'samgo0' 서서의 편지, 'samgo4' 제갈량이 온 지 90일 뒤 황월영이 옴(joined에 황월영). lines의 모양은 장면과 같다
// 190년 판에서는 제갈량이 세상에 나오는 198년에 이야기가 시작된다. 자세한 규칙은 quest.js. 다른 군주로 하면 208년 3월(190년 판은 199년 3월부터)에 제갈량이 컴퓨터 유비에게 가고, 유비가 형주에 없으면 융중에 남아 양양의 주인이 수색으로 드물게 만난다.
//
// ─── 전투 ────────────────────────────────────────────────────────────────
// world.battleSetup(ev, pick?) → new Battle(...)에 넘길 값. pick = { officers:[나설 순서], men:{ 장수: 병사 }, plan 진(battle/plan.js), tactic, post:{ 장수: 'front'|'rear' } } 이고 없거나 일부만 있어도 된다. 마지막으로 부른 값이 그 전투의 것이 된다(applyBattle이 병사를 셈할 때 쓴다).
//   보통은 양쪽에서 n(3 또는 5)명이 나선다. sides[0].officers는 n명(쉬움에서는 추천 순서, 다른 난이도에서는 군대면 출진할 때 고른 차례, 성이면 이름난 차례), sides[0].bench는 [{off, troops}] 바꿔 넣을 수 있는 나머지,
//   sides[0].plan은 우리 진: 고른 것, 없으면 지난번에 쓴 것(s.plan), 처음에는 { style:'base' }. 어느 난이도에서나 같다. sides[1].plan이 null이면 적의 진은 전투가 스스로 고른다.
//   sides[0].advice는 { officers, plan:{ style 밑그림의 이름, why 까닭 한마디 }, tactic } 추천(쉬움에서만, 아니면 null). 벤치의 장수를 넣으려면 pick으로 다시 부르면 된다.
//   병사: troops[k] = own[k] 그 장수를 따르는 병사 + folks[k] 함께 선 성 사람. total 나눌 수 있는 병사(성이면 예비병, 부대면 이끌고 온 병사), rest 나서지 않는 병사, limit { 장수: 한도 }, crowd 모인 성 사람. pick.men으로 저마다 한도까지 나눠 줄 수 있다.
//   per: 양쪽에 둘 이상 있으면 2(둘씩 함께 싸운다), 아니면 1. officers[k]에는 skills(네 무장기), arts(네 단계), ult(이번 전쟁에서 R을 이미 썼는지)가 있다.
//   더 있는 값: n, name, wall(성벽 0-100, 성벽 화살의 세기). 컴퓨터 쪽 군사기는 정해져 있고, 플레이어 군사기는 고를 때까지 null이다.
//   지친 장수는 officers[].hp가 hpMax보다 작다. 추천은 체력까지 보고 고른다.
//   성을 지키는 쪽과 제 성으로 오는 길을 막는 쪽에는 성 사람들이 함께 싸운다(성벽이 높고 나서지 않는 장수가 많을수록 많다). 나서는 장수마다 제 한도에서 빈 자리에만 들어가 처음부터 함께 선다(sides[t].folk명, troops 안에 들어 있다). 싸우는 동안 병사가 더해지는 일은 없다.
// world.battleWarnings(ev) → 맡기기 전에 알려 줄 것 [{ kind:'grudge'|'fav'|'tired' 나서는 우리 장수가 지침|'foetired' 나서는 적장이 지침|'wish', id, ids?(tired, foetired), to?, seat?, text }]
// world.applyBattle(ev, battle.result) → { winner, news:[글], captives:[정해야 할 포로], taken 얻은 성|null, lost 잃은 성|null, levels:[{id, from, to, up 오른 능력치 { str, lead, int, pol }, points 새 무장기 포인트, men 더 이끄는 병사, hp 늘어난 체력, ult 1 R을 배울 수 있게 됨|2 강화할 수 있게 됨|0}], marks:[{id,kind,to}], freed, jailed:[잡혀간 우리 장수], escaped, men:[우리가 잃은 병사, 적이 잃은 병사], folk:[쓰러진 성 사람, 적의 성 사람], vigor:[{ 나선 우리 장수: { was 싸우기 전 0~1, k, hp, hpMax, ready, days, full } }, { 적장: … }] }
//   이긴 싸움의 news[0]은 실제로 나서서 앞장선 장수(결과 화면의 일등 공신과 같은 셈)를 부르고, 소식(s.news)의 who에도 그 장수가 들어 있다.
//   sway:[id]가 있으면 이간계에 마음이 흔들린 장수들(적장도 우리 장수도), swayBack은 우리 이간계가 반계에 되돌아와 우리 장수가 흔들렸다는 뜻이다. 얼마나 떨어졌는지는 보여 주지 않는다.
//   men은 성이나 부대에서 줄어드는 병사 수와 똑같다. 싸움터에서 줄어든 수(men + folk) 가운데 성 사람의 몫은 뺀 값이다. battle/auto.js의 예상(gist)과 같은 셈법이다.
// world.leaveBattle(ev) → { ok, text, why? } 싸우지 않고 물러난다. 지키던 성이면 성을 내준다. 물러나던 우리 군대가 따라잡혔으면(ev.hunt === 1) ok:false이고 싸움은 그대로 기다린다(직접 싸우거나 맡긴다).
// world.quickBattle(ev, pick?, opt?) → 빠른 계산으로 만든 결과(battle.result와 같은 모양). world.quickPredict(ev, pick?, runs?, opt?) → { win, draw, loss:[적게, 많게] }
//   opt.edge = [우리 솜씨, 적 솜씨]. 1이면 컴퓨터끼리 싸운 것과 같다. 균형을 볼 때는 서투른 사람 0.96, 보통 1.05, 잘 싸우는 사람 1.2로 어림했다.
//
// ─── 포로와 장수 ──────────────────────────────────────────────────────────
// world.captiveView(id) → 우리가 잡은 장수가 아니면 []. 아니면 네 가지 [{ choice:'recruit'|'release'|'jail'|'execute', name, gain, cost, reacts:[{id, kind, later?}], locked, why, feel?{level 0-4, text}, upset?:[마음 상할 우리 장수], confirm?:[한 번 더 물을 글] }]
//   옥에 가둔 장수(castles[c].jailed)도 같은 함수로 풀어 주거나 벨 수 있다. 등용은 잡은 때와 1월의 설득으로만 된다.
//   은혜를 갚으려고 싸우지 않고 성에 남아 기다린 장수도 포로로 들어온다. 이때 officers[id].by는 자기 자신이고("누구에게 사로잡혔다"고 쓰지 마세요),
//   네 가지 모두에 waited:true, title '우리를 기다린 장수', story 한두 문장, voice 우리를 맞으며 하는 말(따옴표 없음)이 들어 있다. 다른 장수는 waited:false. 기다린 장수에게는 언제나 등용을 권할 수 있고, 대개 함께한다.
// world.decideCaptive(id, choice) → { ok, line, reacts }. 등용을 거절하면 ok:false이고 포로는 그대로 남아 나머지 셋 가운데 다시 고른다. 모두 정하면 phase가 'flow'(또는 'won')로 돌아간다.
// world.feeling(id) → { level 0-4, text } 우리에게 품은 마음(숫자는 보여 주지 않는다). 등용을 권하면 따를 가망: 4와 3 열에 아홉 넘게, 2 열에 여섯, 1 넷에 하나, 0 아주 드물게(군주와 적 군주의 의형제는 따르지 않는다)
// world.gift(itemId, officer) → { ok, why, line } 보물을 내린다(우리 장수: 충성이 오름, 옥의 장수: 마음이 풀림).  world.takeBack(itemId, officer) 거둬들인다(충성이 떨어짐)
// world.officer(id) 장수첩 한 쪽, world.castle(id) 성 정보 한 쪽 (advice.js의 officerViewOf, castleViewOf)
// world.toggleFav(seat, id), world.toggleWish(id) → 켜졌는지
//
// ─── 도움말과 자리 바꾸기 ────────────────────────────────────────────────────
// world.takeSeat(seat) → status(seat).  world.status(seat) → 글 세 줄 [방금 있었던 일, 위험한 것, 할 수 있는 일]
// world.hints() → { text, act|null } 지금 하면 가장 좋은 일 하나(쉬움에서만. 다른 난이도에서는 { text:'', act:null }). act의 값을 그대로 쓰면 도움말이 뜻한 대로 된다.
//   { kind:'march', from, to, officers, troops } → march(act)              { kind:'move', from, to, officers, troops } → move(act.officers, act.from, act.to, { troops: act.troops })  물러날 때는 모두가 들어 있다
//   { kind:'help'|'meet', from, to, officers, troops } → answer(act)       { kind:'wait' } 기다리기(글이 1월이나 다음에 할 일을 하나 알려 준다. 지금 누를 단추는 없다)       { kind:'gift', officer, item } → gift(act.item, act.officer)
//   { kind:'recall', army, castle } → recall(act.army) 떠날 때보다 형편이 크게 나빠진 부대       { kind:'visit' } → visit() 융중으로 와룡 선생을 찾아가기
//   동맹의 성을 치라고 권하는 일은 없다. 이웃한 땅이 모두 동맹의 것이면 기다리라고 말한다
//   { kind:'job', job, castle, target? }, { kind:'finish' } 1월          { kind:'battle', officers, plan, tactic } 전투 준비의 추천       { kind:'captive', officer }
// world.rumors(castle?) → 올해 천하의 소문 셋까지 [{ kind, id 장수, to 얽힌 우리 장수|null, castle 그가 있는 성|null, here 우리 성이면 그 성|null, text }]. castle을 넣으면 그 성에 있는 장수의 소문만.
//   kind 'hides' 이름을 아는 떠돌이가 우리 성에 있음 | 'left' 올해 군주를 떠남 | 'grudge' 원한을 품고, 'favor' 은혜를 품고 가까이 온 적장. text는 그대로 보여 주면 되는 온전한 문장이다.
// world.difficulty 지금 자리의 난이도(없으면 처음 고른 난이도), world.setDifficulty(n, seat?)
// world.season() 'winter'|'spring'|'summer'|'autumn',  world.isFront(castle), world.incomeOf(castle), world.growOf(castle), world.countOf(세력?)
//
// ─── 알아 두면 좋은 규칙(값은 const.js) ──────────────────────────────────────
// 넓은 천하: 군주마다 성격(ZEAL)이 있어 유표, 유장, 장로는 드물게 나서고 조조와 마등은 자주 나선다. 하나 남은 성은 처음 세 해(플레이어의 성은 한 해. 190년 판에서는 거꾸로 다른 군주가 한 해, 플레이어가 세 해) 동안 컴퓨터 군주가 치지 않는다(MERCY).
//   수색은 우리 성에 아무도 없으면 이웃한 남의 고을까지 찾아다닌다. 섬길 곳을 잃은 장수는 가까운 성 열 곳 가운데 한 곳으로 간다(WANDER).
//   동맹에 둘러싸여 좁은 땅에서 두 해 넘게 새 성을 얻지 못한 컴퓨터 군주는 동맹을 그만두겠다고 미리 알리거나(석 달 뒤 끝), 신의가 낮으면 그대로 벗을 치기도 한다(TIE_DAYS, TIE_TURN, SLY, pact.js의 tireOf).
//   천하가 열리면 컴퓨터 군주는 얼마 동안 군사를 기른 뒤에 먼저 나선다(FIRST. MIND.EARLY를 곱해 어려움일수록 빠르다). 우리에게 성을 빼앗긴 군주는 곧 되찾으러 올 수 있다(WAKE).
//   컴퓨터 군주의 머리(ai.js, 숫자는 const.js의 MIND)는 장수의 힘, 병사, 땅이 제 세력에 견주어 가장 많이 느는 수를 고른다. 치러 나설 때는 이길 가망과 비우고 간 성의 위태로움을 함께 따지고, 모자라면 뒤쪽의 센 장수부터 국경으로 부른다.
//     달마다, 그리고 성을 잃으면 곧바로 장수를 위태로운 국경과 노리는 성 앞으로 옮긴다. 쉬는 동안에도 뚜렷한 틈(사람이 거의 없는 성, 지친 성)은 노리고, 가망 없는 성은 비우고 물러난다. 난이도가 낮을수록 늦게 알아채고 드물게 움직인다(쉬움은 성을 비우지 않고, 쉬는 동안에는 틈을 보아도 그냥 쉰다).
// 병사 수의 잣대는 한 세력의 장수가 평균으로 이끄는 병사(people.js의 unitOf)다. 레벨이 오르면 함께 커진다. const.js의 STAY 같은 값은 모두 그 몇 배인지다.
// 돈: 1월에 농사만큼 들어오고, 후방의 돈과 전선에서 쓰고 남을 돈은 우리 땅으로 이어진 가장 모자란 전선으로 간다. 병사: 달마다 조금씩 늘고, 후방 성은 장수 두세 명 몫(큰 성은 더)을 남기고 전선으로 보낸다(SUPPLY_KEEP).
//   성이 많을수록 성마다 들어오는 금과 느는 병사가 준다(SPREAD, 열여섯 곳까지). 해가 갈수록 둘 다 는다(AGE). 어느 세력이나 같다.
// 길: 적이 떠났다는 소식은 며칠 뒤(MIND.NEWS)에 군주에게 닿는다. 그날 이웃 성에서 도우러 보내거나, 도와도 가망이 없으면 성을 비워 장수를 살리거나, 성을 나와 길에서 막아선다(돌격형과 사냥형 대장은 잘 나오고 버티기형은 성에 머문다).
//   길을 막다 진 부대는 병사 열에 넷이 흩어지고, 적보다 먼저 성에 들어가 한 번 더 막는다. 남은 장수가 한 명뿐이거나 예비병이 장수 두 명을 채우지 못해 도저히 지킬 수 없으면 컴퓨터 군주는 성을 버리고 달아난다(큰 성, 군주가 있는 성, 마지막 성, 플레이어가 처음 얻는 성은 버리지 않는다).
//   같은 날 여러 부대가 닿으면 제 성으로 들어오는 부대가 먼저다. 그래서 적과 같은 날 닿은 응원군도 함께 싸운다.
// 조용한 때: 플레이어가 아홉 달쯤(QUIET) 싸우지도 공격받지도 않으면 이웃 군주 하나가 편지(warn)로 알리고 꼭 쳐들어온다. 우리 성이 하나뿐이면 처음 한두 해(190년 판에서는 세 해)는 오지 않는다(STIR_ONE).
// 성이 떨어질 때: 싸우지 않은 예비병만 이긴 쪽에 들어온다. 잡힌 장수를 따르던 병사는 흩어지고, 달아난 장수는 저를 따르던 병사를 데려간다. 등용한 장수는 병사 없이 온다. 막아 낸 성도 성벽이 깎인다. 작은 천하는 돈과 성벽의 값, 그리고 충성이 떨어지는 폭이 예전 그대로다(const.js의 ruleOf).
//   길에서 이긴 군대라도 장수가 모두 지쳤으면(체력 60%에 못 미치면) 컴퓨터 군주는 성을 치지 않고 돌아간다.
// 충성: 성을 잃으면 모두 떨어지고(쫓겨난 장수는 더 크게. 성이 많은 세력일수록 덜 흔들린다, SHOCK), 성에 비해 장수가 너무 많아도(자리는 성의 크기가 정한다, ROOM) 해마다 식는다. 30보다 낮으면 1월에 떠날 수 있다. 의형제와 절개가 가장 높은 장수(const.js의 VIRTUE 6)는 떠나지 않는다. 컴퓨터 군주의 장수는 성을 잃을 때 더 크게 흔들리고(LOYAL_FOE), 떠나면 소문으로 들린다. 살아 있는 군주의 친척은 다른 컴퓨터 군주를 섬기지 않는다(captives.js의 kin).
// 경험: 싸움(나선 판마다), 1월의 훈련, 그리고 해마다 저절로 조금. 적의 레벨이 우리보다 높으면 더, 낮으면 덜 배운다(XP_GAP). 늘 앞장서는 장수가 십 년쯤에 19레벨이 된다.
// 균형을 다시 볼 때: autoplay.js의 playGame(world, 'skilled'|'clever'|'cautious'|'normal'|'aggressive'|'passive', { years, onEvent, onYear })으로 끝까지 돌려 본다. 한 판의 길이는 손으로 잘 싸우는 두 사람(skilled, clever)으로 잰다. 전투 엔진이 바뀌면 quick.js의 Q, judge.js의 FIT, const.js의 T 차례로 맞춘다.
//
// people.js의 makeOff(s, id)와 menCap(officer)은 연습 전투에서도 쓴다: s = { player, officers:{ id:{ f, lv, items, marks, arts? } } }
import { FACTIONS, CASTLES, START_YEAR, TIES, WORLD, useWorld } from '../data/world.js';
import { VERSION, T, ruleOf, VIRTUE } from './const.js';
import { LV_MAX, menAt, autoArts } from '../data/growth.js';
import { sway, hash, clamp } from './rand.js';
import { CASTLE, GATES, armyPos, isFront, countOf, castlesOf, raids, against, goalOf, dayEnd } from './map.js';
import { levelOf, LORD, isLord, isSworn, friendsOf, ITEM, addLoyal, makeOff, menCap, nameOf, rosterOf, vigorOf, xpNeed, fit, byRank, learnArt, forgetArt, autoLearnArts, spendersOf, serves } from './people.js';
import { seats, places, marks, loyalAt } from './small.js';
import { canMarch, routeTo, retarget, armiesOf, march, move, recall, settle, turnBack, armyOf, sumMen } from './march.js';
import { setupOf, applyOf, leaveOf, sideOf, countFor, guardOf, setGuard, zonesOf } from './war.js';
import { viewOf, decide, feelingOf } from './captives.js';
import { JOBS, jobsOf, assignJob, suggestFor, beginJanuary, finishJan, monthly, incomeOf, growOf } from './january.js';
import { aiThink, aiGo, alarm, stir, zeal } from './ai.js';
import { quickBattle, quickPredict } from './quick.js';
import { startQuest, questOf, questDay, visit } from './quest.js';
import { openPlan } from './stand.js';
import { openLore, loreDay, loreView, takersOf, readBook, useScroll, lightBook } from './books.js';
import { advises, warningsOf, marchViewOf, suggestMarchOf, threatsOf, invasionsOf, answersOf, answersFor, hintOf, statusOf, rumorsOf, officerViewOf, castleViewOf } from './advice.js';
import { sizeFor, popOf, admit } from './folk.js';
import { policyOf, setPolicy, policyAll } from './policy.js';
import { startGates, tidyGates, freshGate } from './gates.js';
import { keepUp } from './hunt.js';
import { startPacts, lordsOf, lordOf, faithOf, offersOf, giftsOf, weighOf, envoysTo, sendEnvoyTo, envoyList, recallEnvoyOf, pleaOf, answerPleaOf, dueOf, pactDay } from './pact.js';
import { yearOf, monthOf, dateOf, eun, i, eul } from './text.js';
import * as L from './lines.js';

// 옛 저장을 새 판으로 고치는 자리. MIGRATE[1] = s => s2 처럼 판마다 하나씩 더한다.
export const MIGRATE = {
  1: s => ({ ...s, v: 2, map: 'small', ties: [], quest: null }),      // 성 열 곳, 장수 쉰다섯 명의 천하를 그대로 이어 간다
  2: s => shrink(s),
  3: s => people(s),
};
// 2판 → 3판: 레벨과 성은 그대로 두고 병사를 새 한도에 맞춰 줄인다. 우리 장수의 무장기 포인트는 모두 돌려주고, 다른 군주의 장수는 스스로 찍는다
function shrink(s) {
  useWorld(s.map); const old = lv => clamp(200 + 5 * (lv - 5), 200, 300), cap = big => (big ? T.CAP_BIG / 2600 : T.CAP / 2000), officers = {}, castles = {};
  for (const [id, o] of Object.entries(s.officers)) { const lv = clamp(Math.round(o.lv) || 1, 1, LV_MAX); officers[id] = { ...o, lv, xp: lv >= LV_MAX ? 0 : clamp(o.xp || 0, 0, xpNeed(lv) - 1), arts: o.f === s.player || o.f === 'free' || o.state === 'hidden' ? [0, 0, 0, 0] : autoArts(id, lv) }; }
  for (const [id, c] of Object.entries(s.castles)) castles[id] = { ...c, troops: Math.round(c.troops * cap(CASTLE[id].big)) };
  // 길 위의 병사는 장수마다 옛 한도에서 차지하던 몫만큼 새 한도를 채운다
  const armies = s.armies.map(a => {
    const all = a.officers.reduce((n, id) => n + old(s.officers[id].lv), 0) || 1, k = Math.min(1, a.troops / all), men = Object.fromEntries(a.officers.map(id => [id, Math.max(a.troops > 0 ? 1 : 0, Math.round(menAt(officers[id].lv) * k))]));
    return { ...a, path: [a.from, a.to], leg: 0, men, troops: sumMen(men), ...(a.men0 && { men0: sumMen(men) }) };
  });
  return { ...s, v: 3, officers, castles, armies };
}
// 3판 → 4판: 이웃과의 사이가 생긴다. 서로 치지 않기로 한 옛 사이(ties)는 오늘부터 두 해짜리 동맹이 된다. 성마다 사는 사람도 생긴다. 넓은 천하에서는 지나온 해만큼 늘어 있는 것으로 친다. 해마다 벌이를 키우던 몫(AGE)이 준 만큼을 사람이 채워서, 이어서 하는 사람의 수입이 끊기지 않는다
function people(s) {
  useWorld(s.map); const k = s.map === 'wide' ? (1 + T.POP_YEAR) ** Math.min(T.AGE_TO, Math.floor(s.day / 360)) : 1, { ties, ...rest } = s;
  return { ...rest, v: 4, ...startPacts(s.castles, s.day, ties || []), castles: Object.fromEntries(Object.entries(s.castles).map(([id, c]) => { const pop = Math.round(CASTLE[id].pop * k); return [id, { ...c, pop, top: sizeFor(pop) }]; })) };
}

// 소식이 넘칠 때 지울 자리. 먼 곳의 일, 작은 일, 나머지의 차례로 가장 오래된 것을 고르고 최근 100개는 건드리지 않는다. 성과 사람을 얻고 잃은 일은 끝 장면의 '지나온 길'(ui/ending.js의 road)이 되므로 남는다. 한 판에 200개를 넘지 않는다
const LASTING = new Set(['castle', 'fall', 'recruit', 'search', 'persuade', 'turned', 'execute', 'freed', 'favor']), DEAR = new Set(['castle', 'fall', 'recruit']);
function stale(l) { for (const f of [x => x.far, x => !LASTING.has(x.kind), x => !DEAR.has(x.kind)]) { const k = l.findIndex(f); if (k >= 0 && k < l.length - 100) return k; } return 0; }

export class World {
  constructor(state) { this.now = state; this.out = []; openLore(this.s); }      // 책은 판이 열릴 때 숨는다. 예전 저장은 읽을 때 같은 씨앗으로 숨긴다
  // 천하는 셋이다. 상태를 꺼낼 때마다 그 천하의 성과 길을 쓰게 한다(이미 그 천하면 아무 일도 하지 않는다)
  get s() { useWorld(this.now.map); return this.now; }

  static create({ lord = 'liu', seed = 1, difficulty = 1, seats: who, map = 'wide' } = {}) {
    useWorld(map); const lands = new Set(CASTLES.map(c => c.f)), wide = WORLD !== 'small', items = places();
    if (!lord || !lands.has(lord)) throw new Error('world: 없는 군주 ' + lord);
    const s = {
      v: VERSION, map: WORLD, seed: seed >>> 0, count: 0, day: 0, year: START_YEAR, month: 1, date: 1, phase: 'january', player: lord, difficulty,
      seats: [0, 1].map(k => ({ name: (who && who[k] && who[k].name) || ['첫 번째 자리', '두 번째 자리'][k], ...(who && who[k] && who[k].difficulty !== undefined ? { difficulty: who[k].difficulty } : {}) })), seat: 0,
      castles: {}, officers: {}, armies: [], news: [], fav: { 0: [], 1: [] }, wish: [], store: [], finds: {}, pending: null, captives: [], report: [],
      ai: {}, heat: [], fallen: {}, lastKill: -9999, quest: wide ? startQuest(lord) : null,
      tally: { battles: 0, wins: 0, losses: 0, draws: 0, attacks: 0, defends: 0, fields: 0, taken: 0, lost: 0, recruited: 0, refused: 0, released: 0, jailed: 0, executed: 0, found: 0, treasures: 0, favors: 0, met: 0, left: 0 },
    };
    // 주인 없는 성은 f가 null이고 troops가 그 성을 지키는 성 사람의 수다. 들어오는 것도 없고 먼저 치지도 않는다
    // 넓은 천하의 돈과 병사는 자료에 적힌 그대로다(플레이어가 고른 군주만 START_ME만큼 곱한다). 작은 천하는 세력마다 정한 만큼 곱한다
    const some = (n, k) => (wide ? n : Math.round(n * k / 10) * 10), men = c => (wide && c.f === lord ? Math.round(c.troops * (ruleOf(s, 'START_ME')[lord] ?? 1) / 10) * 10 : some(c.troops, T.START_MEN[c.f]));
    for (const c of CASTLES) if (c.gate) { s.castles[c.id] = freshGate(c.id); s.finds[c.id] = []; } else { s.castles[c.id] = { f: c.f, gold: some(c.gold, T.START_GOLD[c.f]), troops: men(c), farm: c.farm, wall: c.wall, pop: c.pop, top: sizeFor(c.pop), officers: [], jailed: [], since: 0, was: null }; s.finds[c.id] = items.filter(x => !x.at && x.find === c.id).map(x => x.id); }
    Object.assign(s, startPacts(s.castles, 0, wide ? TIES : []));
    for (const o of seats()) {
      const free = o.f === 'free', lordId = LORD[o.f];
      const loyal = free ? 0 : isLord(o.id) || isSworn(o.id, lordId) ? 100 : loyalAt(o.id) ?? Math.max(35, Math.min(98, Math.round(48 + VIRTUE[o.id] * 7 + (friendsOf(o.id).includes(lordId) ? 6 : 0) + sway(s.seed, 'loyal', o.id) * 5)));
      s.officers[o.id] = { f: o.f, at: o.at, lv: 1, xp: 0, arts: free || o.f === lord ? [0, 0, 0, 0] : autoArts(o.id, 1), loyal, items: items.filter(x => x.at === o.id).map(x => x.id), marks: [], state: free ? 'hidden' : 'ok', army: null, job: null, held: null, by: null, place: null, since: 0, soft: 0, no: 0, beat: {}, got: [], wins: 0, losses: 0, met: 0 };
      if (!free) s.castles[o.at].officers.push(o.id);
    }
    // 시작할 때부터 있는 마음: 플레이어 세력이 얽힌 것만
    const force = id => s.officers[id].f;
    for (const m of marks()) if (force(m.to) === lord || force(m.who) === lord) s.officers[m.who].marks.push({ kind: m.kind, to: m.to, why: m.why, year: m.year, day: -1, me: force(m.to) === lord && force(m.who) !== lord, heavy: false });
    for (const f of Object.keys(FACTIONS)) if (f !== lord && lands.has(f)) s.ai[f] = { next: Math.round((ruleOf(s, 'FIRST')[0] + hash(s.seed, 'first', f) % (ruleOf(s, 'FIRST')[1] - ruleOf(s, 'FIRST')[0])) / zeal(s, f) * T.MIND.EARLY[difficulty]), plan: null, aim: null, seen: [] };
    const w = new World(s); startGates(w); w.tell('year', { wide: '207년 1월, 일곱 군주가 천하를 나누어 가짐', y190: '190년 1월, 열아홉 군주가 천하를 나누어 가짐. 주인을 잃은 성도 곳곳에 있음' }[WORLD] || '208년 1월, 천하가 셋으로 나뉨', { big: true });
    return w;
  }
  static load(json) {
    let s = typeof json === 'string' ? JSON.parse(json) : JSON.parse(JSON.stringify(json));
    if (!s || !s.castles || !s.officers) throw new Error('world: 저장을 읽을 수 없어요');
    while ((s.v || 0) < VERSION) { const up = MIGRATE[s.v || 0]; if (!up) throw new Error(`world: ${s.v}판 저장을 고칠 방법이 없어요`); s = up(s); }
    openPlan(s); useWorld(s.map); for (const g of GATES) if (!s.castles[g]) { s.castles[g] = freshGate(g); s.finds[g] = []; }
    return new World(s);
  }
  save() { return JSON.parse(JSON.stringify(this.now)); }

  // ── 소식과 사건(안에서 쓴다) ──
  tell(kind, text, more = {}) {
    if (!text) return; const s = this.s;
    s.news.push({ day: s.day, year: s.year, month: s.month, date: s.date, kind, text, who: more.who || [], castle: more.castle || null, big: !!more.big && !more.far, ...(more.far ? { far: true } : {}), ...(more.gone ? { gone: more.gone } : {}) });
    if (s.news.length > 300) s.news.splice(stale(s.news), 1);
  }
  emit(ev) { this.out.push(ev); }

  // ── 시간 ──
  advance(days = 1) {
    const s = this.s; this.out = [];
    if (s.phase !== 'flow') return [this.waiting()];
    for (let left = Math.max(0, Math.floor(days)); ; left--) {
      settle(this); if (s.phase !== 'flow' || this.out.some(e => e.stop) || left <= 0) break;
      this.nextDay(); if (s.phase !== 'flow') break;
    }
    return this.out;
  }
  waiting() {
    const s = this.s;
    if (s.phase === 'battle') return s.pending;
    if (s.phase === 'january') return { t: 'january', stop: true, year: s.year, text: `${s.year}년 1월`, lines: [] };
    if (s.phase === 'captives') return { t: 'captives', stop: true, captives: [...s.captives], text: '사로잡은 장수를 어떻게 할지 정할 차례' };
    return { t: s.phase, stop: true, text: s.phase === 'won' ? '천하를 통일함' : '마지막 성을 잃음' };
  }
  nextDay() {
    const s = this.s; s.day++; s.year = yearOf(s.day); s.month = monthOf(s.day); s.date = dateOf(s.day);
    if (s.date === 1) { monthly(this); if (s.month === 1) { beginJanuary(this); return; } }
    // 어제의 싸움이 남긴 알림: 우리가 얻은 성으로 이미 오던 적(late), 길에서 이겼지만 모두 지친 우리 군대(ask)
    for (const a of [...s.armies]) {
      const to = goalOf(a), by = dayEnd(a);
      if (a.late) { delete a.late; if (against(s, a, s.player) && by > s.day && s.castles[to].f === s.player) { const text = L.warnComing(s, a); this.tell('warn', text, { castle: to, army: a.id, big: true }); this.emit({ t: 'warn', stage: 'march', stop: true, f: a.f, from: a.from, to, army: a.id, officers: a.officers, troops: a.troops, days: by - s.day, day1: by, text }); } }
      if (a.ask) { delete a.ask; if (raids(a) && by > s.day && s.castles[to].f !== s.player) { const p = advises(this) ? answersOf(this, { t: 'weary', army: a.id })[0].p : null, text = L.allWeary(a, p); this.tell('warn', text, { castle: to, army: a.id, who: a.officers, big: true }); this.emit({ t: 'weary', army: a.id, to, officers: a.officers, p, text }); } }
    }
    // 막으러 나간 부대는 막을 적이 사라지면 돌아온다. 쫓던 부대는 따라잡을 수 없게 되면 돌아온다
    for (const a of [...s.armies]) if (a.prey) keepUp(this, a); else if (a.meet && !s.armies.some(b => against(s, b, a.f) && b.road === a.road && b.from === a.to)) turnBack(this, a);
    Object.keys(s.ai).forEach((f, k) => { ((s.day + k * (s.map === 'small' ? 5 : 3)) % T.THINK === 0 ? aiThink : aiGo)(this, f); });   // 여러 군주가 같은 날 생각하면 그날 계산이 길어진다
    for (const a of [...s.armies]) if (raids(a) && a.f !== s.castles[goalOf(a)].f) alarm(this, a);      // 적이 떠났다는 소식이 닿은 날에는 곧바로 막을 길을 찾는다
    if (s.day % T.THINK === 0) stir(this);
    questDay(this); loreDay(this); pactDay(this); tidyGates(this);
    for (const id of Object.keys(s.castles)) if (s.castles[id].guests) admit(this, id);
  }

  // ── 1월 ──
  jobs(castle) { return jobsOf(this, castle); }
  assign(officer, job, castle, target) { return assignJob(this, officer, job, castle, target); }
  suggest(castle) { return (castle ? [castle] : castlesOf(this.s, this.s.player)).flatMap(c => suggestFor(this, c)); }
  applySuggest(castle) { const l = this.suggest(castle); if (this.s.phase === 'january') for (const x of l) this.s.officers[x.officer].job = { job: x.job, target: x.target }; return l; }
  finishJanuary() { this.out = []; return finishJan(this); }
  // 우리 성을 모두. 플레이어가 직접 정할 성이 앞에 온다
  january() { const { s } = this; return castlesOf(s, s.player).sort((a, b) => !!policyOf(s, a) - !!policyOf(s, b)).map(c => jobsOf(this, c)); }
  // 자치 지침(policy.js)
  policyOf(castle) { return policyOf(this.s, castle); }
  setPolicy(castle, key = null) { return setPolicy(this, castle, key); }
  policyAll(key = null) { return policyAll(this, key); }

  // ── 레벨과 무장기 포인트 ──
  learn(id, slot) { return learnArt(this.s, id, slot); }
  unlearn(id, slot) { return forgetArt(this.s, id, slot); }
  autoLearn(id) { return autoLearnArts(this.s, id); }
  spenders() { return spendersOf(this.s); }

  // ── 비법서, 병부, 진법서(books.js) ──
  books() { return loreView(this.s); }
  takers(it) { return takersOf(this.s, it); }
  readBook(book, id) { return readBook(this, book, id); }
  useScroll(it, id) { return useScroll(this, it, id); }
  light(id, on = true) { return lightBook(this.s, id, on); }

  // ── 군사 ──
  canMarch(from, to) { return canMarch(this, from, to); }
  routeTo(o) { return routeTo(this, o); }
  retarget(army, to, o) { return retarget(this, army && army.id ? army.id : army, to, o); }
  armies() { return armiesOf(this.s); }
  guard(castle) { return guardOf(this.s, castle); }
  setGuard(castle, men) { return setGuard(this.s, castle, men); }
  invasions() { return invasionsOf(this); }
  march(o) { return march(this, o); }
  move(officers, from, to, more) { return move(this, officers, from, to, more); }
  recall(army) { return recall(this, army && army.id ? army.id : army); }
  army(id) { return armyOf(this.s, id); }
  armyPos(a) { return armyPos(a, this.s.day); }
  marchView(o) { return marchViewOf(this, o); }
  suggestMarch(from, to) { return this.advice() ? suggestMarchOf(this, from, to) : null; }
  threats() { return threatsOf(this); }
  answers(threat) { return answersFor(this, threat); }
  answer(a) {
    if (a.kind === 'help') return move(this, a.officers, a.from, a.to, { men: a.men, troops: a.troops });
    if (a.kind === 'meet') return march(this, { from: a.from, to: a.to, officers: a.officers, men: a.men, troops: a.troops, meet: true });
    if (a.kind === 'recall') return this.recall(a.army);
    return { ok: true, why: '' };
  }

  // ── 이웃과의 사이 ──
  lords() { return lordsOf(this); }
  lord(f) { return lordOf(this, f); }
  faith() { return faithOf(this.s); }
  offers(f) { return offersOf(this, f); }
  gifts(f) { return giftsOf(this, f); }
  weigh(f, o) { return weighOf(this, f, o); }
  tributeOf(share) { return dueOf(this.s, this.s.player, share); }
  envoysOf(f) { return envoysTo(this, f); }
  sendEnvoy(o) { return sendEnvoyTo(this, o); }
  envoys() { return envoyList(this.s); }
  recallEnvoy(id) { return recallEnvoyOf(this, id && id.id ? id.id : id); }
  plea() { return pleaOf(this); }
  answerPlea(yes) { return answerPleaOf(this, !!yes); }

  // ── 삼고초려 ──
  quest() { return questOf(this); }
  visit() { return visit(this); }

  // ── 전투 ──
  // 고른 장수와 병사는 기다리는 전투에 적어 둔다. 전투가 끝나 병사를 셈할 때(applyOf) 같은 값을 쓴다
  battleSetup(ev, pick) {
    const p = this.known(ev), set = this.setup(p, pick), S = set.sides[0]; p.pick = { officers: S.officers.map(o => o.id), men: Object.fromEntries(S.officers.map((o, k) => [o.id, S.own[k]])), plan: S.plan, ...(pick?.post && { post: { ...pick.post } }) };
    return set;
  }
  setup(p, pick = {}) {
    if (this.advice()) return setupOf(this, p, pick);
    const set = setupOf(this, p, { ...pick, officers: (pick && pick.officers) || this.plain(p) }); set.sides[0].advice = null; return set;
  }
  // 권하지 않는 난이도에서 먼저 세워 두는 장수들.
  // 장수는, 군대면 출진할 때 고른 차례 그대로, 성을 지킬 때는 이름난 차례(지킬 사람을 정해 두었으면 그 가운데에서). 지친 사람은 뒤로 간다
  plain(p) { const s = this.s, x = sideOf(s, p, 0), g = x.guard ? x.ids.filter(id => x.guard[id] > 0) : [], l = x.army ? x.ids : byRank(s, g.length ? g : x.ids); return [...l.filter(id => fit(s, id)), ...l.filter(id => !fit(s, id))].slice(0, countFor(s, p)); }
  // 그 싸움이 벌어지는 다섯 구역 [{ terrain, up }](관문에는 거리와 관청 대신 문 너머의 길이 있다). 빼면 지금 기다리는 전투
  zones(ev = this.s.pending) { return ev ? zonesOf(this.s, ev) : null; }
  battleWarnings(ev) { return warningsOf(this, this.known(ev)); }
  applyBattle(ev, result) { this.out = []; return applyOf(this, this.known(ev), result); }
  leaveBattle(ev) { this.out = []; return leaveOf(this, this.known(ev)); }
  quickBattle(ev, pick, opt) { return quickBattle(this.battleSetup(ev, pick), opt); }
  quickPredict(ev, pick, runs, opt) { return quickPredict(this.setup(this.known(ev), pick), runs, opt); }
  known(ev) { const p = this.s.pending; if (!p) throw new Error('world: 기다리는 전투가 없어요'); if (ev && ev.id !== p.id) throw new Error('world: 이미 지나간 전투예요'); return p; }

  // ── 포로와 장수 ──
  captiveView(id) { return viewOf(this, id); }
  decideCaptive(id, choice) { this.out = []; return decide(this, id, choice); }
  feeling(id) { return feelingOf(this.s, id); }
  gift(itemId, id) {
    const s = this.s, o = s.officers[id], it = ITEM[itemId], no = why => ({ ok: false, why, line: '' });
    if (!it || !s.store.includes(itemId)) return no('우리에게 없는 보물');
    const jail = o.state === 'captive' && o.held === s.player && !s.captives.includes(id);
    if (!jail && (o.f !== s.player || !serves(o))) return no('지금은 이 장수에게 줄 수 없음');
    const same = o.items.find(k => ITEM[k].kind === it.kind); if (same && jail) return no(`${eun(nameOf(id))} 이미 ${eul(ITEM[same].name)} 지니고 있음`);
    s.store = s.store.filter(x => x !== itemId); if (same) { o.items = o.items.filter(x => x !== same); s.store.push(same); } o.items.push(itemId);
    const first = !o.got.includes(itemId); if (first) o.got.push(itemId);          // 같은 보물로 두 번 기뻐하지는 않는다
    if (jail) { if (first) o.soft = Math.min(40, o.soft + T.SOFT_ITEM); } else if (first) addLoyal(s, id, T.LOYAL_ITEM);
    const line = jail ? `${i(nameOf(id))} ${eul(it.name)} 물끄러미 바라봄. 마음이 조금 풀린 듯함` : first ? `${i(nameOf(id))} ${eul(it.name)} 받고 크게 기뻐함` : `${i(nameOf(id))} ${eul(it.name)} 다시 받음`;
    this.tell('gift', line, { who: [id] }); return { ok: true, why: '', line, back: same || null };
  }
  takeBack(itemId, id) {
    const s = this.s, o = s.officers[id]; if (o.f !== s.player || !serves(o) || !o.items.includes(itemId)) return { ok: false, why: '거둬들일 수 없음', line: '' };
    o.items = o.items.filter(x => x !== itemId); s.store.push(itemId); addLoyal(s, id, T.LOYAL_TAKE);
    const line = `${nameOf(id)}에게서 ${eul(ITEM[itemId].name)} 거둬들임${isLord(id) ? '' : '. 서운해하는 눈치임'}`; this.tell('gift', line, { who: [id] }); return { ok: true, why: '', line };
  }
  vigorOf(id) { return vigorOf(this.s, id); }
  officer(id) { return officerViewOf(this, id); }
  castle(id) { return castleViewOf(this, id); }
  popOf(id) { return popOf(this, id); }
  toggleFav(seat, id) { const s = this.s, l = s.fav[seat], on = !l.includes(id); s.fav[seat] = on ? [...l, id] : l.filter(x => x !== id); return on; }
  toggleWish(id) { const s = this.s, on = !s.wish.includes(id); s.wish = on ? [...s.wish, id] : s.wish.filter(x => x !== id); return on; }

  // ── 도움말과 자리 ──
  status(seat = this.s.seat) { return statusOf(this, seat); }
  advice() { return advises(this); }
  hints() { return this.advice() ? hintOf(this) : { text: '', act: null }; }
  rumors(castle = null) { return rumorsOf(this, castle); }
  takeSeat(seat) { this.s.seat = seat ? 1 : 0; return this.status(this.s.seat); }
  get difficulty() { return levelOf(this.s); }
  setDifficulty(d, seat = this.s.seat) { this.s.seats[seat].difficulty = d; }
  season() { const m = this.s.month; return m <= 2 || m === 12 ? 'winter' : m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'autumn'; }
  isFront(id) { return isFront(this.s, id); }
  incomeOf(id) { return incomeOf(this.s, id); }
  growOf(id) { return growOf(this.s, id); }
  countOf(f = this.s.player) { return countOf(this.s, f); }
}
export { JOBS, T, makeOff, menCap, LORD, rosterOf, quickBattle, quickPredict };
