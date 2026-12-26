[English](README.en.md) | [简体中文](README.md)

# Kasamila Geometry Runtime browser example

[Get the example](https://github.com/kasamila/kasamila-dev/tree/main/examples/geometry-runtime-web) · [Shared session options](https://github.com/kasamila/kasamila-dev/blob/main/examples/shared/v8-contract.mjs)

The example uses V8 and Web SDK 3.0.17 by default. Run it from the public repository root and keep `examples/shared` alongside it. Your server exchanges an API key for a short-lived session. The browser loads the selected SDK and encrypted files from your host. The local demo listens on loopback. Add user authentication, template authorization and rate limits before exposing a session endpoint.

## V8.5 full head (opt-in per template)

The default remains V8 with 3.0.17. Check that `GET /api/v1/runtime/releases` lists 3.1.0 as `supported` with `v85-whole-head-v1`. Choose a visually approved template with an available V8.5 bundle. For creation in Workspace, check `whole_head.formats` from `GET /api/v1/training/v8/contract`. Use an MP4 at the original resolution. A single opaque portrait requires the original background.

Set `KASAMILA_API_KEY`, `KASAMILA_AVATAR_ID` and `KASAMILA_TEMPLATE_CODE` on the server. From the repository root, stage to a new directory.

```sh
python scripts/stage_v8.py "$KASAMILA_AVATAR_ID-$KASAMILA_TEMPLATE_CODE" --pipeline v8.5 --output ./media-head --cache ./private-cache
```

The script requests `GET /api/v1/runtime/hosted-families/{avatar_id}/{template_code}?pipeline=v8.5`. A single bundle contains both models and all three styles. Serve the verified output directory over HTTPS with cross-origin access. Keep the cache and API key private. Set `KASAMILA_RESOURCE_BASE_URL` to that directory with a trailing slash. Match `KASAMILA_OUTPUT_MODE` to the template (`original` or `transparent`). Allowlist `APP_ORIGIN` on the API key.

```sh
export KASAMILA_RUNTIME_PIPELINE=v8.5 KASAMILA_SDK_VERSION=3.1.0 KASAMILA_V8_MODEL=flash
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

To roll back, switch to `v8`, `3.0.17` and the previous V8 resource directory together, then create a fresh session. The two-bundle download instructions below apply only to V8.

## Flash and Pro

SDK 3.0.17 defaults to Flash. Use `KASAMILA_V8_MODEL=pro` on the example server to request Pro. For earlier SDK pins, unset `KASAMILA_V8_MODEL`. In your own client, pass `v8_model` in the session request or `v8Model` to `Kasamila.create`. The client option takes precedence. Both accept `"flash"` and `"pro"`. With a ready avatar you can switch between utterances using `await avatar.setV8Model("pro")` or `await avatar.setV8Model("flash")`. The session clock keeps running. Check `avatar.v8Model` for the active selection.

Self-hosted deployments need two encrypted ZIPs. Download the template from `GET /api/v1/runtime/hosted-families/{avatar_id}/{template_code}` and the shared model bundle from the same URL with `?bundle=speech`. Use your workspace key on the server for both. Verify each ZIP against `X-Content-SHA256` and each JSON manifest against `X-V8-Manifest-SHA256`. Place both manifests beside the same `objects/` directory at `KASAMILA_RESOURCE_BASE_URL`. Keep existing immutable files. Share the speech bundle across templates in the same deployment. The browser downloads only the selected model. The portal handles both bundles automatically.

## Prepare the V8 resources

1. Choose a published V8 template, either public or private to your workspace. Confirm that `GET /api/v1/runtime/releases` lists a supported 3.0.17 release with `geometry-v8` in your environment. The example checks this before opening a session.
2. From your backend, send a request to `GET /api/v1/runtime/hosted-families/{avatar_id}/{template_code}` with your API key as a Bearer token. Verify the ZIP against `X-Content-SHA256`. Serve the JSON manifest and `objects/` intact from your HTTPS directory. Allow cross-origin reads from the SDK origin. End the base URL with a slash.
3. Authorize the application origin. Set `KASAMILA_API_KEY` through your server's secret store. Keep it out of browser code, Git and logs. Use Node.js 20 or later and replace the following sample values with your own.

```bash
export KASAMILA_API_BASE='https://api.example.com'
export KASAMILA_AVATAR_ID='999000000001'
export KASAMILA_TEMPLATE_CODE='001'
export KASAMILA_RUNTIME_PIPELINE='v8'
export KASAMILA_SDK_VERSION='3.0.17'
export KASAMILA_RESOURCE_BASE_URL='https://assets.example.com/avatars/001/'
export KASAMILA_OUTPUT_MODE='original'
export APP_ORIGIN='http://127.0.0.1:8788'
node examples/geometry-runtime-web/server.mjs
```

## Check playback

Open `http://127.0.0.1:8788/?lang=en`, select an audio file and play it. The initial style is C (Claire) with Neutral. Switch to M (Mark) or J (James) and try any of the 11 emotions, including Anger. With a template that includes a matte, set `KASAMILA_OUTPUT_MODE=transparent` and restart the example.

The browser can reuse verified ciphertext across visits and share identical model files between templates. Each session still requires authorization. Clearing browser data or disabling persistent storage can cause another download. Release the session on exit and stop playback before changing audio.

## First frame and playback

The server requests `v8_preload` for SDK 3.0.17 sessions. The default `speech` mode shows the first source frame and prepares speech for the selected avatar in the background. Set `KASAMILA_V8_PRELOAD=poster` to wait until playback before loading the models. The page reports downloaded and cached shared model data in MiB. Separate counters show verified geometry, video and matte blocks for the selected style. Look for `v8-continuous-source-v1`. When storage permits, the SDK stages the selected style before speech, then keeps the source playing between utterances.

The standalone V8 page enables cross-origin isolation for threaded WASM. Check `window.crossOriginIsolated` over HTTPS or on localhost. When embedding the page or using login popups, check compatibility with cross-origin resources and popup flows. Set `KASAMILA_ISOLATE_WASM=0` if needed. Single-threaded WASM can take longer to start playback. Restart the sample after changing its configuration.

## Run a V7 template

For SDK 2.1.0, prepare HLS media and a descriptor using the [geometry media guide](../../docs/api_v1_geometry_runtime_guide.en.md). Stop the demo and configure the key, template, output mode and origin for the V7 environment, then run the following commands.

```bash
export KASAMILA_RUNTIME_PIPELINE='v7'
export KASAMILA_SDK_VERSION='2.1.0'
export KASAMILA_MEDIA_DESCRIPTOR='/path/to/kasamila-media.json'
node examples/geometry-runtime-web/server.mjs
```

V7 offers C, G, H and I profiles. Run the V8 configuration again to switch back. Both paths use the official loader to select the SDK matched to the session.

With SDK 3.0.17, preparing the selected speech model and associated video, geometry and masks has a default allowance of 900 seconds without consuming runtime. Use the server’s `v8_clock.prepare_until` as the deadline. The seat stays occupied and the SDK renews 120-second grants. Wait for `player.prepareSpeech()` before opening a voice connection. Use the returned `expires_at` for the active deadline. Automatic speech preparation starts the clock as soon as it succeeds. For user-controlled startup choose `poster`. Always close the player with `destroy()`.

### Resume a timed-out download

On `kasamila-session-expired`, stop the player and call `destroy()`. Ask your backend for a fresh session when the user retries. The Geometry Runtime example offers **Resume download**. The SDK reauthorizes access, verifies ciphertext saved in IndexedDB and requests the missing chunks. Keep the same browser profile, top-level site and SDK origin. Partially received chunks, changed data and evicted or corrupt entries can download again. Private browsing or limited storage can prevent persistence. Keep session tokens, keys and decrypted models out of storage.
