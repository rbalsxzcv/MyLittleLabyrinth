"""JSON 파일 읽기/쓰기 + id 검사.

asset-requests.json · manifest.json · data/*.json 편집(8단계)이 모두 이 함수로 읽고 씀.
"""
import json
import os
import re
import tempfile
from pathlib import Path

ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,64}$")


def valid_id(value):
    return isinstance(value, str) and bool(ID_RE.match(value))


class JsonError(Exception):
    pass


def read_json(path, default=None):
    path = Path(path)
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        raise JsonError(f"{path.name}: JSON 문법 오류 ({e.lineno}행 {e.colno}열) {e.msg}") from e


def dumps(obj):
    return json.dumps(obj, ensure_ascii=False, indent=2) + "\n"


def write_json(path, obj):
    """원자적 저장: 임시 파일에 쓴 뒤 교체 → 저장 중 꺼져도 파일이 깨지지 않음"""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=path.parent, suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as f:
            f.write(dumps(obj))
        os.replace(tmp, path)
    except BaseException:
        if os.path.exists(tmp):
            os.remove(tmp)
        raise
