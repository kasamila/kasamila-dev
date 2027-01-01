export async function join(signal) {
  const r = await fetch("/api/join", {method:"POST", cache:"no-store", signal, redirect:"error"});
  if (!r.ok) throw new Error("Voice provider authorization failed");
  return r.json();
}

export function demo(name, run) {
  const el = id => document.getElementById(id);
  const start = el("start"), stop = el("stop"), transport = el("transport");
  el("title").textContent = name + " voice agent";
  const status = text => {el("status").textContent = text;};
  let current;
  async function finish(call, message = "Call ended") {
    if (!call || call !== current || call.closing) return;
    call.closing = true;
    stop.disabled = true;
    call.control.abort();
    const results = await Promise.allSettled(call.cleanup.reverse().map(fn => Promise.resolve().then(fn)));
    el("avatar").replaceChildren();
    el("standby").hidden = false;
    current = null;
    status(results.some(r => r.status === "rejected") ? "Could not confirm session cleanup." : message);
    start.disabled = false;
    transport.disabled = false;
  }
  start.onclick = async () => {
    if (current) return;
    const call = current = {control:new AbortController(), cleanup:[]};
    start.disabled = transport.disabled = true;
    stop.disabled = false;
    const signal = call.control.signal;
    const fail = () => finish(call, "Call failed. Check permissions, agent settings and the allowed page origin.");
    const add = async fn => {
      if (signal.aborted) {await fn(); signal.throwIfAborted();}
      call.cleanup.push(fn);
    };
    const element = document.createElement("kasamila-avatar");
    el("avatar").replaceChildren(element);
    el("standby").hidden = true;
    status("Connecting…");
    try {
      await run({
        options:{element,signal,onError:fail,onClose:() => finish(call),
          onStatus:text => {if (call === current && !signal.aborted) status(text);}},
        add, fail, transport:transport.value, end:() => finish(call),
      });
    } catch {await fail();}
  };
  stop.onclick = () => finish(current);
  window.addEventListener("pagehide", () => {void finish(current);});
  fetch("/api/health",{cache:"no-store"}).then(r => r.json()).then(info => {
    transport.hidden = info.provider !== "pipecat";
    if (info.transport) {
      transport.value = info.transport;
      transport.options[0].disabled = info.transport !== "webrtc";
    }
    transport.options[1].disabled = !info.daily || info.transport === "webrtc";
    if (info.missing.length) return status("Set " + info.missing.join(", ") + " in the server .env and restart.");
    start.disabled = false;
    status("Ready. Start the call, allow microphone access and say hello.");
  }).catch(() => status("Could not reach the local server."));
}
