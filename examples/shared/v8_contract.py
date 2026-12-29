"""Validate a self-hosted V8 resource directory and pin a published release before billing."""
import json
import os
import re
from pathlib import Path
from urllib.parse import urlsplit

EMOTIONS = ("Neutral", "Amazement", "Anger", "Cheekiness", "Disgust", "Fear", "Grief", "Joy",
            "Out-of-breath", "Pain", "Sadness")


def template_media():
    base = os.getenv("KASAMILA_RESOURCE_BASE_URL")
    if not base and os.getenv("KASAMILA_MEDIA_DESCRIPTOR"):
        descriptor = json.loads(Path(os.environ["KASAMILA_MEDIA_DESCRIPTOR"]).read_text(encoding="utf-8"))
        base = descriptor.get("resourceBaseUrl") if isinstance(descriptor, dict) else None
    error = "Set KASAMILA_RESOURCE_BASE_URL to an HTTPS directory URL ending in /"
    if not isinstance(base, str) or any(c.isspace() or c in "?#\\" for c in base):
        raise ValueError(error)
    url = urlsplit(base)
    local = url.scheme == "http" and url.hostname in ("localhost", "127.0.0.1", "::1")
    if (not url.hostname or url.port == 0 or "@" in url.netloc or not url.path.endswith("/")
            or (url.scheme != "https" and not local)):
        raise ValueError(error)
    # Forward only the public resource URL, never arbitrary descriptor fields.
    return {"resourceBaseUrl": base}


async def v8_session_options(client, base, *, preload=None):
    if preload is not None and preload not in ("poster", "speech"):
        raise ValueError("Invalid V8 preload mode")
    style, emotion = os.getenv("KASAMILA_STYLE") or "C", os.getenv("KASAMILA_EMOTION") or "Neutral"
    strength = float(os.getenv("KASAMILA_STRENGTH", "").strip() or "1")
    if not 0 <= strength <= 1:
        raise ValueError("Invalid V8 strength")
    if style not in ("C", "M", "J") or emotion not in EMOTIONS:
        raise ValueError("Invalid V8 style or emotion")
    response = await client.get(base + "/api/v1/runtime/releases")
    response.raise_for_status()
    payload = response.json()
    registry = payload.get("data", payload)
    required = ["geometry-v8", "protected-runtime-v1", "license-grant-v1"]
    if preload is not None:
        required.append("v8-preload-v1")
    version = os.getenv("KASAMILA_SDK_VERSION") or "3.0.17"
    match = re.fullmatch(r"3\.0\.(0|[1-9][0-9]*)", version)
    patch = int(match[1]) if match else -1
    eyes = version in ("3.1.1", "3.1.2", "3.1.3", "3.1.4", "3.1.5", "3.1.6", "3.1.7")
    if version == "3.1.0" or eyes:
        required.append("v85-whole-head-v1")
        patch = 17
    extras = {}
    if eyes:
        required.extend(["v85-eye-control-v1", "v85-public-poses-v1"])
    if version in ("3.1.2", "3.1.3", "3.1.4", "3.1.5", "3.1.6", "3.1.7"):
        required.append("v85-idle-motion-v1")
    if version in ("3.1.3", "3.1.4", "3.1.5", "3.1.6", "3.1.7"):
        required.append("v85-idle-expression-v1")
    mode = os.getenv("KASAMILA_V85_EYES") or None
    blink = os.getenv("KASAMILA_V85_BLINK") or None
    pose = os.getenv("KASAMILA_V85_POSE") or None
    if mode or blink:
        if not eyes or mode not in (None, "template", "a2f") or blink not in (None, "native", "auto"):
            raise ValueError("Invalid or unsupported eye controls")
        extras["v85_eyes"] = {"mode": mode or "a2f", "blink": blink or "auto"}
    if pose:
        if not eyes or not re.fullmatch("[0-9]{3}-[0-9]{3}", pose):
            raise ValueError("Invalid or unsupported public pose")
        extras["v85_pose"] = pose
    if patch >= 3:
        required.append("v8-speech-clock-v1")
    if patch >= 4:
        required.append("v8-continuous-source-v1")
    if patch >= 5:
        required.append("v8-playback-health-v1")
    model = os.getenv("KASAMILA_V8_MODEL") or None
    if patch >= 12:
        required.append("v8-a2f-model-v1")
    if model is not None and (patch < 12 or model not in ("flash", "pro")):
        raise ValueError("Use flash or pro with a supported SDK starting at 3.0.12")
    release = registry["releases"].get(version, {})
    if (release.get("status") != "supported" or release.get("protocol") != "kasamila-runtime-v1"
            or release.get("geometry_contract") != "kasamila-native-v8"
            or not set(required).issubset(release.get("capabilities", []))):
        raise ValueError("No compatible published V8 SDK is available")
    return {**extras, "client": {"sdk_version": version, "protocol": release["protocol"],
                       "geometry_contract": release["geometry_contract"], "update_policy": "pinned",
                       "required_capabilities": required},
            **({"v8_model": model or "flash"} if patch >= 12 else {}),
            **({"v8_preload": preload} if preload is not None else {}),
            "v8_controls": {"style": style, "emotion": emotion, "strength": strength}}
