// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 그림과 소리 파일의 시험: 자료와 코드에 적힌 이름마다 파일이 있고, 열 수 있는 파일이어야 한다. 1초면 끝난다.
// 실행: node --test game/test/assets.test.mjs
// 초상을 새로 넣었는데 작은 그림이 없다고 하면 tools/art/faces.mjs를 돌린다.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { OFFICERS, TROOP } from '../src/data/officers.js';
import { SKILLS, TACTICS } from '../src/data/skills.js';
import { ITEMS, TERRAIN, CASTLES } from '../src/data/world.js';
import { SITES } from '../src/gfx/world/geo.js';
import { SOUNDS, MUSIC, LOOPS } from '../src/audio/manifest.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), A = path.join(ROOT, 'assets');
// 파일이 있고, 이름에 맞는 형식으로 시작하는지 본다. 문제가 있으면 까닭을, 없으면 null을 준다
function wrong(file) {
  let b; try { b = fs.readFileSync(file); } catch { return path.relative(ROOT, file) + ' 없음'; }
  const t = b.subarray(0, 16).toString('latin1'), ok = file.endsWith('.webp') ? t.startsWith('RIFF') && t.slice(8, 12) === 'WEBP' : file.endsWith('.ogg') ? t.startsWith('OggS') : file.endsWith('.png') ? t.slice(1, 4) === 'PNG' : b.length > 0;
  return ok ? null : path.relative(ROOT, file) + ' 깨짐';
}
const all = files => assert.deepEqual([...new Set(files)].map(wrong).filter(Boolean), []);
const code = (function walk(d) { return fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : /\.(js|css)$/.test(e.name) ? [[path.join(d, e.name), fs.readFileSync(path.join(d, e.name), 'utf8')]] : []); })(path.join(ROOT, 'src'));

describe('그림과 소리 파일', () => {
  test('모든 장수에게 큰 초상, 중간 초상, 작은 초상이 있다', () => all(OFFICERS.flatMap(o => ['', 'm/', 's/'].map(d => path.join(A, 'portraits', d, o.id + '.webp')))));
  test('작은 초상은 큰 초상보다 가볍다', () => { for (const o of OFFICERS) { const [l, m, s] = ['', 'm/', 's/'].map(d => fs.statSync(path.join(A, 'portraits', d, o.id + '.webp')).size); assert.ok(s < m && m < l, `${o.name}: ${l} ${m} ${s}`); } });
  test('무장기, 물건, 계책, 땅, 병종의 작은 그림이 모두 있다', () => all([...Object.keys(SKILLS).map(k => 'skill-' + k), ...ITEMS.map(i => 'item-' + i.id), ...Object.keys(TACTICS).map(k => 'tactic-' + k), ...Object.keys(TERRAIN).map(k => 'terrain-' + k), ...Object.keys(TROOP).map(k => 'troop-' + k)].map(n => path.join(A, 'icons', n + '.webp'))));
  test('소리 목록에 적힌 파일이 모두 있다', () => all([...Object.values(SOUNDS).flatMap(s => s.files), ...Object.values(MUSIC).map(m => m.file), ...Object.values(LOOPS).map(l => l.file)].map(f => path.join(A, 'audio', f))));
  test('코드와 꾸밈에 적힌 그림 주소가 모두 있다', () => all(code.flatMap(([f, t]) => [
    ...[...t.matchAll(/(?:\/assets\/|ASSETS(?: \+ '|\}))([\w./-]+\.(?:webp|png|jpg|json|bin|ogg|woff2))/g)].map(m => path.join(A, m[1])),
    ...[...t.matchAll(/scene\('([a-z]+)'/g)].map(m => path.join(A, 'events', m[1] + '.webp')),
    ...[...t.matchAll(/(?:ART|TEX) \+ '([\w-]+\.(?:png|webp))'/g)].map(m => m[0].startsWith('TEX') ? path.join(A, 'tex', m[1]) : path.join(path.dirname(f), 'art', m[1])),
    ...[...t.matchAll(/ART_KEYS = \[([^\]]+)\]/g)].flatMap(m => [...m[1].matchAll(/'(\w+)'/g)].map(k => path.join(path.dirname(f), 'hudart', k[1] + '.webp'))),
  ])));
  // 웹에 올리면 게임은 https://이름.github.io/저장소/game/ 같은 하위 주소에 놓인다. '/'로 시작하는 주소는 거기서 깨지므로 src/root.js의 ASSETS와 ROOT를 쓴다
  test('맨 위(/)에서 시작하는 주소가 없다', () => assert.deepEqual([[path.join(ROOT, 'index.html'), fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')], ...code].flatMap(([f, t]) => [...t.matchAll(/['"`(=]\/(?:assets|src|vendor|save|live)\b.{0,30}/g)].map(m => path.relative(ROOT, f) + ': ' + m[0])), []));
  test('천하 지도에 모든 성의 자리가 있다', () => assert.deepEqual(CASTLES.filter(c => !SITES.some(s => s.id === c.id)).map(c => c.name), []));
  test('다른 파일에서 불러오는 코드가 모두 있다', () => { const miss = code.flatMap(([f, t]) => [...t.matchAll(/(?:from |import\()'(\.{1,2}\/[^'$]+)'/g)].filter(m => !fs.existsSync(path.resolve(path.dirname(f), m[1]))).map(m => path.relative(ROOT, f) + ' → ' + m[1])); assert.deepEqual(miss, []); });
});
