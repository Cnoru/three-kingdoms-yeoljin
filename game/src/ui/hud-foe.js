// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 적장이 꾀를 쓴다는 것을 싸움 화면에 드러낸다. 엔진이 확실히 아는 일(누가 누구를 어떻게)만 적는다. 까닭이나 어떻게 하라는 말은 적지 않는다.
//   const f = new Foes(hud);   f.enter(r)   f.slow(r) 0.1초마다   f.mind(e) f.cast(e) f.blow(e) f.fall(e) 엔진의 사건
//   f.hot(k) 우리 장수 k를 적장 둘이 함께 노리는 중인가(그의 카드가 붉게 뛴다)   f.kept(team, k, skill, n) 아껴 두었다가 쓴 무장기가 여럿을 쓰러뜨렸으면 붙일 말   f.both 이번 판에서 적장 둘에게 함께 맞아 쓰러진 우리 장수들(판 사이 화면이 읽는다)
// mind 사건은 앞을 내다보는 적장(battle/mind.js)이 보낸다: { t:'mind', team, o, kind, foe? }. gang 둘이 같은 장수를 노림, wait 쓸 수 있는 무장기를 아낌, ripe 아꼈던 것을 지금 씀, back 힘이 빠져 제 병사들 뒤로 물러남
// 화면의 것(kit.js, hud-parts.js)은 가져오지 않는다. 말하고 적는 일은 모두 hud가 하므로 화면 없이도 돌고, test/hudfoe.test.mjs가 그대로 시험한다.
import { josa } from '../world/text.js';
import { OFFICER } from '../data/officers.js';

// 마지막 수는 알리기 전에 이어져야 하는 시간(초). 앞을 내다보는 적장은 명령을 자주 바꾼다. 돌격은 엔진이 1.5초 동안 묶어 두어서(battle/const.js의 rushT) 이어질 것이 확실하니, 두 장수가 거의 함께 내린 것을 모을 만큼만 기다린다: 버틸 틈이 그만큼 늘어난다
const CMD = { charge: ['돌격해 옴', 'bad', 2, .4], retreat: ['물러남', '', 1, 1.5], scatter: ['넓게 흩어짐', 'good', 2, 1.5] }, AGAINST = { charge: 'retreat', retreat: 'charge' };
// turn 맞서는 명령을 이보다 가까이 잇달아 알리지 않는다, gap 같은 명령을 다시 알리기까지, most 한 장수의 병사 가운데 이만큼이 따라야 그 명령이다
// hot 함께 노려지는 장수의 카드가 뛰는 동안(초), talk 적의 말은 이만큼(초)에 한 번만, back 물러난다는 말은 드물고 알아둘 만하니 앞의 말에서 이만큼만 떨어지면 한다, many 아껴 둔 무장기가 이만큼 쓰러뜨려야 말한다, last 쓰러지기 전 이만큼(초) 동안의 칼을 센다, share 그동안 잃은 체력에서 둘이 저마다 이만큼은 깎았어야 함께 쓰러뜨린 것이다
const K = { turn: 6, gap: 16, most: .6, hot: 4, talk: 12, back: 5, many: 8, last: 4, share: .15 }, KEPT = '모이기를 기다렸다가 씀', SAY = { wait: ['keep', K.talk, 2], back: ['yield', K.back, 4], hunt: ['hunt', K.talk, 2] };      // [data/lines-fight.js의 칸, 앞의 말에서 떨어질 틈, 지금 하는 말이 끝나기를 기다려 줄 시간]
const nameOf = o => o?.name || OFFICER[o?.id]?.name || '장수', up = o => o && !o.out && !o.absent && !(o.flight >= 0);

export class Foes {
  constructor(hud) { this.hud = hud; this.enter(null); }
  enter(r) { this.r = r; this.now = new Map(); this.last = null; this.lastT = -99; this.till = []; this.ripe = this.held = null; this.want = null; this.blows = []; this.hp = []; this.both = []; }

  // ── 적의 명령 ── 사건이 아니라 병사들이 실제로 따르고 있는 명령을 본다
  slow(r) {
    this.utter(); for (const o of r.off[0]) if (!o.out) { const L = this.hp[o.k] ||= []; L.push([r.tick, o.hp]); while (r.tick - L[0][0] > K.last * 30) L.shift(); }
    const H = this.hud, t = H.t, M = this.now; for (const q of M.values()) { q.men = 0; q.n = {}; }
    for (const S of r.squads[1]) if (S.n > 0 && !S.exit) { let q = M.get(S.k); if (!q) M.set(S.k, q = { k: S.k, men: 0, n: {}, cmd: null, t, said: true }); q.men += S.n; for (const c of [S.order, S.mod]) if (CMD[c]) q.n[c] = (q.n[c] || 0) + S.n; }
    let all = 0, due = null; for (const q of M.values()) { all += q.men; const c = Object.keys(CMD).find(c => q.n[c] >= q.men * K.most && q.men > 0) || null; if (c !== q.cmd) { q.cmd = c; q.t = t; q.said = !c; } if (c && !q.said && t - q.t >= CMD[c][3] && (!due || CMD[c][2] > CMD[due][2])) due = c; }
    const near = () => AGAINST[due] === this.last && H.t - this.lastT < K.turn; if (!due || t - H.tFight < 3 || near()) return; const L = [...M.values()].filter(q => q.cmd === due && q.men > 0); for (const q of L) q.said = true; const key = 'eo' + due; if (t - (H.lastAt.get(key) ?? -99) < K.gap) return;
    const [say, kind, pri] = CMD[due], o = L.reduce((n, q) => n + q.men, 0) < all * .8 ? r.off[1][L[0].k] : null; let on = false;
    // 띠는 앞의 말이 끝나기를 기다렸다가 뜬다. 그래서 뜨는 순간에도 참인지, 맞서는 말이 방금 뜨지 않았는지 다시 본다
    const ok = () => { if (on) return true; on = !near() && L.some(q => q.cmd === due); if (on) { this.last = due; this.lastT = H.t; } else { H.lastAt.delete(key); for (const q of L) if (q.cmd === due) q.said = false; } return on; };
    H.say(up(o) ? `${nameOf(o)}의 병사들이 ${say}` : `적이 ${say}`, kind, { key, gap: 0, pri, ok, sub: due === 'scatter' && H.easy ? '지금 돌격하면 좋음' : null }); const who = up(r.off[1][L[0].k]) ? L[0].k : r.off[1].findIndex(up); if (who >= 0) this.talk([due, 9, 1.5], who);
  }

  // ── 앞을 내다보는 적장 ──
  mind(e) {
    const H = this.hud, r = this.r, o = r?.off[1]?.[e.o]; if (e.team !== 1 || !o || r.over || H.live !== 'fight') return;
    if (e.kind === 'gang') this.gang(e.foe); else if (e.kind === 'ripe') this.ripe = { k: e.o, t: H.t }; else if (up(o) && SAY[e.kind]) this.talk(SAY[e.kind], e.o);
  }
  // 적장의 말 한마디. 다른 말을 하는 중이면(맞고 하는 말, 무장기를 쓰며 하는 말) 끝나기를 잠깐 기다린다. 기다리는 말은 하나뿐이고 물러난다는 말이 앞선다
  talk([key, gap, wait], k) { if (this.want?.key === 'yield' && key !== 'yield') return; this.want = { key, gap, k, till: this.hud.t + wait }; this.utter(); }
  utter() { const w = this.want, H = this.hud; if (!w) return; if (H.t > w.till || !up(this.r.off[1][w.k])) this.want = null; else if (!H.bubbles.some(b => b.team === 1 && b.k === w.k)) { this.want = null; H.bark(1, w.key, w.gap, w.k); } }
  // 둘이 한 장수를 노린다. 지금 움직이는 장수면 크게, 다른 장수면 쪽지로 알리고 그의 카드가 붉게 뛴다. 우리 장수가 한 명뿐이면 고른 것이 아니니 말하지 않는다
  gang(k) {
    const H = this.hud, r = this.r, q = r.off[0][k], L = r.off[1].filter(up); if (!up(q) || L.length < 2 || r.off[0].filter(up).length < 2) return;
    const say = `${josa(nameOf(L[0]), '과/와')} ${josa(nameOf(L[1]), '이/가')} ${josa(nameOf(q), '을/를')} 함께 노림`, still = () => up(q) && L.every(up); this.till[k] = H.t + K.hot; if (q === H.lead()) H.say(say, 'bad', { key: 'gang' + k, gap: 9, pri: 4, snd: 'warn', ok: still }); else H.note(say, 'bad', null, true);
    const far = o => Math.hypot(o.x - q.x, o.z - q.z), o = far(L[0]) > far(L[1]) ? L[0] : L[1]; this.talk(SAY.hunt, r.off[1].indexOf(o));      // 더 멀리서 달려오는 쪽이 외친다
  }
  hot(k) { return (this.till[k] || 0) > this.hud.t; }
  // 아껴 두었던 무장기. 예고하고 떨어지는 R은 cast가 조금 뒤에 온다
  cast(e) { if (e.team !== 1) return; const k = e.o || 0, t = this.hud.t; if (this.want?.key === 'keep' && this.want.k === k) this.want = null; const on = this.ripe?.k === k && t - this.ripe.t < 3; if (on) { this.ripe = null; this.held = { k, skill: e.skill, n: 0, t }; } else if (this.held?.k === k) this.held = null; }
  kept(team, k, skill, n) { const q = this.held; if (team !== 1 || !q || q.k !== k || q.skill !== skill || this.hud.t - q.t > 9) return null; q.n += n; return q.n >= K.many ? KEPT : null; }

  // ── 누가 우리 장수를 쓰러뜨렸나 ──
  blow(e) { if (e.team !== 1 || e.o == null || e.foe == null || !this.r) return; const L = this.blows; L.push([this.r.tick, e.foe, e.o, e.dmg || 0]); if (L.length > 500) L.splice(0, 250); }
  fall(e) {
    const r = this.r, k = e.o || 0; if (e.team !== 0 || !r?.off[0][k]) return; const by = {}; let all = 0; const was = this.hp[k]?.[0]?.[1] || 0; for (const [t, foe, o, d] of this.blows) if (foe === k && r.tick - t <= K.last * 30) { by[o] = (by[o] || 0) + d; all += d; }
    if (Object.values(by).filter(d => d > 0 && d >= Math.max(all, was) * K.share).length > 1) this.both.push(r.off[0][k].id);
  }
}
