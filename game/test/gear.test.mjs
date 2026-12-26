// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 보물대로 바뀌는 장수의 모습(gfx/chars/gear.js)의 시험. 규칙마다 하나씩 있다.
// 실행: node --test game/test/gear.test.mjs
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { wear, lookKey, shoots, compose, cloth, dye, HORSE, PX, PT } from '../src/gfx/chars/gear.js';
import { who } from '../src/gfx/chars/who.js';
import { OFFICER, OFFICERS } from '../src/data/officers.js';
import { ITEMS } from '../src/data/world.js';
import { World, makeOff } from '../src/world/world.js';
import { Battle } from '../src/battle/battle.js';
import { practiceSetup } from '../src/game/practice.js';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '../assets/sprites/'), J = JSON.parse(fs.readFileSync(DIR + 'gear.json', 'utf8')), T = JSON.parse(fs.readFileSync(DIR + 'sheets.json', 'utf8'));
const RIDERS = Object.keys(T).filter(n => /^[og]-/.test(n)), ARMS = ITEMS.filter(i => i.kind === 'weapon').map(i => i.id), HORSES = ITEMS.filter(i => i.kind === 'horse').map(i => i.id), lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };

describe('무엇을 든 모습인가', () => {
  test('처음부터 지닌 보물은 원래 그림 그대로다', () => {
    for (const o of OFFICERS) { const own = ITEMS.filter(i => i.at === o.id).map(i => i.id); if (o.id === 'caohong') continue; assert.equal(wear(o.id, own), null, o.id + ' ' + own); }
  });
  test('받은 보물을 들고, 받은 말을 탄다', () => {
    assert.deepEqual(wear('zhaoyun', ['cheonggang', 'bangcheon'].slice(1)), { weapon: 'bangcheon', horse: null }); assert.deepEqual(wear('zhaoyun', ['cheonggang', 'jeokto']), { weapon: null, horse: 'jeokto' }); assert.deepEqual(wear('guanyu', ['manseok', 'jeokto']), { weapon: 'manseok', horse: null });
    assert.deepEqual(wear('caohong', ['johwang']), { weapon: null, horse: 'johwang' }, '조홍은 제 그림이 없으므로 조황비전도 입혀야 보인다');
  });
  test('보물을 남에게 주면 보통 무기와 보통 말이 된다', () => {
    assert.deepEqual(wear('lvbu', []), { weapon: 'spear', horse: null }); assert.deepEqual(wear('guanyu', []), { weapon: 'glaive', horse: 'plain' }); assert.deepEqual(wear('liubei', ['ssanggo']), { weapon: null, horse: 'plain' }); assert.deepEqual(wear('huangzhong', []), { weapon: 'bow', horse: null }); assert.deepEqual(wear('caocao', ['jeolyeong']), { weapon: 'sword', horse: null });
    assert.equal(wear('zhaoyun', []), null, '조운의 그림은 창을 들고 있으므로 청강검을 주어도 그대로다'); assert.equal(wear('zhangliao', []), null);
  });
  test('무기가 둘이면 더 센 것을 들고, 책이나 귀한 물건은 모습을 바꾸지 않는다', () => {
    assert.equal(wear('weiyan', ['chilseong', 'bangcheon']).weapon, 'bangcheon'); assert.equal(wear('weiyan', ['bangcheon', 'chilseong']).weapon, 'bangcheon');
    const rest = ITEMS.filter(i => i.kind !== 'weapon' && i.kind !== 'horse').map(i => i.id); assert.ok(rest.length); assert.equal(wear('weiyan', rest), null);
  });
  test('보물을 이름으로 주든 자료로 주든 같고, 모습이 다르면 이름표도 다르다', () => {
    assert.deepEqual(wear('zhaoyun', [ITEMS.find(i => i.id === 'samo')]), wear('zhaoyun', ['samo'])); assert.equal(lookKey(null), ''); const keys = new Set(); for (const w of [null, ...ARMS]) for (const h of [null, ...HORSES]) if (w || h) keys.add(lookKey({ weapon: w, horse: h })); assert.equal(keys.size, (ARMS.length + 1) * (HORSES.length + 1) - 1);
  });
});

describe('그림 조각', () => {
  test('말 탄 그림판마다 지운 몸과 말 조각이 있고, 모두 더해 40MB 안쪽이며 원본은 없다', () => {
    let sum = 0; for (const n of RIDERS) for (const k of ['bare', 'horse']) { const f = `${DIR}${n}-${k}.webp`; assert.ok(fs.existsSync(f), f); const s = fs.statSync(f).size; assert.ok(s > 20000, `${f} ${s}`); sum += s; }
    for (const f of fs.readdirSync(DIR + 'gear')) { assert.match(f, /^[a-z-]+\.webp$/); sum += fs.statSync(DIR + 'gear/' + f).size; } assert.ok(RIDERS.length >= 47); assert.ok(sum < 40e6, `${(sum / 1e6).toFixed(1)}MB`);
  });
  test('보물 무기와 보통 무기의 그림이 모두 있다', () => {
    for (const a of [...ARMS, 'spear', 'glaive', 'sword', 'bow']) { const m = J.arms[a]; assert.ok(m && ['pole', 'sword', 'bow'].includes(m.kind), a); assert.ok(fs.existsSync(`${DIR}gear/${a}.webp`), a); if (m.kind === 'bow') assert.ok(J.arms[a + '-draw'], a); } for (const h of [...HORSES, 'plain']) assert.ok(HORSE[h]?.coat.length === 9 && HORSE[h].mane.length === 9, h);
  });
  test('47판의 아홉 칸 모두에 긴 무기, 칼, 활을 쥘 자리가 있고, 칸을 벗어나지 않는다', () => {
    for (const n of RIDERS) { const s = J.sheets[n]; assert.ok(s, n); assert.equal(s.cells.length, 9); s.cells.forEach((c, k) => { for (const f of ['p', 's', 'w']) { const v = c[f]; assert.ok(v && v.every(Number.isFinite), `${n} ${k} ${f}`); assert.ok(v[0] > 60 && v[0] < 470 && v[1] > 20 && v[1] < 334, `${n} ${k} ${f} ${v}`); } assert.ok(c.p[3] > 0 && c.p[4] > 60 && c.p[3] + c.p[4] < 420, `${n} ${k} 자루 ${c.p}`); if (k !== 7) assert.ok(c.t, `${n} ${k} 둘째 칼`); }); }
  });
  test('내지르는 칸에서는 무기가 앞을 보고, 환호하는 칸에서는 위를 본다', () => {
    for (const n of RIDERS) { const { cells: c } = J.sheets[n]; for (const f of ['p', 's']) { assert.ok(Math.abs(c[4][f][2]) < 48, `${n} 내지르기 ${f} ${c[4][f]}`); assert.ok(c[8][f][2] < -15 && c[8][f][2] > -165, `${n} 환호 ${f} ${c[8][f]}`); } assert.ok(Math.abs(c[4].w[2]) < 20, `${n} 쏘기 ${c[4].w}`); }
  });
  test('벼르는 칸에서 긴 무기가 얼굴을 가로지르지 않는다: 부채 든 사람은 머리 위로 치켜든다', () => {
    const fans = RIDERS.filter(n => J.sheets[n].kind === 'fan'); assert.ok(fans.length >= 6); for (const n of fans) assert.ok(J.sheets[n].cells[3].p[2] <= -40, `${n} ${J.sheets[n].cells[3].p[2]}`);
  });
  test('말의 빛깔은 세력의 색으로 물들지 않는다', () => {
    for (const [h, R] of Object.entries(HORSE)) for (const q of ['coat', 'mane']) for (let t = 0; t <= 8; t += .25) { const i = Math.min(7, t | 0), f = t - i, c = [0, 1, 2].map(n => R[q][i][n] + (R[q][i + 1][n] - R[q][i][n]) * f); assert.ok(cloth(...c.map(lin)) < .02, `${h} ${q} ${t}`); }
    assert.ok(cloth(lin(208), lin(24), lin(24)) > .95, '붉은 천은 물든다');
  });
});

// 작은 그림판으로 겹치는 규칙을 하나씩 본다. 칸은 512x340, 몸은 네모 하나, 말은 그 아래 네모, 주먹은 몸 앞의 작은 네모
const CW = 512, CH = 340, W = CW * 3, H = CH * 3, row = { kind: 'horse', cols: 3, rows: 3, cw: CW, ch: CH, ax: 256, ay: 334, body: 250, hand: [380, 150], red: .3 }, cellAt = (k, x, y) => ((k / 3 | 0) * CH + y) * W + k % 3 * CW + x;
const blank = () => new Uint8ClampedArray(W * H * 4), rect = (d, k, x0, y0, x1, y1, c) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) d.set(c, cellAt(k, x, y) * 4); };
const [SKIN, COAT, OLD, RED] = [[90, 90, 90, 255], [240, 236, 228, 255], [70, 60, 160, 255], [208, 24, 24, 255]];
function small() {
  const orig = blank(), bare = blank(), horse = blank(); for (let k = 0; k < 9; k++) for (const d of [orig, bare]) { rect(d, k, 220, 100, 280, 220, SKIN); rect(d, k, 220, 100, 280, 120, RED); rect(d, k, 160, 200, 360, 330, COAT); }
  for (let k = 0; k < 9; k++) { rect(orig, k, 300, 240, 340, 250, OLD); rect(horse, k, 160, 200, 360, 330, [128, 0, 0, 255]); rect(horse, k, 300, 240, 340, 250, [128, 0, 88, 255]); rect(horse, k, 256, 150, 268, 162, [255, 0, 0, 150]); }
  const stick = { kind: 'pole', w: 200, h: 24, y: 12, th: 16, cap: 20, head: 160, d: new Uint8ClampedArray(200 * 24 * 4) }; for (let y = 4; y < 20; y++) for (let x = 0; x < 200; x++) stick.d.set([20, 200, 220, 255], (y * 200 + x) * 4);
  const bow = { ...stick, kind: 'bow', x: 100, w: 200 }, cells = Array.from({ length: 9 }, () => ({ p: [262, 156, 0, 60, 120], s: [262, 156, 0], t: [240, 156, 0], w: [262, 156, 0, 0] })); return { orig, bare, horse, row, pose: { kind: 'pole', cells }, arms: { bangcheon: stick, sword: { ...stick, kind: 'sword', grip: 20 }, manseok: bow, 'manseok-draw': bow } };
}
const px = (m, k, x, y) => [...m.d.subarray((((k / 3 | 0) * m.ch + y + PT) * m.w + k % 3 * m.cw + x + PX) * 4).subarray(0, 4)], like = (a, b, e = 14) => a.every((v, i) => Math.abs(v - b[i]) <= e);

describe('겹치기', () => {
  test('말만 바꾸면 말의 빛깔만 바뀌고, 말 앞을 지나는 원래 무기와 옷은 그대로다', () => {
    const m = compose(small(), { weapon: null, horse: 'jeokto' }); for (let k = 0; k < 9; k++) { const c = px(m, k, 200, 300); assert.ok(c[0] > c[2] * 1.8 && c[3] >= 250, `말 ${c}`); assert.ok(like(px(m, k, 320, 245), OLD), `옛 무기 ${px(m, k, 320, 245)}`); assert.ok(like(px(m, k, 250, 180), SKIN)); assert.ok(like(px(m, k, 250, 110), RED), '붉은 천'); }
  });
  test('원본에서 무기가 잘린 칸은 말만 바꾸면 그대로 피해 쓰고, 무기를 바꾸면 새 무기로 온전히 쓴다', () => {
    const s = small(); s.row = { ...s.row, cut: [8] }; assert.deepEqual(compose(s, { weapon: null, horse: 'jeokto' }).cut, [8]); assert.equal(compose(s, { weapon: 'bangcheon', horse: 'jeokto' }).cut, undefined); assert.ok(Object.values(T).some(r => r.cut?.length), '잘린 칸이 적힌 그림판');
  });
  test('무기를 바꾸면 옛 무기는 없고 새 무기가 있으며, 주먹이 자루를 덮는다', () => {
    const m = compose(small(), { weapon: 'bangcheon', horse: null }); for (let k = 0; k < 9; k++) { assert.ok(like(px(m, k, 320, 245), COAT), '옛 무기 자리'); assert.ok(like(px(m, k, 340, 156), [20, 200, 220, 255], 30), `새 무기 ${px(m, k, 340, 156)}`); assert.ok(like(px(m, k, 262, 156), SKIN), '주먹'); }
    const both = compose(small(), { weapon: 'bangcheon', horse: 'jeolyeong' }); assert.ok(px(both, 0, 320, 245)[0] < 120, '말도 함께 바뀐다'); assert.ok(like(px(both, 0, 340, 156), [20, 200, 220, 255], 30));
  });
  test('활 든 장수에게 긴 무기를 주어도 쏘는 두 칸은 활 그대로이고, 나머지 칸은 받은 무기다', () => {
    const s = small(); s.pose.kind = 'bow'; const m = compose(s, { weapon: 'bangcheon', horse: 'jeokto' }); for (let k = 0; k < 9; k++) { const kept = k === 3 || k === 4; assert.equal(like(px(m, k, 320, 245), OLD), kept, `${k}번 칸의 활`); assert.equal(like(px(m, k, 340, 156), [20, 200, 220, 255], 30), !kept, `${k}번 칸의 새 무기`); assert.ok(px(m, k, 200, 300)[0] > px(m, k, 200, 300)[2] * 1.8, `${k}번 칸의 말`); }
  });
  test('몇 칸만 겹쳐도 모두 겹칠 때와 같고, 그림판의 자리 이름이 그대로 나온다', () => {
    const all = compose(small(), { weapon: 'bangcheon', horse: 'jeokro' }), one = compose(small(), { weapon: 'bangcheon', horse: 'jeokro' }, { cells: [5] }); for (const [x, y] of [[200, 300], [340, 156], [262, 156], [250, 110]]) assert.deepEqual(px(one, 0, x, y), px(all, 5, x, y));
    assert.equal(all.cw, CW + PX * 2); assert.equal(all.ch, CH + PT); assert.equal(all.ax, row.ax + PX); assert.equal(all.ay, row.ay + PT); assert.equal(all.body, row.body); assert.equal(all.box.length, 9); assert.ok(all.hand.every(Number.isFinite)); assert.equal(all.d.length, all.w * all.h * 4);
  });
  test('세력의 색은 붉은 천에만 들고 말과 무기에는 들지 않는다', () => {
    const m = compose(small(), { weapon: 'bangcheon', horse: 'jeokto' }), was = [px(m, 0, 200, 300), px(m, 0, 340, 156), px(m, 0, 250, 180)]; dye(m.d, [.02, .3, .08], row.red); const c = px(m, 0, 250, 110); assert.ok(c[1] > c[0], `천 ${c}`); assert.deepEqual([px(m, 0, 200, 300), px(m, 0, 340, 156), px(m, 0, 250, 180)], was);
  });
});

describe('천하에서 전투까지', () => {
  const world = () => World.create({ lord: 'liu', difficulty: 1, seats: [{ name: '나' }], seed: 7 });
  test('만석궁을 지닌 장수는 활을 쏘고, 거두면 다시 쏘지 않는다', () => {
    const w = world(), s = w.s; assert.equal(makeOff(s, 'guanyu').weapon, undefined); s.store.push('manseok'); for (const o of Object.values(s.officers)) o.items = o.items.filter(i => i !== 'manseok'); assert.ok(w.gift('manseok', 'guanyu').ok); const o = makeOff(s, 'guanyu'); assert.equal(o.weapon, 'bow'); assert.ok(shoots(o.items)); assert.equal(wear('guanyu', o.items).weapon, 'manseok');
    assert.ok(w.takeBack('manseok', 'guanyu').ok); assert.equal(makeOff(s, 'guanyu').weapon, undefined);
  });
  test('천하에서 준 보물이 전투의 장수에게 넘어가고, 전투를 저장했다가 이어 해도 같은 모습이다', () => {
    const w = world(), s = w.s; for (const o of Object.values(s.officers)) o.items = o.items.filter(i => i !== 'bangcheon' && i !== 'jeokto'); s.store.push('bangcheon', 'jeokto'); assert.ok(w.gift('bangcheon', 'zhaoyun').ok); assert.ok(w.gift('jeokto', 'zhaoyun').ok); const o = makeOff(s, 'zhaoyun'); assert.deepEqual(wear('zhaoyun', o.items), { weapon: 'bangcheon', horse: 'jeokto' });
    const setup = practiceSetup({ mine: ['zhaoyun'], foe: ['caocao'], terrain: 'plain', per: 1, items: { zhaoyun: ['bangcheon', 'jeokto'] } }, { seed: 3, difficulty: 1 }), b = new Battle(setup), looks = x => x.sides.map(q => q.officers.map(f => lookKey(wear(f.id, f.items)))); assert.deepEqual(looks(b), [['+bangcheon+jeokto'], ['']]); assert.deepEqual(looks(Battle.load(JSON.parse(JSON.stringify(b.save())))), looks(b));
  });
  test('장수마다 쓸 그림판이 gear.json에 있다', () => { for (const { id } of OFFICERS) { const w = who(id, n => !!T[n]); assert.ok(J.sheets[w.sheet], `${OFFICER[id].name} ${w.sheet}`); } });
});
