[English](runtime_concurrency_api_sdk_upgrade_20260923.en.md) | [简体中文](runtime_concurrency_api_sdk_upgrade_20260923.md)

# 一对一对话与并发额度

每位访客使用独立的 Runtime Session。两个人同时向同一个数字人提问，需要两路会话，各自收到自己的回答。一个直播间的观众如果只观看同一路画面，观看人数不能直接换算成独立会话数。

## 账户默认 100 路，可免费申请提高至 10,000 路

1. 在工作区的 API Key 页面查看账户总额和各 Key 的分配。每个新 Key 默认分配 20 路，所有有效 Key 的分配总和不能超过账户额度。
2. 如需更多容量，可从[价格页的并发说明](https://www.kasamila.com/pricing/?lang=zh#concurrency)联系团队。建议说明工作区、预期峰值、每分钟新建量和单次会话时长。请勿发送密钥或访客数据。
3. 申请获批后，使用 `GET /api/v1/api-keys` 核对总额，再调整所需 Key 的分配。提高账户额度不会自动改变现有 Key。免费扩容的账户总上限为 10,000 路。
4. 每路会话独立计时。例如，100 名访客同时各聊 1 分钟，共计 100 分钟。扩容不扣时长，也不附送时长。语音识别、语音合成、对话模型的容量和费用单独核算。

## 为每位访客建立独立会话

- 业务后端为每位访客调用 `POST /api/v1/runtime/sessions`，只向对应客户端返回短期会话令牌。永久 API Key 留在服务端。为每路对话单独保存上下文、语音连接、音频队列和播放器，避免广播其他访客的声音。
- V8.5 示例固定 Web SDK 3.1.7。准备期检查 `v8_clock.state` 和 `prepare_until`，此时会话已经占用并发席位。仅展示首帧可设置 `v8_preload: 'poster'`。接入外部语音前请等待 `await player.prepareSpeech()`，并检查 `v8_clock.state = ready` 或 `onV8ClockStarted`。
- 按服务端 `started_at` 和 `expires_at` 计算剩余时间。暂停、待机、切换档位时计时仍会继续。退出时调用 `await player.destroy()`。如已取得令牌但没有创建播放器，可用该会话令牌调用 `POST /api/v1/runtime/sessions/end`。准备超时请重新创建会话。
- 工作区免费试看使用内部 Key，每个工作区最多同时 3 路。试看计入账户活跃会话总数，无需提前为内部 Key 分配用户席位。

## 调整 API Key

工作区管理接口需要登录态和 CSRF 令牌。以下请求展示如何在创建时分配 20 路，再把这个 Key 调整到 35 路。

```http
POST /api/v1/api-keys
Content-Type: application/json
X-CSRF-Token: <Portal CSRF token>

{"name":"production","environment":"live","origins":["https://app.example.com"],"runtime_concurrency_limit":20}
```

```http
PATCH /api/v1/api-keys/key_<id>
Content-Type: application/json
X-CSRF-Token: <Portal CSRF token>

{"runtime_concurrency_limit":35}
```

`GET /api/v1/api-keys` 返回汇总和各 Key 的 `runtime_concurrency_limit`。假设扩容获批后还有 55 路已分配，汇总如下。

```json
{"runtime_concurrency":{"total":10000,"allocated":55,"available":9945,"overallocated":0}}
```

`available` 表示仍可分配给 Key 的额度。查询当前空闲席位还需考虑活跃会话。`overallocated` 正常为 0。将 Key 分配设为 0 会阻止新建会话。调低分配时，已有会话可继续运行。撤销或轮换 Key 会使其活跃会话失效。撤销操作不可恢复，会把分配额归还工作区。轮换保留原有分配。

## 区分并发和启动速率

每个 Key 每 60 秒最多提交 60 次创建请求，失败请求也计入。已分配的并发额度决定可同时保持的活跃会话数。大规模活动需提前核对进场速度、会话时长、端侧设备和上游服务容量。获批 10,000 路并不保证可以瞬时启动 10,000 路。

| 情况 | HTTP | 处理 |
| --- | ---: | --- |
| 分配总额超出账户容量 | 409 | `runtime_concurrency_allocation_exceeded`，检查分配或申请扩容 |
| Key 活跃会话达到分配额 | 429 | `runtime_key_concurrency_exceeded`，释放闲置会话或调整分配 |
| 工作区活跃会话达到总额 | 429 | `runtime_workspace_concurrency_exceeded`，等待有空位或申请扩容 |
| 新建请求过于频繁 | 429 | `runtime_rate_limited`，遵守 `Retry-After`，限制重试次数 |

创建请求的 `max_duration_seconds` 默认为 600 秒，可设为 60 至 900 秒。实际时长还受余额限制。超过 15 分钟的连续体验需要提前安排会话切换，重新核算启动速率。

创建会话还要求时长余额充足、来源获准、模板可用。详见 [V8.5 全头接入指南](https://www.kasamila.com/portal/docs/native-v8?lang=zh)。
