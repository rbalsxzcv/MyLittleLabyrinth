"""설정: 경로와 환경 변수.

비밀 정보(HF_TOKEN 등)는 코드에 넣지 않고 dev/.env 또는 환경 변수로만 받습니다.
dev/.env 는 .gitignore에 들어 있어 커밋되지 않습니다.
"""
import os
from pathlib import Path

try:
    from dotenv import load_dotenv
except ImportError:  # python-dotenv가 없어도 동작은 하게
    load_dotenv = None

ROOT = Path(__file__).resolve().parents[2]  # 저장소 루트
DEV = ROOT / "dev"
WEB = DEV / "web"
HISTORY = DEV / "history"  # 생성 시도 기록 (gitignore)
ASSETS = ROOT / "assets"  # 승인한 그림 (assets/<category>/<id>.png) + manifest.json
DATA = ROOT / "data"
REQUESTS = ROOT / "tools" / "asset-requests.json"

if load_dotenv:
    load_dotenv(DEV / ".env")


def env(name, default=None):
    value = os.getenv(name)
    return value if value not in (None, "") else default


# 배경 제거 모델 (Hugging Face). RMBG-2.0은 라이선스 동의 + HF 로그인 필요 (비상업 라이선스 — dev/README.md)
RMBG_MODEL = env("LAB_RMBG_MODEL", "briaai/RMBG-2.0")

PORT = int(env("LAB_DEV_PORT", "5050"))

# 배경 제거 후 가장자리 정리
CUTOUT_ERODE_PX = 1  # 배경 제거 마스크를 깎는 정도 (흰 테두리 제거)
CUTOUT_FEATHER_PX = 1  # 마스크 가장자리를 부드럽게 하는 정도
