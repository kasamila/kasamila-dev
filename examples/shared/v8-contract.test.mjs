import { test } from 'node:test';
import assert from 'node:assert/strict';
import { controls, selectV8Client } from './v8-contract.mjs';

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
