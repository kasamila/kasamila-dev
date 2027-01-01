import {EventEmitter} from "node:events";
import {setImmediate} from "node:timers/promises";

export const tick = () => setImmediate();
export const track = () => ({kind:"audio",readyState:"live"});
export function fixture() {
  const events = new EventEmitter();
  const log = [];
  const bootstrap = {
    apiBase:"https://www.kasamila.com", sessionToken:"test", sessionId:"test",
    sdk:{version:"3.1.7",update_policy:"pinned"}, resourceBaseUrl:"https://test.invalid/",
    managedMedia:false, avatarId:"100000000001",templateCode:"001",inputModes:["rtc"],
  };
  const player = {
    manifest:{session_id:"test",avatar:{avatar_id:bootstrap.avatarId},template:{template_code:"001"},
      runtime:{hosted:{whole_head:true}}},
    prepareSpeech:async () => ({state:"ready",expires_at:new Date(Date.now()+60000).toISOString()}),
    setMediaStreamTrack:async t => {log.push(t);},
    stop:async () => {log.push("stop");}, destroy:async () => {log.push("destroy");},
  };
  const options = {element:{},fetchBootstrap:async()=>bootstrap,
    loadKasamila:async()=>({version:bootstrap.sdk.version,create:async()=>player})};
  return {events, player, log, bootstrap, options};
}
