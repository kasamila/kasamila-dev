# Kasamila developer resources

[V8.5 full-head setup and rollback](examples/geometry-runtime-web/README.en.md) · SDK 3.1.2 · [Idle motion, eye modes and pose controls](docs/native-v8.en.md)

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

- [Native V8 integration and encrypted resource hosting](docs/native-v8.en.md)
- [API / SDK and MCP/Agent quick start](docs/api_v1_runtime_integration_guide.en.md)
- [Geometry models and HLS media](docs/api_v1_geometry_runtime_guide.en.md)
- [Developer handbook](docs/kasamila_api_and_sdk_guide.en.md)
- [Third-party SDK upgrade guide](docs/sdk_1_11_0_third_party_migration.en.md)
- [Workspace / Key concurrency](docs/runtime_concurrency_api_sdk_upgrade_20260923.en.md)
- [Integration examples and roadmap](docs/integration-examples.en.md)
- [Release notes](CHANGELOG.md)

Every guide has an English/Chinese language switch. Guide filenames preserve earlier compatibility; the [native geometry](examples/geometry-runtime-web/README.md) and [voice](examples/realtime-integrations/README.en.md) examples target SDK **3.0.17** on V8-enabled deployments with published roles. SDK 2.1.0 guides cover existing integrations.
SDK 2.1.0 adds encrypted resources and automatic temporary licensing; pinned 2.0.0 remains supported.
Verify availability through the production release registry and complete application acceptance before cutover.
Examples load the official SDK from Kasamila, not a copied rendering core.
Example Avatar ID `999000000001` is fictional; replace it with a template accessible to your Key.

## Runnable examples

- [Geometry browser demo](examples/geometry-runtime-web/README.en.md)
- [PCM / RTC audio bridge](examples/audio-bridge/README.en.md)
- [Thirteen voice integrations and an embeddable livestream host](examples/realtime-integrations/README.en.md)

Requires Node.js 20+. Python 3 and FFmpeg/ffprobe are needed only to package your canonical media.

```bash
cd examples/geometry-runtime-web
npm ci
# Configure backend-only KASAMILA_API_KEY, KASAMILA_AVATAR_ID,
# APP_ORIGIN and KASAMILA_MEDIA_DESCRIPTOR as documented.
npm start
```

The server binds to localhost and is not a production authentication gateway.
Protect token issuance with your own login, template authorization and rate limits.
Ordinary Runtime Sessions are billed while running, even when silent/hidden. End them with `destroy()` or authorized Session termination; stopping audio is not enough.
Portal's login-bound previews are free and cannot be reused by third-party applications.

## Local checks without billed Sessions

From the repository root:

```bash
node --test examples/audio-bridge/bridge.test.mjs
python scripts/package_template_hls.py --help
```

Repository CI tests the bridge contract and example syntax/dependencies. It does not claim credentialed production playback or provider end-to-end validation.

## Platform adapters

New: [Grok, ElevenLabs, existing Vapi assistants, Deepgram, Hume EVI and Dify knowledge-base voice](examples/realtime-integrations/voice-platforms/README.en.md). [OBS Browser Source / Streamlabs host](examples/realtime-integrations/obs-streamlabs/README.en.md) shares transparent output, audio input, queue, interruption, scene layouts and explicit session termination. [Multilingual blog sources](content/blog/README.md) provide fifteen actual language versions and machine-readable Markdown.

OpenAI Realtime, Gemini Live, Qwen, TEN, LiveKit Agents, Pipecat and Doubao examples are now available in the [realtime integration suite](examples/realtime-integrations/README.en.md) (Node.js 22+).
Cloud relays, RTC adapters and the official-demo Doubao hook have different setup requirements. Local contract tests do not claim credentialed provider end-to-end certification.

## Publication policy

Publish reviewed consumer-facing documents, examples and upgrade notes only.
Never commit permanent/session Keys, provider credentials, signed asset URLs, private template IDs, customer media or internal audits.
API/SDK updates must update the guide, changelog, compatibility notes and affected examples together.

Portal's Developer Center points here for documentation and releases; [blog tutorials](https://www.kasamila.com/portal/blog) remain on the site. Existing site-guide URLs remain compatible.
Documentation is available in English and Chinese; this does not claim full translations into all Portal UI languages.
License: [Apache-2.0](LICENSE); external dependencies retain their own licenses.

## SDK 2 migration

[Immutable Runtime release contract and upgrade checklist](docs/sdk_2_runtime_release_contract.en.md)
Pinned is the default. New stable releases do not hot-swap active sessions or force pinned integrations to upgrade.

- [SDK 2.1 encrypted Runtime / AILIVE upgrade](docs/sdk_2_1_protected_runtime.en.md)


## Application demos

[Try the anonymous website demo](https://www.kasamila.com/portal/apps). [Run the realtime chat example](examples/realtime-chat/README.en.md) with OpenAI, Gemini, Qwen, Grok or Doubao.
