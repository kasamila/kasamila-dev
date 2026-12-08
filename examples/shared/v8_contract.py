"""Select the native V8 contract before opening a metered session."""
import os


async def v8_session_options(client, base):
    response = await client.get(base + "/api/v1/runtime/releases")
    response.raise_for_status()
    payload = response.json()
    registry = payload.get("data", payload)
    required = ["geometry-v8", "protected-runtime-v1", "license-grant-v1"]
    explicit = os.getenv("KASAMILA_SDK_VERSION")
    versions = [explicit] if explicit else [registry.get("stable"), registry.get("default")]
    for version in versions:
        release = registry["releases"].get(version, {})
        if release.get("status") == "supported" and set(required).issubset(release.get("capabilities", [])):
            return {"client": {"sdk_version": version, "protocol": release["protocol"],
                               "geometry_contract": release["geometry_contract"], "update_policy": "pinned",
                               "required_capabilities": required},
                    "v8_controls": {"style": os.getenv("KASAMILA_STYLE", "C"),
                                    "emotion": os.getenv("KASAMILA_EMOTION", "Neutral"), "strength": 1}}
    raise ValueError("No compatible published V8 SDK is available")
