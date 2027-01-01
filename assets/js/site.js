// Theme toggle and image lightbox. The saved theme is applied in <head>.
(() => {
  const root = document.documentElement;
  const toggle = document.querySelector(".theme");
  const isDark = () =>
    root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  const label = () => toggle.setAttribute("aria-label", `Switch to ${isDark() ? "light" : "dark"} theme`);
  label();
  toggle.addEventListener("click", () => {
    root.dataset.theme = isDark() ? "light" : "dark";
    try { localStorage.setItem("theme", root.dataset.theme); } catch {}
    label();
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
