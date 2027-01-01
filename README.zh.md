# Kasamila · 实时数字人 API 和 Web SDK

Kasamila 是实时数字人 API 和 Web SDK。语音驱动数字人，画面在访客浏览器里渲染，开发者可沿用自己的 TTS、ASR 和 LLM。

- **并发**默认每个账户 100 路独立对话，可免费申请提高至 10,000 路。新建 Key 默认 20 路。
- **对话响应**在[博客参考测试](https://www.kasamila.com/blog/geometric-vs-generative-avatars-cost-latency-control/?lang=zh)中低于 200 毫秒。数字人已加载，从用户说完到开始动作，包含网络和语音 AI。
- **口型响应**在语音 AI 足够快且播放器已就绪时，从客户端收到可播放音频到出现对应口型可控制在 30 毫秒以内。
- **画质**按模板原分辨率渲染，FLASH 目标 60 fps，PRO 目标 30 fps。Windows 桌面 Chrome 159、i9-7900X 单路测试共 64 次，浏览器刷新帧率中位数分别为 59.85 和 30.00 fps。
- **标准价格**为每路每小时 1 美元，语音和大模型服务另计。

[开发者常见问题](https://www.kasamila.com/portal/docs/faq?lang=zh) · [100 路独立对话测试](https://www.kasamila.com/blog/one-avatar-100-independent-conversations/?lang=zh) · [价格](https://www.kasamila.com/pricing/?lang=zh)

[V8.5 全头全脸接入与回退](examples/geometry-runtime-web/README.md) · SDK 3.1.7 / 3.1.9 · [待机动作、眼控与姿态](docs/native-v8.md)

新增 [Grok / ElevenLabs / 现有 Vapi 助手 / Deepgram / Hume EVI / Dify](examples/realtime-integrations/voice-platforms/README.md) 和 [OBS 浏览器源 / Streamlabs 共用主持组件](examples/realtime-integrations/obs-streamlabs/README.md)。透明画面、音频输入、队列、打断、场景与结束共用底层；[两篇博客正文](content/blog/README.md) 提供十五种语言和 Markdown 阅读入口。

[English](README.md) | [简体中文](README.zh.md)

Public documentation, API/SDK upgrade notes and integration examples for [Kasamila](https://www.kasamila.com/portal).
系统核心在私有仓库维护；本仓库不包含训练 Worker、后端业务代码、客户视频、几何模型或任何凭据。

## API 地址与公共数字人 ID

将 `KASAMILA_API_BASE` 设置为 `https://www.kasamila.com`。如果之前复制过直播样例的 `.env.example`，请同时更新已有的 `.env`。

在后端使用 API Key 查询公共数字人：

```bash
curl --fail-with-body \
  'https://www.kasamila.com/api/v1/runtime/catalog?visibility=public&limit=50' \
  -H "Authorization: Bearer ${KASAMILA_API_KEY}"
```

从 `data.items[].avatar_id` 获取数字人 ID，从每项的 `templates[].template_code` 获取模板编号；通过 `data.next_cursor` 继续查询后续页面。公共数字人目录接口仍需 API Key，密钥仅保存在后端。详见[目录查询接入指南](docs/api_v1_runtime_integration_guide.md)。

## Start here / 从这里开始

- [V8.5 全头推理和自托管加密资源](docs/native-v8.md)
- [API / SDK quick start](docs/api_v1_runtime_integration_guide.md)
- [Geometry models & HLS media](docs/api_v1_geometry_runtime_guide.md)
- [Complete integration guide](docs/kasamila_api_and_sdk_guide.md)
- [Third-party SDK upgrade guide](docs/sdk_1_11_0_third_party_migration.md)
- [Workspace and Key concurrency](docs/runtime_concurrency_api_sdk_upgrade_20260923.md)
- [Runnable browser example](examples/geometry-runtime-web/README.md)
- [PCM / RTC audio bridge](examples/audio-bridge/README.md)
- [七大实时语音平台接入](examples/realtime-integrations/README.md)
- [Changelog](CHANGELOG.md)

Kasamila 的新模板使用 V8.5。标准资源使用 Web SDK 3.1.7，支持托管的模板可用 3.1.9。可先在工作区试看，再按本文在应用中接入。完整示例和能力要求见 [V8.5 全头接入指南](https://www.kasamila.com/portal/docs/native-v8?lang=zh)。

## 运行浏览器样例

下载公开仓库后，在仓库根目录运行。将 API 密钥放在服务端环境变量中。按[资源托管说明](docs/native-v8.md)准备单个密文目录，设置 `KASAMILA_AVATAR_ID`、`KASAMILA_TEMPLATE_CODE`、`KASAMILA_RESOURCE_BASE_URL` 和 `APP_ORIGIN`。在密钥上允许相同的页面来源。

```sh
node examples/geometry-runtime-web/server.mjs
```

默认使用 V8.5、SDK 3.1.7 和 Flash。单独列出的 SDK 固定版本只用于仍有对应资源的私有应用。请为公网部署添加用户身份校验、模板授权和频率限制。

## Test without creating a billed session

```bash
node --test examples/audio-bridge/bridge.test.mjs
python scripts/package_template_hls.py --help
```

Tests cover the audio-bridge contract. Complete live provider integrations require separate credentialed end-to-end tests.

## Platform integrations

[LiveKit 安装包](examples/realtime-integrations/livekit/README.md) · [Pipecat 两种传输方式](examples/realtime-integrations/pipecat/README.md) · [ElevenLabs Agents 英文教程](examples/realtime-integrations/elevenlabs/docs/elevenlabs.md) · [运行示例](examples/realtime-integrations/voice-avatar/README.md)

OpenAI、Gemini、Qwen、TEN、LiveKit Agents、Pipecat 和豆包的接入代码与中英文步骤已提供，见[实时语音样例](examples/realtime-integrations/README.md)（Node.js 22+）。
包含云平台中继、框架 RTC 适配器和豆包官方 Demo 回调桥；离线协议测试不等于带凭据的七平台端到端认证。

## Publication policy

Only reviewed documentation and consumer-side examples are published here.
Never commit permanent/session tokens, provider keys, signed asset URLs, private template IDs, media or internal release audits.
API/SDK changes must update the guide, changelog, compatibility notes and affected examples together.
Production version notes: [releases](https://www.kasamila.com/portal/releases).
Tutorials: [blog](https://www.kasamila.com/portal/blog).

所有开发指南已提供中英文版本；每篇指南有语言切换入口。不宣称技术正文已有 15 种语言完整翻译。
License: existing [Apache-2.0](LICENSE); external dependencies retain their own licenses.

## 应用展示

[无需登录体验官网应用展示](https://www.kasamila.com/portal/apps)。[运行实时聊天样例](examples/realtime-chat/README.md)，接入 OpenAI、Gemini、Qwen、Grok 或豆包。
