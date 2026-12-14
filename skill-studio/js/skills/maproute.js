/* /map-route — tilted 3D map; the route draws itself stop by stop while the camera follows. */
(function () {
  const U = SS.util, T = SS.text, E = SS.three;
  const R_EARTH = 6371;

  function toRad(d) { return d * Math.PI / 180; }
  function haversine(a, b) {
    const dLat = toRad(b.lat - a.lat), dLon = toRad(b.lon - a.lon);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
    return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  /* great-circle interpolation, returns {lat, lon} */
  function slerp(a, b, f) {
    const p1 = toRad(a.lat), l1 = toRad(a.lon), p2 = toRad(b.lat), l2 = toRad(b.lon);
    const v1 = [Math.cos(p1) * Math.cos(l1), Math.cos(p1) * Math.sin(l1), Math.sin(p1)];
    const v2 = [Math.cos(p2) * Math.cos(l2), Math.cos(p2) * Math.sin(l2), Math.sin(p2)];
    const d = Math.acos(U.clamp(v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2], -1, 1));
    if (d < 1e-6) return { lat: a.lat, lon: a.lon };
    const A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
    const v = [A * v1[0] + B * v2[0], A * v1[1] + B * v2[1], A * v1[2] + B * v2[2]];
    let lon = Math.atan2(v[1], v[0]) * 180 / Math.PI;
    // keep lon continuous with a's unwrapped longitude
    while (lon - a.lon > 180) lon -= 360; while (lon - a.lon < -180) lon += 360;
    return { lat: Math.atan2(v[2], Math.hypot(v[0], v[1])) * 180 / Math.PI, lon };
  }

  function prepare(spec) {
    if (spec._prep && spec._prep.src === spec.stops) return spec._prep;
    const stops = (spec.stops || []).filter(s => isFinite(+s.lat) && isFinite(+s.lon)).map(s => Object.assign({}, s, { lat: +s.lat, lon: +s.lon }));
    for (let i = 1; i < stops.length; i++) { while (stops[i].lon - stops[i - 1].lon > 180) stops[i].lon -= 360; while (stops[i].lon - stops[i - 1].lon < -180) stops[i].lon += 360; }
    const mode = spec.mode || "plane";
    const segs = [];
    let total = 0;
    for (let i = 1; i < stops.length; i++) {
      const km = haversine(stops[i - 1], stops[i]); total += km;
      const pts = []; const n = 64;
      for (let j = 0; j <= n; j++) pts.push(mode === "plane" || mode === "ship" ? slerp(stops[i - 1], stops[i], j / n) : { lat: U.lerp(stops[i - 1].lat, stops[i].lat, j / n), lon: U.lerp(stops[i - 1].lon, stops[i].lon, j / n) });
      segs.push({ km, pts, cum: total });
    }
    const lats = [], lons = [];
    stops.forEach(s => { lats.push(s.lat); lons.push(s.lon); });
    segs.forEach(sg => sg.pts.forEach(p => { lats.push(p.lat); lons.push(p.lon); }));
    if (!lats.length) { lats.push(0); lons.push(0); }
    const minLat = Math.min(...lats), maxLat = Math.max(...lats), minLon = Math.min(...lons), maxLon = Math.max(...lons);
    const lat0 = (minLat + maxLat) / 2, lon0 = (minLon + maxLon) / 2;
    const cosL = Math.max(0.25, Math.cos(toRad(lat0)));
    const span = Math.max((maxLon - minLon) * cosL, maxLat - minLat, 3);
    const k = 10 / span;
    const toWorld = (lat, lon, h = 0) => [(lon - lon0) * cosL * k, h, -(lat - lat0) * k];
    const durs = { intro: 1.6, seg: [], pause: +spec.pause > 0 ? +spec.pause : 1.1, outro: 2.6 };
    segs.forEach(sg => durs.seg.push(U.clamp(1.6 + Math.log10(1 + sg.km) * 0.45, 1.8, 3.6)));
    const prep = { src: spec.stops, stops, segs, total, toWorld, k, lon0, lat0, cosL, span, mode, durs };
    Object.defineProperty(spec, "_prep", { value: prep, enumerable: false, configurable: true, writable: true });
    return prep;
  }

  function duration(spec) { const p = prepare(spec); return p.durs.intro + p.durs.pause + p.durs.seg.reduce((a, b) => a + b + p.durs.pause, 0) + p.durs.outro; }

  /* clip polygon (view space) against z >= near, then project */
  function clipProject(cam, W, H, world) {
    const near = 0.3; const v = world.map(p => cam.toView(p)); const out = [];
    for (let i = 0; i < v.length; i++) {
      const a = v[i], b = v[(i + 1) % v.length];
      const ain = a[2] >= near, bin = b[2] >= near;
      if (ain) out.push(a);
      if (ain !== bin) { const f = (near - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, near]); }
    }
    return out.map(q => [W / 2 + q[0] / q[2] * cam.scale, H / 2 - q[1] / q[2] * cam.scale]);
  }
  function lineProject(cam, W, H, pts) { return pts.map(p => { const q = cam.toView(p); return q[2] < 0.3 ? null : [W / 2 + q[0] / q[2] * cam.scale, H / 2 - q[1] / q[2] * cam.scale]; }); }

  let RING_BOX = null;
  function ringBoxes() {
    if (RING_BOX) return RING_BOX;
    RING_BOX = SS.WORLD.land.map(r => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; r.forEach(([x, y]) => { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); }); return [a, b, c, d]; });
    return RING_BOX;
  }

  function drawMap(ctx, cam, W, H, prep, theme) {
    ctx.fillStyle = theme.sea; ctx.fillRect(0, 0, W, H);
    const viewLon = 90 / Math.max(prep.cosL, 0.3) + prep.span * 2, viewLat = 70 + prep.span;
    const boxes = ringBoxes();
    ctx.lineJoin = "round";
    [-360, 0, 360].forEach(off => {
      SS.WORLD.land.forEach((ring, i) => {
        const bb = boxes[i];
        if (bb[1] + off < prep.lon0 - viewLon || bb[0] + off > prep.lon0 + viewLon || bb[3] < prep.lat0 - viewLat || bb[2] > prep.lat0 + viewLat) return;
        const pts = clipProject(cam, W, H, ring.map(([lon, lat]) => prep.toWorld(lat, lon + off)));
        if (pts.length < 3) return;
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let j = 1; j < pts.length; j++) ctx.lineTo(pts[j][0], pts[j][1]); ctx.closePath();
        ctx.fillStyle = theme.land; ctx.fill(); ctx.strokeStyle = theme.coast; ctx.lineWidth = 1.2; ctx.stroke();
      });
      ctx.strokeStyle = theme.border; ctx.lineWidth = 0.8; ctx.setLineDash([3, 3]);
      SS.WORLD.borders.forEach(line => {
        const x0 = line[0][0] + off; if (Math.abs(x0 - prep.lon0) > viewLon + 40) return;
        const pts = lineProject(cam, W, H, line.map(([lon, lat]) => prep.toWorld(lat, lon + off)));
        ctx.beginPath(); let pen = false; pts.forEach(p => { if (!p) { pen = false; return; } pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; }); ctx.stroke();
      });
      ctx.setLineDash([]);
    });
    // graticule
    const step = prep.span > 60 ? 15 : prep.span > 20 ? 5 : prep.span > 6 ? 2 : 1;
    ctx.strokeStyle = theme.grid; ctx.lineWidth = 1;
    for (let lon = Math.floor((prep.lon0 - viewLon) / step) * step; lon <= prep.lon0 + viewLon; lon += step) {
      const pts = lineProject(cam, W, H, [-80, -40, 0, 40, 80].map(la => prep.toWorld(la, lon)).filter(p => Math.abs(p[2]) < 400));
      ctx.beginPath(); let pen = false; pts.forEach(p => { if (!p) { pen = false; return; } pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; }); ctx.stroke();
    }
    for (let lat = -80; lat <= 80; lat += step) {
      if (Math.abs(lat - prep.lat0) > viewLat) continue;
      const pts = lineProject(cam, W, H, [-1, -0.5, 0, 0.5, 1].map(f => prep.toWorld(lat, prep.lon0 + f * viewLon)));
      ctx.beginPath(); let pen = false; pts.forEach(p => { if (!p) { pen = false; return; } pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; }); ctx.stroke();
    }
  }

  const THEMES = {
    dark: { sea: "#0d1b2a", land: "#1f3347", coast: "#3d6a8f", border: "rgba(140,180,220,0.25)", grid: "rgba(120,170,220,0.08)", route: "#ffb02e", pin: "#ff4d6d", text: "#fff" },
    light: { sea: "#cfe6f5", land: "#f4efe3", coast: "#9db8c9", border: "rgba(90,110,130,0.35)", grid: "rgba(60,100,140,0.10)", route: "#e5484d", pin: "#1d4ed8", text: "#111" },
    satellite: { sea: "#0a2a43", land: "#3d5a32", coast: "#86a06a", border: "rgba(255,255,255,0.2)", grid: "rgba(255,255,255,0.06)", route: "#ffe066", pin: "#ff5d5d", text: "#fff" }
  };

  function routeHeight(prep, km, f) { return prep.mode === "plane" ? Math.sin(Math.PI * f) * U.clamp(km * prep.k / 111 * 0.18, 0.15, 2.8) : 0.03; }

  function render(ctx, t, spec, W, H) {
    const prep = prepare(spec); const s = Math.min(W, H);
    const theme = THEMES[spec.theme] || THEMES.dark;
    const { stops, segs, durs } = prep;
    // timeline
    let tt = t - durs.intro - durs.pause; let segI = -1, segF = 0, arrived = 0;
    if (t < durs.intro + durs.pause) { segI = -1; arrived = t >= durs.intro ? 1 : 0; }
    else {
      for (let i = 0; i < segs.length; i++) {
        if (tt < durs.seg[i]) { segI = i; segF = U.ease.inOut(tt / durs.seg[i]); arrived = i + 1; break; }
        tt -= durs.seg[i];
        if (tt < durs.pause) { segI = i; segF = 1; arrived = i + 2; break; }
        tt -= durs.pause;
        segI = i; segF = 1; arrived = i + 2;
      }
    }
    const done = t >= duration(spec) - durs.outro;
    // head position
    let head = stops[0] ? prep.toWorld(stops[0].lat, stops[0].lon) : [0, 0, 0];
    if (segI >= 0 && segs[segI]) { const sg = segs[segI]; const n = sg.pts.length - 1; const fi = segF * n; const a = sg.pts[Math.floor(fi)], b = sg.pts[Math.min(n, Math.floor(fi) + 1)]; const ll = { lat: U.lerp(a.lat, b.lat, fi % 1), lon: U.lerp(a.lon, b.lon, fi % 1) }; head = prep.toWorld(ll.lat, ll.lon, routeHeight(prep, sg.km, segF)); }
    // camera: follow head, zoom out at the end
    const introK = U.ease.out(U.clamp(t / durs.intro, 0, 1));
    const outK = U.ease.inOut(U.clamp((t - (duration(spec) - durs.outro)) / (durs.outro * 0.7), 0, 1));
    const follow = [head[0] * 0.75, 0, head[2] * 0.75];
    const target = [U.lerp(follow[0], 0, outK), 0, U.lerp(follow[2], 0, outK)];
    const segZoom = segI >= 0 && segs[segI] ? Math.sin(Math.PI * segF) * 0.35 : 0;
    const dist = U.lerp(26, 9.5 + segZoom * 6, introK) * (1 + outK * 0.55);
    const cam = E.camera(W, H, { yaw: U.lerp(-0.25, 0.12, U.clamp(t / duration(spec), 0, 1)), pitch: U.lerp(1.25, 0.82, introK) + outK * 0.25, dist, target, fov: 0.95 });
    drawMap(ctx, cam, W, H, prep, theme);

    // route: completed segments + current partial
    const lw = Math.max(2, s * 0.006);
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    segs.forEach((sg, i) => {
      if (i > segI) return; const f = i < segI ? 1 : segF; if (f <= 0) return;
      const n = sg.pts.length - 1; const m = Math.max(1, Math.round(f * n));
      const world = []; for (let j = 0; j <= m; j++) { const ff = j / n; world.push(prep.toWorld(sg.pts[j].lat, sg.pts[j].lon, routeHeight(prep, sg.km, ff))); }
      world[world.length - 1] = i === segI ? head : world[world.length - 1];
      // shadow on ground for flights
      if (prep.mode === "plane") { const sh = lineProject(cam, W, H, world.map(p => [p[0], 0.01, p[2]])); ctx.strokeStyle = "rgba(0,0,0,0.25)"; ctx.lineWidth = lw * 0.7; ctx.setLineDash([lw, lw * 2]); ctx.beginPath(); let pen = false; sh.forEach(p => { if (!p) { pen = false; return; } pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; }); ctx.stroke(); ctx.setLineDash([]); }
      const pr = lineProject(cam, W, H, world);
      ctx.strokeStyle = theme.route; ctx.lineWidth = lw; ctx.shadowColor = theme.route; ctx.shadowBlur = s * 0.015;
      if (prep.mode === "walk") ctx.setLineDash([lw * 0.5, lw * 2]);
      ctx.beginPath(); let pen = false; pr.forEach(p => { if (!p) { pen = false; return; } pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; }); ctx.stroke();
      ctx.setLineDash([]); ctx.shadowBlur = 0;
    });

    // pins
    stops.forEach((st, i) => {
      if (i >= arrived) return;
      const base = prep.toWorld(st.lat, st.lon); const since = i === 0 ? t - durs.intro : null;
      const pop = U.ease.back(U.clamp(i === 0 ? (t - durs.intro) / 0.5 : 1, 0, 1));
      const top = [base[0], 0.9 * pop, base[2]];
      const a = cam.project(base), b = cam.project(top); if (a[2] < 0.3 || b[2] < 0.3) return;
      ctx.strokeStyle = theme.pin; ctx.lineWidth = Math.max(1.5, s * 0.003); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.ellipse(a[0], a[1], s * 0.012, s * 0.005, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = theme.pin; ctx.beginPath(); ctx.arc(b[0], b[1], s * 0.011 * pop, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(b[0], b[1], s * 0.0045 * pop, 0, Math.PI * 2); ctx.fill();
      const isLatest = i === arrived - 1 && !done;
      const lab = (i + 1) + ". " + st.name;
      U.label(ctx, b[0], b[1], b[0] + (b[0] > W * 0.6 ? -1 : 1) * s * 0.05, b[1] - s * 0.05, lab, pop * (isLatest || done ? 1 : 0.75), s, { size: isLatest ? 0.028 : 0.022, sub: isLatest ? st.note : null, accent: isLatest ? theme.route : undefined });
    });

    // vehicle
    if (segI >= 0 && segF > 0 && segF < 1) {
      const sg = segs[segI]; const q = cam.project(head); const ahead = segF + 0.01;
      const n = sg.pts.length - 1; const pA = sg.pts[Math.min(n, Math.ceil(ahead * n))];
      const q2 = cam.project(prep.toWorld(pA.lat, pA.lon, routeHeight(prep, sg.km, ahead)));
      const ang = Math.atan2(q2[1] - q[1], q2[0] - q[0]);
      ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(ang);
      const z = s * 0.022; ctx.fillStyle = "#fff"; ctx.strokeStyle = theme.route; ctx.lineWidth = 2;
      ctx.beginPath();
      if (prep.mode === "plane") { ctx.moveTo(z, 0); ctx.lineTo(-z * 0.6, -z * 0.15); ctx.lineTo(-z * 0.3, -z * 0.9); ctx.lineTo(-z * 0.05, -z * 0.15); ctx.lineTo(-z * 0.75, -z * 0.1); ctx.lineTo(-z * 0.9, -z * 0.4); ctx.lineTo(-z, 0); ctx.lineTo(-z * 0.9, z * 0.4); ctx.lineTo(-z * 0.75, z * 0.1); ctx.lineTo(-z * 0.05, z * 0.15); ctx.lineTo(-z * 0.3, z * 0.9); ctx.lineTo(-z * 0.6, z * 0.15); ctx.closePath(); }
      else if (prep.mode === "ship") { ctx.moveTo(z, 0); ctx.lineTo(z * 0.3, -z * 0.45); ctx.lineTo(-z, -z * 0.45); ctx.lineTo(-z, z * 0.45); ctx.lineTo(z * 0.3, z * 0.45); ctx.closePath(); }
      else { ctx.arc(0, 0, z * 0.5, 0, Math.PI * 2); }
      ctx.fill(); ctx.stroke(); ctx.restore();
    }

    // HUD
    const fs = Math.round(s * 0.028);
    let km = 0; segs.forEach((sg, i) => { if (i < segI) km += sg.km; else if (i === segI) km += sg.km * segF; });
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "rgba(0,0,0,0.45)"; U.roundRect(ctx, s * 0.04, H - s * 0.13, s * 0.36, s * 0.09, s * 0.015); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.65)"; ctx.font = `600 ${Math.round(fs * 0.7)}px Inter, system-ui, sans-serif`; ctx.fillText(((spec.mode || "plane") + " · distance").toUpperCase(), s * 0.06, H - s * 0.095);
    ctx.fillStyle = "#fff"; ctx.font = `800 ${Math.round(fs * 1.2)}px Inter, system-ui, sans-serif`;
    const unit = spec.units === "mi" ? "mi" : "km"; const val = unit === "mi" ? km * 0.621371 : km;
    ctx.fillText(Math.round(val).toLocaleString() + " " + unit, s * 0.06, H - s * 0.055);
    U.title(ctx, W, H, spec.title, U.clamp(t / 0.6, 0, 1), { size: 0.048, y: H * 0.07, color: theme.text });
    if (done && spec.outro) U.caption(ctx, W, H, spec.outro, U.clamp((t - (duration(spec) - durs.outro)) / 0.5, 0, 1), { y: H * 0.8 });
  }

  function heuristic(prompt, context) {
    const all = prompt + ". " + (context || "");
    let found = SS.GAZETTEER.find(all);
    const via = prompt.split(/\bvia\b/i);
    if (via.length === 2) { const ends = SS.GAZETTEER.find(via[0]), mids = SS.GAZETTEER.find(via[1]); if (ends.length >= 2 && mids.length) found = [ends[0], ...mids, ...ends.slice(1)].concat(found.filter(p => ![...ends, ...mids].includes(p))); }
    const stops = (found.length ? found : [SS.GAZETTEER.index["kinshasa"], SS.GAZETTEER.index["paris"]]).slice(0, 10).map(p => ({ name: p.name, lat: p.lat, lon: p.lon, note: "" }));
    // attach notes from context lines mentioning the place
    T.sentences(context || "").forEach(sn => { stops.forEach(st => { if (!st.note && sn.toLowerCase().includes(st.name.toLowerCase())) st.note = T.short(sn, 60); }); });
    const mode = T.has(all, ["drive", "road trip", "car", "bus", "truck"]) ? "car" : T.has(all, ["ship", "boat", "sail", "cruise", "ferry"]) ? "ship" : T.has(all, ["walk", "hike", "trek", "on foot"]) ? "walk" : T.has(all, ["train", "rail"]) ? "train" : "plane";
    let first = 0, total = 0; for (let i = 1; i < stops.length; i++) total += haversine(stops[i - 1], stops[i]);
    return { title: T.short(prompt, 60), mode, theme: "dark", stops, outro: stops.length > 1 ? `${stops.length} stops · ${Math.round(total).toLocaleString()} km` : "" };
  }

  SS.skills.maproute = {
    id: "maproute", slash: "/map-route", name: "3D map route", tagline: "3D map, the route draws itself",
    placeholder: "Flight from Kinshasa to Paris via Casablanca",
    examples: ["Flight from Kinshasa to Paris via Casablanca", "Road trip: Los Angeles, Las Vegas, Phoenix, Austin", "Magellan's voyage: Seville, Rio de Janeiro, Cape Horn, Manila"],
    contextHint: "Stops in order, optionally with a note each (e.g. 'Goma: gateway to Virunga').",
    schema: `{
  "title": string (<= 50 chars),
  "mode": "plane"|"car"|"train"|"ship"|"walk",
  "theme": "dark"|"light"|"satellite",
  "units": "km"|"mi",
  "outro": string (<= 80 chars, a closing stat or takeaway),
  "pause": number (seconds to hold at each stop, 0.8-2),
  "stops": [ { "name": string (<= 24 chars), "lat": number, "lon": number (accurate decimal degrees), "note": string (<= 60 chars, why this stop matters) } ]  // 2-10 stops in travel order
}`,
    guidance: "Use real, accurate coordinates. Order stops in travel order. Notes are short and specific.",
    heuristic, render, duration
  };
})();
