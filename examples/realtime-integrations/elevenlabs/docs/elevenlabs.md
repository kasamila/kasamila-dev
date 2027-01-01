# How to add a real-time digital human to an ElevenLabs agent

If you already have an ElevenLabs conversational agent, you can give it a face without changing its voice or prompt. The ElevenLabs JavaScript SDK captures the visitor's microphone and receives the reply. Kasamila plays that reply and animates the avatar in the same browser.

[Run the sample](../../voice-avatar/README.md) · [Browser entry point](../../voice-avatar/elevenlabs.js) · [PCM adapter](../audio.mjs) · [Token server](../../voice-avatar/server.py)

## 1. Choose the audio format

In ElevenLabs Agents, pick a conversational agent and configure its agent output as 16-bit mono PCM. Start with `pcm_16000`. The example also accepts 8, 22.05, 24, 32, 44.1 and 48 kHz PCM. Check the actual rate in the session metadata. A microphone's sample rate tells you nothing about the agent's reply.

Use the [ElevenLabs JavaScript SDK](https://elevenlabs.io/docs/eleven-agents/libraries/java-script) in WebSocket mode. The example relies on its base64 audio callback. A WebRTC media track requires a different adapter.

## 2. Start the local example

You need Python 3.12, Node.js 22+, an ElevenLabs agent and a published V8.5 avatar. In a fresh virtual environment, start at the root of [kasamila-dev](https://github.com/kasamila/kasamila-dev).

```sh
cd examples/realtime-integrations/voice-avatar
python -m pip install -r requirements.txt
npm ci --ignore-scripts
npm run build
cp .env.example .env
```

Set `ELEVENLABS_API_KEY` and `ELEVENLABS_AGENT_ID` in the local server's `.env`. The key must be able to request a signed conversation URL for this agent. Set `KASAMILA_API_KEY`, `KASAMILA_AVATAR_ID` and `KASAMILA_TEMPLATE_CODE`. Allow the exact origin `http://127.0.0.1:8788` on the Kasamila key.

For a self-hosted template, point `KASAMILA_RESOURCE_BASE_URL` to the encrypted resource directory, including the trailing slash. This uses Web SDK 3.1.7. If your catalog explicitly lists managed delivery, set `KASAMILA_MANAGED_MEDIA=1` and omit the directory. That path uses 3.1.9.

```sh
python server.py elevenlabs
```

Open [the local demo](http://127.0.0.1:8788/avatar). Select **Start call**, allow microphone access and ask a short question. Use **End call** to release the microphone and avatar.

## 3. Keep the credentials on the server

The server creates a Kasamila session with `input_modes=["pcm_stream"]`. The browser loads the returned SDK, checks the avatar and waits for `prepareSpeech()`. Once the avatar is ready, the server obtains a [signed conversation URL](https://elevenlabs.io/docs/api-reference/conversations/get-signed-url) for the configured agent. This ordering prevents a greeting from arriving while the model is still loading.

The browser receives two temporary credentials. Keep both out of logs, browser storage and page URLs. Use authenticated, rate-limited POST routes in production. The sample only accepts requests from the local demo.

## 4. Send the reply to a single speaker

The example uses `@elevenlabs/client` 1.45.0. Once `player` is ready and you have a fresh `signedUrl`, these are the main calls.

```js
import {Conversation} from "@elevenlabs/client";
import {agentOutput} from "../elevenlabs/audio.mjs";

const output = agentOutput(player, fail);
const conversation = await Conversation.startSession({
  signedUrl,
  connectionType: "websocket",
  ...output.callbacks,
  onError: fail,
  onDisconnect: end,
});
```

Here `fail` and `end` close the current call. The [sample UI](../../voice-avatar/ui.js) also handles cancellation during initialization. The adapter uses four callbacks.

| Callback | Behavior |
| --- | --- |
| `onConversationCreated` | Set the provider's playback volume to zero. Keep microphone input enabled. |
| `onConversationMetadata` | Read `agent_output_audio_format`. Stop if the format is missing, compressed or changes. |
| `onAudio` | Decode signed little-endian PCM16 and enqueue it into one readable stream. Kasamila plays and animates the same samples. |
| `onInterruption` | Invalidate pending playback, stop the avatar's old stream and start the next reply with a fresh stream. |

Avoid creating a player per packet. That can restart playback hundreds of times in a single answer. The adapter caps unread audio at four seconds. If the browser falls behind, the demo ends the call to prevent stale speech from playing later.

## 5. Verify a conversation

Ask the agent to count slowly. Interrupt after “three” and ask something different. You should hear one voice, see the first response stop and hear only the new answer. End the call, confirm the microphone light goes out, and start a second call. A new call should acquire fresh credentials.

If you hear an echo, look for a second audio renderer. If speech sounds too fast, compare the metadata to the actual PCM sample rate passed to `setPcmStream`. If the agent is ready but the face never appears, check the allowed origin, model directory, CORS and template delivery mode. Treat an expired Runtime clock as the end of a call.

## Cost and deployment

Rendering runs on the visitor's device. Keep your existing ElevenLabs agent and account. [Kasamila pricing](https://www.kasamila.com/pricing/?lang=en) includes one hour on signup, then US$1 per session-hour. The default account limit is 100 independent conversations. New keys start at 20. You can request a limit up to 10,000 at no extra fee for the increase. ElevenLabs usage is billed separately.

Deploy on HTTPS, authenticate visitors and release the conversation, audio adapter and avatar on both hangup and disconnect. Test actual latency, interruption and memory use on your target devices before rollout.
