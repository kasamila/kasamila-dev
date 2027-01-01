# Kasamila · LiveKit new plugin partner draft

[Current application](https://docs.livekit.io/agents/models/contributing/plugin-partner/) · [Avatar documentation](docs/avatar.md) · [Monochrome SVG](docs/kasamila.svg)

This worksheet is for review. Complete the account and contact fields privately. No submission or partnership is implied.

## Product

| Field | Proposed answer |
| --- | --- |
| Plugin / website | Kasamila · https://www.kasamila.com/ |
| Company legal name, primary contact | Confirm the legal entity and authorized representative before submission. |
| Type | Avatar |
| SDKs | Python Agents and a Node Agents helper, with a required browser binding |
| OpenAI-compatible API | No. Kasamila accepts speech as input to its avatar Runtime. Developers choose their own STT, LLM and TTS. |
| Package ownership | Verify ownership with the release administrator. Source previews use `livekit-plugins-kasamila` and `@livekit/agents-plugin-kasamila`. Leave publication of the official packages to LiveKit. The separate browser binding is `@kasamila/livekit`. |
| Availability | Integration in preview. Confirm the service's commercial status separately. |

## Review and maintenance

- [Source and example](https://github.com/kasamila/kasamila-dev/tree/main/examples/realtime-integrations/livekit). Add any upstream PR links and review status when available.
- Identify each maintainer privately with a name, monitored email and GitHub handle. Designate a security contact. Have the owner explicitly accept maintenance obligations.
- Proposed test setup, pending approval. A reviewer registers with a LiveKit company email. The workspace owner grants test time, a published template, a suitable origin and access for teammates. Confirm the allowance, duration, supported regions and invitation process before promising access. Do not include credentials in the application.
- Please review the browser-rendered design. The agent publishes its normal audio. The authenticated browser attaches that track and renders a V8.5 avatar locally. A frontend waiting for a second participant's video track needs the browser integration. No dedicated avatar worker or per-session rendering GPU is required on the agent host.

## Documentation and launch

- [Runtime reference](https://www.kasamila.com/portal/docs/native-v8?lang=en) · [Workspace](https://www.kasamila.com/portal) · [Runnable demo](https://github.com/kasamila/kasamila-dev/tree/main/examples/realtime-integrations/voice-avatar).
- V8.5 FLASH and PRO take speech audio. Voice, language, recognition and synthesis choices come from the user's LiveKit stack. Render speed depends on hardware, browser and template.
- Upload `avatar.md` and `kasamila.svg`. [Full-color brand asset](https://github.com/kasamila/kasamila-dev/blob/main/examples/realtime-chat/public/logo.svg).
- Before launch, add a provider-specific page to the Kasamila site and confirm the link, release date, marketing contact and any optional announcements. Allow at least two weeks after a complete submission. Include actual test results for barge-in, reconnect and expiry.
