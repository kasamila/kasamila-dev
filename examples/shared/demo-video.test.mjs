import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.localStorage={getItem:()=>null};
globalThis.document={
 createElement:()=>({style:{},append(){},remove(){}}),
 addEventListener(){},removeEventListener(){},
};
let notify;
globalThis.MutationObserver=class {
 constructor(callback){notify=callback;}
 observe(){}
 disconnect(){notify=null;}
};
const {DemoVideo}=await import('../realtime-chat/public/demo-video.js');
function fixture(){
 const events=[],stage={append(){},dataset:{}};
 const demo=new DemoVideo(stage,'poster',{onState:value=>events.push(value),onFailure:()=>events.push('failed')});
 return {demo,events,stage};
}
function native(){
 const frame={};
 return {native:{},manifest:{runtime:{hosted:{}}},shadowRoot:{
  querySelector:selector=>selector==='iframe'?frame:null,contains:node=>node===frame,
 },get video(){throw Error('The idle V7 video must not be used');}};
}

test('a ready native frame opens the demo and loss of the frame stops it',async()=>{
 const {demo,events,stage}=fixture(),element=native();
 await demo.wait(element);demo.resume();
 assert.deepEqual(events,[true]);assert.equal(stage.dataset.demoVideoState,'ready');
 assert.equal(demo.cover.hidden,true);assert.equal(demo.poll,undefined);
 notify();assert.deepEqual(events,[true]);
 element.shadowRoot.contains=()=>false;notify();
 assert.deepEqual(events,[true,'failed']);assert.equal(notify,null);
});
test('a missing native frame cannot pass, and a cancelled start stays closed',async()=>{
 const {demo,events}=fixture(),element=native();element.shadowRoot.querySelector=()=>null;
 await assert.rejects(demo.wait(element),/native frame/);
 assert.deepEqual(events,['failed']);
 const second=fixture();second.demo.close();
 await assert.rejects(second.demo.wait(native()),{name:'AbortError'});
 assert.deepEqual(second.events,[]);
});
test('a legacy player still needs two decoded frames',async()=>{
 const {demo,events}=fixture();
 const video={play(){},addEventListener(){},removeEventListener(){},
  readyState:2,currentTime:0,videoWidth:720,videoHeight:1280};
 try{
  const p=demo.wait({video});
  video.currentTime=1;demo.check();assert.deepEqual(events,[]);
  video.currentTime=2;demo.check();await p;assert.deepEqual(events,[true]);
 }finally{demo.close();}
});
