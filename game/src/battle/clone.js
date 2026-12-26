// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 달리고 있는 판을 통째로 베낀다. 앞을 내다보는 적장(ahead.js)이 쓴다.
//   gather(표들)               바뀌지 않는 자료(무장기, 숫자 표)를 모은다. 베낄 때 함께 쓴다. 모은 차례가 곧 번호다(같은 코드면 어디서나 같다)
//   cloner(share)(판)          그 자리에서 쓰는 사본. 클래스, 서로 가리키는 것, 배열을 그대로 지킨다. 본과 똑같이 흘러간다
//   pack(판, share)            다른 일꾼(worker)에게 보낼 수 있는 모양. 보내는 쪽은 이것만 만들고 postMessage가 배열을 베낀다
//   unpack(짐, list, protos, area)   받은 쪽에서 다시 세운다. list는 gather한 것의 차례, protos는 { 이름: 클래스의 prototype }, area는 땅을 다시 만드는 함수(A.of)
const TA = Object.getPrototypeOf(Uint8Array);

// 같은 모양(클래스와 열쇠의 차례)마다 만드는 함수를 한 번 지어 두고 쓴다. 열쇠를 하나씩 붙여 만든 사본은 브라우저가 느린 표로 다루어서, 베낀 판도 본도 함께 느려진다. 지을 수 없는 곳(eval을 막은 화면)에서는 하나씩 붙인다
const MADE = new Map(); let can = true;
function shape(P, K) {
  let m = MADE.get(P); if (!m) MADE.set(P, m = new Map()); const id = K.join(); let F = m.get(id); if (F !== undefined) return F; F = null;
  if (can) try { F = new Function('o', K.map(k => { const q = JSON.stringify(k); return `this[${q}] = o[${q}];`; }).join('\n')); F.prototype = P; } catch { can = false; } m.set(id, F); return F;
}
// v의 K만 담은 새 물건. 가리키는 것(물건, 배열)은 아직 본의 것이라서 부른 쪽이 바꿔 넣는다
function make(P, K, v) { const F = K.length > 3 && P ? shape(P, K) : null; if (F) return new F(v); const c = Object.create(P); for (const k of K) c[k] = v[k]; return c; }

export function gather(roots, set = new Set()) {
  const go = v => {
    if (v === null || typeof v !== 'object' || set.has(v)) return; set.add(v); if (v instanceof TA) return;
    if (v instanceof Map || v instanceof Set) { for (const x of v.values()) go(x); return; } for (const k of Object.keys(v)) go(v[k]);
  };
  roots.forEach(go); return set;
}

export function cloner(share = new Set()) {
  const seen = new Map();
  const go = v => {
    if (v === null || typeof v !== 'object' || share.has(v)) return v; const old = seen.get(v); if (old !== undefined) return old;
    if (v instanceof TA) { const c = v.slice(); seen.set(v, c); return c; }
    if (Array.isArray(v)) {
      const n = v.length, c = v.slice(); seen.set(v, c); for (let i = 0; i < n; i++) { const x = v[i]; if (x !== null && typeof x === 'object') c[i] = go(x); }
      const K = Object.keys(v); if (K.length > n) for (const k of K) if (!(k in c)) c[k] = go(v[k]); return c;                  // W.hold처럼 배열에 달아 둔 값
    }
    if (v instanceof Map) { const c = new Map(); seen.set(v, c); for (const [a, b] of v) c.set(go(a), go(b)); return c; }
    if (v instanceof Set) { const c = new Set(); seen.set(v, c); for (const a of v) c.add(go(a)); return c; }
    const K = Object.keys(v), c = make(Object.getPrototypeOf(v), K, v); seen.set(v, c); for (const k of K) { const x = v[k]; if (x !== null && typeof x === 'object') c[k] = go(x); }
    const H = Object.getOwnPropertyNames(v); if (H.length > K.length) for (const k of H) { const d = Object.getOwnPropertyDescriptor(v, k); if (d.enumerable) continue; if ('value' in d) d.value = go(d.value); Object.defineProperty(c, k, d); } return c;
  };
  return go;
}

// ── 다른 일꾼에게 보내기 ── 클래스의 이름은 $, 감춘 값(열거되지 않는 것)은 $h, 함께 쓰는 자료는 { $s: 번호 }, 땅은 { $a: 만든 재료 }로 적는다
export function pack(root, index) {
  const seen = new Map(), put = (k, c) => { seen.set(k, c); return c; };
  const go = v => {
    if (typeof v === 'function') return undefined; if (v === null || typeof v !== 'object') return v; const old = seen.get(v); if (old !== undefined) return old;
    const s = index.get(v); if (s !== undefined) return put(v, { $s: s }); if (v instanceof TA) return put(v, v);
    if (Array.isArray(v)) { const n = v.length, c = put(v, new Array(n)); for (let i = 0; i < n; i++) c[i] = go(v[i]); const K = Object.keys(v); if (K.length > n) for (const k of K) if (!(k in c)) c[k] = go(v[k]); return c; }
    if (v instanceof Map) { const c = put(v, new Map()); for (const [a, b] of v) c.set(go(a), go(b)); return c; } if (v instanceof Set) { const c = put(v, new Set()); for (const a of v) c.add(go(a)); return c; }
    if (v.of && typeof v.has === 'function') { const c = put(v, {}); c.$a = go(v.of); return c; }
    const c = put(v, {}), P = Object.getPrototypeOf(v); if (P !== Object.prototype && P !== null) c.$ = P.constructor.name; const K = Object.keys(v); for (const k of K) c[k] = go(v[k]);
    const H = Object.getOwnPropertyNames(v); if (H.length > K.length) { c.$h = {}; for (const k of H) { const d = Object.getOwnPropertyDescriptor(v, k); if (!d.enumerable && 'value' in d) c.$h[k] = go(d.value); } } return c;
  };
  return go(root);
}
export const indexOf = set => new Map([...set].map((v, i) => [v, i]));

export function unpack(root, list, protos, area) {
  const seen = new Map(), put = (k, c) => { seen.set(k, c); return c; };
  const go = v => {
    if (v === null || typeof v !== 'object') return v; const old = seen.get(v); if (old !== undefined) return old; if (v instanceof TA) return put(v, v);
    if (Array.isArray(v)) { put(v, v); for (const k of Object.keys(v)) { const x = v[k]; if (x !== null && typeof x === 'object') v[k] = go(x); } return v; }
    if (v instanceof Map) { const c = put(v, new Map()); for (const [a, b] of v) c.set(go(a), go(b)); return c; } if (v instanceof Set) { const c = put(v, new Set()); for (const a of v) c.add(go(a)); return c; }
    if (v.$s !== undefined) return put(v, list[v.$s]); if (v.$a) return put(v, area(...go(v.$a)));
    const P = v.$ ? protos[v.$] : Object.prototype; if (!P) throw new Error('모르는 클래스: ' + v.$); const K = Object.keys(v).filter(k => k !== '$' && k !== '$h'), c = put(v, make(P, K, v)); for (const k of K) { const x = v[k]; if (x !== null && typeof x === 'object') c[k] = go(x); }
    if (v.$h) for (const k of Object.keys(v.$h)) Object.defineProperty(c, k, { value: go(v.$h[k]), writable: true, configurable: true, enumerable: false }); return c;
  };
  return go(root);
}
