// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 음악 만드는 틀: 악보 글 읽기, 박자와 빠르기, 악기 줄기(stem)마다 음량 맞추기, 잔향, 이음매 없는 반복, 마무리.
// 들어 볼 수 없으니 섞는 비율을 귀 대신 측정으로 정한다: 줄기마다 연주하는 동안의 음량(LUFS)을 재서 목표에 맞춘다.
import * as D from './dsp.mjs';
import * as O from './orchestra.mjs'; import { saveMap } from './sampler.mjs';
const { SR, TAU, sec, db, clamp, lerp, smooth, midi, rng } = D;
const LIST = (await import('../../src/audio/manifest.js').catch(() => ({}))).MUSIC || {}, SLIP = sec(.02);

// ── 악보 글 ── "D4:2 A4:1.5~ [D3,A3]:4 r:1 |"  음:박 뒤에 붙이는 표시
//  ~ 앞 음과 이어서   ! 세게   ? 여리게   g+2 꾸밈음(반음)   s-2 미끄러져 들어가기(반음)   t 떨어 내기(요지, 트레몰로)   o 옥타브 겹치기   w 눌러 떨기   m 짧게 한 번 굴리기   h 맑은 배음   . 짧게 끊기
const num = s => s.includes('/') ? s.split('/').reduce((a, b) => a / b) : +s;
export function read(str, { bar = 4, at = 0, up = 0, v = .7, name = '' } = {}) {
  const out = []; let b = at, inBar = 0, bars = 0;
  for (const tok of str.trim().split(/\s+/)) {
    if (tok === '|') { if (Math.abs(inBar - bar) > 1e-6) throw new Error(`${name} ${bars + 1}번째 마디 길이 ${inBar}`); inBar = 0; bars++; continue; }
    const m = /^(r|[A-G][#b]?-?\d|\[[^\]]+\]):([\d./]+?)((?:~|!|\?|t|o|w|m|h|\.(?!\d)|g[+-]\d+|s[+-]\d+)*)$/.exec(tok); if (!m) throw new Error(`${name} 읽을 수 없음: ${tok}`);
    const d = num(m[2]), f = m[3]; if (m[1] !== 'r') { const ps = m[1][0] === '[' ? m[1].slice(1, -1).split(',') : [m[1]]; for (const p of ps) { const n = { b, d, p: midi(p) + up, v: v + (f.includes('!') ? .14 : 0) - (f.includes('?') ? .16 : 0) }; if (f.includes('~')) n.tg = false; const g = /g([+-]\d+)/.exec(f), s = /s([+-]\d+)/.exec(f); if (g) n.gr = +g[1]; if (s) n.sl = +s[1]; for (const c of 'towmh') if (f.replace(/[gs][+-]\d+/g, '').includes(c)) n[c] = 1; if (/\.$|\.[~!?towmhgs]/.test(f)) n.st = 1; if (ps.length > 1) n.ch = 1; out.push(n); } }
    b += d; inBar += d;
  }
  if (inBar > 1e-6 && Math.abs(inBar - bar) > 1e-6) throw new Error(`${name} 마지막 마디 길이 ${inBar}`); return Object.assign(out, { end: b });
}
// 화음 글: "Dm:4 C:2 Bb:2 |" → 밑음, 구성음(번호). 5 = 셋째 음 없이, 2 = 둘째 음 넣기, 4 = 넷째 음
const CH = { '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7, 12], 2: [0, 2, 7], 4: [0, 5, 7], m7: [0, 3, 7, 10], b2: [0, 1, 7], b5: [0, 6, 12] };
export function harmony(str, bar = 4, at = 0) { const o = []; let b = at; for (const tok of str.trim().split(/\s+/)) { if (tok === '|') continue; const m = /^([A-G][#b]?)(m7|m|5|2|4|b2|b5)?(?:\/([A-G][#b]?))?(?::([\d.]+))?$/.exec(tok); if (!m) throw new Error('화음: ' + tok); const d = m[4] ? +m[4] : bar, root = midi(m[1] + '2'); o.push({ b, d, root, bass: m[3] ? midi(m[3] + '2') : root, set: CH[m[2] || ''], n: tok }); b += d; } return o; }
// 화음에서 k번째 음(0 = 밑음, 구성음을 위로 이어 센다)
export const tone = (c, k, base = 36) => { const s = c.set.filter(x => x < 12), n = s.length, o = Math.floor(k / n); let r = c.root; while (r < base) r += 12; while (r >= base + 12) r -= 12; return r + s[((k % n) + n) % n] + 12 * o; };

export class Score {
  // tempo: [[박, 빠르기 배율]...]를 곧은 선으로 잇는다. once: 반복하지 않는 짧은 곡
  constructor(name, { bpm, bar = 4, bars, tempo = [], once = false, tail = 8, hall, scale = [0, 3, 5, 7, 10], tonic = 2, seed = 1 }) {
    Object.assign(this, { name, bpm, bar, bars, once, tail, scale, tonic }); this.r = rng(`${name}/${seed}`); this.beats = bars * bar; const G = 48, N = this.beats * G, pts = tempo.length ? tempo : [[0, 1]], f = b => { let i = 0; while (i < pts.length - 1 && b >= pts[i + 1][0]) i++; const p = pts[i], q = pts[i + 1]; return !q || b < p[0] ? p[1] : lerp(p[1], q[1], smooth((b - p[0]) / (q[0] - p[0]))); };
    const c = new Float64Array(N + 1); for (let i = 0; i < N; i++) c[i + 1] = c[i] + 60 / bpm / f((i + .5) / G) / G; const L = Math.round(c[N] * SR) / SR, k = L / c[N]; this.L = L; this.c = c; this.k = k; this.G = G; this.n = sec(L + tail); this.last = 60 / bpm / f(this.beats - .01);
    this.dry = new D.Bus(this); this.send = new D.Bus(this); this.hall = hall || HALL; this.log = []; this.stems = []; this.audit = !!process.env.AUDIT; if (process.env.ONLY) this.only = new RegExp(process.env.ONLY);
  }
  T(b) { const x = b * this.G, N = this.c.length - 1; if (x >= N) return this.L + (b - this.beats) * this.last; if (x <= 0) return b * 60 / this.bpm; const i = Math.floor(x); return this.k * (this.c[i] + (this.c[i + 1] - this.c[i]) * (x - i)); }
  at(bar, beat = 0) { return bar * this.bar + beat; }
  notes(str, o = {}) { return read(str, { bar: this.bar, name: this.name, ...o, at: (o.at || 0) * this.bar }); }
  chords(str, at = 0) { return harmony(str, this.bar, at * this.bar); }
  // 음계에서 이웃한 음
  near(p, k = 1) { const set = this.scale.map(s => (s + this.tonic) % 12); let q = p, left = Math.abs(k); const d = Math.sign(k); while (left) { q += d; if (set.includes(((q % 12) + 12) % 12)) left--; } return q; }
  // 줄기 하나를 그려서 섞는다. lufs: 이 줄기가 울리는 동안의 음량, verb: 잔향 보내기(dB)
  stem(name, { lufs = -24, verb = -8, hp, lp, eq = [], comp, pan = 0, room = 1, width }, draw) {
    if (this.only && !this.only.test(name)) return this;
    const t0 = Date.now(), B = new D.Bus(this); B.score = this; B.name = name; B.r = rng(`${this.name}/${name}`); B.list = []; draw(B); B.each(x => { if (hp) D.hp(x, hp); if (lp) D.lp(x, lp); for (const [f, g, q = 1] of eq) D.pk(x, f, q, g); });
    if (pan) { const a = (pan + 1) * Math.PI / 4, l = Math.cos(a) * Math.SQRT2, r = Math.sin(a) * Math.SQRT2; D.mul(B.L, l); D.mul(B.R, r); } if (width !== undefined) for (let i = 0; i < this.n; i++) { const m = (B.L[i] + B.R[i]) / 2, s = (B.L[i] - B.R[i]) / 2 * width; B.L[i] = m + s; B.R[i] = m - s; } if (comp) D.comp(B.st, comp);
    const is = D.lufs(B.st); if (is < -80) throw new Error(name + ' 소리가 없음'); const g = db(lufs - is), w = g * db(verb) * room; D.add(this.dry.L, B.L, 0, g); D.add(this.dry.R, B.R, 0, g); D.add(this.send.L, B.L, 0, w); D.add(this.send.R, B.R, 0, w);
    for (const q of B.list) this.log.push({ stem: name, ...q }); this.stems.push({ name, lufs, gain: +(lufs - is).toFixed(1), lr: this.audit ? +(20 * Math.log10(D.rms(B.L) / D.rms(B.R))).toFixed(1) : 0, curve: this.audit ? D.loudness(B.st, .4, .2).map(v => v + lufs - is) : 0, ms: Date.now() - t0 }); return this;
  }
  // 섞기 마무리: 잔향 → 이음매 접기 → 대역 고르기 → 눌러 주기 → 음량
  finish({ lufs = -20, bal = MIX, eqMax = 3, comp = { th: -24, ratio: 1.7, knee: 10, att: .03, rel: .35 }, ceil = -3, pre = 7 } = {}) {
    const P = this.dry; { const { L, R } = this.send, ir = this.hall, a = D.convolve(L, ir, this.n), b = D.convolve(R, ir.r || [ir[1], ir[0]], this.n); for (let i = 0; i < this.n; i++) { P.L[i] += (a[0][i] + b[0][i]) * .7071; P.R[i] += (a[1][i] + b[1][i]) * .7071; } }
    saveMap(); const N = sec(this.L); let st, loop = null;
    if (this.once) { st = P.st.map(c => D.fade(D.copy(c), .002, 1.2)); let e = this.n; const pk = Math.max(D.peak(st[0]), D.peak(st[1])); while (e > SR && Math.max(D.rms(st[0], e - 480, e), D.rms(st[1], e - 480, e)) < pk * .0008) e -= 480; st = st.map(c => D.fade(c.slice(0, e), 0, .3)); }
    else { const X = sec(pre), len = N + X + sec(.3); st = P.st.map(c => { const o = new Float32Array(len + SLIP); for (let k = 0; k < len; k++) { const j = k % N; o[k + SLIP] = c[j] + (j + N < c.length ? c[j + N] * (k < X ? smooth(k / X) : 1) : 0); } D.fade(o.subarray(SLIP), .004, 0); return o; }); loop = [X / SR, (X + N) / SR]; }
    st.forEach(c => { D.hp(c, 32); D.fade(c, .004, 0); }); const mono = new Float32Array(st[0].length); for (let i = 0; i < mono.length; i++) mono[i] = (st[0][i] + st[1][i]) / 2; const eq = tilt(mono, bal, eqMax); st.forEach(c => eq.apply(c)); { const d = clamp(D.lufs([st[0]]) - D.lufs([st[1]]), -3, 3); D.mul(st[0], db(-d / 2)); D.mul(st[1], db(d / 2)); } // 좌우가 한쪽으로 기울지 않게
    return this.out(st, { lufs, comp, ceil, loop, eq });
  }
  // 반복 자리는 목록(manifest.js)에 적힌 그대로 쓴다. 그 자리에서 파형이 잔잔하게 이어지도록 곡 전체를 20ms 안에서 늦춘다.
  // slips: 좋은 순서로 늘어놓은 늦출 길이(표본 수). musicbake.mjs가 ogg로 담아 보고 이 가운데서 고른다
  slip(st, loop) {
    const A = Math.round((LIST[this.name]?.loop?.[0] ?? loop[0]) * SR), len = st[0].length - SLIP, l = []; for (let s = 0; s < SLIP; s++) { const q = SLIP - s + A; let w = 0; for (const c of st) { let m = 1e-6; for (let i = q - 480; i < q; i++) m += Math.abs(c[i] - c[i - 1]) / 480; for (let i = q - 3; i <= q + 3; i++) w = Math.max(w, Math.abs(c[i] - c[i - 1]) / m); } l.push([w, s]); }
    l.sort((x, y) => x[0] - y[0]); this.slips = []; for (const [, s] of l) if (this.slips.every(q => Math.abs(q - s) > 12)) this.slips.push(s); this.cut = s => st.map(c => c.slice(SLIP - s, SLIP - s + len)); return this.cut(this.slips[0]);
  }
  out(st, { lufs, comp, ceil, loop, eq }) { const l0 = D.lufs(st); st.forEach(c => D.mul(c, db(lufs - l0))); if (comp) D.comp(st, comp); for (let k = 0; k < 2; k++) { const g = db(lufs - D.lufs(st)); st.forEach(c => D.mul(c, g)); } const pk = D.toDb(Math.max(D.peak(st[0]), D.peak(st[1]))); D.limit(st, db(ceil), .005, .15); if (loop) st = this.slip(st, loop); else st.forEach(c => D.fade(c, .001, .1)); return { st, loop, bpm: this.bpm, once: this.once, log: this.log, score: this, info: `${(st[0].length / SR).toFixed(1)}초 봉우리 ${pk.toFixed(1)} 이퀄라이저 ${eq.gain.join(',')} | ${this.stems.map(s => `${s.name} ${s.gain}`).join(', ')}` }; }
}
// 큰 울림(제목, 지도)과 싸움터 울림
export const HALL = D.room({ t60: [[125, 2.7], [500, 2.6], [2000, 1.9], [6000, .8]], pre: .026, size: .075, er: .35, seed: 31, width: 1 });
export const WAR = D.room({ t60: [[125, 1.7], [500, 1.7], [2000, 1.25], [6000, .55]], pre: .016, size: .06, er: .5, seed: 32, width: .95 });
// 음악 전체의 대역 비율 목표(%, K 가중)
export const MIX = [10, 20, 30, 22, 10, 7, 1, .1], MIXWAR = [23, 22, 24, 18, 8, 4.5, .7, .1];
// 여섯 자리 이퀄라이저를 목표 비율 쪽으로 조금만 움직인다. 높은 쪽은 거의 올리지 않는다(녹음의 바탕 잡음이 드러나고, 게임이 음악의 높은 쪽을 4 dB 더 올려서 튼다)
const HIGH = [1.5, 1];
function tilt(x, want, max) {
  const F = [[75, 'ls'], [190, 'pk'], [460, 'pk'], [1050, 'pk'], [1900, 'pk'], [3600, 'pk'], [7500, 'hs']], g = F.map(() => 0), sp = D.spectrum(x, 12288), n = sp.length, co = () => F.map(([f, t], i) => D.bq(t, f, t === 'pk' ? .9 : .7071, g[i]));
  for (let k = 0; k < 14; k++) { const c = co(), y = sp.map((v, i) => i ? c.reduce((s, q) => s * D.gain2(q, i * SR / (n * 2)), v) : 0), { pct } = D.share(y); for (let i = 0; i < 7; i++) { const p = i === 6 ? pct[6] + pct[7] : pct[i], w = i === 6 ? want[6] + want[7] : want[i]; g[i] = clamp(g[i] + 4 * Math.log10(w / Math.max(p, .05)), -max, i > 4 ? HIGH[i - 5] : max); } }
  return { gain: g.map(v => +v.toFixed(1)), apply: y => { co().forEach((c, i) => { if (Math.abs(g[i]) > .05) D.run(y, c); }); return y; } };
}

// ── 연주 ── 줄기 버스 B에 음 목록을 녹음 악기(orchestra.mjs)로 낸다. dyn: [[박, 배율]...] 세기의 흐름
const curve = (pts, b) => { if (!pts) return 1; let i = 0; while (i < pts.length - 1 && b >= pts[i + 1][0]) i++; const p = pts[i], q = pts[i + 1]; return !q || b <= p[0] ? p[1] : lerp(p[1], q[1], (b - p[0]) / (q[0] - p[0])); };
const jit = (r, s) => clamp(r.gauss(s), -s * 2.2, s * 2.2);
// 사람의 박자: 줄기마다 조금 앞서거나 처지는 버릇이 두어 박에 걸쳐 천천히 바뀐다. 음마다 따로 흔드는 것보다 이쪽이 사람 같다
const lean = (B, b) => { const w = B.lean ||= Array.from({ length: 64 }, () => B.r.gauss(1)), x = b / 2.7, i = Math.floor(x); return lerp(w[i & 63], w[(i + 1) & 63], smooth(x - i)); };
const place = (B, n, o) => { const S = B.score, r = B.r, v = clamp(n.v * curve(o.dyn, n.b) * (1 + jit(r, o.hv ?? .05) + lean(B, n.b + 40) * .035), .05, 1); return { t: Math.max(0, S.T(n.b) + lean(B, n.b) * (o.lean ?? .005) + jit(r, o.ht ?? .005) + (o.lag || 0)), d: S.T(n.b + n.d) - S.T(n.b), v }; };
const note = (B, n, v) => B.list.push({ b: n.b, d: n.d, p: n.p, v });
const spread = (o, p) => clamp((o.pan || 0) + (p - (o.mid || 62)) / 24 * (o.wide ?? .16), -.9, .9);
// 줄을 눌러 내는 소리: s-2 아래에서 밀어 올리기, w 눌러 떨기(누르면 높아지기만 하므로 위로만 떤다)
const bendOf = (n, r, d) => { const s = n.sl, w = n.w, t0 = r.range(.045, .085), t1 = Math.min(.24, d * .45) * r.range(.85, 1.2), dep = r.range(24, 38), rate = r.range(4.4, 5.4), a = s ? t0 + t1 : r.range(.14, .22); if (!s && !w) return null; return t => (s ? s * 100 * (1 - smooth((t - t0) / t1)) : 0) + (w && t > a ? dep * smooth((t - a) / .3) * Math.exp(-(t - a) / 1.3) * (.5 - .5 * Math.cos(TAU * rate * (t - a) * (1 + .06 * (t - a)))) : 0); };
// 뜯는 악기(쟁 zheng, 고금 qin, 비파 pipa). ring: 음 길이보다 더 울리게 두는 시간
export function pluck(B, kind, list, o = {}) {
  const r = B.r, S = B.score, rate = kind === 'pipa' ? 12.4 : 10.5, ev = []; let last = -9, k = 0;
  for (const n of list) {
    const { t, d, v } = place(B, n, o), ring = o.ring ?? 1.2, len = n.st ? Math.min(d, .16) + .1 : Math.max(.25, d + ring); k = n.ch && Math.abs(n.b - last) < 1e-6 ? k + 1 : 0; last = n.b; const t0 = t + k * (o.strum ?? .018) * r.range(.7, 1.3), pan = spread(kind === 'qin' ? { wide: 0, ...o } : o, n.p); note(B, n, v);
    const put = (p, at, vel, L, x) => ev.push({ p, t: Math.max(0, at), v: clamp(vel, .04, 1), len: L, pan, soft: o.soft || 0, ...x });
    if (n.gr) put(n.p + n.gr, t0 - r.range(.06, .085), v * .62, .3);
    if (n.t && kind === 'zheng' && d > .7 && n.p > 50 && n.p < 82) { put(n.p, t0, v * 1.05, d + ring); put(n.p, t0, v * .9, d, { trem: d }); }
    else if (n.t) { const cnt = Math.max(3, Math.round(d * rate * r.range(.95, 1.05))), st = d / cnt, five = r.int(0, 4); let off = 0; for (let i = 0; i < cnt; i++) { const u = (i + 1) / cnt; off = off * .5 + jit(r, .0065); put(n.p, t0 + i * st + (i ? off : 0), v * (.5 + .42 * Math.sin(Math.PI * Math.min(1, u) ** .8)) * (i ? r.range(.8, 1.06) * ((i + five) % 5 ? 1 : 1.14) : 1.15), i === cnt - 1 ? st + ring : st * 1.4); } }
    else put(n.p, t0, v, len, kind === 'qin' && n.h ? { harm: 1 } : { bend: bendOf(n, r, d) });
    if (n.o) put(n.p - 12, t0 - r.range(.006, .018), v * .74, len);
    if (n.m) { const q = S.near(n.p, 1); put(q, t0 + r.range(.08, .095), v * .5, .2); put(n.p, t0 + r.range(.165, .185), v * .62, len); }
  }
  // 같은 줄을 다시 뜯으면 앞 소리는 멎는다
  ev.sort((a, b) => a.t - b.t); const next = new Map(); for (let i = ev.length - 1; i >= 0; i--) { const e = ev[i], q = Math.round(e.p), t = next.get(q); if (e.trem) continue; if (t !== undefined && t < e.t + e.len) { e.len = Math.max(.035, t - e.t + .012); e.damp = .02; } next.set(q, e.t); }
  for (const e of ev) if (e.trem) O.tremble(B, { ...e, d: e.trem }); else O.pluck(B, kind, e);
}
// 쟁의 긁기: 음계를 타고 b0~b1 박 동안 훑는다. 빠르기가 살짝 출렁이고 끝 음이 도드라진다
export function gliss(B, b0, b1, p0, p1, v0, v1, o = {}) { const S = B.score, r = B.r, ps = [], d = Math.sign(p1 - p0); let p = p0; while ((p1 - p) * d >= 0) { ps.push(p); p = S.near(p, d); } const t0 = S.T(b0), t1 = S.T(b1), w = r() * TAU; ps.forEach((q, i) => { const u = i / (ps.length - 1 || 1), t = lerp(t0, t1, clamp(Math.pow(u, o.pow ?? .85) + .02 * Math.sin(Math.PI * u) * Math.sin(u * 7 + w), 0, 1)) + jit(r, .004); O.pluck(B, 'zheng', { p: q, t: Math.max(0, t), v: lerp(v0, v1, u) * r.range(.82, 1.08), len: o.ring ?? 1.3, pan: spread(o, q), soft: .35, damp: .4 }); }); B.list.push({ b: b0, d: b1 - b0, p: p0, p1, v: v1 }); }
// 부는 악기와 켜는 악기: 음 목록 전체를 한 줄로 잇는다
export function wind(B, kind, list, o = {}) {
  const S = B.score, ns = []; for (const n of list) { const { t, d, v } = place(B, n, { ht: .008, hv: .035, lean: .008, ...o }); note(B, n, v); const a = { t, d, p: n.p, v, tie: n.tg === false || !!o.slur && !(n.v > (o.hard ?? 9)) }; if (n.st) a.d = Math.min(d, .13); if (n.gr) a.gr = n.gr; if (n.sl) a.sl = n.sl; if (n.t && d > .35) a.trill = S.near(n.p, 1); else if (n.m && d > .25) a.mord = S.near(n.p, 1); ns.push(a); }
  // 이어 부는 음은 앞 음의 끝에 딱 붙이고, 새로 부는 음 앞에는 짧은 틈을 둔다
  ns.sort((a, b) => a.t - b.t); for (let i = 1; i < ns.length; i++) { const a = ns[i], q = ns[i - 1], g = a.t - (q.t + q.d); if (a.tie && Math.abs(g) < .25) q.d = Math.max(.04, a.t - q.t); else { a.tie = false; q.d = Math.max(.05, Math.min(q.d, a.t - q.t - Math.min(o.gap ?? .04, q.d * .3))); } }
  O.line(B, kind, ns, { pan: o.pan || 0, g: o.g ?? 1, vibMul: o.vib ?? 1 });
}
// 합주: 현악(strings), 금관(brass), 생황(sheng), 숨결 바탕(air: 여린 호른과 현)
const PLAY = { strings: O.strings, brass: O.brass, sheng: O.sheng, air: O.air };
export function group(B, kind, list, o = {}) { for (const n of list) { const { t, d, v } = place(B, n, { ht: .005, hv: .03, ...o }), v0 = curve(o.dyn, n.b) || 1; note(B, n, v); const a = { p: n.p, t, d: Math.max(.06, d * (o.len ?? 1)), v, pan: o.panOf ? o.panOf(n.p) : o.pan || 0, ...o.x }; for (const k of ['w', 'n', 'dark', 'bite']) if (o[k] !== undefined) a[k] = o[k]; if (o.dyn && n.d > 2) a.flow = u => curve(o.dyn, n.b + n.d * u) / v0; if (kind === 'strings') a.art = n.st ? 'stac' : n.t ? 'trem' : o.art || 'long'; else if (n.st) a.short = 1; PLAY[kind](B, a); } }
// 화음을 길게 깔기. vo = 구성음 번호 목록(첫 화음의 자리). 다음 화음부터는 성부마다 가장 가까운 구성음으로 옮겨 가고, 같은 음이 이어지면 끊지 않고 당긴다
export function pad(B, kind, chords, o = {}) {
  const list = []; let prev = null; const V = o.vo || [0, 1, 2], base = o.base ?? 48, use = chords.filter(c => (o.from === undefined || c.b >= o.from) && (o.to === undefined || c.b < o.to)); const first = use.length ? V.map(k => tone(use[0], k, base)) : [], mid = first.reduce((s, p) => s + p, 0) / (first.length || 1);
  for (const c of use) { if (prev && c.b - prev.e > .01) prev = null; const want = V.map(k => tone(c, k, base)); let ps = want; if (prev && o.lead !== 0) ps = lead(prev.ps, want, c, mid); prev = { ps, e: c.b + c.d }; const all = new Set(ps); if (o.bass) all.add(c.bass + (o.bass === 1 ? 0 : 12)); for (const p of all) { const q = list.findLast(x => x.p === p && Math.abs(x.b + x.d - c.b) < .01); if (q && q.d + c.d <= (o.hold ?? 8)) q.d += c.d; else list.push({ b: c.b, d: c.d, p, v: o.v ?? .5 }); } } group(B, kind, list, o);
}
// 성부 옮기기: 움직임이 작고, 화음의 음을 빠뜨리지 않고, 첫 자리에서 너무 떠내려가지 않는 조합을 고른다
function lead(from, want, c, mid) { const n = want.length, set = [...new Set(want.map(p => p % 12))], lo = Math.min(...from, ...want) - 2, hi = Math.max(...from, ...want) + 2, pool = []; for (let p = lo; p <= hi; p++) if (set.includes(p % 12)) pool.push(p); let best = want, bc = 1e9; const a = [...from].sort((x, y) => x - y), pick = []; const go = i => { if (pick.length === n) { let s = 0; for (let k = 0; k < n; k++) { const m = Math.abs(pick[k] - (a[k] ?? pick[k])); s += m + (m > 4 ? (m - 4) * 1.5 : 0); if (k) { const g = pick[k] - pick[k - 1]; s += g < 3 ? 2.5 : g > 9 ? (g - 9) * .8 : 0; } } s += set.filter(q => !pick.some(p => p % 12 === q)).length * 5 + Math.abs(pick.reduce((x, y) => x + y, 0) / n - mid) * .7; if (s < bc) { bc = s; best = [...pick]; } return; } for (let j = i; j < pool.length; j++) { pick.push(pool[j]); go(j + 1); pick.pop(); } }; if (pool.length >= n) go(0); return best; }

// ── 북과 쇠 ── 층과 녹음을 고르는 일은 orchestra.mjs가 한다. g 배율, crew 함께 치는 사람 수
export function hit(B, kind, b, v, o = {}) { const S = B.score, r = B.r, t = Math.max(0, S.T(b) + lean(B, b) * .0025 + jit(r, o.ht ?? .003) + (o.lag || 0)); O.drum(B, kind, t, clamp(v * (1 + jit(r, .05)), .05, 1), { pan: o.pan || 0, g: o.g ?? 1, crew: o.crew || 0 }); B.list.push({ b, d: .1, drum: kind, v }); }
// 칸 글: 한 마디를 고르게 나눈 칸마다 0~9 세기, '.'은 쉼, 'r'은 다음 소리까지 굴리기
// 되풀이할 때마다 여린 타격을 조금 빼거나 보태고(loose), fill 마디마다 마지막 박을 다르게 채운다
const FILL = { 16: ['6.66', '66.6', '4466', '6.67', '4.66', '5666'], 12: ['6.6', '666', '456', '46.'] };
export function beat(B, kind, str, o = {}) {
  const S = B.score, r = B.r, bars = str.replace(/\s+/g, '').split('|').filter(Boolean), loose = o.loose ?? (kind === 'dagu' ? .05 : .11); let bar = o.at || 0; const tot = (o.times || 1) * bars.length;
  for (let k = 0; k < tot; k++, bar++) {
    let s = bars[k % bars.length]; const st = S.bar / s.length, again = k >= bars.length; if (o.fill && (k + 1) % o.fill === 0 && FILL[s.length] && (again || o.fill <= 4)) { const f = r.pick(FILL[s.length]); s = s.slice(0, s.length - f.length) + f; }
    [...s].forEach((c, i) => {
      const b = bar * S.bar + i * st, lv = q => clamp(q / 9 * (o.v ?? 1) * curve(o.dyn, b), .05, 1); if (c === '.') { if (again && r.chance(loose * .45) && s[i + 1] && s[i + 1] !== '.' && kind !== 'block' && kind !== 'cym') hit(B, kind, b, lv(r.range(1.6, 2.6)), { ...o, crew: 0 }); return; }
      if (c === 'r') { let j = i + 1; while (j < s.length && s[j] === '.') j++; roll(B, kind, b, bar * S.bar + j * st, .35, .75, o); return; } if (again && +c <= 4 && r.chance(loose)) return; hit(B, kind, b, lv(+c * (again ? r.range(.9, 1.07) : 1)), o);
    });
  }
}
export function roll(B, kind, b0, b1, v0, v1, o = {}) { const S = B.score, r = B.r, t0 = S.T(b0), t1 = S.T(b1), n = Math.max(2, Math.round((t1 - t0) * (o.rate || 13))); for (let i = 0; i < n; i++) { const u = i / n; hit(B, kind, b0 + (b1 - b0) * u, clamp(lerp(v0, v1, u ** 1.4) * (i & 1 ? .86 : 1) * r.range(.92, 1.06), .05, 1), { ...o, crew: 0, ht: .005 }); } }
// 심벌이 부풀어 오르기: b1 박에서 가장 크다
export function swell(B, b0, b1, v = .6, o = {}) { const S = B.score; O.swell(B, S.T(b0), S.T(b1), v, { pan: o.pan || 0, dark: o.dark ?? .5, hang: o.hang ?? 1.6 }); B.list.push({ b: b0, d: b1 - b0, drum: 'swell', v }); }
// 팀파니: 음 이름으로 친다. 'D2:1 r:1 A2:2t' 처럼 쓰고 t는 굴리기
export function timp(B, list, o = {}) { const S = B.score; for (const n of list) { const { t, d, v } = place(B, n, { ht: .003, hv: .05, lean: .0025, ...o }); note(B, n, v); if (n.t) O.timpRoll(B, n.p, t, t + d, v * .35, v, { pan: o.pan || 0 }); else O.timp(B, n.p, t, v, { pan: o.pan || 0, len: o.len ?? Math.max(1.2, d + .9) }); } }
// 작은 종 하나
export function bell(B, b, p, v, pan = 0) { O.bell(B, p, Math.max(0, B.score.T(b) + jit(B.r, .005)), v, pan); B.list.push({ b, d: 1, p, v }); }
// 화음마다 같은 꼴로 음을 펼친다. pat: [박, 구성음 번호, 길이, 세기][]  번호가 'b'면 밑음(두 옥타브째), 'B'면 그 아래
export function figure(chords, pat, { base = 48, v = .6, span = 4, from = -1, to = 1e9 } = {}) { const o = []; for (const c of chords) { if (c.b < from || c.b >= to) continue; for (let s = 0; s < c.d - 1e-6; s += span) for (const [q, k, d, w = 1] of pat) { if (s + q >= c.d - 1e-6) continue; const p = k === 'b' ? c.bass : k === 'B' ? c.bass - 12 : k === 'a' ? c.bass + 12 : tone(c, k, base); o.push({ b: c.b + s + q, d: Math.min(d, c.d - s - q + (k === 'b' || k === 'B' ? 0 : .5)), p, v: v * w }); } } return o; }
export { D };
