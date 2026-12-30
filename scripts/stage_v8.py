"""Stage encrypted V8.5 full-head templates for self-hosting.

Run on the server with KASAMILA_API_KEY. Use a private cache and a fresh
release directory. Only publish the completed directory after success.
"""
import argparse
from dataclasses import dataclass
import hashlib
from http.client import HTTPException
import json
import os
from pathlib import Path
import re
import sys
import tempfile
import urllib.error
import urllib.request
import zipfile

ORIGIN = "https://www.kasamila.com"
SHA = r"[a-f0-9]{64}"
CHUNK = 256 * 1024


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def fetch(request):
    try:
        return urllib.request.build_opener(NoRedirect).open(request, timeout=40)
    except urllib.error.HTTPError as error:
        error.close()
        raise OSError(f"HTTP {error.code}") from None


@dataclass(frozen=True)
class Bundle:
    origin: str
    edge: str | None
    digest: str
    manifest: str
    size: int

    def check(self, response):
        if (response.headers.get("X-Content-SHA256") != self.digest
                or response.headers.get("X-V8-Manifest-SHA256") != self.manifest):
            raise ValueError("Bundle changed during transfer. Request fresh metadata.")


def request(url, offset=0):
    req = urllib.request.Request(url, headers={"Accept-Encoding": "identity"})
    if url.startswith(ORIGIN + "/api/v1/runtime/hosted-families/"):
        req.add_unredirected_header("Authorization", "Bearer " + os.environ["KASAMILA_API_KEY"])
    if offset:
        req.add_header("Range", f"bytes={offset}-")
    return req


def locate(template, speech, *, head=False):
    if not re.fullmatch(r"[0-9]{12}-[0-9]{3}", template):
        raise ValueError("Expected AVATAR_ID-TEMPLATE_CODE, for example 100000000083-001")
    path = "/api/v1/runtime/hosted-families/" + template.replace("-", "/")
    if speech and head:
        raise ValueError("The V8.5 template already includes both models")
    path += "?pipeline=v8.5" if head else "?bundle=speech" if speech else ""
    url = ORIGIN + path
    with fetch(request(url + ("&" if speech or head else "?") + "delivery=locations")) as response:
        data = json.loads(response.read(65536))["data"]
        digest, manifest, size = data["sha256"], data["manifest"], data["bytes"]
        if (data["origin_path"] != path or not re.fullmatch(SHA, digest)
                or not re.fullmatch(SHA, manifest) or type(size) is not int or size <= 0):
            raise ValueError("Invalid bundle metadata")
        edge = data.get("edge_url")
        if not isinstance(edge, str) or not re.fullmatch(
            r"https://dl-cn\.yunxiaoqi\.cn/edge/v1/[0-9]+/[\w-]+/" + digest + r"\.zip", edge, re.ASCII
        ):
            edge = None
        result = Bundle(url, edge, digest, manifest, size)
        result.check(response)
        return result


def verified(path, bundle):
    if not path.exists():
        return False
    if path.stat().st_size == bundle.size:
        with path.open("rb") as f:
            if hashlib.file_digest(f, "sha256").hexdigest() == bundle.digest:
                return True
    if path.stat().st_size >= bundle.size:
        path.unlink()
    return False


def download(bundle, cache, origin_only):
    partial = cache / (bundle.digest + ".part")
    if partial.is_symlink():
        raise ValueError("Unsafe download destination")
    if verified(partial, bundle):
        return partial
    urls = ([bundle.edge] if bundle.edge and not origin_only else []) + [bundle.origin] * 2
    for url in urls:
        offset = partial.stat().st_size if partial.exists() else 0
        try:
            with fetch(request(url, offset)) as response:
                bundle.check(response)
                if response.status == 200:
                    offset = 0
                elif (response.status != 206 or response.headers.get("Content-Range")
                      != f"bytes {offset}-{bundle.size - 1}/{bundle.size}"):
                    raise ValueError("Unexpected byte range")
                if int(response.headers["Content-Length"]) != bundle.size - offset:
                    raise ValueError("Unexpected response size")
                with partial.open("ab" if offset else "wb") as f:
                    while block := response.read(CHUNK):
                        f.write(block)
            if verified(partial, bundle):
                return partial
            issue = "Incomplete archive or checksum mismatch"
        except (OSError, HTTPException, ValueError, TypeError) as error:
            issue = str(error) if type(error) is OSError and re.fullmatch(r"HTTP \d+", str(error)) else type(error).__name__
            if verified(partial, bundle):
                return partial
    raise OSError(f"{issue} for {bundle.digest}. Rerun with the same cache to resume.")


def stage_members(archive, manifest, dest):
    seen = set()
    with zipfile.ZipFile(archive) as z:
        for info in z.infolist():
            name = info.filename
            is_manifest = name == manifest + ".json"
            if (not is_manifest and not re.fullmatch("objects/" + SHA, name)) or name in seen:
                raise ValueError("Unexpected or duplicate bundle entry")
            if info.file_size > (64 << 20 if is_manifest else (4 << 20) + 16):
                raise ValueError("Oversized bundle entry")
            seen.add(name)
            member = dest / name
            if member.exists():
                continue  # This digest was already verified in the new directory.
            h = hashlib.sha256()
            with z.open(info) as source, member.open("xb") as target:
                while block := source.read(CHUNK):
                    h.update(block)
                    target.write(block)
            if h.hexdigest() != member.name[:64]:
                raise ValueError("Member checksum mismatch")
    if manifest + ".json" not in seen or len(seen) < 2:
        raise ValueError("Incomplete bundle")


def stage(templates, target, cache, origin_only=False, *, head=False):
    if target.exists() or target.is_symlink() or cache.is_symlink():
        raise ValueError("Use a fresh output path and a trusted private cache")
    if target.resolve() in cache.resolve().parents or target.resolve() == cache.resolve():
        raise ValueError("Keep the cache outside the release directory")
    target.parent.mkdir(parents=True, exist_ok=True)
    cache.mkdir(parents=True, exist_ok=True, mode=0o700)
    done = set()
    with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
        folder = Path(tmp) / "release"
        (folder / "objects").mkdir(parents=True)
        for template in dict.fromkeys(templates):
            for speech in ((False,) if head else (False, True)):
                bundle = locate(template, False, head=True) if head else locate(template, speech)
                if bundle.digest in done:
                    continue
                print("speech" if speech else template, bundle.size, "bytes", flush=True)
                archive = download(bundle, cache, origin_only)
                stage_members(archive, bundle.manifest, folder)
                done.add(bundle.digest)
                print("verified", bundle.digest, "manifest", bundle.manifest, flush=True)
        folder.rename(target)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("templates", nargs="+", metavar="AVATAR_ID-CODE")
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--cache", type=Path, required=True)
    parser.add_argument("--pipeline", choices=("v8.5", "v8"), default="v8.5")
    parser.add_argument("--origin-only", action="store_true", help="Skip the regional download endpoint")
    args = parser.parse_args(argv)
    if not os.environ.get("KASAMILA_API_KEY"):
        parser.error("Set KASAMILA_API_KEY in the server environment")
    try:
        stage(args.templates, args.output, args.cache, args.origin_only, head=args.pipeline=="v8.5")
    except (KeyError, zipfile.BadZipFile, OSError, TypeError, ValueError) as exc:
        sys.exit(f"Staging failed: {exc}")


if __name__ == "__main__":
    main()
