[English](kasamila_api_and_sdk_guide.en.md) | [简体中文](kasamila_api_and_sdk_guide.md)

# Kasamila API 与浏览器 SDK 手册

Kasamila 的新模板使用 V8.5。示例固定 Web SDK 3.1.7。可先在工作区试看，再按本文在应用中接入。完整示例和能力要求见 [V8.5 全头接入指南](https://www.kasamila.com/portal/docs/native-v8?lang=zh)。

## 在工作区创建并验收

1. 登录工作区，打开「定制数字人」，选择草稿或要重做的模板。新建角色时先填写角色资料。只向有权使用的角色提交素材。
2. 上传一段单人 MP4，或一张人物清晰、双眼可见、头部完整的正面照片。照片支持 JPEG、PNG 和 WebP，须为单帧、不透明、原背景。请勿使用拼图。视频只有在使用纯绿幕或蓝幕时才选择透明背景。
3. 确认背景并提交。系统预留一次制作额度，自动完成第 1 至 9 阶段。关掉页面后可以回到同一任务查看进度。网络中断时先查已有任务，避免重复上传。
4. 在第 10 阶段试看，检查原始宽高、口型、眨眼、背景以及待机动作。接受后才会消耗预留的制作额度并启用这个版本。拒绝时会释放预留额度。重做期间，已经启用的模板仍可使用。

角色创建额度、模板制作额度和正式调用时长分别计算。工作区试看由网站创建，接入业务时要在自己的后端创建正式会话。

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

## 切换模型与风格

自托管时只下载一个全头资源包，里面包含 Flash、Pro 和 C、M、J 三种风格。示例默认使用 Flash。通过 `KASAMILA_V8_MODEL=pro` 启动 Pro，或在两次发言之间调用 `await avatar.setV8Model('pro')`。读取 `avatar.v8Model` 确认当前档位。切换不会重置会话计时。

## 首帧、语音和会话时间

准备期间检查 `v8_clock.state` 和 `prepare_until`。会话占用并发席位，首帧出现时语音资源可能还在准备。只需要先展示角色时可传 `v8_preload: 'poster'`。启动外部语音连接前先等待 `await player.prepareSpeech()`，并从 `v8_clock.state = ready` 或 `onV8ClockStarted` 确认激活。按服务端返回的 `started_at` 和 `expires_at` 计算剩余时间，暂停、待机、切换档位都不会暂停计时。

模板生产与正式推理分别计费。退出时调用 `await player.destroy()`。取得令牌后若未创建播放器，用会话令牌请求 `POST /api/v1/runtime/sessions/end` 释放席位。准备超时请新建会话，勿复用旧令牌。

## 故障排查

| 现象 | 检查方法 |
| --- | --- |
| 目录没有新版本 | 确认已在工作区接受该版本、密钥归属正确、分页已读完。 |
| 创建会话时版本冲突 | 核对模板的 `runtime_pipeline`，再核对 `client.sdk_version` 和资源目录。密文只能使用匹配的目录。 |
| 第一帧出现但没有声音 | 查看准备状态，等待语音就绪。确认已在用户手势中启动音频，并且会话允许本次输入类型。 |
| 第二次换人失败 | 等待前一播放器的销毁完成。新会话必须使用自己的令牌和清单。 |
| 播放不流畅 | 用同一音频记录实际刷新、音频中断、跳帧与重新缓冲。分别测首次加载和命中缓存后的加载。 |
| 推理已结束 | 主动结束会话。记录状态码与请求标识，排查日志中不要包含令牌。 |
