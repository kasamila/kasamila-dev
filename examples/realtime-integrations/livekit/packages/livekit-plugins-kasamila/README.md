# livekit-plugins-kasamila

Use Kasamila with LiveKit Agents. Your voice agent publishes audio as usual. The visitor's browser draws the avatar and plays the agent once.

Install from the [source directory](https://github.com/kasamila/kasamila-dev/tree/main/examples/realtime-integrations/livekit) with `python -m pip install .` inside this package. The distribution is a community preview. Use a server-side API key and the exact allowed page origin.

```python
from livekit.plugins import kasamila

async def bootstrap():
    async with kasamila.KasamilaAPI() as client:
        return await client.create_session(origin="https://app.example.org")
```

Set KASAMILA_API_KEY, KASAMILA_AVATAR_ID and KASAMILA_RESOURCE_BASE_URL on the backend. The last value is an HTTPS directory ending in a slash. For managed templates only, set KASAMILA_MANAGED_MEDIA=1 and omit that directory. Return the short-lived response only to the authorized visitor with Cache-Control set to no-store. Install `@kasamila/livekit` from the same source tree to attach the audio track.

[Full guide and example](https://github.com/kasamila/kasamila-dev/tree/main/examples/realtime-integrations/livekit) · [Runtime reference](https://www.kasamila.com/portal/docs/native-v8?lang=en)
