// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 구운 땅(assets/world/land.bin)을 읽고 푼다. 큰 셈이라 뒤에서 도는 일꾼(Worker)이 하고, 일꾼을 못 쓰면 그 자리에서 한다.
//   const d = await loadLand(땅 이름: '' 또는 '-190')  → {
//     nx, nz                       높이판의 칸 수(.1 단위 간격, 북서쪽 모서리부터)
//     hw    Uint16Array(nx*nz*2)   높이와 물가까지의 거리(half float). 그래픽카드로 보낸다
//     hq    Uint16Array(nx*nz)     높이(정수). 높이 = hq * hk
//     wx, wz, water Int8Array      물가까지의 거리(.02 단위 정수, 물속이면 음수)와 칸 수
//     region Uint8Array(wx*wz)     땅 번호(roads.js의 SITES 차례)
//     road  Uint8Array(wx*wz)      길까지의 거리(.01 단위 정수, 255는 그보다 멀다)
//     sx, sz, soil, flow           숲 논밭 메마름 물기 / 흐름x 흐름z 흙탕 바다(RGBA)
//     edges Int16Array             땅과 땅의 경계 [x1, z1, x2, z2](.01 단위)…, sides Uint8Array [왼쪽 땅, 오른쪽 땅]…, banks Uint8Array 강을 따라가는 경계면 먼 쪽 물가까지의 거리(1/80 단위)
//     rivers [{ id, name, big, silt, pts: Float32Array [x, z, 반폭]… }] }
import * as OLD from './roads.js';
import * as NEW from './roads-190.js';
const { DOM } = OLD;

const F = new Float32Array(1), I = new Uint32Array(F.buffer);
const half = v => { F[0] = v; const x = I[0], s = x >>> 16 & 0x8000, e = (x >>> 23 & 255) - 112, m = x & 0x7fffff; if (e <= 0) { if (e < -10) return s; const k = (m | 0x800000) >> 1 - e; return s | k + 0x1000 >> 13; } if (e > 30) return s | 0x7bff; return s | (e << 10) + (m + 0x1000 >> 13); };

// 이웃한 칸으로 어림한 값과의 차이를 적어 둔 것을 되돌린다
function plain(src, nx, nz, bits) {
  const n = nx * nz, two = bits > 8, q = two ? new Uint16Array(n) : new Uint8Array(n);
  for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) {
    const l = i ? q[k - 1] : j ? q[k - nx] : 0, u = j ? q[k - nx] : l, c = i && j ? q[k - nx - 1] : l, g = l + u - c, mn = l < u ? l : u, mx = l < u ? u : l, z = two ? src[k] | src[n + k] << 8 : src[k];
    q[k] = (g < mn ? mn : g > mx ? mx : g) + (z & 1 ? -(z + 1 >> 1) : z >> 1);
  }
  return q;
}
export async function unpack({ url, land = '' }) {
  const LINES = (land ? NEW : OLD).LINES, r = await fetch(url, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error('land' + land + '.bin ' + r.status);
  const buf = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n0 = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n0))), L = {};
  let at = 4 + n0; for (const l of head.layers) { L[l.name] = { ...l, src: new Uint8Array(buf, at, l.bytes) }; at += l.bytes; }
  const open = n => { const l = L[n]; return plain(l.src, l.nx, l.nz, l.bits); };
  const H = L.height, V = L.water, nx = H.nx, nz = H.nz, hq = open('height'), wq = open('water'), hm = 2 ** H.bits - 1, wm = 2 ** V.bits - 1, hk = (H.hi - H.lo) / hm;
  const ht = new Uint16Array(hm + 1), wt = new Uint16Array(wm + 1); for (let i = 0; i <= hm; i++) ht[i] = half(H.lo + i * hk); for (let i = 0; i <= wm; i++) wt[i] = half(V.lo + i / wm * (V.hi - V.lo));
  const hw = new Uint16Array(nx * nz * 2); for (let k = 0, o = 0; k < hq.length; k++) { hw[o++] = ht[hq[k]]; hw[o++] = wt[wq[k]]; }
  // 셈에 쓰는 거친 판들
  const R = L.region, wx = R.nx, wz = R.nz, region = open('region'), water = new Int8Array(wx * wz), sx2 = nx / wx, wv = i => V.lo + i / wm * (V.hi - V.lo);
  for (let j = 0, k = 0; j < wz; j++) for (let i = 0; i < wx; i++, k++) { const a = j * sx2 * nx + i * sx2; water[k] = Math.max(-127, Math.min(127, Math.round((wv(wq[a]) + wv(wq[a + 1]) + wv(wq[a + nx]) + wv(wq[a + nx + 1])) * 12.5))); }
  const zip = names => { const s = names.map(open), n = s[0].length, o = new Uint8Array(n * 4); for (let k = 0; k < n; k++) for (let c = 0; c < 4; c++) o[k * 4 + c] = s[c][k]; return o; }, sx = L.wood.nx, sz = L.wood.nz, soil = zip(['wood', 'farm', 'dry', 'wet']), flow = zip(['flowx', 'flowz', 'silt', 'sea']);
  // 길까지의 거리
  const road = new Uint8Array(wx * wz).fill(255), dx = DOM.w / wx, reach = 2.5;
  for (const p of Object.values(LINES)) for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i], az = p[i + 1], ex = p[i + 2] - ax, ez = p[i + 3] - az, l2 = ex * ex + ez * ez || 1e-9, i0 = Math.max(0, Math.floor((Math.min(ax, ax + ex) - reach - DOM.x) / dx)), i1 = Math.min(wx - 1, Math.ceil((Math.max(ax, ax + ex) + reach - DOM.x) / dx)), j0 = Math.max(0, Math.floor((Math.min(az, az + ez) - reach - DOM.z) / dx)), j1 = Math.min(wz - 1, Math.ceil((Math.max(az, az + ez) + reach - DOM.z) / dx));
    for (let j = j0; j <= j1; j++) for (let q = i0; q <= i1; q++) { const px = DOM.x + (q + .5) * dx - ax, pz = DOM.z + (j + .5) * dx - az, t = Math.max(0, Math.min(1, (px * ex + pz * ez) / l2)), d = Math.hypot(px - ex * t, pz - ez * t) * 100, k = j * wx + q; if (d < road[k]) road[k] = d; }
  }
  const E = L.edges, edges = new Int16Array(E.count * 4), sides = new Uint8Array(E.count * 2), banks = new Uint8Array(E.count), ev = new DataView(buf, E.src.byteOffset, E.bytes); for (let i = 0; i < E.count; i++) { for (let c = 0; c < 4; c++) edges[i * 4 + c] = ev.getInt16(i * 11 + c * 2, true); sides[i * 2] = ev.getUint8(i * 11 + 8); sides[i * 2 + 1] = ev.getUint8(i * 11 + 9); banks[i] = ev.getUint8(i * 11 + 10); }
  const G = L.rivers, gv = new DataView(buf, G.src.byteOffset, G.bytes), rivers = G.list.map(v => { const pts = new Float32Array(v.n * 3); for (let i = 0; i < v.n; i++) { const o = (v.at + i) * 6; pts[i * 3] = gv.getInt16(o, true) / 100; pts[i * 3 + 1] = gv.getInt16(o + 2, true) / 100; pts[i * 3 + 2] = gv.getInt16(o + 4, true) / 1000; } return { id: v.id, name: v.name, big: v.big, silt: v.silt, pts }; });
  return { nx, nz, hw, hq, hk, top: H.hi, wx, wz, water, region, road, sx, sz, soil, flow, edges, sides, banks, rivers, sites: head.sites };
}
const URL_ = { '': new URL('../../../assets/world/land.bin', import.meta.url).href, '-190': new URL('../../../assets/world/land-190.bin', import.meta.url).href };
export function loadLand(land = '') {
  const what = { url: URL_[land], land }; return new Promise((ok, no) => {
    let w, done = false, over = null; const here = () => unpack(what).catch(() => unpack(what)).then(ok, no);      // 읽다가 끊기면 한 번 더 해 본다
    try { w = new Worker(import.meta.url, { type: 'module' }); } catch { return here(); }
    const end = () => { if (done) return false; done = true; clearTimeout(over); w.terminate(); return true; };
    w.onmessage = e => { if (!end()) return; if (e.data.err) here(); else ok(e.data); }; w.onerror = e => { e.preventDefault?.(); if (end()) here(); }; w.postMessage(what); over = setTimeout(() => { if (end()) here(); }, 9000);
  });
}
if (typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope) globalThis.onmessage = e => unpack(e.data).then(d => globalThis.postMessage(d, [d.hw.buffer, d.hq.buffer, d.water.buffer, d.region.buffer, d.road.buffer, d.soil.buffer, d.flow.buffer, d.edges.buffer, d.sides.buffer, d.banks.buffer]), err => globalThis.postMessage({ err: String(err) }));
