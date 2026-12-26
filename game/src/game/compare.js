// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 시험판에만 있는 것: F2를 누르면 지금 그림과 3D 모델이 그 자리에서 바뀐다. 전투의 셈은 그대로 이어지고 보이는 몸만 바뀐다.
//   compare(app)   app.stage.chars.body가 생기면(전투를 처음 열 때) 그때부터 듣는다
// 본 게임에는 넣지 않는다. 다 바꾸기로 정하면 이 파일과 main.js의 한 줄을 지운다.
const CSS = `position:fixed;right:1rem;top:5.8rem;z-index:60;pointer-events:none;display:none;align-items:center;gap:.6rem;padding:.4rem .9rem;border-radius:.3rem;background:rgba(24,17,11,.78);border:1px solid rgba(214,170,96,.5);color:#cbb893;font-weight:600;font-size:1rem;line-height:1.3;white-space:nowrap`;
const KEY = 'display:inline-block;padding:.05rem .45rem;border-radius:.2rem;background:#e9d9b4;color:#2a1c0f';

export function compare(app) {
  const el = document.createElement('div'); el.style.cssText = CSS; const now = on => `<span style="color:${on ? '#ffd27a' : '#8d7d61'}">`;
  const say = on => { if (!el.isConnected) document.body.append(el); el.style.display = 'flex'; el.innerHTML = `<span style="${KEY}">F2</span>${now(!on)}지금 그림</span><span>/</span>${now(on)}3D 모델</span>`; };
  const body = () => app.view && app.stage?.chars?.body, clear = () => /^(hud|pick)$/.test(app.stack.at(-1)?.name);      // 설정이나 도움말이 전투 위에 열려 있는 동안에는 글을 감춘다: 그 창의 귀퉁이와 닫기 단추에 걸친다. F2는 그때도 듣는다
  let busy = false;      // 그림판은 처음 볼 때 읽으므로 0.5초쯤 걸린다. 그동안 또 누른 것은 듣지 않는다
  addEventListener('keydown', async e => { const b = body(); if (e.code !== 'F2' || !b) return; e.preventDefault(); e.stopPropagation(); if (e.repeat || busy) return; busy = true; const on = !b.on; try { if (on) b.cs.lazy = true; else await b.cs.fill(); b.on = on; if (clear()) say(on); app.sound?.play?.('ui-click'); } catch (x) { console.warn(x); } finally { busy = false; } }, true);
  setInterval(() => { const b = body(); if (b && clear()) { if (el.style.display !== 'flex') say(b.on); } else el.style.display = 'none'; }, 150);
}
