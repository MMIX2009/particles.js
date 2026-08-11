"use client";

import { Character, MovieScript } from "@/lib/types";
import VideoPlayer from "./VideoPlayer";

interface Props {
  script: MovieScript;
  index: number;
  characters: Character[];
  onChange: (patch: Partial<MovieScript>) => void;
  onGenerateVideo: () => void;
  batchSelected: boolean;
  onToggleBatch: () => void;
}

const STATUS_LABEL: Record<MovieScript["video"]["status"], string> = {
  idle: "Not generated",
  submitting: "Submitting...",
  queued: "Queued",
  processing: "Rendering...",
  completed: "Ready",
  error: "Failed"
};

export default function ScriptCard({
  script,
  index,
  characters,
  onChange,
  onGenerateVideo,
  batchSelected,
  onToggleBatch
}: Props) {
  const cast = script.characterIds
    .map((id) => characters.find((c) => c.id === id)?.name)
    .filter(Boolean);
  const status = script.video.status;
  const busy = status === "submitting" || status === "queued" || status === "processing";

  return (
    <div className="card space-y-3 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="pill mb-1.5">Scene {index + 1}</span>
          <h3 className="text-base font-semibold text-white">{script.title}</h3>
          <p className="text-sm text-slate-400">{script.logline}</p>
        </div>
        <span
          className={`pill shrink-0 ${
            status === "completed"
              ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
              : status === "error"
              ? "border-red-400/30 bg-red-400/10 text-red-300"
              : busy
              ? "border-accent-400/30 bg-accent-400/10 text-accent-300"
              : ""
          }`}
        >
          {STATUS_LABEL[status]}
        </span>
      </div>

      {cast.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {cast.map((name) => (
            <span key={name} className="pill">
              {name}
            </span>
          ))}
        </div>
      )}

      <div>
        <label className="label">Prompt (editable)</label>
        <textarea
          className="input min-h-[90px] resize-y text-sm"
          value={script.prompt}
          onChange={(e) => onChange({ prompt: e.target.value })}
        />
      </div>

      {script.dialogue && (
        <div>
          <label className="label">Dialogue</label>
          <p className="rounded-lg bg-white/5 px-3 py-2 text-sm italic text-slate-300">{script.dialogue}</p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
        <span className="pill">{script.duration}s</span>
        <span className="pill">{script.aspectRatio}</span>
        <span className="pill">{script.resolution}</span>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-3">
        <button className="btn-primary" disabled={busy} onClick={onGenerateVideo}>
          {busy
            ? STATUS_LABEL[status]
            : status === "completed"
            ? "Regenerate video"
            : "Generate video"}
        </button>

        {status === "completed" && (
          <>
            <a
              className="btn-secondary"
              href={`/api/download/one?url=${encodeURIComponent(script.video.videoUrl!)}&filename=${encodeURIComponent(
                `${script.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.mp4`
              )}`}
              download
            >
              Download
            </a>
            <label className="flex items-center gap-2 text-sm text-slate-300">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-white/20 bg-ink-900 accent-accent-500"
                checked={batchSelected}
                onChange={onToggleBatch}
              />
              Include in batch download
            </label>
          </>
        )}

        {script.video.progress && busy && (
          <span className="text-xs text-slate-500">{script.video.progress}</span>
        )}
        {status === "error" && <span className="text-xs text-red-300">{script.video.error}</span>}
      </div>

      {status === "completed" && script.video.videoUrl && (
        <VideoPlayer src={script.video.videoUrl} aspectRatio={script.aspectRatio} />
      )}
    </div>
  );
}
