/* Values from the paper's experiments tables. Radar axes follow the printed figure clockwise.
   Both charts share one focus: pointing at a method's hexagon, one of its bars, or its legend
   entry isolates that method in both charts and prints its values on the marks. */
(() => {
  const methods = [
    {name:["Ψ","0",""], plain:"Ψ0", color:"#F3C1C6", radar:[40,50,0,50,16.7,0], bars:[92,73.3,60,40,80,68.7,45,0]},
    {name:["GR00T N1.7"], plain:"GR00T N1.7", color:"#E79AA5", radar:[80,70,66.7,50,50,50], bars:[82,73.3,66,54,62,67,52.5,11.1]},
    {name:["DiT4DiT"], plain:"DiT4DiT", color:"#F7D9A8", radar:[50,30,50,16.7,50,33.3], bars:[64,60,40,60,56,55.7,40,0]},
    {name:["Cosmos3"], plain:"Cosmos3", color:"#E8B872", radar:[40,20,50,33.3,16.7,33.3], bars:[72,86.7,72,56,80,72.2,70,0]},
    {name:["Ψ","0.1"," (ours)"], plain:"Ψ0.1 (ours)", color:"#20A39E", radar:[90,70,83.3,83.3,66.7,83.3], bars:[88,96.7,78,86,80,84.8,90,66.7]}
  ];
  const OURS = methods.length - 1;
  const axes = [
    ["Tabletop","In-domain"],["Whole-body","In-domain"],["Tabletop","Novel object"],
    ["Whole-body","Novel object"],["Tabletop","Novel container"],["Whole-body","Novel layout"]
  ];
  const tasks = ["Collect fruits and drinks","Load and push the cart","Clean the table","Serve food","Collect laundry","Five-task average","Sequential transitions","Early transition, T2 → T5"];
  const short = ["T1","T2","T3","T4","T5","Average","Sequential","Early"];

  /* ---------------------------------------------------------------- shared focus */
  let hover = null, pinned = null;
  const listeners = [];
  const focused = () => hover ?? pinned;
  function refresh() { const f = focused(); for (const fn of listeners) fn(f); }
  function setHover(i) { if (hover !== i) { hover = i; refresh(); } }
  function togglePin(i) { pinned = pinned === i ? null : i; refresh(); }
  // Hexagons and bars: with a mouse, focus follows the pointer only; a tap (no hover on touch screens) holds it.
  // Legend buttons always toggle, and show it. A held method lets go on a click anywhere else, or on Escape.
  let lastPointer = "mouse";
  document.addEventListener("pointerdown", (e) => { lastPointer = e.pointerType || "mouse"; }, true);
  const tapPin = (i) => { if (lastPointer !== "mouse") togglePin(i); };
  document.addEventListener("click", (e) => {
    if (pinned !== null && !e.target.closest(".plot-legend, .trace-hits, .bar-hit")) { pinned = null; refresh(); }
  });

  function nameNode(m) {
    const span = document.createElement("span");
    span.className = "series-name";
    span.append(m.name[0]);
    if (m.name[1] !== undefined) {
      const sub = document.createElement("sub");
      sub.textContent = m.name[1];
      span.append(sub, m.name[2] || "");
    }
    return span;
  }
  function legend(figure) {
    const box = figure.querySelector(".plot-legend");
    const items = methods.map((m, i) => {
      const item = document.createElement("button");
      item.type = "button";
      item.style.setProperty("--series", m.color);
      item.setAttribute("aria-pressed", "false");
      item.append(nameNode(m));
      item.addEventListener("pointerenter", () => setHover(i));
      item.addEventListener("pointerleave", () => setHover(null));
      item.addEventListener("focus", () => setHover(i));
      item.addEventListener("blur", () => setHover(null));
      item.addEventListener("click", () => togglePin(i));
      box.append(item);
      return item;
    });
    listeners.push((f) => items.forEach((item, i) => {
      item.setAttribute("aria-pressed", String(pinned === i));
      item.classList.toggle("is-focus", f === i);
      item.classList.toggle("is-dim", f !== null && f !== i);
    }));
  }
  const fmt = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1));

  /* ---------------------------------------------------------------- radar */
  const radar = document.querySelector("#pnp-result");
  const svg = radar.querySelector("svg");
  svg.setAttribute("viewBox", "0 0 720 440");
  const CX = 360, CY = 222, K = 1.55;
  const dir = (axis) => { const a = (axis * 60 - 60) * Math.PI / 180; return [Math.cos(a), Math.sin(a)]; };
  const point = (axis, value) => { const [dx, dy] = dir(axis); return [CX + value * K * dx, CY + value * K * dy]; };
  const vertices = (values) => values.map((v, i) => point(i, v).map((n) => n.toFixed(1)).join(",")).join(" ");
  const area = (values) => values.reduce((sum, v, i) => sum + v * values[(i + 1) % values.length], 0);

  const grid = el("g", { class: "plot-grid" }, svg);
  for (const level of [20, 40, 60, 80, 100]) {
    el("polygon", { points: vertices(axes.map(() => level)), class: level === 100 ? "ring outer" : "ring" }, grid);
    // Scale sits on the flat top edge, between two axes, clear of the axis labels.
    el("text", { x: CX, y: CY - level * K * Math.cos(Math.PI / 6) + 3.5, "text-anchor": "middle", class: "plot-scale halo" }, grid, String(level));
  }
  axes.forEach(([family, setting], i) => {
    const [x, y] = point(i, 100);
    el("line", { x1: CX, y1: CY, x2: x, y2: y, class: "spoke" }, grid);
    const [dx, dy] = dir(i);
    const anchor = Math.abs(dx) < 0.2 ? "middle" : dx > 0 ? "start" : "end";
    const tx = CX + 100 * K * dx + dx * 16, ty = CY + 100 * K * dy + dy * 22 + (dy > 0.2 ? 6 : dy < -0.2 ? -12 : -4);
    const text = el("text", { x: tx, y: ty, "text-anchor": anchor, class: "plot-axis strong" }, svg, family);
    // setting colours follow the paper's radar: in-domain green, novel object blue, novel container / layout purple
    const tone = setting === "In-domain" ? "#5F8A2E" : setting === "Novel object" ? "#4A78B8" : "#7B5BB8";
    el("tspan", { x: tx, dy: 16, class: "plot-axis-sub", style: `fill:${tone}` }, text, setting);
  });

  // Visible traces (no pointer events), then hit shapes on top.
  const traces = methods.map((m, mi) => {
    const g = el("g", { class: "trace", style: `--series:${m.color}` }, svg);
    el("polygon", { points: vertices(m.radar), class: "trace-shape" }, g);
    m.radar.forEach((v, i) => { const [cx, cy] = point(i, v); el("circle", { cx, cy, r: 4, class: "trace-dot" }, g); });
    const labels = el("g", { class: "trace-values" }, g);
    m.radar.forEach((v, i) => {
      const [dx, dy] = dir(i);
      const [px, py] = point(i, v);
      // Push the label outward along the axis; at very high values tuck it inside instead.
      const out = v > 86 ? -17 : 15;
      el("text", { x: px + dx * out, y: py + dy * out + 4, "text-anchor": "middle", class: "plot-value halo" }, labels, fmt(v));
    });
    if (mi === OURS) g.classList.add("is-ours");
    return g;
  });
  const hits = el("g", { class: "trace-hits" }, svg);
  const order = methods.map((m, i) => i).sort((a, b) => area(methods[b].radar) - area(methods[a].radar));
  const bindHit = (node, i) => {
    node.addEventListener("pointerenter", () => setHover(i));
    node.addEventListener("pointerleave", () => setHover(null));
    node.addEventListener("click", () => tapPin(i));
  };
  // Largest hexagon at the bottom, so every method keeps a reachable interior…
  for (const i of order) bindHit(el("polygon", { points: vertices(methods[i].radar), class: "hit-fill" }, hits), i);
  // …and every outline is a generous target of its own.
  for (const i of order) bindHit(el("polygon", { points: vertices(methods[i].radar), class: "hit-edge" }, hits), i);
  legend(radar);
  listeners.push((f) => {
    svg.classList.toggle("has-focus", f !== null);
    traces.forEach((g, i) => { g.classList.toggle("is-focus", f === i); g.classList.toggle("is-dim", f !== null && f !== i); });
    if (f !== null) svg.insertBefore(traces[f], hits);   // focused hexagon paints above the others
  });
  svg.setAttribute("aria-label", "Pick-and-place success rate by method and test setting. " +
    methods.map((m) => m.plain + ": " + m.radar.map((v, i) => axes[i].join(" ") + " " + fmt(v) + "%").join(", ")).join(". "));
  svg.setAttribute("role", "img");

  /* ---------------------------------------------------------------- bars */
  const long = document.querySelector("#long-result");
  const bars = long.querySelector("svg");
  bars.setAttribute("viewBox", "0 0 820 300");
  legend(long);
  const tip = document.createElement("div");
  tip.className = "result-tip";
  tip.hidden = true;
  document.body.append(tip);

  const BOTTOM = 238, S = 1.9, BW = 13, GAP = 2, LEFT = 44, RIGHT = 812;
  const centers = [94, 186, 278, 370, 462, 560, 668, 760];
  for (const v of [0, 20, 40, 60, 80, 100]) {
    const y = BOTTOM - v * S;
    el("line", { x1: LEFT, x2: RIGHT, y1: y, y2: y, class: v ? "gridline" : "baseline" }, bars);
    el("text", { x: LEFT - 8, y: y + 4, "text-anchor": "end", class: "plot-scale" }, bars, v + "%");
  }
  el("line", { x1: 614, x2: 614, y1: BOTTOM - 100 * S - 8, y2: BOTTOM + 30, class: "divider" }, bars);
  el("text", { x: 327, y: 22, "text-anchor": "middle", class: "plot-axis strong" }, bars, "Task progress");
  el("text", { x: 714, y: 22, "text-anchor": "middle", class: "plot-axis strong" }, bars, "Transition success");

  const marks = [];
  centers.forEach((center, i) => {
    el("text", { x: center, y: BOTTOM + 22, "text-anchor": "middle", class: "plot-axis" }, bars, short[i]);
    methods.forEach((m, j) => {
      const v = m.bars[i], h = Math.max(v * S, 2);
      const x = center - (methods.length * (BW + GAP) - GAP) / 2 + j * (BW + GAP), top = BOTTOM - h, r = Math.min(3, h);
      const metric = i < 6 ? "task progress" : "transition success";
      const g = el("g", { class: "bar", style: `--series:${m.color}`, role: "img", "aria-label": `${tasks[i]}, ${m.plain}: ${fmt(v)}% ${metric}` }, bars);
      el("path", { d: `M${x},${BOTTOM}V${top + r}q0,${-r} ${r},${-r}h${BW - 2 * r}q${r},0 ${r},${r}V${BOTTOM}z`, class: "bar-ink" }, g);
      el("text", { x: x + BW / 2, y: top - 6, "text-anchor": "middle", class: "plot-value halo" }, g, fmt(v));
      // The whole column slot is the hit target, not only the painted bar.
      const hit = el("rect", { x: x - GAP / 2, y: BOTTOM - 100 * S, width: BW + GAP, height: 100 * S + 4, class: "bar-hit" }, g);
      hit.addEventListener("pointerenter", () => {
        setHover(j);
        g.classList.add("is-hot");
        showTip(g.querySelector(".bar-ink"), m, short[i] === tasks[i] ? tasks[i] : (i < 5 ? short[i] + " · " : "") + tasks[i], fmt(v) + "%", metric);
      });
      hit.addEventListener("pointerleave", () => { setHover(null); g.classList.remove("is-hot"); tip.hidden = true; });
      hit.addEventListener("click", () => tapPin(j));
      marks.push({ g, j });
    });
  });
  listeners.push((f) => {
    bars.classList.toggle("has-focus", f !== null);
    for (const { g, j } of marks) { g.classList.toggle("is-focus", f === j); g.classList.toggle("is-dim", f !== null && f !== j); }
  });

  function showTip(anchor, m, heading, value, metric) {
    tip.replaceChildren();
    const head = document.createElement("small");
    head.textContent = heading;
    const strong = document.createElement("strong");
    strong.textContent = value;
    const unit = document.createElement("span");
    unit.textContent = " " + metric;
    strong.append(unit);
    const who = document.createElement("em");
    who.style.setProperty("--series", m.color);
    who.append(nameNode(m));
    tip.append(head, strong, who);
    tip.hidden = false;
    const r = anchor.getBoundingClientRect();
    // Beside the bar, so it never covers the value printed above it or the legend.
    const right = r.right + 14, left = r.left - tip.offsetWidth - 14;
    tip.style.left = (right + tip.offsetWidth < innerWidth - 6 ? right : Math.max(6, left)) + "px";
    tip.style.top = Math.max(6, Math.min(innerHeight - tip.offsetHeight - 6, r.top + 4)) + "px";
  }
  window.addEventListener("scroll", () => { tip.hidden = true; }, { capture: true, passive: true });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { pinned = null; hover = null; tip.hidden = true; refresh(); } });
  refresh();
})();
