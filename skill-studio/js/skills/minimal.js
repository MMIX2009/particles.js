/* /minimalistic-graphics — line art: shapes draw themselves and a single dot travels between them. */
(function () {
  const U = SS.util, T = SS.text;
  const TYPES = ["circle", "square", "triangle", "hexagon", "circle", "star"];

  function heuristic(prompt, context) {
    const all = (prompt + ". " + (context || "")).trim();
    let sents = T.sentences(context || "");
    if (!sents.length) sents = T.sentences(prompt);
    if (sents.length === 1) sents = [sents[0]];
    const scenes = sents.slice(0, 6).map((s, i) => {
      let kws = T.keywords(s, 4);
      // prefer arrows: "a -> b -> c" or "a to b"
      const arrow = s.split(/\s*(?:->|→|=>|\bto\b|\bthen\b|,)\s*/i).map(x => x.trim()).filter(x => x && x.length < 28);
      if (arrow.length >= 2 && arrow.length <= 5) kws = arrow;
      if (kws.length < 2) kws = kws.concat(["start", "end"]).slice(0, 2);
      const n = kws.length;
      const layout = i % 2 === 0 ? "row" : "ring";
      const shapes = kws.map((k, j) => {
        let x, y;
        if (layout === "row") { x = 0.18 + 0.64 * (n === 1 ? 0.5 : j / (n - 1)); y = 0.48 + (j % 2 ? -0.08 : 0.08) * (n > 2 ? 1 : 0); }
        else { const a = -Math.PI / 2 + j * 2 * Math.PI / n; x = 0.5 + 0.26 * Math.cos(a); y = 0.47 + 0.24 * Math.sin(a); }
        return { id: "s" + j, type: TYPES[(j + i) % TYPES.length], x, y, size: n > 3 ? 0.13 : 0.17, label: T.short(T.titleCase(k.replace(/[.!?:;]+$/, "")), 22) };
      });
      return { caption: T.short(s, 110), shapes, path: shapes.map(s => s.id), loop: layout === "ring" };
    });
    return { title: T.short(prompt, 60), style: { bg: "#f4f1ea", ink: "#141414", accent: "#ff4d2e" }, scenes };
  }

  /* Build polyline points for a shape (closed) */
  function outline(sh, s, W, H) {
    const cx = sh.x * W, cy = sh.y * H, r = (sh.size || 0.15) * s / 2;
    const poly = (n, rot = -Math.PI / 2, inner) => { const pts = []; const m = inner ? n * 2 : n; for (let i = 0; i <= m; i++) { const a = rot + i * 2 * Math.PI / m; const rr = inner && i % 2 ? r * inner : r; pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]); } return pts; };
    switch (sh.type) {
      case "square": return poly(4, -Math.PI / 4).map(p => [cx + (p[0] - cx) * 0.95, cy + (p[1] - cy) * 0.95]);
      case "triangle": return poly(3);
      case "hexagon": return poly(6);
      case "star": return poly(5, -Math.PI / 2, 0.45);
      case "diamond": return poly(4, 0);
      case "line": return [[cx - r, cy], [cx + r, cy]];
      case "text": return [];
      default: return poly(48);
    }
  }
  function lengthOf(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; }
  function strokePartial(ctx, pts, k) {
    if (pts.length < 2 || k <= 0) return;
    const L = lengthOf(pts); let left = L * Math.min(k, 1);
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length && left > 0; i++) {
      const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (d <= left) { ctx.lineTo(pts[i][0], pts[i][1]); left -= d; }
      else { const f = left / d; ctx.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f); left = 0; }
    }
    ctx.stroke();
  }
  function edgePoints(a, b, ra, rb) {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    return [[a[0] + dx / d * ra, a[1] + dy / d * ra], [b[0] - dx / d * rb, b[1] - dy / d * rb]];
  }

  function render(ctx, t, spec, W, H) {
    const st = Object.assign({ bg: "#f4f1ea", ink: "#141414", accent: "#ff4d2e" }, spec.style || {});
    const s = Math.min(W, H);
    ctx.fillStyle = st.bg; ctx.fillRect(0, 0, W, H);
    const scenes = spec.scenes && spec.scenes.length ? spec.scenes : [{ shapes: [] }];
    const tl = U.sceneTimeline(scenes, 5);
    const cur = U.activeScene(tl, t); const sc = cur.scene; const lt = t - cur.start; const D = cur.dur;
    const shapes = sc.shapes || [];
    const byId = {}; shapes.forEach(sh => byId[sh.id] = sh);
    const path = (sc.path && sc.path.length ? sc.path : shapes.map(x => x.id)).filter(id => byId[id]);
    if (sc.loop && path.length > 2) path.push(path[0]);
    const lw = Math.max(1.5, s * 0.004);
    ctx.lineCap = "round"; ctx.lineJoin = "round";

    // timings: draw shapes 0..35%, dot travels 30..88%, erase last 8%
    const drawEnd = D * 0.35, travelStart = D * 0.3, travelEnd = D * 0.9;
    const outK = cur.index < tl.length - 1 ? U.clamp((lt - D * 0.92) / (D * 0.08), 0, 1) : 0;

    // connectors (thin, dashed)
    const pts = path.map(id => [byId[id].x * W, byId[id].y * H]);
    const rad = path.map(id => (byId[id].size || 0.15) * s / 2 + s * 0.012);
    ctx.strokeStyle = st.ink; ctx.globalAlpha = 0.35 * (1 - outK); ctx.lineWidth = lw * 0.6; ctx.setLineDash([lw * 2, lw * 3]);
    for (let i = 1; i < pts.length; i++) {
      const k = U.prog(lt, drawEnd * 0.6 + i * D * 0.03, D * 0.15);
      const [a, b] = edgePoints(pts[i - 1], pts[i], rad[i - 1], rad[i]);
      strokePartial(ctx, [a, b], k);
    }
    ctx.setLineDash([]); ctx.globalAlpha = 1;

    // dot progress
    const segs = Math.max(pts.length - 1, 1);
    const tp = U.clamp((lt - travelStart) / (travelEnd - travelStart), 0, 1) * segs;
    const segI = Math.min(Math.floor(tp), segs - 1), segF = U.ease.inOut(tp - segI);
    const visited = Math.floor(tp + 0.0001);

    // shapes
    shapes.forEach((sh, i) => {
      const k = U.ease.out(U.prog(lt, i * D * 0.05, drawEnd - i * D * 0.04)) * (1 - outK);
      const o = outline(sh, s, W, H);
      const pi = path.indexOf(sh.id);
      const hit = pi >= 0 && pi <= visited && lt > travelStart;
      if (hit) {
        const since = (pi === 0 ? 0 : (lt - travelStart) - (pi / segs) * (travelEnd - travelStart));
        const pulse = U.clamp(1 - since / 0.6, 0, 1);
        if (o.length) { ctx.beginPath(); o.forEach((p, j) => j ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fillStyle = st.accent; ctx.globalAlpha = (0.10 + 0.35 * pulse) * (1 - outK); ctx.fill(); ctx.globalAlpha = 1; }
      }
      ctx.strokeStyle = st.ink; ctx.lineWidth = lw; strokePartial(ctx, o, k);
      if (sh.label) {
        const la = U.clamp((k - 0.6) / 0.4, 0, 1);
        const fs = Math.round(s * 0.03);
        ctx.font = `500 ${fs}px "IBM Plex Mono", ui-monospace, monospace`; ctx.textAlign = "center"; ctx.textBaseline = "top";
        const full = String(sh.label); const n = Math.round(full.length * la);
        ctx.fillStyle = st.ink; ctx.globalAlpha = la > 0 ? 1 : 0;
        const ty = sh.type === "text" ? sh.y * H - fs / 2 : sh.y * H + (sh.size || 0.15) * s / 2 + s * 0.022;
        ctx.fillText(full.slice(0, n), sh.x * W, ty); ctx.globalAlpha = 1;
      }
    });

    // dot + trail
    if (lt > travelStart - 0.2 && pts.length && outK < 1) {
      let p;
      if (pts.length === 1) p = pts[0];
      else { const [a, b] = [pts[segI], pts[segI + 1]]; p = [U.lerp(a[0], b[0], segF), U.lerp(a[1], b[1], segF)]; }
      // trail
      ctx.strokeStyle = st.accent; ctx.lineWidth = lw * 1.2; ctx.globalAlpha = 0.9 * (1 - outK);
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i <= segI; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.lineTo(p[0], p[1]); ctx.stroke();
      const appear = U.ease.back(U.prog(lt, travelStart - 0.2, 0.4));
      ctx.globalAlpha = 1 - outK; ctx.fillStyle = st.accent;
      ctx.beginPath(); ctx.arc(p[0], p[1], s * 0.014 * appear, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.25 * (1 - outK); ctx.beginPath(); ctx.arc(p[0], p[1], s * 0.03 * appear * (1 + 0.2 * Math.sin(t * 8)), 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }

    // title + caption in mono, no boxes
    const fsT = Math.round(s * 0.034);
    ctx.font = `600 ${fsT}px "IBM Plex Mono", ui-monospace, monospace`; ctx.fillStyle = st.ink; ctx.textAlign = "left"; ctx.textBaseline = "top";
    ctx.fillText((spec.title || "").toUpperCase(), s * 0.05, s * 0.05);
    ctx.fillRect(s * 0.05, s * 0.05 + fsT * 1.4, s * 0.06, Math.max(2, s * 0.004));
    ctx.font = `400 ${Math.round(s * 0.022)}px "IBM Plex Mono", ui-monospace, monospace`; ctx.textAlign = "right";
    ctx.fillText(String(cur.index + 1).padStart(2, "0") + " / " + String(tl.length).padStart(2, "0"), W - s * 0.05, s * 0.05);
    const ca = U.clamp(lt / 0.5, 0, 1) * (1 - outK);
    U.caption(ctx, W, H, sc.caption, ca, { box: false, color: st.ink, size: 0.034, y: H * 0.88 });
  }

  function duration(spec) { return U.sceneTimeline(spec.scenes || [{}], 5).reduce((a, s) => a + s.dur, 0); }

  SS.skills.minimal = {
    id: "minimal", slash: "/minimalistic-graphics", name: "Minimalistic graphics", tagline: "line art: shapes and a moving dot",
    placeholder: "How an idea becomes a product",
    examples: ["How an idea becomes a product: idea -> prototype -> feedback -> launch", "The water cycle", "How compound interest works"],
    contextHint: "Steps or concepts. Use 'A -> B -> C' to control the path the dot takes.",
    schema: `{
  "title": string (<= 50 chars),
  "style": { "bg": "#rrggbb" (light paper tone), "ink": "#rrggbb" (near black), "accent": "#rrggbb" (one bold colour for the dot) },
  "scenes": [  // 3-6 scenes
    {
      "caption": string (<= 110 chars),
      "duration": number (seconds, 4-7),
      "shapes": [  // 2-6 nodes
        { "id": string, "type": "circle"|"square"|"triangle"|"hexagon"|"star"|"diamond"|"line"|"text",
          "x": number (0-1 of width, keep 0.12-0.88), "y": number (0-1 of height, keep 0.22-0.72),
          "size": number (0.08-0.25 of the short side), "label": string (<= 22 chars) }
      ],
      "path": [shape ids in the order the dot visits them],
      "loop": boolean (true if the dot returns to the first shape — cycles)
    }
  ]
}`,
    guidance: "Style: minimalist explainer. Off-white paper, black hairline shapes, ONE accent-coloured dot that travels the path to tell the story. Few words. Layouts should be balanced and not overlap; leave space between nodes (at least 0.22 apart).",
    heuristic, render, duration
  };
})();
