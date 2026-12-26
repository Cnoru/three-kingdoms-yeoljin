// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 천하 지도의 자리. 경위도를 지도 좌표로 바꾸고, 구울 때 만든 길을 읽어 준다.
//   xz([동경, 북위]) → [x, z]      x 동쪽(오른쪽), z 남쪽(보는 사람 쪽). 위도 1도 = 10
//   castleXZ(성id), placeXZ(특별한 곳 id) → [x, z]
//   roadLine(a, b)   a에서 b로 가는 길 → { pts: Float32Array [x,z,...] (고른 간격), len, at(t 0~1, out?) → {x, z, dx, dz}, via: [지나는 성id...] }
//                    두 성을 바로 잇는 길이 없으면(작은 판의 긴 길) 구워 둔 길을 이어 붙인다. 이을 수 없으면 곧은 선. 같은 길은 한 번만 만든다
//   LAND             지금 판이 쓰는 땅의 이름: ''는 예전 판(성 서른 곳과 열 곳), '-190'은 190년 판. 판마다 성과 길이 달라 땅을 따로 굽는다. useWorld로 판이 바뀌면 LAND, SITES, LINES가 함께 바뀐다
//   SITES            그 땅을 구울 때의 성(과 관문) [{ id, x, z, big, gate? }]. 순서가 곧 땅 번호다. 관문은 제 땅이 없다
//   LINES            구워 둔 길 { 'a-b': [x, z, …] }
//   DOM              땅을 구운 범위 { x, z(왼쪽 위 모서리), w, h }
//   nearestSites(ids) → { 땅의 성id: 그 땅을 맡을 성id }   지금 판에 없는 성의 땅은 길로 가장 가까운 성이 맡는다
import { CASTLE, PLACES, WORLD, onWorld } from '../../data/world.js';
import * as OLD from './roads.js';                                       // tools/map/bake.mjs가 만든 파일들. 손으로 고치지 않는다
import * as NEW from './roads-190.js';
export const DOM = OLD.DOM;                                              // 구운 범위는 두 땅이 같다
export let LAND = null, SITES = OLD.SITES, LINES = OLD.LINES;

export const xz = ([lon, lat]) => [(lon - 111.7) * 8.4, (32.85 - lat) * 10];
export const castleXZ = id => { const c = CASTLE[id]; if (c) return xz(c.ll); const s = SITES.find(v => v.id === id); return s ? [s.x, s.z] : [0, 0]; };
export const placeXZ = id => { const p = PLACES.find(v => v.id === id); return p ? xz(p.ll) : [0, 0]; };

const STEP = .25;                                                        // 길 점의 간격
function make(raw, via) {
  const n = raw.length / 2, cum = new Float64Array(n); for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + Math.hypot(raw[i * 2] - raw[i * 2 - 2], raw[i * 2 + 1] - raw[i * 2 - 1]);
  const len = cum[n - 1] || 1e-3, m = Math.max(2, Math.round(len / STEP) + 1), pts = new Float32Array(m * 2);
  for (let i = 0, k = 0; i < m; i++) { const s = len * i / (m - 1); while (k < n - 2 && cum[k + 1] < s) k++; const f = Math.min(1, Math.max(0, (s - cum[k]) / (cum[k + 1] - cum[k] || 1))); pts[i * 2] = raw[k * 2] + (raw[k * 2 + 2] - raw[k * 2]) * f; pts[i * 2 + 1] = raw[k * 2 + 1] + (raw[k * 2 + 3] - raw[k * 2 + 1]) * f; }
  return { pts, len, via, at(t, out = {}) {
    const u = Math.min(1, Math.max(0, t)) * (m - 1), i = Math.min(m - 2, Math.floor(u)), f = u - i, a = Math.max(0, i - 1) * 2, b = Math.min(m - 1, i + 2) * 2, j = i * 2;
    const dx = pts[b] - pts[a], dz = pts[b + 1] - pts[a + 1], l = Math.hypot(dx, dz) || 1; out.x = pts[j] + (pts[j + 2] - pts[j]) * f; out.z = pts[j + 1] + (pts[j + 3] - pts[j + 1]) * f; out.dx = dx / l; out.dz = dz / l; return out; } };
}
const flip = p => { const o = new Array(p.length); for (let i = 0, n = p.length / 2; i < n; i++) { o[i * 2] = p[(n - 1 - i) * 2]; o[i * 2 + 1] = p[(n - 1 - i) * 2 + 1]; } return o; };
const raw = (a, b) => LINES[a + '-' + b] || (LINES[b + '-' + a] && flip(LINES[b + '-' + a])) || null;
const lenOf = p => { let l = 0; for (let i = 2; i < p.length; i += 2) l += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return l; };
// 구워 둔 길로 만든 그물에서 가장 짧은 길 찾기
let NET = {}; const cache = new Map();
onWorld(() => { const k = WORLD === 'wide' || WORLD === 'small' ? '' : '-190', g = k ? NEW : OLD; if (k === LAND) return; LAND = k; SITES = g.SITES; LINES = g.LINES; cache.clear(); NET = {}; for (const [n, p] of Object.entries(LINES)) { const [a, b] = n.split('-'), l = lenOf(p); (NET[a] ||= []).push([b, l]); (NET[b] ||= []).push([a, l]); } });
function spread(from) { const d = {}, prev = {}, q = from.map(id => { d[id] = 0; return id; }), done = new Set(); for (;;) { let c = null; for (const id of q) if (!done.has(id) && (c === null || d[id] < d[c])) c = id; if (c === null) return { d, prev }; done.add(c); for (const [n, l] of NET[c] || []) if (!(d[n] <= d[c] + l)) { d[n] = d[c] + l; prev[n] = c; q.push(n); } } }
// 지금 판에 없는 성에서 두 길이 만나면 뾰족하게 꺾인다. 그 앞뒤를 조금 잘라 내고 둥글게 잇는다
function bend(p, q) {
  const cut = (a, D) => { const o = []; let s = 0, i = 2; for (; i < a.length; i += 2) { const l = Math.hypot(a[i] - a[i - 2], a[i + 1] - a[i - 1]); if (s + l >= D) { const f = (D - s) / (l || 1); o.push(a[i - 2] + (a[i] - a[i - 2]) * f, a[i - 1] + (a[i + 1] - a[i - 1]) * f); break; } s += l; } return o.concat(Array.from(a.slice(i))); };
  const D = l => Math.min(4.5, l * .42), a = flip(cut(flip(p), D(lenOf(p)))), b = cut(q, D(lenOf(q))), x = p[p.length - 2], z = p[p.length - 1], ax = a[a.length - 2], az = a[a.length - 1], bx = b[0], bz = b[1]; for (let i = 1; i < 14; i++) { const t = i / 14, u = 1 - t; a.push(u * u * ax + 2 * u * t * x + t * t * bx, u * u * az + 2 * u * t * z + t * t * bz); } return a.concat(b);
}
export function roadLine(a, b) {
  const key = a + '>' + b, had = cache.get(key); if (had) return had; let line, r = raw(a, b);
  if (r) line = make(r, [a, b]);
  else { const { prev } = spread([a]), chain = [b]; while (chain[0] !== a && prev[chain[0]]) chain.unshift(prev[chain[0]]);
    if (chain[0] === a && chain.length > 1) { let all = null; for (let i = 1; i < chain.length; i++) { const p = Array.from(raw(chain[i - 1], chain[i])); all = all ? bend(all, p) : p; } line = make(all, chain); }
    else line = make([...castleXZ(a), ...castleXZ(b)], [a, b]); }
  cache.set(key, line); return line;
}
export function nearestSites(ids) { const have = new Set(ids), own = {}; if (!have.size) return own; const src = SITES.filter(s => have.has(s.id)).map(s => s.id), { prev } = spread(src);
  for (const s of SITES) { let c = s.id; while (!have.has(c) && prev[c]) c = prev[c]; if (!have.has(c)) { let best = null, bd = 1e9; for (const id of src) { const [x, z] = castleXZ(id), d = Math.hypot(x - s.x, z - s.z); if (d < bd) { bd = d; best = id; } } c = best; } own[s.id] = c; } return own; }
