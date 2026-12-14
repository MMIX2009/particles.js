/* /stick-figure — turns content into a stick-figure cartoon with poses, props and speech bubbles. */
(function () {
  const U = SS.util, T = SS.text;
  const D2R = Math.PI / 180;

  /* Pose angles (degrees). Upper limbs measured from straight down, + = towards facing direction.
     Returns {lean, la1, la2, ra1, ra2, ll1, ll2, rl1, rl2, hipY, headTilt, mood} for time t (s). */
  const POSES = {
    stand: t => ({ lean: 0, la1: -12, la2: -6, ra1: 12, ra2: 6, ll1: -8, ll2: 0, rl1: 8, rl2: 0, hipY: Math.sin(t * 2) * 0.01, mood: 0.4 }),
    wave: t => ({ lean: -3, la1: -12, la2: -5, ra1: 150, ra2: 150 + 30 * Math.sin(t * 9), ll1: -8, ll2: 0, rl1: 8, rl2: 0, mood: 1 }),
    walk: t => { const s = Math.sin(t * 7); return { lean: 5, la1: -30 * s, la2: -20, ra1: 30 * s, ra2: 20, ll1: 28 * s, ll2: -Math.max(0, -s) * 30, rl1: -28 * s, rl2: -Math.max(0, s) * 30, hipY: Math.abs(Math.cos(t * 7)) * 0.02, mood: 0.5 }; },
    run: t => { const s = Math.sin(t * 11); return { lean: 15, la1: -55 * s, la2: 70, ra1: 55 * s, ra2: 70, ll1: 45 * s, ll2: -Math.max(0, -s) * 70, rl1: -45 * s, rl2: -Math.max(0, s) * 70, hipY: Math.abs(Math.cos(t * 11)) * 0.05, mood: 0.6 }; },
    jump: t => { const h = Math.abs(Math.sin(t * 4)); return { lean: 0, la1: -150 + 40 * (1 - h), la2: -150, ra1: 150 - 40 * (1 - h), ra2: 150, ll1: -20 * h, ll2: -40 * h, rl1: 20 * h, rl2: -40 * h, hipY: h * 0.22, mood: 1 }; },
    think: t => ({ lean: -2, la1: -10, la2: -5, ra1: 40, ra2: 150, ll1: -6, ll2: 0, rl1: 6, rl2: 0, headTilt: 10 + 3 * Math.sin(t * 1.5), mood: 0.2, thought: true }),
    point: t => ({ lean: 2, la1: -12, la2: -6, ra1: 90 + 4 * Math.sin(t * 3), ra2: 90, ll1: -8, ll2: 0, rl1: 10, rl2: 0, mood: 0.6 }),
    sit: t => ({ lean: -5, la1: 30, la2: 70, ra1: 40, ra2: 80, ll1: 85, ll2: -85, rl1: 90, rl2: -90, hipY: -0.17, mood: 0.4 }),
    cheer: t => { const b = Math.abs(Math.sin(t * 6)); return { lean: 0, la1: -155, la2: -165, ra1: 155, ra2: 165, ll1: -12, ll2: 0, rl1: 12, rl2: 0, hipY: b * 0.06, mood: 1 }; },
    sad: t => ({ lean: 12, la1: 5, la2: 5, ra1: -5, ra2: -5, ll1: -4, ll2: 0, rl1: 4, rl2: 0, headTilt: 25, mood: -1 }),
    shrug: t => { const k = 0.5 + 0.5 * Math.sin(t * 3); return { lean: 0, la1: -60 - 10 * k, la2: -130, ra1: 60 + 10 * k, ra2: 130, ll1: -8, ll2: 0, rl1: 8, rl2: 0, hipY: 0, mood: 0, shoulders: k }; },
    dance: t => { const s = Math.sin(t * 6); return { lean: 10 * s, la1: -120 * (s > 0 ? 1 : 0.3), la2: -90, ra1: 120 * (s < 0 ? 1 : 0.3), ra2: 90, ll1: -20 + 15 * s, ll2: -20, rl1: 20 + 15 * s, rl2: -20, hipY: Math.abs(s) * 0.04, mood: 1 }; },
    shock: t => ({ lean: -12, la1: -140, la2: -100, ra1: 140, ra2: 100, ll1: -15, ll2: 0, rl1: 15, rl2: 0, hipY: 0.02 * Math.sin(t * 30), mood: -0.2, shock: true }),
    fall: t => ({ lean: 80, la1: -100, la2: -60, ra1: 100, ra2: 60, ll1: -30, ll2: 20, rl1: 30, rl2: 20, hipY: -0.35, mood: -0.5 })
  };

  function lerpPose(a, b, k) { const o = {}; Object.keys(Object.assign({}, a, b)).forEach(key => { const va = a[key], vb = b[key]; o[key] = (typeof va === "number" || typeof vb === "number") ? U.lerp(+va || 0, +vb || 0, k) : (k < 0.5 ? va : vb); }); return o; }

  function drawFigure(ctx, x, groundY, h, pose, color, facing, alpha) {
    const lw = Math.max(2, h * 0.032); const f = facing || 1;
    const leg = h * 0.26, arm = h * 0.2, torso = h * 0.32, headR = h * 0.1;
    const hip = [x, groundY - leg * 2 - (pose.hipY || 0) * h];
    const lean = (pose.lean || 0) * D2R * f;
    const neck = [hip[0] + Math.sin(lean) * torso, hip[1] - Math.cos(lean) * torso];
    /* a1 = upper segment angle, a2 = lower segment angle; both absolute, 0 = straight down */
    const limb = (base, a1, a2, len) => {
      const A1 = (a1 || 0) * D2R * f, A2 = (a2 == null ? a1 : a2) * D2R * f;
      const j = [base[0] + Math.sin(A1) * len, base[1] + Math.cos(A1) * len];
      return [j, [j[0] + Math.sin(A2) * len, j[1] + Math.cos(A2) * len]];
    };
    ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = "round"; ctx.lineJoin = "round";
    const seg = (pts) => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke(); };
    // legs: second value is absolute angle of shin
    const [lk, lf] = limb(hip, pose.ll1, pose.ll1 + (pose.ll2 || 0), leg);
    const [rk, rf] = limb(hip, pose.rl1, pose.rl1 + (pose.rl2 || 0), leg);
    seg([lf, lk, hip, rk, rf]);
    seg([hip, neck]);
    const sh = [neck[0] - Math.sin(lean) * h * 0.04, neck[1] + Math.cos(lean) * h * 0.04 - (pose.shoulders || 0) * h * 0.03];
    const [le, lh] = limb(sh, pose.la1, pose.la2, arm);
    const [re, rh] = limb(sh, pose.ra1, pose.ra2, arm);
    seg([lh, le, sh, re, rh]);
    // head
    const tilt = ((pose.headTilt || 0) * D2R) * f + lean;
    const hc = [neck[0] + Math.sin(tilt) * headR * 1.15, neck[1] - Math.cos(tilt) * headR * 1.15];
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(hc[0], hc[1], headR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // face
    ctx.fillStyle = color; const ex = hc[0] + f * headR * 0.3, ey = hc[1] - headR * 0.15;
    const eye = pose.shock ? headR * 0.16 : headR * 0.1;
    ctx.beginPath(); ctx.arc(ex - headR * 0.18, ey, eye, 0, Math.PI * 2); ctx.arc(ex + headR * 0.22, ey, eye, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = lw * 0.6; ctx.beginPath();
    const mood = pose.mood || 0; const mx = hc[0] + f * headR * 0.3, my = hc[1] + headR * 0.4;
    if (pose.shock) { ctx.arc(mx, my, headR * 0.15, 0, Math.PI * 2); }
    else { ctx.moveTo(mx - headR * 0.3, my); ctx.quadraticCurveTo(mx, my + mood * headR * 0.35, mx + headR * 0.3, my); }
    ctx.stroke();
    ctx.restore();
    return { head: hc, headR, hand: rh };
  }

  function bubble(ctx, x, y, text, k, s, thought) {
    if (!text || k <= 0) return;
    const fs = Math.round(s * 0.03); ctx.save();
    ctx.font = `600 ${fs}px "Comic Neue", "Comic Sans MS", "Marker Felt", sans-serif`;
    const shown = text.slice(0, Math.round(text.length * U.clamp(k * 1.2, 0, 1)));
    const lines = U.wrapText(ctx, text, s * 0.34); const shownLines = U.wrapText(ctx, shown, s * 0.34);
    const w = Math.max(...lines.map(l => ctx.measureText(l).width)) + fs * 1.2, h = lines.length * fs * 1.25 + fs * 0.9;
    let bx = x - w / 2, by = y - h - s * (thought ? 0.09 : 0.06);
    bx = U.clamp(bx, s * 0.02, ctx.canvas.width - w - s * 0.02); by = Math.max(by, s * 0.13);
    const sc = U.ease.back(U.clamp(k * 4, 0, 1));
    ctx.translate(x, by + h); ctx.scale(sc, sc); ctx.translate(-x, -(by + h));
    ctx.fillStyle = "#fff"; ctx.strokeStyle = "#111"; ctx.lineWidth = Math.max(1.5, s * 0.003);
    U.roundRect(ctx, bx, by, w, h, fs * (thought ? 1.2 : 0.5)); ctx.fill(); ctx.stroke();
    if (thought) { [[0.35, 0.025], [0.6, 0.015]].forEach(([f, r]) => { ctx.beginPath(); ctx.arc(U.lerp(x, x, f), by + h + (y - by - h) * f, s * r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }); }
    else { ctx.beginPath(); ctx.moveTo(x - fs * 0.4, by + h - 1); ctx.lineTo(x, y - s * 0.012); ctx.lineTo(x + fs * 0.4, by + h - 1); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = "#111"; ctx.textAlign = "left"; ctx.textBaseline = "top";
    shownLines.forEach((l, i) => ctx.fillText(l, bx + fs * 0.6, by + fs * 0.5 + i * fs * 1.25));
    ctx.restore();
  }

  function drawProp(ctx, p, W, groundY, s, k, t) {
    const x = (p.x != null ? p.x : 0.5) * W, sc = (p.scale || 1) * s * k;
    ctx.save(); ctx.lineWidth = Math.max(2, s * 0.004); ctx.strokeStyle = "#111"; ctx.lineJoin = "round";
    const fillStroke = (c) => { ctx.fillStyle = c; ctx.fill(); ctx.stroke(); };
    switch (p.type) {
      case "tree": ctx.beginPath(); ctx.rect(x - sc * 0.02, groundY - sc * 0.2, sc * 0.04, sc * 0.2); fillStroke("#8d5524"); ctx.beginPath(); ctx.arc(x, groundY - sc * 0.28, sc * 0.11, 0, Math.PI * 2); fillStroke("#3fa34d"); break;
      case "house": ctx.beginPath(); ctx.rect(x - sc * 0.13, groundY - sc * 0.2, sc * 0.26, sc * 0.2); fillStroke("#f2e3c6"); ctx.beginPath(); ctx.moveTo(x - sc * 0.16, groundY - sc * 0.2); ctx.lineTo(x, groundY - sc * 0.34); ctx.lineTo(x + sc * 0.16, groundY - sc * 0.2); ctx.closePath(); fillStroke("#d4553d"); ctx.beginPath(); ctx.rect(x - sc * 0.03, groundY - sc * 0.1, sc * 0.06, sc * 0.1); fillStroke("#8d5524"); break;
      case "sun": { const y = groundY - s * 0.55; ctx.beginPath(); ctx.arc(x, y, sc * 0.07, 0, Math.PI * 2); fillStroke("#ffd23f"); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + t * 0.4; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * sc * 0.09, y + Math.sin(a) * sc * 0.09); ctx.lineTo(x + Math.cos(a) * sc * 0.12, y + Math.sin(a) * sc * 0.12); ctx.stroke(); } break; }
      case "cloud": { const y = groundY - s * 0.5 + Math.sin(t) * s * 0.01; ctx.beginPath(); ctx.arc(x - sc * 0.05, y, sc * 0.05, Math.PI * 0.5, Math.PI * 1.5); ctx.arc(x, y - sc * 0.04, sc * 0.06, Math.PI, 0); ctx.arc(x + sc * 0.06, y, sc * 0.05, Math.PI * 1.5, Math.PI * 0.5); ctx.closePath(); fillStroke("#fff"); break; }
      case "computer": case "desk": ctx.beginPath(); ctx.rect(x - sc * 0.12, groundY - sc * 0.12, sc * 0.24, sc * 0.02); fillStroke("#b07a4f"); ctx.beginPath(); ctx.moveTo(x - sc * 0.1, groundY - sc * 0.1); ctx.lineTo(x - sc * 0.1, groundY); ctx.moveTo(x + sc * 0.1, groundY - sc * 0.1); ctx.lineTo(x + sc * 0.1, groundY); ctx.stroke(); if (p.type === "computer") { ctx.beginPath(); ctx.rect(x - sc * 0.06, groundY - sc * 0.22, sc * 0.12, sc * 0.08); fillStroke("#2b313d"); ctx.fillStyle = "#6fc3ff"; ctx.fillRect(x - sc * 0.05, groundY - sc * 0.21, sc * 0.1, sc * 0.06); } break;
      case "box": ctx.beginPath(); ctx.rect(x - sc * 0.06, groundY - sc * 0.12, sc * 0.12, sc * 0.12); fillStroke("#d9a65c"); break;
      case "car": ctx.beginPath(); ctx.rect(x - sc * 0.15, groundY - sc * 0.1, sc * 0.3, sc * 0.065); fillStroke("#e5484d"); ctx.beginPath(); ctx.rect(x - sc * 0.08, groundY - sc * 0.15, sc * 0.15, sc * 0.05); fillStroke("#e5484d"); [-0.09, 0.09].forEach(o => { ctx.beginPath(); ctx.arc(x + o * sc, groundY - sc * 0.03, sc * 0.03, 0, Math.PI * 2); fillStroke("#222"); }); break;
      case "lightbulb": case "idea": { const y = groundY - s * 0.62 + Math.sin(t * 3) * s * 0.01; ctx.beginPath(); ctx.arc(x, y, sc * 0.05, 0, Math.PI * 2); fillStroke("#ffe44d"); ctx.beginPath(); ctx.rect(x - sc * 0.02, y + sc * 0.045, sc * 0.04, sc * 0.03); fillStroke("#aaa"); break; }
      case "heart": { const y = groundY - s * 0.55, r = sc * 0.03; ctx.beginPath(); ctx.moveTo(x, y + r * 2); ctx.bezierCurveTo(x - r * 3, y, x - r * 1.5, y - r * 2, x, y - r * 0.5); ctx.bezierCurveTo(x + r * 1.5, y - r * 2, x + r * 3, y, x, y + r * 2); fillStroke("#e93d82"); break; }
      case "money": ctx.beginPath(); ctx.rect(x - sc * 0.07, groundY - sc * 0.05, sc * 0.14, sc * 0.05); fillStroke("#7fc97f"); ctx.fillStyle = "#111"; ctx.font = `700 ${Math.round(sc * 0.035)}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("$", x, groundY - sc * 0.025); break;
      case "rock": ctx.beginPath(); ctx.ellipse(x, groundY - sc * 0.03, sc * 0.08, sc * 0.04, 0, Math.PI, 0); ctx.closePath(); fillStroke("#9a9a9a"); break;
      case "chair": ctx.beginPath(); ctx.moveTo(x - sc * 0.05, groundY); ctx.lineTo(x - sc * 0.05, groundY - sc * 0.07); ctx.lineTo(x + sc * 0.05, groundY - sc * 0.07); ctx.lineTo(x + sc * 0.05, groundY); ctx.moveTo(x - sc * 0.05, groundY - sc * 0.07); ctx.lineTo(x - sc * 0.05, groundY - sc * 0.16); ctx.stroke(); break;
      case "flag": ctx.beginPath(); ctx.moveTo(x, groundY); ctx.lineTo(x, groundY - sc * 0.3); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x, groundY - sc * 0.3); ctx.quadraticCurveTo(x + sc * 0.06, groundY - sc * (0.29 + 0.01 * Math.sin(t * 5)), x + sc * 0.12, groundY - sc * 0.27); ctx.lineTo(x + sc * 0.12, groundY - sc * 0.21); ctx.quadraticCurveTo(x + sc * 0.06, groundY - sc * 0.23, x, groundY - sc * 0.24); ctx.closePath(); fillStroke(p.color || "#3e7bfa"); break;
      default: // sign
        ctx.beginPath(); ctx.moveTo(x, groundY); ctx.lineTo(x, groundY - sc * 0.15); ctx.stroke();
        ctx.beginPath(); ctx.rect(x - sc * 0.11, groundY - sc * 0.25, sc * 0.22, sc * 0.1); fillStroke("#fff8e1");
    }
    if (p.label) { ctx.fillStyle = "#111"; ctx.font = `700 ${Math.round(s * 0.022)}px "Comic Neue","Comic Sans MS",sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(p.label, x, p.type === "sign" || !p.type ? groundY - sc * 0.2 : groundY + s * 0.03); }
    ctx.restore();
  }

  const BGS = {
    plain: { sky: "#ffffff", ground: "#ffffff" }, outdoors: { sky: "#cfeaff", ground: "#b7e4a6" },
    office: { sky: "#f3ead8", ground: "#d8c7a6" }, night: { sky: "#1b2347", ground: "#2e3b2e", dark: true },
    classroom: { sky: "#e9f1e5", ground: "#c9b18e", board: true }, beach: { sky: "#bfe6ff", ground: "#f4dc9c" }
  };

  function render(ctx, t, spec, W, H) {
    const s = Math.min(W, H);
    const scenes = spec.scenes && spec.scenes.length ? spec.scenes : [{ characters: [] }];
    const tl = U.sceneTimeline(scenes, 4.5);
    const cur = U.activeScene(tl, t); const sc = cur.scene; const lt = t - cur.start;
    const bg = BGS[sc.background || spec.background] || BGS.plain;
    const groundY = H * 0.72;
    ctx.fillStyle = bg.sky; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = bg.ground; ctx.fillRect(0, groundY, W, H - groundY);
    if (bg.board) { ctx.fillStyle = "#2f5d3a"; ctx.strokeStyle = "#8d5524"; ctx.lineWidth = s * 0.01; ctx.fillRect(W * 0.25, H * 0.18, W * 0.5, H * 0.22); ctx.strokeRect(W * 0.25, H * 0.18, W * 0.5, H * 0.22); }
    if (bg.dark) { ctx.fillStyle = "#fff"; const r = U.rng(3); for (let i = 0; i < 60; i++) ctx.fillRect(r() * W, r() * groundY * 0.8, 2, 2); ctx.beginPath(); ctx.arc(W * 0.82, H * 0.18, s * 0.05, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = bg.dark ? "#ddd" : "#111"; ctx.lineWidth = Math.max(2, s * 0.004); ctx.beginPath(); ctx.moveTo(0, groundY); ctx.lineTo(W, groundY); ctx.stroke();

    (sc.props || []).forEach((p, i) => drawProp(ctx, p, W, groundY, s, U.ease.back(U.prog(lt, 0.1 + i * 0.1, 0.4)), t));

    const chars = sc.characters || [];
    const figH = H * 0.42;
    chars.forEach((c, i) => {
      const prevScene = cur.index > 0 ? tl[cur.index - 1].scene : null;
      const prev = prevScene && (prevScene.characters || []).find(pc => pc.name === c.name);
      let x0 = c.x != null ? c.x : (i + 1) / (chars.length + 1);
      let x = x0;
      if (c.toX != null) { const k = U.ease.inOut(U.prog(lt, 0.3, cur.dur * 0.6)); x = U.lerp(x0, c.toX, k); }
      else if (prev && prev.x != null && prev.x !== x0) x = U.lerp(prev.toX != null ? prev.toX : prev.x, x0, U.ease.inOut(U.prog(lt, 0, 0.6)));
      const poseName = (c.toX != null && U.prog(lt, 0.3, cur.dur * 0.6) < 1 && U.prog(lt, 0.3, cur.dur * 0.6) > 0) ? (c.pose === "run" ? "run" : "walk") : c.pose;
      const from = prev ? (POSES[prev.pose] || POSES.stand)(t) : POSES.stand(t);
      const to = (POSES[poseName] || POSES.stand)(t + i);
      const pose = lerpPose(from, to, U.ease.out(U.prog(lt, 0, 0.35)));
      const facing = c.facing || (chars.length > 1 ? (x < 0.5 ? 1 : -1) : 1);
      const appear = prev ? 1 : U.prog(lt, i * 0.15, 0.3);
      const color = c.color || (bg.dark ? "#f4f4f5" : "#111");
      const f = drawFigure(ctx, x * W, groundY, figH, pose, color, facing, appear);
      if (c.name && c.showName !== false) { ctx.fillStyle = color; ctx.font = `700 ${Math.round(s * 0.024)}px "Comic Neue","Comic Sans MS",sans-serif`; ctx.textAlign = "center"; ctx.globalAlpha = appear; ctx.fillText(c.name, x * W, groundY + s * 0.045); ctx.globalAlpha = 1; }
      if (c.say) bubble(ctx, f.head[0], f.head[1] - f.headR, c.say, U.prog(lt, 0.4 + i * 0.6, Math.max(1, c.say.length / 18)), s, pose.thought);
    });
    U.title(ctx, W, H, spec.title, 1, { size: 0.045, y: H * 0.07, color: bg.dark ? "#fff" : "#111", shadow: false });
    U.caption(ctx, W, H, sc.caption, U.clamp(lt / 0.4, 0, 1), { size: 0.034, y: H * 0.88, bg: "rgba(255,255,255,0.9)", color: "#111" });
  }

  function heuristic(prompt, context) {
    const all = prompt + ". " + (context || "");
    const names = [];
    const STOPN = ["What", "How", "Why", "When", "The", "This", "That", "And", "But", "Then", "Our", "Your", "They", "She", "His", "Her", "Its", "One", "First", "Next", "Finally", "Make", "Show", "Hello", "Hi", "Hey", "Yes", "No", "Okay", "Want", "Wow", "Let", "Now", "Today", "Later", "Explain", "Why"];
    const caps = all.match(/\b[A-Z][a-z]{2,}\b/g) || [];
    caps.forEach(n => { if (STOPN.includes(n) || names.includes(n)) return; const mid = new RegExp("[a-z,]\\s+" + n + "\\b").test(all); if (mid || caps.filter(x => x === n).length >= 2) names.push(n); });
    const cast = names.slice(0, 2); if (!cast.length) cast.push("You"); if (cast.length < 2 && T.has(all, ["friend", "boss", "customer", "teacher", "they", "someone", "team"])) cast.push(T.has(all, ["boss"]) ? "Boss" : T.has(all, ["customer"]) ? "Customer" : T.has(all, ["teacher"]) ? "Teacher" : "Friend");
    const poseOf = (s) => T.has(s, ["hello", "hi ", "welcome", "bye", "meet"]) ? "wave" : T.has(s, ["idea", "think", "wonder", "?", "maybe", "consider"]) ? "think" : T.has(s, ["run", "hurry", "fast", "rush"]) ? "run" : T.has(s, ["walk", "go to", "move", "travel", "arrive"]) ? "walk" : T.has(s, ["win", "success", "happy", "yay", "great", "done", "finally", "launch"]) ? "cheer" : T.has(s, ["sad", "fail", "lost", "problem", "broke", "tired"]) ? "sad" : T.has(s, ["look", "this", "here", "point", "show", "see"]) ? "point" : T.has(s, ["jump", "excited"]) ? "jump" : T.has(s, ["sit", "work", "type", "desk"]) ? "sit" : T.has(s, ["wow", "what!", "shock", "surprise", "suddenly"]) ? "shock" : T.has(s, ["dunno", "not sure", "whatever"]) ? "shrug" : T.has(s, ["dance", "party"]) ? "dance" : "stand";
    const propsOf = (s) => { const out = []; [["tree", "tree"], ["house", "house"], ["home", "house"], ["computer", "computer"], ["laptop", "computer"], ["work", "desk"], ["car", "car"], ["money", "money"], ["$", "money"], ["idea", "lightbulb"], ["love", "heart"], ["sun", "sun"], ["goal", "flag"], ["finish", "flag"], ["box", "box"], ["package", "box"]].forEach(([k, p]) => { if (T.has(s, [k]) && !out.some(o => o.type === p)) out.push({ type: p }); }); return out.slice(0, 2).map((p, i) => Object.assign(p, { x: i ? 0.85 : 0.15 })); };
    const bgOf = T.has(all, ["office", "work", "meeting", "boss", "desk"]) ? "office" : T.has(all, ["night", "sleep", "dark"]) ? "night" : T.has(all, ["school", "class", "teacher", "learn"]) ? "classroom" : T.has(all, ["beach", "sea"]) ? "beach" : T.has(all, ["outside", "park", "walk", "garden", "tree"]) ? "outdoors" : "plain";
    let sents = T.sentences(context || ""); if (!sents.length) sents = T.sentences(prompt);
    const scenes = sents.slice(0, 7).map((s, i) => {
      const quote = (s.match(/["“]([^"”]+)["”]/) || [])[1];
      const speaker = cast.find(n => s.includes(n)) || cast[i % cast.length];
      const characters = cast.map((n, j) => ({ name: n, x: cast.length === 1 ? 0.5 : (j ? 0.68 : 0.32), pose: n === speaker ? poseOf(s) : "stand", say: n === speaker ? T.short(quote || s, 80) : undefined }));
      return { caption: "", characters, props: propsOf(s) };
    });
    return { title: T.short(prompt, 60), background: bgOf, scenes };
  }

  function duration(spec) { return U.sceneTimeline(spec.scenes || [{}], 4.5).reduce((a, s) => a + s.dur, 0); }

  SS.skills.stick = {
    id: "stick", slash: "/stick-figure", name: "Stick-figure cartoon", tagline: "turns it into a cartoon",
    placeholder: "Explain how a startup gets its first customer",
    examples: ["Explain how a startup gets its first customer", "A student learns compound interest from a teacher", "Why you should drink more water"],
    contextHint: "A script, dialogue or bullet points. Put spoken lines in quotes.",
    schema: `{
  "title": string (<= 50 chars),
  "background": "plain"|"outdoors"|"office"|"night"|"classroom"|"beach",
  "scenes": [  // 4-8 panels
    {
      "caption": string (narration, <= 90 chars, may be empty),
      "duration": number (seconds, 3.5-6; longer when there is more dialogue),
      "background": optional override, same values,
      "characters": [  // 1-3
        { "name": string (keep the same name across scenes), "x": number (0.12-0.88), "toX": optional number (walks there during the scene),
          "pose": "stand"|"wave"|"walk"|"run"|"jump"|"think"|"point"|"sit"|"cheer"|"sad"|"shrug"|"dance"|"shock"|"fall",
          "facing": 1 | -1 (1 = right), "color": optional "#rrggbb", "say": optional string (<= 80 chars, speech bubble) }
      ],
      "props": [ { "type": "tree"|"house"|"sun"|"cloud"|"computer"|"desk"|"box"|"car"|"lightbulb"|"heart"|"money"|"rock"|"chair"|"flag"|"sign",
                   "x": number (0-1), "label": optional string (<= 16 chars), "scale": optional number (0.6-1.5) } ]
    }
  ]
}`,
    guidance: "Style: a simple, funny stick-figure cartoon that explains the content. Short dialogue, expressive poses, at most two speaking lines per panel. Keep characters apart (x at least 0.3 apart) and props away from characters' x.",
    heuristic, render, duration
  };
})();
