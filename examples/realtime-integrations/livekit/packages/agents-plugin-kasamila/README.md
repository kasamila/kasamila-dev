# Kasamila for LiveKit Node Agents

Proposed server helper for LiveKit Agents. The `@livekit` scope belongs to LiveKit. Use `npm pack` here and install the local tarball until there is an official release. Requires Node 22+. Use the normal agent audio output.

```js
import {AvatarSession, KasamilaAPI} from "@livekit/agents-plugin-kasamila";

await ctx.connect();
const marker = new AvatarSession();
await marker.start(session, ctx.room);
ctx.addShutdownCallback(async () => marker.aclose());
// Start your existing voice agent as usual.

// In a separate, authenticated server endpoint
const client = new KasamilaAPI();
const bootstrap = await client.createSession({origin: "https://app.example.org"});
```

Set `KASAMILA_AVATAR_ID` and optionally `KASAMILA_TEMPLATE_CODE` on both servers. Only the server issuing browser sessions needs `KASAMILA_API_KEY` and `KASAMILA_RESOURCE_BASE_URL`. For eligible managed templates set `KASAMILA_MANAGED_MEDIA=1` and omit the directory. Select the allowed origin on the server. Deliver the bootstrap with `Cache-Control: no-store`. To release an unused bootstrap call `client.endSession(bootstrap.sessionToken, origin)`.

[Browser and Python setup](https://github.com/kasamila/kasamila-dev/tree/main/examples/realtime-integrations/livekit)
