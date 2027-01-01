# Kasamila · Real-time avatar API and Web SDK

Kasamila is a real-time avatar API and Web SDK that renders speech-driven avatars in each visitor’s browser. Keep your own TTS, ASR and LLM.

- **Concurrency** starts at 100 independent one-to-one sessions per account. Request up to 10,000 at no extra cost for capacity. New keys start at 20 sessions.
- **Turn latency** was under 200 ms on the [blog’s reference setup](https://www.kasamila.com/blog/geometric-vs-generative-avatars-cost-latency-control/?lang=en), from speech end to animation with the avatar loaded, including network and voice AI.
- **Lip motion** can follow within 30 ms of the client receiving playable audio when the player is ready and voice AI is fast.
- **Quality** at native resolution targets 60 fps for FLASH and 30 fps for PRO. In 64 single-session runs on Windows desktop Chrome 159 (i9-7900X), median browser refresh rates were 59.85 and 30.00 fps.
- **Standard runtime** costs US$1 per session-hour. Your AI services are billed separately.

[Real-time avatar API FAQ](https://www.kasamila.com/portal/docs/faq?lang=en) · [100 independent conversations](https://www.kasamila.com/blog/one-avatar-100-independent-conversations/?lang=en) · [Pricing](https://www.kasamila.com/pricing/?lang=en)

[V8.5 full-head setup and review](examples/geometry-runtime-web/README.en.md) · SDK 3.1.7 / 3.1.9 · [Idle motion, eye modes and pose controls](docs/native-v8.en.md)

[English](README.md) | [简体中文](README.zh.md)

Public API/SDK documentation, upgrade notes and runnable examples for [Kasamila](https://www.kasamila.com/portal).
The system core remains private. This repository contains no training Worker, backend business code, customer media, geometry models or credentials.

## API base URL and public avatar IDs

Use `https://www.kasamila.com` as `KASAMILA_API_BASE`. If you copied an earlier livestream `.env.example`, update your existing `.env` too.

Query public avatars from your backend with your API Key:

```bash
curl --fail-with-body \
  'https://www.kasamila.com/api/v1/runtime/catalog?visibility=public&limit=50' \
  -H "Authorization: Bearer ${KASAMILA_API_KEY}"
```

Read `data.items[].avatar_id` and each item's `templates[].template_code`. Follow `data.next_cursor` for additional pages. Public avatars still require an API Key for this API; keep the Key on your backend. See the [catalog integration guide](docs/api_v1_runtime_integration_guide.en.md).

## Documentation and releases

- [Native V8.5 integration and encrypted resource hosting](docs/native-v8.en.md)
- [API / SDK and MCP/Agent quick start](docs/api_v1_runtime_integration_guide.en.md)
- [Full-head rendering and hosting](docs/api_v1_geometry_runtime_guide.en.md)
- [Developer handbook](docs/kasamila_api_and_sdk_guide.en.md)
- [Third-party SDK upgrade guide](docs/sdk_1_11_0_third_party_migration.en.md)
- [Workspace / Key concurrency](docs/runtime_concurrency_api_sdk_upgrade_20260923.en.md)
- [Integration examples and roadmap](docs/integration-examples.en.md)
- [Release notes](CHANGELOG.md)

New Kasamila templates use V8.5. Standard delivery uses Web SDK 3.1.7. Supported managed templates use 3.1.9. Preview in Workspace before integrating with your own application. See the [V8.5 full-head guide](https://www.kasamila.com/portal/docs/native-v8?lang=en).

## Run the browser example

Run from the repository root. Keep the API key in the server environment. Follow [resource hosting](docs/native-v8.en.md) to stage one encrypted family. Set `KASAMILA_AVATAR_ID`, `KASAMILA_TEMPLATE_CODE`, `KASAMILA_RESOURCE_BASE_URL` and `APP_ORIGIN`. Allowlist the same page origin for the key.

```sh
node examples/geometry-runtime-web/server.mjs
```

The browser example defaults to V8.5, SDK 3.1.7 and Flash. Keep explicit older pins only for private integrations with matching resources. Before public deployment, add authentication, per-template authorization and rate limits.

- [Geometry browser demo](examples/geometry-runtime-web/README.en.md)
- [PCM / RTC audio bridge](examples/audio-bridge/README.en.md)
- [Thirteen voice integrations and an embeddable livestream host](examples/realtime-integrations/README.en.md)

## Local checks without billed Sessions

From the repository root:

```bash
node --test examples/audio-bridge/bridge.test.mjs
python scripts/package_template_hls.py --help
```

Repository CI tests the bridge contract and example syntax/dependencies. It does not claim credentialed production playback or provider end-to-end validation.

## Platform adapters

New: [Grok, ElevenLabs, existing Vapi assistants, Deepgram, Hume EVI and Dify knowledge-base voice](examples/realtime-integrations/voice-platforms/README.en.md). [OBS Browser Source / Streamlabs host](examples/realtime-integrations/obs-streamlabs/README.en.md) shares transparent output, audio input, queue, interruption, scene layouts and explicit session termination. [Multilingual blog sources](content/blog/README.md) provide fifteen actual language versions and machine-readable Markdown.

[LiveKit plugin](examples/realtime-integrations/livekit/docs/avatar.md) · [Pipecat browser and Python packages](examples/realtime-integrations/pipecat/README.en.md) · [ElevenLabs Agents tutorial](examples/realtime-integrations/elevenlabs/docs/elevenlabs.md) · [Run a voice agent](examples/realtime-integrations/voice-avatar/README.md)

OpenAI Realtime, Gemini Live, Qwen, TEN, LiveKit Agents, Pipecat and Doubao examples are now available in the [realtime integration suite](examples/realtime-integrations/README.en.md) (Node.js 22+).
Cloud relays, RTC adapters and the official-demo Doubao hook have different setup requirements. Local contract tests do not claim credentialed provider end-to-end certification.

## Publication policy

Publish reviewed consumer-facing documents, examples and upgrade notes only.
Never commit permanent/session Keys, provider credentials, signed asset URLs, private template IDs, customer media or internal audits.
API/SDK updates must update the guide, changelog, compatibility notes and affected examples together.

Portal's Developer Center points here for documentation and releases; [blog tutorials](https://www.kasamila.com/portal/blog) remain on the site. Existing site-guide URLs remain compatible.
Documentation is available in English and Chinese; this does not claim full translations into all Portal UI languages.
License: [Apache-2.0](LICENSE); external dependencies retain their own licenses.

## Application demos

[Try the anonymous website demo](https://www.kasamila.com/portal/apps). [Run the realtime chat example](examples/realtime-chat/README.en.md) with OpenAI, Gemini, Qwen, Grok or Doubao.
