[English](api_v1_geometry_runtime_guide.en.md) | [简体中文](api_v1_geometry_runtime_guide.md)

# 浏览器端全头渲染与资源托管

Kasamila 的新模板使用 V8.5。示例固定 Web SDK 3.1.7。可先在工作区试看，再按本文在应用中接入。完整示例和能力要求见 [V8.5 全头接入指南](https://www.kasamila.com/portal/docs/native-v8?lang=zh)。

## 浏览器示例

运行 [examples/geometry-runtime-web](https://github.com/kasamila/kasamila-dev/tree/main/examples/geometry-runtime-web)。先从 `GET /api/v1/runtime/releases` 确认版本为 `supported`，能力包含 `v85-whole-head-v1`。示例后端使用 `v8SessionOptions` 声明所需能力。使用内容安全策略时，允许页面嵌入 SDK 来源的播放器 iframe，并按实际部署来源设置脚本、连接、媒体和 Worker 权限。Worker 使用 Blob URL 时在所属文档的策略里允许 `worker-src blob:`。待机状态保留所选姿态和眼控。在 `onV8SpeechReady` 回调后播放语音。

## 选择模板和托管密文

后端使用 `Authorization: Bearer <API key>` 请求 `GET /api/v1/runtime/catalog`，根据 `data.next_cursor` 翻页。在 `data.items[].templates[]` 里选择已发布的 `runtime_pipeline = v8.5`。保留 12 位数字人 ID 和 3 位模板编号的前导零。将密钥注入后端的 `KASAMILA_API_KEY`，在公开示例仓库根目录运行下列命令。

```sh
python scripts/stage_v8.py "$KASAMILA_AVATAR_ID-$KASAMILA_TEMPLATE_CODE" --pipeline v8.5 --cache ./private-cache --output ./media-head
```

脚本通过 `GET /api/v1/runtime/hosted-families/{avatar_id}/{template_code}?pipeline=v8.5` 下载资源，校验 `X-Content-SHA256`、`X-V8-Manifest-SHA256` 和密文对象。中断后沿用相同缓存，输出路径须为未使用的新目录。缓存必须留在站点目录之外。仅通过 HTTPS 托管已校验的目录。媒体 CORS 须允许播放器框架读取资源时实际发送的 `Origin`。将 `KASAMILA_RESOURCE_BASE_URL` 设为以斜杠结尾的 HTTPS 地址。无需单独请求语音包。

- **会话授权** — `APP_ORIGIN` 和 API 密钥允许列表都填写业务页面的来源，包含协议、主机和非默认端口。
- **媒体跨域** — 即使资源托管在业务站点，也是 SDK 播放器框架读取文件。在开发者工具的「网络」中查看 `<sha256>.json` 和 `objects/<sha256>` 请求头里的 `Origin`。若为 `https://www.kasamila.com`，媒体站和 CDN 的 200、206 响应均应返回 `Access-Control-Allow-Origin: https://www.kasamila.com`。`https://kasamila.com` 是另一个来源。支持多个来源时，每次只返回匹配允许列表的一个值，并设置 `Vary: Origin`。不要向媒体站发送 API 密钥或会话令牌。
- **SDK 文件** — 运行时清单通过 `sdk.package_url` 提供 `release.json` 的绝对地址。保留文件原文和校验值，业务站和媒体目录无需复制此文件。

## 准备浏览器页面

资源地址须指向以斜杠结尾的目录。不要把缓存目录、长期密钥或授权请求头发给资源托管方。

页面放置有实际宽度和高度的 `<kasamila-avatar>`。按模板的宽高比布局，预留空间。输出模式默认使用 `original`，只有当 `available_output_modes` 包含 `transparent` 时才请求透明输出。使用透明模板时，在浅色和深色背景上检查头发边缘与静止背景。

请先检查浏览器具备 WebGL 2 支持。语音后端可使用 WASM。设备及浏览器支持时还可选择 WebGPU。移动端切换角色时先销毁当前播放器，再申请并初始化新的会话。

## 切换模型与风格

自托管时只下载一个全头资源包，里面包含 Flash、Pro 和 C、M、J 三种风格。示例默认使用 Flash。通过 `KASAMILA_V8_MODEL=pro` 启动 Pro，或在两次发言之间调用 `await avatar.setV8Model('pro')`。读取 `avatar.v8Model` 确认当前档位。切换不会重置会话计时。

## SDK 3.1.7 的待机动作

全头播放器就绪后，先不播放声音，观察画面。等待流式语音、音频自然结束或调用 `await avatar.stop()` 后，数字人都沿用当前姿态和眼控。无需发送静音 PCM，也无需反复调用播放接口。隐藏标签页会暂停待机绘制，会话仍继续计时。结束使用时调用 `await avatar.destroy()`。

| 当前设置 | 待机时的表现 |
| --- | --- |
| 视频未指定外部姿态 | 按原视频时间轴播放头部和身体动作。 |
| 单图未指定外部姿态 | 头部保持照片姿态，眼睛按眼控设置活动。需要头动时选择公共姿态。 |
| 公共姿态或导入的姿态 | 头颈沿所选轨迹运动。用 `await avatar.setV85Pose(null)` 恢复自身姿态。 |
| `a2f` 和 `auto` | A2F 根据当前情绪驱动眼周、眼睑和眼球，眨眼控制器补充闭眼动作。 |
| `a2f` 和 `native` | 完全使用模型眼动，有时不会出现完整眨眼。 |
| 视频的 `template` | 保留接收人物原视频的眼神和眨眼，换用其他人的姿态也一样。单图使用 A2F。 |

创建新会话前，确认 SDK `3.1.7` 同时支持 `v85-idle-motion-v1` 和 `v85-idle-expression-v1`。已有会话继续使用原版本。回退到 3.1.2 时可沿用原密文目录，移除待机表情能力要求。回退到 3.1.1 时还要移除待机动作能力要求。

### 待机与说话时的表情

官网试看和体验默认选中“温和友好”。SDK 和 API 仍默认使用 `Neutral`。如需与官网一致，创建时传入 `emotion: 'Joy', strength: 0.55`，或调用 `await avatar.setEmotion('Joy', 0.55)`。示例服务端可设置 `KASAMILA_EMOTION=Joy` 和 `KASAMILA_STRENGTH=0.55`。调用 `await avatar.setEmotion('Neutral', 0)` 可将情绪归零。`friendly` 是官网预设名称，SDK 参数使用 `Joy`。

待机时，嘴角和脸颊会随当前表情变化，双唇保持自然静息状态。模板眼控仍保留原视频的眼神和眨眼。说话中调整表情时，从 A2F 下一帧尚未推理的动作开始生效。已缓冲的画面保留原表情。牙齿受光调整只作用于可见牙冠，保留嘴唇接触处的阴影。

在全头实例就绪后、两段语音之间切换眼动和姿态。中性会将情绪归零，其他十种情绪的幅度范围为 0 到 1。

```js
await avatar.setEmotion('Neutral', 0)
await avatar.setV85Eyes('a2f', 'auto')
const tracks = await avatar.listV85Poses()
if (tracks.length) await avatar.setV85PublicPose(tracks[0].id)
```

调用 `setV85Eyes('a2f', 'native')` 只用模型眼动。视频还可以调用 `setV85Eyes('template')` 保留自身眼动。通过 `GET /api/v1/runtime/poses` 列出公共姿态。按目录中的 SHA-256 核对 `GET /api/v1/runtime/poses/041-001` 返回的原始字节后，将 JSON 文本传给 `setV85Pose`。外部姿态只提供相对头颈动作，接收者保留自己的表情、背景和眼部设置。调用 `setV85Pose(null)` 恢复默认。

Flash 目标为 60 fps，Pro 目标为 30 fps。请在目标设备上按模板原始宽高测量实际播放速度。

### 在手机上检查播放

WASM 和 WebGPU 负责语音推理。两者都通过 WebGL 2 绘制全头画面。SDK 3.1.7 在手机上先画好一整帧，再更新可见画布，保留模板原始宽高。可用时通过位图交接，否则复制到独立的显示画布。

在页面可见时让数字人先待机几秒，再播放一段连续语音。读取播放结果的 `health`，分别比较 `idleRefreshFPS` 和 `refreshFPS`。它们是待机和说话时提交画面后按浏览器刷新回调去重的帧率。样本不足时值为空。开发者还可以检查 `displayPath`、`longestRefreshGapMs`、`skippedFrames` 和 `rebufferCount`。

`wallFPS` 统计提交速度。同一刷新周期内可能提交多帧。浏览器计数无法直接测量屏幕实际显示的画面，请分别在目标手机的系统浏览器和应用内浏览器检查。

## 故障排查

| 现象 | 检查方法 |
| --- | --- |
| 目录没有新版本 | 确认已在工作区接受该版本、密钥归属正确、分页已读完。 |
| 创建会话时版本冲突 | 核对模板的 `runtime_pipeline`，再核对 `client.sdk_version` 和资源目录。密文只能使用匹配的目录。 |
| 第一帧出现但没有声音 | 查看准备状态，等待语音就绪。确认已在用户手势中启动音频，并且会话允许本次输入类型。 |
| 第二次换人失败 | 等待前一播放器的销毁完成。新会话必须使用自己的令牌和清单。 |
| 播放不流畅 | 用同一音频记录实际刷新、音频中断、跳帧与重新缓冲。分别测首次加载和命中缓存后的加载。 |
| 推理已结束 | 主动结束会话。记录状态码与请求标识，排查日志中不要包含令牌。 |
