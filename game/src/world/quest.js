// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 삼고초려: 융중에 숨어 사는 제갈량을 맞이하는 이야기. 207년과 190년의 넓은 천하에 있다(작은 천하인 예전 저장에서는 s.quest가 null이다).
// 190년에는 제갈량이 아직 아이라, 그가 세상에 나오는 해(data/officers190.js의 자리 표)가 될 때까지 이야기가 잠들어 있다. 그 뒤의 조건과 차례는 207년과 같다.
//
// s.quest = { id:'samgo', step, visits 다녀온 횟수, next 이날부터 다시 찾아갈 수 있음, wife 황월영이 올 날|null }
//   플레이어가 유비:        'letter' 소문만 도는 동안(조건은 아래 ready) → 'open' 서서의 편지가 와서 찾아갈 수 있음 → 'joined' 제갈량이 함께함 → 'done' 황월영도 옴
//   플레이어가 다른 군주:   'wait' 208년 봄(190년 판은 제갈량이 세상에 나온 이듬해 봄. 유비가 형주에 올 때까지 몇 해 더 기다린다)을 기다림 → 'joined' 유비에게 감 → 'done', 유비가 형주에 없으면 'loose' 융중에 남음(양양의 주인이 수색으로 드물게 만남) → 'joined' → 'done'
//   'alone' 황월영이 따라갈 남편이 없어서 여느 숨은 인재처럼 지냄
//
// 장면(scene)과 편지(사건 t:'letter')는 화면이 차례대로 보여 줄 대본이다: { key, title, lines:[{ who 장수 id|null, name 말하는 사람(빈 글이면 이야기꾼의 글), text }], joined:[새로 온 장수] }
import { PLACES } from '../data/world.js';
import { T } from './const.js';
import { CASTLE, daysTo, countOf } from './map.js';
import { LORD, nameOf, serves } from './people.js';
import { joinForce } from './captives.js';
import { bondOf, lords, powers } from './pact.js';
import { eul, eun, ro, when } from './text.js';
import { dayFor } from './start190.js';

const DRAGON = 'zhugeliang', WIFE = 'huangyueying', PLACE = PLACES.find(p => p.who === DRAGON);
// 형주의 성. 컴퓨터 유비가 이 가운데 하나라도 지키고 있으면 제갈량을 만난다
const JING = ['sinya', 'yangyang', 'gangneung', 'gangha', 'jangsa', 'muryeong', 'gyeyang'];
export const startQuest = lord => ({ id: 'samgo', step: lord === 'liu' ? 'letter' : 'wait', visits: 0, next: 0, wife: null });
// 서서의 편지가 오는 때: 성이 다섯 곳, 서서가 우리 장수, 양양이 우리 성. 서서가 세상을 떠났으면 세 해 뒤에 그가 남긴 편지가 온다
const FRIEND = 'xushu', near = o => o.f === 'liu' && serves(o);
export const ready = s => { const x = s.officers[FRIEND]; return countOf(s, 'liu') >= T.DRAGON_CASTLES && s.castles[T.DRAGON_AT].f === 'liu' && (near(x) || (x.state === 'dead' && s.day - (x.diedAt ?? 0) >= T.DRAGON_WAIT)); };
// 이야기가 시작되는 날
const opens = s => (s.map === 'y190' ? dayFor(DRAGON) : 0);
// 207년 판에서 시작한 뒤 이만큼(날) 지나야 만날 수 있는 사람. 방통과 좌자는 209년부터, 화타와 죽은 줄 알았던 장수들은 208년부터 찾을 수 있다. 첫 1월에 이름난 사람이 거저 들어오지 않게 한다
const LATER = { pangtong: 720, lvbu: 360, dianwei: 360, gaoshun: 360, chengong: 360, diaochan: 360, zuoci: 720, huatuo: 360 };
// 이야기가 끝나기 전이거나 아직 때가 이르면 수색으로도 소문으로도 만날 수 없는 사람인지. from은 수색을 나선 성: 융중에 남은 제갈량은 양양에서 나서야 찾을 수 있다
// 190년 판에서는 누구든 제 해가 되기 전에는 만날 수 없다
export function sealed(s, id, from = PLACE.near) {
  if (s.officers[id].state !== 'hidden') return false; if (s.day < (s.map === 'y190' ? dayFor(id) : s.quest ? LATER[id] || 0 : 0)) return true;
  return !!s.quest && (id === DRAGON ? s.quest.step !== 'loose' || from !== PLACE.near : id === WIFE && s.quest.step !== 'alone');
}
// 그마저도 좀처럼 만나지 못한다. 만날 가망에 곱하는 값
export const elusive = (s, id) => (s.quest && id === DRAGON && s.officers[id].state === 'hidden' ? T.FIND_DRAGON : 1);

// ── 찾아가기 ──
export function questOf(w) {
  const s = w.s, q = s.quest; if (!q || q.step !== 'open' || s.player !== 'liu') return null;
  const lord = s.officers.liubei, at = lord.state === 'ok' ? lord.at : null, far = at ? Math.min(...PLACE.from.map(c => daysTo(c, at))) : 0, days = T.VISIT_DAYS + far, left = 360 - s.day % 360;
  const why = s.phase === 'january' ? '1월 일을 마친 뒤에 출발 가능' : s.phase !== 'flow' ? '지금은 떠날 수 없음' : !at ? '유비가 군대를 이끌고 나가 있음. 성에 돌아온 뒤에 출발 가능'
    : s.day < q.next ? `${q.visits > 1 ? '남긴 편지가 전해지는 중' : '와룡 선생이 아직 돌아오지 않음'}. ${when(q.next, s.day)}부터 다시 찾아갈 수 있음` : days >= left ? '곧 새해라 떠날 수 없음. 1월 일을 마친 뒤에 출발 가능' : '';
  return { id: q.id, visits: q.visits, place: PLACE.id, name: PLACE.name, from: at, can: !why, why, days, nextDay: q.next, text: ['융중에 와룡 선생이 사는 초가집이 있음. 유비가 몸소 찾아가야 만날 수 있음', '지난번에는 와룡 선생을 만나지 못함. 융중에 다시 찾아갈 수 있음', '와룡 선생에게 편지를 남기고 옴. 융중에 한 번 더 찾아갈 수 있음'][q.visits] };
}
// 유비가 융중에 다녀온다. 날이 실제로 흐른다. 적이 움직이면 그날에서 멈추는데, 이미 융중에 닿은 뒤(절반 넘게)면 만나고 온 것으로 치고, 아니면 헛걸음이라 곧바로 다시 갈 수 있다.
// → { ok, why, days 흐른 날, scene 장면|null, events 그동안 생긴 일(advance가 돌려주는 것과 같다. 장면을 먼저 보여 준 뒤에 평소처럼 다루면 된다) }
// 융중에 가다가 말 머리를 돌린 까닭: 길을 멈추게 한 마지막 일
function turned(events) {
  const e = [...events].reverse().find(x => x.stop && x.t !== 'fall') || {}, at = e.castle && CASTLE[e.castle].name;
  if (e.t === 'take') return `우리 군대가 ${eul(at)} 얻었다는 소식에`;
  if (e.t === 'lose') return `${eul(at)} 빼앗겼다는 소식에`;
  if (e.t === 'battle') return e.kind === 'siege' ? `${e.attacker ? '적이' : '우리 군대가'} ${at}에 닿았다는 소식에` : '우리 군대가 길에서 적과 마주쳤다는 소식에';
  return '적이 움직인다는 소식에';
}
export function visit(w) {
  const s = w.s, q = questOf(w); if (!q || !q.can) return { ok: false, why: q ? q.why : '지금은 찾아갈 곳이 없음', days: 0, scene: null, events: [] };
  const day0 = s.day, events = [];
  while (s.day - day0 < q.days) { const l = w.advance(1); events.push(...l); if (s.phase !== 'flow' || l.some(e => e.stop && e.t !== 'fall')) break; }
  const days = s.day - day0; if (days < q.days / 2) return { ok: false, why: `${turned(events)} 말 머리를 돌림. 급한 일을 마친 뒤 다시 출발 가능`, days, scene: null, events };
  s.quest.visits++; s.quest.next = s.day + T.VISIT_GAP; const n = s.quest.visits;
  if (n < 3) {
    const scene = n === 1 ? first(s) : second(s);
    w.tell('search', n === 1 ? '유비가 융중을 찾아갔지만 와룡 선생이 집에 없었음' : '유비가 융중을 다시 찾아갔다가 편지만 남기고 돌아옴', { who: ['liubei'], castle: q.from, big: true }); return { ok: true, why: '', days, scene, events };
  }
  const scene = third(s), at = home(s, 'liubei'); s.quest.step = 'joined'; s.quest.wife = s.day + T.WIFE_DAYS;
  joinForce(w, DRAGON, 'liu', at, 100, true); s.tally.found++;
  w.tell('recruit', '누운 용이 일어남. 세 번 찾아간 끝에 제갈량이 우리 장수가 됨', { who: [DRAGON, 'liubei'], castle: at, big: true });
  return { ok: true, why: '', days, scene, events };
}
// 그 장수가 있는 성. 길 위에 있으면 그의 군주가 있는 성, 그것도 아니면 그 세력의 아무 성
function home(s, id) {
  const f = s.officers[id].f, at = x => { const o = s.officers[x]; return o.f === f && o.state === 'ok' && s.castles[o.at].f === f ? o.at : null; };
  return at(id) || (f === 'liu' && at('liubei')) || Object.keys(s.castles).find(c => s.castles[c].f === f);
}

// ── 날마다 ── 편지가 오고, 사람이 찾아온다
export function questDay(w) {
  const s = w.s, q = s.quest; if (!q || s.day < opens(s) || ['done', 'open', 'alone'].includes(q.step)) return;
  if (q.step === 'letter') {
    const x = s.officers[FRIEND], told = q.told || 0;
    if (ready(s)) { q.step = 'open'; const ev = letter(s); w.tell('search', ev.text, { who: ev.from ? [FRIEND] : [], castle: ev.castle, big: true }); w.emit(ev); return; }
    // 그전에는 소문뿐이다. 무엇을 갖추면 만날 수 있는지는 소문과 서서의 말로만 알 수 있다
    if (!told) { q.told = 1; heard(w, `와룡이라 불리는 선비가 양양 서쪽 융중에 숨어 산다는 소문. ${x.f === 'free' ? '떠돌이 선비 ' : ''}서서와 벗이고, 이름 없는 군주는 만나 주지 않는다고 함`, [], PLACE.near); }
    else if (told < 2 && near(x)) { q.told = 2; const text = `서서: “융중의 와룡이 제 벗입니다. 양양을 얻으시고 거느린 성이 다섯은 되어야 제 편지가 통할 것입니다.”`, at = home(s, FRIEND); w.tell('search', text, { who: [FRIEND], castle: at, big: true }); w.emit({ t: 'rumor', id: FRIEND, castle: at, text }); }
    else if (told < 3 && x.state === 'dead') { q.told = 3; heard(w, '서서가 벗 와룡에게 편지를 남기고 떠났다는 소문. 편지가 전해지려면 몇 해는 걸린다고 함', [], PLACE.near); }
    return;
  }
  if (q.step === 'wait') {
    const spring = opens(s) + T.WAIT_SPRING, own = JING.filter(c => s.castles[c].f === 'liu'); if (s.day < spring) return;
    if (!own.length) { if (!opens(s) || !countOf(s, 'liu') || s.day >= spring + T.WAIT_LAST) q.step = 'loose'; return; }
    const at = home(s, 'liubei'), to = own.includes(at) ? at : own[0]; q.visits = 3; joinForce(w, DRAGON, 'liu', to, 100, true); follow(s, q);
    heard(w, '유비가 융중의 초가집을 세 번이나 찾아갔다는 소문. 누운 용이라 불리던 제갈량이 마침내 유비를 따라나섬', [DRAGON], to); return;
  }
  const d = s.officers[DRAGON]; if (q.step === 'loose') { if (d.state !== 'hidden' && d.f !== 'free') follow(s, q); return; }
  if (s.day < q.wife || s.officers[WIFE].state !== 'hidden') return;
  if (d.f === 'free' || d.state === 'dead' || !countOf(s, d.f)) { q.step = 'alone'; return; }
  const at = home(s, DRAGON), ours = d.f === s.player; joinForce(w, WIFE, d.f, at, 90, true); q.step = 'done';
  if (ours) { s.tally.found++; w.tell('recruit', '황월영이 제갈량을 뒤따라와 우리 장수가 됨', { who: [WIFE], castle: at, big: true }); w.emit(wife(s, at)); }
  else heard(w, `제갈량의 아내 황월영이 남편을 뒤따라 ${ro(CASTLE[at].name)} 갔다는 소문`, [WIFE], at);
}
const follow = (s, q) => { q.step = 'joined'; q.wife = s.day + T.WIFE_DAYS; };
function heard(w, text, who, castle) { w.tell('rumor', text, { who, castle, big: true }); w.emit({ t: 'rumor', id: who[0] || null, castle, text }); }

// ── 대본 ── 관우와 장비가 같은 성에 없으면(다른 성, 군대, 옥) 그 자리의 말이 바뀐다
const say = (who, text, name = who ? nameOf(who) : '') => ({ who, name, text }), tell = text => say(null, text);
const beside = (s, id) => { const o = s.officers[id]; return o.f === 'liu' && o.state === 'ok' && o.at === s.officers.liubei.at; };
function letter(s) {
  const X = s.officers[FRIEND].state !== 'dead', note = [
    say(FRIEND, '양양 서쪽 융중 골짜기에 와룡 선생이 삽니다. 와룡은 누운 용이라는 뜻입니다.'),
    say(FRIEND, '제 재주가 반딧불이라면, 그분은 달입니다.'),
    say(FRIEND, '부른다고 올 사람이 아닙니다. 주공께서 몸소 찾아가셔야 합니다.'),
  ];
  return {
    t: 'letter', stop: true, id: 'samgo', key: 'samgo0', from: X ? FRIEND : null, castle: home(s, 'liubei'), title: X ? '서서의 편지' : '서서가 남긴 편지', joined: [], text: X ? '서서가 융중에 사는 와룡 선생을 편지로 알림. 유비가 몸소 찾아가야 만날 수 있음' : '서서가 남긴 편지가 전해짐. 유비가 몸소 융중에 찾아가면 와룡 선생을 만날 수 있음',
    lines: X ? [
      tell('양양에 깃발이 오른 뒤 어느 밤, 서서가 편지 한 통을 두고 갔다.'),
      say(FRIEND, '말로 하면 장 장군이 웃을 테니 글로 적습니다.'), ...note,
      say('liubei', '그런 분이 이리 가까이 계셨다니. 날을 잡을 것도 없소. 곧 가 보겠소.'),
    ] : [
      tell('수경 선생이라 불리는 노인이 낡은 편지 한 통을 들고 찾아왔다.'),
      say(null, '서서가 떠나기 전에 맡긴 글이오. 때가 되면 전해 달라 하였소.', '수경 선생'), ...note,
      say('liubei', '원직, 떠나고도 나를 돕는구려. 그대의 달을 내 꼭 찾아가겠소.'),
    ],
  };
}
function first(s) {
  const Z = beside(s, 'zhangfei'), G = beside(s, 'guanyu');
  return {
    key: 'samgo1', title: '첫 번째 방문', joined: [],
    lines: [
      tell('융중의 언덕은 누운 용의 등을 닮았다. 소나무 사이로 작은 초가집이 보였다.'),
      say('liubei', s.map === 'y190' ? '한나라 황실의 후손이자 탁군 사람 유비, 자는 현덕이 와룡 선생을 뵈러 왔다고 전해 다오.' : '한나라 좌장군이자 황숙인 유비가 와룡 선생을 뵈러 왔다고 전해 다오.'),
      say(null, '이름이 너무 길어서 다 못 외우겠어요.', '동자'),
      say('liubei', '허허, 그럼 유비가 왔다고만 하렴.'),
      say(null, '선생님은 오늘 아침에 나가셨어요. 언제 오실지는 저도 몰라요.', '동자'),
      Z ? say('zhangfei', '없다는데 뭘 더 기다리우! 형님, 돌아가서 술이나 합시다!') : tell('장비가 곁에 있었다면 벌써 큰소리를 쳤을 것이다.'),
      G ? say('guanyu', '오늘은 돌아가시는 편이 좋겠습니다. 사람을 보내 알아본 뒤에 다시 오면 됩니다.') : tell('관우라면 먼저 사람을 보내 알아보자고 했을 것이다.'),
      say('liubei', '선생께서 돌아오시면, 유비가 다녀갔다고 꼭 전해 다오.'),
      tell(`${Z && G ? '세 사람은' : '유비는'} 몇 번이나 뒤를 돌아보며 산길을 내려왔다.`),
    ],
  };
}
// 두 번째 방문의 날씨: 이야기 속에서는 눈보라가 치지만, 겨울이 아니면 그 철의 궂은 날씨로 바꾼다
const sky = m => (m === 12 || m <= 2 ? ['눈보라가 얼굴을 때리는 날', '수염에 고드름이 열렸소', '언 붓을 입김으로 녹여 가며'] : m === 3 ? ['때늦은 봄눈이 휘몰아치는 날', '수염에 고드름이 열렸소', '언 붓을 입김으로 녹여 가며']
  : m <= 5 ? ['봄비가 세차게 퍼붓는 날', '갑옷 속까지 다 젖었소', '젖은 소매를 걷고'] : m <= 8 ? ['장대비가 앞을 가리는 날', '갑옷 속까지 다 젖었소', '젖은 소매를 걷고'] : ['찬 바람에 낙엽이 휘날리는 날', '귀가 떨어져 나가겠소', '곱은 손을 비벼 가며']);
function second(s) {
  const Z = beside(s, 'zhangfei'), G = beside(s, 'guanyu'), [day, cold, brush] = sky(s.month);
  return {
    key: 'samgo2', title: '두 번째 방문', joined: [],
    lines: [
      tell(`${day}, 유비는 다시 융중으로 말을 몰았다.`),
      Z ? say('zhangfei', '이런 날에는 전쟁도 쉬는데, 사람 하나 보자고 나선단 말이우?') : tell('말도 고개를 숙이고 걸었다. 투덜거려 줄 장비가 없으니 길이 더 멀었다.'),
      say('liubei', Z ? '궂은 날에 찾아가야 내 마음이 선생께 보일 것이 아니냐.' : '궂은 날에 찾아가야 내 마음도 선생께 보일 것이다.'),
      tell('초가집에서는 젊은 선비가 책을 읽고 있었다.'),
      say('liubei', '와룡 선생! 드디어 뵙습니다.'),
      say(null, '저는 아우 제갈균입니다. 형님은 어제 벗을 따라 길을 나섰습니다.', '제갈균'),
      Z ? say('zhangfei', `또 없어? 그럼 어서 돌아갑시다! ${cold}!`) : tell('유비는 한참 동안 빈 찻잔만 내려다보았다.'),
      say('liubei', '붓과 종이를 빌려주시오. 글이라도 남기고 가겠소.'),
      tell(`유비는 ${brush} 천하를 걱정하는 마음을 적었다.`),
      G ? say('guanyu', '글씨가 떨린 것이 날씨 탓만은 아닌 듯합니다.') : tell('제갈균은 그 편지를 두 손으로 받았다.'),
    ],
  };
}
// 190년 판에서는 천하의 형편이 판마다 다르다: 다투지 말 상대는 가장 센 군주, 벗으로 둘 상대는 나머지 가운데 우리와 가장 가까운 군주다
function world190(s) {
  const p = powers(s), l = lords(s).filter(f => f !== 'liu').sort((a, b) => (p[b] || 0) - (p[a] || 0)), top = l[0], pal = l.slice(1).sort((a, b) => bondOf(s, 'liu', b) - bondOf(s, 'liu', a))[0], name = f => nameOf(LORD[f]);
  return top && pal && p[top] > (p.liu || 0) * .8 ? `${eun(name(top))} 군사가 많으니 아직 다투지 마십시오. ${eun(name(pal))} 벗으로 두십시오.` : '';
}
function third(s) {
  const Z = beside(s, 'zhangfei'), G = beside(s, 'guanyu'), jing = JING.filter(c => s.castles[c].f === 'liu' && c !== 'sinya').length;
  const both = s.map === 'y190' ? world190(s) : countOf(s, 'cao') && countOf(s, 'sun') ? '조조는 군사가 많으니 아직 다투지 마십시오. 손권은 강이 지켜 주니 벗으로 두십시오.' : '';
  return {
    key: 'samgo3', title: '세 번째 방문', joined: [DRAGON],
    lines: [
      tell('오늘은 와룡 선생이 집에 있었다. 그런데 낮잠을 자고 있었다.'),
      say('liubei', '깨우지 마라. 계단 아래에서 기다리겠다.'),
      Z ? say('zhangfei', '형님을 세워 놓고 낮잠이라니! 내가 뒤뜰에서 소리 한번 지르고 오겠소!') : tell('해가 기울고, 그림자가 계단을 한 칸씩 내려왔다.'),
      Z && G ? say('guanyu', '익덕아, 목소리를 낮춰라. 벌써 지붕이 흔들린다.') : Z ? say('liubei', '익덕아, 너는 문밖에서 말을 지켜라.') : G ? say('guanyu', '저도 곁에 서 있겠습니다.') : tell('유비는 꼼짝도 하지 않았다.'),
      say(DRAGON, '먼 길 오신 분을 세워 두었습니다. 제갈량이라 합니다. 꿈이 길었습니다.', '와룡 선생'),
      say('liubei', '백성은 굶주리는데 내게는 길이 보이지 않소. 부디 가르쳐 주시오.'),
      say(DRAGON, both || '천하는 아직 흩어져 있습니다. 서두르지 말고 뿌리부터 내리십시오.'),
      say(DRAGON, s.castles.seongdo.f === 'liu' ? '형주와 익주의 문을 이미 여셨습니다. 이제 백성을 배불리고 중원을 바라보십시오.' : jing > 1 ? '형주의 문은 이미 여셨습니다. 이제 익주를 얻으면 천하가 솥발처럼 셋으로 섭니다.' : '먼저 형주를, 그다음 익주를 얻으십시오. 그러면 천하가 솥발처럼 셋으로 섭니다.'),
      say('liubei', '구름이 걷히고 하늘을 본 듯하오. 산을 내려와 나를 도와주시오.'),
      say(DRAGON, '세 번이나 찾아 주셨으니, 이제는 제가 따라갈 차례입니다.'),
      tell('제갈량이 흰 깃털 부채를 들고 사립문을 나섰다. 누운 용이 일어났다.'),
    ],
  };
}
function wife(s, at) {
  const D = s.officers[DRAGON].state === 'ok' && s.officers[DRAGON].at === at, L = s.officers.liubei.state === 'ok' && s.officers.liubei.at === at;
  return {
    t: 'letter', stop: true, id: 'samgo', key: 'samgo4', art: !!D, from: WIFE, castle: at, title: '나무 소를 탄 손님', joined: [WIFE], text: `황월영이 ${ro(CASTLE[at].name)} 찾아와 우리 장수가 됨`,
    lines: [
      tell('나무로 만든 소가 톱니바퀴를 딸깍이며 걸어와 성문 앞에 섰다. 누가 등에 앉아 손을 흔들었다.'),
      say(WIFE, '집에 두고 가신 것이 있어서 가져왔어요.'),
      tell('황월영이 톱밥을 털며 나무 소에서 훌쩍 내렸다.'),
      say(WIFE, '두고 가신 거요? 저요.'),
      D ? say(DRAGON, '가장 큰 것을 두고 올 뻔했습니다. 역시 당신의 계산은 못 이기겠습니다.') : L ? say('liubei', '잘 오셨소. 선생이 돌아오면 깜짝 놀라겠구려.') : tell('성문을 지키던 병사들이 눈을 비볐다.'),
      say(WIFE, '나무 인형들은 집에 재워 두고 왔어요. 자, 여기서는 뭐부터 만들까요?'),
      ...(D && L ? [say('liubei', '어서 오시오. 선생이 며칠째 먼 산만 보더이다.')] : []),
    ],
  };
}
// 시험에서 대본을 모두 훑어볼 때 쓴다
export const SCRIPTS = { letter, first, second, third, wife };
