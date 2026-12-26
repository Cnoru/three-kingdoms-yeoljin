// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 맞춘 수를 quick.js와 judge.js의 글에 써 넣는다. node fill.mjs <par 이름> <game 폴더 또는 엔진 폴더> [HARD를 적은 파일] [FIT을 적은 파일]
import fs from 'node:fs'; import path from 'node:path';
const n = v => { const s = String(Math.round(v * 1000) / 1000); return s.replace(/^(-?)0\./, '$1.'); }, obj = o => '{ ' + Object.entries(o).map(([k, v]) => `${k}: ${typeof v === 'object' ? (Object.keys(v).length ? obj(v) : '{}') : n(v)}`).join(', ') + ' }';
export function fill(src, { Q, AFTER }, hard = null) {
  let s = src.replace(/\r\n/g, '\n'); const one = (re, to) => { const m = s.match(re); if (!m) throw new Error('못 찾음 ' + re); s = s.replace(re, to); };
  for (const k of ['K', 'K2', 'MASS', 'NARROW', 'OWN', 'STR', 'LEAD', 'INT', 'LV', 'HPMAX', 'GIFT', 'WEARY', 'WEARY1', 'CALL', 'DEPTH', 'FRESH', 'OUT', 'GATE', 'WALL', 'RUSH', 'FIRE', 'VOLLEY', 'ALONE', 'REAR', 'DRAW']) one(new RegExp(`([ {])${k}: -?[\\d.]+(,)`), `$1${k}: ${n(Q[k])}$2`);
  one(/ARTS: \[\[[^;\n]*?\]\], ITEM: \[[^\]]*\]/, `ARTS: [${Q.ARTS.map(a => `[${a.map(n).join(', ')}]`).join(', ')}], ITEM: [${Q.ITEM.map(n).join(', ')}]`); one(/USE: \[[^\]]*\]/, `USE: [${Q.USE.map(n).join(', ')}]`); one(/HABIT: \{[^}]*\}/, `HABIT: ${obj(Q.HABIT)}`); one(/TYPE: \{[^}]*\}/, `TYPE: ${obj(Q.TYPE)}`); if (hard) one(/HARD: \[[^\]]*\]/, `HARD: [${hard.map(n).join(', ')}]`);
  const kits = Object.entries(Q.KIT), fam = ['blade', 'spear', 'guard', 'brute', 'rider', 'archer', 'sage', 'schemer', 'civil', 'beauty', 'mystic', 'nanman'], A = kits.filter(([k]) => fam.includes(k)).sort((a, b) => fam.indexOf(a[0]) - fam.indexOf(b[0])), B = kits.filter(([k]) => !fam.includes(k)), line = L => L.map(([k, v]) => `${k}: ${n(v)}`).join(', '), rows = []; for (let i = 0; i < B.length; i += 8) rows.push(B.slice(i, i + 8));
  one(/  KIT: \{[^}]*\},/, `  KIT: {\n${[A, ...rows].map(L => `    ${line(L)},`).join('\n')}\n  },`);
  one(/  LAND: \{[\s\S]*?\n  \},|  LAND: \{\},/, `  LAND: {\n${Object.entries(Q.LAND).map(([k, v]) => `    ${k}: ${obj(v)},`).join('\n')}\n  },`);
  for (const k of ['men', 'hp', 'lose', 'run', 'hurt', 'fall']) one(new RegExp(`\\n  ${k}: +\\{.*\\},( *//.*)?\\n`), (_, c) => `\n  ${(k + ':').padEnd(6)}${obj(AFTER[k])},${c || ''}\n`); one(/\n  same: [\d.]+,/, `\n  same: ${n(AFTER.same)},`); return s;
}
if (process.argv[1]?.endsWith('fill.mjs')) {
  const [, , par, dir, hardF, fitF] = process.argv, here = import.meta.dirname, P = JSON.parse(fs.readFileSync(path.join(here, `par-${par}.json`), 'utf8')), f = path.join(path.resolve(dir), 'src/world/quick.js'), hard = hardF && hardF !== '-' ? JSON.parse(fs.readFileSync(path.join(here, hardF), 'utf8')) : null;
  fs.writeFileSync(f, fill(fs.readFileSync(f, 'utf8'), P, hard)); console.log('채움', f);
  if (fitF) { const j = path.join(path.resolve(dir), 'src/world/judge.js'), t = fs.readFileSync(j, 'utf8'), F = fs.readFileSync(path.join(here, fitF), 'utf8').trim(), m = t.match(/const FIT = \{.*\};/); if (!m) throw new Error('FIT'); fs.writeFileSync(j, t.replace(m[0], `const FIT = ${F};`)); console.log('FIT', F); }
}
