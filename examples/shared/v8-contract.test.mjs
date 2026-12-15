import { test } from 'node:test';
import assert from 'node:assert/strict';
import { controls, selectV8Client, resourceDirectory } from './v8-contract.mjs';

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

test('V8 defaults to the published pin while V7 stays stable', () => {
  const release = { status: 'supported', protocol: 'kasamila-runtime-v1', geometry_contract: 'kasamila-native-v8',
    capabilities: ['geometry-v8', 'protected-runtime-v1', 'license-grant-v1'] };
  const registry = {stable: '2.1.0', default: '2.1.0', releases: {'3.0.1':release, '3.0.0':release}};
  assert.equal(selectV8Client(registry).sdk_version, '3.0.1');
  assert.equal(selectV8Client(registry, '3.0.0').sdk_version, '3.0.0');
  assert.throws(() => selectV8Client(registry,'2.1.0'), /no session/);
  release.geometry_contract = 'legacy';
  assert.throws(() => selectV8Client(registry), /no session/);
});

test('the browser receives only an HTTPS directory or a local test origin', () => {
  for (const url of ['https://cdn.example/v8/', 'http://127.0.0.1:5173/v8/', 'http://[::1]:5173/'])
    assert.equal(resourceDirectory(url), url);
  for (const url of [undefined, null, '', 'https://cdn.example/asset', 'http://cdn.example/', 'https://user@cdn.example/',
                    'https://cdn.example/?x=1/', 'https://cdn.example/#key/', 'https://cdn.example:99999/'])
    assert.throws(() => resourceDirectory(url), /KASAMILA_RESOURCE_BASE_URL/);
});
