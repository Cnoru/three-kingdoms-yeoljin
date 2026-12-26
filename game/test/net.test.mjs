// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 잠깐 막힌 파일을 다시 읽는 일(src/game/net.js)의 시험. 진짜 서버 대신 가짜 fetch와 가짜 그림으로 돌린다.
// 실행: node --test game/test/net.test.mjs   (5초)
import { test } from 'node:test';
import assert from 'node:assert/strict';

const log = []; let plan = []; const ok = { status: 200, ok: true }, no = { status: 404, ok: false }, busy = { status: 503, ok: false };
let sig = null; globalThis.fetch = async (url, o) => { log.push([url, o?.method || 'GET']); sig = o?.signal; const q = plan.shift() ?? ok; if (q === 'hang') return new Promise((_, no) => sig.addEventListener('abort', () => no(sig.reason))); if (q instanceof Error) throw q; return q; };
// 그림 하나: src를 넣으면 잠시 뒤 plan의 차례대로 불리거나 못 불린다
let pics = []; class Pic extends EventTarget { #s = ''; constructor() { super(); this.tries = 0; } get src() { return this.#s; } set src(v) { this.#s = v; this.tries++; const good = pics.shift() ?? true; setTimeout(() => this.dispatchEvent(new Event(good ? 'load' : 'error')), 1); } removeAttribute() { this.#s = ''; } }
globalThis.Image = Pic; await import('../src/game/net.js');
const reset = () => { log.length = 0; plan = []; pics = []; }, load = src => new Promise(done => { const im = new Image(), out = { im, errors: 0 }; im.addEventListener('load', () => done({ ...out, how: 'load' })); im.addEventListener('error', () => done({ ...out, how: 'error' })); im.src = src; });

test('연결이 두 번 막혀도 다시 읽어서 온전히 돌려준다', async () => { reset(); plan = [new TypeError('막힘'), busy, ok]; const r = await fetch('/a.webp'); assert.equal(r.status, 200); assert.equal(log.length, 3); });
test('없는 파일은 다시 묻지 않는다', async () => { reset(); plan = [no]; assert.equal((await fetch('/b.webp')).status, 404); assert.equal(log.length, 1); });
test('네 번 다 막히면 그때 알린다', async () => { reset(); plan = Array.from({ length: 9 }, () => new TypeError('막힘')); await assert.rejects(fetch('/c.webp')); assert.equal(log.length, 4); });
test('저장(PUT)은 다시 보내지 않는다', async () => { reset(); plan = [new TypeError('막힘')]; await assert.rejects(fetch('/save', { method: 'PUT', body: '1' })); assert.equal(log.length, 1); });
test('30초 동안 답이 없으면 다시 묻고, 답이 온 뒤에는 파일을 다 읽도록 더 기다린다', async t => { reset(); t.mock.timers.enable({ apis: ['setTimeout'] }); const soon = async () => { for (let i = 0; i < 20; i++) await null; };
  plan = ['hang', ok]; const p = fetch('/slow.ogg'); await soon(); t.mock.timers.tick(29999); await soon(); assert.equal(log.length, 1); t.mock.timers.tick(1); await soon(); t.mock.timers.tick(200); assert.equal((await p).status, 200); assert.equal(log.length, 2);
  const s = sig; t.mock.timers.tick(60000); assert.equal(s.aborted, false); t.mock.timers.tick(60000); assert.equal(s.aborted, true); });
test('그림이 한 번 막히면 잠시 뒤 다시 부르고, 부른 쪽은 막힌 줄을 모른다', async () => { reset(); pics = [false, true]; const r = await load('/d.webp'); assert.equal(r.how, 'load'); assert.equal(r.im.tries, 2); assert.equal(r.im.src, '/d.webp'); });
test('정말 없는 그림이면 한 번만 묻고 곧바로 알린다', async () => { reset(); pics = [false, false]; plan = [no]; const r = await load('/e.webp'); assert.equal(r.how, 'error'); assert.equal(r.im.tries, 1); assert.deepEqual(log, [['/e.webp', 'HEAD']]); });
test('new Image()로 만든 것은 그대로 그림이다', () => { assert.ok(new Image() instanceof Pic); assert.ok(new Image() instanceof Image); });
