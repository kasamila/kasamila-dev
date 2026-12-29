// Mono 16 kHz PCM in real-time 40 ms packets. Box-filter resampling preserves
// fractional input/output positions across callbacks (including 44.1 kHz).
class Capture extends AudioWorkletProcessor {
  constructor(){
    super();this.route=0;this.reset();
    this.port.onmessage=({data})=>{
      if(!Number.isSafeInteger(data?.route)||data.route<0||data.route===this.route)return;
      // Switch both paths at the same render quantum. A partial packet
      // containing already-audible samples must never be played again.
      this.route=data.route;this.reset();
    };
  }
  reset(){this.sum=0;this.weight=0;this.packet=new Int16Array(640);this.offset=0;}
  process(inputs, outputs){
    const channels=inputs[0]||[],out=outputs[0];
    for(let i=0;i<out.length;i++){
      if(this.route||!channels.length)out[i].fill(0);
      else out[i].set(channels[i]||channels[0]);
    }
    // Continue the inference clock through quiet gaps, including the end
    // of a reply when a captured tab stops supplying input buffers.
    if(!channels.length&&!this.route)return true;
    const ratio=sampleRate/16000;
    for(let index=0;index<out[0].length;index++){
      let value=0;for(const channel of channels)value+=(channel[index]||0)/channels.length;
      let remaining=1;
      while(remaining>1e-8){
        const used=Math.min(remaining,ratio-this.weight);this.sum+=value*used;this.weight+=used;remaining-=used;
        if(this.weight>=ratio-1e-8){
          this.packet[this.offset++]=Math.round(Math.max(-1,Math.min(1,this.sum/ratio))*32767);
          this.sum=0;this.weight=0;
          if(this.offset===640){this.port.postMessage({route:this.route,pcm:this.packet.buffer},[this.packet.buffer]);this.packet=new Int16Array(640);this.offset=0;}
        }
      }
    }
    return true;
  }
}
registerProcessor('companion-capture',Capture);
