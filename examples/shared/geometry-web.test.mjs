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
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server.address().port;
};
const release = {status:'supported', protocol:'kasamila-runtime-v1', geometry_contract:'kasamila-native-v8',
  capabilities:['geometry-v8','protected-runtime-v1','license-grant-v1']};

for (const mode of ['v8','v7']) test(mode === 'v8' ?
  'V8 pins a supported SDK before creating a session, even with V7 stable' :
  'V7 retains the descriptor and its own SDK without any V8 options', {timeout:30000}, async t => {
  let published = true;
  const requests = [];
  const api = createServer(async (req,res) => {
    res.setHeader('Content-Type','application/json');
    if (req.url === '/api/v1/runtime/releases' && req.method === 'GET') {
      return res.end(JSON.stringify({data:{stable:'2.1.0', default:'2.1.0', releases:{
        '2.1.0':{status:'supported',capabilities:['geometry-v7']}, ...(published ? {'3.0.2':release} : {})
      }}}));
    }
    if (req.url !== '/api/v1/runtime/sessions' || req.method !== 'POST') {
      res.statusCode=404;
      return res.end('{}');
    }
    let body = '';
    for await(const part of req) body += part;
    requests.push({authorization:req.headers.authorization,body:JSON.parse(body)});
    res.end(JSON.stringify({data:{client_token:'local-session',sdk:{version:mode==='v8'?'3.0.2':'2.1.0'}}}));
  });
  const apiBase = 'http://127.0.0.1:'+await listen(api);
  t.after(()=>api.close());
  const probe = createServer();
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
    KASAMILA_RUNTIME_PIPELINE:mode==='v8'?'':'v7', KASAMILA_TEMPLATE_CODE:'001', KASAMILA_AVATAR_ID:'999000000001',
    KASAMILA_STYLE:'', KASAMILA_EMOTION:'', KASAMILA_SDK_VERSION:'', KASAMILA_API_KEY:'local-only-fixture',
    KASAMILA_RESOURCE_BASE_URL:origin+'/protected/', KASAMILA_MEDIA_DESCRIPTOR:descriptor, KASAMILA_OUTPUT_MODE:'transparent'
  }});
  let error='';
  child.stderr.on('data',b=>{error+=b;});
  t.after(()=>{if(child.exitCode===null)child.kill();});
  await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error(error || 'demo exited');})]);
  const token = ()=>fetch(origin+'/api/runtime-token',{method:'POST'});
  const result = await token();
  const value = await result.json();
  assert.equal(result.status,200);
  assert.equal(value.sessionToken,'local-session');
  assert.equal(value.pipeline,mode);
  assert.equal(JSON.stringify(value).includes('local-only-fixture'),false);
  assert.equal(requests.length,1);
  if (mode==='v7') {
    assert.equal(value.resourceBaseUrl,null);
    assert.equal(value.templateMedia.timelineId,'local-timeline');
    assert.deepEqual(value.emotions,[]);
    assert.equal(requests[0].body.client.sdk_version,'2.1.0');
    assert.ok(!('v8_controls' in requests[0].body));
    return;
  }
  assert.equal(value.resourceBaseUrl,origin+'/protected/');
  assert.equal(value.templateMedia,null);
  assert.equal(value.emotions.length,11);
  assert.ok(value.emotions.includes('Anger'));
  const {authorization,body}=requests[0];
  assert.equal(authorization,'Bearer local-only-fixture');
  assert.equal(body.origin,origin);
  assert.equal(body.output_mode,'transparent');
  assert.equal(body.client.sdk_version,'3.0.2');
  assert.equal(body.client.geometry_contract,'kasamila-native-v8');
  assert.deepEqual(body.v8_controls,{style:'C',emotion:'Neutral',strength:1});
  published=false;
  assert.notEqual((await token()).status,200);
  assert.equal(requests.length,1);
});
