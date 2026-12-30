"""Offline tests for staging an encrypted template and a shared speech bundle."""
import hashlib
from io import BytesIO
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from zipfile import ZipFile

import stage_v8 as app


def digest(data):
    return hashlib.sha256(data).hexdigest()


class Response(BytesIO):
    def __init__(self, buf, sha, manifest, *, start=0):
        super().__init__(buf[start:])
        self.status = 206 if start else 200
        self.headers = {
            "X-Content-SHA256": sha,
            "X-V8-Manifest-SHA256": manifest,
            "Content-Length": str(len(buf) - start),
            "Content-Range": f"bytes {start}-{len(buf) - 1}/{len(buf)}",
        }


def example(label, member=None):
    block = b"shared test bytes"
    f = BytesIO()
    with ZipFile(f, "w") as out:
        out.writestr(digest(label) + ".json", label)
        out.writestr(member or "objects/" + digest(block), block)
    return f.getvalue()


class StageTest(unittest.TestCase):
    def setUp(self):
        root = tempfile.TemporaryDirectory()
        self.addCleanup(root.cleanup)
        self.cache = Path(root.name) / "cache"
        self.cache.mkdir()
        self.out = Path(root.name) / "output"
        self.templates = ["100000000001-001", "100000000002-002"]
        key = patch.dict(os.environ, KASAMILA_API_KEY="test-only")
        key.start()
        self.addCleanup(key.stop)

    @patch.dict(os.environ, {"KASAMILA_API_KEY": "test-only"})
    def test_cli_stages_full_head_by_default_without_requesting_a_second_bundle(self):
        args = ["100000000001-001", "--output", "unused", "--cache", "cache"]
        with patch.object(app, "stage") as stage:
            app.main(args)
            self.assertTrue(stage.call_args.kwargs["head"])
            app.main(args + ["--pipeline", "v8"])
            self.assertFalse(stage.call_args.kwargs["head"])

    def test_origin_auth_only_and_resume(self):
        data = example(b"speech")
        sha, manifest = digest(data), digest(b"speech")
        endpoint = "/api/v1/runtime/hosted-families/100000000001/001?bundle=speech"
        url = "https://dl-cn.yunxiaoqi.cn/edge/v1/123/grant/" + sha + ".zip"
        reply = json.dumps({"data": dict(edge_url=url, origin_path=endpoint, sha256=sha,
                                         manifest=manifest, bytes=len(data))}).encode()
        with patch.object(app, "fetch", side_effect=[Response(reply, sha, manifest), OSError(),
                                                   Response(data, sha, manifest, start=31)]) as get:
            bundle = app.locate(self.templates[0], True)
            (self.cache / (sha + ".part")).write_bytes(data[:31])
            self.assertEqual(app.download(bundle, self.cache, False).read_bytes(), data)
            app.download(bundle, self.cache, False)
            meta, edge, origin = [call.args[0] for call in get.call_args_list]
            self.assertEqual(meta.full_url, app.ORIGIN + endpoint + "&delivery=locations")
            self.assertEqual(edge.full_url, url)
            self.assertEqual(origin.full_url, app.ORIGIN + endpoint)
            self.assertIsNone(edge.get_header("Authorization"))
            self.assertEqual(meta.get_header("Authorization"), "Bearer test-only")
            self.assertEqual(origin.get_header("Authorization"), "Bearer test-only")
            self.assertEqual(origin.get_header("Range"), "bytes=31-")
            self.assertEqual(edge.get_header("Range"), "bytes=31-")

    def test_whole_head_contains_speech_and_selects_one_bundle_per_template(self):
        calls = []

        def locate(template, speech, head=False):
            calls.append((template, speech, head))
            label = template.encode()
            data = example(label)
            path = self.cache / digest(data)
            path.write_bytes(data)
            return app.Bundle("unused", None, path.name, digest(label), len(data))

        with patch.object(app, "locate", side_effect=locate), patch.object(
                app, "download", side_effect=lambda bundle, *_: self.cache / bundle.digest):
            app.stage(self.templates, self.out, self.cache, head=True)
        self.assertEqual(calls, [(t, False, True) for t in self.templates])
        self.assertEqual(len(list(self.out.glob("*.json"))), len(self.templates))
        self.assertEqual(len(list((self.out / "objects").iterdir())), 1)

    def test_shared_archive_staged_once(self):
        arrivals = {}
        def locate(template, speech):
            label = b"speech" if speech else template.encode()
            data = example(label)
            bundle = app.Bundle("unused", None, digest(data), digest(label), len(data))
            arrivals[bundle.digest] = data
            return bundle

        def download(bundle, *_):
            p = self.cache / bundle.digest
            p.write_bytes(arrivals[bundle.digest])
            return p

        with patch.object(app, "locate", side_effect=locate), patch.object(app, "download", side_effect=download) as get:
            app.stage(self.templates, self.out, self.cache)
            self.assertEqual(get.call_count, 3)
            self.assertEqual(len(list(self.out.glob("*.json"))), 3)
            self.assertEqual(len(list((self.out / "objects").iterdir())), 1)
            with self.assertRaises(ValueError):
                app.stage(self.templates, self.out, self.cache)

    def test_invalid_range_or_bytes_cannot_publish(self):
        data = example(b"test")
        sha, manifest = digest(data), digest(b"test")
        bundle = app.Bundle("https://example.com", None, sha, manifest, len(data))
        partial = self.cache / (sha + ".part")
        partial.write_bytes(data[:17])
        with patch.object(app, "fetch", side_effect=[Response(data, sha, manifest, start=13),
                                                   Response(data[::-1], sha, manifest)]):
            with self.assertRaises(OSError):
                app.download(bundle, self.cache, True)
        self.assertFalse(partial.exists())

    def test_reject_wrong_hash_or_traversal(self):
        for member in ("../outside", "objects/" + "0" * 64):
            with self.subTest(member=member), patch.object(app, "locate") as locate, patch.object(app, "download") as get:
                locate.return_value = app.Bundle("unused", None, "0" * 64, digest(b"test"), 1)
                get.return_value = BytesIO(example(b"test", member))
                with self.assertRaises(ValueError):
                    app.stage(self.templates, self.out, self.cache)
                self.assertFalse(self.out.exists())
                self.assertFalse((self.out.parent / "outside").exists())


if __name__ == "__main__":
    unittest.main()
