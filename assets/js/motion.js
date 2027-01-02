// All decorative motion. Runs only when <html class="motion"> was set in <head>,
// which is skipped for people who ask for reduced motion.
(() => {
  const root = document.documentElement;

  /* ---------- Page transitions: the clicked title becomes the next page's title ---------- */
  const clean = (u) => new URL(u, location.href).pathname.replace(/\.html$/, "");
  const titleLink = (url) =>
    [...document.querySelectorAll("main h3 a")].find((a) => !a.hash && clean(a.href) === clean(url))?.closest("h3");
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight;
  };
  const share = (e, url) => {
    if (!e.viewTransition || !url) return;
    const el = titleLink(url);
    if (!el || !visible(el)) return;
    document.querySelector("h1")?.style.setProperty("view-transition-name", "none");
    el.style.viewTransitionName = "title";
    e.viewTransition.finished.finally(() => {
      el.style.viewTransitionName = "";
      document.querySelector("h1")?.style.removeProperty("view-transition-name");
    });
  };
  addEventListener("pageswap", (e) => share(e, e.activation?.entry?.url));
  addEventListener("pagereveal", (e) => share(e, window.navigation?.activation?.from?.url));

  if (!root.classList.contains("motion")) return;

  /* ---------- Scroll reveals ---------- */
  const splitWords = (el) => {
    const words = el.textContent.trim().split(/\s+/);
    el.replaceChildren(
      ...words.flatMap((w, i) => {
        const outer = document.createElement("span");
        const inner = document.createElement("span");
        outer.className = "w";
        inner.textContent = w;
        inner.style.setProperty("--i", i);
        outer.append(inner);
        return i ? [" ", outer] : [outer];
      })
    );
  };
  const groups = [
    [".section h2, .area h2, .prose h2, .site-foot h2, .hero h1, .page-head h1", "words"],
    [".ledger tbody tr, .item, .job, .cols > div, .feature > :first-child, .facts > div, .study tbody tr, .areas li, .area-head, .card h3, .card p", "rise"],
    [".shot, .pic, .prose figure .zoom", "wipe"],
    [".bars, .ci", "grow"],
    [".pipe", "flow"],
  ];
  const watch = new IntersectionObserver(
    (entries) => {
      let n = 0;
      for (const e of entries) {
        // Also reveal anything already scrolled past, so nothing stays hidden.
        if (!e.isIntersecting && e.boundingClientRect.top > 0) continue;
        e.target.style.setProperty("--d", `${Math.min(n++, 6) * 80}ms`);
        e.target.classList.add("in");
        watch.unobserve(e.target);
      }
    },
    { rootMargin: "0px 0px -12% 0px" }
  );
  for (const [selector, kind] of groups)
    document.querySelectorAll(selector).forEach((el) => {
      if (kind === "words") splitWords(el);
      el.classList.add("rv", kind);
      el.querySelectorAll(":scope > li").forEach((li, i) => li.style.setProperty("--i", i));
      watch.observe(el);
    });

  // Count up whole numbers of 10 or more in the results table.
  document.querySelectorAll(".ledger tbody th").forEach((th) => {
    const m = th.textContent.match(/^(\D*)(\d{2,})(.*)$/);
    if (!m) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const start = performance.now();
      const step = (now) => {
        const k = Math.min(1, (now - start) / 1100);
        th.textContent = m[1] + Math.round(m[2] * (1 - (1 - k) ** 4)) + m[3];
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, { threshold: 0.6 });
    io.observe(th);
  });

  /* ---------- Images lean toward the pointer ---------- */
  if (matchMedia("(hover: hover) and (pointer: fine)").matches)
    document.querySelectorAll(".pic, .shot").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(900px) rotateX(${-y * 9}deg) rotateY(${x * 11}deg) scale(1.025)`;
      });
      el.addEventListener("pointerleave", () => (el.style.transform = ""));
    });
})();
