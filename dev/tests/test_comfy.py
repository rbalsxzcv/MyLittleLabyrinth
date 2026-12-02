"""ComfyUI 워크플로 만들기 · 설정 정리 테스트 (표준 라이브러리만 — ComfyUI 실행 필요 없음).

저장소 루트에서: python -m unittest discover -s dev/tests -t dev
"""
import copy
import unittest
from unittest import mock

from tinydev import comfy, settings


def cfg(**over):
    c = copy.deepcopy(settings.DEFAULTS["comfy"])
    c.update({"checkpoint": "anime_xl.safetensors", **over})
    return c


class BuildWorkflowTest(unittest.TestCase):
    def test_prompt_negative_size_seed(self):
        wf = comfy.build_workflow("skeleton swordsman", "text, watermark", 768, 768, 42, cfg())
        self.assertEqual(wf["6"]["inputs"]["text"], "skeleton swordsman")
        self.assertEqual(wf["7"]["inputs"]["text"], "text, watermark")
        self.assertEqual((wf["5"]["inputs"]["width"], wf["5"]["inputs"]["height"]), (768, 768))
        self.assertEqual(wf["3"]["inputs"]["seed"], 42)
        self.assertEqual(wf["4"]["inputs"]["ckpt_name"], "anime_xl.safetensors")
        self.assertEqual(wf["9"]["inputs"]["filename_prefix"], "labyrinth")

    def test_split_loader_and_loras(self):
        c = cfg(loader="split", unet="u.safetensors", clip="c.safetensors", vae="v.safetensors")
        loras = [{"name": "a.safetensors", "model": 0.8, "clip": 0.8, "on": True}, {"name": "off.safetensors", "model": 1, "clip": 1, "on": False}]
        wf = comfy.build_workflow("p", "n", 512, 512, 1, c, loras)
        self.assertNotIn("4", wf)
        self.assertEqual(wf["10"]["class_type"], "UNETLoader")
        self.assertEqual(wf["20"]["inputs"]["lora_name"], "a.safetensors")
        self.assertNotIn("21", wf)  # 꺼진 LoRA는 빠짐
        self.assertEqual(wf["3"]["inputs"]["model"], ["20", 0])

    def test_generate_uses_request_size(self):
        """asset-requests.json의 size [가로, 세로]를 그대로 (8의 배수로 내림)"""
        sent = {}

        def fake_run(workflow, c, cancel=None):
            sent["wf"] = workflow
            return b"png"

        with mock.patch.object(comfy, "_run", fake_run):
            data, seed = comfy.generate("p", "n", "1:1", cfg(), size=(512, 385), seed=7)
        self.assertEqual(data, b"png")
        self.assertEqual(seed, 7)
        self.assertEqual((sent["wf"]["5"]["inputs"]["width"], sent["wf"]["5"]["inputs"]["height"]), (512, 384))

    def test_missing_model_message(self):
        self.assertIsNone(comfy.missing_model(cfg()))
        self.assertIsNotNone(comfy.missing_model(cfg(checkpoint="")))


class SettingsCleanTest(unittest.TestCase):
    def test_clamps_and_defaults(self):
        s = settings.clean(settings._merge(settings.DEFAULTS, {"comfy": {"url": "file:///etc", "steps": 999, "cfg": "x", "loader": "??"}}))
        c = s["comfy"]
        self.assertEqual(c["url"], settings.DEFAULTS["comfy"]["url"])
        self.assertEqual(c["steps"], 150)
        self.assertEqual(c["cfg"], settings.DEFAULTS["comfy"]["cfg"])
        self.assertEqual(c["loader"], "checkpoint")
        self.assertEqual(set(c["loraProfiles"]), {"char", "scene"})

    def test_unknown_keys_dropped(self):
        s = settings.clean(settings._merge(settings.DEFAULTS, {"ai": True, "comfy": {"memoryHires": {}}}))
        self.assertNotIn("ai", s)
        self.assertNotIn("memoryHires", s["comfy"])


if __name__ == "__main__":
    unittest.main()
