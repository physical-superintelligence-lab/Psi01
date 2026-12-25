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
  const inView = new WeakSet();
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    const v = e.target;
    if (e.isIntersecting && !reducedMotion) { inView.add(v); v.preload = "auto"; v.play().catch(() => {}); }
    else { inView.delete(v); v.pause(); }
  }), { threshold: 0.4 });
  $$("video[data-autoplay]").forEach((v) => io.observe(v));

  /* Clips with data-hold="s": at the end, hold the last frame for s seconds (0: none), then play again from the start.
     The clips of one row wait for each other and restart together, so a comparison stays in step. */
  for (const row of $$(".clips")) {
    const vids = $$("video[data-hold]", row);
    if (!vids.length) continue;
    let timer = 0;
    const restart = () => {
      timer = 0;
      for (const v of vids) { v.currentTime = 0; if (inView.has(v)) v.play().catch(() => {}); }
    };
    for (const v of vids) {
      v.loop = false;
      v.addEventListener("ended", () => {
        if (!timer && vids.every((x) => x.ended || x.error)) timer = setTimeout(restart, 1000 * (parseFloat(v.dataset.hold) || 0));
      });
      v.addEventListener("play", () => { clearTimeout(timer); timer = 0; });   // scrolled back in during the hold: it has already restarted
    }
  }
})();

/* Subtask examples: the active subtask is captioned inside the clip, above a chapter bar that also seeks. */
for (const example of $$(".example")) {
  const video = $("video", example);
  const buttons = $$("button[data-time]", example);
  const fills = buttons.map((b) => $("i", b));
  // subtask colours of the paper's Figure 1: slate, teal, purple, then amber and blue
  const TONES = ["#5A6A8E", "#0C8474", "#8A6CC9", "#C27A2C", "#3F7FC4"];
  buttons.forEach((b, i) => b.style.setProperty("--seg", TONES[i % TONES.length]));
  const starts = buttons.map((b) => Number(b.dataset.time));
  const labels = buttons.map((b) => b.getAttribute("aria-label"));
  const k = $(".ex-k", example), label = $(".ex-label", example);
  let shown = -1, raf = 0;
  function update() {
    const time = video.currentTime, end = (i) => starts[i + 1] ?? video.duration;
    const active = Math.max(0, starts.findLastIndex((s) => s <= time));
    buttons.forEach((b, i) => {
      if (Number.isFinite(end(i))) b.parentElement.style.flexGrow = end(i) - starts[i];
      fills[i].style.transform = `scaleX(${Math.max(0, Math.min(1, (time - starts[i]) / ((end(i) - starts[i]) || 1)))})`;
      b.setAttribute("aria-current", String(i === active));
    });
    if (active !== shown) {
      shown = active;
      k.textContent = `Subtask ${active + 1} / ${buttons.length}`;
      k.style.setProperty("--seg", TONES[active % TONES.length]);
      label.textContent = labels[active];
      label.animate?.([{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "ease-out" });
    }
  }
  const loop = () => { update(); raf = requestAnimationFrame(loop); };
  video.addEventListener("play", () => { cancelAnimationFrame(raf); loop(); });
  video.addEventListener("pause", () => cancelAnimationFrame(raf));
  for (const e of ["loadedmetadata", "seeked"]) video.addEventListener(e, update);
  buttons.forEach((b, i) => b.addEventListener("click", (e) => { e.stopPropagation(); video.currentTime = starts[i] + 0.01; video.play().catch(() => {}); }));
  video.addEventListener("click", () => (video.paused ? video.play().catch(() => {}) : video.pause()));
  update();
}

/* Contents: a small button that opens a list, so it takes no room on the page. */
(function contentsMenu() {
  const menu = $(".toc details");
  menu.open = false;
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) menu.open = false; });
  document.addEventListener("pointerdown", (e) => { if (menu.open && !e.target.closest(".toc")) menu.open = false; });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") menu.open = false; });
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

/* Subtask annotations: the hovered step is spelled out under the list. */
(function annotations() {
  const note = $(".ann-note");
  if (!note) return;
  const idle = note.textContent;
  for (const li of $$(".ann-bar li")) {
    li.addEventListener("pointerenter", () => { note.innerHTML = `<b>${li.querySelector("span").textContent}</b> · ${li.dataset.t}`; });
    li.addEventListener("pointerleave", () => { note.textContent = idle; });
  }
})();
