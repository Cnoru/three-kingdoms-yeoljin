// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 190년 판에서 식구를 찾아오는 사람. 해마다 1월 1일, 제 해가 된 사람이 성이 있는 세력에서 일하는 식구에게 스스로 간다(손책은 손견에게, 마초는 마등에게).
// 그런 식구가 없으면 다음 1월에 다시 본다. 그동안은 여느 숨은 인재처럼 제 고향에서 수색으로 찾을 수 있다. 누가 누구를 찾아가는지는 start190.js의 KIN에 있다.
import { T } from './const.js';
import { castlesOf, afar } from './map.js';
import { LORD, renowned, serves } from './people.js';
import { joinForce } from './captives.js';
import { KIN, dayFor } from './start190.js';
import * as L from './lines.js';

// 찾아갈 성: 그 식구가 있는 성. 군대에 나가 있으면 군주가 있는 성, 그것도 아니면 그 세력의 아무 성. 성이 하나도 없으면 null
function homeAt(s, id) {
  const f = s.officers[id].f, at = x => { const o = s.officers[x]; return o && o.f === f && o.state === 'ok' && s.castles[o.at].f === f ? o.at : null; };
  return at(id) || at(LORD[f]) || castlesOf(s, f)[0] || null;
}
// 새해 첫날(january.js의 beginJanuary)에 부른다 → 우리에게 온 사람의 소식 [글]
export function kinYear(w) {
  const s = w.s, out = []; if (s.map !== 'y190') return out;
  for (const id of Object.keys(KIN)) {
    const o = s.officers[id]; if (!o || o.state !== 'hidden' || s.day < dayFor(id)) continue;
    const hit = KIN[id].find(([x]) => serves(s.officers[x]) && homeAt(s, x)); if (!hit) continue;
    const [to, word] = hit, f = s.officers[to].f, at = homeAt(s, to), ours = f === s.player; joinForce(w, id, f, at, T.KIN_LOYAL, true);
    if (ours) { const text = L.kinJoins(id, to, word); s.tally.found++; out.push(text); w.tell('recruit', text, { who: [id, to], castle: at, big: true }); }
    else w.tell('rumor', L.kinHeard(id, to, word, f), { who: [id, to], castle: at, big: true, far: afar(s, at) && !renowned(s, id) });
  }
  return out;
}
