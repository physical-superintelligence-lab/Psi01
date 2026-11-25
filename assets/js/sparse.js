/* Sparse clip: the head camera over 4 s, 0.25 s apart; for the chosen Δt the four frames at Δt/4, …, Δt are picked
   and become the model's input next to the current frame. Steps through 1, 2, 4 s until the reader picks one. */
"use strict";
(function () {
  const fig = document.getElementById("sparse");
  if (!fig) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dense = [...fig.querySelectorAll(".dense img")];
  const picked = [...fig.querySelectorAll(".picked img")];
  const buttons = [...fig.querySelectorAll(".stage-steps button")];
  const DT = [1, 2, 4];
  let index = 1, held = false;
  function show(i) {
    index = i;
    const step = DT[i];                                       // frames are 0.25 s apart, so Δt/4 is `step` frames
    const take = [0, step, 2 * step, 3 * step, 4 * step];
    dense.forEach((img, j) => {
      img.classList.toggle("pick", take.includes(j) && j > 0);
      img.classList.toggle("now", j === 0);
      img.classList.toggle("out", j > 4 * step);
    });
    picked.forEach((img, k) => { img.src = dense[take[k]].src; });
    buttons.forEach((b, j) => b.setAttribute("aria-pressed", String(j === i)));
    fig.style.setProperty("--span", `${(4 * step) / 16 * 100}%`);
  }
  buttons.forEach((b, i) => {
    for (const e of ["pointerenter", "focus", "click"]) b.addEventListener(e, () => { held = true; show(i); });
  });
  let visible = false;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(fig);
  setInterval(() => { if (!held && !reduce && visible) show((index + 1) % 3); }, 2600);
  show(1);
})();
