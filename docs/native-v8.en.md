[English](native-v8.en.md) | [简体中文](native-v8.md)

# V8.5 full-head avatars with SDK 3.1.7 and 3.1.9

Start with the [audio file example](../examples/geometry-runtime-web/README.en.md). Then choose a source such as [LiveKit](../examples/realtime-integrations/livekit/README.en.md), [Pipecat](../examples/realtime-integrations/pipecat/README.en.md) or [OBS](../examples/realtime-integrations/obs-streamlabs/README.en.md).

## Preview a managed private template with SDK 3.1.9

New MP4 templates in Workspace have a 20-second limit. Prefer a clip of 10 seconds or less, or upload one front-facing photo. Longer uploads return `template_video_too_long`. Existing builds remain available.

For a stage 10 job with an **SDK / API** preview, expand the example on the job card, enter an allowed web origin and copy the request body. Send it to `POST /api/v1/runtime/sessions` from your backend with a key in the same workspace that has `runtime:create` access. Keep the API key on your server.

```json
{
  "avatar_id": "<avatar ID>",
  "template_code": "001",
  "candidate_job_id": "<trn_ job ID from the card>",
  "origin": "https://app.example.com",
  "input_modes": ["file", "pcm_stream"],
  "output_mode": "transparent",
  "max_duration_seconds": 60
}
```

Replace the placeholders and origin. Use `original` to keep the original background. Omit `client` for automatic SDK selection, or pin 3.1.9 with `v85-managed-media-v1`. Initialize the browser using the returned SDK descriptor and short-lived token. The session supplies the media directory. Skip the bundle download and omit `resourceBaseUrl`.

SDK 3.1.9 also advertises `v85-windowed-media-v1`. It fetches nearby camera, geometry and matte data as the character moves. The browser checks the first frame and required models before playback. A short-lived route can change on renewal. Use the SDK for transfers and keep signed URLs out of logs. Existing 3.1.8 pins still work. Start a new 3.1.9 session to use bounded prefetch.

- A job ID selects that pending build. Omitting it selects the published version. Previewing leaves the reserved build credit untouched. Standard runtime usage and concurrency rules apply to API sessions.
- Approval in Workspace switches just that template and consumes one build credit. Rejection releases the reservation. A decided or superseded job cannot start another preview.
- For `private_station_unavailable`, retry the same job later. Removing its ID would select the published version.

## Prepare the full-head bundle

Choose a template with `runtime_pipeline` set to `v8.5`. Check that `GET /api/v1/runtime/releases` lists SDK `3.1.7` with `v85-whole-head-v1`, `v85-eye-control-v1`, `v85-public-poses-v1`, `v85-idle-motion-v1` and `v85-idle-expression-v1`. Keep the API key on your server. For self-hosting, download `GET /api/v1/runtime/hosted-families/{avatar_id}/{template_code}?pipeline=v8.5` and serve the verified encrypted directory over HTTPS. Both speech models are included.

In the web example, set `KASAMILA_RUNTIME_PIPELINE=v8.5`, `KASAMILA_SDK_VERSION=3.1.7` and `KASAMILA_RESOURCE_BASE_URL` for that directory. The optional session fields are `v85_eyes` and `v85_pose`. Omit the pose to keep video movement or a fixed portrait. The default eye mode uses Audio2Face with added blinks. Use native timing to see only model output. It can contain no full blinks. Video templates also support their own gaze and blink timing.

## Create a V8.5 session

In the example backend, check the current release before calling `POST /api/v1/runtime/sessions`. Merge `options` into the session body alongside your authorized template, origin, input modes and output mode. These options are for full-head resources only. Omit `v85Pose` to use the template pose.

```js
import {v8SessionOptions} from './examples/shared/v8-contract.mjs'
const options = await v8SessionOptions(apiBase, {
  style: 'C', emotion: 'Neutral', strength: 0,
  v8Model: 'flash', v8Preload: 'speech',
  eyeMode: 'a2f', blinkMode: 'auto'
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

Flash targets 60 fps and Pro targets 30 fps. Check playback at the template’s original dimensions on the target device.

### Check playback on mobile

WASM and WebGPU run speech inference. Both use WebGL 2 to draw the full head. SDK 3.1.7 renders a complete frame before updating the visible canvas on phones. It keeps the original dimensions and transfers a bitmap when available, with a separate display canvas as the fallback.

Keep the page visible. Let the avatar idle for a few seconds, then play a continuous speech sample. In the playback result, compare `health.idleRefreshFPS` with `health.refreshFPS`. These estimates count distinct browser refresh callbacks after frame submission during idle and speech. They can be null when there are too few samples. Also check `displayPath`, `longestRefreshGapMs`, `skippedFrames` and `rebufferCount` under `health`.

`wallFPS` measures frame submissions. Several frames can arrive before a single refresh. Browser counters cannot measure the physical display directly. Check the system browser and the in-app browser on the target phone separately.

## Create and review a template in Workspace

1. In Workspace, open Custom avatars. Choose a draft or an existing template to rebuild. For a new avatar, enter its profile first. Only submit material you have permission to use.
2. Upload an MP4 of one speaker or one clear, front-facing portrait with both eyes visible and the full head in frame. Portraits must be single-frame, opaque JPEG, PNG or WebP images with the original background. Avoid collages. Choose transparency only for video with a solid green or blue screen.
3. Confirm the background and submit once. The service reserves one build credit and runs stages 1–9 automatically. You can leave the page and reopen the same job. Check its status before uploading again after an interruption.
4. At stage 10, preview the output at its original dimensions and check speech, blinks, the background and idle motion. Accepting consumes the reserved build credit and activates that version. Rejecting releases the credit. The last approved version stays available during a rebuild.

Avatar creation credits, template builds and paid runtime duration are accounted for separately. Workspace provides the preview session. Create application sessions on your backend.

## Models and styles

A single full-head download includes Flash, Pro and styles C, M and J. The example starts with Flash. Set `KASAMILA_V8_MODEL=pro` before starting the backend or call `await avatar.setV8Model('pro')` between utterances. Read `avatar.v8Model` to confirm the current selection. Switching keeps the existing session clock.

## Select a template and host the encrypted files

On your backend, call `GET /api/v1/runtime/catalog` with `Authorization: Bearer <API key>`. Follow `data.next_cursor` and find a published `runtime_pipeline = v8.5` entry in `data.items[].templates[]`. Keep the 12-digit avatar ID and three-digit template code as strings with leading zeros. Supply `KASAMILA_API_KEY` through the server environment and run the command from the public example repository root.

```sh
python scripts/stage_v8.py "$KASAMILA_AVATAR_ID-$KASAMILA_TEMPLATE_CODE" --pipeline v8.5 --cache ./private-cache --output ./media-head
```

The script checks `X-Content-SHA256`, `X-V8-Manifest-SHA256` and encrypted objects. Reuse the same cache after an interruption and choose an unused output path. Keep the cache outside the web root. Serve only the verified directory over HTTPS. For media CORS, allow the exact player frame origin in the media request’s `Origin` header. Set `KASAMILA_RESOURCE_BASE_URL` to its HTTPS URL ending in a slash. Both speech models are included.

- **Session** — Set `APP_ORIGIN` and the API key allowlist to the app page origin, including the scheme, host and non-default port.
- **Media CORS** — In DevTools → Network, inspect the request `Origin` on `<sha256>.json` and `objects/<sha256>`. The SDK player frame reads these files, even when your app hosts them. For `Origin: https://www.kasamila.com`, return `Access-Control-Allow-Origin: https://www.kasamila.com` on the media host and CDN, including 200 and 206 responses. `https://kasamila.com` is a separate origin. If supporting multiple origins, return one matching allowlisted value and `Vary: Origin`. Keep API keys and session tokens off the media host.
- **SDK files** — The runtime manifest supplies the absolute `sdk.package_url` for `release.json`. Keep the original file and its checksum intact. Your app and media directory do not need a copy.

## Create a session on the server

Place this module at the repository root. Authenticate and rate-limit your users first. Resolve the approved API host, key, template, directory and app origin from server configuration. The origin includes the scheme, host and port. Send only the return value to the requesting browser with `Cache-Control: no-store`.

```js
import {resourceDirectory, v8SessionOptions} from './examples/shared/v8-contract.mjs';

export async function openSession({apiBase, apiKey, avatarId, templateCode, appOrigin, directory}) {
  const resourceBaseUrl = resourceDirectory(directory);
  const options = await v8SessionOptions(apiBase, {style: 'C', emotion: 'Neutral', v8Model: 'flash', v8Preload: 'speech'}, fetch, '3.1.7');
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

## First frame, speech and the session clock

Check `v8_clock.state` and `prepare_until` while preparing. The session holds a concurrency seat. The first frame may appear while speech is still loading. Use `v8_preload: 'poster'` to defer speech. Before connecting a voice provider, wait for `await player.prepareSpeech()` and check `v8_clock.state = ready` or `onV8ClockStarted`. Use the server’s `started_at` and `expires_at` for timing. Pauses, idle motion and model changes leave the clock running.

Template builds and application runtime are metered separately. Call `await player.destroy()` on exit. If initialization fails after a token was issued and no player exists, send `POST /api/v1/runtime/sessions/end` with the session token to release the seat. Create a new session after a preparation timeout.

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

SDK 3.1.7 advertises `v8-playback-health-v1`. Play the same audio in automatic mode first. After the utterance ends, wait for the backend change to finish before starting another input. The session clock keeps running.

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
