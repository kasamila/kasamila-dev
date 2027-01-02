[English](sdk_1_11_0_third_party_migration.en.md) | [简体中文](sdk_1_11_0_third_party_migration.md)

# Migrating an existing application

New Kasamila templates use V8.5. The examples pin Web SDK 3.1.7. Preview in Workspace before integrating with your own application. See the [V8.5 full-head guide](https://www.kasamila.com/portal/docs/native-v8?lang=en).

## Replace the player

Call `loadKasamila(sdk)` with the SDK descriptor returned by your server. Create the player with `Kasamila.create(options)`, then wait for speech readiness. Configure cross-origin access for the Worker and resource host. Destroy the old player and switch versions in a separate page or iframe. End any issued session if creation fails.

## Use a published template

Your backend issues the session token. Authorize the signed-in user for the selected avatar and request the actual `input_modes` and `output_mode`. You can provide the example’s full 3.1.7 client contract. Omitting `client` lets the server select a compatible version for a published full-head template. Load the SDK specified in the response. Keep tokens scoped to the intended user, origin and template.

Existing private work can keep its pinned SDK and matching media. During a rebuild, retain any directory still in use. After approval in Workspace, close old sessions and switch the template version and encrypted directory together for new sessions.

## Migration checklist

1. Verify the template in the key owner’s workspace. Record the current resource URL and version.
2. Download the approved full-head release to a new directory. Check manifest hashes and allowed origins.
3. Use a fresh session on a test page. Check first frame, first syllable, continuous playback, interruption, close and reopen.
4. Match the SDK, model and asset directory in the application. Repeat the checks after deployment.
5. If a private template still needs a full-head version, leave its current integration in place. Changing the SDK pin or renaming old assets cannot convert it.

## Select a template and host the encrypted files

On your backend, call `GET /api/v1/runtime/catalog` with `Authorization: Bearer <API key>`. Follow `data.next_cursor` and find a published `runtime_pipeline = v8.5` entry in `data.items[].templates[]`. Keep the 12-digit avatar ID and three-digit template code as strings with leading zeros. Supply `KASAMILA_API_KEY` through the server environment and run the command from the public example repository root.

```sh
python scripts/stage_v8.py "$KASAMILA_AVATAR_ID-$KASAMILA_TEMPLATE_CODE" --pipeline v8.5 --cache ./private-cache --output ./media-head
```

The script downloads the asset from `GET /api/v1/runtime/hosted-families/{avatar_id}/{template_code}?pipeline=v8.5` and checks `X-Content-SHA256`, `X-V8-Manifest-SHA256` and encrypted objects. Reuse the same cache after an interruption and choose an unused output path. Keep the cache outside the web root. Serve only the verified directory over HTTPS. For media CORS, allow the exact player frame origin in the media request’s `Origin` header. Set `KASAMILA_RESOURCE_BASE_URL` to its HTTPS URL ending in a slash. Both speech models are included.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| A new version is missing | Confirm approval in Workspace, key ownership and catalog pagination. |
| Version mismatch at session creation | Match the template’s `runtime_pipeline`, `client.sdk_version` and the verified resource directory. |
| The first frame appears without speech | Wait for speech readiness. Start audio from a user gesture and check the session’s input modes. |
| Switching avatars fails | Await the previous player’s destruction. Use a fresh manifest and token for the next session. |
| Playback stutters | Use one clip and log refresh rate, audio interruptions, skipped frames and rebuffering. Separate cold and cached starts. |
| Playback has ended | End the session explicitly. Keep status codes and request IDs in diagnostics and exclude credentials. |
