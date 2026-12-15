[English](native-v8.en.md) | [简体中文](native-v8.md)

# Run a V8 avatar with SDK 3.0.1

Start with the [audio file example](../examples/geometry-runtime-web/README.en.md). Then choose a source such as [LiveKit](../examples/realtime-integrations/livekit/README.en.md), [Pipecat](../examples/realtime-integrations/pipecat/README.en.md) or [OBS](../examples/realtime-integrations/obs-streamlabs/README.en.md).

## Select a template and host its encrypted files

1. From your server, call `GET /api/v1/runtime/catalog` with `Authorization: Bearer <API key>`. Follow `data.next_cursor` and select a template with `runtime_pipeline` set to `v8` in `data.items[].templates[]`. Keep the 12-digit `avatar_id` and three-digit `template_code` as strings, including leading zeros. Releases coexist. Check publication if the V8 marker is absent.
2. Use the authorized workspace key to download `GET /api/v1/runtime/hosted-families/{avatar_id}/{template_code}`. Check the SHA-256 of the entire ZIP against `X-Content-SHA256`. Extract it safely into a fresh directory. Verify the name and digest of `<X-V8-Manifest-SHA256>.json`. Preserve the adjacent `objects/` directory, ciphertext names and JSON bytes. Keep the API key on the server and keep legacy media separate.
3. Publish the directory on an HTTPS server you control. Validate a new version before switching references. Keep earlier directories available until their sessions finish. Restrict private resources and configure CORS for the application origin if needed. Confirm the browser can read the manifest and binary objects. Set `KASAMILA_RESOURCE_BASE_URL` to a directory such as `https://assets.example.com/avatar/release/`. Include a trailing slash and omit credentials, queries and fragments. HTTP loopback URLs work for local development.
4. Confirm `GET /api/v1/runtime/releases` lists SDK 3.0.1 as supported. The [shared helper](../examples/shared/v8-contract.mjs) checks the protocol, geometry contract and license capabilities. If the environment has yet to publish this version, wait before creating a V8 session. Use the existing contract for a legacy template.

## Create a session on the server

Place this module at the repository root. Authenticate and rate-limit your users first. Resolve the approved API host, key, template, directory and app origin from server configuration. The origin includes the scheme, host and port. Send only the return value to the requesting browser with `Cache-Control: no-store`.

```js
import {resourceDirectory, v8SessionOptions} from './examples/shared/v8-contract.mjs';

export async function openSession({apiBase, apiKey, avatarId, templateCode, appOrigin, directory}) {
  const resourceBaseUrl = resourceDirectory(directory);
  const options = await v8SessionOptions(apiBase, {style: 'C', emotion: 'Neutral'});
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
    player = await sdk.create({element, sessionToken, resourceBaseUrl});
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

The browser can reuse encrypted data. A release change, cleared storage, private browsing or quota pressure can cause another download. Authorization and metering apply to each session. If loading fails, check directory access, the manifest hash, CORS and the session origin while keeping authorization enabled.
