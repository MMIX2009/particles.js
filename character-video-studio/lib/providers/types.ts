// Shared shapes for the two video-generation provider adapters (fal.ai / Replicate).
// Keeping this provider-agnostic means the rest of the app never needs to know which
// backend actually renders the clip.

export interface SubmitVideoInput {
  prompt: string;
  /** data: URLs (or https URLs) of the character reference images to feed as "reference content". */
  referenceImages: string[];
  durationSeconds: number;
  aspectRatio: string;
  resolution: string;
  generateAudio: boolean;
  seed?: number;
}

export interface SubmitVideoResult {
  jobId: string;
  /** Opaque, provider-specific data the poll step needs. Stored and echoed back by the client. */
  pollToken: string;
  status: "queued" | "processing";
}

export interface PollVideoResult {
  status: "queued" | "processing" | "completed" | "error";
  videoUrl?: string;
  progress?: string;
  error?: string;
}
