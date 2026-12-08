// Resolve a published V8 release before creating a billable Runtime Session.
export const styles = Object.freeze(['C', 'M', 'J']);
export const emotions = Object.freeze(['Neutral', 'Amazement', 'Anger', 'Cheekiness', 'Disgust', 'Fear', 'Grief', 'Joy', 'Out-of-breath', 'Pain', 'Sadness']);

export function controls({ style = 'C', emotion = 'Neutral', strength = 1 } = {}) {
  if (!styles.includes(style) || !emotions.includes(emotion) || !Number.isFinite(strength) || strength < 0 || strength > 1) {
    throw new Error('Invalid V8 style, emotion or strength');
  }
  return { style, emotion, strength };
}

export function selectV8Client(registry, versionPin) {
  const candidates = Object.entries(registry.releases || {}).filter(([, release]) =>
    release.status === 'supported' && release.capabilities?.includes('geometry-v8')
    && release.capabilities.includes('protected-runtime-v1') && release.capabilities.includes('license-grant-v1'));
  const chosen = versionPin ? candidates.find(([version]) => version === versionPin) :
    candidates.find(([version]) => version === registry.stable) || candidates.find(([version]) => version === registry.default);
  if (!chosen) throw new Error('A supported stable V8 Runtime release has not been published; no session was created');
  const [version, release] = chosen;
  return { sdk_version: version, protocol: release.protocol, geometry_contract: release.geometry_contract,
    update_policy: 'pinned', required_capabilities: ['geometry-v8', 'protected-runtime-v1', 'license-grant-v1'] };
}

export async function v8SessionOptions(apiBase, options = {}, fetcher = fetch, versionPin) {
  const response = await fetcher(new URL('/api/v1/runtime/releases', apiBase), {signal: AbortSignal.timeout(15000)});
  const body = await response.json();
  if (!response.ok) throw new Error('Runtime release registry is unavailable');
  return { client: selectV8Client(body.data || body, versionPin), v8_controls: controls(options) };
}
