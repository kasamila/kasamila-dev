[English](sdk_1_11_0_third_party_migration.en.md) | [简体中文](sdk_1_11_0_third_party_migration.md)

# 第三方应用迁移

Kasamila 的新模板使用 V8.5。示例固定 Web SDK 3.1.7。可先在工作区试看，再按本文在应用中接入。完整示例和能力要求见 [V8.5 全头接入指南](https://www.kasamila.com/portal/docs/native-v8?lang=zh)。

## 更新播放器

用服务端返回的 SDK 描述调用 `loadKasamila(sdk)`。通过 `Kasamila.create(options)` 创建播放器，等待语音就绪。为 Worker 和资源托管地址配置正确的跨域策略。更换版本时使用独立页面或 iframe，先销毁旧实例。若创建失败，主动结束已取得的会话。

## 在线使用已有模板

令牌由业务后端签发。确认登录用户有权使用所选数字人，按实际使用场景声明 `input_modes` 和 `output_mode`。应用可显式使用示例里的 3.1.7 完整能力合同。省略整个 `client` 时，服务端按已发布的全头模板选择兼容版本。加载响应里返回的 SDK，勿把相同令牌交给另一用户、域名或模板。

存量私有作品可继续用之前固定的 SDK 和匹配资源。重做时保留仍在使用的目录，等新版本在工作区通过验收，之后在新会话中一起切换模板版本和密文目录。切换前结束旧会话。

## 迁移清单

1. 在密钥所属的工作区核对模板，记录正在使用的资源地址和版本号。
2. 用新的输出目录下载已批准的全头资源，核对清单校验值和授权来源。
3. 在测试页面加载新会话，检查首帧、首个音节、连续播放、主动打断、结束与重新打开。
4. 确认业务页面使用相同的 SDK、模型和资源目录。部署后再次核查会话和效果。
5. 如果私有作品尚无全头版本，保留原来的接入配置。请勿仅修改 SDK 版本号或重命名旧资产。

## 选择模板和托管密文

后端使用 `Authorization: Bearer <API key>` 请求 `GET /api/v1/runtime/catalog`，根据 `data.next_cursor` 翻页。在 `data.items[].templates[]` 里选择已发布的 `runtime_pipeline = v8.5`。保留 12 位数字人 ID 和 3 位模板编号的前导零。将密钥注入后端的 `KASAMILA_API_KEY`，在公开示例仓库根目录运行下列命令。

```sh
python scripts/stage_v8.py "$KASAMILA_AVATAR_ID-$KASAMILA_TEMPLATE_CODE" --pipeline v8.5 --cache ./private-cache --output ./media-head
```

脚本通过 `GET /api/v1/runtime/hosted-families/{avatar_id}/{template_code}?pipeline=v8.5` 下载资源，校验 `X-Content-SHA256`、`X-V8-Manifest-SHA256` 和密文对象。中断后沿用相同缓存，输出路径须为未使用的新目录。缓存必须留在站点目录之外。仅通过 HTTPS 托管已校验的目录。媒体 CORS 须允许播放器框架读取资源时实际发送的 `Origin`。将 `KASAMILA_RESOURCE_BASE_URL` 设为以斜杠结尾的 HTTPS 地址。无需单独请求语音包。

## 故障排查

| 现象 | 检查方法 |
| --- | --- |
| 目录没有新版本 | 确认已在工作区接受该版本、密钥归属正确、分页已读完。 |
| 创建会话时版本冲突 | 核对模板的 `runtime_pipeline`，再核对 `client.sdk_version` 和资源目录。密文只能使用匹配的目录。 |
| 第一帧出现但没有声音 | 查看准备状态，等待语音就绪。确认已在用户手势中启动音频，并且会话允许本次输入类型。 |
| 第二次换人失败 | 等待前一播放器的销毁完成。新会话必须使用自己的令牌和清单。 |
| 播放不流畅 | 用同一音频记录实际刷新、音频中断、跳帧与重新缓冲。分别测首次加载和命中缓存后的加载。 |
| 推理已结束 | 主动结束会话。记录状态码与请求标识，排查日志中不要包含令牌。 |
