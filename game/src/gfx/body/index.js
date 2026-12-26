// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 입체 몸. 그림판으로 그리는 CharSystem을 감싸, look.json에 적힌 장수와 병사를 입체로 그리고 나머지는 그대로 그림판으로 그린다. 부르는 법은 chars/index.js와 똑같다.
//   장수 = 몸(b-) + 머리(h-) + 무기(w-, 갈래마다 동작이 다르다: look.json의 arms) + 말(빛깔 coat). 모두 같은 48개 뼈의 자세 한 줄을 함께 쓴다. 무엇 하나라도 없으면 그 장수만 그림판으로 그린다
//   병사 = look.json의 units[종류]의 옷. 세력마다 다른 옷(by)이 있으면 그것. 동작은 제 갈래(sets)에서 찾고 없으면 창병의 것을 쓴다
//   const cs = await withBodies(await CharSystem.create(gfx), gfx);
// 한 사람씩 이어지는 것(몸 돌리기, 끌리는 옷자락)이 있어 그리기 바로 전에 정해 두는 값이 더 있다(그 한 번에만 듣는다):
//   cs.who   병사 번호(0~4095) 또는 장수 id. 쓰러진 뒤 남은 몸은 -1(그때의 yaw 그대로)
//   cs.aim   보려는 쪽(규칙의 face 그대로). 주지 않으면 yaw
//   cs.hurtA 맞은 힘이 뻗은 쪽(규칙의 hitA). cs.hurt()와 함께.   cs.spin 무장기로 도는 각
//   cs.vdt   그림의 시간이 이번에 흐른 초(멈춤 0, 느린 시간은 작게). battleview가 매 프레임 정한다
//   cs.solid(종류나 id, 편) 입체로 그리나   cs.yawOf(번호) 지금 발이 보는 쪽   cs.adopt(새 번호, 옛 번호) 판이 끝나 번호가 바뀔 때 이어받기
//   cs.body.ground(x, z) 그 자리의 땅 높이(battleview가 준다). 병사는 받은 자리에서 조금(.7m 안) 비켜 그릴 수 있다: 발이 미끄러지지 않도록 제 걸음으로 규칙의 자리를 따라간다(turn-foot.js의 ox oz)
import { CLIP, LIST, leads, JOLT } from '../chars/motion.js';
import { TALLNESS, UNIT } from '../chars/index.js';
import { lookKey } from '../chars/gear.js';
import { loadRigs, loadFig, release, readJson, qmul, qaxis, qrot } from './data.js';
import { Crowd, warm } from './crowd.js';
import { furl, roll } from './bearer-roll.js';
import { Loose } from './loose.js';

// 맞춘 배율. 그림판과 같은 자리에서 같은 키로 보이게 하는 값이고, 몸의 크기를 바꿀 때는 이 한 줄만 고친다. 세계의 키 = 모형의 키(m) × SIZE
export const SIZE = { foot: 1.26, cav: 1.17, off: 1.56 }, RIDER = 1.14, SEAT = 2.55, DUCK = 0, OPEN = .45, LIE = 1.35, REARED = .17;       // RIDER: 말에 견주어 기수를 키운 배수(그림판의 장수는 말보다 크게 그려져 있다), SEAT: 말 탄 사람의 머리까지의 키(모형, m), REARED: 큰 무장기를 벼르는 동안 말이 앞발을 들고 멎어 있는 때(치는 동작의 초). off를 바꾸면 tools/moves-ride.mjs를 다시 돌린다(걸음의 폭)
const BRANCH = { pole: 'off', one: 'one', two: 'two', bow: 'obow', fan: 'fan' };      // 무기의 갈래 → 동작 이름의 앞. 활은 궁병의 것과 겹치지 않게 obow
// 말을 탄 보병(100명을 넘는 병사): 걷는 병사의 몸을 그대로 그 세력의 기병 말에 태운다. kind 그림의 종류, set 말 위에서 쓰는 동작의 갈래(one 한손 칼, cav 창 기병, obow 활), arms 말 위에서는 다른 무기를 드는 몸(쇠뇌는 활로 바꾼다: 말 위의 동작이 활을 쥐는 것뿐이다)
const SADDLE = { sword: { kind: 'rsword', set: 'one' }, spear: { kind: 'rspear', set: 'cav' }, bow: { kind: 'rbow', set: 'obow', arms: { 'bow-cao': 'bow' }, turn: 'projectile' } };
// 병사의 화살은 쉬는 자세에서 앞(+x)으로 눕고 장수의 화살은 아래(-y)로 서 있다. 장수의 활 동작을 빌리려면 시위를 쥔 곳을 축으로 그만큼 돌려 둔다
const nocked = (fig, b, o) => { for (const d of fig.lods) for (const [k, n] of [['position', 3], ['normal', 4], ['aSm', 4]]) { const a = d.A[k].array, [X, Y] = n === 3 ? o : [0, 0]; for (let i = 0; i < d.n; i++) if (d.B[i * 4] === b) { const j = i * n, x = a[j] - X, y = a[j + 1] - Y; a[j] = X + y; a[j + 1] = Y - x; } } return fig; };
const N = 4200, HERO = 96, NONE = [0, 0, 0, 0], ZERO = [0, 0], FREED = [[1, .76, .34], [1, .27, .13]], EDGE = [NONE, [1, .6, .1, .3], [1, .1, .05, .3], [.86, .84, .74, .3]], OLD = [.42, .36, .3];
const { PI, sin, cos, min, max, abs, hypot, floor } = Math, TAU = PI * 2, fr = v => v - floor(v), wrap = a => { a = (a + PI) % TAU; return a < 0 ? a + PI : a - PI; }, sm = (a, b, v) => { v = min(1, max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
// 병사 동작의 갈래: 1 쓰러진 몸, 2 날아가는 몸, 4 발이 땅에 묶이지 않은 몸(몸 돌리기를 멈춘다), 8 뒤로 넘어가는 몸
const SORT = LIST.map(c => /^die|^down/.test(c.name) ? 5 | (/^die2|^die3|^down/.test(c.name) ? 8 : 0) : c.name === 'thrown' ? 6 : c.name === 'rise' ? 4 : 0), REST = LIST.map(c => /^die/.test(c.name)), FALL = 19.5;
const LOFT = ['shoot', 'shoothigh', 'shoothighb'];      // 궁병이 쏘는 동작: 가까이는 곧게, 멀리는 활을 높이 든 두 가지
export const FAR = [165, 72];                                               // 화면에서 이만큼(점, 1440 기준) 넘게 보이면 가까운 몸, 보통 몸
const BIG = new Set(['fall', 'rush', 'leap', 'land', 'dash', 'lift', 'held', 'slam', 'turnL', 'turnR']);      // 말까지 온몸이 움직이는 몸짓. 달리는 중에도 걸음을 잇지 않는다

// 새 몸 돌리기가 아직 없을 때: 한 번에 9rad/s까지 따라간다
class Follow { constructor(n) { this.yaw = new Float32Array(n); this.out = { yaw: 0, twist: 0, bend: 0, lean: 0, pitch: 0, clip: null, t: 0, k: 0 }; } reset(i, yaw) { this.yaw[i] = yaw; } step(i, aim, vx, vz, clip, dt) { const d = wrap(aim - this.yaw[i]), m = 9 * dt; this.yaw[i] += max(-m, min(m, d)); this.out.yaw = this.yaw[i]; return this.out; } }

export async function withBodies(cs, gfx) {
  const hot = warm(gfx), look = await readJson('look'), rigs = await loadRigs(look.moves), C = new Crowd(gfx, rigs, cs.team, RIDER), one = (f, k) => import(f).then(m => m[k], () => null), [Foot, Ride, vary, cavalry] = await Promise.all([one('./turn-foot.js', 'FootTurn'), one('./turn-ride.js', 'RideTurn'), one('./turn-foot.js', 'vary'), look.units.cav ? one('./cav.js', 'cavalry') : null]);
  const B = new Bodies(cs, gfx, look, rigs, C); B.loose = new Loose(B); B.foot = Foot ? new Foot(N, { size: SIZE.foot, own: true }) : new Follow(N); B.vary = vary || (n => n); B.ride = Ride ? new Ride(HERO, { size: SIZE.off }) : new Follow(HERO);
  B.ride.clips = rigs.man.clips; B.horde = cavalry?.(B) || null; await Promise.all([B.bearers(), ...[0, 1].map(t => B.troops(t, cs.side[t]?.faction))]); B.wrap(); await hot; return cs;
}

class Bodies {
  constructor(cs, gfx, look, rigs, C) {
    this.cs = cs; this.gfx = gfx; this.look = look; this.rigs = rigs; this.C = C; this.kit = [[], []]; this.hold = new Set(); this.busy = 0; this.late = false; this.kits = []; this.hero = {}; this.group = new Map(); this.on = true; const F = () => new Float32Array(N + HERO); this.px = F(); this.pz = F(); this.vx = F(); this.vz = F(); this.wy = F(); this.y0 = F(); this.at = F().fill(-9); this.phase = F(); this.high = F(); this.gait = new Map(); this.duck = new Float32Array(HERO); this.open = new Float32Array(HERO); this.slew = new Float32Array(HERO).fill(NaN); this.seats = new Map(); this.q = [0, 0, 0, 1]; this.g = new Float32Array(7); this.g2 = new Float32Array(7); this.g3 = new Float32Array(7); this.v = [0, 0, 0]; this.frame = 0; this.wide = 3; this.raw2 = [0, 0]; this.tipOut = { gx: 0, gy: 0, gz: 0, tx: 0, ty: 0, tz: 0 }; this.nockP = new Float32Array(N * 3); this.nockT = F().fill(-9); this.loft = new Uint8Array(N); this.shT = new Float32Array(N).fill(9); this.shooters = []; this.shotAt = -1;
  }
  seat(id) { let i = this.seats.get(id); if (i === undefined) { const used = new Set(this.seats.values()); i = 0; while (i < 31 && used.has(i)) i++; this.seats.set(id, i); } return i; }      // 이 싸움의 장수마다 다른 자리(0~31). 떠난 장수의 자리는 trim에서 비운다
  clip(rig, name) { return this.rigs[rig].clips[name] || null; }
  // 병사의 동작: 같은 동작의 여러 버전 가운데 이 사람의 것. 제 갈래(칼 sword, 활 archer, 쇠뇌 cross)에 없으면 창병의 것
  foe(T, name, s) { const v = this.vary(name, s); let c = T.mem[v]; if (c === undefined) { c = null; for (const q of T.sets) if ((c = this.clip('man', q + ':' + v) || this.clip('man', q + ':' + name))) break; T.mem[v] = c; } return c; }
  // 장수의 동작: 제 무기 갈래의 것, 없으면 긴 자루의 것
  act(set, name) { return set !== 'off' && this.clip('man', set + ':' + name) || this.clip('man', 'off:' + name); }
  watch(r, dt) { this.round = r; this.foot.watch?.(r, dt); }                                 // 병사마다 적이 얼마나 가까운지 조금씩 센다(창을 겨눌지 세울지). battleview가 매 프레임 부른다
  // ── CharSystem을 감싼다
  wrap() {
    const cs = this.cs, was = this.flat = Object.fromEntries(['put', 'putMounted', 'putOfficer', 'tip', 'begin', 'end', 'muster', 'addOfficer', 'trim', 'flag', 'putBanner'].map(k => [k, cs[k].bind(cs)])); cs.who = undefined; cs.aim = undefined; cs.hurtA = undefined; cs.spin = 0; cs.vdt = undefined; cs.body = this;
    const troop = (k, t) => this.kit[t ? 1 : 0][cs.kindOf(k)], fallen = cs.clip('horse', 'fall')?.i ?? 0; cs.solid = (k, t) => this.on && (typeof k === 'string' && k in this.hero ? !!this.hero[k].body : !!troop(k, t)); cs.yawOf = i => { this.flagman = i; return this.at[i] > this.cs.clock - 1 ? this.y0[i] : null; }; cs.adopt = (to, from) => { for (const k of ['px', 'pz', 'vx', 'vz', 'wy', 'y0', 'at', 'phase', 'high']) this[k][to] = this[k][from]; this.foot.adopt ? this.foot.adopt(to, from) : this.foot.reset(to, this.y0[from]); this.horde?.adopt?.(to, from); };
    cs.begin = () => { was.begin(); this.begin(); }; cs.end = () => { if (this.on) this.loose.step(this.dt); this.C.end(); was.end(); };
    cs.put = (...a) => { const T = this.on && troop(a[0], a[11]); if (T) return T.H ? this.horde.put(T.G, T.H, a[0], cs.kinds.horse, ...a.slice(1, 11), fallen, a[7], a[11], a[12], a[13], a[14], 0, 0, 0, a[15]) : this.soldier(T, ...a); cs.who = cs.aim = cs.hurtA = undefined; return was.put(...a); };      // 쓰러진 기병은 말과 함께 누운 채로 온다
    cs.putMounted = (...a) => { const T = this.on && troop(a[0], a[14]); if (T?.H) return this.horde.put(T.G, T.H, ...a); cs.who = cs.aim = cs.hurtA = undefined; return was.putMounted(...a); };
    cs.putOfficer = (...a) => { const h = this.on && this.hero[a[0]]; if (h?.body) return this.officer(h, ...a); cs.who = cs.aim = cs.hurtA = cs.wait = undefined; cs.spin = 0; return was.putOfficer(...a); };
    cs.putBanner = (...a) => this.on && this.band ? this.bearer(...a) : was.putBanner(...a);
    cs.tip = (id, back, out, left) => { const h = this.on && this.hero[id]; return h?.body ? this.tip(h, back, out, left) : left ? null : was.tip(id, back, out); };
    cs.nock = id => { const h = this.on && this.hero[id]; return h?.body && h.last && h.set === 'obow' ? this.where(h.last, this.rigs.man.id.weapon_bow) : null; };      // 활 장수의 활이 지금 있는 자리(세계). 화살이 여기서 나간다
    // 그림판을 건너뛰어도 되는가: 3D를 다 읽어 보고 정한다. 읽지 못한 병종이나 장수만 그림판으로 물러난다
    cs.spare = async (k, t) => { if (t === undefined) { const h = this.hero[k]; await h?.ready; return !!h?.body; } await this.kits[t]; return !!this.kit[t][cs.kinds[k === 'cavalry' ? 'cav' : k]]; };
    cs.addOfficer = async (id, gear = null) => { this.hold.add(id); try { const h = this.dress(id, gear), [o] = await Promise.all([was.addOfficer(id, gear), h]); return o; } finally { this.hold.delete(id); } };      // hold: 보물이 바뀌어 그림판을 갈아 끼울 때 chars/index.js가 trim을 부른다. 새로 입히는 입체 몸까지 지우지 않게 한다
    cs.flag = (x, y, z, team, f, ...a) => { const w = cs.bear; cs.bear = undefined; if (w === undefined) return was.flag(x, y, z, team, f, ...a); if (this.foot.ex && this.flagman >= 0) { x -= this.foot.ex[this.flagman]; z -= this.foot.ez[this.flagman]; } const c = cos(w), n = -sin(w), R = cs.right, d = f < 0 ? -1 : 1, k = d * .32 * UNIT; return was.flag(x - c * .30 + n * .14 - R[0] * k, y, z - n * .30 - c * .14 - R[1] * k, team, f, ...a); };      // 입체 기수는 깃대를 왼쪽 등 뒤에 세운다
    cs.muster = async (t, c) => { this.C.U.uPlume.value[t] = this.look.white?.includes(c.faction) ? 1 : 0; this.C.U.uSteel.value[t].set(...(this.look.steel?.[c.faction] || this.look.steel?.['*'] || [1, 1, 1])); for (const id of c.officers || []) this.dress(id, c.gear?.[id] ?? null); const kit = this.kits[t] = this.troops(t, c.faction), [ok] = await Promise.all([was.muster(t, c), kit]), q = cs.team[t]; (this.caps ||= [[1, 1, 1], [1, 1, 1]])[t] = this.C.U.uPlume.value[t] ? [.80, .76, .66] : [q.r, q.g, q.b]; return ok; };      // 유비 쪽 창병은 투구 술과 창 술이 희고 갑옷이 밝다(그림판과 같다). look.json의 units[종류].flat에 적힌 편은 입체를 켜도 그림판으로 둔다
    cs.trim = keep => { this.loose.clear(); this.round = null; was.trim(keep); const K = new Set(keep); for (const id of Object.keys(this.hero)) if (!K.has(id) && !this.hold.has(id)) { delete this.hero[id]; this.seats.delete(id); } if (!this.hold.size) this.sweep(); };
  }
  // ── 장수 한 사람의 몸, 무기, 말
  // 그래픽 카드에 올린 한 벌. 같은 것을 쓰는 장수끼리 나눠 쓴다. coat 말의 빛깔(horse-<빛깔>.webp), bare 붙어 있는 머리를 뗀다(guanyu와 rider만 머리가 몸에 붙어 있다)
  part(name, want, { coat = '', bare = false } = {}) { return this.up([name, want, coat, bare ? 'bare' : ''].join('|'), async () => this.C.add(name + (coat && '-' + coat), await loadFig(this.gfx, [name], want.split(' '), [], RIDER, { tex: coat && `horse-${coat}.webp`, bare }), { cap: 72, officer: true, horse: want.includes('tack'), tall: SEAT })); }
  up(key, make) { let p = this.group.get(key); if (!p) { this.group.set(key, p = make().then(K => p.K = K)); p.catch(() => this.group.delete(key)); } return p; }
  // 지금 아무도 쓰지 않는 몸과 그림을 그래픽 카드에서 내린다. 읽는 중인 것은 곧 쓸 것이므로 둔다
  sweep() { if (this.busy) { this.late = true; return; } const used = new Set([...Object.values(this.hero).flatMap(h => h.parts), ...this.kit.flatMap(L => L.filter(Boolean).flatMap(T => T.parts))]); for (const [k, p] of [...this.group]) if (p.K && !used.has(k)) { this.group.delete(k); this.C.drop(p.K); p.K.fig.drop?.(); } release(); }
  async dress(id, gear) {
    const L = this.look, o = L.officers[id]; if (!o) return null;      // 제 모델이 없는 장수는 입체를 켜도 그림판 그대로 그린다: 남의 몸을 빌리면 모두 같은 사람으로 보인다
    const key = lookKey(gear), was = this.hero[id]; if (was?.key === key) return was.ready; const h = this.hero[id] = { id, key, i: this.seat(id), body: null, head: null, weapon: null, horse: null, set: 'off', parts: [], err: '' };
    return h.ready = (async () => {
      const w = gear?.weapon ? L.gear[gear.weapon] : o.weapon, coat = gear?.horse && L.horses[gear.horse] !== undefined ? L.horses[gear.horse] : o.coat || '', set = BRANCH[L.arms?.[w]] || 'off', old = !/^b-/.test(o.body); if (!w) throw new Error('3D 무기가 없는 보물: ' + gear.weapon);
      const list = [[o.body, 'body', { bare: old && !!o.head }], [w, 'weapon'], [o.horse || 'horse', 'body tack', { coat }], ...(o.head ? [[o.head, 'body']] : [])]; h.parts = list.map(([n, k, q = {}]) => [n, k, q.coat || '', q.bare ? 'bare' : ''].join('|'));
      const [body, weapon, horse, head] = await Promise.all([...list.map(a => this.part(...a)), null].slice(0, 4)); if (set !== 'off' && await this.rigs.more(L.sets?.[set] || [])) this.ride.fresh?.();
      h.set = set; h.big = o.size || 1; h.dye = o.dye ? [1, 3, 5].map(k => (parseInt(o.dye.slice(k, k + 2), 16) / 255) ** 1.1) : null; h.reach = this.blade(weapon.fig); h.weapon = weapon; h.horse = horse; h.head = head || null; h.body = body; return h;
    })().catch(e => { h.err = e.message; return h; });      // 옷이나 무기가 아직 없는 장수는 조용히 그림판으로 그린다. 까닭은 h.err에 남는다(dev/body.html이 보여 준다)
  }
  // 손에 쥔 것의 가운데와 날 끝(쉴 때 자세의 모형 자리): [오른손, 왼손]. 그 손에 없으면 null. 자루는 G를 지나 A로 뻗고(notes/ride.md의 약속) 왼손은 그 거울이다. 활 장수의 오른손에는 붙어 싸울 때 뽑는 칼이 있다
  blade(fig) {
    const { P, B } = fig.lods[0], id = this.rigs.man.id; return [[id.weapon_R, 1], [id.weapon_L, -1]].map(([b, s]) => { const G = [.0745, .8649, .3351 * s], A = [.9961, .0736, -.0485 * s]; let t = 0; for (let i = 0; i < P.length; i += 3) if (B[i / 3 * 4] === b) t = max(t, (P[i] - G[0]) * A[0] + (P[i + 1] - G[1]) * A[1] + (P[i + 2] - G[2]) * A[2]); return t ? [t * .5, t].map(k => G.map((v, i) => v + A[i] * k)) : null; });
  }

  // ── 병사의 옷. 한 편의 네 종류를 마련한다: 세력의 것(units[종류].by), 없으면 기본 옷. 둘 다 없는 종류는 그림판으로 그린다
  async troops(t, faction) { this.busy++; try { const k = this.cs.kinds, L = []; for (const [n, T] of await Promise.all(['sword', 'spear', 'bow', 'cav'].map(async n => [n, await this.troop(n, faction)]))) if (T) { L[k[n]] = T; if (n === 'sword') L[k.drummer] = T; } await Promise.all(Object.entries(SADDLE).map(async ([n, q]) => { try { const T = await this.mounted(L[k[n]], L[k.cav], q); if (T) L[k[q.kind]] = T; } catch (e) { console.warn('말 탄 ' + n + ': ' + e.message); } })); this.kit[t] = L; } finally { if (!--this.busy && this.late) { this.late = false; if (!this.hold.size) this.sweep(); } } }      // busy: 다 읽어 kit에 적기 전에는 치우지 않는다. 아직 아무도 쓰지 않는 것으로 보이기 때문이다
  async troop(kind, faction) {
    const u = this.look.units[kind]; if (!u || u.flat?.includes(faction) || kind === 'cav' && !this.horde) return null;
    for (const name of new Set([u.by?.[faction], u.body])) if (name) try {
      const parts = ['troop|' + name], G = await this.up(parts[0], async () => { const f = await loadFig(this.gfx, [name], ['body', 'weapon']); return this.C.add(name, f, { cap: 1500, tall: kind === 'cav' ? SEAT : f.height || 1.72 }); }), T = { kind, G, H: null, parts, mem: {}, sets: [...new Set([...(u.sets?.[name] || u.sets?.['*'] || [kind]), 'spear'])], loose: null };
      const bits = 'bits|' + name; T.loose = await this.up(bits, async () => { const g = await this.loose.cut(name, G.fig); if (!g) throw new Error('조각이 없다'); g.K.bits = g; return g.K; }).then(K => { parts.push(bits); return K.bits; }, () => null);      // 벗겨져 날아갈 투구, 방패, 무기
      if (kind === 'cav') for (const n of new Set([u.horseBy?.[faction], u.horse, 'horse'])) if (n && !T.H) try { const key = 'nag|' + n; T.H = await this.up(key, async () => this.C.add(n, await loadFig(this.gfx, [n], ['body', 'tack'], [], RIDER), { cap: 1000, horse: true, tall: SEAT })); parts.push(key); } catch { /* 다음 말 */ } return kind === 'cav' && !T.H ? null : T;
    } catch { /* 다음 옷 */ } return null;
  }

  // 걷는 병사 한 벌(T)과 기병 한 벌(V)의 말로 말 탄 병사 한 벌을 만든다. 옷과 그림은 걷는 병사의 것을 나눠 쓰고, 키(빛과 선의 굵기를 정하는 값)만 말 탄 사람의 것이다
  async mounted(T, V, q) {
    if (!T || !V?.H || !this.horde) return null; const g = this.gfx, M = this.rigs.man, name = T.G.name, bow = q.arms?.[name], key = 'saddle|' + name, arms = 'arms|' + bow, o = { cap: 1000, tall: SEAT }, load = async (n, want) => { const f = await loadFig(g, [n], want), b = M.id[q.turn]; return b === undefined ? f : nocked(f, b, M.pos[b]); };
    const G = await this.up(key, async () => this.C.add(name + ' 기수', bow ? await load(name, ['body']) : q.turn ? await load(name, ['body', 'weapon']) : { ...T.G.fig, drop: undefined }, o)); G.set = q.set; if (bow) G.arms = await this.up(arms, async () => this.C.add(bow + ' 손', await load(bow, ['weapon']), o));
    if (await this.rigs.more(this.look.sets?.[q.set] || [])) this.ride.fresh?.(); return { ...T, kind: q.kind, G, H: V.H, parts: [...new Set([...T.parts, ...V.parts, key, ...(bow ? [arms] : [])])] };
  }

  begin() { this.frame++; if (this.wide > 0) this.wide--; const cs = this.cs; this.dt = cs.vdt ?? cs.dt; cs.vdt = undefined; const c = this.gfx.camera, P = c.projectionMatrix.elements, V = c.matrixWorldInverse.elements, M = this.M ||= new Float64Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += P[k * 4 + j] * V[i * 4 + k]; M[i * 4 + j] = s; } this.p0 = P[0]; this.p1 = P[5]; this.k = 1440 / (2 * Math.tan(c.fov * PI / 360)); this.C.begin(); }
  // 화면에 걸리는가. 그림자와 긴 창까지 넉넉히 본다. 반환은 카메라에서의 거리(안 걸리면 0)
  seen(x, y, z, r) { const M = this.M, w = M[3] * x + M[7] * y + M[11] * z + M[15]; if (this.wide > 0) return max(30, w); if (w < 1) return 0; const a = M[0] * x + M[4] * y + M[8] * z + M[12], b = M[1] * x + M[5] * y + M[9] * z + M[13]; return abs(a) < w + r * this.p0 && abs(b) < w + r * this.p1 ? w : 0; }
  // 이 사람이 움직인 빠르기를 부드럽게 이어 둔다. 갑자기 다른 자리에 나타나면 처음부터 다시 센다
  move(i, x, z, yaw, dt) { const T = this.cs.clock, jump = T - this.at[i] > .5 || hypot(x - this.px[i], z - this.pz[i]) > 6; this.at[i] = T; if (jump) { this.px[i] = x; this.pz[i] = z; this.vx[i] = this.vz[i] = this.wy[i] = 0; this.phase[i] = -1; this.raw2[0] = this.raw2[1] = 0; return true; } if (dt > 0) { const k = 1 - Math.exp(-dt * 9), lim = v => max(-16, min(16, v)), u = this.raw2[0] = lim((x - this.px[i]) / dt), w = this.raw2[1] = lim((z - this.pz[i]) / dt); this.vx[i] += (u - this.vx[i]) * k; this.vz[i] += (w - this.vz[i]) * k; this.px[i] = x; this.pz[i] = z; } return false; }
  // 말의 걸음은 시간이 아니라 나아간 거리로 놀린다: 빨라지거나 느려질 때도 디딘 발굽이 땅에 붙는다. 걸음이 바뀌면 다리의 때를 이어받는다. t 지금 걸음의 시각, b와 bt 앞 걸음과 그 시각
  pace(i, name, hT, dt, fresh, big = 1) {
    let G = this.gait.get(i); if (!G) this.gait.set(i, G = { n: '', t: 0, b: '', bt: 0, h: 0 }); const P = n => CLIP.off[n]?.stride ? CLIP.off[n] : null;
    if (fresh || !(dt > 0) && hT !== G.h) { G.n = name; G.t = hT; G.b = ''; } else {
      if (name !== G.n) { const p = P(G.n), q = P(name); G.b = G.n; G.bt = G.t; G.t = p && q ? fr(G.t / p.dur) * q.dur : hT; G.n = name; }
      const f = this.raw2[0] * cos(this.y0[i]) - this.raw2[1] * sin(this.y0[i]), on = (n, t) => t + (P(n) && f > .5 ? dt * max(.35, min(1.8, f / P(n).stride / big)) : max(0, min(.2, hT - G.h))); G.t = P(name) ? on(name, G.t) : hT; if (G.b) G.bt = on(G.b, G.bt);
    }
    G.h = hT; return G;
  }
  // 온몸의 회전: 보는 쪽으로 돌리고, 옆(+ 오른쪽)과 앞(+ 앞)으로 기울인다
  root(yaw, lean, pitch) { return qmul(qmul(qaxis(0, 1, 0, yaw), qaxis(1, 0, 0, lean)), qaxis(0, 0, 1, -pitch), this.q); }

  // ── 걷는 병사(칼방패, 창, 활). T는 troop()이 마련한 한 벌
  soldier(T, kind, x, y, z, yaw, scale, clipA, tA, clipB, tB, mix, team, flash, fade, seed) {
    const cs = this.cs, A = LIST[clipA], Bc = LIST[clipB]; let { who, aim, air, tint, mark, glow, wet, tone, jh, jp, hurtA } = cs; cs.who = cs.aim = cs.hurtA = undefined; cs.air = 0; cs.tint = cs.glow = NONE; cs.mark = ZERO; cs.wet = cs.tone = 0; cs.jh = 9; if (!A) return -1;
    const s = seed > 1 ? seed / 255 : seed, r0 = fr(s * 97.31), r1 = fr(s * 53.17 + .37), r2 = fr(s * 193.7 + .71), dt = this.dt, size = SIZE.foot * scale * (.94 + .12 * r0), i = who >= 0 && who < N ? who : -1, R = this.rigs.man, sort = SORT[clipA], dead = sort & 1, air_ = sort & 2;
    // 화면에서 9m 넘게 벗어난 사람은 셈하지 않는다(그리는 것은 5m까지다). 다시 다가오면 갑자기 나타난 사람처럼 처음부터 센다(at = -9, move가 안다). 쓰러진 사람은 보던 그 자리와 방향으로 누워 있게 이어 둔다
    if (i >= 0 && !this.seen(x, y + 1, z, 9)) { if (sort & 4 && this.at[i] > cs.clock - .5) { this.at[i] = cs.clock; this.px[i] = x; this.pz[i] = z; this.vx[i] = this.vz[i] = this.wy[i] = 0; this.high[i] = air; } else this.at[i] = -9; this.shT[i] = 9; return -1; }
    if (T.kind === 'bow' && i >= 0 && A.name === 'shoot') { const r = this.round; if (r && i < r.n && tA < this.shT[i] - 1e-4) { const q = r.sqs[r.sq[i]]; this.loft[i] = q && hypot(q.aimX - r.x[i], q.aimZ - r.z[i]) > 60 ? s * 7.31 % 1 > .5 ? 2 : 1 : 0; } this.shT[i] = tA; } const high = T.kind === 'bow' && i >= 0 ? LOFT[this.loft[i]] : 'shoot', far = n => n === 'shoot' ? high : n; let hit = A.name === 'hit', lean = 0, pitch = 0, twist = 0, ct = null, tt = 0, tk = 0, vx = 0, vz = 0, w = 0;
    let a = this.foe(T, far(A.name), s) || this.clip('man', 'spear:idle'), b = Bc && mix > .004 ? this.foe(T, far(Bc.name), s) : null, up = 1, ta = a.loop ? tA + r0 * a.dur : tA, tb = b?.loop ? tB + r0 * b.dur : tB; if (Bc && SORT[clipB] & 2) tb = i >= 0 && this.phase[i] >= 0 ? this.phase[i] * b?.dur : tB;
    if (i >= 0 && REST[clipA] && tA > 3 && this.at[i] > cs.clock - .5) { this.at[i] = cs.clock; yaw = this.y0[i]; mix = 0; b = null; }      // 쓰러진 지 3초가 지난 몸은 걸음도 기울기도 다 가라앉았다. 누운 쪽만 이어 둔다
    else if (i >= 0) {
      if (this.move(i, x, z, yaw, dt)) { this.y0[i] = aim ?? yaw; this.foot.reset(i, aim ?? yaw); }
      // 날아가거나 뒤로 넘어가는 몸은 발이 땅에 묶이지 않으므로 때린 쪽으로 돌아가며 넘어간다. 다른 쓰러진 몸은 그대로 있는다
      if (sort & 4 && hurtA !== undefined && dt > 0 && (air_ || sort & 8 && tA < .28)) { const e = wrap(hurtA + PI - this.y0[i]), m = (air_ ? 11 : 7) * dt; if (abs(e) < 2.4 || air_) { const y1 = this.y0[i] + max(-m, min(m, e)); this.foot.yaw[i] = this.y0[i] = y1; if (this.foot.aim) this.foot.aim[i] = y1; } }
      const o = this.foot.step(i, sort & 4 ? this.y0[i] : aim ?? yaw, sort & 4 ? 0 : this.raw2[0], sort & 4 ? 0 : this.raw2[1], A.name, dt, scale * (.94 + .12 * r0)); if (dt > 0) this.wy[i] += (max(-9, min(9, wrap(o.yaw - this.y0[i]) / dt)) - this.wy[i]) * min(1, dt * 9); yaw = this.y0[i] = o.yaw; ({ lean, pitch, twist } = o); if (o.ox || o.oz) { if (this.ground) y += this.ground(x + o.ox, z + o.oz) - this.ground(x, z); x += o.ox; z += o.oz; } if (o.clip && o.k > .004) { ct = this.foe(T, far(o.clip), s); tt = o.t; tk = o.k; up = o.up ?? 1; }
      // 걷기와 달리기의 발은 나아간 거리로 놀린다(FootTurn이 센 시각). 적이 가까운 사람만 창을 겨누고 먼 사람은 세우며, 그 두 자세를 섞는 정도(o.m)도 FootTurn이 정한다. 같은 동작을 잇달아 할 때(또 찌르기)만 받은 값대로 섞는다
      if (o.a) { if (o.a !== A.name) { a = this.foe(T, far(o.a), s) || a; hit = false; } if (o.ta >= 0) ta = o.ta; if (!(b && Bc.name === A.name)) { mix = o.m; b = mix > .004 ? this.foe(T, far(o.b), s) : null; if (b) tb = o.tb >= 0 ? o.tb : Bc?.name !== o.b ? b.dur : SORT[clipB] & 2 ? tb : b.loop ? tB + r0 * b.dur : tB; } } vx = this.vx[i]; vz = this.vz[i]; w = this.wy[i];
      // 재주넘기: 똑바로 선 때(.92바퀴)에서 시작해, 떨어질 때 등이 땅을 보도록(1.13바퀴나 2.13바퀴) 도는 빠르기를 떨어지는 때에 맞춘다
      if (air_) { let p = this.phase[i]; if (p < 0) { p = .92; this.high[i] = air; } if (dt > 0) { const up = (air - this.high[i]) / dt, left = (up + Math.sqrt(max(0, up * up + 2 * FALL * max(0, air)))) / FALL; this.high[i] = air; const to = left > .62 && p < 1.2 ? 2.13 : p > 1.14 ? 2.13 : 1.13; p += min(2.3, max(0, to - p) / max(left, .05)) * dt; } this.phase[i] = p; ta = p * a.dur; } else if (!(Bc && SORT[clipB] & 2 && mix > .004)) this.phase[i] = -1;
    }
    if (dead) yaw += (r1 - .5) * 1.3 * sm(0, .5, tA);                              // 쓰러진 몸이 모두 나란히 눕지 않게
    const D = this.seen(x, y + 1, z, 5); if (!D) return -1;
    // 맞은 몸: 힘이 뻗은 쪽으로 윗몸이 꺾이고 온몸도 조금 기운다
    let hx = 0, hz = 0, q = null; if (jh < JOLT) { const k = (jh < .05 ? 1 : Math.exp((.05 - jh) * (10 - 3 * jp)) * cos((jh - .05) * 16)) * (.16 + .42 * jp), g = (hurtA ?? (cs.js < 0 ? PI : 0)) - yaw, fx = cos(g), fz = -sin(g); if (hit && fx > .25) { a = this.clip('man', T.sets[0] + ':ready') || this.clip('man', 'spear:ready') || a; ta = tA; } hx = fz * k * 1.25; hz = -fx * k * 1.25; q = qaxis(fz, 0, -fx, k * .4); }      // 뒤에서 맞으면 뒤로 젖히는 동작 대신 앞으로 꺾인다
    let Q = this.root(yaw, lean, pitch); if (q) Q = qmul(Q, q, [0, 0, 0, 0]);
    const row = this.C.row(0, a, ta, b, tb, mix, ct, tt, tk, up, -1, twist, hx, hz, Q, x, y, z, size, s); if (row < 0) return -1;
    if (T.kind === 'bow' && i >= 0 && A.name === 'shoot' && abs(tA - A.hit) < .15) { const g = R.at(a, min(ta, A.hit - .01), R.id.weapon_bow, this.g), c = cos(twist * .75), q = sin(twist * .75), v = qrot(Q, [g[4] * c + g[6] * q, g[5], g[6] * c - g[4] * q]); if (g[5] > -5) { this.nockP[i * 3] = x + v[0] * size; this.nockP[i * 3 + 1] = y + v[1] * size * GU_UP(this.C); this.nockP[i * 3 + 2] = z + v[2] * size; this.nockT[i] = cs.clock; } }      // 시위를 놓는 순간의 활의 자리
    const h = size * 1.72 * this.k / D, lod = (h > FAR[0] ? 0 : h > FAR[1] ? 1 : 2) + (dead && tA > 1 ? 1 : 0), tn = tint[3] > 0 ? tint : OLD, old = dead ? sm(1.5, 9, tA) : 0, tk2 = tint[3] > 0 ? tint[3] : .34 * old, bright = max(0, min(1, (.42 + .16 * r1 + .24 * tone) * (1 - .42 * old) * (A.name === 'flee' ? .84 : 1)));
    // 옷자락을 끄는 바람: 움직이는 반대쪽, 그리고 몸이 도는 반대쪽
    this.C.gone = dead && (A.name !== 'down' || i < 0 || this.foot.round?.hp[i] <= 0) ? tA : 0;      // 다시 일어나지 못할 몸이 누운 지 몇 초. crowd.js가 흙빛으로 바래게 그린다(넘어졌다 일어날 사람은 0)
    const bx = -cos(yaw), bz = sin(yaw), dvx = -vx - bz * w * .32, dvz = -vz + bx * w * .32; this.C.put(T.G, lod, row, x, y, z, y - air, size, s, max(0, wet - air), dvx, 0, dvz, 0, tn, tk2, glow, glow[3], bright, fade, flash, team);
    let fx = x, fz = z; if (sort & 4) { const c = R.at(a, ta, R.id.hip, this.g), p = qrot(Q, [c[4], 0, c[6]]); fx += p[0] * size; fz += p[2] * size; } this.C.disc(fx, y - air, fz, (dead ? .8 : .52) * UNIT, mark[0], mark[1], (1 - .5 * min(1, air)) * fade); return row;
  }

  // ── 말 탄 장수. 부르는 값은 chars/index.js의 putOfficer와 같다
  officer(h, id, x, y, z, yaw, scale, clipA, tA, clipB, tB, mix, horseA, hT, horseB, hMix, team, flash, fade, hTB = hT) {
    const cs = this.cs, S = cs.off[id], O = CLIP.off, seat = typeof cs.who === 'number' ? 32 + (cs.who & 31) : h.i, i = N + seat, dt = this.dt; let { aim, air, tint, mark, glow, wet, jh, jp, hurtA, ghost, pitch: nose, edge, spin, wait } = cs; cs.who = cs.aim = cs.hurtA = cs.wait = undefined; cs.air = 0; cs.tint = cs.glow = NONE; cs.mark = ZERO; cs.wet = cs.tone = 0; cs.jh = 9; cs.ghost = null; cs.pitch = 0; cs.edge = 0; cs.spin = 0; if (S) { S.x = x; S.y = y; S.z = z; S.H = TALLNESS.off * scale * h.big; }
    const gait = n => O[n] && nag(n) ? n : 'idle', nag = n => this.clip('horse', 'off:' + n), A = LIST[clipA], Bc = LIST[clipB], calm = !leads(A), man = n => this.act(h.set, n) || this.clip('man', 'off:idle'), go = horseA === 'walk' || horseA === 'gallop' || horseA === 'flee';
    const jump = this.move(i, x, z, yaw, dt), G = this.pace(i, horseA, hT, dt, jump, h.big); hT = G.t; if (G.b && G.b === horseB) hTB = G.bt;
    // 사람: 이끄는 동작이 아니면 말의 걸음에 맞춘 자세. 말: 그 동작의 짝이 있으면 그것을, 없거나 달리는 중이면 걸음을 잇는다
    let m = mix, ra = calm ? man(gait(horseA)) : man(A.name), rta = calm ? hT : tA, rb = null, rtb = 0; const pair = (c, t) => leads(c) && (!go || BIG.has(c.name)) && nag(c.name) ? [nag(c.name), t] : null; if (m > .004 && Bc) { const lead = leads(Bc); rb = lead ? man(Bc.name) : man(gait(horseB || horseA)); rtb = lead ? tB : hTB; } else if (calm && hMix > 0) { rb = man(gait(horseB)); rtb = hTB; m = hMix; } else m = 0;
    const pa = pair(A, tA), pb = Bc && mix > .004 ? pair(Bc, tB) : null, ga = nag(gait(horseA)), gb = nag(gait(horseB || horseA)); let na = pa ? pa[0] : ga, nta = pa ? pa[1] : hT, nb = null, ntb = 0, nm = 0; if (pa || pb) { if (mix > .004) { nb = pb ? pb[0] : ga; ntb = pb ? pb[1] : hT; nm = mix; } } else if (hMix > 0 && gb !== ga) { nb = gb; ntb = hTB; nm = hMix; }
    this.ride.kind?.(seat, h.set); if (jump) this.ride.reset(seat, aim ?? yaw); const o = this.ride.step(seat, aim ?? yaw, this.vx[i], this.vz[i], calm ? gait(horseA) : A.name, dt, calm ? undefined : tA, wait > 0); if (dt > 0) this.wy[i] += (max(-9, min(9, wrap(o.yaw - this.y0[i]) / dt)) - this.wy[i]) * min(1, dt * 9); this.y0[i] = o.yaw; yaw = o.yaw + spin;
    // 쓰러지면 기수는 말의 오른쪽에 떨어진다. 그쪽이 화면 뒤편이면 말이 사람을 가리므로, 무너지며 미끄러지듯 돌아 기수가 보이는 쪽으로 눕는다
    if (A.name === 'fall') { if (jump || Number.isNaN(this.slew[seat])) { const V = this.C.U.uView.value, f = wrap(yaw - Math.atan2(V.x, V.z)), g = abs(f); this.slew[seat] = Math.sign(f) * (g < LIE ? 0 : g < 2.75 ? LIE - g : TAU - LIE - g); } yaw += this.slew[seat] * sm(.08, .8, tA); } else this.slew[seat] = NaN;
    const lean = o.lean, pitch = o.pitch - nose, bend = o.bend || 0; let ct = null, cn = null; const hk = o.hk ?? o.k; if (o.clip) { if (o.k > .004) ct = o.man && this.clip('man', o.man) || this.act(h.set, o.clip); if (hk > .004) cn = nag(o.clip); }      // 치는 동안에는 말만 발을 옮긴다
    // 큰 무장기를 벼르는 동안(wait: 떨어지기까지 남은 초) 기수는 무기를 치켜들고 말은 앞발을 든 채로 조금씩 들썩이다가 함께 내리친다
    const poise = t => wait > 0 && A.name === 'cast' ? min(t, max(REARED + .025 * sin(cs.clock * 6.5), A.hit - wait)) : t; if (pa) nta = poise(nta);
    const size = SIZE.off * scale * h.big, D = this.seen(x, y + 2, z, 9); let hx = 0, hz = 0; if (jh < JOLT) { const k = (jh < .05 ? 1 : Math.exp((.05 - jh) * (10 - 3 * jp)) * cos((jh - .05) * 16)) * (.12 + .3 * jp), g = (hurtA ?? (cs.js < 0 ? PI : 0)) - yaw; hx = -sin(g) * k; hz = -cos(g) * k; }
    // 달릴 때 기수가 말 목 쪽으로 몸을 낮추고 고개는 들어 앞을 본다(그림판의 맛). 치거나 멈추면 풀린다
    const ez = jump ? 1 : 1 - Math.exp(-dt * 7), dk = this.duck[seat] += ((calm && go && horseA !== 'walk' ? 1 : 0) - this.duck[seat]) * ez, low = dk * (globalThis.__duck ?? DUCK), nod = hz * -.3, E = this.C.U.uView.value;
    // 가던 길을 갈 때 무기 든 쪽(오른쪽)이 화면을 보면 가슴과 얼굴을 화면 쪽으로 조금 연다. 어깨받이가 가슴을 가리지 않는다
    const tw = o.twist + (this.open[seat] += ((calm ? -(globalThis.__open ?? OPEN) * max(0, sin(yaw) * E.x + cos(yaw) * E.z) : 0) - this.open[seat]) * ez);
    const Q = this.root(yaw, lean, pitch), H = h.last ||= { q: [0, 0, 0, 1] }; H.q = [...Q]; H.x = x; H.y = y; H.z = z; H.s = size; H.a = ct && o.k > .5 ? ct : ra; H.ta = ct && o.k > .5 ? o.t : rta; H.na = cn && hk > .5 ? cn : na; H.nta = cn && hk > .5 ? poise(o.t) : nta; H.tw = tw; H.n = A.name; H.t = tA; H.c = A; H.lead = !calm; if (!D) return -1;
    const nr = this.C.row(1, na, nta, nb, ntb, nm, cn, poise(o.t), cn ? hk : 0, 1, -1, bend, 0, nod, Q, x, y, z, size, .3), mr = this.C.row(0, ra, rta, rb, rtb, m, ct, o.t, ct ? o.k : 0, 1, nr, tw, hx, hz, Q, x, y, z, size, .5, low); if (mr < 0) return -1;
    const w = this.wy[i], c = cos(yaw), sn = -sin(yaw), vx = -this.vx[i] + sn * w * .4, vz = -this.vz[i] - c * w * .4, T = this.C.U.uView.value, ext = min(.49, (2.0 * abs(c * T.x + sn * T.z) + .55) * .1), bw = max(0, wet - air), put = (px, py, pz, gy, G, fd, fl) => { this.C.put(h.horse, 0, nr, px, py, pz, gy, size, .3, bw, vx, 0, vz, ext, NONE, 0, G, G[3], .84, fd, fl, team); this.C.put(h.body, 0, mr, px, py, pz, gy, size, .5, bw, vx, 0, vz, ext, tint, tint[3], G, G[3], .84, fd, fl, team, h.dye); if (h.head) this.C.put(h.head, 0, mr, px, py, pz, gy, size, .5, bw, vx, 0, vz, ext, tint, tint[3], G, G[3], .84, fd, fl, team, h.dye); this.C.put(h.weapon, 0, mr, px, py, pz, gy, size, .7, bw, vx, 0, vz, ext, tint, tint[3], G, G[3], .84, fd, fl, team); };
    if (A.name === 'dash' && fade > .9 && tA < .6) for (let k = 3; k > 0; k--) put(x - c * k * 1.5, y, z - sn * k * 1.5, y - air, [...FREED[team ? 1 : 0], .5], [0, .42, .25, .12][k], 0);      // 돌진할 때 뒤에 남는 잔상
    if (ghost && fade > .6) for (let k = ghost.n - 1; k >= 0; k--) { const p = ghost.p[k]; put(p[0], p[1], p[2], y - air, [min(1, ghost.c[0]), min(1, ghost.c[1]), min(1, ghost.c[2]), .62], [.5, .34, .21, .11][k], 0); }
    { const u = tA - (A.hit || 0), k = A.name === 'dash' ? .55 * (1 - sm(.4, .667, tA)) : A.name !== 'cast' ? 0 : u < 0 ? .35 + .65 * sm(0, A.hit, tA) : (.7 - u) * 2.4; if (k > .02) glow = [...(!team ? edge === 3 ? [.94, .92, .82] : [1, .62, .14] : A.name === 'cast' && u < 0 ? [1, .24, .09] : FREED[1]), min(.46, k)]; }      // 무장기를 쓰거나 돌진하는 동안 둘레 빛이 세진다(그림판의 motion.js가 주는 glow와 같은 셈. 다만 우리 쪽은 늘 금빛이다: 그림판의 FREED는 거의 흰 테두리가 된다)
    put(x, y, z, y - air, glow[3] > 0 ? glow : EDGE[edge || 0], fade, flash); this.C.disc(x, y - air, z, 1.7 * UNIT, mark[0], mark[1], (1 - .5 * min(1, air)) * fade); return mr;
  }
  // ── 큰 깃발을 든 기수(장수 곁의 한 사람)
  // 몸은 이름 없는 적장을 수수하게 고친 옷(fig-bearer)이고, 병사처럼 그린다: 장수보다 작고 어둡고 둘레 빛이 없고, 화면 앞으로 당기지 않아 깃대가 몸의 앞뒤에 바르게 놓인다. 값은 look.json의 bearer에, 만든 것은 notes/bearer.md에 있다
  async bearers() { const L = this.look.bearer, g = this.gfx; if (!L) return; try { const [body, horse] = await Promise.all([loadFig(g, [L.body, 'rider'], ['body'], [], RIDER), loadFig(g, [L.horse], ['body', 'tack'], [], RIDER)]), o = { cap: 32, tall: SEAT }; this.band = { size: L.size, bright: L.bright, tint: L.tint, on: new Map(), body: this.C.add('기수', body, o), horse: this.C.add('기수의 말', horse, { ...o, horse: true }) }; } catch (e) { console.warn('입체 기수를 만들지 못했어요: ' + e.message); } }
  // 부르는 값과 깃발의 셈은 chars/index.js의 putBanner와 같다. 서 있을 때는 적을 보고, 움직이면 가는 쪽을 본다
  bearer(id, x, y, z, team, yaw, fade = 1) {
    const cs = this.cs, K = this.band, C = this.C, R = cs.right, T = cs.clock, t = team ? 1 : 0, dt = this.dt, open = cs.furl, wet = cs.wet, size = K.size, O = CLIP.off; cs.furl = 1; cs.wet = cs.tone = 0; cs.who = cs.aim = cs.hurtA = undefined; if (!cs.off[id]) return -1;
    const seat = 64 + this.seat(id), i = N + seat, front = yaw ?? (t ? PI : 0), jump = this.move(i, x, z, front, dt); let b = cs.ban.get(id), q = K.on.get(id); if (!b || T - b.at > .6) cs.ban.set(id, b = { x, z, v: 0, t: 0, f: t ? -1 : 1, up: 0, s: fr(id.length * .37 + id.charCodeAt(0) * .113 + id.charCodeAt(id.length - 1) * .071) });
    if (!q || jump) { K.on.set(id, q = { g: 'idle', t: b.s * 4, p: 'idle', pt: 0, m: 0, go: 0, aim: front, lean: .04 }); this.ride.reset(seat, front); this.y0[i] = front; roll(cs.flags, cs.side[t]); }
    // 걸음: 빠르기로 고르고(오르내리지 않게 넘는 곳과 돌아오는 곳을 달리 둔다), 발은 나아간 거리로 놀린다. 장수보다 작은 말이라 같은 빠르기에 발이 더 잦다
    const vx = this.vx[i], vz = this.vz[i], v = hypot(vx, vz), was = q.g, up = (a, c) => v > (['idle', 'walk', 'gallop', 'flee'].indexOf(was) >= c ? a * .84 : a), g = up(.6, 1) ? up(4.9, 2) ? up(9.4, 3) ? 'flee' : 'gallop' : 'walk' : 'idle';
    const f = (vx * cos(this.y0[i]) - vz * sin(this.y0[i])) * SIZE.off / size, rate = n => O[n].stride ? (f < -.4 ? -1 : 1) * max(.35, min(1.8, abs(f) / O[n].stride)) : 1; if (g !== was) { q.p = was; q.pt = q.t; q.m = 1; q.t = O[was].stride && O[g].stride ? fr(q.t / O[was].dur) * O[g].dur : 0; q.g = g; } q.t += dt * rate(g); q.pt += dt * rate(q.p); q.m = max(0, q.m - dt / .24);
    // 뒤로 한두 걸음 물러설 때는 돌아서지 않고 뒷걸음한다. 멈춘 뒤에도 잠깐 있다가 적 쪽으로 돌아선다. go 움직인 지(+), 멈춘 지(-) 흐른 초
    q.go = v > .6 ? max(0, q.go) + dt : min(0, q.go) - dt; const to = Math.atan2(-vz, vx); if (v <= .6) { if (q.go < -.35) q.aim = front; } else if (q.go > 1.1 || v > 4.5 || abs(wrap(to - q.aim)) < 1.9) q.aim = to;
    // 말 돌리기(turn-ride.js)는 선 장수를 비스듬히 세운다(side). 기수는 가던 쪽을 곧게 보다가 다 서면 적 쪽으로 돌면 되므로, 가는 동안에는 늘 걷는 빠르기 위로 일러 준다
    const u = q.go > -.35 ? max(v, 3.3) : v, dx = v > .6 ? vx / v : cos(q.aim), dz = v > .6 ? vz / v : -sin(q.aim), o = this.ride.step(seat, q.aim, dx * u, dz * u, g, dt); if (dt > 0) this.wy[i] += (max(-9, min(9, wrap(o.yaw - this.y0[i]) / dt)) - this.wy[i]) * min(1, dt * 9); yaw = this.y0[i] = o.yaw;
    // 비껴 달리기(sideL, sideR)는 발 디디는 차례가 달리기와 같으므로 기수의 걸음(q.t)으로 놀리고, 기수에게도 말과 같은 만큼 섞는다. 깃대를 쥔 동작(bear:)이 없는 것은 기수에게 섞지 않는다: 장수의 팔이 섞이면 깃대가 튄다
    const man = n => this.clip('man', 'bear:' + n), nag = n => this.clip('horse', 'off:' + n), k = q.m * q.m * (3 - 2 * q.m), side = o.clip && o.clip !== 'back' && nag(o.clip) ? o.clip : '', crab = side.startsWith('side'), st = crab ? fr(q.t / O[g].dur) * nag(side).dur : o.t, mt = side && man(side), tw = o.twist * .35, Q = this.root(yaw, o.lean, o.pitch);
    const S = [[man(g), q.t, 1], [man(q.p), q.pt, k], [mt, st, mt ? crab ? o.hk : o.k : 0]], H = [[nag(g), q.t, 1], [nag(q.p), q.pt, k], [side && nag(side), st, side ? o.hk : 0]];
    // 깃대는 오른손을 지난다. 밑은 등자 언저리다. 가는 쪽으로 조금 눕고(화면에서 옆으로만), 천은 늘 화면 오른쪽으로 날린다. 몸이 카메라 쪽으로 당겨진 만큼 깃대도 당겨, 손가락은 깃대 앞에 다리는 뒤에 놓이게 한다
    const h = this.grip(S, H, tw, Q, x, y, z, size), e = cos(yaw) * R[0] - sin(yaw) * R[1], V = C.U.uView.value; b.at = T; b.x = x; b.z = z; b.v = v; b.f = e < 0 ? -1 : 1; b.up += (1 - b.up) * min(1, cs.dt * 3.2); q.lean += ((g === 'idle' ? .05 : .1) - q.lean) * min(1, dt * 4);
    const tilt = .025 * sin(T * .9 + b.s * 9) + e * q.lean - e * (1 - fade) * 1.2, low = 1.1 * size, n = Math.tan(tilt) * low / this.gfx.U.uStretch.value, D = .17; const F = cs.flags, at = [cs.big(id, t), h[0] - R[0] * n + V.x * D, h[1] - low - (1 - b.up) * 2.4 + V.y * D, h[2] - R[1] * n + V.z * D, y, tilt], j = F.n;
    // 천이 장수를 가리는 동안(open이 1에서 0으로)에는 깃발을 깃대에 감아 든다. 천만 지우면 맨 깃대가 커다란 창처럼 보인다
    F.put(0, ...at, fade, 1, cs.shine[t], b.s); if (open < .985 && F.n > j) furl(F, j, cs.side[t], open, R, V, this.gfx.U.uStretch.value);
    if (!this.seen(x, y + 2, z, 7)) return -1; const w = this.wy[i], bx = -vx - sin(yaw) * w * .4, bz = -vz - cos(yaw) * w * .4, nr = C.row(1, H[0][0], q.t, H[1][0], q.pt, k, H[2][0] || null, st, H[2][2], 1, -1, o.bend, 0, 0, Q, x, y, z, size, b.s), mr = C.row(0, S[0][0], q.t, S[1][0], q.pt, k, S[2][0] || null, st, S[2][2], 1, nr, tw, 0, 0, Q, x, y, z, size, b.s); if (mr < 0) return -1;
    C.put(K.horse, 0, nr, x, y, z, y, size, b.s, wet, bx, 0, bz, 0, K.tint, K.tint[3], NONE, 0, K.bright[1], fade, 0, team); C.put(K.body, 0, mr, x, y, z, y, size, b.s, wet, bx, 0, bz, 0, NONE, 0, NONE, 0, K.bright[0], fade, 0, team); C.disc(x, y, z, 1.25 * UNIT, 0, 0, fade); return mr;
  }
  // 섞은 자세에서 오른손이 쥔 자리(세계). 셰이더의 셈(shade.js의 BLEND와 COMPOSE)을 뼈 몇 개만 그대로 따라간다. S, H [[동작, 초, 섞는 정도] …] 사람과 말
  grip(S, H, tw, Q, x, y, z, size) {
    const M = this.rigs.man, sat = this.C.seat, mix = (rig, b, L) => { const o = rig.at(L[0][0], L[0][1], b, new Float32Array(7)); for (let n = 1; n < L.length; n++) { const [c, t, k] = L[n]; if (!c || k < .002) continue; const g = rig.at(c, t, b, this.g), s = o[0] * g[0] + o[1] * g[1] + o[2] * g[2] + o[3] * g[3] < 0 ? -1 : 1; let l = 0; for (let j = 0; j < 7; j++) { o[j] += (g[j] * (j < 4 ? s : 1) - o[j]) * k; if (j < 4) l += o[j] * o[j]; } l = 1 / Math.sqrt(l); for (let j = 0; j < 4; j++) o[j] *= l; } return o; };
    const A = this.arm ||= ['hip', 'spine', 'spine1', 'chest', 'shoulder_R', 'arm_R', 'forearm_R', 'hand_R', 'weapon_R'].map((n, j, L) => ({ b: M.id[n], w: [0, .25, .5][j] ?? .75, o: j ? M.pos[M.id[n]].map((v, c) => v - M.pos[M.id[L[j - 1]]][c]) : null }));
    const hip = mix(M, A[0].b, S), p = [0, 0, 0]; let q = hip; for (let j = 1; j < A.length; j++) { const d = qrot(q, A[j].o), a = tw * A[j - 1].w, c = cos(a), s = sin(a); p[0] += d[0] * c + d[2] * s; p[1] += d[1]; p[2] += d[2] * c - d[0] * s; if (j < A.length - 1) q = mix(M, A[j].b, S); }
    const s = mix(this.rigs.horse, this.C.seatBone, H), u = qrot(s, [sat[0] + hip[4] + p[0] * RIDER, sat[1] + hip[5] + p[1] * RIDER, sat[2] + hip[6] + p[2] * RIDER]), w = qrot(Q, [u[0] + s[4], u[1] + s[5], u[2] + s[6]]); return [x + w[0] * size, y + w[1] * size * this.C.U.uUp.value, z + w[2] * size];
  }
  // 무기 끝: 휘두르는 동안 날의 밑동(g)과 끝(t)의 세계 좌표. 실제로 그린 자세에서 셈하므로 칼빛이 날을 따라간다
  tip(h, back = 0, out = this.tipOut, left = 0) {
    const L = h.last, E = h.reach[left ? 1 : 0]; if (!L?.lead || !E) return null; const n = L.n, t = L.t - back, hit = L.c.hit; if (t < 0) return null; if (n === 'dash') { /* 내달리는 동안 내내 */ } else if (/^(blow|land)/.test(n)) { if (t > .2) return null; } else if (/^attack|cast/.test(n)) { if (t < hit - .13 || t > hit + .13) return null; } else return null;
    const b = this.rigs.man.id[left ? 'weapon_L' : 'weapon_R'], g = this.where(L, b, E[0], back), p = g && this.where(L, b, E[1], back); if (!p) return null; [out.gx, out.gy, out.gz] = g; [out.tx, out.ty, out.tz] = p; return out;
  }
  // 장수의 뼈 b에 붙은 점 p(쉴 때 자리. 없으면 뼈의 자리)가 back초 전에 놓였던 곳(세계). 쓰지 않는 칼과 화살은 동작이 땅속 60m에 두므로 그때는 null
  where(L, b, p = null, back = 0) {
    const M = this.rigs.man, w = M.at(L.a, L.ta - back, b, this.g); if (w[5] < -5) return null; const s = this.rigs.horse.at(L.na, L.nta - back, this.C.seatBone, this.g2), hp = M.at(L.a, L.ta - back, M.id.hip, this.g3), r = M.pos[b], tw = L.tw * .75, S = this.C.seat; let v = p ? qrot(w, [p[0] - r[0], p[1] - r[1], p[2] - r[2]]) : [0, 0, 0]; v = [v[0] + w[4], v[1] + w[5], v[2] + w[6]];
    if (tw) { const c = cos(tw), q = sin(tw); v = [v[0] * c + v[2] * q, v[1], v[2] * c - v[0] * q]; } v = v.map((q, i) => hp[4 + i] + (q - hp[4 + i]) * RIDER); v = qrot(s, [v[0] + S[0], v[1] + S[1], v[2] + S[2]]); v = qrot(L.q, [v[0] + s[4], v[1] + s[5], v[2] + s[6]]); return [L.x + v[0] * L.s, L.y + v[1] * L.s * GU_UP(this.C), L.z + v[2] * L.s];
  }
  // ── 병사의 화살이 떠나는 곳. 규칙은 쏜 사람을 적지 않으므로, 그 틱에 시위를 놓은 궁병 가운데 화살이 떠난 자리에 가장 가까운 이의 활을 준다. 성벽의 화살(kind 1)은 가장 가까운 성벽 위 궁수의 것. 화면에 없던 사람이면 null(규칙의 자리에서 나간다)
  loosed(r, k) {
    const A = r.arrows, t0 = A.t0[k], tm = A.team[k], kind = A.kind[k]; if (!this.on || kind > 1) return null; let b = -1, bd = kind ? 9 : 2.6, X = A.x0[k], Z = A.z0[k]; const near = i => this.nockT[i] > this.cs.clock - .25;
    if (kind) { (this.wall || []).forEach((w, i) => { const d = abs(w.z - Z); if (d < bd) { bd = d; b = 3900 + i; } }); if (b >= 0 && !near(b)) { const w = this.wall[b - 3900]; return [w.x + cos(w.yaw) * .9, w.y + 2.2, w.z]; } }
    else { if (this.shotAt !== t0 || this.shotR !== r) { this.shotAt = t0; this.shotR = r; this.shooters.length = 0; for (let i = 0; i < r.n; i++) if (r.hitAt[i] === t0 && r.type[i] === 2) this.shooters.push(i); } for (const i of this.shooters) if (r.team[i] === tm) { const d = hypot(r.x[i] + r.fx[i] * .7 - X, r.z[i] + r.fz[i] * .7 - Z); if (d < bd) { bd = d; b = i; } } }
    return b >= 0 && near(b) ? [this.nockP[b * 3], this.nockP[b * 3 + 1], this.nockP[b * 3 + 2]] : null;
  }
}
const GU_UP = C => C.U.uUp.value;
