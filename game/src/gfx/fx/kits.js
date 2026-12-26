// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 새 무장기의 그림과 소리를 다섯 파일(kits-a ~ kits-e)에서 모은다. 여기 없는 것은 moves.js의 바탕(BASE)과 기본 그림(basic)이 나온다.
//   READY[id](fx, c)  준비 동작이 시작될 때(터지기 .27초 앞). 값은 CAST와 같다
//   CAST[id](fx, c)  무장기가 터질 때. c = { x, z, dx, dz, ax, az, k shape, team, off }
//   MOVE.rush[id](fx, e) … hunt strike leap land zig turn self  전투가 알려 준 사건마다. x와 tx는 세계 좌표
//   ON[사건][id](fx, e)  나머지 사건(taunt part wall bar call gone charm decoy hide seen blink bolt storm device shoot barrage wave zone seal mark burst vuln hook back shield undying). 없으면 states.js의 바탕
//   HITS[id](fx, E)  병사가 맞은 자리.  SND[id] = [[소리 이름, 크기, 늦춤], …] 터질 때.  SND_AT.strike[id] …  그 사건 때(last는 마지막 한 방)
import * as A from './kits-a.js';
import * as B from './kits-b.js';
import * as C from './kits-c.js';
import * as D from './kits-d.js';
import * as E from './kits-e.js';
import * as Q from './kits-f.js';
import * as N from './kits-g.js';
import * as U from './kits-h.js';
import * as Z from './azure.js';
import * as W from './aids.js';
import * as O from './foes.js';
const L = [A, B, C, D, E, Q, N, U, Z, W, O], all = k => Object.assign({}, ...L.map(m => m[k])), KEYS = ['rush', 'hunt', 'strike', 'leap', 'land', 'zig', 'turn', 'self', 'taunt', 'part', 'wall', 'bar', 'call', 'gone', 'charm', 'decoy', 'hide', 'seen', 'blink', 'bolt', 'storm', 'device', 'shoot', 'barrage', 'wave', 'zone', 'seal', 'mark', 'burst', 'vuln', 'hook', 'back', 'shield', 'undying', 'push', 'shot', 'gust', 'swing', 'smash', 'lob', 'star1', 'flood', 'flit', 'quake', 'cross', 'lanes', 'snake', 'curve', 'converge', 'star', 'slit', 'belt', 'orbit', 'dance', 'beasts', 'ward', 'leash', 'toss', 'weave', 'link', 'thorn', 'rake', ...L.flatMap(m => Object.keys(m.ON || {}))];
export const READY = all('READY'), CAST = all('CAST'), HITS = all('HITS'), SND = all('SND'), MOVE = Object.fromEntries(KEYS.map(k => [k, Object.assign({}, all(k.toUpperCase()), ...L.map(m => m.ON?.[k]))])), SND_AT = Object.fromEntries([...KEYS, 'last'].map(k => [k, Object.assign({}, ...L.map(m => m.SND_AT?.[k]))]));
export const defineKits = P => { for (const m of L) m.define?.(P); };
