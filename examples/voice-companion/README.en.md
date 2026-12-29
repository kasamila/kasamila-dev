# Kasamila Voice Companion 0.5.1

This desktop extension animates an avatar with audio from a tab you choose. It can pick up speech, AI replies, alerts and music. The original website handles the conversation and microphone. Companion does not generate replies.

Use desktop Chrome or Edge 116 or later with Document Picture-in-Picture on a regular HTTPS page or localhost. Mobile browsers, internal browser pages, protected content and pages that block the embedded panel are unsupported.

## Install or upgrade

1. Unzip the package. Open `chrome://extensions` or `edge://extensions`, turn on Developer mode, choose Load unpacked and select the `extension` folder containing `manifest.json`. Pin Kasamila to the toolbar.
2. To upgrade, close the mini window, replace the files in the original extension directory and reload the extension in the browser's extension manager. Check that it shows 0.5.1. Refreshing the web page alone will leave the installed version unchanged.
3. Version 0.5.1 keeps the existing permissions and saved avatar and consent settings. Each launch obtains a fresh session. It uses the current website address and V8.5 playback flow with startup progress, an audio activation prompt and session cleanup when changing avatars.

## Use

1. Click the toolbar icon on the source tab or press `Alt+Shift+K`. Move or resize the always-on-top window as needed.
2. Select an avatar, read the audio disclosure, give consent and enable the avatar. Later launches try to connect automatically. If the browser blocks autoplay, click Continue connection inside the mini window.
3. Speak through the original website as usual. The bottom indicator lights up when audio arrives. V8.5 buffers the first part of the reply and plays the audio and lip movement on the same clock. Expect a short delay before speech starts. You hear the tab directly during setup and while changing avatars.
4. Use the gear to change avatars. This releases the current inference session while keeping tab capture active. Enable the new avatar to start again. Clear the consent checkbox to turn off automatic connection.
5. Press Stop, close the mini window or close the source tab to stop. Silence and same-page navigation keep the session open. Click the toolbar icon again after a full reload or a document change. If setup fails, check browser permissions, network access and embedding restrictions, then retry from the source tab.

## Permissions and data

- `activeTab` and `tabCapture` obtain audio from the tab you explicitly select. The extension processes the sound locally. It forwards audio to the browser SDK in the mini window only after consent and readiness.
- `offscreen` runs the AudioWorklet. It produces 16 kHz mono PCM16 in 40 ms packets. During synchronized playback the avatar plays this mono signal. Close the mini window to return to the original audio quality. If 50 packets go unacknowledged, the extension stops capture and the browser restores direct playback.
- `scripting` opens the mini window. The extension does not read page text, accounts or internal chat APIs. It requests no microphone access or global host permission.
- `storage` keeps the avatar ID, consent choice and preferences format version. The extension does not persist audio, transcripts, keys or session tokens.

The panel connection is scoped to the launch you initiated. The hosted player runs at `https://www.kasamila.com`. The extension bridge never receives session tokens. The site receives the source origin (scheme, host and port) to restrict which page may embed the panel. The hosted demo is subject to configured avatar availability, duration, concurrency, rate and usage limits.

This preview is installed manually. It is not listed on the Chrome Web Store or Edge Add-ons.
