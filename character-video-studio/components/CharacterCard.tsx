"use client";

import { useRef } from "react";
import { Character, ERAS, GENRES, TONES } from "@/lib/types";
import { fileToCompressedDataUrl } from "@/lib/image";
import { newId } from "@/lib/id";

interface Props {
  character: Character;
  index: number;
  canRemove: boolean;
  onChange: (patch: Partial<Character>) => void;
  onRemove: () => void;
  onGenerateBackstory: () => void;
}

export default function CharacterCard({
  character,
  index,
  canRemove,
  onChange,
  onRemove,
  onGenerateBackstory
}: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const newImages = await Promise.all(
      Array.from(files).map(async (file) => ({
        id: newId(),
        name: file.name,
        dataUrl: await fileToCompressedDataUrl(file)
      }))
    );
    onChange({ referenceImages: [...character.referenceImages, ...newImages] });
  }

  function removeImage(id: string) {
    onChange({ referenceImages: character.referenceImages.filter((img) => img.id !== id) });
  }

  return (
    <div className="card p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <span className="pill mb-2">Character {index + 1}</span>
          <input
            className="input text-base font-semibold"
            placeholder="Character name"
            value={character.name}
            onChange={(e) => onChange({ name: e.target.value })}
          />
        </div>
        {canRemove && (
          <button className="btn-ghost text-red-300 hover:bg-red-500/10" onClick={onRemove}>
            Remove
          </button>
        )}
      </div>

      <div>
        <label className="label">Character sheet / description</label>
        <textarea
          className="input min-h-[96px] resize-y"
          placeholder="Paste stats, appearance, personality, or a full character sheet here..."
          value={character.sheetText}
          onChange={(e) => onChange({ sheetText: e.target.value })}
        />
      </div>

      <div>
        <label className="label">Reference images (used as Seedance reference content)</label>
        <div className="flex flex-wrap gap-2">
          {character.referenceImages.map((img) => (
            <div key={img.id} className="group relative h-20 w-20 overflow-hidden rounded-lg border border-white/10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.dataUrl} alt={img.name} className="h-full w-full object-cover" />
              <button
                onClick={() => removeImage(img.id)}
                className="absolute inset-0 hidden items-center justify-center bg-black/60 text-xs text-white group-hover:flex"
              >
                Remove
              </button>
            </div>
          ))}
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-white/20 text-xs text-slate-400 hover:border-accent-400 hover:text-accent-300"
          >
            <span className="text-xl leading-none">+</span>
            Add image
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className="label">Genre</label>
          <select
            className="select"
            value={character.genre}
            onChange={(e) => onChange({ genre: e.target.value as Character["genre"] })}
          >
            {GENRES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Tone</label>
          <select
            className="select"
            value={character.tone}
            onChange={(e) => onChange({ tone: e.target.value as Character["tone"] })}
          >
            {TONES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Era / setting</label>
          <select
            className="select"
            value={character.era}
            onChange={(e) => onChange({ era: e.target.value as Character["era"] })}
          >
            {ERAS.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="label">Guidance (optional)</label>
        <input
          className="input"
          placeholder="e.g. secretly royalty, haunted by a past betrayal, comic relief..."
          value={character.guidance}
          onChange={(e) => onChange({ guidance: e.target.value })}
        />
      </div>

      <div className="flex items-center gap-3 pt-1">
        <button
          className="btn-primary"
          disabled={!character.name.trim() || character.backstoryStatus === "loading"}
          onClick={onGenerateBackstory}
        >
          {character.backstoryStatus === "loading"
            ? "Writing backstory..."
            : character.backstory
            ? "Regenerate backstory"
            : "Generate backstory"}
        </button>
        {character.backstoryStatus === "error" && (
          <span className="text-xs text-red-300">{character.backstoryError}</span>
        )}
      </div>

      {character.backstory && (
        <div>
          <label className="label">Backstory (editable)</label>
          <textarea
            className="input min-h-[140px] resize-y leading-relaxed"
            value={character.backstory}
            onChange={(e) => onChange({ backstory: e.target.value })}
          />
        </div>
      )}
    </div>
  );
}
