// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 우리 장수 둘을 쥔 손. 누가 알아서 싸우는지 기억하고, 그 밖의 장수는 판이 시작되는 순간부터 붙들어 둔다: 시킨 일만 하고, 다 하면 그 자리에 서서 닿는 적만 치고, 무장기는 쓰지 않는다.
// 그림도 화면도 모른다. fight.js가 매 프레임 hold를 부르고, 시험(test/hands.test.mjs)은 진짜 판(Round)으로 돌린다.
//   const H = new Hands();  H.on(o) 알아서 싸우는가  H.set(o, 켤까) → 바뀌었나  H.gave(o) 방금 시킨 일을 적어 둔다  H.waits(o) 이번 판에 아직 아무 명령도 받지 못하고 서 있나  H.hold(r, k, still)  k 지금 고른 장수, still 실험장의 '서 있기만'
// 두 장수의 번호(첫째, 둘째). 바로 앞 판에 선 장수는 제 번호를 그대로 쓰고 새로 온 장수가 남은 번호를 받는다: 1을 누르면 늘 같은 장수가 골라지게
export function seatsOf(who, was = []) { const out = who.map(() => null), rest = []; for (const x of who) { const k = was.indexOf(x); if (k >= 0 && k < out.length) out[k] = x; else rest.push(x); } return out.map(x => x ?? rest.shift()); }

export class Hands {
  // 전투가 시작될 때는 아무도 알아서 싸우지 않는다. 한번 켠 것은 판이 바뀌어도 그 전투 동안 남는다(장수의 id로 기억한다)
  self = new Set(); last = []; told = new Set();      // told: 이번 판에 무엇이든 한 번 시킨 장수. 판이 시작될 때 fight.js가 비운다
  on(o) { return !!o && this.self.has(o.id); }
  set(o, on) { if (!o || this.on(o) === !!on) return false; if (on) this.self.add(o.id); else this.self.delete(o.id); return true; }
  gave(o) { this.last[o.k] = o.cmd; }
  waits(o) { return !!o && !o.out && !o.absent && !(o.flight >= 0) && !this.on(o) && !this.told.has(o.id); }
  // 할 일이 없나: 시킨 일을 마쳤거나(idle), 시키지 않았는데 가까이서 달아나는 적장을 쫓기 시작했다(엔진이 제자리에 선 장수에게 스스로 적는 attack)
  loose(o) { const c = o.cmd; return c?.t === 'idle' || c?.t === 'attack' && c !== this.last[o.k]; }
  // 아직 손에 쥐지 않은 장수는 그 자리에 세운다. 고른 장수가 시킨 일을 마치면 몇 걸음 안의 적까지 치지만(idle), 고르지 않은 장수는 한 걸음도 떼지 않는다(stop)
  hold(r, k, still = false) {
    if (!r || r.over) return;
    for (const o of r.off[0]) if (!o.out && !o.absent && !(o.flight >= 0) && !this.on(o) && (o.driven ? o.k !== k && this.loose(o) : !still)) r.command(0, { t: 'stop' }, o.k);
  }
}
