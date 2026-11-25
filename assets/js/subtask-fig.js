/* Subtask prediction, drawn in the page after the paper's Figure 1. Every part answers the pointer: a frame lights its
   decision and its subtask and shows the predictor's reply; a decision does the same; a subtask lights its frames.
   Left alone, the four logged moments play in turn. */
"use strict";
(function () {
  const fig = document.getElementById("sp-fig");
  if (!fig) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (k) => fig.querySelector(`[data-k="${k}"]`);
  const note = fig.querySelector(".part-note"), idle = note.innerHTML, toggle = fig.querySelector(".fig-toggle");
  const out = fig.querySelector(".sp-out > span");
  const SUB = ["Pick up the purple grapes", "Walk towards the trash can / white cart"];
  const moments = [
    { reply: "continue", sub: 0, note: "The grapes still lie on the table, so the subtask continues." },
    { reply: "switch → “Walk towards the trash can”", sub: 0, sw: true, note: "The grapes are in the hand: the subtask is done, so the predictor switches and names the next one." },
    { reply: "continue", sub: 1, note: "Walking with the grapes; the target is not reached yet, so the subtask continues." },
    { reply: "switch → next subtask", sub: 1, sw: true, note: "The robot has arrived: the predictor switches again." },
  ];
  const parts = {
    in: ["Inputs", "The current head-camera image, the instruction, and the memory of the subtasks started so far."],
    hp: ["Subtask Predictor", "Qwen3-VL-4B, queried once per second. It answers continue, or switch with the prompt of the next subtask; that prompt goes to the image world model."],
    out: ["Reply", "continue, or switch together with the next subtask prompt."],
  };
  const all = [...fig.querySelectorAll("[data-k]")];
  function light(keys) {
    fig.classList.toggle("has-focus", !!keys);
    for (const el of all) el.classList.toggle("on", !!keys && keys.includes(el.dataset.k));
  }
  function moment(i, from) {
    const m = moments[i];
    light([`f${i}`, `d${i}`, `b${m.sub}`, "hp", "out", "in"]);
    out.textContent = m.reply;
    out.parentElement.classList.toggle("sw", !!m.sw);
    if (from) note.innerHTML = `<b>${["Frame 1", "Frame 2", "Frame 3", "Frame 4"][i]} · ${m.reply.split(" ")[0]}</b> ${m.note}`;
    note.classList.toggle("on", !!from);
  }
  let held = false, step = 0;
  const release = () => { held = false; note.innerHTML = idle; note.classList.remove("on"); moment(step); };
  for (let i = 0; i < 4; i++) for (const k of [`f${i}`, `d${i}`]) {
    $(k).addEventListener("pointerenter", () => { held = true; step = i; moment(i, true); });
    $(k).addEventListener("pointerleave", release);
  }
  ["b0", "b1"].forEach((k, j) => {
    $(k).addEventListener("pointerenter", () => {
      held = true;
      light([k, `f${2 * j}`, `f${2 * j + 1}`, `d${2 * j}`, `d${2 * j + 1}`, "hp", "out"]);
      out.textContent = `“${SUB[j]}”`;
      out.parentElement.classList.remove("sw");
      note.innerHTML = `<b>Subtask ${j + 1}</b> “${SUB[j]}”. It stays active from one switch to the next.`;
      note.classList.add("on");
    });
    $(k).addEventListener("pointerleave", release);
  });
  $("b2").addEventListener("pointerenter", () => { held = true; light(["b2"]); note.innerHTML = "<b>And so on</b> Each switch starts the next subtask until the instruction is complete."; note.classList.add("on"); });
  $("b2").addEventListener("pointerleave", release);
  for (const k of ["in", "hp", "out"]) {
    $(k).addEventListener("pointerenter", () => { held = true; light([k]); note.innerHTML = `<b>${parts[k][0]}</b> ${parts[k][1]}`; note.classList.add("on"); });
    $(k).addEventListener("pointerleave", release);
  }

  let running = !reduce, visible = false;
  setInterval(() => { if (running && visible && !held) { step = (step + 1) % 4; moment(step); } }, 2200);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(fig);
  const sync = () => { fig.classList.toggle("paused", !running); toggle.textContent = running ? "Pause" : "Play"; };
  toggle.addEventListener("click", () => { running = !running; sync(); });
  sync();
  moment(0);
})();
