// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 소리 엔진. 소리 목록은 manifest.js, 소리를 만드는 도구는 tools/audio/에 있다.
//   const s = await Sound.create();   s.resume()   첫 클릭 뒤에 소리를 켠다(스스로도 켠다)
//   s.play('sword', { gain, pan: -1~1, rate, delay: 초, dist: 0~1, pick: 변형 번호 })   낱소리. 돌려주는 값의 stop(초)로 멈춘다
//   s.music('battle', { fade: 초, then: 다음 곡, restart })   null이면 멎는다. 'battle'은 두 곡을 번갈아 튼다
//   s.battle({ clash, march, cavalry, crowd, tension, fire, wind, river, birds, insects, rain, snow })   0~1. 넘긴 값만 바뀐다. 지도에서도 쓴다: s.battle({ birds: .5 })
//   s.slow(true|false)   s.volume({ master, music, effect })   s.duck(dB, 초)   s.loop('fire-loop') → { set({ gain, pan }), stop(초) }
// 흐름  싸움터 낱소리와 이어지는 소리 → 줄이기 → 느린 시간 거르개 → 효과음 음량 ┐
//       장수와 무장기 소리 ──────────→ 느린 시간 거르개 → 효과음 음량 ├→ 전체 음량 → 누르개 → 천장
//       화면 소리(느린 시간에도 그대로) ─────────────→ 효과음 음량 │
//       음악 → 줄이기 → 느린 시간 거르개 ───────────→ 음악 음량 ┘
import { GROUPS, SOUNDS, LOOPS, MUSIC } from './manifest.js';

const ALIAS = { 'ui-click': 'ui-press', 'ui-back': 'ui-cancel', 'ui-page': 'ui-tab' };
const TURN = { battle: ['battle-a', 'battle-b'] }; // 같은 이름으로 부르면 번갈아 트는 곡
const LAYER = { clash: 'layer-clash', march: 'layer-march', cavalry: 'layer-gallop', crowd: 'layer-roar', tension: 'layer-tension', fire: 'fire-loop', wind: 'amb-wind', river: 'amb-river', birds: 'birds', insects: 'crickets', rain: 'rain-loop', snow: 'snow-wind' };
const LATE = new Set(['birds', 'crickets', 'rain-loop', 'snow-wind']); // 미리 받지 않고 처음 부를 때 받는 소리(길어서 기억 자리를 많이 쓴다)
const CHOKE = { 'skill-release': ['skill-wind'], 'slow-out': ['slow-in'], 'slow-in': ['slow-out'] }; // 앞 소리를 끊고 나오는 소리
const ONCE = { 'slow-in': .3, 'slow-out': .3, 'order-hold': .3, 'order-advance': .3, 'order-charge': .3, 'order-retreat': .3 }; // 화면과 엔진이 함께 불러도 한 번만 나는 소리(초)
const NEXT = { title: ['map'], map: ['january', 'council'], council: ['battle-a', 'battle-b'], 'battle-a': ['victory', 'defeat'], 'battle-b': ['victory', 'defeat'], 'battle-boss': ['victory', 'defeat'], siege: ['victory', 'defeat'], victory: ['captive', 'map'], defeat: ['map'] };
const AFTER = { victory: 'map', defeat: 'map' }; // 짧은 곡이 끝나면 이어지는 곡
const RESUME = new Set(['map']); // 떠났다 돌아오면 머물던 대목부터 다시 트는 곡
const DIRECT = new Set(['officer', 'skill', 'boom']); // 무장기가 터질 때 줄이지 않는 무리
const SLOW = { fx: .56, music: .86, cut: -6100, music_db: -3, wash: .5 }; // 느린 시간: 빠르기, 거르개(센트), 울림
const LIMIT = { threshold: -6, knee: 6, ratio: 16, attack: .0015, release: .15 };
const AIR = { freq: 5500, db: 4 }; // 음악의 높은 음을 여는 정도. 어둡게 들리면 db를 올리고 날카로우면 내린다
const RATE = 48000;

const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : +x || 0, db = v => Math.pow(10, v / 20), rnd = () => Math.random() * 2 - 1;
const wave = (n, f) => Float32Array.from({ length: n }, (_, i) => f(i / (n - 1))), UP = wave(65, u => Math.sin(u * Math.PI / 2)), DOWN = wave(65, u => Math.cos(u * Math.PI / 2));
const nothing = Object.freeze({ stop() {}, set() {} });

// 누르개가 스스로 키우는 양(규격에 정해진 식). 뒤에서 그만큼 되돌린다.
export function makeup({ threshold, knee, ratio }) {
  const T = db(threshold), K = db(threshold + knee), sat = (x, k) => x < T ? x : T + (1 - Math.exp(-k * (x - T))) / k, slope = k => { const x = K, x2 = x * 1.001; return 20 * Math.log10(sat(x2, k) / sat(x, k)) / (20 * Math.log10(x2 / x)); };
  let a = .1, b = 1e4; for (let i = 0; i < 60; i++) { const m = Math.sqrt(a * b); slope(m) < 1 / ratio ? b = m : a = m; } const k = Math.sqrt(a * b), y = 20 * Math.log10(sat(K, k)) + (0 - threshold - knee) / ratio; return Math.pow(db(-y), .6);
}

export class Sound {
  vols = { master: .8, music: .6, effect: .8 }; cur = null; dead = false;
  static async create(o = {}) { const s = new Sound(); try { s.init(o); } catch (e) { s.dead = true; console.warn('소리 장치를 열 수 없어서 소리 없이 이어 가요.', e?.message || e); } return s; }

  init({ ctx, base, preload = true } = {}) {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext; this.ctx = ctx || new AC({ sampleRate: RATE, latencyHint: 'interactive' }); const c = this.ctx;
    this.offline = !!globalThis.OfflineAudioContext && c instanceof OfflineAudioContext; this.base = base || new URL('../../assets/audio/', import.meta.url).href;
    this.files = new Map(); this.songs = new Map(); this.line = []; this.busy = 0; this.last = {}; this.told = new Set(); this.turnAt = {}; this.left = {}; this.at = {}; this.count = { played: 0, dropped: 0, stolen: 0 };
    this.tempo = 1; this.slowOn = false; this.mid = 0; this.lv = {}; this.layers = {}; this.extra = new Set();
    const g = (v = 1, to) => { const n = c.createGain(); n.gain.value = v; if (to) n.connect(to); return n; }, lp = to => { const n = c.createBiquadFilter(); n.type = 'lowpass'; n.frequency.value = 20000; n.Q.value = .5; n.connect(to); return n; };
    // 뒤에서부터: 천장 ← 누르개 ← 전체 음량
    const clip = c.createWaveShaper(); clip.curve = wave(4097, u => { const x = (u * 2 - 1) * 2, a = Math.abs(x), k = .7, top = .885; return Math.sign(x) * (a <= k ? a : k + (top - k) * Math.tanh((a - k) / (top - k))); }); clip.oversample = '2x'; clip.connect(c.destination); this.out = clip;
    const back = g(0, clip), press = this.press = c.createDynamicsCompressor(); for (const k in LIMIT) press[k].value = LIMIT[k]; press.connect(back);
    this.hush = g(1, press); // 크롬의 누르개는 켜진 뒤 0.5초쯤 소리를 눌러서, 그동안은 곧은 길로 보낸다
    const first = g(.5, clip); this.hush.connect(first); first.gain.setTargetAtTime(0, .8, .015); back.gain.setTargetAtTime(.5 / makeup(LIMIT), .8, .015); this.master = g(1, this.hush); this.vMusic = g(1, this.master); this.vFx = g(1, this.master);
    const air = c.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = AIR.freq; air.gain.value = AIR.db; air.connect(this.vMusic);
    this.slowFx = lp(this.vFx); this.slowMusic = lp(air); this.song = g(1, this.slowMusic); this.duckMusic = g(1, this.song); this.field = g(1, this.slowFx);
    this.groups = {}; for (const k in GROUPS) this.groups[k] = { ...GROUPS[k], v: [], next: 0, wait: 0, node: g(1, k === 'ui' ? this.vFx : DIRECT.has(k) ? this.slowFx : this.field) };
    this.volume({}); if (this.offline) return; this.listen(); if (preload) this.warm();
  }

  // ── 켜기 ── 브라우저는 첫 클릭 전까지 소리를 막는다. 막힌 동안의 낱소리는 버리고 음악은 기다렸다가 튼다.
  listen() {
    const wake = () => { this.resume(); if (this.ctx.state === 'running') for (const e of ['pointerdown', 'keydown', 'touchend']) removeEventListener(e, wake, true); }; if (globalThis.addEventListener) for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, wake, true);
    globalThis.document?.addEventListener('visibilitychange', () => { const h = document.hidden, t = this.ctx.currentTime; clearTimeout(this.hid); this.hush.gain.cancelScheduledValues(t); this.hush.gain.setTargetAtTime(h ? 0 : 1, t, h ? .08 : .2); if (h) { this.ran ||= this.ctx.state === 'running'; this.hid = setTimeout(() => { if (document.hidden) this.ctx.suspend().catch(() => {}); }, 700); } else if (this.woke || this.ran) this.resume(); });
  }
  resume() { if (this.dead || this.offline) return Promise.resolve(); this.woke = performance.now(); return this.ctx.state === 'running' ? Promise.resolve() : this.ctx.resume().catch(() => {}); }
  get awake() { return !this.dead && (this.offline || this.ctx.state === 'running' || performance.now() - (this.woke ?? -1e9) < 800); }

  // ── 파일 ── 한 번만 받아서 풀어 둔다. 급한 것이 앞에 선다.
  fetch(file, soon) { return new Promise((ok, no) => { const job = async () => { this.busy++; try { const r = await fetch(this.base + file); if (!r.ok) throw new Error(r.status); ok(await r.arrayBuffer()); } catch (e) { no(e); } finally { this.busy--; this.line.shift()?.(); } }; if (this.busy < (soon ? 6 : 3)) job(); else soon ? this.line.unshift(job) : this.line.push(job); }); }
  load(file, soon) { let f = this.files.get(file); if (f) return f.p; this.files.set(file, f = { buf: null }); return f.p = this.fetch(file, soon).then(b => this.ctx.decodeAudioData(b)).then(b => f.buf = b).catch(e => { f.bad = true; console.warn('소리 파일을 읽지 못했어요:', file, e?.message || e); return null; }); }
  // 미리 받기: 이름, 무리 이름, 이어지는 소리 이름을 섞어서 준다. 비우면 전부(음악은 빼고)
  preload(names) { if (this.dead) return Promise.resolve([]); const list = names ? [names].flat() : [...Object.keys(SOUNDS), ...Object.keys(LOOPS)], out = []; for (const n of list) { if (GROUPS[n]) { for (const k in SOUNDS) if (SOUNDS[k].group === n) out.push(...SOUNDS[k].files); } if (SOUNDS[n]) out.push(...SOUNDS[n].files); if (LOOPS[n]) out.push(LOOPS[n].file); if (MUSIC[n]) this.bytes(n); } return Promise.all(out.map(f => this.load(f))); }
  async warm() { await this.preload('ui'); await new Promise(r => setTimeout(r, 1200)); for (const g of ['drum', 'officer', 'hit', 'skill', 'arrow', 'foot', 'crowd', 'boom']) await this.preload(g); await this.preload(Object.keys(LOOPS).filter(n => !LATE.has(n))); if (!this.wash) this.makeWash(); }
  tell(n, what) { if (!this.told.has(n)) { this.told.add(n); console.warn(what, n); } return nothing; }

  // ── 낱소리 ──
  play(name, o = {}) {
    try { return this.start(name, o) || nothing; } catch (e) { return this.tell(name, '소리를 내지 못했어요: ' + (e?.message || e)); }
  }
  start(name, o) {
    if (this.dead || !name || name === 'none') return; name = ALIAS[name] || name; const d = SOUNDS[name]; if (!d) return this.tell(name, '없는 소리 이름이에요:'); if (!this.awake) return;
    const c = this.ctx, now = c.currentTime, g = this.groups[d.group], late = Math.max(0, o.delay || 0); if (ONCE[name]) { if (now + late - (this.at[name] ?? -9) < ONCE[name]) return; this.at[name] = now + late; }
    // 방금 낸 것과 다른 변형을 고른다. 아직 못 받았으면 받아서 조금 늦더라도 낸다.
    const have = []; for (let i = 0; i < d.files.length; i++) if (this.files.get(d.files[i])?.buf) have.push(i);
    if (!have.length) { const w = performance.now(); if (o._again) return; Promise.any(d.files.map(f => this.load(f, true).then(b => b || Promise.reject()))).then(() => { const gone = (performance.now() - w) / 1000; if (gone < late + .3) this.play(name, { ...o, _again: 1, delay: Math.max(0, late - gone) }); }).catch(() => {}); return; }
    if (have.length < d.files.length) d.files.forEach(f => this.load(f, true)); let i = have[Math.random() * have.length | 0]; if (have.length > 1 && i === this.last[name]) i = have[(have.indexOf(i) + 1 + (Math.random() * (have.length - 1) | 0)) % have.length]; if (o.pick !== undefined && have.includes(o.pick)) i = o.pick; this.last[name] = i; const buf = this.files.get(d.files[i]).buf;
    // 한꺼번에 몰리면 조금씩 벌려 놓고, 너무 밀리면 버리는 대신 다음 소리를 키운다.
    let t = now + late; if (!late) { t = Math.max(now, g.next); if (t - now > (g.lag ?? .09)) { g.wait++; this.count.dropped++; return; } g.next = t + g.gap * (.7 + .6 * Math.random()); }
    g.v = g.v.filter(v => v.end > now); const load = g.v.length, more = 1 + Math.min(.6, g.wait * .08); g.wait = 0; let lv = d.gain * clamp(o.gain ?? 1, 0, 4) * more / (1 + (g.soft || 0) * load) * db(rnd() * (d.vary ? 1.2 : .3));
    if (load >= g.max) { let w = null, worst = 1e9; for (const v of g.v) { const s = v.t > now ? 1e8 : v.lv * (v.end - now) / (v.end - v.t); if (s < worst) { worst = s; w = v; } } if (!w || worst > lv) { this.count.dropped++; return; } this.cut(w, .012); this.count.stolen++; }
    for (const n of CHOKE[name] || []) for (const q of Object.values(this.groups)) for (const v of q.v) if (v.name === n) this.cut(v, .03, t);
    const rate = (1 + d.vary * rnd()) * clamp(o.rate ?? 1, .25, 4), src = c.createBufferSource(), amp = c.createGain(), pan = c.createStereoPanner(), far = clamp(o.dist || 0); src.buffer = buf; src.playbackRate.value = rate * (d.dry ? 1 : this.tempo); if (far > .02) lv *= 1 - .6 * far; amp.gain.value = lv; pan.pan.value = clamp(o.pan || 0, -1, 1) * .85;
    let head = src; if (far > .02) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 17000 * Math.pow(.11, far); f.Q.value = .4; src.connect(f); head = f; } head.connect(amp); amp.connect(pan); pan.connect(g.node); src.start(t);
    const v = { name, src, amp, t, end: t + buf.duration / src.playbackRate.value, lv, rate, dry: !!d.dry, stop: (s = .05) => this.cut(v, s / 3), set: ({ gain } = {}) => { if (gain !== undefined) amp.gain.setTargetAtTime(lv * gain, c.currentTime, .03); } }; src.onended = () => pan.disconnect(); g.v.push(v); this.count.played++;
    if (d.duck) this.duck(d.duck * Math.min(1, (o.gain ?? 1)), Math.min(1.1, buf.duration * .45), t); return v;
  }
  cut(v, tau, t = this.ctx.currentTime) { if (v.gone) return; v.gone = 1; v.amp.gain.setTargetAtTime(0, t, tau); try { v.src.stop(Math.max(v.t, t) + tau * 7); } catch { /* 이미 끝난 소리 */ } v.end = Math.min(v.end, t); }
  // 음악과 싸움터 소리를 잠깐 줄인다
  duck(dB, hold = .5, t) { if (this.dead) return; t ??= this.ctx.currentTime; const q = this.dk; if (q && q.end > t && q.dB > dB) dB = q.dB; const end = Math.max(t + hold, q?.end || 0); this.dk = { dB, end }; for (const [n, k, back] of [[this.duckMusic, 1, .55], [this.field, .75, .4]]) { n.gain.cancelScheduledValues(t); n.gain.setTargetAtTime(db(-dB * k), t, .03); n.gain.setTargetAtTime(1, end, back); } }

  // ── 이어지는 소리 ── 전투 층은 값에 따라 커지고 가까워진다(먼 소리는 높은 음이 없다)
  battle(v = {}) {
    if (this.dead) return; for (const k in LAYER) if (v[k] !== undefined) { this.lv[k] = clamp(v[k]); if (k === 'wind') this.windSet = true; }
    const L = this.lv; if (!this.windSet) L.wind = Math.max(L.clash || 0, L.march || 0, L.cavalry || 0, L.crowd || 0, L.tension || 0) > .01 ? (L.snow > .01 ? .15 : .5) : 0; for (const k in LAYER) if (L[k] !== undefined) this.layer(k, L[k]);
  }
  layer(k, v) {
    const name = LAYER[k], d = LOOPS[name]; if (!d) return; let L = this.layers[k]; if (!L) { if (v < .004) return; L = this.layers[k] = { v: 0, h: null }; }
    if (v >= .004) { L.idle = 0; if (!L.h) L.h = this.loop(name, { gain: 0, fade: 0, random: true, shade: true }); } else if (L.h && !L.idle) L.idle = this.ctx.currentTime;
    if (Math.abs(v - L.v) > .003 || v === 0 && L.v) { L.h?.set({ gain: Math.pow(v, 1.15), near: v, tau: v > L.v ? .16 : .4 }); L.v = v; }
    if (L.h && L.idle && this.ctx.currentTime - L.idle > 4) { L.h.stop(.2); L.h = null; } else if (L.h && L.idle && !this.offline) { clearTimeout(L.timer); L.timer = setTimeout(() => this.layer(k, L.v), 4500); }
  }
  // 이름으로 이어지는 소리 하나를 튼다(불타는 땅, 물가)
  loop(name, { gain = 1, pan = 0, fade = .4, random = true, shade = false } = {}) {
    const d = LOOPS[name]; if (this.dead || !d) return this.dead ? nothing : this.tell(name, '없는 소리 이름이에요:'); const c = this.ctx, amp = c.createGain(), p = c.createStereoPanner(), f = shade ? c.createBiquadFilter() : null; amp.gain.value = 0; p.pan.value = pan; if (f) { f.type = 'lowpass'; f.frequency.value = 1500; f.Q.value = .4; f.connect(amp); } amp.connect(p); p.connect(this.field);
    const h = { src: null, amp, dead: false, set: ({ gain: g, pan: q, near, tau = .15 } = {}) => { const t = c.currentTime; if (g !== undefined) { gain = g; amp.gain.setTargetAtTime(d.gain * g, t, tau); } if (q !== undefined) p.pan.setTargetAtTime(clamp(q, -1, 1) * .85, t, .1); if (f && near !== undefined) f.frequency.setTargetAtTime(700 + 17000 * Math.pow(near, 1.3), t, tau); }, stop: (s = .4) => { if (h.dead) return; h.dead = true; this.extra.delete(h); const t = c.currentTime; amp.gain.setTargetAtTime(0, t, s / 4); if (h.src) { h.src.onended = () => p.disconnect(); h.src.stop(t + s * 1.6 + .05); } else p.disconnect(); } }; this.extra.add(h);
    const go = buf => { if (h.dead || !buf) return; const s = h.src = c.createBufferSource(); s.buffer = buf; s.loop = true; [s.loopStart, s.loopEnd] = d.loop; s.playbackRate.value = this.tempo; s.connect(f || amp); s.start(c.currentTime, d.loop[0] + (random ? Math.random() * (d.loop[1] - d.loop[0]) : 0)); amp.gain.setTargetAtTime(d.gain * gain, c.currentTime, Math.max(.05, fade / 3)); }; const q = this.files.get(d.file); q?.buf ? go(q.buf) : this.load(d.file, true).then(go); return h;
  }

  // ── 음악 ──
  bytes(n) { let s = this.songs.get(n); if (!s) this.songs.set(n, s = { buf: null }); return s.raw ||= this.fetch(MUSIC[n].file, true).catch(e => { s.raw = null; console.warn('음악 파일을 읽지 못했어요:', n, e?.message || e); return null; }); }
  async decode(n) { const raw = await this.bytes(n), s = this.songs.get(n); if (!raw) return null; if (!s.buf) try { s.buf = await this.ctx.decodeAudioData(raw.slice(0)); } catch (e) { console.warn('음악을 풀지 못했어요:', n, e?.message || e); return null; } s.used = ++this.mid2 || (this.mid2 = 1); const kept = [...this.songs].filter(q => q[1].buf).sort((a, b) => b[1].used - a[1].used); for (const [k, q] of kept.slice(3)) if (k !== this.cur?.real) q.buf = null; return s.buf; } // 푼 음악은 커서 세 곡만 들고 있는다
  music(name, { fade = 1.5, then, restart = false } = {}) {
    if (this.dead) return; if (!name) { this.mid++; this.want = null; this.leave(this.cur, fade); this.cur = null; return; }
    if (this.want === name && !restart) return; const real = TURN[name] ? TURN[name][this.turnAt[name] = ((this.turnAt[name] ?? (Math.random() * 2 | 0)) + 1) % TURN[name].length] : name; if (!MUSIC[real]) { this.tell(name, '없는 음악 이름이에요:'); return; }
    this.want = name; const id = ++this.mid; this.decode(real).then(buf => { if (id !== this.mid) return; if (!buf) { this.leave(this.cur, fade); this.cur = null; this.want = null; return; } this.sing(name, real, buf, fade, then === undefined ? AFTER[real] : then, restart); });
  }
  sing(name, real, buf, fade, then, restart) {
    const c = this.ctx, m = MUSIC[real], old = this.cur, src = c.createBufferSource(), a = c.createGain(), b = c.createGain(); src.buffer = buf; src.playbackRate.value = this.slowOn ? SLOW.music : 1; if (m.loop) { src.loop = true; [src.loopStart, src.loopEnd] = m.loop; } src.connect(a); a.connect(b); b.connect(this.duckMusic);
    // 처음부터 틀 때는 앞 곡이 물러난 뒤 제 첫 음으로 들어오고, 중간부터 틀 때는 천천히 떠오른다
    let from = 0; const was = this.left[real]; if (!restart && RESUME.has(real) && was && c.currentTime - was.t < 1200) for (const k of m.marks || []) if (k <= was.pos) from = k;
    const wait = .03 + (old && !old.done ? (from ? 0 : Math.min(.9, fade * .4)) : 0), t = c.currentTime + wait; a.gain.value = 0; a.gain.setValueCurveAtTime(UP, t, from ? Math.max(.3, fade) : Math.min(.12, fade + .01)); src.start(t, from); this.leave(old, fade);
    const s = this.cur = { name, real, src, a, b, t, from, m }; src.onended = () => { b.disconnect(); s.done = true; if (this.cur === s && !m.loop) { this.cur = null; this.want = null; if (then) { const id = this.mid; setTimeout(() => { if (id === this.mid) this.music(then, { fade: 2 }); }, 900); } } };
    if (!this.offline) setTimeout(() => { if (this.cur === s) for (const n of NEXT[real] || []) this.bytes(n); }, 4000);
  }
  leave(s, fade) { if (!s || s.out || s.done) return; s.out = true; const t = this.ctx.currentTime, d = Math.max(.05, fade); s.b.gain.setValueCurveAtTime(DOWN, t, d); try { s.src.stop(Math.max(t, s.t) + d + .02); } catch { /* 이미 끝난 곡 */ } if (s.m.loop) { let p = s.from + Math.max(0, t - s.t); const L = s.m.loop[1] - s.m.loop[0]; while (p > s.m.loop[1]) p -= L; if (p >= L) p -= L; this.left[s.real] = { pos: p, t }; } }
  // 지금 나오는 곡과 그 곡의 몇 초째인지
  get playing() { const s = this.cur; if (!s) return null; const L = s.m.loop ? s.m.loop[1] - s.m.loop[0] : 0; let p = s.from + Math.max(0, this.ctx.currentTime - s.t); if (L) while (p > s.m.loop[1]) p -= L; return { name: s.name, file: s.real, pos: p, dur: s.m.loop ? L : s.m.dur }; }

  // ── 느린 시간 ── 물속처럼 먹먹하고 낮게. 화면 소리는 그대로 둔다
  slow(on) {
    on = !!on; if (this.dead || on === this.slowOn) return; this.slowOn = on; const t = this.ctx.currentTime, k = on ? SLOW.fx : 1, was = this.tempo; this.tempo = k; for (const g of Object.values(this.groups)) for (const v of g.v) if (!v.dry && !v.gone) { v.src.playbackRate.setTargetAtTime(v.rate * k, t, on ? .07 : .05); v.end = t + (v.end - t) * was / k; }
    for (const h of this.extra) h.src?.playbackRate.setTargetAtTime(k, t, on ? .09 : .06); this.cur?.src.playbackRate.setTargetAtTime(on ? SLOW.music : 1, t, on ? .12 : .08); this.song.gain.setTargetAtTime(on ? db(SLOW.music_db) : 1, t, .1); for (const f of [this.slowFx, this.slowMusic]) f.detune.setTargetAtTime(on ? SLOW.cut : 0, t, on ? .1 : .13);
    if (on && !this.wash) this.makeWash(); this.soak(on); this.wash?.gain.setTargetAtTime(on ? SLOW.wash : 0, t, on ? .1 : .3); this.play(on ? 'slow-in' : 'slow-out');
  }
  // 울림은 쉬는 동안에도 계산을 하므로 느린 시간에만 이어 붙이고, 여운이 다 사라지면 떼어 낸다
  soak(on) { clearTimeout(this.dry); if (!this.wash) return; if (on && !this.wet) { this.wet = true; this.slowFx.connect(this.wash); this.room.connect(this.vFx); } else if (!on && this.wet && !this.offline) this.dry = setTimeout(() => { if (this.slowOn || !this.wet) return; this.wet = false; this.slowFx.disconnect(this.wash); this.room.disconnect(); }, 4000); }
  makeWash() { const c = this.ctx, n = c.sampleRate * 2.2 | 0, b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const x = b.getChannelData(k); let y = 0, z = 0; for (let i = 0; i < n; i++) { y += (rnd() - y) * .09; z += (y - z) * .09; x[i] = z * Math.exp(-i / c.sampleRate * 3) * Math.min(1, i / 900); } } const v = this.room = c.createConvolver(); v.buffer = b; this.wash = c.createGain(); this.wash.gain.value = 0; this.wash.connect(v); }

  // ── 음량 ── 0~1. 처음 값(전체 .8, 음악 .6, 효과음 .8)에서 만든 세기 그대로 나온다
  volume(v = {}) { if (v) for (const k of ['master', 'music', 'effect']) if (v[k] !== undefined) this.vols[k] = clamp(v[k]); if (this.dead) return; const t = this.ctx.currentTime, q = (x, k) => k * Math.pow(x, 1.6); for (const [n, x] of [[this.master, q(this.vols.master, 1.7)], [this.vMusic, q(this.vols.music, 1.8)], [this.vFx, q(this.vols.effect, 1.43)]]) this.ready ? n.gain.setTargetAtTime(x, t, .03) : n.gain.value = x; this.ready = true; }
  // 살펴보기용
  stats() { if (this.dead) return { dead: true }; const now = this.ctx.currentTime, voices = {}; let all = 0; for (const k in this.groups) { const n = this.groups[k].v.filter(v => v.end > now).length; if (n) voices[k] = n; all += n; } return { state: this.ctx.state, voices: all, by: voices, ...this.count, files: [...this.files.values()].filter(f => f.buf).length, bad: [...this.files].filter(f => f[1].bad).map(f => f[0]), press: +this.press.reduction.toFixed(1), slow: this.slowOn, music: this.playing }; }
  // 화면을 떠날 때: 싸움터 소리를 모두 멈춘다
  quiet(fade = .5) { if (this.dead) return; for (const g of Object.values(this.groups)) for (const v of g.v) this.cut(v, fade / 4); this.windSet = false; for (const k in LAYER) this.lv[k] = 0; this.battle({}); if (this.slowOn) this.slow(false); }
}
