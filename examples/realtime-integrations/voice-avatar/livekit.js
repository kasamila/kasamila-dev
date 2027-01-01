import {Room, RoomEvent} from "livekit-client";
import {attachKasamilaAvatar} from "../livekit/packages/kasamila-livekit/src/index.js";
import {demo, join} from "./ui.js";

demo("LiveKit", async ({options, add}) => {
  const {url, token} = await join(options.signal);
  const room = new Room();
  await add(() => room.disconnect());
  await room.connect(url, token);
  if (options.signal.aborted) return room.disconnect();
  const handle = await attachKasamilaAvatar({room, RoomEvent, ...options});
  await add(handle.close);
  // No RoomAudioRenderer or second track.attach().
  await room.localParticipant.setMicrophoneEnabled(true);
});
