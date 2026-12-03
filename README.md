# MyLittleLabyrinth (가제: 혼돈의 미궁)

1인칭 로그라이트 덱빌더 웹 게임이에요. 두 손에 든 무기의 **태그**가 쓸 수 있는 카드를 정하고, 12층 갈림길 미궁을 내려가 보스를 쓰러뜨리는 게 목표예요.

- **플레이:** https://rbalsxzcv.github.io/MyLittleLabyrinth/ (가로 화면)
- **만든 방식:** 빌드 도구와 npm 설치 없이 `index.html` + ES 모듈 + Phaser 3.90 (`js/vendor/phaser.min.js`)
- **기획 원문:** [GAME_PLAN_PROMPT.md](GAME_PLAN_PROMPT.md) · **작업 규칙:** [CLAUDE.md](CLAUDE.md) · **다른 프로젝트에서 가져온 부품:** [REUSED.md](REUSED.md)

## 진행 상태

| 단계 | 내용 | 상태 |
|---|---|---|
| 0–1 | 재사용 부품, 뼈대 (타이틀 · i18n · 에셋 로더 · Pages 배포) | ✅ |
| 2–5 | 전투 · 무기 태그와 봉인 · 효과와 상태 이상 · 장신구 10종 | ✅ |
| 6 | 런 구조: 시작 장비 3종 · 12층 맵 · 보상 · 무기 가방 · 휴식 · 상점 · 보물 · 이벤트 5종 · 보스 · 결과 | ✅ |
| 7 | 저장 · 해금 (지금은 새로고침하면 진행 중인 런이 사라져요) | |
| 8 | 개발 도구: 에셋 생성 파이프라인 · 데이터 편집 화면 | |
| 9 | 다듬기 | |

그림은 아직 없어서 카드 · 적 · 배경 자리에 **대체 도형**(X 표시 + 에셋 id)이 보여요. 8단계 개발 도구로 채울 예정이에요.

---

## 1. 내 컴퓨터에서 게임 실행하기

ES 모듈은 파일을 더블클릭(`file://`)해서는 열리지 않아요. 간단한 웹 서버를 켜야 해요. 파이썬만 있으면 돼요.

```powershell
# 저장소 폴더(MyLittleLabyrinth)에서
python -m http.server
```

브라우저에서 http://localhost:8000/ 을 열어요. 끄려면 터미널에서 `Ctrl + C`.

> 코드를 고친 뒤 화면이 그대로면 `Ctrl + Shift + R`(강력 새로고침)을 눌러요. 브라우저가 예전 JS 파일을 기억하고 있을 수 있어요.

## 2. 개발용 바로가기: 원하는 화면 바로 불러오기

`localhost` · `127.0.0.1`에서 열었을 때만 동작해요. 배포 주소에서는 무시돼요.
주소 뒤에 붙이면 타이틀을 건너뛰고 그 화면부터 열려요.

| 주소 (http://localhost:8000/ 뒤에) | 열리는 화면 |
|---|---|
| `?scene=starter` | 시작 장비 고르기 |
| `?scene=map&seed=3` | 새 런의 맵 (`&starter=swordsman \| gunslinger \| caster`) |
| `?scene=map&seed=3&walk=3` | 런을 자동으로 방 3개만큼 진행 (`walk=all` = 끝까지, 오래 걸려요) |
| `?scene=map&open=deck` / `&open=loadout` | 맵에서 덱 보기 창 / 무기 교체 화면 |
| `?scene=room&room=shop` | 상점 (`rest` 휴식 · `treasure` 보물 · `battle` · `elite` · `boss` 전투) |
| `?scene=room&room=elite&win=1` | 정예를 이긴 뒤 보상 화면 |
| `?scene=room&room=boss&win=1` | 런 클리어 결과 화면 |
| `?scene=room&room=event&event=wandering_smith` | 그 이벤트 (`rusted_armory` · `whispering_mirror` · `clear_spring` · `gambling_skeleton`) |
| `…&event=wandering_smith&choose=borrow` | 선택지를 고른 다음 화면 (덱 카드 고르기 창) |
| `?scene=battle&seed=5&starter=caster` | 시험 전투 (`&hands=dagger,pistol` 왼손,오른손 · `&acc=whetstone,hourglass` 장신구) |
| `?scene=battle&auto=all` | 시험 전투를 자동으로 끝까지 |
| `?scene=loadout&open=picker` | 시험 장비 화면 + 장신구 고르기 창 |

- `seed`가 같으면 맵 · 조우 · 보상 · 상점 재고가 매번 같아요. 버그를 다시 볼 때 시드를 적어 두세요.
- 브라우저 콘솔(F12)에서 `__lab.game`(Phaser 게임) · `__lab.battle`(전투 상태) · `__lab.scene`(전투 화면)을 볼 수 있어요.
- id 목록은 `data/*.json`에 있어요 (이벤트 `data/events.json`, 장신구 `data/accessories.json`, 무기 `data/weapons.json`).

## 3. 테스트

| 무엇 | 명령 / 주소 |
|---|---|
| 게임 로직 전체 (Node 18 이상) | `node tests/run.js` → `PASS — 통과 N / 실패 0` |
| 일부만 | `node tests/run.js shop` (테스트 이름 일부) |
| 같은 테스트를 브라우저에서 | 서버를 켜고 http://localhost:8000/tests/index.html |
| 개발 도구 (파이썬) | `python -m unittest discover -s dev/tests -t dev` |

**회귀 스냅샷:** 전투 결과(`tests/snapshots/battle.json`)와 런 전체 자동 진행 결과(`tests/snapshots/run.json`)를 저장해 두고 비교해요.
카드 · 적 · 보상 수치를 바꾸면 이 테스트가 실패하면서 바뀐 줄을 보여 줘요. 의도한 변경이면 `node tests/run.js --update`로 두 파일을 갱신하고 같이 커밋해요.

---

## 4. 개발 도구 (dev/, 파이썬 · 내 컴퓨터 전용)

그림 에셋을 만들고(ComfyUI) 배경을 지우고 게임 데이터를 고치는 **관리 도구**예요. 게임과는 따로 실행해요.
`127.0.0.1`에서만 열리고 같은 와이파이의 다른 기기나 인터넷에서는 접속할 수 없어요.

> **지금은 0단계 뼈대**예요. ComfyUI 연결 확인 · 배경 제거 상태 · 설정 저장만 돼요.
> 에셋 요청 목록 · 그림 생성 · 미리보기 · 승인 · 데이터 편집 화면은 8단계에서 만들어요.

### 4-1. 처음 한 번만: 설치

1. **Python 3.11 이상**을 [python.org](https://www.python.org/downloads/)에서 설치해요. 설치 화면에서 **"Add python.exe to PATH"** 를 꼭 체크하세요.
2. VS Code 터미널(PowerShell)에서 저장소 폴더를 열고 **가상환경**(이 프로젝트 전용 패키지 상자)을 만들어요.

   ```powershell
   cd dev
   py -m venv .venv               # dev/.venv 생성 (git에는 안 올라감)
   .venv\Scripts\Activate.ps1     # 켜기 → 줄 앞에 (.venv)가 보이면 성공
   pip install -r requirements.txt
   ```

   "스크립트를 실행할 수 없습니다" 오류가 나면 `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`를 한 번 실행하고 다시 켜요.
3. (선택) 섬세한 **배경 제거**(RMBG)를 쓰려면 `pip install -r requirements-rmbg.txt` (용량 수 GB).
   설치하지 않아도 단색 배경을 지우는 간단 모드로 동작해요. RMBG-2.0은 **비상업 라이선스**예요 (자세히는 [dev/README.md](dev/README.md)).
4. (그림을 그리려면) **ComfyUI**를 설치하고 모델 파일을 넣어 실행해 둬요. 기본 주소는 `http://127.0.0.1:8188`.

### 4-2. 실행하기 (매번)

```powershell
cd dev
.venv\Scripts\Activate.ps1
python server.py
```

가상환경을 켜지 않고 저장소 폴더에서 한 줄로 실행해도 돼요.

```powershell
dev\.venv\Scripts\python dev\server.py
```

실행하면 1초 뒤 브라우저에 **http://127.0.0.1:5050** 이 자동으로 열려요. 끄려면 터미널에서 `Ctrl + C`.

- 브라우저가 열리지 않으면 주소를 직접 입력해요.
- 자동으로 열리는 게 싫으면 실행 전에 `$env:LAB_NO_BROWSER = "1"`.
- 5050번을 다른 프로그램이 쓰고 있으면 `$env:LAB_DEV_PORT = "5051"`처럼 바꿔요 (`dev/.env`에 `LAB_DEV_PORT=5051`로 적어 둬도 돼요).

### 4-3. 열어서 확인하기

첫 화면에 아래 주소가 링크로 나와요.

| 주소 | 내용 |
|---|---|
| http://127.0.0.1:5050/api/settings | 지금 설정 (ComfyUI 주소 · 모델 · 스텝 · LoRA) |
| http://127.0.0.1:5050/api/comfy/check | ComfyUI 연결 확인 + 모델 파일 · 샘플러 목록 |
| http://127.0.0.1:5050/api/cutout/status | 배경 제거 상태 (RMBG / 간단 모드) |

### 4-4. 개발 도구가 읽는 설정 파일

이 파일들은 PC마다 달라서 **git에 올라가지 않아요** (`.gitignore`). 없으면 기본값으로 동작해요.

| 파일 | 내용 | 만드는 법 |
|---|---|---|
| `dev/settings.json` | ComfyUI 주소 · 모델 파일 이름 · 스텝 · LoRA | 직접 만들거나 `PUT /api/settings`로 저장 (형식 = `dev/tinydev/settings.py`의 `DEFAULTS`) |
| `dev/.env` | 비밀 값과 환경 변수 (`HF_TOKEN`, `LAB_RMBG_MODEL`, `LAB_DEV_PORT`) | 메모장으로 `이름=값` 한 줄씩 |

개발 도구가 읽고 쓰는 게임 쪽 파일은 `data/*.json`(게임 데이터), `assets/`(승인한 그림 + `manifest.json`), `tools/asset-requests.json`(필요한 그림 목록)이에요.
게임은 `assets/manifest.json`에 있는 그림을 불러오고, 없으면 대체 도형을 그려요.

### 4-5. 문제 해결

- **ComfyUI에 연결할 수 없어요:** ComfyUI가 켜져 있는지, `/api/settings`의 주소가 맞는지 확인해요.
- **"Value not in list":** `/api/comfy/check` 목록에 있는 모델 · 샘플러 이름을 설정에 넣어요.
- **403 Forbidden:** `127.0.0.1` 또는 `localhost`로 접속했는지 확인해요. 설정을 바꾸는 요청에는 `X-Lab-Dev: 1` 헤더가 필요해요.
- **`ModuleNotFoundError: flask`:** 가상환경이 꺼져 있어요. `.venv\Scripts\Activate.ps1`를 다시 실행해요.

---

## 5. 폴더

```
index.html  style.css      게임 진입점
src/main.js                Phaser 설정 · 화면 등록
src/scenes/                화면: 타이틀 · 시작 장비 · 맵 · 전투 · 보상 · 상점 · 휴식 · 이벤트 · 결과 · 장비
src/systems/               순수 게임 로직 (전투 · 런 · 효과 · 상태 · 장신구 · 세이브 · 데이터 검사) — 화면과 무관, 시드 난수
src/ui/  src/fx/           화면 부품 · 연출
src/util/                  문구(i18n) · 에셋 로더
data/*.json                게임 데이터 (카드 · 무기 · 장신구 · 적 · 조우 · 이벤트 · 밸런스 수치)
i18n/ko.json               화면에 보이는 모든 문구
assets/                    그림 · 글꼴 · manifest.json
dev/                       개발 도구 (파이썬, 로컬 전용)
tests/                     테스트 (Node + 브라우저 공용)
```

자주 고치는 곳:

- **수치 조정**(체력 · 에너지 · 골드 · 가격 · 맵 확률): `data/balance.json`
- **카드 · 적 · 이벤트 추가:** `data/*.json` + 문구는 `i18n/ko.json` (방법은 [CLAUDE.md](CLAUDE.md))
- **연출 수치**(크기 · 색 · 시간): `src/fx/theme.js` · `src/fx/runTheme.js`

## 6. 배포

`main` 브랜치를 GitHub에 push하면 GitHub Pages가 1~2분 뒤 자동으로 반영해요 (빌드 단계 없음).
반영이 안 보이면 페이지 캐시(최대 10분) 때문일 수 있으니 강력 새로고침을 해요.

```powershell
git add -A
git commit -m "무엇을 바꿨는지"
git push
```
