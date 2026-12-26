// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 장수와 무장기 표(docs/skills.md)를 자료에서 다시 만든다. 무장기를 고친 뒤 game 폴더에서  node tools/skills-doc.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { KITS, kitOf } from '../src/data/kits.js'; import { ARTS } from '../src/data/arts.js'; import { artOf, SLOT, ROLE_NAME, costOf } from '../src/data/skills.js'; import { OFFICERS, OFFICER } from '../src/data/officers.js'; import { useWorld } from '../src/data/world.js'; import { LV_MAX, ULT, pointsAt } from '../src/data/growth.js';
const G = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.resolve(G, process.argv[2] || '../docs/skills.md'), T = [], p = (...a) => T.push(...a); useWorld('y190');   // 장수가 모두 나오는 판
const row = (id, i) => { const a = artOf(id, 1); return `| ${SLOT.key[i]} | **${a.name}** \`${id}\` | ${ROLE_NAME[a.role]} | ${i === 3 ? '배우면 알 수 있음 | ' : `${a.desc} | ${a.more}`} |`; }, table = ids => p('| 키 | 이름 | 하는 일 | 배우면 | 강화하면 |', '|---|---|---|---|---|', ...ids.map(row), '');
const shared = Object.entries(KITS).filter(([, k]) => !k.own), own = Object.entries(KITS).filter(([, k]) => k.own), used = new Set(Object.values(KITS).flatMap(k => k.skills)), spare = Object.keys(ARTS).filter(id => !used.has(id)), gain = Array.from({ length: LV_MAX }, (_, i) => i + 1).filter(lv => lv < 2 || pointsAt(lv) > pointsAt(lv - 1));
const sec = v => (v ? v + '초' : '바로'), cost = i => { const c = [...own, ...shared].map(([, k]) => costOf(k.skills[i], i)), a = Math.min(...c), b = Math.max(...c); return a === b ? a : `${a}~${b}`; }, each = f => SLOT.key.map((_, i) => f(i)).join(' | ');
p('# 장수와 무장기', '', `- 무장기 ${Object.keys(ARTS).length}개. 장수마다 네 개(${SLOT.key.join(' ')}) 사용`, `- 이름난 장수 ${own.length}명은 자기만의 네 개, 나머지는 갈래 ${shared.length}개로 나뉘어 갈래가 같으면 같은 네 개`, '- 무장기를 고친 뒤 `game` 폴더에서 `node tools/skills-doc.mjs`를 실행하면 이 문서가 새로 만들어짐', '');
p('## 규칙', '', `| | ${SLOT.key.join(' | ')} |`, '|---|---|---|---|---|', '| 역할 | 적병을 쓰러뜨리는 공격 | 돕는 기술 | 장수마다 다름 | 큰 기술 |', `| 배우는 레벨 | ${each(i => i === 3 ? ULT[0] : '언제든')} |`, `| 강화하는 레벨 | ${each(i => i === 3 ? ULT[1] : '언제든')} |`, `| 처음 쓸 때까지 | ${each(i => sec(SLOT.first[i]))} |`, `| 쓸 수 있는 횟수 | ${each(i => SLOT.once[i] ? '한 전투에 한 번' : SLOT.bout[i] ? '한 판에 한 번' : `${SLOT.cool[i]}초마다`)} |`, `| 드는 기력 | ${each(cost)} |`, '',
  `- 무장기 포인트: 레벨 ${gain.join(', ')}에 하나씩. 배우거나 강화할 때 하나씩 사용`, `- Q W E 가운데 하나를 쓰면 셋이 함께 ${SLOT.cool[0]}초 대기`, '- 기력은 전투가 끝날 때까지 다시 차지 않음. 레벨과 지력이 높을수록 많음', '- 범위 안에 든 적병은 모두 쓰러짐. 뛰어난 장수가 쓸수록 넓고, R은 자기 Q의 두 배쯤 쓰러뜨림', '- R의 설명은 배우기 전까지 게임에서도 보이지 않음', '');
p('## 갈래가 같으면 같은 네 개', ''); for (const [, v] of shared) { p(`### ${v.name}`, '', `${v.desc}. ${OFFICERS.filter(x => kitOf(x.id) === v).map(o => o.name).join(', ')}`, ''); table(v.skills); }
p('## 자기만의 네 개', ''); for (const [k, v] of own) { p(`### ${OFFICER[k].name}`, '', `${v.name}. ${v.desc}.`, ''); table(v.skills); }
p('## 고치는 법', '', '파일은 모두 `game/src/data`에 있음. 고치고 저장한 뒤 게임 화면을 새로고침(F5)하면 바로 적용.', '', '| 바꿀 것 | 고칠 곳 |', '|---|---|',
  '| 장수의 갈래 | `kits.js`의 `IN`(190년에만 나오는 장수는 `officers190.js`의 `KIT190`). 장수의 영어 이름을 옮길 갈래의 줄에 적기. 한 장수는 한 줄에만 |',
  '| 갈래나 이름난 장수의 네 개 | `kits.js`의 `KITS`에서 그 줄의 `skills`. 차례는 Q W E R, 이름은 위 표에서 무장기 옆에 적힌 영어 이름 |',
  '| 다른 장수에게 자기만의 네 개 주기 | `kits.js`의 `KITS`에 `own: 1`을 넣은 한 줄 더하기. 본보기는 이름난 장수의 줄 |',
  '| 무장기의 이름과 설명 | `arts.js`에서 그 무장기의 `name`(이름), `desc`(배웠을 때), `more`(강화했을 때) |',
  '| 무장기의 세기 | `arts.js`에서 그 무장기의 `shape`. 범위가 넓을수록 강함. `r` 반지름, `L` 길이, `w` 너비, `a` 각도, `range` 닿는 거리(m), `dur` 이어지는 시간(초), `n` 횟수. `duel` 적장에게 주는 피해, `up` 강화했을 때 바뀌는 값 |',
  '| 쉬는 시간과 기력 | `skills.js`의 `SLOT`. 네 숫자의 차례는 Q W E R |', '| 포인트를 얻는 레벨, R을 배우는 레벨 | `growth.js`의 `pointsAt`, `ULT` |', '| 외치는 말 | `lines-moves.js`의 `SHOUT`(그 장수만), `MOVE`(같은 갈래 모두) |', '| 그림 | `game/assets/icons/skill-영어이름.webp`. 256x256, 투명한 바탕 |', '',
  ...(spare.length ? [`아직 아무도 쓰지 않는 무장기: ${spare.map(id => `${artOf(id, 1).name} \`${id}\``).join(', ')}`, ''] : []));
fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, T.join('\n')); console.log(OUT, T.length + '줄');
