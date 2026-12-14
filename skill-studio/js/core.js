/* Shared helpers: easing, timing, drawing utilities, a tiny 3D engine. */
window.SS = window.SS || {};

SS.util = (function () {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = {
    linear: t => t,
    inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    out: t => 1 - Math.pow(1 - t, 3),
    in: t => t * t * t,
    back: t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
    elastic: t => (t === 0 || t === 1) ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI) / 3) + 1
  };
  /* progress of t inside [start, start+dur], clamped 0..1 */
  const prog = (t, start, dur) => clamp((t - start) / Math.max(dur, 1e-6), 0, 1);

  function hexToRgb(hex) {
    const named = {
      red: "#e5484d", blue: "#3e7bfa", green: "#30a46c", yellow: "#f5c518", orange: "#f76b15",
      purple: "#8e4ec6", pink: "#e93d82", gray: "#8b8d98", grey: "#8b8d98", white: "#f4f4f5",
      black: "#1c1c1f", brown: "#8d5524", cyan: "#00a2c7", gold: "#d4a017", silver: "#c0c4cc", teal: "#12a594"
    };
    if (!hex) hex = "#8b8d98";
    hex = named[String(hex).toLowerCase()] || hex;
    let h = String(hex).replace("#", "");
    if (h.length === 3) h = h.split("").map(c => c + c).join("");
    const n = parseInt(h, 16);
    if (isNaN(n)) return [139, 141, 152];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const rgb = (c, k = 1, a = 1) => `rgba(${Math.round(clamp(c[0] * k, 0, 255))},${Math.round(clamp(c[1] * k, 0, 255))},${Math.round(clamp(c[2] * k, 0, 255))},${a})`;

  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }

  function wrapText(ctx, text, maxW) {
    const words = String(text || "").split(/\s+/); const lines = []; let line = "";
    words.forEach(w => { const test = line ? line + " " + w : w; if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test; });
    if (line) lines.push(line);
    return lines;
  }

  /* Caption bar at bottom, Shorts style. */
  function caption(ctx, W, H, text, alpha, opts = {}) {
    if (!text || alpha <= 0) return;
    const s = Math.min(W, H);
    const fs = Math.round(s * (opts.size || 0.042));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 ${fs}px Inter, system-ui, sans-serif`;
    const lines = wrapText(ctx, text, W * 0.82);
    const lh = fs * 1.25;
    const y0 = (opts.y != null ? opts.y : H * 0.86) - (lines.length - 1) * lh;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    lines.forEach((l, i) => {
      const y = y0 + i * lh;
      if (opts.box !== false) {
        const w = ctx.measureText(l).width + fs * 0.8;
        ctx.fillStyle = opts.bg || "rgba(0,0,0,0.55)";
        roundRect(ctx, W / 2 - w / 2, y - lh / 2, w, lh, fs * 0.25); ctx.fill();
      }
      ctx.fillStyle = opts.color || "#fff";
      ctx.fillText(l, W / 2, y + 1);
    });
    ctx.restore();
  }

  function title(ctx, W, H, text, alpha, opts = {}) {
    if (!text || alpha <= 0) return;
    const s = Math.min(W, H);
    const fs = Math.round(s * (opts.size || 0.06));
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.font = `800 ${fs}px Inter, system-ui, sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const lines = wrapText(ctx, text, W * 0.86);
    const y0 = (opts.y != null ? opts.y : H * 0.12);
    lines.forEach((l, i) => {
      if (opts.shadow !== false) { ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillText(l, W / 2 + fs * 0.04, y0 + i * fs * 1.15 + fs * 0.05); }
      ctx.fillStyle = opts.color || "#fff"; ctx.fillText(l, W / 2, y0 + i * fs * 1.15);
    });
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  /* Label with leader line from anchor to box */
  function label(ctx, ax, ay, bx, by, text, alpha, s, opts = {}) {
    if (alpha <= 0) return;
    ctx.save(); ctx.globalAlpha = alpha;
    const fs = Math.round(s * (opts.size || 0.026));
    ctx.font = `600 ${fs}px Inter, system-ui, sans-serif`;
    const w = ctx.measureText(text).width + fs * 0.9, h = fs * 1.7;
    const lc = opts.line || "rgba(255,255,255,0.85)";
    ctx.strokeStyle = lc; ctx.lineWidth = Math.max(1, s * 0.0025);
    const ex = lerp(ax, bx, Math.min(1, alpha * 1.5)), ey = lerp(ay, by, Math.min(1, alpha * 1.5));
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.fillStyle = lc; ctx.beginPath(); ctx.arc(ax, ay, s * 0.005, 0, Math.PI * 2); ctx.fill();
    const left = bx < ax;
    const rx = left ? bx - w : bx;
    ctx.fillStyle = opts.bg || "rgba(15,17,22,0.85)";
    roundRect(ctx, rx, by - h / 2, w, h, h * 0.3); ctx.fill();
    ctx.strokeStyle = opts.accent || "rgba(255,255,255,0.25)"; ctx.stroke();
    ctx.fillStyle = opts.color || "#fff"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.fillText(text, rx + fs * 0.45, by + 1);
    if (opts.sub) {
      ctx.font = `400 ${Math.round(fs * 0.78)}px Inter, system-ui, sans-serif`;
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      const lines = wrapText(ctx, opts.sub, Math.max(w, s * 0.28));
      lines.slice(0, 3).forEach((l, i) => ctx.fillText(l, rx + fs * 0.45, by + h * 0.5 + fs * 0.7 + i * fs * 0.95));
    }
    ctx.restore();
  }

  /* Split total duration among scenes, each scene may specify duration. */
  function sceneTimeline(scenes, defaultDur) {
    let t = 0;
    return scenes.map((s, i) => { const d = +s.duration > 0 ? +s.duration : defaultDur; const r = { scene: s, index: i, start: t, dur: d }; t += d; return r; });
  }
  function activeScene(tl, t) {
    for (let i = 0; i < tl.length; i++) if (t < tl[i].start + tl[i].dur) return tl[i];
    return tl[tl.length - 1];
  }

  return { clamp, lerp, ease, prog, hexToRgb, rgb, hash, rng, wrapText, caption, title, roundRect, label, sceneTimeline, activeScene };
})();

/* ---------- Tiny flat-shaded 3D engine (painter's algorithm) ---------- */
SS.three = (function () {
  const { hexToRgb, rgb } = SS.util;

  function v(x, y, z) { return [x, y, z]; }
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  /* Mesh primitives: return {verts, faces} with unit size centered at origin */
  function box() {
    const p = [[-.5, -.5, -.5], [.5, -.5, -.5], [.5, .5, -.5], [-.5, .5, -.5], [-.5, -.5, .5], [.5, -.5, .5], [.5, .5, .5], [-.5, .5, .5]];
    return { verts: p, faces: [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]] };
  }
  function sphere(seg = 14, ring = 10) {
    const verts = [], faces = [];
    for (let r = 0; r <= ring; r++) {
      const th = Math.PI * r / ring;
      for (let s = 0; s < seg; s++) { const ph = 2 * Math.PI * s / seg; verts.push([.5 * Math.sin(th) * Math.cos(ph), .5 * Math.cos(th), .5 * Math.sin(th) * Math.sin(ph)]); }
    }
    for (let r = 0; r < ring; r++) for (let s = 0; s < seg; s++) {
      const a = r * seg + s, b = r * seg + (s + 1) % seg, c = (r + 1) * seg + (s + 1) % seg, d = (r + 1) * seg + s;
      faces.push([a, b, c, d]);
    }
    return { verts, faces };
  }
  function cylinder(seg = 16, topScale = 1) {
    const verts = [], faces = [];
    for (let s = 0; s < seg; s++) { const a = 2 * Math.PI * s / seg; verts.push([.5 * Math.cos(a), -.5, .5 * Math.sin(a)]); }
    for (let s = 0; s < seg; s++) { const a = 2 * Math.PI * s / seg; verts.push([.5 * topScale * Math.cos(a), .5, .5 * topScale * Math.sin(a)]); }
    for (let s = 0; s < seg; s++) { const n = (s + 1) % seg; faces.push([s, n, seg + n, seg + s]); }
    faces.push([...Array(seg).keys()]);
    faces.push([...Array(seg).keys()].map(i => seg + i).reverse());
    return { verts, faces };
  }
  function cone(seg = 16) {
    const verts = [[0, .5, 0]], faces = [];
    for (let s = 0; s < seg; s++) { const a = 2 * Math.PI * s / seg; verts.push([.5 * Math.cos(a), -.5, .5 * Math.sin(a)]); }
    for (let s = 0; s < seg; s++) faces.push([0, 1 + (s + 1) % seg, 1 + s]);
    faces.push([...Array(seg).keys()].map(i => i + 1));
    return { verts, faces };
  }
  function torus(seg = 18, tube = 8, r = .35, tr = .15) {
    const verts = [], faces = [];
    for (let i = 0; i < seg; i++) { const a = 2 * Math.PI * i / seg; for (let j = 0; j < tube; j++) { const b = 2 * Math.PI * j / tube; verts.push([(r + tr * Math.cos(b)) * Math.cos(a), tr * Math.sin(b), (r + tr * Math.cos(b)) * Math.sin(a)]); } }
    for (let i = 0; i < seg; i++) for (let j = 0; j < tube; j++) { const a = i * tube + j, b = ((i + 1) % seg) * tube + j, c = ((i + 1) % seg) * tube + (j + 1) % tube, d = i * tube + (j + 1) % tube; faces.push([a, d, c, b]); }
    return { verts, faces };
  }
  const MESHES = {};
  function mesh(shape) {
    if (MESHES[shape]) return MESHES[shape];
    let m;
    switch (shape) {
      case "sphere": case "planet": case "ball": m = sphere(); break;
      case "cylinder": case "can": m = cylinder(); break;
      case "cone": m = cone(); break;
      case "pyramid": m = cone(4); break;
      case "torus": case "ring": m = torus(); break;
      case "disc": case "plate": m = cylinder(24); break;
      default: m = box();
    }
    MESHES[shape] = m; return m;
  }

  /* Camera: yaw/pitch orbit around target at distance. */
  function camera(W, H, opts) {
    const yaw = opts.yaw || 0, pitch = opts.pitch != null ? opts.pitch : 0.35, dist = opts.dist || 10, tgt = opts.target || [0, 0, 0];
    const fov = opts.fov || 1.0;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const eye = [tgt[0] + dist * cp * sy, tgt[1] + dist * sp, tgt[2] + dist * cp * cy];
    const f = norm(sub(tgt, eye)); const r = norm(cross(f, [0, 1, 0])); const u = cross(r, f);
    const scale = Math.min(W, H) / (2 * Math.tan(fov / 2));
    return {
      eye,
      toView(p) { const d = sub(p, eye); return [dot(d, r), dot(d, u), dot(d, f)]; },
      project(p) { const q = this.toView(p); const z = Math.max(q[2], 0.05); return [W / 2 + q[0] / z * scale, H / 2 - q[1] / z * scale, q[2]]; },
      scale
    };
  }

  /* Rotation matrices applied as yaw(y) then pitch(x) then roll(z) */
  function rotate(p, rx, ry, rz) {
    let [x, y, z] = p;
    if (rz) { const c = Math.cos(rz), s = Math.sin(rz); [x, y] = [x * c - y * s, x * s + y * c]; }
    if (rx) { const c = Math.cos(rx), s = Math.sin(rx); [y, z] = [y * c - z * s, y * s + z * c]; }
    if (ry) { const c = Math.cos(ry), s = Math.sin(ry); [x, z] = [x * c + z * s, -x * s + z * c]; }
    return [x, y, z];
  }

  const LIGHT = norm([0.5, 0.9, 0.6]);

  /* objects: [{shape, pos:[x,y,z], size:[sx,sy,sz], rot:[rx,ry,rz], color, alpha, emissive}] */
  function render(ctx, cam, objects, opts = {}) {
    const polys = [];
    objects.forEach(o => {
      if (!o || o.alpha === 0) return;
      const m = mesh(o.shape || "box");
      const sz = o.size || [1, 1, 1], pos = o.pos || [0, 0, 0], rot = o.rot || [0, 0, 0];
      const col = hexToRgb(o.color);
      const world = m.verts.map(vt => { const s = [vt[0] * sz[0], vt[1] * sz[1], vt[2] * sz[2]]; const r = rotate(s, rot[0], rot[1], rot[2]); return [r[0] + pos[0], r[1] + pos[1], r[2] + pos[2]]; });
      m.faces.forEach(f => {
        const a = world[f[0]], b = world[f[1]], c = world[f[2]];
        let n = norm(cross(sub(b, a), sub(c, a)));
        const center = [0, 0, 0]; f.forEach(i => { center[0] += world[i][0]; center[1] += world[i][1]; center[2] += world[i][2]; });
        center[0] /= f.length; center[1] /= f.length; center[2] /= f.length;
        const toEye = norm(sub(cam.eye, center));
        if (dot(n, toEye) < 0) { if (o.doubleSided) n = n.map(x => -x); else return; }
        const pts = f.map(i => cam.project(world[i]));
        if (pts.some(p => p[2] < 0.1)) return;
        const diff = Math.max(0, dot(n, LIGHT));
        const k = o.emissive ? 1.1 : 0.42 + 0.7 * diff;
        polys.push({ pts, depth: cam.toView(center)[2], fill: rgb(col, k, o.alpha == null ? 1 : o.alpha), stroke: opts.wire ? "rgba(255,255,255,0.15)" : rgb(col, k * 0.92, o.alpha == null ? 1 : o.alpha) });
      });
    });
    polys.sort((p, q) => q.depth - p.depth);
    ctx.lineJoin = "round";
    polys.forEach(p => {
      ctx.beginPath(); ctx.moveTo(p.pts[0][0], p.pts[0][1]);
      for (let i = 1; i < p.pts.length; i++) ctx.lineTo(p.pts[i][0], p.pts[i][1]);
      ctx.closePath(); ctx.fillStyle = p.fill; ctx.fill(); ctx.strokeStyle = p.stroke; ctx.lineWidth = 1; ctx.stroke();
    });
  }

  /* Ground grid on y = level */
  function grid(ctx, cam, size, step, level, color) {
    ctx.strokeStyle = color || "rgba(255,255,255,0.08)"; ctx.lineWidth = 1;
    for (let i = -size; i <= size; i += step) {
      const a = cam.project([i, level, -size]), b = cam.project([i, level, size]);
      if (a[2] > 0.1 && b[2] > 0.1) { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
      const c = cam.project([-size, level, i]), d = cam.project([size, level, i]);
      if (c[2] > 0.1 && d[2] > 0.1) { ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.stroke(); }
    }
  }

  return { camera, render, grid, rotate, mesh, v };
})();

SS.skills = SS.skills || {};

/* ---------- Text helpers used by the offline (no-API) generators ---------- */
SS.text = (function () {
  function sentences(text) {
    return String(text || "").replace(/\s+/g, " ").split(/(?<=[.!?])\s+|\n+|;\s+/).map(s => s.trim()).filter(s => s.length > 1);
  }
  function lines(text) { return String(text || "").split(/\n+/).map(s => s.trim()).filter(Boolean); }
  function short(s, n = 64) { s = String(s || "").trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : s; }
  function titleCase(s) { return String(s || "").replace(/\b\w/g, c => c.toUpperCase()); }
  function has(text, words) { const t = " " + String(text).toLowerCase() + " "; return words.some(w => t.includes(w)); }
  const STOP = new Set("a an the of to in on and or for with from by at is are was were be been it its this that these those what if how why when where who which into over under about as than then so very can will would could should do does did not no your you we our they their there here up down out off more most less much many some any each every just also only like".split(" "));
  function keywords(text, n = 6) {
    const counts = {};
    (String(text).toLowerCase().match(/[a-z][a-z\-']{2,}/g) || []).forEach(w => { if (!STOP.has(w)) counts[w] = (counts[w] || 0) + 1; });
    return Object.keys(counts).sort((a, b) => counts[b] - counts[a]).slice(0, n);
  }
  return { sentences, lines, short, titleCase, has, keywords };
})();
