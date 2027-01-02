[English](sdk_2_runtime_release_contract.en.md) | [简体中文](sdk_2_runtime_release_contract.md)

# Protected assets and version selection

New Kasamila templates use V8.5. The examples pin Web SDK 3.1.7. Preview in Workspace before integrating with your own application. See the [V8.5 full-head guide](https://www.kasamila.com/portal/docs/native-v8?lang=en).

## Verify the client

Check `GET /api/v1/runtime/releases`, then set `client.sdk_version` and `update_policy: 'pinned'` to select a tested release. The client uses `loader_url` and `entry_sha256` from the session response. The official loader uses SRI to verify the entry point. Deploy the script, Worker and WASM from the same release directory. Keep the previous assets available until existing sessions have ended.

## Use a published template

Your backend issues the session token. Authorize the signed-in user for the selected avatar and request the actual `input_modes` and `output_mode`. You can provide the example’s full 3.1.7 client contract. Omitting `client` lets the server select a compatible version for a published full-head template. Load the SDK specified in the response. Keep tokens scoped to the intended user, origin and template.

Existing private work can keep its pinned SDK and matching media. During a rebuild, retain any directory still in use. After approval in Workspace, close old sessions and switch the template version and encrypted directory together for new sessions.

## Select a template and host the encrypted files

On your backend, call `GET /api/v1/runtime/catalog` with `Authorization: Bearer <API key>`. Follow `data.next_cursor` and find a published `runtime_pipeline = v8.5` entry in `data.items[].templates[]`. Keep the 12-digit avatar ID and three-digit template code as strings with leading zeros. Supply `KASAMILA_API_KEY` through the server environment and run the command from the public example repository root.

```sh
python scripts/stage_v8.py "$KASAMILA_AVATAR_ID-$KASAMILA_TEMPLATE_CODE" --pipeline v8.5 --cache ./private-cache --output ./media-head
```

The script downloads the asset from `GET /api/v1/runtime/hosted-families/{avatar_id}/{template_code}?pipeline=v8.5` and checks `X-Content-SHA256`, `X-V8-Manifest-SHA256` and encrypted objects. Reuse the same cache after an interruption and choose an unused output path. Keep the cache outside the web root. Serve only the verified directory over HTTPS. For media CORS, allow the exact player frame origin in the media request’s `Origin` header. Set `KASAMILA_RESOURCE_BASE_URL` to its HTTPS URL ending in a slash. Both speech models are included.

## First frame, speech and the session clock

Check `v8_clock.state` and `prepare_until` while preparing. The session holds a concurrency seat. The first frame may appear while speech is still loading. Use `v8_preload: 'poster'` to defer speech. Before connecting a voice provider, wait for `await player.prepareSpeech()` and check `v8_clock.state = ready` or `onV8ClockStarted`. Use the server’s `started_at` and `expires_at` for timing. Pauses, idle motion and model changes leave the clock running.

Template builds and application runtime are metered separately. Call `await player.destroy()` on exit. If initialization fails after a token was issued and no player exists, send `POST /api/v1/runtime/sessions/end` with the session token to release the seat. Create a new session after a preparation timeout.
