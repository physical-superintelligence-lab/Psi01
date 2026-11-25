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
  const SPEED = 1;   // the clip plays at original speed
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
