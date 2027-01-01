import {test} from "node:test";
import assert from "node:assert/strict";
import {AvatarSession, KasamilaAPI} from "../src/index.js";

const avatarId = "100000000001", origin = "https://app.example.org";
test("mark and unmark the connected publisher without forwarding tokens", async () => {
  const attrs=[];
  const avatar=new AvatarSession({avatarId});
  await assert.rejects(avatar.start({},{}),/Connect/);
  await avatar.start({}, {localParticipant:{identity:"agent",setAttributes:a=>attrs.push(a)}});
  assert.equal(avatar.avatarIdentity,"agent");
  assert.deepEqual(attrs[0],{"kasamila.avatar_id":avatarId,"kasamila.template_code":"001",
    "kasamila.enabled":"1","kasamila.render":"browser"});
  await avatar.aclose();await avatar.aclose();
  assert.deepEqual(Object.values(attrs[1]),["","","",""]);
  assert.equal(attrs.length,2);
});
test("reject incompatible delivery and untrusted URLs before making requests",async t=>{
  const api=new KasamilaAPI({apiKey:"test"});
  const fetch=t.mock.method(globalThis,"fetch",()=>{throw Error("unexpected");});
  await assert.rejects(api.createSession({origin,avatarId,managedMedia:true,sdkVersion:"3.1.7"}));
  await assert.rejects(api.createSession({origin,avatarId,resourceBaseUrl:"https://user@host.invalid/"}));
  await assert.rejects(api.createSession({origin:origin+"/path",avatarId,managedMedia:true}));
  assert.throws(()=>new KasamilaAPI({apiBase:"https://example.org"}));
  assert.equal(fetch.mock.callCount(),0);
});
test("revoke a malformed session using the visitor origin and temporary token",async t=>{
  const api=new KasamilaAPI({apiKey:"server-only"});
  const capabilities=["geometry-v8","protected-runtime-v1","license-grant-v1","v85-whole-head-v1",
    "v85-eye-control-v1","v85-public-poses-v1","v85-idle-motion-v1","v85-idle-expression-v1",
    "v8-preload-v1","v8-speech-clock-v1","v8-continuous-source-v1","v8-playback-health-v1","v8-a2f-model-v1"];
  let end;
  t.mock.method(globalThis,"fetch",async(url,options)=>{
    if (url.endsWith("/releases")) return Response.json({data:{releases:{"3.1.7":{
      protocol:"kasamila-runtime-v1",geometry_contract:"kasamila-native-v8",status:"supported",capabilities}}}});
    if (url.endsWith("/sessions")) return Response.json({data:{client_token:"temporary"}});
    end={url,...options};return Response.json({data:{}});
  });
  await assert.rejects(api.createSession({avatarId,origin,managedMedia:false,resourceBaseUrl:"https://example.org/"}),/mismatch/);
  assert.ok(end.url.endsWith("/sessions/end"));
  assert.equal(end.headers.Origin,origin);
  assert.equal(end.headers.Authorization,"Bearer temporary");
});
