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

  function figure(fig, svgText, spec) {
    const holder = fig.querySelector(".paper-svg");
    holder.innerHTML = svgText;
    const svg = holder.querySelector("svg");
    svg.removeAttribute("width"); svg.removeAttribute("height");
    if (spec.viewBox) svg.setAttribute("viewBox", spec.viewBox);   // one strip of a larger drawing
    const [vx, vy, vw, vh] = svg.getAttribute("viewBox").split(/\s+/).map(Number);
    const note = fig.querySelector(".part-note"), idle = "", toggle = fig.querySelector(".fig-toggle");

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

    // spotlight: everything but the part under the pointer recedes behind a veil
    const layer = mk("g", { class: "spot" }, svg);
    const veil = mk("path", { class: "veil", "fill-rule": "evenodd" }, layer);
    const ring = mk("rect", { class: "ring", rx: 10 }, layer);
    const hits = mk("g", { class: "hits" }, svg);
    let pinned = null;
    function show(r) {
      r = r || pinned;
      fig.classList.toggle("has-focus", !!r);
      note.classList.toggle("on", !!r);
      if (!r) { note.innerHTML = idle; return; }
      const [x, y, w, h] = r.box, p = spec.pad || 6;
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
      hit.addEventListener("click", () => { pinned = pinned === r ? null : r; show(r); });
    }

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
    const sync = () => { fig.classList.toggle("paused", !running); toggle.textContent = running ? "Pause" : "Play"; toggle.setAttribute("aria-pressed", String(!running)); };
    toggle.addEventListener("click", () => { running = !running; sync(); });
    sync();
    if (reduce && tick) tick(1e6);
  }

  const F = window.PAPER_FIGS;
  if (!F) return;

  /* ------------------------------------------------------------------ Figure 1, top row: the overview */
  const BLUE = "#2F6DB3", GREY = "#8B9196", ORANGE = "#D97B22", RUST = "#C0661A", GREEN = "#2E9A6E";
  figure(document.getElementById("paper-ov"), F.overview, {
    r: 6, pad: 8, viewBox: "10 12 1962 484",
    wires: [
      { d: "M214 248 H240", color: GREY },
      { d: "M301 160 V202", color: BLUE }, { d: "M444 166 V202", color: BLUE },
      { d: "M402 312 V338", color: BLUE },
      { d: "M482 386 H576 V298 H640", color: BLUE, speed: 0.8 },
      { d: "M228 412 V474 H596 V316 H640", color: GREY, speed: 0.8 },
      { d: "M858 150 V172", color: GREY }, { d: "M1040 150 V172", color: GREY },
      { d: "M858 272 V244", color: ORANGE }, { d: "M1040 272 V244", color: ORANGE },
      { d: "M822 342 V324", color: GREY }, { d: "M934 342 V324", color: GREY }, { d: "M1046 342 V324", color: GREY }, { d: "M1200 342 V324", color: GREY },
      { d: "M1292 297 H1314 V356 H1398", color: RUST, speed: 0.8 },
      { d: "M1432 348 V326", color: RUST }, { d: "M1560 348 V326", color: RUST }, { d: "M1651 348 V326", color: RUST },
      { d: "M1395 272 V246", color: RUST },
      { d: "M1545 228 H1782", color: RUST },
      { d: "M1885 284 V306", color: GREEN },
    ],
    regions: [
      { box: [610, 15, 1130, 470], title: "Planner", note: "A VLM that reads the current image, the instruction and the future image, and an action expert that turns its features into whole-body actions." },
      { box: [12, 55, 206, 350], title: "Instruction and observation", note: "The task as the user states it, and the current image of the head camera." },
      { box: [240, 66, 326, 410], title: "Predictor", note: "Turns the instruction into a picture of what the head camera should see Δt from now. A subtask predictor picks the prompt of the current step; the image world model draws the future image." },
      { box: [253, 203, 298, 110], title: "Image world model", note: "Cosmos3-Nano, fine-tuned. It takes the observation, the subtask prompt and Δt, and generates the future image." },
      { box: [325, 338, 158, 128], title: "Future image", note: "The short-term visual goal. It is redrawn every 0.8 s; the planner always acts on the latest one." },
      { box: [626, 86, 682, 388], title: "Pre-training", note: "The VLM learns to predict the FAST action tokens between a current frame and a future frame, 1 to 4 s ahead, on human and humanoid demonstrations. A farther frame means a longer sequence: 10 steps for 1 s, 40 for 4 s." },
      { box: [1322, 86, 400, 388], title: "Post-training", note: "With the VLM frozen, the action expert (MM-DiT) learns with flow matching to generate SONIC motion tokens from the VLM features, the robot state and noise." },
      { box: [1766, 66, 212, 420], title: "Controller", note: "SONIC decodes each motion token into targets for the 29 body joints of the G1, so kneeling, bending and stepping come from the same token." },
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
  figure(document.getElementById("paper-wm"), F.wm, { ...WM, viewBox: "25 84 700 280", setup: null });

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
  figure(document.getElementById("paper-pre"), F.vla, { ...VLA, viewBox: "712 172 852 338" });
  figure(document.getElementById("paper-post"), F.vla, { ...VLA, viewBox: "712 512 852 393", setup: null });
  /* ------------------------------------------------------------------ Figure 1, bottom row */
  const SLATE = "#2B67AA";
})();
