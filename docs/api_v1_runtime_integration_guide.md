[English](api_v1_runtime_integration_guide.en.md) | [简体中文](api_v1_runtime_integration_guide.md)

# Kasamila Runtime 会话与 Agent 接入

Kasamila 的新模板使用 V8.5。示例固定 Web SDK 3.1.7。可先在工作区试看，再按本文在应用中接入。完整示例和能力要求见 [V8.5 全头接入指南](https://www.kasamila.com/portal/docs/native-v8?lang=zh)。

## 在线使用已有模板

令牌由业务后端签发。确认登录用户有权使用所选数字人，按实际使用场景声明 `input_modes` 和 `output_mode`。应用可显式使用示例里的 3.1.7 完整能力合同。省略整个 `client` 时，服务端按已发布的全头模板选择兼容版本。加载响应里返回的 SDK，勿把相同令牌交给另一用户、域名或模板。

存量私有作品可继续用之前固定的 SDK 和匹配资源。重做时保留仍在使用的目录，等新版本在工作区通过验收，之后在新会话中一起切换模板版本和密文目录。切换前结束旧会话。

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

## 首帧、语音和会话时间

准备期间检查 `v8_clock.state` 和 `prepare_until`。会话占用并发席位，首帧出现时语音资源可能还在准备。只需要先展示角色时可传 `v8_preload: 'poster'`。启动外部语音连接前先等待 `await player.prepareSpeech()`，并从 `v8_clock.state = ready` 或 `onV8ClockStarted` 确认激活。按服务端返回的 `started_at` 和 `expires_at` 计算剩余时间，暂停、待机、切换档位都不会暂停计时。

模板生产与正式推理分别计费。退出时调用 `await player.destroy()`。取得令牌后若未创建播放器，用会话令牌请求 `POST /api/v1/runtime/sessions/end` 释放席位。准备超时请新建会话，勿复用旧令牌。

## MCP / Agent API

Endpoint：`POST https://www.kasamila.com/api/v1/mcp/rpc`

认证：`Authorization: Bearer ks_live_…` 或 `ks_test_…`。支持 MCP Streamable HTTP 的无 SSE 模式和 JSON-RPC 2.0。当前工具：

- `list_avatars`
- `list_avatar_templates`
- `create_runtime_session`
- `get_runtime_session_status`
- `enqueue_audio_source`
- `stop_runtime_session`

初始化：

```json
{"jsonrpc":"2.0","id":"init-1","method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"your-agent","version":"1.0.0"}}}
```

创建 Agent/Runtime Session：

```json
{
  "jsonrpc": "2.0",
  "id": "session-1",
  "method": "tools/call",
  "params": {
    "name": "create_runtime_session",
    "arguments": {
      "avatar_id": "999000000001",
      "template_code": "001",
      "origin": "https://app.example.com",
      "input_modes": ["audio_url"],
      "output_mode": "original",
      "max_duration_seconds": 600
    }
  }
}
```

将 `client_token` 仅交给已授权的页面。需要通过 Agent 投递声音时，在会话中声明 `audio_url`，并为音频 URL 开启对应来源的 CORS。全头播放器由业务页面接收和播放命令。使用会话令牌请求 `GET /api/v1/runtime/commands?after=0`。按序处理，记录已处理的序号，避免断线后重复播放。用 `await player.setAudioUrl(url)` 播放获授权的 HTTPS 音频，按结果请求 `POST /api/v1/runtime/commands/{command_id}/ack`。回执表示业务页面的处理结果。

全头模板的 `create_runtime_session` 支持 `v8_model`、`v8_preload`、`v8_controls`、`v85_eyes` 和 `v85_pose`。可先用 `tools/list` 核对可用字段。

## 故障排查

| 现象 | 检查方法 |
| --- | --- |
| 目录没有新版本 | 确认已在工作区接受该版本、密钥归属正确、分页已读完。 |
| 创建会话时版本冲突 | 核对模板的 `runtime_pipeline`，再核对 `client.sdk_version` 和资源目录。密文只能使用匹配的目录。 |
| 第一帧出现但没有声音 | 查看准备状态，等待语音就绪。确认已在用户手势中启动音频，并且会话允许本次输入类型。 |
| 第二次换人失败 | 等待前一播放器的销毁完成。新会话必须使用自己的令牌和清单。 |
| 播放不流畅 | 用同一音频记录实际刷新、音频中断、跳帧与重新缓冲。分别测首次加载和命中缓存后的加载。 |
| 推理已结束 | 主动结束会话。记录状态码与请求标识，排查日志中不要包含令牌。 |
