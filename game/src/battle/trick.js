// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 군사기 가운데 전장에 바로 나타나는 두 가지: 화공(첫 판, 적 뒷줄의 불)과 연노(판마다 화살비).
// 몇 명이 쓰러질지는 책사의 지력과 땅으로 먼저 정하고, 그만큼만 불과 화살에 맞게 한다. 같은 씨앗이면 결과가 같다.
// 격문은 Round가, 허보와 반계와 이간계는 Battle이 맡는다. 십면매복은 Round가 길을 막는다(flight.js). 이간계와 십면매복은 화면이 첫 판에 스스로 알리므로 여기서 사건을 보내지 않는다.
import { TICK, TYPE, ST, W, D, K } from './const.js';
import { flyT } from './arrows.js';
import { rand } from './rand.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const START = { hwagong: 50, yeonno: 34 }, REACH = K.range + 10, WAIT = 420;      // 연노는 두 편 사이가 이만큼(m)으로 줄 때까지, 길어도 이 tick까지 기다린다

export class Trick {
  // 이 판에 t 편이 쓸 것이 있으면 만들어 준다
  static of(b, t, r) { const id = b.use[t], first = b.no === 1; if (id === 'igan' || id === 'simmyeon') return null; if (id === 'yeonno' || (id === 'hwagong' && first)) return new Trick(b, t, r, id); return first && id && START[id] === undefined ? new Trick(b, t, r, id) : null; }
  constructor(b, t, r, id) {
    this.t = t; this.id = id; this.k = clamp((b.sides[t].wit - 60) / 40, 0, 1); this.at = START[id] ?? 40; this.left = 0; this.fires = null; this.shots = null; this.back = !!b.turned[t]?.back; this.first = b.no === 1;
    const g = r.ground.kind; this.land = id === 'hwagong' && g === 'ford' ? .5 : id === 'yeonno' && g === 'forest' ? .5 : 1;
  }
  step(r) {
    const T = r.tick; if (T < this.at || r.over) return; if (T === this.at && this.id === 'yeonno' && T < WAIT && far(r)) { this.at += 6; return; } if (T === this.at) this.fire(r); if (this.fires) this.burn(r, T); if (this.shots) this.rain(r, T);
  }
  alive(r) { const L = []; for (let i = 0; i < r.n; i++) if (r.team[i] !== this.t && r.st[i] < ST.AIR && r.hp[i] > 0) L.push(i); return L; }

  fire(r) {
    const t = this.t, e = 1 - t, L = this.alive(r), n0 = L.length; let x = 0, z = 0;
    if (this.id === 'hwagong') {
      this.left = Math.round(n0 * (.12 + .08 * this.k) * this.land); const L = r.squads[e].filter(q => q.n > 0).sort((a, b) => (b.cx - a.cx) * (e ? 1 : -1)), rider = L.find(q => q.mv === TYPE.CAV), foot = L.filter(q => q.mv !== TYPE.CAV), S = foot.length > 1 ? [...foot.slice(0, rider ? 2 : 3), ...(rider ? [rider] : [])] : L.slice(0, 3), all = S.reduce((a, q) => a + q.n, 0);   // 뒤에 선 대부터. 말 탄 대는 늘 뒤에 서므로 하나까지만 고른다
      this.fires = S.map((q, i) => ({ S: q, t0: this.at + i * 9, f: null, k: q.n / all })); for (const q of S) q.scare = this.at + 150;      // 불이 붙은 대는 뛰지 못한다
      for (const q of S) { x += q.cx / S.length; z += q.cz / S.length; }
    } else if (this.id === 'yeonno' && n0) {
      const kill = Math.round(n0 * (.03 + .03 * this.k) * this.land), N = 96, dir = t ? -1 : 1, bx = Math.max(5 - W / 2, Math.min(...r.squads[t].filter(q => q.n > 0).map(q => q.ax * dir), W / 2) - 32) * dir; this.shots = [];
      for (let k = 0; k < N; k++) {
        const j = L[Math.floor(rand(r.seed, T0(this), k, 90) * n0)], miss = k >= kill, off = miss ? 4.1 : .17, wait = Math.floor(rand(r.seed, 7, k, 91) * 26), fly = flyT(Math.abs(r.x[j] - bx)) + wait * TICK;
        const x1 = r.x[j] + r.vx[j] * fly * .9 + (rand(r.seed, 8, k, 92) - .5) * off * 2, z1 = r.z[j] + r.vz[j] * fly * .9 + (rand(r.seed, 9, k, 93) - .5) * off * 2; r.arrows.add(bx + (rand(r.seed, 10, k, 94) - .5) * 8.5, (rand(r.seed, 11, k, 95) - .5) * (D - 14), 2, x1, z1, t, 0, 2, wait);
        if (!miss) this.shots.push({ j, x: x1, z: z1, t: r.arrows.t1[(r.arrows.head - 1 + r.arrows.t1.length) % r.arrows.t1.length] }); x += r.x[j] / N; z += r.z[j] / N;
      }
      r.ev.push({ t: 'volley', team: t, squad: -1, n: 60, x: bx, z: 0 });
    }
    r.ev.push({ t: 'tactic', team: t, id: this.id, back: this.back, first: this.first, x, z });
  }
  // 뒷줄에서 번지는 불: 4초 동안 정해 둔 수만큼 쓰러지고, 둘레의 대는 겁을 먹는다
  burn(r, T) {
    const D = 120; let busy = false;
    this.fires.forEach((q, i) => {
      const a = T - q.t0; if (a < 0) { busy = true; return; } const S = q.S; if (a === 0) { q.f = { x: S.cx, z: S.cz, r: 8.5, el: 'fire', t0: T, t1: T + D + 60, team: this.t }; r.magic.fields.push(q.f); r.fields = r.magic.fields; q.need = Math.round(this.left * q.k); q.n = 0; S.morale -= 11 * (.7 + .6 * this.k) * S.q.mor; r.ev.push({ t: 'hit', skill: 'eophwa', x: S.cx, z: S.cz, r: 8.5, n: 2, i: 0, team: this.t }); }
      if (a > D) return; busy = true; const want = Math.floor(q.need * Math.min(1, a / D * 1.25)); if (q.n >= want) return;
      const L = []; for (const f of S.files) for (const j of f) if (r.hp[j] > 0 && r.st[j] < ST.AIR) L.push(j); if (!L.length) return;
      L.sort((p, s) => Math.hypot(r.x[p] - q.f.x, r.z[p] - q.f.z) - Math.hypot(r.x[s] - q.f.x, r.z[s] - q.f.z) || p - s); const j = L[Math.floor(rand(r.seed, T, i, 96) * Math.min(L.length, 14))]; q.n++; r.hurt(j, 999, 3, -1); r.toss(j, (rand(r.seed, T, i, 97) - .5) * 3.4, (rand(r.seed, T, i, 98) - .5) * 3.4, 1.8);
    });
    if (!busy) this.fires = null;
  }
  rain(r, T) {
    let busy = false; for (const s of this.shots) { if (s.t > T) { busy = true; continue; } if (s.done) continue; s.done = true; let j = s.j; if (!(r.hp[j] > 0) || r.st[j] >= ST.AIR || Math.hypot(r.x[j] - s.x, r.z[j] - s.z) > 6) { let bd = 72; j = -1; for (const i of this.alive(r)) { const d = (r.x[i] - s.x) ** 2 + (r.z[i] - s.z) ** 2; if (d < bd) { bd = d; j = i; } } } if (j >= 0) r.hurt(j, 999, 4, -1); }
    if (!busy) this.shots = null;
  }
}
const T0 = q => q.at;
// 두 편의 앞줄 사이가 아직 REACH m보다 먼가
function far(r) { const f = t => Math.max(-W, ...r.squads[t].filter(q => q.n > 0).map(q => q.ax * q.dir)); return -f(0) - f(1) > REACH; }
