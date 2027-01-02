# Put a face on a voice agent

The browser plays one copy of agent audio and uses it to animate a V8.5 avatar. The server issues a short-lived Kasamila session for one visitor. LiveKit and Pipecat keep their normal voice pipeline. ElevenLabs supplies the agent and microphone handling through its JavaScript SDK.

| Provider | Start here | Audio into Kasamila |
| --- | --- | --- |
| LiveKit Agents | [Plugin guide](../livekit/docs/avatar.md) · [agent](agent.py) · [browser](livekit.js) | Remote agent track |
| Pipecat | [Community integration](../pipecat/README.en.md) · [bot](bot.py) · [browser](pipecat.js) | Daily bot audio or SmallWebRTC remote audio |
| ElevenLabs Agents | [Tutorial](../elevenlabs/docs/elevenlabs.md) · [browser](elevenlabs.js) | WebSocket PCM16 and interruption events |

## Prepare the local demo

Use Python 3.12, Node.js 22+, a current browser with microphone access and one published Kasamila V8.5 template. Clone [kasamila-dev](https://github.com/kasamila/kasamila-dev) and run these commands in the same shell. Use a separate virtual environment for each provider.

```sh
cd examples/realtime-integrations/voice-avatar
python -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
npm ci --ignore-scripts
npm run build
cp .env.example .env
```

In PowerShell use `.\.venv\Scripts\Activate.ps1` and `Copy-Item .env.example .env`. Edit the server's `.env`. Set only the credentials for your chosen provider.

| Setting | Value |
| --- | --- |
| `KASAMILA_API_KEY` | Server key with Runtime creation access in the template's workspace |
| `KASAMILA_AVATAR_ID` | Twelve digits from your catalog |
| `KASAMILA_TEMPLATE_CODE` | Three digits, including leading zeros |
| `KASAMILA_RESOURCE_BASE_URL` | Standard delivery uses SDK 3.1.7. Supply the HTTPS directory URL ending in `/` for this exact template and version. Allow the SDK player frame’s exact `Origin` on the media host. Use the demo page origin for the session. |
| `KASAMILA_MANAGED_MEDIA` | Set to `1` **only** for templates with managed delivery enabled. Omit the directory. The server then requests SDK 3.1.9. |

Allow the exact page origin on the key, including the port. Use `http://127.0.0.1:8788` for LiveKit and ElevenLabs, or `http://127.0.0.1:7860` for Pipecat. Restart after changing the environment and reload the document when changing Web SDK versions. See [V8.5 media setup](https://www.kasamila.com/portal/docs/native-v8?lang=en).

## LiveKit

Set `LIVEKIT_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` for one LiveKit Cloud project with Inference enabled. The agent uses `openai/gpt-6-luna` via [LiveKit Inference](https://docs.livekit.io/agents/models/llm/openai/), with Deepgram Nova-3 and Cartesia Sonic-3. No separate OpenAI key is needed on this route. Install the local plugin and start the agent.

```sh
python -m pip install ../livekit/packages/livekit-plugins-kasamila
python agent.py dev
```

In another terminal, activate the same environment in this directory and run `python server.py livekit`. Open [the demo](http://127.0.0.1:8788/avatar). The web server creates a fresh room and dispatches `kasamila-avatar`. The example uses LiveKit Inference for speech recognition, language generation and synthesis. Replace the three model clients in `agent.py` to keep an existing stack.

## Pipecat

Set `OPENAI_API_KEY` for an OpenAI project with transcription, chat and Realtime access. The bot uses Pipecat 1.19.0 with `gpt-transcribe`, `gpt-6-luna` and [OpenAIRealtimeTTSService](https://docs.pipecat.ai/api-reference/server/services/tts/openai) (`gpt-realtime-2.1-mini`, voice `alloy`). Allow outbound HTTPS and WebSocket connections to `api.openai.com`. Both examples set Luna's reasoning effort to `none` for short spoken turns.

**Upgrading the January 1 example** — Update the example source, reinstall the bot extra below and restart the bot. For LiveKit, update `agent.py` and restart the agent. The [OpenAI retirement schedule](https://developers.openai.com/api/docs/deprecations/) lists January 6, 2027 for the old Speech API models and January 14 for GPT-4.1 and GPT-4.1 mini. The new TTS service uses a Realtime WebSocket. Changing only the model name on the old HTTP speech endpoint will fail. If exact wording matters, check the spoken output against the text.

Use SmallWebRTC for a local call.

```sh
python -m pip install --upgrade "../pipecat/packages/pipecat-kasamila[bot]"
python bot.py -t webrtc --host 127.0.0.1 --port 7860 --allowed-origins http://127.0.0.1:7860
```

For Daily, use a host supported by `daily-python`, set `DAILY_API_KEY` and run these commands instead.

```sh
python -m pip install --upgrade "../pipecat/packages/pipecat-kasamila[bot,daily]"
python bot.py -t daily --host 127.0.0.1 --port 7860 --allowed-origins http://127.0.0.1:7860
```

Open [the avatar page](http://127.0.0.1:7860/avatar) on the runner's origin. The page selects the configured transport and calls the Pipecat runner's `/start` endpoint. The browser and bot must agree on the transport. For the first run allow time for model and tokenizer downloads.

## ElevenLabs

Set `ELEVENLABS_API_KEY` and `ELEVENLABS_AGENT_ID` for a conversational agent with PCM16 output. Run `python server.py elevenlabs` and open [the demo](http://127.0.0.1:8788/avatar). See the [walkthrough](../elevenlabs/docs/elevenlabs.md) for output formats and interruption handling.

## Check a call

1. Select **Start call**, allow microphone access and speak. Check that only the agent's response moves the lips and that you hear one voice.
2. Interrupt a long reply. The old reply should stop and the next one should play once. A visitor speaking alone should never animate the avatar.
3. End the call and verify that the microphone indicator disappears and the Runtime session is released. Start again with fresh credentials. Test a transport disconnect and let a separate test session reach the expiry returned by `prepareSpeech()`.
4. If the avatar is silent, check agent dispatch, selected template, transport, browser playback permissions and media CORS. Inspect status codes without printing tokens, authorization headers, room credentials or signed URLs.

[Standard Kasamila pricing](https://www.kasamila.com/pricing/?lang=en) includes one hour on signup and then US$1 per session-hour. The default account limit is 100 independent sessions. New keys start at 20 sessions. You can request up to 10,000 at no extra fee for raising the limit. Runtime usage, transport and voice AI costs still apply.

## Use in your application

The loopback server is a local example. In production, authenticate users before creating **either** session, authorize the template and room on the server, rate-limit creation, bind the allowed origin, disable caching, restrict browser access and redact logs. Do not forward client-supplied origins, arbitrary rooms, API keys or asset directories. A LiveKit room token, a Pipecat transport credential and an ElevenLabs signed URL each serve a different purpose from the Kasamila Runtime token.

The example builds from package source. To integrate elsewhere, install a Python wheel or the package directory. Use `npm pack` inside a JavaScript package directory and install the resulting `.tgz` in the consuming project. No public registry publication is implied. Use one visible `<kasamila-avatar>` with nonzero width and height. Only its player should render the agent audio. The voice client owns its microphone and connection.

## Offline checks

After installing the common requirements and JS dependencies, install the server helpers with the Pipecat bot extra. Tests inspect serialized model requests, feed synthetic audio through a loopback WebSocket and check interruption handling. They use a temporary LiveKit signing key and require no provider accounts.

```sh
python -m pip install ../livekit/packages/livekit-plugins-kasamila "../pipecat/packages/pipecat-kasamila[bot]" pytest httpx httpx2
python -m pip check
python sync.py --check
python -m pytest -q tests
npm test
npm run build
```

Edit `runtime.py` and `runtime.js` here and run `python sync.py` to refresh their distribution copies. The wheels and tarballs include these files so they also work outside this repository.
