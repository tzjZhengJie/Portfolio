// Resume page: pick a skill to see only the work that used it.
(() => {
  const root = document.querySelector("[data-resume]");
  if (!root) return;
  const bar = root.querySelector(".skill-filter");
  const status = root.querySelector("[role=status]");
  const buttons = [...bar.querySelectorAll("button")];
  const entries = [...root.querySelectorAll("[data-s]")];
  const jobs = [...root.querySelectorAll(".job")].filter((j) => j.querySelector("[data-s]"));
  bar.hidden = false;

  const show = (skill) => {
    for (const b of buttons) b.setAttribute("aria-pressed", String(b.value === skill));
    for (const el of entries) el.hidden = !!skill && !el.dataset.s.split(" ").includes(skill);
    for (const j of jobs) j.hidden = !j.querySelector("[data-s]:not([hidden])");
    for (const s of root.querySelectorAll("section")) if (s.querySelector("[data-s]")) s.hidden = !s.querySelector(".job:not([hidden])");
    const n = entries.filter((el) => !el.hidden).length;
    const name = buttons.find((b) => b.value === skill).textContent;
    status.textContent = skill ? `${name}: showing ${n} of ${entries.length} examples` : "";
  };
  for (const b of buttons) b.addEventListener("click", () => show(b.getAttribute("aria-pressed") === "true" ? "" : b.value));
})();
