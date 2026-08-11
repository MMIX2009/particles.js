"use client";

import { ApiKeys } from "@/lib/types";

interface Props {
  open: boolean;
  keys: ApiKeys;
  onChange: (patch: Partial<ApiKeys>) => void;
  onClose: () => void;
}

export default function SettingsModal({ open, keys, onChange, onClose }: Props) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        className="card w-full max-w-lg space-y-5 bg-ink-900 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="section-title">API keys</h2>
          <button className="btn-ghost" onClick={onClose}>
            Close
          </button>
        </div>
        <p className="text-sm text-slate-400">
          Keys are stored only in this browser's local storage and sent directly to our own API
          routes, which forward them to the provider you're calling. They are never written to a
          database or logged.
        </p>

        <div>
          <label className="label">Anthropic API key (backstory &amp; script writing)</label>
          <input
            type="password"
            className="input"
            placeholder="sk-ant-..."
            value={keys.anthropicKey}
            onChange={(e) => onChange({ anthropicKey: e.target.value })}
          />
          <p className="mt-1 text-xs text-slate-500">
            Get one at{" "}
            <a className="underline hover:text-accent-300" href="https://console.anthropic.com/" target="_blank" rel="noreferrer">
              console.anthropic.com
            </a>
            .
          </p>
        </div>

        <div>
          <label className="label">fal.ai API key</label>
          <input
            type="password"
            className="input"
            placeholder="key_id:key_secret"
            value={keys.falKey}
            onChange={(e) => onChange({ falKey: e.target.value })}
          />
          <p className="mt-1 text-xs text-slate-500">
            Get one at{" "}
            <a className="underline hover:text-accent-300" href="https://fal.ai/dashboard/keys" target="_blank" rel="noreferrer">
              fal.ai/dashboard/keys
            </a>
            .
          </p>
        </div>

        <div>
          <label className="label">Replicate API token</label>
          <input
            type="password"
            className="input"
            placeholder="r8_..."
            value={keys.replicateToken}
            onChange={(e) => onChange({ replicateToken: e.target.value })}
          />
          <p className="mt-1 text-xs text-slate-500">
            Get one at{" "}
            <a className="underline hover:text-accent-300" href="https://replicate.com/account/api-tokens" target="_blank" rel="noreferrer">
              replicate.com/account/api-tokens
            </a>
            .
          </p>
        </div>

        <button className="btn-primary w-full" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
}
