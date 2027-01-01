"""Loopback-only examples. Never expose a demo token endpoint on the public internet."""

import argparse
import os
import secrets
from datetime import timedelta
from pathlib import Path
from urllib.parse import urlsplit

import aiohttp
import uvicorn
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse

ROOT = Path(__file__).resolve().parent
load_dotenv(ROOT / ".env")


def livekit_join():
    """A new room per visitor lets the token dispatch one named agent on creation."""
    from livekit import api

    room = "kasamila-" + secrets.token_hex(16)
    token = (
        api.AccessToken(os.environ["LIVEKIT_API_KEY"], os.environ["LIVEKIT_API_SECRET"])
        .with_identity("visitor-" + secrets.token_hex(12))
        .with_ttl(timedelta(minutes=5))
        .with_grants(
            api.VideoGrants(
                room_join=True,
                room=room,
                can_publish_sources=["microphone"],
                can_update_own_metadata=False,
                can_publish_data=False,
            )
        )
        .with_room_config(
            api.RoomConfiguration(
                agents=[api.RoomAgentDispatch(agent_name="kasamila-avatar")]
            )
        )
        .to_jwt()
    )
    return {"url": os.environ["LIVEKIT_URL"], "token": token}


async def elevenlabs_join():
    """Return a temporary conversation URL to this local visitor only."""
    async with (
        aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=15)) as http,
        http.get(
            "https://api.elevenlabs.io/v1/convai/conversation/get-signed-url",
            params={"agent_id": os.environ["ELEVENLABS_AGENT_ID"]},
            headers={"xi-api-key": os.environ["ELEVENLABS_API_KEY"]},
            allow_redirects=False,
        ) as response,
    ):
        if response.status != 200:
            raise HTTPException(502, "ElevenLabs could not authorize this agent")
        signed = (await response.json())["signed_url"]
    parsed = urlsplit(signed)
    if (
        parsed.scheme != "wss"
        or parsed.netloc != "api.elevenlabs.io"
        or not parsed.query
    ):
        raise HTTPException(502, "Unexpected ElevenLabs endpoint")
    return {"signedUrl": signed}


def install(app: FastAPI, provider: str, port: int, transport: str | None = None):
    """Mount the local demo on FastAPI, including Pipecat's development runner."""
    origin = f"http://127.0.0.1:{port}"
    if provider == "livekit":
        from livekit.plugins.kasamila import KasamilaAPI, KasamilaException

        required = ["LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET"]
    elif provider == "pipecat":
        from pipecat_kasamila import KasamilaAPI, KasamilaException

        required = ["OPENAI_API_KEY"] + (
            ["DAILY_API_KEY"] if transport == "daily" else []
        )
    elif provider == "elevenlabs":
        from runtime import KasamilaAPI, KasamilaException

        required = ["ELEVENLABS_AGENT_ID", "ELEVENLABS_API_KEY"]
    else:
        raise ValueError("Unknown integration")
    required += ["KASAMILA_AVATAR_ID", "KASAMILA_API_KEY"]
    if os.getenv("KASAMILA_MANAGED_MEDIA", "0") != "1":
        required.append("KASAMILA_RESOURCE_BASE_URL")

    @app.middleware("http")
    async def local_only(request: Request, call_next):
        host = request.headers.get("host")
        caller = request.headers.get("origin")
        if (
            request.client is None
            or request.client.host not in {"127.0.0.1", "::1"}
            or host != urlsplit(origin).netloc
            or (caller and caller != origin)
            or (request.method not in {"GET", "HEAD"} and caller != origin)
        ):
            return JSONResponse(
                {"error": "Open the loopback demo URL directly"}, status_code=403
            )
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        return response

    @app.get("/avatar")
    async def ui():
        return FileResponse(ROOT / "index.html")

    @app.get("/avatar.js")
    async def script():
        built = ROOT / "dist" / (provider + ".js")
        if not built.is_file():
            raise HTTPException(503, "Run npm ci and npm run build in voice-avatar")
        return FileResponse(built, media_type="text/javascript")

    @app.get("/api/health")
    async def health():
        return {
            "provider": provider,
            "missing": [n for n in required if not os.getenv(n)],
            "transport": transport,
            "daily": bool(os.getenv("DAILY_API_KEY")),
        }

    @app.post("/api/kasamila/session")
    async def session():
        if any(not os.getenv(n) for n in required):
            raise HTTPException(503, "Complete the server configuration")
        try:
            async with KasamilaAPI() as client:
                return await client.create_session(
                    origin=origin,
                    input_modes=["pcm_stream" if provider == "elevenlabs" else "rtc"],
                )
        except KasamilaException as exc:
            raise HTTPException(502, str(exc)) from None

    @app.post("/api/join")
    async def join():
        try:
            if provider == "livekit":
                return livekit_join()
            if provider == "elevenlabs":
                return await elevenlabs_join()
        except (aiohttp.ClientError, KeyError, ValueError, TimeoutError):
            raise HTTPException(
                502, "Provider configuration or authorization failed"
            ) from None
        raise HTTPException(404, "Use the Pipecat runner /start endpoint")

    print("Open " + origin + "/avatar")
    return app


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("provider", choices=("livekit", "elevenlabs"))
    args = parser.parse_args()
    uvicorn.run(install(FastAPI(), args.provider, 8788), host="127.0.0.1", port=8788)
