// Theme toggle and image lightbox. The saved theme is applied in <head>.
(() => {
  const root = document.documentElement;
  const toggle = document.querySelector(".theme");
  const isDark = () =>
    root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  const label = () => toggle.setAttribute("aria-label", `Switch to ${isDark() ? "light" : "dark"} theme`);
  label();
  const swap = () => {
    root.dataset.theme = isDark() ? "light" : "dark";
    try { localStorage.setItem("theme", root.dataset.theme); } catch {}
    label();
  };
  toggle.addEventListener("click", () => {
    if (!document.startViewTransition || !root.classList.contains("motion")) return swap();
    // Grow the new theme in a circle from the button.
    const b = toggle.getBoundingClientRect();
    const x = b.left + b.width / 2, y = b.top + b.height / 2;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.classList.add("theming");
    const t = document.startViewTransition(swap);
    t.ready.then(() => root.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 650, easing: "cubic-bezier(0.65, 0, 0.35, 1)", pseudoElement: "::view-transition-new(root)" }
    )).catch(() => {});
    t.finished.finally(() => root.classList.remove("theming"));
  });

  const zooms = document.querySelectorAll(".zoom");
  if (!zooms.length) return;
  const dialog = document.createElement("dialog");
  dialog.innerHTML = '<div class="bar"><span></span><button class="btn" type="button">Close</button></div><img alt="">';
  document.body.append(dialog);
  const img = dialog.querySelector("img");
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog || e.target.closest("button")) dialog.close();
  });
  zooms.forEach((button) =>
    button.addEventListener("click", () => {
      const source = button.querySelector("img");
      img.src = source.src;
      img.alt = source.alt;
      dialog.querySelector("span").textContent = source.alt;
      dialog.setAttribute("aria-label", source.alt);
      dialog.showModal();
    })
  );
})();
