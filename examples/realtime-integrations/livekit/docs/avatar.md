---
title: Kasamila avatar
description: Render a LiveKit voice agent as a talking avatar in the visitor's browser.
---

# Kasamila avatar

Kasamila animates a V8.5 avatar from the LiveKit agent's existing audio track. You keep the agent's STT, LLM, TTS and turn detection. The visitor's browser renders the avatar, so your agent server needs no additional rendering GPU.

**Client requirement.** Use the Kasamila browser binding. This integration marks the existing voice participant and publishes no avatar worker video track. A client that only displays a worker video track will show audio alone.

## Installation

This is a source preview for LiveKit Agents. From [kasamila-dev](https://github.com/kasamila/kasamila-dev), run the following from the repository root.

```sh
python -m pip install ./examples/realtime-integrations/livekit/packages/livekit-plugins-kasamila
npm install livekit-client@2.26.3 ./examples/realtime-integrations/livekit/packages/kasamila-livekit
```

Alternatively, install the Python distribution directly with Git.

```sh
python -m pip install "livekit-plugins-kasamila @ git+https://github.com/kasamila/kasamila-dev.git@main#subdirectory=examples/realtime-integrations/livekit/packages/livekit-plugins-kasamila"
```

## Credentials

Use a [Kasamila workspace](https://www.kasamila.com/portal) with a published avatar. Set `KASAMILA_AVATAR_ID` and `KASAMILA_TEMPLATE_CODE` in the agent and web server. Set `KASAMILA_API_KEY` on the web server. Add the page origin to the allowed origins. For standard templates, point `KASAMILA_RESOURCE_BASE_URL` to the HTTPS resource directory ending in a slash. Use `KASAMILA_MANAGED_MEDIA=1` and omit the directory only when the catalog indicates managed delivery.

## Mark the agent

```python
from livekit.plugins import kasamila

# Inside your job entrypoint with your AgentSession and Agent
await ctx.connect()
avatar = kasamila.AvatarSession()
await avatar.start(session, room=ctx.room)
await session.start(room=ctx.room, agent=agent)
```

The plugin adds public identifiers to the connected agent and clears them on job shutdown. Keep the standard room audio output. The [Node agent helper](https://github.com/kasamila/kasamila-dev/tree/main/examples/realtime-integrations/livekit/packages/agents-plugin-kasamila) offers the same participant attributes.

## Authorize the browser

In an authenticated POST handler at `/api/kasamila/session`, select the template and allowed origin server-side. Return the following result as JSON with `Cache-Control: no-store`.

```python
async def issue_avatar():
    async with kasamila.KasamilaAPI() as client:
        return await client.create_session(origin="https://app.example.org")
```

Use a separate LiveKit join token to connect the browser to the room. Dispatch a named agent in the room configuration when using explicit dispatch. The [sample server](https://github.com/kasamila/kasamila-dev/blob/main/examples/realtime-integrations/voice-avatar/server.py) does both.

## Connect audio

Mount a visible `<kasamila-avatar>` element. After `room.connect()`, attach one renderer for agent audio.

```js
import {RoomEvent} from "livekit-client";
import {attachKasamilaAvatar} from "@kasamila/livekit";

const handle = await attachKasamilaAvatar({
  element: document.querySelector("kasamila-avatar"),
  room, RoomEvent,
  onClose: () => room.disconnect(),
});
await room.localParticipant.setMicrophoneEnabled(true);
endButton.onclick = () => handle.close();
```

The binding follows a unique marked agent, even when its track arrives late. In a room with multiple agents, pass the trusted `agentIdentity`. Leave out `RoomAudioRenderer` and separate audio attachments for this track. LiveKit handles interruptions. Disconnect and Runtime expiry release the player. Create a new room and bootstrap for the next call.

[Run the complete example](https://github.com/kasamila/kasamila-dev/tree/main/examples/realtime-integrations/voice-avatar) · [Runtime guide](https://www.kasamila.com/portal/docs/native-v8?lang=en)
