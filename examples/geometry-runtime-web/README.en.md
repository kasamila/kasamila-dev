[English](README.en.md) | [简体中文](README.md)

# Kasamila Geometry Runtime browser example

[Get the example](https://github.com/kasamila/kasamila-dev/tree/main/examples/geometry-runtime-web) · [Shared session options](https://github.com/kasamila/kasamila-dev/blob/main/examples/shared/v8-contract.mjs)

Use the supplied `config/v8.env.example` settings for V8.5 and SDK 3.1.7. Full-head is the default. Run it from the public repository root and keep `examples/shared` alongside it. Your server exchanges an API key for a short-lived session. The browser loads the selected SDK and encrypted files from your host. The local demo listens on loopback. Add user authentication, template authorization and rate limits before exposing a session endpoint.

## Preview a managed private build

On the server set `KASAMILA_SDK_VERSION` to `3.1.9` and `KASAMILA_CANDIDATE_JOB_ID` to the pending job ID on the Workspace review card. Match the avatar and template IDs on that card. Omit `KASAMILA_RESOURCE_BASE_URL`. Keep the API key on your backend.

Previewing leaves the reserved build credit untouched. Standard runtime usage and concurrency rules apply. After approving that template, clear the job ID and set `KASAMILA_MANAGED_MEDIA=1` for its live publication. New MP4 uploads are limited to 20 seconds. Prefer 10 seconds or less, or use a single photo.

## Start a V8.5 full-head avatar

Check that `GET /api/v1/runtime/releases` lists 3.1.7 as `supported` with `v85-whole-head-v1`. Choose a visually approved template with an available V8.5 bundle. For creation in Workspace, check `whole_head.formats` from `GET /api/v1/training/v8/contract`. Use an MP4 at the original resolution. A single opaque portrait requires the original background.

Set `KASAMILA_API_KEY`, `KASAMILA_AVATAR_ID` and `KASAMILA_TEMPLATE_CODE` on the server. From the repository root, stage to a new directory.

```sh
python scripts/stage_v8.py "$KASAMILA_AVATAR_ID-$KASAMILA_TEMPLATE_CODE" --pipeline v8.5 --output ./media-head --cache ./private-cache
```

The script requests `GET /api/v1/runtime/hosted-families/{avatar_id}/{template_code}?pipeline=v8.5`. A single bundle contains both models and all three styles. Serve the verified output directory over HTTPS with cross-origin access. Keep the cache and API key private. Set `KASAMILA_RESOURCE_BASE_URL` to that directory with a trailing slash. Match `KASAMILA_OUTPUT_MODE` to the template (`original` or `transparent`).

- **Session** — Set `APP_ORIGIN` and the API key allowlist to the app page origin, including the scheme, host and non-default port.
- **Media CORS** — In DevTools → Network, inspect the request `Origin` on `<sha256>.json` and `objects/<sha256>`. The SDK player frame reads these files, even when your app hosts them. For `Origin: https://www.kasamila.com`, return `Access-Control-Allow-Origin: https://www.kasamila.com` on the media host and CDN, including 200 and 206 responses. `https://kasamila.com` is a separate origin. If supporting multiple origins, return one matching allowlisted value and `Vary: Origin`. Keep API keys and session tokens off the media host.
- **SDK files** — The runtime manifest supplies the absolute `sdk.package_url` for `release.json`. Keep the original file and its checksum intact. Your app and media directory do not need a copy.

```sh
export KASAMILA_RUNTIME_PIPELINE=v8.5 KASAMILA_SDK_VERSION=3.1.7 KASAMILA_V8_MODEL=flash
node examples/geometry-runtime-web/server.mjs
```

The server pins a short-lived session. Load its SDK in the browser and wait for `onV8SpeechReady` before supplying audio files or PCM. Measure presented frames, skips and rebuffering on the target device. Flash targets 60 fps and Pro targets 30 fps. Switch models and poses between utterances. Video follows its original camera motion. A portrait starts fixed. Optional pose timestamps increase strictly from zero. Supply root and local head rotation vectors in radians, and translation in metres. Each of ten emotions takes a strength from 0 to 1. Neutral clears expression. End the session with `await avatar.destroy()`.

```js
await avatar.setEmotion('Joy', 0.35);
await avatar.setV85Pose({
  format: 'gnm-relative-input-1',
  units: ['radians', 'metres', 'seconds'],
  seconds: [0, 1],
  rotations: [[[0, 0, 0], [0, 0, 0]], [[0, .02, 0], [0, .04, 0]]],
  translation: [[0, 0, 0], [0, 0, 0]]
});
const stats = await avatar.setAudioFile(file);
console.log(stats.frames, stats.wallFPS, stats.skippedFrames, stats.rebufferCount);
await avatar.setV85Pose(null);
await avatar.setEmotion('Neutral', 0);
```

### OBS loading and recovery in SDK 3.1.7

Refresh the YouTube or Twitch browser source in OBS to use the new player. Keep the same source URL. Open pages keep their version on renewal. For a custom V8.5 integration, set `client.sdk_version` to `3.1.7` on new sessions and set `v8Preload: 'progressive'` in the player options.

While bytes arrive, `onV8Loading` reports an increasing `transferSequence` at the `resources` stage. The value counts progress notifications. It does not indicate a percentage. The player waits for authorization, the model, the first frame and speech readiness. It then spends up to 12 seconds preloading additional frames. Remaining preloads continue in the background. A slow connection can still cause buffering during playback.

If a speech or compute worker fails to start, the player tries the same module in another worker and can run it in the isolated frame as a last resort. Sharing the rendering thread can lower frame rates. Admitted work is never replayed. Authorization and integrity checks still apply. Remove the `progressive` option when rolling back to `3.1.6` or `3.1.5`.

### OBS startup recovery in SDK 3.1.6

Set `client.sdk_version` to `3.1.6` when creating a session. New OBS browser sources request startup recovery when connecting and keep that choice on renewal. Refresh the source page to opt in. The source URL stays the same. Existing documents keep their original selection.

If a decoder or compute worker fails without details or does not acknowledge startup within 12 seconds, the player runs the same module in its isolated frame before submitting any work. Sharing the rendering thread can lower the frame rate under load. The player never resends admitted tasks. Authorization and integrity checks still apply. To roll back, pin new sessions to `3.1.5`. Keep your encrypted assets, expression settings, poses and eye controls.

## Mobile playback and memory in SDK 3.1.5

On Android, SDK 3.1.5 reads camera frames ahead by time and can reuse a decoder between video pages. The player keeps more synchronized audio ready during a delayed refresh. Streamed PCM may wait for another inference window before starting. Short replies start when the stream ends. If your app supplies an `AudioContext`, create it on the user's playback gesture. On Android, try `latencyHint: 'playback'` at the device sample rate.

When you switch avatars in a WebKit tab, destroy the previous player before creating its replacement. Each worker now starts with its own resource binding even when the SDK script is cached. A lost service handshake can trigger one new frame before the session clock starts. An expired or rejected grant still requires valid authorization.

On Android the player keeps a copy of each decoded camera frame until it finishes drawing that frame. If the decoder returns an empty image, the player can use a still image from the same timestamp. The image, mask and facial motion must match before audio advances. This applies to both WASM and WebGPU. The canvas keeps the template resolution.

On WebKit the player limits how much it decodes in advance, uses a separate path to decompress frame data and releases unused canvases when the avatar changes. In your app, reuse a session for consecutive utterances and destroy it when leaving the viewer. If you provide the audio clock, keep its context open until the player has stopped.

For a device check, run idle motion, a full utterance and streamed PCM, then switch avatars. Record the model, browser, canvas size, `wallFPS`, `skippedFrames`, `rebufferCount` and `rebufferMs`. Frame submission alone cannot reveal a black frame in the browser compositor. Check the visible image and the sound on the target device too.

### Starting speech with a high-latency audio device

SDK 3.1.4 fixed a case where the avatar stayed idle after playback was requested. The player now prepares enough pictures and audio for the output device, including when the device reports its latency after playback is requested. A late browser callback no longer increases the audio reserve for the rest of the utterance. The fix covers files and streamed PCM with both WASM and WebGPU.

For new V8.5 sessions, pin `client.sdk_version` to `3.1.7`. When hosting the SDK yourself, use the entry script and dependencies from the same release. You can keep the encrypted V8.5 directory, the existing capability list and all expression, eye and pose settings. Version 3.1.4 remains available with its earlier buffering and worker behavior. Rolling back to 3.1.3 restores the previous playback behavior and can bring back the startup delay. Existing sessions keep their original version.

### Idle motion in SDK 3.1.7

After the full-head player is ready, watch it before the first word, while it waits for streamed speech, after the file finishes and after `await avatar.stop()`. The same session keeps its pose and eye settings. Do not send silent PCM or poll `play`. The session clock continues until expiry or `await avatar.destroy()`. Hiding the tab pauses idle drawing.

| Setting | What to expect while idle |
| --- | --- |
| Video without a pose override | The recording supplies head and body motion on its original timeline. |
| Portrait without a pose override | The head stays in the photographed position. Choose a public pose to move it. |
| Public or imported pose | The receiver follows the track. `await avatar.setV85Pose(null)` restores its own pose. |
| `a2f` + `auto` | A2F drives gaze and the eye area for the selected emotion. The blink controller supplements closure. |
| `a2f` + `native` | A2F alone controls the eyes. A full blink is not guaranteed. |
| `template` on video | The receiver retains recorded gaze and blinks, even with another avatar's pose. A portrait uses A2F. |

Before opening a session, verify that SDK `3.1.7` lists both `v85-idle-motion-v1` and `v85-idle-expression-v1`. Existing sessions keep their pinned version. To roll back to 3.1.2, keep the encrypted directory and remove the expression requirement. For 3.1.1, also remove the idle motion requirement.

### Expressions during pauses

Website previews and demos start with a gentle smile. The SDK and API still default to `Neutral`. To match the site, pass `emotion: 'Joy', strength: 0.55` at creation or call `await avatar.setEmotion('Joy', 0.55)`. In the example server, set `KASAMILA_EMOTION=Joy` and `KASAMILA_STRENGTH=0.55`. Use `await avatar.setEmotion('Neutral', 0)` to clear the expression. The website label `friendly` is a preset, not a value for the SDK enum.

While idle, the cheeks and mouth corners follow the selected expression without generating speech. Template eye mode preserves the recorded gaze and blinks. During speech, changes start at the next A2F frame that has yet to be predicted. Frames already in the playback buffer keep their original expression. Lighting changes on visible tooth surfaces preserve lip contact shadows.

### Eye motion and public poses

SDK versions 3.1.1 through 3.1.7 require `v85-eye-control-v1` and `v85-public-poses-v1`. Version 3.1.0 retains local pose import and the previous eye behavior. When pinning 3.1.0, unset the following optional environment variables.

A2F drives the eye area, eyelids and gaze by default, with supplemental blinks. Choose `native` to use the model's motion alone. It may produce no full blink in an utterance. For video, `template` retains the recorded gaze and blinks with A2F expression. A portrait always uses A2F. Select eye motion independently of the head pose.

The server accepts `KASAMILA_V85_EYES=a2f`, `KASAMILA_V85_BLINK=auto` and `KASAMILA_V85_POSE=041-001`. The corresponding session fields are `v85_eyes` (e.g. `{"mode":"a2f","blink":"auto"}`) and `v85_pose`. Omit the pose to follow the video or keep a portrait fixed.

```js
const entries = await avatar.listV85Poses()
console.table(entries.map(({id, duration, motion}) => ({id, duration, motion})))
await avatar.setV85PublicPose('041-001')
await avatar.setV85Eyes('a2f', 'auto')
await avatar.setAudioFile(file)
await avatar.setV85Eyes('a2f', 'native')
await avatar.setV85PublicPose(null)
if (avatar.manifest.runtime.hosted.whole_head.frames > 1) {
  await avatar.setV85Eyes('template')
}
```

Alternatively, read `data.items` from `GET /api/v1/runtime/poses`, download the original JSON from `GET /api/v1/runtime/poses/041-001`, and pass its text to `setV85Pose`. Verify the raw bytes against the catalog's `sha256` before parsing. Re-serialization may change numeric values. Each track contains only first-frame-relative root rotation, local neck rotation and translation. Playback interpolates on the audio clock and reflects at endpoints. Selecting a public or imported track locks the receiving camera to the first frame and projects motion using the receiver's head proportions. The hair follows the head while the background stays fixed. In `template` eye mode, gaze and eyelids still follow the receiving video's timestamps. The pose file carries no gaze, identity, audio or expression.

For dense captures, playback smooths a copy in time and preserves the original JSON and timestamps. Sparse authored keys are interpolated directly. The player fits the whole track within 3° root rotation, 6° head rotation and 4 mm translation. `pose.clipped` counts frames limited after fitting. A zero count can include a track scaled down in advance. Call `await avatar.setV85Pose(null)` between utterances to restore the original video pose or the fixed pose of a portrait.

## Models and styles

A single full-head download includes Flash, Pro and styles C, M and J. The example starts with Flash. Set `KASAMILA_V8_MODEL=pro` before starting the backend or call `await avatar.setV8Model('pro')` between utterances. Read `avatar.v8Model` to confirm the current selection. Switching keeps the existing session clock.

## Create and review a template in Workspace

1. In Workspace, open Custom avatars. Choose a draft or an existing template to rebuild. For a new avatar, enter its profile first. Only submit material you have permission to use.
2. Upload an MP4 of one speaker or one clear, front-facing portrait with both eyes visible and the full head in frame. Portraits must be single-frame, opaque JPEG, PNG or WebP images with the original background. Avoid collages. Choose transparency only for video with a solid green or blue screen.
3. Confirm the background and submit once. The service reserves one build credit and runs stages 1–9 automatically. You can leave the page and reopen the same job. Check its status before uploading again after an interruption.
4. At stage 10, preview the output at its original dimensions and check speech, blinks, the background and idle motion. Accepting consumes the reserved build credit and activates that version. Rejecting releases the credit. The last approved version stays available during a rebuild.

Avatar creation credits, template builds and paid runtime duration are accounted for separately. Workspace provides the preview session. Create application sessions on your backend.

## First frame, speech and the session clock

Check `v8_clock.state` and `prepare_until` while preparing. The session holds a concurrency seat. The first frame may appear while speech is still loading. Use `v8_preload: 'poster'` to defer speech. Before connecting a voice provider, wait for `await player.prepareSpeech()` and check `v8_clock.state = ready` or `onV8ClockStarted`. Use the server’s `started_at` and `expires_at` for timing. Pauses, idle motion and model changes leave the clock running.

Template builds and application runtime are metered separately. Call `await player.destroy()` on exit. If initialization fails after a token was issued and no player exists, send `POST /api/v1/runtime/sessions/end` with the session token to release the seat. Create a new session after a preparation timeout.
