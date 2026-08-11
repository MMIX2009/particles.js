// Local-only persistence for API keys and provider choice. Keys never touch a database or
// leave the browser except as a per-request header sent straight through our API routes to
// fal.ai / Replicate / Anthropic - see README for details.

import { ApiKeys, EMPTY_KEYS, VideoProvider } from "./types";

const KEYS_STORAGE_KEY = "cvs.apiKeys.v1";
const PROVIDER_STORAGE_KEY = "cvs.provider.v1";

export function loadApiKeys(): ApiKeys {
  if (typeof window === "undefined") return EMPTY_KEYS;
  try {
    const raw = window.localStorage.getItem(KEYS_STORAGE_KEY);
    if (!raw) return EMPTY_KEYS;
    return { ...EMPTY_KEYS, ...JSON.parse(raw) };
  } catch {
    return EMPTY_KEYS;
  }
}

export function saveApiKeys(keys: ApiKeys): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEYS_STORAGE_KEY, JSON.stringify(keys));
}

export function loadProvider(): VideoProvider {
  if (typeof window === "undefined") return "fal";
  const raw = window.localStorage.getItem(PROVIDER_STORAGE_KEY);
  return raw === "replicate" ? "replicate" : "fal";
}

export function saveProvider(provider: VideoProvider): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(PROVIDER_STORAGE_KEY, provider);
}
