# Realtime avatar chat

Use a V8-enabled environment and [the full repository](https://github.com/kasamila/kasamila-dev/tree/main/examples/realtime-chat). Keep `examples/shared/v8_contract.py` next to the example directory. Follow [resource setup](https://github.com/kasamila/kasamila-dev/blob/main/examples/geometry-runtime-web/README.en.md) before running the server. It checks the published SDK 3.0.12 pin before opening a session. The defaults are `KASAMILA_STYLE=C` and `KASAMILA_EMOTION=Neutral`.

[English](README.en.md) | [简体中文](README.md)

The anonymous [Kasamila application demo](https://www.kasamila.com/portal/apps) uses the V8 example with SDK 3.0.12 and the PCM bridge from `audio-bridge`. This example adds text input/transcripts, microphone PCM, provider adapters and interruption. It changes no SDK code, geometry inference or mouth rendering. YouTube/Twitch and commerce cards on the website are upcoming scenarios.

## Run locally

Use Python 3.11+, a browser supporting AudioWorklet, HTTPS or localhost, and a supported Kasamila template. In this folder:

```sh
python -m venv .venv
# Activate your virtual environment, then:
python -m pip install -r requirements.txt
# Set the environment variables listed in .env.example securely in your shell.
python -m uvicorn server:app --host 127.0.0.1 --port 8792
```

Open `http://127.0.0.1:8792/portal/apps/chat`. Add this Origin to your dedicated Kasamila Runtime Key. Set `KASAMILA_RESOURCE_BASE_URL` to the HTTPS directory holding the verified V8 manifest and encrypted objects. Include the trailing slash. Runtime time and concurrency are charged to your account. This example does not read `.env` automatically; use your deployment's secure environment loader. Never commit credentials.

Choose `VOICE_PROVIDER`: `openai`, `gemini`, `qwen`, `grok` or `doubao`. Set `VOICE_API_KEY`; optionally set `VOICE_MODEL`, `VOICE_NAME`, `VOICE_ENDPOINT` and `AGENT_INSTRUCTIONS`. Doubao defaults to 3.0 full duplex (model `1.2.6.1`, `/api/v3/duplex/realtime/dialogue`). Put the new speech-console API Key in `VOICE_API_KEY`; App ID/App Key are optional. For legacy authentication set `DOUBAO_AUTH=legacy` with `DOUBAO_APP_ID` (3.0 adds its fixed App Key automatically; `DOUBAO_APP_KEY` is only needed by the legacy binary transport); request mono `pcm_s16le` output, not default float32/Opus. Account permissions, supported model names and voices depend on each provider. These adapters have protocol tests; live provider validation requires your own enabled account.

## Data flow and controls

Browser microphone audio goes to the application server and the selected AI service. Returned mono PCM16 at 24 kHz drives `setPcmStream` through the existing PCM bridge. Microphone input is 24 kHz for OpenAI/Grok and 16 kHz for Gemini/Qwen/Doubao. Only AI output drives the avatar. Responses also appear as text. Doubao 3.0 supports voice queries and captions; its documented text submission synthesizes specified speech rather than asking a question. Use another channel for text chat. Server VAD supports automatic interruption. The interrupt button stops playback and cancels the provider response. Gemini receives a stop-speaking instruction; Doubao 3.0 uses native `response.cancel`, clears playback on ASR start, sends microphone mute/unmute events, requests 24kHz PCM16, and awaits `session.closed` during graceful shutdown. The legacy binary transport remains available. These provider-specific behaviors need live acceptance tests.

Permanent provider and Runtime keys stay on the server. Browser tickets are single-use; they are sent in the first WebSocket frame, not a URL. The local example closes sessions after three minutes and calls Runtime `sessions/end`. Page unload destroys the SDK player. The example does not persist conversations; each AI provider has its own retention policy. Avoid sensitive data.

This loopback starter does not include public-hosting abuse controls or a credential-management UI. The website implementation provides Admin-only encrypted settings, published-public-avatar allowlists, per-IP request limits and dedicated Runtime Key concurrency limits. Add equivalent controls before exposing this starter to the Internet. Review model prompts and guardrails for your scenario; prompts do not guarantee content filtering.

## Official protocol references

- [OpenAI Realtime events](https://developers.openai.com/api/reference/resources/realtime/client-events)
- [Gemini Live WebSocket](https://ai.google.dev/gemini-api/docs/live-api/get-started-websocket)
- [Qwen Realtime events](https://www.alibabacloud.com/help/en/model-studio/client-events)
- [Grok voice](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech)
- [Doubao realtime protocol](https://docs.volcengine.com/docs/DoubaoVoice/endtoend-realtime-voice-full-duplex-version?lang=zh)

Qwen 3.8 requires `VOICE_ENDPOINT=wss://WORKSPACE_ID.cn-beijing.maas.aliyuncs.com/api-ws/v1/realtime` (Beijing), or the Singapore `ap-southeast-1` domain. The default model is `qwen3.8-omni-flash-realtime` and voice is `Tina`. The API key must have access to that workspace.


## Mobile startup

Avatar preparation and voice connection have separate status messages. Voice admission is requested after the avatar is ready, with a three-minute deadline covering the entire startup. Cancellation cleans up late initialization results. If the browser suspends audio, tap the audio activation button. Shopify starts its two-minute inactivity timer only after connecting. These are application-layer changes; the Kasamila API, SDK and mouth models are unchanged.

Portal also waits for presented avatar video frames before voice admission; metadata alone is insufficient. A poster covers loading or buffering, playback blocks expose a user-gesture button, and persistent missing frames or decoding errors end with a retry message. The monitor does not rewrite SDK mouth rendering, frame callbacks, or geometry timelines.

With SDK 3.0.12, downloading and initializing the selected speech model and first playable frame has a default allowance of 900 seconds without consuming runtime. Use the server’s `v8_clock.prepare_until` as the deadline. The seat stays occupied and the SDK renews 120-second grants. Wait for `player.prepareSpeech()` before opening a voice connection. Use the returned `expires_at` for the active deadline. Automatic speech preparation starts the clock as soon as it succeeds. For user-controlled startup choose `poster`. Always close the player with `destroy()`.
