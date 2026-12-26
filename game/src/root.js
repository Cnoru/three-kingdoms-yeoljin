// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 게임이 놓인 자리. 그림, 소리, 저장의 주소는 모두 여기서 시작한다. 그래서 https://이름.github.io/저장소/game/ 같은 하위 주소에 올려도 그대로 열린다
export const ROOT = new URL('../', import.meta.url).href, ASSETS = ROOT + 'assets/';
// 이 컴퓨터에서 연 게임(게임 시작.cmd)인가. 웹에 올린 게임이면 저장 파일을 써 줄 서버가 없고, 그림을 인터넷으로 받느라 오래 걸릴 수 있다
export const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(globalThis.location?.hostname || 'localhost');
// 대답 없는 파일을 기다리는 시간의 곱수. 이 컴퓨터 안에서는 몇 초면 넉넉하지만, 느린 인터넷에서는 멀쩡히 오고 있는 파일을 끊게 된다
export const PATIENT = LOCAL ? 1 : 12;
