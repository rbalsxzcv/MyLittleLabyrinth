"""ComfyUI 연결 (내 PC에서 실행 중인 ComfyUI의 HTTP API 사용).

흐름: POST /prompt (워크플로 전송) → GET /history/<id> 로 완료 확인 → GET /view 로 그림 받기
기본 워크플로(텍스트 → 이미지)를 내장하고 있어서 ComfyUI 쪽에서 따로 만들 필요가 없습니다.
필요한 것: ComfyUI 실행 + 모델 파일.
  - 'checkpoint' 방식: models/checkpoints 에 체크포인트 하나 (SDXL/SD1.5 등, 모델+CLIP+VAE가 한 파일)
  - 'split' 방식: models/diffusion_models(또는 unet) + models/text_encoders(또는 clip) + models/vae 에 따로 나뉜 파일
    (예: Anima / Anima Turbo, Flux, Qwen-Image 같은 확산 모델)
LoRA: models/loras 의 파일을 모델 불러오기 뒤에 LoraLoader 노드로 줄줄이 연결 (여러 개 가능)
"""
import json
import random
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

from .errors import GenError
from .comfy_workflow import (  # noqa: F401 — 워크플로 만들기는 comfy_workflow.py, 여기서 다시 내보냄
    active_loras,
    build_hires_workflow,
    build_workflow,
    missing_model,
    model_label,
)


class ConnectError(GenError):
    """ComfyUI에 아예 연결이 안 됨 (일괄 생성은 바로 멈춤)"""


class Cancelled(GenError):
    """개발자가 중단함"""


# 시간 제한 없음: ComfyUI 대기열에 작업이 남아 있는 동안은 계속 기다림 (느린 PC · 큰 모델은 10분 넘게 걸리기도 함)
# 작업이 대기열 · 기록 어디에도 없으면(ComfyUI를 다시 켰거나 대기열에서 지움) 오류. 연결이 끊기면 ConnectError
QUEUE_CHECK_SEC = 10

# 비율 → (가로, 세로). 8의 배수, SDXL은 약 100만 픽셀, SD1.5는 512 기준
SIZES = {
    "sdxl": {"3:4": (896, 1152), "16:9": (1344, 768), "1:1": (1024, 1024), "3:2": (1216, 832), "2:3": (832, 1216)},
    "sd15": {"3:4": (576, 768), "16:9": (768, 432), "1:1": (512, 512), "3:2": (768, 512), "2:3": (512, 768)},
}


def _request(url, data=None, timeout=15):
    req = urllib.request.Request(url, data=json.dumps(data).encode("utf-8") if data is not None else None)
    if data is not None:
        req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return resp.read()
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", "replace")
        raise GenError(f"ComfyUI 오류 (HTTP {e.code}): {_explain(body)}") from e
    except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
        raise ConnectError(f"ComfyUI에 연결할 수 없어요 ({url}). ComfyUI가 켜져 있는지, 설정의 주소가 맞는지 확인해 주세요. [{e}]") from e


def _explain(body):
    """ComfyUI 오류 응답을 읽기 쉽게"""
    try:
        j = json.loads(body)
    except json.JSONDecodeError:
        return body[:500]
    parts = []
    err = j.get("error")
    if isinstance(err, dict):
        parts.append(err.get("message", ""))
        if err.get("details"):
            parts.append(str(err["details"]))
    elif err:
        parts.append(str(err))
    for node_id, ne in (j.get("node_errors") or {}).items():
        for e in ne.get("errors", []):
            parts.append(f"[노드 {node_id} {ne.get('class_type', '')}] {e.get('message', '')}: {e.get('details', '')}")
    return " / ".join(p for p in parts if p)[:800] or body[:500]


def _json(url, data=None, timeout=15):
    return json.loads(_request(url, data, timeout).decode("utf-8"))


def _choices(info, node, field):
    """object_info에서 선택지 목록 꺼내기 (ComfyUI 버전별 형식 모두 지원)"""
    try:
        spec = info[node]["input"]["required"][field]
    except (KeyError, TypeError):
        return []
    first = spec[0] if isinstance(spec, list) and spec else None
    if isinstance(first, list):  # 예전 형식: [[선택지...], {...}]
        return first
    if first == "COMBO" and len(spec) > 1 and isinstance(spec[1], dict):  # 새 형식
        return spec[1].get("options", [])
    return []


def _node_info(base, node):
    """노드 정보 (없는 노드면 빈 dict)"""
    try:
        return _json(f"{base}/object_info/{node}", timeout=10)
    except GenError:
        return {}


def check(cfg):
    """연결 확인 + 모델 파일/샘플러 목록"""
    base = cfg["url"]
    stats = _json(f"{base}/system_stats", timeout=5)
    info = {n: _node_info(base, n) for n in ("CheckpointLoaderSimple", "UNETLoader", "CLIPLoader", "VAELoader", "KSampler", "LoraLoader")}
    devices = [d.get("name", "") for d in stats.get("devices", [])]
    return {
        "ok": True,
        "version": (stats.get("system") or {}).get("comfyui_version", ""),
        "devices": devices,
        "checkpoints": _choices(info["CheckpointLoaderSimple"], "CheckpointLoaderSimple", "ckpt_name"),
        "unets": _choices(info["UNETLoader"], "UNETLoader", "unet_name"),
        "weightDtypes": _choices(info["UNETLoader"], "UNETLoader", "weight_dtype"),
        "clips": _choices(info["CLIPLoader"], "CLIPLoader", "clip_name"),
        "clipTypes": _choices(info["CLIPLoader"], "CLIPLoader", "type"),
        "vaes": _choices(info["VAELoader"], "VAELoader", "vae_name"),
        "loras": _choices(info["LoraLoader"], "LoraLoader", "lora_name"),
        "samplers": _choices(info["KSampler"], "KSampler", "sampler_name"),
        "schedulers": _choices(info["KSampler"], "KSampler", "scheduler"),
    }


def upload_image(cfg, png_bytes, name):
    """그림을 ComfyUI input 폴더에 올림 (img2img 시작 그림) → ComfyUI 안의 이름"""
    boundary = uuid.uuid4().hex
    body = (
        f"--{boundary}\r\nContent-Disposition: form-data; name=\"image\"; filename=\"{name}\"\r\nContent-Type: image/png\r\n\r\n".encode()
        + png_bytes
        + f"\r\n--{boundary}\r\nContent-Disposition: form-data; name=\"overwrite\"\r\n\r\ntrue\r\n--{boundary}--\r\n".encode()
    )
    req = urllib.request.Request(f"{cfg['url']}/upload/image", data=body, headers={"Content-Type": f"multipart/form-data; boundary={boundary}"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=30) as res:
            out = json.loads(res.read().decode("utf-8"))
    except (urllib.error.URLError, OSError, ValueError) as e:
        raise GenError(f"ComfyUI에 시작 그림을 올리지 못했어요: {e}") from e
    sub = out.get("subfolder") or ""
    return f"{sub}/{out['name']}" if sub else out["name"]


def _in_queue(base, prompt_id):
    """작업이 아직 ComfyUI 대기열(실행 중 · 대기 중)에 있는지"""
    q = _json(f"{base}/queue")
    return any(isinstance(item, list) and len(item) > 1 and item[1] == prompt_id for key in ("queue_running", "queue_pending") for item in q.get(key) or [])


def interrupt(cfg, prompt_id):
    """이 프롬프트만 대기열에서 빼고, 그리는 중이면 멈추기 (실패해도 무시)"""
    base = cfg["url"]
    for path, data in (("/queue", {"delete": [prompt_id]}), ("/interrupt", {"prompt_id": prompt_id})):
        try:
            _request(f"{base}{path}", data, timeout=5)
        except GenError:
            pass


def _ready(cfg, cancel):
    if cancel is not None and cancel.is_set():
        raise Cancelled("중단했어요")
    problem = missing_model(cfg)
    if problem:
        raise GenError(problem)


def generate(prompt, negative, aspect_ratio, cfg, cancel=None, loras=(), seed=None, init_image=None, denoise=1.0, size=None):
    """그림 한 장 생성 → (PNG 바이트, seed)
    loras: 이번 그림에 적용할 LoRA 목록 (캐릭터용 / 배경·소품용 프로필에서 고른 것)
    cancel: threading.Event — 켜지면 ComfyUI 작업을 멈추고 Cancelled 발생
    size: (가로, 세로) — 주면 aspect_ratio 대신 이 크기 (asset-requests.json의 size)
    """
    _ready(cfg, cancel)
    if size:  # 에셋 요청의 크기 [가로, 세로] 그대로 (8의 배수로 맞춤)
        width, height = (max(64, int(v) // 8 * 8) for v in size)
    else:
        width, height = SIZES[cfg["resolution"]].get(aspect_ratio, SIZES[cfg["resolution"]]["1:1"])
    seed = int(seed) if seed else random.randint(1, 2**48)  # 다시 그리기: 기록해 둔 seed 그대로
    workflow = build_workflow(prompt, negative, width, height, seed, cfg, loras, init_image=init_image, denoise=denoise)
    return _run(workflow, cfg, cancel), seed


def refine(prompt, negative, png_bytes, cfg, hires, cancel=None, loras=(), seed=None):
    """하이레스 다듬기: 그린 그림(PNG 바이트) → hires {scale, steps, denoise} img2img 한 번 → (PNG 바이트, seed)"""
    _ready(cfg, cancel)
    seed = int(seed) if seed else random.randint(1, 2**48)
    name = upload_image(cfg, png_bytes, f"lab_hires_{uuid.uuid4().hex[:12]}.png")
    workflow = build_hires_workflow(prompt, negative, name, seed, cfg, loras, scale=hires["scale"], steps=hires["steps"], denoise=hires["denoise"])
    return _run(workflow, cfg, cancel), seed


def _run(workflow, cfg, cancel=None):
    """워크플로 전송 → 끝날 때까지 기다림 → 첫 그림 PNG 바이트"""
    base = cfg["url"]
    sent = _json(f"{base}/prompt", {"prompt": workflow, "client_id": uuid.uuid4().hex})
    if sent.get("node_errors"):
        raise GenError(f"ComfyUI 워크플로 오류: {_explain(json.dumps(sent))}")
    prompt_id = sent.get("prompt_id")
    if not prompt_id:
        raise GenError(f"ComfyUI 응답에 prompt_id가 없어요: {str(sent)[:300]}")

    next_queue_check = time.time() + QUEUE_CHECK_SEC
    gone = False  # 대기열에서 안 보였음 → 기록을 한 번 더 보고(그 사이 끝났을 수 있음) 그래도 없으면 오류
    while True:
        hist = _json(f"{base}/history/{prompt_id}")
        item = hist.get(prompt_id)
        if not item:
            if gone:
                raise GenError("ComfyUI 대기열에서 작업이 사라졌어요 (ComfyUI를 다시 켰거나 대기열에서 지웠나요?) — 다시 생성해 주세요")
            if time.time() >= next_queue_check:
                next_queue_check = time.time() + QUEUE_CHECK_SEC
                gone = not _in_queue(base, prompt_id)
                if gone:
                    continue
        if item:
            status = item.get("status") or {}
            if status.get("status_str") == "error":
                msgs = [m[1].get("exception_message", "") for m in status.get("messages", []) if isinstance(m, list) and len(m) > 1 and isinstance(m[1], dict)]
                raise GenError(f"ComfyUI 실행 오류: {' '.join(msgs)[:600] or '알 수 없음'}")
            for out in (item.get("outputs") or {}).values():
                for image in out.get("images", []):
                    q = urllib.parse.urlencode({"filename": image["filename"], "subfolder": image.get("subfolder", ""), "type": image.get("type", "output")})
                    return _request(f"{base}/view?{q}", timeout=60)
            if status.get("completed"):
                raise GenError("ComfyUI가 끝났지만 그림이 없어요 (SaveImage 노드 확인)")
        if cancel is None:
            time.sleep(1.0)
        elif cancel.wait(1.0):
            interrupt(cfg, prompt_id)
            raise Cancelled("중단했어요 (ComfyUI 작업도 멈췄어요)")
