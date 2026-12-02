# MyLittleLabyrinth 개발 도구 (로컬 전용)

내 컴퓨터에서만 실행하는 관리 도구예요. 지금은 **0단계 뼈대**라서 ComfyUI 연결 확인과 설정 저장만 돼요.
에셋 요청 목록(`tools/asset-requests.json`) · 생성 · 배경 제거 · 미리보기 · 승인 · 게임 데이터 편집 화면은 **8단계**에서 만들어요.

> 개발 도구는 `127.0.0.1`(내 컴퓨터)에서만 열려요. 게임 화면이 쓰지 않아요.
> 원본: MylittleGachaGame `dev/` — 가져온 파일과 바꾼 점은 저장소 루트 `REUSED.md`.

---

## 1. 처음 한 번만: 설치

### 1-1. Python 설치
[python.org](https://www.python.org/downloads/)에서 Python 3.11 이상을 설치해요. 설치 화면에서 **"Add python.exe to PATH"를 꼭 체크**하세요.

### 1-2. 가상환경(venv) 만들기
가상환경은 이 프로젝트 전용 파이썬 패키지 상자예요. VS Code 터미널(PowerShell)에서 저장소 폴더를 열고:

```powershell
cd dev
py -m venv .venv              # 가상환경 만들기 (dev/.venv, git에는 안 올라감)
.venv\Scripts\Activate.ps1    # 가상환경 켜기 → 줄 앞에 (.venv)가 보이면 성공
pip install -r requirements.txt
```

`Activate.ps1`에서 "스크립트를 실행할 수 없습니다" 오류가 나면 한 번 실행한 뒤 다시 켜세요:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

### 1-3. (선택) BRIA RMBG 배경 제거
설치하지 않아도 **간단 모드**(단색 배경 지우기)로 동작해요. 섬세한 가장자리까지 지우려면 설치하세요 (용량 수 GB).

```powershell
pip install -r requirements-rmbg.txt
```

- 기본 모델은 [briaai/RMBG-2.0](https://huggingface.co/briaai/RMBG-2.0)이에요. Hugging Face 모델 페이지에서 라이선스에 동의한 뒤 [토큰](https://huggingface.co/settings/tokens)을 `dev/.env`의 `HF_TOKEN`에 넣어요.
- ⚠ RMBG는 **비상업 라이선스**예요. 게임을 상업적으로 내려면 BRIA와 별도 계약이 필요하거나 다른 배경 제거 방법을 써야 해요.
- 2.0이 잘 안 되면 `dev/.env`에 `LAB_RMBG_MODEL=briaai/RMBG-1.4`를 넣어 보세요.

### 1-4. ComfyUI 준비
그림은 내 PC의 [ComfyUI](https://github.com/comfyanonymous/ComfyUI)로 그려요.
1. ComfyUI를 설치하고 모델 파일을 넣어요.
   - **체크포인트 한 파일** (SDXL, SD1.5 등): `ComfyUI/models/checkpoints/` — 애니메이션풍 SDXL 계열 추천.
   - **따로 나뉜 파일** (확산 모델 + 텍스트 인코더 + VAE): `models/diffusion_models/`, `models/text_encoders/`, `models/vae/`. 설정의 `loader`를 `"split"`으로.
2. ComfyUI를 실행해요. 기본 주소는 `http://127.0.0.1:8188`.
3. 개발 도구가 기본 워크플로(모델 → LoRA → 프롬프트/네거티브 → KSampler → 저장)를 직접 만들어 보내서 ComfyUI에서 따로 워크플로를 만들 필요가 없어요.

## 2. 실행하기 (매번)

```powershell
cd dev
.venv\Scripts\Activate.ps1
python server.py
```

브라우저에서 `http://127.0.0.1:5050`이 열려요. 끄려면 터미널에서 `Ctrl + C`.

지금 확인할 수 있는 주소:

| 주소 | 내용 |
|---|---|
| `/api/settings` | 지금 설정 (ComfyUI 주소 · 모델 · 스텝 · LoRA) |
| `/api/comfy/check` | ComfyUI 연결 확인 + 모델 파일 · 샘플러 목록 |
| `/api/cutout/status` | 배경 제거 상태 (RMBG / 간단 모드) |

설정을 바꾸려면 8단계 화면이 생기기 전까지는 `dev/settings.json`을 직접 고치거나(형식은 `tinydev/settings.py`의 `DEFAULTS`)
`PUT /api/settings`에 JSON을 보내요(헤더 `X-Lab-Dev: 1` 필요).

## 3. 파일

| 파일 | 내용 | git |
|---|---|---|
| `server.py` | 실행 파일 (127.0.0.1 고정) | O |
| `tinydev/comfy.py` | ComfyUI HTTP API (워크플로 만들기 · 보내기 · 결과 받기 · 중단) | O |
| `tinydev/cutout.py`, `images.py` | 배경 제거 · Pillow 도우미 | O |
| `tinydev/settings.py` | 설정 기본값 · 범위 정리 · 저장 | O |
| `tinydev/api.py` | Flask 서버 (보안 검사 · 오류 응답 · 설정 API) | O |
| `settings.json` | 이 PC의 ComfyUI 주소 · 모델 파일 | **X** |
| `.env` | HF 토큰 등 비밀 값 | **X** |
| `history/` | 생성 시도 기록 (8단계) | **X** |

## 4. 테스트

```powershell
python -m unittest discover -s dev/tests -t dev     # 저장소 루트에서. comfy 테스트는 표준 라이브러리만 씀
```

## 5. 문제 해결
- **ComfyUI에 연결할 수 없어요**: ComfyUI가 켜져 있는지, 주소(기본 `http://127.0.0.1:8188`)가 맞는지 확인해요.
- **ComfyUI "Value not in list"**: `/api/comfy/check`의 목록에 있는 모델 파일 · 샘플러 이름을 설정에 넣어요.
- **403 Forbidden**: `127.0.0.1` 또는 `localhost`로 접속했는지, 바꾸는 요청에 `X-Lab-Dev: 1` 헤더가 있는지 확인해요.
