[English](runtime_concurrency_api_sdk_upgrade_20260923.en.md) | [简体中文](runtime_concurrency_api_sdk_upgrade_20260923.md)

# One-to-one conversations and concurrency

Give each visitor a separate Runtime Session. If two visitors ask the same avatar different questions at once, two sessions deliver separate answers. A shared broadcast can have many viewers watching a single feed. Viewer counts alone do not measure independent conversations.

## Start with 100 sessions and request up to 10,000 at no extra charge

1. Check the account total and allocations under API Keys in Workspace. A new key defaults to 20 seats. Allocations across active keys cannot exceed the account total.
2. To request more capacity, contact the team through the [concurrency section on the pricing page](https://www.kasamila.com/pricing/?lang=en#concurrency). It helps to include your workspace, expected peak, new sessions per minute and typical duration. Keep keys and visitor data private.
3. After approval, check the new total with `GET /api/v1/api-keys` and update the relevant keys. Existing allocations stay unchanged until you edit them. You can request up to 10,000 sessions in total per account at no additional charge.
4. Each session uses its own runtime. For example, 100 visitors talking separately for one minute use 100 minutes in total. An increase neither uses nor adds runtime. Speech recognition, voice generation and conversational AI have their own limits and costs.

## Start a separate session per visitor

- Your server calls `POST /api/v1/runtime/sessions` per visitor. Return the short-lived session token only to the intended client. Keep the permanent API key on your server. Use separate conversation histories, voice connections, audio queues and players to prevent cross-talk.
- The V8.5 examples pin Web SDK 3.1.7. During preparation, check `v8_clock.state` and `prepare_until`. The session already holds a seat. Use `v8_preload: 'poster'` to show the first frame early. Before connecting a voice provider, wait for `await player.prepareSpeech()` and check `v8_clock.state = ready` or `onV8ClockStarted`.
- Use the server's `started_at` and `expires_at` to track remaining time. Pauses, idle motion and tier changes keep the clock running. Call `await player.destroy()` on exit. If a token was issued but no player exists, send `POST /api/v1/runtime/sessions/end` with that token. Create a new session after a preparation timeout.
- Workspace allows up to three simultaneous free previews on an internal key. They count toward active workspace sessions and require no allocation from user keys.

## Adjust API keys

Workspace management uses a signed-in session and a CSRF token. This example creates a key with 20 seats, then updates it to 35.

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

`GET /api/v1/api-keys` returns each key's `runtime_concurrency_limit` and a summary. An approved account with 55 allocated seats might return the following.

```json
{"runtime_concurrency":{"total":10000,"allocated":55,"available":9945,"overallocated":0}}
```

`available` is the remaining capacity to assign to keys. To determine how many new sessions can start, also account for active sessions. `overallocated` should normally be 0. Setting a limit to 0 prevents new sessions. Reducing an allocation allows existing sessions to finish. Rotating or revoking a key invalidates its active sessions. Revocation permanently returns the allocation to the workspace. Rotation preserves it.

## Plan both concurrency and start rate

Each key allows 60 creation attempts per 60 seconds, including failed attempts. Its allocation controls simultaneous active sessions. Before a large event, check arrival rates, session length, client devices and upstream service limits. Approval for 10,000 sessions does not guarantee 10,000 simultaneous starts.

| Condition | HTTP | Action |
| --- | ---: | --- |
| Allocation exceeds account capacity | 409 | `runtime_concurrency_allocation_exceeded`. Check allocations or request an increase. |
| Active sessions reach the key allocation | 429 | `runtime_key_concurrency_exceeded`. Close idle sessions or adjust the allocation. |
| Active sessions reach the workspace total | 429 | `runtime_workspace_concurrency_exceeded`. Wait for seats or request an increase. |
| Session creation is too frequent | 429 | `runtime_rate_limited`. Observe `Retry-After` and bound retries. |

The creation request accepts `max_duration_seconds` from 60 to 900 seconds and defaults to 600. The available balance can shorten the session. To continue beyond 15 minutes, plan session handoffs and include those starts in your rate budget.

Session creation still requires time balance, an allowed Origin and a ready template. See the [V8.5 full-head guide](https://www.kasamila.com/portal/docs/native-v8?lang=en).
