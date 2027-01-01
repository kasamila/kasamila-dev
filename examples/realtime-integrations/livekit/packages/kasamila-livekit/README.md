# @kasamila/livekit

Give a LiveKit agent a face in the visitor's browser. Use with `livekit-client` 2.26.3 and a server running the [agent plugin](https://github.com/kasamila/kasamila-dev/tree/main/examples/realtime-integrations/livekit). This is a source preview. From this directory, run `npm pack` and install the resulting tarball in your app.

```js
import {RoomEvent} from "livekit-client";
import {attachKasamilaAvatar} from "@kasamila/livekit";

// After room.connect(), before enabling the visitor microphone.
const avatar = await attachKasamilaAvatar({
  room, RoomEvent, element: document.querySelector("kasamila-avatar"),
  onClose: () => room.disconnect(),
});
// On hangup
await avatar.close();
```

Mount a visible `<kasamila-avatar>`. The default POST route `/api/kasamila/session` returns the helper's JSON directly to an authenticated visitor. Pass `fetchBootstrap: () => fetchKasamilaBootstrap("/your/route")` to change it. Only a uniquely marked agent is selected automatically. Pass `agentIdentity` to choose between agents. The application owns the room. Avoid a second audio renderer. Clock expiry closes the avatar. Start a new call with fresh credentials.

[Runnable example](https://github.com/kasamila/kasamila-dev/tree/main/examples/realtime-integrations/voice-avatar)
