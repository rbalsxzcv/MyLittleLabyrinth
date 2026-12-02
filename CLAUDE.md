# MyLittleLabyrinth — 작업 규칙

1인칭 로그라이트 덱빌더 (가제: 혼돈의 미궁). 기획 원문은 `GAME_PLAN_PROMPT.md`, 개발 단계는 그 문서 8장 순서대로.
정적 웹 게임(빌드 없음, ES 모듈 + Phaser 3.90) + 로컬 파이썬 개발 도구(`dev/`). GitHub Pages 배포.

## 작업 규칙
- 개발자는 HTML5는 알지만 Node.js · Git 협업에는 익숙하지 않음 → 단계마다 **바뀐 파일 목록 · 확인 방법 · 커밋 메시지 예시**를 알려 줌.
- 한 번에 전부 만들지 않음. 단계마다 브라우저에서 확인할 수 있는 상태로 끝내고 커밋.
- **빌드 도구 · npm 설치 없음.** `index.html` + `<script type="module">` + `js/vendor/phaser.min.js`(3.90.0, 전역 `Phaser`).
  `package.json`은 Node로 테스트를 돌릴 때 ES 모듈로 읽게 하려는 것뿐.
- 게임 데이터(카드 · 무기 · 장신구 · 적 · 이벤트 · 맵)는 코드에 쓰지 않고 `data/*.json`.
- **조정 수치는 `data/balance.json`에만** (체력 70 · 에너지 3 · 손패 5 같은 [기본값]). 코드는 불러온 값을 인자로 받아서 씀.
  연출 수치(크기 · 색 · 시간)는 `src/fx/theme.js`.
- **화면에 보이는 문구는 전부 `i18n/ko.json`**. 코드에 한국어 화면 문구를 직접 쓰지 않음 (주석 · 콘솔 로그 · 개발 도구는 예외).
  순수 로직이 사용자에게 알릴 오류는 i18n 키를 돌려줌 (예: `save.code.invalid`).
- 파일 하나는 **300줄 안쪽**. 길어지면 나눔.
- 특정 상업 게임의 카드 이름 · 텍스트 · 수치 · UI 배치를 그대로 가져오지 않음. 장르 문법만 쓰고 콘텐츠는 새로 설계.
- 에셋 프롬프트에 특정 게임 · 작품 · 작가 · 기존 캐릭터 이름을 넣지 않음.

## 원본(MylittleGachaGame)에서 이어받은 원칙
- **순수 로직**(전투 · 덱 · 효과 · 맵 생성 · 보상 · 세이브 정리)은 DOM / Date.now / Math.random을 쓰지 않음 → 시드 난수(`src/systems/rng.js createRng`)로 테스트.
  런 시드를 세이브에 넣어 같은 런을 재현할 수 있게.
- 전투 로직(`src/systems/battle`)은 Phaser와 분리: 로직은 상태만 바꾸고 이벤트를 남김 → 씬은 그 결과를 보고 연출.
- **새 카드 효과** = `effects/<op>.js` 한 파일 + `effects/index.js` 등록 한 줄 + vocab 항목 + 테스트. 카드마다 함수를 만들지 않고 `effects[].op`를 해석하는 처리기 하나로 실행.
- **id는 자동 발급**(`<종류>_<4자리>`, 8단계 개발 도구). id는 바꾸지 않음 — 정말 바꾸면 `data/id_aliases.json`에 남기고
  세이브는 `src/systems/aliases.js remapSaveIds(raw, aliases, rules)`로 옮김. 세이브에 데이터에 없는 id가 있어도 지우지 않고 무시.
- 세이브는 `src/systems/saveStore.js createSaveStore` — 버전(`v`) + 한 칸씩 `migrations` + 깨지면 `_corrupt` 백업 + 500ms 디바운스.
  키: `labyrinth_save_v1`(진행 중인 런), `labyrinth_meta_v1`(해금). 구조를 바꾸면 version을 올리고 migration 추가 + 테스트.
- 원본 저장소(`../MylittleGachaGame`)는 **읽기 전용**. import 금지 — 필요한 건 복사하고 `REUSED.md`에 기록.

## 폴더
```
index.html            게임 진입점 (1단계)
src/main.js           Phaser 설정 · 씬 등록 (1단계)
src/scenes/           Boot, Title, Map, Battle, Reward, Shop, Rest, Event, Result
src/systems/          rng, events, aliases, save(순수 부품), saveStore(저장소) / battle, deck, effects, statuses, relics, unlocks
src/fx/               Phaser 연출 부품: phaserHost(글꼴 · 공용), theme(연출 수치), motion(트윈), textures, numberFont, battleFx, icons, TargetArrow
src/ui/               카드, 손패, 체력바, 의도 아이콘 등 화면 부품
src/util/             i18n(t · format · applyDom), assetLoader(manifest + 대체 도형 textureFor), fullscreen
data/  i18n/  assets/(manifest.json, fonts/)  js/vendor/  tools/asset-requests.json
dev/                  로컬 개발 도구 (127.0.0.1 전용) — dev/README.md
tests/                브라우저 + Node 공용 테스트
```

## 테스트
- Node: `node tests/run.js [이름 일부] [--update]` (`npm test`와 같음, npm 설치는 필요 없음).
- 브라우저: 저장소 루트에서 `python -m http.server` → `http://localhost:8000/tests/index.html` (`?filter=save`로 일부만).
- 게임 실행: 저장소 루트에서 `python -m http.server` → `http://localhost:8000/`. 콘솔 `__lab.game`(localhost만).
- 헤드리스 확인: 크롬 `--headless=new --virtual-time-budget=10000 --dump-dom "http://127.0.0.1:8000/?loop=timeout"` → `<body data-scene="Title">`.
  `?loop=timeout`(localhost만)은 Phaser 루프를 setTimeout으로 — 헤드리스는 requestAnimationFrame이 거의 안 돌아서. `--screenshot`도 같은 주소로.
- 문구 · 글꼴 검사(Node 전용): `tests/texts.test.js`(키 누락 · 코드 속 한국어 문구), `tests/font.test.js`(ko.json 글자 ⊂ 글꼴).
- 새 테스트 파일은 `tests/all.js`에 한 줄. 러너 `tests/lib/runner.js`(describe / it / expect), JSON 읽기 `tests/lib/load.js`, 스냅샷 비교 `tests/lib/snapshot.js`.
- 개발 도구: `python -m unittest discover -s dev/tests -t dev` (저장소 루트에서).
- 전투 결과가 바뀌는 변경은 회귀 스냅샷 차이를 확인하고 커밋 (스냅샷은 전투가 생기는 단계에서 추가).

## 단계 상태
| 단계 | 내용 | 상태 |
|---|---|---|
| 0 | 재사용 부품 가져오기 (REUSED.md) | ✅ |
| 1 | 뼈대: index.html, Boot → Title, 가로 화면 안내, i18n, 에셋 로더, Pages 배포 | ✅ |
| 2 | 전투 최소판 | |
| 3 | 무기 태그 시스템 | |
| 4 | 효과 처리기 · 상태 이상 | |
| 5 | 장신구 | |
| 6 | 런 구조 | |
| 7 | 저장 · 해금 | |
| 8 | 데브툴 (에셋 파이프라인 · 데이터 편집) | |
| 9 | 다듬기 | |

## 알아 둘 것
- 글꼴 `assets/fonts/Pretendard-*.subset.woff2`는 Pretendard 공식 서브셋(상용 한글 2,780자 + 영문). `tests/font.test.js`가 ko.json 글자가 다 있는지 검사 —
  실패하면 그 글자를 바꾸거나 전체 글꼴로 교체.
- GitHub Pages: main 브랜치 루트를 그대로 배포(`.nojekyll`). `dev/` 파이썬 코드도 주소로 보이지만 실행은 안 되고 비밀 값은 `.gitignore`.
  배포 주소 https://rbalsxzcv.github.io/MyLittleLabyrinth/ — push하면 1~2분 뒤 반영. 모든 경로는 상대 경로(`assetUrl`)라 하위 주소에서도 동작.
- RMBG-2.0 배경 제거 모델은 비상업 라이선스 (`dev/README.md`).
