// Resolve a published full-head release before creating a billable Runtime Session.
export const styles = Object.freeze(['C', 'M', 'J']);
export const emotions = Object.freeze(['Neutral', 'Amazement', 'Anger', 'Cheekiness', 'Disgust', 'Fear', 'Grief', 'Joy', 'Out-of-breath', 'Pain', 'Sadness']);

export function controls({ style = 'C', emotion = 'Neutral', strength = 1 } = {}) {
  if (!styles.includes(style) || !emotions.includes(emotion) || !Number.isFinite(strength) || strength < 0 || strength > 1) {
    throw new Error('Invalid avatar style, emotion or strength');
  }
  return { style, emotion, strength };
}

export function resourceDirectory(value) {
  let url;
  try { url = new URL(value); } catch {}
  const local = url?.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (typeof value !== 'string' || !/^https?:\/\/[^/?#@]+(?:\/.*)?$/i.test(value)
      || !url || !url.hostname || url.port === '0' || (!local && url.protocol !== 'https:')
      || /[?#\\\s]/.test(value) || url.username || url.password || !value.endsWith('/')) {
    throw new Error('Set KASAMILA_RESOURCE_BASE_URL to an HTTPS directory URL ending in /');
  }
  return url.href;
}

// Keep feature floors numeric so 3.0.10 and later patches also require the speech clock.
export function v8Patch(version) {
  const match = /^3\.0\.(0|[1-9][0-9]*)$/.exec(version);
  return match ? Number(match[1]) : -1;
}

export function selectV8Client(registry, versionPin, preload) {
  const version = versionPin || '3.1.7';
  const release = registry.releases?.[version];
  const required = ['geometry-v8', 'protected-runtime-v1', 'license-grant-v1'];
  const head = ['3.1.0','3.1.1','3.1.2','3.1.3','3.1.4','3.1.5','3.1.6','3.1.7','3.1.8','3.1.9'].includes(version);
  const patch = head ? 17 : v8Patch(version);
  if (head) required.push('v85-whole-head-v1');
  if (head && version !== '3.1.0') required.push('v85-eye-control-v1', 'v85-public-poses-v1');
  if (['3.1.2','3.1.3','3.1.4','3.1.5','3.1.6','3.1.7','3.1.8','3.1.9'].includes(version)) required.push('v85-idle-motion-v1');
  if (['3.1.3','3.1.4','3.1.5','3.1.6','3.1.7','3.1.8','3.1.9'].includes(version)) required.push('v85-idle-expression-v1');
  if (['3.1.8','3.1.9'].includes(version)) required.push('v85-managed-media-v1');
  if (version === '3.1.9') required.push('v85-windowed-media-v1');
  if (patch >= 3) required.push('v8-speech-clock-v1');
  if (patch >= 4) required.push('v8-continuous-source-v1');
  if (patch >= 5) required.push('v8-playback-health-v1');
  if (patch >= 12) required.push('v8-a2f-model-v1');
  if (preload !== undefined) {
    if (!['poster', 'speech'].includes(preload)) throw new Error('Invalid V8 preload mode');
    required.push('v8-preload-v1');
  }
  if (release?.status !== 'supported' || release.protocol !== 'kasamila-runtime-v1'
      || release.geometry_contract !== 'kasamila-native-v8' || !Array.isArray(release.capabilities)
      || !required.every(capability => release.capabilities.includes(capability))) {
    throw new Error('The requested V8 SDK is unavailable; no session was created');
  }
  return { sdk_version: version, protocol: release.protocol, geometry_contract: release.geometry_contract,
    update_policy: 'pinned', required_capabilities: required };
}

export async function v8SessionOptions(apiBase, options = {}, fetcher = fetch, versionPin) {
  const response = await fetcher(new URL('/api/v1/runtime/releases', apiBase), {signal: AbortSignal.timeout(15000)});
  const body = await response.json();
  if (!response.ok) throw new Error('Runtime release registry is unavailable');
  const client = selectV8Client(body.data || body, versionPin, options.v8Preload);
  const models = client.required_capabilities.includes('v8-a2f-model-v1');
  const model = options.v8Model ?? 'flash';
  if (!['flash', 'pro'].includes(model) || (!models && options.v8Model != null)) {
    throw new Error('Use flash or pro with a supported SDK starting at 3.0.12');
  }
  const extra = {};
  const { eyeMode, blinkMode, v85Pose } = options;
  if (eyeMode != null || blinkMode != null) {
    if (!client.required_capabilities.includes('v85-eye-control-v1') ||
        !['a2f','template'].includes(eyeMode ?? 'a2f') || !['auto','native'].includes(blinkMode ?? 'auto')) {
      throw Error('Invalid or unsupported eye controls');
    }
    extra.v85_eyes = {mode: eyeMode ?? 'a2f', blink: blinkMode ?? 'auto'};
  }
  if (v85Pose != null) {
    if (!client.required_capabilities.includes('v85-public-poses-v1') ||
        typeof v85Pose !== 'string' || !/^[0-9]{3}-[0-9]{3}$/.test(v85Pose)) {
      throw Error('Invalid or unsupported public pose');
    }
    extra.v85_pose = v85Pose;
  }
  return { client, ...extra, v8_controls: controls(options), ...(models ? {v8_model: model} : {}),
    ...(options.v8Preload !== undefined ? {v8_preload: options.v8Preload} : {}) };
}
