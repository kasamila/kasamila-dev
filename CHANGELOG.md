# Public developer resources

## V8.5 template workflow and client examples

New integrations use the full-head workflow and Web SDK 3.1.7. The browser example verifies the release and its capabilities before it requests a session. The resource staging tool selects the full-head distribution by default. Existing private integrations can keep their pinned version and matching resources.

Workspace now reserves one creation credit on submission. A supported video or photo proceeds to preview automatically. Approval consumes the credit and activates the template. On rejection, the hold is released and the previous approved version remains available.

The TypeScript declarations are under `examples/shared/types`. The standalone chat example now includes just its own navigation translations and links to the current hosted demos.

## OBS loading and recovery in SDK 3.1.7

Refresh the YouTube or Twitch browser source in OBS to use the new player. Keep the same source URL. Open pages keep their version on renewal. For a custom V8.5 integration, set `client.sdk_version` to `3.1.7` on new sessions and set `v8Preload: 'progressive'` in the player options.

While bytes arrive, `onV8Loading` reports an increasing `transferSequence` at the `resources` stage. The value counts progress notifications. It does not indicate a percentage. The player waits for authorization, the model, the first frame and speech readiness. It then spends up to 12 seconds preloading additional frames. Remaining preloads continue in the background. A slow connection can still cause buffering during playback.

If a speech or compute worker fails to start, the player tries the same module in another worker and can run it in the isolated frame as a last resort. Sharing the rendering thread can lower frame rates. Admitted work is never replayed. Authorization and integrity checks still apply. Remove the `progressive` option when rolling back to `3.1.6` or `3.1.5`.

## OBS startup recovery in SDK 3.1.6

Set `client.sdk_version` to `3.1.6` when creating a session. New OBS browser sources request startup recovery when connecting and keep that choice on renewal. Refresh the source page to opt in. The source URL stays the same. Existing documents keep their original selection.

If a decoder or compute worker fails without details or does not acknowledge startup within 12 seconds, the player runs the same module in its isolated frame before submitting any work. Sharing the rendering thread can lower the frame rate under load. The player never resends admitted tasks. Authorization and integrity checks still apply. To roll back, pin new sessions to `3.1.5`. Keep your encrypted assets, expression settings, poses and eye controls.

## Mobile speech and avatar switching in SDK 3.1.5

- Android keeps a longer queue of synchronized speech and camera frames and reuses the video decoder across compatible pages. Streamed speech may take slightly longer to start on a busy device.
- WebKit creates a fresh resource binding when you change avatars. Before the speech clock starts, the player can replace an unresponsive frame once. Authorization and integrity checks still apply.
- Pin new V8.5 sessions to 3.1.5. Encrypted assets and capabilities from 3.1.4 still work. SDK controls default to Neutral. V8 stays on 3.0.17.

## Mobile playback and speech startup in SDK 3.1.4

- Keep a stable camera image for each mobile render and align its timestamp with the mask and motion.
- Bound prefetch and model memory on WebKit. Release retired canvases when switching avatars.
- Account for the time origin of an audio context shared with the embedding page.

- Fix a wait before the first spoken frame when an audio device needs a longer lead. File playback and streamed PCM share the fix across WASM and WebGPU.
- Keep late display callbacks from increasing the audio buffer for the rest of the utterance.
- Pin new V8.5 sessions to 3.1.4. You can reuse the 3.1.3 assets and capabilities. V8 stays on 3.0.17 and SDK controls still default to Neutral.

## Expressions, tooth lighting and mobile playback in SDK 3.1.3

- Mobile playback presents complete frames at the original dimensions. Check idle and speech refresh rates separately in the playback result.
- The selected emotion also affects the cheeks and mouth corners during idle motion. Template eye mode retains the video's gaze and blinks.
- Live controls take effect at the next unpredicted A2F frame. Lighting on visible tooth surfaces accounts for contact with the lips.
- Website previews and demos start with a gentle smile. SDK and API clients keep the neutral default. The JavaScript and Python examples accept an optional `KASAMILA_STRENGTH` from 0 to 1.
- Set the full-head example to SDK 3.1.3 and check `v85-idle-expression-v1`. Pin 3.1.2 to go back to the previous behavior.

## Idle motion in SDK 3.1.2

- Full-head players continue the selected pose and eye mode before and after speech. An imported pose also drives a portrait while idle.
- Set the V8.5 pipeline in the browser example to select 3.1.2. JavaScript and Python check `v85-idle-motion-v1` before opening a session.
- SDK 3.1.1 remains available for full-head rollback. V8 continues to use 3.0.17.

## Full-head preview in SDK 3.1.1

- Check the runtime's advertised SDK capabilities before opting into full-head previews. Existing V8 examples still select 3.0.17 by default.
- Choose A2F eyelids and gaze with automatic or native blink timing, or retain a video's recorded eye motion independently of the head pose.
- List public poses and use the same relative track across video and portrait templates. A local GNM file uses the same motion limits and fixed camera.
- The web example documents the optional session fields, API endpoints, playback measurements and rollback.

## Streaming speech in SDK 3.0.17 · 2026-12-24

- The examples select 3.0.17 by default. Set `KASAMILA_SDK_VERSION=3.0.16` to keep the previous player.
- The player uses measured inference and delivery times to schedule streaming audio and facial motion. Existing session APIs and model choices are unchanged.
- The authenticated avatar list now accepts `scope=private` and `scope=public_ready` with independent pagination. Both return a total count.

## Adaptive transfers in SDK 3.0.16 · 2026-12-24

- V8 examples default to 3.0.16. Set `KASAMILA_SDK_VERSION=3.0.15` to pin the previous release.
- For eligible hosted resources, the player can move the unread suffix of an encrypted block to a recently measured faster route. This requires range support, matching identity headers and an authorized alternative. The player still verifies the complete block.
- Flash and Pro use the same delivery policy. Origin-only previews stay on the origin. V7 remains on SDK 2.1.0.

## Resumable downloads in SDK 3.0.15 · 2026-12-24

- V8 examples default to 3.0.15. To keep 3.0.14 set `KASAMILA_SDK_VERSION=3.0.14`.
- The hosted player can resume a partially saved encrypted block when the server supports byte ranges. The completed block must pass the same integrity check before use. An expired session still needs a fresh authorization.
- Flash remains the default, with Pro available as an option. V7 still uses SDK 2.1.0.

## Safari playback in SDK 3.0.13 · 2026-12-22

- V8 examples now select 3.0.13 by default. Pin KASAMILA_SDK_VERSION=3.0.12 to keep the previous player.
- The WebKit player uses a service-local key exchange and reports first-frame loading and decoding separately. Application authentication, model selection, and both hosted bundles remain compatible with 3.0.12.

## Flash and Pro in SDK 3.0.12 · 2026-12-21

- V8 samples start with Flash. Select Pro with `KASAMILA_V8_MODEL=pro`.
- For self-hosting, add the shared `?bundle=speech` ZIP beside each template. [Setup and switching](docs/native-v8.en.md).
- The geometry binding is smaller. Browser playback adapts to the device and reuses its speech engine between turns. V7 and older V8 pins retain their existing contracts.

## V8 example defaults in SDK 3.0.10 · 2026-12-20

- V8 examples request SDK 3.0.10 by default. Existing explicit SDK pins and the V7 path still work.
- JavaScript and Python check the speech clock, continuous playback and playback health capabilities for double-digit 3.0.x patches.
- The SDK reuses prepared speech sessions across turns and supports a classic worker on WebKit. Hosted portal downloads can use a short-lived mirror route. Self-hosted resources keep their configured URLs.

## V8 playback recovery in SDK 3.0.8 · 2026-12-19

- Retry interrupted encrypted blocks and show model verification, session creation and warmup separately.
- Reduce WebGPU model allocation and release old providers before switching. Prefer a working mobile GPU over an unmeasured CPU path.
- Report bounded failure categories and preserve the 3.0.7 pin and V7 default.

## Adaptive V8 playback in SDK 3.0.7 - 2026-12-18

- Request a high-performance adapter and compare complete inference windows on slow WebGPU devices.
- Support smaller GPU buffer limits. Applications can opt into fallback for an explicitly requested backend.
- Keep idle lips and teeth registered together and pace idle playback by source timestamps.
- Preserve earlier SDK pins and the V7 default.

## V8 face motion and mobile playback in SDK 3.0.6 · 2026-12-18

- Use one fitted face throughout idle video and speech. The chin, cheeks and upper lip move with the jaw.
- Distinguish a playable buffer from a complete download. Large roles keep loading verified pages during playback.
- Report generated, displayed and skipped frames separately. Android defaults to WASM and Canvas2D in automatic mode.
- Keep V7 on 2.1.0. Existing V8 applications can still pin 3.0.5 or an earlier published SDK.

## Playback health in SDK 3.0.5 · 2026-12-17

- Select inference and composition independently between utterances in a live V8 session.
- Report the active backends, available GPU vendor, observed refresh cadence and audio stalls.
- Keep the existing session clock and the verification checks on all model and playback assets.
- The V8 examples check for `v8-playback-health-v1` before starting. Earlier version pins and the V7 default remain supported.

## Continuous playback in SDK 3.0.4 · 2026-12-16

- Prepare the selected style’s video, geometry, textures and optional matte before starting the speech clock. Distinguish a first picture, a ready session and durable cache coverage.
- Keep the source playing between utterances and pass short PCM packets to the renderer in bounded groups.
- Pin V8 examples to the new capability. Keep existing pins supported and V7 on 2.1.0.

## Speech readiness in SDK 3.0.3 · 2026-12-16

- Use a server-confirmed speech clock for V8 sessions. Model downloads and initialization use a separate preparation window.
- Keep 120-second resource grants renewable. Start voice providers after speech readiness and use the confirmed session deadline.
- Preserve older pinned SDKs and release preparation seats on exit.

## V8 streaming startup · 2026-12-15

- Updated the example pin to SDK 3.0.2. Check for a published release before starting a session.
- Show the source frame before speech and prepare the selected avatar during an active voice session.
- Documented the optional preload setting, browser cache limits and continued support for older pins.

## V8 examples · 2026-12-15

- Added SDK 3.0.1 release checks and encrypted directory validation to the browser, chat and livestream servers.
- Fixed native frame startup and OBS resource handoff. Updated the LiveKit and Pipecat integration guides.
- Kept the explicit V7 path for existing templates. Verify the published SDK and template in the target environment before starting a session.

## Realtime voice examples · 2026-09-27

- SDK 2.1.0 examples for LiveKit Agents, Pipecat, TEN, OpenAI Realtime, Gemini Live, Qwen-Omni-Realtime and the official Doubao demo callback bridge.
- Shared backend Token issuance, caller-hosted HLS, mono PCM16/RTC inputs, interruption and explicit Runtime shutdown.
- Bilingual setup guides and offline adapter/relay tests. Provider credentials and paid-cloud E2E acceptance are not included.
- Portal preview adds localized, milestone-based template loading progress. No SDK version or Worker change.

## SDK 2.1.0 · 2026-09-27

- Encrypted V7 GLSL and ONNX packages, WASM envelope validation and automatic temporary Runtime licensing.
- Authorization/decryption failure stops playback and releases the lease; no plaintext fallback or watermark mode.
- Backend examples pin 2.1.0 and request protection capabilities. Media descriptors and public player calls remain unchanged.
- Bilingual [AILIVE upgrade checklist](docs/sdk_2_1_protected_runtime.en.md) / [中文升级清单](docs/sdk_2_1_protected_runtime.md).
- Pinned 2.0.0 remains supported. No Worker update or geometry retraining.
- Verify actual rollout through the production release registry; validate your application before cutover.

## SDK 2.0.0 released · 2026-09-27

- Breaking one-time client migration; SDK 1 is not supported by the new workflow.
- Immutable full packages, session-selected releases, pinned/stable/preview policies and capability negotiation.
- Session-pinned geometry generations/calibration, SRI bootstrap and bundled HLS/teeth assets.
- Bilingual migration documentation and updated runnable examples; Worker unchanged.
- Production deployment verified: 209 API/migration tests and 84 browser unit tests passed; cross-Origin Bootstrap/SRI and resource digests verified. Customer audio/device acceptance remains an integration rollout gate.


## 2026-09-27 · Bilingual guides and unified Developer Center

- English editions of all seven developer guides and both example READMEs.
- Default English repository home with a Chinese home and per-guide language links.
- Portal documentation and version navigation merged into a public GitHub Developer Center.
- Existing site guide/Markdown URLs remain compatible; English guide routes serve English bodies.
- Portal Chinese information-page and six-column avatar-grid fixes use a separate core CI/CD deployment.

Documentation/site changes only: **Web SDK stays 1.11.6; Runtime API contracts and Worker code are unchanged**.

## 2026-09-27 · Initial documentation and examples

- API/SDK, geometry/HLS, concurrency and third-party upgrade guides.
- Browser integration example targeting official Web SDK 1.11.6.
- PCM16 / RTC audio bridge and local contract tests.
- Independent canonical-video HLS packaging tool; no geometry training implementation.
- Historical example template IDs replaced with a fictional placeholder.

This is a documentation/example publication, **not a new SDK binary or API release**.
Provider-specific Gemini/GPT/LiveKit/Pipecat adapters are not yet delivered.
Release-specific notes should identify the actual production commit and verification state; this documentation publication is not a new SDK binary.
# 2026-10-02 — Voice agents and embeddable livestream host (examples only)

- Added Grok Voice Agent, ElevenLabs Agent, existing Vapi assistant transport, Deepgram Voice Agent, Hume EVI and Dify knowledge-base speech adapters.
- Added AI video-call customer-service UI and one OBS / Streamlabs avatar host with actual transparent-output validation, audio input, bounded FIFO, interruption, layouts, optional OBS scene RPC and explicit Runtime termination.
- Added operator-reviewed Streamlabs events and two fifteen-locale blog tutorials with Markdown / JSON reading links.
- SDK remains 2.1.0; no core Runtime, API or rendering release. Mocked contract tests are not credentialed vendor or OBS/Streamlabs certification.
