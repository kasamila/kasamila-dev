[English](native-v8.en.md) | [简体中文](native-v8.md)

# V8.5 full-head avatars with SDK 3.1.7

Start with the [audio file example](../examples/geometry-runtime-web/README.en.md). Then choose a source such as [LiveKit](../examples/realtime-integrations/livekit/README.en.md), [Pipecat](../examples/realtime-integrations/pipecat/README.en.md) or [OBS](../examples/realtime-integrations/obs-streamlabs/README.en.md).

## Prepare the full-head bundle

Choose a template with `runtime_pipeline` set to `v8.5`. Check that `GET /api/v1/runtime/releases` lists SDK `3.1.7` with `v85-whole-head-v1`, `v85-eye-control-v1`, `v85-public-poses-v1`, `v85-idle-motion-v1` and `v85-idle-expression-v1`. Keep the API key on your server. For self-hosting, download `GET /api/v1/runtime/hosted-families/{avatar_id}/{template_code}?pipeline=v8.5` and serve the verified encrypted directory over HTTPS. Both speech models are included. Keep the original V8 directory separate.

In the web example, set `KASAMILA_RUNTIME_PIPELINE=v8.5`, `KASAMILA_SDK_VERSION=3.1.7` and `KASAMILA_RESOURCE_BASE_URL` for that directory. The optional session fields are `v85_eyes` and `v85_pose`. Omit the pose to keep video movement or a fixed portrait. The default eye mode uses Audio2Face with added blinks. Use native timing to see only model output. It can contain no full blinks. Video templates also support their own gaze and blink timing.

## Create a V8.5 session

In the example backend, check the current release before calling `POST /api/v1/runtime/sessions`. Merge `options` into the session body alongside your authorized template, origin, input modes and output mode. These options are for full-head resources only. Omit `v85Pose` to use the template pose.

```js
import {v8SessionOptions} from './examples/shared/v8-contract.mjs'
const options = await v8SessionOptions(apiBase, {
  style: 'C', emotion: 'Neutral', strength: 0,
  v8Model: 'flash', v8Preload: 'speech',
  eyeMode: 'a2f', blinkMode: 'auto', v85Pose: '041-001'
}, fetch, '3.1.7')
```

## OBS loading and recovery in SDK 3.1.7

Refresh the YouTube or Twitch browser source in OBS to use the new player. Keep the same source URL. Open pages keep their version on renewal. For a custom V8.5 integration, set `client.sdk_version` to `3.1.7` on new sessions and set `v8Preload: 'progressive'` in the player options.

While bytes arrive, `onV8Loading` reports an increasing `transferSequence` at the `resources` stage. The value counts progress notifications. It does not indicate a percentage. The player waits for authorization, the model, the first frame and speech readiness. It then spends up to 12 seconds preloading additional frames. Remaining preloads continue in the background. A slow connection can still cause buffering during playback.

If a speech or compute worker fails to start, the player tries the same module in another worker and can run it in the isolated frame as a last resort. Sharing the rendering thread can lower frame rates. Admitted work is never replayed. Authorization and integrity checks still apply. Remove the `progressive` option when rolling back to `3.1.6` or `3.1.5`.

## OBS startup recovery in SDK 3.1.6

Set `client.sdk_version` to `3.1.6` when creating a session. New OBS browser sources request startup recovery when connecting and keep that choice on renewal. Refresh the source page to opt in. The source URL stays the same. Existing documents keep their original selection.

If a decoder or compute worker fails without details or does not acknowledge startup within 12 seconds, the player runs the same module in its isolated frame before submitting any work. Sharing the rendering thread can lower the frame rate under load. The player never resends admitted tasks. Authorization and integrity checks still apply. To roll back, pin new sessions to `3.1.5`. Keep your encrypted assets, expression settings, poses and eye controls.

## Mobile playback and memory in SDK 3.1.5

On Android, SDK 3.1.5 reads camera frames ahead by time and can reuse a decoder between video pages. The player keeps more synchronized audio ready during a delayed refresh. Streamed PCM may wait for another inference window before starting. Short replies start when the stream ends. If your app supplies an `AudioContext`, create it on the user's playback gesture. On Android, try `latencyHint: 'playback'` at the device sample rate.

When you switch avatars in a WebKit tab, destroy the previous player before creating its replacement. Each worker now starts with its own resource binding even when the SDK script is cached. A lost service handshake can trigger one new frame before the session clock starts. An expired or rejected grant still requires valid authorization.

On Android the player keeps a copy of each decoded camera frame until it finishes drawing that frame. If the decoder returns an empty image, the player can use a still image from the same timestamp. The image, mask and facial motion must match before audio advances. This applies to both WASM and WebGPU. The canvas keeps the template resolution.

On WebKit the player limits how much it decodes in advance, uses a separate path to decompress frame data and releases unused canvases when the avatar changes. In your app, reuse a session for consecutive utterances and destroy it when leaving the viewer. If you provide the audio clock, keep its context open until the player has stopped.

For a device check, run idle motion, a full utterance and streamed PCM, then switch avatars. Record the model, browser, canvas size, `wallFPS`, `skippedFrames`, `rebufferCount` and `rebufferMs`. Frame submission alone cannot reveal a black frame in the browser compositor. Check the visible image and the sound on the target device too.

## Starting speech with a high-latency audio device

SDK 3.1.4 fixed a case where the avatar stayed idle after playback was requested. The player now prepares enough pictures and audio for the output device, including when the device reports its latency after playback is requested. A late browser callback no longer increases the audio reserve for the rest of the utterance. The fix covers files and streamed PCM with both WASM and WebGPU.

For new V8.5 sessions, pin `client.sdk_version` to `3.1.7`. When hosting the SDK yourself, use the entry script and dependencies from the same release. You can keep the encrypted V8.5 directory, the existing capability list and all expression, eye and pose settings. Version 3.1.4 remains available with its earlier buffering and worker behavior. Rolling back to 3.1.3 restores the previous playback behavior and can bring back the startup delay. Existing sessions keep their original version.

## Idle motion in SDK 3.1.7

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

Use these controls on a ready full-head avatar between utterances. Choose one eye mode. Use the neutral setting to reset expression. The ten non-neutral emotions accept values from 0 to 1.

```js
await avatar.setEmotion('Neutral', 0)
await avatar.setV85Eyes('a2f', 'auto')
const tracks = await avatar.listV85Poses()
if (tracks.length) await avatar.setV85PublicPose(tracks[0].id)
```

For model-only timing, call `setV85Eyes('a2f', 'native')`. For recorded video eye motion, call `setV85Eyes('template')`. Use `GET /api/v1/runtime/poses` for the catalog. Check the raw bytes of `GET /api/v1/runtime/poses/041-001` against the listed SHA-256, then pass the JSON text to `setV85Pose`. The track supplies relative head and neck motion. The receiving avatar keeps its own expression, background and eye settings. Call `setV85Pose(null)` to restore the default.

Flash targets 60 fps and Pro targets 30 fps. Check playback at the template's original dimensions on the target device. For V8 fallback, use the V8 directory and SDK 3.0.17, remove the V8.5 options and create a new session. Existing sessions keep their original SDK.

### Check playback on mobile

WASM and WebGPU run speech inference. Both use WebGL 2 to draw the full head. SDK 3.1.7 renders a complete frame before updating the visible canvas on phones. It keeps the original dimensions and transfers a bitmap when available, with a separate display canvas as the fallback.

Keep the page visible. Let the avatar idle for a few seconds, then play a continuous speech sample. In the playback result, compare `health.idleRefreshFPS` with `health.refreshFPS`. These estimates count distinct browser refresh callbacks after frame submission during idle and speech. They can be null when there are too few samples. Also check `displayPath`, `longestRefreshGapMs`, `skippedFrames` and `rebufferCount` under `health`.

`wallFPS` measures frame submissions. Several frames can arrive before a single refresh. Browser counters cannot measure the physical display directly. Check the system browser and the in-app browser on the target phone separately.

## V8 compatibility with SDK 3.0.17

The remaining examples use the V8 two-bundle layout. Keep them separate from V8.5.

### Flash and Pro

SDK 3.0.17 defaults to Flash. Use `KASAMILA_V8_MODEL=pro` on the example server to request Pro. For earlier SDK pins, unset `KASAMILA_V8_MODEL`. In your own client, pass `v8_model` in the session request or `v8Model` to `Kasamila.create`. The client option takes precedence. Both accept `"flash"` and `"pro"`. With a ready avatar you can switch between utterances using `await avatar.setV8Model("pro")` or `await avatar.setV8Model("flash")`. The session clock keeps running. Check `avatar.v8Model` for the active selection.

Self-hosted deployments need two encrypted ZIPs. Download the template from `GET /api/v1/runtime/hosted-families/{avatar_id}/{template_code}` and the shared model bundle from the same URL with `?bundle=speech`. Use your workspace key on the server for both. Verify each ZIP against `X-Content-SHA256` and each JSON manifest against `X-V8-Manifest-SHA256`. Place both manifests beside the same `objects/` directory at `KASAMILA_RESOURCE_BASE_URL`. Keep existing immutable files. Share the speech bundle across templates in the same deployment. The browser downloads only the selected model. The portal handles both bundles automatically.

With Python 3.11 or later on the server, use the [staging script](../scripts/stage_v8.py) to fetch both archives. Inject `KASAMILA_API_KEY` securely into the server environment and replace the example ID with an authorized entry from the catalog.

```sh
python scripts/stage_v8.py 100000000083-001 --cache artifacts/private-cache --output artifacts/release-01
```

Pass multiple space-separated IDs only within the same access scope. Choose a new output path per release. Deploy only the verified output to the corresponding access-controlled host. Keep the cache private to the server account and outside the web root. Rerun with the same cache after an interruption. The script resumes from the origin if regional delivery fails. Use `--origin-only` to skip the regional endpoint.

## Select a template and host its encrypted files

1. From your server, call `GET /api/v1/runtime/catalog` with `Authorization: Bearer <API key>`. Follow `data.next_cursor` and select a template with `runtime_pipeline` set to `v8` in `data.items[].templates[]`. Keep the 12-digit `avatar_id` and three-digit `template_code` as strings, including leading zeros. Releases coexist. Check publication if the V8 marker is absent.
2. Run the script above or download both the template and speech bundles as described above. For manual staging, verify the filenames and SHA-256 of both manifests and all encrypted objects in a fresh directory. Preserve their names and directory layout.
3. Publish the directory on an HTTPS server you control. Validate a new version before switching references. Keep earlier directories available until their sessions finish. Restrict private resources and configure CORS for the application origin if needed. Confirm the browser can read the manifest and binary objects. Set `KASAMILA_RESOURCE_BASE_URL` to a directory such as `https://assets.example.com/avatar/release/`. Include a trailing slash and omit credentials, queries and fragments. HTTP loopback URLs work for local development.
4. Confirm `GET /api/v1/runtime/releases` lists SDK 3.0.17 as supported. The [shared helper](../examples/shared/v8-contract.mjs) checks the protocol, geometry contract and license capabilities. If the environment has yet to publish this version, wait before creating a V8 session. Use the existing contract for a legacy template.

## Create a session on the server

Place this module at the repository root. Authenticate and rate-limit your users first. Resolve the approved API host, key, template, directory and app origin from server configuration. The origin includes the scheme, host and port. Send only the return value to the requesting browser with `Cache-Control: no-store`.

```js
import {resourceDirectory, v8SessionOptions} from './examples/shared/v8-contract.mjs';

export async function openSession({apiBase, apiKey, avatarId, templateCode, appOrigin, directory}) {
  const resourceBaseUrl = resourceDirectory(directory);
  const options = await v8SessionOptions(apiBase, {style: 'C', emotion: 'Neutral', v8Model: 'flash', v8Preload: 'speech'}, fetch, '3.0.17');
  const reply = await fetch(new URL('/api/v1/runtime/sessions', apiBase), {
    method: 'POST',
    headers: {Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json'},
    signal: AbortSignal.timeout(20000),
    body: JSON.stringify({
      avatar_id: avatarId, template_code: templateCode, origin: appOrigin,
      input_modes: ['file'], output_mode: 'original',
      max_duration_seconds: 600, ...options,
    }),
  });
  if (!reply.ok) throw new Error('Session refused (' + reply.status + ')');
  const {data} = await reply.json();
  return {apiBase, sdk: data.sdk, sessionToken: data.client_token, resourceBaseUrl};
}
```

Check `available_output_modes` before requesting `transparent` and verify the actual output. For live audio, declare the relevant mode, such as `pcm_stream` or `rtc`. Style C (Claire) is the default. M selects Mark and J selects James. The default emotion is Neutral. Use `Anger` for anger. The shared helper lists all 11 emotions.

## Play audio in the browser

On a user action, pass the backend response, a mounted and sized `<kasamila-avatar>` element and the selected `File`. Call the returned `close()` when the preview ends or before switching templates. Release the short-lived session if setup fails. Keep tokens out of logs.

```js
export async function playFile(bootstrap, element, file) {
  const {apiBase, sdk: release, sessionToken, resourceBaseUrl} = bootstrap;
  let player;
  const close = async () => {
    try {
      await player?.destroy();
    } finally {
      if (!player) {
        const ended = await fetch(new URL('/api/v1/runtime/sessions/end', apiBase), {
          method: 'POST', keepalive: true,
          headers: {Authorization: 'Bearer ' + sessionToken},
        });
        if (!ended.ok) throw new Error('Session release not confirmed');
      }
    }
  };
  try {
    const {loadKasamila} = await import(new URL('/sdk/bootstrap/1/loader.mjs', apiBase).href);
    const sdk = await loadKasamila(release, apiBase);
    player = await sdk.create({element, sessionToken, resourceBaseUrl, v8Preload: 'speech'});
    await player.setStyle('C');
    await player.setEmotion('Neutral');
    await player.setAudioFile(file);
    return {player, close};
  } catch (error) {
    await close();
    throw error;
  }
}
```

The browser can reuse encrypted data. A release change, cleared storage, private browsing or quota pressure can cause another download. Each session requires authorization. If loading fails, check directory access, the manifest hash, CORS and the session origin while keeping authorization enabled.

## Show the first frame before loading speech

SDK 3.0.17 shows the first source frame by default. With a streaming directory, the browser requests the encrypted header, the video key frame and an optional alpha mask. Older directories use the original index. Speech loads the selected style. Shared models are cached by ciphertext digest. Expect several hundred MiB on the first speech request. Connection speed and browser settings affect startup time.

- For a template picker, keep `v8_preload: 'poster'`. Prepare speech for the selected avatar only.
- Once a user chooses a voice session, the server can send `v8_preload: 'speech'` in `POST /api/v1/runtime/sessions`. Check for the `v8-preload-v1` capability first. Omit this field for older versions.
- An explicit `v8Preload` in `sdk.create` overrides the session default. Automatic preparation is skipped if the browser reports a data saver setting or a 2G connection. Playback can take over in progress without waiting for a callback.
- The optional `onV8SpeechReady` callback reports the style, emotion, strength and inference backend after background preparation. Call `destroy()` when leaving the page.

### Continuous playback and local storage

Check for `v8-continuous-source-v1`. SDK 3.0.17 verifies geometry, textures, HLS video segments and any transparency masks for the selected style. The source can loop while waiting for speech and between utterances. The player keeps the source aspect ratio and shows the host background through transparent pixels. Speech uses the same video clock for the source frame, geometry and mask. Keep one player and switch C, M or J between utterances. Once speech preparation finishes, the idle loop and speech use the same fitted mouth, teeth and face. The original video continues to supply the head pose, body and background.

- `onV8Loading(info)` reports `source` for the first picture, `preparing` while loading, `ready` for speech and `failed` on a preparation error. Wait for `await player.prepareSpeech()` before opening the voice connection.
- `modelDownloadBytes` and `modelCacheBytes` count newly fetched and cached shared model ciphertext. When `info.playback` is present, compare `counts` with `groups` for the verified and total blocks of `geometry` (including textures), `video` and `matte`. A style change may need additional assets.
- Report the selected style as cached only in the ready state, with observed model bytes, `modelStorage` true and `stored === total`. The `held` count covers temporary blocks. With limited storage, `streaming` indicates that some assets may be fetched during playback. Persistent storage contains verified ciphertext. Playback still needs an active grant.
- Completed utterances report `wallFPS`, `rebufferCount`, `rebufferMs` and `timing` for frame gaps, source preparation, pose waits and drawing. The SDK groups small PCM packets in transit and resamples them in order. When `offscreenTiles` is true, a worker draws the mouth and the main thread composites it with the source frame and optional matte. `timing.distinctRefreshes` counts distinct animation frame callbacks after submissions. It cannot measure frames actually shown by a physical display. Enable cross-origin isolation for multithreaded WASM on devices without WebGPU. A single-threaded CPU can need substantially more time before speaking from a file.

The browser partitions encrypted storage by site. Clearing data, private browsing, eviction and key changes can require a fresh download. A new page still needs to authorize, decrypt and initialize inference. Sessions pinned to 3.0.1 retain the original behavior.

For the Python examples, call `await v8_session_options(client, base, preload="speech")`. The JavaScript and Python helpers require `v8-preload-v1` when you pass the option. Omit it for older SDKs. Keep one player open to reuse its inference session. Change styles between utterances with `await player.setStyle('M')`. The selected actor and speech history reset on style changes. The SDK can reuse compatible compiled models until the session ends or the worker restarts.

### Start the session clock when speech is ready

Check for `v8-speech-clock-v1` before using SDK 3.0.17. The server checks the origin, template permissions and balance at creation and holds a concurrency seat. While `v8_clock.state` is `preparing`, both `expires_at` and `v8_clock.prepare_until` give the preparation deadline. The server allows 900 seconds by default for preparation. Use the returned deadline. No time is reserved or billed while preparing. Individual resource grants last up to 120 seconds. The SDK renews them as needed, including on cache hits.

The source poster and `kasamila-ready` can appear before speech is ready. The SDK sends one start event after loading the selected style's inference models, geometry, compositor and the video and optional matte data required for the first frame. Version 3.0.3 fetches later video segments on demand. SDK 3.0.17 verifies the start of long clips first. When `info.playback.buffered` is true, later blocks can load in the background during playback. Data saver settings and storage pressure can limit this work. Successful background speech preparation starts the clock. Choose `poster` to let the user control when preparation begins. File and PCM playback do this automatically. Before opening a voice provider connection, you can wait explicitly.

```js
const clock = await player.prepareSpeech();
const deadline = Date.parse(clock.expires_at);
```

You can also listen for `kasamila-clock-started` or set `onV8ClockStarted(clock)`. At activation the server rechecks the balance and returns `state: "ready"`, `started_at`, `expires_at` and the effective `duration_seconds`. Your backend can read `v8_clock` from a fresh authorized manifest. The session defaults to 600 seconds. With sufficient balance a request for 120 seconds receives 120 seconds from readiness. Prepaid reservations are capped by available credit and unused valid credit is refunded on close. Idle time, pauses and later style changes all count against that same session.

Call `await player.destroy()` on exit, failure or cancellation. If player creation failed after token issuance, call `POST /api/v1/runtime/sessions/end` to release the seat. Create a new session after a preparation timeout. Older pins keep their existing timing rules.

### Measure model transfers and playback latency

In the `sdk.create` callback `onV8Loading(info)`, the optional fields `info.modelDownloadBytes` and `info.modelCacheBytes` count the encrypted shared speech model bytes downloaded and read from local storage for the authorized directory. Each verified chunk counts once. These numbers exclude geometry, media, masks and indexes. They cannot predict a percentage for the entire page.

The promises returned by `player.setAudioFile(file)` and `player.setPcmStream(stream, options)` resolve with playback statistics. `firstFrameMs` measures time from the internal playback request until submission of the first speaking frame. For total perceived latency, also record when you create the player and when you request playback. `rebufferCount` and `rebufferMs` measure interruptions while audio waits for matching poses. `maxLateMs` measures the greatest frame submission delay relative to the audio clock. Feed live input at the declared sample rate and preserve sample order when catching up.

To enable multithreaded WASM on a dedicated player page, send these headers on its HTML response.

```http
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

Check `window.crossOriginIsolated` on HTTPS or a loopback origin. Embedded pages also depend on isolation and permissions in the parent. Cross-origin scripts, images and frames need appropriate CORS or CORP support. Verify compatibility with authentication popups, payments and third-party embeds before enabling these headers. Non-isolated pages can still use single-threaded WASM. Slow devices may need extra buffering.

### Switch backends between utterances

SDK 3.0.17 advertises `v8-playback-health-v1`. Play the same audio in automatic mode first. After the utterance ends, wait for the backend change to finish before starting another input. The session clock keeps running.

```js
if (typeof player.setV8Backend === 'function') {
  await player.setV8Backend({backend: 'wasm', presentation: 'auto'});
  const {health} = await player.setAudioFile(file);
  console.log(health?.inferenceBackend, health?.presentationBackend,
    health?.refreshFPS, health?.longestRefreshGapMs, health?.rebufferCount);
  await player.setV8Backend({backend: 'auto', presentation: 'auto'});
}
```

Choose `auto`, `webgpu` or `wasm` for inference. For full-frame composition choose `auto`, `webgpu` or `canvas2d`. Switch inference first, then try Canvas2D separately. The mouth renderer still uses WebGL2. The browser selects the adapter and may omit `inferenceVendor` and `presentationVendor`. In automatic mode, detected backend initialization failures can trigger a fallback. Authorization and integrity errors still fail.

Inspect `health` in `onV8Loading` for periodic updates and in the playback result for the whole utterance. `refreshFPS` counts distinct browser refresh callbacks with new submissions. Physical display scanout is outside that measurement. Check the longest refresh gap, audio rebuffer count and `solveP95Ms` together. Each normal window advances 500 ms of speech. The solve duration includes inference and binding. A short buffer can absorb an occasional slow window. Readiness and cache hits alone tell you little about playback smoothness.

On mobile, Auto prefers WebGPU inference when the browser offers it and uses Canvas2D for composition. It keeps a working GPU unless this session has measured a faster WASM path. Stop the active input and await `setV8Backend()` before submitting new audio. A composition-only change can reuse the verified inference model.

Desktop Auto requests a high-performance adapter. If both warmed half-second measurements exceed 500 ms, it compares WASM or uses a measurement from this session. Check `health.inferenceVendor` and `health.presentationVendor` to see which adapters the browser exposed. If Windows shows only integrated graphics, set your browser to High performance under Settings → System → Display → Graphics, then quit and restart the browser. A page cannot force an adapter that the system does not expose.

`health.measuredWindows` reports measured times in milliseconds and `health.inferenceSelection` explains the choice. Explicit backends are strict by default. Pass `allowBackendFallback: true` at creation to allow fallback on graphics initialization failure. Authorization, integrity and download errors do not switch providers.

### Separate downloads from setup and warmup

In `onV8Loading(info)`, inspect `stage` while `state === 'preparing'`. Expect `resources` for reading and verifying models, `session` for creating the inference session and `warmup` for the silent test. A cache hit still requires decryption, decompression and device setup. Wait for `prepareSpeech()` or `onV8SpeechReady` before sending voice input.

`retrying` signals active recovery and `retried` counts retries. If a transfer receives no bytes for 20 seconds, the SDK retries only the affected block, up to twice. Reloads still require authorization. The browser can reuse verified encrypted blocks that were saved successfully. Storage limits and cleared site data may require fresh downloads.

On failure, inspect the optional `error.v8Reason` or `info.v8Reason`. Common categories include `network`, `authorization`, `integrity`, `video`, `runtime`, `memory`, `graphics`, `wasm` and `transfer`. Log only the category and phase. Keep tokens, signed URLs and audio out of logs. Await `player.destroy()` before removing the player element.

Compare `generatedFrames`, `frames` and `skippedFrames` in the file playback result. A slow device can skip late display slots while keeping audio and generated poses on the same timeline. Use `health.refreshFPS` to evaluate the visible cadence.

### Preview a system voice

Start speech from a user gesture with `await player.speakWithBrowserTts(text, {localOnly: true})`. This requires an installed local voice. You can supply a `voiceURI` from the browser’s voice list. The voice engine reads the text. The player estimates mouth timing from speech events and falls back to estimated word durations when the engine supplies no boundaries. For audio-driven A2F, supply a recording, microphone or PCM stream.

### Resume a timed-out download

On `kasamila-session-expired`, stop the player and call `destroy()`. Ask your backend for a fresh session when the user retries. The Geometry Runtime example offers **Resume download**. The SDK reauthorizes access, verifies ciphertext saved in IndexedDB and requests the missing chunks. Keep the same browser profile, top-level site and SDK origin. Partially received chunks, changed data and evicted or corrupt entries can download again. Private browsing or limited storage can prevent persistence. Keep session tokens, keys and decrypted models out of storage.
