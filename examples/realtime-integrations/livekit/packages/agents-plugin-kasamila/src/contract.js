export const DEFAULT_API_BASE = "https://www.kasamila.com";
export const DEFAULT_SDK_VERSION = "3.1.7";
export const MANAGED_SDK_VERSION = "3.1.9";
export const STYLES = Object.freeze(["C", "M", "J"]);
export const EMOTIONS = Object.freeze([
  "Neutral",
  "Amazement",
  "Anger",
  "Cheekiness",
  "Disgust",
  "Fear",
  "Grief",
  "Joy",
  "Out-of-breath",
  "Pain",
  "Sadness",
]);
export class KasamilaException extends Error {
  constructor(message) {
    super(message);
    this.name = "KasamilaException";
  }
}

export function controls({ style = "C", emotion = "Neutral", strength = 0 } = {}) {
  if (!STYLES.includes(style) || !EMOTIONS.includes(emotion) || !Number.isFinite(strength) || strength < 0 || strength > 1) {
    throw new KasamilaException("Invalid avatar style, emotion or strength");
  }
  return { style, emotion, strength };
}

export function resourceDirectory(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    url = null;
  }
  const local = url?.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    typeof value !== "string" ||
    !/^https?:\/\/[^/?#@]+(?:\/.*)?$/i.test(value) ||
    !url ||
    !url.hostname ||
    url.port === "0" ||
    (!local && url.protocol !== "https:") ||
    /[?#\\\s]/.test(value) ||
    url.username ||
    url.password ||
    !value.endsWith("/")
  ) {
    throw new KasamilaException("Set KASAMILA_RESOURCE_BASE_URL to an HTTPS directory URL ending in /");
  }
  return url.href;
}

export function selectV8Client(registry, version, preload) {
  if (![DEFAULT_SDK_VERSION, MANAGED_SDK_VERSION].includes(version) || !["poster", "speech"].includes(preload)) {
    throw new KasamilaException("Invalid SDK or preload");
  }
  const release = registry.releases?.[version];
  const required = ["geometry-v8", "protected-runtime-v1", "license-grant-v1", "v85-whole-head-v1",
    "v85-eye-control-v1", "v85-public-poses-v1", "v85-idle-motion-v1", "v85-idle-expression-v1",
    "v8-preload-v1", "v8-speech-clock-v1", "v8-continuous-source-v1", "v8-playback-health-v1", "v8-a2f-model-v1"];
  if (version === MANAGED_SDK_VERSION) required.push("v85-managed-media-v1", "v85-windowed-media-v1");
  if (release?.status !== "supported" || release.protocol !== "kasamila-runtime-v1" ||
      release.geometry_contract !== "kasamila-native-v8" || !Array.isArray(release.capabilities) ||
      !required.every(c => release.capabilities.includes(c))) {
    throw new KasamilaException("Requested browser SDK unavailable");
  }
  return {sdk_version: version, protocol: release.protocol, geometry_contract: release.geometry_contract,
    update_policy: "pinned", required_capabilities: required};
}

export function v8SessionOptions(registry, options = {}, versionPin) {
  const client = selectV8Client(registry, versionPin, options.v8Preload);
  const models = client.required_capabilities.includes("v8-a2f-model-v1");
  const model = options.v8Model ?? "flash";
  if (!["flash", "pro"].includes(model) || (!models && options.v8Model != null)) {
    throw new KasamilaException("Use flash or pro with a supported SDK starting at 3.0.12");
  }
  const extra = {};
  const { eyeMode, blinkMode, v85Pose } = options;
  if (eyeMode != null || blinkMode != null) {
    if (
      !client.required_capabilities.includes("v85-eye-control-v1") ||
      !["a2f", "template"].includes(eyeMode ?? "a2f") ||
      !["auto", "native"].includes(blinkMode ?? "auto")
    ) {
      throw new KasamilaException("Invalid or unsupported eye controls");
    }
    extra.v85_eyes = { mode: eyeMode ?? "a2f", blink: blinkMode ?? "auto" };
  }
  if (v85Pose != null) {
    if (!client.required_capabilities.includes("v85-public-poses-v1") || !/^[0-9]{3}-[0-9]{3}$/.test(v85Pose)) {
      throw new KasamilaException("Invalid or unsupported public pose");
    }
    extra.v85_pose = v85Pose;
  }
  return {
    client,
    ...extra,
    v8_controls: controls(options),
    ...(models ? { v8_model: model } : {}),
    ...(options.v8Preload !== undefined ? { v8_preload: options.v8Preload } : {}),
  };
}

export function validateAvatarIds(avatarId, templateCode) {
  if (typeof avatarId !== "string" || !/^\d{12}$/.test(avatarId || "")) throw new KasamilaException("avatar_id must be a 12-digit string");
  if (typeof templateCode !== "string" || !/^\d{3}$/.test(templateCode || "")) throw new KasamilaException("template_code must be a 3-digit string");
}
