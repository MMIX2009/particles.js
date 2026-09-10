'use strict';

const http = require('node:http');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const { Readable } = require('node:stream');

const providers = require('./lib/providers');
const providerApi = require('./lib/provider-api');
const jobs = require('./lib/jobs');

const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || '127.0.0.1';
const PUBLIC_DIR = path.join(__dirname, 'public');
const MAX_UPLOAD_BYTES = Number(process.env.MAX_UPLOAD_BYTES || 250 * 1024 * 1024);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.woff2': 'font/woff2'
};

// Result videos are streamed back through the server so "Download" works
// cross-origin. Only the two providers' own delivery hosts are reachable.
const DOWNLOAD_HOSTS = [
  'fal.media',
  'fal.ai',
  'fal.run',
  'replicate.delivery',
  'replicate.com',
  'storage.googleapis.com'
];

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function apiKeyFor(providerId, req) {
  const fromHeader = req.headers['x-api-key'];
  if (typeof fromHeader === 'string' && fromHeader.trim()) return fromHeader.trim();
  const envName = providers.getProvider(providerId).keyName;
  const fromEnv = process.env[envName];
  return fromEnv && fromEnv.trim() ? fromEnv.trim() : null;
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(Object.assign(new Error('Payload too large.'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function readJson(req) {
  const body = await readBody(req, 1024 * 1024);
  if (!body.length) return {};
  try {
    return JSON.parse(body.toString('utf8'));
  } catch (_) {
    throw Object.assign(new Error('Request body is not valid JSON.'), { status: 400 });
  }
}

async function handleUpload(req, res, url) {
  const providerId = url.searchParams.get('provider');
  if (!providers.PROVIDERS[providerId]) {
    return sendJson(res, 400, { error: 'Unknown provider.' });
  }
  const apiKey = apiKeyFor(providerId, req);
  if (!apiKey) {
    return sendJson(res, 401, {
      error: `Add your ${providers.getProvider(providerId).label} API key first.`
    });
  }

  const filename = (req.headers['x-filename'] || 'upload').toString().slice(0, 200);
  const contentType = (req.headers['content-type'] || 'application/octet-stream').toString();
  const buffer = await readBody(req, MAX_UPLOAD_BYTES);
  if (!buffer.length) return sendJson(res, 400, { error: 'Empty file.' });

  const fileUrl = await providerApi.uploadFile(providerId, apiKey, {
    buffer,
    filename,
    contentType
  });
  sendJson(res, 200, { url: fileUrl, filename, contentType, size: buffer.length });
}

async function handleGenerate(req, res) {
  const body = await readJson(req);
  const providerId = body.provider;
  if (!providers.PROVIDERS[providerId]) {
    return sendJson(res, 400, { error: 'Unknown provider.' });
  }
  const apiKey = apiKeyFor(providerId, req);
  if (!apiKey) {
    return sendJson(res, 401, {
      error: `Add your ${providers.getProvider(providerId).label} API key first.`
    });
  }
  const problems = providers.validate(providerId, body);
  if (problems.length) return sendJson(res, 400, { error: problems.join(' ') });

  const job = await jobs.create({ provider: providerId, apiKey, request: body });
  sendJson(res, 201, job);
}

async function handleDownload(req, res, url) {
  const target = url.searchParams.get('url');
  if (!target) return sendJson(res, 400, { error: 'Missing url.' });
  let parsed;
  try {
    parsed = new URL(target);
  } catch (_) {
    return sendJson(res, 400, { error: 'Invalid url.' });
  }
  const allowed =
    parsed.protocol === 'https:' &&
    DOWNLOAD_HOSTS.some((host) => parsed.hostname === host || parsed.hostname.endsWith(`.${host}`));
  if (!allowed) return sendJson(res, 403, { error: 'That host is not downloadable from here.' });

  const upstream = await fetch(parsed.toString());
  if (!upstream.ok || !upstream.body) {
    return sendJson(res, 502, { error: `Could not fetch the video (HTTP ${upstream.status}).` });
  }
  const name = (url.searchParams.get('filename') || 'seedance-output.mp4').replace(/[^\w.-]/g, '_');
  res.writeHead(200, {
    'Content-Type': upstream.headers.get('content-type') || 'video/mp4',
    'Content-Disposition': `attachment; filename="${name}"`,
    'Cache-Control': 'no-store'
  });
  Readable.fromWeb(upstream.body).pipe(res);
}

async function serveStatic(req, res, url) {
  const requested = url.pathname === '/' ? '/index.html' : url.pathname;
  const filePath = path.join(PUBLIC_DIR, path.normalize(requested).replace(/^(\.\.[/\\])+/, ''));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    return sendJson(res, 403, { error: 'Forbidden.' });
  }
  try {
    const stat = await fsp.stat(filePath);
    if (!stat.isFile()) throw new Error('not a file');
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': 'no-cache'
    });
    fs.createReadStream(filePath).pipe(res);
  } catch (_) {
    sendJson(res, 404, { error: 'Not found.' });
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  try {
    if (url.pathname === '/api/config' && req.method === 'GET') {
      return sendJson(res, 200, {
        providers: providers.publicCapabilities(),
        defaults: providers.DEFAULT_SETTINGS,
        keyInEnv: {
          fal: Boolean(process.env.FAL_KEY),
          replicate: Boolean(process.env.REPLICATE_API_TOKEN)
        },
        maxUploadBytes: MAX_UPLOAD_BYTES
      });
    }
    if (url.pathname === '/api/upload' && req.method === 'POST') return await handleUpload(req, res, url);
    if (url.pathname === '/api/generate' && req.method === 'POST') return await handleGenerate(req, res);
    if (url.pathname === '/api/download' && req.method === 'GET') return await handleDownload(req, res, url);

    const jobMatch = url.pathname.match(/^\/api\/jobs\/([\w-]+)(\/cancel)?$/);
    if (jobMatch) {
      const [, id, cancelPath] = jobMatch;
      if (cancelPath && req.method === 'POST') {
        const canceled = await jobs.requestCancel(id);
        return canceled ? sendJson(res, 200, canceled) : sendJson(res, 404, { error: 'Unknown job.' });
      }
      if (!cancelPath && req.method === 'GET') {
        const job = jobs.get(id);
        return job ? sendJson(res, 200, job) : sendJson(res, 404, { error: 'Unknown job.' });
      }
    }

    if (url.pathname.startsWith('/api/')) return sendJson(res, 404, { error: 'Not found.' });
    if (req.method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed.' });
    return await serveStatic(req, res, url);
  } catch (err) {
    const status = err.status || (err instanceof providerApi.ProviderError ? err.status : 500);
    sendJson(res, status, { error: err.message || 'Something went wrong.' });
  }
});

if (require.main === module) {
  server.listen(PORT, HOST, () => {
    process.stdout.write(`Seedance VFX Studio  ->  http://${HOST}:${PORT}\n`);
  });
}

module.exports = server;
