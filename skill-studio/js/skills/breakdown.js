/* /breakdown — 3D teardown: the object assembles, explodes into parts, and every piece gets labeled. */
(function () {
  const U = SS.util, T = SS.text, E = SS.three;

  const TEMPLATES = {
    smartphone: { keys: ["phone", "smartphone", "iphone", "android"], title: "Inside a smartphone", parts: [
      ["Glass display", "Gorilla-glass cover and touch layer", "box", "#9fd3ff", [3, 0.08, 6], [0, 0.55, 0], [0, 3.2, 0]],
      ["OLED panel", "Millions of self-lit pixels", "box", "#1c1c1f", [2.9, 0.1, 5.9], [0, 0.45, 0], [0, 2.2, 0]],
      ["Logic board", "CPU, memory and modem", "box", "#2f8f46", [2.4, 0.12, 2.2], [0, 0.25, -1.6], [-3, 1.1, -1]],
      ["Battery", "Lithium-ion cell, ~4,000 mAh", "box", "#c0c4cc", [2.4, 0.3, 3], [0, 0.2, 1.2], [3, 0.6, 1.5]],
      ["Camera module", "Lenses, sensors, stabiliser", "cylinder", "#111111", [0.7, 0.35, 0.7], [-0.8, 0.25, -2.4], [-3.5, 2.2, -3]],
      ["Speaker", "Tiny driver for sound", "box", "#5a5f6b", [0.9, 0.2, 0.4], [0.8, 0.2, 2.7], [2.5, -0.6, 3.5]],
      ["Frame & back", "Aluminium frame and glass back", "box", "#8b8d98", [3.1, 0.25, 6.1], [0, 0, 0], [0, -2, 0]]
    ] },
    burger: { keys: ["burger", "hamburger", "cheeseburger", "sandwich"], title: "Anatomy of a burger", parts: [
      ["Top bun", "Toasted brioche with sesame", "sphere", "#d9973f", [3.4, 1.4, 3.4], [0, 2.3, 0], [0, 4.5, 0]],
      ["Lettuce", "Crunch and freshness", "disc", "#58b947", [3.6, 0.15, 3.6], [0, 1.65, 0], [-3, 3, 0]],
      ["Tomato", "Juicy acidity", "disc", "#e5484d", [3, 0.2, 3], [0, 1.45, 0], [3, 2.2, 0]],
      ["Cheese", "Melted cheddar slice", "box", "#f5c518", [3.2, 0.1, 3.2], [0, 1.25, 0], [-3, 1.2, 0]],
      ["Patty", "Seared beef, Maillard crust", "disc", "#6b3e26", [3.3, 0.6, 3.3], [0, 0.85, 0], [3, 0.3, 0]],
      ["Bottom bun", "Holds it all together", "disc", "#d9973f", [3.4, 0.6, 3.4], [0, 0.3, 0], [0, -2.2, 0]]
    ] },
    laptop: { keys: ["laptop", "notebook computer", "macbook"], title: "Inside a laptop", parts: [
      ["Display lid", "LCD panel and hinge", "box", "#8b8d98", [5, 3.2, 0.15], [0, 1.9, -1.7], [0, 3.5, -3]],
      ["Keyboard deck", "Keys, trackpad, palm rest", "box", "#c0c4cc", [5, 0.1, 3.4], [0, 0.35, 0], [0, 2.2, 1]],
      ["Mainboard", "CPU, RAM, SSD", "box", "#2f8f46", [3.2, 0.1, 1.6], [0, 0.22, -0.7], [-3.5, 1, -1]],
      ["Battery", "Multi-cell lithium pack", "box", "#3a404c", [3.6, 0.15, 1.3], [0, 0.18, 0.9], [3.5, 0.6, 1.5]],
      ["Cooling fan", "Moves heat out the side", "cylinder", "#1c1c1f", [0.9, 0.15, 0.9], [1.8, 0.2, -0.8], [4, 1.8, -2]],
      ["Bottom case", "Aluminium shell", "box", "#8b8d98", [5, 0.15, 3.4], [0, 0.05, 0], [0, -1.8, 0]]
    ] },
    battery: { keys: ["battery", "lithium", "cell"], title: "How a battery is built", parts: [
      ["Positive cap", "Terminal (+)", "cylinder", "#c0c4cc", [0.6, 0.3, 0.6], [0, 3.2, 0], [0, 5, 0]],
      ["Cathode", "Lithium metal oxide", "cylinder", "#e5484d", [1.5, 2.6, 1.5], [0, 1.6, 0], [-3, 1.6, 0]],
      ["Separator", "Lets ions through, blocks electrons", "cylinder", "#f4f4f5", [1.2, 2.7, 1.2], [0, 1.6, 0], [0, 1.6, 2.5]],
      ["Anode", "Graphite layers", "cylinder", "#3a404c", [0.9, 2.6, 0.9], [0, 1.6, 0], [3, 1.6, 0]],
      ["Steel can", "Casing and negative terminal", "cylinder", "#8b8d98", [1.8, 3, 1.8], [0, 1.5, 0], [0, -1.5, -2]]
    ] },
    pen: { keys: ["pen", "ballpoint"], title: "Inside a ballpoint pen", parts: [
      ["Cap", "Keeps the tip from drying", "cylinder", "#3e7bfa", [0.45, 1.4, 0.45], [0, 0, 3.2], [0, 2, 4]],
      ["Barrel", "The body you grip", "cylinder", "#e8e8ec", [0.4, 5, 0.4], [0, 0, 0], [0, -1.6, 0]],
      ["Ink refill", "Oil-based ink tube", "cylinder", "#3e7bfa", [0.15, 4.6, 0.15], [0, 0, 0], [0, 1.2, 0]],
      ["Tip & ball", "Tungsten ball rolls the ink", "cone", "#c0c4cc", [0.3, 0.6, 0.3], [0, 0, -2.8], [0, 2.4, -4]],
      ["End plug", "Seals the back", "cylinder", "#3e7bfa", [0.42, 0.3, 0.42], [0, 0, 2.6], [0, -2.6, 4]]
    ] }
  };

  function fromTemplate(tpl) {
    return { title: tpl.title, parts: tpl.parts.map(([name, description, shape, color, size, position, explode]) => {
      const sp = { name, description, shape, color, size, position, explode };
      if (tpl === TEMPLATES.pen) sp.rotation = [Math.PI / 2, 0, 0];
      return sp;
    }) };
  }

  function heuristic(prompt, context) {
    const all = (prompt + " " + (context || "")).toLowerCase();
    // explicit part list wins: lines or comma list in context
    let list = T.lines(context || "");
    if (list.length < 2) list = String(context || "").split(/,|;/).map(s => s.trim()).filter(Boolean);
    if (list.length >= 2) {
      const n = Math.min(list.length, 8); const palette = ["#3e7bfa", "#30a46c", "#f5c518", "#e5484d", "#8e4ec6", "#12a594", "#f76b15", "#8b8d98"];
      let y = 0; const parts = [];
      for (let i = n - 1; i >= 0; i--) {
        const raw = list[i]; const [nm, ...rest] = raw.split(/\s*[:\-–]\s*/);
        const h = 0.5 + (i % 3) * 0.2; const w = 4 - (i % 2) * 0.6;
        parts.unshift({ name: T.short(T.titleCase(nm), 26), description: T.short(rest.join(" - "), 60), shape: i === 0 ? "pyramid" : "box", color: palette[i % palette.length],
          size: [w, h, w * 0.8], position: [0, y + h / 2, 0], explode: [((i % 2) ? 1 : -1) * (2.5 + (i % 3)), (n - i) * 0.9, (i % 3 - 1) * 1.5] });
        y += h;
      }
      // position computed bottom-up; fix order so first item is on top
      return { title: T.short(prompt, 60), parts };
    }
    for (const k of Object.keys(TEMPLATES)) if (TEMPLATES[k].keys.some(w => all.includes(w))) { const sp = fromTemplate(TEMPLATES[k]); sp.title = T.short(prompt, 60) || sp.title; return sp; }
    const kws = T.keywords(prompt, 5);
    const sp = { title: T.short(prompt, 60), parts: [] };
    const names = kws.length >= 3 ? kws : ["Shell", "Core", "Base"];
    let y = 0;
    names.slice(0, 5).forEach((n, i) => { const h = 0.8; sp.parts.push({ name: T.titleCase(n), description: "", shape: ["box", "cylinder", "box", "disc", "sphere"][i % 5], color: ["#3e7bfa", "#30a46c", "#f5c518", "#e5484d", "#8e4ec6"][i], size: [3 - i * 0.3, h, 3 - i * 0.3], position: [0, y + h / 2, 0], explode: [(i % 2 ? 3 : -3), 1 + i, 0] }); y += h; });
    return sp;
  }

  function vec(a, d) { return Array.isArray(a) ? [+a[0] || 0, +a[1] || 0, +a[2] || 0] : (typeof a === "number" ? [a, a, a] : d); }

  function phases(spec) {
    const n = (spec.parts || []).length;
    const per = +spec.perPart > 0 ? +spec.perPart : 1.8;
    return { intro: 1.6, explode: 1.8, tour: n * per, per, reassemble: 2.2, outro: 1.2 };
  }
  function duration(spec) { const p = phases(spec); return p.intro + p.explode + p.tour + p.reassemble + p.outro; }

  function render(ctx, t, spec, W, H) {
    const s = Math.min(W, H);
    const g = ctx.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, Math.max(W, H) * 0.75);
    g.addColorStop(0, "#232834"); g.addColorStop(1, "#0b0d12"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const parts = spec.parts || [];
    const P = phases(spec);
    const t1 = P.intro, t2 = t1 + P.explode, t3 = t2 + P.tour, t4 = t3 + P.reassemble;
    let ex; // explode amount 0..1
    if (t < t1) ex = 0; else if (t < t2) ex = U.ease.inOut((t - t1) / P.explode); else if (t < t3) ex = 1; else if (t < t4) ex = 1 - U.ease.inOut((t - t3) / P.reassemble); else ex = 0;
    const focus = (t >= t2 && t < t3) ? Math.min(parts.length - 1, Math.floor((t - t2) / P.per)) : -1;
    const focusK = focus >= 0 ? U.clamp(((t - t2) - focus * P.per) / 0.35, 0, 1) : 0;

    // camera framing: fit assembled bounds plus explode extents
    let maxR = 1, cy = 0;
    parts.forEach(p => { const pos = vec(p.position, [0, 0, 0]), sz = vec(p.size, [1, 1, 1]), e = vec(p.explode, [0, 0, 0]); maxR = Math.max(maxR, Math.hypot(pos[0] + e[0] * ex, pos[2] + e[2] * ex) + Math.max(sz[0], sz[2]) / 2, Math.abs(pos[1] + e[1] * ex) + sz[1] / 2); cy += pos[1] + e[1] * ex * 0.5; });
    cy /= Math.max(parts.length, 1);
    const intro = U.ease.out(U.clamp(t / t1, 0, 1));
    const cam = E.camera(W, H, { yaw: -0.8 + t * 0.12 + (1 - intro) * 1.2, pitch: 0.5 - 0.12 * ex, dist: (maxR * 2.2 + 3) * (1.25 - 0.25 * intro), target: [0, cy, 0], fov: 0.9 });
    E.grid(ctx, cam, 14, 1, -0.02 + Math.min(0, ...parts.map(p => { const pos = vec(p.position, [0, 0, 0]), sz = vec(p.size, [1, 1, 1]), e = vec(p.explode, [0, 0, 0]); return pos[1] + e[1] * ex - sz[1] / 2; })), "rgba(120,170,255,0.09)");

    const objs = parts.map((p, i) => {
      const pos = vec(p.position, [0, 0, 0]), e = vec(p.explode, [0, 0, 0]);
      const k = U.ease.inOut(U.clamp(ex * 1.25 - i * 0.04, 0, 1));
      const dim = focus >= 0 && i !== focus ? 1 - 0.55 * focusK : 1;
      const lift = i === focus ? 0.25 * U.ease.out(focusK) : 0;
      return { shape: p.shape, color: p.color, size: vec(p.size, [1, 1, 1]), rot: vec(p.rotation, [0, 0, 0]), pos: [pos[0] + e[0] * k, pos[1] + e[1] * k + lift, pos[2] + e[2] * k], alpha: Math.max(0.45, dim) * U.clamp(t / 0.5, 0, 1), i };
    });
    E.render(ctx, cam, objs, { wire: true });

    // labels
    const labelAlpha = U.clamp((ex - 0.6) / 0.4, 0, 1);
    // lay labels out in two columns and push them apart vertically so none overlap
    const items = objs.map((o, i) => { const q = cam.project(o.pos); return { i, q, right: q[0] >= W / 2, by: U.clamp(q[1] - s * 0.04, H * 0.15, H * 0.82) }; }).filter(it => it.q[2] >= 0.1);
    [true, false].forEach(side => {
      const col = items.filter(it => it.right === side).sort((a, b) => a.by - b.by);
      const gap = s * 0.065;
      for (let k = 1; k < col.length; k++) col[k].by = Math.max(col[k].by, col[k - 1].by + gap + (col[k - 1].i === focus ? s * 0.05 : 0));
      const over = col.length ? col[col.length - 1].by - H * 0.86 : 0;
      if (over > 0) col.forEach(it => it.by = Math.max(H * 0.13, it.by - over));
    });
    items.forEach(({ i, q, right, by }) => {
      const p = parts[i];
      const bx = right ? Math.max(q[0] + s * 0.1, W * 0.66) : Math.min(q[0] - s * 0.1, W * 0.34);
      const isF = i === focus;
      const a = labelAlpha * (focus < 0 ? 1 : isF ? 1 : 0.45);
      U.label(ctx, q[0], q[1], bx, by, p.name, a, s, { size: isF ? 0.03 : 0.024, sub: isF ? p.description : null, accent: isF ? "#6fb1ff" : undefined, line: isF ? "#6fb1ff" : "rgba(255,255,255,0.6)" });
    });

    U.title(ctx, W, H, spec.title, U.clamp(t / 0.6, 0, 1), { size: 0.048, y: H * 0.07 });
    if (focus >= 0) {
      const fs = Math.round(s * 0.024); ctx.font = `600 ${fs}px Inter, system-ui, sans-serif`; ctx.fillStyle = "rgba(255,255,255,0.6)"; ctx.textAlign = "center";
      ctx.fillText(`PART ${focus + 1} OF ${parts.length}`, W / 2, H * 0.94);
    } else if (t >= t4) U.caption(ctx, W, H, spec.outro || `${parts.length} parts, one ${spec.object || "object"}.`, U.clamp((t - t4) / 0.4, 0, 1));
  }

  SS.skills.breakdown = {
    id: "breakdown", slash: "/breakdown", name: "3D teardown", tagline: "3D teardown, every piece labeled",
    placeholder: "What's inside a smartphone?",
    examples: ["What's inside a smartphone?", "Anatomy of a burger", "How a lithium battery is built"],
    contextHint: "Optional part list, one per line as 'Part: what it does'. Without it a built-in model or Claude decides.",
    schema: `{
  "title": string (<= 50 chars),
  "object": string (the thing, e.g. "smartphone"),
  "outro": string (one-line takeaway, <= 80 chars),
  "perPart": number (seconds per labeled part, 1.5-2.5),
  "parts": [  // 4-9 parts, ordered how you'd take it apart (outer first)
    { "name": string (<= 24 chars), "description": string (<= 60 chars, what it does),
      "shape": "box"|"cylinder"|"sphere"|"cone"|"pyramid"|"torus"|"disc",
      "color": "#rrggbb", "size": [x, y, z] (world units, the whole object about 3-6 units across),
      "position": [x, y, z] (assembled position; y is up; parts must fit together into the real object),
      "rotation": optional [rx, ry, rz] radians,
      "explode": [dx, dy, dz] (offset when exploded, 2-5 units, pointing away from the centre so nothing overlaps) }
  ]
}`,
    guidance: "Style: a clean product teardown. Approximate each component with primitives but keep proportions, colours and stacking realistic, so the assembled model reads as the object. Explode offsets should separate every part clearly.",
    heuristic, render, duration
  };
})();
