# Seedance VFX Studio

A small local web app that turns a normal video into an AI VFX video: you give it
your clip plus reference images (a face, a prop, a location), write what should
change, and it renders the result with **Seedance 2.5** — through **fal.ai** or
**Replicate**, your choice, with your own API key.

```
node server.js          # or: npm start
# -> http://127.0.0.1:4173
```

No dependencies, no build step, nothing to install beyond Node 20+.

## Install on your PC

1. Install [Node.js](https://nodejs.org) 20 or newer (the LTS download is fine).
2. Unzip this folder anywhere — Desktop, Documents, wherever.
3. Start it:
   - **Windows** — double-click `start.bat`
   - **macOS / Linux** — run `./start.sh` in Terminal
   - or from any shell: `node server.js`
4. Your browser opens at <http://127.0.0.1:4173>. Paste your fal.ai or Replicate
   key in the header and you're ready.

To stop it, close the terminal window or press `Ctrl+C`. The server listens on
localhost only, so nothing is exposed to your network.

### If Windows blocks `start.bat`

Smart App Control blocks scripts that came from the internet ("Smart App Control
blocked a file that may be unsafe"). Either skip the script — open the folder,
type `powershell` in the address bar, and run `node server.js` — or clear the
download mark first, from that same PowerShell window:

```powershell
Get-ChildItem -Recurse | Unblock-File
```

Then `start.bat` runs normally. Unticking **Unblock** on the `.zip`'s Properties
before extracting has the same effect.

## How it works

1. **Add your video** — the plate whose camera move, subject and timing must survive.
2. **Add image references** — order matters: the first is `[Image1]`, the second `[Image2]`.
   Audio references are optional and follow the same rule (`[Audio1]`).
3. **Write the prompt**, citing those tokens. Click a token chip to insert it at the
   cursor, or hit **VFX template** for the full video-to-video scaffold (what to keep
   frame-for-frame, what to replace, scale, build, choreography, lighting, audio, lock).
4. **Pick output settings** and generate. Files upload to the provider you picked,
   the job is queued, and the page polls until the MP4 comes back.

The same request is expressed differently by each provider, and the app handles that:

| | fal.ai | Replicate |
|---|---|---|
| Model | `bytedance/seedance-2.5/reference-to-video` | `bytedance/seedance-2.5` |
| References | `image_urls` / `video_urls` / `audio_urls` | `reference_images` / `reference_videos` / `reference_audios` |
| Duration | `"auto"`, or `"4"`–`"30"` | integer 4–30, `-1` for auto |
| Aspect ratio | `"auto"` | `"adaptive"` |
| Resolutions | 480p, 720p | 480p, 720p, 1080p |
| Uploads | fal storage (`rest.fal.ai`) | Replicate files API |

Reference budget on both: up to 30 images, 10 videos, 10 audio clips, 50 in total.

## API keys

Paste your key in the header — it is kept in `localStorage` and sent to your own
local server with each request, which forwards it to the provider and holds it only
for as long as the job runs. Nothing is written to disk and keys are never returned
to the browser.

Alternatively, export them before starting and leave the field blank:

```
export FAL_KEY=...              # fal.ai
export REPLICATE_API_TOKEN=...  # Replicate
```

Keys: [fal.ai](https://fal.ai/dashboard/keys) · [Replicate](https://replicate.com/account/api-tokens)

## Notes

- Generations are slow — a few minutes, and up to ~10 for 30 seconds at high
  resolution. Keep the tab open; **Cancel** stops the job at the provider too.
- Both providers charge per second of output. Nail the look with a 4–5 second test
  before rendering 30.
- Providers reject reference clips outside their limits (roughly 2–30s, 480p–4K,
  ≤200 MB). Those errors are surfaced verbatim under the output panel.
- Upload cap is 250 MB per file; override with `MAX_UPLOAD_BYTES`.
- Other knobs: `PORT`, `HOST`.

## Tests

```
npm test
```

Covers the per-provider request mapping, validation, the fal and Replicate HTTP
flows (upload, submit, poll, error surfacing) against a stubbed `fetch`, and one
end-to-end pass through the server from upload to finished video.
