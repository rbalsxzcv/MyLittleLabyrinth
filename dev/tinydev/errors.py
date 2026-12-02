"""개발 도구 공용 오류."""


class GenError(Exception):
    """사용자에게 보여줄 생성 오류 (ComfyUI 연결 · 실행 실패 등)"""
