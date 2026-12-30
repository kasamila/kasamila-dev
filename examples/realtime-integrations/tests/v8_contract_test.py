"""Python chat and live demo launch contract. Uses only local fixtures."""
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch, AsyncMock, Mock

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "shared"))
from v8_contract import template_media, v8_session_options


class NativeDemoTest(unittest.IsolatedAsyncioTestCase):
    @patch.dict(os.environ, {"KASAMILA_SDK_VERSION": "3.1.2", "KASAMILA_V85_POSE": "041-001",
                             "KASAMILA_V85_EYES": "template"}, clear=True)
    async def test_idle_release_requires_motion_capability(self):
        release = {"status": "supported", "protocol": "kasamila-runtime-v1", "geometry_contract": "kasamila-native-v8",
                   "capabilities": ["geometry-v8", "protected-runtime-v1", "license-grant-v1", "v8-speech-clock-v1",
                                    "v8-continuous-source-v1", "v8-playback-health-v1", "v8-a2f-model-v1",
                                    "v85-whole-head-v1", "v85-eye-control-v1", "v85-public-poses-v1"]}
        response = Mock()
        response.json.return_value = {"releases": {"3.1.7": release, "3.1.6": release, "3.1.5": release, "3.1.4": release, "3.1.3": release, "3.1.2": release, "3.1.1": release}}
        client = Mock(get=AsyncMock(return_value=response))
        with self.assertRaises(ValueError):
            await v8_session_options(client, "https://api.example")
        with patch.dict(os.environ, {"KASAMILA_SDK_VERSION": "3.1.1"}):
            old = await v8_session_options(client, "https://api.example")
            self.assertNotIn("v85-idle-motion-v1", old["client"]["required_capabilities"])
        release["capabilities"].append("v85-idle-motion-v1")
        current = await v8_session_options(client, "https://api.example")
        self.assertIn("v85-idle-motion-v1", current["client"]["required_capabilities"])
        self.assertNotIn("v85-idle-expression-v1", current["client"]["required_capabilities"])
        with patch.dict(os.environ, {"KASAMILA_SDK_VERSION": "3.1.4"}), self.assertRaises(ValueError):
            await v8_session_options(client, "https://api.example")
        with patch.dict(os.environ, {"KASAMILA_SDK_VERSION": "3.1.5"}), self.assertRaises(ValueError):
            await v8_session_options(client, "https://api.example")
        with patch.dict(os.environ, {"KASAMILA_SDK_VERSION": "3.1.6"}), self.assertRaises(ValueError):
            await v8_session_options(client, "https://api.example")
        with patch.dict(os.environ, {"KASAMILA_SDK_VERSION": "3.1.7"}), self.assertRaises(ValueError):
            await v8_session_options(client, "https://api.example")
        with patch.dict(os.environ, {"KASAMILA_SDK_VERSION": "3.1.3"}):
            with self.assertRaises(ValueError):
                await v8_session_options(client, "https://api.example")
            release["capabilities"].append("v85-idle-expression-v1")
            expressive = await v8_session_options(client, "https://api.example")
            self.assertIn("v85-idle-expression-v1", expressive["client"]["required_capabilities"])
            self.assertEqual(expressive["v8_controls"]["emotion"], "Neutral")
            with patch.dict(os.environ, {"KASAMILA_SDK_VERSION": "3.1.4"}):
                playback = await v8_session_options(client, "https://api.example")
                self.assertEqual(playback["client"]["sdk_version"], "3.1.4")
                self.assertEqual(playback["client"]["required_capabilities"], expressive["client"]["required_capabilities"])
                self.assertEqual(playback["v8_controls"], expressive["v8_controls"])
            with patch.dict(os.environ, {"KASAMILA_SDK_VERSION": "3.1.5"}):
                mobile = await v8_session_options(client, "https://api.example")
                self.assertEqual(mobile["client"]["sdk_version"], "3.1.5")
                self.assertEqual(mobile["client"]["required_capabilities"], playback["client"]["required_capabilities"])
                self.assertEqual(mobile["v8_controls"], playback["v8_controls"])
            with patch.dict(os.environ, {"KASAMILA_SDK_VERSION": "3.1.6"}):
                recovery = await v8_session_options(client, "https://api.example")
                self.assertEqual(recovery["client"]["sdk_version"], "3.1.6")
                self.assertEqual(recovery["client"]["required_capabilities"], mobile["client"]["required_capabilities"])
                self.assertEqual(recovery["v8_controls"], mobile["v8_controls"])
            with patch.dict(os.environ, {"KASAMILA_SDK_VERSION": "3.1.7"}):
                transfer = await v8_session_options(client, "https://api.example")
                self.assertEqual(transfer["client"]["sdk_version"], "3.1.7")
                self.assertEqual(transfer["client"]["required_capabilities"], recovery["client"]["required_capabilities"])
                self.assertEqual(transfer["v8_controls"], recovery["v8_controls"])
            with patch.dict(os.environ):
                os.environ.pop("KASAMILA_SDK_VERSION")
                self.assertEqual(await v8_session_options(client, "https://api.example"), transfer)
            os.environ.update(KASAMILA_EMOTION="Joy", KASAMILA_STRENGTH="0.55")
            friendly = await v8_session_options(client, "https://api.example")
            self.assertEqual(friendly["v8_controls"], {"style": "C", "emotion": "Joy", "strength": 0.55})
            for bad in ("NaN", "1.01", "-0.1", "invalid"):
                with patch.dict(os.environ, {"KASAMILA_STRENGTH": bad}), self.assertRaises(ValueError):
                    await v8_session_options(client, "https://api.example")
        self.assertEqual(current["v85_pose"], "041-001")
        self.assertEqual(current["v85_eyes"]["mode"], "template")

    @patch.dict(os.environ, {"KASAMILA_SDK_VERSION": "3.0.17"}, clear=True)
    async def test_pinned_sdk_and_controls(self):
        release = {"status": "supported", "protocol": "kasamila-runtime-v1", "geometry_contract": "kasamila-native-v8",
                   "capabilities": ["geometry-v8", "protected-runtime-v1", "license-grant-v1"]}
        response = Mock()
        response.json.return_value = {"data": {"stable": "2.1.0", "default": "2.1.0", "releases": {"3.0.17": release, "3.0.16": release, "3.0.15": release, "3.0.14": release, "3.0.13": release, "3.0.12": release, "3.0.11": release, "3.0.10": release, "3.0.9": release, "3.0.8": release, "3.0.7": release, "3.0.6": release, "3.0.5": release, "3.0.4": release, "3.0.3": release}}}
        client = Mock(get=AsyncMock(return_value=response))
        with self.assertRaises(ValueError):
            await v8_session_options(client, "https://api.example")
        release["capabilities"].append("v8-speech-clock-v1")
        with self.assertRaises(ValueError):
            await v8_session_options(client, "https://api.example")
        with patch.dict(os.environ, {"KASAMILA_SDK_VERSION": "3.0.3"}):
            legacy = await v8_session_options(client, "https://api.example")
            self.assertNotIn("v8-continuous-source-v1", legacy["client"]["required_capabilities"])
        release["capabilities"].append("v8-continuous-source-v1")
        with self.assertRaises(ValueError):
            await v8_session_options(client, "https://api.example")
        with patch.dict(os.environ, {"KASAMILA_SDK_VERSION": "3.0.4"}):
            legacy = await v8_session_options(client, "https://api.example")
            self.assertNotIn("v8-playback-health-v1", legacy["client"]["required_capabilities"])
        for version in ("3.0.8", "3.0.9", "3.0.10"):
            with patch.dict(os.environ, {"KASAMILA_SDK_VERSION": version}), self.assertRaises(ValueError):
                await v8_session_options(client, "https://api.example")
        release["capabilities"].append("v8-playback-health-v1")
        for version in ("3.0.8", "3.0.9", "3.0.10"):
            with patch.dict(os.environ, {"KASAMILA_SDK_VERSION": version}):
                pinned = await v8_session_options(client, "https://api.example")
                self.assertEqual(pinned["client"]["sdk_version"], version)
                self.assertIn("v8-playback-health-v1", pinned["client"]["required_capabilities"])
        with self.assertRaises(ValueError):
            await v8_session_options(client, "https://api.example")
        release["capabilities"].append("v8-a2f-model-v1")
        with patch.dict(os.environ, {"KASAMILA_V8_MODEL": "pro"}):
            pro = await v8_session_options(client, "https://api.example")
            self.assertEqual(pro["v8_model"], "pro")
            with patch.dict(os.environ, {"KASAMILA_SDK_VERSION": "3.0.11"}), self.assertRaises(ValueError):
                await v8_session_options(client, "https://api.example")
        with patch.dict(os.environ, {"KASAMILA_V8_MODEL": "other"}), self.assertRaises(ValueError):
            await v8_session_options(client, "https://api.example")
        data = await v8_session_options(client, "https://api.example")
        self.assertEqual(data["v8_model"], "flash")
        self.assertIn("v8-speech-clock-v1", data["client"]["required_capabilities"])
        self.assertEqual(data["client"]["sdk_version"], "3.0.17")
        with patch.dict(os.environ, {"KASAMILA_SDK_VERSION": "3.0.16"}):
            previous = await v8_session_options(client, "https://api.example")
            self.assertEqual(previous["client"]["sdk_version"], "3.0.16")
            self.assertEqual(previous["v8_model"], "flash")
        with patch.dict(os.environ, {"KASAMILA_SDK_VERSION": "3.0.14"}):
            previous = await v8_session_options(client, "https://api.example")
            self.assertEqual(previous["client"]["sdk_version"], "3.0.14")
            self.assertEqual(previous["v8_model"], "flash")
        with patch.dict(os.environ, {"KASAMILA_SDK_VERSION": "3.0.13"}):
            previous = await v8_session_options(client, "https://api.example")
            self.assertEqual(previous["client"]["sdk_version"], "3.0.13")
            self.assertEqual(previous["v8_model"], "flash")
        with patch.dict(os.environ, {"KASAMILA_SDK_VERSION": "3.0.12"}):
            previous = await v8_session_options(client, "https://api.example")
            self.assertEqual(previous["client"]["sdk_version"], "3.0.12")
            self.assertEqual(previous["v8_model"], "flash")
        with patch.dict(os.environ, {"KASAMILA_SDK_VERSION": "3.0.7"}):
            pinned = await v8_session_options(client, "https://api.example")
            self.assertEqual(pinned["client"]["sdk_version"], "3.0.7")
        with patch.dict(os.environ, {"KASAMILA_SDK_VERSION": "3.0.6"}):
            pinned = await v8_session_options(client, "https://api.example")
            self.assertEqual(pinned["client"]["sdk_version"], "3.0.6")
        with patch.dict(os.environ, {"KASAMILA_SDK_VERSION": "3.0.5"}):
            pinned = await v8_session_options(client, "https://api.example")
            self.assertEqual(pinned["client"]["sdk_version"], "3.0.5")
            self.assertNotIn("v8_model", pinned)
            self.assertEqual(pinned["client"]["required_capabilities"] + ["v8-a2f-model-v1"], data["client"]["required_capabilities"])
        self.assertIn("v8-playback-health-v1", data["client"]["required_capabilities"])
        self.assertIn("v8-continuous-source-v1", data["client"]["required_capabilities"])
        self.assertEqual(data["v8_controls"], {"style": "C", "emotion": "Neutral", "strength": 1})
        self.assertNotIn("v8_preload", data)
        with self.assertRaises(ValueError):
            await v8_session_options(client, "https://api.example", preload="speech")
        release["capabilities"].append("v8-preload-v1")
        for mode in ("poster", "speech"):
            data = await v8_session_options(client, "https://api.example", preload=mode)
            self.assertEqual(data["v8_preload"], mode)
            self.assertIn("v8-preload-v1", data["client"]["required_capabilities"])
        with self.assertRaises(ValueError):
            await v8_session_options(client, "https://api.example", preload="all")
        os.environ.update(KASAMILA_STYLE="J", KASAMILA_EMOTION="Anger")
        data = await v8_session_options(client, "https://api.example")
        self.assertEqual(data["v8_controls"]["emotion"], "Anger")
        os.environ["KASAMILA_EMOTION"] = "Ange"
        with self.assertRaises(ValueError):
            await v8_session_options(client, "https://api.example")
        os.environ.update(KASAMILA_SDK_VERSION="3.0.0", KASAMILA_EMOTION="Neutral")
        with self.assertRaises(ValueError):
            await v8_session_options(client, "https://api.example")
        release["geometry_contract"] = "legacy"
        os.environ.pop("KASAMILA_SDK_VERSION")
        with self.assertRaises(ValueError):
            await v8_session_options(client, "https://api.example")

    @patch.dict(os.environ, {}, clear=True)
    def test_resource_directory(self):
        for url in ("", "https://cdn.example/asset", "http://cdn.example/", "https://user@cdn.example/",
                    "https://cdn.example/?x=1/", "https://cdn.example/#key/", "https://cdn.example:99999/"):
            os.environ["KASAMILA_RESOURCE_BASE_URL"] = url
            with self.subTest(url=url), self.assertRaises(ValueError):
                template_media()
        for url in ("https://cdn.example/v8/", "http://127.0.0.1:5173/v8/"):
            os.environ["KASAMILA_RESOURCE_BASE_URL"] = url
            self.assertEqual(template_media(), {"resourceBaseUrl": url})
        os.environ.pop("KASAMILA_RESOURCE_BASE_URL")
        with tempfile.TemporaryDirectory() as root:
            path = Path(root) / "media.json"
            os.environ["KASAMILA_MEDIA_DESCRIPTOR"] = str(path)
            path.write_text(json.dumps({"resourceBaseUrl": url, "extra": "private"}), encoding="utf-8")
            self.assertEqual(template_media(), {"resourceBaseUrl": url})
            path.write_text(json.dumps({"timelineId": "legacy"}), encoding="utf-8")
            with self.assertRaises(ValueError):
                template_media()
