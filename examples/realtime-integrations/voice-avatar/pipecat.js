import {PipecatClient, RTVIEvent} from "@pipecat-ai/client-js";
import {SmallWebRTCTransport, WavMediaManager} from "@pipecat-ai/small-webrtc-transport";
import {DailyTransport} from "@pipecat-ai/daily-transport";
import {attachPipecatAvatar} from "../pipecat/packages/kasamila-pipecat/src/index.js";
import {demo} from "./ui.js";

demo("Pipecat", async ({options, add, transport}) => {
  const daily = transport === "daily";
  const client = new PipecatClient({
    transport: daily ? new DailyTransport() : new SmallWebRTCTransport({mediaManager: new WavMediaManager(480)}),
    enableMic:true, enableCam:false,
  });
  await add(() => client.disconnect());
  const avatar = await attachPipecatAvatar({client, RTVIEvent, transport, ...options});
  await add(avatar.close);
  const requestData = daily ? {transport:"daily", createDailyRoom:true} : {transport:"webrtc"};
  await client.startBotAndConnect({endpoint:location.origin + "/start", requestData});
  if (options.signal.aborted) await client.disconnect();
});
