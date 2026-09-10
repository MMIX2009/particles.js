'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const api = require('../lib/provider-api');

/** Records every fetch and answers from a queue of canned responses. */
function stubFetch(responses) {
  const calls = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    const next = responses.shift();
    if (!next) throw new Error(`Unexpected fetch to ${url}`);
    return {
      ok: next.status === undefined || next.status < 400,
      status: next.status || 200,
      headers: new Headers(next.headers || {}),
      json: async () => next.body,
      text: async () => JSON.stringify(next.body)
    };
  };
  return { calls, restore: () => { globalThis.fetch = original; } };
}

const request = {
  prompt: 'The subject of [Video1] with the face from [Image1].',
  videoUrls: ['https://cdn.example/plate.mp4'],
  imageUrls: ['https://cdn.example/face.jpg'],
  settings: { duration: '8', resolution: '720p', aspectRatio: '16:9', generateAudio: true, seed: '' }
};

test('fal upload initiates then PUTs the bytes', async () => {
  const stub = stubFetch([
    { body: { upload_url: 'https://upload.fal/put', file_url: 'https://v3b.fal.media/files/a/clip.mp4' } },
    { body: {} }
  ]);
  try {
    const url = await api.uploadFile('fal', 'k-123', {
      buffer: Buffer.from('bytes'),
      filename: 'clip.mp4',
      contentType: 'video/mp4'
    });
    assert.equal(url, 'https://v3b.fal.media/files/a/clip.mp4');
    assert.match(stub.calls[0].url, /rest\.fal\.ai\/storage\/upload\/initiate\?storage_type=fal-cdn-v3/);
    assert.equal(stub.calls[0].options.headers.Authorization, 'Key k-123');
    assert.equal(stub.calls[1].url, 'https://upload.fal/put');
    assert.equal(stub.calls[1].options.method, 'PUT');
  } finally {
    stub.restore();
  }
});

test('replicate upload posts to the files API and returns the readable URL', async () => {
  const stub = stubFetch([{ body: { urls: { get: 'https://api.replicate.com/v1/files/abc' } } }]);
  try {
    const url = await api.uploadFile('replicate', 'r-123', {
      buffer: Buffer.from('bytes'),
      filename: 'face.jpg',
      contentType: 'image/jpeg'
    });
    assert.equal(url, 'https://api.replicate.com/v1/files/abc');
    assert.equal(stub.calls[0].url, 'https://api.replicate.com/v1/files');
    assert.equal(stub.calls[0].options.headers.Authorization, 'Bearer r-123');
    assert.ok(stub.calls[0].options.body instanceof FormData);
  } finally {
    stub.restore();
  }
});

test('fal submit queues the job and reports queue position, then the video', async () => {
  const stub = stubFetch([
    {
      body: {
        request_id: 'req-1',
        status_url: 'https://queue.fal.run/bytedance/seedance-2.5/requests/req-1/status',
        response_url: 'https://queue.fal.run/bytedance/seedance-2.5/requests/req-1',
        cancel_url: 'https://queue.fal.run/bytedance/seedance-2.5/requests/req-1/cancel'
      }
    },
    { body: { status: 'IN_QUEUE', queue_position: 3, logs: [] } },
    { body: { status: 'COMPLETED', logs: [{ message: 'done' }] } },
    { body: { video: { url: 'https://v3b.fal.media/files/out.mp4' }, seed: 7 } }
  ]);
  try {
    const handles = await api.submit('fal', 'k-123', request);
    assert.equal(handles.remoteId, 'req-1');
    assert.equal(stub.calls[0].url, 'https://queue.fal.run/bytedance/seedance-2.5/reference-to-video');
    const body = JSON.parse(stub.calls[0].options.body);
    assert.deepEqual(body.video_urls, request.videoUrls);
    assert.equal(body.duration, '8');

    const queued = await api.checkStatus('fal', 'k-123', handles);
    assert.equal(queued.state, 'queued');
    assert.equal(queued.queuePosition, 3);

    const done = await api.checkStatus('fal', 'k-123', handles);
    assert.equal(done.state, 'succeeded');
    assert.equal(done.videoUrl, 'https://v3b.fal.media/files/out.mp4');
    assert.equal(done.seed, 7);
    assert.deepEqual(done.logs, ['done']);
  } finally {
    stub.restore();
  }
});

test('replicate submit posts to the model endpoint and maps prediction states', async () => {
  const stub = stubFetch([
    {
      body: {
        id: 'pred-1',
        status: 'starting',
        urls: { get: 'https://api.replicate.com/v1/predictions/pred-1', cancel: 'https://api.replicate.com/v1/predictions/pred-1/cancel' }
      }
    },
    { body: { status: 'processing', logs: 'Generating video...' } },
    { body: { status: 'succeeded', output: 'https://replicate.delivery/out.mp4', input: { seed: 9 }, logs: '' } },
    { body: { status: 'failed', error: 'reference video too long', logs: '' } }
  ]);
  try {
    const handles = await api.submit('replicate', 'r-123', request);
    assert.equal(stub.calls[0].url, 'https://api.replicate.com/v1/models/bytedance/seedance-2.5/predictions');
    const body = JSON.parse(stub.calls[0].options.body);
    assert.deepEqual(body.input.reference_images, request.imageUrls);
    assert.equal(body.input.duration, 8);

    assert.equal((await api.checkStatus('replicate', 'r-123', handles)).state, 'running');

    const done = await api.checkStatus('replicate', 'r-123', handles);
    assert.equal(done.state, 'succeeded');
    assert.equal(done.videoUrl, 'https://replicate.delivery/out.mp4');

    const failed = await api.checkStatus('replicate', 'r-123', handles);
    assert.equal(failed.state, 'failed');
    assert.match(failed.error, /too long/);
  } finally {
    stub.restore();
  }
});

test('provider errors surface the upstream message', async () => {
  const stub = stubFetch([{ status: 422, body: { detail: 'image aspect ratio out of range' } }]);
  try {
    await assert.rejects(() => api.submit('fal', 'k-123', request), /aspect ratio out of range/);
  } finally {
    stub.restore();
  }
});

test('replicate output shapes all resolve to a URL', () => {
  assert.equal(api.replicateOutputUrl('https://a/1.mp4'), 'https://a/1.mp4');
  assert.equal(api.replicateOutputUrl(['https://a/1.mp4', 'https://a/2.mp4']), 'https://a/2.mp4');
  assert.equal(api.replicateOutputUrl({ url: 'https://a/3.mp4' }), 'https://a/3.mp4');
  assert.equal(api.replicateOutputUrl(null), null);
});
