import assert from 'node:assert/strict';
import test from 'node:test';

// Drive the shipped browser bundle with a local mock parent. No network or token needed.
test('Discord parent handshake, OAuth commands and forward-compatible scope parsing', {timeout: 4000}, async t => {
  const messages = [];
  const origin = 'https://discord.com';
  const parent = {postMessage: frame => messages.push(frame)};
  const window = new EventTarget();
  Object.assign(window, {
    parent,
    location: {origin: 'https://example.invalid', search: '?frame_id=f&instance_id=i&platform=desktop'}
  });
  globalThis.window = window;
  globalThis.document = {referrer: origin};
  t.after(() => {
    delete globalThis.document;
    delete globalThis.window;
  });
  const {DiscordSDK, patchUrlMappings} = await import('./portal/web/portal/discord-activity/discord-sdk.js');
  assert.equal(typeof patchUrlMappings, 'function');
  const sdk = new DiscordSDK('123', {disableConsoleLogOverride: true});
  const send = (payload, from = origin) => window.dispatchEvent(new MessageEvent('message', {
    origin: from, data: [1, payload]
  }));
  const [op, hello] = messages.shift();
  assert.equal(op, 0);
  assert.equal(hello.client_id, '123');
  const ready = sdk.ready();
  const frame = {cmd: 'DISPATCH', evt: 'READY', nonce: null,
    data: {v: 1, config: {api_endpoint: '//discord.com/api', environment: 'production'}}};
  send(frame, 'https://unrelated.invalid');
  assert.equal(sdk.isReady, false);
  send(frame);
  await ready;
  function reply(cmd, data, evt = null) {
    const [op, request] = messages.shift();
    assert.equal(op, 1);
    assert.equal(request.cmd, cmd);
    send({cmd, evt, nonce: request.nonce, data});
  }
  const code = sdk.commands.authorize({client_id: '123', response_type: 'code', scope: ['identify']});
  reply('AUTHORIZE', {code: 'test-code'});
  assert.equal((await code).code, 'test-code');
  const auth = sdk.commands.authenticate({access_token: 'fixture'});
  reply('AUTHENTICATE', {
    access_token: 'fixture', expires: '2030-01-01T00:00:00Z',
    user: {username: 'Example', discriminator: '0', id: '42', public_flags: 0},
    scopes: ['identify', 'future.scope'],
    application: {id: '123', name: 'Example', description: ''}
  });
  const profile = await auth;
  assert.equal(profile.user.id, '42');
  assert.deepEqual(profile.scopes, ['identify', -1]);
  const failure = sdk.commands.authenticate({access_token: 'invalid-fixture'});
  reply('AUTHENTICATE', {code: 4000, message: 'denied'}, 'ERROR');
  await assert.rejects(failure, err => err.code === 4000);
  sdk.close(1000, 'done');
});
