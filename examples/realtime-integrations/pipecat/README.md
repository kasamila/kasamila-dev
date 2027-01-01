[简体中文](README.md) | [English](README.en.md)

# Pipecat + Kasamila SDK 3.1.7 / 3.1.9

## Kasamila 维护的社区接入包

[Python 包](packages/pipecat-kasamila/README.md) · [网页绑定](packages/kasamila-pipecat/README.md) · [机器人管线](../voice-avatar/bot.py) · [网页](../voice-avatar/pipecat.js) · [运行步骤](../voice-avatar/README.md) · [更新记录](CHANGELOG.md) · [社区提交说明](PIPECAT_SUBMISSION.md)

进入 `../voice-avatar`，配置服务端环境变量。用 `python -m pip install "../pipecat/packages/pipecat-kasamila[bot]"` 安装本地包。运行 `python bot.py -t webrtc --host 127.0.0.1 --port 7860`，打开该端口的 `/avatar`。使用 Daily 时安装 `[bot,daily]`，改为 `-t daily`。原管线保留 `transport.output()`。本地验证使用 Pipecat 1.4.0 和 client-js 1.20.0。真实通话需要平台凭据。

## 已有播放器的轻量接法

方式：RTC。[公共初始化与计费生命周期](../README.md)。

复用已有 Pipecat Bot 后端，客户端与服务端必须使用匹配的 Daily 或 SmallWebRTC 传输。示例不是完整 STT/LLM/TTS 托管服务。会话申请 `rtc`；Daily 读取 `tracks().bot.audio`，SmallWebRTC 监听远端音轨事件，排除本机麦克风。现有工程安装下列代码中的 Pipecat 包即可挂接。

`/api/start` 仍由自己的后端认证并返回传输参数；不要同时挂载 PipecatClientAudio，否则重复播放。框架原生抢话继续生效；卸载时移除监听、断开框架并销毁 Runtime。

现有项目安装 `@pipecat-ai/client-js` 与所用 transport 包，再初始化 player。绑定要先于 startBotAndConnect，避免错过首个音轨；Daily 在 BotReady 时也会检查机器人音轨。错误回调应结束 Runtime。

## 挂接代码

```js
import {PipecatClient, RTVIEvent} from "@pipecat-ai/client-js";
import {SmallWebRTCTransport, WavMediaManager} from "@pipecat-ai/small-webrtc-transport";
import {bindPipecat} from "../providers/pipecat.mjs";
const client = new PipecatClient({
  transport: new SmallWebRTCTransport({mediaManager: new WavMediaManager(480)}), enableMic: true, enableCam: false,
});
const detach = bindPipecat({
  client, RTVIEvent, player, transport: "webrtc", onError: error => console.error(error.message),
});
await client.startBotAndConnect({endpoint: location.origin + "/api/start"});
// End button:
await detach();
await client.disconnect();
await player.destroy();
```

## 验收

请验证多轮对话、用户抢话、平台断开、Token 到期和关闭时 Runtime 释放。密钥仅存服务端；样例协议测试不等于真实付费平台验收。

协议来源：[Pipecat 官方资料](https://docs.pipecat.ai/api-reference/client/js/client-methods)。核对日期：2026-09-27；实际模型/账号权限需开发者确认。
