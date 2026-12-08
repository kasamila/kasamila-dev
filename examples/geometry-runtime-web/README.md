# Kasamila V8 几何数字人接入样例

这个样例默认请求 V8 会话。Node.js 后端保存 API Key，浏览器使用短期令牌加载官方 SDK 和开发者托管的加密资源。选择已登记的公共或本工作区私有 V8 模板。

## 运行 V8

1. 后端携带 API Key 向平台请求 `GET /api/v1/runtime/hosted-families/{avatar_id}/{template_code}`。校验响应头 `X-Content-SHA256` 对应的 ZIP 摘要。将其中的 JSON 清单和 `objects/` 原样部署到自己的 HTTPS 静态目录，并允许 SDK 源跨域读取。
2. 在仓库根目录设置下列环境变量。验收环境需提供已登记的 V8 角色及 SDK 3.0.0。将 `KASAMILA_API_BASE` 指向该环境，给应用访问源授权。

```powershell
$env:KASAMILA_API_BASE='https://your-acceptance-api.example'
$env:KASAMILA_AVATAR_ID='100000000041'
$env:KASAMILA_TEMPLATE_CODE='001'
$env:KASAMILA_SDK_VERSION='3.0.0'
$env:KASAMILA_RESOURCE_BASE_URL='https://your-static-host.example/avatars/041/'
$env:APP_ORIGIN='http://127.0.0.1:8788'
node examples/geometry-runtime-web/server.mjs
```

3. 从服务端环境提供 `KASAMILA_API_KEY` 后启动样例。打开 `APP_ORIGIN`，选择录音并播放。C、M、J 分别选择 Claire、Mark、James。情绪菜单包含 Neutral 和 Anger 等 11 项。透明输出使用已发布的抠像资源，设置 `KASAMILA_OUTPUT_MODE=transparent`。

## V7 兼容配置

以下配置用于已发布的 SDK 2.1.0。在此模式设置 `KASAMILA_RUNTIME_PIPELINE=v7` 和 `KASAMILA_SDK_VERSION=2.1.0`。

站内源文件：[服务端 server.mjs](https://github.com/kasamila/kasamila-dev/blob/main/examples/geometry-runtime-web/server.mjs) · [浏览器 app.js](https://github.com/kasamila/kasamila-dev/blob/main/examples/geometry-runtime-web/public/app.js) · [页面 index.html](https://github.com/kasamila/kasamila-dev/blob/main/examples/geometry-runtime-web/public/index.html) · [原背景描述符](https://github.com/kasamila/kasamila-dev/blob/main/examples/geometry-runtime-web/config/kasamila-media.original.example.json) · [透明背景描述符](https://github.com/kasamila/kasamila-dev/blob/main/examples/geometry-runtime-web/config/kasamila-media.transparent.example.json)。

完整可运行代码在 [公开仓库](https://github.com/kasamila/kasamila-dev/tree/main/examples/geometry-runtime-web)。下载仓库后先在该目录执行 `npm install`，安装锁定版本的 HLS 依赖。

这是最小可运行样例：永久 API Key 只在 Node.js 服务端换取短期 `ks_rt_` Token，浏览器加载 SDK、调用本地音频并播放调用方自托管的 HLS 模板媒体。

已有系统升级前请先阅读
[`docs/sdk_1_11_0_third_party_migration.md`](../../docs/sdk_1_11_0_third_party_migration.md)。
不要从本样例中只复制 WebGL renderer：浏览器必须通过官方
`session.sdk.loader_url` 和 `Kasamila.create()` 初始化完整 V7 口腔、内唇和牙齿链。

## 1. 准备媒体描述符

从 Portal/交付清单取得 `media_contract` 和对应的规范媒体。原背景复制
`config/kasamila-media.original.example.json`；透明输出复制
`config/kasamila-media.transparent.example.json`，用真实打包结果替换全部占位值。

不要直接编辑描述符猜测帧数或摘要。推荐使用仓库脚本生成：

```bash
python scripts/package_template_hls.py canonical.mp4 ./hls \
  --public-url https://media.example.com/avatars/999000000001/001/original \
  --timeline-id <media_contract.timeline_id> \
  --frame-count <media_contract.frame_count> --fps <media_contract.fps> \
  --width <media_contract.width> --height <media_contract.height> \
  --layout original \
  --source-sha256 <media_contract.canonical_video_sha256>
```

透明输出把输入换为规范 Packed Matte，使用 `--layout packed_matte`、
`--source-sha256 <media_contract.packed_matte_sha256>`，并传入：

```bash
--matte-layout-json '{"color_region":[0,0,0.6666666666666666,1],"matte_region":[0.6666666666666666,0,0.3333333333333333,0.5]}'
```

上传生成目录中的 `index.m3u8`、`init.mp4`、全部 `.m4s` 和
`kasamila-media.json`，不要再次转码。

## 2. 启动

PowerShell：

```powershell
$env:KASAMILA_API_KEY='ks_test_REDACTED'
$env:KASAMILA_AVATAR_ID='999000000001'
$env:KASAMILA_TEMPLATE_CODE='001'
$env:KASAMILA_OUTPUT_MODE='original'
$env:KASAMILA_MEDIA_DESCRIPTOR='D:\path\to\hls\kasamila-media.json'
$env:APP_ORIGIN='http://127.0.0.1:8788'
node examples/geometry-runtime-web/server.mjs
```

打开 `http://127.0.0.1:8788`。API Key 的 Origin 白名单必须包含完全相同的
Origin。生产环境必须给 `/api/runtime-token` 增加自己的登录校验、模板授权和限流；
样例为了突出 Kasamila 调用链没有实现业务登录。

## 3. 生产要求

- 页面、HLS 与音频 URL 使用 HTTPS；本机开发仅允许 localhost/127.0.0.1 HTTP。
- HLS 域允许页面 Origin 跨域读取 `.m3u8`、`init.mp4` 和 `.m4s`。
- 正确设置 MIME：m3u8 为 `application/vnd.apple.mpegurl`，fMP4 为 `video/mp4`。
- CSP 至少允许 `script-src https://www.kasamila.com`、`connect-src` 访问 Kasamila 与媒体域、`media-src` 访问媒体域，以及 `worker-src blob:`。
- `img-src` 必须允许 `https://www.kasamila.com`，否则官方牙齿/口腔纹理会被拦截。
- 初始化后确认 `Kasamila.version === '2.1.0'` 且 `player.getMouthConfiguration().parameters.teeth_scale > 0`。
- 不记录 API Key、Runtime Token 或签名资产 URL。
- 页面卸载时调用 `destroy()`；切换声音源前调用 `stop()`。

完整字段、错误码、透明媒体和上线检查见
[`docs/api_v1_geometry_runtime_guide.md`](../../docs/api_v1_geometry_runtime_guide.md)。

SDK 2.1.0 已上线。后端配置 KASAMILA_SDK_VERSION=2.1.0、KASAMILA_UPDATE_POLICY=pinned，透传 sdk 描述符，网页使用不可变 bootstrap。HLS 已内置，不需要外部解码器。请遵循[版本契约](../../docs/sdk_2_runtime_release_contract.md)，现在可以按清单迁移。

SDK 2.1 使用加密模型/着色器与自动临时授权，客户无需解密密钥。失败停止并释放会话，不要静默回退明文或旧版。参见 [2.1 接入说明](../../docs/sdk_2_1_protected_runtime.md)。
