// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 장수 머리 위의 이름표(src/gfx/nametag.js)가 서로 비키는 법.   node --test test/nametag.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import './dom.mjs';
const { NameTags } = await import('../src/gfx/nametag.js');

// 화면의 자리를 그대로 세계의 자리로 쓴다: x는 가로, z는 세로, 키 1은 22점(몸은 4.4라서 97점)
const R = Math.min(innerHeight / 67.5, innerWidth / 112), gfx = { renderer: { domElement: document.createElement('canvas') }, toScreen: (x, y, z, p) => { p.x = x; p.y = z - y * 22; return p; } };
const table = t => { const c = { now: 1000 }; t.mock.method(performance, 'now', () => c.now); const T = new NameTags(gfx); return { T, c, frame(L, ms = 16) { c.now += ms; T.begin(true); for (const [id, team, x, z] of L) T.put(id, id, team, !team, false, x, 0, z, 1); T.end(); return L.map(([id]) => T.map.get(id)); } }; };
const box = t => [t.x + t.sx - 3.9 * R, t.y - 4.08 * R, t.x + t.sx + 3.9 * R, t.y - 1.1 * R], over = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1])) / ((a[2] - a[0]) * (a[3] - a[1]));

test('셋 넷이 한데 엉켜도 겹친 채로 남지 않고, 장수들이 선 차례가 뒤바뀌지 않는다', t => {
  let s = 7; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; const { frame } = table(t);
  for (let n = 0; n < 600; n++) {
    const L = Array.from({ length: n % 2 ? 3 : 4 }, (_, i) => [`${n}-${i}`, i % 2, 960 + (rnd() - .5) * 26 * R, 500 + (rnd() - .5) * 13 * R]); let P; for (let i = 0; i < 40; i++) P = frame(L);
    for (let i = 0; i < P.length; i++) for (let j = 0; j < i; j++) { const a = P[i], b = P[j]; assert.ok(over(box(a), box(b)) < .06, `${n}번째: 이름표 둘이 겹침 ${(over(box(a), box(b)) * 100).toFixed(0)}%`); if (Math.abs(a.y - b.y) < 3.4 * R && Math.abs(a.x - b.x) > 1.5 * R) assert.equal(Math.sign(a.x - b.x), Math.sign(a.x + a.sx - b.x - b.sx), `${n}번째: 차례가 뒤바뀜`); }
  }
});
test('비키는 빠르기는 화면이 1초에 몇 장을 그리든 같다', t => {
  const { frame } = table(t), at = (id, ms, n) => { const L = [[id + 'a', 0, 900, 500], [id + 'b', 1, 940, 500]]; frame(L.map(q => [q[0], q[1], q[1] ? 1500 : 300, 500])); let P; for (let i = 0; i < n; i++) P = frame(L, ms); return P[0].sx; };
  const slow = at('s', 32, 3), mid = at('m', 16, 6), fast = at('f', 6, 16); assert.ok(slow < -20 && Math.abs(slow - mid) < .5 && Math.abs(fast - mid) < .5, [slow, mid, fast].map(v => v.toFixed(1)).join(' '));
});
