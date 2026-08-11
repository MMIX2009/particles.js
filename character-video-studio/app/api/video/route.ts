import { NextRequest, NextResponse } from "next/server";
import { submitFal } from "@/lib/providers/fal";
import { submitReplicate } from "@/lib/providers/replicate";
import type { SubmitVideoInput } from "@/lib/providers/types";

export const runtime = "nodejs";

interface VideoSubmitBody {
  provider: "fal" | "replicate";
  apiKey?: string;
  prompt: string;
  referenceImages: string[];
  durationSeconds: number;
  aspectRatio: string;
  resolution: string;
  generateAudio: boolean;
  seed?: number;
}

export async function POST(req: NextRequest) {
  let body: VideoSubmitBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!body.prompt?.trim()) {
    return NextResponse.json({ error: "A prompt is required." }, { status: 400 });
  }
  if (body.provider !== "fal" && body.provider !== "replicate") {
    return NextResponse.json({ error: "provider must be 'fal' or 'replicate'." }, { status: 400 });
  }

  const input: SubmitVideoInput = {
    prompt: body.prompt,
    referenceImages: body.referenceImages ?? [],
    durationSeconds: body.durationSeconds ?? 5,
    aspectRatio: body.aspectRatio ?? "16:9",
    resolution: body.resolution ?? "720p",
    generateAudio: body.generateAudio ?? true,
    seed: body.seed
  };

  try {
    if (body.provider === "fal") {
      const key = body.apiKey || req.headers.get("x-fal-key") || process.env.FAL_KEY || "";
      const result = await submitFal(input, key);
      return NextResponse.json(result);
    } else {
      const key = body.apiKey || req.headers.get("x-replicate-token") || process.env.REPLICATE_API_TOKEN || "";
      const result = await submitReplicate(input, key);
      return NextResponse.json(result);
    }
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
