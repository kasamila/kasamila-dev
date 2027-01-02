[简体中文](README.md) | [English](README.en.md)

# OpenAI Realtime API + Kasamila SDK 3.1.7

[本地示例](../README.md)默认使用 [`gpt-realtime-2.1`](https://developers.openai.com/api/docs/models/gpt-realtime-2.1) 进行语音对话。Node.js 中继把麦克风音频发给 OpenAI，只有助手返回的音频会驱动数字人。

## 配置与升级

按[公共运行步骤](../README.md)配置 Kasamila，在服务端的 `.env` 中填写 `OPENAI_API_KEY` 并使用以下设置。请确认项目有该模型的使用权限。

```dotenv
PROVIDER=openai
OPENAI_REALTIME_MODEL=gpt-realtime-2.1
```

[OpenAI 停用公告](https://developers.openai.com/api/docs/deprecations/)列出的旧模型 `gpt-realtime` 停用日期为 2027 年 1 月 20 日。已有项目请更新原来的 `.env` 或部署环境变量，再重启 `npm start`。保留已有密钥。模型配置为空或未设置时会使用新默认值。显式指定的其他模型仍然有效，需支持同一套 Realtime 协议。

## 音频和会话

[适配器](../providers/openai.mjs)在 WebSocket 连接和 `session.update` 中使用同一个模型。按 [OpenAI Realtime 协议](https://developers.openai.com/api/docs/guides/realtime-conversations/)收发 24 kHz 单声道 PCM16，默认音色为 `marin`。收到 `response.output_audio.delta` 时播放助手的语音。服务端 VAD 检测到用户开口后，`input_audio_buffer.speech_started` 会触发清空待播音频。

已有 OpenAI WebRTC 应用可在 `ontrack` 中调用 `player.setMediaStreamTrack(event.track)`。Kasamila 会话需要允许 `rtc`，请移除重复播放音频的元素。OpenAI 临时凭据和 Kasamila Token 由认证后端分别签发，长期密钥只保存在服务端。

## 验证

在 `examples/realtime-integrations` 目录运行 `npm test`，检查默认值、自定义模型及音频事件。接入真实账号后，验证首轮回复、抢话、第二轮回复、断线、令牌到期和关闭时的资源释放。
