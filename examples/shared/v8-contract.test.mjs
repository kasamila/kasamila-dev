import { test } from 'node:test';
import assert from 'node:assert/strict';
import { controls, selectV8Client, resourceDirectory, v8SessionOptions } from './v8-contract.mjs';

test('V8 options use Claire and Neutral and do not accept legacy controls', () => {
  assert.deepEqual(controls(), { style: 'C', emotion: 'Neutral', strength: 1 });
  assert.throws(() => controls({ style: 'G' }));
  assert.throws(() => controls({ emotion: 'Ange' }));
});

test('V7 releases never become a silent V8 fallback', () => {
  assert.throws(() => selectV8Client({ stable: '2.1.0', releases: { '2.1.0': {
    status: 'supported', capabilities: ['geometry-v7', 'protected-runtime-v1', 'license-grant-v1'],
  } } }), /no session/);
});

test('explicit private pins keep their original capabilities', () => {
  const release = { status: 'supported', protocol: 'kasamila-runtime-v1', geometry_contract: 'kasamila-native-v8',
    capabilities: ['geometry-v8', 'protected-runtime-v1', 'license-grant-v1'] };
  const registry = {stable: '2.1.0', default: '2.1.0', releases: {'3.0.17':release, '3.0.16':release, '3.0.15':release, '3.0.14':release, '3.0.13':release, '3.0.12':release, '3.0.11':release, '3.0.10':release, '3.0.9':release, '3.0.8':release, '3.0.7':release, '3.0.6':release, '3.0.5':release, '3.0.4':release, '3.0.3':release, '3.0.2':release, '3.0.1':release, '3.0.0':release}};
  assert.throws(() => selectV8Client(registry, '3.0.17'), /no session/);
  assert.equal(selectV8Client(registry, '3.0.2').sdk_version, '3.0.2');
  release.capabilities.push('v8-speech-clock-v1');
  assert.equal(selectV8Client(registry, '3.0.3').sdk_version, '3.0.3');
  assert.throws(() => selectV8Client(registry, '3.0.17'), /no session/);
  release.capabilities.push('v8-continuous-source-v1');
  assert.equal(selectV8Client(registry, '3.0.4').sdk_version, '3.0.4');
  assert.throws(() => selectV8Client(registry, '3.0.17'), /no session/);
  for (const pin of ['3.0.8', '3.0.9', '3.0.10']) assert.throws(() => selectV8Client(registry, pin), /no session/);
  release.capabilities.push('v8-playback-health-v1');
  for (const pin of ['3.0.8', '3.0.9', '3.0.10']) {
    const client = selectV8Client(registry, pin);
    assert.equal(client.sdk_version, pin);
    assert.deepEqual(client.required_capabilities, selectV8Client(registry, '3.0.11').required_capabilities);
  }
  assert.throws(() => selectV8Client(registry, '3.0.17'), /no session/);
  release.capabilities.push('v8-a2f-model-v1');
  assert.equal(selectV8Client(registry, '3.0.17').sdk_version, '3.0.17');
  assert.equal(selectV8Client(registry, '3.0.16').sdk_version, '3.0.16');
  assert.equal(selectV8Client(registry, '3.0.15').sdk_version, '3.0.15');
  assert.equal(selectV8Client(registry, '3.0.14').sdk_version, '3.0.14');
  assert.equal(selectV8Client(registry, '3.0.13').sdk_version, '3.0.13');
  assert.equal(selectV8Client(registry, '3.0.12').sdk_version, '3.0.12');
  assert.ok(selectV8Client(registry, '3.0.17').required_capabilities.includes('v8-a2f-model-v1'));
  assert.equal(selectV8Client(registry, '3.0.7').sdk_version, '3.0.7');
  assert.equal(selectV8Client(registry, '3.0.6').sdk_version, '3.0.6');
  assert.equal(selectV8Client(registry, '3.0.5').sdk_version, '3.0.5');
  assert.ok(selectV8Client(registry, '3.0.17').required_capabilities.includes('v8-playback-health-v1'));
  assert.ok(selectV8Client(registry, '3.0.17').required_capabilities.includes('v8-continuous-source-v1'));
  assert.ok(selectV8Client(registry, '3.0.17').required_capabilities.includes('v8-speech-clock-v1'));
  assert.equal(selectV8Client(registry, '3.0.1').sdk_version, '3.0.1');
  assert.equal(selectV8Client(registry, '3.0.0').sdk_version, '3.0.0');
  assert.throws(() => selectV8Client(registry,'2.1.0'), /no session/);
  release.geometry_contract = 'legacy';
  assert.throws(() => selectV8Client(registry, '3.0.17'), /no session/);
});

test('the browser receives only an HTTPS directory or a local test origin', () => {
  for (const url of ['https://cdn.example/v8/', 'http://127.0.0.1:5173/v8/', 'http://[::1]:5173/'])
    assert.equal(resourceDirectory(url), url);
  for (const url of [undefined, null, '', 'https://cdn.example/asset', 'http://cdn.example/', 'https://user@cdn.example/',
                    'https://cdn.example/?x=1/', 'https://cdn.example/#key/', 'https://cdn.example:99999/'])
    assert.throws(() => resourceDirectory(url), /KASAMILA_RESOURCE_BASE_URL/);
});

test('an explicit preload mode requires compatible server and SDK capabilities', async () => {
  const release = {status: 'supported', protocol: 'kasamila-runtime-v1', geometry_contract: 'kasamila-native-v8',
    capabilities: ['geometry-v8', 'protected-runtime-v1', 'license-grant-v1']};
  release.capabilities.push('v8-speech-clock-v1');
  release.capabilities.push('v8-continuous-source-v1');
  release.capabilities.push('v8-playback-health-v1');
  release.capabilities.push('v8-a2f-model-v1');
  const registry = {releases: {'3.0.17': release, '3.0.16': release, '3.0.15': release, '3.0.14': release, '3.0.13': release, '3.0.12': release, '3.0.11': release}};
  const fetcher = async () => ({ok: true, json: async () => ({data: registry})});
  const create = options => v8SessionOptions('https://api.example', options, fetcher, '3.0.17');
  assert.equal('v8_preload' in await create({}), false);
  assert.equal((await create({})).v8_model, 'flash');
  assert.equal((await create({v8Model: 'pro'})).v8_model, 'pro');
  await assert.rejects(create({v8Model: 'custom'}), /flash or pro/);
  await assert.rejects(v8SessionOptions('https://api.example', {v8Model:'pro'}, fetcher, '3.0.11'), /flash or pro/);
  assert.ok(!('v8_model' in await v8SessionOptions('https://api.example', {}, fetcher, '3.0.11')));
  await assert.rejects(create({v8Preload: 'speech'}), /no session/);
  release.capabilities.push('v8-preload-v1');
  for (const v8Preload of ['poster', 'speech']) {
    const options = await create({v8Preload, style: 'M', emotion: 'Anger'});
    assert.equal(options.v8_preload, v8Preload);
    assert.ok(options.client.required_capabilities.includes('v8-preload-v1'));
    assert.equal(options.v8_controls.emotion, 'Anger');
  }
  await assert.rejects(create({v8Preload: 'all'}), /Invalid V8 preload/);
});

test('Full head requires the 3.1.0 capability, including both speech models', () => {
  const release={status:'supported',protocol:'kasamila-runtime-v1',geometry_contract:'kasamila-native-v8',
    capabilities:['geometry-v8','protected-runtime-v1','license-grant-v1','v8-speech-clock-v1',
      'v8-continuous-source-v1','v8-playback-health-v1','v8-a2f-model-v1']};
  const registry={releases:{'3.1.0':release}};
  assert.throws(()=>selectV8Client(registry,'3.1.0'));
  release.capabilities.push('v85-whole-head-v1');
  assert.equal(selectV8Client(registry,'3.1.0').sdk_version,'3.1.0');
});

test('3.1.1 pins both head controls without changing earlier contracts', async () => {
  const release={status:'supported',protocol:'kasamila-runtime-v1',geometry_contract:'kasamila-native-v8',
    capabilities:['geometry-v8','protected-runtime-v1','license-grant-v1','v8-speech-clock-v1',
      'v8-continuous-source-v1','v8-playback-health-v1','v8-a2f-model-v1','v85-whole-head-v1']};
  const registry={releases:{'3.1.0':release,'3.1.1':release,'3.1.2':release,'3.1.3':release,'3.1.4':release,'3.1.5':release,'3.1.6':release,'3.1.7':release}};
  const create=(opts,version='3.1.1')=>v8SessionOptions('https://example.com',opts,
    async()=>({ok:true,json:async()=>({data:registry})}),version);
  await assert.rejects(create({}),/unavailable/);
  release.capabilities.push('v85-eye-control-v1');
  await assert.rejects(create({}),/unavailable/);
  release.capabilities.push('v85-public-poses-v1');
  const body=await create({v85Pose:'056-002',eyeMode:'a2f',blinkMode:'native'});
  assert.deepEqual(body.v85_eyes,{mode:'a2f',blink:'native'});
  assert.equal(body.v85_pose,'056-002');
  assert.equal(body.client.sdk_version,'3.1.1');
  assert.ok(!body.client.required_capabilities.includes('v85-idle-motion-v1'));
  await assert.rejects(create({},'3.1.2'),/unavailable/);
  release.capabilities.push('v85-idle-motion-v1');
  const current=await create({eyeMode:'template',v85Pose:'041-001'},'3.1.2');
  assert.ok(current.client.required_capabilities.includes('v85-idle-motion-v1'));
  assert.ok(!current.client.required_capabilities.includes('v85-idle-expression-v1'));
  await assert.rejects(create({},'3.1.3'),/unavailable/);
  await assert.rejects(create({},'3.1.4'),/unavailable/);
  await assert.rejects(create({},'3.1.5'),/unavailable/);
  await assert.rejects(create({},'3.1.6'),/unavailable/);
  await assert.rejects(create({},'3.1.7'),/unavailable/);
  release.capabilities.push('v85-idle-expression-v1');
  const expressive=await create({},'3.1.3');
  assert.ok(expressive.client.required_capabilities.includes('v85-idle-expression-v1'));
  assert.equal(expressive.v8_controls.emotion,'Neutral');
  const playback=await create({},'3.1.4');
  assert.equal(playback.client.sdk_version,'3.1.4');
  assert.deepEqual(playback.client.required_capabilities,expressive.client.required_capabilities);
  assert.deepEqual(playback.v8_controls,expressive.v8_controls);
  const mobile=await create({},'3.1.5');
  assert.equal(mobile.client.sdk_version,'3.1.5');
  assert.deepEqual(mobile.client.required_capabilities,playback.client.required_capabilities);
  assert.deepEqual(mobile.v8_controls,playback.v8_controls);
  const recovery=await create({},'3.1.6');
  assert.equal(recovery.client.sdk_version,'3.1.6');
  assert.deepEqual(recovery.client.required_capabilities,mobile.client.required_capabilities);
  assert.deepEqual(recovery.v8_controls,mobile.v8_controls);
  const transfer=await create({},'3.1.7');
  assert.deepEqual(selectV8Client(registry),selectV8Client(registry,'3.1.7'));
  assert.deepEqual(await create({},''),transfer);
  assert.equal(transfer.client.sdk_version,'3.1.7');
  assert.deepEqual(transfer.client.required_capabilities,recovery.client.required_capabilities);
  assert.deepEqual(transfer.v8_controls,recovery.v8_controls);
  const friendly=await create({emotion:'Joy',strength:0.55},'3.1.7');
  assert.deepEqual(friendly.v8_controls,{style:'C',emotion:'Joy',strength:0.55});
  assert.equal(current.v85_eyes.mode,'template');
  assert.equal(current.v85_pose,'041-001');
  assert.equal((await create({eyeMode:'template'})).v85_eyes.blink,'auto');
  assert.equal('v85_pose' in await create({}),false);
  for(const bad of [{blinkMode:'force'},{eyeMode:'pose'},{v85Pose:'../041-001'},{v85Pose:[42]}]){
    await assert.rejects(create(bad),/unsupported/);
  }
  await assert.rejects(create({eyeMode:'a2f'},'3.1.0'),/unsupported/);
  await assert.rejects(create({v85Pose:'041-001'},'3.1.0'),/unsupported/);
  assert.equal('v85_eyes' in await create({},'3.1.0'),false);
});
