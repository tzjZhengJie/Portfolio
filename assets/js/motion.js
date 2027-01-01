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
    [".portrait, .shot, .pic, .prose figure .zoom", "wipe"],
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
    document.querySelectorAll(".portrait, .pic, .shot").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(900px) rotateX(${-y * 9}deg) rotateY(${x * 11}deg) scale(1.025)`;
      });
      el.addEventListener("pointerleave", () => (el.style.transform = ""));
    });

  /* ---------- Home page story: scattered records become the chart ---------- */
  const story = document.querySelector("[data-story]");
  if (!story || !window.DID || !root.classList.contains("pinned")) return;
  const { simulate, DEFAULTS, EVENT, WEEKS } = window.DID;
  const data = simulate(DEFAULTS, 11);
  const stage = story.querySelector(".stage");
  const canvas = story.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const copy = story.querySelector(".hero-copy");
  const portrait = story.querySelector(".portrait");
  const scenes = [...story.querySelectorAll(".scenes li")];
  const pause = story.querySelector(".pause");

  const clamp = (v) => Math.max(0, Math.min(1, v));
  const ease = (v) => v * v * (3 - 2 * v);
  const between = (p, a, b) => ease(clamp((p - a) / (b - a)));
  const at = (series, t) => {
    const i = Math.min(WEEKS - 2, Math.floor(t));
    return series[i] + (series[i + 1] - series[i]) * (t - i);
  };
  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

  const count = innerWidth < 760 ? 800 : 1700;
  const TREATED = 0, CONTROL = 1, GHOST = 2;
  const dots = Array.from({ length: count }, (_, i) => {
    let t = Math.random() * (WEEKS - 1);
    let kind = i % 2 ? CONTROL : TREATED;
    if (kind === TREATED && t > EVENT - 0.5 && i % 6 === 0) kind = GHOST;
    if (kind !== CONTROL && Math.abs(t - (EVENT - 0.5)) < 0.5) t += 1;
    return {
      t, kind,
      a: Math.random() * Math.PI * 2, r: Math.sqrt(Math.random()), depth: Math.random(),
      loose: Math.max(-38, Math.min(38, gauss() * 22)), tight: gauss() * 1.7, lag: Math.random() * 0.3,
      born: Math.random() * 0.9, hue: i % 9, px: 0, py: 0,
    };
  });

  let W = 0, H = 0, hubX = 0, hubY = 0, textTop = 0, headHeight = 0, textEdge = 0, narrow = false, colors = {}, plot = {};
  const probe = document.createElement("i");
  probe.hidden = true;
  stage.append(probe);
  const readColors = () => {
    for (const c of ["accent", "control", "effect", "ink", "ink-2", "line", "bg"]) {
      probe.style.color = `var(--${c})`;
      colors[c] = getComputedStyle(probe).color;
    }
  };
  const resize = () => {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    W = stage.clientWidth; H = stage.clientHeight; narrow = W <= 768;
    canvas.width = W * ratio; canvas.height = H * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const box = copy.parentElement, style = getComputedStyle(box);
    const left = box.getBoundingClientRect().left + parseFloat(style.paddingLeft);
    const right = box.getBoundingClientRect().right - parseFloat(style.paddingRight);
    headHeight = parseFloat(getComputedStyle(stage).top);
    textEdge = narrow ? 0 : left + copy.querySelector("h1").offsetWidth;
    // The swarm circles the photo. On phones the text sits below it, so the swarm fades out there.
    hubX = narrow ? W * 0.55 : left + portrait.offsetLeft - parseFloat(style.paddingLeft) + portrait.offsetWidth / 2;
    hubY = portrait.offsetTop + portrait.offsetHeight / 2;
    textTop = portrait.offsetTop + portrait.offsetHeight;
    plot = { left: left + 4, right: right - (narrow ? 52 : 110), top: H * (narrow ? 0.36 : 0.33), bottom: H - 62 };
  };
  const X = (t) => plot.left + (t / (WEEKS - 1)) * (plot.right - plot.left);
  const Y = (v) => plot.top + ((168 - v) / 90) * (plot.bottom - plot.top);

  let pointer = null, shown = 0, last = 0, clock = 0, running = false, paused = false, began = 0;
  const progress = () => {
    const r = story.getBoundingClientRect();
    return clamp((headHeight - r.top) / (r.height - stage.offsetHeight));
  };
  const line = (series, from, to, color, alpha, dash = []) => {
    if (alpha <= 0 || to <= from) return;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash(dash);
    ctx.beginPath();
    for (let t = from; ; t = Math.min(to, Math.floor(t) + 1)) {
      ctx[t === from ? "moveTo" : "lineTo"](X(t), Y(at(series, t)));
      if (t >= to) break;
    }
    ctx.stroke();
    ctx.setLineDash([]);
  };

  function paint(p) {
    const order = (d) => between(p, 0.06 + d * 0.3, 0.2 + d * 0.3);
    const split = between(p, 0.34, 0.48);
    const drop = between(p, 0.56, 0.7);
    const gap = between(p, 0.8, 0.92);
    const age = clamp((clock - began) / 1.8);
    ctx.clearRect(0, 0, W, H);

    // Axis
    const axis = between(p, 0.14, 0.24);
    ctx.globalAlpha = axis;
    ctx.fillStyle = ctx.strokeStyle = colors["ink-2"];
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(plot.left, plot.bottom + 8);
    ctx.lineTo(plot.left + (plot.right - plot.left) * axis, plot.bottom + 8);
    ctx.stroke();
    ctx.font = "13px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Week 1", plot.left, plot.bottom + 28);
    ctx.textAlign = "right";
    ctx.fillText("Week 52. Simulated data", plot.right, plot.bottom + 28);

    // Gap between what happened and what would have
    if (gap > 0) {
      const end = EVENT + (WEEKS - 1 - EVENT) * gap;
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = colors.effect;
      ctx.beginPath();
      for (let t = EVENT; t < end; t += 0.5) ctx.lineTo(X(t), Y(at(data.counterfactual, t)));
      ctx.lineTo(X(end), Y(at(data.counterfactual, end)));
      for (let t = end; t > EVENT; t -= 0.5) ctx.lineTo(X(t), Y(at(data.treated, t)));
      ctx.lineTo(X(EVENT), Y(data.treated[EVENT]));
      ctx.fill();
    }
    if (drop > 0) {
      ctx.globalAlpha = drop;
      ctx.strokeStyle = colors["ink-2"];
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(X(EVENT - 0.5), plot.bottom + 8);
      ctx.lineTo(X(EVENT - 0.5), plot.bottom + 8 - (plot.bottom - plot.top + 8) * drop);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Records
    const turn = clock * 0.07;
    const cx = hubX, cy = hubY;
    const rx = W * (narrow ? 0.62 : 0.4), ry = narrow ? portrait.offsetHeight * 0.62 : H * 0.44;
    const size = narrow ? 1.7 : 2;
    for (const d of dots) {
      const o = order(d.lag);
      const s = ease(clamp((split - d.lag * 0.6) / 0.8));
      const f = ease(clamp((drop - d.lag * 0.6) / 0.8));
      // A slowly turning, tilted swarm
      const a = d.a + turn * (1.5 - d.r);
      const wob = Math.sin(clock * 0.8 + d.a * 5) * 10;
      const enter = 1 + (1 - ease(clamp((age - d.born * 0.5) / 0.5))) * 1.6;
      const sx = cx + Math.cos(a) * d.r * rx * enter + wob;
      const sy = cy + (Math.sin(a + 0.5) * d.r * ry + Math.sin(a * 3 + clock * 0.3) * ry * 0.13) * enter;
      // Its place in the chart
      const base = d.kind === CONTROL ? data.control : data.counterfactual;
      let v = at(base, d.t);
      if (d.kind === TREATED) v += (at(data.treated, d.t) - at(data.counterfactual, d.t)) * (d.t >= EVENT ? f : 1);
      const messy = 122 + d.loose, near = v + d.tight;
      const jitter = Math.sin(clock * 1.3 + d.a * 9) * 1.5;
      let x = sx + (X(d.t) - sx) * o;
      let y = sy + (Y(messy + (near - messy) * s) + jitter - sy) * o;
      if (pointer) {
        const dx = x - pointer.x, dy = y - pointer.y, q = Math.hypot(dx, dy), R = 110;
        if (q < R && q > 0.1) {
          const push = (1 - q / R) ** 2 * 60;
          d.px += ((dx / q) * push - d.px) * 0.18;
          d.py += ((dy / q) * push - d.py) * 0.18;
        } else { d.px *= 0.9; d.py *= 0.9; }
      } else { d.px *= 0.9; d.py *= 0.9; }
      x += d.px; y += d.py;
      const free = d.hue === 0 ? colors.effect : d.hue < 5 ? colors.accent : colors.control;
      const own = d.kind === CONTROL ? colors.control : colors.accent;
      ctx.fillStyle = s > 0.5 ? own : free;
      // Keep the loose swarm off the words.
      const clear = narrow ? clamp((textTop + 14 - y) / 20) : 0.16 + 0.84 * clamp((x - textEdge + 60) / 120);
      const fade = (1 - o) * (0.3 + d.depth * 0.7) * clear + o * (d.kind === GHOST ? 0.85 - 0.45 * f : 0.85);
      ctx.globalAlpha = fade * clamp(age * 3 - d.born) * (1 - 0.35 * gap);
      ctx.beginPath();
      ctx.arc(x, y, size * (1 - o) * (0.6 + d.depth * 1.1) + size * o, 0, 6.283);
      ctx.fill();
    }

    // Lines settle on top of the records
    const end = (WEEKS - 1) * between(p, 0.44, 0.56);
    line(data.control, 0, end, colors.control, split);
    line(data.treated, 0, Math.min(end, EVENT - 1), colors.accent, split);
    line(data.counterfactual, EVENT - 1, end, colors.accent, split * (1 - 0.35 * drop), drop > 0.02 ? [2, 6] : []);
    line(data.treated, EVENT, EVENT + (WEEKS - 1 - EVENT) * between(p, 0.64, 0.76), colors.accent, drop);

    if (gap > 0) {
      const show = between(p, 0.86, 0.93);
      const top = Y(at(data.counterfactual, WEEKS - 1)), bottom = Y(at(data.treated, WEEKS - 1));
      const bx = plot.right + 12, mid = (top + bottom) / 2, half = ((bottom - top) / 2) * show;
      ctx.globalAlpha = show;
      ctx.strokeStyle = colors.effect;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(bx - 5, mid - half); ctx.lineTo(bx, mid - half); ctx.lineTo(bx, mid + half); ctx.lineTo(bx - 5, mid + half);
      ctx.stroke();
      ctx.fillStyle = colors.ink;
      ctx.textAlign = "left";
      ctx.font = `650 ${narrow ? 20 : 34}px Archivo, sans-serif`;
      ctx.fillText("\u2212" + Math.abs(Math.round(data.did * show)), bx + 9, mid + (narrow ? 7 : 12));
    }
    ctx.globalAlpha = 1;
  }

  const stops = [0.1, 0.33, 0.55, 0.78];
  let scene = -2;
  function caption(p) {
    const fade = clamp(1 - p / 0.07);
    copy.style.opacity = fade;
    copy.style.transform = `translateY(${-60 * (1 - fade)}px)`;
    copy.style.pointerEvents = fade < 0.5 ? "none" : "";
    const now = stops.filter((s) => p >= s).length - 1;
    if (now === scene) return;
    scene = now;
    scenes.forEach((li, i) => {
      li.classList.toggle("on", i === now);
      li.classList.toggle("past", i < now);
    });
  }

  function tick(time) {
    if (!running) return;
    const dt = Math.min(0.05, (time - last) / 1000 || 0);
    last = time;
    if (!paused) clock += dt;
    const target = progress();
    // Ease toward the scroll position so wheel steps do not look like steps.
    shown += (target - shown) * (1 - Math.exp(-dt * 9));
    if (Math.abs(target - shown) < 0.0004) shown = target;
    paint(shown);
    caption(shown);
    requestAnimationFrame(tick);
  }

  readColors();
  resize();
  shown = progress();
  if (shown > 0.02) began = -10;
  new MutationObserver(readColors).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", readColors);
  new ResizeObserver(resize).observe(stage);
  // Stop all work once the story is off screen.
  new IntersectionObserver(([e]) => {
    const was = running;
    running = e.isIntersecting;
    if (running && !was) { last = performance.now(); requestAnimationFrame(tick); }
  }).observe(stage);
  stage.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || paused) return;
    const r = canvas.getBoundingClientRect();
    pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
  });
  stage.addEventListener("pointerleave", () => (pointer = null));
  copy.addEventListener("focusin", () => { if (progress() > 0.05) story.scrollIntoView(); });
  pause.addEventListener("click", () => {
    paused = !paused;
    pointer = null;
    pause.textContent = paused ? "Resume motion" : "Pause motion";
  });
})();
