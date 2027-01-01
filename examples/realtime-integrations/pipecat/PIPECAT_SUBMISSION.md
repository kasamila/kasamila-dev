# Pipecat community listing draft

Read the [community integration guidelines](https://github.com/pipecat-ai/pipecat/blob/main/COMMUNITY_INTEGRATIONS.md). Kasamila maintains the code in [kasamila-dev](https://github.com/kasamila/kasamila-dev/tree/main/examples/realtime-integrations/pipecat). This is a proposed listing.

## Before sending

- Confirm the package names resolve publicly and install both from clean environments. Until then use the source directories. Confirm an accountable maintainer has joined the Pipecat Discord.
- Run SmallWebRTC and Daily with your own accounts. Record a 30–60 second call that shows a spoken question, synchronized answer, interruption, second response and hangup. Leave credentials and signed URLs out of the video.
- Fork [pipecat-ai/docs](https://github.com/pipecat-ai/docs). Copy [kasamila.mdx](docs/api-reference/server/services/video/kasamila.mdx) to `api-reference/server/services/video/kasamila.mdx`. Once the packages are live, remove the source preview note. Verify the badge renders.
- Insert the row below in the Video section of `api-reference/server/services/supported-services.mdx` before Klyvo. In `docs.json` add `api-reference/server/services/video/kasamila` to Video navigation and redirect `/server/services/video/kasamila` to `/api-reference/server/services/video/kasamila`. Preview the docs and test the redirect.

```mdx
| [Kasamila][kasamila-video] | `uv add pipecat-kasamila` | Community |

[kasamila-video]: /api-reference/server/services/video/kasamila
```

## Suggested PR title

Add Kasamila to community video services

## Suggested PR body

Kasamila adds a speech-driven browser avatar to a Pipecat voice bot. The Python helper creates a short-lived browser session. The JS binding follows the remote bot track over Daily or SmallWebRTC. The application retains its transport, speech recognition, language model, speech synthesis and interruption handling.

Kasamila maintains the integration. This change adds a community service page, a Supported Services row, navigation and a redirect.

- [Source, installation and compatibility](https://github.com/kasamila/kasamila-dev/tree/main/examples/realtime-integrations/pipecat)
- [Bot and browser example](https://github.com/kasamila/kasamila-dev/tree/main/examples/realtime-integrations/voice-avatar)
- Demo video — insert a verified public recording before submission.
- Tested versions and platforms — add the results of both live calls before submission.
