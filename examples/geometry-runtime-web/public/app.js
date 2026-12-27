const language = new URLSearchParams(location.search).get('lang') || navigator.language;
const chinese = /^zh(?:-|$)/i.test(language);
const text = (zh, en) => chinese ? zh : en;
document.documentElement.lang = text('zh-CN', 'en');
document.querySelector('h1').textContent = text('几何模型 Runtime', 'Geometry Runtime');
const play = document.querySelector('#play'), stop = document.querySelector('#stop');
play.textContent = text('播放本地声音', 'Play audio');
stop.textContent = text('停止声音', 'Stop');
const status = document.querySelector('#status');
let expired = false, mode, changing = false;
const headInputs = [];
function inputBusy(active) {
  for (const input of headInputs) input.disabled = active || expired;
  if (mode) mode.disabled = active || expired;
  if (mode || headInputs.length) play.disabled = active || expired;
}

status.textContent = text('初始化中…', 'Starting…');
window.addEventListener('error', event => show(event.message));
window.addEventListener('unhandledrejection', event => show(event.reason?.message || 'Unable to start'));

function show(value) {
  if (expired) return;
  status.textContent = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
}


const tokenResponse = await fetch('/api/runtime-token', {
  method: 'POST',
  credentials: 'same-origin',
  headers: { 'Content-Type': 'application/json' },
});
const bootstrap = await tokenResponse.json();
if (!tokenResponse.ok) throw new Error(bootstrap.error || 'Runtime Token creation failed');
let player = null;
const endLease = () => fetch(new URL('/api/v1/runtime/sessions/end', bootstrap.apiBase), {
  method: 'POST', mode: 'cors', keepalive: true,
  headers: { Authorization: 'Bearer ' + bootstrap.sessionToken },
}).catch(() => {});
window.addEventListener('pagehide', () => {
  if (player) void player.destroy();
  else void endLease();
}, { once: true });
let Kasamila;
try {
  const { loadKasamila } = await import(new URL('/sdk/bootstrap/1/loader.mjs', bootstrap.apiBase).href);
  Kasamila = await loadKasamila(bootstrap.sdk, bootstrap.apiBase);
} catch (error) {
  await endLease();
  throw error;
}
const component = document.createElement('kasamila-avatar');
component.style.width = '100%';
component.style.height = '100%';
document.querySelector('#avatar').replaceChildren(component);
component.addEventListener('kasamila-error', event => show({ error: event.detail?.message || String(event.detail) }));

const createOptions = {
  element: component,
  sessionToken: bootstrap.sessionToken,
};
if (['v8','v8.5'].includes(bootstrap.pipeline)) {
  const hint = document.createElement('div');
  hint.setAttribute('role', 'status');
  const traffic = document.createElement('small');
  const lease = document.createElement('div');
  if (bootstrap.v8Clock?.state === 'preparing') {
    lease.textContent = text('准备模型期间不扣时。', 'Model preparation does not use session time.');
  }
  status.before(hint, traffic, lease);
  // A new token is required. Keep the same origin and the SDK's verified
  // ciphertext cache. Never stash keys, previous tokens or plaintext here.
  component.addEventListener('kasamila-session-expired', () => {
    expired = true;
    const preparing = bootstrap.v8Clock?.state === 'preparing';
    hint.textContent = preparing
      ? text('准备超时，未扣时。可继续下载，已缓存的分块会复用。',
             'Preparation timed out. No time was charged. Resume to reuse cached chunks.')
      : text('会话已到期。', 'The session has expired.');
    lease.textContent = '';
    status.textContent = '';
    for (const field of document.querySelectorAll('section button, section input, section select')) field.disabled = true;
    const resume = document.createElement('button');
    resume.id = 'resume-runtime';
    resume.type = 'button';
    resume.textContent = preparing
      ? text('重新授权并继续下载', 'Resume download')
      : text('开始新会话', 'Start a new session');
    resume.addEventListener('click', () => {
      resume.disabled = true;
      location.reload();
    }, {once: true});
    lease.after(resume);
    void component.destroy().catch(() => {});
  }, {once: true});
  // The manifest carries the preload option chosen by the server.
  Object.assign(createOptions, bootstrap.v8Controls, {
    onV8ClockStarted(clock) {
      if (expired) return;
      bootstrap.v8Clock = clock;
      bootstrap.expiresAt = clock.expires_at;
      const end = new Date(clock.expires_at).toLocaleTimeString();
      lease.textContent = text('会话已开始，结束时间为 ', 'Session started. Ends at ') + end;
    },
    onV8Loading({state, playback, health, modelDownloadBytes, modelCacheBytes}) {
      if (expired) return;
      const message = {
        source: text('已显示原片首帧', 'First frame visible'),
        preparing: text('正在准备语音推理，可直接点击播放。', 'Preparing speech. You can press Play now.'),
        recovering: text('正在恢复视频…', 'Restoring video…'),
        ready: text('语音推理已就绪', 'Speech ready'),
        failed: text('准备失败，请重新连接', 'Preparation failed. Please reconnect.'),
      }[state] || '';
      if (hint.textContent !== message) hint.textContent = message;
      const details = [];
      if (health?.inferenceBackend && health?.presentationBackend) {
        details.push([health.inferenceBackend, health.inferenceVendor].filter(Boolean).join(' ') +
          ' / ' + [health.presentationBackend, health.presentationVendor].filter(Boolean).join(' '));
        if (Number.isFinite(health.refreshFPS)) details.push(health.refreshFPS + ' fps');
      }
      if (Number.isFinite(modelDownloadBytes) && Number.isFinite(modelCacheBytes)) {
        const mb = n => (n / 1048576).toFixed(1) + ' MiB';
        details.push(text('模型下载 ', 'Models downloaded ') + mb(modelDownloadBytes) +
          text('，命中缓存 ', ', from cache ') + mb(modelCacheBytes));
      }
      if (playback) {
        for (const [kind, label] of [['geometry', text('几何与贴图', 'Geometry and textures')],
          ['video', text('视频', 'Video')], ['matte', text('遮罩', 'Matte')]]) {
          if (playback.groups[kind]) details.push(label + ' ' + playback.counts[kind] + '/' + playback.groups[kind]);
        }
        if (state === 'ready') details.push(playback.modelStorage && playback.stored === playback.total
          ? text('当前风格已缓存', 'Selected style cached')
          : text('可能继续请求数据', 'More requests may be needed'));
      }
      traffic.textContent = details.join(' · ');
    },
  });
}
if (bootstrap.resourceBaseUrl) createOptions.resourceBaseUrl = bootstrap.resourceBaseUrl;
if (bootstrap.templateMedia && bootstrap.mediaDelivery === 'hls') {
  createOptions.templateMedia = bootstrap.templateMedia;
}

player = await Kasamila.create(createOptions).catch(async error => {
  await component.destroy().catch(() => {});
  throw error;
});
const mouth = player.getMouthConfiguration();
if (bootstrap.pipeline === 'v7' && !(mouth.parameters?.teeth_scale > 0)) {
  await player.destroy();
  throw new Error('Kasamila teeth are disabled by mouth calibration');
}
show({
  sdk: Kasamila.version,
  buildMode: bootstrap.buildMode,
  output: player.getOutput(),
  mouth,
  ...(bootstrap.v8Clock ? {} : { expiresAt: bootstrap.expiresAt }),
});

play.disabled = stop.disabled = expired;
let playId = 0;
play.addEventListener('click', async () => {
  const file = document.querySelector('#audio').files[0];
  if (!file) return show(text('请先选择音频文件', 'Choose an audio file first.'));
  const id = ++playId;
  inputBusy(true);
  try {
    show(text('正在准备播放 ', 'Preparing ') + file.name);
    const result = await player.setAudioFile(file);
    if (id !== playId) return;
    if (['v8','v8.5'].includes(bootstrap.pipeline) && result?.frames) {
      show({file: file.name, frames: result.frames, inference: result.inferenceBackend,
        presentation: result.presentationBackend, firstFrameMs: result.firstFrameMs,
        pose: result.pose, wallFPS: result.wallFPS, skippedFrames: result.skippedFrames,
        rebufferCount: result.rebufferCount, rebufferMs: result.rebufferMs,
        health: result.health});
    } else show(text('正在播放 ', 'Playing ') + file.name);
  } catch (error) {
    if (id === playId) show({ error: error.message });
  } finally { if (id === playId) inputBusy(false); }
});

stop.addEventListener('click', async () => {
  const id = ++playId;
  inputBusy(true);
  try {
    await player.stop();
    show(text('声音已停止。', 'Playback stopped.'));
  } catch (error) { show({ error: error.message }); }
  finally { if (id === playId) inputBusy(false); }
});

if (['v8','v8.5'].includes(bootstrap.pipeline)) {
  const profiles = document.querySelector('#profiles'); profiles.replaceChildren();
  for (const style of ['C', 'M', 'J']) {
    const button = document.createElement('button'); button.dataset.profile = style;
    button.textContent = style; profiles.append(button);
  }
  const label = document.createElement('label');
  label.textContent = text('情绪 ', 'Emotion ');
  const select = document.createElement('select');
  for (const emotion of bootstrap.emotions) select.add(new Option(emotion, emotion));
  select.value = mouth.emotion;
  const strength = document.createElement('input');
  strength.type='range'; strength.min='0'; strength.max='1'; strength.step='0.01';
  strength.value=String(mouth.strength ?? 1);
  strength.setAttribute('aria-label',text('情绪幅度', 'Emotion strength'));
  strength.addEventListener('input', async () => {
    try { await player.setEmotion(select.value, Number(strength.value)); }
    catch (error) { show({error:error.message}); }
  });
  select.addEventListener('change', async () => {
    try { show(await player.setEmotion(select.value, Number(strength.value))); }
    catch (error) { select.value = player.getMouthConfiguration().emotion; show({error: error.message}); }
  });
  label.append(select,strength); profiles.after(label);
  if (bootstrap.pipeline === 'v8.5') {
    const pose = document.createElement('input'), reset = document.createElement('button');
    const library = document.createElement('select');
    const defaults = text('默认姿态','Default pose');
    let currentPose = player.v85PoseId || '';
    function changeHead(control, fn) {
      headInputs.push(control);
      return async () => {
        if (control.disabled || expired || changing) return;
        changing = true;
        inputBusy(true);
        try { await fn(); }
        catch (error) { show({error:error.message}); }
        finally { changing = false; inputBusy(false); }
      };
    }
    function selectPose(value, file) {
      currentPose = value;
      library.querySelector('[value="file"]')?.remove();
      if (file) library.add(new Option(file.name,'file'));
      library.value = value;
    }
    pose.type='file'; pose.accept='.json'; pose.setAttribute('aria-label',text('外部姿态', 'External pose'));
    pose.onchange = changeHead(pose, async () => {
      const file = pose.files[0];
      pose.value = '';
      if (!file) return;
      if (file.size > 64*1024*1024) throw Error(text('姿态文件过大','Pose file is too large'));
      show(await player.setV85Pose(await file.text()));
      selectPose('file',file);
    });
    reset.textContent = text('恢复默认姿态','Restore default pose');
    reset.onclick = changeHead(reset, async () => {
      show(await player.setV85Pose(null));
      selectPose('');
    });
    label.after(pose,reset);
    if (player.setV85Eyes) {
      const eyeLabel = document.createElement('label'), eye = document.createElement('select');
      eyeLabel.textContent = text('眼部驱动 ', 'Eye motion ');
      eye.add(new Option(text('A2F + 自动眨眼','A2F + auto blink'),'auto'));
      eye.add(new Option(text('仅 A2F 模型','A2F model only'),'native'));
      if (player.manifest.runtime.hosted.whole_head.frames > 1) {
        eye.add(new Option(text('保留模板眼神和眨眼','Keep template eye motion'),'template'));
      }
      const initial = player.manifest.runtime.v85_eyes;
      let active = initial?.mode === 'template' ? 'template' : initial?.blink ?? 'auto';
      eye.value = active;
      eye.onchange = changeHead(eye, async () => {
        const choice = eye.value;
        try {
          show(await player.setV85Eyes(choice === 'template' ? 'template' : 'a2f', choice === 'native' ? 'native' : 'auto'));
          active = choice;
        } finally { eye.value = active; }
      });
      eyeLabel.append(eye); pose.before(eyeLabel);
    }
    if (player.listV85Poses && player.setV85PublicPose) {
      const poseLabel = document.createElement('label');
      poseLabel.textContent = text('公共姿态库 ', 'Public poses ');
      library.add(new Option(defaults,''));
      try {
        const entries = await player.listV85Poses();
        for (const row of entries) library.add(new Option(row.id + ' · ' + row.duration.toFixed(1) + ' s',row.id));
        library.value = currentPose;
        library.onchange = changeHead(library, async () => {
          const id = library.value;
          try {
            if (id === 'file') return;
            show(await player.setV85PublicPose(id || null));
            selectPose(id);
          } finally { library.value = currentPose; }
        });
        poseLabel.append(library); pose.before(poseLabel);
      } catch (error) { show({error:error.message}); }
    }
  }
  // A mode change reuses this session. The loaded SDK chooses the available
  // adapter. Observe the actual choice in the playback result.
  if (typeof player.setV8Backend === 'function') {
    const box = document.createElement('label');
    box.textContent = text('推理 / 合成 ', 'Inference / composition ');
    mode = document.createElement('select');
    const options = {
      auto: { backend: 'auto', presentation: 'auto' },
      wasm: { backend: 'wasm', presentation: 'auto' },
      canvas: { backend: 'wasm', presentation: 'canvas2d' }
    };
    const auto = text('自动', 'Auto');
    mode.add(new Option(auto, 'auto'));
    mode.add(new Option('WASM / ' + auto, 'wasm'));
    mode.add(new Option('WASM / Canvas2D', 'canvas'));
    let selected = 'auto';
    mode.addEventListener('change', async () => {
      if (mode.disabled || expired) return;
      changing = stop.disabled = select.disabled = true;
      inputBusy(true);
      try {
        const next = mode.value;
        const health = await player.setV8Backend(options[next]);
        selected = next;
        show({health});
      } catch (error) {
        mode.value = selected;
        show({error: error.message});
      } finally {
        changing = false;
        stop.disabled = select.disabled = expired;
        inputBusy(false);
      }
    });
    box.append(mode);
    label.after(box);
  }
} else {
  const profiles = document.querySelector('#profiles');
  for (const name of ['C', 'G', 'H', 'I']) {
    const button = document.createElement('button'); button.dataset.profile = name;
    button.textContent = name; profiles.append(button);
  }
}

document.querySelector('#profiles').addEventListener('click', async event => {
  if (expired || changing) return;
  const profile = event.target.dataset.profile;
  if (!profile) return;
  try {
    if (['v8','v8.5'].includes(bootstrap.pipeline)) {
      if (typeof player.setStyle !== 'function') throw new Error('Loaded SDK does not expose native V8 styles');
      await player.setStyle(profile);
    } else await player.setProfile(profile);
    show(player.getMouthConfiguration());
  } catch (error) {
    show({ error: error.message });
  }
});

