// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 무장기가 덮는 땅. 계산(cast.js)과 컴퓨터의 겨눔(sense.js)과 그림(gfx/aim.js)과 시험이 모두 이 모양을 본다. 쓰러뜨리는 무장기라면 이 안에 선 적병은 쓰러진다.
const DEG = Math.PI / 180;
export const RUN = 1.4, EYE = 1.3;                       // 달리는 무장기가 말의 길이만큼 더 닿는 거리(m), 나란히 나아가는 회오리의 사이(반지름의 배수)
export const HOT = 2.2;                                  // 불의 벽이 태우는 폭의 절반(m)
export const HERD = { a: 120, L: 30, out: .8 };          // 맹수 떼가 돌아다니는 부채꼴(도, m). 이 밖으로는 나가지 않는다 · out 처음에 흩어지는 폭(부채꼴의 몫)
export const ZIG = { at: .55, R: .95 };                  // 오가며 꿰뚫는 무장기(zig)가 벗어나지 않는 둘레: 길이의 이만큼 앞이 가운데, 이만큼이 반지름
const strip = (x, z, dx, dz, a0, a1, h) => ({ x: x + dx * (a0 + a1) / 2, z: z + dz * (a0 + a1) / 2, R: Math.hypot((a1 - a0) / 2, h), has: (X, Z, p = 0) => { const ox = X - x, oz = Z - z, a = ox * dx + oz * dz; return a >= a0 - p && a <= a1 + p && Math.abs(ox * -dz + oz * dx) <= h + p; } });
const disc = (x, z, r) => ({ x, z, R: r, has: (X, Z, p = 0) => (X - x) ** 2 + (Z - z) ** 2 <= (r + p) ** 2 });
const wedge = (x, z, dx, dz, r, half) => ({ x, z, R: r, has: (X, Z, p = 0) => { const ox = X - x, oz = Z - z, d = Math.hypot(ox, oz); return d <= r + p && (d < 1.2 || Math.abs(Math.atan2(dx * oz - dz * ox, dx * ox + dz * oz)) <= half + p / d); } });
const any = (x, z, R, L) => ({ x, z, R, has: (X, Z, p = 0) => L.some(q => q.has(X, Z, p)) });

// 곧은 길로 이루어진 모양의 길들 [{ x, z 길이 시작되는 곳, dx, dz 뻗는 쪽, L 길이 }]. (dx, dz)는 겨눈 쪽, turn은 star의 다음 차례에 반 칸 돌린 만큼
//   line 하나 · fan 부챗살 · lanes 나란히 · cross 두 길이 L의 절반에서 엇갈림(옆으로 gap만큼 벌어져 시작함) · star 둘레로 고르게 · converge 겨눈 곳 (ax, az)에서 서로 엇갈림
export function lanesOf(h, x, z, dx, dz, ax = x, az = z, turn = 0) {
  const a0 = Math.atan2(dz, dx), way = a => [Math.cos(a), Math.sin(a)], many = f => Array.from({ length: h.n }, (_, i) => f(i, i - (h.n - 1) / 2));
  switch (h.k) {
    case 'fan': return many((i, c) => { const [u, v] = way(a0 + c * (h.a || 0) * DEG); return { x, z, dx: u, dz: v, L: h.L }; });
    case 'lanes': return many((i, c) => ({ x: x - dz * c * h.gap, z: z + dx * c * h.gap, dx, dz, L: h.L }));
    case 'cross': return [-1, 1].map(s => { const L = Math.hypot(h.L, h.gap), u = (dx * h.L + dz * s * h.gap) / L, v = (dz * h.L - dx * s * h.gap) / L; return { x: x - dz * s * h.gap / 2, z: z + dx * s * h.gap / 2, dx: u, dz: v, L }; });
    case 'star': return many(i => { const [u, v] = way(a0 + (i + turn / 2) * 2 * Math.PI / h.n); return { x, z, dx: u, dz: v, L: h.L }; });
    case 'converge': return many((i, c) => { const [u, v] = way(a0 + c * Math.PI / h.n); return { x: ax - u * h.L / 2, z: az - v * h.L / 2, dx: u, dz: v, L: h.L }; });
    default: return [{ x, z, dx, dz, L: h.L }];
  }
}
// 휘어 나가는 모양: 길을 s만큼 나아간 곳이 겨눈 줄에서 옆으로 얼마나 벗어나 있나(m). snake 구불구불(처음 6m는 곧게 나온다) · curve 양옆으로 퍼졌다가 다시 모임, b는 가장 벌어진 폭
export const bowsOf = h => (h.k === 'curve' ? Array.from({ length: h.n }, (_, i) => h.bow * (h.n > 1 ? 2 * i / (h.n - 1) - 1 : 1)) : [0]);
export const bend = (h, s, b = 0) => (h.k === 'snake' ? h.amp * Math.sin(2 * Math.PI * h.turns * s / h.L) * Math.min(1, s / 6) : b * Math.sin(Math.PI * s / h.L));
export const lastOf = r => (Array.isArray(r) ? r[r.length - 1] : r);                                       // 벨 때마다 넓어지는 무장기는 마지막 반지름

// h 모양(넓이까지 셈한 officer.sk[i].shape), (x, z) 장수, (ax, az) 겨눈 곳. → { x, z, R 이 둘레 밖에는 아무도 없다, has(X, Z, pad) 그 자리가 안인가(pad만큼 너그럽게) }
// of: 이 땅을 만든 재료. 다른 일꾼에게 보낼 때 이것으로 다시 만든다(clone.js)
export function areaOf(h, x, z, ax, az, dir = 1) { const A = shapeOf(h, x, z, ax, az, dir); A.of = [h, x, z, ax, az, dir]; return A; }
function shapeOf(h, x, z, ax, az, dir) {
  let dx = ax - x, dz = az - z, d = Math.hypot(dx, dz); if (d < .5) { dx = dir; dz = 0; d = 1; ax = x + dir; az = z; } dx /= d; dz /= d; if (h.range && d > h.range) { ax = x + dx * h.range; az = z + dz * h.range; }
  switch (h.k) {
    case 'scorch': return areaOf(h.of, x, z, ax, az, dir); case 'spot': return disc(h.x, h.z, h.r);
    case 'line': case 'part': case 'strip': case 'push': case 'salvo': case 'ray': return strip(x, z, dx, dz, 0, h.L, h.w / 2);
    case 'dash': case 'zig': return strip(x, z, dx, dz, 0, h.L + RUN, h.w / 2);
    case 'storm': return strip(x, z, dx, dz, -h.r, h.L + h.r, h.r * (1 + (h.n - 1) / 2 * EYE));
    case 'wall': return strip(ax, az, dx, dz, -HOT, HOT, h.W / 2);
    case 'slit': case 'belt': return strip(ax, az, dx, dz, -h.w / 2, h.w / 2, h.W / 2);
    case 'lunge': return any(x + dx * h.L / 2, z + dz * h.L / 2, h.L / 2 + h.r, [strip(x, z, dx, dz, 0, h.L, h.w / 2), disc(x + dx * h.L, z + dz * h.L, h.r)]);
    case 'fan': case 'lanes': case 'cross': case 'star': { const L = lanesOf(h, x, z, dx, dz); return any(x, z, h.L + h.w + (h.gap || 0) * (h.n || 2) / 2, L.map(q => strip(q.x, q.z, q.dx, q.dz, 0, q.L, h.w / 2))); }
    case 'converge': return any(ax, az, Math.hypot(h.L / 2, h.w / 2), lanesOf(h, x, z, dx, dz, ax, az).map(q => strip(q.x, q.z, q.dx, q.dz, 0, q.L, h.w / 2)));
    case 'snake': case 'curve': { const B = bowsOf(h), w = h.w / 2, side = h.k === 'snake' ? h.amp : h.bow; return { x: x + dx * h.L / 2, z: z + dz * h.L / 2, R: Math.hypot(h.L / 2, side + w), has: (X, Z, p = 0) => { const ox = X - x, oz = Z - z, a = ox * dx + oz * dz; if (a < -p || a > h.L + p) return false; const l = ox * -dz + oz * dx, s = Math.min(h.L, Math.max(0, a)); for (const b of B) if (Math.abs(l - bend(h, s, b)) <= w + p) return true; return false; } }; }
    case 'arc': return wedge(x, z, dx, dz, h.r, h.a * DEG / 2); case 'combo': return wedge(x, z, dx, dz, lastOf(h.r), h.a * DEG / 2);
    case 'gust': case 'barrage': return wedge(x, z, dx, dz, h.L, h.a * DEG / 2); case 'beasts': return wedge(x, z, dx, dz, h.L || HERD.L, HERD.a * DEG / 2);
    case 'smash': return disc(x + dx * h.at, z + dz * h.at, h.r);
    case 'ring': case 'spin': case 'taunt': case 'decoy': case 'zone': case 'orbit': case 'quake': case 'dance': case 'ward': return disc(x, z, h.r);
    case 'foe': return h.by === 'toss' ? disc(x - dx * h.back, z - dz * h.back, h.r) : disc(ax, az, h.r || 0);          // 등 뒤로 던진 적장이 떨어지는 자리
    case 'device': case 'stars': return disc(ax, az, h.R); case 'bounce': case 'flit': return disc(ax, az, h.jump * 1.4);
    default: return disc(ax, az, h.r || 0);                    // rain field leap charm blink lob flood
  }
}

// 그 무장기가 닿을 수 있는 땅 전부: 이 밖의 사람은 쓰러지지 않는다. 알리는 R의 땅은 이것이다. areaOf는 안에 선 사람이 모두 쓰러지는 땅이고, 둘이 다른 것은 오가며 꿰뚫는 무장기와, 이어서(echo) 사이사이로 한 번 더 뻗는 별뿐이다
export function boundOf(h, x, z, ax, az, dir = 1, echo = 0) { const A = boundsOf(h, x, z, ax, az, dir, echo); A.of = [h, x, z, ax, az, dir, echo]; return A; }
function boundsOf(h, x, z, ax, az, dir, echo) {
  if (h.k !== 'zig' && !(h.k === 'star' && echo)) return areaOf(h, x, z, ax, az, dir); let dx = ax - x, dz = az - z; const d = Math.hypot(dx, dz); if (d < .5) { dx = dir; dz = 0; } else { dx /= d; dz /= d; }
  if (h.k === 'star') return any(x, z, h.L + h.w, [0, 1].flatMap(turn => lanesOf(h, x, z, dx, dz, x, z, turn)).map(q => strip(q.x, q.z, q.dx, q.dz, 0, q.L, h.w / 2))); return disc(x + dx * h.L * ZIG.at, z + dz * h.L * ZIG.at, h.L * ZIG.R);
}

// 그 땅(areaOf)에서 가장 빨리 벗어나는 길 { d 거리(m), dx, dz }. 열여섯 쪽으로 far m까지 살피고, cost(dx, dz, d)가 있으면 그만큼을 거리에 더해 견준다. 밖에 서 있으면 d가 0이다. far 안에 나갈 데가 없으면 가운데에서 멀어지는 쪽
const WAYS = Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8), Math.sin(i * Math.PI / 8)]);
export function wayOut(A, x, z, far, step = 1, pad = 0, cost = null) {
  const b = { d: 0, dx: 0, dz: 0 }; if (!A.has(x, z, pad)) return b; let v = 1e9;
  for (const [u, w] of WAYS) for (let d = step; d <= far; d += step) { if (A.has(x + u * d, z + w * d, pad)) continue; const c = d + (cost ? cost(u, w, d) : 0); if (c < v) { v = c; b.d = d; b.dx = u; b.dz = w; } break; }
  if (v === 1e9) { const X = x - A.x, Z = z - A.z, m = Math.hypot(X, Z); b.d = far; b.dx = m > .1 ? X / m : 1; b.dz = m > .1 ? Z / m : 0; } return b;
}

// 원(a를 주면 그만큼 벌어진 부채꼴, 라디안)을 고르게 덮는 n개의 점과, 점마다 그린 작은 원이 전체를 빈틈없이 덮는 반지름 b. 전체 반지름을 1로 본다
const PAT = {};
export function cover(n, a = 0) {
  const key = n + '/' + a.toFixed(3); if (PAT[key]) return PAT[key]; let b = 0; const P = Array.from({ length: n }, (_, i) => { const r = Math.sqrt((i + .5) / n), t = a ? ((i * .6180339887 + .5) % 1 - .5) * a : i * 2.399963; return [r * Math.cos(t), r * Math.sin(t)]; });
  for (let x = -1; x <= 1; x += .05) for (let y = -1; y <= 1; y += .05) { if (Math.hypot(x, y) > 1 || (a && Math.abs(Math.atan2(y, x)) > a / 2)) continue; let m = 9; for (const p of P) m = Math.min(m, (p[0] - x) ** 2 + (p[1] - y) ** 2); b = Math.max(b, m); }
  return (PAT[key] = { P, b: Math.sqrt(b) + .02 });
}
