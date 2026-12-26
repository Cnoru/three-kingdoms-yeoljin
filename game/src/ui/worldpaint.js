// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 장면 그림(assets/events/<kind>.webp)이 없을 때 대신 까는 그림: 노을빛 하늘과 겹겹의 산, 성벽, 회의장. 그림이 들어오면 쓰이지 않는다.
//   paintScene('january'|'council'|'march'|'captive'|'castlefall'|'defeat'|'unify'|'samgo1'…) → canvas(960x540, 화면을 채우게 늘여 쓴다)
import { rng } from './worldink.js';

const SKY = { january: ['#5a5a66', '#c98f5a', '#efc98a'], council: ['#1a100a', '#4a2a16', '#8a5226'], march: ['#33434a', '#a8794e', '#f0c07a'], captive: ['#120c0a', '#33201a', '#6a3a22'], castlefall: ['#5a2a1c', '#c2603a', '#f2b06a'], defeat: ['#16181c', '#3a3a40', '#7a5a4a'], unify: ['#6a3a1c', '#d28a44', '#ffe0a0'], samgo: ['#3a4a48', '#8a9a80', '#e6d2a0'] };
export function paintScene(kind = 'march') {
  const W = 960, H = 540, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), k = SKY[kind] ? kind : /^samgo/.test(kind) ? 'samgo' : 'march', S = SKY[k], r = rng(kind.length * 31 + 7);
  const sky = g.createLinearGradient(0, 0, 0, H * .78); S.forEach((x, i) => sky.addColorStop(i / 2, x)); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  if (k === 'council' || k === 'captive') { room(g, W, H, k, r); return c; }
  const sx = W * .72, sy = H * .4, sun = g.createRadialGradient(sx, sy, 4, sx, sy, 210); sun.addColorStop(0, 'rgba(255,238,190,.95)'); sun.addColorStop(.09, 'rgba(255,220,150,.75)'); sun.addColorStop(1, 'rgba(255,190,110,0)'); if (k !== 'defeat') { g.fillStyle = sun; g.fillRect(0, 0, W, H); }
  g.fillStyle = 'rgba(255,225,180,.13)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(r() * W, H * (.08 + r() * .3), 90 + r() * 160, 5 + r() * 9, 0, 0, 7); g.fill(); }
  [[.52, 88, '#6d7272', .55], [.6, 76, '#4e5a56', .75], [.69, 62, '#35423c', .9], [.79, 40, '#1f2a24', 1]].forEach(([y, a, col, op], n) => { g.globalAlpha = op; g.fillStyle = col; ridge(g, W, H, H * y, a, r, n); g.globalAlpha = 1; const m = g.createLinearGradient(0, H * y, 0, H * (y + .13)); m.addColorStop(0, 'rgba(255,226,180,0)'); m.addColorStop(1, 'rgba(255,226,180,.16)'); g.fillStyle = m; g.fillRect(0, H * y, W, H * .13); });
  if (/castlefall|defeat|unify|january/.test(k)) wall(g, W, H, k);
  if (k === 'january') { g.fillStyle = 'rgba(255,252,244,.9)'; for (let i = 0; i < 170; i++) { g.beginPath(); g.arc(r() * W, r() * H * .9, .7 + r() * 1.5, 0, 7); g.fill(); } }
  dusk(g, W, H); return c;
}
function ridge(g, W, H, y, a, r, n) {
  g.beginPath(); g.moveTo(0, H); let h = 0; for (let x = 0; x <= W; x += 12) { h += (r() - .5) * a * .3; h *= .9; const v = Math.sin(x / (150 - n * 18) + n * 2.1) * a * .55 + Math.sin(x / (61 - n * 6) + n) * a * .24 + h; g.lineTo(x, y - Math.max(-6, v)); } g.lineTo(W, H); g.closePath(); g.fill();
}
function wall(g, W, H, k) {
  const y = H * .6, w = W * .5; g.fillStyle = k === 'defeat' ? '#2c241e' : '#6b4d33'; g.fillRect(0, y, w, H - y); g.fillStyle = k === 'defeat' ? '#3a3028' : '#8d6a47'; for (let x = 0; x < w; x += 34) g.fillRect(x + 4, y - 13, 22, 14); g.fillStyle = 'rgba(20,10,5,.5)'; for (let j = 0; j < 7; j++) for (let x = (j % 2) * 22; x < w; x += 44) g.fillRect(x, y + 14 + j * 18, 42, 1.500);
  g.fillStyle = '#5e1f16'; g.fillRect(w * .3, y - 74, w * .42, 62); g.fillStyle = '#2c363b'; g.beginPath(); g.moveTo(w * .22, y - 70); g.quadraticCurveTo(w * .3, y - 78, w * .34, y - 104); g.lineTo(w * .68, y - 104); g.quadraticCurveTo(w * .72, y - 78, w * .8, y - 70); g.closePath(); g.fill(); g.strokeStyle = '#c99a45'; g.lineWidth = 2; g.stroke();
}
function room(g, W, H, k, r) {
  const lamp = (x, y, R) => { const q = g.createRadialGradient(x, y, 2, x, y, R); q.addColorStop(0, 'rgba(255,214,130,.95)'); q.addColorStop(.12, 'rgba(255,170,80,.5)'); q.addColorStop(1, 'rgba(255,140,50,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2); };
  const back = g.createLinearGradient(0, H * .15, 0, H * .72); back.addColorStop(0, '#20120b'); back.addColorStop(1, k === 'council' ? '#6a3e1e' : '#2e1c14'); g.fillStyle = back; g.fillRect(W * .18, H * .12, W * .64, H * .6); g.fillStyle = 'rgba(0,0,0,.35)'; for (let x = W * .2; x < W * .8; x += 26) g.fillRect(x, H * .12, 2, H * .6);
  for (const x of [.1, .3, .7, .9]) { const q = g.createLinearGradient(W * x - 26, 0, W * x + 26, 0); q.addColorStop(0, '#1a0a06'); q.addColorStop(.35, '#7a2418'); q.addColorStop(1, '#210c07'); g.fillStyle = q; g.fillRect(W * x - 26, 0, 52, H * .84); g.fillStyle = '#c99a45'; g.fillRect(W * x - 30, H * .1, 60, 5); }
  if (k === 'captive') { g.fillStyle = '#0d0806'; for (let x = W * .36; x < W * .66; x += 30) g.fillRect(x, H * .14, 11, H * .58); }
  lamp(W * .2, H * .3, 190); lamp(W * .8, H * .3, 190); lamp(W * .5, H * .24, 240); g.fillStyle = 'rgba(255,226,160,.5)'; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(r() * W, r() * H * .8, .6 + r() * 1.200, 0, 7); g.fill(); } dusk(g, W, H);
}
// 글이 놓일 아래쪽을 어둡게 가라앉힌다
function dusk(g, W, H) { const q = g.createLinearGradient(0, H * .55, 0, H); q.addColorStop(0, 'rgba(12,7,4,0)'); q.addColorStop(1, 'rgba(12,7,4,.92)'); g.fillStyle = q; g.fillRect(0, 0, W, H); }
