[English](api_v1_geometry_runtime_guide.en.md) | [简体中文](api_v1_geometry_runtime_guide.md)

# Full-head rendering and resource hosting

New Kasamila templates use V8.5. The examples pin Web SDK 3.1.7. Preview in Workspace before integrating with your own application. See the [V8.5 full-head guide](https://www.kasamila.com/portal/docs/native-v8?lang=en).

## Browser example

Run [examples/geometry-runtime-web](https://github.com/kasamila/kasamila-dev/tree/main/examples/geometry-runtime-web). Verify that `GET /api/v1/runtime/releases` reports `supported` and `v85-whole-head-v1` before creating the session. The server declares capabilities through `v8SessionOptions`. With a content security policy, allow the SDK iframe and configure script, connection, media and Worker origins for your deployment. If the Worker uses a Blob URL, include `worker-src blob:` in the owning document's policy. Idle playback uses the selected pose and eye controls. Start speech after `onV8SpeechReady`.

## Select a template and host the encrypted files

On your backend, call `GET /api/v1/runtime/catalog` with `Authorization: Bearer <API key>`. Follow `data.next_cursor` and find a published `runtime_pipeline = v8.5` entry in `data.items[].templates[]`. Keep the 12-digit avatar ID and three-digit template code as strings with leading zeros. Supply `KASAMILA_API_KEY` through the server environment and run the command from the public example repository root.

```sh
python scripts/stage_v8.py "$KASAMILA_AVATAR_ID-$KASAMILA_TEMPLATE_CODE" --pipeline v8.5 --cache ./private-cache --output ./media-head
```

The script downloads the asset from `GET /api/v1/runtime/hosted-families/{avatar_id}/{template_code}?pipeline=v8.5` and checks `X-Content-SHA256`, `X-V8-Manifest-SHA256` and encrypted objects. Reuse the same cache after an interruption and choose an unused output path. Keep the cache outside the web root. Serve only the verified directory over HTTPS. For media CORS, allow the exact player frame origin in the media request’s `Origin` header. Set `KASAMILA_RESOURCE_BASE_URL` to its HTTPS URL ending in a slash. Both speech models are included.

- **Session** — Set `APP_ORIGIN` and the API key allowlist to the app page origin, including the scheme, host and non-default port.
- **Media CORS** — In DevTools → Network, inspect the request `Origin` on `<sha256>.json` and `objects/<sha256>`. The SDK player frame reads these files, even when your app hosts them. For `Origin: https://www.kasamila.com`, return `Access-Control-Allow-Origin: https://www.kasamila.com` on the media host and CDN, including 200 and 206 responses. `https://kasamila.com` is a separate origin. If supporting multiple origins, return one matching allowlisted value and `Vary: Origin`. Keep API keys and session tokens off the media host.
- **SDK files** — The runtime manifest supplies the absolute `sdk.package_url` for `release.json`. Keep the original file and its checksum intact. Your app and media directory do not need a copy.

## Prepare the browser page

The resource URL must point to a directory ending in a slash. Keep the cache, permanent key and authorization headers off the asset host.

Mount a `<kasamila-avatar>` with a real width and height. Reserve space at the template’s aspect ratio. Request `original` output unless `available_output_modes` includes `transparent` and you need transparency. Check hair edges and the background against both light and dark surfaces.

Check for WebGL 2. Use WASM for speech inference, or WebGPU on supported devices. On mobile, destroy the previous player before requesting and initializing another avatar.

## Models and styles

A single full-head download includes Flash, Pro and styles C, M and J. The example starts with Flash. Set `KASAMILA_V8_MODEL=pro` before starting the backend or call `await avatar.setV8Model('pro')` between utterances. Read `avatar.v8Model` to confirm the current selection. Switching keeps the existing session clock.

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

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| A new version is missing | Confirm approval in Workspace, key ownership and catalog pagination. |
| Version mismatch at session creation | Match the template’s `runtime_pipeline`, `client.sdk_version` and the verified resource directory. |
| The first frame appears without speech | Wait for speech readiness. Start audio from a user gesture and check the session’s input modes. |
| Switching avatars fails | Await the previous player’s destruction. Use a fresh manifest and token for the next session. |
| Playback stutters | Use one clip and log refresh rate, audio interruptions, skipped frames and rebuffering. Separate cold and cached starts. |
| Playback has ended | End the session explicitly. Keep status codes and request IDs in diagnostics and exclude credentials. |
