[简体中文](README.md) | [English](README.en.md)

# Pipecat + Kasamila SDK 3.1.7 / 3.1.9

## Community integration maintained by Kasamila

[Server helper](packages/pipecat-kasamila/README.md) · [Browser package](packages/kasamila-pipecat/README.md) · [Pipeline](../voice-avatar/bot.py) · [Browser example](../voice-avatar/pipecat.js) · [Changelog](CHANGELOG.md) · [Submission draft](PIPECAT_SUBMISSION.md)

Use Python 3.11+ for the bot. From [voice-avatar](../voice-avatar/README.md) install `python -m pip install --upgrade "../pipecat/packages/pipecat-kasamila[bot]"`. Follow the setup guide for the browser build and credentials. Run `python bot.py -t webrtc --host 127.0.0.1 --port 7860` and open `http://127.0.0.1:7860/avatar`. Daily needs the `[bot,daily]` extra and `-t daily`.

If you copied the January 1 example, update `bot.py`, reinstall the extra and restart. Speech recognition uses `gpt-transcribe`. The bot sends GPT-6 Luna replies to `OpenAIRealtimeTTSService` with `gpt-realtime-2.1-mini` and the Alloy voice. Enable OpenAI Realtime access and allow outbound WebSocket connections to `api.openai.com`.

Keep `transport.output()` after TTS in your Pipeline. Use `KasamilaAPI.create_session` in your authenticated backend and `attachPipecatAvatar` on the page before connecting. This is a source preview. Local checks used Pipecat 1.19.0, client-js 1.20.0, SmallWebRTC 1.12.1 and Daily transport 1.9.0. SmallWebRTC was tested with a local peer. Daily selection was tested with synthetic events. Live calls require separate provider credentials.

## Lightweight adapter for an existing player

Integration path: RTC. [Shared setup and lifecycle](../README.en.md).

Reuse an existing Pipecat bot endpoint and a matching WebRTC transport (Daily or SmallWebRTC). This package does not instantiate your STT/LLM/TTS pipeline. The Kasamila session must permit `rtc`.

```js
import {PipecatClient, RTVIEvent} from "@pipecat-ai/client-js";
import {SmallWebRTCTransport, WavMediaManager} from "@pipecat-ai/small-webrtc-transport";
import {bindPipecat} from "../providers/pipecat.mjs";
const client = new PipecatClient({
  transport: new SmallWebRTCTransport({mediaManager: new WavMediaManager(480)}), enableMic: true, enableCam: false,
});
const detach = bindPipecat({
  client, RTVIEvent, player, transport: "webrtc", onError: error => console.error(error.message),
});
await client.startBotAndConnect({endpoint: location.origin + "/api/start"});
// End button:
await detach();
await client.disconnect();
await player.destroy();
```

Your `/api/start` must authenticate the user and return the transport's expected connection parameters. Daily reads `tracks().bot.audio`. SmallWebRTC listens for remote audio events. Both exclude local audio. Do not mount PipecatClientAudio or another speaker component. Bot-ready and track-replacement events reattach the correct track. Verify framework-native barge-in and remove listeners on unmount.

Protocol reference: [Official Pipecat documentation](https://docs.pipecat.ai/api-reference/client/js/client-methods). Checked 2026-09-27; account/model availability must be verified by you. Synthetic contract tests are not paid provider acceptance.
