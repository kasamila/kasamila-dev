[English](README.en.md) | [简体中文](README.md)

# Kasamila Geometry Runtime 网页样例

[获取样例源码](https://github.com/kasamila/kasamila-dev/tree/main/examples/geometry-runtime-web) · [共享会话配置](https://github.com/kasamila/kasamila-dev/blob/main/examples/shared/v8-contract.mjs)

按 `config/v8.env.example` 配置 V8.5 和 SDK 3.1.7。默认采用全头流程。请从公开仓库根目录运行，保留 `examples/shared`。后端使用 API Key 创建短期会话，浏览器按会话加载 SDK，读取开发者托管的加密资源。示例服务只监听本机，公开部署前要加上用户身份校验、模板授权和频率限制。

## 试看受管私有模板

在后端把 `KASAMILA_SDK_VERSION` 设为 `3.1.9`，把 `KASAMILA_CANDIDATE_JOB_ID` 设为工作区待验收卡片中的任务编号。数字人编号和模板编号须与卡片一致。省略 `KASAMILA_RESOURCE_BASE_URL`。密钥只放在后端。

试看不会消耗预留的制作额度。API 仍按正常运行时用量和并发规则计量。逐套确认后，清空任务编号并设置 `KASAMILA_MANAGED_MEDIA=1` 以使用该模板当前的正式版本。新上传的 MP4 最长 20 秒，建议 10 秒以内或使用单张照片。

## 启动 V8.5 全头数字人

先确认 `GET /api/v1/runtime/releases` 中 3.1.7 为 `supported`，并包含 `v85-whole-head-v1`。只选择已通过视觉验收且能下载 V8.5 资源的模板。在网站制作时，以 `GET /api/v1/training/v8/contract` 返回的 `whole_head.formats` 为准。使用原分辨率 MP4。单张不透明照片须保留原背景。

在服务端配置 `KASAMILA_API_KEY`、`KASAMILA_AVATAR_ID` 和 `KASAMILA_TEMPLATE_CODE`。从仓库根目录执行以下命令，使用新的输出目录。

```powershell
python scripts/stage_v8.py "$env:KASAMILA_AVATAR_ID-$env:KASAMILA_TEMPLATE_CODE" --pipeline v8.5 --output ./media-head --cache ./private-cache
```

脚本访问 `GET /api/v1/runtime/hosted-families/{avatar_id}/{template_code}?pipeline=v8.5`。同一包内含两档模型及三个风格。只将校验后的输出目录部署到支持跨域读取的 HTTPS 静态服务，保留私有缓存和密钥在服务端。将 `KASAMILA_RESOURCE_BASE_URL` 指向该目录，结尾保留斜线。按模板设置 `KASAMILA_OUTPUT_MODE` 为 `original` 或 `transparent`。

- **会话授权** — `APP_ORIGIN` 和 API 密钥允许列表都填写业务页面的来源，包含协议、主机和非默认端口。
- **媒体跨域** — 即使资源托管在业务站点，也是 SDK 播放器框架读取文件。在开发者工具的「网络」中查看 `<sha256>.json` 和 `objects/<sha256>` 请求头里的 `Origin`。若为 `https://www.kasamila.com`，媒体站和 CDN 的 200、206 响应均应返回 `Access-Control-Allow-Origin: https://www.kasamila.com`。`https://kasamila.com` 是另一个来源。支持多个来源时，每次只返回匹配允许列表的一个值，并设置 `Vary: Origin`。不要向媒体站发送 API 密钥或会话令牌。
- **SDK 文件** — 运行时清单通过 `sdk.package_url` 提供 `release.json` 的绝对地址。保留文件原文和校验值，业务站和媒体目录无需复制此文件。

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

## 切换模型与风格

自托管时只下载一个全头资源包，里面包含 Flash、Pro 和 C、M、J 三种风格。示例默认使用 Flash。通过 `KASAMILA_V8_MODEL=pro` 启动 Pro，或在两次发言之间调用 `await avatar.setV8Model('pro')`。读取 `avatar.v8Model` 确认当前档位。切换不会重置会话计时。

## 在工作区创建并验收

1. 登录工作区，打开「定制数字人」，选择草稿或要重做的模板。新建角色时先填写角色资料。只向有权使用的角色提交素材。
2. 上传一段单人 MP4，或一张人物清晰、双眼可见、头部完整的正面照片。照片支持 JPEG、PNG 和 WebP，须为单帧、不透明、原背景。请勿使用拼图。视频只有在使用纯绿幕或蓝幕时才选择透明背景。
3. 确认背景并提交。系统预留一次制作额度，自动完成第 1 至 9 阶段。关掉页面后可以回到同一任务查看进度。网络中断时先查已有任务，避免重复上传。
4. 在第 10 阶段试看，检查原始宽高、口型、眨眼、背景以及待机动作。接受后才会消耗预留的制作额度并启用这个版本。拒绝时会释放预留额度。重做期间，已经启用的模板仍可使用。

角色创建额度、模板制作额度和正式调用时长分别计算。工作区试看由网站创建，接入业务时要在自己的后端创建正式会话。

## 首帧、语音和会话时间

准备期间检查 `v8_clock.state` 和 `prepare_until`。会话占用并发席位，首帧出现时语音资源可能还在准备。只需要先展示角色时可传 `v8_preload: 'poster'`。启动外部语音连接前先等待 `await player.prepareSpeech()`，并从 `v8_clock.state = ready` 或 `onV8ClockStarted` 确认激活。按服务端返回的 `started_at` 和 `expires_at` 计算剩余时间，暂停、待机、切换档位都不会暂停计时。

模板生产与正式推理分别计费。退出时调用 `await player.destroy()`。取得令牌后若未创建播放器，用会话令牌请求 `POST /api/v1/runtime/sessions/end` 释放席位。准备超时请新建会话，勿复用旧令牌。
