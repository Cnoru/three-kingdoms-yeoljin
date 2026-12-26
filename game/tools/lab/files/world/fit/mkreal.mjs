// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 시험이 쓰는 표(test/quick-real.json)를 만든다. node mkreal.mjs <pick:real[,real]> <차림 수=56> "<언제의 엔진인지>"
// 진짜 엔진으로 세 번 넘게 돌린 차림에서 꼬리표마다 고르게 뽑는다. 둘씩 싸운 차림(p 2)을 빼거나 편을 바꾸지 말 것: main의 dev/ahead/whole.mjs가 0번 편을 플레이어로 놓고 다시 싸운다
import fs from 'node:fs'; import { load, avg, sum } from './lib.mjs'; import { ITEMS } from '../../dev/game/src/data/world.js';
const [, , src, want = '56', when = '', least = '3'] = process.argv, [pick, names] = src.split(':'), { R } = load(pick, ...names.split(',')), by = new Map(); for (const r of R) { if (!by.has(r.i)) by.set(r.i, []); by.get(r.i).push(r); }
const HORSES = new Set(ITEMS.filter(i => i.kind === 'horse').map(i => i.id)), rideOf = o => (o.items || []).map(x => x?.id || x).find(x => HORSES.has(x)) || '', r3 = v => Math.round(v * 1000) / 1000, zoneText = z => z.terrain + (z.up == null ? '' : z.up), L = [...by.values()].filter(l => l.length >= +least), tags = ['lv1', 'lv5', 'lv10', 'lv15', 'lv22', 'big', 'field', 'siege', 'worn', 'solo', 'even', 'few'], took = new Set(), out = [];
for (let k = 0; out.length < Math.min(+want, L.length); k++) { const t = tags[k % tags.length], l = L.find(l => !took.has(l) && (l[0].set.tags || []).includes(t)) || L.find(l => !took.has(l)); took.add(l); out.push(l); }
const line = l => { const s = l[0].s; return JSON.stringify({ k: s.kind === 'siege' ? 1 : 0, p: s.per || 1, a: s.attacker, w: s.wall, z: s.zones.map(zoneText).join(' '),
  s: s.sides.map(x => ({ t: x.tactic || '', i: x.wit, o: x.officers.map((o, i) => [o.id, x.troops[i], o.lv, o.str, o.lead, o.int, o.hp, o.hpMax, o.skill || 1, o.speed || 1, (o.arts || [0, 0, 0, 0]).join(''), o.ult ? 1 : 0, o.post === 'rear' ? 1 : 0, rideOf(o)]) })),
  r: l.map(r => [r.w, r.n, ...[0, 1].flatMap(t => [r3(Math.min(1, sum(r.troops[t]) / r.thin / Math.max(1, sum(s.sides[t].troops)))), r3(avg(r.hp[t])), r.fallen[t]])]) }); };
fs.writeFileSync(new URL('../../dev/game/test/quick-real.json', import.meta.url), `{"when":${JSON.stringify(when)},"list":[\n${out.map(line).join(',\n')}\n]}\n`); console.log(out.length, '차림', sum(out.map(l => l.length)), '번', '둘씩', out.filter(l => l[0].s.per > 1).length);
