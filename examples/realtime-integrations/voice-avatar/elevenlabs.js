import {Conversation} from "@elevenlabs/client";
import {agentOutput} from "../elevenlabs/audio.mjs";
import {demo, join} from "./ui.js";
import {attachRuntime} from "./runtime.js";

demo("ElevenLabs", async ({options, add, end, fail}) => {
  let output;
  const avatar = await attachRuntime({...options, input:"pcm_stream"}, ({player}) => {
    output = agentOutput(player, fail);
    return output.close;
  });
  await add(avatar.close);
  const {signedUrl} = await join(options.signal);
  const conversation = await Conversation.startSession({
    signedUrl, connectionType:"websocket", ...output.callbacks,
    onDisconnect:end, onError:fail,
  });
  await add(() => conversation.endSession());
  options.onStatus("Listening. Ask your agent a question.");
});
