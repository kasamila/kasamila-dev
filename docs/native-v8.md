[English](native-v8.en.md) | [简体中文](native-v8.md)

# 用 SDK 3.1.7 接入 V8.5 全头数字人

先用[音频文件示例](../examples/geometry-runtime-web/README.md)验证一个模板。再按音频来源接入 [LiveKit](../examples/realtime-integrations/livekit/README.md)、[Pipecat](../examples/realtime-integrations/pipecat/README.md) 或 [OBS](../examples/realtime-integrations/obs-streamlabs/README.md)。

## 准备全头资源包

选择 `runtime_pipeline` 为 `v8.5` 的已发布模板。通过 `GET /api/v1/runtime/releases` 确认 SDK `3.1.7` 支持 `v85-whole-head-v1`、`v85-eye-control-v1`、`v85-public-poses-v1`、`v85-idle-motion-v1`、`v85-idle-expression-v1`。API 密钥只保存在业务后端。自托管时，后端通过 `GET /api/v1/runtime/hosted-families/{avatar_id}/{template_code}?pipeline=v8.5` 下载并校验密文包，使用独立的 HTTPS 目录提供资源。包内已含两档语音模型。保留原来的 V8 目录以便回退。

运行网页示例时，设置 `KASAMILA_RUNTIME_PIPELINE=v8.5`、`KASAMILA_SDK_VERSION=3.1.7`，并将 `KASAMILA_RESOURCE_BASE_URL` 指向新目录。创建会话时可选传 `v85_eyes` 和 `v85_pose`。不传姿态时，视频保留模板动作，单图保持照片姿态。默认由 Audio2Face 驱动眼部并补充自然眨眼。选择模型原生时序时，可能没有完整眨眼。视频还可保留模板原有的眼神和眨眼时序。

## 创建 V8.5 会话

在示例后端调用 `POST /api/v1/runtime/sessions` 前，先检查当前发行版。把 `options` 展开到请求体中，与已授权模板、应用来源、输入模式和输出模式一并提交。以下配置用于全头资源。省略 `v85Pose` 即可使用模板默认姿态。

```js
import {v8SessionOptions} from './examples/shared/v8-contract.mjs'
const options = await v8SessionOptions(apiBase, {
  style: 'C', emotion: 'Neutral', strength: 0,
  v8Model: 'flash', v8Preload: 'speech',
  eyeMode: 'a2f', blinkMode: 'auto', v85Pose: '041-001'
}, fetch, '3.1.7')
```

## SDK 3.1.7 的 OBS 加载与恢复

在 OBS 中刷新 YouTube 或 Twitch 浏览器源即可使用新版，源地址保持不变。已打开的页面按原版本续期。自行接入时，在新建 V8.5 会话时将 `client.sdk_version` 固定为 `3.1.7`，在播放器选项中设置 `v8Preload: 'progressive'`。

如果下载仍在推进，`onV8Loading` 会在 `stage` 为 `resources` 时报告递增的 `transferSequence`。它是进度序号，不能当作百分比。等授权、模型、首帧和语音就绪后，播放器最多再等 12 秒预取后续画面。剩余的预取在后台继续。网络过慢时，播放中仍可能需要缓冲。

语音和计算线程启动失败时，播放器会尝试在备用线程加载同一模块，必要时在隔离播放页中执行。共用绘制线程时帧率可能降低。已经提交的任务不会重放，授权和完整性检查继续生效。回退到 `3.1.6` 或 `3.1.5` 时请移除 `progressive` 选项。

## SDK 3.1.6 的 OBS 启动恢复

在新建会话时将 `client.sdk_version` 固定为 `3.1.6`。新版 OBS 浏览器源首次连接和续期都会请求支持启动恢复的版本。刷新源页面即可启用，无需更换源地址。已打开的旧页面会继续使用原有版本。

解码或计算线程在启动时没有返回错误详情，或在 12 秒内没有确认就绪时，播放器会在隔离的播放页内运行同一模块。此时还没有提交解码或计算任务。模块可能与画面绘制共用线程，负载较高时帧率可能降低。已提交的任务不会重放，授权和完整性校验仍然生效。回退时为新会话指定 `3.1.5`，保留原有密文包、表情、姿态和眼控设置。

## SDK 3.1.5 的移动端播放与内存管理

在 Android 上，SDK 3.1.5 按时间提前读取画面，相邻视频分段可以复用解码器。播放器会为延迟的画面回调预留更多已配对的声音和画面。流式 PCM 起播时可能多等一个推理窗口，短回复收到结束标记后即可开始播放。宿主自行提供 `AudioContext` 时，应在用户点击播放时创建，Android 可使用设备采样率和 `latencyHint: 'playback'`。

在 WebKit 的同一标签页切换数字人时，先销毁旧播放器再创建新播放器。即使 SDK 脚本已缓存，每个新工作线程也会单独关联本次会话的资源。若会话计时开始前播放服务握手中断，播放器可自动重建一次播放页。授权失效或被拒绝时，仍需重新取得有效授权。

Android 播放器会保留每一帧解码后的底图，直至绘制完成。如果解码器返回空画面，播放器可使用相同时间点的备用图。底图、遮罩和面部动作对齐后才推进声音。WASM 和 WebGPU 都采用此流程，画布保持模板原始分辨率。

WebKit 会限制提前解码的内容，单独解压每帧数据，并在更换数字人时释放不用的画布。同一数字人连续对话时可复用会话，退出页面时销毁会话。若由宿主提供音频时钟，请等播放器停止后再关闭音频上下文。

在目标设备上依次观察待机、完整语音和流式 PCM，再切换人物。记录模型、浏览器、画布尺寸、`wallFPS`、`skippedFrames`、`rebufferCount` 和 `rebufferMs`。提交帧率无法反映浏览器合成时出现的黑帧，还需检查屏幕画面和实际声音。

## 高延迟音频设备上的语音启动

如果点击播放后数字人一直待机，可能是音频设备需要的预读帧数超过了播放器实际准备的画面数量。SDK 3.1.7 按音频设备上报的延迟准备画面和完整的语音推理窗口。即使设备在播放请求之后才上报延迟，播放器也会调整。浏览器偶尔回调迟到时，播放器不会因此为整段语音增加缓冲。文件和流式 PCM 输入、WASM 和 WebGPU 均适用。

新建 V8.5 会话时，把 `client.sdk_version` 固定为 `3.1.7`。自行托管 SDK 时，入口脚本及其依赖须来自同一版本。原有的 V8.5 密文目录、能力清单、表情、眼控和姿态设置都可以继续使用。回退到 3.1.4 时会恢复旧版的缓冲和工作线程行为。回退到 3.1.3 会恢复此前的播放逻辑，可能再次遇到启动等待。已创建的会话仍使用原版本。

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

Flash 目标为 60 fps，Pro 目标为 30 fps。请在目标设备上按模板原始宽高测量实际播放速度。回退时使用 V8 的资源目录和 SDK 3.0.17，移除 V8.5 选项并新建会话。现有会话仍使用创建时的版本。

### 在手机上检查播放

WASM 和 WebGPU 负责语音推理。两者都通过 WebGL 2 绘制全头画面。SDK 3.1.7 在手机上先画好一整帧，再更新可见画布，保留模板原始宽高。可用时通过位图交接，否则复制到独立的显示画布。

在页面可见时让数字人先待机几秒，再播放一段连续语音。读取播放结果的 `health`，分别比较 `idleRefreshFPS` 和 `refreshFPS`。它们是待机和说话时提交画面后按浏览器刷新回调去重的帧率。样本不足时值为空。开发者还可以检查 `displayPath`、`longestRefreshGapMs`、`skippedFrames` 和 `rebufferCount`。

`wallFPS` 统计提交速度。同一刷新周期内可能提交多帧。浏览器计数无法直接测量屏幕实际显示的画面，请分别在目标手机的系统浏览器和应用内浏览器检查。

## V8 兼容接入与 SDK 3.0.17

以下示例使用 V8 双包目录，请与 V8.5 全头资源分开部署。

### Flash 和 Pro

SDK 3.0.17 默认使用 Flash。示例服务端可设置 `KASAMILA_V8_MODEL=pro`，回退旧版 SDK 时请移除这个设置。创建会话时用 `v8_model`，调用 `Kasamila.create` 时可用 `v8Model` 覆盖会话初始值，两者均接受 `"flash"` 和 `"pro"`。在两段语音之间调用 `await avatar.setV8Model("pro")` 或 `await avatar.setV8Model("flash")` 可原地切换，计时继续。可用 `avatar.v8Model` 读取当前选择。

自行托管需下载两个加密 ZIP。服务端使用工作区 API Key 请求 `GET /api/v1/runtime/hosted-families/{avatar_id}/{template_code}` 获取模板包，在同一地址加 `?bundle=speech` 获取共享模型包。分别对照 `X-Content-SHA256` 校验 ZIP，对照 `X-V8-Manifest-SHA256` 校验清单。两个清单和合并后的 `objects/` 目录都放在 `KASAMILA_RESOURCE_BASE_URL` 根目录，保留已有的不可变文件。同一部署的多个模板可以共用模型包，浏览器仅下载所选模型。官网自动处理这两个资源包。

服务器上使用 Python 3.11 或更高版本时，可以通过[资源准备脚本](../scripts/stage_v8.py)完成两份下载。先由服务端安全注入环境变量 `KASAMILA_API_KEY`，再把命令中的示例编号换成目录中有权访问的实际编号。

```sh
python scripts/stage_v8.py 100000000083-001 --cache artifacts/private-cache --output artifacts/release-01
```

可一次传入多个空格分隔的编号，限同一授权范围。每次发布选择空闲的新输出路径，只把校验完成的输出目录部署到对应的受控站点。缓存目录应限当前服务账号访问，保存在站点目录外。遇到网络中断，可用相同缓存重跑。区域节点不可用时会从主站继续下载，指定 `--origin-only` 可仅从主站下载。

## 选模板并托管资源

1. 在服务端用 `Authorization: Bearer <API key>` 请求 `GET /api/v1/runtime/catalog`。按 `data.next_cursor` 分页，在 `data.items[].templates[]` 中选取 `runtime_pipeline` 为 `v8` 的模板。保留 12 位 `avatar_id` 和三位字符串 `template_code`，包括前导零。新旧模板可并存。目录未返回 V8 标识时先核实发布状态。
2. 使用上述脚本，或分别下载上文的模板包和共享模型包。手动部署时请在新目录核对两个清单和各密文对象的文件名及 SHA-256。保留原文件名和目录层次。
3. 将整个目录发布到自己控制的 HTTPS 静态服务器。使用带版本的目录，先校验文件再切换引用，保留旧目录到已有会话结束。限制私有资源访问。跨域时为应用来源配置 CORS，确保浏览器可以读取清单和二进制对象。把目录设为 `KASAMILA_RESOURCE_BASE_URL`，例如 `https://assets.example.com/avatar/release/`。末尾保留斜线，不带账号、查询串或片段。本机开发可用 HTTP 回环地址。
4. 先确认 `GET /api/v1/runtime/releases` 发布了受支持的 SDK 3.0.17。[共享校验代码](../examples/shared/v8-contract.mjs)会核对协议、几何契约和授权能力。如环境尚未发布该版本，请等待发布后再创建会话。旧模板按其原有版本接入。

## 后端创建会话

以下模块放在样例仓库根目录。业务端须先验证登录者权限并限制调用频率，从服务端配置取得已批准的 API 地址、密钥、模板、目录和应用来源。来源由协议、域名和端口组成。只把函数返回值发给申请会话的浏览器，响应设置 `Cache-Control: no-store`。

```js
import {resourceDirectory, v8SessionOptions} from './examples/shared/v8-contract.mjs';

export async function openSession({apiBase, apiKey, avatarId, templateCode, appOrigin, directory}) {
  const resourceBaseUrl = resourceDirectory(directory);
  const options = await v8SessionOptions(apiBase, {style: 'C', emotion: 'Neutral', v8Model: 'flash', v8Preload: 'speech'}, fetch, '3.0.17');
  const reply = await fetch(new URL('/api/v1/runtime/sessions', apiBase), {
    method: 'POST',
    headers: {Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json'},
    signal: AbortSignal.timeout(20000),
    body: JSON.stringify({
      avatar_id: avatarId, template_code: templateCode, origin: appOrigin,
      input_modes: ['file'], output_mode: 'original',
      max_duration_seconds: 600, ...options,
    }),
  });
  if (!reply.ok) throw new Error('Session refused (' + reply.status + ')');
  const {data} = await reply.json();
  return {apiBase, sdk: data.sdk, sessionToken: data.client_token, resourceBaseUrl};
}
```

选择 `transparent` 前检查 `available_output_modes`，并核对实际输出。实时音频需声明对应输入模式，如 `pcm_stream` 或 `rtc`。默认风格为 C（Claire），M 对应 Mark，J 对应 James。默认情绪为 Neutral。使用 `Anger` 表示愤怒。完整的 11 种情绪见共享校验代码。

## 浏览器播放

在用户选择文件并点击播放后，传入接口返回值、已挂载且有尺寸的 `<kasamila-avatar>` 元素和 `File` 对象。结束预览或切换模板前调用返回的 `close()`。初始化失败时需要释放短期会话。不要在日志中记录令牌。

```js
export async function playFile(bootstrap, element, file) {
  const {apiBase, sdk: release, sessionToken, resourceBaseUrl} = bootstrap;
  let player;
  const close = async () => {
    try {
      await player?.destroy();
    } finally {
      if (!player) {
        const ended = await fetch(new URL('/api/v1/runtime/sessions/end', apiBase), {
          method: 'POST', keepalive: true,
          headers: {Authorization: 'Bearer ' + sessionToken},
        });
        if (!ended.ok) throw new Error('Session release not confirmed');
      }
    }
  };
  try {
    const {loadKasamila} = await import(new URL('/sdk/bootstrap/1/loader.mjs', apiBase).href);
    const sdk = await loadKasamila(release, apiBase);
    player = await sdk.create({element, sessionToken, resourceBaseUrl, v8Preload: 'speech'});
    await player.setStyle('C');
    await player.setEmotion('Neutral');
    await player.setAudioFile(file);
    return {player, close};
  } catch (error) {
    await close();
    throw error;
  }
}
```

浏览器会复用可用的加密缓存。新版本、站点数据清理、隐私浏览或容量不足都可能触发重新下载。每个会话都须单独授权。遇到加载失败请分别检查目录权限、清单摘要、CORS 和会话来源。不得关闭授权检查来排查问题。

## 分开准备首帧和语音

SDK 3.0.17 默认先显示原片首帧。在支持分片启动的目录中，浏览器只取加密的首帧说明、视频关键帧和可选的透明遮罩。旧目录会读取原有索引。推理按当前风格加载。不同模板共用的模型按密文摘要缓存。首次下载模型可能需要数百 MiB，网速和浏览器配置会影响首次开口。

- 多个模板供选择时，保持 `v8_preload: 'poster'`，只给明确选择的一个角色准备语音。
- 确认用户将使用语音时，服务器可以在 `POST /api/v1/runtime/sessions` 中加入 `v8_preload: 'speech'`。先确认该版本列出 `v8-preload-v1` 能力。旧版会话请省略这个字段。
- 在 `sdk.create` 中传入 `v8Preload` 可以覆盖该次会话的默认值。浏览器开启省流模式或报告 2G 时跳过自动预热。点击播放可以直接使用已加载的部分，无需等待回调。
- 后台准备完成时，`onV8SpeechReady` 返回风格、情绪、强度和推理后端。离开页面时调用 `destroy()`。

### 连续播放和缓存

先检查版本能力 `v8-continuous-source-v1`。SDK 3.0.17 会核验当前风格需要的几何、贴图、HLS 视频分片和透明输出需要的遮罩。原片可以在等待语音以及两次发言之间循环播放。视频按原比例显示，透明区域透出容器背景。推理时使用同一视频时钟选择原帧、几何和遮罩。保留单个播放器，在两次发言之间切换 C、M、J。语音准备完成后，待机和发声使用同一套拟合的嘴唇、牙齿和脸部模型。头部姿态、身体和背景仍取自原片。

- `onV8Loading(info)` 的 `source` 表示首帧可见，`preparing` 表示准备中，`ready` 表示当前风格已可推理，`failed` 表示本次准备失败。连接语音服务前等待 `await player.prepareSpeech()`。
- `modelDownloadBytes` 和 `modelCacheBytes` 分别统计本次读取的共享模型密文下载量与缓存命中量。`info.playback` 可用时，`counts` 和 `groups` 给出几何与贴图、视频、遮罩的已核验块数和总数，对应 `geometry`、`video`、`matte`。这些数字只覆盖当前选择，切换风格可能继续下载。
- 仅当状态是 `ready`，模型字节数有记录，`modelStorage` 为真并且 `stored === total` 时显示当前风格已缓存。`held` 是仅在本次会话保留的块数，`streaming` 表示存储不足，播放中可能继续取数据。只持久保存核验过的密文，播放仍需有效授权。
- 语音结束后的结果含 `wallFPS`、`rebufferCount`、`rebufferMs` 及 `timing` 中的帧间隔、原帧准备、推理等待和绘制耗时。小包 PCM 经合并传输再按原顺序重采样。`offscreenTiles` 表示是否由独立线程绘制口部，主线程使用原帧和遮罩完成合成。`timing.distinctRefreshes` 统计提交帧对应的不同浏览器刷新回调数，无法直接证明屏幕的实际显示帧数。浏览器不支持 WebGPU 时建议启用跨源隔离，以便使用多线程 WASM。单线程设备播放音频文件可能需要更长的首帧等待时间。

浏览器按站点分区保存加密内容，清理数据、隐私浏览、存储压力和密钥更换都可能导致重新下载。新页面会重新鉴权、解密和加载模型。已固定在 3.0.1 的会话按原有方式运行。

使用 Python 示例时，可以调用 `await v8_session_options(client, base, preload="speech")`。JavaScript 和 Python 示例都先检查版本是否支持 `v8-preload-v1`。旧版本省略该参数。连续对话保持同一个播放器，在两句话之间调用 `await player.setStyle('M')` 切换风格。切换时重新读取角色参数并清空上一句的语音状态，在同一授权会话内复用兼容的计算图。会话结束或推理进程重启后将重新加载。

### 会话从可开口时开始计时

使用 SDK 3.0.17 前，请确认发行清单包含 `v8-speech-clock-v1`。创建会话后，服务器会检查来源、模板权限和余额，并占用一个并发名额。`v8_clock.state` 为 `preparing` 时，`expires_at` 和 `v8_clock.prepare_until` 都表示准备截止时间。准备窗口默认 900 秒，以服务器返回的截止时间为准，期间不预扣、不计使用时长。120 秒是单次资源授权的最长有效期，SDK 在需要时自动续期。命中密文缓存也要授权。

显示原片首帧或收到 `kasamila-ready` 时，语音推理可能还在加载。SDK 会等待所选风格的推理模型、几何、合成器及首帧所需的源视频和遮罩就绪，再向服务器发出一次启动事件。3.0.3 会在播放时按需下载后续分片。3.0.17 会优先核验长视频的起播分片。`info.playback.buffered` 为真时，后续分片可在播放期间继续加载。省流量设置或存储不足会限制预取。自动预热成功就会计时，想让用户决定开始时机时，请使用 `poster`。播放文件和 PCM 时 SDK 自动完成上述步骤。连接第三方语音服务前，可以显式等待就绪。

```js
const clock = await player.prepareSpeech();
const deadline = Date.parse(clock.expires_at);
```

也可以通过 `onV8ClockStarted(clock)` 或 `kasamila-clock-started` 事件读取时间。服务器在启动时重新检查可用额度，返回 `state: "ready"`、`started_at`、`expires_at` 和实际 `duration_seconds`。后端可重新读取授权清单中的 `v8_clock`。默认会话时长 600 秒，申请 120 秒且余额充足时，可从就绪起使用 120 秒。预扣模式按剩余额度限制时长，结束时退回有效的未使用额度。空闲、暂停、后续切换风格都不会重置时钟。

退出、失败或取消时调用 `await player.destroy()`。若拿到令牌但未能创建播放器，调用 `POST /api/v1/runtime/sessions/end` 释放名额。准备超时需重新创建会话。旧版会话保持原有计时方式。

### 查看模型传输和播放延迟

在 `sdk.create` 的 `onV8Loading(info)` 回调中，`info.modelDownloadBytes` 和 `info.modelCacheBytes` 分别累计本次授权目录中下载和从本地缓存读取的共享语音模型密文字节。每个校验通过的分片只计一次。两项都可缺省。它们不包括模板几何、视频、透明遮罩或索引，也不能用于推算整页下载百分比。

`await player.setAudioFile(file)` 和 `await player.setPcmStream(stream, options)` 完成后返回播放统计。`firstFrameMs` 从内部播放请求计至首个说话画面提交。要测量用户实际等待时间，请另外记录创建播放器和调用播放方法的时间。`rebufferCount` 和 `rebufferMs` 表示播放中音频等待后续姿态的次数及总毫秒数。`maxLateMs` 表示画面提交相对音频时钟的最大延迟。实时输入按采样率连续送入，处理积压时保留原采样顺序。

如需启用多线程 WASM，可在独立播放页面的 HTML 响应设置以下响应头。

```http
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

在 HTTPS 或回环地址上检查 `window.crossOriginIsolated`。嵌入页面时还要检查父页面的隔离条件和权限策略。跨域脚本、图片及子页面需要相应的 CORS 或 CORP 支持。先验证登录弹窗、支付和第三方嵌入的兼容性。未隔离的页面仍可运行单线程 WASM，较慢设备可能需要更长缓冲。

### 在两次发言之间切换后端

使用声明 `v8-playback-health-v1` 的 SDK 3.0.17，可在一次会话内比较相同的音频。先用自动模式播完，再切换。切换期间等待 Promise 完成，勿同时启动音频。已开始的会话继续计时。

```js
if (typeof player.setV8Backend === 'function') {
  await player.setV8Backend({backend: 'wasm', presentation: 'auto'});
  const {health} = await player.setAudioFile(file);
  console.log(health?.inferenceBackend, health?.presentationBackend,
    health?.refreshFPS, health?.longestRefreshGapMs, health?.rebufferCount);
  await player.setV8Backend({backend: 'auto', presentation: 'auto'});
}
```

`backend` 支持 `auto`、`webgpu` 和 `wasm`。整帧合成 `presentation` 可选 `auto`、`webgpu` 或 `canvas2d`。要比较两条路径，先只切换推理，再将整帧合成设为 `canvas2d`。口部局部渲染仍使用 WebGL2。浏览器决定实际可用的适配器，`inferenceVendor` 和 `presentationVendor` 可能为空。自动模式仅在识别出后端初始化失败时尝试回退。授权和完整性异常仍会报错。

`onV8Loading` 的 `health` 提供播放中的抽样，播放结果提供整段统计。`refreshFPS` 统计有新画面提交的不同浏览器刷新时刻，无法证明显示器实际呈现的帧数。结合最大刷新间隔、音频再缓冲次数和 `solveP95Ms` 判断瓶颈。每个常规推理窗口前进 500 毫秒，`solveP95Ms` 包括推理和绑定，少数窗口超过 500 毫秒时仍可能靠缓冲连续播放。不要把就绪状态或缓存命中量当成流畅度指标。

移动端的自动模式优先尝试浏览器提供的 WebGPU，使用 Canvas2D 合成。如果 WebGPU 可以工作，且本次会话没有更快的 WASM 实测结果，播放器会保留 WebGPU。手动切换前请先停止当前输入，等待 `setV8Backend()` 完成，再提交新音频。只更换合成器时可复用已验证的推理模型。

桌面自动模式优先请求高性能显卡。在两次预热测量中，若处理半秒语音都超过 500 毫秒，播放器会比较 WASM，或参考本次会话已经测得的用时。查看 `health.inferenceVendor` 和 `health.presentationVendor` 确认浏览器实际提供的设备。Windows 用户若只看到核显，可在“系统 → 显示 → 图形”将浏览器设为高性能，然后完全退出并重新打开浏览器。网页无法选择系统未提供的设备。

`health.measuredWindows` 记录实测耗时（毫秒），`health.inferenceSelection` 记录选择原因。显式指定的后端默认严格执行。创建时传入 `allowBackendFallback: true` 允许图形后端启动失败时回退。授权失败、资源校验失败和下载中断不会触发后端切换。

### 区分下载、建图和预热

在 `onV8Loading(info)` 中，`state === 'preparing'` 时查看 `stage`。读取和验证模型时为 `resources`，创建推理会话时为 `session`，用静音测试时为 `warmup`。命中缓存仍需解密、解压和准备设备。等待 `prepareSpeech()` 完成或收到 `onV8SpeechReady` 后再发送语音。

`retrying` 和 `retried` 表示正在恢复和已触发的重试次数。分块传输连续 20 秒没有收到数据时，SDK 只重试该分块，最多两次。刷新页面后仍需有效授权。已写入浏览器的密文经校验后可复用。如果存储空间不足或网站数据被清除，部分内容需要重新下载。

发生错误时可读取 `error.v8Reason` 或加载回调中的 `info.v8Reason`。常见类别包括 `network`、`authorization`、`integrity`、`video`、`runtime`、`memory`、`graphics`、`wasm` 和 `transfer`。此字段可选。记录类别和阶段即可，日志中请勿写入令牌、签名链接或音频。关闭时先等待 `player.destroy()` 完成，再移除播放器元素。

播放文件时，结果中的 `generatedFrames`、`frames`、`skippedFrames` 分别记录生成、提交和跳过的画面数。设备过载时可以跳过已错过显示时间的画面，声音和生成姿态沿用同一时间轴。用 `health.refreshFPS` 观察刷新速度。

### 试听本机语音

请从点击事件调用 `await player.speakWithBrowserTts(text, {localOnly: true})`。设备需安装本地音色，也可以传入浏览器音色列表中的 `voiceURI`。系统语音引擎负责朗读，播放器根据朗读事件估算口型时序。引擎未提供分词事件时会估算每个词的时长。需要按真实声波驱动 A2F 时，请使用录音、麦克风或 PCM 流。

### 超时后继续下载

收到 `kasamila-session-expired` 后停止播放并调用 `destroy()`。用户重试时，由后端签发新会话。几何模型示例提供**重新授权并继续下载**按钮。SDK 会重新授权，校验 IndexedDB 中已缓存的加密分块，只请求缺失部分。请使用同一浏览器配置、同一顶层站点和同一 SDK 来源。未下载完整的分块、已变更的数据、被清理或校验失败的缓存需要重新下载。隐私模式或磁盘空间不足时，缓存可能无法保留。不要保存会话令牌、密钥或解密后的模型。
