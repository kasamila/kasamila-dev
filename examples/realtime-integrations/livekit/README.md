[简体中文](README.md) | [English](README.en.md)

# LiveKit Agents + Kasamila SDK 3.1.7 / 3.1.9

## 可安装的插件和完整示例

[Python 插件](packages/livekit-plugins-kasamila/README.md) · [Node 智能体端](packages/agents-plugin-kasamila/README.md) · [网页绑定](packages/kasamila-livekit/README.md) · [接入指南](docs/avatar.md) · [合作申请草稿](PARTNER_FORM_DRAFT.md)

从 [voice-avatar](../voice-avatar/README.md) 目录运行 `python -m pip install ../livekit/packages/livekit-plugins-kasamila`。按说明配置后分别启动 `python agent.py dev` 和 `python server.py livekit`。示例会自动调度智能体。只匹配有标记的智能体音轨，不重复播放。支持标准资源 3.1.7 和受管资源 3.1.9。当前可从源码安装，官方收录及包仓库发布待确认。

[示例智能体](../voice-avatar/agent.py) 通过 LiveKit Inference 调用 `openai/gpt-6-luna`。语音识别与合成仍使用 Deepgram Nova-3 和 Cartesia Sonic-3。使用 1 月 1 日示例的项目请更新 `agent.py` 并重启智能体，无需单独配置 OpenAI 密钥。

## 已有播放器的轻量接法

方式：RTC。[公共初始化与计费生命周期](../README.md)。

复用已有 LiveKit Agents 房间和服务端签发的房间 Token；它不是 Kasamila Runtime Token。Kasamila 会话允许 `rtc`；传入明确 Agent identity，不能把第一个用户音轨当作机器人。

下列英文代码展示完整挂接/断开步骤，可直接复制进现有浏览器工程。沿用 AgentSession、STT/LLM/TTS 和房间授权服务，不需要改 Agent 算法。不要另调用 `track.attach()` 或安装第二个声音播放器。取消订阅只停声音，离开房间还应 `player.destroy()`。

在现有项目中安装 `livekit-client`，先初始化 SDK 3.1.7 的 player，再注册 room 的监听，最后连接房间。已经订阅的音轨也会补挂接；重连后核对 Agent 身份。错误回调应销毁 Runtime，而不只是打印日志。

## 挂接代码

```js
import {Room, RoomEvent} from "livekit-client";
import {bindLiveKit} from "../providers/livekit.mjs";
// player is the initialized SDK 3.1.7 instance from your own Runtime backend.
const room = new Room();
const detach = bindLiveKit({
  room, RoomEvent, player, agentIdentity: "your-agent-identity",
  onError: error => console.error(error.message),
});
await room.connect(roomUrl, roomToken);
await room.localParticipant.setMicrophoneEnabled(true);
// End button:
await detach();
await room.disconnect();
await player.destroy();
```

## 验收

请验证多轮对话、用户抢话、平台断开、Token 到期和关闭时 Runtime 释放。密钥仅存服务端；样例协议测试不等于真实付费平台验收。

协议来源：[LiveKit Agents 官方资料](https://docs.livekit.io/transport/media/subscribe/)。核对日期：2026-09-27；实际模型/账号权限需开发者确认。
