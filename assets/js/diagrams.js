/* Method figures. Each figure is laid out in HTML and CSS like a panel of the paper's figures; this file draws the
   connectors between its boxes in SVG, measured from where the boxes actually sit, moves one dot along each
   connector, and lets the reader point at a part to keep it and its neighbours while the rest recedes. */
"use strict";
(function () {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NS = "http://www.w3.org/2000/svg";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const mk = (tag, attrs, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const cssVar = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const TONE = { input: "#8b9196", predictor: cssVar("--predictor"), planner: cssVar("--planner"), controller: cssVar("--controller"), future: cssVar("--future") };

  // Token rows: <span class="sq" data-n="8"> becomes eight small squares.
  for (const row of $$(".dgm .sq[data-n]")) for (let i = 0; i < Number(row.dataset.n); i++) row.append(document.createElement("i"));

  /* A point on one side of an element, in the figure's coordinates. side: l r t b, optionally ":fraction". */
  function anchor(box, el, side) {
    const b = box.getBoundingClientRect(), r = el.getBoundingClientRect();
    const [s, f] = side.split(":"), k = f === undefined ? 0.5 : Number(f);
    const x0 = r.left - b.left, y0 = r.top - b.top;
    if (s === "l") return { x: x0, y: y0 + r.height * k, s };
    if (s === "r") return { x: x0 + r.width, y: y0 + r.height * k, s };
    if (s === "t") return { x: x0 + r.width * k, y: y0, s };
    return { x: x0 + r.width * k, y: y0 + r.height, s };
  }
  const horizontal = (s) => s === "l" || s === "r";
  function route(a, b) {
    const gap = 3;                                                         // leave room for the arrowhead
    if (horizontal(a.s) && horizontal(b.s)) {
      const ex = b.x + (b.s === "l" ? -gap : gap), dx = Math.max(18, Math.abs(ex - a.x) / 2) * (b.s === "l" ? 1 : -1);
      return `M${a.x} ${a.y}C${a.x + dx} ${a.y} ${ex - dx} ${b.y} ${ex} ${b.y}`;
    }
    if (!horizontal(a.s) && !horizontal(b.s)) {
      const ey = b.y + (b.s === "t" ? -gap : gap), dy = Math.max(14, Math.abs(ey - a.y) / 2) * (b.s === "t" ? 1 : -1);
      return `M${a.x} ${a.y}C${a.x} ${a.y + dy} ${b.x} ${ey - dy} ${b.x} ${ey}`;
    }
    const r = 10;                                                          // one elbow with a rounded corner
    if (horizontal(a.s)) {
      const ey = b.y + (b.s === "t" ? -gap : gap), sx = Math.sign(b.x - a.x) || 1, sy = Math.sign(ey - a.y) || 1;
      return `M${a.x} ${a.y}H${b.x - sx * r}Q${b.x} ${a.y} ${b.x} ${a.y + sy * r}V${ey}`;
    }
    const ex = b.x + (b.s === "l" ? -gap : gap), sx = Math.sign(ex - a.x) || 1, sy = Math.sign(b.y - a.y) || 1;
    return `M${a.x} ${a.y}V${b.y - sy * r}Q${a.x} ${b.y} ${a.x + sx * r} ${b.y}H${ex}`;
  }

  /* wires: [{ a, b, tone, from, to, dash, d(A, B, box) }]; a and b are "anchorName side". */
  function diagram(fig, wires) {
    const box = $(".dgm", fig), note = $(".part-note", fig), toggle = $(".fig-toggle", fig);
    const idle = note ? note.innerHTML : "";
    const svg = mk("svg", { class: "wires", "aria-hidden": "true" });
    box.prepend(svg);
    const defs = mk("defs", {}, svg);
    for (const [name, color] of Object.entries(TONE)) {
      const m = mk("marker", { id: `${fig.id}-ah-${name}`, viewBox: "0 0 10 10", refX: "8", refY: "5", markerWidth: "7", markerHeight: "7", orient: "auto-start-reverse", markerUnits: "userSpaceOnUse" }, defs);
      m.setAttribute("markerWidth", "9"); m.setAttribute("markerHeight", "9");
      mk("path", { d: "M1,1.5 L9,5 L1,8.5 z", fill: color }, m);
    }
    const find = (name) => box.querySelector(`[data-a="${name}"]`) || box.querySelector(`[data-node="${name}"]`);
    const built = wires.map((w, i) => {
      const g = mk("g", { class: "wire" + (w.dash ? " dash" : ""), style: `--c:${TONE[w.tone || "input"]}` }, svg);
      const line = mk("path", { class: "wire-line", "marker-end": `url(#${fig.id}-ah-${w.tone || "input"})` }, g);
      const dot = mk("circle", { class: "wire-dot", r: 4 }, g);
      if (w.label) w.text = mk("text", { class: "wire-label", "text-anchor": "middle" }, g);
      return { ...w, g, line, dot, len: 0, phase: (i * 0.37) % 1 };
    });
    function layout() {
      for (const w of built) {
        const [an, as] = (typeof w.a === "function" ? w.a() : w.a).split(" "), [bn, bs] = (typeof w.b === "function" ? w.b() : w.b).split(" ");
        const ea = find(an), eb = find(bn);
        if (!ea || !eb) continue;
        const A = anchor(box, ea, as), B = anchor(box, eb, bs);
        w.line.setAttribute("d", w.d ? w.d(A, B, box) : route(A, B));
        w.len = w.line.getTotalLength();
        if (w.text) {
          const p = w.line.getPointAtLength(w.len * (w.at ?? 0.5));
          w.text.setAttribute("x", p.x + (w.dx || 0)); w.text.setAttribute("y", p.y + (w.dy ?? -7)); w.text.textContent = w.label;
        }
      }
    }
    new ResizeObserver(layout).observe(box);
    for (const img of $$("img", box)) if (!img.complete) img.addEventListener("load", layout);
    document.fonts?.ready.then(layout);

    // focus: a part keeps itself and every part it is wired to; a panel keeps all of its parts
    let pinned = null;
    const nodes = $$("[data-node]", box), groups = $$("[data-group]", box);
    function apply(t) {
      t = t ?? pinned;
      const on = new Set(t ? t.keys : []), hot = new Set();
      if (t) for (const w of built) if (t.keys.includes(w.from) || t.keys.includes(w.to)) { hot.add(w); on.add(w.from); on.add(w.to); }
      box.classList.toggle("has-focus", !!t);
      for (const n of nodes) n.classList.toggle("on", on.has(n.dataset.node));
      for (const w of built) w.g.classList.toggle("on", hot.has(w));
      for (const g of groups) g.classList.toggle("on", !!t && g.dataset.group.split(" ").some((k) => t.keys.includes(k)));
      if (!note) return;
      note.classList.toggle("on", !!t);
      if (!t) { note.innerHTML = idle; return; }
      note.innerHTML = `<b>${t.title}</b> ${t.text}`;
    }
    function bind(el, t) {
      if (!t.title) return;
      el.addEventListener("pointerenter", () => apply(t));
      el.addEventListener("pointerleave", () => apply(null));
      el.addEventListener("click", (e) => { e.stopPropagation(); pinned = pinned && pinned.title === t.title ? null : t; apply(t); });
    }
    for (const n of nodes) bind(n, { keys: [n.dataset.node], title: n.dataset.title, text: n.dataset.note });
    for (const g of groups) bind(g, { keys: g.dataset.group.split(" "), title: g.dataset.title, text: g.dataset.note });

    // one dot per connector, at a steady speed
    let running = !reduce, visible = false, last = 0, clock = 0;
    const tickers = [];
    function frame(now) {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      if (running && visible) {
        clock += dt;
        for (const w of built) {
          if (!w.len) continue;
          const period = Math.max(1.1, w.len / 95), u = (clock / period + w.phase) % 1, p = w.line.getPointAtLength(u * w.len);
          w.dot.setAttribute("cx", p.x); w.dot.setAttribute("cy", p.y);
          w.dot.style.opacity = u < 0.08 ? u / 0.08 : u > 0.92 ? (1 - u) / 0.08 : 1;
        }
        for (const t of tickers) t(clock);
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; last = 0; }).observe(box);
    const sync = () => {
      fig.classList.toggle("paused", !running);
      if (toggle) { toggle.textContent = running ? "Pause flow" : "Play flow"; toggle.setAttribute("aria-pressed", String(!running)); }
    };
    toggle?.addEventListener("click", () => { running = !running; sync(); });
    sync();
    layout();
    return { layout, tick: (fn) => tickers.push(fn), running: () => running && visible };
  }

  /* Option buttons that step through their choices on their own until the reader picks one. */
  function stepper(buttons, api, show, start = 0, every = 2.8) {
    let index = start, held = false, next = every;
    const set = (i) => { index = i; buttons.forEach((b, j) => b.setAttribute("aria-pressed", String(j === i))); show(i); api.layout(); };
    buttons.forEach((b, i) => {
      for (const type of ["pointerenter", "focus", "click"]) b.addEventListener(type, () => { held = true; set(i); });
    });
    api.tick((t) => { if (!held && !reduce && t >= next) { next = t + every; set((index + 1) % buttons.length); } });
    set(start);
  }

  /* ------------------------------------------------------------------ overview */
  {
    const fig = $("#fig-ov");
    diagram(fig, [
      { a: "instr r", b: "wm l:0.35", from: "instr", to: "wm" },
      { a: "obs r", b: "wm l:0.7", from: "obs", to: "wm" },
      { a: "dt b", b: "wm t:0.3", tone: "predictor", from: "dt", to: "wm" },
      { a: "prompt b", b: "wm t:0.68", tone: "predictor", from: "prompt", to: "wm" },
      { a: "wm b", b: "fut t", tone: "future", from: "wm", to: "fut" },
      { a: "fut r", b: "vlm l:0.7", tone: "future", from: "fut", to: "vlm" },
      { a: "instr t:0.5", b: "vlm t:0.3", dash: true, from: "instr", to: "vlm", label: "Iₜ , L", at: 0.5,
        d: (A, B) => `M${A.x} ${A.y}V22Q${A.x} 12 ${A.x + 10} 12H${B.x - 10}Q${B.x} 12 ${B.x} 22V${B.y - 3}` },
      { a: "vlm b", b: "feat t", tone: "planner", from: "vlm", to: "feat" },
      { a: "feat b", b: "ae t:0.2", tone: "planner", from: "feat", to: "ae", d: (A, B) => `M${A.x} ${A.y}V${B.y - 3}` },
      { a: "state b", b: "ae t:0.5", from: "state", to: "ae", d: (A, B) => `M${A.x} ${A.y}V${B.y - 3}` },
      { a: "noise b", b: "ae t:0.8", from: "noise", to: "ae", d: (A, B) => `M${A.x} ${A.y}V${B.y - 3}` },
      { a: "ae b", b: "tok t", tone: "controller", from: "ae", to: "tok" },
      { a: "tok r", b: "sonic l", tone: "controller", from: "tok", to: "sonic" },
      { a: "sonic b", b: "robot t", tone: "controller", from: "sonic", to: "robot" },
      { a: "robot b", b: "obs b", from: "robot", to: "obs", label: "new observation", at: 0.5,
        d: (A, B, box) => { const y = box.clientHeight - 12; return `M${A.x} ${A.y}V${y - 10}Q${A.x} ${y} ${A.x - 10} ${y}H${B.x + 10}Q${B.x} ${y} ${B.x} ${y - 10}V${B.y + 3}`; } },
    ]);
  }

  /* ------------------------------------------------------------------ subtask prediction */
  {
    const fig = $("#fig-sp");
    let active = 0;
    const frames = $$(".sp-f", fig), out = $("[data-node=spout] span", fig);
    const replies = ["continue", "switch → “Put down the cup”", "continue", "switch → “Walk towards the cart”"];
    const api = diagram(fig, [
      { a: "spin r", b: "sp l", from: "spin", to: "sp" },
      { a: () => `f${active} t`, b: "spin b", from: "frames", to: "spin", d: (A, B) => `M${A.x} ${A.y}C${A.x} ${A.y - 30} ${B.x} ${B.y + 30} ${B.x} ${B.y + 3}` },
      { a: "sp r", b: "spout l", tone: "predictor", from: "sp", to: "spout" },
    ]);
    const show = (i) => {
      active = i;
      frames.forEach((f, j) => f.classList.toggle("now", j === i));
      out.textContent = replies[i];
      out.parentElement.classList.toggle("sw", i % 2 === 1);
      api.layout();
    };
    frames.forEach((f, i) => f.addEventListener("pointerenter", () => show(i)));
    let next = 0;
    api.tick((t) => { if (t >= next) { next = t + 2.2; show((active + 1) % frames.length); } });
    show(0);
  }

})();
