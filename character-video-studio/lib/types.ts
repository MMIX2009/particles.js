// Shared types used across the app (client components, API routes, provider adapters).

export type Genre =
  | "Fantasy"
  | "Sci-Fi"
  | "Cyberpunk"
  | "Noir Detective"
  | "Historical Drama"
  | "Horror"
  | "Romance"
  | "Action / Thriller"
  | "Slice of Life"
  | "Post-Apocalyptic"
  | "Superhero"
  | "Western";

export type Tone =
  | "Epic & Heroic"
  | "Dark & Gritty"
  | "Lighthearted & Whimsical"
  | "Melancholic"
  | "Suspenseful"
  | "Comedic"
  | "Romantic"
  | "Bittersweet";

export type Era =
  | "Ancient"
  | "Medieval"
  | "Victorian"
  | "1920s"
  | "Modern Day"
  | "Near Future"
  | "Far Future"
  | "Alternate Timeline";

export const GENRES: Genre[] = [
  "Fantasy",
  "Sci-Fi",
  "Cyberpunk",
  "Noir Detective",
  "Historical Drama",
  "Horror",
  "Romance",
  "Action / Thriller",
  "Slice of Life",
  "Post-Apocalyptic",
  "Superhero",
  "Western"
];

export const TONES: Tone[] = [
  "Epic & Heroic",
  "Dark & Gritty",
  "Lighthearted & Whimsical",
  "Melancholic",
  "Suspenseful",
  "Comedic",
  "Romantic",
  "Bittersweet"
];

export const ERAS: Era[] = [
  "Ancient",
  "Medieval",
  "Victorian",
  "1920s",
  "Modern Day",
  "Near Future",
  "Far Future",
  "Alternate Timeline"
];

/** A reference image attached to a character (e.g. a panel from a character sheet). */
export interface ReferenceImage {
  id: string;
  /** data: URL used for local preview + sending to providers that accept inline/base64 images. */
  dataUrl: string;
  name: string;
}

export interface Character {
  id: string;
  name: string;
  /** Free-text pasted character sheet / description (appearance, personality, stats, etc). */
  sheetText: string;
  referenceImages: ReferenceImage[];
  genre: Genre;
  tone: Tone;
  era: Era;
  /** Freeform guidance to steer the backstory ("grew up an orphan", "secretly a spy", ...). */
  guidance: string;
  backstory: string;
  backstoryStatus: "idle" | "loading" | "done" | "error";
  backstoryError?: string;
}

export const DURATIONS_SECONDS = [4, 5, 8, 10, 15, 20, 25, 30] as const;
export type DurationSeconds = (typeof DURATIONS_SECONDS)[number];

export const ASPECT_RATIOS = ["16:9", "9:16", "1:1", "4:3", "3:4", "21:9", "9:21"] as const;
export type AspectRatio = (typeof ASPECT_RATIOS)[number];

export const RESOLUTIONS = ["480p", "720p", "1080p", "4k"] as const;
export type Resolution = (typeof RESOLUTIONS)[number];

export const VIDEO_PROVIDERS = ["fal", "replicate"] as const;
export type VideoProvider = (typeof VIDEO_PROVIDERS)[number];

export interface ScriptGenerationOptions {
  numScripts: number;
  duration: DurationSeconds;
  aspectRatio: AspectRatio;
  resolution: Resolution;
  storyGuidance: string;
  generateAudio: boolean;
}

/** One AI-written "movie script" / shot description ready to send to Seedance. */
export interface MovieScript {
  id: string;
  title: string;
  logline: string;
  /** The actual prompt text sent to Seedance, written with [Image1]/[Image2]... reference tags. */
  prompt: string;
  cameraNotes: string;
  dialogue: string;
  duration: DurationSeconds;
  aspectRatio: AspectRatio;
  resolution: Resolution;
  /** IDs of characters (and therefore reference images) this script draws on. */
  characterIds: string[];
  video: VideoJob;
}

export type VideoJobStatus =
  | "idle"
  | "submitting"
  | "queued"
  | "processing"
  | "completed"
  | "error";

export interface VideoJob {
  status: VideoJobStatus;
  provider?: VideoProvider;
  /** Provider-native job/prediction id, used for polling. */
  jobId?: string;
  /** Opaque token the status API needs to keep polling (e.g. fal's status/response URLs). */
  pollToken?: string;
  videoUrl?: string;
  error?: string;
  progress?: string;
}

export interface ApiKeys {
  anthropicKey: string;
  falKey: string;
  replicateToken: string;
}

export const EMPTY_KEYS: ApiKeys = {
  anthropicKey: "",
  falKey: "",
  replicateToken: ""
};
