'use strict';

/**
 * Everything provider-specific lives here: capabilities the UI reads, request
 * bodies the server sends, and the small shape differences between the two
 * Seedance 2.5 hosts (fal.ai and Replicate).
 */

const DURATIONS = ['auto'].concat(
  Array.from({ length: 27 }, (_, i) => String(i + 4)) // 4 .. 30
);

const PROVIDERS = {
  fal: {
    id: 'fal',
    label: 'fal.ai',
    model: 'bytedance/seedance-2.5/reference-to-video',
    keyName: 'FAL_KEY',
    keyUrl: 'https://fal.ai/dashboard/keys',
    resolutions: ['480p', '720p'],
    aspectRatios: ['auto', '21:9', '16:9', '4:3', '1:1', '3:4', '9:16'],
    durations: DURATIONS,
    limits: { images: 30, videos: 10, audios: 10, total: 50 }
  },
  replicate: {
    id: 'replicate',
    label: 'Replicate',
    model: 'bytedance/seedance-2.5',
    keyName: 'REPLICATE_API_TOKEN',
    keyUrl: 'https://replicate.com/account/api-tokens',
    resolutions: ['480p', '720p', '1080p'],
    aspectRatios: ['auto', '21:9', '16:9', '4:3', '1:1', '3:4', '9:16'],
    durations: DURATIONS,
    limits: { images: 30, videos: 10, audios: 10, total: 50 }
  }
};

const DEFAULT_SETTINGS = {
  duration: 'auto',
  resolution: '720p',
  aspectRatio: 'auto',
  generateAudio: true,
  seed: ''
};

function getProvider(id) {
  const provider = PROVIDERS[id];
  if (!provider) throw new Error(`Unknown provider: ${id}`);
  return provider;
}

/** Reference tokens are positional: the 2nd image is [Image2]. */
function referenceToken(kind, index) {
  const label = { image: 'Image', video: 'Video', audio: 'Audio' }[kind];
  return `[${label}${index + 1}]`;
}

function normalizeSettings(raw = {}) {
  const settings = Object.assign({}, DEFAULT_SETTINGS, raw);
  settings.duration = String(settings.duration || 'auto');
  settings.generateAudio = settings.generateAudio !== false;
  return settings;
}

/**
 * A generation request as the browser sends it, validated against the chosen
 * provider. Returns a list of human-readable problems (empty when valid).
 */
function validate(providerId, request) {
  const problems = [];
  let provider;
  try {
    provider = getProvider(providerId);
  } catch (err) {
    return [err.message];
  }

  const prompt = (request.prompt || '').trim();
  if (!prompt) problems.push('A prompt is required.');
  if (prompt.length > 4000) problems.push('Prompt is longer than 4000 characters.');

  const images = request.imageUrls || [];
  const videos = request.videoUrls || [];
  const audios = request.audioUrls || [];
  const { limits } = provider;

  if (images.length > limits.images) problems.push(`At most ${limits.images} reference images.`);
  if (videos.length > limits.videos) problems.push(`At most ${limits.videos} reference videos.`);
  if (audios.length > limits.audios) problems.push(`At most ${limits.audios} reference audio clips.`);
  if (images.length + videos.length + audios.length > limits.total) {
    problems.push(`At most ${limits.total} reference inputs in total.`);
  }
  if (!images.length && !videos.length) {
    problems.push('Add at least one reference — a video, an image, or both.');
  }

  const settings = normalizeSettings(request.settings);
  if (!provider.resolutions.includes(settings.resolution)) {
    problems.push(`${provider.label} supports these resolutions: ${provider.resolutions.join(', ')}.`);
  }
  if (!provider.aspectRatios.includes(settings.aspectRatio)) {
    problems.push(`Unsupported aspect ratio: ${settings.aspectRatio}.`);
  }
  if (!provider.durations.includes(settings.duration)) {
    problems.push('Duration must be "auto" or 4-30 seconds.');
  }
  if (settings.seed !== '' && settings.seed !== null && settings.seed !== undefined) {
    if (!Number.isInteger(Number(settings.seed))) problems.push('Seed must be a whole number.');
  }

  return problems;
}

/** fal.ai: string durations, "auto" aspect ratio, *_urls arrays. */
function buildFalInput(request) {
  const settings = normalizeSettings(request.settings);
  const input = {
    prompt: (request.prompt || '').trim(),
    resolution: settings.resolution,
    duration: settings.duration,
    aspect_ratio: settings.aspectRatio,
    generate_audio: settings.generateAudio
  };
  if ((request.imageUrls || []).length) input.image_urls = request.imageUrls;
  if ((request.videoUrls || []).length) input.video_urls = request.videoUrls;
  if ((request.audioUrls || []).length) input.audio_urls = request.audioUrls;
  if (settings.seed !== '' && settings.seed !== null && settings.seed !== undefined) {
    input.seed = Number(settings.seed);
  }
  return input;
}

/** Replicate: integer duration (-1 = auto), "adaptive" aspect ratio, reference_* arrays. */
function buildReplicateInput(request) {
  const settings = normalizeSettings(request.settings);
  const input = {
    prompt: (request.prompt || '').trim(),
    resolution: settings.resolution,
    duration: settings.duration === 'auto' ? -1 : Number(settings.duration),
    aspect_ratio: settings.aspectRatio === 'auto' ? 'adaptive' : settings.aspectRatio,
    generate_audio: settings.generateAudio
  };
  if ((request.imageUrls || []).length) input.reference_images = request.imageUrls;
  if ((request.videoUrls || []).length) input.reference_videos = request.videoUrls;
  if ((request.audioUrls || []).length) input.reference_audios = request.audioUrls;
  if (settings.seed !== '' && settings.seed !== null && settings.seed !== undefined) {
    input.seed = Number(settings.seed);
  }
  return input;
}

function buildInput(providerId, request) {
  return providerId === 'fal' ? buildFalInput(request) : buildReplicateInput(request);
}

/** Capabilities the browser needs, with no secrets in them. */
function publicCapabilities() {
  const out = {};
  for (const [id, p] of Object.entries(PROVIDERS)) {
    out[id] = {
      id,
      label: p.label,
      model: p.model,
      keyName: p.keyName,
      keyUrl: p.keyUrl,
      resolutions: p.resolutions,
      aspectRatios: p.aspectRatios,
      durations: p.durations,
      limits: p.limits
    };
  }
  return out;
}

module.exports = {
  PROVIDERS,
  DEFAULT_SETTINGS,
  getProvider,
  referenceToken,
  normalizeSettings,
  validate,
  buildInput,
  buildFalInput,
  buildReplicateInput,
  publicCapabilities
};
