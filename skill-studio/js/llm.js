/* Turns prompt + context into a scene spec for a skill, using Claude when an API key is set. */
window.SS = window.SS || {};
SS.llm = (function () {
  const FALLBACK_MODELS = ["claude-opus-5-5", "claude-sonnet-5-5"]; // models that accept server-side fallbacks: "default"

  function systemPrompt(skill) {
    return [
      `You are the "${skill.slash}" skill of an animation studio. Your job: turn the user's prompt and context into a scene spec that a renderer animates as a ${skill.tagline}.`,
      skill.guidance,
      "Return ONLY one JSON object, no prose and no code fences. It must match this schema (comments explain fields; do not include comments in your output):",
      skill.schema,
      "Rules: keep every string short enough for on-screen text. Use facts from the context first; when you add facts of your own, be accurate. Never invent precise statistics without saying they are estimates."
    ].join("\n\n");
  }

  function extractJson(text) {
    let s = String(text || "").trim();
    const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i); if (fence) s = fence[1];
    const a = s.indexOf("{"), b = s.lastIndexOf("}");
    if (a < 0 || b < a) throw new Error("Claude did not return a JSON object.");
    return JSON.parse(s.slice(a, b + 1));
  }

  async function generate(skill, prompt, context, opts) {
    if (!window.Anthropic) throw new Error("Anthropic SDK failed to load (vendor/anthropic-sdk.js).");
    const client = new window.Anthropic({ apiKey: opts.apiKey, dangerouslyAllowBrowser: true });
    const model = opts.model || "claude-opus-5-5";
    const params = {
      model,
      max_tokens: 16000,
      output_config: { effort: opts.effort || "medium" },
      system: systemPrompt(skill),
      messages: [{ role: "user", content: `Prompt: ${prompt}\n\nContext:\n${context && context.trim() ? context : "(none)"}` }]
    };
    let response;
    try {
      if (FALLBACK_MODELS.includes(model)) {
        // Server-side refusal fallback: if this model declines, the API retries on a suitable model in the same call.
        response = await client.beta.messages.create(Object.assign({ betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" }, params));
      } else {
        response = await client.messages.create(params);
      }
    } catch (err) {
      const A = window.Anthropic;
      if (err instanceof A.AuthenticationError) throw new Error("The API key was rejected. Check it in Settings.");
      if (err instanceof A.PermissionDeniedError) throw new Error("This API key can't use " + model + ".");
      if (err instanceof A.NotFoundError) throw new Error("Model not found: " + model);
      if (err instanceof A.RateLimitError) throw new Error("Rate limited by the API. Wait a moment and try again.");
      if (err instanceof A.BadRequestError) throw new Error("Bad request: " + err.message);
      if (err instanceof A.APIConnectionError) throw new Error("Couldn't reach the Claude API (network or CORS).");
      if (err instanceof A.APIError) throw new Error(`API error ${err.status}: ${err.message}`);
      throw err;
    }
    if (response.stop_reason === "refusal") {
      const d = response.stop_details; throw new Error("Claude declined this request" + (d && d.explanation ? ": " + d.explanation : "."));
    }
    if (response.stop_reason === "max_tokens") throw new Error("The response was cut off (max_tokens). Try a shorter prompt.");
    const text = response.content.filter(b => b.type === "text").map(b => b.text).join("");
    const spec = extractJson(text);
    return { spec, model: response.model, usage: response.usage };
  }

  return { generate, systemPrompt };
})();
