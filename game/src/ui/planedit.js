// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 진을 고치는 셈: 부대를 고르고 옮기고 넓히고, 병종과 대열과 간격을 바꾸고, 되돌린다. 그리는 것은 없다(planboard.js, planpage.js가 이것을 쓴다). 자리를 정하는 규칙은 모두 battle/plan.js의 것이다.
//   const E = new Edit({ who: [{ id, troop, men, post }, …], zone: zoneOf(땅, 지키나), plan });      E.placed  지금 선 자리(seatAll)      E.sel  고른 것(부대는 keyOf(q), 장수는 OFF + k)
//   E.solo = true; E.look()      한 명만 나설 때의 진을 본다
//   고치는 일은 모두 true(바뀜), false(그대로), null(설 데가 없음) 가운데 하나를 돌려준다
import { seatAll, toPlan, freeSpot, boxOf, blockOf, widest, flip, twin, cleanPlan, KINDS } from '../battle/plan.js';
import { TYPE, TYPE_KEY } from '../battle/const.js';

export const OFF = 100, keyOf = q => q.k * 8 + q.slot, ownOf = o => (KINDS.includes(o?.troop) ? o.troop : 'spear');
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), same = (a, b) => JSON.stringify(a) === JSON.stringify(b), now = () => performance.now();
// 네모: 폭과 깊이가 같아지는 한 줄의 사람 수. 줄지어: 세 줄로
export const square = q => clamp(Math.round(Math.sqrt(q.n * q.rs / q.fs)), 1, q.n), three = q => Math.max(1, Math.ceil(q.n / 3));
// 두 부대 사이에 두어야 하는 틈(옆 l, 앞뒤 f). 숫자는 plan.js의 것이라 거기에 물어본다
const DEEP = 5, PUSH = 15, GAP = new Map(), apart = (a, b, tight = 1) => { const key = `${!!a.ride}${!!b.ride}${tight}`, box = ride => ({ f: 0, d: 0, z: 0, h: 0, ride: !!ride }), ask = (half, tight) => freeSpot(box(a.ride), [box(b.ride)], { front: 0, back: 99, half }, { front: 0, tight }); if (!GAP.has(key)) GAP.set(key, { l: Math.abs(ask(99, 1).z), f: Math.abs(ask(0, tight).f) }); return GAP.get(key); };      // DEEP: 나란히 설 때 이보다 많은 줄로 깊어지면 겹을 늘린다. PUSH: 둘이 자리를 바꿀 때 다른 부대가 밀려나도 되는 끝(m)
export const shapeOf = q => (q.shape !== 'rows' ? q.shape : q.F === square(q) ? 'box' : 'rows');

export class Edit {
  constructor({ who, zone, plan = null, solo = false }) {
    this.all = who.filter(Boolean).map(o => ({ ...o, post: o.post === 'rear' ? 'rear' : 'front' })); this.duo = this.all.length > 1; this.solo = solo || !this.duo; this.zone = zone; this.plan = cleanPlan(plan) || { style: 'base' };
    this.first = this.snap(); this.sel = new Set(); this.back = []; this.fore = []; this.held = null; this.tag = null; this.at = 0; this.look();
  }
  get who() { return this.solo ? [this.all[0]] : this.all; }
  snap() { return { plan: this.plan, post: this.all.map(o => o.post) }; }
  load(s) { this.plan = s.plan; s.post.forEach((p, i) => { this.all[i].post = p; }); return this.look(); }
  look() { const P = this.placed = seatAll(this.plan, this.who, this.zone); this.by = new Map(P.squads.map(q => [keyOf(q), q])); for (const k of this.sel) if (k < OFF ? !this.by.has(k) : !P.offs[k - OFF]) this.sel.delete(k); return P; }
  get opt() { return { front: this.placed.front, tight: this.placed.tight }; }

  // ── 고르기 ──
  get squads() { return this.placed.squads.filter(q => this.sel.has(keyOf(q))); }                       // 고른 부대들
  keys(fn = () => true) { return new Set(this.placed.squads.filter(fn).map(keyOf)); }
  pick(keys, add = false) { const was = [...this.sel].join(); if (!add) this.sel.clear(); for (const k of keys) this.sel.add(k); return was !== [...this.sel].join(); }
  toggle(k) { this.sel.has(k) ? this.sel.delete(k) : this.sel.add(k); }
  alike(q) { return this.keys(p => p.kind === q.kind && p.ride === q.ride); }                           // 같은 병종의 부대 모두. 걷는 부대와 말 탄 부대는 따로

  // ── 적고 되돌리기 ── 같은 일을 이어서 하면(tag: 굴리기, 화살표) 되돌리기 한 번에 함께 돌아간다. hold와 release 사이의 일도 한 번으로 친다(손잡이를 끄는 동안)
  put(plan, tag = null, post = null) {
    const was = this.snap(), next = { plan, post: post || was.post }, fit = this.placed.fits; if (same(was, next)) return false; this.load(next); if (fit && !this.placed.fits) { this.load(was); return null; }
    if (!this.held) { const t = now(); if (!tag || tag !== this.tag || t - this.at > 900) this.back.push(was); if (this.back.length > 300) this.back.shift(); this.tag = tag; this.at = t; this.fore = []; } return true;
  }
  hold() { this.held = this.snap(); }
  release() { const h = this.held; this.held = null; this.tag = null; if (!h || same(h, this.snap())) return false; this.back.push(h); this.fore = []; return true; }
  undo() { const s = this.back.pop(); if (!s) return false; this.fore.push(this.snap()); this.tag = null; this.load(s); return true; }
  redo() { const s = this.fore.pop(); if (!s) return false; this.back.push(this.snap()); this.tag = null; this.load(s); return true; }
  reset() { return this.put(this.first.plan, null, this.first.post); }
  get fresh() { return same(this.first, this.snap()); }                                               // 열었을 때 그대로인가

  // 선 그대로를 진으로 적는다. 한 명일 때의 진을 미리 짜 둔 모양에서 고치기 시작하면, 둘일 때의 모양도 함께 적어 두어 그대로 남긴다
  write(placed = this.placed) {
    const was = this.plan.lanes ? this.plan : this.solo && this.duo ? toPlan(seatAll(this.plan, this.all, this.zone), this.all) : null, p = toPlan(placed, this.who, was);
    // 한 장수의 부대에 병종이 섞여 있으면 제 병종도 이름을 적는다: 다른 장수가 이 자리에 서도 '앞은 방패, 뒤는 활'이 그대로 남는다
    placed.offs.forEach((o, k) => { if (!o) return; const L = placed.squads.filter(q => q.k === k), mix = new Set(L.map(q => q.kind)).size > 1, own = ownOf(this.who[k]), S = p.lanes[this.solo ? 2 : k].seats; for (const q of L) S[q.slot].kind = mix || q.kind !== own ? q.kind : null; });
    return p;
  }

  // ── 옮기기 ── 앞으로 df, 아래로 dz만큼 옮겨 갈 때 설 자리 Map(부대 → { f, z }). 겹치면 가장 가까운 빈자리로, 여럿이면 되도록 서로의 모양을 지킨 채. 설 데가 없으면 null
  rest(keys, df, dz) {
    const { placed: P, zone, opt } = this, room = zone.back - P.front, mine = P.squads.filter(q => keys.has(keyOf(q))), fixed = P.squads.filter(q => !keys.has(keyOf(q))).map(boxOf), out = new Map(); if (!mine.length) return out;
    const lim = (lo, hi, v) => (lo > hi ? v : clamp(v, lo, hi)); df = lim(Math.max(...mine.map(q => q.depth - room - q.f)), Math.min(...mine.map(q => -q.f)), df); dz = lim(Math.max(...mine.map(q => q.half - zone.half - q.z)), Math.min(...mine.map(q => zone.half - q.half - q.z)), dz);
    const want = mine.map(q => ({ ...boxOf(q), key: keyOf(q), f: q.f + df, z: q.z + dz }));
    if (want.length > 1) for (let n = 0, sf = 0, sz = 0; n < 6; n++) {
      let far = .06, by = null, lost = false; for (const b of want) { const w = { ...b, f: b.f + sf, z: b.z + sz }, p = freeSpot(w, fixed, zone, opt); if (!p) { lost = true; break; } const d = Math.hypot(p.f - w.f, p.z - w.z); if (d > far) { far = d; by = [p.f - w.f, p.z - w.z]; } }
      if (lost) break; if (!by) { for (const b of want) out.set(b.key, { f: Math.min(0, b.f + sf), z: b.z + sz }); return out; } sf += by[0]; sz += by[1];
    }
    const done = [...fixed]; for (const b of want.sort((a, c) => c.f - a.f)) { const p = freeSpot(b, done, zone, opt); if (!p) return null; done.push({ ...b, f: p.f, z: p.z }); out.set(b.key, { f: p.f, z: p.z }); } return out;
  }
  place(at, tag) { return this.put(this.write({ ...this.placed, squads: this.placed.squads.map(q => { const p = at.get(keyOf(q)); return p ? { ...q, ...p } : q; }) }), tag); }
  move(keys, df, dz, tag) { const at = this.rest(keys, df, dz); return at ? this.place(at, tag) : null; }
  // 두 부대가 자리를 맞바꾼다. 앞뒤나 위아래로 떨어져 있으면 바깥쪽 끝에 맞춘다(크기가 달라도 둘레가 그대로 있게). 저마다의 모습으로 갔을 때 다른 부대가 밀려나면 그 자리에 있던 부대의 모습(대열, 한 줄, 간격)을 따라 선다. 다른 부대가 멀리 밀려나야만 하면 바꾸지 않는다(null)
  swap(a, b) {
    const p = this.by.get(a), q = this.by.get(b); if (!p || !q || p === q) return false; const keys = new Set([a, b]), [fore, rear] = p.f >= q.f ? [p, q] : [q, p], [up, down] = p.z <= q.z ? [p, q] : [q, p], apartF = fore.f - fore.depth > rear.f, apartZ = up.z + up.half < down.z - down.half;
    const like = o => ({ shape: o.shape, row: o.shape === 'rows' ? o.F : 0, gap: o.seat.gap ?? 1 }), way = (edge, copy) => w => { const o = keyOf(w) === a ? q : p, c = copy ? like(o) : {}, n = copy ? this.form(w, c) : w; return { ...c, f: !edge || !apartF ? o.f : o === fore ? fore.f : rear.f - rear.depth + n.depth, z: !edge || !apartZ ? o.z : o === up ? up.z - up.half + n.half : down.z + down.half - n.half }; };
    const old = new Map(this.placed.squads.map(w => [keyOf(w), w])), push = P => Math.max(0, ...P.squads.filter(w => !keys.has(keyOf(w))).map(w => Math.hypot(w.f - old.get(keyOf(w)).f, w.z - old.get(keyOf(w)).z))); let best = null, bd = PUSH;
    for (const front of [this.placed.front, this.zone.lead]) { for (const fn of !p.ride === !q.ride ? [way(true), way(false), way(true, true), way(false, true)] : [way(true)]) { const P = this.ahead(() => this.change(keys, fn, null, true, front)), d = P ? push(P) : 1e9; if (d < bd) { bd = d; best = [fn, front]; } if (d < 1) break; } if (best) break; } return best ? this.change(keys, best[0], null, true, best[1]) : null;
  }
  // 장수의 자리. 부대와 겹치지 않는 가장 가까운 곳, 앞 선보다 조금 앞까지 나설 수 있다
  offAt(k, f, z) { const { placed: P, zone } = this, o = P.offs[k]; if (!o) return null; return freeSpot({ f, d: 0, z, h: .6, ride: false }, [...P.squads.map(boxOf), ...P.offs.filter(x => x && x !== o).map(x => ({ f: x.f, d: 0, z: x.z, h: .6, ride: false }))], zone, { ...this.opt, top: Math.min(zone.ahead, P.front - zone.front + zone.ahead) }); }
  moveOff(k, f, z, tag) { const p = this.offAt(k, f, z); if (!p) return null; const o = this.placed.offs[k]; return this.put(this.write({ ...this.placed, offs: this.placed.offs.map(x => (x === o ? { ...o, own: true, f: p.f, z: p.z, l: (p.z - o.zc) * o.sg } : x)) }), tag); }
  post(k, v) { const p = this.plan.lanes ? this.write() : this.plan, i = this.solo ? 2 : k; if (p.lanes?.[i]?.off) p.lanes[i].off = null; return this.put(p, null, this.all.map((o, j) => (j === k ? v : o.post))); }

  // ── 줄을 그어 세우기 ── a와 b는 그은 줄의 두 끝 { f, z }. 앞줄이 그 줄 위에 서고 줄의 길이가 앞줄의 너비가 된다. 여럿이면 위아래의 차례대로 줄을 나누어 맡고, 줄이 짧아 나란히 못 서면 뒤에 있던 부대가 뒤로 겹겹이 선다
  // 앞뒤로 길게 그으면 폭은 그대로 두고 그 줄을 따라 앞에서 뒤로 늘어선다. 걸리는 둘레의 부대는 비켜선다
  line(keys, a, b) {
    const f0 = this.placed.front, f1 = this.zone.lead, more = f0 > f1 + .1;      // 병사가 많아 땅이 꽉 찼으면 차례로 물러선다: 앞 선을 내어 자리를 만들고, 폭을 그대로 두고, 가까운 빈자리로 간다
    for (const [front, keep, loose] of [[f0], more && [f1], [f0, true], more && [f1, true], [f0, false, true], [f0, true, true]].filter(Boolean)) { const r = this.along(keys, a, b, front, keep, loose); if (r !== null) return r; } return null;
  }
  along(keys, a, b, front, keep = false, loose = false) {
    const { placed: P, zone } = this, L = P.squads.filter(q => keys.has(keyOf(q))).sort((p, q) => Math.round(q.f / 4) - Math.round(p.f / 4) || p.z - q.z), room = zone.back - front, at = new Map(); if (!L.length) return false;
    const lim = p => ({ f: clamp(p.f, -room, 0), z: clamp(p.z, -zone.half, zone.half) }), ends = [lim(a), lim(b)], [p, r] = ends.sort((x, y) => x.z - y.z), wide = r.z - p.z, deep = Math.abs(p.f - r.f), set = q => !keep && q.shape === 'rows', wants = q => (set(q) ? (Math.ceil(q.n / DEEP) - 1) * q.fs : q.half * 2);
    if (deep > 2 * wide) {      // 앞뒤로 늘어서기. 줄이 넉넉하면 그만큼 사이를 벌린다
      const [x, y] = p.f > r.f ? [p, r] : [r, p], need = L.reduce((s, q, i) => s + q.depth + (i ? apart(L[i - 1], q, P.tight).f : 0), 0), more = L.length > 1 ? Math.max(0, deep - need) / (L.length - 1) : 0; let f = Math.min(0, x.f + Math.max(0, need - room - x.f));
      L.forEach((q, i) => { if (i) f -= L[i - 1].depth + apart(L[i - 1], q, P.tight).f + more; at.set(keyOf(q), { f, z: x.z + (y.z - x.z) * clamp((x.f - f) / deep, 0, 1) }); });
    } else {
      const gaps = T => T.slice(1).map((q, i) => apart(T[i], q, P.tight).l), sum = A => A.reduce((s, v) => s + v, 0), split = c => { const t = Math.ceil(L.length / c), out = []; for (let i = 0, k = 0; k < t; k++) { const n = Math.floor(L.length / t) + (k < L.length % t ? 1 : 0); out.push(L.slice(i, i += n).sort((p, q) => p.z - q.z || q.f - p.f)); } return out; };
      let c = L.length; while (c > 1 && split(c).some(T => sum(T.map(wants)) + sum(gaps(T)) > wide + .01)) c--; let back = 0, last = null; const low = [];
      for (const T of split(c)) {      // 한 겹씩: 사람 수에 맞게 줄을 나누고, 남는 길이는 고르게 벌린다
        const G = gaps(T), rows = T.filter(set), free = Math.max(0, wide - sum(G) - sum(T.map(q => (set(q) ? 0 : q.half * 2)))), all = sum(rows.map(q => q.n * q.fs)), W = T.map(q => (set(q) ? this.form(q, { row: clamp(Math.floor(free * q.n / all + 1e-6) + 1, 1, this.most(q)) }) : q)), full = sum(W.map(q => q.half * 2)) + sum(G), more = Math.max(0, wide - full) / T.length; if (last) back += Math.max(...last.map(q => q.depth)) + apart({ ride: last.some(q => q.ride) }, { ride: T.some(q => q.ride) }, P.tight).f; let z = more ? p.z + more / 2 : clamp((p.z + r.z - full) / 2, -zone.half, Math.max(-zone.half, zone.half - full));
        W.forEach((q, i) => { const mid = z + q.half, k = wide > .1 ? clamp((mid - p.z) / wide, 0, 1) : .5, f = p.f + (r.f - p.f) * k - back; at.set(keyOf(q), { f, z: mid, ...(set(q) ? { row: q.F } : {}) }); low.push(f - q.depth); z += q.half * 2 + (G[i] || 0) + more; }); last = W;
      }
      const over = -room - Math.min(...low); if (over > 0) for (const v of at.values()) v.f = Math.min(0, v.f + over);      // 뒤가 모자라면 그만큼 앞으로
    }
    return this.change(keys, q => at.get(keyOf(q)) || null, null, true, front, loose);
  }
  // 고쳐 보고 선 자리만 돌려준 뒤 도로 놓는다(적어 두지 않는다). 설 데가 없으면 null
  ahead(fn) { const was = this.snap(), held = this.held; this.held = was; const P = fn() === null ? null : this.placed; this.load(was); this.held = held; return P; }

  // ── 바꾸기 ── fn(부대) → { kind, shape, row, gap, f, z } 가운데 바꿀 것. 바꾼 부대가 먼저 자리를 잡고 둘레의 부대가 비켜선다
  form(q, c) { const kind = c.kind || q.kind, type = TYPE_KEY.indexOf(kind), mv = q.ride ? TYPE.CAV : type, seat = { ...q.seat, kind: kind === ownOf(this.who[q.k]) ? null : kind }; for (const n of ['shape', 'row', 'gap']) if (c[n] !== undefined) seat[n] = c[n]; return { ...q, ...blockOf(q.n, mv, seat, this.zone.half, this.placed.tight), kind, type, mv, seat, f: c.f ?? q.f, z: c.z ?? q.z }; }
  change(keys, fn, tag, stay = false, front = 0, loose = false) {
    const { placed: P, zone } = this, opt = front ? { ...this.opt, front } : this.opt, hot = [], cold = []; let any = false; for (const q of P.squads) { const c = keys.has(keyOf(q)) ? fn(q) : null; if (c) any = true; (keys.has(keyOf(q)) ? hot : cold).push(c ? this.form(q, c) : q); } if (!any) return false;
    // 자리를 내는 세 가지 길 가운데 병사들이 가장 적게 움직이는 것: 부딪친 부대만 비켜선다, 차례로 밀려난다, 바꾼 부대가 스스로 빈자리로 간다(stay면 이 길은 쓰지 않는다: 손잡이는 마우스를 따라야 한다). front를 주면 그 앞 선에서 셈하고, 길이 없으면 뒤섞지 않고 그만둔다. loose면 그때 바꾼 부대가 가까운 빈자리로 간다
    const far = q => Math.min(...hot.map(b => Math.hypot(b.f - b.depth / 2 - q.f + q.depth / 2, b.z - q.z))), at = (L, fixed) => { const done = fixed.map(boxOf), out = []; for (const q of L) { const p = freeSpot(boxOf(q), done, zone, opt); if (!p) return null; const r = { ...q, f: p.f, z: p.z }; done.push(boxOf(r)); out.push(r); } return out; };
    hot.sort((a, b) => b.f - a.f); cold.sort((a, b) => far(a) - far(b)); const ways = [], add = L => { if (L) ways.push(L); }, H = at(hot, []);
    if (H) { const hit = cold.filter(q => { const p = freeSpot(boxOf(q), H.map(boxOf), zone, opt); return !p || Math.hypot(p.f - q.f, p.z - q.z) > .05; }), keep = cold.filter(q => !hit.includes(q)), M = at(hit, [...H, ...keep]); add(M && [...H, ...keep, ...M]); add(at([...hot, ...cold], [])); }
    if (!stay || (loose && !ways.length)) { const B = at(hot, cold); add(B && [...B, ...cold]); }
    const from = new Map([...hot, ...cold].map(q => [keyOf(q), q])), cost = L => L.reduce((s, q) => { const o = from.get(keyOf(q)), d = Math.hypot(q.f - o.f, q.z - o.z); return s + (d < .06 ? 0 : d + 2); }, 0), best = ways.sort((a, b) => cost(a) - cost(b))[0]; if (front && !best) return null;
    return this.put(this.write({ ...P, squads: best || [...hot, ...cold] }), tag);
  }
  most(q) { return widest(q.n, q.mv, q.seat.gap ?? 1, this.zone.half); }
  setKind(keys, kind) { return this.change(keys, q => (q.kind === kind ? null : { kind })); }
  setGap(keys, gap) { return this.change(keys, q => ((q.seat.gap ?? 1) === gap ? null : { gap })); }
  setShape(keys, s) { return this.change(keys, q => (shapeOf(q) === s ? null : s === 'box' ? { shape: 'rows', row: square(q) } : s === 'rows' ? { shape: 'rows', row: three(q) } : { shape: s })); }
  // 이어서 굴리면 처음 모습에서 다시 셈한다: 넓혔다가 도로 좁히면 비켜섰던 둘레의 부대도 제자리로 돌아온다
  setRow(keys, by, tag) {
    const on = tag && tag === this.tag && this.run?.tag === tag && now() - this.at <= 900 ? this.run : null, cur = this.snap(), n = (on?.n || 0) + by, base = on?.base || cur, F = q => clamp(q.F + n, 1, this.most(q)); if (on) this.load(base);
    const r = this.change(keys, q => (q.shape !== 'rows' || F(q) === q.F ? null : { row: F(q) }), tag); if (r === null || (r === false && same(cur, this.snap()))) { this.load(cur); return r; } this.run = { tag, n, base }; this.at = now(); return true;
  }
  // 옆 손잡이: side -1 위쪽 끝, 1 아래쪽 끝을 끌어 한 줄에 F명. 맞은편 끝은 그대로 있고, 땅의 끝에서는 거기까지만. 끄는 동안 언제나 처음 모습(held)에서 다시 셈한다
  widen(key, side, F) { const cur = this.snap(); this.load(this.held); const q0 = this.by.get(key), room = side > 0 ? this.zone.half - q0.z + q0.half : q0.z + q0.half + this.zone.half; F = clamp(F, 1, Math.max(1, Math.floor(room / q0.fs + 1.02))); const half = (F - 1) / 2 * q0.fs, r = this.change(new Set([key]), q => ({ row: F, z: q.z + side * (half - q.half) }), null, true); if (r === null) this.load(cur); return r; }
  auto(keys) { const p = this.write(); for (const k of keys) { const i = k >= OFF ? k - OFF : k >> 3, L = p.lanes[this.solo ? 2 : i]; if (k >= OFF) L.off = null; else L.seats[k & 7] = null; } return this.put(p); }

  // ── 한꺼번에 ──
  style(s) { if (!(this.solo && this.duo)) return this.put({ style: s }); const p = this.write(), who = this.who; return this.put({ lanes: [p.lanes[0], p.lanes[1], toPlan(seatAll({ style: s }, who, this.zone), who).lanes[2]] }); }
  // 간직할 모습: 미리 짜 둔 모양이면 지금 선 자리를 적어 그것을 지금의 진으로 삼는다(보이는 것은 그대로)
  keep() { if (!this.plan.lanes) { const was = this.fresh; this.plan = this.write(); this.look(); if (was) this.first = this.snap(); } return this.plan; }
  use(plan) { const p = cleanPlan(plan); return p ? this.put(p) : false; }
  flip() { const p = this.write(), q = flip(p); if (this.solo) return this.put({ lanes: [p.lanes[0], p.lanes[1], q.lanes[2]] }); [0, 1].forEach(k => { if (q.lanes[k]?.off) q.lanes[k].off.id = this.all[k].id; }); return this.put(q, null, [this.all[1].post, this.all[0].post]); }
  twin(from) { const p = twin(this.write(), from), o = p.lanes[from].off; if (o) p.lanes[1 - from].off = { ...o, id: this.all[1 - from].id }; return this.put(p, null, [this.all[from].post, this.all[from].post]); }
  // 병종마다 몇 명인지, 그 가운데 말 탄 병사
  count(k = null) { const n = {}; let ride = 0; for (const q of this.placed.squads) if (k === null || q.k === k) { n[q.kind] = (n[q.kind] || 0) + q.n; if (q.ride) ride += q.n; } return { ...n, ride }; }
}
