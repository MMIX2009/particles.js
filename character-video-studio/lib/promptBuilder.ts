import { Character, MovieScript } from "./types";

export interface BuiltVideoRequest {
  prompt: string;
  referenceImages: string[];
}

/**
 * Assembles the final Seedance prompt + ordered reference-image list for a script.
 * Seedance's reference-to-video mode addresses inputs positionally as [Image1], [Image2], ...
 * so we prepend a short legend mapping each character to their image indices, then keep the
 * screenwriter's prose (which already refers to characters by name) unchanged below it.
 */
export function buildVideoRequest(script: MovieScript, characters: Character[]): BuiltVideoRequest {
  const cast = script.characterIds
    .map((id) => characters.find((c) => c.id === id))
    .filter((c): c is Character => Boolean(c) && (c?.referenceImages.length ?? 0) > 0);

  const referenceImages: string[] = [];
  const legendLines: string[] = [];

  for (const character of cast) {
    const start = referenceImages.length + 1;
    for (const img of character.referenceImages) {
      referenceImages.push(img.dataUrl);
    }
    const end = referenceImages.length;
    const tag = start === end ? `[Image${start}]` : `[Image${start}]-[Image${end}]`;
    legendLines.push(`${tag} = ${character.name}, reference appearance (keep consistent).`);
  }

  const prompt =
    legendLines.length > 0
      ? `Reference legend:\n${legendLines.join("\n")}\n\nScene:\n${script.prompt}`
      : script.prompt;

  return { prompt, referenceImages };
}
