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
    let ring = mk("rect", { class: "ring", rx: 10 }, layer);
    const hits = mk("g", { class: "hits" }, svg);
    let pinned = null;

    // zoom: the focused part, cut out of the live copy, grows in place above the veil and shrinks back when left.
    // The hit areas stay where the parts are drawn, so the pointer never chases the magnified copy.
    const zoom = art && (() => {
      const g = mk("g", { class: "zoom" }, layer);
      const clip = mk("rect", { rx: 12 }, mk("clipPath", { id: `zc-${fig.id}` }, g));
      const bg = mk("rect", { class: "zoom-bg", rx: 12 }, g);
      mk("use", { href: `#art-${fig.id}`, "clip-path": `url(#zc-${fig.id})` }, g);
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
        to(box) {
          const [x, y, w, h] = box;
          for (const r of [clip, bg]) for (const [a, v] of Object.entries({ x, y, width: w, height: h })) r.setAttribute(a, v);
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
      const [x, y, w, h] = r.box, p = spec.pad || 6;
      if (zoom) zoom.to([x - p, y - p, w + 2 * p, h + 2 * p]);
      veil.setAttribute("d", `M${vx - 20} ${vy - 20}h${vw + 40}v${vh + 40}h${-vw - 40}z M${x - p} ${y - p}v${h + 2 * p}h${w + 2 * p}v${-h - 2 * p}z`);
      for (const [k, v] of Object.entries({ x: x - p, y: y - p, width: w + 2 * p, height: h + 2 * p })) ring.setAttribute(k, v);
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
      { box: [240, 18, 326, 452], title: "Predictor", note: "Turns the instruction into a picture of what the head camera should see Δt from now. A subtask predictor picks the prompt of the current step; the image world model draws the future image." },
      { box: [254, 179, 297, 107], title: "Image world model", note: "Cosmos3-Nano, fine-tuned. It takes the observation, the subtask prompt and Δt, and generates the future image." },
      { box: [325, 338, 158, 130], title: "Future image", note: "The short-term visual goal. It is redrawn every 0.8 s; the planner always acts on the latest one." },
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
      { box: [282, 92, 306, 262], title: "Cosmos3-Nano", note: "A mixture of transformers: an understanding tower and a generation tower. We start from the released model." },
      { box: [40, 106, 214, 52], title: "Caption", note: "The subtask prompt, with Δt stated in seconds. The caption also names the embodiment and the camera." },
      { box: [40, 188, 230, 148], title: "Current frame and future frames", note: "The current frame <i>I</i><sub>t</sub> and the frames up to <i>I</i><sub>t+Δt</sub>, encoded by the VAE. Panel ① shows which frames." },
      { box: [294, 124, 282, 38], title: "Understanding tower", note: "Frozen. It reads the caption and passes its features to the generation tower." },
      { box: [294, 192, 282, 152], title: "Generation tower", note: "The only part we train. It denoises the future latent <i>ẑ</i><sub>1</sub> next to the current latent <i>z</i><sub>0</sub>, each placed in time by RoPE (panel ②)." },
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
      { box: [719, 180, 840, 325], title: "① Future-conditioned VLM pre-training", note: "The VLM learns the actions that lead from the current frame to a future frame of the same demonstration: 829 hours of human egocentric video, then humanoid data." },
      { box: [740, 205, 800, 128], title: "Current and future frames", note: "<i>I</i><sub>t</sub> and a frame 1 to 4 s later. On humanoid data, frames generated by the world model replace the recorded ones half of the time." },
      { box: [740, 359, 800, 63], title: "Qwen3-VL-2B", note: "Reads [current image, instruction, future image] and writes the actions in between as FAST tokens, one token after another." },
      { box: [745, 432, 790, 66], title: "Variable-length action tokens", note: "A future frame 1 s ahead means 10 action steps; 4 s ahead means 40. The length is not fixed, so the VLM has to read the future frame to know where to stop." },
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
      const brkT = document.createElementNS(NSs, "text");
      brkT.setAttribute("class", "dyn-lab"); brkT.setAttribute("text-anchor", "middle"); row.appendChild(brkT);
      function bracket(k, s) {
        const on = k > 10;
        for (const el of [brk, brkBg, brkT]) el.style.display = on ? "" : "none";
        if (!on) return;
        const x0 = 799, x1 = Number(toks[k - 1].getAttribute("x")) + 11.7 / 2, y0 = 370.5, y = 401, mid = (x0 + x1) / 2;
        brk.setAttribute("d", `M${x0} ${y0}V${y}H${x1}V${y0}`);
        brkT.innerHTML = `<tspan font-style="italic">a</tspan><tspan font-size="11" dy="4">t:t+${s % 1 ? s.toFixed(1) : s} s</tspan>`;
        const w = 96;
        brkBg.setAttribute("x", mid - w / 2); brkBg.setAttribute("y", y - 9); brkBg.setAttribute("width", w); brkBg.setAttribute("height", 18);
        brkT.setAttribute("x", mid); brkT.setAttribute("y", y + 5);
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
      "SONIC controller": { box: [1300, 525, 247, 90] },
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
