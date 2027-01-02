# Changelog

## 0.1.1 · Python package and bot example

- Pin the bot and Daily extras to Pipecat 1.19.0. The bot needs Python 3.11 or newer. The standalone session helper still supports Python 3.10.
- Use GPT-6 Luna for chat and GPT-Realtime-2.1 mini for synthesis over WebSocket. Keep the Alloy voice and Pipecat's interruption handling.
- Update the bot source and reinstall the appropriate extra together. The browser binding is unchanged.

## 0.1.0 · source preview

- Issue origin-bound V8.5 Runtime sessions on a Python backend.
- Follow Daily bot audio and SmallWebRTC's remote audio event in the browser. Handle late tracks, replacement, disconnect and clock expiry.
- Include a runnable voice pipeline and a browser demo with one audio output.
