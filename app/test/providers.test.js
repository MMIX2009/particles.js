'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const providers = require('../lib/providers');

const baseRequest = {
  prompt: 'Keep [Video1] unchanged, face from [Image1].',
  videoUrls: ['https://example.com/plate.mp4'],
  imageUrls: ['https://example.com/face.jpg'],
  audioUrls: [],
  settings: { duration: '10', resolution: '720p', aspectRatio: '16:9', generateAudio: true, seed: '42' }
};

test('fal input uses *_urls, string duration and "auto" aspect ratio', () => {
  const input = providers.buildInput('fal', baseRequest);
  assert.deepEqual(input.video_urls, baseRequest.videoUrls);
  assert.deepEqual(input.image_urls, baseRequest.imageUrls);
  assert.equal(input.duration, '10');
  assert.equal(input.aspect_ratio, '16:9');
  assert.equal(input.seed, 42);
  assert.ok(!('audio_urls' in input), 'empty reference lists are omitted');

  const auto = providers.buildInput('fal', {
    ...baseRequest,
    settings: { ...baseRequest.settings, duration: 'auto', aspectRatio: 'auto', seed: '' }
  });
  assert.equal(auto.duration, 'auto');
  assert.equal(auto.aspect_ratio, 'auto');
  assert.ok(!('seed' in auto));
});

test('replicate input uses reference_* arrays, integer duration and "adaptive"', () => {
  const input = providers.buildInput('replicate', baseRequest);
  assert.deepEqual(input.reference_videos, baseRequest.videoUrls);
  assert.deepEqual(input.reference_images, baseRequest.imageUrls);
  assert.equal(input.duration, 10);

  const auto = providers.buildInput('replicate', {
    ...baseRequest,
    settings: { ...baseRequest.settings, duration: 'auto', aspectRatio: 'auto' }
  });
  assert.equal(auto.duration, -1);
  assert.equal(auto.aspect_ratio, 'adaptive');
});

test('validation catches the mistakes the UI can make', () => {
  assert.deepEqual(providers.validate('fal', baseRequest), []);

  assert.match(providers.validate('fal', { ...baseRequest, prompt: '  ' }).join(' '), /prompt is required/i);

  assert.match(
    providers.validate('fal', { ...baseRequest, videoUrls: [], imageUrls: [] }).join(' '),
    /at least one reference/i
  );

  // 1080p is a Replicate-only resolution.
  const hiRes = { ...baseRequest, settings: { ...baseRequest.settings, resolution: '1080p' } };
  assert.match(providers.validate('fal', hiRes).join(' '), /supports these resolutions/i);
  assert.deepEqual(providers.validate('replicate', hiRes), []);

  const tooMany = { ...baseRequest, imageUrls: new Array(31).fill('https://example.com/x.jpg') };
  assert.match(providers.validate('replicate', tooMany).join(' '), /at most 30 reference images/i);

  assert.match(
    providers.validate('fal', { ...baseRequest, settings: { ...baseRequest.settings, duration: '45' } }).join(' '),
    /4-30 seconds/
  );
});

test('reference tokens are positional and 1-based', () => {
  assert.equal(providers.referenceToken('image', 0), '[Image1]');
  assert.equal(providers.referenceToken('video', 2), '[Video3]');
  assert.equal(providers.referenceToken('audio', 1), '[Audio2]');
});

test('public capabilities carry no secrets', () => {
  const caps = providers.publicCapabilities();
  assert.equal(caps.fal.model, 'bytedance/seedance-2.5/reference-to-video');
  assert.equal(caps.replicate.model, 'bytedance/seedance-2.5');
  assert.equal(JSON.stringify(caps).includes('apiKey'), false);
});
