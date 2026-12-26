// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 깃대에 감아 든 큰 깃발의 그림. 펼친 천이 장수를 가릴 때 기수가 깃발을 감는다(index.js의 bearer). 천만 지우면 맨 깃대가 커다란 창처럼 보이기 때문이다
//   furl(cs.flags, 방금 세운 깃발의 번호, 편, 펼친 정도 1~0, 화면 오른쪽, 보는 쪽, 세로로 늘인 배수)   편은 cs.side의 하나이고 그 색으로 칠한다
//   roll(cs.flags, 편) → 그림 번호. 같은 색은 한 번만 그려 깃발의 그림 겹(chars/flags.js)에 함께 둔다. 싸움 중에 멈칫하지 않게 기수가 처음 나올 때 미리 부른다
import { Color } from 'three';
import { picture } from '../chars/sheets.js';

// 그림 한 장의 너비와 높이(m), 왼쪽에서 깃대 가운데까지(m), 큰 깃발의 깃대 끝 높이와 창날(chars/flags.js의 SIZE[0]과 POLE_V)
const WIDE = 3.7, HIGH = 3.1, AXIS = .42, TOP = 7.1, TIP = .7, SRGB = 'srgb', INK = 'rgba(24,14,8,.92)';
// 감긴 겹의 이음매 [왼쪽 끝 x, y, 오른쪽 끝 x, y] (깃대와 꼭대기에서 잰 m). 첫 줄은 깃대에 묶인 꼭대기, 마지막 줄은 늘어진 끝단
const SEAM = [[-.09, 0, .1, .03], [-.19, .36, .22, .94], [-.25, .92, .29, 1.52], [-.24, 1.44, .33, 2.08], [-.17, 1.98, .4, 2.56]], N = SEAM.length - 1;

// 펼친 천의 너비(열째 값)가 줄어드는 만큼 굵어지는 감긴 천을 깃대 바로 앞에 하나 더 세운다. 거기 딸린 깃대는 길이를 0으로 만들어(여섯째 값 -TIP) 보이지 않게 한다
export function furl(F, j, c, open, R, V, up) {
  const d = F.data, o = j * 12, p = F.n * 12, u = Math.min(1, 1.12 * (1 - open)), tilt = d[o + 8], h = TOP + TIP, l = Math.sin(tilt) * h - AXIS * u; d[o + 10] = open < .06 ? .0005 : open;
  F.put(0, roll(F, c), d[o] + R[0] * l + V.x * .08, d[o + 1] + Math.cos(tilt) * h * up + V.y * .08, d[o + 2] + R[1] * l + V.z * .08, d[o + 11], tilt, d[o + 9], 1, d[o + 7] % 1 * 2, d[o + 3]); if (F.n * 12 > p) { d[p + 5] = HIGH; d[p + 6] = -TIP; d[p + 10] = u; }
}

export function roll(F, c) {
  const key = 'roll|' + c.color; let i = F.ids.get(key); if (i !== undefined) return i; if (F.use >= F.L.n) { F.ids.clear(); F.use = 0; } i = F.use++; F.ids.set(key, i);
  const cv = Object.assign(document.createElement('canvas'), { width: F.L.w, height: F.L.h }); draw(cv.getContext('2d'), cv.width, cv.height, c); const t = picture(cv); F.L.draw(t, i, 0, 0, true); t.dispose(); return i;
}

export function draw(g, W, H, c) {
  const base = new Color(c.color), hsl = base.getHSL({}, SRGB), up = Math.max(.2, Math.min(.4, .8 - hsl.l)), col = (l, s = 1, h = 0) => '#' + new Color().setHSL((hsl.h + h + 1) % 1, Math.min(1, hsl.s * s), l > 1 ? Math.min(.94, hsl.l + (l - 1) * up) : hsl.l * l, SRGB).getHexString(), gold = .3 * base.r + .55 * base.g + .15 * base.b < .3, trim = gold ? '#d9b061' : col(.42), dark = gold ? '#8d6427' : col(.28), lite = gold ? '#f0d48c' : col(.62); let q = 4711; const rnd = () => (q = (q * 9301 + 49297) % 233280) / 233280;
  g.setTransform(W / WIDE, 0, 0, H / HIGH, AXIS * W / WIDE, 0); g.lineJoin = g.lineCap = 'round'; const stroke = (w, s, a = 1) => { g.globalAlpha = a; g.lineWidth = w; g.strokeStyle = s; g.stroke(); g.globalAlpha = 1; };
  // 이음매는 왼쪽 위에서 오른쪽 아래로 휘어 내린다. on은 그 위의 한 점, seam은 이어 긋기(back이면 거꾸로), side는 두 이음매 사이의 천이 옆으로 불거진 자리
  const bend = ([a, b, x, y]) => [a + (x - a) * .3, b + (y - b) * .1, a + (x - a) * .68, b + (y - b) * .56], on = (S, t) => { const B = bend(S), u = 1 - t; return [0, 1].map(k => u * u * u * S[k] + 3 * u * u * t * B[k] + 3 * u * t * t * B[k + 2] + t * t * t * S[k + 2]); };
  const seam = (S, back) => { const [p, r, u, v] = bend(S); if (back) g.bezierCurveTo(u, v, p, r, S[0], S[1]); else g.bezierCurveTo(p, r, u, v, S[2], S[3]); }, line = (S, dy = 0) => { const D = [S[0], S[1] + dy, S[2], S[3] + dy]; g.beginPath(); g.moveTo(D[0], D[1]); seam(D); }, side = (i, k) => { const A = SEAM[i], B = SEAM[i + 1], s = k ? 1 : -1; return [Math.max(A[k * 2] * s, B[k * 2] * s) * s + s * .04, (A[k * 2 + 1] + B[k * 2 + 1]) / 2]; };
  const cloth = (i, j) => { line(SEAM[i]); for (let k = i; k < j; k++) g.quadraticCurveTo(...side(k, 1), SEAM[k + 1][2], SEAM[k + 1][3]); seam(SEAM[j], true); for (let k = j - 1; k >= i; k--) g.quadraticCurveTo(...side(k, 0), SEAM[k][0], SEAM[k][1]); g.closePath(); };
  for (let k = 0; k < 3; k++) { const p = on(SEAM[N], k / 3 + .01), r = on(SEAM[N], (k + 1) / 3 - .01); g.beginPath(); g.moveTo(p[0], p[1] - .06); g.lineTo((p[0] + r[0]) / 2 - .03 + k * .015, (p[1] + r[1]) / 2 + .3 + k * .02); g.lineTo(r[0], r[1] - .06); g.closePath(); g.fillStyle = trim; g.fill(); stroke(.04, INK); }      // 끝단에 달린 술
  // 한 겹씩: 위는 빛을 받고, 다음 겹 밑으로 들어가며 어두워진다. 그 위에 잔주름과 붓 자국
  for (let i = 0; i < N; i++) {
    const A = SEAM[i], B = SEAM[i + 1], h = (B[1] + B[3] - A[1] - A[3]) / 2, M = t => A.map((v, j) => v + (B[j] - v) * t), ply = (t, w, s, a) => { line(M(t)); stroke(w, s, a); }; cloth(i, i + 1); g.save(); g.clip(); g.fillStyle = col(1.16, 1.04); g.fillRect(-.6, 0, 1.4, HIGH);
    ply(.98, h * .56, col(.62, 1.1), .5); ply(.98, h * .26, col(.42, 1.14), .55); ply(.24, h * .32, col(1.42, 1.05), .6); ply(.2, h * .1, col(1.7, 1, .012), .5); ply(.52, .035, col(.54, 1.12), .7); ply(.46, .02, col(1.6, .95, .012), .6); ply(.72, .025, col(.45, 1.15), .7);
    for (let k = 0; k < 14; k++) { const S = M(.1 + rnd() * .85), a = rnd() * .6, b = .2 + rnd() * .3; g.beginPath(); for (let j = 0; j <= 6; j++) g.lineTo(...on(S, Math.min(1, a + b * j / 6))); stroke(.012 + rnd() * .025, k & 1 ? col(1.55, 1.05, .015) : col(.5, 1.1, -.015), .15 + rnd() * .3); }
    g.restore();
  }
  // 이음매의 그늘, 감겨 돌아간 금빛 가장자리, 둥근 몸의 그늘, 바깥 선
  const hem = (S, dy) => { line(S, dy); stroke(.15, INK); stroke(.108, dark); line(S, dy - .012); stroke(.072, trim); line(S, dy - .026); stroke(.02, lite, .8); }; cloth(0, N); g.save(); g.clip();
  for (let i = 1; i < N; i++) { line(SEAM[i], .05); stroke(.09, col(.32, 1.15), .55); if (i & 1) hem(SEAM[i], 0); else { line(SEAM[i]); stroke(.04, INK); } } hem(SEAM[N], -.05);
  const sh = g.createLinearGradient(-.28, 0, .4, 0); for (const [u, a] of [[0, .24], [.2, 0], [.55, .04], [1, .42]]) sh.addColorStop(u, `rgba(16,8,16,${a})`); g.fillStyle = sh; g.fillRect(-.6, 0, 1.4, HIGH); g.restore(); cloth(0, N); stroke(.045, INK);
}
