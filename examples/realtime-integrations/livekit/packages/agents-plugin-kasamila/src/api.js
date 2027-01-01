import {DEFAULT_API_BASE, DEFAULT_SDK_VERSION, MANAGED_SDK_VERSION, KasamilaException,
  resourceDirectory, validateAvatarIds, v8SessionOptions} from "./contract.js";

function requireValue(ok, message) {
  if (!ok) throw new KasamilaException(message);
}
function checkOrigin(origin) {
  requireValue(typeof origin === "string" && URL.canParse(origin) &&
    new URL(origin).origin === origin && resourceDirectory(origin + "/"), "Invalid page origin");
}

export class KasamilaAPI {
  #key;
  #apiBase;
  constructor({apiKey = process.env.KASAMILA_API_KEY, apiBase = process.env.KASAMILA_API_BASE || DEFAULT_API_BASE} = {}) {
    this.#key = apiKey;
    this.#apiBase = apiBase.replace(/\/$/, "");
    requireValue([DEFAULT_API_BASE, "https://kasamila.com"].includes(this.#apiBase), "Untrusted API origin");
  }

  async #request(path, {auth, body, origin, method = "POST"} = {}) {
    const headers = {Accept:"application/json"};
    if (auth) headers.Authorization = "Bearer " + auth;
    if (body) headers["Content-Type"] = "application/json";
    if (origin) headers.Origin = origin;
    const res = await fetch(this.#apiBase + "/api/v1/runtime/" + path, {
      method, headers, redirect:"error", signal:AbortSignal.timeout(20000),
      body: body ? JSON.stringify(body) : undefined,
    }).catch(() => {throw new KasamilaException("Runtime request failed");});
    requireValue(res.ok, "Kasamila Runtime HTTP " + res.status);
    const response = await res.json().catch(() => null);
    requireValue(response?.data, "Invalid Runtime response");
    return response.data;
  }

  listReleases() { return this.#request("releases", {method:"GET"}); }

  async createSession({
    avatarId = process.env.KASAMILA_AVATAR_ID, templateCode = process.env.KASAMILA_TEMPLATE_CODE || "001",
    origin, outputMode = "original", maxDurationSeconds = 600, resourceBaseUrl,
    managedMedia = process.env.KASAMILA_MANAGED_MEDIA === "1", sdkVersion, style = "C",
    emotion = "Neutral", strength = 0, v8Model = "flash", v8Preload = "speech", eyeMode = "a2f",
    blinkMode = "auto", v85Pose, inputModes = ["rtc"],
  }) {
    requireValue(this.#key, "Set KASAMILA_API_KEY on the server");
    validateAvatarIds(avatarId, templateCode);
    checkOrigin(origin);
    requireValue(Number.isInteger(maxDurationSeconds) && maxDurationSeconds >= 60 &&
      maxDurationSeconds <= 900 && ["original", "transparent"].includes(outputMode), "Invalid duration or output");
    const version = managedMedia ? MANAGED_SDK_VERSION : DEFAULT_SDK_VERSION;
    requireValue(typeof managedMedia === "boolean" && (sdkVersion == null || sdkVersion === version) &&
      !(managedMedia && resourceBaseUrl != null), "SDK or directory does not match delivery");
    const directory = managedMedia ? null : resourceDirectory(resourceBaseUrl || process.env.KASAMILA_RESOURCE_BASE_URL);
    requireValue(Array.isArray(inputModes) && inputModes.length > 0 && inputModes.length <= 6 && inputModes.every(
      m => ["file","audio_url","microphone","pcm_stream","tts_stream","rtc"].includes(m)), "Invalid input modes");
    const modes = [...new Set(inputModes)].sort();
    const registry = await this.listReleases();
    const options = v8SessionOptions(registry,
      {style,emotion,strength,v8Model,v8Preload,eyeMode,blinkMode,v85Pose}, version);
    if (modes.includes("pcm_stream") || modes.includes("tts_stream")) {
      requireValue(registry.releases[version].capabilities.includes("pcm-stream"), "PCM unsupported");
      options.client.required_capabilities.push("pcm-stream");
    }
    const data = await this.#request("sessions", {auth:this.#key, body:{
      avatar_id:avatarId, template_code:templateCode, origin, output_mode:outputMode,
      max_duration_seconds:maxDurationSeconds, input_modes:modes, ...options,
    }});
    const {sdk, client_token:token, v8_clock:clock} = data;
    requireValue(typeof token === "string" && token, "Missing Runtime token");
    try {
      const prefix = "/sdk/releases/" + version + "/";
      requireValue(sdk?.version === version && data.sdk_version === version && sdk.update_policy === "pinned" &&
        sdk.protocol === options.client.protocol && sdk.geometry_contract === options.client.geometry_contract &&
        sdk.loader_url === prefix+"kasamila.js" && sdk.package_url === prefix+"release.json" &&
        sdk.esm_url === prefix+"kasamila.esm.js" && /^[a-f0-9]{64}$/.test(sdk.package_sha256) &&
        /^[a-f0-9]{64}$/.test(sdk.entry_sha256) && Array.isArray(sdk.capabilities) &&
        options.client.required_capabilities.every(c => sdk.capabilities.includes(c)) &&
        data.session_id && data.origin === origin && data.output_mode === outputMode &&
        JSON.stringify(modes) === JSON.stringify(data.input_modes) && clock?.state === "preparing" &&
        clock.expires_at && clock.expires_at === data.expires_at, "Runtime session mismatch");
      return {apiBase:this.#apiBase, sessionToken:token, sdk, sessionId:data.session_id,
        expiresAt:data.expires_at, v8Clock:clock, outputMode, inputModes:modes,
        avatarId, templateCode, managedMedia, ...(directory ? {resourceBaseUrl:directory} : {})};
    } catch (error) {
      await this.endSession(token, origin).catch(() => {});
      throw error;
    }
  }

  async endSession(sessionToken, origin) {
    checkOrigin(origin);
    requireValue(sessionToken, "Missing Runtime token");
    await this.#request("sessions/end", {auth:sessionToken, origin});
  }
}
