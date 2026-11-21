"use strict";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const SVG = "http://www.w3.org/2000/svg";
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

function el(tag, attrs = {}, parent, text) {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text !== undefined) node.textContent = text;
  if (parent) parent.appendChild(node);
  return node;
}

/* SVG text with subscripts: parts are strings or [base, subscript]. */
function mtext(parent, attrs, parts) {
  const t = el("text", attrs, parent);
  for (const part of parts) {
    if (typeof part === "string") { el("tspan", {}, t, part); continue; }
    el("tspan", { "font-style": "italic" }, t, part[0]);
    el("tspan", { "baseline-shift": "sub", "font-size": "0.75em" }, t, part[1]);
  }
  return t;
}

function css(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function fmtClock(s) {
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}

/* ------------------------------------------------------------------ long routine */
(function routine() {
  const video = $("#long-video");
  const bar = $("#routine-bar");
  // Real (source) seconds, from logged instruction changes aligned to MonitorSuccess.MP4.
  const tasks = [
    { name: "Collect fruits and drinks", start: 0, end: 53.954, color: "--predictor",
      prompt: "Gather the fruits in the basket, grab the drink, turn right, and place them on the black cart on the right." },
    { name: "Pick up the cloth and push the cart", start: 53.954, end: 98.057, color: "--planner",
      prompt: "Pick the table cloth from the cabinet, put on the black cart, push cart near kitchen island." },
    { name: "Clean the table", start: 98.057, end: 175.068, color: "--controller",
      prompt: "Pick up the table cloth, walk to the kitchen island, pick up the cup, clean the surface, put down the cup." },
    { name: "Serve food", start: 175.068, end: 237.162, color: "--task4",
      prompt: "Serve the basket and the drink at the kitchen island beside the cup." },
    { name: "Collect clothes into the laundry basket", start: 237.162, end: 288.4, color: "--task5",
      prompt: "Turn right to the bed and place the visible clothes into the laundry basket." },
  ];
  const SPEED = 8;
  const fills = tasks.map((t, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.style.flex = String(t.end - t.start);
    b.title = `Task ${i + 1}: ${t.name}`;
    b.innerHTML = `<span class="fill" style="background:var(${t.color})"></span><span class="n">${i + 1} · ${t.name}</span>`;
    b.addEventListener("click", () => {
      video.currentTime = t.start / SPEED + 0.05;
      video.play().catch(() => {});
    });
    bar.appendChild(b);
    return $(".fill", b);
  });
  let shown = -1;
  function update() {
    const real = video.currentTime * SPEED;
    const k = Math.max(0, tasks.findIndex((t) => real < t.end));
    const i = real >= tasks[tasks.length - 1].end ? tasks.length - 1 : k;
    tasks.forEach((t, j) => {
      const p = Math.min(1, Math.max(0, (real - t.start) / (t.end - t.start)));
      fills[j].style.transform = `scaleX(${p})`;
    });
    $("#routine-clock").textContent = fmtClock(Math.min(real, 288));
    if (i !== shown) {
      shown = i;
      $("#routine-task").textContent = `Task ${i + 1} / 5 · ${tasks[i].name}`;
      $("#routine-prompt").textContent = `“${tasks[i].prompt}”`;
    }
  }
  let raf = 0;
  const loop = () => { update(); raf = requestAnimationFrame(loop); };
  video.addEventListener("play", () => { cancelAnimationFrame(raf); loop(); });
  video.addEventListener("pause", () => cancelAnimationFrame(raf));
  video.addEventListener("seeked", update);
  update();
})();

/* ------------------------------------------------------------------ flow diagrams
   One drawing language for every architecture figure: fixed modules, a row of dots travelling along each connector,
   and pointing at a part keeps it and its neighbours while the rest recedes. */
const TONE = { predictor: css("--predictor"), planner: css("--planner"), controller: css("--controller"), future: css("--future"), input: "#8b9196" };
function flowDiagram(svg, note, toggle) {
  const defs = el("defs", {}, svg);
  const gBack = el("g", {}, svg), gEdges = el("g", {}, svg), gNodes = el("g", {}, svg);
  const uid = svg.id, nodes = {}, edges = [], groups = [];
  const idle = note.textContent;
  let pinned = null, clips = 0;
  for (const [name, color] of Object.entries(TONE)) {
    const m = el("marker", { id: `${uid}-ah-${name}`, viewBox: "0 0 10 10", refX: "8.5", refY: "5", markerWidth: "8", markerHeight: "8", orient: "auto-start-reverse" }, defs);
    el("path", { d: "M1,1.5 L9,5 L1,8.5 z", fill: color }, m);
  }
  function apply(target) {
    const t = target ?? pinned, on = new Set(t ? t.keys : []), hot = new Set();
    if (t) for (const e of edges) {
      const a = t.keys.includes(e.from), b = t.keys.includes(e.to);
      if (t.expand ? a || b : a && b) { hot.add(e); on.add(e.from); on.add(e.to); }
    }
    svg.classList.toggle("has-focus", !!t);
    for (const [k, n] of Object.entries(nodes)) { n.g.classList.toggle("on", on.has(k)); n.g.classList.toggle("core", !!t && t.keys.includes(k)); }
    for (const e of edges) e.g.classList.toggle("on", hot.has(e));
    for (const s of groups) s.g.classList.toggle("on", !!t && s.members.some((k) => t.keys.includes(k)));
    note.replaceChildren();
    note.classList.toggle("on", !!t);
    if (!t) { note.textContent = idle; return; }
    const b = document.createElement("b");
    b.textContent = t.title;
    note.append(b, " " + t.text);
  }
  function bind(target, t) {
    const pin = () => { pinned = pinned === t ? null : t; apply(t); };
    target.addEventListener("pointerenter", () => apply(t));
    target.addEventListener("pointerleave", () => apply(null));
    target.addEventListener("focus", () => apply(t));
    target.addEventListener("blur", () => apply(null));
    target.addEventListener("click", pin);
    if (target instanceof SVGElement) target.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pin(); } });
  }
  const d = {
    node(key, tone, title, text) {
      const g = el("g", { class: "node", style: `--c:${TONE[tone]}`, tabindex: "0", role: "button", "aria-label": title }, gNodes);
      nodes[key] = { g };
      bind(g, { keys: [key], expand: true, title, text });
      return g;
    },
    module(key, tone, x, y, w, h, title, sub, text) {
      const g = d.node(key, tone, title, text);
      el("rect", { x, y, width: w, height: h, rx: 12, class: "module" }, g);
      el("text", { x: x + w / 2, y: y + h / 2 - 5, "text-anchor": "middle", class: "module-title" }, g, title);
      el("text", { x: x + w / 2, y: y + h / 2 + 17, "text-anchor": "middle", class: "module-sub" }, g, sub);
      return g;
    },
    photo(g, href, x, y, w, h, frame = "photo-frame") {
      const id = `${uid}-clip-${clips++}`;
      el("rect", { x, y, width: w, height: h, rx: 8 }, el("clipPath", { id }, defs));
      el("image", { href, x, y, width: w, height: h, preserveAspectRatio: "xMidYMid slice", "clip-path": `url(#${id})` }, g);
      el("rect", { x, y, width: w, height: h, rx: 8, class: frame }, g);
    },
    label: (g, x, y, text, anchor = "start") => el("text", { x, y, "text-anchor": anchor, class: "data-label" }, g, text),
    edge(from, to, tone, path, dur = 1.1) {
      const g = el("g", { class: "edge", style: `--c:${TONE[tone]}` }, gEdges);
      el("path", { d: path, class: "edge-line", "marker-end": `url(#${uid}-ah-${tone})` }, g);
      const flow = el("path", { d: path, class: "edge-flow" }, g);
      // one dot per connector, at a steady speed (a short hop still takes a full beat)
      const set = (p) => {
        g.firstChild.setAttribute("d", p); flow.setAttribute("d", p);
        const len = flow.getTotalLength();
        g.style.setProperty("--len", len.toFixed(1));
        g.style.setProperty("--dur", (Math.max(1.3, len / 130) * dur / 1.1).toFixed(2) + "s");
      };
      set(path);
      edges.push({ g, from, to });
      return { set, g };
    },
    edgeLabel: (x, y, text, anchor = "middle") => el("text", { x, y, "text-anchor": anchor, class: "edge-label" }, gEdges, text),
    stage(tone, x, y, w, h, title, members, text) {
      const g = el("g", { class: "stage", style: `--c:${TONE[tone]}` }, gBack);
      el("rect", { x, y, width: w, height: h, rx: 18, class: "stage-bg" }, g);
      el("text", { x: x + 24, y: y + 38, class: "stage-title" }, g, title);
      groups.push({ g, members });
      bind(g, { keys: members, expand: true, title, text });
      return g;
    },
    trigger: (target, keys, title, text) => bind(target, { keys, expand: false, title, text }),
  };
  let running = !reducedMotion;
  const sync = () => { svg.classList.toggle("paused", !running); toggle.textContent = running ? "Pause flow" : "Play flow"; toggle.setAttribute("aria-pressed", String(!running)); };
  toggle.addEventListener("click", () => { running = !running; sync(); });
  new IntersectionObserver(([e]) => svg.classList.toggle("offscreen", !e.isIntersecting)).observe(svg);
  sync();
  return d;
}

/* ------------------------------------------------------------------ overview */
(function overview() {
  const d = flowDiagram($("#overview-svg"), $("#overview-note"), $("#overview-toggle"));
  d.stage("predictor", 250, 40, 380, 460, "Predictor", ["sp", "sub", "wm", "fut"], "Chooses the active subtask and draws the image the robot should see a moment from now.");
  d.stage("planner", 660, 40, 270, 460, "Planner", ["vlm", "ae", "chunk"], "Turns the gap between the current image and the future image into whole-body actions.");
  d.stage("controller", 960, 40, 240, 460, "Controller", ["rtc", "sonic", "robot"], "Executes the actions on the robot’s 29 body joints without jumps between chunks.");

  let g = d.node("instr", "input", "Instruction", "The task as the user states it. It stays fixed for the whole run.");
  d.label(g, 0, 98, "INSTRUCTION");
  el("rect", { x: 0, y: 108, width: 210, height: 92, rx: 10, class: "card" }, g);
  const quote = el("text", { x: 16, y: 136, class: "quote" }, g);
  ["“Pick up the purple grapes", "and place it on the", "white cart.”"].forEach((line, i) => el("tspan", { x: 16, dy: i ? 22 : 0 }, quote, line));
  g = d.node("cam", "input", "Camera image", "The current view of the head camera. Every part of the system reads it, and each new image restarts the loop.");
  d.label(g, 0, 264, "CAMERA IMAGE");
  d.photo(g, "assets/img/steer/current.png", 0, 274, 210, 118);

  d.module("sp", "predictor", 280, 100, 320, 74, "Subtask predictor", "Qwen3-VL-4B · once per second",
    "Reads the instruction, the camera image and the subtasks so far, and decides whether to continue or switch.");
  g = d.node("sub", "predictor", "Subtask", "The active subtask, in words. It tells the world model which future to draw.");
  el("rect", { x: 280, y: 204, width: 320, height: 40, rx: 20, class: "pill" }, g);
  el("text", { x: 440, y: 229, "text-anchor": "middle", class: "quote small" }, g, "“Turn left and walk towards the white cart”");
  d.module("wm", "predictor", 280, 274, 320, 74, "Image world model", "Cosmos3-Nano · every 0.8 s",
    "Draws what the head camera should see Δt = 2.4 s from now under the active subtask.");
  g = d.node("fut", "future", "Future image", "A generated picture of the near future, not a recording. It is the short-term visual goal the planner acts on.");
  d.photo(g, "assets/img/steer/cart_dt2.0.png", 356, 372, 168, 94, "future-frame");
  d.label(g, 440, 488, "FUTURE IMAGE", "middle");

  d.module("vlm", "planner", 685, 100, 220, 74, "VLM", "Qwen3-VL-2B", "Reads the current image, the instruction and the latest future image.");
  d.module("ae", "planner", 685, 274, 220, 74, "Action expert", "flow-based MM-DiT", "Turns the VLM’s features into the next chunk of whole-body actions.");
  g = d.node("chunk", "planner", "Action chunk", "30 actions. Each one holds 14 hand joints, a 64-dimensional SONIC motion token and 2 neck joints.");
  for (let i = 0; i < 30; i++) el("rect", { x: 685 + i * 7.36, y: 388, width: 5.6, height: 30, rx: 1.5, class: "cell" }, g);
  d.label(g, 795, 444, "ACTION CHUNK · 30 STEPS", "middle");

  d.module("rtc", "controller", 985, 100, 190, 74, "Real-time chunking", "joins successive chunks",
    "Generates each new chunk around the actions still being executed, which removes jumps at chunk boundaries.");
  d.module("sonic", "controller", 985, 274, 190, 74, "SONIC", "whole-body controller", "Decodes each motion token into targets for the 29 body joints.");
  g = d.node("robot", "controller", "Unitree G1", "The robot moves, the head camera sees something new, and the loop starts again.");
  el("image", { href: "assets/img/figures/kneel.png", x: 1010, y: 362, width: 140, height: 104 }, g);
  d.label(g, 1080, 488, "UNITREE G1", "middle");

  d.edge("instr", "sp", "input", "M210 137 H276");
  d.edge("cam", "sp", "input", "M210 300 C 250 300, 240 158, 276 158");
  d.edge("cam", "wm", "input", "M210 333 C 245 333, 245 311, 276 311");
  d.edge("sp", "sub", "predictor", "M440 174 V200", 1.4);
  d.edge("sub", "wm", "predictor", "M440 244 V270", 1.4);
  d.edge("wm", "fut", "future", "M440 348 V368", 1.2);
  d.edge("fut", "vlm", "future", "M524 419 C 640 419, 596 150, 681 150", 1.2);
  d.edge("instr", "vlm", "input", "M105 108 V30 Q105 16 119 16 H781 Q795 16 795 30 V96");
  d.edge("vlm", "ae", "planner", "M795 174 V270", 0.8);
  d.edge("ae", "chunk", "planner", "M795 348 V384", 0.8);
  d.edge("chunk", "rtc", "planner", "M905 403 C 952 403, 936 137, 981 137", 0.8);
  d.edge("rtc", "sonic", "controller", "M1080 174 V270", 0.6);
  d.edge("sonic", "robot", "controller", "M1080 348 V364", 0.6);
  d.edge("robot", "cam", "input", "M1080 500 V512 Q1080 526 1066 526 H119 Q105 526 105 512 V396");
  d.edgeLabel(450, 9, "CURRENT IMAGE AND INSTRUCTION");
  d.edgeLabel(592, 548, "NEW CAMERA IMAGE");
  d.edgeLabel(807, 228, "FEATURES", "start");
})();

/* A row of choices that plays through its options until the reader picks one. */
function cycle(buttons, svg, show, start = 0) {
  let index = start, held = false;
  const set = (i) => { index = i; buttons.forEach((b, j) => b.setAttribute("aria-pressed", String(j === i))); show(i); };
  buttons.forEach((b, i) => {
    b.addEventListener("pointerenter", () => { held = true; set(i); });
    b.addEventListener("focus", () => { held = true; set(i); });
    b.addEventListener("click", () => { held = true; set(i); });
  });
  setInterval(() => {
    if (held || reducedMotion || svg.classList.contains("paused") || svg.classList.contains("offscreen")) return;
    set((index + 1) % buttons.length);
  }, 2600);
  set(start);
}

/* ------------------------------------------------------------------ image world model: four evenly spaced frames, one generated latent */
(function worldModel() {
  const svg = $("#wm-svg"), d = flowDiagram(svg, $("#wm-note"), $("#wm-toggle"));
  const X0 = 300, PX = 108, FW = 18, FY = 128, FH = 50, LY = 262, LS = 50;   // x of time t, px per second, frame and latent geometry
  let g = d.node("img", "input", "Current image", "The head-camera frame the robot sees now.");
  d.label(g, 0, 78, "CURRENT IMAGE");
  d.photo(g, "assets/img/steer/current.png", 0, 88, 180, 101);
  g = d.node("cap", "predictor", "Subtask and Δt", "The caption names the subtask and states Δt in seconds. Δt also sets the frame rate that spaces the frames in time.");
  d.label(g, 0, 250, "SUBTASK AND Δt");
  el("rect", { x: 0, y: 260, width: 180, height: 62, rx: 10, class: "card" }, g);
  el("text", { x: 14, y: 285, class: "quote small" }, g, "“…to the white cart”");
  const capDt = el("tspan", { class: "kv-v" }, el("text", { x: 14, y: 309, class: "kv" }, g, "Δt  "), "");

  g = d.stage("predictor", 232, 30, 556, 350, "Generation tower", ["fixed", "gen"], "The part of Cosmos3-Nano we train. A video model would generate every frame of the clip. This one generates a single latent that stands for four evenly spaced frames.");
  el("text", { x: 256, y: 92, class: "module-sub" }, g, "Cosmos3-Nano");
  for (let x = X0 + 12; x <= X0 + 4 * PX; x += 12) el("line", { x1: x, x2: x, y1: FY + 8, y2: FY + FH - 8, class: "ghost" }, g);
  el("line", { x1: X0 - 22, x2: X0 + 4 * PX + 30, y1: FY + FH + 10, y2: FY + FH + 10, class: "axis" }, g);
  el("path", { d: `M${X0 + 4 * PX + 24} ${FY + FH + 5} l8 5 l-8 5`, class: "axis", fill: "none" }, g);
  const spacing = el("text", { x: 764, y: 68, "text-anchor": "end", class: "data-label" }, g, "");

  g = d.node("fixed", "predictor", "Current frame, fixed latent", "The current image becomes the first latent frame. It is given to the model, not generated.");
  el("rect", { x: X0 - FW / 2, y: FY, width: FW, height: FH, rx: 3, class: "frame now" }, g);
  d.label(g, X0, FY + FH + 28, "t", "middle");
  el("path", { d: `M${X0} ${FY + FH + 36} V${LY - 4}`, class: "tie" }, g);
  el("rect", { x: X0 - LS / 2, y: LY, width: LS, height: LS, rx: 6, class: "latent" }, g);
  d.label(g, X0, LY + LS + 18, "FIXED", "middle");

  const gen = d.node("gen", "future", "Four frames, one generated latent", "Four frames, evenly spaced between now and t + Δt, are packed into one latent frame. It is the only thing the model generates, whatever Δt is.");
  const frames = [1, 2, 3, 4].map(() => el("rect", { x: -FW / 2, y: FY, width: FW, height: FH, rx: 3, class: "frame" }, gen));
  const tie = el("path", { class: "tie" }, gen);
  const endLabel = d.label(gen, 0, FY + FH + 28, "", "middle");
  const latent = el("g", {}, gen);
  el("rect", { x: -LS / 2, y: LY, width: LS, height: LS, rx: 6, class: "latent future" }, latent);
  d.label(latent, 0, LY + LS + 18, "GENERATED", "middle");
  for (const node of [...frames, latent, endLabel]) node.style.transition = "transform .7s var(--ease)";

  g = d.node("out", "future", "Future image", "Decoded from the generated latent: the view at t + Δt. From the same observation, a larger Δt shows more progress.");
  const outLabel = d.label(g, 830, 78, "");
  d.photo(g, "assets/img/steer/cart_dt2.0.png", 830, 88, 170, 96, "future-frame");
  const outImg = $("image", g);

  d.edge("img", "fixed", "input", `M180 138 C 230 138, 240 ${FY + FH / 2}, ${X0 - FW / 2 - 5} ${FY + FH / 2}`);
  d.edge("cap", "fixed", "predictor", `M180 291 C 215 291, 225 ${LY + LS / 2}, ${X0 - LS / 2 - 5} ${LY + LS / 2}`);
  const toOut = d.edge("gen", "out", "future", "M0 0");

  const DTS = ["1", "2", "4"], SHOTS = ["0.8", "2.0", "4.0"];   // the nearest model output on file for each horizon
  let pending = 0, first = true;
  tie.style.transition = "opacity .2s";
  cycle($$("#wm-steps button"), svg, (i) => {
    const dt = Number(DTS[i]), step = dt * PX / 4, xs = [1, 2, 3, 4].map((k) => X0 + k * step), xc = (xs[0] + xs[3]) / 2;
    const cx = Math.max(xc, X0 + LS + 8);                                    // the two latents never overlap
    frames.forEach((f, k) => { f.style.transform = `translateX(${xs[k]}px)`; });
    endLabel.style.transform = `translateX(${Math.max(xs[3], X0 + 46)}px)`;
    endLabel.textContent = `t + ${DTS[i]} s`;
    latent.style.transform = `translateX(${cx}px)`;
    // the ties and the outgoing connector step aside while the frames slide, then redraw in place
    const redraw = () => {
      tie.setAttribute("d", xs.map((x) => `M${x} ${FY + FH + 36} V${LY - 22}`).join("") + `M${xs[0]} ${LY - 22} H${xs[3]} M${xc} ${LY - 22} L${cx} ${LY - 4}`);
      toOut.set(`M${cx + LS / 2 + 4} ${LY + LS / 2} C ${Math.max(cx + 120, 790)} ${LY + LS / 2}, 760 136, 826 136`);
      tie.style.opacity = toOut.g.style.opacity = "";
    };
    clearTimeout(pending);
    if (first || reducedMotion) redraw(); else { tie.style.opacity = toOut.g.style.opacity = "0"; pending = setTimeout(redraw, 620); }
    first = false;
    spacing.textContent = `4 FRAMES · ONE EVERY ${dt / 4} s`;
    capDt.textContent = `${DTS[i]} s`;
    outLabel.textContent = "FUTURE IMAGE";
    outImg.setAttribute("href", `assets/img/steer/cart_dt${SHOTS[i]}.png`);
  }, 1);
})();

/* ------------------------------------------------------------------ planner pre-training: a farther goal, a longer answer */
(function pretraining() {
  const svg = $("#planner-svg"), d = flowDiagram(svg, $("#planner-note"), $("#planner-toggle"));
  let g = d.node("cur", "input", "Current frame", "One frame of a recorded demonstration.");
  d.label(g, 0, 28, "CURRENT FRAME");
  d.photo(g, "assets/img/pretrain/pick_place_0s.jpg", 0, 38, 190, 107);
  g = d.node("ins", "input", "Instruction", "The task description that comes with the demonstration.");
  el("rect", { x: 0, y: 172, width: 190, height: 36, rx: 18, class: "card" }, g);
  el("text", { x: 95, y: 195, "text-anchor": "middle", class: "module-sub" }, g, "instruction");
  g = d.node("fut", "future", "Future frame", "A later frame of the same demonstration, 1 to 4 s ahead. For humanoid data, half of these are replaced by images from the world model.");
  const futLabel = d.label(g, 0, 246, "");
  d.photo(g, "assets/img/pretrain/pick_place_2s.jpg", 0, 256, 190, 107, "future-frame");
  const futImg = $("image", g);

  g = d.module("vlm", "planner", 290, 100, 210, 200, "VLM", "Qwen3-VL-2B · autoregressive", "Reads the current frame, the instruction and the future frame, then generates the actions between the two frames autoregressively, as a sequence of tokens.");

  g = d.node("tok", "planner", "Action tokens", "The actions between the two frames at 10 Hz, compressed by a FAST tokenizer. The farther the future frame, the longer the sequence the VLM has to write.");
  const tokLabel = d.label(g, 590, 158, "");
  el("rect", { x: 590, y: 170, width: 400, height: 34, rx: 7, class: "track" }, g);
  const fill = el("rect", { x: 590, y: 170, width: 400, height: 34, rx: 7, class: "track-fill" }, g);
  [[1, "+1 s"], [2, "+2 s"], [4, "+4 s"]].forEach(([sec, text]) => {
    const x = 590 + sec * 100;
    if (sec < 4) el("line", { x1: x, x2: x, y1: 170, y2: 204, class: "track-tick" }, g);
    d.label(g, x, 224, text, sec < 4 ? "middle" : "end");
  });

  d.edge("cur", "vlm", "input", "M190 91 C 250 91, 236 160, 286 160");
  d.edge("ins", "vlm", "input", "M190 190 C 236 190, 240 200, 286 200");
  d.edge("fut", "vlm", "future", "M190 309 C 250 309, 236 240, 286 240");
  d.edge("vlm", "tok", "planner", "M500 187 H586");
  d.edge("tok", "vlm", "planner", "M790 236 V318 Q790 332 776 332 H409 Q395 332 395 322 V304");
  d.edgeLabel(592, 354, "PREVIOUS TOKENS");

  const HORIZONS = [1, 2, 4];
  cycle($$("#planner-steps button"), svg, (i) => {
    const s = HORIZONS[i], n = s * 10;
    futLabel.textContent = `FUTURE FRAME · +${s} s`;
    futImg.setAttribute("href", `assets/img/pretrain/pick_place_${s}s.jpg`);
    tokLabel.textContent = `ACTION TOKENS · ${n} STEPS`;
    fill.style.width = `${s * 100}px`;
  }, 1);
})();

/* ------------------------------------------------------------------ clips play when visible */
(function clips() {
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    const v = e.target;
    if (e.isIntersecting && !reducedMotion) { v.preload = "auto"; v.play().catch(() => {}); }
    else v.pause();
  }), { threshold: 0.4 });
  $$("video[data-autoplay]").forEach((v) => io.observe(v));
})();

for (const example of $$(".example")) {
  const video = $("video", example);
  const buttons = $$("button[data-time]", example);
  const track = $("ol", example);
  const status = document.createElement("p");
  status.className = "subtask-status";
  track.after(status);
  const starts = buttons.map(button => Number(button.dataset.time));
  const labels = buttons.map(button => button.textContent);
  const fills = buttons.map((button, index) => {
    button.title = labels[index];
    button.setAttribute("aria-label", labels[index]);
    button.textContent = "";
    const fill = document.createElement("span");
    fill.className = "segment-fill";
    button.append(fill);
    const label = document.createElement("span");
    label.className = "segment-number";
    label.textContent = button.dataset.shortLabel || String(index + 1);
    button.append(label);
    button.addEventListener("click", () => {
      video.currentTime = starts[index];
      highlight();
      video.play().catch(() => {});
    });
    return fill;
  });
  function highlight() {
    const time = video.currentTime;
    const active = Math.max(0, starts.findLastIndex(start => start <= time));
    buttons.forEach((button, index) => {
      const end = starts[index + 1] ?? video.duration;
      button.setAttribute("aria-current", String(index === active));
      if (!Number.isFinite(end)) return;
      const duration = end - starts[index];
      button.parentElement.style.flexGrow = duration;
      fills[index].style.transform = `scaleX(${Math.max(0, Math.min(1, (time - starts[index]) / duration))})`;
    });
    status.textContent = `${active + 1} / ${buttons.length} · ${labels[active]}`;
  }
  for (const event of ["timeupdate", "loadedmetadata", "seeked", "ended"]) {
    video.addEventListener(event, highlight);
  }
  highlight();
}

/* Contents: a small button that opens a list, so it takes no room on the page. */
(function contentsMenu() {
  const menu = $(".toc details");
  menu.open = false;
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) menu.open = false; });
  document.addEventListener("pointerdown", (e) => { if (menu.open && !e.target.closest(".toc")) menu.open = false; });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") menu.open = false; });
})();

for (const figure of $$(".goal-comparison")) {
  const toggle = $(".flow-toggle", figure);
  function setPaused(paused) {
    figure.classList.toggle("paused", paused);
    toggle.textContent = paused ? "Play flow" : "Pause flow";
    toggle.setAttribute("aria-pressed", String(paused));
  }
  setPaused(reducedMotion);
  toggle.addEventListener("click", () => setPaused(!figure.classList.contains("paused")));
}



/* Goal grid: pointing at a prediction lights up its subtask row and its Δt column. */
(function goalGrid() {
  const grid = $(".goal-grid");
  const imgs = $$("img", grid), heads = $$(":scope > b", grid), prompts = $$(".goal-prompt", grid);
  function focus(row, col) {
    const any = row !== null || col !== null;
    grid.classList.toggle("has-focus", any);
    imgs.forEach((img, k) => {
      const r = Math.floor(k / 3), c = k % 3;
      img.classList.toggle("on", any && (row === null || r === row) && (col === null || c === col));
    });
    heads.forEach((h, c) => h.classList.toggle("on", c === col));
    prompts.forEach((p, r) => p.classList.toggle("on", r === row));
  }
  const bind = (node, row, col) => {
    node.addEventListener("pointerenter", () => focus(row, col));
    node.addEventListener("pointerleave", () => focus(null, null));
  };
  imgs.forEach((img, k) => bind(img, Math.floor(k / 3), k % 3));
  heads.forEach((h, c) => bind(h, null, c));
  prompts.forEach((p, r) => bind(p, r, null));
})();

/* Contents: mark the section being read. */
(function contentsSpy() {
  const links = new Map($$(".toc a").map((a) => [a.getAttribute("href").slice(1), a]));
  const seen = new Set();
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) e.isIntersecting ? seen.add(e.target.id) : seen.delete(e.target.id);
    const current = [...links.keys()].find((id) => seen.has(id));
    for (const [id, a] of links) id === current ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current");
  }, { rootMargin: "-20% 0px -60% 0px" });
  for (const id of links.keys()) { const node = document.getElementById(id); if (node) io.observe(node); }
})();
