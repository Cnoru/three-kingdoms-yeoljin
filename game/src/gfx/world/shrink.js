// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 큰 그림판을 읽어 줄이는 일꾼(Worker). 화면을 그리는 쪽에서 하면 그동안 화면이 멈칫한다. layer.js의 shrunk()가 부른다
//   받는 것 [번호, 주소, 가로, 세로]   돌려주는 것 [번호, ImageBitmap | null]
onmessage = async e => {
  const [n, url, w, h] = e.data; let b = null;
  try { const r = await fetch(url); if (r.ok) b = await createImageBitmap(await r.blob(), { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }); } catch { /* 없는 그림은 null로 알린다 */ }
  postMessage([n, b], b ? [b] : []);
};
