import {attachRuntime, listen, followAudio} from "./runtime.js";
export {fetchKasamilaBootstrap} from "./runtime.js";

export function attachPipecatAvatar(options) {
  const {client, RTVIEvent:events, onStatus, transport = "daily"} = options;
  if (!client?.tracks || !events?.TrackStarted || !["daily","webrtc"].includes(transport)) {
    throw new Error("Pass a Pipecat client, RTVIEvent and the selected transport");
  }
  // SmallWebRTC 1.12 reports remote audio on TrackStarted without a participant.
  // Subscribe before connect, including while the avatar is loading.
  let remote;
  const incoming = (t, p) => {
    if (t?.kind === "audio" && p == null) remote = t;
  };
  const stale = t => {if (t === remote) remote = undefined;};
  const pending = [];
  if (transport === "webrtc") {
    listen(client,events.TrackStarted,incoming,pending);
    listen(client,events.TrackStopped,stale,pending);
  }
  return attachRuntime(options, ({player,disposers,fail,cancel}) => {
    disposers.push(...pending.splice(0));
    const audio = followAudio({player,onStatus,onError:fail,select() {
      const tracks = client.tracks();
      const candidate = tracks?.bot?.audio ?? (transport === "webrtc" ? remote : undefined);
      if (candidate && candidate !== tracks?.local?.audio && candidate !== tracks?.local?.screenAudio) {
        return candidate;
      }
    }});
    listen(client,events.TrackStarted,t => audio.start(t),disposers);
    listen(client,events.TrackStopped,t => audio.stop(t),disposers);
    listen(client,events.BotReady,audio.sync,disposers);
    listen(client,events.Connected,audio.sync,disposers);
    listen(client,events.Disconnected,cancel,disposers);
    audio.sync();
    return audio.detach;
  }).finally(() => {for (const off of pending) off();});
}
