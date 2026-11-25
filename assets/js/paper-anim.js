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
    const [vx, vy, vw, vh] = svg.getAttribute("viewBox").split(/\s+/).map(Number);
    const note = fig.querySelector(".part-note"), idle = note.innerHTML, toggle = fig.querySelector(".fig-toggle");

    // connectors: the drawing's own lines, or a line added next to one so it shares its position
    const wires = [];
    for (const w of spec.wires) {
      for (const src of svg.querySelectorAll(w.sel)) {
        let line = src;
        if (w.d) { line = mk("path", { d: w.d, fill: "none", stroke: "none" }); src.parentNode.insertBefore(line, src); }
        const len = line.getTotalLength();
        if (len < 12) continue;
        const color = w.color || src.getAttribute("stroke") || src.getAttribute("fill");
        const dot = mk("circle", { r: w.r || 3.8, fill: color, stroke: "#fff", "stroke-width": 1.4, class: "pdot" });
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
      const [x, y, w, h] = r.box, p = 6;
      veil.setAttribute("d", `M${vx - 20} ${vy - 20}h${vw + 40}v${vh + 40}h${-vw - 40}z M${x - p} ${y - p}v${h + 2 * p}h${w + 2 * p}v${-h - 2 * p}z`);
      for (const [k, v] of Object.entries({ x: x - p, y: y - p, width: w + 2 * p, height: h + 2 * p })) ring.setAttribute(k, v);
      note.innerHTML = `<b>${r.title}</b> ${r.note}`;
    }
    for (const r of spec.regions) {
      const [x, y, w, h] = r.box;
      const hit = mk("rect", { x, y, width: w, height: h, class: "hit" }, hits);
      hit.addEventListener("pointerenter", () => show(r));
      hit.addEventListener("pointerleave", () => show(null));
      hit.addEventListener("click", () => { pinned = pinned === r ? null : r; show(r); });
    }

    // one clock for everything that moves; it stops while the figure is off screen or paused
    let running = !reduce, visible = false, last = 0, t = 0;
    const tick = spec.setup ? spec.setup(svg, mk) : null;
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

  /* ------------------------------------------------------------------ (a) time-conditioned image world model */
  figure(document.getElementById("paper-wm"), F.wm, {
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
  });

  /* ------------------------------------------------------------------ (b) future-conditioned VLA */
  figure(document.getElementById("paper-vla"), F.vla, {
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
    setup(svg, mk) {
      // the VLM writes its tokens: ten for a future 1 s ahead, then on to forty for 4 s ahead
      const row = svg.querySelector("#tokrow");
      const toks = [...row.querySelectorAll('rect[width="11.7"]')];
      const [b4, b1] = [...row.querySelectorAll("path")];
      const l1 = row.querySelector('image[x="866.8"]'), l4 = row.querySelector('image[x="1160.1"]');
      const frames = [svg.querySelector('rect[stroke="#368D83"]'), svg.querySelector('rect[stroke="#8B71AD"]')];
      const glow = frames.map((f) => {
        const bb = f.getBBox();
        return mk("rect", { x: bb.x - 4, y: bb.y - 4, width: bb.width + 8, height: bb.height + 8, rx: 6, class: "frame-glow", stroke: f.getAttribute("stroke") }, f.parentNode);
      });
      const fade = (el, on) => { if (el) el.style.opacity = on ? 1 : 0.12; };
      return (t) => {
        const u = t % 6.4;                                   // 0–1.3 s: 10 tokens · hold · 2.4–4.6 s: to 40 · hold
        const k = u < 1.3 ? (u / 1.3) * 10 : u < 2.4 ? 10 : u < 4.6 ? 10 + ((u - 2.4) / 2.2) * 30 : 40;
        toks.forEach((r, i) => { r.style.opacity = i < k ? 1 : 0.14; });
        fade(b1, k >= 10); fade(l1, k >= 10); fade(b4, k >= 40); fade(l4, k >= 40);
        glow[0].classList.toggle("on", u < 2.4);
        glow[1].classList.toggle("on", u >= 2.4);
      };
    },
  });
})();
