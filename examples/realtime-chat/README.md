# 实时数字人聊天

请从[完整样例仓库](https://github.com/kasamila/kasamila-dev/tree/main/examples/realtime-chat)运行，保留同级目录中的 `examples/shared/v8_contract.py`。先按[自托管资源指南](https://github.com/kasamila/kasamila-dev/blob/main/examples/geometry-runtime-web/README.md)准备 V8 环境。服务端会在创建会话前核对 SDK 3.0.12 的发布状态。默认设置为 `KASAMILA_STYLE=C` 和 `KASAMILA_EMOTION=Neutral`。

[English](README.en.md) | [简体中文](README.md)

官网的[免登录应用展示](https://www.kasamila.com/portal/apps)使用 V8 样例的 SDK 3.0.12 与 `audio-bridge` PCM 底座。本例增加文字输入与回复文本、麦克风输入、五个平台的语音适配和打断，不修改 SDK、几何推理或口腔渲染。YouTube/Twitch 与卖货展示目前是即将推出的场景。

## 本地运行

需要 Python 3.11+、支持 AudioWorklet 的浏览器、HTTPS 或 localhost，以及支持的 Kasamila 模板。在本目录执行：

```sh
python -m venv .venv
# 激活虚拟环境后：
python -m pip install -r requirements.txt
# 在 Shell 安全配置 .env.example 列出的环境变量。
python -m uvicorn server:app --host 127.0.0.1 --port 8792
```

打开 `http://127.0.0.1:8792/portal/apps/chat`。专用 Kasamila Runtime Key 需要允许此 Origin，并有足够推理额度与并发席位。把 `KASAMILA_RESOURCE_BASE_URL` 设为自托管 V8 清单和加密对象所在的 HTTPS 目录，末尾保留 `/`。示例不自动读取 `.env`，请使用部署环境的安全环境变量加载方式；不得提交密钥。

`VOICE_PROVIDER` 可选 `openai`、`gemini`、`qwen`、`grok`、`doubao`。设置 `VOICE_API_KEY`，按需设置 `VOICE_MODEL`、`VOICE_NAME`、`VOICE_ENDPOINT` 和 `AGENT_INSTRUCTIONS`。豆包默认升级为 3.0 全双工（模型 `1.2.6.1`、`/api/v3/duplex/realtime/dialogue`），新版语音控制台 API Key 填在 `VOICE_API_KEY`，无需 App ID / App Key；如使用旧版鉴权，设置 `DOUBAO_AUTH=legacy` 并填写 `DOUBAO_APP_ID`（3.0 的固定 App Key 自动添加；`DOUBAO_APP_KEY` 仅用于旧版二进制通道）。并明确要求单声道 `pcm_s16le` 输出，不能将默认 float32/Opus 当作 PCM16 使用。模型、音色和访问资格以对应平台账户为准。代码通过协议测试，真实平台验收需要你自己的已开通账户。

## 数据流和控制

麦克风声音经应用服务器传给所选 AI 平台。AI 返回的 24 kHz 单声道 PCM16 通过现有音频桥接驱动 `setPcmStream`；OpenAI/Grok 输入为 24 kHz，Gemini/Qwen/Doubao 输入为 16 kHz。只有 AI 输出驱动数字人。界面同时显示回复文本。豆包 3.0 全双工支持语音提问和字幕；官方的文字提交仅用于指定文本播报，本例不将其伪装为文字问答，文字提问请选其他通道。

服务器 VAD 支持自动打断；点击打断立即停止播放并取消上游回复。Gemini 通过停止说话指令实现主动打断，豆包 3.0 使用原生 `response.cancel`，通过 ASR started 自动清空播放，关闭/恢复麦克风使用静音/取消静音事件，输出采用 24kHz PCM16；关闭时发送 `session.close` 并等待确认。旧版二进制通道仍兼容。这些平台差异需要真实账户验收。

永久平台密钥和 Runtime Key 保留在服务器。浏览器使用单次票据，在 WebSocket 第一帧发送，不放在 URL 中。会话三分钟后关闭，并调用 Runtime `sessions/end`；离开页面时销毁 SDK player。本例不保存对话，各 AI 平台有独立的数据保留政策，请勿输入敏感信息。

此本地启动器不包含公开托管的防滥用机制或凭据管理界面。官网实现提供管理员加密配置、已发布公共模板白名单、每 IP 访问限制和专用 Runtime Key 并发约束。公开部署此样例前应加入同等控制。人设与护栏是模型指令，不保证内容过滤；应按业务场景验证。

官方协议链接见英文说明。官网管理员从 Admin 的“应用演示管理”入口设置公开数字人、名字、人设、护栏、各通道音色、模型、凭据与会话限额；只有 superadmin 能保存。

Qwen 3.8 需要 `VOICE_ENDPOINT=wss://工作空间ID.cn-beijing.maas.aliyuncs.com/api-ws/v1/realtime`（北京），或新加坡 `ap-southeast-1` 域名；默认模型 `qwen3.8-omni-flash-realtime`，默认音色 `Tina`。密钥必须具有对应工作空间权限。


## 移动端连接

首次加载会分别显示数字人准备与语音连接状态。语音票据在数字人准备完毕后获取，整个启动过程有三分钟超时保护；取消后会清理迟到的初始化结果。如果浏览器暂停音频，请点击“点击启用声音”。Shopify 的两分钟无操作计时从连接成功后开始，加载时间不计入。此调整仅在应用层完成，不改变 Kasamila API、SDK 或口型模型。

Portal 还会等待人物视频实际输出帧后才连接语音；只加载元数据不视为成功。视频加载或中途缓冲时展示封面，恢复后继续；播放被浏览器阻止时提供播放按钮，持续无帧或解码失败则结束并提示重试。视频监测不会改写 SDK 的口型、帧回调或几何时间轴。

SDK 3.0.12 在下载并初始化所选语音模型和首个可播放画面时默认允许 900 秒准备时间（以服务器返回的 `v8_clock.prepare_until` 为准），期间占用并发名额，SDK 自动续期 120 秒的资源授权，准备时间不计费用。连接语音服务前请等待 `player.prepareSpeech()`，用返回的 `expires_at` 作为会话的实际截止时间。自动预热成功后开始计时。要让用户选择启动时机，请使用 `poster`。退出时调用 `destroy()`。
