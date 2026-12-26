진 짜기 화면(src/ui/planpage.js)이 쓰는 그림. 모두 이 게임의 3D 전장을 위에서 내려다본 사진임.
만드는 도구: tools/plan-art.mjs (병사의 3D 모델이나 땅이 바뀌면 다시 찍어 이 폴더에 넣음)

men-*.webp, men.json    병사 열 벌. 위쪽 절반은 옷과 몸의 색, 아래쪽 절반은 세력의 색이 물드는 자리
    assets/body의 3D 모델을 찍은 것이라 그 모델과 같은 약속을 따름: 0 A.D., Wildfire Games, CC BY-SA 3.0
    http://www.wildfiregames.com/ , https://play0ad.com , http://creativecommons.org/licenses/by-sa/3.0/
land-*.webp, land.json  땅 열세 장. 우리 코드와 우리 그림(assets/tex, assets/field)으로 지은 전장을 찍은 것. 자홍색 자리는 우리 편 깃발이라 화면에서 세력의 색으로 바뀜
