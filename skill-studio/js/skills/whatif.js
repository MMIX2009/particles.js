/* /zach-d-films — 3D "what-if" explainer: flat-shaded 3D scenes, bold captions, one idea per beat. */
(function () {
  const U = SS.util, T = SS.text, E = SS.three;

  const SETTINGS = {
    space: { sky: ["#03040b", "#0b1030"], ground: null, stars: true },
    ocean: { sky: ["#5fb2ff", "#d6efff"], ground: "#1d6fb8", water: true },
    city: { sky: ["#ffb36b", "#ffe5c4"], ground: "#5a5f6b" },
    desert: { sky: ["#f8b26a", "#fde7c6"], ground: "#d9a65c" },
    ground: { sky: ["#7cc6ff", "#e6f5ff"], ground: "#4e9a51" },
    lab: { sky: ["#1b1f27", "#2b313d"], ground: "#3a404c" },
    sky: { sky: ["#3d8bff", "#bfe0ff"], ground: null },
    ice: { sky: ["#9fd3ff", "#eef8ff"], ground: "#e8f4fb" },
    night: { sky: ["#070a17", "#1a2245"], ground: "#1f2a1f", stars: true }
  };

  const DICT = [
    [["earth", "planet earth", "world"], { shape: "sphere", color: "#2f7de1", size: 3 }],
    [["moon"], { shape: "sphere", color: "#b9bcc4", size: 1.1 }],
    [["sun", "star"], { shape: "sphere", color: "#ffc93c", size: 4, emissive: true }],
    [["mars"], { shape: "sphere", color: "#c8553d", size: 1.6 }],
    [["jupiter"], { shape: "sphere", color: "#d8a476", size: 4 }],
    [["saturn"], { shape: "sphere", color: "#e3c47c", size: 3 }],
    [["asteroid", "meteor", "comet", "rock"], { shape: "sphere", color: "#7b6f63", size: 1 }],
    [["black hole"], { shape: "sphere", color: "#050505", size: 2.5 }],
    [["building", "skyscraper", "tower", "city"], { shape: "box", color: "#9aa3b2", size: [1.4, 4, 1.4] }],
    [["house", "home"], { shape: "box", color: "#e8d5b5", size: [2, 1.6, 2] }],
    [["tree", "forest"], { shape: "cone", color: "#2f8f46", size: [1.6, 2.6, 1.6] }],
    [["person", "human", "you", "people", "man", "woman"], { shape: "cylinder", color: "#f2b880", size: [0.6, 1.8, 0.6] }],
    [["car", "vehicle"], { shape: "box", color: "#e5484d", size: [2.2, 0.8, 1.1] }],
    [["water", "ocean", "sea", "wave"], { shape: "box", color: "#2a7fd4", size: [6, 0.3, 6] }],
    [["ice", "glacier", "iceberg"], { shape: "pyramid", color: "#dff3ff", size: [2.4, 2.2, 2.4] }],
    [["volcano", "mountain"], { shape: "cone", color: "#6b4f3a", size: [4, 3, 4] }],
    [["coin", "money", "dollar"], { shape: "disc", color: "#d4a017", size: [1.4, 0.15, 1.4] }],
    [["cube", "block", "box"], { shape: "box", color: "#8e4ec6", size: 1.5 }],
    [["ball"], { shape: "sphere", color: "#f76b15", size: 1 }],
    [["ring", "donut"], { shape: "torus", color: "#e93d82", size: 2 }],
    [["atom", "molecule", "cell"], { shape: "sphere", color: "#12a594", size: 1.2 }],
    [["phone", "smartphone"], { shape: "box", color: "#1c1c1f", size: [0.9, 1.8, 0.12] }],
    [["rocket"], { shape: "cylinder", color: "#f4f4f5", size: [0.8, 3, 0.8] }]
  ];
  const VERBS = [
    [["disappear", "vanish", "gone", "removed", "deleted"], "vanish"],
    [["explode", "blow up", "destroy", "shatter", "collide", "crash"], "explode"],
    [["grow", "bigger", "double", "expand", "giant", "huge"], "grow"],
    [["shrink", "smaller", "tiny", "half"], "shrink"],
    [["fall", "drop", "sink", "collapse"], "fall"],
    [["rise", "lift", "float", "fly", "launch"], "rise"],
    [["spin", "rotate", "stop spinning", "turn"], "spin"],
    [["orbit", "around", "circle"], "orbit"],
    [["melt", "flood"], "shrink"],
    [["appear", "suddenly", "arrive"], "appear"]
  ];

  function heuristic(prompt, context) {
    const all = (prompt + ". " + (context || "")).trim();
    const sents = T.sentences(all);
    const setting = T.has(all, ["moon", "sun", "planet", "space", "orbit", "star", "mars", "asteroid", "galaxy", "black hole", "jupiter", "saturn"]) ? "space"
      : T.has(all, ["ocean", "sea", "water", "wave", "fish"]) ? "ocean"
      : T.has(all, ["city", "building", "skyscraper", "traffic"]) ? "city"
      : T.has(all, ["desert", "sahara", "sand"]) ? "desert"
      : T.has(all, ["ice", "glacier", "arctic", "antarctic", "snow"]) ? "ice"
      : T.has(all, ["atom", "cell", "lab", "experiment", "molecule"]) ? "lab" : "ground";
    const objsFor = (text) => {
      const found = [];
      DICT.forEach(([keys, o]) => { if (T.has(text, keys.map(k => " " + k)) || T.has(text, keys.map(k => k + " ")) ) found.push(Object.assign({ name: T.titleCase(keys[0]) }, o)); });
      return found;
    };
    const verbFor = (text) => { for (const [keys, a] of VERBS) if (T.has(text, keys)) return a; return null; };
    let base = objsFor(all).slice(0, 3);
    if (!base.length) base = [{ name: T.titleCase(T.keywords(all, 1)[0] || "Object"), shape: "box", color: "#3e7bfa", size: 2 }];
    const layout = (list) => list.map((o, i) => Object.assign({}, o, { position: [(i - (list.length - 1) / 2) * 4.5, 0, 0] }));
    const scenes = [];
    scenes.push({ caption: T.short(prompt, 90), setting, camera: "push", objects: layout(base).map(o => Object.assign({}, o, { animation: "appear" })) });
    const beats = sents.slice(1, 6);
    if (!beats.length) beats.push("Here's what would actually happen.", "The effects would be felt everywhere.");
    beats.forEach((s, i) => {
      const own = objsFor(s); const objs = layout(own.length ? own.slice(0, 3) : base);
      const verb = verbFor(s) || verbFor(prompt) || ["pulse", "spin", "orbit"][i % 3];
      scenes.push({ caption: T.short(s, 110), setting, camera: ["orbit", "pull", "low", "top"][i % 4],
        objects: objs.map((o, j) => Object.assign({}, o, { animation: j === 0 ? verb : "none" })) });
    });
    return { title: T.short(prompt, 60), scenes };
  }

  function sizeVec(s) { if (Array.isArray(s)) return [+s[0] || 1, +s[1] || 1, +s[2] || 1]; const n = +s || 1; return [n, n, n]; }

  function objectState(o, p, seed, grounded) {
    const sz = sizeVec(o.size); const pos = (o.position || [0, 0, 0]).slice(0, 3).map(Number);
    let s = 1, dy = 0, x = pos[0], z = pos[2], rot = [0, 0, 0], alpha = 1;
    const e = U.ease;
    switch (o.animation) {
      case "appear": s = e.back(U.clamp(p * 2.2 - (seed % 3) * 0.15, 0, 1)); break;
      case "grow": s = 1 + 1.6 * e.inOut(U.clamp(p * 1.3, 0, 1)); break;
      case "shrink": s = 1 - 0.8 * e.inOut(U.clamp(p * 1.3, 0, 1)); break;
      case "vanish": { const k = U.clamp((p - 0.35) / 0.4, 0, 1); s = 1 - e.in(k); alpha = 1 - k; break; }
      case "fall": { const k = U.clamp(p * 1.4, 0, 1); dy = 7 * Math.abs(Math.cos(k * Math.PI * 1.5)) * Math.pow(1 - k, 1.5); break; }
      case "rise": dy = 6 * e.inOut(p); break;
      case "spin": rot = [0, p * Math.PI * 4, 0]; break;
      case "orbit": { const a = p * Math.PI * 2 + Math.atan2(pos[2], pos[0]); const r = Math.hypot(pos[0], pos[2]) || 4; x = Math.cos(a) * r; z = Math.sin(a) * r; break; }
      case "pulse": s = 1 + 0.12 * Math.sin(p * Math.PI * 6); break;
      case "slide": x = pos[0] - 6 + 6 * e.out(p); break;
      case "explode": { const k = U.clamp((p - 0.3) / 0.15, 0, 1); s = 1 + 0.15 * Math.sin(Math.min(p / 0.3, 1) * Math.PI * 8) * (1 - k); alpha = 1 - k; break; }
    }
    if (o.shape === "sphere") rot[1] += p * 0.8;
    const size = sz.map(v => v * Math.max(s, 0.001));
    const y = (grounded ? pos[1] + size[1] / 2 : pos[1]) + dy;
    return { pos: [x, y, z], size, rot, alpha };
  }

  function shards(o, p, seed) {
    const k = U.clamp((p - 0.3) / 0.7, 0, 1); if (k <= 0) return [];
    const r = U.rng(seed + 7); const sz = sizeVec(o.size); const pos = o.position || [0, 0, 0];
    const out = [];
    for (let i = 0; i < 26; i++) {
      const dir = [r() - .5, r() * 0.9 - .2, r() - .5]; const sp = 4 + r() * 6;
      const d = U.ease.out(k) * sp;
      out.push({ shape: "box", color: i % 3 === 0 ? "#ffb02e" : o.color, size: [.35 + r() * .5, .35 + r() * .5, .35 + r() * .5].map(v => v * Math.max(sz[0], 1) * 0.4 * (1 - k * 0.6)),
        pos: [pos[0] + dir[0] * d * 2, (pos[1] || 0) + dir[1] * d * 2 - k * k * 4, pos[2] + dir[2] * d * 2], rot: [k * 6 * r(), k * 6 * r(), 0], alpha: 1 - k * 0.7, emissive: i % 3 === 0 });
    }
    return out;
  }

  function drawBackground(ctx, W, H, st, t) {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, st.sky[0]); g.addColorStop(1, st.sky[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (st.stars) { const r = U.rng(42); ctx.fillStyle = "#fff"; for (let i = 0; i < 220; i++) { const a = 0.3 + 0.7 * Math.abs(Math.sin(t * 0.8 + i)); ctx.globalAlpha = a * 0.8; ctx.fillRect(r() * W, r() * H, r() < 0.1 ? 2 : 1, r() < 0.1 ? 2 : 1); } ctx.globalAlpha = 1; }
  }

  function drawGround(ctx, cam, st, t) {
    if (!st.ground) return;
    const S = 60, N = 10, c = U.hexToRgb(st.ground);
    // big quad
    const corners = [[-S, 0, -S], [S, 0, -S], [S, 0, S], [-S, 0, S]].map(p => cam.project(p));
    if (corners.every(p => p[2] > 0.1)) {
      ctx.beginPath(); corners.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath();
      ctx.fillStyle = U.rgb(c, 0.85); ctx.fill();
    } else {
      // camera inside plane bounds: tile fill
      for (let i = -N; i < N; i++) for (let j = -N; j < N; j++) {
        const q = [[i, 0, j], [i + 1, 0, j], [i + 1, 0, j + 1], [i, 0, j + 1]].map(p => cam.project([p[0] * S / N, 0, p[2] * S / N]));
        if (q.some(p => p[2] < 0.1)) continue;
        ctx.beginPath(); q.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fillStyle = U.rgb(c, 0.85); ctx.fill();
      }
    }
    if (st.water) {
      ctx.strokeStyle = "rgba(255,255,255,0.18)"; ctx.lineWidth = 1.5;
      for (let z = -30; z < 30; z += 2) { ctx.beginPath(); for (let x = -40; x <= 40; x += 2) { const p = cam.project([x, 0.05 + 0.15 * Math.sin(x * 0.5 + t * 2 + z), z]); if (p[2] < 0.1) continue; x === -40 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); } ctx.stroke(); }
    } else E.grid(ctx, cam, 30, 2, 0.01, "rgba(0,0,0,0.08)");
  }

  function cameraFor(kind, p, setting) {
    const e = U.ease.inOut(p);
    const base = { yaw: -0.4 + p * 0.5, pitch: setting === "space" ? 0.15 : 0.32, dist: 16, target: [0, 1.5, 0] };
    switch (kind) {
      case "orbit": return Object.assign(base, { yaw: -1 + e * 2.2 });
      case "pull": return Object.assign(base, { dist: 10 + e * 9 });
      case "low": return Object.assign(base, { pitch: 0.06, dist: 13, target: [0, 2.5, 0] });
      case "top": return Object.assign(base, { pitch: 1.0 - e * 0.3, dist: 20 });
      default: return Object.assign(base, { dist: 21 - e * 7 }); // push
    }
  }

  function render(ctx, t, spec, W, H) {
    const scenes = spec.scenes && spec.scenes.length ? spec.scenes : [{ caption: spec.title, objects: [] }];
    const tl = U.sceneTimeline(scenes, 4);
    const cur = U.activeScene(tl, t); const sc = cur.scene; const p = U.clamp((t - cur.start) / cur.dur, 0, 1);
    const st = SETTINGS[sc.setting] || SETTINGS[spec.setting] || SETTINGS.ground;
    drawBackground(ctx, W, H, st, t);
    const cam = E.camera(W, H, cameraFor(sc.camera, p, sc.setting));
    drawGround(ctx, cam, st, t);
    const objs = []; const labels = [];
    (sc.objects || []).forEach((o, i) => {
      if (o.animation === "explode") objs.push(...shards(o, p, i + cur.index * 11));
      const s = objectState(o, p, i, !!st.ground);
      if (s.alpha <= 0.01) return;
      objs.push({ shape: o.shape, color: o.color, pos: s.pos, size: s.size, rot: s.rot, alpha: s.alpha, emissive: o.emissive || o.color === "#ffc93c" });
      if (o.name && o.label !== false) labels.push({ name: o.name, pos: [s.pos[0], s.pos[1] + s.size[1] / 2 + 0.4, s.pos[2]], alpha: s.alpha });
    });
    if (st.stars && sc.setting === "space") {
      objs.forEach(o => { if (o.emissive) { const c = cam.project(o.pos); const r = cam.scale * o.size[0] / Math.max(c[2], 0.1); const g = ctx.createRadialGradient(c[0], c[1], r * 0.3, c[0], c[1], r * 1.6); g.addColorStop(0, "rgba(255,200,80,0.55)"); g.addColorStop(1, "rgba(255,200,80,0)"); ctx.fillStyle = g; ctx.fillRect(c[0] - r * 2, c[1] - r * 2, r * 4, r * 4); } });
    }
    E.render(ctx, cam, objs);
    const s = Math.min(W, H);
    labels.forEach(l => { const q = cam.project(l.pos); if (q[2] < 0.1) return; const a = U.clamp(p * 4, 0, 1) * l.alpha; U.label(ctx, q[0], q[1], q[0] + s * 0.06, q[1] - s * 0.06, l.name, a, s); });
    // flash on scene cut
    const cut = 1 - U.clamp((t - cur.start) / 0.25, 0, 1);
    if (cur.index > 0 && cut > 0) { ctx.fillStyle = `rgba(255,255,255,${cut * 0.35})`; ctx.fillRect(0, 0, W, H); }
    U.title(ctx, W, H, spec.title, 1, { size: 0.05, y: H * 0.09 });
    const ca = U.clamp(p * 6, 0, 1) * U.clamp((1 - p) * 10, 0, 1);
    U.caption(ctx, W, H, sc.caption, cur.index === tl.length - 1 ? U.clamp(p * 6, 0, 1) : ca);
  }

  function duration(spec) { return U.sceneTimeline(spec.scenes || [{}], 4).reduce((a, s) => a + s.dur, 0); }

  SS.skills.whatif = {
    id: "whatif", slash: "/zach-d-films", name: "3D what-if explainer", tagline: "3D what-if explainer",
    placeholder: "What if the Moon disappeared?",
    examples: ["What if the Moon disappeared?", "What if you dug a hole straight through the Earth?", "What if all the ice on Earth melted overnight?"],
    contextHint: "Optional facts, beats or a script. One sentence per beat works best.",
    schema: `{
  "title": string (short hook, <= 60 chars),
  "scenes": [  // 4-7 beats, each one idea
    {
      "caption": string (<= 110 chars, punchy narration for this beat),
      "duration": number (seconds, 3-6),
      "setting": "space" | "ocean" | "city" | "desert" | "ground" | "lab" | "sky" | "ice" | "night",
      "camera": "push" | "pull" | "orbit" | "low" | "top",
      "objects": [  // 1-4 simple stand-in props
        { "name": string, "shape": "sphere"|"box"|"cylinder"|"cone"|"pyramid"|"torus"|"disc",
          "color": "#rrggbb", "size": number | [x,y,z] (world units, 0.5-6),
          "position": [x, y, z] (x in -8..8, y usually 0 = on the ground, z in -6..6),
          "animation": "none"|"appear"|"grow"|"shrink"|"vanish"|"fall"|"rise"|"spin"|"orbit"|"pulse"|"slide"|"explode",
          "emissive": boolean (glowing, e.g. the Sun) }
      ]
    }
  ]
}`,
    guidance: "Style: a fast, curious 3D 'what if' short. Hook first, then escalating consequences, then a twist or takeaway. Build every prop from simple primitives (planets are spheres, buildings are boxes, trees are cones). Space scenes have no ground so use y = 0 as the centre line.",
    heuristic, render, duration
  };
})();
