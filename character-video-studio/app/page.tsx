"use client";

import { useEffect, useRef, useState } from "react";
import CharacterCard from "@/components/CharacterCard";
import ScriptOptionsPanel from "@/components/ScriptOptionsPanel";
import ScriptCard from "@/components/ScriptCard";
import SettingsModal from "@/components/SettingsModal";
import { newId } from "@/lib/id";
import { buildVideoRequest } from "@/lib/promptBuilder";
import { loadApiKeys, loadProvider, saveApiKeys, saveProvider } from "@/lib/storage";
import {
  ApiKeys,
  Character,
  MovieScript,
  ScriptGenerationOptions,
  VideoProvider
} from "@/lib/types";

function newCharacter(): Character {
  return {
    id: newId(),
    name: "",
    sheetText: "",
    referenceImages: [],
    genre: "Fantasy",
    tone: "Epic & Heroic",
    era: "Medieval",
    guidance: "",
    backstory: "",
    backstoryStatus: "idle"
  };
}

const DEFAULT_SCRIPT_OPTIONS: ScriptGenerationOptions = {
  numScripts: 3,
  duration: 8,
  aspectRatio: "16:9",
  resolution: "720p",
  storyGuidance: "",
  generateAudio: true
};

const POLL_INTERVAL_MS = 3000;

export default function Home() {
  const [characters, setCharacters] = useState<Character[]>([newCharacter()]);
  const [scriptOptions, setScriptOptions] = useState<ScriptGenerationOptions>(DEFAULT_SCRIPT_OPTIONS);
  const [scripts, setScripts] = useState<MovieScript[]>([]);
  const [scriptsGenerating, setScriptsGenerating] = useState(false);
  const [scriptsError, setScriptsError] = useState<string | null>(null);
  const [apiKeys, setApiKeys] = useState<ApiKeys>({ anthropicKey: "", falKey: "", replicateToken: "" });
  const [provider, setProvider] = useState<VideoProvider>("fal");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [batchSelected, setBatchSelected] = useState<Set<string>>(new Set());
  const [batchDownloading, setBatchDownloading] = useState(false);
  const [batchError, setBatchError] = useState<string | null>(null);
  const hydrated = useRef(false);

  useEffect(() => {
    setApiKeys(loadApiKeys());
    setProvider(loadProvider());
    hydrated.current = true;
  }, []);

  useEffect(() => {
    if (hydrated.current) saveApiKeys(apiKeys);
  }, [apiKeys]);

  useEffect(() => {
    if (hydrated.current) saveProvider(provider);
  }, [provider]);

  function updateCharacter(id: string, patch: Partial<Character>) {
    setCharacters((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }

  function removeCharacter(id: string) {
    setCharacters((prev) => prev.filter((c) => c.id !== id));
  }

  async function generateBackstory(id: string) {
    const character = characters.find((c) => c.id === id);
    if (!character) return;
    updateCharacter(id, { backstoryStatus: "loading", backstoryError: undefined });

    const castContext = characters
      .filter((c) => c.id !== id && c.backstory)
      .map((c) => `${c.name}: ${c.backstory}`)
      .join("\n");

    try {
      const res = await fetch("/api/backstory", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          apiKey: apiKeys.anthropicKey,
          name: character.name,
          sheetText: character.sheetText,
          genre: character.genre,
          tone: character.tone,
          era: character.era,
          guidance: character.guidance,
          castContext
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate backstory.");
      updateCharacter(id, { backstory: data.backstory, backstoryStatus: "done" });
    } catch (err) {
      updateCharacter(id, { backstoryStatus: "error", backstoryError: (err as Error).message });
    }
  }

  const readyCharacters = characters.filter((c) => c.name.trim() && c.backstory.trim());
  const canGenerateScripts = readyCharacters.length > 0;

  async function generateScripts() {
    setScriptsGenerating(true);
    setScriptsError(null);
    try {
      const res = await fetch("/api/scripts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          apiKey: apiKeys.anthropicKey,
          characters: readyCharacters.map((c) => ({
            id: c.id,
            name: c.name,
            backstory: c.backstory,
            genre: c.genre,
            tone: c.tone,
            era: c.era,
            referenceImageCount: c.referenceImages.length
          })),
          numScripts: scriptOptions.numScripts,
          durationSeconds: scriptOptions.duration,
          aspectRatio: scriptOptions.aspectRatio,
          storyGuidance: scriptOptions.storyGuidance
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate scripts.");

      const newScripts: MovieScript[] = data.scripts.map(
        (s: {
          title: string;
          logline: string;
          prompt: string;
          cameraNotes: string;
          dialogue: string;
          characterIds: string[];
        }) => ({
          id: newId(),
          title: s.title,
          logline: s.logline,
          prompt: s.prompt,
          cameraNotes: s.cameraNotes,
          dialogue: s.dialogue,
          duration: scriptOptions.duration,
          aspectRatio: scriptOptions.aspectRatio,
          resolution: scriptOptions.resolution,
          characterIds: s.characterIds,
          video: { status: "idle" }
        })
      );
      setScripts(newScripts);
      setBatchSelected(new Set());
    } catch (err) {
      setScriptsError((err as Error).message);
    } finally {
      setScriptsGenerating(false);
    }
  }

  function updateScript(id: string, patch: Partial<MovieScript>) {
    setScripts((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }

  function updateScriptVideo(id: string, patch: Partial<MovieScript["video"]>) {
    setScripts((prev) =>
      prev.map((s) => (s.id === id ? { ...s, video: { ...s.video, ...patch } } : s))
    );
  }

  async function pollJob(scriptId: string, activeProvider: VideoProvider, pollToken: string, key: string) {
    try {
      const res = await fetch("/api/video/status", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ provider: activeProvider, apiKey: key, pollToken })
      });
      const data = await res.json();

      if (data.status === "completed") {
        updateScriptVideo(scriptId, { status: "completed", videoUrl: data.videoUrl, progress: undefined });
        return;
      }
      if (data.status === "error") {
        updateScriptVideo(scriptId, { status: "error", error: data.error, progress: undefined });
        return;
      }
      updateScriptVideo(scriptId, { status: data.status, progress: data.progress });
      setTimeout(() => pollJob(scriptId, activeProvider, pollToken, key), POLL_INTERVAL_MS);
    } catch (err) {
      updateScriptVideo(scriptId, { status: "error", error: (err as Error).message });
    }
  }

  async function generateVideo(scriptId: string) {
    const script = scripts.find((s) => s.id === scriptId);
    if (!script) return;

    const key = provider === "fal" ? apiKeys.falKey : apiKeys.replicateToken;
    if (!key) {
      updateScriptVideo(scriptId, {
        status: "error",
        error: `Add your ${provider === "fal" ? "fal.ai" : "Replicate"} API key in Settings first.`
      });
      return;
    }

    updateScriptVideo(scriptId, { status: "submitting", provider, error: undefined, videoUrl: undefined });

    const { prompt, referenceImages } = buildVideoRequest(script, characters);

    try {
      const res = await fetch("/api/video", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          provider,
          apiKey: key,
          prompt,
          referenceImages,
          durationSeconds: script.duration,
          aspectRatio: script.aspectRatio,
          resolution: script.resolution,
          generateAudio: scriptOptions.generateAudio
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit video job.");

      updateScriptVideo(scriptId, { status: "queued", jobId: data.jobId, pollToken: data.pollToken });
      pollJob(scriptId, provider, data.pollToken, key);
    } catch (err) {
      updateScriptVideo(scriptId, { status: "error", error: (err as Error).message });
    }
  }

  function toggleBatch(id: string) {
    setBatchSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function batchDownload() {
    const items = scripts
      .filter((s) => batchSelected.has(s.id) && s.video.videoUrl)
      .map((s) => ({
        url: s.video.videoUrl!,
        filename: `${s.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.mp4`
      }));
    if (items.length === 0) return;

    setBatchDownloading(true);
    setBatchError(null);
    try {
      const res = await fetch("/api/download/zip", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ items })
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Batch download failed.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "scenes.zip";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setBatchError((err as Error).message);
    } finally {
      setBatchDownloading(false);
    }
  }

  const completedCount = scripts.filter((s) => s.video.status === "completed").length;

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <header className="mb-10 flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">Character Video Studio</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">
            Turn character sheets into backstories, Seedance-ready movie scripts, and generated
            video clips - with your characters&apos; reference art carried through for visual
            consistency.
          </p>
        </div>
        <button className="btn-secondary shrink-0" onClick={() => setSettingsOpen(true)}>
          ⚙ Settings
        </button>
      </header>

      <section className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="section-title">1. Characters</h2>
          <button className="btn-secondary" onClick={() => setCharacters((prev) => [...prev, newCharacter()])}>
            + Add character
          </button>
        </div>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {characters.map((c, i) => (
            <CharacterCard
              key={c.id}
              character={c}
              index={i}
              canRemove={characters.length > 1}
              onChange={(patch) => updateCharacter(c.id, patch)}
              onRemove={() => removeCharacter(c.id)}
              onGenerateBackstory={() => generateBackstory(c.id)}
            />
          ))}
        </div>
      </section>

      <section className="mt-12 space-y-5">
        <h2 className="section-title">2. Movie scripts</h2>
        <ScriptOptionsPanel
          options={scriptOptions}
          onChange={(patch) => setScriptOptions((prev) => ({ ...prev, ...patch }))}
          provider={provider}
          onProviderChange={setProvider}
          onGenerate={generateScripts}
          generating={scriptsGenerating}
          disabled={!canGenerateScripts}
          disabledReason={!canGenerateScripts ? "Generate at least one character backstory first." : undefined}
        />
        {scriptsError && <p className="text-sm text-red-300">{scriptsError}</p>}
      </section>

      {scripts.length > 0 && (
        <section className="mt-12 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="section-title">3. Generated videos</h2>
            <div className="flex items-center gap-3">
              {batchError && <span className="text-xs text-red-300">{batchError}</span>}
              <button
                className="btn-secondary"
                disabled={batchSelected.size === 0 || batchDownloading}
                onClick={batchDownload}
              >
                {batchDownloading
                  ? "Zipping..."
                  : `Batch download${batchSelected.size ? ` (${batchSelected.size})` : ""}`}
              </button>
            </div>
          </div>
          <p className="text-xs text-slate-500">{completedCount} of {scripts.length} scenes rendered.</p>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {scripts.map((s, i) => (
              <ScriptCard
                key={s.id}
                script={s}
                index={i}
                characters={characters}
                onChange={(patch) => updateScript(s.id, patch)}
                onGenerateVideo={() => generateVideo(s.id)}
                batchSelected={batchSelected.has(s.id)}
                onToggleBatch={() => toggleBatch(s.id)}
              />
            ))}
          </div>
        </section>
      )}

      <SettingsModal
        open={settingsOpen}
        keys={apiKeys}
        onChange={(patch) => setApiKeys((prev) => ({ ...prev, ...patch }))}
        onClose={() => setSettingsOpen(false)}
      />
    </main>
  );
}
