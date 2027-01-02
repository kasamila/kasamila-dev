[English](sdk_2_runtime_release_contract.en.md) | [简体中文](sdk_2_runtime_release_contract.md)

# 资源保护与版本选择

Kasamila 的新模板使用 V8.5。示例固定 Web SDK 3.1.7。可先在工作区试看，再按本文在应用中接入。完整示例和能力要求见 [V8.5 全头接入指南](https://www.kasamila.com/portal/docs/native-v8?lang=zh)。

## 验证客户端

先检查 `GET /api/v1/runtime/releases`，再用 `client.sdk_version` 和 `update_policy: 'pinned'` 固定已验证的版本。客户端使用响应里的 `loader_url` 和 `entry_sha256`。官方加载器用 SRI 校验入口脚本。保持版本目录完整，避免将不同版本的入口、Worker 与 WASM 混用。资源迁移时保留原目录，直到旧会话结束。

## 在线使用已有模板

令牌由业务后端签发。确认登录用户有权使用所选数字人，按实际使用场景声明 `input_modes` 和 `output_mode`。应用可显式使用示例里的 3.1.7 完整能力合同。省略整个 `client` 时，服务端按已发布的全头模板选择兼容版本。加载响应里返回的 SDK，勿把相同令牌交给另一用户、域名或模板。

存量私有作品可继续用之前固定的 SDK 和匹配资源。重做时保留仍在使用的目录，等新版本在工作区通过验收，之后在新会话中一起切换模板版本和密文目录。切换前结束旧会话。

## 选择模板和托管密文

后端使用 `Authorization: Bearer <API key>` 请求 `GET /api/v1/runtime/catalog`，根据 `data.next_cursor` 翻页。在 `data.items[].templates[]` 里选择已发布的 `runtime_pipeline = v8.5`。保留 12 位数字人 ID 和 3 位模板编号的前导零。将密钥注入后端的 `KASAMILA_API_KEY`，在公开示例仓库根目录运行下列命令。

```sh
python scripts/stage_v8.py "$KASAMILA_AVATAR_ID-$KASAMILA_TEMPLATE_CODE" --pipeline v8.5 --cache ./private-cache --output ./media-head
```

脚本通过 `GET /api/v1/runtime/hosted-families/{avatar_id}/{template_code}?pipeline=v8.5` 下载资源，校验 `X-Content-SHA256`、`X-V8-Manifest-SHA256` 和密文对象。中断后沿用相同缓存，输出路径须为未使用的新目录。缓存必须留在站点目录之外。仅通过 HTTPS 托管已校验的目录。媒体 CORS 须允许播放器框架读取资源时实际发送的 `Origin`。将 `KASAMILA_RESOURCE_BASE_URL` 设为以斜杠结尾的 HTTPS 地址。无需单独请求语音包。

## 首帧、语音和会话时间

准备期间检查 `v8_clock.state` 和 `prepare_until`。会话占用并发席位，首帧出现时语音资源可能还在准备。只需要先展示角色时可传 `v8_preload: 'poster'`。启动外部语音连接前先等待 `await player.prepareSpeech()`，并从 `v8_clock.state = ready` 或 `onV8ClockStarted` 确认激活。按服务端返回的 `started_at` 和 `expires_at` 计算剩余时间，暂停、待机、切换档位都不会暂停计时。

模板生产与正式推理分别计费。退出时调用 `await player.destroy()`。取得令牌后若未创建播放器，用会话令牌请求 `POST /api/v1/runtime/sessions/end` 释放席位。准备超时请新建会话，勿复用旧令牌。
