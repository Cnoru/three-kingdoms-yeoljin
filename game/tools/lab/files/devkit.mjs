// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 복사본(dev/game)의 파일을 고치는 도구. 줄 끝(CRLF)을 그대로 지킨다
import fs from 'node:fs';
export const DEV = '@LAB@/dev/game/';
const CR = {};
export const read = f => { const t = fs.readFileSync(DEV + f, 'utf8'); CR[f] = t.includes('\r\n'); return t.replace(/\r\n/g, '\n'); };
export const write = (f, s) => { fs.writeFileSync(DEV + f, CR[f] ? s.replace(/\r?\n/g, '\r\n') : s); console.log(f, 'ok'); };
export function edit(f, list) { let s = read(f); for (const [a, b] of list) { const n = typeof a === 'string' ? s.split(a).length - 1 : (s.match(new RegExp(a.source, a.flags.includes('g') ? a.flags : a.flags + 'g')) || []).length; if (n !== 1) throw new Error(f + ' ' + n + '번: ' + String(a).slice(0, 110)); s = s.replace(a, () => b); } write(f, s); }
// 두 표시 사이(앞 표시 포함, 뒤 표시 제외)를 통째로 바꾼다
export function between(f, a, z, b) { const s = read(f), i = s.indexOf(a), j = s.indexOf(z, i + a.length); if (i < 0 || j < 0) throw new Error(f + ' 사이를 못 찾음: ' + a.slice(0, 60)); write(f, s.slice(0, i) + b + s.slice(j)); }
