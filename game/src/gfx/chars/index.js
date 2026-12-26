// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 사람과 말 전체를 그리는 곳. 모두 옆모습 그림(그림판)을 세워 그린다. 쓰는 법:
//   const cs = await CharSystem.create(gfx, { officers: ['guanyu'] });
//   await cs.muster(0, { ...FACTIONS.liu, faction: 'liu', officers: ['guanyu'] });   한 편의 색과 병사 그림판, 장수, 깃발을 마련한다(싸움을 열 때)
//   매 프레임:  cs.begin();  cs.put(...); cs.putMounted(...); cs.putOfficer(...); cs.putBanner(...);  cs.end();   그다음 gfx.render(dt)
// 종류 번호는 cs.kinds { sword, spear, bow, flag(작은 깃발을 든 병사), rider(=cav), horse, drummer, rsword rspear rbow(말 탄 칼잡이, 창병, 궁병) }. 장수는 이름(id)으로 부른다. 동작 번호는 cs.clip(종류, 이름).i, 시간 t는 초.
// 부르기 바로 전에 정해 두는 값(그 한 번에만 듣는다): cs.air 땅에서 뜬 높이, cs.furl 깃발이 보이는 정도(0~1), cs.tint와 cs.glow [r, g, b, 세기], cs.mark [우리 쪽 표시, 적 표시], cs.edge 장수를 두르는 가는 선(1 내 장수, 2 적장, 3 우리 편 다른 장수)
// y는 땅 높이 + 뜬 높이다. flip은 보는 쪽(+1 오른쪽, -1 왼쪽, 그 사이는 돌아서는 중). 주지 않으면 yaw와 카메라로 정한다
import * as THREE from 'three';
import { GU } from '../paint.js';
import { Sheets } from './sheets.js';
import { Batch } from './figure.js';
import { LIST, CLIP, FALLBACK, CAST, leads, newPose, pose, jolt } from './motion.js';
import { Flags, BIG, SQUARE, PENNANT, TALL } from './flags.js';
import { who, ride, soldier } from './who.js';
import { dress, lookKey } from './gear.js';
import { OFFICER, HAN } from '../../data/officers.js';
import { FACTIONS } from '../../data/world.js';

// 키(m). 사람의 크기를 바꿀 때는 이 한 줄만 고친다: 발밑 그늘, 작은 깃발, 이름표의 높이, 물에 잠기는 깊이(battleview.js)가 모두 여기서 나온다. 장수의 큰 깃발만 멀리서도 보이게 제 크기를 지킨다
export const MAXI = 2400, CASTT = CAST, TALLNESS = { foot: 2.1, cav: 3, off: 4 }, UNIT = TALLNESS.foot / 2.5;
const KIND = ['sword', 'spear', 'bow', 'flag', 'cav', 'horse', 'drummer', 'rsword', 'rspear', 'rbow'], SETS = ['sword', 'spear', 'bow', 'sword', 'cav', 'horse', 'sword', 'cav', 'cav', 'cav'], ART = ['sword', 'spear', 'bow', 'sword', 'cavalry', null, 'sword', 'cavalry', 'cavalry', 'cavalry'], ARMS = ['sword', 'spear', 'bow', 'cavalry'];
const NONE = [0, 0, 0, 0], ZERO = [0, 0], OLD = [.42, .36, .3], GOLD = [[1, .62, .14], [1, .24, .09]], FREED = [[1, .76, .34], [1, .27, .13]], EDGE = [NONE, [1, .6, .1, .3], [1, .1, .05, .3], [.86, .84, .74, .3]], fr = v => v - Math.floor(v), look = k => k === 'cavalry' ? 'horse' : 'foot';
const vivid = hex => { const c = new THREE.Color(hex), q = c.getHSL({}); return c.setHSL(q.h, Math.min(.88, q.s), Math.min(.72, Math.max(.13, q.l * 1.02 + .015))); };   // 그림의 붉은 천을 물들이는 색

// ── 사람 그림에 덧입히는 셈. figure.js의 셰이더 글은 그대로 두고 여기서 몇 줄을 끼워 넣는다
//   병사: 몸 둘레의 짙은 테와 발치의 그늘, 여덟 가지 말빛. 겹쳐 선 사람들이 한 덩어리가 되지 않고 한 사람씩 갈려 보인다
//   모두: 물에 잠긴 몸. 물에 닿은 자리가 물결치는 선으로 풀리고, 그 아래는 물빛에 묻힌다
//   밝기 한 칸(iMisc.x)의 아래 세 비트에 말빛 번호를, 편(iMisc.w)의 아래 일곱 비트에 잠긴 깊이(0~2.6m)를 싣는다
const DEEP = 2.6, COATS = /* glsl */`const vec3 COAT[8]=vec3[8](vec3(.30,.125,.055),vec3(.155,.07,.036),vec3(.42,.215,.095),vec3(.085,.062,.052),vec3(.235,.095,.045),vec3(.36,.30,.235),vec3(.12,.085,.062),vec3(.50,.32,.17));`;
function finish(b) {
  const m = b.mesh[0].material, man = !b.officer, cav = man && b.sheet.kind === 'horse', put = (k, a, c) => { if (!m[k].includes(a)) { console.warn('사람 셰이더에 끼워 넣을 자리가 없어요: ' + a.slice(0, 40)); return; } m[k] = m[k].replace(a, () => c); };
  put('vertexShader', 'vMisc=iMisc; }', `vMisc=iMisc; float q8=floor(iMisc.x*255.+.5),w8=floor(iMisc.w*255.+.5); vMisc.w=step(127.5,w8); vSea=vec4(l.y*uStretch-mod(w8,128.)/127.*${DEEP.toFixed(1)},mod(w8,128.),iPos.x+l.x,iPos.z); vCoat=mod(q8,8.); vMisc.x=(q8-vCoat)/255.; }`);
  put('vertexShader', 'varying vec3 vLit;', 'varying vec4 vSea; flat varying float vCoat; varying vec3 vLit;');
  if (!man) put('vertexShader', 'vec3 p=w+normalize(cameraPosition-w)*.9;', 'vec3 p=w+normalize(cameraPosition-w)*(mod(floor(iMisc.w*255.+.5),128.)>.5?.2:.9);');      // 물속에서는 물낯이 장수의 다리를 가리게 덜 당긴다
  put('fragmentShader', 'void main(){ vec3 uv=legs(vUv);', `varying vec4 vSea; flat varying float vCoat; ${cav ? COATS : ''}
void main(){ vec3 uv=legs(vUv);`);
  put('fragmentShader', 'if(vMisc.y<.985)', `${man ? 'float far=clamp((fwidth(vUp)-.008)/.018,0.,1.); a=max(a,smoothstep(.10,.30,texture(uMap,uv,mix(2.15,1.35,far)).a)*mix(.96,.80,far)*step(.04,vMisc.y));      // 짙은 테: 흐린 그림 한 장으로 몸을 조금 부풀린다. 멀면 가늘게' : ''}
  float dive=0.; if(vSea.y>.5){ dive=vSea.x+(texture(uNoise,vec2(vSea.z*.21+uTime*.05,vSea.w*.21)).r-.5)*.34+.045*sin(vSea.z*3.4+uTime*3.1); a*=smoothstep(-.62,-.10,dive); }
  if(vMisc.y<.985)`);
  if (man) {
    put('fragmentShader', 'c*=.82+.42*vMisc.x;', `${cav ? 'float hide=(1.-m)*smoothstep(.84,.60,vUp)*smoothstep(.10,.30,S+.12); c=mix(c,COAT[int(vCoat+.5)]*(dot(c,vec3(.3,.55,.15))*5.2+.02),hide*.62);      // 말빛' : ''}
  c*=mix(${cav ? '.50' : '.58'},1.09,smoothstep(.02,${cav ? '.60' : '.66'},vUp)); c*=.72+.62*vMisc.x;`);
    put('fragmentShader', 'gl_FragColor=vec4(col,a);', 'col=mix((team*.16+vec3(.012,.008,.006))*(.35+vLit),col,body); gl_FragColor=vec4(col,a);');
  }
  put('fragmentShader', 'gl_FragColor=vec4(col,a);', `if(vSea.y>.5){ float L=dot(uAmbTop,vec3(.3,.55,.15))*1.1+dot(uSunCol,vec3(.3,.55,.15))*.42, line=smoothstep(.13,.05,abs(dive-.05)); col=mix(col,vec3(.10,.24,.34)*L,smoothstep(.34,-.06,dive)*.82); col=mix(col,vec3(.86,.95,1.)*L,line*(.35+.5*texture(uNoise,vec2(vSea.z*.5-uTime*.11,uTime*.06)).g)); } gl_FragColor=vec4(col,a);`);
  m.needsUpdate = true; return b;
}
const TROOP = ['刀', '槍', '弓', '騎'];      // 부대마다 하나씩 드는 병종 깃발의 글자(이름표의 도장과 같다)

export class CharSystem {
  static async create(gfx, { officers = [], lazy = false } = {}) {      // lazy: 3D 모델(body/index.js)이 맡을 것이므로 그림판은 필요할 때까지 읽지 않는다
    const s = new CharSystem(gfx); s.lazy = lazy; await Promise.all([s.sheets.open(), s.flags.fonts()]); if (!lazy) await Promise.all(ARMS.map(k => s.sheets.load('u-' + k, look(k))));
    await s.muster(0, { ...FACTIONS.liu, faction: 'liu' }); await s.muster(1, { ...FACTIONS.cao, faction: 'cao' }); for (const id of officers) await s.addOfficer(id); return s;
  }
  constructor(gfx) {
    this.gfx = gfx; this.sheets = new Sheets(gfx); this.flags = new Flags(gfx, UNIT); this.kinds = Object.fromEntries(KIND.map((k, i) => [k, i])); this.kinds.rider = this.kinds.cav; this.team = [new THREE.Color(), new THREE.Color()]; this.side = [{}, {}]; this.art = [[], []]; this.batch = new Map(); this.off = {}; this.ban = new Map(); this.lazy = false; this.spare = () => true;      // spare(병종, 편)이나 spare(장수): 3D 모델이 있어 그림판을 건너뛰어도 되는가. body/index.js가 정한다
    this.a = newPose(); this.b = newPose(); this.edge = 0; this.air = 0; this.furl = 1; this.jh = 9; this.pitch = 0; this.tone = 0; this.wet = 0; this.arm = -1; this.ghost = null; this.tint = this.glow = NONE; this.mark = ZERO; this.shine = [0, 0]; this.clock = 0; this.last = performance.now(); this.dt = .016; this.right = [1, 0]; this.out = { gx: 0, gy: 0, gz: 0, tx: 0, ty: 0, tz: 0 };
  }
  // ── 마련하기
  batchOf(sheet, cap, officer) { let b = this.batch.get(sheet.name); if (!b) this.batch.set(sheet.name, b = finish(new Batch(this.gfx, sheet, cap, this.team, officer && ride(sheet.name)))); return b; }
  // 한 편을 부른다. c: 세력(FACTIONS의 한 줄) + { faction, officers }
  async muster(t, c) {
    await this.flags.fonts(); if (!t) this.flags.room(30); this.setTeam(t, c); const F = this.side[t];
    await Promise.all(ARMS.map(async k => { if (this.lazy && await this.spare(k, t) && this.lazy) ART.forEach((a, i) => { if (a === k) this.art[t][i] = null; }); else await this.plate(k, t); }));
    F.small = [0, SQUARE, PENNANT, TALL].map(k => k && this.flags.design(k, F, F.flag)); F.arms = TROOP.map(q => this.flags.design(SQUARE, F, q)); for (const id of c.officers || []) { await this.addOfficer(id, c.gear?.[id]); this.big(id, t); }
  }
  async plate(k, t) { const s = await this.sheets.load(soldier(k, this.side[t].faction, n => this.sheets.has(n)), look(k)); ART.forEach((a, i) => { if (a === k) this.art[t][i] = this.batchOf(s, MAXI); }); }
  setTeam(t, c) { const F = this.side[t] = { color: c.color || c.main, dark: c.dark, light: c.light, ink: c.ink, flag: c.flag || '將', faction: c.faction }; const q = vivid(F.color), h = q.getHSL({}); if (this.fall && h.h > .04 && h.h < .13) q.setHSL(h.h + .022, 1, .47); this.team[t].copy(q); }   // fall: 가을 단풍과 누런 땅에 주황 천이 묻히지 않게 밝은 금빛으로
  big(id, t) { const o = this.off[id], F = this.side[t]; if (!o) return 0; if (o.flagT !== F) { o.flagT = F; o.flag = this.flags.design(BIG, F, F.flag, OFFICER[id]?.name || ''); o.crest = this.flags.design(SQUARE, F, HAN[id] || F.flag); } return o.flag; }
  // 장수의 그림판을 읽는다. 이미 있으면 바로 끝난다. gear { weapon, horse }는 지닌 보물로 바뀐 모습(gear.js의 wear)
  async addOfficer(id, gear = null) { let o = this.off[id]; const key = lookKey(gear); if (o && o.look === key) return o.promise; if (o) { await o.promise; this.trim(Object.keys(this.off).filter(q => q !== id)); } o = this.off[id] = { id, look: key, gear, thin: false }; o.promise = (async () => { if (this.lazy && await this.spare(id) && this.lazy) o.thin = true; else await this.sew(o); return o; })(); return o.promise; }      // thin: 3D 모델이 그리므로 그림판이 없다(batch와 sheet가 비어 있다)
  async sew(o) { const w = who(o.id, n => this.sheets.has(n)), sewn = o.gear && await dress(this.sheets, w, o.gear, ride(w.sheet)), s = sewn || await this.sheets.load(w.sheet, 'horse'); if (sewn) w.tint = null; o.batch = this.batchOf(s, 24, true); o.sheet = s; o.tint = w.tint || NONE; o.k = w.tint ? 1 : 0; o.thin = false; }
  // 건너뛴 그림판을 마저 읽는다: F2로 그림판을 볼 때와 3D를 열지 못했을 때
  async fill() { this.lazy = false; await Promise.all([...[0, 1].flatMap(t => this.side[t].faction ? ARMS.filter(k => !this.art[t][ART.indexOf(k)]).map(k => this.plate(k, t)) : []), ...Object.values(this.off).map(async o => { await o.promise; if (o.thin) await this.sew(o); })]); }
  // 이 싸움에 없는 장수의 그림을 치워 그래픽 기억을 아낀다(keep에 적힌 장수는 남긴다)
  trim(keep) { const K = new Set(keep); for (const [id, o] of Object.entries(this.off)) if (!K.has(id) && (o.sheet || o.thin)) { delete this.off[id]; this.ban.delete(id); if (!o.sheet || Object.values(this.off).some(q => q.sheet === o.sheet)) continue; this.batch.get(o.sheet.name)?.dispose(); this.batch.delete(o.sheet.name); this.sheets.drop(o.sheet.name); } }

  kindOf(kind) { return typeof kind === 'number' ? kind : this.kinds[kind] ?? -1; }
  // 동작 찾기. 반환 { i 번호, dur, loop, hit 맞는 순간(초), stride 자연스러운 땅 속도(m/s) }. 없으면 비슷한 동작, 그것도 없으면 null
  clip(kind, name) { const T = CLIP[typeof kind === 'string' && kind.startsWith('o:') ? 'off' : SETS[this.kindOf(kind)] || (this.off[kind] ? 'off' : '')]; if (!T) return null; for (let i = 0; i < 6 && name; i++, name = FALLBACK[name]) if (T[name]) return T[name]; return null; }

  // ── 매 프레임
  // 카메라가 멀어질수록 병종 깃발을 키우는 배수
  get flagK() { const c = this.gfx.camera.position, f = this.gfx.focus, d = f ? Math.hypot(c.x - f.x, c.y - f.y, c.z - f.z) : 70; return 1.3 + .62 * Math.max(0, Math.min(1, (d - 74) / 58)); }
  begin() { const n = performance.now(), e = this.gfx.camera.matrixWorld.elements, l = Math.hypot(e[0], e[2]) || 1; this.dt = Math.min(.1, (n - this.last) / 1000); this.last = n; this.clock += this.dt; this.right[0] = e[0] / l; this.right[1] = e[2] / l; for (const b of this.batch.values()) b.n = 0; this.flags.begin(); }
  end() { for (const b of this.batch.values()) b.flush(); this.flags.end(); }
  facing(yaw, flip) { if (flip === undefined) return Math.cos(yaw) * this.right[0] - Math.sin(yaw) * this.right[1] < 0 ? -1 : 1; return Math.abs(flip) < .62 ? flip < 0 ? -.62 : .62 : flip; }      // 돌아서는 동안에도 종이처럼 얇아지지 않는다
  // 한 사람. K 묶음, H 키. 앞 동작 B가 남아 있으면 기울기와 밀림만 이어 붙이고 칸은 섞지 않는다
  // 바로 다음에 그릴 사람이 방금 맞았다: h 맞은 뒤 지난 시간(초), p 세기, s 힘이 화면에서 뻗은 쪽(-1~1)
  hurt(h, p, s) { this.jh = h; this.jp = p; this.js = s; }
  // 이번에 그리지 않기로 한 사람: 그를 위해 정해 둔 값을 버려, 다음에 그릴 사람에게 옮겨 가지 않게 한다
  unseen() { this.jh = 9; this.pitch = this.tone = this.wet = this.air = this.edge = this.spin = 0; this.furl = 1; this.arm = -1; this.ghost = null; this.tint = this.glow = NONE; this.mark = ZERO; this.who = this.aim = this.hurtA = undefined; }
  draw(K, H, x, y, z, flip, A, tA, B, tB, mix, team, flash, fade, r0, r1, r2, bright, foot, contact, tint, tk) {
    const f = flip < 0 ? -1 : 1, S = K.sheet, o = pose(this.a, A, tA, f, H, S, r0, r1, r2, this.clock); if (this.jh < 9) { jolt(o, this.jh, this.jp, this.js, H < 2.7, K.officer || H > 3.7); this.jh = 9; } let { lean, dx, up } = o; lean += this.pitch * f; this.pitch = 0; if (mix > .02 && B) { const p = pose(this.b, B, tB, f, H, S, r0, r1, r2, this.clock); lean += (p.lean - lean) * mix; dx += (p.dx - dx) * mix; up += (p.up - up) * mix; }
    const h = H * o.grow, R = this.right, air = this.air, G = this.glow, T = this.tint, M = this.mark, own = o.glow > 0; let tr = tint, k = tk; if (T[3] > 0) { tr = T; k = T[3]; } else if (o.old > 0 && !K.officer) { tr = OLD; k = .34 * o.old; } this.air = 0; this.tint = this.glow = NONE; this.mark = ZERO;
    const i = K.put(x + R[0] * dx, y + up, z + R[1] * dx + r2 * .02, o.cell + o.leg * .89, flip * o.mir * h, o.sy * h, lean, y - air, tr, k, own ? (o.free ? FREED : GOLD)[team ? 1 : 0] : G, own ? Math.min(.46, o.glow) : G[3], 0, fade, flash, team, M[0], M[1], contact * (1 - .5 * Math.min(1, air)), foot);
    if (i >= 0) { const v = Math.max(0, Math.min(1, bright * o.dim * (1 - .42 * o.old))), w = this.wet - up - air > .02 ? Math.max(1, Math.min(127, Math.round((this.wet - up - air) / DEEP * 127))) : 0; K.B[i * 16 + 8] = Math.min(248, Math.round(v * 255) & 248) | (r0 * 8 & 7); K.B[i * 16 + 11] = (team ? 128 : 0) | w; } this.wet = this.tone = 0; return i;
  }
  put(kind, x, y, z, yaw, scale, clipA, tA, clipB, tB, mix, team, flash, fade, seed, flip) {
    const q = this.kindOf(kind), K = this.art[team ? 1 : 0][q], A = LIST[clipA]; if (!K || !A) return -1; const s = seed > 1 ? seed / 255 : seed, r0 = fr(s * 97.31), r1 = fr(s * 53.17 + .37), r2 = fr(s * 193.7 + .71), cav = q === this.kinds.cav || q > 6, f = this.facing(yaw, flip);
    if (q === this.kinds.flag) { const air = this.air; this.flag(x, y, z, team, f, s, A, tA, fade); this.air = air; } return this.draw(K, (cav ? TALLNESS.cav : TALLNESS.foot) * scale * (.94 + .12 * r0), x, y, z, f, A, tA, LIST[clipB], tB, mix, team, flash, fade, r0, r1, r2, .42 + .16 * r1 + .24 * this.tone, (cav ? 1.2 : .52) * UNIT, 1, NONE, 0);
  }
  // 말 탄 병사. 말 동작은 따로 준다. 공격이나 맞음처럼 사람이 이끄는 동작이 아니면 말의 걸음을 보인다
  putMounted(kind, horse, x, y, z, yaw, scale, clipA, tA, clipB, tB, mix, hClip, hT, team, flash, fade, seed, hClipB, hTB, hMix, flip) {
    const h = LIST[hClip], g = LIST[hClipB], moving = h && h.name !== 'idle' && h.name !== 'fall', calm = c => !leads(c) || moving && (c.name === 'ready' || c.name === 'brace'); let a = clipA, ta = tA, b = clipB, tb = tB, m = mix;
    if (h && h.name !== 'fall' && calm(LIST[clipA])) { a = hClip; ta = hT; if (!(m > 0) && hMix > 0 && g) { b = hClipB; tb = hTB; m = hMix; } } if (m === mix && h && h.name !== 'fall' && calm(LIST[clipB])) { b = hClip; tb = hT; } return this.put(kind, x, y, z, yaw, scale, a, ta, b, tb, m, team, flash, fade, seed, flip);
  }
  // 장수(언제나 말을 탄다). 말 동작은 이름이고 horseB는 바로 앞의 말 동작, hMix는 그것이 남은 정도(1→0)
  putOfficer(id, x, y, z, yaw, scale, clipA, tA, clipB, tB, mix, horseA, hT, horseB, hMix, team, flash, fade, hTB = hT, flip) {
    const o = this.off[id]; if (!o?.batch) return -1; const O = CLIP.off, horse = n => O[n] || O.idle; let A = LIST[clipA], B = LIST[clipB]; const calm = !leads(A); if (calm) { A = horse(horseA); tA = hT; } if (B && !leads(B)) { B = horse(horseB || horseA); tB = hTB; } if (calm && !(mix > 0) && hMix > 0) { B = horse(horseB); tB = hTB; mix = hMix; }
    const f = this.facing(yaw, flip), H = TALLNESS.off * scale, R = this.right, { air, tint: T, mark: M, glow: G, jh, wet } = this; this.jh = 9; o.x = x; o.y = y; o.z = z; o.f = f < 0 ? -1 : 1; o.H = H; o.c = A; o.t = tA;
    if (A.name === 'dash' && fade > .9 && tA < .6) for (let i = 3; i > 0; i--) { this.air = air; this.wet = wet; this.tint = NONE; this.mark = ZERO; this.glow = team ? [1, .36, .2, .5] : [1, .86, .55, .5]; this.draw(o.batch, H, x - R[0] * o.f * i * 1.5, y, z - R[1] * o.f * i * 1.5 - .03 * i, f, A, tA, null, 0, 0, team, 0, [0, .42, .25, .12][i], .5, .5, 0, .6, 0, 0, o.tint, o.k); }   // 돌진할 때 뒤에 남는 잔상
    const Q = this.ghost, pit = this.pitch; this.ghost = null; if (Q && fade > .6) for (let i = Q.n - 1; i >= 0; i--) { const p = Q.p[i]; this.air = air; this.wet = wet; this.pitch = pit; this.tint = NONE; this.mark = ZERO; this.glow = [Math.min(1, Q.c[0]), Math.min(1, Q.c[1]), Math.min(1, Q.c[2]), .62]; this.draw(o.batch, H, p[0], p[1], p[2] - .03 * (i + 1), f, A, tA, null, 0, 0, team, 0, [.5, .34, .21, .11][i], .5, .5, 0, .62, 0, 0, o.tint, o.k); }   // 무장기로 내달리거나 뛰어오를 때 지나온 자리에 남는 잔상(gfx/moveview.js가 cs.ghost를 정한다)
    this.pitch = pit; this.air = air; this.tint = T; this.mark = M; this.glow = G[3] > 0 ? G : EDGE[this.edge]; this.edge = 0; this.jh = jh; this.wet = wet; return this.draw(o.batch, H, x, y, z, f, A, tA, B, tB, mix, team, flash, fade, .5, .5, 1, .84, 1.7 * UNIT, 1, o.tint, o.k);
  }
  // ── 깃발
  // 부대 안의 작은 깃발. 씨앗으로 모양을 고른다. A와 t는 든 사람의 동작과 그 시간(쓰러지면 깃발도 넘어간다). id를 주면 네모 깃발에 그 장수의 성씨를 쓴다
  flag(x, y, z, team, f, seed, A, t = 0, fade = 1, id = null) {
    const F = this.side[team ? 1 : 0], air = this.air, open = this.furl, r = fr(seed * 41.3 + .13), k = r < .46 ? SQUARE : r < .74 ? PENNANT : TALL, n = A?.name || '', d = f < 0 ? -1 : 1, R = this.right, dx = d * .32 * UNIT; this.air = 0; this.furl = 1; const arm = this.arm; this.arm = -1; if (!F.small) return;
    const down = /^(die|down|fall|thrown)/.test(n) ? Math.min(1, t / .45) : 0, run = n === 'run' || n === 'flee' || n === 'gallop' ? .15 : n === 'walk' ? .07 : 0; if (down) fade *= 1 - Math.max(0, Math.min(1, (t - .8) / .4));
    const lead = arm >= 0 && F.arms, kk = lead ? SQUARE : k === SQUARE ? PENNANT : k; this.flags.put(kk, lead ? F.arms[arm] : kk === SQUARE && id && this.off[id]?.flagT === F ? this.off[id].crest : F.small[kk], x + R[0] * dx, y + (A?.set === 'cav' ? .9 * UNIT : 0), z + R[1] * dx + .06, y - air, d * (.05 + run) + .03 * Math.sin(this.clock * 2 + seed * 40) - d * 1.5 * down * down, fade * open, 1, this.shine[team ? 1 : 0], seed, lead ? this.flagK : 1);
  }
  // 장수의 큰 깃발(세력 글자와 장수 이름)과 그것을 든 기수. 부르는 자리가 움직이면 알아서 뛰고, 멈추면 선다. 처음 나올 때 깃발이 솟아오른다
  putBanner(id, x, y, z, team, yaw, fade = 1) {
    const o = this.off[id], open = this.furl; this.furl = 1; if (!o?.batch) return -1; let b = this.ban.get(id); const dt = this.dt, R = this.right, T = CLIP.cav, t = team ? 1 : 0; if (!b || this.clock - b.at > .6) this.ban.set(id, b = { x, z, v: 0, t: 0, f: t ? -1 : 1, up: 0, s: fr(id.length * .37 + id.charCodeAt(0) * .113 + id.charCodeAt(id.length - 1) * .071) });
    const d = Math.hypot(x - b.x, z - b.z); if (d > 12) b.v = 0; else if (dt > .001) b.v += (Math.min(16, d / dt) - b.v) * Math.min(1, dt * 8); b.at = this.clock; const go = b.v > .6, want = go ? Math.sign((x - b.x) * R[0] + (z - b.z) * R[1]) || b.f : yaw === undefined ? t ? -1 : 1 : Math.cos(yaw) < 0 ? -1 : 1;
    b.f += (want - b.f) * Math.min(1, dt * 12); b.x = x; b.z = z; const fast = b.v > 4.6; b.t += dt * (fast ? Math.max(.7, Math.min(1.7, b.v / 6)) : go ? Math.max(.5, Math.min(1.5, b.v / 3.3)) : 1); b.up += (1 - b.up) * Math.min(1, dt * 3.2); const s = b.f < 0 ? -1 : 1;
    this.flags.put(BIG, this.big(id, t), x + R[0] * s * .42, y + 1.05 - (1 - b.up) * 2.4, z + R[1] * s * .42 + .05, y, .025 * Math.sin(this.clock * .9 + b.s * 9) + s * (go ? .1 : 0) - s * (1 - fade) * 1.2, fade * open, 1, this.shine[t], b.s); return this.put(this.kinds.cav, x, y, z, 0, 1.02, fast ? T.gallop.i : go ? T.walk.i : T.idle.i, b.t, 0, 0, 0, t, 0, fade, b.s, b.f);
  }
  // ── 무기 끝. 휘두르는 동안 손잡이 쪽(g)과 날 끝(t)의 세계 좌표. 그림은 한 번에 바뀌지만 칼빛은 뒤에서 앞으로 둥글게 이어지게 셈한다. 휘두르는 때가 아니면 null. back은 몇 초 전의 자리
  tip(id, back = 0, out = this.out) {
    const o = this.off[id], c = o?.c; if (!c) return null; const n = c.name, t = o.t - back; if (n === 'dash') return this.arc(o, out, -.1); if (/^(blow|land)/.test(n)) { const u = Math.min(1, (t + .05) / .13); if (t < 0 || t > .16) return null; const over = n !== 'blow1' && n !== 'blow3', a = over ? 2.3 : n === 'blow3' ? .5 : -1.3, b = over ? -.75 : n === 'blow3' ? -.1 : 1.1; return this.arc(o, out, a + (b - a) * u * (2 - u)); } if (!/^attack|cast/.test(n)) return null;
    const last = n === 'attack3' && t > .45, chop = n === 'attack2' || last, u = (t - c.hit - (last ? .37 : 0) + .1) / .15; if (u < 0 || u > 1.25) return null; const q = Math.min(1, u), h = o.sheet.hand, a0 = chop ? 2 : 2.5, a1 = chop ? -.8 : Math.atan2(h[1] - .62, h[0] - .06); return this.arc(o, out, a0 + (a1 - a0) * q * q * (3 - 2 * q));
  }
  arc(o, out, a) { const { H, f } = o, R = this.right, st = GU.uStretch.value, h = o.sheet.hand, L = Math.max(.6, Math.hypot(h[0] - .06, h[1] - .62)) * H, x = f * .06 * H, y = .62 * H, c = Math.cos(a) * f, s = Math.sin(a), at = (r, k) => { out[k + 'x'] = o.x + R[0] * (x + c * r); out[k + 'y'] = o.y + (y + s * r) * st; out[k + 'z'] = o.z + R[1] * (x + c * r) + .08; }; at(.45 * L, 'g'); at(L, 't'); return out; }
}
