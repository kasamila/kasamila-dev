[English](realtime-voice-integrations.en.md) | [简体中文](realtime-voice-integrations.md)

# 实时语音系统 + Kasamila SDK 3.1.7

[统一启动和生命周期说明](../examples/realtime-integrations/README.md)。

- [LiveKit Agents](../examples/realtime-integrations/livekit/README.md)
- [Pipecat](../examples/realtime-integrations/pipecat/README.md)
- [TEN Framework](../examples/realtime-integrations/ten/README.md)
- [OpenAI Realtime](../examples/realtime-integrations/openai/README.md)
- [Gemini Live](../examples/realtime-integrations/gemini/README.md)
- [Qwen-Omni-Realtime](../examples/realtime-integrations/qwen/README.md)
- [豆包实时语音](../examples/realtime-integrations/doubao/README.md)

示例使用 V8.5 全头模板和 SDK 3.1.7。请在自己的 HTTPS 站点托管[模板密文包](native-v8.md)。等待播放器语音就绪后，只把助手的音频送给播放器。麦克风输入交给语音服务处理。会话结束时销毁播放器以停止计费。

代码包含事件适配、PCM 采样率、打断、错误清理与服务端授权。豆包回调桥依赖其官方 Demo 的二进制解包。离线测试不等于七个平台的生产验收。
