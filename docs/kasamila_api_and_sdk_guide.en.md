[English](kasamila_api_and_sdk_guide.en.md) | [简体中文](kasamila_api_and_sdk_guide.md)

# Kasamila API and Web SDK handbook

New Kasamila templates use V8.5. The examples pin Web SDK 3.1.7. Preview in Workspace before integrating with your own application. See the [V8.5 full-head guide](https://www.kasamila.com/portal/docs/native-v8?lang=en).

## Create and review a template in Workspace

1. In Workspace, open Custom avatars. Choose a draft or an existing template to rebuild. For a new avatar, enter its profile first. Only submit material you have permission to use.
2. Upload an MP4 of one speaker or one clear, front-facing portrait with both eyes visible and the full head in frame. Portraits must be single-frame, opaque JPEG, PNG or WebP images with the original background. Avoid collages. Choose transparency only for video with a solid green or blue screen.
3. Confirm the background and submit once. The service reserves one build credit and runs stages 1–9 automatically. You can leave the page and reopen the same job. Check its status before uploading again after an interruption.
4. At stage 10, preview the output at its original dimensions and check speech, blinks, the background and idle motion. Accepting consumes the reserved build credit and activates that version. Rejecting releases the credit. The last approved version stays available during a rebuild.

Avatar creation credits, template builds and paid runtime duration are accounted for separately. Workspace provides the preview session. Create application sessions on your backend.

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

## Models and styles

A single full-head download includes Flash, Pro and styles C, M and J. The example starts with Flash. Set `KASAMILA_V8_MODEL=pro` before starting the backend or call `await avatar.setV8Model('pro')` between utterances. Read `avatar.v8Model` to confirm the current selection. Switching keeps the existing session clock.

## First frame, speech and the session clock

Check `v8_clock.state` and `prepare_until` while preparing. The session holds a concurrency seat. The first frame may appear while speech is still loading. Use `v8_preload: 'poster'` to defer speech. Before connecting a voice provider, wait for `await player.prepareSpeech()` and check `v8_clock.state = ready` or `onV8ClockStarted`. Use the server’s `started_at` and `expires_at` for timing. Pauses, idle motion and model changes leave the clock running.

Template builds and application runtime are metered separately. Call `await player.destroy()` on exit. If initialization fails after a token was issued and no player exists, send `POST /api/v1/runtime/sessions/end` with the session token to release the seat. Create a new session after a preparation timeout.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| A new version is missing | Confirm approval in Workspace, key ownership and catalog pagination. |
| Version mismatch at session creation | Match the template’s `runtime_pipeline`, `client.sdk_version` and the verified resource directory. |
| The first frame appears without speech | Wait for speech readiness. Start audio from a user gesture and check the session’s input modes. |
| Switching avatars fails | Await the previous player’s destruction. Use a fresh manifest and token for the next session. |
| Playback stutters | Use one clip and log refresh rate, audio interruptions, skipped frames and rebuffering. Separate cold and cached starts. |
| Playback has ended | End the session explicitly. Keep status codes and request IDs in diagnostics and exclude credentials. |
