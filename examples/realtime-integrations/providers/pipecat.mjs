export function bindPipecat({client, RTVIEvent, player, transport = "daily", onError}) {
  if (!onError) throw new Error("Supply onError");
  let disposed = false, activeTrack = null, serial = Promise.resolve();
  const sync = (eventTrack, participant) => {
    const {bot, local} = client.tracks();
    const remote = transport === "webrtc" && participant == null && eventTrack?.kind === "audio";
    const track = bot?.audio ?? (remote ? eventTrack : undefined);
    if (track === local?.audio || track === local?.screenAudio) return;
    if (!track || track === activeTrack) return;
    activeTrack = track;
    serial = serial.then(async () => {
      if (!disposed) await player.setMediaStreamTrack(track);
    }).catch(onError);
  };
  const stopped = track => { if (track === activeTrack) { activeTrack = null; player.stop(); } };
  client.on(RTVIEvent.TrackStarted, sync);
  const ready = () => sync();
  client.on(RTVIEvent.BotReady, ready);
  client.on(RTVIEvent.TrackStopped, stopped);
  sync();
  // Do not also mount PipecatClientAudio or another HTML audio player.
  return async () => {
    disposed = true;
    client.off(RTVIEvent.TrackStarted, sync);
    client.off(RTVIEvent.BotReady, ready);
    client.off(RTVIEvent.TrackStopped, stopped);
    await serial;
    await player.stop();
  };
}
