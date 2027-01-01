import {attachRuntime, listen, followAudio} from "./runtime.js";
export {fetchKasamilaBootstrap} from "./runtime.js";

export const KASAMILA_ATTRIBUTE_ENABLED = "kasamila.enabled";
export const KASAMILA_ATTRIBUTE_RENDER = "kasamila.render";

function isAgent(p, kinds) {
  return (p.isAgent === true || (kinds?.AGENT != null && p.kind === kinds.AGENT)) &&
    !p.attributes?.["lk.publish_on_behalf"];
}

export function findKasamilaAgent(room, {agentIdentity, ParticipantKind, avatarId, templateCode} = {}) {
  const candidates = [...room.remoteParticipants.values()].filter(p => {
    if (!isAgent(p, ParticipantKind)) return false;
    const a = p.attributes || {};
    if (avatarId && a["kasamila.avatar_id"] && a["kasamila.avatar_id"] !== avatarId) return false;
    if (templateCode && a["kasamila.template_code"] && a["kasamila.template_code"] !== templateCode) return false;
    if (agentIdentity) return p.identity === agentIdentity;
    return a[KASAMILA_ATTRIBUTE_ENABLED] === "1" && a[KASAMILA_ATTRIBUTE_RENDER] === "browser";
  });
  // With multiple eligible agents the caller must choose one explicitly.
  return candidates.length === 1 ? candidates[0] : null;
}

export function agentAudioTrack(participant) {
  for (const publication of participant?.trackPublications?.values() || []) {
    if (publication.source === "screen_share_audio") continue;
    const track = publication.track;
    if (track?.kind === "audio" && track.mediaStreamTrack?.readyState !== "ended") return track;
  }
  return null;
}

export function attachKasamilaAvatar(options) {
  const {room, RoomEvent:events, agentIdentity, ParticipantKind, onStatus} = options;
  if (!room?.remoteParticipants || !events?.TrackSubscribed || room.state === "disconnected") {
    throw new Error("Connect a LiveKit room before mounting");
  }
  return attachRuntime(options, ({player,bootstrap,disposers,cancel,fail}) => {
    const {avatarId,templateCode} = bootstrap;
    const audio = followAudio({player,onStatus,onError:fail,select() {
      const agent = findKasamilaAgent(room, {agentIdentity,ParticipantKind,avatarId,templateCode});
      return agentAudioTrack(agent)?.mediaStreamTrack;
    }});
    listen(room, events.TrackSubscribed, t => audio.start(t.mediaStreamTrack), disposers);
    listen(room, events.TrackUnsubscribed, t => audio.stop(t.mediaStreamTrack), disposers);
    for (const name of ["ParticipantConnected","ParticipantDisconnected","ParticipantAttributesChanged","Reconnected"]) {
      listen(room, events[name], audio.sync, disposers);
    }
    listen(room, events.Disconnected, cancel, disposers);
    if (room.state === "disconnected") throw new Error("LiveKit room closed during preparation");
    audio.sync();
    return audio.detach;
  });
}
