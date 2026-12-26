# 삼국열진 三國列陣

삼국지를 배경으로 한 1인용 PC 전략 게임. 장수를 모아 키우고 성을 넓혀 천하를 통일하는 것이 목표. 수백 명이 부딪히는 전투에서 두 장수를 직접 조작. 무료이며 코드, 그림, 소리를 모두 공개.

**바로 하기: https://cnoru.github.io/three-kingdoms-yeoljin/**

![첫 화면](docs/images/title.jpg)

![전투 화면](docs/images/battle.jpg)

- 시작 연도: 190년(성 45곳), 207년(성 30곳)
- 장수 169명, 무장기 114개
- 난이도: 쉬움, 보통, 어려움

## 시작하는 법

키보드와 마우스가 있는 PC, Edge 또는 Chrome 필요. 그래픽카드가 있는 PC 권장.

### 웹에서 하기

- https://cnoru.github.io/three-kingdoms-yeoljin/ 열기. 설치 없음
- 처음 한 번만 약 90MB 내려받음
- 저장 위치: 사용한 브라우저 안. 브라우저에서 사이트 데이터를 지우면 저장도 사라짐

### 내려받아서 하기

Windows와 [Node.js](https://nodejs.org) 필요.

1. Node.js 설치
2. 이 페이지의 `Code` 단추에서 `Download ZIP`으로 내려받아 압축 풀기
3. `게임 시작.cmd` 실행. 창을 닫으면 게임도 종료

저장 위치: `game/saves` 폴더

## 조작

| 키 | 하는 일 |
|---|---|
| 1, 2 | 움직일 장수 고르기 |
| 오른쪽 클릭 | 이동. 적을 누르면 쫓아가서 공격 |
| A 누르고 왼쪽 클릭 | 가면서 만나는 적 공격 |
| Q W E R | 무장기 |
| D, S, F | 돌진, 멈춤, 알아서 싸우기 |
| Z X C V | 병사에게 버티기, 전진, 돌격, 물러나기 명령 |
| B | 병사 흩어지기. 땅이 붉어지면 사용 |
| 스페이스 | 전투에서는 누르는 동안 느려짐, 지도에서는 시간 멈추기 |
| 화면 끝, 휠 | 둘러보기, 가까이 보기와 멀리 보기 |

- 처음에는 ‘연습 전투’부터 추천
- 자세한 설명은 게임 안의 ‘도움말’, 키 변경은 ‘설정’

## 수정하는 법

빌드 과정 없음. 파일을 고친 뒤 게임 화면을 새로고침(F5)하면 바로 적용.

| 바꿀 것 | 위치 |
|---|---|
| 전투의 규칙과 숫자 | `game/src/battle/const.js` |
| 천하의 규칙과 숫자 | `game/src/world/const.js` |
| 장수, 성, 보물 | `game/src/data/officers.js`, `world.js`, `world190.js` |
| 무장기 | [docs/skills.md](docs/skills.md) |
| 화면과 글 | `game/src/ui` |
| 3D와 효과 | `game/src/gfx` |
| 첫 화면의 수정본 주소 | `game/src/data/home.js`의 `FORK` |

- 수정본을 웹에 올리기: 저장소의 `Settings` > `Pages`에서 `Branch`를 `main`으로 정하기
- 고친 뒤 검사: `node --test game/test/battle.test.mjs` 형식으로 실행. 검사 파일은 `game/test`에 있음

## 라이선스

누구나 수정하고 다시 배포할 수 있습니다. 다만 광고 없이 무료로만 배포하고, 원본 주소와 수정본 주소를 함께 표시하며, 같은 라이선스를 적용해야 합니다. 자세한 조건은 [LICENSE.md](LICENSE.md)에 있습니다.

다른 사람이 만든 3D 모델, 글꼴, 소리의 출처: [docs/credits.md](docs/credits.md)
