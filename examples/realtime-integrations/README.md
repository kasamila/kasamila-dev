[简体中文](README.md) | [English](README.en.md)

# 十三个语音平台接入与直播主持组件 · Kasamila SDK 3.1.7 / 3.1.9

[LiveKit 安装包](livekit/README.md) · [Pipecat 两种传输方式](pipecat/README.md) · [ElevenLabs Agents 英文教程](elevenlabs/docs/elevenlabs.md) · [运行示例](voice-avatar/README.md)

本目录提供 OpenAI、Gemini、Qwen、TEN 的本地麦克风 → 语音平台 → 实时数字人运行示例；LiveKit 和 Pipecat 提供完整示例与可独立使用的浏览器适配器；豆包为官方 Demo 解包回调桥。不会替用户托管语音模型或 Agent 框架。

## 运行 PCM 示例

需要 Node.js 22+、支持 AudioWorklet 的浏览器、已发布的 V8.5 角色及自托管加密资源目录、Kasamila Key 和所选平台凭据。

```bash
cd examples/realtime-integrations
npm ci
cp .env.example .env
# 将服务端环境变量填入 .env，填写加密资源的 HTTPS 目录。
npm start
# 打开 http://127.0.0.1:8790，点击 Start，允许麦克风。
```

默认使用 [OpenAI Realtime](openai/README.md) 的 `gpt-realtime-2.1`。已有项目请将服务端 `.env` 中的旧默认值更新为 `OPENAI_REALTIME_MODEL=gpt-realtime-2.1` 后重启。自选模型仍以显式配置为准。

通过 `PROVIDER=openai|gemini|qwen|ten|bridge` 选择。Gemini 必须显式填写账户可用的模型；Qwen 示例明确使用 Qwen3-Omni Flash 协议，不能直接改为 Qwen3.5。TEN 先启动官方 websocket-example 图。

用户麦克风只送语音系统，**仅 Agent 回复音频驱动数字人**。同一 SDK 音频时钟负责播放与口型，不能额外再放一遍声音。PCM 是单声道、小端、有符号 PCM16，不是 MP3、Opus、float32，也不带 WAV 文件头。

## 分平台说明

- [新增 Grok / ElevenLabs / Vapi / Deepgram / Hume EVI / Dify](voice-platforms/README.md)
- [OBS 浏览器源 / Streamlabs 共用主持组件](obs-streamlabs/README.md)
- 视频客服页面：`/public/video-call.html`；直播控制台：`/public/studio.html`。
- 新增 PROVIDER：`grok|elevenlabs|vapi|deepgram|hume|dify`；配置见 `.env.example`。

- [LiveKit Agents](livekit/README.md)
- [Pipecat](pipecat/README.md)
- [TEN Framework](ten/README.md)
- [OpenAI Realtime API](openai/README.md)
- [Google Gemini Live API](gemini/README.md)
- [阿里云 Qwen-Omni-Realtime](qwen/README.md)
- [火山引擎豆包实时语音](doubao/README.md)

## Kasamila 接口与生命周期

使用已启用 V8.5 的环境。设置 KASAMILA_SDK_VERSION=3.1.7，将授权的加密角色包解压到应用自己的 HTTPS 目录，用 KASAMILA_RESOURCE_BASE_URL 指向该目录，末尾保留 /。服务端先查询发行清单，然后调用 POST /api/v1/runtime/sessions，申请 pcm_stream 和 rtc，绑定浏览器 Origin。浏览器使用 SDK 描述符、短期会话令牌和资源目录启动。默认风格为 Claire，情绪为 Neutral。API 密钥留在服务端。

- **会话授权** — `APP_ORIGIN` 和 API 密钥允许列表都填写业务页面的来源，包含协议、主机和非默认端口。
- **媒体跨域** — 即使资源托管在业务站点，也是 SDK 播放器框架读取文件。在开发者工具的「网络」中查看 `<sha256>.json` 和 `objects/<sha256>` 请求头里的 `Origin`。若为 `https://www.kasamila.com`，媒体站和 CDN 的 200、206 响应均应返回 `Access-Control-Allow-Origin: https://www.kasamila.com`。`https://kasamila.com` 是另一个来源。支持多个来源时，每次只返回匹配允许列表的一个值，并设置 `Vary: Origin`。不要向媒体站发送 API 密钥或会话令牌。
- **SDK 文件** — 运行时清单通过 `sdk.package_url` 提供 `release.json` 的绝对地址。保留文件原文和校验值，业务站和媒体目录无需复制此文件。

使用含逐帧抠像数据的加密角色包时，可设置 KASAMILA_OUTPUT_MODE=transparent。

`stop()` 只停音频，**不停止 Runtime 计费**。结束必须调用 `destroy()` 或授权的结束会话接口。示例在失败、断连、离页时释放，单次最多十分钟；整进程崩溃仍依赖租约超时，不能承诺没有确认结束请求也立刻停止计费。

## 上线前要求

本服务仅绑定回环地址，不是生产公共网关。发布前增加登录认证、模板授权、用户级速率与并发限制、HTTPS/WSS、用户隔离和平台重连策略。永久 Key、平台密钥、桥接密钥不得发到浏览器，也不得记录 Token 或签名媒体地址。

示例节奏控制 PCM；浏览器待处理回复超过五秒会停止，避免积压。打断会废弃旧回复并终止旧 PCM reader，不能每块音频都新建 reader。上游大块音频需拆分。CSP 需要允许 SDK、API、资源域名、WSS、WASM、blob Worker 和 AudioWorklet；麦克风/自动播放需要用户手势。

## 验证边界

已提供不调用付费云服务的协议、PCM、打断、队列溢出和 RTC 筛选测试。**不等于七个平台已完成带凭据的生产端到端认证**。实际接入请验收中英文、多轮对话、抢话、断网、麦克风拒绝、Token 到期、IDLE、seek/loop、透明背景及移动端长时运行。

```bash
npm test
```

代码使用仓库 [Apache-2.0 许可证](../../LICENSE)，平台 SDK/服务遵循各自许可和条款。最近本地核验：2026-09-27。

模型准备期间占用并发名额。准备截止时间以服务器返回的 `v8_clock.prepare_until` 为准。语音时钟激活后开始计时。SDK 自动续期 120 秒的资源授权，准备时间不计费用。连接语音服务前请等待 `player.prepareSpeech()`，用返回的 `expires_at` 作为会话的实际截止时间。自动预热成功后开始计时。要让用户选择启动时机，请使用 `poster`。退出时调用 `destroy()`。
