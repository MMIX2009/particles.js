// Thin wrapper around the Claude Messages API used for backstory + script writing.
// No SDK dependency on purpose - keeps the app light and easy to audit.

const ANTHROPIC_VERSION = "2023-06-01";
const DEFAULT_MODEL = "claude-sonnet-5";

export interface ClaudeTextRequest {
  apiKey: string;
  system: string;
  user: string;
  model?: string;
  maxTokens?: number;
}

export class ClaudeError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
    this.name = "ClaudeError";
  }
}

/** Calls Claude and returns the concatenated text of the response. */
export async function callClaude({
  apiKey,
  system,
  user,
  model = DEFAULT_MODEL,
  maxTokens = 4096
}: ClaudeTextRequest): Promise<string> {
  if (!apiKey) {
    throw new ClaudeError(
      "Missing Anthropic API key. Add one in Settings before generating text.",
      401
    );
  }

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": ANTHROPIC_VERSION
    },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: user }]
    })
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new ClaudeError(
      `Claude API error (${res.status}): ${body || res.statusText}`,
      res.status
    );
  }

  const data = await res.json();
  const text = (data.content ?? [])
    .filter((block: { type: string }) => block.type === "text")
    .map((block: { text: string }) => block.text)
    .join("\n")
    .trim();

  if (!text) {
    throw new ClaudeError("Claude returned an empty response.", 502);
  }

  return text;
}

/** Extracts the first JSON object/array found in a text blob (handles ```json fences, stray prose, etc). */
export function extractJson<T>(text: string): T {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.search(/[[{]/);
  if (start === -1) {
    throw new Error("No JSON found in model output.");
  }
  // Walk from the end to find the matching closing bracket, tolerating trailing prose.
  const openChar = candidate[start];
  const closeChar = openChar === "[" ? "]" : "}";
  let depth = 0;
  let end = -1;
  for (let i = start; i < candidate.length; i++) {
    if (candidate[i] === openChar) depth++;
    else if (candidate[i] === closeChar) {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  const jsonSlice = end === -1 ? candidate.slice(start) : candidate.slice(start, end + 1);
  return JSON.parse(jsonSlice) as T;
}
