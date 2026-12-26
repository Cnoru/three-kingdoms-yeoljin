// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 씨앗, 때(tick), 누구(i), 쓰임새(salt)로 정해지는 0~1 난수. 차례에 기대지 않으므로 어느 편을 먼저 계산해도 결과가 같다.
export function rand(seed, tick, i, salt) {
  let h = seed ^ Math.imul(tick + 1, 0x9E3779B1) ^ Math.imul(i + 1, 0x85EBCA6B) ^ Math.imul(salt + 1, 0xC2B2AE35);
  h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D);
  h ^= h >>> 12; h = Math.imul(h, 0x297A2D39);
  h ^= h >>> 15; h = Math.imul(h, 0x7FEB352D);
  h ^= h >>> 14;
  return (h >>> 0) / 4294967296;
}
// 평균 0, 표준편차 1에 가까운 값(셋을 더한 근사)
export const gauss = (seed, tick, i, salt) => (rand(seed, tick, i, salt) + rand(seed, tick, i, salt + 101) + rand(seed, tick, i, salt + 202) - 1.5) * 2;
export const mixSeed = s => { let h = (s | 0) ^ 0x5bd1e995; h = Math.imul(h ^ (h >>> 13), 0x5bd1e995); return (h ^ (h >>> 15)) | 0; };
