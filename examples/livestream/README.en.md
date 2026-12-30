# YouTube / Twitch digital human livestream example

The hosted YouTube and Twitch demos use OpenAI voice. The standalone server in this directory uses the Qwen adapter described below. Its provider settings apply only to your local instance.

Use a V8.5 environment and [the full repository](https://github.com/kasamila/kasamila-dev/tree/main/examples/livestream). Keep `examples/shared/v8_contract.py` next to the example directory. Follow [resource setup](https://github.com/kasamila/kasamila-dev/blob/main/examples/geometry-runtime-web/README.en.md) before running the server. It checks the published SDK 3.1.7 pin before opening a session. The defaults are `KASAMILA_STYLE=C` and `KASAMILA_EMOTION=Neutral`.

[中文](README.md)

This example consumes the published Kasamila Runtime API/SDK without modifying API, SDK or geometry code. YouTube uses the official gRPC `liveChatMessages.streamList` connection with `nextPageToken` for reconnects; Twitch uses EventSub WebSockets and Send Chat Message. Valid comments are submitted as text to Qwen realtime.

## Run locally

```bash
python -m venv .venv
# Activate the virtual environment
pip install -r requirements.txt
cp .env.example .env
# Fill local credentials in .env only
python authorize.py
uvicorn server:app --host 127.0.0.1 --port 8877
```

Register `OAUTH_CALLBACK` with the platform app. Twitch requests `user:read:chat user:write:chat`; YouTube requests `https://www.googleapis.com/auth/youtube.force-ssl`. Enable YouTube Data API v3 and configure Google consent, test users or verification as required. Authorize the actual channel owner. Each local instance manages one stream, with separate credentials for each platform.

Enable the API in the OAuth client's own Google Cloud project and add that scope under Google Auth Platform Data Access. Adding test users does not replace API enablement or granting permissions. The adapter distinguishes disabled API, insufficient scope, missing channel, and OAuth client/code/callback errors. Diagnostic logs include only safe error categories, never credentials, authorization codes or upstream response bodies.

Configure your Beijing/Singapore workspace WSS in `QWEN_ENDPOINT`; the default model is `qwen3.8-omni-flash-realtime`. Set `KASAMILA_RESOURCE_BASE_URL` to the HTTPS directory holding the verified V8.5 manifest and encrypted objects. Include the trailing slash. Your Runtime Key must allow the chosen template and `DEMO_ORIGIN`, and have sufficient quota and concurrency.

Set a random `SOURCE_TOKEN` of at least 20 characters. Add this OBS Browser Source:

```text
http://127.0.0.1:8877/portal/apps/live/obs#room=demo&token=<SOURCE_TOKEN>
```

Use 1920×1080, enable **Control audio via OBS**, and disable **Shutdown source when not visible**. OBS handles streaming to YouTube/Twitch. Fragments do not enter HTTP access logs; the whole source URL grants control and must remain private. Bind this development server to loopback only.

The source renews before Runtime expiry, keeps the last frame with alpha during replacement, and restores animation after the new player has painted. Event polling stays online. Qwen connects only while generating a reply and closes afterwards; idle chat sends no silence, while text-only replies still consume text tokens. For YouTube, select YouTube–RTMPS in OBS and use the Studio server and stream key. Successful OAuth does not mean video has reached YouTube: health `noData` calls for checking encoder network access and ingest settings.

## Behavior and limits

YouTube keeps one TLS connection to `youtube.googleapis.com:443` while idle, resumes completed batches after disconnects, and reconnects before OAuth expiry. `grpcio` and `protobuf` are installed with this sample's requirements; no generated Google SDK or protoc build is required. The small protobuf wire contract in `host/youtube_stream.py` follows the official schema and ignores unused fields. Initial history is filtered by publish time, including multi-batch history. Partially consumed batches may be redelivered and are deduplicated. OBS release cancels the RPC/channel. There is no REST polling fallback. Reads and text sends still consume YouTube quota.

- Filters duplicates, bot echoes, commands, emote-only messages, links, repeated characters, flooding and configured blocked terms.
- Each accepted comment receives a platform text reply with `@username`. Low traffic receives spoken replies for each comment; busy chat selects questions with viewer fairness and an interval. OBS acknowledges playback to prevent overlapping speech.
- Remembers the last four turns independently per viewer for 30 minutes by default. Memory is cleared when the stream session ends. Reconnects do not promise persistent memory across streams.
- Rate limits queue retries; permissions, offline streams, moderation and model failures produce visible status. Delivery cannot be guaranteed when the platform rejects an API request. Accepted queues are process-local; stopping/restarting does not replay old messages.
- Existing Runtime authorization rotates every ten minutes. Closing or losing OBS releases the session; continuous streaming consumes normal Runtime quota.
- The hosted Portal includes platform video/chat embeds and an additional viewer OAuth text box. Viewer messages use the viewer's identity, never the broadcaster's credentials.

Hosted Portal credentials are configured through **Admin → Application demos → Livestream demos**. Environment variables are only for this standalone sample. The hosted version adds Admin authentication, CSRF, encrypted token storage, same-origin checks, single-source OBS ownership and source revocation.

Official protocols: [YouTube streamList](https://developers.google.com/youtube/v3/live/docs/liveChatMessages/streamList), [gRPC contract](https://developers.google.com/youtube/v3/live/streaming-live-chat), [YouTube insert](https://developers.google.com/youtube/v3/live/docs/liveChatMessages/insert), [Twitch chat](https://dev.twitch.tv/docs/chat/send-receive-messages/), [EventSub WebSockets](https://dev.twitch.tv/docs/eventsub/handling-websocket-events/), [Qwen client events](https://help.aliyun.com/en/model-studio/client-events).

## YouTube continuation

`YOUTUBE_FOLLOW=true` follows broadcasts on the same reusable ingest stream. Opt in with `YOUTUBE_AUTO_CONTINUE=true` (default false) to create a successor only while the OBS browser source is connected, the old broadcast is complete and ingest is active. The successor preserves title/privacy and binds the same stream key. YouTube auto-start/stop are disabled; the sample automatically transitions its ready successor to live after confirming active ingest, including when OBS never disconnected. Enable OBS automatic reconnect. Video changes do not require OAuth again; revoked/expired refresh credentials still do.

Persist `YOUTUBE_STATE_FILE` (default youtube-state.json) and exclude it from version control. Creation intent is recorded before insertion. Ambiguous results are reconciled without duplicate insertion; inspect YouTube Studio for unresolved outcomes. Run one process only. This cannot restart OBS, repair networking, bypass platform restrictions, reset keys or revive completed broadcasts. Keep state/token files and stream keys private.

Run only one auto-continuation instance per ingest stream. Use a separate state file when changing the channel or initial video so prior creation records are not lost. If YouTube forces the new broadcast to private, continuation pauses for review instead of silently starting with different visibility.

The server reserves a seat during model preparation. Runtime metering starts when the speech clock activates. Use the server’s `v8_clock.prepare_until` as the deadline. The SDK renews short-lived grants. Wait for `player.prepareSpeech()` before opening a voice connection. Use the returned `expires_at` for the active deadline. Automatic speech preparation starts the clock as soon as it succeeds. For user-controlled startup choose `poster`. Always close the player with `destroy()`.
