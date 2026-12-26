// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 씨앗으로 정해지는 우연. 같은 씨앗과 같은 순서면 언제나 같은 값이 나온다.

// 여러 값을 섞어 32비트 정수 하나로 만든다. 순서와 상관없이 미리 정해져야 하는 일(포로의 마음, 1월 결과)에 쓴다.
export function hash(...parts) {
  let h = 2166136261;
  for (const p of parts) {
    const t = String(p);
    for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= 0x7c; h = Math.imul(h, 16777619);
  }
  h ^= h >>> 15; h = Math.imul(h, 2246822519);
  h ^= h >>> 13; h = Math.imul(h, 3266489917);
  return (h ^ (h >>> 16)) >>> 0;
}
// 0 이상 1 미만
export const frac = (...parts) => hash(...parts) / 4294967296;
// -1 이상 1 미만
export const sway = (...parts) => frac(...parts) * 2 - 1;

// 차례대로 뽑는 우연. 전투 한 번처럼 짧게 쓰고 버린다.
export class Rng {
  constructor(seed) { this.a = seed >>> 0; }
  next() {
    this.a = (this.a + 0x6d2b79f5) >>> 0;
    let t = this.a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a, b) { return a + (b - a) * this.next(); }
  // 가운데가 볼록한 -1~1
  bell() { return (this.next() + this.next() + this.next()) * 2 / 3 - 1; }
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
