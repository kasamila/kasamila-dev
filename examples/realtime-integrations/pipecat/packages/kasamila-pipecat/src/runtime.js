// Shared by the independently installable browser packages. Never accepts a workspace key.
const API = "https://www.kasamila.com";
export async function fetchKasamilaBootstrap(endpoint = "/api/kasamila/session", {signal} = {}) {
  const response = await fetch(endpoint, {method:"POST", cache:"no-store", redirect:"error",
    headers:{"Content-Type":"application/json"}, body:"{}", signal});
  if (!response.ok) throw new Error("Avatar session HTTP " + response.status);
  return response.json();
}

async function loadPinned(sdk, apiBase) {
  const url = new URL("/sdk/bootstrap/1/loader.mjs", apiBase);
  const {loadKasamila} = await import(/* @vite-ignore */ url.href);
  return loadKasamila(sdk, apiBase);
}

export function listen(emitter, event, listener, disposers) {
  if (event == null) return;
  emitter.on(event, listener);
  disposers.push(() => emitter.off(event, listener));
}

// Only the latest selection wins. A stopped track can remain briefly in a transport's map.
export function followAudio({player, select, onStatus, onError}) {
  let active, wanted, closed = false, queue = Promise.resolve();
  const removed = new WeakSet();
  function schedule() {
    queue = queue.then(async () => {
      if (closed || active === wanted) return;
      if (active) {
        active = undefined;
        await player.stop();
      }
      if (closed || !wanted || wanted.readyState === "ended") return;
      const next = wanted;
      await player.setMediaStreamTrack(next);
      active = next;
      if (!closed && wanted === next) onStatus?.("Following agent audio");
    }).catch(error => {
      active = undefined;
      if (!closed) onError(error);
    });
  }
  function sync() {
    if (closed) return;
    let track;
    try {track = select();} catch (error) {onError(error); return;}
    wanted = track?.kind === "audio" && track.readyState !== "ended" && !removed.has(track) ? track : undefined;
    if (!wanted) onStatus?.("Waiting for agent audio");
    schedule();
  }
  function stop(track) {
    if (track && typeof track === "object") removed.add(track);
    sync();
  }
  function start(track) {
    if (track) removed.delete(track);
    sync();
  }
  return {sync, start, stop, async detach() {
    closed = true;
    await queue;
    if (active) await player.stop();
    active = undefined;
  }};
}

export async function attachRuntime({
  element, fetchBootstrap = fetchKasamilaBootstrap, loadKasamila = loadPinned, signal,
  onStatus, onError = console.error, onClose, input = "rtc",
}, bind) {
  if (!element) throw new Error("Mount a visible avatar element first");
  let player, bootstrap, closing, closed = false, timer, release;
  const disposers = [];
  function close() {
    if (closing) return closing;
    closed = true;
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
    closing = (async () => {
      try {
        for (const off of disposers.splice(0).reverse()) off();
        await release?.();
      } finally {
        try {
          if (player) await player.destroy();
          else if (bootstrap?.sessionToken && [API,"https://kasamila.com"].includes(bootstrap.apiBase)) {
            const r = await fetch(bootstrap.apiBase + "/api/v1/runtime/sessions/end", {
              method:"POST", keepalive:true, credentials:"omit", redirect:"error",
              headers:{Authorization:"Bearer "+bootstrap.sessionToken}, signal:AbortSignal.timeout(5000),
            });
            if (!r.ok) throw new Error("Could not release avatar session");
          }
        } finally { onClose?.(); }
      }
    })();
    return closing;
  }
  const cancel = () => {void close().catch(onError);};
  const fail = error => {if (!closed) {cancel(); onError(error);}};
  try {
    signal?.throwIfAborted();
    onStatus?.("Preparing avatar");
    // If a late response arrives after cancellation, its seat still needs releasing.
    bootstrap = await fetchBootstrap();
    signal?.throwIfAborted();
    const {apiBase,sdk,sessionToken,resourceBaseUrl,managedMedia,inputModes} = bootstrap;
    if (![API,"https://kasamila.com"].includes(apiBase) || typeof managedMedia !== "boolean" ||
        sdk?.version !== (managedMedia ? "3.1.9" : "3.1.7") || sdk.update_policy !== "pinned" ||
        !sessionToken || !inputModes?.includes(input) || (managedMedia ? resourceBaseUrl != null : !resourceBaseUrl)) {
      throw new Error("Invalid avatar bootstrap or delivery mode");
    }
    const api = await loadKasamila(sdk, apiBase);
    signal?.throwIfAborted();
    if (api.version !== sdk.version) throw new Error("Use a fresh document to change SDK version");
    player = await api.create({element, sessionToken, v8Preload:"speech",
      ...(managedMedia ? {} : {resourceBaseUrl})});
    signal?.throwIfAborted();
    signal?.addEventListener("abort",cancel,{once:true});
    const manifest = player.manifest;
    if (manifest?.session_id !== bootstrap.sessionId || manifest?.avatar?.avatar_id !== bootstrap.avatarId ||
        manifest?.template?.template_code !== bootstrap.templateCode ||
        !manifest?.runtime?.hosted?.whole_head ||
        Boolean(manifest.runtime.hosted.managed_delivery) !== managedMedia) {
      throw new Error("Unexpected avatar in the Runtime manifest");
    }
    const clock = await player.prepareSpeech();
    const remaining = Date.parse(clock?.expires_at) - Date.now();
    if (clock?.state !== "ready" || !(remaining > 0)) throw new Error("Speech clock unavailable");
    signal?.throwIfAborted();
    if (closed) throw new Error("Avatar preparation cancelled");
    timer = setTimeout(() => fail(new Error("Avatar session expired. Start a new conversation.")), remaining);
    const runtimeError = () => fail(new Error("Avatar playback failed"));
    player.addEventListener?.("kasamila-error",runtimeError);
    disposers.push(() => player.removeEventListener?.("kasamila-error",runtimeError));
    release = bind?.({player,bootstrap,disposers,cancel,fail});
    return {player, clock, close};
  } catch (error) {
    await close().catch(onError);
    throw error;
  }
}
