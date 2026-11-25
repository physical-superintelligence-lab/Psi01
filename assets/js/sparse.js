/* Sparse clip. The strip is the head camera over 4 s at 20 frames per second (81 frames). For the chosen Δt, the
   window [t, t + Δt] is marked on the strip and only the frames at Δt/4, 2Δt/4, 3Δt/4 and Δt are taken: four frames,
   generated as one latent, however long Δt is. Steps through 1, 2, 4 s until the reader picks one. */
"use strict";
(function () {
  const fig = document.getElementById("sparse");
  if (!fig) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const strip = fig.querySelector(".strip");
  const band = fig.querySelector(".band"), ticks = [...fig.querySelectorAll(".tick")];
  const picked = [...fig.querySelectorAll(".picked img")], counts = fig.querySelector(".counts");
  const buttons = [...fig.querySelectorAll(".stage-steps button")];
  const DT = [1, 2, 4], FPS = 20, SPAN = 4;
  const file = (s) => `assets/img/sparse/f${String(s).replace(".", "p")}.jpg`;
  let index = 0, held = false;
  function show(i) {
    index = i;
    const dt = DT[i], frac = (s) => `${(s / SPAN) * 100}%`;
    band.style.width = frac(dt);
    ticks.forEach((t, k) => { t.style.left = frac(((k + 1) * dt) / 4); });
    picked.forEach((img, k) => { img.src = file(k === 0 ? 0 : (k * dt) / 4); });
    counts.innerHTML = `<b>${dt * FPS} frames</b> in [<i>t</i>, <i>t</i> + ${dt} s] → <b>4 taken</b>, one every ${dt / 4} s`;
    buttons.forEach((b, j) => b.setAttribute("aria-pressed", String(j === i)));
    strip.style.setProperty("--dt", frac(dt));
  }
  buttons.forEach((b, i) => {
    for (const e of ["pointerenter", "focus", "click"]) b.addEventListener(e, () => { held = true; show(i); });
  });
  let visible = false;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(fig);
  setInterval(() => { if (!held && !reduce && visible) show((index + 1) % 3); }, 2800);
  show(0);
})();
