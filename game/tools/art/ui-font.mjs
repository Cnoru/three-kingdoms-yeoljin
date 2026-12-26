// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 글꼴을 가져오고, 게임의 글자가 빠짐없이 들어 있는지 본다. 설치가 필요 없다.
//   node tools/art/ui-font.mjs                        지금 글꼴에 없는 글자를 찾는다(src의 모든 글, 한자 이름표 포함)
//   node tools/art/ui-font.mjs <@fontsource 폴더>      공개 글꼴 꾸러미에서 필요한 조각과 LICENSE를 assets/fonts로 가져온 뒤에 찾는다
// 글꼴은 모두 SIL Open Font License 1.1이라 게임에 넣어 나눠 줄 수 있다. 조각마다 어느 글자에 쓸지는 src/ui/fonts.css에 적혀 있다.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
const GAME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), OUT = path.join(GAME, 'assets/fonts');
const FONTS = {
  'Song Myung': ['song-myung', ['korean-400', 'latin-400']],
  'Gowun Batang': ['gowun-batang', ['korean-400', 'korean-700', 'latin-400', 'latin-700']],
  'Yuji Boku': ['yuji-boku', ['japanese-400']],
  'East Sea Dokdo': ['east-sea-dokdo', ['korean-400', 'latin-400']],
};
const from = process.argv[2];
if (from) {
  fs.mkdirSync(OUT, { recursive: true });
  for (const [id, parts] of Object.values(FONTS)) { for (const p of parts) fs.copyFileSync(path.join(from, id, 'files', `${id}-${p}-normal.woff2`), path.join(OUT, `${id}-${p}.woff2`)); fs.copyFileSync(path.join(from, id, 'LICENSE'), path.join(OUT, `${id}-LICENSE.txt`)); }
}

// woff2에서 '글자 → 모양' 표(cmap)만 꺼낸다
const TAGS = 'cmap head hhea hmtx maxp name OS/2 post cvt_ fpgm glyf loca prep CFF_ VORG EBDT EBLC gasp hdmx kern LTSH PCLT VDMX vhea vmtx BASE GDEF GPOS GSUB EBSC JSTF MATH CBDT CBLC COLR CPAL SVG_ sbix acnt avar bdat bloc bsln cvar fdsc feat fmtx fvar gvar hsty just lcar mort morx opbd prop trak Zapf Silf Glat Gloc Feat Sill'.split(' ');
export function chars(file) {
  const b = fs.readFileSync(file), n = b.readUInt16BE(12), size = b.readUInt32BE(20); let p = 48, at = 0, cmap = null;
  const num = () => { let v = 0; for (let i = 0; i < 5; i++) { const c = b[p++]; v = v * 128 + (c & 127); if (!(c & 128)) break; } return v; };
  for (let i = 0; i < n; i++) { const f = b[p++], k = f & 63, ver = f >> 6; let tag = TAGS[k]; if (k === 63) { tag = b.toString('latin1', p, p + 4); p += 4; } let len = num(); if ((tag === 'glyf' || tag === 'loca') ? ver === 0 : ver !== 0) len = num(); if (tag === 'cmap') cmap = [at, len]; at += len; }
  const d = zlib.brotliDecompressSync(b.subarray(p, p + size)), t = d.subarray(cmap[0], cmap[0] + cmap[1]), set = new Set();
  for (let i = 0, m = t.readUInt16BE(2); i < m; i++) {
    const o = t.readUInt32BE(4 + i * 8 + 4), f = t.readUInt16BE(o);
    if (f === 12) for (let g = 0, k = t.readUInt32BE(o + 12); g < k; g++) { const q = o + 16 + g * 12; for (let c = t.readUInt32BE(q), e = t.readUInt32BE(q + 4); c <= e; c++) set.add(c); }
    if (f === 4) { const s = t.readUInt16BE(o + 6) / 2; for (let g = 0; g < s; g++) { const e = t.readUInt16BE(o + 14 + g * 2), c0 = t.readUInt16BE(o + 16 + s * 2 + g * 2), dl = t.readInt16BE(o + 16 + s * 4 + g * 2), ro = t.readUInt16BE(o + 16 + s * 6 + g * 2); for (let c = c0; c <= e && c < 65535; c++) { let gl = (c + dl) & 65535; if (ro) { const q = o + 16 + s * 6 + g * 2 + ro + (c - c0) * 2; gl = q + 1 < t.length ? t.readUInt16BE(q) : 0; if (gl) gl = (gl + dl) & 65535; } if (gl) set.add(c); } } }
  }
  return set;
}

// 게임에 나오는 글자 모으기(주석은 뺀다)
const used = new Map(), walk = d => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const q = path.join(d, f.name); if (f.isDirectory()) walk(q); else if (/\.(js|css|html)$/.test(f.name)) { const s = fs.readFileSync(q, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[;{}\s])\/\/[^\n]*/g, '$1'); for (const c of s) { const v = c.codePointAt(0); if (v > 126 && !used.has(v)) used.set(v, path.relative(GAME, q)); } } } };
walk(path.join(GAME, 'src')); const kinds = { 한글: v => v >= 0xac00 && v <= 0xd7a3, 한자: v => v >= 0x4e00 && v <= 0x9fff || v >= 0x3400 && v <= 0x4dbf || v >= 0xf900 && v <= 0xfaff, 기호: v => !(v >= 0xac00 && v <= 0xd7a3) && !(v >= 0x3400 && v <= 0x9fff) && !(v >= 0xf900 && v <= 0xfaff) };
for (const [name, [id, parts]] of Object.entries(FONTS)) {
  const all = new Set(); let kb = 0; for (const p of parts) { const f = path.join(OUT, `${id}-${p}.woff2`); kb += fs.statSync(f).size / 1024; if (/700/.test(p)) continue; for (const c of chars(f)) all.add(c); }
  const miss = Object.entries(kinds).map(([k, is]) => { const u = [...used.keys()].filter(is), m = u.filter(v => !all.has(v)); return `${k} ${u.length - m.length}/${u.length}` + (m.length && (k !== '한자' || id === 'yuji-boku') && (k !== '한글' || id !== 'yuji-boku') ? ` 없음: ${m.slice(0, 80).map(v => String.fromCodePoint(v)).join('')}` : ''); });
  console.log(`${name.padEnd(15)} ${String(Math.round(kb)).padStart(5)}KB  글자 ${all.size}  |  ${miss.join('  |  ')}`);
}
