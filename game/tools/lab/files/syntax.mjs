// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 게임 소스 전부의 문법을 프로그램 하나로 한 번에 본다(1초 안쪽): node --experimental-vm-modules --no-warnings syntax.mjs [폴더]
// 불러오는 이름이 정말 내보내졌는지도 함께 본다
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';
const root = path.resolve(process.argv[2] || 'dev/game/src'), files = [], mod = new Map(); let bad = 0;
const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.m?js$/.test(e.name)) files.push(p); } }; walk(root);
for (const f of files) { const t = fs.readFileSync(f, 'utf8'); try { new vm.SourceTextModule(t, { identifier: f }); mod.set(path.normalize(f), t); } catch (e) { bad++; console.log('문법 오류', path.relative(root, f), String(e.stack || e).split('\n').slice(0, 4).join(' | ').slice(0, 360)); } }
// 내보낸 이름
const names = new Map(); const outs = f => {
  if (names.has(f)) return names.get(f); const s = new Set(); names.set(f, s); const t = mod.get(f); if (t == null) return s; const u = t.replace(/\/\*[\s\S]*?\*\//g, ' ');
  for (const m of u.matchAll(/(?:^|[\n;}])\s*export\s+(?:async\s+)?(?:function\s*\*?|class)\s+([\w$]+)/g)) s.add(m[1]);
  for (const m of u.matchAll(/(?:^|[\n;}])\s*export\s+(?:const|let|var)\s+/g)) s.add('*var');
  if (/(?:^|[\n;}])\s*export\s+default\b/.test(u)) s.add('default');
  for (const m of u.matchAll(/(?:^|[\n;}])\s*export\s*\{([^}]*)\}/g)) for (const x of m[1].split(',')) { const n = x.trim().split(/\s+as\s+/).pop(); if (n) s.add(n); }
  for (const m of u.matchAll(/(?:^|[\n;}])\s*export\s*\*\s*from\s*['"]([^'"]+)['"]/g)) s.add('*from');
  return s;
};
let miss = 0;
for (const [f, t] of mod) for (const m of t.matchAll(/(?:^|[\n;])\s*import\s*(?:([\w$]+)\s*,?\s*)?(?:\{([^}]*)\})?\s*(?:\*\s*as\s+[\w$]+\s*)?from\s*['"](\.[^'"]+)['"]/g)) {
  const to = path.normalize(path.join(path.dirname(f), m[3])); if (!fs.existsSync(to)) { miss++; console.log('없는 파일', path.relative(root, f), '→', m[3]); continue; } if (!mod.has(to)) continue;
  const s = outs(to), src = mod.get(to); for (const x of (m[2] || '').replace(/\/\*[\s\S]*?\*\//g, ' ').split(',')) { const n = x.trim().split(/\s+as\s+/)[0]; if (!n || s.has(n) || s.has('*from')) continue; if (s.has('*var') && new RegExp('export\\s+(?:const|let|var)[\\s\\S]*?(?:^|[\\s,{])' + n.replace(/\$/g, '\\$') + '\\s*(?:=|,|;|\\}|:)').test(src)) continue; miss++; console.log('내보내지 않은 이름', path.relative(root, f), '←', path.relative(root, to), n); }
  if (m[1] && !s.has('default')) { miss++; console.log('default 없음', path.relative(root, f), '←', path.relative(root, to)); }
}
console.log(`파일 ${files.length}, 문법 오류 ${bad}, 이어지지 않는 이름 ${miss}`); process.exit(bad || miss ? 1 : 0);
