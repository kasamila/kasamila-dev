[English](README.en.md) | [简体中文](README.md)

# Kasamila Geometry Runtime 网页样例

[获取样例源码](https://github.com/kasamila/kasamila-dev/tree/main/examples/geometry-runtime-web) · [共享会话配置](https://github.com/kasamila/kasamila-dev/blob/main/examples/shared/v8-contract.mjs)

默认使用 V8 和 Web SDK 3.0.17。请从公开仓库根目录运行，保留 `examples/shared`。后端使用 API Key 创建短期会话，浏览器按会话加载 SDK，读取开发者托管的加密资源。示例服务只监听本机，公开部署前要加上用户身份校验、模板授权和频率限制。

## Flash 和 Pro

SDK 3.0.17 默认使用 Flash。示例服务端可设置 `KASAMILA_V8_MODEL=pro`，回退旧版 SDK 时请移除这个设置。创建会话时用 `v8_model`，调用 `Kasamila.create` 时可用 `v8Model` 覆盖会话初始值，两者均接受 `"flash"` 和 `"pro"`。在两段语音之间调用 `await avatar.setV8Model("pro")` 或 `await avatar.setV8Model("flash")` 可原地切换，计时继续。可用 `avatar.v8Model` 读取当前选择。

自行托管需下载两个加密 ZIP。服务端使用工作区 API Key 请求 `GET /api/v1/runtime/hosted-families/{avatar_id}/{template_code}` 获取模板包，在同一地址加 `?bundle=speech` 获取共享模型包。分别对照 `X-Content-SHA256` 校验 ZIP，对照 `X-V8-Manifest-SHA256` 校验清单。两个清单和合并后的 `objects/` 目录都放在 `KASAMILA_RESOURCE_BASE_URL` 根目录，保留已有的不可变文件。同一部署的多个模板可以共用模型包，浏览器仅下载所选模型。官网自动处理这两个资源包。

## 准备 V8 资源

1. 选择已完成 V8 发布的公共模板或当前工作区的私有模板。确认目标环境的 `GET /api/v1/runtime/releases` 列出支持 `geometry-v8` 的 3.0.17。若该版本不可用，样例会在创建会话前返回错误。
2. 在后端用 API Key 作为 Bearer 凭据请求 `GET /api/v1/runtime/hosted-families/{avatar_id}/{template_code}`。以响应头 `X-Content-SHA256` 检查下载的 ZIP。将其中的 JSON 清单和 `objects/` 原样部署到自己的 HTTPS 静态目录，允许 SDK 来源跨域读取。基础地址以斜线结尾。
3. 在平台授权应用来源。用服务器的密钥管理工具设置 `KASAMILA_API_KEY`，避免写入网页、提交记录或日志。用实际环境和模板替换下列示例。这里使用 Node.js 20 及以上和 PowerShell。

```powershell
$env:KASAMILA_API_BASE='https://api.example.com'
$env:KASAMILA_AVATAR_ID='999000000001'
$env:KASAMILA_TEMPLATE_CODE='001'
$env:KASAMILA_RUNTIME_PIPELINE='v8'
$env:KASAMILA_SDK_VERSION='3.0.17'
$env:KASAMILA_RESOURCE_BASE_URL='https://assets.example.com/avatars/001/'
$env:KASAMILA_OUTPUT_MODE='original'
$env:APP_ORIGIN='http://127.0.0.1:8788'
node examples/geometry-runtime-web/server.mjs
```

## 验证播放

打开 `http://127.0.0.1:8788/?lang=zh`，选择音频后播放。初始为 C（Claire）和 Neutral。可切换 M（Mark）、J（James），并从 11 种情绪中选择 Anger 等选项。使用有透明背景资源的模板时，将 `KASAMILA_OUTPUT_MODE` 改为 `transparent`，重启样例。

同一浏览器可复用已校验的加密文件。切换角色时，内容摘要一致的模型可共用缓存。每次会话仍需授权。浏览器清理数据或禁止持久化会导致重新下载。离开页面时释放会话，切换音频前停止播放。

## 首次加载和播放

样例后端在 3.0.17 会话中通过 `v8_preload` 选择加载策略。默认 `speech` 会先显示原片首帧，再准备选定角色的语音推理。将 `KASAMILA_V8_PRELOAD` 改为 `poster`，可以在用户点击播放时才加载模型。页面分别显示共享模型的下载量和缓存命中量，单位为 MiB。几何贴图、视频和遮罩分别显示已核验块数和总块数。请检查 `v8-continuous-source-v1`。存储允许时，SDK 会在开口前缓存当前风格需要的资源，两次发言之间原片继续播放。

V8 独立页面默认启用跨源隔离，支持多线程 WASM。请在 HTTPS 或本机地址上检查 `window.crossOriginIsolated`。嵌入其他网站或接入需要弹窗的授权服务时，请先确认跨域资源和弹窗兼容性。必要时设置 `KASAMILA_ISOLATE_WASM=0`，单线程模式可能增加播放前的等待。修改配置后重启样例。

## 兼容 V7

已有 SDK 2.1.0 集成可按照[几何媒体指南](../../docs/api_v1_geometry_runtime_guide.md)准备 HLS 和媒体描述符。在启用 V7 的环境中，沿用上面的后端凭据、模板、输出模式和应用来源，停止样例后显式切换。

```powershell
$env:KASAMILA_RUNTIME_PIPELINE='v7'
$env:KASAMILA_SDK_VERSION='2.1.0'
$env:KASAMILA_MEDIA_DESCRIPTOR='D:\media\kasamila-media.json'
node examples/geometry-runtime-web/server.mjs
```

V7 使用 C、G、H、I 配置。回到 V8 时重新运行上面的 V8 配置。两种流程都由官方加载器取得与会话匹配的 SDK。

SDK 3.0.17 在准备所选语音模型及配套的视频、几何和遮罩时默认允许 900 秒准备时间（以服务器返回的 `v8_clock.prepare_until` 为准），期间占用并发名额，SDK 自动续期 120 秒的资源授权，准备时间不计费用。连接语音服务前请等待 `player.prepareSpeech()`，用返回的 `expires_at` 作为会话的实际截止时间。自动预热成功后开始计时。要让用户选择启动时机，请使用 `poster`。退出时调用 `destroy()`。

### 超时后继续下载

收到 `kasamila-session-expired` 后停止播放并调用 `destroy()`。用户重试时，由后端签发新会话。几何模型示例提供**重新授权并继续下载**按钮。SDK 会重新授权，校验 IndexedDB 中已缓存的加密分块，只请求缺失部分。请使用同一浏览器配置、同一顶层站点和同一 SDK 来源。未下载完整的分块、已变更的数据、被清理或校验失败的缓存需要重新下载。隐私模式或磁盘空间不足时，缓存可能无法保留。不要保存会话令牌、密钥或解密后的模型。
