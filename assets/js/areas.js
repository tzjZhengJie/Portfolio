// Work page: picking an area shows only its projects. Without JavaScript the
// same links jump to each section. The choice lives in the URL, so it can be shared.
(() => {
  const root = document.documentElement;
  const areas = [...document.querySelectorAll("[data-areas] .area")];
  const links = [...document.querySelectorAll(".picker a")];
  const status = document.getElementById("picked");
  const wanted = () => {
    const id = location.hash.slice(1);
    return areas.some((a) => a.id === id) ? id : "all";
  };

  const apply = (id) => {
    for (const area of areas) {
      area.hidden = id !== "all" && area.id !== id;
      // Cards arrive through the transition, so skip their scroll reveal.
      if (!area.hidden && id !== "all") area.querySelectorAll(".rv").forEach((el) => el.classList.add("in"));
    }
    for (const link of links) {
      if (link.hash === `#${id}`) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
  };
  const announce = (id) => {
    const shown = areas.filter((a) => !a.hidden);
    const count = shown.reduce((n, a) => n + a.querySelectorAll(".card").length, 0);
    status.textContent = `Showing ${count} projects${id === "all" ? "" : ` in ${shown[0].querySelector("h2").textContent}`}`;
  };

  const pick = (id) => {
    const change = () => { apply(id); announce(id); };
    if (!document.startViewTransition || !root.classList.contains("motion")) return change();
    const cards = [...document.querySelectorAll(".card")];
    cards.forEach((card, i) => {
      card.style.viewTransitionName = `card-${i}`;
      card.style.viewTransitionClass = "card";
    });
    root.classList.add("filtering");
    const t = document.startViewTransition(change);
    t.ready.catch(() => {});
    t.finished.finally(() => {
      root.classList.remove("filtering");
      cards.forEach((card) => card.style.removeProperty("view-transition-name"));
    });
  };

  links.forEach((link) =>
    link.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      const id = link.hash.slice(1);
      if (id === wanted()) return;
      history.pushState(null, "", id === "all" ? location.pathname : link.hash);
      pick(id);
    })
  );
  addEventListener("popstate", () => {
    pick(wanted());
    // The browser jumps to the section here, which would hide the picker.
    requestAnimationFrame(() => scrollTo({ top: 0, behavior: "instant" }));
  });

  const start = wanted();
  apply(start);
  // Arriving with an area chosen: keep the picker in view instead of jumping past it.
  if (start !== "all") addEventListener("load", () => scrollTo({ top: 0, behavior: "instant" }));
})();
