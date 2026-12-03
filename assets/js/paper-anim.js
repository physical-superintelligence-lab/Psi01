/* The paper's Figure 3, panels (a) and (b), drawn as they are in the paper (assets/js/paper-figs.js) and brought to life
   here: one dot runs along each connector, pointing at a part spotlights it and explains it, the three mRoPE branches
   take turns, and the VLM writes its action tokens one after another. Coordinates are those of the paper's drawing. */
"use strict";
(function () {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NS = "http://www.w3.org/2000/svg";
  const mk = (tag, attrs, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };

  // the paper's Figure 2 now uses one colour per panel for its numbered stages: (a) indigo, (b) orange
  const STAGE_A = { "#2FA7C4": "#4E63C6", "#17A2B8": "#4E63C6" }, STAGE_B = { "#F2CA16": "#F29925", "#E6534B": "#F29925" };
  const recolor = (svg, map) => svg.querySelectorAll("[fill], [stroke]").forEach((n) => {
    for (const a of ["fill", "stroke"]) { const v = (n.getAttribute(a) || "").toUpperCase(); if (map[v]) n.setAttribute(a, map[v]); }
  });

  function figure(fig, svgText, spec) {
    const holder = fig.querySelector(".paper-svg");
    holder.innerHTML = svgText;
    const svg = holder.querySelector("svg");
    svg.removeAttribute("width"); svg.removeAttribute("height");
    if (spec.viewBox) svg.setAttribute("viewBox", spec.viewBox);   // one strip of a larger drawing
    if (spec.prepare) spec.prepare(svg);
    const [vx, vy, vw, vh] = svg.getAttribute("viewBox").split(/\s+/).map(Number);
    const note = fig.querySelector(".part-note"), idle = "";

    // connectors: the drawing's own lines, or a line added next to one so it shares its position
    const wires = [];
    for (const w of spec.wires) {
      const sources = w.sel ? svg.querySelectorAll(w.sel) : [null];
      for (const src of sources) {
        let line = src;
        if (w.d) { line = mk("path", { d: w.d, fill: "none", stroke: "none" }); src ? src.parentNode.insertBefore(line, src) : svg.appendChild(line); }
        const len = line.getTotalLength();
        if (len < 12) continue;
        const color = w.color || src.getAttribute("stroke") || src.getAttribute("fill");
        const dot = mk("circle", { r: w.r || spec.r || 3.8, fill: color, stroke: "#fff", "stroke-width": 1.4, class: "pdot" });
        line.parentNode.appendChild(dot);
        wires.push({ line, dot, len, phase: wires.length * 0.29 % 1, speed: w.speed || 1 });
      }
    }

    // with spec.zoom the drawing (and its moving dots) goes into one group, so a magnified live copy of it can be shown
    let art = null;
    if (spec.zoom) {
      art = mk("g", { id: `art-${fig.id}` });
      while (svg.firstChild) art.appendChild(svg.firstChild);
      svg.appendChild(art);
      // the svg itself may overflow (so a magnified part can reach past its edge); the drawing stays cut to the view
      const vc = mk("clipPath", { id: `vc-${fig.id}` }, svg);
      mk("rect", { x: vx, y: vy, width: vw, height: vh }, vc);
      art.setAttribute("clip-path", `url(#vc-${fig.id})`);
    }

    // spotlight: everything but the part under the pointer recedes behind a veil
    const layer = mk("g", { class: "spot" }, svg);
    const veil = mk("path", { class: "veil", "fill-rule": "evenodd" }, layer);
    if (art) veil.setAttribute("clip-path", `url(#vc-${fig.id})`);
    let ring = mk("path", { class: "ring" }, layer);
    // a rounded rectangle as a path, so a part may also have an outline of its own (r.outline)
    const rrect = (x, y, w, h, r = 10) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
    const hits = mk("g", { class: "hits" }, svg);
    let pinned = null;

    // zoom: the focused part, cut out of the live copy, grows in place above the veil and shrinks back when left.
    // The hit areas stay where the parts are drawn, so the pointer never chases the magnified copy.
    const zoom = art && (() => {
      const g = mk("g", { class: "zoom" }, layer);
      const clip = mk("rect", { rx: 12 }, mk("clipPath", { id: `zc-${fig.id}` }, g));
      const bg = mk("rect", { class: "zoom-bg", rx: 12 }, g);
      mk("use", { href: `#art-${fig.id}`, "clip-path": `url(#zc-${fig.id})` }, g);
      // patches in the drawing's ground colour (spec.patch) over what does not belong to the magnified part (r.hide); the drawing itself is untouched
      const patches = mk("g", { "clip-path": `url(#zc-${fig.id})` }, g);
      g.appendChild(ring);
      let e = 0, goal = 0, raf = 0, o = [0, 0], c = [0, 0], k = 1;
      const apply = () => {
        const q = 1 - Math.pow(1 - e, 3), sc = 1 + (k - 1) * q;
        g.setAttribute("transform", `translate(${o[0] + (c[0] - o[0]) * q} ${o[1] + (c[1] - o[1]) * q}) scale(${sc}) translate(${-o[0]} ${-o[1]})`);
        g.classList.toggle("on", e > 0);
      };
      // grow in 280 ms, shrink in 220 ms, eased (cubic out)
      let prev = 0;
      const run = (n) => {
        const dt = prev ? n - prev : 16; prev = n;
        e = goal ? Math.min(1, e + dt / 280) : Math.max(0, e - dt / 220);
        apply();
        if ((goal && e < 1) || (!goal && e > 0)) raf = requestAnimationFrame(run); else prev = 0;
      };
      const start = () => { cancelAnimationFrame(raf); prev = 0; raf = requestAnimationFrame(run); };
      return {
        to(box, hide) {
          const [x, y, w, h] = box;
          for (const r of [clip, bg]) for (const [a, v] of Object.entries({ x, y, width: w, height: h })) r.setAttribute(a, v);
          patches.replaceChildren();
          for (const [px, py, pw, ph] of hide || []) mk("rect", { fill: spec.patch || "#fff", x: px, y: py, width: pw, height: ph }, patches);
          o = [x + w / 2, y + h / 2];
          k = Math.max(1.06, Math.min(1.35, (vw * 0.96) / w, (vh * 1.12) / h));
          const hw = (w * k) / 2, hh = (h * k) / 2, over = vh * 0.06;
          c = [hw * 2 < vw ? Math.min(Math.max(o[0], vx + hw + 4), vx + vw - hw - 4) : o[0],
               Math.min(Math.max(o[1], vy + hh - over), vy + vh - hh + over)];
          e = 0; goal = 1;
          if (reduce) { e = 1; apply(); } else { apply(); start(); }
        },
        away() { goal = 0; if (reduce) { e = 0; apply(); } else start(); },
      };
    })();
    function show(r) {
      r = r || pinned;
      fig.classList.toggle("has-focus", !!r);
      fig.dataset.focus = r ? r.title : "";
      note.classList.toggle("on", !!r);
      if (!r) { note.innerHTML = idle; if (zoom) zoom.away(); return; }
      // the magnified rectangle: the part's own (r.cut) or its box with a margin
      const p = spec.pad || 6;
      const [x, y, w, h] = r.cut || [r.box[0] - p, r.box[1] - p, r.box[2] + 2 * p, r.box[3] + 2 * p];
      if (zoom) zoom.to([x, y, w, h], r.hide);
      const shape = r.outline || rrect(x, y, w, h);
      veil.setAttribute("d", `M${vx - 20} ${vy - 20}h${vw + 40}v${vh + 40}h${-vw - 40}z ${shape}`);
      ring.setAttribute("d", shape);
      note.innerHTML = `<b>${r.title}</b> ${r.note}`;
    }
    const inView = (r) => { const cx = r.box[0] + r.box[2] / 2, cy = r.box[1] + r.box[3] / 2; return cx > vx && cx < vx + vw && cy > vy && cy < vy + vh; };
    for (const r of spec.regions.filter(inView)) {
      const [x, y, w, h] = r.box;
      const hit = mk("rect", { x, y, width: w, height: h, class: "hit" }, hits);
      hit.addEventListener("pointerenter", () => show(r));
      hit.addEventListener("pointerleave", () => show(null));
      // with a mouse the spotlight follows the pointer only; a tap (no hover on touch screens) holds it
      hit.addEventListener("click", () => { if (lastPointer === "mouse") return; pinned = pinned === r ? null : r; show(r); });
    }
    // a held part lets go on a tap anywhere else, or on Escape
    let lastPointer = "mouse";
    document.addEventListener("pointerdown", (e) => { lastPointer = e.pointerType || "mouse"; }, true);
    const release = () => { if (pinned) { pinned = null; show(null); } };
    document.addEventListener("click", (e) => { if (!hits.contains(e.target)) release(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") release(); });

    // one clock for everything that moves; it stops while the figure is off screen or paused
    let running = !reduce, visible = false, last = 0, t = 0;
    const tick = spec.setup ? spec.setup(svg, mk, { note, idle }) : null;
    function frame(now) {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      if (running && visible) {
        t += dt;
        for (const w of wires) {
          const u = (t * w.speed / Math.max(1.1, w.len / 90) + w.phase) % 1, pt = w.line.getPointAtLength(u * w.len);
          w.dot.setAttribute("cx", pt.x); w.dot.setAttribute("cy", pt.y);
          w.dot.style.opacity = u < 0.1 ? u / 0.1 : u > 0.9 ? (1 - u) / 0.1 : 1;
        }
        if (tick) tick(t);
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; last = 0; }).observe(svg);
    if (reduce && tick) tick(1e6);
  }

  const F = window.PAPER_FIGS;
  if (!F) return;

  /* ------------------------------------------------------------------ Figure 1, top row: the overview */
  const BLUE = "#2F6DB3", GREY = "#8B9196", ORANGE = "#D97B22", RUST = "#C0661A", GREEN = "#2E9A6E";
  figure(document.getElementById("paper-ov"), F.overview, {
    r: 6, pad: 8, viewBox: "10 12 1962 484", zoom: true,
    patch: "#FBFBFC",   // the drawing's own off-white ground, under the parts that a magnified copy covers
    // the paper draws a square off-white patch behind the Predictor and Controller headers; on the page it shows as a
    // white edge around their rounded corners, so drop it
    prepare: (svg) => svg.querySelectorAll('path[d^="M 238 124 L 567 124"], path[d^="M 1764 132 L 1968 132"]').forEach((n) => n.remove()),
    // coordinates of the paper's current Figure 1 (overleaf-psix/figures/pipeline_psi01.pdf, module headers aligned)
    wires: [
      { d: "M222 248 H241", color: GREY },
      { d: "M302 136 V174", color: BLUE }, { d: "M445 140 V174", color: BLUE },
      { d: "M403 288 V340", color: BLUE },
      { d: "M483 388 H577 V298 H640", color: BLUE, speed: 0.8 },
      { d: "M227 405 V476 H595 V314 H640", color: GREY, speed: 0.8 },
      { d: "M858 148 V169", color: GREY }, { d: "M1039 142 V169", color: GREY },
      { d: "M858 272 V244", color: ORANGE }, { d: "M1039 272 V244", color: ORANGE },
      { d: "M821 354 V326", color: GREY }, { d: "M934 354 V326", color: GREY }, { d: "M1046 354 V326", color: GREY }, { d: "M1200 352 V326", color: GREY },
      { d: "M1291 298 H1315 V357 H1398", color: RUST, speed: 0.8 },
      { d: "M1432 348 V326", color: RUST }, { d: "M1561 348 V326", color: RUST }, { d: "M1651 348 V326", color: RUST },
      { d: "M1451 270 V231", color: RUST },
      { d: "M1545 199 H1782", color: RUST },
      { d: "M1868 262 V280", color: GREEN },
    ],
    regions: [
      { box: [611, 18, 1127, 466], title: "Planner", note: "A VLM that reads the current image, the instruction and the future image, and an action expert that turns its features into whole-body actions." },
      { box: [12, 30, 210, 375], title: "Instruction and observation", note: "The task as the user states it, and the current image of the head camera." },
      // magnified: ends above the dashed instruction/observation line (and the dots running on it); its token pill is covered
      { box: [240, 18, 326, 452], cut: [234, 10, 340, 459], hide: [[495, 452, 80, 20]], title: "Predictor", note: "Turns the instruction into a picture of what the head camera should see Δt from now. A subtask predictor picks the prompt of the current step; the image world model draws the future image." },
      { box: [254, 179, 297, 107], title: "Image world model", note: "Cosmos3-Nano, fine-tuned. It takes the observation, the subtask prompt and Δt, and generates the future image." },
      // magnified: the image and its whole legend square, above the dashed line; the Î label on the left is covered
      { box: [325, 338, 158, 130], cut: [304, 332, 186, 137], hide: [[300, 340, 23.5, 80]], title: "Future image", note: "The short-term visual goal. It is redrawn every 0.8 s; the planner always acts on the latest one." },
      { box: [627, 84, 680, 390], title: "Pre-training", note: "The VLM learns to predict the FAST action tokens between a current frame and a future frame, 1 to 4 s ahead, on human and humanoid demonstrations. A farther frame means a longer sequence: 10 steps for 1 s, 40 for 4 s." },
      { box: [1323, 84, 399, 390], title: "Post-training", note: "With the VLM frozen, the action expert (MM-DiT) learns with flow matching to generate SONIC motion tokens from the VLM features, the robot state and noise." },
      { box: [1768, 18, 196, 466], title: "Controller", note: "SONIC decodes each motion token into targets for the 29 body joints of the G1, so kneeling, bending and stepping come from the same token." },
    ],
  });

  /* ------------------------------------------------------------------ (a) time-conditioned image world model */
  const WM = {
    wires: [
      { sel: "polyline[marker-end]" },
      { sel: 'polyline[points^="272.0,275.0"]' },
      { sel: 'polyline[points^="474.0,443.0"], polyline[points^="474.0,567.0"], polyline[points^="474.0,691.0"]' },
    ],
    regions: [
      // cut: the frame sits 4 units below the top of the view, so its outline keeps a 4-unit margin to stay whole
      { box: [282, 92, 306, 262], cut: [278, 89, 314, 269], title: "Cosmos3-Nano", note: "A mixture of transformers: an understanding tower and a generation tower. We start from the released model." },
      { box: [40, 106, 214, 52], title: "Caption", note: "The subtask prompt, with Δt stated in seconds. The caption also names the embodiment and the camera." },
      // outline: the dashed panel with a bulge round its ① badge (centre 270,188, r 11), which sits on the corner
      { box: [40, 188, 230, 148], outline: "M44 182H256.25A15 15 0 1 1 276 201.75V332Q276 342 266 342H44Q34 342 34 332V192Q34 182 44 182Z", title: "Current frame and future frames", note: "The current frame <i>I</i><sub>t</sub> and the frames up to <i>I</i><sub>t+Δt</sub>, encoded by the VAE. Panel ① shows which frames." },
      { box: [294, 124, 282, 38], title: "Understanding tower", note: "Frozen. It reads the caption and passes its features to the generation tower." },
      // cut: a tighter margin, so the outline stays clear of the Cosmos3-Nano frame just below it
      { box: [294, 192, 282, 152], cut: [289.5, 187.5, 291, 160.5], title: "Generation tower", note: "The only part we train. It denoises the future latent <i>ẑ</i><sub>1</sub> next to the current latent <i>z</i><sub>0</sub>, each placed in time by RoPE (panel ②)." },
      { box: [574, 120, 132, 176], title: "Future image", note: "The VAE decodes <i>ẑ</i><sub>1</sub>. Its last frame is the predicted view Δt ahead, <i>Î</i><sub>t+Δt</sub>." },
      { box: [34, 375, 410, 437], title: "① Sparse clip", note: "A video model would generate every one of the N frames over Δt, as N/4 latents. We keep the frames at Δt/4, 2Δt/4, 3Δt/4 and Δt, so the model always generates 4 frames as one latent, for any Δt between 1 and 4 s." },
      { box: [446, 375, 256, 437], title: "② mRoPE time", note: "Δt sets the RoPE time of the future latent. Only the attention between future and current tokens changes, so one model serves every horizon. The future frames shown are ground truth." },
    ],
    setup(svg, mk) {
      // the three branches of panel ② take turns; the other two are veiled
      const rows = [[465, 425, 233, 121], [465, 549, 233, 121], [465, 673, 233, 128]];
      const g = mk("g", { class: "branches" });
      svg.insertBefore(g, svg.querySelector(".spot"));
      const veils = rows.map(([x, y, w, h]) => mk("rect", { x, y, width: w, height: h, class: "branch-veil" }, g));
      return (t) => {
        const k = Math.floor(t / 2.4) % 3;
        veils.forEach((v, i) => v.classList.toggle("on", i !== k));
      };
    },
  };
  /* On the page the model's output goes under Cosmos3-Nano instead of to its right: ẑ1 → VAE (down) → Î(t+Δt) (left).
     The strip becomes narrower and taller, about as tall as the sparse-clip widget beside it. */
  function wmOutputBelow(svg) {
    const at = (sel, test) => [...svg.querySelectorAll(sel)].filter(test);
    const num = (n, a) => parseFloat(n.getAttribute(a));
    const move = (nodes, dx, dy) => nodes.forEach((n) => n.setAttribute("transform", `translate(${dx} ${dy})`));
    // the panel's own background: transparent on the page
    at("rect", (n) => num(n, "width") === 700 && num(n, "height") === 800).forEach((n) => n.remove());
    // insets ① and ② below the pipeline (y ≥ 375) would now show at the bottom of the strip: the page draws them
    // separately (the sparse-clip widget), so they go. Done before anything is moved, while every part is untransformed.
    for (const n of [...svg.children]) {
      if (n.tagName === "defs" || n.hasAttribute("transform")) continue;
      if (n.getBBox().y >= 375) n.remove();
    }
    // the old arrows ẑ1 → VAE and VAE → image
    at("polyline", (n) => /^576\.0,275\.0|^652\.0,256\.0/.test(n.getAttribute("points"))).forEach((n) => n.remove());
    // VAE box and its label
    move(at("rect, text", (n) => num(n, "x") === (n.tagName === "rect" ? 630 : 652)), -107, 124);
    // the predicted image, its frame and its Î label
    const IX = 380, IY = 370;
    move(at("rect, image", (n) => Math.abs(num(n, "x") - 601) < 1.5 && Math.abs(num(n, "y") - 177.5) < 1.5), IX - 601, IY - 177);
    move(at("image", (n) => Math.abs(num(n, "x") - 628.9) < .2), IX - 628.9 - 54, IY - 147.5 + 16);
    const line = (points) => mk("polyline", { points, fill: "none", stroke: "#326D9D", "stroke-width": 1.8, "stroke-linejoin": "round", "stroke-linecap": "round", "marker-end": "url(#head-326D9D)" }, svg);
    line("545.0,315.0 545.0,376.0");   // ẑ1 down, out of the tower, into the VAE
    line("523.0,399.0 486.0,399.0");   // VAE → future image
  }
  figure(document.getElementById("paper-wm"), F.wm, {
    ...WM, viewBox: "25 88 575 352", setup: null,
    regions: WM.regions.map((r) => r.title === "Future image" ? { ...r, box: [332, 360, 242, 70] } : r),
    prepare: (svg) => { wmOutputBelow(svg); recolor(svg, STAGE_A); },
  });

  /* ------------------------------------------------------------------ (b) future-conditioned VLA */
  const VLA = {
    wires: [
      { sel: 'polygon[fill="#368D83"]', d: "M952.5 330 V360", color: "#368D83", speed: 0.7 },
      { sel: 'polygon[fill="#8B71AD"]', d: "M1328.5 330 V360", color: "#8B71AD", speed: 0.7 },
      { sel: 'path[d^="M845 502 V512"]', d: "M845 502 V521", color: "#E2B200" },
      { sel: 'path[d^="M945 603 H971"]', d: "M945 603 H1018" },
      { sel: 'path[d^="M1345 603 H1437"]' },
      { sel: 'path[d^="M1011 686"]' },
      { sel: 'path[d^="M1430 686"]' },
      { sel: 'path[d^="M1180 918"]' },
      { sel: 'path[d^="M1234 830 V799"]' },
    ],
    regions: [
      // cut: the outline goes round the whole orange frame and stays inside the strip's view
      { box: [719, 180, 840, 325], cut: [713.5, 174, 849, 343], title: "① Future-conditioned VLM pre-training", note: "The VLM learns the actions that lead from the current frame to a future frame of the same demonstration: 829 hours of human egocentric video, then humanoid data." },
      { box: [740, 205, 800, 128], title: "Current and future frames", note: "<i>I</i><sub>t</sub> and a frame 1 to 4 s later. On humanoid data, frames generated by the world model replace the recorded ones half of the time." },
      { box: [740, 359, 800, 63], title: "Qwen3-VL-2B", note: "Reads [current image, instruction, future image] and writes the actions in between as FAST tokens, one token after another." },
      // cut: wide enough for the row's lilac backdrop, which runs past the tokens on both sides
      { box: [745, 432, 790, 66], cut: [731, 426, 818, 78], title: "Variable-length action tokens", note: "A future frame 1 s ahead means 10 action steps; 4 s ahead means 40. The length is not fixed, so the VLM has to read the future frame to know where to stop." },
      { box: [745, 521, 200, 98], title: "Pre-trained VLM", note: "Frozen after pre-training. Its features carry what the future image asks for." },
      { box: [1020, 521, 325, 98], title: "Action expert", note: "An MM-DiT trained with flow matching. From the VLM features, the robot state and noise it generates a chunk of SONIC motion tokens, <i>a</i><sub>t:t+H</sub>." },
      { box: [1345, 525, 202, 90], title: "SONIC controller", note: "Decodes each motion token into targets for the 29 body joints, so kneeling and stepping come from the same token." },
      { box: [729, 640, 560, 258], title: "② Whole-body post-training", note: "About 100 hours of humanoid demonstrations, turned into SONIC tokens by the SONIC encoder. The action expert learns to produce them; the VLM stays frozen." },
      { box: [1310, 640, 234, 258], title: "③ Multi-task fine-tuning", note: "Only the action expert is tuned, on demonstrations of the target tasks." },
    ],
    setup(svg, mk, ui) {
      // The core of pre-training. Every frame from t + 1 s to t + 4 s can be chosen as the future frame: pointing at it
      // outlines it and fills the action row to its length, 10 steps per second. Frames before t + 1 s cannot be
      // chosen. Left alone, the choice sweeps from 1 s to 4 s and back.
      const row = svg.querySelector("#tokrow");
      const toks = [...row.querySelectorAll('rect[width="11.7"]')];
      const [b4, b1] = [...row.querySelectorAll("path")];
      const l1 = row.querySelector('image[x="866.8"]'), l4 = row.querySelector('image[x="1160.1"]');
      const inv = svg.getScreenCTM().inverse();
      const rootBox = (el) => {
        const bb = el.getBBox(), m = inv.multiply(el.getScreenCTM());
        const p = new DOMPoint(bb.x, bb.y).matrixTransform(m), q = new DOMPoint(bb.x + bb.width, bb.y + bb.height).matrixTransform(m);
        return { x: p.x, y: p.y, w: q.x - p.x, h: q.y - p.y };
      };
      const big1 = rootBox(svg.querySelector('rect[stroke="#368D83"]')), big4 = rootBox(svg.querySelector('rect[stroke="#8B71AD"]'));
      // the thin frames between t + 1 s and t + 4 s: each shows only the strip up to the next one
      const thin = [...svg.querySelectorAll('rect[stroke="#C6C9CC"]')].map(rootBox).filter((r) => r.x > big1.x + 10 && r.x < big4.x).sort((a, b) => a.x - b.x);
      const slots = [{ ...big1, s: 1 }];
      thin.forEach((r, i) => {
        const right = i + 1 < thin.length ? thin[i + 1].x : big4.x;
        slots.push({ x: Math.max(r.x, big1.x + big1.w), y: r.y, w: right - Math.max(r.x, big1.x + big1.w), h: r.h, s: 1 + 3 * (i + 1) / (thin.length + 1) });
      });
      slots.push({ ...big4, s: 4 });
      const g = mk("g", { class: "pick-layer" }, svg);
      const mark = mk("rect", { class: "pick-mark", rx: 4 }, g);
      const label = mk("text", { class: "pick-label", "text-anchor": "middle" }, g);
      const tone = (s) => (s < 1.01 ? "#368D83" : s > 3.99 ? "#8B71AD" : "#6E7FA8");
      const fade = (el, on) => { if (el) el.style.opacity = on ? 1 : 0.12; };
      // the purple bracket under the tokens follows the sequence it spans
      if (b4) b4.style.display = "none";
      for (const im of row.querySelectorAll('image[x="1160.1"]')) im.style.display = "none";
      const NSs = "http://www.w3.org/2000/svg";
      const brk = document.createElementNS(NSs, "path");
      brk.setAttribute("class", "dyn-brk"); row.appendChild(brk);
      const brkBg = document.createElementNS(NSs, "rect");
      brkBg.setAttribute("class", "dyn-bg"); row.appendChild(brkBg);
      // the moving label is drawn with the same glyphs as the fixed a(t:t+1 s) picture: TeX's a_{t:t+X\,\mathrm{s}}
      // (cmmi10 a; cmmi7 t and the point; cmr7 colon, plus, digits and s), outlines in pt, from tectonic + pdftocairo
      const CM = {
        "a": "M3.703-3.75C3.516-4.125 3.234-4.391 2.781-4.391C1.625-4.391 0.391-2.922 0.391-1.484C0.391-0.547 0.938 0.109 1.719 0.109C1.922 0.109 2.406 0.062 3-0.641C3.078-0.219 3.438 0.109 3.906 0.109C4.25 0.109 4.484-0.125 4.641-0.438C4.812-0.797 4.938-1.406 4.938-1.422C4.938-1.516 4.859-1.516 4.828-1.516C4.719-1.516 4.719-1.484 4.688-1.344C4.516-0.688 4.328-0.109 3.922-0.109C3.656-0.109 3.625-0.359 3.625-0.562C3.625-0.781 3.656-0.859 3.766-1.297C3.875-1.719 3.891-1.812 3.984-2.188L4.328-3.578C4.406-3.859 4.406-3.875 4.406-3.922C4.406-4.094 4.281-4.188 4.125-4.188C3.875-4.188 3.734-3.969 3.703-3.75ZM3.062-1.188C3-1 3-0.984 2.859-0.812C2.422-0.266 2.016-0.109 1.734-0.109C1.234-0.109 1.094-0.656 1.094-1.047C1.094-1.531 1.422-2.766 1.641-3.219C1.953-3.797 2.406-4.172 2.797-4.172C3.438-4.172 3.578-3.359 3.578-3.297C3.578-3.234 3.562-3.172 3.547-3.125ZM3.062-1.188",
        "t": "M1.703-2.75L2.422-2.75C2.547-2.75 2.641-2.75 2.641-2.906C2.641-3 2.547-3 2.438-3L1.766-3L2.031-4.031C2.031-4.062 2.047-4.094 2.047-4.125C2.047-4.25 1.953-4.344 1.812-4.344C1.641-4.344 1.531-4.234 1.484-4.047C1.438-3.875 1.531-4.203 1.219-3L0.516-3C0.375-3 0.297-3 0.297-2.844C0.297-2.75 0.375-2.75 0.5-2.75L1.156-2.75L0.75-1.109C0.703-0.938 0.641-0.688 0.641-0.594C0.641-0.188 1 0.062 1.391 0.062C2.156 0.062 2.594-0.906 2.594-1C2.594-1.078 2.516-1.078 2.484-1.078C2.406-1.078 2.406-1.078 2.344-0.953C2.156-0.516 1.797-0.125 1.406-0.125C1.266-0.125 1.172-0.219 1.172-0.469C1.172-0.531 1.203-0.688 1.203-0.75ZM1.703-2.75",
        ":": "M1.516-2.594C1.516-2.844 1.328-3 1.125-3C0.891-3 0.719-2.797 0.719-2.594C0.719-2.359 0.922-2.203 1.125-2.203C1.359-2.203 1.516-2.391 1.516-2.594ZM1.516-0.391C1.516-0.641 1.328-0.797 1.125-0.797C0.891-0.797 0.719-0.609 0.719-0.406C0.719-0.156 0.922 0 1.125 0C1.359 0 1.516-0.188 1.516-0.391ZM1.516-0.391",
        "+": "M3.219-1.578L5.344-1.578C5.438-1.578 5.609-1.578 5.609-1.734C5.609-1.906 5.438-1.906 5.344-1.906L3.219-1.906L3.219-4.047C3.219-4.141 3.219-4.297 3.047-4.297C2.875-4.297 2.875-4.141 2.875-4.047L2.875-1.906L0.75-1.906C0.656-1.906 0.484-1.906 0.484-1.75C0.484-1.578 0.641-1.578 0.75-1.578L2.875-1.578L2.875 0.562C2.875 0.656 2.875 0.828 3.047 0.828C3.219 0.828 3.219 0.656 3.219 0.562ZM3.219-1.578",
        "1": "M2.328-4.422C2.328-4.609 2.312-4.609 2.125-4.609C1.672-4.172 1.047-4.172 0.766-4.172L0.766-3.922C0.922-3.922 1.391-3.922 1.766-4.109L1.766-0.562C1.766-0.344 1.766-0.25 1.078-0.25L0.812-0.25L0.812 0C0.938 0 1.781-0.031 2.047-0.031C2.266-0.031 3.141 0 3.281 0L3.281-0.25L3.031-0.25C2.328-0.25 2.328-0.344 2.328-0.562ZM2.328-4.422",
        ".": "M1.578-0.391C1.578-0.641 1.375-0.797 1.188-0.797C0.953-0.797 0.781-0.609 0.781-0.406C0.781-0.156 0.984 0 1.172 0C1.406 0 1.578-0.188 1.578-0.391ZM1.578-0.391",
        "7": "M3.719-4.203C3.797-4.281 3.797-4.297 3.797-4.484L1.969-4.484C1.688-4.484 1.609-4.484 1.359-4.5C1-4.531 0.984-4.578 0.969-4.703L0.734-4.703L0.484-3.219L0.719-3.219C0.734-3.312 0.812-3.781 0.922-3.844C0.969-3.891 1.531-3.891 1.641-3.891L3.156-3.891C2.938-3.594 2.578-3.156 2.438-2.969C1.516-1.766 1.438-0.672 1.438-0.25C1.438-0.188 1.438 0.141 1.766 0.141C2.094 0.141 2.094-0.172 2.094-0.266L2.094-0.547C2.094-1.891 2.375-2.516 2.672-2.891ZM3.719-4.203",
        "s": "M2.641-2.922C2.641-3.031 2.641-3.094 2.531-3.094C2.5-3.094 2.484-3.094 2.406-3.016C2.391-3.016 2.312-2.953 2.281-2.906C2.062-3.062 1.797-3.094 1.547-3.094C0.547-3.094 0.312-2.578 0.312-2.234C0.312-2.016 0.406-1.828 0.578-1.688C0.844-1.453 1.109-1.406 1.531-1.344C1.891-1.281 2.453-1.188 2.453-0.719C2.453-0.438 2.266-0.125 1.594-0.125C0.922-0.125 0.688-0.562 0.562-1.031C0.531-1.125 0.531-1.156 0.438-1.156C0.312-1.156 0.312-1.109 0.312-0.969L0.312-0.109C0.312 0 0.312 0.062 0.406 0.062C0.469 0.062 0.609-0.078 0.75-0.234C1.047 0.062 1.422 0.062 1.594 0.062C2.5 0.062 2.828-0.422 2.828-0.906C2.828-1.172 2.719-1.391 2.531-1.547C2.266-1.797 1.953-1.844 1.703-1.891C1.141-1.984 0.703-2.078 0.703-2.438C0.703-2.656 0.891-2.938 1.547-2.938C2.344-2.938 2.391-2.375 2.406-2.172C2.406-2.094 2.484-2.094 2.516-2.094C2.641-2.094 2.641-2.141 2.641-2.281ZM2.641-2.922",
        "4": "M3.672-1.141L3.672-1.391L2.906-1.391L2.906-4.484C2.906-4.641 2.906-4.688 2.75-4.688C2.672-4.688 2.641-4.688 2.578-4.594L0.266-1.391L0.266-1.141L2.312-1.141L2.312-0.562C2.312-0.328 2.312-0.25 1.75-0.25L1.562-0.25L1.562 0C1.906-0.016 2.359-0.031 2.609-0.031C2.859-0.031 3.312-0.016 3.656 0L3.656-0.25L3.469-0.25C2.906-0.25 2.906-0.328 2.906-0.562L2.906-1.141ZM2.359-3.938L2.359-1.391L0.531-1.391ZM2.359-3.938",
        "0": "M3.594-2.219C3.594-2.984 3.5-3.531 3.172-4.016C2.969-4.344 2.531-4.609 1.969-4.609C0.359-4.609 0.359-2.719 0.359-2.219C0.359-1.719 0.359 0.141 1.969 0.141C3.594 0.141 3.594-1.719 3.594-2.219ZM1.969-0.062C1.656-0.062 1.234-0.25 1.094-0.812C1-1.219 1-1.797 1-2.312C1-2.812 1-3.344 1.094-3.734C1.25-4.281 1.688-4.422 1.969-4.422C2.344-4.422 2.719-4.188 2.844-3.797C2.953-3.406 2.953-2.906 2.953-2.312C2.953-1.797 2.953-1.281 2.859-0.844C2.719-0.203 2.25-0.062 1.969-0.062ZM1.969-0.062",
        "2": "M3.516-1.266L3.281-1.266C3.25-1.109 3.188-0.703 3.094-0.625C3.031-0.594 2.5-0.594 2.406-0.594L1.125-0.594C1.859-1.234 2.094-1.438 2.516-1.766C3.031-2.172 3.516-2.594 3.516-3.266C3.516-4.109 2.781-4.609 1.891-4.609C1.016-4.609 0.438-4.016 0.438-3.375C0.438-3.016 0.734-2.984 0.812-2.984C0.969-2.984 1.172-3.094 1.172-3.344C1.172-3.484 1.125-3.719 0.766-3.719C0.984-4.219 1.453-4.359 1.781-4.359C2.469-4.359 2.844-3.828 2.844-3.266C2.844-2.656 2.406-2.172 2.188-1.922L0.5-0.266C0.438-0.203 0.438-0.188 0.438 0L3.297 0ZM3.516-1.266",
        "3": "M1.891-2.328C2.438-2.328 2.828-1.953 2.828-1.203C2.828-0.344 2.328-0.078 1.922-0.078C1.641-0.078 1.031-0.156 0.75-0.562C1.078-0.578 1.141-0.812 1.141-0.953C1.141-1.188 0.984-1.344 0.766-1.344C0.562-1.344 0.375-1.219 0.375-0.938C0.375-0.281 1.094 0.141 1.938 0.141C2.906 0.141 3.578-0.5 3.578-1.203C3.578-1.75 3.125-2.281 2.359-2.453C3.094-2.719 3.359-3.234 3.359-3.656C3.359-4.203 2.719-4.609 1.953-4.609C1.188-4.609 0.594-4.234 0.594-3.688C0.594-3.453 0.75-3.312 0.953-3.312C1.172-3.312 1.312-3.484 1.312-3.672C1.312-3.875 1.172-4.016 0.953-4.031C1.203-4.344 1.672-4.422 1.938-4.422C2.25-4.422 2.688-4.266 2.688-3.656C2.688-3.359 2.594-3.047 2.406-2.828C2.172-2.562 1.984-2.547 1.641-2.531C1.453-2.516 1.453-2.516 1.406-2.516C1.391-2.516 1.344-2.5 1.344-2.422C1.344-2.328 1.406-2.328 1.516-2.328ZM1.891-2.328",
        "5": "M1.078-3.875C1.438-3.797 1.641-3.797 1.75-3.797C2.672-3.797 3.219-4.422 3.219-4.516C3.219-4.594 3.156-4.609 3.125-4.609C3.109-4.609 3.094-4.609 3.078-4.594C2.906-4.531 2.531-4.391 2.016-4.391C1.828-4.391 1.453-4.406 1.016-4.578C0.938-4.609 0.922-4.609 0.922-4.609C0.828-4.609 0.828-4.547 0.828-4.422L0.828-2.375C0.828-2.266 0.828-2.172 0.938-2.172C1-2.172 1.016-2.188 1.078-2.281C1.375-2.656 1.797-2.719 2.047-2.719C2.469-2.719 2.656-2.375 2.688-2.328C2.812-2.094 2.844-1.828 2.844-1.422C2.844-1.219 2.844-0.812 2.641-0.5C2.469-0.25 2.172-0.078 1.828-0.078C1.375-0.078 0.906-0.328 0.734-0.797C1-0.766 1.141-0.953 1.141-1.141C1.141-1.438 0.875-1.484 0.781-1.484C0.766-1.484 0.438-1.484 0.438-1.109C0.438-0.484 1.016 0.141 1.844 0.141C2.734 0.141 3.516-0.516 3.516-1.391C3.516-2.188 2.906-2.906 2.047-2.906C1.75-2.906 1.391-2.828 1.078-2.562ZM1.078-3.875",
        "6": "M1.047-2.281C1.047-2.844 1.094-3.359 1.359-3.781C1.594-4.156 1.969-4.422 2.406-4.422C2.625-4.422 2.906-4.359 3.031-4.172C2.859-4.156 2.719-4.047 2.719-3.844C2.719-3.672 2.844-3.516 3.047-3.516C3.25-3.516 3.375-3.656 3.375-3.859C3.375-4.25 3.094-4.609 2.406-4.609C1.391-4.609 0.375-3.703 0.375-2.203C0.375-0.406 1.219 0.141 1.984 0.141C2.844 0.141 3.578-0.5 3.578-1.422C3.578-2.297 2.875-2.953 2.062-2.953C1.5-2.953 1.203-2.594 1.047-2.281ZM1.984-0.078C1.641-0.078 1.375-0.281 1.219-0.594C1.125-0.797 1.062-1.141 1.062-1.562C1.062-2.234 1.469-2.766 2.016-2.766C2.344-2.766 2.562-2.641 2.734-2.375C2.906-2.109 2.906-1.828 2.906-1.422C2.906-1.016 2.906-0.734 2.719-0.453C2.547-0.219 2.328-0.078 1.984-0.078ZM1.984-0.078",
        "8": "M2.469-2.516C3.016-2.781 3.359-3.094 3.359-3.578C3.359-4.25 2.656-4.609 1.984-4.609C1.219-4.609 0.594-4.109 0.594-3.453C0.594-3.125 0.75-2.891 0.875-2.75C1-2.609 1.047-2.578 1.453-2.344C1.062-2.172 0.375-1.797 0.375-1.062C0.375-0.297 1.172 0.141 1.969 0.141C2.844 0.141 3.578-0.422 3.578-1.172C3.578-1.641 3.297-2.016 2.906-2.266C2.812-2.312 2.562-2.453 2.469-2.516ZM1.328-3.172C1.156-3.281 0.953-3.469 0.953-3.719C0.953-4.156 1.469-4.422 1.969-4.422C2.516-4.422 2.984-4.078 2.984-3.578C2.984-2.969 2.266-2.656 2.25-2.656C2.234-2.656 2.219-2.656 2.172-2.688ZM1.672-2.203L2.625-1.656C2.812-1.547 3.156-1.344 3.156-0.938C3.156-0.406 2.578-0.078 1.984-0.078C1.344-0.078 0.797-0.5 0.797-1.062C0.797-1.578 1.172-1.969 1.672-2.203ZM1.672-2.203",
        "9": "M2.906-2.078C2.906-0.344 2.047-0.078 1.641-0.078C1.484-0.078 1.109-0.094 0.922-0.312C1.203-0.344 1.234-0.578 1.234-0.641C1.234-0.812 1.109-0.969 0.906-0.969C0.703-0.969 0.562-0.828 0.562-0.625C0.562-0.156 0.969 0.141 1.641 0.141C2.641 0.141 3.578-0.797 3.578-2.281C3.578-4.016 2.812-4.609 2-4.609C1.766-4.609 1.281-4.578 0.891-4.188C0.656-3.969 0.375-3.688 0.375-3.062C0.375-2.188 1.078-1.531 1.891-1.531C2.453-1.531 2.75-1.891 2.906-2.219ZM1.922-1.719C1.656-1.719 1.391-1.812 1.203-2.141C1.047-2.391 1.047-2.688 1.047-3.062C1.047-3.469 1.047-3.75 1.25-4.031C1.406-4.266 1.641-4.422 2-4.422C2.359-4.422 2.562-4.188 2.672-4.016C2.859-3.719 2.891-3.234 2.891-2.984C2.891-2.094 2.359-1.719 1.922-1.719ZM1.922-1.719",
      };
      const brkT = document.createElementNS(NSs, "g");
      brkT.setAttribute("class", "dyn-lab"); row.appendChild(brkT);
      // pt -> figure units (the picture's ink is 14.6 units tall); its ink top sits 8.8 units above the bracket
      const PT = 14.6 / 6.707, SUB = 1.489;
      function cmLabel(s, cx, top) {
        const num = s % 1 ? s.toFixed(1) : String(s);
        const parts = [["a", 0, 0], ["t", 5.246, SUB], [":", 8.244, SUB], ["t", 10.491, SUB], ["+", 13.490, SUB]];
        let x = 19.582;
        for (const ch of num) { parts.push([ch, x, SUB]); x += ch === "." ? 2.357 : 3.956; }
        parts.push(["s", x + 1.352, SUB]);
        const left = 0.391, right = x + 1.352 + 2.828;
        brkT.setAttribute("transform", `translate(${(cx - PT * (left + right) / 2).toFixed(2)} ${(top + PT * 4.391).toFixed(2)}) scale(${PT.toFixed(4)})`);
        brkT.innerHTML = parts.map(([c, dx, dy]) => `<path transform="translate(${dx} ${dy})" d="${CM[c]}"/>`).join("");
        return PT * (right - left);
      }
      function bracket(k, s) {
        const on = k > 10;
        for (const el of [brk, brkBg, brkT]) el.style.display = on ? "" : "none";
        if (!on) return;
        const x0 = 799, x1 = Number(toks[k - 1].getAttribute("x")) + 11.7 / 2, y0 = 370.5, y = 401, mid = (x0 + x1) / 2;
        brk.setAttribute("d", `M${x0} ${y0}V${y}H${x1}V${y0}`);
        const w = cmLabel(s, mid, y - 8.8) + 10;
        brkBg.setAttribute("x", mid - w / 2); brkBg.setAttribute("y", y - 9); brkBg.setAttribute("width", w); brkBg.setAttribute("height", 18);
      }
      function show(slot) {
        const k = Math.round(slot.s * 10), pad = slot.w > 60 ? 4 : 2;
        toks.forEach((r, i) => { r.style.opacity = i < k ? 1 : 0.14; });
        fade(b1, k >= 10); fade(l1, k >= 10);
        bracket(k, slot.s);
        mark.setAttribute("x", slot.x - pad); mark.setAttribute("y", slot.y - pad);
        mark.setAttribute("width", slot.w + 2 * pad); mark.setAttribute("height", slot.h + 2 * pad);
        mark.style.stroke = tone(slot.s);
        label.setAttribute("x", slot.x + slot.w / 2); label.setAttribute("y", slot.y - 9);
        label.textContent = slot.w > 60 ? "" : `+${slot.s.toFixed(1)} s`;
        label.style.fill = tone(slot.s);
        return k;
      }
      let held = null;
      slots.forEach((slot) => {
        const hit = mk("rect", { x: slot.x, y: slot.y - 6, width: Math.max(slot.w, 8), height: slot.h + 12, class: "hit frame-hit" }, svg);
        hit.addEventListener("pointerenter", () => {
          held = slot;
          const k = show(slot);
          ui.note.innerHTML = `<b>Future frame +${slot.s.toFixed(slot.s % 1 ? 1 : 0)} s</b> The VLM writes the ${k} actions that lead from the current frame to this one. Frames before +1 s cannot be chosen.`;
          ui.note.classList.add("on");
        });
        hit.addEventListener("pointerleave", () => { held = null; ui.note.innerHTML = ui.idle; ui.note.classList.remove("on"); });
      });
      let lastSlot = -1;
      return (t) => {
        if (held) return;
        const u = (t % 9) / 9, w = u < 0.5 ? u * 2 : 2 - u * 2;              // 1 s → 4 s → 1 s, every 9 s
        const i = Math.round(w * (slots.length - 1));
        if (i !== lastSlot) { lastSlot = i; show(slots[i]); }
      };
    },
  };
  const STUB = 'path[d^="M845 502 V512"]';   // the arrow from stage 1 down to the pre-trained VLM, cut off by this strip
  figure(document.getElementById("paper-pre"), F.vla, {
    ...VLA, viewBox: "712 172 852 347",
    wires: VLA.wires.filter((w) => w.sel !== STUB),
    regions: VLA.regions.map((r) => ({ ...r, title: r.title.replace(/^① /, "") })),
    prepare(svg) {
      // no ① badge: the frame's own rounded corner shows instead
      svg.querySelector('circle[cx="725"][cy="193"]')?.remove();
      svg.querySelector('text[x="725"][y="200.5"]')?.remove();
      svg.querySelector(STUB)?.remove();
      svg.querySelector('path[d="M840 512 L845 521 L850 512 Z"]')?.remove();
      // the token row's backdrop covers the inner half of the frame's bottom edge; draw the frame on top,
      // with its bottom edge 10 units lower so it clears the a(t:t+1 s) label
      const frame = svg.querySelector('path[stroke="#F2CA16"][stroke-width="5.5"]');
      if (frame) {
        frame.setAttribute("d", frame.getAttribute("d").replace("V488 Q725 502 739 502 H1541 Q1555 502 1555 488", "V498 Q725 512 739 512 H1541 Q1555 512 1555 498"));
        svg.appendChild(frame);
      }
      recolor(svg, STAGE_B);
    },
  });
  /* Stage 2 alone: no badges, no stage 3, and the panel filled by a looping montage of the demonstrations in place of
     the thumbnails, the SONIC encoder and the caption. The stage-2 panel sits in a group shifted by (0, -56), so its
     coordinates below are the drawing's own. */
  const POST_VB = [712, 512, 852, 629];
  const VID = { x: 750, y: 734, w: 776, h: 436.5 };        // fills the stage-2 panel, 16:9
  figure(document.getElementById("paper-post"), F.vla, {
    ...VLA, viewBox: POST_VB.join(" "), setup: null,
    wires: [
      ...VLA.wires.filter((w) => ![STUB, 'path[d^="M1430 686"]', 'path[d^="M1011 686"]', 'path[d^="M1180 918"]', 'path[d^="M1234 830 V799"]',
        'path[d^="M945 603 H971"]', 'path[d^="M1345 603 H1437"]'].includes(w.sel)),
      { sel: 'path[d^="M915 603"]', d: "M915 603 H973" },
      { sel: 'path[d^="M1300 603"]' },
      { sel: 'path[d^="M1137.5 682"]' },
    ],
    regions: VLA.regions.filter((r) => !r.title.startsWith("③")).map((r) => ({ ...r, ...({
      "② Whole-body post-training": { title: "Whole-body post-training", box: [732, 655, 811, 476] },
      "Pre-trained VLM": { box: [745, 521, 170, 98] },
      "Action expert": { box: [975, 521, 325, 98] },
      // the controller box alone: the token arrow before it is the action expert's output (see that part's note),
      // and a box starting at 1300 put the outline on the action expert's right edge
      "SONIC controller": { box: [1420, 530, 125, 80] },
    })[r.title] })),
    prepare(svg) {
      const $ = (s) => svg.querySelector(s), drop = (s) => svg.querySelectorAll(s).forEach((n) => n.remove());
      // the cut-off arrow from stage 1, both badges, all of stage 3 and its arrow
      drop(`${STUB}, path[d="M840 512 L845 521 L850 512 Z"]`);
      drop('circle[cx="735"][cy="714"], text[x="735"][y="721.5"], circle[cx="1320"][cy="714"], text[x="1320"][y="721.5"]');
      drop('path[stroke="#E6534B"], text[x="1430.0"][y="720"], path[d="M1225 662 L1230 653 L1235 662 Z"], image[x="1330"], image[x="1431"]');
      // inside stage 2: the thumbnails, the caption, and the SONIC encoder with its tokens and arrows
      drop('image[width="70"], text[x="965"][y="945"]');
      drop('path[d^="M1180 918"], path[d="M1229 892 L1234 883 L1239 892 Z"], path[d^="M1205 830"], text[x="1234"], path[d^="M1234 830 V799"], path[d="M1229 799 L1234 790 L1239 799 Z"], rect[y="778"][height="12"]');
      // the stage-2 panel spans the full width, tall enough for the video; its title and arrow move to the centre
      const frame = $('path[stroke="#F29925"][stroke-width="5.5"]');
      const B = VID.y + VID.h + 13.5;
      frame.setAttribute("d", `M1026.5 714 H749 Q735 714 735 728 V${B - 14} Q735 ${B} 749 ${B} H1526 Q1540 ${B} 1540 ${B - 14} V728 Q1540 714 1526 714 H1248.5`);
      $('text[x="1011.0"][y="720"]').setAttribute("x", "1137.5");
      $('path[d^="M1011 686"]').setAttribute("d", "M1137.5 682 V662");
      $('path[d="M1130 662 L1135 653 L1140 662 Z"]').setAttribute("d", "M1132.5 662 L1137.5 653 L1142.5 662 Z");
      // The top row re-spaced so that the action expert's centre, 1137.5, sits over the panel's centre and the arrow
      // meets it in the middle: a narrower VLM box (200 → 170) and shorter arrow (75 → 60) on the left, a longer
      // arrow (100 → 120) and a wider controller box (100 → 125) on the right.
      const moveX = (sel, dx) => svg.querySelectorAll(sel).forEach((n) => {
        if (n.hasAttribute("x")) n.setAttribute("x", Number(n.getAttribute("x")) + dx);
        else n.setAttribute("transform", `translate(${dx} 0)`);
      });
      const setD = (from, to) => $(`path[d="${from}"]`).setAttribute("d", to);
      $('rect[x="745"][y="555"]').setAttribute("width", 170);
      moveX('path[stroke="#4D9FC6"], text[x="845"][y="606"], text[x="845"][y="635"]', -15);
      setD("M945 603 H971", "M915 603 H937");
      setD("M977 597 L970 609", "M943 597 L936 609");
      setD("M984 597 L977 609", "M950 597 L943 609");
      setD("M985 603 H1012", "M951 603 H967");
      setD("M1012 598.5 L1020 603 L1012 607.5 Z", "M967 598.5 L975 603 L967 607.5 Z");
      moveX('rect[x="1020"][y="555"], text[x="1182.5"], text[x="1080"][y="644"], text[x="1281"][y="644"], rect[y="617"][width="11"]', -45);
      setD("M1345 603 H1437", "M1300 603 H1412");
      setD("M1437 598.5 L1445 603 L1437 607.5 Z", "M1412 598.5 L1420 603 L1412 607.5 Z");
      moveX('text[x="1395"][y="588"], rect[y="614"][width="9"], svg[x="1366.5"]', -35);
      const ctl = $('rect[x="1445"][y="564"]');
      ctl.setAttribute("x", 1420); ctl.setAttribute("width", 125);
      moveX('text[x="1495"]', -12.5);
      // the video lies over the drawing, at the panel's place; the spotlight dims it like the rest (CSS)
      const fig = svg.closest("figure"), video = fig.querySelector(".fig-video"), [vx, vy, vw, vh] = POST_VB, shift = 56;
      if (video) {
        Object.assign(video.style, {
          left: `${((VID.x - vx) / vw) * 100}%`, top: `${((VID.y - shift - vy) / vh) * 100}%`,
          width: `${(VID.w / vw) * 100}%`, height: `${(VID.h / vh) * 100}%`,
        });
        svg.parentNode.appendChild(video);
      }
    },
  });
  /* ------------------------------------------------------------------ Figure 1, bottom row */
  const SLATE = "#2B67AA";
})();
