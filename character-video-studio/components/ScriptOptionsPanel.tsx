"use client";

import {
  ASPECT_RATIOS,
  AspectRatio,
  DURATIONS_SECONDS,
  DurationSeconds,
  RESOLUTIONS,
  Resolution,
  ScriptGenerationOptions,
  VIDEO_PROVIDERS,
  VideoProvider
} from "@/lib/types";

interface Props {
  options: ScriptGenerationOptions;
  onChange: (patch: Partial<ScriptGenerationOptions>) => void;
  provider: VideoProvider;
  onProviderChange: (p: VideoProvider) => void;
  onGenerate: () => void;
  generating: boolean;
  disabled: boolean;
  disabledReason?: string;
}

export default function ScriptOptionsPanel({
  options,
  onChange,
  provider,
  onProviderChange,
  onGenerate,
  generating,
  disabled,
  disabledReason
}: Props) {
  return (
    <div className="card space-y-4 p-5">
      <h2 className="section-title">Movie script options</h2>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div>
          <label className="label">Number of scripts</label>
          <select
            className="select"
            value={options.numScripts}
            onChange={(e) => onChange({ numScripts: Number(e.target.value) })}
          >
            {[1, 2, 3, 4, 5, 6, 8].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Duration</label>
          <select
            className="select"
            value={options.duration}
            onChange={(e) => onChange({ duration: Number(e.target.value) as DurationSeconds })}
          >
            {DURATIONS_SECONDS.map((d) => (
              <option key={d} value={d}>
                {d}s
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Aspect ratio</label>
          <select
            className="select"
            value={options.aspectRatio}
            onChange={(e) => onChange({ aspectRatio: e.target.value as AspectRatio })}
          >
            {ASPECT_RATIOS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Resolution</label>
          <select
            className="select"
            value={options.resolution}
            onChange={(e) => onChange({ resolution: e.target.value as Resolution })}
          >
            {RESOLUTIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="label">Story guidance (optional)</label>
        <textarea
          className="input min-h-[80px] resize-y"
          placeholder="Steer the scenes: a shared heist, a chance meeting at a rain-soaked train station, a final confrontation..."
          value={options.storyGuidance}
          onChange={(e) => onChange({ storyGuidance: e.target.value })}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <label className="flex items-center gap-2 text-sm text-slate-300">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-white/20 bg-ink-900 accent-accent-500"
            checked={options.generateAudio}
            onChange={(e) => onChange({ generateAudio: e.target.checked })}
          />
          Generate synchronized audio
        </label>

        <div className="flex items-center gap-2">
          <span className="label !mb-0">Video provider</span>
          <div className="flex overflow-hidden rounded-lg border border-white/10">
            {VIDEO_PROVIDERS.map((p) => (
              <button
                key={p}
                onClick={() => onProviderChange(p)}
                className={`px-3 py-1.5 text-sm capitalize transition ${
                  provider === p ? "bg-accent-500 text-white" : "bg-white/5 text-slate-300 hover:bg-white/10"
                }`}
              >
                {p === "fal" ? "fal.ai" : "Replicate"}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3 border-t border-white/10 pt-4">
        <button className="btn-primary" disabled={disabled || generating} onClick={onGenerate}>
          {generating ? "Writing scripts..." : "Generate movie scripts"}
        </button>
        {disabled && disabledReason && <span className="text-xs text-slate-400">{disabledReason}</span>}
      </div>
    </div>
  );
}
