'use strict';

const $ = (id) => document.getElementById(id);

const KIND_LABEL = { video: 'Video', image: 'Image', audio: 'Audio' };
const STORE = {
  key: (provider) => `seedance.key.${provider}`,
  provider: 'seedance.provider',
  prompt: 'seedance.prompt',
  settings: 'seedance.settings'
};

const state = {
  config: null,
  provider: 'fal',
  files: [],
  job: null,
  pollTimer: null,
  elapsedTimer: null,
  busy: false
};

let fileSeq = 0;

/* ---------------------------------------------------------------- helpers */

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function formatDuration(ms) {
  const total = Math.round(ms / 1000);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function filesOf(kind) {
  return state.files.filter((f) => f.kind === kind);
}

function tokenFor(file) {
  const index = filesOf(file.kind).indexOf(file);
  return `[${KIND_LABEL[file.kind]}${index + 1}]`;
}

function providerConfig() {
  return state.config.providers[state.provider];
}

function apiKey() {
  return $('api-key').value.trim();
}

function requestHeaders(extra = {}) {
  const headers = Object.assign({}, extra);
  const key = apiKey();
  if (key) headers['x-api-key'] = key;
  return headers;
}

async function asJson(response) {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `Request failed (HTTP ${response.status}).`);
  return payload;
}

/* ------------------------------------------------------------------ files */

function addFiles(kind, fileList) {
  const limitKey = { video: 'videos', image: 'images', audio: 'audios' }[kind];
  const limit = providerConfig().limits[limitKey];
  const maxBytes = state.config.maxUploadBytes;

  for (const file of fileList) {
    if (filesOf(kind).length >= limit) {
      showError(`${providerConfig().label} accepts at most ${limit} reference ${kind}s.`);
      break;
    }
    if (file.size > maxBytes) {
      showError(`${file.name} is ${formatBytes(file.size)} — over the ${formatBytes(maxBytes)} upload limit.`);
      continue;
    }
    state.files.push({
      id: `f${++fileSeq}`,
      kind,
      file,
      name: file.name,
      size: file.size,
      previewUrl: kind === 'image' ? URL.createObjectURL(file) : null,
      uploaded: {},
      status: 'ready'
    });
  }
  render();
}

function removeFile(id) {
  const index = state.files.findIndex((f) => f.id === id);
  if (index === -1) return;
  const [file] = state.files.splice(index, 1);
  if (file.previewUrl) URL.revokeObjectURL(file.previewUrl);
  render();
}

function moveFile(id, delta) {
  const file = state.files.find((f) => f.id === id);
  if (!file) return;
  const siblings = filesOf(file.kind);
  const at = siblings.indexOf(file);
  const target = siblings[at + delta];
  if (!target) return;
  const a = state.files.indexOf(file);
  const b = state.files.indexOf(target);
  state.files[a] = target;
  state.files[b] = file;
  render();
}

function insertToken(token) {
  const box = $('prompt');
  const start = box.selectionStart ?? box.value.length;
  const end = box.selectionEnd ?? box.value.length;
  const needsSpace = start > 0 && !/\s$/.test(box.value.slice(0, start));
  const text = (needsSpace ? ' ' : '') + token;
  box.value = box.value.slice(0, start) + text + box.value.slice(end);
  const caret = start + text.length;
  box.focus();
  box.setSelectionRange(caret, caret);
  localStorage.setItem(STORE.prompt, box.value);
}

/* --------------------------------------------------------------- rendering */

function fileCard(file) {
  const li = document.createElement('li');
  li.className = `file-card${file.kind === 'image' ? ' image' : ''}`;
  li.dataset.status = file.status;

  if (file.previewUrl) {
    const img = document.createElement('img');
    img.src = file.previewUrl;
    img.alt = file.name;
    li.appendChild(img);
  }

  const body = document.createElement('div');
  body.className = 'file-body';

  const token = document.createElement('button');
  token.type = 'button';
  token.className = 'token';
  token.textContent = tokenFor(file);
  token.title = 'Insert this token into the prompt';
  token.addEventListener('click', () => insertToken(tokenFor(file)));
  body.appendChild(token);

  const name = document.createElement('span');
  name.className = 'file-name';
  name.textContent = file.name;
  name.title = file.name;
  body.appendChild(name);

  const meta = document.createElement('span');
  meta.className = 'muted small';
  meta.textContent = file.status === 'ready' ? formatBytes(file.size) : file.status;
  body.appendChild(meta);

  li.appendChild(body);

  const controls = document.createElement('div');
  controls.className = 'file-controls';
  const siblings = filesOf(file.kind);
  if (siblings.length > 1) {
    for (const [label, delta, title] of [['↑', -1, 'Move earlier'], ['↓', 1, 'Move later']]) {
      const move = document.createElement('button');
      move.type = 'button';
      move.className = 'icon-btn';
      move.textContent = label;
      move.title = title;
      move.addEventListener('click', () => moveFile(file.id, delta));
      controls.appendChild(move);
    }
  }
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'icon-btn';
  remove.textContent = '×';
  remove.title = 'Remove';
  remove.addEventListener('click', () => removeFile(file.id));
  controls.appendChild(remove);
  li.appendChild(controls);

  return li;
}

function renderList(kind, listId, countId) {
  const list = $(listId);
  list.replaceChildren();
  const files = filesOf(kind);
  for (const file of files) list.appendChild(fileCard(file));
  if (countId) {
    const limit = providerConfig().limits[{ video: 'videos', image: 'images', audio: 'audios' }[kind]];
    $(countId).textContent = files.length ? `${files.length} of ${limit}` : '';
  }
}

function renderTokens() {
  const row = $('token-row');
  row.replaceChildren();
  for (const file of state.files) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'token';
    button.textContent = tokenFor(file);
    button.title = file.name;
    button.addEventListener('click', () => insertToken(tokenFor(file)));
    row.appendChild(button);
  }
  row.hidden = state.files.length === 0;
}

function render() {
  renderList('video', 'video-list', 'video-count');
  renderList('image', 'image-list', 'image-count');
  renderList('audio', 'audio-list', null);
  renderTokens();
}

function setStatus(status, text) {
  const pill = $('status-pill');
  pill.dataset.state = status;
  pill.textContent = text || status;
}

function showError(message) {
  const box = $('error');
  box.textContent = message;
  box.hidden = !message;
}

function setBusy(busy) {
  state.busy = busy;
  $('generate-btn').disabled = busy;
  $('generate-btn').textContent = busy ? 'Working…' : 'Generate video';
  $('cancel-btn').hidden = !busy;
}

function setNote(text) {
  $('action-note').textContent = text || '';
}

/* -------------------------------------------------------------- providers */

function applyProvider(providerId) {
  state.provider = providerId;
  localStorage.setItem(STORE.provider, providerId);
  const config = providerConfig();

  for (const button of document.querySelectorAll('.segment')) {
    const active = button.dataset.provider === providerId;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-checked', String(active));
  }

  $('key-label').textContent = config.keyName;
  $('api-key').value = localStorage.getItem(STORE.key(providerId)) || '';
  $('key-hint').innerHTML = state.config.keyInEnv[providerId]
    ? `A key is set in the server environment — leave this blank to use it. <a href="${config.keyUrl}" target="_blank" rel="noopener">Manage keys</a>`
    : `Stored in this browser only, sent to the local server for each request. <a href="${config.keyUrl}" target="_blank" rel="noopener">Get a key</a>`;

  fillSelect('resolution', config.resolutions);
  fillSelect('aspect', config.aspectRatios, (value) => (value === 'auto' ? 'auto (match input)' : value));
  fillSelect('duration', config.durations, (value) => (value === 'auto' ? 'auto' : `${value}s`));
  restoreSettings();
  setNote(`Model: ${config.model}`);
  render();
}

function fillSelect(id, values, label = (v) => v) {
  const select = $(id);
  const previous = select.value;
  select.replaceChildren();
  for (const value of values) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label(value);
    select.appendChild(option);
  }
  if (values.includes(previous)) select.value = previous;
}

function currentSettings() {
  return {
    duration: $('duration').value,
    resolution: $('resolution').value,
    aspectRatio: $('aspect').value,
    generateAudio: $('generate-audio').checked,
    seed: $('seed').value.trim()
  };
}

function restoreSettings() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(STORE.settings) || '{}');
  } catch (_) {
    saved = {};
  }
  const config = providerConfig();
  const defaults = state.config.defaults;
  $('duration').value = config.durations.includes(saved.duration) ? saved.duration : defaults.duration;
  $('resolution').value = config.resolutions.includes(saved.resolution) ? saved.resolution : defaults.resolution;
  $('aspect').value = config.aspectRatios.includes(saved.aspectRatio) ? saved.aspectRatio : defaults.aspectRatio;
  $('generate-audio').checked = saved.generateAudio !== false;
  $('seed').value = saved.seed || '';
}

function saveSettings() {
  localStorage.setItem(STORE.settings, JSON.stringify(currentSettings()));
}

/* ------------------------------------------------------------- generation */

async function uploadPending() {
  const pending = state.files.filter((f) => !f.uploaded[state.provider]);
  let done = 0;
  for (const file of pending) {
    file.status = `uploading… (${++done}/${pending.length})`;
    render();
    const response = await fetch(`/api/upload?provider=${state.provider}`, {
      method: 'POST',
      headers: requestHeaders({
        'Content-Type': file.file.type || 'application/octet-stream',
        'x-filename': encodeURIComponent(file.name).replace(/%20/g, ' ')
      }),
      body: file.file
    });
    let payload;
    try {
      payload = await asJson(response);
    } catch (err) {
      file.status = 'upload failed';
      render();
      throw err;
    }
    file.uploaded[state.provider] = payload.url;
    file.status = 'ready';
    render();
  }
}

function urlsFor(kind) {
  return filesOf(kind).map((f) => f.uploaded[state.provider]).filter(Boolean);
}

async function generate() {
  showError('');
  if (state.busy) return;

  const prompt = $('prompt').value.trim();
  if (!prompt) return showError('Write a prompt first.');
  if (!filesOf('video').length && !filesOf('image').length) {
    return showError('Add at least one video or image reference.');
  }
  if (!apiKey() && !state.config.keyInEnv[state.provider]) {
    return showError(`Add your ${providerConfig().label} API key.`);
  }

  setBusy(true);
  setStatus('uploading', 'uploading');
  resetResult();

  try {
    await uploadPending();
    setStatus('queued', 'submitting');

    const job = await asJson(
      await fetch('/api/generate', {
        method: 'POST',
        headers: requestHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          provider: state.provider,
          prompt,
          imageUrls: urlsFor('image'),
          videoUrls: urlsFor('video'),
          audioUrls: urlsFor('audio'),
          settings: currentSettings()
        })
      })
    );
    trackJob(job);
  } catch (err) {
    setBusy(false);
    setStatus('failed', 'failed');
    showError(err.message);
  }
}

function resetResult() {
  const video = $('result-video');
  video.hidden = true;
  video.removeAttribute('src');
  $('placeholder').hidden = false;
  $('result-actions').hidden = true;
  $('result-meta').hidden = true;
  $('logs-box').hidden = true;
  $('logs').textContent = '';
}

function trackJob(job) {
  state.job = job;
  const startedAt = Date.now();
  clearInterval(state.elapsedTimer);
  state.elapsedTimer = setInterval(() => {
    $('meta-elapsed').textContent = `elapsed ${formatDuration(Date.now() - startedAt)}`;
    $('result-meta').hidden = false;
  }, 1000);
  $('meta-provider').textContent = `${providerConfig().label} · ${providerConfig().model}`;
  pollJob(job.id);
}

async function pollJob(id) {
  clearTimeout(state.pollTimer);
  try {
    const job = await asJson(await fetch(`/api/jobs/${id}`));
    state.job = job;
    updateJobUi(job);
    if (job.state === 'queued' || job.state === 'running') {
      state.pollTimer = setTimeout(() => pollJob(id), 2500);
      return;
    }
  } catch (err) {
    showError(err.message);
    setStatus('failed', 'failed');
  }
  clearInterval(state.elapsedTimer);
  setBusy(false);
}

function updateJobUi(job) {
  if (job.logs && job.logs.length) {
    $('logs-box').hidden = false;
    $('logs').textContent = job.logs.join('\n');
  }
  if (job.state === 'queued') {
    setStatus('queued', job.queuePosition != null ? `queued · #${job.queuePosition}` : 'queued');
    return;
  }
  if (job.state === 'running') return setStatus('running', 'rendering');
  if (job.state === 'canceled') return setStatus('canceled', 'canceled');
  if (job.state === 'failed') {
    setStatus('failed', 'failed');
    showError(job.error || 'The provider reported a failure.');
    return;
  }

  setStatus('succeeded', 'done');
  const video = $('result-video');
  video.src = job.videoUrl;
  video.hidden = false;
  $('placeholder').hidden = true;
  $('result-actions').hidden = false;
  $('download-btn').href = `/api/download?url=${encodeURIComponent(job.videoUrl)}&filename=seedance-${job.id.slice(0, 8)}.mp4`;
  $('open-btn').href = job.videoUrl;
  $('meta-seed').textContent = job.seed != null ? `seed ${job.seed}` : '';
}

async function cancelJob() {
  if (!state.job) return;
  clearTimeout(state.pollTimer);
  try {
    await fetch(`/api/jobs/${state.job.id}/cancel`, { method: 'POST' });
  } catch (_) {
    /* the job is being abandoned either way */
  }
  clearInterval(state.elapsedTimer);
  setBusy(false);
  setStatus('canceled', 'canceled');
}

/* ------------------------------------------------------------------ setup */

function wireDropzone(zoneId, inputId, kind) {
  const zone = $(zoneId);
  const input = $(inputId);
  zone.addEventListener('click', () => input.click());
  zone.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      input.click();
    }
  });
  input.addEventListener('change', () => {
    addFiles(kind, input.files);
    input.value = '';
  });
  for (const type of ['dragenter', 'dragover']) {
    zone.addEventListener(type, (event) => {
      event.preventDefault();
      zone.classList.add('is-over');
    });
  }
  for (const type of ['dragleave', 'drop']) {
    zone.addEventListener(type, (event) => {
      event.preventDefault();
      zone.classList.remove('is-over');
    });
  }
  zone.addEventListener('drop', (event) => {
    if (event.dataTransfer && event.dataTransfer.files.length) addFiles(kind, event.dataTransfer.files);
  });
}

async function init() {
  state.config = await asJson(await fetch('/api/config'));

  wireDropzone('video-drop', 'video-input', 'video');
  wireDropzone('image-drop', 'image-input', 'image');
  wireDropzone('audio-drop', 'audio-input', 'audio');

  for (const button of document.querySelectorAll('.segment')) {
    button.addEventListener('click', () => applyProvider(button.dataset.provider));
  }

  $('api-key').addEventListener('input', (event) => {
    localStorage.setItem(STORE.key(state.provider), event.target.value.trim());
  });
  $('key-reveal').addEventListener('click', () => {
    const field = $('api-key');
    const hidden = field.type === 'password';
    field.type = hidden ? 'text' : 'password';
    $('key-reveal').textContent = hidden ? 'hide' : 'show';
  });

  $('prompt').value = localStorage.getItem(STORE.prompt) || '';
  $('prompt').addEventListener('input', (event) => localStorage.setItem(STORE.prompt, event.target.value));
  $('template-btn').addEventListener('click', () => {
    if ($('prompt').value.trim() && !confirm('Replace the current prompt with the VFX template?')) return;
    $('prompt').value = window.VFX_TEMPLATE;
    localStorage.setItem(STORE.prompt, $('prompt').value);
    $('prompt').focus();
  });
  $('clear-prompt-btn').addEventListener('click', () => {
    $('prompt').value = '';
    localStorage.removeItem(STORE.prompt);
  });

  for (const id of ['duration', 'resolution', 'aspect', 'seed', 'generate-audio']) {
    $(id).addEventListener('change', saveSettings);
  }

  $('generate-btn').addEventListener('click', generate);
  $('cancel-btn').addEventListener('click', cancelJob);

  applyProvider(localStorage.getItem(STORE.provider) || 'fal');
  setStatus('idle', 'idle');
}

init().catch((err) => {
  showError(`Could not reach the local server: ${err.message}`);
});
