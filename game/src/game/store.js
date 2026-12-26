// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 설정과 저장 파일. 게임을 여는 작은 서버가 있으면 game/saves 폴더에, 없으면(웹에 올린 게임) 브라우저 안에 남긴다.
import { ROOT, LOCAL } from '../root.js';
import { TACTICS } from '../data/skills.js';
import { cleanPlan } from '../battle/plan.js';
const LS = 'samgukji:', SAVE = ROOT + 'save/';
// 저장 파일을 써 주는 서버가 있나
let disk = LOCAL; export const onDisk = () => disk;
async function put(name, data) {
  const body = JSON.stringify(data); let kept = false; try { localStorage.setItem(LS + name, body); kept = true; } catch { /* 자리가 모자라도 파일에는 남는다 */ }
  if (!disk) return kept; try { const r = await fetch(SAVE + name, { method: 'PUT', body }); return r.ok; } catch { return false; }
}
// 서버에 있는 파일 이름. 없는 파일을 달라고 하지 않으려고 먼저 물어본다. 저장을 모르는 서버(파일만 보여 주는 것)이면 이제부터 브라우저 안에만 남긴다
export async function files() { if (disk) try { const r = await fetch(SAVE); if (r.status === 404) disk = false; return new Set(r.ok ? await r.json() : []); } catch { /* 서버가 꺼짐 */ } return new Set(); }
// 파일과 브라우저 안에 하나씩 있으면 나중에 쓴 것을 고른다
async function get(name, on) {
  let a = null, b = null; if ((on || await files()).has(name)) try { const r = await fetch(SAVE + name); if (r.ok) a = await r.json(); } catch { /* 서버가 없거나 파일이 깨졌으면 브라우저에서 찾는다 */ }
  try { const t = localStorage.getItem(LS + name); if (t) b = JSON.parse(t); } catch { /* 읽을 수 없으면 없는 셈 친다 */ }
  return !a ? b : !b ? a : (b.when || 0) > (a.when || 0) ? b : a;
}

// 예전에 고른 연습 전투의 군사기가 이제 없는 것이면 고르지 않은 것으로 둔다
const drill = p => (p && typeof p === 'object' && p.tactic && !TACTICS[p.tactic] ? { ...p, tactic: null } : p);
// 전투의 행동 이름과 처음 키. 설정, 도움말, 전투 화면이 함께 쓴다. 키는 언제나 event.code로 읽는다(한글 입력 상태에서도 같다)
export const KEYS = { attack: 'KeyA', stop: 'KeyS', skill1: 'KeyQ', skill2: 'KeyW', skill3: 'KeyE', skill4: 'KeyR', dash: 'KeyD', auto: 'KeyF', first: 'Digit1', second: 'Digit2', lock: 'KeyY', hold: 'KeyZ', advance: 'KeyX', charge: 'KeyC', retreat: 'KeyV', scatter: 'KeyB', slow: 'Space', pause: 'Escape', speed: 'Tab' };
export const KEY_NAME = { attack: '공격하며 가기', stop: '멈춤', skill1: '첫째 무장기', skill2: '둘째 무장기', skill3: '셋째 무장기', skill4: '넷째 무장기', dash: '돌진', auto: '알아서 싸우기', first: '첫째 장수 고르기', second: '둘째 장수 고르기', lock: '따라보기 켜고 끄기', hold: '버티기', advance: '전진', charge: '돌격', retreat: '물러나기', scatter: '흩어지기', slow: '싸움 느리게', pause: '메뉴', speed: '빠르기 바꾸기' };
export const KEY_GROUPS = [['장수', ['first', 'second', 'attack', 'stop', 'dash', 'auto']], ['무장기', ['skill1', 'skill2', 'skill3', 'skill4']], ['병사 명령', ['hold', 'advance', 'charge', 'retreat', 'scatter']], ['그 밖에', ['slow', 'speed', 'lock', 'pause']]];
// 싸움이 느려진 동안 병사에게 내리는 다섯 명령의 키. 1과 2가 장수를 고르므로 그 옆의 3~7이다. 바꿀 수 없고, 다른 행동에 줄 수도 없다
export const SLOW_KEYS = [3, 4, 5, 6, 7].map(n => 'Digit' + n);
// 바꾸지 못하는 조작: [하는 일, 무엇으로]
export const FIXED = [['장수 움직이기', '오른쪽 클릭'], ['적 치기', '적을 오른쪽 클릭'], ['느려진 동안의 명령', '3~7'], ['전장 둘러보기', '화면 끝, 화살표'], ['당기고 밀기', '휠']];
export const CURSORS = ['m', 'l', 'xl'];
const seatDefault = name => ({ name, difficulty: 1, keys: { ...KEYS } });
export const defaults = () => ({ v: 2, seat: 0, seats: [seatDefault('첫 번째 자리'), seatDefault('두 번째 자리')], volume: { master: .8, music: .6, effect: .8 }, quality: 'high', cursor: 'm', shake: true, flash: true });
// 파일이 깨졌거나 이상한 값이 들어 있어도 게임은 열려야 하므로, 쓸 수 있는 값만 받고 나머지는 처음 값으로 둔다
const level = (v, d) => typeof v === 'number' && v >= 0 && v <= 1 ? v : d;
// 옛 설정을 지금 판으로 옮긴다. 판 2(롤처럼 조작하기): 옛 키를 모두 새 처음 키로 바꾸고, 조작 안내는 새 이름으로 다시 보여 준다(지금은 hints.hand). 나머지는 그대로 둔다
export function modern(s) {
  if ((s.v || 1) >= 2) return s; const seat = t => { if (!t || typeof t !== 'object') return t; const { keys, drive, hints, ...rest } = t, { drive: old, ...kept } = hints || {}; return { ...rest, keys: { ...KEYS }, ...(hints ? { hints: kept } : {}) }; };
  return { ...s, v: 2, ...(Array.isArray(s.seats) ? { seats: s.seats.map(seat) } : {}) };
}
// 파일에 적힌 키 가운데 지금도 쓸 수 있는 것만. 없어진 행동(T로 장수 바꾸기)과, 이제 느려진 동안의 명령이 된 숫자에 놓았던 것은 버린다
const usable = K => Object.fromEntries(Object.entries(K || {}).filter(([k, v]) => k in KEYS && typeof v === 'string' && v && !SLOW_KEYS.includes(v)));
// 나중에 생긴 행동의 처음 키를 다른 행동이 이미 쓰고 있으면 빈 글자 키를 준다: 두 행동이 한 키를 나눠 가지면 새것은 눌리지 않는다
const roomy = (K, old) => { for (const a in K) if (!(a in old) && Object.keys(K).some(b => b !== a && K[b] === K[a])) K[a] = [...'BNGTHJUIOPKLM'].map(c => 'Key' + c).find(c => !Object.values(K).includes(c)) || K[a]; return K; };
export async function loadSettings() {
  const d = defaults(); let s = await get('settings'); if (!s || typeof s !== 'object') return solo(d); s = modern(s); const o = { ...d, ...s, seat: s.seat === 1 ? 1 : 0, quality: ['low', 'mid', 'high'].includes(s.quality) ? s.quality : d.quality, cursor: CURSORS.includes(s.cursor) ? s.cursor : d.cursor, volume: Object.fromEntries(Object.entries(d.volume).map(([k, v]) => [k, level(s.volume?.[k], v)])) };
  o.seats = d.seats.map((a, i) => { const t = s.seats?.[i] || {}; return { ...a, ...t, name: typeof t.name === 'string' && t.name.trim() ? t.name : a.name, difficulty: [0, 1, 2].includes(t.difficulty) ? t.difficulty : a.difficulty, keys: roomy({ ...a.keys, ...usable(t.keys) }, usable(t.keys)) }; }); if (o.practice) o.practice = drill(o.practice); o.plans = (Array.isArray(s.plans) ? s.plans : []).map(m => ({ name: String(m?.name || '내 진').slice(0, 12), plan: cleanPlan(m?.plan) })).filter(m => m.plan?.lanes).slice(0, 12); return solo(o);      // plans: 간직한 진(ui/planpage.js)
}
// 혼자 하는 게임이다. 예전 저장에 두 자리가 있어도 첫 자리만 쓴다
const solo = o => { o.seat = 0; o.seats[1].off = true; return o; };
let timer; export const saveSettings = s => { clearTimeout(timer); timer = setTimeout(() => put('settings', { ...s, when: Date.now() }), 250); };

// 저장 칸: auto-1..3(돌려 쓰는 자동 저장), battle(전투 직전), slot-1..6(직접 저장)
// 저장 내용: { v, slot, when, head:{lord,year,month,castles,note}, world, battle|null }
export const SLOTS = ['auto-1', 'auto-2', 'auto-3', 'battle', 'slot-1', 'slot-2', 'slot-3', 'slot-4', 'slot-5', 'slot-6'];
export const writeSave = (slot, data) => put(slot, { v: 1, slot, when: Date.now(), ...data });
let last = null, spare = null;                                        // 이번 천하가 마지막으로 쓴 칸, 아직 쓰지 않았으면 다음에 쓸 칸
// 빈 칸, 같은 천하의 더 오래된 칸, 이 천하의 칸, 가장 오래된 칸 차례로 고른다. 그래서 천하마다 가장 새 자동 저장 하나는 남는다
async function nextAuto(id) {
  const L = (await listSaves()).filter(s => s.slot.startsWith('auto-')).sort((a, b) => a.when - b.when), free = ['auto-1', 'auto-2', 'auto-3'].find(n => !L.some(s => s.slot === n));
  return free || (L.find((s, i) => L.slice(i + 1).some(x => x.id === s.id)) || L.find(s => s.id === id) || L[0]).slot;
}
export async function autoSave(data) { const slot = await nextAuto(data.head?.id); last = slot; return writeSave(slot, data); }
export async function fresh(id) { last = null; spare = await nextAuto(id); }     // 다른 천하를 시작하거나 불러올 때
// 창이 닫힐 때는 기다릴 수 없으므로 브라우저 안에 먼저 쓰고, 되면 파일에도 쓴다
export function lastWords(data) {
  const slot = last || spare; if (!slot) return; const body = JSON.stringify({ v: 1, slot, when: Date.now(), ...data });
  try { localStorage.setItem(LS + slot, body); } catch { /* 자리가 모자라면 파일에만 */ } if (disk) try { fetch(SAVE + slot, { method: 'PUT', body, keepalive: new Blob([body]).size < 6e4 }).catch(() => {}); } catch { /* 이미 닫힘 */ }
}
export const readSave = slot => get(slot);
// 읽을 수 없는 저장은 목록에 넣지 않는다. 그래서 ‘이어하기’는 읽을 수 있는 가장 새 저장으로 간다
const whole = s => s?.head && s.world?.castles && s.world?.officers;
export async function listSaves() {
  const out = [], on = await files();
  for (const s of await Promise.all(SLOTS.map(n => get(n, on)))) if (whole(s)) out.push({ slot: s.slot, when: s.when, ...s.head, title: s.slot.startsWith('auto') ? '자동 저장' : s.slot === 'battle' ? '전투 직전' : '저장 ' + s.slot.slice(5) });
  return out.sort((a, b) => b.when - a.when);
}
