import {test} from "node:test";
import assert from "node:assert/strict";
import {attachRuntime} from "../runtime.js";
import {fixture,tick} from "./fixture.mjs";
import {agentOutput} from "../../elevenlabs/audio.mjs";

test("wrong manifest closes before reading a track", async () => {
  const {options,player,log}=fixture();
  player.manifest.avatar.avatar_id="other";
  await assert.rejects(attachRuntime(options),/manifest/);
  assert.deepEqual(log,["destroy"]);
});
test("clock expiry ends a session exactly once",async()=>{
  const {options,player,log}=fixture();
  const error=new Promise(resolve=>{options.onError=resolve;});
  player.prepareSpeech=async()=>({state:"ready",expires_at:new Date(Date.now()+25).toISOString()});
  const handle=await attachRuntime(options);
  assert.match((await error).message,/expired/);
  await handle.close();
  assert.deepEqual(log,["destroy"]);
});
test("cancel during load revokes a late response at the fixed origin",async t=>{
  const {options,log}=fixture();
  const cancel=new AbortController();
  t.mock.method(globalThis,"fetch",async(url,init)=>{
    log.push([url,init.headers.Authorization]); return new Response();
  });
  const pending=attachRuntime({...options,signal:cancel.signal});cancel.abort();
  await assert.rejects(pending,{name:"AbortError"});
  assert.deepEqual(log,[["https://www.kasamila.com/api/v1/runtime/sessions/end","Bearer test"]]);
});
test("barge-in invalidates queued audio, PCM16 keeps its sample rate and uses one speaker",async()=>{
  const calls=[],errors=[];
  const bridge=agentOutput({
    async setPcmStream(stream,options) {
      const reader=stream.getReader();
      calls.push([options,[...(await reader.read()).value]]);
    },
    stop(){calls.push("stop");},
  },e=>errors.push(e.message));
  const c=bridge.callbacks;
  c.onConversationCreated({setVolume:({volume})=>calls.push(volume)});
  c.onConversationMetadata({agent_output_audio_format:"pcm_24000"});
  c.onAudio("AAE="); c.onInterruption(); c.onAudio("AQD//w==");
  await tick();await bridge.close();c.onAudio("AAE=");
  assert.deepEqual(errors,[]);
  assert.deepEqual(calls,[0,"stop",[{mode:"pcm_stream",sampleRate:24000,playback:true},[1,-1]],"stop"]);
});
test("reject compressed, unnegotiated or partial audio",async()=>{
  const errors=[];
  const {callbacks:c,close}=agentOutput({},err=>errors.push(err));
  c.onAudio("AAE=");c.onConversationMetadata({agent_output_audio_format:"ulaw_8000"});
  c.onConversationMetadata({agent_output_audio_format:"pcm_16000"});c.onAudio("AQ==");
  assert.equal(errors.length,3);
  await close();
});
