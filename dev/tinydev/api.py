"""개발 도구 웹 서버 (Flask) — 0단계 뼈대. 반드시 127.0.0.1(내 컴퓨터)에서만 열립니다.

보안
- Host 헤더가 localhost/127.0.0.1이 아니면 거부 (DNS 리바인딩 방지)
- 데이터를 바꾸는 요청(POST/PUT/DELETE)은 'X-Lab-Dev: 1' 헤더가 있어야 함
  → 다른 웹사이트가 몰래 이 서버에 요청을 보내 파일을 바꾸는 것 방지

지금 있는 것: 설정(ComfyUI) 읽기/저장, ComfyUI 연결 확인, 배경 제거 상태.
에셋 요청 목록 · 생성 · 검수 · 승인 · 데이터 편집 탭은 8단계에서 추가 (원본 jobs.py · batch.py · web/ 개조).
"""
from flask import Flask, abort, jsonify, request

from . import comfy, cutout, settings, store
from .errors import GenError

app = Flask(__name__, static_folder=None)
app.json.ensure_ascii = False
app.json.sort_keys = False

ALLOWED_HOSTS = {"localhost", "127.0.0.1"}
DEV_HEADER = "X-Lab-Dev"


# ─────────────────────────────────────────────────────────
# 공통: 보안 검사, 오류 응답
# ─────────────────────────────────────────────────────────
@app.before_request
def guard():
    host = (request.host or "").rsplit(":", 1)[0].strip("[]")
    if host not in ALLOWED_HOSTS:
        abort(403)
    if request.method not in ("GET", "HEAD", "OPTIONS") and request.headers.get(DEV_HEADER) != "1":
        abort(403)


@app.after_request
def no_cache(resp):
    # 개발 중에는 항상 최신 파일을 보도록
    resp.headers["Cache-Control"] = "no-store"
    return resp


@app.errorhandler(GenError)
def on_gen_error(e):
    return jsonify(error=str(e)), 502


@app.errorhandler(ValueError)
def on_value_error(e):
    return jsonify(error=str(e)), 400


@app.errorhandler(FileNotFoundError)
def on_missing(e):
    return jsonify(error=str(e) or "찾을 수 없어요"), 404


@app.errorhandler(store.JsonError)
def on_json_error(e):
    return jsonify(error=str(e)), 409


def body():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ValueError("요청 형식이 잘못됐어요 (JSON 객체 필요)")
    return data


# ─────────────────────────────────────────────────────────
# 화면 (8단계에서 dev/web/ 으로 교체)
# ─────────────────────────────────────────────────────────
INDEX_HTML = """<!doctype html><html lang="ko"><meta charset="utf-8"><title>MyLittleLabyrinth 개발 도구</title>
<body style="font:15px/1.6 sans-serif;margin:32px;max-width:720px">
<h1>MyLittleLabyrinth 개발 도구</h1>
<p>0단계 뼈대예요. 에셋 생성 · 검수 화면은 8단계에서 만들어요.</p>
<ul>
<li><a href="/api/settings">/api/settings</a> — 지금 설정</li>
<li><a href="/api/comfy/check">/api/comfy/check</a> — ComfyUI 연결 확인</li>
<li><a href="/api/cutout/status">/api/cutout/status</a> — 배경 제거 상태</li>
</ul></body></html>"""


@app.get("/")
def index():
    return INDEX_HTML


# ─────────────────────────────────────────────────────────
# 설정 (ComfyUI)
# ─────────────────────────────────────────────────────────
@app.get("/api/settings")
def get_settings():
    return jsonify(settings.load())


@app.put("/api/settings")
def put_settings():
    return jsonify(settings.save(body()))


@app.route("/api/comfy/check", methods=["GET", "POST"])
def comfy_check():
    """ComfyUI 연결 확인 + 체크포인트/샘플러 목록 (POST로 url을 주면 저장 전 주소로 시험)"""
    data = (request.get_json(silent=True) or {}) if request.method == "POST" else {}
    data = data if isinstance(data, dict) else {}
    cfg = dict(settings.load()["comfy"])
    if isinstance(data.get("url"), str) and data["url"].strip():
        cfg["url"] = settings.clean({**settings.load(), "comfy": {**cfg, "url": data["url"]}})["comfy"]["url"]
    try:
        return jsonify({**comfy.check(cfg), "url": cfg["url"]})
    except GenError as e:
        return jsonify(ok=False, url=cfg["url"], error=str(e))


@app.get("/api/cutout/status")
def cutout_status():
    return jsonify(cutout.status())
