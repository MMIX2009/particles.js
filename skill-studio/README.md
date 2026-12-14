# Skill Studio

A browser app that turns a prompt (plus optional context) into a short animated video using one of six "skills":

| # | Skill | What it makes |
|---|-------|---------------|
| 1 | `/zach-d-films` | 3D what-if explainer: flat-shaded 3D props, camera moves, bold captions |
| 2 | `/minimalistic-graphics` | Line art: shapes draw themselves and one accent dot travels between them |
| 3 | `/stick-figure` | Stick-figure cartoon with poses, props and speech bubbles |
| 4 | `/breakdown` | 3D teardown: the object assembles, explodes, and every part is labeled |
| 5 | `/map-route` | Tilted 3D world map; the route draws itself stop by stop with a distance counter |
| 6 | `/graph` | A chart that builds itself: bars grow, lines trace, numbers count up, a callout lands |

## Use it

Open `index.html` in a browser (no build step, no server needed), then:

1. Pick a skill, or start the prompt with its slash name, e.g. `/graph Mobile money users 2015-2024`.
2. Write a prompt and add context: facts, a script, CSV data, a list of stops, a part list. You can also attach a `.txt`/`.csv`/`.md` file.
3. Press **Run skill** (or Ctrl/Cmd+Enter). The animation plays in the stage.
4. Pick 16:9, 9:16 or 1:1 and press **Export video** to record a WebM, or **Save frame** for a PNG.

### Two engines

- **Claude (recommended):** in **Settings**, paste an Anthropic API key. Each skill sends Claude its own schema and style guide, and Claude writes the scene spec (scenes, props, coordinates, chart data…). The default model is Claude Opus 5.5 at medium effort, and requests use server-side refusal fallbacks. The key is stored only in this browser's localStorage and sent only to `api.anthropic.com`.
- **Offline parser:** with no key, a built-in parser extracts what it can: sentences become scenes, city names become route stops (with an offline gazetteer), CSV or `label: value` lines become chart data, and known objects (phone, burger, laptop, battery, pen) get ready-made teardown models.

Either way, the generated **scene spec** (JSON) is shown below the form. You can edit it and press **Apply** to change any detail by hand.

## How it fits together

```
index.html          UI shell
styles.css
js/core.js          easing, captions, labels, and a small flat-shaded 3D engine (canvas 2D)
js/skills/*.js      one file per skill: schema + style guide (for Claude), offline heuristic, renderer
js/llm.js           Claude call (Anthropic TypeScript SDK, browser build) -> JSON spec
js/app.js           skill picker, run, playback, scrubbing, export
js/data/world.js    Natural Earth 110m land and borders (via world-atlas, public domain)
js/data/gazetteer.js  offline city coordinates for /map-route
vendor/anthropic-sdk.js  @anthropic-ai/sdk bundled with esbuild
```

Each skill exports `{ schema, guidance, heuristic(prompt, context), render(ctx, t, spec, W, H), duration(spec) }`. To add a skill, create a new file in `js/skills/`, register it on `SS.skills`, add it to `ORDER` in `js/app.js`, and add a `<script>` tag.

## Notes

- Video export records in real time with `MediaRecorder`, so keep the tab visible while it records. Chrome and Edge produce WebM; Safari may produce MP4.
- Calling the API straight from the browser exposes the key to whoever uses that browser. That's fine for a personal tool. For a shared deployment, move `js/llm.js` behind a small server.
