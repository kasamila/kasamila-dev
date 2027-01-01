import {decodePcm16} from "../common/audio.mjs";

// The ElevenLabs SDK calls these synchronously. Never wait for the end of
// playback before accepting an interruption or a new reply.
export function agentOutput(player, fail) {
  let rate, active, closed = false, stopping = Promise.resolve();

  function interrupt() {
    const old = active;
    active = undefined;
    if (old) {
      if (old.controller.desiredSize !== null) {try {old.controller.close();} catch { /* Reader cancelled. */ }}
      stopping = stopping.then(() => player.stop()).catch(fail);
    }
    return stopping;
  }

  function begin() {
    const reply = {};
    reply.stream = new ReadableStream({start(c) {reply.controller = c;}}, {
      highWaterMark: rate * 4, size: samples => samples.length,
    });
    active = reply;
    stopping.then(() => {
      if (closed || reply !== active) return;
      return player.setPcmStream(reply.stream, {mode:"pcm_stream", sampleRate:rate, playback:true});
    }).catch(error => {if (!closed && reply === active) fail(error);});
  }

  const callbacks = {
    // Kasamila is the only speaker. Keep the agent microphone and VAD enabled.
    onConversationCreated: conversation => conversation.setVolume({volume:0}),
    onConversationMetadata(metadata) {
      if (closed) return;
      const format = /^pcm_(8000|16000|22050|24000|32000|44100|48000)$/.exec(metadata.agent_output_audio_format);
      if (!format || (rate && rate !== Number(format[1]))) {
        return fail(new Error("Choose a fixed PCM16 agent output format in ElevenLabs"));
      }
      rate = Number(format[1]);
    },
    onAudio(base64) {
      if (closed) return;
      try {
        if (!rate) throw new Error("Missing agent output format");
        if (base64.length > rate * 12) throw new Error("Audio packet too large");
        const samples = decodePcm16(base64);
        if (!samples.length) return;
        if (!active) begin();
        if (samples.length > active.controller.desiredSize) throw new Error("Playback is falling behind");
        active.controller.enqueue(samples);
      } catch (error) {fail(error);}
    },
    onInterruption: interrupt,
  };
  return {callbacks, async close() {closed = true; await interrupt();}};
}
