[English](README.en.md) | [简体中文](README.md)

# Kasamila Geometry Runtime 网页样例

[获取样例源码](https://github.com/kasamila/kasamila-dev/tree/main/examples/geometry-runtime-web) · [共享会话配置](https://github.com/kasamila/kasamila-dev/blob/main/examples/shared/v8-contract.mjs)

按 `config/v8.env.example` 配置 V8.5 和 SDK 3.1.7。未指定管线时，服务端沿用 V8 和 SDK 3.0.17。请从公开仓库根目录运行，保留 `examples/shared`。后端使用 API Key 创建短期会话，浏览器按会话加载 SDK，读取开发者托管的加密资源。示例服务只监听本机，公开部署前要加上用户身份校验、模板授权和频率限制。

## V8.5 全头全脸（按模板启用）

默认 V8 仍用 3.0.17。先确认 `GET /api/v1/runtime/releases` 中 3.1.7 为 `supported`，并包含 `v85-whole-head-v1`。只选择已通过视觉验收且能下载 V8.5 资源的模板。在网站制作时，以 `GET /api/v1/training/v8/contract` 返回的 `whole_head.formats` 为准。使用原分辨率 MP4。单张不透明照片须保留原背景。

在服务端配置 `KASAMILA_API_KEY`、`KASAMILA_AVATAR_ID` 和 `KASAMILA_TEMPLATE_CODE`。从仓库根目录执行以下命令，使用新的输出目录。

```powershell
python scripts/stage_v8.py "$env:KASAMILA_AVATAR_ID-$env:KASAMILA_TEMPLATE_CODE" --pipeline v8.5 --output ./media-head --cache ./private-cache
```

脚本访问 `GET /api/v1/runtime/hosted-families/{avatar_id}/{template_code}?pipeline=v8.5`。同一包内含两档模型及三个风格。只将校验后的输出目录部署到支持跨域读取的 HTTPS 静态服务，保留私有缓存和密钥在服务端。将 `KASAMILA_RESOURCE_BASE_URL` 指向该目录，结尾保留斜线。按模板设置 `KASAMILA_OUTPUT_MODE` 为 `original` 或 `transparent`。将 `APP_ORIGIN` 加到 API Key 的来源名单中。

```powershell
$env:KASAMILA_RUNTIME_PIPELINE="v8.5"
$env:KASAMILA_SDK_VERSION="3.1.7"
$env:KASAMILA_V8_MODEL="flash"
node examples/geometry-runtime-web/server.mjs
```

服务端按版本创建短期会话。浏览器按清单加载 SDK。等 `onV8SpeechReady` 后输入文件或 PCM 音频。FLASH 的目标是 60 fps，PRO 为 30 fps。记录实际展示帧、跳帧和音频停顿，设备负载与网络会影响结果。切换档位和姿态应在两段语音之间进行。默认视频沿用模板姿态，单图固定。外部姿态的时间从零开始，严格递增。每帧为根关节和局部头部旋转向量，单位为弧度，位移用米。可使用下方调用测试。十种情绪支持 0 到 1，`Neutral` 清空情绪。结束预览后调用 `await avatar.destroy()`。

```js
await avatar.setEmotion('Joy', 0.35);
await avatar.setV85Pose({
  format: 'gnm-relative-input-1',
  units: ['radians', 'metres', 'seconds'],
  seconds: [0, 1],
  rotations: [[[0, 0, 0], [0, 0, 0]], [[0, .02, 0], [0, .04, 0]]],
  translation: [[0, 0, 0], [0, 0, 0]]
});
const stats = await avatar.setAudioFile(file);
console.log(stats.frames, stats.wallFPS, stats.skippedFrames, stats.rebufferCount);
await avatar.setV85Pose(null);
await avatar.setEmotion('Neutral', 0);
```

### SDK 3.1.7 的 OBS 加载与恢复

在 OBS 中刷新 YouTube 或 Twitch 浏览器源即可使用新版，源地址保持不变。已打开的页面按原版本续期。自行接入时，在新建 V8.5 会话时将 `client.sdk_version` 固定为 `3.1.7`，在播放器选项中设置 `v8Preload: 'progressive'`。

如果下载仍在推进，`onV8Loading` 会在 `stage` 为 `resources` 时报告递增的 `transferSequence`。它是进度序号，不能当作百分比。等授权、模型、首帧和语音就绪后，播放器最多再等 12 秒预取后续画面。剩余的预取在后台继续。网络过慢时，播放中仍可能需要缓冲。

语音和计算线程启动失败时，播放器会尝试在备用线程加载同一模块，必要时在隔离播放页中执行。共用绘制线程时帧率可能降低。已经提交的任务不会重放，授权和完整性检查继续生效。回退到 `3.1.6` 或 `3.1.5` 时请移除 `progressive` 选项。

### SDK 3.1.6 的 OBS 启动恢复

在新建会话时将 `client.sdk_version` 固定为 `3.1.6`。新版 OBS 浏览器源首次连接和续期都会请求支持启动恢复的版本。刷新源页面即可启用，无需更换源地址。已打开的旧页面会继续使用原有版本。

解码或计算线程在启动时没有返回错误详情，或在 12 秒内没有确认就绪时，播放器会在隔离的播放页内运行同一模块。此时还没有提交解码或计算任务。模块可能与画面绘制共用线程，负载较高时帧率可能降低。已提交的任务不会重放，授权和完整性校验仍然生效。回退时为新会话指定 `3.1.5`，保留原有密文包、表情、姿态和眼控设置。

## SDK 3.1.5 的移动端播放与内存管理

在 Android 上，SDK 3.1.5 按时间提前读取画面，相邻视频分段可以复用解码器。播放器会为延迟的画面回调预留更多已配对的声音和画面。流式 PCM 起播时可能多等一个推理窗口，短回复收到结束标记后即可开始播放。宿主自行提供 `AudioContext` 时，应在用户点击播放时创建，Android 可使用设备采样率和 `latencyHint: 'playback'`。

在 WebKit 的同一标签页切换数字人时，先销毁旧播放器再创建新播放器。即使 SDK 脚本已缓存，每个新工作线程也会单独关联本次会话的资源。若会话计时开始前播放服务握手中断，播放器可自动重建一次播放页。授权失效或被拒绝时，仍需重新取得有效授权。

Android 播放器会保留每一帧解码后的底图，直至绘制完成。如果解码器返回空画面，播放器可使用相同时间点的备用图。底图、遮罩和面部动作对齐后才推进声音。WASM 和 WebGPU 都采用此流程，画布保持模板原始分辨率。

WebKit 会限制提前解码的内容，单独解压每帧数据，并在更换数字人时释放不用的画布。同一数字人连续对话时可复用会话，退出页面时销毁会话。若由宿主提供音频时钟，请等播放器停止后再关闭音频上下文。

在目标设备上依次观察待机、完整语音和流式 PCM，再切换人物。记录模型、浏览器、画布尺寸、`wallFPS`、`skippedFrames`、`rebufferCount` 和 `rebufferMs`。提交帧率无法反映浏览器合成时出现的黑帧，还需检查屏幕画面和实际声音。

### 高延迟音频设备上的语音启动

如果点击播放后数字人一直待机，可能是音频设备需要的预读帧数超过了播放器实际准备的画面数量。SDK 3.1.7 按音频设备上报的延迟准备画面和完整的语音推理窗口。即使设备在播放请求之后才上报延迟，播放器也会调整。浏览器偶尔回调迟到时，播放器不会因此为整段语音增加缓冲。文件和流式 PCM 输入、WASM 和 WebGPU 均适用。

新建 V8.5 会话时，把 `client.sdk_version` 固定为 `3.1.7`。自行托管 SDK 时，入口脚本及其依赖须来自同一版本。原有的 V8.5 密文目录、能力清单、表情、眼控和姿态设置都可以继续使用。回退到 3.1.4 时会恢复旧版的缓冲和工作线程行为。回退到 3.1.3 会恢复此前的播放逻辑，可能再次遇到启动等待。已创建的会话仍使用原版本。

### SDK 3.1.7 的待机动作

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

### 选择眼部驱动和公共姿态

SDK 3.1.1 至 3.1.7 均需声明 `v85-eye-control-v1` 和 `v85-public-poses-v1`。3.1.0 仍支持本地姿态文件和原有眼部模式。固定 3.1.0 时，请使用原版眼控并移除下面三个可选环境变量。

默认使用 A2F 控制眼周、眼睑和视线，自动补充眨眼。选择 `native` 后只使用 A2F 自身的驱动信号，一段语音可能没有完整闭眼。视频还可选择 `template`，保留模板视线和眨眼，叠加 A2F 表情。单图始终使用 A2F。以上选择与头部姿态独立。

在服务端可设置 `KASAMILA_V85_EYES=a2f`、`KASAMILA_V85_BLINK=auto`、`KASAMILA_V85_POSE=041-001`。对应会话字段为 `v85_eyes`（如 `{"mode":"a2f","blink":"auto"}`）和 `v85_pose`。不指定姿态时，视频保留模板姿态，单图固定。

```js
const entries = await avatar.listV85Poses()
console.table(entries.map(({id, duration, motion}) => ({id, duration, motion})))
await avatar.setV85PublicPose('041-001')
await avatar.setV85Eyes('a2f', 'auto')
await avatar.setAudioFile(file)
await avatar.setV85Eyes('a2f', 'native')
await avatar.setV85PublicPose(null)
if (avatar.manifest.runtime.hosted.whole_head.frames > 1) {
  await avatar.setV85Eyes('template')
}
```

也可以用 `GET /api/v1/runtime/poses` 查看 `data.items`，用 `GET /api/v1/runtime/poses/041-001` 下载带摘要的原始 JSON，再把文本传给 `setV85Pose`。按索引的 `sha256` 验证下载字节，避免重新序列化改变数值表示。每条轨迹仅含相对首帧的根部、局部头颈旋转及位移，时间按语音时钟插值，超出长度时往返播放。选择公共姿态或导入姿态后，播放器将接收者的相机固定在首帧，按接收者的头部比例投影运动。头发和头部一起动，背景保持原有画幅。视频选择 `template` 时，视线与眼睑仍按接收者视频的原始时间戳播放。姿态文件不携带眼动，也不切换人物、声音或表情。

对于密集采集的动作，播放器会按时间间隔平滑播放副本，保留原始 JSON 和时间戳。稀疏关键帧直接插值。播放器按整条轨迹的幅度预先适配运动范围，根部最多 3°，头部最多 6°，平移最多 4 毫米。`pose.clipped` 只统计适配后仍触发逐帧限幅的帧数，零也可能表示已经整体缩小。两段语音之间调用 `await avatar.setV85Pose(null)` 即可恢复模板姿态或单图的静止姿态。

回退时将管线、SDK、资源目录一起切回 `v8`、`3.0.17` 和原 V8 双包目录，并重新创建会话。下面的双包下载说明仅适用于 V8。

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
