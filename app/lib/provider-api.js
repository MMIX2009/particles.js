'use strict';

const { getProvider, buildInput } = require('./providers');

const FAL_QUEUE = 'https://queue.fal.run';
const FAL_REST = 'https://rest.fal.ai';
const REPLICATE_API = 'https://api.replicate.com/v1';

class ProviderError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ProviderError';
    this.status = status || 502;
  }
}

function authHeader(providerId, apiKey) {
  return providerId === 'fal' ? `Key ${apiKey}` : `Bearer ${apiKey}`;
}

async function readError(response) {
  let body = '';
  try {
    body = await response.text();
  } catch (_) {
    /* ignore */
  }
  try {
    const parsed = JSON.parse(body);
    const detail = parsed.detail || parsed.error || parsed.message || parsed.title;
    if (typeof detail === 'string') return detail;
    if (detail) return JSON.stringify(detail);
  } catch (_) {
    /* not JSON */
  }
  return body.slice(0, 500) || `HTTP ${response.status}`;
}

/**
 * Uploads one file to the provider's own storage and returns a URL the model
 * can read. Both models take URLs, not bytes, so this is always step one.
 */
async function uploadFile(providerId, apiKey, { buffer, filename, contentType }) {
  if (providerId === 'fal') {
    const initiate = await fetch(
      `${FAL_REST}/storage/upload/initiate?storage_type=fal-cdn-v3`,
      {
        method: 'POST',
        headers: {
          Authorization: authHeader('fal', apiKey),
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ file_name: filename, content_type: contentType })
      }
    );
    if (!initiate.ok) {
      throw new ProviderError(`fal.ai upload failed: ${await readError(initiate)}`, initiate.status);
    }
    const { upload_url: uploadUrl, file_url: fileUrl } = await initiate.json();
    const put = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': contentType },
      body: buffer
    });
    if (!put.ok) {
      throw new ProviderError(`fal.ai upload failed: ${await readError(put)}`, put.status);
    }
    return fileUrl;
  }

  const form = new FormData();
  form.append('content', new File([buffer], filename, { type: contentType }));
  const response = await fetch(`${REPLICATE_API}/files`, {
    method: 'POST',
    headers: { Authorization: authHeader('replicate', apiKey) },
    body: form
  });
  if (!response.ok) {
    throw new ProviderError(`Replicate upload failed: ${await readError(response)}`, response.status);
  }
  const file = await response.json();
  const url = file.urls && file.urls.get;
  if (!url) throw new ProviderError('Replicate upload returned no file URL.');
  return url;
}

/** Submits a generation and returns the handles needed to follow it. */
async function submit(providerId, apiKey, request) {
  const provider = getProvider(providerId);
  const input = buildInput(providerId, request);

  if (providerId === 'fal') {
    const response = await fetch(`${FAL_QUEUE}/${provider.model}`, {
      method: 'POST',
      headers: {
        Authorization: authHeader('fal', apiKey),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(input)
    });
    if (!response.ok) {
      throw new ProviderError(`fal.ai rejected the request: ${await readError(response)}`, response.status);
    }
    const queued = await response.json();
    return {
      input,
      remoteId: queued.request_id,
      statusUrl: queued.status_url || `${FAL_QUEUE}/${provider.model}/requests/${queued.request_id}/status`,
      resultUrl: queued.response_url || `${FAL_QUEUE}/${provider.model}/requests/${queued.request_id}`,
      cancelUrl: queued.cancel_url || `${FAL_QUEUE}/${provider.model}/requests/${queued.request_id}/cancel`
    };
  }

  const response = await fetch(`${REPLICATE_API}/models/${provider.model}/predictions`, {
    method: 'POST',
    headers: {
      Authorization: authHeader('replicate', apiKey),
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ input })
  });
  if (!response.ok) {
    throw new ProviderError(`Replicate rejected the request: ${await readError(response)}`, response.status);
  }
  const prediction = await response.json();
  return {
    input,
    remoteId: prediction.id,
    statusUrl: (prediction.urls && prediction.urls.get) || `${REPLICATE_API}/predictions/${prediction.id}`,
    resultUrl: (prediction.urls && prediction.urls.get) || `${REPLICATE_API}/predictions/${prediction.id}`,
    cancelUrl: (prediction.urls && prediction.urls.cancel) || `${REPLICATE_API}/predictions/${prediction.id}/cancel`
  };
}

function replicateOutputUrl(output) {
  if (!output) return null;
  if (typeof output === 'string') return output;
  if (Array.isArray(output)) return replicateOutputUrl(output[output.length - 1]);
  if (typeof output === 'object' && typeof output.url === 'string') return output.url;
  return null;
}

/**
 * One status check. Returns { state, logs, videoUrl, seed, queuePosition, error }
 * where state is 'queued' | 'running' | 'succeeded' | 'failed' | 'canceled'.
 */
async function checkStatus(providerId, apiKey, handles) {
  if (providerId === 'fal') {
    const response = await fetch(`${handles.statusUrl}?logs=1`, {
      headers: { Authorization: authHeader('fal', apiKey) }
    });
    if (!response.ok) {
      throw new ProviderError(`fal.ai status check failed: ${await readError(response)}`, response.status);
    }
    const status = await response.json();
    const logs = (status.logs || []).map((entry) => entry.message).filter(Boolean);

    if (status.status === 'COMPLETED') {
      const result = await fetch(handles.resultUrl, {
        headers: { Authorization: authHeader('fal', apiKey) }
      });
      if (!result.ok) {
        return { state: 'failed', logs, error: await readError(result) };
      }
      const payload = await result.json();
      const videoUrl = payload.video && payload.video.url;
      if (!videoUrl) return { state: 'failed', logs, error: 'fal.ai returned no video URL.' };
      return { state: 'succeeded', logs, videoUrl, seed: payload.seed };
    }
    if (status.status === 'IN_PROGRESS') return { state: 'running', logs };
    if (status.status === 'IN_QUEUE') {
      return { state: 'queued', logs, queuePosition: status.queue_position };
    }
    return { state: 'failed', logs, error: `Unexpected fal.ai status: ${status.status}` };
  }

  const response = await fetch(handles.statusUrl, {
    headers: { Authorization: authHeader('replicate', apiKey) }
  });
  if (!response.ok) {
    throw new ProviderError(`Replicate status check failed: ${await readError(response)}`, response.status);
  }
  const prediction = await response.json();
  const logs = (prediction.logs || '').split('\n').filter(Boolean);

  switch (prediction.status) {
    case 'succeeded': {
      const videoUrl = replicateOutputUrl(prediction.output);
      if (!videoUrl) return { state: 'failed', logs, error: 'Replicate returned no video URL.' };
      return { state: 'succeeded', logs, videoUrl, seed: prediction.input && prediction.input.seed };
    }
    case 'failed':
      return { state: 'failed', logs, error: prediction.error || 'Replicate reported a failure.' };
    case 'canceled':
      return { state: 'canceled', logs };
    case 'processing':
      return { state: 'running', logs };
    default:
      return { state: 'queued', logs };
  }
}

async function cancel(providerId, apiKey, handles) {
  const response = await fetch(handles.cancelUrl, {
    method: providerId === 'fal' ? 'PUT' : 'POST',
    headers: { Authorization: authHeader(providerId, apiKey) }
  });
  // Already-finished jobs answer 4xx; that is not worth surfacing as an error.
  return response.ok;
}

module.exports = { ProviderError, uploadFile, submit, checkStatus, cancel, replicateOutputUrl };
