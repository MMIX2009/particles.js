import { NextRequest, NextResponse } from "next/server";
import { callClaude, ClaudeError } from "@/lib/anthropic";

export const runtime = "nodejs";

interface BackstoryRequestBody {
  apiKey?: string;
  name: string;
  sheetText: string;
  genre: string;
  tone: string;
  era: string;
  guidance: string;
  /** Other characters in the cast, so backstories can stay consistent with each other. */
  castContext?: string;
}

export async function POST(req: NextRequest) {
  let body: BackstoryRequestBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const apiKey = body.apiKey || req.headers.get("x-anthropic-key") || process.env.ANTHROPIC_API_KEY || "";

  if (!body.name?.trim()) {
    return NextResponse.json({ error: "Character name is required." }, { status: 400 });
  }

  const system = `You are a professional narrative writer who crafts vivid, original character backstories for film and game production. Write in flowing prose (no headers, no bullet lists), 3-5 paragraphs. Stay strictly consistent with any character-sheet details, tone, genre, era, and guidance provided. Do not break the fourth wall or add disclaimers.`;

  const user = [
    `Character name: ${body.name}`,
    body.sheetText ? `Character sheet / description:\n${body.sheetText}` : null,
    `Genre: ${body.genre}`,
    `Tone: ${body.tone}`,
    `Era / setting: ${body.era}`,
    body.guidance ? `Additional guidance from the writer:\n${body.guidance}` : null,
    body.castContext ? `Other characters already in this story (for continuity):\n${body.castContext}` : null,
    `Write this character's backstory now.`
  ]
    .filter(Boolean)
    .join("\n\n");

  try {
    const backstory = await callClaude({ apiKey, system, user, maxTokens: 1400 });
    return NextResponse.json({ backstory });
  } catch (err) {
    if (err instanceof ClaudeError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
