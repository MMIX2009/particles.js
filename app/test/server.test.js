'use strict';

process.env.POLL_INTERVAL_MS = '50';

const test = require('node:test');
const assert = require('node:assert/strict');
const server = require('../server');

/** Answers the provider calls the server makes, in order. */
function stubFetch(responses) {
  const calls = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options = {}) => {
    // Requests the test itself makes to the local server must still go out.
    if (String(url).includes('127.0.0.1')) return original(url, options);
    calls.push({ url: String(url), options });
    const next = responses.shift() || { body: {} };
    return {
      ok: next.status === undefined || next.status < 400,
      status: next.status || 200,
      headers: new Headers({}),
      json: async () => next.body,
      text: async () => JSON.stringify(next.body)
    };
  };
  return { calls, restore: () => { globalThis.fetch = original; } };
}

function listen() {
  return new Promise((resolve) => {
    const instance = server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}`));
    instance.unref();
  });
}

test('upload, generate and poll all the way to a finished video', async (t) => {
  const base = await listen();
  const stub = stubFetch([
    // upload (fal: initiate + PUT)
    { body: { upload_url: 'https://upload.fal/put', file_url: 'https://v3b.fal.media/files/a/plate.mp4' } },
    { body: {} },
    // submit
    {
      body: {
        request_id: 'req-9',
        status_url: 'https://queue.fal.run/x/status',
        response_url: 'https://queue.fal.run/x',
        cancel_url: 'https://queue.fal.run/x/cancel'
      }
    },
    // first poll: still rendering
    { body: { status: 'IN_PROGRESS', logs: [{ message: 'rendering' }] } },
    // second poll: complete, then the result payload
    { body: { status: 'COMPLETED', logs: [{ message: 'done' }] } },
    { body: { video: { url: 'https://v3b.fal.media/files/out.mp4' }, seed: 5 } }
  ]);
  t.after(() => {
    stub.restore();
    server.close();
  });

  const upload = await fetch(`${base}/api/upload?provider=fal`, {
    method: 'POST',
    headers: { 'x-api-key': 'k-1', 'Content-Type': 'video/mp4', 'x-filename': 'plate.mp4' },
    body: Buffer.from('fake video bytes')
  });
  const uploaded = await upload.json();
  assert.equal(upload.status, 200);
  assert.equal(uploaded.url, 'https://v3b.fal.media/files/a/plate.mp4');

  const created = await fetch(`${base}/api/generate`, {
    method: 'POST',
    headers: { 'x-api-key': 'k-1', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: 'fal',
      prompt: 'Keep [Video1] unchanged.',
      videoUrls: [uploaded.url],
      imageUrls: [],
      settings: { duration: 'auto', resolution: '720p', aspectRatio: 'auto', generateAudio: true, seed: '' }
    })
  });
  assert.equal(created.status, 201);
  const job = await created.json();
  assert.equal(job.state, 'queued');
  assert.ok(!JSON.stringify(job).includes('k-1'), 'the API key never travels back to the browser');

  const deadline = Date.now() + 5000;
  let latest = job;
  while (Date.now() < deadline && latest.state !== 'succeeded' && latest.state !== 'failed') {
    await new Promise((resolve) => setTimeout(resolve, 60));
    latest = await (await fetch(`${base}/api/jobs/${job.id}`)).json();
  }
  assert.equal(latest.state, 'succeeded', latest.error || '');
  assert.equal(latest.videoUrl, 'https://v3b.fal.media/files/out.mp4');
  assert.equal(latest.seed, 5);
  assert.ok(latest.logs.includes('done'));
});
