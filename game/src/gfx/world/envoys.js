// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 사신: 길 위를 가는 작은 말 한 필. 우리가 보낸 사신(world.envoys())을 armies.js가 군대처럼 그릴 수 있는 모양으로 바꾼다
//   riders(world) → [{ id: 'env:…', envoy: 사신, f, from, to, day0, day1, officers: [장수], troops: 0, kind: 'envoy' }]     날이 바뀔 때마다 다시 부른다
//   사신은 path(지금 걷는 쪽으로 늘어놓은 성들), day0(떠난 날), day1(닿는 날)을 들고 온다. path가 없으면 그리지 않는다
import { roadLine } from './geo.js';

export function riders(w) {
  const day = w.s.day, out = []; for (const e of w.envoys?.() || []) {
    const P = e.path; if (!(P?.length > 1) || !(e.day1 > e.day0)) continue;
    // 온 날수를 길이대로 길마다 나누어, 오늘 어느 길 위에 있는지 찾는다
    const L = P.slice(1).map((c, i) => roadLine(P[i], c).len || 1), k = (e.day1 - e.day0) / L.reduce((a, b) => a + b, 0); let at = e.day0, i = 0; while (i < L.length - 1 && day >= at + L[i] * k) at += L[i++] * k;
    out.push({ id: 'env:' + e.id, envoy: e, f: w.s.player, from: P[i], to: P[i + 1], day0: at, day1: at + L[i] * k, officers: [e.officer], troops: 0, men: {}, kind: 'envoy' });
  } return out;
}
