[English](native-v8.en.md) | [简体中文](native-v8.md)

# V8.5 全头数字人接入 · SDK 3.1.7 与 3.1.9

先用[音频文件示例](../examples/geometry-runtime-web/README.md)验证一个模板。再按音频来源接入 [LiveKit](../examples/realtime-integrations/livekit/README.md)、[Pipecat](../examples/realtime-integrations/pipecat/README.md) 或 [OBS](../examples/realtime-integrations/obs-streamlabs/README.md)。

## 试看受管私有模板 · SDK 3.1.9

在工作区提交新模板时，MP4 最长 20 秒。建议用 10 秒以内的片段或一张正面照片。视频超过上限会返回 `template_video_too_long`。已有作品的成品可以继续使用。

当第 10 阶段的任务卡片提供 **SDK / API · 试看效果** 时，展开后填写 API Key 允许的网页 Origin，复制请求体。只把 API Key 放在自己的后端。使用同一工作区、具有 `runtime:create` 权限的密钥，向 `POST /api/v1/runtime/sessions` 提交请求。

```json
{
  "avatar_id": "<数字人编号>",
  "template_code": "001",
  "candidate_job_id": "<卡片中的 trn_ 任务编号>",
  "origin": "https://app.example.com",
  "input_modes": ["file", "pcm_stream"],
  "output_mode": "transparent",
  "max_duration_seconds": 60
}
```

替换占位符和 Origin。示例适用于透明背景。保留原背景时填写 `original`。省略 `client` 可自动匹配 SDK，固定版本时选 3.1.9 并确认包含 `v85-managed-media-v1`。浏览器用会话返回的 SDK 和短期令牌初始化。资源地址由服务端指定，无需手动下载资源包或传入 `resourceBaseUrl`。

SDK 3.1.9 还提供 `v85-windowed-media-v1`。浏览器先校验首帧和必需模型，再随播放进度预取附近的画面、几何和透明蒙版。临时下载地址续期时可能变化，请交给 SDK 管理，避免把带签名的地址写进日志。已固定的 3.1.8 仍可使用。要启用按需预取，请用 3.1.9 新建会话。

- 传入任务编号只试看这次构建。省略编号调用当前正式版本。预览不会消耗预留的制作额度，API 会话仍按正常的并发和运行时额度规则计量。
- 在工作区确认后，该模板才会切换并扣除一份制作额度。拒绝会释放预留。已处理或被取代的任务不能继续用于试看。
- 若收到 `private_station_unavailable`，请稍后重试同一任务。不要删除任务编号来重试，这会选择正式版本。

## 准备全头资源包

选择 `runtime_pipeline` 为 `v8.5` 的已发布模板。通过 `GET /api/v1/runtime/releases` 确认 SDK `3.1.7` 支持 `v85-whole-head-v1`、`v85-eye-control-v1`、`v85-public-poses-v1`、`v85-idle-motion-v1`、`v85-idle-expression-v1`。API 密钥只保存在业务后端。自托管时，后端通过 `GET /api/v1/runtime/hosted-families/{avatar_id}/{template_code}?pipeline=v8.5` 下载并校验密文包，使用独立的 HTTPS 目录提供资源。包内已含两档语音模型。

运行网页示例时，设置 `KASAMILA_RUNTIME_PIPELINE=v8.5`、`KASAMILA_SDK_VERSION=3.1.7`，并将 `KASAMILA_RESOURCE_BASE_URL` 指向新目录。创建会话时可选传 `v85_eyes` 和 `v85_pose`。不传姿态时，视频保留模板动作，单图保持照片姿态。默认由 Audio2Face 驱动眼部并补充自然眨眼。选择模型原生时序时，可能没有完整眨眼。视频还可保留模板原有的眼神和眨眼时序。

## 创建 V8.5 会话

在示例后端调用 `POST /api/v1/runtime/sessions` 前，先检查当前发行版。把 `options` 展开到请求体中，与已授权模板、应用来源、输入模式和输出模式一并提交。以下配置用于全头资源。省略 `v85Pose` 即可使用模板默认姿态。

```js
import {v8SessionOptions} from './examples/shared/v8-contract.mjs'
const options = await v8SessionOptions(apiBase, {
  style: 'C', emotion: 'Neutral', strength: 0,
  v8Model: 'flash', v8Preload: 'speech',
  eyeMode: 'a2f', blinkMode: 'auto'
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

Flash 目标为 60 fps，Pro 目标为 30 fps。请在目标设备上按模板原始宽高测量实际播放速度。

### 在手机上检查播放

WASM 和 WebGPU 负责语音推理。两者都通过 WebGL 2 绘制全头画面。SDK 3.1.7 在手机上先画好一整帧，再更新可见画布，保留模板原始宽高。可用时通过位图交接，否则复制到独立的显示画布。

在页面可见时让数字人先待机几秒，再播放一段连续语音。读取播放结果的 `health`，分别比较 `idleRefreshFPS` 和 `refreshFPS`。它们是待机和说话时提交画面后按浏览器刷新回调去重的帧率。样本不足时值为空。开发者还可以检查 `displayPath`、`longestRefreshGapMs`、`skippedFrames` 和 `rebufferCount`。

`wallFPS` 统计提交速度。同一刷新周期内可能提交多帧。浏览器计数无法直接测量屏幕实际显示的画面，请分别在目标手机的系统浏览器和应用内浏览器检查。

## 在工作区创建并验收

1. 登录工作区，打开「定制数字人」，选择草稿或要重做的模板。新建角色时先填写角色资料。只向有权使用的角色提交素材。
2. 上传一段单人 MP4，或一张人物清晰、双眼可见、头部完整的正面照片。照片支持 JPEG、PNG 和 WebP，须为单帧、不透明、原背景。请勿使用拼图。视频只有在使用纯绿幕或蓝幕时才选择透明背景。
3. 确认背景并提交。系统预留一次制作额度，自动完成第 1 至 9 阶段。关掉页面后可以回到同一任务查看进度。网络中断时先查已有任务，避免重复上传。
4. 在第 10 阶段试看，检查原始宽高、口型、眨眼、背景以及待机动作。接受后才会消耗预留的制作额度并启用这个版本。拒绝时会释放预留额度。重做期间，已经启用的模板仍可使用。

角色创建额度、模板制作额度和正式调用时长分别计算。工作区试看由网站创建，接入业务时要在自己的后端创建正式会话。

## 切换模型与风格

自托管时只下载一个全头资源包，里面包含 Flash、Pro 和 C、M、J 三种风格。示例默认使用 Flash。通过 `KASAMILA_V8_MODEL=pro` 启动 Pro，或在两次发言之间调用 `await avatar.setV8Model('pro')`。读取 `avatar.v8Model` 确认当前档位。切换不会重置会话计时。

## 选择模板和托管密文

后端使用 `Authorization: Bearer <API key>` 请求 `GET /api/v1/runtime/catalog`，根据 `data.next_cursor` 翻页。在 `data.items[].templates[]` 里选择已发布的 `runtime_pipeline = v8.5`。保留 12 位数字人 ID 和 3 位模板编号的前导零。将密钥注入后端的 `KASAMILA_API_KEY`，在公开示例仓库根目录运行下列命令。

```sh
python scripts/stage_v8.py "$KASAMILA_AVATAR_ID-$KASAMILA_TEMPLATE_CODE" --pipeline v8.5 --cache ./private-cache --output ./media-head
```

脚本校验 `X-Content-SHA256`、`X-V8-Manifest-SHA256` 和密文对象。中断后沿用相同缓存，输出路径须为未使用的新目录。缓存必须留在站点目录之外。仅通过 HTTPS 托管已校验的目录。媒体 CORS 须允许播放器框架读取资源时实际发送的 `Origin`。将 `KASAMILA_RESOURCE_BASE_URL` 设为以斜杠结尾的 HTTPS 地址。无需单独请求语音包。

- **会话授权** — `APP_ORIGIN` 和 API 密钥允许列表都填写业务页面的来源，包含协议、主机和非默认端口。
- **媒体跨域** — 即使资源托管在业务站点，也是 SDK 播放器框架读取文件。在开发者工具的「网络」中查看 `<sha256>.json` 和 `objects/<sha256>` 请求头里的 `Origin`。若为 `https://www.kasamila.com`，媒体站和 CDN 的 200、206 响应均应返回 `Access-Control-Allow-Origin: https://www.kasamila.com`。`https://kasamila.com` 是另一个来源。支持多个来源时，每次只返回匹配允许列表的一个值，并设置 `Vary: Origin`。不要向媒体站发送 API 密钥或会话令牌。
- **SDK 文件** — 运行时清单通过 `sdk.package_url` 提供 `release.json` 的绝对地址。保留文件原文和校验值，业务站和媒体目录无需复制此文件。

## 后端创建会话

以下模块放在样例仓库根目录。业务端须先验证登录者权限并限制调用频率，从服务端配置取得已批准的 API 地址、密钥、模板、目录和应用来源。来源由协议、域名和端口组成。只把函数返回值发给申请会话的浏览器，响应设置 `Cache-Control: no-store`。

```js
import {resourceDirectory, v8SessionOptions} from './examples/shared/v8-contract.mjs';

export async function openSession({apiBase, apiKey, avatarId, templateCode, appOrigin, directory}) {
  const resourceBaseUrl = resourceDirectory(directory);
  const options = await v8SessionOptions(apiBase, {style: 'C', emotion: 'Neutral', v8Model: 'flash', v8Preload: 'speech'}, fetch, '3.1.7');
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

## 首帧、语音和会话时间

准备期间检查 `v8_clock.state` 和 `prepare_until`。会话占用并发席位，首帧出现时语音资源可能还在准备。只需要先展示角色时可传 `v8_preload: 'poster'`。启动外部语音连接前先等待 `await player.prepareSpeech()`，并从 `v8_clock.state = ready` 或 `onV8ClockStarted` 确认激活。按服务端返回的 `started_at` 和 `expires_at` 计算剩余时间，暂停、待机、切换档位都不会暂停计时。

模板生产与正式推理分别计费。退出时调用 `await player.destroy()`。取得令牌后若未创建播放器，用会话令牌请求 `POST /api/v1/runtime/sessions/end` 释放席位。准备超时请新建会话，勿复用旧令牌。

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

使用声明 `v8-playback-health-v1` 的 SDK 3.1.7，可在一次会话内比较相同的音频。先用自动模式播完，再切换。切换期间等待 Promise 完成，勿同时启动音频。已开始的会话继续计时。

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
