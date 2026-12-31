import { emotions, resourceDirectory, v8Patch, v8SessionOptions } from '../shared/v8-contract.mjs';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const publicRoot = join(root, 'public');
const port = Number(process.env.PORT || 8788);
const appOrigin = process.env.APP_ORIGIN || `http://127.0.0.1:${port}`;
const apiBase = (process.env.KASAMILA_API_BASE || 'https://www.kasamila.com').replace(/\/$/, '');
const apiKey = process.env.KASAMILA_API_KEY || '';
const avatarId = process.env.KASAMILA_AVATAR_ID || '';
const templateCode = process.env.KASAMILA_TEMPLATE_CODE || '001';
const outputMode = process.env.KASAMILA_OUTPUT_MODE || 'original';
const descriptorPath = process.env.KASAMILA_MEDIA_DESCRIPTOR || '';
const updatePolicy = process.env.KASAMILA_UPDATE_POLICY || 'pinned';
const versionPin = process.env.KASAMILA_SDK_VERSION;
const runtimePipeline = process.env.KASAMILA_RUNTIME_PIPELINE ||
  (versionPin?.startsWith('3.0.') ? 'v8' : versionPin?.startsWith('2.') ? 'v7' : 'v8.5');
if (!['v7','v8','v8.5'].includes(runtimePipeline)) throw new Error('Unsupported Runtime pipeline');
const head = runtimePipeline === 'v8.5';
const nativeRuntime = runtimePipeline !== 'v7';
// Server-owned review selection. Do not accept a job ID or media URL from the browser.
const candidate = process.env.KASAMILA_CANDIDATE_JOB_ID?.trim() || '';
const managed = !!candidate || process.env.KASAMILA_MANAGED_MEDIA === '1';
if (candidate && !/^trn_[0-9a-f]{32}$/.test(candidate)) throw Error('Invalid private candidate job ID');
if (managed && (!head || (versionPin && !['3.1.8','3.1.9'].includes(versionPin)))) throw Error('Managed delivery requires V8.5 and SDK 3.1.8 or 3.1.9');
const sdkVersion = versionPin || (managed ? '3.1.9' : head ? '3.1.7' : nativeRuntime ? '3.0.17' : '2.1.0');
if (head !== ['3.1.0','3.1.1','3.1.2','3.1.3','3.1.4','3.1.5','3.1.6','3.1.7','3.1.8','3.1.9'].includes(sdkVersion)) throw Error('Use SDK 3.1.0, 3.1.1, 3.1.2, 3.1.3, 3.1.4, 3.1.5, 3.1.6, 3.1.7, 3.1.8 or 3.1.9 with the full-head bundle');
const resourceBaseUrl = process.env.KASAMILA_RESOURCE_BASE_URL || '';
// Keep older pinned releases usable without declaring a capability they do not have.
const v8Preload = process.env.KASAMILA_V8_PRELOAD || (head || v8Patch(sdkVersion) >= 2 ? 'speech' : undefined);
const isolate = nativeRuntime && process.env.KASAMILA_ISOLATE_WASM !== '0';
const v8Controls = {
  style: process.env.KASAMILA_STYLE || 'C', emotion: process.env.KASAMILA_EMOTION || 'Neutral',
  strength: Number(process.env.KASAMILA_STRENGTH?.trim() || 1),
};

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

function json(response, status, body) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  response.end(JSON.stringify(body));
}

function templateMedia() {
  if (!descriptorPath) return null;
  const descriptor = JSON.parse(readFileSync(descriptorPath, 'utf8'));
  if (descriptor.timelineId === 'REPLACE_WITH_MEDIA_CONTRACT_TIMELINE_ID') {
    throw new Error('Copy the example descriptor and replace all placeholder values first');
  }
  return descriptor;
}

async function createRuntimeSession() {
  if (!apiKey || !avatarId) {
    throw new Error('KASAMILA_API_KEY and KASAMILA_AVATAR_ID are required');
  }
  const v8 = nativeRuntime ? await v8SessionOptions(apiBase, {
    ...v8Controls, v8Preload, v8Model: process.env.KASAMILA_V8_MODEL || undefined,
    eyeMode: process.env.KASAMILA_V85_EYES || undefined, blinkMode: process.env.KASAMILA_V85_BLINK || undefined,
    v85Pose: process.env.KASAMILA_V85_POSE || undefined,
  }, fetch, sdkVersion) : null;
  const response = await fetch(`${apiBase}/api/v1/runtime/sessions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      avatar_id: avatarId,
      template_code: templateCode,
      ...(candidate ? {candidate_job_id: candidate} : {}),
      origin: appOrigin,
      input_modes: ['file', 'audio_url', 'pcm_stream', 'tts_stream'],
      output_mode: outputMode,
      max_duration_seconds: 600,
      client: v8?.client || {
        sdk_version: sdkVersion,
        protocol: 'kasamila-runtime-v1',
        geometry_contract: 'kasamila-geometry-track-v2',
        update_policy: updatePolicy,
        required_capabilities: ['geometry-v7', 'hls', 'protected-runtime-v1', 'license-grant-v1'],
      },
      ...(v8 ? { v8_controls: v8.v8_controls, v8_preload: v8.v8_preload, v8_model: v8.v8_model,
        v85_eyes: v8.v85_eyes, v85_pose: v8.v85_pose } : {}),
    }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error?.message || `Kasamila API returned ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return payload.data;
}

function staticPath(urlPath) {
  if (urlPath === '/') return join(publicRoot, 'index.html');
  let relative;
  try {
    relative = normalize(decodeURIComponent(urlPath)).replace(/^[/\\]+/, '');
  } catch (_) {
    return null;
  }
  const candidate = resolve(publicRoot, relative);
  const boundary = resolve(publicRoot) + sep;
  return candidate.startsWith(boundary) ? candidate : null;
}

createServer(async (request, response) => {
  const url = new URL(request.url, appOrigin);
  if (request.method === 'POST' && url.pathname === '/api/runtime-token') {
    // Demo only. A production endpoint must authenticate your own end user,
    // authorize the requested avatar and apply rate limits before minting a token.
    try {
      // Validate local configuration BEFORE opening a billed Runtime session.
      const media = runtimePipeline === 'v7' ? templateMedia() : null;
      if (runtimePipeline === 'v7' && !media) {
        throw new Error('Geometry Runtime requires KASAMILA_MEDIA_DESCRIPTOR');
      }
      const directory = nativeRuntime && !managed ? resourceDirectory(resourceBaseUrl) : null;
      const runtime = await createRuntimeSession();
      json(response, 200, {
        sessionToken: runtime.client_token,
        expiresAt: runtime.expires_at,
        v8Clock: runtime.v8_clock,
        buildMode: runtime.build_mode,
        pipeline: runtimePipeline,
        v8Controls: nativeRuntime ? v8Controls : null,
        emotions: nativeRuntime ? emotions : [],
        resourceBaseUrl: directory,
        mediaDelivery: runtime.media_delivery,
        outputMode: runtime.output_mode,
        templateMedia: media,
        sdk: runtime.sdk,
        apiBase,
      });
    } catch (error) {
      json(response, Number(error.status) || 500, { error: error.message });
    }
    return;
  }
  if (request.method !== 'GET') {
    json(response, 405, { error: 'Method not allowed' });
    return;
  }
  const path = staticPath(url.pathname);
  if (!path || !existsSync(path) || !statSync(path).isFile()) {
    json(response, 404, { error: 'Not found' });
    return;
  }
  // Only the standalone document opts into threaded WASM. Other responses
  // keep their original CORS and media behavior.
  if (isolate && extname(path) === '.html') {
    response.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    response.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
  }
  response.writeHead(200, {
    'Content-Type': types[extname(path)] || 'application/octet-stream',
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  });
  createReadStream(path).pipe(response);
}).listen(port, '127.0.0.1', () => {
  console.log(`Kasamila geometry demo: ${appOrigin}`);
});
