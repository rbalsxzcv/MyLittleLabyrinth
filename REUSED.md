# 기존 프로젝트에서 가져온 파일

원본: `MylittleGachaGame` (같은 상위 폴더, 커밋 `3bf817c`). 원본은 읽기 전용 — 복사만 했고 원본 파일은 바꾸지 않았음.
이 저장소는 원본 없이 혼자 동작함 (`../MylittleGachaGame/...` import 없음).

가져온 날짜: **2026-12-02** (0단계). 이후 단계에서 더 가져오면 아래 표에 줄을 추가.

## 1. 그대로 복사

| 새 경로 | 원본 경로 | 바꾼 점 |
|---|---|---|
| `src/systems/rng.js` | `js/core/rng.js` | 없음 |
| `tests/lib/runner.js` | `tests/lib/runner.js` | 없음 |
| `tests/lib/load.js` | `tests/lib/load.js` | 첫 줄 주석의 예시 경로만 |
| `js/vendor/phaser.min.js` | `js/vendor/phaser.min.js` | 없음 (Phaser 3.90.0, MIT) |
| `assets/fonts/Pretendard-Bold.subset.woff2`, `Pretendard-ExtraBold.subset.woff2`, `OFL.txt` | `assets/fonts/` | 없음 (Pretendard 1.3.9 서브셋, SIL OFL 1.1). ⚠ 서브셋 글자 범위는 1단계에서 확인 |
| `src/fx/textures.js` | `js/fx/textures.js` | 가챠 카드 뒷면 텍스처 `fx-card-back` 삭제, 주석 정리 |
| `dev/tinydev/cutout.py` | `dev/tinydev/cutout.py` | 주석의 "캐릭터" → "적 · 무기"만 |
| `dev/tinydev/timeutil.py` | `dev/tinydev/timeutil.py` | 없음 |
| `dev/requirements-rmbg.txt` | `dev/requirements-rmbg.txt` | 없음 |

## 2. 고쳐서 복사

| 새 경로 | 원본 경로 | 바꾼 점 |
|---|---|---|
| `src/systems/events.js` | `js/core/events.js` | 테스트 · 새 런용 `clear(name?)` 추가 |
| `src/systems/aliases.js` | `js/core/aliases.js` | `resolverOf` · `validateAliases` 유지, `remapKeys` 내보냄, `remapList`(덱처럼 중복 유지 옵션) 추가. 가챠 칸(owned · teams · stages · shop …)을 직접 다루던 `remapSaveIds` · `growthScore` 삭제 → 게임이 넘기는 규칙 목록 `{kind, path, mode: list/keys/value, merge}`으로 옮기는 범용 함수로 새로 씀 |
| `src/systems/save.js` | `js/core/save.js` | 범용 부품만: `int` · `isoString` · `idList`(id 정규식은 인자) + `idSeq`(덱용), 영역 등록(`createSlices`), 마이그레이션 실행기(`migrate(raw, migrations, env)` — `beforeMigrate` 훅, 보고 값 범용 합산, 버전 칸 자동 갱신) + `checkMigrations`, UTF-8 base64 세이브 코드(`encodeCode` / `decodeCode`, 접두사 · 모양 검사 인자, 오류는 i18n 키). 가챠 세이브 모양 · v1 경로 · `config.js` · `data.js` · `time.js` import 삭제 |
| `src/systems/saveStore.js` | `js/core/save.js` `loadSave` · `writeSave` · `clearSave` · `parseCode` + `js/main.js` 114–165줄(디바운스 commit/flush/reset/replace, pagehide · visibilitychange) | `createSaveStore({key, version, migrations, create, sanitize, …})` 하나로 묶음. storage · 타이머 주입(Node 테스트), 깨진 세이브 `_corrupt` 백업 유지, 저장 실패는 `onWriteError` 콜백(원본은 토스트 직접 호출), 가챠 전용 `ensureDefaultMemories` · `syncKnownIds` 삭제 |
| `src/fx/phaserHost.js` | `js/fx/phaserHost.js` | 이 게임은 Phaser가 화면 전체라서 HTML 위 오버레이 구조(`#fx-layer`, `getGame`, `runScene`, 루프 재우기) · `loadPhaser` · `cssColor` · `rarityColor` 삭제. `FONT` · `assetUrl` · `loadFonts` · `prefersReducedMotion` · `fxQuality` · `hexToInt` 유지, `FX_W/H` → `GAME_W/H` |
| `src/fx/theme.js` | `js/fx/battleTheme.js` | 가져온 연출 파일이 쓰는 공용 키만 남긴 새 파일. 파티 전투 배치(`area` · `card` · `queue` · `info` · `ult` · `wave` · `death`) 삭제, `ult` → `flash`, `wave.bandH/bandHold` → `band.h/hold`, `skill.absorb` → `absorb`. 1인칭 배치는 2단계에서 추가 |
| `src/fx/motion.js` | `js/fx/motion.js` | import를 `./theme.js`로, 주석만 |
| `src/fx/numberFont.js` | `js/fx/numberFont.js` | import를 `./theme.js`로, 글리프 `만 억` 삭제 · `- % x /` 추가 |
| `src/fx/battleFx.js` | `js/fx/battleFx.js` | `battleChoreo.js`(→ `config.js`) import 끊고 `floatOffset` · `formatNum`을 파일 안으로(숫자는 쉼표만, 만/억 없음), theme 키 이름 변경 반영 |
| `src/fx/icons.js` | `js/fx/icons.js` | 그리는 방식 · PNG 덮어쓰기 유지. 가챠 전용(역할 · 능력치 · 소환수 · 변신 · AUTO) 삭제, 덱빌더 상태 이름으로 정리(`vulnerable` · `weak` · `strength` · `bleed` · `hp` · `cycle`), `statIcon` · `actionIcon` · `tokenIcon` 삭제, 테스트용 `missingIconDraws` 추가 |
| `src/fx/TargetArrow.js` | `js/fx/TargetArrow.js` | `TargetArrow` 클래스만 (파티용 `IntentArrows` 삭제), 장면 종료 때 `update` 구독 해제 추가 |
| `tests/lib/snapshot.js` | `tests/lib/snapshot.js` | `diffSnapshot`만 남기고 시드 목록을 인자로. 가챠 스냅샷 계산(`computeSnapshot` · `withExtras`)과 import 삭제 |
| `tests/run.js` | `tests/run.js` | 전역 `__tgSnapshot` → `__labSnapshot` |
| `tests/index.html` | `tests/index.html` | 제목, 전역 이름, 개발 도구 서버 POST 삭제(스냅샷은 내려받기만) |
| `dev/tinydev/comfy.py` + `comfy_workflow.py` | `dev/tinydev/comfy.py` | `genai.GenError` → 새 `errors.py`, 저장 접두사 `tinygacha` → `labyrinth`, `tg_hires_` → `lab_hires_`, `generate(…, size=)`(요청 크기 그대로, 8의 배수) 추가. 300줄 제한 때문에 워크플로 만들기(`_loaders` ~ `build_hires_workflow`)를 `comfy_workflow.py`로 나누고 comfy.py가 다시 내보냄 |
| `dev/tinydev/images.py` | `dev/tinydev/images.py` | 캐릭터 검사 `figure_check` 삭제 |
| `dev/tinydev/config.py` | `dev/tinydev/config.py` | 새로 씀: 경로(ROOT/DEV/HISTORY/ASSETS/DATA/REQUESTS) · 포트 · RMBG · 가장자리 값만. Vertex · 작업 공간 · 배너 크기 삭제, 환경 변수 `TG_*` → `LAB_*` |
| `dev/tinydev/store.py` | `dev/tinydev/store.py` | JSON 도우미(`valid_id` · `read_json` · `dumps` · `write_json` 원자적 저장)만. 작업 공간 · 목록 파일 · id 발급 삭제, 쓰기 실패 시 임시 파일 정리 추가 |
| `dev/tinydev/settings.py` | `dev/tinydev/settings.py` | `comfy` 설정만 (AI 스위치 · 테마 · 글 모델 · 추억 하이레스/img2img 삭제), LoRA 프로필 설명을 이 게임 에셋 종류로 |
| `dev/tinydev/api.py` | `dev/tinydev/api.py` 1–90줄 · 설정 · ComfyUI 확인 라우트 | 보안 검사(Host · 변경 요청 헤더 `X-Tiny-Dev` → `X-Lab-Dev`) · no-store · 오류 응답만 남긴 뼈대 + `/api/settings` · `/api/comfy/check`(GET도 허용) · `/api/cutout/status` |
| `dev/server.py` | `dev/server.py` | `genai` · 작업 공간 만들기 삭제, `TG_NO_BROWSER` → `LAB_NO_BROWSER` |
| `dev/requirements.txt`, `dev/.env.example`, `dev/README.md` | 같은 경로 | `google-genai` · Vertex 설정 삭제, README는 설치 · ComfyUI · 실행만 |

### 1단계에서 추가 (2026-12-02)

| 새 경로 | 원본 경로 | 바꾼 점 |
|---|---|---|
| `src/util/fullscreen.js` | `js/core/stage.js` `isFullscreen` ~ `toggleFullscreen` | 전체 화면 함수만 (화면 맞춤 `initStage`는 Phaser Scale.FIT이 대신), 로그 이름만 |
| `style.css` `#rotate-overlay` · `.rotate-phone` | `style.css` 1018–1050줄 | 표시 조건을 `(orientation: portrait) and (pointer: coarse)`로(모바일만), 힌트 줄 스타일 · 모션 줄이기 추가 |
| `index.html` 모바일 meta | `index.html` 4–11줄 | 이름 · 색만. 화면 문구는 `data-i18n`으로 (원본은 HTML에 직접) |
| `src/main.js` 회전 후 다시 맞추기 | `js/core/stage.js` `refit` | Phaser `game.scale.refresh()`를 250ms 뒤 한 번 |

### 2단계에서 참고해서 새로 쓴 것 (2026-12-03)

| 새 파일 | 참고한 원본 | 내용 |
|---|---|---|
| `src/ui/Hand.js` | `js/fx/ActionHand.js` | 콜백 계약(canAct · check · needsTarget · aimAt · centerOf · onCommit · onArm), 누름 → 12px 넘으면 끌기 / 탭이면 고르기, 들기 · 흔들기 트윈. N장 부채꼴 · 마우스 올리기 · 위로 끌어 쓰기 · 포인터 id 추적 · `pointerupoutside` · 누르는 자리 고정은 새로 |
| `src/ui/cardFace.js` | `js/fx/ActionHand.js` `handTexture` | 캔버스에 2배로 굽기 · 이름 크기 자동 맞춤 |
| `tests/lib/gameData.js` | `tests/lib/gameData.js` | 실제 data/를 게임 검사 함수로 읽는 방식 (내용은 새로) |
| `tests/lib/autoplay.js`, `tests/battleSnapshot.test.js` | `tests/lib/snapshot.js` `computeSnapshot`, `tests/snapshot.test.js` | 스테이지 × 팀 × 시드 → 시작 덱 × 조우 × 시드 자동 전투 스냅샷 |
| `src/scenes/battle/devAuto.js` | `dev/battle-ui-test.html`의 `?auto=` | 주소 옵션으로 자동 진행 (헤드리스 확인용) |

## 3. 참고만 (복사하지 않음 — 해당 단계에서 새로 작성)

| 원본 | 언제 | 무엇을 참고 |
|---|---|---|
| `js/fx/ActionHand.js` | 2단계 손패 → `src/ui/Hand.js` (위 표) | 콜백 계약(`canAct` · `targetsOf` · `aimAt` · `onArm` · `onCommit` · `centerOf`), 누름 → 12px 넘으면 드래그 조준 / 탭하면 조준 대기, 들어 올림 · 흔들림 트윈, 캔버스에 구운 카드 앞면 + 이름 자동 맞춤. 원본은 2장 고정 · SP · 캐릭터 그림 크롭이라 N장 부채꼴로 새로 씀. 원본의 빈틈(`pointerupoutside` 미처리, 멀티터치 포인터 id 미추적)은 새 코드에서 처리 |
| `js/fx/BattleCard.js` `drawCrop` | 2단계 | 그림 일부를 캔버스에 잘라 그리기 |
| `js/battle/effects/*.js`, `effects/index.js`, `vocab.json`, `engine.js checkRegistry` | 4단계 효과 처리기 | 효과 1개 = 파일 1개 + 등록 + vocab(`params {kind, min, max, default}` + `text` 템플릿) + 테스트, vocab ↔ 등록 일치 검사. 효과 본문은 속도 타임라인 · % 능력치 · 레벨 방어 공식에 묶여 있어 가져오지 않음 |
| `js/battle/engine.js` | — | 가져오지 않음 (속도 타임라인 · SP · 궁극기 파티 전투 — 기획서 0-1 규칙 6) |
| `tests/lib/gameData.js` | 2단계 | 실제 data/를 게임 검사 함수로 읽고 `console.warn`을 모아 경고로 확인하는 방식 |
| `dev/tinydev/jobs.py`, `batch.py`, `dev/web/js/{api,ui,jobPanel,batchWatch,promptStep}.js`, `tabs/batch.js`, `tabs/settings.js`(ComfyUI 부분), `tabs/assets.js openAssetGenerator`, `dev.css` | 8단계 | 시도 기록(시드 · 프롬프트 · 결과 · 거절 이유), 백그라운드 일괄 생성(취소 · 진행 폴링), 승인 / 같은 프롬프트 다시 / 프롬프트 고쳐 다시 / 거절 검수 화면. 승인 받아 둔 목록이며 asset-requests.json 구조에 맞춰 개조해서 가져옴 |

## 4. 가져오지 않음
가챠 · 배너 · 육성 · 돌파 · 추억 · 장비 · 스토리 · 상점 · 우편 · 프로필 관련 전부, `dev/tinydev/` 의 `imaging` · `prompts` · `genai` · `publish` · `validate`(`Report` 클래스 아이디어만) · `review` · `pack` · `profile` 등, 개발 도구 가챠 탭 전부.

### 4단계에서 고친 것 (2026-12-03)

| 파일 | 바꾼 점 |
|---|---|
| `src/fx/icons.js` | `chevron`의 위/아래가 반대로 그려지던 것 고침 (원본도 같음 — buff · debuff · weak · strength 화살표가 거꾸로였음). 자원 아이콘 `bullet` · `mana` 추가 |
| `data/vocab.json` | 원본 `js/battle/vocab.json`의 생각(효과마다 칸 규칙 → 검사 · 개발 도구 폼이 읽음)만 가져와 덱빌더용으로 새로 씀. 파티 전투 항목(stats · targeting · triggers · conditions · modifiers)은 없음 |
