# Character Video Studio

Turn one or more character sheets into AI-written backstories, Seedance-ready movie scripts,
and generated video clips - with each character's reference art carried through as Seedance
"reference content" so the rendered scenes stay visually consistent with them.

## Pipeline

1. **Characters** - add one or more characters: paste a character sheet / description, upload
   reference images, and steer the vibe with Genre / Tone / Era dropdowns plus a free-text
   guidance field.
2. **Backstories** - generate an editable, prose backstory per character (Claude), aware of the
   rest of the cast so multi-character stories stay consistent with each other.
3. **Movie scripts** - pick how many scenes to write, plus duration, aspect ratio, resolution,
   and optional story guidance. Claude writes N single-shot Seedance prompts consistent with
   the characters' backstories, editable before you render.
4. **Videos** - pick fal.ai or Replicate as the video provider, then render each script with
   ByteDance's Seedance 2.5, using every selected character's reference images as reference
   content so likenesses hold up across scenes. Each finished clip gets a custom player
   (play / pause / stop / skip back / skip forward / scrub) plus individual or batch (zip)
   download.

## Getting started

```bash
npm install
npm run dev
```

Open http://localhost:3000, click **Settings**, and paste in:

- An **Anthropic API key** (https://console.anthropic.com/) - powers backstory and script
  writing.
- A **fal.ai API key** (https://fal.ai/dashboard/keys) and/or a **Replicate API token**
  (https://replicate.com/account/api-tokens) - powers video generation. You only need the one
  matching whichever provider you pick in the UI.

Keys are stored **only** in your browser's `localStorage` and are sent directly to this app's
own API routes, which forward them to Anthropic/fal/Replicate for that one request. Nothing is
written to a database or logged server-side.

If you're self-hosting for a single tenant and would rather every visitor share one set of
keys, copy `.env.example` to `.env.local` and fill in the values there instead - the API
routes fall back to those env vars whenever a request doesn't carry its own key.

## Video provider notes

Seedance 2.5's exact input field names differ slightly depending on where you're integration
is documented (fal.ai vs. Replicate), and both are actively changing as the model rolls out.
The provider-specific field names are centralized in one place each so they're a one-line fix
if a provider renames something:

- `lib/providers/fal.ts` - fal.ai queue API (`bytedance/seedance-2.5/{text-to-video,reference-to-video}`).
- `lib/providers/replicate.ts` - Replicate's official-model prediction endpoint
  (`bytedance/seedance-2.5`).

If a submit call 422s, the response body from the provider will name the bad field - update the
matching constant at the top of that file.

## Architecture

- **Next.js 15 (App Router) + TypeScript + Tailwind**, single deployable app.
- `app/api/backstory`, `app/api/scripts` - call the Claude Messages API directly (no SDK
  dependency) to write backstories and structured JSON movie scripts.
- `app/api/video`, `app/api/video/status` - provider-agnostic submit/poll endpoints that
  delegate to `lib/providers/{fal,replicate}.ts`.
- `app/api/download/one`, `app/api/download/zip` - proxy/zip generated clips server-side so
  downloads work regardless of the source CDN's CORS/Content-Disposition headers.
- All state lives client-side in `app/page.tsx`; there is no database.

## Build

```bash
npm run build
npm start
```
