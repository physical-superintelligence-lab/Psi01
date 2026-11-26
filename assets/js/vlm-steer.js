/* Results: does the pre-trained VLM read the future image? One current view, two future images (left object first /
   right object first); each VLM's decoded wrist motion is drawn on the current view. The paths are the paper's
   (assets/js/vlm-steer-data.js). Left alone, the figure shows the left goal, the right goal, then both, and moves on to
   the next scene; pointing at a future image previews it, clicking pins it, clicking a scene opens it. */
"use strict";
(function () {
  const fig = document.getElementById("vlm-steer"), DATA = window.VLM_STEER;
  if (!fig || !DATA) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NS = "http://www.w3.org/2000/svg", W = 320, H = 175, IMG = "assets/img/vlmsteer/";
  const MODELS = [
    ["psi0_ego390k", "Ψ<sub>0</sub> VLM"],
    ["c30_egodex130k", "Fixed-length VLM"],
    ["ours_humanoid100k", "Ours <span>variable-length</span>"],
  ];
  const COND = { LL: { side: "L", key: "left", img: "goalL" }, RR: { side: "R", key: "right", img: "goalR" } };
  const MODES = ["LL", "RR", "both"];
  const mk = (tag, attrs, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const el = (tag, cls, html, parent) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    if (parent) parent.appendChild(n);
    return n;
  };
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  // ---- scaffold
  const strip = fig.querySelector(".vs-scenes"), goalsBox = fig.querySelector(".vs-goals"), panelsBox = fig.querySelector(".vs-panels");
  const thumbs = DATA.map((s, i) => {
    const b = el("button", "vs-scene", `<img src="${IMG}${s.id}_cur.jpg" alt="">`, strip);
    b.type = "button"; b.setAttribute("aria-label", `Scene ${i + 1}: ${s.left} and ${s.right}`);
    b.addEventListener("click", () => { auto = false; go(i, pinned || "both"); });
    return b;
  });
  const goals = {};
  for (const c of ["LL", "RR"]) {
    const b = el("button", `vs-goal ${c}`, `<img alt=""><span class="vs-goal-lab"></span>`, goalsBox);
    b.type = "button";
    b.addEventListener("pointerenter", () => { hover = c; render(false); });
    b.addEventListener("pointerleave", () => { hover = null; render(false); });
    b.addEventListener("click", () => { auto = false; pinned = pinned === c ? null : c; mode = pinned || "both"; render(true); });
    goals[c] = b;
  }
  const panels = MODELS.map(([key, name]) => {
    const f = el("figure", `vs-panel${key.startsWith("ours") ? " ours" : ""}`, null, panelsBox);
    el("figcaption", null, name, f);
    const view = el("div", "vs-view", null, f);
    const svg = mk("svg", { viewBox: `0 0 ${W} ${H}`, role: "img" }, view);
    const img = mk("image", { width: W, height: H, preserveAspectRatio: "xMidYMid slice" }, svg);
    const g = mk("g", { class: "vs-arrows" }, svg);
    const badges = { LL: el("span", "vs-badge L", null, view), RR: el("span", "vs-badge R", null, view) };
    return { key, svg, img, g, badges };
  });

  // ---- arrows: the paper's path, a white halo under it, an open two-stroke head at the tip
  function arrow(g, uv, c, animate) {
    const pts = uv.map(([u, v]) => [u * W, v * H]);
    const d = "M" + pts.map((p) => p.map((x) => x.toFixed(1)).join(" ")).join("L");
    const tip = pts[pts.length - 1];
    // a point ~8 units back along the path gives the head's direction
    let back = pts[0], run = 0;
    for (let i = pts.length - 1; i > 0; i--) {
      run += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      back = pts[i - 1];
      if (run >= 8) break;
    }
    let ux = tip[0] - back[0], uy = tip[1] - back[1];
    const n = Math.hypot(ux, uy) || 1; ux /= n; uy /= n;
    const hl = 9, a = (30 * Math.PI) / 180, rot = (s) => [ux * Math.cos(s * a) - uy * Math.sin(s * a), ux * Math.sin(s * a) + uy * Math.cos(s * a)];
    const [l, r] = [rot(1), rot(-1)];
    const head = `M${(tip[0] - hl * l[0]).toFixed(1)} ${(tip[1] - hl * l[1]).toFixed(1)}L${tip[0].toFixed(1)} ${tip[1].toFixed(1)}L${(tip[0] - hl * r[0]).toFixed(1)} ${(tip[1] - hl * r[1]).toFixed(1)}`;
    const grp = mk("g", { class: `vs-arrow ${c}${animate && !reduce ? " anim" : ""}` }, g);
    for (const cls of ["halo", "line"]) {
      const p = mk("path", { d, class: `${cls} body` }, grp);
      mk("path", { d: head, class: `${cls} head` }, grp);
      if (animate && !reduce) { const L = p.getTotalLength(); p.style.setProperty("--len", L.toFixed(1)); }
    }
    mk("circle", { cx: pts[0][0].toFixed(1), cy: pts[0][1].toFixed(1), r: 3.2, class: "start" }, grp);
  }

  // ---- state
  let cur = 0, mode = "LL", pinned = null, hover = null, auto = !reduce, step = 0;
  function render(animate) {
    const s = DATA[cur], show = hover ? [hover] : mode === "both" ? ["LL", "RR"] : [mode];
    thumbs.forEach((b, i) => { b.classList.toggle("on", i === cur); b.setAttribute("aria-pressed", String(i === cur)); });
    for (const c of ["LL", "RR"]) {
      const b = goals[c];
      b.querySelector("img").src = `${IMG}${s.id}_${COND[c].img}.jpg`;
      b.querySelector(".vs-goal-lab").textContent = `${cap(s[COND[c].key])} first`;
      b.classList.toggle("on", show.includes(c));
      b.setAttribute("aria-pressed", String(pinned === c));
    }
    for (const p of panels) {
      p.img.setAttribute("href", `${IMG}${s.id}_cur.jpg`);
      p.g.replaceChildren();
      const m = s.models[p.key];
      for (const c of ["LL", "RR"]) {
        const on = show.includes(c), ok = m[c].ok;
        if (on && m[c].path) arrow(p.g, m[c].path, c, animate);
        const b = p.badges[c];
        b.classList.toggle("on", on); b.classList.toggle("ok", ok);
        b.innerHTML = `${COND[c].side}<i>${ok ? "✓" : "✗"}</i>`;
        b.title = ok ? "Moves the hand the future image asks for" : "Moves the other hand";
      }
      const parts = show.map((c) => `${cap(s[COND[c].key])} first: ${m[c].ok ? "correct hand" : "wrong hand"}`);
      p.svg.setAttribute("aria-label", `${p.key.startsWith("ours") ? "Ours" : p.key.startsWith("psi0") ? "Psi-0 VLM" : "Fixed-length VLM"}. ${parts.join(". ")}.`);
    }
  }
  function go(i, m) { cur = i; mode = m; step = MODES.indexOf(m); render(true); }

  // ---- left alone: left goal, right goal, both, next scene; only while on screen
  let visible = false, last = 0, held = 0;
  const DWELL = 2.6;
  function frame(now) {
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    if (auto && visible && !hover) {
      held += dt;
      if (held >= DWELL) {
        held = 0; step += 1;
        if (step >= MODES.length) { step = 0; cur = (cur + 1) % DATA.length; }
        mode = MODES[step]; render(true);
      }
    }
    requestAnimationFrame(frame);
  }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; last = 0; }, { threshold: 0.35 }).observe(fig);
  render(true);
  requestAnimationFrame(frame);
})();
