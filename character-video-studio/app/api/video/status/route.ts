import { NextRequest, NextResponse } from "next/server";
import { pollFal } from "@/lib/providers/fal";
import { pollReplicate } from "@/lib/providers/replicate";

export const runtime = "nodejs";

interface VideoStatusBody {
  provider: "fal" | "replicate";
  apiKey?: string;
  pollToken: string;
}

export async function POST(req: NextRequest) {
  let body: VideoStatusBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!body.pollToken) {
    return NextResponse.json({ error: "pollToken is required." }, { status: 400 });
  }

  try {
    if (body.provider === "fal") {
      const key = body.apiKey || req.headers.get("x-fal-key") || process.env.FAL_KEY || "";
      const result = await pollFal(body.pollToken, key);
      return NextResponse.json(result);
    } else if (body.provider === "replicate") {
      const key = body.apiKey || req.headers.get("x-replicate-token") || process.env.REPLICATE_API_TOKEN || "";
      const result = await pollReplicate(body.pollToken, key);
      return NextResponse.json(result);
    }
    return NextResponse.json({ error: "provider must be 'fal' or 'replicate'." }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ status: "error", error: (err as Error).message }, { status: 200 });
  }
}
