/* /graph — a chart that builds itself: axes draw, bars grow, lines trace, numbers count up, callout lands. */
(function () {
  const U = SS.util, T = SS.text;
  const PALETTE = ["#4f8cff", "#ff8a3d", "#2fbf71", "#e5484d", "#a970ff", "#12b5cb", "#f5c518", "#e93d82"];

  function parseNumber(s) { const m = String(s).replace(/,/g, "").match(/-?\d+(\.\d+)?/); if (!m) return NaN; let v = parseFloat(m[0]); if (/\d\s*(k|thousand)\b/i.test(s)) v *= 1e3; if (/\d\s*(m|mn|million)\b/i.test(s)) v *= 1e6; if (/\d\s*(b|bn|billion)\b/i.test(s)) v *= 1e9; return v; }

  function heuristic(prompt, context) {
    const text = (context || "").trim() || prompt;
    let labels = [], series = [];
    const rows = T.lines(text).map(l => l.split(/\t|,(?=(?:[^"]*"[^"]*")*[^"]*$)|;|\|/).map(c => c.trim().replace(/^"|"$/g, ""))).filter(r => r.length >= 2);
    if (rows.length >= 2 && rows.every(r => r.length === rows[0].length)) {
      const header = rows[0]; const yearish = c => /^\s*(19|20)\d\d\s*$/.test(c);
      const headerIsText = header.slice(1).some(c => isNaN(parseNumber(c))) || (isNaN(parseNumber(header[0])) && header.slice(1).every(yearish) && !rows.slice(1).every(r => r.slice(1).every(yearish)));
      const body = headerIsText ? rows.slice(1) : rows;
      labels = body.map(r => r[0]);
      for (let c = 1; c < rows[0].length; c++) series.push({ name: headerIsText ? header[c] : (rows[0].length > 2 ? "Series " + c : T.short(prompt, 30)), values: body.map(r => parseNumber(r[c])) });
    } else {
      // "label: value" or "label value" pairs anywhere in the text
      const re = /([A-Za-zÀ-ɏ][\wÀ-ɏ .&'\-/]{0,30}?|\b\d{4}\b)\s*(?:[:=\-–]|\bwas\b|\bat\b|\bis\b)?\s*\$?\s*(-?\d[\d,]*(?:\.\d+)?)\s*(%|k|m|bn|b|million|billion|thousand)?/g;
      let m; while ((m = re.exec(text))) { const lab = m[1].trim(); if (!lab || /^(in|of|and|the|to|by)$/i.test(lab)) continue; labels.push(lab); series[0] = series[0] || { name: T.short(prompt, 30), values: [] }; series[0].values.push(parseNumber(m[2] + (m[3] || ""))); }
    }
    if (!labels.length) { labels = ["A", "B", "C", "D"]; series = [{ name: "Example", values: [12, 19, 7, 15] }]; }
    const isYears = labels.every(l => /^\d{4}$/.test(String(l).trim()));
    const pct = /%/.test(text); const sum = series[0].values.reduce((a, b) => a + (+b || 0), 0);
    let type = "bar";
    if (T.has(prompt + " " + text, ["pie", "share", "breakdown", "split", "composition"]) || (pct && Math.abs(sum - 100) < 2 && series.length === 1)) type = "pie";
    else if (isYears && labels.length > 4 || T.has(prompt, ["trend", "over time", "growth", "line"])) type = series.length > 1 ? "line" : "area";
    else if (labels.some(l => String(l).length > 12)) type = "hbar";
    const max = Math.max(...series[0].values); const hi = series[0].values.indexOf(max);
    const prefix = /\$/.test(text) ? "$" : "";
    return { title: T.short(prompt, 60), subtitle: "", type, unit: pct ? "%" : "", prefix, labels: labels.map(String), series: series.map((s, i) => Object.assign(s, { color: PALETTE[i % PALETTE.length] })), highlight: { index: hi, text: `Peak: ${labels[hi]}` }, source: "" };
  }

  function fmt(v, spec) {
    const a = Math.abs(v); let s;
    if (a >= 1e9) s = (v / 1e9).toFixed(a >= 1e10 ? 0 : 1) + "B"; else if (a >= 1e6) s = (v / 1e6).toFixed(a >= 1e7 ? 0 : 1) + "M"; else if (a >= 1e4) s = (v / 1e3).toFixed(0) + "K";
    else s = (Math.abs(v) < 10 && v % 1 !== 0) ? v.toFixed(1) : Math.round(v).toLocaleString();
    return (spec.prefix || "") + s + (spec.unit || "");
  }
  function niceMax(v) { if (v <= 0) return 1; const e = Math.pow(10, Math.floor(Math.log10(v))); const f = v / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e; }

  function duration(spec) { const n = (spec.labels || []).length; return U.clamp(4.5 + n * 0.35, 5, 12) + (spec.highlight ? 2 : 0) + 1.5; }

  function render(ctx, t, spec, W, H) {
    const s = Math.min(W, H); const dark = spec.theme !== "light";
    const bg = dark ? "#0f1218" : "#fbfbfd", ink = dark ? "#f4f4f5" : "#17181c", mute = dark ? "rgba(255,255,255,0.45)" : "rgba(0,0,0,0.45)", gridC = dark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.07)";
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const labels = spec.labels || []; const series = (spec.series || []).map((sr, i) => Object.assign({ color: PALETTE[i % PALETTE.length] }, sr, { values: (sr.values || []).map(Number) }));
    const n = labels.length; const total = duration(spec); const buildEnd = total - (spec.highlight ? 2 : 0) - 1.5;
    const axisK = U.ease.out(U.clamp(t / 0.8, 0, 1));
    const buildK = U.clamp((t - 0.7) / (buildEnd - 0.7), 0, 1);
    // titles
    const fsT = Math.round(s * 0.05);
    ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.fillStyle = ink; ctx.globalAlpha = U.clamp(t / 0.5, 0, 1);
    ctx.font = `800 ${fsT}px Inter, system-ui, sans-serif`;
    const tl = U.wrapText(ctx, spec.title || "", W * 0.88); tl.slice(0, 2).forEach((l, i) => ctx.fillText(l, W * 0.06, H * 0.06 + i * fsT * 1.1));
    let top = H * 0.06 + Math.min(2, tl.length) * fsT * 1.1 + s * 0.01;
    if (spec.subtitle) { ctx.font = `500 ${Math.round(s * 0.026)}px Inter, system-ui, sans-serif`; ctx.fillStyle = mute; ctx.fillText(spec.subtitle, W * 0.06, top); top += s * 0.04; }
    ctx.globalAlpha = 1;
    // legend
    if (series.length > 1 && spec.type !== "pie") { let lx = W * 0.06; ctx.font = `600 ${Math.round(s * 0.022)}px Inter, system-ui, sans-serif`; series.forEach(sr => { ctx.fillStyle = sr.color; ctx.fillRect(lx, top + s * 0.006, s * 0.02, s * 0.02); ctx.fillStyle = ink; ctx.fillText(sr.name, lx + s * 0.03, top + s * 0.003); lx += ctx.measureText(sr.name).width + s * 0.07; }); top += s * 0.045; }
    const area = { x: W * 0.12, y: top + s * 0.04, w: W * 0.82, h: H * 0.84 - top - s * 0.1 };
    if (spec.source) { ctx.font = `400 ${Math.round(s * 0.018)}px Inter, system-ui, sans-serif`; ctx.fillStyle = mute; ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.fillText("Source: " + spec.source, W * 0.06, H * 0.97); }

    if (spec.type === "pie" || spec.type === "donut") return pie(ctx, t, spec, W, H, s, series[0] || { values: [] }, labels, buildK, area, ink, mute, bg, total);

    const allVals = series.flatMap(sr => sr.values).filter(isFinite);
    const vmax = niceMax(Math.max(0, ...allVals)), vmin = Math.min(0, ...allVals) < 0 ? -niceMax(-Math.min(...allVals)) : 0;
    const horiz = spec.type === "hbar";
    const fsA = Math.round(s * 0.02);
    ctx.font = `500 ${fsA}px Inter, system-ui, sans-serif`;
    // grid + axis labels
    const ticks = [2.5, 5].includes(+(vmax / Math.pow(10, Math.floor(Math.log10(vmax || 1)))).toFixed(2)) ? 5 : 4;
    for (let i = 0; i <= ticks; i++) {
      const v = vmin + (vmax - vmin) * i / ticks; ctx.strokeStyle = gridC; ctx.lineWidth = 1; ctx.fillStyle = mute; ctx.globalAlpha = axisK;
      if (!horiz) { const y = area.y + area.h - area.h * i / ticks; ctx.beginPath(); ctx.moveTo(area.x, y); ctx.lineTo(area.x + area.w * axisK, y); ctx.stroke(); ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.fillText(fmt(v, spec), area.x - s * 0.012, y); }
      else { const ax = area.x + W * 0.1, aw = area.w - W * 0.1; const x = ax + aw * i / ticks; ctx.beginPath(); ctx.moveTo(x, area.y); ctx.lineTo(x, area.y + area.h * axisK); ctx.stroke(); ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillText(fmt(v, spec), x, area.y + area.h + s * 0.01); }
    }
    ctx.globalAlpha = 1;
    const yOf = v => area.y + area.h - (v - vmin) / (vmax - vmin) * area.h;
    const hi = spec.highlight && isFinite(+spec.highlight.index) ? +spec.highlight.index : -1;
    const hiK = U.clamp((t - buildEnd) / 0.6, 0, 1);
    let hiPoint = null;

    if (spec.type === "line" || spec.type === "area") {
      const step = area.w / Math.max(1, n - 1);
      series.forEach((sr, si) => {
        const k = U.clamp(buildK * 1.1 - si * 0.08, 0, 1); const upto = k * (n - 1);
        const pts = sr.values.map((v, i) => [area.x + i * step, yOf(isFinite(v) ? v : 0)]);
        const last = Math.floor(upto); const frac = upto - last;
        const path = pts.slice(0, last + 1); if (last < n - 1 && pts[last + 1]) path.push([U.lerp(pts[last][0], pts[last + 1][0], frac), U.lerp(pts[last][1], pts[last + 1][1], frac)]);
        if (path.length < 1) return;
        if (spec.type === "area" || series.length === 1) { const g = ctx.createLinearGradient(0, area.y, 0, area.y + area.h); g.addColorStop(0, U.rgb(U.hexToRgb(sr.color), 1, 0.35)); g.addColorStop(1, U.rgb(U.hexToRgb(sr.color), 1, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(path[0][0], yOf(Math.max(vmin, 0))); path.forEach(p => ctx.lineTo(p[0], p[1])); ctx.lineTo(path[path.length - 1][0], yOf(Math.max(vmin, 0))); ctx.closePath(); ctx.fill(); }
        ctx.strokeStyle = sr.color; ctx.lineWidth = Math.max(2, s * 0.006); ctx.lineJoin = "round"; ctx.lineCap = "round";
        ctx.beginPath(); path.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
        const head = path[path.length - 1];
        ctx.fillStyle = sr.color; ctx.beginPath(); ctx.arc(head[0], head[1], s * 0.009, 0, Math.PI * 2); ctx.fill();
        // running value tag
        if (k < 1 || si === 0) { const idx = Math.min(n - 1, Math.round(upto)); const v = U.lerp(sr.values[Math.floor(upto)] || 0, sr.values[Math.min(n - 1, Math.floor(upto) + 1)] || 0, frac); ctx.font = `700 ${Math.round(s * 0.026)}px Inter, system-ui, sans-serif`; ctx.fillStyle = sr.color; ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.fillText(fmt(v, spec), head[0] + s * 0.012, head[1] - s * 0.01); }
        pts.forEach((p, i) => { if (i <= upto && n <= 16) { ctx.fillStyle = bg; ctx.strokeStyle = sr.color; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p[0], p[1], s * 0.005, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); } });
        if (si === 0 && hi >= 0 && pts[hi]) hiPoint = pts[hi];
      });
      ctx.fillStyle = mute; ctx.font = `500 ${fsA}px Inter, system-ui, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "top";
      const every = Math.ceil(n / 10);
      labels.forEach((l, i) => { if (i % every === 0 || i === n - 1) { ctx.globalAlpha = axisK; ctx.fillText(l, area.x + i * step, area.y + area.h + s * 0.012); } }); ctx.globalAlpha = 1;
    } else if (horiz) {
      const ax = area.x + W * 0.1, aw = area.w - W * 0.1; const band = area.h / n; const bh = band * 0.7 / series.length;
      labels.forEach((l, i) => {
        ctx.fillStyle = ink; ctx.font = `600 ${fsA}px Inter, system-ui, sans-serif`; ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.globalAlpha = axisK;
        ctx.fillText(T.short(l, 22), ax - s * 0.012, area.y + band * i + band / 2); ctx.globalAlpha = 1;
        series.forEach((sr, si) => {
          const k = U.ease.out(U.clamp(buildK * (n + 2) / 3 - i * 0.35 * (3 / 3), 0, 1)); const v = (sr.values[i] || 0) * k;
          const w = aw * (v - vmin) / (vmax - vmin); const y = area.y + band * i + band * 0.15 + si * bh;
          const dim = hiK > 0 && hi >= 0 && i !== hi ? 1 - 0.5 * hiK : 1;
          ctx.globalAlpha = dim; ctx.fillStyle = sr.color; U.roundRect(ctx, ax, y, Math.max(0, w), bh * 0.9, bh * 0.2); ctx.fill();
          ctx.fillStyle = ink; ctx.font = `700 ${fsA}px Inter, system-ui, sans-serif`; ctx.textAlign = "left"; if (k > 0) ctx.fillText(fmt(v, spec), ax + w + s * 0.01, y + bh * 0.45); ctx.globalAlpha = 1;
          if (si === 0 && i === hi) hiPoint = [ax + w, y + bh * 0.45];
        });
      });
    } else {
      const band = area.w / n; const bw = band * 0.68 / series.length;
      labels.forEach((l, i) => {
        series.forEach((sr, si) => {
          const k = U.ease.out(U.clamp((buildK * (n + 3) - i) / 3, 0, 1)); const v = (sr.values[i] || 0) * k;
          const x = area.x + band * i + band * 0.16 + si * bw; const y0 = yOf(0), y1 = yOf(v);
          const dim = hiK > 0 && hi >= 0 && i !== hi ? 1 - 0.5 * hiK : 1;
          ctx.globalAlpha = dim; ctx.fillStyle = sr.color; U.roundRect(ctx, x, Math.min(y0, y1), bw * 0.92, Math.abs(y0 - y1), Math.min(bw * 0.15, s * 0.01)); ctx.fill();
          if (k > 0.02) { ctx.fillStyle = ink; ctx.font = `700 ${Math.round(Math.min(fsA * 1.1, bw * 0.45))}px Inter, system-ui, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "bottom"; ctx.fillText(fmt(v, spec), x + bw * 0.46, Math.min(y0, y1) - s * 0.006); }
          ctx.globalAlpha = 1;
          if (si === 0 && i === hi) hiPoint = [x + bw * 0.46, Math.min(y0, y1) - s * 0.035];
        });
        ctx.fillStyle = mute; ctx.font = `500 ${fsA}px Inter, system-ui, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.globalAlpha = axisK;
        ctx.fillText(T.short(l, Math.max(6, Math.floor(band / fsA * 1.6))), area.x + band * i + band / 2, area.y + area.h + s * 0.012); ctx.globalAlpha = 1;
      });
    }
    // baseline
    ctx.strokeStyle = mute; ctx.lineWidth = 1.5; ctx.beginPath();
    if (!horiz) { ctx.moveTo(area.x, yOf(0)); ctx.lineTo(area.x + area.w * axisK, yOf(0)); } else { const ax = area.x + W * 0.1; ctx.moveTo(ax, area.y); ctx.lineTo(ax, area.y + area.h * axisK); }
    ctx.stroke();
    if (hiPoint && spec.highlight && spec.highlight.text && hiK > 0) callout(ctx, hiPoint, spec.highlight.text, hiK, s, W, H, area);
    if (spec.caption) U.caption(ctx, W, H, spec.caption, U.clamp((t - buildEnd - 1) / 0.5, 0, 1), { y: H * 0.93, size: 0.03 });
  }

  function callout(ctx, p, text, k, s, W, H, area) {
    const fs = Math.round(s * 0.026); ctx.save(); ctx.font = `700 ${fs}px Inter, system-ui, sans-serif`;
    const w = ctx.measureText(text).width + fs * 1.2, h = fs * 2;
    let bx = U.clamp(p[0] - w / 2, area.x, W - w - s * 0.03), by = Math.max(area.y - h * 0.4, p[1] - h - s * 0.06);
    const e = U.ease.back(k); ctx.globalAlpha = k;
    ctx.strokeStyle = "#ffcc33"; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0], by + h); ctx.stroke(); ctx.setLineDash([]);
    ctx.translate(bx + w / 2, by + h / 2); ctx.scale(e, e); ctx.translate(-(bx + w / 2), -(by + h / 2));
    ctx.fillStyle = "#ffcc33"; U.roundRect(ctx, bx, by, w, h, h * 0.3); ctx.fill();
    ctx.fillStyle = "#111"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text, bx + w / 2, by + h / 2 + 1);
    ctx.restore();
  }

  function pie(ctx, t, spec, W, H, s, sr, labels, buildK, area, ink, mute, bg, total) {
    const vals = sr.values.map(v => Math.max(0, +v || 0)); const sum = vals.reduce((a, b) => a + b, 0) || 1;
    const cx = W / 2, cy = area.y + area.h / 2, r = Math.min(area.w, area.h) * 0.36;
    const sweep = U.ease.inOut(buildK) * Math.PI * 2; let a0 = -Math.PI / 2;
    const hi = spec.highlight ? +spec.highlight.index : -1; const hiK = U.clamp((t - (total - 3.5)) / 0.6, 0, 1);
    vals.forEach((v, i) => {
      const a = v / sum * Math.PI * 2; const start = a0, end = Math.min(a0 + a, -Math.PI / 2 + sweep); a0 += a;
      if (end <= start) return;
      const pop = i === hi ? s * 0.025 * U.ease.back(hiK) : 0; const mid = (start + start + a) / 2;
      ctx.fillStyle = (spec.colors && spec.colors[i]) || PALETTE[i % PALETTE.length];
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(mid) * pop, cy + Math.sin(mid) * pop); ctx.arc(cx + Math.cos(mid) * pop, cy + Math.sin(mid) * pop, r, start, end); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = bg; ctx.lineWidth = 3; ctx.stroke();
      if (end >= start + a - 1e-6) {
        const lk = U.clamp((sweep - (start + Math.PI / 2 + a)) / 0.6 + 0.4, 0, 1);
        const lx = cx + Math.cos(mid) * (r * 1.18 + pop), ly = cy + Math.sin(mid) * (r * 1.18 + pop);
        ctx.globalAlpha = lk; ctx.fillStyle = ink; ctx.font = `700 ${Math.round(s * 0.026)}px Inter, system-ui, sans-serif`; ctx.textAlign = Math.cos(mid) >= 0 ? "left" : "right"; ctx.textBaseline = "middle";
        ctx.fillText(fmt(v, spec), lx, ly - s * 0.014); ctx.font = `500 ${Math.round(s * 0.02)}px Inter, system-ui, sans-serif`; ctx.fillStyle = mute; ctx.fillText(T.short(labels[i] || "", 20), lx, ly + s * 0.014); ctx.globalAlpha = 1;
      }
    });
    if (spec.type === "donut" || true) { ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = ink; ctx.font = `800 ${Math.round(s * 0.05)}px Inter, system-ui, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(fmt(sum * U.ease.out(buildK), spec), cx, cy - s * 0.01);
      ctx.font = `500 ${Math.round(s * 0.02)}px Inter, system-ui, sans-serif`; ctx.fillStyle = mute; ctx.fillText(spec.centerLabel || "total", cx, cy + s * 0.03); }
    if (hi >= 0 && spec.highlight && spec.highlight.text && hiK > 0) U.caption(ctx, W, H, spec.highlight.text, hiK, { y: area.y + area.h + s * 0.02, size: 0.03, bg: "#ffcc33", color: "#111" });
    if (spec.caption) U.caption(ctx, W, H, spec.caption, U.clamp((t - total + 1.2) / 0.5, 0, 1), { y: H * 0.93, size: 0.03 });
  }

  SS.skills.graph = {
    id: "graph", slash: "/graph", name: "Self-building chart", tagline: "a chart that builds itself",
    placeholder: "Mobile money users in Africa, 2015-2024",
    examples: ["World population by continent", "Mobile money accounts in Sub-Saharan Africa 2015-2024", "Our quarterly revenue: Q1 120, Q2 150, Q3 135, Q4 210"],
    contextHint: "Paste data: CSV (with a header row), 'Label: value' lines, or describe it and let Claude fill in figures.",
    schema: `{
  "title": string (<= 60 chars),
  "subtitle": string (<= 80 chars, units or timeframe),
  "type": "bar"|"hbar"|"line"|"area"|"pie"|"donut",
  "theme": "dark"|"light",
  "prefix": string (e.g. "$" or ""), "unit": string (e.g. "%", " t", or ""),
  "labels": [string],  // categories or x values, 3-20
  "series": [ { "name": string, "values": [number] (same length as labels), "color": "#rrggbb" } ],  // 1-3 series; pie uses only the first
  "highlight": { "index": number (label index to call out), "text": string (<= 40 chars) },
  "caption": string (<= 90 chars, the takeaway),
  "source": string (where the numbers come from, or "Illustrative" if estimated)
}`,
    guidance: "Use the user's numbers exactly when given. If you must estimate, use well-known public figures, round sensibly, and set source to name it (or 'Illustrative'). Pick the chart type that fits: time series -> line/area, ranking -> hbar, parts of a whole -> pie/donut, comparison -> bar.",
    heuristic, render, duration
  };
})();
