// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 장수를 모는 손(src/game/control.js), 키와 옛 설정 옮기기(src/game/store.js), 우리 커서(src/ui/cursor.*)의 시험. 진짜 마우스 대신 가짜 io로 돌린다.
// 실행: node --test game/test/controls.test.mjs   (1초)
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Control, panOf, rimOf, exitOf } from '../src/game/control.js';
import { KEYS, KEY_NAME, KEY_GROUPS, SLOW_KEYS, FIXED, CURSORS, defaults, modern, loadSettings } from '../src/game/store.js';
import { collect, line } from '../src/ui/cursor.js';
import { Round } from '../src/battle/round.js';

// 가짜 전장: 화면 10px이 1m. (800, 400) 둘레는 적장 0, (600, 200) 둘레는 적 부대 12. 장수는 판이 시작될 때부터 붙들려 서 있고, self가 참이면 알아서 싸운다
function field(over = {}) {
  const f = { mode: 'fight', clock: 1000, tick: 0, cmds: [], casts: [], marks: [], events: [], denied: [], sounds: [], slots: [0, 1, 2, 3].map(() => ({ ready: true, lack: null, left: 0 })), dashQ: { ready: true, left: 0 }, self: false, o: over.self ? { driven: false, cmd: null } : { driven: true, cmd: { t: 'stop' } }, ...over };
  f.io = {
    state: () => f.mode, me: () => f.o, now: () => f.clock, sec: () => f.tick / 30, ground: (x, y) => ({ x: x / 10, z: y / 10 }),
    pick: (x, y) => ({ x: x / 10, z: y / 10, o: Math.hypot(x - 800, y - 400) < 40 ? 0 : null, s: Math.hypot(x - 600, y - 200) < 60 ? 12 : null }),
    command: c => { if (f.refuse || f.noFoe && c?.t === 'attack') return false; if (c?.t === 'dash' && !f.dashQ.ready) return false; f.cmds.push(c); f.o.driven = true; f.o.cmd = c; return true; }, cast: (i, x, z) => { if (!f.slots[i].ready) return false; f.casts.push([i, x, z]); return true; },
    auto: () => f.self, self: on => { f.self = on; if (on) { f.o.driven = false; f.o.cmd = null; } else if (!f.o.driven) { f.o.driven = true; f.o.cmd = { t: 'stop' }; } },
    slot: i => f.slots[i], dash: () => f.dashQ, mark: (kind, hit, soft) => f.marks.push([kind, hit.x, hit.z, soft]), sound: n => f.sounds.push(n), deny: (i, q) => f.denied.push([i, q?.lack]), event: e => f.events.push(e.t),
  };
  f.c = new Control(f.io); f.run = ms => { for (let t = 0; t < ms; t += 16) { f.clock += 16; f.tick += .48; f.c.tick(.016); } }; return f;
}
const last = L => L[L.length - 1];

describe('오른쪽 단추', () => {
  test('땅을 누른 바로 그 순간에 명령이 나가고, 떼는 것을 기다리지 않는다', () => {
    const f = field(); f.c.right(300, 100); assert.deepEqual(f.cmds, [{ t: 'move', x: 30, z: 10 }]); assert.deepEqual(f.marks, [['go', 30, 10, false]]); f.c.rightUp(); f.run(300); assert.equal(f.cmds.length, 1);
  });
  test('적장과 적 부대를 찍으면 그 적을 친다', () => { const f = field(); f.c.right(805, 398); assert.deepEqual(last(f.cmds), { t: 'attack', o: 0 }); assert.equal(last(f.marks)[0], 'officer'); f.c.right(600, 200); assert.deepEqual(last(f.cmds), { t: 'attack', s: 12 }); assert.equal(last(f.marks)[0], 'squad'); });
  test('칠 수 없는 적(막 다 쓰러진 부대, 내가 달아나는 중)을 찍으면 그 자리로 간다', () => { const f = field({ noFoe: true }); f.c.right(600, 200); assert.deepEqual(f.cmds, [{ t: 'move', x: 60, z: 20 }]); assert.equal(last(f.marks)[0], 'go'); f.c.act('attack', true); f.c.left(800, 400); assert.deepEqual(last(f.cmds), { t: 'amove', x: 80, z: 40 }); assert.equal(last(f.marks)[0], 'sweep'); });
  test('누른 채 끌면 커서를 따라 새 자리로 가고, 떼면 그친다', () => {
    const f = field(); f.c.right(300, 100); for (let x = 300; x <= 500; x += 10) { f.c.move(x, 100); f.run(30); } const n = f.cmds.length; assert.ok(n > 6, `따라간 명령 ${n}번`); assert.ok(f.cmds.every(c => c.t === 'move')); assert.ok(last(f.cmds).x > 48); assert.ok(f.marks.filter(m => m[3]).length < n, '끄는 동안의 표시는 드물게');
    f.c.rightUp(); f.c.move(100, 100); f.run(300); assert.equal(f.cmds.length, n);
  });
  test('손이 조금 떨린 것은 끌기가 아니다', () => { const f = field(); f.c.right(300, 100); f.c.move(304, 102); f.run(90); f.c.rightUp(); assert.equal(f.cmds.length, 1); });
  test('적을 찍은 손이 조금 미끄러져도 쫓기를 그만두지 않는다. 멀리 끌면 그쪽으로 간다', () => { const f = field(); f.c.right(800, 400); f.c.move(830, 410); f.run(400); assert.equal(f.cmds.length, 1); f.c.move(980, 520); f.run(200); assert.equal(last(f.cmds).t, 'move'); });
});

describe('A와 S와 F', () => {
  test('A를 눌렀다 떼도 이어지고, 왼쪽 클릭으로 자리를 정한다', () => { const f = field(); f.c.act('attack', true); f.c.act('attack', false); f.run(1000); assert.equal(f.c.aiming, 'attack'); assert.equal(f.cmds.length, 0); f.c.left(300, 150); assert.deepEqual(f.cmds, [{ t: 'amove', x: 30, z: 15 }]); assert.equal(last(f.marks)[0], 'sweep'); assert.equal(f.c.aiming, null); });
  test('오른쪽 단추를 누른 채 A와 왼쪽 클릭을 하면 끌기가 그 명령을 덮지 않는다', () => { const f = field(); f.c.right(300, 100); f.c.move(420, 100); f.run(200); f.c.act('attack', true); f.c.left(420, 160); f.c.move(500, 160); f.run(300); assert.equal(last(f.cmds).t, 'amove'); });
  test('A를 누르고 적을 왼쪽 클릭하면 그 적을 친다', () => { const f = field(); f.c.act('attack', true); f.c.left(800, 400); assert.deepEqual(f.cmds, [{ t: 'attack', o: 0 }]); });
  test('Esc로 그만두고, 오른쪽 클릭하면 그만두면서 롤처럼 그 자리로 간다', () => {
    const f = field(); f.c.act('attack', true); assert.equal(f.c.cancel(), true); assert.equal(f.c.cancel(), false); assert.equal(f.cmds.length, 0); f.c.act('attack', true); f.c.right(300, 150); assert.equal(f.c.aiming, null); assert.deepEqual(last(f.cmds), { t: 'move', x: 30, z: 15 }); f.c.act('attack', true); f.c.right(400, 150); assert.equal(f.c.aiming, null); assert.deepEqual(last(f.cmds), { t: 'move', x: 40, z: 15 });
  });
  test('아무것도 겨누지 않은 왼쪽 클릭은 아무 일도 하지 않는다', () => { const f = field(); assert.equal(f.c.left(300, 150), false); assert.equal(f.cmds.length, 0); });
  test('S는 멈추고, F는 알아서 싸우기를 켜고 끈다. 끄면 그 자리에 선다', () => { const f = field(); f.c.act('stop', true); assert.deepEqual(f.cmds, [{ t: 'stop' }]); assert.equal(f.c.auto, false); f.c.act('auto', true); assert.equal(f.c.auto, true); assert.equal(f.o.driven, false); f.c.act('auto', true); assert.equal(f.c.auto, false); assert.deepEqual(f.o.cmd, { t: 'stop' }); assert.deepEqual(f.events, ['auto', 'auto']); });
  test('알아서 싸우던 장수에게 이동, 공격, 멈춤을 시키면 꺼지고, 그때 한 번만 알린다', () => {
    for (const go of [f => f.c.right(300, 100), f => f.c.right(800, 400), f => { f.c.act('attack', true); f.c.left(300, 100); }, f => f.c.act('stop', true)]) { const f = field({ self: true }); go(f); assert.equal(f.self, false); f.c.right(310, 100); assert.deepEqual(f.events, ['take']); assert.equal(f.o.driven, true); } const g = field(); g.c.right(300, 100); assert.deepEqual(g.events, []);
  });
  test('무장기와 돌진을 손으로 눌러도 알아서 싸우기는 이어진다', () => { const f = field({ self: true }); f.c.move(400, 200); f.c.act('skill1', true); f.c.act('skill1', false); f.c.act('dash', true); assert.equal(f.casts.length, 1); assert.deepEqual(f.cmds, [{ t: 'dash', x: 40, z: 20 }]); assert.equal(f.self, true); assert.deepEqual(f.events, []); });
});

describe('무장기', () => {
  test('누르면 범위가 보이고, 떼면 커서 쪽으로 나간다', () => { const f = field(); f.c.act('skill2', true); assert.equal(f.c.armed, 1); assert.equal(f.casts.length, 0); f.c.move(500, 300); f.c.act('skill2', false); assert.deepEqual(f.casts, [[1, 50, 30]]); assert.equal(f.c.armed, null); });
  test('누른 채 오른쪽 클릭이나 Esc를 누르면 떼도 나가지 않는다. 오른쪽 클릭이면 그 자리로 가고, 알아서 싸우는 중이었으면 그만두기만 한다', () => {
    const f = field({ self: true }); f.c.act('skill1', true); f.c.right(300, 100); f.c.act('skill1', false); assert.equal(f.casts.length, 0); assert.equal(f.cmds.length, 0); assert.equal(f.c.auto, true); f.c.act('skill1', true); f.c.cancel(); f.c.act('skill1', false); assert.equal(f.casts.length, 0);
    const g = field(); g.c.act('skill1', true); g.c.right(300, 100); g.c.act('skill1', false); assert.equal(g.casts.length, 0); assert.deepEqual(g.cmds, [{ t: 'move', x: 30, z: 10 }]);
  });
  test('다른 무장기 키를 누르면 그쪽으로 바뀌고, 먼저 누른 키를 떼도 나가지 않는다', () => { const f = field(); f.c.act('skill1', true); f.c.act('skill3', true); f.c.act('skill1', false); assert.equal(f.casts.length, 0); assert.equal(f.c.armed, 2); f.c.act('skill3', false); assert.equal(f.casts[0][0], 2); });
  test('차지 않았으면 까닭을 알리고, 0.4초 안에 차면 차자마자 저절로 나간다', () => {
    const f = field(); f.slots[0] = { ready: false, lack: 'cool', left: 3 }; f.c.act('skill1', true); assert.equal(f.c.armed, null); assert.deepEqual(f.denied, [[0, 'cool']]); f.c.act('skill1', false);
    f.slots[0] = { ready: false, lack: 'cool', left: .3 }; f.c.act('skill1', true); assert.equal(f.c.armed, 0); f.c.act('skill1', false); assert.equal(f.casts.length, 0); f.run(200); f.slots[0] = { ready: true, lack: null, left: 0 }; f.run(40); assert.equal(f.casts.length, 1); f.run(400); assert.equal(f.casts.length, 1, '한 번만');
  });
  test('적장의 몸을 겨누면 커서 아래의 땅이 아니라 그 발밑으로 나간다', () => { const f = field(); const asked = []; f.io.aim = (x, y, i) => { asked.push(i); return { x: 77, z: -3, o: 0 }; }; f.c.move(800, 380); f.c.act('skill2', true); f.c.act('skill2', false); assert.deepEqual(f.casts, [[1, 77, -3]]); f.c.act('dash', true); assert.deepEqual(last(f.cmds), { t: 'dash', x: 77, z: -3 }); assert.deepEqual(asked, [1, undefined], '무장기는 자리 번호를 함께 묻는다'); });
  test('노린 적장이 멀어서 달려가면 그 적장에게 표시가 뜨고, 끌던 오른쪽 단추는 끝난다', () => { const f = field(); f.c.right(300, 100); const cast = f.io.cast; f.io.cast = (...a) => { f.o.cmd = { t: 'skill', slot: 0, o: 1 }; return cast(...a); }; f.c.act('skill1', true); f.c.move(500, 300); f.c.act('skill1', false); assert.equal(f.casts.length, 1); assert.equal(last(f.marks)[0], 'officer'); const n = f.cmds.length; f.c.move(900, 600); f.run(400); assert.equal(f.cmds.length, n, '달려가는 것을 덮지 않는다'); });
  test('기력이 모자라면 붙들어 두지 않는다', () => { const f = field(); f.slots[0] = { ready: false, lack: 'mp', left: 0 }; f.c.act('skill1', true); assert.deepEqual(f.denied, [[0, 'mp']]); f.slots[0].ready = true; f.run(200); assert.equal(f.casts.length, 0); });
  test('카드를 누르면 들고 있다가 왼쪽 클릭으로 쓴다. 같은 카드를 다시 누르면 내려놓는다', () => { const f = field(); f.c.press('skill1'); assert.equal(f.c.armed, 0); f.c.press('skill1'); assert.equal(f.c.armed, null); f.c.press('skill1'); f.c.act('skill1', false); assert.equal(f.c.armed, 0); f.c.left(500, 300); assert.deepEqual(f.casts, [[0, 50, 30]]); });
});

describe('돌진', () => {
  test('D를 누르면 커서 쪽으로 곧바로 달려든다', () => { const f = field(); f.c.move(400, 200); f.c.act('dash', true); assert.deepEqual(f.cmds, [{ t: 'dash', x: 40, z: 20 }]); });
  test('아직 쉬는 중이면 남은 때를 알리고, 거의 다 됐으면 되자마자 나간다', () => { const f = field(); f.dashQ = { ready: false, left: 3 }; f.c.act('dash', true); assert.equal(f.denied[0][0], 'dash'); f.dashQ = { ready: false, left: .3 }; f.c.move(400, 200); f.c.act('dash', true); assert.equal(f.cmds.length, 0); f.dashQ = { ready: true, left: 0 }; f.run(30); assert.deepEqual(f.cmds, [{ t: 'dash', x: 40, z: 20 }]); });
  test('길게 이어지는 무장기를 쓰는 중에 누른 것은 끝날 때까지 기다렸다가, 지금 커서가 있는 쪽으로 나간다', () => {
    const f = field(); f.slots[1] = { ready: false, lack: 'busy', left: 0 }; f.c.move(300, 100); f.c.act('skill2', true); f.c.act('skill2', false); f.run(1000); f.slots[1] = { ready: true, lack: null, left: 0 }; f.run(30); assert.deepEqual(f.casts, [[1, 30, 10]], '금방 풀리면 누른 자리로');
    f.casts.length = 0; f.slots[1] = { ready: false, lack: 'busy', left: 0 }; f.c.act('skill2', true); f.c.act('skill2', false); f.c.move(500, 0); f.run(2600); assert.equal(f.denied.length, 0); f.slots[1] = { ready: true, lack: null, left: 0 }; f.run(30); assert.deepEqual(f.casts, [[1, 50, 0]], '오래 기다렸으면 지금 커서 쪽으로');
    f.casts.length = 0; f.slots[1] = { ready: false, lack: 'busy', left: 0 }; f.c.act('skill2', true); f.c.act('skill2', false); f.run(4200); assert.deepEqual(f.denied, [[1, 'busy']]); f.slots[1] = { ready: true, lack: null, left: 0 }; f.run(300); assert.equal(f.casts.length, 0, '너무 오래되면 버린다');
    f.dashQ = { ready: false, left: 0, busy: true }; f.c.move(400, 200); f.c.act('dash', true); f.c.move(100, 50); f.run(2000); f.dashQ = { ready: true, left: 0, busy: false }; f.run(30); assert.deepEqual(f.cmds, [{ t: 'dash', x: 10, z: 5 }]);
    f.cmds.length = 0; f.slots[1] = { ready: false, lack: 'busy', left: 0 }; f.c.act('skill2', true); f.c.act('skill2', false); f.c.act('stop', true); f.slots[1] = { ready: true, lack: null, left: 0 }; f.run(300); assert.equal(f.casts.length, 0, 'S는 기다리던 것도 그만둔다');
    f.slots[1] = { ready: false, lack: 'busy', left: 0 }; f.c.act('skill2', true); f.c.act('skill2', false); assert.equal(f.c.auto, false); f.c.act('auto', true); f.slots[1] = { ready: true, lack: null, left: 0 }; f.run(300); assert.equal(f.casts.length, 0, '알아서 싸우기를 켜도 그만둔다');
  });
  test('화면의 돌진 자리를 누르면 다음 왼쪽 클릭한 쪽으로 간다', () => { const f = field(); f.c.press('dash'); assert.equal(f.c.aiming, 'dash'); f.c.left(200, 100); assert.deepEqual(f.cmds, [{ t: 'dash', x: 20, z: 10 }]); });
});

describe('새지 않아야 하는 것', () => {
  test('멈춤 창이 열려 있으면 아무 명령도 나가지 않는다', () => { const f = field({ mode: null }); f.c.right(300, 100); f.c.act('attack', true); f.c.act('dash', true); f.c.act('stop', true); f.c.act('skill1', true); f.c.act('skill1', false); f.c.left(300, 100); f.run(200); assert.equal(f.cmds.length + f.casts.length + f.marks.length, 0); });
  test('끌던 중에 멈추면 끌기도 끝난다', () => { const f = field(); f.c.right(300, 100); f.mode = null; f.run(50); f.mode = 'fight'; f.c.move(700, 500); f.run(300); assert.equal(f.cmds.length, 1); });
  test('달려 나오는 동안 찍은 것은 곧바로 전해져서 판이 시작되면 따른다. 무장기와 돌진은 아직 받지 않는다', () => { const f = field({ mode: 'enter' }); f.c.right(300, 100); f.c.rightUp(); f.c.right(400, 100); f.c.rightUp(); assert.deepEqual(f.cmds, [{ t: 'move', x: 30, z: 10 }, { t: 'move', x: 40, z: 10 }]); assert.equal(f.marks.length, 2); f.c.act('skill1', true); f.c.act('skill1', false); f.c.act('dash', true); f.run(50); assert.equal(f.casts.length, 0); assert.equal(f.cmds.length, 2); });
  test('창을 벗어나면 누르고 있던 무장기는 나가지 않는다', () => { const f = field(); f.c.act('skill1', true); f.c.drop(); f.c.act('skill1', false); assert.equal(f.casts.length, 0); });
  test('엔진이 받아들이지 않은 명령에는 표시도 소리도 없다', () => { const f = field({ refuse: true }); f.c.right(300, 100); assert.equal(f.marks.length + f.events.length, 0); });
  test('맡아 놓고 6초 넘게 서 있으면 한 번만 알려 준다', () => { const f = field(); f.c.act('stop', true); f.run(5500); assert.ok(!f.events.includes('idle')); f.run(1000); f.run(9000); assert.equal(f.events.filter(e => e === 'idle').length, 1); });
  test('기력은 다시 차지 않으니, 조금이든 많이든 모자라면 기다리지 않고 바로 까닭을 알린다', () => {
    const f = field(); f.c.move(400, 300); f.slots[0] = { ready: false, lack: 'mp', left: 0, short: .3 }; f.c.act('skill1', true); f.c.act('skill1', false); f.run(150); assert.deepEqual(f.denied, [[0, 'mp']], '조금만 모자라도'); f.slots[0] = { ready: true, lack: null, left: 0, short: 0 }; f.run(40); assert.equal(f.casts.length, 0);
    const g = field(); g.slots[0] = { ready: false, lack: 'mp', left: 0, short: 6 }; g.c.act('skill1', true); g.c.act('skill1', false); g.run(600); assert.deepEqual(g.denied, [[0, 'mp']]); assert.equal(g.casts.length, 0);
  });
  test('싸우는 중이거나 겨누는 중이면 서 있는 것으로 치지 않는다', () => { const f = field(); f.c.act('stop', true); f.o.aimAt = { id: 'x' }; f.run(9000); assert.ok(!f.events.includes('idle')); });
});

// 진짜 판(Round)에 이어서: 화면 10px이 1m, 화면 가운데(1000, 500)가 전장 가운데
describe('둘러보는 카메라', () => {
  // 1600x900 창, 가장자리는 5px
  const none = { left: 0, right: 0, up: 0, down: 0 }, at = (x, y) => ({ x, y }), W = { W: 1600, H: 900 }, rim = m => rimOf(m, { ...W, rim: 5 }), look = (pan, m) => panOf({ ...none, ...pan }, m && rim(m)), ends = [at(0, 450), at(1599, 450), at(800, 0), at(800, 899), at(0, 0), at(1599, 899)];
  test('커서를 댄 창 끝 쪽으로 움직이고, 창 안쪽에서는 가만히 있다', () => { assert.deepEqual(ends.map(m => look({}, m)), [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1]]); assert.deepEqual(look({}, at(5, 5)), [0, 0]); assert.deepEqual(look({}, at(1594, 894)), [0, 0]); assert.deepEqual(look({}, null), [0, 0]); });
  test('화살표와 창 끝이 겹쳐도 두 배로 빨라지지 않고, 서로 반대면 그친다', () => { assert.deepEqual(look({ right: 1 }, null), [1, 0]); assert.deepEqual(look({ right: 1, up: 1 }, at(0, 450)), [0, -1]); assert.deepEqual(look({ right: 1 }, at(1599, 450)), [1, 0]); assert.deepEqual(look({ left: 1, right: 1 }, null), [0, 0]); });
  test('창 밖으로 넘어간 커서는 넘어간 끝으로 친다. 브라우저가 아직 창 안의 자리를 알려 주면 움직이던 쪽으로 이어 본다', () => {
    const out = (was, now) => { const q = exitOf(was, now, W); return [q.x, q.y]; };
    assert.deepEqual(out(at(20, 450), at(-3, 450)), [-1, 0]); assert.deepEqual(out(at(1590, 450), at(1600, 451)), [1, 0]); assert.deepEqual(out(at(800, 12), at(803, -8)), [0, -1]); assert.deepEqual(out(at(800, 890), at(800, 900)), [0, 1]); assert.deepEqual(out(at(1590, 890), at(1604, 903)), [1, 1]);
    assert.deepEqual(out(at(1100, 400), at(1480, 410)), [1, 0], '오른쪽으로 빠르게'); assert.deepEqual(out(at(700, 300), at(690, 90)), [0, -1], '위로 빠르게'); assert.deepEqual(out(at(30, 450), at(30, 450)), [-1, 0], '움직임을 모르면 가까운 끝');
  });
});

describe('진짜 판에 이어서', () => {
  const off = o => ({ id: 'x', name: '장수', str: 85, lead: 80, int: 60, troop: 'sword', habit: null, lv: 10, skills: ['banwol'], hp: 200, hpMax: 200, mp: 100, items: [], target: null, ...o }), side = o => ({ officers: [off(o)], troops: [200], plan: { style: 'base' }, tactic: null, ai: null, spirit: 0, edge: 0 });
  const bout = (a = {}, b = {}) => {
    const r = new Round({ seed: 7, zone: { terrain: 'plain' }, sides: [side(a), side(b)] }), o = r.off[0][0], foe = r.off[1][0], ev = [], mind = { self: false }; let hit = {}; r.command(0, { t: 'stop' }, 0);
    const c = new Control({ state: () => (r.over ? null : 'fight'), me: () => o, now: () => r.tick * 1000 / 30, sec: () => r.tick / 30, ground: (x, y) => ({ x: (x - 1000) / 10, z: (y - 500) / 10 }), pick: (x, y) => ({ x: (x - 1000) / 10, z: (y - 500) / 10, o: null, s: null, ...hit }), command: q => r.command(0, q, 0, q.t === 'dash' && mind.self), cast: (i, x, z) => r.cast(0, i, x, z, 0), slot: i => o.slot(i), dash: () => ({ ready: r.tick >= o.dashCd, left: Math.max(0, o.dashCd - r.tick) / 30 }), mark() {}, sound() {}, deny: (i, q) => ev.push(['deny', i, q.lack]), event: e => ev.push(e.t), auto: () => mind.self, self: on => { mind.self = on; r.command(0, on ? null : { t: 'stop' }, 0); } });
    const go = sec => { for (let i = 0; i < sec * 30; i++) { c.tick(1 / 30); r.step(); r.ev.length = 0; } }, px = (x, z) => [1000 + x * 10, 500 + z * 10]; go(.3); return { r, o, foe, c, go, px, ev, on: h => { hit = h; } };
  };
  test('땅을 찍으면 다음 tick에 그쪽으로 움직이고, 찍은 자리에 가서 선다', () => {
    const { o, c, go, px } = bout(), x = o.x + 14, z = o.z + 9; c.right(...px(x, z)); c.rightUp(); go(1 / 30); assert.ok(o.vx > 0 && o.vz > 0, '첫 tick의 빠르기 ' + [o.vx, o.vz]); go(5); assert.ok(Math.hypot(o.x - x, o.z - z) < 1, '어긋난 거리 ' + Math.hypot(o.x - x, o.z - z)); assert.equal(o.cmd.t, 'idle'); assert.equal(c.auto, false);
  });
  test('S를 누르면 0.4초 안에 선다', () => { const { o, c, go, px } = bout(); c.right(...px(o.x + 40, o.z)); go(1); assert.ok(Math.hypot(o.vx, o.vz) > 5); c.act('stop', true); go(.4); assert.ok(Math.hypot(o.vx, o.vz) < .5, '남은 빠르기 ' + Math.hypot(o.vx, o.vz)); });
  test('적장을 찍으면 쫓아가 치고, 적 부대를 찍으면 그 부대의 병사를 친다', () => {
    const a = bout(); a.on({ o: 0 }); a.c.right(0, 0); a.c.rightUp(); let near = 1e9; for (let i = 0; i < 80 && !a.r.over; i++) { a.go(.25); if (a.o.aimAt?.o === 0) near = Math.min(near, Math.hypot(a.o.x - a.foe.x, a.o.z - a.foe.z)); } assert.ok(near < 5, '적장까지 ' + near);
    const b = bout(), S = b.r.squads[1][2]; b.on({ s: S.id }); b.c.right(0, 0); b.c.rightUp(); let who = -1; for (let i = 0; i < 60 && who < 0; i++) { b.go(.2); if (b.o.aimAt?.i !== undefined) who = b.r.sqs[b.r.sq[b.o.aimAt.i]].id; } assert.equal(who, S.id);
  });
  test('돌진하면 커서 쪽으로 성큼 나가고, 하던 명령은 이어진다', () => { const { o, c, go, px } = bout(); c.right(...px(o.x + 45, o.z)); c.rightUp(); go(.4); const x = o.x; c.move(...px(o.x + 30, o.z)); c.act('dash', true); go(.5); assert.ok(o.x - x > 10, '0.5초 동안 ' + (o.x - x)); assert.equal(o.cmd.t, 'move'); });
  test('무장기는 자리마다 따로 차고, 아직 배우지 않은 자리는 까닭이 none이다', () => { const { o, c, px, ev, r } = bout(); c.act('skill4', true); assert.deepEqual(ev.at(-1), ['deny', 3, 'none']); o.gauge = 100; c.move(...px(o.x + 8, o.z)); c.act('skill1', true); assert.equal(c.armed, 0); c.act('skill1', false); assert.ok(o.castT >= 0 || r.tick === 9, '무장기가 나가야 해요'); });
  test('3초 넘게 도는 무장기를 쓰는 중에 누른 다음 무장기도 잃지 않는다', () => {
    const { o, foe, c, go, px, ev } = bout({ skills: ['maenghahu', 'banwol'], hp: 4000, hpMax: 4000 }, { hp: 4000, hpMax: 4000 }); o.x = -3; foe.x = 3; o.z = foe.z = 0; o.gauge = 100; c.move(...px(3, 0)); c.act('skill1', true); c.act('skill1', false); go(.5); assert.equal(o.casts, 1); assert.equal(o.slot(1).lack, 'cool'); o.fill.fill(1); assert.equal(o.slot(1).lack, 'busy');
    c.act('skill2', true); c.act('skill2', false); assert.equal(o.casts, 1); for (let i = 0; i < 18 && o.casts < 2; i++) { o.mp = 100; c.move(...px(foe.x, foe.z)); go(.2); } assert.equal(o.casts, 2, '이어서 나가야 해요 ' + JSON.stringify(ev)); assert.ok(!ev.some(e => e[0] === 'deny'));
  });
  test('적장 한 명을 노리는 무장기는 멀면 달려가서 쓰고, 다른 명령을 내리면 그만둔다', () => {
    const a = bout({ skills: ['yeonhwancham'] }); a.o.x = a.foe.x - 60; const far = Math.hypot(a.o.x - a.foe.x, a.o.z - a.foe.z); assert.ok(far > 26, '처음 거리 ' + far); a.o.gauge = 100; a.c.move(...a.px(a.foe.x, a.foe.z)); a.c.act('skill1', true); a.c.act('skill1', false); assert.equal(a.o.cmd?.t, 'skill'); assert.equal(a.o.casts, 0); for (let i = 0; i < 40 && !a.o.casts && !a.r.over; i++) { a.o.gauge = 100; a.o.mp = 100; a.go(.2); } assert.equal(a.o.casts, 1, '달려가서 써야 해요');
    const b = bout({ skills: ['yeonhwancham'] }); b.o.gauge = 100; b.c.move(...b.px(b.foe.x, b.foe.z)); b.c.act('skill1', true); b.c.act('skill1', false); b.go(.2); b.c.right(...b.px(b.o.x, b.o.z + 12)); b.c.rightUp(); assert.equal(b.o.cmd.t, 'move'); b.go(1); assert.equal(b.o.casts, 0);
  });
  test('알아서 싸우던 장수가 무장기를 쓰러 달려가다 놓치면 너무 멀다고 한 번 알려 준다', () => {
    const a = bout({ skills: ['yeonhwancham'] }); a.c.act('auto', true); a.o.gauge = 100; a.o.mp = 100; a.c.move(...a.px(a.foe.x, a.foe.z)); a.c.act('skill1', true); a.c.act('skill1', false); assert.equal(a.o.cmd?.t, 'skill'); for (let i = 0; i < 100 && a.o.cmd?.t === 'skill'; i++) { a.foe.x = a.o.x + 60; a.o.mp = 100; a.go(.2); } a.go(.2); assert.equal(a.o.casts, 0); assert.deepEqual(a.ev.filter(e => e[0] === 'deny'), [['deny', 0, 'far']]);
  });
  test('F를 누르면 스스로 싸우고, 한 번 더 누르면 그 자리에 선다', () => { const { o, c, go, px } = bout(); c.right(...px(o.x + 10, o.z)); go(.2); assert.equal(o.driven, true); c.act('auto', true); assert.equal(o.driven, false); assert.equal(o.cmd, null); go(.5); c.act('auto', true); assert.equal(o.driven, true); assert.equal(o.cmd.t, 'stop'); });
  test('알아서 싸우던 장수가 돌진하면 하던 대로 스스로 싸운다', () => { const { o, c, go, px } = bout(); c.act('auto', true); go(.2); const x = o.x; c.move(...px(o.x + 30, o.z)); c.act('dash', true); go(.5); assert.ok(o.x - x > 10, '0.5초 동안 ' + (o.x - x)); assert.equal(o.driven, false); assert.equal(o.cmd, null); assert.equal(c.auto, true); });
});

describe('키와 설정', () => {
  test('처음 키는 겹치지 않고, 모두 우리말 이름과 묶음이 있다', () => { assert.equal(new Set(Object.values(KEYS)).size, Object.keys(KEYS).length); for (const k in KEYS) assert.ok(KEY_NAME[k], k); assert.deepEqual(KEY_GROUPS.flatMap(g => g[1]).sort(), Object.keys(KEYS).sort()); assert.ok(FIXED.length >= 4); for (const a of ['skill1', 'skill2', 'skill3', 'skill4']) assert.equal(KEYS[a], 'Key' + 'QWER'[+a[5] - 1]); assert.deepEqual([KEYS.first, KEYS.second], ['Digit1', 'Digit2']); assert.ok(!Object.values(KEYS).some(k => SLOW_KEYS.includes(k)), '느려진 동안의 명령과 겹치지 않는다'); });
  test('T로 장수를 바꾸던 때의 설정도 탈 없이 읽는다: 없어진 행동은 버리고, 3~7에 놓았던 키는 처음 키로 돌아가고, 바꿔 둔 다른 키는 그대로다', async () => {
    const had = globalThis.fetch, ls = globalThis.localStorage, saved = JSON.stringify({ v: 2, seats: [{ keys: { ...Object.fromEntries(Object.entries(KEYS).filter(([k]) => k !== 'first' && k !== 'second')), who: 'KeyG', lock: 'Digit6', speed: 'Digit7', attack: 'KeyT', stop: 'Digit9' } }], dist: 150 });
    globalThis.fetch = async u => ({ ok: true, json: async () => u.endsWith('/save/') ? ['settings'] : JSON.parse(saved) }); globalThis.localStorage = { getItem: () => null, setItem() {} };
    try { const s = await loadSettings(), K = s.seats[0].keys; assert.ok(!('who' in K)); assert.deepEqual([K.first, K.second, K.lock, K.speed, K.attack, K.stop], ['Digit1', 'Digit2', 'KeyY', 'Tab', 'KeyT', 'Digit9']); assert.equal(new Set(Object.values(K)).size, Object.keys(K).length); assert.equal(s.dist, 150, '휠로 정한 거리'); } finally { globalThis.fetch = had; if (ls === undefined) delete globalThis.localStorage; else globalThis.localStorage = ls; }
  });
  test('옛 설정은 키와 조작 안내만 새것으로 바뀌고 나머지는 그대로다', () => {
    const old = { seat: 0, seats: [{ name: '첫 번째 자리', difficulty: 2, drive: 'keys', keys: { up: 'KeyW', down: 'KeyS', dash: 'KeyG', skill1: 'KeyQ' }, hints: { drive: 9, along: 1 } }, { name: '둘', keys: { up: 'ArrowUp' } }], volume: { master: .3, music: .1, effect: .9 }, quality: 'mid', shake: false, flash: false, practice: { a: 1 }, when: 5 }, s = modern(old);
    assert.equal(s.v, 2); for (const t of s.seats) { assert.deepEqual(t.keys, KEYS); assert.ok(!('drive' in t)); } assert.deepEqual(s.seats[0].hints, { along: 1 }); assert.equal(s.seats[0].difficulty, 2); assert.deepEqual(s.volume, old.volume); assert.equal(s.quality, 'mid'); assert.equal(s.shake, false); assert.equal(s.flash, false); assert.deepEqual(s.practice, { a: 1 }); assert.equal(old.seats[0].keys.up, 'KeyW', '받은 것은 고치지 않는다');
    const mine = { v: 2, seats: [{ keys: { ...KEYS, attack: 'KeyG' } }] }; assert.equal(modern(mine), mine, '새 설정에서 바꾼 키는 건드리지 않는다');
  });
  test('파일에서 읽으면 빠진 키와 이상한 커서 크기를 처음 값으로 채운다', async () => {
    const had = globalThis.fetch, ls = globalThis.localStorage, saved = JSON.stringify({ v: 2, seats: [{ keys: { attack: 'KeyG', 이상한것: 'KeyP' } }], cursor: 'huge' });
    globalThis.fetch = async u => ({ ok: true, json: async () => u.endsWith('/save/') ? ['settings'] : JSON.parse(saved) }); globalThis.localStorage = { getItem: () => null, setItem() {} };
    try { const s = await loadSettings(); assert.equal(s.cursor, 'm'); assert.equal(s.seats[0].keys.attack, 'KeyG'); assert.equal(s.seats[0].keys.skill4, 'KeyR'); assert.ok(!('이상한것' in s.seats[0].keys)); assert.equal(defaults().v, 2); } finally { globalThis.fetch = had; if (ls === undefined) delete globalThis.localStorage; else globalThis.localStorage = ls; }
  });
});

describe('커서', () => {
  const at = p => fileURLToPath(new URL('..' + p, import.meta.url)), css = fs.readFileSync(at('/src/ui/cursor.css'), 'utf8'), NAMES = ['arrow', 'hand', 'attack', 'target', 'aim', 'no', 'grab', 'grabbing', 'text'];
  test('크기 셋마다 아홉 가지 그림이 다 있고, 창 끝에서 쓸 32px과 두 배 그림도 있다', () => {
    const blocks = [css.match(/:root \{([\s\S]*?)\n\}/)[1], css.match(/cursize='l'\] \{([\s\S]*?)\n\}/)[1], css.match(/cursize='xl'\] \{([\s\S]*?)\n\}/)[1]], big = []; assert.equal(CURSORS.length, blocks.length);
    for (const b of blocks) for (const n of NAMES) {
      const v = new RegExp(`--c-${n}: (.*);`).exec(b)?.[1]; assert.ok(v, n); const L = [...v.matchAll(/image-set\(url\((\S+?)\) 1x, url\((\S+?)\) 2x\) (\d+) (\d+)/g)]; assert.equal(L.length, 2, n); assert.match(L[1][1], /-32\.png$/);
      for (const [, a, b2, x, y] of L) { const A = fs.readFileSync(at('/src/ui/' + a)), B = fs.readFileSync(at('/src/ui/' + b2)), w = A.readUInt32BE(16), h = A.readUInt32BE(20); assert.equal(w, h); assert.equal(B.readUInt32BE(16), w * 2, a); assert.ok(w <= 128 && +x < w && +y < h, a); if (n === 'arrow' && a === L[0][1]) big.push(w); }
    }
    assert.ok(big[0] >= 40 && big[0] < big[1] && big[1] < big[2], big.join());
  });
  test('다른 파일의 cursor 줄을 읽어 같은 요소에 우리 그림을 입힌다', () => {
    class CSSMediaRule {} class CSSStyleRule {} const R = (selectorText, cursor) => Object.assign(new CSSStyleRule(), { selectorText, style: { cursor }, cssRules: [] }), M = Object.assign(new CSSMediaRule(), { conditionText: '(min-width: 10px)', cssRules: [R('.c', 'grab')] });
    assert.deepEqual(collect([R('.a, .b:hover', 'pointer'), R('.x', ''), R('.n', 'not-allowed'), M]).map(line), ['.a, .b:hover{cursor:var(--c-hand)!important}', '.n{cursor:var(--c-no)!important}', '@media (min-width: 10px){.c{cursor:var(--c-grab)!important}}']);
  });
});
