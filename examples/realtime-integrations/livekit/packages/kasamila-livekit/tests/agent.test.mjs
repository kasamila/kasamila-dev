import {test} from "node:test";
import assert from "node:assert/strict";
import {findKasamilaAgent, attachKasamilaAvatar} from "../src/index.js";
import {fixture, track, tick} from "../../../../voice-avatar/tests/fixture.mjs";

const RoomEvent = {TrackSubscribed:"new",TrackUnsubscribed:"gone",Disconnected:"bye",
  ParticipantAttributesChanged:"change",Reconnected:"again"};
function agent(identity, isAgent = true) {
  return {identity,isAgent,attributes:{"kasamila.enabled":"1","kasamila.render":"browser"},
    trackPublications:new Map()};
}
test("ignore visitor impersonation, worker and ambiguous agents", () => {
  const human = agent("user",false), a = agent("a"), b = agent("b");
  const room = {remoteParticipants:new Map([["user",human],["a",a],["b",b]])};
  assert.equal(findKasamilaAgent(room),null);
  assert.equal(findKasamilaAgent(room,{agentIdentity:"user"}),null);
  assert.equal(findKasamilaAgent(room,{agentIdentity:"b"}),b);
  a.attributes["lk.publish_on_behalf"]="other";
  assert.equal(findKasamilaAgent(room),b);
  b.attributes["kasamila.avatar_id"]="other";
  assert.equal(findKasamilaAgent(room,{avatarId:"100000000001"}),null);
});
test("late agent, reconnect, unsubscribe, replacement and disconnect", async t => {
  const {events:room,log,options}=fixture(), a=agent("agent");
  room.remoteParticipants = new Map([["user",agent("user",false)]]);
  const handle=await attachKasamilaAvatar({room,RoomEvent,...options});
  t.after(handle.close);
  const original=track(), next=track();
  const remote={kind:"audio",mediaStreamTrack:original};
  a.trackPublications.set("share",{source:"screen_share_audio",track:{kind:"audio",mediaStreamTrack:track()}});
  a.trackPublications.set("mic",{track:remote});
  room.remoteParticipants.set("agent",a);
  room.emit("change");room.emit("new",remote);room.emit("again");
  await tick();
  assert.deepEqual(log,[original]);
  room.emit("gone",remote);await tick();
  const replace={kind:"audio",mediaStreamTrack:next};
  a.trackPublications.set("mic",{track:replace});
  room.emit("new",replace); await tick();
  assert.equal(log[2],next);
  room.emit("bye"); await tick();
  await handle.close();
  assert.deepEqual(log,[original,"stop",next,"stop","destroy"]);
  assert.deepEqual(room.eventNames(),[]);
});
