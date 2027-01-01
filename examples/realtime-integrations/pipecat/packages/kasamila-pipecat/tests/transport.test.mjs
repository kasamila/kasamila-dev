import {test} from "node:test";
import assert from "node:assert/strict";
import {attachPipecatAvatar} from "../src/index.js";
import {fixture, track, tick} from "../../../../voice-avatar/tests/fixture.mjs";

const RTVIEvent = {TrackStarted:"new",TrackStopped:"gone",BotReady:"ready",Connected:"hello",Disconnected:"bye"};
for (const transport of ["daily","webrtc"]) {
  test(transport+" filters local tracks, rebinds bot once and detaches",async t=>{
    const {events:client,log,options}=fixture();
    const mic=track(), first=track(), second=track();
    const tracks={local:{audio:mic}};
    client.tracks=()=>tracks;
    const handle=await attachPipecatAvatar({client,RTVIEvent,transport,...options});
    t.after(handle.close);
    client.emit("new",mic,{local:true});
    client.emit("new",mic);
    client.emit("new",track(),{local:false});
    await tick();assert.deepEqual(log,[]);
    if (transport==="daily") tracks.bot={audio:first};
    client.emit("new",first);client.emit("ready");await tick();
    assert.equal(log[0],first);
    if (transport==="daily") tracks.bot.audio=second;
    client.emit("new",second);client.emit("gone",first);await tick();
    assert.equal(log[2],second);
    client.emit("bye");await tick();
    assert.deepEqual(log,[first,"stop",second,"stop","destroy"]);
    assert.deepEqual(client.eventNames(),[]);
  });
}
test("SmallWebRTC captures a remote track during bootstrap",async t=>{
  const {events:client,log,options}=fixture(),audio=track();
  client.tracks=()=>({local:{}});
  const pending=attachPipecatAvatar({client,RTVIEvent,transport:"webrtc",...options});
  client.emit("new",audio);
  const h=await pending;t.after(h.close);await tick();
  assert.equal(log[0],audio);
  client.emit("gone",audio);await tick();
  assert.equal(log[1],"stop");
});
