"""ComfyUI 워크플로 만들기 (API 형식 dict) — 순수 함수, 네트워크 없음.

노드 번호: 4 / 10–12 = 모델 불러오기, 20번대 = LoRA, 3 = KSampler, 5 = 잠재 이미지, 6/7 = 프롬프트/네거티브,
8 = VAEDecode, 9 = SaveImage, 40번대 = 시작 그림(img2img · 하이레스).
comfy.py에서 나눔 (파일 300줄 제한) — comfy.py가 그대로 다시 내보내므로 부르는 쪽은 comfy.build_workflow 등으로 씀.
"""


def _loaders(cfg):
    """모델 불러오기 노드들 → (노드 dict, model 연결, clip 연결, vae 연결)"""
    if cfg.get("loader") == "split":
        nodes = {
            "10": {"class_type": "UNETLoader", "inputs": {"unet_name": cfg["unet"], "weight_dtype": cfg["weightDtype"]}},
            "11": {"class_type": "CLIPLoader", "inputs": {"clip_name": cfg["clip"], "type": cfg["clipType"]}},
            "12": {"class_type": "VAELoader", "inputs": {"vae_name": cfg["vae"]}},
        }
        return nodes, ["10", 0], ["11", 0], ["12", 0]
    nodes = {"4": {"class_type": "CheckpointLoaderSimple", "inputs": {"ckpt_name": cfg["checkpoint"]}}}
    return nodes, ["4", 0], ["4", 1], ["4", 2]


def active_loras(loras):
    """실제로 적용할 LoRA만 (켜져 있고, 파일이 있고, 세기가 0이 아닌 것)"""
    return [l for l in (loras or []) if l.get("on", True) and l.get("name") and (l.get("model") or l.get("clip"))]


def _apply_loras(nodes, model, clip, loras):
    """LoraLoader 노드를 줄줄이 연결 → (model 연결, clip 연결). 노드 번호는 20번부터"""
    for i, l in enumerate(active_loras(loras)):
        nid = str(20 + i)
        nodes[nid] = {
            "class_type": "LoraLoader",
            "inputs": {"model": model, "clip": clip, "lora_name": l["name"], "strength_model": l["model"], "strength_clip": l["clip"]},
        }
        model, clip = [nid, 0], [nid, 1]
    return model, clip


def missing_model(cfg):
    """설정에 빠진 모델 파일이 있으면 안내 문구, 없으면 None"""
    if cfg.get("loader") == "split":
        names = {"unet": "확산 모델", "clip": "텍스트 인코더", "vae": "VAE"}
        empty = [label for key, label in names.items() if not cfg.get(key)]
        return f"ComfyUI {', '.join(empty)} 파일을 설정 탭에서 골라 주세요" if empty else None
    return None if cfg.get("checkpoint") else "ComfyUI 체크포인트를 설정 탭에서 골라 주세요"


def model_label(cfg):
    """상단 표시용 모델 이름 (미설정이면 빈 문자열)"""
    if missing_model(cfg):
        return ""
    name = cfg["unet"] if cfg.get("loader") == "split" else cfg["checkpoint"]
    return name.replace("\\", "/").rsplit("/", 1)[-1]


def _base_nodes(prompt, negative, cfg, loras):
    """모델 불러오기 + LoRA + 프롬프트 인코딩 → (노드, sampler(latent, denoise, seed, steps=None), vae)
    노드 번호: 4 / 10–12 = 모델 불러오기, 20번대 = LoRA, 40번대 = 시작 그림 (겹치면 덮어써짐)"""
    nodes, model, clip, vae = _loaders(cfg)
    model, clip = _apply_loras(nodes, model, clip, loras)

    def sampler(latent, d, s, steps=None):
        return {
            "class_type": "KSampler",
            "inputs": {"seed": s, "steps": steps or cfg["steps"], "cfg": cfg["cfg"], "sampler_name": cfg["sampler"], "scheduler": cfg["scheduler"], "denoise": d, "model": model, "positive": ["6", 0], "negative": ["7", 0], "latent_image": latent},
        }

    wf = {
        **nodes,
        "6": {"class_type": "CLIPTextEncode", "inputs": {"text": prompt, "clip": clip}},
        "7": {"class_type": "CLIPTextEncode", "inputs": {"text": negative, "clip": clip}},
    }
    return wf, sampler, vae


def _finish(wf, vae):
    wf["8"] = {"class_type": "VAEDecode", "inputs": {"samples": ["3", 0], "vae": vae}}
    wf["9"] = {"class_type": "SaveImage", "inputs": {"filename_prefix": "labyrinth", "images": ["8", 0]}}
    return wf


def build_workflow(prompt, negative, width, height, seed, cfg, loras=(), init_image=None, denoise=1.0):
    """텍스트→이미지 워크플로 (ComfyUI 'API 형식'). loras: [{name, model, clip, on}]
    init_image: ComfyUI input 폴더의 그림 이름 → img2img (denoise 0.45~0.6 권장)
    """
    wf, sampler, vae = _base_nodes(prompt, negative, cfg, loras)
    if init_image:
        wf["40"] = {"class_type": "LoadImage", "inputs": {"image": init_image}}
        wf["41"] = {"class_type": "ImageScale", "inputs": {"image": ["40", 0], "upscale_method": "lanczos", "width": width, "height": height, "crop": "center"}}
        wf["5"] = {"class_type": "VAEEncode", "inputs": {"pixels": ["41", 0], "vae": vae}}
        wf["3"] = sampler(["5", 0], denoise, seed)
    else:
        wf["5"] = {"class_type": "EmptyLatentImage", "inputs": {"width": width, "height": height, "batch_size": 1}}
        wf["3"] = sampler(["5", 0], 1.0, seed)
    return _finish(wf, vae)


def build_hires_workflow(prompt, negative, image_name, seed, cfg, loras=(), scale=1.25, steps=13, denoise=0.4):
    """하이레스 다듬기: 이미 그린 그림(ComfyUI input 폴더) → scale배 lanczos 확대 → steps스텝 img2img 한 번
    (1차 생성은 다시 안 돎. ComfyUI KSampler의 steps = 실제로 도는 스텝 수)"""
    wf, sampler, vae = _base_nodes(prompt, negative, cfg, loras)
    wf["40"] = {"class_type": "LoadImage", "inputs": {"image": image_name}}
    wf["41"] = {"class_type": "ImageScaleBy", "inputs": {"image": ["40", 0], "upscale_method": "lanczos", "scale_by": scale}}
    wf["5"] = {"class_type": "VAEEncode", "inputs": {"pixels": ["41", 0], "vae": vae}}
    wf["3"] = sampler(["5", 0], denoise, seed, steps)
    return _finish(wf, vae)
