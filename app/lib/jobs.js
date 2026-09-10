'use strict';

const crypto = require('node:crypto');
const providerApi = require('./provider-api');

const POLL_INTERVAL_MS = Number(process.env.POLL_INTERVAL_MS || 3000);
const MAX_RUNTIME_MS = 45 * 60 * 1000; // Seedance can take >10 min for 30s at high res.
const RETENTION_MS = 6 * 60 * 60 * 1000;

const jobs = new Map();

function publicView(job) {
  return {
    id: job.id,
    provider: job.provider,
    state: job.state,
    logs: job.logs.slice(-200),
    queuePosition: job.queuePosition,
    videoUrl: job.videoUrl,
    seed: job.seed,
    error: job.error,
    input: job.input,
    createdAt: job.createdAt,
    finishedAt: job.finishedAt
  };
}

function sweep() {
  const cutoff = Date.now() - RETENTION_MS;
  for (const [id, job] of jobs) {
    if (job.finishedAt && job.finishedAt < cutoff) jobs.delete(id);
  }
}

function isTerminal(state) {
  return state === 'succeeded' || state === 'failed' || state === 'canceled';
}

function finish(job, state, extra = {}) {
  job.state = state;
  job.finishedAt = Date.now();
  job.apiKey = null; // The key is only held for as long as the job needs it.
  Object.assign(job, extra);
}

async function poll(job) {
  if (isTerminal(job.state)) return;
  if (Date.now() - job.createdAt > MAX_RUNTIME_MS) {
    finish(job, 'failed', { error: 'Timed out waiting for the provider.' });
    return;
  }
  try {
    const status = await providerApi.checkStatus(job.provider, job.apiKey, job.handles);
    if (status.logs && status.logs.length) job.logs = status.logs;
    job.queuePosition = status.queuePosition;
    if (isTerminal(status.state)) {
      finish(job, status.state, {
        videoUrl: status.videoUrl,
        seed: status.seed,
        error: status.error
      });
      return;
    }
    job.state = status.state;
  } catch (err) {
    job.consecutiveErrors = (job.consecutiveErrors || 0) + 1;
    if (job.consecutiveErrors >= 5) {
      finish(job, 'failed', { error: err.message });
      return;
    }
  }
  job.timer = setTimeout(() => poll(job), POLL_INTERVAL_MS);
  if (job.timer.unref) job.timer.unref();
}

async function create({ provider, apiKey, request }) {
  sweep();
  const handles = await providerApi.submit(provider, apiKey, request);
  const job = {
    id: crypto.randomUUID(),
    provider,
    apiKey,
    handles,
    state: 'queued',
    logs: [],
    input: handles.input,
    createdAt: Date.now(),
    finishedAt: null
  };
  jobs.set(job.id, job);
  job.timer = setTimeout(() => poll(job), POLL_INTERVAL_MS);
  if (job.timer.unref) job.timer.unref();
  return publicView(job);
}

function get(id) {
  const job = jobs.get(id);
  return job ? publicView(job) : null;
}

async function requestCancel(id) {
  const job = jobs.get(id);
  if (!job) return null;
  if (isTerminal(job.state)) return publicView(job);
  const key = job.apiKey;
  clearTimeout(job.timer);
  if (key) {
    try {
      await providerApi.cancel(job.provider, key, job.handles);
    } catch (_) {
      /* the local state below is what the UI cares about */
    }
  }
  finish(job, 'canceled');
  return publicView(job);
}

module.exports = { create, get, requestCancel, publicView };
