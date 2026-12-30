[English](realtime-voice-integrations.en.md) | [简体中文](realtime-voice-integrations.md)

# Realtime voice systems + Kasamila SDK 3.1.7

[Shared setup and lifecycle](../examples/realtime-integrations/README.en.md).

- [LiveKit Agents](../examples/realtime-integrations/livekit/README.en.md)
- [Pipecat](../examples/realtime-integrations/pipecat/README.en.md)
- [TEN Framework](../examples/realtime-integrations/ten/README.en.md)
- [OpenAI Realtime](../examples/realtime-integrations/openai/README.en.md)
- [Gemini Live](../examples/realtime-integrations/gemini/README.en.md)
- [Qwen-Omni-Realtime](../examples/realtime-integrations/qwen/README.en.md)
- [Doubao realtime voice](../examples/realtime-integrations/doubao/README.en.md)

The examples pin SDK 3.1.7 for V8.5 full-head templates. Host the encrypted [template bundle](native-v8.en.md) on your HTTPS origin. Wait for speech readiness, then send only the assistant’s audio to the player. Route microphone input to your voice provider. Destroy the player at the end of the session to stop runtime billing.

Examples include event adaptation, PCM rates, interruption, failure cleanup and backend authorization. The Doubao callback bridge delegates binary decoding to the official demo. Offline tests do not certify seven-provider production acceptance.
