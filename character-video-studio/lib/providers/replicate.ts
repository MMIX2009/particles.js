// Replicate adapter for ByteDance Seedance 2.5.
// Docs: https://replicate.com/bytedance/seedance-2.5/api
//
// Uses the "official model" prediction shortcut (POST /v1/models/{owner}/{name}/predictions),
// which lets Replicate resolve the current model version for us instead of pinning a hash.
//
// NOTE ON FIELD NAMES: `image_input` (array of URLs/data-URIs) is used here for the up-to-50
// reference images Seedance 2.5 supports, matching the convention Replicate's newer multi-image
// models (flux-kontext, nano-banana, ...) use. If the live schema differs, a prediction create
// call will 422 with the offending field name in the error body - update the constants below.

import type { PollVideoResult, SubmitVideoInput, SubmitVideoResult } from "./types";

const API_BASE = "https://api.replicate.com/v1";
const MODEL_OWNER = "bytedance";
const MODEL_NAME = "seedance-2.5";

// Field names on the Seedance 2.5 Replicate schema - centralized so a schema drift only
// requires editing this block.
const FIELD_PROMPT = "prompt";
const FIELD_REFERENCE_IMAGES = "image_input";
const FIELD_DURATION = "duration";
const FIELD_ASPECT_RATIO = "aspect_ratio";
const FIELD_RESOLUTION = "resolution";
const FIELD_GENERATE_AUDIO = "generate_audio";
const FIELD_SEED = "seed";

interface ReplicatePrediction {
  id: string;
  status: "starting" | "processing" | "succeeded" | "failed" | "canceled";
  urls?: { get?: string; cancel?: string };
  output?: unknown;
  error?: string | null;
  logs?: string | null;
}

export async function submitReplicate(
  input: SubmitVideoInput,
  token: string
): Promise<SubmitVideoResult> {
  if (!token) {
    throw new Error("Missing Replicate API token. Add one in Settings before generating video.");
  }

  const modelInput: Record<string, unknown> = {
    [FIELD_PROMPT]: input.prompt,
    [FIELD_ASPECT_RATIO]: input.aspectRatio,
    [FIELD_DURATION]: input.durationSeconds,
    [FIELD_RESOLUTION]: input.resolution,
    [FIELD_GENERATE_AUDIO]: input.generateAudio
  };
  if (input.seed !== undefined) modelInput[FIELD_SEED] = input.seed;
  if (input.referenceImages.length > 0) {
    modelInput[FIELD_REFERENCE_IMAGES] = input.referenceImages;
  }

  const res = await fetch(`${API_BASE}/models/${MODEL_OWNER}/${MODEL_NAME}/predictions`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`
    },
    body: JSON.stringify({ input: modelInput })
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Replicate submit failed (${res.status}): ${text || res.statusText}`);
  }

  const data = (await res.json()) as ReplicatePrediction;
  const pollUrl = data.urls?.get ?? `${API_BASE}/predictions/${data.id}`;

  return {
    jobId: data.id,
    pollToken: pollUrl,
    status: "queued"
  };
}

function extractVideoUrl(output: unknown): string | undefined {
  if (!output) return undefined;
  if (typeof output === "string") return output;
  if (Array.isArray(output)) {
    const first = output.find((v) => typeof v === "string");
    return first as string | undefined;
  }
  if (typeof output === "object") {
    const obj = output as Record<string, unknown>;
    if (typeof obj.video === "string") return obj.video;
    if (typeof obj.url === "string") return obj.url;
  }
  return undefined;
}

export async function pollReplicate(pollUrl: string, token: string): Promise<PollVideoResult> {
  if (!token) {
    return { status: "error", error: "Missing Replicate API token." };
  }

  const res = await fetch(pollUrl, {
    headers: { authorization: `Bearer ${token}` },
    cache: "no-store"
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    return {
      status: "error",
      error: `Replicate status check failed (${res.status}): ${text || res.statusText}`
    };
  }

  const data = (await res.json()) as ReplicatePrediction;

  if (data.status === "starting") return { status: "queued" };
  if (data.status === "processing") {
    const lastLog = data.logs?.trim().split("\n").filter(Boolean).slice(-1)[0];
    return { status: "processing", progress: lastLog };
  }
  if (data.status === "failed" || data.status === "canceled") {
    return { status: "error", error: data.error ?? `Replicate prediction ${data.status}.` };
  }

  const videoUrl = extractVideoUrl(data.output);
  if (!videoUrl) {
    return { status: "error", error: "Replicate completed but returned no video URL." };
  }
  return { status: "completed", videoUrl };
}
