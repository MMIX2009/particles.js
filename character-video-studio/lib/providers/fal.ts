// fal.ai adapter for ByteDance Seedance 2.5.
//
// Model family (fal "queue" apps, no fal SDK needed - plain REST + polling):
//   bytedance/seedance-2.5/text-to-video      - prompt only
//   bytedance/seedance-2.5/image-to-video     - prompt + single starting frame
//   bytedance/seedance-2.5/reference-to-video - prompt + up to 50 mixed image/video/audio
//                                                references, addressed in the prompt as
//                                                [Image1], [Image2], ... This is the mode
//                                                this app uses so generated clips stay
//                                                visually consistent with each character's
//                                                reference sheet.
//
// NOTE ON FIELD NAMES: fal does not publish a stable machine-readable schema for brand new
// models outside their dashboard, so the exact input field names below (`image_urls`,
// `aspect_ratio`, `duration`, `resolution`, `generate_audio`) are taken from fal's Seedance
// 2.0 schema (its documented predecessor) plus fal's own public description of the 2.5
// reference-to-video endpoint. If fal has renamed a field by the time you read this, the
// queue API will reply with a 422 naming the bad field - fix it here, in one place.
//
// Docs: https://fal.ai/models/bytedance/seedance/v2.5/reference-to-video

import type { PollVideoResult, SubmitVideoInput, SubmitVideoResult } from "./types";

const QUEUE_BASE = "https://queue.fal.run";
const TEXT_TO_VIDEO = "bytedance/seedance-2.5/text-to-video";
const REFERENCE_TO_VIDEO = "bytedance/seedance-2.5/reference-to-video";

function pickEndpoint(input: SubmitVideoInput): string {
  return input.referenceImages.length > 0 ? REFERENCE_TO_VIDEO : TEXT_TO_VIDEO;
}

interface FalQueueSubmitResponse {
  request_id: string;
  status_url: string;
  response_url: string;
  cancel_url?: string;
}

interface FalPollToken {
  statusUrl: string;
  responseUrl: string;
}

export async function submitFal(
  input: SubmitVideoInput,
  falKey: string
): Promise<SubmitVideoResult> {
  if (!falKey) {
    throw new Error("Missing fal.ai API key. Add one in Settings before generating video.");
  }

  const endpoint = pickEndpoint(input);
  const body: Record<string, unknown> = {
    prompt: input.prompt,
    aspect_ratio: input.aspectRatio,
    duration: String(input.durationSeconds),
    resolution: input.resolution,
    generate_audio: input.generateAudio
  };
  if (input.seed !== undefined) body.seed = input.seed;
  if (input.referenceImages.length > 0) {
    body.image_urls = input.referenceImages;
  }

  const res = await fetch(`${QUEUE_BASE}/${endpoint}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Key ${falKey}`
    },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`fal.ai submit failed (${res.status}): ${text || res.statusText}`);
  }

  const data = (await res.json()) as FalQueueSubmitResponse;
  const pollToken: FalPollToken = {
    statusUrl: data.status_url ?? `${QUEUE_BASE}/${endpoint}/requests/${data.request_id}/status`,
    responseUrl: data.response_url ?? `${QUEUE_BASE}/${endpoint}/requests/${data.request_id}`
  };

  return {
    jobId: data.request_id,
    pollToken: JSON.stringify(pollToken),
    status: "queued"
  };
}

export async function pollFal(pollTokenRaw: string, falKey: string): Promise<PollVideoResult> {
  if (!falKey) {
    return { status: "error", error: "Missing fal.ai API key." };
  }

  let pollToken: FalPollToken;
  try {
    pollToken = JSON.parse(pollTokenRaw);
  } catch {
    return { status: "error", error: "Corrupt fal.ai poll token." };
  }

  const statusRes = await fetch(pollToken.statusUrl, {
    headers: { authorization: `Key ${falKey}` },
    cache: "no-store"
  });

  if (!statusRes.ok) {
    const text = await statusRes.text().catch(() => "");
    return {
      status: "error",
      error: `fal.ai status check failed (${statusRes.status}): ${text || statusRes.statusText}`
    };
  }

  const statusData = await statusRes.json();
  const status: string = statusData.status ?? "IN_QUEUE";

  if (status === "IN_QUEUE") {
    const pos = statusData.queue_position;
    return { status: "queued", progress: pos != null ? `Queue position ${pos}` : undefined };
  }
  if (status === "IN_PROGRESS") {
    const logs = Array.isArray(statusData.logs)
      ? statusData.logs.map((l: { message?: string }) => l.message).filter(Boolean).slice(-1)[0]
      : undefined;
    return { status: "processing", progress: logs };
  }
  if (status !== "COMPLETED") {
    return { status: "error", error: `Unexpected fal.ai status: ${status}` };
  }

  const resultRes = await fetch(pollToken.responseUrl, {
    headers: { authorization: `Key ${falKey}` },
    cache: "no-store"
  });
  if (!resultRes.ok) {
    const text = await resultRes.text().catch(() => "");
    return {
      status: "error",
      error: `fal.ai result fetch failed (${resultRes.status}): ${text || resultRes.statusText}`
    };
  }
  const result = await resultRes.json();
  const videoUrl: string | undefined = result?.video?.url ?? result?.video_url ?? result?.url;
  if (!videoUrl) {
    return { status: "error", error: "fal.ai completed but returned no video URL." };
  }
  return { status: "completed", videoUrl };
}
