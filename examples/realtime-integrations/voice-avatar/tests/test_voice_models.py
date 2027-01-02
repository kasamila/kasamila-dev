"""Check the examples' actual SDK requests using synthetic replies and a local socket."""

import asyncio
import base64
import json
import secrets
from types import SimpleNamespace
from unittest.mock import AsyncMock

import httpx2
import pytest
from livekit.agents import llm
from pipecat.frames.frames import (
    InterruptionFrame,
    LLMContextFrame,
    TTSAudioRawFrame,
    TTSSpeakFrame,
)
from pipecat.tests.utils import WaitUntilFrame, run_test
from websockets.asyncio.client import connect
from websockets.asyncio.server import serve

import agent
import bot


@pytest.fixture
def chats(monkeypatch):
    """Capture JSON after framework defaults and OpenAI SDK serialization."""
    requests = []

    async def send(client, request, **kwargs):
        assert request.url.path.endswith("/chat/completions")
        body = json.loads(request.content)
        requests.append(body)
        chunk = {
            "id": "test",
            "object": "chat.completion.chunk",
            "created": 1,
            "model": body["model"],
            "choices": [
                {
                    "index": 0,
                    "delta": {"role": "assistant", "content": "Hello."},
                    "finish_reason": "stop",
                }
            ],
        }
        return httpx2.Response(
            200,
            request=request,
            headers={"content-type": "text/event-stream"},
            content=f"data: {json.dumps(chunk)}\n\ndata: [DONE]\n\n",
        )

    monkeypatch.setattr(httpx2.AsyncClient, "send", send)
    return requests


@pytest.mark.parametrize("interrupt", [False, True])
def test_pipecat_speaks_streamed_text(monkeypatch, chats, interrupt):
    pcm = b"\x03\x00" * 2400
    events = []
    urls = []
    completed = asyncio.Event()

    async def send_audio(socket, turn, samples):
        await socket.send(
            json.dumps(
                {
                    "type": "response.output_audio.delta",
                    "response_id": turn,
                    "delta": base64.b64encode(samples).decode(),
                }
            )
        )

    async def realtime(socket):
        async for message in socket:
            event = json.loads(message)
            events.append(event)
            if event["type"] == "response.cancel":
                # A late packet from an interrupted turn must never reach the speaker.
                await send_audio(socket, event["response_id"], b"\x01\x00" * 2400)
            if event["type"] == "response.create":
                stale = interrupt and len(events) == 2
                turn = "interrupted" if stale else "reply"
                response = {"id": turn, "metadata": event["response"]["metadata"]}
                await socket.send(
                    json.dumps({"type": "response.created", "response": response})
                )
                if stale:
                    continue
                await send_audio(socket, turn, pcm)
                response["status"] = "completed"
                await socket.send(
                    json.dumps({"type": "response.done", "response": response})
                )
                completed.set()

    async def exercise():
        stt, text, speech = bot.openai_services("fixture")
        assert stt.settings.model == "gpt-transcribe"
        assert isinstance(speech, bot.OpenAIRealtimeTTSService)
        async with serve(realtime, "127.0.0.1", 0) as server:
            port = server.sockets[0].getsockname()[1]

            async def local_connect(uri, **kwargs):
                urls.append(uri)
                return await connect(f"ws://127.0.0.1:{port}", proxy=None)

            monkeypatch.setattr(speech, "_websocket_connect", local_connect)
            context = bot.LLMContext([{"role": "user", "content": "Say hello."}])
            frames = []
            if interrupt:
                frames.extend(
                    [
                        TTSSpeakFrame("First turn."),
                        WaitUntilFrame(lambda: len(events) == 2),
                        InterruptionFrame(),
                        WaitUntilFrame(lambda: len(events) == 3),
                    ]
                )
            frames.extend([LLMContextFrame(context), WaitUntilFrame(completed.is_set)])
            down, _ = await run_test(
                bot.Pipeline([stt, text, speech]), frames_to_send=frames
            )
            return [f for f in down if isinstance(f, TTSAudioRawFrame)]

    audio = asyncio.run(exercise())
    assert [b["model"] for b in chats] == ["gpt-6-luna"]
    assert chats[0]["reasoning_effort"] == "none" and chats[0]["stream"]
    assert urls == ["wss://api.openai.com/v1/realtime?model=gpt-realtime-2.1-mini"]
    expected = ["session.update", "response.create"]
    if interrupt:
        expected.extend(["response.cancel", "response.create"])
        assert events[2]["response_id"] == "interrupted"
    assert [e["type"] for e in events] == expected
    assert events[0]["session"]["audio"]["output"]["format"] == {
        "type": "audio/pcm",
        "rate": 24000,
    }
    reply = events[-1]["response"]
    assert reply["conversation"] == "none"
    assert reply["audio"]["output"]["voice"] == "alloy"
    assert reply["input"][0]["content"][0]["text"].strip() == "Hello."
    assert b"".join(f.audio for f in audio) == pcm
    assert all(f.sample_rate == 24000 and f.num_channels == 1 for f in audio)


def test_livekit_inference_uses_luna(monkeypatch, chats):
    for name in ("LIVEKIT_API_KEY", "LIVEKIT_API_SECRET"):
        monkeypatch.setenv(name, secrets.token_hex(32))
    monkeypatch.setenv("LIVEKIT_URL", "wss://example.invalid")
    monkeypatch.setenv("KASAMILA_AVATAR_ID", "100000000001")
    monkeypatch.setenv("KASAMILA_TEMPLATE_CODE", "001")

    async def start(session, *, room, agent):
        context = llm.ChatContext()
        context.add_message(role="user", content="Say hello.")
        async with session.llm.chat(chat_ctx=context) as stream:
            chunks = [chunk.delta.content async for chunk in stream if chunk.delta]
        assert "Hello." in chunks
        await session.llm.aclose()

    monkeypatch.setattr(agent.AgentSession, "start", start)
    participant = SimpleNamespace(identity="agent", set_attributes=AsyncMock())
    room = SimpleNamespace(isconnected=lambda: True, local_participant=participant)
    asyncio.run(agent.start_agent(SimpleNamespace(connect=AsyncMock(), room=room)))
    assert [b["model"] for b in chats] == ["openai/gpt-6-luna"]
    assert chats[0]["reasoning_effort"] == "none" and chats[0]["stream"]
