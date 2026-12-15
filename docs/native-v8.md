[English](native-v8.en.md) | [简体中文](native-v8.md)

# 用 SDK 3.0.1 接入 V8 数字人

先用[音频文件示例](../examples/geometry-runtime-web/README.md)验证一个模板。再按音频来源接入 [LiveKit](../examples/realtime-integrations/livekit/README.md)、[Pipecat](../examples/realtime-integrations/pipecat/README.md) 或 [OBS](../examples/realtime-integrations/obs-streamlabs/README.md)。

## 选模板并托管资源

1. 在服务端用 `Authorization: Bearer <API key>` 请求 `GET /api/v1/runtime/catalog`。按 `data.next_cursor` 分页，在 `data.items[].templates[]` 中选取 `runtime_pipeline` 为 `v8` 的模板。保留 12 位 `avatar_id` 和三位字符串 `template_code`，包括前导零。新旧模板可并存。目录未返回 V8 标识时先核实发布状态。
2. 使用有权访问该模板的工作区密钥下载 `GET /api/v1/runtime/hosted-families/{avatar_id}/{template_code}`。核对完整压缩包的 SHA-256 与 `X-Content-SHA256`。安全解压到新目录，核对 `<X-V8-Manifest-SHA256>.json` 的文件名和内容摘要，保留同级的 `objects/` 和所有密文文件名。不要改写 JSON、拼接旧媒体或把 API 密钥发给前端。
3. 将整个目录发布到自己控制的 HTTPS 静态服务器。使用带版本的目录，先校验文件再切换引用，保留旧目录到已有会话结束。限制私有资源访问。跨域时为应用来源配置 CORS，确保浏览器可以读取清单和二进制对象。把目录设为 `KASAMILA_RESOURCE_BASE_URL`，例如 `https://assets.example.com/avatar/release/`。末尾保留斜线，不带账号、查询串或片段。本机开发可用 HTTP 回环地址。
4. 先确认 `GET /api/v1/runtime/releases` 发布了受支持的 SDK 3.0.1。[共享校验代码](../examples/shared/v8-contract.mjs)会核对协议、几何契约和授权能力。如环境尚未发布该版本，请等待发布后再创建会话。旧模板按其原有版本接入。

## 后端创建会话

以下模块放在样例仓库根目录。业务端须先验证登录者权限并限制调用频率，从服务端配置取得已批准的 API 地址、密钥、模板、目录和应用来源。来源由协议、域名和端口组成。只把函数返回值发给申请会话的浏览器，响应设置 `Cache-Control: no-store`。

```js
import {resourceDirectory, v8SessionOptions} from './examples/shared/v8-contract.mjs';

export async function openSession({apiBase, apiKey, avatarId, templateCode, appOrigin, directory}) {
  const resourceBaseUrl = resourceDirectory(directory);
  const options = await v8SessionOptions(apiBase, {style: 'C', emotion: 'Neutral'});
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
    player = await sdk.create({element, sessionToken, resourceBaseUrl});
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

浏览器会复用可用的加密缓存。新版本、站点数据清理、隐私浏览或容量不足都可能触发重新下载。授权和计费随会话生效。遇到加载失败请分别检查目录权限、清单摘要、CORS 和会话来源。不得关闭授权检查来排查问题。
