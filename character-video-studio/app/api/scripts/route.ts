import { NextRequest, NextResponse } from "next/server";
import { callClaude, ClaudeError, extractJson } from "@/lib/anthropic";

export const runtime = "nodejs";

interface CharacterInput {
  id: string;
  name: string;
  backstory: string;
  genre: string;
  tone: string;
  era: string;
  referenceImageCount: number;
}

interface ScriptsRequestBody {
  apiKey?: string;
  characters: CharacterInput[];
  numScripts: number;
  durationSeconds: number;
  aspectRatio: string;
  storyGuidance?: string;
}

interface RawScript {
  title: string;
  logline: string;
  prompt: string;
  cameraNotes: string;
  dialogue: string;
  characterIds: string[];
}

export async function POST(req: NextRequest) {
  let body: ScriptsRequestBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const apiKey = body.apiKey || req.headers.get("x-anthropic-key") || process.env.ANTHROPIC_API_KEY || "";

  if (!body.characters?.length) {
    return NextResponse.json({ error: "At least one character with a backstory is required." }, { status: 400 });
  }
  const numScripts = Math.min(Math.max(body.numScripts || 1, 1), 8);

  const castBlock = body.characters
    .map(
      (c, i) =>
        `${i + 1}. ${c.name} (id: "${c.id}", ${c.referenceImageCount} reference image(s) available)\n   Genre: ${c.genre} | Tone: ${c.tone} | Era: ${c.era}\n   Backstory: ${c.backstory}`
    )
    .join("\n\n");

  const system = `You are a screenwriter who writes short, single-shot AI video generation prompts for the Seedance video model. Each "script" is one continuous shot (${body.durationSeconds} seconds, ${body.aspectRatio} aspect ratio) that must:
- Be visually concrete and filmable: describe setting, lighting, character action, camera movement/framing, and mood in vivid but concise prose (2-5 sentences).
- Stay strictly consistent with each character's backstory, genre, tone, and era.
- Reference characters by their exact name (never by a made-up nickname) so their established look carries over from reference art.
- Fit naturally within ${body.durationSeconds} seconds - do not cram in a multi-scene plot, pick ONE vivid beat.
- Include short spoken dialogue only if it fits naturally in the shot's length; otherwise leave "dialogue" as an empty string.

Respond with ONLY a JSON array (no prose, no markdown fences) of exactly ${numScripts} objects, each with this exact shape:
{
  "title": string,
  "logline": string (one sentence),
  "prompt": string (the actual video generation prompt),
  "cameraNotes": string (camera/lens/movement direction, can be folded into prompt too),
  "dialogue": string (spoken lines if any, else ""),
  "characterIds": string[] (subset of the given character ids that appear in this shot)
}`;

  const user = [
    `Cast:\n${castBlock}`,
    body.storyGuidance ? `Story / scene guidance from the writer:\n${body.storyGuidance}` : null,
    `Generate ${numScripts} distinct shot scripts now, as a JSON array only.`
  ]
    .filter(Boolean)
    .join("\n\n");

  try {
    const text = await callClaude({ apiKey, system, user, maxTokens: 4096 });
    const raw = extractJson<RawScript[]>(text);
    if (!Array.isArray(raw)) {
      throw new Error("Model did not return a JSON array.");
    }
    const validIds = new Set(body.characters.map((c) => c.id));
    const scripts = raw.map((s) => ({
      title: s.title ?? "Untitled Scene",
      logline: s.logline ?? "",
      prompt: s.prompt ?? "",
      cameraNotes: s.cameraNotes ?? "",
      dialogue: s.dialogue ?? "",
      characterIds: (s.characterIds ?? []).filter((id) => validIds.has(id))
    }));
    return NextResponse.json({ scripts });
  } catch (err) {
    if (err instanceof ClaudeError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
