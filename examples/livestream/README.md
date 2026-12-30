# YouTube / Twitch 数字人直播样例

官网的 YouTube 和 Twitch 直播使用 OpenAI 语音。本目录的独立服务器使用下文的 Qwen 适配器，配置仅作用于你运行的实例。

请从[完整样例仓库](https://github.com/kasamila/kasamila-dev/tree/main/examples/livestream)运行，保留同级目录中的 `examples/shared/v8_contract.py`。先按[自托管资源指南](https://github.com/kasamila/kasamila-dev/blob/main/examples/geometry-runtime-web/README.md)准备 V8.5 环境。服务端会在创建会话前核对 SDK 3.1.7 的发布状态。默认设置为 `KASAMILA_STYLE=C` 和 `KASAMILA_EMOTION=Neutral`。

本样例复用 Kasamila **现有发布的 Runtime API/SDK**，不修改 SDK、几何或 API 服务。YouTube 使用官方 gRPC `liveChatMessages.streamList` 长连接推送，断线后通过 `nextPageToken` 续接；Twitch 使用 EventSub WebSocket 与 Send Chat Message API。有效消息通过文本提交给 Qwen 端到端实时模型。

YouTube 空闲时保持到 `youtube.googleapis.com:443` 的 TLS 长连接，不再定时轮询弹幕列表。连接在 OAuth 到期前续接；授权被拒绝时尝试刷新一次，临时网络错误按退避重连。游标在整批消息交付后更新，部分批次重放由现有弹幕策略按 ID 去重；初始历史按发布时间过滤，OBS 释放时关闭 RPC 和连接。依赖 `grpcio`、`protobuf` 已列入本样例 requirements，无需生成 Google SDK 或运行 protoc；`host/youtube_stream.py` 的精简字段定义遵循[官方协议](https://developers.google.com/youtube/v3/live/streaming-live-chat)。不回退到 REST 轮询。读取弹幕和发送文字回复仍消耗 YouTube 配额。

[English](README.en.md)

## 本地运行

```bash
python -m venv .venv
# 激活虚拟环境，然后安装依赖
pip install -r requirements.txt
cp .env.example .env
# 将凭据仅填写到本地 .env；不要提交 .env 或授权 token 文件
python authorize.py
uvicorn server:app --host 127.0.0.1 --port 8877
```

在平台开发者控制台注册 `.env` 的 `OAUTH_CALLBACK`。Twitch 使用 `user:read:chat user:write:chat`；YouTube 使用 `https://www.googleapis.com/auth/youtube.force-ssl`，需要启用 YouTube Data API v3，并按 Google 的要求配置 OAuth 同意屏幕/测试用户或验证。运行 `authorize.py` 时必须使用目标直播频道的所有者账号。两个平台的凭据不同；每个本地实例负责一个直播间。

YouTube 的 API 启用和 OAuth 客户端必须在同一个 Google Cloud 项目；在 Google Auth Platform 的“数据访问”中添加上述范围。添加测试用户后仍需启用 API 并同意请求权限。样例区分 API 未启用、权限不足、频道缺失以及 OAuth 凭据/授权码/回调错误；诊断日志仅保留安全的错误类型，不输出密钥、授权码或上游响应正文。

`QWEN_ENDPOINT` 使用自己的北京/新加坡工作空间专属 WSS；默认模型为 `qwen3.8-omni-flash-realtime`。将 `KASAMILA_RESOURCE_BASE_URL` 设为自托管 V8.5 加密目录的 HTTPS 地址，末尾保留 `/`。Runtime Key 必须允许 `DEMO_ORIGIN`、该模板及所需额度/并发席位。

生成一个至少 20 字符的随机 `SOURCE_TOKEN`。在 OBS 添加浏览器源：

```text
http://127.0.0.1:8877/portal/apps/live/obs#room=demo&token=<SOURCE_TOKEN>
```

设置为 1920×1080，启用“通过 OBS 控制音频”，关闭“源不可见时关闭”。OBS 再向 YouTube/Twitch 推流。URL fragment 不发送到访问日志，但整个源地址具有控制能力，不应分享。该本地服务器只绑定 `127.0.0.1`，不作为公开生产服务。

浏览器源在 Runtime 到期前续期；切换时保留带透明度的上一帧，等新播放器完成绘制后恢复动画，事件轮询保持在线。Qwen 仅在生成弹幕回复时连接，完成后关闭；空闲时不传入静音，纯文字回复仍消耗文本 Token。YouTube 推流建议在 OBS 选择 YouTube–RTMPS，使用 Studio 提供的服务器和推流码；授权成功并不代表 OBS 已将视频送达，接收状态 `noData` 时先排查网络与推流配置。

## 策略和边界

- 过滤重复消息、机器人回声、指令、仅表情、链接、重复字符、频繁刷屏和配置的屏蔽词。
- 每条被接受的消息生成带 `@用户名` 的平台文字回复。低流量逐条语音回复；高流量按问题、观众轮换和间隔挑选。语音通过 OBS 播放完成确认串行输出。
- 每位观众的最近四轮对话独立保存，默认 30 分钟；直播会话结束即清除。重新连接不承诺跨直播持久记忆。
- 平台限流排队重试；权限、离线、审核或模型错误显示失败状态。平台配额不允许无限发送，也不保证 API 被拒绝的消息能最终送达。已接受的队列只保留在进程内，停止/进程重启不会自动补发旧消息，避免重复发言。
- OBS 会话每十分钟轮换现有 Runtime 授权；关闭/失联会释放 Runtime，持续直播仍消耗正常额度。
- 网页展示使用平台播放器和原生聊天嵌入；Portal 托管版额外提供观众 OAuth 输入框，按观众本人身份发言，不使用主播身份代发观众消息。

生产 Portal 的所有平台/Qwen 密钥在 **Admin → 应用演示 → 直播演示** 配置；上述环境变量只用于独立本地样例。生产版另有管理员鉴权、CSRF、加密 token 存储、同源校验、OBS 单源接管和源地址撤销。

## 官方协议

- [YouTube Live Chat list](https://developers.google.com/youtube/v3/live/docs/liveChatMessages/list)
- [YouTube Live Chat insert](https://developers.google.com/youtube/v3/live/docs/liveChatMessages/insert)
- [Twitch 聊天收发](https://dev.twitch.tv/docs/chat/send-receive-messages/)
- [Twitch EventSub WebSocket](https://dev.twitch.tv/docs/eventsub/handling-websocket-events/)
- [Qwen 实时客户端事件](https://help.aliyun.com/en/model-studio/client-events)

## YouTube 自动续播

`YOUTUBE_FOLLOW=true` 跟随同一可复用推流通道的新视频；`YOUTUBE_AUTO_CONTINUE=true` 明确开启自动新建，默认关闭。只有 OBS 浏览器源在线、旧直播已结束且 YouTube liveStream 状态为 active 时才创建；沿用上一场标题和可见性，绑定原有推流码。新场次关闭 YouTube 的自动开始/停止；样例在就绪且推流有效后通过 transition 自动开始，兼容 OBS 一直推流的情况。OBS 请启用自动重连。视频 ID 改变不需要重新 OAuth 授权。频道授权撤销或 Google 测试应用刷新凭据过期仍需重新授权。

`YOUTUBE_STATE_FILE`（默认 youtube-state.json）保存创建意图和当前视频，请保留并从版本控制排除。创建结果不确定时只核对、不会再次创建；去 YouTube Studio 核对后才能人工处理。只支持单进程实例。不会重启 OBS、修复网络、绕过封禁、重设推流码或恢复已经结束的视频。不要将 state/token 文件或推流码公开。

每条推流通道只运行一个自动续播实例。更换频道或初始视频时，请使用单独的 state 文件，避免丢失旧场次创建记录。如果 YouTube 将新场次强制改为私密，系统会暂停并要求核对，不会静默改变可见性开播。

模型准备期间占用并发名额。准备截止时间以服务器返回的 `v8_clock.prepare_until` 为准。语音时钟激活后开始计时。SDK 自动续期 120 秒的资源授权，准备时间不计费用。连接语音服务前请等待 `player.prepareSpeech()`，用返回的 `expires_at` 作为会话的实际截止时间。自动预热成功后开始计时。要让用户选择启动时机，请使用 `poster`。退出时调用 `destroy()`。
