let stream, context, input, tap, stopping = false, generation = 0;
const port = chrome.runtime.connect({name:'capture'});
const heartbeat=setInterval(()=>{try{port.postMessage({type:'tick'});}catch{clearInterval(heartbeat);void stop();}},10000);
async function stop() {
  generation++; stopping = true;
  stream?.getTracks().forEach(track=>track.stop()); stream=null;
  input?.disconnect();tap?.disconnect();input=tap=null;
  const old=context;context=null;try{await old?.close();}catch{}
  stopping = false;
}
port.onMessage.addListener(message=>{
  if(message.type==='stop')void stop();
  if(message.type==='route')tap?.port.postMessage({route:message.route});
});
port.onDisconnect.addListener(()=>void stop());
chrome.runtime.onMessage.addListener((message, sender, respond)=>{
  if(sender.id!==chrome.runtime.id||message.target!=='capture'||message.type!=='start')return;
  void (async()=>{
    await stop();const attempt=generation;
    let stage='capture';
    try {
      const acquired=await navigator.mediaDevices.getUserMedia({audio:{mandatory:{chromeMediaSource:'tab',chromeMediaSourceId:message.streamId}},video:false});
      if(attempt!==generation){acquired.getTracks().forEach(track=>track.stop());respond({ok:false});return;}
      stage='audio-context';stream=acquired;context=new AudioContext();await context.resume();
      await context.audioWorklet.addModule('capture-worklet.js');
      if(attempt!==generation){respond({ok:false});return;}
      input=context.createMediaStreamSource(stream);
      tap=new AudioWorkletNode(context,'companion-capture',{outputChannelCount:[2]});
      // The worklet passes through the tab until an audible avatar owns
      // the clock. No parallel connection to the speakers is allowed.
      input.connect(tap);tap.connect(context.destination);
      tap.port.onmessage=({data})=>{
        if(attempt!==generation)return;
        try{port.postMessage({type:'pcm',route:data.route,samples:Array.from(new Int16Array(data.pcm))});}
        catch{void stop();}
      };
      tap.onprocessorerror=()=>{if(attempt===generation){void stop();port.postMessage({type:'stopped'});}};
      for(const track of stream.getTracks())track.onended=()=>{if(!stopping){void stop();port.postMessage({type:'stopped'});}};
      respond({ok:true});
    }catch(error){await stop();respond({ok:false,reason:error.name==='NotAllowedError'?'permission':error.name==='NotReadableError'?'in-use':stage});}
  })();
  return true;
});
