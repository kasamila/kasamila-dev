# @kasamila/pipecat

Render an agent in the visitor's browser. This community preview uses `@pipecat-ai/client-js` 1.20.0. Run `npm pack` here, then install the resulting tarball in your application.

```js
import {RTVIEvent} from "@pipecat-ai/client-js";
import {attachPipecatAvatar} from "@kasamila/pipecat";

const avatar = await attachPipecatAvatar({
  client, RTVIEvent, transport: "webrtc",
  element: document.querySelector("kasamila-avatar"),
  onClose: () => client.disconnect(),
});
await client.startBotAndConnect({endpoint: location.origin + "/start",
  requestData: {transport: "webrtc"}});
// On hangup
await avatar.close();
```

Mount before connecting. Choose `webrtc` for SmallWebRTC, or `daily` with DailyTransport and matching bot parameters. Never add a second audio renderer. The default POST route `/api/kasamila/session` returns JSON from the Python helper to the authenticated visitor. Set `fetchBootstrap` for another endpoint. New calls require fresh credentials. Your application owns the client and microphone.

[Example, backend and compatibility](https://github.com/kasamila/kasamila-dev/tree/main/examples/realtime-integrations/pipecat)
