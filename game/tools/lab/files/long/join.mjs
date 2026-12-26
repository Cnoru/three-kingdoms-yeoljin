// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 사로잡은 장수가 등용을 받아들일 가망을 진짜 코드로 센다: node long/join.mjs [군주=liu]
const SRC = new URL('../dev/game/src/', import.meta.url).href;
const { World } = await import(SRC + 'world/world.js'), C = await import(SRC + 'world/captives.js'), { T, VIRTUE } = await import(SRC + 'world/const.js'), { OFFICER } = await import(SRC + 'data/officers.js').then(m => m.OFFICER ? m : import(SRC + 'data/index.js')).catch(() => ({}));
const { FACTIONS } = await import(SRC + 'data/factions.js').catch(() => ({ FACTIONS: {} })); const me = process.argv[2] || 'liu';
console.log('WILL', JSON.stringify(T.WILL), 'SOFT', T.SOFT, T.SOFT_POL, T.SOFT_GIFT, 'JAIL', T.JAIL_YEAR, T.JAIL_MAX, 'FAVOR', T.HEART_FAVOR, 'GRUDGE', T.HEART_GRUDGE, T.HEART_HEAVY, 'STAY', T.HEART_STAY);
const w = World.create({ lord: me, difficulty: 1, seats: [{ name: '나' }], seed: 7 }), s = w.s, nm = id => OFFICER?.[id]?.name || id, at = Object.keys(s.castles).find(c => s.castles[c].f === me);
const cnt = f => Object.values(s.castles).filter(c => c.f === f).length, pct = x => (x * 100).toFixed(0) + '%';
// 사로잡힌 것처럼 만들어 마음을 센다
const as = (id, fn) => { const o = s.officers[id], old = { ...o }; Object.assign(o, { state: 'captive', held: me, at, since: s.day }); const r = fn(o); Object.assign(o, old); return r; };
const show = (id, o) => { const h = C.heart(s, id); return `${h.v.toFixed(0)}점 ${pct(C.chance(h.v))} (${h.up || '-'}/${h.down || '-'})`; };
console.log('성', JSON.stringify(Object.fromEntries([...new Set(Object.values(s.castles).map(c => c.f))].map(f => [f, cnt(f)]))));
const rows = []; for (const id of Object.keys(s.officers)) { const o = s.officers[id]; if (o.f === me || o.state !== 'ok' || C.feelingOf(s, id).text === undefined) continue; if (o.f === 'free') continue; const v = as(id, () => C.heart(s, id).v); rows.push({ id, f: o.f, v, p: C.chance(v), loyal: o.loyal, vir: VIRTUE[id] }); }
rows.sort((a, b) => b.p - a.p || b.v - a.v); console.log('처음 해, 곧바로 등용할 때 (장수, 세력, 충성, 절개, 점수, 가망)');
for (const r of rows) console.log(nm(r.id).padEnd(5), r.f.padEnd(6), String(r.loyal).padStart(3), r.vir, r.v.toFixed(0).padStart(4), pct(r.p));
const avg = rows.reduce((n, r) => n + r.p, 0) / rows.length; console.log('평균', pct(avg), '명', rows.length);
// 같은 장수를 은혜, 원한, 옥, 설득, 세력 멸망으로
for (const id of ['xiahoudun', 'zhangliao', 'huangzhong', 'machao', 'xuhuang'].filter(x => s.officers[x] && s.officers[x].f !== me)) {
  const base = as(id, o => show(id, o)), fav = as(id, o => { o.marks = [...(o.marks || []), { kind: 'favor', to: 'liubei', me: true, day: s.day }]; const r = show(id, o); return r; }), old = s.day; let jail = [];
  for (const y of [1, 2, 3]) { as(id, o => { o.since = s.day; s.day += 360 * y; o.soft = Math.min(40, y * (T.SOFT + 80 * T.SOFT_POL + T.SOFT_GIFT)); jail.push(`${y}년째 ${show(id, o)}`); s.day = old; }); }
  const f = s.officers[id].f, keep = {}; for (const c in s.castles) if (s.castles[c].f === f) { keep[c] = f; s.castles[c].f = me; } const gone = as(id, o => show(id, o)); for (const c in keep) s.castles[c].f = keep[c];
  const lo = as(id, o => { o.loyal = 50; return show(id, o); });
  console.log(`\n${nm(id)} 지금 ${base} | 은혜가 있으면 ${fav} | 충성이 50이면 ${lo} | 그 세력이 망하면 ${gone} | 옥에 두고 해마다 정치 80짜리가 예물 들고 설득 ${jail.join(', ')}`);
}
