// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 악단: 어떤 녹음에 어떤 악기를 맡길지 정하고, 음 하나와 가락 한 줄을 사람이 연주하듯 낸다. 녹음은 모두 CC0(VCSL, VSCO 2 CE)이다.
// 쟁 = 단짜인(베트남의 열여섯 줄 쟁), 고금 = 하프의 낮은 줄에 단짜인을 얇게, 비파 = 스트럼스틱(손으로 뜯는 쇠줄 류트), 해금 = 독주 바이올린, 퉁소·가로피리 = 플루트,
// 생황 = 하모니카(같은 떨림판 악기), 현악 = 바이올린·비올라·첼로 합주와 콘트라베이스, 금관 = 호른·트롬본·튜바, 북과 쇠와 나무 = 큰북·민속북·톰·팀파니·틀북·심벌·징·모루·나무토막
import * as D from './dsp.mjs'; import * as S from './sampler.mjs';
const { SR, TAU, sec, db, clamp, lerp, smooth } = D;
const once = f => { let v; return () => v ||= f(); };
const VC = 'VCSL/', VS = 'VSCO/', ST = VS + 'Strings/', ZT = VC + 'Chordophones/Zithers/Dan Tranh/', MB = VC + 'Membranophones/Struck Membranophones/', ID = VC + 'Idiophones/Struck Idiophones/', b = (dir, pick, kind, oct) => once(() => S.bank(dir, pick, kind, oct));
export const BANK = {
  tranhSoft: b(ZT + 'Normal', /_mf_1/, 'hit', 12), tranhHard: b(ZT + 'Normal', /_ff_1/, 'hit', 12), tranhTrem: b(ZT + 'Tremolo', /./, 'sus', 12), harp: b(ST + 'Harp', /^KSHarp/, 'hit', 0),
  luteSoft: b(VC + 'Chordophones/Composite Chordophones/Strumstick/Finger', /_vl2_/, 'hit', 12), luteHard: b(VC + 'Chordophones/Composite Chordophones/Strumstick/Finger', /_vl3_/, 'hit', 12),
  flute: b(VS + 'Woodwinds/Flute/expvib', /./, 'sus', 12), fluteStac: b(VS + 'Woodwinds/Flute/stac', /./, 'hit', 12), violin: b(ST + 'Solo Violin/Arco Vib', /_f\./, 'sus', 0), violinSoft: b(ST + 'Solo Violin/Arco Vib', /_p\./, 'sus', 0),
  reed: b(VC + 'Aerophones/Free Aerophones/Harmonica-Hohner-Special20-C/Sustains/Soft', /./, 'sus', 12),
  violins: b(ST + 'Violin Section/susVib', /_v1/, 'sus', 12), violinsLoud: b(ST + 'Violin Section/susVib', /_v2/, 'sus', 12), violas: b(ST + 'Viola Section/susvib', /./, 'sus', 12), cellos: b(ST + 'Cello Section/susvib', /_v1/, 'sus', 12), cellosLoud: b(ST + 'Cello Section/susvib', /_v3/, 'sus', 12), basses: b(ST + 'Solo Contrabass/SusVib', /./, 'sus', 12),
  violinsShort: b(ST + 'Violin Section/Spic', /./, 'hit', 12), violasShort: b(ST + 'Viola Section/spic', /./, 'hit', 12), cellosShort: b(ST + 'Cello Section/spic', /./, 'hit', 12), bassesShort: b(ST + 'Solo Contrabass/Spic', /^(?!BKCtbss_Spic_[CD]1_v3_rr1)/, 'hit', 12), violinsTrem: b(ST + 'Violin Section/Trem', /./, 'sus', 12), violasTrem: b(ST + 'Viola Section/trem', /_v2_/, 'sus', 12),
  horn: b(VS + 'Brass/F Horn/sus', /./, 'sus', 12), hornShort: b(VS + 'Brass/F Horn/stac', /./, 'hit', 12), trumpet: b(VS + 'Brass/Trumpet/sus', /./, 'sus', 12), bone: b(VS + 'Brass/Tenor Trombone/sus', /./, 'sus', 12), boneShort: b(VS + 'Brass/Tenor Trombone/stac', /^(?!tenortbn_stac_F1_v4_rr2)/, 'hit', 12), tuba: b(VS + 'Brass/Tuba/sus', /./, 'sus', 12),
};
const mem = (B, k) => (B.mem ||= {})[k] ||= {};
const both = (st, f) => { for (const x of st) f(x); return st; };

// ── 뜯는 악기 ── kind: zheng 쟁, qin 고금, pipa 비파. bend(t)=센트, harm 맑은 배음(범음), damp 손으로 막는 시간(초)
const ring = (len, damp) => t => t < 0 ? 0 : t > len ? 0 : t > len - damp ? smooth((len - t) / damp) : 1;
function string(list, B, r, { p, len, bend, damp = .2, tune = 0, m }) { const z = S.choose(list, p, r, m), src = S.cook(z), n = sec(Math.min(len, (z.dur - z.on) / 2 ** ((p - z.p) / 12)) + .01), d = p - z.p + tune, k = S.sink(z), rate = 2 ** (d / 12), b = k.b - Math.min(12, k.b * .12); return S.pour(src, Math.max(0, z.on - .003), bend || k.b ? t => d - (k.b ? k.a + b * Math.exp(-Math.max(.035, t * rate - .003) / k.tau) : 0) / 100 + (bend ? bend(t) / 100 : 0) : d, ring(n / SR - .01, Math.min(damp, len * .5)), n); }
export function pluck(B, kind, { p, t, len, v, pan = 0, bend, harm, damp = .22, soft = 0 }) {
  const r = B.r, tune = r.gauss(.02), amp = v ** 1.15; let st;
  if (kind === 'zheng') { const hard = v + r.gauss(.05) - soft * .15 > .58; st = string(BANK[hard ? 'tranhHard' : 'tranhSoft'](), B, r, { p, len, bend, damp, tune, m: mem(B, 'zheng') }); both(st, x => { D.hs(x, 3000, lerp(-8, hard ? -1.5 : 1.5, clamp(v, 0, 1)) - soft * 3); if (len > 1) dim(x, 2600); }); S.seat(B, st, t, amp, pan, .7); return; }
  if (kind === 'pipa') { const hard = v + r.gauss(.06) > .62; st = string(BANK[hard ? 'luteHard' : 'luteSoft'](), B, r, { p, len, bend, damp: Math.min(damp, .14), tune, m: mem(B, 'pipa') }); both(st, x => { D.hs(x, 2600, lerp(-9, -2.5, clamp(v, 0, 1))); D.lp(x, 10500, .6); }); S.seat(B, st, t, amp, pan, .6); return; }
  // 고금: 하프의 낮은 줄을 몸으로 삼고, 손톱이 쇠줄에 닿는 맛은 단짜인을 어둡게 눌러 얇게 겹친다
  st = string(BANK.harp(), B, r, { p, len, bend, damp: Math.max(damp, .3), tune, m: mem(B, 'qin') }); if (harm) { both(st, x => { D.lp(x, D.mtof(p) * 2.6, .6); }); S.seat(B, st, t, amp * .9, pan, .7); const c = string(BANK.tranhSoft(), B, r, { p, len, damp: .4, tune, m: mem(B, 'qinh') }); both(c, x => { D.lp(x, D.mtof(p) * 2.2, .6); D.fade(x, .006, 0); }); S.seat(B, c, t, amp * .6, pan, .5); return; }
  both(st, x => dim(x, 1800)); S.seat(B, st, t, amp, pan, .7);
  const q = string(BANK[v > .62 ? 'tranhHard' : 'tranhSoft'](), B, r, { p, len, bend, damp: Math.max(damp, .3), tune: tune - .015, m: mem(B, 'qin2') }); both(q, x => { D.lp(x, lerp(1500, 3200, clamp(v, 0, 1)), .6); dim(x, 1500); }); S.seat(B, q, t + .001, amp * (p < 44 ? .3 : .5), pan, .5);
}
// 쟁의 떨어 내기(요지): 손가락으로 빠르게 떨어 낸 진짜 녹음을 첫 음에 이어 붙인다. 가운데로 갈수록 자랐다가 준다
export function tremble(B, { p, t, d, v, pan = 0, soft = 0 }) { const r = B.r, z = S.choose(BANK.tranhTrem(), p, r, mem(B, 'zhengT'), { reach: 4 }), dp = p - z.p + r.gauss(.02), len = d + .26, from = z.on + .1 + r() * .3, src = S.long(z, from + len * 2 ** (dp / 12) + .1, .2, 1 + r.int(0, 2)), st = S.pour(src, from, dp, x => smooth(x / .12) * smooth((len - x) / .26) * (.6 + .5 * Math.sin(Math.PI * clamp(x / d, 0, 1) ** .8)), sec(len)); both(st, x => D.hs(x, 3000, lerp(-8, -1.5, clamp(v, 0, 1)) - soft * 3)); S.seat(B, st, t + .02, v ** 1.15 * 1.2, pan, .7); }
// 소리가 사그라지며 어두워지게 한다. 녹음의 바탕 잡음이 꼬리에서 드러나는 것도 막는다.
function dim(x, f, t0 = .5, t1 = 2.2) { const a = sec(t0), e = sec(t1); if (x.length <= a) return x; const y = D.lp(D.copy(x), f, .6); for (let i = a; i < x.length; i++) { const k = smooth((i - a) / (e - a)); x[i] += (y[i] - x[i]) * k; } return x; }

// ── 가락 한 줄 ── 부는 악기와 활로 켜는 독주. 잇는 음은 두 녹음을 겹치되 둘 다 같은 음높이 길을 따라가게 해서 진짜로 미끄러지는 것처럼 들린다.
// xf 겹치는 시간, glide 이어서 옮겨 가는 시간, rel 끝나는 시간, vib [빠르기, 깊이(센트), 시작, 자라는 시간, 세기의 흔들림], scoop 첫머리에 아래에서 올라오는 센트, tone [여릴 때, 셀 때]의 밝기(Hz)
const LINE = {
  xiao: { list: () => BANK.flute(), xf: .05, glide: .034, rel: .12, vib: [4.7, 11, .45, .7, .09], scoop: 24, drift: 4, tone: [1900, 8000], wide: .5, roam: .3 },
  dizi: { list: () => BANK.flute(), short: () => BANK.fluteStac(), xf: .034, glide: .02, rel: .08, vib: [5.3, 12, .28, .45, .08], scoop: 16, drift: 3, tone: [3600, 14000], wide: .5, roam: .3 },
  erhu: { list: v => v < .52 ? BANK.violinSoft() : BANK.violin(), xf: .075, glide: .07, rel: .15, vib: [5.5, 5, .22, .4, .03], scoop: 30, drift: 5, tone: [2300, 8200], wide: .45, eq: [[1150, 2.5, .9], [3400, -3, .8]] },
  violins: { list: v => v < .5 ? BANK.violins() : BANK.violinsLoud(), xf: .07, glide: .045, rel: .22, vib: [5.5, 0, .22, .4, 0], scoop: 8, drift: 3, tone: [2200, 9500], wide: .95 },
  cellos: { list: () => BANK.cellos(), xf: .08, glide: .05, rel: .24, vib: [5, 0, .22, .4, 0], scoop: 8, drift: 3, tone: [1300, 6500], wide: .95 },
};
// ns: [{t, d, p, v, tie 앞 음에서 잇기, gr 꾸밈음, sl 미끄러져 들어오기(반음), trill 번갈아 낼 음, mord 한 번 굴릴 음}] 돌려주는 값은 [L,R]과 시작 시각
export function line(B, kind, ns, o = {}) {
  const r = B.r, c = { ...LINE[kind], ...o }, dt = S.BL / SR, end = Math.max(...ns.map(a => a.t + a.d)) + 1, m = Math.ceil(end / dt) + 4, pc = new Float32Array(m), ac = new Float32Array(m);
  // 악구: 쉼이 있으면 새로 숨을 쉰다. 가장 높고 긴 음을 향해 자랐다가 가라앉는다
  const phr = []; ns.forEach((a, i) => { const q = ns[i - 1]; if (!q || a.t - (q.t + q.d) > .16) phr.push([]); phr[phr.length - 1].push(a); a.i = i; });
  for (const h of phr) { const t0 = h[0].t, t1 = h[h.length - 1].t + h[h.length - 1].d, top = h.reduce((q, a) => a.p + Math.min(2.5, a.d) * 1.6 + a.v * 3 > q.p + Math.min(2.5, q.d) * 1.6 + q.v * 3 ? a : q), tp = clamp(top.t + top.d * .4, t0 + .01, t1 - .01), dep = Math.min(.4, .1 + (t1 - t0) * .05); h.forEach((a, k) => { a.arch = t => 1 - dep * (t < tp ? ((tp - t) / (tp - t0)) ** 1.4 : ((t - tp) / (t1 - tp)) ** 1.6); a.first = k === 0; a.last = k === h.length - 1; }); }
  // 음높이 길: [시각, 높이, 옮겨 가는 시간]의 줄
  const ev = []; for (const a of ns) {
    const q = ns[a.i - 1], tie = a.tie && q && a.t - (q.t + q.d) < .07, gap = q ? Math.abs(a.p - q.p) : 0; a.join = tie; a.off = r.gauss(.022); const p = a.p + a.off, G = tie ? c.glide * r.range(.85, 1.25) * (1 + clamp((gap - 2) / 6, 0, 1) * (kind === 'erhu' ? 1.1 : .3)) : 0;
    if (a.gr) { ev.push([a.t, p + a.gr, G]); ev.push([a.t + r.range(.055, .072), p, .018]); } else if (a.sl) { const g = Math.min(kind === 'erhu' ? .2 : .15, a.d * .35) * r.range(.9, 1.15); if (tie) ev.push([a.t + g * .15, p, g]); else { ev.push([a.t, p + a.sl, 0]); ev.push([a.t + .035 + g * .5, p, g]); } } else ev.push([a.t, p, G]);
    if (a.mord) { const s = r.range(.062, .078); ev.push([a.t + s * 1.1, p + a.mord - a.p, .016]); ev.push([a.t + s * 2.1, p, .016]); }
    if (a.trill) { let t = a.t + r.range(.1, .16), k = 1, w = .112; const stop = a.t + a.d - (a.last ? .16 : .05); while (t < stop) { ev.push([t, k & 1 ? p + a.trill - a.p : p, .02]); w += (.076 - w) * .3; t += w * r.range(.93, 1.07); k++; } if (!(k & 1)) ev.push([Math.max(t - .02, a.t + a.d * .8), p, .02]); }
  }
  // 긴 음은 여리게 시작해 부풀었다가 가라앉는다. 악구의 마지막 음은 숨이 다하듯 사그라진다
  const body = (a, u) => { const x = clamp(u / a.d, 0, 1), big = clamp((a.d - .4) / 1.1, 0, 1), xp = a.last ? .3 : .45, s = a.join ? .88 : .7, e = a.last ? .42 : .84, q = x < xp ? s + (1.1 - s) * smooth(x / xp) : 1.1 + (e - 1.1) * smooth((x - xp) / (1 - xp)); return 1 + big * (q - 1); }, loud = x => Math.max(0, x) ** 1.5 * 1.15;
  let e = 0, i = 0, ph = r() * TAU, dv = 0, da = r.gauss(.5), de = r.gauss(.5), dk = 0; const rate = c.vib[0] * r.range(.96, 1.04), step = dt * 1.6;
  for (let k = 0; k < m; k++) {
    const t = k * dt; while (e < ev.length - 1 && t >= ev[e + 1][0] - ev[e + 1][2] * .55) e++; const [et, ep, eg] = ev[e]; let p = ep; if (e && eg) { const u = (t - (et - eg * .55)) / eg; if (u < 1) p = lerp(ev[e - 1][1], ep, smooth(u)); }
    while (i < ns.length - 1 && t >= ns[i + 1].t) i++; const a = ns[i], u = t - a.t; dk += step; if (dk >= 1) { dk = 0; da = de; de = r.gauss(.5); } dv = da + (de - da) * smooth(dk); ph += TAU * rate * (1 + .07 * dv) * dt;
    const long = a.d > .3 && !a.trill, w = long ? smooth((u - c.vib[2]) / c.vib[3]) * smooth((a.d + .1 - u) / .2) * (o.vibMul ?? 1) : 0, s = Math.sin(ph); if (!a.join && !a.gr && !a.sl) p -= c.scoop / 100 * Math.exp(-Math.max(0, u) / .032); pc[k] = p + (w * s * c.vib[1] * (1 + .3 * dv) + dv * c.drift) / 100;
    // 세기: 악구의 흐름, 긴 음의 부풀기, 떨림에 따른 흔들림. 앞 음과 이어질 때는 세기도 이어진다
    let g = a.v * a.arch(t) * body(a, u); if (a.join && u < .1) { const q = ns[i - 1]; g = lerp(q.v * q.arch(t) * body(q, q.d), g, smooth(u / .1)); } ac[k] = u < -.1 && i === 0 ? a.v * .7 : g * (1 + w * s * c.vib[4] + dv * .05);
  }
  const at = (arr, t) => { const q = clamp(t / dt, 0, m - 2), k = q | 0; return arr[k] + (arr[k + 1] - arr[k]) * (q - k); };
  // 음마다 녹음을 골라 길 위에 얹는다
  const N = sec(end), O = { L: new Float32Array(N), R: new Float32Array(N), n: N }, mm = mem(B, kind);
  ns.forEach((a, k) => {
    const nx = ns[k + 1], tied = nx && nx.join; if (c.short && !a.join && !tied && a.d < .24) { const z = S.choose(c.short(), a.p, r, mem(B, kind + '짧')), n = sec(Math.min(z.dur - z.on, .45)), lead = z.a50 * .7; S.seat(O, S.pour(S.cook(z), z.on, t => at(pc, a.t - lead + t) - z.p, t => loud(at(ac, a.t)) * smooth(t / .004) * smooth((Math.max(a.d, .1) + .16 - t) / .12), n), a.t - lead, 1, 0, c.wide); return; }
    const z = S.choose(c.list(a.v), a.p, r, mm, { luck: .5, avoid: a.join ? .6 : 1.2 }), xf = c.xf * (a.join && a.sl ? 1.5 : 1), slow = z.a80 > .1 && a.d < .6, lead = a.join ? xf * .5 : Math.min(.06, (slow ? z.a50 * .25 : z.a50 * .6)), ts = a.t - lead, out = tied ? c.xf * .5 : c.rel, te = a.t + a.d + (tied ? out : c.rel * .75), len = te - ts, ratio = 2 ** ((a.p - z.p) / 12);
    const steady = z.on + z.a80 + .04, room = z.end - steady - len * ratio; let from = a.join ? steady + (room > .1 ? r() * Math.min(room, c.roam ?? 1.6) * .7 : 0) : slow ? z.on + z.a50 * .45 : Math.max(0, z.on - .01); const src = S.long(z, from + len * ratio + .1, .11, 1 + (k & 1)), fin = a.join ? xf : slow ? .022 : .005, fo = tied ? c.xf : c.rel;
    S.seat(O, S.pour(src, from, t => at(pc, ts + t) - z.p, t => loud(at(ac, ts + t)) * (a.join ? Math.sin(Math.PI / 2 * clamp(t / fin, 0, 1)) : smooth(t / fin)) * (tied ? Math.sin(Math.PI / 2 * clamp((len - t) / fo, 0, 1)) : smooth((len - t) / fo)), sec(len)), ts, 1, 0, c.wide);
  });
  // 세게 낼수록 밝아진다
  const fc = t => lerp(c.tone[0], c.tone[1], clamp((at(ac, t) - .18) / .62, 0, 1) ** 1.2) * 2 ** ((at(pc, t) - 72) / 24); for (const x of [O.L, O.R]) { D.svf(x, 'lp', fc, .62); for (const [f, g, q] of c.eq || []) D.pk(x, f, q, g); } D.fade(O.L, .002, .05); D.fade(O.R, .002, .05); S.seat(B, [O.L, O.R], 0, o.g ?? 1, o.pan || 0, 1); return { pc, ac, dt };
}

// ── 현악 합주 ── 높이에 따라 바이올린, 비올라, 첼로, 콘트라베이스가 나눠 맡는다. 자리: 바이올린 왼쪽, 비올라 가운데, 첼로 오른쪽, 콘트라베이스 오른쪽 뒤
const SEC = [['basses', 28, 42, .3], ['cellos', 36, 58, .26], ['violas', 48, 70, .06], ['violins', 55, 90, -.3]];
const who = (p, art, r) => { if (art === 'stac') return p < 36 ? 'basses' : p < 57 ? 'cellos' : p < 63 ? 'violas' : 'violins'; if (art === 'trem') return p < 62 ? 'violas' : 'violins'; return p < 34 ? 'basses' : p < 54 + r.range(-1.5, 1.5) ? 'cellos' : p < 64 + r.range(-2, 2) ? 'violas' : 'violins'; };
const place = Object.fromEntries(SEC.map(q => [q[0], q[3]]));
export function strings(B, { p, t, d, v = .6, art = 'long', att = .16, rel = .28, pan = 0, w = .7, n = 8, dark = 0, flow, bite = .5 }) {
  const r = B.r, sect = who(p, art, r), amp = v ** 1.1, arc = clamp((d - .5) / 2, 0, 1) * .34, pw = r.range(.75, 1.25); const put = (list, { g = 1, dly = 0, tune = 0, side = 0, key, art: mode = art }) => {
    const z = S.choose(list, p, r, mem(B, key), { reach: 3.5 }), dp = p - z.p + tune, ratio = 2 ** (dp / 12); let st, at;
    if (mode === 'stac') { const L = Math.min(Math.max(d * .62, .085), .3), rl = clamp(d * .5, .07, .13); at = t + dly - z.a50 * .75; st = S.pour(S.cook(z), z.on, dp, x => smooth(x / .003) * smooth((L + rl + z.a50 * .75 - x) / rl), sec(L + rl + z.a50)); }
    else { const slow = att >= .3, from = art === 'trem' ? z.on + z.a80 + .1 + r() * .9 : slow ? z.on + z.a50 * .55 : z.on + z.a80 * .92 + r() * .35, len = d + rel + .04; at = t + dly - (slow ? .06 : .02); const src = S.long(z, from + len * ratio + .1, .32, 1 + r.int(0, 2)); st = S.pour(src, from, dp, x => smooth(x / att) * smooth((len - x) / rel) * (flow ? flow(clamp(x / d, 0, 1)) : 1) * (1 - arc + arc * 1.2 * Math.sin(Math.PI * clamp(x / d, 0, 1) ** pw)), sec(len)); }
    const fc = lerp(10500, 2300, dark) * lerp(.42, 1.05, clamp(v, 0, 1)) * 2 ** ((p - 60) / 36); both(st, x => D.lp(x, clamp(fc, 700, 16000), .6)); S.seat(B, st, at, amp * g, clamp(pan + (place[sect] + side) * w, -.9, .9), .9);
  };
  const bankOf = (s, loud) => BANK[art === 'stac' ? s + 'Short' : art === 'trem' ? s + 'Trem' : loud && (s === 'violins' || s === 'cellos') ? s + 'Loud' : s]();
  const bankOf2 = s => BANK[s + 'Short'](); put(bankOf(sect, v > .56 && att < .25), { key: sect + art });
  // 큰 합주는 이웃 녹음을 조금 어긋나게 겹쳐 사람 수를 늘린다
  if (n >= 7) put(bankOf(sect, v > .7), { g: .55, dly: Math.abs(r.gauss(.012)), tune: r.gauss(.05), side: r.range(-.35, .35), key: sect + art });
  // 빠르게 시작하는 긴 음에는 활이 줄을 무는 첫머리를 얹는다
  if (art === 'long' && att < .12 && bite) put(bankOf2(sect), { g: bite, key: sect + '무', art: 'stac' });
  if (art === 'stac' && p < 45 && sect !== 'basses') put(BANK.bassesShort(), { g: .55, key: 'bs짧', side: .1 });
  if (art === 'long' && p < 40 && sect !== 'basses') put(BANK.basses(), { g: .6, key: 'bs', side: .1 });
}
// ── 금관 ── 호른을 바탕으로, 세지면 트롬본이, 낮으면 튜바가 거든다. sw 부풀리기(0~1 자리에서 가장 크다), fall 끝에서 떨어뜨리기
const near = (l, p, r) => r.pick(l.filter(z => Math.abs(z.p - p) < .5));
export function brass(B, { p, t, d, v = .7, att = .07, rel = .16, sw = 0, pan = 0, w = .3, n = 4, fall = 0, short: cut, flow }) {
  const r = B.r, amp = v ** 1.2, brief = d < .3 || cut; const put = (list, { g, dly = 0, tune = 0, side = 0, key, top = 1 }) => {
    const z = key === 'horn' && p > 61.5 && p < 73 ? near(list, p < 66.5 ? 60 : 74, r) : S.choose(list, p, r, mem(B, key), { reach: 3.4 }), dp = p - z.p + tune, ratio = 2 ** (dp / 12); let st, at; const env = x => { const u = clamp(x / d, 0, 1); return sw ? (u < sw ? lerp(.28, 1, (u / sw) ** 1.6) : lerp(1, .78, (u - sw) / Math.max(.01, 1 - sw))) : (.84 + .26 * Math.exp(-x / .14) + .06 * Math.sin(Math.PI * u)) * (flow ? flow(u) : 1); };
    if (z.kind === 'hit') { const L = Math.max(d, .14); at = t + dly - z.a50 * .7; st = S.pour(S.cook(z), z.on, dp, x => smooth(x / .003) * smooth((L + .3 - x) / .24), sec(Math.min(L + .34, z.dur - z.on))); both(st, x => D.lp(x, lerp(1100, 7500, v ** 1.5) * top, .6)); }
    else { const slow = att > .11, from = slow ? z.on + z.a80 * .8 + r() * .1 : Math.max(0, z.on - .006), len = d + rel; at = t + dly - (slow ? Math.min(.06, att * .3) : Math.min(.05, z.a50 * .85)); const src = S.long(z, from + len * ratio + .1, .16, 1 + r.int(0, 1)), dr = r.range(-.045, .045), dw = r.range(1.1, 2.6), dq = r.range(0, 6.28), sc = S.scoop(z); st = S.pour(src, from, x => dp - (sc ? sc(from - z.on + x * ratio) / 100 : 0) + dr * (Math.sin(x * dw) + .8 * Math.sin(x * dw * 2.37 + dq)) + (fall && x > d - fall * .32 ? -fall * 3.2 * ((x - d + fall * .32) / (fall * .32 + rel)) ** 1.6 : 0), x => (slow ? smooth(x / att) : smooth(x / .005)) * smooth((len - x) / rel) * env(x), sec(len)); const f = x => lerp(620, 6800, clamp(v * env(x) * smooth(x / Math.max(.03, att)), 0, 1) ** 1.7) * top; both(st, x => D.svf(x, 'lp', f, .62)); }
    S.seat(B, st, at, amp * g, clamp(pan + side * w, -.9, .9), .75); };
  const hi = clamp((p - 60) / 5, 0, 1) * clamp((78 - p) / 4, 0, 1), horn = (p >= 41 ? 1 : .4) * (1 - .68 * hi), heavy = clamp((v - .5) / .35, 0, 1); put(BANK[brief && p >= 42 && v > .5 ? 'hornShort' : 'horn'](), { g: horn, key: 'horn', side: -.7 }); if (n >= 4 && hi < .7) put(BANK[brief && p >= 42 && v > .5 ? 'hornShort' : 'horn'](), { g: horn * .38, dly: Math.abs(r.gauss(.012)) + .004, tune: clamp(r.gauss(.07), -.12, .12), key: 'horn', side: .1 }); if (hi > 0) put(BANK.trumpet(), { g: hi * lerp(.44, .85, clamp(v, 0, 1)), dly: Math.abs(r.gauss(.007)), tune: r.gauss(.03), key: 'tpt', side: .35, top: .72 });
  if (p <= 69 && heavy > 0) put(BANK[brief ? 'boneShort' : 'bone'](), { g: lerp(.22, .8, heavy) * (p < 45 ? 1.2 : 1), dly: Math.abs(r.gauss(.008)), tune: r.gauss(.03), key: 'bone', side: .8, top: .85 }); if (p <= 47 && !brief) put(BANK.tuba(), { g: .7, key: 'tuba', side: .5, top: .7 });
}
// 생황: 떨림판 악기의 여린 화음
export function sheng(B, { p, t, d, v = .5, pan = 0, flow = () => 1 }) { const r = B.r, z = S.choose(BANK.reed(), p, r, mem(B, 'reed'), { reach: 5 }), dp = p - z.p + r.gauss(.03), len = d + .3, src = S.long(z, z.on + len * 2 ** (dp / 12) + .2, .12), st = S.pour(src, z.on, dp, x => smooth(x / .14) * smooth((len - x) / .28) * (.88 + .12 * Math.sin(Math.PI * clamp(x / d, 0, 1))) * flow(clamp(x / d, 0, 1)), sec(len)); both(st, x => { D.lp(x, lerp(1700, 3600, v), .6); }); S.seat(B, st, t - .03, v, pan, 1); }
// 숨결 바탕: 여린 호른과 어두운 합주를 넓게 벌려 깐다(합창 녹음이 없어 이것으로 갈음한다). vow 0 어둡게 ~ 1 밝게
export function air(B, { p, t, d, v = .5, w = .8, vow = .4, flow = () => 1 }) {
  const r = B.r, len = d + .9, soft = (list, side, g, f, key) => { const z = S.choose(list, p, r, mem(B, key), { reach: 4 }), dp = p - z.p + r.gauss(.05), from = z.on + z.a80 * .9 + r() * .2, src = S.long(z, from + len * 2 ** (dp / 12) + .1, .3, 1 + r.int(0, 2)), sc = S.scoop(z), st = S.pour(src, from, sc ? x => dp - sc(from - z.on + x * 2 ** (dp / 12)) / 100 : dp, x => smooth(x / .55) * smooth((len - x) / .85) * (.7 + .34 * Math.sin(Math.PI * clamp(x / d, 0, 1))) * flow(clamp(x / d, 0, 1)), sec(len)); both(st, x => { D.lp(x, f, .6); D.lp(x, f * 1.6, .6); }); S.seat(B, st, t - .05, v * g, clamp(side * w, -.95, .95), 1); };
  const f = lerp(750, 1900, vow); if (p >= 41) soft(BANK.horn(), r.range(-.5, -.2), .8, f, 'ah'); soft(p < 55 ? BANK.cellos() : BANK.violas(), .75, .7, f * 1.3, 'as'); soft(p < 52 ? BANK.cellos() : p < 66 ? BANK.violas() : BANK.violins(), -.85, .7, f * 1.3, 'as');
}

// ── 북과 쇠 ── 세기 층과 여러 번 친 녹음을 돌려 쓰고, 칠 때마다 높이와 세기와 때를 조금씩 달리한다
const dr = (dir, pick) => b(dir, pick, 'drum', 0), GI = VS + 'VSCO 1 Percussion/drums/other/ethnic/giant/';
export const KIT = {
  bigNew: [dr(MB + 'Bass Drum 1', /_v[23]_/), dr(MB + 'Bass Drum 1', /_v5_/), dr(MB + 'Bass Drum 1', /_v7_/)], bigOld: [dr(MB + 'Bass Drum 3 - Legacy', /_f_/), dr(MB + 'Bass Drum 3 - Legacy', /_f_|_ff_/), dr(MB + 'Bass Drum 3 - Legacy', /_ff+_/)], deep: [dr(MB + 'Bass Drum 2', /./)],
  skin: [dr(GI + 'mallet', /_mf_/), dr(GI + 'mallet', /_f_|_mf_/), dr(GI + 'mallet', /_ff_|_f_/)], stick: [dr(GI + 'sticks', /_m[pf]_/), dr(GI + 'sticks', /_f_|_mf_/), dr(GI + 'sticks', /_f+_/)],
  low: [dr(MB + 'Legacy Toms/tenor_lower', /_mf_/), dr(MB + 'Legacy Toms/tenor_lower', /_f_|_ff_/), dr(MB + 'Legacy Toms/tenor_lower', /_ff+_/)], high: [dr(MB + 'Legacy Toms/tenor_higher', /_mf_/), dr(MB + 'Legacy Toms/tenor_higher', /_f_|_ff_/), dr(MB + 'Legacy Toms/tenor_higher', /_ff+_/)],
  tomL: [dr(MB + 'Tom 2/Mallet', /_v3_/), dr(MB + 'Tom 2/Mallet', /./), dr(MB + 'Tom 2/Stick', /./)], tomH: [dr(MB + 'Tom 1/Mallet', /./), dr(MB + 'Tom 1/Mallet', /./), dr(MB + 'Tom 1/Stick', /./)], rope: [dr(MB + 'Snare Drum, Rope Tension/Low', /_vl1_/), dr(MB + 'Snare Drum, Rope Tension/Low', /_vl2_/), dr(MB + 'Snare Drum, Rope Tension/Low', /_vl3_/)],
  rimH: [dr(MB + 'Tom 1', /rimS_v2/), dr(MB + 'Tom 1', /rimS_v4/)], rimL: [dr(MB + 'Tom 2', /rimS_v4/)], frame: [dr(MB + 'Frame Drum', /HDrumL_Hit_v2/), dr(MB + 'Frame Drum', /HDrumL_Hit_v3/)], frameMute: [dr(MB + 'Frame Drum', /HDrumL_HitMuted_v2/), dr(MB + 'Frame Drum', /HDrumL_HitMuted_v3/)],
  wood: [dr(ID + 'Woodblock', /_mp|_vl1/), dr(ID + 'Woodblock', /_f|_vl2/)], log: [dr(ID + 'Slit Drum', /Lo.*_v2|Hi.*_v2/), dr(ID + 'Slit Drum', /_v3/)], slit: [dr(VS + 'VSCO 1 Percussion/varWood/log_drum', /./)], shakeL: [dr(ID + 'Shaker, Large', /./)], shakeS: [dr(ID + 'Shaker, Small', /Faster/)],
  sus: [dr(ID + 'Suspended Cymbal 1', /hit_mp1/), dr(ID + 'Suspended Cymbal 1', /hit_f1/), dr(ID + 'Suspended Cymbal 1', /hit_fff1/)], crash: [dr(ID + 'Clash Cymbals 1', /ff/)], choke: [dr(ID + 'Clash Cymbals 1', /short/)], anvil: [dr(ID + 'Anvil', /_v2_/), dr(ID + 'Anvil', /_v3_/)], brake: [dr(ID + 'Brake Drum', /./)],
  tam: [dr(ID + 'Gong 1', /gong_p/), dr(ID + 'Gong 1', /gong_f\./), dr(ID + 'Gong 1', /gong_fff/)], gongBig: [dr(ID + 'Gong 2', /full/)], gongLight: [dr(ID + 'Gong 2', /light/)],
};
const poured = new Map();
// 북 하나 치기. semi 높낮이(반음), g 세기, len 길이, fade 줄이기, lp·hp 거르기
function tap(B, name, t, v, { semi = 0, wob = .35, g = 1, len = 3, fade = .2, lp = 0, hp = 0, pan = 0, wide = .8, at = 1 }) {
  const r = B.r, lay = KIT[name], q = clamp(v * at, 0, 1), k = Math.min(lay.length - 1, Math.floor(clamp(q + r.gauss(.04), 0, .999) * lay.length)), list = lay[k](), m = mem(B, name + k); let z; do z = list[Math.floor(r() * list.length)]; while (list.length > 1 && z === m.a || list.length > 2 && z === m.b); m.b = m.a; m.a = z;
  const s = Math.round((semi + clamp(r.gauss(wob), -wob * 2, wob * 2)) * 5) / 5, L = Math.min(len, (z.dur - z.on) / 2 ** (s / 12) - .02), key = `${z.file}|${s}|${L.toFixed(2)}`; if (!poured.has(key)) poured.set(key, S.pour(S.cook(z), Math.max(0, z.on - .0015), s, x => smooth((L - x) / Math.min(fade, L * .5)), sec(L))); const st = poured.get(key).map(D.copy); g *= B.gain ?? 1; if (lp) both(st, x => D.lp(x, lp, .6)); if (hp) both(st, x => D.hp(x, hp, .6)); S.seat(B, st, t, g, pan, wide);
}
// 큰북 한 대: 몸(큰북) + 가죽(민속북) + 채. 세기에 따라 녹음 층과 밝기가 함께 바뀐다
const DRUM = {
  dagu(B, t, v, pan) { const r = B.r, a = v ** 1.5, br = lerp(700, 7500, v ** 1.6); const old = v < .85 && r.chance(.4); tap(B, old ? 'bigOld' : 'bigNew', t, v, { semi: old ? -.6 : -2, g: a * .95, len: old ? .9 : 1.3, fade: old ? .7 : .9, lp: br, hp: old ? 52 : 40, pan: pan * .4 }); tap(B, r.chance(.6) ? 'skin' : 'stick', t + r.range(0, .003), v, { semi: -3.4, g: a * lerp(.45, .8, v), len: 1.2, fade: .5, lp: br * 1.2, pan }); if (v > .3) tap(B, 'deep', t + .001, v, { semi: .6, wob: .2, g: a * lerp(.3, .55, v), len: .62, fade: .5, lp: 150, hp: 36, pan: pan * .2 }); if (v > .55) tap(B, 'low', t + r.range(0, .004), v, { semi: -4.5, g: a * .42, len: .9, fade: .5, lp: br, hp: 110, pan }); },
  // 곁에서 함께 치는 다른 북꾼
  mate(B, t, v, pan) { const r = B.r, a = v ** 1.5; tap(B, r.chance(.5) ? 'stick' : 'skin', t, v, { semi: r.range(-3, -1), g: a * .75, len: 1, fade: .45, lp: lerp(700, 6500, v ** 1.5), pan }); tap(B, 'low', t + .002, v, { semi: r.range(-4, -2.5), g: a * .4, len: .8, fade: .4, lp: lerp(700, 6000, v ** 1.5), pan }); },
  tanggu(B, t, v, pan) { const r = B.r, a = v ** 1.4, l = r.chance(.6); tap(B, l ? 'low' : 'tomL', t, v, { semi: l ? 1.2 : 2, g: a, len: .9, fade: .5, lp: lerp(900, 9000, v ** 1.3), pan }); },
  xiaogu(B, t, v, pan) { const r = B.r, a = v ** 1.35; tap(B, r.pick(['high', 'high', 'tomH', 'rope']), t, v, { semi: 6, g: a, len: .42, fade: .28, lp: lerp(1500, 11000, v), hp: 120, pan }); },
  rim(B, t, v, pan) { const r = B.r; tap(B, r.chance(.65) ? 'rimH' : 'rimL', t, v, { semi: r.range(0, 2), g: v ** 1.3, len: .3, fade: .2, lp: lerp(2500, 9000, v), hp: 260, pan }); },
  frame(B, t, v, pan) { const r = B.r; tap(B, r.chance(v < .5 ? .3 : .15) ? 'frameMute' : 'frame', t, v, { g: v ** 1.3, len: 1.6, fade: .8, lp: lerp(900, 6500, v), pan }); },
  block(B, t, v, pan) { tap(B, 'wood', t, v, { semi: -3, wob: .15, g: v ** 1.2, len: .5, fade: .3, lp: lerp(2200, 6500, v), pan }); }, block2(B, t, v, pan) { tap(B, B.r.chance(.6) ? 'log' : 'slit', t, v, { semi: 2, wob: .3, g: v ** 1.2, len: .6, fade: .3, lp: 4200, pan }); },
  shaker(B, t, v, pan) { const l = B.r.chance(.45); tap(B, l ? 'shakeL' : 'shakeS', t - (l ? .07 : .03), v, { wob: .6, g: v * .9, len: .35, fade: .15, lp: 8500, pan }); },
  cym(B, t, v, pan) { const r = B.r; tap(B, 'sus', t, v, { semi: -1, g: v ** 1.2, len: 4.3, fade: 2.6, lp: lerp(5000, 13000, v), pan }); if (v > .6) tap(B, 'crash', t, v, { semi: r.range(-2, -1), g: v ** 1.2 * .7, len: 3.6, fade: 2.4, lp: 12000, pan: -pan }); },
  hat(B, t, v, pan) { tap(B, 'choke', t, v, { semi: 2.5, g: v, len: .2, fade: .16, hp: 700, lp: 9500, pan }); }, clang(B, t, v, pan) { tap(B, 'brake', t, v, { semi: -1, g: v, len: 1.1, fade: .7, lp: 6500, pan }); },
  anvil(B, t, v, pan) { tap(B, 'anvil', t, v, { semi: -2.5, wob: .2, g: v, len: 1.5, fade: .9, lp: 7500, pan }); if (v > .7) tap(B, 'brake', t + .001, v, { semi: -4, g: v * .4, len: .8, fade: .5, lp: 5000, pan }); },
  gong(B, t, v, pan) { tap(B, 'tam', t, v, { semi: -1.5, wob: .1, g: v, len: 7.5, fade: 5, lp: lerp(2500, 9000, v), pan, wide: 1 }); if (v > .5) tap(B, 'gongBig', t + .004, v, { semi: -2, wob: .1, g: v * .55, len: 7.5, fade: 5, lp: 5000, pan: -pan, wide: 1 }); },
  gong2(B, t, v, pan) { tap(B, 'gongLight', t, v, { semi: 2, wob: .15, g: v, len: 4.2, fade: 2.8, lp: 5500, pan }); },
};
// crew: 곁에서 함께 치는 사람 수. 사람마다 조금씩 어긋나고 자리도 다르다
export function drum(B, kind, t, v, { pan = 0, g = 1, crew = 0 } = {}) { const r = B.r, G = B.gain ?? 1; B.gain = G * g; DRUM[kind](B, t, v, pan); for (let k = 0; k < crew; k++) DRUM[kind === 'dagu' ? 'mate' : kind](B, t + clamp(r.gauss(.008), -.012, .018), clamp(v * r.range(.78, .95), .05, 1), clamp(pan + (k & 1 ? 1 : -1) * r.range(.35, .6) * (1 + (k >> 1) * .35), -.9, .9)); B.gain = G; }
// 팀파니: 녹음의 실제 높이(재어 보니 41.53과 46.81)에서 원하는 음으로 옮긴다
const TIMP = [[/Timpani1_Hit_v3/, /Timpani1_Hit_v4/, 41.53], [/Timpani2_Hit_v3/, /Timpani2_Hit_v4/, 46.81]].map(([a, c, p]) => ({ p, soft: dr(MB + 'Timpani 1/Hit', a), hard: dr(MB + 'Timpani 1/Hit', c) })), TROLL = [[/Timpani1_Roll/, 42.1], [/Timpani2_Roll/, 47.58]].map(([a, p]) => ({ p, l: dr(MB + 'Timpani 1/Roll', a) }));
export function timp(B, p, t, v, { pan = 0, g = 1, len = 2.4 } = {}) { const r = B.r, q = Math.abs(TIMP[0].p - p) <= Math.abs(TIMP[1].p - p) ? TIMP[0] : TIMP[1], l = q[v + r.gauss(.04) > .55 ? 'hard' : 'soft'](), m = mem(B, 'timp' + q.p); let z; do z = r.pick(l); while (l.length > 1 && z === m.a); m.a = z; const s = p - q.p + r.gauss(.03), L = Math.min(len, (z.dur - z.on) / 2 ** (s / 12) - .02), st = S.pour(S.cook(z), Math.max(0, z.on - .0015), s, x => smooth((L - x) / Math.min(1.2, L * .6)), sec(L)); both(st, x => D.lp(x, lerp(900, 6500, v ** 1.4), .6)); S.seat(B, st, t, v ** 1.4 * g, pan, .8); }
export function timpRoll(B, p, t0, t1, v0, v1, { pan = 0, g = 1 } = {}) { const q = Math.abs(TROLL[0].p - p) <= Math.abs(TROLL[1].p - p) ? TROLL[0] : TROLL[1], z = q.l()[0], s = p - q.p, d = t1 - t0, k = 2 ** (s / 12), zz = { ...z, a80: .1, end: Math.min(z.dur - .05, z.on + 3.9) }, src = S.long(zz, z.on + d * k + .6, .25), lv = u => lerp(v0, v1, u ** 1.5), st = S.pour(src, z.on + .05, s, x => smooth(x / .06) * lv(clamp(x / d, 0, 1)) ** 1.4 * smooth((d + .12 - x) / .16), sec(d + .14)); both(st, x => D.svf(x, 'lp', y => lerp(600, 5200, lv(clamp(y / d, 0, 1)) ** 1.4), .62)); S.seat(B, st, t0, g * 1.2, pan, .8); }
// 심벌이 부풀어 오르다가 at에서 가장 크다. 녹음에서 가장 큰 자리를 그 시각에 맞춘다
const cresc = b(ID + 'Suspended Cymbal 1', /cresc/, 'drum', 0), tops = new Map();
export function swell(B, t0, t1, v, { pan = 0, dark = .5, hang = 1.6 } = {}) { const d = t1 - t0, l = cresc().map(z => { if (!tops.has(z.file)) { const c = S.cook(z), e = S.envelope(S.mono({ ch: c.ch }), c.sr, .1); let k = 0; for (let i = 1; i < e.length; i++) if (e[i] > e[k]) k = i; tops.set(z.file, { at: k * .1 + .05, pk: e[k] }); } return { z, ...tops.get(z.file) }; }), q = l.reduce((a, x) => Math.abs(Math.log(x.at / d)) < Math.abs(Math.log(a.at / d)) ? x : a), semi = clamp(12 * Math.log2(q.at / d), -3, 3), rate = 2 ** (semi / 12), lead = q.at / rate, len = Math.min(lead + hang, q.z.dur / rate - .02), cut = Math.max(0, lead - d * 1.15), st = S.pour(S.cook(q.z), cut * rate, semi - 1, x => smooth(x / Math.min(.6, d * .35)) * (x + cut < lead ? 1 : smooth((len - x - cut) / hang)), sec(len - cut)); both(st, x => { D.lp(x, lerp(12000, 5000, dark), .6); D.hp(x, 180); }); S.seat(B, st, t0 + (d - lead) + cut, v * .1 / q.pk * (B.gain ?? 1), pan, 1); }

// ── 울림이 정해진 타악기 ── 종은 손종(핸드 차임), 팀파니는 녹음의 실제 높이를 재서 맞춘다
const chimes = b(ID + 'Hand Chimes', /./, 'hit', 12);
export function bell(B, p, t, v, pan = 0) { const r = B.r, z = S.choose(chimes(), p, r, mem(B, 'chime'), { reach: 7 }), st = S.pour(S.cook(z), z.on, p - z.p, x => smooth((2.8 - x) / 1.8), sec(2.8)); both(st, x => D.lp(x, 6500, .6)); S.seat(B, st, t, v, pan, .8); }
