// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 천하 화면들이 함께 쓰는 작은 그림: 채색 그림 글자(아이콘), 성 그림, 세력 깃발.
// 어두운 옻칠 판 위에 바로 놓는다. 어두운 테, 평평한 색 서너 단, 위쪽 빛(지도의 mapicons.js와 같은 솜씨이고, 겹치는 것은 그쪽 그림을 그대로 쓴다).
// 그림 파일(assets/icons, assets/world)이 있으면 그것을 쓰고, 없으면 여기서 그린 것이 보인다. 파일이 나중에 들어와도 코드는 그대로다.
//   ico('job-farm', '2.4rem')  glyph('gold')  cityPic('sinya', '10rem')  flagSvg(색, 어두운 색, '劉')  have(url) → Promise<Image|null>
import { CASTLES } from '../data/world.js';
import { iconUrl, hj } from './kit.js';
import { mic, gilt } from './mapicons.js';
import { ASSETS } from '../root.js';

const NS = 'http://www.w3.org/2000/svg', K = '#160c06';
export const svg = (inner, vb = '0 0 32 32', cls = '') => { const e = document.createElementNS(NS, 'svg'); e.setAttribute('viewBox', vb); if (cls) e.setAttribute('class', cls); e.setAttribute('aria-hidden', 'true'); e.innerHTML = inner; return e; };
// 씨앗이 같으면 늘 같은 우연
export const rng = (s = 7) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// 굵기가 변하는 매끈한 선 하나: [x,y,굵기, x,y,굵기, ...] → 닫힌 길. 결과 화면의 줄처럼 굵기가 살아 있어야 하는 곳에 쓴다
export function stroke(p, { step = 1.6 } = {}) {
  const n = p.length / 3, P = i => { i = Math.max(0, Math.min(n - 1, i)); return [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]; }, pts = [];
  for (let i = 0; i < n - 1; i++) { const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2), k = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)); for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t; pts.push([0, 1, 2].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); } }
  pts.push(P(n - 1)); const L = [], R = [], m = pts.length, f = v => v.toFixed(2);
  for (let i = 0; i < m; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(m - 1, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1, w = Math.max(.12, pts[i][2]) / 2; dx /= l; dy /= l; L.push([pts[i][0] - dy * w, pts[i][1] + dx * w]); R.push([pts[i][0] + dy * w, pts[i][1] - dx * w]); }
  return 'M' + [...L, ...R.reverse()].map(q => f(q[0]) + ' ' + f(q[1])).join('L') + 'Z';
}

// ── 그림 글자 ─────────────────────────────────────────────
// P 면, L 선, E 어두운 테를 두른 면, O 어두운 테를 두른 선, M 지도 담당의 그림
const P = (d, c, o = '') => `<path d="${d}" fill="${c}" ${o}/>`, L = (d, c, w = 1.4, o = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${o}/>`;
const E = (d, c, w = 2.2) => `<path d="${d}" fill="${c}" stroke="${K}" stroke-width="${w}" stroke-linejoin="round" paint-order="stroke"/>`, O = (d, c, w = 2) => L(d, K, w + 2) + L(d, c, w), M = n => mic(n).innerHTML, at = (s, x, y, k = 1, r = 0) => `<g transform="translate(${x} ${y}) scale(${k}) rotate(${r})">${s}</g>`;
const dot = (x, y, r, c, w = 1.8) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${K}" stroke-width="${w}" paint-order="stroke"/>`;
const HORSE = E('M9.500 30C10.500 24.600 10.300 21.800 8.800 19 7 20.200 5 21.200 3 20.800 1.800 20.500 1.300 19 2 17.900L7.800 10C9 7.500 10.800 6.200 13 5.600L13.500 2.300 16.200 5.200C23 7 27.600 14 28 30Z', '#9a5a33') + P('M13.200 6.600C10.900 7.200 9.300 8.700 8.500 10.700L3.500 17.700C7 16.600 11.500 13.500 13.200 6.600Z', '#cb8a56') + P('M16.200 5.200C23 7 27.600 14 28 30H22.500C23.500 20 21.500 11.500 16.200 5.200Z', '#4a2416') + L('M5.600 17.600C9 17.400 12.500 15 14.300 9.800M10.200 16.200 14.500 20.500', '#e2b04c', 1.3) + dot(10.900, 11.200, .9, K, 0);
const pine = (x, y, k = 1) => at(E('M-1.200 0H1.200V4.500H-1.200Z', '#6b4527', 1.6) + E('M0-15 5.200-7.500H3L7-1.500H3.200L7.500 2H-7.500L-3.200-1.500H-7L-3-7.500H-5.200Z', '#4c7146') + P('M0-15 0 2H-7.500L-3.200-1.500H-7L-3-7.500H-5.200Z', '#7ba05f'), x, y, k);
const house = (x, y, k = 1) => at(E('M-6 0H6V8H-6Z', '#d9b98a', 1.8) + P('M-1.600 2.500H1.600V8H-1.600Z', '#4a2c18') + E('M-9 .8C-6.500-.2-5-2.500-4.200-5.500H4.200C5-2.500 6.500-.2 9 .8Z', '#4b5b62', 1.8) + P('M-4-4.900H4L4.500-3.300H-4.500Z', '#a9b6b4'), x, y, k);
const arrowUp = (x, y, k = 1, r = 0) => at(O('M0 11V-6', '#b98153', 1.6) + E('M0-13 3.400-4.500 0-6 -3.400-4.500Z', '#d9ddd6', 1.8) + P('M0-13 3.400-4.500 0-6Z', '#8d9691') + E('M0 5.500 3 8.500V13L0 10.500-3 13V8.500Z', '#c43d2b', 1.4), x, y, k, r);
const brick = E('M3 11H8V7H13V11H19V7H24V11H29V28H3Z', '#a59e90') + P('M3 11H8V7H13V11H19V7H24V11H29V13H3Z', '#d3ccbb') + L('M3 17H29M3 22.500H29M9 11V17M17 11V17M24.500 11V17M6 17V22.500M13 17V22.500M21 17V22.500M9 22.500V28M17 22.500V28M25 22.500V28', '#5f584b', 1);
const G = {
  // 병종
  'troop-sword': M('blade') + E('M13 9.500A8.300 8.300 0 1 1 12.900 9.500Z', '#a93a28') + L('M13 12A5.800 5.800 0 1 1 12.900 12Z', '#e2b04c', 1.3) + P('M6.500 15.500A7 7 0 0 1 15 11.200C11 11.800 8.300 13.200 6.500 15.500Z', '#ef7a58') + dot(13, 17.800, 2.200, '#f0cf7c', 1.4),
  'troop-spear': O('M5 29 21.500 10', '#9a6237', 2.400) + E('M20.500 11.200C20.500 7.500 23.500 4 30 1.500 28 8 24.500 11.300 21.500 12Z', '#d9ddd6') + P('M21.500 12C24.500 11.300 28 8 30 1.500L20.900 11.600Z', '#8d9691') + E('M18.200 11.500C14.800 13.200 14 17 15.200 21 16.800 18.800 19 17.300 22.800 16.800 23.200 14.800 22.700 13.500 21.500 12.300Z', '#c43d2b', 1.8) + P('M18.300 12.900C16.300 14.200 15.500 16.500 15.700 18.800 17 16.800 18.300 15.600 20.600 14.600Z', '#ef7a58'),
  'troop-bow': O('M10 3C24 7 24 25 10 29', '#b0703f', 2.800) + L('M10.500 3.300C22.300 7 23.300 15 22 19.500', '#e0a66c', 1) + L('M10 3V29', '#f0e2bd', 1) + O('M3 16H25', '#c58b52', 1.500) + E('M24 12.600 31 16 24 19.400 25.300 16Z', '#d9ddd6', 1.800) + E('M2 13H6.500L8.500 16 6.500 19H2L4 16Z', '#c43d2b', 1.500),
  'troop-cav': HORSE,
  // 땅
  'terrain-plain': E('M1.500 22C8 18.500 14 20.500 20 18.500 24.500 17 28 17.200 30.500 18V29H1.500Z', '#7f9148') + P('M1.500 22C8 18.500 14 20.500 20 18.500 24.500 17 28 17.200 30.500 18V20.500C24 18.500 18 23 1.500 25Z', '#b5bd6a') + L('M7 26V21.500M9.500 26 11 22M19 27V22.500M21.500 27 23 23M26 25V21.500', '#4f6130', 1.400) + dot(23.500, 9, 4, '#eeb04c') + P('M20.300 8A3.500 3.500 0 0 1 25 5.900 5 5 0 0 0 20.300 8Z', '#ffe6a0'),
  'terrain-hill': E('M1 28C5.500 25 8 13.500 13 9 16 6.500 18.200 9.800 20 13.500 21.500 16 23.500 14.500 25.500 18 27.500 22 28.800 26 31 28Z', '#6f7f4a') + P('M1 28C5.500 25 8 13.500 13 9 14 12.500 12 17 13.500 20.500 11.500 21.800 11 25 8.500 28Z', '#a9b36a') + L('M17 14.500C17.500 18.500 20 20.500 19.500 25M24 19C24 21.500 25.500 23 25.500 26', '#48552f', 1.300) + O('M14.500 8V2.500', '#9a6237', 1.200) + E('M15 2C18 1 19 3.500 22 2.500V6.500C19 7.500 18 5.500 15 6.500Z', '#c43d2b', 1.400),
  'terrain-ford': E('M1.500 6H30.500V27H1.500Z', '#2f6f82') + L('M4 11C7 8.500 9 8.500 11.500 11S16.500 13.500 19 11 24.500 8.500 28 11M4 17.500C7 15 9 15 11.500 17.500S16.500 20 19 17.500 24.500 15 28 17.500M4 24C7 21.500 9 21.500 11.500 24S16.500 26.500 19 24 24.500 21.500 28 24', '#a8dbe0', 1.800) + E('M20.500 19.500C23 18.500 26 19.500 26 21.500S20 23.500 19 21.800C18.600 21 19.300 20 20.500 19.500Z', '#a59e90', 1.300),
  'terrain-forest': pine(10, 22, 1) + pine(22.500, 23.500, .95) + pine(16, 25.500, .78),
  'terrain-bridge': E('M1.500 24H30.500V30H1.500Z', '#2f6f82', 1.600) + L('M4 27.500C7 25.800 9 25.800 11.500 27.500S17 29 19.500 27.500 25 25.800 28 27.500', '#a8dbe0', 1.300) + E('M1.500 17.500C9 9.500 23 9.500 30.500 17.500V22.500H26.500C25 18 20.500 16.500 16 16.500S7 18 5.500 22.500H1.500Z', '#b0703f') + P('M1.500 17.500C9 9.500 23 9.500 30.500 17.500V19C23 11.500 9 11.500 1.500 19Z', '#e0a66c') + O('M4 12.500C11 6 21 6 28 12.500M4 12.500V16.500M11 8.500V12.500M16 7.500V11.500M21 8.500V12.500M28 12.500V16.500', '#c58b52', 1.200),
  'terrain-camp': E('M16 7 30 28H2Z', '#d8bd88') + P('M16 7 2 28H9.500Z', '#f2e0b4') + E('M16 13 21.500 28H10.500Z', '#3a2114', 1.400) + O('M16 8V2', '#9a6237', 1.200) + E('M16.500 1.500C19.500 .8 21 3 24 2V6C21 7 19.500 5 16.500 6Z', '#c43d2b', 1.400),
  'terrain-gate': M('castle'),
  'terrain-street': house(9.500, 13, .95) + house(22.500, 13, .95) + P('M13 30 15 21H18L20.500 30Z', '#c9a86c') + house(16, 21, .8),
  'terrain-hall': E('M2 28H30V31H2Z', '#a59e90', 1.600) + E('M6 15H26V28H6Z', '#a93a28', 1.800) + P('M12.500 18H19.500V28H12.500Z', '#2a160c') + O('M8.500 16V27.500M23.500 16V27.500', '#d8a445', 1.200) + E('M.5 15.500C5 14.500 8 11 9.500 6H22.500C24 11 27 14.500 31.500 15.500Z', '#46535a') + P('M9.800 6.300H22.200L22.800 8.300H9.200Z', '#a9b6b4') + L('M2.500 14.800H29.500', '#c99a45', 1.100) + dot(16, 4, 1.800, '#e2b04c', 1.400),
  // 일
  'job-farm': E('M1.500 24C8 21.500 24 21.500 30.500 24V30H1.500Z', '#7a5230', 1.800) + L('M4 26.500C10 24.500 22 24.500 28 26.500', '#b98153', 1.300) + O('M16 26C15.500 18 17 10 21.500 5M14 26C13.500 20 11.500 14.500 7.500 10.500', '#6f8f43', 1.500) + E('M21.500 2C24 2.500 25 5 23.500 7.500 21 7.500 20 4.500 21.500 2ZM17.200 6.500C19.800 7 20.800 9.300 19.500 11.700 17 11.500 16 8.800 17.200 6.500ZM24.500 9C24.500 11.500 22 13.200 19.500 12.200 19.700 9.800 22 8.200 24.500 9ZM16 13C18.300 13.800 19 16 17.500 18 15.300 17.500 14.700 15 16 13ZM6 7.500C8.500 7.800 9.700 10 8.500 12.200 6.200 12 5 9.700 6 7.500ZM9 13.500C11.300 13.500 13 15.500 12 17.700 9.700 17.800 8.300 15.700 9 13.500Z', '#e2b04c', 1.500),
  'job-recruit': E('M4 11C4 6.500 28 6.500 28 11V23C28 28.500 4 28.500 4 23Z', '#b23424') + P('M5 13C10 16.500 22 16.500 27 13V15.500C22 19 10 19 5 15.500ZM5 21C10 24.500 22 24.500 27 21V23.500C22 27 10 27 5 23.500Z', '#e2b04c') + E('M4 11C4 6.500 28 6.500 28 11S4 15.500 4 11Z', '#efe0bb', 1.600) + O('M12 9.500 3.500 2.500M20 9.500 28.500 2.500', '#b98153', 1.600) + dot(12, 9.500, 1.500, '#e2b04c', 1.200) + dot(20, 9.500, 1.500, '#e2b04c', 1.200),
  'job-train': M('swords'), 'job-search': M('lamp'), 'job-wall': brick, 'job-persuade': M('cup'),
  // 보물
  'item-weapon': M('blade'), 'item-horse': HORSE, 'item-book': M('scroll'),
  'item-charm': E('M16 22C8 22 3 16 2.500 8 6 9 7 6 8.500 4.500 10.500 6 12 4 13.500 2.500 14.500 4 17.500 4 18.500 2.500 20 4 21.500 6 23.500 4.500 25 6 26 9 29.500 8 29 16 24 22 16 22Z', '#efe9dc') + L('M16 21 8.500 6.500M16 21 13.500 4.500M16 21 18.500 4.500M16 21 23.500 6.500M16 21 4.500 11M16 21 27.500 11', '#a9a294', 1) + E('M12.500 19H19.500L18 24H14Z', '#c43d2b', 1.500) + O('M16 24V30', '#9a6237', 2),
  // 군사기
  'tactic-hwagong': M('flame'),
  'tactic-yeonno': arrowUp(8, 18, .95, -14) + arrowUp(24, 18, .95, 14) + arrowUp(16, 16, 1.080),
  'tactic-gyeokmun': O('M16 31V26', '#9a6237', 2) + E('M4 5H28V25H4Z', '#e8dabb') + P('M4 5H28V8.500H4Z', '#c9b483') + L('M23 11V20.500M18.500 11V20.500M14 11V17M9.500 11V20.500', '#6b5334', 1.600) + E('M2 2.500H30V6H2Z', '#8a4a28', 1.700) + P('M12 18.500H16V22.500H12Z', '#b23424'),
  'tactic-heobo': E('M1.500 14C6 7 11 4.500 16 4.500S26 7 30.500 14C26 21 21 23.500 16 23.500S6 21 1.500 14Z', '#e8dabb') + dot(16, 14, 6, '#3f7f8c', 1.600) + dot(16, 14, 2.600, K, 0) + dot(18, 12, 1.300, '#fff', 0) + L('M5 28.500C9 26 12 30.500 16 28.500S23 26 27 28.500', '#a9c4c6', 1.800),
  'tactic-bangye': E('M15 3C20 5 24 5 28 4.500 29 15 25 24.500 15 30 5 24.500 1 15 2 4.500 6 5 10 5 15 3Z', '#46535a') + P('M15 5.500V27C8 22.500 4.500 15.500 4.300 7 8 7.200 11.500 7 15 5.500Z', '#8fa0a3') + O('M9 17C9 10.500 20.500 10 21.500 17', '#e2b04c', 2) + E('M17.500 16H26L21.700 22.500Z', '#e2b04c', 1.600),
  // 화면 표시(그림)
  gold: M('gold'), men: M('men'), castle: M('castle'), swap: M('swap'), news: M('scroll'), cage: M('cage'), danger: M('flame'), star: M('star'), farm: null, wall: null, train: null,
  book: E('M6 4H25C26.500 4 27.500 5 27.500 6.500V28H8C6 28 4.500 26.800 4.500 25V5.500C4.500 4.700 5.200 4 6 4Z', '#2f6272') + P('M9.500 4H25C26.500 4 27.500 5 27.500 6.500V8H9.500Z', '#6d9fae') + E('M5.500 24H27.500V28.500H7C5 28.500 4.500 27.500 4.500 26.200S5 24 5.500 24Z', '#efe0bb', 1.400) + L('M9 4V24', '#1c3f4b', 1.400) + E('M14 9H22.500V18.500H14Z', '#efe0bb', 1.200) + L('M18.300 11V16.500M16 12.500H20.500', '#a93a28', 1.300),
  exit: E('M5 3H20V29H5Z', '#8a5a34') + P('M7 5H18V29H7Z', '#2a160c') + E('M7 5 14.500 7.500V30.500L7 28Z', '#c58b52', 1.400) + dot(12.500, 18, 1, '#ffe39b', .8) + E('M17 13.500H24V9.500L31 16 24 22.500V18.500H17Z', '#e2b04c', 1.800),
  save: E('M12.500 4C14 1.500 18 1.500 19.500 4 21 7 19 9.500 19 13H24.500V20H7.500V13H13C13 9.500 11 7 12.500 4Z', '#b23424') + P('M13.500 5C14 3.500 16 3 17 3.600 15 4.500 15.500 8 15 13H13C13 9.500 12 7.500 13.500 5Z', '#ef7a58') + E('M5 19.500H27V25H5Z', '#e2b04c') + P('M5 19.500H27V21.500H5Z', '#fbe39b') + L('M7 28.500H25', '#cf4a35', 2.200),
  settings: E('M13.800 2H18.200L19 5.600 22 6.900 25.200 5 28 8.200 26 11.300 27.100 14.200 30.500 15V19L27 19.800 25.700 22.700 27.500 25.900 24.300 28.800 21.300 26.900 18.700 28 18 31.500H14L13.200 28 10.400 26.900 7.300 28.700 4.500 25.700 6.300 22.600 5.100 19.800 1.500 19V15L5.100 14.200 6.200 11.300 4.400 8.200 7.400 5.200 10.400 6.900 13 5.700Z', '#c9a45c') + P('M13.800 2H18.200L19 5.600 22 6.900 25.200 5 26 6 20.500 10C12 8 8 12 7 18L1.500 17V15L5.100 14.200 6.200 11.300 4.400 8.200 7.400 5.200 10.400 6.900 13 5.700Z', '#f3dc9f') + dot(16, 16.800, 5, '#2a1a10', 1.500),
  help: dot(16, 16, 13, '#2f6272') + L('M6 13A10.500 10.500 0 0 1 19 5.800', '#8dc0cc', 1.600) + L('M11.500 12.500C11.500 6.800 20.500 6.800 20.500 12 20.500 15.500 16 15.500 16 19.500', '#ffeecb', 2.800) + P('M16 22.200A1.900 1.900 0 1 1 15.900 22.200Z', '#ffeecb'),
  time: E('M9 5H23C23 11 18.500 13 18.500 16S23 21 23 27H9C9 21 13.500 19 13.500 16S9 11 9 5Z', '#cfe3e0') + P('M11 9.500H21C20 12.500 17 13.500 16.500 16.500H15.500C15 13.500 12 12.500 11 9.500ZM10.500 27C11 23.500 14 22 16 21.500 18 22 21 23.500 21.500 27Z', '#e2b04c') + E('M6.500 2H25.500V6H6.500ZM6.500 26H25.500V30H6.500Z', '#9a6237', 1.800) + P('M7.200 2.700H24.800V3.900H7.200ZM7.200 26.700H24.800V27.900H7.200Z', '#d9a263'),
  heart: E('M16 28C8 21.500 3 17 3 11.200 3 7 6.200 4 10 4 12.600 4 14.700 5.300 16 7.600 17.300 5.300 19.400 4 22 4 25.800 4 29 7 29 11.200 29 17 24 21.500 16 28Z', '#c43d2b') + P('M6 11.500C6 8.500 8 6.800 10.500 6.800 8.500 8.500 8 11 9 14 7 13.500 6 12.500 6 11.500Z', '#ff9d80'),
  letter: E('M2.500 7H29.500V26H2.500Z', '#e8dabb') + P('M2.500 7H29.500L16 18Z', '#fff4d8') + L('M2.500 7 16 18 29.500 7M2.500 26 12 15M29.500 26 20 15', '#8a6f45', 1.300) + dot(16, 18.500, 3.600, '#b23424', 1.500) + P('M14 17.500A2.500 2.500 0 0 1 17 16.300C15.500 16.500 14.700 17 14 17.500Z', '#ef7a58'),
  // 화면 표시(글자색을 따르는 것)
  arrow: P('M3 13.500H18V7.500L29.500 16 18 24.500V18.500H3Z', 'currentColor'), left: P('M22 4 9.500 16 22 28 19 16Z', 'currentColor'), right: M('go'), up: P('M4 22 16 9.500 28 22 16 19Z', 'currentColor'),
  close: M('close'), check: L('M6 17 13 24 26.500 8.500', 'currentColor', 4), pause: M('pause'), play: M('play'), fast: M('fast'), faster: M('faster'), plus: P('M13.500 5H18.500V13.500H27V18.500H18.500V27H13.500V18.500H5V13.500H13.500Z', 'currentColor'), minus: P('M5 13.500H27V18.500H5Z', 'currentColor'),
};
for (const k of ['book', 'exit', 'save', 'settings', 'help', 'time', 'letter']) G[k] = gilt(G[k]); G.heart = gilt(G.heart, true);      // 차림 단추의 그림도 같은 놋쇠로
G.farm = G['job-farm']; G.wall = G['job-wall']; G.train = G['job-train'];
for (const k of ['weapon', 'horse', 'book', 'charm']) G['item:' + k] = G['item-' + k];

export const glyph = (name, w) => { const e = svg(G[name] || G.help, '0 0 32 32', 'glyph'); if (w) { e.style.width = w; e.style.height = w; } return e; };
export const hasGlyph = n => !!G[n];

// 그림 파일이 있는지 한 번만 확인한다
const seen = new Map();
export const have = url => { let p = seen.get(url); if (!p) { p = new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = url; }); seen.set(url, p); } return p; };
// 그림 아이콘. 그림이 있으면 그림, 없으면 위의 그림 글자. alt는 대신 그릴 이름. 그림이 오기 전에는 비워 두었다가 채운다(다른 그림이 잠깐 비치지 않게)
const got = new Map();
export function ico(name, w = '2.4rem', alt) {
  const e = document.createElement('span'); e.className = 'ico'; e.style.width = e.style.height = w; const url = iconUrl(name), own = () => e.replaceChildren(glyph(G[name] ? name : alt || 'help')), pic = () => { e.style.backgroundImage = `url("${url}")`; e.classList.add('pic'); };
  if (!/^(item|skill|tactic|job|troop|terrain)-/.test(name) || got.get(url) === false) own(); else if (got.get(url)) pic(); else have(url).then(im => { got.set(url, !!im); if (im) pic(); else own(); });
  return e;
}

// ── 성 그림 ─────────────────────────────────────────────
// 지도에 서 있는 것과 같은 그림(assets/world/city-*.webp). 어느 그림인지는 지도의 규칙(cities.js의 kindOf)을 따른다
// 190년 판의 성은 사는 사람이 늘면 그림이 바뀌므로 크기를 지금 천하에서 읽는다(천하가 없는 화면에서는 처음 크기)
let kinds; const kindOf = id => (kinds ||= import('../gfx/world/cities.js').catch(() => null)).then(m => m?.artOf(id, globalThis.app?.world) || 'mid');
export function cityPic(id, w) {
  const e = document.createElement('div'); e.className = 'city'; e.setAttribute('aria-hidden', 'true'); if (w) e.style.width = w;
  kindOf(id).then(k => have(`${ASSETS}world/city-${k}.webp`)).then(im => { if (!im) { e.append(citySvg()); return; } const n = im.cloneNode(); n.alt = ''; n.draggable = false; e.append(n); }); return e;
}
// 그림이 없을 때의 성
const citySvg = () => svg(`<ellipse cx="70" cy="70" rx="66" ry="25" fill="#6d6a3e"/>${E('M10 52 30 34H110L130 52V74L112 88H28L10 74Z', '#b98f5c', 3)}${P('M10 52 30 34H110L130 52 112 62H28Z', '#8a6a42')}${[[36, 46], [58, 42], [82, 42], [104, 46], [46, 56], [94, 56]].map(([x, y]) => house(x, y, 1)).join('')}${E('M54 66H86V88H54Z', '#c9a06a', 2.500)}${E('M64 88V78A6 6 0 0 1 76 78V88Z', '#2a160c', 1.500)}${at(house(0, 0, 1), 70, 60, 2)}`, '0 0 140 96');

// 지도 그림을 한가할 때 한 장씩 미리 읽어 둔다. 성 창과 출진 창을 처음 열 때 그림이 늦게 뜨지 않는다
export function warmMap() {
  const jobs = ['world/city-capital', 'world/city-mid', 'world/city-small', 'world/city-south', 'world/city-west', ...(CASTLES.some(c => c.gate) ? ['world/city-gate-east', 'world/city-gate-rock', 'world/city-gate-north'] : ['world/city-pass']), 'events/march', 'events/january'].map(k => () => have(`${ASSETS}${k}.webp`).then(im => im?.decode?.())), idle = f => window.requestIdleCallback ? requestIdleCallback(f, { timeout: 800 }) : setTimeout(f, 60);
  const next = () => { const j = jobs.shift(); if (j) j().catch(() => null).then(() => idle(next)); }; idle(next);
}

// ── 세력 깃발: 세력 색 바탕에 금줄과 한자 ──
export function flagSvg(color, dark, han, o = {}) {
  const t = hj(han || ''), two = t.length > 1, ink = o.ink || '#fff4de';
  return svg(`<rect x=".5" y=".5" width="39" height="39" fill="#0a0604"/><rect x="1.700" y="1.700" width="36.600" height="36.600" fill="${color}"/><path d="M1.700 1.700H38.300L1.700 31Z" fill="#fff" opacity=".13"/><path d="M38.300 9V38.300H1.700Z" fill="${dark || '#000'}" opacity=".5"/><rect x="3.300" y="3.300" width="33.400" height="33.400" fill="none" stroke="#ffeed0" stroke-opacity=".6" stroke-width=".9"/><text x="20" y="${two ? 26 : 29.500}" text-anchor="middle" font-family="'Yuji Boku','Gungsuh','Song Myung',serif" font-size="${two ? 16 : 26}" fill="${ink}"${/^#[0-7]/.test(o.ink || '') ? '' : ' stroke="#1a0803" stroke-opacity=".55" stroke-width="1.400" paint-order="stroke"'}>${t}</text>`, '0 0 40 40', 'flagsvg');
}

