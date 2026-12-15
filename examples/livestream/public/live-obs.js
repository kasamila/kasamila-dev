import {drivePcm} from './examples/audio-bridge/bridge.mjs';
const params=new URLSearchParams(location.hash.slice(1));
const identity={room:params.get('room')||'',token:params.get('token')||'',controller:crypto.randomUUID().replaceAll('-','')};
const stage=document.querySelector('#obs-stage'),caption=document.querySelector('#obs-caption'),status=document.querySelector('#obs-status'),hold=document.querySelector('#obs-hold');
let player=null,bootstrap=null,source=null,after=0,done='',alive=true,expires=0,playing=false,polling=false,retryTimer=null,renewTimer=null,runtimeTask=null;
const speech=[];
async function post(path,body={}){const response=await fetch('/portal/apps/live/obs/'+path,{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({...identity,...body})});const value=await response.json();if(!response.ok)throw new Error(value.error?.code||'live_connection_failed');return value;}
async function release(){clearTimeout(renewTimer);source?.abort();source=null;const old=player;player=null;try{if(old)await old.destroy();else if(bootstrap)await fetch(new URL('/api/v1/runtime/sessions/end',bootstrap.api_base||location.origin),{method:'POST',keepalive:true,headers:{Authorization:'Bearer '+bootstrap.runtime.client_token}});}catch{}bootstrap=null;}
function scheduleRenewal(){clearTimeout(renewTimer);if(!alive)return;renewTimer=setTimeout(()=>{if(playing||speech.length){renewTimer=setTimeout(scheduleRenewal,1000);return;}void ensureRuntime().catch(error=>{status.hidden=false;status.textContent=error.message;renewTimer=setTimeout(scheduleRenewal,10000);});},Math.max(0,expires-Date.now()-60000));}
async function retainFrame(){if(!hold)return;const canvas=player?.native?null:stage.firstElementChild?.shadowRoot?.querySelector('canvas[part~="canvas"]');if(canvas?.width&&canvas.height){await new Promise(resolve=>{let frameId,timer;const copy=()=>{clearTimeout(timer);cancelAnimationFrame(frameId);try{hold.width=canvas.width;hold.height=canvas.height;hold.getContext('2d',{alpha:true}).drawImage(canvas,0,0);hold.hidden=false;}catch{}resolve();};frameId=requestAnimationFrame(copy);timer=setTimeout(copy,1000);});if(!hold.hidden)return;}if(!player?.captureStream)return;let stream=null,video=null,frame=null,timer=null;try{
 stream=player.captureStream(30);
 const timeout=()=>new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('frame_timeout')),1200);});
 if(globalThis.ImageCapture){try{frame=await Promise.race([new ImageCapture(stream.getVideoTracks()[0]).grabFrame(),timeout()]);}catch{}finally{clearTimeout(timer);}}
 if(!frame){video=document.createElement('video');video.muted=true;video.playsInline=true;video.srcObject=stream;const ready=new Promise((resolve,reject)=>{video.onloadeddata=resolve;video.onerror=reject;});await video.play();await Promise.race([ready,timeout()]);frame=video;}
 const width=video?video.videoWidth:frame.width,height=video?video.videoHeight:frame.height;if(!width||!height)return;
 hold.width=width;hold.height=height;hold.getContext('2d',{alpha:true}).drawImage(frame,0,0,width,height);hold.hidden=false;
 }catch{}finally{clearTimeout(timer);frame?.close?.();video?.pause();if(video)video.srcObject=null;stream?.getTracks().forEach(track=>track.stop());}}
// An empty acknowledgement keeps the OBS controller alive without starting
// chat or acknowledging any speech. The ordinary idle limit is 45 seconds.
async function render(value){
 bootstrap=value;
 const until=Date.parse(value.runtime.v8_clock?.prepare_until);
 let sending=false;
 const heartbeat=Number.isFinite(until)?setInterval(async()=>{
  if(!alive||sending||bootstrap!==value||Date.now()>=until)return;
  sending=true;
  try{await post('ack');}catch{/* The next heartbeat or poll can reconnect. */}
  finally{sending=false;}
 },15000):null;
 try{await openPlayer(value);}
 catch(error){if(bootstrap===value)await release();throw error;}
 finally{clearInterval(heartbeat);}
}
async function openPlayer(value){const deadline=Date.parse(value.runtime.expires_at)||Date.now()+value.duration*1000;const api=value.api_base||location.origin;const {loadKasamila}=await import(new URL('/sdk/bootstrap/1/loader.mjs',api).href);const Kasamila=await loadKasamila(value.runtime.sdk,api);if(!alive||bootstrap!==value){if(bootstrap===value)await release();return;}const element=document.createElement('kasamila-avatar');stage.replaceChildren(element);element.addEventListener('kasamila-error',()=>{if(runtimeTask||element!==stage.firstElementChild)return;status.textContent='Avatar unavailable';void shutdown();});const next=await Kasamila.create({element,v8Preload:'speech',sessionToken:value.runtime.client_token,templateMedia:value.template_media,providerPreview:!value.template_media});if(!alive||bootstrap!==value){await next.destroy();return;}
 player=next;
 const clock=await next.prepareSpeech?.();
 if(!alive||player!==next)return;
 expires=clock?Date.parse(clock.expires_at):deadline;await new Promise(resolve=>{let timer=setTimeout(resolve,1000);requestAnimationFrame(()=>requestAnimationFrame(()=>{clearTimeout(timer);resolve();}));});if(hold)hold.hidden=true;status.hidden=true;scheduleRenewal();}
async function ensureRuntime(requiredMs=60000){if(!alive)return;if(runtimeTask)return runtimeTask;if(player&&expires-Date.now()>requiredMs){scheduleRenewal();return;}runtimeTask=(async()=>{await retainFrame();await release();if(alive)await render(await post('runtime'));})();try{await runtimeTask;}finally{runtimeTask=null;}}
async function play(){if(playing||!speech.length||!alive)return;playing=true;const event=speech.shift();try{const durationMs=(event.audio||[]).reduce((total,chunk)=>total+atob(chunk.data).length/48,0);await ensureRuntime(Math.max(60000,durationMs+15000));caption.textContent=event.text;source=drivePcm(player,{sampleRate:24000,maxQueuedMs:10000,playback:true});for(const chunk of event.audio||[]){const bytes=Uint8Array.from(atob(chunk.data),letter=>letter.charCodeAt(0));const pcm=new Int16Array(bytes.buffer);for(let offset=0;offset<pcm.length;offset+=4800){source.push(pcm.subarray(offset,offset+4800));await new Promise(resolve=>setTimeout(resolve,Math.min(4800,pcm.length-offset)/24));}}source.close();await source.finished;source=null;await post('ack',{done:event.id});status.hidden=true;}catch(error){status.hidden=false;status.textContent=error.message;try{await post('ack',{done:event.id});}catch{}}finally{playing=false;if(speech.length)void play();}}
async function poll(){if(polling||!alive)return;polling=true;try{while(alive){const value=await post('events',{after,done});done='';for(const event of value.events){after=Math.max(after,event.seq);if(event.type==='speech'&&event.audio)speech.push(event);if(event.type==='status'&&event.code!=='live_running'){status.hidden=false;status.textContent=event.code;}}if(speech.length)void play();if(!playing&&!speech.length)void ensureRuntime().catch(error=>{status.hidden=false;status.textContent=error.message;});}}catch(error){status.hidden=false;status.textContent=error.message;await release();if(alive)retryTimer=setTimeout(()=>void connect(),error.message==='live_obs_in_use'?46000:5000);}finally{polling=false;}}
async function connect(){if(!alive)return;try{await release();speech.length=0;after=0;const value=await post('connect');document.body.style.background=value.background==='dark'?'#0b1921':'transparent';await render(value.runtime);if(!alive||!player)return;status.textContent='Connected · '+value.name;void poll();}catch(error){status.textContent=error.message;if(alive)retryTimer=setTimeout(()=>void connect(),error.message==='live_obs_in_use'?46000:10000);}}
async function shutdown(){if(!alive)return;alive=false;clearTimeout(retryTimer);clearTimeout(renewTimer);if(hold)hold.hidden=true;void fetch('/portal/apps/live/obs/release',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify(identity)}).catch(()=>{});await release();}
window.addEventListener('pagehide',()=>void shutdown());
if(identity.room&&identity.token)await connect();else status.textContent='Copy the OBS source URL from Admin → Livestream demos.';
