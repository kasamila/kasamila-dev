[English](api_v1_runtime_integration_guide.en.md) | [简体中文](api_v1_runtime_integration_guide.md)

# Kasamila Runtime sessions and Agent integration

New Kasamila templates use V8.5. The examples pin Web SDK 3.1.7. Preview in Workspace before integrating with your own application. See the [V8.5 full-head guide](https://www.kasamila.com/portal/docs/native-v8?lang=en).

## Use a published template

Your backend issues the session token. Authorize the signed-in user for the selected avatar and request the actual `input_modes` and `output_mode`. You can provide the example’s full 3.1.7 client contract. Omitting `client` lets the server select a compatible version for a published full-head template. Load the SDK specified in the response. Keep tokens scoped to the intended user, origin and template.

Existing private work can keep its pinned SDK and matching media. During a rebuild, retain any directory still in use. After approval in Workspace, close old sessions and switch the template version and encrypted directory together for new sessions.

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

## First frame, speech and the session clock

Check `v8_clock.state` and `prepare_until` while preparing. The session holds a concurrency seat. The first frame may appear while speech is still loading. Use `v8_preload: 'poster'` to defer speech. Before connecting a voice provider, wait for `await player.prepareSpeech()` and check `v8_clock.state = ready` or `onV8ClockStarted`. Use the server’s `started_at` and `expires_at` for timing. Pauses, idle motion and model changes leave the clock running.

Template builds and application runtime are metered separately. Call `await player.destroy()` on exit. If initialization fails after a token was issued and no player exists, send `POST /api/v1/runtime/sessions/end` with the session token to release the seat. Create a new session after a preparation timeout.

## MCP / Agent API

`POST https://www.kasamila.com/api/v1/mcp/rpc` uses permanent server-side API Key authorization, JSON-RPC 2.0 and MCP Streamable HTTP without SSE.

Tools: `list_avatars`, `list_avatar_templates`, `create_runtime_session`, `get_runtime_session_status`, `enqueue_audio_source`, `stop_runtime_session`.

```json
{"jsonrpc":"2.0","id":"init-1","method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"your-agent","version":"1.0.0"}}}
```

```json
{
  "jsonrpc": "2.0", "id": "session-1", "method": "tools/call",
  "params": {
    "name": "create_runtime_session",
    "arguments": {
      "avatar_id": "999000000001", "template_code": "001",
      "origin": "https://app.example.com",
      "input_modes": ["audio_url"], "output_mode": "original",
      "max_duration_seconds": 600
    }
  }
}
```

Send the session token only to the authorized page. For Agent audio, include `audio_url` and allow the page origin in the audio host’s CORS policy. On full-head pages the host handles command delivery. Use the session token to request `GET /api/v1/runtime/commands?after=0`. Process commands in order and remember the last handled sequence to prevent replay after a reconnect. Use `await player.setAudioUrl(url)` for an authorized HTTPS source. Report the result with `POST /api/v1/runtime/commands/{command_id}/ack`. The acknowledgement records how the page handled the command.

For full-head templates, `create_runtime_session` accepts `v8_model`, `v8_preload`, `v8_controls`, `v85_eyes` and `v85_pose`. Inspect `tools/list` for the current schema.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| A new version is missing | Confirm approval in Workspace, key ownership and catalog pagination. |
| Version mismatch at session creation | Match the template’s `runtime_pipeline`, `client.sdk_version` and the verified resource directory. |
| The first frame appears without speech | Wait for speech readiness. Start audio from a user gesture and check the session’s input modes. |
| Switching avatars fails | Await the previous player’s destruction. Use a fresh manifest and token for the next session. |
| Playback stutters | Use one clip and log refresh rate, audio interruptions, skipped frames and rebuffering. Separate cold and cached starts. |
| Playback has ended | End the session explicitly. Keep status codes and request IDs in diagnostics and exclude credentials. |
