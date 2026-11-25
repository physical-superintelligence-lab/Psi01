/* A logged run, decision by decision: the head-camera video plays at 2×; the subtask list, every predictor reply up
   to the current moment follow the video clock (assets/replay/clean/replay.js). */
"use strict";
(function () {
  const box = document.getElementById("runlog"), R = window.REPLAY && window.REPLAY.clean;
  if (!box || !R) return;
  const video = box.querySelector("video"), steps = box.querySelector(".rl-steps"), log = box.querySelector(".rl-log");
  const task = box.querySelector(".rl-task");
  const TONES = ["#5A6A8E", "#0C8474", "#8A6CC9", "#C27A2C", "#3F7FC4", "#B4536A", "#4E8A3E"];
  task.innerHTML = `<span>Instruction</span> “${R.task}”`;
  const subs = R.steps.filter((s) => s.prompt);
  const items = subs.map((s, i) => {
    const li = document.createElement("li");
    li.style.setProperty("--c", TONES[i % TONES.length]);
    li.innerHTML = `<b>${i + 1}</b><span>${s.prompt}</span>`;
    li.addEventListener("click", () => { video.currentTime = s.t + 0.05; video.play().catch(() => {}); });
    steps.append(li);
    return li;
  });
  const SPEED = R.speed || 1;                                  // clip time × SPEED = real time
  const fmt = (t) => { t *= SPEED; return `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`; };
  const subAt = (t) => { let k = -1; subs.forEach((s, i) => { if (s.t <= t + 1e-6) k = i; }); return k; };
  let shownPolls = -1;
  function render() {
    const t = video.currentTime, k = subAt(t);
    items.forEach((li, i) => { li.classList.toggle("on", i === k); li.classList.toggle("done", i < k); });
    const n = R.polls.filter((p) => p.t <= t).length;
    if (n !== shownPolls) {
      if (n < shownPolls) log.replaceChildren();
      for (let i = Math.max(0, shownPolls, log.children.length); i < n; i++) {
        const p = R.polls[i], j = subAt(p.t), li = document.createElement("li");
        li.className = p.switch ? "sw" : "";
        li.style.setProperty("--c", TONES[Math.max(0, j) % TONES.length]);
        li.innerHTML = p.switch && j >= 0 ? `<time>${fmt(p.t)}</time><b>switch</b> → “${subs[j].prompt}”` : `<time>${fmt(p.t)}</time>continue`;
        log.append(li);
      }
      shownPolls = n;
      log.scrollTo({ top: log.scrollHeight, behavior: "smooth" });
    }

  }
  const RATE = SPEED > 1 ? 1 : 2;                               // the page always shows 2×
  video.playbackRate = RATE;
  video.addEventListener("play", () => { video.playbackRate = RATE; });
  video.addEventListener("seeked", () => { log.replaceChildren(); shownPolls = 0; render(); });
  video.addEventListener("timeupdate", render);
  video.addEventListener("click", () => (video.paused ? video.play() : video.pause()));
  render();
})();
