import {createServer} from "node:http";
import {readFile, stat} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {dirname, resolve, sep, extname} from "node:path";
import {randomUUID, timingSafeEqual} from "node:crypto";
import WebSocket, {WebSocketServer} from "ws";
import {openaiSession, openaiOutput} from "./providers/openai.mjs";
import {qwenSession, qwenOutput} from "./providers/qwen.mjs";
import {geminiOutput} from "./providers/gemini.mjs";
import {tenOutput} from "./providers/ten.mjs";
import {voicePlatforms, required as platformKeys, inputRates, openVoicePlatform} from './providers/voice-platforms.mjs';
import {createHostRooms} from './common/host-rooms.mjs';
import {connectStreamlabs} from './providers/streamlabs.mjs';
import {switchObsScene} from './common/obs.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 8790);
const origin = process.env.APP_ORIGIN || "http://127.0.0.1:" + port;
const apiBase = process.env.KASAMILA_API_BASE || "https://www.kasamila.com";
const provider = process.env.PROVIDER || "openai";
const channels = new Map();
const maxBytes = 256 * 1024;
const rooms = createHostRooms({origin, release: channel => {
  const state = channels.get(channel);
  if (!state) return;
  state.socket?.close(1000, 'Host session ended'); state.input?.end();
  clearTimeout(state.timeout); void releaseState(state).then(() => channels.delete(channel)).catch(() => console.error('Runtime release failed'));
}});
function json(res, status, value) {
  res.writeHead(status, {"Content-Type": "application/json", "Cache-Control": "no-store"});
  res.end(JSON.stringify(value));
}
async function body(req) {
  let n = 0, parts = [];
  for await (const part of req) {
    n += part.length;
    if (n > maxBytes) throw new Error("Request too large");
    parts.push(part);
  }
  return JSON.parse(Buffer.concat(parts).toString());
}
function bridgeAuth(req) {
  const secret = process.env.BRIDGE_SECRET || "";
  const expected = Buffer.from("Bearer " + secret), actual = Buffer.from(req.headers.authorization || "");
  return secret.length >= 24 && expected.length === actual.length && timingSafeEqual(expected, actual);
}
function emit(socket, event) {
  if (socket.readyState !== WebSocket.OPEN) return;
  if (socket.bufferedAmount > maxBytes) { socket.close(1013, "Audio backpressure"); return; }
  socket.send(JSON.stringify(event));
}
async function endLease(token) {
  const response = await fetch(apiBase + "/api/v1/runtime/sessions/end", {
    method: "POST", headers: {Authorization: "Bearer " + token, Origin: origin}, signal: AbortSignal.timeout(10000),
  });
  if (response.status === 401 && ['runtime_session_inactive','runtime_session_expired'].includes(
    (await response.json().catch(() => ({}))).error?.code)) return;
  if (!response.ok) throw new Error('Runtime release rejected');
}
function releaseState(state) {
  if (!state.release) state.release = endLease(state.token).catch(() => {
    state.release = null; throw new Error('Runtime release not confirmed');
  });
  return state.release.then(() => {for (const [channel, candidate] of channels) if (candidate === state) rooms.unbindRuntime(channel);});
}
function requireConfig() {
  if (!["openai", "qwen", "gemini", "ten", "bridge", ...voicePlatforms].includes(provider)) throw new Error("Unknown provider");
  const required = {openai: ["OPENAI_API_KEY"], qwen: ["DASHSCOPE_API_KEY"],
    gemini: ["GEMINI_API_KEY", "GEMINI_LIVE_MODEL"], ten: ["TEN_WS_URL"], bridge: ["BRIDGE_SECRET"], ...platformKeys}[provider];
  for (const key of [...required, "KASAMILA_API_KEY", "KASAMILA_AVATAR_ID"]) {
    if (!process.env[key]) throw new Error("Missing server configuration: " + key);
  }
  if (provider === "bridge" && process.env.BRIDGE_SECRET.length < 24) throw new Error("BRIDGE_SECRET needs at least 24 characters");
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, origin);
    if (req.method === 'POST' && url.pathname === '/api/obs/scene') {
      if (req.headers.origin !== origin) return json(res, 403, {error: 'Origin rejected'});
      if (!process.env.OBS_WS_URL) return json(res, 409, {error: 'OBS control not configured'});
      const {scene} = await body(req); await switchObsScene(scene); return json(res, 200, {switched: true});
    }
    if (await rooms.http(req, res, url)) return;
    if (req.method === 'POST' && url.pathname === '/api/runtime-ready') {
      if (req.headers.origin !== origin) return json(res, 403, {error: 'Origin rejected'});
      const {channel} = await body(req), state = channels.get(channel);
      if (!state || state.release) return json(res, 409, {error: 'Session unavailable'});
      if (state.preparing) {
        // Only the provider clock can change this deadline. No client timestamp.
        const response = await fetch(apiBase + '/api/v1/runtime/manifest', {
          headers: {Authorization: 'Bearer ' + state.token, Origin: origin}, signal: AbortSignal.timeout(10000),
        });
        const clock = response.ok ? (await response.json()).data?.v8_clock : null;
        const until = Date.parse(clock?.expires_at);
        if (clock?.state !== 'ready' || !(until > Date.now()) || channels.get(channel) !== state || state.release)
          return json(res, 409, {error: 'Speech unavailable'});
        if (state.preparing) {
          state.preparing = false;
          state.arm(until);
        }
      }
      return json(res, 200, {ready: true});
    }
    if (req.method === 'POST' && url.pathname === '/api/runtime-end') {
      if (req.headers.origin !== origin) return json(res, 403, {error: 'Origin rejected'});
      const {channel} = await body(req), state = channels.get(channel);
      if (!state) return json(res, 200, {ended: true});
      state.socket?.close(1000, 'Explicit end'); state.input?.end(); clearTimeout(state.timeout);
      await releaseState(state); channels.delete(channel); return json(res, 200, {ended: true});
    }
    if (url.pathname.startsWith("/api/bridge")) {
      if (!bridgeAuth(req)) return json(res, 401, {error: "Bridge authorization required"});
      if (req.method === "POST" && url.pathname === "/api/bridge") {
        const event = await body(req), state = channels.get(event.channel);
        if (state?.socket?.readyState !== WebSocket.OPEN) return json(res, 409, {error: "Browser disconnected"});
        if (event.type !== "interrupt" && !(event.type === "audio" && event.sampleRate >= 8000 && event.sampleRate <= 48000
            && typeof event.audio === "string" && event.audio.length <= maxBytes)) return json(res, 422, {error: "Expected PCM16 audio/interrupt"});
        emit(state.socket, event);
        res.writeHead(204); return res.end();
      }
      if (req.method === "GET" && url.pathname === "/api/bridge/input") {
        const state = channels.get(url.searchParams.get("channel"));
        if (!state?.socket) return json(res, 409, {error: "Browser disconnected"});
        if (state.input) return json(res, 409, {error: "Input reader already connected"});
        res.writeHead(200, {"Content-Type": "application/x-ndjson", "Cache-Control": "no-store"});
        res.flushHeaders();
        state.input = res;
        res.on("close", () => { if (state.input === res) state.input = null; });
        return;
      }
      return json(res, 405, {error: "Method not allowed"});
    }
    if (req.method === "POST" && url.pathname === "/api/runtime-token") {
      if (req.headers.origin !== origin) return json(res, 403, {error: "Origin rejected"});
      if (channels.size >= 4) return json(res, 429, {error: "Local demo session limit"});
      requireConfig();
      const roomKey = url.searchParams.get('room');
      if (roomKey && !rooms.reserve(roomKey)) return json(res, 409, {error: 'Host room absent or already running'});
      try {
      const media = !process.env.KASAMILA_RESOURCE_BASE_URL && process.env.KASAMILA_MEDIA_DESCRIPTOR
        ? JSON.parse(await readFile(resolve(root, process.env.KASAMILA_MEDIA_DESCRIPTOR), "utf8")) : null;
      const {resourceDirectory, v8SessionOptions} = await import('../shared/v8-contract.mjs');
      const resourceBaseUrl = resourceDirectory(process.env.KASAMILA_RESOURCE_BASE_URL || media?.resourceBaseUrl);
      const v8 = await v8SessionOptions(apiBase, {v8Model: process.env.KASAMILA_V8_MODEL || undefined,
        style: process.env.KASAMILA_STYLE || 'C', emotion: process.env.KASAMILA_EMOTION || 'Neutral'},
        fetch, process.env.KASAMILA_SDK_VERSION);
      const response = await fetch(apiBase + "/api/v1/runtime/sessions", {
        method: "POST", headers: {Authorization: "Bearer " + process.env.KASAMILA_API_KEY, "Content-Type": "application/json"},
        signal: AbortSignal.timeout(20000),
        body: JSON.stringify({
          avatar_id: process.env.KASAMILA_AVATAR_ID, template_code: process.env.KASAMILA_TEMPLATE_CODE || "001",
          origin, input_modes: ["pcm_stream", "rtc"], output_mode: process.env.KASAMILA_OUTPUT_MODE || "original",
          max_duration_seconds: 600, ...v8,
        }),
      });
      const result = await response.json();
      if (!response.ok) return json(res, response.status, {error: "Kasamila session rejected: " + (result.error?.code || response.status)});
      const channel = randomUUID(), token = result.data.client_token;
      if (roomKey && !rooms.canBind(roomKey)) {await endLease(token); return json(res, 409, {error: 'Host disconnected during startup'});}
      if (process.env.KASAMILA_OUTPUT_MODE === 'transparent' && result.data.output_mode !== 'transparent') {
        await endLease(token); return json(res, 409, {error: 'Template does not offer actual transparent output'});
      }
      const state = {token, preparing: Boolean(result.data.v8_clock), arm(until) {
        clearTimeout(state.timeout);
        state.timeout = setTimeout(() => {
          state.socket?.close(1000, 'Session expired');
          state.input?.end();
          void releaseState(state).then(() => channels.delete(channel)).catch(() => console.error('Runtime release failed'));
        }, Math.max(0, until - Date.now()));
        state.timeout.unref();
        if (roomKey) rooms.bindRuntime(roomKey, channel, until);
      }};
      channels.set(channel, state);
      state.arm(Date.parse(result.data.expires_at) || Date.now() + 600000);
      return json(res, 200, {apiBase, sdk: result.data.sdk, sessionToken: token, templateMedia: null, channel,
        resourceBaseUrl,
        provider, inputRate: inputRates[provider] || (provider === "openai" ? 24000 : Number(process.env.BRIDGE_INPUT_RATE || 16000))});
      } finally {if (roomKey) rooms.cancelStart(roomKey);}
    }
    if (req.method !== "GET") return json(res, 405, {error: "Method not allowed"});
    const path = resolve(root, "." + decodeURIComponent(url.pathname === "/" ? "/public/index.html" : url.pathname));
    if (!path.startsWith(root + sep) || !/[/\\](public|common|providers)[/\\]/.test(path) || extname(path) === ".py") {
      return json(res, 404, {error: "Not found"});
    }
    if (!(await stat(path)).isFile()) return json(res, 404, {error: "Not found"});
    res.writeHead(200, {"Content-Type": {".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript"}[extname(path)] || "text/plain",
      "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"});
    res.end(await readFile(path));
  } catch { json(res, 500, {error: "Demo failed; check server configuration (credentials are never echoed)."}); }
});
const wss = new WebSocketServer({noServer: true, maxPayload: maxBytes});
server.on("upgrade", (req, socket, head) => {
  if (rooms.upgrade(req, socket, head)) return;
  const url = new URL(req.url, origin), state = channels.get(url.searchParams.get("channel"));
  if (url.pathname !== "/api/provider" || req.headers.origin !== origin || !state || state.preparing || state.release || state.socket) {
    socket.destroy(); return;
  }
  wss.handleUpgrade(req, socket, head, ws => {state.socket = ws; void connect(ws, state, url.searchParams.get("channel"));});
});

async function connect(browser, state, channel) {
  let upstream = null, closed = false, ready = false;
  const cleanup = () => {
    if (closed) return;
    closed = true;
    void upstream?.close(); state.input?.end(); clearTimeout(state.timeout);
    void releaseState(state).then(() => channels.delete(channel)).catch(() => console.error('Runtime release failed; terminate authorized Session explicitly'));
  };
  browser.on("close", cleanup);
  browser.on("error", cleanup);
  try {
    if (voicePlatforms.includes(provider)) {
      upstream = await openVoicePlatform({provider, env: process.env, emit: event => {
        if (closed) return;
        if (event.type === 'ready') ready = true;
        emit(browser, event);
      }, onClose: () => browser.close(1011, 'Voice platform disconnected')});
      if (closed) {void upstream.close(); return;}
      if (provider === 'dify') {ready = true; emit(browser, {type: 'ready', inputRate: 16000});}
    } else if (provider === "gemini") {
      const {GoogleGenAI, Modality} = await import("@google/genai");
      upstream = await new GoogleGenAI({apiKey: process.env.GEMINI_API_KEY}).live.connect({
        model: process.env.GEMINI_LIVE_MODEL, config: {responseModalities: [Modality.AUDIO]},
        callbacks: {
          onmessage: event => { for (const output of geminiOutput(event)) emit(browser, output); },
          onerror: () => browser.close(1011, "Gemini failed"),
          onclose: () => browser.close(1000, "Provider disconnected"),
        },
      });
      if (closed) {upstream.close(); return;}
      ready = true;
    } else if (provider !== "bridge") {
      const url = provider === "openai" ? "wss://api.openai.com/v1/realtime?model=" + encodeURIComponent(process.env.OPENAI_REALTIME_MODEL || "gpt-realtime")
        : provider === "qwen" ? (process.env.QWEN_WS_URL || "wss://dashscope.aliyuncs.com/api-ws/v1/realtime") + "?model=" + encodeURIComponent(process.env.QWEN_REALTIME_MODEL || "qwen3-omni-flash-realtime")
        : process.env.TEN_WS_URL;
      const headers = provider === "ten" ? {} : {Authorization: "Bearer " + (provider === "openai" ? process.env.OPENAI_API_KEY : process.env.DASHSCOPE_API_KEY)};
      upstream = new WebSocket(url, {headers, maxPayload: maxBytes});
      upstream.on("open", () => {
        if (closed) return upstream.close();
        if (provider === "ten") {ready = true; emit(browser, {type: "ready"});}
      });
      upstream.on("message", bytes => {
        try {
          const event = JSON.parse(bytes.toString());
          if (event.type === "session.created") {
            upstream.send(JSON.stringify(provider === "openai" ? openaiSession(process.env.OPENAI_REALTIME_MODEL || "gpt-realtime") : qwenSession()));
          }
          if (event.type === "session.updated") {ready = true; emit(browser, {type: "ready"});}
          const outputs = (provider === "openai" ? openaiOutput : provider === "qwen" ? qwenOutput : tenOutput)(event);
          for (const output of outputs) emit(browser, output);
        } catch {browser.close(1011, "Invalid upstream event");}
      });
      upstream.on("error", () => browser.close(1011, "Provider failed"));
      upstream.on("close", () => browser.close(1000, "Provider disconnected"));
    } else {ready = true;}
    if (provider === "gemini" || provider === "bridge") emit(browser, {type: "ready"});
    const idle = setTimeout(() => {if (!ready) browser.close(1011, "Provider startup timeout");}, 20000);
    idle.unref();
    browser.once("close", () => clearTimeout(idle));
    browser.on("message", bytes => {
      try {
        const event = JSON.parse(bytes.toString());
        if (voicePlatforms.includes(provider)) {
          if (!ready || closed) return;
          if (event.type === 'interrupt') upstream.interrupt();
          else if (event.type === 'mic') upstream.sendMic(event);
          else if (provider === 'dify' && event.type === 'input_end')
            void upstream.commit(typeof event.text === 'string' ? event.text.slice(0, 4000) : undefined)
              .catch(() => {emit(browser, {type: 'error', message: 'Dify request failed; check enabled STT/TTS and app API configuration.'});});
          return;
        }
        if (!ready || event.type !== "mic" || typeof event.audio !== "string") return;
        if (provider === "bridge") {
          if (state.input && !state.input.write(JSON.stringify({audio: event.audio, sampleRate: event.sampleRate}) + "\n")) browser.close(1013, "Input backpressure");
        } else if (provider === "gemini") {
          upstream.sendRealtimeInput({audio: {data: event.audio, mimeType: "audio/pcm;rate=" + event.sampleRate}});
        } else {
          if (upstream.bufferedAmount > maxBytes) return browser.close(1013, "Microphone backpressure");
          upstream.send(JSON.stringify(provider === "ten" ? {audio: event.audio, metadata: {sample_rate: event.sampleRate, channels: 1, bytes_per_sample: 2}}
            : {type: "input_audio_buffer.append", audio: event.audio}));
        }
      } catch {browser.close(1008, "Invalid microphone message");}
    });
  } catch {browser.close(1011, "Provider startup failed"); cleanup();}
}
// Local starter only. Production must authenticate users before session creation,
// authorize avatar access, use HTTPS/WSS and add per-user limits.
server.listen(port, "127.0.0.1", () => console.log("Local realtime demo: " + origin));
let streamlabs;
if (process.env.STREAMLABS_SOCKET_TOKEN) {
  void connectStreamlabs(process.env.STREAMLABS_SOCKET_TOKEN, text => rooms.broadcastAnnouncement(text))
    .then(socket => {streamlabs = socket;}).catch(() => console.error('Optional Streamlabs integration failed'));
}
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => {
  streamlabs?.close(); rooms.close();
  const releases = [...channels.values()].map(state => {state.socket?.close(); return releaseState(state);});
  server.close();
  await Promise.allSettled(releases); process.exit(0);
});
