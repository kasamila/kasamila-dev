[简体中文](README.md) | [English](README.en.md)

# OpenAI Realtime API + Kasamila SDK 3.1.7

The [local starter](../README.en.md) uses [`gpt-realtime-2.1`](https://developers.openai.com/api/docs/models/gpt-realtime-2.1) for speech-to-speech conversations. The Node.js relay sends microphone audio to OpenAI. Only the assistant's replies drive the avatar.

## Setup and migration

Follow the [shared setup](../README.en.md) for Kasamila. Set `OPENAI_API_KEY` in the server's `.env` and use the settings below. Check that your project has access to the model.

```dotenv
PROVIDER=openai
OPENAI_REALTIME_MODEL=gpt-realtime-2.1
```

[OpenAI lists](https://developers.openai.com/api/docs/deprecations/) January 20, 2027 as the retirement date for `gpt-realtime`. If you copied that default, update your existing `.env` or deployment variable and restart the relay with `npm start`. Keep your existing credentials. A missing or blank model selects the new default. An explicit override takes precedence and must support the same Realtime protocol.

## Audio and session behavior

The [adapter](../providers/openai.mjs) uses the same model in the WebSocket URL and `session.update`. It follows the [Realtime API](https://developers.openai.com/api/docs/guides/realtime-conversations/) with mono 24 kHz PCM16 and the `marin` voice. It forwards `response.output_audio.delta` to the avatar and clears queued audio when server VAD sends `input_audio_buffer.speech_started`.

In an existing OpenAI WebRTC app, call `player.setMediaStreamTrack(event.track)` from `ontrack` with a Kasamila session that permits `rtc`. Remove any duplicate speaker element. Issue OpenAI ephemeral credentials and Kasamila Tokens separately on your authenticated backend. Keep permanent keys on the server.

## Verification

Run `npm test` in `examples/realtime-integrations` to check the default, model overrides and audio events. With a live account, verify the first response, interruption, a second response, disconnection, token expiry and resource cleanup on close.
