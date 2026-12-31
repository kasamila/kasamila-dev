// Local HTTP fixture for the documented integration. No developer account or billed session.
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const example = fileURLToPath(new URL('../geometry-runtime-web/server.mjs', import.meta.url));
const listen = async server => {
  // Some Windows dynamic port ranges include ports rejected by fetch.
  for (let attempt = 0; ; attempt++) {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const port = server.address().port;
    try {
      await fetch('http://127.0.0.1:'+port+'/', {method:'HEAD', headers:{Connection:'close'}});
      return port;
    } catch (error) {
      await new Promise(resolve => server.close(resolve));
      if (error.cause?.message !== 'bad port' || attempt >= 8) throw error;
    }
  }
};
const release = {status:'supported', protocol:'kasamila-runtime-v1', geometry_contract:'kasamila-native-v8',
  capabilities:['geometry-v8','protected-runtime-v1','license-grant-v1']};

for (const {mode, version, pin = '', preload = '', isolated, title, managed = false, pending = false} of [
  {mode:'v8.5', version:'3.1.9', isolated:true, managed:true, pending:true, title:'An explicit server review uses only its session directory'},
  {mode:'v8.5', version:'3.1.9', isolated:true, managed:true, title:'An approved private role needs no developer media root'},
  {mode:'v8.5', version:'3.1.8', pin:'3.1.8', isolated:true, managed:true, title:'A managed session accepts a previous explicit pin'},
  {mode:'v8.5', version:'3.1.7', isolated:true, title:'Unpinned installs require the full-head contract before creating a session'},
  {mode:'v8', version:'3.0.17', pin:'3.0.17', isolated:true, title:'V8 prepares speech in an isolated document with V7 stable'},
  {mode:'v8', version:'3.0.17', preload:'poster', isolated:false, title:'V8 allows a poster-only start and explicit opt-out from isolation'},
  {mode:'v8', version:'3.0.11', pin:'3.0.11', isolated:true, title:'Explicit pins keep the speech clock with a two-digit patch'},
  {mode:'v8', version:'3.0.10', pin:'3.0.10', isolated:true, title:'3.0.10 checks speech and playback capabilities'},
  {mode:'v8', version:'3.0.9', pin:'3.0.9', isolated:true, title:'3.0.9 keeps the previous download contract'},
  {mode:'v8', version:'3.0.8', pin:'3.0.8', isolated:true, title:'3.0.8 keeps its playback recovery contract'},
  {mode:'v8', version:'3.0.7', pin:'3.0.7', isolated:true, title:'3.0.7 retains the previous adaptive player'},
  {mode:'v8', version:'3.0.6', pin:'3.0.6', isolated:true, title:'3.0.6 preserves face transport'},
  {mode:'v8', version:'3.0.5', pin:'3.0.5', isolated:true, title:'3.0.5 retains its playback health contract'},
  {mode:'v8', version:'3.0.4', pin:'3.0.4', isolated:true, title:'3.0.4 keeps continuous playback without the new health events'},
  {mode:'v8', version:'3.0.3', pin:'3.0.3', isolated:true, title:'3.0.3 keeps the speech clock without continuous playback'},
  {mode:'v8', version:'3.0.2', pin:'3.0.2', isolated:true, title:'3.0.2 keeps preload without a ready clock'},
  {mode:'v8', version:'3.0.1', pin:'3.0.1', isolated:true, title:'A previous V8 pin omits the new option'},
  {mode:'v7', version:'2.1.0', isolated:false, title:'V7 retains the descriptor and its own SDK without any V8 options'},
]) test(title, {timeout:30000}, async t => {
  const patch = mode === 'v8.5' ? 17 : mode === 'v8' ? Number(version.split('.')[2]) : -1;
  const preloadSupported = patch >= 2;
  const supported = {...release, capabilities:[...release.capabilities]};
  if (preloadSupported) supported.capabilities.push('v8-preload-v1');
  if (patch >= 3) supported.capabilities.push('v8-speech-clock-v1');
  if (patch >= 4) supported.capabilities.push('v8-continuous-source-v1');
  if (patch >= 5) supported.capabilities.push('v8-playback-health-v1');
  if (patch >= 12) supported.capabilities.push('v8-a2f-model-v1');
  if (mode === 'v8.5') supported.capabilities.push('v85-whole-head-v1', 'v85-eye-control-v1', 'v85-public-poses-v1',
    'v85-idle-motion-v1', 'v85-idle-expression-v1');
  if (managed) supported.capabilities.push('v85-managed-media-v1');
  if (version === '3.1.9') supported.capabilities.push('v85-windowed-media-v1');
  let published = true;
  const requests = [];
  const clock = patch >= 3 ? {
    state:'preparing', prepare_until:'2026-12-16T20:15:00Z', started_at:null, duration_seconds:120,
  } : undefined;
  const api = createServer(async (req,res) => {
    res.setHeader('Content-Type','application/json');
    if (req.url === '/api/v1/runtime/releases' && req.method === 'GET') {
      return res.end(JSON.stringify({data:{stable:'2.1.0', default:'2.1.0', releases:{
        '2.1.0':{status:'supported',capabilities:['geometry-v7']}, ...(published ? {[version]:supported} : {})
      }}}));
    }
    if (req.url !== '/api/v1/runtime/sessions' || req.method !== 'POST') {
      res.statusCode=404;
      return res.end('{}');
    }
    let body = '';
    for await(const part of req) body += part;
    requests.push({authorization:req.headers.authorization,body:JSON.parse(body)});
    res.end(JSON.stringify({data:{client_token:'local-session',sdk:{version},v8_clock:clock}}));
  });
  const apiBase = 'http://127.0.0.1:'+await listen(api);
  t.after(()=>api.close());
  const probe = createServer((req,res)=>res.end());
  const port = await listen(probe);
  await new Promise(resolve=>probe.close(resolve));
  const origin = 'http://127.0.0.1:'+port;
  let descriptor='';
  if (mode==='v7') {
    const directory=mkdtempSync(join(tmpdir(),'kasamila-web-sample-'));
    descriptor=join(directory,'media.json');
    writeFileSync(descriptor,JSON.stringify({delivery:'hls',timelineId:'local-timeline'}));
    t.after(()=>{unlinkSync(descriptor);rmdirSync(directory);});
  }
  const child = spawn(process.execPath, [example], {stdio:['ignore','pipe','pipe'], env:{
    ...process.env, PORT:String(port), APP_ORIGIN:origin, KASAMILA_API_BASE:apiBase,
    KASAMILA_RUNTIME_PIPELINE:mode==='v8.5' || pin ? '' : mode, KASAMILA_TEMPLATE_CODE:'001', KASAMILA_AVATAR_ID:'999000000001',
    KASAMILA_CANDIDATE_JOB_ID:pending ? 'trn_'+'b'.repeat(32) : '', KASAMILA_MANAGED_MEDIA:managed && !pending ? '1' : '0',
    KASAMILA_STYLE:'', KASAMILA_EMOTION:'', KASAMILA_SDK_VERSION:pin, KASAMILA_V8_PRELOAD:preload,
    KASAMILA_ISOLATE_WASM:preload==='poster'?'0':'', KASAMILA_API_KEY:'local-only-fixture',
    KASAMILA_RESOURCE_BASE_URL:origin+'/protected/', KASAMILA_MEDIA_DESCRIPTOR:descriptor, KASAMILA_OUTPUT_MODE:'transparent'
  }});
  let error='';
  child.stderr.on('data',b=>{error+=b;});
  t.after(()=>{if(child.exitCode===null)child.kill();});
  await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error(error || 'demo exited');})]);
  const document = await fetch(origin+'/');
  assert.equal(document.status,200);
  assert.equal(document.headers.get('cross-origin-opener-policy'),isolated?'same-origin':null);
  assert.equal(document.headers.get('cross-origin-embedder-policy'),isolated?'require-corp':null);
  await document.text();
  const token = ()=>fetch(origin+'/api/runtime-token',{method:'POST'});
  const result = await token();
  assert.equal(result.headers.get('cross-origin-embedder-policy'),null);
  const value = await result.json();
  assert.equal(result.status,200);
  assert.equal(value.sessionToken,'local-session');
  assert.deepEqual(value.v8Clock,clock);
  assert.equal(value.pipeline,mode);
  assert.equal(JSON.stringify(value).includes('local-only-fixture'),false);
  assert.equal(requests.length,1);
  if (mode==='v7') {
    assert.equal(value.resourceBaseUrl,null);
    assert.equal(value.templateMedia.timelineId,'local-timeline');
    assert.deepEqual(value.emotions,[]);
    assert.equal(requests[0].body.client.sdk_version,'2.1.0');
    assert.ok(!('v8_controls' in requests[0].body));
    assert.ok(!('v8_preload' in requests[0].body));
    return;
  }
  assert.equal(value.resourceBaseUrl,managed ? null : origin+'/protected/');
  assert.equal(value.templateMedia,null);
  assert.equal(value.emotions.length,11);
  assert.ok(value.emotions.includes('Anger'));
  const {authorization,body}=requests[0];
  assert.equal(authorization,'Bearer local-only-fixture');
  assert.equal(body.origin,origin);
  assert.equal(body.candidate_job_id,pending ? 'trn_'+'b'.repeat(32) : undefined);
  assert.equal(body.client.required_capabilities.includes('v85-managed-media-v1'),managed);
  assert.equal(body.client.required_capabilities.includes('v85-windowed-media-v1'),version==='3.1.9');
  assert.equal(body.output_mode,'transparent');
  assert.equal(body.client.sdk_version,version);
  assert.equal(body.client.required_capabilities.includes('v85-whole-head-v1'),mode==='v8.5');
  assert.equal(body.client.required_capabilities.includes('v8-continuous-source-v1'),patch >= 4);
  assert.equal(body.client.required_capabilities.includes('v8-playback-health-v1'),patch >= 5);
  assert.equal(body.client.required_capabilities.includes('v8-speech-clock-v1'),patch >= 3);
  assert.equal(body.v8_preload,preloadSupported?preload||'speech':undefined);
  assert.equal(body.client.required_capabilities.includes('v8-preload-v1'),preloadSupported);
  assert.equal(body.client.geometry_contract,'kasamila-native-v8');
  assert.equal(body.client.required_capabilities.includes('v8-a2f-model-v1'),patch >= 12);
  assert.equal(body.v8_model,patch >= 12 ? 'flash' : undefined);
  assert.deepEqual(body.v8_controls,{style:'C',emotion:'Neutral',strength:1});
  published=false;
  assert.notEqual((await token()).status,200);
  assert.equal(requests.length,1);
});
