"""Contract checks with both installed wheels and no external account."""

import asyncio
import secrets
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from livekit import api
from livekit.plugins import kasamila
from pipecat_kasamila import api as pc

import runtime
import server

ORIGIN = "http://127.0.0.1:8788"
AVATAR = "100000000001"


@pytest.mark.parametrize(
    "client", [kasamila.KasamilaAPI, pc.KasamilaAPI, runtime.KasamilaAPI]
)
@pytest.mark.parametrize("managed,mode", [(False, "rtc"), (True, "pcm_stream")])
def test_session(client, managed, mode):
    version = "3.1.9" if managed else "3.1.7"
    prefix = "/sdk/releases/" + version + "/"
    calls = []

    async def request(method, path, **kwargs):
        calls.append((method, path, kwargs))
        if path == "releases":
            capabilities = runtime.BASE + runtime.MANAGED + ["pcm-stream"]
            return {
                "releases": {
                    version: {
                        "status": "supported",
                        "protocol": "kasamila-runtime-v1",
                        "geometry_contract": "kasamila-native-v8",
                        "capabilities": capabilities,
                    }
                }
            }
        if path == "sessions/end":
            return {}
        body = kwargs["body"]
        assert body["input_modes"] == [mode]
        assert body["v85_eyes"] == {"mode": "a2f", "blink": "auto"}
        assert body["v8_controls"]["style"] == "C"
        assert kwargs["auth"] == "server-only"
        caps = body["client"]
        assert ("pcm-stream" in caps["required_capabilities"]) == (mode == "pcm_stream")
        sdk = {
            "version": version,
            "loader_url": prefix + "kasamila.js",
            "esm_url": prefix + "kasamila.esm.js",
            "package_url": prefix + "release.json",
            "package_sha256": "a" * 64,
            "entry_sha256": "b" * 64,
            "protocol": caps["protocol"],
            "geometry_contract": caps["geometry_contract"],
            "update_policy": "pinned",
            "capabilities": caps["required_capabilities"],
        }
        return {
            "origin": ORIGIN if len(calls) == 2 else "https://wrong.invalid",
            "sdk": sdk,
            "sdk_version": version,
            "output_mode": "original",
            "input_modes": [mode],
            "client_token": "test",
            "expires_at": "later",
            "session_id": "id",
            "v8_clock": {"state": "preparing", "expires_at": "later"},
        }

    service = client(api_key="server-only")
    service._request = request
    options = {
        "origin": ORIGIN,
        "avatar_id": AVATAR,
        "template_code": "001",
        "managed_media": managed,
        "resource_base_url": None if managed else "https://media.example.org/",
        "input_modes": [mode],
    }
    result = asyncio.run(service.create_session(**options))
    assert "server-only" not in str(result)
    assert result["sessionToken"] == "test"
    assert ("resourceBaseUrl" in result) != managed
    with pytest.raises(
        (kasamila.KasamilaException, pc.KasamilaException, runtime.KasamilaException),
        match="mismatch",
    ):
        asyncio.run(service.create_session(**options))
    assert calls[-1] == ("POST", "sessions/end", {"origin": ORIGIN, "auth": "test"})


def test_avatar_lifecycle():
    local = SimpleNamespace(identity="speaker", set_attributes=AsyncMock())
    room = SimpleNamespace(isconnected=lambda: True, local_participant=local)
    avatar = kasamila.AvatarSession(avatar_id=AVATAR, template_code="001")
    asyncio.run(avatar.start(None, room))
    assert avatar.avatar_identity == "speaker"
    assert local.set_attributes.await_args.args[0] == {
        "kasamila.enabled": "1",
        "kasamila.render": "browser",
        "kasamila.avatar_id": AVATAR,
        "kasamila.template_code": "001",
    }
    asyncio.run(avatar.aclose())
    assert set(local.set_attributes.await_args.args[0].values()) == {""}


def test_loopback_and_dispatch(monkeypatch):
    key = secrets.token_hex(10)
    secret = secrets.token_hex(32)
    monkeypatch.setenv("LIVEKIT_API_KEY", key)
    monkeypatch.setenv("LIVEKIT_API_SECRET", secret)
    monkeypatch.setenv("LIVEKIT_URL", "wss://example.invalid")
    app = server.install(FastAPI(), "livekit", 8788)
    with TestClient(app, base_url=ORIGIN, client=("127.0.0.1", 12345)) as http:
        for headers in [
            {},
            {"Origin": "https://other.invalid"},
            {"Host": "invalid", "Origin": ORIGIN},
        ]:
            assert http.post("/api/join", headers=headers).status_code == 403
        response = http.post("/api/join", headers={"Origin": ORIGIN})
        assert response.headers["cache-control"] == "no-store"
        claims = api.TokenVerifier(key, secret).verify(response.json()["token"])
        assert claims.video.can_publish_sources == ["microphone"]
        assert not claims.video.can_update_own_metadata
        assert claims.room_config.agents[0].agent_name == "kasamila-avatar"
        assert secret not in http.get("/api/health").text


@pytest.mark.parametrize(
    "provider,client,mode",
    [
        ("livekit", kasamila.KasamilaAPI, "rtc"),
        ("pipecat", pc.KasamilaAPI, "rtc"),
        ("elevenlabs", runtime.KasamilaAPI, "pcm_stream"),
    ],
)
def test_server_picks_origin_and_input(monkeypatch, provider, client, mode):
    monkeypatch.setenv("KASAMILA_MANAGED_MEDIA", "1")
    for name in (
        "OPENAI_API_KEY",
        "KASAMILA_AVATAR_ID",
        "KASAMILA_API_KEY",
        "LIVEKIT_API_KEY",
        "LIVEKIT_API_SECRET",
        "LIVEKIT_URL",
        "ELEVENLABS_API_KEY",
        "ELEVENLABS_AGENT_ID",
    ):
        monkeypatch.setenv(name, "test")
    mint = AsyncMock(return_value={"sessionToken": "temporary"})
    monkeypatch.setattr(client, "create_session", mint)
    app = server.install(FastAPI(), provider, 8788)
    with TestClient(app, base_url=ORIGIN, client=("127.0.0.1", 12345)) as http:
        result = http.post(
            "/api/kasamila/session",
            headers={"Origin": ORIGIN},
            json={"origin": "https://elsewhere.invalid"},
        )
        assert result.json() == {"sessionToken": "temporary"}
        mint.assert_awaited_once_with(origin=ORIGIN, input_modes=[mode])
